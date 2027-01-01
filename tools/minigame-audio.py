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
# One tine of Mortimer's music box, made from scratch: a struck steel bar's partials over a soft wooden knock.
def tine(name, seconds, hz):
    t = np.arange(round(seconds * rate)) / rate
    mix = sum(g * np.sin(2 * np.pi * hz * k * t) * np.exp(-t * d) for k, g, d in
              [(1, 1, 5), (2.01, .35, 8), (3.93, .22, 14), (6.9, .12, 26), (.5, .1, 7)])
    mix += .25 * np.random.default_rng(7).normal(size=len(t)) * np.exp(-t * 260)
    mix[:24] *= np.linspace(0, 1, 24)
    mix[-800:] *= np.linspace(1, 0, 800)
    sf.write(out / (name+'.ogg'), mix * .6 / abs(mix).max(), rate, subtype='VORBIS')

tine('sh_note', .9, 622)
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
# Flying the missile: the motor while thrust is held (played over and over, overlapping), the super boost, the
# grapple's bite and release, the drag chute, slow motion and a wall going past.
redub = ctx / 'Madness-related/New Official/Deadmos Series Redub'
render('mm_burn', .75, (game/'hiss.ogg', 1, .5, 0, .12), (official/'Explosion Deep Flare.wav', .5, .8, 0, .35))
render('mm_burst', 1.35, (official/'Explosion Deep Flare.wav', 1, 1.35, 0, 0), (game/'hiss.ogg', .9, .95, .03, 0), (game/'swip.ogg', .6, .5, 0, 0))
render('mm_hook', .7, (redub/'Chain_throw.wav', 1, 1.25, 0, 0), (game/'metalHit.ogg', .6, 1.5, .12, 0))
render('mm_sling', .55, (game/'swip.ogg', 1, .62, 0, 0), (redub/'Chain_Glide.wav', .4, 1.5, .03, 0))
render('mm_chute', .7, (game/'swip.ogg', .9, .45, 0, 0), (paper/'Paper1.mp3', .8, .8, .06, 0))
render('mm_slow', .8, (game/'bellLow.ogg', .8, .6, 0, 0), (game/'swip.ogg', .7, .4, .02, 0))
render('mm_skim', .4, (game/'swip.ogg', 1, .85, 0, 0))

# Worst Neighbours Ever: one short voice per kind of event, and the gear.
mc11 = ctx / 'Madness-related/New Official/MC11'
earth = ctx / 'Scrapbook!/Debris & Earthies'
render('wn_siren', 1.15, (game/'alarm.ogg', 1, 1.12, 0, 0), (game/'foghorn.ogg', .5, 1.6, .02, 0))
render('wn_good', .8, (ui/'ding.ogg', .9, 1.05, 0, 0), (game/'dingSmallHigh.ogg', .8, 1.2, .13, 0))
render('wn_you', .7, (game/'bellMed.ogg', 1, 1.35, 0, 0), (ui/'pop01.ogg', .6, .9, 0, 0), (game/'bellMed.ogg', .7, 1.8, .16, 0))
render('wn_boing', .42, (ui/'corkPop.ogg', .8, .62, 0, 0), (game/'swip.ogg', .55, 1.5, .03, 0))
render('wn_freeze', 1.05, (game/'freeze.ogg', 1, .95, 0, 0), (game/'shatter.ogg', .3, 1.6, .2, .1))
render('wn_sizzle', .62, (game/'hiss.ogg', 1, 1.45, 0, 0), (game/'stickyImpact.ogg', .3, 1.2, 0, 0))
render('wn_tick', .13, (game/'raceBeep1.ogg', 1, 1.5, 0, 0))
render('wn_splash', .62, (mc11/'trickysplash.wav', 1, 1.1, 0, 0), (game/'splatter.ogg', .5, 1.1, .02, 0))
render('wn_eat', .75, (ctx/'8bit/eat1.wav', .45, .8, 0, 0), (game/'healthPowerup.ogg', .9, 1.1, .12, 0))
render('wn_shield', .6, (game/'shieldUp.ogg', 1, 1.05, 0, 0))
render('wn_slip', .5, (ui/'swish2.ogg', .9, 1.3, 0, 0), (game/'stickyImpact.ogg', .7, 1.35, .2, 0))
render('wn_grow', .85, (game/'powerup01.ogg', 1, .82, 0, 0))
render('wn_shrink', .85, (game/'powerdown01.ogg', 1, 1.05, 0, 0))
render('wn_swap', .6, (game/'sparkle01.ogg', .9, 1.1, 0, 0), (ui/'swish3.ogg', .6, .8, .02, 0))
render('wn_reel', .6, (ctx/'Madness-related/New Official/Deadmos Other/ChainReel.wav', 1, 1.5, 0, 0), (game/'swip.ogg', .5, .9, 0, 0))
render('wn_cough', .3, (game/'stickyImpact.ogg', 1, .75, 0, 0), (game/'stickyImpact.ogg', .7, .95, .12, 0))
render('wn_grind', 1.5, (earth/'cliffgrind.wav', 1, 1, 0, .1))
render('wn_rocket', 1.0, (game/'hiss.ogg', .9, .8, 0, 0), (official/'Explosion Deep Flare.wav', .55, 1.7, 0, 0))
render('wn_zap', .5, (game/'laser.ogg', .8, .7, 0, 0), (official/'Electocute.wav', .7, 1.2, .01, 0))
render('wn_bat', .34, (game/'punchSwish.ogg', 1, 1, 0, 0))

