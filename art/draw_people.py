"""Персонажи по слоям + гардероб -> docs/assets/wear/
Слои: тело, голова (с эмоциями), верх, низ, обувь, аксессуары. Игра собирает персонажа из них.
Запуск: python3 art/draw_people.py
"""
from PIL import Image
import os, json

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "..", "docs", "assets", "wear")
THUMBS = os.path.join(OUT, "thumbs")
os.makedirs(THUMBS, exist_ok=True)

PAL = {
    "S": "#f7d6bf", "s": "#e8b298", "p": "#f2a3a0", "m": "#c9706e", "e": "#3b241a", "w": "#ffffff",
    "H": "#8c5a38", "h": "#6a3f26", "L": "#b98256",
    "D": "#4a2c22", "d": "#2f1b16", "E": "#6e4434",
    "Y": "#f0c75e", "y": "#b98f30",
}
W, H = 34, 46


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def shade(h, f):
    r, g, b = rgb(h)
    if f < 1:
        return "#%02x%02x%02x" % (int(r * f), int(g * f), int(b * f))
    return "#%02x%02x%02x" % (min(255, int(r + (255 - r) * (f - 1))), min(255, int(g + (255 - g) * (f - 1))), min(255, int(b + (255 - b) * (f - 1))))


class Sp:
    def __init__(self, w=W, h=H):
        self.w, self.h = w, h
        self.px = [[None] * w for _ in range(h)]

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[y][x] = PAL.get(c, c) if c else None

    def get(self, x, y):
        return self.px[y][x] if 0 <= x < self.w and 0 <= y < self.h else None

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.set(x, y, c)

    def pts(self, c, *xy):
        for x, y in xy:
            self.set(x, y, c)

    def ellipse(self, cx, cy, rx, ry, c, cond=None):
        for y in range(self.h):
            for x in range(self.w):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 and (cond is None or cond(x, y)):
                    self.set(x, y, c)


# ---------------- преобразования (шея, рост) — одинаковые для всех слоёв ----------------
def with_neck(sp, split, x0, x1, n, fill):
    out = Sp(sp.w, sp.h + n)
    for y in range(split):
        out.px[y] = list(sp.px[y])
    for i in range(n):
        row = [None] * sp.w
        if fill:
            for x in range(x0, x1 + 1):
                row[x] = PAL["s"]
        out.px[split + i] = row
    for y in range(split, sp.h):
        out.px[y + n] = list(sp.px[y])
    return out


def finalize(who, sp, body=False):
    if who == "nikita":
        return with_neck(sp, 22, 14, 19, 2, body)
    sh = Sp()
    for y in range(H):
        src = y if y >= 39 else (y - 3 if y >= 3 else None)
        if src is not None:
            sh.px[y] = list(sp.px[src])
    return with_neck(sh, 25, 15, 18, 1, body)


def to_image(sp, outline=True):
    img = Image.new("RGBA", (sp.w, sp.h), (0, 0, 0, 0))
    for y in range(sp.h):
        for x in range(sp.w):
            if sp.px[y][x]:
                img.putpixel((x, y), rgb(sp.px[y][x]) + (255,))
    if outline:
        add = []
        for y in range(sp.h):
            for x in range(sp.w):
                if sp.px[y][x]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    n = sp.get(x + dx, y + dy)
                    if n:
                        r, g, b = rgb(n)
                        add.append((x, y, (min(255, int(r * .42) + 18), int(g * .42) + 6, int(b * .42), 255)))
                        break
        for x, y, c in add:
            img.putpixel((x, y), c)
    return img


def save(img, name, thumb=False):
    img.save(os.path.join(OUT, name + ".png"))
    if thumb:
        bb = img.getbbox()
        if bb:
            img.crop(bb).save(os.path.join(THUMBS, name + ".png"))


# =================================== НИКИТА ===================================
def n_body(sp):
    sp.rect(9, 22, 24, 31, "S")                    # туловище
    sp.rect(7, 23, 8, 33, "S"); sp.rect(25, 23, 26, 33, "S")  # руки
    sp.pts("s", (8, 29), (25, 29), (7, 32), (26, 32))
    sp.rect(10, 32, 15, 41, "S"); sp.rect(18, 32, 23, 41, "S")  # ноги
    sp.rect(14, 20, 19, 22, "s"); sp.rect(15, 23, 18, 23, "S")  # шея


