"""A generated field picture → the board's turf tile: its light and dark kept as neutral ink on transparency
(dark where it runs under its own mean, cream where over), so the season's colour and the dark theme show through."""
import sys
from PIL import Image, ImageFilter, ImageStat
src, out = sys.argv[1], sys.argv[2]
gain = float(sys.argv[3]) if len(sys.argv) > 3 else 2.2
ink = tuple(int(v) for v in sys.argv[4].split(',')) if len(sys.argv) > 4 else (20, 30, 10)
size = int(sys.argv[5]) if len(sys.argv) > 5 else 768
quality = int(sys.argv[6]) if len(sys.argv) > 6 else 62
L = Image.open(src).convert('L')
# the picture's own slow drift is taken out so the tile repeats without a banding
wide = Image.new('L', (L.width * 3, L.height * 3))
for x in range(3):
    for y in range(3): wide.paste(L, (x * L.width, y * L.height))
mean = wide.filter(ImageFilter.GaussianBlur(220)).crop((L.width, L.height, 2 * L.width, 2 * L.height))
m = ImageStat.Stat(L).mean[0]
lp, mp = L.load(), mean.load()
img = Image.new('RGBA', L.size)
px = img.load()
for y in range(L.height):
    for x in range(L.width):
        d = (lp[x, y] - (mp[x, y] * .6 + m * .4)) * gain
        px[x, y] = (*ink, min(255, int(-d))) if d < 0 else (255, 252, 225, min(255, int(d)))
img.resize((size, size), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.5)).save(out, 'WEBP', quality=quality, alpha_quality=quality, method=6)
