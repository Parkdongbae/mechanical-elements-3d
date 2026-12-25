# 272 비스듬한 원판 캠 — 출력만으로 만들기
# 가로 축에 20도 비스듬히 끼운 원판이 돌면 원판의 위쪽 가장자리가 좌우로 흔들린다. 그 가장자리에 막대 끝이 기대어 있어, 막대가 비스듬한 안내를 따라 한 바퀴에 한 번 오르고 제 무게로 내려온다.
# 원본(src/mm507/models/m272.ts, kit/k272.ts, docs/mm507-sheets/272.md)과 다르게 한 것(까닭은 GUIDE.simplify): 막대 끝이 공이 아니라 평평한 발이고 원판 면이 아니라 둘레 모서리에 닿음(책의 원문 "bearing on its circumference"),
#   막대가 안내에서 미끄러지지 않고 굴림대 둘에 얹혀 구름(제 무게로 내리는 힘이 마찰의 5배가 되게), 안내의 기울기 33도 → 42도, 원판 반지름 22.5 → 24.15, 손바퀴 → 손잡이 달린 축, 원판을 두르는 통과 살창.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 축은 x 와 나란함. 원판 가운데 O. 안내 좌표 (a, q): O 에서 u(안내를 따라 위로)로 q, w(안내에 직각, 오른쪽 위)로 a.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 272
NAME = "비스듬한 원판 캠"
MODEL = "m272"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k272.ts K272, 1 단위 = 50 mm) ═════════════════
AL = 20.0                                             # 원판이 기운 각
STROKE0 = 0.22064 * K.UNIT                            # 막대가 오르내리는 길이(안내를 따라)
O0 = (0.30 * K.UNIT, 1.30 * K.UNIT)                   # 원판 가운데
R0, W0, BETA0 = 0.45 * K.UNIT, 0.10 * K.UNIT, 33.0    # 원판 반지름, 두께, 안내의 기울기

# ═════════════════ 자리 ═════════════════
O = (86.0, 68.0)                                      # 원판 가운데의 가로, 세로
ZC = 30.0                                             # 축과 막대의 앞뒤 자리
BETA = 42.0                                           # 안내의 기울기
CA, SA = math.cos(AL * DEG), math.sin(AL * DEG)
CB, SB = math.cos(BETA * DEG), math.sin(BETA * DEG)
U, WV = np.array([-CB, SB, 0.0]), np.array([SB, CB, 0.0])      # 안내를 따라 위로, 안내에 직각으로
C3 = np.array([O[0], O[1], ZC])
R, W, CH = 24.15, W0, 1.0                             # 원판 반지름, 두께, 테의 45도 모서리

# ═════════════════ 막대와 안내((a, q) 좌표) ═════════════════
H_G = K.name_of(50.0, 120.0)                          # 막대를 못 빠지게 하는 긴 꼬치의 구멍
_dg = np.array([50.0 - O[0], 120.0 - O[1]])
AC, QG = float(_dg @ WV[:2]), float(_dg @ U[:2])       # 막대 가운데 줄의 a, 긴 꼬치의 q
RW, RD = 18.0, 22.6                                   # 막대의 폭(a 쪽), 두께(앞뒤)
KEY = 3.8                                             # 막대 한 모서리를 깎은 양(거꾸로 못 끼우게)
GAP_R = 0.65                                          # 막대와 안내 사이(한쪽)
GAP_A = 1.05                                          # 막대와 안내의 오른쪽 벽 사이(왼쪽은 굴림대가 막대를 받치므로 세 부품이 0.3 씩 크게 뽑혀도 남게)
WALL_G, WALL_A = 3.2, 5.0                             # 안내의 벽(벽 4겹 두 번이라 속이 안 빔), 굴림대 홈이 난 왼쪽 벽
QT = 103.0                                            # 안내의 위 끝
QL = 22.8                                             # 안내의 아래 끝(원판이 지나가는 데보다 위)
QF = 26.0                                             # 안내 앞벽의 아래 끝(막대 발이 앞에서 보이게)
QS = 10.7                                             # 원판 테 너머로 더 내려온 귀퉁이 벽의 아래 끝
TIP = 13.0                                            # 막대가 가장 내려왔을 때 안내 위로 나온 길이
Z_REC = 4.1                                           # 막대 위 끝 뒤에서 받침판의 두께
Z_BP = 6.0                                            # 받침판 두께
RO_R, RO_T, RO_S = 10.0, 5.0, 6.0                     # 굴림대(막대가 얹혀 구르는 바퀴)의 반지름, 두께, 굴림대가 도는 홈의 폭(손가락이 못 들어가게 6 mm)
RO_Q, RO_Z = (46.0, 90.0), ZC + 1.0                   # 두 굴림대의 q, 앞뒤 자리(막대의 깎인 모서리를 비켜서)
RO_A = AC - RW / 2 - RO_R + K.TURN_ALLOW / 2          # 굴림대 꼬치의 a: 굴림대가 구멍 틈만큼 내려앉아도 막대 가운데 줄이 AC 에 옴
RO_WS, RO_WB, QH = 3.1, 3.1, 33.0                     # 굴림대 집의 옆 벽, 바닥 벽, 집의 아래 끝
DV_Z0, DV_H, DV_A = Z_BP + 0.3, 5.0, 4.0              # 비둘기 꼬리: 밑면, 높이, 안내 몸보다 넓은 양(한쪽)
Q_DV = 30.0                                           # 비둘기 꼬리의 아래 끝(여기서 받침의 턱에 멈춤)
CLR_D = 0.3                                           # 비둘기 꼬리의 틈
QREF = 81.0                                           # 기준선의 자리
WIN_HW, WIN_Q0, WIN_Q1 = 6.0, 73.0, 83.0              # 눈금 창의 반폭, 창의 곧은 데가 시작하는 자리, 창의 위 끝(그 위는 온전한 테)

# ═════════════════ 축·손잡이(축 좌표: x 는 원판 가운데에서, θ = 0) ═════════════════
SR, FLAT = 8.5, 6.0                                  # 축 반지름, 납작한 면까지
SB_R = 9.15                                           # 받침 구멍 반지름
X_L0, X_L1 = -26.0, -13.0                             # 왼쪽 베어링
X_R0, X_R1 = 16.0, 41.5                               # 오른쪽 베어링(코 끝까지)
ARM0, ARM1, KN1 = 42.2, 52.2, 70.0                    # 손잡이 팔의 안쪽·바깥쪽 면, 손잡이 끝
RH = 30.0                                             # 손잡이가 도는 반지름
HUB_R, HUB_X = 14.5, 15.3                             # 원판 허브의 반지름, 오른쪽 끝
PIN_X, PIN_D, SK_PIN = 9.2, 1.2, 20                  # 허브에 꽂는 꼬치: 축의 옆을 PIN_D 만큼 판 홈에 걸림(축을 뚫으면 구멍 가장자리에 응력이 몰려서)
PIN_Y = -(SR - PIN_D + K.SKEWER_D / 2 + 0.05)
NOSE_R = 15.6                                         # 코 끝의 바깥 반지름
MOUTH = 3.7                                           # 코 구멍 입구를 45도로 벌린 깊이(손잡이의 둥근 안쪽 모서리가 들어감)

# ═════════════════ 통과 덮개 ═════════════════
BX0, BX1, BY0, BY1 = -13.0, 16.0, -25.0, 25.5         # 통 안쪽(원판 가운데에서)
TW = 3.0                                              # 통의 벽
ZF = 55.4                                             # 덮개의 밑면
CV_E, CV_T = 3.0, 6.0                                 # 덮개 가장자리의 두께, 살의 두께
H_C = K.name_of(100.0, 100.0)                         # 덮개가 못 올라오게 막는 꼬치
H_B = [K.name_of(x, y) for x, y in ((10, 20), (10, 60), (10, 80), (10, 90), (80, 30), (100, 30), (100, 110), (100, 120), (100, 130), (100, 140))]
FOOT = [(4, 12), (114.5, 12), (114.5, 140), (62, 168), (4, 168)]
SK_B, SK_G, SK_C, SK_R = 15, 65, 65, 15
CV_TOP, CV_Y1, CV_XN = 34.0, 28.8, 10.0                # 덮개의 위 끝(원판 가운데에서), 꼬치가 누르는 오른쪽 어깨의 높이와 왼쪽 끝


# ═════════════════ 도우미 ═════════════════
def tf(m, ex, ey, ez, o):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def bx(x0, x1, y0, y1, z0, z1):
    """원판 가운데를 원점으로 한 가로·세로 상자(앞뒤는 뒤판 앞면부터)"""
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((O[0] + x0, O[1] + y0, z0))


def ax(shape_yz, x0, x1):
    """(y, z) 평면 모양을 축을 따라 민 것(축 좌표: 원점이 원판 가운데)"""
    return tf(K.prism(shape_yz, x0, x1), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, 0))


def gd(shape_az, q0, q1):
    """(a, 앞뒤 z) 평면 모양을 안내를 따라 q0~q1 로 민 것(조립 좌표)"""
    return tf(K.prism(shape_az, 0.0, q1 - q0), WV, (0, 0, 1), -U, np.array([O[0], O[1], 0.0]) + q1 * U)


def gz(shape_aq, z0, z1):
    """(a, q) 평면 모양을 앞뒤로 민 것(조립 좌표)"""
    s = Polygon(shape_aq) if isinstance(shape_aq, (list, tuple)) else shape_aq
    return K.prism(affinity.affine_transform(s, [WV[0], U[0], WV[1], U[1], O[0], O[1]]), z0, z1)


def aq(a, q):
    return O[0] + a * WV[0] + q * U[0], O[1] + a * WV[1] + q * U[1]


def tear(r, c=(0.0, 0.0), up=(0.0, 1.0)):
    """up 쪽이 45도로 뾰족한 구멍"""
    a = math.atan2(up[1], up[0])
    p = [(c[0] + r * math.cos(a + s), c[1] + r * math.sin(a + s)) for s in (-math.pi / 4, math.pi / 4)]
    return unary_union([circ(r, c, 64), Polygon([p[0], (c[0] + r * math.sqrt(2) * math.cos(a), c[1] + r * math.sqrt(2) * math.sin(a)), p[1], c])])


# ═════════════════ 원판 ═════════════════
E_D = ((0, 0, -1), (SA, CA, 0), (CA, -SA, 0))         # 뽑는 자세의 세 축이 축 좌표에서 어디인가(왼쪽 면이 바닥)
O_D = (-W / 2 * CA, W / 2 * SA, 0.0)


@lru_cache(None)
def disc_local():
    prof = Polygon([(0, 0), (R - CH, 0), (R, CH), (R, W - CH), (R - CH, W), (0, W)])
    plate = tf(mf.Manifold.revolve(mf.CrossSection([list(prof.exterior.coords)[:-1]]), 180), *E_D, O_D)
    hub = ax(circ(HUB_R), -8.0, HUB_X)
    hub = hub ^ tf(mf.Manifold.cube((80, 80, 60)).translate((-40, -40, 0)), *E_D, O_D)
    hole = ax(d_sec(SR + 0.2, FLAT + 0.2), -30, 30)
    pin = K.prism(tear(K.FIT_D / 2, (PIN_X, PIN_Y), (CA, -SA)), -20, 20)
    return plate + hub - hole - pin


def d_sec(r, f):
    """축의 단면(가로 = y, 세로 = z): 앞쪽이 납작함"""
    return circ(r).intersection(box(-r - 1, -r - 1, r + 1, f))


def disc_make():
    ex, ey, ez = (np.array(v, float) for v in E_D)
    M = np.stack([ex, ey, ez])                        # 거꾸로 돌리기
    o = -M @ np.array(O_D)
    return tf(disc_local(), M[:, 0], M[:, 1], M[:, 2], o)


def spin(m, th, d=(0.0, 0.0, 0.0)):
    """축 좌표 → 조립 좌표(축 둘레로 th 도)"""
    return m.rotate((th, 0.0, 0.0)).translate((C3[0] + d[0], C3[1] + d[1], C3[2] + d[2]))


# ═════════════════ 손잡이 축 ═════════════════
PIN_GR = K.FIT_D / 2 + 0.1                            # 축 옆의 홈의 반지름


def crank_plan():
    """위(납작한 면의 반대쪽)에서 본 윤곽(가로 = 축을 따라 x, 세로 = y). 손잡이는 아래쪽"""
    g = unary_union([box(X_L0, -SR, ARM1, SR), box(ARM0, -RH - SR, ARM1, SR), box(ARM0, -RH - SR, KN1, -RH + SR)])
    return X.fillet(g, 3.0)


@lru_cache(None)
def crank_local():
    t = d_sec(SR, FLAT)
    knob = ax(affinity.translate(t, -RH, 0.0), ARM0, KN1)
    shaft = ax(t, X_L0, ARM1)
    arm = K.prism(box(ARM0, -RH, ARM1, 0.0), -SR, FLAT)
    fil = K.prism(crank_plan().difference(box(ARM0, -99, ARM1, 99)).difference(box(-99, -SR, 99, SR)).difference(box(-99, -RH - SR, 99, -RH + SR)), -3.5, FLAT)
    m = shaft + arm + knob + fil
    return m - K.prism(circ(PIN_GR, (PIN_X, PIN_Y), 64), -20, 20)


