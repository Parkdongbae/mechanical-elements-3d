# 208 핀 휠과 홈 피니언 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m208.ts, 키트 src/mm507/kit/k208.ts(K208·state208), 설계표 docs/mm507-sheets/208.md.
# 원문: 핀 휠 면에 같은 간격의 핀 원이 셋 있고, 홈 피니언을 옮겨 어느 원과 물리느냐에 따라 휠의 한결같은 회전이 피니언에 세 가지 속도를 준다.
#
# 원본 비율 그대로(1 단위 = 38.8 mm): 핀 원 반지름 0.9·0.675·0.45, 핀 24·18·12개, 홈 10개, 피니언 피치 반지름 0.375, 바깥 0.40, 휠 반지름 1.10. 속도 비 2.4·1.8·1.2. 동력은 휠(앞에서 보아 시계 반대 방향).
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 앞뒤를 뒤집음(피니언이 휠 뒤), 핀을 굵게(지름 2.3 -> 4.6), 피니언과 축을 함께 옮김, 축을 왼쪽만, 포크를 바깥 왼쪽에, 손잡이를 더함, 휠 둘레의 울타리.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~5 · 포크 판 5.4~10.3 · 피니언 0.7~31.7(축 16.2) · 핀 끝 29.6 · 휠 32.7~44 · 기둥 꼬치 46.8 · 손잡이 끝 59.9
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 208
NAME = "핀 휠과 홈 피니언"
MODEL = "m208"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 원본 값(kit/k208.ts K208) ═════════════════
M_PINR, PIN_N, M_PIN, NS, M_RP, M_RO, M_R = (0.9, 0.675, 0.45), (24, 18, 12), 0.03, 10, 0.375, 0.40, 1.10
SC = 38.8                                         # mm / 단위 (50 의 0.776배: 손잡이 끝이 뒤판 앞 60 mm 안에 들고 손가락이 피니언에서 13.2 mm 떨어지게)
PIN_R = tuple(v * SC for v in M_PINR)             # 34.9, 26.2, 17.5
RP, RO, RW = M_RP * SC, M_RO * SC, M_R * SC       # 14.55, 15.52, 42.7
RATIO = tuple(r / RP for r in PIN_R)              # 2.4, 1.8, 1.2
STEP = TAU / NS
ROWS_ = ("바깥 원", "가운데 원", "안쪽 원")

# ═════════════════ 자리 ═════════════════
XC, YC = 24.0, 80.0                               # 휠 가운데
RHO, FIL = 2.3, 0.6                               # 핀 반지름, 핀 뿌리를 45도로 넓힌 양
CP, CT0, CT, NAR = 0.2, 0.4, 0.9, 0.7            # 핀과 홈 옆 틈(한쪽), 핀 끝 모서리 틈, 핀 끝과 홈 바닥 틈(바닥은 핀보다 한쪽 0.7 좁게)
REL_A, REL = 24.0, 0.3                            # 안쪽 원의 핀이 24도 넘게 떨어진 자리에서는 홈을 0.3 더 넓힘(일찍 닿아 뻑뻑해지지 않게)
WL, WR = 6.7, 4.6                                 # 피니언의 왼쪽 끝·오른쪽 끝(핀이 물리는 줄에서). 핀은 늘 줄에서 오른쪽 0.6 mm 안에서 홈을 밀고, 꼬치 구멍은 그 자리를 비켜 왼쪽에
W_P = WL + WR                                     # 피니언 폭
CONE_R = 12.6                                     # 왼쪽 끝 면의 반지름(여기서 45도로 넓어짐: 옆 원의 핀 끝 13.4 보다 작게)
CHA = 0.8                                         # 오른쪽 끝 모서리 깎음
FL_L, FL_R, FL_E = 3.5, 1.6, 0.6                  # 옮길 때 핀이 잘 들어오게 홈 어귀를 넓힌 길이(왼쪽, 오른쪽)와 왼쪽 끝에서 넓힌 양(오른쪽 끝은 그 반)
ZA = RO + 0.65                                    # 피니언 축 높이 16.2
Z_TIP = ZA + 0.345 * SC                                 # 핀 끝(원본 0.345 단위)
Z_HB, SK_HAN = 34.9, 25                           # 손잡이 꼬치가 닿는 자리, 길이
Z_W0, Z_W1 = ZA + RO + 1.0, Z_HB + 9.1            # 휠 뒷면·앞면
Z_PL = 5.0
CLR, CLR_W = 0.2, 0.15
PO_R, PO_B, Z_ST = 9.0, 10.5, 24.0                # 휠 기둥(위, 뿌리), 휠이 얹히는 턱
HUB_R = PO_R + CLR_W + 2.45
RING_W, BOSS_R, SPOKE_W, RIM_T = 3.0, RHO + FIL + 0.05, 6.0, 2.8      # 핀 원의 고리 폭, 핀마다 붙은 둥근 살, 바퀴살 폭, 테 두께
MARK_W, MARK_D = 4.4, 2.2                         # 옮기는 자리를 맞추는 세모 홈(테 둘레, 바퀴살마다)의 폭과 깊이
PIN_GAP = 0.3
QZ = Z_W1 + PIN_GAP + K.SKEWER_D / 2
PO_TOP = QZ + K.FIT_D / 2 * math.sqrt(2) + 2.1
HAN_R, LEDGE = 36.8, 0.7
HAN_P = (-36.8 * math.cos(7.5 * DEG), -36.8 * math.sin(7.5 * DEG))      # 손잡이 자리(왼쪽 바퀴살에서 7.5도 = 바깥 핀 둘 사이: 구멍이 핀을 깎지 않게)
SK_PO, SK_PP, SK_ST, SK_AN, SK_FH = 30, 25, 25, 15, 25
SK_BACK = -8.0
ROD_R = K.SKEWER_D / 2
TIP = 60.0

# 울타리와 왼쪽 축받이
CUP_I, CUP_O, CUP_Z = RW - 3.8, RW - 0.3, ZA + 7.4 * math.sqrt(2) + 2.2
X_IN = -(PIN_R[0] + WL + 0.5)                # 피니언 방 왼 벽 안쪽
X_OUT = X_IN - 9.2                                # 축받이 왼쪽 면
BAY = RO + 1.2
BLK = BAY + 3.5
# 축(원점 = 피니언 가운데)
JL, JR, JN, HEX, HEX_C = 7.2, 4.6, 5.9, 12.3, 0.15          # 왼 굴대, 오른 굴대, 원판 옆 목, 육각
X_SH = -WL - 0.1                             # 턱
DIAL_R, DIAL_T, TG_T, TG_C = 14.0, 4.0, 3.4, 0.25
OFF = PIN_R[2] - X_OUT + 0.5 - 2 * PIN_R[2] + TG_T + TG_C + DIAL_T / 2      # 원판 가운데 ~ 피니언 가운데
X_END = PIN_R[0] + PO_R + 1.0
# 포크(원점 = 원판 가운데, 축 높이)
F0, F1 = 5.4, 10.3
LIFT, GHW = 3.6, K.SKEWER_D / 2 + 0.15
H_ST = ("D9", "F14", "O14")
H_RG = H_ST                                       # 세 꼬치 모두 고리(위쪽만 막으면 포크가 앞으로 기울어 옆으로 밀 때 걸림)
H_AN = ("E5", "G5", "P5", "O10")
TG_UP = 6.0                                       # 혀가 축보다 앞으로 솟은 높이
TG_B, PAD_V, PAD_Z, PAD_T = 6.25, 8.3, 0.8, 0.6    # 혀 끝, 닿는 곳의 위 끝과 반 폭, 돋은 양
FH_P, FH_R, FH_Z, FH_TOP = (25.8, 70.0), 5.4, 8.4, 16.6
XD = tuple(XC - r - OFF for r in PIN_R)           # 세 자리의 원판 가운데
Z_RING = F1 + 0.3

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
SIDE_NEED = 0.77
FING_D, FING_L, FING_NEED = 16.0, 15.0, 13.2
TOL_V = 0.01


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def cyl_x(y, z, x0, x1, r, n=96):
    return tf(mf.Manifold.cylinder(x1 - x0, r, r, n), [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def x_prism(g, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(g, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def tear(r, c=(0.0, 0.0)):
    """둘째 축 + 쪽이 뾰족한 눈물 모양(옆으로 뚫는 구멍을 서포트 없이)"""
    k = r * math.sqrt(0.5)
    rr = r / math.cos(math.pi / 256)
    return affinity.translate(unary_union([Point(0, 0).buffer(rr, 64), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])]), *c)


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] <= q[i + 3] + gap and q[i] <= p[i + 3] + gap for i in range(3))


def hit(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


# ═════════════════ 홈 피니언(세 핀 원의 핀이 피니언에서 쓸고 가는 자리를 깎음) ═════════════════
# 단면 좌표 (a, b): a = 핀이 가는 쪽, b = 휠 쪽. 좌우가 같은 모양
def pin_rect(r, phi, rho, tip, w2, top=RO + 3.0):
    """핀 원 r 의 핀이 각 phi 에 있을 때, 피니언 폭(±w2) 안에 든 핀의 (a, b) 단면"""
    d = r * (1 - math.cos(phi)) - w2
    h = rho if d <= 0 else (math.sqrt(rho * rho - d * d) if d < rho else 0.0)
    return box(r * math.sin(phi) - h, tip, r * math.sin(phi) + h, top) if h > 1e-3 else None


@lru_cache(None)
def pinion_plan():
    qs = []
    for r in PIN_R:
        for p in np.arange(-40, 40.01, 0.2) * DEG:
            g = CP + (REL if r == PIN_R[2] and abs(p) > REL_A * DEG else 0.0)
            for rho, t in ((RHO + g, CT0), (RHO - NAR, CT)):
                q = pin_rect(r, p, rho, Z_TIP - ZA - t, WR + CP + 0.3)
                if q is not None:
                    qs.append(affinity.rotate(q, p * r / RP, origin=(0, 0), use_radians=True))
    s = unary_union(qs).buffer(0.6, 16).buffer(-0.6, 16)       # 홈 바닥 턱의 뾰족한 모서리를 둥글림
    g = circ(RO, n=180).difference(unary_union([affinity.rotate(s, k * 360.0 / NS, origin=(0, 0)) for k in range(NS)]))
    g = max(K.D.polys(g), key=lambda q: q.area)
    return g.buffer(-0.1).buffer(0.1).simplify(0.001)


def hex_yz(af):
    r = af / math.sqrt(3)
    return Polygon([(r * math.cos(60 * k * DEG), r * math.sin(60 * k * DEG)) for k in range(6)])


HOLE_X = -WL + 2.05 + K.FIT_D / 2                 # 피니언을 가로지르는 구멍(왼쪽 면에서 살 2). 핀이 미는 자리(줄에서 오른쪽)의 홈 벽은 깎지 않음


@lru_cache(None)
def pinion_local():
    """피니언(축 = x, 홈 하나가 +z). 양 끝은 옮길 때 핀이 들어오게 홈 어귀를 비스듬히 넓힘"""
    g = pinion_plan()
    m = x_prism(g.difference(hex_yz(HEX + 2 * HEX_C)), -WL, WR)
    lo, hi = Z_TIP - ZA - 0.5, RO + 1.0                         # 넓히는 높이(핀이 지나는 데)
    half = [max(LineString([(0, r), (6, r)]).difference(g).intersection(box(0, 0, 4.0, 20)).bounds[2] for r in rs) for rs in ((lo + 0.5, lo + 0.8), (RO - 0.4, RO - 0.2))]
    cuts = []
    for a, b, fe in ((-WL - 0.01, -WL + FL_L, FL_E), (WR + 0.01, WR - FL_R, FL_E / 2)):
        pt = [(x, sg * (w + e), r) for x, e in ((a, fe), (b, -0.25)) for w, r in zip(half, (lo, hi)) for sg in (1, -1)]
        cuts += [mf.Manifold.hull_points(np.array(pt)).rotate((36.0 * k, 0, 0)) for k in range(NS)]
    m = m - mf.Manifold.batch_boolean(cuts, mf.OpType.Add)
    e = [(-WL - 0.01, 0.0), (-WL - 0.01, CONE_R), (-WL + RO + 0.02 - CONE_R, RO + 0.02), (WR - CHA, RO + 0.02), (WR + 0.01, RO + 0.01 - CHA), (WR + 0.01, 0.0)]
    m = m ^ tf(mf.Manifold.revolve(K.CM.cross_section(orient(Polygon([(b, a) for a, b in e]))), 192), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m - tf(K.prism(tear(K.FIT_D / 2), -20, 20), [[0, 1, 0, HOLE_X], [1, 0, 0, 0], [0, 0, 1, 0]])


def pinion_print():
    return tf(pinion_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, WL]])


@lru_cache(None)
def shaft_local():
    """축: 둥근 원판, 왼 굴대, 육각, 오른 굴대(한 몸)"""
    m = cyl_x(0, 0, -OFF - DIAL_T / 2, -OFF + DIAL_T / 2, DIAL_R, 160) + cyl_x(0, 0, -OFF, X_SH, JN, 128)
    n0 = -OFF + DIAL_T / 2 + TG_C + TG_T + 0.3
    m = m + tf(mf.Manifold.cylinder(JL - JN + 0.01, JN, JL, 128), [[0, 0, 1, n0], [1, 0, 0, 0], [0, 1, 0, 0]]) + cyl_x(0, 0, n0 + JL - JN, X_SH, JL, 128)
    m = m + x_prism(hex_yz(HEX), X_SH - 0.5, WR + 0.3) + cyl_x(0, 0, WR, X_END, JR, 128)
    m = m - x_prism(box(-1.5, DIAL_R - 2.5, 1.5, DIAL_R + 2), -OFF - 9, -OFF + 9)               # 앞에서 보이는 표시 홈
    return m - tf(K.prism(tear(K.FIT_D / 2), -20, 20), [[0, 1, 0, HOLE_X], [1, 0, 0, 0], [0, 0, 1, 0]])


def shaft_print():
    return tf(shaft_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, OFF + DIAL_T / 2]])


def ppin_local():
    return _cyl(ROD_R, -SK_PP / 2, SK_PP / 2, HOLE_X, 0, 32)


def put_shaft(m, be, x, dy=0.0, dz=0.0):
    """be = 도(축 둘레), x = 피니언 가운데 자리"""
    return m.rotate((be, 0, 0)).translate((x, YC + dy, ZA + dz))


# ═════════════════ 핀 휠 ═════════════════
def wheel_plan():
    g = [circ(r + RING_W / 2, n=128).difference(circ(r - RING_W / 2, n=128)) for r in PIN_R]
    g += [circ(RW, n=180).difference(circ(RW - RIM_T, n=180)), circ(HUB_R), circ(K.FIT_D / 2 + 2.6, HAN_P, 48)]
    g += [circ(BOSS_R, (r * math.cos(TAU * k / n), r * math.sin(TAU * k / n)), 24) for r, n in zip(PIN_R, PIN_N) for k in range(n)]
    g += [affinity.rotate(box(HUB_R - 1, -SPOKE_W / 2, RW - 1, SPOKE_W / 2), 60 * k, origin=(0, 0)) for k in range(6)]
    g = unary_union(g)
    mk = Polygon([(RW + 0.5, -MARK_W / 2 - 0.5), (RW + 0.5, MARK_W / 2 + 0.5), (RW - MARK_D, 0.0)])
    return g.difference(unary_union([affinity.rotate(mk, 60 * k, origin=(0, 0)) for k in range(6)])).buffer(0.5, 12).buffer(-0.5, 12).difference(circ(PO_R + CLR_W, n=128))


@lru_cache(None)
def pins_local():
    out = []
    for r, n in zip(PIN_R, PIN_N):
        for k in range(n):
            a = math.pi + TAU * k / n
            c = (r * math.cos(a), r * math.sin(a))
            out.append(_cyl(RHO, Z_TIP, Z_W0 + 0.5, *c, 48) + mf.Manifold.cylinder(FIL + 0.02, RHO, RHO + FIL + 0.02, 48).translate((*c, Z_W0 - FIL)))
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


@lru_cache(None)
def wheel_local():
    """핀 휠(뒤로 핀). 손잡이 구멍은 왼쪽 바퀴살 옆"""
    m = K.prism(wheel_plan(), Z_W0, Z_W1) + K.prism(circ(HUB_R - 0.02).difference(circ(PO_R + CLR_W, n=128)), Z_ST + 0.05, Z_W0 + 0.5) + pins_local()
    m = m - _cyl(K.FIT_D / 2, Z_HB, Z_W1 + 1, *HAN_P) - mf.Manifold.cylinder(LEDGE + 0.01, K.FIT_D / 2 - LEDGE, K.FIT_D / 2, 64).translate((*HAN_P, Z_HB - LEDGE))
    return m - _cyl(K.FIT_D / 2 - LEDGE, Z_W0 - 6, Z_HB, *HAN_P)


def wheel_print():
    return tf(wheel_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, Z_W1]])


def han_local():
    return _cyl(ROD_R, Z_HB, Z_HB + SK_HAN, *HAN_P, 32)


def put_wheel(m, th=0.0, dx=0.0, dy=0.0, dz=0.0):
    return m.rotate((0, 0, th)).translate((XC + dx, YC + dy, dz))


