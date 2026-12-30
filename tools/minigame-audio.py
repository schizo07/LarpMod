"""Rebuild four-mode Foley. Pass the two source folders as arguments, then run node tools/local-audio.js."""
from pathlib import Path
from sys import argv
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

ctx, extra = map(Path, argv[1:3])
official = ctx / 'Madness-related/Old official'
game = extra / 'Gameplay/Gameplay Sounds'
ui = extra / 'Interface/Interface Sounds'
paper = official / 'Project Nexus SFX'
wood = ctx / 'Scrapbook!/Gore & Ouchies'
out = Path(__file__).resolve().parents[1] / 'audio/arena'
rate = 32000

# Each layer is (file, gain, playback speed, delay, offset). Trim initial silence
# before cutting, and taper both ends so rapid pickups never click.
def render(name, seconds, *layers):
    mix = np.zeros(round(seconds * rate))
    for path, gain, speed, delay, offset in layers:
        src, sr = sf.read(path, always_2d=True)
        src = src.mean(axis=1)
        src = src[np.flatnonzero(abs(src) > .025 * abs(src).max())[0]:]
        start = round(delay * rate)
        x = np.arange(len(mix) - start) * speed * sr / rate + offset * sr
        y = np.interp(x[x < len(src)], np.arange(len(src)), src)
        y = sosfilt(butter(2, 72, 'highpass', fs=rate, output='sos'), y)
        y /= max(.001, abs(y).max())
        y[:64] *= np.linspace(0, 1, 64)
        n = min(len(y)//3, round(.09 * rate))
        y[-n:] *= np.linspace(1, 0, n)
        mix[start:start+len(y)] += gain * y
    mix *= min(.81 / abs(mix).max(), .145 / np.sqrt(np.mean(mix**2)))
    sf.write(out / (name+'.ogg'), mix, rate, subtype='VORBIS')

render('md_lift', .36, (game/'trashRummage.ogg', .7, 1.3, 0, .07), (game/'boxDrop.ogg', .5, 1.4, .09, 0))
render('md_set', .46, (game/'boxDrop.ogg', 1, .84, 0, 0), (wood/'Wood_Norm_Impact2.wav', .48, .95, .04, 0))
render('md_break', .86, (game/'shatter.ogg', .86, 1.14, 0, 0), (official/'Explosion Short Glass Debris.wav', .46, 1.16, .06, .2))
render('md_till', .96, (ui/'cashRegister2.ogg', 1, 1.14, 0, 0), (ctx/'8bit/coin2short.wav', .36, .94, .19, 0))
render('sh_deal', .52, (paper/'Paper1.mp3', .75, 1.64, 0, 0), (paper/'Paper2.mp3', .6, 1.58, .135, 0))
render('sh_turn', .32, (paper/'Paper2.mp3', 1, 1.72, 0, 0), (ui/'click01.ogg', .44, .75, .19, 0))
render('sh_play', .26, (paper/'Paper1.mp3', 1, 1.94, 0, .09), (game/'boxDrop.ogg', .45, 1.55, .07, 0))
render('sh_chips', .53, (ui/'click01.ogg', .68, .9, 0, 0), (ui/'click01.ogg', .56, 1.16, .064, 0), (game/'bellHigh.ogg', .63, 1.45, .1, 0))
render('wn_split', .58, (wood/'Wood_Crit_Impact1.wav', .82, 1.12, 0, 0), (game/'woodDebrisFall.ogg', .52, 1.34, .08, 0))
render('wn_fall', 1.32, (wood/'Wood_Norm_Impact2.wav', .68, .78, 0, 0), (game/'woodDebrisFall.ogg', 1, .91, .05, 0))
render('wn_crane', .67, (official/'Metal Clunk 2.wav', .84, 1.28, 0, 0), (game/'swip.ogg', .7, .76, .085, 0))
render('wn_notice', .76, (game/'bellHigh.ogg', .8, 1.18, 0, 0), (game/'bellLow.ogg', .72, 1.4, .23, 0))
render('mm_ignite', 1.58, (official/'Explosion Deep Flare.wav', .7, 1.15, 0, 0), (game/'hiss.ogg', .94, .72, .04, 0))
render('mm_lock', .68, (game/'activateBeep.ogg', .55, 1.3, 0, 0), (ctx/'Madness-related/New Official/DISSENTER/rpgincoming.wav', .9, 1.16, .04, 0))
render('mm_flak', .48, (game/'explosion03.ogg', .82, 1.55, 0, 0), (game/'metalHit.ogg', .66, 1.24, .02, 0))
render('mm_blast', 1.85, (official/'Explosion Deep Flare.wav', 1, .91, 0, 0), (game/'explosion03.ogg', .69, .87, .11, .06))
render('mm_boost', .85, (game/'hiss.ogg', 1, 1.17, 0, 0), (game/'swip.ogg', .75, .58, .03, 0))
