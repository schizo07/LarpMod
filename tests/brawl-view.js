'use strict';
// node tests/brawl-view.js path/to/three.js (r128). No browser or WebGL context needed.
const assert = require('assert').strict;
const T = global.THREE = require(process.argv[2] || 'three');
global.window = global;
const B = require('../src/brawl/sim.js');
for (const name of ['BrawlAssetManifest', 'arenas', 'look', 'view']) require('../src/brawl/' + name);

function geometry(group) {
  group.updateMatrixWorld();
  group.traverse(m => {
    if (!m.geometry) return;
    for (const attr of Object.values(m.geometry.attributes)) assert(attr.array.every(Number.isFinite));
    assert(m.matrixWorld.elements.every(Number.isFinite));
  });
}

const xf = new Float32Array(B.PARTS.flatMap(p => [...p.center, 0, 0, 0, 1]));
const view = new B.View(new T.Group(), { boxes: [], fighters: [] }, { poll: false, watch: false });
for (const costume of B.COSTUMES.keys()) {
  const f = { id: 'p' + costume, color: '#ff8050', costume, xf, xfPrev: xf, s: { alive: true, ko: 0 } };
  const fv = view.addFighter(f);
  view.update(1, 0);
  assert.equal(fv.parts.length, B.PARTS.length);
  assert(fv.eyes.visible && !fv.out.visible);
  const moved = xf.slice();
  for (let i=0; i<moved.length; i+=7) moved[i] += .12;
  f.xf = moved;
  view.update(1, .016);
  assert(!fv.brushes.some(b => b.mesh.visible), 'running does not create a swing trail');
  moved[4*7+2] += .24;
  view.update(1, .032);
  assert(fv.brushes[0].mesh.visible && !fv.brushes[1].mesh.visible, 'only the fast glove leaves a trail');
  geometry(fv.g);
  f.s.flags = B.FLAGS.HOLD_R;
  moved[4*7+1] += .3;
  view.update(1, .45);
  assert(fv.hands[0].morphTargetInfluences[0]<.1, 'open reaching fingers');
  assert(fv.hands[1].morphTargetInfluences[0]>.9, 'thumb and fingers close on a grip');
  f.s.ko = 1;
  view.update(1, 1);
  assert(fv.out.visible && !fv.eyes.visible && fv.stars.visible);
  assert(!fv.brushes.some(b => b.mesh.visible));
  view.removeFighter(f);
}

for (const id of ['kiln', 'observatory']) {
  const arena = B.ARENAS[id], group = new T.Group();
  const decks = [];
  const scene = B.SCENES[id](group, arena, { box(g, w, h, d) {
    decks.push(g);
    g.add(new T.Mesh(new T.BoxGeometry(w, h, d)));
  } });
  const W = { A: 0, T: 60, seed: 17 };
  const times = arena.plan(W.T, W.seed);
  const build = () => {
    const bodies = new Map();
    const stage = arena.build({
      addBox(x, y, z, w, h, d, opts) {
        const body = { name: opts.name, p: {x,y,z}, setNextKinematicTranslation(p) { this.p = p; } };
        bodies.set(body.name, body);
        return { body };
      },
      removeBox(b) { bodies.delete(b.body.name); },
    }, W);
    return { stage, bodies };
  };
  const {stage, bodies} = build();
  for (const [x,z] of arena.map().spawns) assert(!stage.risky(x,z));
  assert.equal(decks.length, arena.decks.length);
  for (W.A of [0, ...times.flatMap(t => [t - .5, t + .4, t + 1.85, t + 4]).sort((a,b) => a-b)]) {
    stage.update();
    scene.update(W, W.T, W.seed, W.A);
    const restored = build().bodies;
    decks.forEach((g,i) => {
      const key = 'deck' + i;
      assert.equal(g.visible, bodies.has(key));
      assert.equal(g.visible, restored.has(key));
      if (!g.visible) return;
      for (const state of [bodies, restored]) assert(g.position.distanceTo(state.get(key).p) < 1e-5);
    });
  }
  assert.equal(bodies.size, 0);
  geometry(group);
}
console.log('Brawl fighter poses, spawns, deck motion and host restoration passed');
