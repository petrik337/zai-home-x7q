"""Рисует пробных чиби-персонажей пиксель за пикселем.
Запуск: python3 art/draw_chars.py  -> картинки в art/out/
"""
from PIL import Image
import os

OUT = os.path.join(os.path.dirname(__file__), "out")
os.makedirs(OUT, exist_ok=True)

# ---------- Палитра (тёплая, ограниченная) ----------
PAL = {
    "S": "#f7d6bf",  # кожа
    "s": "#e8b298",  # кожа тень
    "p": "#f2a3a0",  # румянец
    "m": "#c9706e",  # губы
    "e": "#3b241a",  # глаза
    "w": "#ffffff",  # блик
    # волосы Никиты (каштановые, шегги)
    "H": "#8c5a38", "h": "#6a3f26", "L": "#b98256",
    # волосы Милены (тёмно-коричневое каре)
    "D": "#4a2c22", "d": "#2f1b16", "E": "#6e4434",
    # чёрная одежда
    "K": "#34303b", "k": "#24212a", "G": "#4c4757",
    # светлые широкие джинсы
    "J": "#9cbad6", "j": "#7898bb", "i": "#c3d6e8",
    # золото
    "Y": "#f0c75e", "y": "#b98f30",
    # кремовый ажурный кардиган
    "C": "#f6eddc", "c": "#ddcdb0",
    # бежевые ботинки
    "T": "#d19a58", "t": "#a06d36",
}
OUTLINE_DEFAULT = "#2a1c1c"


def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def darker(rgb, f=0.45):
    return tuple(int(c * f) for c in rgb)


class Sprite:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px = [[None] * w for _ in range(h)]

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[y][x] = c

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[y][x]
        return None

    def rect(self, x0, y0, x1, y1, c):  # включительно
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.set(x, y, c)

    def ellipse(self, cx, cy, rx, ry, c, cond=None):
        for y in range(self.h):
            for x in range(self.w):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    if cond is None or cond(x, y):
                        self.set(x, y, c)

    def pts(self, c, *xy):
        for x, y in xy:
            self.set(x, y, c)

    def outline(self):
        """Цветной контур снаружи силуэта (как в Stardew): темнее соседнего цвета."""
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x] is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    n = self.get(x + dx, y + dy)
                    if n is not None and n != "#":
                        add.append((x, y, n))
                        break
        for x, y, n in add:
            self.px[y][x] = "#" + n  # пометка: контур от цвета n

    def to_image(self):
        img = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        for y in range(self.h):
            for x in range(self.w):
                c = self.px[y][x]
                if c is None:
                    continue
                if c.startswith("#") and len(c) == 2:
                    base = hex2rgb(PAL[c[1]])
                    rgb = darker(base, 0.42)
                    # тёплый оттенок контура
                    rgb = (min(255, rgb[0] + 18), rgb[1] + 6, rgb[2])
                else:
                    rgb = hex2rgb(PAL[c])
                img.putpixel((x, y), rgb + (255,))
        return img


def face_common(sp, cx, eye_y, blush_y):
    # румянец
    sp.pts("p", (cx - 7, blush_y), (cx - 6, blush_y), (cx + 7, blush_y), (cx + 8, blush_y))


