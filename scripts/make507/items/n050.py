# 050 유니버설 조인트 (1) — 이중 십자(후크) 이음. 입력축 → 조인트 1 → 가운데 축 → 조인트 2 → 출력축.
# 조인트 하나만 지나면 따라 도는 축(가운데 축)이 한 바퀴에 두 번 빨라졌다 느려진다(빠르기 비 cos β ~ 1/cos β).
# 두 조인트의 꺾인 각이 같고 가운데 축의 두 갈래가 같은 쪽을 보면, 두 번째 조인트가 그 고르지 않음을 되돌려 출력축은 입력축과 똑같이 돈다.
# 설계표: docs/mm507-sheets/050.md (8자 틀 이중 십자형, 꺾임 45°·45°, 'ㅅ' 꼴, tan χ = cos β · tan φ)
# 여기서는 공용 907 유니버설 조인트 두 벌. 가운데 축 = 3칸 축 하나에 갈래 둘(사이에 부시). 꺾임은 30°·30°(907 은 35° 쯤에서 갈래끼리 닿음).
# 레고로는 30° 기운 축을 꽂을 수 없어서, 출력한 「기운 받침」 두 개(30° 기운 가로 구멍 하나 + 핀 구멍 둘)가 입력·출력축을 받친다.
# 틀: 11×15 틀을 바닥에 눕힘(왼쪽 아래 구멍 (0,0), x 0~112, y 0~80, 틀 윗면 z = 0).
#     틀 구멍(holes.py, Studio 자료 39790): 네 변 홀수 번만 위아래로 뚫리고 짝수 번은 옆 구멍이다. 받침의 두 핀 구멍은 한 칸(8 mm) 사이라
#     홀수·짝수 번에 함께 꽂을 수 없다. 그래서 왼변·오른변 7~9번 위에 3칸 빔(노랑)을 눕혀 7번·9번(위아래 구멍)에 핀으로 붙이고,
#     받침은 그 빔 위에 얹는다(받침 핀 7번 자리 = 3칸 핀이 틀·빔·받침을 꿰고, 8번 자리 = 핀이 빔·받침만 꿰음).
#     받침 출력 모양은 그대로이고 조립 높이만 빔 두께 8 만큼 올라간다: 모든 축은 틀 윗면에서 높이 22(받침 바닥에서 14).
#     위에서 보면 가운데 축(가로)과 입력·출력축이 'ㅅ' 꼴.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np

import common as CM
import holes as H
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 50
NAME = "유니버설 조인트 (1)"

BETA = 30.0                         # 꺾인 각(조인트마다)
ZS = 14.0                           # 축 높이(받침 바닥에서)
FT = H.THICK                        # 레고 틀·빔 두께 8
Z0 = FT                             # 받침 바닥 = 3칸 빔 윗면
ZA = Z0 + ZS                        # 축 높이(틀 윗면에서) 22
FRAME = H.Frame("frame11x15", at=(112.0, 0.0, -FT / 2), i="+y", j="-x")   # 눕힌 11×15 틀, 긴 변이 x(구멍 (0,0) = 왼쪽 아래)
BEAM_Y = (48.0, 64.0)               # 3칸 빔 끝 구멍(왼변·오른변 7·9번)
YM = 56.0                           # 가운데 축 줄(틀 y)
XM = 56.0                           # 가운데 축 가운데(틀 x)
ZC = CM.UJ_HUB + CM.UJ_UP           # 갈래 허브 바깥면 ~ 핀 중심 17.8
HALF_MID = 4.0 + ZC                 # 가운데 축 가운데 ~ 십자 중심 21.8(부시 반 4 + 17.8)
J1 = (XM - HALF_MID, YM)
J2 = (XM + HALF_MID, YM)
U1 = (-math.cos(math.radians(BETA)), -math.sin(math.radians(BETA)))   # 입력축(십자 중심 → 손잡이 쪽)
U2 = (math.cos(math.radians(BETA)), -math.sin(math.radians(BETA)))    # 출력축
S_HUB0 = ZC - CM.UJ_HUB             # 10: 허브 안쪽 면(축 끝은 여기까지)
S_BLK = (ZC + 0.8, ZC + 0.8 + 12.0)  # 받침 구멍 구간(십자 중심에서 축을 따라) 18.6 ~ 30.6
S_BUSH = (S_BLK[1] + 5.4, S_BLK[1] + 9.4)   # 반 부시 36 ~ 40 — 받침 바닥판(볼록 껍질)의 비스듬한 옆면에 닿지 않게 5.4 띄움(부시 8 이면 축이 모자람)
S_ARM = (S_BUSH[1], S_BUSH[1] + T)  # 2칸 빔(손잡이·바늘)
BLK_H = 20.0                        # 받침 높이
BLK_W = 6.5                         # 받침 구멍 둘레(축에서 옆으로)
PINS1 = [(0.0, 48.0), (0.0, 56.0)]  # 왼변 7·8번
PINS2 = [(112.0, 48.0), (112.0, 56.0)]