def n_head(sp, expr):
    blink = expr == "blink"
    cx = 16.5
    sp.ellipse(cx, 10.0, 12.2, 10.4, "H")
    for x, bottom in [(4, 17), (5, 19), (6, 19), (7, 19), (26, 19), (27, 19), (28, 19), (29, 17)]:
        sp.rect(x, 12, x, bottom, "H")
    sp.ellipse(cx, 13.5, 8.4, 8.0, "S", cond=lambda x, y: y >= 6)
    bangs = {8: 15, 9: 13, 10: 11, 11: 12, 12: 13, 13: 11, 14: 10, 15: 12, 16: 13,
             17: 11, 18: 10, 19: 12, 20: 13, 21: 11, 22: 12, 23: 14, 24: 15, 25: 16}
    for x, b in bangs.items():
        sp.rect(x, 3, x, b, "H")
        if sp.get(x, b + 1) == PAL["S"]:
            sp.set(x, b + 1, "s")
    sp.rect(7, 10, 8, 19, "H"); sp.rect(25, 10, 26, 19, "H")
    sp.pts("H", (9, 16), (9, 17), (24, 17), (24, 18))
    sp.pts("H", (3, 16), (3, 17), (2, 18), (30, 16), (30, 17), (31, 18), (4, 19), (29, 19), (5, 20), (28, 20))
    sp.pts("h", (2, 18), (31, 18), (5, 20), (28, 20))
    sp.rect(5, 12, 5, 18, "h"); sp.rect(28, 12, 28, 18, "h")
    sp.rect(7, 16, 7, 19, "h"); sp.rect(26, 16, 26, 19, "h")
    for x, y0, y1 in ((10, 8, 11), (13, 8, 11), (17, 8, 11), (21, 8, 11), (24, 9, 13)):
        sp.rect(x, y0, x, y1, "h")
    sp.pts("L", (9, 4), (10, 3), (11, 3), (12, 2), (13, 2), (14, 2),
           (19, 2), (20, 2), (21, 3), (22, 3), (23, 4), (6, 9), (27, 9), (6, 10), (27, 10))
    ey = 15
    for ex in (12, 20):
        if expr == "happy":
            sp.pts("e", (ex - 1, ey + 1), (ex, ey), (ex + 1, ey), (ex + 2, ey + 1))
        elif blink:
            sp.pts("e", (ex, ey + 1), (ex + 1, ey + 1))
        else:
            sp.pts("h", (ex, ey - 1), (ex + 1, ey - 1))
            sp.pts("e", (ex, ey), (ex + 1, ey), (ex, ey + 1), (ex + 1, ey + 1))
            sp.set(ex + 1, ey, "w")
    sp.pts("p", (10, 18), (11, 18), (22, 18), (23, 18))
    sp.set(16, 17, "s")
    if expr == "happy":
        sp.pts("m", (15, 19), (16, 20), (17, 20), (18, 19))
    else:
        sp.pts("m", (16, 19), (17, 19))


def n_neck_hole(sp):
    for x, y in [(x, 22) for x in range(14, 20)] + [(x, 23) for x in range(15, 19)]:
        sp.set(x, y, None)


