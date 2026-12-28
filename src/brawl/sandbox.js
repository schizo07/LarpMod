// Wobble Royale solo sandbox: you and three bots on a test platform, with the live tuner.
// Opened from dev/brawl-tuner/. Physics runs at a fixed 60 Hz; drawing smooths between steps.
(function (root) {
  'use strict';
  const LM = root.LM, B = LM.Brawl, T = root.THREE;
  const COLORS = ['#e2683c', '#3c8de2', '#5cc46a', '#d9c23c', '#b45cd6', '#3cc7c0'];
  const HALF = 5.5;   // the main platform is 11 m square

  function buildArena(sim) {
    sim.addBox(0, -.5, 0, HALF, .5, HALF, { color: '#6f7a86', name: 'floor' });
    // climbing block, a trip step and a railing to heave people over
    sim.addBox(-3.6, .65, -3.6, 1.4, .65, 1.4, { color: '#7b8794', name: 'block' });
    sim.addBox(2.2, .1, -1.5, 1.6, .1, .6, { color: '#a8b0b9', name: 'step' });
    sim.addBox(HALF - .08, .4, 1.5, .08, .4, 3, { color: '#d4a017', name: 'rail', kind: 'wall' });
    // a lower ledge off one side, to hang from and climb back up
    sim.addBox(0, -2.2, HALF + 1.4, 3, .3, .9, { color: '#7b8794', name: 'ledge' });
    for (const [x, z] of [[1.5, 3], [-1.8, 2.4], [3.2, 2.8], [-2.5, -0.5]]) sim.addBox(x, .3, z, .3, .3, .3, { dynamic: true, mass: 12, color: '#c08a4a', name: 'crate' });
  }

  B.startSandbox = async function (canvas) {
    const R = await B.loadRapier();
    const params = B.loadTune(Object.assign({}, B.DEFAULTS));
    const sim = new B.Sim(R, { params, killY: -10 });
    buildArena(sim);
    const spots = [[0, -2, 0], [-2.5, 2, Math.PI], [2.5, 2, Math.PI], [0, 3.5, Math.PI]];
    const me = sim.addFighter('you', { x: spots[0][0], z: spots[0][1], yaw: spots[0][2], color: COLORS[0] });
    const bots = [1, 2, 3].map(k => new B.Bot(sim, sim.addFighter('bot' + k, { x: spots[k][0], z: spots[k][1], yaw: spots[k][2], color: COLORS[k], bot: true }),
      { bounds: { minX: -HALF, maxX: HALF, minZ: -HALF, maxZ: HALF, walls: ['1,0'] } }));

    // ---------- rendering ----------
    const ren = new T.WebGLRenderer({ canvas, antialias: true });
    ren.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    ren.outputEncoding = T.sRGBEncoding;
    const scene = new T.Scene();
    scene.background = new T.Color('#1b2331'); scene.fog = new T.Fog('#1b2331', 22, 48);
    const cam = new T.PerspectiveCamera(60, 1, .05, 120);
    scene.add(new T.HemisphereLight('#dbe7ff', '#3a3330', .6));
    const sun = new T.DirectionalLight('#fff3df', .9);
    sun.position.set(6, 12, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    scene.add(sun);
    const grid = new T.GridHelper(HALF * 2, 22, '#5d6875', '#6f7a86'); grid.position.y = .003; grid.material.transparent = true; grid.material.opacity = .35; scene.add(grid);
    const view = new B.View(scene, sim);
    B.audio.init();
    const resize = () => { const w = root.innerWidth, h = root.innerHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
    root.addEventListener('resize', resize); resize();

    // ---------- input ----------
    // A tap that starts and ends between two physics steps still counts: presses are latched until a step reads them.
    const keys = {}, mouse = { l: 0, r: 0 }, tap = {};
    let camYaw = 0, camPitch = -.25, camDist = 4.6, botsOn = true, slow = false, help = true;
    const TAPS = { Space: 'jump', KeyE: 'head', KeyF: 'head', ShiftLeft: 'kick', ShiftRight: 'kick' };
    root.addEventListener('keydown', e => {
      keys[e.code] = 1;
      if (TAPS[e.code] && !e.repeat) tap[TAPS[e.code]] = 1;
      if (e.code === 'KeyR') respawnAll();
      if (e.code === 'KeyT') tuner.toggle();
      if (e.code === 'KeyH') { help = !help; document.getElementById('help').style.display = help ? '' : 'none'; }
      if (['Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault();
    });
    root.addEventListener('keyup', e => { keys[e.code] = 0; });
    root.addEventListener('blur', () => { for (const k in keys) keys[k] = 0; mouse.l = mouse.r = 0; });
    canvas.addEventListener('mousedown', e => {
      if (LM.sfx) LM.sfx.init();
      if (document.pointerLockElement !== canvas && canvas.requestPointerLock) { try { canvas.requestPointerLock(); } catch (er) { } }
      if (e.button === 0) { mouse.l = 1; tap.gl = 1; }
      if (e.button === 2) { mouse.r = 1; tap.gr = 1; }
    });
    root.addEventListener('mouseup', e => { if (e.button === 0) mouse.l = 0; if (e.button === 2) mouse.r = 0; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    root.addEventListener('mousemove', e => {
      if (document.pointerLockElement !== canvas) return;
      camYaw -= e.movementX * .0026; camPitch = Math.max(-1.2, Math.min(.6, camPitch - e.movementY * .0022));
    });
    canvas.addEventListener('wheel', e => { camDist = Math.max(2.2, Math.min(10, camDist + e.deltaY * .004)); e.preventDefault(); }, { passive: false });

    function playerInput() {
      const w = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      const d = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      const fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = -fz, rz = fx;
      let mx = fx * w + rx * d, mz = fz * w + rz * d;
      const L = Math.hypot(mx, mz); if (L > 1) { mx /= L; mz /= L; }
      return {
        mx, mz, yaw: camYaw, pitch: Math.max(-1.1, Math.min(1.3, -camPitch * .9 + .1)),
        gl: mouse.l || tap.gl ? 1 : 0, gr: mouse.r || tap.gr ? 1 : 0, jump: keys.Space || tap.jump ? 1 : 0,
        head: keys.KeyE || keys.KeyF || tap.head ? 1 : 0, kick: keys.ShiftLeft || keys.ShiftRight || tap.kick ? 1 : 0,
      };
    }

    function spot() { const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 2.5; return [Math.cos(a) * r, Math.sin(a) * r, Math.random() * 6.28]; }
    function respawnAll() { sim.fighters.forEach((f, k) => { const s = k < 4 ? spots[k] : spot(); sim.respawn(f, s[0], s[1], s[2]); }); }
    const dead = new Map();

    // ---------- HUD ----------
    const hud = {
      bar: document.getElementById('stam'), state: document.getElementById('state'), log: document.getElementById('log'),
      lines: [],
      say(t) { this.lines.unshift(t); this.lines.length = Math.min(this.lines.length, 5); this.log.textContent = this.lines.join('\n'); },
    };
    const tuner = B.Tuner({
      sim, view, onReset: respawnAll, onBots: on => { botsOn = on; }, onSlow: on => { slow = on; },
    });
    const name = id => id === 'you' ? 'You' : 'Bot ' + id.slice(3);

    // ---------- loop ----------
    let acc = 0, last = performance.now(), tAll = 0, frames = 0, fpsT = 0, fps = 0, steps = 0, stepMs = 0;
    const camTarget = new T.Vector3(0, 1, -2);
    function frame(now) {
      const dt = Math.min(.1, (now - last) / 1000); last = now; tAll += dt;
      acc += dt * (slow ? .25 : 1);
      const pin = playerInput();
      const t0 = performance.now();
      while (acc >= B.DT) {
        acc -= B.DT;
        sim.setInput(me, pin);
        for (const b of bots) sim.setInput(b.f, botsOn ? b.think(B.DT) : B.blankInput());
        sim.step(); steps++;
        // the step has seen the taps; from here on only keys still held count
        for (const k in tap) tap[k] = 0;
        Object.assign(pin, playerInput());
        for (const e of sim.events) {
          if (e.t === 'snd') B.audio.play(e, Math.round(e.x * 2) + ',' + Math.round(e.z * 2));
          else if (e.t === 'ko') hud.say(name(e.who) + ' knocked out (' + e.dur.toFixed(1) + ' s)');
          else if (e.t === 'elim') hud.say(name(e.who) + ' fell off' + (e.by ? ', thanks to ' + name(e.by) : ''));
        }
        sim.events.length = 0;
        for (const f of sim.fighters) {
          if (f.s.alive) { dead.delete(f); continue; }
          const d = (dead.get(f) || 0) + B.DT; dead.set(f, d);
          if (d > 2) { const s = spot(); sim.respawn(f, s[0], s[1], s[2]); }
        }
      }
      stepMs += performance.now() - t0;
      view.update(acc / B.DT, tAll);

      // third-person camera around your torso
      const k = 1 * 7, xf = me.xf, xp = me.xfPrev, al = acc / B.DT;
      const tx = xp[k] + (xf[k] - xp[k]) * al, ty = xp[k + 1] + (xf[k + 1] - xp[k + 1]) * al, tz = xp[k + 2] + (xf[k + 2] - xp[k + 2]) * al;
      if (me.s.alive) camTarget.lerp(new T.Vector3(tx, ty + .35, tz), 1 - Math.exp(-dt * 14));
      const cp = Math.cos(camPitch);
      cam.position.set(camTarget.x - Math.sin(camYaw) * cp * camDist, camTarget.y - Math.sin(camPitch) * camDist, camTarget.z - Math.cos(camYaw) * cp * camDist);
      cam.lookAt(camTarget);
      if (LM.sfx) LM.sfx.listener(cam.position.x, cam.position.y, cam.position.z, camYaw + Math.PI, camPitch);
      ren.render(scene, cam);

      // HUD
      const s = me.s;
      hud.bar.style.width = Math.max(0, s.stam) + '%';
      hud.bar.style.background = s.stam > 50 ? '#5cc46a' : s.stam > 25 ? '#f59e0b' : '#ef4444';
      hud.state.textContent = !s.alive ? 'Fell off' : s.ko > 0 ? 'Knocked out ' + s.ko.toFixed(1) + ' s · mash Space or WASD' :
        s.lifting ? 'Lifting' : s.climbing ? 'Climbing' : (s.arms.l.mode === 'held' || s.arms.r.mode === 'held') ? 'Holding' : s.daze > 0 ? 'Dazed' : '';
      frames++; fpsT += dt;
      if (fpsT > .5) {
        fps = Math.round(frames / fpsT); const ms = stepMs / Math.max(1, steps);
        tuner.status(`${fps} fps · physics ${ms.toFixed(2)} ms per step\nfighter: ${view.status.fighter}\nsounds from sfx/brawl: ${B.audio.found()} of ${B.ASSETS.sfx.length}`);
        frames = 0; fpsT = 0; steps = 0; stepMs = 0;
      }
      root.requestAnimationFrame(frame);
    }
    root.requestAnimationFrame(frame);
    // handles for tests and the console
    B.sandbox = { sim, view, me, bots, scene, cam, setBots: on => { botsOn = on; }, input: () => playerInput(), keys, mouse, respawnAll };
    return B.sandbox;
  };
})(window);