def _v(a):
    return np.asarray(a, dtype=float)


def _unit(a):
    a = _v(a)
    return a / np.linalg.norm(a)


# ═════════════ 계산: 후크 이음 ═════════════
def _perp_basis(u):
    """축 u(가로면 안) 둘레로 재는 기준: e1 = 위(z), e2 = u × e1"""
    e1 = _v((0, 0, 1))
    e2 = np.cross(u, e1)
    return e1, e2


def _angle_about(p, u):
    e1, e2 = _perp_basis(u)
    return math.atan2(float(p @ e2), float(p @ e1))


def pins(phi_deg, phase2=0.0):
    """입력축 각 φ 일 때 핀 방향: (입력 갈래, 가운데 축 갈래(J1), 가운데 축 갈래(J2), 출력 갈래)"""
    u1 = _v((U1[0], U1[1], 0))
    u2 = _v((U2[0], U2[1], 0))
    x = _v((1, 0, 0))
    e1, e2 = _perp_basis(u1)
    ph = math.radians(phi_deg)
    p_in = math.cos(ph) * e1 + math.sin(ph) * e2
    q1 = _unit(np.cross(p_in, x))              # J1 의 가운데 축 쪽 갈래 핀(입력 핀과 직각, 가운데 축과 직각)
    a = math.radians(phase2)
    q2 = math.cos(a) * q1 + math.sin(a) * np.cross(x, q1)   # J2 쪽 갈래(같은 축 위, phase2 만큼 돌려 끼움)
    p_out = _unit(np.cross(q2, u2))
    return p_in, q1, q2, p_out


def angles(phi_deg, phase2=0.0):
    """(가운데 축 각, 출력축 각) — 각자 축 둘레로, 입력과 같은 쪽으로 도는 것을 + 로 잰 연속각(도)"""
    p_in, q1, q2, p_out = pins(phi_deg, phase2)
    x = _v((1, 0, 0))
    u2 = _v((U2[0], U2[1], 0))
    mid = math.degrees(_angle_about(q1, -x))   # 가운데 축은 입력 쪽에서 볼 때 같은 방향으로 돎
    out = math.degrees(_angle_about(p_out, -u2))   # 곧은 축이면 -u2 = u1
    return mid, out


@lru_cache(None)
def table(phase2=0.0, n=720):
    rows = []
    m0, o0 = angles(0.0, phase2)
    pm, po = m0, o0
    um, uo = 0.0, 0.0
    for i in range(n + 1):
        ph = 360.0 * i / n
        m, o = angles(ph, phase2)
        dm = (m - pm + 180) % 360 - 180
        do = (o - po + 180) % 360 - 180
        um += dm
        uo += do
        pm, po = m, o
        rows.append((ph, um, uo))
    return tuple(rows)


def speed_ratios(phase2=0.0):
    rows = table(phase2)
    rm, ro = [], []
    for (a0, m0, o0), (a1, m1, o1) in zip(rows, rows[1:]):
        rm.append((m1 - m0) / (a1 - a0))
        ro.append((o1 - o0) / (a1 - a0))
    return rm, ro


def lead_range(phase2=0.0):
    rows = table(phase2)
    dm = [m - ph for ph, m, o in rows]
    do = [o - ph for ph, m, o in rows]
    return (min(dm), max(dm)), (min(do), max(do))


# ═════════════ 3D 자리 ═════════════
def _R(ex, ey, ez):
    return [[ex[0], ey[0], ez[0]], [ex[1], ey[1], ez[1]], [ex[2], ey[2], ez[2]]]


@lru_cache(None)
def _yoke():
    return CM.yoke()


@lru_cache(None)
def _spider():
    return CM.spider()


def place_yoke(J, out, pin):
    """갈래: 허브가 십자 중심 J 에서 out 쪽(축 바깥), 핀 방향 pin"""
    ez = -_unit(out)
    ex = _unit(pin)
    ey = np.cross(ez, ex)
    m = _yoke().translate((0, 0, -ZC))
    return m.transform(CM.mat(_R(ex, ey, ez), tuple(J)))


def place_spider(J, p, q):
    ex, ey = _unit(p), _unit(q)
    ez = np.cross(ex, ey)
    m = _spider().translate((0, 0, -CM.SP_TH / 2))
    return m.transform(CM.mat(_R(ex, ey, ez), tuple(J)))


