// Missile Mania between flights: your bunker from above, with a see-through box wherever something can be built
// (X.SITES), what has been shot away in amber, three upgrades to take one of (X.PERKS) and the missile to fly next.
// Point at a box and click it; drag looks round, the wheel or a pinch zooms. Everything asked for goes to the host
// (Game.build, Game.pick); what is drawn is what its snapshots say. client.js opens it, feeds it and drives its camera.
(function () {
  'use strict';
  const LM = window.LM, X = LM.Missile, T = window.THREE, clamp = X.clamp, Y = X.Yard = {};
  const css = `#mm-yard{position:fixed;inset:0;z-index:6;touch-action:none;cursor:grab;color:var(--chalk);font:400 18px/1.15 var(--f-cond);user-select:none;-webkit-user-select:none}
#mm-yard.hot{cursor:pointer}
body.mm-yard #chat{z-index:10}
body.mm-yard #round-keys,body.mm-yard #feed,body.mm-yard #mm-map,body.mm-yard #stats,body.mm-yard #hint,body.mm-yard #cross{display:none!important}
#mm-yard button{all:unset;box-sizing:border-box;width:100%;cursor:pointer;display:block;-webkit-tap-highlight-color:transparent}
#mm-yard button:focus-visible{outline:2px solid #ffc94d;outline-offset:2px}
#mm-yard .head{position:absolute;left:0;right:0;top:calc(max(8px,env(safe-area-inset-top)) + 48px);text-align:center;pointer-events:none;-webkit-text-stroke:5px #241a18;paint-order:stroke fill}
#mm-yard .head b{display:block;font-size:40px;font-weight:900;line-height:1}
#mm-yard .pts{display:inline-flex;gap:4px;align-items:center;margin-top:7px;font-size:16px}
#mm-yard .pts i{width:13px;height:13px;background:#ffc94d;border:2px solid #1b2230}
#mm-yard .pts i.off{background:rgba(27,34,48,.55)}
#mm-yard .pts span{margin-left:5px}
#mm-yard .col{position:absolute;top:50%;transform:translateY(-50%);width:232px}
#mm-yard .ups{left:max(16px,env(safe-area-inset-left))}#mm-yard .mis{right:max(16px,env(safe-area-inset-right))}
#mm-yard h4{margin:0 0 7px;font:900 24px/1 var(--f-cond);-webkit-text-stroke:5px #241a18;paint-order:stroke fill}
#mm-yard .col button{position:relative;--hue:var(--c-bone);background:linear-gradient(var(--hue),var(--hue)) center/calc(100% - 6px) calc(100% - 6px) no-repeat;border:3px solid transparent;border-image:var(--cut-bone) var(--sheet);color:var(--c-ink);padding:5px 12px 10px 13px;margin-bottom:9px;transition:transform .1s}
#mm-yard .ups button{--hue:var(--c-peach);border-image-source:var(--cut-peach)}#mm-yard .ups button.b{--hue:var(--c-mint);border-image-source:var(--cut-mint)}
#mm-yard .col button:hover{transform:translateX(4px) rotate(-.8deg)}
#mm-yard .mis button:hover{transform:translateX(-4px) rotate(.8deg)}
#mm-yard .col button b{display:block;font-size:24px;font-weight:900;line-height:1.05}
#mm-yard .col button small{display:block;font:500 14px/1.25 var(--f-body,system-ui);margin-top:2px;color:#4a3526}
#mm-yard .col button em{position:absolute;right:10px;top:10px;display:flex;gap:3px}
#mm-yard .col button em u{width:8px;height:8px;border:2px solid var(--c-ink);border-radius:50%}#mm-yard .col button em u.on{background:var(--c-ink)}
#mm-yard .mis button.on{--hue:var(--c-butter);border-image-source:var(--cut-butter);transform:rotate(-1deg) scale(1.03)}#mm-yard .mis button.on small{color:#3a3a30}
#mm-yard kbd{font:700 13px/1 var(--f-mono,monospace);opacity:.65;margin-right:5px;border:0;background:none;padding:0;color:inherit;box-shadow:none}
#mm-yard .ready{--hue:var(--c-tomato)!important;border-image-source:var(--cut-tomato)!important;color:#fff8ea!important;-webkit-text-stroke:3.5px #241a18;paint-order:stroke fill;text-align:center;margin-top:14px;font:900 28px/1 var(--f-cond);padding:11px 12px 15px!important}
#mm-yard .ready.set{--hue:var(--c-moss)!important;border-image-source:var(--cut-moss)!important}
#mm-yard .got{display:flex;flex-wrap:wrap;gap:4px;margin-top:10px}
#mm-yard .got span{background:var(--night);border-radius:3px 6px 4px 5px;padding:1px 8px 2px;font-size:16px}#mm-yard .got b{color:var(--acc);margin-left:4px}
#mm-yard .tip{position:absolute;left:0;top:0;--hue:var(--night);background:linear-gradient(var(--hue),var(--hue)) center/calc(100% - 6px) calc(100% - 6px) no-repeat;border:3px solid transparent;border-image:var(--cut-night) 15 fill/15px/5px stretch;padding:1px 10px 4px;font-size:19px;white-space:nowrap;pointer-events:none}
#mm-yard .tip small{display:block;font:500 13px/1.2 var(--f-body,system-ui);color:#c9cdd4}
#mm-yard .tip.no{color:#ff8d78}
@media(max-height:520px){#mm-yard .col{width:186px;top:calc(max(8px,env(safe-area-inset-top)) + 48px);transform:none}#mm-yard .col button{padding:6px 8px 7px 10px;margin-bottom:4px}#mm-yard .col button b{font-size:16px}#mm-yard .col button small{font-size:12px;line-height:1.15}#mm-yard h4{font-size:14px;margin-bottom:4px}#mm-yard .head b{font-size:20px}#mm-yard .head{left:200px;right:200px}#mm-yard .ready{margin-top:6px;font-size:18px;padding:11px!important}#mm-yard .got{margin-top:5px}#mm-yard .got span{font-size:12px;padding:3px 5px}#mm-yard .mis button:not(.ready) small{display:none}}
@media(max-width:640px){#mm-yard .col{width:auto;left:8px;right:8px;transform:none;display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px}#mm-yard .col button{margin:0;padding:6px 6px 7px 8px}#mm-yard h4{grid-column:1/-1}#mm-yard .got{grid-column:1/-1;margin:0}#mm-yard .ups{top:auto;bottom:156px}#mm-yard .mis{top:auto;bottom:max(12px,env(safe-area-inset-bottom))}#mm-yard .col button em{position:static;margin-bottom:4px}#mm-yard .col button b{font-size:15px}#mm-yard .col button small{font-size:11px;line-height:1.15}#mm-yard .mis button:not(.ready) small{display:none}#mm-yard .ready{grid-column:1/-1;margin-top:4px!important}#mm-yard .head{left:8px;right:8px;top:calc(max(8px,env(safe-area-inset-top)) + 84px)}}`;
  let st = null, style = null;
  const ray = new T.Raycaster(), ndc = new T.Vector2();

  Y.isOpen = () => !!st;
  // o: { parent (the scene group), slot, touch, onSite(n), onPick(n), onMissile(n), onReady() }
  Y.open = function (o) {
    Y.close();
    if (!style) { style = document.createElement('style'); style.textContent = css; document.head.appendChild(style); }
    const f = X.frame(o.slot), g = new T.Group(), el = document.createElement('div');
    g.position.set(f.x, f.y, f.z); g.rotation.y = f.a; g.name = 'Building places';
    el.id = 'mm-yard'; const parts = ['head', 'col ups', 'col mis', 'tip'].map(k => { const q = document.createElement('div'); q.className = k; el.appendChild(q); return q; }); parts[3].hidden = true;
    document.body.appendChild(el); document.body.classList?.add('mm-yard');
    const box = new T.BoxGeometry(1, 1, 1), edge = new T.EdgesGeometry(box);
    const boxes = X.SITES.map((S, n) => {
      const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: .2, depthWrite: false })), l = new T.LineSegments(edge, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 }));
      m.add(l); m.position.set(...S.at); m.scale.set(...S.size.map(v => v + .12)); m.renderOrder = 5; m.visible = false; m.userData = { n, line: l }; g.add(m); return m;
    });
    o.parent.add(g);
    st = { o, el, parts, g, f, box, edge, boxes, hover: -1, mode: [], yaw: f.a + .55, pitch: .68, dist: 37, eye: null, keys: {}, points: new Map(), moved: 0, pinch: 0, t: 0, built: -9 };
    const at = (x, y) => {
      const cam = LM.E.camera; ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, cam);
      const hit = ray.intersectObjects(st.boxes.filter(b => b.visible), false)[0]; return hit ? hit.object.userData.n : -1;
    };
    const ui = e => e.target.closest && e.target.closest('.col');
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      if (!st || ui(e)) return; e.preventDefault(); st.points.set(e.pointerId, [e.clientX, e.clientY]); st.moved = st.points.size > 1 ? 99 : 0; st.pinch = 0;
      try { el.setPointerCapture(e.pointerId); } catch (x) { }
    });
    el.addEventListener('pointermove', e => {
      if (!st) return; const p = st.points.get(e.pointerId);
      if (!p) { if (e.pointerType !== 'touch') { st.hover = ui(e) ? -1 : at(e.clientX, e.clientY); st.mx = e.clientX; st.my = e.clientY; } return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; st.moved += Math.abs(dx) + Math.abs(dy);
      if (st.points.size > 1) { const [a, b] = [...st.points.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (st.pinch) st.dist = clamp(st.dist * st.pinch / Math.max(20, d), 22, 60); st.pinch = d; return; }
      if (st.moved > 7) { st.yaw -= dx * .006; st.pitch = clamp(st.pitch + dy * .005, .18, 1.35); st.hover = -1; }
    });
    const up = e => {
      if (!st || !st.points.delete(e.pointerId)) return; st.pinch = 0;
      if (e.type !== 'pointerup' || st.moved > 7) return;
      const n = at(e.clientX, e.clientY); st.mx = e.clientX; st.my = e.clientY; if (e.pointerType === 'touch') { st.hover = n; st.touchT = 1.4; }
      if (n >= 0) st.o.onSite(n);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (!st) return; e.preventDefault(); st.dist = clamp(st.dist * (e.deltaY > 0 ? 1.1 : 1 / 1.1), 22, 60); }, { passive: false });
    const click = e => {
      const b = e.target.closest && e.target.closest('button'); if (!b || !st) return; e.preventDefault(); e.stopPropagation();
      const a = b.dataset; if (a.u !== undefined) st.o.onPick(+a.u); else if (a.m !== undefined) st.o.onMissile(+a.m); else if (a.ready !== undefined) st.o.onReady();
    };
    el.addEventListener('click', click);
    // the page's own touch layer swallows taps that are not stopped here, and a tap should act at once
    el.addEventListener('touchend', e => { if (e.target.closest && e.target.closest('button')) click(e); }, { passive: false });
  };
  Y.close = function () {
    if (!st) return; const s = st; st = null;
    s.el.remove(); document.body.classList?.remove('mm-yard'); s.g.parent && s.g.parent.remove(s.g);
    for (const b of s.boxes) { b.material.dispose(); b.userData.line.material.dispose(); } s.box.dispose(); s.edge.dispose();
  };
  // What can be done at every site. o: { base (X.baseBlocks), first (the id of the bunker's first block), blocks
  // (id to block), me }. '' nothing, 'new' to build, 'fix' to put back, with how many blocks are gone
  Y.sites = function (o) {
    const p = o.me;
    return X.SITES.map((S, n) => {
      if (S.kind === 'decoy') { const side = S.key === 'd0' ? -1 : 1, up = p.decoy > 0; return up && p.side !== side ? ['', 0] : !up ? ['new', 0] : p.decoy < X.W.decoy.hp ? ['fix', 1] : ['', 0]; }
      if (S.kind !== 'own' && !(p.sites >> n & 1)) return ['new', 0];
      let gone = 0; for (const j of S.blocks) { const k = o.blocks.get(o.first + j), b = o.base[o.first + j]; if (!k || Math.hypot(k[2] - b[2], k[3] - b[3], k[4] - b[4]) > X.FORT.moved) gone++; }
      return gone ? ['fix', gone] : ['', 0];
    });
  };
  const same = (key, html, el) => { if (st.keys[key] === html) return; st.keys[key] = html; el.innerHTML = html; };
  const pips = (n, max) => '<em>' + Array.from({ length: max }, (_, i) => '<u class="' + (i < n ? 'on' : '') + '"></u>').join('') + '</em>';
  // Every frame. o: what Y.sites takes, and { ready, picks, pick, first wave or not (opening), waveN, waves, dt, touch }
  Y.frame = function (o) {
    if (!st) return; const p = o.me, [head, ups, mis, tip] = st.parts;
    st.t += o.dt; if (st.touchT > 0 && (st.touchT -= o.dt) <= 0) st.hover = -1;
    if (st.t - st.built > .12) { st.built = st.t; st.mode = Y.sites(o); }
    st.boxes.forEach((b, n) => {
      const [k, gone] = st.mode[n] || ['', 0], hot = n === st.hover, m = b.material; b.visible = !!k; if (!k) return;
      const poor = p.pts < 1; m.color.set(poor ? 0x9aa0a6 : k === 'fix' ? 0xffa02e : 0xfff1c0);
      m.opacity = hot ? .55 : k === 'fix' ? .26 + .1 * Math.sin(st.t * 5) : poor ? .07 : .3; b.userData.line.material.opacity = hot ? 1 : poor ? .25 : .7; b.userData.line.material.color.set(hot ? 0xffe08a : 0xffffff); void gone;
    });
    same('head', '<b>' + (o.opening ? 'Build your bunker' : 'Wave ' + o.waveN + ' of ' + o.waves + ' is next') + '</b><div class="pts">' + Array.from({ length: Math.max(p.pts, 1) }, (_, i) => '<i class="' + (i < p.pts ? '' : 'off') + '"></i>').join('') + '<span>' + (p.pts ? p.pts + (p.pts === 1 ? ' piece' : ' pieces') + ' to place' : 'Nothing left to place') + '</span></div>', head);
    const got = X.PERKS.filter(k => p.pk[k.i] > 0).map(k => '<span>' + k.name + (k.max > 1 ? '<b>' + p.pk[k.i] + '</b>' : '') + '</span>').join('');
    same('ups', (p.of.length ? '<h4>Take one upgrade</h4>' + p.of.map((i, n) => { const k = X.PERKS[i], l = (p.pk[i] | 0) + 1; return '<button data-u="' + n + '" class="' + k.side + '">' + (k.max > 1 ? pips(l, k.max) : '') + '<b>' + k.name + '</b><small>' + k.info(l) + '</small></button>'; }).join('') : got ? '<h4>Your upgrades</h4>' : '') + (got ? '<div class="got">' + got + '</div>' : ''), ups);
    same('mis', '<h4>Next missile</h4>' + o.picks.map((k, n) => '<button data-m="' + n + '" class="' + (n === o.pick ? 'on' : '') + '"><b>' + (o.touch ? '' : '<kbd>' + (n + 1) + '</kbd>') + k.name + '</b><small>' + k.info + '</small></button>').join('')
      + '<button data-ready="1" class="ready' + (o.ready ? ' set' : '') + '">' + (o.ready ? 'Waiting for the others' : 'Ready' + (o.touch ? '' : ' \u00b7 Space')) + '</button>', mis);
    const S = X.SITES[st.hover], w = S && st.mode[st.hover];
    tip.hidden = !(S && w && w[0]);
    if (!tip.hidden) {
      const patch = w[0] === 'fix', say = S.name + '<small>' + (p.pts < 1 ? 'No pieces left' : patch ? (S.kind === 'decoy' ? 'Put it right' : 'Put back ' + w[1] + (w[1] === 1 ? ' block' : ' blocks')) : { wall: 'Stops missiles short of your walls', tower: 'Catches low shots at the corners', plate: 'A second skin on the roof', decoy: 'Looks just like your bunker to them' }[S.kind]) + '</small>';
      same('tip', say, tip); tip.className = 'tip' + (p.pts < 1 ? ' no' : '');
      const x = clamp(st.mx + 16, 6, innerWidth - 240), y = clamp(st.my + (o.touch ? -64 : 18), 6, innerHeight - 60); tip.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    }
    st.el.classList?.toggle('hot', !tip.hidden && p.pts > 0);
  };
  // Over your bunker, looking in from behind it
  Y.camera = function (cm, dt) {
    if (!st) return; const f = st.f, c = Math.cos(st.pitch), tall = innerHeight > innerWidth * 1.1, d = st.dist * (tall ? 1.5 : 1), want = new T.Vector3(f.x + Math.sin(st.yaw) * c * d, f.y + 2 + Math.sin(st.pitch) * d, f.z + Math.cos(st.yaw) * c * d);
    const g = X.floor(want.x, want.z) + 2; if (want.y < g) want.y = g;
    if (!st.eye) st.eye = want.clone(); else st.eye.lerp(want, 1 - Math.exp(-dt * 14));
    cm.position.copy(st.eye); cm.up.set(0, 1, 0); cm.lookAt(f.x, f.y + (tall ? -3 : 1.5), f.z);
    if (Math.abs(cm.fov - 52) > .1) { cm.fov = 52; cm.updateProjectionMatrix(); }
  };
  Y.debug = () => st;
})();
