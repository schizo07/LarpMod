"""Rebuild the Wobble Royale clips in audio/ctx: fists, falls, the knockout bell, cables and the grinder.

    python tools/brawl-audio.py "path/to/CTX AUDIO (1)"
    node tools/local-audio.js

Needs numpy, scipy and soundfile. Every layer is a recording from the pack: trimmed, filtered, slowed or
sped up, faded and mixed. src/brawl/BrawlAssetManifest.js names these as the brawl cues' stand-ins, so a
dedicated file in sfx/brawl/ still wins over them.
"""
import sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt
from audiokit import SR, level, read, write

OUT = Path(__file__).resolve().parent.parent / 'audio' / 'ctx'
CTX = Path(sys.argv[1])
OLD, NEW, BOOK = 'Madness-related/Old official/', 'Madness-related/New Official/', 'Scrapbook!/'


def load(name, start=0., end=None, speed=1.):
    """Part of a recording, without leading or trailing silence and with its peak at 1."""
    x = read(CTX / name)
    x = x[int(start * SR):None if end is None else int(end * SR)]
    loud = np.flatnonzero(np.abs(x) > .02 * np.abs(x).max())
    x = x[loud[0]:loud[-1] + 1]
    if speed != 1: x = resample_poly(x, 100, round(100 * speed))  # like a tape: slower is lower
    return x / np.abs(x).max()


def band(x, lo=None, hi=None, order=2):
    """Filter, then bring the peak back to 1 so layer gains keep their meaning."""
    if lo: x = sosfilt(butter(order, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(order, hi, 'low', fs=SR, output='sos'), x)
    return x / np.abs(x).max()


def fade(x, a=.002, b=.05):
    x = x.copy()
    n, m = min(len(x) // 2, int(a * SR)), min(len(x) // 2, int(b * SR))
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, m))
    return x


def mix(seconds, *layers):
    """Layers are (samples, start in seconds, gain)."""
    out = np.zeros(int(SR * seconds))
    for x, at, gain in layers:
        i = int(at * SR)
        x = x[:len(out) - i]
        out[i:i + len(x)] += x * gain
    return out


def bop(n):
    """A padded glove: a regular punch with the bite filtered off."""
    return fade(mix(.34, (band(load(OLD + f'Impact - PunchReg{n}.wav'), 90, 2600), 0, 1)), .001, .16)


def wallop(n):
    """The big one: a body blow over a heavy low thump."""
    return fade(mix(.55, (band(load(NEW + f'MC12/Combat_Punch_{n}.wav'), 70, 3200), 0, .9), (band(load(OLD + 'Impact - Punch10.wav', 0, .3), 45, 260), 0, .6)), .001, .25)


def bonk():
    """Two heads meeting: a dull punch with a short, high knock on top."""
    knock = fade(band(load(OLD + 'Metal Clunk 1.wav', 0, .22, 1.7), 500, 3200), .001, .1)
    return fade(mix(.42, (band(load(OLD + 'Impact - Punch11.wav', 0, .35), 120, 2400), 0, .9), (knock, .004, .5)), .001, .2)


def tumble(n, speed):
    """Something soft and heavy landing on boards."""
    return fade(mix(.5, (band(load(OLD + f'bodyfall0{n}.wav', 0, .5, speed), 60, 1800), 0, 1)), .001, .25)


def clutch(n):
    """A mitten closing on cloth."""
    return fade(band(load(BOOK + f'Movement/foley{n}.wav', 0, .3), 150, 3500), .004, .1)


def bell():
    """Ding ding: the same bell twice, sped up to ringside size."""
    ding = lambda: fade(load(NEW + 'Deadjeb/wildflower_bell.wav', 0, 2.2, 1.7), .001, .7)
    return fade(mix(1.5, (ding(), 0, .9), (ding(), .24, .8)), .001, .6)


