// Missile Mania's workshop: the 3D editor a missile is built in, hanging over your own bunker. Only the guidance
// core is given; every other block goes on a face of one already there. Click a face to place the block picked in
// the panel, right click (or Remove on a phone) takes one off, R turns a motor or nose, M cycles symmetry
// (off, left and right, all four sides), Z undoes. Drag to orbit, wheel or pinch to zoom.
// client.js opens it, drives its camera and reads the design back; the checks and stats are X.check and X.design.
// The same panel has a second tab, Upgrades: the bunker shop (X.SHOP). It lists every upgrade with its price, what
// it does and what it needs; a purchase goes to the host through opts.onBuy, which decides.
(function () {
  'use strict';
  const LM = window.LM, X = LM.Missile, T = window.THREE, clamp = X.clamp;
  const Ed = X.Editor = {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, q => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[q]);
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const css = `#mm-pad{position:fixed;inset:0;z-index:6;touch-action:none;cursor:crosshair}
#mm-edit{position:fixed;left:8px;top:58px;bottom:8px;z-index:7;width:min(300px,46vw);overflow:auto;background:rgba(16,21,27,.9);color:#f4efe2;border:2px solid #f4efe2;border-radius:10px;padding:8px 10px;font:600 13px/1.25 var(--f-body,system-ui);pointer-events:auto;box-sizing:border-box}
#mm-edit h3{margin:0 0 6px;font:700 19px/1 var(--f-cond,system-ui)}
#mm-edit h4{margin:8px 0 4px;font:700 12px var(--f-cond,system-ui);text-transform:uppercase;opacity:.75;letter-spacing:.04em}
#mm-edit .mm-pal{display:grid;grid-template-columns:repeat(auto-fill,minmax(84px,1fr));gap:4px}
#mm-edit button{font:600 12px var(--f-cond,system-ui);padding:5px 6px;border-radius:6px;border:1px solid #8a8f88;background:#2a333b;color:#f4efe2;cursor:pointer;min-height:32px;text-align:left}
#mm-edit button small{display:block;opacity:.7;font-size:10px}
#mm-edit button.on{background:#ffd23f;color:#1d1722;border-color:#ffd23f}
#mm-edit button.bad{border-color:#ff6b5b}
#mm-edit .mm-row{display:flex;flex-wrap:wrap;gap:4px}
#mm-edit .mm-st{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;font:500 12px/1.35 var(--f-mono,monospace)}
#mm-edit .mm-st b{font-weight:700}
#mm-edit .mm-err{color:#ff8b7b;font-size:12px;margin:4px 0}
#mm-edit .mm-ok{color:#7ed957;font-size:12px;margin:4px 0}
#mm-edit .mm-info{font-size:11px;opacity:.8;min-height:28px;margin:4px 0}
#mm-edit input{width:100%;box-sizing:border-box;font:600 13px var(--f-body,system-ui);padding:5px;border-radius:6px;border:1px solid #8a8f88;background:#0c1014;color:#f4efe2;margin:3px 0}
#mm-edit .mm-go{width:100%;font-size:16px;min-height:40px;text-align:center;margin-top:6px}
#mm-edit .mm-key{display:inline-block;font:700 10px var(--f-mono,monospace);opacity:.65;margin-left:3px}
#mm-edit .mm-tabs{display:flex;gap:4px;margin:0 0 6px}
#mm-edit .mm-tabs button{flex:1;text-align:center;font-size:13px}
#mm-edit .mm-cr{font:700 13px var(--f-mono,monospace);color:#ffd23f}
#mm-edit .mm-item{border:1px solid #4a525a;border-radius:8px;padding:5px 6px;margin:0 0 5px;display:grid;grid-template-columns:1fr auto;gap:2px 6px;align-items:center}
#mm-edit .mm-item b{font:700 13px var(--f-cond,system-ui)}
#mm-edit .mm-item small{grid-column:1/-1;font-size:11px;opacity:.8;line-height:1.25}
#mm-edit .mm-item .mm-need{color:#ffb35c;opacity:1}
#mm-edit .mm-item.own{border-color:#7ed957}
#mm-edit .mm-item.own .mm-price{color:#7ed957}
#mm-edit .mm-item button{min-width:74px;text-align:center}
#mm-edit .mm-item button[disabled]{opacity:.55;cursor:default}
body.touch #mm-edit{top:52px;width:min(250px,48vw);font-size:12px}
@media(max-height:520px){#mm-edit{top:8px}}`;
  const SYM = ['Off', 'Left and right', 'All four sides'];
  let st = null, style = null;

  // ---------- the design ----------
  const SAVES = 'lm-missile-designs', CURRENT = 'lm-missile-design';
  Ed.current = () => { const c = store.get(CURRENT); return typeof c === 'string' && X.decode(c) ? c : X.DEFAULT_CODE; };
  Ed.saves = () => { const s = store.get(SAVES); return Array.isArray(s) ? s.filter(q => q && typeof q.name === 'string' && typeof q.code === 'string' && X.decode(q.code)).slice(0, 12) : []; };
  const keyOf = (x, y, z) => X.cellKey(x, y, z);
  const inGrid = (x, y, z) => Math.abs(x) <= X.GRID.x && Math.abs(y) <= X.GRID.y && Math.abs(z) <= X.GRID.z;
  // the copies symmetry adds: [x, y, z, direction]
  function copies(x, y, z, d, sym) {
    const out = [[x, y, z, d]], dv = X.DIRS[d];
    const turn = (v, n) => { let [a, b] = v; for (let i = 0; i < n; i++) [a, b] = [-b, a]; return [a, b]; };
    if (sym === 1) out.push([-x, y, z, X.dirOf([-dv[0], dv[1], dv[2]])]);
    if (sym === 2) for (let n = 1; n < 4; n++) { const [a, b] = turn([x, y], n), [da, db] = turn([dv[0], dv[1]], n); out.push([a, b, z, X.dirOf([da, db, dv[2]])]); }
    const seen = new Set();
    return out.filter(c => { const k = keyOf(c[0], c[1], c[2]); if (seen.has(k)) return false; seen.add(k); return true; });
  }
  Ed.copies = copies;
  const blocksOf = code => (X.decode(code) || X.decode(X.DEFAULT_CODE)).map(b => Object.assign({}, b));

  // ---------- opening and closing ----------
  // opts: { parent (a three.js group), at ([x, y, z] in the world), code (to start from), color, budget, touch, tab ('build' or 'shop'), onChange(code, design), onTest, onReady, onBuy(item) }
  Ed.open = function (opts) {
    if (st) Ed.close();
    if (!style && typeof document !== 'undefined') { style = document.createElement('style'); style.textContent = css; document.head.appendChild(style); }
    st = { opts, blocks: blocksOf(opts.code || Ed.current()), undo: [], pick: X.KIND.tube, sym: 1, remove: false, rot: null, hover: null, cam: { yaw: .75, pitch: .45, dist: 11, at: new T.Vector3() },
      ptr: new Map(), drag: false, panelKey: '', meshes: [], ray: new T.Raycaster(), group: new T.Group(), dirty: true, name: '', note: '', tap: null, tab: opts.tab === 'shop' ? 'shop' : 'build' };
    const g = st.group; g.name = 'Missile workshop'; g.position.set(...opts.at); opts.parent.add(g);
    // a floor grid and the edges of the space you can build in
    const L = X.GRID, grid = new T.GridHelper(L.z * 2 + 1, L.z * 2 + 1, 0xffd23f, 0x6c7680);
    grid.position.y = -L.y - .5; grid.material.transparent = true; grid.material.opacity = .45; g.add(grid);
    const edges = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(L.x * 2 + 1, L.y * 2 + 1, L.z * 2 + 1)), new T.LineBasicMaterial({ color: 0x9fb3c8, transparent: true, opacity: .35 }));
    g.add(edges);
    const nose = new T.Mesh(new T.ConeGeometry(.25, .7, 10).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd23f }));
    nose.position.set(0, -L.y - .4, -L.z - 1); g.add(nose);   // the arrow on the floor points the way the missile flies
    st.blocksGroup = new T.Group(); g.add(st.blocksGroup);
    st.marks = { com: mark(0xffd23f, .32), cot: mark(0xff7a2b, .26), cop: mark(0x5bd1ff, .26) };
    for (const k in st.marks) g.add(st.marks[k]);
    st.ghost = null;
    if (typeof document !== 'undefined') {
      st.pad = document.createElement('div'); st.pad.id = 'mm-pad'; document.body.appendChild(st.pad);
      st.panel = document.createElement('div'); st.panel.id = 'mm-edit'; document.body.appendChild(st.panel);
      listen();
    }
    changed();
    return Ed;
  };
  // geometry the block models share stays; what was made for this workshop goes
  const free = root => root.traverse(o => { if (o.geometry && !X.View.shared(o.geometry)) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  Ed.close = function () {
    if (!st) return;
    st.opts.parent.remove(st.group);
    free(st.group);
    if (st.pad) st.pad.remove(); if (st.panel) st.panel.remove();
    st = null;
  };
  Ed.isOpen = () => !!st;
  // which tab shows: 'build' (the workshop) or 'shop' (the upgrades)
  Ed.tab = t => { if (!st) return ''; if (t === 'build' || t === 'shop') { if (st.tab !== t) { st.tab = t; st.panelKey = ''; ghost(null); } } return st.tab; };
  function mark(color, r) {
    const m = new T.Mesh(new T.SphereGeometry(r, 12, 8), new T.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: .9 }));
    m.renderOrder = 9; return m;
  }

  // ---------- the scene ----------
  function rebuild() {
    for (const m of st.meshes) { st.blocksGroup.remove(m); free(m); }
    st.meshes = [];
    const on = X.reach(st.blocks), color = st.opts.color || 0xffd23f;
    st.blocks.forEach((b, i) => {
      const part = X.View.block(b.k, b.d, color);
      part.position.set(b.x, b.y, b.z); part.userData.i = i; part.userData.baked = true;
      LM.Art.bakeParts(part);
      // a block that hangs off nothing shows red until you fix it
      if (!on.has(i)) part.traverse(o => { if (o.material && o.material.color) o.material.color.set(0xff5b4b); });
      st.blocksGroup.add(part); st.meshes.push(part);
    });
    const d = X.design(X.encode(st.blocks)), raw = d || X.build(st.blocks.filter((b, i) => on.has(i)).length ? st.blocks.filter((b, i) => on.has(i)) : st.blocks);
    const C = X.CELL, put = (m, v) => { m.position.set(v[0] / C, v[1] / C, v[2] / C); m.visible = true; };
    put(st.marks.com, raw.com); put(st.marks.cop, [raw.com[0], raw.com[1], raw.cop[2]]);
    if (raw.stages[0].thrust) put(st.marks.cot, raw.cot); else st.marks.cot.visible = false;
    st.design = d; st.raw = raw; st.dirty = false;
    st.cam.at.set(0, 0, (Math.min(...st.blocks.map(b => b.z)) + Math.max(...st.blocks.map(b => b.z))) / 2);
  }
  function changed() {
    const code = X.encode(st.blocks);
    rebuild(); st.panelKey = ''; ghost(null);
    if (st.design) store.set(CURRENT, code);
    if (st.opts.onChange) st.opts.onChange(code, st.design);
  }
  function edit(fn) {
    const before = X.encode(st.blocks);
    fn();
    const after = X.encode(st.blocks);
    if (after === before) return false;
    st.undo.push(before); if (st.undo.length > 60) st.undo.shift();
    changed(); return true;
  }
  // where a block would go: the cell next to the face under the pointer
  function target(x, y) {
    if (!st || !st.cam.obj) return null;
    st.cam.obj.updateMatrixWorld(); st.group.updateMatrixWorld(true);
    st.ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: -(y / innerHeight) * 2 + 1 }, st.cam.obj);
    const hit = st.ray.intersectObjects(st.meshes, true)[0];
    if (!hit) return null;
    let o = hit.object; while (o && o.userData.i === undefined) o = o.parent;
    if (!o) return null;
    const b = st.blocks[o.userData.i], n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new T.Vector3(0, 1, 0);
    const ax = Math.abs(n.x) > Math.abs(n.y) && Math.abs(n.x) > Math.abs(n.z) ? [Math.sign(n.x), 0, 0] : Math.abs(n.y) > Math.abs(n.z) ? [0, Math.sign(n.y), 0] : [0, 0, Math.sign(n.z)];
    return { i: o.userData.i, b, n: ax, cell: [b.x + ax[0], b.y + ax[1], b.z + ax[2]] };
  }
  Ed.target = target;
  // the direction a new block of kind k gets on face n
  function dirFor(k, n) { const K = X.BLOCKS[k]; return K.face || K.leaf ? X.dirOf(n) : K.axis ? (st.rot === null ? K.d0 : st.rot) : 0; }
  function canPlace(t, k) {
    if (!t) return false;
    const K = X.BLOCKS[t.b.k];
    if (K.leaf) return false;
    const [x, y, z] = t.cell; return inGrid(x, y, z) && !st.blocks.some(b => b.x === x && b.y === y && b.z === z);
  }
  // Place the picked block on the face under the pointer (and its mirror copies)
  Ed.place = function (t) {
    if (!st || !canPlace(t, st.pick)) { if (st) { st.note = t && X.BLOCKS[t.b.k].leaf ? 'Nothing attaches to a ' + X.BLOCKS[t.b.k].name.toLowerCase() : t ? 'No room there' : ''; st.panelKey = ''; } return false; }
    const k = st.pick, d = dirFor(k, t.n);
    return edit(() => {
      for (const [x, y, z, dd] of copies(t.cell[0], t.cell[1], t.cell[2], d, st.sym)) {
        if (!inGrid(x, y, z) || st.blocks.some(b => b.x === x && b.y === y && b.z === z)) continue;
        st.blocks.push({ k, x, y, z, d: dd });
      }
      st.note = '';
    });
  };
  // Take a block off (and its mirror copies of the same kind). Never the core.
  Ed.remove = function (i) {
    if (!st) return false;
    const b = st.blocks[i]; if (!b || b.k === X.KIND.core) return false;
    const cells = new Set(copies(b.x, b.y, b.z, b.d, st.sym).map(c => keyOf(c[0], c[1], c[2])));
    return edit(() => { st.blocks = st.blocks.filter(q => !(q.k === b.k && cells.has(keyOf(q.x, q.y, q.z)))); });
  };
  // Turn a motor, booster or nose to its next direction; with nothing under the pointer, the next one placed
  Ed.rotate = function (i) {
    if (!st) return;
    const b = st.blocks[i], K = b && X.BLOCKS[b.k];
    if (b && K.axis && !K.leaf) { edit(() => { b.d = (b.d + 1) % 6; }); return; }
    st.rot = st.rot === null ? 5 : (st.rot + 1) % 6; if (st.rot === X.BLOCKS[st.pick].d0) st.rot = null; st.panelKey = ''; ghost(null);
  };
  Ed.undo = () => { if (!st || !st.undo.length) return; st.blocks = blocksOf(st.undo.pop()); changed(); };
  Ed.clear = () => edit(() => { st.blocks = [{ k: X.KIND.core, x: 0, y: 0, z: 0, d: 0 }]; });
  Ed.load = code => { if (!st || !X.decode(code)) return false; return edit(() => { st.blocks = blocksOf(code); }); };
  Ed.pick = k => { if (!st || !X.BLOCKS[k] || k === X.KIND.core) return; st.pick = k; st.rot = null; st.remove = false; st.panelKey = ''; ghost(null); };
  Ed.symmetry = n => { if (!st) return; st.sym = n === undefined ? (st.sym + 1) % 3 : n; st.panelKey = ''; };
  Ed.code = () => st ? X.encode(st.blocks) : Ed.current();
  Ed.design = () => st && st.design;
  Ed.save = function (name) {
    if (!st || !st.design) return false;
    name = String(name || '').trim().slice(0, 24) || 'Design ' + (Ed.saves().length + 1);
    const list = Ed.saves().filter(q => q.name !== name); list.unshift({ name, code: X.encode(st.blocks) }); store.set(SAVES, list.slice(0, 12));
    st.note = 'Saved as ' + name; st.panelKey = ''; return true;
  };
  Ed.forget = name => { store.set(SAVES, Ed.saves().filter(q => q.name !== name)); if (st) st.panelKey = ''; };

  // the see-through block that shows where a click would put it
  function ghost(t) {
    if (!st) return;
    const k = st.pick, ok = !st.remove && canPlace(t, k), d = t ? dirFor(k, t.n) : 0, key = ok ? k + ':' + d : '';
    if (st.ghostKey !== key) {
      if (st.ghost) { st.group.remove(st.ghost); free(st.ghost); st.ghost = null; }
      st.ghostKey = key;
      if (ok) {
        st.ghost = X.View.block(k, d, 0xffffff);
        st.ghost.traverse(o => { if (o.isMesh) o.material = new T.MeshBasicMaterial({ color: 0x7ed957, transparent: true, opacity: .45, depthWrite: false }); });
        st.group.add(st.ghost);
      }
    }
    if (st.ghost && ok) st.ghost.position.set(...t.cell);
    // the block a right click would take off
    for (const m of st.meshes) m.scale.setScalar(t && t.i === m.userData.i && st.remove ? .9 : 1);
  }

  // ---------- pointer and touch ----------
  function listen() {
    const pad = st.pad;
    pad.addEventListener('contextmenu', e => e.preventDefault());
    pad.addEventListener('pointerdown', e => {
      if (!st) return; e.preventDefault();
      st.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button, t: performance.now() });
      st.drag = false;
      if (st.ptr.size === 2) { const [a, b] = [...st.ptr.values()]; st.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: st.cam.dist }; }
      if (pad.setPointerCapture) try { pad.setPointerCapture(e.pointerId); } catch (x) { }
    });
    pad.addEventListener('pointermove', e => {
      if (!st) return;
      const p = st.ptr.get(e.pointerId);
      if (!p) { if (e.pointerType !== 'touch' && st.tab === 'build') { st.hover = target(e.clientX, e.clientY); ghost(st.hover); } return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (st.ptr.size >= 2 && st.pinch) { const [a, b] = [...st.ptr.values()]; st.cam.dist = clamp(st.pinch.dist * st.pinch.d / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), 4, 28); st.drag = true; return; }
      if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 6) st.drag = true;
      if (st.drag) { st.cam.yaw -= dx * .008; st.cam.pitch = clamp(st.cam.pitch + dy * .006, -1.3, 1.4); }
    });
    const up = e => {
      if (!st) return;
      const p = st.ptr.get(e.pointerId); st.ptr.delete(e.pointerId); if (st.ptr.size < 2) st.pinch = null;
      if (!p || st.drag || e.type === 'pointercancel') { if (!st.ptr.size) st.drag = false; return; }
      const t = target(e.clientX, e.clientY), long = performance.now() - p.t > 550;
      // on the Upgrades tab the missile is only there to look at
      if (st.tab === 'shop') return;
      if (p.b === 2 || st.remove || (e.pointerType === 'touch' && long)) { if (t) Ed.remove(t.i); }
      else Ed.place(t);
      st.hover = e.pointerType === 'touch' ? null : target(e.clientX, e.clientY); ghost(st.hover);
    };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    pad.addEventListener('wheel', e => { if (!st) return; e.preventDefault(); st.cam.dist = clamp(st.cam.dist * (e.deltaY > 0 ? 1.12 : 1 / 1.12), 4, 28); }, { passive: false });
    const click = e => {
      const b = e.target.closest && e.target.closest('button'); if (!b || !st || !st.panel.contains(b)) return;
      e.preventDefault(); e.stopPropagation();
      const a = b.dataset;
      if (a.k !== undefined) Ed.pick(+a.k);
      else if (a.act === 'rot') Ed.rotate(st.hover ? st.hover.i : -1);
      else if (a.act === 'sym') Ed.symmetry();
      else if (a.act === 'undo') Ed.undo();
      else if (a.act === 'clear') Ed.clear();
      else if (a.act === 'remove') { st.remove = !st.remove; st.panelKey = ''; ghost(null); }
      else if (a.act === 'save') { const inp = st.panel.querySelector('input'); Ed.save(inp && inp.value); }
      else if (a.load !== undefined) { const code = a.load; if (Ed.load(code)) st.note = 'Loaded ' + (b.dataset.name || 'design'); st.panelKey = ''; }
      else if (a.forget !== undefined) Ed.forget(a.forget);
      else if (a.act === 'test' && st.opts.onTest) st.opts.onTest();
      else if (a.act === 'ready' && st.opts.onReady) st.opts.onReady();
      else if (a.tab !== undefined) Ed.tab(a.tab);
      else if (a.buy !== undefined && st.opts.onBuy) st.opts.onBuy(+a.buy);
      st.panelKey = '';
    };
    st.panel.addEventListener('click', click); st.panel.addEventListener('touchstart', e => { if (e.target.closest && e.target.closest('button')) click(e); }, { passive: false });
  }
  // hotkeys, from client.js: R rotate, M symmetry, Z undo, X or Delete remove what is under the pointer
  Ed.key = function (k) {
    if (!st || st.tab === 'shop') return false;
    const h = st.hover;
    if (k === 'KeyR') Ed.rotate(h ? h.i : -1);
    else if (k === 'KeyM') Ed.symmetry();
    else if (k === 'KeyZ') Ed.undo();
    else if ((k === 'KeyX' || k === 'Delete' || k === 'Backspace') && h) Ed.remove(h.i);
    else return false;
    return true;
  };

  // ---------- camera and panel, every frame ----------
  Ed.camera = function (cm) {
    if (!st) return;
    const c = st.cam, at = st.group.position.clone().add(c.at), cp = Math.cos(c.pitch);
    cm.position.set(at.x + Math.sin(c.yaw) * cp * c.dist, at.y + Math.sin(c.pitch) * c.dist, at.z + Math.cos(c.yaw) * cp * c.dist);
    cm.up.set(0, 1, 0); cm.lookAt(at); c.obj = cm;
    if (Math.abs(cm.fov - 55) > .05) { cm.fov = 55; cm.updateProjectionMatrix(); }
  };
  const num = (v, n) => Number.isFinite(v) ? v.toFixed(n === undefined ? 1 : n) : '–';
  // extra: { rem (seconds left), ready, test, touch, shop: { cr, up (owned), dn (out of action), open (can buy now), why (when not) } }
  // The stats show what the design costs to launch (X.price) against the credits you have.
  Ed.frame = function (extra) {
    if (!st || !st.panel) return;
    // the clock ticks in place, so the panel is only redrawn when something on it changes
    const rem = extra && extra.rem !== undefined ? Math.max(0, Math.ceil(extra.rem)) + 's' : '';
    const code = X.encode(st.blocks), key = [code, st.pick, st.sym, st.remove, st.rot, st.note, Ed.saves().length, !!rem, JSON.stringify(Object.assign({}, extra, { rem: 0 }))].join('|');
    if (key === st.panelKey) { if (st.remEl && st.remEl.textContent !== rem) st.remEl.textContent = rem; return; }
    st.panelKey = key;
    const chk = X.check(st.blocks, st.opts.budget), d = st.design, r = st.raw, E2 = extra || {}, touch = E2.touch, price = X.price(chk.cost);
    const pal = X.BLOCKS.filter(b => b.key !== 'core').map(b => `<button data-k="${b.i}" class="${st.pick === b.i && !st.remove ? 'on' : ''}" title="${esc(b.info)}">${esc(b.name)}<small>${b.cost} pt</small></button>`).join('');
    const K = X.BLOCKS[st.pick];
    const stats = `<div class="mm-st"><span>Mass <b>${num(r.mass)}</b></span><span>Thrust/weight <b>${num(r.tw, 2)}</b></span><span>Burn <b>${num(r.burn)} s</b></span><span>Top speed <b>${num(r.top, 0)} m/s</b></span>
      <span>Turn <b>${d ? num(d.turn * 180 / Math.PI, 0) + '°/s' : '–'}</b></span><span>Hull <b>${r.hp}</b></span><span>Damage <b>${num(r.dmg + r.pierce, 0)}</b></span><span>Flares <b>${r.flares}</b></span>
      <span>Cost <b>${chk.cost}/${st.opts.budget || X.BUDGET}</b> pt</span><span>Blocks <b>${chk.n}/${X.LIMIT_BLOCKS}</b></span>
      <span>Launch <b style="color:${price && E2.shop && price > (E2.shop.cr | 0) ? '#ff5b5b' : '#ffd23f'}">${price ? price + ' cr' : 'free'}</b>${E2.shop ? ' of your ' + (E2.shop.cr | 0) : ''}</span></div>
      <div class="mm-info">Missiles are paid from your credits at launch: the first ${X.PRICE.free} pt are free, every point past that costs ${X.PRICE.rate} cr. Can't afford it? You fly the free Starter.</div>
      <div class="mm-info"><span style="color:#ffd23f">●</span> centre of mass <span style="color:#ff7a2b">●</span> thrust <span style="color:#5bd1ff">●</span> pressure: keep pressure behind mass</div>`;
    const errs = chk.ok ? `<div class="mm-ok">Ready to fly${r.stages.length > 1 ? ' · booster drops after ' + num(r.stages[0].burn) + ' s' : ''}</div>` : `<div class="mm-err">${chk.errs.map(esc).join('<br>')}</div>`;
    const saves = Ed.saves().map(q => `<button data-load="${esc(q.code)}" data-name="${esc(q.name)}">${esc(q.name)}</button><button data-forget="${esc(q.name)}" title="Forget">×</button>`).join('');
    const presets = X.PRESETS.map(p => `<button data-load="${esc(p.code)}" data-name="${esc(p.name)}">${esc(p.name)}</button>`).join('');
    const k = s => touch ? '' : `<span class="mm-key">${s}</span>`;
    const S = E2.shop, ready = E2.ready !== undefined ? `<button class="mm-go ${E2.ready ? 'on' : ''}" data-act="ready">${E2.ready ? 'Ready! Waiting for the others' : 'Ready'}${k('Space')}</button>` : '';
    const tabs = S ? `<div class="mm-tabs"><button data-tab="build" class="${st.tab === 'build' ? 'on' : ''}">Missile</button><button data-tab="shop" class="${st.tab === 'shop' ? 'on' : ''}">Upgrades${k('U')}</button></div>` : '';
    if (S && st.tab === 'shop') {
      st.panel.innerHTML = `<h3>Upgrades <span class="mm-rem">${rem}</span></h3>${tabs}<div class="mm-info">Your bunker <span class="mm-cr">${S.cr | 0} credits</span>${S.open ? '' : ' · ' + esc(S.why || 'The shop is shut')}</div>
        ${X.SHOP.map(it => shopRow(it, S)).join('')}
        <div class="mm-info">Upgrades stay for the rest of the match. One that stands on the roof stops working if its block is knocked off.</div>${ready}`;
      st.remEl = st.panel.querySelector && st.panel.querySelector('.mm-rem');
      return;
    }
    const inp = st.panel.querySelector && st.panel.querySelector('input'), typed = inp && inp.value, focus = inp && document.activeElement === inp;
    st.panel.innerHTML = `<h3>Workshop <span class="mm-rem">${rem}</span></h3>${tabs}
      <div class="mm-info">${esc(st.remove ? 'Tap a block to take it off' : K.name + ': ' + K.info)}</div>
      <div class="mm-pal">${pal}</div>
      <h4>Tools</h4><div class="mm-row"><button data-act="rot">Rotate${k('R')}</button><button data-act="sym">Mirror: ${SYM[st.sym]}${k('M')}</button><button data-act="undo">Undo${k('Z')}</button>
      ${touch ? `<button data-act="remove" class="${st.remove ? 'on' : ''}">Remove</button>` : ''}<button data-act="clear">Clear</button></div>
      <div class="mm-info">${esc(st.note || (touch ? 'Tap a face to add · drag to turn · pinch to zoom · hold to remove' : 'Click a face to add · right click removes · drag to turn · wheel zooms'))}</div>
      <h4>Stats</h4>${stats}${errs}
      <button class="mm-go" data-act="test" ${E2.test ? '' : 'disabled'}>Test flight${k('V')}</button>
      <h4>Designs</h4><div class="mm-row">${presets}</div><div class="mm-row" style="margin-top:4px">${saves}</div>
      <input maxlength="24" placeholder="Name this design"><button data-act="save" ${chk.ok ? '' : 'disabled'}>Save</button>
      ${ready}`;
    st.remEl = st.panel.querySelector && st.panel.querySelector('.mm-rem');
    const again = st.panel.querySelector && st.panel.querySelector('input');
    if (again && typed) { again.value = typed; if (focus && again.focus) again.focus(); }
  };
  // One upgrade in the shop: its price, what it does, what it needs, and a button that says what you can do about it
  function shopRow(it, S) {
    const why = X.canBuy(S.up, S.cr, it.i), own = why === 'owned', dn = own && S.dn & it.bit;
    const needs = it.needs.length ? `<small class="${why === 'needs' ? 'mm-need' : ''}">Needs ${it.needs.map(n => X.ITEM[n].name).join(' and ')}</small>` : '';
    const label = own ? (dn ? 'Knocked out' : 'Owned') : why === 'needs' ? 'Locked' : why === 'credits' ? 'Need ' + (it.price - (S.cr | 0)) + ' more' : !S.open ? 'Not now' : 'Buy';
    return `<div class="mm-item ${own ? 'own' : ''}"><div><b>${esc(it.name)}</b> <span class="mm-price">${own ? '✓' : it.price + ' cr'}</span></div>
      <button data-buy="${it.i}" class="${!why && S.open ? 'on' : ''}" ${!why && S.open ? '' : 'disabled'}>${label}</button><small>${esc(it.info)}</small>${needs}</div>`;
  }
  Ed.debug = () => st && { blocks: st.blocks, sym: st.sym, pick: st.pick, cam: st.cam, design: st.design, raw: st.raw, panel: st.panel, pad: st.pad, group: st.group, meshes: st.meshes, marks: st.marks, undo: st.undo.length, ghost: st.ghost };
})();
