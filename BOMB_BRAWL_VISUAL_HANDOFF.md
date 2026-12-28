# Update

The following is a historical brief. The first clay character and arena pass, warmup selection, frozen shell alignment and fuse sparks are now implemented. The fall scream and kill pump were removed.

﻿# Bomb Brawl visual pass handoff

## Next request

Do the art personally. Start with the owner's art direction in C:/Users/opsha/Downloads/LarpMod-Art-Handoff/ART_HANDOFF.md and the Bomb Brawl reference images in the original conversation. The current arenas feel dull. Aim for a lively tabletop fantasy world with tactile, hand-shaped clay, expressive fighters and bright, readable action from the fixed high camera. Use original shapes, characters and layouts. Keep the existing multiplayer rules, controls and hitboxes. The owner paused before this visual pass began.

## Current working tree

Changes are local and uncommitted, including an earlier art pass, first-round controls and ragdoll work. Preserve them. The earlier pass added scenery to nine arenas, fixed mirrored ramp winding, and added joint animation for tumbling and recovery. Those are the baseline. No new clay character or fantasy environment pass was completed in the latest turn.

Latest completed work includes the following.

- src/jenga/props.js fixes the giant black X in the launcher camera. A stripe passed a hex color as its depth. tests/jenga-view.js now checks launcher bounds. Keep the actual tower cables.
- src/audio.js schedules the scream 170 ms after confirmed falls. Its clip lasts 1.22 s with a 95 ms fade. Scream and personal kill pump gains are now .43 and .32. tools/taunt-audio.py and audio/taunts contain the edits. tools/fuse-audio.py builds audio/ctx/bomb_fuse.ogg from the supplied CTX crackle loop. The active fuse mix follows up to four bombs, picks up partway through a fuse, and stops when cleared. src/bomb/client.js no longer substitutes a UI tick for ignition. Curse countdown ticks are intentional. Keep SOUND_CREDITS.md, audio/local-bank.js and index.html together. Run node tools/local-audio.js after changing audio assets.
- src/bomb/sim.js banks angular travel and run speed for stronger turning punches with lateral knockback. Ordinary hits retain the earlier reduced force. Frozen players now topple, slide and can fall off ledges. Curse contact detonates even with a shield. Regression cases in tests/bomb.js cover these changes.

## Recommended order

1. Fix the visible ice mismatch first. In src/bomb/view.js V.man currently parents the ice cube to g while the body rotates under tilt. Attach the shell to tilt, match fighter scale, and center it on the body. In src/bomb/client.js tumble, hold a compact fixed pose while frozen so wrists and feet stay inside the moving shell. Restore normal limb simulation on thaw. Verify the shell follows a sliding fighter on slopes and vanishes on shatter. The physics already work.
2. Prototype one character at actual match scale. V.man currently recolors E.makeChar and adds stripes. Give Bomb Brawl its own rounded rig using LM.Brawl.Clay from src/brawl/look.js. Try original little hooded creatures with chunky mitts, oversized boots, inset eyes, contrasting cheek and brow shapes, soft ears and a fluttering scarf. Vary silhouettes while preserving team colors and keeping foes distinct. Keep the rig compatible with E.animChar in src/core.js and drawMen/tumble in src/bomb/client.js. Preserve body, waist, torso, neck, armL/R, elbL/R, legL/R, kneeL/R, ph, mv, run, air and the existing power-up meshes. Cache shared geometry. Keep other modes untouched.
3. Add anticipatory crouch, launch stretch, landing squash, lean into turns, follow-through, blink and idle weight shifts. Drive poses from interpolated movement, yaw change, punch and throw timers. Keep host physics authoritative. Add fuse-tip sparks and a warm glow matching the new rising crackle. Resize labels only if necessary.
4. Prototype bbyard and bbisles before applying materials everywhere. In src/bomb/view.js use Blocks.add/solid/meshes, around, dress and V.stage. Round the chamfers with softened normals, add gentle molded imperfections, subtle fingerprint grain and contact shadows. Replace the dark empty spaces with layered, softly lit scenery below the deck. Try candy-colored cloud banks, giant flowers, luminous mushrooms or floating toy islands. Keep hazards and holes unmistakable. Use warm key light and colored shadow fill in SKY in src/bomb/arenas.js. Keep ramp winding and the exact playable top surfaces. Protect the camera framing on narrow screens.
5. Carry distinct motifs through bbyard, bbisles, bbrink, bbtable, bbfrost, bbquilt, bbcross, bbswitch and bbloop. Preserve sports markings and goals. Batch static details and dispose map-specific resources through V.dispose. Compare real match views on desktop and mobile, including a crowded eight-player round.

## Verification

Passed after the latest changes: node tests/audio.js, node tests/bomb.js, node tests/bomb-mode.js and node tests/jenga-view.js with Three r128. The earlier full client suite passed before the newest audio/physics edits. Rerun node tests/client.js with the Three file path and bomb as the last argument, then all modes without bomb. For Jenga use the same Three file path. Previous session used these PowerShell variables if they still exist.

    $env:NODE_PATH="$env:TEMP\lm_base\rapier\node_modules"
    $three="$env:TEMP\bb25d6dc-6082-4342-9383-20c7fd4323e7\three.js"
    node tests/client.js $three bomb
    node tests/jenga-view.js $three

No live multiplayer, listening or rendered in-game visual review was completed for these latest changes. Check scream timing and stacked fuse loudness by ear. Prior offline geometry renders omitted textures, lighting and transparent effects.
