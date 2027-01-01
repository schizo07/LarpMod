// LarpMod screens, controls, the local player and everything you see.
(function () {
  'use strict';
  const LM = window.LM, E = LM.E, H = LM.H, T = window.THREE;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = (s) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, '').trim().slice(0, 16);
  const COLORS = [0xff5a36, 0x3fd0e0, 0xffd23f, 0x7ed957, 0xb07cff, 0xff7eb6, 0xf4f4f4, 0x4f7cff, 0xff9f1c, 0x2ec4b6];
  LM.COLORS = COLORS; // Moving Day's free for all labels each van in its owner's colour
  const hex = (c) => '#' + c.toString(16).padStart(6, '0');
  const fin = (v) => typeof v === 'number' && isFinite(v);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  };

  const bindings=LM.bindings=LM.createBindings(store,H.MODES);
  // ---------- identity ----------
  const rid = (n, a) => { a = a || 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };
  let pid = null;
  try { pid = sessionStorage.getItem('lm-pid'); } catch (e) { }
  if (typeof pid !== 'string' || pid.length !== 10) { pid = rid(10); try { sessionStorage.setItem('lm-pid', pid); } catch (e) { } }
  let cl = store.get('lm-cl');
  if (typeof cl !== 'number') { cl = Math.floor(Math.random() * 10); store.set('lm-cl', cl); }

  const MODE_INFO = {
    ph: {
      blurb: 'Be a chair. Be a lamp. Be anywhere but in the crosshairs. Hunters lose health for shooting real furniture.',
      how: ['<b>Props:</b> look at an object and tap <b>Disguise</b> (or press <kbd>E</kbd>) to become it. <b>Lock</b> (<kbd>R</kbd>) stops you turning. <b>Taunt</b> makes a silly noise that gives hunters a clue. On a computer, hold <kbd>G</kbd>, point at a sound on the wheel and let go. You can also tap <kbd>G</kbd> and click one. <kbd>F</kbd> plays a random one. On a phone, tap Taunt, then a sound. You can taunt every 4 seconds, and quiet props taunt on their own every 45 seconds. You can change shape once every 2 seconds.',
        '<b>Hunters:</b> you are blind while the props hide. Then click or tap <b>Shoot</b> for one shot, or hold it to keep firing the rifle or SMG. Every shot into real furniture costs health: 6 health with the rifle, 5 a bullet with the SMG, 10 a blast with the shotgun. Finding a prop gives 25 back.',
        'Teams swap every round. Props win if anyone is still hiding when time runs out.'],
    },
    bomb: {
      blurb: 'Bombs, fists and a long way down. Throw them, punch them or carry your friends off the edge. Sixteen games and Stunt Practice across three playlists.',
      how: ['<b>Move</b> with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the stick. Hold <kbd>Shift</kbd> or push the stick to its outer edge to sprint. On the rink you skate instead. The view never turns, so up is always up the screen.',
        '<b>Bomb:</b> use left click, <kbd>E</kbd>, <kbd>K</kbd> or <b>Bomb</b> to pull one out with the fuse already burning, then press again to throw. It blows three seconds after you took it out, even in your hands.',
        '<b>Punch:</b> <kbd>F</kbd>, <kbd>J</kbd> or <b>Punch</b>. Run and turn into the punch for a stronger hook. Enough damage puts you on the floor, and 100% puts you out. The numbers that pop up are the damage.',
        '<b>Grab:</b> right click, <kbd>L</kbd> or <b>Grab</b> picks up a player, a lit bomb, a flag or a crate of TNT. Do it again to throw. Punch to break free immediately. If the grabber has a shield, mash <kbd>Space</kbd> or <b>Jump</b> to wriggle free.',
        'Explosions set off other bombs. Ice freezes you for five seconds, and one good hit while frozen shatters you.',
        'Boxes give new bombs, boxing gloves, a shield, a med pack and more for 20 seconds. The odd one is cursed: find a med pack before the count runs out.'],
    },
    slash: {
      blurb: 'Restore the generators to power the exits, then open a gate and get out before the Slasher catches you.',
      how: ['Choose your character for the assigned role during warmup. Each has one ability and one passive. Press Q or tap the ability to use it. Several survivors can be the same character.', '<b>Repair</b> — Search for amber lamps on generators. Tap Repair or press E to start charging. When the needle appears, press again as it crosses green. Gold gives a bonus. Missing makes noise and costs charge. More hands charge faster.',
        '<b>Exits</b> — Generators only power the gates. Markers then show both exits. Hold your ground at one for 12 seconds to open it.',
        '<b>Escape a chase</b> — Press Space or E at a yellow sill to vault it. Drop a pallet on the Slasher to stun them. They must break it to follow. Shine your torch in their face for about a second to blind them.',
        '<b>Survive</b> — Sprint with Shift and switch your torch with F. The first hit gives a short escape burst. The next knocks you down. A teammate can rescue you once in 4 seconds before you bleed out.',
        '<b>Slasher</b> — Markers show which generators are on and which exits are open. Your red light warns survivors where you are facing. Strike at close range. Space climbs windows slowly and breaks pallets. Look away from torches. Stop everyone from escaping before time runs out.'],
    },
    mur: {
      blurb: 'One knife, one revolver and a room full of alibis. Collect seven clues to arm yourself.',
      how: ['<b>Murderer:</b> start with your knife hidden. Press R or tap Draw to show it, and again to hide it. Get someone alone and tap <b>Stab</b> (click), or <b>Throw</b> your knife (right click) and walk over it to get it back. Collect clues like everyone else. Seven earn you a point. Follow footprints to find isolated targets. Stand over a body and press <kbd>E</kbd> (<b>Disguise</b>) to take its code name and colour. After a kill you drip blood for a while.',
        '<b>Bystanders:</b> pick up the glowing green clues: seven clues give you a revolver. One of you starts with a revolver. It holds one shot and takes 3 seconds to reload. Shoot an innocent and you drop the gun, go blind for a moment and slow down.',
        'Bystanders win if the murderer dies or time runs out. Code names change every round.'],
    },
    move: {
      blurb: 'Red van against Blue van (or a van each), one furnished house between them. Carry off the most valuable stuff before the bell.',
      how: ['Hold left click to grab, aim to lift and release to set down. For a toggle, press <kbd>E</kbd> (or <b>Pick up</b>) to carry it. Press <kbd>E</kbd> again to put it down. Everything has a price, and your van is worth whatever is inside it when time runs out. The most money wins.',
        'Load three light valuables into a cart with F away from the shop. Press F empty-handed to unload. Getting knocked over spills the cart. In new venues complete the listed furniture set for a $250 bonus. Shop prices fall by 25% in the final 30 seconds.',
        'Use F to revive a nearby teammate or drop a peel. Right click fires the air cannon once your bat is spent. Bubble wrap and insurance attach to the next item you grab.',
        '<b>Heavy things</b> like the sofa, the bed or the piano crawl along with one person. A teammate who presses <kbd>E</kbd> on it helps carry, and you both move much faster.',
        '<b>Light things</b> can be thrown: press F (or <b>Throw</b>). Throw them out of windows, straight into your van, or at a rival to knock them over.',
        '<b>Fragile loot:</b> rough handling costs money. A hard landing, a wall, a person, a fall or being knocked out of someone\'s hands all knock the price down, more the harder it hits. The TV, computer, globe, candelabra, mug, lamps, microwave and the golden kettle are fragile; bins, boxes, the toolbox, the wheelbarrow and the bench barely mind. Putting something down gently is free, and at $0 the item shatters. Anyone can grab the other end. Hold right click and move the mouse to rotate. Scroll to change reach. At the yellow exchange, F sells your load for spending money instead of van score. Scroll and press F to buy equipment. A $150 bat gives two swings. Each hit knocks a rival down for 15 seconds, followed by 5 seconds of protection. Grip boosts add 35% pulling power per level. A $45 cushion absorbs three damaging impacts.',
        '<b>Shove:</b> right click with empty hands to push a rival over. They drop whatever they are carrying.',
        'Nothing is safe in a van. Anyone can walk in and take it back out.',
        'Halfway through, a golden kettle worth $1,500 turns up somewhere in the house.',
        '<b>Free for all</b> (a lobby setting): everyone has their own van on a street lined with them, anyone can contest your load, and you can shove anyone. The player with the most money wins.',
        '<b>Points:</b> 5 for every player on the winning team (or the winner), plus 1 for every $200 you loaded that is still in your van at the end.'],
    },
    shuf: {
      blurb: 'Everyone takes a seat. Mortimer Deuce, the Dealer, turns a Doom card at one of you. Answer it, pass it, or pay him off. Last one seated wins.',
      how: ['Three defensive plays earn a save each act. Three interference plays earn Hush. While eliminated you can leave your cards to a survivor. In a duel stop the needle closest to gold to stay safe.',
        'The Dealer moves clockwise. Choose a free card, vote to spare a seat, donate a card to rescue a captive or decide whether to betray a partner. A tied vote saves both players.',
        'Facing a lethal trap? Press <kbd>Space</kbd> once while the needle is in gold. If you miss, play a defence with <kbd>1</kbd>–<kbd>7</kbd> or pay with <kbd>B</kbd> before time runs out. Ninth Life triggers automatically.',
        '<b>Duck Dooms</b> (Chandelier, Grand Piano): wait, then press <kbd>Space</kbd> or <b>Duck</b> the moment it drops. Too early or too late and you are out. The <b>Ticking Cake</b> goes round the table: pass it on (<kbd>Space</kbd>) before it goes off.',
        'Anyone else can meddle while a Doom is on the table: <b>Swap Places</b> moves it, <b>Encore</b> brings it back for a neighbour, <b>Pickpocket</b> steals a card from the target and <b>Hush</b> stops them answering. Hands are hidden, so watch who still has defences.',
        '<b>Heat:</b> Finger Point redirects danger to the opponent with the most Heat. Holding chips raises it. Pranks only cost chips or cards. Pass a Doom along three or more times and whoever passed it last gets a combo bonus.',
        'Three acts, each with a boss rule such as <b>Tarnished Silver</b> (trays fail) or <b>Double Feature</b> (repeat threats). Between acts the shop sells cards and charms. Charms are passive, up to three: a Lucky Button, a Glass Eye that shows the next Doom, a Ledger that grows... Unspent chips earn interest.',
        'Out? You still play: bet chips on whether someone falls on each Doom. Two good bets in a row earn a ghost card you can play from beyond.',
        '<b>Points:</b> 2 for every act you survive, 6 for the last one seated, and 1 for every 5 chips you hold at the end.'],
    },
    dodge: {
      blurb: 'Red versus Blue. Grab a cream pie from your table, throw it, then run back for another.',
      how: ['You start empty-handed. Go to a pie table at the back of your half and press <kbd>E</kbd> or tap <b>Take pie</b>. You can carry one at a time.',
        'Click or tap <b>Throw</b> to send it across the stripe. Aim ahead of moving players. Every throw means another trip to the table.',
        'One hit puts you out. Eliminate the other team or have more players standing when time runs out. Each knockout and team win earns a point.'],
    },
    snow: {
      blurb: 'Pack snow, throw it at your friends and stay ahead of the storm. Last one standing wins.',
      how: ['Stand by snow and press <kbd>E</kbd> (or <b>Scoop</b>) to pack one stack. Up to four stacks: 10, 15, 20 or 25 damage. Big drifts hold 10 and slowly fill up again. Small piles hold up to 4 and appear around the map.',
        'Hold click (or <b>Throw</b>) to wind up and let go to throw. The longer you hold, the faster and farther it flies. The line shows its path. Right click cancels. A full charge flies by itself after 5 seconds.',
        'A hit heals you for 2, 3, 4 or 5 health and knocks the other player over. Bigger and harder throws push farther and keep them down longer. They can’t be hurt while down or just after, then they are icy and slow for a moment.',
        'You can carry one drink, a cola or a potion. Press <kbd>1</kbd> to take it out or put it away, then click to drink. It takes 3 seconds and a hit interrupts it. Cola gives back 10 health. A potion is a surprise for 15 seconds: almost invisible, tiny (hard to hit, but hits hurt more) or huge (easy to hit, but hits hurt less).',
        'The zone stays still for the first minute, then shrinks without stopping until nothing is left. Watch the blue wall and stay inside it. Outside, you slowly lose health, faster the smaller the zone gets.',
        'Lifts wait at the bottom. Step in and press <kbd>E</kbd>: it goes up, waits 3 seconds and comes back down.',
        '<b>Points:</b> 0.5 for a hit, 1 for a hit with a full snowball, 3 for a knockout, 1 for an assist and 5 for surviving the round. If you hit someone and the storm finishes them within 10 seconds, the knockout is yours.'],
    },
    brawl: {
      blurb: 'Wobbly wrestlers on a floor that won’t last. Swing, grab, lift and throw everyone else out.',
      how: ['<b>Arms:</b> hold the left or right mouse button to stretch out that arm. A click alone does nothing: with the arm out, flick the mouse to swing your fist into somebody. Faster swings hit harder, and swinging back hits again.',
        '<b>Grab:</b> keep a stretched-out hand steady on a person, a crate, a ledge or a rope and it takes hold. Swing the free arm while you hold them.',
        '<b>On a phone:</b> hold <b>Left</b>, <b>Right</b> or <b>Both arms</b>, then drag that same thumb fast to swing, or keep it still to grab.',
        '<b>Throw:</b> hold somebody with both hands, hold <kbd>Space</kbd> (or <b>Jump</b>) to lift them over your head, turn to the edge and let go. Out cold is easier: they can’t hold on.',
        '<b>Balance:</b> hits wear it down. At zero you are knocked out for a few seconds. Mash your buttons to wake up sooner.',
        '<b>More moves:</b> <kbd>E</kbd> headbutts at close range. Jump and press <kbd>Shift</kbd> for a dropkick. <kbd>Space</kbd> jumps.',
        '<b>Climb:</b> over the edge isn’t out. Grab the ledge or somebody’s leg and hold <kbd>Space</kbd> to climb back up. Your grip gets tired after a few seconds.',
        '<b>Arenas fall apart.</b> Cloudline Gondolas lose their cables, Gristle & Sons has a belt that runs into a grinder, and Skyhook Ring drops its floor tile by tile. Cinderworks sinks lane by lane into the slag, and Aurora Array’s outer decks drift away from the hub. Red lights and shaking come 3 seconds before.',
        'Last one standing wins the round. First to the set number of wins takes the match.'],
    },
    hood: {
      blurb: 'Your house, your lot, and a street where something terrible is announced every few seconds. Last one standing wins.',
      how: ['<b>Move</b> with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the stick, jump with <kbd>Space</kbd> and sprint with <kbd>Shift</kbd>. Every gap can be jumped. Falling off is the end of you, and so is losing all 100 HP: health hardly ever comes back.',
        '<b>Every round is a different street.</b> Seventeen kinds, each with a rule of its own, from Quiet Street and Rush Hour to House Share, Volcano Views, Toll Bridges and Eviction Day. Between rounds everybody votes for the next one. The host can also pick one in the lobby.',
        '<b>Over 100 events</b> come every few seconds and pile up. They hit one lot (it grows, tips over, turns to ice, takes off), one neighbour (a rocket launcher, a ticking parcel, extremely wide) or everybody (acid rain, a rising sea, low gravity). What happens to a lot or to you usually stays that way.',
        '<b>Read the banner.</b> It says what is coming and to whom. A white edge means you. A lot about to go shakes and turns red, and circles on the ground show where something lands.',
        '<b>Gear</b> comes from events and from crates on parachutes. Use what you hold with a click or <kbd>E</kbd>. It barely hurts, but it sends people flying. A roof keeps out acid rain; a room is a bad place to be when the lot tips over.',
        '<b>Nobody can sit it out.</b> In the last minute the sea comes up and does not stop, so get high or get even. Points: 5 for being the last one standing, 2 for lasting to the end, 1 for each neighbour you knock out.'],
    },
    missile: {
      blurb: 'Pick a missile, steer it across the bay and into the other bunkers, then launch another. Last bunker standing wins.',
      how: ['<b>Quick play</b> (the usual style): pick one of three missiles with <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>, press <kbd>Space</kbd> to launch where you are looking and steer with the mouse. The motor looks after itself. <kbd>Space</kbd> again is a boost, right click is slow motion, <kbd>E</kbd> blows it up early. The next missile is ready a second after the last one is gone, so keep firing. Between flights (or with <kbd>Q</kbd>) you man your flak cannon: hold click to shoot incoming missiles down. Three waves, and hits on cores count for more in each.',
        'Everything below is for the <b>Workshop</b> style, which the host can pick in the lobby: you build the missile yourself and spend credits.',
        '<b>Build:</b> you start each game with nothing but a guidance core in the workshop over your bunker. Pick a block from the bar along the bottom and click a face to add it, right click takes one off (hold, or the eraser, on a phone), <kbd>R</kbd> turns a motor, <kbd>M</kbd> mirrors to the other side or all four, <kbd>Z</kbd> undoes; drag to look round, wheel or pinch to zoom. Every block costs points: the first 250 points of a missile are free, every point past that costs 0.6 credits when you launch it, from the same credits as your upgrades. If you cannot afford your design you fly the free Starter. Motors push away from their nozzle, tanks are fuel, fins behind the centre of mass keep it straight and steer, canards steer harder, a nose cone cuts drag, armour soaks up flak, a booster fires first and drops off. Warheads: high explosive, a shaped charge that hits walls hard, a cluster that scatters bomblets and an EMP that shuts defences down. Thrust off the centre line or fins on one side make it veer and roll. The balance tool shows the figures and marks the centres of weight, thrust and lift. <kbd>V</kbd> or the play button flies it from your pad; designs save in this browser, and there are presets to start from. <kbd>B</kbd> opens the workshop when you are not flying.',
        '<b>Waves:</b> a round is up to 5 waves (the host can change that, and how long they last). Each starts with a build phase (the shop and the workshop are open; press <kbd>Space</kbd> or <b>Ready</b> to finish early), then 90 seconds of flying: launch missile after missile, one in the air at a time, the next on the pad 4 seconds after the last. When the time is up the last ones land and the wave is over. Everyone flies at once, so while you fly nobody is at your flak cannon: your autocannon, heat-seekers, jammer and walls have to cover you. You can also stay home on the gun. Every wave, hits on cores do 25% more.',
        '<b>Earn:</b> every build phase pays the wave\'s income (60, then 10 more a wave). Blocks you knock off a rival\'s bunker pay 5, 8 or 12 each (concrete, reinforced, steel), damage to a core 0.6 a point and finishing a bunker off 100. Shooting a missile down pays 40 with the flak cannon and 25 with the autocannon or a heat-seeker. Style pays too: flying low (9 every 3 s), the canyon end to end (35), under the bridge (30), a long shot (25), a near miss (6), shaking off a heat-seeker (20), skimming a wall (8), scorching a surface with your exhaust (10), holding a turn that pins the G-meter (12), a good swing on the grapple (20) and straight through a hole onto a core (40). Each award floats up on your screen.',
        '<b>Catching up:</b> insurance pays back part of the damage your bunker took (up to 90 a wave), the leader (well ahead in credits and upgrades) carries a bounty that pays half again for hitting them, and the bunker furthest behind gets a comeback bonus (up to 120).',
        '<b>Upgrade:</b> your bunker starts bare: walls, a roof and its command core. The <b>Bunker</b> tab of the workshop (<kbd>U</kbd>) in the build phases sells, for credits, a <b>flak cannon</b>, <b>radar</b>, <b>reinforced</b> and then <b>steel-faced walls</b>, an <b>autocannon</b>, <b>heat-seekers</b> (they need radar), a <b>repair crew</b>, a <b>decoy bunker</b> and a <b>jammer</b>. What you buy stays for the rest of the match. You get 300 credits at the start, 150 more each later round, and what you earn in play. Guns and masts stand on the roof: knock their block off and they stop working.',
        '<b>Abilities:</b> the next tab sells four for your missiles, and two ride at once. <b>Super boost</b> (<kbd>Shift</kbd>) is a short, hard burn you can barely steer. <b>Grapple hook</b> (<kbd>R</kbd>, hold) bites the rock or ground you aim at and swings you round it; let go to fling yourself on. <b>Slow motion</b> (hold right mouse) slows your own missile while its flight clock runs twice as fast. <b>Drag chute</b> (<kbd>C</kbd>) dumps speed for a corner you would have missed. Click one you own to put it on or take it off.',
        '<b>Fly:</b> press <kbd>Space</kbd> or tap <b>Launch</b>. The mouse (or a drag) aims the camera and the nose turns towards it as fast as your build allows; <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the stick push the aim across the screen, so left is always left. Hold <kbd>Space</kbd> (or <b>Thrust</b>) to burn; the wheel sets how hard. Let go and it coasts: the faster it is going, the harder it carves towards its nose. Heavy builds carve wide arcs. Hold click to look round without steering, and <kbd>Ctrl</kbd> snaps the nose back to where you look. A flight lasts 45 seconds at most. A controller works too, and the menu has sensitivity, inversion, camera drag, free look and a <b>Rocket car</b> scheme. <kbd>C</kbd> opens air brakes, if you built some. <kbd>F</kbd> drops a flare and <kbd>E</kbd> blows it up where it is. Fuel runs out, so plan your route: the canyon through the mountain, over the lake, along the coast or over the top.',
        '<b>Hit:</b> a missile that hits a bunker does damage by warhead and speed. A near miss still does some. Crashing, the water, running out of fuel or being shot down ends the flight; the next missile is ready 4 seconds later.',
        '<b>Defend:</b> the <b>flak cannon</b> is yours to aim and fire (hold click or Fire). It is the strongest, but only while you are at it: <kbd>Q</kbd> or <b>Gun</b> switches from your missile to the gun and back, and the missile flies straight meanwhile. <b>Radar</b> warns you of incoming missiles, points to them and puts them on your map; without it a missile that comes in low over the hills is a surprise. The <b>autocannon</b> shoots by itself but weaker, and only close in unless your radar finds it targets further out. <b>Heat-seekers</b> fire interceptors at what your radar sees; flares fool them. Shells and interceptors burst on walls, rocks and the ground. The <b>repair crew</b> puts broken blocks back from the ground up, the <b>decoy</b> draws fire until it falls, and the <b>jammer</b> scrambles the camera of a missile that comes close.',
        'While your missile is in the air your bunker\'s shutters are open and it takes a quarter more damage. A destroyed bunker puts you out. The last bunker standing wins, or after the last wave the most core left (then the most damage dealt). Places give 5, 3, 2 and 1 points, and every bunker you finish off gives 1 more.'],
    },
    gw: {
      blurb: 'Same faces, same clothes, one odd shirt out. Do the villagers\' jobs without being noticed.',
      how: ['<b>Hiders:</b> you look like every villager except for your shirt. Walk to a job and press <kbd>E</kbd> or tap Use, then stand still. <kbd>Q</kbd> or Next picks which job the arrow points to. Moving cancels it. Villagers never run, so sprint with care.',
        '<b>Refreshed</b> — All Hiders share one goal. White jobs score 1. Red jobs score 4 or 5, but reveal you for 4 seconds, lock the hideouts and set off a sabotage: a rushing crowd, a jail, a burst vault or a blackout.',
        '<b>Deposit</b> — Each Hider gets a list. Collect one item at a time and take it to either purple drop. A red job clears one item.',
        '<b>Hideouts:</b> green doors lead somewhere Hunters cannot go. Inside, you can change your shirt twice a round. It takes 5.2 seconds.',
        '<b>Hunters:</b> hold <kbd>Shift</kbd> (L2, or tap Aim) to draw your revolver. You cannot move while aiming, and everyone nearby hears it. Click, R2 or Shoot fires. Shooting a villager blinds you for 10 seconds. The third one gets you fired. Notices arrive a few seconds after a job is done.',
        'Hunters win if time runs out or every Hider is caught. Hiders win by finishing the jobs or outlasting the Hunters. Sit out as a ghost: blue ghosts are invisible to Hunters, red ones are fired Hunters. Every round as a Hider raises your odds of hunting next.'],
    },
  };
  const CODE_NAMES = ['Alfa', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliett', 'Kilo', 'Lima'];
  function codeOf(id) { const s = G.st, p = s && s.pl && s.pl[id]; return p && p.cn !== undefined ? CODE_NAMES[p.cn % CODE_NAMES.length] : plName(id); }

  // ---------- state ----------
  const G = {
    screen: 'home', net: null, netKind: 'connecting', solo: false, code: '', host: false, hj: 0, hs: null,
    st: null, stAt: 0, hostPid: '', lastHostSeen: 0, joinedAt: 0, jAt: 0, ros: new Map(),
    name: clean(store.get('lm-name') || '') || '', evSeen: -1, myRd: -1, act: { s: rid(6), n: 0, l: [] }, fxSeen: {},
    me: { x: 0, y: 0, z: 0, vy: 0, og: true, yaw: 0, pitch: 0, m: '', r: 0, rlock: false, fl: true, ammo: 30, w: 0, ammoW: [30, 45, 6], reload: 0, cool: 0, stam: 1, sprint: false, swing: 0, tauntCd: 0, useCd: 0, stabCd: 0, hvx: 0, hvz: 0, crouch: false, bat: 1, flDead: false, sit: 0, seat: null },
    specMode: 0, dcam: null, feet: {}, punch: 0, punchR: 0,
    chat: { n: 0, l: [] }, chatSeen: {}, chatLog: [], chatOpen: false,
    specIdx: 0, specId: '', lastPub: 0, msgUntil: 0, feed: [], board: false, menu: false, autoRun: store.get('lm-autoRun') !== false, slot: 0, sens: store.get('lm-sens') || 1, hb: 0,
  };

  // Slasher picks, [survivor, slasher]. An empty one is drawn at random each round.
  G.cast = H.castPick(store.get('lm-cast'));

  // ---------- input ----------
  try { G.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
  const IN = { keys: {}, lx: 0, ly: 0, fire: false, alt: false, edge: {}, joy: null, look: null, jx: 0, jy: 0, touch: false, run: false, tap: 0, held: 0 };
  const press = (k) => { IN.edge[k] = true; };
  // Triggers. One press is one shot. A gun only keeps firing once the button has been down for HOLD seconds of
  // game time, so a slow click or a late button-up event never adds a second shot. A press shorter than a frame, or made just
  // before the gun is ready, waits TAP_KEEP seconds (or for as long as the button is down).
  const HOLD = .25, TAP_KEEP = .15;
  const pullTrigger = () => { IN.fire = true; IN.tap = TAP_KEEP; IN.held = 0; press('a'); };
  const trigger = (auto) => IN.tap > 0 || (auto && IN.fire && IN.held >= HOLD);
  // Prop Hunt hunter weapons. The shotgun loads one shell every `shell` seconds, then takes `rack` to pump.
  const WEAPONS = [
    { n: 'Rifle', mag: 30, cool: .12, rl: 1.6, rlSnd: 'reload', spread: .02, pel: 1, snd: 'shot', kick: .006 },
    { n: 'SMG', mag: 45, cool: .07, rl: 1.4, rlSnd: 'smg_reload', spread: .05, pel: 1, snd: 'smg', kick: .004 },
    { n: 'Shotgun', mag: 6, cool: .85, rl: 2.4, shell: .32, rack: .48, semi: true, spread: .1, pel: 8, snd: 'shotgun', kick: .045 },
  ];
  const canvas = $('#c');
  E.init(canvas);

  // Remember the slot until release, even across a mode change.
  const pressed=new Map();
  function down(code,e) {
    const k=bindings.slot(G.st?.mode,code);
    if(!k || pressed.has(code) || e.repeat)return;
    pressed.set(code,k);
    if(k==='Mouse0'){pullTrigger();return;}
    if(k==='Mouse2'){IN.alt=true;press('b');press('alt');return;}
    if(k==='WheelUp'||k==='WheelDown'){IN.wheel=k==='WheelUp'?-1:1;return;}
    keyDown(k,e);
  }
  function up(code) {
    const k=pressed.get(code);pressed.delete(code);
    if(!k)return;
    if(k==='Mouse0')IN.fire=false;
    else if(k==='Mouse2')IN.alt=false;
    else IN.keys[k]=false;
    if(k==='KeyG')releaseWheel();
    if(k==='Tab'){G.board=false;renderBoard();}
  }
  addEventListener('keydown', (e) => {
    if (G.chatOpen) {
      if (e.key === 'Escape' && !e.isComposing) closeChat();
      return;
    }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (G.screen !== 'room') return;
    if(e.code==='Escape' && G.st?.mode==='missile' && inPlay() && !e.repeat){
      G.menu=!G.menu;resetControls();
      if(G.menu && document.pointerLockElement)document.exitPointerLock();
      renderMenu();return;
    }
    if(e.code==='Escape' && G.tauntMenu){showTaunts(false);return;}
    if(bindings.slot(G.st?.mode,e.code))e.preventDefault();
    down(e.code,e);
  });
  function keyDown(k,e) {
    if (!IN.keys[k]) {
      if(G.st?.mode==='bomb' && !e.repeat){
        if(k==='KeyJ'||k==='KeyF')press('bbPunch');
        if(k==='KeyK')press('bbBomb');
        if(k==='KeyL')press('bbGrab');
      }
      if (k === 'KeyE') { press('a'); press('e'); }
      if (k === 'KeyF' && G.st?.mode!=='bomb') press(G.st?.mode==='move'?'moveF':'b');
      if(k==='KeyV' && ['mur','slash','ph','gw'].includes(G.st?.mode))pushAct(['trick']);
      if (k === 'KeyG' && !e.repeat) showTaunts(!G.tauntMenu);

      if (k === 'KeyR') press('c');
      if (k === 'KeyQ') press('q');
      if (k === 'KeyX') press('x');
      if (k === 'Digit1' || k === 'Digit2' || k === 'Digit3' || k === 'Digit4') IN.pick = +k.slice(5) - 1;
      if ((k === 'KeyT' || k === 'Enter') && !G.menu) { e.preventDefault(); openChat(); return; }
      if (k === 'Space') press('j');
      if (k === 'Tab') { G.board = true; renderBoard(); }
    }
    IN.keys[k] = true;
    if (k === 'Tab' || k === 'Space' || (e.ctrlKey && locked())) e.preventDefault();
  }
  addEventListener('keyup', e=>up(e.code));
  addEventListener('blur', resetControls);
  // Ctrl is crouch, and a browser closes the tab on Ctrl+W before a page can stop it: ask first while a game is on
  addEventListener('beforeunload', (e) => { if (G.screen === 'room' && inPlay() && !G.solo) { e.preventDefault(); e.returnValue = ''; } });
  const locked = () => document.pointerLockElement === canvas;
  canvas.addEventListener('mousedown', (e) => {
    LM.sfx.init();
    if (G.screen !== 'room' || IN.touch || !inPlay() || G.st?.mode === 'shuf') return; // a card table needs the pointer
    if (!locked()) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (x) { } return; }
    if (G.tauntMenu) { if (e.button === 0) pickTaunt(G.wheel.i); else if (e.button === 2) showTaunts(false); return; }
    e.preventDefault();
    down('Mouse'+e.button,e);
  });
  addEventListener('mouseup',e=>up('Mouse'+e.button));
  canvas.addEventListener('wheel',e=>{
    if(G.screen!=='room'||!inPlay())return;
    const code=e.deltaY>0?'WheelDown':'WheelUp';
    if(e.ctrlKey)e.preventDefault(); // Ctrl is a game key: no page zoom with it
    if(['ph','trash','brawl','hood','move','missile'].includes(G.st.mode)){down(code,e);up(code);}
    else IN.wheel=e.deltaY>0?1:-1;
  },{passive:false});
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // Some browsers report one huge jump right after the mouse is grabbed or when the window
  // regains focus. Those jumps are what made the camera snap, so they are ignored.
  addEventListener('mousemove', (e) => {
    if (!locked()) { if (G.tauntMenu && !IN.touch) pointWheel(e.clientX, e.clientY); return; }
    if (G.skipMouse > 0) { G.skipMouse--; return; }
    const mx = e.movementX || 0, my = e.movementY || 0;
    if (Math.abs(mx) > 220 || Math.abs(my) > 220) {
      // a hard swing on a slow frame gets this far too, so Brawl keeps the turn and only limits it
      if (G.st?.mode === 'brawl' && !G.tauntMenu) { IN.lx += Math.max(-220, Math.min(220, mx)); IN.ly += Math.max(-220, Math.min(220, my)); }
      return;
    }
    if (G.tauntMenu) { aimWheel(G.wheel.x + mx * .9, G.wheel.y + my * .9, true); return; }
    IN.lx += mx; IN.ly += my;
  });
  document.addEventListener('pointerlockchange', () => { G.skipMouse = 3; if (!locked() && !IN.touch) {showTaunts(false);if(G.st?.mode==='move')IN.fire=false;} });
  addEventListener('focus', () => { G.skipMouse = 3; });

  // touch: left side moves, right side looks, buttons act
  const touchEl = $('#touch'), joyEl = $('#joy'), knob = $('#knob');
  // Snowball Fight: what you are holding. 0 snow, 1 cola, 2 potion
  function setSlot(i) {
    const me=meP();
    if (!me || i===G.slot || me.rag>0 || LM.snow.digging()) return;
    if (i && !(me[i===1?'cola':'potion']>0)) { toastNo(i===1?'You have no cola':'You have no potion'); return; }
    G.slot=i; G.charge=0; LM.snow.stopDrink(); pushAct(['hold',i]); SND.play('swap',.5); renderHud(true);
  }
  function resetControls() {
    pressed.clear();
    G.charge = 0;
    Object.assign(IN, { keys: {}, edge: {}, fire: false, alt: false, tap: 0, held: 0, run: false, crouch: false,
      jhold: false, actionId: null, joy: null, look: null, lx: 0, ly: 0, jx: 0, jy: 0, wheel: 0, pick: undefined });
    joyEl.classList.add('hide'); joyEl.classList.remove('fast'); IN.outer=false;
    touchEl.querySelectorAll('.tb.on').forEach(b => b.classList.remove('on'));
    // a page in the background draws no frames, so tell the host now or your fighter keeps running
    if (G.ji && G.st?.mode === 'trash') { G.ji = LM.jenga.rest(); if (G.host) LM.jenga.own(G.hs, pid, G.ji); else publish(true); }
    if (G.ji && G.st?.mode === 'hood') { G.ji = LM.hood.rest(); if (G.host) LM.hood.own(G.hs, pid, G.ji); else publish(true); }
    if (G.bi && G.st?.mode === 'brawl') { G.bi = LM.brawl.rest(); if (G.host) LM.brawl.own(G.hs, pid, G.bi); else publish(true); }
    if (G.bi && G.st?.mode === 'bomb') { G.bi = LM.bomb.rest(); if (G.host) LM.bomb.own(G.hs, pid, G.bi); else publish(true); }
    if (G.bi && G.st?.mode === 'missile') { G.bi = LM.missile.rest(); if (G.host) LM.missile.own(G.hs, pid, G.bi); else publish(true); }
  }
  function setTouch() {
    if (IN.touch) return;
    IN.touch = true;
    document.body.classList.add('touch');
    showScreens();
    // Keep the first touch target mounted until its click is delivered.
  }
  addEventListener('touchstart', () => { setTouch(); LM.sfx.init(); }, { passive: true, capture: true });
  touchEl.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (t.target && t.target.closest && t.target.closest('.tb')) continue;
      if (t.clientX < innerWidth * .42 && !IN.joy) {
        IN.joy = { id: t.identifier, x: t.clientX, y: t.clientY };
        joyEl.style.left = t.clientX + 'px'; joyEl.style.top = t.clientY + 'px'; joyEl.classList.remove('hide');
        knob.style.transform = 'translate(0,0)';
      } else if (!IN.look) IN.look = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
    e.preventDefault();
  }, { passive: false });
  touchEl.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      // a thumb still on an arm button takes over aiming when the other one lifts
      if (!IN.look && t.identifier !== IN.joy?.id && t.target?.closest?.('.tb.arm')) IN.look = { id: t.identifier, x: t.clientX, y: t.clientY };
      if (IN.joy && t.identifier === IN.joy.id) {
        let dx = t.clientX - IN.joy.x, dy = t.clientY - IN.joy.y;
        const l = Math.hypot(dx, dy), max = 50;
        if (l > max) { dx = dx / l * max; dy = dy / l * max; }
        // Ignore thumb drift. Hysteresis keeps sprint steady near the edge.
        const gain = Math.max(0, Math.min(1, (l - 6) / 39)) / (Math.hypot(dx,dy) || 1);
        IN.jx = dx * gain; IN.jy = dy * gain;
        IN.outer = G.autoRun && l >= (IN.outer ? 49 : 64);
        joyEl.classList.toggle('fast', IN.outer && !(G.st?.mode==='slash' && meP()?.t==='k'));
        knob.style.transform = `translate(${dx}px,${dy}px)`;
      } else if (IN.look && t.identifier === IN.look.id) {
        // About 240 CSS pixels for a half-turn at normal speed. Keep pitch steadier.
        IN.lx += (t.clientX - IN.look.x) * 5.5;
        IN.ly += (t.clientY - IN.look.y) * 3.4;
        IN.look.x = t.clientX; IN.look.y = t.clientY;
      }
    }
    e.preventDefault();
  }, { passive: false });
  const tend = (e) => {
    for (const t of e.changedTouches) {
      if (IN.joy && t.identifier === IN.joy.id) { IN.joy = null; IN.jx = IN.jy = 0; IN.outer=false; joyEl.classList.remove('fast'); joyEl.classList.add('hide'); }
      if (IN.look && t.identifier === IN.look.id) IN.look = null;
    }
  };
  touchEl.addEventListener('touchend', tend);
  touchEl.addEventListener('touchcancel', tend);
  for (const b of document.querySelectorAll('.tb')) {
    const k = b.dataset.t;
    b.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (k === 'a') {
        if (IN.actionId != null) return;
        const t = e.changedTouches[0];
        IN.actionId = t.identifier;
        if (b.classList.contains('bomb-throw')) { IN.fire = true; press('throwBomb'); } else pullTrigger();
        // Moves bubble to the same look handler as a swipe on the playfield.
        if (!IN.look) IN.look = { id: t.identifier, x: t.clientX, y: t.clientY };
        if (b.classList.contains('arm')) b.classList.add('on');
      }
      else if (k === 'trick') pushAct(['trick']);
      else if (k === 'duck') { IN.crouch = true; b.classList.add('on'); }
      else if (k === 's') { IN.run = true; b.classList.add('on'); }
      else { if (k === 'j') IN.jhold = true; press(k); }
    }, { passive: false });
    for (const event of ['touchend','touchcancel']) b.addEventListener(event, (e) => {
      e.preventDefault(); e.stopPropagation();
      if (b.classList.contains('arm')) {
        if (IN.look && Array.from(e.changedTouches).some(t => t.identifier === IN.look.id)) IN.look = null;
        b.classList.remove('on');
      }
      if (k === 'a') {
        if (!Array.from(e.changedTouches).some(t => t.identifier === IN.actionId)) return;
        if (IN.look && IN.look.id === IN.actionId) IN.look = null;
        IN.actionId = null;
        IN.fire = false;
        if (event === 'touchcancel') { G.charge = 0; IN.tap = 0; delete IN.edge.throwBomb; }
      }
      if (k === 'duck') { IN.crouch = false; b.classList.remove('on'); }
      if (k === 's') { IN.run = false; b.classList.remove('on'); }
      if (k === 'j') IN.jhold = false;
    }, { passive: false });
  }

  // ---------- chat ----------
  // Each player keeps their last few lines in their presence; everyone shows lines newer than the last one they saw.
  // In Murder the dead can only talk to the dead while a round is on, and everyone shows by their code name.
  const chatClean = (t) => String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  function chatWho(id, fallback) {
    const s = G.st, p = s && s.pl && s.pl[id], live = s && (s.ph === 'play' || s.ph === 'pre');
    if (s && s.mode === 'mur' && live && p && p.cn !== undefined) return { n: CODE_NAMES[(p.cn | 0) % CODE_NAMES.length], c: COLORS[(p.cn | 0) % 10] };
    const cl = p && p.cl !== undefined ? p.cl : 0;
    return { n: (p ? clean(p.nm) : '') || fallback || 'Player', c: COLORS[((cl | 0) % 10 + 10) % 10] };
  }
  function chatLine(id, text, fallback) {
    const s = G.st, p = s && s.pl && s.pl[id], live = s && (s.ph === 'play' || s.ph === 'pre');
    const dead = !!(live && p && p.al !== 1 && s.pl[id]);
    if (s && s.mode === 'mur' && live && dead) { const me = meP(); if (me && me.al === 1) return; }
    const w = chatWho(id, fallback);
    G.chatLog.push({ n: w.n, c: w.c, t: text, dead, at: Date.now() });
    const dropped = G.chatLog.length > 50;
    if (dropped) G.chatLog.shift();
    if (id !== pid) LM.sfx.play('chat_pop', .8);
    renderChat(dropped);
  }
  const chat = $('#chat'), chatInput = $('#chatin'), chatLog = $('#chatlog');
  const atLatest = () => chatLog.scrollHeight - chatLog.scrollTop - chatLog.clientHeight < 12;
  function renderChat(dropped = false) {
    const t = Date.now(), follow = G.chatOpen && atLatest();
    const lines = G.chatOpen ? G.chatLog : G.chatLog.filter(l => t - l.at < 12000).slice(-5);
    const html = lines.map(l => `<div${l.dead ? ' class="dead"' : ''}><b style="color:${hex(l.c)}">${esc(l.n)}${l.dead ? ' (dead)' : ''}:</b> ${esc(l.t)}</div>`).join('');
    // Keep the same message in view when the oldest line expires.
    let previous = chatLog.scrollTop;
    if (dropped && G.chatOpen && !follow && chatLog.children.length > 1) {
      previous -= chatLog.children[1].offsetTop - chatLog.children[0].offsetTop;
    }
    chatLog.innerHTML = html;
    if (G.chatOpen) chatLog.scrollTop = follow ? chatLog.scrollHeight : previous;
  }
  setInterval(() => { if (!G.chatOpen) renderChat(); }, 1000);

  // The keyboard can shrink or pan the visible viewport without resizing the page.
  function fitChat() {
    if (!G.chatOpen) return;
    const v = window.visualViewport, follow = atLatest();
    Object.assign(chat.style, {
      left: (v ? v.offsetLeft : 0) + 'px', top: (v ? v.offsetTop : 0) + 'px',
      width: (v ? v.width : innerWidth) + 'px', height: (v ? v.height : innerHeight) + 'px'
    });
    if (follow) chatLog.scrollTop = chatLog.scrollHeight;
  }
  window.visualViewport?.addEventListener('resize', fitChat);
  window.visualViewport?.addEventListener('scroll', fitChat);
  addEventListener('resize', fitChat);
  function openChat() {
    if (G.screen !== 'room' || G.chatOpen) return;
    G.chatOpen = true;
    resetControls();
    if (document.pointerLockElement) document.exitPointerLock();
    chat.classList.add('open');
    showScreens();
    fitChat();
    renderChat();
    chatLog.scrollTop = chatLog.scrollHeight;
    chatInput.focus({ preventScroll: true });
  }
  function closeChat() {
    G.chatOpen = false;
    chatInput.blur();
    chatInput.value = '';
    chat.classList.remove('open');
    chat.removeAttribute('style');
    showScreens(); renderChat();
  }
  function sendChat(text) {
    text = chatClean(text);
    if (!text) return;
    const t = Date.now();
    if (t - (G.chatAt || 0) < 700) return;
    G.chatAt = t;
    G.chat.n++;
    G.chat = { n: G.chat.n, l: G.chat.l.concat([[G.chat.n, text]]).slice(-3) };
    chatLine(pid, text, G.name);
    publish(true);
    return true;
  }
  function readChat(ros) {
    for (const r of ros.values()) {
      if (r.me) continue;
      if (!r.ch || !Array.isArray(r.ch.l)) { if (G.chatSeen[r.pid] === undefined) G.chatSeen[r.pid] = 0; continue; }
      const seen = G.chatSeen[r.pid];
      if (seen === undefined) { G.chatSeen[r.pid] = +r.ch.n || 0; continue; }
      let top = seen;
      for (const e of r.ch.l) {
        if (!Array.isArray(e) || !(+e[0] > seen)) continue;
        const text = chatClean(e[1]);
        if (text) chatLine(r.pid, text, r.name);
        top = Math.max(top, +e[0]);
      }
      G.chatSeen[r.pid] = top;
    }
  }
  $('#chatform').addEventListener('submit', e => {
    e.preventDefault();
    if (sendChat(chatInput.value)) closeChat();
    else chatInput.focus({ preventScroll: true });
  });
  $('#chatclose').addEventListener('click', closeChat);
  chat.addEventListener('click', e => {
    if (e.target === chat && !chatInput.value.trim()) closeChat();
  });
  $('#chatopen').addEventListener('click', () => openChat());

  // ---------- networking ----------
  function myP() { const m = G.me, r = (v) => Math.round(v * 100) / 100; return [r(m.x), r(m.y), r(m.z), r(m.yaw), r(m.pitch)].concat(trapSeen()); }
  // Trap ages as drawn right now. They keep running between snapshots so traps move smoothly.
  function trapAges() {
    const s = G.st, out = {}, add = s && s.ph !== 'end' ? Math.max(0, Math.min(.25, (Date.now() - G.stAt) / 1000)) : 0;
    if (s && s.ta) for (const k in s.ta) out[k] = s.ta[k] + add;
    return out;
  }
  // The trap a Deathrun runner is on, and its age on this screen, so the host judges what the runner saw.
  function trapSeen() {
    const s = G.st, m = G.me;
    if (!s || s.mode !== 'dr' || s.ph !== 'play' || meP()?.t !== 'r') return [];
    const i = (E.world()?.def.traps || []).findIndex(t => m.z > t.zone[2] - .5 && m.z < t.zone[3] + .5);
    return i < 0 ? [-1, 0] : [i, Math.round((trapAges()[i] ?? -1) * 100) / 100];
  }
  function roster() {
    const m = new Map();
    if (G.net && !G.solo) {
      for (const p of G.net.peers()) {
        if (p.isMe && p.sameTab) continue;
        const q = p.presence || {};
        if (q.lm !== 1 || q.gc !== G.code || typeof q.pid !== 'string' || q.pid.length > 16 || q.pid === pid) continue;
        const prev = m.get(q.pid);
        if (prev && prev.at >= p.updatedAt) continue;
        let pos = null;
        if (Array.isArray(q.p) && q.p.length >= 5 && q.p.slice(0, 5).every(fin)) pos = q.p.slice(0, q.p.length === 7 && q.p.slice(5).every(fin) ? 7 : 5);
        m.set(q.pid, {
          pid: q.pid, name: clean(q.nm) || 'Player', cl: ((q.cl | 0) % 10 + 10) % 10, j: +q.j || 0, p: pos, cr: q.cr === 1,
          m: typeof q.m === 'string' && LM.PROPS[q.m] ? q.m : '', r: fin(q.r) ? q.r : 0, fl: !!q.fl, fb: fin(q.fb) ? Math.max(0, Math.min(100, q.fb)) : 100, si: q.si === 1 || q.si === 2 ? q.si : 0, bi: Array.isArray(q.bi) ? q.bi : null, md: typeof q.md === 'string' && q.md.length <= 161 ? q.md : '', ji: Array.isArray(q.ji) ? q.ji : null, jv: typeof q.jv === 'string' ? q.jv : '',
          a: q.a && typeof q.a === 'object' ? q.a : null, ch: q.ch && typeof q.ch === 'object' ? q.ch : null, h: q.h && typeof q.h === 'object' && q.h.v === 1 ? q.h : null, hj: +q.hj || 0, cast: H.castPick(q.cast), at: p.updatedAt,
        });
      }
    }
    if(G.authority && G.st?.motion)for(const [id,pose] of Object.entries(G.st.motion)){
      if(m.has(id))Object.assign(m.get(id),pose,{a:G.st.fxInputs?.[id]});
    }
    m.set(pid, { pid, name: G.name || 'Player', cl, j: G.jAt, p: myP(), cr: !!G.me.crouch, m: G.me.m, r: G.me.r, fl: G.me.fl, fb: Math.round((G.me.bat === undefined ? 1 : G.me.bat) * 100), si: G.me.sit | 0, a: G.act, h: G.host ? G.st : null, hj: G.hj, cast: G.cast, jv: G.jv || '', md: G.st?.mode === 'missile' ? LM.missile.code() : '', me: true, at: Date.now() });
    return m;
  }
  function elect(ros) {
    let best = null;
    for (const r of ros.values()) {
      if (!r.h || (r.me && !G.host)) continue;
      if (!best || r.hj < best.hj || (r.hj === best.hj && r.pid < best.pid)) best = r;
    }
    const t = Date.now();
    if (best && !best.me) {
      if (G.host) { G.host = false; G.hs = null; }
      G.hostPid = best.pid; G.lastHostSeen = t;
      if (best.h !== G.stRaw) { G.stRaw = best.h; G.st = best.h; G.stAt = best.at; }
    } else if (best && best.me) { G.hostPid = pid; G.lastHostSeen = t; }
    else if (!G.host && t - G.lastHostSeen > 4500) {
      const cands = [...ros.values()].sort((a, b) => (a.j - b.j) || (a.pid < b.pid ? -1 : 1));
      if (cands[0] && cands[0].me) becomeHost(G.st);
    }
  }
  function becomeHost(adopt) {
    G.host = true; G.hj = Date.now(); G.hostPid = pid;
    G.hs = adopt ? H.fix(JSON.parse(JSON.stringify(adopt))) : H.newState(G.wantMode || 'ph');
    G.st = H.pub(G.hs); G.stAt = Date.now();
    if (!adopt && G.code !== 'SOLO' && G.joinedAt) toast('No one was hosting ' + G.code + ', so you are the host now.');
  }
  // While the server simulates a match even its creator runs the guest
  // renderer. Only the lobby is browser-owned, including after a match ends.
  function serverState({gc,owner,h,error}){
    if(G.screen!=='room'||G.solo||gc!==G.code)return;
    if(error)toast(error);
    if(!h){
      if(!G.authority)return;
      h=H.newState(G.st.mode);
    }
    const first=!G.authority, lobby=h.ph==='lobby';
    if(first){
      G.evSeen=-1;G.myRd=-1;G.fxSeen={};
      G.savedRoomConfig=G.st?.cfg;
    }
    if(lobby && G.savedRoomConfig){
      h.cfg={...G.savedRoomConfig,[h.mode]:h.cfg[h.mode]};
      G.savedRoomConfig=null;
    }
    G.authority=lobby?null:owner;
    G.host=false;G.hs=null;G.hostPid=owner;G.lastHostSeen=Date.now();
    G.stRaw=null;G.st=h;G.stAt=Date.now();
    if(first || !G.steps || G.stepRound!==h.rd){
      G.steps=[];G.stepRound=h.rd;G.stepSeq=0;
    }
    if(h.motion)G.ros=roster();
    if(lobby && owner===pid)becomeHost(h);
    onState();
    const pose=h.motion?.[pid];
    if(pose && G.steps.length){
      const last=G.steps.find(e=>e.input[1]===pose.ack);
      G.steps=G.steps.filter(e=>e.input[1]>pose.ack);
      if(last && !G.me.vault && meP()?.al===1){
        const m=G.me,dx=pose.p[0]-last.x,dy=pose.p[1]-last.y,dz=pose.p[2]-last.z;
        // Compare matching simulation times. Carry the correction through
        // pending predictions instead of rewinding to a delayed snapshot.
        if(Math.hypot(dx,dy,dz)>.045){
          if(h.mode==='snow' || h.mode==='slash' || h.mode==='gw'){
            // Ragdolls, moving lifts, vaults and hideout transitions have
            // their own timelines. Don't run those effects a second time.
            for(const q of [m,...G.steps]){q.x+=dx;q.y+=dy;q.z+=dz;}
            if(Math.abs(dy)>.35)m.vy=pose.vy;
          }else{
            // Replay pending moves from the corrected body, including wall
            // contacts, instead of shifting an entire path through a wall.
            const body={x:pose.p[0],y:pose.p[1],z:pose.p[2],vy:pose.vy,hvx:pose.hvx,hvz:pose.hvz,
              og:pose.og,grace:pose.grace,buffer:pose.buffer,jumpSpeed:7.1};
            for(const q of G.steps){
              const [,,dt,x,z,flags]=q.input;
              E.pmove(body,x,z,q.sp,dt,q.rad,q.hgt,{jump:flags&2?7.1:0,cap:h.mode==='dr'?q.sp*1.32:q.sp});
              q.x=body.x;q.y=body.y;q.z=body.z;
            }
            Object.assign(m,body);
          }
        }
      }
    }
    if(first || lobby)publish(true);
  }
  let lastNet = performance.now();
  function netStep(urgent=false) {
    if (G.screen !== 'room') return;
    const t = performance.now(), dt = Math.min(.25, (t - lastNet) / 1000);
    lastNet = t;
    // A disconnected socket has an empty peer list. Don't elect ourselves
    // or remove the other players from a hosted match while reconnecting.
    if (!G.solo && reconnecting()) return;
    const ros = roster();
    G.ros = ros;
    readChat(ros);
    if(G.authority){
      if(Date.now()-G.lastHostSeen<5000){publish(urgent);return;}
      // A lost worker or a server restart returns the room to a fresh lobby.
      serverState({gc:G.code,owner:G.authority,error:'Lost the physics server.'});
      return;
    }
    if (!G.solo) elect(ros);
    if (G.host && G.hs) {
      try { H.tick(G.hs, ros, dt); } catch (e) { console.error(e); }
      G.st = H.pub(G.hs); G.stAt = Date.now();
    }
    publish(urgent || (G.host && G.st && G.st.ph !== lastPh));
    onState();

  }
  LM.net.ticker(() => netStep(), 50);
  function publish(force) {
    if (!G.net || G.solo) return;
    const t = Date.now();
    if (!force && G.netKind!=='server' && t - G.lastPub < 66) return;
    G.lastPub = t;
    const inRoom = G.screen === 'room';
    const p = {
      lm: 1, pid, nm: G.name || 'Player', cl, gc: inRoom ? G.code : null, j: inRoom ? G.jAt : null,
      walk: inRoom && G.authority && G.st.motion ? G.steps?.slice(-40).map(e=>e.input) : null,
      view: inRoom && G.authority && G.st.motion ? myP().slice(3) : null,
      p: inRoom && !G.authority ? myP() : null, m: inRoom ? G.me.m : null, r: inRoom ? Math.round(G.me.r * 100) / 100 : null,
      fl: inRoom ? (G.me.fl ? 1 : 0) : null, fb: inRoom ? Math.round((G.me.bat === undefined ? 1 : G.me.bat) * 100) : null, si: inRoom ? G.me.sit | 0 : 0, cr: inRoom && G.me.crouch ? 1 : 0, a: inRoom ? G.act : null, ch: inRoom && G.chat.n ? G.chat : null, h: inRoom && G.host ? G.st : inRoom && G.authority===pid ? {mode:G.st.mode,ph:G.st.ph} : null, hj: inRoom && G.host ? G.hj : null,
      bi: inRoom && G.st && (G.st.mode === 'brawl' || G.st.mode === 'bomb' || G.st.mode === 'missile') ? G.bi : null,
      md: inRoom && G.st && G.st.mode === 'missile' ? LM.missile.code() : null,
      ji: inRoom && G.st && (G.st.mode === 'trash' || G.st.mode === 'hood') ? G.ji : null, jv: inRoom && G.st && (G.st.mode === 'trash' || G.st.mode === 'hood') ? G.jv : null,
      cast: inRoom && G.st && G.st.mode === 'slash' ? G.cast : null,
    };
    if (G.netKind==='server') return G.net.presence(p);
    let s = JSON.stringify(p);
    if (s.length > 3900 && p.h) {
      p.h = Object.assign({}, p.h, { ev: p.h.ev.slice(-4) });
      s = JSON.stringify(p);
      if (s.length > 3900) { const pl = {}; for (const k in p.h.pl) { const q = p.h.pl[k]; pl[k] = { t: q.t, hp: q.hp, al: q.al, sc: q.sc, outs: q.outs, kos: q.kos, nm: q.nm, cl: q.cl, sp: q.sp, m: q.m, cn: q.cn, gn: q.gn, lo: q.lo, sl: q.sl, br: q.br, sk: q.sk, pie:q.pie,ball:q.ball,dig:q.dig,aim:q.aim,rag:q.rag,hd:q.hd,ld:q.ld,cd:q.cd,dv:q.dv,inv:q.inv,slow:q.slow,fx:q.fx,fxT:q.fxT,soda:q.soda,cola:q.cola,potion:q.potion,hold:q.hold,drink:q.drink,who:q.who,power:q.power,active:q.active,cooldown:q.cooldown,hidden:q.hidden,down:q.down,guard:q.guard,stun:q.stun,blind:q.blind,immune:q.immune,beam:q.beam,shown:q.shown,task:q.task,help:q.help,revives:q.revives,by:q.by,g:q.g,sq:q.sq }; } p.h.pl = pl; delete p.h.order; }
    }
    if (s.length > 3900 && p.ch) p.ch = { n: p.ch.n, l: p.ch.l.slice(-1) };
    G.net.presence(p);
  }
  function pushAct(a) {
    G.act.n++;
    G.act.l = G.act.l.concat([[G.act.n].concat(a)]).slice(-8);
    G.act = { s: G.act.s, n: G.act.n, l: G.act.l };
    publish(true);
  }

  // ---------- reacting to the game state ----------
  function stNow() { return G.st; }
  function remLeft() { const s = G.st; if (!s) return 0; return Math.max(0, s.rem - (Date.now() - G.stAt) / 1000); }
  function meP() { const s = G.st; return s && s.pl ? s.pl[pid] : null; }
  function inPlay() { const s = G.st; return !!s && s.ph !== 'lobby' && s.ph !== 'over'; }
  function plName(id) { const s = G.st; const p = s && s.pl && s.pl[id]; return p ? clean(p.nm) || 'Player' : (id === pid ? G.name : 'Someone'); }

  let lastMode = '', lastPh = '', lastMap = '', lastSeed = 0, lastBodyRound = -1;
  function onState() {
    const s = G.st;
    if (!s) return;
    const mode = H.MODES[s.mode] ? s.mode : 'ph';
    SND.bombMode(mode==='bomb' && inPlay());
    const mapName = typeof s.map === 'string' && LM.MAPS[s.map] ? s.map : H.MODES[mode].map;
    const seed = mode === 'ph' ? s.ps | 0 : 0;
    if (mode !== lastMode || mapName !== lastMap || seed !== lastSeed) { lastMode = mode; lastMap = mapName; lastSeed = seed; stainFor(mode); E.loadMap(mapName, false, seed); clearViews(); applyNight(); G.camSnap = true; }
    if (s.ph !== lastPh) {
      if(lastPh==='pre' && s.ph==='play' && ['slash','bomb','missile'].includes(mode) && meP()){
        firstRoundKeys(s,meP()); if(mode==='slash') roleBanner(meP().t);
      }
      lastPh = s.ph;
      if (s.ph === 'lobby') {
        G.myRd = -1;
        G.board = G.menu = false;
        resetControls();
        finMenu(false);
        renderMenu();
        $('#lobby').scrollTop = 0;
      }
      showScreens();
      renderBoard();
    }
    if (s.ph === 'lobby') renderLobby();
    if (s.rd!==lastBodyRound) { E.ragdolls.clear(); E.effects.clear(); lastBodyRound=s.rd; }
    // events
    const evs = Array.isArray(s.ev) ? s.ev : [];
    const maxN = evs.reduce((a, e) => Math.max(a, e[0] | 0), 0);
    if (G.evSeen < 0) G.evSeen = maxN;
    else for (const e of evs) { if ((e[0] | 0) > G.evSeen) { G.evSeen = e[0] | 0; try { onEv(e); } catch (x) { console.error(x); } } }
    if (maxN < G.evSeen - 50) G.evSeen = maxN;
    // a new round: go to your spawn
    const me = meP();
    if (inPlay() && s.rd !== G.myRd && me) {
      G.myRd = s.rd;
      G.kick = G.swapT = 0;
      for(const model of [gun,...phGuns]) resetWeaponPose(model);
      const m = G.me;
      if (Array.isArray(me.sp)) { m.x = me.sp[0]; m.z = me.sp[1]; m.yaw = me.sp[2] || 0; }
      m.y = Array.isArray(me.sp) && me.sp.length > 3 ? me.sp[3] : 0; m.vy = 0; m.pitch = 0; m.ammo = 30; m.w = 0; m.ammoW = [30, 45, 6]; G.camSnap = true; G.charge = 0; m.reload = m.cue = 0; IN.tap = 0; m.stam = 1; m.fl = s.mode !== 'slash'; m.vault = null; m.bat = 1; m.flDead = false; m.sit = 0; m.seat = null; m.aim = m.aimTap = false; G.gwTrack = -1; m.tauntCd = 0; m.useCd = 0; G.spotPulse = 0; G.glow = null; m.r = m.yaw; m.rlock = false;
      m.m = me.t === 'p' ? 'smallbox' : '';
      m.buffer = m.grace = m.hvx = m.hvz = 0; m.crouch = false; G.dcam = null; G.free = null; G.punch = G.punchR = 0; G.hpSeen = undefined;
      G.specId = ''; clearPrints();
      G.slot = 0;
      if (s.mode === 'brawl') m.pitch = -.24;
      // A returning spectator can still have a team from before disconnecting.
      if (me.t && me.al === 1) roleBanner(me.t);
      if(!['bomb','slash','missile'].includes(s.mode) || s.ph!=='pre') firstRoundKeys(s,me);
      applyNight();
      renderBoard();
    }
    const W = E.world();
    if (W) { E.setGate(s.mode === 'slash' ? (s.exits || []).map(g => g.open) : 0); E.setPallets(s.mode === 'slash' ? s.pal : null); E.setSlots((s.fz || []).filter(f => f.in).length); }
  }
  function applyNight() {
    const W = E.world(), s = G.st;
    if (!W) return;
    const me = meP();
    if (W.night) { E.scene.fog.near = me && me.t === 'k' ? 5 : 6; E.scene.fog.far = me && me.t === 'k' ? 30 : 27; }
  }

  // ---------- sound helpers ----------
  // 3D sounds go through LM.sfx.at (HRTF, distance muffling, per-key rate limits); your own sounds stay 2D.
  const SND = LM.sfx;
  const STEP_OF = { wood: 'step_wood', carpet: 'step_carpet', tile: 'step_tile', metal: 'step_metal', snow: 'step_grass', grass: 'step_grass', dirt: 'step_grass' };
  const IMPACT_OF = { wood: 'impact_wood', carpet: 'impact_wood', metal: 'impact_metal' };
  function snd3(name, p, vol, key) { if (p && fin(p[0]) && fin(p[1]) && fin(p[2])) SND.at(name, p[0], p[1], p[2], vol === undefined ? 1 : vol, key); }
  // a bullet hitting something: kind is the surface kind if known, flesh for people
  function impactAt(x, y, z, kind, flesh, key) {
    if (!fin(x) || !fin(y) || !fin(z)) return;
    if (flesh) { SND.at('impact_flesh', x, y, z, .64, key); return; }
    kind = kind || E.matAt(x, y, z);
    if (!kind) return;
    SND.at(IMPACT_OF[kind] || 'impact_concrete', x, y, z, kind === 'grass' || kind === 'dirt' ? .25 : .52, key);
  }
  // the kind of what a ray hit (a map box, a prop, a person)
  function hitKind(h) { const u = h && h.object && h.object.userData; if (!u) return null; if (u.pp || u.np !== undefined) return 'flesh'; if (u.wp !== undefined) return 'wood'; return u.mk || E.matAt(h.point.x, h.point.y, h.point.z); }
  // footsteps for one body. st keeps the step timer and air time; o: {own, key, crouch, vol, vy}
  function feet(st, dt, x, y, z, spd, og, o) {
    if (!og) { st.air = (st.air || 0) + dt; st.vmin = Math.min(st.vmin || 0, o.vy || 0); st.t = Math.min(st.t === undefined ? .1 : st.t, .1); return; }
    if (st.air > 0) {
      if (st.air > .6 || (st.vmin || 0) < -7) { if (o.own) SND.play('land', .75); else SND.at('land', x, y + .05, z, .9, o.key); }
      if (st.air > .2) st.t = .2;
      st.air = 0; st.vmin = 0;
    }
    if (spd < .9) { st.t = Math.min(st.t === undefined ? .1 : st.t, .1); return; }
    st.t = (st.t === undefined ? .1 : st.t) - dt;
    if (st.t > 0) return;
    st.t = o.crouch ? .6 : spd > 6 ? .3 : spd > 3.4 ? .42 : .52;
    const name = STEP_OF[E.surfaceAt(x, z, y)] || 'step_concrete';
    const run = spd > 6 ? 1.15 : 1, k = (o.vol === undefined ? 1 : o.vol) * run * (o.crouch ? .28 : 1);
    if (o.own) SND.play(name, .32 * k);
    else SND.at(name, x, y + .05, z, .85 * k, o.key);
  }
  // reverb per map: [outside, under a roof]
  const ROOMS = { maple: ['outdoor', 'indoor'], gondola: ['outdoor', 'outdoor'], grinder: ['hall', 'hall'], ring: ['outdoor', 'outdoor'], house: ['outdoor', 'indoor'], office: ['outdoor', 'indoor'], manor: ['outdoor', 'indoor'], roof: ['outdoor', 'indoor'], yard: ['outdoor', 'indoor'], plaza: ['outdoor', 'indoor'], camp: ['dark', 'dark'], farm: ['dark', 'dark'], lava: ['hall', 'hall'], sky: ['outdoor', 'outdoor'], station: ['outdoor', 'hall'], shift:['dark','dark'], abbey:['dark','dark'], timber:['dark','dark'], relay: ['hall', 'hall'], harbor: ['outdoor', 'outdoor'], mall: ['outdoor', 'hall'], school: ['outdoor', 'indoor'], depot: ['outdoor', 'hall'], ship: ['outdoor', 'indoor'], castle: ['outdoor', 'hall'] };
  function roomFor(W, x, y, z) {
    const r = ROOMS[W.name] || (W.night ? ['dark', 'dark'] : ['outdoor', 'indoor']);
    return r[0] === r[1] ? r[0] : (E.roofAbove(x, y, z) ? r[1] : r[0]);
  }
  // the hit marker by the crosshair: a hit you dealt, or a kill (red, bigger)
  function hitMark(kill) {
    const el = $('#hitm');
    el.classList.remove('on', 'kill'); void el.offsetWidth;
    el.classList.add('on'); if (kill) el.classList.add('kill');
    clearTimeout(G.hmT); G.hmT = setTimeout(() => el.classList.remove('on', 'kill'), kill ? 260 : 150);
    SND.play(G.st?.mode==='bomb'?'bb_point':'hitmarker', kill ? 1 : .75);
  }
  // what killed you, for the death cam
  function deathCause(vic, by, how) {
    const s = G.st, mode = s && s.mode;
    if (mode === 'mur') return 'Unknown attacker';
    if (mode === 'dr') return how === 'fall' ? 'The fall' : how === 'trap' || !by ? 'A trap' : plName(by);
    if (how === 'storm') return by ? plName(by)+' and the storm' : 'The snowstorm';
    if (mode === 'ph' && !by) return 'The furniture';
    return by && by !== vic ? plName(by) : 'The world';
  }
  function startDcam(by, label, look) {
    if (G.dcam && Date.now() - G.dcam.t0 < 3000) return;
    G.dcam = { t0: Date.now(), by: by || '', label, look: look || null, x: G.me.x, y: G.me.y, z: G.me.z, yaw: G.me.yaw, pitch: G.me.pitch };
    SND.play('flatline', .8);
    renderHud(true);
  }

  function fallen(id,at,source,kind) {
    const s=G.st, pl=s.pl[id], v=views.get(id);
    if (!pl || !at) return false;
    const look=charLook({id,cl:pl.cl|0},pl,s);
    const yaw=id===pid?G.me.yaw:v?.cur.yaw || 0;
    E.ragdolls.spawn(id,look,at,yaw,source,kind,s.mode==='mur',v?.char);
    if (v) v.root.visible=false;
    return true;
  }
  function onEv(e) {
    const k = e[1], s = G.st, mine = meP();
    const posOf = (id) => { if (id === pid) return [G.me.x, G.me.y, G.me.z]; const v = views.get(id); return v ? [v.cur.x, v.cur.y, v.cur.z] : null; };
    const up = (p, h) => p ? [p[0], p[1] + h, p[2]] : null;
    if (gwc.event(e)) return;
    if (s.mode === 'brawl' && LM.brawl.event(e, brawlCtx(0))) return;
    if (s.mode === 'bomb' && LM.bomb.event(e, brawlCtx(0))) return;
    if (s.mode === 'missile' && LM.missile.event(e, brawlCtx(0))) return;
    if (s.mode === 'trash' && LM.jenga.event(e, jengaCtx(0))) return;
    if (s.mode === 'hood' && LM.hood.event(e, jengaCtx(0))) return;
    if(e[1]==='report'){if(e[2]===pid){feed(e[3]);SND.play('clue',.45);}return;}
    if (s.mode === 'move' && LM.move.event(e, { hitMark, s, m: G.me, id: pid, touch: IN.touch, say, feed, snd: SND, name: plName, shake: v => { G.shake = Math.max(G.shake || 0, v); } })) return;
    if (s.mode === 'shuf' && LM.shuffle.event(e, shufCtx(0))) return;
    if (k === 'r') { /* handled by the round change */ }
    else if (k === 'go') {
      SND.play('go', .66);
      if (s.mode === 'ph') say(mine && mine.t === 'h' ? 'Go find them!' : 'The hunters are coming', mine && mine.t === 'h' ? 'Shooting furniture costs you health' : 'Stay still and blend in');
      if (s.mode === 'slash') say(mine && mine.t === 'k' ? 'Patrol the stations' : 'Restore power', mine && mine.t === 'k' ? 'Markers show every generator. Watch for windows and pallets' : 'Find generators with amber lamps. Two are spares');
      if (s.mode === 'mur') say(mine && mine.t === 'm' ? 'Get them one by one' : 'Stay together', mine && mine.t === 'm' ? 'Collect clues as cover. Strike when nobody is watching.' : mine && mine.gn ? 'You have the revolver. Find the murderer' : 'Collect seven green clues for a revolver');
      if (s.mode === 'dr') say(mine && mine.t === 'd' ? 'Set off the traps' : 'Go!', mine && mine.t === 'd' ? 'Stand at a window button and tap Trap' : 'Reach the end room');
      if (s.mode==='dodge') say('Grab a pie!',IN.touch?'Tap Take pie at the table behind you, then Throw':'E at the table behind you, then click to throw');
      if (s.mode === 'brawl') say('Brawl!', LM.Brawl.ARENAS[s.map].hint, 3000);
      if (s.mode==='snow') say('Snowball fight!',IN.touch?'Scoop snow, then hold Throw':'E to scoop. Hold click to throw. Walk over drinks to pocket them.');
      if (s.mode === 'trash') say(...LM.jenga.go(mine?.t));
      if (s.mode === 'hood') G.msgUntil = 0;   // its street was announced in the warm-up
      if (s.mode === 'bomb') say('Go!', LM.bomb.intro(s)[1], 2600);
    } else if (k === 'sb') {
      // a snowball landed: thrower, victim, stacks, health the thrower got back
      if (e[2] === pid) { if (e[6]) hitMark(false); if (e[6]) feed('+' + (e[4]>=4 ? 1 : .5) + ' point' + (e[4]>=4 ? '' : 's') + (e[5] >= 1 ? ' · +' + Math.round(e[5]) + ' health' : '')); }
      LM.snow.struck(e, pid, SND);
      if (e[3] === pid && e[6]) { G.charge = 0; G.shake = Math.max(G.shake || 0, .25 + .1 * e[4]); }
    }
    else if (k === 'it') LM.snow.took(e, pid, { say, toast, snd: SND, at: posOf(e[2]), touch: IN.touch });
    else if (k === 'dk') { LM.snow.drank(e, pid, { say, toast, snd: SND, at: posOf(e[2]) }); if (e[2]===pid && !(mine?.[e[3]?'potion':'cola']>0)) G.slot = 0; }
    else if (k === 'k') {
      const [, , vic, by, x, y, z, how] = e;
      const gy = fin(y) ? y : 0;
      { const dm = Math.hypot(x - G.me.x, z - G.me.z); if (vic === pid) G.shake = Math.max(G.shake || 0, .9); else if (dm < 6) G.shake = Math.max(G.shake || 0, .35 * (1 - dm / 6)); }
      if (s.mode==='snow') LM.snow.release(vic);
      const body=fallen(vic,[x,gy,z],by && posOf(by),how);
      if (s.mode==='snow' && how==='snow') LM.snow.died(vic);
      const bloody = s.mode!=='dodge' && s.mode!=='snow' && how!=='fall' && how!=='water';
      if (bloody) {
        E.fx('blood', [x, gy + 1.2, z], {from:by && posOf(by)});
        if (how === 'g') SND.at('impact_flesh', x, gy + 1.2, z, 1, 'kf' + vic);
        else if (s.mode==='slash' || ['knife','k','kt'].includes(how)) SND.at('stab', x, gy + 1.2, z, 1, 'kf' + vic);
      } else if (s.mode==='snow') LM.snow.party(x,gy,z,SND);
      else E.fx('poof', [x, gy + .4, z]);
      // a dying sound, and the thud of the body landing (your own death is the flatline instead)
      if (vic !== pid && how !== 'fall' && s.mode!=='snow' && (body || bloody)) {
        SND.at('die', x, gy + 1.2, z, .9, 'kd' + vic);
      }
      let line;
      if (s.mode === 'mur') line = how === 'g' ? codeOf(by) + ' shot ' + codeOf(vic) : how === 'ww' ? 'The sheriff ' + codeOf(vic) + ' shot an innocent and died' : codeOf(vic) + ' was killed';
      else if (s.mode === 'dr') line = how === 'fall' ? plName(vic) + ' fell' : how === 'trap' || !by ? plName(vic) + ' was caught by a trap' : plName(by) + ' won the duel against ' + plName(vic);
      else if (s.mode === 'gw') line = plName(by) + ' found ' + plName(vic);
      else if (s.mode==='dodge') { line=plName(by)+' pied '+plName(vic); SND.play('thud',.65); }
      else if (s.mode==='snow') { line = !by ? plName(vic)+' froze in the storm' : how==='storm' ? plName(by)+' knocked '+plName(vic)+' into the storm' : plName(by)+' snowballed '+plName(vic); if (by===pid) line+=' · +'+LM.snow.S.score.knockout+' points'; else if (Array.isArray(e[8]) && e[8].includes(pid)) line+=' · Assist +'+LM.snow.S.score.assist; }
      else line = by ? plName(by) + ' got ' + plName(vic) : plName(vic) + ' shot too much furniture';
      if (s.mode !== 'mur') feed(line); // Murder keeps deaths secret, like the original
      if (vic === pid) {
        if (s.mode === 'ph') say(mine && mine.t === 'h' ? 'You ran out of health' : 'You were found!', 'You can watch the others now');
        else if (s.mode === 'mur') say(how === 'g' ? 'You were shot' : how === 'kt' ? 'A thrown knife got you' : 'You were killed', 'You can watch the others now');
        else if (s.mode === 'dr') say(how === 'fall' ? 'You fell' : how === 'trap' || !by ? 'A trap got you' : 'You lost the duel', 'You can watch the others now');
        else if (s.mode==='dodge') say('Splattered!', 'Watch your team');
        else if (s.mode==='snow') say(how==='storm'?'Frozen solid':'Snowed under','You can watch the others now');
        else if (s.mode === 'gw') say('You were found!', 'You are a ghost now. Hunters cannot see you.');
        else say('You were caught', 'You can watch the others now');
        const hidden=s.mode==='mur';
        startDcam(!hidden && by && by !== pid ? by : '', deathCause(vic, by, how), null);
      }
      if (by === pid && vic !== pid) hitMark(true);
    } else if (k === 'u') {
      // a taunt: e[4] is 1 for one made by hand, else an automatic one. Everyone, its maker included, starts it on this event.
      const p = posOf(e[2]), i = (e[3] | 0) % SND.taunts;
      if (e[2] === pid) {
        G.me.tauntCd = TAUNT_CD; // count from the host's event, so the host is ready again when this page says so
        SND.taunt(i, pid, null); E.fx('note', [G.me.x, G.me.y + 1.6, G.me.z]);
        if (!e[4]) feed('You taunted on your own: you were quiet too long');
      } else if (p) { SND.taunt(i, e[2], up(p, 1.2)); E.fx('note', [p[0], p[1] + 1.6, p[2]]); }
    } else if (k === 'sr') {
      // the host refused a shape change that came too soon after the last one
      if (e[2] === pid) { if (typeof e[3] === 'string' && LM.PROPS[e[3]]) G.me.m = e[3]; G.me.useCd = Math.max(G.me.useCd, .8); toastNo('Too soon: you can change shape once every 2 seconds'); }
    } else if (k === 'sp') {
      // Slasher: the killer has seen you
      if (e[2] === pid) {
        SND.play('seen', .9); G.spotPulse = 1; G.glow = { id: e[3], until: Date.now() + 2000 };
        feed('The slasher has seen you!');
      }
    } else if (k === 's') {
      const p = posOf(e[2]);
      if (p) {
        const weapon=views.get(e[2])?.hgun;
        if(weapon?.visible) E.fireWeapon(weapon);
        const start=weapon?.visible ? weapon.localToWorld(weapon.userData.muzzle.clone()).toArray() : up(p,1.45);
        E.fx('tracer',start,[e[3], e[4], e[5]]);
        snd3(s.mode === 'mur' || s.mode === 'dr' || s.mode === 'gw' ? 'revolver' : 'shot', up(p, 1.45), .9, 'g' + e[2]);
        let flesh = false;
        for (const v of views.values()) if (v.vis && Math.hypot(v.cur.x - e[3], v.cur.z - e[5]) < .6 && e[4] > v.cur.y - .1 && e[4] < v.cur.y + 2) flesh = true;
        impactAt(e[3], e[4], e[5], null, flesh);
      }
    } else if (k==='wound' || k==='down') {
      const at=posOf(e[2]);
      if (at) E.fx('blood',up(at,1.15),{from:posOf(e[3]),minor:k==='wound'});
      if (k==='wound') {
        if (e[2]===pid) say('Injured','Run! Your next hit will drop you.',1600);
        return;
      }
      feed(plName(e[2])+' needs rescue');
      if (e[2]===pid) say('Downed','Crawl toward a teammate for rescue.');
    }
    else if (k==='saved') feed(plName(e[3])+' rescued '+plName(e[2]));
    else if (k==='tune') {
      const f=s.fz[e[3]];
      if (!e[4] && f) {
        SND.at('gen_fault',f.x,f.y+1,f.z,1,'g'+e[3]);
        if (Math.hypot(f.x-E.camera.position.x,f.z-E.camera.position.z)<40) E.fx('fault',[f.x,f.y+1.05,f.z]);
      }
      if (e[2]===pid) {
        if (e[4]) { SND.play('ui_tick',.8); toast(e[4]===2?'Perfect repair':'Good repair'); }
        else feed('Short circuit! Charge lost. Restart the generator.'); // the arc is the error sound
      }
    }
    else if (k==='f') {
      const f=s.fz?.[e[3]];
      if (f) SND.at('gen_catch',f.x,f.y+1,f.z,1,'g'+e[3]);
      feed(plName(e[2])+' restored a station');
    }
    else if (k==='power') {
      if (e[2]===pid) { SND.play('sense',.65); toast(e[3]+' activated'); }
      else if (e[3]==='Surge' && mine?.al===1) SND.play('sense',.5);
      else if (e[3]==='Flare' && mine?.al===1) {
        SND.play('sense',.5);
        if (mine.t==='k') toastNo('A flare marks you for 6s'); else toast(plName(e[2])+' marked the Slasher');
      }
      if (e[3]==='Vanish') { const p=e[2]===pid?[G.me.x,G.me.y,G.me.z]:posOf(e[2]); if (p) E.fx('poof',[p[0],p[1]+.8,p[2]]); }
    }
    else if (k==='shown') {
      if (e[2]===pid && e[3]==='Scent') { SND.play('spotted',.7); toastNo('The Slasher smells blood and can see you for 5s'); }
      else if (e[2]===pid) { SND.play('spotted',.7); toastNo(mine?.task ? 'Surge! Repair interrupted. The Slasher can see you' : 'Surge! The Slasher can see you for 5s'); }
    }
    else if (k==='g') { SND.play('gate',.5); say('The exits have power',mine?.t==='k'?'Markers show both gates. Stop them opening one':'Follow the markers and open a gate'); }
    else if (k==='open') {
      const g=E.world()?.def.gates?.[e[3]];
      if (g) SND.at('gate',g[0],1.5,g[2],1,'exit'+e[3]);
      say('An exit is open!',mine?.t==='k'?'Cut them off':'Run for the open gate');
      feed(plName(e[2])+' opened an exit');
    }
    else if (k==='brace') {
      if (e[2]===pid) { SND.play('thud',.9); G.shake=Math.max(G.shake || 0,.5); toast('You braced the hit. Run!'); }
      else if (e[3]===pid) toastNo('They shrugged it off');
      if (e[2]!==pid) snd3('thud',posOf(e[2]),1,'br'+e[2]);
    }
    else if (k==='vault') {
      const p=posOf(e[2]), v=views.get(e[2]), def=E.world()?.def, o=(e[3]?def?.pallets:def?.vaults)?.[e[4]];
      if (e[2]!==pid) snd3('thud',p,.6,'va'+e[2]);
      if (p && v && o) {
        const to=H.vaultEnd(def,e[3],e[4],p[0],p[2]);
        v.vault={t:0,time:H.vaultFor(s.pl[e[2]]),yaw:crossing(o,p[0],p[2],to)};
      }
    }
    else if (k==='drop' || k==='broke') {
      const o=E.world()?.def.pallets?.[e[3]];
      if (o) { SND.at('thud',o[0],.8,o[1],1,'pal'+e[3]); SND.at('install',o[0],.8,o[1],.8,'palb'+e[3]); E.fx('poof',[o[0],.5,o[1]]); }
      if (k==='drop' && e[4]) {
        if (e[4]===pid) { G.me.vault=null; toastNo('Stunned by a pallet'); G.punch=.14; }
        else if (e[2]===pid) toast('Slasher stunned. Run!');
      }
    }
    else if (k==='dazzle') {
      if (e[3]===pid) { blindFlash(H.torch.blind); SND.play('blind',.8); }
      else if (e[2]===pid) { SND.play('ui_tick',.9); toast('Slasher blinded. Run!'); G.me.bat=Math.max(.02,G.me.bat-.25); }
    }
    else if (k === 'e') { feed(plName(e[2]) + (s.mode === 'dr' ? ' reached the finish' : ' escaped')); if (e[2] === pid) say(s.mode === 'dr' ? 'You made it!' : 'You escaped!', 'Nice running'); }
    else if (k === 'lo') { if (e[2] === pid) { SND.play('clue', .8); const me2 = meP(); if (me2) toast('Clue ' + (me2.lo | 0) + ' of 7'); } else { const p = posOf(e[2]); if (p) snd3('clue', up(p, .4), .5, 'lo' + e[2]); } }
    else if (k === 'lb') { if (e[2] === pid) { G.me.cool = 0; SND.play('clue_done', .9); setTimeout(() => SND.play('revolver_reload', .7), 500); say('Seven clues earned you a revolver', 'One shot, then a slow reload. Do not shoot an innocent'); } }
    else if (k === 'lp') { if (e[2] === pid) { SND.play('clue_done', .8); toast('Seven clues earned you a point'); } }
    else if (k === 'rdm') {
      const p = posOf(e[2]);
      if (p) snd3('impact_metal', [p[0], p[1] + .1, p[2]], .6, 'rdm');
      if (e[2] === pid) { blindFlash(4); SND.play('blind', .9); G.me.cool = 0; say('You shot an innocent', 'You dropped the gun, and you are blinded and slowed', 4500); }
    }
    else if (k === 'kt') { const p = posOf(e[2]); if (e[2] === pid) SND.play('knife_throw', .9); else snd3('knife_throw', up(p, 1.5), 1, 'kt' + e[2]); }
    else if (k === 'kh') { if ([e[2], e[3], e[4]].every(fin)) { SND.at('knife_hit', e[2], e[3], e[4], 1, 'kh'); if (e[5]) SND.at('impact_flesh', e[2], e[3] + 1, e[4], .8, 'khf'); } }
    else if (k === 'kp') { if (e[2] === pid) { SND.play('swap', .8); toast('You have your knife back'); } }
    else if (k === 'kr') { if (e[2] === pid) { SND.play('swap', .8); toast('Your knife came back to you'); } }
    else if (k === 'dg') { if (e[2] === pid) { SND.play('disguise', .7); say('Disguised as ' + codeOf(pid), 'Everyone sees that name and colour until you kill again', 3200); } }
    else if (k === 'fc') {
      if (e[2] === pid) { SND.play('clue_done', .8); say('You made it!', IN.touch ? 'Pick the finale' : 'Pick the finale: 1 Freerun · 2 Knife · 3 Pistol · 4 Brawl', 5000); }
      else feed(plName(e[2]) + ' reached the end room and is picking the finale');
    }
    else if (k === 'fm') {
      const [, , m, w, d] = e, nm = FIN_NAMES[m] || 'Finale';
      SND.play('go', .6);
      if (m === 'free') say('Freerun', plName(w) + ' picked freerun: stay alive for 20 seconds');
      else say(nm + ' duel', (w === pid ? 'You' : plName(w)) + ' against ' + (d === pid ? 'you' : plName(d) + ' (Death)'), 4500);
      if (w === pid || d === pid) { G.me.reload = 0; G.me.cool = .8; G.me.stabCd = .8; }
    }
    else if (k === 'tp') {
      if (e[2] === pid && [e[3], e[4], e[5]].every(fin)) { const m = G.me; m.x = e[3]; m.z = e[4]; m.y = e[5]; m.yaw = fin(e[6]) ? e[6] : m.yaw; m.pitch = 0; m.vy = 0; m.hvx = m.hvz = 0; m.crouch = false; G.camSnap = true; }
    }
    else if (k === 'hd') {
      const p = posOf(e[3]);
      if (p) E.fx('blood',up(p,e[5]?1.6:1.15),{from:posOf(e[2]),minor:true});
      if (p) SND.at('impact_flesh', p[0], p[1] + 1.2, p[2], .9, 'hd' + e[3]);
      if (e[2] === pid) hitMark(false);
      if (e[3] === pid) G.shake = Math.max(G.shake || 0, .35);
    }
    else if (k === 'sw') { const v = views.get(e[2]); if (v) { v.swing = 1; snd3('swing', [v.cur.x, v.cur.y + 1.3, v.cur.z], .8, 'sw' + e[2]); } }
    else if (k === 'gg') { if (e[2] === pid) { G.me.cool = 0; SND.play('revolver_reload', .8); say('You took the revolver', 'Shoot the murderer, but not an innocent'); } }
    else if (k === 'ww') { /* the sheriff's own death line covers it */ }
    else if (k === 'tr') {
      const t = (E.world().def.traps || [])[e[3]];
      if (t) {
        const [x1, x2, z1, z2] = t.zone, tx = (x1 + x2) / 2, tz = (z1 + z2) / 2;
        if (t.btn) { if (e[2] !== pid) SND.at('click', t.btn[0], 1.1, t.btn[1], 1, 'tb'); }
        const world = E.world();
        const kind = t.kind, snd = { spike: ['trap_spike', 250, .2], fire: ['trap_fire', 150, .5], crush: ['trap_crush', 450, .3], push: ['trap_push', 200, .7], drop: ['thud', 300, 0] }[kind] || ['boom', 0, .5];
        setTimeout(() => {
          if (E.world() !== world || !inPlay()) return;
          E.effects.trap(kind,tx,tz);
          SND.at(snd[0], tx, snd[2], tz, 1, 'tr' + e[3]);
          if (kind === 'drop') SND.at('gate', tx, 0, tz, .7, 'trd' + e[3]);
          G.shake = Math.max(G.shake || 0, Math.max(0, .7 - Math.hypot(G.me.x - tx, G.me.z - tz) / 20));
        }, snd[1]);
      }
    }
    else if (k === 'nk') {
      const ny = fin(e[6]) ? e[6] : 0;
      const npc=gwc.crowd.get(e[2]);
      E.ragdolls.spawn('npc:'+e[0],gwc.look(e[7]|0),[e[4],ny,e[5]],e[8] || npc?.cur.yaw || 0,posOf(e[3]),'g',false,npc?.char);
      E.fx('blood', [e[4], ny + 1.2, e[5]], {from:posOf(e[3])}); SND.at('impact_flesh', e[4], ny + 1.2, e[5], 1, 'nk');
      if (e[3] === pid) { toastNo('That was an innocent villager'); G.shake = Math.max(G.shake || 0, .5); G.me.pitch += .06; }
    }
    else if (k === 'l') feed(plName(e[2]) + ' left');
    else if (k === 'w') roundEnd(e[2]);
  }

  const FIN_NAMES = { free: 'Freerun', knife: 'Knife', pistol: 'Pistol', brawl: 'Brawl' };
  // a white flash that fades over sec seconds (blinded)
  function blindFlash(sec) {
    const el = $('#flash');
    if (!el) return;
    el.className = 'white'; el.style.transition = 'none'; el.style.opacity = '1';
    clearTimeout(G.blindT);
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = 'opacity ' + sec + 's cubic-bezier(.5,0,.8,1)'; el.style.opacity = '0'; }));
    G.blindT = setTimeout(() => { el.className = ''; }, sec * 1000 + 100);
  }
  // A short, non-modal reference for the role actually assigned this match.
  function firstRoundKeys(s,p) {
    const card=$('#round-keys');
    card.hidden=true;
    if(s.rd!==1 || p.al!==1) return;
    const mode=s.mode, t=p.t, touch=IN.touch, rows=[];
    card.dataset.mode=mode;
    const add=(keys,label,button=keys)=>{ if(!touch || button) rows.push([touch?button:bindings.hint(mode,keys),label]); };
    const launcher=mode==='trash' && t==='boss';
    const hunter=mode==='gw' && t==='s';
    if(mode==='missile' && G.st?.cfg?.missile?.quick){
      add('1-3','Pick a missile','Tap a missile'); add('Space','Launch, then boost','Launch'); add('Mouse','Steer','Drag'); add('RMB','Slow motion','');
      add('E','Blow it up early','Detonate'); add('Q','Switch missile / flak gun','Gun'); add('LMB','Fire the flak gun','Fire');
    }else if(mode==='missile'){
      add('Space','Launch, then hold to burn','Launch / Thrust'); add('Mouse','Steer: the nose follows','Drag'); add('Wheel','Engine power','');
      add('LMB','Hold to look round','');  add('Ctrl','Snap the nose to the view',''); add('F / E','Flare / detonate','Flare / Detonate');
      add('Shift / R','Super boost / grapple',''); add('RMB / C','Slow motion / drag chute','');
      add('Q','Switch missile / gun','Gun');
    }else if(mode==='shuf'){
      add('1-7','Play a card','Tap a card'); add('Space','Escape / duck / pass','Duck'); add('B','Pay the Dealer','Pay'); add('R','Ready in the shop','Ready');
    }else if(launcher){
      add('A D','Slide','Stick X'); add('W S','Raise or lower','Stick Y');
      add('Mouse','Aim','Drag'); add('Hold LMB','Release to launch','Hold to fire');
      add('Q F / Wheel','Cycle props','Next prop'); add('1-3','Select prop','');
    }else{
      add(mode==='bomb'?'WASD / Arrows':'WASD',mode==='bomb'?'Move / roll when down':'Move','Stick');
      if(mode!=='bomb') add('Mouse',mode==='brawl'?'Turn / swing':'Look','Drag');
      if(['mur','ph','gw','slash'].includes(mode))add('V',mode==='gw'?'Question local':mode==='ph'?(t==='p'?'Leave a decoy':'Scan for decoys'):mode==='mur'?(t==='m'?'Cut power':'Examine body'):t==='s'?'Bandage or locate escape hatch':'Track the hatch','');
      if(!hunter) add('Shift',mode==='brawl'?'Dropkick in air':'Sprint',mode==='brawl'?'Kick':'Sprint');
      add('Space',mode==='brawl'?'Jump / lift / climb':mode==='bomb'?'Jump / mash to escape':'Jump','Jump');
      if(!['bomb','brawl','trash','hood'].includes(mode) && !(mode==='ph' && t==='p')) add('C / Ctrl','Crouch','Crouch');
    }
    switch(mode){
      case 'bomb':
        add('F / J','Punch / escape / drop','Punch');add('LMB / E / K','Pull bomb / throw','Bomb');add('RMB / L','Grab / throw','Grab');break;
      case 'brawl':
        add('LMB / RMB','Hold to reach and grab','Left / Right');
        add('Both + Space','Lift, release to throw','Both + Jump');add('E / F','Headbutt','Head');break;
      case 'slash':
        add('Q',p.power||'Ability',p.power||'Ability');
        add('Space',t==='k'?'Vault / break pallet':'Vault / drop pallet','Jump');
        if(t==='k') add('LMB','Strike','Strike');
        else {add('E','Repair / sync / rescue / open','Repair');add('F','Toggle torch','Light');}break;
      case 'ph':
        if(t==='p'){add('E','Copy prop','Disguise');add('R','Lock rotation','Lock');add('G','Choose sound','Taunt');add('F','Random taunt','');}
        else {add('LMB','Fire','Shoot');add('R','Reload','Reload');add('1-3 / F / Wheel','Switch weapon','Switch');}break;
      case 'mur':
        if(t==='m'){add('R','Draw / hide','Draw');add('LMB','Stab','Stab');add('RMB / F','Throw knife','Throw');add('E','Copy identity','Disguise');}
        else add('LMB','Fire when armed','Shoot');break;
      case 'gw':
        if(hunter){add('Hold Shift','Aim','Aim');add('LMB','Fire','Shoot');}
        else {add('E','Job / hideout','Use');add('Q','Track next task','Next');}break;
      case 'move':
        add('E','Pick up / help / put down','Pick up'); add('Hold LMB','Grip / release','Grip'); add('RMB','Rotate / shove','Shove'); add('Wheel','Reach / select gear',''); add('F','Throw / trade at stall','Trade'); break;
      case 'hood': add('1-4 / Wheel','Select inventory slot','Tap an item'); add('LMB / E','Use what you hold','Use item'); add('Mouse / F Q','Aim / change prop on the crane','Next prop'); break;
      case 'dodge': add('E','Pick up at table','Take pie');add('LMB','Throw','Throw');break;
      case 'dr': if(t==='d') add('E / LMB','Activate trap','Trap');else add('1-4','Choose finale','Finale');
        add('LMB','Duel attack','Attack');break;
      case 'snow': add('E','Scoop / lift','Scoop');add('Hold LMB','Charge and release','Throw');
        add('RMB / F','Cancel throw','Cancel');add('1','Equip drink','Drink slot');add('LMB','Drink when held','Drink');break;
    }
    card.classList.toggle('bomb-keys',mode==='bomb');
    card.innerHTML='<strong>'+esc(H.MODES[mode].name)+' <i>Controls</i></strong>'+
      rows.map(([key,text])=>'<div><kbd>'+esc(key)+'</kbd><span>'+esc(text)+'</span></div>').join('')+
      (touch?'':'<footer>'+bindings.key(mode,'Tab')+' &middot; Scores &nbsp; '+bindings.key(mode,'KeyT')+' &middot; Chat &nbsp; Esc &middot; Release mouse</footer>');
    void card.offsetWidth;
    card.hidden=false;
  }
  function roleBanner(t) {
    const s = G.st;
    if (s.mode === 'ph') say(t === 'h' ? 'You are a Hunter' : 'You are a Prop', t === 'h' ? 'Wait while the props hide' : 'Look at something and tap Disguise, then hide');
    else if (s.mode === 'bomb') say(...LM.bomb.intro(s), 4500);
    else if (s.mode === 'missile') return; // the build panel introduces the round
    else if (s.mode === 'slash') {
      const name=meP()?.power, who=H.slashCast[t]?.[meP()?.who];
      say(who?'You are '+who.name:t==='k'?'You are the Slasher':'You are a Survivor',H.slashPowers[name]?name+' - '+H.slashPowers[name].info:'Find the generators');
    }
    else if (s.mode === 'mur') { const me = meP(); say(t === 'm' ? 'You are the Murderer' : me && me.gn ? 'Bystander with a gun' : 'You are a Bystander', 'Your code name is ' + codeOf(pid)); }
    else if (s.mode === 'dr') say(t === 'd' ? 'You are Death' : 'You are a Runner', t === 'd' ? 'Walk your corridor and set off traps from the windows' : 'Wait for Go. Jump gaps and bait traps before crossing.');
    else if (s.mode==='dodge') say(t==='red'?'Red team':'Blue team','Pies are on the tables behind you. One hit puts you out.');
    else if (s.mode === 'brawl') say(LM.MAP_TITLES[s.map], IN.touch ? 'Hold an arm button and drag fast to swing. Keep still on someone to grab' : 'Hold a mouse button to stretch that arm, then flick the mouse to swing');
    else if (s.mode==='snow') say('Snowball Fight','Last one standing wins. Stay out of the storm.');
    else if (s.mode==='move') say(...LM.move.role(t, IN.touch));
    else if (s.mode==='shuf') return; // the Dealer already announces the act
    else if (s.mode === 'trash') say(...LM.jenga.role(t, IN.touch));
    else if (s.mode === 'hood') say(...LM.hood.role(t, IN.touch));
    else if (s.mode === 'gw') say(t === 's' ? 'You are a Hunter' : 'You are a Hider', t === 's' ? 'The Hiders have a head start' : 'Get into the crowd before the Hunters can see');
  }
  function endSound(good) { SND.play(good ? 'win' : 'lose', .72); }
  function roundEnd(w) {
    const s = G.st, mine = meP();
    const last = s.rd >= ((s.cfg && s.cfg[s.mode] && s.cfg[s.mode].rounds) || 1);
    const next = s.rotation?.[0];
    const follow = last ? 'Final scores coming up' : next ? 'Next map · ' + (LM.MAP_TITLES[next] || next) : 'Next round soon';
    let title = '', good = false;
    if (s.mode === 'ph') { title = w === 'h' ? 'Hunters win' : 'Props win'; good = mine && ((w === 'h' && mine.t === 'h') || (w === 'p' && mine.t === 'p')); }
    else if (s.mode === 'bomb') { const [head, line] = LM.bomb.result(w, s, pid); return say(head, line + ' · ' + follow, G.reduce?4500:2800); }
    else if (s.mode === 'missile') { const [head, line, won] = LM.missile.result(w, s, pid); endSound(won); return say(head, line + ' · ' + follow, 6500); }
    else if (s.mode === 'mur') {
      const mid = Object.keys(s.pl).find(id => s.pl[id].t === 'm');
      title = (w === 'i' ? 'Bystanders win' : 'The murderer wins');
      good = mine && ((w === 'i' && mine.t === 'i') || (w === 'm' && mine.t === 'm'));
      endSound(good);
      say(title, (mid ? 'The murderer was ' + plName(mid) + ' (' + codeOf(mid) + ') · ' : '') + follow, 6500);
      return;
    }
    else if (s.mode === 'dr') { title = w === 'r' ? 'Runners win' : 'Death wins'; good = mine && ((w === 'r' && mine.t === 'r') || (w === 'd' && mine.t === 'd')); }
    else if (s.mode==='dodge') { title=w==='draw'?'Draw':w==='red'?'Red wins':'Blue wins'; good=mine?.t===w; }
    else if (s.mode === 'brawl') {
      const id = String(w).slice(2), won = id && s.pl[id].sc >= s.cfg.brawl.rounds;
      endSound(id === pid);
      return say(!id ? 'Draw' : won ? plName(id) + ' wins the match' : plName(id) + ' wins the round', won ? 'Final scores coming up' : (!id ? 'Nobody gets the point · ' : '') + 'First to ' + s.cfg.brawl.rounds + ' · Next: ' + (LM.MAP_TITLES[next] || 'next round'), 7500);
    }
    else if (s.mode==='snow') { const id=String(w).slice(2); title=id?plName(id)+' wins':'Nobody survived'; good=id===pid; }
    else if (s.mode==='move') { const [head, line, won] = LM.move.result(w, s, pid); endSound(won); return say(head, line + ' · ' + follow, 6500); }
    else if (s.mode === 'trash') { const [head, why] = LM.jenga.over(s); endSound(mine?.t === w); return say(head, why + ' · ' + follow, 4500); }
    else if (s.mode === 'hood') { const [head, why] = LM.hood.over(s); endSound(mine?.t === 'v' && mine.al === 1); return say(head, why + ' · ' + follow, 4500); }
    else if (s.mode==='shuf') { const [head, line, won] = LM.shuffle.result(w, s, pid); endSound(won); return say(head, line + ' · ' + follow, 6500); }
    else if (s.mode === 'gw') { title = w === 'h' ? 'Hiders win' : 'Hunters win'; good = mine && ((w === 'h' && mine.t === 'h') || (w === 's' && mine.t === 's')); }
    else { title = w === 's' ? 'Survivors escaped' : 'The slasher wins'; good = mine && ((w === 's' && mine.t === 's') || (w === 'k' && mine.t === 'k')); }
    endSound(good);
    say(title, follow, s.mode==='dodge'?2800:6500);
  }

  // ---------- local player ----------
  const lookDir = new T.Vector3();
  function frozen() {
    const s = G.st, me = meP();
    if (!s || !me || me.al !== 1) return true;
    return ((s.mode==='snow' || s.mode==='move') && me.rag>0) || (s.ph==='pre' && H.startLocked(s.mode,me.t)) || gwc.rooted();
  }
  // seconds a snowball has been held at full charge
  function snowHeld() { return G.charge>=1 ? (performance.now()-G.chargeT)/1000-LM.snow.S.charge : 0; }
  // the waiting lift you are standing on, or -1
  function snowLift(m,s) { const L=LM.snow.lifts(LM.snow.roundTime(s,remLeft()),s.lifts), i=LM.snow.liftUnder(m,L); return i>=0 && !L[i].busy ? i : -1; }
  // Third person sits over the right shoulder; walls pull it in. A thin wall never comes between you and the view.
  const thirdOn = () => (G.st?.mode === 'slash' && meP()?.t === 's') && meP()?.al === 1 && inPlay();
  function shoulder() {
    const m = G.me, cp = Math.cos(m.pitch), head = new T.Vector3(m.x, (G.eyeY ?? m.y) + 1.6 - .6 * (G.crK || 0), m.z);
    const dir = new T.Vector3(-Math.sin(m.yaw) * cp, Math.sin(m.pitch), -Math.cos(m.yaw) * cp);
    const side = .55; // close to the middle, so a torch lands where the view points
    const arm = new T.Vector3(Math.cos(m.yaw) * side, .3, -Math.sin(m.yaw) * side).addScaledVector(dir, -3.3);
    return { head, dir, arm, full: arm.length() };
  }
  // ---------- hunter reloads ----------
  // Every sound is played from here, on the frame it belongs to. Switching guns, dying or a new round clears
  // m.reload and m.cue, and nothing is left on a timer to play afterwards.
  function startReload(wpn, delay = 0) {
    const m = G.me;
    m.cue = 0;
    if (wpn.shell) m.reload = (wpn.mag - m.ammo) * wpn.shell + wpn.rack;
    else {
      m.reload = wpn.rl;
      if (delay) m.cue = delay; else SND.play(wpn.rlSnd, .7);
    }
  }
  function reloadStep(dt, wpn, mag) {
    const m = G.me, was = m.reload;
    m.reload -= dt;
    if (m.cue > 0 && (m.cue -= dt) <= 0) SND.play(wpn.rlSnd, .7);
    if (wpn?.shell) {
      const left = Math.max(0, Math.ceil((m.reload - wpn.rack) / wpn.shell - 1e-6));
      while (wpn.mag - m.ammo > left) { m.ammo++; SND.play('shell', .7); }
      const pump = wpn.rack - .2;
      if (was > pump && m.reload <= pump) SND.play('pump', .7);
    }
    if (m.reload <= 0) m.ammo = wpn ? wpn.mag : mag;
  }
  function updateLocal(dt) {
    const s = G.st, m = G.me, me = meP();
    gwc.pad(dt);
    // look
    const sens = .0024 * G.sens;
    if(s.mode==='move' && me?.hd && IN.alt){
      m.turnX=IN.lx; m.turnY=IN.ly;
    }else {m.yaw -= IN.lx * sens; m.pitch -= IN.ly * sens;}
    IN.lx = IN.ly = 0;
    m.pitch = Math.max(-1.45, Math.min(1.45, m.pitch));
    if (s.mode === 'brawl') {
      // the host's physics moves you; only the controls are read here
      if (!me || me.al !== 1 || !inPlay()) { G.bi = null; return; }
      const q = LM.brawl.control({ IN, m, dt });
      G.bi = q.a;
      if (G.host) LM.brawl.own(G.hs, pid, q.a); else if (q.changed) publish(true); else if (q.aim) publish();
      return;
    }
    if (s.mode === 'bomb') {
      if (!me || me.al !== 1 || !inPlay()) { G.bi = null; return; }
      const q = LM.bomb.control({ IN, dt });
      G.bi = q.a;
      // Clear the reference once fighting starts so it can't cover the left lane.
      if(s.rd===1 && s.ph==='play' && q.changed && (q.a[0]&7))$('#round-keys').hidden=true;
      if (G.host) LM.bomb.own(G.hs, pid, q.a); else if (q.changed) publish(true);
      return;
    }
    if (s.mode === 'missile') {
      if (!me || me.al !== 1 || !inPlay()) { G.bi = null; return; }
      const q = LM.missile.control({ IN, dt, m, s, id: pid });
      G.bi = q.a;
      if (G.host) LM.missile.own(G.hs, pid, q.a); else if (q.changed) publish(true);
      return;
    }
    if (s.mode === 'shuf') { LM.shuffle.input(shufCtx(dt, { IN, m })); return; } // seated: cards and keys only
    if (s.mode === 'trash') {
      // the host's physics moves you here too, and people who are out still walk about on the lobby island
      if (!me || !inPlay()) { G.ji = null; return; }
      const q = LM.jenga.control({ IN, m, s, me, spec: G.specId, vote: jengaVote });
      G.ji = q.a;
      if (G.host) LM.jenga.own(G.hs, pid, q.a); else if (q.changed) publish(true); else if (q.aim) publish();
      return;
    }
    if (s.mode === 'hood') {
      if (!me || !inPlay()) { G.ji = null; return; }
      const q = LM.hood.control({ IN, m, s, me, id: pid, spec: G.specId, vote: jengaVote });
      G.ji = q.a;
      if (G.host) LM.hood.own(G.hs, pid, q.a); else if (q.changed) publish(true); else if (q.aim) publish();
      return;
    }
    if (!me || me.al !== 1 || !inPlay()) { G.charge = 0; m.vault = null; m.crouch = false; m.hvx = m.hvz = 0; m.sit = 0; m.seat = null; m.reload = m.cue = 0; IN.tap = 0; return; }
    const t = me.t, mode = s.mode;
    // view punch when you lose health
    if (G.hpSeen !== undefined && G.hpRd === s.rd && me.hp < G.hpSeen) { const d = G.hpSeen - me.hp; G.punch = Math.min(.14, (G.punch || 0) + .01 + d * .005); G.punchR = (Math.random() < .5 ? -1 : 1) * Math.min(.06, .006 + d * .003); }
    G.hpSeen = me.hp; G.hpRd = s.rd;
    // move
    let mx = (IN.keys.KeyD ? 1 : 0) - (IN.keys.KeyA ? 1 : 0) + IN.jx;
    let mz = (IN.keys.KeyW ? 1 : 0) - (IN.keys.KeyS ? 1 : 0) - IN.jy;
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    if (frozen()) { mx = mz = m.hvx = m.hvz = m.buffer = m.grace = 0; }
    if (m.sit) { mx = mz = 0; m.crouch = false; }
    // crouch: hold Ctrl or C. You stay down while something is over your head. A disguised prop can't crouch.
    const wantCrouch = !!(IN.keys.ControlLeft || IN.keys.ControlRight || IN.keys.KeyC || IN.crouch) && !(mode === 'ph' && t === 'p') && !m.sit;
    if (wantCrouch || me.down) m.crouch = true;
    else if (m.crouch && E.canStand(m, .35, 1.8)) m.crouch = false;
    // sprint and stamina: everyone can sprint (hold Shift, or the Sprint button), except the slasher
    const wantSprint = (IN.keys.ShiftLeft || IN.keys.ShiftRight || IN.run || IN.outer) && Math.hypot(mx, mz) > .3 && !m.crouch && !(mode === 'gw' && t === 's');
    const sp = H.runStep(s,me,m,wantSprint,dt);
    const sy = Math.sin(m.yaw), cy = Math.cos(m.yaw);
    const wx = cy * mx - sy * mz, wz = -sy * mx - cy * mz;
    // jump: a tap, or hold it to hop again the moment you land (bunny hop). Only Deathrun lets hops build speed.
    // Slasher: at a window or pallet the jump input vaults, drops or breaks instead
    const block = mode === 'slash' && s.ph === 'play' && !me.down && !me.stun && !m.vault && me.task?.[0] !== 'break' ? obstacleHere() : null;
    if (block && (IN.edge.j || (IN.edge.e && t === 'k')) && m.useCd <= 0) useObstacle(block);
    const jump = (IN.edge.j || IN.keys.Space || IN.jhold) && !frozen() && !m.sit && !me.down && !block && !m.vault;
    if (t === 'p' && !m.rlock) m.r = m.yaw;
    const [rad, hgt] = H.walkDims(m);
    const wasAir = !m.og;
    if (mode==='snow') LM.snow.ride(m,LM.snow.lifts(LM.snow.roundTime(s,remLeft()),s.lifts));
    if (m.vault) vaultStep(dt);
    else if (m.sit) { m.hvx = m.hvz = 0; m.vy = 0; m.og = true; }
    else if (mode==='snow' && me.rag>0) LM.snow.drag(pid,m,dt,rad,hgt);
    else if (mode==='move' && me.rag>0) LM.move.drag(m,dt,rad,hgt);
    else {
      const ox = m.x, oz = m.z;
        E.pmove(m, wx, wz, sp, dt, rad, hgt, { jump: jump ? 7.1 : 0, cap: mode === 'dr' ? sp * 1.32 : sp });
      if (mode === 'gw') gwc.barrier(m, ox, oz);
    }
    if(G.authority && s.motion && dt>0){
      const flags=(wantSprint?1:0)|(jump?2:0)|(wantCrouch?4:0);
      const input=[s.rd,++G.stepSeq,Math.min(.1,dt),wx,wz,flags];
      G.steps.push({input,x:m.x,y:m.y,z:m.z,sp,rad,hgt});
      if(G.steps.length>128)G.steps.shift();
      if(IN.edge.j)publish(true);
    }
    if (!m.og && !wasAir && m.vy > 6) SND.play(STEP_OF[E.surfaceAt(m.x, m.z, m.y)] || 'step_concrete', .18);
    // your own footsteps (quiet, 2D)
    if(!me.blow)feet(G.feet.me || (G.feet.me = {}), dt, m.x, m.y, m.z, Math.hypot(m.hvx, m.hvz), m.og, { own: true, crouch: m.crouch, vy: m.vy, vol: t === 'p' ? .6 : 1 });
    // timers
    m.cool -= dt; m.tauntCd -= dt; m.useCd -= dt; m.stabCd -= dt; m.swing = Math.max(0, m.swing - dt * 3);
    if (mode === 'slash' && t === 's') battery(dt);
    if (m.reload > 0) reloadStep(dt, mode === 'ph' && t === 'h' ? WEAPONS[m.w] : null, 30);
    if (IN.fire) IN.held += dt;
    if (IN.tap > 0) { if (s.ph !== 'play') IN.tap = 0; else if (!IN.fire) IN.tap -= dt; }
    // actions
    const live = s.ph === 'play' || (s.ph === 'pre' && !frozen());
    if (mode==='slash' && s.ph==='play' && !me.down &&
        (IN.edge.q || (t==='k'?IN.edge.b:IN.edge.c))) {
      if (me.cooldown>0) toastNo(me.power+' ready in '+Math.ceil(me.cooldown)+'s');
      else if (me.power==='Mend' && (me.hp!==50 || me.guard>0)) toastNo('Mend after the injury burst ends');
      else if (me.power==='Scent' && !Object.values(s.pl).some(q=>q.t==='s' && q.al===1 && !q.down && q.hp<100)) toastNo('Nobody is injured');
      else pushAct(['power']);
    }
    if (mode === 'ph' && t === 'h') {
      // switch weapons: 1 2 3, the mouse wheel, F or the Switch button
      let want = IN.pick !== undefined ? IN.pick : IN.edge.b ? (m.w + 1) % 3 : IN.wheel ? (m.w + IN.wheel + 3) % 3 : m.w;
      IN.pick = undefined; IN.wheel = 0;
      if (want !== m.w && want >= 0 && want < 3) {
        resetWeaponPose(phGuns[m.w]);
        G.kick = 0;
        m.ammoW[m.w] = m.ammo; m.w = want; m.ammo = m.ammoW[want]; m.reload = m.cue = 0; m.cool = Math.max(m.cool, .35);
        SND.play('swap', .6); G.swapT = .35; renderHud(true);
      }
      const wpn = WEAPONS[m.w];
      if (IN.edge.c && m.reload <= 0 && m.ammo < wpn.mag) startReload(wpn);
      if (trigger(!wpn.semi) && s.ph === 'play' && m.cool <= 0 && m.reload <= 0) {
        if (m.ammo <= 0) { if (IN.tap > 0) SND.play('dryfire', .8); m.cool = .25; startReload(wpn, .22); }
        else { m.ammo--; m.cool = wpn.cool; shoot(wpn, m.w); }
        IN.tap = 0;
      } else if (IN.edge.a && !IN.edge.e && s.ph === 'play' && m.reload > 0 && m.ammo <= 0) { IN.tap = 0; SND.play('dryfire', .6); }
    } else if (mode === 'ph' && t === 'p') {
      if (IN.edge.a) {
        const tg = aimProp();
        if (tg && tg.type !== m.m) {
          if (m.useCd > 0) toastNo('You can change shape again in ' + m.useCd.toFixed(1) + ' s');
          else { m.m = tg.type; m.useCd = SWAP_CD; E.fx('poof', [m.x, m.y + .3, m.z]); SND.play('disguise', .6); }
        }
      }
      if (IN.edge.b) { if (IN.touch) showTaunts(!G.tauntMenu); else makeTaunt(-1); }
      if (IN.edge.c) { m.rlock = !m.rlock; SND.play('ui_tick', .6); toast(m.rlock ? 'Rotation locked' : 'Rotation unlocked'); }
    } else if (mode === 'mur') {
      if (t === 'm') {
        const out = !!s.kf, body = s.ph === 'play' ? nearBody() : '';
        // E (or Disguise) over a body takes its code name and colour instead of stabbing
        if ((IN.edge.e || (IN.touch && IN.edge.c)) && body && m.useCd <= 0) { m.useCd = .8; pushAct(['dg', body]); }
        else if (!out && s.ph==='play' && (IN.edge.c || (me.hidden && IN.edge.a))) { pushAct(['hideKnife']); SND.play('swap',.65); }
        else if (!me.hidden && IN.edge.a && live && m.stabCd <= 0) {
          if (out) { if (!IN.edge.e) toastNo('Your knife is out: walk over it to get it back'); }
          else {
            m.stabCd = 1; m.swing = 1;
            const tg = nearestAhead(2.3, 1.05, (v) => v.pl && v.pl.al === 1);
            pushAct(tg ? ['k', tg] : ['w']);
            SND.play('swing', .7);
          }
        }
        // right click (or Throw) throws the knife
        if (!me.hidden && IN.edge.b && s.ph === 'play') {
          if (out) toastNo('Your knife is out: walk over it to get it back');
          else if (m.stabCd <= 0) { m.stabCd = 1; m.swing = 1; pushAct(['kt', Math.round(m.yaw * 1000) / 1000, Math.round(m.pitch * 1000) / 1000]); }
        }
      } else if (me.gn && (IN.edge.a || IN.fire) && s.ph === 'play' && m.cool <= 0) {
        // one shot, then a slow reload
        m.cool = 3; shootChar('revolver');
        setTimeout(() => { const q = meP(); if (q && q.al === 1 && q.gn) SND.play('revolver_reload', .7); }, 1700);
      } else if (me.gn && IN.edge.a && s.ph === 'play' && m.cool > 0) SND.play('dryfire', .6);
    } else if (mode==='dodge' && s.ph==='play') {
      // E (or Take pie) only picks up. Click (or Throw) only throws.
      if ((IN.edge.e || (IN.touch && IN.edge.c)) && m.useCd<=0) {
        if (pieHeld()) toastNo('You can only carry one pie');
        else if (!pieNear()) toastNo('Go to a pie table on your side');
        else {
          pushAct(['take']); m.useCd=.2; m.threw=0; SND.play('pick');
          if (G.host) netStep(true);
        }
      } else if (IN.edge.a && !IN.edge.e && m.useCd<=0) {
        if (!pieHeld()) toastNo('Take a pie from your table first');
        else if (Math.cos(m.yaw)*(t==='red'?1:-1)<=0) toastNo('Face the other team');
        else {
          pushAct(['pie',m.yaw,m.pitch]); m.threw=performance.now(); m.swing=1; m.useCd=.2; SND.play('swing',.75);
          if (G.host) netStep(true);
        }
      }
    } else if (mode==='move') {
      LM.move.input({ IN, m, me, s, id: pid, pushAct, toastNo, snd: SND, host: G.host, netStep });
    } else if (mode==='snow') {
      const down=me.rag>0, busy=me.dig>0 || me.drink>0 || LM.snow.digging() || LM.snow.drinks(), live=s.ph==='play' && !down;
      const scoop=IN.edge.e || (IN.touch && IN.edge.c), click=(IN.edge.a || IN.edge.throwBomb) && !IN.edge.e;
      // 1 (or the drink button) takes your drink out, and puts it away again
      if (live && !G.charge && (IN.pick===0 || (IN.touch && IN.edge.b))) {
        if (G.slot) setSlot(0);
        else if (me.cola || me.potion) setSlot(me.cola?1:2);
        else toastNo('You have no drink');
      }
      const lift=scoop && live ? snowLift(m,s) : -1;
      if (lift>=0) { pushAct(['lift',lift]); SND.play('install',.7); m.useCd=.4; if (G.host) netStep(true); }
      else if (live && scoop && !busy && !G.charge && m.useCd<=0) {
        const pile=LM.snow.near(s,m);
        if (me.ball>=LM.snow.S.max) toastNo('Your snowball is as big as it gets');
        else if (pile) {
          G.slot=0; LM.snow.stopDrink(); pushAct(['scoop',pile[0]]); LM.snow.startDig(); m.useCd=.3;
          if (G.host) netStep(true);
        } else toastNo('Stand next to a snow pile');
      }
      // hold to wind up, let go to throw, right click to cancel
      if (live && click && !busy && G.slot) {
        if (G.slot===1 && me.hp+(me.soda||0)>=100) toastNo('You are at full health');
        else { pushAct(['drink',G.slot]); LM.snow.startDrink(G.slot); if (G.host) netStep(true); }
      } else if (live && click && !busy && !G.charge && m.cool<=0) {
        if (!me.ball) toastNo('No snow. Scoop some from a pile');
        else { G.charge=.001; G.chargeT=performance.now(); }
      }
      if (G.charge>0) {
        if (!live || !me.ball || IN.edge.b) G.charge=0;
        else if (IN.fire && snowHeld()<LM.snow.S.hold) {
          const was=G.charge;
          G.charge=Math.max(.001,Math.min(1,(performance.now()-G.chargeT)/1000/LM.snow.S.charge));
          if (was<1 && G.charge===1) SND.play('ui_tick',.8);
          // the last three seconds tick
          const tick=Math.floor(snowHeld()); if (tick!==G.heldTick && tick>=2) SND.play('ui_tick',.6); G.heldTick=tick;
        } else {
          const power=Math.round(G.charge*100)/100;
          pushAct(['snow',Math.round(m.yaw*1e4)/1e4,Math.round(m.pitch*1e4)/1e4,power]); G.charge=0; G.aimOn=false; m.swing=.8; m.cool=.35; SND.play('swing',.5+power*.4);
          if (power>.6) G.shake=Math.max(G.shake || 0,.1+power*.15);
          if (G.host) netStep(true);
        }
      }
      if (!!G.aimOn!==G.charge>0) { G.aimOn=G.charge>0; pushAct(['aim',G.aimOn?1:0]); }
    } else if (mode === 'dr') {
      const fn = s.fn && typeof s.fn === 'object' ? s.fn : null;
      // the first runner into the end room picks the finale: 1-4, or the buttons
      if (fn && fn.st === 'choose' && fn.w === pid && IN.pick !== undefined && IN.pick >= 0 && IN.pick < 4) { pushAct(['fc', IN.pick]); SND.play('ui_confirm', .8); }
      const duel = fn && fn.st === 'duel' && (fn.w === pid || fn.d === pid) && s.ph === 'play';
      if (duel) {
        const opp = fn.w === pid ? fn.d : fn.w;
        if (fn.m === 'pistol') {
          // the Murder revolver: one shot, then a slow reload
          if (IN.edge.a && m.cool <= 0) {
            m.cool = 3; shootChar('revolver');
            setTimeout(() => { if (G.st?.mode === 'dr' && G.st.fn?.st === 'duel' && meP()?.al === 1) SND.play('revolver_reload', .7); }, 1700);
          } else if (IN.edge.a) SND.play('dryfire', .6);
        } else if (IN.edge.a && m.stabCd <= 0) {
          m.stabCd = fn.m === 'knife' ? .7 : .5; m.swing = 1; m.punchSide=m.punchSide?0:1;
          const tg = nearestAhead(fn.m === 'knife' ? 2.5 : 2.3, 1.1, (v) => v.id === opp && v.vis);
          pushAct(tg ? ['k', tg] : ['w']);
          SND.play('swing', .7);
        }
      } else if (t === 'd' && IN.edge.a && s.ph === 'play' && m.useCd <= 0 && !(fn && fn.st === 'duel')) { const i = nearTrap(); if (i >= 0) { m.useCd = .15; SND.play('click',.8); pushAct(['tr', i]); if (G.host) netStep(true); } else toastNo('Walk up to a green button at a window'); }
    } else if (mode === 'gw') gwc.actions(dt);
    else if (mode === 'slash' && t === 'k') {
      if (IN.edge.a && live && m.stabCd <= 0 && !m.vault && !me.stun && me.task?.[0] !== 'break' && !(IN.edge.e && block)) {
        m.stabCd = 1.2; m.swing = 1;
        const tg = nearestAhead(2.3, 1.05, (v) => v.pl && v.pl.t === 's' && v.pl.al === 1);
        if (tg) pushAct(['k', tg]); else { pushAct(['w']); }
        SND.play('swing', .7);
      }
    } else if (mode === 'slash' && t === 's') {
      if (IN.edge.b) {
        if (m.flDead) { SND.play('flashlight_click', .5); toastNo('The battery is flat: it works again at 15%'); }
        else { m.fl = !m.fl; SND.play('flashlight_click', .7); }
      }
      if (IN.edge.a && live && m.useCd <= 0) {
        const u = survivorUse();
        if (me.task?.[0]==='repair' && gauge.stamp===me.task[2]) {
          if (!gauge.sent && gauge.phase>=0) {
            gauge.sent=true;
            pushAct(['tune',gauge.stamp,gauge.phase]);
            m.useCd=.15;
          }
        } else if (['vault','drop'].includes(u?.[0])) { if (!m.vault) useObstacle(u); }
        else if (u) { m.useCd=.25; pushAct(u); }
      }
    }
  }
  // Dodgeball: empty-handed beside one of your own pie tables, by the same test as the host
  function pieNear() {
    const s = G.st, me = meP(), m = G.me, W = E.world();
    return !!W && s.mode==='dodge' && s.ph==='play' && me?.al===1 && !me.pie && H.pieTable(W.def,me.t,m.x,m.y,m.z)>=0;
  }
  // A thrown pie leaves the hand at once, without waiting for the host's next update.
  const pieHeld = () => !!meP()?.pie && !(performance.now()-G.me.threw<600);
  // Slasher windows and pallets
  function obstacleHere() {
    const m = G.me, W = E.world();
    return W ? H.obstacle(W.def, G.st.pal, meP()?.t === 'k', m.x, m.y, m.z) : null;
  }
  function useObstacle(o) {
    const m = G.me;
    m.useCd = .3; pushAct(o);
    if (o[0] !== 'vault') return;
    const [x, z] = H.vaultEnd(E.world().def, o[1], o[2], m.x, m.z);
    const over = (o[1] ? E.world().def.pallets : E.world().def.vaults)[o[2]];
    m.vault = { from: [m.x, m.y, m.z], to: [x, z], t: 0, time: H.vaultFor(meP()), slow: meP().t === 'k', yaw: crossing(over, m.x, m.z, [x, z]) };
    m.crouch = false; SND.play('swing', .3);
  }
  function vaultStep(dt) {
    const m = G.me, v = m.vault, k = Math.min(1, (v.t += dt) / v.time);
    [m.x, m.y, m.z] = H.vaultAt(v.from, v.to, k, v.slow);
    m.vy = 0; m.og = true; m.hvx = m.hvz = 0;
    if (k === 1) { m.y = v.from[1]; m.vault = null; SND.play('thud', .25); }
  }
  // which way a body faces while it crosses: square to the sill, whatever the angle of approach
  const crossing = (o, x, z, to) => o[2] ? Math.atan2(-Math.sign(to[0] - x), 0) : Math.atan2(0, -Math.sign(to[1] - z));
  // Markers drawn over the picture, through walls: generators and powered gates for the Slasher,
  // powered gates for survivors, and the nearest pie table for an empty-handed Dodgeball player. They stick to the screen's edge when their target is out of view.
  const pins = [], pinAt = new T.Vector3();
  function slashPins() {
    const s = G.st, me = meP(), list = [];
    if (G.screen === 'room' && s?.mode === 'slash' && s.ph === 'play' && me?.al === 1 && !me.down && !me.blind) {
      if (me.t === 'k' && !s.gate) (s.fz || []).forEach((f, i) => list.push([f.x, f.y + 1.9, f.z, f.in ? 'done' : 'gen', 'GEN ' + (i + 1), f.in ? 'On' : 'Off']));
      if (s.gate) (E.world()?.def.gates || []).forEach((g, i) => {
        const e = s.exits?.[i] || {};
        list.push([g[0], 2.4, g[2], e.open ? 'done' : 'exit', 'EXIT', e.open ? 'Open' : me.t === 's' && e.p > 0 ? Math.floor(e.p / H.gateTime * 100) + '%' : 'Closed']);
      });
    }
    if (G.screen === 'room' && s?.mode === 'dodge' && s.ph === 'play' && me?.al === 1 && !me.pie && !pieNear()) {
      const own = (E.world()?.def.pieTables || []).filter(q => q[4] === me.t).sort((a, b) => Math.abs(a[0] - G.me.x) - Math.abs(b[0] - G.me.x))[0];
      if (own) list.push([own[0], 1.5, own[1], 'gen', 'PIES', 'Take one']);
    }
    const cam = E.camera, w = innerWidth, h = innerHeight, used = [];
    list.forEach(([x, y, z, kind, name, state], i) => {
      let el = pins[i];
      if (!el) { el = pins[i] = document.createElement('div'); el.innerHTML = '<b></b><span></span>'; $('#hud').appendChild(el); }
      const text = state + ' · ' + Math.round(Math.hypot(x - G.me.x, z - G.me.z)) + 'm';
      if (el.className !== 'pin ' + kind) el.className = 'pin ' + kind;
      if (el.firstChild.textContent !== name) el.firstChild.textContent = name;
      if (el.lastChild.textContent !== text) el.lastChild.textContent = text;
      pinAt.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
      const back = pinAt.z > -.1;
      pinAt.applyMatrix4(cam.projectionMatrix);
      let px = pinAt.x, py = pinAt.y;
      if (back) { px = -px; py = -py; const f = Math.max(Math.abs(px), Math.abs(py), .001); px /= f; py /= f; if (Math.abs(px) < .3) px = px < 0 ? -.3 : .3; py = Math.min(py, -.4); }
      const sx = Math.max(46, Math.min(w - 46, (px + 1) / 2 * w));
      let sy = Math.max(70, Math.min(h - 130, (1 - py) / 2 * h));
      // stack markers that would cover each other; go up from the lower half, down from the upper
      const dir = sy > h / 2 ? -1 : 1;
      for (let n = 0, hit; n < 8 && (hit = used.find(u => Math.abs(u[0] - sx) < 84 && Math.abs(u[1] - sy) < 37)); n++) sy = hit[1] + dir * 38;
      used.push([sx, sy]);
      el.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-50%)';
    });
    for (let i = list.length; i < pins.length; i++) if (pins[i].className !== 'hide') pins[i].className = 'hide';
  }
  // Prop Hunt cooldowns (the host enforces them too)
  const SWAP_CD = 2, TAUNT_CD = 4;
  // Slasher flashlight: about 60 s from full to empty while on, three minutes to charge while off,
  // flickers under 25%, dies at 0 and stays dead until it is back to 15%
  function flick(bat, t, seed) {
    if (bat >= .25) return 1;
    const sev = 1 - Math.max(0, bat) / .25;
    const n = Math.sin(t * 11.3 + seed) * Math.sin(t * 5.7 + seed * 1.7) + Math.sin(t * 23.1 + seed * .3) * .35;
    if (n > .75 - sev * .6) return .06 + .22 * Math.abs(Math.sin(t * 61 + seed));
    return 1 - sev * .3;
  }
  G.flick = flick; // for tests
  function battery(dt) {
    const m = G.me;
    if (m.bat === undefined) m.bat = 1;
    if (m.fl) {
      m.bat -= dt / 60;
      if (m.bat <= 0) { m.bat = 0; m.fl = false; m.flDead = true; SND.play('flashlight_flicker', .9); toastNo('Your flashlight died. Turn it off to charge: it works again at 15%'); }
    } else {
      m.bat = Math.min(1, m.bat + dt / 180);
      if (m.flDead && m.bat >= .15) { m.flDead = false; SND.play('flashlight_click', .4); toast('Your flashlight has enough charge again'); }
    }
    const k = m.fl ? flick(m.bat, performance.now() / 1000, 0) : 0;
    if (m.fl && k < .5 && (G.flk === undefined || G.flk >= .5)) SND.play('flashlight_flicker', .55);
    G.flk = k;
  }
  function nearTrap() {
    const s = G.st, m = G.me, traps = (E.world().def.traps || []);
    let best = -1, bd = 2.6;
    traps.forEach((t, i) => { if ((s.tu || []).includes(i) || Math.abs(m.y - (t.btn[2] || 0)) > 1.6) return; const d = Math.hypot(t.btn[0] - m.x, t.btn[1] - m.z); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  // Murder: an untouched body the murderer stands over, to take its identity
  function nearBody() {
    const s = G.st, m = G.me;
    if (!s || !Array.isArray(s.bd)) return '';
    let best = '', bd = 1.9;
    for (const b of s.bd) {
      if (!Array.isArray(b) || b[4] || b[0] === pid || !fin(b[1]) || !fin(b[2])) continue;
      const d = Math.hypot(b[1] - m.x, b[2] - m.z);
      if (d < bd && Math.abs((b[3] || 0) - m.y) < 1.6) { bd = d; best = b[0]; }
    }
    return best;
  }
  // a shot at people (Murder and Guess Who)
  function shootChar(snd) {
    const W = E.world(), cam = E.camera;
    cam.getWorldDirection(lookDir);
    const h = E.ray(cam.position, lookDir, 90, hitMeshes.concat(W.solid));
    const end = h ? h.point : cam.position.clone().addScaledVector(lookDir, 90);
    let tgt = '';
    if (h) { const u = h.object.userData; if (u.pp) tgt = u.pp; else if (u.np !== undefined) tgt = 'n' + u.np; }
    E.fireWeapon(gun);
    const mz = gun.localToWorld(gun.userData.muzzle.clone());
    E.fx('tracer', [mz.x, mz.y, mz.z], [end.x, end.y, end.z]);
    SND.play(snd || 'shot', .7);
    if (h) {
      const kind = hitKind(h);
      E.effects.impact(h,kind);
      impactAt(end.x,end.y,end.z,kind,kind==='flesh');
    }
    if (tgt) { if (tgt[0] !== 'n') hitMark(false); $('#cross').classList.add('hit'); clearTimeout(G.hitT); G.hitT = setTimeout(() => $('#cross').classList.remove('hit'), 90); }
    G.me.pitch += .02; G.kick = 1;
    const r = (v) => Math.round(v * 100) / 100;
    pushAct(['s', tgt, -1, r(end.x), r(end.y), r(end.z)]);
  }
  const gauge={el:$('#repair'),needle:$('#needle'),zone:$('#repairZone'),stamp:null};
  function repairMeter() {
    const s=G.st, p=meP(), t=p?.task;
    const f=s.mode==='slash' && s.ph==='play' && p?.al===1 && t?.[0]==='repair' && s.fz[t[1]];
    if (!f || f.in || s.gate) {
      if (gauge.stamp!==null) { gauge.stamp=null; gauge.el.classList.add('hide'); }
      return;
    }
    const dial=H.repairDial;
    if (gauge.stamp!==t[2]) {
      gauge.stamp=t[2]; gauge.start=performance.now()+(t[4]||0)*1000; gauge.sent=false; gauge.live=null;
      gauge.zone.style.left=t[3]*100+'%';
      const width=H.dialWidth(p);
      gauge.zone.style.width=width*200+'%';
      gauge.zone.firstElementChild.style.width=dial.perfect/width*100+'%';
      gauge.el.classList.remove('hide');
    }
    if (!gauge.sent) {
      gauge.phase=Math.min(1,(performance.now()-gauge.start)/(dial.seconds*1000));
      const live=gauge.phase>=0;
      if (gauge.live!==live) {
        // between checks the generator just charges; a tick warns that the needle is coming
        gauge.live=live; gauge.el.classList.toggle('idle',!live);
        $('#repairKey').textContent=live?(IN.touch?'Tap Sync':bindings.hint('slash','E / LMB'))+' in green':'Charging';
        if (live) SND.play('ui_tick',.7);
      }
      gauge.needle.style.left=Math.max(0,gauge.phase)*100+'%';
    }
    if (gauge.progress!==f.progress) {
      gauge.progress=f.progress;
      $('#repairPct').textContent=Math.floor(f.progress/H.genWork*100)+'%';
    }
  }
  function survivorUse() {
    const s = G.st, m = G.me;
    if (!s.fz) return null;
    if (meP()?.down || s.ph!=='play') return null;
    for (const [id,v] of views) if (s.pl[id]?.down && v.vis &&
      Math.hypot(v.cur.x-m.x,v.cur.z-m.z,v.cur.y-m.y)<2.4) return ['rescue',id];
    const o=obstacleHere();
    if (o) return o;
    if (s.gate) {
      const g=(E.world()?.def.gates || []).findIndex((_,j)=>H.canOpen(s,[m.x,m.y,m.z],j));
      return g>=0?['gate',g]:null;
    }
    const i=s.fz.findIndex(f=>!f.in && Math.hypot(f.x-m.x,f.z-m.z)<2.5 && Math.abs(m.y-f.y)<1.8);
    return i>=0?['repair',i]:null;
  }
  function survivorStatus(s,me) {
    if (me.down) return 'Down '+Math.ceil(me.down)+'s - Rescue '+Math.floor(me.help*25)+'%';
    if (me.task?.[0]==='repair' && s.fz[me.task[1]]) return 'Repairing '+Math.floor(s.fz[me.task[1]].progress/H.genWork*100)+'%';
    if (me.task?.[0]==='gate' && s.exits?.[me.task[1]]) return 'Opening exit '+Math.floor(s.exits[me.task[1]].p/H.gateTime*100)+'%';
    if (me.beam) return 'Blinding '+Math.floor(me.beam*100)+'%';
    return me.hp<100?'Injured':'Healthy';
  }
  function nearestAhead(range, cone, ok) {
    const m = G.me;
    let best = null, bd = range;
    for (const [id, v] of views) {
      if (!v.vis || !ok(v)) continue;
      const dx = v.cur.x - m.x, dz = v.cur.z - m.z, d = Math.hypot(dx, dz);
      if (d > bd) continue;
      let a = Math.atan2(-dx, -dz) - m.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) > cone && d > .8) continue;
      bd = d; best = id;
    }
    return best;
  }
  function aimProp() {
    const W = E.world();
    if (!W) return null;
    const cam = E.camera;
    cam.getWorldDirection(lookDir);
    const h = E.ray(cam.position, lookDir, 12, W.solid);
    if (h) {
      const u = h.object.userData, p = u.wp !== undefined ? W.props[u.wp] : null;
      if (p && Math.hypot(h.point.x - G.me.x, h.point.z - G.me.z) <= 4) return p;
    }
    // easier on a phone: the closest object just in front of you
    let best = null, bd = 2.6;
    for (const p of W.props) {
      const dx = p.x - G.me.x, dz = p.z - G.me.z, d = Math.hypot(dx, dz);
      if (d > bd || Math.abs(p.y - G.me.y) > 1.5) continue;
      let a = Math.atan2(-dx, -dz) - G.me.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) > .9) continue;
      bd = d; best = p;
    }
    return best;
  }
  function shoot(wpn, wi) {
    const W = E.world(), cam = E.camera, m = G.me;
    wpn = wpn || WEAPONS[0]; wi = wi | 0;
    cam.getWorldDirection(lookDir);
    const base = lookDir.clone(), list = ppMeshes.concat(W.solid);
    const model = phGuns[wi], mz = model.localToWorld(model.userData.muzzle.clone());
    E.fireWeapon(model);
    const hits = {}; let tgt = '', wp = -1, first = null, nHit = 0;
    for (let i = 0; i < wpn.pel; i++) {
      const sp = wpn.spread * (wpn.pel > 1 ? 1 : (m.sprint ? 2 : 1));
      lookDir.copy(base); lookDir.x += (Math.random() - .5) * sp; lookDir.y += (Math.random() - .5) * sp; lookDir.z += (Math.random() - .5) * sp; lookDir.normalize();
      const h = E.ray(cam.position, lookDir, wpn.pel > 1 ? 40 : 90, list);
      const end = h ? h.point : cam.position.clone().addScaledVector(lookDir, wpn.pel > 1 ? 40 : 90);
      if (!first) first = end;
      if (h) { const u = h.object.userData; if (u.pp) { hits[u.pp] = (hits[u.pp] || 0) + 1; nHit++; if (!tgt) tgt = u.pp; } else if (u.wp !== undefined && wp < 0) wp = u.wp; }
      if (!i) E.effects.shot(mz.toArray(), end.toArray(), wi === 2);
      else if (i < (E.mobile?3:6)) E.effects.trail(mz.toArray(),end.toArray(),true);
      if (h && i < 3) {
        const hk = hitKind(h);
        E.effects.impact(h,hk);
        if (!i || hk==='flesh') impactAt(end.x,end.y,end.z,hk,hk==='flesh','mi');
      }
    }
    SND.play(wpn.snd, wi === 2 ? .8 : .55);
    if (nHit) { hitMark(false); $('#cross').classList.add('hit'); clearTimeout(G.hitT); G.hitT = setTimeout(() => $('#cross').classList.remove('hit'), 90); }
    m.pitch += wpn.kick; G.kick = wi === 2 ? 2.2 : 1;
    if (wi === 2) G.shake = Math.max(G.shake || 0, .28);
    const r = (v) => Math.round(v * 100) / 100;
    pushAct(['s', wpn.pel > 1 ? (nHit ? hits : '') : tgt, wp, r(first.x), r(first.y), r(first.z), wi]);
  }

  // ---------- other players ----------
  const views = new Map();
  let ppMeshes = [], hitMeshes = [];
  const hitGeo = new T.BoxGeometry(.75, 1.85, .75); hitGeo.translate(0, .92, 0);
  const hitMat = new T.MeshBasicMaterial({ visible: false });
  // a quick white-orange flash over the screen, for blasts close by
  function flashScreen(k) {
    let el = document.getElementById('flash');
    if (!el) { el = document.createElement('div'); el.id = 'flash'; el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;background:radial-gradient(circle,rgba(255,250,230,.95),rgba(255,140,40,.55));opacity:0'; document.body.appendChild(el); }
    el.className = ''; clearTimeout(G.blindT);
    el.style.transition = 'none'; el.style.opacity = String(Math.min(1, k));
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = 'opacity .9s ease-out'; el.style.opacity = '0'; }));
  }
  function charLook(e, pl, s) {
    const md = s.mode, sk = e.id.charCodeAt(1) || 0;
    if (md==='move' && pl.t && pl.t!=='red' && pl.t!=='blue') return { key:'mv'+e.cl, color:COLORS[e.cl] || 0xffffff, opts:{ skin:sk, hat:COLORS[e.cl] || 0xffffff } }; // free for all
    if (md==='dodge' || (md==='move' && pl.t)) {
      const color=pl.t==='red'?0xff4039:0x229aff;
      return {key:pl.t,color,opts:{skin:sk,hat:color}};
    }
    if (md==='snow') return { key:'s'+e.cl, color:COLORS[e.cl] || 0xffffff, opts:{ skin:sk, santa:true } };
    if (md === 'gw' && pl.t === 'h') { const L = gwc.look(pl.sk | 0); return { key: 'g' + (pl.sk | 0), color: L.color, opts: L.opts }; }
    if (md === 'mur') { const c = pl.cn | 0; return { key: 'm' + c, color: COLORS[c % 10], opts: { skin: c, hat: -1, hair: c % 5 } }; }
    // A character's outfit is fixed; the trim takes the player's own colour, so two of the same can be told apart.
    if (md === 'slash' && H.slashCast[pl.t]?.[pl.who])
      return { key: (pl.t === 'k' ? 'k' : 'c') + pl.who + e.cl, color: COLORS[e.cl] || 0xffffff, opts: { killer: pl.t === 'k', cast: pl.who, skin: sk } };
    if (md === 'dr' && pl.t === 'd') return { key: 'k', color: 0, opts: { killer: true } };
    // Only public team assignments affect equipment. Hidden roles and
    // townsfolk return above, before the uniform selection.
    const armor = md === 'dr' || (md === 'ph' && pl.t === 'h') || (md === 'gw' && pl.t === 's');
    const killer = pl.t === 'k';
    return { key: killer ? 'k' : (armor ? 'a' : 'n') + e.cl, color: COLORS[e.cl] || 0xffffff, opts: { killer, armor, skin: sk, hat: COLORS[(e.cl + 3) % 10] } };
  }

  function clearViews() {
    gwc.clear();
    E.ragdolls.clear();
    clearRoundItems();
    G.feet = {};
    clearPrints();
    for (const v of views.values()) dropView(v);
    views.clear();
    if (selfProp) { E.scene.remove(selfProp); selfProp = null; selfType = ''; }
  }
  function dropView(v) { E.scene.remove(v.root); E.disposeLabel(v.tag); }
  function viewFor(id) {
    let v = views.get(id);
    if (v) return v;
    const root = new T.Group();
    E.scene.add(root);
    v = { id, root, char: null, charKind: '', prop: null, propType: '', tag: null, tagName: '', cur: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, init: false, bomb: null, beam: null, fuse: null, mark: null, vis: false, swing: 0, spd: 0, seenAct: null };
    views.set(id, v);
    return v;
  }
  function entities() {
    const s = G.st, out = [];
    for (const r of G.ros.values()) if (!r.me && r.p) out.push({ id: r.pid, name: r.name, cl: r.cl, p: r.p, m: r.m, r: r.r, fl: r.fl, fb: r.fb, si: r.si, a: r.a, cr: r.cr, human: true });
    if (s && s.bots) for (const id in s.bots) {
      const b = s.bots[id];
      if (!Array.isArray(b) || b.length < 8 || ![b[2], b[3], b[4], b[5]].every(fin)) continue;
      const fb = fin(b[9]) ? b[9] : 100;
      out.push({ id, name: clean(b[0]) || 'Bot', cl: (b[1] | 0) % 10, p: [b[2], b[3], b[4], b[5], 0], m: typeof b[6] === 'string' && LM.PROPS[b[6]] ? b[6] : '', r: fin(b[7]) ? b[7] : 0, fl: fb >= 0, fb: Math.max(0, fb), si: b[8] === 1 || b[8] === 2 ? b[8] : 0, bot: true });
    }
    return out;
  }
  function lerpAng(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }

  function brawlCtx(dt) {
    return { G, s: G.st, id: pid, dt, host: G.host, hs: G.hs, rem: remLeft(), inPlay: inPlay(), touch: IN.touch, color: cl => COLORS[cl], name: plName,
      say, toast, feed, mark: hitMark, push: pushAct, sound: (n, p, v) => SND.at(n, p[0], p[1], p[2], v) };
  }
  function jengaVote(k) { if ((G.jv || null) === k) return; G.jv = k; if (k) SND.play('ui_confirm', .7); publish(true); }
  function shufCtx(dt, more) {
    return Object.assign({ s: G.st, id: pid, dt, rem: remLeft(), touch: IN.touch, snd: SND, push: pushAct, say, feed, no: toastNo, name: plName,
      look: id => charLook({id,cl:G.st.pl[id]?.cl|0},G.st.pl[id],G.st),
      shake: v => { G.shake = Math.max(G.shake || 0, v); } }, more);
  }
  function jengaCtx(dt) {
    return Object.assign(brawlCtx(dt), { vote: jengaVote, look: id => charLook({ id, cl: ((G.st.pl[id]?.cl | 0) % 10 + 10) % 10 }, G.st.pl[id], G.st) });
  }
  function updateViews(dt) {
    const s = G.st, me = meP();
    const seen = new Set();
    ppMeshes = []; hitMeshes = [];
    if (s && s.mode === 'brawl' || LM.brawl.debug().key) LM.brawl.frame(brawlCtx(dt));
    if (s && s.mode === 'bomb' || LM.bomb.debug().key) LM.bomb.frame(brawlCtx(dt));
    if (s && s.mode === 'missile' || LM.missile.debug().root) LM.missile.frame(brawlCtx(dt));
    if (s && s.mode === 'trash' || LM.jenga.debug().key) LM.jenga.frame(jengaCtx(dt));
    if (s && s.mode === 'hood' || LM.hood.debug().key) LM.hood.frame(jengaCtx(dt));
    if (!s) return;
    if (s.mode === 'brawl' || s.mode === 'bomb' || s.mode === 'trash' || s.mode === 'hood' || s.mode === 'missile') { for (const v of views.values()) v.root.visible = v.vis = false; updateItems(dt); return; }
    const night = s.mode === 'slash';
    // Server matches send 60 snapshots a second, so their players can follow more closely.
    const k = 1 - Math.exp(-dt * (G.authority ? 20 : 14));
    for (const e of entities()) {
      seen.add(e.id);
      const v = viewFor(e.id);
      const pl = s.pl ? s.pl[e.id] : null;
      v.pl = pl;
      if (pl && fin(pl.cl)) e.cl = ((pl.cl | 0) % 10 + 10) % 10;
      const vis = inPlay() && pl && pl.al === 1 && !!pl.t;
      v.vis = vis;
      v.root.visible = vis;
      // other people's moves, for sounds and tracers
      if (e.human) fxActs(e, v);
      if (!vis) { v.init = false; continue; }
      const [x, y, z, yaw, pitch] = e.p;
      if (!v.init || Math.hypot(x - v.cur.x, z - v.cur.z) > 5) { v.cur = { x, y, z, yaw, pitch }; v.init = true; }
      const ox = v.cur.x, oz = v.cur.z;
      v.cur.x += (x - v.cur.x) * k; v.cur.y += (y - v.cur.y) * k; v.cur.z += (z - v.cur.z) * k;
      v.cur.yaw = lerpAng(v.cur.yaw, yaw, k); v.cur.pitch += (pitch - v.cur.pitch) * k;
      v.spd = v.spd * .8 + (Math.hypot(v.cur.x - ox, v.cur.z - oz) / Math.max(dt, .001)) * .2;
      // velocity, so bomb throws can lead a runner
      v.vx = (v.vx || 0) * .8 + ((v.cur.x - ox) / Math.max(dt, .001)) * .2; v.vz = (v.vz || 0) * .8 + ((v.cur.z - oz) / Math.max(dt, .001)) * .2;
      v.root.position.set(v.cur.x, v.cur.y, v.cur.z);
      const isProp = pl.t === 'p';
      const oy = v.lastY ?? v.cur.y; v.vy = (v.vy || 0) * .7 + ((v.cur.y - oy) / Math.max(dt, .001)) * .3; v.lastY = v.cur.y;
      const air = v.cur.y - E.groundAt(v.cur.x, v.cur.z, .3, v.cur.y + .05) > .12;
      // footsteps (and landings) for everyone else, from where they are and how fast they move
      if(!pl.blow)feet(G.feet[e.id] || (G.feet[e.id] = {}), dt, v.cur.x, v.cur.y, v.cur.z, v.spd, !air, { key: 'f' + e.id, crouch: !!e.cr && !isProp, vy: v.vy, vol: isProp ? .45 : 1 });
      const fp = G.fpId === e.id; // seen from their own eyes while spectating
      v.sit = e.si | 0;
      if (isProp) {
        // the shape the host agreed to (it refuses swaps that come too fast)
        const type = (typeof pl.m === 'string' && LM.PROPS[pl.m] ? pl.m : e.m) || 'smallbox';
        if (v.char) { v.root.remove(v.char); v.char = null; v.charKind = ''; }
        if (v.propType !== type) {
          if (v.prop) v.root.remove(v.prop);
          v.prop = E.makeProp(type, { pp: e.id }); v.propType = type; v.root.add(v.prop);
          v.prop.position.y = -Math.max(0, E.propInfo(type).miny); // sit exactly like the real prop
        }
        v.prop.rotation.y = e.r; v.prop.visible = !fp;
        if (pl.al === 1) for (const c of v.prop.children) if (!c.userData.renderOnly) ppMeshes.push(c);
      } else {
        if (v.prop) { v.root.remove(v.prop); v.prop = null; v.propType = ''; }
        const look = charLook(e, pl, s);
        if (v.charKind !== look.key) {
          if (v.char) v.root.remove(v.char);
          v.pie = null; v.char = E.makeChar(look.color, look.opts); v.charCol = look.opts && look.opts.killer ? 0x1c1c1e : look.color;
          v.charKind = look.key; v.root.add(v.char); v.hgun = null; v.knife=null;
        }
        const cross = v.vault;
        if (cross && ((cross.t += dt) >= cross.time || s.ph !== 'play' || pl.down || pl.stun)) v.vault = null;
        v.char.rotation.y = v.vault ? v.vault.yaw : v.cur.yaw;
        v.swing = Math.max(0, v.swing - dt * 3);
        const fnd = s.mode === 'dr' && s.fn && s.fn.st === 'duel' ? s.fn : null;
        const armed = (s.mode === 'gw' && pl.t === 's' && !!pl.g?.aim) || (s.mode === 'ph' && pl.t === 'h') || !!(fnd && fnd.m === 'pistol' && (e.id === fnd.w || e.id === fnd.d));
        const hw = s.mode === 'ph' ? (v.hw | 0) : -1;
        if (v.hgun && v.hgunW !== hw) { if (v.hgun.parent) v.hgun.parent.remove(v.hgun); v.hgun = null; }
        if (armed && !v.hgun) { v.hgunW = hw; v.hgun = hw >= 0 ? E.makeWeapon(hw, 1.2) : E.makeGun(1.1); v.hgun.rotation.x = -Math.PI / 2; v.hgun.position.set(0, -.35, -.06); (v.char.userData.handR || v.char.userData.armR).add(v.hgun); }
        if (v.hgun) {
          v.hgun.visible = !!armed;
          if(armed) E.poseWeapon(v.hgun,dt);
        }
        const drawn=(s.mode==='mur' && pl.t==='m' && !pl.hidden && !s.kf) ||
          (fnd && fnd.m==='knife' && [fnd.w,fnd.d].includes(e.id));
        if (drawn && !v.knife) {
          v.knife=E.makeKnife(1.1); v.knife.rotation.x=-Math.PI/2;
          v.knife.position.set(0,-.34,-.04);
          (v.char.userData.handR || v.char.userData.armR).add(v.knife);
        }
        if (v.knife) v.knife.visible=!!drawn;
        // a carried pie rides on the outstretched hand, so everyone can see who is armed
        const carrying=s.mode==='dodge' && !!pl.pie, hauling=s.mode==='move' && LM.move.carrying(pl);
        if (carrying && !v.pie) {
          v.pie=creamPie(); v.pie.scale.setScalar(.8); v.pie.rotation.x=-Math.PI/2; v.pie.position.set(0,-.42,-.12);
          (v.char.userData.handR || v.char.userData.armR).add(v.pie);
        }
        if (v.pie) v.pie.visible=carrying;
        v.recoil = Math.max(0,(v.recoil || 0) - dt * 6);
        E.animChar(v.char, v.spd, dt, v.swing, armed || carrying || hauling, { gun: armed && v.hgun, kick:v.recoil, vault: v.vault ? v.vault.t / v.vault.time : 0, climb: pl.t === 'k', air: air && !v.sit && !v.vault, vy: v.vy, pitch: v.cur.pitch, crouch: !!e.cr || !!pl.down || (s.mode==='snow' && LM.snow.kneels(pl)), sit: v.sit });
        if (s.mode==='snow') LM.snow.pose(v,pl,dt,SND);
        // Slasher: the killer glows faint red for 2 s for a survivor they have just spotted
        if (pl.t === 'k' && (v.char.userData.glow || (G.glow && G.glow.id === e.id))) {
          const left = G.glow && G.glow.id === e.id ? (G.glow.until - Date.now()) / 2000 : 0;
          E.glow(v.char, left > 0 ? Math.min(1, left / .25, (1 - left) / .1 + .2) : 0);
        }
        // Vanish hides a survivor from the Slasher only
        v.gone = !!me && me.t === 'k' && me.al === 1 && H.vanished(pl);
        v.char.visible = !fp && !v.gone;
        if (!v.hit) { v.hit = new T.Mesh(hitGeo, hitMat); v.hit.userData.pp = e.id; v.root.add(v.hit); }
        v.hit.scale.y = e.cr ? .68 : 1;
        if (pl.al === 1) hitMeshes.push(v.hit);
      }
      // name tag
      let tagText = e.name, tagCol = hex(COLORS[e.cl] || 0xffffff);
      if(s.mode==='move' && pl.guard>0)tagText+=' / Protected '+Math.ceil(pl.guard)+'s';
      if (s.mode==='dodge') {
        tagCol=pl.t==='red'?'#ff786a':'#65caff';
        tagText=(pl.t==='red'?'RED':'BLUE')+' / '+e.name;
      }
      if (s.mode === 'mur') { tagText = CODE_NAMES[(pl.cn | 0) % CODE_NAMES.length]; tagCol = hex(COLORS[(pl.cn | 0) % 10]); }
      const showTag = !isProp && !(s.mode === 'gw' && !gwc.tag(pl)) && !(night && ((me && me.t === 's' && pl.t === 'k') || Math.hypot(v.cur.x - G.me.x, v.cur.z - G.me.z) > 8)) && !(s.mode === 'mur' && Math.hypot(v.cur.x - G.me.x, v.cur.z - G.me.z) > 14);
      if (!v.tag || v.tagName !== tagText + tagCol) { if (v.tag) { v.root.remove(v.tag); E.disposeLabel(v.tag); } v.tag = E.label(tagText, tagCol); v.tagName = tagText + tagCol; v.root.add(v.tag); }
      v.tag.visible = s.mode !== 'shuf' && showTag && !fp && !v.gone;
      v.tag.position.set(0, pl.t === 'k' || v.charKind[0] === 'k' ? 2.35 : 2.15, 0);
      // flashlight beam
      const beam = night && pl.t === 's' && e.fl && !v.gone;
      if (beam && !v.beam) { v.beam = E.makeBeam(); v.root.add(v.beam); }
      if (v.beam) {
        // a low battery flickers for everyone who sees the beam
        const fk = beam ? flick((fin(e.fb) ? e.fb : 100) / 100, performance.now() / 1000, (e.id.charCodeAt(1) || 0) * .37) : 0;
        if (beam && fk < .5 && (v.flk === undefined || v.flk >= .5)) snd3('flashlight_flicker', [v.cur.x, v.cur.y + 1.4, v.cur.z], .5, 'fk' + e.id);
        v.flk = fk;
        v.beam.visible = beam && !fp && fk > .02; v.beam.material.opacity = .09 * fk;
        v.beam.rotation.set(v.cur.pitch, v.cur.yaw, 0, 'YXZ');
        v.beam.position.set(0, e.cr || pl.down ? .95 : 1.45, 0);
        v.beam.translateX(.24); v.beam.translateZ(-.3);
      }
      const rescue=night && me?.t==='s' && pl.down;
      // a survivor exposed by Surge: a mark you can see through walls
      const marked = rescue || (night && me && pl.shown>0 && !v.gone && ((me.t === 'k' && pl.t === 's') || (me.t === 's' && pl.t === 'k')));
      if (marked && !v.mark) { v.mark = E.label('◆', '#ff3030', true); v.mark.material.depthTest = false; v.mark.material.fog = false; v.mark.renderOrder = 10; v.root.add(v.mark); }
      if (v.mark) { v.mark.visible = marked; v.mark.position.set(0, 1.2, 0); v.mark.scale.set(2.4, .6, 1); }
      // Murder: footprints only the murderer sees, and the murderer's blood trail that everyone sees
      if (s.mode === 'mur' && s.ph === 'play') {
        if (me && me.t === 'm' && me.al === 1 && !air) trackPrint(e.id, v.cur.x, v.cur.y, v.cur.z, COLORS[(pl.cn | 0) % 10], 'f');
        if (pl.br > 0 && !air) trackPrint(e.id, v.cur.x, v.cur.y, v.cur.z, 0, 'b');
      }
    }
    if (s.mode === 'mur' && s.ph === 'play' && me && me.al === 1 && me.br > 0 && G.me.og) trackPrint(pid, G.me.x, G.me.y, G.me.z, 0, 'b');
    updatePrints(dt);
    for (const [id, v] of views) if (!seen.has(id)) { dropView(v); views.delete(id); }
    gwc.frame(dt, k);
    updateItems(dt);
  }
  // ---------- Murder decals: footprints (murderer only) and blood drips (everyone) ----------
  // Two instanced meshes; each print has a birth time, and shrinks away at the end of its life.
  const PRINT = { f: { n: 700, life: 20, step: .8 }, b: { n: 260, life: 15, step: .55 } };
  const prints = {}; G.prints = prints; // G.prints: for tests
  function printSet(kind) {
    let P = prints[kind];
    if (P) return P;
    const cfg = PRINT[kind];
    const geo = kind === 'f' ? new T.PlaneGeometry(.12, .25) : new T.CircleGeometry(.09, 10);
    geo.rotateX(-Math.PI / 2);
    const mt = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: kind === 'f' ? .6 : .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true });
    const mesh = new T.InstancedMesh(geo, mt, cfg.n);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.renderOrder = 1;
    const zero = new T.Matrix4().makeScale(0, 0, 0), white = new T.Color(1, 1, 1);
    for (let i = 0; i < cfg.n; i++) { mesh.setMatrixAt(i, zero); mesh.setColorAt(i, white); }
    E.scene.add(mesh);
    P = prints[kind] = { mesh, cfg, i: 0, born: new Float32Array(cfg.n).fill(-1e9), pos: new Float32Array(cfg.n * 5), last: {}, live: 0, upd: 0 };
    return P;
  }
  const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _v = new T.Vector3(), _sc = new T.Vector3(), _col = new T.Color(), _up = new T.Vector3(0, 1, 0);
  function trackPrint(id, x, y, z, color, kind) {
    const P = printSet(kind), L = P.last[id];
    if (!L) { P.last[id] = { x, z, side: 1 }; return; }
    const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz);
    if (d > 4) { L.x = x; L.z = z; return; }
    if (d < P.cfg.step) return;
    const yaw = Math.atan2(-dx, -dz);
    L.side = -L.side; L.x = x; L.z = z;
    const ox = kind === 'f' ? Math.cos(yaw) * .13 * L.side : (Math.random() - .5) * .3, oz = kind === 'f' ? -Math.sin(yaw) * .13 * L.side : (Math.random() - .5) * .3;
    const gy = E.groundAt(x + ox, z + oz, .1, y + .3);
    const i = P.i; P.i = (P.i + 1) % P.cfg.n;
    P.born[i] = performance.now() / 1000;
    P.pos.set([x + ox, (gy > -1e8 ? gy : y) + .012, z + oz, yaw, kind === 'b' ? .6 + Math.random() * .7 : 1], i * 5);
    _col.setHex(kind === 'f' ? color : 0x6e0606);
    P.mesh.setColorAt(i, _col);
    P.mesh.instanceColor.needsUpdate = true;
    P.upd = 1e9; // place it now
  }
  function clearPrints() {
    for (const k in prints) { const P = prints[k]; P.born.fill(-1e9); P.last = {}; P.upd = 1e9; }
  }
  function updatePrints(dt) {
    const t = performance.now() / 1000;
    for (const k in prints) {
      const P = prints[k];
      P.upd += dt;
      if (P.upd < .25) continue;
      P.upd = 0;
      let live = 0;
      for (let i = 0; i < P.cfg.n; i++) {
        const age = t - P.born[i];
        let sc = 0;
        if (age >= 0 && age < P.cfg.life) { sc = Math.min(1, (P.cfg.life - age) / 4); live++; }
        if (!sc && !P.wasLive) continue;
        const o = i * 5;
        _v.set(P.pos[o], P.pos[o + 1], P.pos[o + 2]); _q.setFromAxisAngle(_up, P.pos[o + 3]); const w = P.pos[o + 4] * sc; _sc.set(w, 1, w);
        P.mesh.setMatrixAt(i, _m4.compose(_v, _q, _sc));
      }
      P.wasLive = live > 0; P.live = live;
      P.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  // things on the floor: clues, dropped guns and a thrown knife
  let worldKnife = null;
  const lootMeshes = [], gunMeshes = [];
  function pool(arr, make, n) { while (arr.length < n) { const m = make(); E.scene.add(m); arr.push(m); } for (let i = 0; i < arr.length; i++) arr[i].visible = i < n; }
  const pies=[];
  function creamPie() {
    const g=new T.Group();
    function layer(geo,y,color) {
      const m=new T.Mesh(geo,E.mat(color)); m.position.y=y; g.add(m); return m;
    }
    layer(new T.CylinderGeometry(.3,.23,.11,16),0,0xc98030);
    layer(new T.CylinderGeometry(.29,.31,.045,16),.05,0xffbd57);
    layer(new T.SphereGeometry(.27,14,8),.07,0xfff8de).scale.y=.48;
    layer(new T.SphereGeometry(.055,8,6),.21,0xde1d36);
    return g;
  }
  function clearRoundItems() {
    for (const pie of pies) pie.visible=false;
  }
  function roundItems(s,dt) {
    // Restore searchable remains on late join or after missed events.
    if (s?.mode==='mur') for (const [id,x,z,y] of s.bd || []) {
      if (!E.ragdolls.has(id)) fallen(id,[x,y,z],null,'body');
    }
    const shots=s?.mode==='dodge'?s.pies||[]:[];
    pool(pies,creamPie,shots.length);
    const lead=Math.min(.08,Math.max(0,(Date.now()-G.stAt)/1000));
    shots.forEach(([,x,y,z,vx,vy,vz],i)=>{
      pies[i].position.set(x+vx*lead,y+vy*lead-1.5*lead*lead,z+vz*lead);
      pies[i].rotation.x=G.gt*9;
    });
  }
  const copies=new Map();
  function updateItems(dt) {
    const s = G.st, t = Date.now() / 1000;
    const play = s && inPlay();
    roundItems(play ? s : null,dt);
    const dark=play&&s.mode==='mur'&&s.ph==='play'&&s.rem>s.outage;
    if(canvas.style)canvas.style.filter=dark?'brightness(.22) saturate(.42)':'';
    const present=new Set();
    if(play&&s.mode==='ph'&&s.ph==='play')for(const [id,p] of Object.entries(s.pl)){
      const a=p.trick?.copy;
      if(!a||s.rem<=p.trick.expires||p.al!==1)continue;
      present.add(id);
      if(!copies.has(id)){
        const o=E.makeProp(a[0]);o.position.set(a[1],a[2],a[3]);o.rotation.y=a[4];
        copies.set(id,o);E.scene.add(o);
      }
    }
    for(const [id,o] of copies)if(!present.has(id)){E.scene.remove(o);copies.delete(id);}
    LM.move.frame({ look:id=>charLook({id,cl:s.pl[id].cl|0},s.pl[id],s), s: play ? s : null, m: G.me, views, dt, id: pid, alive: meP()?.al === 1 });
    LM.shuffle.frame(shufCtx(dt, { s: play ? s : null }));
    LM.snow.frame({ held: snowHeld(), slot: G.slot, touch: IN.touch, s: play ? s : null, me: meP(), m: G.me, views, dt, rem: remLeft(), age: (Date.now()-G.stAt)/1000, alive: meP()?.al===1, say, snd: SND, id: pid, charge: G.charge || 0, look: id => ({ ...charLook({ id, cl: s.pl[id].cl | 0 }, s.pl[id], s), size: LM.snow.sizeOf(s.pl[id]), ghost: s.pl[id].fx==='ghost' }) });
    const lt = play && s.mode === 'mur' && Array.isArray(s.lt) ? s.lt.filter(l => Array.isArray(l) && fin(l[0]) && fin(l[1])) : [];
    pool(lootMeshes, () => E.makeClue(), lt.length);
    lt.forEach((l, i) => {
      const m = lootMeshes[i], u = m.userData;
      m.position.set(l[0], fin(l[2]) ? l[2] : E.groundAt(l[0], l[1], .2, 2.2), l[1]);
      u.gem.position.y = .32 + Math.sin(t * 2 + i) * .07; u.gem.rotation.y = t * 1.5 + i;
      u.halo.position.y = u.gem.position.y; u.halo.scale.setScalar(.85 + Math.sin(t * 3.2 + i * 1.7) * .15);
    });
    // the murderer's thrown knife
    const kf = play && s.mode === 'mur' && Array.isArray(s.kf) && [s.kf[1], s.kf[2], s.kf[3]].every(fin) ? s.kf : null;
    if (kf && !worldKnife) { worldKnife = E.makeKnife(1.3); E.scene.add(worldKnife); }
    if (worldKnife) {
      worldKnife.visible = !!kf;
      if (kf) {
        const p = worldKnife.position;
        if (!G.knifeShown || p.distanceTo(_v.set(kf[1], kf[2], kf[3])) > 6) p.set(kf[1], kf[2], kf[3]);
        else { const kk = 1 - Math.exp(-dt * 30); p.x += (kf[1] - p.x) * kk; p.y += (kf[2] - p.y) * kk; p.z += (kf[3] - p.z) * kk; }
        worldKnife.rotation.set(fin(kf[5]) ? kf[5] : 0, fin(kf[4]) ? kf[4] : 0, 0, 'YXZ');
      }
      G.knifeShown = !!kf;
    }
    const gd = play && s.mode === 'mur' && Array.isArray(s.gd) ? s.gd.filter(l => Array.isArray(l) && fin(l[0]) && fin(l[1])) : [];
    pool(gunMeshes, () => { const g = new T.Group(); const m = E.makeGun(1.6); m.rotation.set(0, 0, Math.PI / 2); m.position.y = .12; g.add(m); return g; }, gd.length);
    gd.forEach((l, i) => { const m = gunMeshes[i]; m.position.set(l[0], fin(l[2]) ? l[2] : E.groundAt(l[0], l[1], .2, 2.2), l[1]); m.rotation.y = t * .8; });
  }
  // Portable generators, with a status lamp and a filling strip.
  const fuseMeshes = [];
  // What each generator was doing last frame, for the cue when work starts. A new round, room or late join
  // only takes note of the current state.
  let rigId = '', rigBusy = [];
  function updateFuses() {
    const s = G.st, list = s && s.mode === 'slash' && inPlay() ? (s.fz || []) : [];
    const id = list.length ? [G.code, s.map, s.rd].join('|') : '', fresh = id !== rigId, busy = [];
    if (s && s.ph === 'play' && list.length) for (const k in s.pl) {
      const q = s.pl[k];
      if (q.al === 1 && q.task?.[0] === 'repair') busy[q.task[1]] = true;
    }
    rigId = id; G.machines = [];
    const cam = E.camera.position;
    let n = 0;
    for (const [i, f] of list.entries()) {
      if (!fin(f.x) || !fin(f.z)) continue;
      // the Slasher only learns whether a generator is on: no filling strip and no rising pitch
      const done = f.in ? 1 : meP()?.t === 'k' ? 0 : f.progress / H.genWork;
      const work = busy[i] && !f.in && !s.gate, pos = [f.x, (f.y || 0) + .8, f.z];
      if (work && !rigBusy[i] && !fresh) SND.at('gen_start', ...pos, 1, 'g' + i);
      if (f.in) G.machines.push({ key: id + '|' + i, name: 'gen_run', pos });
      else if (work) G.machines.push({ key: id + '|' + i, name: 'gen_whir', pos, rate: .78 + .5 * done });
      let m = fuseMeshes[n];
      if (!m) { m=LM.Art.generator(); fuseMeshes.push(m); E.scene.add(m); }
      const shake = f.in ? .007 : work ? .0035 : 0; // it rattles on its feet
      m.visible=true; m.position.set(f.x + shake * Math.sin(G.gt * 83 + i), f.y, f.z + shake * Math.sin(G.gt * 67 + i * 2));
      if (f.in && G.gt >= (m.userData.puff || 0) && Math.hypot(f.x - cam.x, f.z - cam.z) < 26) {
        m.userData.puff = G.gt + (E.mobile ? .4 : .17) * (.8 + Math.random() * .4);
        E.fx('exhaust', [f.x + .38, f.y + 1.3, f.z]);
      }
      m.userData.light.material=E.mat(f.in?0x61ffb2:0xff9d27,{emissive:f.in?0x22864a:0xbb5300});
      m.userData.bar.scale.x=Math.max(.01,done);
      n++;
    }
    for (let i = n; i < fuseMeshes.length; i++) fuseMeshes[i].visible = false;
    rigBusy = busy;
  }
  // The Slasher's red light. Walls stop it, Shroud puts it out, and it exists only while Slasher is on.
  let stain = null;
  const stainEye = new T.Vector3(), stainDir = new T.Vector3();
  function stainFor(mode) {
    if (mode === 'slash' && !stain) { stain = E.makeStain(); E.scene.add(stain); }
    else if (mode !== 'slash' && stain) { E.scene.remove(stain); stain = null; }
    G.stain = stain; // for tests
  }
  function updateStain(dt) {
    if (!stain) return;
    const s = G.st, W = E.world(), { fan, light, aim } = stain.userData, me = meP();
    const id = s && s.mode === 'slash' && s.ph === 'play' && W ? Object.keys(s.pl).find(k => s.pl[k].t === 'k' && s.pl[k].al === 1) : null;
    const p = id && s.pl[id], v = id && id !== pid && views.get(id);
    const at = !p ? null : id === pid ? G.me : v?.vis && v.init ? v.cur : null;
    if (!at || (p.power === 'Shroud' && p.active > 0)) { fan.visible = false; light.intensity = 0; return; } // the light stays in the scene, so the light count never changes
    const yaw = (id === pid ? G.me.vault?.yaw : v.vault?.yaw) ?? at.yaw, reach = 5.5;
    stainDir.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    const hit = E.ray(stainEye.set(at.x, at.y + 1.1, at.z), stainDir, reach, W.solid), want = hit ? Math.max(.4, hit.distance) : reach;
    stain.userData.len = want < (stain.userData.len || 0) ? want : (stain.userData.len || want) + (want - (stain.userData.len || want)) * Math.min(1, dt * 8);
    const len = stain.userData.len, x = at.x + stainDir.x * len * .5, z = at.z + stainDir.z * len * .5, gy = E.groundAt(x, z, .1, at.y + .6);
    fan.visible = true;
    stain.position.set(at.x, Math.abs(gy - at.y) < 1.2 ? gy + .03 : at.y + .03, at.z); stain.rotation.y = yaw;
    fan.scale.set(len, 1, len);
    aim.position.set(0, 0, -len * .7); light.distance = Math.hypot(len, 1.5) + .4;
    // fades with distance like the fog does, and is softer for the Slasher, who stands in it
    const far = E.camera.position.distanceTo(stain.position), k = Math.max(0, Math.min(1, (26 - far) / 10)) * (id === pid ? .5 : 1);
    fan.material.opacity = .8 * k; light.intensity = 3.2 * k;
  }

  function fxActs(e, v) {
    const s0 = G.st || {};
    const a = e.a;
    if (!a || !Array.isArray(a.l)) return;
    const key = e.id + ':' + a.s;
    if (G.fxSeen[key] === undefined) { G.fxSeen[key] = +a.n || 0; return; }
    for (const act of a.l) {
      if (!Array.isArray(act) || !(+act[0] > G.fxSeen[key])) continue;
      G.fxSeen[key] = +act[0];
      if (!v.vis) continue;
      const c = v.cur, hand = [c.x, c.y + 1.45, c.z];
      const kd = act[1];
      if (kd === 's' && [act[4], act[5], act[6]].every(fin)) {
        const wi = s0.mode === 'ph' ? Math.max(0, Math.min(2, act[7] | 0)) : 0, wpn = WEAPONS[wi];
        const weapon=v.hgun?.visible && (s0.mode!=='ph'||v.hgunW===wi) ? v.hgun : null;
        if(weapon) E.fireWeapon(weapon);
        const muzzle=weapon ? weapon.localToWorld(weapon.userData.muzzle.clone()).toArray() : hand;
        E.effects.shot(muzzle,[act[4],act[5],act[6]],wi===2);
        snd3(s0.mode === 'ph' ? wpn.snd : s0.mode === 'mur' || s0.mode === 'gw' ? 'revolver' : 'shot', hand, wi === 2 ? 1 : .85, 'g' + e.id);
        const hitP = act[2] && (typeof act[2] === 'string' ? act[2] : typeof act[2] === 'object');
        impactAt(act[4], act[5], act[6], null, !!hitP, 'ri' + e.id);
        if (s0.mode === 'ph') v.hw = wi;
        v.recoil = 1;
      }
      // taunts come as host events ('u'), so the host can hold them to its cooldown
      else if (kd === 'k' || kd === 'w' || kd === 't' || kd === 'kt') { v.swing = 1; snd3('swing', [c.x, c.y + 1.3, c.z], .8, 'sw' + e.id); }
    }
  }

  // my own prop model (seen in third person)
  let selfProp = null, selfType = '';
  // things held in front of the camera
  const vm = new T.Group(); E.camera.add(vm);
  function resetWeaponPose(model){
    model.userData.cycle=10;
    model.userData.spent=false;
    E.poseWeapon(model,0);
  }
  const gun = E.makeGun(.94); vm.add(gun);
  const phGuns = [0, 1, 2].map(k => { const g = E.makeWeapon(k, .74); g.visible = false; vm.add(g); return g; });
  const blade = E.makeKnife(.86); blade.position.set(.226,-.211,-.403); vm.add(blade);
  for(const item of [gun,...phGuns,blade]){
    const hand=E.makeGlove();
    hand.position.set(0,item===blade?-.027:-.102,.071);
    item.add(hand);
    if(item!==blade && item!==gun){
      const support=E.makeGlove(true);
      support.position.copy(item.userData.support);
      item.userData.palm=support;
      item.add(support);
      if(item.userData.kind===2) {
        const round=item.userData.round=E.cartridge(true);
        round.visible=false;item.add(round);
      }
    }
  }
  const fists=[-1,1].map(side=>{
    const hand=E.makeGlove(false,true);
    hand.scale.x=side; vm.add(hand); return hand;
  });
  const torch = new T.Group(); vm.add(torch);
  (function () {
    const a = new T.Mesh(new T.CylinderGeometry(.035, .045, .22, 10), E.mat(0x333a44)); a.rotation.x = Math.PI / 2; torch.add(a);
    const l = new T.Mesh(new T.CylinderGeometry(.04, .04, .01, 10), new T.MeshBasicMaterial({ color: 0xfff4c8 })); l.rotation.x = Math.PI / 2; l.position.z = -.115; torch.add(l);
    const grip=E.makeGlove();grip.position.set(0,-.049,.036);torch.add(grip);
    for(const z of [-.091,-.057,.084]){
      const ring=new T.Mesh(new T.CylinderGeometry(.048,.048,.012,10),E.mat(z<-.08?0xe8a844:0x1d202e));
      ring.rotation.x=Math.PI/2;ring.position.z=z;torch.add(ring);
    }
    torch.scale.setScalar(.7); torch.position.set(.26, -.25, -.5);
  })();
  const handPie=creamPie(); handPie.scale.setScalar(.45); vm.add(handPie);
  const spot = new T.SpotLight(0xfff2d0, 0, 26, .5, .55, 1.2);
  E.camera.add(spot); spot.position.set(0, 0, 0);
  const spotT = new T.Object3D(); spotT.position.set(0, 0, -1); E.camera.add(spotT); spot.target = spotT;

  // Third person view of your own character, for Slasher survivors
  let selfChar = null, selfLook = '', selfBeam = null;
  function thirdPerson(dt, s, spd, sx, sy, sr) {
    const m = G.me, me = meP(), cam = E.camera, c = shoulder();
    const look = charLook({ id: pid, cl: ((me.cl | 0) % 10 + 10) % 10 }, me, s);
    if (selfLook !== look.key || !selfChar) {
      if (selfChar) E.scene.remove(selfChar);
      selfChar = new T.Group(); selfLook = look.key;
      selfChar.userData.body = E.makeChar(look.color, look.opts); selfChar.add(selfChar.userData.body);
      selfBeam = E.makeBeam(); selfBeam.visible = false; selfChar.add(selfBeam);
      E.scene.add(selfChar);
    }
    const back = c.arm.clone().normalize(), world = E.world();
    const h = E.ray(c.head, back, c.full + .25, world.solid);
    let dist = h ? Math.max(.1, h.distance - .25) : c.full;
    if (G.boom3 === undefined || dist < G.boom3) G.boom3 = dist;
    else G.boom3 += (dist - G.boom3) * (1 - Math.exp(-dt * 6));
    cam.position.copy(c.head).addScaledVector(c.arm, G.boom3 / c.full);
    cam.rotation.set(m.pitch + sy, m.yaw + sx, sr, 'YXZ');
    // hidden when a wall pushes the view into your own head
    selfChar.visible = G.boom3 > .9;
    selfChar.position.set(m.x, G.eyeY, m.z);
    const body = selfChar.userData.body;
    body.rotation.y = m.vault ? m.vault.yaw : m.yaw;
    E.animChar(body, Math.min(12, spd), dt, m.swing, s.mode === 'move' && LM.move.carrying(me), { vault: m.vault ? m.vault.t / m.vault.time : 0, air: !m.og, vy: m.vy, pitch: m.pitch, crouch: !!m.crouch, sit: 0 });
    // the torch: a cone from the hand, and the real light from beside the head instead of from the camera behind it
    const lit = s.mode === 'slash' && m.fl ? (G.flk === undefined ? 1 : G.flk) : 0;
    selfBeam.visible = lit > .02;
    if (!lit) return;
    selfBeam.material.opacity = .06 * lit;
    selfBeam.rotation.set(m.pitch, m.yaw, 0, 'YXZ'); selfBeam.position.set(0, m.crouch ? .95 : 1.45, 0);
    selfBeam.translateX(.24); selfBeam.translateZ(-.3);
    spot.intensity = 2.4 * lit; spot.position.set(0, 0, -Math.max(0, G.boom3 - .2));
    spotT.position.z = spot.position.z - 1;
  }

  const DCAM_MS = 3000;
  function bearing(dx,dz) {
    const a = Math.atan2(-dx,-dz)-G.me.yaw;
    return ['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(a*4/Math.PI)%8+8)%8];
  }
  // Guess Who draws and reads its own controls (guesswho-ui.js)
  const gwc = LM.GW.client({ G, IN, E, H, SND, pid, meP, inPlay, remLeft, plName, bearing, esc, views, entities, charLook, hitGeo, hitMat, feet, snd3, lerpAng, pushAct, netStep, say, toast, toastNo, feed, press, gun,
    hitMeshes: () => hitMeshes, renderHud: () => renderHud(true) });
  function updateCamera(dt) {
    const s = G.st, m = G.me, me = meP(), cam = E.camera, W = E.world();
    for (const hand of fists) hand.visible=false;
    handPie.visible = gun.visible = blade.visible = torch.visible = false;
    for (const g of phGuns) g.visible = false;
    spot.intensity = 0; spot.position.set(0, 0, 0); spotT.position.z = -1;
    G.fpId = '';
    if (selfChar) selfChar.visible = false;
    if (!s || !inPlay() || !W) {
      // Center the orbit in the exposed portion of the canvas.
      if (G.screen === 'home') {
        const w = innerWidth, h = innerHeight;
        const panel = $('#home .wrap').getBoundingClientRect();
        cam.setViewOffset(w,h,w>720 ? -panel.width/2 : 0,w>720 ? 0 : (h-panel.top)/2,w,h);
      } else if (cam.view?.enabled) cam.clearViewOffset();
      const t = Date.now() / 1000 * .06, b = W ? W.bounds : [-10, 10, -10, 10];
      const preview = G.screen === 'home';
      const facade = preview && ['house','mall','manor','school','office','depot'].includes(W.name);
      const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2;
      const R = Math.max(b[1]-b[0], b[3]-b[2]) * (facade ? .56 : preview ? .46 : .72);
      const rise = facade ? .29 : .62;
      cam.position.set(cx + Math.cos(t) * R, R * rise, cz + Math.sin(t) * R);
      cam.lookAt(cx, facade ? 3 : 0, cz);
      if (selfProp) selfProp.visible = false;
      return;
    }
    if (cam.view?.enabled) cam.clearViewOffset();
    const alive = me && me.al === 1;
    const isProp = alive && me.t === 'p';
    if (selfProp) selfProp.visible = false;
    // camera shake: a 'trauma' amount that fades; the shake grows with its square and moves smoothly, not as jitter
    let shakeX = 0, shakeY = 0, shakeR = 0;
    G.shakeT = (G.shakeT || 0) + dt;
    if (G.shake > 0) {
      G.shake = Math.max(0, G.shake - dt * 1.1);
      const tr = Math.min(1.6, G.shake), a = tr * tr * (G.reduce ? .3 : 1), t = G.shakeT * 26;
      shakeX = a * .05 * (Math.sin(t * 1.1) + Math.sin(t * 2.3 + 1.7) * .5);
      shakeY = a * .05 * (Math.sin(t * 1.3 + 4.1) + Math.sin(t * 2.9 + .3) * .5);
      shakeR = a * .035 * Math.sin(t * .9 + 2.2);
    }
    // view punch from taking damage: a quick kick up and a tilt that springs back
    const pk = Math.exp(-dt * 9);
    G.punch = (G.punch || 0) * pk; G.punchR = (G.punchR || 0) * pk;
    const punchK = G.reduce ? .4 : 1;
    shakeY += G.punch * punchK; shakeR += G.punchR * punchK;
    if (s.mode === 'brawl') {
      const next = !alive && IN.edge.a, prev = !alive && !next && IN.edge.b, was = G.specId;
      LM.brawl.camera(Object.assign(brawlCtx(dt), { wheel: IN.wheel || 0, next, prev }), [shakeX, shakeY, shakeR]);
      IN.wheel = 0; G.camSnap = true;
      if (!alive && was !== G.specId) { if (next || prev) SND.play('ui_tick', .5); renderHud(true); }
      return;
    }
    if (s.mode === 'bomb') {
      LM.bomb.camera({...brawlCtx(dt),wheel:IN.wheel,next:IN.edge.a,prev:IN.edge.b||IN.edge.alt}, [shakeX, shakeY, shakeR]);
      IN.wheel = 0; G.camSnap = true;
      return;
    }
    if (s.mode === 'missile') {
      LM.missile.camera(Object.assign(brawlCtx(dt), { wheel: IN.wheel || 0, next: !alive && IN.edge.a }), [shakeX, shakeY, shakeR]);
      IN.wheel = 0; G.camSnap = true;
      return;
    }
    if (s.mode === 'shuf') { LM.shuffle.camera(cam, shufCtx(dt, { shake: [shakeX, shakeY, shakeR] })); G.camSnap = true; return; }
    if (s.mode === 'hood') {
      const was = G.specId;
      LM.hood.camera(Object.assign(jengaCtx(dt), { wheel: IN.wheel || 0, next: !alive && IN.edge.a, back: !alive && IN.edge.b }), [shakeX, shakeY, shakeR]);
      IN.wheel = 0; G.camSnap = true;
      if (was !== G.specId) { SND.play('ui_tick', .5); renderHud(true); }
      return;
    }
    if (s.mode === 'trash') {
      const was = G.specId;
      LM.jenga.camera(Object.assign(jengaCtx(dt), { wheel: IN.wheel || 0, next: !alive && IN.edge.a, back: !alive && IN.edge.b }), [shakeX, shakeY, shakeR]);
      IN.wheel = 0; G.camSnap = true;
      if (was !== G.specId) { SND.play('ui_tick', .5); renderHud(true); }
      return;
    }
    // walking bob, a dip on landing and a wider view while sprinting (first person)
    const spd = Math.hypot(m.x - (G.lastX ?? m.x), m.z - (G.lastZ ?? m.z)) / Math.max(dt, .001);
    G.lastX = m.x; G.lastZ = m.z;
    const moving = alive && m.og && spd > .8 && spd < 20;
    G.bobA = (G.bobA || 0) + ((moving ? Math.min(1, spd / 7) * (m.crouch ? .5 : 1) : 0) - (G.bobA || 0)) * Math.min(1, dt * 8);
    G.bobP = (G.bobP || 0) + dt * Math.min(16, spd * (m.crouch ? 2.6 : 1.9));
    if (alive && m.og && G.wasAir && (G.airVy || 0) < -7) { G.land = Math.min(1, (-G.airVy - 6) / 10); G.shake = Math.max(G.shake || 0, G.land * .6); }
    if (!m.og) G.airVy = Math.min(G.airVy || 0, m.vy); else G.airVy = 0;
    G.wasAir = !m.og;
    G.land = Math.max(0, (G.land || 0) - dt * 3.5);
    const bobK = G.reduce ? .3 : 1;
    const bobY = (Math.abs(Math.sin(G.bobP)) * .05 - .025) * G.bobA * bobK - G.land * .22, bobX = Math.sin(G.bobP) * .025 * G.bobA * bobK, bobR = Math.sin(G.bobP) * .008 * G.bobA * bobK;
    const wantFov = 75 + (alive && m.sprint && spd > 3 ? 9 : 0) - (alive && m.aim ? 14 : 0);
    if (Math.abs(cam.fov - wantFov) > .05) { cam.fov += (wantFov - cam.fov) * Math.min(1, dt * 6); cam.updateProjectionMatrix(); }
    // the eye height follows small steps smoothly instead of jumping up with them
    if (G.camSnap || G.eyeY === undefined || Math.abs(m.y - G.eyeY) > 1.6 || !alive) G.eyeY = m.y;
    else if (m.y > G.eyeY && m.og) G.eyeY += (m.y - G.eyeY) * (1 - Math.exp(-dt * 16));
    else G.eyeY = m.y;
    // crouching lowers the eye from about 1.6 m to 1.0 m, smoothly
    G.crK = (G.crK || 0) + ((alive && m.crouch ? 1 : 0) - (G.crK || 0)) * Math.min(1, dt * 12);
    // sitting: the eye drops to about 1.15 m on a seat and 0.8 m on the floor
    G.sitE = (G.sitE || 0) + ((alive && m.sit === 1 ? .45 : alive && m.sit === 2 ? .8 : 0) - (G.sitE || 0)) * Math.min(1, dt * 7);
    // Let the victim orbit the tumble. Use the same camera collision and recovery as the other modes.
    const down=alive && s.mode==='move' && me.blow && E.ragdolls.at(pid);
    if(down){
      const target=down.clone();target.y+=.18;
      const offset=new T.Vector3(Math.sin(m.yaw),Math.min(1.5,Math.max(.18,.55-m.pitch)),Math.cos(m.yaw)).normalize();
      const hit=E.ray(target,offset,3.6,W.solid);
      cam.position.copy(target).addScaledVector(offset,hit?Math.max(.12,hit.distance-.2):3.4);
      cam.lookAt(target);
      (G.riseFrom ||= new T.Vector3()).copy(cam.position);
      (G.riseQ ||= new T.Quaternion()).copy(cam.quaternion);
      G.riseT=.45;G.camSnap=true;
      return;
    }
    // knocked over by a snowball: tumble with your own head, then get back up
    const floored = alive && s.mode==='snow' ? LM.snow.downed() : null;
    if (floored) {
      LM.snow.headCam(cam, m, dt, G.reduce, !G.floored); G.floored = true;
      (G.riseFrom ||= new T.Vector3()).copy(cam.position); (G.riseQ ||= new T.Quaternion()).copy(cam.quaternion); G.riseT = .45; G.camSnap = true;
      return;
    }
    G.floored = false;
    if (alive && !isProp) {
      const eye = (s.mode==='snow' ? -LM.snow.dip() : 0) + (me.t === 'k' || (s.mode === 'dr' && me.t === 'd') ? 1.8 : 1.6) - .6 * G.crK - G.sitE;
      const cy = Math.cos(m.yaw), sy = Math.sin(m.yaw);
      cam.position.set(m.x + cy * bobX, G.eyeY + (s.mode==='snow' ? LM.snow.eye(me,m,eye,dt) : eye) + bobY, m.z - sy * bobX);
      cam.rotation.set(m.pitch + shakeY + (s.mode==='snow' ? LM.snow.nod() : 0), m.yaw + shakeX, shakeR + bobR, 'YXZ');
      if (G.riseT>0) { G.riseT-=dt; const k=Math.max(0,G.riseT/.45)**2; cam.position.lerp(G.riseFrom,k); cam.quaternion.slerp(G.riseQ,k); }
      if (m.vault?.slow) { // heave up, duck under the frame, drop
        const k = m.vault.t / m.vault.time, lean = Math.sin(k * Math.PI) * (G.reduce ? .3 : 1);
        cam.position.y -= .42 * Math.sin(k * Math.PI) ** 2; cam.rotation.x -= .12 * lean; cam.rotation.z += .07 * lean * Math.sin(k * Math.PI * 3);
      }
      G.camSnap = false;
      if (thirdOn()) return thirdPerson(dt, s, spd, shakeX, shakeY, shakeR);
      const sw = m.swing;
      G.kick = Math.max(0, (G.kick || 0) - dt * 10);
      const fnd = s.mode === 'dr' && s.fn && s.fn.st === 'duel' && (s.fn.w === pid || s.fn.d === pid) ? s.fn.m : '';
      const hasGun = (s.mode === 'ph' && me.t === 'h') || (s.mode === 'mur' && me.t !== 'm' && me.gn) || (s.mode === 'gw' && me.t === 's' && !!m.aim) || fnd === 'pistol';
      const swX = Math.sin(G.bobP) * .012 * G.bobA, swY = Math.abs(Math.cos(G.bobP)) * .012 * G.bobA - (m.sprint && spd > 3 ? .05 : 0);
      if (s.mode==='dodge' && pieHeld()) {
        handPie.visible=true;
        handPie.position.set(.22+swX,-.21+swY,-.46);
        handPie.rotation.set(.22,0,-.12);
      }
      LM.snow.hand(vm, s, me, m, swX, swY, fists, G.charge || 0, G.slot, snowHeld());
      if (hasGun) {
        const hg = s.mode === 'ph' ? phGuns[m.w | 0] : gun;
        G.swapT = Math.max(0, (G.swapT || 0) - dt);
        const spec=s.mode==='ph'?WEAPONS[m.w]:null;
        const remaining=spec?m.reload:(s.mode==='mur'||fnd==='pistol')?m.cool:0;
        E.poseWeapon(hg,dt,remaining,spec);
        const reload=remaining>0 ? Math.min(1,remaining/(spec?.rl || 3)) : 0;
        const tilt = Math.sin(Math.PI*reload), lower = G.swapT/.35;
        hg.visible = true;
        hg.position.set(.204+swX, -.189+swY-.072*tilt-.18*lower, -.507+G.kick*.032);
        const t=hg.userData.cycle;
        const impulse=Math.sin(Math.min(1,t/.19)*Math.PI*2)*Math.exp(-t*13);
        const roll=spec?.shell ? .57 : .84;
        hg.rotation.set(.06+G.kick*.083-.28*lower+.055*impulse,.119+.28*tilt+.019*impulse,
          (m.sprint && spd>3 ? .48 : 0)-tilt*roll+.034*impulse);
        hg.position.x-=tilt*.077;
        hg.position.z+=tilt*.045;
      }
      const reach=Math.sin(sw*Math.PI)**2;
      if ((s.mode==='dodge' || s.mode==='snow') && sw>0) {
        const hand=fists[1];
        hand.visible=true;
        hand.position.set(.23-.12*reach,-.21+.14*reach,-.4-.22*reach);
        hand.rotation.set(.15,.38,.55);
      }
      if (fnd==='brawl') fists.forEach((hand,i)=>{
        const jab=i===m.punchSide?reach:0;
        hand.visible=true;
        hand.position.set((i?1:-1)*(.22-.16*jab)+swX,-.16+.13*jab+swY,-.36-.38*jab);
        hand.rotation.set(.3-.44*jab,(i?1:-1)*.28,.18);
      });
      if ((s.mode === 'slash' && me.t === 'k') || (s.mode === 'mur' && me.t === 'm' && !me.hidden && !s.kf) || fnd === 'knife') {
        blade.visible=true;
        blade.position.set(.226+swX-.28*reach,-.211+swY+.14*reach,-.403-.21*reach);
        blade.rotation.set(.39-reach*1.6,.14+reach*.6,-.32-reach*.7);
      }
      if (s.mode === 'slash' && me.t === 's') { torch.visible = true; spot.intensity = m.fl ? 2.4 * (G.flk === undefined ? 1 : G.flk) : 0; }
      return;
    }
    // death cam: for a few seconds after you die, look from where you fell toward whoever (or whatever) got you
    const dc = G.dcam;
    if (!alive && dc && Date.now() - dc.t0 < DCAM_MS) {
      const k = (Date.now() - dc.t0) / 1000;
      let look = dc.look;
      if (dc.by) { const kv = views.get(dc.by); if (kv && kv.init && kv.vis) look = [kv.cur.x, kv.cur.y + 1.3, kv.cur.z]; else look = dc.last || look; }
      dc.last = look;
      const ey = dc.y + 1.6 - Math.min(1, k / .5) * .95;
      if (look) {
        const dx = look[0] - dc.x, dy = look[1] - ey, dz = look[2] - dc.z;
        const kk = 1 - Math.exp(-dt * 14);
        dc.yaw = lerpAng(dc.yaw, Math.atan2(-dx, -dz), kk);
        dc.pitch += (Math.max(-1.3, Math.min(1.3, Math.atan2(dy, Math.hypot(dx, dz)))) - dc.pitch) * kk;
      }
      cam.position.set(dc.x, ey, dc.z);
      cam.rotation.set(dc.pitch + shakeY, dc.yaw + shakeX, shakeR + Math.min(1, k / .5) * .18, 'YXZ');
      m.yaw = dc.yaw; m.pitch = dc.pitch;
      G.camSnap = true;
      return;
    }
    if (s.mode === 'gw' && !alive) { gwc.ghostCam(dt, cam); return; }
    // third person: as a prop, or spectating someone else
    let tx, ty, tz;
    if (isProp) {
      const type = m.m || 'smallbox';
      if (selfType !== type) { if (selfProp) E.scene.remove(selfProp); selfProp = E.makeProp(type); selfType = type; E.scene.add(selfProp); }
      selfProp.visible = true;
      selfProp.position.set(m.x, m.y - Math.max(0, E.propInfo(type).miny), m.z); selfProp.rotation.y = m.r;
      const h = E.propInfo(type).h;
      tx = m.x; ty = G.eyeY + h * .6 + .35; tz = m.z;
    }
    else {
      // spectating: left click / A next, right click / B previous, Space / Jump changes the view
      const alivev = [...views.values()].filter(v => v.vis);
      let i = alivev.findIndex(v => v.id === G.specId);
      let changed = false;
      if ((IN.edge.a || IN.edge.b) && alivev.length) { i = i < 0 ? 0 : (i + (IN.edge.a ? 1 : -1) + alivev.length) % alivev.length; SND.play('ui_tick', .5); changed = true; }
      if (IN.edge.j) { G.specMode = ((G.specMode | 0) + 1) % 3; G.camSnap = true; G.free = null; SND.play('ui_tick', .5); changed = true; }
      if (i < 0 && alivev.length) i = 0;
      const v = i >= 0 ? alivev[i] : null;
      if (v && G.specId !== v.id) G.camSnap = true;
      if (v && G.specId !== v.id) changed = true;
      G.specId = v ? v.id : '';
      if (changed) renderHud(true);
      if (G.specMode === 2 || !v) {
        // free roam: fly where you look with WASD (Shift is faster), no collisions
        const F = G.free || (G.free = { x: cam.position.x, y: cam.position.y, z: cam.position.z });
        const cp = Math.cos(m.pitch), fx = -Math.sin(m.yaw) * cp, fy = Math.sin(m.pitch), fz = -Math.cos(m.yaw) * cp, rx = Math.cos(m.yaw), rz = -Math.sin(m.yaw);
        const ax = (IN.keys.KeyD ? 1 : 0) - (IN.keys.KeyA ? 1 : 0) + IN.jx, az = (IN.keys.KeyW ? 1 : 0) - (IN.keys.KeyS ? 1 : 0) - IN.jy;
        const sp = (IN.keys.ShiftLeft || IN.keys.ShiftRight || IN.run ? 18 : 8) * dt, b = W.bounds;
        F.x = Math.max(b[0] - 15, Math.min(b[1] + 15, F.x + (fx * az + rx * ax) * sp));
        F.y = Math.max(-8, Math.min(70, F.y + fy * az * sp));
        F.z = Math.max(b[2] - 15, Math.min(b[3] + 15, F.z + (fz * az + rz * ax) * sp));
        cam.position.set(F.x, F.y, F.z);
        cam.rotation.set(m.pitch + shakeY, m.yaw + shakeX, shakeR, 'YXZ');
        G.camSnap = false;
        return;
      }
      if (G.specMode === 1) {
        // first person: through their own eyes
        G.fpId = v.id;
        if (s.mode==='slash' && v.pl?.t==='s') spot.intensity=2.4*(v.flk || 0);
        const eye = v.pl && v.pl.t === 'p' ? E.propInfo(v.propType || 'smallbox').h * .6 + .25 : v.charKind[0] === 'k' ? 1.8 : 1.6;
        cam.position.set(v.cur.x, v.cur.y + eye, v.cur.z);
        cam.rotation.set(v.cur.pitch + shakeY, v.cur.yaw + shakeX, shakeR, 'YXZ');
        m.yaw = v.cur.yaw; m.pitch = v.cur.pitch;
        G.camSnap = true;
        return;
      }
      tx = v.cur.x; ty = v.cur.y + 1.5; tz = v.cur.z;
    }
    // the point we orbit moves smoothly, except after a respawn or a change of player
    const F = G.focus || (G.focus = new T.Vector3(tx, ty, tz));
    if (G.camSnap || F.distanceTo(new T.Vector3(tx, ty, tz)) > 6) F.set(tx, ty, tz);
    else { const kk = 1 - Math.exp(-dt * 18); F.x += (tx - F.x) * kk; F.y += (ty - F.y) * kk; F.z += (tz - F.z) * kk; }
    const fx = -Math.sin(m.yaw) * Math.cos(m.pitch), fy = Math.sin(m.pitch), fz = -Math.cos(m.yaw) * Math.cos(m.pitch);
    const want = isProp ? 3.2 : 3.6;
    let dist = want;
    const back = new T.Vector3(-fx, -fy, -fz);
    const h = E.ray(F.clone(), back, want, W.solid);
    if (h) dist = Math.max(.3, h.distance - .25);
    // pull in at once when a wall is behind, ease back out afterwards
    if (G.camSnap || G.boom === undefined || dist < G.boom) G.boom = dist;
    else G.boom += (dist - G.boom) * (1 - Math.exp(-dt * 5));
    G.camSnap = false;
    cam.position.set(F.x - fx * G.boom, F.y - fy * G.boom, F.z - fz * G.boom);
    cam.rotation.set(m.pitch + shakeY, m.yaw + shakeX, shakeR, 'YXZ');
  }

  // ---------- sounds that repeat: heartbeat ----------
  function loops(dt) {
    const s = G.st, me = meP(), m = G.me;
    const vig = $('#vig');
    const terror = $('#terror');
    let vo = 0, ta = 0, tang = 0;
    if (!s || !inPlay()) { vig.style.opacity = 0; terror.style.setProperty('--a', '0'); return; }
    // Slasher: a heartbeat and a red glow on the edge of the screen toward the killer, inside the terror radius
    if (s.mode === 'slash' && me && me.t === 's' && me.al === 1 && s.ph === 'play') {
      let kd = 1e9, kv = null;
      for (const v of views.values()) if (v.vis && v.pl && v.pl.t === 'k') { const d = Math.hypot(v.cur.x - m.x, v.cur.z - m.z); if (d < kd) { kd = d; kv = v; } }
      const R = H.heartRange(kv?.pl, me);
      if (kd < R && !(kv.pl.power==='Shroud' && kv.pl.active)) {
        // where the killer is, relative to where the camera looks: 0 deg ahead, 90 deg to the right
        const dx = kv.cur.x - m.x, dz = kv.cur.z - m.z, sy = Math.sin(m.yaw), cy = Math.cos(m.yaw);
        tang = Math.atan2(dx * cy - dz * sy, -dx * sy - dz * cy) * 180 / Math.PI;
        ta = Math.pow(1 - kd / R, .7);
        // the heartbeat comes from the killer's side, and gets faster and louder as they close in
        const near = 1 - kd / R, pan = Math.sin(tang * Math.PI / 180) * .85;
        G.hb -= dt;
        if (G.hb <= 0) { G.hb = .34 + (1 - near) * 1.0; G.hbPan = pan; G.hbN = (G.hbN || 0) + 1; SND.play('heart', .3 + .7 * near, pan); }
        vo = Math.max(vo, .35 * near);
      }
    }
    // a red pulse at the screen's edge when the slasher spots you
    if (G.spotPulse > 0) { G.spotPulse = Math.max(0, G.spotPulse - dt * 1.4); vo = Math.max(vo, .95 * Math.sin(Math.min(1, G.spotPulse) * Math.PI / 2)); }
    vig.style.opacity = vo.toFixed(2);
    terror.style.setProperty('--a', ta.toFixed(2));
    if (ta > 0) terror.style.setProperty('--ang', tang.toFixed(1) + 'deg');
  }

  // ---------- screens ----------
  function showScreens() {
    const s = G.st, room = G.screen === 'room';
    $('#home').classList.toggle('hide', room);
    const lobby = room && (!s || s.ph === 'lobby');
    $('#lobby').classList.toggle('hide', !lobby);
    const play = room && !!s && s.ph !== 'lobby';
    $('#hud').classList.toggle('hide', !play);
    if(!play || s.ph!=='pre') $('#hero-pick').hidden=true;
    if(!play || s.ph==='end' || s.ph==='over') $('#round-keys').hidden=true;
    $('#top-l').classList.toggle('hide', !play);
    $('#chat').classList.toggle('hide', !room);
    $('#chat').classList.toggle('lob', lobby);
    $('#chatopen').classList.toggle('hide', !lobby || G.chatOpen);
    if (!room && G.chatOpen) closeChat();
    $('#touch').classList.toggle('hide', !(play && IN.touch && !G.chatOpen && s.ph !== 'over' && s.mode !== 'shuf'));
    if (!play) { $('#blind').classList.add('hide'); $('#vig').style.opacity = 0; }
    if (!lobby && locked() === false && document.pointerLockElement) document.exitPointerLock();
    if (lobby && document.pointerLockElement) document.exitPointerLock();
  }

  function canTaunt() {
    const s = G.st, me = meP();
    return G.screen === 'room' && s?.mode === 'ph' && (s.ph === 'play' || s.ph === 'pre') && me?.t === 'p' && me.al === 1;
  }
  // The sound itself starts when the host's event comes back, so it plays for everyone at once.
  // i is the taunt, or -1 for a random one. Returns false while the cooldown runs.
  function makeTaunt(i) {
    const m = G.me;
    if (m.tauntCd > 0) { toastNo('Taunt again in ' + Math.ceil(m.tauntCd) + ' s'); return false; }
    if (i < 0) { i = Math.floor(Math.random() * SND.taunts); if (i === G.lastTaunt) i = (i + 1) % SND.taunts; }
    G.lastTaunt = i; m.tauntCd = TAUNT_CD; pushAct(['u', i]);
    if (G.host) netStep(true);
    return true;
  }
  // ---------- taunt wheel ----------
  // G.wheel is the pointer on the wheel in its own units (the ring runs from 64 to 196 from the centre) and the
  // choice under it: i is a taunt, -1 the random one in the middle, null for nothing. Players can keep moving while it is open.
  const WHEEL = { r0: 64, r1: 196, reach: 150 };
  function wheelAt(x, y, n) {
    if (Math.hypot(x, y) < WHEEL.r0) return -1;
    return ((Math.round(Math.atan2(x, -y) / (Math.PI * 2) * n)) % n + n) % n;
  }
  G.wheelAt = wheelAt; // for tests
  function wheelSvg() {
    const n = SND.taunts, half = Math.PI / n, at = (r, a) => (r * Math.sin(a)).toFixed(1) + ' ' + (-r * Math.cos(a)).toFixed(1);
    const wedges = SND.TAUNT_NAMES.map((name, i) => {
      const a = i * half * 2, p = a - half + .008, q = a + half - .008, [x, y] = at(134, a).split(' ');
      // Radial labels keep the twenty names inside their wedges.
      const tilt = a * 180 / Math.PI - 90 + (i > n/2 ? 180 : 0);
      return `<g class="tw" data-a="taunt" data-i="${i}"><path d="M${at(WHEEL.r0 + 4, p)}L${at(WHEEL.r1, p)}A${WHEEL.r1} ${WHEEL.r1} 0 0 1 ${at(WHEEL.r1, q)}L${at(WHEEL.r0 + 4, q)}A${WHEEL.r0 + 4} ${WHEEL.r0 + 4} 0 0 0 ${at(WHEEL.r0 + 4, p)}Z"/>
        <text transform="translate(${x} ${y}) rotate(${tilt})" y="5">${esc(name)}</text></g>`;
    }).join('');
    return `<svg viewBox="-200 -200 400 400">${wedges}<g class="tw mid" data-a="taunt" data-i="-1"><circle r="${WHEEL.r0}"/>
      <text id="tw-name" y="-1"></text><text id="tw-note" y="17"></text></g><circle id="tw-dot" r="5"/></svg>`;
  }
  function showTaunts(on) {
    on = !!on && canTaunt() && !G.menu && !G.chatOpen;
    if (on === !!G.tauntMenu) return;
    const el = $('#taunts');
    G.tauntMenu = on;
    G.wheel = null;
    el.classList.toggle('hide', !on);
    if (on) {
      G.wheel = { x: 0, y: 0, i: null, held: !IN.touch };
      el.innerHTML = wheelSvg();
      aimWheel(0, 0);
      wheelNote();
    }
    touchButtons();
  }
  // A grabbed mouse steers a dot that stays on the wheel. Fingers and a free mouse point directly.
  function aimWheel(x, y, steer) {
    const w = G.wheel;
    if (!w) return;
    const d = Math.hypot(x, y);
    if (steer && d > WHEEL.reach) { x *= WHEEL.reach / d; y *= WHEEL.reach / d; }
    w.x = x; w.y = y;
    const i = d > WHEEL.r1 + 14 && !steer ? null : wheelAt(x, y, SND.taunts), dot = $('#tw-dot');
    if (dot) { dot.style.display = steer ? '' : 'none'; dot.setAttribute('cx', x.toFixed(1)); dot.setAttribute('cy', y.toFixed(1)); }
    if (i === w.i) return;
    if (w.i !== null && i !== null) SND.play('ui_tick', .4);
    w.i = i;
    for (const g of $('#taunts').querySelectorAll('.tw')) g.classList.toggle('on', +g.dataset.i === i);
    $('#tw-name').textContent = i === null ? 'Cancel' : i < 0 ? 'Random' : SND.TAUNT_NAMES[i];
  }
  function pointWheel(cx, cy) {
    const r = $('#taunts').getBoundingClientRect(), k = 400 / (r.width || 400);
    aimWheel((cx - r.left - r.width / 2) * k, (cy - r.top - r.height / 2) * k);
  }
  // the middle says what to do, or how long the cooldown still runs
  function wheelNote() {
    const w = G.wheel;
    if (!w) return;
    const cd = Math.ceil(G.me.tauntCd), note = cd > 0 ? 'Ready in ' + cd + ' s' : IN.touch ? 'Tap a sound' : w.held && w.i >= 0 ? 'Let go of G' : 'Click to play';
    if (note === w.note) return;
    w.note = note;
    $('#tw-note').textContent = note;
    $('#taunts').classList.toggle('wait', cd > 0);
  }
  function pickTaunt(i) {
    if (i === null || !canTaunt()) return;
    if (makeTaunt(i)) showTaunts(false);
  }
  // Letting go of G plays what the pointer is on. In the middle it leaves the wheel open to click.
  function releaseWheel() {
    const w = G.wheel;
    if (!w || !w.held) return;
    w.held = false;
    if (w.i >= 0 && w.i !== null) pickTaunt(w.i);
  }
  for (const event of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) $('#taunts').addEventListener(event, (e) => {
    e.preventDefault(); e.stopPropagation(); // no click follows, so one tap is one taunt
    const w = G.wheel, t = e.changedTouches[0];
    if (!w) return;
    if (event === 'touchstart') { if (w.finger === undefined) w.finger = t.identifier; }
    const mine = Array.from(e.changedTouches).find(q => q.identifier === w.finger);
    if (!mine) return;
    if (event === 'touchcancel') { w.finger = undefined; return; }
    pointWheel(mine.clientX, mine.clientY);
    if (event === 'touchend') { w.finger = undefined; pickTaunt(w.i); }
  }, { passive: false });
  let selection = 'ph';
  function selectGame(mode) {
    selection = mode;
    for (const b of document.querySelectorAll('.cut')) b.setAttribute('aria-pressed', b.dataset.m === mode);
    for (const b of document.querySelectorAll('.launch button')) b.dataset.m = mode;
    $('#pitch').textContent = MODE_INFO[mode]?.blurb || '';
  }
  const availableModes = () => Object.keys(MODE_INFO).filter(k => H.MODES[k] && LM.MAP_MODES[k]?.length);
  function renderHome() {
    const available = availableModes();
    if (!available.includes(selection)) selection = available[0];
    $('#modecards').innerHTML = available.map((k, i) =>
      `<button class="cut" data-a="select" data-m="${k}"><small>${String(i+1).padStart(2,'0')}</small>${esc(H.MODES[k].name)}</button>`).join('');
    selectGame(selection);
    netStatus();
  }
  function reconnecting() { return G.netKind === 'server' && !G.net.connected(); }
  function netStatus() {
    const el = $('#netstatus');
    const offline = reconnecting();
    $('#reconnecting').hidden = !offline || G.solo || G.screen !== 'room';
    if (offline) el.textContent = 'Connection lost. Reconnecting to the server…';
    else if (G.netKind === 'server') el.textContent = 'Online / Share your room code with friends on this server.';
    else if (G.netKind === 'online') el.textContent = 'Online. Friends who open this page can see your room and join with the code.';
    else if (G.netKind === 'local') el.textContent = 'Test mode: rooms work between tabs in this browser. To play with friends, open the page on claude.ai or run the LarpMod server (server.js).';
    else if (G.netKind === 'off') el.textContent = 'Multiplayer is not available in this view right now. You can still practice with bots.';
    else el.textContent = 'Connecting…';
    for (const b of document.querySelectorAll('[data-a=host],[data-a=join]')) b.disabled = offline || G.netKind === 'off' || G.netKind === 'connecting';
  }
  function renderRooms() {
    if (G.screen !== 'home' || !G.net) return;
    const rooms = new Map();
    for (const p of G.net.peers()) {
      const q = p.presence || {};
      if (q.lm !== 1 || typeof q.gc !== 'string' || !/^[A-Z]{4}$/.test(q.gc)) continue;
      const r = rooms.get(q.gc) || { code: q.gc, n: 0, host: '', mode: '', ph: '' };
      r.n++;
      if (q.h && typeof q.h === 'object') { r.host = clean(q.nm) || 'Someone'; r.mode = H.MODES[q.h.mode] ? H.MODES[q.h.mode].name : ''; r.ph = q.h.ph; }
      rooms.set(q.gc, r);
    }
    const list = [...rooms.values()].filter(r => r.host);
    const html = list.length ? list.map(r => `<div class="room"><div><b>${esc(r.code)}</b> · ${esc(r.mode)}<div class="small">${esc(r.host)}'s room · ${r.n} ${r.n === 1 ? 'player' : 'players'}${r.ph !== 'lobby' ? ' · playing' : ''}</div></div><button class="btn blue" data-a="joinr" data-c="${esc(r.code)}">Join</button></div>`).join('')
      : '<div class="small">No open rooms yet. Host one and share the code.</div>';
    if (html !== G.roomsHtml) { G.roomsHtml = html; $('#rooms').innerHTML = html; }
  }
  setInterval(renderRooms, 700);

  function fighterBadge(i){
    return '<img width="76" height="76" alt="" src="'+LM.Bomb.art.portraits[i]+'">';
  }
  function heroPick(s,p){
    const panel=$('#hero-pick');
    const bomb=s.mode==='bomb', slash=s.mode==='slash';
    panel.hidden=s.ph!=='pre'||!(slash || bomb && s.rd===1)||!p||p.al!==1||G.menu;
    if(panel.hidden){panel.dataset.key='';return;}
    if(locked()) document.exitPointerLock();
    const chosen=p.heroReady?(bomb?p.fighter:p.who):null, key=[s.mode,p.t,chosen].join('/');
    if(panel.dataset.key===key) return;
    panel.dataset.key=key;
    const buttons=bomb ? LM.Bomb.View.heroes.map(([name,color,look],i)=>
      '<button class="who mascot" data-a="hero" data-w="'+i+'" aria-pressed="'+(chosen===i)+'">'+fighterBadge(i,color)+'<b>'+name+'</b><span>'+look+'</span></button>') :
      Object.entries(H.slashCast[p.t]||{}).map(([id,c])=>
      '<button class="who" data-a="hero" data-w="'+id+'" aria-pressed="'+(chosen===id)+'"><i style="background:'+hex(LM.castLooks[id]?.fabric||0x49334a)+'"></i><b>'+esc(c.name)+'</b><span><em>'+esc(c.power)+'</em> '+esc(H.slashPowers[c.power].info)+'</span><span><em>'+esc(c.trait)+'</em> '+esc(c.info)+'</span></button>');
    panel.innerHTML='<h3>Choose your '+(bomb?'fighter':p.t==='k'?'slasher':'survivor')+' &middot; <span id="hero-clock"></span></h3><div class="whos">'+buttons.join('')+'</div>';
  }
  let lobbyKey = '';
  function renderLobby(force) {
    const s = G.st;
    if (!s || G.screen !== 'room') return;
    const mode = s.mode, info = MODE_INFO[mode] || { blurb: '', how: [] }, cfg = (s.cfg && s.cfg[mode]) || {};   // a hidden mode (Chaos Jenga) has no entry
    const players = Object.keys(s.pl || {}).map(id => ({ id, nm: clean(s.pl[id].nm) || 'Player', cl: s.pl[id].cl | 0, bot: !!(s.bots && s.bots[id]) }));
    const latency=G.net?.ping?.();
    const status=$('#roomPing');
    if (status) status.textContent=latency==null?'… ms':latency+' ms';
    const key = JSON.stringify([mode, cfg, players, G.host, G.hostPid, G.code, IN.touch, s.mp, s.map, s.results, mode === 'trash' && [s.jv, G.jv], mode === 'gw' && s.odds, mode === 'slash' && [G.cast, players.map(p => G.ros.get(p.id)?.cast)]]);
    if (!force && key === lobbyKey) return;
    lobbyKey = key;
    const host = G.host;
    const sel = (k, opts, val) => host ? `<select data-cfg="${k}">${opts.map(([v, l]) => `<option value="${v}" ${+val === v ? 'selected' : ''}>${l}</option>`).join('')}</select>` : `<b>${esc((opts.find(o => o[0] === +val) || ['', '?'])[1])}</b>`;
    let sets = '';
    if (mode === 'ph') sets = `<label class="field">Rounds ${sel('rounds', [[4, '4'], [6, '6'], [8, '8'], [10, '10']], cfg.rounds)}</label><label class="field">Round time ${sel('time', [[180, '3 min'], [240, '4 min'], [300, '5 min']], cfg.time)}</label><label class="field">Hiding time ${sel('blind', [[20, '20 s'], [30, '30 s'], [45, '45 s']], cfg.blind)}</label><label class="field">Auto taunt ${sel('auto', [[1, 'On'], [0, 'Off']], cfg.auto)}</label>`;
    else if (mode === 'bomb') {
      const lists = LM.Bomb.LISTS, keys = LM.Bomb.GAME_KEYS, list = lists[cfg.list | 0] || lists[1];
      sets = `<label class="field">Playlist ${sel('list', lists.map((l, i) => [i, l[1]]), cfg.list)}</label><label class="field">Game ${sel('game', [[0, 'A different one each round'], ...LM.Bomb.gamesFor(list[0]).map(k => [keys.indexOf(k) + 1, LM.Bomb.GAMES[k].name])], cfg.game)}</label><label class="field">Modifier ${sel('mod',LM.Bomb.MODS.map((v,i)=>[i,v]),cfg.mod)}</label><label class="field">Rounds ${sel('rounds', [[1, '1'], [3, '3'], [5, '5'], [8, '8']], cfg.rounds)}</label><label class="field">Game length ${sel('len', [[0, 'Short'], [1, 'Normal'], [2, 'Long']], cfg.len)}</label>`;
    }
    else if (mode === 'slash') sets = `<label class="field">Rounds ${sel('rounds', [[2, '2'], [3, '3'], [4, '4'], [6, '6'], [8, '8']], cfg.rounds)}</label><label class="field">Round time ${sel('time', [[300, '5 min'], [420, '7 min'], [540, '9 min']], cfg.time)}</label>`;
    else if (mode === 'mur') sets = `<label class="field">Rounds ${sel('rounds', [[3, '3'], [5, '5'], [8, '8']], cfg.rounds)}</label><label class="field">Round time ${sel('time', [[180, '3 min'], [300, '5 min'], [420, '7 min']], cfg.time)}</label>`;
    else if (mode === 'hood') sets = `<label class="field">Street ${sel('gm', [[0, 'Drawn each round'], ...LM.Hood.GAMES.map((g, i) => [i + 1, g.n])], cfg.gm || 0)}</label><label class="field">Rounds ${sel('rounds', [[3, '3'], [5, '5'], [8, '8']], cfg.rounds)}</label><label class="field">Round time ${sel('time', [[120, '2 min'], [180, '3 min'], [240, '4 min']], cfg.time)}</label>`;
    else if (mode === 'trash') sets = `<label class="field">Rounds ${sel('rounds', [[4, '4'], [6, '6'], [10, '10']], cfg.rounds)}</label><label class="field">Round time ${sel('time', [[60, '1 min'], [90, '90 s'], [120, '2 min'], [180, '3 min']], cfg.time)}</label>`;
    else if (mode==='dodge') sets = `<label class="field">Rounds ${sel('rounds',[[4,'4'],[6,'6'],[10,'10']],cfg.rounds)}</label><label class="field">Round time ${sel('time',[[45,'45 s'],[60,'1 min'],[90,'90 s']],cfg.time)}</label>`;
    else if (mode === 'missile') sets = `<label class="field">Style ${sel('quick', [[1, 'Quick: pick a missile'], [0, 'Workshop: build one']], cfg.quick === undefined ? 1 : cfg.quick)}</label><label class="field">Rounds ${sel('rounds', [[1, '1'], [2, '2'], [3, '3']], cfg.rounds)}</label><label class="field">Waves ${sel('waves', [[3, '3'], [5, '5'], [8, '8'], [12, '12']], cfg.waves || 3)}</label><label class="field">Wave length ${sel('len', [[60, '1 min'], [90, '1½ min'], [120, '2 min'], [180, '3 min']], cfg.len || 90)}</label>`;
    else if (mode === 'brawl') sets = `<label class="field">Wins needed ${sel('rounds', [[2, '2'], [3, '3'], [5, '5']], cfg.rounds)}</label><label class="field">Arena lasts ${sel('time', [[60, '1 min'], [90, '90 s'], [120, '2 min']], cfg.time)}</label>`;
    else if (mode==='shuf') sets = `<label class="field">Tables ${sel('rounds',[[1,'1'],[2,'2'],[3,'3']],cfg.rounds)}</label>`;
    else if (mode==='snow') sets = `<label class="field">Rounds ${sel('rounds',[[3,'3'],[5,'5'],[8,'8']],cfg.rounds)}</label><label class="field">Round time ${sel('time',[[150,'2.5 min'],[180,'3 min'],[240,'4 min']],cfg.time)}</label>`;
    else if (mode==='move') sets = `<label class="field">Play ${sel('ffa',[[0,'Teams'],[1,'Free for all']],cfg.ffa|0)}</label><label class="field">Rounds ${sel('rounds',[[2,'2'],[3,'3'],[5,'5']],cfg.rounds)}</label><label class="field">Round time ${sel('time',[[120,'2 min'],[180,'3 min'],[240,'4 min']],cfg.time)}</label>`;
    else if (mode === 'dr') sets = `<label class="field">Rounds ${sel('rounds', [[4, '4'], [6, '6'], [10, '10']], cfg.rounds)}</label><label class="field">Round time ${sel('time', [[180, '3 min'], [240, '4 min'], [300, '5 min']], cfg.time)}</label>`;
    else sets = `<label class="field">Rounds ${sel('rounds', [[2, '2'], [4, '4'], [6, '6']], cfg.rounds)}</label><label class="field">Round time ${sel('time', [[180, '3 min'], [240, '4 min'], [300, '5 min']], cfg.time)}</label><label class="field">Head start ${sel('blind', [[5, '5 s'], [8, '8 s'], [10, '10 s'], [15, '15 s'], [20, '20 s'], [30, '30 s']], cfg.blind)}</label>`;
    const maps = H.mapsFor(mode, s), pick = s.mp || s.map;
    const mapName = (k) => k === '?' ? 'Random start' : (LM.MAP_TITLES && LM.MAP_TITLES[k]) || k;
    if (mode === 'trash') sets += `<div class="field" style="grid-column:1/-1">Vote for the first map<div class="jenga-ballot">${LM.jenga.ballot(s, G.jv, true)}</div></div>`;
    else sets = `<label class="field">First map · rotates every round ${host ? `<select data-map="1">${['?', ...maps].map(k => `<option value="${k}" ${pick === k ? 'selected' : ''}>${esc(mapName(k))}</option>`).join('')}</select>` : `<b>${esc(mapName(pick))}</b>`}</label>` + sets;
    const n = players.length;
    const hostName = plName(G.hostPid);
    const results = s.results && Array.isArray(s.results.rows) ? s.results : null;
    const expanded = $('#last-scores')?.open;
    const least = H.least(s);
    const startButton = host ? `<button class="btn" data-a="start" style="width:100%;font-size:18px" ${n < least ? 'disabled' : ''}>${n < least ? 'Need ' + least + ' or more players (add a bot)' : (results?.mode === mode ? (mode==='bomb'?'Instant rematch · ':'Play again · ') : 'Start ') + esc(H.MODES[mode].name)}</button>` : `<div class="small">Waiting for ${esc(hostName)} to start.</div>`;
    const helpKeys=text=>IN.touch?text:bindings.hint(mode,text);
    const controls = mode==='missile' && cfg.quick ? (IN.touch ? 'Tap a missile, tap Launch and steer with a drag. Fire shoots your flak cannon between flights.' : '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> pick a missile, <kbd>Space</kbd> launches and then boosts, the mouse steers, right click is slow motion. Between flights hold click to fire your flak cannon.') : mode==='missile' ? (IN.touch
      ? 'Tap Launch, hold Thrust to burn and steer with a drag or the stick. Flare, Detonate and the abilities on board are on the right. In the build phase the bar along the bottom has every block, your bunker\'s upgrades and the flight abilities; tap Ready when done.'
      : 'Space launches in the flight phase (and is Ready in the build phase). The mouse steers your missile, or <kbd>WASD</kbd>. Hold <kbd>Space</kbd> to burn; the wheel sets the power. Hold LMB to look round, <kbd>Ctrl</kbd> snaps the nose to the view. <kbd>F</kbd> drops a flare, <kbd>E</kbd> detonates, <kbd>Q</kbd> switches to the flak cannon. <kbd>B</kbd> opens the workshop and <kbd>U</kbd> the shop.')
      : mode==='bomb' ? (IN.touch
      ? 'Drag the stick to move and face your target. Tap Bomb or Grab again to throw. Push to the outer edge to sprint. Punch to release what you carry.'
      : 'Move and face your target with <kbd>WASD</kbd> or Arrows. Hold <kbd>Shift</kbd> to sprint and press <kbd>Space</kbd> to jump. F / J punches. LMB / E / K pulls a bomb. RMB / L grabs. Repeat Bomb or Grab to throw.')
      : IN.touch ? 'Drag left to move and swipe right to look. Push past the joystick ring to sprint or use Sprint. Change this in Menu.' : 'Click the game to grab the mouse. <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move, mouse looks, <kbd>Space</kbd> jumps, <kbd>C</kbd> crouches, <kbd>Tab</kbd> shows scores, <kbd>Esc</kbd> frees the mouse.';
    $('#lobbyin').innerHTML = `
      <div class="ticket"><div><div class="small" style="color:var(--ink)">${G.solo ? 'Practice room' : 'Room code'}${!G.solo && G.netKind==='server' ? ' · <span id="roomPing">'+(latency??'…')+' ms</span>' : ''}</div><div class="code">${esc(G.solo ? 'SOLO' : G.code)}</div></div>
        <div class="row">${G.solo ? '' : '<button class="btn alt" data-a="copy">Copy code</button>'}<button class="btn alt" data-a="leave">Leave</button></div></div>
      ${results ? finalScores(results, expanded) : ''}
      <div class="card">
        ${results ? `<h3 class="logo" style="font-size:20px;margin:0 0 10px">${host ? 'Choose the next game' : 'Next game · ' + esc(H.MODES[mode].name)}</h3>` : ''}
        <div class="tabs">${availableModes().map(k => `<button class="tab ${k === mode ? 'on' : ''}" data-a="mode" data-m="${k}" ${host ? '' : 'disabled'}>${esc(H.MODES[k].name)}</button>`).join('')}</div>
        ${results || IN.touch ? `<div style="margin-top:10px">${startButton}</div>` : ''}
        <p class="how" style="margin:12px 0 4px">${esc(info.blurb)}</p>
        <div class="sets" style="margin-top:10px">${sets}</div></div>

      <div class="card"><div class="row" style="justify-content:space-between"><h3 class="logo" style="font-size:20px">Players (${n})</h3>
        ${host ? '<div class="row"><button class="btn alt" data-a="bot-" aria-label="Remove a bot">− Bot</button><button class="btn alt" data-a="bot+" aria-label="Add a bot">+ Bot</button></div>' : ''}</div>
        <div class="plist">${players.map(p => `<div class="pl"><span class="dot" style="background:${hex(COLORS[p.cl] || 0xffffff)}"></span>${esc(p.nm)}${p.id === pid ? ' <span class="badge">you</span>' : ''}${p.id === G.hostPid ? ' <span class="badge">host</span>' : ''}${p.bot ? ' <span class="badge">bot</span>' : ''}${mode === 'gw' && s.odds && s.odds[p.id] !== undefined ? ' <span class="badge">Hunter ' + s.odds[p.id] + '%</span>' : ''}</div>`).join('')}</div>
        ${results || IN.touch ? '' : startButton}
      </div>
      <div class="card how"><b>How to play</b><ul>${info.how.map(h => `<li>${helpKeys(h)}</li>`).join('')}</ul><p class="small" style="margin:8px 0 0">${helpKeys(controls)}</p></div>`;
  }

  // ---------- HUD ----------
  const fmt = (t) => { t = Math.ceil(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  function say(big, sub, ms) { G.msg = { big, sub }; G.msgUntil = Date.now() + (ms || 3800); renderHud(true); }
  function toast(t) { feed(t); }
  function toastNo(t) { SND.play('ui_error', .8); feed(t); }
  function feed(t) { G.feed.push({ t, at: Date.now() }); G.feed = G.feed.slice(-5); renderHud(true); }
  let hudT = 0;
  function renderHud(force) {
    const s = G.st;
    if (!s || G.screen !== 'room' || s.ph === 'lobby') return;
    const t = Date.now();
    if (!force && t - hudT < 120) return;
    hudT = t;
    const me = meP(), m = G.me, mode = s.mode;
    heroPick(s,me);
    if(!$('#hero-pick').hidden) $('#hero-clock').textContent=(me?.heroReady?'Waiting for others / ':'')+Math.ceil(s.rem)+'s';
    const rounds = (s.cfg && s.cfg[mode] && s.cfg[mode].rounds) || '?', round = mode === 'brawl' ? `Round ${s.rd} · First to ${rounds}` : `Round ${s.rd}/${rounds}`;
    let top = `<span>${esc(H.MODES[mode].name)}</span><span>${round}</span>`;
    if(mode!=='hood')top += `<span class="tm">${s.ph === 'pre' ? (mode === 'ph' || mode === 'gw' ? 'Hide ' : 'Ready ') : ''}${(mode === 'bomb' && LM.bomb.clock(s, 1) === '') || mode === 'shuf' ? '' : fmt(remLeft())}</span>`;
    if (mode==='dodge') {
      const count=t=>Object.values(s.pl).filter(p=>p.al===1 && p.t===t).length;
      top+='<span style="color:#ff786a">Red '+count('red')+'</span><span style="color:#65caff">Blue '+count('blue')+'</span>';
    }
    if (mode==='snow') top+=LM.snow.top(s,remLeft());
    if (mode==='move') top+=LM.move.top(s, pid);
    if (mode === 'brawl') top += LM.brawl.top(s, remLeft());
    if (mode === 'trash') top += LM.jenga.top(s);
    if (mode === 'hood') top += LM.hood.top(s);
    if (mode === 'shuf') top += LM.shuffle.top(s);
    if (mode==='dr' && s.ph==='pre') top += '<span>Start locked</span>';
    if (mode === 'dr') {
      const fn = s.fn && typeof s.fn === 'object' ? s.fn : null;
      if (fn && fn.st === 'duel') { const a = s.pl[fn.w], d = s.pl[fn.d]; top += `<span style="color:#ff6b6b">${esc(FIN_NAMES[fn.m] || '')} duel</span><span>${esc(plName(fn.w))} <b>${a ? a.hp | 0 : 0}</b> · Death <b>${d ? d.hp | 0 : 0}</b></span>`; }
      else {
        let r = 0, f = 0; for (const id in s.pl) { const q = s.pl[id]; if (q.t === 'r') { if (q.al === 1) r++; else if (q.al === 2) f++; } }
        top += `<span>${r} running${f ? ' · ' + f + ' finished' : ''}</span>`;
        if (fn && fn.st === 'choose') top += `<span style="color:var(--acc)">${esc(plName(fn.w))} is picking the finale</span>`;
        if (fn && fn.st === 'free') top += `<span class="tm" style="color:var(--acc)">Freerun ${Math.ceil(fn.t || 0)}</span>`;
      }
    }
    if (mode === 'gw') { let h = 0, k = 0; for (const id in s.pl) { const q = s.pl[id]; if (q.al === 1) { if (q.t === 'h') h++; else if (q.t === 's') k++; } } top += `<span>${k} hunters · ${h} hiders</span>`; }
    if (mode === 'bomb') top += LM.bomb.top(s, pid);
    if (mode === 'missile') top += LM.missile.top(s, pid);
    if (mode === 'slash') { const f = (s.fz || []).filter(x => x.in).length; top += `<span>${s.gate ? ((s.exits || []).some(g => g.open) ? 'Exit open' : 'Exits powered') : 'Generators ' + f + '/' + s.need}</span>`; }
    if (mode === 'ph') { let p = 0, h = 0; for (const id in s.pl) { const q = s.pl[id]; if (q.al === 1) { if (q.t === 'p') p++; else if (q.t === 'h') h++; } } top += `<span>${h} hunters · ${p} props</span>`; }
    $('#top').classList.toggle('bomb-hud',mode==='bomb');
    $('#msg').classList.toggle('bomb-message',mode==='bomb');
    $('#msg').classList.toggle('bomb-result',mode==='bomb'&&s.ph==='end');
    $('#top').classList.toggle('trash',mode === 'trash' || mode === 'hood');
    const ping=G.net?.ping?.();
    if (!G.solo && G.netKind==='server') top+=`<span style="color:${ping>=180?'#ff8870':ping>=95?'#ffcd65':'#acd8c6'}">${ping??'…'} ms</span>`;
    const bar=$('#top');
    if(bar._markup!==top){
      const previous=bar._scores;
      bar.innerHTML=bar._markup=top;
      bar._scores=mode==='bomb'?Array.from(bar.querySelectorAll?.('.bb-s')||[],(chip,i)=>{
        if(!G.reduce && previous?.[i]!==chip.textContent)
          chip.animate?.([{transform:'scale(1.25)'},{transform:'scale(1)'}],{duration:220});
        return chip.textContent;
      }):null;
    }
    $('#feed').classList.toggle('bomb-feed',mode==='bomb');
    $('#feed').innerHTML = mode==='bomb' && s.ph==='end'?'':G.feed.filter(f => t - f.at < 6500).map(f => `<div>${esc(f.t)}</div>`).join('');
    const msg = $('#msg');
    if (G.msg && t < G.msgUntil) msg.innerHTML = `<div class="big">${esc(G.msg.big)}</div><div class="sub">${esc(G.msg.sub || '')}</div>`;
    else msg.innerHTML = '';
    // stats
    let st = '';
    if (me && me.al === 1) {
      if (mode==='dodge') {
        st+='<div class="stat">'+(me.t==='red'?'Red':'Blue')+' team / '+(me.pie?'Pie in hand':'No pie')+'</div>';
        st+='<div class="stat" style="font-size:13px">'+(me.pie?(IN.touch?'Tap Throw':'Click to throw'):IN.touch?'Table behind you':'Take one from a table behind you')+'</div>';
      } else if (mode==='snow') st+=LM.snow.stats(me);
      else if (mode==='move') st+=LM.move.stats(me, s, pid, IN.touch);
      else if (mode === 'brawl') st += LM.brawl.stats(me, pid, s);
      else if (mode === 'bomb') st += LM.bomb.stats(s, pid);
      else if (mode === 'missile') st += LM.missile.stats(s, pid);
      else if (mode === 'trash') st += LM.jenga.stats(me, pid, IN.touch);
      else if (mode === 'hood') st += LM.hood.stats(me, pid, IN.touch);
      else if (mode === 'ph') {
        const max = me.t === 'p' ? E.propHp(me.m || 'smallbox') : 100;
        st += `<div class="stat">Health <b>${Math.max(0, me.hp | 0)}</b></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, me.hp / max * 100))}%;background:${me.hp / max < .3 ? '#ff5b5b' : '#7ed957'}"></i></div>`;
        if (me.t === 'h') st += `<div class="stat" style="font-size:12px;opacity:.85">${IN.touch ? 'Switch' : '1 2 3 or scroll'} to change gun</div>`;
        if (me.t === 'p') {
          st += `<div class="stat">${esc((LM.PROPS[m.m] || LM.PROPS.smallbox).n)}${m.rlock ? ' · locked' : ''}</div>`;
          const sb = (v) => `<b style="font-size:20px">${v}</b>`;
          st += `<div class="stat" style="font-size:12px">Shape ${m.useCd > 0 ? sb(m.useCd.toFixed(1)) + ' s' : 'ready'} · Taunt${IN.touch ? '' : ' (G)'} ${m.tauntCd > 0 ? sb(Math.ceil(m.tauntCd)) + ' s' : 'ready'}</div>`;
        }
      } else if (mode === 'slash') {
        if (me.t === 's') {
          st+='<div class="stat">'+survivorStatus(s,me)+'</div>';
          const bt = Math.max(0, Math.round((m.bat === undefined ? 1 : m.bat) * 100));
          st += `<div class="stat">Stamina</div><div class="bar"><i style="width:${m.stam * 100}%;background:#3fd0e0"></i></div>`;
          st += `<div class="stat">Battery <b style="font-size:20px">${bt}</b>% · ${m.flDead ? '<span style="color:#ff6b6b">flat</span>' : m.fl ? 'light on' : 'light off'}</div>`;
          st += `<div class="bar" style="height:4px"><i style="width:${bt}%;background:${bt < 25 ? '#ff5b5b' : m.flDead ? '#8a8f96' : '#ffd23f'}"></i></div>`;
        }
        if (me.stun) st+='<div class="stat" style="color:#ff6b6b">Stunned</div>';
        else if (me.task?.[0]==='break') st+='<div class="stat">Breaking pallet '+me.task[2].toFixed(1)+'s</div>';
        const power=H.slashPowers[me.power];
        if (power) {
          const state=me.active>0?'active '+Math.ceil(me.active)+'s':me.cooldown>0?Math.ceil(me.cooldown)+'s':'ready';
          const who=H.slashCast[me.t]?.[me.who];
          st+='<div class="stat">'+(IN.touch?'':'Q - ')+me.power+' / '+state+'</div><div class="stat">'+power.info+'</div>';
          if (who) st+='<div class="stat" style="font-size:12px;opacity:.85">'+esc(who.name)+' · '+who.trait+': '+who.info+'</div>';
        }
      } else if (mode === 'mur') {
        const cn = CODE_NAMES[(me.cn | 0) % CODE_NAMES.length];
        st += `<div class="stat"><span class="dot" style="display:inline-block;vertical-align:-2px;background:${hex(COLORS[(me.cn | 0) % 10])}"></span> ${esc(cn)} · ${me.t === 'm' ? '<span style="color:#ff6b6b">Murderer</span>' : 'Bystander'}${me.t === 'm' && me.rc !== undefined ? ' · disguised' : ''}</div>`;
        st += `<div class="stat">Clues <b>${me.lo | 0}</b> / 7${me.gn ? ' · <span style="color:var(--acc)">armed</span>' : ''}</div>`;
        if (me.t === 'm' && s.kf) st += `<div class="stat" style="color:#ff6b6b">Knife thrown: pick it up</div>`;
        if (me.t === 'm' && me.br > 0) st += `<div class="stat" style="color:#ff6b6b">Bloody for <b>${Math.ceil(me.br)}</b> s</div>`;
        if (me.sl > 0) st += `<div class="stat" style="color:#ff6b6b">Slowed <b>${Math.ceil(me.sl)}</b> s</div>`;
      } else if (mode === 'dr') {
        const fn = s.fn && s.fn.st === 'duel' && (s.fn.w === pid || s.fn.d === pid) ? s.fn : null;
        if (fn) st += `<div class="stat">Health <b>${Math.max(0, me.hp | 0)}</b></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, me.hp))}%;background:${me.hp < 35 ? '#ff5b5b' : '#7ed957'}"></i></div>`;
        else if (me.t === 'd') { const n = (E.world().def.traps || []).length - (s.tu || []).length; st += `<div class="stat">Death · <b>${n}</b> traps left</div>`; }
        else st += `<div class="stat">Runner</div>`;
      } else if (mode === 'gw') {
        st += gwc.stats(m);
      }
    } else if (me && inPlay()) {
      st += `<div class="stat">${me.al === 2 ? (mode === 'dr' ? 'Finished' : 'Escaped') : me.al === 4 ? 'Watching the duel' : me.t ? 'Out this round' : 'Joining next round'}</div>`;
    }
    $('#stats').innerHTML = st;
    // ammo, bottom right, while you hold a gun
    let ammo = '';
    if (me && me.al === 1 && inPlay()) {
      if (mode === 'ph' && me.t === 'h') { const wn = WEAPONS[m.w | 0]; ammo = `<b>${m.ammo | 0}</b><span>/ ${wn.mag}</span><em>${m.reload > 0 ? 'Reloading' : esc(wn.n)}</em>`; }
      else if (mode === 'mur' && me.t !== 'm' && me.gn) ammo = `<b>${m.cool > 0 ? 0 : 1}</b><span>/ 1</span><em>${m.cool > 0 ? 'Reloading' : 'Revolver'}</em>`;
      else if (mode === 'dr' && s.fn && s.fn.st === 'duel' && s.fn.m === 'pistol' && (s.fn.w === pid || s.fn.d === pid)) ammo = `<b>${m.cool > 0 ? 0 : 1}</b><span>/ 1</span><em>${m.cool > 0 ? 'Reloading' : 'Revolver'}</em>`;
    }
    const am = $('#ammo');
    if (am.innerHTML !== ammo) am.innerHTML = ammo;
    am.classList.toggle('hide', !ammo);
    // death cam, then the spectator bar
    const dead = me && me.al !== 1 && inPlay();
    const dc = G.dcam, dcOn = !!(dead && dc && t - dc.t0 < DCAM_MS);
    const dce = $('#dcam'), spe = $('#spec');
    const dh = dcOn ? `<small>Killed by</small><b>${esc(dc.label)}</b>` : '';
    if (dce.innerHTML !== dh) dce.innerHTML = dh;
    dce.classList.toggle('hide', !dcOn);
    let sh = '';
    if (dead && mode === 'trash') {
      sh = G.specId ? `<small>Watching</small><b>${esc(plName(G.specId))}</b><span>${IN.touch ? 'Watch: next player · Island: go back' : 'LMB: next player · RMB: back to the island'}</span>`
        : `<small>${me.t ? 'You are out' : 'You join next round'}</small><b>Lobby island</b>${s.ph === 'play' ? `<span>${IN.touch ? 'Tap Watch to follow the others' : 'LMB: watch the others'}</span>` : ''}`;
    } else if (dead && mode === 'hood') {
      sh = G.specId ? `<small>Watching</small><b>${esc(plName(G.specId))}</b><span>${IN.touch ? 'Watch: next player · Island: go back' : 'LMB: next player · RMB: back to the Motel'}</span>`
        : `<small>${me.t ? 'You are out' : 'You move in next round'}</small><b>The Motel</b>${s.ph === 'play' ? `<span>${IN.touch ? 'Tap Watch to follow the others' : 'LMB: watch the others'}</span>` : ''}`;
    } else if (dead && mode === 'brawl') {
      if (LM.brawl.watching(G.specId) && !LM.brawl.replaying()) sh = `<small>${me.t ? 'Watching' : 'You join next round'}</small><b>${esc(plName(G.specId))}</b><span>${IN.touch ? 'Next / Prev: change player' : 'LMB / RMB: change player · Scroll: zoom'}</span>`;
    } else if (dead && mode === 'missile') {
      sh = me.t ? `<small>Your bunker is gone</small><b>Watching</b><span>${IN.touch ? 'Next: another missile' : 'LMB: another missile'}</span>` : '<small>Watching</small><b>You play next round</b>';
    } else if (dead && mode === 'shuf') {
      if (s.ph === 'play') sh = me.t ? '<small>You are out</small><b>Betting from beyond</b>' : '<small>The table is full</small><b>You join next table</b>';
    } else if (dead && mode === 'bomb') {
      if (!me.t) sh = '<small>Watching</small><b>You join next round</b>';
      else if (s.ph === 'play') sh = '<small>You are out</small><b>Watching</b>';
    } else if (dead && !dcOn) {
      const v = G.specId && views.get(G.specId), free = G.specMode === 2 || !v;
      const who = free ? 'Free view' : (mode === 'mur' ? codeOf(G.specId) : plName(G.specId)) + (G.specMode === 1 ? ' · eyes' : '');
      const keys = IN.touch ? 'Next / Prev: change player · View: change view' : 'LMB / RMB: change player · Space: change view' + (free ? ' · WASD: fly' : '');
      sh = mode === 'gw' ? `<small>${me.g?.fired ? 'Fired' : 'Ghost'}</small><b>${me.t ? 'Haunting' : 'Joining next round'}</b><span>${IN.touch ? 'Drag to fly · Up to rise' : 'WASD: fly · Space: up · C: down · Shift: faster'}</span>` : `<small>Spectating</small><b>${esc(who)}</b><span>${keys}</span>`;
    }
    if (spe.innerHTML !== sh) spe.innerHTML = sh;
    spe.classList.toggle('hide', !sh);
    // hint near the crosshair
    let hint = '';
    if (me && me.al === 1 && inPlay()) {
      if (mode==='dodge' && pieNear()) hint = IN.touch ? 'Tap Take pie' : 'E · Take a pie';
      if (mode === 'ph' && me.t === 'p') { const p = aimProp(); if (p && p.type !== m.m) hint = 'Become ' + (LM.PROPS[p.type] || {}).n; }
      if (mode === 'slash' && me.t === 's' && me.task?.[0]!=='repair') { const u = survivorUse(); if (u) hint = u[0]==='vault' ? (IN.touch?'Tap Vault':'Space · vault') : u[0]==='drop' ? (IN.touch?'Tap Drop':'Space · drop pallet') : me.task?.[0]===u[0] && me.task[1]===u[1] ? ({repair:'Repairing',gate:'Opening exit'}[u[0]]||'Rescuing')+' · Stay close' : (IN.touch?'Tap ':'E · ')+(u[0]==='gate'?'open exit':u[0]); }
      if (mode === 'slash' && me.t === 'k' && !m.vault && s.ph === 'play' && me.task?.[0]!=='break') { const o = obstacleHere(); if (o) hint = (IN.touch?'Tap ':'Space · ')+(o[0]==='break'?'break pallet':'climb through'); }
      if (mode === 'gw') hint = gwc.hint();
      if (mode === 'move') hint = LM.move.hint(s, me, m, pid, IN.touch);
      if (mode === 'brawl' && s.ph === 'play') hint = LM.brawl.hint(pid, IN.touch);
      if (mode === 'trash') hint = LM.jenga.hint(me, pid, s);
      if (mode === 'hood') hint = LM.hood.hint(me, pid, s);
      if (mode === 'bomb') hint = LM.bomb.hint(s, pid, IN.touch);
      if (mode === 'missile') hint = LM.missile.hint(s, pid, IN.touch);
      if (mode==='snow' && s.ph==='play') {
        const z=LM.snow.zone(s,remLeft());
        if (LM.snow.outside(z,m.x,m.z)) hint=z.r>.3?'You are in the storm':'No safe zone left. Outlast them!';
        else if (snowLift(m,s)>=0) hint=IN.touch?'Tap Lift to go up':'Press E to go up';
        else if (G.slot && !LM.snow.drinks()) hint=(IN.touch?'Tap Drink':'LMB to drink')+' · 3 seconds';
        else if (me.ball<LM.snow.S.max && !G.charge && !LM.snow.digging() && !(me.rag>0)) {
          const pile=LM.snow.near(s,m);
          if (pile) hint=(IN.touch?'Tap Scoop':'Press E')+' to pack snow · '+Math.floor(pile[4])+' left';
        }
      }
      if (mode === 'dr' && me.t === 'd' && s.ph === 'play') { if (nearTrap() >= 0) hint = IN.touch ? 'Tap Trap' : 'Press E to set off the trap'; }
      if (mode === 'mur' && me.t === 'm' && s.ph === 'play') {
        const bv = nearBody();
        if (!s.kf) hint = me.hidden ? (IN.touch?'Tap Draw for knife':'R · Draw knife') : (IN.touch?'Tap Hide to conceal knife':'R · Hide knife');
        if (bv) hint = (IN.touch ? 'Disguise as ' : 'E: disguise as ') + codeOf(bv);
        else if (s.kf) { const kf = s.kf; if (Array.isArray(kf) && kf[0] === 2 && Math.hypot(kf[1] - m.x, kf[3] - m.z) < 6) hint = 'Walk over your knife'; }
      }
    }
    if(mode==='hood'&&me?.al!==1&&s.ph==='play'&&!G.specId)hint=LM.hood.hint(me,pid,s);
    const special=$('#tb-trick');
    special.classList.add('hide');
    if(me?.al===1&&s.ph==='play'){
      const action=mode==='mur'?(me.t==='m'?'Cut power':'Examine body'):mode==='gw'?'Talk to a local':mode==='ph'?(me.t==='p'?'Leave decoy':'Scan for decoys'):mode==='slash'?(me.t==='s'?'Bandage / locate hatch':'Locate hatch'):'';
      if(action&&IN.touch){
        special.classList.remove('hide');
        special.textContent=s.rem>me.trick?.until?Math.ceil(s.rem-me.trick.until)+'s':action.split(' / ')[0];
      }
      if(action&&!IN.touch&&!hint)hint='V | '+action+(s.rem>me.trick?.until?' | '+Math.ceil(s.rem-me.trick.until)+'s':'');
    }
    if(!IN.touch && hint && mode!=='bomb')hint=bindings.hint(mode,hint);
    const he = $('#hint'); he.textContent = hint; he.classList.toggle('hide', !hint);
    he.classList.toggle('carry-hint',mode==='move' || mode==='hood');
    he.classList.toggle('arena-hint',mode==='bomb');
    $('#cross').classList.toggle('hide', !(me && !me.blow && me.al === 1 && (mode === 'ph' || mode==='dr' || mode==='dodge' || mode==='snow' || mode==='move' || (mode === 'trash' && me.t === 'boss') || (mode === 'hood' && LM.hood.aiming(s, pid)) || me.t === 'k' || mode === 'mur' || (mode === 'gw' && m.aim))));
    // blind
    const blind = s.ph === 'pre' && me && ((mode === 'ph' && me.t === 'h') || (mode === 'slash' && me.t === 'k'));
    $('#blind').classList.toggle('hide', !blind);
    if (blind) { $('#blindt').textContent = fmt(remLeft()); $('#blinds').textContent = mode === 'ph' ? 'The props are hiding. You are blindfolded.' : 'The survivors are spreading out. Wait in the dark.'; }
    const cover = gwc.blind();
    if (cover) { $('#blind').classList.remove('hide'); $('#blindt').textContent = Math.ceil(cover.t); $('#blinds').textContent = cover.text; }
    gwc.renderPanel();
    $('#rot').classList.toggle('hide', !(IN.touch && innerHeight > innerWidth));
    finMenu(!!(mode === 'dr' && s.ph === 'play' && s.fn && s.fn.st === 'choose' && s.fn.w === pid && me && me.al === 1));
    touchButtons();
    if (G.board) renderBoard();
  }
  // Deathrun: the finale menu for the first runner into the end room (keys 1-4, or click / tap)
  function finMenu(show) {
    let el = document.getElementById('fin');
    if (!show) { if (el) el.remove(); G.finOn = false; return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'fin';
      el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-10%);z-index:8;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:min(620px,94vw);pointer-events:auto';
      const opts = [['Freerun', 'Survive 20 s'], ['Knife', 'Duel Death'], ['Pistol', '1 shot, 3 s reload'], ['Brawl', 'Fists, 3 hits']];
      el.innerHTML = opts.map((o, i) => `<button class="btn${i ? ' alt' : ''}" data-fc="${i}" style="display:flex;flex-direction:column;align-items:center;padding:10px 6px;gap:2px"><b style="font-size:18px">${IN.touch ? '' : (i + 1) + ' · '}${o[0]}</b><small style="font-size:12px;opacity:.85">${o[1]}</small></button>`).join('');
      const pickIt = (e) => { const b = e.target.closest('[data-fc]'); if (!b) return; e.preventDefault(); e.stopPropagation(); pushAct(['fc', +b.dataset.fc]); SND.play('ui_confirm', .8); el.style.opacity = '.5'; };
      el.addEventListener('click', pickIt); el.addEventListener('touchstart', pickIt, { passive: false });
      document.body.appendChild(el);
    }
    // let go of the mouse once, so the buttons can be clicked (1-4 work either way)
    if (!G.finOn) { G.finOn = true; if (document.pointerLockElement) document.exitPointerLock(); }
  }
  function touchButtons() {
    if (!IN.touch) return;
    const s = G.st, me = meP(), mode = s && s.mode;
    const A = $('#tb-a'), B = $('#tb-b'), C = $('#tb-c'), J = $('#tb-j');
    let a = '', b = '', c = '';
    const alive = me && me.al === 1;
    if (mode === 'trash') { if (!alive) { if (s.ph === 'play') { a = 'Watch'; b = G.specId ? 'Island' : ''; } } else if (me.t === 'boss' && s.ph !== 'end') { a = 'Hold to fire'; b = 'Next prop'; } }
    else if (mode === 'hood') [a, b] = LM.hood.buttons(pid, s, alive);
    else if (!alive) { if (mode !== 'gw' && mode !== 'bomb') { a = 'Next'; b = 'Prev'; } }
    else if (mode === 'brawl') { a = 'Both arms'; b = 'Head'; c = 'Kick'; }
    else if (mode==='move') [a, b, c] = LM.move.buttons(s, me, G.me, pid);
    else if (mode==='dodge' && s.ph==='play') { a='Throw'; c='Take pie'; } // both stay put, so a double tap on one never lands on the other
    else if (mode==='snow' && s.ph==='play') { a=G.slot?(LM.snow.drinks()?'':'Drink'):me.ball?(G.charge>0?'Release':'Hold Throw'):''; b=G.charge>0?'Cancel':G.slot?'Put away':me.cola?'Cola':me.potion?'Potion':''; c=snowLift(G.me,s)>=0?'Lift':'Scoop'; }
    else if (mode === 'ph') { if (me.t === 'h') { a = 'Shoot'; b = 'Switch'; c = 'Reload'; } else { a = 'Disguise'; b = G.tauntMenu ? 'Close' : 'Taunt'; c = G.me.rlock ? 'Unlock' : 'Lock'; } }
    else if (mode === 'bomb') { a = 'Punch'; b = 'Bomb'; c = 'Grab'; }
    else if (mode === 'missile') [a, b, c] = LM.missile.buttons(s, pid);
    else if (mode === 'mur') { if (me.t === 'm') { a = me.hidden?'Draw':'Stab'; b = s.kf || me.hidden ? '' : 'Throw knife'; c = nearBody() ? 'Disguise' : s.kf || me.hidden?'':'Hide'; } else if (me.gn) a = 'Shoot'; }
    else if (mode === 'dr') {
      const fn = s.fn && s.fn.st === 'duel' && (s.fn.w === pid || s.fn.d === pid) ? s.fn : null;
      if (fn) { a = fn.m === 'pistol' ? 'Shoot' : fn.m === 'knife' ? 'Stab' : 'Punch'; }
      else if (me.t === 'd') a = 'Trap';
    }
    else if (mode === 'gw') [a, b, c] = gwc.buttons();
    else if (mode === 'slash') { if (me.t === 'k') { a = 'Strike'; b = me.power; } else { c = me.down?'':me.power; a = me.down?'':me.task?.[0]==='repair'?'Sync':({rescue:'Rescue',vault:'Vault',drop:'Drop',gate:'Open'})[survivorUse()?.[0]]||'Repair'; b = 'Light'; } }
    const throwing = mode === 'snow' && !!a && alive;
    A.classList.toggle('bomb-throw', throwing);
    A.classList.toggle('charging', throwing && G.charge > 0);
    if (throwing) A.style.setProperty('--power', Math.round((G.charge || 0) * 100) + '%');
    B.classList.toggle('knife-throw', b === 'Throw knife');
    const pies = c === 'Take pie';
    A.classList.toggle('unavailable', pies && !pieHeld());
    C.classList.toggle('unavailable', pies && !pieNear());
    C.classList.toggle('take-pie', pies);
    A.textContent = a || '·'; A.classList.toggle('hide', !a);
    B.textContent = b; B.classList.toggle('hide', !b);
    C.textContent = c; C.classList.toggle('hide', !c);
    const jumpAt = alive && mode === 'slash' && s.ph === 'play' && !me.down ? obstacleHere() : null;
    J.textContent = jumpAt ? {vault:'Vault',drop:'Drop',break:'Break'}[jumpAt[0]] : alive ? 'Jump' : mode === 'gw' ? 'Up' : 'View';
    J.classList.toggle('hide', !alive && (mode === 'brawl' || mode === 'bomb') || !alive && !(me && inPlay() && !(G.dcam && Date.now() - G.dcam.t0 < DCAM_MS)));
    if (mode === 'missile') { const j = alive ? LM.missile.buttons(s, pid)[3] : ''; J.textContent = j; J.classList.toggle('hide', !j); }
    const duck = $('#tb-duck');
    // Brawl uses the crouch and sprint buttons for the left and right arm
    const extra = mode === 'missile' && alive ? LM.missile.extra(s, pid) : ['', ''];
    const arms = !!alive && mode === 'brawl', sprint = $('#tb-s');
    duck.textContent = arms ? 'Left arm' : 'Crouch'; if (sprint) sprint.textContent = arms ? 'Right arm' : 'Sprint';
    for (const b of [A, duck, sprint]) if (b) b.classList.toggle('arm', arms);
    const hideDuck = !alive || (mode === 'ph' && me.t === 'p') || mode === 'bomb' || mode === 'missile' && !extra[0] || mode === 'hood' || !!G.me.sit;
    if (mode === 'missile') { duck.textContent = extra[0]; if (sprint) sprint.textContent = extra[1]; }
    duck.classList.toggle('hide', hideDuck);
    if (hideDuck) { IN.crouch = false; duck.classList.remove('on'); }
    const S = $('#tb-s'); if (S) S.classList.toggle('hide', !alive || (mode === 'slash' && me.t === 'k') || mode === 'missile' && !extra[1]);
  }
  const points = v => Math.round((+v || 0) * 10) / 10; // Snowball Fight gives half points
  function renderBoard() {
    const s = G.st, el = $('#board');
    const show = s && G.screen === 'room' && inPlay() && G.board;
    el.classList.toggle('hide', !show);
    if (!show) return;
    const role = s.mode==='snow' || s.mode === 'brawl'?{f:'','':'Watching'}:s.mode==='dodge'?{red:'Red',blue:'Blue'}:s.mode==='move'?{red:'Red',blue:'Blue','':'Watching'}:s.mode==='shuf'?{s:'At the table','':'Watching'}:s.mode === 'bomb' ? { red: 'Red', blue: 'Blue', us: '', f: '', '': 'Watching' } : s.mode === 'trash' ? { boss: 'Attacker', v: 'Survivor', '': 'Watching' } : s.mode === 'hood' ? { v: 'Neighbour', '': 'Watching' } : s.mode === 'gw' ? { h: 'Hider', s: 'Hunter', '': 'Ghost' } : s.mode === 'dr' ? { r: 'Runner', d: 'Death', '': 'Watching' } : { h: 'Hunter', p: 'Prop', b: '', k: 'Slasher', s: 'Survivor', '': 'Watching' };
    const roleOf = (r) => s.mode === 'slash' && H.slashCast[r.t]?.[r.who] ? role[r.t] + ' · ' + H.slashCast[r.t][r.who].name : s.mode !== 'mur' ? (role[r.t || ''] || '') : (r.cn !== undefined ? CODE_NAMES[(r.cn | 0) % CODE_NAMES.length] : '') + ((r.t === 'm' && (r.id === pid || s.ph === 'end' || (meP() && meP().t === 'm'))) ? ' (murderer)' : '');
    const rows = Object.keys(s.pl || {}).map(id => {
      const row = { id, ...s.pl[id] };
      if (s.mode === 'mur' && s.ph !== 'end') {
        row.cn=undefined; row.cl=0; row.al=1;
        row.sc = null; // live score changes would identify the shooter
      }
      return row;
    }).sort((a, b) => (b.sc || 0) - (a.sc || 0));
    el.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><h2 class="logo" style="font-size:26px">Scores</h2><button class="btn alt" data-a="board">Close</button></div>
      ${scoreTable(rows, s.mode, roleOf)}</div>`;
  }
  function finalScores({ mode, rows, awards }, expanded) {
    const top = rows.length ? points(rows[0].sc) : 0, champs = rows.filter(r => points(r.sc) === top).map(r => r.id === pid ? 'You' : clean(r.nm) || 'Player');
    const champ = rows.length ? `<p style="margin:6px 0 0;font-weight:800">${champs.length > 2 ? 'A tie at the top' : esc(champs.join(' and ')) + (champs.length > 1 || champs[0] === 'You' ? ' win' : ' wins')} with ${top} ${top === 1 ? 'point' : 'points'}</p>` : '';
    let show='';
    if(mode==='bomb'&&rows.length){
      const name=p=>esc(p.id===pid?'You':clean(p.nm)||'Player');
      const podium=rows.slice(0,3).map((p,i)=>`<div style="--place:${i}"><b>${1+rows.findIndex(r=>r.sc===p.sc)}</b> ${name(p)}<strong>${points(p.sc)} pts</strong></div>`).join('');
      const labels={mvp:'MVP',flight:'Human Cannonball',drop:'Butterfingers',survive:'Unbreakable',own:'Friendly Fireworks',hero:'Last Second Hero',hit:'Heavy Hitter',toss:'Longest Throw'};
      const badges=Object.entries(awards||{}).map(([k,[id,value]])=>{
        const p=rows.find(r=>r.id===id);
        return p&&labels[k]?`<span><b>${labels[k]}</b> · ${name(p)}${k==='hero'||k==='mvp'?'':' · '+points(value)}</span>`:'';
      }).join('');
      show=`<div class="bb-podium">${podium}</div><div class="bb-awards">${badges}</div>`;
    }
    return `<div class="card">${champ}${show}
      <details id="last-scores" ${expanded ? 'open' : ''}>
        <summary>Final scores · ${esc(H.MODES[mode]?.name || 'Last game')}</summary>
        ${scoreTable(rows, mode)}
      </details></div>`;
  }
  function scoreTable(rows, mode, roleOf) {
    return `<table style="margin-top:10px"><thead><tr><th>Player</th><th>${!roleOf ? '' : mode === 'bomb' ? 'Team' : 'Role'}</th><th style="text-align:right">Score</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="${r.al === 1 || !roleOf ? '' : 'dead'}"><td><span class="dot" style="display:inline-block;vertical-align:-3px;background:${hex(COLORS[r.cl | 0] || 0xffffff)}"></span> ${esc(clean(r.nm) || 'Player')}${r.id === pid ? ' (you)' : ''}</td><td>${roleOf ? esc(roleOf(r)) : ''}</td><td class="n">${r.sc === null ? '—' : points(r.sc)}</td></tr>`).join('')}
      </tbody></table>`;
  }
  let voteUntil=0, voteNotice='', noticeTimeout;
  function moderationNotice(m) {
    if (m.removed && m.removed===G.code && !G.solo) leave();
    if ('vote' in m || m.removed || m.text==='Vote closed.' || m.text.endsWith('was voted out.')) {
      voteUntil=m.vote ? Date.now()+m.end : 0;
      voteNotice=m.text;
    }
    let el=$('#modNotice');
    if (!el) {
      el=document.createElement('div'); el.id='modNotice';
      el.setAttribute('role','status');
      el.style.cssText='position:fixed;top:18%;left:50%;transform:translateX(-50%);background:#182333;color:#fff;padding:10px 16px;z-index:110;pointer-events:none;text-align:center';
      document.body.appendChild(el);
    }
    el.textContent=m.text+(m.vote?' Open the menu to vote.':'');
    el.hidden=false; clearTimeout(noticeTimeout);
    noticeTimeout=setTimeout(()=>{el.hidden=true;},5000);
    if(G.menu) renderMenu();
  }
  function moderationMenu() {
    if(G.solo || !G.net?.moderation) return '';
    const options=G.net.peers().filter(q=>!q.isMe && q.presence.gc===G.code)
      .map(q=>`<option value="${esc(q.peer)}">${esc(clean(q.presence.nm))} · ${esc(q.peer.slice(-3))}</option>`).join('');
    return (Date.now()<voteUntil ? `<button class="btn" data-a="voteYes">${esc(voteNotice)} Vote yes</button>` : '') +
      `<details class="how"><summary>Vote to remove a player</summary>${G.net.verified ?
        `<select id="voteTarget" aria-label="Player">${options}</select> <button class="btn alt" data-a="voteStart">Start vote</button>` :
        '<p>Only verified players can start a vote. Enter your server-issued code.</p><input type="password" autocomplete="off" id="verifyCode" aria-label="Verification code"> <button class="btn alt" data-a="verifyPlayer">Verify</button>'}</details>`;
  }
  function renderMenu() {
    const el = $('#menu');
    el.classList.toggle('hide', !G.menu);
    if (!G.menu) return;
    el.innerHTML = `<div class="card"><h2 class="logo" style="font-size:26px">Menu</h2>
      <div style="display:grid;gap:10px;margin-top:12px">
      ${MODE_INFO[G.st?.mode] ? `<details class="how"><summary>How to play · ${esc(H.MODES[G.st.mode].name)}</summary><ul>${MODE_INFO[G.st.mode].how.map(h=>'<li>'+h+'</li>').join('')}</ul></details>` : ''}
      <label class="field">${IN.touch ? 'Swipe speed' : 'Look speed'} <select data-a="sens">${[[.5, 'Slow'], [.75, 'Steady'], [1, 'Normal'], [1.4, 'Fast'], [2, 'Very fast']].map(([v, l]) => `<option value="${v}" ${G.sens === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${IN.touch ? '<label class="field">Joystick sprint<select data-a="autoRun"><option value="1" '+(G.autoRun?'selected':'')+'>Push past ring</option><option value="0" '+(!G.autoRun?'selected':'')+'>Button only</option></select></label>' : ''}
      ${G.st?.mode === 'missile' ? LM.Missile.Pilot.html(IN.touch) : ''}
      <label class="field">Graphics <select data-a="gfx"><option value="high" ${E.high ? 'selected' : ''}>Best (shadows)</option><option value="low" ${E.high ? '' : 'selected'}>Faster</option></select></label>
      <div class="field" style="color:var(--acc)">Sound</div>
      ${[['master', 'Master'], ['sfx', 'Effects'], ['music','Arena music'], ['taunts', 'Voice and taunts'], ['ambience', 'Ambience'], ['ui', 'Interface']].map(([k, l]) => `<label class="field">${l} <input type="range" min="0" max="1" step="0.05" value="${LM.sfx.getVol(k)}" data-vol="${k}" aria-label="${l} volume" style="width:100%;accent-color:var(--acc);min-height:28px"></label>`).join('')}
      <button class="btn alt" data-a="mute">${LM.sfx.isMuted() ? 'Turn sound on' : 'Turn sound off'}</button>
      ${IN.touch ? '<button class="btn alt" data-a="full">Full screen</button>' : ''}
      ${G.host || G.authority===pid ? '<button class="btn alt" data-a="tolobby">End the game, back to the room</button>' : ''}
      ${moderationMenu()}
      <button class="btn alt" data-a="leave">Leave the room</button>
      <button class="btn" data-a="menu">Back to the game</button></div></div>`;
  }

  // ---------- buttons ----------
  function enterRoom(code, host, mode, solo) {
    if (!solo && reconnecting()) return;
    LM.sfx.init();
    G.authority=null;
    G.code = code; G.solo = !!solo; G.screen = 'room'; G.host = false; G.hs = null; G.st = null; G.stRaw = null; G.hostPid = '';
    G.jAt = Date.now(); G.joinedAt = Date.now(); G.lastHostSeen = Date.now(); G.evSeen = -1; G.myRd = -1; G.fxSeen = {}; G.feed = []; G.wantMode = mode;
    lastPh = ''; lobbyKey = '';
    if (host) becomeHost(null);
    if (host && solo) { for (let i = 0; i < 4; i++) H.addBot(G.hs); G.st = H.pub(G.hs); }
    showScreens();
    onState();
    renderLobby(true);
    publish(true);
    store.set('lm-room', { code, at: Date.now() });
  }
  function leave() {
    if(canvas.style)canvas.style.filter='';
    for(const o of copies.values())E.scene.remove(o);
    copies.clear();
    G.authority=null;
    voteUntil=0;
    G.chatLog = []; renderChat();
    G.screen = 'home'; G.code = ''; G.host = false; G.hs = null; G.st = null; G.solo = false; G.menu = false; G.board = false;
    clearViews(); LM.shuffle.frame({s:null}); LM.move.frame({s:null}); LM.brawl.close(); LM.bomb.close(); LM.jenga.close(); LM.jenga.dispose(); LM.hood.close(); LM.hood.dispose(); LM.missile.close(); G.machines = []; G.bi = G.ji = G.jv = null; lastMode = ''; lastPh = '';
    for (const m of fuseMeshes) m.visible = false;
    homeMap();
    LM.sfx.bombMode(false);
    LM.sfx.ambience(false);
    if (document.pointerLockElement) document.exitPointerLock();
    showScreens(); renderMenu(); renderBoard(); netStatus();
    publish(true);
    store.set('lm-room', null);
  }
  document.addEventListener('pointerdown', () => SND.init(), {once:true, capture:true});
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || b.tagName === 'SELECT') return;
    LM.sfx.init();
    const a = b.dataset.a;
    if (a==='verifyPlayer') {
      G.net.moderate('verify',$('#verifyCode').value.trim());
      $('#verifyCode').value='';
      return;
    }
    if (a==='voteStart') return G.net.moderate('start',$('#voteTarget').value);
    if (a==='voteYes') return G.net.moderate('yes');
    if (a === 'taunt') {
      pickTaunt(+b.dataset.i);
      if (!IN.touch && inPlay()) try { canvas.requestPointerLock()?.catch?.(() => { }); } catch (x) { }
    }
    else if (a === 'select') selectGame(b.dataset.m);
    else if (a === 'host') { if (!nameOk()) return; enterRoom(rid(4, 'ABCDEFGHJKMNPQRSTUVWXYZ'), true, b.dataset.m); }
    else if (a === 'solo') { if (!nameOk(true)) return; enterRoom('SOLO', true, b.dataset.m, true); }
    else if (a === 'join' || a === 'joinr') {
      if (!nameOk()) return;
      const c = (a === 'joinr' ? b.dataset.c : $('#joincode').value).toUpperCase().replace(/[^A-Z]/g, '');
      if (c.length !== 4) { $('#joincode').focus(); return; }
      enterRoom(c, false);
    }
    else if (a === 'leave') leave();
    else if (a === 'copy') { try { navigator.clipboard.writeText(G.code).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = G.code; }); } catch (x) { b.textContent = G.code; } }
    else if (a === 'mode' && G.host && G.hs.ph === 'lobby' && G.hs.mode !== b.dataset.m) { H.setMode(G.hs, b.dataset.m); netStep(); renderLobby(true); }
    else if(a==='hero' && G.st?.ph==='pre'){
      const choice=G.st.mode==='bomb'?Number(b.dataset.w):b.dataset.w;
      pushAct(['pickHero',G.st.rd,choice]);
      netStep(); renderHud(true);
    }
    else if (a === 'bot+' && G.host) { if (Object.keys(G.hs.pl).length < (G.hs.mode === 'trash' ? LM.Jenga.MAX : 12)) H.addBot(G.hs); netStep(); }
    else if (a === 'jvote') { jengaVote(b.dataset.m); if (G.screen === 'room' && G.st?.ph === 'lobby') { netStep(); renderLobby(true); } }
    else if (a === 'bot-' && G.host) { H.removeBot(G.hs); netStep(); }
    else if (a === 'start' && G.host && G.hs.ph === 'lobby') {
      if(!G.solo && G.net?.physics){
        netStep(true);
        G.net.physicsCommand('start');
      }else{H.start(G.hs,G.ros);netStep();}
    }
    else if(a==='tolobby' && G.authority===pid)G.net.physicsCommand('stop');
    else if (a === 'tolobby' && G.host) { H.toLobby(G.hs); G.menu = false; renderMenu(); netStep(); }
    else if (a === 'board') { G.board = !G.board; renderBoard(); }
    else if (a === 'chat') openChat();
    else if (a === 'menu') { G.menu = !G.menu; resetControls(); if (G.menu && document.pointerLockElement) document.exitPointerLock(); renderMenu(); }
    else if (a === 'mute') { LM.sfx.setMuted(!LM.sfx.isMuted()); renderMenu(); }
    else if (a === 'full') { try { const r = document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => toastNo('Full screen is not allowed here')); } catch (x) { toastNo('Full screen is not allowed here'); } }
  });
  // interface sounds: a tick on every button (a chime for joining, hosting and starting), a soft tick on hover
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button,.tab,[data-a]');
    if (!b || b.tagName === 'SELECT' || b.disabled) return;
    const a = b.dataset && b.dataset.a;
    SND.init();
    SND.play(a === 'host' || a === 'solo' || a === 'join' || a === 'joinr' || a === 'start' ? 'ui_confirm' : 'ui_tick', .8);
  }, true);
  let hoverEl = null, hoverAt = 0;
  document.addEventListener('mouseover', (e) => {
    if (IN.touch || !e.target.closest) return;
    const b = e.target.closest('.btn,.tab,.ib,.cut');
    if (b === hoverEl) return;
    hoverEl = b;
    const t = performance.now();
    if (!b || b.disabled || t - hoverAt < 70) return;
    hoverAt = t;
    SND.play('ui_hover', .7);
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t && t.dataset && t.dataset.vol) LM.sfx.setVol(t.dataset.vol, +t.value);
    if (t && t.dataset && t.dataset.mm && t.type === 'range') LM.Missile.Pilot.change(t.dataset.mm, t.value);
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.mm) { LM.Missile.Pilot.change(t.dataset.mm, t.value); if (t.dataset.mm === 'scheme') renderMenu(); }
    else if (t.dataset.map && G.host && G.hs) { H.setMap(G.hs, t.value); netStep(); renderLobby(true); }
    else if (t.dataset.cfg && G.host && G.hs) {
      const v = +t.value;
      G.hs.cfg[G.hs.mode][t.dataset.cfg] = v;
      netStep();
    } else if (t.dataset.vol) { LM.sfx.setVol(t.dataset.vol, +t.value); if (t.dataset.vol === 'taunts') SND.taunt(0, 'preview', null); else SND.play(t.dataset.vol === 'ambience' ? 'flashlight_flicker' : t.dataset.vol === 'ui' ? 'ui_tick' : 'pick', .8); }
    else if (t.dataset.a === 'autoRun') { G.autoRun = t.value==='1'; store.set('lm-autoRun',G.autoRun); IN.outer=false; }
    else if (t.dataset.a === 'sens') { G.sens = +t.value; store.set('lm-sens', G.sens); }
    else if (t.dataset.a === 'gfx') { E.setQuality(t.value === 'high'); }
  });
  $('#name').addEventListener('input', () => { G.name = clean($('#name').value); store.set('lm-name', G.name); hotSave(); });
  $('#joincode').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); document.querySelector('[data-a=join]').click(); } });
  function nameOk(solo) {
    G.name = clean($('#name').value);
    if (!G.name) { if (solo) { G.name = 'Player'; return true; } $('#name').focus(); $('#name').placeholder = 'Type a name first'; return false; }
    store.set('lm-name', G.name);
    return true;
  }
  function hotSave() { try { window.claude && window.claude.hot && window.claude.hot.snapshot(() => ({ name: G.name })); } catch (e) { } }

  // ---------- the listener: sounds are heard from the camera, with reverb picked for the map and for being under a roof ----------
  const camDir = new T.Vector3();
  function listen(dt) {
    const cam = E.camera, W = E.world();
    cam.getWorldDirection(camDir);
    SND.listener(cam.position.x, cam.position.y, cam.position.z, Math.atan2(-camDir.x, -camDir.z), Math.asin(Math.max(-1, Math.min(1, camDir.y))));
    // a taunt stays with its prop, and ends with it
    SND.followTaunts(id => {
      if (id === 'preview') return [0, 0, 0];
      if (G.screen !== 'room' || !inPlay() || G.st.pl?.[id]?.t !== 'p' || G.st.pl[id].al !== 1) return null;
      const c = id === pid ? G.me : views.get(id)?.cur;
      return c ? [c.x, c.y + 1.2, c.z] : null;
    });
    SND.machines(G.screen === 'room' && inPlay() && G.machines || []);
    if (G.tauntMenu && (!canTaunt() || G.menu || G.chatOpen)) showTaunts(false);
    wheelNote();
    G.roomT = (G.roomT || 0) - dt;
    if (W && G.roomT <= 0) {
      G.roomT = .4;
      const r = G.screen === 'room' && inPlay() ? roomFor(W, cam.position.x, cam.position.y, cam.position.z) : 'outdoor';
      if (G.screen === 'room') SND.ambience(inPlay() ? W.name : false, r);
      if (r !== G.room) { G.room = r; SND.room(r); }
    }
  }

  // ---------- main loop ----------
  let last = performance.now();
  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000);
    last = t;
    G.gt = (G.gt || 0) + dt; // game clock (frames are capped at 0.05 s), for tests
    try {
      if (E.world() && E.world().traps && E.world().traps.length) { const s = G.st; const on = s && s.mode === 'dr' && inPlay(); E.updateTraps(on ? trapAges() : {}, on ? s.tu || [] : []); }
      if (G.screen === 'room' && G.st) {
        updateLocal(dt);
        updateViews(dt);
        updateFuses();
        updateStain(dt);
        repairMeter();
        loops(dt);
        renderHud();
      }
      updateCamera(dt);
      slashPins();
      listen(dt);
      if (E.world() && E.world().fire) { const f = E.world().fire; f.light.intensity = 1.4 + Math.random() * .5; f.mesh.scale.y = .85 + Math.random() * .3; }
      E.updateGate(dt);
      E.ragdolls.update(dt);
      E.updateFx(dt);
      E.render();
    } catch (e) { console.error(e); }
    IN.edge = {}; IN.pick = undefined;
    requestAnimationFrame(frame);
  }

  // Keep night fog and narrow trap corridors out of aerial previews.
  function homeMap() {
    const pool = Object.keys(LM.MAPS).filter(n =>
      ![...LM.MAP_MODES.slash,...LM.MAP_MODES.dr,...LM.MAP_MODES.trash,...(LM.MAP_MODES.hood || []),...LM.MAP_MODES.brawl,...LM.MAP_MODES.bomb,...(LM.MAP_MODES.missile||[]), E.world()?.name].includes(n));
    E.loadMap(pool[Math.floor(Math.random()*pool.length)]);
  }

  function boot(data) {
    if (data && typeof data.name === 'string' && !G.name) G.name = clean(data.name);
    $('#name').value = G.name;
    homeMap();
    renderHome();
    requestAnimationFrame(frame);
    LM.net.connect().then((n) => {
      G.net = n;
      if(n?.kind==='server'){
        n.onModeration=moderationNotice;
        n.onPhysics=serverState;
        n.onPhysicsError=toast;
      }
      G.netKind = n ? n.kind : 'off';
      renderHome();
      if (n) {
        let offline = reconnecting();
        n.onPeers(({change}={}) => {
          // React to actions and authoritative snapshots between simulation ticks.
          if (change && !G.solo && !G.authority && G.screen==='room') {
            const q=n.peers().find(p=>p.peer===change.peer)?.presence;
            if (q?.gc===G.code) {
              if (G.host && G.st?.mode === 'brawl' && change.p?.bi) LM.brawl.heard(G.hs, q.pid, change.p.bi);
              if (G.host && G.st?.mode === 'bomb' && change.p?.bi) LM.bomb.heard(G.hs, q.pid, change.p.bi);
              if (G.host && G.st?.mode === 'missile' && change.p?.bi) LM.missile.heard(G.hs, q.pid, change.p.bi);
              if (G.host && G.st?.mode === 'trash' && change.p?.ji) LM.jenga.own(G.hs, q.pid, change.p.ji);
              if (G.host && G.st?.mode === 'hood' && change.p?.ji) LM.hood.own(G.hs, q.pid, change.p.ji);
              if (G.host && change.p?.a && !change.replace && (G.st?.mode==='dr' || G.st?.mode==='dodge' || G.st?.mode==='snow' || G.st?.mode==='move' || G.st?.mode==='shuf')) netStep(true);
              else if (!G.host && q.h && (change.hd || change.p?.h)) {
                G.ros=roster(); elect(G.ros); onState();
              }
            }
          }
          if (offline === reconnecting()) return;
          offline = reconnecting();
          if (!offline && !G.solo) G.lastHostSeen = Date.now();
          netStatus();
          renderRooms();
        });
        publish(true);
      }
    });
    hotSave();
  }
  window.claude && window.claude.hot && window.claude.hot.ready ? window.claude.hot.ready(boot) : boot((window.claude && window.claude.hot && window.claude.hot.data) || {});
  LM.G = G; LM.IN = IN; // for tests
})();
