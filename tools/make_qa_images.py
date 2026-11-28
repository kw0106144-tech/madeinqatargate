"""Placeholder artwork of Made in Qatar Gate, drawn from data only (no photo of another platform, no flag or logo of another
country): the text logo «صنع في قطر / Made in Qatar», the share picture, the hero and about posters, the call backdrop and one card per
municipality (the outline of Qatar from data/world.js, Natural Earth, with the municipality's seat marked). Real photographs replaced
the posters and cards (docs/PHOTO-CREDITS.md, 2026-11-28); a file listed there is never redrawn (real()).
Usage (repo root): python3 -I tools/make_qa_images.py      (needs Pillow with raqm for the Arabic shaping; fonts in tools/assets)"""
import json, math, os, re
from PIL import Image, ImageDraw, ImageFont, ImageFilter
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
F7, F5 = B + 'tools/assets/Cairo-700.ttf', B + 'tools/assets/Cairo-500.ttf'
MAROON, DEEP, DARK, GOLD, WHITE = (138, 21, 56), (94, 15, 39), (42, 10, 20), (201, 162, 75), (255, 255, 255)

def font(p, n): return ImageFont.truetype(p, n, layout_engine=ImageFont.Layout.RAQM)
def ar(d, xy, t, f, fill, anchor='ra'): d.text(xy, t, font=f, fill=fill, anchor=anchor, direction='rtl', language='ar')
def en(d, xy, t, f, fill, anchor='la'): d.text(xy, t, font=f, fill=fill, anchor=anchor)

w = open(B + 'data/world.js', encoding='utf-8').read()
W = json.loads(w[w.index('['):w.rindex(']') + 1])
QA = next(c for c in W if c.get('id') == '634')['c']

def grad(size, top, bottom):
    im = Image.new('RGB', size, top); d = ImageDraw.Draw(im)
    for y in range(size[1]):
        k = y / max(1, size[1] - 1); d.line([(0, y), (size[0], y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * k) for i in range(3)))
    return im

def serration(d, x0, h, wband, depth, fill, points=9):
    """the nine-point serrated band (Qatar's national motif) at the left edge"""
    pts = [(0, 0), (x0, 0)]
    for k in range(points):
        pts += [(x0 + depth, (2 * k + 1) * h / (2 * points)), (x0, (2 * k + 2) * h / (2 * points))]
    pts += [(0, h)]
    d.polygon(pts, fill=fill)

