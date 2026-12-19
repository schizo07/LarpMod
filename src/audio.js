// Kenney originals and edited samples. See SOUND_CREDITS.md for sources.
(function () {
  'use strict';
  const LM = window.LM = window.LM || {};
  const BANK = 'audio/kenney/';
  const TAUNT_NAMES = ['Cover me', 'Medic', 'Reloading', 'Fire in the hole', 'Get down', 'Go go go',
    'Watch my back', 'Call for backup', 'Prepare yourself', 'Flawless victory', 'Combo breaker', 'Fight'];

  // Cue, pack, filenames, gain, pitch variation, 3D, range, cooldown, bus.
  // Voiceover Pack organizes clips by speaker. Other Kenney packs use an Audio folder.
  function clip(pack, file) {
    if (pack === 'edits') return 'audio/edits/' + file + '.ogg';
    return BANK + pack + (pack === 'voiceover-pack' ? '/' : '/Audio/') + file + '.ogg';
  }
  const ROWS = [
    ['shot', 'edits', 'shot', 0.84, 0.025, 1, 90, 25, 'sfx'],
    ['smg', 'edits', 'smg1 smg2 smg3', 0.42, 0.027, 1, 80, 25, 'sfx'],
    ['shotgun', 'edits', 'shotgun', 0.61, 0.018, 1, 90, 40, 'sfx'],
    ['revolver', 'edits', 'revolver', 0.86, 0.018, 1, 95, 40, 'sfx'],
    ['swap', 'rpg-audio', 'beltHandle1 beltHandle2 clothBelt', 0.78, 0.08, 1, 15, 80, 'sfx'],
    ['hit', 'impact-sounds', 'impactPunch_medium_000 impactPunch_medium_001 impactPunch_medium_002', 0.4, 0.08, 1, 30, 30, 'sfx'],
    ['click', 'ui-audio', 'click1 click2 click3', 0.81, 0.08, 1, 15, 30, 'sfx'],
    ['smg_reload', 'edits', 'smg_reload', 0.51, 0.02, 1, 20, 300, 'sfx'],
    ['pump_reload', 'edits', 'pump_reload', 0.54, 0.018, 1, 20, 300, 'sfx'],
    ['reload', 'edits', 'reload', 0.54, 0.02, 1, 20, 300, 'sfx'],
    ['revolver_reload', 'edits', 'revolver_reload', 0.55, 0.02, 1, 20, 300, 'sfx'],
    ['dryfire', 'ui-audio', 'switch12 switch13 switch14', 0.77, 0.10, 1, 15, 60, 'sfx'],
    ['beep', 'edits', 'beep', 0.51, 0, 1, 45, 60, 'sfx'],
    ['countdown', 'edits', 'countdown', 0.61, 0, 1, 45, 40, 'sfx'],
    ['boom', 'edits', 'boom', 0.63, 0.03, 1, 90, 150, 'sfx'],
    ['blast', 'edits', 'blast', 0.6, 0.025, 1, 130, 200, 'sfx'],
    ['ring', 'impact-sounds', 'impactBell_heavy_004', 0.21, 0.06, 0, 45, 500, 'ui'],
    ['blind', 'edits', 'blind', 0.43, 0.02, 0, 45, 500, 'ui'],
    ['bounce', 'impact-sounds', 'impactTin_medium_000 impactTin_medium_001 impactTin_medium_002', 0.60, 0.10, 1, 35, 50, 'sfx'],
    ['pass', 'rpg-audio', 'cloth1 cloth2 cloth3', 0.71, 0.08, 1, 35, 60, 'sfx'],
    ['swing', 'edits', 'swing1 swing2', 0.62, 0.09, 1, 22, 50, 'sfx'],
    ['stab', 'rpg-audio', 'knifeSlice knifeSlice2', 0.55, 0.08, 1, 25, 60, 'sfx'],
    ['heart', 'edits', 'heart', 0.33, 0.018, 0, 45, 150, 'sfx'],
    ['pick', 'casino-audio', 'chip-lay-1 chip-lay-2 chip-lay-3', 0.56, 0.06, 1, 30, 60, 'sfx'],
    ['install', 'ui-audio', 'switch18', 0.80, 0.06, 1, 40, 150, 'sfx'],
    ['gate', 'rpg-audio', 'doorOpen_2', 0.87, 0.06, 1, 80, 500, 'sfx'],
    ['sense', 'rpg-audio', 'creak2', 0.63, 0.06, 0, 45, 300, 'sfx'],
    ['win', 'voiceover-pack', 'Female/you_win', 0.66, 0, 0, 45, 500, 'ui'],
    ['lose', 'voiceover-pack', 'Female/you_lose', 0.59, 0, 0, 45, 500, 'ui'],
    ['go', 'voiceover-pack', 'Female/go', 0.58, 0, 0, 45, 200, 'ui'],
    ['tick', 'interface-sounds', 'tick_001 tick_002 tick_004', 0.74, 0.08, 0, 45, 40, 'ui'],
    ['step_carpet', 'impact-sounds', 'footstep_carpet_000 footstep_carpet_001 footstep_carpet_002 footstep_carpet_003 footstep_carpet_004', 0.39, 0.05, 1, 21, 60, 'sfx'],
    ['step_wood', 'impact-sounds', 'footstep_wood_000 footstep_wood_001 footstep_wood_002 footstep_wood_003 footstep_wood_004', 0.45, 0.10, 1, 25, 60, 'sfx'],
    ['step_metal', 'edits', 'step_metal1 step_metal2 step_metal3 step_metal4 step_metal5', 0.39, 0.05, 1, 28, 60, 'sfx'],
    ['step_concrete', 'impact-sounds', 'footstep_concrete_000 footstep_concrete_001 footstep_concrete_002 footstep_concrete_003 footstep_concrete_004', 0.59, 0.10, 1, 25, 60, 'sfx'],
    ['step_grass', 'impact-sounds', 'footstep_grass_000 footstep_grass_001 footstep_grass_002 footstep_grass_003 footstep_grass_004', 0.49, 0.12, 1, 22, 60, 'sfx'],
    ['step_tile', 'rpg-audio', 'footstep00 footstep01 footstep03 footstep05 footstep06', 0.47, 0.10, 1, 25, 60, 'sfx'],
    ['land', 'edits', 'land1 land2 land3', 0.49, 0.05, 1, 30, 100, 'sfx'],
    ['impact_wood', 'impact-sounds', 'impactWood_medium_000 impactWood_medium_001 impactWood_medium_002', 0.46, 0.10, 1, 35, 25, 'sfx'],
    ['impact_metal', 'impact-sounds', 'impactMetal_light_000 impactMetal_light_001 impactMetal_light_002', 0.42, 0.10, 1, 40, 25, 'sfx'],
    ['impact_concrete', 'edits', 'impact_concrete1 impact_concrete2 impact_concrete3', 0.39, 0.075, 1, 35, 25, 'sfx'],
    ['impact_flesh', 'impact-sounds', 'impactPunch_heavy_000 impactPunch_heavy_001 impactPunch_heavy_002', 0.39, 0.10, 1, 30, 25, 'sfx'],
    ['thud', 'impact-sounds', 'impactWood_heavy_000 impactWood_heavy_001 impactWood_heavy_002', 0.67, 0.08, 1, 40, 60, 'sfx'],
    ['die', 'impact-sounds', 'impactSoft_heavy_002 impactSoft_heavy_003', 0.37, 0.08, 1, 40, 100, 'sfx'],
    ['flatline', 'edits', 'flatline', 0.42, 0, 0, 45, 1000, 'sfx'],
    ['ui_tick', 'interface-sounds', 'click_002 click_003 click_004', 0.5, 0.06, 0, 45, 25, 'ui'],
    ['ui_hover', 'interface-sounds', 'click_001 click_005', 0.18, 0.06, 0, 45, 40, 'ui'],
    ['ui_confirm', 'interface-sounds', 'toggle_004', 0.48, 0.06, 0, 45, 80, 'ui'],
    ['ui_error', 'edits', 'ui_error', 0.32, 0, 0, 45, 150, 'ui'],
    ['chat_pop', 'edits', 'chat_pop', 0.31, 0.02, 0, 45, 60, 'ui'],
    ['hitmarker', 'impact-sounds', 'impactGeneric_light_000 impactGeneric_light_001 impactGeneric_light_002', 0.52, 0.08, 0, 45, 30, 'ui'],
    ['knife_throw', 'edits', 'knife_throw', 0.62, 0.07, 1, 30, 60, 'sfx'],
    ['knife_hit', 'impact-sounds', 'impactWood_heavy_003 impactWood_heavy_004', 0.66, 0.08, 1, 35, 40, 'sfx'],
    ['clue', 'casino-audio', 'chips-collide-1 chips-collide-2', 0.96, 0.06, 1, 30, 150, 'sfx'],
    ['clue_done', 'rpg-audio', 'handleCoins', 0.81, 0.06, 0, 45, 500, 'ui'],
    ['flashlight_click', 'ui-audio', 'switch7 switch9 switch28', 0.62, 0.10, 1, 15, 60, 'sfx'],
    ['flashlight_flicker', 'edits', 'flashlight_flicker1 flashlight_flicker2', 0.29, 0.04, 1, 20, 120, 'sfx'],
    ['spotted', 'voiceover-pack', 'Male/war_look_out', 0.64, 0, 0, 45, 1500, 'sfx'],
    ['shove', 'impact-sounds', 'impactSoft_medium_000 impactSoft_medium_001 impactSoft_medium_002', 0.70, 0.08, 1, 30, 80, 'sfx'],
    ['trap_spike', 'edits', 'trap_spike', 0.59, 0.05, 1, 50, 150, 'sfx'],
    ['trap_fire', 'edits', 'trap_fire', 0.55, 0.05, 1, 50, 300, 'sfx'],
    ['trap_crush', 'edits', 'trap_crush', 0.63, 0.045, 1, 60, 200, 'sfx'],
    ['trap_push', 'edits', 'trap_push', 0.58, 0.05, 1, 50, 150, 'sfx'],
    ['smoke', 'edits', 'smoke', 0.49, 0.055, 1, 35, 200, 'sfx'],
    ['dash', 'edits', 'dash', 0.52, 0.06, 1, 30, 100, 'sfx'],
    ['decoy', 'edits', 'decoy', 0.49, 0.05, 1, 35, 100, 'sfx'],
    ['disguise', 'edits', 'disguise', 0.49, 0.06, 1, 25, 200, 'sfx'],
    ['round_start', 'voiceover-pack', 'Female/ready', 0.72, 0, 0, 45, 1000, 'ui'],
    ['round_end', 'voiceover-pack', 'Female/time_over', 0.88, 0, 0, 45, 1000, 'ui'],
    ['taunt0', 'voiceover-pack', 'Male/war_cover_me', 0.58, 0, 1, 45, 250, 'taunts'],
    ['taunt1', 'voiceover-pack', 'Female/war_medic', 0.58, 0, 1, 45, 250, 'taunts'],
    ['taunt2', 'voiceover-pack', 'Male/war_reloading', 0.58, 0, 1, 45, 250, 'taunts'],
    ['taunt3', 'voiceover-pack', 'Female/war_fire_in_the_hole', 0.49, 0, 1, 45, 250, 'taunts'],
    ['taunt4', 'voiceover-pack', 'Male/war_get_down', 0.58, 0, 1, 45, 250, 'taunts'],
    ['taunt5', 'voiceover-pack', 'Female/war_go_go_go', 0.58, 0, 1, 45, 250, 'taunts'],
    ['taunt6', 'voiceover-pack', 'Male/war_watch_my_back', 0.58, 0, 1, 45, 250, 'taunts'],
    ['taunt7', 'voiceover-pack', 'Female/war_call_for_backup', 0.58, 0, 1, 45, 250, 'taunts'],
    ['taunt8', 'voiceover-pack-fighter', 'prepare_yourself', 0.49, 0, 1, 45, 250, 'taunts'],
    ['taunt9', 'voiceover-pack-fighter', 'flawless_victory', 0.58, 0, 1, 45, 250, 'taunts'],
    ['taunt10', 'voiceover-pack-fighter', 'combo_breaker', 0.58, 0, 1, 45, 250, 'taunts'],
    ['taunt11', 'voiceover-pack-fighter', 'fight', 0.58, 0, 1, 45, 250, 'taunts'],
  ];
  const MANIFEST = ROWS.map(([id,pack,names,gain,jitter,spatial,maxDistance,cooldownMs,bus]) => ({
    id, files: names.split(' ').map(n => clip(pack,n)),
    volume: [gain*.9,gain], pitch: [1-jitter,1+jitter],
    spatial: !!spatial, maxDistance, cooldownMs, bus,
  }));
  const M = {};
  MANIFEST.forEach(e => { M[e.id] = e; Object.defineProperties(e, { bufs: { value: [], writable: true }, last: { value: -1, writable: true } }); });

  const BUSES = ['master', 'sfx', 'ui', 'ambience', 'taunts'];
  const VOL = { master: .85, sfx: 1, ui: .8, ambience: .8, taunts: .9 };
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
    try { build(); } catch (e) { try { ctx.close(); } catch (e2) { } ctx = null; return; }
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
    bus.ui = gainNode(VOL.ui, master);
    bus.ambience = gainNode(VOL.ambience, master);
    bus.taunts = gainNode(VOL.taunts, master);
    bus.taunts.connect(gainNode(.5, revIn));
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
  function fetchAB(url) {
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
        e.bufs[i] = buffer;
        stats.loaded++;
      }, () => { stats.failed.push(file); }));
    }
    return samples.get(file);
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
    const priority = ([e,i]) => i ? 3 : e.id.startsWith('ui_') ? 0 : e.bus === 'taunts' ? 1 : 2;
    q.sort((a,b) => priority(a) - priority(b));
    stats.total = q.length;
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
  function cutoff(d, maxD) { return 18000 * Math.pow(1500 / 18000, clamp(d / maxD, 0, 1)); }
  function dist(x, y, z) { const dx = x - L.x, dy = y - L.y, dz = z - L.z; return Math.sqrt(dx * dx + dy * dy + dz * dz); }
  function setPos(pn, x, y, z) {
    if (pn.positionX) { pn.positionX.value = x; pn.positionY.value = y; pn.positionZ.value = z; } else pn.setPosition(x, y, z);
  }
  function reap(t) { for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < t) voices.splice(i, 1); }
  function steal(t) {   // drop the voice with least remaining loudness (quiet and/or nearly finished)
    let best = -1, bs = 1e9;
    voices.forEach((v, i) => { const s = v.v * Math.max(0, 1 - (t - v.t0) / (v.end - v.t0)); if (s < bs) { bs = s; best = i; } });
    if (best < 0) return;
    const v = voices.splice(best, 1)[0];
    try { v.g.gain.setTargetAtTime(0, t, .01); v.src.stop(t + .06); } catch (e) { }
  }
  function voice(e, vol, opt) {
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
      const deadline = e.bus === 'taunts' && !opt.pos ? 1800 : e.bus === 'ui' ? 180 : 105;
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
    const rate = rnd(e.pitch[0], e.pitch[1]);
    src.playbackRate.value = rate;
    const blocked = opt.pos && opt.d > 3 && opt.d < 55 && LM.E?.world() && !LM.E.los([L.x,L.y,L.z],opt.pos);
    const v = vol * (blocked ? .54 : 1) * rnd(e.volume[0], e.volume[1]), g = gainNode(v, null);
    src.connect(g);
    const out = bus[e.bus] || bus.sfx, rec = { src, g, v, t0: t, end: t + buf.duration / rate + .05, e };
    if (opt.pos) {
      const lpf = ctx.createBiquadFilter(), pn = ctx.createPanner();
      lpf.type = 'lowpass'; lpf.frequency.value = blocked ? 1450 : cutoff(opt.d, e.maxDistance); lpf.Q.value = .5;
      pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = 2; pn.rolloffFactor = 1.2; pn.maxDistance = e.maxDistance;
      setPos(pn, opt.pos[0], opt.pos[1], opt.pos[2]);
      g.connect(lpf); lpf.connect(pn); pn.connect(out);
      rec.blocked = blocked; rec.pn = pn; rec.lpf = lpf; rec.pos = opt.pos;
    } else if (opt.pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner(); sp.pan.value = clamp(opt.pan, -1, 1);
      g.connect(sp); sp.connect(out);
    } else g.connect(out);
    src.onended = () => { const i = voices.indexOf(rec); if (i >= 0) voices.splice(i, 1); try { g.disconnect(); } catch (er) { } };
    src.start(t);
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

  function play(name, vol, pan) {
    const e = M[name];
    if (!e || !canPlay()) return;
    if (vol === undefined) vol = 1;
    if (!(vol >= .02) || limited(e, 'global')) return;
    try { voice(e, vol, { pan: pan || 0 }); } catch (er) { }
  }
  function at(name, x, y, z, vol, key) {
    const e = M[name];
    if (!e || !canPlay()) return;
    if (vol === undefined) vol = 1;
    if (!(vol >= .02)) return;
    if (!e.spatial) { if (!limited(e, key)) try { voice(e, vol, {}); } catch (er) { } return; }
    const d = dist(x, y, z);
    if (!(d <= e.maxDistance) || limited(e, key)) return;
    try { voice(e, vol, { pos: [x, y, z], d }); } catch (er) { }
  }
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
    for (const v of voices) if (v.lpf && !v.blocked) v.lpf.frequency.value = cutoff(dist(v.pos[0], v.pos[1], v.pos[2]), v.e.maxDistance);
  }

  // Environmental sounds use natural pauses between individual clips.
  const places = {
    house:'garden', school:'garden', manor:'pines', camp:'pines', farm:'pines',
    tideway:'wharf', gorge:'draft', scrapyard:'wharf', crusher:'boiler', harbor:'wharf', relay:'boiler', yard:'wharf', ship:'wharf', roof:'draft', castle:'draft', sky:'draft',
    depot:'boiler', lava:'boiler', mall:'boiler', office:'street', plaza:'street'
  };
  // Pack, filename, gain, minimum and maximum silence in seconds.
  const environments = {
    garden: ['edits','garden',0.089,12,23],
    wharf: ['rpg-audio','creak1',.13,11,23],
    street: ['rpg-audio','doorClose_4',.048,15,31],
    pines: ['rpg-audio','creak3',.14,12,27],
    draft: ['edits','draft',0.092,5,12],
    boiler: ['edits','boiler',0.068,6,13],
  };
  const beds = new Map();
  let activeBed;
  function ambience(map, room) {
    if (!ctx) return;
    const name = map === true ? 'pines' : places[map];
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
    init, play, at, listener, room, ambience, setMuted, isMuted: () => muted, setVol, getVol,
    TAUNT_NAMES, taunts: TAUNT_NAMES.length, has: name => !!M[name],
    // extras for tools and tests
    manifest: MANIFEST, rooms: Object.keys(ROOMS),
    status: () => ({ state: ctx ? ctx.state : 'none', loaded: stats.loaded, total: stats.total, failed: stats.failed.slice(), plays: {...stats.plays}, late: stats.late, voices: voices.length, room: roomKind }),
  };
})();
