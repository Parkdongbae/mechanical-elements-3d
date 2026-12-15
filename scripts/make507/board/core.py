# 507 출력만으로 만들기(구멍판 방식) — 공통 치수·좌표·도구. 번호 파일(board/items/nNNN.py)과 build.py 가 불러 쓴다.
# 규칙: docs/make507-board-prd.md, board/items/README.md
#
# 좌표(mm) = 사이트 3D 모델 좌표 × 50 (STAGE 1 단위 = 50 mm).
#   x: 오른쪽 +, 뒤판 가운데가 0.  y: 위 +, 책상 면이 0.  z: 앞 +, 뒤판 앞면이 z = −15 (모델 backZ −0.30).
# 뒤판 구멍: 가로 A~U(21개) x = −100 … 100, 세로 1~15 y = 20 … 160, 간격 10. 이름 예: "F8" = (−50, 90).
# 축은 지름 5 mm 대나무 꼬치(사서 자름). 꼬치는 뒤판 구멍에 꼭 끼어 멈춰 있고, 부품이 그 둘레를 돈다.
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
M507 = os.path.dirname(HERE)
if M507 not in sys.path:
    sys.path.insert(0, M507)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import common as CM  # noqa: E402  (레고판 공통: prism, layers, involute_gear …)
import draw as D  # noqa: E402     (레고판 그림 도구: Fig, polys …)

ROOT = os.path.abspath(os.path.join(M507, "..", ".."))
OUT_DIR = os.environ.get("MM507_OUT") or os.path.join(ROOT, "public", "mm507", "print")
STL_DIR = os.path.join(OUT_DIR, "stl")
FIG_DIR = os.path.join(OUT_DIR, "fig")

UNIT = 50.0                     # 3D 모델 1 단위 = 50 mm

# ── 구멍판 ──
PITCH = 10.0
COLS = "ABCDEFGHIJKLMNOPQRSTU"  # 21개
ROWS = 15
X0, Y0 = -100.0, 20.0           # A1 구멍
BOARD_T = 6.0                   # 뒤판·바닥판 위 판 두께
BOARD_FRONT = -15.0             # 뒤판 앞면 z
BOARD_BACK = BOARD_FRONT - BOARD_T
BOARD_X = (-115.0, 115.0)       # 뒤판 가로 범위
BOARD_Y = (3.0, 173.0)          # 뒤판 세로 범위(아래 5 mm 는 바닥판 홈 속)
BASE_T = 8.0                    # 바닥판 두께(윗면 y = 8)
BASE_TOP = BASE_T
SLOT_D = 5.0                    # 바닥판 홈 깊이
FLOOR_ROWS = 5                  # 바닥판 앞쪽 구멍 줄: z = 0, 10, 20, 30, 40 → 이름 "바닥 F1" …

# ── 꼬치 ──
# 꼬치 지름 하나만 바꾸면 모든 구멍·홈이 따라 바뀐다.
#   python build.py --skewer 5.4   (또는 환경 변수 MM507_SKEWER=5.4)
# 여유값은 뱀부랩 H2C·PLA 시험 출력으로 정함(구멍이 설계보다 0.15~0.2 mm 작게 나옴):
#   꼬치 5.2 → 꼭 끼는 5.35(시험 1번 꽉 낌), 도는 5.6(시험 5번 잘 돎)
SKEWER_REF = 5.2                # 배포 파일의 기준 꼬치 지름(잰 값 5.1~5.2 의 굵은 쪽)
SKEWER_D = float(os.environ.get("MM507_SKEWER") or SKEWER_REF)
FIT_ALLOW = 0.15                # 꼭 끼는 구멍 = 꼬치 + 0.15
TURN_ALLOW = 0.40               # 도는 구멍 = 꼬치 + 0.40
FIT_D = round(SKEWER_D + FIT_ALLOW, 3)    # 뒤판·고리·한 몸 부품
TURN_D = round(SKEWER_D + TURN_ALLOW, 3)  # 꼬치 둘레를 도는 부품
RING_D = FIT_D                  # 멈춤 고리 구멍
# 시범 5가지가 모든 검사를 통과하는 꼬치 지름(2026-12-12 build.py --skewer 로 확인).
# 5.4 부터 192 피니언 이뿌리 살 1.98 mm, 5.6 에서 458 걸이 받침 1.93 mm 로 2 mm 아래.
SKEWER_OK = (4.8, 5.3)
RING_OD = 10.0
MIN_WALL = 2.0                  # 살 두께 최소
BED = 256.0                     # 출력판 한 변(다른 학교 프린터도 되게)


