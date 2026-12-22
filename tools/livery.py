"""Draw Livery, the site's display face, and write it as a WOFF file.

Livery is original to this site: heavy block capitals cut with thin
slits, drawn on the same grid as the black and white roll pattern the
rest of the page is built from. The letters are defined below as
polygons with rounded corners; nothing is traced from another font.

    python tools/livery.py            write assets/fonts/livery.woff
    python tools/livery.py "SOME TEXT"   print its set width in em

Only the Python standard library is used. The font is committed, so the
site never needs this run to serve; run it after changing a letter, and
rename nothing: the CSS points at the one file.
"""

import math
import pathlib
import struct
import sys
import zlib

OUT = pathlib.Path(__file__).resolve().parent.parent / "assets" / "fonts" / "livery.woff"
UPM, CAP, ASC, DESC = 1000, 700, 780, -140
SB = 22                    # side bearing: letters sit one slit apart
R = 150                    # the outer corner

# A glyph is (width, [outer contours, clockwise], [holes, clockwise too;
# they are reversed on output], side bearing). A point is (x, y) or
# (x, y, radius).
SLOT = [(225, 187), (225, 513), (295, 513), (295, 187)]
G = {
    "A": (520, [[(0, 0), (0, 700, R), (520, 700, R), (520, 0), (295, 0), (295, 190), (225, 190), (225, 0)]],
          [[(225, 290), (225, 513), (295, 513), (295, 290)]]),
    "B": (520, [[(0, 0), (0, 700), (520, 700, 130), (520, 378, 40), (478, 350), (520, 322, 40), (520, 0, 130)]],
          [[(205, 187), (205, 257), (330, 257), (330, 187)], [(205, 443), (205, 513), (330, 513), (330, 443)]]),
    "C": (510, [[(0, 0, R), (0, 700, R), (510, 700, R), (510, 425), (295, 425), (295, 513), (225, 513),
                 (225, 187), (295, 187), (295, 275), (510, 275), (510, 0, R)]], []),
    "D": (520, [[(0, 0), (0, 700), (520, 700, 210), (520, 0, 210)]], [SLOT]),
    "E": (470, [[(0, 0), (0, 700), (470, 700), (470, 513), (225, 513), (225, 443), (440, 443), (440, 257),
                 (225, 257), (225, 187), (470, 187), (470, 0)]], []),
    "F": (460, [[(0, 0), (0, 700), (460, 700), (460, 513), (225, 513), (225, 443), (430, 443), (430, 257),
                 (225, 257), (225, 0)]], []),
    "G": (520, [[(0, 0, R), (0, 700, R), (520, 700, R), (520, 450), (295, 450), (295, 513), (225, 513),
                 (225, 187), (295, 187), (295, 380), (520, 380), (520, 0)]], []),
    "H": (520, [[(0, 0), (0, 700), (225, 700), (225, 443), (295, 443), (295, 700), (520, 700), (520, 0),
                 (295, 0), (295, 257), (225, 257), (225, 0)]], []),
    "I": (225, [[(0, 0), (0, 700), (225, 700), (225, 0)]], []),
    "J": (470, [[(0, 0, R), (0, 270), (175, 270), (175, 187), (245, 187), (245, 700), (470, 700), (470, 0, R)]], []),
    "K": (550, [[(0, 0), (0, 700), (225, 700), (225, 440), (310, 700), (545, 700), (425, 355), (550, 0),
                 (312, 0), (225, 262), (225, 0)]], []),
    "L": (440, [[(0, 0), (0, 700), (225, 700), (225, 187), (440, 187), (440, 0)]], []),
    "M": (740, [[(0, 0), (0, 700), (255, 700), (370, 395), (485, 700), (740, 700), (740, 0), (525, 0),
                 (525, 370), (440, 0), (300, 0), (215, 370), (215, 0)]], []),
    "N": (540, [[(0, 0), (0, 700), (235, 700), (322, 370), (322, 700), (540, 700), (540, 0), (305, 0),
                 (218, 330), (218, 0)]], []),
    "O": (520, [[(0, 0, R), (0, 700, R), (520, 700, R), (520, 0, R)]], [SLOT]),
    "P": (510, [[(0, 0), (0, 700), (510, 700, R), (510, 215, R), (225, 215), (225, 0)]],
          [[(225, 400), (225, 513), (295, 513), (295, 400)]]),
    "Q": (520, [[(0, 0, R), (0, 700, R), (520, 700, R), (520, 0, R)],
                [(290, -110), (290, 60), (520, 60), (520, -110)]], [SLOT]),
    "R": (525, [[(0, 0), (0, 700), (515, 700, R), (515, 345, 60), (470, 305), (525, 250, 60), (525, 0), (295, 0),
                 (295, 215), (225, 215), (225, 0)]],
          [[(225, 400), (225, 513), (295, 513), (295, 400)]]),
    "S": (500, [[(0, 0, 40), (0, 187), (285, 187), (285, 257), (0, 257, 130), (0, 700, R), (500, 700, 40),
                 (500, 513), (215, 513), (215, 443), (500, 443, 130), (500, 0, R)]], []),
    "T": (490, [[(0, 513), (0, 700), (490, 700), (490, 513), (358, 513), (358, 0), (132, 0), (132, 513)]], [], 12),
    "U": (520, [[(0, 0, R), (0, 700), (225, 700), (225, 187), (295, 187), (295, 700), (520, 700), (520, 0, R)]], []),
    "V": (570, [[(165, 0), (0, 700), (238, 700), (285, 300), (332, 700), (570, 700), (405, 0)]], [], 4),
    "W": (800, [[(120, 0), (0, 700), (222, 700), (262, 290), (312, 700), (488, 700), (538, 290), (578, 700),
                 (800, 700), (680, 0), (445, 0), (400, 330), (355, 0)]], [], 4),
    "X": (570, [[(0, 0), (145, 350), (5, 700), (250, 700), (285, 565), (320, 700), (565, 700), (425, 350),
                 (570, 0), (325, 0), (285, 140), (245, 0)]], [], 6),
    "Y": (570, [[(172, 0), (172, 240), (0, 700), (240, 700), (285, 475), (330, 700), (570, 700), (398, 240),
                 (398, 0)]], [], 4),
    "Z": (490, [[(0, 0), (0, 185), (205, 513), (12, 513), (12, 700), (480, 700), (480, 515), (275, 187),
                 (490, 187), (490, 0)]], []),
    "0": (520, [[(0, 0, R), (0, 700, R), (520, 700, R), (520, 0, R)]], [SLOT]),
    "1": (340, [[(115, 0), (115, 470), (0, 470), (0, 590), (130, 700), (340, 700), (340, 0)]], []),
    "2": (500, [[(0, 0), (0, 443, 130), (285, 443), (285, 513), (0, 513), (0, 700, 40), (500, 700, R),
                 (500, 257, 130), (215, 257), (215, 187), (500, 187), (500, 0)]], []),
    "3": (500, [[(0, 0, 40), (0, 187), (275, 187), (275, 257), (70, 257), (70, 443), (275, 443), (275, 513),
                 (0, 513), (0, 700, 40), (500, 700, R), (500, 378, 40), (460, 350), (500, 322, 40),
                 (500, 0, R)]], []),
    "4": (530, [[(280, 0), (280, 150), (0, 150), (0, 325), (190, 700), (490, 700), (490, 325), (530, 325),
                 (530, 150), (490, 150), (490, 0)]],
          [[(200, 325), (280, 500), (280, 325)]]),
    "5": (500, [[(0, 0, 40), (0, 187), (275, 187), (275, 257), (0, 257), (0, 700), (480, 700), (480, 513),
                 (225, 513), (225, 443), (500, 443, R), (500, 0, R)]], []),
    "6": (510, [[(0, 0, R), (0, 700, R), (490, 700, 40), (490, 513), (225, 513), (225, 443), (510, 443, R),
                 (510, 0, R)]],
          [[(225, 170), (225, 280), (295, 280), (295, 170)]]),
    "7": (480, [[(0, 513), (0, 700), (480, 700), (480, 500), (310, 0), (70, 0), (245, 513)]], []),
    "8": (520, [[(0, 0, 130), (0, 322, 40), (42, 350), (0, 378, 40), (0, 700, 130), (520, 700, 130),
                 (520, 378, 40), (478, 350), (520, 322, 40), (520, 0, 130)]],
          [[(200, 187), (200, 257), (320, 257), (320, 187)], [(200, 443), (200, 513), (320, 513), (320, 443)]]),
    "9": (510, [[(20, 0, 40), (20, 187), (285, 187), (285, 257), (0, 257, R), (0, 700, R), (510, 700, R),
                 (510, 0, R)]],
          [[(215, 420), (215, 530), (285, 530), (285, 420)]]),
    ".": (190, [[(0, 0), (0, 190), (190, 190), (190, 0)]], []),
    ",": (190, [[(0, 0), (0, 190), (190, 190), (190, 10), (110, -130), (10, -130), (70, 0)]], []),
    ":": (190, [[(0, 0), (0, 190), (190, 190), (190, 0)], [(0, 400), (0, 590), (190, 590), (190, 400)]], []),
    "'": (170, [[(0, 440), (0, 700), (170, 700), (170, 530), (110, 440)]], []),
    "-": (260, [[(0, 257), (0, 443), (260, 443), (260, 257)]], []),
    "!": (190, [[(0, 0), (0, 187), (190, 187), (190, 0)], [(0, 257), (0, 700), (190, 700), (190, 257)]], []),
    "?": (490, [[(140, 0), (140, 187), (340, 187), (340, 0)],
                [(140, 257), (140, 443), (275, 443), (275, 513), (0, 513), (0, 700, 40), (490, 700, R),
                 (490, 300, R), (340, 300), (340, 257)]], []),
    "%": (760, [[(0, 350, 90), (0, 700, 90), (290, 700, 90), (290, 350, 90)],
                [(470, 0, 90), (470, 350, 90), (760, 350, 90), (760, 0, 90)],
                [(160, 0), (460, 700), (600, 700), (300, 0)]],
          [[(120, 455), (120, 595), (170, 595), (170, 455)], [(590, 105), (590, 245), (640, 245), (640, 105)]]),
    "~": (420, [[(0, 250), (0, 445, 70), (245, 445), (245, 365), (310, 365), (310, 445), (420, 445),
                 (420, 250, 70), (175, 250), (175, 330), (110, 330), (110, 250)]], []),
    "/": (380, [[(0, 0), (180, 700), (380, 700), (200, 0)]], [], 6),
    "+": (460, [[(0, 257), (0, 443), (137, 443), (137, 580), (323, 580), (323, 443), (460, 443), (460, 257),
                 (323, 257), (323, 120), (137, 120), (137, 257)]], []),
}
SPACE = 210
ALIAS = {"\u2019": "'", "\u2018": "'", "\u2013": "-", "\u2212": "-"}


