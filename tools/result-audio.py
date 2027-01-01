"""Rebuild the win and lose stings. Pass the more_audio_assets folder, then run node tools/local-audio.js.

Neither has a voice in it. Winning is a run of orchestra hits up a chord with a bell on top; losing is a
foghorn played as a slow slide trombone that gives up on its last note.
"""
from pathlib import Path
from sys import argv
import numpy as np
from audiokit import SR, level, read, write

pack = Path(argv[1])
game = pack / 'Gameplay/Gameplay Sounds'
ui = pack / 'Interface/Interface Sounds'
out = Path(__file__).resolve().parents[1] / 'audio/arena'


def onset(path):
    x = read(path)
    return x[np.flatnonzero(abs(x) > .03 * abs(x).max())[0]:] / abs(x).max()


def fade(x, a=.004, b=.06):
    x = x.copy()
    n, m = int(a * SR), min(len(x), int(b * SR))
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m) ** 1.5
    return x


def put(mix, x, at, gain):
    i = int(at * SR)
    n = min(len(x), len(mix) - i)
    mix[i:i + n] += gain * x[:n]


def play(src, seconds, speed):
    """`speed` is a number, or a curve over the note's length, which slides the pitch."""
    n = int(seconds * SR)
    s = np.full(n, speed) if np.isscalar(speed) else speed(np.arange(n) / SR)
    at = np.cumsum(s)
    return np.interp(at[at < len(src) - 1], np.arange(len(src)), src)


semi = lambda n: 2 ** (n / 12)

# Win: three quick steps up a chord, a breath, then the big hit held with a bell over it.
hit, big = onset(game / 'orchestraHit.ogg'), onset(game / 'orchestraHitBig2.ogg')
bell, roll = onset(game / 'bellHigh.ogg'), onset(ui / 'drumRoll.ogg')
win = np.zeros(int(2.5 * SR))
put(win, fade(play(roll, .5, 1.15), .05, .1) * np.linspace(.2, 1, len(play(roll, .5, 1.15))), 0, .3)
for at, note, gain in [(0, 3, .7), (.15, 7, .75), (.3, 10, .8)]:
    put(win, fade(play(hit, .3, semi(note)), .002, .12), at, gain)
for note, gain in [(3, .8), (10, .5), (15, .7)]:
    put(win, fade(play(hit, 1.9, semi(note)), .002, .9), .52, gain)
put(win, fade(play(big, 1.8, 1), .002, .8), .52, .7)
for i, (note, gain) in enumerate([(0, .34), (4, .28), (7, .3)]):
    put(win, fade(play(bell, 1.1, semi(note) * .8), .002, .5), .56 + i * .09, gain)
write(out / 'result_win.ogg', level(fade(win, .002, .3), -16))

# Lose: three sinking notes, then a fourth that wobbles and slides off the bottom.
horn = onset(game / 'foghorn.ogg')[int(.35 * SR):]
lose = np.zeros(int(2.75 * SR))
for i, note in enumerate([10, 9, 8]):
    sag = lambda t, note=note: semi(note) * (1 + .03 * np.exp(-t * 26)) * semi(-np.maximum(0, t - .2) * 5)
    put(lose, fade(play(horn, .34, sag), .02, .1), i * .38, .8)
slide = lambda t: semi(7) * semi(.45 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t * 2)) * semi(-np.maximum(0, t - .55) ** 1.6 * 7)
put(lose, fade(play(horn, 1.45, slide), .02, .75), 1.14, .95)
put(lose, fade(onset(game / 'bombDrop01.ogg')), 2.3, .35)
write(out / 'result_lose.ogg', level(fade(lose, .002, .2), -17))
