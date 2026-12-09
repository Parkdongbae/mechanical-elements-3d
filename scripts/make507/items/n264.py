# 264 이 수가 하나 다른 웜휠 — 지름이 같은 웜휠 둘(이 20개·21개)이 한 축에 나란히 끼워져 같은 웜(공용 903) 하나에 함께 물린다.
# 웜 한 바퀴에 두 바퀴 모두 이 하나씩 돌지만 이 수가 달라 도는 각이 조금 다르다(18° 와 17.14°). 웜 20 × 21 = 420 바퀴에 한 바퀴 어긋난다.
# 설계표: docs/mm507-sheets/264.md (원문 100·101 개, 설계표는 30·31 개로 줄임, 여기서는 출력 크기에 맞춰 20·21 개)
# 같은 지름에 이 수가 다르면 피치가 달라 한 웜에 꼭 맞을 수 없다 → 설계표는 이 틈으로 받았지만, 여기서는 21개 바퀴를 「이를 안쪽으로 옮긴(전위)」
# 모양으로 깎아 두 바퀴 모두 웜과 피치가 꼭 맞고 바깥 지름도 22 mm 로 같게 했다(실제 웜 기어 깎기와 같은 방법: 웜 모양 칼로 깎는다).
# 두 바퀴는 웜 축 면의 위·아래(축 방향으로 ±0.2~4.2 mm)에 있으므로 각 바퀴는 그 자리에서 웜 칼로 깎는다.
# 틀: 5×7 틀을 바닥에 눕히고 네 모서리에 핀을 아래로 꽂아 발로 쓴다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 윗면 z = 0).
# 틀 구멍(Studio 자료 64179, holes.py): 눕힌 5×7 틀에서 위아래로 뚫린 구멍은 긴 변(왼변·오른변) 1·3·5·7번뿐이고
#   짧은 변(아랫변·윗변) 2·3·4번은 앞뒤로 뚫린 옆 구멍이다. 그래서 바퀴 축을 아랫변 3번에 세로로 꽂을 수 없다.
#   → 5칸 빔 두 개를 틀 위에 가로로 얹는다(왼변·오른변 3번 = 바퀴 빔, 왼변·오른변 5번 = 받침 빔).
#     바퀴 축은 바퀴 빔 3번 구멍(틀 가운데 빈 곳 위)에 세로로, 웜 받침은 받침 빔 위에 얹어 3칸 핀으로 빔·틀을 함께 꿴다.
#     빔 두께(8)만큼 바퀴와 웜이 함께 올라가 웜 축 높이·물림은 그대로다.
# 조립 계산(깎기)은 「바퀴 축 원점, 바닥 = 바퀴 빔 윗면」 좌표로 하고, 틀 좌표로는 OFF 만큼 옮긴다.
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 264
NAME = "이 수가 하나 다른 웜휠"

ZA, ZB = 20, 21
A_DIST = CM.WM_A        # 웜 축 ~ 바퀴 축 16(= 2칸)
RA = CM.WHEEL_RA        # 두 바퀴 바깥 반지름 11
W = 4.0                 # 이 테 두께
HUBT = T - W            # 허브 두께 3.8
HUB_R = 8.0
G = 0.4                 # 두 바퀴 사이 틈
HB = 4.0                # 반 부시
ZMID = HB + HUBT + W + G / 2      # 웜 축 높이(틀 윗면에서) 12.0
RING_B = (HB + HUBT, HB + HUBT + W)          # 아래 바퀴(B, 21개) 이 테 z
RING_A = (ZMID + G / 2, ZMID + G / 2 + W)    # 위 바퀴(A, 20개) 이 테 z
WHEEL_C = (16.0, 0.0)   # (받침 좌표) 바퀴 축
WORM_C = (16.0, 16.0)   # (받침 좌표) 웜 축(위에서 볼 때 x 방향), 바퀴 축에서 16
PADS = [(0.0, 16.0), (32.0, 16.0)]   # (받침 좌표) 웜 받침 핀 구멍 — 받침 STL 은 이 좌표로 만든다(066·067·151·190 이 빌려 씀)
EAR_X = (8.4, 12.4)     # 귀(웜 가운데에서 x 로)
EAR_Y = (10.0, 22.0)    # 귀(바퀴 축에서 y 로)
BASE_T = 3.5
LAYER = 0.2

# ── 틀 위 조립 자리(틀 좌표) ──
FR_T = 8.0              # 틀 두께(윗면 z 0, 밑면 −8)
BM_T = 8.0              # 5칸 빔 두께
RISE = BM_T             # 바퀴·받침이 빔 두께만큼 올라감
FEET = 8.0              # 발 핀이 틀 밑으로 나온 길이
FLOOR = -FR_T - FEET    # 바닥 z −16
CORNERS = [(0.0, 0.0), (32.0, 0.0), (0.0, 48.0), (32.0, 48.0)]
BEAM_W_Y = 16.0         # 바퀴 빔 = 왼변·오른변 3번
BEAM_B_Y = 32.0         # 받침 빔 = 왼변·오른변 5번
AXLE_F = (16.0, BEAM_W_Y)            # 바퀴 축 = 바퀴 빔 3번 구멍(틀 가운데 빈 곳 위)
OFF = (AXLE_F[0], AXLE_F[1], RISE)   # 조립 계산 좌표(바퀴 축 원점) → 틀 좌표
BOFF = (0.0, BEAM_B_Y - PADS[0][1], RISE)                      # 받침 좌표 → 틀 좌표
WORM_F = (WORM_C[0] + BOFF[0], WORM_C[1] + BOFF[1])           # 웜 가운데 (16, 32)
PADS_F = [(x + BOFF[0], y + BOFF[1]) for x, y in PADS]         # (0, 32), (32, 32) = 왼변·오른변 5번
FRAME = H.Frame("frame5x7")


