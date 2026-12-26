"""Rebuild the Slasher generator and spotted clips in audio/ctx.

    python tools/generator-audio.py "path/to/CTX AUDIO (1)"
    node tools/local-audio.js

Needs numpy, scipy and soundfile. Every layer is a recording from the pack: trimmed, filtered, slowed or
sped up, faded and mixed. Nothing is synthesised.
Loops carry PAD seconds of the same cycle at both ends, so an Ogg edge never lands on the seam;
src/audio.js loops between the pads.
"""
import sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, resample_poly, sosfilt, sosfiltfilt
from audiokit import SR, level, read, write

PAD = .1
OUT = Path(__file__).resolve().parent.parent / 'audio' / 'ctx'
CTX = Path(sys.argv[1])
OLD, NEW = 'Madness-related/Old official/', 'Madness-related/New Official/'


def load(name, start=0., end=None, speed=1.):
    """Part of a recording, without leading or trailing silence and with its peak at 1."""
    x = read(CTX / name)
    x = x[int(start * SR):None if end is None else int(end * SR)]
    loud = np.flatnonzero(np.abs(x) > .01 * np.abs(x).max())
    x = x[loud[0]:loud[-1] + 1]
    if speed != 1: x = resample_poly(x, 100, round(100 * speed))  # like a tape: slower is lower
    return x / np.abs(x).max()


def band(x, lo=None, hi=None, order=2):
    if lo: x = sosfilt(butter(order, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(order, hi, 'low', fs=SR, output='sos'), x)
    return x


def fade(x, a=.002, b=.05):
    x = x.copy()
    n, m = int(a * SR), int(b * SR)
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


# ---- loops ----
def ring(x, seconds, xfade=.35):
    """Cut a recording to a loop. It takes the stretch whose tail best lines up with its head, then crossfades the two."""
    n, m = int(SR * seconds), int(SR * xfade)
    best = (-2, 0)
    for s in range(0, len(x) - n - m, 37):
        a, b = x[s:s + m:4], x[s + n:s + n + m:4]
        best = max(best, (a @ b / np.sqrt((a @ a) * (b @ b)), s))
    r, s = best
    a = np.linspace(0, 1, m)
    fix = np.sqrt(a ** 2 + (1 - a) ** 2 + 2 * a * (1 - a) * max(0, r))  # keeps the level even through the crossfade
    head = (x[s:s + m] * a + x[s + n:s + n + m] * (1 - a)) / fix
    return np.concatenate([head, x[s + m:s + n]])


def loop_band(x, lo, hi):
    """Filter without breaking the cycle, and even out the level."""
    y = sosfiltfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), np.tile(x, 3))[len(x):2 * len(x)]
    return y / np.sqrt((y ** 2).mean())


def tiled(x, seconds, xfade=.12):
    """Repeat a short steady recording, crossfading each join, until it is long enough for ring()."""
    out, m, k = x, int(SR * xfade), np.linspace(0, np.pi / 2, int(SR * xfade))
    while len(out) < seconds * SR:
        out = np.concatenate([out[:-m], out[-m:] * np.cos(k) + x[:m] * np.sin(k), x[m:]])
    return out


def save_loop(name, x, lufs):
    x = level(x, lufs, .8, wrap=True)
    n = int(SR * PAD)
    write(OUT / (name + '.ogg'), np.concatenate([x[-n:], x, x[:n]]), squeeze=.1)  # finer coding keeps the seam quiet


def run_loop(seconds=4.):
    """A petrol engine idling, slowed to a heavier machine, over the hum of its alternator."""
    idle = load(NEW + 'MC9.5/Chainsaw_idle.wav', 4.7, 9.2, .92)
    hum = load('LETS TAKE A BREAK/Loop - Hum.wav', .3, 10.3)
    mains = load(NEW + 'DeadmosRebuilt.fla/flurolight.wav', .1, 6.3)
    return (loop_band(ring(idle, seconds), 55, 420) * .62 + loop_band(ring(idle, seconds), 420, 3400) * .3
            + loop_band(ring(hum, seconds), 90, 1200) * .75 + loop_band(ring(mains, seconds), 90, 1800) * .4)