# ═════════════════ 받침(판, 휠 기둥, 울타리, 왼쪽 축받이 한 몸) ═════════════════
WINS = tuple(np.linspace(-133.0, 133.0, 24))                # 울타리 창의 각
WIN_W = 5.5
WIN_X = X_IN + 0.8 + WIN_W / 2                    # 피니언 방의 위아래 벽에 난 창(휠 가운데에서)


def bed_plan():
    """포크가 미끄러지는 왼쪽 판(원판이 지나는 창을 비움)"""
    g = Polygon([(-80, YC - 26), (-60, YC - 40), (XC - 20, YC - 40), (XC - 5.6, YC + 30), (47, YC + 58), (47, YC + 85.5), (-80, YC + 85.5)])
    return g.difference(box(-90.0, YC - DIAL_R - 1.0, XC + X_OUT, YC + DIAL_R + 1.0))


def plate_plan():
    return unary_union([affinity.rotate(circ(CUP_O, (XC, YC), 180), 0.21), box(XC + X_OUT, YC - BLK, XC, YC + BLK), bed_plan()]).difference(box(XC + X_IN, YC - BAY, XC - PO_B - 0.6, YC + BAY))


def cup_plan():
    o = unary_union([affinity.rotate(circ(CUP_O - 0.03, (XC, YC), 180), 0.21), box(XC + X_OUT + 0.03, YC - BLK + 0.03, XC, YC + BLK - 0.03)])
    return o.difference(unary_union([affinity.rotate(circ(CUP_I, (XC, YC), 180), 0.21), box(XC + X_IN, YC - BAY, XC, YC + BAY)])).buffer(-1.0, 16).buffer(1.0, 16)       # 둥근 울타리와 네모 방이 만나는 뾰족한 끝을 둥글림


def arrow_plan():
    """받침 왼쪽 축받이 앞면에 돋은 세모 화살표(휠 둘레의 세모 홈을 여기에 맞춤)"""
    return Polygon([(XC + X_OUT + 0.6, YC - 3.2), (XC - RW - 0.8, YC), (XC + X_OUT + 0.6, YC + 3.2)])


@lru_cache(None)
def base_asm():
    m = K.prism(plate_plan(), 0, Z_PL) + K.prism(cup_plan(), Z_PL - 1.0, CUP_Z) + _cyl(PO_R, 0, PO_TOP, XC, YC, 128) + _cyl(PO_B, 0, Z_ST, XC, YC, 128)
    w = WIN_W / 2
    win = x_prism(Polygon([(-w, 8.0), (w, 8.0), (w, CUP_Z - 3.2 - w), (0, CUP_Z - 3.2), (-w, CUP_Z - 3.2 - w)]), CUP_I - 3, CUP_O + 3)
    m = m - mf.Manifold.batch_boolean([win.rotate((0, 0, float(a))) for a in WINS], mf.OpType.Add).translate((XC, YC, 0))
    y_win = Polygon([(-w, 8.0), (w, 8.0), (w, CUP_Z - 3.2 - w), (0, CUP_Z - 3.2), (-w, CUP_Z - 3.2 - w)])
    m = m - tf(K.prism(y_win, -BLK - 1, BLK + 1), [[1, 0, 0, XC + WIN_X], [0, 0, 1, YC], [0, 1, 0, 0]])
    m = m + K.prism(arrow_plan(), CUP_Z - 0.5, CUP_Z + 1.2)
    m = m - x_prism(tear(K.FIT_D / 2, (YC, QZ)), XC - 12, XC + 12)
    m = m - x_prism(tear(JL + CLR, (YC, ZA)), XC + X_OUT - 1, XC + X_IN + 1) - x_prism(tear(JR + CLR, (YC, ZA)), XC - 12, XC + 12)
    for h in H_ST + H_AN:
        m = m - _cyl(K.FIT_D / 2, -1, Z_PL + 1, *K.hole(h))
    return m


def base_print():
    b = base_asm().bounding_box()
    return base_asm().translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0))


# ═════════════════ 포크 ═════════════════
def fork_gate(us, v, lift, hw):
    """변속 문(빗 모양 구멍): 홈 셋과 아래 통로"""
    lo, hi = min(us), max(us)
    return unary_union([LineString([(u, v), (u, v - lift)]).buffer(hw, 32) for u in us] + [LineString([(lo, v - lift), (hi, v - lift)]).buffer(hw, 32)])


def gates():
    return [fork_gate([K.hole(h)[0] - x for x in XD], K.hole(h)[1] - YC, LIFT, GHW) for h in H_ST]


TG_X0, TG_X1 = DIAL_T / 2 + TG_C, DIAL_T / 2 + TG_C + TG_T


def fork_plan():
    g = gates()
    m = [box(*q.bounds).buffer(3.0, 16) for q in g]
    b0, b1 = min(q.bounds[0] for q in m[1:]), max(q.bounds[2] for q in m[1:])
    m += [box(b0, 60.4, b1, 85.0), box(-22.0, 16.0, TG_X1, 70.0), Polygon([(TG_X1 - 1, 48.0), (TG_X1, 48.0), (TG_X1 + 13, 61.0), (TG_X1 - 1, 61.0)]), circ(FH_R, FH_P, 48), box(-22.0, 14.0, -TG_X0, 20), box(-TG_X1, TG_B, -TG_X0, 20), box(TG_X0, TG_B, TG_X1, 20)]
    m = unary_union(m).buffer(-1.0).buffer(1.0)
    return m.difference(unary_union(g)).difference(box(-TG_X0, 0, TG_X0, DIAL_R + 0.6))


@lru_cache(None)
def fork_local():
    m = K.prism(fork_plan(), F0, F1) + _cyl(FH_R, F1 - 0.5, FH_TOP, *FH_P, 64)
    z1, w = ZA + PAD_Z, TG_X0 + PAD_T
    zt = ZA + TG_UP                                           # 혀는 닿는 곳보다 높게(굳세게)
    for s in (1, -1):                                         # 혀(원판 앞뒤 높이까지) — 닿는 곳만 0.6 돋움
        a, b = sorted((s * w, s * TG_X1))
        m = m + mf.Manifold.cube((b - a, 17.5 - TG_B, zt - F0)).translate((a, TG_B, F0))
        p = Polygon([(TG_X0, ZA - PAD_Z), (TG_X0, z1 - 0.01), (TG_X0 + 1.5, z1 - 0.01), (TG_X0 + 1.5, ZA - PAD_Z - 1.5)])
        m = m + tf(K.prism(p, TG_B + 0.01, PAD_V), [[s, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])
    low = mf.Manifold.cube((2 * w, DIAL_R + 0.5, ZA - PAD_Z - PAD_T - 0.1 - F0)).translate((-w, 0, F0))
    low = low + mf.Manifold.cube((2 * w, DIAL_R + 0.5 - PAD_V, 40)).translate((-w, PAD_V, F0))
    return m - low - _cyl(K.FIT_D / 2, FH_Z, 40, *FH_P)


def fork_print():
    return fork_local().translate((0, 0, -F0))


def fhan_local():
    return _cyl(ROD_R, FH_Z, FH_Z + SK_FH, *FH_P, 32)


def put_fork(m, x, up=0.0):
    return m.translate((x, YC + up, 0))


# ═════════════════ 조립 ═════════════════
@lru_cache(None)
def statics():
    b0, b1 = K.BOARD_X
    board = mf.Manifold.cube((b1 - b0, K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((b0, K.BOARD_Y[0], -K.BOARD_T))
    for h in H_AN + H_ST:
        board = board - _cyl(K.FIT_D / 2, -7, 1, *K.hole(h))
    d = {"받침": base_asm(), "뒤판": board, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)) - board}
    for i, h in enumerate(H_AN):
        d[f"받침 꼬치 {i + 1}"] = _cyl(ROD_R, SK_BACK, SK_BACK + SK_AN, *K.hole(h), 32)
    for i, h in enumerate(H_ST):
        d[f"포크 꼬치 {i + 1}"] = _cyl(ROD_R, SK_BACK, SK_BACK + SK_ST, *K.hole(h), 32)
    for i, h in enumerate(H_RG):
        d[f"고리 {i + 1}"] = _cyl(K.RING_OD / 2, Z_RING, Z_RING + 2, *K.hole(h)) - _cyl(K.RING_D / 2, Z_RING - 1, Z_RING + 3, *K.hole(h))
    d["기둥 꼬치"] = cyl_x(YC, QZ, XC - SK_PO / 2, XC + SK_PO / 2, ROD_R, 32)
    return d


def wheel_set(th, **k):
    return {"휠": put_wheel(wheel_local(), th, **k), "손잡이 꼬치": put_wheel(han_local(), th, **k)}


def shaft_set(be, x, **k):
    return {n: put_shaft(m, be, x, **k) for n, m in (("피니언", pinion_local()), ("축", shaft_local()), ("피니언 꼬치", ppin_local()))}


def fork_set(x, up=0.0):
    return {"포크": put_fork(fork_local(), x, up), "포크 손잡이 꼬치": put_fork(fhan_local(), x, up)}


def movers(th, i):
    """휠 각 th(도), 자리 i(0 바깥 원, 1 가운데, 2 안쪽)"""
    return {**wheel_set(th), **shaft_set(th * RATIO[i], XC - PIN_R[i]), **fork_set(XD[i])}


def all_solids(th, i):
    return {**statics(), **movers(th, i)}


# ═════════════════ 맞물림: 닿는 점과 힘(실제 윤곽) ═════════════════
MUS = (0.2, 0.3, 0.5)
DENS = 1.24e-6                                    # 1 세제곱 mm 의 무게(kg, 속이 꽉 찬 것으로 봄 = 무거운 쪽)
E_PLA = 2500.0


@lru_cache(None)
def touch(i, k, n=40):
    """핀 원 i, 핀 한 칸을 n 으로 나눈 k 째 자세에서 휠이 피니언을 밀 때 닿는 점들: (핀 각, a, b, 면의 법선(핀에서 피니언 쪽), 닿는 핀의 가로 자리)"""
    r, pit = PIN_R[i], TAU / PIN_N[i]
    ph = pit * k / n
    ps = [(ph + j * pit, pin_rect(r, ph + j * pit, RHO, Z_TIP - ZA, WR - FL_R)) for j in range(-4, 5) if abs(ph + j * pit) < 1.2]
    ps = [(p, q) for p, q in ps if q is not None]
    al = unary_union([q for _, q in ps])
    g0 = pinion_plan()

    def g(m):
        return affinity.rotate(g0, -(ph * r / RP - m), origin=(0, 0), use_radians=True)
    lo, hi = 0.0, 0.15
    for _ in range(18):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if g(m).intersection(al).area < 1e-9 else (lo, m)
    out, gl = [], g(lo)
    c = np.array(gl.exterior.coords)
    a, b = c[:-1], c[1:]
    for p, q in ps:
        ov = g(hi + 3e-4).intersection(q)
        for s in K.D.polys(ov):
            if s.area < 1e-8:
                continue
            x = np.array(s.centroid.coords[0])
            t = np.clip(((x - a) * (b - a)).sum(1) / ((b - a) ** 2).sum(1), 0, 1)
            j = int(np.linalg.norm(a + t[:, None] * (b - a) - x, axis=1).argmin())
            e = (b - a)[j] / np.linalg.norm((b - a)[j])
            nn = np.array([e[1], -e[0]])
            nn = nn if nn[0] * x[1] - nn[1] * x[0] > 0 else -nn
            out.append((p, x[0], x[1], nn[0], nn[1]))
    return math.degrees(lo), out


def contact(mu, i, tc, rev=False):
    """닿는 점 tc 하나가 모든 힘을 받을 때(수직 힘 1). 돌려줌: 피니언이 받는 힘 (a, b, 가로), 피니언 돌림힘, 휠 돌림힘. rev = 피니언이 휠을 돌릴 때(좌우가 같은 모양이라 닿는 점은 같고 마찰만 반대)"""
    p, a, b, na, nb = tc
    r = PIN_R[i]
    vp = np.array([r * math.cos(p), 0.0, r * math.sin(p)])
    vn = np.array([b, -a, 0.0]) * r / RP
    n = np.array([na, nb, 0.0])
    rel = vn - vp
    rel = rel - (rel @ n) * n
    u = rel / max(np.linalg.norm(rel), 1e-9)
    F = n - mu * u * (-1 if rev else 1)
    return F, F[0] * b - F[1] * a, float(F @ vp)


@lru_cache(None)
def weights():
    w = {"피니언과 축": vol(pinion_local()) + vol(shaft_local()), "휠": vol(wheel_local()), "포크": vol(fork_local())}
    w = {k: v * DENS * 9.81 for k, v in w.items()}
    sk = math.pi / 4 * K.SKEWER_D ** 2 * 0.8e-6 * 9.81
    w["휠"] += sk * SK_HAN
    w["포크"] += sk * SK_FH
    w["피니언과 축"] += sk * SK_PP
    return w


BL_X = (XC + X_OUT + 1.1, XC + X_IN)              # 왼쪽 축받이 두 가장자리(안쪽 원 자리에서는 축의 원뿔이 1 mm 남짓 들어옴)
BP_X = (XC - PO_R, XC + PO_R)                     # 기둥 구멍 두 가장자리(넉넉히)


def two_sup(x, F, xs=(BL_X[1], BP_X[0])):
    """축에 x 자리에서 옆 힘 F(2) 가 걸릴 때 두 받침의 힘. 기본은 가까운 두 안쪽 가장자리"""
    r = np.asarray(F, float) * (x - xs[0]) / (xs[1] - xs[0])
    return np.asarray(F, float) - r, r


def shaft_rub(i, F):
    """피니언 자리 i 에서 피니언이 받는 힘(a, b, 가로)이 만드는 마찰 팔(마찰 계수를 곱하면 돌림힘)"""
    l_, r_ = two_sup(XC - PIN_R[i], F[:2])
    return np.linalg.norm(l_) * (JL + CLR) + np.linalg.norm(r_) * (JR + CLR) + abs(F[2]) * math.hypot(PAD_V, PAD_Z)


Z_NEAR, Z_FING, Z_TIPH = Z_W1 + FING_L / 2, Z_HB + SK_HAN - FING_L / 2, Z_HB + SK_HAN
HB = (Z_ST + 0.05, Z_W1)


def hub_rub(lat, mom, fz):
    """휠이 받는 옆 힘 lat(2) 과 그것이 허브 뒤 끝 둘레로 만드는 (자리 x 힘) mom(2), 앞뒤 힘 fz 가 만드는 마찰 팔"""
    f1 = np.asarray(mom, float) / (HB[1] - HB[0])
    f0 = np.asarray(lat, float) - f1
    return (np.linalg.norm(f0) + np.linalg.norm(f1)) * (PO_R + CLR_W) + abs(fz) * PO_B


@lru_cache(None)
def lock_hand():
    """손잡이를 손으로 밀 때 휠이 기둥 마찰만으로 잠기기 시작하는 마찰 계수: 손가락 자리 셋, 곧게·지름 쪽 15도·앞뒤 15도, 무게까지"""
    out, w = {}, weights()["휠"]
    c, s = math.cos(15 * DEG), math.sin(15 * DEG)
    for nm, z in (("휠 바로 앞", Z_NEAR), ("가운데", Z_FING), ("꼬치 끝", Z_TIPH)):
        for q, t, rad, ax in (("곧게", 1, 0, 0), ("안쪽 15도", c, -s, 0), ("바깥 15도", c, s, 0), ("앞으로 15도", c, 0, s), ("뒤로 15도", c, 0, -s)):
            for k in range(12):
                a = 30 * k * DEG
                er, et = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
                f = HAND * (t * et + rad * er)
                g = np.array([0.0, -w])
                mom = f * (z - HB[0]) + g * ((Z_W0 + Z_W1) / 2 - HB[0]) + er * HAN_R * HAND * ax      # 앞뒤 힘이 기울이는 몫
                v = HAND * t * HAN_R / hub_rub(f + g, mom, HAND * ax)
                out[nm, q] = min(out.get((nm, q), 99.0), v)
    return out


N_K = 40


def pin_on_wheel(i, tc, F):
    """피니언이 받는 힘 F 의 반작용으로 휠이 받는 (옆 힘, 허브 뒤 끝에서 잰 모멘트 팔 힘, 앞뒤 힘)"""
    f = -F
    lat = np.array([f[2], -f[0]])                             # 가로, 세로(a 는 아래쪽)
    pos = np.array([-PIN_R[i] * math.cos(tc[0]), -PIN_R[i] * math.sin(tc[0])])
    return lat, lat * (ZA + tc[2] - HB[0]) + pos * f[1], f[1]


def gain(mu, i, tc, rev):
    """나가는 쪽 돌림힘에서 그쪽 마찰을 뺀 값(수직 힘 1)"""
    F, tp, tw = contact(mu, i, tc, rev)
    if rev:
        return tw - mu * hub_rub(*pin_on_wheel(i, tc, F))
    return tp - mu * shaft_rub(i, F)


@lru_cache(None)
def need_hand(mu, load=0.0):
    """천천히 돌릴 때 손잡이에 드는 힘(가장 나쁜 자세). load = 원판 테두리를 막는 힘"""
    w, best = weights(), 0.0
    for i in range(3):
        tr = load * DIAL_R + mu * w["피니언과 축"] * JL
        for k in range(N_K):
            for tc in touch(i, k)[1][:1]:
                F, tp, tw = contact(mu, i, tc)
                n = tr / (tp - mu * shaft_rub(i, F))
                lat, mom, fz = pin_on_wheel(i, tc, F)
                rub = n * hub_rub(lat, mom, fz) + w["휠"] * (PO_R + CLR_W)
                hr = hub_rub((1.0, 0.0), (Z_TIPH - HB[0], 0.0), 0.0)
                best = max(best, (n * tw + mu * rub) / (HAN_R - mu * hr))
    return best


def rim_force(mu):
    """손잡이를 10 N 으로 천천히 돌릴 때 원판 테두리가 미는 힘(가장 나쁜 자세)"""
    lo, hi = 0.0, 80.0
    for _ in range(14):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if need_hand(mu, m) <= HAND else (lo, m)
    return lo


@lru_cache(None)
def held():
    """원판을 손으로 붙잡고(50 N 까지) 휠을 10 N 으로 억지로 돌림(휠 테두리를 밀 때가 가장 셈). 자세마다 (자리, 닿는 점, 피니언이 받는 힘, 원판을 붙잡는 힘). 마찰로 줄어드는 몫은 빼지 않음"""
    out = []
    for i in range(3):
        for k in range(0, N_K, 2):
            for tc in touch(i, k)[1]:
                for mu in MUS:
                    F, tp, tw = contact(mu, i, tc)
                    n = min(HAND * RW / tw, HOLD * DIAL_R / tp)
                    out.append((i, tc, F * n, tp * n / DIAL_R))
    return out + held_rev()


@lru_cache(None)
def held_rev():
    """학생이 원판 테두리를 10 N 으로 돌려 휠을 돌리려 할 때(걸려도 계속 미는 경우). 휠은 테두리에서 50 N 까지 붙잡힘. 마찰은 두 쪽 다"""
    out = []
    for i in range(3):
        for k in range(0, N_K, 2):
            for tc in touch(i, k)[1]:
                for mu, rev in itertools.product(MUS, (True, False)):
                    F, tp, tw = contact(mu, i, tc, rev)
                    n = HAND * DIAL_R / tp
                    n = min(n, HOLD * RW / tw) if tw > 1e-6 else n       # tw 가 0 아래면 마찰만으로 휠이 안 돎(걸림)
                    out.append((i, tc, F * n, tp * n / DIAL_R))
    return out


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def modulus(g):
    """단면 묶음의 (가로로 휠 때, 세로로 휠 때) 단면 계수: 첫째는 첫 축 방향으로 굽힘"""
    out = []
    for sw in (True, False):
        A = S = I = 0.0
        lo, hi = 1e9, -1e9
        for p in K.D.polys(g):
            p = orient(p)
            for ring in [p.exterior, *p.interiors]:
                c = np.asarray(ring.coords)
                x, y = (c[:, 1], -c[:, 0]) if sw else (c[:, 0], c[:, 1])
                cr = x[:-1] * y[1:] - x[1:] * y[:-1]
                A += cr.sum() / 2
                S += ((y[:-1] + y[1:]) * cr).sum() / 6
                I += ((y[:-1] ** 2 + y[:-1] * y[1:] + y[1:] ** 2) * cr).sum() / 12
                lo, hi = min(lo, y.min()), max(hi, y.max())
        cy = S / A
        out.append((I - A * cy * cy) / max(cy - lo, hi - cy))
    return out


def modulus_min(g):
    """단면을 어느 쪽으로 휘어도 가장 약한 단면 계수와 넓이"""
    return min(min(modulus(affinity.rotate(g, a, origin=(0, 0)))) for a in range(0, 90, 15)), g.area


@lru_cache(None)
def _flex(x, EI, sup):
    """보(자유도: 마디마다 y 처짐·기울기, z 처짐·기울기)의 요소 굳기, 받침 처짐 자리와 나머지 자리, 나머지를 없애 받침 자리로 줄인 굳기(약한 스프링 1e-3 을 더함), 되돌리는 행렬 둘"""
    n, kel = len(x), []
    kk = np.zeros((4 * n, 4 * n))
    for e in range(n - 1):
        L = x[e + 1] - x[e]
        kb = EI[e] / L ** 3 * np.array([[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]])
        kel.append(kb)
        for o in (0, 2):
            d = np.array([4 * e, 4 * e + 1, 4 * e + 4, 4 * e + 5]) + o
            kk[np.ix_(d, d)] += kb
    dof = np.array([[4 * s, 4 * s + 2] for s in sup]).ravel()
    rest = np.setdiff1d(np.arange(4 * n), dof)
    inv = np.linalg.inv(kk[np.ix_(rest, rest)])
    H = inv @ kk[np.ix_(rest, dof)]
    return kel, dof, rest, kk[np.ix_(dof, dof)] - kk[np.ix_(dof, rest)] @ H + 1e-3 * np.eye(len(dof)), inv, H


def frame_shaft(x, EI, loads, sup, clear):
    """둥근 틈이 있는 구멍 받침 위의 굴대. loads: [(마디, y 힘, z 힘, y 평면 모멘트, z 평면 모멘트)]. 받침은 틈을 넘은 만큼 1e5 N/mm 로 되밂.
    받침 자리의 처짐만 뉴턴 방법으로 풂(나머지 자리는 미리 없앰, 에너지가 줄도록). 돌려줌: 받침 힘 크기, 마디 굽힘 모멘트 크기. 닫힌 식과 대조: beam_check"""
    x = tuple(float(v) for v in x)
    n, ns = len(x), len(sup)
    kel, dof, rest, C, inv, H = _flex(x, tuple(float(v) for v in np.broadcast_to(np.asarray(EI, float), (n - 1,))), tuple(sup))
    f = np.zeros(4 * n)
    for no, *v in loads:
        f[[4 * no, 4 * no + 2, 4 * no + 1, 4 * no + 3]] += v
    kp, clr, p0 = 1e5, np.asarray(clear, float), f[dof] - H.T @ f[rest]

    def push(u):
        r = u.reshape(ns, 2)
        rn = np.maximum(np.linalg.norm(r, axis=1), 1e-12)
        g = np.maximum(rn - clr, 0.0)
        q, J = (kp * g / rn)[:, None] * r, np.zeros((2 * ns, 2 * ns))
        for i in np.nonzero(g)[0]:
            nn = np.outer(r[i], r[i]) / rn[i] ** 2
            J[2 * i:2 * i + 2, 2 * i:2 * i + 2] = kp * (nn + g[i] / rn[i] * (np.eye(2) - nn))
        return q.ravel(), J, 0.5 * float(u @ C @ u) - float(p0 @ u) + 0.5 * kp * float(g @ g)
    u, scale = np.zeros(2 * ns), 1e-7 * max(1.0, float(np.abs(f).max()))
    q, J, en = push(u)
    res = p0 - q - C @ u
    for _ in range(300):
        if np.abs(res).max() <= scale:
            break
        du, t = np.linalg.solve(C + J, res), 1.0
        while True:                                            # 전체 에너지가 줄어드는 만큼만 나아감(볼록해서 답이 하나)
            q1, J1, e1 = push(u + t * du)
            if e1 <= en - 1e-4 * t * float(res @ du) + 1e-12 * abs(en) or t < 1e-9:
                break
            t /= 2
        u = u + t * du
        q, J, en, res = q1, J1, e1, p0 - q1 - C @ u
    else:
        raise RuntimeError("받침 닿음이 풀리지 않음")
    w, mm = np.zeros(4 * n), np.zeros(n)
    w[dof], w[rest] = u, inv @ f[rest] - H @ u
    for e in range(n - 1):
        a, b = (kel[e] @ w[np.array([4 * e, 4 * e + 1, 4 * e + 4, 4 * e + 5]) + o] for o in (0, 2))
        mm[e], mm[e + 1] = max(mm[e], math.hypot(a[1], b[1])), max(mm[e + 1], math.hypot(a[3], b[3]))
    return np.linalg.norm(q.reshape(ns, 2), axis=1), mm


SX = np.array(sorted({-OFF, -OFF + DIAL_T / 2 + 0.1, -OFF + DIAL_T / 2 + TG_C + TG_T, X_SH - 0.2, X_SH + 0.2, HOLE_X, 0.0, WR + 0.5, X_END, -12.0, 12.0}))


@lru_cache(None)
def shaft_secs():
    """축 단면(실제 입체를 자름): 피니언 가운데에서 잰 자리 → (가장 약한 단면 계수, 넓이)"""
    m, out = tf(shaft_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]), {}
    for x in SX:
        if -OFF + DIAL_T / 2 <= x < X_END - 0.5:
            out[float(x)] = min(modulus_min(K.D.man_slice(m, float(x) + d)) for d in (0.05, 0.4))
    return out


