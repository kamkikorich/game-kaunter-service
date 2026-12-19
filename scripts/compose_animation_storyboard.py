#!/usr/bin/env python3
"""Add titles, clip labels and a disclaimer band to the Blender animation storyboard render."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

raw, out = Path(sys.argv[1]), Path(sys.argv[2])
img = Image.open(raw).convert('RGB')
W, H = img.size
d = ImageDraw.Draw(img, 'RGBA')
FB = '/usr/share/fonts/noto/NotoSans-Bold.ttf'
FR = '/usr/share/fonts/noto/NotoSans-Regular.ttf'
FM = '/usr/share/fonts/noto/NotoSans-SemiBold.ttf'
if not Path(FM).exists(): FM = FB
GOLD = (226, 182, 101); CREAM = (245, 239, 228); MUTED = (176, 190, 205)
F = lambda p, s: ImageFont.truetype(p, s)
# top gradient band
for y in range(150):
    a = int(235 * (1 - y / 150))
    d.rectangle([0, y, W, y + 1], fill=(5, 16, 30, a))
d.rectangle([70, 50, 124, 56], fill=GOLD)
d.text((70, 68), 'ANIMATION LIBRARY', font=F(FB, 44), fill=CREAM)
d.text((72, 122), 'Six procedural FK clips · 53-bone rig · 24 fps · exported inside every character GLB', font=F(FR, 21), fill=MUTED)
tag = 'FICTIONAL PROTOTYPE'
tw = d.textlength(tag, font=F(FB, 15))
d.rounded_rectangle([W - 70 - tw - 30, 65, W - 70, 99], radius=17, outline=GOLD, width=2)
d.text((W - 70 - tw - 15, 71), tag, font=F(FB, 15), fill=GOLD)
# bottom band
band_h = 148
for y in range(H - band_h, H):
    t = (y - (H - band_h)) / band_h
    a = int(70 + 170 * t)
    d.rectangle([0, y, W, y + 1], fill=(5, 16, 30, a))
d.line([(70, H - band_h - 6), (W - 70, H - band_h - 6)], fill=(50, 80, 110, 200), width=2)
labels = [
    ('Idle', '4.0 s · standing loop'), ('Walk', '1.0 s · path-driven'), ('SitIdle', '4.0 s · seated waiting'),
    ('SitType', '2.4 s · desk work'), ('Talk', '2.5 s · counter conversation'), ('Serve', '2.5 s · service gesture'),
]
col_w = (W - 140) / 6
for i, (name, desc) in enumerate(labels):
    cx = int(70 + col_w * (i + 0.5))
    tw = d.textlength(name, font=F(FB, 28))
    d.text((cx - tw / 2, H - band_h + 12), name, font=F(FB, 28), fill=CREAM)
    dw = d.textlength(desc, font=F(FR, 17))
    d.text((cx - dw / 2, H - band_h + 56), desc, font=F(FR, 17), fill=GOLD)
    if i:
        x = int(70 + col_w * i)
        d.line([(x, H - band_h + 8), (x, H - 24)], fill=(50, 80, 110, 160), width=1)
d.text((70, H - 34), 'Characters are fictional; MPFB / MakeHuman Community CC0 bases and rigs, original clips and renders.', font=F(FR, 15), fill=MUTED)
img.save(out, optimize=True)
try:
    raw.unlink()
except OSError:
    pass
print('WROTE', out, img.size)
