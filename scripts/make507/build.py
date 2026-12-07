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

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
STL_DIR = os.path.join(ROOT, "public", "mm507", "make", "stl")
FIG_DIR = os.path.join(ROOT, "public", "mm507", "make", "fig")
T = P.T
STUD = P.STUD


def rot(g, deg, cx=0.0, cy=0.0):
    return affinity.rotate(g, deg, origin=(cx, cy))


def mv(g, dx, dy):
    return affinity.translate(g, dx, dy)


# ═════════════════════════════ STL ═════════════════════════════
def polys(geom):
    if geom.is_empty:
        return []
    return list(geom.geoms) if isinstance(geom, MultiPolygon) else [geom]


def cross_section(geom):
    contours = []
    for p in polys(geom):
        ext = np.asarray(p.exterior.coords)[:-1]
        if p.exterior.is_ccw is False:
            ext = ext[::-1]
        contours.append(ext)
        for r in p.interiors:
            c = np.asarray(r.coords)[:-1]
            if r.is_ccw:
                c = c[::-1]
            contours.append(c)
    return mf.CrossSection(contours, mf.FillRule.EvenOdd)


def solid(layers):
    """layers: [(평면 모양, z0, z1)] → 합친 Manifold"""
    out = None
    for g, z0, z1 in layers:
        m = cross_section(g).extrude(z1 - z0).translate((0.0, 0.0, z0))
        out = m if out is None else out + m
    return out


def write_stl(name, layers):
    m = solid(layers)
    mesh = m.to_mesh()
    tm = trimesh.Trimesh(vertices=np.asarray(mesh.vert_properties)[:, :3], faces=np.asarray(mesh.tri_verts), process=True)
    path = os.path.join(STL_DIR, name)
    tm.export(path)
    return path


def build_stls():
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
    return [write_stl(n, l) for n, l in jobs]


