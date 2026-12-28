"""Build the three-second burning wick from the owner's CTX crackle recording."""
from pathlib import Path
import sys
import numpy as np
from scipy.signal import butter, sosfilt
from audiokit import read, level, write, SR

src = read(Path(sys.argv[1]) / 'LETS TAKE A BREAK' / 'Loop - Crackle.wav')
n = 3 * SR
t = np.arange(n) / n

def layer(start, speed, low, high):
    x = np.interp(SR * start + np.arange(n) * speed, np.arange(len(src)), src)
    y = sosfilt(butter(3, [low, high], fs=SR, btype='bandpass', output='sos'), x)
    return y / max(1e-6, np.std(y))

# A steady hot core under faster, uneven spits of sparks.
wick = layer(2, .82, 550, 4600) + .8 * layer(9, 1.43, 2800, 12000)
wick += (.25 + t*t) * layer(19, 2.1, 3500, 13500)
wick[:2300] += 1.5 * layer(14, .55, 350, 4800)[:2300]
if len(sys.argv)>2:
    sparks=read(next(Path(sys.argv[2]).rglob('fuse01.ogg')))
    sparks/=max(1e-6,np.std(sparks))
    sparks*=np.minimum(1,np.hanning(len(sparks))*12)
    for start in (0, int(.96*SR), int(1.95*SR)):
        count=min(len(sparks),n-start)
        wick[start:start+count]+=1.4*sparks[:count]
wick = level(wick * (.64 + .8*t**3), -18, .88, most=12)
wick *= np.clip(np.minimum(t, 1-t)*300, 0, 1)
write(Path('audio/ctx/bomb_fuse.ogg'), wick)
