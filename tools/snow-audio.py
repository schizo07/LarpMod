"""Rebuild the Snowball Fight clips in audio/ctx: snow, drinks and the party popper.

    python tools/snow-audio.py "path/to/CTX AUDIO (1)"
    node tools/local-audio.js

Needs numpy, scipy and soundfile. Every layer is a recording from the pack: trimmed, filtered, slowed or
sped up, faded and mixed.
"""
import sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, resample_poly, sosfilt
from audiokit import SR, level, read, write

OUT = Path(__file__).resolve().parent.parent / 'audio' / 'ctx'
CTX = Path(sys.argv[1])
OLD, NEW, BOOK = 'Madness-related/Old official/', 'Madness-related/New Official/', 'Scrapbook!/'
EARTH, GORE, DIRT = BOOK + 'Debris & Earthies/', BOOK + 'Gore & Ouchies/', BOOK + 'Weapons/Bullet FX/dirt/'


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


def dig(step, at):
    """A mitten pushed into a drift and lifted out again: a crumbling step over a slice of loose rubble."""
    loose = fade(band(load(EARTH + 'Crumblelight.wav', at, at + .55), 180, 3200), .08, .2)
    return fade(mix(.62, (fade(band(load(EARTH + f'StepCrumble{step}.wav'), 140, 2600), .01, .15), .02, .7), (loose, .04, .6)), .01, .16)


def press(step, foley):
    """Snow squeezed between two hands."""
    crunch = fade(band(load(EARTH + f'StepCrumble{step}.wav', 0, .3), 150, 1500), .015, .08)
    return fade(mix(.26, (crunch, 0, .7), (fade(band(load(BOOK + f'Movement/foley{foley}.wav'), 100, 1200), .02, .08), 0, .5)), .012, .08)


def hit(dirt, body):
    """A packed ball bursting on a coat: a spray of grit over a dull punch."""
    return fade(mix(.55, (band(load(DIRT + f'{dirt}.wav'), 250, 9000), 0, .8), (band(load(GORE + f'Fist_Norm_Impact{body}.wav'), 60, 700), 0, .75)), .001, .2)


def smash(dirt, body):
    """The biggest ball: the same burst with a heavy thump and lumps falling after it."""
    lumps = fade(band(load(EARTH + 'Crumblelight.wav', .5 + .2 * dirt % .6, 1.6), 250, 4000), .1, .3)
    return fade(mix(.85, (band(load(DIRT + f'{dirt}.wav'), 250, 9000), 0, .95), (fade(band(load(EARTH + 'hank_groundslam.wav', 0, .35), 60, 420), .001, .28), 0, .5),
                    (band(load(GORE + f'Fist_Norm_Impact{body}.wav'), 90, 900), .004, .45), (lumps, .16, .2)), .001, .35)


def splat(dirt):
    """A ball breaking on a wall."""
    return fade(mix(.55, (band(load(DIRT + f'{dirt}.wav'), 300, 10000), 0, .9), (band(load(OLD + 'Impact - Dull1.wav'), 80, 900), 0, .35)), .001, .2)


def gulp(first, second, speed):
    """Two small water drops, slowed and muffled until they sit in a throat."""
    drop = lambda n: fade(band(load(OLD + f'Impact - wpn_small_water{n}.wav', 0, .22, speed), 90, 480, 3), .02, .07)
    return fade(mix(.32, (drop(first)[:int(.15 * SR)] * np.hanning(int(.15 * SR)), 0, 1), (drop(second)[:int(.15 * SR)] * np.hanning(int(.15 * SR)), .15, .6)), .004, .05)


def popper():
    """A charge going off and paper scraps coming down."""
    scraps = fade(band(load(EARTH + 'Crumblelight.wav', .3, 1.7, 1.5), 900, 7000), .12, .5)
    return fade(mix(1.25, (band(load(OLD + 'grenadelaunch.wav'), 70, 3000), 0, .8), (load(NEW + 'EXPERIMENT II/grenade_pop.wav', .066), 0, .8),
                    (fade(band(load(OLD + 'Cloth Rip.wav'), 700), .01, .05), .06, .16), (scraps, .1, .4)), .001, .5)


def save(name, x, lufs): write(OUT / (name + '.ogg'), level(x, lufs))


for i, (step, at) in enumerate([(1, .25), (2, .6), (4, .95)], 1): save(f'snow_dig{i}', dig(step, at), -20)
for i, (step, foley) in enumerate([(1, 1), (3, 4), (4, 1)], 1): save(f'snow_press{i}', press(step, foley), -24)
for i, (dirt, body) in enumerate([(8, 1), (1, 2), (10, 1)], 1): save(f'snow_hit{i}', hit(dirt, body), -13.5)
for i, (dirt, body) in enumerate([(9, 2), (11, 1), (3, 2)], 1): save(f'snow_smash{i}', smash(dirt, body), -13)
for i, dirt in enumerate([11, 8, 3], 1): save(f'snow_splat{i}', splat(dirt), -13)
for i, (a, b, speed) in enumerate([(1, 2, .62), (2, 1, .66), (1, 1, .7)], 1): save(f'gulp{i}', gulp(a, b, speed), -19)
save('can_open1', fade(load(OLD + 'SodaCan.wav', 0, .42), .001, .12), -24)
save('cork_pop1', fade(mix(.22, (fade(band(load(NEW + 'EXPERIMENT II/grenade_pop.wav', .066, speed=.55), 180, 1500), .001, .08), 0, 1)), .001, .06), -22.5)
save('party_pop1', popper(), -19)