def crank_make():
    return crank_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, FLAT))


# ═════════════════ 막대(뽑는 자세: 발이 바닥, 가로 = a, 세로 = 앞뒤) ═════════════════
RND = 2.5                                             # 막대 모서리의 둥글림


def rod_sec(e=0.0):
    """막대의 단면(가로 = a, 세로 = 앞뒤)을 둘레로 e 불린 것"""
    a, b = RW / 2, RD / 2
    return Polygon([(-a + KEY, -b), (a, -b), (a, b), (-a, b), (-a, -b + KEY)]).buffer(-RND).buffer(RND + e, 12)


def con(th, g=0.0):
    """원판의 각 th 도에서 막대 발(u 에 직각인 면)이 닿는 점(축 좌표)과 원판 왼쪽 면의 바깥 방향. g: 원판이 둘레로 통통한 양"""
    n = -np.array([CA, -SA * math.cos(th * DEG), -SA * math.sin(th * DEG)])
    c = float(n @ U)
    e = U - c * n
    e = e / np.linalg.norm(e)
    ps = [(W / 2 - CH + g) * n + (R + g) * e, (W / 2 + g) * n + (R - CH + g) * e]
    return max(ps, key=lambda p: float(p @ U)), n


def foot_q(th):
    """막대 발의 q"""
    return float(con(th)[0] @ U)


Q_LO, Q_HI = foot_q(0.0), foot_q(180.0)
LEN = QT + TIP - Q_LO                                 # 막대 길이
S_SK = (QG - Q_HI, QG - Q_LO)                         # 긴 꼬치가 막대의 어디를 지나가나(발에서)
SLOT_HW = K.SKEWER_REF / 2 + 0.8                      # 막대 홈의 반폭
S0_MARK = QREF - Q_LO                                 # 눈금 0(발에서)


@lru_cache(None)
def rod_make():
    m = K.prism(affinity.scale(rod_sec(), -1, 1, origin=(0, 0)), 0.0, LEN)      # 뽑는 자세의 가로는 a 의 반대쪽
    z0, z1 = S_SK[0] - K.SKEWER_REF / 2 - 1.4, S_SK[1] + K.SKEWER_REF / 2 + 1.4
    slot = Polygon([(-SLOT_HW, z0), (SLOT_HW, z0), (SLOT_HW, z1), (0, z1 + SLOT_HW), (-SLOT_HW, z1)])
    m = m - tf(K.prism(slot, -30, 30), (1, 0, 0), (0, 0, 1), (0, -1, 0), (0, 0, 0))
    for i in range(7):
        s, h = S0_MARK - 2.0 * i, (4.6 if i in (0, 5) else 2.8)
        v = Polygon([(RD / 2 - 0.6, s), (RD / 2 + 0.1, s - 0.7), (RD / 2 + 0.1, s + 0.7)])
        m = m - tf(K.prism(v, -h, h), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, 0))
    return m


def rod_asm(q, d=(0.0, 0.0)):
    """발이 q 에 있을 때(d: a 쪽과 앞뒤로 밀린 양)"""
    return tf(rod_make(), -WV, (0, 0, 1), U, C3 + q * U + (AC + d[0]) * WV + np.array([0, 0, d[1]]))


# ═════════════════ 안내 ═════════════════
GA0, GA1 = AC - RW / 2 - GAP_R - WALL_A, AC + RW / 2 + GAP_A + WALL_G      # 안내 몸의 a
GAL, GAR = AC - RW / 2 - GAP_R - 3.6, GA1              # 굴림대 집보다 아래(통 가까이)에서는 왼쪽 벽을 얇게: 통의 벽을 깎아 먹지 않게
GH0 = RO_A - RO_R - 2.7 - RO_WB                       # 굴림대 집의 바깥 a
GZ1 = ZC + RD / 2 + GAP_R + WALL_G                    # 안내 앞면


def bore_sec(e=GAP_R):
    """막대가 지나는 구멍(가로 = a, 세로 = 앞뒤)"""
    return unary_union([affinity.translate(rod_sec(e), AC + d, ZC) for d in (0.0, GAP_A - GAP_R)]).convex_hull


def body_sec(a0, a1):
    """안내 몸의 바깥 네모: 앞의 두 모서리를 안쪽과 가운데가 같은 원으로 둥글려 벽 두께가 고름(속이 빈 덩어리가 안 생겨 응력이 안 몰림)"""
    c = RND + GAP_R + WALL_G - 0.05
    return unary_union([box(a0, DV_Z0, a1, GZ1 - c), box(a0 + c, DV_Z0, a1 - c, GZ1), circ(c, (a0 + c, GZ1 - c)), circ(c, (a1 - c, GZ1 - c))])


def cor_sec():
    """원판 테 너머로 더 내려온 오른쪽 귀퉁이 벽의 단면"""
    return unary_union([box(GA1 - WALL_G, ZC - RD / 2 - GAP_R - WALL_G, GAR, GZ1), box(20.6, ZC + RD / 2 + GAP_R, GAR, GZ1), box(20.6, ZC - RD / 2 - GAP_R - WALL_G, GAR, ZC - RD / 2 - GAP_R)]).intersection(body_sec(GAL, GAR).buffer(-0.01))


def house_sec():
    """굴림대 집(가로 = a, 세로 = 앞뒤): 안내의 왼쪽 벽에 붙은 상자"""
    return box(GH0, RO_Z - RO_S / 2 - RO_WS, GA0 + 1.0, RO_Z + RO_S / 2 + RO_WS)


def slot_sec():
    """굴림대가 도는 좁은 홈: 안내의 구멍에서 집의 바닥까지, 바닥은 둥긂"""
    c = GH0 + RO_WB + RO_S / 2
    return unary_union([box(c, RO_Z - RO_S / 2, AC, RO_Z + RO_S / 2), circ(RO_S / 2, (c, RO_Z), 64)])


RO_F = 3.0                                            # 굴림대 홈의 어귀(막대가 지나는 구멍 쪽 모서리)의 둥글림


def void_sec():
    """막대 구멍과 굴림대 홈을 이은 빈 곳: 만나는 모서리를 둥글려 살에 응력이 몰리지 않게"""
    return X.fillet(unary_union([bore_sec(GAP_R + 0.005), slot_sec()]), RO_F).simplify(0.004)


def out_sec():
    """안내의 바깥 윤곽(안쪽 모서리를 둥글림). 입체와 응력 셈에 같은 것을 씀"""
    return X.fillet(unary_union([body_sec(GA0, GA1), dv_sec(), house_sec()]), 3.0).simplify(0.004)


def ring_sec():
    """안내의 위쪽 테(굴림대 홈으로 왼쪽이 트였다가 굴림대 집이 다시 이음)의 단면"""
    return out_sec().difference(void_sec())


def dv_sec(e=0.0):
    """비둘기 꼬리의 단면(e: 둘레 틈)"""
    z0, z1 = DV_Z0 - e, DV_Z0 + DV_H
    a0, a1 = GA0 - DV_A - e, GA1 + DV_A + e
    return Polygon([(a0, z0), (a1, z0), (a1, DV_Z0 + 1.0 + e), (a1 - DV_H + 1.0 + e, z1 + 2 * e), (a0 + DV_H - 1.0 - e, z1 + 2 * e), (a0, DV_Z0 + 1.0 + e)])


@lru_cache(None)
def guide_asm():
    m = gd(body_sec(GAL, GAR), QL, QH + 0.5) + gd(dv_sec(), Q_DV, QH + 0.5)
    m = m + gd(cor_sec(), QS, QL + 1.0)
    m = m + gd(out_sec().buffer(0.01, join_style=2), QH, QT)
    m = m - gd(bore_sec(), 0.0, QH) - gd(void_sec(), QH - 0.01, QT + 5) - gd(box(GAL - 1, ZC + RD / 2 - 1.0, 20.6, 99), 0.0, QF)
    m = m - gz([(AC - WIN_HW, WIN_Q1), (AC - WIN_HW, WIN_Q0), (AC, WIN_Q0 - WIN_HW), (AC + WIN_HW, WIN_Q0), (AC + WIN_HW, WIN_Q1)], ZC + 5, GZ1 + 1)
    x, y = K.hole(H_G)
    m = m - K.prism(tear(K.FIT_D / 2, (x, y), (-U[0], -U[1])), 0, 60)
    v = Polygon([(RO_Z - RO_S / 2, QH), (RO_Z + RO_S / 2, QH), (RO_Z, QH - RO_S / 2)])      # 홈의 아래 끝은 45도로 좁아지며 끝남
    m = m - tf(K.prism(v, GAL - 1.0, AC - RW / 2), (0, 0, 1), U, WV, (O[0], O[1], 0.0))
    for s in (-1, 1):                                 # 어귀의 둥글림도 45도로 좁아지며 끝남
        a, z = AC - RW / 2 - GAP_R, RO_Z + s * RO_S / 2
        v = [(a + 0.05, z - s * 0.05, QH + 0.01), (a - RO_F, z - s * 0.05, QH + 0.01), (a - RO_F, z, QH + 0.01), (a, z + s * RO_F, QH + 0.01), (a + 0.05, z + s * RO_F, QH + 0.01), (a + 0.05, z - s * 0.05, QH - RO_F)]
        m = m - mf.Manifold.hull_points([(*(np.array([O[0], O[1], 0.0]) + p * WV + h * U)[:2], t) for p, t, h in v])
    for q in RO_Q:
        m = m - K.prism(tear(K.FIT_D / 2, aq(RO_A, q), (-U[0], -U[1])), RO_Z - 20, RO_Z + 20)
    for s in (-1, 1):                                 # 기준선: 창 양쪽 앞면의 홈
        v = Polygon([(GZ1 - 0.7, QREF), (GZ1 + 0.1, QREF - 0.8), (GZ1 + 0.1, QREF + 0.8)])
        a0, a1 = sorted((AC + s * WIN_HW, AC + s * (WIN_HW + 5.5)))
        m = m - tf(K.prism(v, a0, a1), (0, 0, 1), U, WV, (O[0], O[1], 0.0))
    return m


def roller_make():
    return K.prism(circ(RO_R, n=128).difference(circ(K.TURN_D / 2, n=64)), 0.0, RO_T)


def rollers():
    """조립한 굴림대 둘(막대에 눌려 구멍 틈만큼 내려앉은 자리)과 꼬치 둘"""
    d = {}
    for i, q in enumerate(RO_Q):
        x, y = aq(RO_A - K.TURN_ALLOW / 2, q)
        d[f"굴림대 {i + 1}"] = roller_make().translate((x, y, RO_Z - RO_T / 2))
        d[f"굴림대 꼬치 {i + 1}"] = sk(*aq(RO_A, q), RO_Z - SK_R / 2, RO_Z + SK_R / 2)
    return d


def guide_make():
    """뽑는 자세: 위 끝이 바닥, 구멍이 곧게 섬"""
    M = np.stack([WV, (0, 0, 1), -U])
    o = -M @ (np.array([O[0], O[1], 0.0]) + QT * U)
    return tf(guide_asm(), M[:, 0], M[:, 1], M[:, 2], o)


# ═════════════════ 받침(판·통·베어링이 한 몸) ═════════════════
POST_HY = 15.7                                        # 베어링 받침의 반폭


def bear_side():
    """베어링 받침의 옆모습(가로 = y, 세로 = z)"""
    top = SB_R * math.sqrt(2) + 2.4
    return unary_union([box(-POST_HY, 0, POST_HY, ZC), affinity.translate(circ(NOSE_R), 0, ZC), Polygon([(-7, ZC), (7, ZC), (7, ZC + top - 7), (0, ZC + top), (-7, ZC + top - 7)])])