def whir_loop(seconds=3.):
    """An electric motor spinning, slowed until it whirs instead of hissing, with a chain running through it."""
    motor = tiled(load(OLD + 'nGun - Minigun spin.wav', .08, 1.36, .62), seconds + 1.6)
    chain = load(NEW + 'EXPERIMENT/chainreelloop.wav')
    return loop_band(ring(motor, seconds), 110, 2800) * .8 + loop_band(ring(chain, seconds), 180, 3200) * .5


# ---- one-shots ----
def start():
    """A lever goes over, a relay clunks, and the starter cord is pulled as the motor spins up."""
    return fade(mix(1.35,
                    (load(NEW + 'MC12/Porto_Lever_Pull.wav'), 0, .75),
                    (fade(band(load(OLD + 'Industrial Door Switch.wav'), 70), .001, .2), .3, .5),
                    (fade(band(load(OLD + 'Chainsaw - Start.wav'), 80, 5000), .003, .2), .42, .7),
                    (fade(band(tiled(load(OLD + 'nGun - Minigun start.wav', speed=.8), .7), 160, 6000), .25, .3), .55, .3)), .002, .25)


def fault(variant):
    """A short circuit. Both open with a hard electrical hit and die away in crackle."""
    if variant == 0:
        return fade(mix(1.25,
                        (band(load(OLD + 'Electocute.wav'), 45), 0, .9),
                        (fade(load(OLD + 'zap3.wav'), .001, .15), 0, .3),
                        (band(load(NEW + 'EXPERIMENT II/door_panelzap.wav'), 200), .1, .55)), .001, .3)
    return fade(mix(1.25,
                    (fade(load(NEW + 'MC9.5/ChannelShock.wav', .08, .95), .001, .2), 0, .9),
                    (fade(load(OLD + 'zap2.wav'), .001, .1), .02, .4),
                    (fade(load(OLD + 'electricshock.wav'), .02, .12), .36, .3),
                    (band(load(NEW + 'EXPERIMENT II/door_panelzap.wav', .48), 300), .5, .4)), .001, .3)


def catch(idle):
    """The cord is pulled, the engine fires, races and settles into the same idle as the running loop."""
    k = np.arange(int(SR * 3.)) / SR
    idle = np.tile(idle, 2)[:len(k)] * np.interp(k, [0, .55, 1.3], [0, 0, 1])
    x = mix(3., (fade(band(load(OLD + 'Chainsaw - Start.wav'), 70, 5000), .002, .2), 0, .6),
            (fade(band(load(OLD + 'Chainsaw - brumm1.wav', speed=.76), 60, 4200), .02, .7), .48, .75),
            (idle, 0, .17))
    return x * np.interp(k, [0, 1.7, 3], [1, 1, 0])         # the loop takes over underneath


def seen():
    """A scream over a snarl, with a blade coming out."""
    return fade(mix(1.8,
                    (band(load(NEW + 'MC12/The_Scream.wav'), 180), 0, .8),
                    (band(load(NEW + 'MC11/energyscrem.wav'), 60), 0, .55),
                    (fade(band(load(OLD + 'Impact - KnifeDraw.wav'), 700), .001, .5), 0, .22)), .001, .7)


def save(name, x, lufs): write(OUT / (name + '.ogg'), level(x, lufs))


run = run_loop()
save('seen1', seen(), -19)
save('gen_start1', start(), -15.5)
save('gen_fault1', fault(0), -16)
save('gen_fault2', fault(1), -16)
save('gen_catch1', catch(run), -17.5)
save_loop('gen_whir1', whir_loop(), -16.7)
save_loop('gen_run1', run, -17.5)
