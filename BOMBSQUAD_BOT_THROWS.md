# Bomb Brawl: bots aim their throws

A follow-up to the BombSquad physics port; see `BOMBSQUAD_PHYSICS.md` for units, conversions and the MIT notice for code adapted from Ballistica.

With BombSquad's throw, bots that just pointed the stick at the nearest foe mostly missed: the bomb rolls a long way
and the foe runs. Now `Brain` (`src/bomb/bots.js`) throws like a good BombSquad player:

- **It plays the throw out first.** `fly()` copies the bot and its bomb into a throwaway `X.Sim` on the same arena,
  takes one step with the bomb button down (so `Sim.release` does the real throw: stick power, pick-up cut-back, the
  thrower's own speed), then steps the bomb alone until it goes off: fuse, impact, sticky, a mine coming to rest, or
  falling off the world. No physics changed.
- **It aims.** `aim()` tries four stick lengths, each pointed so the bomb's flat speed (the thrower's sideways drift
  cancelled) heads at where the foe will be, leading a runner by 55-100% of its speed. It then fine-tunes the best:
  leads by that throw's own time, turns by the sideways error, and tries a little more and less. A throw scores
  worse the farther it goes off from them, the longer a runner has to turn, the longer they can see it coming
  (bots start running from a bomb within 3 m), and the nearer it goes off to the thrower or a friend. A knocked-down,
  frozen or carried foe can't run. `pick()` aims at the three nearest foes and keeps the best.
- **It cooks.** A normal, ice or sticky bomb is thrown once a throw scores well enough, which gets easier as the
  fuse burns from 1.4 s down; at the last moment (0.55 s plus one think) it goes anyway, and if nothing is worth it
  then, it goes wherever it hurts the thrower least. So most bombs go off as they arrive, often in the air.
- **It keeps room.** Holding a lit bomb, a bot backs off from a foe closer than 3 m and closes in from beyond
  4.5 m, and after a throw it backs away from where the bomb will go off. Both use the ledge-safe `steer()`.
- A little error stays: about ±3° and ±5% stick on every throw, plus the random lead, so bots are beatable.

Measured in four 6-bot deathmatches (`dm`, `ffa`, seed 21) on bbyard, bbisles, bbtable and bbcross, counting a blast
as wasted when no other living fighter is within 2.5 m of it at the moment it goes off:

| | throws | blasts | wasted blasts | blast kills |
|---|---|---|---|---|
| before | 198 | 139 | 123 (88%) | 2 |
| after | 105 | 127 | 80 (63%) | 18 |

Over seeds 21-26 (24 matches) wasted blasts fell from 86.5% to about 64% and blast kills rose from 17 to 106. Fewer
bombs are thrown because matches end sooner and fewer bombs roll off the world. Most of the rest are dodged: bots
run from a bomb they see coming. A bot hit while holding a cooked bomb now often drops it and dies by it, as in
BombSquad. `tests/bomb.js` checks that a bot's normal bomb thrown at a standing target 3, 5 and 7 m away (and an
impact bomb at 5 m) goes off within 1.3 m of them, hurts them and spares the thrower. Aiming makes the bot matches
in `tests/bomb.js` about a third slower.