# ═════════════════ 구멍 이름 ↔ 좌표 ═════════════════
def hole(name):
    """'F8' → (x, y) 뒤판 구멍 가운데. '바닥 F3' → (x, z) 바닥판 구멍(z = 앞쪽 거리)"""
    s = name.strip()
    floor = s.startswith("바닥")
    if floor:
        s = s.replace("바닥", "").strip()
    c, r = s[0].upper(), int(s[1:])
    i = COLS.index(c)
    if floor:
        if not 1 <= r <= FLOOR_ROWS:
            raise ValueError(name)
        return (X0 + PITCH * i, PITCH * (r - 1))
    if not 1 <= r <= ROWS:
        raise ValueError(name)
    return (X0 + PITCH * i, Y0 + PITCH * (r - 1))


def name_of(x, y, tol=0.01):
    """뒤판 좌표 → 구멍 이름(격자 위가 아니면 None)"""
    i, j = (x - X0) / PITCH, (y - Y0) / PITCH
    if abs(i - round(i)) > tol or abs(j - round(j)) > tol:
        return None
    i, j = int(round(i)), int(round(j))
    if 0 <= i < len(COLS) and 0 <= j < ROWS:
        return f"{COLS[i]}{j + 1}"
    return None


def model_xy(mx, my):
    """3D 모델 좌표(단위) → mm"""
    return (mx * UNIT, my * UNIT)


def snap(x, y):
    """가장 가까운 구멍 좌표와 이름"""
    i = min(max(round((x - X0) / PITCH), 0), len(COLS) - 1)
    j = min(max(round((y - Y0) / PITCH), 0), ROWS - 1)
    p = (X0 + PITCH * i, Y0 + PITCH * j)
    return p, name_of(*p)


def all_holes():
    return [(X0 + PITCH * i, Y0 + PITCH * j) for i in range(len(COLS)) for j in range(ROWS)]


# ═════════════════ 입체 도구 ═════════════════
prism = CM.prism          # prism(평면 모양, z0, z1) → manifold
layers = CM.layers        # layers([(평면 모양, z0, z1), ...])


def fit_hole(x=0.0, y=0.0):
    return Point(x, y).buffer(FIT_D / 2, 64)


def turn_hole(x=0.0, y=0.0):
    return Point(x, y).buffer(TURN_D / 2, 64)


def hex_shape(x=0.0, y=0.0, across=8.0, deg=0.0):
    """육각(마주 보는 변 사이 across) — 함께 도는 두 부품을 물리는 돌기·홈"""
    r = across / 2 / math.cos(math.pi / 6)
    pts = [(x + r * math.cos(math.radians(deg + 30 + 60 * k)), y + r * math.sin(math.radians(deg + 30 + 60 * k))) for k in range(6)]
    return Polygon(pts)


def stadium(a, b, w):
    """두 점 a, b 를 잇는 둥근 끝 막대(폭 w)"""
    return LineString([a, b]).buffer(w / 2, 64)


def gear(z, m=1.0, x=0.0, y=0.0, deg=0.0, bl=0.15):
    """곧은 이 기어(인벌류트, 압력각 20°). bl = 이 두께에서 뺀 틈. 피치 반지름 m·z/2"""
    g = CM.involute_gear(z, m, s=math.pi * m / 2 - bl)
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y)


def to_mesh(m):
    mesh = m.simplify(1e-4).to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(mesh.vert_properties)[:, :3].astype(np.float64),
                           faces=np.asarray(mesh.tri_verts), process=False)


def write_stl(name, m):
    os.makedirs(STL_DIR, exist_ok=True)
    tm = to_mesh(m)
    path = os.path.join(STL_DIR, name)
    tm.export(path)
    return path


