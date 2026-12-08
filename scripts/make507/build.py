# 507 직접 만들기 — STL 과 그림(SVG) 만들기.  python scripts/make507/build.py
# 결과: public/mm507/make/stl/*.stl, public/mm507/make/fig/*.svg
import math
import os
import sys

import manifold3d as mf
import numpy as np
import trimesh
from shapely import affinity
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import parts as P  # noqa: E402
import common as CM  # noqa: E402
import lego_colors as LC  # noqa: E402
from common import cross_section, polys  # noqa: E402,F401

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
MAKE_DIR = os.path.join(ROOT, "public", "mm507", "make")
STL_DIR = os.path.join(MAKE_DIR, "stl")
FIG_DIR = os.path.join(MAKE_DIR, "fig")
T = P.T
STUD = P.STUD


def rot(g, deg, cx=0.0, cy=0.0):
    return affinity.rotate(g, deg, origin=(cx, cy))


def mv(g, dx, dy):
    return affinity.translate(g, dx, dy)


# ═════════════════════════════ STL ═════════════════════════════
def solid(layers):
    """layers: [(평면 모양, z0, z1)] → 합친 Manifold"""
    return CM.layers(layers)


def write_manifold(name, m):
    # 아주 짧은 모서리(길이 0 에 가까운 것)를 없애야 STL 로 저장했다 읽어도 물 샐 틈 없는 겉면이 된다
    mesh = m.simplify(1e-4).to_mesh()
    tm = trimesh.Trimesh(vertices=np.asarray(mesh.vert_properties)[:, :3].astype(np.float64),
                         faces=np.asarray(mesh.tri_verts), process=False)
    path = os.path.join(STL_DIR, name)
    tm.export(path)
    return path


def write_stl(name, layers):
    return write_manifold(name, solid(layers))


def build_stls():
    """대표 5종과 시험 조각(구멍 치수: 십자 4.9×1.9, 둥근 5.1)"""
    os.makedirs(STL_DIR, exist_ok=True)
    base, top = P.geneva_driver()
    wheel, hub = P.geneva_wheel()
    jobs = [
        ("033-ellipse-gear.stl", [(P.ellipse_gear()[0], 0, T)]),
        ("068-driver.stl", [(base, 0, 3.0), (top, 3.0, T)]),
        ("068-wheel.stl", [(hub, 0, 3.4), (wheel, 3.4, T)]),
        ("091-tri-eccentric.stl", [(P.tri_eccentric()[0], 0, T)]),
        ("096-heart-cam.stl", [(P.heart_cam()[0], 0, T)]),
        ("138-three-lobe-cam.stl", [(P.tri_lobe_cam()[0], 0, T)]),
        ("000-test-bar.stl", [(P.test_bar(), 0, T)]),
    ]
    return [(write_stl(n, l), None) for n, l in jobs]


def build_common_stls():
    """공용 출력 부품 901~908"""
    os.makedirs(STL_DIR, exist_ok=True)
    return [(write_manifold(n, fn()), probe) for n, fn, probe in CM.stl_jobs()]


# ═════════════════════════════ SVG ═════════════════════════════
# 출력 부품은 모두 주황 + 빗금(lego_colors.PRINT_*), 레고 부품은 상자 속 실제 색(lego_colors.LEGO)
C = dict(
    ink="#1f2937", dim="#475569", part=LC.PRINT_FILL, part_s=LC.PRINT_STROKE,
    lego="#cbd5e1", lego_s="#475569", hole="#ffffff",
    axle="#111827", red="#dc2626", green="#15803d", back="#e2e8f0",
)

