"""Cut the paper the UI is made of. Writes ui/paper.css; run `python tools/paper.py` after changing a shape or colour.

Every panel, button and tag is a border-image: a piece of card cut by hand with scissors, so its edges are a few
long straight snips that never quite line up. The ink outline and the shadow under it are part of the picture,
which keeps filters and blend modes off a page that has a 3D scene moving behind it.
"""
from base64 import b64encode
from io import BytesIO
from pathlib import Path
from random import Random
from urllib.parse import quote
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

INK = '#241a18'
PAPER = dict(bone='#f0e9da', tomato='#e4533c', mint='#79c6a3', sky='#74b9e0', butter='#f3c34f', pink='#f09ab0',
             lilac='#b3a3e0', moss='#9dbb5c', rust='#cf7a42', steel='#9db0b8', teal='#55b0ac', peach='#f5b384', card='#c99f6e', cardd='#b0855a')
out = {}


def uri(svg):
    return "url(\"data:image/svg+xml," + quote(svg, safe=" =:/,;'()#-.<>").replace('#', '%23').replace('<', '%3C').replace('>', '%3E') + "\")"


def snips(w, h, rng, pad, amp, step):
    """Corners and a few points between them, each off by a hair: what scissors leave."""
    j = lambda a=amp: rng.uniform(-a, a)
    pts = []
    for (x0, y0), (x1, y1) in [((pad, pad), (w - pad, pad)), ((w - pad, pad), (w - pad, h - pad)),
                               ((w - pad, h - pad), (pad, h - pad)), ((pad, h - pad), (pad, pad))]:
        n = max(2, round(max(abs(x1 - x0), abs(y1 - y0)) / step))
        for i in range(n):
            k = 0 if i == 0 else (i + rng.uniform(-.25, .25)) / n
            pts.append((x0 + (x1 - x0) * k + j(), y0 + (y1 - y0) * k + j()))
    return pts


path = lambda p: 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p) + 'Z'


def cut(fill, seed, w=260, h=120, pad=7, amp=1.7, step=58, ink=INK, line=2.6, shade='#1a100c', drop=(2, 4), lit=None):
    rng = Random(seed)
    p = snips(w, h, rng, pad, amp, step)
    under = [(x + drop[0], y + drop[1]) for x, y in p]
    s = f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}' viewBox='0 0 {w} {h}'>"
    if any(drop): s += f"<path d='{path(under)}' fill='{shade}' fill-opacity='.55'/>"
    s += f"<path d='{path(p)}' fill='{fill}' stroke='{ink}' stroke-width='{line}' stroke-linejoin='round'/>"
    if lit:  # the pale core a torn or cut edge shows
        q = [(x + (1.9 if x < w / 2 else -1.9), y + (1.9 if y < h / 2 else -1.9)) for x, y in p]
        s += f"<path d='{path(q)}' fill='none' stroke='{lit}' stroke-width='1.3' stroke-linejoin='round'/>"
    return s + '</svg>'


def torn(fill, core, seed, w=420, h=130, pad=8):
    """Black sugar paper ripped along a ruler: two ragged edges, the lower one paler."""
    rng = Random(seed)
    p = snips(w, h, rng, pad, 1.5, 9)
    q = [(x + (rng.uniform(1, 2.6) if x < w / 2 else -rng.uniform(1, 2.6)), y + (rng.uniform(1, 2.6) if y < h / 2 else -rng.uniform(1.4, 3.4))) for x, y in p]
    return (f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}' viewBox='0 0 {w} {h}'>"
            f"<path d='{path(p)}' fill='{core}'/><path d='{path(q)}' fill='{fill}'/></svg>")


for i, (name, hue) in enumerate(PAPER.items()):
    out['cut-' + name] = uri(cut(hue, 40 + i, lit='#fff6' if name not in ('card', 'cardd') else '#f2d8ae'))
out['cut-press'] = uri(cut(PAPER['butter'], 77, drop=(0, 1), lit='#fff6'))
out['cut-field'] = uri(cut('#fbf7ec', 81, drop=(0, 0), line=2.2))
out['cut-sheet'] = uri(cut(PAPER['bone'], 90, w=620, h=420, amp=2.6, step=130, drop=(4, 6), lit='#fff'))
out['cut-board'] = uri(cut(PAPER['card'], 91, w=620, h=420, amp=3, step=150, drop=(5, 8), line=3.2, lit='#ecd0a3'))
out['cut-night'] = uri(torn('#231f21', '#8d8783', 5))
out['cut-chip'] = uri(torn('#231f21', '#8d8783', 9, w=200, h=60, pad=5))
out['cut-alarm'] = uri(torn('#a52a1d', '#ffd9c9', 12))

