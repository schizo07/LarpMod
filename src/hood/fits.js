// Worst Neighbours Ever: things events build on a lot. No DOM and no three.js.
//
// A lot can carry one of these at a time (`xt` on its record: [which, since, a number]). Each is a list of plain shapes
// relative to the middle of the lawn. sim.js makes colliders of them, on the host and on every page that walks its own
// neighbour, and view.js draws the same list, so what you see is what you bump into.
//   s 'b' box, 'c' cylinder, 's' ball   p where   e half sizes (a cylinder: radius, half height; a ball: radius)
//   c colour   r turned about y   n only for show   t wood, stone, metal or glass   k a name for client.js to animate
(function (root) {
  'use strict';
  const N = root.LM.Hood, J = root.LM.Jenga, INK = 0x171925, cream = 0xfff2d2, red = 0xe8473c, gold = 0xffc534;
  const box = (x, y, z, a, b, c, col, o) => Object.assign({ s: 'b', p: [x, y, z], e: [a, b, c], c: col }, o);
  const rod = (x, y, z, r, h, col, o) => Object.assign({ s: 'c', p: [x, y, z], e: [r, h], c: col }, o);
  const ball = (x, y, z, r, col, o) => Object.assign({ s: 's', p: [x, y, z], e: [r], c: col }, o);
  const show = { n: 1 };

  // The walls of a square maze, carved the same way everywhere from its number.
  function maze(seed) {
    const r = J.rng(seed * 13 + 5), n = 5, seen = new Set([12]), open = new Set(), stack = [12], D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (stack.length) {
      const a = stack[stack.length - 1], x = a % n, z = Math.floor(a / n), next = D.map(d => [x + d[0], z + d[1]]).filter(([i, j]) => i >= 0 && j >= 0 && i < n && j < n && !seen.has(j * n + i));
      if (!next.length) { stack.pop(); continue; } const [i, j] = next[Math.floor(r() * next.length)], b = j * n + i; open.add(Math.min(a, b) + ':' + Math.max(a, b)); seen.add(b); stack.push(b);
    }
    const w = 1.84, H = 1.15, o = [], leaf = [0x4f9a3c, 0x5fae48], at = i => (i - n / 2) * w;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * n + i, x = at(i) + w / 2, z = at(j) + w / 2;
      if (i < n - 1 && !open.has(a + ':' + (a + 1))) o.push(box(at(i + 1), H, z, .16, H, w / 2 + .15, leaf[(i + j) % 2]));
      if (j < n - 1 && !open.has(a + ':' + (a + n))) o.push(box(x, H, at(j + 1), w / 2 + .15, H, .16, leaf[(i + j) % 2]));
    }
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {   // the outside, with a way in on each side
      if (i !== (s > 0 ? 0 : 4)) o.push(box(at(i) + w / 2, H, s * n / 2 * w, w / 2 + .15, H, .16, leaf[i % 2]));
      if (i !== (s > 0 ? 3 : 1)) o.push(box(s * n / 2 * w, H, at(i) + w / 2, .16, H, w / 2 + .15, leaf[i % 2]));
    }
    return o;
  }
  // Steps winding up round the middle: n of them, `up` metres apart, turning `turn` each.
  const stairs = (n, r, up, turn, col, size) => Array.from({ length: n }, (_, i) => box(Math.cos(i * turn) * r, .28 + i * up, Math.sin(i * turn) * r, size, .1, size, col[i % col.length], { r: -i * turn, t: 'wood' }));

  const FIT = N.FIT = {
    // hangs a long way under the lot, wider than it
    net: { n: 'umbrella', parts: () => [rod(0, -9.2, 0, 8.8, .12, 0xe8473c), ...Array.from({ length: 12 }, (_, i) => { const a = (i + .5) / 12 * 6.283; return box(Math.cos(a) * 6.2, -9.02, Math.sin(a) * 6.2, 2.5, .05, 1.1, i % 2 ? cream : 0xe8473c, { n: 1, r: -a }); }), rod(0, -9, 0, 2.6, .1, 0x2b3a63, show), ball(0, -9, 0, .5, gold, show), rod(0, -11.8, 0, .14, 2.8, 0x8a4628, show), rod(0, -14.6, 0, .34, .14, 0x8a4628, show)] },
    tree: { n: 'tree house', need: 2.6, top: 5.2, parts: () => [
      rod(0, 2.5, 0, .62, 2.5, 0x7a4e2d, { t: 'wood' }), rod(0, .25, 0, .95, .25, 0x6b4226, show), ...stairs(9, 1.42, .58, .78, [0xd9a45a, 0xc08a48], .46),
      box(0, 5.05, 0, 2, .13, 2, 0xc08a48, { t: 'wood' }), box(0, 5.02, 0, 2.08, .08, 2.08, 0x6b4226, show),
      box(-1.2, 6, -1.85, .75, .85, .08, 0xd9a45a, { t: 'wood' }), box(1.2, 6, -1.85, .75, .85, .08, 0xd9a45a, { t: 'wood' }), box(-1.9, 6, 0, .08, .85, 1.9, 0xc9995c, { t: 'wood' }), box(0, 6.95, -.4, 2.2, .1, 1.7, 0xe8473c), box(0, 7.1, -.4, 1.2, .1, 1, 0xb02a24, show),
      ...[[2.1, 5.6, 1.4, .95], [-2, 7.1, 1.1, 1.05], [.6, 7.8, -1.6, 1.25], [-1.4, 7.7, -1.5, 1], [2.1, 6.9, -1.2, .9]].map(([x, y, z, r], i) => ball(x, y, z, r, i % 2 ? 0x4f9a3c : 0x6fb84e, show)),
    ] },
    maze: { n: 'hedge maze', need: 4.6, parts: x => maze(x[2]) },
    // the number is 1 while the fence is live
    gate: { n: 'security fence', house: 1, need: 4.8, parts: x => { const w = 3.6, z = -1.3, o = []; for (const a of [-1, 1]) for (const b of [-1, 1]) o.push(rod(a * w, 1.4, z + b * w, .15, 1.4, 0x3c4356, { t: 'metal' }), ball(a * w, 2.9, z + b * w, .22, gold, { n: 1, k: 'lamp' })); if (x[2]) for (const s of [-1, 1]) { o.push(box(0, 1.4, z + s * w, w, 1.4, .07, 0x35d9ff, { t: 'glass', k: 'field' }), box(s * w, 1.4, z, .07, 1.4, w, 0x35d9ff, { t: 'glass', k: 'field' })); } return o; } },
    cake: { n: 'birthday cake', need: 3.8, parts: () => [
      rod(0, .5, 0, 3.6, .5, 0xffb3cf), rod(0, .95, 0, 3.68, .09, 0xfff6e6, show), rod(0, .12, 0, 3.75, .1, 0xc9ccd6, show), rod(0, 1.45, 0, 2.5, .48, 0xfff2d2), rod(0, 1.9, 0, 2.57, .08, 0xff7aa8, show), rod(0, 2.35, 0, 1.4, .45, 0xffb3cf), rod(0, 2.78, 0, 1.47, .07, 0xfff6e6, show),
      ...Array.from({ length: 12 }, (_, i) => ball(Math.cos(i * .524) * 3.45, 1.06, Math.sin(i * .524) * 3.45, .16, i % 2 ? red : cream, show)), ...Array.from({ length: 8 }, (_, i) => ball(Math.cos(i * .785) * 2.3, 2, Math.sin(i * .785) * 2.3, .14, red, show)),
      ...Array.from({ length: 5 }, (_, i) => rod(Math.cos(i * 1.257) * .9, 3.1, Math.sin(i * 1.257) * .9, .07, .3, [0x3f8de0, gold, 0x4fbf52][i % 3], show)), ...Array.from({ length: 5 }, (_, i) => ball(Math.cos(i * 1.257) * .9, 3.52, Math.sin(i * 1.257) * .9, .1, 0xffa62e, { n: 1, k: 'lamp' })),
    ] },
    // the fire drill: a tower of platforms with a button on top
    climb: { n: 'fire tower', need: 3.4, top: 8.75, parts: () => [
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => box(a * .8, 4.3, b * .8, .13, 4.3, .13, red, { t: 'metal' })), ...[1.6, 3.4, 5.2, 7].map(y => box(0, y, 0, .9, .07, .9, 0x3c4356, show)),
      ...Array.from({ length: 12 }, (_, i) => { const a = i * .92; return box(Math.cos(a) * 2.05, .35 + i * .7, Math.sin(a) * 2.05, .62, .11, .62, i % 2 ? gold : 0x3f8de0, { r: -a }); }), box(0, 8.6, 0, 1.6, .13, 1.6, cream), box(0, 8.55, 0, 1.68, .09, 1.68, INK, show),
    ] },
    // no way in but the vent round the back
    vault: { n: 'bank', need: 4.4, parts: () => {
      const w = 3.1, h = 1.55, a = 0xd8d2c2, o = [box(-w, h, 0, .22, h, w, a, { t: 'stone' }), box(w, h, 0, .22, h, w, a, { t: 'stone' }), box(0, h, w, w + .22, h, .22, a, { t: 'stone' })];
      for (const s of [-1, 1]) o.push(box(s * 1.92, h, -w, 1.4, h, .22, a, { t: 'stone' }));
      o.push(box(0, 2.55, -w, .55, .55, .22, 0x8b93a6, { t: 'metal' }), box(0, 3.25, 0, w + .45, .18, w + .45, 0xb9b2a0, { t: 'stone' }), box(0, 3.5, 0, w + .1, .1, w + .1, 0x8b8474, show));
      for (const x of [-2.3, -.8, .8, 2.3]) o.push(rod(x, h, w + .5, .2, h, cream, { t: 'stone' })); o.push(box(0, 3.3, w + .55, w + .3, .3, .34, cream, show), box(0, 3.3, w + .92, 1.2, .2, .04, 0x3d8b4b, show));
      o.push(rod(0, 1.3, w + .1, .01, .01, INK, show), box(0, 1.2, w + .25, .75, 1.05, .06, 0x565f76, show), ball(0, 1.2, w + .32, .22, gold, show)); return o;
    } },
    office: { n: 'server room', need: 3.2, parts: () => [
      box(0, 1.2, -2.2, 2.4, 1.2, .14, 0x2f3a55), box(-2.4, 1.2, -.9, .14, 1.2, 1.4, 0x2f3a55), box(2.4, 1.2, -.9, .14, 1.2, 1.4, 0x2f3a55), box(0, .42, -1.35, 1.3, .42, .45, 0xc08a48, { t: 'wood' }), box(0, 1.25, -1.6, .62, .36, .06, INK, show), box(0, 1.25, -1.53, .54, .29, .03, 0x57e7a0, { n: 1, k: 'screen' }), box(0, .88, -1.1, .4, .03, .16, 0xc9ccd6, show),
      ...[-1, 1].flatMap(s => [box(s * 1.85, .95, -1.7, .4, .95, .36, 0x22242e, { t: 'metal' }), ...[.4, .8, 1.2, 1.6].map(y => box(s * 1.85, y, -1.33, .3, .05, .02, y > 1 ? 0x57e7a0 : 0xffb02e, { n: 1, k: 'lamp' }))]),
    ] },
    rock: { n: 'rock', need: 2, parts: () => [rod(0, .3, 0, 1.15, .3, 0x7a7488, { t: 'stone' }), ball(0, .35, 0, .8, 0x8f8a9e, show), ball(.7, .2, .4, .45, 0x6a6478, show), ball(-.6, .2, -.5, .5, 0x6a6478, show)] },
    beacon: { n: 'beacon', need: 3, parts: () => [rod(0, .2, 0, 2, .2, 0x8b93a6, { t: 'stone' }), rod(0, 2.1, 0, 1.05, 1.8, cream), ...[.9, 2.2, 3.5].map(y => rod(0, y, 0, 1.1, .3, red, show)), rod(0, 4.1, 0, 1.4, .14, INK, show), rod(0, 4.8, 0, .7, .6, 0xfff0a8, { n: 1, k: 'lamp' }), rod(0, 5.55, 0, .95, .15, red, show), ball(0, 5.7, 0, .4, red, show)] },
    disco: { n: 'dance floor', need: 2.6, parts: () => [...Array.from({ length: 25 }, (_, i) => box((i % 5 - 2) * 1.05, .02, (Math.floor(i / 5) - 2) * 1.05, .5, .035, .5, [0xe04fb5, 0x3f8de0, gold, 0x57e7a0, 0xb05cff][(i * 3 + Math.floor(i / 5)) % 5], { n: 1, k: 'tile' })), ...[-1, 1].map(s => rod(s * 2.5, 2.1, 0, .09, 2.1, 0x3c4356, { t: 'metal' })), box(0, 4.2, 0, 2.6, .09, .09, 0x3c4356, show), ball(0, 3.5, 0, .55, 0xe8ecff, { n: 1, k: 'spin' })] },
    eye: { n: 'evil eye', need: 2.4, parts: () => [rod(0, .5, 0, 1.3, .5, 0x3a2540, { t: 'stone' }), rod(0, 1.3, 0, .7, .4, 0x54305c, { t: 'stone' }), ball(0, 3, 0, 1.2, 0xfff2d2), ...Array.from({ length: 6 }, (_, i) => box(Math.cos(i * 1.047) * 1.05, .9, Math.sin(i * 1.047) * 1.05, .14, .9, .14, 0x54305c, { n: 1, r: -i * 1.047 }))] },
    stall: { n: 'market stall', need: 2.4, parts: () => [box(0, .5, 0, 1.4, .5, .5, 0xc08a48, { t: 'wood' }), box(0, 1.03, 0, 1.5, .06, .6, cream, show), ...[-1, 1].map(s => rod(s * 1.35, 1.2, -.4, .07, 1.2, 0x8a5a2c, show)), ...Array.from({ length: 6 }, (_, i) => box((i - 2.5) * .52, 2.42, .1, .26, .07, .95, i % 2 ? cream : red, show)), ...[[-.9, 0x3f8de0], [-.3, gold], [.35, 0xb05cff], [.95, 0x57e7a0]].map(([x, c]) => ball(x, 1.25, .05, .17, c, show))] },
    console: { n: 'launch console', need: 2, parts: () => [box(0, .45, 0, .75, .45, .55, 0x3c4356, { t: 'metal' }), box(0, .96, 0, .82, .08, .62, gold, show), ...[-.5, 0, .5].map(x => box(x, .97, .5, .12, .085, .14, INK, show)), rod(0, 1.12, -.05, .34, .09, INK, show), rod(0, 1.24, -.05, .26, .1, 0xff3b2f, { n: 1, k: 'lamp' })] },
    boards: { n: 'boarded up', house: 1, need: 4.6, parts: () => { const o = []; for (let i = 0; i < 3; i++) o.push(box(0, .5 + i * .72, 1.98, 1.05, .16, .09, i % 2 ? 0x8a5a2c : 0xa8743a, { t: 'wood' })); o.push(box(0, 1.25, 2.1, .3, .22, .04, 0xffcf3f, show)); return o; } },
  };
  N.FITS = Object.keys(FIT);
  // face: which way the lot's front is. The lists are written for a front along +z.
  N.fitParts = (xt, face) => { const F = FIT[N.FITS[xt[0]]], o = F ? F.parts(xt) : []; if (face < 0) for (const p of o) { p.p[2] *= -1; if (p.r) p.r *= -1; } return o; };
  if (typeof module !== 'undefined' && module.exports) module.exports = N;
})(typeof window !== 'undefined' ? window : globalThis);
