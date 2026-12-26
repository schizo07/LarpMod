"""Shared by generator-audio.py and taunt-audio.py: reading, level matching and writing clips."""
from math import gcd
import numpy as np
import soundfile as sf
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import lfilter, resample_poly

SR = 44100


def resample(x, sr, to):
    k = gcd(sr, to)
    return x if sr == to else resample_poly(x, to // k, sr // k)


def read(path):
    """A recording as mono at 44.1 kHz."""
    x, sr = sf.read(path, always_2d=True)
    return resample(x.mean(1), sr, SR)


def loudness(x, sr=SR):
    """Integrated loudness in LUFS (ITU-R BS.1770, gated)."""
    x = resample(x, sr, 48000)
    x = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x)
    x = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], x)
    n = 19200
    if len(x) < n: x = np.pad(x, (0, n - len(x)))
    p = np.array([(x[i:i + n] ** 2).mean() for i in range(0, len(x) - n + 1, n // 4)]) + 1e-12
    db = lambda v: -.691 + 10 * np.log10(v)
    p = p[db(p) > -70]
    if not len(p): return -np.inf
    return db(p[db(p) > db(p.mean()) - 10].mean())


def limit(x, ceiling, hold=.004, wrap=False):
    """Turn peaks down smoothly instead of clipping them."""
    n, mode = int(hold * SR), 'wrap' if wrap else 'nearest'
    need = np.minimum(1, ceiling / np.maximum(np.abs(x), 1e-9))
    # each sample looks half a window both ways, so the average never rises above what the peak needs
    return x * uniform_filter1d(minimum_filter1d(need, 2 * n + 1, mode=mode), 2 * n + 1, mode=mode)


def level(x, lufs, ceiling=.89, most=6., wrap=False):
    """Match loudness. No peak is turned down by more than `most` dB; a clip needing more stays quieter."""
    top, gain = ceiling * 10 ** (most / 20) / np.abs(x).max(), 1.
    for _ in range(12):
        y = limit(x * gain, ceiling, wrap=wrap)
        gain = min(top, gain * 10 ** ((lufs - loudness(np.tile(y, 2) if wrap else y)) / 20))
    return limit(x * gain, ceiling, wrap=wrap)


def write(path, x, squeeze=.6):
    x = x.astype('float32')
    with sf.SoundFile(path, 'w', SR, 1, format='OGG', subtype='VORBIS', compression_level=squeeze) as f:
        for i in range(0, len(x), 4096): f.write(x[i:i + 4096])  # small writes: libsndfile can overflow on long ones
    y, _ = sf.read(path)
    print(f'{path.stem:12} {len(y) / SR:6.3f}s  peak {np.abs(y).max():.2f}  {loudness(y):6.1f} LUFS')
