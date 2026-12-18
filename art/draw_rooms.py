"""Рисует комнаты (160x220), слой одеяла и иконки -> docs/assets/
Запуск: python3 art/draw_rooms.py
"""
from PIL import Image, ImageDraw
import os, random

HERE = os.path.dirname(__file__)
DST = os.path.join(HERE, "..", "docs", "assets")
os.makedirs(DST, exist_ok=True)
W, H = 160, 220
FLOOR_Y = 150


def hx(h, a=255):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


class Canvas:
    def __init__(self, w=W, h=H):
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def r(self, x0, y0, x1, y1, c):  # прямоугольник включительно
        self.d.rectangle([x0, y0, x1, y1], fill=hx(c) if isinstance(c, str) else c)

    def p(self, x, y, c):
        if 0 <= x < self.im.width and 0 <= y < self.im.height:
            self.im.putpixel((x, y), hx(c))

    def hline(self, x0, x1, y, c):
        self.r(x0, y, x1, y, c)

    def vline(self, x, y0, y1, c):
        self.r(x, y0, x, y1, c)

    def ell(self, x0, y0, x1, y1, c):
        self.d.ellipse([x0, y0, x1, y1], fill=hx(c))

    def clear(self, x0, y0, x1, y1):
        self.d.rectangle([x0, y0, x1, y1], fill=(0, 0, 0, 0))


def wall_and_floor(c):
    c.r(0, 0, W - 1, FLOOR_Y, "#ece3d3")
    c.r(0, 0, W - 1, 5, "#f4efe6")           # потолок
    c.hline(0, W - 1, 6, "#d9cfbd")
    for x in (40, 80, 120):                   # точечные светильники
        c.r(x - 2, 2, x + 2, 3, "#ffffff")
    # лёгкая тень по углам стены
    c.r(0, 7, 2, FLOOR_Y, "#e2d8c6"); c.r(W - 3, 7, W - 1, FLOOR_Y, "#e2d8c6")
    # плинтус
    c.r(0, FLOOR_Y - 3, W - 1, FLOOR_Y - 1, "#ddd3c2")
    c.hline(0, W - 1, FLOOR_Y - 3, "#cfc4b1")
    # паркет
    c.r(0, FLOOR_Y, W - 1, H - 1, "#c8925d")
    random.seed(3)
    y, row = FLOOR_Y, 0
    while y < H:
        hgt = 6 + row // 2
        c.hline(0, W - 1, y, "#a8743f")
        off = (row * 23) % 40
        for x in range(off, W, 40):
            c.vline(x, y, min(H - 1, y + hgt), "#a8743f")
        for _ in range(6):
            xx = random.randint(0, W - 8)
            c.hline(xx, xx + random.randint(3, 8), y + 2 + random.randint(0, max(0, hgt - 4)), "#d29f6a")
        y += hgt
        row += 1


def globe_lamp(c, x, y_bottom):
    c.vline(x, 7, y_bottom - 16, "#c9a14a")
    c.r(x - 1, y_bottom - 20, x + 1, y_bottom - 15, "#c9a14a")
    c.ell(x - 7, y_bottom - 14, x + 7, y_bottom, "#ffe7b4")
    c.ell(x - 4, y_bottom - 12, x + 1, y_bottom - 7, "#fff6dc")


def floor_lamp(c, x, top):
    c.vline(x, top + 6, FLOOR_Y + 8, "#2c2a2e")
    c.r(x - 4, FLOOR_Y + 8, x + 4, FLOOR_Y + 9, "#2c2a2e")
    c.r(x - 1, top, x + 9, top + 1, "#2c2a2e")
    c.ell(x + 2, top - 2, x + 18, top + 10, "#c9a14a")
    c.r(x + 2, top + 5, x + 18, top + 10, "#ece3d3")
    c.r(x + 3, top + 4, x + 17, top + 5, "#a8822f")
    c.r(x + 5, top - 1, x + 9, top, "#e6c773")
    c.r(x + 6, top + 6, x + 14, top + 7, "#fff1c4")