# ═════════════════════════════ SVG ═════════════════════════════
C = dict(
    ink="#1f2937", dim="#475569", part="#f59e0b", part_s="#92400e", part2="#fbbf24", part3="#d97706",
    blue="#60a5fa", blue_s="#1e3a8a", lego="#cbd5e1", lego_s="#475569", hole="#ffffff",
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

    def axle(self, x, y, deg=0.0):
        self.path(rot(P.cross_hole(x, y, 4.8, 1.8), deg, x, y), C["axle"], C["axle"], 0.5)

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


def draw_lego(f, g, op=1.0):
    f.path(g, C["lego"], C["lego_s"], 1.1, op)


def hole_numbers(f, pts, dx=0.0, dy=-5.6, every=1, start=1):
    for i, (x, y) in enumerate(pts):
        if (i + start) % every == 0 or i == 0 or i == len(pts) - 1:
            X, Y = f.xy(x + dx, y + dy)
            f.text(X, Y + 3.5, str(i + start), "n", px=True)


def cross_mark(f, x, y, ln=P.AX_LEN, w=P.AX_W):
    f.path(P.cross_hole(x, y, ln, w), "#ffffff", C["red"], 1.6)


# ═════════════════════════════ 그림들 ═════════════════════════════
def fig_000():
    f = Fig(560, 335)
    f.at(70, 150, 9.0)
    f.text(20, 32, "공차 시험 조각 — 먼저 한 개 뽑아 맞는 구멍을 고른다", "h", "start", px=True)
    f.text(f.xy(8, 0)[0], 66, "1~3: 십자 축 구멍(날개 길이×폭)", "s", px=True)
    f.text(f.xy(32, 0)[0], 66, "4~6: 둥근 핀 구멍(지름)", "s", px=True)
    f.path(P.test_bar(), C["part"], C["part_s"], 1.4)
    for i, (x, k, lab, ln, w) in enumerate(P.TEST_HOLES):
        if k == "cross":
            f.path(P.cross_hole(x, 0, ln, w), "none", C["red"], 1.4)
        f.text(x, 6.6, lab, "s")
        f.text(x, -8.6, f"{i + 1}", "t")
    f.dimension(-5, -11.5, 45, -11.5, "전체 50 mm · 폭 10 mm · 두께 7.8 mm · 구멍 간격 8 mm", (0, 17))
    f.text(20, 305, "축이 손으로 밀어 꼭 끼면서 빠지지 않는 십자 구멍, 핀이 부드럽게 도는 둥근 구멍의 크기를 적어 둔다.", "s", "start", px=True)
    f.text(20, 322, "윗변의 작은 홈 쪽이 1번이다.", "s", "start", px=True)
    f.save("000-parts.svg", "공차 시험 조각 부품 그림")


def fig_033_parts():
    f = Fig(760, 520)
    f.at(420, 260, 7.0)
    f.text(20, 32, "033 타원 기어 — 같은 것 2개 뽑기", "h", "start", px=True)
    a, b, c = P.ELL_A, P.ELL_B, P.ELL_C
    g, _ = P.ellipse_gear()
    f.path(g, C["part"], C["part_s"], 1.2)
    t = np.linspace(0, 2 * math.pi, 300)
    pitch = Polygon(np.c_[a * np.cos(t) - c, b * np.sin(t)])
    f.path(pitch, "none", C["part_s"], 0.8, dash="4 3")
    cross_mark(f, 0, 0)
    f.label(0, -2.5, 18, -10, "십자 구멍 = 초점(축)", "start")
    f.label(a - c + 1.2, 0, 18, 6, "뾰족한 쪽", "start")
    f.label(-a - c - 1.2, 0, -33, 6, "넓은 쪽", "end")
    f.label(-2 * STUD, -2.5, -33, -12, "둥근 구멍 Ø5 2개", "end")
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
    f.save("033-parts.svg", "033 타원 기어 부품 그림")


def fig_033_asm():
    f = Fig(780, 400)
    f.at(175, 200, 4.4)
    f.text(20, 32, "033 타원 기어 조립 — 15칸 빔 3번·8번 구멍", "h", "start", px=True)
    bm, pts = beam(15)
    draw_lego(f, bm)
    g, _ = P.ellipse_gear()
    x1, x2 = pts[2][0], pts[7][0]
    f.path(mv(g, x1, 0), C["part"], C["part_s"], 1.2, 0.72)
    f.path(mv(g, x2, 0), C["part2"], C["part_s"], 1.2, 0.72)
    f.axle(x1, 0)
    f.axle(x2, 0)
    hole_numbers(f, pts, dy=-6.0)
    f.dimension(x1, 25, x2, 25, "축 사이 40 mm = 5칸", (0, -6))
    f.label(x1 + 11, 0, x1 + 4, -30, "왼쪽: 뾰족한 쪽이 오른쪽", "end")
    f.label(x2 - 26, -6, x2 + 2, -30, "오른쪽: 넓은 쪽이 왼쪽", "start")
    f.arc_arrow(x1, 0, 31, 150, 210)
    f.text(x1 - 34, 13, "고르게 돌림", "s", "end")
    f.arc_arrow(x2, 0, 31, 30, -30)
    f.text(x2 + 34, 13, "빨라졌다 느려졌다", "s", "start")
    f.label(pts[14][0] + 3.6, 0, pts[14][0] + 8, -14, "15칸 빔", "start")
    f.text(20, 372, "1) 빔 3번·8번 구멍에 축을 꽂는다.  2) 두 기어를 십자 구멍(초점)에 끼워 맞댄다.", "s", "start", px=True)
    f.text(20, 390, "3) 한 축을 고르게 돌리면 다른 축은 한 바퀴 동안 한 번 빨라졌다 느려진다.", "s", "start", px=True)
    f.save("033-assembly.svg", "033 타원 기어 조립 그림")


def fig_068_parts():
    f = Fig(800, 545)
    f.text(20, 32, "068 한 톱니 간헐 기어 — 구동 바퀴 1개, 10홈 바퀴 1개", "h", "start", px=True)
    base, top = P.geneva_driver()
    wheel, hub = P.geneva_wheel()
    R = P.GV_A + 3.2
    # 구동 바퀴 (윗면)
    f.at(190, 200, 6.0)
    f.path(base, C["part2"], C["part_s"], 1.2)
    f.path(top, C["part3"], C["part_s"], 1.2)
    cross_mark(f, 0, 0)
    f.label(P.GV_A, 1.5, 17, 18, "핀 Ø4", "start")
    f.label(-4, 3, -14, 18, "잠금 원판", "end")
    f.label(-9, -8, -14, -18, "바닥판 Ø26", "end")
    f.text(0, -23.5, "구동 바퀴(윗면)", "t")
    # 구동 바퀴 옆모습
    f.at(190, 420, 6.0)
    f.path(box(-R, 0, R, 3.0), C["part2"], C["part_s"], 1.2)
    f.path(box(-P.GV_Z, 3.0, P.GV_Z, T), C["part3"], C["part_s"], 1.2)
    f.path(box(P.GV_A - 2, 3.0, P.GV_A + 2, T), C["part3"], C["part_s"], 1.2)
    f.dimension(R + 2.5, 0, R + 2.5, 3.0, "3", (10, 4))
    f.dimension(R + 2.5, 3.0, R + 2.5, T, "4.8", (16, 4))
    f.text(0, -6, "옆모습: 바닥판 위에 잠금 원판과 핀", "s")
    # 홈 바퀴
    f.at(560, 250, 4.4)
    f.path(wheel, C["blue"], C["blue_s"], 1.2)
    f.path(Point(0, 0).buffer(6.0, 48), "none", C["blue_s"], 1.0, dash="3 2")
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
    f.path(box(-6, 0, 6, 3.4), C["blue"], C["blue_s"], 1.2)
    f.path(box(-P.GV_RW, 3.4, P.GV_RW, T), C["blue"], C["blue_s"], 1.2)
    f.dimension(P.GV_RW + 3, 0, P.GV_RW + 3, 3.4, "3.4", (16, 4))
    f.dimension(P.GV_RW + 3, 3.4, P.GV_RW + 3, T, "4.4", (16, 4))
    f.text(0, -5.5, "옆모습: 볼록한 가운데가 빔 쪽", "s")
    f.text(20, 532, "두께는 둘 다 7.8 mm. 잠금 원판이 홈 바퀴의 오목한 곳에 들어가 있는 동안 홈 바퀴는 돌지 못한다.", "s", "start", px=True)
    f.save("068-parts.svg", "068 한 톱니 간헐 기어 부품 그림")


def _geneva_scene(f, al_deg, title, note):
    base, top = P.geneva_driver()
    wheel, hub = P.geneva_wheel()
    bm, pts = beam(9)
    draw_lego(f, bm)
    x1, y1 = pts[2]
    x2 = pts[6][0]
    al = math.radians(al_deg)
    be = -P.geneva_wheel_angle(al) + math.pi
    f.path(mv(Point(0, 0).buffer(6.0, 48), x2, 0), "none", C["blue_s"], 0.9, dash="3 2")
    f.path(mv(rot(base, al_deg), x1, 0), C["part2"], C["part_s"], 1.1)
    f.path(mv(rot(wheel, math.degrees(be)), x2, 0), C["blue"], C["blue_s"], 1.1, 0.9)
    f.path(mv(rot(top, al_deg), x1, 0), C["part3"], C["part_s"], 1.1)
    f.axle(x1, 0, al_deg)
    f.axle(x2, 0, math.degrees(be))
    hole_numbers(f, pts, dy=-5.4)
    f.arc_arrow(x1, 0, 16.5, 95, 165)
    X, _ = f.xy(x2 - 14, 0)
    f.text(X, f.oy - f.s * 38, title, "t", px=True)
    f.text(X, f.oy + f.s * 40, note, "s", px=True)


def fig_068_asm():
    f = Fig(800, 450)
    f.text(20, 32, "068 조립 — 빔 3번 구멍에 구동 바퀴, 7번 구멍에 홈 바퀴(축 사이 32 mm = 4칸)", "h", "start", px=True)
    f.at(110, 225, 4.0)
    _geneva_scene(f, 180, "잠긴 자세", "잠금 원판이 오목한 곳을 막아 홈 바퀴가 못 돈다")
    f.label(16 - 6, 6, -10, 27, "구동 바퀴", "start")
    f.label(48 + 10, 20, 62, 30, "홈 바퀴", "start")
    f.at(470, 225, 4.0)
    _geneva_scene(f, 0, "넘기는 자세", "핀이 홈에 들어가 홈 바퀴를 한 칸(36°) 넘긴다")
    f.label(16 + P.GV_A, -1, 6, -28, "핀", "end")
    f.text(20, 422, "1) 9칸 빔 3번·7번 구멍에 축을 꽂는다.  2) 3번에 구동 바퀴(바닥판이 빔 쪽), 7번에 홈 바퀴(볼록한 가운데가 빔 쪽).", "s", "start", px=True)
    f.text(20, 440, "3) 구동 바퀴를 한 바퀴 돌리면 홈 바퀴는 한 칸만 돌고 나머지 동안은 잠겨 있다.", "s", "start", px=True)
    f.save("068-assembly.svg", "068 한 톱니 간헐 기어 조립 그림")


def fig_091_parts():
    f = Fig(560, 380)
    f.at(250, 210, 8.0)
    f.text(20, 32, "091 삼각 편심 — 1개 뽑기", "h", "start", px=True)
    g, body = P.tri_eccentric()
    f.path(g, C["part"], C["part_s"], 1.3)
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
    f.path(bk, C["back"], C["lego_s"], 0.9, 1.0, dash="4 2")
    # 안내 빔(세로 7칸) 양쪽
    for xg in (-32, 32):
        gb, gp = beam(7, xg, -24, 90)
        draw_lego(f, gb)
    # 틀: 아랫변 안쪽 면이 편심 맨 아래에 얹힘
    fy = lo - 3.6
    fr, bot, left, right, top = frame(7, 5, -24, fy)
    f.path(fr, C["lego"], C["lego_s"], 1.1, 0.95)
    f.path(cam, C["part"], C["part_s"], 1.2)
    f.axle(0, 0, deg)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 34, title, "t", px=True)
    return fy


