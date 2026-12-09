# 507 직접 만들기 — 그림(SVG) 공통 도구. 모든 번호 파일(items/nNNN.py)과 build.py 가 불러 쓴다.
# 좌표는 mm(위가 +y). 출력 부품은 주황 + 빗금, 레고 부품은 상자 속 실제 색(lego_colors.py).
import math
import os

import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

import lego_colors as LC
import parts as P

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
MAKE_DIR = os.path.join(ROOT, "public", "mm507", "make")
STL_DIR = os.path.join(MAKE_DIR, "stl")
FIG_DIR = os.path.join(MAKE_DIR, "fig")
T, STUD = P.T, P.STUD


def rot(g, deg, cx=0.0, cy=0.0):
    return affinity.rotate(g, deg, origin=(cx, cy))


def mv(g, dx, dy):
    return affinity.translate(g, dx, dy)


def polys(geom):
    if geom.is_empty:
        return []
    if isinstance(geom, MultiPolygon):
        return list(geom.geoms)
    if isinstance(geom, Polygon):
        return [geom]
    return [g for g in getattr(geom, "geoms", []) if isinstance(g, Polygon)]


# 출력 부품은 모두 주황 + 빗금(lego_colors.PRINT_*), 레고 부품은 상자 속 실제 색(lego_colors.LEGO)
C = dict(
    ink="#1f2937", dim="#475569", part=LC.PRINT_FILL, part_s=LC.PRINT_STROKE,
    lego="#cbd5e1", lego_s="#475569", hole="#ffffff",
    axle="#111827", red="#dc2626", green="#15803d", back="#e2e8f0", blue="#1d4ed8",
)

STYLE = f"""<style>
text{{font-family:sans-serif;fill:{C['ink']};paint-order:stroke;stroke:#ffffff;stroke-width:3.5px;stroke-linejoin:round}}
.t{{font-size:14px}} .s{{font-size:11px}} .h{{font-size:17px;font-weight:bold}} .n{{font-size:9.5px;fill:#334155}}
.hn{{font-size:10px;font-weight:bold;fill:{C['blue']}}}
.dim{{stroke:{C['dim']};stroke-width:1;fill:none}}
.lead{{stroke:{C['dim']};stroke-width:0.9;fill:none}}
.arr{{stroke:{C['red']};stroke-width:2;fill:none}}
</style>
<defs>
<marker id="ad" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" fill="{C['dim']}"/></marker>
<marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{C['red']}"/></marker>
<pattern id="hp" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="{LC.PRINT_HATCH}" stroke-width="1.2"/></pattern>
<pattern id="hp2" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="6" stroke="{LC.PRINT_HATCH}" stroke-width="1.2"/></pattern>
</defs>"""


FONT = {"t": 14, "s": 11, "h": 17, "n": 9.5, "hn": 10}   # CSS 를 못 읽는 그림 보기에서도 같은 크기로


