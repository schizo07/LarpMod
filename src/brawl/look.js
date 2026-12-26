// Wobble Brawl fighters: round, squashy wrestlers built in code. Every colour has its own costume, so you can
// tell who is who in a pile-up. Each of the 11 bodies is one mesh with painted vertices, to keep drawing cheap.
// A fighter.glb (see BrawlAssetManifest.js) replaces all of this if one is ever added.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const B = LM.Brawl = LM.Brawl || {};
  const T = root.THREE;
  let shared = null;
  const skin = () => shared || (shared = LM.E && LM.E.mat ? LM.E.mat(0xffffff, { vertexColors: true }) : new T.MeshLambertMaterial({ vertexColors: true }));
  const COSTUMES = ['chef', 'fins', 'cone', 'viking', 'crown', 'bunny', 'topper', 'mask', 'party', 'propeller'];
  B.COSTUMES = COSTUMES;

  // Collects shapes with a colour and a place, then joins them into one mesh.
  class Clay {
    constructor() { this.list = []; }
    add(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx === undefined ? 1 : sx, sy === undefined ? sx === undefined ? 1 : sx : sy, sz === undefined ? sx === undefined ? 1 : sx : sz)));
      this.list.push([g, new T.Color(color)]);
      return this;
    }
    ball(r, color, x, y, z, sx, sy, sz) { return this.add(new T.SphereGeometry(r, 16, 11), color, x, y, z, 0, 0, 0, sx, sy, sz); }
    tube(r1, r2, h, color, x, y, z, rx, ry, rz) { return this.add(new T.CylinderGeometry(r1, r2, h, 14), color, x, y, z, rx, ry, rz); }
    pill(hh, r, color, x, y, z) { return this.add(B.capsuleGeometry(hh, r), color, x, y, z); }
    box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new T.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
    ring(r, t, color, x, y, z, rx, ry, rz) { return this.add(new T.TorusGeometry(r, t, 7, 20), color, x, y, z, rx, ry, rz); }
    mesh(material) {
      let n = 0; for (const [g] of this.list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
      let o = 0;
      for (const [g, c] of this.list) {
        const k = g.attributes.position.count;
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
        for (let i = 0; i < k; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
        o += k; g.dispose();
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
      const m = new T.Mesh(geo, material || skin());
      m.castShadow = true; m.receiveShadow = true; m.userData.graybox = true;
      return m;
    }
  }
  const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 18);
  const shade = (c, k) => new T.Color(c).multiplyScalar(k);
  const tint = (c, k) => new T.Color(c).lerp(new T.Color(0xffffff), k);

  // Hats sit on a head of radius .2 whose centre is the origin. Facing +Z.
  function hat(c, kind, color) {
    const dark = shade(color, .55), pale = tint(color, .55);
    if (kind === 'chef') { c.tube(.15, .145, .11, 0xffffff, 0, .2, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; c.ball(.085, 0xffffff, Math.cos(a) * .1, .31, Math.sin(a) * .1); } c.ball(.12, 0xffffff, 0, .35, 0); c.ring(.15, .012, color, 0, .16, 0, Math.PI / 2); }
    else if (kind === 'fins') { c.add(lathe([[0, .24], [.07, .23], [.15, .17], [.205, .06], [.215, -.03]]), dark); c.add(new T.ConeGeometry(.1, .24, 4), dark, 0, .28, -.03, -.35, .785, 0, .35, 1, 1.15); for (const s of [-1, 1]) c.add(new T.ConeGeometry(.055, .16, 4), dark, s * .23, .03, -.02, 0, 0, -s * 1.9, 1, 1, .4); c.ring(.205, .015, pale, 0, 0, .0, Math.PI / 2 - .1); }
    else if (kind === 'cone') { c.add(new T.CylinderGeometry(.035, .15, .34, 16), 0xff7a1f, 0, .32, 0); c.tube(.098, .122, .07, 0xffffff, 0, .31, 0); c.tube(.055, .073, .05, 0xffffff, 0, .42, 0); c.box(.36, .03, .36, 0xe8641a, 0, .16, 0, 0, .3); }
    else if (kind === 'viking') { c.add(lathe([[0, .255], [.09, .24], [.17, .17], [.215, .06], [.218, .02]]), 0x9aa7b3); c.ring(.214, .022, 0xc98f3a, 0, .035, 0, Math.PI / 2); c.box(.04, .24, .05, 0xc98f3a, 0, .15, .165, -.55); for (const s of [-1, 1]) { c.tube(.05, .06, .08, 0xc98f3a, s * .22, .1, 0, 0, 0, s * 1.35); c.add(new T.CylinderGeometry(.034, .048, .12, 10), 0xf4ead2, s * .285, .14, 0, 0, 0, -s * .75); c.add(new T.ConeGeometry(.034, .16, 10), 0xf4ead2, s * .325, .255, 0, 0, 0, -s * .08); } }
    else if (kind === 'crown') { c.tube(.165, .155, .09, 0xffce3a, 0, .2, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; c.add(new T.ConeGeometry(.042, .12, 4), 0xffce3a, Math.sin(a) * .145, .295, Math.cos(a) * .145, 0, a); c.ball(.02, i % 2 ? 0xff4f6d : 0x5ad7ff, Math.sin(a) * .147, .362, Math.cos(a) * .147); c.ball(.022, i % 2 ? 0x5ad7ff : 0xff4f6d, Math.sin(a) * .165, .2, Math.cos(a) * .165); } c.ball(.13, dark, 0, .21, 0, 1, .7, 1); }
    else if (kind === 'bunny') { for (const s of [-1, 1]) { c.pill(.13, .052, color, s * .085, .34, -.02); c.pill(.1, .03, 0xfff0f5, s * .085, .34, .015); } c.ball(.213, color, 0, .012, -.02, 1, 1, 1); c.ball(.05, 0xffffff, 0, .2, .08); }
    else if (kind === 'topper') { c.tube(.14, .13, .26, 0x23232b, 0, .31, 0); c.tube(.24, .24, .025, 0x23232b, 0, .175, 0); c.tube(.136, .134, .055, 0xd8374b, 0, .222, 0); c.ring(.045, .01, 0x23232b, .075, .035, .19); }
    else if (kind === 'mask') { c.add(lathe([[0, .232], [.08, .222], [.16, .165], [.214, .05], [.214, -.05], [.17, -.14]]), color, 0, 0, -.012); for (let i = 0; i < 5; i++) c.box(.045, .13 - Math.abs(i - 1.5) * .02, .075, 0xffd23f, 0, .235 - i * i * .014, .1 - i * .075, -.5 + i * .33); c.add(new T.TorusGeometry(.06, .017, 7, 16), 0xffffff, -.08, .035, .186, 0, -.35); c.add(new T.TorusGeometry(.06, .017, 7, 16), 0xffffff, .08, .035, .186, 0, .35); }
    else if (kind === 'party') { c.add(new T.ConeGeometry(.12, .3, 16), 0xff5fa8, .03, .32, 0, 0, 0, -.18); for (let i = 0; i < 3; i++) c.ring(.093 - i * .032, .011, [0xffe45a, 0x5ad7ff, 0xffffff][i], .012 + i * .015, .23 + i * .085, 0, Math.PI / 2, .18); c.ball(.042, 0xffe45a, .058, .475, 0); for (const s of [-1, 1]) c.ball(.05, 0xff7aa8, s * .135, -.045, .155, 1, .7, .4); }
    else { c.add(lathe([[0, .245], [.09, .23], [.17, .16], [.212, .05], [.212, .02]]), pale); for (let i = 0; i < 3; i++) c.add(new T.SphereGeometry(.216, 8, 9, i * 2.094, 1.047, 0, 1.42), color, 0, .012, 0, 0, 0, 0, 1, 1.08, 1); c.box(.24, .018, .14, dark, 0, .045, .235, .18); c.tube(.01, .01, .09, 0x333a44, 0, .29, 0); }
  }

  // f: { id, color, costume? }. Returns the 11 groups plus the open and knocked-out eyes.
  B.look = function (f) {
    const color = new T.Color(f.color), kind = COSTUMES[((f.costume === undefined ? B.PART_NAMES.length : f.costume) | 0) % COSTUMES.length];
    const dark = shade(color, .5), mid = shade(color, .8), pale = tint(color, .62), glove = kind === 'topper' ? 0xffffff : kind === 'chef' ? 0xfff3d6 : dark, boot = shade(color, .32);
    const clay = Array.from({ length: 11 }, () => new Clay()), [pel, tor, head] = clay;
    // trunks and a champion's belt
    pel.ball(.19, dark, 0, 0, 0, 1.12, .92, 1.02).ring(.196, .026, 0x2a2430, 0, .1, 0, Math.PI / 2).ball(.06, 0xffcf4a, 0, .1, .19, 1.15, .85, .45).ball(.028, 0xfff3c0, 0, .1, .213, 1, 1, .5);
    // a pear-shaped body with a pale tummy
    tor.add(lathe([[0, -.31], [.11, -.3], [.2, -.23], [.24, -.12], [.232, 0], [.2, .11], [.15, .19], [.09, .25], [0, .28]]), color).ball(.17, pale, 0, -.07, .105, 1, 1.18, .82);
    if (kind === 'topper') tor.box(.1, .05, .03, 0xd8374b, 0, .17, .165).box(.03, .05, .04, 0xa82638, 0, .17, .17);
    if (kind === 'viking') tor.box(.07, .44, .03, 0x7a4e2a, .02, -.03, .215, -.12, 0, .55);
    if (kind === 'crown') { tor.ring(.17, .045, 0xfff6ea, 0, .16, 0, Math.PI / 2); tor.add(new T.CylinderGeometry(.13, .29, .46, 14, 1, true, 1.9, 2.5), 0xc2304a, 0, -.09, -.05); }
    if (kind === 'mask') tor.add(new T.CylinderGeometry(.13, .3, .44, 14, 1, true, 1.9, 2.5), 0xffd23f, 0, -.08, -.05);
    if (kind === 'chef') for (let i = 0; i < 3; i++) for (const s of [-1, 1]) tor.ball(.018, 0xe0453a, s * .06, .05 - i * .085, .235 - Math.abs(i - 1) * .006);
    if (kind === 'bunny') pel.ball(.075, 0xffffff, 0, .02, -.21);
    if (kind === 'fins') tor.add(new T.ConeGeometry(.1, .2, 4), dark, 0, .02, -.24, -1.2, .785, 0, .35, 1, 1);
    // head: big face, small mouth
    head.ball(.205, color, 0, 0, 0, 1.02, 1.06, 1).ball(.172, pale, 0, -.025, .055, 1, .98, .96);
    for (const s of [-1, 1]) head.ball(.036, mid, s * .2, -.01, 0, .7, 1, 1);
    head.add(new T.TorusGeometry(.036, .009, 6, 12, Math.PI), 0x3a2028, 0, -.085, .205, -.25, 0, Math.PI);
    hat(head, kind, color);
    for (const [up, lo] of [[3, 4], [5, 6]]) {
      clay[up].ball(.088, color, 0, .085, 0).pill(.07, .072, color);
      clay[lo].ball(.07, color, 0, .09, 0).pill(.05, .066, mid).ring(.066, .02, 0xffffff, 0, -.045, 0, Math.PI / 2).ball(.096, glove, 0, -.125, 0, 1, .98, 1.12).ball(.042, glove, up === 3 ? -.055 : .055, -.1, .072);
    }
    for (const [up, lo] of [[7, 8], [9, 10]]) {
      clay[up].ball(.105, dark, 0, .08, 0).pill(.06, .088, dark);
      clay[lo].ball(.082, color, 0, .09, 0).pill(.05, .074, color).tube(.083, .087, .07, boot, 0, -.06, 0).ball(.09, boot, 0, -.095, .032, .98, .62, 1.5).box(.15, .025, .25, 0xf4efe4, 0, -.138, .035);
    }
    const parts = clay.map(c => { const g = new T.Group(); g.add(c.mesh()); return g; });
    const eyes = new T.Group(), out = new T.Group(), open = new Clay(), shut = new Clay();
    for (const s of [-1, 1]) {
      open.ball(.05, 0xffffff, s * .072, 0, .012, 1, 1.28, .55).ball(.025, 0x15151c, s * .064, -.005, .036, 1, 1.25, .5).ball(.009, 0xffffff, s * .064 + .008, .012, .048);
      for (const r of [-1, 1]) shut.box(.09, .02, .02, 0x2a1a22, s * .075, .035, .19, 0, s * .3, r * .785);
    }
    eyes.position.set(0, .035, .172);
    const plain = new T.MeshBasicMaterial({ vertexColors: true });
    for (const [g, c] of [[eyes, open], [out, shut]]) { const m = c.mesh(plain); m.castShadow = false; g.add(m); g.userData.graybox = true; parts[2].add(g); }
    if (kind === 'propeller') { const s = new Clay().box(.34, .012, .045, 0xff5a4a, 0, 0, 0, .15).box(.045, .014, .34, 0x4fb4ff, 0, .004, 0, 0, 0, .15).mesh(); s.position.y = .335; s.userData.spin = 1; parts[2].add(s); eyes.userData.spin = s; }
    out.visible = false;
    return { parts, eyes, out };
  };
  B.Clay = Clay;
})(typeof window !== 'undefined' ? window : globalThis);