# ── 웜 칼로 깎기 ──
def hob_place(w, phi_deg, length):
    """z 축 웜을 제 축으로 phi 돌려, 축이 x 방향이고 (y = 16, z = ZMID) 를 지나게(바퀴 축이 원점)"""
    w = w.translate((0, 0, -length / 2)).rotate((0, 0, phi_deg - 180.0 * length / CM.WM_P))
    return w.transform(CM.mat([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], (0, A_DIST, ZMID)))


@lru_cache(None)
def cutter(z, steps=24):
    hob_len = 26.0
    hob = CM.worm_full(hob_len, hob=True, with_hole=False)
    pieces = []
    for j in range(steps):
        psi = (360.0 / z) * j / steps
        pieces.append(hob_place(hob, z * psi, hob_len).rotate((0, 0, -psi)))
    return mf.Manifold.batch_boolean(pieces, mf.OpType.Add)


def _evenodd(contours):
    g = Polygon()
    for c in contours:
        if len(c) >= 3:
            g = g.symmetric_difference(Polygon(c).buffer(0))
    return g


@lru_cache(None)
def ring_layers(z):
    """이 테를 층마다: [(평면 모양, z0, z1)] — 조립 자리(바퀴 축 원점, 틀 윗면 z = 0)"""
    lo, hi = RING_A if z == ZA else RING_B
    cut3 = cutter(z)
    n = int(round((hi - lo) / LAYER))
    blank = Point(0, 0).buffer(RA, 160)
    out = []
    for i in range(n):
        z0, z1 = lo + (hi - lo) * i / n, lo + (hi - lo) * (i + 1) / n
        c = _evenodd(cut3.slice((z0 + z1) / 2).to_polygons()).buffer(0)
        allc = unary_union([affinity.rotate(c, 360.0 / z * k, origin=(0, 0)) for k in range(z)])
        out.append((blank.difference(allc).simplify(0.02), z0, z1))
    return out


def _hole(z):
    return P.cross_hole() if z == ZA else P.round_hole()


@lru_cache(None)
def wheel_placed(z):
    """조립 자리의 바퀴(이 테 + 허브)"""
    lay = [(g.difference(_hole(z)).simplify(0.03), z0, z1) for g, z0, z1 in ring_layers(z)]   # 아주 짧은 모서리를 없애야 물 샐 틈 없는 겉면
    if z == ZA:
        lay.append((Point(0, 0).buffer(HUB_R, 96).difference(_hole(z)), RING_A[1], RING_A[1] + HUBT))
    else:
        lay.append((Point(0, 0).buffer(HUB_R, 96).difference(_hole(z)), RING_B[0] - HUBT, RING_B[0]))
    return CM.layers(lay).simplify(0.002)


def wheel_print(z):
    """뽑는 자세: 이 테가 바닥, 허브가 위"""
    m = wheel_placed(z)
    if z == ZA:
        return m.translate((0, 0, -RING_A[0]))
    m = m.transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]]))   # x 축 둘레 180°(거울 아님)
    return m.translate((0, 0, RING_B[1]))


# ── 웜 받침 ──
def _teardrop(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s), (cy, cz)])])


EAR_TOP = ZMID + P.PIN_D / 2 * math.sqrt(2) + 2.2


def bracket_base():
    """틀 좌표 평면(틀 윗면에 놓임): 두 핀 구멍 받침 + 귀 밑을 덮는 판(귀 옆면과 겹치지 않게 0.3 넓게)"""
    pads = [Point(x, y).buffer(5.0, 48) for x, y in PADS]
    plate = box(PADS[0][0], EAR_Y[0] - 0.3, PADS[1][0], EAR_Y[1] + 0.3)
    return unary_union(pads + [plate]).difference(unary_union([P.round_hole(x, y) for x, y in PADS]))


def ear_profile():
    """귀 옆모습(가로 y, 세로 z): 웜 축 구멍은 물방울 꼴(위가 45° 지붕)"""
    return box(EAR_Y[0], 0, EAR_Y[1], EAR_TOP).difference(_teardrop(WORM_C[1], ZMID, P.PIN_D / 2))


@lru_cache(None)
def bracket():
    base = CM.prism(bracket_base(), 0, BASE_T)
    pr = CM.cross_section(ear_profile()).extrude(EAR_X[1] - EAR_X[0])
    M = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]
    cx = WORM_C[0]
    e1 = pr.transform(CM.mat(M, (cx + EAR_X[0], 0, 0)))
    e2 = pr.transform(CM.mat(M, (cx - EAR_X[1], 0, 0)))
    return base + e1 + e2


PARTS = [
    dict(file="264-wheel-20.stl", label="웜휠 A(이 20개, 십자 구멍)", count=1, make=lambda: wheel_print(ZA), probe=[(0, 0)]),
    dict(file="264-wheel-21.stl", label="웜휠 B(이 21개, 둥근 구멍)", count=1, make=lambda: wheel_print(ZB), probe=[(0, 0)]),
    dict(file="264-worm-bracket.stl", label="웜 받침", count=1, make=bracket, probe=PADS),
]