def n_tee(base, pattern=None, long=False):
    def draw(sp):
        dark, light = shade(base, .72), shade(base, 1.25)
        sp.rect(9, 22, 24, 32, base); sp.rect(6, 23, 27, 28, base); sp.rect(7, 22, 26, 22, base)
        if long:
            sp.rect(6, 23, 9, 32, base); sp.rect(24, 23, 27, 32, base)
            sp.rect(6, 32, 9, 32, dark); sp.rect(24, 32, 27, 32, dark)
            sp.rect(9, 24, 9, 31, dark); sp.rect(24, 24, 24, 31, dark)
        else:
            sp.rect(6, 28, 9, 28, dark); sp.rect(24, 28, 27, 28, dark)
        sp.rect(10, 23, 10, 31, dark); sp.rect(23, 23, 23, 31, dark)
        sp.pts(light, (12, 24), (13, 24), (20, 24), (21, 24))
        sp.rect(9, 31, 24, 32, dark)
        if pattern == "stripes":
            for y in range(24, 32, 2):
                sp.rect(9, y, 24, y, "#f2f2ee"); sp.rect(6, y, 9, y, "#f2f2ee") if y <= 27 or long else None
                sp.rect(24, y, 27, y, "#f2f2ee") if y <= 27 or long else None
        if pattern == "megadeth":
            for i, x in enumerate(range(11, 23)):
                sp.set(x, 26, ["#c9d2dc", "#f0c75e", "#7fa6d6"][i % 3])
                sp.set(x, 27, ["#7fa6d6", "#c9d2dc", "#f0c75e"][i % 3] if i % 2 else None)
        if pattern == "cross":  # футболка с белым крестом-принтом
            sp.pts("#d9d9d4", (16, 25), (17, 25), (15, 26), (16, 26), (17, 26), (18, 26), (16, 27), (17, 27))
        if pattern == "snow":
            sp.rect(9, 26, 24, 27, "#f6f1e7")
            for x in range(10, 24, 3):
                sp.set(x, 26, "#2f7a4a")
            if long:
                sp.rect(6, 29, 9, 29, "#f6f1e7"); sp.rect(24, 29, 27, 29, "#f6f1e7")
        if pattern == "dots":
            for y in range(24, 32, 2):
                for x in range(10 + (y // 2) % 2, 24, 3):
                    sp.set(x, y, "#ffffff")
        n_neck_hole(sp)
    return draw


def n_jacket(outer, inner):
    def draw(sp):
        n_tee(outer, long=True)(sp)
        sp.rect(14, 22, 19, 31, inner)                         # внутренняя рубашка
        sp.pts(shade(outer, .7), (13, 22), (13, 23), (20, 22), (20, 23), (14, 24), (19, 24))  # воротник
        sp.pts("#d9d9d4", (12, 26), (12, 29), (21, 26), (21, 29))  # металлические застёжки
        n_neck_hole(sp)
    return draw


def n_hoodie_fur(sp):
    n_tee("#25232a", long=True)(sp)
    sp.rect(16, 24, 17, 32, "#b8b8bc")                          # молния
    for x, y in [(11, 21), (12, 21), (13, 21), (20, 21), (21, 21), (22, 21), (10, 22), (11, 22), (12, 22), (13, 22),
                 (20, 22), (21, 22), (22, 22), (23, 22), (9, 23), (24, 23), (10, 23), (23, 23)]:
        sp.set(x, y, "#3a3530")                                 # мех на капюшоне
    sp.pts("#d9d9d4", (12, 28), (13, 29), (20, 28), (21, 29))   # принт
    n_neck_hole(sp)


def n_shirt_black(sp):
    n_tee("#1f1d24")(sp)
    sp.pts("#3a3742", (13, 22), (14, 23), (15, 24), (20, 22), (19, 23), (18, 24))  # воротник
    sp.rect(16, 24, 17, 26, None)
    sp.set(16, 24, "S"); sp.set(17, 24, "S"); sp.set(16, 25, "S"); sp.set(17, 25, "S")
    for y in (27, 29, 31):
        sp.set(16, y, "#3a3742")


def n_pants(base, rips=False, string=None, dots=None):
    def draw(sp):
        dark, light = shade(base, .8), shade(base, 1.3)
        sp.rect(10, 32, 23, 41, base)
        sp.rect(9, 36, 15, 41, base); sp.rect(18, 36, 24, 41, base)
        sp.rect(16, 36, 17, 38, dark)
        for x in (16, 17):
            for y in (39, 40, 41):
                sp.set(x, y, None)
        sp.rect(10, 32, 23, 32, dark)
        sp.pts(dark, (14, 38), (19, 37), (10, 40), (23, 40))
        if rips:
            sp.pts(light, (11, 34), (12, 35), (20, 34), (21, 35), (11, 38), (21, 38))
        if string:
            sp.pts(string, (15, 33), (15, 34), (18, 33), (18, 34))
        if dots:
            for y in range(33, 42, 2):
                for x in range(10 + (y // 2) % 2, 24, 3):
                    if sp.get(x, y):
                        sp.set(x, y, dots)
    return draw


def n_shoes(base, sole=None):
    def draw(sp):
        sp.rect(9, 42, 15, 44, base); sp.rect(18, 42, 24, 44, base)
        sp.rect(9, 44, 15, 44, sole or shade(base, .75)); sp.rect(18, 44, 24, 44, sole or shade(base, .75))
        sp.pts(shade(base, .75), (9, 42), (24, 42))
    return draw


def n_slippers(sp):
    sp.rect(9, 43, 15, 44, "#f3b6c6"); sp.rect(18, 43, 24, 44, "#f3b6c6")
    sp.pts("#ffffff", (10, 43), (12, 43), (14, 43), (19, 43), (21, 43), (23, 43))
    sp.rect(10, 42, 14, 42, "S"); sp.rect(19, 42, 23, 42, "S")


def n_chain(sp):
    sp.pts("Y", (13, 22), (14, 23), (15, 24), (18, 24), (19, 23), (20, 22))
    sp.pts("Y", (16, 25), (17, 25))
    sp.pts("Y", (16, 26), (15, 27), (16, 27), (17, 27), (16, 28), (16, 29))
    sp.pts("y", (17, 26), (17, 28))


def n_cap(sp):
    sp.ellipse(16.5, 5.5, 11.0, 5.2, "#1b1b20", cond=lambda x, y: y <= 7)
    sp.rect(6, 7, 27, 8, "#2a2a30")                              # козырёк
    sp.rect(7, 8, 26, 8, "#121216")
    sp.pts("#ffffff", (16, 3), (17, 3), (15, 4), (18, 4), (15, 5), (18, 5), (16, 6), (17, 6))  # белый значок (симметричный, не зеркалится)


NIKITA = {
    "top": [
        ("tee_black", "Чёрная футболка", n_tee("#34303b")),
        ("tee_cross", "Футболка с крестом", n_tee("#2b2930", "cross")),
        ("tee_megadeth", "Megadeth", n_tee("#4a4d52", "megadeth")),
        ("tee_stripes", "Тельняшка", n_tee("#1d1d22", "stripes")),
        ("long_red", "Красный лонгслив", n_tee("#b8283a", long=True)),
        ("jacket_red", "Красная куртка", n_jacket("#c0303a", "#1f1d24")),
        ("hoodie_fur", "Зипка с мехом", n_hoodie_fur),
        ("shirt_black", "Чёрная рубашка", n_shirt_black),
        ("sweater_ny", "Новогодний свитер", n_tee("#b8283a", "snow", long=True)),
        ("pajama_top", "Пижама", n_tee("#8fb7e6", "dots", long=True)),
    ],
    "bottom": [
        ("jeans_light", "Рваные джинсы", n_pants("#9cbad6", rips=True)),
        ("jeans_blue", "Широкие джинсы", n_pants("#5f7fae", string="#e8e8e8")),
        ("pants_black", "Чёрные брюки", n_pants("#26232b")),
        ("sweat_gray", "Серые треники", n_pants("#8d8f96", string="#ffffff")),
        ("pajama_pants", "Пижамные штаны", n_pants("#8fb7e6", dots="#ffffff")),
    ],
    "shoes": [
        ("boots_tan", "Тимбы", n_shoes("#d19a58")),
        ("sneakers_gray", "Серые кроссы", n_shoes("#6c6e74", "#f2f2ee")),
        ("sneakers_black", "Чёрные кроссы", n_shoes("#26242a", "#f2f2ee")),
        ("slippers", "Тапочки", n_slippers),
    ],
    "acc": [
        ("chain", "Цепочка с крестиком", n_chain),
        ("cap", "Кепка Sox", n_cap),
    ],
}
NIKITA_DEFAULT = {"top": "tee_black", "bottom": "jeans_light", "shoes": "boots_tan", "acc": ["chain"]}


# =================================== МИЛЕНА ===================================
def m_body(sp):
    sp.rect(11, 24, 22, 33, "S")
    sp.rect(8, 24, 10, 32, "S"); sp.rect(23, 24, 25, 32, "S")       # плечи и руки
    sp.rect(8, 33, 9, 34, "S"); sp.rect(24, 33, 25, 34, "S")         # кисти
    sp.pts("s", (10, 26), (23, 26))
    sp.rect(11, 34, 15, 42, "S"); sp.rect(18, 34, 22, 42, "S")       # ноги
    sp.rect(15, 22, 18, 23, "s")                                     # шея


def m_head(sp, expr):
    blink = expr == "blink"
    cx = 16.5
    sp.ellipse(cx, 11.0, 11.4, 10.2, "D")
    sp.rect(5, 11, 9, 22, "D"); sp.rect(24, 11, 28, 22, "D")
    sp.pts(None, (5, 22), (28, 22))
    sp.pts("D", (10, 22), (23, 22))
    sp.ellipse(cx, 14.0, 8.0, 7.8, "S", cond=lambda x, y: y >= 8)
    sp.rect(9, 4, 24, 8, "D")
    sp.pts("D", (9, 9), (10, 9), (23, 9), (24, 9), (9, 10), (24, 10))
    sp.pts("S", (16, 8), (17, 8), (15, 9), (16, 9), (17, 9), (18, 9))
    sp.pts("d", (16, 3), (16, 4), (17, 4), (16, 5), (17, 6))
    sp.rect(9, 10, 9, 21, "D"); sp.rect(24, 10, 24, 21, "D")
    sp.pts("E", (11, 4), (12, 3), (13, 3), (14, 3), (19, 3), (20, 3), (21, 3), (22, 4),
           (7, 8), (6, 10), (26, 8), (27, 10), (10, 5), (23, 5))
    for x in (7, 26):
        sp.rect(x, 13, x, 21, "d")
    sp.rect(10, 11, 10, 21, "d"); sp.rect(23, 11, 23, 21, "d")
    sp.pts("d", (14, 5), (13, 6), (12, 7), (19, 5), (20, 6), (21, 7))
    if expr == "angry":
        sp.pts("d", (10, 10), (11, 11), (12, 11), (13, 12), (20, 12), (21, 11), (22, 11), (23, 10))
    else:
        sp.pts("d", (11, 12), (12, 11), (13, 11), (20, 11), (21, 11), (22, 12))
    ey = 14
    for ex, wing in ((12, 11), (20, 22)):
        if expr == "happy":
            sp.pts("e", (ex - 1, ey + 2), (ex, ey + 1), (ex + 1, ey + 1), (ex + 2, ey + 2), (wing, ey))
        elif blink:
            sp.pts("e", (ex, ey + 1), (ex + 1, ey + 1), (wing, ey))
        else:
            sp.pts("e", (ex, ey), (ex + 1, ey), (ex, ey + 1), (ex + 1, ey + 1), (ex, ey + 2), (ex + 1, ey + 2))
            sp.set(ex + 1, ey, "w")
            sp.set(wing, ey - 1, "e")
    sp.pts("p", (10, 18), (11, 18), (22, 18), (23, 18))
    sp.set(16, 17, "s")
    if expr == "angry":
        sp.pts("m", (15, 20), (16, 19), (17, 19), (18, 20))
        sp.pts("m", (10, 18), (11, 18), (22, 18), (23, 18))
    elif expr == "happy":
        sp.pts("m", (15, 19), (16, 19), (17, 19), (18, 19), (16, 20), (17, 20))
    else:
        sp.pts("m", (15, 19), (16, 20), (17, 20), (18, 19))
    sp.pts("Y", (8, 20), (8, 21), (25, 20), (25, 21))
    sp.pts("y", (8, 22), (25, 22))


def m_neck_hole(sp, deep=True):
    sp.rect(14, 24, 19, 25, None); sp.rect(15, 26, 18, 26 if deep else 25, None)


def m_cardigan(sp):
    C, c = "#f6eddc", "#ddcdb0"
    sp.rect(11, 24, 22, 32, C); sp.rect(10, 31, 23, 34, C)
    for x in range(10, 24):
        if x % 2 == 0:
            sp.set(x, 34, c)
    sp.rect(11, 31, 22, 31, c)
    for y in range(26, 31):
        for x in range(12, 22):
            if (x + y) % 4 == 0:
                sp.set(x, y, c)
    sp.rect(8, 24, 10, 29, C); sp.rect(23, 24, 25, 29, C)
    sp.rect(7, 30, 10, 32, C); sp.rect(23, 30, 26, 32, C)
    sp.rect(10, 25, 10, 30, c); sp.rect(23, 25, 23, 30, c)
    sp.pts(c, (7, 32), (9, 32), (24, 32), (26, 32), (8, 27), (25, 27))
    for y in (27, 29, 31):
        sp.pts(c, (16, y), (17, y))
    m_neck_hole(sp)
    sp.pts(c, (13, 24), (20, 24), (14, 26), (19, 26))


def m_long(base, pattern=None, collar=None, logo=None, hem=33):
    def draw(sp):
        dark, light = shade(base, .8), shade(base, 1.2)
        sp.rect(11, 24, 22, hem, base)
        sp.rect(8, 24, 10, 32, base); sp.rect(23, 24, 25, 32, base)
        sp.rect(10, 25, 10, 31, dark); sp.rect(23, 25, 23, 31, dark)
        sp.rect(8, 32, 10, 32, dark); sp.rect(23, 32, 25, 32, dark)
        sp.rect(11, hem, 22, hem, dark)
        if pattern == "vstripes":
            for x in range(9, 25, 2):
                for y in range(24, hem):
                    if sp.get(x, y) == base:
                        sp.set(x, y, "#a9c4e6")
        if pattern == "snow":
            sp.rect(11, 28, 22, 29, "#f6f1e7")
            for x in range(12, 22, 3):
                sp.set(x, 28, "#2f7a4a")
        if pattern == "hearts":
            for (x, y) in [(13, 27), (19, 27), (16, 30), (12, 31), (20, 31), (9, 28), (24, 28)]:
                sp.set(x, y, "#e8486b")
        if pattern == "zip":
            sp.rect(16, 26, 17, hem, "#b8b8bc")
            sp.pts("#b8b8bc", (12, 29), (13, 29), (20, 29), (21, 29))
        m_neck_hole(sp, deep=False)
        if collar:
            sp.pts(collar, (13, 24), (14, 24), (19, 24), (20, 24), (14, 25), (19, 25))
        if logo:
            sp.set(20, 27, logo)
    return draw


def m_halter_dots(sp):
    base = "#1d1b22"
    sp.rect(12, 25, 21, 33, base)
    sp.rect(14, 23, 15, 24, base); sp.rect(18, 23, 19, 24, base)     # завязки на шее
    sp.rect(15, 25, 18, 26, base)
    for y in range(26, 34, 2):
        for x in range(12 + (y // 2) % 2, 22, 3):
            sp.set(x, y, "#ffffff")
    sp.rect(12, 33, 21, 33, "#2c2a33")


def m_fur_coat(sp):
    F, f, ff = "#efe4cf", "#d8c8aa", "#fbf5ea"
    sp.rect(9, 24, 24, 36, F)
    sp.rect(6, 25, 10, 34, F); sp.rect(23, 25, 27, 34, F)
    sp.rect(12, 23, 21, 23, F)
    sp.rect(16, 25, 17, 36, f)
    for (x, y) in [(8, 27), (11, 29), (13, 26), (20, 26), (22, 29), (25, 27), (7, 31), (26, 31), (12, 33), (21, 33),
                   (14, 31), (19, 31), (10, 35), (23, 35)]:
        sp.set(x, y, f)
    for (x, y) in [(9, 26), (12, 25), (21, 25), (24, 26), (10, 31), (23, 31), (15, 34), (18, 34)]:
        sp.set(x, y, ff)
    sp.rect(14, 23, 19, 25, None); sp.rect(15, 26, 18, 26, None)


def m_flare(base):
    def draw(sp):
        dark, light = shade(base, .75), shade(base, 1.35)
        sp.rect(11, 34, 22, 42, base)
        sp.rect(10, 40, 15, 42, base); sp.rect(18, 40, 23, 42, base)
        for x in (16, 17):
            for y in range(37, 43):
                sp.set(x, y, None)
        sp.pts(dark, (15, 36), (18, 36), (15, 37), (18, 37), (12, 41), (21, 41))
        sp.pts(light, (12, 35), (21, 35))
    return draw


def m_straight(base, rips=False):
    def draw(sp):
        dark, light = shade(base, .75), shade(base, 1.35)
        sp.rect(11, 34, 22, 42, base)
        for x in (16, 17):
            for y in range(37, 43):
                sp.set(x, y, None)
        sp.pts(dark, (15, 36), (18, 36), (15, 37), (18, 37))
        sp.pts(light, (12, 35), (21, 35))
        if rips:
            sp.pts(light, (12, 39), (13, 40), (20, 39), (21, 40))
    return draw


def m_skirt(base):
    def draw(sp):
        sp.rect(11, 34, 22, 35, base)
        sp.rect(10, 36, 23, 36, base)
        sp.rect(10, 37, 23, 37, shade(base, .75))
        for x in range(11, 23, 3):
            sp.set(x, 36, shade(base, 1.3))
    return draw


def m_pajama_pants(sp):
    m_straight("#f3b6c6")(sp)
    for y in range(35, 43, 2):
        for x in range(11 + (y // 2) % 2, 23, 3):
            if sp.get(x, y):
                sp.set(x, y, "#ffffff")


def m_boots(base):
    def draw(sp):
        sp.rect(10, 43, 15, 44, base); sp.rect(18, 43, 23, 44, base)
        sp.pts(shade(base, 1.6), (11, 43), (19, 43))
    return draw


def m_sneakers(sp):
    sp.rect(10, 43, 15, 44, "#f4f4f0"); sp.rect(18, 43, 23, 44, "#f4f4f0")
    sp.rect(10, 44, 15, 44, "#cfcfc8"); sp.rect(18, 44, 23, 44, "#cfcfc8")
    sp.pts("#e8486b", (12, 43), (20, 43))


def m_slippers(sp):
    sp.rect(10, 43, 15, 44, "#f3b6c6"); sp.rect(18, 43, 23, 44, "#f3b6c6")
    sp.pts("#ffffff", (11, 43), (13, 43), (19, 43), (21, 43))


def m_necklace(sp):
    sp.pts("Y", (15, 24), (18, 24), (16, 25), (17, 25))
    sp.pts("Y", (16, 26), (17, 26), (16, 27))
    sp.pts("y", (17, 27))


def m_bag(sp):
    # (у Милены ряды 36–38 «вырезаются» ради роста — поэтому сумка выше)
    sp.pts("#d9d9d4", (7, 31), (6, 31))                     # цепочка к руке
    sp.rect(2, 32, 7, 35, "#1b1b20")
    for (x, y) in [(3, 33), (5, 33), (7, 33), (4, 34), (6, 34)]:
        sp.set(x, y, "#3a3a42")
    sp.set(4, 32, "#f0c75e")


def m_glasses(sp):
    for x0 in (11, 19):
        sp.rect(x0, 13, x0 + 3, 16, "#1b1b20")
        sp.rect(x0 + 1, 14, x0 + 2, 15, "#3d3550")
    sp.rect(15, 14, 18, 14, "#1b1b20")


MILENA = {
    "top": [
        ("cardigan", "Ажурный кардиган", m_cardigan),
        ("fur_coat", "Пушистая шубка", m_fur_coat),
        ("shirt_stripe", "Рубашка в полоску", m_long("#f4f6fa", "vstripes", logo="#1d2f6b")),
        ("halter_dots", "Топ в горошек", m_halter_dots),
        ("hoodie_zip", "Чёрная зипка", m_long("#26232b", "zip")),
        ("white_tee", "Белая кофточка", m_long("#f7f2ea", collar="#e3d9c8")),
        ("sweater_ny", "Новогодний свитер", m_long("#b8283a", "snow")),
        ("pajama_top", "Пижама", m_long("#f3b6c6", "hearts")),
    ],
    "bottom": [
        ("flare_black", "Чёрный клёш", m_flare("#34303b")),
        ("jeans_black", "Чёрные джинсы", m_straight("#2b2830")),
        ("jeans_blue", "Голубые джинсы", m_straight("#7898bb", rips=True)),
        ("skirt_black", "Чёрная юбка", m_skirt("#26232b")),
        ("pajama_pants", "Пижамные штаны", m_pajama_pants),
    ],
    "shoes": [
        ("boots_black", "Чёрные ботинки", m_boots("#24212a")),
        ("sneakers_white", "Белые кроссы", m_sneakers),
        ("slippers", "Тапочки", m_slippers),
    ],
    "acc": [
        ("necklace", "Цепочка с клевером", m_necklace),
        ("bag", "Сумочка", m_bag),
        ("glasses", "Очки", m_glasses),
    ],
}
MILENA_DEFAULT = {"top": "cardigan", "bottom": "flare_black", "shoes": "boots_black", "acc": ["necklace"]}


def n_back_head(sp, cap=False):
    """Никита со спины (сидит за компом): видны только волосы, шея и плечи."""
    sp.rect(14, 19, 19, 22, "s")                            # шея
    sp.ellipse(16.5, 10.0, 12.2, 10.4, "H")
    for x, bottom in [(4, 17), (5, 19), (6, 20), (7, 20), (26, 20), (27, 20), (28, 19), (29, 17)]:
        sp.rect(x, 12, x, bottom, "H")
    for x in range(9, 25):                                  # лохматые кончики сзади
        sp.rect(x, 12, x, 18 + (x * 7) % 3, "H")
    sp.pts("H", (3, 16), (3, 17), (2, 18), (30, 16), (30, 17), (31, 18))
    for x, y0, y1 in ((8, 6, 16), (12, 4, 18), (16, 3, 19), (20, 4, 18), (24, 6, 17), (6, 11, 18), (27, 11, 18)):
        sp.rect(x, y0, x, y1, "h")                          # пряди
    sp.pts("L", (11, 3), (12, 2), (13, 2), (19, 2), (20, 2), (21, 3), (15, 4), (16, 4), (17, 4))
    if cap:
        sp.ellipse(16.5, 5.5, 11.0, 5.2, "#1b1b20", cond=lambda x, y: y <= 7)
        sp.rect(13, 6, 20, 7, "#2a2a30")                    # застёжка сзади


def m_back_head(sp):
    """Милена со спины: гладкое каре, шея."""
    sp.rect(15, 19, 18, 22, "s")
    sp.ellipse(16.5, 11.0, 11.4, 10.2, "D")
    sp.rect(5, 11, 28, 21, "D")
    sp.pts(None, (5, 21), (28, 21))
    for x in (8, 11, 14, 19, 22, 25):
        sp.rect(x, 6, x, 20, "d")                           # прямые пряди
    sp.rect(16, 2, 17, 9, "d")                              # пробор/затылок
    sp.pts("E", (11, 3), (12, 3), (13, 3), (20, 3), (21, 3), (22, 3), (7, 8), (26, 8), (10, 4), (23, 4))
    sp.pts("Y", (5, 18), (5, 19), (28, 18), (28, 19))       # серёжки чуть видны


def build():
    data = {}
    for who, items, body, head, exprs, default in (
        ("nikita", NIKITA, n_body, n_head, ("open", "blink", "happy"), NIKITA_DEFAULT),
        ("milena", MILENA, m_body, m_head, ("open", "blink", "happy", "angry"), MILENA_DEFAULT),
    ):
        sp = Sp(); body(sp); save(to_image(finalize(who, sp, body=True)), f"{who}_body")
        for e in exprs:
            sp = Sp(); head(sp, e); save(to_image(finalize(who, sp)), f"{who}_head_{e}")
        if who == "milena":
            sp = Sp(34, 26); m_back_head(sp); save(to_image(sp), "milena_back")
        if who == "nikita":
            for cap in (False, True):
                sp = Sp(34, 26); n_back_head(sp, cap)
                save(to_image(sp), "nikita_back" + ("_cap" if cap else ""))
        data[who] = {"default": default, "slots": {}}
        for slot, lst in items.items():
            data[who]["slots"][slot] = []
            for iid, name, fn in lst:
                sp = Sp(); fn(sp)
                save(to_image(finalize(who, sp)), f"{who}_{slot}_{iid}", thumb=True)
                data[who]["slots"][slot].append({"id": iid, "name": name})
    with open(os.path.join(OUT, "wardrobe.json"), "w") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    return data


def compose(who, outfit, expr="open"):
    order = [f"{who}_body", f"{who}_bottom_{outfit['bottom']}", f"{who}_shoes_{outfit['shoes']}",
             f"{who}_top_{outfit['top']}", f"{who}_head_{expr}"] + [f"{who}_acc_{a}" for a in outfit["acc"]]
    base = None
    for n in order:
        im = Image.open(os.path.join(OUT, n + ".png"))
        base = im if base is None else (base.alpha_composite(im) or base)
    return base


if __name__ == "__main__":
    d = build()
    # лист для проверки: все верха и низы
    sheet = Image.new("RGBA", (40 * 11, 52 * 4), (239, 227, 208, 255))
    for row, who in enumerate(("nikita", "milena")):
        dflt = d[who]["default"]
        for i, it in enumerate(d[who]["slots"]["top"]):
            o = dict(dflt, top=it["id"])
            sheet.alpha_composite(compose(who, o), (i * 40 + 2, row * 104 + 2))
        for i, it in enumerate(d[who]["slots"]["bottom"]):
            sh = d[who]["slots"]["shoes"][i % len(d[who]["slots"]["shoes"])]["id"]
            acc = [a["id"] for a in d[who]["slots"]["acc"]] if i == 1 else []
            o = dict(dflt, bottom=it["id"], shoes=sh, acc=acc)
            sheet.alpha_composite(compose(who, o, "happy"), (i * 40 + 2, row * 104 + 54))
    sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(os.path.join(HERE, "out", "wardrobe_check.png"))
    print("ok")