def cable(n):
    """A steel cable parting: a whip crack, the clang it leaves in the anchor and loose links after it."""
    links = fade(band(load(NEW + 'Deadmos Series Redub/Chain_Crash.wav', .35, 1.2), 250, 6000), .03, .35)
    return fade(mix(1.35, (load(OLD + f'Whip Crack 0{n}.wav'), 0, .85), (fade(band(load(OLD + 'Metal Clunk 1.wav', 0, 1.6, .8), 90, 3500), .001, .8), .01, .55), (links, .12, .38)), .001, .5)


def bite():
    """The grinder gets something: the saw bogs down over tearing cloth and rubble."""
    saw = fade(band(load(NEW + 'MC9.5/Saw-Clip.wav', 1, 1.7, .62), 90, 2600), .02, .35)
    tear = fade(band(load(OLD + 'Cloth Rip.wav', speed=.7), 200, 5000), .005, .15)
    return fade(mix(1.2, (saw, 0, .55), (tear, .05, .5), (fade(band(load(BOOK + 'Debris & Earthies/Crumblelight.wav', .2, 1.1), 150, 4000), .02, .4), .1, .5),
                    (band(load(OLD + 'bodyfall02.wav', 0, .4), 50, 500), .02, .6)), .003, .4)


def drop():
    """Off the edge: air rushing past, further and further away, and a soft bump far below."""
    air = lambda speed: fade(band(load(OLD + 'Misc. - Swoosh1.wav', 0, .5, speed), 120, 2200), .05, .3)
    return fade(mix(1.45, (air(.3), 0, .9), (air(.2), .28, .45), (fade(band(load(OLD + 'bodyfall02.wav', 0, .5, .8), 50, 500), .002, .25), 1.02, .3)), .01, .3)


def cycle(x, seconds, xfade=.3):
    """Cut a steady recording into one seamless cycle."""
    n, m = int(seconds * SR), int(xfade * SR)
    while len(x) < n + m:
        k = int(.12 * SR); r = np.linspace(0, np.pi / 2, k)
        x = np.concatenate([x[:-k], x[-k:] * np.cos(r) + x[:k] * np.sin(r), x[k:]])
    y, k = x[:n].copy(), np.linspace(0, np.pi / 2, m)
    y[:m] = y[:m] * np.sin(k) + x[n:n + m] * np.cos(k)
    return y


def even(x, lo, hi):
    """Filter without breaking the cycle, and even out the level."""
    y = sosfiltfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), np.tile(x, 3))[len(x):2 * len(x)]
    return y / np.sqrt((y ** 2).mean())


def hum(seconds=3.):
    """Two rollers turning: an idling saw slowed to a growl, with a chain drive under it."""
    saw = cycle(load(NEW + 'MC9.5/Saw-Idle.wav', .05, 1.75, .5), seconds)
    chain = cycle(load(NEW + 'EXPERIMENT/chainreelloop.wav', .1, 4.5, .8), seconds)
    return even(saw, 60, 420) * .6 + even(saw, 420, 2400) * .35 + even(chain, 90, 1800) * .5


def save(name, x, lufs): write(OUT / (name + '.ogg'), level(x, lufs))


def save_loop(name, x, lufs, pad=.1):
    """machines() in src/audio.js loops the part between two pads, which repeat the cycle's ends."""
    x, n = level(x, lufs, .8, wrap=True), int(SR * pad)
    write(OUT / (name + '.ogg'), np.concatenate([x[-n:], x, x[:n]]), squeeze=.1)


for n in (1, 2, 3): save(f'brawl_bop{n}', bop(n), -15)
for n in (1, 2): save(f'brawl_wallop{n}', wallop(n), -12.5)
save('brawl_bonk1', bonk(), -13)
for i, (n, speed) in enumerate([(1, .8), (2, .95), (2, .8)], 1): save(f'brawl_tumble{i}', tumble(n, speed), -16)
for i, n in enumerate((1, 2, 4), 1): save(f'brawl_clutch{i}', clutch(n), -22)
save('brawl_bell1', bell(), -17)
for n in (1, 2): save(f'brawl_cable{n}', cable(n), -13)
save('brawl_bite1', bite(), -14)
save('brawl_drop1', drop(), -18)
save_loop('brawl_rollers1', hum(), -20)