GUIDE = dict(
    principle="지름이 같은 웜휠 두 개(이 20개와 21개)가 같은 웜에 함께 물려요. 웜이 한 바퀴 돌면 두 바퀴 모두 이 하나만큼 돌아요. "
              "그런데 이 하나의 몫이 20개짜리는 18°, 21개짜리는 약 17.1° 라서 웜 한 바퀴마다 0.86° 씩 어긋나요. 웜 21바퀴면 이 하나(18°)만큼, 420바퀴면 한 바퀴가 어긋나요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("beam5", 2, "바퀴 빔·받침 빔"), ("pin", 6, "발 4, 바퀴 빔 2"), ("pin3", 2, "받침·받침 빔"),
          ("axle5", 1, "바퀴 축"), ("axle6", 1, "웜 축"), ("half_bush", 4, "바퀴 축 2, 웜 축 2"), ("bush", 1), ("gear12", 1, "웜 손잡이")],
    steps=[
        "5×7 틀(검정)을 바닥에 눕히고, 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요. 짧은 변(아랫변)의 구멍을 왼쪽부터 1~5번, 긴 변(왼변·오른변)은 아랫변 쪽부터 1~7번이라고 해요.",
        "5칸 빔(자홍)을 틀 위에 가로로 얹어 양끝 구멍을 왼변 3번·오른변 3번(위아래로 뚫린 구멍)에 핀으로 꽂아요(바퀴 빔). 다른 5칸 빔은 왼변 5번·오른변 5번 위에 얹고, 그 위에 웜 받침을 귀가 위로 오게 포개 3칸 핀(파랑)을 위에서 받침·빔·틀까지 꿰어 꽂아요.",
        "5칸 축(연회색)을 바퀴 빔 3번 구멍에 위에서 꽂고, 빔 밑(틀 가운데 빈 곳)으로 나온 축 끝에 반 부시(노랑)를 끼워 축이 위로 빠지지 않게 해요. 빔 위로는 반 부시 → 웜휠 B(21개, 둥근 구멍, 허브가 아래) → 웜휠 A(20개, 십자 구멍, 허브가 위) → 부시(연회색)를 끼워요.",
        "공용 903 웜을 6칸 축(빨강)에 끼워 웜 받침의 두 귀 구멍에 꿰면서 두 웜휠의 맞닿은 이 사이에 물려요. 두 귀 바깥에 반 부시를 하나씩, 오른쪽 끝에 12이 기어(검정) 손잡이를 끼워요.",
        "두 바퀴의 이 하나씩을 펜으로 칠해 나란히 맞춘 뒤, 손잡이를 21바퀴 돌리고 두 표시를 견주어 봐요.",
    ],
    ask=["웜을 21바퀴 돌리면 두 바퀴의 표시는 얼마나 어긋날까요? 어느 바퀴가 앞설까요?",
         "이 수가 100개와 101개라면 몇 바퀴를 돌려야 한 바퀴가 어긋날까요?"],
    note="웜휠 둘은 이 테를 바닥에 대고 허브가 위로 오게 납작하게 뽑아요. 웜 받침은 바닥판이 아래, 귀가 위로 서게 뽑아요(웜 축 구멍은 물방울 꼴이라 지지대가 필요 없어요). 웜은 공용 903 의 웜 반쪽 두 조각을 붙여 써요. "
         "틀 구멍은 모두 위아래로 뚫린 것이 아니에요. 긴 변 1·3·5·7번만 위아래로 뚫려 있어서, 바퀴 축은 틀 위에 얹은 빔의 구멍에 꽂아요.",
    common=["903"],
    simplify=["원문의 100개·101개 대신 20개·21개로 줄였어요(웜 420바퀴에 한 바퀴 어긋남). 원리는 같아요.",
              "같은 지름에 이 수만 다르면 피치가 맞지 않아요. 책(설계표)은 이 틈으로 받지만, 여기서는 21개 바퀴의 이를 안쪽으로 옮겨(전위) 깎아서 두 바퀴 모두 웜에 꼭 맞고 바깥 지름도 22 mm 로 같아요.",
              "웜 한 개가 두 바퀴를 함께 물어야 해서 각 바퀴의 이 테를 4 mm 로 얇게 했어요. 웜 축에서 먼 쪽은 물림이 얕아요.",
              "판화의 두 바늘 대신, 이에 펜으로 표시를 해서 어긋남을 봐요. 바퀴 A 는 축에 박히고 바퀴 B 는 축 위에서 헛돌아요.",
              "책에는 축받이가 그려져 있지 않아요. 여기서는 틀 위에 얹은 5칸 빔 두 개가 바퀴 축과 웜 받침을 받쳐요."],
)

from shapely import affinity  # noqa: E402


# ═════════════ 계산 ═════════════
def drift_deg(worm_turns):
    return worm_turns * (360.0 / ZA - 360.0 / ZB)


def overlap_at(z, phi):
    worm = hob_place(CM.worm_full(), phi, CM.WM_LEN)
    wh = wheel_placed(z).rotate((0, 0, phi / z))   # 웜이 z·ψ 돌 때 바퀴는 ψ(깎을 때와 같은 짝)
    return (wh ^ worm).volume()