def living():
    c = Canvas()
    wall_and_floor(c)
    # --- кухня справа ---
    kx0, kx1 = 92, 157
    c.r(kx0, 22, kx1, 74, "#efe7d2")                   # верхние шкафы
    for x in (108, 124, 141):
        c.vline(x, 22, 74, "#d6ccb2")
    c.hline(kx0, kx1, 74, "#d6ccb2")
    c.r(kx0, 75, kx1, 76, "#fff8d8")                   # подсветка
    c.r(kx0, 77, kx1, 96, "#e9e6df")                   # фартук-мрамор
    for (x, y, l) in ((96, 82, 8), (115, 89, 10), (133, 80, 7), (147, 91, 6)):
        c.hline(x, x + l, y, "#d3cfc6")
    c.r(kx0 - 1, 97, kx1, 99, "#f6f4ef")               # столешница
    c.hline(kx0 - 1, kx1, 100, "#cfcac0")
    c.r(kx0, 101, kx1, FLOOR_Y - 4, "#5e6b47")         # оливковые нижние шкафы
    for x in (108, 124):
        c.vline(x, 101, FLOOR_Y - 4, "#4b5738")
    c.r(127, 104, 153, 140, "#27262a")                 # духовка
    c.r(129, 108, 151, 138, "#3a393f")
    c.hline(130, 150, 106, "#8a8a90")
    c.r(98, 95, 112, 97, "#2a2a2e")                    # чёрная мойка
    c.vline(105, 86, 95, "#2a2a2e"); c.r(105, 86, 109, 87, "#2a2a2e")
    c.r(132, 96, 150, 97, "#1e1e22")                   # варочная
    c.r(118, 84, 122, 96, "#ffffff"); c.vline(120, 82, 96, "#c9a37a")  # бумажные полотенца
    c.r(95, 89, 97, 96, "#ffffff")                     # мыло
    # --- стол слева ---
    c.r(4, 110, 58, 113, "#b07c4c"); c.hline(4, 58, 114, "#8d5f35")
    c.vline(6, 114, FLOOR_Y + 6, "#2c2a2e"); c.vline(56, 114, FLOOR_Y + 6, "#2c2a2e")
    c.r(12, 80, 44, 102, "#f2f2f2")                    # белый монитор
    c.r(14, 82, 42, 100, "#3b1d2a")
    c.r(16, 84, 28, 98, "#c2412d"); c.r(20, 86, 26, 94, "#f08a3c"); c.r(30, 84, 40, 90, "#4a6fb5")
    c.r(30, 92, 40, 98, "#7a3fb0"); c.p(22, 88, "#ffe066")
    c.r(26, 103, 30, 109, "#e6e6e6"); c.r(22, 109, 34, 109, "#e6e6e6")
    c.r(14, 107, 22, 109, "#ffffff")                   # клавиатура
    c.ell(40, 101, 52, 111, "#9dff3a"); c.ell(42, 103, 50, 109, "#1d1d20")  # наушники с зелёной подсветкой
    c.r(45, 99, 47, 101, "#1d1d20")
    c.ell(48, 104, 58, 112, "#1d1d20"); c.r(50, 108, 59, 110, "#1d1d20")  # кепка
    c.p(52, 106, "#ffffff"); c.p(53, 107, "#ffffff")
    c.r(5, 101, 7, 109, "#f5f5f5"); c.r(4, 100, 8, 102, "#9fd7ff")       # микрофон
    floor_lamp(c, 68, 58)
    globe_lamp(c, 82, 56)
    # чёрный игровой ПК под столом (подсветку вентиляторов рисует игра — она переливается)
    c.r(42, 121, 55, 152, "#141418")
    c.r(44, 123, 53, 150, "#1f1f2a")                   # стеклянная боковина
    for cy in (129, 140):
        c.ell(45, cy - 4, 53, cy + 4, "#2a2a36"); c.ell(47, cy - 2, 51, cy + 2, "#141418")
    c.r(43, 151, 54, 153, "#0c0c0f")                   # ножки
    c.r(53, 145, 54, 146, "#7cff6a")                   # кнопка питания
    c.im.save(os.path.join(DST, "room_living.png"))
    # игровое кресло спинкой к нам — отдельный слой, его рисуют поверх сидящего Никиты
    ch = Canvas()
    ch.r(16, 142, 38, 146, "#26262c")                  # сиденье
    ch.r(13, 131, 16, 133, "#2c2c33"); ch.r(38, 131, 41, 133, "#2c2c33")  # подлокотники
    ch.r(14, 133, 15, 141, "#1b1b20"); ch.r(39, 133, 40, 141, "#1b1b20")
    ch.ell(17, 112, 37, 124, "#1d1d22")                # верх спинки (скруглённый)
    ch.r(17, 118, 37, 142, "#1d1d22")
    ch.r(17, 118, 19, 142, "#2c2c33"); ch.r(35, 118, 37, 142, "#2c2c33")  # боковые валики
    ch.r(26, 116, 28, 140, "#26262c")                  # строчка
    ch.r(25, 147, 29, 154, "#3a3a40")                  # газлифт
    ch.r(15, 155, 39, 156, "#2a2a30")                  # крестовина
    for wx in (15, 27, 38):
        ch.r(wx - 1, 157, wx + 1, 158, "#111114")      # колёсики
    ch.im.save(os.path.join(DST, "room_chair.png"))