def outline(points):
    """Corners with a radius become two quadratic arcs. Returns
    [(x, y, on_curve)]."""
    pts = [(p + (0,))[:3] for p in points]
    out = []
    n = len(pts)
    k = math.tan(math.pi / 8)
    for i, (x, y, r) in enumerate(pts):
        if not r:
            out.append((x, y, 1))
            continue
        ax, ay, _ = pts[i - 1]
        bx, by, _ = pts[(i + 1) % n]
        la, lb = math.hypot(ax - x, ay - y), math.hypot(bx - x, by - y)
        r = min(r, la, lb)
        ua, ub = ((ax - x) / la, (ay - y) / la), ((bx - x) / lb, (by - y) / lb)
        if abs(ua[0] * ub[0] + ua[1] * ub[1]) > 0.02:      # not a right angle: one arc
            out += [(x + ua[0] * r, y + ua[1] * r, 1), (x, y, 0), (x + ub[0] * r, y + ub[1] * r, 1)]
            continue
        c = r * (1 - k)
        m = r * (1 - math.sqrt(0.5))
        out += [
            (x + ua[0] * r, y + ua[1] * r, 1),
            (x + ua[0] * c, y + ua[1] * c, 0),
            (x + (ua[0] + ub[0]) * m, y + (ua[1] + ub[1]) * m, 1),
            (x + ub[0] * c, y + ub[1] * c, 0),
            (x + ub[0] * r, y + ub[1] * r, 1),
        ]
    return [(round(x), round(y), on) for x, y, on in out]