# ---------- НИКИТА ----------
def nikita(expr='open'):
    blink = expr == 'blink'
    W, H = 34, 46
    sp = Sprite(W, H)
    cx = 16.5  # центр
    # --- одежда/тело (рисуем снизу вверх, голова поверх) ---
    # ботинки
    sp.rect(9, 42, 15, 44, "T"); sp.rect(18, 42, 24, 44, "T")
    sp.rect(9, 44, 15, 44, "t"); sp.rect(18, 44, 24, 44, "t")
    sp.pts("t", (9, 42), (24, 42))
    # широкие светлые джинсы
    sp.rect(10, 32, 23, 41, "J")
    sp.rect(9, 36, 15, 41, "J"); sp.rect(18, 36, 24, 41, "J")
    sp.rect(16, 36, 17, 41, "j")  # шов между штанинами
    sp.pts(None, (16, 40), (17, 40), (16, 41), (17, 41))
    for x in (16, 17):
        for y in (39, 40, 41):
            sp.set(x, y, None)
    sp.rect(10, 32, 23, 32, "j")  # пояс-тень под футболкой
    sp.pts("i", (11, 34), (12, 35), (20, 34), (21, 35), (11, 38), (21, 38))  # потёртости
    sp.pts("j", (14, 38), (19, 37), (10, 40), (23, 40))
    # оверсайз чёрная футболка
    sp.rect(9, 22, 24, 32, "K")
    sp.rect(6, 23, 27, 28, "K")  # широкие рукава
    sp.rect(7, 22, 26, 22, "K")
    sp.rect(6, 28, 9, 28, "k"); sp.rect(24, 28, 27, 28, "k")  # край рукава
    sp.rect(10, 23, 10, 31, "k"); sp.rect(23, 23, 23, 31, "k")  # складки у рук
    sp.pts("G", (12, 24), (13, 24), (20, 24), (21, 24), (11, 29), (22, 29))
    sp.rect(9, 31, 24, 32, "k")  # низ футболки
    # руки
    sp.rect(7, 29, 8, 32, "S"); sp.rect(25, 29, 26, 32, "S")
    sp.pts("s", (8, 29), (25, 29), (7, 32), (26, 32))
    sp.rect(7, 33, 8, 33, "S"); sp.rect(25, 33, 26, 33, "S")
    # шея
    sp.rect(14, 20, 19, 22, "s")
    sp.rect(15, 23, 18, 23, "S")
    # цепочка с крестиком
    sp.pts("Y", (13, 22), (14, 23), (15, 24), (18, 24), (19, 23), (20, 22))
    sp.pts("Y", (16, 25), (17, 25))
    sp.pts("Y", (16, 26), (15, 27), (16, 27), (17, 27), (16, 28), (16, 29))
    sp.pts("y", (17, 26), (17, 28))

    # --- голова ---
    # объём волос сзади
    sp.ellipse(cx, 10.0, 12.2, 10.4, "H")
    # пряди сбоку, падающие ниже
    for x, bottom in [(4, 17), (5, 19), (6, 19), (7, 19), (26, 19), (27, 19), (28, 19), (29, 17)]:
        sp.rect(x, 12, x, bottom, "H")
    # лицо
    sp.ellipse(cx, 13.5, 8.4, 8.0, "S", cond=lambda x, y: y >= 6)
    # тень на лице под чёлкой
    # чёлка: нижняя граница по колонкам (шегги, лохматая)
    bangs = {8: 15, 9: 13, 10: 11, 11: 12, 12: 13, 13: 11, 14: 10, 15: 12, 16: 13,
             17: 11, 18: 10, 19: 12, 20: 13, 21: 11, 22: 12, 23: 14, 24: 15, 25: 16}
    for x, b in bangs.items():
        sp.rect(x, 3, x, b, "H")
        sp.set(x, b + 1, "s") if sp.get(x, b + 1) == "S" else None
    # боковые пряди поверх щёк
    sp.rect(7, 10, 8, 19, "H"); sp.rect(25, 10, 26, 19, "H")
    sp.pts("H", (9, 16), (9, 17), (24, 17), (24, 18))
    # тени и блики в волосах
    # лохматые кончики снизу по бокам (шегги)
    sp.pts("H", (3, 16), (3, 17), (2, 18), (30, 16), (30, 17), (31, 18), (4, 19), (29, 19), (5, 20), (28, 20))
    sp.pts("h", (2, 18), (31, 18), (5, 20), (28, 20))
    # тень по бокам и под макушкой
    sp.rect(5, 12, 5, 18, "h"); sp.rect(28, 12, 28, 18, "h")
    sp.rect(7, 16, 7, 19, "h"); sp.rect(26, 16, 26, 19, "h")
    # разделение прядей чёлки
    for x, y0, y1 in ((10, 8, 11), (13, 8, 11), (17, 8, 11), (21, 8, 11), (24, 9, 13)):
        sp.rect(x, y0, x, y1, "h")
    # блестящая дуга на макушке
    sp.pts("L", (9, 4), (10, 3), (11, 3), (12, 2), (13, 2), (14, 2),
           (19, 2), (20, 2), (21, 3), (22, 3), (23, 4), (6, 9), (27, 9), (6, 10), (27, 10))
    # глаза (спокойный «невозмутимый» взгляд — полуприкрытые)
    ey = 15
    for ex in (12, 20):
        if expr == 'happy':
            sp.pts("e", (ex - 1, ey + 1), (ex, ey), (ex + 1, ey), (ex + 2, ey + 1))
        elif blink:
            sp.pts("e", (ex, ey + 1), (ex + 1, ey + 1))
        else:
            sp.pts("h", (ex, ey - 1), (ex + 1, ey - 1))  # веко
            sp.pts("e", (ex, ey), (ex + 1, ey), (ex, ey + 1), (ex + 1, ey + 1))
            sp.set(ex + 1, ey, "w")
    # румянец, нос, рот
    sp.pts("p", (10, 18), (11, 18), (22, 18), (23, 18))
    sp.set(16, 17, "s")
    if expr == 'happy':
        sp.pts("m", (15, 19), (16, 20), (17, 20), (18, 19))
    else:
        sp.pts("m", (16, 19), (17, 19))
    return with_neck(sp, 22, 14, 19, 2)