def bedroom():
    c = Canvas()
    wall_and_floor(c)
    # окно (стекло прозрачное — небо рисует игра)
    c.r(40, 16, 120, 108, "#4a4c52")
    c.clear(44, 20, 78, 80); c.clear(82, 20, 116, 80)
    c.clear(44, 84, 116, 104)
    c.hline(52, 70, 50, "#4a4c52")                     # ручки
    c.r(76, 46, 77, 52, "#b8b8bc"); c.r(83, 46, 84, 52, "#b8b8bc")
    c.r(36, 105, 124, 110, "#3b3d42")                  # подоконник
    c.r(88, 92, 96, 105, "#1f1f22")                    # горшок
    for (x, y) in ((86, 88), (90, 84), (94, 86), (98, 89), (92, 80), (88, 84), (96, 82)):
        c.ell(x, y, x + 5, y + 5, "#2f5a34")
    c.r(54, 100, 72, 104, "#16161a"); c.ell(55, 102, 59, 106, "#333333"); c.ell(67, 102, 71, 106, "#333333")  # машинка
    c.r(58, 98, 66, 100, "#16161a")
    c.r(104, 94, 112, 104, "#c9a14a"); c.r(105, 95, 111, 103, "#3a2b6e")  # рамка
    # радиатор
    c.r(48, 113, 112, 128, "#f3f3f1")
    for x in range(50, 112, 3):
        c.vline(x, 114, 127, "#d8d8d4")
    # шторы
    c.r(20, 9, 140, 10, "#9a9a9e")
    for x0, x1 in ((24, 44), (116, 136)):
        c.r(x0, 11, x1, FLOOR_Y - 2, "#dcdcd7")
        for x in range(x0 + 3, x1, 5):
            c.vline(x, 12, FLOOR_Y - 3, "#c4c4be")
        c.hline(x0, x1, FLOOR_Y - 2, "#c4c4be")
    floor_lamp(c, 136, 64)
    globe_lamp(c, 14, 60)
    # телевизор на левой стене — видим его сбоку, поэтому это тонкая чёрная полоска
    c.r(0, 88, 3, 91, "#3a3a40")                       # кронштейн
    c.r(4, 74, 6, 106, "#141418")                       # корпус (вид сбоку)
    c.vline(6, 75, 105, "#26262c")                      # грань
    # круглый деревянный столик слева
    c.ell(2, 134, 30, 140, "#a8733f"); c.r(2, 137, 30, 138, "#8a5c30")
    c.vline(16, 140, FLOOR_Y + 14, "#2c2a2e"); c.r(11, FLOOR_Y + 14, 21, FLOOR_Y + 15, "#2c2a2e")
    c.r(26, 128, 28, 135, "#c9ccd6"); c.r(26, 130, 28, 131, "#2851a3")   # баночка (сдвинута к краю — рядом стоит макбук)
    # кровать справа-внизу
    bx0, bx1 = 58, 158
    c.r(bx0, 120, bx1, 146, "#4c4b53")                 # изголовье
    c.hline(bx0, bx1, 120, "#605f68")
    c.r(bx0, 146, bx1, 186, "#eceae4")                 # матрас с простынёй (чтобы не было дырки)
    c.hline(bx0, bx1, 146, "#d9d6ce")
    c.r(bx0 + 2, 186, bx1 - 2, 196, "#e9e3d8")         # основание
    c.hline(bx0 + 2, bx1 - 2, 196, "#c9c1b2")
    c.im.save(os.path.join(DST, "room_bedroom.png"))
    # слой: подушки + одеяло (рисуется поверх голов во время сна, и всегда — как кровать)
    b = Canvas()
    b.r(bx0 + 6, 138, bx0 + 46, 150, "#f7f7f4"); b.r(bx0 + 52, 138, bx1 - 6, 150, "#f7f7f4")
    b.hline(bx0 + 6, bx0 + 46, 150, "#dcdcd6"); b.hline(bx0 + 52, bx1 - 6, 150, "#dcdcd6")
    b.im.save(os.path.join(DST, "bed_pillows.png"))
    bl = Canvas()
    bl.r(bx0, 156, bx1, 186, "#b9b8c2")
    random.seed(7)
    for _ in range(180):                               # пушистая фактура пледа
        x, y = random.randint(bx0, bx1), random.randint(157, 185)
        bl.p(x, y, random.choice(["#cac9d2", "#a6a5b0", "#d4d3db"]))
    bl.hline(bx0, bx1, 156, "#d4d3db")
    bl.r(bx0, 157, bx0 + 1, 186, "#a6a5b0")
    # полосатая кофта на углу
    for i, y in enumerate(range(158, 182)):
        bl.r(bx0 + 4, y, bx0 + 14, y, "#1d1d22" if (i // 2) % 2 == 0 else "#f2f2ee")
    bl.im.save(os.path.join(DST, "bed_blanket.png"))


def icon():
    from PIL import Image as I
    n = I.open(os.path.join(HERE, "out", "nikita_happy.png")).crop((0, 0, 34, 30))
    m = I.open(os.path.join(HERE, "out", "milena_happy.png")).crop((0, 3, 34, 33))
    base = I.new("RGBA", (64, 64), hx("#f9c9d4"))
    d = ImageDraw.Draw(base)
    d.ellipse([-10, 40, 74, 90], fill=hx("#f4b0c1"))
    base.alpha_composite(m, (0, 26))
    base.alpha_composite(n, (30, 22))
    heart = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."]
    for y, row in enumerate(heart):
        for x, ch in enumerate(row):
            if ch == "X":
                base.putpixel((28 + x, 6 + y), hx("#e8486b"))
    for size in (512, 192, 180):
        base.resize((size, size), I.NEAREST).save(os.path.join(DST, f"icon-{size}.png"))


if __name__ == "__main__":
    living()
    bedroom()
    icon()
    print("ok")
