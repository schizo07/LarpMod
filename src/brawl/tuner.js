// Wobble Royale live tuner: a collapsible panel of physics sliders and debug switches.
// Values apply on the next physics step and are remembered in this browser.
(function (root) {
  'use strict';
  const LM = root.LM = root.LM || {};
  const B = LM.Brawl = LM.Brawl || {};
  const KEY = 'lm-brawl-tune';

  // key, label, min, max, step, hint
  B.TUNABLES = [
    ['uprightKp', 'Balance stiffness', 0, 800, 5, 'How hard pelvis, torso and head pull back to upright'],
    ['uprightKd', 'Balance damping', 0, 60, 1, 'Higher is less wobbly'],
    ['armSpeed', 'Arm speed', 100, 1500, 10, 'How hard a stretched-out arm chases the aim'],
    ['swingMin', 'Slowest swing', 0, 8, .1, 'm/s a fist needs before it counts as a hit'],
    ['swingPower', 'Swing shove', 0, 6, .1, 'N·s given per m/s of impact'],
    ['swingDamage', 'Swing damage', 0, 10, .1, 'Balance lost per m/s of impact'],
    ['headbuttImpulse', 'Headbutt impulse', 0, 40, .5, 'N·s on the head'],
    ['dropkickImpulse', 'Dropkick impulse', 0, 40, .5, 'N·s on each foot'],
    ['grabBreakForce', 'Grab break force', 200, 5000, 50, 'N; a hand holding harder than this lets go'],
    ['liftBoostForce', 'Lift boost force', 0, 2500, 25, 'N used to carry someone overhead with both hands'],
    ['koThreshold', 'Knockout impact threshold', 500, 8000, 50, 'N of head or torso impact before falls and slams cost stability'],
    ['koBaseDuration', 'First knockout length', .5, 7, .1, 's; each later knockout adds 1.5 s, up to 7 s'],
    ['limbKp', 'Limb strength', 0, 500, 5, 'Arm and leg pose stiffness'],
    ['moveSpeed', 'Walk speed', 1, 6, .1, 'm/s'],
    ['jumpSpeed', 'Jump speed', 1, 9, .1, 'm/s'],
    ['gravity', 'Gravity', 4, 20, .1, 'm/s²'],
  ];

  B.loadTune = function (p) {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const [k] of B.TUNABLES) if (typeof v[k] === 'number') p[k] = v[k]; } catch (e) { }
    return p;
  };

  // opts: { sim, view, onReset, onBots(on), onSlow(on) }
  B.Tuner = function (opts) {
    const p = opts.sim.p, el = document.createElement('div');
    el.id = 'brawl-tuner';
    el.innerHTML = `<style>
#brawl-tuner{position:fixed;top:12px;right:12px;width:300px;max-height:calc(100vh - 24px);overflow:auto;background:rgba(15,23,42,.92);color:#e2e8f0;border:1px solid #334155;border-radius:10px;font:12px/1.35 'JetBrains Mono',ui-monospace,monospace;z-index:20;box-shadow:0 8px 30px rgba(0,0,0,.4)}
#brawl-tuner summary{cursor:pointer;padding:10px 12px;font:600 14px 'Barlow Condensed','Barlow',sans-serif;letter-spacing:.06em;text-transform:uppercase;list-style:none;display:flex;justify-content:space-between}
#brawl-tuner summary::after{content:'▾';opacity:.7}#brawl-tuner details:not([open]) summary::after{content:'▸'}
#brawl-tuner .b{padding:0 12px 12px}#brawl-tuner label{display:block;margin:8px 0 2px;color:#cbd5e1}
#brawl-tuner label span{float:right;color:#fbbf24}#brawl-tuner input[type=range]{width:100%;accent-color:#f59e0b}
#brawl-tuner .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
#brawl-tuner button{background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:5px 8px;font:inherit;cursor:pointer}
#brawl-tuner button:hover{border-color:#f59e0b}#brawl-tuner .chk{display:flex;align-items:center;gap:6px;margin:6px 0;color:#cbd5e1}
#brawl-tuner .st{margin-top:10px;color:#94a3b8;white-space:pre-wrap}
</style><details open><summary>Brawl tuner</summary><div class="b">
<label class="chk"><input type="checkbox" data-c="wire"> Collider wireframe</label>
<label class="chk"><input type="checkbox" data-c="gray" checked> Graybox shapes</label>
<label class="chk"><input type="checkbox" data-c="bots" checked> Bots fight</label>
<label class="chk"><input type="checkbox" data-c="slow"> Slow motion (¼ speed)</label>
<div data-s></div>
<div class="row"><button data-a="reset">Respawn all</button><button data-a="def">Default values</button><button data-a="copy">Copy values</button></div>
<div class="st" data-st></div></div></details>`;
    const box = el.querySelector('[data-s]');
    for (const [k, label, min, max, step, hint] of B.TUNABLES) {
      const w = document.createElement('div');
      w.innerHTML = `<label title="${hint}">${label}<span></span></label><input type="range" min="${min}" max="${max}" step="${step}" data-k="${k}" title="${hint}">`;
      const inp = w.querySelector('input'), out = w.querySelector('span');
      const show = () => { out.textContent = (+p[k]).toFixed(step < 1 ? (step < .5 ? 1 : 1) : 0); };
      inp.value = p[k]; show();
      inp.oninput = () => { p[k] = +inp.value; show(); save(); };
      w.sync = () => { inp.value = p[k]; show(); };
      box.appendChild(w);
    }
    function save() { try { const o = {}; for (const [k] of B.TUNABLES) o[k] = p[k]; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } }
    const sync = () => box.childNodes.forEach(w => w.sync && w.sync());
    el.addEventListener('change', e => {
      const c = e.target.dataset.c;
      if (c === 'wire') opts.view.setDebug(e.target.checked);
      if (c === 'gray') opts.view.setGraybox(e.target.checked);
      if (c === 'bots' && opts.onBots) opts.onBots(e.target.checked);
      if (c === 'slow' && opts.onSlow) opts.onSlow(e.target.checked);
    });
    el.addEventListener('click', e => {
      const a = e.target.dataset && e.target.dataset.a;
      if (a === 'reset' && opts.onReset) opts.onReset();
      if (a === 'def') { for (const [k] of B.TUNABLES) p[k] = B.DEFAULTS[k]; sync(); save(); }
      if (a === 'copy') {
        const o = {}; for (const [k] of B.TUNABLES) o[k] = p[k];
        const txt = JSON.stringify(o, null, 2);
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { e.target.textContent = 'Copied'; }, () => { prompt('Tuned values', txt); });
        setTimeout(() => { e.target.textContent = 'Copy values'; }, 1200);
      }
    });
    // keep keys typed in the panel from moving the fighter
    el.addEventListener('keydown', e => e.stopPropagation());
    document.body.appendChild(el);
    return {
      el, sync,
      status(txt) { el.querySelector('[data-st]').textContent = txt; },
      toggle() { const d = el.querySelector('details'); d.open = !d.open; },
    };
  };
})(window);
