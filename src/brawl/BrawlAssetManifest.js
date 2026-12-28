// Wobble Royale asset contract. The art and audio pipeline drops files at these paths and the game
// mounts them without any gameplay change. Until a file exists, graybox shapes and stand-in sounds
// from the existing LarpMod library are used. Paths are relative to the LarpMod folder (index.html).
// Types for this object are in BrawlAssetManifest.d.ts.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const B = LM.Brawl = LM.Brawl || {};

  const PARTS = ['pelvis', 'torso', 'head', 'arm_l_upper', 'arm_l_lower', 'arm_r_upper', 'arm_r_lower',
    'leg_l_upper', 'leg_l_lower', 'leg_r_upper', 'leg_r_lower'];

  // id, stand-in cue from src/audio.js, gain, audible range m, cooldown ms per source, bus
  const SFX = [
    ['brawl_punch_whoosh', 'swing', .55, 22, 60],
    ['brawl_hit_light', 'brawl_bop', .5, 30, 40],
    ['brawl_hit_heavy', 'brawl_wallop', .8, 40, 60],
    ['brawl_headbutt_crack', 'brawl_bonk', .7, 40, 120],
    ['brawl_body_thud', 'brawl_tumble', .6, 40, 90],
    ['brawl_grab_attach', 'brawl_clutch', .5, 20, 80],
    ['brawl_grab_release', 'swap', .45, 18, 80],
    ['brawl_ko_bell', 'brawl_bell', .45, 60, 400, 'ui'],
    ['brawl_ko_groan', 'die', .8, 35, 400],
    ['brawl_wakeup_pop', 'cork_pop', .5, 30, 300],
    ['brawl_footstep_squish', 'step_carpet', .55, 18, 90],
    ['brawl_cable_snap', 'brawl_cable', .85, 70, 150],
    ['brawl_grinder_loop', 'brawl_bite', .75, 45, 900],
    ['brawl_elim_splash_or_fall', 'brawl_drop', .6, 80, 300],
    ['brawl_round_gong', 'round_start', 1, 80, 1000, 'ui'],
    ['brawl_victory_horn', 'win', 1, 80, 1000, 'ui'],
  ];

  B.ASSETS = {
    version: 1,
    // Character: one file for every fighter. Either rigid parts (child nodes named exactly like
    // the body parts) or a skinned mesh whose bones carry those names. Both are supported.
    fighter: 'assets/brawl/fighter.glb',
    parts: PARTS,
    primaryMaterial: 'mat_body_primary',   // recoloured to each player's costume colour
    hatSocket: 'socket_hat',               // empty node on the head where hats attach
    hat: id => 'assets/brawl/hats/' + id + '.glb',
    // Arenas: static visuals plus hazard nodes that follow their physics bodies by exact name.
    arenaIds: ['arena_gondola', 'arena_grinder', 'arena_ring', 'arena_kiln', 'arena_observatory'],
    arena: id => 'assets/brawl/arenas/' + id + '.glb',
    hazards: ['hazard_gondola_l', 'hazard_gondola_r', 'hazard_grinder_l', 'hazard_grinder_r', 'hazard_conveyor', 'hazard_crate'],
    // Audio: sfx/brawl/{id}.ogg, or .wav if there's no .ogg. Each plays with ±10% pitch,
    // volume scaled by impact strength, and a 3D position.
    sfxDir: 'sfx/brawl/',
    sfxExt: ['.ogg', '.wav'],
    sfx: SFX.map(([id, fallback, gain, range, cooldown, bus]) => ({ id, fallback, gain, range, cooldown, bus: bus || 'sfx' })),
    // How often the dev sandbox checks for new files, in ms. The game itself checks once on load.
    pollMs: 3000,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = B.ASSETS;
})(typeof window !== 'undefined' ? window : globalThis);
