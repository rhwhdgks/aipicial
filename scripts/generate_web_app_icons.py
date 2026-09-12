"""Render the existing text wordmark to opaque PNG installation icons.

Requires Pillow and a Noto Sans CJK font. No image-generation service or
external request is used. Run from any directory; --font overrides the font.
"""
import argparse
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser()
parser.add_argument('--font', default='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
args = parser.parse_args()
target = Path(__file__).resolve().parents[1] / 'backend/public/dev/assets/app'
target.mkdir(parents=True, exist_ok=True)
canvas = Image.new('RGB', (1024, 1024), '#211817')
draw = ImageDraw.Draw(canvas)
font = ImageFont.truetype(args.font, 252)
for label, center_y, color in [('AI', 365, '#eeeae4'), ('피셜', 665, '#eeeae4')]:
    left, top, right, bottom = draw.textbbox((0, 0), label, font=font)
    draw.text(((1024 - (right - left)) / 2 - left, center_y - (bottom - top) / 2 - top), label, font=font, fill=color)
for name, size in [('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)]:
    canvas.resize((size, size), Image.Resampling.LANCZOS).save(target / name, optimize=True)
    print(f'{name}: {size}x{size}')