def beam_nodes(i):
    """자리 i 의 마디(피니언 가운데에서 잰 자리)와 받침 자리"""
    x0 = XC - PIN_R[i]
    sup = [v - x0 for v in (*BL_X, *BP_X)]
    return np.array(sorted({round(float(v), 6) for v in (*SX, *sup)})), [round(float(v), 6) for v in sup]


@lru_cache(None)
def stress_rows():
    rows = {}

    def put(nm, v, lim):
        if v > rows.get(nm, (0, 0))[0]:
            rows[nm] = (float(v), lim)
    ss = shaft_secs()
    ei = lambda x: E_PLA * math.pi * (JN if x < -OFF + DIAL_T / 2 + TG_C + TG_T else JL if x < X_SH else HEX / 2 if x < WR else JR) ** 4 / 4   # noqa: E731
    b = base_asm()
    reg = box(XC + X_OUT - 0.01, YC - BLK - 1, XC + X_IN + 0.01, YC + BLK + 1)
    blk = [(z, modulus(K.D.man_slice(b, z).intersection(reg))) for z in (Z_PL + 0.1, ZA)]
    pr = circ(PO_B + 0.5, (XC, YC))
    post = [(z, modulus_min(affinity.translate(K.D.man_slice(b, z).intersection(pr), -XC, -YC))[0]) for z in (Z_PL + 0.1, ZA - JR, ZA, ZA + JR, Z_ST + 0.1)]
    plan = pinion_plan()
    rung = min(LineString([(q * math.sin(t), q * math.cos(t)) for t in np.linspace(0, STEP, 721)]).intersection(plan).length for q in (13.4, 13.8, 14.3))
    seen = {}
    for i, tc, F, fh in held():
        for z, r in ((Z_W0, RHO + FIL), (Z_W0 - FIL / 2, RHO + FIL / 2), (Z_W0 - FIL, RHO)):
            lev = z - ZA - tc[2]
            put("핀 뿌리(층 사이)", math.hypot(F[0], F[2]) * lev / _w(2 * r) + abs(F[1]) / (math.pi * r * r), LIM_X)
        rad = math.hypot(tc[1], tc[2])
        put("피니언 이 뿌리(눕힌 판)", float(np.linalg.norm(F)) * max(rad - 13.0, 0.5) / ((WR - FL_R + 3.0) * rung ** 2 / 6), LIM_P)
        k = (i, round(tc[0] / DEG / 4))
        if k not in seen or np.linalg.norm(F) > np.linalg.norm(seen[k][2]):
            seen[k] = (i, tc, F, fh)
    for i, tc, F, fh in seen.values():
        x, sup = beam_nodes(i)
        node = lambda v: int(np.argmin(np.abs(x - v)))   # noqa: E731
        for k in range(8):
            a = 45 * k * DEG
            for s in range(4):                                      # 붙잡는 손의 자리(원판 둘레 넷)와 옆으로 미는 10 N
                q = 90 * s * DEG
                fo, mm = frame_shaft(x, [ei(v) for v in (x[1:] + x[:-1]) / 2], [(node(0.0), F[0], F[1], 0, 0), (node(-OFF), HAND * math.cos(a) + fh * math.cos(q), HAND * math.sin(a) + fh * math.sin(q), 0, 0)], [node(v) for v in sup], [CLR] * 4)
                tq = fh * DIAL_R
                for j, v in enumerate(x):
                    if float(v) in ss and v <= HOLE_X + 1e-6 or (float(v) in ss and mm[j] > 0):
                        w, ar = ss[float(v)]
                        sg = mm[j] / w + (abs(F[2]) + HAND) / ar
                        ta = tq / (2 * w) if v <= 0.01 else 0.0
                        put("축(층 사이, 비틀림 함께)", sg / 2 + math.hypot(sg / 2, ta), LIM_X)
                for z, (zx, zy) in blk:
                    put("왼쪽 축받이(층 사이)", (fo[0] + fo[1]) * (ZA - z + JL) / min(zx, zy), LIM_X)
                for z, w in post:                                   # 기둥: 축 끝이 미는 힘 + 휠을 거쳐 오는 핀 힘과 손 힘
                    m = (fo[2] + fo[3]) * max(ZA + JR - z, 0) + math.hypot(F[0], F[2]) * (ZA + tc[2] - z) + HAND * (Z_TIPH - z) + abs(F[1]) * PIN_R[i]
                    put("휠 기둥(층 사이)", m / w, LIM_X)
        put("기둥 꼬치", (abs(F[1]) + HAND) * 3.5 / _w(K.SKEWER_D), LIM_SK)
        # 포크: 핀이 가로로 끄는 마찰 + 손으로 원판을 축 방향으로 미는 10 N
        A = abs(F[2]) + HAND
        zt = ZA + TG_UP - F0
        put("포크 혀(눕힌 판)", A * (17.0 - TG_B) / (zt * (TG_T - PAD_T) ** 2 / 6), LIM_P)
        va, vb, vt = K.hole(H_ST[0])[1] - YC, K.hole(H_ST[1])[1] - YC, TG_B + 1.5
        fa = A * (vb - vt) / (vb - va)
        web = PIN_R[0] - PIN_R[1] - 2 * GHW
        put("포크 문의 홈 사이 살(눕힌 판)", fa * LIFT / ((F1 - F0) * web ** 2 / 6), LIM_P)
        put("포크 꼬치", fa * ((F0 + F1) / 2 - Z_PL + 1.0) / _w(K.SKEWER_D), LIM_SK)
    put("손잡이 꼬치", HAND * (Z_TIPH - Z_W1) / _w(K.SKEWER_D), LIM_SK)
    put("포크 손잡이 꼬치", HAND * (FH_Z + SK_FH - FH_TOP) / _w(K.SKEWER_D), LIM_SK)
    put("포크 손잡이 통(층 사이)", HAND * (FH_Z + SK_FH - F1) / _w(2 * FH_R, K.FIT_D), LIM_X)
    bar = CUP_I * 12 * DEG - WIN_W
    put("울타리 살(층 사이)", HAND * (CUP_Z - 3.2 - 8.0) / 8 / (min(bar, CUP_O - CUP_I) ** 2 * max(bar, CUP_O - CUP_I) / 6), LIM_X)
    put("휠 바퀴살(눕힌 판, 앞으로 당길 때)", HAND * (RW - HUB_R) / (SPOKE_W * (Z_W1 - Z_W0) ** 2 / 6), LIM_P)
    return rows


