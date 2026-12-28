'use strict';
const assert = require('assert').strict;
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');

// A small Web Audio stand-in that records nodes and lets the test control time and downloads.
function setup(local=false, src='') {
  const made = { panners: [], sources: [] }, clock = { t: 0 }, waiting = [];
  const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
  const node = extra => ({ connect() {}, disconnect() {}, gain: param(), frequency: param(), Q: param(), pan: param(), ...extra });
  class AudioContext {
    constructor() { this.state = 'running'; this.sampleRate = 1000; this.destination = {}; this.listener = { setPosition() {}, setOrientation() {} }; }
    get currentTime() { return clock.t; }
    createGain() { return node(); }
    createBiquadFilter() { return node(); }
    createWaveShaper() { return node(); }
    createConvolver() { return node(); }
    createDynamicsCompressor() { return node(); }
    createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) }; }
    createPanner() { const p = node({ setPosition(...at) { this.at = at; }, disconnect() { this.gone = true; } }); made.panners.push(p); return p; }
    createBufferSource() { const s = node({ playbackRate: param(), start(t, o) { this.started = [t, o]; }, stop() { this.stopped = true; } }); made.sources.push(s); return s; }
    decodeAudioData() { return Promise.resolve({ duration: 5 }); }
  }
  const window = { AudioContext, addEventListener() {}, performance: { now: () => clock.t * 1000 },
    fetch: url => new Promise(ok => waiting.push([url, () => ok({ ok: true, arrayBuffer: () => ({}) })])) };
  let visible = true;
  window.LM = { E: { world: () => ({}), los: () => visible } };
  const context = { window, fetch: window.fetch, performance: window.performance, setTimeout, clearTimeout, console, location: { hash: '' },
    localStorage: { getItem: () => null, setItem() {} }, document: { readyState: 'complete', currentScript: { src }, on: {}, addEventListener(k, f) { this.on[k] = f; } } };
  if(local) {
    context.location.protocol='file:';
    context.fetch=window.fetch=()=>{throw new Error('Local audio must not use fetch');};
    context.atob=s=>Buffer.from(s,'base64').toString('latin1');
    context.document.createElement=()=>({});
    context.document.head={appendChild(script){
      vm.runInNewContext(read(script.src),context);
      script.onload();
    }};
  }
  vm.runInNewContext(read('src/audio.js'), context);
  const flush = async () => { for (let i = 0; i < 300; i++) { while (waiting.length) waiting.shift()[1](); await null; } };
  return { sfx: window.LM.sfx, made, waiting, document: context.document, LM: window.LM, clock, flush, see: v => { visible = v; },window };
}

