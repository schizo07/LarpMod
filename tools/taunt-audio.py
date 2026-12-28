"""Rebuild audio/taunts from the supplied recordings.

    python tools/taunt-audio.py "path/to/taunt_audios"
    node tools/local-audio.js

Needs numpy, scipy and soundfile. Each clip is the first LONGEST seconds of its recording, never stretched or padded.
Shorter recordings are kept whole. The order players see and the numbers sent between them are in src/audio.js.
"""
import sys
from pathlib import Path
import numpy as np
from audiokit import SR, level, read, write

LONGEST, FADE, LUFS = 5.5, .03, -12.6
OUT = Path(__file__).resolve().parent.parent / 'audio' / 'taunts'
SOURCES = {
    'bird': 'aaaaaaaa-bird', 'lutador': 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-e-lutador', 'ayyy': 'ayyy-ayyy-ayyy-scream',
    'bark': 'bark-fart', 'rizz': 'blush-rizz-sound-effect', 'explosion': 'capcut-explosion-sound', 'cat': 'cat-laugh-meme-1',
    'chicken': 'chicken_scream', 'pollo1': 'don-pollo-1', 'pollo2': 'don-pollo-2', 'pipe': 'jixaw-metal-pipe-falling-sound',
    'kaiden': 'kaiden-scream', 'omg': 'oh-my-god-meme', 'snore': 'snore-mimimimimimi', 'vine': 'vine-boom-meme_cCCpxZG',
}
WAV = {
    'fukumanige': 'fukumanige', 'neck': 'ishowspeed-neck-hurt', 'stfu': 'ishowspeed-stfu',
    'oof': 'oof-death-sound', 'speed': 'pls-speed-i-need-this',
}
folder = Path(sys.argv[1])
for name, source in {**SOURCES, **WAV}.items():
    if '--effects-only' in sys.argv: continue
    if '--new-only' in sys.argv and name not in WAV:
        continue
    x = read(folder / (source + ('.wav' if name in WAV else '.mp3')))
    cut = len(x) > int(LONGEST * SR)
    x = level(x[:int(LONGEST * SR)], LUFS, .85, most=12)
    if cut:
        n = int(FADE * SR)
        x[-n:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, n))
    print('cut ' if cut else 'whole', end=' ')
    write(OUT / (name + '.ogg'), x)

# Remove the pump's silent lead-in. Cut the scream off mid-vowel with a
# millisecond-scale fade to avoid a click. Keep the original wheel clip intact.
for name, source, start, end in [
    ('killpump', 'fortnite-shotgun-pump.wav', .19, None),
    ('fallscream', SOURCES['lutador'] + '.mp3', .19, 1.41),
]:
    x = read(folder / source)[round(start * SR):None if end is None else round(end * SR)]
    x = level(x, -14, .85, most=12)
    n = round(.006 * SR)
    x[:n] *= np.linspace(0, 1, n)
    if name == 'fallscream': n = round(.095 * SR)
    x[-n:] *= np.linspace(1, 0, n)
    write(OUT / (name + '.ogg'), x)
