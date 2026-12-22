from PIL import Image, ImageDraw
import math
def make(size, pad, path):
    S = size * 4
    im = Image.new('RGB', (S, S), '#0b1830')
    d = ImageDraw.Draw(im)
    c = S / 2
    r = S * (0.5 - pad) * 0.88
    d.ellipse([c - r, c - r, c + r, c + r], outline='#e6b94c', width=int(S * 0.028))
    w = r * 0.26
    d.polygon([(c, c - r * 0.95), (c + w, c), (c, c + r * 0.95), (c - w, c)], fill='#e6b94c')
    d.polygon([(c, c - r * 0.95), (c + w, c), (c, c)], fill='#f3ecd8')
    d.ellipse([c - S * 0.03, c - S * 0.03, c + S * 0.03, c + S * 0.03], fill='#0b1830')
    im.resize((size, size), Image.LANCZOS).save(path)
make(192, 0.0, 'icons/icon-192.png')
make(512, 0.0, 'icons/icon-512.png')
make(512, 0.1, 'icons/icon-maskable-512.png')