def stl_report(path):
    """STL 다시 읽어 물샐틈없음·크기·부피(cm³)"""
    tm = trimesh.load(path, process=True)
    ext = tm.extents
    fits = sorted(ext[:2])[1] <= BED - 6 and ext[2] <= BED - 6
    return dict(watertight=bool(tm.is_watertight), size=[round(float(v), 1) for v in ext],
                volume_cm3=round(float(tm.volume) / 1000, 2), fits=bool(fits), z0=round(float(tm.bounds[0][2]), 3))


def plan(m):
    """입체를 위에서 본 평면 모양(바닥 z=0 한 층 + 위층 합)"""
    return D.man_plan(m)


# ═════════════════ 검사 도구 ═════════════════
def min_wall(g):
    return D.min_wall(g)


def overlap_area(a, b):
    return a.intersection(b).area


def row(name, ok, text):
    return (name, bool(ok), text)


# ═════════════════ 그림 ═════════════════
class Fig(D.Fig):
    """레고판 그림 도구와 같고, 저장만 public/mm507/print/fig 로"""

    def save(self, name, title):
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w:.0f} {self.h:.0f}" '
               f'width="{self.w:.0f}" height="{self.h:.0f}" role="img" aria-label="{title}">\n'
               f'<title>{title}</title>\n{D.STYLE}\n<rect width="100%" height="100%" fill="#ffffff"/>\n'
               + "\n".join(self.out) + "\n</svg>\n")
        os.makedirs(FIG_DIR, exist_ok=True)
        with open(os.path.join(FIG_DIR, name), "w", encoding="utf-8") as fh:
            fh.write(svg)
        return name

    # ── 뒤판 정면도 ──
    def board(self, cols=None, rows=None, labels=True, op=1.0):
        """뒤판(나무색)과 구멍 격자. cols=('C','P'), rows=(3, 12) 로 일부만 그릴 수 있다(가장자리는 물결 없이 잘라 그림)"""
        c0, c1 = (cols or (COLS[0], COLS[-1]))
        r0, r1 = (rows or (1, ROWS))
        i0, i1 = COLS.index(c0), COLS.index(c1)
        xa, xb = X0 + PITCH * i0 - 8, X0 + PITCH * i1 + 8
        ya, yb = Y0 + PITCH * (r0 - 1) - 8, Y0 + PITCH * (r1 - 1) + 8
        if cols is None:
            xa, xb = BOARD_X
        if rows is None:
            ya, yb = BASE_TOP, BOARD_Y[1]
        self.path(box(xa, ya, xb, yb), "#e8d3b0", "#9a7b4f", 1.2, op)
        for i in range(i0, i1 + 1):
            for j in range(r0 - 1, r1):
                x, y = X0 + PITCH * i, Y0 + PITCH * j
                self.path(Point(x, y).buffer(FIT_D / 2, 24), "#fff8ec", "#b08d5c", 0.7, op)
        if labels:
            for i in range(i0, i1 + 1):
                self.text(X0 + PITCH * i, yb + 2.2, COLS[i], "n")
            for j in range(r0 - 1, r1):
                self.text(xa - 2.0, Y0 + PITCH * j - 1.2, str(j + 1), "n", anchor="end")
        return (xa, ya, xb, yb)

    def skewer_end(self, x, y, name=None, dy=7.0):
        """꼬치 끝모습(갈색 원) + 구멍 이름(파랑)"""
        self.path(Point(x, y).buffer(SKEWER_D / 2, 32), "#c8a165", "#6b4f2a", 1.0)
        self.path(Point(x, y).buffer(0.9, 16), "#6b4f2a", "none", 0)
        if name is None:
            name = name_of(x, y)
        if name:
            self.text(x, y + dy, name, "hn")

    def skewer_side(self, x, y0, y1, w=SKEWER_D):
        """꼬치 옆모습(세로 막대)"""
        self.path(box(x - w / 2, min(y0, y1), x + w / 2, max(y0, y1)), "#d9b47a", "#6b4f2a", 0.9)



# ═════════════════ 조립 단계 그림(NNN-steps.svg) ═════════════════
STEP_OLD_FILL, STEP_OLD_LINE = "#eef1f5", "#94a3b8"
_STACK_COL = {"board": ("#e8d3b0", "#9a7b4f"), "ring": ("#dbe3ec", "#64748b"),
              "new": ("#f59e0b", "#b45309"), "old": ("#eef1f5", "#94a3b8"), "gap": (None, None)}