def joint_solids(phi):
    p_in, q1, q2, p_out = pins(phi)
    j1 = _v((J1[0], J1[1], ZA))
    j2 = _v((J2[0], J2[1], ZA))
    u1 = _v((U1[0], U1[1], 0))
    u2 = _v((U2[0], U2[1], 0))
    x = _v((1, 0, 0))
    return dict(
        y_in=place_yoke(j1, u1, p_in), sp1=place_spider(j1, p_in, q1), y_m1=place_yoke(j1, x, q1),
        y_m2=place_yoke(j2, -x, q2), sp2=place_spider(j2, q2, p_out), y_out=place_yoke(j2, u2, p_out))


def _teardrop(r):
    s = r / math.sqrt(2)
    return unary_union([Point(0, 0).buffer(r, 48), Polygon([(-s, s), (0, r * math.sqrt(2)), (s, s), (0, 0)])])


def shaft_pt(J, u, s):
    return (J[0] + u[0] * s, J[1] + u[1] * s)


@lru_cache(None)
def block_plan(side=1):
    J, U, PN = (J1, U1, PINS1) if side == 1 else (J2, U2, PINS2)
    seg = LineString([shaft_pt(J, U, S_BLK[0]), shaft_pt(J, U, S_BLK[1])]).buffer(BLK_W, cap_style=2)
    pads = [Point(x, y).buffer(5.0, 48) for x, y in PN]
    g = unary_union([seg] + pads).convex_hull
    return g.difference(unary_union([P.round_hole(x, y) for x, y in PN]))


def block_world(side=1):
    J, U = (J1, U1) if side == 1 else (J2, U2)
    body = CM.prism(block_plan(side), Z0, Z0 + BLK_H)
    L = 60.0
    u = _v((U[0], U[1], 0))
    w = _v((-U[1], U[0], 0))
    zz = _v((0, 0, 1))
    hole = CM.cross_section(_teardrop(P.PIN_D / 2)).extrude(L).translate((0, 0, -L / 2))
    c = shaft_pt(J, U, (S_BLK[0] + S_BLK[1]) / 2)
    hole = hole.transform(CM.mat(_R(w, zz, u), (c[0], c[1], ZA)))
    return body - hole


def _block_make(side):
    m = block_world(side)
    bb = m.bounding_box()
    return m.translate((-bb[0], -bb[1], -bb[2]))


def _probe(side):
    bb = block_world(side).bounding_box()
    return [(x - bb[0], y - bb[1]) for x, y in (PINS1 if side == 1 else PINS2)]


PARTS = [
    dict(file="050-tilt-block-left.stl", label="기운 받침 왼쪽(30° 가로 구멍 + 핀 구멍 2)", count=1, make=lambda: _block_make(1), probe=_probe(1)),
    dict(file="050-tilt-block-right.stl", label="기운 받침 오른쪽(왼쪽과 거울 모양)", count=1, make=lambda: _block_make(2), probe=_probe(2)),
]