def peg_pull_multi(poly, pegs, loads):
    """n134 의 셈: 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치가 받는 가장 큰 뽑는 힘"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads)
    best = fz / len(pegs) if fz > 0 else 0.0
    for p, q in zip(pts, pts[1:] + pts[:1]):
        a, b = np.array([*p, 0.0]), np.array([*q, 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(d * d for d in ds)
        best = max(best, M * max(ds) / den if den > 0 else float("inf"))
    return best


DIRS = [np.array(v, float) / np.linalg.norm(v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
Z_FH = (FH_TOP + FING_L / 2, FH_Z + SK_FH)


@lru_cache(None)
def anchor_pull():
    """받침·포크 꼬치 하나에 걸리는 뽑는 힘과 고리 하나에 걸리는 힘의 최댓값(손 힘 26방향)"""
    poly = Polygon(plate_plan().convex_hull.simplify(0.3))
    pegs = [K.hole(h) for h in H_ST + H_AN]
    out = dict.fromkeys(("손잡이에 손 10 뉴턴", "원판을 붙잡고 휠을 돌림", "원판에 손 10 뉴턴", "포크 손잡이에 손 10 뉴턴"), 0.0)
    ring = 0.0

    def up(k, loads):
        out[k] = max(out[k], peg_pull_multi(poly, pegs, loads))
    for k in range(12):
        a = 30 * k * DEG
        for z in (Z_NEAR, Z_TIPH):
            p = (XC + HAN_R * math.cos(a), YC + HAN_R * math.sin(a), z)
            for d in DIRS:
                up("손잡이에 손 10 뉴턴", [(p, tuple(HAND * d))])
    hd = [max((h for h in held() if h[0] == i), key=lambda h: h[3])[3] for i in range(3)]
    for i in range(3):
        xd = XD[i]
        for j in range(8):
            q = 45 * j * DEG
            p = (xd, YC + DIAL_R * math.cos(q), ZA + DIAL_R * math.sin(q))
            t = (0.0, -math.sin(q), math.cos(q))
            for d in DIRS:
                up("원판에 손 10 뉴턴", [(p, tuple(HAND * d))])
            for s in (1, -1):
                for k in range(0, 360, 45):
                    for d in DIRS:
                        up("원판을 붙잡고 휠을 돌림", [(p, tuple(s * hd[i] * v for v in t)), ((XC + HAN_R * math.cos(k * DEG), YC + HAN_R * math.sin(k * DEG), Z_TIPH), tuple(HAND * d))])
        hull = Polygon(affinity.translate(fork_plan(), xd, YC).intersection(bed_plan()).convex_hull.simplify(0.2))
        for z in Z_FH:
            for d in DIRS:
                ld = [((xd + FH_P[0], YC + FH_P[1], z), tuple(HAND * d))]
                up("포크 손잡이에 손 10 뉴턴", ld)
                ring = max(ring, peg_pull_multi(hull, [K.hole(h) for h in H_RG], [((ld[0][0][0], ld[0][0][1], z - F0), ld[0][1])]))
    out["포크가 고리 하나를 미는 힘"] = ring
    return out


# ═════════════════ 포크·축이 옆으로 미끄러질 때 ═════════════════
@lru_cache(None)
def fork_cm():
    """포크(꼬치까지)의 무게 가운데(원판 가운데·축 높이에서)"""
    t = K.to_mesh(fork_local())
    a, b = vol(fork_local()) * DENS, math.pi / 4 * K.SKEWER_D ** 2 * SK_FH * 0.8e-6
    return (np.array(t.center_mass) * a + np.array([*FH_P, FH_Z + SK_FH / 2]) * b) / (a + b)


GAPS = tuple((a, t / 2, t / 2) for a in (0.05, GHW - ROD_R, 0.3) for t in (0.3, F0 - Z_PL + Z_RING - F1, 1.0))     # (꼬치와 통로, 고리와 포크, 받침판과 포크)의 틈: 구멍이 좁게·넓게 뽑힌 경우와, 고리를 바싹·헐겁게(앞뒤로 모두 1 mm) 끼운 경우


@lru_cache(None)
def slide_sets(i, s, gaps):
    """들린 포크(자리 i, 가는 쪽 s)가 닿을 수 있는 자리(꼬치 셋의 위·아래, 판 앞뒤 끝의 받침판·고리)와, 다섯 자리에 한꺼번에 닿으면서 다른 곳을 파고들지 않는 짝(포크가 밀리고 기운 자세를 풀어 확인)"""
    xd, P, N, g = XD[i], [], [], []
    for h in H_ST:
        x, y = K.hole(h)
        for zz in (F0, F1):
            for sg in (1, -1):
                P.append((x - xd, y - YC - LIFT + sg * ROD_R, zz))
                N.append((0, sg, 0))
                g.append(gaps[0])
        for dx, dy in ((4, 0), (-4, 0)) if h in H_RG else ():
            P.append((x - xd + dx, y - YC - LIFT + dy, F1))
            N.append((0, 0, -1))
            g.append(gaps[1])
    hull = affinity.translate(fork_plan(), xd, YC + LIFT).intersection(bed_plan()).convex_hull.simplify(2.0)
    for x, y in list(hull.exterior.coords)[:-1]:
        P.append((x - xd, y - YC - LIFT, F0))
        N.append((0, 0, 1))
        g.append(gaps[2])
    P, N, g = np.array(P, float), np.array(N, float), np.array(g)
    idx = np.array(list(itertools.combinations(range(len(P)), 5)))
    geo = np.concatenate([N[:, 1:], np.cross(P, N)], 1)           # 가는 쪽을 뺀 다섯 움직임(세로, 앞뒤, 세 기울기)에 대한 틈의 변화
    G = geo[idx]
    ok = np.abs(np.linalg.det(G)) > 1e-3
    idx, G = idx[ok], G[ok]
    u = np.linalg.solve(G, -g[idx][..., None])[..., 0]
    return P, N, idx[(-(u @ geo.T) <= g + 1e-6).all(1)]


def slide_margin(mu, i, z, d, nxt, gaps):
    """들린 포크를 손잡이의 높이 z 에서 단위 힘 d(가로 성분이 미는 쪽)로 밀 때, 마찰을 다 이기고 남는 미는 힘. 실제로 닿을 수 있는 짝(slide_sets) 가운데 힘이 맞는 것 모두에서 가장 나쁜(마찰이 가장 큰) 값"""
    s = 1.0 if nxt > 0 else -1.0
    P, N, idx = slide_sets(i, s, gaps)
    W = N + np.array([-s * mu, 0, 0])                         # 마찰은 늘 가는 쪽과 반대
    col = np.concatenate([W[:, 1:], np.cross(P, W)], 1)       # 세로·앞뒤 힘, 세 모멘트
    ph = np.array([FH_P[0], FH_P[1], z])
    w = weights()["포크"] / HAND
    f = np.array([s * d[0], d[1], d[2]])
    rhs = -np.concatenate([(f + [0, -w, 0])[1:], np.cross(ph, f) + np.cross(fork_cm(), [0, -w, 0])])
    # 혀가 원판을 미는 저항은 바깥 일이므로 0 으로 두고 남는 힘만 봄
    A = col[idx].transpose(0, 2, 1)
    ok = np.abs(np.linalg.det(A)) > 1e-3
    x = np.linalg.solve(A[ok], np.broadcast_to(rhs, (ok.sum(), 5))[..., None])[..., 0]
    g = (x > -1e-7).all(1)
    return float(d[0] - mu * x[g].sum(1).max()) if g.any() else -9.0


@lru_cache(None)
def shift_lock():
    """포크를 옆으로 밀 때 잠기기 시작하는 마찰 계수(손가락 자리 둘, 곧게·위아래·앞뒤 15도, 세 자리 두 방향, 틈 9가지)와, 포크가 원판을 밀 때 축이 구멍에서 잠기는 값"""
    c, s = math.cos(15 * DEG), math.sin(15 * DEG)
    best = (9.0, "")
    for (i, nx), gaps in itertools.product(((0, 1), (1, 1), (1, -1), (2, -1)), GAPS):
        for z in Z_FH:
            for nm, d in (("곧게", (1, 0, 0)), ("위로 15도", (c, s, 0)), ("아래로 15도", (c, -s, 0)), ("앞으로 15도", (c, 0, s)), ("뒤로 15도", (c, 0, -s))):
                if best[0] < 9 and all(slide_margin(best[0] * q, i, z, d, nx, gaps) > 0 for q in (0.4, 0.7, 1.0)):      # 지금까지의 최솟값보다 잘 미끄러지는 자세는 건너뜀
                    continue
                lo = 0.05                                     # 낮은 마찰부터 올라가며 처음 걸리는 곳
                while lo < min(best[0], 2.0) and slide_margin(lo + 0.05, i, z, d, nx, gaps) > 0:
                    lo += 0.05
                hi = lo + 0.05
                for _ in range(6):
                    m = (lo + hi) / 2
                    lo, hi = (m, hi) if slide_margin(m, i, z, d, nx, gaps) > 0 else (lo, m)
                best = min(best, (lo, f"{ROWS_[i]}에서 {'안' if nx > 0 else '바깥'}쪽으로, {nm}, 높이 {z:.0f}"))
    ax = (BP_X[0] - BL_X[1]) / (2 * DIAL_R)
    return best, ax


@lru_cache(None)
def fork_stay():
    """(도는 원판이 포크를 끌어 올리는 마찰보다 홈 벽이 붙잡는 마찰이 몇 배인지, 놓은 포크가 마찰을 이기고 내려오는 여유: 마찰 0.5, 0.77)"""
    va, vb = (K.hole(h)[1] - YC for h in H_ST[:2])
    best = 99.0
    for v in np.arange(TG_B, PAD_V + 0.01, 0.2):
        r = math.hypot(v, PAD_Z)
        if r <= DIAL_R:
            best = min(best, (abs(vb - v) + abs(va - v)) / (vb - va) / ((PAD_Z + 0.5) / r))
    z = fork_cm()[2]                                          # 무게가 판보다 앞에 있어 판을 기울이는 힘 → 받침판과 고리
    n = 2 * abs(z - F0) / (vb - va)
    return best, 1 / (0.5 * n), 1 / (0.77 * n)


# ═════════════════ 움직임을 입체로 ═════════════════
@lru_cache(None)
def left_pins(th):
    """휠 각 th 에서 피니언 가까이(왼쪽)에 있는 핀만"""
    m = pins_local().rotate((0, 0, th)) ^ mf.Manifold.cube((60, 36, 40)).translate((-60, -18, Z_TIP - 5))
    return m.translate((XC, YC, 0))


def free_side(i, th, sg, lim=6.0, m=None, x=None, it=10, **k):
    """휠을 붙잡고 피니언만 sg 쪽으로 돌려 핀에 닿기까지의 각(도)"""
    pins = left_pins(th) if m is None else m
    x = XC - PIN_R[i] if x is None else x
    f = lambda e: hit(put_shaft(pinion_local(), th * RATIO[i] + sg * e, x, **k), pins)   # noqa: E731
    if f(lim) < 1e-4 or f(0.0) > 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        q = (lo + hi) / 2
        lo, hi = (q, hi) if f(q) < 1e-4 else (lo, q)
    return lo


def motion_at(i):
    """자리 i 에서 휠을 한 바퀴(3도마다) 돌리며 피니언이 노는 범위: (뒤처짐 최소·최대, 앞섬 최소·최대, 노는 각 최소·최대, 다 돌았을 때 뒤쪽 끝에서 잰 피니언이 돈 각, 앞쪽 끝에서 잰 각)"""
    ths = np.arange(0.0, 361.0, 3.0)
    ba, fo = [free_side(i, float(t), -1) for t in ths], [free_side(i, float(t), 1) for t in ths]
    if None in ba or None in fo:
        return None
    ba, fo = np.array(ba), np.array(fo)
    return ba.min(), ba.max(), fo.min(), fo.max(), (ba + fo).min(), (ba + fo).max(), 360 * RATIO[i] - (ba[-1] - ba[0]), 360 * RATIO[i] + fo[-1] - fo[0]


def motion_out():
    return motion_at(0)


def motion_mid():
    return motion_at(1)


def motion_in():
    return motion_at(2)


def motion():
    out = [motion_out(), motion_mid(), motion_in()]
    return None if None in out else out


SHIFTS = ((0, 1), (1, 2), (2, 0))


@lru_cache(None)
def shift_way():
    """바퀴살이 가로로 누운 자세(60도마다 같은 모양)에서 축을 옆으로 옮기는 길: 핀과의 겹침 최댓값, 옮길 수 있는 휠 각의 범위(한쪽, 도)"""
    xs = np.arange(XC - PIN_R[0], XC - PIN_R[2] + 0.01, 0.5)

    def bad(th, be):
        return max(hit(put_shaft(pinion_local(), be, float(x)), left_pins(th)) for x in xs)
    worst = max(bad(60.0 * k, 60.0 * k * RATIO[i]) for k in range(3) for i in range(3))
    tol = 0.0
    for t in np.arange(0.5, 6.1, 0.5):
        if min(max(bad(s * t, s * t * q)for s in (1, -1)) for q in (1.8, 1.5, 1.2, 2.4)) < 1e-4:
            tol = float(t)
        else:
            break
    return worst, tol


@lru_cache(None)
def gate_way():
    """포크를 들고 - 옮기고 - 내리는 길: 꼬치·고리·받침·뒤판과의 겹침 최댓값, 들린 채 밀 때 혀가 원판에 걸리는 부피의 최솟값, 가장 높이 들렸을 때 혀가 원판에 남는 깊이"""
    st = statics()
    others = [st[k] for k in ("받침", "포크 꼬치 1", "포크 꼬치 2", "포크 꼬치 3", "고리 1", "고리 2", "고리 3", "뒤판")]
    f, h, worst, bite = fork_local(), fhan_local(), 0.0, 99.0
    dial = shaft_local()
    way = [(XD[a], u, a) for a in range(3) for u in np.linspace(0, LIFT, 8)] + [(x, LIFT, None) for x in np.arange(XD[0], XD[2] + 0.01, 0.75)]
    for x, u, _ in way:
        a = put_fork(f + h, float(x), float(u))
        worst = max(worst, max(hit(a, o) for o in others), hit(a, put_shaft(dial, 40.0, float(x) + OFF)))
    top = LIFT + GHW - ROD_R
    for s in (1, -1):
        bite = min(bite, hit(put_fork(f, XD[1] + s * (TG_C + 0.5), top), put_shaft(dial, 40.0, XD[1] + OFF)))
    return worst, bite, DIAL_R - TG_B - top


@lru_cache(None)
def play_worst():
    """틈만큼 밀리고 기운 자세에서 겹친 부피의 최댓값, 가장 멀어졌을 때도 핀이 물리는지. 피니언은 핀을 따라 도는 자리로"""
    st, worst, who = statics(), 0.0, ""

    def see(v, w):
        nonlocal worst, who
        if v > worst:
            worst, who = v, w
    th = 2 * CLR_W / (HB[1] - HB[0]) / DEG
    pc = (XC, YC, (HB[0] + HB[1]) / 2)
    L = BP_X[1] - BL_X[0]
    ts = 2 * CLR / L / DEG
    wh = wheel_local() ^ mf.Manifold.cube((120, 120, 40)).translate((-60, -60, Z_ST - 1))
    for az in range(0, 360, 45):
        for dz in (PO_B * th * DEG, PIN_GAP):                  # 턱 가장자리에 얹힌 채 기운 높이와 가장 앞
            til = lambda m: m.translate(tuple(-v for v in pc)).rotate((0, 0, -az)).rotate((0.96 * th, 0, 0)).rotate((0, 0, az)).translate((pc[0], pc[1], pc[2] + dz))   # noqa: E731
            m = til(put_wheel(wh, 0.0))
            for k in ("받침", "뒤판"):
                see(hit(m, st[k]), f"기운 휠과 {k}")
            for i in range(3):
                for t in (0.0, 6.0):
                    q = til(put_wheel(wh, t))
                    for d in (CLR, -CLR):
                        see(min(hit(put_shaft(pinion_local(), t * RATIO[i] + e, XC - PIN_R[i], dz=d * 0.97), q) for e in np.arange(-1.5, 1.51, 0.25)), f"기운 휠과 피니언({ROWS_[i]})")
    for i in range(3):
        for az in range(0, 360, 45):
            ms = shaft_set(0.0, XC - PIN_R[i])
            for sx in (0.4, -0.4):
                for k, m in ms.items():
                    m = m.translate((-(BL_X[0] + BP_X[1]) / 2, -YC, -ZA)).rotate((-az, 0, 0)).rotate((0, 0, 0.96 * ts)).rotate((az, 0, 0)).translate(((BL_X[0] + BP_X[1]) / 2 + sx, YC, ZA))
                    for o in ("받침", "뒤판", "받침 꼬치 1", "받침 꼬치 2"):
                        see(hit(m, st[o]), f"기운 {k}와 {o}({ROWS_[i]})")
    far = all(free_side(i, t, s, dz=-CLR, m=put_wheel(pins_local(), t, dz=PIN_GAP) ^ mf.Manifold.cube((60, 36, 40)).translate((XC - 60, YC - 18, Z_TIP - 5))) is not None for i in range(3) for t in (0.0, 5.0, 10.0) for s in (1, -1))
    return worst, who, far, th, ts


@lru_cache(None)
def keep_report():
    """손으로 당겨도 모양이 막는지: 조금씩 옮겨 처음 닿는 거리와 그 뒤 1 mm 안에서 걸리는 부피의 최솟값"""
    st, out = statics(), {}

    def low(nm, ax, ms, others):
        s = lambda d: sum(hit(m.translate(tuple(float(d) * v for v in ax)), o) for m in ms for o in others)   # noqa: E731
        first = next((d for d in np.arange(0.02, 5.0, 0.04) if s(d) > 1e-3), None)
        bite = min(s(first + e) for e in (0.3, 0.7, 1.0)) if first else 0.0
        if nm not in out or bite < out[nm][1]:
            out[nm] = (first or 99.0, bite)
    for i in range(3):
        mv = movers(7.0, i)
        fk = [mv["포크"], mv["포크 손잡이 꼬치"]]
        sd = [st[f"포크 꼬치 {k}"] for k in (1, 2, 3)]
        low("휠을 앞으로 당기면 기둥 꼬치에", (0, 0, 1), [mv["휠"]], [st["기둥 꼬치"]])
        low("원판을 왼쪽으로 당기면 포크에", (-1, 0, 0), [mv["축"]], [mv["포크"]])
        low("원판을 오른쪽으로 밀면 포크에", (1, 0, 0), [mv["축"]], [mv["포크"]])
        low("포크는 왼쪽으로 포크 꼬치에", (-1, 0, 0), fk, sd)
        low("포크는 오른쪽으로 포크 꼬치에", (1, 0, 0), fk, sd)
        low("포크를 앞으로 당기면 고리에", (0, 0, 1), fk, [st["고리 1"], st["고리 2"], st["고리 3"]])
        low("포크를 위로 들면 통로 바닥이 포크 꼬치에", (0, 1, 0), fk, sd)
        low("원판을 앞으로 당기면 축받이에", (0, 0, 1), [mv["축"]], [st["받침"]])
        low("피니언은 축 위에서 꼬치에(왼쪽)", (-1, 0, 0), [mv["피니언"]], [mv["피니언 꼬치"], mv["축"]])
        low("피니언은 축 위에서 꼬치에(오른쪽)", (1, 0, 0), [mv["피니언"]], [mv["피니언 꼬치"]])
    low("기둥 꼬치는 기둥 구멍에", (0, 0, 1), [st["기둥 꼬치"]], [st["받침"]])
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    """지름 16 손가락이 휠 손잡이와 포크 손잡이의 끝 15 mm 를 감쌈: (가장 가까운 거리, 무엇, 자세)"""
    a_, b_ = (1e9, "", ""), (1e9, "", "")
    st = statics()
    f0 = _cyl(FING_D / 2, Z_TIPH - FING_L, Z_TIPH, *HAN_P, 64)
    zf = FH_Z + SK_FH
    g0 = _cyl(FING_D / 2, zf - FING_L, zf, *FH_P, 64)
    for i in range(3):
        still = {**st, **shaft_set(20.0, XC - PIN_R[i])}
        for th in range(0, 360, 5):
            f = put_wheel(f0, th)
            for k, m in {**still, **fork_set(XD[i])}.items():
                if _bb_hit(f, m, 30.0):
                    g = float(f.min_gap(m, 30.0))
                    a_ = min(a_, (g, k, f"{ROWS_[i]}, 휠 {th}도"))
        for up in (0.0, LIFT):
            f = put_fork(g0, XD[i], up)
            for k, m in {**still, **{f"{n}({t}도)": q for t in range(0, 360, 10) for n, q in wheel_set(t).items()}}.items():
                if _bb_hit(f, m, 30.0):
                    b_ = min(b_, (float(f.min_gap(m, 30.0)), k, ROWS_[i]))
    return a_, b_


def flood(free, seed):
    """이어진 빈칸(6방향)을 seed 에서 퍼뜨림"""
    cur = np.zeros_like(free)
    cur[seed] = True
    n = 0
    while True:
        for ax in range(3):                                   # 한 축씩 양쪽으로 끝까지 밀어 빨리 퍼지게
            for rv in (False, True):
                c, f = (np.flip(cur, ax), np.flip(free, ax)) if rv else (cur, free)
                c, f = np.moveaxis(c, ax, 0), np.moveaxis(f, ax, 0)
                for k in range(1, c.shape[0]):
                    c[k] |= c[k - 1] & f[k]
        m = int(cur.sum())
        if m == n:
            return cur
        n = m


BALL, GRID = 6.0, 0.5


@lru_cache(None)
def reach_inside():
    """지름 6 mm 공(손가락 끝보다 훨씬 작음)이 바깥에서 굴러 들어가 핀·피니언·휠 뒤쪽 축에 닿을 수 있는지: 0.5 mm 칸으로 공 가운데가 갈 수 있는 자리를 퍼뜨림. 돌려줌: 공 가운데가 울타리 안(휠 뒤쪽)으로 들어간 칸 수"""
    h, r = GRID, BALL / 2
    xs, ys, zs = np.arange(XC - 62, XC + 56, h), np.arange(YC - 56, YC + 56, h), np.arange(-3.0, 56.0, h)
    X, Y = np.meshgrid(xs, ys)
    n = int(r / h)
    off = [(a, b, c) for a in range(-n, n + 1) for b in range(-n, n + 1) for c in range(-n, n + 1) if (a * a + b * b + c * c) * h * h <= r * r + 1e-9]
    inside = 0
    st = statics()
    for i, th in ((0, 0.0), (1, 10.0), (2, 25.0), (0, 37.0)):
        al = {**{k: v for k, v in st.items() if k not in ("바닥판",)}, **movers(th, i)}
        sol = np.zeros((len(zs), len(ys), len(xs)), bool)
        for k, z in enumerate(zs):
            for m in al.values():
                b = m.bounding_box()
                if b[2] < z + 1e-4 < b[5]:
                    s = K.D.man_slice(m, float(z) + 1e-4)
                    if not s.is_empty:
                        sol[k] |= shapely.contains_xy(s, X, Y)
        blk = np.zeros_like(sol)
        for a, b, c in off:
            sa = tuple(slice(max(v, 0), None if v >= 0 else v) for v in (a, b, c))
            sb = tuple(slice(max(-v, 0), None if v <= 0 else -v) for v in (a, b, c))
            blk[sa] |= sol[sb]
        fr = ~blk
        cur = flood(fr, (len(zs) - 1, 0, 0))
        rr = np.hypot(X - XC, Y - YC)
        zone = np.zeros_like(cur)
        zone[(zs > 0.5) & (zs < Z_W0)] = (rr < CUP_I) | ((X > XC + X_IN) & (X < XC) & (np.abs(Y - YC) < BAY))
        inside += int((cur & zone).sum())
    return inside


# 손가락 끼임: 공통 셈법(scratch/pinch 의 참조 함수를 그대로 옮김. 뺀 자리를 적는 room 과 audit, 들어가는 지름 fing 만 더함 — n164 와 같음). 지름 16 손가락을 12 까지 누르는 동안의 정역학
SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1


def _rim_pts(g, h):
    """둘레 점, 바깥쪽 방향, 고리 번호. 간격 h 는 12 mm 손가락 가운데가 지나는 길로 잼(볼록한 모서리에서는 점은 그대로, 방향만 돎)"""
    P, N, R = [], [], []
    for r in [r for q in getattr(g, "geoms", [g]) if not q.is_empty for q in [orient(q)] for r in (q.exterior, *q.interiors)]:
        c = shapely.get_coordinates(r)
        c = c[:-1][np.linalg.norm(np.diff(c, axis=0), axis=1) > 1e-6]
        t = np.roll(c, -1, axis=0) - c
        ln, an = np.linalg.norm(t, axis=1), np.arctan2(t[:, 1], t[:, 0])
        turn = np.maximum((np.roll(an, -1) - an + math.pi) % (2 * math.pi) - math.pi, 0.0)      # 변 i 끝 꼭짓점에서 도는 각
        e = np.concatenate([[0.0], np.cumsum(np.stack([ln, SQUEEZE / 2 * turn], 1).ravel())])
        s = (np.arange(max(8, int(e[-1] / h))) + 0.5) * e[-1] / max(8, int(e[-1] / h))
        k = np.searchsorted(e, s, side="right") - 1
        i, on, u = k // 2, k % 2 == 0, s - e[k]
        a = an[i] + np.where(on, 0.0, u / (SQUEEZE / 2))
        P.append(np.where(on[:, None], c[i] + t[i] / ln[i][:, None] * u[:, None], np.roll(c, -1, axis=0)[i]))
        N.append(np.stack([np.sin(a), -np.cos(a)], 1))
        R.append(np.full(len(s), len(R)))
    return np.concatenate(P), np.concatenate(N), np.concatenate(R)


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 다른 몸 때문에 뺀 자리를 담을 목록(값은 안 바뀜).  fing: 들어가는 손가락 지름
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    G, E, mv = {}, {}, {}
    for nm, (gr, g, _) in bodies.items():
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), _rim_pts(g, fine)
        far = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 8.0
        mv[nm] = np.abs((np.roll(A[gr], -1) - A[gr] + math.pi) % (2 * math.pi) - math.pi) * far + np.linalg.norm(np.roll(C[gr], -1, axis=0) - C[gr], axis=1)
    dist = lambda q, g: shapely.distance(shapely.points(q), g)   # noqa: E731

    def at(nm, k, j, d):
        """k 자세에서 둘레 점 j 의 바깥쪽 d 만큼 떨어진 자리"""
        a, c = A[bodies[nm][0]][k], C[bodies[nm][0]][k]
        q = E[nm][0][j] + np.asarray(d, float)[..., None] * E[nm][1][j]
        co, si = np.cos(a), np.sin(a)
        return np.stack([co * q[..., 0] - si * q[..., 1] + c[..., 0], si * q[..., 0] + co * q[..., 1] + c[..., 1]], -1)

    def carry(nm, k, k2, q):
        """몸 nm 에 붙은 점 q 가 k → k2 에서 가는 자리"""
        g = bodies[nm][0]
        co, si, r = np.cos(A[g][k2] - A[g][k]), np.sin(A[g][k2] - A[g][k]), q - C[g][k]
        return np.stack([co * r[:, 0] - si * r[:, 1], si * r[:, 0] + co * r[:, 1]], 1) + C[g][k2]

    def closing(a, b, k, k2, j, d):
        """지름 d 로 눌린 채 가 에 붙어 있는 손가락에 k → k2 에서 나 의 면이 (다가온 거리, 스친 거리), 두 면이 벌어진 각의 cos"""
        c = at(a, k, j, d / 2)
        q = shapely.get_coordinates(shapely.shortest_line(shapely.points(c), G[b][k]))[1::2]
        u = (q - c) / np.maximum(np.linalg.norm(q - c, axis=1), 1e-9)[:, None]
        rel = carry(b, k, k2, q) - carry(a, k, k2, q)
        cs = np.clip(((c - at(a, k, j, 0 * d)) * u).sum(1) / (d / 2), -1.0, 1.0)
        return d / 2 - dist(at(a, k2, j, d / 2), G[b][k2]), np.linalg.norm(rel - (rel * u).sum(1)[:, None] * u, axis=1), cs
    fric = lambda cs: np.maximum(mu, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731  tan(벌어진 각 / 2)
    half, S, stride, out = squeeze / 2, 6, max(1, round(step / fine)), {}

    def slack(a, b, J, near, cum):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히)"""
        f, kc = np.full((n, len(J)), 50.0), np.arange(0, n, S)
        co = [dist(at(a, k, J, np.full(len(J), half)), G[b][k]) - half for k in kc]
        for i, k in enumerate(kc):
            e = min(k + S, n)
            f[k:e] = co[i]
            c1 = co[(i + 1) % len(kc)] if e < n or cyclic else np.zeros(len(J))
            jj = np.nonzero(np.minimum(np.abs(co[i]), np.abs(c1)) < cum[e] - cum[k] + 1e-6)[0]
            for q in range(k, e) if len(jj) else ():
                f[q, jj] = dist(at(a, q, J[jj], np.full(len(jj), half)), G[b][q]) - half
        return f

    def look(a, b, J, f, rec):
        tip = min(bodies[a][2], bodies[b][2])
        obs = [a] + [o for o in bodies if cover and bodies[o][2] >= tip and o not in (a, b)]
        ds, cand = travel(bodies[a][0], bodies[b][0]), []
        for dr in dirs:
            nx = np.roll(f, -dr, axis=0)
            k, j = np.nonzero((f > 0) & (nx <= 0))
            if not cyclic:
                q = (k + dr >= 0) & (k + dr < n)
                k, j = k[q], j[q]
            if len(k):
                _, vt, cs = closing(a, b, k, (k + dr) % n, J[j], np.full(len(k), squeeze))
                w, vn = HAND * ds[k if dr == 1 else k - 1], np.maximum(f[k, j] - nx[k, j], 1e-9)
                cand += [c for c in zip((w / (vn + fric(cs) * vt)).tolist(), k.tolist(), j.tolist(), [dr] * len(k), (w / vn).tolist(), (w / np.hypot(vn, vt)).tolist(), np.degrees(np.arccos(cs)).tolist()) if c[-1] <= open_max]

        def room(k, j, dr):
            """(뺀 자리를 적을 때만) 닫히기 앞서 다른 몸을 무시하면 지름 16 이 두 몸 사이에 들어가는 자세들, 그 점, 바깥쪽 방향"""
            q = k - dr * np.arange(n)
            q = q % n if cyclic else q[(q >= 0) & (q < n)]
            z = np.nonzero(f[q, j] <= 0)[0]
            q = q[:z[0]] if len(z) else q
            jj = np.full(len(q), J[j])
            q = q[dist(at(a, q, jj, np.full(len(q), fing / 2)), G[b][q]) >= fing / 2]
            return [(int(i), at(a, np.array(i), J[j], 0.0), at(a, np.array(i), J[j], 1.0)) for i in (*q, k)]
        hits = []
        for v, k, j, dr, rate, arm, ang in sorted(cand, reverse=True):
            if v <= rec["F"]:
                break                                             # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
            c = at(a, np.array(k), J[j], half)
            cov = [o for o in obs if first and o != a and frozenset((a, o)) not in skip and G[o][k].distance(shapely.points(c)) < half - 0.3]
            if cov:                                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                if audit is not None:
                    audit.append((v, a, b, cov, k, dr, room(k, j, dr)))
                continue
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), fing / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                got[got] = dist(p16[got], G[o][back[got]]) >= fing / 2 - (0.0 if o == b else 0.3)
            if not got.any():
                if audit is not None:
                    audit.append((v, a, b, [], k, dr, room(k, j, dr)))
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), fing)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
                lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
            x, nxt = (fing - hi) / (fing - squeeze), (back + dr) % n
            vn, vt, cs = closing(a, b, back, nxt, jj, lo)
            w = HAND * ds[back if dr == 1 else (back - 1) % n]
            q = (vn > 1e-6) & (x > 1e-3) & (back != k)
            F = min(v, float((w[q] / (x[q] ** stiff * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
            rec["rate"], rec["armmax"] = max(rec["rate"], rate), max(rec["armmax"], arm)
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
            continue
        near = shapely.distance(G[a], G[b])
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(mv[a] + mv[b])]), len(E[a][0]), E[a][2]
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J, near, cum)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2, near, cum), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


