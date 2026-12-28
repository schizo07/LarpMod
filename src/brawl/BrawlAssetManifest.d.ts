// Types for src/brawl/BrawlAssetManifest.js (LM.Brawl.ASSETS). LarpMod has no build step, so the
// manifest itself is plain JavaScript; this file documents the contract for the asset pipeline.

/** The 11 rigid bodies of a fighter. Node or bone names in fighter.glb must match exactly. */
export type BrawlPartName =
  | 'pelvis' | 'torso' | 'head'
  | 'arm_l_upper' | 'arm_l_lower' | 'arm_r_upper' | 'arm_r_lower'
  | 'leg_l_upper' | 'leg_l_lower' | 'leg_r_upper' | 'leg_r_lower';

export type BrawlArenaId = 'arena_gondola' | 'arena_grinder' | 'arena_ring' | 'arena_kiln' | 'arena_observatory';

/** Hazard node names in an arena .glb. Each follows the physics body of the same name. */
export type BrawlHazardNode =
  | 'hazard_gondola_l' | 'hazard_gondola_r'
  | 'hazard_grinder_l' | 'hazard_grinder_r'
  | 'hazard_conveyor' | 'hazard_crate';

/** Sound event ids. Files go in sfx/brawl/{id}.ogg (or .wav). */
export type BrawlSfxId =
  | 'brawl_punch_whoosh' | 'brawl_hit_light' | 'brawl_hit_heavy' | 'brawl_headbutt_crack'
  | 'brawl_body_thud' | 'brawl_grab_attach' | 'brawl_grab_release'
  | 'brawl_ko_bell' | 'brawl_ko_groan' | 'brawl_wakeup_pop'
  | 'brawl_footstep_squish' | 'brawl_cable_snap' | 'brawl_grinder_loop'
  | 'brawl_elim_splash_or_fall' | 'brawl_round_gong' | 'brawl_victory_horn';

export interface BrawlSfxEntry {
  id: BrawlSfxId;
  /** Existing LarpMod cue played until the file exists. */
  fallback: string;
  gain: number;
  /** Audible range in metres. */
  range: number;
  /** Minimum gap between plays from one source, in milliseconds. */
  cooldown: number;
  bus: 'sfx' | 'ui';
}

export interface BrawlAssetManifest {
  version: number;
  /** 'assets/brawl/fighter.glb'. Rigid segmented parts or a skinned mesh with matching bone names. */
  fighter: string;
  parts: BrawlPartName[];
  /** Material recoloured to the player's costume colour: 'mat_body_primary'. */
  primaryMaterial: string;
  /** Node on the head where a hat attaches: 'socket_hat'. */
  hatSocket: string;
  /** 'assets/brawl/hats/{id}.glb' */
  hat(id: string): string;
  arenaIds: BrawlArenaId[];
  /** 'assets/brawl/arenas/{arena_id}.glb' */
  arena(id: BrawlArenaId | string): string;
  hazards: BrawlHazardNode[];
  /** 'sfx/brawl/' */
  sfxDir: string;
  /** Extensions tried in order: ['.ogg', '.wav'] */
  sfxExt: string[];
  sfx: BrawlSfxEntry[];
  /** How often the dev sandbox checks for new files, in ms. */
  pollMs: number;
}

declare global {
  interface Window { LM: { Brawl: { ASSETS: BrawlAssetManifest } } }
}