# ---------- МИЛЕНА ----------
def milena(expr='open'):
    blink = expr == 'blink'
    W, H = 34, 46
    sp = Sprite(W, H)
    cx = 16.5
    top = 4  # она ниже: всё сдвинуто вниз на 4 px
    # ботинки
    sp.rect(10, 43, 15, 44, "k"); sp.rect(18, 43, 23, 44, "k")
    sp.pts("G", (11, 43), (19, 43))
    # чёрные клёш-джинсы
    sp.rect(11, 34, 22, 42, "K")
    sp.rect(10, 40, 15, 42, "K"); sp.rect(18, 40, 23, 42, "K")
    for x in (16, 17):
        for y in range(37, 43):
            sp.set(x, y, None)
    sp.pts("k", (15, 36), (18, 36), (15, 37), (18, 37), (12, 41), (21, 41))
    sp.pts("G", (12, 35), (21, 35))
    # кардиган: ажурный кремовый, с баской и рукавами-колокольчиками
    sp.rect(11, 24, 22, 32, "C")
    sp.rect(10, 31, 23, 34, "C")  # баска
    for x in range(10, 24):
        if x % 2 == 0:
            sp.set(x, 34, "c")
    sp.rect(11, 31, 22, 31, "c")  # линия талии
    # ажурный узор
    for y in range(26, 31):
        for x in range(12, 22):
            if (x + y) % 4 == 0:
                sp.set(x, y, "c")
    # рукава отдельно от туловища, расширяются книзу
    sp.rect(8, 24, 10, 29, "C"); sp.rect(23, 24, 25, 29, "C")
    sp.rect(7, 30, 10, 32, "C"); sp.rect(23, 30, 26, 32, "C")
    sp.rect(10, 25, 10, 30, "c"); sp.rect(23, 25, 23, 30, "c")
    sp.pts("c", (7, 32), (9, 32), (24, 32), (26, 32), (8, 27), (25, 27))
    # пуговицы по центру
    for y in (27, 29, 31):
        sp.pts("c", (16, y), (17, y))
    # вырез
    sp.rect(14, 24, 19, 25, "S"); sp.rect(15, 26, 18, 26, "S")
    sp.pts("c", (13, 24), (20, 24), (14, 26), (19, 26))
    # руки
    sp.rect(8, 33, 9, 34, "S"); sp.rect(24, 33, 25, 34, "S")
    # шея
    sp.rect(15, 22, 18, 23, "s")
    # цепочка с клевером
    sp.pts("Y", (15, 24), (18, 24), (16, 25), (17, 25))
    sp.pts("Y", (16, 26), (17, 26), (16, 27))
    sp.pts("y", (17, 27))

    # --- голова (каре с прямым пробором) ---
    sp.ellipse(cx, 11.0, 11.4, 10.2, "D")
    # прямые боковые пряди каре до подбородка
    sp.rect(5, 11, 9, 22, "D"); sp.rect(24, 11, 28, 22, "D")
    # кончики чуть внутрь
    sp.pts(None, (5, 22), (28, 22))
    sp.pts("D", (10, 22), (23, 22))
    # лицо
    sp.ellipse(cx, 14.0, 8.0, 7.8, "S", cond=lambda x, y: y >= 8)
    # волосы на лбу от пробора (лицо открыто)
    sp.rect(9, 4, 24, 8, "D")
    sp.pts("D", (9, 9), (10, 9), (23, 9), (24, 9), (9, 10), (24, 10))
    sp.pts("S", (16, 8), (17, 8), (15, 9), (16, 9), (17, 9), (18, 9))
    # пробор посередине
    sp.pts("d", (16, 3), (16, 4), (17, 4), (16, 5), (17, 6))
    # боковые пряди поверх щёк
    sp.rect(9, 10, 9, 21, "D"); sp.rect(24, 10, 24, 21, "D")
    # блики/тени
    # блестящая дуга-блик на гладких волосах
    sp.pts("E", (11, 4), (12, 3), (13, 3), (14, 3), (19, 3), (20, 3), (21, 3), (22, 4),
           (7, 8), (6, 10), (26, 8), (27, 10), (10, 5), (23, 5))
    # прямые вертикальные пряди (тени)
    for x in (7, 26):
        sp.rect(x, 13, x, 21, "d")
    sp.rect(10, 11, 10, 21, "d"); sp.rect(23, 11, 23, 21, "d")
    sp.pts("d", (14, 5), (13, 6), (12, 7), (19, 5), (20, 6), (21, 7))
    # брови — мягкая дуга
    if expr == 'angry':  # сердитые брови: внутренние концы опущены
        sp.pts("d", (10, 10), (11, 11), (12, 11), (13, 12), (20, 12), (21, 11), (22, 11), (23, 10))
    else:
        sp.pts("d", (11, 12), (12, 11), (13, 11), (20, 11), (21, 11), (22, 12))
    # глаза со стрелками
    ey = 14
    for ex, wing in ((12, 11), (20, 22)):
        if expr == 'happy':
            sp.pts("e", (ex - 1, ey + 2), (ex, ey + 1), (ex + 1, ey + 1), (ex + 2, ey + 2), (wing, ey))
        elif blink:
            sp.pts("e", (ex, ey + 1), (ex + 1, ey + 1), (wing, ey))
        else:
            sp.pts("e", (ex, ey), (ex + 1, ey), (ex, ey + 1), (ex + 1, ey + 1), (ex, ey + 2), (ex + 1, ey + 2))
            sp.set(ex + 1, ey, "w")
            sp.set(wing, ey - 1 if wing == 11 else ey - 1, "e")  # стрелка
    # румянец, нос, улыбка
    sp.pts("p", (10, 18), (11, 18), (22, 18), (23, 18))
    sp.set(16, 17, "s")
    if expr == 'angry':  # надутые губки и красные щёчки
        sp.pts("m", (15, 20), (16, 19), (17, 19), (18, 20))
        sp.pts("m", (10, 18), (11, 18), (22, 18), (23, 18))
    elif expr == 'happy':
        sp.pts("m", (15, 19), (16, 19), (17, 19), (18, 19), (16, 20), (17, 20))
    else:
        sp.pts("m", (15, 19), (16, 20), (17, 20), (18, 19))
    # золотые серьги-кольца, выглядывают из-под каре
    sp.pts("Y", (8, 20), (8, 21), (25, 20), (25, 21))
    sp.pts("y", (8, 22), (25, 22))

    # сдвиг вниз (разница в росте)
    # она ниже на ~10%: убираем 3 ряда ног и сдвигаем верх вниз
    shifted = Sprite(W, H)
    for y in range(H):
        if y >= 39:
            src_y = y
        elif y >= 3:
            src_y = y - 3
        else:
            continue
        shifted.px[y] = list(sp.px[src_y])
    return with_neck(shifted, 25, 15, 18, 1)


