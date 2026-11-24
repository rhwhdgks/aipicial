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
ios_icon = Path(__file__).resolve().parents[1] / 'apps/ios/Aipicial/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png'
canvas = Image.new('RGB', (1024, 1024), '#161325')
# Same soft violet glow as the page top: oklch(38% .13 300) at 55% fading out.
glow = Image.new('L', (1024, 1024), 0)
glow_draw = ImageDraw.Draw(glow)
for step in range(120, 0, -1):
    t = step / 120
    glow_draw.ellipse((512 - 760 * t, -300 - 520 * t, 512 + 760 * t, -300 + 520 * t + 480 * t), fill=int(140 * (1 - t) ** 1.6))
canvas.paste(Image.new('RGB', (1024, 1024), '#4e2c7c'), (0, 0), glow)
draw = ImageDraw.Draw(canvas)
font = ImageFont.truetype(args.font, 252)
for label, center_y, color in [('AI', 365, '#f8f8fc'), ('피셜', 665, '#f8f8fc')]:
    left, top, right, bottom = draw.textbbox((0, 0), label, font=font)
    draw.text(((1024 - (right - left)) / 2 - left, center_y - (bottom - top) / 2 - top), label, font=font, fill=color)
for name, size in [('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)]:
    canvas.resize((size, size), Image.Resampling.LANCZOS).save(target / name, optimize=True)
    print(f'{name}: {size}x{size}')
ios_icon.parent.mkdir(parents=True, exist_ok=True)
canvas.save(ios_icon, optimize=True)
print(f'{ios_icon.relative_to(Path(__file__).resolve().parents[1])}: 1024x1024')