def _tw(t):
    """글자 폭(한글 1, 영문·숫자·기호 0.55)"""
    return sum(1.0 if ord(ch) > 0x2E80 else 0.55 for ch in t)


def _wrap(text, n):
    """폭 n(한글 글자 수)으로 줄 나누기(띄어쓰기 기준)"""
    out, cur = [], ""
    for w in str(text).split(" "):
        if cur and _tw(cur) + 0.4 + _tw(w) > n:
            out.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    if cur:
        out.append(cur)
    return out


def step_sheet(fname, title, steps, cols=None, rows=None, turn=0.0, per_row=3, pw=300, note=None):
    """조립 순서를 칸마다 그린 그림.
    steps: dict 목록. 칸마다
      cap      짧은 설명(두세 줄)                       — 필수
      new      이번에 끼우는 출력 부품(정면 2D, mm)      — 주황 빗금
      old      이미 끼운 부품                            — 회색
      sk       이번에 꽂는 꼬치 구멍 이름 목록           — 갈색 점 + 파란 이름
      sk_old   이미 꽂힌 꼬치                            — 작은 회색 점
      arrows   [(x0, y0, x1, y1)] 움직임 화살표(mm)
      spin     [(cx, cy, r, a0, a1)] 도는 화살표
      stack    꼬치 옆모습: [(이름, 두께 mm, 종류)] 뒤판 쪽부터. 종류 board/ring/new/old/gap
               (rod=False 면 꼬치 막대를 안 그림, stack_title 로 제목을 바꿈)
      text     [(x, y, 글자)] 정면 위 작은 글자(mm)
    cols=('C','P'), rows=(3, 12): 그릴 구멍 범위. turn=90 이면 무대를 반시계로 90° 돌려(옆으로 세워) 그린다."""
    def R(g):
        return affinity.rotate(g, turn, origin=(0, 0)) if turn else g

    def RP(x, y):
        if not turn:
            return x, y
        c, s_ = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        return x * c - y * s_, x * s_ + y * c

    c0, c1 = cols or (COLS[0], COLS[-1])
    r0, r1 = rows or (1, ROWS)
    i0, i1 = COLS.index(c0), COLS.index(c1)
    xa, xb = X0 + PITCH * i0 - 7, X0 + PITCH * i1 + 7
    ya, yb = Y0 + PITCH * (r0 - 1) - 7, Y0 + PITCH * (r1 - 1) + 7
    bx0, by0, bx1, by1 = R(box(xa, ya, xb, yb)).bounds
    sc = (pw - 40) / (bx1 - bx0)
    board_h = (by1 - by0) * sc + 26
    chars = int((pw - 16) / 11.5)
    caps = [_wrap(st["cap"], chars) for st in steps]
    nrow = (len(steps) + per_row - 1) // per_row
    rows_ = [list(range(r * per_row, min(len(steps), (r + 1) * per_row))) for r in range(nrow)]
    stack_hs = [74 if any(steps[k].get("stack") for k in ks) else 0 for ks in rows_]
    phs = [26 + board_h + stack_hs[r] + max(len(caps[k]) for k in ks) * 15 + 14 for r, ks in enumerate(rows_)]
    top = 44 + (16 * len(note) if note else 0)
    W = per_row * pw + (per_row + 1) * 12
    f = Fig(W, top + sum(h + 12 for h in phs) + 8)
    f.text(16, 28, title, "h", "start", px=True)
    if note:
        for k, line in enumerate(note):
            f.text(16, 48 + 16 * k, line, "s", "start", px=True)
    for k, st in enumerate(steps):
        r_ = k // per_row
        ph, stack_h = phs[r_], stack_hs[r_]
        px = 12 + (k % per_row) * (pw + 12)
        py = top + sum(h + 12 for h in phs[:r_])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/>'
              f'<text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        # 정면도(칸 밖으로 나가는 바닥판 등은 잘라 설명 글자와 겹치지 않게)
        f.raw(f'<clipPath id="stc{k}"><rect x="{px}" y="{py}" width="{pw}" height="{26 + board_h}"/></clipPath><g clip-path="url(#stc{k})">')
        f.at(px + 26 - bx0 * sc, py + 30 + by1 * sc, sc)
        f.path(R(box(xa, ya, xb, yb)), "#e8d3b0", "#9a7b4f", 1.0)
        for i in range(i0, i1 + 1):
            for j in range(r0 - 1, r1):
                f.path(R(Point(X0 + PITCH * i, Y0 + PITCH * j).buffer(FIT_D / 2, 16)), "#fff8ec", "#b08d5c", 0.5)
        for i in range(i0, i1 + 1):
            f.text(*RP(X0 + PITCH * i, yb + 1.5), COLS[i], "n")
        for j in range(r0 - 1, r1):
            tx, ty = RP(xa - 3.5, Y0 + PITCH * j - 1.2)
            f.text(tx, ty, str(j + 1), "n")
        for g in st.get("old", []):
            f.path(R(g), STEP_OLD_FILL, STEP_OLD_LINE, 0.9)
        for h in st.get("sk_old", []):
            f.path(R(Point(*hole(h)).buffer(SKEWER_D / 2, 16)), "#e7d6b8", "#a08660", 0.7)
        for g in st.get("new", []):
            f.printed(R(g), 0.95)
        for h in st.get("sk", []):
            x, y = RP(*hole(h))
            f.path(Point(x, y).buffer(SKEWER_D / 2 + 0.4, 24), "#c8a165", "#6b4f2a", 1.0)
            f.path(Point(x, y).buffer(0.9, 12), "#6b4f2a", "none", 0)
            f.raw(f'<text x="{f.xy(x, y)[0]:.1f}" y="{f.xy(x, y)[1] - 7:.1f}" text-anchor="middle" font-size="10.5" '
                  f'font-weight="bold" fill="#1d4ed8" stroke="#fff" stroke-width="2.6" paint-order="stroke">{h}</text>')
        for x0_, y0_, x1_, y1_ in st.get("arrows", []):
            a0, a1 = RP(x0_, y0_), RP(x1_, y1_)
            f.line(a0[0], a0[1], a1[0], a1[1], "arr", False, True)
        for cx, cy, r, a0, a1 in st.get("spin", []):
            c = RP(cx, cy)
            f.arc_arrow(c[0], c[1], r, a0 + turn, a1 + turn)
        for x, y, t in st.get("text", []):
            tx, ty = RP(x, y)
            f.text(tx, ty, t, "s")
        f.raw('</g>')
        # 꼬치 옆모습
        yy = py + 26 + board_h
        if st.get("stack"):
            f.raw(f'<text x="{px + 10}" y="{yy + 4}" font-size="10" fill="#475569">{st.get("stack_title", "꼬치 옆모습(왼쪽 뒤판 → 오른쪽 앞)")}</text>')
            tot = sum(t for _, t, _ in st["stack"])
            kx = min(6.0, (pw - 40) / max(tot, 1))
            x = px + 16
            cy = yy + 38
            if st.get("rod", True):
                f.raw(f'<rect x="{x - 8}" y="{cy - 2.5}" width="{tot * kx + 18}" height="5" fill="#d9b47a" stroke="#6b4f2a" stroke-width="0.7"/>')
            nl = 0
            for lab, t, kind in st["stack"]:
                fill, line = _STACK_COL.get(kind, _STACK_COL["old"])
                w = t * kx
                if fill:
                    f.raw(f'<rect x="{x:.1f}" y="{cy - 12}" width="{w:.1f}" height="24" fill="{fill}" stroke="{line}" stroke-width="0.8"/>')
                if lab:
                    ty = cy + 24 if nl % 2 == 0 else cy - 16
                    nl += 1
                    f.raw(f'<text x="{x + w / 2:.1f}" y="{ty:.1f}" text-anchor="middle" font-size="9" fill="#334155">{lab}</text>')
                x += w
        # 설명
        yc = py + 26 + board_h + stack_h + 12
        for n, line in enumerate(caps[k]):
            f.raw(f'<text x="{px + 10}" y="{yc + 15 * n:.1f}" font-size="12.5" fill="#16202e">{line}</text>')
    return f.save(fname, title)

def notes(f, y, lines, color=None, x=20):
    return D.notes(f, y, lines, color, x)


__all__ = [n for n in dir() if not n.startswith("_")]