@lru_cache(None)
def base_make():
    m = K.prism(Polygon(FOOT), 0.0, Z_BP)
    t, x0, x1, y0, y1 = TW, BX0, BX1, BY0, BY1
    m = m + bx(x0 - t, x0, y0 - t, y1 + 3, 0, ZF - 0.3) + bx(x1, x1 + t, y0 - t, y1 + 3, 0, ZF - 0.3) + bx(x0 - t, x1 + t, y0 - t, y0, 0, ZF - 0.3) + bx(x0 - t, x1 + t, y1, y1 + 3, 0, ZF - 0.3)
    side = affinity.translate(bear_side(), 0, -ZC)
    c3 = lambda g: g.translate(tuple(C3))                                     # noqa: E731
    m = m + c3(ax(side, X_L0, x0 - 0.5)) + c3(ax(side, x1 + 0.5, 28.5))
    n1 = X_R1 - 28.5
    r1 = NOSE_R + n1
    back = unary_union([circ(r1 - 0.3, n=88), box(-r1 * 0.72, -ZC, r1 * 0.72, -r1 * 0.68)])
    nose = tf(mf.Manifold.cylinder(n1, r1, NOSE_R, 96), (0, 1, 0), (0, 0, 1), (1, 0, 0), (28.5, 0, 0)) + ax(back, 26.1, 28.6)
    m = m + (c3(nose) ^ bx(0, 60, -40, 40, 0, ZC + NOSE_R - 0.05))      # 45도로 가늘어지는 코
    lip, zr = 0.45, ZF - 0.2                          # 덮개를 끼우는 홈: 덮개 모서리와 옆으로 0.45 띄움
    rail = Polygon([(-1.0, zr - 6.6), (-1.0, zr), (-3.2 - lip, zr), (-0.15 - lip, ZF + CV_E - 0.15), (-3.15 - lip, ZF + CV_E - 0.15), (-6.2 - lip, zr), (-3.0, zr - 3.2 - lip), (-3.0, zr - 6.6)])
    for xx, f, yb in ((x0, 1, 14.0), (x1, -1, y1 + 3)):
        m = m + tf(K.prism(affinity.scale(rail, f, 1, origin=(0, 0)), y0 - t - 3.0, yb), (1, 0, 0), (0, 0, 1), (0, 1, 0), (O[0] + xx, O[1], 0.0))
    m = m + bx(x0 - t - 3.6, x1 + t + 3.6, y0 - t - 3.0, y0 - t + 0.1, 0, ZF + CV_E - 0.15)      # 덮개가 내려와 앉는 턱
    cx, cy = K.hole(H_C)
    m = m + K.prism(circ(5.2, (cx, cy)), 0, ZF - 0.4)
    ra0, ra1 = GA0 - DV_A - 5.0, GA1 + DV_A + 5.0
    m = m + gd(box(ra0, Z_BP - 0.5, ra1, DV_Z0 + DV_H), Q_DV - 5.0, QT - 2.0)      # 비둘기 꼬리 홈의 두 줄
    m = m - gd(box(GA0 - 5, Z_REC, GA1 + 5, 99), QT - 2.0, QT + 60)      # 막대 끝 뒤는 손가락이 넉넉히 들어가게 얕게 팜
    # 빼는 것: 축 구멍, 원판 뒤의 창, 안내가 지나는 길, 꼬치 구멍
    m = m - c3(ax(tear(SB_R), X_L0 - 1, X_R1 + 1))
    m = m - tf(mf.Manifold.cylinder(MOUTH + 0.1, SB_R + 0.3, SB_R + 0.4 + MOUTH, 64), (0, 1, 0), (0, 0, 1), (1, 0, 0), C3 + np.array([X_R1 - MOUTH, 0, 0]))
    m = m - bx(x0, x1, y0, y1, Z_BP, 99) - bx(x0 + 1.5, x1 - 1.5, -21, 21, -1, 99) - bx(x0 - t - 0.1, x0 + 0.1, 14.9, y1 + 4, Z_BP, 99)      # 왼쪽 벽은 안내가 지나는 데 앞에서 곧게 끝냄
    m = m - gd(dv_sec(CLR_D), Q_DV - 0.2, QT + 90) - gd(box(GAL - 0.7, DV_Z0 - CLR_D, GAR + 0.6, 99), QL - 0.7, QT + 90) - gd(box(GA0 - 0.7, DV_Z0 - CLR_D, GA1 + 0.6, 99), QH - 0.7, QT + 90) - gd(box(GAL - 0.7, ZC - RD / 2 - GAP_R - WALL_G - 0.7, GAR + 0.6, 99), QS - 0.7, QT)
    for h in (*H_B, H_G, H_C):
        m = m - K.prism(circ(K.FIT_D / 2, K.hole(h), 64), -1, 99)
    return m


# ═════════════════ 덮개(살창) ═════════════════
TIES = (-11.0, 3.0, 17.0)
BAR = 2.7
FR = 2.2                                              # 살창의 세로 테


def bars():
    w = (BX1 - BX0 - 2 * FR - 2 * BAR) / 3
    return [BX0 + FR + w + BAR / 2, BX1 - FR - w - BAR / 2]


@lru_cache(None)
def cover_asm():
    x0, x1, y0, zt = BX0, BX1, BY0 - TW + 0.4, ZF + CV_T
    sec = Polygon([(x0 - 3.0, ZF), (x1 + 3.0, ZF), (x1, ZF + CV_E), (x1, zt), (x0, zt), (x0, ZF + CV_E)])
    m = tf(K.prism(sec, y0, CV_TOP), (1, 0, 0), (0, 0, 1), (0, 1, 0), (O[0], O[1], 0.0))
    m = m - bx(CV_XN, 99, CV_Y1, 99, 0, 99) - bx(x0 + FR, x1 - FR, BY0 + 1.0, CV_Y1 - 3.0, 0, 99) - bx(x0 + FR, CV_XN - 2.4, 0, CV_TOP - 2.4, 0, 99)
    for x in bars():
        m = m + bx(x - BAR / 2, x + BAR / 2, BY0, CV_TOP - 1.0, ZF, zt)
    for y in TIES:
        m = m + bx(x0 + 1, x1 - 1, y - 1.1, y + 1.1, zt - 3.0, zt)
    z0 = GZ1 + 0.8                                    # 안내 앞을 지나 왼쪽 위 귀퉁이를 막는 벽
    ton = bx(x0 - 2.8, x0, -10.0, CV_TOP, z0, ZF + 0.1) + bx(x0 - 2.8, CV_XN - 2.0, CV_TOP - 2.4, CV_TOP, z0, ZF + 0.1)
    return m + (ton ^ gd(box(GAL - 0.1, 0, 99, 99), QS - 0.1, 200))


def cover_make():
    m = cover_asm().rotate((180.0, 0.0, 0.0))
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 조립 ═════════════════
def sk(x, y, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, (x, y), 32), z0, z1)


@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    for h in (*H_B, H_G, H_C):
        b = b - K.prism(circ(K.FIT_D / 2, K.hole(h), 64), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "받침": base_make(), "안내": guide_asm(), "덮개": cover_asm()}
    d.update({f"꼬치 {h}": sk(*K.hole(h), -K.BOARD_T, SK_B - K.BOARD_T) for h in H_B})
    d.update(rollers())
    d["막대 꼬치"] = sk(*K.hole(H_G), -K.BOARD_T, SK_G - K.BOARD_T)
    d["덮개 꼬치"] = sk(*K.hole(H_C), -K.BOARD_T, SK_C - K.BOARD_T)
    return d


def pin_local():
    return K.prism(circ(K.SKEWER_D / 2, (PIN_X, PIN_Y), 32), -SK_PIN / 2, SK_PIN / 2)


def movers(th):
    return {"원판": spin(disc_local(), th), "손잡이 축": spin(crank_local(), th), "허브 꼬치": spin(pin_local(), th), "막대": rod_asm(foot_q(th))}


# ═════════════════ 움직임의 힘 ═════════════════
RHO, G9 = 1.24e-3, 9.81e-3                            # 플라스틱 1 mm3 의 g, 1 g 의 무게 N
JZ = lambda v: np.array([v[1], v[2], v[0]], float)    # noqa: E731  축 좌표 → 축이 z 인 좌표(checks 의 Journal)


