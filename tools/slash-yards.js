'use strict';
// Places the free-standing pieces that close up the open ground on the Slasher maps (YARDS in src/maps.js).
//   node tools/slash-yards.js camp          prints the list for one map
// It repeatedly finds the most exposed walkable ground and puts the piece there that blocks the most sight, always
// leaving GAP metres of running room round it. Rerun it (with that map's list emptied) when a landmark moves.
const fs = require('fs'), vm = require('vm'), path = require('path');
const window = { THREE: { Raycaster: class {}, MeshLambertMaterial: class {}, MeshBasicMaterial: class {} } };
const ctx = vm.createContext({ window, console });
const load = (f, h = '') => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', f + '.js'), 'utf8').replace(/\}\)\(\);\s*$/, h + '})();'), ctx, { filename: f });
load('maps'); load('maps2'); load('core', 'LM.rotBox=rotBox;');
const { LM } = window, GAP = 1.85, GOAL = 9;
// how many halls, how many pieces at most, and which pieces suit the map (repeats = more often)
const PLAN = {
  camp: [4, 120, ['wall', 'ell', 'tee', 'zed', 'ell', 'stack', 'block', 'low']],
  farm: [4, 110, ['wall', 'ell', 'ell', 'tee', 'zed', 'stack', 'block', 'low']],
  shift: [2, 60, ['stack', 'stack', 'wall', 'ell', 'block', 'low']],
  abbey: [3, 80, ['wall', 'ell', 'ell', 'tee', 'zed', 'block', 'low']],
  timber: [3, 80, ['stack', 'wall', 'ell', 'zed', 'tee', 'block', 'low']],
};
// water and the camp fire stay open
const OPEN = { camp: [[9, 27, -48, -33], [-12, -6, -8, -2]] };
const name = process.argv[2], [halls, most, kit] = PLAN[name], def = LM.MAPS[name](), S = def.bounds[1] + .4;
const solid = [], keep = [...(OPEN[name] || [])];
for (const [x, y, z, w, h, d, , f] of def.boxes) if (f !== 1 && y + h > .05) solid.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2, y < 1.3 && y + h >= 1.6]);
for (const [t, x, z, r, y = 0] of def.props) { const i = LM.E.propInfo(t), [a, b, c, d] = LM.rotBox(i, r || 0); solid.push([x + a, x + b, z + c, z + d, y < 1.3 && y + i.maxy >= 1.6]); }
if (def.gen) solid.push([def.gen[0] - .8, def.gen[0] + .8, def.gen[1] - .5, def.gen[1] + .5, false]);
for (const [x, z] of def.fuseSpots) keep.push([x - 1.6, x + 1.6, z - 1.6, z + 1.6]);
for (const [x, z] of [...def.killerSpawn, ...def.spawns]) keep.push([x - .9, x + .9, z - .9, z + .9]);
for (const [x, z, turned] of [...def.vaults, ...def.pallets]) keep.push(turned ? [x - 4.4, x + 4.4, z - 1, z + 1] : [x - 1, x + 1, z - 4.4, z + 4.4]);
for (const [x, z] of def.climbs || []) keep.push([x - 1.6, x + 1.6, z - 1.6, z + 1.6]);
for (const s of [-1, 1]) keep.push(s < 0 ? [-4, 4, -S - 2, -S + 5] : [-4, 4, S - 5, S + 2]);

const N = Math.round(2 * S), tall = new Uint8Array(N * N * 4), M = N * 2; // half-metre wall grid
const fill = ([a, b, c, d]) => { for (let i = Math.max(0, Math.floor((a + S) * 2)); i < Math.min(M, Math.ceil((b + S) * 2)); i++) for (let j = Math.max(0, Math.floor((c + S) * 2)); j < Math.min(M, Math.ceil((d + S) * 2)); j++) tall[j * M + i] = 1; };
solid.filter(r => r[4]).forEach(fill);
const RAYS = Array.from({ length: 20 }, (_, a) => [Math.cos(a * Math.PI / 10), Math.sin(a * Math.PI / 10)]);
const sight = (x, z) => { // mean distance seen from a spot, capped at the fog
  let sum = 0;
  for (const [dx, dz] of RAYS) { let t = .5; for (; t < 26; t += .5) { const i = (x + dx * t + S) * 2 | 0, j = (z + dz * t + S) * 2 | 0; if (i < 0 || j < 0 || i >= M || j >= M || tall[j * M + i]) break; } sum += t; }
  return sum / RAYS.length;
};
const field = new Float32Array(N * N), blocked = (x, z) => solid.some(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]);
const scan = (x1, x2, z1, z2) => { for (let j = Math.max(0, z1 + S | 0); j < Math.min(N, z2 + S); j++) for (let i = Math.max(0, x1 + S | 0); i < Math.min(N, x2 + S); i++) { const x = i + .5 - S, z = j + .5 - S; field[j * N + i] = blocked(x, z) ? 0 : sight(x, z); } };
scan(-S, S, -S, S);
const free = (r, gap) => r[0] > .6 + GAP - S && r[1] < S - .6 - GAP && r[2] > .6 + GAP - S && r[3] < S - .6 - GAP &&
  !solid.some(s => r[0] - gap < s[1] && r[1] + gap > s[0] && r[2] - gap < s[3] && r[3] + gap > s[2]) &&
  !keep.some(s => r[0] - .5 < s[1] && r[1] + .5 > s[0] && r[2] - .5 < s[3] && r[3] + .5 > s[2]);
