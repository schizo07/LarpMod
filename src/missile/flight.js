// Missile Mania, the pilot's side: the control settings in the menu, a controller read as the same keys as the
// keyboard, the instruments at the bottom of the screen while you fly, and what the flight abilities look like
// (the grapple's rope and claw, the drag chute, exhaust washing over a surface). client.js uses all of it.
(function () {
  'use strict';
  const LM = window.LM, X = LM.Missile, T = window.THREE, V = X.View, clamp = X.clamp;
  const Fl = X.Pilot = {};

  // ---------- settings ----------
  // scheme  cam: the nose follows the camera. car: the keys turn the nose and the mouse only looks round.
  // free    1: the mouse looks round, and steers only while the free-look button is held (the other way round is 0)
  // drag    how heavily the camera swings after the mouse, 0 to 1
  const DEF = { scheme: 'cam', sens: 1, stick: 1, drag: .25, ix: 0, iy: 0, free: 0 }, KEY = 'lm-missile-pilot';
  const set = Fl.set = Object.assign({}, DEF);
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') for (const k in DEF) if (typeof s[k] === typeof DEF[k]) set[k] = s[k]; } catch (e) { }
  Fl.change = function (k, v) {
    if (!(k in DEF)) return;
    set[k] = k === 'scheme' ? (v === 'car' ? 'car' : 'cam') : k === 'drag' ? clamp(+v || 0, 0, 1) : k === 'sens' || k === 'stick' ? clamp(+v || 1, .2, 3) : +v ? 1 : 0;
    try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { }
  };
  // The rows the game's menu shows in this mode. data-mm names the setting; ui.js passes changes to Fl.change.
  Fl.html = function (touch) {
    const pick = (k, label, list) => `<label class="field">${label} <select data-mm="${k}">${list.map(([v, l]) => `<option value="${v}" ${String(set[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    const slide = (k, label, a, b) => `<label class="field">${label} <input type="range" min="${a}" max="${b}" step="0.05" value="${set[k]}" data-mm="${k}" aria-label="${label}" style="width:100%;accent-color:var(--acc);min-height:28px"></label>`;
    return '<div class="field" style="color:var(--acc)">Missile controls</div>'
      + pick('scheme', 'Steering', [['cam', 'Stable camera: mouse and keys steer'], ['car', 'Rocket car: keys turn the nose']])
      + slide('sens', touch ? 'Swipe sensitivity' : 'Mouse sensitivity', .2, 3) + slide('stick', touch ? 'Joystick sensitivity' : 'Keys and stick sensitivity', .2, 3) + slide('drag', 'Camera drag', 0, 1)
      + pick('ix', 'Left and right', [[0, 'Normal'], [1, 'Inverted']]) + pick('iy', 'Up and down', [[0, 'Normal'], [1, 'Inverted']])
      + (touch || set.scheme === 'car' ? '' : pick('free', 'Free look', [[0, 'While the button is held'], [1, 'Always, hold the button to steer']]));
  };

  // ---------- the controller ----------
  // Every button stands for the key that does the same thing, so nothing else needs to know a controller is there.
  // Right trigger thrust, left trigger slow motion, right bumper grapple, left bumper super boost, A thrust / launch /
  // ready, B snap, X brake and chute, Y the gun, D-pad power, flare and detonate, right stick pressed free look.
  const PAD = { 7: 'Thrust', 6: 'Mouse2', 5: 'KeyR', 4: 'ShiftLeft', 0: 'Space', 1: 'ControlLeft', 2: 'KeyC', 3: 'KeyQ', 11: 'Mouse0', 10: 'Mouse0', 14: 'KeyF', 15: 'KeyE', 12: 'WheelUp', 13: 'WheelDown', 8: 'KeyU', 9: 'KeyB' };
  const pad = Fl.padState = { on: false, keys: {}, x: 0, y: 0, lx: 0, ly: 0 };
  Fl.pad = function () {
    const nav = typeof navigator !== 'undefined' ? navigator : null, q = nav && nav.getGamepads ? [...nav.getGamepads()].find(Boolean) : null;
    pad.keys = {}; pad.x = pad.y = pad.lx = pad.ly = 0;
    if (!q) { pad.on = false; return pad; }
    // a round dead zone, then a curve that is gentle near the middle
    const st = (a, b) => { const x = q.axes[a] || 0, y = q.axes[b] || 0, L = Math.hypot(x, y); if (L < .14) return [0, 0]; const k = Math.pow(Math.min(1, (L - .14) / .82), 1.5) / L; return [x * k, y * k]; };
    [pad.x, pad.y] = st(0, 1); [pad.lx, pad.ly] = st(2, 3);
    for (const i in PAD) { const b = q.buttons[i]; if (b && (b.pressed || b.value > .4)) pad.keys[PAD[i]] = true; }
    if (pad.x || pad.y || pad.lx || pad.ly || Object.keys(pad.keys).length) pad.on = true;
    return pad;
  };
  // back on the keyboard: the hints name keys again until the controller is touched
  if (window.addEventListener) window.addEventListener('keydown', () => { pad.on = false; });
  // What to call a key on screen: the controller's button when one is in use, else the key as it is bound
  const NAMES = { Space: 'RT', ShiftLeft: 'LB', Mouse2: 'LT', KeyR: 'RB', KeyC: 'X', KeyF: 'Pad \u2190', KeyE: 'Pad \u2192', ControlLeft: 'B', KeyQ: 'Y' };
  Fl.key = k => pad.on && NAMES[k] ? NAMES[k] : LM.bindings ? LM.bindings.key('missile', k) : { Space: 'Space', ShiftLeft: 'Shift', Mouse2: 'RMB', ControlLeft: 'Ctrl' }[k] || k.replace(/^Key/, '');

  // ---------- instruments ----------
  // One strip along the bottom: engine power and fuel on the left, speed in the middle, the G-meter and the flight
  // clock on the right, and a pip for each ability on board underneath.
  const W = 420, HH = 96, INK = '#151b26', PAPER = '#f4efe2', AMBER = '#ffb22e', RED = '#ff5b3b', TEAL = '#5ad1c4';
  let el = null, was = '';
  const AB = [['burst', 'Boost', 'ShiftLeft', m => m.bc, m => m.bt > 0], ['hook', 'Grapple', 'KeyR', m => m.hn, m => !!m.hk], ['slow', 'Slow', 'Mouse2', m => Math.ceil(m.sl * 10) / 10, m => m.slowing], ['chute', 'Chute', 'KeyC', m => Math.ceil(m.ch * 10) / 10, m => m.chuting]];
  Fl.abilities = AB;
  Fl.dash = function (m, touch, quick) {
    if (!m) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('canvas'); el.id = 'mm-dash'; el.width = W * 2; el.height = HH * 2; document.body.appendChild(el); }
    el.hidden = false;
    const key = [m.pow, m.fuel.toFixed(1), Math.round(m.v), m.g.toFixed(1), m.run.toFixed(1), m.bc, m.hn, m.sl.toFixed(1), m.ch.toFixed(1), m.burning, m.boosting, m.slowing, m.chuting, !!m.hk, m.stage, pad.on, quick].join();
    if (key === was) return; was = key;
    const c = el.getContext('2d'); if (!c || !c.arc) return;
    c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, W, HH);
    // ink under paper, so it reads over sky and rock alike
    const text = (s, x, y, size, col, al, font) => { c.font = '700 ' + size + 'px ' + (font || '"Barlow Condensed","Arial Narrow",sans-serif'); c.textAlign = al || 'left'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = INK; c.strokeText(s, x, y); c.fillStyle = col || PAPER; c.fillText(s, x, y); };
    const bar = (x, y, w, h, k, col, mark) => { c.fillStyle = INK; c.fillRect(x - 2, y - 2, w + 4, h + 4); c.fillStyle = 'rgba(244,239,226,.22)'; c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, w * clamp(k, 0, 1), h); if (mark !== undefined) { c.fillStyle = PAPER; c.fillRect(x + w * mark - 1, y - 3, 2, h + 6); } };
    const st = m.d.stages[m.stage], solid = st.boost, left = m.fuel / (st.burn || 1);
    if (!quick) {
    text('POWER', 8, 24, 13); text(Math.round(m.pow * 100) + '%', 138, 24, 13, m.burning ? AMBER : PAPER, 'right');
    bar(8, 30, 130, 8, m.pow, m.burning ? AMBER : '#8d8a80', X.FLY.idle);
    text(solid ? 'BOOSTER' : 'FUEL', 8, 56, 13); text(m.fuel.toFixed(1) + ' s', 138, 56, 13, left < .25 ? RED : PAPER, 'right');
    bar(8, 62, 130, 8, left, left < .25 ? RED : TEAL);
    }
    text(String(Math.round(m.v)), W / 2 - 14, 46, 42, m.boosting ? AMBER : PAPER, 'center'); text('m/s', W / 2 + 34, 46, 13, PAPER, 'center');
    if (!quick) {
    // the G-meter: a dial to 20 g, amber from the turn that pays
    const gx = W - 104, gy = 48, R = 30, a0 = Math.PI * .8, a1 = Math.PI * 2.2, at = g => a0 + (a1 - a0) * clamp(g / 20, 0, 1);
    c.lineCap = 'butt'; c.lineWidth = 11; c.strokeStyle = INK; c.beginPath(); c.arc(gx, gy, R, a0 - .06, a1 + .06); c.stroke();
    c.lineWidth = 7; c.strokeStyle = 'rgba(244,239,226,.3)'; c.beginPath(); c.arc(gx, gy, R, a0, at(X.EARN.gturnAt)); c.stroke(); c.strokeStyle = 'rgba(255,178,46,.45)'; c.beginPath(); c.arc(gx, gy, R, at(X.EARN.gturnAt), a1); c.stroke();
    c.strokeStyle = m.g >= X.EARN.gturnAt ? AMBER : PAPER; c.beginPath(); c.arc(gx, gy, R, a0, Math.max(a0 + .01, at(m.g))); c.stroke();
    text(m.g.toFixed(0), gx, gy + 8, 24, m.g >= X.EARN.gturnAt ? AMBER : PAPER, 'center'); text('G', gx, gy + 24, 12, PAPER, 'center');
    text('CLOCK', W - 8, 24, 13, PAPER, 'right'); text(m.run.toFixed(m.run < 10 ? 1 : 0), W - 8, 48, 26, m.run < 10 ? RED : m.slowing ? TEAL : PAPER, 'right');
    }
    // abilities on board
    const on = AB.filter(a => X.has(m.ab, a[0])); let x = W / 2 - on.length * 62 + 4;
    for (const [, name, k, n, live] of on) {
      const have = n(m) > 0 || live(m), col = live(m) ? AMBER : have ? PAPER : '#8d8a80';
      text((touch ? '' : Fl.key(quick && k === 'ShiftLeft' ? 'Space' : k) + '  ') + name + ' ' + n(m), x + 58, 84, 14, col, 'center'); x += 124;
    }
  };
  Fl.closeDash = function () { if (el) { el.remove(); el = null; } was = ''; };

  // ---------- what the abilities look like ----------
  const mat = (c, o) => { const m = new T.MeshLambertMaterial(Object.assign({ color: c }, o || {})); return LM.E && LM.E.ink ? LM.E.ink(m) : m; };
  // The grapple: a rope one unit long along -z, stretched to the bite, and a three-toothed claw at the end of it
  V.rope = function (color) {
    const g = new T.Group(), rope = new T.Mesh(new T.CylinderGeometry(.09, .09, 1, 5).rotateX(Math.PI / 2).translate(0, 0, -.5), mat(0x2b2620)), claw = new T.Group();
    claw.add(new T.Mesh(new T.CylinderGeometry(.22, .3, .6, 7).rotateX(Math.PI / 2), mat(color)));
    for (let i = 0; i < 3; i++) { const t = new T.Mesh(new T.BoxGeometry(.14, .16, .95), mat(0x8b939c)), a = i * 2.094; t.position.set(Math.cos(a) * .36, Math.sin(a) * .36, -.55); t.rotation.set(Math.sin(a) * .4, -Math.cos(a) * .4, a); claw.add(t); }
    g.add(rope, claw); g.userData = { rope, claw }; return g;
  };
  // from [x, y, z] to the bite, k: how much of the way it has shot out
  V.stretch = function (g, x, y, z, p, k) {
    g.position.set(x, y, z); g.lookAt(2 * x - p[0], 2 * y - p[1], 2 * z - p[2]);
    const L = Math.hypot(p[0] - x, p[1] - y, p[2] - z) * k; g.userData.rope.scale.z = Math.max(.01, L); g.userData.claw.position.z = -L;
  };
  // The drag chute: a gored canopy open towards the missile, its lines meeting at the tail. Trails along +z.
  // clear: your own, half see-through, since it opens right in front of your camera
  V.chute = function (color, clear) {
    const g = new T.Group(), n = 12, top = new T.SphereGeometry(2.6, n, 5, 0, Math.PI * 2, 0, Math.PI * .46), col = new T.Color(color), pale = new T.Color(0xf0ece2), P = top.toNonIndexed(), c = [];
    for (let i = 0; i < P.attributes.position.count; i += 3) { let x = 0, z = 0; for (let k = 0; k < 3; k++) { x += P.attributes.position.getX(i + k); z += P.attributes.position.getZ(i + k); } const a = Math.atan2(z, x), q = Math.floor((a + Math.PI + .01) / (Math.PI * 2) * n) % 2 ? col : pale; for (let k = 0; k < 3; k++) c.push(q.r, q.g, q.b); }
    P.setAttribute('color', new T.Float32BufferAttribute(c, 3)); P.rotateX(Math.PI / 2); top.dispose();
    const dome = new T.Mesh(P, clear ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: .42, depthWrite: false }) : mat(0xffffff, { vertexColors: true, side: T.DoubleSide })); dome.position.z = 5.2; g.add(dome);
    const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push(0, 0, 0, Math.cos(a) * 2.55, Math.sin(a) * 2.55, 5.5); }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0x241f1a })));
    return g;
  };
})();