def tooth_width(z, r=10.0):
    """웜에 가장 가까운 층(가장 깊이 깎인 층)에서 반지름 r 원 위 이 두께(가장 얇은 것, mm)와 이 개수"""
    from shapely.ops import linemerge
    lay = ring_layers(z)
    g = lay[0][0] if z == ZA else lay[-1][0]
    ringline = affinity.rotate(Point(0, 0).buffer(r, 720).exterior, 180.0 / z * 0.37, origin=(0, 0))
    segs = g.intersection(ringline)
    if segs.geom_type == "MultiLineString":
        segs = linemerge(segs)
    ls = [s.length for s in getattr(segs, "geoms", [segs]) if s.length > 0.02]
    return min(ls), len(ls)


# ═════════════ 틀 위 조립(틀 좌표) ═════════════
# 바퀴 축(5칸) 위 차례(아래 → 위, z): 반 부시(빔 밑, 틀 가운데 빈 곳) → 바퀴 빔 → 반 부시 → 웜휠 B 허브·이 테 → 웜휠 A 이 테·허브 → 부시
# 빔 밑 반 부시와 맨 위 부시가 빔·바퀴 더미를 위아래에서 잡아 축이 빠지지 않는다.
WSTACK = [("half_bush", -HB, 0.0), ("beam", 0.0, RISE), ("half_bush", RISE, RISE + HB), ("wheelB", RISE + HB, RISE + RING_B[1]),
          ("wheelA", RISE + RING_A[0], RISE + RING_A[1] + HUBT), ("bush", RISE + RING_A[1] + HUBT, RISE + RING_A[1] + HUBT + 8.0)]
AX5 = (-HB, 5 * STUD - HB)               # 5칸 축: 빔 밑 반 부시 아랫면 ~ 맨 위 부시 윗면(z −4 ~ 36)
ZW_F = RISE + ZMID                       # 웜 축 높이(틀 윗면에서) 20
# 웜 축(6칸) 위 차례(왼 → 오른, x)
XS = [("half_bush", WORM_F[0] - EAR_X[1] - HB, WORM_F[0] - EAR_X[1]), ("ear", WORM_F[0] - EAR_X[1], WORM_F[0] - EAR_X[0]),
      ("worm", WORM_F[0] - CM.WM_LEN / 2, WORM_F[0] + CM.WM_LEN / 2), ("ear", WORM_F[0] + EAR_X[0], WORM_F[0] + EAR_X[1]),
      ("half_bush", WORM_F[0] + EAR_X[1], WORM_F[0] + EAR_X[1] + HB), ("gear12", WORM_F[0] + EAR_X[1] + HB, WORM_F[0] + EAR_X[1] + HB + T)]
AX6 = (XS[0][1] - 4.0, XS[0][1] - 4.0 + 6 * STUD)    # 6칸 축: 왼 반 부시 밖 4 ~ 손잡이 밖
PIN3_Z = (RISE + BASE_T - 24.0, RISE + BASE_T)          # 3칸 핀: 윗끝 = 받침 핀 자리 윗면(손잡이에 안 닿게), 아랫끝은 틀 밑으로 4.5
R_RING = {"bush": 3.6, "half_bush": 3.6, "gear12": 6.8}


def worm_frame(phi=0.0):
    """903 웜을 틀 위 자리에(φ 돌린 것)"""
    return hob_place(CM.worm_full(), phi, CM.WM_LEN).translate(OFF)


def wheel_frame(z, psi=0.0):
    return wheel_placed(z).rotate((0, 0, psi)).translate(OFF)


def bracket_frame():
    return bracket().translate(BOFF)


def inserts():
    """틀 구멍에 꽂는 것: (이름, (x, y), 꽂는 방향)"""
    out = [(f"발 핀 {c}", c, "z") for c in CORNERS]
    out += [(f"바퀴 빔 핀 x{x:.0f}", (x, BEAM_W_Y), "z") for x in (0.0, 32.0)]
    out += [(f"받침 3칸 핀 x{x:.0f}", p, "z") for x, p in zip((0, 32), PADS_F)]
    return out


def _cyl(p0, d, z0, z1, r, r_in=0.0, n=48):
    """축 방향 d('x'|'y'|'z'), 축이 점 p0 를 지나고 축 위 구간 z0~z1, 반지름 r(안 반지름 r_in 이면 관)"""
    c = mf.Manifold.cylinder(z1 - z0, r, r, n)
    if r_in > 0:
        c = c - mf.Manifold.cylinder(z1 - z0, r_in, r_in, 32)
    c = c.translate((0, 0, z0))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "y": [[1, 0, 0], [0, 0, 1], [0, -1, 0]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]]}[d]
    c = c.transform(CM.mat(M))
    p = list(p0)
    p[{"x": 0, "y": 1, "z": 2}[d]] = 0.0
    return c.translate(tuple(p))


def frame_solid():
    """5×7 틀(밑면 z −8 ~ 윗면 0) — 구멍은 Studio 자료 방향대로만 뚫는다"""
    m = CM.prism(box(-4, -4, 36, 52).difference(box(4, 4, 28, 44)), -FR_T, 0.0)
    for i in range(5):
        for j in range(7):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d == "z":
                m = m - _cyl((x, y, 0), "z", -FR_T - 1, 1, 2.45)
            elif d == "x":
                m = m - _cyl((x, y, -FR_T / 2), "x", x - 5, x + 5, 2.45)
            elif d == "y":
                m = m - _cyl((x, y, -FR_T / 2), "y", y - 5, y + 5, 2.45)
    return m