async function run() {
  const { sfx, made, clock, flush, see } = setup();
  // every file exists, is Ogg Vorbis and is not empty
  const files = [...new Set(sfx.manifest.flatMap(e => e.files))];
  const local=setup(true);
  local.sfx.init();
  await local.flush();
  for(const f of [...files,...sfx.bedFiles]) {
    assert.deepEqual(Buffer.from(local.window.LM.localAudio[f],'base64'),fs.readFileSync(path.join(root,f)),f+' needs node tools/local-audio.js');
  }
  assert.equal(local.sfx.status().total,files.length);
  assert.equal(local.sfx.status().loaded,files.length);
  // hosted pages ask for clips by content, so a changed clip is never served from an old cache
  const bank=Object.fromEntries([...new Set([...files,...sfx.bedFiles])].sort().map(f=>[f,fs.readFileSync(path.join(root,f)).toString('base64')]));
  const query='?bank='+require('crypto').createHash('sha1').update(JSON.stringify(bank)).digest('hex').slice(0,10);
  assert.ok(read('index.html').includes('src="src/audio.js'+query+'"'),'index.html needs node tools/local-audio.js');
  const hosted=setup(false,'http://localhost:8080/src/audio.js'+query);
  hosted.sfx.init();
  assert.ok(hosted.waiting.length && hosted.waiting.every(([url])=>url.endsWith('.ogg'+query)));
  await hosted.flush();
  assert.equal(hosted.sfx.status().loaded,files.length);
  // Fukumanige remains selectable on the wheel only.
  for (const page of [local, hosted]) {
    const {sfx, made} = page;
    made.sources.length = 0;
    sfx.taunt(15, 'me', null);
    assert(!sfx.has('deathfeed'));
    await page.flush();
    assert.equal(made.sources.length, 1, 'Fukumanige starts from the wheel');
    assert(made.sources.every(source => source.started && source.buffer));
  }
  local.sfx.setMuted(true); local.sfx.setVol('master',0);
  local.sfx.resetSound();
  assert.equal(local.sfx.status().plays.go,1);
  assert(local.sfx.getVol('master')>0 && !local.sfx.isMuted());
  for (const f of files) {
    const b = fs.readFileSync(path.join(root, f));
    assert.equal(b.toString('latin1', 0, 4), 'OggS', f);
    assert.ok(b.length > 1000, f);
  }
  const used = id => sfx.manifest.find(e => e.id === id);
  for (const [id, file] of [['go', 'go'], ['win', 'you_win'], ['lose', 'you_lose']])
    assert.deepEqual([...used(id).files], [`audio/kenney/voiceover-pack/Female/${file}.ogg`]);
  for (const e of sfx.manifest) if (!['go', 'win', 'lose'].includes(e.id))
    assert.ok(e.files.every(f => /^audio\/(ctx|taunts)\//.test(f)), e.id + ' still uses an old sample');
  // cue names written in the game exist
  for (const file of ['ui.js', 'ragdoll.js'])
    for (const m of read('src/' + file).matchAll(/(?:SND\.(?:play|at)|sfx\??\.(?:play|at)|snd3)\('(\w+)'/g)) assert.ok(sfx.has(m[1]), 'unknown cue ' + m[1]);
  // the shotgun reload is made of single shells, each shorter than two loading steps, and one pump
  const seconds = f => { const b = fs.readFileSync(path.join(root, f)); return Number(b.readBigInt64LE(b.lastIndexOf('OggS') + 6)) / 44100; };
  assert.equal(used('shell').files.length, 3);
  for (const f of used('shell').files) assert.ok(seconds(f) > .3 && seconds(f) < .45, f + ' must hold one shell');
  assert.ok(seconds(used('pump').files[0]) < .7 && !sfx.has('pump_reload'));
  const credits = read('SOUND_CREDITS.md');
  // taunts stop at 5.5 seconds; shorter recordings keep their full length
  const lengths = { bird: 5.5, lutador: 5.5, ayyy: 5.5, bark: 1.22, rizz: 1.933, explosion: 3.203, cat: 3.631, chicken: 3.547,
    pollo1: 5.5, pollo2: 5.5, pipe: 3.173, kaiden: 2.194, omg: 1.637, snore: 5.5, vine: 1.255,
    fukumanige: 1.522, neck: .817, stfu: 1.176, oof: .634, speed: 3.241 };
  const taunts = sfx.manifest.filter(e => e.bus === 'taunts').map(e => e.files[0]);
  assert.deepEqual([...taunts].map(f => path.basename(f, '.ogg')), Object.keys(lengths), 'taunt order is what players send each other');
  for (const f of taunts) {
    const s = seconds(f), want = lengths[path.basename(f, '.ogg')];
    assert.ok(s <= 5.5 && Math.abs(s - want) < .002, f + ' lasts ' + s);
  }
  assert.ok(!/synth/i.test(credits), 'every clip is a recording');
  assert.equal(sfx.taunts, 20);
  assert.equal(seconds(used('fallscream').files[0]), 1.22);
  assert.equal(used('taunt15').files[0],'audio/taunts/fukumanige.ogg');
  assert(!taunts.includes(used('killpump').files[0]));
  for (let i = 0; i < sfx.taunts; i++) assert.ok(credits.includes(used('taunt' + i).files[0]), 'uncredited taunt');
  for (const e of sfx.manifest) if (e.files[0].startsWith('audio/ctx/')) assert.ok(credits.includes('| `' + e.id + '` |'), 'uncredited ' + e.id);

  // a taunt that is still downloading joins part way through
  sfx.init();
  let at = [30, 0, 0];
  made.sources.length = 0;
  sfx.taunt(0, 'a', at);
  assert.equal(made.sources.length, 0);
  clock.t = 1.5;
  await flush();
  assert.equal(made.sources.length, 1);
  assert.deepEqual(made.sources[0].started, [1.5, 1.5]);
  // it is loud enough across a room and follows its prop
  const pan = made.panners[0];
  assert.equal(pan.panningModel, 'HRTF');
  const level = d => pan.refDistance / (pan.refDistance + pan.rolloffFactor * (d - pan.refDistance));
  assert.ok(level(30) > .3 && level(60) > .15 && level(10) > level(30) * 2);
  at = [0, 0, 20];
  see(false);
  sfx.followTaunts(() => at);
  assert.deepEqual(pan.at, at);
  // a new taunt replaces the last one from that player, and leaves others alone
  sfx.taunt(1, 'b', [5, 0, 0]);
  sfx.taunt(2, 'a', at);
  assert.ok(made.sources[0].stopped);
  assert.ok(!made.sources[1].stopped);
  // your own taunt has no direction; death stops a taunt
  const panners = made.panners.length;
  sfx.taunt(3, 'me', null);
  assert.equal(made.panners.length, panners);
  sfx.followTaunts(id => id === 'b' ? null : at);
  assert.ok(made.sources[1].stopped);
  assert.ok(!made.sources[2].stopped);
  const before=made.panners.length;
  sfx.at('fallscream',55,0,0,1,'distant');
  assert.equal(made.panners.length,before+1,'screams reach across the arena');
  const fall=made.panners.at(-1);
  assert.ok(fall.refDistance/(fall.refDistance+fall.rolloffFactor*(55-fall.refDistance))>.45);
  assert.deepEqual(made.sources.at(-1).started,[clock.t+.17,0]);
  const b={id:4,x:2,y:1,z:0,fuse:2,type:'normal'};
  sfx.fuses([b]);
  const wick=made.sources.at(-1);
  assert.equal(wick.started[1],1);
  b.x=4; sfx.fuses([b]);
  assert.equal(wick,made.sources.at(-1));
  assert.deepEqual(made.panners.at(-1).at,[4,1,0]);
  sfx.fuses(null); assert.ok(wick.stopped);
  await machineLoops();
  console.log('audio ok');
}
// generator loops follow the state they are given
async function machineLoops() {
  const { sfx, made, clock, flush, document, LM } = setup();
  const one = id => sfx.manifest.find(e => e.id === id);
  for (const id of ['gen_start', 'gen_fault', 'gen_catch', 'gen_whir', 'gen_run']) assert.ok(one(id).spatial, id + ' has a place in the world');
  assert.ok(one('gen_fault').files.every(f => ![...one('ui_error').files, ...one('install').files, ...one('thud').files].includes(f)));
  assert.notDeepEqual([...one('seen').files], [...one('spotted').files]);
  const live = () => made.sources.filter(s => s.loop && !s.stopped), names = () => [...sfx.status().machines].sort();
  const run = (list, seconds = .2) => { for (let t = 0; t < seconds; t += .05) { clock.t += .05; sfx.machines(list); } };
  const at = (key, name, x, rate) => ({ key, name, pos: [x, 1, 0], rate });
  sfx.machines([at('a', 'gen_run', 3)]); // no audio yet
  sfx.init(); await flush(); made.sources.length = made.panners.length = 0;

  // one loop however often it is asked for, between the pads, sped up with the repair
  run([at('a', 'gen_whir', 5, .8)], 2);
  assert.equal(live().length, 1);
  const [whir] = made.sources; assert.ok(whir.loop && whir.loopStart > .05 && whir.loopEnd < 5 - .05);
  assert.deepEqual(made.panners[0].at, [5, 1, 0]);
  run([at('a', 'gen_whir', 5, 1.2)]); assert.equal(whir.playbackRate.value, 1.2);
  // stopping and starting again quickly keeps the same voice; staying away ends it
  for (let i = 0; i < 6; i++) { run([]); assert.deepEqual(names(), []); assert.ok(whir.playbackRate.value < .5, 'winds down'); run([at('a', 'gen_whir', 5, 1)]); }
  assert.equal(made.sources.length, 1); assert.equal(live().length, 1);
  // finished: the running loop waits for the engine to catch, and the whir goes
  run([at('a', 'gen_run', 5)]); assert.deepEqual(names(), ['a|gen_run']);
  const hum = made.sources[1]; assert.ok(hum.loop);
  run([at('a', 'gen_run', 5)], 3); assert.ok(whir.stopped && !hum.stopped); assert.equal(live().length, 1);
  // only the nearest play, and none out of earshot
  const many = Array.from({ length: 6 }, (_, i) => at('m' + i, 'gen_run', 4 + i * 2));
  run(many, 3); assert.deepEqual(names(), ['m0|gen_run', 'm1|gen_run', 'm2|gen_run', 'm3|gen_run']); assert.equal(live().length, 4);
  LM.E.mobile = true; run(many, 3); assert.equal(live().length, 2);
  run([at('p', 'gen_run', 6)], 3); assert.equal(made.panners.at(-1).panningModel, 'equalpower'); LM.E.mobile = false;
  run([at('far', 'gen_run', 60)], 3); assert.equal(live().length, 0);
  // walking away and back; mute; a hidden tab; the round ending
  const here = [at('a', 'gen_run', 0)];
  run(here); sfx.listener(100, 0, 0, 0, 0); run(here, 3); assert.equal(live().length, 0);
  sfx.listener(0, 0, 0, 0, 0); run(here); assert.equal(live().length, 1);
  sfx.setMuted(true); run(here); assert.equal(live().length, 0); sfx.setMuted(false); run(here); assert.equal(live().length, 1);
  document.hidden = true; document.on.visibilitychange(); assert.equal(live().length, 0); document.hidden = false;
  run(here); run([], 3); assert.equal(live().length, 0);
  // gunfire cannot steal a loop
  run(here); for (let i = 0; i < 60; i++) { clock.t += .03; sfx.at('shot', 3, 0, 0, 1, 'k' + i); } assert.equal(live().length, 1);
}
run().catch(e => { console.error(e); process.exit(1); });
