"""Мини-иконки 12x12 (с контуром 14x14) -> docs/assets/icons/
Запуск: python3 art/draw_icons.py
"""
from PIL import Image
import os

DST = os.path.join(os.path.dirname(__file__), "..", "docs", "assets", "icons")
os.makedirs(DST, exist_ok=True)

ICONS = {
    # --- меню ---
    "sofa": ({"A": "#d9c7a8", "a": "#c4ae8a", "L": "#b7a7e0", "k": "#3a3236"}, [
        "............",
        "............",
        "..AAAAAAAA..",
        ".AaaaaaaaaA.",
        ".AaLLaaLLaA.",
        "AAAAAAAAAAAA",
        "AaLLLLLLLLaA",
        "AaaaaaaaaaaA",
        "AAAAAAAAAAAA",
        ".k........k.",
    ]),
    "bed": ({"H": "#4c4b53", "P": "#f7f7f4", "B": "#b9b8c2", "W": "#e9e3d8"}, [
        "............",
        "H...........",
        "H...........",
        "HPPP........",
        "HPPPBBBBBBBB",
        "HBBBBBBBBBBB",
        "HBBBBBBBBBBB",
        "HWWWWWWWWWWW",
        "H..........H",
    ]),
    "fridge": ({"F": "#eef3f6", "g": "#b8c4cc", "h": "#8a96a0", "k": "#3a3236"}, [
        "..FFFFFFFF..",
        "..FFFFFFhF..",
        "..FFFFFFhF..",
        "..FFFFFFFF..",
        "..gggggggg..",
        "..FFFFFFFF..",
        "..FFFFFFhF..",
        "..FFFFFFhF..",
        "..FFFFFFhF..",
        "..FFFFFFFF..",
        "..FFFFFFFF..",
        "...k....k...",
    ]),
    "letter": ({"E": "#fff3e0", "e": "#d9c2a0", "R": "#e8486b"}, [
        "............",
        "............",
        "EEEEEEEEEEEE",
        "EeEEEEEEEEeE",
        "EEeEEEEEEeEE",
        "EEEeEEEEeEEE",
        "EEEEeRReEEEE",
        "EEEEERREEEEE",
        "EEEEEEEEEEEE",
        "EEEEEEEEEEEE",
    ]),
    "gear": ({"G": "#9aa0aa", "g": "#c3c8d0"}, [
        ".....GG.....",
        "..G.GGGG.G..",
        ".GGGGggGGGG.",
        "..GGG..GGG..",
        ".GGG....GGG.",
        "GGgG....GgGG",
        "GGgG....GgGG",
        ".GGG....GGG.",
        "..GGG..GGG..",
        ".GGGGggGGGG.",
        "..G.GGGG.G..",
        ".....GG.....",
    ]),
    "hanger": ({"G": "#c9a14a", "W": "#b07c4c", "w": "#d29f6a", "C": "#e8486b"}, [
        ".....GG.....",
        "....G..G....",
        ".......G....",
        "......G.....",
        ".....WW.....",
        "...WWwwWW...",
        ".WWw....wWW.",
        "WWWWWWWWWWWW",
        "....CCCC....",
        "...CCCCCC...",
        "...CCCCCC...",
    ]),
    # --- шкалы ---
    "burger": ({"B": "#e0a050", "b": "#fff0c0", "L": "#6cbf4a", "M": "#6b3a22", "C": "#f2c84b"}, [
        "............",
        "...BBBBBB...",
        "..BbBBBbBB..",
        ".BBBBBbBBBB.",
        ".LLLLLLLLLL.",
        ".CCCCCCCCCC.",
        ".MMMMMMMMMM.",
        ".BBBBBBBBBB.",
        "..BBBBBBBB..",
    ]),
    "cup": ({"W": "#dfeef7", "U": "#5aa9e6", "u": "#9fd0f5"}, [
        "............",
        ".WWWWWWWWW..",
        ".WuuuuuuuW..",
        ".WUUUUUUUW..",
        "..WUUUUUW...",
        "..WuUUUUW...",
        "..WUUUUUW...",
        "...WUUUW....",
        "...WWWWW....",
    ]),
    "heart": ({"R": "#e8486b", "r": "#ff9db2"}, [
        "............",
        "..RR...RR...",
        ".RrRR.RRRR..",
        ".RrRRRRRRR..",
        ".RRRRRRRRR..",
        "..RRRRRRR...",
        "...RRRRR....",
        "....RRR.....",
        ".....R......",
    ]),
    # --- еда ---
    "redbull": ({"S": "#c9ccd6", "s": "#9aa0aa", "B": "#2851a3", "r": "#e03a3a", "y": "#f2c84b"}, [
        "....ssss....",
        "...SSSSSS...",
        "...BBBBBB...",
        "...ByyyyB...",
        "...BrrrrB...",
        "...BSSSSB...",
        "...BBBBBB...",
        "...BBBBBB...",
        "...SSSSSS...",
        "....ssss....",
    ]),
    "pizza": ({"C": "#d9963e", "Y": "#f5c94a", "p": "#c8402e"}, [
        ".CCCCCCCCCC.",
        ".YYYYYYYYYY.",
        "..YpYYYpYY..",
        "..YYYYYYYY..",
        "...YYpYYY...",
        "...YYYYYY...",
        "....YYpY....",
        "....YYYY....",
        ".....YY.....",
        ".....Y......",
    ]),
    "rolls": ({"K": "#23402a", "W": "#f7f5ee", "O": "#f28a5b"}, [
        "............",
        "............",
        ".KKKK..KKKK.",
        "KWWWWKKWWWWK",
        "KWOOWKKWOOWK",
        "KWOOWKKWOOWK",
        "KWWWWKKWWWWK",
        ".KKKK..KKKK.",
    ]),
    "mms": ({"r": "#e0453a", "b": "#3a74d9", "y": "#f5cf3a", "g": "#4cb35a", "o": "#f08a2c"}, [
        "............",
        "....rr......",
        "...rrrbb....",
        "...yrrbbb...",
        "..yyyggbb...",
        "..yyygggoo..",
        ".bbbggg.ooo.",
        ".bbbb...ooo.",
    ]),
    "fish": ({"F": "#8fb7d6", "f": "#d7e8f3", "e": "#222222", "T": "#6f9bc0"}, [
        "............",
        "............",
        "...FFFF.....",
        ".FFFFFFFF.T.",
        "FFeFFFFFFFTT",
        "FFFFfffFFFT.",
        ".FFFFFFFF.T.",
        "...FFFF.....",
    ]),
    "meat": ({"M": "#b8452e", "m": "#d9705a", "W": "#efe9dc"}, [
        "............",
        "....MMMM....",
        "..MMMMMMM...",
        ".MMmMMMMMM..",
        ".MMMMMMmMM..",
        ".MMMMMMMMM..",
        "..MMMMMMM...",
        "....MMMWW...",
        "........WW..",
        ".......WWWW.",
        "........WW..",
    ]),
    "water": ({"W": "#dfeef7", "U": "#7cc0ee", "u": "#b8e0fa", "L": "#2f7fd1", "c": "#2f7fd1"}, [
        ".....cc.....",
        ".....WW.....",
        "....WWWW....",
        "...WUUUUW...",
        "...WuUUUW...",
        "...WLLLLW...",
        "...WuUUUW...",
        "...WUUUUW...",
        "...WuUUUW...",
        "...WUUUUW...",
        "...WWWWWW...",
    ]),
}

OUTLINE = (58, 42, 42, 255)


def hx(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


for name, (pal, rows) in ICONS.items():
    h = len(rows)
    top = (12 - h) // 2
    im = Image.new("RGBA", (14, 14), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in pal:
                im.putpixel((x + 1, y + 1 + top), hx(pal[ch]))
    # контур
    px = im.load()
    add = []
    for y in range(14):
        for x in range(14):
            if px[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < 14 and 0 <= ny < 14 and px[nx, ny][3] and px[nx, ny] != OUTLINE:
                    add.append((x, y))
                    break
    for x, y in add:
        px[x, y] = OUTLINE
    im.save(os.path.join(DST, name + ".png"))
print("ok", len(ICONS))