def glyf(contours, dx):
    pts, ends = [], []
    for c in contours:
        pts += [(x + dx, y, on) for x, y, on in c]
        ends.append(len(pts) - 1)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    head = struct.pack(">hhhhh", len(contours), min(xs), min(ys), max(xs), max(ys))
    body = struct.pack(">%dH" % len(ends), *ends) + struct.pack(">H", 0)
    # the first flag carries OVERLAP_SIMPLE, for %, Q and friends
    flags = bytes((p[2] | (0x40 if i == 0 else 0)) for i, p in enumerate(pts))
    dxs, dys, px, py = b"", b"", 0, 0
    for x, y, _ in pts:
        dxs += struct.pack(">h", x - px)
        dys += struct.pack(">h", y - py)
        px, py = x, y
    data = head + body + flags + dxs + dys
    data += b"\0" * (-len(data) % 4)
    return data, (min(xs), min(ys), max(xs), max(ys)), len(pts), len(contours)


def bearing(g):
    return g[3] if len(g) > 3 else SB


def width(text):
    w = 0
    for ch in text.upper():
        ch = ALIAS.get(ch, ch)
        if ch == " ":
            w += SPACE
        else:
            w += G[ch][0] + 2 * bearing(G[ch])
    return w / UPM


def build():
    names = list(G)
    glyphs = [([[(0, 0, 1), (0, 700, 1), (400, 700, 1), (400, 0, 1)]], 444, SB), ([], SPACE, 0)]
    for n in names:
        g = G[n]
        cs = [outline(c) for c in g[1]] + [outline(c)[::-1] for c in g[2]]
        glyphs.append((cs, g[0] + 2 * bearing(g), bearing(g)))

    glyf_t, loca, hmtx, boxes, mp, mc = b"", [0], b"", [], 0, 0
    for cs, adv, sb in glyphs:
        lsb = 0
        if cs:
            data, box, np, nc = glyf(cs, sb)
            glyf_t += data
            boxes.append(box)
            mp, mc, lsb = max(mp, np), max(mc, nc), box[0]
        loca.append(len(glyf_t))
        hmtx += struct.pack(">Hh", adv, lsb)
    ng = len(glyphs)
    bb = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    amax = max(g[1] for g in glyphs)

    cmap = {32: 1, 160: 1}
    for i, n in enumerate(names):
        cmap[ord(n)] = i + 2
        if n.isalpha():
            cmap[ord(n.lower())] = i + 2          # one case: lowercase types capitals
    for a, b in ALIAS.items():
        cmap[ord(a)] = cmap[ord(b)]
    codes = sorted(cmap)
    segs = [(c, c, (cmap[c] - c) & 0xFFFF) for c in codes] + [(0xFFFF, 0xFFFF, 1)]
    sc = len(segs)
    es = int(math.log2(sc))
    sub = struct.pack(">HHHH", sc * 2, 2 * 2 ** es, es, 2 * sc - 2 * 2 ** es)
    sub += b"".join(struct.pack(">H", s[1]) for s in segs) + b"\0\0"
    sub += b"".join(struct.pack(">H", s[0]) for s in segs)
    sub += b"".join(struct.pack(">H", s[2]) for s in segs)
    sub += b"\0\0" * sc
    cmap_t = struct.pack(">HHHHL", 0, 1, 3, 1, 12) + struct.pack(">HHH", 4, len(sub) + 6, 0) + sub

    strings = {1: "Livery", 2: "Regular", 3: "Livery 1.0 vyom-aggarwal.github.io", 4: "Livery",
               5: "Version 1.000", 6: "Livery-Regular"}
    recs, blob = b"", b""
    for nid, s in strings.items():
        e = s.encode("utf-16-be")
        recs += struct.pack(">HHHHHH", 3, 1, 0x409, nid, len(e), len(blob))
        blob += e
    name_t = struct.pack(">HHH", 0, len(strings), 6 + len(recs)) + recs + blob

    epoch = 3848000000          # fixed, so the same letters always give the same file
    tables = {
        "OS/2": struct.pack(">HhHHHhhhhhhhhhhh10sLLLL4sHHHhhhHHLLhhHHH", 4, 500, 900, 5, 0, 650, 600, 0, 75, 650, 600,
                            0, 350, 50, 300, 0, bytes(10), 1, 0, 0, 0, b"VA  ", 0x40, min(codes), max(codes),
                            ASC, DESC, 0, ASC, -DESC, 1, 0, 500, CAP, 0, 32, 1),
        "cmap": cmap_t,
        "glyf": glyf_t,
        "head": struct.pack(">LLLLHHQQhhhhHHhhh", 0x10000, 0x10000, 0, 0x5F0F3CF5, 3, UPM, epoch, epoch,
                            *bb, 0, 8, 2, 1, 0),
        "hhea": struct.pack(">LhhhHhhhhhhhhhhhH", 0x10000, ASC, DESC, 0, amax, 0, 0, bb[2], 1, 0, 0, 0, 0, 0, 0, 0, ng),
        "hmtx": hmtx,
        "loca": struct.pack(">%dL" % len(loca), *loca),
        "maxp": struct.pack(">LHHHHHHHHHHHHHH", 0x10000, ng, mp, mc, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
        "name": name_t,
        "post": struct.pack(">LLhhLLLLL", 0x30000, 0, -100, 50, 0, 0, 0, 0, 0),
    }

    def csum(b):
        b += b"\0" * (-len(b) % 4)
        return sum(struct.unpack(">%dL" % (len(b) // 4), b)) & 0xFFFFFFFF

    n = len(tables)
    es = int(math.log2(n))
    sfnt = struct.pack(">LHHHH", 0x10000, n, 16 * 2 ** es, es, 16 * n - 16 * 2 ** es)
    off, d, body = 12 + 16 * n, b"", b""
    for tag in sorted(tables):
        t = tables[tag]
        d += struct.pack(">4sLLL", tag.encode(), csum(t), off + len(body), len(t))
        body += t + b"\0" * (-len(t) % 4)
    adj = (0xB1B0AFBA - csum(sfnt + d + body)) & 0xFFFFFFFF
    sums = {t: csum(tables[t]) for t in tables}
    h = tables["head"]
    tables["head"] = h[:8] + struct.pack(">L", adj) + h[12:]
    total = len(sfnt + d + body)

    # WOFF 1: the same tables, each deflated
    off, d, body = 44 + 20 * n, b"", b""
    for tag in sorted(tables):
        t = tables[tag]
        z = zlib.compress(t, 9)
        z = z if len(z) < len(t) else t
        d += struct.pack(">4sLLLL", tag.encode(), off + len(body), len(z), len(t), sums[tag])
        body += z + b"\0" * (-len(z) % 4)
    size = off + len(body)
    return struct.pack(">4sLLHHLHHLLLLL", b"wOFF", 0x10000, size, n, 0, total, 1, 0, 0, 0, 0, 0, 0) + d + body


if __name__ == "__main__":
    if len(sys.argv) > 1:
        for s in sys.argv[1:]:
            print("%.4f em  %s" % (width(s), s))
    else:
        data = build()
        OUT.write_bytes(data)
        print("wrote %s, %d bytes, %d letters" % (OUT.name, len(data), len(G)))
