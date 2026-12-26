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
for name, source in SOURCES.items():
    x = read(Path(sys.argv[1]) / (source + '.mp3'))
    cut = len(x) > int(LONGEST * SR)
    x = level(x[:int(LONGEST * SR)], LUFS, .85, most=12)
    if cut:
        n = int(FADE * SR)
        x[-n:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, n))
    print('cut ' if cut else 'whole', end=' ')
    write(OUT / (name + '.ogg'), x)