@lru_cache(None)
def pinch_part(only, grow=0.0, fing=FING_D, squeeze=SQUEEZE, n=720):
    """only = "휠" 이면 휠이 도는 것만, 아니면 나머지. grow = 출력이 부풀거나 줄어 윤곽이 달라진 양. 돌려줌: (셈, 뺀 자리 목록). (1) 휠이 한 바퀴(세 자리) (2) 포크를 들어 옮기고 내리는 길, 앞모습 (3) 원판이 한 바퀴, 옆모습. {(무엇, 가, 나): 셈}"""
    out, hid = {}, []

    def pr(nm, bod, *a, **k):
        if (nm[0] == "휠") != (only == "휠"):
            return
        aud = []
        q = pinch_ref({w: (g, o.buffer(grow) if grow else o, z) for w, (g, o, z) in bod.items()}, *a, audit=aud, fing=fing, squeeze=squeeze, **k)
        out.update({(nm, *w): {b: c for b, c in v.items() if b != "path"} for w, v in q.items()})
        hid.extend((v[0], nm, v[1], v[2], v[3], len(v[6]) - 1) for v in aud)      # 마지막은 다른 몸을 무시해도 지름 fing 손가락이 두 몸 사이에 들어가는 자세의 수
    fp = fork_plan().union(circ(FH_R, FH_P))
    blk = cup_plan()
    dial, jr = box(-DIAL_T / 2, -DIAL_R, DIAL_T / 2, DIAL_R), box(-1, -JL, OFF + X_SH, JL)
    zero = (0.0, (0.0, 0.0))
    fix = {"울타리와 축받이": ("fix", blk, CUP_Z), "바닥판": ("fix", box(-120, -20, 120, K.BASE_TOP), 63.0), **{f"포크 꼬치 {k + 1}": ("fix", circ(5.0 if h in H_RG else ROD_R, K.hole(h)), SK_BACK + SK_ST) for k, h in enumerate(H_ST)}}
    wh = {"휠": ("w", circ(RW, n=180), Z_W1), "손잡이 꼬치": ("w", circ(ROD_R, HAN_P, 32), Z_TIPH)}
    po = {"기둥 꼬치": ("fix", box(XC - SK_PO / 2, YC - ROD_R, XC + SK_PO / 2, YC + ROD_R).union(circ(PO_R, (XC, YC))), QZ + ROD_R)}
    for i in range(3):
        fk = {"포크": ("fix", affinity.translate(fp, XD[i], YC), FH_TOP), "포크 손잡이 꼬치": ("fix", circ(ROD_R, (XD[i] + FH_P[0], YC + FH_P[1]), 32), FH_Z + SK_FH), "원판": ("fix", affinity.translate(dial.union(jr), XD[i], YC), ZA + DIAL_R)}
        pr(f"휠 돌리기({ROWS_[i]})", {**wh, **fix, **po, **fk}, lambda g, k: (TAU * k / n, (XC, YC)) if g == "w" else zero, n, lambda a, b: np.full(n, RW * TAU / n))
    # 포크: 들기 → 옆으로 → 내리기
    way = [(XD[0], u) for u in np.arange(0, LIFT, 0.1)] + [(x, LIFT) for x in np.arange(XD[0], XD[2], 0.1)] + [(XD[2], u) for u in np.arange(LIFT, -0.01, -0.1)]
    way = np.array(way)
    ds = np.linalg.norm(np.diff(way, axis=0, append=way[-1:]), axis=1)
    bod = {"포크": ("f", fp, FH_TOP), "포크 손잡이 꼬치": ("f", circ(ROD_R, FH_P, 32), FH_Z + SK_FH), "원판": ("s", dial.union(jr), ZA + DIAL_R), **fix, "휠": ("fix", circ(RW, (XC, YC), 180), Z_W1)}
    pr("포크 옮기기", bod, lambda g, k: (0.0, (way[k][0], YC + way[k][1])) if g == "f" else (0.0, (way[k][0], YC)) if g == "s" else zero, len(way), lambda a, b: ds, cyclic=False)
    # 원판 옆모습(가로로 자른 단면)
    sect = lambda m, x: K.D.man_slice(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]), -x)   # noqa: E731
    for i in range(3):
        bod = {"원판": ("t", sect(shaft_local(), -OFF + 0.1), 99.0)}
        for k in ("받침", "뒤판", "바닥판"):
            for j, q in enumerate(K.D.polys(sect(statics()[k], XD[i] + 0.1))):
                bod[f"{k} {j + 1}"] = ("fix", q, 99.0)
        for j, q in enumerate(K.D.polys(sect(put_fork(fork_local(), XD[i]), XD[i] + 0.1))):
            bod[f"포크 {j + 1}"] = ("fix", q, 99.0)
        pr(f"원판 돌기({ROWS_[i]})", bod, lambda g, k: (-TAU * k / n, (ZA, YC)) if g == "t" else zero, n, lambda a, b: np.full(n, DIAL_R * TAU / n))
    return out, hid


