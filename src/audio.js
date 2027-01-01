// Edited CTX samples, supplied taunts and arena sounds. See SOUND_CREDITS.md for sources.
(function () {
  'use strict';
  const LM = window.LM = window.LM || {};
  // index.html loads this file as audio.js?bank=<hash of every clip>. Clips are requested with the same
  // query, so a browser holding older copies downloads the new ones. node tools/local-audio.js updates it.
  const VERSION = (/\?.+/.exec(document.currentScript?.src || '') || [''])[0];
  // File and label. The position in this list is the number sent between players.
  const TAUNTS = [
    ['bird', 'Bird scream'], ['lutador', 'E lutador'], ['ayyy', 'Ayyy scream'], ['bark', 'Bark'],
    ['rizz', 'Blush rizz'], ['explosion', 'Explosion'], ['cat', 'Cat laugh'], ['chicken', 'Chicken scream'],
    ['pollo1', 'Don Pollo 1'], ['pollo2', 'Don Pollo 2'], ['pipe', 'Metal pipe'], ['kaiden', 'Kaiden scream'],
    ['omg', 'Oh my god'], ['snore', 'Snore mimimi'], ['vine', 'Vine boom'],
    ['fukumanige', 'Fukumanige'], ['neck', 'Neck hurt'], ['stfu', 'Speed STFU'],
    ['oof', 'Oof'], ['speed', 'Please Speed'],
  ];
  const TAUNT_NAMES = TAUNTS.map(t => t[1]);

  // Cue, pack, filenames, gain, pitch variation, 3D, range, cooldown, bus.
  function clip(pack, file) {
    return 'audio/' + pack + '/' + file + '.ogg';
  }
  const ROWS = [
    ['dg_ball', 'arena', 'dg_ball1 dg_ball2 dg_ball3', 0.5, 0.07, 1, 36, 40, 'sfx'],
    ['dg_throw', 'arena', 'dg_throw', 0.5, 0.06, 1, 30, 60, 'sfx'],
    ['dg_hit', 'arena', 'dg_hit', 0.62, 0.05, 1, 60, 60, 'sfx'],
    ['dg_catch', 'arena', 'dg_catch', 0.6, 0.04, 1, 50, 60, 'sfx'],
    ['dg_block', 'arena', 'dg_block', 0.55, 0.05, 1, 50, 60, 'sfx'],
    ['dg_whistle', 'arena', 'dg_whistle', 0.5, 0, 0, 40, 300, 'sfx'],
    ['dg_cheer', 'arena', 'dg_cheer', 0.5, 0.03, 0, 40, 300, 'sfx'],
    ['dg_line', 'arena', 'dg_line', 0.55, 0, 0, 40, 500, 'sfx'],
    ['dg_back', 'arena', 'dg_back', 0.5, 0, 0, 40, 200, 'sfx'],
    ['md_lift', 'arena', 'md_lift', 0.5, .035, 0, 40, 90, 'sfx'],
    ['md_set', 'arena', 'md_set', 0.54, .035, 0, 40, 95, 'sfx'],
    ['md_break', 'arena', 'md_break', 0.53, .035, 1, 33, 90, 'sfx'],
    ['md_till', 'arena', 'md_till', 0.42, .035, 0, 40, 320, 'sfx'],
    ['sh_deal', 'arena', 'sh_deal', 0.55, .035, 0, 40, 190, 'sfx'],
    ['sh_note', 'arena', 'sh_note', 0.5, 0, 0, 40, 40, 'sfx'],
    ['sh_turn', 'arena', 'sh_turn', 0.56, .035, 0, 40, 110, 'sfx'],
    ['sh_play', 'arena', 'sh_play', 0.52, .035, 0, 40, 60, 'sfx'],
    ['sh_chips', 'arena', 'sh_chips', 0.46, .035, 0, 40, 160, 'sfx'],
    ['wn_split', 'arena', 'wn_split', 0.39, .035, 1, 38, 125, 'sfx'],
    ['wn_fall', 'arena', 'wn_fall', 0.44, .035, 1, 46, 300, 'sfx'],
    ['wn_crane', 'arena', 'wn_crane', 0.54, .035, 1, 55, 100, 'sfx'],
    ['wn_notice', 'arena', 'wn_notice', 0.46, .035, 0, 40, 350, 'sfx'],
    ['wn_siren', 'arena', 'wn_siren', 0.36, .035, 0, 40, 900, 'sfx'],
    ['wn_good', 'arena', 'wn_good', 0.42, .035, 0, 40, 250, 'sfx'],
    ['wn_you', 'arena', 'wn_you', 0.5, .035, 0, 40, 350, 'sfx'],
    ['wn_boing', 'arena', 'wn_boing', 0.5, .035, 1, 34, 70, 'sfx'],
    ['wn_freeze', 'arena', 'wn_freeze', 0.5, .035, 1, 44, 200, 'sfx'],
    ['wn_sizzle', 'arena', 'wn_sizzle', 0.44, .035, 1, 34, 90, 'sfx'],
    ['wn_tick', 'arena', 'wn_tick', 0.4, .035, 1, 34, 60, 'sfx'],
    ['wn_splash', 'arena', 'wn_splash', 0.44, .035, 1, 34, 90, 'sfx'],
    ['wn_eat', 'arena', 'wn_eat', 0.46, .035, 1, 26, 120, 'sfx'],
    ['wn_shield', 'arena', 'wn_shield', 0.46, .035, 1, 32, 120, 'sfx'],
    ['wn_slip', 'arena', 'wn_slip', 0.5, .035, 1, 34, 120, 'sfx'],
    ['wn_grow', 'arena', 'wn_grow', 0.44, .035, 1, 40, 120, 'sfx'],
    ['wn_shrink', 'arena', 'wn_shrink', 0.44, .035, 1, 40, 120, 'sfx'],
    ['wn_swap', 'arena', 'wn_swap', 0.46, .035, 1, 40, 90, 'sfx'],
    ['wn_reel', 'arena', 'wn_reel', 0.46, .035, 1, 36, 120, 'sfx'],
    ['wn_cough', 'arena', 'wn_cough', 0.42, .035, 1, 24, 160, 'sfx'],
    ['wn_grind', 'arena', 'wn_grind', 0.5, .035, 1, 55, 300, 'sfx'],
    ['wn_rocket', 'arena', 'wn_rocket', 0.5, .035, 1, 60, 120, 'sfx'],
    ['wn_zap', 'arena', 'wn_zap', 0.44, .035, 1, 44, 80, 'sfx'],
    ['wn_bat', 'arena', 'wn_bat', 0.46, .035, 1, 26, 80, 'sfx'],
    ['mm_ignite', 'arena', 'mm_ignite', 0.54, .035, 1, 175, 140, 'sfx'],
    ['mm_flak', 'arena', 'mm_flak', 0.5, .035, 1, 115, 80, 'sfx'],
    ['mm_lock', 'arena', 'mm_lock', 0.43, .035, 0, 40, 550, 'sfx'],
    ['mm_blast', 'arena', 'mm_blast', 0.58, .035, 1, 230, 140, 'sfx'],
    ['mm_doom', 'arena', 'mm_doom', 0.9, .02, 1, 900, 300, 'sfx'],
    ['mm_split', 'arena', 'mm_split', 0.5, .03, 1, 140, 120, 'sfx'],
    ['mm_cloak', 'arena', 'mm_cloak', 0.42, .02, 1, 60, 200, 'sfx'],
    ['mm_boost', 'arena', 'mm_boost', 0.43, .035, 1, 80, 100, 'sfx'],
    ['mm_burn', 'arena', 'mm_burn', 0.34, .03, 3, 90, 60, 'sfx'],
    ['mm_burst', 'arena', 'mm_burst', 0.55, .03, 1, 120, 200, 'sfx'],
    ['mm_hook', 'arena', 'mm_hook', 0.5, .04, 1, 70, 80, 'sfx'],
    ['mm_sling', 'arena', 'mm_sling', 0.45, .04, 1, 60, 80, 'sfx'],
    ['mm_chute', 'arena', 'mm_chute', 0.5, .04, 1, 70, 120, 'sfx'],
    ['mm_slow', 'arena', 'mm_slow', 0.45, .02, 1, 40, 200, 'sfx'],
    ['mm_skim', 'arena', 'mm_skim', 0.4, .08, 2, 40, 60, 'sfx'],
    ['shot', 'ctx', 'shot1 shot2 shot3', 0.46, 0.025, 1, 90, 25, 'sfx'],
    ['smg', 'ctx', 'smg1 smg2 smg3', 0.28, 0.027, 1, 80, 25, 'sfx'],
    ['shotgun', 'ctx', 'shotgun1 shotgun2 shotgun3', 0.26, 0.018, 1, 90, 40, 'sfx'],
    ['revolver', 'ctx', 'revolver1 revolver2', 0.35, 0.018, 1, 95, 40, 'sfx'],
    ['swap', 'ctx', 'swap1 swap2 swap3', 0.48, 0.08, 1, 15, 80, 'sfx'],
    ['hit', 'ctx', 'hit1 hit2 hit3', 0.24, 0.08, 1, 30, 30, 'sfx'],
    ['click', 'ctx', 'click1', 0.54, 0.08, 1, 15, 30, 'sfx'],
    ['smg_reload', 'ctx', 'smg_reload1', 0.3, 0.02, 1, 20, 300, 'sfx'],
    ['shell', 'ctx', 'shell1 shell2 shell3', 0.21, 0.018, 1, 20, 120, 'sfx'],
    ['pump', 'ctx', 'pump1', 0.21, 0.018, 1, 20, 300, 'sfx'],
    ['reload', 'ctx', 'reload1', 0.28, 0.02, 1, 20, 300, 'sfx'],
    ['revolver_reload', 'ctx', 'revolver_reload1', 0.17, 0.02, 1, 20, 300, 'sfx'],
    ['bb_music','arena','brassRun',.4,0,0,55,0,'music'],
    ['bb_wind','arena','swish2',.38,.1,1,55,620,'sfx'],
    ['bb_laugh','arena','standsLaugh',.35,.03,0,55,5000,'sfx'],
    ['bb_gasp','arena','gasp ooh',.38,.02,0,55,4400,'sfx'],
    ['bb_drum','arena','drumRoll',.25,0,0,55,3000,'ui'],
    ...['parcel','practice','champ','sudden','throw','ko'].map(k=>['bb_call_'+k,'arena','call_'+k,.48,0,0,55,3500,'ui']),
    ['bomb_fuse', 'arena', 'fuse01', .29, 0, 1, 55, 0, 'sfx'],
    ['win', 'arena', 'result_win', 0.5, 0, 0, 55, 150, 'ui'],
    ['lose', 'arena', 'result_lose', 0.5, 0, 0, 55, 150, 'ui'],
    ['go', 'arena', 'refWhistle', 0.47, 0, 0, 55, 150, 'ui'],
    ['bb_attack5','arena','pixie1 pixie2',.34,.025,1,55,65,'sfx'],
    ['bb_jump5','arena','pixie3 pixie4',.34,.025,1,55,65,'sfx'],
    ['bb_hurt5','arena','pixieHit1 pixieHit2',.34,.025,1,55,65,'sfx'],
    ['bb_die5','arena','pixieDeath',.34,.025,1,55,65,'sfx'],
    ['bb_fall5','arena','pixieFall',.41,.025,1,55,65,'sfx'],
    ['bb_attack6','arena','ali1 ali2',.34,.025,1,55,65,'sfx'],
    ['bb_jump6','arena','ali3 ali4',.34,.025,1,55,65,'sfx'],
    ['bb_hurt6','arena','aliHit1 aliHit2',.34,.025,1,55,65,'sfx'],
    ['bb_die6','arena','aliDeath',.34,.025,1,55,65,'sfx'],
    ['bb_fall6','arena','aliFall',.41,.025,1,55,65,'sfx'],
    ['bb_attack7','arena','jack01 jack02 jack05',.34,.025,1,55,65,'sfx'],
    ['bb_jump7','arena','jack03 jack04 jack06',.34,.025,1,55,65,'sfx'],
    ['bb_hurt7','arena','jackHit01 jackHit02 jackHit03 jackHit04 jackHit05 jackHit06 jackHit07',.34,.025,1,55,65,'sfx'],
    ['bb_die7','arena','jackDeath01',.34,.025,1,55,65,'sfx'],
    ['bb_fall7','arena','jackFall01',.41,.025,1,55,65,'sfx'],
    ['bb_hurt0','arena','agentHit1 agentHit2',.33,.03,1,55,300,'sfx'],
    ['bb_die0','arena','agentDeath',.33,.03,1,55,300,'sfx'],
    ['bb_attack0','arena','agent1 agent2',0.34,0.025,1,55,65,'sfx'],
    ['bb_jump0','arena','agent3 agent4',0.34,0.025,1,55,65,'sfx'],
    ['bb_fall0','arena','agentFall',0.41,0.025,1,55,65,'sfx'],
    ['bb_attack1','arena','zoeAttack01 zoeAttack02 zoeAttack03 zoeAttack04',0.34,0.025,1,55,65,'sfx'],
    ['bb_jump1','arena','zoeJump01 zoeJump02 zoeJump03',0.34,0.025,1,55,65,'sfx'],
    ['bb_fall1','arena','zoeFall01',0.41,0.025,1,55,65,'sfx'],
    ['bb_attack2','arena','bear1 bear2',0.34,0.025,1,55,65,'sfx'],
    ['bb_jump2','arena','bear3 bear4',0.34,0.025,1,55,65,'sfx'],
    ['bb_fall2','arena','bearFall',0.41,0.025,1,55,65,'sfx'],
    ['bb_attack3','arena','cyborg1 cyborg2',0.34,0.025,1,55,65,'sfx'],
    ['bb_jump3','arena','cyborg3 cyborg4',0.34,0.025,1,55,65,'sfx'],
    ['bb_fall3','arena','cyborgFall',0.41,0.025,1,55,65,'sfx'],
    ['bb_attack4','arena','wizard1 wizard2',0.34,0.025,1,55,65,'sfx'],
    ['bb_jump4','arena','wizard3 wizard4',0.34,0.025,1,55,65,'sfx'],
    ['bb_fall4','arena','wizardFall',0.41,0.025,1,55,65,'sfx'],
    ['bb_hurt1','arena','zoeImpact01 zoeImpact02 zoeImpact03 zoeImpact04',0.34,0.025,1,55,65,'sfx'],
    ['bb_die1','arena','zoeDeath01',0.34,0.025,1,55,65,'sfx'],
    ['bb_roll','arena','bombRoll01',0.29,0.025,1,55,400,'sfx'],
    ['bb_skid','arena','skid01 gravelSkid',0.29,0.025,1,55,400,'sfx'],
    ['bb_light','arena','impactMedium impactMedium2',0.29,0.025,1,55,100,'sfx'],
    ['bb_slam','arena','bigImpact bigImpact2',0.29,0.025,1,55,100,'sfx'],
    ['bb_metal','arena','metalHit',0.29,0.025,1,55,100,'sfx'],
    ['bb_debris','arena','woodDebrisFall',0.29,0.025,1,55,400,'sfx'],
    ['bb_shine','arena','sparkle01 sparkle02 sparkle03',0.29,0.025,1,55,400,'sfx'],
    ['bb_fast','arena','tickingCrazy',0.34,0,1,55,100,'sfx'],
    ['bb_expire','arena','powerdown01',0.29,0.025,1,55,100,'sfx'],
    ['bb_warn','arena','warnBeeps',0.29,0.025,1,55,100,'sfx'],
    ['bb_splatter','arena','splatter',0.29,0.025,1,55,100,'sfx'],
    ['bb_pickup','arena','zoePickup01',0.29,0.025,1,55,100,'sfx'],
    ['bb_miss','arena','swish swish2 swish3',0.29,0.025,1,55,100,'sfx'],
    ['bb_steam','arena','hiss',0.29,0.025,1,55,100,'sfx'],
    ['bb_puck','arena','scoreHit01 scoreHit02',0.29,0.025,1,55,100,'sfx'],
    ['bb_point','arena','dingSmall dingSmallHigh',0.29,0.025,1,55,100,'sfx'],
    ['bb_crowd','arena','crowdChant',0.29,0.025,1,55,400,'sfx'],
    ['bb_goal','arena','score',0.29,0.025,1,55,100,'sfx'],
    ['bb_horn','arena','foghorn',0.29,0.025,1,55,100,'sfx'],
    ['bb_block','arena','block',.36,.015,1,55,100,'sfx'],
    ['bb_round','arena','boxingBell',0.29,0.025,1,55,100,'sfx'],
    ['bb_wave','arena','gong',0.29,0.025,1,55,100,'sfx'],
    ['bb_race','arena','raceBeep1',0.29,0.025,1,55,100,'sfx'],
    ['bb_start','arena','raceBeep2',0.29,0.025,1,55,100,'sfx'],
    ['bb_clear','arena','fanfare',0.29,0.025,1,55,100,'sfx'],
    ['bb_cut','arena','error',0.29,0.025,1,55,100,'sfx'],
    ['bb_leak','arena','alarm',0.29,0.025,1,55,100,'sfx'],
    ['bb_cheer','arena','woo woo2 woo3',0.29,0.025,1,55,100,'sfx'],
    ['bb_final','arena','bellHigh',0.29,0.025,1,55,100,'sfx'],
    ['bb_reward','arena','scoreIncrease',0.29,0.025,1,55,100,'sfx'],
    ['bb_ko','arena','playerDeath',0.29,0.025,1,55,100,'sfx'],
    ['bb_say_dm','arena','announceDeathMatch',0.44,0.025,0,55,400,'ui'],
    ['bb_say_elim','arena','announceElimination',0.44,0.025,0,55,400,'ui'],
    ['bb_say_ctf','arena','announceCaptureTheFlag',0.44,0.025,0,55,400,'ui'],
    ['bb_say_assault','arena','announceAssault',0.44,0.025,0,55,400,'ui'],
    ['bb_say_conquest','arena','announceConquest',0.44,0.025,0,55,400,'ui'],
    ['bb_say_koth','arena','announceKingOfTheHill',0.44,0.025,0,55,400,'ui'],
    ['bb_say_keep','arena','announceKeepAway',0.44,0.025,0,55,400,'ui'],
    ['bb_say_hockey','arena','announceHockey',0.44,0.025,0,55,400,'ui'],
    ['bb_say_football','arena','announceFootball',0.44,0.025,0,55,400,'ui'],
    ['bb_say_race','arena','announceRace',0.44,0.025,0,55,400,'ui'],
    ['bb_say_meteor','arena','announceSurvival',0.44,0.025,0,55,400,'ui'],
    ['bb_say_onslaught','arena','announceOnslaught',0.44,0.025,0,55,400,'ui'],
    ['bb_say_runaround','arena','announceRunaround',0.44,0.025,0,55,400,'ui'],
    ['bb_say_last','arena','announceSurvival',0.44,0.025,0,55,400,'ui'],
    ['bb_say_red','arena','announceRedWins',0.44,0.025,0,55,400,'ui'],
    ['bb_say_blue','arena','announceBlueWins',0.44,0.025,0,55,400,'ui'],
    ['bb_time4','arena','announceFour',0.39,0.025,0,55,350,'ui'],
    ['bb_time5','arena','announceFive',0.39,0.025,0,55,350,'ui'],
    ['bb_time6','arena','announceSix',0.39,0.025,0,55,350,'ui'],
    ['bb_time7','arena','announceSeven',0.39,0.025,0,55,350,'ui'],
    ['bb_time8','arena','announceEight',0.39,0.025,0,55,350,'ui'],
    ['bb_time9','arena','announceNine',0.39,0.025,0,55,350,'ui'],
    ['bb_time10','arena','announceTen',0.39,0.025,0,55,350,'ui'],
    ['bb_hurt2','arena','bearHit1 bearHit2',.33,.03,1,55,300,'sfx'],
    ['bb_die2','arena','bearDeath',.33,.03,1,55,300,'sfx'],
    ['bb_hurt3','arena','cyborgHit1 cyborgHit2',.33,.03,1,55,300,'sfx'],
    ['bb_die3','arena','cyborgDeath',.33,.03,1,55,300,'sfx'],
    ['bb_hurt4','arena','wizardHit1 wizardHit2',.33,.03,1,55,300,'sfx'],
    ['bb_die4','arena','wizardDeath',.33,.03,1,55,300,'sfx'],
    ['bb_blast', 'arena', 'explosion01 explosion02 explosion03 explosion04 explosion05', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_throw', 'arena', 'swip swip2', 0.42, 0.05, 1, 55, 45, 'sfx'],
    // A landed punch picks one of three by what it took (src/bomb/client.js); gloves add the fourth on top.
    ['bb_jab', 'arena', 'punchWeak01', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_punch', 'arena', 'punch01', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_heavy', 'arena', 'punchStrong01 punchStrong02', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_gloves', 'arena', 'superPunch', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_swing', 'arena', 'punchSwish', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_land', 'arena', 'footImpact01 footImpact02 footImpact03', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_thud', 'arena', 'impactHard impactHard2 impactHard3', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_stick', 'arena', 'stickyImpact', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_clunk', 'arena', 'bombDrop01 bombDrop02', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_arm', 'arena', 'activateBeep', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_box', 'arena', 'boxDrop', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_freeze', 'arena', 'freeze', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_thaw', 'arena', 'powerdown01', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_shatter', 'arena', 'shatter', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_shield', 'arena', 'shieldHit', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_shieldBreak', 'arena', 'shieldDown', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_spawn', 'arena', 'spawn', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_foe', 'arena', 'scamper01', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_tick', 'arena', 'ticking', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_curse', 'arena', 'warnBeep', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_power', 'arena', 'powerup01', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_med', 'arena', 'healthPowerup', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_armor', 'arena', 'shieldUp', 0.42, 0.05, 1, 55, 45, 'sfx'],
    ['bb_three', 'arena', 'announceThree', 0.47, 0, 0, 55, 150, 'ui'],
    ['bb_two', 'arena', 'announceTwo', 0.47, 0, 0, 55, 150, 'ui'],
    ['bb_one', 'arena', 'announceOne', 0.47, 0, 0, 55, 150, 'ui'],
    ['dryfire', 'ctx', 'dryfire1 dryfire2 dryfire3', 0.18, 0.10, 1, 15, 60, 'sfx'],
    ['beep', 'ctx', 'beep1', 0.13, 0, 1, 45, 60, 'sfx'],
    ['countdown', 'ctx', 'countdown1', 0.22, 0, 1, 45, 40, 'sfx'],
    ['boom', 'ctx', 'boom1', 0.29, 0.03, 1, 90, 150, 'sfx'],
    ['blast', 'ctx', 'blast1', 0.31, 0.025, 1, 130, 200, 'sfx'],
    ['ring', 'ctx', 'ring1', 0.06, 0.06, 0, 45, 500, 'ui'],
    ['blind', 'ctx', 'blind1', 0.24, 0.02, 0, 45, 500, 'ui'],
    ['bounce', 'ctx', 'bounce1 bounce2 bounce3', 0.24, 0.10, 1, 35, 50, 'sfx'],
    ['pass', 'ctx', 'pass1 pass2', 0.23, 0.08, 1, 35, 60, 'sfx'],
    ['swing', 'ctx', 'swing1 swing2 swing3', 0.26, 0.09, 1, 22, 50, 'sfx'],
    ['stab', 'ctx', 'stab1 stab2 stab3', 0.61, 0.08, 1, 25, 60, 'sfx'],
    ['heart', 'ctx', 'heart1', 0.22, 0.018, 0, 45, 150, 'sfx'],
    ['pick', 'ctx', 'pick1 pick2', 0.25, 0.06, 1, 30, 60, 'sfx'],
    ['install', 'ctx', 'install1', 0.44, 0.06, 1, 40, 150, 'sfx'],
    ['gate', 'ctx', 'gate1', 0.87, 0.06, 1, 80, 500, 'sfx'],
    ['sense', 'ctx', 'sense1', 0.69, 0.06, 0, 45, 300, 'sfx'],
    ['tick', 'ctx', 'tick1', 0.23, 0.08, 0, 45, 40, 'ui'],
    ['step_carpet', 'ctx', 'step_carpet1 step_carpet2 step_carpet3 step_carpet4', 0.24, 0.05, 1, 21, 60, 'sfx'],
    ['step_wood', 'ctx', 'step_wood1 step_wood2 step_wood3 step_wood4', 0.53, 0.10, 1, 25, 60, 'sfx'],
    ['step_metal', 'ctx', 'step_metal1 step_metal2 step_metal3 step_metal4', 0.25, 0.05, 1, 28, 60, 'sfx'],
    ['step_concrete', 'ctx', 'step_concrete1 step_concrete2 step_concrete3 step_concrete4', 0.51, 0.10, 1, 25, 60, 'sfx'],
    ['step_grass', 'ctx', 'step_grass1 step_grass2 step_grass3 step_grass4', 0.3, 0.12, 1, 22, 60, 'sfx'],
    ['step_tile', 'ctx', 'step_tile1 step_tile2 step_tile3 step_tile4', 0.53, 0.10, 1, 25, 60, 'sfx'],
    ['land', 'ctx', 'land1 land2 land3', 0.55, 0.05, 1, 30, 100, 'sfx'],
    ['impact_wood', 'ctx', 'impact_wood1 impact_wood2 impact_wood3', 0.31, 0.10, 1, 35, 25, 'sfx'],
    ['impact_metal', 'ctx', 'impact_metal1 impact_metal2 impact_metal3', 0.23, 0.10, 1, 40, 25, 'sfx'],
    ['impact_concrete', 'ctx', 'impact_concrete1 impact_concrete2 impact_concrete3', 0.14, 0.075, 1, 35, 25, 'sfx'],
    ['impact_flesh', 'ctx', 'impact_flesh1 impact_flesh2 impact_flesh3', 0.48, 0.10, 1, 30, 25, 'sfx'],
    ['thud', 'ctx', 'thud1 thud2 thud3', 0.61, 0.08, 1, 40, 60, 'sfx'],
    ['die', 'ctx', 'die1 die2', 0.6, 0.08, 1, 40, 100, 'sfx'],
    ['flatline', 'ctx', 'flatline1', 0.43, 0, 0, 45, 1000, 'sfx'],
    ['ui_tick', 'ctx', 'ui_tick1', 0.17, 0.06, 0, 45, 25, 'ui'],
    ['ui_hover', 'ctx', 'ui_hover1', 0.06, 0.06, 0, 45, 40, 'ui'],
    ['ui_confirm', 'ctx', 'ui_confirm1', 0.24, 0.06, 0, 45, 80, 'ui'],
    ['ui_error', 'ctx', 'ui_error1', 0.21, 0, 0, 45, 150, 'ui'],
    ['chat_pop', 'ctx', 'chat_pop1', 0.08, 0.02, 0, 45, 60, 'ui'],
    ['hitmarker', 'ctx', 'hitmarker1 hitmarker2 hitmarker3', 0.15, 0.08, 0, 45, 30, 'ui'],
    ['knife_throw', 'ctx', 'knife_throw1', 0.12, 0.07, 1, 30, 60, 'sfx'],
    ['knife_hit', 'ctx', 'knife_hit1', 0.32, 0.08, 1, 35, 40, 'sfx'],
    ['clue', 'ctx', 'clue1 clue2', 0.71, 0.06, 1, 30, 150, 'sfx'],
    ['clue_done', 'ctx', 'clue_done1', 0.45, 0.06, 0, 45, 500, 'ui'],
    ['flashlight_click', 'ctx', 'flashlight_click1 flashlight_click2', 0.37, 0.10, 1, 15, 60, 'sfx'],
    ['flashlight_flicker', 'ctx', 'flashlight_flicker1 flashlight_flicker2', 0.1, 0.04, 1, 20, 120, 'sfx'],
    ['spotted', 'ctx', 'spotted1', 0.44, 0, 0, 45, 1500, 'sfx'],
    ['seen', 'ctx', 'seen1', 0.5, 0, 0, 45, 1500, 'sfx'],
    ['gen_start', 'ctx', 'gen_start1', 0.46, 0.04, 1, 32, 1200, 'sfx'],
    ['gen_fault', 'ctx', 'gen_fault1 gen_fault2', 0.6, 0.05, 1, 45, 300, 'sfx'],
    ['gen_catch', 'ctx', 'gen_catch1', 0.62, 0, 1, 45, 1000, 'sfx'],
    ['gen_whir', 'ctx', 'gen_whir1', 0.4, 0, 1, 28, 0, 'sfx'],   // loops, see machines()
    ['gen_run', 'ctx', 'gen_run1', 0.5, 0, 1, 32, 0, 'sfx'],
    ['shove', 'ctx', 'shove1', 0.32, 0.08, 1, 30, 80, 'sfx'],
    ['trap_spike', 'ctx', 'trap_spike1', 0.39, 0.05, 1, 50, 150, 'sfx'],
    ['trap_fire', 'ctx', 'trap_fire1 trap_fire2 trap_fire3', 0.36, 0.05, 1, 50, 300, 'sfx'],
    ['trap_crush', 'ctx', 'trap_crush1', 0.28, 0.045, 1, 60, 200, 'sfx'],
    ['trap_push', 'ctx', 'trap_push1', 0.33, 0.05, 1, 50, 150, 'sfx'],
    ['smoke', 'ctx', 'smoke1', 0.76, 0.055, 1, 35, 200, 'sfx'],
    ['dash', 'ctx', 'dash1', 0.24, 0.06, 1, 30, 100, 'sfx'],
    ['decoy', 'ctx', 'decoy1', 0.3, 0.05, 1, 35, 100, 'sfx'],
    ['disguise', 'ctx', 'disguise1', 0.27, 0.06, 1, 25, 200, 'sfx'],
    ['round_start', 'ctx', 'round_start1', 0.43, 0, 0, 45, 1000, 'ui'],
    ['round_end', 'ctx', 'round_end1', 0.9, 0, 0, 45, 1000, 'ui'],
    ['party_pop', 'ctx', 'party_pop1', 0.75, 0.04, 1, 95, 60, 'sfx'],
    ['can_open', 'ctx', 'can_open1', 0.4, 0.03, 1, 18, 200, 'sfx'],
    ['cork_pop', 'ctx', 'cork_pop1', 0.42, 0.04, 1, 18, 200, 'sfx'],
    ['gulp', 'ctx', 'gulp1 gulp2 gulp3', 0.4, 0.05, 1, 16, 120, 'sfx'],
    ['snow_dig', 'ctx', 'snow_dig1 snow_dig2 snow_dig3', 0.42, 0.05, 1, 22, 120, 'sfx'],
    ['snow_press', 'ctx', 'snow_press1 snow_press2 snow_press3', 0.4, 0.06, 1, 20, 60, 'sfx'],
    ['snow_hit', 'ctx', 'snow_hit1 snow_hit2 snow_hit3', 0.72, 0.06, 1, 45, 25, 'sfx'],
    ['snow_smash', 'ctx', 'snow_smash1 snow_smash2 snow_smash3', 0.92, 0.05, 1, 60, 25, 'sfx'],
    ['snow_splat', 'ctx', 'snow_splat1 snow_splat2 snow_splat3', 0.5, 0.1, 1, 35, 30, 'sfx'],
    ['brawl_bop', 'ctx', 'brawl_bop1 brawl_bop2 brawl_bop3', 0.5, 0.1, 1, 30, 40, 'sfx'],   // stand-ins for the cues in brawl/BrawlAssetManifest.js
    ['brawl_wallop', 'ctx', 'brawl_wallop1 brawl_wallop2', 0.8, 0.08, 1, 40, 60, 'sfx'],
    ['brawl_bonk', 'ctx', 'brawl_bonk1', 0.7, 0.08, 1, 40, 120, 'sfx'],
    ['brawl_tumble', 'ctx', 'brawl_tumble1 brawl_tumble2 brawl_tumble3', 0.6, 0.1, 1, 40, 90, 'sfx'],
    ['brawl_clutch', 'ctx', 'brawl_clutch1 brawl_clutch2 brawl_clutch3', 0.5, 0.1, 1, 20, 80, 'sfx'],
    ['brawl_bell', 'ctx', 'brawl_bell1', 0.45, 0.03, 0, 60, 400, 'ui'],
    ['brawl_cable', 'ctx', 'brawl_cable1 brawl_cable2', 0.85, 0.06, 1, 70, 150, 'sfx'],
    ['brawl_bite', 'ctx', 'brawl_bite1', 0.75, 0.06, 1, 45, 900, 'sfx'],
    ['brawl_drop', 'ctx', 'brawl_drop1', 0.6, 0.06, 1, 80, 300, 'sfx'],
    ['brawl_rollers', 'ctx', 'brawl_rollers1', 0.5, 0, 1, 32, 0, 'sfx'],
  ];
  TAUNTS.forEach((t, i) => ROWS.push(['taunt' + i, 'taunts', t[0], .5, 0, 1, 160, 250, 'taunts']));
  const MANIFEST = ROWS.map(([id,pack,names,gain,jitter,spatial,maxDistance,cooldownMs,bus]) => ({
    id, files: names.split(' ').map(n => clip(pack,n)),
    volume: [bus === 'taunts' ? gain : gain*.9,gain], pitch: [1-jitter,1+jitter],
    spatial: !!spatial, maxDistance, cooldownMs, bus,
  }));
  const M = {};
  MANIFEST.forEach(e => { M[e.id] = e; Object.defineProperties(e, { bufs: { value: [], writable: true }, last: { value: -1, writable: true } }); });

  const BUSES = ['master', 'sfx', 'ui', 'ambience', 'taunts','music'];
  const defaults = { master: .85, music:.55, sfx: 1, ui: .8, ambience: .8, taunts: .9 };
  const VOL = {...defaults};
  try { const v = JSON.parse(localStorage.getItem('lm-vol') || '{}'); for (const k of BUSES) if (typeof v[k] === 'number') VOL[k] = clamp(v[k], 0, 1); } catch (e) { }
  let muted = false;
  try { muted = localStorage.getItem('lm-mute') === '1'; } catch (e) { }

  const MAX_VOICES = 32;
  const ROOMS = {   // decay s, wet level, pre-delay s, early reflections, reflection spread s, damping Hz
    outdoor: { d: .45, wet: .09, pre: .006, er: 3, erw: .05, damp: 3800 },
    indoor: { d: .8, wet: .105, pre: .004, er: 8, erw: .03, damp: 5000 },
    hall: { d: 2.3, wet: .16, pre: .018, er: 10, erw: .07, damp: 4200 },
    dark: { d: 1.5, wet: .14, pre: .012, er: 6, erw: .05, damp: 1800 },
  };
  let ctx = null, master = null, limiter = null, bus = {}, revIn = null, rev = null, roomKind = 'outdoor', irCache = {};
  let resumeAsked = 0;
  const voices = [], lastPlay = {};
  const L = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const stats = { total: 0, loaded: 0, failed: [], plays: {}, late: 0 };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  // ---------------- context and mixer ----------------
  function init() {
    if (ctx) { resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    try { build(); } catch (e) {
      console.warn('Audio effects unavailable, using direct output.',e);
      master = gainNode(muted ? 0 : VOL.master,ctx.destination);
      revIn = null;
      for (const k of BUSES) if(k!=='master') bus[k]=gainNode(VOL[k],master);
    }
    unlock();
    load();
  }
  function resume() {
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') { resumeAsked = now(); try { const p = ctx.resume(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
  }
  function unlock() {   // iOS: a silent buffer played inside the gesture unlocks output
    resume();
    try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) { }
    const h = () => resume();
    ['pointerdown', 'touchend', 'keydown', 'mousedown'].forEach(ev => document.addEventListener(ev, h, { passive: true, capture: true }));
  }
  function gainNode(v, to) { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  function build() {
    limiter = ctx.createDynamicsCompressor();
    const sp = (p, v) => { if (p) p.value = v; };
    sp(limiter.threshold, -3); sp(limiter.knee, 0); sp(limiter.ratio, 20); sp(limiter.attack, .002); sp(limiter.release, .12);
    limiter.connect(ctx.destination);
    master = gainNode(muted ? 0 : VOL.master, limiter);
    // sfx: soft saturation (pre/post gain gives headroom) -> 12.5 kHz rolloff -> dry + room reverb
    bus.sfx = gainNode(VOL.sfx);
    const pre = gainNode(.5, null), ws = ctx.createWaveShaper(), post = gainNode(2, null);
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(1.1 * x) / 1.1; }
    ws.curve = c; try { ws.oversample = '2x'; } catch (e) { }
    const roll = ctx.createBiquadFilter(); roll.type = 'lowpass'; roll.frequency.value = 12500; roll.Q.value = .5;
    bus.sfx.connect(pre); pre.connect(ws); ws.connect(post); post.connect(roll); roll.connect(master);
    revIn = gainNode(1, null); roll.connect(revIn);
    bus.music=gainNode(VOL.music,master);
    arenaFilter=roll;
    bus.ui = gainNode(VOL.ui, master);
    bus.ambience = gainNode(VOL.ambience, master);
    bus.taunts = gainNode(VOL.taunts, master);
    bus.taunts.connect(gainNode(.15, revIn)); // mostly dry, so the direction stays clear
    setRoom(roomKind, true);
  }

  // procedural impulse response: early reflections + exponentially decaying stereo noise that darkens over time
  function makeIR(kind) {
    if (irCache[kind]) return irCache[kind];
    const R = ROOMS[kind], sr = ctx.sampleRate, len = Math.floor(sr * (R.pre + R.d * 1.25)), b = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch), p0 = Math.floor(R.pre * sr);
      let lp = 0;
      for (let i = p0; i < len; i++) {
        const t = (i - p0) / sr, fc = 300 + R.damp * Math.exp(-t * 2.5 / R.d), a = Math.exp(-2 * Math.PI * fc / sr);
        lp = a * lp + (1 - a) * (Math.random() * 2 - 1);
        d[i] = lp * Math.exp(-6.9 * t / R.d) * Math.min(1, t / .004) * 2.2;
      }
      for (let k = 0; k < R.er; k++) {
        const i = p0 + Math.floor(Math.random() * R.erw * sr);
        if (i < len) d[i] += (Math.random() < .5 ? -1 : 1) * (.9 - k / R.er * .6);
      }
    }
    return (irCache[kind] = b);
  }
  function setRoom(kind, instant) {
    if (!ctx || !revIn) return;
    const t = ctx.currentTime, old = rev;
    const cv = ctx.createConvolver(); cv.buffer = makeIR(kind);
    const wet = gainNode(instant ? ROOMS[kind].wet : 0, master);
    revIn.connect(cv); cv.connect(wet);
    if (!instant) wet.gain.setTargetAtTime(ROOMS[kind].wet, t, .08);
    rev = { cv, wet };
    if (old) {
      old.wet.gain.setTargetAtTime(0, t, .05);
      setTimeout(() => { try { revIn.disconnect(old.cv); } catch (e) { } try { old.cv.disconnect(); old.wet.disconnect(); } catch (e) { } }, 600);
    }
  }
  function room(kind) {
    if (!ROOMS[kind] || kind === roomKind) return;
    roomKind = kind;
    setRoom(kind, false);
  }

  // ---------------- sample loading ----------------
  // Browsers restrict fetch() between file: URLs. Load a classic script
  // once, then give each decoder its own detachable buffer.
  let localBank;
  function localSample(url) {
    if (!localBank) localBank = new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='audio/local-bank.js';
      script.onload=()=>resolve(LM.localAudio);
      script.onerror=()=>reject(new Error('Cannot load '+script.src));
      document.head.appendChild(script);
    });
    return localBank.then(bank=>{
      if (!bank?.[url]) throw new Error('Missing local clip '+url);
      const bytes=atob(bank[url]), out=new Uint8Array(bytes.length);
      for(let i=0;i<bytes.length;i++) out[i]=bytes.charCodeAt(i);
      return out.buffer;
    });
  }
  function fetchAB(url) {
    if (location.protocol==='file:') return localSample(url);
    url += VERSION;
    if (window.fetch) return fetch(url).then(r => { if (!r.ok) throw new Error(r.status + ' ' + url); return r.arrayBuffer(); });
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'arraybuffer';
      x.onload = () => x.status >= 200 && x.status < 300 ? res(x.response) : rej(new Error(x.status + ' ' + url));
      x.onerror = () => rej(new Error('net ' + url)); x.send();
    });
  }
  function decode(ab, decoder=ctx) {   // promise form where available, callback form for older Safari
    return new Promise((res, rej) => {
      try { const p = decoder.decodeAudioData(ab, res, e => rej(e || new Error('decode'))); if (p && p.then) p.then(res, () => { }); }
      catch (e) { rej(e); }
    });
  }
  // Share requests between the background queue and sounds requested early.
  const samples = new Map();
  function fetchSample(e, i, decoder=ctx) {
    const file = e.files[i];
    if (!samples.has(file)) {
      samples.set(file, fetchAB(file).then(ab => decode(ab,decoder)).then(buffer => {
        stats.loaded++;
        return buffer;
      }, error => {
        if (!stats.failed.length) console.warn('Could not load game audio:',file,error);
        stats.failed.push(file);
        samples.delete(file);
      }));
    }
    // Cache the decode once, then attach it to every cue using this file.
    // A hot-reloaded cue may have switched files while decoding.
    return samples.get(file).then(buffer => {
      if (buffer && e.files[i] === file) e.bufs[i] = buffer;
    });
  }
  // Decode the first click before the live context is unlocked by a gesture.
  // If offline decoding is unavailable, the normal load queue still handles it.
  if (window.OfflineAudioContext) {
    try {
      const offline=new OfflineAudioContext(1,1,44100);
      for (const id of ['ui_confirm','ui_hover','ui_tick']) {
        const entry=M[id];
        fetchSample(entry,0,offline).then(() => {
          if (!entry.bufs[0]) {
            samples.delete(entry.files[0]);
            stats.failed = stats.failed.filter(f=>f!==entry.files[0]);
            if (ctx) fetchSample(entry,0);
          }
        });
      }
    } catch (_) {}
  }

  function load() {
    const q = [];
    MANIFEST.forEach(e => e.files.forEach((_, i) => q.push([e,i])));
    // Get one usable variant of each cue before downloading alternates.
    const priority = ([e,i]) => i ? 3 : e.id.startsWith('ui_') || e.id.startsWith('bb_fall') || e.id==='bb_fast' || e.id==='bb_curse' ? 0 : e.bus === 'taunts' ? 1 : 2;
    q.sort((a,b) => priority(a) - priority(b));
    stats.total = new Set(q.map(([e,i]) => e.files[i])).size;
    let k = 0;
    const next = () => {
      if (k < q.length) fetchSample(...q[k++]).then(next);
    };
    for (let j = 0; j < 6; j++) next();
  }

  function pick(e) {
    const ok = [];
    e.bufs.forEach((b, i) => { if (b) ok.push(i); });
    if (!ok.length) return null;
    let i = ok[Math.floor(Math.random() * ok.length)];
    if (ok.length > 1 && i === e.last) i = ok[(ok.indexOf(i) + 1 + Math.floor(Math.random() * (ok.length - 1))) % ok.length];
    e.last = i;
    return e.bufs[i];
  }

  // ---------------- voices ----------------
  function canPlay() {
    if (!ctx || muted) return false;
    if (ctx.state === 'running') return true;
    resume();
    return now() - resumeAsked < 1500;
  }
  // Taunts give a hiding place away, so they carry further and walls muffle them less than other sounds.
  const FIELD = { ref: 2, rolloff: 1.2, wall: .54, wallHz: 1450, minHz: 0, losRange: 55 };
  const TAUNT_FIELD = { ref: 8, rolloff: .7, wall: .8, wallHz: 4500, minHz: 6000, losRange: 160 };
  const fieldOf = e => e.bus === 'taunts' ? TAUNT_FIELD : FIELD;
  function occluded(e, pos, d) { return d > 3 && d < fieldOf(e).losRange && !!LM.E?.world() && !LM.E.los([L.x,L.y,L.z],pos); }
  function toneHz(e, d, blocked) { const f = fieldOf(e); return blocked ? f.wallHz : Math.max(f.minHz, cutoff(d, e.maxDistance)); }
  function cutoff(d, maxD) { return 18000 * Math.pow(1500 / 18000, clamp(d / maxD, 0, 1)); }
  function dist(x, y, z) { const dx = x - L.x, dy = y - L.y, dz = z - L.z; return Math.sqrt(dx * dx + dy * dy + dz * dz); }
  function setPos(pn, x, y, z) {
    if (pn.positionX) { pn.positionX.value = x; pn.positionY.value = y; pn.positionZ.value = z; } else pn.setPosition(x, y, z);
  }
  function reap(t) { for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < t) voices.splice(i, 1); }
  function steal(t) {   // drop the voice with least remaining loudness (quiet and/or nearly finished)
    let best = -1, bs = 1e9;
    voices.forEach((v, i) => { const s = v.v * Math.max(0, 1 - (t - v.t0) / (v.end - v.t0)) + (v.e.bus === 'taunts' || v.e.id.startsWith('bb_fall') ? 10 : 0); if (s < bs) { bs = s; best = i; } });
    if (best < 0) return;
    const v = voices.splice(best, 1)[0];
    try { v.g.gain.setTargetAtTime(0, t, .01); v.src.stop(t + .06); } catch (e) { }
  }
  // Shared UI and delayed effects can fire after a mode switch. Restrict
  // playback at the final mixer entry as well as at the individual callers.
  let arenaOnly=false,arenaFilter,scoreLoop;
  function arenaMix(level,urgent=false){
    if(!ctx)return;
    const t=ctx.currentTime;
    if(!level || !arenaOnly){
      if(scoreLoop){
        scoreLoop.g.gain.setTargetAtTime(0,t,.08);
        scoreLoop.src.stop(t+.36);scoreLoop=null;
      }
      return;
    }
    if(!scoreLoop){
      const buffer=M.bb_music.bufs[0];if(!buffer || !canPlay())return;
      const src=ctx.createBufferSource(),g=gainNode(0,bus.music);
      src.buffer=buffer;src.loop=true;src.connect(g);src.start(t);
      scoreLoop={src,g};
    }
    const rate=urgent?1.075:1;
    if(scoreLoop.level!==level || scoreLoop.rate!==rate){
      scoreLoop.level=level;scoreLoop.rate=rate;
      scoreLoop.g.gain.setTargetAtTime(level,t,.22);
      scoreLoop.src.playbackRate.setTargetAtTime(rate,t,.33);
    }
  }
  function deafen(){
    if(!arenaOnly||!arenaFilter)return;
    const t=ctx.currentTime,f=arenaFilter.frequency;
    f.cancelScheduledValues(t);f.setTargetAtTime(1500,t,.013);f.setTargetAtTime(12500,t+.105,.115);
  }
  const arenaClip=e=>e.files.every(file=>file.startsWith('audio/arena/'));
  // The token also invalidates outstanding sample loads on a life change.
  const fighterVoices=new Map();
  function stopFighter(id){
    for(const [key,token] of fighterVoices){
      if(id!=null && id!==key)continue;
      token.cancelled=true;
      fighterVoices.delete(key);
      for(const v of voices)if(v.fighter===token){
        const t=ctx.currentTime;
        try{v.g.gain.setTargetAtTime(0,t,.008);v.src.stop(t+.035);}catch(_){}
      }
    }
  }
  function bombMode(enabled){
    if(arenaOnly===enabled)return;
    arenaOnly=enabled;
    if(!enabled){arenaMix(0);stopFighter();fuses(null);curses(null);return;}
    ambience(false);
    for(const v of voices)if(!arenaClip(v.e)){
      try{v.g.gain.setTargetAtTime(0,ctx.currentTime,.008);v.src.stop(ctx.currentTime+.035);}catch(_){}
    }
  }
  function voice(e, vol, opt) {
    if(opt.fighter?.cancelled)return;
    if(arenaOnly && !arenaClip(e))return;
    // A cue added with define() plays its fallback until its own files have loaded.
    if (e.fallback && !e.bufs.some(Boolean) && M[e.fallback] && M[e.fallback] !== e) {
      if (e.files.length) e.files.forEach((_, i) => fetchSample(e, i));
      return voice(M[e.fallback], vol * (e.fallbackGain || 1), opt);
    }
    // Prioritize a missing
    // sample, but never replay an old volley once the network catches up.
    if (!e.bufs.some(Boolean)) {
      if (opt.ready) return;
      const start = now();
      const deadline = e.id.startsWith('bb_fall') ? 550 : e.bus === 'taunts' && !opt.pos ? 1800 : e.bus === 'ui' ? 180 : 105;
      fetchSample(e,0).then(() => {
        if (now()-start > deadline) { stats.late++; return; }
        if (canPlay()) voice(e,vol,{...opt,ready:true});
      });
      return;
    }
    const buf = pick(e);
    if (!buf) return;

    const t = ctx.currentTime;
    reap(t);
    while (voices.length >= MAX_VOICES) steal(t);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const rate = rnd(e.pitch[0], e.pitch[1]) * (opt.rate > 0 ? opt.rate : 1) * (opt.step?.rate || 1); // opt.rate: a pitch the caller asks for
    src.playbackRate.value = rate;
    const field = fieldOf(e), blocked = !!opt.pos && occluded(e, opt.pos, opt.d), offset = opt.offset || 0;
    const open = vol * rnd(e.volume[0], e.volume[1]), v = open * (blocked ? field.wall : 1), g = gainNode(v, null);
    src.connect(g);
    const out = bus[e.bus] || bus.sfx, rec = { src, g, fighter:opt.fighter, v, open, t0: t, end: t + (buf.duration - offset) / rate + .05, e };
    if (opt.pos) {
      const lpf = ctx.createBiquadFilter(), pn = ctx.createPanner();
      lpf.type = 'lowpass'; lpf.frequency.value = Math.min(opt.step?.hz||22000,toneHz(e, opt.d, blocked)); lpf.Q.value = .5;
      pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = field.ref; pn.rolloffFactor = field.rolloff; pn.maxDistance = e.maxDistance;
      setPos(pn, opt.pos[0], opt.pos[1], opt.pos[2]);
      g.connect(lpf); lpf.connect(pn); pn.connect(out);
      rec.blocked = blocked; rec.pn = pn; rec.lpf = lpf; rec.pos = opt.pos;
    } else if (opt.pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner(); sp.pan.value = clamp(opt.pan, -1, 1);
      g.connect(sp); sp.connect(out);
    } else g.connect(out);
    src.onended = () => { const i = voices.indexOf(rec); if (i >= 0) voices.splice(i, 1); try { g.disconnect(); } catch (er) { } };
    if(opt.loop){
      src.loop=true;
      src.start(t,offset%buf.duration);
      rec.end=t+opt.loop;
      src.stop(rec.end);
    }else {
      src.start(t, offset);
      if(opt.fighter && e.id.startsWith('bb_die') && rec.end>t+.55){
        g.gain.setTargetAtTime(0,t+.47,.018);
        src.stop(rec.end=t+.55);
      }
    }
    stats.plays[e.id] = (stats.plays[e.id] || 0) + 1;
    voices.push(rec);
    return rec;
  }
  function limited(e, key) {
    const k = e.id + '|' + (key || 'global'), t = now();
    if (lastPlay[k] && t - lastPlay[k] < e.cooldownMs) return true;
    lastPlay[k] = t;
    return false;
  }

  // Keep the loudest few burning wicks in sync with the arena, even on a late join.
  // One accelerating recording per curse. Seek to the server's remaining
  // time on late joins and on a sudden fuse reduction after taking damage.
  const cursed=new Map();
  function curses(active){
    const e=M.bb_fast, t=ctx?.currentTime||0;
    const current=new Set();
    if(active && canPlay())for(const p of active){
      current.add(p.id);
      const old=cursed.get(p.id);
      if(old && voices.includes(old) && Math.abs(old.until-t-p.left)<.32){
        setPos(old.pn,p.x,p.y,p.z);continue;
      }
      if(old)stopCurse(p.id,old);
      if(!e.bufs[0]){fetchSample(e,0);continue;}
      const rec=voice(e,1,{pos:[p.x,p.y,p.z],d:dist(p.x,p.y,p.z),offset:Math.max(0,p.duration-p.left)});
      if(rec){rec.until=t+p.left;cursed.set(p.id,rec);}
    }
    for(const [id,v] of cursed)if(!current.has(id))stopCurse(id,v);
  }
  function stopCurse(id,v){
    cursed.delete(id);
    const t=ctx.currentTime;
    v.g.gain.setTargetAtTime(0,t,.008);
    v.src.stop(t+.035);
  }
  const burning = new Map();
  function fuses(bombs) {
    const e=M.bomb_fuse, active=[];
    if(bombs && canPlay()) for(const b of bombs.values()){
      if(!(b.fuse>0 && b.fuse<=3) || b.type==='impact') continue;
      const d=dist(b.x,b.y,b.z);
      if(d<e.maxDistance) active.push({b,d});
    }
    // Projected sound positions sit near the lens. Rank by gameplay distance instead.
    const rank=({b,d})=>b.mine?-100:(b.range??d)+b.fuse*2-(burning.has(b.id)?.65:0);
    active.sort((a,b)=>rank(a)-rank(b)); active.length=Math.min(active.length,4);
    for(const [id,v] of burning) if(!active.some(a=>a.b.id===id) || !voices.includes(v)){
      burning.delete(id);
      try{v.g.gain.setTargetAtTime(0,ctx.currentTime,.01);v.src.stop(ctx.currentTime+.05);}catch(_){}
    }
    for(const {b,d} of active){
      const v=burning.get(b.id);
      if(v){setPos(v.pn,b.x,b.y,b.z);continue;}
      if(!e.bufs.some(Boolean)){fetchSample(e,0);break;}
      const rec=voice(e,1,{pos:[b.x,b.y,b.z],d,offset:3-b.fuse,loop:b.fuse});
      if(rec) burning.set(b.id,rec);
    }
  }
  function play(name, vol, pan, rate) {
    const e = M[name];
    if (!e || !canPlay()) return;
    if (vol === undefined) vol = 1;
    if (!(vol >= .02) || limited(e, 'global')) return;
    try { voice(e, vol, { pan: pan || 0, rate }); } catch (er) { }
  }
  // Keep footsteps in the arena bank. Use the same sole impact with a
  // slower, muffled response on cloth and a short, bright tap on ice.
  const steps={
    wood:{rate:.93,hz:5700},tile:{rate:1.15,hz:9600},grass:{rate:.91,hz:2700},
    cloth:{rate:.82,hz:1500},ice:{rate:1.29,hz:14000},snow:{rate:1.07,hz:3200}
  };
  function at(name, x, y, z, vol, key, surface) {
    const e = M[name];
    if (!e || !canPlay()) return;
    if (vol === undefined) vol = 1;
    if (!(vol >= .02)) return;
    let fighter;
    if(key!=null && /^bb_(fall|attack|die|jump|hurt)\d+$/.test(name)){
      fighter=fighterVoices.get(key);
      if(!fighter)fighterVoices.set(key,fighter={});
    }
    if (!e.spatial) { if (!limited(e, key)) try { voice(e, vol, {fighter}); } catch (er) { } return; }
    const d = dist(x, y, z);
    if (!(d <= e.maxDistance) || limited(e, key)) return;
    try { voice(e, vol, { pos: [x, y, z], d, fighter, step:name==='bb_land'?steps[surface]:null }); } catch (er) { }
  }
  // ---------------- taunts: one per player, heard from wherever that player is now ----------------
  const taunting = new Map();
  // pos is null for your own taunt, which plays without a direction
  function taunt(i, key, pos) {
    stopTaunt(key);
    const e = M['taunt' + i];
    if (!e || !canPlay()) return;
    const item = { own: !pos, pos, rec: null, check: 0 }, asked = now();
    taunting.set(key, item);
    const begin = () => {
      if (taunting.get(key) !== item) return;
      // a clip that was still loading joins part way through, in step with everyone else
      const buf = e.bufs[0], offset = (now() - asked) / 1000;
      if (!buf || offset >= buf.duration || !canPlay()) { taunting.delete(key); return; }
      const p = item.pos;
      item.rec = voice(e, item.own ? .8 : 1, item.own ? { offset } : { offset, pos: p.slice(), d: dist(p[0], p[1], p[2]) });
    };
    if (e.bufs[0]) begin(); else fetchSample(e, 0).then(begin);
  }
  function stopTaunt(key) {
    const item = taunting.get(key);
    taunting.delete(key);
    if (item?.rec) try { item.rec.g.gain.setTargetAtTime(0, ctx.currentTime, .02); item.rec.src.stop(ctx.currentTime + .12); } catch (e) { }
  }
  // Called every frame. where(key) gives a player's position, or null once they can no longer taunt.
  function followTaunts(where) {
    for (const [key, item] of taunting) {
      const p = where(key), rec = item.rec;
      if (!p) { stopTaunt(key); continue; }
      item.pos = p;
      if (!rec) continue;
      if (ctx.currentTime > rec.end) { taunting.delete(key); continue; }
      if (item.own) continue;
      rec.pos = p; setPos(rec.pn, p[0], p[1], p[2]);
      if (now() < item.check) continue;
      item.check = now() + 250;
      const d = dist(p[0], p[1], p[2]);
      rec.blocked = occluded(rec.e, p, d);
      rec.v = rec.open * (rec.blocked ? TAUNT_FIELD.wall : 1);
      rec.g.gain.setTargetAtTime(rec.v, ctx.currentTime, .05);
      rec.lpf.frequency.value = toneHz(rec.e, d, rec.blocked);
    }
  }
  // ---------------- machines: loops that follow the game state ----------------
  // Call every frame with everything that should be sounding now: [{ key, name, pos, rate }]. Loops start,
  // change speed and wind down to match, so a late join or a lost event cannot leave one stuck or doubled.
  // They live outside `voices`: a gunfight never steals one, and only the nearest few play.
  const LOOP_PAD = .1; // the clips repeat this much of their cycle at both ends
  const machineLoops = new Map();
  let machineCheck = 0, machineSig = '';
  function glide(m, param, v, t, k) { // skip changes too small to hear
    const last = m.sent.get(param);
    if (last !== undefined && Math.abs(v - last) <= .01 * Math.abs(last)) return;
    m.sent.set(param, v); param.setTargetAtTime(v, t, k);
  }
  function dropLoop(id) {
    const m = machineLoops.get(id);
    machineLoops.delete(id);
    if (m) try { m.src.onended = null; m.src.stop(); m.src.disconnect(); m.g.disconnect(); m.lpf.disconnect(); m.pn.disconnect(); } catch (e) { }
  }
  function silenceMachines() { for (const id of [...machineLoops.keys()]) dropLoop(id); }
  function startLoop(id, want, handover) {
    const e = M[want.name], buf = e.bufs[0], t = ctx.currentTime;
    if (!buf) { if (!stats.failed.includes(e.files[0])) fetchSample(e, 0); return; }
    const src = ctx.createBufferSource(), g = gainNode(0, null), lpf = ctx.createBiquadFilter(), pn = ctx.createPanner();
    src.buffer = buf; src.loop = true; src.loopStart = LOOP_PAD; src.loopEnd = buf.duration - LOOP_PAD;
    src.playbackRate.value = want.rate || 1;
    lpf.type = 'lowpass'; lpf.Q.value = .5; lpf.frequency.value = toneHz(e, want.d, false);
    pn.panningModel = LM.E?.mobile ? 'equalpower' : 'HRTF'; // HRTF for several endless voices is heavy on phones
    pn.distanceModel = 'inverse'; pn.refDistance = FIELD.ref; pn.rolloffFactor = FIELD.rolloff; pn.maxDistance = e.maxDistance;
    setPos(pn, ...want.pos);
    src.connect(g); g.connect(lpf); lpf.connect(pn); pn.connect(bus[e.bus]);
    src.start(t, LOOP_PAD);
    // A finished repair hands over to the running loop while gen_catch plays. Anything else just fades in.
    machineLoops.set(id, { e, src, g, lpf, pn, sent: new Map(), from: handover ? t + 1.1 : t, soft: handover ? .6 : .2, blocked: false, look: 0, quiet: 0 });
    stats.plays[e.id] = (stats.plays[e.id] || 0) + 1;
  }
  function machines(list) {
    if (!ctx) return;
    try { syncMachines(list); } catch (e) { silenceMachines(); }
  }
  function syncMachines(list) {
    if (muted || ctx.state !== 'running') { if (machineLoops.size) silenceMachines(); return; }
    const sig = list.map(w => w.key + w.name).join(), at = now();
    if (sig === machineSig && at < machineCheck) return;
    machineSig = sig; machineCheck = at + 100;
    const t = ctx.currentTime, wanted = new Map();
    const near = list.filter(w => M[w.name]).map(w => ({ ...w, id: w.key + '|' + w.name, d: dist(...w.pos) })).filter(w => w.d < M[w.name].maxDistance);
    // a loop that is already playing keeps its place unless another is clearly closer
    const rank = w => w.d * (machineLoops.get(w.id)?.quiet === 0 ? .85 : 1);
    near.sort((a, b) => rank(a) - rank(b)).slice(0, LM.E?.mobile ? 2 : 4).forEach(w => wanted.set(w.id, w));
    for (const [id, m] of machineLoops) {
      if (wanted.has(id)) continue;
      if (!m.quiet) { // wind down, then let go
        m.quiet = t + 1;
        glide(m, m.g.gain, 0, t, .16);
        if (m.e.id === 'gen_whir') glide(m, m.src.playbackRate, .4, t, .3);
      } else if (t >= m.quiet) dropLoop(id);
    }
    for (const [id, w] of wanted) {
      if (!machineLoops.has(id)) startLoop(id, w, w.name === 'gen_run' && machineLoops.has(w.key + '|gen_whir'));
      const m = machineLoops.get(id);
      if (!m) continue;
      m.quiet = 0;
      if (t >= m.look) { m.look = t + .35; m.blocked = occluded(m.e, w.pos, w.d); }
      const edge = clamp((m.e.maxDistance - w.d) / (m.e.maxDistance * .3), 0, 1); // silent by the time it is cut
      if (t >= m.from) glide(m, m.g.gain, m.e.volume[1] * edge * (m.blocked ? FIELD.wall : 1), t, m.soft);
      glide(m, m.src.playbackRate, w.rate || 1, t, .25);
      glide(m, m.lpf.frequency, toneHz(m.e, w.d, m.blocked), t, .1);
    }
  }
  // A hidden tab stops drawing frames, so nothing would be left to wind the loops down.
  document.addEventListener('visibilitychange', () => { if (document.hidden) silenceMachines(); });

  function listener(x, y, z, yaw, pitch) {
    L.x = +x || 0; L.y = +y || 0; L.z = +z || 0; L.yaw = +yaw || 0; L.pitch = +pitch || 0;
    if (!ctx) return;
    const cp = Math.cos(L.pitch), sp = Math.sin(L.pitch), cy = Math.cos(L.yaw), sy = Math.sin(L.yaw);
    const f = [-sy * cp, sp, -cy * cp], u = [sy * sp, cp, cy * sp], l = ctx.listener;
    try {
      if (l.positionX) {
        l.positionX.value = L.x; l.positionY.value = L.y; l.positionZ.value = L.z;
        l.forwardX.value = f[0]; l.forwardY.value = f[1]; l.forwardZ.value = f[2];
        l.upX.value = u[0]; l.upY.value = u[1]; l.upZ.value = u[2];
      } else { l.setPosition(L.x, L.y, L.z); l.setOrientation(f[0], f[1], f[2], u[0], u[1], u[2]); }
    } catch (e) { }
    for (const v of voices) if (v.lpf && !v.blocked) v.lpf.frequency.value = toneHz(v.e, dist(v.pos[0], v.pos[1], v.pos[2]), false);
  }

  // Environmental sounds use natural pauses between individual clips.
  const places = {
    house:'garden', school:'garden', maple:'garden', mapleffa:'garden', mmbay:'wharf', mmice:'draft', mmport:'wharf', penthouse:'street', penthouseffa:'street', gallery:'draft', galleryffa:'draft', manorhaul:'garden', manorhaulffa:'garden', freight:'boiler', freightffa:'boiler', depotmove:'boiler', depotmoveffa:'boiler', gym:'draft', rooftop:'street', hmaple:'garden', hcrater:'draft', hfrost:'draft', hmelt:'boiler', hneon:'street', hquay:'wharf', htemple:'pines', hclock:'draft', hmesa:'draft', manor:'pines', camp:'pines', farm:'pines',
    shift:'boiler', abbey:'draft', timber:'pines', jclassic:'draft', jmoon:'draft', jvolcano:'boiler', jwinter:'draft', harbor:'wharf', relay:'boiler', yard:'wharf', ship:'wharf', roof:'draft', castle:'draft', sky:'draft', village:'draft', station:'draft',
    depot:'boiler', lava:'boiler', gondola:'draft', grinder:'boiler', ring:'draft', kiln:'boiler', observatory:'draft', mall:'boiler', office:'street', plaza:'street'
  };
  // Pack, filename, gain, minimum and maximum silence in seconds.
  const environments = {
    garden: ['edits','garden',0.089,12,23],
    wharf: ['ctx','amb_draft',.13,11,23],
    street: ['arena','boxDrop',.048,15,31],
    pines: ['ctx','amb_pines',.18,12,27],
    draft: ['ctx','amb_draft',.18,5,12],
    boiler: ['ctx','amb_boiler',.15,6,13],
  };
  const beds = new Map();
  let activeBed;
  function ambience(map, room) {
    if (!ctx) return;
    const name = arenaOnly ? undefined : map === true ? 'pines' : places[map];
    const level = room === 'indoor' || room === 'hall' ? .42 : 1;
    const t = ctx.currentTime;
    if (activeBed) {
      const old = activeBed;
      if (old.name === name) {
        if (old.level !== level) old.g.gain.setTargetAtTime(level * old.gain, t, .35);
        old.level = level;
        return;
      }
      activeBed = null;
      clearTimeout(old.timer);
      old.g.gain.setTargetAtTime(0, t, .08);
      if (old.src) old.src.stop(t + .4);
      else old.g.disconnect();
    }
    if (!name) return;
    const [pack,file,gain,minGap,maxGap] = environments[name];
    const bed = activeBed = {name,level,gain,g:gainNode(gain*level,bus.ambience)};
    const url = clip(pack,file);
    if (!beds.has(name)) beds.set(name,fetchAB(url).then(decode));
    beds.get(name).then(buffer => {
      function playOnce() {
        if (activeBed !== bed) return;
        const src = bed.src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(bed.g);
        src.onended = () => {
          src.disconnect();
          bed.src = null;
          if (activeBed !== bed) { bed.g.disconnect(); return; }
          bed.timer = setTimeout(playOnce,rnd(minGap,maxGap)*1000);
        };
        src.start();
      }
      // Leave space for the round announcement.
      bed.timer = setTimeout(playOnce,map===true ? 0 : rnd(1800,4600));
    }).catch(() => {
      beds.delete(name); bed.g.disconnect();
      if (!stats.failed.includes(url)) stats.failed.push(url);
    });
  }

  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem('lm-mute', muted ? '1' : '0'); } catch (e) { }
    if (master) master.gain.setTargetAtTime(muted ? 0 : VOL.master, ctx.currentTime, .02);
  }
  function setVol(b, v) {
    if (!(b in VOL)) return;
    VOL[b] = clamp(+v || 0, 0, 1);
    try { localStorage.setItem('lm-vol', JSON.stringify(VOL)); } catch (e) { }
    if (!ctx) return;
    const node = b === 'master' ? master : bus[b];
    if (node && !(b === 'master' && muted)) node.gain.setTargetAtTime(VOL[b], ctx.currentTime, .02);
  }
  function getVol(b) { return VOL[b]; }
  function resetSound() {
    init();
    for (const k of BUSES) setVol(k,defaults[k]);
    setMuted(false);
    play('go');
  }

  // ---------------- hidden soundboard (#soundboard) ----------------
  let sb = null, sbTimer = 0, orbitA = 0;
  function orbit(id) {
    const e = M[id];
    if (!e || !canPlay()) return;
    const R0 = 6, h = () => [L.x + Math.sin(orbitA) * R0, L.y, L.z + Math.cos(orbitA) * R0];
    if (!e.spatial) { voice(e, 1, {}); return; }
    const first = voice(e, 1, { pos: h(), d: R0 });
    if (first.end - first.t0 > .7) {   // long sound: move it around the listener while it plays
      const t0 = now(), len = (first.end - first.t0) * 1000;
      const step = () => {
        const k = (now() - t0) / len;
        if (k > 1 || voices.indexOf(first) < 0) return;
        orbitA += .05; setPos(first.pn, ...h());
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    } else {          // short sound: repeat it at 8 points round the circle
      for (let i = 1; i < 8; i++) setTimeout(() => { orbitA += Math.PI / 4; if (canPlay()) voice(e, 1, { pos: h(), d: R0 }); }, i * 260);
    }
  }
  function css(el, s) { el.style.cssText = s; return el; }
  function mk(tag, s, txt, parent) { const el = css(document.createElement(tag), s || ''); if (txt != null) el.textContent = txt; if (parent) parent.appendChild(el); return el; }
  function openSB() {
    if (sb || !document.body) return;
    const panel = 'background:#1b2430;border:1px solid #334155;border-radius:6px;padding:12px;margin:0 0 12px';
    sb = mk('div', 'position:fixed;inset:0;z-index:2147483000;background:rgba(9,13,20,.96);color:#dbe4ee;font:13px/1.4 ui-monospace,"JetBrains Mono",Consolas,monospace;overflow:auto;padding:16px 18px 40px', null, document.body);
    sb.id = 'lm-soundboard';
    ['keydown', 'keyup', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'wheel', 'touchstart', 'touchend', 'contextmenu'].forEach(ev => sb.addEventListener(ev, e => e.stopPropagation()));
    const top = mk('div', 'display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:12px', null, sb);
    mk('div', 'font-size:18px;font-weight:700;color:#fff;letter-spacing:.05em', 'LARPMOD SOUNDBOARD', top);
    const st = mk('div', 'color:#94a3b8;flex:1', 'click any sound to start audio', top);
    const x = mk('button', 'background:#334155;color:#fff;border:1px solid #475569;border-radius:4px;width:34px;height:34px;font:700 18px monospace;cursor:pointer', 'X', top);
    x.title = 'Close'; x.onclick = closeSB;
    const ctl = mk('div', panel + ';display:flex;flex-wrap:wrap;gap:16px 22px;align-items:center', null, sb);
    BUSES.forEach(b => {
      const w = mk('label', 'display:flex;align-items:center;gap:8px', null, ctl);
      mk('span', 'width:68px;color:#cbd5e1', b, w);
      const r = mk('input', 'width:120px;accent-color:#f59e0b', null, w);
      r.type = 'range'; r.min = 0; r.max = 1; r.step = .01; r.value = VOL[b];
      const o = mk('span', 'width:34px;color:#94a3b8', Math.round(VOL[b] * 100) + '', w);
      r.oninput = () => { setVol(b, +r.value); o.textContent = Math.round(VOL[b] * 100) + ''; };
    });
    const rw = mk('label', 'display:flex;align-items:center;gap:8px', null, ctl);
    mk('span', 'color:#cbd5e1', 'room', rw);
    const sel = mk('select', 'background:#0f172a;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:3px 6px;font:inherit', null, rw);
    Object.keys(ROOMS).forEach(k => { const op = mk('option', '', k, sel); op.value = k; });
    sel.value = roomKind; sel.onchange = () => { init(); room(sel.value); };
    const ow = mk('label', 'display:flex;align-items:center;gap:8px;cursor:pointer', null, ctl);
    const cb = mk('input', 'accent-color:#f59e0b', null, ow); cb.type = 'checkbox';
    mk('span', 'color:#cbd5e1', '3D orbit', ow);
    const amb = mk('button', 'background:#0f172a;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:4px 10px;font:inherit;cursor:pointer', 'ambience off', ctl);
    amb.onclick = () => { init(); const on = amb.textContent.endsWith('off'); ambience(on); amb.textContent = 'ambience ' + (on ? 'on' : 'off'); };
    const groups = {};
    MANIFEST.forEach(e => (groups[e.bus] = groups[e.bus] || []).push(e));
    Object.keys(groups).forEach(g => {
      const p = mk('div', panel, null, sb);
      mk('div', 'color:#f59e0b;font-weight:700;margin-bottom:8px;letter-spacing:.08em', g.toUpperCase() + ' (' + groups[g].length + ')', p);
      const grid = mk('div', 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px', null, p);
      groups[g].forEach(e => {
        const b = mk('button', 'text-align:left;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:4px;padding:6px 8px;font:inherit;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', null, grid);
        b.dataset.id = e.id;
        const tn = e.id.startsWith('taunt') ? ' ' + (TAUNT_NAMES[+e.id.slice(5)] || '') : '';
        b.textContent = e.id + tn + ' ·' + e.files.length + (e.spatial ? '' : ' 2D');
        b.title = e.files.join(', ');
        b.onclick = () => {
          init();
          if (cb.checked) orbit(e.id); else if (canPlay()) voice(e, 1, {});
          b.style.borderColor = '#f59e0b'; setTimeout(() => { b.style.borderColor = '#334155'; }, 250);
        };
      });
    });
    const upd = () => {
      if (!sb) return;
      st.textContent = ctx ? `audio ${ctx.state} · samples ${stats.loaded}/${stats.total}` + (stats.failed.length ? ` · ${stats.failed.length} missing` : '') + ` · voices ${voices.length} / late ${stats.late} · room ${roomKind}` : 'click any sound to start audio';
      if (sel.value !== roomKind) sel.value = roomKind;
      sb.querySelectorAll('button[data-id]').forEach(b => { const e = M[b.dataset.id]; b.style.color = e.bufs.some(Boolean) ? '#e2e8f0' : '#fca5a5'; });
    };
    upd(); sbTimer = setInterval(upd, 400);
  }
  function closeSB() {
    if (sb) { sb.remove(); sb = null; clearInterval(sbTimer); }
    if (location.hash === '#soundboard') { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } }
  }
  function checkHash() { if (location.hash === '#soundboard') openSB(); else if (sb) closeSB(); }
  window.addEventListener('hashchange', checkHash);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checkHash); else checkHash();

  // Adds a cue at run time, for modes that bring their own sounds (see src/brawl/audio.js).
  // def: { files: [urls], fallback: an existing cue id, fallbackGain, gain, jitter, spatial, range, cooldown, bus }
  function define(id, def) {
    const g = def.gain === undefined ? .7 : def.gain, j = def.jitter === undefined ? .1 : def.jitter;
    const e = {
      id, files: (def.files || []).slice(), volume: [g * .9, g], pitch: [1 - j, 1 + j], spatial: def.spatial !== false,
      maxDistance: def.range || 40, cooldownMs: def.cooldown === undefined ? 40 : def.cooldown, bus: def.bus || 'sfx',
      fallback: def.fallback || '', fallbackGain: def.fallbackGain || 1,
    };
    Object.defineProperties(e, { bufs: { value: [], writable: true }, last: { value: -1, writable: true } });
    const old = M[id];
    if (old) MANIFEST.splice(MANIFEST.indexOf(old), 1);
    MANIFEST.push(e); M[id] = e;
    if (ctx) e.files.forEach((_, i) => fetchSample(e, i));
    return e;
  }
  // Points a defined cue at new files (for example once an external sound file appears) and loads them.
  function setFiles(id, files) {
    const e = M[id];
    if (!e) return;
    files.forEach(f => samples.delete(f));
    stats.failed = stats.failed.filter(f => files.indexOf(f) < 0);
    e.files = files.slice(); e.bufs = []; e.last = -1;
    if (ctx) e.files.forEach((_, i) => fetchSample(e, i));
  }

  LM.sfx = {
    define, setFiles,
    init, play, at, stopFighter, bombMode, arenaMix, deafen, fuses, curses, taunt, followTaunts, machines, listener, room, ambience, setMuted, isMuted: () => muted, setVol, getVol, resetSound,
    TAUNT_NAMES, taunts: TAUNT_NAMES.length, has: name => !!M[name],
    // extras for tools and tests
    manifest: MANIFEST, rooms: Object.keys(ROOMS),
    bedFiles: Object.values(environments).map(([pack,file])=>clip(pack,file)),
    status: () => ({ state: ctx ? ctx.state : 'none', loaded: stats.loaded, total: stats.total, failed: stats.failed.slice(), plays: {...stats.plays}, late: stats.late, voices: voices.length, machines: [...machineLoops].filter(([, m]) => !m.quiet).map(([id]) => id), room: roomKind }),
  };
})();