def draw_qatar(im, box, fill, outline, glow=True, dots=()):
    x0, y0, x1, y1 = box
    lon0, lon1, lat0, lat1 = 50.70, 51.70, 24.45, 26.20
    sx = (x1 - x0) / (lon1 - lon0); sy = (y1 - y0) / (lat1 - lat0); s = min(sx, sy)
    ox = x0 + ((x1 - x0) - (lon1 - lon0) * s) / 2; oy = y0 + ((y1 - y0) - (lat1 - lat0) * s) / 2
    P = lambda lon, lat: (ox + (lon - lon0) * s, oy + (lat1 - lat) * s)
    lay = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    for poly in QA:
        for ring in poly:
            d.polygon([P(a, b) for a, b in ring], fill=fill, outline=outline)
    if glow:
        g = lay.filter(ImageFilter.GaussianBlur(18)); im.paste(g, (0, 0), g)
    im.paste(lay, (0, 0), lay)
    d = ImageDraw.Draw(im)
    for lon, lat, r, col in dots:
        x, y = P(lon, lat); d.ellipse((x - r, y - r, x + r, y + r), fill=col, outline=WHITE, width=max(2, r // 3))
    return P

def logo():
    im = Image.new('RGBA', (520, 252), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((8, 30, 200, 222), radius=36, fill=MAROON)
    m = Image.new('L', (192, 192), 0); dm = ImageDraw.Draw(m); serration(dm, 46, 192, 0, 18, 255); m = m.crop((0, 0, 192, 192))
    band = Image.new('RGBA', (192, 192), WHITE + (255,)); clip = Image.new('L', (192, 192), 0); ImageDraw.Draw(clip).rounded_rectangle((0, 0, 191, 191), radius=36, fill=255)
    a = Image.composite(m, Image.new('L', (192, 192), 0), clip); im.paste(band, (8, 30), a)
    ar(d, (132, 120), 'قطر', font(F7, 44), WHITE, anchor='mm')
    ar(d, (512, 30), 'منصة', font(F5, 30), (94, 15, 39), anchor='ra')
    ar(d, (512, 66), 'صنع في قطر', font(F7, 48), MAROON, anchor='ra')
    en(d, (512, 150), 'MADE IN QATAR', font(F7, 32), MAROON, anchor='ra')
    en(d, (512, 196), 'GATE', font(F5, 26), GOLD, anchor='ra')
    return  # the official logo is img/logo-original.png (owner 2026-11-28); img/logo-site.png is a copy of it, never regenerated

def real(path):
    """True for a real photograph listed in docs/PHOTO-CREDITS.md (owner 2026-11-28): it is never redrawn or overwritten here"""
    try:
        return ('`img/%s`' % os.path.basename(path)) in open(B + 'docs/PHOTO-CREDITS.md', encoding='utf-8').read()
    except OSError:
        return False

def poster(path, size, title_ar, title_en, sub=None, jpg_q=84):
    if real(path):
        return  # a real photograph (docs/PHOTO-CREDITS.md)
    im = grad(size, (70, 12, 30), (24, 6, 14)); d = ImageDraw.Draw(im)
    for x in range(0, size[0], 48): d.line([(x, 0), (x, size[1])], fill=(255, 255, 255, 10) if False else (78, 20, 38), width=1)
    for y in range(0, size[1], 48): d.line([(0, y), (size[0], y)], fill=(78, 20, 38), width=1)
    serration(d, int(size[0] * .055), size[1], 0, int(size[0] * .018), (248, 240, 242))
    h = size[1]
    draw_qatar(im, (int(size[0] * .08), int(h * .08), int(size[0] * .46), int(h * .92)), (166, 34, 72, 235), (232, 190, 120, 255),
               dots=[(51.53, 25.29, max(6, h // 70), GOLD), (51.54, 25.91, max(5, h // 90), GOLD), (51.56, 24.99, max(5, h // 90), GOLD), (50.79, 25.42, max(5, h // 90), GOLD)])
    d = ImageDraw.Draw(im)
    ar(d, (int(size[0] * .94), int(h * .30)), title_ar, font(F7, max(28, h // 11)), WHITE)
    en(d, (int(size[0] * .94), int(h * .48)), title_en, font(F7, max(20, h // 18)), (240, 214, 160), anchor='ra')
    if sub: ar(d, (int(size[0] * .94), int(h * .62)), sub, font(F5, max(16, h // 30)), (240, 226, 230))
    im.save(path, quality=jpg_q, optimize=True, progressive=True)

MUN = [("DOH", "الدوحة", "Doha", 51.531, 25.286), ("RAY", "الريان", "Al Rayyan", 51.424, 25.292), ("WAK", "الوكرة", "Al Wakrah", 51.604, 25.172),
       ("KHO", "الخور والذخيرة", "Al Khor and Al Thakhira", 51.497, 25.684), ("SHA", "الشمال", "Al Shamal", 51.207, 26.130),
       ("USL", "أم صلال", "Umm Salal", 51.404, 25.470), ("DAA", "الضعاين", "Al Daayen", 51.459, 25.578), ("SHH", "الشحانية", "Al Shahaniya", 51.205, 25.371)]

def municipality_cards():
    for code, a, e, lon, lat in MUN:
        if real(B + 'img/rg-%s.jpg' % code):
            continue  # a real photograph (docs/PHOTO-CREDITS.md)
        size = (1200, 675); im = grad(size, (64, 11, 28), (22, 5, 12)); d = ImageDraw.Draw(im)
        serration(d, 60, size[1], 0, 22, (248, 240, 242))
        draw_qatar(im, (150, 40, 640, 640), (150, 30, 64, 230), (232, 190, 120, 255), dots=[(lon, lat, 16, GOLD)])
        d = ImageDraw.Draw(im)
        ar(d, (1140, 210), 'بلدية ' + a, font(F7, 64), WHITE)
        en(d, (1140, 330), e + ' Municipality', font(F7, 40), (240, 214, 160), anchor='ra')
        ar(d, (1140, 430), 'منصة صنع في قطر', font(F5, 32), (240, 226, 230))
        im.save(B + 'img/rg-%s.jpg' % code, quality=82, optimize=True, progressive=True)

if __name__ == '__main__':
    logo()
    poster(B + 'img/og-cover.jpg', (1200, 630), 'منصة صنع في قطر', 'Made in Qatar Gate', 'الصناعة والتوريدات والمشتريات والتصدير')
    poster(B + 'img/hero.jpg', (1600, 900), 'منصة صنع في قطر', 'Made in Qatar Gate', 'المصانع القطرية محلياً وخليجياً وعالمياً')
    poster(B + 'img/hero-poster.jpg', (1600, 900), 'منصة صنع في قطر', 'Made in Qatar Gate', 'المصانع القطرية محلياً وخليجياً وعالمياً')
    poster(B + 'img/about-poster.jpg', (1600, 900), 'عن منصة صنع في قطر', 'About Made in Qatar Gate', 'تحت مظلة اتحاد الصناعات لدول مجلس التعاون الخليجي')
    poster(B + 'img/office-backdrop.jpg', (1600, 900), 'منصة صنع في قطر', 'Made in Qatar Gate')
    municipality_cards()
    print('ok')