def pinch_both(*a, **k):
    x, y = pinch_part("휠", *a, **k), pinch_part("나머지", *a, **k)
    return {**x[0], **y[0]}, x[1] + y[1]


def pinch_a():
    return pinch_part("휠")


def pinch_b():
    return pinch_part("나머지")


def pinch():
    x, y = pinch_a(), pinch_b()
    return {**x[0], **y[0]}, x[1] + y[1]


def pinch_fat():
    return pinch_both(0.3, n=360)


def pinch_slim():
    return pinch_both(-0.3, n=360)


def pinch_thin():
    return pinch_both(0.0, 10.0, 7.5, n=360)


# ═════════════════ 얼마나 보이나 ═════════════════
def seen_part(target, blockers, az, el, h=0.4):
    """Fraction (0..1) of the target's silhouette visible in an orthographic view.

    Z-buffers meshes with square pixels of size h (mm) over the target's projected
    bounding rectangle (axes r, u; depth = p.f, larger nearer). A pixel covered by
    the target counts as seen when target depth >= blocker depth - 1e-3 there.
    Back faces (normal.f <= 0) and triangles with projected area < 1e-9 are skipped.
    """
    if h <= 0:
        raise ValueError(f"Pixel size h must be positive, got {h}")
    azr, elr = np.radians(az), np.radians(el)
    f = np.array([np.sin(azr) * np.cos(elr), np.sin(elr), np.cos(azr) * np.cos(elr)])
    r = np.array([np.cos(azr), 0.0, -np.sin(azr)])
    u = np.cross(f, r)
    M = np.stack([r, u, f])  # rows select p.r, p.u, p.f via V @ M.T

    def raster(V, F, xmin, ymin, nx, ny):
        """Depth image (ny x nx); pixel (i, j) centre at (xmin+(j+.5)h, ymin+(i+.5)h)."""
        T = (V @ M.T)[F]  # (m, 3, 3): per-triangle (p.r, p.u, p.f)
        x, y, z = T[:, :, 0], T[:, :, 1], T[:, :, 2]
        a2 = (x[:, 1] - x[:, 0]) * (y[:, 2] - y[:, 0]) - (x[:, 2] - x[:, 0]) * (y[:, 1] - y[:, 0])
        # n.f > 0 keeps front faces only; since r x u = f, this also forces a2 > 0
        keep = (np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]) @ f > 0) & (np.abs(a2) >= 1e-9)
        depth = np.full((ny, nx), -1e9)
        for t, a in zip(T[keep], a2[keep]):
            tx, ty, tz = t[:, 0], t[:, 1], t[:, 2]
            lo = np.floor((t[:, :2].min(axis=0) - [xmin, ymin]) / h - 0.5).astype(int)
            hi = np.ceil((t[:, :2].max(axis=0) - [xmin, ymin]) / h - 0.5).astype(int)
            j0, i0 = np.maximum(lo, 0)
            j1, i1 = np.minimum(hi, [nx - 1, ny - 1])
            if j0 > j1 or i0 > i1:
                continue  # triangle lies entirely outside the grid rectangle
            xc, yc = np.meshgrid(xmin + (np.arange(j0, j1 + 1) + 0.5) * h,
                                 ymin + (np.arange(i0, i1 + 1) + 0.5) * h)
            w1 = ((xc - tx[0]) * (ty[2] - ty[0]) - (tx[2] - tx[0]) * (yc - ty[0])) / a
            w2 = ((tx[1] - tx[0]) * (yc - ty[0]) - (xc - tx[0]) * (ty[1] - ty[0])) / a
            w3 = 1.0 - w1 - w2
            m = (w1 >= 0) & (w2 >= 0) & (w3 >= 0)
            if m.any():
                gy, gx = np.nonzero(m)
                zz = w3 * tz[0] + w1 * tz[1] + w2 * tz[2]
                depth[gy + i0, gx + j0] = np.maximum(depth[gy + i0, gx + j0], zz[m])
        return depth

    V, F = target
    px, py = V @ r, V @ u
    xmin, ymin = px.min(), py.min()
    nx = max(1, int(np.ceil((px.max() - xmin) / h)))
    ny = max(1, int(np.ceil((py.max() - ymin) / h)))
    tgt = raster(V, F, xmin, ymin, nx, ny)
    blk = np.full((ny, nx), -1e9)
    for Vb, Fb in blockers:
        np.maximum(blk, raster(Vb, Fb, xmin, ymin, nx, ny), out=blk)
    covered = tgt > -1e8
    if not covered.any():
        return 0.0
    return float((covered & (tgt >= blk - 1e-3)).sum() / covered.sum())


def tri(m):
    t = K.to_mesh(m)
    return np.asarray(t.vertices), np.asarray(t.faces)


@lru_cache(None)
def seen():
    """피니언이 다른 부품에 안 가리고 보이는 몫: 세 자리마다 (앞에서 곧게 볼 때 평균·가장 적을 때, 왼쪽 위 앞에서 내려다볼 때 평균). 앞에서는 휠을 5도씩 한 바퀴 돌리며 평면으로, 비스듬히는 입체를 그려서 잼"""
    out, wp = [], affinity.translate(wheel_plan(), XC, YC)
    fix = [tri(base_asm()), tri(statics()["기둥 꼬치"])]
    for i in range(3):
        p = K.D.man_project(put_shaft(pinion_local(), 0.0, XC - PIN_R[i])).buffer(0)
        v = []
        for a in range(0, 360, 5):
            w = affinity.rotate(wp, a, origin=(XC, YC))
            v.append(p.difference(unary_union([w, circ(PO_R, (XC, YC)), circ(ROD_R, put_xy(HAN_P, a)), statics_pin()])).area / p.area)
        ob = [seen_part(tri(put_shaft(pinion_local(), a * RATIO[i], XC - PIN_R[i])), fix + [tri(put_wheel(wheel_local(), a)), tri(put_shaft(shaft_local(), a * RATIO[i], XC - PIN_R[i])), tri(put_fork(fork_local(), XD[i]))], -40.0, 35.0) for a in (0.0, 20.0, 40.0)]
        out.append((float(np.mean(v)), min(v), float(np.mean(ob))))
    return out


