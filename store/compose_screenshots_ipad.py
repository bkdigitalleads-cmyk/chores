#!/usr/bin/env python3
"""Compose the 13 inch iPad (2064x2752) App Store screenshots for Chores.

Same headlines, colors and look as compose_screenshots.py (the iPhone set). The
screens are the app's real screens at an iPad's size (834 x 1194 points), made
by renders/1.0.6-ipad/harness/shoot-store.js.txt, not device captures.

Usage: FONT_DIR=<folder with the Inter files> python3 compose_screenshots_ipad.py <raw folder>
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'raw-ipad')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'screenshots', 'ipad-13')
FONTS = os.environ.get('FONT_DIR', os.path.join(HERE, 'fonts'))
os.makedirs(OUT, exist_ok=True)

W, H = 2064, 2752
BG_TOP, BG_BOTTOM = (22, 36, 28), (11, 18, 14)  # from darkTheme.bg #0E1611
HEAD = (236, 246, 239)
ACCENT = (111, 211, 160)  # darkTheme.accent #6FD3A0
EDGE = (40, 60, 48)


def font(weight, size):
    for ext in ('woff', 'woff2', 'ttf'):
        p = os.path.join(FONTS, 'inter-latin-%d-normal.%s' % (weight, ext))
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    raise SystemExit('Inter %d not found in %s' % (weight, FONTS))


H1 = font(800, 156)
H1_BIG = font(800, 196)
SUB = font(500, 72)

PT = 2.5  # the renders are 834 x 1194 points at 2.5 pixels a point
TAB = (2838, 2985)  # the tab bar
SHOTS = [
    # src, out, headline, subline, slices (pixels of the render), big headline
    ('today.png', '01_today.png', 'Cleaning\nSchedule', 'Only what’s due today', [(0, int(742 * PT)), TAB], True),
    ('areas.png', '02_areas.png', 'Every Room on\nIts Own Rhythm', 'Rooms, pets, the yard and the car', [(0, int(758 * PT)), TAB], False),
    ('chart.png', '03_chart.png', 'A Chore Chart\nfor the Family', 'Take turns and see who did what', [(0, int(736 * PT)), TAB], False),
    # pdf-1.png is page 1 of the printed chart at 300 dpi; shown as a sheet of paper
    ('pdf-1.png', '04_print.png', 'Print It for\nthe Fridge', 'A box for every day a chore is due', 'paper', False),
    ('checklist.png', '05_pick.png', 'Tick the Chores\nYou Do', 'Start from the usual ones or add your own', [(0, int(727 * PT)), (int(1104 * PT), 2985)], False),
]


def gradient(w, h, top, bottom):
    col = Image.new('RGB', (1, h))
    for y in range(h):
        t = y / (h - 1)
        col.putpixel((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return col.resize((w, h))


def stitch(im, slices):
    parts = [im.crop((0, a, im.width, b)) for a, b in slices]
    out = Image.new('RGB', (im.width, sum(p.height for p in parts)))
    y = 0
    for p in parts:
        out.paste(p, (0, y))
        y += p.height
    return out


def centered(draw, text, f, y, fill, gap):
    for line in text.split('\n'):
        box = draw.textbbox((0, 0), line, font=f)
        draw.text(((W - (box[2] - box[0])) / 2 - box[0], y), line, font=f, fill=fill)
        y += gap
    return y


def compose(src, out, title, sub, slices, big):
    path = os.path.join(SRC, src)
    canvas = gradient(W, H, BG_TOP, BG_BOTTOM).convert('RGBA')
    d = ImageDraw.Draw(canvas)
    f = H1_BIG if big else H1
    y = centered(d, title, f, 190, HEAD, int(f.size * 1.14))
    y = centered(d, sub, SUB, y + 36, ACCENT, 92) + 84

    paper = slices == 'paper'
    shot = Image.open(path).convert('RGB')
    if paper:
        # trim the blank bottom of the page so the sheet ends under the last row
        px = shot.load()
        bottom = shot.height - 1
        while bottom > 0 and all(px[x, bottom][0] > 250 for x in range(0, shot.width, 25)):
            bottom -= 1
        shot = shot.crop((0, 0, shot.width, min(shot.height, bottom + 90)))
        pad = int(shot.width * 0.03)
        sheet = Image.new('RGB', (shot.width + 2 * pad, shot.height + pad), (255, 255, 255))
        sheet.paste(shot, (pad, pad))
        shot = sheet
    else:
        shot = stitch(shot, slices)
    max_w, max_h = (W - 420 if paper else W - 160), H - y - 130
    scale = min(max_w / shot.width, max_h / shot.height)
    sw, sh = int(shot.width * scale), int(shot.height * scale)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    x = (W - sw) // 2
    r = 24 if paper else 64

    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([x - 4, y + 22, x + sw + 4, y + sh + 38], radius=r, fill=(0, 0, 0, 170))
    canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(38)))

    mask = Image.new('L', (sw, sh), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw - 1, sh - 1], radius=r, fill=255)
    canvas.paste(shot, (x, y), mask)
    if not paper:
        edge = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(edge).rounded_rectangle([x - 3, y - 3, x + sw + 2, y + sh + 2], radius=r + 3, outline=EDGE + (255,), width=5)
        canvas = Image.alpha_composite(canvas, edge)
    canvas.convert('RGB').save(os.path.join(OUT, out), 'PNG')
    print(out, canvas.size, 'shot', (sw, sh), 'scale %.2f' % scale, 'ends at', y + sh)


for s in SHOTS:
    compose(*s)