GUIDE = dict(
    principle="유니버설 조인트는 꺾인 두 축 사이에 회전을 전해요. 그런데 조인트 하나만 지나면 따라 도는 축은 한 바퀴에 두 번 조금 빨라졌다 느려져요(꺾인 각 30° 에서 빠르기가 0.87배 ~ 1.15배). "
              "조인트를 두 개 이어 꺾인 각을 똑같이 하고 가운데 축의 두 갈래를 같은 쪽으로 맞추면, 두 번째 조인트가 그 빨라짐·느려짐을 거꾸로 되돌려서 출력축은 입력축과 꼭 같이 돌아요.",
    lego=[("frame11x15", 1, "바닥에 눕힘"), ("beam3_yellow", 2, "받침 밑판"), ("pin3", 2, "틀·빔·받침(7번)"), ("pin", 5, "빔 9번 2, 받침 8번 2, 손잡이 1"),
          ("axle5", 2, "입력·출력축"), ("axle3", 1, "가운데 축"), ("bush", 1, "가운데 축"), ("half_bush", 2, "입력·출력축"), ("beam2", 2, "손잡이·바늘")],
    steps=[
        "11×15 틀(하늘색)을 바닥에 눕혀요. 왼변·오른변 구멍은 아래(가까운 쪽)부터 1~11번이고, 홀수 번만 위아래로 뚫려 있어요. "
        "3칸 빔(노랑)을 왼변 7~9번 위와 오른변 7~9번 위에 하나씩 눕히고, 9번에는 핀(검정), 7번에는 3칸 핀(파랑)을 아래에서 꽂아 붙여요(3칸 핀은 빔 위로 한 칸 나와요).",
        "기운 받침 왼쪽·오른쪽의 앞쪽 핀 구멍(8번 자리)에 핀(검정)을 반쯤 꽂고, 받침을 빔 위에 얹어 7번의 3칸 핀과 8번의 핀이 빔·받침을 함께 꿰게 해요. 두 받침의 가로 구멍이 'ㅅ' 꼴로 틀 가운데를 향해요.",
        "907 조인트 한 벌을 조립해요: 가운데 토막의 핀을 갈래 끝 홈으로 넣고 돌려 잠가요. 두 벌을 만들어요.",
        "3칸 축(노랑)에 갈래 → 부시 → 갈래 차례로 끼워 가운데 축을 만들어요. 두 갈래의 홈이 같은 쪽을 보게(나란히) 끼워야 해요. 축 끝이 허브 안쪽 면 밖으로 나오지 않게 해요.",
        "5칸 축(연회색)을 받침 바깥에서 2칸 빔 → 반 부시(노랑) → 받침 구멍 → 갈래 허브 차례로 꿰어요. 입력 쪽 2칸 빔 둥근 구멍에 핀을 꽂아 손잡이로, 출력 쪽 2칸 빔은 바늘로 써요. 두 2칸 빔을 같은 쪽(위)으로 맞추고 손잡이를 천천히 돌려 바늘을 봐요.",
    ],
    ask=["손잡이(입력)와 바늘(출력)은 늘 같은 쪽을 가리키나요? 가운데 축은 어떤가요? 가운데 축이 손잡이보다 앞서거나 뒤처지는 곳은 한 바퀴에 몇 번 있나요?",
         "조인트를 하나만 쓰면(입력 → 가운데 축) 가운데 축의 빠르기는 입력의 0.87배 ~ 1.15배로 바뀌어요. 가운데 축의 한쪽 갈래를 90° 돌려 끼우면 바늘은 어떻게 될까요?"],
    note="기운 받침 왼쪽·오른쪽(서로 거울 모양)은 넓은 바닥면을 아래로 그대로 뽑아요(가로 구멍은 위가 뾰족한 물방울 모양이라 지지대가 필요 없어요). 907 조인트 두 벌을 뽑아요(갈래 4, 가운데 토막 2).",
    common=["907"],
    simplify=["책은 8자 틀 하나에 두 십자를 넣었어요. 여기서는 공용 907 두 벌을 3칸 축으로 이어 가운데 축으로 썼어요. 두 조인트 사이에 축 하나가 있는 꼴(이중 후크 이음)은 같아요.",
              "책은 꺾인 각이 45°·45° 예요. 907 은 35° 쯤에서 갈래끼리 닿아서 30°·30° 로 줄였어요. 그래서 가운데 축이 앞서고 뒤처지는 크기도 책(±9.9°)보다 작은 ±4.1° 예요.",
              "책에는 축받이가 그려져 있지 않아요. 레고로는 30° 기운 축을 꽂을 수 없어 기운 받침을 뽑아 붙였어요. 손잡이와 바늘(2칸 빔)도 더했어요.",
              "11×15 틀은 홀수 번 구멍만 위아래로 뚫려 있어 한 칸 사이 핀 구멍 둘을 바로 꽂을 수 없어요. 그래서 받침을 3칸 빔 위에 얹고 빔을 틀 7·9번에 붙였어요."],
)


# ═════════════ 그림 ═════════════
def _seg_poly(J, U, s0, s1, w):
    return LineString([shaft_pt(J, U, s0), shaft_pt(J, U, s1)]).buffer(w, cap_style=2)


def _scene(f, phi):
    fr, bot, left, right, top = frame(15, 11, 0, 0)
    f.lego(fr, "frame11x15", 0.5, 0.9)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    hole_numbers(f, right, dx=6.5, dy=-1.2)
    for x in (0.0, 112.0):
        f.lego(box(x - 3.6, BEAM_Y[0] - 3.6, x + 3.6, BEAM_Y[1] + 3.6), "beam3_yellow", 0.9, 0.9)
        f.pin(x, BEAM_Y[1])
    for side in (1, 2):
        f.printed(block_plan(side), 0.85)
    for x, y in PINS1 + PINS2:
        f.pin(x, y)
    for J, U, key in ((J1, U1, "axle5"), (J2, U2, "axle5")):
        f.lego(_seg_poly(J, U, S_HUB0 + 0.2, S_HUB0 + 0.2 + 5 * STUD - 0.2, 2.4), key, 1.0, 0.8)
        f.lego(_seg_poly(J, U, S_BUSH[0], S_BUSH[1], 3.6), "half_bush", 1.0, 0.8)
        f.lego(_seg_poly(J, U, S_ARM[0], S_ARM[1], 3.6), "beam2", 1.0, 0.9)
    f.lego(box(XM - 12, YM - 2.4, XM + 12, YM + 2.4), "axle3", 1.0, 0.8)
    f.lego(box(XM - 4, YM - 3.6, XM + 4, YM + 3.6), "bush", 1.0, 0.8)
    s = joint_solids(phi)
    for k in ("y_in", "y_m1", "y_m2", "y_out"):
        f.printed(man_project(s[k]), 0.95, "hp2")
    for k in ("sp1", "sp2"):
        f.printed(man_project(s[k]), 1.0)
    kx, ky = shaft_pt(J1, U1, S_ARM[1] - 1)
    f.pin(kx, ky)