@lru_cache(None)
def mass(name):
    """벽 4겹에 속 15퍼센트일 때의 (무게 N, 무게 중심). 0.5 mm 마다 자른 단면에서"""
    m, out = {"막대": rod_make, "원판": disc_make}[name](), np.zeros(4)
    for z in np.arange(0.25, m.bounding_box()[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        core = g.buffer(-X.WALL)
        a = g.area - 0.85 * core.area
        c = (np.array(g.centroid.coords[0]) * g.area - 0.85 * np.array((core if core.area else g).centroid.coords[0]) * core.area) / a
        out += np.array([a, a * c[0], a * c[1], a * z]) * 0.5
    return out[0] * RHO * G9, out[1:] / out[0]


def rod_cg(q):
    """축 좌표에서 막대의 무게 중심"""
    c = mass("막대")[1]
    return (AC - c[0]) * WV + np.array([0, 0, c[1]]) + (q + c[2]) * U


def rod_points(q, g=0.0):
    """막대가 안내에 닿을 수 있는 자리 [(자리, 막대를 미는 방향, 틈)]: 네 옆면의 두 모서리에서 아래 끝과 위 끝, 그리고 왼쪽 면을 받치는 굴림대 둘. 오른쪽 귀퉁이 벽은 원판 테 너머로 더 내려와 있음"""
    a, b, k, n = RW / 2 + g, RD / 2 + g, KEY + 0.41 * RND, RND
    side = [((a, b - n), (1, 0)), ((a, -b + n), (1, 0)), ((-a, b - n), (-1, 0)), ((-a, -b + k), (-1, 0)), ((a - n, b), (0, 1)), ((-a + n, b), (0, 1)), ((a - n, -b), (0, -1)), ((-a + k, -b), (0, -1))]
    out = []
    for (x, z), (nx, nz) in side:
        lo = QS if x > 0 and abs(nx) else QF if nz > 0 else QL
        for h in (max(lo, q), QT):
            out.append(((AC + x) * WV + np.array([0, 0, z]) + h * U, -(nx * WV + nz * np.array([0, 0, 1.0])), GAP_A - 3 * g if nx > 0 else GAP_R if nx < 0 else GAP_R - 2 * g))
    for h in RO_Q:                                    # 굴림대: 안 구르고 미끄러지는 나쁜 경우로 쳐서 다른 자리와 같은 마찰
        out += [((AC - a) * WV + np.array([0, 0, RO_Z - ZC + z]) + h * U, WV, 0.0) for z in (-RO_T / 2, RO_T / 2)]
    return out


def rub(th, way, g=0.0):
    """원판이 막대 발에 스치는 쪽(막대가 끌리는 방향), 닿는 점, 1도에 막대가 가는 양"""
    p, _ = con(th, g)
    h = 0.01
    dq = (foot_q(th + way * h) - foot_q(th)) / h
    v = way * DEG * np.array([0.0, -p[2], p[1]])
    v = v - (v @ U) * U
    return v / max(np.linalg.norm(v), 1e-12), p, dq


RISE = [(th, 1) for th in range(2, 180, 8)] + [(-th, -1) for th in range(2, 180, 8)]      # 막대가 오르는 반 바퀴(바로 돌릴 때, 거꾸로 돌릴 때)


def rod_lock(g=0.0):
    """원판이 막대를 밀어 올릴 때 막대가 안내에서 잠기기 시작하는 마찰의 최소 (값, 자리): 막대가 오르는 온 길을 0.5도마다, 두 방향. g: 막대·안내·원판의 윤곽이 모두 둘레로 통통한 양(틈은 2 g 만큼 달라짐)"""
    best = (9.0, "")
    for way in (1, -1):
        for a in np.arange(0.5, 180.0, 0.5):
            th = way * float(a)
            t, p, _ = rub(th, way, g)
            q = float(p @ U)
            C = X.Contacts(rod_points(q, g), load=(-U, rod_cg(q)), slide=U)
            v = X.first_lock(lambda m: C.spare(m, [(U + m * t, p)]) > 0)       # noqa: B023
            best = min(best, (v, f"{'바로' if way > 0 else '거꾸로'} {a:g}도"))
    return best


def tip_lock():
    """손으로 막대 끝을 당기거나 밀 때(곧게, 15도 비스듬히) 잠기기 시작하는 마찰"""
    out = {}
    for q in (Q_LO, Q_HI):
        for s, nm in ((1, "당김"), (-1, "누름")):
            C = X.Contacts(rod_points(q), load=(-s * U, rod_cg(q)), slide=s * U)
            h = X.pushes(AC * WV + (q + LEN - 2.0) * U, AC * WV + (q + LEN) * U, s * U)
            out.update({f"{nm} {k}": v for k, v in C.lock(h).items()})
    return out


def slide_down():
    """막대가 제 무게만으로 내려올 수 있는 가장 큰 마찰(올라간 자리부터 내려온 자리까지)"""
    w, best = mass("막대")[0], 9.0
    for q in np.linspace(Q_LO, Q_HI, 7):
        C = X.Contacts(rod_points(q), load=(U, rod_cg(q)), slide=-U)
        best = min(best, X.first_lock(lambda m: C.spare(m, [((0.0, -w, 0.0), rod_cg(q))]) > 0))      # noqa: B023
    return best


def roll_down(g=0.0):
    """막대가 굴림대 둘에 얹혀 제 무게로 내려올 때: 비탈을 따라 내리는 힘 / 굴림대가 꼬치에 비벼지며 막는 힘 {마찰: 배}. 온 길의 가장 작은 값, 막대는 가볍게(벽 4겹에 속 15퍼센트), 굴림대는 무겁게(꽉 찬 것으로). g: 굴림대가 둘레로 통통한 양"""
    w, wr, best = mass("막대")[0], roller_make().volume() * RHO * G9, 0.0
    for q in np.linspace(Q_LO, Q_HI, 23):
        k = (float(rod_cg(q) @ U) - RO_Q[0]) / (RO_Q[1] - RO_Q[0])       # 무게 중심이 두 굴림대 사이 어디인가
        assert 0.0 < k < 1.0
        best = max(best, sum(np.linalg.norm(-w * CB * p * WV + np.array([0.0, -wr, 0.0])) for p in (1 - k, k)))
    return {m: w * SB * (RO_R + g) / (m * K.TURN_D / 2 * best) for m in (0.2, 0.3, 0.5, 0.77)}


def fast():
    """막대가 원판에서 안 떨어지는 가장 빠른 돌림(1초에 도는 바퀴 수) {마찰: 값}"""
    a = np.radians(np.arange(0, 360, 1.0))
    q = np.array([foot_q(t) for t in np.degrees(a)])
    acc = (np.roll(q, -1) - 2 * q + np.roll(q, 1)) / math.radians(1.0) ** 2
    down = -acc.min()                                 # 1초에 1 라디안으로 돌 때 가장 빨리 물러나는 빠르기의 변화 mm/s2
    return {m: math.sqrt(max(9810.0 * (SB - m * CB), 0.0) / down) / (2 * math.pi) for m in (0.2, 0.5, 0.77)}


def foot_force(th, way, m, tip):
    """막대 끝에 tip N(안내를 따라 아래로)이 걸린 채 천천히 올릴 때 원판이 발을 미는 힘(수직 몫 N, 축 좌표의 힘과 자리)"""
    t, p, _ = rub(th, way)
    q, w = float(p @ U), mass("막대")[0]
    C = X.Contacts(rod_points(q), load=(-U, rod_cg(q)), slide=U)
    ld = [((0.0, -w, 0.0), rod_cg(q)), (-tip * U, AC * WV + np.array([0, 0, RD / 2]) + (q + LEN) * U)]
    f = lambda N: C.spare(m, [*ld, (N * (U + m * t), p)]) >= 0                 # noqa: E731
    lo, hi = 0.0, 1.0
    while not f(hi):
        hi *= 2
        if hi > 1e5:
            return math.inf, None, p
    for _ in range(25):
        c = (lo + hi) / 2
        lo, hi = (lo, c) if f(c) else (c, hi)
    return hi, -hi * (U + m * t), p


JR = X.Journal((X_L0, X_L1), (X_R0, X_R1 - MOUTH), (SR * math.sqrt(2),) * 2, HUB_R, NOSE_R)      # 납작한 면의 두 모서리나 뾰족한 천장에 걸쳐 닿으면 마찰이 1.41배
HANDS = X.pushes((RH, 0, KN1 - 7.5), (RH, 0, KN1), (0, 1, 0))


def crank_need():
    """막대 끝에 1 N 을 달고 돌리는 손 힘 {마찰: {경우: N}}: 오르는 자리마다 가장 나쁜 것"""
    out, wd = {}, mass("원판")[0] * 2.5                 # 원판과 손잡이 축의 무게를 함께(넉넉히)
    for m in X.MUS:
        best = {}
        for th, way in RISE[::2]:
            N, f, p = foot_force(th, way, m, 1.0)
            v = X.turn_need(JR, m, HANDS, loads=[(JZ(f), JZ(p)), (JZ((0, -wd, 0)), (0, 0, 5.0))]) if f is not None else {"막대가 잠김": math.inf}
            for k, x in v.items():
                best[k] = max(best.get(k, 0.0), x)
        out[m] = best
    return out


def held():
    """막대를 손으로 50 N 까지 누른 채 손잡이를 억지로 돌릴 때 {마찰: (원판이 받는 힘 N, 원판에 걸리는 돌림힘 N mm)}(손잡이의 50 N 이 낼 수 있는 만큼까지)"""
    out = {}
    for m in (0.2, 0.3, 0.5):
        best = (0.0, 0.0)
        for th, way in RISE[::2]:
            N, f, p = foot_force(th, way, m, X.HOLD)
            T = abs(p[1] * f[2] - p[2] * f[1])
            k = min(1.0, X.HOLD * (RH + SR) / T)
            best = max(best, (N * k * math.hypot(1, m), T * k))
        out[m] = best
    return out


# ═════════════════ 정확도와 놀음 ═════════════════
def support(th, al=AL, d=(0.0, 0.0, 0.0)):
    """원판이 al 도로 기울고 d 만큼 밀렸을 때 막대 발의 q"""
    n = -np.array([math.cos(al * DEG), -math.sin(al * DEG) * math.cos(th * DEG), -math.sin(al * DEG) * math.sin(th * DEG)])
    c = float(n @ U)
    s = math.sqrt(1 - c * c)
    return max((W / 2 - CH) * c + R * s, W / 2 * c + (R - CH) * s) + float(np.array(d) @ U)


D_TILT = math.degrees(math.atan(0.4 / (HUB_X + W / 2)))      # 원판이 축 위에서 기우는 각
PLAY_X = (ARM0 - X_R1) + (X_R0 - HUB_X)                      # 축이 앞뒤(가로)로 노는 양
PLAY_R = SB_R - SR


def stroke_play():
    """(그린 대로의 걸음, 틈이 가장 나쁘게 겹칠 때의 가장 작은·큰 걸음)"""
    f = lambda al: support(180.0, al) - support(0.0, al)                      # noqa: E731
    e = PLAY_X * CB + 2 * PLAY_R + 12.0 * (GAP_R + GAP_A) / (QT - QL)       # 끝은 막대가 안내에서 기울 때(닿는 자리가 가운데에서 6 mm 까지 비켜남)
    return f(AL), f(AL - D_TILT) - e, f(AL + D_TILT) + e


def touch_solid():
    """실제 입체로: 셈한 자리에서 막대와 원판 사이의 틈의 최대, 0.1 mm 더 내리면 겹치는 부피의 최소, 발 모서리까지 남은 거리의 최소"""
    far, bite = 0.0, 9e9
    for th in range(0, 360, 10):
        q, m = foot_q(th), spin(disc_local(), th)
        far = max(far, X.gap_of(rod_asm(q), m))
        bite = min(bite, X.hit(rod_asm(q - 0.1), m))
    return far, bite, foot_edge()


def foot_edge():
    """닿는 자리가 발(막대 단면)의 가장자리에서 떨어진 거리의 최소: 막대가 안내에서 놀고, 원판이 틈만큼 기울고, 축이 가로·둘레로 밀린 것을 모두 겹침(5도마다)"""
    best = 99.0
    gs = [affinity.translate(rod_sec(), AC + da, dz).exterior for da in (-GAP_R, 0.0, GAP_A) for dz in (-GAP_R, 0.0, GAP_R)]
    ins = [Polygon(g) for g in gs]
    for al in (AL - D_TILT, AL, AL + D_TILT):
        ca, sa = math.cos(al * DEG), math.sin(al * DEG)
        for th in range(0, 360, 5):
            n = -np.array([ca, -sa * math.cos(th * DEG), -sa * math.sin(th * DEG)])
            e = U - float(n @ U) * n
            e = e / np.linalg.norm(e)
            p0 = max(((W / 2 - CH) * n + R * e, W / 2 * n + (R - CH) * e), key=lambda p: float(p @ U))
            for dx in (-(ARM0 - X_R1), 0.0, X_R0 - HUB_X):
                for k in range(8):
                    p = p0 + np.array([dx, PLAY_R * math.cos(k * math.pi / 4), PLAY_R * math.sin(k * math.pi / 4)])
                    c = Point(p @ WV, p[2])
                    best = min(best, *(g.distance(c) * (1 if q.contains(c) else -1) for g, q in zip(gs, ins)))
    return best


def loose():
    """원판이 틈만큼 밀리고 기울었을 때 통·안내·덮개까지의 가장 작은 틈, 막대가 안내에서 놀 때 덮개·받침까지"""
    S, best = statics(), (9.0, "")
    ds = [(x, PLAY_R * y, PLAY_R * z) for x in (-(ARM0 - X_R1) - 0.4, X_R0 - HUB_X) for y, z in ((0.7, 0.7), (-0.7, 0.7), (0.7, -0.7), (-0.7, -0.7))]
    for th in range(0, 360, 20):
        for tilt in (-D_TILT, 0.0, D_TILT):
            m0 = disc_local().rotate((0.0, 0.0, tilt))
            for d in ds:
                m = spin(m0, th, d)
                for nm in ("안내", "덮개", "막대 꼬치") + (("받침",) if d[0] < 0 else ()):
                    g = X.gap_of(m, S[nm], best[0])
                    if g < best[0]:
                        best = (g, nm)
    return best


# ═════════════════ 끼임 ═════════════════
CAGE_H = 0.5


def cage(cover=True, r=4.4):
    """통 안에 손가락이 닿는가: 안 움직이는 입체들을 0.5 mm 칸으로 나누고, 지름 10 손가락 끝(살이 0.3 눌리고 뽑기 오차로 틈이 0.6 넓어질 것까지 쳐서 반지름 r = 4.4 인 공. 3.75 는 다 눌린 가는 손가락)의 가운데가 밖에서부터 이어져 갈 수 있는 자리를 모두 찾음. 베어링과 안내의 구멍은 축과 막대가 늘 채우고 있음.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 움직이는 부품의 칸 수, 통 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수)"""
    import shapely
    lo, n = np.array([O[0] - 30, O[1] - 42, -1.0]), np.array([124, 190, 150])
    xs, ys, zs = (lo[i] + CAGE_H * (np.arange(n[i]) + 0.5) for i in range(3))
    XX, YY = np.meshgrid(xs, ys, indexing="ij")

    def vox(ms):
        V = np.zeros(n, bool)
        for m in ms:
            b = m.bounding_box()
            for k in np.nonzero((zs > b[2]) & (zs < b[5]))[0]:
                g = K.D.man_slice(m, float(zs[k]))
                if not g.is_empty:
                    V[:, :, k] |= shapely.contains_xy(g, XX, YY)
        return V

    def fat(V, r):
        q = int(math.ceil(r / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        B = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r * r
        sh, ax_ = [int(a + 2 * q + (a % 2)) for a in n], (0, 1, 2)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * np.fft.rfftn(B.astype(np.float32), sh, ax_), sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    S = statics()
    free = ~fat(vox([S[k] for k in ("뒤판", "받침", "안내", "막대 꼬치", "덮개 꼬치") + (("덮개",) if cover else ())] + [ax(circ(SR), X_L0, X_L1).translate(tuple(C3)), ax(circ(SR), X_R0, X_R1).translate(tuple(C3)), gd(affinity.translate(rod_sec(), AC, ZC), Q_HI + 1.5, QT + TIP)]), r)
    A = np.zeros(n, bool)
    A[0], A[-1], A[:, 0], A[:, -1], A[:, :, -1] = True, True, True, True, True
    A &= free
    was = -1
    while A.sum() != was:
        was = A.sum()
        for i in range(3):
            for d in (1, -1):
                P, Q = np.moveaxis(A, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                for k in range(1, len(P)):
                    P[k] |= P[k - 1] & Q[k]
    q = (XX - O[0]) * U[0] + (YY - O[1]) * U[1]
    mv = vox([m for th in range(0, 360, 15) for m in (lambda v: (v["원판"], v["허브 꼬치"]))(movers(th))])
    rod = vox([rod_asm(foot_q(th)) for th in (0, 45, 90, 135, 180)]) & (q < QL + 4)[:, :, None]
    ins = A[(xs > O[0] + BX0) & (xs < O[0] + BX1)][:, (ys > O[1] + BY0) & (ys < O[1] + BY1)][:, :, zs < ZF].sum()
    return int(((mv | rod) & fat(A, 5.0)).sum()), int(ins), int(A.sum())


def roller_hidden(r=3.75):
    """굴림대의 겉에 지름 7.5 공을 대어 보아 안내와 막대에 안 걸리고 닿는 자리의 수와 본 자리 수"""
    S, free, n = statics(), 0, 0
    ball = mf.Manifold.sphere(r, 24)
    for q in (Q_LO, Q_HI):
        near = [S["안내"], rod_asm(q)]
        for i in (1, 2):
            c = np.array([*aq(RO_A - K.TURN_ALLOW / 2, RO_Q[i - 1]), RO_Z])
            for a in np.radians(range(0, 360, 10)):
                e = np.array([math.cos(a), math.sin(a), 0.0])
                pts = [(RO_R * e + np.array([0, 0, z]), e) for z in (-RO_T / 2, 0.0, RO_T / 2)] + [(h * e + np.array([0, 0, k * RO_T / 2]), np.array([0, 0, float(k)])) for h in (5.0, 7.5, RO_R) for k in (-1, 1)]
                for p, m0 in pts:                                 # 둘레와 두 옆면의 점, 거기서 바깥 방향
                    n += 1
                    b = ball.translate(tuple(c + p + (r + 0.02) * m0))
                    free += not any(X.hit(b, m) >= 0.5 for m in near)
    return free, n


def far_crank():
    """손잡이(도는 팔과 자루)와 다른 부품 사이: 코(둥글어서 다가오지 않음)를 뺀 모든 것까지의 가장 가까운 거리. 가장 굵게 눌린 손가락(12 mm)보다 늘 멀면 끼일 수 없음"""
    S = statics()
    cut = mf.Manifold.cube((200, 400, 200)).translate((O[0] + ARM0 - 0.01, -200, -100))
    nose = K.prism(box(K.BOARD_X[1] - 0.5, O[1] - 30, 200, O[1] + 30), -1, 99)
    o = {k: (m - nose if k == "받침" else m) for k, m in S.items() if not k.startswith("꼬치")}
    best = (40.0, "")
    for th in range(0, 360, 10):
        m = spin(crank_local(), th) ^ cut
        for k, v in o.items():
            g = X.gap_of(m, v, best[0])
            if g < best[0]:
                best = (g, k)
    return best


def end_bodies(e):
    """축을 따라 본 것(가로 = 앞뒤, 세로 = 위아래의 반대가 아니라 축 좌표의 y, z)"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    arm = unary_union([box(-RH, -SR, 0, FLAT), circ(SR).intersection(box(-12, -12, 12, FLAT)), affinity.translate(d_sec(SR, FLAT), -RH, 0)])
    return {"손잡이": ("C", fat(arm), 60.0), "코": ("fix", fat(circ(NOSE_R)), 40.0)}


def rod_bodies(e):
    """안내의 앞에서 본 것(가로 = a, 세로 = q): 막대, 안내의 두 벽, 받침 홈. 안내 아래(통 속)는 cage 가 손가락이 못 들어감을 보이는 자리라 벽과 막대를 아래로 이어 놓고 바닥을 막음"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    w = RW / 2 + GAP_R
    return {"막대": ("R", fat(box(AC - RW / 2, -60, AC + RW / 2, LEN)), ZC + RD / 2), "안내 왼쪽 벽과 받침 홈": ("fix", fat(unary_union([box(GA0, -100, GA1, -62.5), box(GA0, -100, AC - w, QT), box(GA0 - 9, -100, GA0, QT - 2), box(GH0, QH, GA0, QT)])), GZ1), "안내 오른쪽 벽과 받침 홈": ("fix", fat(unary_union([box(AC + RW / 2 + GAP_A, -100, GA1, QT), box(GA1, -100, GA1 + 9, QT - 2)])), GZ1)}


def side_bodies_(e):
    """안내를 옆에서 본 것(가로 = 앞뒤, 세로 = q): 막대, 안내의 앞 벽과 뒤 벽, 받침판, 뒤판"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    w = RD / 2 + GAP_R
    return {"막대": ("R", fat(box(ZC - RD / 2, -60, ZC + RD / 2, LEN)), 60.0), "안내 앞 벽": ("fix", fat(box(ZC + w, -100, GZ1, QT)), 60.0), "안내 뒤 벽과 받침판": ("fix", fat(unary_union([box(0, -100, GZ1, -62.5), box(0, -100, ZC - w, QT), box(0, QT - 2, Z_REC, 140)])), 60.0),
            "뒤판": ("fix", fat(box(-6, 138, 0, 170)), 60.0)}


@lru_cache(None)
def nip(which):
    if which == 0:
        paths = [X.Path("손잡이를 돌림", lambda t, e: {"C": (t, (0, 0))}, 0, 360, "loop", hand=[("C", (-RH - SR, 0.0))], same="베어링 속에서 그냥 돎")]
        return X.Pinch(end_bodies, paths, plays={"C": lambda e: [(0, PLAY_R, 0), (0, -PLAY_R, 0), (0, 0, PLAY_R), (0, 0, -PLAY_R)]})
    ry = 1 if which == 2 else 0
    g = GAP_R
    h = g if ry else GAP_A                            # 오른쪽 벽까지는 더 넓음
    lean = math.degrees(math.atan((g + h) / (QT - QL)))
    # 원판은 막대를 밀기만 하고 끌어내리지 못함: 손잡이의 힘은 오르는 반 바퀴에만(거꾸로 돌려도 같은 길). 내려올 때는 제 무게(0.2 뉴턴)뿐이고, 손으로 10 뉴턴에 누르며 내리는 둘째 길이 더 셈
    paths = [X.Path("손잡이를 돌려 막대를 올림", lambda t, e: {"R": (0.0, (0, foot_q(t) + e)), "손": (t, (500, 0))}, 0, 180, "oneway", hand=[("손", (RH + SR, 0.0))]),
             X.Path("막대를 손으로 들었다 놓음", lambda t, e: {"R": (0.0, (0, t)), "손": (0.0, (500, 0))}, Q_LO, Q_HI + 3.0, "swing", same="안내를 따라 그냥 미끄러짐")]
    return X.Pinch(side_bodies_ if ry else rod_bodies, paths, plays={"R": [(0, h, 0), (0, -g, 0), (lean, 0, 0), (-lean, 0, 0)]})


# ═════════════════ 응력 ═════════════════
def vm(g, M, T=0.0):
    """단면 g(벽만)의 굽힘 M 과 비틀림 T 를 합친 응력"""
    s, a = M / X.zmod_worst(X.shell(g)), g.buffer(-X.SKIN / 2).area
    return math.hypot(s, math.sqrt(3) * T / (2 * a * X.SKIN))


def fe_crank(k):
    """손잡이의 팔과 두 모서리를 위에서 본 평면으로(베어링 바로 밖에서 붙듦): 손잡이 끝을 축을 따라, 또는 팔을 따라 밀 때"""
    f = [(-X.HOLD, 0.0), (0.0, X.HOLD)][k]
    return X.plane_fe(crank_plan().intersection(box(32, -99, 99, 99)), [("edge", (KN1, -RH), f, 3.0)], [(box(30, -12, 35, 12), 1, 1)], SR + FLAT, near=1.5, cells=300)


def roll_load():
    """막대 끝을 왼쪽으로 50 N 으로 밀 때(가장 올라간 자리, 아래 굴림대를 받침점으로 한 지레) 위 굴림대가 받는 힘"""
    return X.HOLD * (Q_HI + LEN - RO_Q[0]) / (RO_Q[1] - RO_Q[0])


def fe_guide(k):
    """안내를 위에서 본 단면(가로 = a, 세로 = 앞뒤): 막대 끝을 50 N 으로 밀 때 눈금 창 위의 온전한 테가 다 받는 힘(지레로 커진 것). 왼쪽 벽은 굴림대 홈으로 트이고 굴림대 집이 다시 이음"""
    F = X.HOLD * (Q_HI + LEN - QS) / (QT - QS)
    hold = [(unary_union([box(GA0 - 9, 0, GA0 - 0.5, DV_Z0 + DV_H + 0.5), box(GA1 + 0.5, 0, GA1 + 9, DV_Z0 + DV_H + 0.5)]), 1, 1)]
    w, v, d, f = RW / 2 + GAP_R, RW / 2 + GAP_A, RD / 2 + GAP_R, roll_load() / 2
    ld = [[("edge", (AC + v - 2.5, ZC + d), (0.0, F), 1.5)], [("edge", (AC - w + 2.5, ZC + d), (0.0, F), 1.5)], [("edge", (AC + v, ZC + d - 3.0), (F, 0.0), 1.5)], [("edge", (AC - w, ZC + d - 3.0), (-F, 0.0), 1.5)],
          [("edge", (RO_A, RO_Z + s * (RO_S / 2 + RO_WS)), (-f, 0.0), K.FIT_D / 2) for s in (-1, 1)]][k]
    return X.plane_fe(ring_sec(), ld, hold, QT - WIN_Q1, near=2.0, cells=1600)


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    hd = max(held().values())
    out = [("손잡이 축(코 끝에서, 굽힘과 비틀림)", vm(d_sec(SR, FLAT), H * (KN1 - X_R1 + MOUTH), H * (RH + SR)), X.LIM_P)]
    out.append(("손잡이 팔 뿌리(둘레로 밀 때)", vm(box(0, 0, ARM1 - ARM0, SR + FLAT), H * (RH - SR), H * (KN1 - (ARM0 + ARM1) / 2)), X.LIM_P))
    out.append(("손잡이 자루 뿌리", vm(d_sec(SR, FLAT), H * (KN1 - ARM1), 0.0), X.LIM_P))
    g = X.shell(d_sec(SR, FLAT).intersection(box(PIN_Y + PIN_GR, -12, 12, 12)))
    M, dp = H * (KN1 - X_R1 + MOUTH) * (PIN_X - X_L0) / (X_R1 - MOUTH - X_L0), 2 * math.sqrt((PIN_D + 0.2) / PIN_GR)
    out.append((f"축 옆의 꼬치 홈(응력이 모이는 배 굽힘 {1 + dp:.1f}, 비틀림 {1 + dp / 2:.1f})", math.hypot((1 + dp) * M / X.zmod_worst(g), (1 + dp / 2) * math.sqrt(3) * hd[1] / (2 * d_sec(SR, FLAT).intersection(box(PIN_Y + PIN_GR, -12, 12, 12)).buffer(-X.SKIN / 2).area * X.SKIN)), X.LIM_P))
    out.append(("원판(막대를 50 뉴턴으로 누른 채 돌릴 때 허브 둘레)", X.beta_post(hd[0] * (R - HUB_R) * CA, HUB_R, W), X.LIM_P))
    w = abs(hd[1]) / (2 * FLAT)
    out.append(("축의 납작한 면이 받는 눌림", 2 * w / (HUB_X * FLAT), X.LIM_P))
    out.append(("막대의 홈 옆 살(당길 때)", X.HOLD * 3.0 / (2 * X.shell(box(0, 0, (RW - 2 * SLOT_HW) / 2, RD)).area), X.LIM_X))
    M2 = max(H * (Q_HI + LEN - RO_Q[1]), hd[0] * (RO_Q[0] - Q_LO) * 0.5 + hd[0] * 9.0)      # 위 굴림대에서, 아래 굴림대에서
    out.append(("막대(안내 끝에서 굽힘)", 1.5 * M2 / X.zmod_worst(X.shell(rod_sec())), X.LIM_X))
    out.append(("막대 꼬치(막대를 당길 때)", X.skewer(H, RD + 2 * GAP_R, d, "두 끝"), X.LIM_SK))
    fr = roll_load()
    out.append(("굴림대 꼬치(막대 끝을 왼쪽으로 밀 때)", X.skewer(fr, RO_S + RO_WS, d, "두 끝"), X.LIM_SK))
    ri = K.TURN_D / 2
    out.append(("굴림대(막대와 꼬치 사이에서 눌릴 때)", fr * (RO_R + ri) / 2 / math.pi / X.slab(RO_T, RO_R - ri), X.LIM_P))
    cor = X.shell(cor_sec())
    out.append(("안내의 아래로 내려온 귀퉁이 벽(원판이 막대를 옆으로 끌 때)", 1.5 * 0.5 * hd[0] * (QL - QS) / X.zmod_axis(cor, 0.0), X.LIM_X))
    out.append(("굴림대 꼬치가 구멍 벽을 누름", fr / 2 / (min(RO_WS, 2 * X.WALL) * d), X.LIM_X))
    out.append(("덮개 꼬치(덮개를 밀어 올릴 때)", X.skewer(H, 3.6, d, "외팔"), X.LIM_SK))
    side = H * (KN1 - X_L0) / (X_R1 - MOUTH - X_L0)      # 손잡이를 옆으로 밀 때 오른쪽 베어링이 받는 힘(왼쪽은 이보다 작음)
    bs = X.shell(unary_union([box(BX1 + TW - 0.1, -POST_HY, 28.5, POST_HY), box(BX1, BY0 - TW, BX1 + TW, BY1 + 3)]))
    out.append(("오른쪽 베어링 받침 뿌리(위아래로)", 1.5 * side * (ZC - Z_BP) / X.zmod_axis(bs, 0.0), X.LIM_X))
    ls = X.shell(unary_union([box(X_L0, -POST_HY, BX0 - TW + 0.1, POST_HY), box(BX0 - TW, BY0 - TW, BX0, 5.0)]))
    out.append(("왼쪽 베어링 받침 뿌리(위아래로)", 1.5 * (side - H) * (ZC - Z_BP) / X.zmod_axis(ls, 0.0), X.LIM_X))
    tube_ = X.shell(unary_union([box(BX0 - TW, BY0 - TW, BX0, 5.0), box(BX1, BY0 - TW, BX1 + TW, BY1 + 3), box(BX0 - TW, BY0 - TW, BX1 + TW, BY0)]))
    out.append(("통의 뿌리(축을 따라 밀 때)", 1.5 * H * (ZC + RH + SR - Z_BP) / X.zmod_axis(tube_, 90.0), X.LIM_X))
    out.append(("받침판(베어링 받침 둘레)", H * (ZC + RH + SR) / 2 / X.slab(38.0, Z_BP), X.LIM_P))
    tip = H * (ZC + RD / 2 - Z_BP)
    out.append(("받침판(안내 둘레)", tip / 2 / X.slab(35.0, Z_BP), X.LIM_P))
    F = H * (Q_HI + LEN - Q_DV) / (QT - Q_DV) / 2 + tip / (GA1 - GA0 + DV_A)
    out.append(("받침 홈의 턱", 1.5 * F * DV_H / 2 / X.slab(15.0, DV_H), X.LIM_X))
    bar = (CV_TOP - BY0) / 4 + 0.5
    out.append(("덮개의 살(가운데를 누를 때)", H * bar / 8 / (BAR * CV_T ** 2 / 6), X.LIM_P))
    out.append(("덮개의 살(옆으로 밀 때)", H * bar / 8 / (CV_T * BAR ** 2 / 6), X.LIM_P))
    out.append(("덮개 홈의 턱(덮개를 당길 때)", 1.5 * (H / 2) * 3.0 / X.slab(20.0, 2.0), X.LIM_X))
    return out


# ═════════════════ 그 밖의 셈 ═════════════════
def pull():
    """받침 꼬치가 뽑히는 힘"""
    knob = [tuple(C3 + np.array([x, *(v)])) for t in range(0, 360, 15) for s in (-SR, SR) for v in [((-RH - s) * math.cos(t * DEG), (-RH - s) * math.sin(t * DEG))] for x in (ARM0, KN1)]
    tip = [tuple(C3 + (AC + a) * WV + (q + LEN) * U + np.array([0, 0, z])) for q in (Q_LO, Q_HI) for a in (-RW / 2, RW / 2) for z in (-RD / 2, RD / 2)]
    cov = [(O[0] + x, O[1] + y, ZF + CV_T) for x in (BX0 - 3, BX1 + 3) for y in (BY0, CV_TOP)]
    gd_ = [(*aq(a, QT), GZ1) for a in (GA0, GA1)] + [(*aq(GH0, q), RO_Z + RO_S / 2 + RO_WS) for q in (QH, QT)]
    return X.anchor_pull(Polygon(FOOT), [K.hole(h) for h in (*H_B, H_G, H_C)], {"손잡이": knob, "막대 끝": tip, "덮개": cov, "안내": gd_})


def to_axis(m):
    """축이 z 가 되게 돌려 놓은 입체(손잡이의 손가락 자리를 잴 때)"""
    return m.translate(tuple(-C3)).transform([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])


def finger():
    o, best = {k: to_axis(m) for k, m in statics().items() if not k.startswith("꼬치")}, (40.0, "")
    for th in range(0, 360, 30):
        c = (-RH * math.cos(th * DEG), -RH * math.sin(th * DEG))
        best = min(best, X.finger_gap(c, SR, KN1, {**o, "막대": to_axis(rod_asm(foot_q(th)))}))
    return best


def over():
    S = statics()
    S = {k: m for k, m in S.items() if k != "바닥판"}
    base = {"바닥판": statics()["바닥판"]}
    a = X.overlap(S, movers, list(range(0, 360, 5)))
    b = X.overlap(base, lambda th: {**movers(th), "받침": S["받침"]}, list(range(0, 360, 30)))
    return a, b


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S, M = statics(), movers(0.0)
    unit = M["원판"] + M["손잡이 축"] + M["허브 꼬치"]
    return {"막대를 위로": X.first_stop(rod_asm(Q_HI), [S["막대 꼬치"]], tuple(U), 6.0),
            "손잡이 축을 오른쪽으로": X.first_stop(unit, [S["받침"]], (1, 0, 0)), "손잡이 축을 왼쪽으로": X.first_stop(unit, [S["받침"]], (-1, 0, 0)),
            "덮개를 위로": X.first_stop(S["덮개"], [S["덮개 꼬치"]], (0, 1, 0)), "덮개를 앞으로": X.first_stop(S["덮개"], [S["받침"]], (0, 0, 1)),
            "안내를 위로": X.first_stop(S["안내"], [S["막대 꼬치"]], tuple(U)), "안내를 앞으로": X.first_stop(S["안내"], [S["받침"]], (0, 0, 1)), "축에서 원판을 왼쪽으로": X.first_stop(M["원판"], [M["허브 꼬치"]], (-1, 0, 0)), "원판이 축에서 헛돎": twist()}


def twist():
    """축은 그대로 두고 원판만 돌릴 때: 처음 닿는 자리(테에서 mm)와 거기서 1도 더 돌렸을 때 막힌 부피"""
    a, c = disc_local(), crank_local()
    for t in np.arange(0.0, 8.0, 0.1):
        if X.hit(a.rotate((float(t), 0, 0)), c) > 1e-3:
            return math.radians(t) * HUB_R, X.hit(a.rotate((float(t) + 1.0, 0, 0)), c)
    return 9.0, 0.0


def wrong():
    """틀리게 끼울 때 막히는 부피: 막대를 반 바퀴 돌려 끼움, 원판을 반 바퀴 돌려 축에 끼움, 거꾸로 선 막대에 꼬치"""
    S = statics()
    q = foot_q(0.0)
    c = C3 + AC * WV
    turn = tf(rod_make(), WV, (0, 0, -1), U, c + q * U)
    flip = tf(rod_make(), WV, (0, 0, 1), -U, c + (q + LEN) * U)
    turn2 = lambda m, x, y: m.translate((-x, -y, 0)).rotate((0, 0, 180)).translate((x, y, 0))      # noqa: E731
    gx, gy = aq((GA0 + GA1) / 2, (QS + QT) / 2)
    cu, gu = turn2(S["덮개"], O[0] + (BX0 + BX1) / 2, O[1] + (BY0 - TW + 0.4 + CV_TOP) / 2), turn2(S["안내"], gx, gy)
    more = {"원판의 허브를 왼쪽으로": X.hit(disc_local().rotate((0, 0, 180)).translate(tuple(C3)), S["받침"]), "덮개를 위아래로 뒤집어": X.hit(cu, S["받침"]) + X.hit(cu, S["안내"]), "안내를 위아래로 뒤집어(막대 꼬치가 안 들어감)": X.hit(gu, S["막대 꼬치"])}
    return {**more, "막대를 앞뒤로 돌려 끼움": X.hit(turn, S["안내"]), "막대를 위아래로 뒤집어 끼움": X.hit(flip, S["막대 꼬치"]) + X.hit(flip, S["안내"]), "원판을 반 바퀴 돌려 축에 끼움": X.hit(disc_local().rotate((180, 0, 0)), crank_local())}


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S, M = statics(), movers(0.0)
    todo = [(f"꼬치 {h}", S[f"꼬치 {h}"], (0, 0, 1), 20.0) for h in H_B]
    todo += [("원판", M["원판"], (0, 0, 1), 70.0), ("손잡이 축", M["손잡이 축"], (1, 0, 0), 75.0), ("허브 꼬치", M["허브 꼬치"], (0, 0, 1), 60.0)]
    todo += [("안내", S["안내"], tuple(U), 90.0)]
    for i, h in ((1, QT - RO_Q[0] + 15.0), (2, QT - RO_Q[1] + 15.0)):      # 굴림대는 안내의 위 끝으로 홈에 넣고 앞에서 꼬치
        todo += [(f"굴림대 {i}", S[f"굴림대 {i}"], tuple(U), h), (f"굴림대 꼬치 {i}", S[f"굴림대 꼬치 {i}"], (0, 0, 1), 30.0)]
    todo += [("막대", rod_asm(Q_LO + 0.02), tuple(U), 95.0), ("막대 꼬치", S["막대 꼬치"], (0, 0, 1), 70.0), ("덮개", S["덮개"], (0, 1, 0), 60.0), ("덮개 꼬치", S["덮개 꼬치"], (0, 0, 1), 70.0)]
    return X.assembly([S["뒤판"], S["받침"]], todo)


EYE = X.model_eye((0.3, 1.9, 5.6), (0.30, 1.30, 0.25), C3, K.UNIT)


def seen():
    """원본에서 보이는 것: 원판 앞쪽 테, 막대 발이 테에 닿는 자리(발의 앞 모서리와 그 앞의 테), 눈금과 기준선"""
    def rim(th):
        q = [np.array(E_D[0], float) * (R + 0.05) * math.cos(a) + np.array(E_D[1], float) * (R + 0.05) * math.sin(a) for a in np.radians(np.arange(0, 360, 6))]
        c, s = math.cos(th * DEG), math.sin(th * DEG)
        w = [np.array([v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]]) for v in q]
        return [C3 + v for v in w if v[2] > 0.35 * R]

    def foot(th):
        q = foot_q(th)
        return [C3 + (AC + a) * WV + np.array([0, 0, RD / 2 + 0.05]) + (q + h) * U for a in np.arange(-7, 7.1, 2) for h in (0.5, 2.0, 3.5)]

    def mark(th):
        q = foot_q(th)
        r_ = [C3 + (AC + a) * WV + np.array([0, 0, RD / 2 + 0.05]) + s * U for a in (-4, -2, 0, 2, 4) for s in np.arange(QREF - 5, QREF + 5.1, 2.0)]
        return r_ + [np.array([*aq(AC + s * a, QREF + 1.5), GZ1 + 0.05]) for s in (-1, 1) for a in (7.5, 9.5)]
    al = lambda th: [m for k, m in {**statics(), **movers(th)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"흔들리는 원판의 앞쪽 테": rim, "막대 발이 테에 닿는 자리": foot, "막대의 눈금과 안내의 기준선": mark}, al, list(range(0, 360, 15)), EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="272-base.stl", label="받침(판과 통과 베어링이 한 몸)", count=1, make=lambda: flat_make(base_make()), pose="뒤판에 닿는 넓은 면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="272-guide.stl", label="안내(막대가 지나는 네모 관)", count=1, make=lambda: flat_make(guide_make()), pose="눈금 창이 있는 끝을 바닥에 놓고 구멍이 곧게 서게 뽑아요(서포트 없이)"),
    dict(file="272-roller.stl", label="굴림대(막대가 얹혀 구르는 작은 바퀴)", count=2, make=roller_make, pose="넓은 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="272-cover.stl", label="덮개(살창)", count=1, make=cover_make, pose="살창의 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="272-crank.stl", label="손잡이 축(축과 손잡이가 한 몸)", count=1, make=lambda: flat_make(crank_make()), pose="납작한 면을 바닥에 놓고 눕혀서 뽑아요(서포트 없이)"),
    dict(file="272-disc.stl", label="비스듬한 원판(허브와 한 몸)", count=1, make=lambda: flat_make(disc_make()), pose="허브가 없는 넓은 면을 바닥에 놓고 뽑아요. 허브가 비스듬히 서요(서포트 없이)"),
    dict(file="272-rod.stl", label="막대", count=1, make=lambda: flat_make(rod_make()), pose="눈금에서 먼 끝을 바닥에 놓고 세워서 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_G, count=1, use="막대 꼬치(안내를 붙들고, 막대가 빠지지 않게 막아요)", at=[H_G]),
    dict(len=SK_C, count=1, use="덮개 꼬치(덮개가 위로 못 빠지게 막아요)", at=[H_C]),
    dict(len=SK_PIN, count=1, use="허브 꼬치(원판과 손잡이 축을 묶어요)", at=["원판 허브"]),
    dict(len=SK_R, count=2, use="굴림대 꼬치(굴림대가 이 둘레로 돌아요)", at=["안내의 두 굴림대 구멍"] * 2),
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(받침을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
H1, H2 = list(H_B[:5]), list(H_B[5:])
STROKE = Q_HI - Q_LO

GUIDE = dict(
    principle="축에 원판을 비스듬히 끼웠어요. 축을 돌리면 원판의 가장자리가 왼쪽과 오른쪽으로 흔들려요. 그 가장자리에 막대 끝이 기대어 있어요. "
              "가장자리가 막대 쪽으로 오면 막대가 밀려 올라가요. 가장자리가 물러나면 막대가 제 무게로 굴림대 위를 굴러 내려와요. "
              "그래서 축이 한 바퀴 돌 때 막대가 한 번 올라갔다 내려와요. 이렇게 도는 움직임을 오르내리는 움직임으로 바꾸는 부품을 캠이라고 해요. "
              f"원판을 {AL:g}도 기울였더니 막대가 {STROKE:.0f} mm 움직여요. 더 기울이면 더 많이 움직여요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞면에 대요. 통이 오른쪽 아래에 오게 해요. {SK_B} mm 꼬치 {len(H1)}개를 받침 구멍을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"{SK_B} mm 꼬치 {len(H2)}개를 {', '.join(H2)} 구멍에 똑같이 꽂아요. 받침을 살짝 당겨 봐요. 흔들리지 않으면 잘된 거예요.",
        f"비스듬한 원판의 허브(가운데 굵은 통)가 오른쪽을 보게 통 안에 넣어요. 원판 구멍의 납작한 쪽이 앞을 보게 해요. 손잡이 축도 납작한 면이 앞을 보게 들고 오른쪽 구멍에서 끝까지 밀어 넣어요. 손잡이가 아래로 가요. 허브 앞의 작은 구멍에 {SK_PIN} mm 꼬치 1개를 꽂아요. 꼬치가 허브 앞뒤로 똑같이 나오게 해요.",
        f"안내 옆의 튀어나온 상자에 굴림대 2개를 달아요. 눈금 창이 있는 끝에서 좁은 홈으로 굴림대를 넣어요. 먼 쪽 작은 구멍에 {SK_R} mm 꼬치 1개, 가까운 쪽 작은 구멍에 {SK_R} mm 꼬치 1개를 꽂아 하나씩 꿰어요. 굴림대가 가볍게 돌면 안내를 왼쪽 위에서 비스듬히 밀어 내려요. 받침의 두 줄 사이 홈에 안내의 넓은 바닥을 끼워요. 눈금 창이 앞을 보고 위로 가게 해요. 안내가 턱에 닿아 멈출 때까지 밀어요.",
        f"막대를 안내의 위쪽 구멍에 넣어요. 눈금이 앞을 보고, 비스듬히 깎인 모서리가 뒤쪽 아래로 가게 해요. 방향이 틀리면 안 들어가요. {SK_G} mm 꼬치 1개를 안내 앞면의 구멍에 넣고 막대의 긴 홈을 지나 {H_G} 구멍까지 밀어요.",
        f"덮개를 통 위에서 아래로 밀어 내려요. 덮개의 두 옆을 통 앞의 홈에 끼워요. 끝까지 내려가면 {SK_C} mm 꼬치 1개를 덮개 바로 위의 {H_C} 구멍에 꽂아요. 덮개가 위로 안 빠지면 잘된 거예요.",
        f"손잡이를 천천히 돌려요. 살창 안에서 원판 가장자리가 흔들리고 막대가 오르내려요. 안내의 기준선에 맞는 눈금을 읽어요. 눈금 한 칸은 2 mm예요. 한 바퀴에 한 번 {STROKE:.0f} mm를 올라갔다 내려와요. 거꾸로 돌려도 똑같아요. 1초에 두 바퀴보다 빠르게는 돌리지 않아요.",
    ],
    ask=["손잡이를 반 바퀴 돌릴 때마다 눈금을 읽어 보세요. 가장 많이 움직이는 때는 언제인가요?",
         "원판을 더 많이 기울이면 막대는 어떻게 움직일까요? 똑바로 세워 끼우면 어떻게 될까요?"],
    simplify=[
        "모델(책의 기계를 본뜬 3D 설계)에서는 막대 끝이 공이고 원판의 넓은 면에 닿아요. 여기서는 막대 끝이 평평하고 원판의 둘레 모서리에 닿아요. 공으로 하면 플라스틱끼리 비벼질 때 막대가 안내에 끼어 멈춰요. 책의 글에도 막대가 원판의 둘레에 기댄다고 나와요.",
        f"모델의 안내는 {BETA0:g}도 기울어 있어요. 여기서는 {BETA:g}도로 더 세웠어요. 모델의 막대는 안내 속에서 그냥 미끄러져요. 여기서는 막대를 굴림대 2개에 얹었어요. 플라스틱 막대는 가벼워서, 굴러야 제 무게로 잘 내려와요.",
        f"원판의 기운 각 {AL:g}도와 막대가 움직이는 길이 {STROKE:.0f} mm는 모델과 같아요. 막대가 닿는 자리가 달라져서 원판 반지름만 {R0:g} mm에서 {R:.0f} mm로 키웠어요.",
        "모델은 바퀴를 손으로 돌려요. 여기서는 축 끝에 손잡이를 달았어요.",
        "원판 둘레에 통과 살창을 둘렀어요. 원판과 막대 사이에 손가락이 끼이지 않게 하려는 거예요.",
        "모델은 원판이 뒤판의 왼쪽에 있어요. 여기서는 손잡이가 뒤판 밖에서 돌게 오른쪽으로 옮겼어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         f"틈 때문에 막대가 움직이는 길이는 {stroke_play()[1]:.0f} mm에서 {stroke_play()[2]:.0f} mm 사이로 달라질 수 있어요. 막대는 무게로만 내려와요. 뻑뻑한 정도를 나타내는 수를 마찰 계수라고 해요. 뽑은 플라스틱끼리는 보통 0.2에서 0.5쯤이에요. 굴림대가 잘 구르면 이 수가 0.5여도 내려오는 힘이 막는 힘의 5배가 넘어요. 굴림대가 안 굴러도 이 수가 0.9보다 작으면 막대가 저절로 내려와요. "
         "손잡이와 원판 사이에도 틈이 있어서 손잡이가 2도쯤 헛돌아요. "
         "막대가 중간에 멈추면 굴림대가 도는지 먼저 봐요. 그다음 안내의 구멍과 막대의 옆면을 사포로 문질러요. 원판과 축처럼 꼭 맞게 끼우는 자리가 빡빡해도 사포로 조금 문질러요. 기름은 바르지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def play_run():
    """원판이 틈만큼 다른 각으로 기울어도 막대가 안내에서 안 잠기는가 → 잠기는 마찰의 최소: 원판이 흔들린 각만큼 닿는 자리의 법선은 발(평평함)이 정하므로 자리만 밀려남"""
    best = 9.0
    for th, way in RISE[::3]:
        t, p, _ = rub(th, way)
        for da, dz in ((1.0, 1.0), (-1.0, 1.0), (1.0, -1.0), (-1.0, -1.0)):
            p2 = p + da * WV + np.array([0, 0, dz])
            C = X.Contacts(rod_points(float(p @ U)), load=(-U, rod_cg(float(p @ U))), slide=U)
            best = min(best, X.first_lock(lambda m: C.spare(m, [(U + m * t, p2)]) > 0))      # noqa: B023
    return best


def small():
    """짧은 셈들을 한데"""
    return dict(tip=tip_lock(), down=slide_down(), roll={g: roll_down(g) for g in (0.0, 0.3, -0.3)}, slip=play_run(), need=crank_need(), stroke=stroke_play(), touch=touch_solid(), fast=fast(), lock=X.turn_lock(JR, HANDS))


def solid_():
    return dict(roll=roller_hidden(), stops=stops(), wrong=wrong(), far=far_crank(), fing=finger(), loose=loose(), seen=seen(), stress=stress_rows())


JOBS = ["fe_guide(0)", "fe_guide(1)", "fe_guide(2)", "fe_guide(3)", "fe_guide(4)", "fe_crank(0)", "fe_crank(1)", "cage()", "cage(False)", "cage(True, 3.75)", "rod_lock(0.0)", "rod_lock(0.3)", "rod_lock(-0.3)", "small()", "over()", "solid_()", "order()", *(j for k in range(3) for j in X.pinch_jobs(f"nip({k})", 1))]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=[tuple(j for j in JOBS if j.startswith("nip("))])
    s, d = J["small()"], J["solid_()"]
    b = [m.bounding_box() for k, m in statics().items() if k in ("받침", "안내", "덮개")] + [movers(t)["막대"].bounding_box() for t in (0, 180)]
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침·안내·막대가 뒤판 안. 손잡이만 뒤판 오른쪽 밖에서 돎", all(K.name_of(*K.hole(h)) == h for h in (*H_B, H_G, H_C)) and min(q[0] for q in b) >= K.BOARD_X[0] and max(q[4] for q in b) <= K.BOARD_Y[1] and O[0] + ARM0 - 6 > K.BOARD_X[1] and O[1] - RH - SR > K.BASE_TOP,
             f"원판 가운데 {O[0]:g}, {O[1]:g}, 축은 뒤판 앞 {ZC:g} mm. 받침 꼬치 {'·'.join(H_B)}, 긴 꼬치 {H_G}·{H_C}. 받침의 코는 가로 {O[0] + X_R1:g} 까지, 손잡이는 {O[0] + ARM0:g}~{O[0] + KN1:g} 에서 돎. 손잡이의 가장 낮은 데 {O[1] - RH - SR:.1f}(바닥판 윗면 {K.BASE_TOP:g})")
    st, lo, hi = s["stroke"]
    q = [foot_q(t) for t in range(0, 361)]
    ups = sum(1 for i in range(360) if (q[i] - q[i - 1 if i else 359]) <= 0 < (q[i + 1] - q[i]))
    rows.add(f"요점: 원본처럼 {AL:g}도 기운 원판이 막대를 한 바퀴에 한 번, {STROKE0:.2f} mm 움직임", abs(st - STROKE0) < 0.05 and ups == 1 and lo > 7.0,
             f"막대가 오르내리는 길이 {st:.2f}, 가장 내려온 자리에서 가장 오른 자리까지 반 바퀴, 한 바퀴에 {ups}번. 틈이 모두 나쁘게 겹치면(원판이 축에서 {D_TILT:.1f}도 더 기울거나 덜 기울고 축이 옆으로 {PLAY_X:.1f} mm 놀 때) {lo:.1f}~{hi:.1f} mm")
    far, bite, edge = s["touch"]
    rows.add("막대의 평평한 발이 늘 원판의 둘레 모서리에 닿음(실제 입체로, 10도마다)", far < 0.05 and bite > 1e-4 and edge > 0.3, f"셈한 자리에서 막대와 원판의 틈 많아야 {far:.3f} mm, 0.1 mm 더 내리면 적어도 {bite:.3f} 세제곱 mm 겹침. 막대가 안내에서 놀고 축이 가로·둘레로 밀리고 원판이 기운 것을 모두 겹쳐도 닿는 자리가 발의 가장자리에서 {edge:.2f} mm 안쪽")
    rl = {g: J[f"rod_lock({g})"] for g in (0.0, 0.3, -0.3)}
    lk = {"손잡이": s["lock"], "막대 끝을 손으로": s["tip"], "원판이 막대를 밀 때(0.5도마다, 바로·거꾸로)": {k: v for v, k in [rl[0.0]]}, "모든 윤곽이 둘레로 0.3 mm 클 때": {k: v for v, k in [rl[0.3]]}, "0.3 mm 작을 때": {k: v for v, k in [rl[-0.3]]}, "닿는 자리가 1 mm 밀렸을 때": {"가장 나쁜 때": s["slip"]}}
    rows.add(*X.lock_row(lk))
    fa = s["fast"]
    rows.add("막대가 원본처럼 제 무게만으로 내려옴: 내리는 힘이 막는 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상, 1초 두 바퀴에서도 원판에서 안 떨어짐(용수철 없음)", s["down"] >= X.LOCK_NEED and min(fa.values()) >= 2.0 and all(v[0.5] >= 5.0 and v[0.77] >= 1.1 for v in s["roll"].values()),
             "막대가 굴림대 둘에 얹혀 구를 때 내리는 힘은 막는 힘의 " + "; ".join(f"{t} " + ", ".join(f"마찰 {k:g} 에서 {v:.2f}배" for k, v in s["roll"][g].items()) for g, t in ((0.0, "그린 대로"), (-0.3, "굴림대가 둘레로 0.3 작을 때"), (0.3, "0.3 클 때"))) + f"(막대는 가볍게, 굴림대는 꽉 찬 것으로). 굴림대가 하나도 안 구르고 미끄러져도 스스로 내려올 수 있는 가장 큰 마찰 계수 {s['down']:.2f}. 원판을 놓치지 않는 가장 빠른 돌림(안 구르고 미끄러질 때): " + ", ".join(f"마찰 {k:g} 에서 1초에 {v:.1f}바퀴" for k, v in fa.items()) + f". 막대 무게 {mass('막대')[0] * 1000 / 9.81:.0f} g")
    rows.add(*X.hand_row({"손잡이": s["need"]}))
    e = mass("막대")[0] * SB * STROKE
    rows.add(f"내려오는 막대가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", math.sqrt(2 * 10.0 * e) < X.PINCH_LIM, f"막대가 다 올라간 데서 그냥 떨어질 때의 에너지 {e:.1f} 밀리줄, 손가락 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(2 * 10.0 * e):.1f} 뉴턴. 아래 끝은 통 속이라 손가락이 안 닿음")
    nm = ("손가락 끼임: 손잡이와 코(축을 따라 본 것)", "손가락 끼임: 막대와 안내(앞에서 본 것)", "손가락 끼임: 막대와 안내·뒤판(옆에서 본 것)")
    for k in range(3):
        rows.pinch(nip(k).merge([J[j] for j in X.pinch_jobs(f"nip({k})", 1)]), nm[k])
    c, c0, c7, g = J["cage()"], J["cage(False)"], J["cage(True, 3.75)"], d["far"]
    rows.add("원판·허브·막대의 발에는 손가락이 아예 안 닿음(통과 살창). 손잡이는 둥근 코 말고는 모든 것에서 12 mm 넘게 떨어져 돎", c[0] == 0 and c[1] == 0 and c7[0] == 0 and c7[1] == 0 and c0[0] > 0 and g[0] > 12.6,
             f"0.5 mm 칸으로 지름 10 손가락(살이 0.3 눌리고 틈이 0.6 넓게 뽑힌 것까지 쳐 지름 8.8)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 통 안 {c[1]}칸, 거기서 닿는 움직이는 부품 {c[0]}칸(원판 15도마다). 다 눌린 가는 손가락(지름 7.5)으로 세어도 통 안 {c7[1]}칸, 닿는 부품 {c7[0]}칸. 덮개를 빼고 세면 {c0[0]}칸이 닿으므로 셈이 살아 있음. 끼임 셈에서 원판과 통, 원판과 막대 발은 이 까닭으로 뺌. 손잡이에서 가장 가까운 것 {g[1]} {g[0]:.1f} mm")
    hd = held()
    sr = [t for t in d["stress"]] + [*((f"안내의 위쪽 테({t})", J[f"fe_guide({i})"]) for i, t in enumerate(("오른쪽 앞으로 밀 때", "왼쪽 앞으로 밀 때", "오른쪽으로 밀 때", "왼쪽 벽을 밀 때", "왼쪽으로 밀어 굴림대가 받을 때"))), ("손잡이 팔의 모서리(축을 따라 밀 때)", J["fe_crank(0)"]), ("손잡이 팔의 모서리(팔을 따라 밀 때)", J["fe_crank(1)"])]
    rows.stress(sr, note=f"손잡이 끝·막대 끝·덮개를 밀고 당길 때, 막대 끝을 50 뉴턴으로 누른 채 손잡이를 억지로 돌릴 때(원판이 받는 힘 마찰 0.2·0.3·0.5 에서 {'·'.join(f'{v[0]:.0f}' for v in hd.values())} 뉴턴)")
    ap = pull()
    rows.pegs(ap, len(H_B) + 2)
    (v1, w1, n1), (v2, w2, n2) = J["over()"]
    rows.add("굴림대에는 손가락이 안 닿음(폭 6 mm 홈 속)", d["roll"][0] == 0 and RO_S <= 6.0, f"굴림대 겉의 {d['roll'][1]}자리마다 지름 7.5 공(다 눌린 가는 손가락)을 대 봄: 다른 것에 안 걸리고 닿는 자리 {d['roll'][0]}곳(막대가 내려온 때와 올라간 때)")
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V, f"{n1}자세(5도마다)와 바닥판까지 넣은 {n2}자세, 모든 짝에서 겹침 최대 {max(v1, v2):.4f} 세제곱 mm{('(' + (w1 or w2) + ')') if max(v1, v2) > 1e-6 else ''}")
    lg = d["loose"]
    rows.add("원판이 틈만큼 밀리고 기울어도 통·안내·덮개에 안 닿음", lg[0] > 0.2, f"축의 놀음 {PLAY_X:.2f}·{PLAY_R:.2f} mm, 기울기 {D_TILT:.1f}도에서 가장 가까운 것 {lg[1]} {lg[0]:.2f} mm(축이 끝까지 밀려 허브나 손잡이가 멈추는 면은 뺌)")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] < 2.0 for v in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w:.1f} 세제곱 mm" for k, (p, w) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 도는 반지름 18 mm 이상, 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상", RH >= 18 and fd >= 13.2 and SK_G - K.BOARD_T <= 60, f"도는 반지름 {RH:g}, 지름 {2 * SR:g}, 길이 {KN1 - ARM1:.1f}. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm")
    X.seen_row(rows, d["seen"])
    od = J["order()"]
    w = max(v for _, v in od)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(GAP_R, SB_R - SR) > 0.6 and GAP_A > 0.9 and RO_S - RO_T > 0.6, f"막대와 안내 한쪽 {GAP_R:g}, 굴림대에 받친 막대의 오른쪽 {GAP_A:g}(막대·굴림대·안내가 모두 0.3 씩 커도 {GAP_A - 0.9:.2f} 남음), 굴림대와 홈 옆 {(RO_S - RO_T) / 2:g}, 축과 베어링 반지름 틈 {SB_R - SR:.2f} mm")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 긴 꼬치의 앞 끝이 뒤판 앞 60 mm 이내, 꼬치가 부품 앞으로 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_G - K.BOARD_T <= 60 and SK_B - K.BOARD_T >= Z_BP + 2 and SK_G - K.BOARD_T > GZ1 + 2 and SK_C - K.BOARD_T > ZF + 2.5 and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 받침판 앞으로 {SK_B - K.BOARD_T - Z_BP:g} mm, 막대 꼬치는 안내 앞으로 {SK_G - K.BOARD_T - GZ1:.1f} mm, 덮개 꼬치는 덮개 밑면보다 {SK_C - K.BOARD_T - ZF:.1f} mm 더 나와 덮개의 어깨를 막음. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not bad and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == [*H_B, H_G, H_C]
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {**{f"굴림대 {i}": ("#f9a8d4", "#9d174d") for i in (1, 2)}, "받침": ("#fde3c4", "#b45309"), "안내": ("#bfdbfe", "#1e40af"), "덮개": ("#e2e8f0", "#475569"), "손잡이 축": ("#86efac", "#15803d"), "원판": ("#fb923c", "#9a3412"), "막대": ("#fde047", "#854d0e")}
RGB = {**{f"굴림대 {i}": (240, 130, 180) for i in (1, 2)}, "뒤판": (232, 211, 176), "받침": (240, 190, 130), "안내": (130, 180, 240), "덮개": (205, 210, 218), "손잡이 축": (110, 205, 120), "원판": (250, 140, 60), "막대": (250, 225, 70)}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def front(th):
    """앞에서 본 윤곽들(뒤에 있는 것부터)"""
    d = {**statics(), **movers(th)}
    ks = ["받침", *(f"꼬치 {h}" for h in H_B), "막대", "손잡이 축", "원판", "허브 꼬치", "굴림대 1", "굴림대 2", "안내", "굴림대 꼬치 1", "굴림대 꼬치 2", "막대 꼬치", "덮개", "덮개 꼬치"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def iso(f, names, th, x0, y0, s, az, el):
    """입체를 비스듬히 본 그림(먼 삼각형부터 그림)"""
    d = {**statics(), **movers(th)}
    a, e = az * DEG, el * DEG
    eye = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
    rt = np.array([math.cos(a), 0.0, -math.sin(a)])
    up, L, out = np.cross(eye, rt), np.array([0.35, 0.6, 0.75]) / np.linalg.norm([0.35, 0.6, 0.75]), []
    mid = np.array([O[0], O[1], ZC])
    for nm in names:
        t = K.to_mesh(d[nm])
        P, N = np.asarray(t.triangles) - mid, np.asarray(t.face_normals)
        k = (N @ eye > 0.02) & (np.asarray(t.area_faces) > 0.004)
        for tri, n in zip(P[k], N[k]):
            sh = 0.45 + 0.55 * max(0.0, float(n @ L))
            c = "#" + "".join(f"{int(v * sh):02x}" for v in RGB.get(nm, (170, 120, 70)))
            out.append((float((tri @ eye).max() + (tri @ eye).mean()), c, " ".join(f"{x0 + s * (v @ rt):.1f},{y0 - s * (v @ up):.1f}" for v in tri)))
    out.sort(key=lambda q: q[0])
    f.raw("".join(f'<polygon points="{p}" fill="{c}" stroke="{c}" stroke-width="0.5"/>' for _, c, p in out))


def turn_graph(f, x0, y0, w, h):
    """손잡이가 돈 각에 따른 막대의 자리(glm 이 쓴 틀을 줄인 것)"""
    px, py, vm_ = (lambda a: x0 + w * a / 360), (lambda v: y0 + h * (1 - v / 12)), 12
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#ffffff"/>')
    for a in (0, 90, 180, 270, 360):
        f.raw(f'<line x1="{px(a):.1f}" y1="{y0}" x2="{px(a):.1f}" y2="{y0 + h}" stroke="#cbd5e1"/>')
        f.text(px(a), y0 + h + 16, f"{a}도", "s", "middle", px=True)
    for v in range(0, vm_ + 1, 2):
        f.raw(f'<line x1="{x0}" y1="{py(v):.1f}" x2="{x0 + w}" y2="{py(v):.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 6, py(v) + 4, str(v), "s", "end", px=True)
    pts = " ".join(f"{px(a):.1f},{py(foot_q(a) - Q_LO):.1f}" for a in range(0, 361, 5))
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#b45309" stroke-width="2.5"/>')


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)
        f.text(K.hole(f"{c}1")[0], K.BOARD_Y[1] + 2.2, c, "n")
    for j in range(1, K.ROWS + 1):
        f.text(K.BOARD_X[0] - 3.0, K.hole(f"A{j}")[1] - 1.2, str(j), "n", anchor="end")


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "원판(주황)이 비스듬해서, 축을 돌리면 가장자리가 흔들리며 막대(노랑)를 밀어 올려요", "s", "start", px=True)
    f.at(420, 620, 3.0)
    board(f)
    for k, (g, c) in front(90.0).items():
        f.path(g, *c, 0.9, 0.55 if k in ("안내", "덮개") else 0.95)
    f.label(O[0] - 6.0, O[1] - 18.0, -20, 38, "비스듬한 원판", "end")
    f.label(*aq(AC - 5.0, QT + 14.0), -20, 150, "막대", "end")
    f.label(*aq(AC - 9.0, 50.0), -20, 100, "안내", "end")
    f.label(*aq(RO_A, RO_Q[0]), -20, 72, "굴림대", "end")
    f.label(O[0] + 60.0, O[1] - 2.0, 146, 100, "손잡이", "start")
    f.label(O[0] + 12.0, O[1] - 24.0, 124, 24, "살창 덮개", "start")
    f.text(20, 690, "막대가 움직인 길이(mm)", "t", "start", px=True)
    turn_graph(f, 60, 710, 500, 130)
    f.text(310, 880, "손잡이가 돈 각", "s", "middle", px=True)
    f.text(930, 90, "덮개와 안내를 떼고 본 모습", "t", "start", px=True)
    for th, y, cap in ((0.0, 330, ["막대가 가장", "내려온 때"]), (180.0, 665, ["반 바퀴 돌아", "가장 올라간 때"])):
        iso(f, ("원판", "손잡이 축", "허브 꼬치", "막대", "굴림대 1", "굴림대 2", "굴림대 꼬치 1", "굴림대 꼬치 2"), th, 1130, y, 2.4, 0, 8)
        for i, tx in enumerate(cap):
            f.text(960, y + 30 + 17 * i, tx, "s", "middle", px=True)
    K.notes(f, 800, ["● 원판의 위쪽 가장자리가 왼쪽으로 오면 막대가 올라가요.", "● 가장자리가 오른쪽으로 물러나면 막대가 제 무게로 내려와요."], x=880)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"높이 {b[5]:.0f}", *lines]):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    at = {"base": (230, 330, 2.6), "guide": (570, 230, 3.4), "cover": (820, 230, 3.4), "crank": (1150, 200, 3.0), "disc": (620, 560, 3.4), "rod": (900, 560, 3.6), "roller": (1170, 560, 4.0)}
    more = {"base": ["통과 베어링이 앞으로 서 있어요"], "guide": [f"구멍 {RW + GAP_R + GAP_A:.1f}, {RD + 2 * GAP_R:.1f}. 왼쪽 좁은 홈에 굴림대"], "cover": ["살 사이 6 mm쯤이라 손가락이 안 들어가요"], "crank": [f"축 지름 {2 * SR:g}, 손잡이가 도는 반지름 {RH:g}"], "disc": [f"원판 지름 {2 * R:.1f}, 두께 {W:g}, 기운 각 {AL:g}도"], "rod": [f"굵기 {RW:g}, {RD:g}. 앞면에 2 mm마다 눈금"], "roller": [f"지름 {2 * RO_R:g}, 두께 {RO_T:g}. 2개를 뽑아요"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 780, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(0.0), GUIDE["steps"]
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, drv, rol, gui, rod, cov = only("받침"), only("손잡이 축", "원판", "허브 꼬치"), only("굴림대 1", "굴림대 2", "굴림대 꼬치 1", "굴림대 꼬치 2"), only("안내"), only("막대"), only("덮개")
    up = lambda a, q0, q1: (*aq(a, q0), *aq(a, q1))                           # noqa: E731
    side = lambda L: [("뒤판", K.BOARD_T, "board"), ("받침", Z_BP, "new")]    # noqa: E731,ARG005
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=H1, stack=side(SK_B), stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], old=base, sk=H2, sk_old=H1),
        dict(cap=T[3], new=drv, old=base, sk_old=list(H_B), arrows=[(O[0] + 92, O[1] + 14, O[0] + 72, O[1] + 14)]),
        dict(cap=T[4], new=gui + rol, old=base + drv, sk_old=list(H_B), arrows=[up(AC, 134, 108)]),
        dict(cap=T[5], new=rod, old=base + drv + gui + rol, sk=[H_G], sk_old=list(H_B), arrows=[up(AC, 146, 120)]),
        dict(cap=T[6], new=cov, old=base + drv + gui + rol + rod, sk=[H_C], sk_old=[*H_B, H_G], arrows=[(O[0] + 1, O[1] + 62, O[0] + 1, O[1] + 38)]),
        dict(cap=T[7], old=base + drv + gui + rol + rod + cov, sk_old=[*H_B, H_G, H_C], arrows=[up(AC - 16, 104, 122), up(AC + 18, 122, 104)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=4, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 손잡이는 뒤판 오른쪽 밖에서 돌아요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(0.0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=22), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1)]),
        dict(text=T[2], add=[s_(SK_B, h, st[f"꼬치 {h}"]) for h in H2]),
        dict(text=T[3], add=[pr("disc", mv["원판"]), pr("crank", mv["손잡이 축"]), s_(SK_PIN, "원판 허브", mv["허브 꼬치"])]),
        dict(text=T[4], add=[pr("guide", st["안내"]), *(pr("roller", st[f"굴림대 {i}"]) for i in (1, 2)), *(s_(SK_R, "굴림대 구멍", st[f"굴림대 꼬치 {i}"]) for i in (1, 2))]),
        dict(text=T[5], add=[pr("rod", mv["막대"]), s_(SK_G, H_G, st["막대 꼬치"])]),
        dict(text=T[6], add=[pr("cover", st["덮개"]), s_(SK_C, H_C, st["덮개 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