STYLE = f"""<style>
text{{font-family:sans-serif;fill:{C['ink']};paint-order:stroke;stroke:#ffffff;stroke-width:3.5px;stroke-linejoin:round}}
.t{{font-size:14px}} .s{{font-size:11px}} .h{{font-size:17px;font-weight:bold}} .n{{font-size:9.5px;fill:#334155}}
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


class Fig:
    """mm 좌표(위가 +y)를 SVG 픽셀로 바꿔 그린다."""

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

    def line(self, x0, y0, x1, y1, cls="dim", m0=False, m1=False, extra=""):
        X0, Y0 = self.xy(x0, y0)
        X1, Y1 = self.xy(x1, y1)
        mk = "ar" if cls == "arr" else "ad"
        ms = (f' marker-start="url(#{mk})"' if m0 else "") + (f' marker-end="url(#{mk})"' if m1 else "")
        self.out.append(f'<line x1="{X0:.1f}" y1="{Y0:.1f}" x2="{X1:.1f}" y2="{Y1:.1f}" class="{cls}"{ms}{extra}/>')

    def text(self, x, y, s, cls="t", anchor="middle", px=False, color=None):
        X, Y = (x, y) if px else self.xy(x, y)
        col = f' style="fill:{color}"' if color else ""
        self.out.append(f'<text x="{X:.1f}" y="{Y:.1f}" class="{cls}" text-anchor="{anchor}"{col}>{s}</text>')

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
        """준비물 표(픽셀 자리). rows: ("lego", 키, 개수) 또는 ("print", 이름, 개수) 또는 ("buy", 이름, 개수)
        색 견본과 색 이름 글을 함께 쓴다(색을 못 가려도 찾을 수 있게). 다 그린 높이를 돌려준다"""
        self.text(x, y, title, "t", "start", px=True)
        yy = y + 8
        for kind, k, n in rows:
            if kind == "lego":
                fill, stroke, _ = LC.color_of(k)
                self.raw(f'<rect x="{x:.1f}" y="{yy:.1f}" width="22" height="12" rx="2" fill="{fill}" stroke="{stroke}" stroke-width="1"/>')
                s = LC.label(k)
            elif kind == "print":
                self.raw(f'<rect x="{x:.1f}" y="{yy:.1f}" width="22" height="12" rx="2" fill="{LC.PRINT_FILL}" stroke="{LC.PRINT_STROKE}" stroke-width="1"/>')
                self.raw(f'<rect x="{x:.1f}" y="{yy:.1f}" width="22" height="12" rx="2" fill="url(#hp)"/>')
                s = f"{k}(출력, {LC.PRINT_NAME})"
            else:
                self.raw(f'<rect x="{x:.1f}" y="{yy:.1f}" width="22" height="12" rx="2" fill="#ffffff" stroke="{C["dim"]}" stroke-width="1" stroke-dasharray="3 2"/>')
                s = f"{k}(사서 씀)"
            self.text(x + 28, yy + 10, f"{s} {n}" if n else s, "s", "start", px=True)
            yy += 18
        return yy - y

    def save(self, name, title):
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w:.0f} {self.h:.0f}" '
               f'width="{self.w:.0f}" height="{self.h:.0f}" role="img" aria-label="{title}">\n'
               f'<title>{title}</title>\n{STYLE}\n<rect width="100%" height="100%" fill="#ffffff"/>\n'
               + "\n".join(self.out) + "\n</svg>\n")
        with open(os.path.join(FIG_DIR, name), "w", encoding="utf-8") as f:
            f.write(svg)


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


def frame(nx, ny, x0=0.0, y0=0.0):
    """nx×ny 열린 틀(테두리에만 구멍). 왼쪽 아래 구멍이 (x0,y0). (모양, 아랫변 구멍들, 왼변 구멍들)"""
    W, H = (nx - 1) * STUD, (ny - 1) * STUD
    outer = box(0, 0, W, H).buffer(3.6, 32, join_style=1)
    inner = box(3.6, 3.6, W - 3.6, H - 3.6)
    holes = []
    for i in range(nx):
        holes += [Point(i * STUD, 0).buffer(2.4, 24), Point(i * STUD, H).buffer(2.4, 24)]
    for j in range(1, ny - 1):
        holes += [Point(0, j * STUD).buffer(2.4, 24), Point(W, j * STUD).buffer(2.4, 24)]
    g = mv(outer.difference(inner).difference(unary_union(holes)), x0, y0)
    bottom = [(x0 + i * STUD, y0) for i in range(nx)]
    left = [(x0, y0 + j * STUD) for j in range(ny)]
    right = [(x0 + W, y0 + j * STUD) for j in range(ny)]
    top = [(x0 + i * STUD, y0 + H) for i in range(nx)]
    return g, bottom, left, right, top


def draw_lego(f, g, key, op=1.0):
    f.lego(g, key, op)


def hole_numbers(f, pts, dx=0.0, dy=-5.6, every=1, start=1):
    for i, (x, y) in enumerate(pts):
        if (i + start) % every == 0 or i == 0 or i == len(pts) - 1:
            X, Y = f.xy(x + dx, y + dy)
            f.text(X, Y + 3.5, str(i + start), "n", px=True)


def cross_mark(f, x, y, ln=P.AX_LEN, w=P.AX_W):
    f.path(P.cross_hole(x, y, ln, w), "#ffffff", C["red"], 1.6)


# ═════════════════════════════ 그림들 ═════════════════════════════
def fig_000():
    f = Fig(560, 352)
    f.at(70, 150, 9.0)
    f.text(20, 32, "공차 시험 조각 — 먼저 한 개 뽑아 맞는 구멍을 고른다", "h", "start", px=True)
    f.text(f.xy(8, 0)[0], 66, "1~3: 십자 축 구멍(날개 길이×폭)", "s", px=True)
    f.text(f.xy(32, 0)[0], 66, "4~6: 둥근 핀 구멍(지름)", "s", px=True)
    f.printed(P.test_bar(), sw=1.4)
    for i, (x, k, lab, ln, w) in enumerate(P.TEST_HOLES):
        if k == "cross":
            f.path(P.cross_hole(x, 0, ln, w), "none", C["red"], 1.4)
        f.text(x, 6.6, lab, "s")
        f.text(x, -8.6, f"{i + 1}", "t")
    f.dimension(-5, -11.5, 45, -11.5, "전체 50 mm · 폭 10 mm · 두께 7.8 mm · 구멍 간격 8 mm", (0, 17))
    f.text(20, 305, "축이 손으로 밀어 꼭 끼면서 빠지지 않는 십자 구멍, 핀이 부드럽게 도는 둥근 구멍의 크기를 적어 둔다.", "s", "start", px=True)
    f.text(20, 322, "윗변의 작은 홈 쪽이 1번이다.", "s", "start", px=True)
    f.text(20, 340, "우리 교실 프린터에서는 1번(4.9×1.9)·6번(Ø5.1)이 맞았다 → 모든 STL 이 이 크기다.", "s", "start", px=True, color=C["red"])
    f.save("000-parts.svg", "공차 시험 조각 부품 그림")


def fig_033_parts():
    f = Fig(760, 538)
    f.at(420, 260, 7.0)
    f.text(20, 32, "033 타원 기어 — 같은 것 2개 뽑기", "h", "start", px=True)
    a, b, c = P.ELL_A, P.ELL_B, P.ELL_C
    g, _ = P.ellipse_gear()
    f.printed(g)
    t = np.linspace(0, 2 * math.pi, 300)
    pitch = Polygon(np.c_[a * np.cos(t) - c, b * np.sin(t)])
    f.path(pitch, "none", C["part_s"], 0.8, dash="4 3")
    cross_mark(f, 0, 0)
    f.label(0, -2.5, 18, -10, "십자 구멍 = 초점(축)", "start")
    f.label(a - c + 1.2, 0, 18, 6, "뾰족한 쪽", "start")
    f.label(-a - c - 1.2, 0, -33, 6, "넓은 쪽", "end")
    f.label(-2 * STUD, -2.5, -33, -12, "둥근 구멍 Ø5.1 2개", "end")
    f.text(-33, -14.6, "(가볍게, 핀 꽂아 표시)", "s", "end")
    for x in (-a - c, 0, a - c):
        f.line(x, 3 if x == 0 else 1, x, 24.5, "lead")
    f.dimension(0, 23, a - c, 23, "12", (0, -6))
    f.dimension(-a - c, 23, 0, 23, "28", (0, -6))
    f.line(-a - c, -1, -a - c, -24.5, "lead")
    f.line(a - c, -1, a - c, -24.5, "lead")
    f.dimension(-a - c, -23, a - c, -23, "피치 긴 지름 40", (0, 16))
    f.text(20, 482, f"이 {P.ELL_N}개 · 피치 곡선(점선): 긴 반지름 20, 짧은 반지름 {b:.1f}, 초점 사이 16(왼쪽 둥근 구멍 자리가 다른 초점) · 두께 7.8 mm", "s", "start", px=True)
    f.text(20, 500, "두 기어를 초점에 꽂고 축 사이를 40 mm(빔 5칸) 두면 늘 맞닿아 구른다.", "s", "start", px=True)
    f.text(20, 518, "출력 부품은 주황 빗금으로 그린다. 십자 구멍 4.9×1.9, 둥근 구멍 Ø5.1.", "s", "start", px=True)
    f.save("033-parts.svg", "033 타원 기어 부품 그림")


def fig_033_asm():
    f = Fig(780, 500)
    f.at(175, 200, 4.4)
    f.text(20, 32, "033 타원 기어 조립 — 15칸 빔 3번·8번 구멍", "h", "start", px=True)
    bm, pts = beam(15)
    draw_lego(f, bm, "beam15")
    g, _ = P.ellipse_gear()
    x1, x2 = pts[2][0], pts[7][0]
    f.printed(mv(g, x1, 0), 0.8)
    f.printed(mv(g, x2, 0), 0.8, "hp2")
    f.axle(x1, 0, key="axle3")
    f.axle(x2, 0, key="axle3")
    hole_numbers(f, pts, dy=-6.0)
    f.dimension(x1, 25, x2, 25, "축 사이 40 mm = 5칸", (0, -6))
    f.label(x1 + 11, 0, x1 + 4, -30, "왼쪽: 뾰족한 쪽이 오른쪽", "end")
    f.label(x2 - 26, -6, x2 + 2, -30, "오른쪽: 넓은 쪽이 왼쪽", "start")
    f.arc_arrow(x1, 0, 31, 150, 210)
    f.text(x1 - 34, 13, "고르게 돌림", "s", "end")
    f.arc_arrow(x2, 0, 31, 30, -30)
    f.text(x2 + 34, 13, "빨라졌다 느려졌다", "s", "start")
    f.label(pts[14][0] + 3.6, 0, pts[14][0] - 4, -22, "15칸 빔(검정)", "start")
    f.text(20, 372, "1) 15칸 빔(검정) 3번·8번 구멍에 3칸 축(노랑)을 꽂는다.  2) 두 기어를 십자 구멍(초점)에 끼워 맞대고 부시(연회색)로 막는다.", "s", "start", px=True)
    f.text(20, 390, "3) 한 축을 고르게 돌리면 다른 축은 한 바퀴 동안 한 번 빨라졌다 느려진다.", "s", "start", px=True)
    f.table(20, 418, [("lego", "beam15", "1개"), ("lego", "axle3", "2개"), ("lego", "bush", "2개")])
    f.table(400, 418, [("print", "타원 기어", "2개")], title="뽑을 것")
    f.save("033-assembly.svg", "033 타원 기어 조립 그림")


def fig_068_parts():
    f = Fig(800, 545)
    f.text(20, 32, "068 한 톱니 간헐 기어 — 구동 바퀴 1개, 10홈 바퀴 1개", "h", "start", px=True)
    base, top = P.geneva_driver()
    wheel, hub = P.geneva_wheel()
    R = P.GV_A + 3.2
    # 구동 바퀴 (윗면)
    f.at(190, 200, 6.0)
    f.printed(base)
    f.printed(top, hatch="hp2", sw=1.6)
    cross_mark(f, 0, 0)
    f.label(P.GV_A, 1.5, 17, 18, "핀 Ø4", "start")
    f.label(-4, 3, -14, 18, "잠금 원판", "end")
    f.label(-9, -8, -14, -18, "바닥판 Ø26", "end")
    f.text(0, -23.5, "구동 바퀴(윗면)", "t")
    # 구동 바퀴 옆모습
    f.at(190, 420, 6.0)
    f.printed(box(-R, 0, R, 3.0))
    f.printed(box(-P.GV_Z, 3.0, P.GV_Z, T), hatch="hp2", sw=1.6)
    f.printed(box(P.GV_A - 2, 3.0, P.GV_A + 2, T), hatch="hp2", sw=1.6)
    f.dimension(R + 2.5, 0, R + 2.5, 3.0, "3", (10, 4))
    f.dimension(R + 2.5, 3.0, R + 2.5, T, "4.8", (16, 4))
    f.text(0, -6, "옆모습: 바닥판 위에 잠금 원판과 핀", "s")
    # 홈 바퀴
    f.at(560, 250, 4.4)
    f.printed(wheel)
    f.path(Point(0, 0).buffer(6.0, 48), "none", C["part_s"], 1.0, dash="3 2")
    cross_mark(f, 0, 0)
    f.dimension(-P.GV_RW, -32, P.GV_RW, -32, f"지름 {2 * P.GV_RW:.1f}", (0, 15))
    f.line(-P.GV_RW, -2, -P.GV_RW, -33.5, "lead")
    f.line(P.GV_RW, -2, P.GV_RW, -33.5, "lead")
    f.label(P.GV_RW - 4, 0, 34, 12, "홈 10개", "start")
    hx, hy = math.cos(math.radians(-18)) * 24.0, math.sin(math.radians(-18)) * 24.0
    f.label(hx, hy, 34, -12, "오목한 곳", "start")
    rx, ry = 16 * math.cos(math.radians(18)), 16 * math.sin(math.radians(18))
    f.label(rx, ry, 4, 34, "표시 구멍(도는 것이 보이게)", "start")
    f.label(-4.2, -4.2, -30, -20, "볼록한 가운데(뒷면)", "end")
    # 홈 바퀴 옆모습
    f.at(560, 470, 4.4)
    f.printed(box(-6, 0, 6, 3.4))
    f.printed(box(-P.GV_RW, 3.4, P.GV_RW, T))
    f.dimension(P.GV_RW + 3, 0, P.GV_RW + 3, 3.4, "3.4", (16, 4))
    f.dimension(P.GV_RW + 3, 3.4, P.GV_RW + 3, T, "4.4", (16, 4))
    f.text(0, -5.5, "옆모습: 볼록한 가운데가 빔 쪽", "s")
    f.text(20, 532, "두께는 둘 다 7.8 mm. 잠금 원판이 홈 바퀴의 오목한 곳에 들어가 있는 동안 홈 바퀴는 돌지 못한다.", "s", "start", px=True)
    f.save("068-parts.svg", "068 한 톱니 간헐 기어 부품 그림")


def _geneva_scene(f, al_deg, title, note):
    base, top = P.geneva_driver()
    wheel, hub = P.geneva_wheel()
    bm, pts = beam(9)
    draw_lego(f, bm, "beam9")
    x1, y1 = pts[2]
    x2 = pts[6][0]
    al = math.radians(al_deg)
    be = -P.geneva_wheel_angle(al) + math.pi
    f.path(mv(Point(0, 0).buffer(6.0, 48), x2, 0), "none", C["part_s"], 0.9, dash="3 2")
    f.printed(mv(rot(base, al_deg), x1, 0), sw=1.1)
    f.printed(mv(rot(wheel, math.degrees(be)), x2, 0), 0.9, "hp2", 1.1)
    f.printed(mv(rot(top, al_deg), x1, 0), sw=1.6)
    f.axle(x1, 0, al_deg, key="axle3")
    f.axle(x2, 0, math.degrees(be), key="axle3")
    hole_numbers(f, pts, dy=-5.4)
    f.arc_arrow(x1, 0, 16.5, 95, 165)
    X, _ = f.xy(x2 - 14, 0)
    f.text(X, f.oy - f.s * 38, title, "t", px=True)
    f.text(X, f.oy + f.s * 40, note, "s", px=True)


def fig_068_asm():
    f = Fig(800, 540)
    f.text(20, 32, "068 조립 — 빔 3번 구멍에 구동 바퀴, 7번 구멍에 홈 바퀴(축 사이 32 mm = 4칸)", "h", "start", px=True)
    f.at(110, 225, 4.0)
    _geneva_scene(f, 180, "잠긴 자세", "잠금 원판이 오목한 곳을 막아 홈 바퀴가 못 돈다")
    f.label(16 - 6, 6, -10, 27, "구동 바퀴", "start")
    f.label(48 + 10, 20, 62, 30, "홈 바퀴", "start")
    f.at(470, 225, 4.0)
    _geneva_scene(f, 0, "넘기는 자세", "핀이 홈에 들어가 홈 바퀴를 한 칸(36°) 넘긴다")
    f.label(16 + P.GV_A, -1, 6, -28, "핀", "end")
    f.text(20, 422, "1) 9칸 빔(진회색) 3번·7번 구멍에 3칸 축(노랑)을 꽂는다.  2) 3번에 구동 바퀴(바닥판이 빔 쪽), 7번에 홈 바퀴(볼록한 가운데가 빔 쪽).", "s", "start", px=True)
    f.text(20, 440, "3) 바깥에 부시(연회색)를 끼워 막는다.  구동 바퀴를 한 바퀴 돌리면 홈 바퀴는 한 칸만 돌고 나머지 동안은 잠겨 있다.", "s", "start", px=True)
    f.table(20, 468, [("lego", "beam9", "1개"), ("lego", "axle3", "2개"), ("lego", "bush", "2개")])
    f.table(400, 468, [("print", "구동 바퀴", "1개"), ("print", "10홈 바퀴", "1개")], title="뽑을 것")
    f.save("068-assembly.svg", "068 한 톱니 간헐 기어 조립 그림")


def fig_091_parts():
    f = Fig(560, 380)
    f.at(250, 210, 8.0)
    f.text(20, 32, "091 삼각 편심 — 1개 뽑기", "h", "start", px=True)
    g, body = P.tri_eccentric()
    f.printed(g, sw=1.3)
    cross_mark(f, 0, 0)
    x0, y0, x1, y1 = body.bounds
    f.line(x0 - 3, y0, x1 + 3, y0, "lead")
    f.line(x0 - 3, y1, x1 + 3, y1, "lead")
    f.dimension(x1 + 2, y0, x1 + 2, y1, f"폭 {y1 - y0:.1f}", (30, 4))
    f.label(0, -2.5, -14, -9, "십자 구멍(한 모서리)", "end")
    f.text(20, 330, f"정삼각형 변 {P.TRI_S} mm 의 뢸로 삼각형을 {P.TRI_R:.0f} mm 둥글게 키운 모양: 어느 방향으로 재도 폭이 {P.TRI_S + 2 * P.TRI_R:.1f} mm.", "s", "start", px=True)
    f.text(20, 348, "그래서 5×7 틀 안(높이 약 24~25 mm)에서 틈 0.4~1.2 mm 를 두고 돌고, 틀은 위아래로만 움직인다.", "s", "start", px=True)
    f.text(20, 366, "두께 7.8 mm.", "s", "start", px=True)
    f.save("091-parts.svg", "091 삼각 편심 부품 그림")


def _tri_scene(f, deg, title):
    g, body = P.tri_eccentric()
    cam = rot(g, deg)
    cb = rot(body, deg)
    lo = cb.bounds[1]
    # 뒤 받침 빔(가로 9칸, 가운데 5번 구멍에 축)
    bk, bpts = beam(9, -32, 0)
    f.lego(bk, "beam9", 0.35, 0.9, dash="4 2")
    # 안내 빔(세로 7칸) 양쪽
    for xg in (-32, 32):
        gb, gp = beam(7, xg, -24, 90)
        draw_lego(f, gb, "beam7")
    # 틀: 아랫변 안쪽 면이 편심 맨 아래에 얹힘
    fy = lo - 3.6
    fr, bot, left, right, top = frame(7, 5, -24, fy)
    f.lego(fr, "frame5x7", 0.9)
    f.printed(cam)
    f.axle(0, 0, deg, key="axle3")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 34, title, "t", px=True)
    return fy


def fig_091_asm():
    f = Fig(800, 560)
    f.text(20, 32, "091 조립 — 축에 삼각 편심, 그 둘레에 5×7 틀, 틀 양옆에 안내 빔", "h", "start", px=True)
    f.at(220, 225, 3.6)
    _tri_scene(f, 60, "올라가 쉼")
    f.label(-16, 27.4, -30, 44, "5×7 틀(검정)", "start")
    f.label(-32, -18, -36, -40, "7칸 안내 빔(하늘색)", "middle")
    f.label(20, 0, 10, -45, "9칸 받침 빔(진회색, 뒤)", "start")
    f.at(560, 225, 3.6)
    _tri_scene(f, 240, "내려와 쉼")
    f.label(4, -8, 22, -40, "삼각 편심", "start")
    f.line(46, -8, 46, 8, "arr", True, True)
    f.text(50, 0, "위아래로만", "s", "start")
    f.text(20, 424, "1) 9칸 받침 빔(진회색) 5번 구멍에 3칸 축(노랑), 양 끝 1번·9번 구멍에 7칸 안내 빔(하늘색) 가운데 4번 구멍을 핀(검정)으로.", "s", "start", px=True)
    f.text(20, 442, "2) 축에 삼각 편심을 끼우고 5×7 틀(검정)을 씌운다.  3) 축을 고르게 돌리면 틀이 올라가 쉬고, 내려와 쉰다(한 바퀴에 오르내림 13.6 mm).", "s", "start", px=True)
    f.table(20, 470, [("lego", "beam9", "1개"), ("lego", "beam7", "2개"), ("lego", "frame5x7", "1개"), ("lego", "axle3", "1개")])
    f.table(400, 470, [("lego", "pin", "2개"), ("print", "삼각 편심", "1개")], title="")
    f.save("091-assembly.svg", "091 삼각 편심 조립 그림")


def fig_cam_parts(name, title, g, body, notes, rmin, rmax, extra=None):
    f = Fig(640, 430)
    f.at(330, 210, 6.0)
    f.text(20, 32, title, "h", "start", px=True)
    f.printed(g, sw=1.3)
    cross_mark(f, 0, 0)
    f.path(Point(0, 0).buffer(rmin, 96), "none", C["dim"], 0.8, dash="3 3")
    f.label(0, 2.5, 20, 24, "십자 구멍(축)", "start")
    if extra:
        extra(f)
    for i, s in enumerate(notes):
        f.text(20, 392 + 18 * i, s, "s", "start", px=True)
    f.save(name, title)


def fig_096_parts():
    g, body = P.heart_cam()

    def extra(f):
        f.dimension(0, 0, 0, -P.HEART_R0, "10", (12, 0))
        r = P.HEART_R0 + P.HEART_LIFT
        f.line(0, 3, 0, 23, "lead")
        f.line(-r, 1, -r, 23, "lead")
        f.dimension(0, 21.5, -r, 21.5, "26", (0, -6))
        f.label(-2 * STUD, -2.5, -22, -24, "둥근 구멍 Ø5.1(표시)", "end")
        f.label(P.HEART_R0 + 0.3, 0, 20, -10, "가장 낮은 곳", "start")
        f.label(-r - 0.3, 0, -30, 12, "가장 높은 곳", "end")

    fig_cam_parts("096-parts.svg", "096 하트 캠 — 1개 뽑기", g, body,
                  ["반지름이 10 mm 에서 26 mm 까지 반 바퀴 동안 고르게 늘고, 나머지 반 바퀴에 고르게 준다(오름 16 mm).",
                   "점선 원: 가장 작은 반지름. 두께 7.8 mm."], P.HEART_R0, P.HEART_R0 + P.HEART_LIFT, extra)


def fig_138_parts():
    g, body = P.tri_lobe_cam()
    rf = lambda t: 16.0 + 5.0 * math.cos(3 * t) + 1.5 * math.cos(t)  # noqa: E731
    rmin = min(rf(t) for t in np.linspace(0, 2 * math.pi, 3600))

    def extra(f):
        f.dimension(0, 0, rf(0), 0, "22.5", (0, -6))
        f.label(rf(2 * math.pi / 3) * math.cos(2 * math.pi / 3), rf(2 * math.pi / 3) * math.sin(2 * math.pi / 3), -24, 26, "날(20.3)", "end")
        f.label(-rmin, 0, -30, -4, f"가장 낮은 곳({rmin:.1f})", "end")

    fig_cam_parts("138-parts.svg", "138 세 날 캠 — 1개 뽑기", g, body,
                  [f"날이 3개(한 날이 조금 더 크다). 반지름 {rmin:.1f}~22.5 mm. 한 바퀴에 세 번 오르내린다.",
                   "점선 원: 가장 작은 반지름. 두께 7.8 mm."], rmin, 22.5, extra)


def follower_angle(cam_body, px, py, start=-40.0):
    """(px,py) 에 핀으로 단 9칸 빔이 캠 위에 얹힐 때의 각(도): 빔이 캠에 닿지 않는 가장 낮은 각"""
    strip = LineString([(0, 0), (64, 0)]).buffer(3.6, 32)
    lo, hi = start, 40.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if mv(rot(strip, mid, 0, 0), px, py).intersection(cam_body).area > 1e-5:
            lo = mid
        else:
            hi = mid
    return hi


def fig_cam_asm(name, title, cam_fn, steps, note, print_name):
    f = Fig(680, 720)
    f.at(130, 417, 3.0)
    f.text(20, 32, title, "h", "start", px=True)
    fr, bot, left, right, top = frame(11, 15)
    draw_lego(f, fr, "frame11x15", 0.95)
    hole_numbers(f, bot, dy=-6.2)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    cx, cy = bot[5]
    px, py = left[4]
    g, body = cam_fn()
    angs = [(follower_angle(mv(rot(body, d), cx, cy), px, py), d) for d in range(0, 360, 4)]
    lo_a, lo_d = min(angs)
    hi_a, hi_d = max(angs)
    show_d = (lo_d + hi_d) / 2 if abs(hi_d - lo_d) < 180 else (lo_d + hi_d) / 2 + 180
    show_a = follower_angle(mv(rot(body, show_d), cx, cy), px, py)
    bm, _ = beam(9)
    for a_ in (lo_a, hi_a):
        f.path(mv(rot(bm, a_, 0, 0), px, py), "none", C["lego_s"], 1.0, dash="4 3")
    f.printed(mv(rot(g, show_d), cx, cy), 0.95)
    f.axle(cx, cy, show_d, key="axle3")
    f.lego(mv(rot(bm, show_a, 0, 0), px, py), "beam9", 0.92, 1.2)
    f.lego(Point(px, py).buffer(2.4), "pin_free", 1.0, 1.0)
    tlo = (px + 64 * math.cos(math.radians(lo_a)), py + 64 * math.sin(math.radians(lo_a)))
    thi = (px + 64 * math.cos(math.radians(hi_a)), py + 64 * math.sin(math.radians(hi_a)))
    ax = max(tlo[0], thi[0]) + 6
    f.line(ax, tlo[1], ax, thi[1], "arr", True, True)
    my = (tlo[1] + thi[1]) / 2
    f.line(ax + 1, my, 90, my, "lead")
    f.text(91, my - 1.2, f"빔 끝이 {thi[1] - tlo[1]:.0f} mm 오르내림", "s", "start")
    f.label(px + 1.5, py + 1.5, 12, 60, "왼변 5번 구멍: 핀(연회색, 마찰 없음)", "start")
    f.label(cx, cy, 92, -14, "아랫변 6번 구멍: 캠 축", "start")
    bx = px + 50 * math.cos(math.radians(show_a))
    by = py + 50 * math.sin(math.radians(show_a))
    f.label(bx, by + 3.0, 92, 46, "9칸 빔(진회색, 지레)", "start")
    f.label(83.4, 92, 92, 100, "11×15 틀(하늘색, 세움)", "start")
    f.arc_arrow(cx, cy, 29, 200, 250)
    for i, s in enumerate(steps):
        f.text(20, 528 + 18 * i, s, "s", "start", px=True)
    f.text(20, 528 + 18 * len(steps), note, "s", "start", px=True, color=C["red"])
    y0 = 528 + 18 * len(steps) + 30
    f.table(20, y0, [("lego", "frame11x15", "1개"), ("lego", "beam9", "1개"), ("lego", "beam7", "2개(다리)"), ("lego", "axle3", "1개")])
    f.table(360, y0, [("lego", "pin_free", "1개"), ("lego", "pin", "4개"), ("lego", "bush", "1개"), ("print", print_name, "1개")], title="")
    f.save(name, title)


def fig_096_asm():
    fig_cam_asm("096-assembly.svg", "096 조립 — 11×15 틀, 캠 축, 9칸 빔 지레", P.heart_cam,
                ["1) 11×15 틀(하늘색)을 세우고 아랫변 6번 구멍에 3칸 축(노랑), 왼변 5번 구멍에 마찰 없는 핀(연회색)을 꽂는다.",
                 "2) 축에 하트 캠을 끼우고 부시로 막는다. 9칸 빔(진회색) 1번 구멍을 핀에 달아 캠 위에 얹는다.",
                 "3) 캠을 고르게 돌리면 빔 끝이 같은 빠르기로 올라갔다 내려온다(점선: 가장 낮을 때·높을 때)."],
                "캠이 틀 아래로 22 mm 나오므로 7칸 빔(하늘색) 두 개를 틀 뒤 양옆 1·2번 구멍에 핀(검정)으로 달아 다리로 쓴다.",
                "하트 캠")


def fig_138_asm():
    fig_cam_asm("138-assembly.svg", "138 조립 — 096 과 같은 받침에 세 날 캠", P.tri_lobe_cam,
                ["1) 096 받침을 그대로 쓴다: 11×15 틀(하늘색) 아랫변 6번 구멍에 3칸 축(노랑), 왼변 5번 구멍에 마찰 없는 핀(연회색).",
                 "2) 하트 캠 대신 세 날 캠을 끼우고 9칸 빔(진회색)을 그 위에 얹는다.",
                 "3) 한 바퀴에 빔이 세 번, 고르지 않은 빠르기로 오르내린다."],
                "캠이 틀 아래로 19 mm 나오므로 7칸 빔(하늘색) 두 개를 틀 뒤 양옆 1·2번 구멍에 핀(검정)으로 달아 다리로 쓴다.",
                "세 날 캠")


# ═════════════════════════════ 공용 출력 부품 901~908 그림 ═════════════════════════════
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
    return unary_union([Polygon(c).buffer(0) for c in m.project().to_polygons() if len(c) >= 3])


def axle_side(f, x0, y0, n, key, deg=0.0):
    """축 옆모습: (x0,y0)에서 deg 방향으로 n 칸"""
    L = n * STUD - 0.2
    g = rot(box(0, -2.4, L, 2.4), deg, 0, 0)
    f.lego(mv(g, x0, y0), key, 1.0, 1.0)


def notes(f, y, lines, color=None):
    for i, s in enumerate(lines):
        f.text(20, y + 18 * i, s, "s", "start", px=True, color=color)
    return y + 18 * len(lines)


def fig_901():
    f = Fig(800, 580)
    f.text(20, 32, "901 도르래(홈 바퀴) — 작은 것(바깥 지름 16)·큰 것(32)", "h", "start", px=True)
    for kind, (ox, s) in (("small", (115, 6.0)), ("big", (345, 4.5))):
        R = CM.PUL_R[kind]
        f.at(ox, 190, s)
        f.printed(Point(0, 0).buffer(R, 128).difference(CM.pulley_holes(kind)))
        f.path(Point(0, 0).buffer(R - CM.PUL_DEPTH, 128), "none", C["part_s"], 0.9, dash="3 2")
        cross_mark(f, 0, 0)
        f.line(-R, -2, -R, -R - 6, "lead")
        f.line(R, -2, R, -R - 6, "lead")
        f.dimension(-R, -R - 4.5, R, -R - 4.5, f"바깥 지름 {2 * R:.0f}", (0, 15))
        f.text(f.xy(0, 0)[0], f.xy(0, -R - 4.5)[1] + 38, "작은 것" if kind == "small" else "큰 것", "t", px=True)
    f.at(345, 190, 4.5)
    f.label(STUD + 1.8, 1.8, 13, 23, "핀 구멍 Ø5.1 4개", "start")
    f.text(345 + 4.5 * 13 + 4, 190 - 4.5 * 23 + 20, "(가운데에서 8 mm)", "s", "start", px=True)
    f.at(115, 190, 6.0)
    f.label(1.0, 1.2, -6, 15, "십자 구멍", "end")
    # 큰 것 자른 모습
    R = CM.PUL_R["big"]
    f.at(590, 215, 5.2)
    prof = CM.pulley_profile(R)
    sec = unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))])
    cut = unary_union([box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, T + 1)] +
                      [box(x - P.PIN_D / 2, -1, x + P.PIN_D / 2, T + 1) for x in (STUD, -STUD)])
    f.printed(sec.difference(cut))
    f.text(0, T + 6.5, "큰 것을 가운데로 자른 모습", "t")
    zb = CM.PUL_LIP + CM.PUL_DEPTH + CM.PUL_FLAT / 2
    for sx in (1, -1):
        f.path(Point(sx * (R - CM.PUL_DEPTH + 0.6), zb).buffer(0.6, 16), "#6b4f2a", "#3b2a14", 0.8)
    f.label(R - 0.85, CM.PUL_LIP + CM.PUL_DEPTH + CM.PUL_FLAT + 0.85, R + 2, T + 3, "홈 벽 45°", "start")
    f.label(-R + 0.3, T - 1.0, -R - 2, T + 3, "테 두께 2", "end")
    f.label(-(R - CM.PUL_DEPTH + 0.6), zb - 0.6, -R + 6, -5.5, "끈(지름 1~1.5)", "start")
    f.dimension(R + 2.2, 0, R + 2.2, T, "7.8", (14, 4))
    f.line(R - CM.PUL_DEPTH, zb, R + 0.5, zb, "lead")
    f.text(R - 4.5, -3.2, "홈 깊이 1.7", "s")
    y = notes(f, 380, [
        "뽑는 법: 바닥에 눕혀 한 번에 뽑는다. 홈 벽이 45° 라 지지대가 필요 없다(채움 20%면 된다).",
        "반쪽 둘을 붙이는 방식도 생각했지만, 붙인 자리가 조금만 어긋나도 끈이 걸리고 풀칠이 번거로워 한 조각으로 했다.",
        "홈 양옆 테는 2 mm 로 두껍게 해 끈이 당겨도 깨지지 않게 했다. 홈 바닥 지름: 작은 것 12.6, 큰 것 28.6.",
    ])
    f.table(20, y + 22, [("lego", "axle3", "도르래마다 1개"), ("lego", "bush", "1~2개"), ("lego", "half_bush", "필요한 만큼")],
            title="함께 쓰는 레고")
    h = f.table(420, y + 22, [("print", "작은 도르래", "필요한 만큼"), ("print", "큰 도르래", "필요한 만큼"), ("buy", "끈", "")],
                title="뽑을 것·살 것")
    f.h = y + 22 + h + 14
    f.save("901-parts.svg", "901 도르래 부품 그림")


def fig_903():
    f = Fig(820, 700)
    f.text(20, 32, f"903 웜과 웜 기어 — 축 사이 {CM.WM_A:.0f} mm(= 2칸), 웜 한 바퀴에 웜 기어 한 이({CM.WM_Z}:1)", "h", "start", px=True)
    wheel = CM.worm_wheel()
    worm = CM.worm_full()
    f.at(300, 330, 6.5)
    axle_side(f, -20, CM.WM_A, 5, "axle5", 0)
    f.printed(man_slice(wheel, T / 2))
    f.printed(man_project(CM.worm_place(worm, 0.0)), 1.0, "hp2")
    f.axle(0, 0, key="axle3")
    f.line(0, 0, 0, CM.WM_A, "dim", True, True)
    f.text(1.2, CM.WM_A / 2 - 4.5, "16", "t", "start")
    f.label(-9.5, -4, -18, -14, "웜 기어(이 20개, 모듈 1)", "end")
    f.label(5.5, CM.WM_A + 6.3, 9, 27, "웜(한 줄 나사, 피치 3.14)", "start")
    f.label(-18, CM.WM_A + 2.4, -22, 27, "5칸 축(연회색)", "end")
    f.label(1.2, -1.2, 9, -16, "3칸 축(노랑)", "start")
    f.text(0, -21.5, "위에서 본 맞물림: 두 축은 직각, 서로 다른 높이", "s")
    # 웜 반쪽(자른 면)
    sec = man_slice(worm, CM.WM_LEN / 2)
    up = sec.intersection(box(-20, 0, 20, 20))
    dn = rot(sec.intersection(box(-20, -20, 20, 0)), 180)
    f.at(630, 200, 9.0)
    f.printed(mv(up, -9, 0))
    f.printed(mv(dn, 9, 0), 1.0, "hp2")
    f.line(-18, 0, 18, 0, "dim")
    f.text(0, -2.6, "프린터 바닥", "s")
    f.text(0, 10.4, "웜을 반으로 가른 두 조각(끝에서 본 모습)", "t")
    f.label(-9, 1.2, -16, 7, "45° 돌린 십자 홈", "end")
    y = notes(f, 510, [
        "뽑는 법: 웜은 반으로 가른 두 조각을 자른 면이 바닥에 오게 눕혀 뽑는다. 산이 바깥으로 갈수록 좁아 처지는 곳이 없다.",
        "(통째로 세우면 나사산 아랫면이 70° 로 처져 지지대가 필요하다.)",
        "두 조각을 축에 끼워 십자 홈을 맞추고, 양 끝을 책상에 세워 가지런히 한 뒤 자른 면에만 순간접착제를 얇게 바른다.",
        "끝의 작은 홈이 같은 쪽이어야 산이 이어진다.",
        "웜 기어는 웜 모양 칼로 깎은 모양이라 이가 웜을 따라 살짝 오목하다. 눕혀서 지지대 없이 뽑는다(가장 처진 면 34°).",
        "웜을 돌려야 웜 기어가 돈다. 웜 기어를 돌려서는 웜이 돌지 않는다(멈춤 장치 노릇).",
    ])
    f.table(20, y + 20, [("lego", "axle5", "웜 축 1개"), ("lego", "axle3", "웜 기어 축 1개"), ("lego", "bush", "3~4개")],
            title="함께 쓰는 레고")
    h = f.table(420, y + 20, [("print", "웜 반쪽 두 조각", "한 벌"), ("print", "웜 기어", "1개"), ("buy", "순간접착제", "")],
                title="뽑을 것·살 것")
    f.h = y + 20 + h + 14
    f.save("903-parts.svg", "903 웜과 웜 기어 부품 그림")


def fig_904():
    f = Fig(820, 620)
    f.text(20, 32, "904 나사 막대와 너트 — 굵은 사다리꼴 나사(지름 12, 피치 4), 세워서 뽑기", "h", "start", px=True)
    rod = CM.screw_rod()
    sil = man_project(rod.rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    sil = mv(sil, -x0, -(y0 + y1) / 2)
    f.at(70, 140, 5.0)
    axle_side(f, -6, 0, 8, "axle8")
    f.printed(sil)
    f.dimension(0, -8.5, CM.SC_LEN, -8.5, f"길이 {CM.SC_LEN:.0f}", (0, 15))
    f.line(0, -6.5, 0, -10, "lead")
    f.line(CM.SC_LEN, -6.5, CM.SC_LEN, -10, "lead")
    f.label(CM.SC_LEN + 4, 1.2, CM.SC_LEN + 8, 8, "8칸 축(검정)을 꿰어 돌림", "start")
    f.text(20, 82, "나사 막대(옆모습) — 가운데에 십자 구멍이 끝까지 뚫려 있다", "t", "start", px=True)
    # 너트
    f.at(230, 300, 5.0)
    nut_g = CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 128))
    f.printed(nut_g)
    f.path(Point(0, 0).buffer(CM.SC_R + CM.SC_CLEAR, 128), "none", C["part_s"], 0.8, dash="3 2")
    f.dimension(-CM.NUT_EAR, -12.5, CM.NUT_EAR, -12.5, "핀 구멍 사이 32(= 4칸)", (0, 15))
    f.line(-CM.NUT_EAR, -3, -CM.NUT_EAR, -14, "lead")
    f.line(CM.NUT_EAR, -3, CM.NUT_EAR, -14, "lead")
    f.label(CM.NUT_EAR + 1.8, 1.8, 24, 12, "핀 구멍 Ø5.1", "start")
    f.label(-4.5, -4.5, -12, 13, "안쪽 나사(두께 7.8)", "end")
    f.text(0, -20.5, "너트(위에서 본 모습)", "t")
    # 나사산 단면 크게
    rodp, nutp = CM.screw_axial_profiles(3)
    clip = box(-6.0, 3.6, 6.0, 8.6)
    f.at(610, 470, 15.0)
    f.printed(rodp.intersection(clip))
    f.printed(nutp.intersection(clip), 1.0, "hp2")
    f.text(-6.4, 4.2, "막대", "t", "end")
    f.text(-6.4, 7.6, "너트", "t", "end")
    f.dimension(-2.0, 3.3, 2.0, 3.3, "피치 4", (0, 14))
    f.label(-1.0, 5.4, -6.4, 9.6, "비탈 45°(세워도 처지지 않음)", "end")
    f.label(0.0, CM.SC_R + CM.SC_CLEAR / 2, 3.0, 9.6, f"틈 {CM.SC_CLEAR}", "start")
    f.text(0, 11.0, "나사산 자른 모습(크게)", "t")
    y = notes(f, 450, [
        "뽑는 법: 막대·너트 모두 세워서(축이 위아래) 뽑는다.",
        "산 비탈이 45° 라 지지대가 필요 없다.",
        f"산 높이 {CM.SC_H}, 틈 {CM.SC_CLEAR} mm.",
        "너트 양옆 핀 구멍에 빔을 달아 돌지",
        "못하게 막으면, 막대를 돌릴 때 너트가",
        "미끄러져 오르내린다(한 바퀴에 4 mm).",
    ])
    h = f.table(20, y + 18, [("lego", "axle8", "1개"), ("lego", "bush", "2개"), ("lego", "pin", "2개"),
                             ("print", "나사 막대", "1개"), ("print", "너트", "1개")], title="준비물")
    f.h = y + 18 + h + 14
    f.save("904-parts.svg", "904 나사 막대와 너트 부품 그림")


def fig_905():
    f = Fig(840, 640)
    f.text(20, 32, f"905 내접 고리 기어 — 안쪽 이 {CM.RG_Z}개(모듈 1), 상자의 12이·28이 기어와 맞물림", "h", "start", px=True)
    f.at(230, 310, 4.6)
    f.printed(CM.ring_gear_plan())
    for key, (z, a) in CM.RG_PINIONS.items():
        cx = a if key == "gear12" else -a
        f.lego(mv(CM.pinion(z), cx, 0), key, 1.0, 1.0)
        f.axle(cx, 0, key="axle3")
    f.label(16 + 3, 4, 14, 40, "12이 기어(검정): 축 사이 16 = 2칸", "start")
    f.label(-8 - 8, -6, -30, -38, "28이 기어(연회색): 축 사이 8 = 1칸", "start")
    f.label(24 + 1.8, 16 + 1.8, 34, 30, "핀 구멍 Ø5.1 4개", "start")
    f.path(Point(0, 0).buffer(1.2), C["ink"], C["ink"], 0.5)
    f.label(0, 0, -20, 40, "고리 가운데", "end")
    f.line(-24, -16, 24, -16, "dim", True, True)
    f.text(0, -21.5, "48(= 6칸)", "s")
    f.line(-31, -16, -31, 16, "dim", True, True)
    f.text(-32, 0, "32(= 4칸)", "s", "end")
    for x, y in CM.CM_EARS if hasattr(CM, "CM_EARS") else []:
        pass
    x = 560
    f.text(x, 80, "치수", "t", "start", px=True)
    rp = CM.RG_M * CM.RG_Z / 2
    notes_lines = [
        f"안쪽 이 {CM.RG_Z}개, 모듈 1, 압력각 20°",
        f"이끝 지름 {2 * (rp - CM.RG_ADD):.1f}, 이뿌리 지름 {2 * (rp + CM.RG_DED):.1f}",
        f"바깥 지름 {2 * (rp + CM.RG_DED + CM.RG_WALL):.1f}, 두께 7.8",
        "핀 구멍 4개: 가운데에서 가로 ±24, 세로 ±16",
        "",
        "맞물리는 상자 기어(계산으로 확인)",
        "12이 기어(검정) — 축 사이 16 mm = 2칸",
        "28이 기어(연회색) — 축 사이 8 mm = 1칸",
        "20이·36이는 축 사이가 12·4 mm 라",
        "레고 구멍에 맞지 않아 쓰지 않는다.",
        "",
        "뽑는 법: 바닥에 눕혀 지지대 없이.",
        "핀 4개로 틀이나 빔에 고정하고,",
        "가운데에 축을 세워 작은 기어를 돌린다.",
    ]
    for i, s in enumerate(notes_lines):
        f.text(x, 104 + 18 * i, s, "s", "start", px=True)
    h = f.table(20, 530, [("lego", "gear12", "1개"), ("lego", "gear28", "1개"), ("lego", "axle3", "1~2개")], title="함께 쓰는 레고")
    f.table(420, 530, [("lego", "pin", "4개"), ("print", "고리 기어", "1개")], title="")
    f.h = 530 + h + 14
    f.save("905-parts.svg", "905 내접 고리 기어 부품 그림")


def fig_906():
    f = Fig(820, 560)
    f.text(20, 32, "906 맞물림 클러치 한 쌍 — 축 방향으로 밀면 턱이 물려 함께 돈다", "h", "start", px=True)
    for kind, ox, title in (("drive", 130, "십자 구멍 쪽(축과 함께 돎)"), ("idle", 380, "둥근 구멍 쪽(축 위에서 헛돎)")):
        b, u = CM.clutch_plans(kind)
        f.at(ox, 200, 6.0)
        f.printed(b)
        f.printed(u, 1.0, "hp2", 1.6)
        if kind == "drive":
            cross_mark(f, 0, 0)
        f.text(0 if kind == "drive" else 5, -16.5, title, "t")
    f.at(130, 200, 6.0)
    f.label(7.5, 1.0, 13, 14, "턱 3개(폭 50°, 높이 3.8)", "middle")
    f.at(380, 200, 6.0)
    f.label(CM.CL_EAR + 1.8, -1.8, 17, -12, "핀 구멍 Ø5.1(2칸 옆)", "start")
    f.label(0, -1.5, -8, -12, "둥근 구멍 Ø5.1", "end")
    # 옆모습(개념도)
    f.at(670, 250, 4.2)
    for yb, sep in ((24.0, True), (0.0, False)):
        f.printed(box(-10.5, yb, 10.5, yb + 4.0))
        for a, b in ((-10.5, -6.5), (-2.0, 2.0), (6.5, 10.5)):
            f.printed(box(a, yb + 4.0, b, yb + 7.8), 1.0, "hp2")
        top = yb + (8.6 if sep else 4.0)
        for a, b in ((-6.0, -2.5), (2.5, 6.0)):
            f.printed(box(a, top, b, top + 3.8), 1.0, "hp2")
        f.printed(box(-10.5, top + 3.8, 10.5, top + 7.8))
        f.text(13, yb + 6, "떨어짐: 헛돎" if sep else "물림: 함께 돎", "s", "start")
    f.text(0, -6, "옆에서 본 개념도", "s")
    y = notes(f, 400, [
        "뽑는 법: 둘 다 턱이 위로 오게 바닥에 눕혀 뽑는다(지지대 없음). 하나를 뒤집어 턱끼리 마주 보게 한다.",
        "빈자리가 70° 라 물릴 때 10° 씩 여유가 있다. 헛도는 쪽은 옆 핀 구멍에 빔·기어를 달아 힘을 꺼낸다.",
    ])
    f.table(20, y + 20, [("lego", "axle5", "1개"), ("lego", "bush", "2개"), ("lego", "pin", "1~2개")], title="함께 쓰는 레고")
    h = f.table(420, y + 20, [("print", "클러치 십자 쪽", "1개"), ("print", "클러치 헛도는 쪽", "1개")], title="뽑을 것")
    f.h = y + 20 + max(h, 62) + 14
    f.save("906-parts.svg", "906 맞물림 클러치 부품 그림")


def fig_907():
    f = Fig(820, 600)
    f.text(20, 32, "907 유니버설 조인트 — 갈래 2개 + 가운데 토막 1개(모두 한 파일)", "h", "start", px=True)
    zc = CM.UJ_HUB + CM.UJ_UP
    # 갈래 옆모습
    f.at(175, 330, 7.0)
    f.printed(box(-CM.UJ_OUT, 0, CM.UJ_OUT, CM.UJ_HUB))
    f.printed(CM.prong_profile(), 1.0, "hp2", 1.4)
    f.path(box(-P.AX_LEN / 2, 0, P.AX_LEN / 2, CM.UJ_HUB), "none", C["part_s"], 0.8, dash="3 2")
    f.label(0, zc + 4.5, 9, zc + 9, f"홈 폭 {CM.UJ_SLOT}", "start")
    f.label(-2.0, zc - 1.6, -9, zc + 9, "핀 구멍 Ø5.1", "end")
    f.label(0, 3, 12, 3, "십자 구멍", "start")
    f.dimension(-CM.UJ_OUT - 2, 0, -CM.UJ_OUT - 2, zc, f"{zc:.1f}", (-16, 4))
    f.text(0, -4.5, "갈래(옆모습) — 허브가 바닥, 세워서 뽑음", "t")
    # 가운데 토막
    f.at(420, 300, 7.0)
    sp = unary_union([box(-CM.SP_BODY / 2, -CM.SP_BODY / 2, CM.SP_BODY / 2, CM.SP_BODY / 2),
                      box(-CM.UJ_OUT, -CM.SP_PIN / 2, CM.UJ_OUT, CM.SP_PIN / 2),
                      box(-CM.SP_PIN / 2, -CM.UJ_OUT, CM.SP_PIN / 2, CM.UJ_OUT)])
    f.printed(sp)
    f.label(CM.UJ_OUT - 1, 0, 11, 9, f"핀 지름 {CM.SP_PIN}", "start")
    f.text(0, -13, f"가운데 토막(위에서) — 두께 {CM.SP_TH}, 눕혀 뽑음", "t")
    f.text(0, -16.2, f"핀 위아래가 납작(두께 {CM.SP_TH})해서 홈({CM.UJ_SLOT})으로 들어간다", "s")
    # 조립 모습(개념도)
    f.at(660, 330, 4.8)
    f.printed(box(-CM.UJ_OUT, 0, CM.UJ_OUT, CM.UJ_HUB))
    f.printed(CM.prong_profile(), 1.0, "hp2", 1.2)
    f.printed(box(-CM.UJ_OUT, zc - CM.SP_TH / 2, CM.UJ_OUT, zc + CM.SP_TH / 2), 1.0, "hp", 1.0)
    top0 = 2 * zc
    f.printed(box(-CM.UJ_OUT, top0 - CM.UJ_HUB, CM.UJ_OUT, top0))
    for sx in (1, -1):
        g = box(CM.UJ_GAP, zc - CM.UJ_W / 2, CM.UJ_OUT, top0 - CM.UJ_HUB)
        f.printed(affinity.scale(g, sx, 1, origin=(0, 0)), 1.0, "hp2", 1.2)
    axle_side(f, -2.4, -2 * STUD, 2, "axle3", 90)
    axle_side(f, -2.4, top0 - STUD, 2, "axle3", 90)
    f.text(0, top0 + 10, "조립한 모습(옆)", "t")
    y = notes(f, 470, [
        "조립: 가운데 토막을 세워(넓은 면이 축과 나란히) 핀의 납작한 면을 갈래 홈에 맞춰 내려 넣고 90° 눕히면 빠지지 않는다.",
        "다른 갈래도 90° 돌려 같은 방법으로 끼운다. 갈래 끝 십자 구멍에 3칸 축(노랑)을 끼운다.",
        f"계산으로는 꺾임 약 30° 까지 돌아가는 동안 부딪지 않는다.",
    ])
    h = f.table(20, y + 16, [("lego", "axle3", "2개"), ("print", "갈래", "2개"), ("print", "가운데 토막", "1개")], title="준비물")
    f.h = y + 16 + h + 14
    f.save("907-parts.svg", "907 유니버설 조인트 부품 그림")


def fig_908():
    f = Fig(800, 500)
    f.text(20, 32, f"908 판 스프링 — 두께 {CM.LS_T} mm 띠, 뿌리에 핀 구멍 2개", "h", "start", px=True)
    g = CM.leaf_spring_plan()
    f.at(80, 140, 9.0)
    f.printed(g)
    x0 = STUD + 5.0
    f.dimension(x0, -5.5, x0 + CM.LS_FREE, -5.5, f"띠 길이 {CM.LS_FREE:.0f}", (0, 15))
    f.line(x0, -1, x0, -7, "lead")
    f.line(x0 + CM.LS_FREE, -1.5, x0 + CM.LS_FREE, -7, "lead")
    f.label(40, 0.45, 44, 5, f"띠 두께 {CM.LS_T}(0.4 노즐로 두 줄)", "start")
    f.label(STUD + 1.8, 1.8, 14, 7, "핀 구멍 Ø5.1 2개(8 mm 사이)", "start")
    f.text(x0 + CM.LS_FREE, 2.6, "끝 둥근 혹", "s")
    # 단 모습
    f.at(80, 330, 5.5)
    bm, pts = beam(7, 0, 0)
    f.lego(bm, "beam7")
    gs = mv(g, 0, 0)
    f.printed(gs, 0.95)
    for x, yv in pts[:2]:
        f.lego(Point(x, yv).buffer(2.4), "pin", 1.0, 0.8)
    xs = np.linspace(x0, x0 + CM.LS_FREE, 30)
    dfl = [(x, 9.0 * ((x - x0) / CM.LS_FREE) ** 2) for x in xs]
    f.raw('<polyline points="' + " ".join(f"{f.xy(x, y)[0]:.1f},{f.xy(x, y)[1]:.1f}" for x, y in dfl) + f'" fill="none" stroke="{C["part_s"]}" stroke-width="1.4" stroke-dasharray="4 3"/>')
    f.line(x0 + CM.LS_FREE + 3, 0, x0 + CM.LS_FREE + 3, 9, "arr", False, True)
    f.text(x0 + CM.LS_FREE + 5, 4, "밀면 휘었다 되돌아옴", "s", "start")
    f.label(4, -3.6, 10, -12, "7칸 빔(하늘색)에 핀(검정) 2개로", "start")
    k, s10 = CM.leaf_numbers()
    y = notes(f, 432, [
        "뽑는 법: 띠가 서도록(뿌리의 핀 구멍이 위아래) 세워서 뽑는다. 띠 결이 길이 방향이라 잘 휘고 덜 부러진다.",
        f"끝을 1 mm 밀 때 힘 약 {k * 1000 / 9.8:.1f} g(PLA 계산). 10 mm 밀면 굽힘 응력 {s10:.0f} N/mm² 로 PLA 가 견디는 값(약 50)의 절반쯤이다.",
    ])
    h = f.table(20, y + 16, [("lego", "beam7", "1개(받침)"), ("lego", "pin", "2개"), ("print", "판 스프링", "1개")], title="준비물")
    f.h = y + 16 + h + 14
    f.save("908-parts.svg", "908 판 스프링 부품 그림")


COMMON = [
    dict(id="901", name="도르래(홈 바퀴)", fig="fig/901-parts.svg",
         use="끈을 걸어 힘의 방향을 바꾸거나 움직도르래·감아올리기를 만든다.",
         files=[dict(stl="stl/901-pulley-small.stl", label="작은 것(지름 16)", count="필요한 만큼"),
                dict(stl="stl/901-pulley-big.stl", label="큰 것(지름 32)", count="필요한 만큼")],
         print="바닥에 눕혀 지지대 없이 뽑는다. 홈 벽이 45° 라 처지지 않는다.",
         lego="가운데 십자 구멍에 3칸 축(노랑)을 끼우고 부시(연회색)로 막는다. 큰 것은 핀 구멍 4개로 빔에 고정할 수 있다."),
    dict(id="903", name="웜과 웜 기어", fig="fig/903-parts.svg",
         use="웜 한 바퀴에 웜 기어가 한 이(20분의 1 바퀴)만 돌아 크게 느려지고, 거꾸로는 돌지 않는다.",
         files=[dict(stl="stl/903-worm-halves.stl", label="웜(반쪽 두 조각)", count="한 벌"),
                dict(stl="stl/903-worm-wheel.stl", label="웜 기어(이 20개)", count="1개")],
         print="웜은 두 조각을 자른 면이 바닥에 오게 눕혀 뽑고, 축에 끼워 맞춘 뒤 자른 면만 순간접착제로 붙인다. 웜 기어는 눕혀서.",
         lego="두 축은 직각, 축 사이 16 mm(2칸). 웜 축 5칸 축(연회색), 웜 기어 축 3칸 축(노랑), 부시로 자리를 잡는다."),
    dict(id="904", name="나사 막대와 너트", fig="fig/904-parts.svg",
         use="막대를 돌리면 너트가 곧게 오르내린다(한 바퀴에 4 mm). 들어 올리기·조이기.",
         files=[dict(stl="stl/904-screw-rod.stl", label="나사 막대(길이 48)", count="1개"),
                dict(stl="stl/904-nut.stl", label="너트", count="1~2개")],
         print="둘 다 세워서(축이 위아래) 뽑는다. 산 비탈이 45° 라 지지대가 필요 없다.",
         lego="막대 가운데 십자 구멍에 8칸 축(검정)을 꿰어 양 끝을 빔 구멍에 받친다. 너트 양옆 핀 구멍(32 mm 사이)에 빔을 달아 돌지 않게 막는다."),
    dict(id="905", name="내접 고리 기어", fig="fig/905-parts.svg",
         use="안쪽에 이가 난 고리. 유성 기어, 안쪽으로 맞물리는 기어 운동을 만든다.",
         files=[dict(stl="stl/905-ring-gear.stl", label="고리 기어(안쪽 이 44개)", count="1개")],
         print="바닥에 눕혀 지지대 없이 뽑는다.",
         lego="12이 기어(검정)는 가운데에서 16 mm(2칸), 28이 기어(연회색)는 8 mm(1칸) 자리에 둔다. 핀 4개(검정)로 틀이나 빔에 고정."),
    dict(id="906", name="맞물림 클러치 한 쌍", fig="fig/906-parts.svg",
         use="축 방향으로 밀어 턱을 물리면 함께 돌고, 떼면 한쪽이 헛돈다.",
         files=[dict(stl="stl/906-clutch-drive.stl", label="십자 구멍 쪽", count="1개"),
                dict(stl="stl/906-clutch-idle.stl", label="둥근 구멍 쪽(옆 핀 구멍)", count="1개")],
         print="턱이 위로 오게 눕혀 뽑는다. 하나를 뒤집어 턱끼리 마주 보게 끼운다.",
         lego="한 축에 둘 다 꿴다. 십자 쪽은 축과 함께 돌고, 둥근 쪽은 헛돈다. 둥근 쪽 옆 핀 구멍에 빔·기어를 핀(검정)으로 단다."),
    dict(id="907", name="유니버설 조인트", fig="fig/907-parts.svg",
         use="꺾인 두 축 사이로 돌림을 전한다(꺾임 약 30° 까지).",
         files=[dict(stl="stl/907-ujoint.stl", label="갈래 2개 + 가운데 토막 1개", count="한 벌")],
         print="한 파일을 그대로 뽑는다. 갈래는 허브가 바닥, 가운데 토막은 눕혀서. 지지대 없음.",
         lego="가운데 토막의 납작한 핀을 갈래 홈에 넣고 90° 돌려 잠근다. 갈래 끝 십자 구멍에 3칸 축(노랑)."),
    dict(id="908", name="판 스프링", fig="fig/908-parts.svg",
         use="밀면 휘었다가 되돌아오는 힘으로 지레·멈춤쇠를 제자리로 돌린다.",
         files=[dict(stl="stl/908-leaf-spring.stl", label="판 스프링(띠 48 mm)", count="필요한 만큼")],
         print="띠가 서도록 세워서 뽑는다(띠 두께 0.9 mm = 0.4 노즐 두 줄). 채움 100% 로 해도 된다.",
         lego="뿌리 핀 구멍 2개(8 mm 사이)를 핀(검정) 2개로 빔에 단다."),
]


def write_common_json():
    import json
    path = os.path.join(MAKE_DIR, "common.json")
    with open(path, "w", encoding="utf-8") as fp:
        json.dump(COMMON, fp, ensure_ascii=False, indent=1)
    return path


def build_figs():
    os.makedirs(FIG_DIR, exist_ok=True)
    for fn in (fig_000, fig_033_parts, fig_033_asm, fig_068_parts, fig_068_asm, fig_091_parts, fig_091_asm,
               fig_096_parts, fig_096_asm, fig_138_parts, fig_138_asm):
        fn()
    return sorted(os.listdir(FIG_DIR))


def build_common_figs():
    os.makedirs(FIG_DIR, exist_ok=True)
    for fn in (fig_901, fig_903, fig_904, fig_905, fig_906, fig_907, fig_908):
        fn()


def verify_stls(items):
    """STL 을 다시 읽어 watertight·크기·구멍·조각 수를 본다(scipy 없이 manifold3d 로 자른다)."""
    print("STL 검사:")
    bad = 0
    for p, probe in items:
        m = trimesh.load(p)
        ext = m.bounds[1] - m.bounds[0]
        man = mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32),
                                  tri_verts=np.asarray(m.faces, dtype=np.uint32)))
        name = os.path.basename(p)
        if probe is None and not name[0] == "9":
            probe = [(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), (0, -1.8)]
        if name.startswith("000"):
            probe = [(h[0], 0) for h in P.TEST_HOLES]
        hole = "따로 봄"
        if probe:
            hole_ok = True
            for z in (0.5, 3.2, 5.0, 7.3):
                contours = man.slice(z).to_polygons()
                for x, y in probe:
                    inside = sum(Polygon(c).contains(Point(x, y)) for c in contours if len(c) >= 3) % 2 == 1
                    hole_ok &= not inside
            hole = str(hole_ok)
            bad += not hole_ok
        bad += not m.is_watertight
        print(f"  {name}: watertight={m.is_watertight} 부피={m.volume:.0f} mm³ "
              f"크기 {ext[0]:.1f}×{ext[1]:.1f}×{ext[2]:.2f} mm, z {m.bounds[0][2]:.2f}~{m.bounds[1][2]:.2f}, "
              f"구멍 뚫림={hole}, 덩어리 수={len(man.decompose())}")
    return bad


def print_walls():
    print("살 두께 검사(2 mm 이상, 이·나사산·판 스프링 띠 빼고):")
    bad = 0
    for part, what, v in CM.wall_rows():
        if "넓이" in what:
            ok = v <= 0.2
            print(f"  {part} — {what}: {v:.3f}" + ("" if ok else "  ← 얇은 곳 있음"))
        else:
            ok = v >= 2.0 - 1e-6
            print(f"  {part} — {what}: {v:.2f} mm" + ("" if ok else "  ← 2mm 미만"))
        bad += not ok
    return bad


if __name__ == "__main__":
    what = sys.argv[1:] or ["stl", "fig"]
    if "stl" in what:
        bad = verify_stls(build_stls() + build_common_stls())
        bad += print_walls()
        print("문제 없음" if bad == 0 else f"문제 {bad}건")
    if "fig" in what:
        build_common_figs()
        print("그림:", ", ".join(build_figs()))
        print("목록:", write_common_json())
