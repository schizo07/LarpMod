// LarpMod Prop Hunt: where the real props stand. LM.PH.layout(def, seed) moves a map's props to new, believable
// places. The host publishes the seed (hs.ps) with the round, so every page builds the same room.
// Only plain arithmetic and LM.rng are used here: the result has to be identical in every browser.
(function () {
  'use strict';
  const LM = window.LM = window.LM || {};
  const set = s => new Set(s.split(' '));
  // plumbing, ovens and vehicles stay where the map put them
  const FIXED = set('car tractor toilet sink bathtub stove washer hydrant mailbox dumpster');
  // tall or one-sided things only make sense with their back to a wall
  const WALL = set('bookshelf wardrobe whiteboard fridge vending filecab shelf grandclock piano tv drawers counter copier bed');
  // these like the edge of a room, but may stand anywhere
  const EDGE = set('plant lamp bin bucket barrel crate candelabra globe coatrack watercooler sofa armchair bench desk trashbag haybale acunit');
  // small things that live on tables; on the floor they are treated as ordinary props
  const ITEM = set('mug can kettle microwave radio teddy computer smallbox toolbox fruitcrate gascan bucket melon ball');
  const SURF = { table: 1, ctable: 1, desk: 1, counter: 1, drawers: 1, shelf: 1 };
  // things only found on some surfaces, and only in the room they belong to
  const HOME = { computer: set('desk box'), kettle: set('counter table drawers box'), microwave: set('counter table drawers box'), fruitcrate: set('counter table box') };
  const SEAT = set('chair officechair'), EXTRA = set('plant lamp bin bucket ball smallbox can mug cone tire crate barrel pumpkin trashbag');
  const SHELF_TOP = 1.62;

  const quarter = q => ((q | 0) % 4 + 4) % 4;
  const turn = (x, z, q) => q === 0 ? [x, z] : q === 1 ? [z, -x] : q === 2 ? [-x, -z] : [-z, x];
  const round = v => Math.round(v * 1000) / 1000;
  const topOf = t => t === 'shelf' ? SHELF_TOP : LM.E.propInfo(t).maxy;
  // footprint of a prop: [x1, x2, z1, z2]
  function foot(t, x, z, q) {
    const i = LM.E.propInfo(t), a = turn(i.minx, i.minz, q), b = turn(i.maxx, i.maxz, q);
    return [x + Math.min(a[0], b[0]), x + Math.max(a[0], b[0]), z + Math.min(a[1], b[1]), z + Math.max(a[1], b[1])];
  }
  const hits = (a, b, pad) => a[0] < b[1] + pad && a[1] > b[0] - pad && a[2] < b[3] + pad && a[3] > b[2] - pad;

  // the solid shape of a map: boxes a body bumps into, floors and the doorways cut in the walls
  function survey(def) {
    const S = [], CELL = 2, grid = new Map();
    const put = o => {
      o.i = S.length; S.push(o);
      for (let i = Math.floor(o.x1 / CELL); i <= Math.floor(o.x2 / CELL); i++) for (let k = Math.floor(o.z1 / CELL); k <= Math.floor(o.z2 / CELL); k++) {
        const key = i * 4096 + k; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(o);
      }
    };
    for (const [x, y, z, w, h, d, , flag] of def.boxes) {
      if (flag === 1 && !(h > 0 && h <= .05 && w >= .4 && d >= .4)) continue; // looks only (thin floor covers count)
      put({ x1: x - w / 2, x2: x + w / 2, y1: y, y2: y + h, z1: z - d / 2, z2: z + d / 2, ghost: flag === 2 });
    }
    for (const [x, z, s] of def.trees || []) put({ x1: x - .25 * s, x2: x + .25 * s, y1: 0, y2: 4 * s, z1: z - .25 * s, z2: z + .25 * s });
    let mark = 0;
    const near = (x1, x2, z1, z2) => {
      const out = []; mark++;
      for (let i = Math.floor(x1 / CELL); i <= Math.floor(x2 / CELL); i++) for (let k = Math.floor(z1 / CELL); k <= Math.floor(z2 / CELL); k++)
        for (const o of grid.get(i * 4096 + k) || []) if (o.m !== mark) { o.m = mark; if (o.x1 < x2 && o.x2 > x1 && o.z1 < z2 && o.z2 > z1) out.push(o); }
      return out;
    };
    const floorAt = (x, z, y) => {
      let f = 0;
      for (const o of near(x - .001, x + .001, z - .001, z + .001)) if (!o.ghost && o.y2 <= y + .12 && o.y2 > f) f = o.y2;
      return f;
    };
    // a doorway is a lintel with nothing under it and wall on both sides
    const doors = [];
    for (const o of S) {
      const w = o.x2 - o.x1, d = o.z2 - o.z1, along = w >= d, L = Math.max(w, d), T = Math.min(w, d);
      if (o.ghost || T > .45 || L < .8 || L > 6 || o.y1 < 1.8) continue;
      const x = (o.x1 + o.x2) / 2, z = (o.z1 + o.z2) / 2, y = floorAt(x, z, o.y1 - 1), rise = o.y1 - y;
      if (rise < 1.8 || rise > 3.8) continue;
      const solid = (px, pz) => near(px - .02, px + .02, pz - .02, pz + .02).some(q => q.y1 < y + 1 && q.y2 > y + 1.6);
      const e = L / 2 + .06;
      if (solid(x, z) || !(along ? solid(x - e, z) && solid(x + e, z) : solid(x, z - e) && solid(x, z + e))) continue;
      const reach = 1.25;
      doors.push({ x, z, y, along, L, gap: [o.x1, o.x2, o.z1, o.z2],
        zone: along ? [o.x1 - .1, o.x2 + .1, z - reach, z + reach] : [x - reach, x + reach, o.z1 - .1, o.z2 + .1],
        sides: along ? [[x, z - .8], [x, z + .8]] : [[x - .8, z], [x + .8, z]] });
    }
    // brick skins and plaster facings can give two lintels for one opening
    const one = [];
    for (const d of doors) if (!one.some(e => Math.abs(e.x - d.x) < .5 && Math.abs(e.z - d.z) < .5 && Math.abs(e.y - d.y) < .3)) one.push(d);
    return { S, near, floorAt, doors: one };
  }

  // rooms on one storey: half-metre cells joined without crossing a wall or a doorway
  function rooms(V, b, y) {
    const C = .5, nx = Math.ceil((b[1] - b[0]) / C), nz = Math.ceil((b[3] - b[2]) / C), id = new Int32Array(nx * nz).fill(-2);
    const fill = (r, pad) => {
      for (let i = Math.max(0, Math.floor((r[0] - pad - b[0]) / C)); i <= Math.min(nx - 1, Math.floor((r[1] + pad - b[0]) / C)); i++)
        for (let k = Math.max(0, Math.floor((r[2] - pad - b[2]) / C)); k <= Math.min(nz - 1, Math.floor((r[3] + pad - b[2]) / C)); k++) id[i * nz + k] = -1;
    };
    for (const o of V.S) if (o.y2 > y + .5 && o.y1 < y + 1.7) fill([o.x1 + .02, o.x2 - .02, o.z1 + .02, o.z2 - .02], 0);
    for (const d of V.doors) if (Math.abs(d.y - y) < .5) fill(d.gap, 0);
    const list = [];
    for (let s = 0; s < id.length; s++) {
      if (id[s] !== -2) continue;
      const n = list.length, cells = [s]; id[s] = n;
      for (let h = 0; h < cells.length; h++) {
        const i = Math.floor(cells[h] / nz), k = cells[h] % nz;
        for (const [a, c] of [[i - 1, k], [i + 1, k], [i, k - 1], [i, k + 1]]) if (a >= 0 && c >= 0 && a < nx && c < nz && id[a * nz + c] === -2) { id[a * nz + c] = n; cells.push(a * nz + c); }
      }
      list.push(cells);
    }
    const at = j => [b[0] + (Math.floor(j / nz) + .5) * C, b[2] + (j % nz + .5) * C];
    // the room a point is in; next to a wall, the closest open cell
    const of = (x, z) => {
      const i0 = Math.floor((x - b[0]) / C), k0 = Math.floor((z - b[2]) / C); let best = -1, bd = 9;
      for (let i = i0 - 2; i <= i0 + 2; i++) for (let k = k0 - 2; k <= k0 + 2; k++) {
        if (i < 0 || k < 0 || i >= nx || k >= nz || id[i * nz + k] < 0) continue;
        const [cx, cz] = at(i * nz + k), d = (cx - x) * (cx - x) + (cz - z) * (cz - z);
        if (d < bd) { bd = d; best = id[i * nz + k]; }
      }
      return best;
    };
    return { list, at, of };
  }

  function layout(def, seed) {
    const r = LM.rng(Math.imul(seed | 0, 2654435761) ^ 0x5bd1e995), V = survey(def), b = def.bounds;
    const inf = LM.E.propInfo, storey = new Map();
    const roomsAt = y => { const k = Math.round(y * 4); if (!storey.has(k)) storey.set(k, rooms(V, b, y)); return storey.get(k); };
    const src = def.props.map(([t, x, z, q, y], i) => ({ t, x, z, q: quarter(q), y: y || 0, i, kids: [], up: null }));

    // ----- what stands on what -----
    for (const p of src) {
      let best = null;
      for (const o of src) {
        if (o === p || o.y >= p.y - .1) continue;
        const f = foot(o.t, o.x, o.z, o.q), gap = Math.abs(p.y - o.y - topOf(o.t));
        if (p.x < f[0] || p.x > f[1] || p.z < f[2] || p.z > f[3] || gap > .22 && Math.abs(p.y - o.y - inf(o.t).maxy) > .22) continue;
        if (!best || gap < best.gap) best = { o, gap };
      }
      p.up = best && best.o;
    }
    const items = [], groups = [];
    for (const p of src) {
      p.y = p.up ? p.y : V.floorAt(p.x, p.z, p.y);
      // a small thing on a desk, counter or built-in worktop is laid out again on its own
      p.item = ITEM.has(p.t) && (p.up ? !!SURF[p.up.t] : worktop(p.x, p.z, p.y) !== null);
      if (p.item) items.push(p);
    }
    for (const p of src) {
      if (p.item || p.up) continue;
      if (SEAT.has(p.t)) { // chairs belong to the closest table or desk
        let bd = .8;
        for (const o of src) {
          if (!(o.t === 'table' || o.t === 'desk' || o.t === 'umbrella') || o.item || o.up || Math.abs(o.y - p.y) > .1) continue;
          const f = foot(o.t, o.x, o.z, o.q), g = Math.max(f[0] - p.x, p.x - f[1], f[2] - p.z, p.z - f[3]);
          if (g < bd) { bd = g; p.seat = o; }
        }
        if (p.seat) { p.seat.kids.push(p); continue; }
      }
      groups.push(p);
    }
    for (const p of src) if (p.up && !p.item) { let o = p.up; while (o.up) o = o.up; (o.seat || o).kids.push(p); }

    // a built-in surface under a point, about table height, indoors: {x1, x2, z1, z2, y}
    function worktop(x, z, y) {
      const o = V.near(x - .001, x + .001, z - .001, z + .001).find(q => !q.ghost && Math.abs(q.y2 - y) < .12);
      if (!o || Math.min(o.x2 - o.x1, o.z2 - o.z1) > 3) return null;
      const under = V.floorAt(x, z, o.y2 - .4);
      return o.y2 - under > .35 && o.y2 - under < 1.25 ? o : null;
    }
    const tops = [];
    for (const p of items) if (!p.up) { const o = worktop(p.x, p.z, p.y); if (o && !tops.includes(o)) tops.push(o); }
    // the same furniture without anything on it yet: desks, benches and tables of the size already in use
    for (const o of V.S) {
      if (o.ghost || tops.includes(o) || !tops.some(q => Math.abs(q.y2 - q.y1 - o.y2 + o.y1) < .01 && Math.abs((q.x2 - q.x1) * (q.z2 - q.z1) - (o.x2 - o.x1) * (o.z2 - o.z1)) < .01)) continue;
      if (worktop((o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2, o.y2) === o) tops.push(o);
    }

    // ----- places to keep clear -----
    const keep = V.doors.map(d => ({ r: d.zone, y: d.y }));
    for (const [x1, z1, x2, z2, top, y0] of def.climbs || []) {
      const low = y0 === undefined ? V.floorAt(x1, z1, top - .5) : y0, g = 1;
      keep.push({ r: [x1 - g, x1 + g, z1 - g, z1 + g], y: low }, { r: [x2 - g, x2 + g, z2 - g, z2 + g], y: top });
    }
    for (const [x, z, y] of def.spawns || []) keep.push({ r: [x - .45, x + .45, z - .45, z + .45], y: V.floorAt(x, z, y || 0) });
    const placed = [];

    // may this prop stand here? air: free floor wanted around it
    function fits(t, x, z, q, y, air, own) {
      const f = foot(t, x, z, q), i = inf(t), hi = y + i.maxy;
      if (f[0] < b[0] || f[1] > b[1] || f[2] < b[2] || f[3] > b[3]) return false;
      if (keep.some(k => Math.abs(k.y - y) < 1.2 && hits(f, k.r, 0))) return false;
      for (const p of placed) if (p.y < hi && p.y + p.h > y && hits(f, p.f, Math.max(.08, own ? .1 : Math.min(air, p.h > .5 ? air : .1)))) return false;
      for (const o of V.near(f[0] - air, f[1] + air, f[2] - air, f[3] + air)) {
        if (o.y2 <= y + .05 || o.y1 >= hi) continue;
        if (o.x1 < f[1] - .005 && o.x2 > f[0] + .005 && o.z1 < f[3] - .005 && o.z2 > f[2] + .005) return false;
        if (air > .2 && o.y2 > y + .42) return false;
      }
      const e = .04;
      for (const [px, pz] of [[x, z], [f[0] + e, f[2] + e], [f[1] - e, f[2] + e], [f[0] + e, f[3] - e], [f[1] - e, f[3] - e]]) if (Math.abs(V.floorAt(px, pz, y) - y) > .05) return false;
      return true;
    }
    // slide back from a point to the wall behind; one wall must cover the whole back
    function backed(t, x, z, q, y) {
      const f = foot(t, x, z, q), h = Math.min(1.3, inf(t).maxy * .7), [bx, bz] = turn(0, -1, q);
      const R = 9, sweep = [bx < 0 ? x - R : f[0] + .04, bx > 0 ? x + R : f[1] - .04, bz < 0 ? z - R : f[2] + .04, bz > 0 ? z + R : f[3] - .04];
      const dist = o => bx < 0 ? x - o[1] : bx > 0 ? o[0] - x : bz < 0 ? z - o[3] : o[2] - z;
      let wall = null, wd = 1e9;
      for (const o of V.near(sweep[0], sweep[1], sweep[2], sweep[3])) {
        if (o.ghost || o.y2 < y + .3 || o.y1 > y + inf(t).maxy) continue;
        const d = dist([o.x1, o.x2, o.z1, o.z2]);
        if (d >= 0 && d < wd) { wd = d; wall = o; }
      }
      if (!wall || wall.y1 > y + .3 || wall.y2 < y + h) return null;
      if (bx ? wall.z1 > f[2] + .06 || wall.z2 < f[3] - .06 : wall.x1 > f[0] + .06 || wall.x2 < f[1] - .06) return null;
      for (const d of V.doors) if (Math.abs(d.y - y) < 1 && hits(sweep, d.gap, 0) && dist(d.gap) < wd) return null;
      const depth = bx < 0 ? x - f[0] : bx > 0 ? f[1] - x : bz < 0 ? z - f[2] : f[3] - z, m = wd - depth - .03;
      return [x + bx * m, z + bz * m];
    }

    const out = [];
    const parts = (g, x, z, q) => [[g, x, z, q]].concat(g.kids.map(k => { const [a, c] = turn(k.x - g.x, k.z - g.z, quarter(q - g.q)); return [k, x + a, z + c, quarter(k.q + q - g.q)]; }));
    function commit(g, x, z, q, room) {
      const made = [];
      for (const [p, px, pz, pq] of parts(g, x, z, q)) {
        const o = { t: p.t, x: round(px), z: round(pz), q: pq, y: p.y, i: p.i, room, base: g };
        out.push(o); made.push(o);
        if (Math.abs(p.y - g.y) < .1) placed.push({ f: foot(p.t, px, pz, pq), y: p.y, h: inf(p.t).maxy, g });
      }
      g.made = made; g.room = room;
    }
    const allowed = (g, x, z, q, air) => parts(g, x, z, q).every(([p, px, pz, pq]) => Math.abs(p.y - g.y) > .1 || fits(p.t, px, pz, pq, p.y, p === g ? air : .02, false));

    const size = g => { const i = inf(g.t); return i.w * i.d * (i.h + 1) * (g.kids.length + 1); };
    const order = groups.map(g => ({ g, k: (FIXED.has(g.t) ? 1e6 : WALL.has(g.t) ? 1e3 : 0) + size(g) })).sort((p, q) => q.k - p.k || p.g.i - q.g.i).map(o => o.g);
    for (const g of order) {
      const R = roomsAt(g.y), room = g.room = R.of(g.x, g.z);
      if (FIXED.has(g.t)) { if (allowed(g, g.x, g.z, g.q, .01)) commit(g, g.x, g.z, g.q, room); else g.lost = 1; continue; }
      if (EXTRA.has(g.t) && !g.kids.length && r() < .1) continue; // not every round has every bit of clutter
      if (SEAT.has(g.t) && tuck(g, room)) continue;
      const all = room < 0 ? [] : R.list[room], reach = all.length > 1200 ? 6 : 16;
      const cells = all.filter(j => { const [x, z] = R.at(j); return Math.abs(x - g.x) <= reach && Math.abs(z - g.z) <= reach; });
      const wasWall = backed(g.t, g.x, g.z, g.q, g.y), hugged = wasWall && Math.abs(wasWall[0] - g.x) + Math.abs(wasWall[1] - g.z) < .5;
      const wall = WALL.has(g.t) || hugged, edge = EDGE.has(g.t) || g.t === 'desk';
      const low = inf(g.t).maxy < .43 || inf(g.t).rad < .3, air = low ? .1 : .75;
      let done = false;
      for (let n = 0; n < 90 && cells.length && !done; n++) {
        const [cx, cz] = R.at(cells[Math.floor(r() * cells.length)]), x = cx + (r() - .5) * .4, z = cz + (r() - .5) * .4, q = Math.floor(r() * 4);
        if (wall || edge && n < 60) {
          const s = backed(g.t, x, z, q, g.y);
          if (s && allowed(g, s[0], s[1], q, .015)) { commit(g, s[0], s[1], q, room); done = true; }
        } else if (allowed(g, x, z, q, air)) { commit(g, x, z, q, room); done = true; }
      }
      // nowhere new to go: keep the map's own spot if that is a good one, else leave it out this round
      if (!done && allowed(g, g.x, g.z, g.q, .015)) { commit(g, g.x, g.z, g.q, room); done = true; }
      if (!done) g.lost = 1;
    }

    // a chair pulled up to a built-in desk moves to the same side of another desk like it
    function tuck(g, room) {
      const o = V.near(g.x - .6, g.x + .6, g.z - .6, g.z + .6).find(q => !q.ghost && worktop((q.x1 + q.x2) / 2, (q.z1 + q.z2) / 2, q.y2) === q);
      if (!o) return false;
      const like = V.S.filter(q => !q.ghost && Math.abs(q.y2 - o.y2) < 5 && Math.abs(q.x2 - q.x1 - o.x2 + o.x1) + Math.abs(q.z2 - q.z1 - o.z2 + o.z1) + Math.abs(q.y2 - q.y1 - o.y2 + o.y1) < .01);
      for (let n = 0; n < 12; n++) {
        const q = n < 11 ? like[Math.floor(r() * like.length)] : o, x = g.x + q.x1 - o.x1, z = g.z + q.z1 - o.z1, y = g.y;
        g.y = V.floorAt(x, z, y + q.y2 - o.y2);
        if (allowed(g, x, z, g.q, .01)) { commit(g, x, z, g.q, roomsAt(g.y).of(x, z)); return true; }
        g.y = y;
      }
      return false;
    }

    // ----- every doorway of a room must still be reachable from the others -----
    for (const [k, R] of storey) {
      const y = k / 4, by = new Map();
      for (const d of V.doors) if (Math.abs(d.y - y) < .3) for (const s of d.sides) { const n = R.of(s[0], s[1]); if (n >= 0) { if (!by.has(n)) by.set(n, []); by.get(n).push(s); } }
      for (const [n, pts] of by) {
        if (pts.length < 2 || R.list[n].length > 1600) continue;
        const pile = order.filter(g => g.made && g.room === n && Math.abs(g.y - y) < .3 && !FIXED.has(g.t)).reverse();
        const bare = new Set(pile), base = open(R, n, y, pts, bare); // doors that never connect don't count
        while (pile.length && open(R, n, y, pts, null) < base) {
          const g = pile.shift();
          for (const o of g.made) out.splice(out.indexOf(o), 1);
          g.made = null; for (let j = placed.length - 1; j >= 0; j--) if (placed[j].g === g) placed.splice(j, 1);
        }
      }
    }
    // how many of the points can be walked to from the first one
    function open(R, n, y, pts, skip) {
      let x1 = 1e9, x2 = -1e9, z1 = 1e9, z2 = -1e9;
      for (const j of R.list[n]) { const [x, z] = R.at(j); x1 = Math.min(x1, x); x2 = Math.max(x2, x); z1 = Math.min(z1, z); z2 = Math.max(z2, z); }
      x1 -= 1; z1 -= 1; x2 += 1; z2 += 1;
      const C = .25, nx = Math.ceil((x2 - x1) / C), nz = Math.ceil((z2 - z1) / C), wall = new Uint8Array(nx * nz), body = .33;
      const fill = (a, b2, c, d) => { for (let i = Math.max(0, Math.ceil((a - body - x1) / C - .5)); i <= Math.min(nx - 1, Math.floor((b2 + body - x1) / C - .5)); i++) for (let q = Math.max(0, Math.ceil((c - body - z1) / C - .5)); q <= Math.min(nz - 1, Math.floor((d + body - z1) / C - .5)); q++) wall[i * nz + q] = 1; };
      for (const o of V.near(x1, x2, z1, z2)) if (o.y2 > y + .42 && o.y1 < y + 1.8) fill(o.x1, o.x2, o.z1, o.z2);
      for (const p of placed) if (Math.abs(p.y - y) < .3 && p.h > .42 && !(skip && skip.has(p.g))) fill(p.f[0], p.f[1], p.f[2], p.f[3]);
      for (const d of V.doors) if (Math.abs(d.y - y) < .3) fill(d.gap[0] + body, d.gap[1] - body, d.gap[2] + body, d.gap[3] - body);
      const at = ([x, z]) => Math.max(0, Math.min(nx - 1, Math.floor((x - x1) / C))) * nz + Math.max(0, Math.min(nz - 1, Math.floor((z - z1) / C)));
      const s = at(pts[0]), seen = new Uint8Array(nx * nz), q = [s]; seen[s] = 1;
      for (let h = 0; h < q.length; h++) {
        const i = Math.floor(q[h] / nz), k = q[h] % nz;
        for (const [a, c] of [[i - 1, k], [i + 1, k], [i, k - 1], [i, k + 1]]) if (a >= 0 && c >= 0 && a < nx && c < nz && !seen[a * nz + c] && !wall[a * nz + c]) { seen[a * nz + c] = 1; q.push(a * nz + c); }
      }
      return pts.filter(p => seen[at(p)]).length;
    }

    // ----- small things on tables, desks and worktops, anywhere on the map -----
    const tables = out.filter(o => SURF[o.t] && Math.abs(o.y - o.base.y) < .1).map(o => {
      const f = foot(o.t, o.x, o.z, o.q);
      return { f, y: o.y + topOf(o.t), kind: o.t, room: o.room, lv: Math.round(o.y * 4), on: [] };
    }).concat(tops.map(o => {
      const y = V.floorAt((o.x1 + o.x2) / 2, (o.z1 + o.z2) / 2, o.y2 - .4), R = roomsAt(y);
      return { f: [o.x1, o.x2, o.z1, o.z2], y: o.y2, kind: 'box', room: -1, beside: [[o.x1 - .3, (o.z1 + o.z2) / 2], [o.x2 + .3, (o.z1 + o.z2) / 2], [(o.x1 + o.x2) / 2, o.z1 - .3], [(o.x1 + o.x2) / 2, o.z2 + .3]].map(([x, z]) => R.of(x, z)), lv: Math.round(y * 4), on: [], solid: o };
    }));
    for (const p of items.sort((p, q) => size(q) - size(p) || p.i - q.i)) {
      const lv = p.up ? p.up.y : V.floorAt(p.x, p.z, p.y - .4), room = roomsAt(lv).of(p.x, p.z), here = t => t.lv === Math.round(lv * 4) && (t.beside ? t.beside.includes(room) : t.room === room);
      const home = HOME[p.t], can = tables.filter(t => (!home || home.has(t.kind)) && t.on.length < 4), near = can.filter(here);
      const spot = t => {
        const q = p.t === 'computer' || p.t === 'microwave' ? null : Math.floor(r() * 4);
        // screens and doors face the open side: away from the wall behind the worktop
        const face = q !== null ? q : t.kind !== 'box' ? out.find(o => foot(o.t, o.x, o.z, o.q).join() === t.f.join()).q : p.q;
        const e = foot(p.t, 0, 0, face), x1 = t.f[0] + .03 - e[0], x2 = t.f[1] - .03 - e[1], z1 = t.f[2] + .03 - e[2], z2 = t.f[3] - .03 - e[3];
        if (x1 > x2 || z1 > z2) return false;
        for (let n = 0; n < 12; n++) {
          const x = x1 + r() * (x2 - x1), z = z1 + r() * (z2 - z1), f = foot(p.t, x, z, face), hi = t.y + inf(p.t).maxy;
          if (t.on.some(o => hits(f, o, .04))) continue;
          if (V.near(f[0], f[1], f[2], f[3]).some(o => o !== t.solid && o.y1 < hi && o.y2 > t.y + .01)) continue;
          if (placed.some(o => o.y < hi && o.y + o.h > t.y + .1 && hits(f, o.f, 0) && !(o.f.join() === t.f.join()))) continue;
          t.on.push(f); out.push({ t: p.t, x: round(x), z: round(z), q: face, y: round(t.y), i: p.i });
          return true;
        }
        return false;
      };
      let ok = false;
      for (let n = 0; n < 14 && !ok; n++) {
        const pool = home || r() < .4 ? near : can;
        if (pool.length) ok = spot(pool[Math.floor(r() * pool.length)]);
      }
    }
    // keep a stable order, so prop numbers match on every page
    out.sort((p, q) => p.i - q.i);
    def.props = out.map(o => o.y ? [o.t, o.x, o.z, o.q, round(o.y)] : [o.t, o.x, o.z, o.q]);
    return def;
  }

  LM.PH = { layout, survey, foot };
})();