def fig_091_asm():
    f = Fig(800, 460)
    f.text(20, 32, "091 조립 — 축에 삼각 편심, 그 둘레에 5×7 틀, 틀 양옆에 안내 빔", "h", "start", px=True)
    f.at(220, 225, 3.6)
    _tri_scene(f, 60, "올라가 쉼")
    f.label(-16, 27.4, -30, 44, "5×7 틀", "start")
    f.label(-32, -18, -36, -40, "안내 빔", "middle")
    f.label(20, 0, 10, -45, "뒤 받침 빔(축을 잡음)", "start")
    f.at(560, 225, 3.6)
    _tri_scene(f, 240, "내려와 쉼")
    f.label(4, -8, 22, -40, "삼각 편심", "start")
    f.line(46, -8, 46, 8, "arr", True, True)
    f.text(50, 0, "위아래로만", "s", "start")
    f.text(20, 424, "1) 9칸 받침 빔 5번 구멍에 축, 양 끝 1번·9번 구멍에 7칸 안내 빔(가운데 4번 구멍).  2) 축에 삼각 편심을 끼우고 5×7 틀을 씌운다.", "s", "start", px=True)
    f.text(20, 442, "3) 축을 고르게 돌리면 틀이 올라가 쉬고, 내려와 쉰다(한 바퀴에 오르내림 13.6 mm).", "s", "start", px=True)
    f.save("091-assembly.svg", "091 삼각 편심 조립 그림")