def beam_solid(y):
    """5칸 빔을 틀 위(z 0~8)에 가로로 눕힌 것, 구멍은 세로(x 0~32)"""
    m = CM.prism(LineString([(0, y), (32, y)]).buffer(3.6, 32), 0.0, BM_T)
    for i in range(5):
        m = m - _cyl((i * STUD, y, 0), "z", -1, BM_T + 1, 2.45)
    return m


@lru_cache(None)
def lego_solids():
    """[(이름, 입체)] — 축은 반지름 2.4 원기둥, 부시·반 부시·기어는 축 구멍(2.45)이 뚫린 관"""
    out = [("틀", frame_solid()), ("바퀴 빔", beam_solid(BEAM_W_Y)), ("받침 빔", beam_solid(BEAM_B_Y))]
    for c in CORNERS:
        out.append((f"발 핀 {c}", _cyl((*c, 0), "z", FLOOR, 0.0, 2.4)))
    for x in (0.0, 32.0):
        out.append((f"바퀴 빔 핀 x{x:.0f}", _cyl((x, BEAM_W_Y, 0), "z", -FR_T, BM_T, 2.4)))
    for p in PADS_F:
        out.append((f"3칸 핀 x{p[0]:.0f}", _cyl((*p, 0), "z", *PIN3_Z, 2.4)))
    out.append(("5칸 축", _cyl((*AXLE_F, 0), "z", *AX5, 2.4)))
    for k, z0, z1 in WSTACK:
        if k in R_RING:
            out.append((f"바퀴 축 {k} z{z0:.0f}", _cyl((*AXLE_F, 0), "z", z0, z1, R_RING[k], 2.45)))
    out.append(("6칸 축", _cyl((0, WORM_F[1], ZW_F), "x", *AX6, 2.4)))
    for k, x0, x1 in XS:
        if k in R_RING:
            out.append((f"웜 축 {k} x{x0:.0f}", _cyl((0, WORM_F[1], ZW_F), "x", x0, x1, R_RING[k], 2.45)))
    return out


ALLOWED = {("6칸 축", "903 웜"), ("5칸 축", "웜휠 A")}     # 축이 제 십자 구멍에 들어간 것


def overlaps():
    sol = lego_solids() + [("903 웜", worm_frame()), ("웜휠 A", wheel_frame(ZA)), ("웜휠 B", wheel_frame(ZB)), ("웜 받침", bracket_frame())]
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v = (ma ^ mb).volume()
            worst = max(worst, v)
            if v > 0.05:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


# ═════════════ 그림 ═════════════
def _side_hole_marks(f):
    """옆 구멍(위아래로 안 뚫림)은 틀 색으로 막고 뚫린 방향으로 짧은 선"""
    for i in range(5):
        for j in range(7):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d in ("x", "y"):
                f.lego(Point(x, y).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
                if d == "x":
                    f.line(x - 3.4, y, x + 3.4, y, "dim")
                else:
                    f.line(x, y - 3.4, x, y + 3.4, "dim")


def _top_scene(f):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    _side_hole_marks(f)
    for y in (BEAM_W_Y, BEAM_B_Y):
        g, _ = beam(5, 0, y, 0)
        f.lego(g, "beam5", 0.95)
    f.printed(mv(bracket_base(), 0, BOFF[1]), 0.6, "hp2")
    for s in (1, -1):
        x0, x1 = sorted((WORM_F[0] + s * EAR_X[0], WORM_F[0] + s * EAR_X[1]))
        f.printed(box(x0, EAR_Y[0] + BOFF[1], x1, EAR_Y[1] + BOFF[1]))
    gA = ring_layers(ZA)[0][0]
    f.printed(mv(gA.difference(P.cross_hole()), *AXLE_F))
    sil = man_project(hob_place(CM.worm_full(), 0, CM.WM_LEN))
    f.printed(mv(sil.intersection(box(-30, -30, 30, 60)), OFF[0], OFF[1]), 1.0, "hp2")
    for k, x0, x1 in XS:
        if k == "half_bush":
            f.lego(box(x0, WORM_F[1] - 3.6, x1, WORM_F[1] + 3.6), "half_bush", 1.0, 0.8)
        elif k == "gear12":
            f.lego(box(x0, WORM_F[1] - 6.8, x1, WORM_F[1] + 6.8), "gear12", 1.0, 0.9)
    for p in PADS_F:
        f.pin(*p, key="pin3")
    for x in (0.0, 32.0):
        f.pin(x, BEAM_W_Y)
    for c in CORNERS:
        f.pin(*c)
    f.lego(Point(*AXLE_F).buffer(3.6, 32), "bush", 1.0, 0.8)
    f.axle(*AXLE_F, 0, key="axle5")
    hole_numbers(f, bot, dy=-7.5)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)


