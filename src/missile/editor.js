// Missile Mania's workshop: a missile built block by block in a clean, empty room, with a bar of blocks along the
// bottom and next to nothing else on the screen. Only the guidance core is given; every other block goes on a face of
// one already there. Point at a face and the block shows where it would go (with its mirror copies); click to put it
// there. Right click takes a block off, drag looks round, the wheel zooms. R turns a motor or nose, M cycles the
// mirror (off, left and right, all four sides), Z undoes, V flies it.
// client.js opens it, drives its camera and reads the design back; the checks and stats are X.check and X.design.
// The last two groups on the bar are the shop (X.SHOP): upgrades for the bunker, with the camera on your own bunker,
// and flight abilities. A purchase goes to the host through opts.onBuy, which decides.
(function () {
  'use strict';
  const LM = window.LM, X = LM.Missile, T = window.THREE, clamp = X.clamp;
  const Ed = X.Editor = {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, q => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[q]);
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const css = `#mm-pad{position:fixed;inset:0;z-index:6;touch-action:none;cursor:crosshair}
body.mm-shop #chat{z-index:10}
#mm-pad.erase{cursor:not-allowed}
#mm-edit{position:fixed;inset:0;z-index:7;pointer-events:none;color:#1b2230;font:600 14px/1.25 var(--f-cond,system-ui);letter-spacing:.02em}
#mm-edit button{all:unset;box-sizing:border-box;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent}
#mm-edit button:focus-visible{outline:2px solid #d9452b;outline-offset:-2px}
#mm-edit button[disabled]{opacity:.35;cursor:default}
#mm-edit svg{display:block;width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
#mm-edit .tools{position:absolute;left:12px;top:calc(max(8px,env(safe-area-inset-top)) + 56px);display:flex;flex-direction:column;align-items:center}
#mm-edit .tools button{width:42px;height:42px;display:grid;place-items:center;color:#2a3243;position:relative}
#mm-edit .tools button:hover{color:#d9452b}
#mm-edit .tools button.on{color:#fff;background:#d9452b}
#mm-edit .tools button.on[data-act=balance]{color:#ffc94d;background:#1b2230}
#mm-edit .tools .play{width:58px;height:58px;background:#1b2230;color:#ffc94d;margin-bottom:8px}
#mm-edit .tools .play:hover{background:#d9452b;color:#fff}
#mm-edit .tools .play svg{width:32px;height:32px;fill:currentColor}
#mm-edit .tools i{position:absolute;right:3px;bottom:1px;font:700 10px/1 var(--f-mono,monospace);opacity:.6;font-style:normal}
#mm-edit .tools s{height:1px;width:26px;background:#1b2230;opacity:.25;margin:6px 0}
#mm-edit .read{position:absolute;right:16px;top:max(56px,calc(env(safe-area-inset-top) + 56px));width:172px;text-align:right;font-size:14px}
#mm-edit .read b{font:700 15px/1.2 var(--f-mono,monospace);letter-spacing:0}
#mm-edit .read .big{font:700 24px/1.1 var(--f-cond,system-ui)}
#mm-edit .read .big.no{color:#c2321a}
#mm-edit .read p{margin:7px 0 0;display:grid;grid-template-columns:1fr auto;gap:2px 8px}
#mm-edit .read p u{grid-column:1/-1;height:3px;background:rgba(27,34,48,.18);display:block;text-decoration:none}
#mm-edit .read p u i{display:block;height:100%;background:#1b2230;margin-left:auto}
#mm-edit .read .key{font-size:12px;margin-top:10px;line-height:1.5}
#mm-edit .say{position:absolute;left:0;right:0;bottom:142px;text-align:center;font-size:17px;padding:0 12px;text-shadow:0 0 6px #e9ecec,0 0 2px #e9ecec}
#mm-edit .say b{font-size:20px;margin-right:6px}
#mm-edit .say .no{color:#c2321a}
#mm-edit .say button{background:#1b2230;color:#ffc94d;padding:9px 18px;margin-left:10px;text-shadow:none;font-size:16px}
#mm-edit.dark .say,#mm-edit.dark .read{color:#fff;text-shadow:0 1px 3px #000,0 0 2px #000}
#mm-edit.dark .say .no{color:#ffb09f}
#mm-edit.dark .tools button:not(.play):not(.on){color:#fff;filter:drop-shadow(0 1px 2px #000)}
#mm-edit .deck{position:absolute;left:0;right:0;bottom:0;background:#1b2230;color:#f1ede2;pointer-events:auto;padding-bottom:env(safe-area-inset-bottom)}
#mm-edit .cats{position:absolute;left:0;right:0;bottom:100%;display:flex;justify-content:center;pointer-events:none}
#mm-edit .cats button{padding:8px 15px 7px;background:#1b2230;color:#b9bdc6;font-size:15px;white-space:nowrap}
#mm-edit .cats button:hover{color:#fff}
#mm-edit .cats button.on{color:#1b2230;background:#ffc94d}
#mm-edit .cats button.gap{margin-left:14px}
#mm-edit .slots{display:flex;justify-content:safe center;overflow-x:auto;height:96px;scrollbar-width:none}
#mm-edit .slots::-webkit-scrollbar{display:none}
#mm-edit .slots button{position:relative;flex:0 0 92px;height:96px;text-align:center;font-size:13px;line-height:1.05}
#mm-edit .slots img,#mm-edit .slots .ph{display:block;width:62px;height:62px;margin:5px auto 1px;object-fit:contain;transition:transform .12s}
#mm-edit .slots .ph{display:grid;place-items:center;font-size:26px}
#mm-edit .slots button:hover{background:#2b3448}
#mm-edit .slots button:hover img{transform:translateY(-4px) scale(1.1)}
#mm-edit .slots button.on{background:#ffc94d;color:#1b2230}
#mm-edit .slots button.far img{filter:grayscale(1) brightness(.6)}
#mm-edit .slots em{position:absolute;right:5px;top:3px;font:700 12px/1.2 var(--f-mono,monospace);font-style:normal;letter-spacing:0;color:#ffc94d}
#mm-edit .slots .on em{color:#1b2230}
#mm-edit .slots em.own{color:#8fe06a}
#mm-edit .ready{position:absolute;right:16px;bottom:148px;min-width:132px;padding:12px 18px;background:#1b2230;color:#ffc94d;font:700 21px/1 var(--f-cond,system-ui);text-align:center}
#mm-edit .ready:hover,#mm-edit .ready.on{background:#3f8f3a;color:#fff}
#mm-edit .ready small{display:block;font:700 13px/1 var(--f-mono,monospace);margin-top:5px;color:inherit;opacity:.85}
#mm-edit .file{position:absolute;left:78px;top:calc(max(8px,env(safe-area-inset-top)) + 56px);width:216px;max-height:calc(100vh - 230px);overflow:auto;background:#1b2230;color:#f1ede2;pointer-events:auto;padding:6px 0}
#mm-edit .file div{display:flex}
#mm-edit .file button{padding:9px 12px;flex:1;font-size:16px}
#mm-edit .file button:hover{background:#ffc94d;color:#1b2230}
#mm-edit .file .x{flex:0 0 38px;text-align:center}
#mm-edit .file input{margin:6px 8px;width:calc(100% - 16px);box-sizing:border-box;border:0;border-bottom:2px solid #ffc94d;border-radius:0;background:transparent;color:#fff;font:600 15px var(--f-cond,system-ui);padding:6px 2px;outline:none}
body.mm-shop #mm-map,body.mm-shop #stats,body.mm-shop #hint{display:none!important}
body.touch #mm-edit .slots,body.touch #mm-edit .slots button{height:78px}
body.touch #mm-edit .slots button{flex-basis:76px;font-size:12px}
body.touch #mm-edit .slots img{width:48px;height:48px;margin-top:4px}
body.touch #mm-edit .say{bottom:122px;font-size:15px}
body.touch #mm-edit .ready{bottom:128px}
@media(max-width:760px){#mm-edit .cats{justify-content:flex-start;overflow-x:auto;pointer-events:auto}#mm-edit .cats button{padding:8px 10px 7px;font-size:14px}#mm-edit .cats button.gap{margin-left:4px}#mm-edit .tools{top:calc(max(8px,env(safe-area-inset-top)) + 92px)}#mm-edit .file{top:calc(max(8px,env(safe-area-inset-top)) + 92px)}#mm-edit .read{top:calc(max(8px,env(safe-area-inset-top)) + 92px)}#mm-edit .say{bottom:192px}}
@media(max-height:520px){#mm-edit .read p,#mm-edit .read .key,#mm-edit .tools s{display:none}#mm-edit .tools{top:48px;flex-flow:column wrap;max-height:calc(100vh - 160px)}#mm-edit .tools .play{width:42px;height:42px;margin:0}#mm-edit .file{left:100px;top:48px;max-height:calc(100vh - 170px)}}`;
  // The groups on the bar. shop: these come from X.SHOP instead of X.BLOCKS
  const CATS = [
    { key: 'frame', name: 'Structure', list: ['tube', 'armour', 'nose'] },
    { key: 'power', name: 'Engines', list: ['motor', 'big', 'booster', 'tank'] },
    { key: 'steer', name: 'Steering', list: ['fin', 'canard', 'brake'] },
    { key: 'arms', name: 'Warheads', list: ['he', 'shaped', 'cluster', 'emp', 'flare'] },
    { key: 'base', name: 'Bunker', shop: 1, list: X.SHOP.filter(s => !s.abil).map(s => s.key) },
    { key: 'abil', name: 'Abilities', shop: 1, list: X.SHOP.filter(s => s.abil).map(s => s.key) },
  ], CAT = Object.fromEntries(CATS.map(c => [c.key, c]));
  const ICON = {
    play: '<path d="M8 5l12 7-12 7z"/>', turn: '<path d="M19 12a7 7 0 1 1-2.2-5.1M17 3v4h-4"/>', sym0: '<path d="M12 3v18M4 8h4v8H4zM16 8h4v8h-4z" stroke-dasharray="3 3"/>',
    sym1: '<path d="M12 3v18M4 8h4v8H4zM16 8h4v8h-4z"/>', sym2: '<path d="M10 2h4v5h-4zM10 17h4v5h-4zM2 10h5v4H2zM17 10h5v4h-5zM12 10v4M10 12h4"/>', undo: '<path d="M8 6L4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3"/>',
    erase: '<path d="M4 15l8-9 7 6-7 8H8zM12 20h8M8.5 10l7 6"/>', mass: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16"/>', file: '<path d="M3 7h6l2 2h10v10H3z"/>', bin: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>',
  };
  const icon = k => '<svg viewBox="0 0 24 24">' + ICON[k] + '</svg>';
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
  // opts: { parent (a three.js group), at ([x, y, z] in the world), home (your bunker's place), code (to start from), color, budget, touch, tab ('build' or 'shop'), onChange(code, design), onTest, onReady, onBuy(item) }
  Ed.open = function (opts) {
    if (st) Ed.close();
    if (!style && typeof document !== 'undefined') { style = document.createElement('style'); style.textContent = css; document.head.appendChild(style); }
    st = { opts, blocks: blocksOf(opts.code || Ed.current()), undo: [], pick: X.KIND.tube, sym: 1, remove: false, rot: null, hover: null, cam: { yaw: .75, pitch: .45, dist: 11, at: new T.Vector3() },
      ptr: new Map(), drag: false, panelKey: '', meshes: [], ray: new T.Raycaster(), group: new T.Group(), dirty: true, name: '', note: '', tap: null, tab: opts.tab === 'shop' ? 'shop' : 'build', cat: opts.tab === 'shop' ? lastShop : lastCat, balance: store.get('lm-missile-balance') !== false, files: false, tip: '', seen: '', home: { yaw: .7, pitch: .5, dist: 38 } };
    const g = st.group; g.name = 'Missile workshop'; g.position.set(...opts.at); opts.parent.add(g);
    room(g);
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
  // The room: a pale dome that shuts the world out, a floor with a faint grid that fades into it, the box you can
  // build in drawn as its corners, a soft shadow and an arrow on the floor the way the missile flies.
  function room(g) {
    const L = X.GRID, low = -L.y - .5, lin = c => new T.Color(c).convertSRGBToLinear(), wall = lin(0xf3f0e7), sky = lin(0xbccddb), flat = o => new T.MeshBasicMaterial(Object.assign({ fog: false }, o, { color: lin(o.color === undefined ? 0xffffff : o.color) }));
    const dome = new T.SphereGeometry(70, 24, 16), P = dome.attributes.position, c = [], q = new T.Color();
    for (let i = 0; i < P.count; i++) { q.copy(wall).lerp(sky, clamp(P.getY(i) / 45, 0, 1)); c.push(q.r, q.g, q.b); }
    dome.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    const shell = new T.Mesh(dome, flat({ vertexColors: true, side: T.BackSide })); shell.name = 'Workshop dome'; shell.renderOrder = -2; g.add(shell);
    // the floor: the dome's own colour with a line a cell, thinning out with distance
    const R = 24, cv = typeof document !== 'undefined' ? document.createElement('canvas') : null, cx = cv && cv.getContext && cv.getContext('2d');
    if (cx && cx.createRadialGradient) {
      const n = cv.width = cv.height = 2048, u = n / (R * 2), gr = cx.createRadialGradient(n / 2, n / 2, n * .1, n / 2, n / 2, n / 2);
      gr.addColorStop(0, 'rgba(70,84,100,.62)'); gr.addColorStop(1, 'rgba(70,84,100,0)'); cx.fillStyle = gr;
      for (let i = 0; i <= R * 2; i++) { cx.fillRect(i * u - 1, 0, i % 4 ? 2 : 4, n); cx.fillRect(0, i * u - 1, n, i % 4 ? 2 : 4); }
      const tex = new T.CanvasTexture(cv); tex.anisotropy = 8;
      const floor = new T.Mesh(new T.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), flat({ map: tex, transparent: true, depthWrite: false })); floor.position.set(.5, low, .5); floor.renderOrder = -1; g.add(floor);
    }
    const x = L.x + .5, y = L.y + .5, z = L.z + .5, k = 1.2, cp = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) cp.push(a * x, b * y, d * z, a * (x - k), b * y, d * z, a * x, b * y, d * z, a * x, b * (y - k), d * z, a * x, b * y, d * z, a * x, b * y, d * (z - k));
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(cp, 3)); g.add(new T.LineSegments(cg, new T.LineBasicMaterial({ color: lin(0x4a5566), fog: false })));
    const shade = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), flat({ color: 0x5d6a74, transparent: true, opacity: .28, depthWrite: false })); shade.position.y = low + .02; g.add(shade); st.shade = shade;
    const ar = new T.Shape(); ar.moveTo(0, 1.6); ar.lineTo(1.1, 0); ar.lineTo(.4, 0); ar.lineTo(.4, -1.8); ar.lineTo(-.4, -1.8); ar.lineTo(-.4, 0); ar.lineTo(-1.1, 0);
    const arrow = new T.Mesh(new T.ShapeGeometry(ar).rotateX(-Math.PI / 2), flat({ color: 0xd9452b })); arrow.position.set(0, low + .03, -L.z - 3); g.add(arrow);
  }
  // geometry the block models share stays; what was made for this workshop goes
  const free = root => root.traverse(o => { if (o.geometry && !X.View.shared(o.geometry)) o.geometry.dispose(); if (o.material) { if (o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose(); o.material.dispose(); } });
  Ed.close = function () {
    if (!st) return;
    st.opts.parent.remove(st.group);
    free(st.group);
    if (st.pad) st.pad.remove(); if (st.panel) st.panel.remove();
    if (document.body && document.body.classList) document.body.classList.remove('mm-shop');
    st = null;
  };
  Ed.isOpen = () => !!st;
  // which tab shows: 'build' (the workshop) or 'shop' (the upgrades)
  Ed.tab = t => { if (!st) return ''; if (t === 'build' || t === 'shop') { if (st.tab !== t) category(t === 'shop' ? lastShop : lastCat); } return st.tab; };
  // the group of blocks or upgrades on the bar
  let lastCat = 'frame', lastShop = 'base';
  function category(key) {
    const c = CAT[key]; if (!st || !c) return;
    st.cat = key; st.tab = c.shop ? 'shop' : 'build'; if (c.shop) lastShop = key; else lastCat = key;
    st.seen = ''; st.files = false; st.note = ''; st.panelKey = ''; ghost(null);
    if (!c.shop && !c.list.includes(X.BLOCKS[st.pick].key)) Ed.pick(X.KIND[c.list[0]]);
  }
  Ed.category = category;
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
    for (const k in st.marks) if (!st.balance) st.marks[k].visible = false;
    if (st.shade) { const xs = st.blocks.map(b => b.x), zs = st.blocks.map(b => b.z), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), e = Math.max(...zs); st.shade.scale.set(b - a + 1.2, 1, e - c + 1.2); st.shade.position.x = (a + b) / 2; st.shade.position.z = (c + e) / 2; }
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

  // the see-through blocks that show where a click would put them, mirror copies and all: green if it fits, red if not
  function ghost(t) {
    if (!st) return;
    const k = st.pick, show = !!t && !st.remove && st.tab === 'build', fits = show && canPlace(t, k), d = t ? dirFor(k, t.n) : 0;
    const spots = !show ? [] : fits ? copies(t.cell[0], t.cell[1], t.cell[2], d, st.sym).filter(([x, y, z]) => inGrid(x, y, z) && !st.blocks.some(b => b.x === x && b.y === y && b.z === z)) : [[...t.cell, d]];
    const key = spots.length ? k + ':' + fits + ':' + spots.map(q => q[3]).join('') : '';
    if (st.ghostKey !== key) {
      if (st.ghost) { st.group.remove(st.ghost); free(st.ghost); st.ghost = null; }
      st.ghostKey = key;
      if (key) {
        st.ghost = new T.Group();
        for (const q of spots) { const b = X.View.block(k, q[3], 0xffffff); b.traverse(o => { if (o.isMesh) o.material = new T.MeshBasicMaterial({ color: fits ? 0x3fae3a : 0xd9452b, transparent: true, opacity: .5, depthWrite: false, fog: false }); }); st.ghost.add(b); }
        st.group.add(st.ghost);
      }
    }
    if (st.ghost) spots.forEach((q, i) => st.ghost.children[i].position.set(q[0], q[1], q[2]));
    // the blocks a click with the eraser (or a right click) would take off shrink a little
    const off = t && st.remove ? new Set(copies(t.b.x, t.b.y, t.b.z, t.b.d, st.sym).map(c => keyOf(c[0], c[1], c[2]))) : null;
    for (const m of st.meshes) { const b = st.blocks[m.userData.i]; m.scale.setScalar(off && b && b.k === t.b.k && b.k !== X.KIND.core && off.has(keyOf(b.x, b.y, b.z)) ? .78 : 1); }
  }

  // ---------- pictures for the bar ----------
  // Each block and upgrade is drawn once, small, with the game's own models and renderer, and kept as an image
  const shots = {};
  function model(key, color) {
    const V = X.View, g = new T.Group(), M2 = c => { const m = new T.MeshLambertMaterial({ color: c }); return LM.E && LM.E.ink ? LM.E.ink(m) : m; }, add = (geo, c, x, y, z) => { const m = new T.Mesh(geo, M2(c)); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };
    if (X.KIND[key] !== undefined) { const K = X.BLOCKS[X.KIND[key]]; g.add(V.block(K.i, K.face ? 2 : K.axis ? (key === 'nose' ? 5 : 4) : 0, color)); return g; }
    if (key === 'reinforced' || key === 'steel') { const c = X.MATS[key === 'steel' ? 2 : 1].color, e = new T.BoxGeometry(1.5, .72, .8); for (const [x, y] of [[-.4, 0], [1.15, 0], [.38, .76], [-.4, 1.52], [1.15, 1.52]]) add(e, c, x, y, 0); return g; }
    if (key === 'decoy') { g.add(V.decoy(color)); return g; }
    if (key === 'hook') { const r = V.rope(color); r.userData.rope.scale.z = 2.4; r.userData.claw.scale.setScalar(1.5); r.userData.claw.position.z = -2.4; g.add(r); return g; }
    if (key === 'chute') { const c = V.chute(color); c.rotation.x = -Math.PI / 2; g.add(c); return g; }
    if (key === 'burst') { const K = X.KIND, m = V.missile(X.design(X.PRESETS[1].code), color, 1); for (const f of m.userData.flames) { f.m.visible = true; f.m.scale.set(.75, .75, 4.2); f.m.material.blending = T.NormalBlending; f.m.material.color.set(0xff7a2b); } g.add(m); void K; return g; }
    if (key === 'slow') {
      const face = add(new T.CylinderGeometry(1.5, 1.5, .4, 24).rotateX(Math.PI / 2), 0xf0ece2), rim = add(new T.TorusGeometry(1.5, .2, 8, 24), color); void face; void rim;
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; add(new T.BoxGeometry(.1, i % 3 ? .2 : .36, .1), 0x1b2230, Math.sin(a) * 1.15, Math.cos(a) * 1.15, .22).rotation.z = -a; }
      add(new T.BoxGeometry(.14, .95, .1).translate(0, .42, 0), 0xd9452b, 0, 0, .26).rotation.z = -.7; add(new T.BoxGeometry(.16, .7, .1).translate(0, .3, 0), 0x1b2230, 0, 0, .26).rotation.z = 1.1; add(new T.BoxGeometry(.4, .4, .3), color, 0, 1.85, 0); return g;
    }
    // what stands on the bunker, taken off a bunker that has it
    const b = V.bunker(0, color, X.upMask(key)), u = b.userData, part = key === 'flak' ? u.mount : key === 'repair' ? u.crew.children[0] : u.dev[key].g;
    if (key === 'repair') part.position.set(0, 0, 0), part.rotation.y = .5;
    part.position.set(0, 0, 0); if (part.parent) part.parent.remove(part); g.add(part); V.dispose(b); return g;
  }
  function shoot(key, color) {
    const id = key + color; if (shots[id] !== undefined) return shots[id];
    const R = LM.E && LM.E.renderer; shots[id] = '';
    if (!R || !R.readRenderTargetPixels || !document.createElement('canvas').toDataURL) return '';
    try {
      const n = 148, scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 200), g = model(key, color), rt = new T.WebGLRenderTarget(n, n), px = new Uint8Array(n * n * 4);
      rt.texture.encoding = R.outputEncoding; scene.add(g, new T.HemisphereLight(0xffffff, 0x8890a0, .95)); const sun = new T.DirectionalLight(0xfff2dc, .8); sun.position.set(-3, 5, 4); scene.add(sun);
      g.updateMatrixWorld(true); const box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() / 2;
      cam.position.copy(c).add(new T.Vector3(key === 'slow' ? .5 : 1, key === 'slow' ? .3 : .62, key === 'slow' ? 1.4 : .95).normalize().multiplyScalar(r / Math.sin(12 * Math.PI / 180) * .92)); cam.lookAt(c);
      const was = R.getRenderTarget(), col = R.getClearColor(new T.Color()).clone(), al = R.getClearAlpha();
      R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(rt, 0, 0, n, n, px); R.setRenderTarget(was); R.setClearColor(col, al);
      const cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d'), im = x.createImageData(n, n);
      for (let j = 0; j < n; j++) im.data.set(px.subarray((n - 1 - j) * n * 4, (n - j) * n * 4), j * n * 4);
      x.putImageData(im, 0, 0); shots[id] = cv.toDataURL(); rt.dispose(); X.View.dispose(g);
    } catch (e) { shots[id] = ''; }
    return shots[id];
  }

  // ---------- pointer and touch ----------
  // the camera in use: round the missile, or round your own bunker while its upgrades are on the bar
  const eye = () => st.cat === 'base' ? st.home : st.cam;
  const zoom = d => { if (st.cat === 'base') st.home.dist = clamp(d, 18, 70); else st.cam.dist = clamp(d, 4, 28); };
  function listen() {
    const pad = st.pad;
    pad.addEventListener('contextmenu', e => e.preventDefault());
    pad.addEventListener('pointerdown', e => {
      if (!st) return; e.preventDefault();
      st.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button, t: performance.now() });
      st.drag = false;
      if (st.ptr.size === 2) { const [a, b] = [...st.ptr.values()]; st.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: eye().dist }; }
      if (pad.setPointerCapture) try { pad.setPointerCapture(e.pointerId); } catch (x) { }
    });
    pad.addEventListener('pointermove', e => {
      if (!st) return;
      const p = st.ptr.get(e.pointerId);
      if (!p) { if (e.pointerType !== 'touch' && st.tab === 'build') { st.hover = target(e.clientX, e.clientY); ghost(st.hover); } return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (st.ptr.size >= 2 && st.pinch) { const [a, b] = [...st.ptr.values()]; zoom(st.pinch.dist * st.pinch.d / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y))); st.drag = true; return; }
      if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 6) st.drag = true;
      if (st.drag) { const c = eye(); c.yaw -= dx * .008; c.pitch = clamp(c.pitch + dy * .006, st.cat === 'base' ? .05 : -.42, 1.4); }
    });
    const up = e => {
      if (!st) return;
      const p = st.ptr.get(e.pointerId); st.ptr.delete(e.pointerId); if (st.ptr.size < 2) st.pinch = null;
      if (!p || st.drag || e.type === 'pointercancel') { if (!st.ptr.size) st.drag = false; return; }
      const t = target(e.clientX, e.clientY), long = performance.now() - p.t > 550;
      // while the shop is on the bar the missile is only there to look at
      if (st.tab === 'shop') return;
      if (p.b === 2 || st.remove || (e.pointerType === 'touch' && long)) { if (t) Ed.remove(t.i); }
      else Ed.place(t);
      st.hover = e.pointerType === 'touch' ? null : target(e.clientX, e.clientY); ghost(st.hover);
    };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    pad.addEventListener('wheel', e => { if (!st) return; e.preventDefault(); zoom(eye().dist * (e.deltaY > 0 ? 1.12 : 1 / 1.12)); }, { passive: false });
    const click = e => {
      const b = e.target.closest && e.target.closest('button'); if (!b || !st || !st.panel.contains(b)) return;
      e.preventDefault(); e.stopPropagation();
      const a = b.dataset;
      if (a.k !== undefined) Ed.pick(+a.k);
      else if (a.act === 'rot') Ed.rotate(st.hover ? st.hover.i : -1);
      else if (a.act === 'sym') Ed.symmetry();
      else if (a.act === 'undo') Ed.undo();
      else if (a.act === 'clear') { Ed.clear(); st.note = 'Cleared. Undo brings it back'; }
      else if (a.act === 'remove') { st.remove = !st.remove; ghost(null); }
      else if (a.act === 'balance') { st.balance = !st.balance; store.set('lm-missile-balance', st.balance); rebuild(); }
      else if (a.act === 'files') st.files = !st.files;
      else if (a.act === 'save') { const inp = st.panel.querySelector('input'); Ed.save(inp && inp.value); }
      else if (a.load !== undefined) { const code = a.load; if (Ed.load(code)) st.note = 'Loaded ' + (b.dataset.name || 'design'); st.files = false; }
      else if (a.forget !== undefined) Ed.forget(a.forget);
      else if (a.act === 'test' && st.opts.onTest) st.opts.onTest();
      else if (a.act === 'launch') st.opts.onLaunch?.();
      else if (a.act === 'ready' && st.opts.onReady) st.opts.onReady();
      else if (a.cat !== undefined) category(a.cat);
      else if (a.tab !== undefined) Ed.tab(a.tab);
      else if (a.see !== undefined) st.seen = a.see;
      else if (a.buy !== undefined && st.opts.onBuy) { st.seen = X.SHOP[+a.buy] ? X.SHOP[+a.buy].key : ''; st.opts.onBuy(+a.buy); }
      if (st) st.panelKey = '';
    };
    st.panel.addEventListener('click', click);
    // a tap acts at once, but a finger that slides along the bar scrolls it
    let tx = 0, ty = 0;
    st.panel.addEventListener('touchstart', e => { const q = e.changedTouches && e.changedTouches[0]; if (q) { tx = q.clientX; ty = q.clientY; } }, { passive: true });
    st.panel.addEventListener('touchend', e => { const q = e.changedTouches && e.changedTouches[0]; if (q && Math.hypot(q.clientX - tx, q.clientY - ty) < 12 && e.target.closest && e.target.closest('button')) click(e); }, { passive: false });
    // what the pointer is over on the bar is what the line above it talks about
    st.panel.addEventListener('mousemove', e => { if (!st) return; const b = e.target.closest && e.target.closest('.slots button'), k = b ? b.dataset.key : ''; if (k !== st.tip) { st.tip = k; line(); } });
  }
  // hotkeys, from client.js: R rotate, M symmetry, Z undo, X or Delete remove what is under the pointer
  Ed.key = function (k) {
    if (!st || st.tab === 'shop') return false;
    const h = st.hover;
    if (k === 'KeyR') Ed.rotate(h ? h.i : -1);
    else if (k === 'KeyM') Ed.symmetry();
    else if (k === 'KeyZ') Ed.undo();
    else if ((k === 'KeyX' || k === 'Delete' || k === 'Backspace') && h) Ed.remove(h.i);
    else if (k === 'KeyX') { st.remove = !st.remove; st.panelKey = ''; ghost(null); }
    else return false;
    return true;
  };

  // ---------- camera and screen, every frame ----------
  Ed.camera = function (cm) {
    if (!st) return;
    const base = st.cat === 'base' && st.opts.home, c = eye(), at = base ? new T.Vector3(st.opts.home[0], st.opts.home[1] + 3, st.opts.home[2]) : st.group.position.clone().add(c.at), cp = Math.cos(c.pitch);
    st.group.visible = !base;
    // the missile sits a little above the middle, clear of the bar
    cm.position.set(at.x + Math.sin(c.yaw) * cp * c.dist, at.y + Math.sin(c.pitch) * c.dist, at.z + Math.cos(c.yaw) * cp * c.dist);
    cm.up.set(0, 1, 0); cm.lookAt(at); cm.rotateX(-.07); st.cam.obj = cm;
    if (Math.abs(cm.fov - 50) > .05) { cm.fov = 50; cm.updateProjectionMatrix(); }
  };
  const num = (v, n) => Number.isFinite(v) ? v.toFixed(n === undefined ? 1 : n) : '–';
  const key = (k, or) => X.Pilot ? X.Pilot.key(k) : or;
  // The one line of words above the bar: the problem if there is one, else what the pointer is over or what is picked
  function line() {
    if (!st || !st.sayEl) return;
    const E2 = st.extra || {}, S = E2.shop, touch = E2.touch, cat = CAT[st.cat]; let h = '';
    if (cat.shop && S) {
      const it = X.ITEM[st.tip || st.seen];
      if (!it) h = cat.key === 'base' ? 'Upgrades stay for the whole match' : 'Abilities ride on every missile. ' + X.SLOTS + ' fit at once';
      else {
        const [label, ok, why] = offer(it, S);
        h = `<b>${esc(it.name)}</b>${esc(it.info)}${it.needs.length && !X.has(S.up, it.key) ? ' · needs ' + it.needs.map(n => X.ITEM[n].name).join(' and ') : ''}${why ? ` · <span class="no">${esc(why)}</span>` : ''}${touch && ok ? `<button data-buy="${it.i}">${label}</button>` : ''}`;
      }
    } else {
      const chk = st.chk, K = st.tip && X.KIND[st.tip] !== undefined ? X.BLOCKS[X.KIND[st.tip]] : null;
      if (K) h = `<b>${esc(K.name)}</b>${esc(K.info)}`;
      else if (st.note) h = esc(st.note);
      else if (!chk.ok) h = `<span class="no">${chk.errs.map(esc).join(' · ')}</span>`;
      else if (st.remove) h = touch ? 'Tap a block to take it off' : 'Click a block to take it off';
      else if (st.undo.length < 3) h = touch ? 'Tap a face to add the block · drag to look round · pinch to zoom · hold to remove' : 'Click a face to add the block · right click removes · drag to look round · wheel zooms';
    }
    if (st.sayEl.innerHTML !== h) st.sayEl.innerHTML = h;
  }
  // What can be done about an upgrade: [the word on its button, whether it works, why not]
  function offer(it, S) {
    const why = X.canBuy(S.up, S.cr, it.i);
    if (why === 'owned') return it.abil ? [S.eq & it.bit ? 'Take off' : 'Put on', true, S.eq & it.bit ? '' : X.count(S.eq) >= X.SLOTS ? 'take one off first' : ''] : ['Owned', false, S.dn & it.bit ? 'knocked out' : ''];
    if (why === 'needs') return ['Locked', false, 'buy ' + it.needs.filter(n => !X.has(S.up, n)).map(n => X.ITEM[n].name).join(' and ') + ' first'];
    if (!S.open) return ['Not now', false, S.why || 'The shop is shut'];
    if (why === 'credits') return ['Buy', false, (it.price - (S.cr | 0)) + ' credits short'];
    return ['Buy', true, ''];
  }
  // extra: { rem (seconds left), ready, test, touch, shop: { cr, up (owned), eq (abilities on board), dn (out of action), open (can buy now), why (when not) } }
  Ed.frame = function (extra) {
    if (!st || !st.panel) return;
    // the clock ticks in place, so the screen is only redrawn when something on it changes
    const rem = extra && extra.rem !== undefined ? Math.max(0, Math.ceil(extra.rem)) + ' s' : '';
    const code = X.encode(st.blocks), now = [code, st.pick, st.sym, st.remove, st.rot, st.note, st.cat, st.balance, st.files, st.seen, Ed.saves().length, !!rem, JSON.stringify(Object.assign({}, extra, { rem: 0 }))].join('|');
    if (now === st.panelKey) { if (st.remEl && st.remEl.textContent !== rem) st.remEl.textContent = rem; return; }
    st.panelKey = now; st.extra = extra || {};
    const chk = st.chk = X.check(st.blocks, st.opts.budget), d = st.design, r = st.raw, E2 = st.extra, touch = E2.touch, S = E2.shop, price = X.price(chk.cost), cat = CAT[st.cat], color = st.opts.color || 0xffd23f;
    const k = t => touch ? '' : `<i>${esc(t)}</i>`, tool = (act, ic, title, letter, on, off) => `<button data-act="${act}" title="${title}" aria-label="${title}" class="${on ? 'on' : ''}" ${off ? 'disabled' : ''}>${icon(ic)}${letter ? k(letter) : ''}</button>`;
    const build = !cat.shop, pic = key2 => { const u = shoot(key2, color); return u ? `<img src="${u}" alt="">` : `<span class="ph">${esc((X.KIND[key2] !== undefined ? X.BLOCKS[X.KIND[key2]] : X.ITEM[key2]).name[0])}</span>`; };
    const tools = `<div class="tools"><button class="play" data-act="test" title="Test flight" aria-label="Test flight" ${E2.test ? '' : 'disabled'}>${icon('play')}${k('V')}</button>` + (build ? tool('remove', 'erase', 'Eraser', 'X', st.remove) + tool('rot', 'turn', 'Turn a motor or nose', key('KeyR', 'R')) + tool('sym', 'sym' + st.sym, 'Mirror: ' + SYM[st.sym], 'M') + tool('undo', 'undo', 'Undo', 'Z', false, !st.undo.length)
      + '<s></s>' + tool('balance', 'mass', 'Show balance and figures', '', st.balance) + tool('files', 'file', 'Designs', '', st.files) + tool('clear', 'bin', 'Start again', '') : '') + '</div>';
    const row = (name, v, full, unit) => `<p><span>${name}</span><b>${num(v, unit === ' s' ? 1 : 0)}${unit}</b><u><i style="width:${Math.round(clamp(v / full, 0, 1) * 100)}%"></i></u></p>`;
    // what a launch costs against the credits you have; in the shop just the credits
    const short = S && price > (S.cr | 0);
    const read = `<div class="read">` + (S ? `<div class="big">${S.cr | 0} credits</div>` : '') + (build ? `<div class="${short ? 'big no' : ''}">Launch: ${price ? price + ' cr' : 'free'}</div>${short ? '<div>Too dear: the free Starter flies</div>' : ''}<div>${chk.n}/${X.LIMIT_BLOCKS} blocks · ${chk.cost}/${st.opts.budget || X.BUDGET} pt</div>` : '')
      + (build && st.balance ? row('Speed', r.top, 170, ' m/s') + row('Turning', d ? d.turn * 57.3 : NaN, 110, '°/s') + row('Fuel', r.burn, 14, ' s') + row('Push', r.tw, 6, '× weight') + row('Hull', r.hp, 160, '') + row('Damage', r.dmg + r.pierce, 110, '')
        + '<div class="key"><span style="color:#b98a00">●</span> weight <span style="color:#e0601a">●</span> thrust <span style="color:#1f8fc4">●</span> lift<br>keep lift behind weight</div>' : '') + '</div>';
    const files = st.files && build ? `<div class="file">${X.PRESETS.map(p => `<div><button data-load="${esc(p.code)}" data-name="${esc(p.name)}">${esc(p.name)}</button></div>`).join('')}${Ed.saves().map(q => `<div><button data-load="${esc(q.code)}" data-name="${esc(q.name)}">${esc(q.name)}</button><button class="x" data-forget="${esc(q.name)}" title="Forget" aria-label="Forget ${esc(q.name)}">×</button></div>`).join('')}
      <input maxlength="24" placeholder="Name this design" aria-label="Name this design"><div><button data-act="save" ${chk.ok ? '' : 'disabled'}>Save it</button></div></div>` : '';
    const slots = cat.list.map(q => {
      if (build) { const K = X.BLOCKS[X.KIND[q]]; return `<button data-k="${K.i}" data-key="${q}" class="${st.pick === K.i && !st.remove ? 'on' : ''}">${pic(q)}${esc(K.name)}<em>${K.cost}</em></button>`; }
      const it = X.ITEM[q], [, ok, why] = S ? offer(it, S) : ['', false, ''], own = S && X.has(S.up, q), on = own && (!it.abil || S.eq & it.bit);
      return `<button data-key="${q}" ${touch ? `data-see="${q}"` : `data-buy="${it.i}"`} class="${it.abil && on ? 'on' : ''} ${own || ok ? '' : 'far'}" title="">${pic(q)}${esc(it.name)}<em class="${own ? 'own' : ''}">${own ? (why === 'knocked out' ? 'down' : it.abil ? (on ? 'on' : 'off') : '✓') : it.price}</em></button>`;
    }).join('');
    const cats = CATS.filter(c => !c.shop || S).map(c => `<button data-cat="${c.key}" class="${c.key === st.cat ? 'on' : ''} ${c.key === 'base' ? 'gap' : ''}">${c.name}</button>`).join('');
    const ready = E2.ready === undefined && st.opts.onLaunch
      ? `<button class="ready on" data-act="launch">${E2.launchLabel}<small>Back to pad</small></button>`
      : E2.ready !== undefined ? `<button class="ready ${E2.ready ? 'on' : ''}" data-act="ready">${E2.ready ? 'Waiting' : 'Ready'}<small class="mm-rem">${rem}</small></button>` : '';
    const get = q => st.panel.querySelector ? st.panel.querySelector(q) : null, inp = get('input'), typed = inp && inp.value, focus = inp && document.activeElement === inp, bar = get('.slots'), sx = bar && st.barCat === st.cat ? bar.scrollLeft : 0;
    st.panel.className = st.cat === 'base' ? 'dark' : ''; if (st.pad) st.pad.className = st.remove && build ? 'erase' : '';
    if (document.body && document.body.classList) document.body.classList.toggle('mm-shop', true);
    st.panel.innerHTML = tools + read + files + ready + `<div class="say"></div><div class="deck"><div class="cats">${cats}</div><div class="slots">${slots}</div></div>`;
    st.remEl = get('.mm-rem'); st.sayEl = get('.say'); st.barCat = st.cat; const again = get('.slots'); if (again && sx) again.scrollLeft = sx;
    const box = get('input'); if (box && typed) { box.value = typed; if (focus && box.focus) box.focus(); }
    line();
  };
  Ed.debug = () => st && { blocks: st.blocks, sym: st.sym, pick: st.pick, cam: st.cam, design: st.design, raw: st.raw, panel: st.panel, pad: st.pad, group: st.group, meshes: st.meshes, marks: st.marks, undo: st.undo.length, ghost: st.ghost, cat: st.cat, offer, say: st.sayEl && st.sayEl.innerHTML, balance: st.balance };
})();