def with_neck(sp, split, x0, x1, n):
    """Вставляет n рядов шеи под подбородком: голова остаётся, тело сдвигается вниз."""
    out = Sprite(sp.w, sp.h + n)
    for y in range(split):
        out.px[y] = list(sp.px[y])
    for i in range(n):
        row = [None] * sp.w
        for x in range(x0, x1 + 1):
            row[x] = "s"
        out.px[split + i] = row
    for y in range(split, sp.h):
        out.px[y + n] = list(sp.px[y])
    return out


def build():
    sprites = {}
    for name, fn in (("nikita", nikita), ("milena", milena)):
        for expr in ('open', 'blink', 'happy', 'angry'):
            if expr == 'angry' and name != 'milena':
                continue
            sp = fn(expr)
            sp.outline()
            img = sp.to_image()
            key = name if expr == 'open' else f"{name}_{expr}"
            img.save(os.path.join(OUT, key + ".png"))
            sprites[key] = img
    return sprites


def preview(sprites, scale=8):
    n, m = sprites["nikita"], sprites["milena"]
    w = n.width + m.width - 6
    h = max(n.height, m.height)
    room = Image.new("RGBA", (w + 16, h + 10), hex2rgb("#efe3d0") + (255,))
    # пол
    for y in range(h - 2, h + 10):
        for x in range(room.width):
            room.putpixel((x, y), hex2rgb("#c89a6a" if (x // 6 + (y // 3)) % 2 else "#bf9060") + (255,))
    room.alpha_composite(m, (8, 3))
    room.alpha_composite(n, (8 + m.width - 6, 3))
    big = room.resize((room.width * scale, room.height * scale), Image.NEAREST)

    # палитра
    keys = list(PAL.keys())
    sw = 40
    pal = Image.new("RGBA", (big.width, sw * 2 + 20), (255, 255, 255, 255))
    per_row = big.width // sw
    for i, k in enumerate(keys):
        x, y = (i % per_row) * sw, (i // per_row) * sw + 10
        for yy in range(y, y + sw - 4):
            for xx in range(x + 2, x + sw - 2):
                pal.putpixel((xx, yy), hex2rgb(PAL[k]) + (255,))
    # реальный размер на экране телефона (x3)
    small = room.resize((room.width * 3, room.height * 3), Image.NEAREST)
    out = Image.new("RGBA", (big.width, big.height + pal.height + small.height + 20), (255, 255, 255, 255))
    out.alpha_composite(big, (0, 0))
    out.alpha_composite(pal, (0, big.height))
    out.alpha_composite(small, (10, big.height + pal.height + 10))
    out.save(os.path.join(OUT, "preview.png"))


if __name__ == "__main__":
    s = build()
    preview(s)
    print("ok")