# Made from scratch, over sounds rendered above: a bunker going up, a missile splitting, and its cloak.
def made(name, seconds, draw):
    t = np.arange(round(seconds * rate)) / rate
    mix = draw(t, np.random.default_rng(11))
    mix[:32] *= np.linspace(0, 1, 32)
    mix[-1600:] *= np.linspace(1, 0, 1600)
    sf.write(out / (name+'.ogg'), mix * .82 / abs(mix).max(), rate, subtype='VORBIS')

def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], 'bandpass', fs=rate, output='sos'), x)

def lay(mix, name, gain, speed, at):
    src = sf.read(out / (name+'.ogg'), always_2d=True)[0].mean(axis=1)
    y = np.interp(np.arange(0, len(src), speed), np.arange(len(src)), src)
    i = round(at * rate); n = min(len(y), len(mix) - i)
    mix[i:i+n] += gain * y[:n]

# a sub that drops away, a crack, the roar rolling round the hills, and the magazine going off after it
def doom(t, rng):
    n = rng.normal(size=len(t))
    hit = np.maximum(0, t - .12)
    sub = np.sin(2 * np.pi * (26 * hit + 13 * (1 - np.exp(-hit * 5)))) * np.exp(-hit * 1.1) * (t > .12)
    roar = band(n, 40, 420) * np.exp(-hit * .85) * np.minimum(1, hit * 30) * (1 + .5 * np.sin(2 * np.pi * 5.3 * t + 2 * np.sin(t * 7)))
    crack = band(n, 700, 7000) * np.exp(-hit * 16) * (t > .12)
    mix = np.tanh(1.5 * sub + 3.4 * roar + 2.2 * crack)
    for i, at in enumerate([.1, .62, .86, 1.12, 1.5, 1.95]):
        lay(mix, 'mm_blast', 1.1 if not i else .5 - i * .05, .62 + i * .09, at)
    return mix

def split(t, rng):
    mix = band(rng.normal(size=len(t)), 900, 9000) * np.exp(-t * 34) * 2
    for i, hz in enumerate([1480, 1970, 2630]):
        u = np.maximum(0, t - .05 - i * .055)
        mix += .5 * np.sin(2 * np.pi * hz * u) * np.exp(-u * 15) * (u > 0)
    lay(mix, 'mm_boost', .9, 1.35, .05)
    return mix

def cloak(t, rng):
    k = t / t[-1]
    wash = band(rng.normal(size=len(t)), 1800, 8200) * np.sin(np.pi * k) ** 2 * .7
    glide = sum(np.sin(2 * np.pi * h * (210 * t + 330 * t * t)) * g for h, g in [(1, .5), (1.5, .3), (2.01, .2)])
    return wash + glide * np.sin(np.pi * k) * (1 + .6 * np.sin(2 * np.pi * 17 * t))

made('mm_doom', 5.2, doom)
made('mm_split', .8, split)
made('mm_cloak', .9, cloak)
