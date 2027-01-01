"""Rebuild the Dodgeball clips. Pass more_audio_assets and "CTX AUDIO (1)", then run node tools/local-audio.js.

The ball is a playground ball: a soft thump from the pack with the hollow ring of air in rubber added to it.
"""
from pathlib import Path
from sys import argv
import numpy as np
from scipy.signal import butter, sosfilt
from audiokit import SR, level, read, write

pack, ctx = Path(argv[1]), Path(argv[2])
game, ui = pack / 'Gameplay/Gameplay Sounds', pack / 'Interface/Interface Sounds'
out = Path(__file__).resolve().parents[1] / 'audio/arena'


def onset(path):
    x = read(path)
    return x[np.flatnonzero(abs(x) > .03 * abs(x).max())[0]:] / abs(x).max()


def fade(x, a=.001, b=.05):
    x = x.copy()
    n, m = max(1, int(a * SR)), min(len(x), int(b * SR))
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m) ** 1.5
    return x


def speed(x, k):
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)


def low(x, hz):
    return sosfilt(butter(3, hz, fs=SR, output='sos'), x)


def ring(f, seconds, decay, drop=.06):
    """The note of a struck rubber ball: a few partials that start sharp and settle."""
    t = np.arange(int(seconds * SR)) / SR
    bend = np.cumsum(1 + drop * np.exp(-t * 45)) / SR
    return sum(g * np.sin(2 * np.pi * f * m * bend) * np.exp(-t * decay * (1 + .5 * i))
               for i, (m, g) in enumerate([(1, 1), (1.62, .42), (2.41, .24), (3.3, .1)]))


def mix(seconds, *parts):
    y = np.zeros(int(seconds * SR))
    for x, at, gain in parts:
        i = int(at * SR)
        n = min(len(x), len(y) - i)
        y[i:i + n] += gain * x[:n]
    return fade(y)


thump = [onset(game / f'{n}.ogg') for n in ('impactMedium', 'impactMedium2', 'footImpact02')]
slap = onset(ctx / 'Scrapbook!/Gore & Ouchies/Unarmed - Slappy.wav')
swish, punch = onset(game / 'punchSwish.ogg'), onset(game / 'punchStrong01.ogg')

for i, (f, body) in enumerate(zip((212, 231, 198), thump)):
    write(out / f'dg_ball{i + 1}.ogg', level(mix(.42, (low(body, 1800), 0, .55), (ring(f, .42, 15), .002, .8)), -19))
write(out / 'dg_throw.ogg', level(mix(.34, (speed(swish, .82), 0, 1)), -20))
write(out / 'dg_hit.ogg', level(mix(.6, (slap, 0, .7), (low(punch, 2600), 0, .8), (ring(246, .6, 10, .12), .004, .9)), -15))
write(out / 'dg_catch.ogg', level(mix(.36, (low(slap, 3500), 0, 1), (ring(168, .3, 30), .004, .5), (low(thump[2], 900), .01, .7)), -16))
write(out / 'dg_block.ogg', level(mix(.5, (low(thump[0], 2200), 0, .7), (ring(262, .5, 13), 0, .8), (ring(197, .44, 15), .035, .7)), -17))
write(out / 'dg_whistle.ogg', level(fade(onset(ui / 'refWhistle.ogg')[:int(.9 * SR)], .004, .12), -19))
woo = [onset(ui / f'{n}.ogg') for n in ('woo', 'woo2', 'woo3')]
write(out / 'dg_cheer.ogg', level(low(mix(1.5, (woo[0], 0, .6), (speed(woo[1], .92), .05, .6), (speed(woo[2], 1.08), .09, .5), (speed(woo[1], 1.15), .16, .4)), 6000), -20))
bell = onset(game / 'boxingBell.ogg')
write(out / 'dg_line.ogg', level(mix(1.5, (bell, 0, .9), (onset(game / 'powerdown01.ogg'), .1, .55)), -17))
write(out / 'dg_back.ogg', level(mix(.9, (onset(game / 'spawn.ogg'), 0, .6), (onset(game / 'dingSmallHigh.ogg'), .06, .5)), -18))