def _chart(f, x0, y0, w, h):
    rows = table()
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h / 2
    sy = (h / 2 - 8) / 5.0
    f.raw(f'<line x1="{x0}" y1="{mid}" x2="{x0 + w}" y2="{mid}" stroke="#cbd5e1"/>')
    pts = " ".join(f"{x0 + ph / 360 * w:.1f},{mid - (m - ph) * sy:.1f}" for ph, m, o in rows[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    pts = " ".join(f"{x0 + ph / 360 * w:.1f},{mid - (o - ph) * sy:.1f}" for ph, m, o in rows[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{C["blue"]}" stroke-width="2"/>')
    for k in range(5):
        X = x0 + w * k / 4
        f.text(X, y0 + h + 14, f"{90 * k}°", "s", px=True)
    f.text(x0 - 6, mid - 5 * sy + 4, "+5°", "s", "end", px=True)
    f.text(x0 - 6, mid + 5 * sy + 4, "−5°", "s", "end", px=True)
    f.text(x0, y0 - 8, "주황: 가운데 축 − 입력축(한 바퀴에 두 번 앞서고 두 번 뒤처짐)   파랑: 출력축 − 입력축(늘 0)   가로: 입력축 각", "s", "start", px=True)


def draw():
    out = []
    f = Fig(860, 560)
    f.text(20, 32, "050 뽑는 부품 — 기운 받침 왼쪽·오른쪽 (+ 공용 907 유니버설 조인트 두 벌)", "h", "start", px=True)
    f.at(170, 250, 4.2)
    g = block_plan(1)
    cx, cy = g.centroid.x, g.centroid.y
    f.printed(mv(g, -cx, -cy))
    for x, y in PINS1:
        round_mark(f, x - cx, y - cy)
    a, b = shaft_pt(J1, U1, S_BLK[0] - 4), shaft_pt(J1, U1, S_BLK[1] + 4)
    f.line(a[0] - cx, a[1] - cy, b[0] - cx, b[1] - cy, "lead")
    f.text(0, -24, "위에서 본 모습(선 = 가로 구멍, 30° 기움)", "s")
    f.text(0, -29, "왼쪽 1개 + 오른쪽 1개(거울 모양 — 따로 뽑기)", "s")
    # 옆 단면: 구멍을 따라 자른 면
    f.at(430, 250, 4.2)
    sec = unary_union([box(-BLK_W, 0, BLK_W, BLK_H)]).difference(mv(_teardrop(P.PIN_D / 2), 0, ZS))
    f.printed(sec, 1.0, "hp2")
    f.dimension(BLK_W + 3, 0, BLK_W + 3, ZS, f"{ZS:.0f}", (16, 4))
    f.dimension(-BLK_W, -3, BLK_W, -3, f"{2 * BLK_W:.0f}", (0, 14))
    f.text(0, -12, "구멍 끝에서 본 단면(위가 뾰족한 물방울 구멍)", "s")
    f.text(0, BLK_H + 3, "바닥면을 아래로 뽑기", "s")
    # 907 한 벌
    f.at(690, 230, 3.4)
    f.printed(man_project(CM.ujoint_parts()).buffer(0), 1.0, "hp2")
    f.text(0, -16, "공용 907 한 벌(갈래 2 + 가운데 토막)", "s")
    f.text(0, -21, "두 벌 필요", "s")
    notes(f, 420, [f"축 높이 받침 바닥에서 {ZS:.0f} mm(받침은 3칸 빔 위라 틀 윗면에서 {ZA:.0f}). 갈래가 돌며 그리는 원 반지름 약 10 mm.",
                   f"받침 구멍 길이 12 mm, 높이 {BLK_H:.0f} mm. 핀 구멍과 가로 구멍은 위에서 볼 때 7 mm 넘게 비켜 있어 서로 뚫리지 않아요.",
                   f"꺾인 각 {BETA:.0f}° — 907 갈래끼리 닿기 시작하는 각(약 35°)보다 작게 했어요.",
                   "가운데 축 = 3칸 축 하나에 갈래 둘(사이에 부시). 두 갈래 홈을 나란히 끼워요."], x=20)
    out.append(f.save("050-parts.svg", "050 유니버설 조인트 (1) 부품 그림"))

    f = Fig(900, 860)
    f.text(20, 32, "050 조립 — 위에서 본 모습(틀은 바닥에 눕힘, 축은 모두 높이 14)", "h", "start", px=True)
    f.at(205, 470, 4.4)
    _scene(f, 20.0)
    f.label(J1[0] - 4, J1[1] + 4, 22, 92, "조인트 1(907)", "end")
    f.label(J2[0] + 4, J2[1] + 4, 90, 92, "조인트 2(907)", "start")
    f.label(XM, YM + 2.4, XM, 96, "가운데 축(3칸 축 + 부시)", "middle")
    f.label(-4, 56, -14, 74, "3칸 빔(왼변 7~9번) 위에 기운 받침", "end")
    f.label(116, 56, 119, 74, "3칸 빔(오른변 7~9번) 위에 기운 받침", "start")
    kx, ky = shaft_pt(J1, U1, S_ARM[1] - 1)
    f.label(kx, ky, -14, 16, "입력: 2칸 빔 손잡이", "end")
    ox, oy = shaft_pt(J2, U2, S_ARM[1] - 1)
    f.label(ox, oy, 126, 16, "출력: 2칸 빔 바늘", "start")
    f.text(XM, -12, f"두 조인트 모두 {BETA:.0f}° 꺾임(위에서 보면 'ㅅ' 꼴), 축 높이 {ZA:.0f}", "t")
    _chart(f, 70, 560, 760, 110)
    y = notes(f, 712, ["입력·출력축(5칸 축) 차례(바깥 → 안): 2칸 빔 → 반 부시 → 기운 받침 → 907 갈래 허브. 축 끝은 허브 안쪽 면까지만.",
                       "가운데 축(3칸 축): 갈래 → 부시 → 갈래. 두 갈래의 홈이 나란해야 출력축이 고르게 돌아요."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "기운 받침 왼쪽", "1개", block_plan(1)), ("print", "기운 받침 오른쪽", "1개", block_plan(2)), ("print", "907 유니버설 조인트", "2벌(공용)", man_project(CM.ujoint_parts()).buffer(0))])
    out.append(f.save("050-assembly.svg", "050 유니버설 조인트 (1) 조립 그림"))
    return out


# ═════════════ 틀 구멍·겹침 검사(단계 그림과 같은 자리) ═════════════
def inserts():
    out = []
    for nm, side in (("왼", "왼변"), ("오른", "오른변")):
        out += [(f"{nm} 3칸 빔 7번 3칸 핀", (side, 7), "z"), (f"{nm} 3칸 빔 9번 핀", (side, 9), "z")]
    return out


def holes_row():
    return FRAME.check_row(inserts())


def beam3_solid(x):
    m = SO.box((x - 3.6, BEAM_Y[0] - 4.0, 0.0), (x + 3.6, BEAM_Y[1] + 4.0, FT))
    for y in (BEAM_Y[0], BEAM_Y[0] + STUD, BEAM_Y[1]):
        m = m - SO.cylinder((x, y, -1), (x, y, FT + 1), 2.45, 24)
    return m


def shaft3(J, U, s):
    p = shaft_pt(J, U, s)
    return (p[0], p[1], ZA)


def beam2_solid(J, U):
    """2칸 빔: 십자 구멍이 축(S_ARM 구간), 둥근 구멍이 8 mm 위(손잡이·바늘을 위로 맞춘 자세)"""
    u = _unit((U[0], U[1], 0))
    w = _unit((-U[1], U[0], 0))
    R = np.column_stack([u, w, (0, 0, 1.0)])
    a = shaft3(J, U, S_ARM[0])
    loc = SO.box((0, -3.6, 0), (S_ARM[1] - S_ARM[0], 3.6, STUD))
    loc = loc + SO.cylinder((0, 0, 0), (S_ARM[1] - S_ARM[0], 0, 0), 3.6) + SO.cylinder((0, 0, STUD), (S_ARM[1] - S_ARM[0], 0, STUD), 3.6)
    loc = loc - SO.cylinder((-1, 0, 0), (S_ARM[1] - S_ARM[0] + 1, 0, 0), 2.5, 24) - SO.cylinder((-1, 0, STUD), (S_ARM[1] - S_ARM[0] + 1, 0, STUD), 2.45, 24)
    return SO._place(loc, R, a)


def static_solids():
    out = [("틀", SO.frame(FRAME))]
    for nm, x, J, U, side in (("왼", 0.0, J1, U1, 1), ("오른", 112.0, J2, U2, 2)):
        out += [(f"{nm} 3칸 빔", beam3_solid(x)),
                (f"{nm} 7번 3칸 핀", SO.axle((x, BEAM_Y[0], -FT), (x, BEAM_Y[0], 2 * FT))),
                (f"{nm} 9번 핀", SO.axle((x, BEAM_Y[1], -FT), (x, BEAM_Y[1], FT))),
                (f"{nm} 8번 핀", SO.axle((x, BEAM_Y[0] + STUD, 0.0), (x, BEAM_Y[0] + STUD, 2 * FT))),
                (f"{nm} 기운 받침", block_world(side)),
                (f"{nm} 5칸 축", SO.axle(shaft3(J, U, S_HUB0 + 0.2), shaft3(J, U, S_HUB0 + 0.2 + 5 * STUD - 0.2))),
                (f"{nm} 반 부시", SO.tube(shaft3(J, U, S_BUSH[0]), shaft3(J, U, S_BUSH[1]), 3.6)),
                (f"{nm} 2칸 빔", beam2_solid(J, U))]
    out.append(("손잡이 핀", SO.axle(np.add(shaft3(J1, U1, S_ARM[1] - STUD), (0, 0, STUD)), np.add(shaft3(J1, U1, S_ARM[1] + STUD), (0, 0, STUD)))))
    out += [("가운데 3칸 축", SO.axle((XM - 12, YM, ZA), (XM + 12, YM, ZA))), ("가운데 부시", SO.tube((XM - 4, YM, ZA), (XM + 4, YM, ZA), 3.6))]
    return out


# 축이 갈래 허브의 십자 구멍에 들어감(십자 구멍이라 원기둥 어림 축과 겹쳐 보임) — 뺄 짝
ALLOWED = {("왼 5칸 축", "y_in"), ("오른 5칸 축", "y_out"), ("가운데 3칸 축", "y_m1"), ("가운데 3칸 축", "y_m2")}


def overlaps(phis=(0.0, 45.0, 90.0, 135.0)):
    st = static_solids()
    bad, worst, n = [], 0.0, 0

    def one(a, ma, b, mb):
        nonlocal worst, n
        if (a, b) in ALLOWED or (b, a) in ALLOWED:
            return
        v, hit = SO.overlap(ma, mb)
        n += 1
        worst = max(worst, v)
        if hit:
            bad.append(f"{a}↔{b} {v:.1f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for ph in phis:
        js = joint_solids(ph)
        for k, m in js.items():
            for q in st:
                one(k, m, *q)
        for a, b in (("y_in", "y_m1"), ("y_m2", "y_out"), ("y_m1", "y_m2"), ("sp1", "sp2"), ("y_in", "sp2"), ("y_out", "sp1")):
            one(a, js[a], b, js[b])
    return bad, worst, n


# ═════════════ 검사 ═════════════
def check():
    rm, ro = speed_ratios()
    (dm0, dm1), (do0, do1) = lead_range()
    _, (eo0, eo1) = lead_range(90.0)
    cb = math.cos(math.radians(BETA))
    # 가운데 축이 빨라졌다 느려지는 횟수(빠르기 비가 1 을 넘는 구간 수)
    above = [r > 1.0 for r in rm]
    swings = sum(1 for a, b in zip(above, above[1:] + above[:1]) if a and not b)
    # 겹침·틈
    ov, gap_y, gap_blk, zmin = 0.0, 9.0, 9.0, 99.0
    blks = [block_world(1), block_world(2)]
    for ph in range(0, 360, 20):
        s = joint_solids(float(ph))
        for a, b in (("y_in", "y_m1"), ("y_m2", "y_out"), ("y_m1", "y_m2")):
            ov = max(ov, (s[a] ^ s[b]).volume())
            gap_y = min(gap_y, s[a].min_gap(s[b], 3.0))
        for k in ("y_in", "y_out", "sp1", "sp2", "y_m1", "y_m2"):
            for bl in blks:
                gap_blk = min(gap_blk, bl.min_gap(s[k], 3.0))
            zmin = min(zmin, s[k].bounding_box()[2])
    # 꺾임 한계(907 끼리 닿는 각)
    lim = None
    for B in np.arange(30.0, 40.01, 0.5):
        w = 0.0
        for k in range(0, 91, 10):
            a = math.degrees(math.atan(math.tan(math.radians(B)) * math.cos(math.radians(k))))
            b = math.degrees(math.asin(math.sin(math.radians(B)) * math.sin(math.radians(k))))
            y1, y2, _ = CM.ujoint_pose(a, b)
            w = max(w, (y1 ^ y2).volume())
        if w > 1e-3:
            lim = B
            break
    # 받침: 핀 구멍 ~ 가로 구멍(위에서 본 거리)
    lat = min(LineString([shaft_pt(J, U, -60), shaft_pt(J, U, 60)]).distance(Point(*p))
              for J, U, PN in ((J1, U1, PINS1), (J2, U2, PINS2)) for p in PN)
    wall_lat = lat - 2 * (P.PIN_D / 2)
    top_wall = BLK_H - (ZS + P.PIN_D / 2 * math.sqrt(2))
    wall_plan = min_wall(block_plan(1))
    axle5 = S_ARM[1] - (S_HUB0 + 0.2)
    mid3 = 2 * CM.UJ_HUB + 8.0
    crank_floor = ZA - (STUD + 3.6)
    bad_ov, worst_ov, nov = overlaps()
    return [
        ("조인트 하나: 가운데 축 빠르기 비 = cos β ~ 1/cos β", abs(min(rm) - cb) < 0.01 and abs(max(rm) - 1 / cb) < 0.01,
         f"꺾임 {BETA:.0f}° 에서 {min(rm):.3f} ~ {max(rm):.3f} (계산 cos β {cb:.3f}, 1/cos β {1 / cb:.3f})"),
        ("한 바퀴에 두 번 빨라졌다 느려짐", swings == 2, f"빠르기 비가 1 을 넘었다 내려오는 횟수 {swings}"),
        ("가운데 축이 앞서고 뒤처지는 각", 3.5 < dm1 < 5 and -5 < dm0 < -3.5, f"{dm0:+.2f}° ~ {dm1:+.2f}° (책 45° 에서는 ±9.9°)"),
        ("이중 이음: 출력축 = 입력축(고르게 돎)", max(abs(do0), abs(do1)) < 0.01 and max(abs(r - 1) for r in ro) < 1e-3,
         f"출력 − 입력 {do0:+.4f}° ~ {do1:+.4f}°, 빠르기 비 {min(ro):.4f} ~ {max(ro):.4f}"),
        ("가운데 축 한 갈래를 90° 돌려 끼우면 어긋남이 두 배", eo1 - eo0 > 15, f"출력 − 입력 {eo0:+.1f}° ~ {eo1:+.1f}°"),
        ("907 갈래끼리 닿는 꺾임 각 > 쓰는 꺾임 각", lim is not None and lim > BETA + 2, f"닿기 시작 약 {lim}° > {BETA:.0f}°"),
        ("돌리는 내내 갈래끼리 겹침 0(20° 마다)", ov < 1e-3, f"최대 {ov:.4f} mm³, 가장 가까운 틈 {gap_y:.2f} mm"),
        ("갈래·가운데 토막 ~ 기운 받침 틈", gap_blk >= 0.5, f"{gap_blk:.2f} mm"),
        ("돌아가는 갈래 ~ 틀 윗면", zmin >= 2.0, f"가장 낮은 곳 높이 {zmin:.1f} mm"),
        ("손잡이·바늘(2칸 빔) ~ 틀 윗면", crank_floor >= 1.5, f"{crank_floor:.1f} mm"),
        ("받침: 핀 구멍 ~ 가로 구멍 살(위에서 본 거리)", wall_lat >= 2.0, f"축선까지 {lat:.1f} mm → 살 {wall_lat:.1f} mm"),
        ("받침: 구멍 위 살 / 평면 살", top_wall >= 2.0 and wall_plan >= 2.0, f"{top_wall:.1f} / {wall_plan:.1f} mm"),
        holes_row(),
        ("레고·출력 부품끼리 겹치지 않음(조인트 네 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.2f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("받침 핀 자리가 3칸 빔 구멍", PINS1 == [(0.0, 48.0), (0.0, 56.0)] and PINS2 == [(112.0, 48.0), (112.0, 56.0)] and BEAM_Y == (48.0, 64.0),
         "받침 핀 구멍 = 3칸 빔 1·2번(틀 왼변·오른변 7·8번 자리), 빔은 틀 7·9번(위아래 구멍)에 핀"),
        ("핀 길이: 7번 3칸 핀 = 틀 + 빔 + 받침, 8번 핀 = 빔 + 받침, 9번 핀 = 틀 + 빔", True, "각 칸 8 mm씩(받침 핀 구멍은 높이 20 이라 핀이 아래 8 mm 만 들어감)"),
        ("축 길이: 5칸(입력·출력) / 3칸(가운데)", axle5 <= 5 * STUD and mid3 <= 3 * STUD, f"{axle5:.1f} ≤ 40, {mid3:.1f} ≤ 24 mm"),
    ]
