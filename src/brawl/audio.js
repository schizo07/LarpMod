// Wobble Royale sound hook-up. Adds the brawl cues from BrawlAssetManifest.js to the shared LarpMod
// sound engine (src/audio.js) and plays the physics sound events with impact-scaled volume, ±10%
// pitch and a 3D position. A cue uses its stand-in sound until sfx/brawl/{id}.ogg or .wav exists.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const B = LM.Brawl = LM.Brawl || {};
  let watcher = null;
  const found = {};

  B.audio = {
    init(opt) {
      opt = opt || {};
      const A = B.ASSETS, S = LM.sfx;
      if (!S || !S.define) return;
      for (const e of A.sfx) S.define(e.id, { files: [], fallback: e.fallback, gain: e.gain, jitter: .1, range: e.range, cooldown: e.cooldown, bus: e.bus, spatial: e.bus !== 'ui' });
      if (opt.probe === false) return;
      // look for the real files: .ogg first, then .wav
      watcher = new B.Watcher(opt.poll === false ? 0 : A.pollMs);
      for (const e of A.sfx) A.sfxExt.forEach((ext, k) => {
        const url = A.sfxDir + e.id + ext;
        watcher.watch(url, () => {
          if (found[e.id] !== undefined && found[e.id] < k) return;   // an .ogg already won
          found[e.id] = k;
          S.setFiles(e.id, [url + '?v=' + Date.now()]);
        });
      });
      watcher.start();
    },
    // Plays one sound event from the simulation: { id, x, y, z, v } with v in 0..1.
    play(e, key) {
      const S = LM.sfx;
      if (!S) return;
      S.at(e.id, e.x, e.y, e.z, .35 + .65 * (e.v === undefined ? 1 : e.v), key);
    },
    found: () => Object.keys(found).length,
    stop() { if (watcher) watcher.stop(); },
  };
})(window);
