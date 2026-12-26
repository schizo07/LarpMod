// Wobble Brawl physics: a Rapier world with 11-body active ragdolls, balance, walking and combat.
// It uses no three.js and no page APIs, so the same file runs in a browser page or in Node
// (for a future authoritative server). Everything is advanced in fixed 1/60 s steps.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const B = LM.Brawl = LM.Brawl || {};

  const DT = 1 / 60;
  B.DT = DT;
  B.RAPIER_VERSION = '0.21.0';
  B.RAPIER_URL = 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@' + B.RAPIER_VERSION + '/dist/rapier.mjs';
  B.RAPIER_BACKUP = 'https://unpkg.com/@dimforge/rapier3d-compat@' + B.RAPIER_VERSION + '/dist/rapier.mjs';

  // Loads Rapier once. A page can preload it as window.RAPIER; otherwise it comes from the CDN.
  let rapierP = null;
  B.loadRapier = function (url) {
    if (!rapierP) rapierP = (async () => {
      let R = root.RAPIER;
      if (!R) {
        const m = await import(url || B.RAPIER_URL).catch(e => { if (url) throw e; return import(B.RAPIER_BACKUP); });
        R = m.default && m.default.World ? m.default : m;
      }
      await R.init();
      return R;
    })();
    rapierP.catch(() => { rapierP = null; });   // a later call may try again
    return rapierP;
  };

  // Live-tunable values. The dev tuner edits these directly while the game runs.
  B.DEFAULTS = {
    uprightKp: 260,       // balance stiffness for pelvis, torso and head (1/s², scaled by each body's inertia)
    uprightKd: 24,        // balance damping (1/s)
    limbKp: 160,          // arm and leg pose stiffness
    limbKd: 14,
    punchImpulse: 9,      // N·s on the fist
    headbuttImpulse: 16,  // N·s on the head
    dropkickImpulse: 15,  // N·s on each lower leg
    grabBreakForce: 1500, // N; a grab spring pulled harder than this lets go
    grabStiffness: 3500,  // N/m for the grab spring
    grabDamping: 60,
    liftBoostForce: 1100, // N used to carry someone overhead with both hands
    koThreshold: 2600,    // N of impact on head or torso from the world before it costs stability
    koBaseDuration: 2.5,  // s for the first knockout
    moveSpeed: 3.0,       // m/s walking speed
    jumpSpeed: 4.6,       // m/s added on jump
    gravity: 11,          // m/s²; a little heavier than Earth so falls read clearly
    rideHeight: .6,       // pelvis height the suspension holds above the ground
    rideK: 70,            // suspension spring (1/s²)
    rideC: 9,             // suspension damping (1/s)
    throwSpeed: 4.2,      // m/s given to someone you let go of while lifting them
    gripTime: 5,          // s a fighter can hang from the arena before their hands slip
  };

  // name, parent, rest centre [x,y,z] facing +Z, shape, mass kg, joint point, joint kind.
  // The fighter's left is +X when facing +Z. Total height is about 1.55 m.
  const PARTS = [
    ['pelvis', null, [0, .62, 0], ['ball', .17], 9],
    ['torso', 'pelvis', [0, .96, 0], ['cap', .1, .18], 13, [0, .8, 0], 'ball'],
    ['head', 'torso', [0, 1.34, 0], ['ball', .2], 4.5, [0, 1.17, 0], 'ball'],
    ['arm_l_upper', 'torso', [.29, .98, 0], ['cap', .06, .07], 2.2, [.27, 1.12, 0], 'ball'],
    ['arm_l_lower', 'arm_l_upper', [.29, .71, 0], ['cap', .05, .075], 1.6, [.29, .84, 0], 'elbow'],
    ['arm_r_upper', 'torso', [-.29, .98, 0], ['cap', .06, .07], 2.2, [-.27, 1.12, 0], 'ball'],
    ['arm_r_lower', 'arm_r_upper', [-.29, .71, 0], ['cap', .05, .075], 1.6, [-.29, .84, 0], 'elbow'],
    ['leg_l_upper', 'pelvis', [.11, .42, 0], ['cap', .06, .085], 4.5, [.11, .55, 0], 'ball'],
    ['leg_l_lower', 'leg_l_upper', [.11, .16, 0], ['cap', .06, .08], 3.5, [.11, .29, 0], 'knee'],
    ['leg_r_upper', 'pelvis', [-.11, .42, 0], ['cap', .06, .085], 4.5, [-.11, .55, 0], 'ball'],
    ['leg_r_lower', 'leg_r_upper', [-.11, .16, 0], ['cap', .06, .08], 3.5, [-.11, .29, 0], 'knee'],
  ];
  B.PARTS = PARTS.map(([name, parent, c, shape, mass]) => ({ name, parent, center: c, shape, mass }));
  B.PART_NAMES = PARTS.map(p => p[0]);
  const IDX = {}; B.PART_NAMES.forEach((n, i) => { IDX[n] = i; });
  B.PART_INDEX = IDX;
  const HAND_TIP = { x: 0, y: -.11, z: 0 };   // fist point in the lower arm's local frame
  B.HAND_TIP = HAND_TIP;
  const TOTAL_MASS = PARTS.reduce((s, p) => s + p[4], 0);
  const BIG = new Set(['pelvis', 'torso', 'head']);
  // A limb's muscles move everything hanging below it, so limb controllers use the inertia tensor of the
  // limb plus its children about the limb's own joint, rebuilt from the current pose.
  const KIDS = PARTS.map(() => []);
  PARTS.forEach((p, i) => { if (p[1] && IDX[p[1]] > 2) KIDS[IDX[p[1]]].push(i); });
  // Pelvis, torso and head are each balanced on their own, so they use their own inertia times a gain.
  const CORE_GAIN = [10, 3, 1.5];
  const CHAIN = PARTS.map((p, i) => { const out = []; const walk = k => { out.push(k); KIDS[k].forEach(walk); }; walk(i); return out; });
  const JOINT_LOCAL = PARTS.map(p => p[5] ? { x: p[5][0] - p[2][0], y: p[5][1] - p[2][1], z: p[5][2] - p[2][2] } : { x: 0, y: 0, z: 0 });

  // The same joint seen from the parent, so a pose can be rebuilt from the pelvis and the rotations alone.
  const PARENT = PARTS.map(p => p[1] ? IDX[p[1]] : -1);
  const JOINT_PARENT = PARTS.map(p => { if (!p[1]) return null; const c = PARTS[IDX[p[1]]][2]; return { x: p[5][0] - c[0], y: p[5][1] - c[1], z: p[5][2] - c[2] }; });

  // ---------- small vector and quaternion helpers (plain {x,y,z,w} objects) ----------
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const qmul = (a, b) => ({
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  });
  const qconj = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
  const qaxis = (ax, ay, az, a) => { const s = Math.sin(a / 2); return { x: ax * s, y: ay * s, z: az * s, w: Math.cos(a / 2) }; };
  const qrot = (q, v) => {   // rotate vector v by unit quaternion q
    const ix = q.w * v.x + q.y * v.z - q.z * v.y, iy = q.w * v.y + q.z * v.x - q.x * v.z,
      iz = q.w * v.z + q.x * v.y - q.y * v.x, iw = -q.x * v.x - q.y * v.y - q.z * v.z;
    return {
      x: ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
      y: iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
      z: iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x,
    };
  };
  const vadd = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
  const vmul = (a, k) => ({ x: a.x * k, y: a.y * k, z: a.z * k });
  const vsub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const vlen = a => Math.hypot(a.x, a.y, a.z);
  const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const toWorld = (body, p) => vadd(body.translation(), qrot(body.rotation(), p));
  const toLocal = (body, p) => qrot(qconj(body.rotation()), vsub(p, body.translation()));
  const pointVel = (body, p) => {
    const v = body.linvel(), w = body.angvel(), r = vsub(p, body.translation());
    return { x: v.x + w.y * r.z - w.z * r.y, y: v.y + w.z * r.x - w.x * r.z, z: v.z + w.x * r.y - w.y * r.x };
  };
  B.math = { qmul, qconj, qaxis, qrot, toWorld, toLocal };

  // ---------- poses on the wire ----------
  // One fighter is 52 bytes: a flag byte, stability, the pelvis position (int16, 1/500 m) and 11 rotations as
  // their three smallest parts in 32 bits each. The other bodies follow from the joints. As base64 it is 72
  // characters, so eight fighters fit easily in one presence update.
  const F_KO = 1, F_DAZE = 2, F_HOLD_L = 4, F_HOLD_R = 8, F_LIFT = 16, F_CLIMB = 32, F_AIR = 64;
  B.FLAGS = { KO: F_KO, DAZE: F_DAZE, HOLD_L: F_HOLD_L, HOLD_R: F_HOLD_R, LIFT: F_LIFT, CLIMB: F_CLIMB, AIR: F_AIR };
  const POSE_BYTES = 8 + PARTS.length * 4, BODY_BYTES = 11, POS = 500;
  const toB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
  const fromB64 = t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const packPos = (v, x) => Math.max(-32767, Math.min(32767, Math.round(x * POS)));
  function packQuat(dv, o, x, y, z, w) {
    const q = [x, y, z, w];
    let big = 0; for (let i = 1; i < 4; i++) if (Math.abs(q[i]) > Math.abs(q[big])) big = i;
    const sg = q[big] < 0 ? -1 : 1;
    let bits = big;
    for (let i = 0; i < 4; i++) if (i !== big) bits = bits * 1024 + Math.max(0, Math.min(1023, Math.round((q[i] * sg * Math.SQRT1_2 * 2 * .5 + .5) * 1023)));
    dv.setUint32(o, bits);
  }
  function unpackQuat(dv, o, out, k) {
    let bits = dv.getUint32(o);
    const v = [0, 0, 0];
    for (let i = 2; i >= 0; i--) { v[i] = ((bits % 1024) / 1023 - .5) * Math.SQRT2; bits = Math.floor(bits / 1024); }
    const q = [0, 0, 0, 0]; let j = 0, s = 0;
    for (let i = 0; i < 4; i++) if (i !== bits) { q[i] = v[j++]; s += q[i] * q[i]; }
    q[bits] = Math.sqrt(Math.max(0, 1 - s));
    for (let i = 0; i < 4; i++) out[k + i] = q[i];
  }
  // Rebuilds every body's position in xf (11 × 7) from the pelvis position and the rotations.
  B.solve = function (xf) {
    for (let i = 1; i < PARTS.length; i++) {
      const p = PARENT[i] * 7, o = i * 7;
      const a = qrot({ x: xf[p + 3], y: xf[p + 4], z: xf[p + 5], w: xf[p + 6] }, JOINT_PARENT[i]), b = qrot({ x: xf[o + 3], y: xf[o + 4], z: xf[o + 5], w: xf[o + 6] }, JOINT_LOCAL[i]);
      xf[o] = xf[p] + a.x - b.x; xf[o + 1] = xf[p + 1] + a.y - b.y; xf[o + 2] = xf[p + 2] + a.z - b.z;
    }
    return xf;
  };
  B.packPose = function (xf, flags, stam) {
    const u = new Uint8Array(POSE_BYTES), dv = new DataView(u.buffer);
    u[0] = flags; u[1] = clamp(Math.round(stam), 0, 100);
    for (let i = 0; i < 3; i++) dv.setInt16(2 + i * 2, packPos(0, xf[i]));
    for (let i = 0; i < PARTS.length; i++) { const k = i * 7; packQuat(dv, 8 + i * 4, xf[k + 3], xf[k + 4], xf[k + 5], xf[k + 6]); }
    return toB64(u);
  };
  B.unpackPose = function (text) {
    let u; try { u = fromB64(text); } catch (e) { return null; }
    if (u.length !== POSE_BYTES) return null;
    const dv = new DataView(u.buffer), xf = new Float32Array(PARTS.length * 7);
    for (let i = 0; i < 3; i++) xf[i] = dv.getInt16(2 + i * 2) / POS;
    for (let i = 0; i < PARTS.length; i++) unpackQuat(dv, 8 + i * 4, xf, i * 7 + 3);
    return { flags: u[0], stam: u[1], xf: B.solve(xf) };
  };
  // Loose arena pieces (gondolas, crates): [[id 0..255, x, y, z, qx, qy, qz, qw], ...] <-> 11 bytes each.
  B.packBodies = function (list) {
    const u = new Uint8Array(list.length * BODY_BYTES), dv = new DataView(u.buffer);
    list.forEach((b, i) => { const o = i * BODY_BYTES; u[o] = b[0]; for (let k = 0; k < 3; k++) dv.setInt16(o + 1 + k * 2, packPos(0, b[1 + k])); packQuat(dv, o + 7, b[4], b[5], b[6], b[7]); });
    return toB64(u);
  };
  B.unpackBodies = function (text) {
    let u; try { u = fromB64(text || ''); } catch (e) { return []; }
    const dv = new DataView(u.buffer), out = [];
    for (let o = 0; o + BODY_BYTES <= u.length; o += BODY_BYTES) {
      const b = [u[o], 0, 0, 0, 0, 0, 0, 0]; for (let k = 0; k < 3; k++) b[1 + k] = dv.getInt16(o + 1 + k * 2) / POS; unpackQuat(dv, o + 7, b, 4); out.push(b);
    }
    return out;
  };

  // ---------- inputs ----------
  // mx, mz: wished move direction in world space (length 0..1). yaw: where the player aims
  // (forward is [sin yaw, 0, cos yaw]). pitch: aim up (+) or down (-) in radians.
  // gl, gr: left and right hand buttons held. jump, head (headbutt), kick (dropkick) held.
  B.blankInput = () => ({ mx: 0, mz: 0, yaw: 0, pitch: 0, gl: 0, gr: 0, jump: 0, head: 0, kick: 0 });
  const BUTTONS = ['gl', 'gr', 'jump', 'head', 'kick'];
  // Compact network form: [buttons bitmask, moveX int8, moveZ int8, yaw uint16, pitch int8].
  B.packInput = i => [BUTTONS.reduce((m, k, b) => m | (i[k] ? 1 << b : 0), 0),
    Math.round(clamp(i.mx, -1, 1) * 127), Math.round(clamp(i.mz, -1, 1) * 127),
    Math.round(((i.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * 65535),
    Math.round(clamp(i.pitch, -1.5, 1.5) / 1.5 * 127)];
  B.unpackInput = a => {
    const i = B.blankInput();
    if (!Array.isArray(a)) return i;
    BUTTONS.forEach((k, b) => { i[k] = (a[0] >> b) & 1; });
    i.mx = (a[1] || 0) / 127; i.mz = (a[2] || 0) / 127; i.yaw = (a[3] || 0) / 65535 * Math.PI * 2; i.pitch = (a[4] || 0) / 127 * 1.5;
    return i;
  };

  const ARM = side => ({ side, mode: 'idle', t: 0, cd: 0, fired: false, hit: null, joint: null, other: null, otherF: null, a2: null, isStatic: false });

  class Sim {
    constructor(R, opt) {
      opt = opt || {};
      this.R = R;
      this.p = Object.assign({}, B.DEFAULTS, opt.params || {});
      this.world = new R.World({ x: 0, y: -this.p.gravity, z: 0 });
      this.world.timestep = DT;
      this.world.numSolverIterations = 8;   // keeps joints from stretching under heavy grabs
      try { this.world.numInternalPgsIterations = 2; } catch (e) { }
      this.eq = new R.EventQueue(true);
      this.fighters = [];
      this.parts = new Map();   // collider handle -> { f, i, name }
      this.boxes = [];          // arena pieces for the view
      this.t = 0;
      this.events = [];         // drained by the caller each frame
      this.killY = opt.killY !== undefined ? opt.killY : -8;
      this.movers = [];         // called before each step, to move belts and falling floors
      this.belts = [];          // moving floors: { body, at, v }
      this.flow = new Map();    // collider handle -> surface velocity of a belt
      this.hazard = null;       // (x, y, z) -> how a fighter there dies, or ''
      this.slick = new Set();   // collider handles nobody can hold on to
    }

    // ---------- arena ----------
    // Adds a box. opt: { dynamic, mass, friction, color, name, rot: {x,y,z,w}, kind }
    addBox(x, y, z, hx, hy, hz, opt) {
      opt = opt || {};
      const R = this.R;
      const bd = (opt.dynamic ? R.RigidBodyDesc.dynamic() : opt.kinematic ? R.RigidBodyDesc.kinematicPositionBased() : R.RigidBodyDesc.fixed()).setTranslation(x, y, z);
      if (opt.rot) bd.setRotation(opt.rot);
      if (opt.dynamic) bd.setLinearDamping(.05).setAngularDamping(.3);
      const body = this.world.createRigidBody(bd);
      const cd = R.ColliderDesc.cuboid(hx, hy, hz).setFriction(opt.friction !== undefined ? opt.friction : .9).setRestitution(.05)
        .setCollisionGroups(0x0001ffff);
      if (opt.dynamic) cd.setMass(opt.mass || 20);
      const col = this.world.createCollider(cd, body);
      const box = { body, col, hx, hy, hz, dynamic: !!opt.dynamic, kinematic: !!opt.kinematic, color: opt.color, name: opt.name || '', kind: opt.kind || 'floor' };
      if (opt.slick) this.slick.add(col.handle);
      this.boxes.push(box);
      return box;
    }
    // A conveyor belt. v is a live { x, z } speed. The slab is stepped forward and put back every step, so the
    // solver drags whatever lies on it, and walking fighters get its speed from `flow`.
    addBelt(x, y, z, hx, hy, hz, v, opt) {
      const box = this.addBox(x, y, z, hx, hy, hz, Object.assign({ kinematic: true, kind: 'belt' }, opt));
      this.belts.push({ body: box.body, at: { x, y, z }, v });
      this.flow.set(box.col.handle, v);
      return box;
    }
    removeBox(box) {
      const i = this.boxes.indexOf(box);
      if (i < 0) return;
      this.boxes.splice(i, 1);
      for (const f of this.fighters) for (const a of [f.s.arms.l, f.s.arms.r]) if (a.other === box.body) this.release(f, a, false);
      this.slick.delete(box.col.handle); this.flow.delete(box.col.handle);
      this.world.removeRigidBody(box.body);
    }
    // Throws the whole world away. Rapier's memory isn't freed by the garbage collector.
    free() { this.fighters.length = 0; this.boxes.length = 0; this.parts.clear(); try { this.eq.free(); this.world.free(); } catch (e) { } }

    // ---------- fighters ----------
    addFighter(id, opt) {
      opt = opt || {};
      const R = this.R, used = new Set(this.fighters.map(f => f.slot));
      let slot = 1; while (used.has(slot) && slot < 15) slot++;
      const bit = 1 << slot;
      // Membership is this fighter's own bit; it collides with the world (bit 0) and every other fighter.
      const groups = ((bit << 16) | (0xffff & ~bit)) >>> 0;
      const f = {
        id, slot, color: opt.color || '#e07a3f', bot: !!opt.bot, name: opt.name || id,
        bodies: [], cols: [], input: B.blankInput(), prev: B.blankInput(),
        spawn: { x: opt.x || 0, y: opt.y || 0, z: opt.z || 0, yaw: opt.yaw || 0 },
        xf: new Float32Array(PARTS.length * 7), xfPrev: new Float32Array(PARTS.length * 7),
      };
      const qy = qaxis(0, 1, 0, f.spawn.yaw);
      PARTS.forEach(([name, parent, c, shape, mass], i) => {
        const pos = vadd(qrot(qy, { x: c[0], y: c[1], z: c[2] }), f.spawn);
        const bd = R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(qy)
          .setLinearDamping(.05).setAngularDamping(name.indexOf('arm') === 0 ? 1.2 : .9).setCanSleep(false);
        if (name.indexOf('lower') > 0 && name.indexOf('arm') === 0) bd.setCcdEnabled(true);
        const body = this.world.createRigidBody(bd);
        const cd = (shape[0] === 'ball' ? R.ColliderDesc.ball(shape[1]) : R.ColliderDesc.capsule(shape[1], shape[2]))
          .setMass(mass).setFriction(name.indexOf('leg') === 0 ? 1.1 : .6).setRestitution(.02).setCollisionGroups(groups)
          .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(BIG.has(name) ? 300 : 600);
        const col = this.world.createCollider(cd, body);
        f.bodies.push(body); f.cols.push(col);
        this.parts.set(col.handle, { f, i, name });
      });
      PARTS.forEach(([name, parent, c, shape, mass, jp, kind], i) => {
        if (!parent) return;
        const pi = IDX[parent], pc = PARTS[pi][2];
        const a1 = { x: jp[0] - pc[0], y: jp[1] - pc[1], z: jp[2] - pc[2] }, a2 = { x: jp[0] - c[0], y: jp[1] - c[1], z: jp[2] - c[2] };
        let d;
        if (kind === 'knee' || kind === 'elbow') {
          d = R.JointData.revolute(a1, a2, { x: 1, y: 0, z: 0 });
          d.limitsEnabled = true;
          d.limits = kind === 'knee' ? [0, 2.4] : [-2.5, .05];   // knees bend back, elbows bend forward
        } else d = R.JointData.spherical(a1, a2);
        this.world.createImpulseJoint(d, f.bodies[pi], f.bodies[i], true);
      });
      f.pI = f.bodies.map(b => { const v = b.principalInertia(), q = b.principalInertiaLocalFrame(); return { v: { x: v.x, y: v.y, z: v.z }, q: { x: q.x, y: q.y, z: q.z, w: q.w } }; });
      this.resetState(f);
      this.fighters.push(f);
      this.capture(f); f.xfPrev.set(f.xf);
      return f;
    }

    resetState(f) {
      f.s = {
        yaw: f.spawn.yaw, phase: 0, gait: 0, muscle: 1, grounded: false, ground: 9, stam: 100, lastHit: -9,
        ko: 0, koDur: 0, koN: 0, mashCut: 0, daze: 0, down: 0, wake: 0, jumpT: 0, jcd: 0, air: false,
        kickUsed: false, dk: 0, dkLand: false, dkHit: null, hb: 0, hbcd: 0, hbHit: null, twist: 0, liftF: null, liftT: 0, lifting: false, stoop: 0, climbing: false,
        grip: 1, gvx: 0, gvy: 0, gvz: 0, danger: 0, alive: true, thudAt: -9, stepSide: 0, seed: Math.random() * 100, lastBy: null, lastByT: -9,
        arms: { l: ARM('l'), r: ARM('r') },
      };
    }

    removeFighter(f) {
      this.releaseAll(f);
      for (const g of this.fighters) for (const a of [g.s.arms.l, g.s.arms.r]) if (a.otherF === f) this.release(g, a, false);
      f.cols.forEach(c => this.parts.delete(c.handle));
      f.bodies.forEach(b => this.world.removeRigidBody(b));
      for (const g of this.fighters) if (g.s.liftF === f) g.s.liftF = null;
      this.fighters.splice(this.fighters.indexOf(f), 1);
    }

    respawn(f, x, z, yaw) {
      this.releaseAll(f);
      for (const g of this.fighters) for (const a of [g.s.arms.l, g.s.arms.r]) if (a.otherF === f) this.release(g, a, false);
      if (x !== undefined) { f.spawn.x = x; f.spawn.z = z; f.spawn.yaw = yaw || 0; }
      const qy = qaxis(0, 1, 0, f.spawn.yaw);
      PARTS.forEach(([n, p, c], i) => {
        const b = f.bodies[i], pos = vadd(qrot(qy, { x: c[0], y: c[1], z: c[2] }), f.spawn);
        b.setEnabled(true);
        b.setTranslation(pos, true); b.setRotation(qy, true);
        b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
      });
      this.resetState(f);
      this.capture(f); f.xfPrev.set(f.xf);
    }

    setInput(f, inp) { Object.assign(f.input, inp); }
    fighterOf(col) { const o = col && this.parts.get(col.handle); return o || null; }
    emit(e) { this.events.push(e); }
    snd(id, pos, v) { this.events.push({ t: 'snd', id, x: pos.x, y: pos.y, z: pos.z, v: clamp(v === undefined ? 1 : v, 0, 1) }); }

    // Puts a fighter into a given pose, for a new host taking over a running round.
    setPose(f, xf) {
      f.bodies.forEach((b, i) => {
        const o = i * 7;
        b.setTranslation({ x: xf[o], y: xf[o + 1], z: xf[o + 2] }, true); b.setRotation({ x: xf[o + 3], y: xf[o + 4], z: xf[o + 5], w: xf[o + 6] }, true);
        b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
      });
      const h = qrot(f.bodies[1].rotation(), { x: 0, y: 0, z: 1 });
      f.s.yaw = Math.atan2(h.x, h.z);
      this.capture(f); f.xfPrev.set(f.xf);
    }
    flagsOf(f) {
      const s = f.s, L = s.arms.l.mode === 'held', Rr = s.arms.r.mode === 'held';
      return (s.ko > 0 ? F_KO : 0) | (s.daze > 0 || s.down > 0 ? F_DAZE : 0) | (L ? F_HOLD_L : 0) | (Rr ? F_HOLD_R : 0) | (s.lifting ? F_LIFT : 0) | (s.climbing ? F_CLIMB : 0) | (s.air ? F_AIR : 0);
    }

    // ---------- the fixed step ----------
    step() {
      this.t += DT;
      this.world.gravity = { x: 0, y: -this.p.gravity, z: 0 };
      for (const m of this.movers) m(DT);
      for (const f of this.fighters) { f.xfPrev.set(f.xf); if (f.s.alive) this.control(f); }
      for (const b of this.belts) b.body.setNextKinematicTranslation({ x: b.at.x + b.v.x * DT, y: b.at.y, z: b.at.z + b.v.z * DT });
      this.world.step(this.eq);
      for (const b of this.belts) b.body.setTranslation(b.at, true);
      this.eq.drainContactForceEvents(e => this.onForce(e));
      for (const f of this.fighters) {
        if (f.s.alive) { this.actions(f); this.status(f); }
        this.capture(f);
        Object.assign(f.prev, f.input);
      }
    }

    // Copies body transforms into f.xf: 11 × [px,py,pz,qx,qy,qz,qw]. The view interpolates xfPrev -> xf.
    capture(f) {
      const xf = f.xf;
      f.bodies.forEach((b, i) => {
        const t = b.translation(), q = b.rotation(), o = i * 7;
        xf[o] = t.x; xf[o + 1] = t.y; xf[o + 2] = t.z; xf[o + 3] = q.x; xf[o + 4] = q.y; xf[o + 5] = q.z; xf[o + 6] = q.w;
      });
    }

    // ---------- muscles: balance, walking, arm poses ----------
    control(f) {
      const p = this.p, s = f.s, inp = f.input, bd = f.bodies;
      const pel = bd[0], tor = bd[1];
      s.muscle = s.ko > 0 ? 0 : s.down > 0 ? .3 : s.daze > 0 ? .35 : 1;
      if (s.wake > 0) s.muscle *= 1 - s.wake / .5;
      const m = s.muscle;

      // ground probe below the pelvis, ignoring this fighter's own limbs
      const pp = pel.translation();
      const ray = new this.R.Ray(pp, { x: 0, y: -1, z: 0 });
      const hit = this.world.castRay(ray, 1.3, true, undefined, undefined, undefined, undefined, c => { const o = this.parts.get(c.handle); return !o || o.f !== f; });
      s.ground = hit ? hit.timeOfImpact : 9;
      // what is underfoot: a belt or a swinging platform carries the fighter along
      const gb = hit && s.ground < p.rideHeight + .5 && !this.parts.has(hit.collider.handle) ? hit.collider.parent() : null;
      if (gb) {
        const fl = this.flow.get(hit.collider.handle), gv = fl || (gb.isFixed() ? null : pointVel(gb, { x: pp.x, y: pp.y - s.ground, z: pp.z }));
        s.gvx = gv ? gv.x : 0; s.gvy = gv && !fl ? gv.y : 0; s.gvz = gv ? gv.z : 0;
      } else if (s.grounded) s.gvx = s.gvy = s.gvz = 0;
      const heavy = gb && gb.isDynamic() ? gb : null;
      const wasAir = s.air;
      s.grounded = s.ground < p.rideHeight + .24 && s.jumpT <= 0;
      if (s.grounded) { if (wasAir && s.dkLand) { s.dk = 0; s.dkLand = false; s.down = .6; } s.air = false; s.kickUsed = false; }
      else if (s.ground > p.rideHeight + .5) s.air = true;

      // facing: aim while using hands or headbutting, otherwise the walking direction
      const mv = Math.hypot(inp.mx, inp.mz), arms = s.arms;
      const busy = arms.l.mode !== 'idle' || arms.r.mode !== 'idle' || s.hb > 0;
      let want = s.yaw;
      if (busy) want = inp.yaw; else if (mv > .15) want = Math.atan2(inp.mx, inp.mz);
      s.yaw += clamp(angDiff(s.yaw, want), -7 * DT, 7 * DT);

      const v = pel.linvel(), hs = Math.hypot(v.x - s.gvx, v.z - s.gvz);   // speed over the ground
      // the gait only runs while walking (or scrambling up a ledge), so a standing fighter settles
      const walking = (mv > .1 && hs > .25) || s.climbing;
      s.gait += ((walking ? 1 : 0) - s.gait) * Math.min(1, DT * 6);
      s.phase += DT * Math.PI * clamp(hs / .55, 1.2, 9) * (s.climbing ? 2 : 1) * s.gait;
      if (m <= 0) return;

      // reaching for something low: bend the knees and lean over it
      const low = !s.lifting && s.grounded && (arms.l.mode === 'reach' || arms.l.mode === 'held' || arms.r.mode === 'reach' || arms.r.mode === 'held') ? clamp((-.35 - inp.pitch) / .7, 0, 1) : 0;
      s.stoop += (low - s.stoop) * Math.min(1, DT * 9);

      // suspension: a bouncy spring that holds the pelvis up off the ground
      if (s.grounded && !s.climbing) {
        const err = p.rideHeight - .24 * s.stoop - s.ground;
        const F = clamp(TOTAL_MASS * (p.gravity + p.rideK * err - p.rideC * (v.y - s.gvy)), 0, TOTAL_MASS * p.gravity * 3);
        pel.applyImpulse({ x: 0, y: F * DT * m, z: 0 }, true);
        // the platform carries that weight where the feet are, so it tips
        if (heavy) heavy.applyImpulseAtPoint({ x: 0, y: -F * DT * m, z: 0 }, { x: pp.x, y: pp.y - s.ground, z: pp.z }, true);
      }

      // drive toward the wished velocity
      const sp = p.moveSpeed * (s.lifting ? .6 : 1) * Math.min(1, mv);
      const dx = (mv > .01 ? inp.mx / mv * sp : 0) + s.gvx, dz = (mv > .01 ? inp.mz / mv * sp : 0) + s.gvz;
      const ctrl = s.grounded ? 1 : .25;
      const ax = clamp((dx - v.x) * 7, -16, 16), az = clamp((dz - v.z) * 7, -16, 16);
      const k = TOTAL_MASS * DT * m * ctrl;
      pel.applyImpulse({ x: ax * k * .55, y: 0, z: az * k * .55 }, true);
      tor.applyImpulse({ x: ax * k * .45, y: 0, z: az * k * .45 }, true);

      // balance: PD torques pull pelvis, torso and head toward upright at the facing yaw
      const t = this.t + s.seed;
      const wob = (Math.sin(t * 1.7) * .05 + Math.sin(t * 3.1) * .03) * (1 + hs * .25);
      const qy = qaxis(0, 1, 0, s.yaw), fwdV = { x: Math.sin(s.yaw), y: 0, z: Math.cos(s.yaw) };
      // lean > 0 tips the torso back, lean < 0 tips it forward
      let lean = -clamp(hs * .05, 0, .2) - s.stoop * 1.1;
      if (s.hb > 0) lean = s.hb > .26 ? .25 : -.55;  // headbutt: rock back, then snap forward
      if (s.dk > 0) lean = .9;
      if (s.lifting) lean = .25;
      const balance = m * (s.lifting || s.climbing ? 2 : 1);
      s.twist *= .88;
      this.pdQuat(f, 0, qmul(qy, qaxis(0, 0, 1, wob * .6)), p.uprightKp * balance, p.uprightKd, -1);
      this.pdQuat(f, 1, qmul(qmul(qy, qaxis(0, 1, 0, s.twist)), qmul(qaxis(1, 0, 0, -lean), qaxis(0, 0, 1, wob))), p.uprightKp * balance, p.uprightKd, -1);
      this.pdQuat(f, 2, qmul(qy, qaxis(1, 0, 0, s.hb > 0 && s.hb <= .26 ? .2 : -wob * .5)), p.uprightKp * m * .8, p.uprightKd, -1);

      // legs: a sloppy sine gait synced to speed
      const amp = (Math.min(hs / p.moveSpeed, 1.2) * .55 * (s.grounded ? 1 : .4) + (s.climbing ? .6 : 0)) * s.gait;
      const ph = s.phase;
      for (const [u, l, sign] of [[7, 8, 1], [9, 10, -1]]) {
        let hip = -amp * Math.sin(ph) * sign, knee = .1 + amp * 1.1 * Math.max(0, Math.cos(ph) * sign);
        if (s.air && !s.climbing) { hip = -.35; knee = .7; }
        if (s.dk > 0) { hip = -1.45; knee = 0; }
        hip -= s.stoop * .75; knee += s.stoop * 1.35;
        this.pdQuat(f, u, qmul(qy, qaxis(1, 0, 0, hip)), p.limbKp * m, p.limbKd, 0);
        this.pdQuat(f, l, qmul(qy, qaxis(1, 0, 0, hip + knee)), p.limbKp * .8 * m, p.limbKd, u);
      }
      // footstep sounds on each half stride
      const half = Math.floor(ph / Math.PI);
      if (half !== s.stepSide) {
        s.stepSide = half;
        if (s.grounded && hs > .6) this.snd('brawl_footstep_squish', toWorld(bd[half & 1 ? 8 : 10], { x: 0, y: -.12, z: 0 }), .35 + hs * .12);
      }

      // arms
      const cp = Math.cos(inp.pitch), aim = { x: Math.sin(inp.yaw) * cp, y: Math.sin(inp.pitch), z: Math.cos(inp.yaw) * cp };
      const lift = s.lifting || s.climbing;
      for (const a of [arms.l, arms.r]) {
        const u = a.side === 'l' ? 3 : 5, l = u + 1, out = a.side === 'l' ? 1 : -1;
        if (a.mode === 'punch') {
          if (a.t < .06) {   // wind up: pull the fist back by the hip
            const back = { x: -Math.sin(s.yaw) * .5, y: -.85, z: -Math.cos(s.yaw) * .5 };
            this.pdAxis(f, u, back, p.limbKp * 1.6 * m, p.limbKd, 1); this.pdAxis(f, l, back, p.limbKp * 1.3 * m, p.limbKd, u);
          } else {
            this.pdAxis(f, u, aim, p.limbKp * 2.5 * m, p.limbKd, 1); this.pdAxis(f, l, aim, p.limbKp * 2.5 * m, p.limbKd, u);
          }
        } else if (a.mode === 'reach' || a.mode === 'held') {
          let dir = aim;
          if (lift) dir = { x: aim.x * .35, y: .94, z: aim.z * .35 };
          const boost = lift ? 1 + p.liftBoostForce / 150 : 1;
          this.pdAxis(f, u, dir, p.limbKp * 1.4 * m * boost, p.limbKd, 1); this.pdAxis(f, l, dir, p.limbKp * 1.2 * m * boost, p.limbKd, u);
        } else {   // guard: elbows bent, fists up in front
          this.pdQuat(f, u, qmul(qy, qmul(qaxis(1, 0, 0, -.35), qaxis(0, 0, 1, out * .15))), p.limbKp * .6 * m, p.limbKd, 1);
          this.pdQuat(f, l, qmul(qy, qaxis(1, 0, 0, -1.4)), p.limbKp * .5 * m, p.limbKd, u);
        }
      }

      // lifting and climbing assists
      if (s.lifting && arms.l.otherF) {   // carry them to a spot overhead. Someone awake struggles, so that takes longer.
        const o = arms.l.otherF, ob = [o.bodies[1], o.bodies[0]], tp = tor.translation(), tv = tor.linvel();
        const c = vmul(vadd(ob[0].translation(), ob[1].translation()), .5), cv = vmul(vadd(ob[0].linvel(), ob[1].linvel()), .5);
        const g = p.gravity, max = g * (o.s.ko > 0 ? 1.9 : 1.45) * (p.liftBoostForce / 1100) * m * (s.grounded ? 1 : .4);   // in the air there is nothing to push against
        const want = { x: (tp.x + fwdV.x * .1 - c.x) * 45 - (cv.x - tv.x) * 11, y: (tp.y + .8 - c.y) * 45 - (cv.y - tv.y) * 11 + g, z: (tp.z + fwdV.z * .1 - c.z) * 45 - (cv.z - tv.z) * 11 };
        const F = vmul(want, TOTAL_MASS * DT * Math.min(1, max / Math.max(.01, vlen(want))) * .5);
        for (const b of ob) b.applyImpulse(F, true);
        if (heavy && s.grounded) heavy.applyImpulseAtPoint({ x: 0, y: -2 * F.y, z: 0 }, { x: pp.x, y: pp.y - s.ground, z: pp.z }, true);
      }
      if (s.climbing) {
        let best = null;
        for (const a of [arms.l, arms.r]) if (a.mode === 'held' && a.isStatic) { const w = toWorld(a.other, a.a2); if (!best || w.y > best.y) best = w; }
        if (best) {   // haul the chest up to the hands, then over the edge
          const tp = tor.translation(), over = tp.y > best.y - .05;
          const d = vsub({ x: best.x + fwdV.x * (over ? .6 : 0), y: best.y + .35, z: best.z + fwdV.z * (over ? .6 : 0) }, tp), L = Math.max(.2, vlen(d));
          const F = TOTAL_MASS * p.gravity * 1.6 * m;
          tor.applyImpulse({ x: d.x / L * F * .6 * DT, y: (d.y / L * .45 + .5) * F * DT, z: d.z / L * F * .6 * DT }, true);
          // once the chest is over the edge, swing the hips up and over too
          const pq = pel.translation(), dp = vsub({ x: best.x + fwdV.x * .5, y: best.y + .3, z: best.z + fwdV.z * .5 }, pq), Lp = Math.max(.2, vlen(dp));
          const Fp = over ? F * .7 : F * .2;
          pel.applyImpulse({ x: dp.x / Lp * Fp * DT, y: Math.max(0, dp.y / Lp) * Fp * DT, z: dp.z / Lp * Fp * DT }, true);
        }
      }
    }

    // PD toward a target orientation. parent >= 0 gets the opposite torque (a muscle), -1 means none.
    pdQuat(f, i, qt, kp, kd, parent) {
      if (kp <= 0) return;
      const b = f.bodies[i], q = b.rotation();
      let e = qmul(qt, qconj(q));
      if (e.w < 0) e = { x: -e.x, y: -e.y, z: -e.z, w: -e.w };
      const sn = Math.hypot(e.x, e.y, e.z), ang = 2 * Math.atan2(sn, e.w);
      const ax = sn > 1e-6 ? { x: e.x / sn, y: e.y / sn, z: e.z / sn } : { x: 0, y: 0, z: 0 };
      this.torque(f, i, ax, ang, kp, kd, parent);
    }
    // PD that points the limb's long axis (local -Y, from joint to tip) along dir.
    pdAxis(f, i, dir, kp, kd, parent) {
      if (kp <= 0) return;
      const b = f.bodies[i], cur = qrot(b.rotation(), { x: 0, y: -1, z: 0 });
      const L = vlen(dir) || 1, d = { x: dir.x / L, y: dir.y / L, z: dir.z / L };
      const c = { x: cur.y * d.z - cur.z * d.y, y: cur.z * d.x - cur.x * d.z, z: cur.x * d.y - cur.y * d.x };
      const sn = vlen(c), ang = Math.atan2(sn, cur.x * d.x + cur.y * d.y + cur.z * d.z);
      const ax = sn > 1e-6 ? { x: c.x / sn, y: c.y / sn, z: c.z / sn } : { x: 0, y: 0, z: 0 };
      this.torque(f, i, ax, ang, kp, kd, parent);
    }
    torque(f, i, ax, ang, kp, kd, parent) {
      const b = f.bodies[i], w = b.angvel();
      const wp = parent >= 0 ? f.bodies[parent].angvel() : { x: 0, y: 0, z: 0 };
      // Stable (semi-implicit) PD: the wished angular acceleration is divided by 1 + kd·dt + kp·dt², then
      // multiplied by the real inertia tensor of the carried chain, so stiff gains don't overshoot at 60 Hz.
      const g = i < 3 ? CORE_GAIN[i] : 1, den = 1 + g * (kd * DT + kp * DT * DT);
      const al = { x: (kp * ang * ax.x - kd * (w.x - wp.x)) / den, y: (kp * ang * ax.y - kd * (w.y - wp.y)) / den, z: (kp * ang * ax.z - kd * (w.z - wp.z)) / den };
      const I = this.chainInertia(f, i);
      if (g !== 1) for (let k = 0; k < 9; k++) I[k] *= g;
      let tx = I[0] * al.x + I[1] * al.y + I[2] * al.z, ty = I[3] * al.x + I[4] * al.y + I[5] * al.z, tz = I[6] * al.x + I[7] * al.y + I[8] * al.z;
      const cap = (I[0] + I[4] + I[8]) / 3 * kp * 2.5, mag = Math.hypot(tx, ty, tz);
      if (mag > cap) { tx *= cap / mag; ty *= cap / mag; tz *= cap / mag; }
      const imp = { x: tx * DT, y: ty * DT, z: tz * DT };
      b.applyTorqueImpulse(imp, true);
      if (parent >= 0) { const r = parent === 0 ? .2 : .5; f.bodies[parent].applyTorqueImpulse({ x: -imp.x * r, y: -imp.y * r, z: -imp.z * r }, true); }
    }
    // World-space inertia tensor (row-major 3×3) of body i and the bodies it carries, about its joint.
    chainInertia(f, i) {
      const o = toWorld(f.bodies[i], JOINT_LOCAL[i]), M = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (const k of CHAIN[i]) {
        const b = f.bodies[k], pi = f.pI[k], q = qmul(b.rotation(), pi.q);
        const ex = qrot(q, { x: 1, y: 0, z: 0 }), ey = qrot(q, { x: 0, y: 1, z: 0 }), ez = qrot(q, { x: 0, y: 0, z: 1 });
        const E = [[ex.x, ey.x, ez.x], [ex.y, ey.y, ez.y], [ex.z, ey.z, ez.z]], D = [pi.v.x, pi.v.y, pi.v.z];
        const c = b.translation(), d = [c.x - o.x, c.y - o.y, c.z - o.z], dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], m = PARTS[k][4];
        for (let r = 0; r < 3; r++) for (let s2 = 0; s2 < 3; s2++)
          M[r * 3 + s2] += E[r][0] * D[0] * E[s2][0] + E[r][1] * D[1] * E[s2][1] + E[r][2] * D[2] * E[s2][2] + m * ((r === s2 ? dd : 0) - d[r] * d[s2]);
      }
      return M;
    }

    // ---------- button actions after each physics step ----------
    actions(f) {
      const p = this.p, s = f.s, inp = f.input, pr = f.prev, bd = f.bodies;
      const can = s.ko <= 0 && s.muscle > .3;
      const fwd = { x: Math.sin(s.yaw), y: 0, z: Math.cos(s.yaw) };
      const cp = Math.cos(inp.pitch), aim = { x: Math.sin(inp.yaw) * cp, y: Math.sin(inp.pitch), z: Math.cos(inp.yaw) * cp };

      // hands: tap = punch, hold = reach and grab
      for (const a of [s.arms.l, s.arms.r]) {
        const key = a.side === 'l' ? 'gl' : 'gr', held = !!inp[key], pressed = held && !pr[key];
        const lo = bd[a.side === 'l' ? 4 : 6], hc = f.cols[a.side === 'l' ? 4 : 6];
        a.cd = Math.max(0, a.cd - DT);
        if (!can) { if (a.mode === 'held') this.release(f, a, true); a.mode = 'idle'; continue; }
        if (a.mode === 'idle' && pressed && a.cd <= 0) { a.mode = 'punch'; a.t = 0; a.fired = false; a.hit = new Set(); }
        if (a.mode === 'punch') {
          a.t += DT;
          if (a.t >= .06 && !a.fired) {
            a.fired = true;
            lo.applyImpulse({ x: aim.x * p.punchImpulse, y: aim.y * p.punchImpulse, z: aim.z * p.punchImpulse }, true);
            s.twist = (a.side === 'l' ? -1 : 1) * .45;
            this.snd('brawl_punch_whoosh', toWorld(lo, HAND_TIP), .6);
          }
          if (a.fired && a.t < .3) this.strike(f, hc, 'punch', a.hit);
          if (a.t > .22) { a.mode = held ? 'reach' : 'idle'; a.cd = .1; }
        } else if (a.mode === 'reach') {
          if (!held) a.mode = 'idle';
          else if (a.cd <= 0) this.tryGrab(f, a, hc, lo);
        } else if (a.mode === 'held') {
          if (a.otherF) { a.otherF.s.lastBy = f.id; a.otherF.s.lastByT = this.t; }   // a throw counts too
          if (!held || !a.other || !a.joint || !a.joint.isValid()) this.release(f, a, true);
          else {
            const sep = vlen(vsub(toWorld(lo, HAND_TIP), toWorld(a.other, a.a2)));
            if (p.grabStiffness * sep > p.grabBreakForce) { this.release(f, a, true); a.mode = held ? 'reach' : 'idle'; a.cd = .4; }
          }
        }
      }
      const L = s.arms.l, Rr = s.arms.r;
      s.lifting = !!(can && inp.jump && L.mode === 'held' && Rr.mode === 'held' && L.otherF && L.otherF === Rr.otherF);
      // letting go of someone overhead throws them where you aim
      if (s.lifting) { s.liftF = L.otherF; s.liftT = .3; }
      else if (s.liftF) {
        s.liftT -= DT;
        if (can && L.mode !== 'held' && Rr.mode !== 'held' && !inp.gl && !inp.gr) {
          const v = p.throwSpeed, dir = { x: aim.x * .5 + fwd.x * .5, z: aim.z * .5 + fwd.z * .5 };
          if (s.liftF.s.alive) {
            s.liftF.bodies.forEach((b, i) => b.applyImpulse({ x: dir.x * v * PARTS[i][4], y: v * .42 * PARTS[i][4], z: dir.z * v * PARTS[i][4] }, true));
            s.liftF.s.down = Math.max(s.liftF.s.down, .5);
            this.snd('brawl_punch_whoosh', s.liftF.bodies[0].translation(), 1);
            this.emit({ t: 'throw', by: f.id, who: s.liftF.id });
          }
          s.liftF = null;
        } else if (s.liftT <= 0) s.liftF = null;
      }
      // climbing: Space while a hand holds the arena above chest height (or while hanging)
      const ty = bd[1].translation().y, high = a => a.mode === 'held' && a.isStatic && (!s.grounded || toWorld(a.other, a.a2).y > ty - .1);
      s.climbing = can && !!inp.jump && !s.lifting && (high(L) || high(Rr));
      // hands tire while they carry the whole body, so nobody hangs from a wall for the rest of the round
      const hangs = !s.grounded && ((L.mode === 'held' && !L.otherF) || (Rr.mode === 'held' && !Rr.otherF));
      s.grip = clamp(s.grip + (hangs ? -DT / p.gripTime : s.grounded ? DT / 2 : 0), 0, 1);
      if (hangs && s.grip <= 0) for (const a of [L, Rr]) if (a.mode === 'held' && !a.otherF) { this.release(f, a, true); a.cd = 1.2; }

      // jump
      s.jcd = Math.max(0, s.jcd - DT); s.jumpT = Math.max(0, s.jumpT - DT);
      if (can && inp.jump && !pr.jump && s.grounded && s.jcd <= 0 && !s.lifting && s.muscle >= .9) {
        f.bodies.forEach((b, i) => b.applyImpulse({ x: 0, y: PARTS[i][4] * p.jumpSpeed, z: 0 }, true));
        s.jumpT = .25; s.jcd = .45; s.air = true; s.kickUsed = false; s.grounded = false;
      }
      // dropkick: kick held in the air launches both feet forward
      if (can && inp.kick && s.air && !s.kickUsed && s.jumpT <= .2) {
        s.kickUsed = true; s.dk = .45; s.dkHit = new Set(); s.dkLand = true;
        for (const i of [8, 10]) bd[i].applyImpulse({ x: fwd.x * p.dropkickImpulse, y: 1.5, z: fwd.z * p.dropkickImpulse }, true);
        bd[0].applyImpulse({ x: fwd.x * p.dropkickImpulse * .5, y: 0, z: fwd.z * p.dropkickImpulse * .5 }, true);
        this.snd('brawl_punch_whoosh', bd[0].translation(), .9);
      }
      if (s.dk > 0) { s.dk = Math.max(0, s.dk - DT); this.strike(f, f.cols[8], 'kick', s.dkHit); this.strike(f, f.cols[10], 'kick', s.dkHit); }
      // headbutt
      s.hbcd = Math.max(0, s.hbcd - DT);
      if (can && inp.head && !pr.head && s.hbcd <= 0) {
        s.hb = .3; s.hbcd = .7; s.hbHit = new Set();
        const hd = { x: aim.x * .8 + fwd.x * .2, y: 0, z: aim.z * .8 + fwd.z * .2 };
        bd[2].applyImpulse({ x: hd.x * p.headbuttImpulse, y: .5, z: hd.z * p.headbuttImpulse }, true);
        bd[1].applyImpulse({ x: hd.x * p.headbuttImpulse * .9, y: 0, z: hd.z * p.headbuttImpulse * .9 }, true);
        bd[0].applyImpulse({ x: hd.x * p.headbuttImpulse * .6, y: 0, z: hd.z * p.headbuttImpulse * .6 }, true);
      }
      if (s.hb > 0) { s.hb = Math.max(0, s.hb - DT); if (s.hb < .27) this.strike(f, f.cols[2], 'head', s.hbHit); }
    }

    // Checks one striking collider against other fighters. Each strike hits a given fighter once.
    strike(f, col, kind, hitSet) {
      const found = [];
      this.world.contactPairsWith(col, other => {
        const o = this.parts.get(other.handle);
        if (!o || o.f === f || !o.f.s.alive || hitSet.has(o.f)) return;
        let touching = false;
        this.world.contactPair(col, other, m => { if (m.numContacts() > 0 && m.contactDist(0) < .03) touching = true; });
        if (touching) { hitSet.add(o.f); found.push(o); }
      });
      for (const o of found) this.hit(f, o, col, kind);
    }

    hit(att, o, col, kind) {
      const p = this.p, ab = col.parent(), vb = o.f.bodies[o.i];
      const va = ab.linvel(), vv = vb.linvel(), rel = vsub(va, vv), rs = vlen(rel);
      const base = kind === 'head' ? 24 : kind === 'kick' ? 28 : 16;
      const part = o.name === 'head' ? 1.6 : BIG.has(o.name) ? 1 : .5;
      const dmg = base * clamp(rs / 5, .35, 1.6) * part;
      const imp = (kind === 'head' ? p.headbuttImpulse * .6 : kind === 'kick' ? p.dropkickImpulse * .9 : p.punchImpulse * .7) * clamp(rs / 5, .4, 1.4);
      const dir = rs > .1 ? { x: rel.x / rs, y: rel.y / rs * .5 + .15, z: rel.z / rs } : { x: Math.sin(att.s.yaw), y: .15, z: Math.cos(att.s.yaw) };
      vb.applyImpulse({ x: dir.x * imp, y: dir.y * imp, z: dir.z * imp }, true);
      o.f.bodies[1].applyImpulse({ x: dir.x * imp * .4, y: 0, z: dir.z * imp * .4 }, true);
      const at = vb.translation();
      if (kind === 'head') this.snd('brawl_headbutt_crack', at, clamp(dmg / 30, .4, 1));
      this.snd(dmg >= 18 ? 'brawl_hit_heavy' : 'brawl_hit_light', at, clamp(dmg / 30, .25, 1));
      this.emit({ t: 'hit', by: att.id, who: o.f.id, part: o.name, kind, dmg: Math.round(dmg) });
      // a solid hit, or any hit on someone holding you, makes them let go
      for (const a of [o.f.s.arms.l, o.f.s.arms.r]) if (a.mode === 'held' && (a.otherF === att || dmg >= 20)) { this.release(o.f, a, true); a.mode = 'idle'; a.cd = .5; }
      this.damage(o.f, dmg, att);
    }

    damage(f, dmg, by) {
      const s = f.s;
      if (s.ko > 0 || !s.alive) return;
      s.stam -= dmg; s.lastHit = this.t;
      if (by) { s.lastBy = by.id; s.lastByT = this.t; }
      if (dmg >= 14) s.daze = Math.max(s.daze, .45);
      if (s.stam <= 0) this.knockout(f);
    }

    knockout(f) {
      const s = f.s, p = this.p;
      s.koN++;
      s.koDur = Math.min(7, p.koBaseDuration + 1.5 * (s.koN - 1));
      s.ko = s.koDur; s.mashCut = 0; s.stam = 0;
      this.releaseAll(f);
      const h = f.bodies[2].translation();
      this.snd('brawl_ko_bell', h, 1); this.snd('brawl_ko_groan', h, .8);
      this.emit({ t: 'ko', who: f.id, n: s.koN, dur: s.koDur });
    }

    // Big impacts on the head or torso from the world or props cost stability and make thuds.
    onForce(e) {
      const a = this.parts.get(e.collider1()), b = this.parts.get(e.collider2()), F = e.totalForceMagnitude();
      for (const [x, y] of [[a, b], [b, a]]) {
        if (!x || (y && y.f === x.f)) continue;
        const s = x.f.s;
        if (F > (BIG.has(x.name) ? 1100 : 1800) && this.t - s.thudAt > .14) {
          s.thudAt = this.t;
          this.snd('brawl_body_thud', x.f.bodies[x.i].translation(), clamp(F / 9000, .2, 1));
        }
        if (!y && BIG.has(x.name) && x.name !== 'pelvis' && F > this.p.koThreshold) {
          const dmg = Math.min(35, (F - this.p.koThreshold) / this.p.koThreshold * 18) * (x.name === 'head' ? 1.4 : 1);
          if (dmg > 1) this.damage(x.f, dmg, s.lastBy && this.t - s.lastByT < 3 ? this.fighters.find(g => g.id === s.lastBy) : null);
        }
      }
    }

    // timers, knockout recovery and elimination
    status(f) {
      const s = f.s, inp = f.input, pr = f.prev;
      s.daze = Math.max(0, s.daze - DT); s.down = Math.max(0, s.down - DT); s.wake = Math.max(0, s.wake - DT);
      if (s.ko > 0) {
        const mashed = (inp.jump && !pr.jump) || ((Math.abs(inp.mx) > .5 || Math.abs(inp.mz) > .5) && !(Math.abs(pr.mx) > .5 || Math.abs(pr.mz) > .5)) || (inp.gl && !pr.gl) || (inp.gr && !pr.gr);
        if (mashed && s.mashCut < s.koDur * .35) { const c = Math.min(s.koDur * .045, s.koDur * .35 - s.mashCut); s.mashCut += c; s.ko -= c; }
        s.ko -= DT;
        if (s.ko <= 0) { s.ko = 0; s.stam = 55; s.wake = .5; this.snd('brawl_wakeup_pop', f.bodies[2].translation(), .8); this.emit({ t: 'wake', who: f.id }); }
      } else if (this.t - s.lastHit > 1.2) s.stam = Math.min(100, s.stam + 12 * DT);
      const at = f.bodies[0].translation(), how = this.hazard ? this.hazard(at.x, at.y, at.z) : '';
      s.danger = how ? s.danger + DT : 0;
      if (at.y < this.killY || s.danger > .22) this.eliminate(f, at.y < this.killY ? 'fall' : how);
    }

    eliminate(f, how) {
      const s = f.s, at = f.bodies[0].translation();
      if (!s.alive) return;
      s.alive = false; this.releaseAll(f);
      for (const g of this.fighters) for (const a of [g.s.arms.l, g.s.arms.r]) if (a.otherF === f) this.release(g, a, false);
      this.snd('brawl_elim_splash_or_fall', at, 1);
      this.emit({ t: 'elim', who: f.id, by: s.lastBy && this.t - s.lastByT < 6 ? s.lastBy : '', how, x: at.x, y: at.y, z: at.z });
      f.bodies.forEach(b => b.setEnabled(false));   // out of the way of everyone still playing
    }

    // ---------- grabbing ----------
    // A reaching hand grabs the nearest surface within 16 cm of the fist: another fighter, a prop or the arena.
    tryGrab(f, a, hc, lo) {
      const tip = toWorld(lo, HAND_TIP);
      const pr = this.world.projectPoint(tip, true, undefined, undefined, undefined, undefined, c => {
        const o = this.parts.get(c.handle);
        return o ? o.f !== f && o.f.s.alive : !this.slick.has(c.handle) && (f.s.grip > .25 || f.s.grounded);
      });
      if (!pr) return;
      const pt = pr.point;
      if (!pr.isInside && vlen(vsub(pt, tip)) > .16) return;
      const ob = pr.collider.parent();
      if (!ob) return;
      const o = this.parts.get(pr.collider.handle);
      const a2 = toLocal(ob, pr.isInside ? tip : pt);
      a.joint = this.world.createImpulseJoint(this.R.JointData.spring(0, this.p.grabStiffness, this.p.grabDamping, HAND_TIP, a2), lo, ob, true);
      a.mode = 'held'; a.other = ob; a.a2 = a2; a.otherF = o ? o.f : null; a.isStatic = ob.isFixed();
      this.snd('brawl_grab_attach', tip, .7);
      this.emit({ t: 'grab', who: f.id, side: a.side, on: a.otherF ? a.otherF.id : 'world' });
    }
    release(f, a, sound) {
      if (a.joint) { try { if (a.joint.isValid()) this.world.removeImpulseJoint(a.joint, true); } catch (e) { } }
      if (a.mode === 'held' && sound) this.snd('brawl_grab_release', toWorld(f.bodies[a.side === 'l' ? 4 : 6], HAND_TIP), .5);
      a.joint = null; a.other = null; a.otherF = null; a.a2 = null; a.isStatic = false;
      if (a.mode === 'held') a.mode = 'idle';
    }
    releaseAll(f) { for (const a of [f.s.arms.l, f.s.arms.r]) this.release(f, a, false); }

    // Public status for HUDs and tools.
    info(f) {
      const s = f.s;
      return { id: f.id, stam: s.stam, ko: s.ko, koN: s.koN, alive: s.alive, muscle: s.muscle, grip: s.grip, grounded: s.grounded, grabL: s.arms.l.mode === 'held', grabR: s.arms.r.mode === 'held', lifting: s.lifting, climbing: s.climbing };
    }
  }
  B.Sim = Sim;
  B.TOTAL_MASS = TOTAL_MASS;
  if (typeof module !== 'undefined' && module.exports) module.exports = B;
})(typeof window !== 'undefined' ? window : globalThis);