# a strip of masking tape, its ends bitten by the cutter
rng = Random(3)
ends = lambda x, s: [(x + (s * 3.4 if k % 2 else 0) + rng.uniform(-.6, .6), 2 + k * 2.6) for k in range(11)]
tape = ends(3, 1) + ends(117, -1)[::-1]
out['tape'] = uri(f"<svg xmlns='http://www.w3.org/2000/svg' width='120' height='30' viewBox='0 0 120 30'><path d='{path(tape)}' fill='#e9dcae' fill-opacity='.86'/>"
                  "<path d='M6 8H114M6 15H114M6 22H114' stroke='#fff' stroke-opacity='.28' stroke-width='1.4'/></svg>")

# the open edge of corrugated card, as a tile: two liners with the flute waving between them
for name, turn in (('flute', ''), ('flute-v', " transform='translate(14 0) rotate(90)'")):
    w, h = (22, 14) if not turn else (14, 22)
    out[name] = uri(f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}' viewBox='0 0 {w} {h}'><g{turn}><path d='M0 0H22V14H0Z' fill='#6e4c2d'/>"
                    "<path d='M0 7C3 1 8 1 11 7S19 13 22 7' fill='none' stroke='#d8b384' stroke-width='2.6'/>"
                    f"<path d='M0 1.2H22M0 12.8H22' stroke='#dcb98a' stroke-width='2.4'/></g></svg>")

# a marker line, and a scribbled underline
rng = Random(8)
pen = 'M2 ' + f'{6 + rng.uniform(-1, 1):.1f}' + ''.join(f'L{x} {6 + rng.uniform(-1.5, 1.5):.1f}' for x in range(30, 300, 30))
out['pen'] = uri(f"<svg xmlns='http://www.w3.org/2000/svg' width='300' height='12' viewBox='0 0 300 12' preserveAspectRatio='none'><path d='{pen}L298 5' fill='none' stroke='{INK}' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/></svg>")
out['chalkline'] = out['pen'].replace(INK.replace('#', '%23'), '%23efe7da')
out['arrow'] = uri(f"<svg xmlns='http://www.w3.org/2000/svg' width='22' height='16' viewBox='0 0 22 16'><path d='M3 4L11 12L19 3' fill='none' stroke='{INK}' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'/></svg>")


# card fibre and paper tooth: see-through specks that go over any colour
def grain(name, size, seed, dark, light, lay):
    n = np.random.default_rng(seed)
    a = gaussian_filter(n.normal(size=(size, size)), lay, mode='wrap')
    b = gaussian_filter(n.normal(size=(size, size)), .7, mode='wrap')
    v = a / a.std() * .7 + b / b.std() * .6
    px = np.zeros((size, size, 4), 'uint8')
    down = v < 0
    px[..., :3] = np.where(down[..., None], [58, 34, 16], [255, 240, 214])
    px[..., 3] = np.clip(np.where(down, -v * dark, v * light), 0, 90)
    f = BytesIO()
    Image.fromarray(px).quantize(24, method=Image.Quantize.FASTOCTREE).save(f, 'PNG', optimize=True)
    out[name] = 'url(data:image/png;base64,' + b64encode(f.getvalue()).decode() + ')'


grain('fibre', 160, 4, 17, 13, (.8, 7))
grain('tooth', 120, 6, 8, 9, (1.4, 1.4))

css = '/* Generated by python tools/paper.py */\n:root{\n' + ''.join(f'--{k}:{v};\n' for k, v in out.items())
css += ''.join(f'--c-{k}:{v};\n' for k, v in PAPER.items()) + f'--c-ink:{INK};\n}}\n'
root = Path(__file__).resolve().parents[1]
(root / 'ui').mkdir(exist_ok=True)
(root / 'ui/paper.css').write_text(css, encoding='utf8', newline='\n')
print('ui/paper.css', len(css) // 1024, 'KB')