def fig_cam_parts(name, title, g, body, notes, rmin, rmax, extra=None):
    f = Fig(640, 430)
    f.at(330, 210, 6.0)
    f.text(20, 32, title, "h", "start", px=True)
    f.path(g, C["part"], C["part_s"], 1.3)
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
        f.label(-2 * STUD, -2.5, -22, -24, "둥근 구멍 Ø5(표시)", "end")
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


def fig_cam_asm(name, title, cam_fn, steps, note):
    f = Fig(680, 620)
    f.at(130, 417, 3.0)
    f.text(20, 32, title, "h", "start", px=True)
    fr, bot, left, right, top = frame(11, 15)
    draw_lego(f, fr, 0.95)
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
    f.path(mv(rot(g, show_d), cx, cy), C["part"], C["part_s"], 1.2, 0.95)
    f.axle(cx, cy, show_d)
    f.path(mv(rot(bm, show_a, 0, 0), px, py), "#94a3b8", C["lego_s"], 1.2, 0.92)
    f.path(Point(px, py).buffer(2.4), C["axle"], C["axle"], 0.5)
    tlo = (px + 64 * math.cos(math.radians(lo_a)), py + 64 * math.sin(math.radians(lo_a)))
    thi = (px + 64 * math.cos(math.radians(hi_a)), py + 64 * math.sin(math.radians(hi_a)))
    ax = max(tlo[0], thi[0]) + 6
    f.line(ax, tlo[1], ax, thi[1], "arr", True, True)
    my = (tlo[1] + thi[1]) / 2
    f.line(ax + 1, my, 90, my, "lead")
    f.text(91, my - 1.2, f"빔 끝이 {thi[1] - tlo[1]:.0f} mm 오르내림", "s", "start")
    f.label(px + 1.5, py + 1.5, 12, 60, "왼변 5번 구멍: 핀", "start")
    f.label(cx, cy, 92, -14, "아랫변 6번 구멍: 캠 축", "start")
    bx = px + 50 * math.cos(math.radians(show_a))
    by = py + 50 * math.sin(math.radians(show_a))
    f.label(bx, by + 3.0, 92, 46, "9칸 빔(지레)", "start")
    f.label(83.4, 92, 92, 100, "11×15 틀(세움)", "start")
    f.arc_arrow(cx, cy, 29, 200, 250)
    for i, s in enumerate(steps):
        f.text(20, 528 + 18 * i, s, "s", "start", px=True)
    f.text(20, 528 + 18 * len(steps), note, "s", "start", px=True, color=C["red"])
    f.save(name, title)