def put_xy(p, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return XC + c * p[0] - s * p[1], YC + s * p[0] + c * p[1]


def statics_pin():
    return box(XC - SK_PO / 2, YC - ROD_R, XC + SK_PO / 2, YC + ROD_R)


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    st, mv = statics(), movers(0.0, 0)
    hs = lambda m, o: max([hit(m, x) for x in o] or [0.0])   # noqa: E731
    out, cur = [], [st["뒤판"], st["바닥판"]]

    def go(nm, ms, ax, ds):
        out.append((nm, max(hs(m.translate(tuple(float(d) * v for v in ax)), cur) for d in ds for m in ms)))
        cur.extend(ms)
    go("받침", [st["받침"]], (0, 0, 1), range(0, 31, 3))
    for i in range(len(H_AN)):
        go(f"받침 꼬치 {i + 1}", [st[f"받침 꼬치 {i + 1}"]], (0, 0, 1), range(0, 41, 4))
    go("피니언(앞에서)", [mv["피니언"]], (0, 0, 1), range(0, 61, 3))
    go("축(왼쪽에서)", [mv["축"]], (-1, 0, 0), np.arange(0, 95, 2.0))
    go("피니언 꼬치(앞에서)", [mv["피니언 꼬치"]], (0, 0, 1), range(0, 61, 3))
    go("포크 손잡이 꼬치와 포크(앞에서)", [mv["포크"], mv["포크 손잡이 꼬치"]], (0, 0, 1), range(0, 41, 2))
    for i in range(3):
        go(f"포크 꼬치 {i + 1}", [st[f"포크 꼬치 {i + 1}"]], (0, 0, 1), range(0, 41, 4))
    for i in range(len(H_RG)):
        go(f"고리 {i + 1}", [st[f"고리 {i + 1}"]], (0, 0, 1), range(0, 21, 2))
    go("휠(앞에서 곧게, 손잡이 꼬치와 함께)", [mv["휠"], mv["손잡이 꼬치"]], (0, 0, 1), np.arange(0, 60, 1.0))
    go("기둥 꼬치(오른쪽에서)", [st["기둥 꼬치"]], (1, 0, 0), range(0, 91, 5))
    return out


@lru_cache(None)
def hex_way():
    """축을 60도씩 돌려 피니언에 끼울 때 겹치는 부피와, 꼬치 구멍이 서로 통하는지(꼬치와 축이 겹치는 부피)"""
    return [(hit(shaft_local().rotate((60.0 * k, 0, 0)), pinion_local()), hit(ppin_local(), shaft_local().rotate((60.0 * k, 0, 0)))) for k in range(6)]


# ═════════════════ 목록 ═════════════════
base_make = lru_cache(None)(base_print)
wheel_make = lru_cache(None)(wheel_print)
pinion_make = lru_cache(None)(pinion_print)
shaft_make = lru_cache(None)(shaft_print)
fork_make = lru_cache(None)(fork_print)
PARTS = [
    dict(file="208-base.stl", label="받침(판, 휠 기둥, 울타리, 왼쪽 축받이 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 옆 구멍과 창은 위가 뾰족해서 서포트(허공을 받쳐 주는 가는 기둥) 없이 뽑혀요"),
    dict(file="208-wheel.stl", label="핀 휠(핀 54개 한 몸)", count=1, make=wheel_make, pose="바퀴살이 있는 평평한 앞면을 바닥에 놓고, 핀이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="208-pinion.stl", label="홈 피니언(홈 10개)", count=1, make=pinion_make, pose="동그란 옆면을 바닥에 놓고 눕혀 뽑아요. 서포트 필요 없음"),
    dict(file="208-shaft.stl", label="축(둥근 원판 한 몸)", count=1, make=shaft_make, pose="둥근 원판을 바닥에 놓고 축이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="208-fork.stl", label="포크", count=1, make=fork_make, pose="넓고 평평한 뒷면을 바닥에 놓고 두 혀가 위로 서게 뽑아요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_PO, count=1, use="기둥 꼬치(휠 기둥 끝의 옆 구멍에 가로질러 꽂아 휠을 막음)", at=[]),
    dict(len=SK_ST, count=len(H_ST), use="포크 꼬치(포크의 구멍과 받침을 지나 뒤판에)", at=list(H_ST)),
    dict(len=SK_HAN, count=1, use="휠 손잡이(휠의 구멍에 꽂음)", at=[]),
    dict(len=SK_FH, count=1, use="포크 손잡이(포크의 둥근 통에 꽂음)", at=[]),
    dict(len=SK_PP, count=1, use="피니언 꼬치(피니언과 축을 함께 꿰어 고정)", at=[]),
    dict(len=SK_AN, count=len(H_AN), use="받침 꼬치(받침 판을 지나 뒤판에)", at=list(H_AN)),
]
RINGS = {2: 3, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{k} mm {v}개" for k, v in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
REV_TXT = "0.25"                                  # 거꾸로 돌릴 때 걸리기 시작하는 마찰 계수(글). 셈과 맞는지 검사
SEEN_TXT = "넷"                                   # 앞에서 피니언이 보이는 몫(글). 잰 값과 맞는지 검사
LASH_TXT = 5                                      # 원판이 헛도는 각(글). 입체로 잰 최댓값을 올림한 것과 맞는지 검사

GUIDE = dict(
    principle="핀 휠은 앞뒤로 짧은 핀이 줄지어 박힌 바퀴예요. 핀은 크고 작은 원 세 개를 따라 24개, 18개, 12개가 같은 간격으로 서 있어요. 피니언(작은 톱니바퀴)에는 홈이 10개 있어서 핀이 하나 지날 때마다 한 홈씩 돌아요. "
              "그래서 휠을 똑같은 빠르기로 돌려도, 피니언을 옆으로 옮겨 어느 원에 물리느냐에 따라 피니언의 빠르기가 세 가지로 바뀌어요. 휠이 한 바퀴 돌 때 피니언은 바깥 원에서 2.4바퀴, 가운데 원에서 1.8바퀴, 안쪽 원에서 1.2바퀴 돌아요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞면에 대요. 굵은 기둥이 앞을 보고, 네모난 판이 왼쪽 위로 가요. {SK_AN} mm 꼬치 {len(H_AN)}개를 앞에서 {'·'.join(H_AN)} 구멍에 꽂아 뒤판 뒤로 2 mm 나오게 밀어요.",
        "피니언을 기둥 왼쪽의 네모난 방에 앞에서 넣어요. 가운데 육각 구멍이 왼쪽과 오른쪽을 보게 하고, 비스듬히 깎인 끝이 왼쪽으로 가게 해요. 홈 바닥에 뚫린 작은 구멍 하나가 앞을 보게 해요.",
        "축의 가는 끝을 받침 왼쪽의 둥근 구멍에 넣어요. 피니언의 육각 구멍을 꿰고 기둥 속까지 밀어요. 원판에 있는 작은 홈이 앞을 보게 돌려 넣어요.",
        f"피니언과 축의 작은 구멍을 앞에서 한 줄로 맞춰요. {SK_PP} mm 꼬치를 넣고, 끝이 피니언의 홈 바닥보다 나오지 않게 밀어요. 이제 원판을 돌리면 피니언도 함께 돌아요.",
        f"포크(축을 옆으로 옮기는 부품)의 둥근 통에 {SK_FH} mm 꼬치를 끝까지 꽂아요. 이것이 포크 손잡이예요. 포크의 두 혀 사이에 원판이 끼이게 포크를 앞에서 받침 판에 대요.",
        f"{SK_ST} mm 꼬치 3개를 포크의 빗 모양 구멍 세 개를 지나 {'·'.join(H_ST)} 구멍에 꽂아, 뒤판 뒤로 2 mm 나오게 밀어요. 꼬치는 빗 모양 구멍의 맨 오른쪽 칸에 와야 해요. 세 꼬치에 모두 2 mm 고리를 끼워요. 고리와 포크 사이는 종이 세 장 두께만큼 띄워요.",
        f"휠의 구멍에 {SK_HAN} mm 꼬치를 끝까지 꽂아 손잡이를 만들어요. 핀이 뒤로 가게 휠을 기둥에 끼워요. 핀이 걸리면 원판을 조금 돌려요. 기둥 끝의 옆 구멍에 {SK_PO} mm 꼬치를 가로질러 꽂아 양쪽으로 똑같이 나오게 해요.",
        "휠 손잡이를 돌리며 왼쪽 원판이 몇 바퀴 도는지 세어 봐요. 원판은 손잡이가 아니니 손으로 돌리지 않아요. 빠르기를 바꿀 때는 휠 둘레의 세모 홈 하나를 받침 왼쪽의 세모 화살표 끝에 맞춰 멈춰요. 포크를 살짝 들고 옆으로 한 칸 옮긴 뒤 내려놓아요. 안 밀리면 원판이나 휠을 아주 조금 움직이며 밀어요.",
    ],
    ask=[
        "휠을 한 바퀴 돌릴 때 원판이 도는 바퀴 수를 세 자리에서 세어 봐요. 핀의 수 24, 18, 12와 어떤 관계가 있나요?",
        "세모 홈이 화살표에서 벗어나 있을 때는 왜 피니언이 옆으로 안 밀릴까요? 울타리 창으로 핀이 선 줄을 살펴봐요.",
    ],
    simplify=[
        f"핀의 수 24·18·12, 피니언의 홈 10개, 핀 원과 피니언의 굵기 비, 빠르기의 비 2.4·1.8·1.2는 3D 모델과 같아요. 크기는 모델 자리의 {SC / 50:.2f}배예요. 동력도 모델처럼 휠이에요.",
        "모델에서는 피니언이 휠 앞에 있어요. 여기서는 앞뒤를 뒤집어 피니언과 핀을 휠 뒤에 두었어요. 그래야 휠 앞에 손잡이를 달아도 축에 부딪히지 않아요.",
        f"핀이 부러지지 않게 핀 지름을 모델 크기대로인 {2 * M_PIN * SC:.1f} mm 에서 {2 * RHO:.1f} mm 로 굵게 했어요. 피니언 폭도 {0.2 * SC:.1f} mm 에서 {W_P:.1f} mm 로 넓히고, 홈의 모양을 굵은 핀에 맞추어 다시 깎았어요.",
        f"모델에서는 피니언만 축을 따라 미끄러져요. 여기서는 피니언을 축에 고정하고 축을 통째로 한 칸에 {PIN_R[0] - PIN_R[1]:.1f} mm 씩 옮겨요. 피니언이 놓이는 세 자리는 모델과 같아요.",
        "모델의 축은 휠 오른쪽 끝까지 가요. 여기서는 휠 가운데 기둥에서 끝나요. 모델의 오른쪽 끝에 있는 빠르기 표시는 왼쪽 원판의 작은 홈이 대신해요.",
        "모델의 포크는 위쪽 막대를 따라 저절로 움직여요. 여기서는 손으로 들어서 옮기고, 빗 모양 구멍에 내려앉아 제자리를 지켜요. 옮길 때는 휠을 멈춰야 해요.",
        "휠에 손잡이와 바퀴살 6개, 자리를 맞추는 세모 홈 6개를 더하고, 손가락이 핀에 끼지 않게 둘레에 창이 난 울타리를 둘렀어요. 책 그림에는 없는 것들이에요. 물린 원을 보여 주는 색 띠와 노란 표시는 뺐어요.",
        f"피니언이 휠 뒤에 있어서 다 보이지는 않아요. 휠에 창을 크게 내어, 앞에서 보면 피니언이 열에 {SEEN_TXT}쯤 창 사이로 보여요. 바깥 원에 물렸을 때는 왼쪽 위에서 휠과 울타리 사이로 들여다보면 핀이 홈에 들어가는 모습도 보여요.",
        f"3D 모델과 그 설계표는 치수 세 개가 달라요. 이 출력물 크기로 바꾸면 피니언의 바깥 반지름은 모델 {0.40 * SC:.1f} mm 와 설계표 {0.435 * SC:.1f} mm, 두께는 모델 {0.20 * SC:.1f} mm 와 설계표 {0.12 * SC:.1f} mm, 휠의 노란 표시 길이는 모델 {0.20 * SC:.1f} mm 와 설계표 {0.30 * SC:.1f} mm 예요. 여기서는 나중에 고친 모델 쪽을 따랐어요.",
        f"출력한 핀과 홈에 틈을 두어서, 도는 쪽을 바꿀 때 원판이 {LASH_TXT}도까지 헛돌아요. 한쪽으로 돌릴 때도 원판이 아주 조금 빨라졌다 느려졌다 해요.",
        f"책에는 거꾸로 피니언을 돌려 휠을 돌려도 된다고 나와요. 이 출력물은 핀이 굵어서 그렇게는 잘 안 돼요. 마찰 계수(미끄러지기 힘든 정도를 나타내는 수)가 {REV_TXT}를 넘으면 걸리는데, 출력한 플라스틱끼리는 0.2에서 0.5쯤이에요. 원판을 손으로 돌리다 걸려도 부러지지는 않지만, 휠 손잡이로만 돌려요.",
    ],
    note="층 높이는 0.2 mm 보다 두껍지 않게, 벽은 네 줄 이상으로 뽑아요. 핀이 가느니 휠은 천천히 뽑아요. 뻑뻑하면 축과 기둥에 연필심 가루를 묻혀요. 원판이 멈추면 억지로 돌리지 말고 핀 사이에 부스러기가 끼었는지 봐요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def nominal_overlaps():
    worst, who, st = 0.0, "", statics()
    for i in range(3):
        for a in (*range(0, 360, 24), 3.1, 7.5, 11.0):
            mv = movers(float(a), i)
            ks = list(mv)
            for j, k in enumerate(ks):
                for q, m in [(q, mv[q]) for q in ks[j + 1:]] + list(st.items()):
                    v = hit(mv[k], m)
                    if v > worst:
                        worst, who = v, f"{k}와 {q}, {ROWS_[i]}, 휠 {a}도"
    for (k, a), (q, b) in itertools.combinations(st.items(), 2):
        v = hit(a, b)
        if v > worst:
            worst, who = v, f"{k}와 {q}"
    return worst, who


@lru_cache(None)
def shapes():
    """실제 입체에서 센 (핀 원마다 핀 수, 홈 수)"""
    s = K.D.man_slice(wheel_local(), Z_TIP + 1.0)
    pins = [sum(abs(math.hypot(q.centroid.x, q.centroid.y) - r) < 0.05 and q.area > 0.99 * math.pi * RHO ** 2 for q in K.D.polys(s)) for r in PIN_R]
    g = K.D.man_slice(tf(pinion_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]), 1.5)
    c = Point(0, 0).buffer(RO - 0.4, 180).exterior.intersection(g)
    n = len(shapely.line_merge(c).geoms)
    return pins, n


@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m, z, w, ta = p["make"](), 0.25, 99.0, 0.0
        top = m.bounding_box()[5]
        while z < top:
            s = K.D.man_slice(m, z)
            if not s.is_empty:
                w = min(w, K.min_wall(s) or 99.0)
                ta = max(ta, K.D.thin_area(s.simplify(0.01), K.MIN_WALL))
            z += 0.5
        out[p["label"].split("(")[0]] = (w, ta)
    return out


@lru_cache(None)
def lock_fwd():
    """휠이 피니언을 밀 때(쓰는 쪽)와 거꾸로 피니언이 휠을 밀 때 잠기기 시작하는 마찰 계수"""
    out = {}
    for rev in (False, True):
        best = (9.0, "")
        for i in range(3):
            for k in range(N_K):
                for tc in touch(i, k)[1]:
                    lo, hi = 0.05, 3.0
                    for _ in range(22):
                        m = (lo + hi) / 2
                        lo, hi = (m, hi) if gain(m, i, tc, rev) > 0 else (lo, m)
                    best = min(best, (lo, f"{ROWS_[i]}, 핀 {tc[0] / DEG:.0f}도"))
        out[rev] = best
    return out


# 오래 걸리는 셈을 따로 도는 파이썬에 나눠 맡김(셈 자체는 같음). 꼬치 굵기는 환경 변수로 그대로 넘어감
JOBS = (("motion_out",), ("motion_mid",), ("motion_in", "shapes", "hex_way"), ("play_worst", "keep_report"), ("assembly_path", "gate_way", "walls"), ("shift_way",), ("lock_fwd", "lock_hand", "stress_rows", "shift_lock", "fork_stay"), ("anchor_pull", "nominal_overlaps"), ("pinch_a",), ("pinch_b",), ("pinch_fat",), ("pinch_slim",), ("pinch_thin",), ("finger_scan", "seen"), ("reach_inside",))


def run_jobs():
    """나눠 맡긴 셈의 결과를 같은 이름의 함수가 바로 돌려주게 함"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1"}
    procs = [subprocess.Popen([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env) for j in JOBS]
    raw = [q.communicate()[0] for q in procs]
    for j, q, b in zip(JOBS, procs, raw):
        if q.returncode:
            raise RuntimeError(f"셈이 멈춤: {j}")
        for k, v in pickle.loads(b).items():
            globals()[k] = lambda v=v: v


def check():
    run_jobs()
    rows = []
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t))   # noqa: E731
    st = statics()
    bs = [m.bounding_box() for i in range(3) for a in range(0, 360, 30) for m in movers(a, i).values()] + [st["받침"].bounding_box()] + [m.bounding_box() for m in fork_set(XD[0], LIFT).values()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    add("자리: 꼬치가 뒤판 구멍에, 모든 부품이 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_AN + H_ST) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP and hi_y <= K.BOARD_Y[1],
        f"받침 꼬치 {'·'.join(H_AN)}, 포크 꼬치 {'·'.join(H_ST)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm")
    pn, sl = shapes()
    mo = motion()
    ok = mo is not None and pn == list(PIN_N) and sl == NS and all(abs(v - 360 * q) < 0.1 for m, q in zip(mo, (2.4, 1.8, 1.2)) for v in m[6:])
    add("원본과 같은 움직임(입체로 잼): 핀 24·18·12, 홈 10, 휠 한 바퀴에 피니언 2.4·1.8·1.2바퀴, 핀이 끊기지 않고 이어 물림", ok,
        f"입체에서 센 핀 {pn}, 홈 {sl}. " + ("" if mo is None else "휠을 3도씩 한 바퀴 돌리며 양쪽으로 핀에 닿을 때까지 잰 값: " + "; ".join(f"{ROWS_[i]} 피니언이 돈 각 {m[6]:.2f}·{m[7]:.2f}도(핀이 미는 쪽 끝·반대쪽 끝에서 따로 잼, {360 * RATIO[i]:.0f}도여야 함), 고른 돌기에서 앞뒤로 {(m[1] - m[0]) / 2:.2f}도 안" for i, m in enumerate(mo))))
    v, w = nominal_overlaps()
    add("실제 입체끼리 겹침 0(세 자리, 한 바퀴, 모든 쌍)", v <= TOL_V, f"최대 {v:.4f} 세제곱 mm {w if v > 1e-6 else ''}")
    pv, pw, far, th, ts = play_worst()
    add("놀음: 틈만큼 밀리고 기울어도 안 겹치고, 가장 멀어져도 핀이 물림", pv <= TOL_V and far, f"휠이 기우는 각 {th:.2f}도, 축이 기우는 각 {ts:.2f}도(여덟 방향, 세 자리). 겹침 최대 {pv:.4f} {pw if pv > 1e-6 else ''}")
    la = max(m[5] for m in mo) if mo else 99.0
    add("헛도는 양을 입체로 재어 학생 글에 적음", la <= LASH_TXT < la + 1 and any(f"{LASH_TXT}도까지" in t for t in GUIDE["simplify"]), f"휠을 붙잡고 원판이 노는 각 {min(m[4] for m in mo):.1f}~{la:.1f}도(핀과 홈 틈 한쪽 {CP:g} mm)")
    sw, tol = shift_way()
    gw, bite, left = gate_way()
    add("옮기기: 바퀴살이 가로로 누우면 피니언이 세 자리를 걸림 없이 지나고, 포크는 들고 옮기고 내리는 길이 비어 있고, 들려도 원판을 밂", sw <= TOL_V and tol >= 1.0 and gw <= TOL_V and bite > 0.3,
        f"피니언과 핀의 겹침 {sw:.4f}, 휠이 양쪽으로 {tol:.1f}도 어긋나도 원판을 조금 돌리면 지나감. 포크 길의 겹침 {gw:.4f}. 가장 높이 들려도 혀가 원판에 {left:.1f} mm 걸려 있음(걸리는 부피 {bite:.1f})")
    kr = keep_report()
    add("손으로 당겨도 모양이 막음(입체를 조금씩 옮겨 처음 닿은 뒤 걸리는 부피 0.3 세제곱 mm 넘게)", all(b > 0.3 and d < 5.0 for d, b in kr.values()), "; ".join(f"{k} {d:.2f} mm 가서 {b:.1f}" for k, (d, b) in kr.items()))
    hx = hex_way()
    good = [k for k, (a, b) in enumerate(hx) if max(a, b) <= TOL_V]
    add("축의 작은 홈이 앞을 보면 피니언과 축의 구멍이 통함", 0 in good and len(good) == 2, f"60도씩 돌려 끼울 때 꼬치가 지나는 자리 {[60 * k for k in good]}도(앞과 뒤는 같은 구멍)")
    lh = lock_hand()
    lk, lk_ = min((float(x), k) for k, x in lh.items())
    lf = lock_fwd()
    (ls, lsw), ax = shift_lock()
    add(f"손 힘이 치우치거나 비스듬해도 안 잠김: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(lk, lf[False][0], ls, ax) >= LOCK_NEED and abs(lf[True][0] - float(REV_TXT)) < 0.01 and any(REV_TXT in t for t in GUIDE["simplify"]),
        f"휠 손잡이 {lk:.2f}({lk_[0]}, {lk_[1]}), 핀이 피니언을 밀 때 {lf[False][0]:.2f}({lf[False][1]}), 포크를 옆으로 밀 때 {ls:.2f}({lsw}), 포크가 축을 밀 때 축이 구멍에서 {ax:.2f}. 이·축받이·기둥·혀의 마찰을 모두 같은 마찰로. 포크는 틈이 다른 9가지에서, 실제로 한꺼번에 닿을 수 있는 짝 모두의 가장 나쁜 값. 쓰지 않는 쪽(원판을 돌려 휠을 돌림)은 {lf[True][0]:.2f}({lf[True][1]})에서 걸리므로 학생 글에 숫자와 함께 휠 손잡이로만 돌리라고 적음")
    nd = {m: float(need_hand(m)) for m in (0.2, 0.3, 0.5, 0.77)}
    rf = {m: rim_force(m) for m in MUS}
    add("손 10 뉴턴으로 넉넉히 돌아감(마찰 0.5 에서 1.5배 이상)", HAND / nd[0.5] >= 1.5,
        "천천히 돌릴 때 손잡이에 드는 힘: " + ", ".join(f"마찰 {m:g} 에서 {f:.2f}" for m, f in nd.items()) + " 뉴턴(모든 부품을 속이 꽉 찬 무게로 봄). 손잡이를 10 뉴턴으로 돌릴 때 원판 테두리가 미는 힘(가장 나쁜 자리): " + ", ".join(f"마찰 {m:g} 에서 {f:.1f}" for m, f in rf.items()) + " 뉴턴")
    f1, g5, g7 = fork_stay()
    add("포크가 저절로 안 빠짐: 도는 원판이 끌어 올리는 마찰보다 홈 벽의 마찰이 5배 이상, 놓으면 마찰을 이기고 내려옴(0.5 에서 5배, 0.77 에서 1.1배 이상)", f1 >= 5 and g5 >= 5 and g7 >= 1.1,
        f"벽 마찰이 끌어 올리는 마찰의 {f1:.1f}배(무게는 세지 않음). 내려오는 무게와 마찰의 비 {g5:.1f}배(마찰 0.5), {g7:.1f}배(마찰 0.77) — 무게가 커져도 작아져도 비는 같음")
    unb = (math.pi / 4 * K.SKEWER_D ** 2 * SK_HAN * 0.8e-6) * HAN_R * 1e-3 * (4 * math.pi) ** 2
    add("1초에 두 바퀴로 돌려도 됨", unb < 0.5, f"둥근 부품이 고르게 돌아 빨라지는 힘이 거의 없음. 손잡이 꼬치가 바깥으로 당기는 힘 {unb:.2f} 뉴턴. 바깥 원에서 피니언은 1초에 {2 * RATIO[0]:.1f}바퀴")
    sr = stress_rows()
    add(f"부러지지 않음(마찰 0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for s, l_ in sr.values()),
        f"원판을 손으로 {HOLD:g} 뉴턴까지 붙잡고 휠 테두리를 10 뉴턴으로 억지로 돌리며, 손 힘이 축을 옆으로도 미는 경우. 핀 하나가 모든 힘을 받는다고 봄. 휠을 멈추게 하는 데 드는 붙잡는 힘 최대 {max(x[3] for x in held()):.0f} 뉴턴, 핀 힘 최대 {max(np.linalg.norm(x[2]) for x in held()):.0f} 뉴턴. 거꾸로 원판을 10 뉴턴으로 돌리고 휠을 50 뉴턴까지 붙잡거나 마찰로 걸린 경우도 넣음(핀 힘 최대 {max(np.linalg.norm(x[2]) for x in held_rev()):.0f} 뉴턴). " + "; ".join(f"{k} {s:.1f}(한계 {l_:.1f})" for k, (s, l_) in sr.items()))
    ap = anchor_pull()
    add(f"꼬치가 안 뽑히고 고리가 안 밀림: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {x:.1f}" for k, x in ap.items()) + " 뉴턴. 손 힘은 26방향·12자세")
    a_, b_ = finger_scan()
    tipz = max(Z_TIPH, QZ + ROD_R, FH_Z + SK_FH)
    add(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치는 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:g} mm 이상", HAN_R >= 18 and Z_W1 - Z_HB >= 8 and FH_TOP - FH_Z >= 8 and tipz <= TIP and min(a_[0], b_[0]) >= FING_NEED - 1e-3,
        f"휠 손잡이: 축에서 {HAN_R:g}, 물림 {Z_W1 - Z_HB:.1f}, 가장 가까운 것 {a_[1]} {a_[0]:.1f} mm(세 자리, 5도마다). 포크 손잡이: 물림 {FH_TOP - FH_Z:.1f}, 가장 가까운 것 {b_[1]} {b_[0]:.1f} mm(세 자리, 들었을 때도). 가장 앞 {tipz:.1f} mm")
    ri = reach_inside()
    add(f"핀과 피니언에 손가락이 못 닿음: 지름 {BALL:g} mm 공도 울타리 안으로 못 들어감", ri == 0, f"{GRID:g} mm 칸으로 바깥에서 공을 굴려 들어간 칸 {ri}개(네 자세). 울타리와 휠 뒷면 사이 {Z_W0 - CUP_Z:.1f}, 창의 폭 {WIN_W:g} mm")
    (pc, ph), (pf, hf), (ps, hs), (pt_, ht) = pinch(), pinch_fat(), pinch_slim(), pinch_thin()
    top = lambda q: max([v["F"] for v in q.values()] or [0.0])   # noqa: E731
    hm = max(ph, key=lambda q: q[0]) if ph else (0.0, "", "", "", (), 0)
    tk, tv = max(pt_.items(), key=lambda q: q[1]["F"])
    over = [q for q in ph + hf + hs + ht if q[0] > PINCH_LIM]
    add(f"손가락 끼임(공통 셈법, 둘레 점마다): 손가락(지름 16)이 들어갔다가 12 mm 로 눌리는 자리에서 {PINCH_LIM:.1f} 뉴턴 아래(0.3 mm 부풀거나 줄어도)", max(top(pc), top(pf), top(ps)) <= PINCH_LIM and all(q[5] == 0 for q in over),
        "앞모습은 휠이 한 바퀴(세 자리)와 포크를 들어 옮겨 내리는 길, 옆모습은 원판이 한 바퀴(0.5도마다, 두 방향). 닫히는 자리: " + ("; ".join(f"{k[0]} {k[1]}~{k[2]} {x['F']:.1f} 뉴턴(벌어진 각 {x['ang']:.0f}도)" for k, x in pc.items()) or "없음")
        + f". 윤곽이 0.3 mm 부풀 때 {top(pf):.1f}, 줄 때 {top(ps):.1f} 뉴턴. 다른 부품이 앞을 덮어 뺀 자리 {len(ph)}곳, 그 가운데 가장 큰 값 {hm[0]:.1f} 뉴턴({hm[1]} {hm[2]}~{hm[3]}, 덮은 것 {'·'.join(hm[4]) or '둘레의 부품'}). 뺀 자리 가운데 한도를 넘는 곳 {len(over)}곳(부풀거나 줄 때, 가는 손가락까지 네 번 센 것)" + ("(가장 큰 값 " + f"{max(q[0] for q in over):.1f}, " + "·".join(sorted({f"{q[2]}~{q[3]}" for q in over})) + f"). 그 가운데 다른 부품을 무시해도 손가락이 두 부품 사이에 들어갈 수 있는 곳 {sum(q[5] > 0 for q in over)}곳" if over else "") + ". "
        f"참고(판정에 안 넣음): 가는 손가락(지름 10 이 들어가 7.5 까지)은 {tv['F']:.1f} 뉴턴({tk[0]} {tk[1]}~{tk[2]}, 벌어진 각 {tv['ang']:.0f}도)")
    sn = seen()
    av = float(np.mean([x[0] for x in sn]))
    add("피니언이 휠 뒤에서도 보임(학생 글의 숫자와 맞음)", round(10 * av) == {"셋": 3, "넷": 4, "다섯": 5}[SEEN_TXT] and any(f"열에 {SEEN_TXT}쯤" in t for t in GUIDE["simplify"]),
        "앞에서 곧게 볼 때 안 가린 몫: " + ", ".join(f"{ROWS_[i]} 평균 {100 * a:.0f}(가장 적을 때 {100 * b:.0f})" for i, (a, b, _) in enumerate(sn)) + "퍼센트. 왼쪽 위 앞에서 내려다볼 때: " + ", ".join(f"{100 * c:.0f}" for _, _, c in sn) + "퍼센트")
    pt = assembly_path()
    wv, wk_ = max((x, k) for k, x in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", wv <= TOL_V, ", ".join(k for k, _ in pt) + f": 겹침 최대 {wv:.4f} 세제곱 mm {wk_ if wv > 1e-6 else ''}")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 자른 단면)", all(a >= K.MIN_WALL and t < 0.5 for a, t in wl.values()), "구멍 둘레 살과 2 mm 보다 얇은 곳의 넓이: " + ", ".join(f"{k} {a:.2f}·{t:.2f}" if a < 90 else f"{k} 구멍 없음·{t:.2f}" for k, (a, t) in wl.items()))
    ok, tx = True, []
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, zc = tm.face_normals[:, 2], tm.triangles_center[:, 2]
        oh = float(tm.area_faces[(nz < -0.72) & (zc > 0.05)].sum())
        wt, one = _watertight(m), len(m.decompose()) == 1
        ok = ok and wt and one and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6
        tx.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}·{b[4] - b[1]:.0f}·{b[5]:.0f}(뜬 면 {oh:.2f}){'' if wt and one else ' 물샘'}")
    add("출력: STL 이 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(tx))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    want = {}
    for q in SKEWERS:
        want[q["len"]] = want.get(q["len"], 0) + q["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t for t in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼") if any(q in t for t in texts)]
    ok = not bad and cut == sorted(want.items()) and all(k % 5 == 0 and k >= 15 for k in want) and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] for h in H_AN) and all(h in GUIDE["steps"][6] for h in H_ST) and SK_BACK == -K.BOARD_T - 2
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, f"{CUT_TXT}, 단계 {len(GUIDE['steps'])}개" if ok else f"틀림 {bad} {cut}")
    return rows


# ═════════════════ 그림 ═════════════════
A_FIG, I_FIG = 0.0, 0
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침": ("#fde3c4", "#b45309"), "휠": ("#93c5fd", "#1e40af"), "피니언": ("#fbbf24", "#92400e"), "축": ("#a7d8c8", "#0f766e"), "포크": ("#f0b4c8", "#9d174d"), "고리 1": ("#d1d5db", "#4b5563"), "고리 2": ("#d1d5db", "#4b5563"), "고리 3": ("#d1d5db", "#4b5563")}


@lru_cache(None)
def views():
    """앞모습과 오른쪽에서 본 모습(가로 = 앞에서 뒤판으로)"""
    d = {k: m for k, m in all_solids(A_FIG, I_FIG).items() if k not in ("뒤판", "바닥판")}
    pj = lambda m: K.D.man_project(m).simplify(0.02)   # noqa: E731
    fr = {k: pj(m) for k, m in d.items()}
    fr["받침"] = plate_plan()
    fr["휠"] = affinity.translate(wheel_plan(), XC, YC)
    fr["포크"] = affinity.translate(fork_plan(), XD[I_FIG], YC)
    sd = {k: pj(tf(m, [[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0]])) for k, m in d.items()}
    return fr, sd


def base_shapes():
    return [plate_plan(), cup_plan(), circ(PO_B, (XC, YC)), circ(PO_R, (XC, YC))]


def pin_dots():
    return [circ(RHO, (XC - r * math.cos(TAU * k / n), YC - r * math.sin(TAU * k / n)), 16) for r, n in zip(PIN_R, PIN_N) for k in range(n)]


def slot_lines():
    """앞에서 본 피니언의 홈 줄"""
    x = XC - PIN_R[I_FIG]
    return [box(x - WL + 1.5, YC + RO * math.sin(36 * k * DEG) - 2.4 * math.cos(36 * k * DEG), x + WR, YC + RO * math.sin(36 * k * DEG) + 2.4 * math.cos(36 * k * DEG)) for k in (-2, -1, 0, 1, 2)]


def draw_assembly():
    fr, sd = views()
    f = K.Fig(1220, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽 옆에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 휠은 뒤가 비쳐 보이게 그렸어요. 파란 이름 = 꼬치 구멍.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    for q in base_shapes()[:3]:
        f.path(q, *COL["받침"], 0.9, 0.95)
    for k in ("축", "피니언"):
        f.path(fr[k], *COL[k], 0.9, 0.97)
    for q in slot_lines():
        f.path(q, "#92400e", "#92400e", 0.5, 0.55)
    f.path(box(XC + X_OUT, YC - BLK, XC + X_IN, YC + BLK), "#fdba74", "#b45309", 0.8)
    f.path(arrow_plan(), "#dc2626", "#7f1d1d", 0.8)
    for k in ["포크"] + [f"받침 꼬치 {i + 1}" for i in range(len(H_AN))] + [f"포크 꼬치 {i + 1}" for i in range(3)] + ["고리 1", "고리 2", "고리 3", "포크 꼬치 1", "포크 꼬치 2", "포크 꼬치 3", "포크 손잡이 꼬치"]:
        f.path(fr[k], *COL.get(k, SKC), 0.9, 0.97)
    f.path(fr["휠"], *COL["휠"], 1.0, 0.45)
    for q in pin_dots():
        f.path(q, "#1e40af", "#1e40af", 0.4, 0.6)
    f.path(circ(PO_R, (XC, YC)), *COL["받침"], 0.8)
    f.path(fr["기둥 꼬치"], *SKC, 0.9)
    f.path(fr["손잡이 꼬치"], *SKC, 0.9)
    for h in H_AN + H_ST:
        f.skewer_end(*K.hole(h), h, dy=6.5)
    f.arc_arrow(XC, YC, 47, 20, 70)
    f.label(XC + 30, YC + 30, 84, 140, "핀 휠", "start")
    f.label(XC + HAN_P[0], YC + HAN_P[1], -112, 40, "휠 손잡이", "start")
    f.label(XC + 7, YC, 78, 60, "기둥 꼬치", "start")
    f.label(XC + 34, YC - 26, 78, 40, "울타리", "start")
    f.label(XC - PIN_R[0], YC - RO + 1, -112, 24, "홈 피니언(홈 10개)", "start")
    f.label(XD[0], YC - 10, -112, 72, "둥근 원판", "start")
    f.label(XD[0] + 5, YC + 40, -112, 128, "포크", "start")
    f.label(XD[0] + FH_P[0], YC + FH_P[1], 52, 134, "포크 손잡이", "start")
    f.label(K.hole(H_RG[2])[0] + 3, K.hole(H_RG[2])[1] + 2, 62, 166, "고리", "start")
    f.text(820, 96, "오른쪽 옆에서 본 모습(왼쪽이 앞, 오른쪽이 뒤판)", "t", "start", px=True)
    f.at(1050, 640, 3.0)
    f.path(box(0, K.BOARD_Y[0], K.BOARD_T, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-64, 0, K.BOARD_T + 10, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for k in ["포크", "포크 손잡이 꼬치", "포크 꼬치 1", "고리 1", "포크 꼬치 3", "고리 3", "받침", "받침 꼬치 3", "받침 꼬치 4", "휠", "기둥 꼬치", "손잡이 꼬치"]:
        f.path(sd[k], *COL.get(k, SKC), 0.9, 0.9)
    f.path(circ(RO, (-ZA, YC)), "none", COL["피니언"][1], 1.4)
    f.label(-Z_W1 + 3, YC + 36, -78, 140, "핀 휠", "start")
    f.label(-Z_TIPH + 3, YC + HAN_P[1], -82, 104, "휠 손잡이", "start")
    f.label(-ZA, YC - RO, -82, 13, "홈 피니언(속에 있음)", "start")
    f.label(-CUP_Z + 2, YC - 36, -82, 28, "울타리", "start")
    f.label(-FH_Z - 20, YC + 70, -78, 160, "포크 손잡이", "start")
    K.notes(f, 680, ["● 휠을 한 바퀴 돌리면 피니언은 바깥 원에서 2.4바퀴, 가운데 원에서 1.8바퀴, 안쪽 원에서 1.2바퀴 돌아요. 그림은 바깥 원에 물린 모습이에요.",
                     "● 휠 둘레의 세모 홈을 받침의 세모 화살표(빨강)에 맞춰 멈추고, 포크를 들어 옆 칸으로 옮긴 뒤 내려놓으면 빠르기가 바뀌어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 5가지와 치수(mm)", "h", "start", px=True)
    S = 2.1

    def put(sh, cx, cy, title, lines=(), inner=()):
        x0, y0, x1, y1 = sh.bounds
        hw, hh = (x1 - x0) / 2, (y1 - y0) / 2
        g.at(cx, cy, S)
        mv = lambda q: affinity.translate(q, -(x0 + x1) / 2, -(y0 + y1) / 2)   # noqa: E731
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(mv(sh), 1.0)
        for q in inner:
            g.path(mv(q), "none", K.D.C["part_s"], 0.8, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, t in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, t, "s", "middle", px=True)
    bp = plate_plan().difference(unary_union([circ(K.FIT_D / 2, K.hole(h)) for h in H_AN + H_ST]))
    put(bp, 210, 220, "받침(위에서 본 모습)", [f"휠 기둥 지름 {2 * PO_R:g}(뿌리 {2 * PO_B:g}), 높이 {PO_TOP:.0f}", f"울타리 높이 {CUP_Z:.0f}, 꼬치 구멍 {len(H_AN + H_ST)}개"], base_shapes()[1:])
    put(wheel_plan(), 570, 220, "핀 휠(뒤에서 본 모습)", [f"핀 지름 {2 * RHO:g}, 24·18·12개", f"핀 원 지름 {2 * PIN_R[0]:.1f}·{2 * PIN_R[1]:.1f}·{2 * PIN_R[2]:.1f}, 가운데 구멍 지름 {2 * (PO_R + CLR_W):.1f}"], [affinity.translate(q, -XC, -YC) for q in pin_dots()])
    put(pinion_plan().difference(hex_yz(HEX + 2 * HEX_C)), 930, 220, "홈 피니언(옆에서 본 모습)", [f"바깥 지름 {2 * RO:.1f}, 폭 {W_P:g}, 홈 10개", f"육각 구멍(마주 보는 면 사이 {HEX + 2 * HEX_C:.1f})"])
    fr, _ = views()
    put(fork_plan(), 330, 610, "포크(앞에서 본 모습)", [f"판 두께 {F1 - F0:.1f}, 빗 모양 구멍 3개(칸 사이 {PIN_R[0] - PIN_R[1]:.1f})", f"혀 높이 {ZA + TG_UP - F0:.0f}"], [circ(FH_R, FH_P), circ(K.FIT_D / 2, FH_P)])
    put(fr["축"], 830, 610, "축(앞에서 본 모습)", [f"원판 지름 {2 * DIAL_R:g}, 굵은 데 지름 {2 * JL:g}, 육각 {HEX:g}(마주 보는 면 사이), 가는 끝 지름 {2 * JR:g}"])
    K.notes(g, 820, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm {RINGS[2]}개", "뽑을 부품: 받침 1, 핀 휠 1, 홈 피니언 1, 축 1, 포크 1"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    fr, _ = views()
    T, pg, ps = GUIDE["steps"], list(H_AN), list(H_ST)
    base = base_shapes()
    blk = box(XC + X_OUT, YC - BLK, XC + X_IN, YC + BLK).difference(arrow_plan())
    pin, sh = [fr["피니언"], *slot_lines()], [fr["축"]]
    fk = [fr["포크"], circ(FH_R, (XD[0] + FH_P[0], YC + FH_P[1])), fr["포크 손잡이 꼬치"]]
    rg = [fr["고리 1"], fr["고리 2"], fr["고리 3"]]
    wh = [fr["휠"], circ(PO_R, (XC, YC)), fr["손잡이 꼬치"], fr["기둥 꼬치"]]
    in_ = base + sh + pin + [blk]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=pg),
        dict(cap=T[2], new=pin, old=base, sk_old=pg),
        dict(cap=T[3], new=[sh[0].difference(box(XC + X_OUT, 0, max(XC + X_IN, pin[0].bounds[2]), 200))], old=base + pin + [blk], sk_old=pg, arrows=[(-100, YC - 24, -62, YC - 24)]),
        dict(cap=T[4], new=[fr["피니언 꼬치"]], old=in_, sk_old=pg),
        dict(cap=T[5], new=fk, old=in_, sk_old=pg),
        dict(cap=T[6], new=rg, old=in_ + fk, sk=ps, sk_old=pg),
        dict(cap=T[7], new=wh, old=in_ + fk + rg, sk_old=pg + ps),
        dict(cap=T[8], old=in_ + fk + rg + wh, sk_old=pg + ps, spin=[(XC, YC, 47, 20, 70)], arrows=[(-60, YC + 62, -40, YC + 62)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(A_FIG, I_FIG)
    pr = lambda n, m: dict(kind="print", file=f"208-{n}.stl", solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"])] + [sk(SK_AN, h, st[f"받침 꼬치 {i + 1}"]) for i, h in enumerate(H_AN)]),
        dict(text=T[2], add=[pr("pinion", mv["피니언"])]),
        dict(text=T[3], add=[pr("shaft", mv["축"])]),
        dict(text=T[4], add=[sk(SK_PP, "피니언", mv["피니언 꼬치"])]),
        dict(text=T[5], add=[pr("fork", mv["포크"]), sk(SK_FH, "포크", mv["포크 손잡이 꼬치"])]),
        dict(text=T[6], add=[sk(SK_ST, h, st[f"포크 꼬치 {i + 1}"]) for i, h in enumerate(H_ST)] + [dict(kind="ring", t=2, solid=st[f"고리 {i + 1}"]) for i in range(len(H_RG))]),
        dict(text=T[7], add=[pr("wheel", mv["휠"]), sk(SK_HAN, "휠", mv["손잡이 꼬치"]), sk(SK_PO, "기둥", st["기둥 꼬치"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps({k: globals()[k]() for k in sys.argv[2:]}))