class Fig:
    """mm 좌표(위가 +y)를 SVG 픽셀로 바꿔 그린다. f.h 를 바꾸면 그림 높이가 바뀐다."""

    def __init__(self, w, h, s=6.0):
        self.w, self.h, self.s = w, h, s
        self.ox, self.oy = 0.0, 0.0
        self.out = []

    def at(self, ox, oy, s=None):
        """mm 원점을 픽셀 (ox, oy) 에 둔다"""
        self.ox, self.oy = ox, oy
        if s:
            self.s = s

    def xy(self, x, y):
        return self.ox + self.s * x, self.oy - self.s * y

    def raw(self, t):
        self.out.append(t)

    def path(self, geom, fill, stroke, sw=1.2, op=1.0, dash=None):
        d = []
        for p in polys(geom):
            for ring in [p.exterior, *p.interiors]:
                pts = [self.xy(x, y) for x, y in ring.coords]
                d.append("M" + " L".join(f"{X:.2f},{Y:.2f}" for X, Y in pts) + "Z")
        if not d:
            return
        da = f' stroke-dasharray="{dash}"' if dash else ""
        self.out.append(f'<path d="{" ".join(d)}" fill="{fill}" fill-opacity="{op}" fill-rule="evenodd" '
                        f'stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"{da}/>')

    def polyline(self, pts, stroke, sw=1.2, dash=None, close=False):
        """mm 점 목록을 잇는 선"""
        da = f' stroke-dasharray="{dash}"' if dash else ""
        tag = "polygon" if close else "polyline"
        self.out.append(f'<{tag} points="{" ".join(f"{self.xy(x, y)[0]:.1f},{self.xy(x, y)[1]:.1f}" for x, y in pts)}" '
                        f'fill="none" stroke="{stroke}" stroke-width="{sw}"{da}/>')

    def line(self, x0, y0, x1, y1, cls="dim", m0=False, m1=False, extra=""):
        X0, Y0 = self.xy(x0, y0)
        X1, Y1 = self.xy(x1, y1)
        mk = "ar" if cls == "arr" else "ad"
        ms = (f' marker-start="url(#{mk})"' if m0 else "") + (f' marker-end="url(#{mk})"' if m1 else "")
        self.out.append(f'<line x1="{X0:.1f}" y1="{Y0:.1f}" x2="{X1:.1f}" y2="{Y1:.1f}" class="{cls}"{ms}{extra}/>')

    def text(self, x, y, s, cls="t", anchor="middle", px=False, color=None):
        X, Y = (x, y) if px else self.xy(x, y)
        col = f' style="fill:{color}"' if color else ""
        fs = FONT.get(cls)
        fsa = f' font-size="{fs}"' if fs else ""
        self.out.append(f'<text x="{X:.1f}" y="{Y:.1f}" class="{cls}"{fsa} text-anchor="{anchor}"{col}>{s}</text>')

    def label(self, x, y, tx, ty, s, anchor="start", cls="t"):
        """(x,y) 점에서 (tx,ty) 글자 자리로 끌어낸 이름표(모두 mm)"""
        X, Y = self.xy(x, y)
        self.out.append(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="2.2" fill="{C["dim"]}"/>')
        TX, TY = self.xy(tx, ty)
        self.out.append(f'<polyline points="{X:.1f},{Y:.1f} {TX:.1f},{TY:.1f}" class="lead"/>')
        dx = 4 if anchor == "start" else (-4 if anchor == "end" else 0)
        self.text(TX + dx, TY + 4.5, s, cls, anchor, px=True)

    def dimension(self, x0, y0, x1, y1, s, off=(0, 0), cls="s"):
        self.line(x0, y0, x1, y1, "dim", True, True)
        X, Y = self.xy((x0 + x1) / 2, (y0 + y1) / 2)
        self.text(X + off[0], Y + off[1], s, cls, px=True)

    def arc_arrow(self, cx, cy, r, a0, a1, cls="arr"):
        """mm 중심, 각도(도) a0→a1 로 도는 화살표(반시계가 +)"""
        n = 24
        pts = [self.xy(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
                       cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
        self.out.append(f'<polyline points="{" ".join(f"{X:.1f},{Y:.1f}" for X, Y in pts)}" class="{cls}" marker-end="url(#ar)"/>')

    def axle(self, x, y, deg=0.0, key=None):
        """축 끝모습(십자). key 를 주면 그 축의 상자 속 색으로"""
        fill, stroke = (C["axle"], C["axle"]) if key is None else LC.color_of(key)[:2]
        self.path(rot(P.cross_hole(x, y, 4.8, 1.8), deg, x, y), fill, stroke, 0.8)

    def pin(self, x, y, key="pin"):
        """핀 끝모습(둥근 점, 상자 속 색)"""
        self.lego(Point(x, y).buffer(2.4, 32), key, 1.0, 0.9)

    def printed(self, geom, op=1.0, hatch="hp", sw=1.2, dash=None):
        """출력 부품: 주황 + 빗금"""
        self.path(geom, LC.PRINT_FILL, "none", 0, op)
        self.path(geom, f"url(#{hatch})", "none", 0, op)
        self.path(geom, "none", LC.PRINT_STROKE, sw, 1.0, dash)

    def lego(self, geom, key, op=1.0, sw=1.1, dash=None):
        """레고 부품: 상자 속 실제 색"""
        fill, stroke, _ = LC.color_of(key)
        self.path(geom, fill, stroke, sw, op, dash)

    def table(self, x, y, rows, title="준비물", col_w=None):
        """준비물 칸(부품 그림 + ×개수 + 이름). rows: ("lego", 키, 개수) / ("print", 이름, 개수[, 평면 모양]) / ("buy", 이름, 개수).
        col_w 픽셀(없으면 오른쪽 끝까지) 안에서 줄을 바꿔 늘어놓는다. 다 그린 높이를 돌려준다(f.h 도 모자라면 늘린다)"""
        return parts_grid(self, x, y, rows, col_w or (self.w - x - 20), title=title or None)

    def save(self, name, title):
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w:.0f} {self.h:.0f}" '
               f'width="{self.w:.0f}" height="{self.h:.0f}" role="img" aria-label="{title}">\n'
               f'<title>{title}</title>\n{STYLE}\n<rect width="100%" height="100%" fill="#ffffff"/>\n'
               + "\n".join(self.out) + "\n</svg>\n")
        os.makedirs(FIG_DIR, exist_ok=True)
        with open(os.path.join(FIG_DIR, name), "w", encoding="utf-8") as f:
            f.write(svg)
        return name


# ── 레고 부품 모양 ─────────────────────────────────────────────
def beam(n, x0=0.0, y0=0.0, deg=0.0):
    """n 칸 빔: 1번 구멍이 (x0,y0), deg 방향으로 늘어남. (모양, 구멍 중심 목록)"""
    L = (n - 1) * STUD
    body = LineString([(0, 0), (L, 0)]).buffer(3.6, 32)
    holes = [Point(i * STUD, 0).buffer(2.4, 32) for i in range(n)]
    g = mv(rot(body.difference(unary_union(holes)), deg, 0, 0), x0, y0)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    pts = [(x0 + i * STUD * c, y0 + i * STUD * s) for i in range(n)]
    return g, pts


def beam_strip(n):
    """n 칸 빔의 겉모양(구멍 없음, 1번 구멍이 원점, +x 방향) — 닿음 계산용"""
    return LineString([(0, 0), ((n - 1) * STUD, 0)]).buffer(3.6, 32)


FRAME_KEYS = {(5, 7): "frame5x7", (7, 11): "frame7x11", (11, 15): "frame11x15"}
SIDE_SLIT_W = 0.5      # 옆 구멍 표시: 구멍 벽을 나타내는 가는 두 줄(틈) 폭 mm


def frame_hole_dir(nx, ny, i, j):
    """frame(nx, ny) 그림의 구멍 (i 가로 번째, j 세로 번째)이 그림 면에 수직('n')인지, 옆 구멍이면 그림의 가로('h')·세로('v') 방향인지.
    holes.py 의 실제 구멍 표를 쓴다(5×7: 긴 변 홀수 번 + 짧은 변 양 끝만 수직, 7×11·11×15: 네 변 홀수 번만 수직). 표에 없는 크기는 'n'."""
    key = FRAME_KEYS.get(tuple(sorted((nx, ny))))
    if key is None:
        return "n"
    import holes as HO
    if nx <= ny:            # 가로 = 짧은 변(표의 i)
        d = HO.own_dir(key, i, j)
        return {"n": "n", "i": "h", "j": "v"}.get(d)
    d = HO.own_dir(key, j, i)  # 가로 = 긴 변(틀을 90° 돌려 그림)
    return {"n": "n", "i": "v", "j": "h"}.get(d)


def frame(nx, ny, x0=0.0, y0=0.0):
    """nx×ny 열린 틀(테두리에만 구멍). 왼쪽 아래 구멍이 (x0,y0). (모양, 아랫변 구멍들, 왼변, 오른변, 윗변)
    틀 면에 수직인 구멍만 둥근 구멍으로 뚫고, 옆 구멍(틀 면과 나란히 뚫린 것)은 막힌 면에 뚫린 방향으로 가는 두 줄을 넣는다
    (학생이 옆 구멍에 위에서 꽂지 않게). 모양에 들어 있으므로 돌리거나 옮겨 써도 표시가 함께 간다."""
    W, H = (nx - 1) * STUD, (ny - 1) * STUD
    outer = box(0, 0, W, H).buffer(3.6, 32, join_style=1)
    inner = box(3.6, 3.6, W - 3.6, H - 3.6)
    holes = []
    rim = [(i, 0) for i in range(nx)] + [(i, ny - 1) for i in range(nx)] + \
          [(0, j) for j in range(1, ny - 1)] + [(nx - 1, j) for j in range(1, ny - 1)]
    a, w = 3.0, SIDE_SLIT_W / 2
    for i, j in rim:
        x, y = i * STUD, j * STUD
        d = frame_hole_dir(nx, ny, i, j)
        if d == "n":
            holes.append(Point(x, y).buffer(2.4, 24))
        elif d == "h":       # 가로로 뚫린 옆 구멍: 가로 두 줄(구멍 위·아래 벽)
            holes += [box(x - a, y + s - w, x + a, y + s + w) for s in (-2.4, 2.4)]
        elif d == "v":
            holes += [box(x + s - w, y - a, x + s + w, y + a) for s in (-2.4, 2.4)]
    g = mv(outer.difference(inner).difference(unary_union(holes)), x0, y0)
    bottom = [(x0 + i * STUD, y0) for i in range(nx)]
    left = [(x0, y0 + j * STUD) for j in range(ny)]
    right = [(x0 + W, y0 + j * STUD) for j in range(ny)]
    top = [(x0 + i * STUD, y0 + H) for i in range(nx)]
    return g, bottom, left, right, top


def frame_window(nx, ny, x0=0.0, y0=0.0):
    """틀 안쪽 빈칸(직사각형) — 틈 계산용"""
    W, H = (nx - 1) * STUD, (ny - 1) * STUD
    return box(x0 + 3.6, y0 + 3.6, x0 + W - 3.6, y0 + H - 3.6)


def draw_lego(f, g, key, op=1.0):
    f.lego(g, key, op)


def hole_numbers(f, pts, dx=0.0, dy=-5.6, every=1, start=1, cls="n"):
    """구멍 번호(1부터). every 칸마다 + 처음·끝"""
    for i, (x, y) in enumerate(pts):
        if (i + start) % every == 0 or i == 0 or i == len(pts) - 1:
            X, Y = f.xy(x + dx, y + dy)
            f.text(X, Y + 3.5, str(i + start), cls, px=True)


def hole_tag(f, x, y, s, dx=0.0, dy=6.5):
    """쓰는 구멍 옆에 파란 굵은 번호(예: 「5번」)"""
    X, Y = f.xy(x + dx, y + dy)
    f.text(X, Y + 3.5, s, "hn", px=True)


def cross_mark(f, x, y, ln=P.AX_LEN, w=P.AX_W):
    f.path(P.cross_hole(x, y, ln, w), "#ffffff", C["red"], 1.6)


def round_mark(f, x, y, d=P.PIN_D):
    f.path(Point(x, y).buffer(d / 2, 48), "#ffffff", C["red"], 1.4)


def axle_side(f, x0, y0, n, key, deg=0.0):
    """축 옆모습: (x0,y0)에서 deg 방향으로 n 칸"""
    L = n * STUD - 0.2
    g = rot(box(0, -2.4, L, 2.4), deg, 0, 0)
    f.lego(mv(g, x0, y0), key, 1.0, 1.0)


def notes(f, y, lines, color=None, x=20):
    for i, s in enumerate(lines):
        f.text(x, y + 18 * i, s, "s", "start", px=True, color=color)
    return y + 18 * len(lines)


def lego_rows(guide_lego):
    """번호 파일 GUIDE['lego'] [(키, 개수, 메모)] → 준비물 표 줄"""
    out = []
    for k, n, *memo in guide_lego:
        s = f"{n}개" + (f"({memo[0]})" if memo and memo[0] else "")
        out.append(("lego", k, s))
    return out


def prep_tables(f, y, guide, prints, x2=400):
    """조립 그림 아래 준비물 표 두 칸(왼쪽 레고 앞 절반, 오른쪽 나머지 + 뽑을 것). 다 그린 아래 y 를 돌려준다"""
    rows = lego_rows(guide["lego"])
    for b in guide.get("buy", []):
        rows.append(("buy", b[0], b[1] if len(b) > 1 else ""))
    half = (len(rows) + len(prints) + 1) // 2
    left, right = rows[:half], rows[half:] + [("print", nm, f"{n}개" if isinstance(n, int) else n) for nm, n in prints]
    h1 = f.table(20, y, left, title="준비물")
    h2 = f.table(x2, y, right, title=" ")
    return y + max(h1, h2)


# ── 3D 메쉬를 평면으로 ────────────────────────────────────────
def evenodd(contours):
    """윤곽 목록 → 구멍이 있는 평면 모양(짝홀 규칙)"""
    g = Polygon()
    for c in contours:
        if len(c) >= 3:
            g = g.symmetric_difference(Polygon(c).buffer(0))
    return g


def man_slice(m, z):
    return evenodd(m.slice(z).to_polygons())


def man_project(m):
    """위에서 본 그림자(바깥 윤곽만 — 뚫린 구멍도 메움). 닿음·겹침 계산에 쓰는 번호가 있어 그대로 둔다"""
    return unary_union([Polygon(c).buffer(0) for c in m.project().to_polygons() if len(c) >= 3])


def man_plan(m):
    """위에서 본 모습(위아래로 뚫린 구멍·홈은 비움, 짝홀 규칙) — 출력 부품 아이콘용.
    man_project 는 구멍 윤곽까지 메워 아이콘이 바깥 윤곽만 남았다(329 홈 판의 홈을 옮겨도 아이콘이 그대로였던 까닭)"""
    return evenodd(m.project().to_polygons())


# ── 계산 도우미 ───────────────────────────────────────────────
def follower_angle(cam_body, px, py, length=64.0, start=-40.0, stop=40.0, width=3.6):
    """(px,py) 에 핀으로 단 빔(길이 length)이 캠 위에 얹힐 때의 각(도): 빔이 캠에 닿지 않는 가장 낮은 각"""
    strip = LineString([(0, 0), (length, 0)]).buffer(width, 32)
    lo, hi = start, stop
    for _ in range(40):
        mid = (lo + hi) / 2
        if mv(rot(strip, mid, 0, 0), px, py).intersection(cam_body).area > 1e-5:
            lo = mid
        else:
            hi = mid
    return hi


def push_until_clear(moving, fixed, lo=0.0, hi=20.0, it=30, eps=1e-6):
    """moving(t) 가 fixed 와 겹치지 않는 가장 작은 t(lo~hi 사이, 겹침이 t 에 따라 줄어든다고 봄)"""
    if moving(lo).intersection(fixed).area <= eps:
        return lo
    for _ in range(it):
        mid = (lo + hi) / 2
        if moving(mid).intersection(fixed).area > eps:
            lo = mid
        else:
            hi = mid
    return hi


def min_wall(g):
    """평면 모양의 구멍마다 바깥 윤곽·다른 구멍까지 가장 가까운 거리(mm)"""
    out = []
    for p in polys(g):
        rings = [Polygon(r) for r in p.interiors]
        for i, r in enumerate(rings):
            d = p.exterior.distance(r.exterior)
            for j, q in enumerate(rings):
                if i != j:
                    d = min(d, r.exterior.distance(q.exterior))
            out.append(d)
    return min(out) if out else None


def thin_area(g, t=2.0):
    """두께 t 보다 얇은 곳 넓이(mm²)"""
    o = g.buffer(-t / 2, join_style=2, mitre_limit=10).buffer(t / 2, join_style=2, mitre_limit=10)
    return g.difference(o).area


def polar_poly(r_of_deg, n=1440):
    """r = f(각도, 도) 닫힌 곡선"""
    pts = []
    for i in range(n):
        a = 360.0 * i / n
        r = r_of_deg(a)
        pts.append((r * math.cos(math.radians(a)), r * math.sin(math.radians(a))))
    return Polygon(pts).buffer(0)


def smooth(u):
    """0→1 코사인 이음(양 끝 기울기 0)"""
    u = min(1.0, max(0.0, u))
    return 0.5 - 0.5 * math.cos(math.pi * u)



# ═════════════════════ 레고 부품 그림(아이콘) ═════════════════════
# 레고 설명서의 부품 칸처럼: 실제 모양 + 상자 속 실제 색, 옆에 「×개수」, 아래에 이름(색 이름).
# 모든 아이콘은 같은 비율(ICON_S 픽셀/mm)로 그려 축·빔의 길이를 서로 견줄 수 있다.
ICON_S = 1.25


def _unsure(key):
    return "확인 필요" in LC.LEGO[key][4]


def _color_unsure(key):
    n = LC.LEGO[key][4]
    return "확인 필요" in n and ("색" in n)


def _stadium(L, w=7.2):
    return LineString([(0, 0), (L, 0)]).buffer(w / 2, 24) if L > 0 else Point(0, 0).buffer(w / 2, 24)


def _beam_geom(n, cross_first=False):
    body = _stadium((n - 1) * STUD)
    holes = [P.cross_hole(0, 0, 4.8, 1.8) if (cross_first and i == 0) else Point(i * STUD, 0).buffer(2.4, 24) for i in range(n)]
    return body.difference(unary_union(holes))


def _arms_geom(a, b, deg=90.0):
    """꺾인 빔: 구멍 a 개(가로)와 b 개(꺾인 쪽)가 모서리 구멍을 함께 씀"""
    g1 = _stadium((a - 1) * STUD)
    g2 = rot(_stadium((b - 1) * STUD), deg, 0, 0)
    hs = [Point(i * STUD, 0).buffer(2.4, 24) for i in range(a)]
    c, s_ = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    hs += [Point(i * STUD * c, i * STUD * s_).buffer(2.4, 24) for i in range(1, b)]
    return unary_union([g1, g2]).difference(unary_union(hs))


def _tbeam_geom():
    g = unary_union([_stadium(2 * STUD), mv(rot(_stadium(2 * STUD), -90, 0, 0), STUD, 0)])
    hs = [Point(x, 0).buffer(2.4, 24) for x in (0, 8, 16)] + [Point(8, y).buffer(2.4, 24) for y in (-8, -16)]
    return g.difference(unary_union(hs))


def _pin_geom(pin_len=16.0, axle_len=0.0, collar=None, ball=False, bush_end=0.0):
    """옆모습(가로로 누움): 핀 부분(둥근, 지름 4.8) + 축 부분(십자, 폭 4.8) + 가운데 깃"""
    parts = [box(0, -2.4, pin_len, 2.4)]
    x = pin_len
    if axle_len:
        parts.append(box(x, -2.4, x + axle_len, 2.4))
        x += axle_len
    if bush_end:
        parts.append(box(x, -3.2, x + bush_end, 3.2))
        x += bush_end
    if ball:
        parts.append(Point(x + 2.6, 0).buffer(3.0, 24))
    cx = collar if collar is not None else (pin_len / 2 if not axle_len and not ball else pin_len)
    parts.append(box(cx - 0.6, -2.9, cx + 0.6, 2.9))
    return unary_union(parts), pin_len


def _axle_geom(n, stop=False):
    L = n * STUD
    g = box(0, -2.4, L, 2.4)
    if stop:
        g = g.union(box(0, -3.6, 1.6, 3.6))
    return g


def _gear_geom(z, hole=True):
    import common as CM
    g = CM.involute_gear(z, 1.0)
    return g.difference(P.cross_hole(0, 0, 4.8, 1.8)) if hole else g


def lego_shape(key):
    """키 → (평면 모양 mm, 덧그림 목록[(종류, 값)], 길이 숫자 또는 None)"""
    nm = LC.LEGO[key][0]
    extra = []
    num = None
    if key.startswith("beam") and key[4:].split("_")[0].isdigit():
        n = int(key[4:].split("_")[0])
        g = _beam_geom(n, cross_first=(key == "beam2"))
    elif key.startswith("tbeam"):
        g = _tbeam_geom()
    elif key == "lbeam_yellow":
        g = _arms_geom(4, 2)
    elif key in ("lbeam_white", "lbeam_azure"):
        g = _arms_geom(5, 3)
    elif key == "bent_dark":          # 1×7 꺾인 빔(4-4)
        g = _arms_geom(4, 4, 127)
    elif key == "bent_white":         # 1×9 꺾인 빔(6-4)
        g = _arms_geom(6, 4, 127)
    elif key == "bent_yellow":        # 1×9 꺾인 빔(7-3)
        g = _arms_geom(7, 3, 127)
    elif key == "bent_black_big":     # 1×11½ 두 번 꺾인 빔(3-7-3 꼴, 45°)
        mid = _stadium(4 * STUD)
        e1 = rot(_stadium(2 * STUD), 135, 0, 0)
        e2 = mv(rot(_stadium(2 * STUD), -45, 0, 0), 4 * STUD, 0)
        g = unary_union([mid, e1, e2])
    elif key.startswith("frame"):
        a, b = key[5:].split("x")
        nx, ny = max(int(a), int(b)), min(int(a), int(b))
        g = frame(nx, ny)[0]
    elif key == "panel11x15":
        g = box(0, 0, 14 * STUD + 7.2, 10 * STUD + 7.2).difference(box(8, 8, 14 * STUD - 0.8, 10 * STUD - 0.8))
    elif key == "plate_big":
        g = box(0, 0, 16 * STUD, 8 * STUD)
    elif key in ("pin", "pin_free"):
        g, _ = _pin_geom(16)
    elif key in ("pin3", "pin3_free"):
        g, _ = _pin_geom(24, collar=8)
    elif key == "pin_short":
        g, _ = _pin_geom(12, collar=6)
    elif key in ("axle_pin", "axle_pin_free"):
        g, _ = _pin_geom(8, 8)
        extra.append(("axle_part", (8, 16)))
    elif key == "axle_pin3":
        g, _ = _pin_geom(8, 16)
        extra.append(("axle_part", (8, 24)))
    elif key == "axle_pin_long":
        g, _ = _pin_geom(8, 16)
        extra.append(("axle_part", (8, 24)))
    elif key in ("pin3_bush", "pin3_bush_red"):
        g, _ = _pin_geom(16, bush_end=8, collar=8)
    elif key == "ball_pin":
        g, _ = _pin_geom(8, ball=True)
    elif key == "bush":
        g = box(0, -3.2, 8, 3.2).union(box(1.2, -3.6, 2.2, 3.6)).union(box(5.8, -3.6, 6.8, 3.6))
        extra.append(("end", Point(15, 0).buffer(3.6, 32).difference(P.cross_hole(15, 0, 4.8, 1.8))))
    elif key == "half_bush":
        g = box(0, -3.6, 4, 3.6)
        teeth = Point(0, 0).buffer(3.6, 8)
        extra.append(("end", mv(teeth, 11, 0).difference(P.cross_hole(11, 0, 4.8, 1.8))))
    elif key == "tube2":
        g = box(0, -3.6, 16, 3.6)
    elif key.startswith("axle") and key[4:].split("_")[0].isdigit():
        n = int(key[4:].split("_")[0])
        g = _axle_geom(n, stop=key.endswith("_stop"))
        num = str(n)
        extra.append(("cross_end", None))
    elif key == "worm_long":          # 휘는 축(19칸)
        g = unary_union([box(0, -1.6, 88, 1.6)] + [box(8 + i * 3.0, -2.4, 9.4 + i * 3.0, 2.4) for i in range(24)] +
                        [box(0, -2.4, 8, 2.4), box(80, -2.4, 88, 2.4)])
    elif key == "axle_long":
        g = _axle_geom(32)
        num = "32"
        extra.append(("cross_end", None))
    elif key.startswith("gear") and key[4:].split("_")[0].isdigit():
        z = int(key[4:].split("_")[0])
        g = _gear_geom(z)
        if "bevel" in key:
            extra.append(("ring", z / 2 - 2.5))
    elif key == "gear_round4":        # 3×3 둥근 이음(기어 아님)
        g = Point(0, 0).buffer(11.5, 8).difference(unary_union([P.cross_hole(x, 0, 4.8, 1.8) for x in (-8, 0, 8)] +
                                                               [Point(0, y).buffer(2.4, 24) for y in (-8, 8)]))
    elif key == "turntable_big":
        g = _gear_geom(60, hole=False).difference(Point(0, 0).buffer(12, 48))   # 바깥 이 60개
        extra.append(("ring", 22))
    elif key == "turntable_small":
        g = _gear_geom(28, hole=False).difference(Point(0, 0).buffer(5, 32))    # 바깥 이 28개
    elif key in ("rack", "rack_short"):   # 13칸 / 7칸 톱니 막대
        L = (13 if key == "rack" else 7) * STUD
        g = unary_union([box(0, 0, L, 5)] + [box(i * 3.14, 5, i * 3.14 + 1.6, 7) for i in range(int(L / 3.14))])
    elif key == "rack_curved":
        ring = Point(0, 0).buffer(44, 96).difference(Point(0, 0).buffer(37, 96))
        g = ring.intersection(Polygon([(0, 0), (60, 0), (60, 34), (0, 0)]).buffer(0))
    elif key == "wheel_big":
        g = Point(0, 0).buffer(28, 64).difference(P.cross_hole(0, 0, 4.8, 1.8))
        extra.append(("ring", 21))
    elif key == "wheel_small":
        g = Point(0, 0).buffer(18, 64).difference(P.cross_hole(0, 0, 4.8, 1.8))
        extra.append(("ring", 13))
    elif key.startswith("band_"):
        d = float(nm.split("Ø")[1])
        g = Point(0, 0).buffer(d / 2 + 0.8, 64).difference(Point(0, 0).buffer(d / 2 - 0.8, 64))
    else:
        g = box(0, 0, 16, 8)
    return g, extra, num


def _geom_d(g, S, ox, oy):
    """mm 모양 → SVG path d (위가 +y, 왼쪽 아래 기준 ox,oy 는 모양 bounds 왼쪽 위 픽셀)"""
    x0, y0, x1, y1 = g.bounds
    d = []
    for p in polys(g):
        for ring in [p.exterior, *p.interiors]:
            d.append("M" + " L".join(f"{ox + S * (x - x0):.1f},{oy + S * (y1 - y):.1f}" for x, y in ring.coords) + "Z")
    return " ".join(d)


def lego_icon(key, S=ICON_S):
    """레고 부품 하나의 그림 → (SVG 조각(왼쪽 위가 0,0), 너비 px, 높이 px)"""
    g, extra, num = lego_shape(key)
    ends = [e for e in extra if e[0] == "end"]
    full = unary_union([g] + [e[1] for e in ends])
    x0, y0, x1, y1 = full.bounds
    pad_top = 16 if num else 0
    w, h = S * (x1 - x0), S * (y1 - y0) + pad_top
    fill, stroke, cname = LC.color_of(key)
    dash = ' stroke-dasharray="3 2"' if _unsure(key) else ""
    op = ' fill-opacity="0.55"' if _color_unsure(key) else ""

    def P_(geom, fl, st, sw=1.0, extra_attr=""):
        gx0, gy0, gx1, gy1 = geom.bounds
        return (f'<path d="{_geom_d(geom, S, S * (gx0 - x0), pad_top + S * (y1 - gy1))}" fill="{fl}" fill-rule="evenodd" '
                f'stroke="{st}" stroke-width="{sw}" stroke-linejoin="round"{extra_attr}/>')

    out = [P_(g, fill, stroke, 1.0, dash + op)]
    for kind, v in extra:
        if kind == "end":
            out.append(P_(v, fill, stroke, 1.0, dash + op))
        elif kind == "ring":
            out.append(f'<circle cx="{S * (0 - x0):.1f}" cy="{pad_top + S * (y1 - 0):.1f}" r="{S * v:.1f}" fill="none" stroke="{stroke}" stroke-width="0.8" stroke-dasharray="2 2"/>')
        elif kind == "axle_part":
            a, b = v
            out.append(f'<line x1="{S * (a - x0):.1f}" y1="{pad_top + S * (y1 - 0):.1f}" x2="{S * (b - x0):.1f}" y2="{pad_top + S * (y1 - 0):.1f}" stroke="{stroke}" stroke-width="0.8"/>')
        elif kind == "cross_end":
            # 축의 십자 단면을 왼쪽 끝에 작게, 길이 숫자는 크게 위에
            cy = pad_top + S * (y1 - 0)
            out.append(f'<line x1="{S * 1.2:.1f}" y1="{cy:.1f}" x2="{w - S * 1.2:.1f}" y2="{cy:.1f}" stroke="{stroke}" stroke-width="0.7"/>')
    if num:
        out.append(f'<text x="{w / 2:.1f}" y="13" text-anchor="middle" font-size="15" font-weight="bold" style="font-family:sans-serif;font-size:15px;font-weight:bold;fill:#111827;paint-order:stroke;stroke:#fff;stroke-width:3px">{num}</text>')
    if _unsure(key):
        out.append(f'<text x="{w - 2:.1f}" y="{pad_top + 10:.1f}" text-anchor="end" font-size="11" fill="#b91c1c" style="font-family:sans-serif;font-size:11px;font-weight:bold;fill:#b91c1c;paint-order:stroke;stroke:#fff;stroke-width:3px">?</text>')
    return "\n".join(out), w, h


PHOTO_BOX = (96.0, 60.0)   # 사진을 넣는 칸(너비, 높이 px)


def photo_path(key):
    """사용자 상자 사진(다른 작업에서 만듦): public/mm507/make/lego/키.png — 없으면 None"""
    p = os.path.join(MAKE_DIR, "lego", f"{key}.png")
    return p if os.path.exists(p) else None


def lego_photo(key):
    """사진이 있으면 (SVG 조각, 너비, 높이), 없으면 None. 그림 파일(fig/)에서 본 상대 경로 ../lego/키.png 로 건다.
    축은 사진 위에 길이 숫자를 크게 쓴다."""
    p = photo_path(key)
    if not p:
        return None
    try:
        from PIL import Image
        with Image.open(p) as im:
            iw, ih = im.size
    except Exception:
        return None
    sc = min(PHOTO_BOX[0] / iw, PHOTO_BOX[1] / ih)
    w, h = iw * sc, ih * sc
    _, _, num = lego_shape(key)
    out = [f'<image href="../lego/{key}.png" x="0" y="0" width="{w:.1f}" height="{h:.1f}" preserveAspectRatio="xMidYMid meet"/>']
    if num:   # 축은 사진 아래에 길이를 크게(8칸 축 사진이 4칸 축 사진과 같아 길이로 구분한다)
        out.append(f'<text x="{w / 2:.1f}" y="{h + 16:.1f}" text-anchor="middle" font-size="16" font-weight="bold" '
                   f'style="font-family:sans-serif;font-size:16px;font-weight:bold;fill:#b91c1c">{num}칸</text>')
        h += 20
    return "".join(out), w, h


def print_icon(geom, S=ICON_S):
    """출력 부품 그림(주황 빗금) → (SVG 조각, 너비, 높이). geom 이 None 이면 작은 네모"""
    if geom is None or geom.is_empty:
        geom = box(0, 0, 20, 12).buffer(2)
    x0, y0, x1, y1 = geom.bounds
    d = _geom_d(geom, S, 0, 0)
    out = (f'<path d="{d}" fill="{LC.PRINT_FILL}" fill-rule="evenodd" stroke="none"/>'
           f'<path d="{d}" fill="url(#hp)" fill-rule="evenodd" stroke="none"/>'
           f'<path d="{d}" fill="none" fill-rule="evenodd" stroke="{LC.PRINT_STROKE}" stroke-width="1"/>')
    return out, S * (x1 - x0), S * (y1 - y0)


def _tw(s, size):
    """글자 너비 어림(px)"""
    return sum(size * (1.0 if ord(ch) > 0x2000 else 0.58) for ch in s)


def icon_names(key):
    """이름 두 줄: 「9칸 빔」 「(검정)」. 확인 필요면 표시"""
    nm, col = LC.LEGO[key][0], LC.LEGO[key][1]
    l2 = f"({col}" + (", 색 확인 필요)" if _color_unsure(key) else ")")
    if _unsure(key) and not _color_unsure(key):
        l2 = f"({col}, 크기 확인 필요)" if "크기" in LC.LEGO[key][4] or "구멍 수" in LC.LEGO[key][4] or "길이" in LC.LEGO[key][4] else f"({col}, 확인 필요)"
    return [nm, l2]


def parts_grid(f, x, y, rows, width, title=None, S=ICON_S):
    """준비물 칸(레고 설명서 부품 칸처럼). rows: ("lego", 키, 개수글) / ("print", 이름, 개수글[, 평면 모양]) / ("buy", 이름, 개수글).
    width 픽셀 안에서 줄을 바꿔 늘어놓고, 그린 높이를 돌려준다. f.h 가 모자라면 늘린다."""
    yy = y
    if title:
        f.text(x, y, title, "t", "start", px=True)
        yy += 10
    cells = []
    for r in rows:
        kind, k, n = r[0], r[1], r[2]
        geom = r[3] if len(r) > 3 else None
        if kind == "lego":
            frag, w, h = lego_photo(k) or lego_icon(k, S)
            names = icon_names(k)
        elif kind == "print":
            frag, w, h = print_icon(geom, S)
            names = [k, "(출력, 주황 빗금)"]
        else:
            w, h = 44.0, 22.0
            frag = f'<rect x="0" y="0" width="{w}" height="{h}" rx="3" fill="#fff" stroke="{C["dim"]}" stroke-dasharray="3 2"/><text x="{w / 2}" y="14" text-anchor="middle" style="font-family:sans-serif;font-size:10px;fill:#475569">사서 씀</text>'
            names = [k]
        h = max(h, 20.0)   # 작은 부품도 「×개수」와 이름이 겹치지 않게
        cnt, memo = _count(n)
        if memo:
            names = names + [memo]
        cw = max(w + (8 + _tw(cnt, 13) if cnt else 0), max(_tw(s, 10) for s in names)) + 14
        ch = h + 6 + 12 * len(names) + 6
        cells.append((frag, w, h, cnt, names, cw, ch))
    cx, rowh = x, 0.0
    for frag, w, h, cnt, names, cw, ch in cells:
        if cx + cw > x + width and cx > x:
            cx, yy = x, yy + rowh + 6
            rowh = 0.0
        f.raw(f'<rect x="{cx:.1f}" y="{yy:.1f}" width="{cw - 6:.1f}" height="{ch:.1f}" rx="6" fill="#ffffff" stroke="#e2e8f0"/>')
        f.raw(f'<g transform="translate({cx + 4:.1f},{yy + 4:.1f})">{frag}</g>')
        if cnt:
            f.text(cx + 4 + w + 6, yy + 4 + max(h / 2 + 5, 14), cnt, "t", "start", px=True)
        for i, s in enumerate(names):
            f.text(cx + 4, yy + 4 + h + 14 + 12 * i, s, "n", "start", px=True)
        rowh = max(rowh, ch)
        cx += cw
    total = yy + rowh - y
    if y + total + 12 > f.h:
        f.h = y + total + 12
    return total


def _count(n):
    """「2개」→ ×2, 「1개(지레)」→ ×1 + 메모, 그 밖의 글은 메모로"""
    import re
    if n is None or n == "":
        return "", ""
    s = str(n)
    m = re.match(r"^(\d+(?:~\d+)?)개\s*(?:\((.*)\))?\s*(.*)$", s)
    if m:
        memo = (m.group(2) or "") + (m.group(3) or "")
        return f"×{m.group(1)}", memo
    return "", s


def write_lego_icons(out_dir=None, S=ICON_S):
    """페이지에서 쓰는 부품 그림: public/mm507/make/lego/키.svg (모두 같은 비율)"""
    out_dir = out_dir or os.path.join(MAKE_DIR, "lego")
    os.makedirs(out_dir, exist_ok=True)
    for key in LC.LEGO:
        frag, w, h = lego_icon(key, S)
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 {w + 4:.1f} {h + 4:.1f}" width="{w + 4:.0f}" height="{h + 4:.0f}" '
               f'role="img" aria-label="{LC.label(key)}"><title>{LC.label(key)}</title>\n{frag}\n</svg>\n')
        with open(os.path.join(out_dir, f"{key}.svg"), "w", encoding="utf-8") as fp:
            fp.write(svg)
    return out_dir


def write_print_icon(stl_name, geom, out_dir=None, S=ICON_S):
    """출력 부품 그림: public/mm507/make/lego/print-<STL 이름>.svg"""
    out_dir = out_dir or os.path.join(MAKE_DIR, "lego")
    os.makedirs(out_dir, exist_ok=True)
    frag, w, h = print_icon(geom, S)
    pat = (f'<defs><pattern id="hp" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">'
           f'<line x1="0" y1="0" x2="0" y2="6" stroke="{LC.PRINT_HATCH}" stroke-width="1.2"/></pattern></defs>')
    name = "print-" + stl_name.replace(".stl", ".svg")
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 {w + 4:.1f} {h + 4:.1f}" width="{w + 4:.0f}" height="{h + 4:.0f}">'
           f'{pat}\n{frag}\n</svg>\n')
    with open(os.path.join(out_dir, name), "w", encoding="utf-8") as fp:
        fp.write(svg)
    return name

__all__ = [n for n in dir() if not n.startswith("_")] + ["np", "Point", "Polygon", "box", "LineString", "unary_union", "affinity"]