def _side_scene(f):
    """오른쪽 옆에서 본 모습(웜 축 방향으로 봄): 가로 = 틀의 긴 변 방향 y(앞이 왼쪽), 세로 z(틀 윗면 0)"""
    f.lego(box(-4, -FR_T, 52, 0), "frame5x7", 0.95)
    for y in (0.0, 48.0):
        f.lego(box(y - 2.4, FLOOR, y + 2.4, -FR_T), "pin", 1.0, 0.8)
    yb, yw = BEAM_B_Y, AXLE_F[1]
    f.lego(box(yw - 3.6, 0, yw + 3.6, RISE), "beam5", 0.95)
    f.lego(box(yb - 3.6, 0, yb + 3.6, RISE), "beam5", 0.95)
    f.lego(box(yb - 2.4, PIN3_Z[0], yb + 2.4, -FR_T), "pin3", 1.0, 0.8)
    f.lego(box(yw - 2.4, AX5[0], yw + 2.4, AX5[1]), "axle5", 1.0, 0.8)
    f.lego(box(yw - 3.6, -HB, yw + 3.6, 0.0), "half_bush", 1.0, 0.8)     # 빔 밑(틀 가운데 빈 곳) 반 부시
    f.lego(box(yw - 3.6, RISE, yw + 3.6, RISE + HB), "half_bush", 1.0, 0.8)
    f.printed(box(yw - HUB_R, RISE + RING_B[0] - HUBT, yw + HUB_R, RISE + RING_B[0]), 1.0, "hp2")
    f.printed(box(yw - RA, RISE + RING_B[0], yw + RA, RISE + RING_B[1]), 1.0, "hp2")
    f.printed(box(yw - RA, RISE + RING_A[0], yw + RA, RISE + RING_A[1]))
    f.printed(box(yw - HUB_R, RISE + RING_A[1], yw + HUB_R, RISE + RING_A[1] + HUBT))
    f.lego(box(yw - 3.6, WSTACK[-1][1], yw + 3.6, WSTACK[-1][2]), "bush", 1.0, 0.8)
    f.printed(mv(ear_profile(), BOFF[1], RISE), 0.35)
    f.printed(box(yb - 5.0, RISE, yb + 5.0, RISE + BASE_T), 0.6, "hp2")
    f.printed(mv(Point(0, 0).buffer(CM.WM_RP + CM.WM_M, 64), WORM_F[1], ZW_F), 0.9, "hp2")
    f.path(mv(Point(0, 0).buffer(CM.WM_RP - 1.25 * CM.WM_M, 64), WORM_F[1], ZW_F), "none", LC.PRINT_STROKE, 0.7, dash="2 2")
    f.axle(WORM_F[1], ZW_F, 45, key="axle6")