def fig_096_asm():
    fig_cam_asm("096-assembly.svg", "096 조립 — 11×15 틀, 캠 축, 9칸 빔 지레", P.heart_cam,
                ["1) 11×15 틀을 세우고 아랫변 6번 구멍에 축, 왼변 5번 구멍에 핀을 꽂는다.",
                 "2) 축에 하트 캠을 끼우고, 9칸 빔 1번 구멍을 핀에 달아 캠 위에 얹는다.",
                 "3) 캠을 고르게 돌리면 빔 끝이 같은 빠르기로 올라갔다 내려온다(점선: 가장 낮을 때·높을 때)."],
                "캠이 틀 아래로 22 mm 나오므로 7칸 빔 두 개를 틀 뒤 양옆 1·2번 구멍에 다리로 달아 틀을 띄운다.")


def fig_138_asm():
    fig_cam_asm("138-assembly.svg", "138 조립 — 096 과 같은 받침에 세 날 캠", P.tri_lobe_cam,
                ["1) 096 받침을 그대로 쓴다: 11×15 틀 아랫변 6번 구멍에 축, 왼변 5번 구멍에 핀.",
                 "2) 하트 캠 대신 세 날 캠을 끼우고 9칸 빔을 그 위에 얹는다.",
                 "3) 한 바퀴에 빔이 세 번, 고르지 않은 빠르기로 오르내린다."],
                "캠이 틀 아래로 19 mm 나오므로 7칸 빔 두 개를 틀 뒤 양옆 1·2번 구멍에 다리로 달아 틀을 띄운다.")


def build_figs():
    os.makedirs(FIG_DIR, exist_ok=True)
    for fn in (fig_000, fig_033_parts, fig_033_asm, fig_068_parts, fig_068_asm, fig_091_parts, fig_091_asm,
               fig_096_parts, fig_096_asm, fig_138_parts, fig_138_asm):
        fn()
    return sorted(os.listdir(FIG_DIR))


def verify_stls(paths):
    """STL 을 다시 읽어 watertight·크기·구멍·조각 수를 본다(scipy 없이 manifold3d 로 자른다)."""
    print("STL 검사:")
    for p in paths:
        m = trimesh.load(p)
        ext = m.bounds[1] - m.bounds[0]
        man = mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32),
                                  tri_verts=np.asarray(m.faces, dtype=np.uint32)))
        probe = [(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), (0, -1.8)]
        if os.path.basename(p).startswith("000"):
            probe = [(h[0], 0) for h in P.TEST_HOLES]
        hole_ok = True
        for z in (0.5, 3.2, 5.0, 7.3):
            contours = man.slice(z).to_polygons()
            for x, y in probe:
                inside = sum(Polygon(c).contains(Point(x, y)) for c in contours if len(c) >= 3) % 2 == 1
                hole_ok &= not inside
        print(f"  {os.path.basename(p)}: watertight={m.is_watertight} 부피={m.volume:.0f} mm³ "
              f"크기 {ext[0]:.1f}×{ext[1]:.1f}×{ext[2]:.2f} mm, z {m.bounds[0][2]:.2f}~{m.bounds[1][2]:.2f}, "
              f"구멍 뚫림={hole_ok}, 덩어리 수={len(man.decompose())}")


if __name__ == "__main__":
    what = sys.argv[1:] or ["stl", "fig"]
    if "stl" in what:
        verify_stls(build_stls())
    if "fig" in what:
        print("그림:", ", ".join(build_figs()))