const turnRect = ([x, z, w, d], cx, cz, t) => { const [a, b] = [[x, z], [-z, x], [-x, -z], [z, -x]][t], W = t % 2 ? d : w, D = t % 2 ? w : d; return [cx + a - W / 2, cx + a + W / 2, cz + b - D / 2, cz + b + D / 2]; };
const r = LM.rng(name.length * 977 + name.charCodeAt(0)), T = LM.YARD.LOOK[name][0], out = [], used = {};
const mean = () => { let s = 0, n = 0; for (const v of field) if (v) { s += v; n++; } return s / n; };
const before = mean();
for (let n = 0; n < halls + most; n++) {
  const isHall = n < halls, spots = [];
  for (let i = 0; i < N * N; i++) if (field[i] > GOAL) spots.push([field[i] + r() * 3, i]);
  spots.sort((a, b) => b[0] - a[0]);
  let best = null;
  for (let k = 0; k < (isHall ? 900 : 160) && k < spots.length; k++) {
    const i = spots[isHall ? k * Math.max(1, spots.length / 900 | 0) : k][1], cx = (i % N) - S + (r() < .5 ? .5 : 0), cz = (i / N | 0) - S + (r() < .5 ? .5 : 0);
    for (let q = 0; q < (isHall ? 4 : 5); q++) {
      const piece = isHall ? 'hall' : kit[r() * kit.length | 0], t = isHall ? q : r() * 4 | 0;
      const parts = isHall ? [[0, 0, 16.4, 14.4]] : LM.YARD.parts(piece, T), rects = parts.map(p => turnRect(p, cx, cz, t));
      if (!rects.every(a => free(a, isHall ? 0 : GAP))) continue;
      let gain = 0;
      for (const a of rects) for (let x = a[0]; x <= a[1]; x += 1) for (let z = a[2]; z <= a[3]; z += 1) gain += field[Math.min(N - 1, z + S | 0) * N + Math.min(N - 1, x + S | 0)] - GOAL * .5;
      if (isHall) gain /= 250; else gain = gain * (.7 + r() * .6) / (1 + .25 * (used[piece] || 0) / kit.filter(v => v === piece).length);
      if (piece === 'low') gain *= .8;
      if (!best || gain > best[0]) best = [gain, piece, cx, cz, t];
    }
  }
  if (!best) { if (isHall) continue; break; }
  const [, piece, cx, cz, t] = best; used[piece] = (used[piece] || 0) + 1;
  const parts = piece === 'hall' ? [[0, 0, 13.5, 11.5]] : LM.YARD.parts(piece, T);
  for (const p of parts) { const a = turnRect(p, cx, cz, t); solid.push([...a, p[4] !== 1.1]); if (p[4] !== 1.1) fill(a); }
  if (piece === 'hall') keep.push(...[-1, 1].flatMap(s => [turnRect([s * 6.5, 0, 9, 2], cx, cz, t), turnRect([s * -3.9, s * -5.5, 2.4, 6], cx, cz, t)]));
  scan(cx - 16, cx + 16, cz - 16, cz + 16);
  out.push([piece, cx, cz, t]);
}
scan(-S, S, -S, S);
console.error(name, 'mean sight', before.toFixed(1), '->', mean().toFixed(1), 'with', out.length, 'pieces', JSON.stringify(used));
console.log(JSON.stringify(out).replace(/"/g, "'").replace(/\],\[/g, '], ['));