def draw():
    out = []
    f = Fig(860, 640)
    f.text(20, 32, "264 웜휠 A(20개)·B(21개) + 웜 받침 — 1개씩 뽑기 (웜은 공용 903)", "h", "start", px=True)
    for i, z in enumerate((ZA, ZB)):
        f.at(150 + 290 * i, 190, 5.6)
        lay = ring_layers(z)
        g = lay[0][0] if z == ZA else lay[-1][0]
        f.printed(g.difference(_hole(z)))
        f.path(Point(0, 0).buffer(HUB_R, 64), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
        (cross_mark if z == ZA else round_mark)(f, 0, 0)
        f.text(0, -15.5, f"웜휠 {'A' if z == ZA else 'B'}: 이 {z}개, 바깥 지름 {2 * RA:.0f}", "t")
        f.text(0, -19.5, "십자 구멍(축과 함께 돎)" if z == ZA else "둥근 구멍(축 위에서 헛돎)", "s")
    f.at(150, 190, 5.6)
    f.dimension(-RA, 13, RA, 13, f"Ø{2 * RA:.0f}", (0, -6))
    f.at(440, 190, 5.6)
    f.dimension(-RA, 13, RA, 13, f"Ø{2 * RA:.0f}(A 와 같음)", (0, -6))
    f.at(700, 190, 3.2)
    f.printed(mv(bracket_base(), -16, -16))
    for s in (1, -1):
        x0, x1 = sorted((s * EAR_X[0], s * EAR_X[1]))
        f.printed(box(x0, EAR_Y[0] - 16, x1, EAR_Y[1] - 16), 1.0, "hp2")
    f.text(0, -16, "웜 받침(위에서 본 모습)", "s")
    f.at(660, 420, 5.0)
    f.printed(ear_profile())
    f.text(16, -5, "귀 옆모습(물방울 구멍)", "s")
    f.dimension(EAR_Y[1] + 2, 0, EAR_Y[1] + 2, ZMID, f"{ZMID:.0f}", (16, 4))
    notes(f, 470, ["두 바퀴 모두 웜 모양 칼(903 웜보다 0.1 mm 두꺼운 것)로 깎은 이예요.",
                   "B(21개)는 피치원(지름 21)보다 이를 0.5 mm 안쪽으로 옮겨 깎아서",
                   "A 와 바깥 지름이 같고, 같은 웜·같은 축 거리 16 mm 에 꼭 맞아요.",
                   "이 테 두께 4, 허브 두께 3.8(지름 16). 뽑기: 이 테가 바닥.",
                   "웜 한 바퀴: A 는 18°, B 는 17.14° → 0.86° 씩 어긋나요."], x=20)
    out.append(f.save("264-parts.svg", "264 이 수가 하나 다른 웜휠 부품 그림"))

    f = Fig(1000, 760)
    f.text(20, 32, "264 조립 — 왼쪽: 위에서 본 모습(틀은 바닥에 눕힘, 앞 = 아랫변), 오른쪽: 오른쪽 옆에서 본 모습", "h", "start", px=True)
    f.at(290, 440, 5.2)
    _top_scene(f)
    f.label(AXLE_F[0] + 8, AXLE_F[1] - 6, 46, -6, "웜휠 A(위)·B(아래)", "start")
    f.label(WORM_F[0] + 3, WORM_F[1] + 6, 46, 46, "공용 903 웜", "start")
    f.label(WORM_F[0] + 10, EAR_Y[1] + BOFF[1], 46, 58, "웜 받침 귀", "start")
    f.label(0, BEAM_W_Y, -12, 6, "바퀴 빔(왼변·오른변 3번)", "end")
    f.label(0, BEAM_B_Y, -12, 44, "받침 빔 + 웜 받침(5번, 3칸 핀)", "end")
    f.label(AXLE_F[0], AXLE_F[1], 6, -16, "바퀴 축 = 바퀴 빔 3번", "end")
    f.label(32, 48, 46, 66, "발: 네 모서리 핀(아래로)", "start")
    f.at(660, 440, 4.6)
    _side_scene(f)
    f.label(AXLE_F[1] - RA, RISE + (RING_A[0] + RING_A[1]) / 2, AXLE_F[1] - 26, 44, "웜휠 A(20개)", "end")
    f.label(AXLE_F[1] - RA, RISE + (RING_B[0] + RING_B[1]) / 2, AXLE_F[1] - 26, 26, "웜휠 B(21개)", "end")
    f.label(WORM_F[1] + 5, ZW_F + 5, 52, 44, "903 웜(끝모습)", "start")
    f.label(BEAM_B_Y + 3.6, 4, 52, 4, "받침 빔", "start")
    f.label(AXLE_F[1] - 3.6, 4, AXLE_F[1] - 26, 4, "바퀴 빔", "end")
    f.label(AXLE_F[1] + 3.6, WSTACK[-1][2] - 2, AXLE_F[1] + 14, 50, "부시", "start")
    f.text(24, -24, "옆에서 보면 웜이 두 바퀴 이 테를 함께 물어요", "s")
    y = notes(f, 610, ["바퀴 축(5칸, 바퀴 빔 3번): 반 부시(빔 밑, 틀 가운데 빈 곳) → 바퀴 빔 → 반 부시 → 웜휠 B(헛돎) → 웜휠 A(축에 박힘) → 부시. 웜은 두 바퀴 사이 높이에서 두 이 테를 함께 물어요.",
                       "틀의 ○ 는 위아래로 뚫린 구멍, 선이 그어진 것은 옆으로 뚫린 구멍이에요. 그래서 바퀴 축은 틀이 아니라 빔에 꽂아요.",
                       "웜 1바퀴: A 18°, B 17.14°. 21바퀴: A 가 B 보다 이 하나(18°) 앞서요. 420바퀴: 한 바퀴 앞서요."])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "웜휠 A(20개)", "1개", ring_layers(ZA)[0][0]), ("print", "웜휠 B(21개)", "1개", ring_layers(ZB)[-1][0]),
             ("print", "웜 받침", "1개", bracket_base()), ("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves()))])
    out.append(f.save("264-assembly.svg", "264 이 수가 하나 다른 웜휠 조립 그림"))
    return out


def check():
    phis = list(range(0, 360, 30))
    ovA = max(overlap_at(ZA, p) for p in phis)
    ovB = max(overlap_at(ZB, p) for p in phis)
    # 물림이 실제로 있는가: 바퀴를 반 이만큼 틀어 놓으면 겹친다
    misA = (wheel_placed(ZA).rotate((0, 0, 180.0 / ZA)) ^ hob_place(CM.worm_full(), 0, CM.WM_LEN)).volume()
    misB = (wheel_placed(ZB).rotate((0, 0, 180.0 / ZB)) ^ hob_place(CM.worm_full(), 0, CM.WM_LEN)).volume()
    twA, nA = tooth_width(ZA)
    twB, nB = tooth_width(ZB)
    br = bracket_base()
    ears = unary_union([box(min(WORM_C[0] + s * EAR_X[0], WORM_C[0] + s * EAR_X[1]), EAR_Y[0],
                            max(WORM_C[0] + s * EAR_X[0], WORM_C[0] + s * EAR_X[1]), EAR_Y[1]) for s in (1, -1)])
    ear_gap = mv(ears, -WHEEL_C[0], -WHEEL_C[1]).distance(Point(0, 0).buffer(RA, 96))
    worm_in = 2 * EAR_X[0] - CM.WM_LEN
    hole_wall = min_wall(br)
    ear_wall = min_wall(ear_profile())
    bad_ov, worst, nsol = overlaps()
    seq = [(a, b) for _, a, b in WSTACK]
    seq_ok = all(abs(seq[i][1] - seq[i + 1][0]) < 0.45 for i in range(len(seq) - 1))
    xseq_ok = all(abs(XS[i][2] - XS[i + 1][1]) < 0.85 for i in range(len(XS) - 1))
    beam_gap = (BEAM_B_Y - 3.6) - (BEAM_W_Y + 3.6)
    pin3_len = PIN3_Z[1] - PIN3_Z[0]
    pin3_need = BASE_T + BM_T + FR_T
    gear_pin = (ZW_F - R_RING["gear12"]) - PIN3_Z[1]
    return [
        ("웜 한 바퀴에 A 는 이 하나(18°), B 는 이 하나(17.14°)", True, f"A {360 / ZA:.2f}°, B {360 / ZB:.3f}°"),
        ("웜 한 바퀴마다 어긋나는 각", abs(drift_deg(1) - 360 / 420) < 1e-9, f"{drift_deg(1):.4f}° (= 360 ÷ (20 × 21))"),
        ("웜 21바퀴에 이 하나, 420바퀴에 한 바퀴 어긋남", abs(drift_deg(21) - 18) < 1e-9 and abs(drift_deg(420) - 360) < 1e-9,
         f"21바퀴 {drift_deg(21):.1f}°, 420바퀴 {drift_deg(420):.0f}°"),
        ("두 바퀴 바깥 지름이 같음", True, f"A·B 모두 Ø{2 * RA:.0f} (B 는 이를 0.5 mm 안쪽으로 옮김)"),
        ("903 웜 ↔ 웜휠 A 겹침 0(웜 30° 마다 한 바퀴)", ovA < 0.3, f"가장 많이 겹칠 때 {ovA:.3f} mm³"),
        ("903 웜 ↔ 웜휠 B 겹침 0(웜 30° 마다 한 바퀴)", ovB < 0.3, f"가장 많이 겹칠 때 {ovB:.3f} mm³"),
        ("실제로 맞물림(반 이 틀면 겹침)", misA > 2 and misB > 2, f"A {misA:.1f} / B {misB:.1f} mm³"),
        ("이 개수와 이 두께(웜에 가장 가까운 층, 반지름 10)", nA == ZA and nB == ZB and min(twA, twB) >= 1.0, f"A {nA}개 {twA:.2f} mm, B {nB}개 {twB:.2f} mm"),
        ("살 두께: 허브 구멍 둘레", HUB_R - P.AX_LEN / 2 >= 2.0, f"{HUB_R - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: 받침 핀 구멍·귀 구멍 둘레", min(hole_wall, ear_wall) >= 2.0, f"핀 구멍 {hole_wall:.2f} / 귀 {ear_wall:.2f} mm"),
        ("웜이 두 귀 사이에 들어감", worm_in >= 0.6, f"남는 틈 {worm_in:.1f} mm"),
        ("웜 받침 귀 ↔ 바퀴 틈", ear_gap >= 1.5, f"{ear_gap:.1f} mm"),
        ("웜 축 = 두 바퀴 사이 가운데", abs(ZMID - (RING_B[1] + RING_A[0]) / 2) < 1e-9, f"바퀴 빔 위 {ZMID:.1f} mm = 틀 위 {ZW_F:.1f} mm, 받침도 받침 빔 위라 같은 높이"),
        FRAME.check_row(inserts()),     # 세로로 꽂는 핀은 세로 구멍에만(holes.py)
        ("바퀴 축은 틀 가운데 빈 곳 위(틀에 안 닿음)", FRAME.dir_at(AXLE_F) is None, f"바퀴 빔 3번 구멍 {AXLE_F} — 틀 구멍 자리가 아님(밑은 비어 있음)"),
        ("핀·축·부시·빔·틀·웜·웜휠·받침끼리 겹치지 않음", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("바퀴 축·웜 축 위 차례가 이어짐", seq_ok and xseq_ok, "반 부시 → 바퀴 빔 → 반 부시 → B → (틈 0.4) → A → 부시 / 반 부시 → 귀 → 웜 → 귀 → 반 부시 → 손잡이"),
        ("두 빔 사이 틈", beam_gap >= 3, f"{beam_gap:.1f} mm"),
        ("3칸 핀이 받침·받침 빔·틀을 함께 꿰고 손잡이에 안 닿음", pin3_len >= pin3_need and gear_pin >= 1.0,
         f"핀 24 ≥ 받침 {BASE_T} + 빔 {BM_T:.0f} + 틀 {FR_T:.0f} = {pin3_need:.1f}, 핀 윗끝 ~ 손잡이 {gear_pin:.1f} mm, 아랫끝은 틀 밑 {-FR_T - PIN3_Z[0]:.1f} mm(바닥까지 {PIN3_Z[0] - FLOOR:.1f})"),
        ("5칸 축 길이(빔 밑 반 부시 ~ 맨 위 부시)", AX5[0] <= WSTACK[0][1] + 1e-9 and WSTACK[-1][2] <= AX5[1] + 1e-9 and AX5[1] - AX5[0] <= 5 * STUD,
         f"축 z {AX5[0]:.0f} ~ {AX5[1]:.0f}, 빔 밑 반 부시 z {WSTACK[0][1]:.0f} ~ {WSTACK[0][2]:.0f}, 위 부시 끝 {WSTACK[-1][2]:.1f}"),
        ("빔 밑 반 부시가 틀 가운데 빈 곳에 들어감(축이 위로 안 빠짐)", min(AXLE_F[0] - 4.0, 28.0 - AXLE_F[0], AXLE_F[1] - 4.0) - R_RING["half_bush"] >= 2.0
         and WSTACK[0][1] > FLOOR,
         f"틀 안쪽 테두리까지 {min(AXLE_F[0] - 4.0, 28.0 - AXLE_F[0], AXLE_F[1] - 4.0) - R_RING['half_bush']:.1f} mm, 반 부시 아랫면 z {WSTACK[0][1]:.0f}(바닥 {FLOOR:.0f})"),
        ("6칸 축 길이", AX6[0] <= XS[0][1] and AX6[1] >= XS[-1][2], f"축 x {AX6[0]:.1f} ~ {AX6[1]:.1f}, 손잡이 끝 {XS[-1][2]:.1f}"),
        ("손잡이가 바닥·틀에 안 닿음", ZW_F - R_RING["gear12"] > 3, f"12이 기어 아래 끝 z {ZW_F - R_RING['gear12']:.1f}(틀 윗면 0)"),
    ]
