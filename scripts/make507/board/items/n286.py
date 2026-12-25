# 286 증기 기관 밸브 들개 — 출력만으로 만들기
# 흔들 축이 조금 돌면 축에서 왼쪽으로 뻗은 굽은 토의 볼록한 윗면이 들개의 평평한 밑면을 밀어 올린다. 들개는 세로 막대와 한 몸이라 막대째 올라가고, 막대 위 끝의 밸브가 자리에서 뜬다. 축이 되돌아가면 막대는 제 무게로 내려온다.
# 원본(src/mm507/models/m286.ts, kit/k286.ts, docs/mm507-sheets/286.md)과 다르게 한 것(까닭은 GUIDE.simplify): 1 단위 42 mm, 위 안내와 밸브 자리를 들개에서 더 높이(막대가 안내에서 안 잠기게), 밸브와 막대가 둥근 것이 아니라 납작한 판,
#   흔들 축이 받침에 붙은 기둥이고 토의 허브가 그 둘레를 돎, 토 끝을 더 길게(멈춤에 닿는 자리), 손잡이와 살창 덮개를 더함.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 윤곽은 흔들 축 가운데 S 를 원점으로 적고 조립할 때 S 로 옮긴다. 각 b: 시계 방향이 +(토가 들개를 미는 쪽).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402

NO = 286
NAME = "증기 기관 밸브 들개"
MODEL = "m286"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k286.ts K286) ═════════════════
SC = 42.0                                             # 모델 1 단위를 몇 mm 로
S0, O0, RHO0, H00 = (0.735, 1.45), (-0.82996, -1.92214), 4.0, 2.07786      # 흔들 축, 토 윗면 원호의 가운데와 반지름, 들개 밑면의 높이
B0, B1 = -6.0, 4.0                                    # 흔들 축이 흔들리는 두 끝(도)
LOW0 = [(0.416, 1.375), (0.36, 1.431), (0.2475, 1.506), (0.06, 1.6), (-0.315, 1.694), (-0.69, 1.7875), (-1.065, 1.881)]      # 토 아랫면(원본)
LOW = [(-10.0, -9.0), (-20.0, -2.5), (-28.35, 1.8), (-44.1, 7.6), (-59.85, 12.8), (-75.6, 17.4)]      # 토 아랫면(S 에서 mm): 허브 가까이를 원본보다 4 mm 쯤 두껍게
OX, OY, RHO = (O0[0] - S0[0]) * SC, (O0[1] - S0[1]) * SC, RHO0 * SC
H0 = (H00 - S0[1]) * SC                               # 들개 밑면(밸브가 앉았을 때)

# ═════════════════ 자리 ═════════════════
S = (10.0, 38.2)                                      # 흔들 축 가운데의 가로, 세로
ZP = 6.0                                              # 받침판 두께
ZPAD = 9.0                                            # 기둥 둘레 돋움의 앞면
Z0, Z1 = 9.5, 21.5                                    # 토와 막대의 뒷면, 앞면
ZW = 22.0                                             # 통 벽의 앞면
ZF, CT = 22.3, 8.1                                    # 덮개의 뒷면, 살의 두께
ZC = ZF + CT
ZL0, ZL1 = 31.1, 43.6                                 # 손잡이의 뒷면, 앞면
GAP = 0.65                                            # 막대와 안내 사이(한쪽)

# 기둥과 허브
PR, PTOP, PBORE, PFIL, PFZ = 8.5, 32.0, 5.0, 4.0, 6.2 # 기둥 반지름, 꼭대기, 속 구멍 반지름(벽으로 꽉 차게), 뿌리 둥글림의 가로와 높이
BORE = [(0.0, 8.0), (8.0, 7.2), (12.0, 5.3), (14.0, PBORE), (PTOP - 3.0 - PBORE, PBORE), (PTOP - 3.0, 0.05)]      # 기둥 속 구멍(높이, 반지름): 살이 고르게 얇아 벽으로 꽉 참
HB = 8.85                                             # 허브 구멍 반지름
HUB_R, BOSS_R, BOSS_F, BOSS_T = 14.0, 13.2, 12.3, 44.5      # 허브, 덮개를 지나는 목, 목의 납작한 면(아래쪽)까지, 목의 앞 끝
BOSS_G = 0.12                                         # 목과 손잡이 구멍의 틈
Z_PIN, SK_PIN, Y_PIN = 38.0, 45, -21.0                  # 손잡이를 묶는 꼬치의 높이, 길이, 아래 끝(목을 꿰뚫고 손잡이의 위아래 살에 다 박혀 돌림힘을 두 곳에서 받음)

# 막대, 안내, 밸브
RX, RW = 22.5, 13.0                                   # 막대 가운데의 가로, 막대 폭
GL, GR = RX - RW / 2 - GAP, RX + RW / 2 + GAP         # 안내의 왼쪽 벽, 오른쪽 벽
Y_F = -18.4                                           # 통의 바닥
Y_RB = Y_F + 1.2                                      # 막대 아래 끝(앉았을 때)
Y_G0, Y_T = 58.0, 132.0                               # 위 안내의 아래 끝, 밸브 자리(위 안내의 위 끝)
VW, VH = 23.0, 6.4                                    # 밸브의 폭, 높이
WL, WR = RX - VW / 2 - 1.0, RX + VW / 2 + 1.0         # 밸브가 든 칸의 왼쪽 벽, 오른쪽 벽(안쪽)
Y_TOP, Y_END = 146.0, 148.6                                         # 밸브 칸의 천장, 통의 위 끝
XL = -96.7                                            # 통의 왼쪽 벽(안쪽)
LX = -86.0                                            # 들개의 왼쪽 끝
X_TIP = -93.0                                         # 토의 왼쪽 끝
HS = 24.5                                             # 허브 위 기둥의 어깨(덮개 판이 뒤에서 얹히는 데)의 위 끝
HK = (-9.6, 13.0, 22.4, 3.1)                          # 허브 위 기둥의 왼쪽, 오른쪽, 위 끝, 걸림턱이 나온 양
PROP = 3.6                                            # 덮개를 뒤에서 받치는 통 안쪽 벽의 두께
X_ST = -89.0                                          # 멈춤 턱의 오른쪽 끝
SW = 6.5                                              # 덮개 홈이 난 벽의 두께
LV_A, LV_R, LV_W, LV_D, LV_U = 12.0, 86.0, 14.0, 29.4, 19.2      # 손잡이의 각, 길이, 폭, 뿌리 원판 아래쪽의 반지름(바닥판과 이루는 틈으로 손가락이 안 말려 들게 크게), 위쪽의 반지름
TAB = (106.5, 120.5)                                  # 덮개를 묶는 귀의 세로 자리
Z_TAB, SK_TAB = 14.5, 15
H_B = [(x, y - S[1]) for x, y in ((-80, 30), (-60, 30), (-40, 30), (-20, 30), (-90, 60), (-90, 80), (-60, 90), (-30, 100), (-10, 110), (0, 130), (0, 160), (50, 20), (50, 40), (50, 70), (50, 110), (50, 160))]      # 받침 꼬치(S 에서)
SK_B = 15


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def at(m, d=(0.0, 0.0), z=0.0):
    """S 를 원점으로 그린 입체를 조립 자리로"""
    return m.translate((S[0] + d[0], S[1] + d[1], z))


def turn(m, b):
    """S 를 원점으로 그린 입체를 시계 방향으로 b 도"""
    return m.rotate((0.0, 0.0, -b))


def tf(m, ex, ey, ez, o):
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def tear(r, c=(0.0, 0.0)):
    """위쪽(+세로)이 45도로 뾰족한 구멍"""
    h = r / math.sqrt(2)
    return unary_union([circ(r, c, 64), Polygon([(c[0] + h, c[1] + h), (c[0], c[1] + r * math.sqrt(2)), (c[0] - h, c[1] + h), c])])


# ═════════════════ 움직임 ═════════════════
def h_of(b):
    """토 윗면에서 가장 높은 점의 높이(S 에서)"""
    return RHO - OX * math.sin(b * DEG) + OY * math.cos(b * DEG)


def x_of(b):
    """닿는 점의 가로(S 에서)"""
    return OX * math.cos(b * DEG) + OY * math.sin(b * DEG)


def lift(b):
    return max(0.0, h_of(b) - H0)


STROKE = lift(B1)                                     # 원본의 들림
DH = 0.95                                             # 들개 밑면을 원본보다 낮춘 양: 토가 왼쪽 끝을 밀면 막대가 안내의 틈만큼 기울어 밸브가 덜 뜨는 몫을 메움
HL = H0 - DH                                          # 들개 밑면(막대가 곧게 앉았을 때)


@lru_cache(None)
def pose(b, g=GAP):
    """토가 b 도일 때 막대의 자세 (기운 각: 시계 방향이 + 라디안, 가로로 간 양, 위로 간 양). g: 안내와의 한쪽 틈.
    밀리면 막대가 틈만큼 시계 방향으로 기울어 오른쪽 위 끝과 왼쪽 아래 끝이 안내에 닿고, 놓이면 무게 중심이 왼쪽이라 반대로 기울어 밸브 왼쪽 모서리로 앉음"""
    r = b * DEG
    ox, oy = OX * math.cos(r) + OY * math.sin(r), OY * math.cos(r) - OX * math.sin(r)      # 토 원호의 가운데

    def on_toe(t, up=0.0):                                    # 들개 밑면이 토의 원호에 닿는 높이
        n = np.array([math.sin(t), math.cos(t)])
        q = np.array([HL * math.sin(t), HL * math.cos(t)])      # 막대 좌표의 (RX, HL)
        dx = shift(t, up)
        return (RHO - n @ (q + np.array([RX + dx - ox, -oy]))) / n[1]

    def on_seat(t):
        return max(Y_T - (Y_T * math.cos(t) - k * VW / 2 * math.sin(t)) for k in (1, -1))
    T = lambda up: 2 * g / (Y_T - Y_RB - up)                                  # noqa: E731
    shift = lambda t, up=0.0: -t * (Y_T - up + Y_RB) / 2                                   # noqa: E731
    lo, hi = -T(0.0), T(0.0)
    if on_toe(lo) <= on_seat(lo):
        return lo, shift(lo), on_seat(lo)
    if on_toe(hi) >= on_seat(hi):
        up = 0.0
        for _ in range(6):
            up = on_toe(T(up), up)
        return T(up), shift(T(up), up), up
    for _ in range(40):
        t = (lo + hi) / 2
        lo, hi = (t, hi) if on_toe(t) > on_seat(t) else (lo, t)
    return hi, shift(hi), on_seat(hi)


# ═════════════════ 토 ═════════════════
def arc_y(x):
    return OY + math.sqrt(RHO ** 2 - (x - OX) ** 2)


@lru_cache(None)
def toe_plan():
    """토의 윤곽: 윗면은 원본의 원호 그대로(끝만 더 길게), 아랫면은 원본의 점"""
    top = [(x, arc_y(x)) for x in np.linspace(X_TIP + 1.2, (0.66 - S0[0]) * SC, 90)]
    low = LOW
    g = Polygon([*top, (0.0, 0.0), *low, (X_TIP + 1.2, low[-1][1] - 0.6), (X_TIP, low[-1][1] + 0.6), (X_TIP, arc_y(X_TIP + 1.2) - 1.2)]).buffer(0)
    return X.fillet(unary_union([g, circ(HUB_R)]), 10.0)


def boss_sec(e=0.0):
    r = BOSS_R + e
    return circ(r).intersection(box(-r - 1, -BOSS_F - e, r + 1, r + 1))


def fil_pts(n=16):
    """기둥 뿌리의 둥글림 [(반지름, 높이)]: 판에서 기둥으로"""
    return [(PR + PFIL - PFIL * math.sin(a), ZPAD + PFZ - PFZ * math.cos(a)) for a in np.linspace(0, math.pi / 2, n)]


@lru_cache(None)
def toe_local():
    """토와 허브(z 는 조립 높이). 뽑는 자세도 같음(뒷면이 바닥)"""
    m = K.prism(toe_plan(), Z0, Z1) + K.prism(circ(BOSS_R), Z1 - 0.5, ZL0 - 0.3) + K.prism(boss_sec(), ZL0 - 0.5, BOSS_T)
    zc = PTOP + 0.4
    prof = [(0, Z0 - 1), (11.9, Z0 - 1), (11.55, Z0), (10.2, 11.7), (HB, ZPAD + PFZ - 0.4), (HB, zc), (0, zc + HB)]      # 기둥 뿌리의 둥글림을 비켜 감
    m = m - mf.Manifold.revolve(mf.CrossSection([prof]), 96)
    return m - pin_hole(K.FIT_D / 2)


def pin_hole(r):
    """손잡이를 묶는 꼬치의 구멍(세로로 뚫림, 앞쪽이 뾰족)"""
    return tf(K.prism(tear(r, (0.0, Z_PIN)), -30, -Y_PIN + 0.4), (1, 0, 0), (0, 0, 1), (0, -1, 0), (0, 0, 0))


# ═════════════════ 손잡이 ═════════════════
def lever_plan():
    a = LV_A * DEG
    tip = circ(LV_W / 2, (LV_R - LV_W / 2, 0.0))
    arm = unary_union([circ(13.0, (14.0, 0.0)), tip]).convex_hull      # 뿌리로 갈수록 넓은 팔
    low = circ(LV_D).intersection(Polygon([(0, 0), (-60, -12), (-60, -90), (60, -90), (60, 0)]))      # 아래쪽 부채꼴
    g = unary_union([circ(LV_U), circ(16.0, (8.0, 8.0)), affinity.rotate(arm, LV_A, origin=(0, 0)), low])
    return X.fillet(g, 5.0).buffer(-2.0).buffer(2.0)


def lever_hole_plan():
    return lever_plan().difference(boss_sec(BOSS_G))


@lru_cache(None)
def lever_local():
    return K.prism(lever_hole_plan(), ZL0, ZL1) - pin_hole(K.FIT_D / 2)


# ═════════════════ 막대(들개, 막대, 밸브가 한 몸) ═════════════════
LFT_T0, LFT_T1 = H0 + 2.2, (2.62 - S0[1]) * SC        # 들개 윗면의 왼쪽 끝과 오른쪽 끝 높이
R_COL = 12.0                                          # 들개와 막대가 만나는 목의 둥글림
Y_W = 98.0                                            # 막대의 폭이 고르게 되는 높이
COL_X, COL_Y = (0.90 - S0[0]) * SC, (2.665 - S0[1]) * SC      # 칼라의 왼쪽 끝과 윗면


@lru_cache(None)
def rod_plan():
    H0 = HL                                           # noqa: N806
    lifter = Polygon([(LX, H0), (COL_X + 1, H0), (COL_X + 1, LFT_T1), (LX, LFT_T0)]).buffer(-0.8).buffer(0.8)
    lifter = unary_union([lifter, box(LX + 2, H0, RX, H0 + 2.5)])
    rod = box(RX - RW / 2, Y_RB, RX + RW / 2, Y_T + 1)
    collar = Polygon([(COL_X, H0), (RX, H0), (RX, Y_W), (RX - RW / 2, Y_W), (COL_X, COL_Y)])      # 칼라에서 막대까지 비스듬히 가늘어짐(뿌리에 응력이 안 몰리게)
    v = VW / 2
    valve = Polygon([(RX - v, Y_T), (RX + v, Y_T), (RX + v, Y_T + 3.0), (RX + 5.5, Y_T + VH), (RX - 5.5, Y_T + VH), (RX - v, Y_T + 3.0)])
    g = unary_union([lifter, rod, collar])
    top = X.fillet(unary_union([g, box(LX - 1, H0 - 60, RX, H0)]), R_COL).intersection(box(LX + 5, H0 + 0.01, RX, 300))      # 위쪽 목
    low = X.fillet(unary_union([box(LX, H0, RX, H0 + 9), rod]), 4.0).intersection(box(-20, 0, RX, H0 + 0.5))      # 아래쪽 구석
    return shapely.set_precision(unary_union([g, top, low, valve]).buffer(0.01).buffer(-0.01), 1e-4)


S_MK = (117.5, 2.0, 5)                                 # 눈금 0 의 높이, 한 칸, 칸 수


@lru_cache(None)
def rod_local():
    m = K.prism(rod_plan(), Z0, Z1)
    for i in range(S_MK[2] + 1):                      # 앞면의 눈금(막대의 왼쪽 반)
        y, L = S_MK[0] - S_MK[1] * i, (5.5 if i % 5 == 0 else 3.5)
        v = Polygon([(Z1 - 0.6, y), (Z1 + 0.1, y - 0.7), (Z1 + 0.1, y + 0.7)])
        x0 = RX - RW / 2
        m = m - tf(K.prism(v, x0 - 1, x0 + L), (0, 0, 1), (0, 1, 0), (1, 0, 0), (0, 0, 0))
    return m


# ═════════════════ 받침 ═════════════════
def slope(x, d=0.0):
    """통의 비탈진 천장(안쪽)의 높이: 들개 윗면에서 들림과 틈만큼 위"""
    k = (LFT_T1 - LFT_T0) / (COL_X - LX)
    return LFT_T0 + STROKE + 3.1 + k * (x - LX) + d


Y_C = COL_Y + STROKE + 2.9                            # 칼라 위의 높이(덮개의 가로 틈과 세로 틈이 바뀌는 데)
X_K = COL_X - 1.5                                     # 비탈진 천장이 끝나고 왼쪽 벽이 서는 자리


def neck_pts(d=0.0):
    """칼라 옆에서 위 안내까지 막대를 따라 비스듬히 올라가는 왼쪽 벽(안쪽에서 바깥으로 d)"""
    x0 = X_K - 8.0 - 0.4 * d
    return [(x0, slope(x0, d)), (X_K + 1.5 - d, slope(X_K) + 7.0), (GL - d, Y_W + 9.0), (GL - d, Y_T)]


@lru_cache(None)
def cavity():
    """통 안쪽(움직이는 것이 든 곳)의 윤곽"""
    g = unary_union([Polygon([(XL, Y_F), (GR, Y_F), (GR, Y_T + 1), (GL, Y_T + 1), *neck_pts()[::-1], (XL, slope(XL))]), box(WL, Y_T, WR, Y_TOP)])
    up = affinity.rotate(toe_plan(), -B1, origin=(0, 0))       # 멈춤 턱: 두 끝 각의 토 끝에 꼭 닿음
    dn = affinity.rotate(toe_plan(), -B0, origin=(0, 0))
    y1 = max(y for x, y in up.exterior.coords if x < X_ST)
    a = dn.intersection(box(XL, -99, X_ST, 99)).bounds[1]
    g = g.difference(box(XL - 1, y1 + 0.08, X_ST, 99)).difference(box(XL - 1, Y_F - 1, X_ST - 0.6, a - 0.08))
    left = box(7.5, Y_F - 1, GL, -8.5).difference(circ(HUB_R + 1.3))      # 아래 안내의 왼쪽 턱
    return g.difference(left).difference(props())


@lru_cache(None)
def under():
    """토가 가장 내려간 때보다도 아래인 자리(움직이는 것이 안 지나는 곳)"""
    low = unary_union([affinity.rotate(toe_plan(), -b, origin=(0, 0)) for b in np.arange(B0 - 0.6, B1 + 0.7, 0.4)]).buffer(1.6)
    up = unary_union([low, affinity.translate(low, 0, 30), affinity.translate(low, 0, 60), box(-15.6, 0, 15.6, 99)])
    return box(X_ST - 1.0, Y_F - 0.5, 8.0, 12.0).difference(up).buffer(-1.0).buffer(1.0)


@lru_cache(None)
def props():
    """덮개의 살창을 뒤에서 받치는 통 안의 벽들(움직이는 것이 안 지나는 자리): 토 아래를 따라가는 벽, 통 바닥의 두꺼운 벽, 허브 위의 기둥"""
    u = under()
    strip = u.difference(affinity.translate(u, 0, -PROP)).difference(u.buffer(-PROP))
    return unary_union([strip, u.intersection(box(-99, Y_F - 1, 99, Y_F + PROP)), post_top()])


def post_top():
    """허브 위에서 토와 들개 사이의 빈자리에 서는 기둥"""
    return Polygon([(HK[0], 19.5), (-6.0, 19.0), (HK[0], HS), (HK[1], HS), (HK[1], 12.3), (9.8, 13.6), (4.0, 15.9), (-1.0, 17.0)]).buffer(-0.8).buffer(0.8)


def post_head():
    """그 기둥의 걸림턱: 위로 45도 벌어져 덮개의 파인 데 위 가장자리를 앞에서 붙듦(토가 앞으로 당겨져도 덮개가 안 휘게)"""
    a, b, c, d = HK
    lo, hi = K.prism(box(a, 0, b, c - d), ZW - 0.02, ZW), K.prism(box(a, 0, b, c), ZW + d, ZW + d + 0.8)
    return mf.Manifold.batch_hull([lo, hi]) ^ K.prism(post_top(), ZW - 0.6, ZW + d + 1)


def notch(e=0.0, back=False):
    """덮개에서 걸림턱이 지나는 파인 자리(back: 덮개 뒷면에서, 아니면 앞쪽)"""
    a, b, c, d = HK
    return box(a - 0.6 - e, 0, b + 0.6 + e, c + 0.45 + 0.35 - (d + 0.35 if back else 0) + e)


def tongue():
    """걸림턱 뒤로 들어가는 혀의 평면 모양: 뿌리의 두 구석은 반지름 1 로 둥글림"""
    x0, _, x1, y = notch().bounds
    q = notch(back=True).bounds[3]
    g = unary_union([box(x0 + 2.4, q, x1 - 2.4, y + 3), box(x0 + 1.3, y, x1 - 1.3, y + 3)])
    return g.buffer(1.0).buffer(-2.0).buffer(1.0).union(box(x0 + 2.4, y - 1, x1 - 2.4, y + 2)).intersection(box(-99, -99, 99, y + 0.45))


def body(xl, xr, yb):
    """통이나 덮개의 바깥: 왼쪽 끝, 오른쪽 끝, 아래 끝"""
    p = neck_pts(3.0)
    return unary_union([Polygon([(xl, yb), (xr, yb), (xr, Y_END), (WL - 3, Y_END), (WL - 3, Y_W + 9.0), p[1], p[0], (xl, slope(XL) + 3)])])


def outer():
    """통 바깥의 윤곽"""
    return unary_union([body(XL - SW, WR + SW, Y_F - 3), box(0.0, TAB[0] - 1, 20, TAB[1] + 1)])


def foot():
    o = unary_union([circ(6.5, h, 32) for h in H_B])
    return unary_union([outer(), X.fillet(unary_union([outer(), o, *(LineString([h, (max(min(h[0], 30), -90), min(h[1], 40) if h[0] < -5 else h[1])]).buffer(6.5) for h in H_B)]), 4.0)]).buffer(0)


def cover_edge(e=0.0):
    """덮개의 옆 모서리 단면을 통에 파는 홈((가로, 앞뒤), 오른쪽). e: 틈"""
    return Polygon([(WR - 9, ZF - 0.3), (WR + 3 + e, ZF - 0.3), (WR + 3 + e, ZF), (WR + e - 0.15, ZF + 3.15), (WR - 9, ZF + 3.15)])


@lru_cache(None)
def base_make():
    wall = outer().difference(cavity())
    m = K.prism(foot(), 0.0, ZP) + K.prism(wall, ZP - 0.5, ZW)
    m = m + K.prism(cavity().buffer(0.5), ZP - 0.5, ZPAD)      # 통의 바닥: 토와 막대의 뒤를 받침
    m = m + post_head()
    prof = [(0.0, ZPAD - 1), (PR + PFIL, ZPAD - 1)] + fil_pts() + [(PR, PTOP - 0.8), (PR - 0.8, PTOP), (0.0, PTOP)]
    m = m + mf.Manifold.revolve(mf.CrossSection([prof]), 96)
    # 덮개가 미끄러져 내려오는 홈의 두 벽과 아래 턱
    top_r, top_l = Y_END, slope(XL) + 3
    lip = box(WR, ZW - 0.5, WR + SW - 0.03, ZF + 3.0).difference(cover_edge(0.45))
    along = lambda g, y0, y1: tf(K.prism(g, y0, y1), (1, 0, 0), (0, 0, 1), (0, 1, 0), (0, 0, 0))      # noqa: E731
    flip = lambda g: affinity.translate(affinity.scale(g, -1, 1, origin=(0, 0)), WR + XL, 0)          # noqa: E731
    m = m + along(lip, Y_F - 2.96, top_r - 0.03) + along(flip(lip), Y_F - 2.96, top_l - 0.03)
    lip = Polygon([(Y_F - 2.93, ZW - 0.5), (Y_F, ZW - 0.5), (Y_F, ZF + 0.25), (Y_F + 2.71, ZF + 2.96), (Y_F - 2.93, ZF + 2.96)])      # 아래 턱도 45도로 덮개의 아래 가장자리를 앞에서 붙듦
    m = m + tf(K.prism(lip, XL - SW + 0.06, -HUB_R), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, 0)) + K.prism(box(-HUB_R - 1, Y_F - 2.93, WR + SW - 0.06, Y_F), ZW - 0.5, ZF + 2.96)      # 막대를 앞에서 넣는 오른쪽은 걸림 없이
    bore = [(0, -1), (BORE[0][1], -1), *((r, z) for z, r in BORE[:-1]), (0, PTOP - 3.0)]
    m = m - mf.Manifold.revolve(mf.CrossSection([bore]), 64)
    m = m - tab_hole()
    v = Polygon([(ZW - 0.7, S_MK[0]), (ZW + 0.1, S_MK[0] - 0.8), (ZW + 0.1, S_MK[0] + 0.8)])      # 기준선
    m = m - tf(K.prism(v, GL - 5.0, GL + 1), (0, 0, 1), (0, 1, 0), (1, 0, 0), (0, 0, 0))
    for h in H_B:
        m = m - K.prism(circ(K.FIT_D / 2, h, 64), -1, 60)
    return m


def tab_hole(up=1):
    """덮개를 묶는 꼬치의 구멍(up: 뽑을 때 위가 앞인가 뒤인가)"""
    y = (TAB[0] + TAB[1]) / 2
    return tf(K.prism(affinity.scale(tear(K.FIT_D / 2, (y, Z_TAB)), 1, up, origin=(y, Z_TAB)), -10.0, -4.4 + SK_TAB + 0.4), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, 0))


# ═════════════════ 덮개(살창) ═════════════════
HM, NM = 5.6, 3.0                                     # 목과 걸림턱 둘레에 창을 안 내는 폭
R_WIN = 1.1                                           # 창 모서리의 둥글림
BAR, SLOT = 2.7, 6.85
Y_BAND = 122.9                                        # 막대 앞 틈과 밸브 앞 틈을 가르는 띠
TIE = 2.7                                             # 틈을 가로지르는 세로 다리의 폭(살과 같은 두께)


@lru_cache(None)
def cover_plan():
    """덮개의 윤곽과 뚫린 틈들"""
    o = unary_union([body(XL, WR, Y_F + 3.2), box(0, Y_F + 0.2, WR, Y_F + 5), box(-4.4, TAB[0], WL, TAB[1])])
    o = o.difference(unary_union([circ(BOSS_R + 0.7), box(-BOSS_R - 0.7, -50, BOSS_R + 0.7, 0), notch()]))
    return shapely.set_precision(X.fillet(o, 1.2), 0.01)


def foot_x():
    """덮개 아래 가장자리의 혀가 놓이는 가로 자리(목이 지나는 데는 비움)"""
    return ((XL + 0.03, -BOSS_R - 0.73),)


def wide_plan():
    """살창의 넓은 쪽(토와 들개 앞)에서 틈을 낼 자리"""
    k = X_K
    g = Polygon([(XL + 2.2, Y_F + 2.5), (WR - 3.0, Y_F + 2.5), (WR - 3.0, Y_C - 1.0), (k, Y_C - 1.0), (k, slope(k) + 5.0), (k - 7.5, slope(k - 7.5) - 1.0), (XL + 2.2, slope(XL) - 1.0)])
    return g.difference(unary_union([circ(BOSS_R + 0.7 + HM), box(-BOSS_R - 3.7, -50, BOSS_R + 3.7, 0), notch(NM)]))


def tower_plan():
    """살창의 탑 쪽(막대 앞)에서 틈을 낼 자리"""
    return box(WL - 0.5, Y_C + 2.5, WR - 2.4, Y_BAND - BAR / 2)


@lru_cache(None)
def slots():
    wide, tower = wide_plan(), tower_plan()
    out, y = [], H0 + 2.5 - SLOT / 2 - 5 * (SLOT + BAR)      # 토와 들개가 닿는 줄이 틈 하나의 가운데에 오게
    while y < Y_C:
        out.append(box(-200, y, 200, y + SLOT).intersection(wide))
        y += SLOT + BAR
    out = [p for g in out for q in [g.buffer(-1.2, join_style=2).buffer(1.2, join_style=2)] for p in getattr(q, "geoms", [q]) if p.area > 6]
    x = GL + GAP / 2 - SLOT / 2                       # 막대의 왼쪽 모서리와 기준선이 첫 틈 가운데에 오게
    for i in range(3):
        out.append(box(x, 0, x + SLOT, 200).intersection(tower))
        x += SLOT + BAR
    x = WL - 0.6                                      # 밸브 앞: 자리의 왼쪽과 오른쪽 어깨가 틈에 오게
    for i in range(3):
        out.append(box(x, Y_BAND + BAR / 2, min(x + SLOT, WR - 2.2), Y_TOP - 0.6))
        x += SLOT + BAR
    return out


T_X, T_Y = (-83.0, -63.0, -42.0, -21.5, -1.0, 17.0), (75.0, 90.0, 105.0, 140.5)      # 다리의 자리: 넓은 쪽(가로), 탑 쪽(세로)


def ties():
    """틈을 가로지르는 다리들"""
    return [box(x - TIE / 2, Y_F, x + TIE / 2, 60) for x in T_X] + [box(WL - 3, y - TIE / 2, WR, y + TIE / 2) for y in T_Y]


def solid_plan():
    """토 아래(볼 것이 없는 곳): 창을 안 냄"""
    return unary_union([under().buffer(0.5), box(-99, -99, 8, Y_F + 6)])


@lru_cache(None)
def open_plan():
    """살창에 실제로 뚫린 구멍들"""
    g = unary_union(slots()).difference(unary_union(ties())).buffer(-0.8, join_style=2).buffer(0.8, join_style=2).difference(solid_plan()).buffer(-R_WIN).buffer(R_WIN)      # 창의 모서리를 둥글림
    return unary_union([q for q in g.geoms if q.area > 6])


@lru_cache(None)
def cover_local():
    o = cover_plan()
    face = shapely.set_precision(o.difference(open_plan()).simplify(0.01), 0.01)
    m = K.prism(face, ZF, ZC)
    y0, yr, yl = Y_F + 3.2, Y_END, slope(XL) + 3
    w = Polygon([(WR - 1, ZF + 0.03), (WR + 3, ZF + 0.03), (WR - 0.03, ZF + 3.06), (WR - 1, ZF + 3.06)])
    along = lambda g, a, b: tf(K.prism(g, a, b), (1, 0, 0), (0, 0, 1), (0, 1, 0), (0, 0, 0))      # noqa: E731
    m = m + along(w, Y_F + 0.23, yr - 0.03) + along(affinity.translate(affinity.scale(w, -1, 1, origin=(0, 0)), WR + XL, 0), y0 + 0.03, yl - 0.03)
    m = m + K.prism(box(-4.4, TAB[0], -0.4, TAB[1]), Z_TAB - 5.5, ZF + 0.5)
    for a, b in foot_x():                             # 아래 턱 밑으로 들어가는 45도 혀
        m = m + tf(K.prism(Polygon([(y0 + 0.5, ZF), (y0 - 3.0, ZF), (y0, ZF + 3.0), (y0 + 0.5, ZF + 3.0)]), a, b), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, 0))
    y, q = notch().bounds[3], notch(back=True).bounds[3]      # 걸림턱 뒤로 들어가는 45도 혀
    m = m + (tf(K.prism(Polygon([(y + 0.6, ZF + 0.03), (q, ZF + 0.03), (y, ZF + y - q), (y + 0.6, ZF + y - q)]), HK[0] - 1, HK[1] + 1), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, 0)) ^ K.prism(tongue(), ZF - 1, ZC))
    return m - tab_hole(-1)


def flip_make(m):
    """앞면을 바닥에 놓은 자세"""
    return flat_make(m.rotate((180.0, 0.0, 0.0)))


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 조립 ═════════════════
def sk(x, y, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, (x, y), 32), z0, z1)


@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    P = [(S[0] + x, S[1] + y) for x, y in H_B]
    for p in P:
        b = b - K.prism(circ(K.FIT_D / 2, p, 64), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "받침": at(base_make()), "덮개": at(cover_local())}
    d.update({f"꼬치 {K.name_of(*p)}": sk(*p, -K.BOARD_T, SK_B - K.BOARD_T) for p in P})
    d["덮개 꼬치"] = at(tf(K.prism(circ(K.SKEWER_D / 2, ((TAB[0] + TAB[1]) / 2, Z_TAB), 32), -4.4, -4.4 + SK_TAB), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, 0)))
    return d


def pin_local():
    return tf(K.prism(circ(K.SKEWER_D / 2, (0.0, Z_PIN), 32), -Y_PIN - SK_PIN, -Y_PIN), (1, 0, 0), (0, 0, 1), (0, -1, 0), (0, 0, 0))


def movers(b, up=0.0):
    return {"토": at(turn(toe_local(), b)), "손잡이": at(turn(lever_local(), b)), "손잡이 꼬치": at(turn(pin_local(), b)), "막대": rod_at(pose(b, GAP - 0.02), up + 0.015)}


def rod_at(p, up=0.0, m=None):
    """막대를 자세 p 로"""
    t, dx, dy = p
    return at((m or rod_local()).translate((-RX, 0, 0)).rotate((0, 0, -t / DEG)).translate((RX + dx, dy + up, 0)))


# ═════════════════ 무게 ═════════════════
RHO_P, G9 = 1.24e-3, 9.81e-3                          # 플라스틱 1 mm3 의 g, 1 g 의 무게 N


@lru_cache(None)
def mass(name):
    """벽 4겹에 속 15퍼센트일 때의 (무게 N, 무게 중심). S 를 원점으로 한 조립 좌표에서 1 mm 마다 자른 단면으로"""
    m, out = {"막대": rod_local, "토": toe_local, "손잡이": lever_local}[name](), np.zeros(4)
    b = m.bounding_box()
    for z in np.arange(b[2] + 0.5, b[5], 1.0):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        core = g.buffer(-X.WALL) if b[2] + X.SKIN < z < b[5] - X.SKIN else g.buffer(-99)
        a = g.area - 0.85 * core.area
        c = (np.array(g.centroid.coords[0]) * g.area - 0.85 * np.array((core if core.area else g).centroid.coords[0]) * core.area) / a
        out += np.array([a, a * c[0], a * c[1], a * z])
    return out[0] * RHO_P * G9, out[1:] / out[0]


# ═════════════════ 힘 ═════════════════
ZM = (Z0 + Z1) / 2
UP = np.array([0.0, 1.0, 0.0])


def rod_points(up, g=GAP, e=0.0):
    """막대가 안내에 닿을 수 있는 자리 [(자리, 막대를 미는 방향, 틈)]. up: 막대가 올라간 양, g: 한쪽 틈, e: 막대가 통통한 양"""
    out, a, lo = [], RW / 2 + e, Y_RB + up
    for z in (Z0 + 0.5, Z1 - 0.5):
        out += [((RX + a, Y_T, z), (-1, 0, 0), g), ((RX - a, Y_T, z), (1, 0, 0), g), ((RX + a, lo, z), (-1, 0, 0), g), ((RX - a, lo, z), (1, 0, 0), g)]
    for x, y in ((RX - 5, lo + 1), (RX + 5, lo + 1), (RX - 5, Y_T - 1), (RX + 5, Y_T - 1), (LX + 3, HL + 1 + up)):      # 앞은 덮개의 살, 뒤는 통의 바닥
        out += [((x, y, Z1 + e), (0, 0, -1), ZF - Z1), ((x, y, Z0 - e), (0, 0, 1), Z0 - ZPAD)]
    return out


def touch(b, g=GAP):
    """토가 들개에 닿는 (자리, 들개를 미는 방향, 막대가 올라간 양)"""
    t, dx, up = pose(b, g)
    r = b * DEG
    o = np.array([OX * math.cos(r) + OY * math.sin(r), OY * math.cos(r) - OX * math.sin(r), 0.0])
    n = np.array([math.sin(t), math.cos(t), 0.0])
    return o + RHO * n, n, up


BS = tuple(np.arange(0.0, B1 + 0.01, 0.5))            # 막대가 오르는 온 길


def rod_lock():
    """토가 막대를 밀어 올릴 때 막대가 안내에서 잠기기 시작하는 마찰의 최소 (값, 자리): 온 길, 틈이 0.6 넓고 좁을 때까지, 토의 앞뒤 어느 모서리로 밀어도"""
    best = (9.0, "")
    for g, e in ((GAP, 0.0), (GAP - 0.6, 0.3), (GAP + 0.6, -0.3)):
        for b in BS:
            p, n, up = touch(float(b), g)
            for z in (Z0, ZM, Z1):
                C = X.Contacts(rod_points(up, g, e), load=(-UP, (RX, Y_T, ZM)), slide=UP)
                q = p + np.array([0, 0, z])
                v = X.first_lock(lambda m: C.spare(m, [(n + m * np.array([n[1], -n[0], 0]), q)]) > 0)      # noqa: B023
                best = min(best, (v, f"토 {b:g}도, 틈 {g:.1f}"))
    return best


def fall():
    """막대가 제 무게만으로 내려올 때 (저절로 내려오는 가장 큰 마찰, {마찰: 무게가 막는 힘의 몇 배}). 무게는 무게 중심(막대에서 왼쪽으로 20 mm)에, 막는 힘은 막대 가운데에 걸린 것으로 보아 두 안내가 기울이는 힘을 다 받음. 토는 먼저 내려가 받치지 않음"""
    w, c = mass("막대")
    low, mul = 9.0, {}
    for g, e in ((GAP, 0.0), (GAP - 0.6, 0.3), (GAP + 0.6, -0.3)):
        for up in (0.0, STROKE / 2, STROKE):
            cg = c + up * UP
            C = X.Contacts(rod_points(up, g, e), load=(UP, (RX, 60.0, ZM)), slide=-UP)
            low = min(low, X.first_lock(lambda m: C.spare(m, [(-UP, cg)]) > 0))      # noqa: B023
            for m in X.MUS:                           # 막는 힘 = 무게 1 에서 남는 힘을 뺀 것
                mul[m] = min(mul.get(m, 99.0), 1.0 / max(1.0 - C.spare(m, [(-UP, cg)]), 1e-3))
    return low, mul


def toe_force(b, m, tip=1.0, g=GAP):
    """밸브 위에 tip N 을 얹고 천천히 올릴 때 토가 들개를 미는 힘(수직 몫 N, 토가 되받는 힘, 자리)"""
    p, n, up = touch(b, g)
    w, c = mass("막대")
    C = X.Contacts(rod_points(up, g), load=(-UP, (RX, Y_T, ZM)), slide=UP)
    f, q = n + m * np.array([n[1], -n[0], 0]), p + np.array([0, 0, ZM])
    ld = [(-w * UP, c + up * UP), (-tip * UP, (RX + VW / 2, Y_T + VH + up, Z1))]
    if C.spare(m, [*ld, (1e3 * f, q)]) < 0:
        return math.inf, None, q
    lo, hi = 0.0, 1e3
    for _ in range(40):
        k = (lo + hi) / 2
        lo, hi = (lo, k) if C.spare(m, [*ld, (k * f, q)]) >= 0 else (k, hi)
    return hi, -hi * f, q


JR = X.Journal((ZPAD + PFZ + 0.2, 16.5), (24.0, PTOP - 0.8), (HB, HB), HUB_R, PR + PFIL + 1.0)
LV = np.array([math.cos(LV_A * DEG), math.sin(LV_A * DEG), 0.0])
LV_N = np.array([LV[1], -LV[0], 0.0])                 # 손잡이를 누르는 쪽(토가 올라감)


def hands():
    a = (LV_R - 7.5) * LV + np.array([0, 0, (ZL0 + ZL1) / 2])
    return {**{f"뒤 {k}": v for k, v in X.pushes(a, LV_R * LV + np.array([0, 0, ZL0]), LV_N).items()}, **X.pushes(a, LV_R * LV + np.array([0, 0, ZL1]), LV_N)}


def hand_need():
    """밸브 위에 1 N 을 얹고 손잡이를 누르는 힘 {마찰: {경우: N}}: 온 길, 틈이 넓을 때까지 가장 나쁜 것"""
    out = {}
    wt, wl = mass("토"), mass("손잡이")
    for m in X.MUS:
        best = {}
        for g in (GAP, GAP - 0.6, GAP + 0.6):
            for b in BS:
                N, f, p = toe_force(float(b), m, 1.0, g)
                v = {"막대가 잠김": math.inf} if f is None else X.turn_need(JR, m, hands(), loads=[(f, p), (-wt[0] * UP, wt[1]), (-wl[0] * UP, wl[1])])
                for k, x in v.items():
                    best[k] = max(best.get(k, 0.0), x)
        out[m] = best
    return out


def rise():
    """밸브가 뜨는 높이 {틈: mm}(막대 가운데에서, 기울어짐 포함)와 가장 나쁠 때: 허브의 놀음, 멈춤 턱의 뽑기 오차 0.3, 토와 들개 윤곽 0.3 까지 모두 겹침"""
    q = {g: pose(B1, g)[2] for g in (GAP - 0.6, GAP, GAP + 0.6)}
    db = math.degrees(0.6 / 90.0)                     # 토 끝이 멈춤 턱에 0.6 일찍·늦게 닿을 때
    lo = pose(B1 - db, GAP + 0.6)[2] - 2 * (HB - PR) - 0.6
    hi = pose(B1 + db, GAP - 0.6)[2] + 0.6
    return q, lo, hi


# ═════════════════ 끼임 ═════════════════
CAGE_H = 0.5


@lru_cache(None)
def cage(r=4.4, soft=0.6, cover=True):
    """통 안에 손가락이 닿는가: 안 움직이는 입체들을 0.5 mm 칸으로 나누고 반지름 r 인 공의 가운데가 밖에서부터 이어져 갈 수 있는 자리를 모두 찾음. 손잡이의 뿌리 원판은 늘 그 자리에 있는 둥근 것이라 함께 넣음.
    r = 4.4: 지름 10 손가락(살이 0.3 눌리고 뽑기 오차로 틈이 0.6 넓어질 것까지), r = 3.45: 다 눌린 지름 7.5 손가락(틈이 0.6 넓어질 것까지).
    돌려줌 (그 자리의 손가락(반지름 r + soft)에 닿는 움직이는 부품의 칸 수, 통 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수)"""
    lo, n = np.array([S[0] - 112.0, S[1] - 24.0, -1.0]), np.array([336, 366, 112])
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
    T = statics()
    free = ~fat(vox([T[k] for k in ("뒤판", "받침", "덮개 꼬치") + (("덮개",) if cover else ())] + [at(turn(lever_local(), 0.0)), at(K.prism(circ(BOSS_R), Z1, BOSS_T))]), r)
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
    mv = vox([m for b in np.arange(B0, B1 + 0.1, 1.0) for m in (lambda v: (v["토"], v["막대"]))(movers(float(b)))])
    mv[:, :, zs > ZC - 0.6] = False                   # 덮개 앞으로 나온 목은 손잡이와 함께 드러난 것
    inside = shapely.contains_xy(affinity.translate(cavity(), *S), XX, YY)
    ins = A[inside][:, (zs > ZPAD) & (zs < ZF)].sum()
    return int((mv & fat(A, r + soft)).sum()), int(ins), int(A.sum())


def nip_bodies(e):
    """앞에서 본 것(원점 S). 통과 덮개는 손잡이보다 뒤에 있음"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    return {"손잡이": ("C", fat(lever_plan()), ZL1), "통과 덮개": ("fix", fat(unary_union([outer(), cover_plan()])), ZC), "받침판": ("fix", fat(foot()), ZP), "바닥판": ("fix", fat(box(-130, -45, 110, K.BASE_TOP - S[1])), 63.0),
            "뒤판": ("fix", fat(box(K.BOARD_X[0] - S[0], -30, K.BOARD_X[1] - S[0], K.BOARD_Y[1] - S[1])), 0.5)}


@lru_cache(None)
def nip():
    d, w = HB - PR + BOSS_G, math.degrees(0.5 / BOSS_R)      # 축과 손잡이 구멍의 놀음, 꼬치 구멍의 틈(뽑기 오차 0.3 까지)만큼 손잡이가 더 도는 각
    p = (LV_R * math.cos(LV_A * DEG), LV_R * math.sin(LV_A * DEG))
    return X.Pinch(nip_bodies, [X.Path("손잡이를 누르고 올림", lambda t, e: {"C": (-t, (0, 0))}, B0 - w, B1 + w, "swing", hand=[("C", p)], same="기둥 둘레로 그냥 돎")], plays={"C": lambda e: [(0, d, 0), (0, -d, 0), (0, 0, d), (0, 0, -d)]})


def finger():
    """손잡이 끝을 쥔 손가락(지름 16, 앞 끝에서 15 mm, 손잡이 자신과 겹치는 자리는 뺌)과 다른 것의 가장 가까운 거리"""
    o, best = statics(), (40.0, "")
    for b in (B0, 0.0, B1):
        a, lv = (LV_A - b) * DEG, at(turn(lever_local(), b))
        c = (S[0] + (LV_R - LV_W / 2) * math.cos(a), S[1] + (LV_R - LV_W / 2) * math.sin(a))
        for q in np.radians(range(0, 360, 15)):
            f = X.cyl(X.FING_D / 2 - 0.05, ZL1 - X.FING_L, ZL1, c[0] + (LV_W / 2 + X.FING_D / 2) * math.cos(q), c[1] + (LV_W / 2 + X.FING_D / 2) * math.sin(q))
            if X.hit(f, lv) > 1.0:
                continue
            for k, m in o.items():
                best = min(best, (X.gap_of(f, m, best[0]), k))
    return best


def hidden_lever():
    """손잡이 뿌리와 덮개 사이의 앞뒤 틈: 손가락이 못 들어가는 6 mm 아래"""
    return ZL0 - ZC + 0.6 + 0.8


# ═════════════════ 응력 ═════════════════
def post_prof():
    return [(HUB_R + 6, ZPAD), (PR + PFIL, ZPAD)] + fil_pts()[1:] + [(PR, PTOP)]


def fe_post():
    """기둥: 손잡이의 앞 끝을 50 N 으로 어느 쪽으로든 밀 때. 토의 끝이 턱이나 꼼짝 않는 들개에 막혀 같은 쪽으로 되미는 힘까지(가장 가까운 닿는 자리로)"""
    f = T50 / abs(x_of(0.0))
    return X.post_fe(post_prof(), BORE, ZPAD, 0.0, lambda z: X.HOLD * np.maximum(ZL1 - np.asarray(z), 0.0) + f * np.maximum(ZM - np.asarray(z), 0.0), {"뿌리": (ZPAD, 18.0), "목": (18.0, 24.0)}, pull=X.HOLD, h=0.24)


T50 = X.HOLD * LV_R                                   # 손잡이 끝을 50 N 으로 밀 때의 돌림힘


def fe_toe(k):
    """토: 끝이 멈춤 턱에 닿은 채(0 위, 1 아래) 손잡이를 50 N 으로 밀 때, 2: 막대가 꼼짝 않는데 밀 때"""
    x = [X_TIP + 2, X_TIP + 2, x_of(B1)][k]
    y = [arc_y(x), LOW[-1][1] - 0.6, arc_y(x)][k]
    f = T50 / abs(x)
    return X.plane_fe(toe_plan().difference(circ(HB)), [("edge", (x, y), (0.0, -f if k != 1 else f), 2.0)], [(circ(HB + 0.3), 1, 1)], Z1 - Z0)


def fe_rod(b=B1):
    """막대: 밸브가 꼼짝 않는데 토가 밀 때(손잡이의 50 N 이 낼 수 있는 만큼). b: 그때 토의 각"""
    x = x_of(b)
    f = T50 / abs(x)
    h = f * (RX - x) / (Y_T - Y_RB - STROKE)
    hold = [(box(RX - VW / 2 - 1, Y_T + 4, RX + VW / 2 + 1, Y_T + 20), 1, 1)]
    return X.plane_fe(rod_plan(), [("edge", (x, HL), (0.0, f), 3.0), ("edge", (RX + RW / 2, Y_T - 3), (-h, 0.0), 3.0), ("edge", (RX - RW / 2, Y_RB + 3), (h, 0.0), 3.0)], hold, Z1 - Z0, cells=1000)


PIN_N = T50 / (2 * (BOSS_R + 0.1))                     # 손잡이 꼬치가 목의 위아래 두 곳에서 받는 힘(돌림힘을 짝힘으로)


def fe_lever(k=1):
    """손잡이: 끝을 50 N 으로 누를 때(k = 1)와 들어 올릴 때(-1). 돌림힘은 꼬치가 위아래 살을 옆으로 미는 짝힘이, 남는 힘은 구멍의 벽이 받아 서로 평형"""
    p, F = ((LV_R - LV_W / 2) * LV)[:2], X.HOLD * k * LV_N[:2]      # 손끝은 손잡이 끝의 둥근 데 전체를 밈
    a, n = np.array([0.0, BOSS_R + 0.2 if k > 0 else -BOSS_F - 0.2]), 17.6      # 남는 힘을 받는 구멍 벽, 꼬치가 살을 미는 자리(위아래 살의 가운데)
    f = (p[0] * F[1] - p[1] * F[0] - (a[0] * F[1] - a[1] * F[0])) / (2 * n)
    return X.plane_fe(lever_hole_plan(), [("edge", tuple(p), tuple(F), 5.0), ("edge", (0.0, n), (f, 0.0), 2.9), ("edge", (0.0, -n), (-f, 0.0), 2.9), ("edge", tuple(a), tuple(-F), 4.0)], [], ZL1 - ZL0)


def fe_root():
    """손잡이 뿌리: 끝을 앞뒤로 50 N 으로 밀 때(판 유한 요소). 목이 구멍의 온 둘레를 묾. 꼬치 구멍이 지나는 데는 그만큼 무른 두께로"""
    t, h = ZL1 - ZL0, K.FIT_D * (1 + math.sqrt(2)) / 2
    hole = boss_sec(BOSS_G)
    r = K.FIT_D / 2 + 0.6
    return XP.plate_fe(lever_plan(), hole, [(None, t), (box(-r, Y_PIN, r, 40), t * (1 - (h / t) ** 3) ** (1 / 3))], [("고정", hole.boundary)], [(tuple(((LV_R - LV_W / 2) * LV)[:2]), X.HOLD)])


# ═════════════════ 요점 보임 ═════════════════
EYE = X.model_eye((0.2, 1.9, 5.0), (0.0, 1.85, 0.0), (S[0] + (0.0 - S0[0]) * SC, S[1] + (1.85 - S0[1]) * SC, ZM), SC)
SWING = [-1 + 5 * math.sin(2 * math.pi * k / 24) for k in range(24)]      # 원본의 시간표로 한 번 흔들릴 때를 고르게 나눈 각


def seen():
    """원본에서 보이는 것: 굽은 토, 토의 윗면과 들개의 밑면이 마주 보는 자리, 밸브의 밑면과 자리의 윗면, 여기서 더한 막대의 눈금과 기준선"""
    F = Z1 + 0.05

    def on_rod(b, pts):
        t, dx, dy = pose(b, GAP - 0.02)
        c, s = math.cos(t), math.sin(t)
        return [(S[0] + RX + dx + (x - RX) * c + y * s, S[1] + dy + 0.015 - (x - RX) * s + y * c, F) for x, y in pts]

    def on_toe(b, pts):
        c, s = math.cos(b * DEG), math.sin(b * DEG)
        return [(S[0] + x * c + y * s, S[1] - x * s + y * c, F) for x, y in pts]
    g = toe_plan().buffer(-0.5)
    body = [(x, y) for x in np.arange(-91.0, -14.0, 4.0) for y in np.arange(-8.0, 30.0, 2.0) if g.contains(Point(x, y))]

    def meet(b):
        x = x_of(max(b, 0.0))
        u = np.arange(x - 12.0, x + 12.1, 1.5)
        return on_toe(b, [(q, arc_y(q) - 0.8) for q in u if q > X_TIP + 2]) + on_rod(b, [(q, HL + 0.8) for q in u if q > LX + 1])

    def valve(b):
        return on_rod(b, [(q, Y_T + h) for q in np.arange(RX - VW / 2 + 0.5, RX + VW / 2, 1.0) for h in (0.5, 1.5, 2.5)]) + [(S[0] + q, S[1] + Y_T - h, ZW + 0.05) for q in [*np.arange(WL + 0.5, GL - 0.2, 1.0), *np.arange(GR + 0.5, WR, 1.0)] for h in (0.5, 1.5, 2.5)]

    def mark(b):
        return on_rod(b, [(RX - RW / 2 + q, S_MK[0] - S_MK[1] * i) for q in (0.5, 1.5, 2.5, 3.5) for i in range(S_MK[2] + 1)]) + [(S[0] + GL - q, S[1] + S_MK[0], ZW + 0.05) for q in (0.5, 1.5, 2.5, 3.5)]
    al = lambda b: [m for k, m in {**statics(), **movers(b)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"굽은 토": lambda b: on_toe(b, body), "토의 윗면이 들개의 밑면을 미는 자리": meet, "밸브의 밑과 자리의 윗면": valve, "막대의 눈금과 기준선": mark}, al, SWING, EYE)


# ═════════════════ 덮개의 굽힘(판 유한 요소) ═════════════════
def cover_plate():
    """(윤곽, 창들, 두께): 앞판에, 두 옆 홈과 아래 턱으로 들어가는 쐐기는 두께 3 으로. 걸림턱 뒤로 들어가는 혀는 띠마다 얇은 쪽 두께로"""
    thin = [box(WR - 0.01, Y_F + 0.3, WR + 2.9, Y_END - 0.1), box(XL - 2.9, Y_F + 3.3, XL + 0.01, slope(XL) + 2.9), *(box(a, Y_F + 0.5, b, Y_F + 3.21) for a, b in foot_x())]
    y, q = notch().bounds[3], notch(back=True).bounds[3]
    lip = [(box(-99, a, 99, b + 0.01).intersection(tongue()), a - q) for a, b in ((y - 2.6, y - 1.9), (y - 1.9, y - 1.3), (y - 1.3, y - 0.8), (y - 0.8, y))]
    return unary_union([cover_plan(), *thin, *(g for g, _ in lip)]).buffer(0.005).buffer(-0.005), open_plan(), [(None, CT)] + [(t, 3.0) for t in thin] + lip


def fe_poke():
    """손끝 50 N 이 살의 어디를 누르든. 받침은 덮개 뒤에 정말 벽이 있는 데만, 밀 때만 받침"""
    _, w, t = cover_plate()
    o, t = unary_union([cover_plan(), *(g for g, h in t if h == 3.0)]).buffer(0.005).buffer(-0.005), [q for q in t if q[1] in (CT, 3.0)]      # 혀는 걸림턱에 가려 손끝이 안 닿고 받침으로도 안 셈
    wall = outer().difference(cavity()).intersection(o)
    return XP.worst_poke(o, w, t, [("얹힘", wall)])


def fe_push():
    """손잡이를 앞뒤로 50 N 밀어 토가 안에서 덮개를 밀 때(토의 어느 자리가 닿든). 버티는 것은 두 옆 홈의 턱, 아래 턱, 허브 위 기둥의 걸림턱뿐"""
    o, w, t = cover_plate()
    hold = [("얹힘", box(WR + 0.5, Y_F + 0.3, WR + 2.9, Y_END - 0.1)), ("얹힘", box(XL - 2.9, Y_F + 3.3, XL - 0.5, slope(XL) + 2.9)), ("얹힘", box(HK[0], notch().bounds[3] - 2.6, HK[1], HK[2]).intersection(tongue())), ("얹힘", box(foot_x()[0][0], Y_F + 0.5, foot_x()[0][1], Y_F + 2.5))]
    ps = []
    for b in (B0, 0.0, B1):
        g = affinity.rotate(toe_plan(), -b, origin=(0, 0)).intersection(o)
        for r in (17.0, 24.0, 34.0, 48.0, 64.0, 84.0):
            q = g.intersection(circ(r + 3).difference(circ(r - 3)))
            ps.append((circ(5.0, q.representative_point().coords[0], 24).intersection(q), X.HOLD))
    return XP.plate_fe(o, w, t, hold, ps, each=True)


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    out = []
    # 목(허브에서 앞으로 나온 통): 손잡이 끝을 앞뒤로 밀 때의 굽힘과, 둘레로 밀 때의 비틀림
    g = X.shell(boss_sec().difference(circ(HB)))
    out.append(("토의 목(기둥 꼭대기 앞에서 굽힘)", X.KT_ROOT * T50 / X.zmod_worst(g), X.LIM_X))
    a = boss_sec().difference(circ(HB)).buffer(-0.01)
    out.append(("토의 목(비틀림)", math.sqrt(3) * T50 / (2 * math.pi * ((BOSS_F + HB) / 2) ** 2 * (BOSS_F - HB)), X.LIM_X))
    k = (ZL1 - Z_PIN) / (ZL1 - ZL0)                   # 손잡이가 목을 고르게 기울이는 힘으로 물 때 꼬치 높이까지 걸린 굽힘의 몫
    out.append(("목의 꼬치 구멍 가장자리", X.hole_stress(T50 * (3 * k ** 2 - 2 * k ** 3), BOSS_F, PTOP + 0.4 + HB - Z_PIN, K.FIT_D), X.LIM_X))
    t, h = ZL1 - ZL0, K.FIT_D * math.sqrt(2)
    w1, w2 = LV_U - BOSS_R - 0.2, LV_D - BOSS_F - 0.2      # 목의 위쪽 살(꼬치 구멍이 지남)과 아래쪽 살(안 뚫림)
    wn = X.slab(w1, t) * (1 - (h / t) ** 3) + X.slab(w2, t)
    an = 2 * X.SKIN * (w1 + w2) + 4 * X.WALL * (t - 2 * X.SKIN) - 2 * X.WALL * (h - 0.0)
    out.append(("손잡이 뿌리(앞뒤로 밀 때, 목 위아래의 살이 굽힘을 다 받는 것으로)", T50 / wn, X.LIM_P))
    out.append(("손잡이 뿌리(목의 두 옆이 물어 굽힘의 반과 당김을 함께 받는 것으로)", T50 / 2 / wn + T50 / (2 * t / 3) / an, X.LIM_P))
    out.append(("손잡이 팔(앞뒤로 밀 때)", H * (LV_R - 18.0) / X.slab(2 * 9.5, t), X.LIM_P))
    out.append(("손잡이 꼬치(손잡이의 돌림힘을 목의 위아래 두 곳에서 받을 때)", X.skewer(PIN_N, 2.0, d, "외팔"), X.LIM_SK))
    out.append(("손잡이 꼬치(손잡이를 앞으로 당길 때)", X.skewer(H, 2.0, d, "외팔"), X.LIM_SK))
    a, b, c, e = HK
    out.append(("허브 위 기둥의 걸림턱(덮개가 앞으로 밀릴 때, 턱 하나가 다 받음)", X.KT_ROOT * H * (c - (c - e + 14.0) / 2) / (X.slab(b - a, c - e - 14.0) * 1.0), X.LIM_X))
    out.append(("덮개 홈의 턱(덮개를 당길 때, 20 mm 가 다 받음)", X.KT_ROOT * H * 3.0 / X.slab(20.0, 3.0), X.LIM_X))
    out.append(("덮개의 귀(덮개를 밀어 올릴 때)", X.KT_ROOT * H * (ZF - Z_TAB) / X.zmod_axis(X.shell(box(0, 0, 4.0, TAB[1] - TAB[0])), 0.0), X.LIM_X))
    out.append(("덮개 꼬치(덮개를 밀어 올릴 때)", X.skewer(H, 2.4, d, "외팔"), X.LIM_SK))
    f = T50 / abs(X_TIP + 2)
    out.append(("토가 멈추는 턱(손잡이를 끝까지 밀 때)", X.KT_ROOT * f * (X_ST - XL) / X.slab(ZW - ZP, 4.0), X.LIM_P))
    wall = X.shell(outer().difference(cavity()).intersection(box(-20, Y_T - 30, 60, Y_T - 10)))
    out.append(("탑의 벽 뿌리(덮개 앞면을 옆으로 밀 때, 높이 20 mm 만큼의 벽)", X.KT_ROOT * H * (ZC - ZP) / X.zmod_axis(wall, 90.0), X.LIM_X))
    out.append(("받침판(기둥 둘레)", H * (ZL1 - ZPAD) / 2 / X.slab(38.0, ZPAD) + T50 / 2 / X.slab(38.0, ZPAD), X.LIM_P))
    out.append(("받침판이 뒤판 위로 나온 자리(탑 끝을 밀 때)", H * (S[1] + Y_END - K.BOARD_Y[1]) / X.slab(30.0, ZP), X.LIM_P))
    return out


# ═════════════════ 그 밖의 셈 ═════════════════
def pull():
    """받침 꼬치가 뽑히는 힘"""
    v = lambda x, y, z: (S[0] + x, S[1] + y, z)                                # noqa: E731
    lev = [v(LV_R * math.cos((LV_A - b) * DEG), LV_R * math.sin((LV_A - b) * DEG), z) for b in (B0, 0, B1) for z in (ZL0, ZL1)]
    cov = [v(x, y, ZC) for x, y in ((XL, Y_F), (WR, Y_F), (XL, slope(XL)), (WR, 50.0), (-10.0, slope(-10.0)))]
    top = [v(x, Y_END, z) for x in (WL - 3, WR + SW) for z in (ZP, ZC)]
    f = foot().intersection(box(K.BOARD_X[0] - S[0], K.BOARD_Y[0] - S[1], K.BOARD_X[1] - S[0], K.BOARD_Y[1] - S[1]))
    return X.anchor_pull(affinity.translate(f, *S), [(S[0] + x, S[1] + y) for x, y in H_B], {"손잡이 끝": lev, "덮개": cov, "탑의 위 끝": top})


def contact():
    """토가 들개를 미는 자리: (들개 왼쪽 끝까지 남은 거리의 최소, 토 윗면 원호의 왼쪽 끝까지 남은 거리의 최소, 가로 자리의 두 끝)"""
    lo, le, xs = 99.0, 99.0, []
    for g in (GAP, GAP - 0.6, GAP + 0.6):
        for b in BS:
            p, _, up = touch(float(b), g)
            if up < 0.3:                              # 아직 안 뜬 때
                continue
            t, dx, dy = pose(float(b), g)
            c = [RX + dx + (LX + 0.8 - RX) * math.cos(t) + HL * math.sin(t)]
            r = b * DEG
            tip = (X_TIP + 1.2) * math.cos(r) + arc_y(X_TIP + 1.2) * math.sin(r)
            lo, le = min(lo, p[0] - c[0]), min(le, p[0] - tip)
            xs.append(p[0])
    return lo, le, (min(xs), max(xs))


def touch_solid():
    """실제 입체로 본 닿음: 셈한 자세에서 토와 막대의 틈의 최대, 막대를 0.1 mm 내렸을 때 겹친 부피의 최소, 앉았을 때 밸브와 자리의 틈"""
    far, bite = 0.0, 9.0
    for b in np.arange(1.0, B1 + 0.1, 1.0):
        T = at(turn(toe_local(), float(b)))
        far = max(far, X.gap_of(rod_at(pose(float(b))), T, 2.0))
        bite = min(bite, X.hit(rod_at(pose(float(b)), -0.1), T))
    p = pose(B0)
    return far, bite, X.gap_of(rod_at(p), at(base_make()), 2.0), X.gap_of(rod_at(p), at(turn(toe_local(), B0)), 9.0)


def fast():
    """막대가 토를 놓치지 않는 가장 빠른 흔들림 {마찰: 1초에 왕복 몇 번}: 손잡이를 두 끝 각 사이에서 고르게 흔들 때 토 윗면이 내려가는 빠르기의 변화가, 막대가 떨어지는 빠르기의 변화(중력에서 막는 마찰을 뺀 것)보다 작을 때"""
    m, amp = fall()[1], (B1 - B0) / 2 * DEG * 78.0
    return {k: math.sqrt(9810.0 * (1 - 1 / v) / amp) / 2 / math.pi for k, v in m.items()}


def land():
    """막대가 다 올라간 데서 그냥 떨어질 때 (에너지 밀리줄, 살이 1 mm 에 10 N 으로 눌릴 때의 힘 N, 누르고만 있는 무게 N)"""
    w = mass("막대")[0]
    e = w * rise()[2]
    return e, math.sqrt(2 * 10.0 * e), w


def over():
    T = statics()
    B = {k: m for k, m in T.items() if k != "바닥판"}
    a = X.overlap(B, movers, [float(b) for b in np.arange(B0, B1 + 0.01, 0.5)])
    b = X.overlap({"바닥판": T["바닥판"]}, lambda q: {**movers(q), "받침": T["받침"], "덮개": T["덮개"]}, [B0, -3.0, 0.0, 2.0, B1])
    return a, b


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    T, M = statics(), movers(0.0)
    unit = M["토"] + M["손잡이"] + M["손잡이 꼬치"]
    b0, b1 = at(turn(toe_local(), B1 + 0.6)), at(turn(toe_local(), B0 - 0.6))
    return {"토를 앞으로": X.first_stop(unit, [T["덮개"]]), "손잡이를 앞으로": X.first_stop(M["손잡이"], [M["손잡이 꼬치"]]), "막대를 앞으로": X.first_stop(M["막대"], [T["덮개"]]),
            "막대를 위로(손잡이를 다 누른 때)": X.first_stop(rod_at(pose(B1)), [T["받침"]], (0, 1, 0), 9.0), "덮개를 앞으로": X.first_stop(T["덮개"], [T["받침"]]), "덮개를 위로": X.first_stop(T["덮개"], [T["덮개 꼬치"]], (0, 1, 0)),
            "덮개를 아래로": X.first_stop(T["덮개"], [T["받침"]], (0, -1, 0))}, (X.hit(b0, T["받침"]), X.hit(b1, T["받침"]))


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    T = statics()
    rot = lambda m, r, c: m.translate(tuple(-v for v in c)).rotate(r).translate(tuple(c))      # noqa: E731
    lv = lever_local()
    c = T["덮개"].bounding_box()
    r = movers(B0)["막대"].bounding_box()
    mid = lambda b: [(b[i] + b[i + 3]) / 2 for i in range(3)]                 # noqa: E731
    return {"토를 앞뒤로 뒤집어": X.hit(rot(at(toe_local()), (0, 180, 0), (*S, ZM)), T["받침"]), "손잡이를 반 바퀴 돌려": X.hit(lv.rotate((0, 0, 180)), toe_local()), "손잡이를 앞뒤로 뒤집어(꼬치가 안 들어감)": X.hit(rot(lv, (0, 180, 0), (0, 0, (ZL0 + ZL1) / 2)), pin_local()),
            "막대를 위아래로 뒤집어": X.hit(rot(movers(B0)["막대"], (180, 0, 0), mid(r)), T["받침"]), "막대를 좌우로 뒤집어": X.hit(rot(movers(B0)["막대"], (0, 180, 0), mid(r)), T["받침"]), "덮개를 앞뒤로 뒤집어": X.hit(rot(T["덮개"], (0, 180, 0), mid(c)), T["받침"])}


def order():
    """조립 순서대로 끼울 때의 겹침"""
    T, M = statics(), movers(B0)
    todo = [(k, T[k], (0, 0, 1), 20.0) for k in T if k.startswith("꼬치 ")]
    todo += [("토", M["토"], (0, 0, 1), 40.0), ("막대", M["막대"], (0, 0, 1), 30.0), ("덮개", T["덮개"], (0, 1, 0), 175.0), ("덮개 꼬치", T["덮개 꼬치"], (-1, 0, 0), 30.0),
             ("손잡이", M["손잡이"], (0, 0, 1), 30.0), ("손잡이 꼬치", M["손잡이 꼬치"].translate((0, 0, 0)), tuple(np.array([math.sin(B0 * DEG), math.cos(B0 * DEG), 0.0])), 60.0)]
    return X.assembly([T["뒤판"], T["받침"]], todo)


def side():
    """스치는 짝의 옆 틈: 두 윤곽이 저마다 0.3 mm 통통할 때의 (틈, 이름). 멈춤 턱과 밸브 자리, 안내는 일부러 닿는 자리라 따로 봄"""
    bs = [float(b) for b in np.arange(B0, B1 + 0.01, 1.0)]
    tp = lambda b: affinity.rotate(toe_plan(), -b, origin=(0, 0))             # noqa: E731
    rp = lambda b: affinity.translate(affinity.rotate(rod_plan(), -pose(b)[0] / DEG, origin=(RX, 0)), pose(b)[1], pose(b)[2])      # noqa: E731
    wall = outer().difference(cavity())
    ceil = wall.intersection(box(X_ST + 1, 10.0, GL + 0.2, Y_W))                # 비탈 천장과 목 옆의 벽
    hub = wall.intersection(box(-40, -60, 15.5, -5))                          # 허브 아래의 벽
    return X.side_gap({"들개와 비탈 천장": [(rp(b), ceil) for b in bs], "허브와 통": [(tp(b), hub) for b in bs], "허브와 막대": [(circ(HUB_R), rp(b).intersection(box(0, -99, 99, 18))) for b in bs],
                       "목과 덮개": [(circ(BOSS_R), cover_plan())], "막대 위 끝과 천장": [(rp(b).intersection(box(-99, Y_T, 99, 200)), box(WL - 2, Y_TOP, WR + 2, Y_END)) for b in bs]})


def small():
    """짧은 셈들을 한데"""
    lk = X.turn_lock(JR, hands())
    return dict(rod=rod_lock(), fall=fall(), need=hand_need(), rise=rise(), lock=lk, fast=fast(), land=land(), contact=contact(), touch=touch_solid(), side=side(), mass=mass("막대")[0])


def solid_():
    return dict(stops=stops(), wrong=wrong(), fing=finger(), seen=seen(), stress=stress_rows())


JOBS = ["fe_post()", "fe_toe(0)", "fe_toe(1)", "fe_toe(2)", "fe_rod()", "fe_rod(0.0)", "fe_lever()", "fe_lever(-1)", "fe_root()", "fe_poke()", "fe_push()", "cage()", "cage(3.75)", "cage(4.4, 0.6, False)", "small()", "over()", "solid_()", "order()", *X.pinch_jobs("nip()", 3)]


# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="286-base.stl", label="받침(판과 통과 기둥이 한 몸)", count=1, make=lambda: flat_make(base_make()), pose="뒤판에 닿는 넓은 면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="286-cover.stl", label="덮개(살창)", count=1, make=lambda: flip_make(cover_local()), pose="살창의 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="286-toe.stl", label="굽은 토(허브와 한 몸)", count=1, make=lambda: flat_make(toe_local()), pose="허브의 짧은 쪽 넓은 면을 바닥에 놓고, 긴 목이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="286-rod.stl", label="막대(들개와 밸브가 한 몸)", count=1, make=lambda: flat_make(rod_local()), pose="눈금이 없는 넓은 면을 바닥에 놓고 눕혀서 뽑아요(서포트 없이)"),
    dict(file="286-lever.stl", label="손잡이", count=1, make=lambda: flat_make(lever_local()), pose="넓은 면을 바닥에 놓고 눕혀서 뽑아요(서포트 없이)"),
]
HN = [K.name_of(S[0] + x, S[1] + y) for x, y in H_B]
SKEWERS = [
    dict(len=SK_PIN, count=1, use="손잡이 꼬치(손잡이와 토를 묶어요)", at=["손잡이 구멍"]),
    dict(len=SK_TAB, count=1, use="덮개 꼬치(덮개가 위로 못 빠지게 막아요)", at=["덮개 귀의 구멍"]),
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(받침을 뒤판에 붙들어요)", at=list(HN)),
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
H1, H2 = HN[:8], HN[8:]

GUIDE = dict(
    principle="증기 기관의 밸브는 증기가 지나는 길을 여닫는 뚜껑이에요. 이 기계는 짧은 팔을 조금씩 흔들어 그 뚜껑을 들어 올려요. "
              "흔들리는 축에 굽은 팔이 달려 있어요. 이 팔을 토라고 해요. 토의 볼록한 윗면이 들개(막대에서 옆으로 뻗은 받침)의 평평한 밑면을 밀어요. "
              f"들개는 막대와 한 몸이라 막대째 올라가요. 그러면 막대 위 끝의 밸브가 자리에서 {STROKE:.0f} mm쯤 떠요. "
              "토가 거꾸로 돌면 막대는 제 무게로 내려와요. 토는 밀기만 하고 당기지는 못해요. 그래서 토가 더 내려가면 둘 사이에 틈이 생겨요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞면에 대요. 높은 탑이 오른쪽 위로 가게 해요. {SK_B} mm 꼬치 {len(H1)}개를 받침 구멍을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"{SK_B} mm 꼬치 {len(H2)}개를 {', '.join(H2)} 구멍에 똑같이 꽂아요. 받침을 살짝 당겨 봐요. 흔들리지 않으면 잘된 거예요.",
        "굽은 토를 받침의 굵은 기둥에 앞에서 끼워요. 긴 팔이 왼쪽으로, 볼록한 면이 위로 가게 해요. 목의 납작한 면은 아래를 봐요. 토가 기둥 둘레로 가볍게 흔들리면 잘된 거예요.",
        "막대를 앞에서 넣어요. 눈금이 앞을 보고, 옆으로 뻗은 들개가 왼쪽으로 가게 해요. 들개는 토 위에 와요. 밸브는 탑 꼭대기의 넓은 칸에 들어가요. 막대를 손으로 들었다 놓아서 제 무게로 내려오는지 봐요.",
        f"덮개를 탑 위에서 아래로 밀어 내려요. 덮개의 두 옆을 받침의 비스듬한 홈에 끼워요. 끝까지 내려가면 덮개가 굵은 기둥 위쪽의 턱 뒤로 들어가고, 덮개의 귀가 탑의 왼쪽에 와요. 귀의 구멍에 왼쪽에서 {SK_TAB} mm 꼬치 1개를 끝까지 꽂아요.",
        f"손잡이를 토의 목에 끼워요. 납작한 면끼리 맞추면 손잡이가 오른쪽을 봐요. 손잡이 위쪽의 구멍에 {SK_PIN} mm 꼬치 1개를 끝까지 꽂아요. 꼬치 끝이 위로 조금 남아요.",
        "손잡이 끝을 천천히 눌렀다 올려요. 살창 안에서 토가 들개를 밀고 밸브가 떠요. 탑의 기준선에 맞는 눈금을 읽어요. 눈금 한 칸은 2 mm예요. 손잡이를 올리면 막대가 먼저 앉고, 그다음에 토와 들개 사이가 벌어져요. 1초에 두 번보다 빠르게는 흔들지 않아요.",
    ],
    ask=["손잡이를 천천히 눌러 보세요. 밸브는 토가 어디쯤 왔을 때 뜨기 시작하나요?",
         "토의 윗면이 볼록하지 않고 곧으면 어떻게 될까요? 토가 들개에 닿는 자리를 눈으로 따라가 보세요."],
    simplify=[
        f"모델(책의 기계를 본뜬 3D 설계)의 1을 {SC:g} mm로 했어요. 토 윗면의 굽은 모양과 흔들리는 각, 밸브가 뜨는 높이는 모델 그대로예요.",
        "모델의 막대와 밸브는 둥글어요. 여기서는 들개와 막대와 밸브를 납작한 한 판으로 뽑아요. 밸브의 자리도 둥근 구멍이 아니라 두 어깨예요.",
        "막대를 받치는 자리를 모델보다 위아래로 멀리 두었어요. 들개는 막대의 옆을 밀어서 막대를 기울이려고 해요. 받치는 자리가 멀어야 플라스틱 막대가 끼어 멈추지 않아요.",
        "들개와 막대가 만나는 목을 모델보다 굵고 둥글게 했어요. 토의 아랫면도 조금 두껍게 했어요. 둘 다 안 부러지게 하려는 거예요.",
        f"들개의 밑면을 {DH:.1f} mm 낮췄어요. 막대가 틈만큼 기울면 밸브가 덜 떠요. 낮춘 만큼 그 몫을 메워요.",
        "모델은 축이 저절로 흔들려요. 여기서는 손잡이로 흔들어요. 토의 끝을 조금 늘여서 두 끝에서 멈춤 턱에 닿게 했어요.",
        "토와 막대 둘레에 통과 살창을 둘렀어요. 토와 들개 사이에 손가락이 끼이지 않게 하려는 거예요. 살창 틈에는 아무것도 넣지 않아요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         f"틈과 뽑기 오차 때문에 밸브가 뜨는 높이는 {rise()[1]:.0f} mm에서 {rise()[2]:.0f} mm 사이로 달라질 수 있어요. 막대는 무게로만 내려와요. 뻑뻑한 정도를 나타내는 수를 마찰 계수라고 해요. 뽑은 플라스틱끼리는 보통 0.2에서 0.5쯤이에요. 이 수가 0.5여도 막대의 무게가 막는 힘의 5배쯤이라 잘 내려와요. "
         "막대가 중간에 멈추면 막대의 두 옆면과 안내의 안쪽을 사포로 문질러요. 토와 손잡이처럼 꼭 맞게 끼우는 자리가 빡빡해도 사포로 조금 문질러요. 기름은 바르지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=[tuple(j for j in JOBS if j.startswith("nip("))])
    s, d = J["small()"], J["solid_()"]
    b = [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")] + [movers(q)["토"].bounding_box() for q in (B0, B1)]
    top = max(q[4] for q in b)
    low = min(movers(q)["손잡이"].bounding_box()[1] for q in (B0, 0.0, B1))
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침과 움직이는 부품이 뒤판의 좌우 안. 탑의 위 끝만 뒤판 위로 15 mm 안쪽 나옴", all(HN) and all(K.name_of(*K.hole(h)) == h for h in HN) and min(q[0] for q in b) >= K.BOARD_X[0] and max(q[3] for q in b) <= K.BOARD_X[1] and top - K.BOARD_Y[1] < 15.0 and min(q[1] for q in b) > K.BASE_TOP and low - K.BASE_TOP > 0.65,
             f"흔들 축 가운데 {S[0]:g}, {S[1]:g}. 받침 꼬치 {'·'.join(HN)}. 탑의 위 끝 {top:.1f}(뒤판 위 끝 {K.BOARD_Y[1]:g} 보다 {top - K.BOARD_Y[1]:.1f} mm 위, 뒤에 받칠 것이 없는 자리는 받침판이 버팀). 손잡이의 뿌리 원판과 바닥판 사이 {low - K.BASE_TOP:.2f} mm(축의 놀음 {HB - PR:.2f} 와 뽑기 오차 0.3 을 빼도 남음)")
    q, lo, hi = s["rise"]
    rows.add(f"요점: 원본의 흔들림({-B0:g}도 내려간 데서 {B1:g}도 올라간 데까지)으로 밸브가 원본의 높이 {STROKE:.2f} mm 만큼 뜨고, 오차가 모두 나쁘게 겹쳐도 뜸", abs(q[GAP] - STROKE) < 0.15 and lo > 1.5 and STROKE / 0.3 > 10,
             f"그린 대로 {q[GAP]:.2f} mm(뽑기 오차 0.3 의 {STROKE / 0.3:.0f}배, 막대와 안내의 한쪽 틈 {GAP:g} 의 {STROKE / GAP:.0f}배). 안내의 틈이 0.6 좁으면 {max(q.values()):.2f}, 넓으면 {min(q.values()):.2f}. 축의 놀음, 멈춤 턱과 윤곽의 오차까지 모두 겹치면 {lo:.2f}~{hi:.2f} mm")
    far, bite, seat, open_ = s["touch"]
    rows.add("토의 볼록한 윗면이 들개의 평평한 밑면을 밀고, 되돌아가면 떨어짐(실제 입체로)", far < 0.05 and bite > 1e-3 and seat < 0.05 and open_ > 1.5, f"올라가는 동안 셈한 자세에서 토와 들개의 틈 많아야 {far:.4f} mm, 0.1 mm 더 내리면 적어도 {bite:.1f} 세제곱 mm 겹침. 토가 다 내려간 때 밸브와 자리의 틈 {seat:.3f}, 토와 들개 사이 {open_:.2f} mm")
    a, le, xs = s["contact"]
    rows.add("토가 들개 밑면의 끝에서 안 벗어남: 닿는 자리가 두 부품의 끝에서 5 mm 넘게 안쪽", min(a, le) > 5.0, f"막대가 뜬 동안 닿는 자리는 축에서 왼쪽으로 {-xs[1]:.1f}~{-xs[0]:.1f} mm. 들개 왼쪽 끝까지 적어도 {a:.1f}, 토 윗면의 둥근 곡선이 끝나는 데까지 적어도 {le:.1f} mm(막대의 기울기와 안내 틈 0.6 까지)")
    rows.add(*X.lock_row({"손잡이": s["lock"], "토가 막대를 밀 때(온 흔들림, 틈과 윤곽의 오차, 토의 앞뒤 모서리)": {s["rod"][1]: s["rod"][0]}}))
    lowf, mul = s["fall"]
    rows.add("막대가 원본처럼 제 무게만으로 내려옴: 무게가 막는 힘의 5배(마찰 0.5), 1.1배(0.77) 이상, 1초에 두 번 흔들어도 토를 안 놓침(용수철 없음)", mul[0.5] >= 5.0 and mul[0.77] >= 1.1 and lowf >= X.LOCK_NEED and min(s["fast"].values()) >= 3.0,
             "무게는 막는 힘의 " + ", ".join(f"마찰 {k:g} 에서 {v:.2f}배" for k, v in mul.items()) + f"(안내의 틈과 윤곽 오차가 나쁜 쪽, 막는 힘은 막대 가운데 줄에 걸린 것으로). 스스로 내려올 수 있는 가장 큰 마찰 계수 {lowf:.2f}. 토를 놓치지 않는 가장 빠른 흔들림: " + ", ".join(f"마찰 {k:g} 에서 1초에 {v:.1f}번" for k, v in s["fast"].items()) + f". 막대 무게 {s['mass'] * 1000 / 9.81:.0f} g")
    rows.add(*X.hand_row({"손잡이(밸브 위에 1 뉴턴)": s["need"]}))
    e, f, w = s["land"]
    rows.add(f"밸브가 자리로 내려앉는 힘이 {X.PINCH_LIM:.1f} 뉴턴 아래(밸브와 자리는 끼임 셈에서 뺌)", f < X.PINCH_LIM, f"막대를 내리는 것은 무게 {w:.2f} 뉴턴뿐이고 토는 당기지 못함. 다 올라간 데서 그냥 떨어질 때의 에너지 {e:.1f} 밀리줄, 손가락 살이 1 mm 에 10 뉴턴으로 눌릴 때 {f:.1f} 뉴턴. 게다가 살창 속이라 손가락이 안 닿음")
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 3)]), "손가락 끼임: 손잡이와 받침·덮개·바닥판")
    c, c7, c0 = J["cage()"], J["cage(3.75)"], J["cage(4.4, 0.6, False)"]
    rows.add("토·들개·막대·밸브에는 손가락이 아예 안 닿음(통과 살창)", c[:2] == (0, 0) and c7[:2] == (0, 0) and c0[0] > 0,
             f"0.5 mm 칸으로 지름 10 손가락(살이 0.3 눌리고 틈이 0.6 넓게 뽑힌 것까지 쳐 지름 8.8)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 통 안 {c[1]}칸, 거기서 닿는 움직이는 부품 {c[0]}칸(토 1도마다). 다 눌린 가는 손가락(지름 7.5)으로 세어도 통 안 {c7[1]}칸, 닿는 부품 {c7[0]}칸. 덮개를 빼고 세면 {c0[0]}칸이 닿으므로 셈이 살아 있음. 끼임 셈에서 토와 들개, 밸브와 자리, 막대와 안내는 이 까닭으로 뺌")
    p = J["fe_post()"]
    sr = [("기둥 뿌리", p["뿌리"]), ("기둥 목", p["목"]), ("토(위 턱에 닿은 채 밀 때)", J["fe_toe(0)"]), ("토(아래 턱에 닿은 채 밀 때)", J["fe_toe(1)"]), ("토(막대가 꼼짝 않을 때)", J["fe_toe(2)"]), ("막대와 들개(밸브가 꼼짝 않는데 토가 밀 때)", J["fe_rod()"]), ("막대와 들개(막 닿은 때 꼼짝 않으면)", J["fe_rod(0.0)"]), ("손잡이(누를 때)", J["fe_lever()"]), ("손잡이(들어 올릴 때)", J["fe_lever(-1)"]), ("손잡이 뿌리(앞뒤로 밀 때, 판 셈)", J["fe_root()"]),
          ("덮개의 살창을 손끝으로 누를 때(가장 나쁜 자리)", J["fe_poke()"]), ("덮개를 토가 안에서 밀 때(손잡이를 앞뒤로 밀어서)", J["fe_push()"]), *d["stress"]]
    rows.stress(sr, note=f"손잡이 끝을 어느 쪽으로든 밀 때(돌림힘 {T50:.0f} 뉴턴 mm), 덮개를 누르고 당길 때")
    rows.pegs(pull(), len(H_B))
    (v1, w1, n1), (v2, w2, n2) = J["over()"]
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V, f"{n1}자세(0.5도마다)와 바닥판까지 넣은 {n2}자세, 모든 짝에서 겹침 최대 {max(v1, v2):.4f} 세제곱 mm{('(' + (w1 or w2) + ')') if max(v1, v2) > 1e-6 else ''}")
    g, gn = s["side"]
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", g > 0 and GAP > 0.6 and ZF - Z1 + Z0 - ZPAD > 0.6 and ZL0 - ZC > Z0 - ZPAD, f"가장 좁은 짝 {gn}: 저마다 0.3 씩 커도 {g:.2f} mm 남음. 막대와 안내 한쪽 {GAP:g}. 토와 막대의 앞뒤 틈 합 {ZF - Z1 + Z0 - ZPAD:.1f}(뒤는 통의 바닥, 앞은 덮개가 안내). 손잡이와 덮개 사이 {ZL0 - ZC:.1f} mm 는 토가 뒤로 밀리는 {Z0 - ZPAD:.1f} 보다 넓음. 기둥과 허브의 반지름 틈 {HB - PR:.2f}")
    sp, (h1, h0) = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄). 토는 두 끝 각에서 턱에 멈춤", all(v[1] > 0.3 for v in sp.values()) and min(h1, h0) > 0.3, "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {x:.2f} mm·{v:.1f} 세제곱 mm" for k, (x, v) in sp.items()) + f". 토를 끝 각에서 0.6도 더 돌리면 위 턱에 {h1:.1f}, 아래 턱에 {h0:.1f} 세제곱 mm 막힘")
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 도는 반지름 18 mm 이상, 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상", LV_R >= 18 and fd >= X.FING_NEED and BOSS_T <= 60, f"도는 반지름 {LV_R:g}, 앞 끝 {BOSS_T:g}. 끝을 쥔 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm")
    X.seen_row(rows, d["seen"])
    od = J["order()"]
    m = max(v for _, v in od)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", m <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {m:.4f} 세제곱 mm")
    X.print_rows(rows, PARTS)
    thin = {p_["label"].split("(")[0]: sum(1 for k in K.to_mesh(p_["make"]()).split(only_watertight=False)) for p_ in PARTS}
    rows.add("부품마다 한 덩어리(떨어진 조각 없음)", all(v == 1 for v in thin.values()), ", ".join(f"{k} {v}" for k, v in thin.items()))
    rows.add("꼬치 길이 5 mm 단위·15 이상, 꼬치가 부품을 다 지남", all(v["len"] % 5 == 0 and v["len"] >= 15 for v in SKEWERS) and SK_B - K.BOARD_T >= ZP + 2 and SK_B - K.BOARD_T <= ZPAD and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 뒤판 {K.BOARD_T:g} mm 와 받침판을 지나 앞 끝이 통의 바닥과 나란함(토와 막대에 안 걸림). 손잡이 꼬치는 위로 {SK_PIN + Y_PIN - LV_U:.1f} mm 남음. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p_), int(c_)) for t_ in T[1:] for p_, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((L_, sum(c_ for p_, c_ in used if p_ == L_)) for L_ in {p_ for p_, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not bad and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == HN
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "토": ("#93c5fd", "#1e40af"), "막대": ("#fcd34d", "#854d0e"), "손잡이": ("#86efac", "#15803d")}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def cav():
    return affinity.translate(cavity(), *S)


def tick_lines(f, b):
    """막대 앞면의 눈금과 통의 기준선"""
    t, dx, dy = pose(b)
    c, s = math.cos(t), math.sin(t)
    p = lambda x, y: (S[0] + RX + dx + (x - RX) * c + y * s, S[1] + dy - (x - RX) * s + y * c)      # noqa: E731
    for i in range(S_MK[2] + 1):
        y = S_MK[0] - S_MK[1] * i
        f.path(LineString([p(RX - RW / 2, y), p(RX - RW / 2 + (5.5 if i % 5 == 0 else 3.5), y)]).buffer(0.2), "#7c2d12", "#7c2d12", 0.3)
    f.path(LineString([(S[0] + GL - 5, S[1] + S_MK[0]), (S[0] + GL, S[1] + S_MK[0])]).buffer(0.3), "#dc2626", "#dc2626", 0.3)


def machine(f, b, cover=True):
    """앞에서 본 기계"""
    M, st = movers(b), statics()
    f.path(flat(st["받침"]), *PAL["받침"], 1.0)
    f.path(cav(), "#fffaf2", "#b45309", 0.9)
    f.path(Point(*S).buffer(PR, 32), *PAL["받침"], 0.9)
    f.path(flat(M["토"]), *PAL["토"], 1.0)
    f.path(flat(M["막대"]), *PAL["막대"], 1.0)
    tick_lines(f, b)
    if cover:
        f.path(flat(st["덮개"]), PAL["덮개"][0], PAL["덮개"][1], 0.7, 0.45)
    f.path(flat(M["손잡이"]), *PAL["손잡이"], 1.0, 0.92)


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)
        f.text(K.hole(f"{c}1")[0], 0.0, c, "n")
    for j in range(1, K.ROWS + 1):
        f.text(K.BOARD_X[0] - 3.0, K.hole(f"A{j}")[1] - 1.2, str(j), "n", anchor="end")


def turn_graph(f, x0, y0, w, h):
    """축이 돈 각에 따른 밸브의 높이(glm 이 쓴 것을 우리말로 고침)"""
    px_ = lambda b: x0 + (b + 6) / 10.0 * w      # noqa: E731
    py_ = lambda v: y0 + h - v / 6.0 * h      # noqa: E731
    for b in (-6, -4, -2, 0, 2, 4):
        px = px_(b)
        f.raw(f'<line x1="{px:.1f}" y1="{y0:.1f}" x2="{px:.1f}" y2="{y0+h:.1f}" stroke="#e2e8f0"/>')
        lab = f'빼기 {abs(b)}' if b < 0 else f'{b}'
        f.raw(f'<text x="{px:.1f}" y="{y0+h+19:.1f}" font-size="12" text-anchor="middle">{lab}</text>')
    for v in (0, 2, 4, 6):
        py = py_(v)
        f.raw(f'<line x1="{x0:.1f}" y1="{py:.1f}" x2="{x0+w:.1f}" y2="{py:.1f}" stroke="#e2e8f0"/>')
        f.raw(f'<text x="{x0-6:.1f}" y="{py+4:.1f}" font-size="12" text-anchor="end">{v}</text>')
    f.raw(f'<line x1="{x0:.1f}" y1="{y0:.1f}" x2="{x0:.1f}" y2="{y0+h:.1f}" stroke="#334155"/>')
    f.raw(f'<line x1="{x0:.1f}" y1="{y0+h:.1f}" x2="{x0+w:.1f}" y2="{y0+h:.1f}" stroke="#334155"/>')
    base = pose(-6, GAP)[2]
    pts = []
    for i in range(101):
        b = -6.0 + i * 0.1
        pts.append(f'{px_(b):.1f},{py_(pose(b, GAP)[2] - base):.1f}')
    f.raw(f'<polyline points="{" ".join(pts)}" fill="none" stroke="#b45309" stroke-width="2.5"/>')


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이를 누르면 굽은 토(파랑)가 들개를 밀어 막대(노랑)가 올라가고, 맨 위의 밸브가 떠요", "s", "start", px=True)
    f.at(400, 650, 3.0)
    board(f)
    machine(f, 2.0)
    f.label(S[0] - 55.0, S[1] + 14.0, -20, 24, "굽은 토", "end")
    f.label(S[0] - 40.0, S[1] + 34.0, -45, 118, "들개", "end")
    f.label(S[0] + RX, S[1] + 85.0, -20, 146, "막대", "end")
    f.label(S[0] + RX - 6.0, S[1] + Y_T + 5.0, -20, 172, "밸브", "end")
    f.label(S[0] + LV_R - 8, S[1] + 13.0, 100, 84, "손잡이", "start")
    f.label(S[0] - 75.0, S[1] + 6.0, -85, 96, "살창 덮개", "end")
    f.text(20, 712, "밸브가 뜬 높이(mm)", "t", "start", px=True)
    turn_graph(f, 60, 730, 560, 110)
    f.text(340, 880, "축이 돈 각(도). 빼기는 토가 내려간 쪽", "s", "middle", px=True)
    f.text(800, 90, "덮개를 떼고 본 모습", "t", "start", px=True)
    for b, x, cap in ((B0, 925, ["손잡이를 올린 때", "밸브가 앉고 토와 들개가 벌어짐"]), (B1, 1225, ["손잡이를 누른 때", f"토가 들개를 밀어 밸브가 {STROKE:.0f} mm쯤 뜸"])):
        f.at(x, 440, 1.45)
        machine(f, b, False)
        for i, tx in enumerate(cap):
            f.text(x + 5, 470 + 18 * i, tx, "s", "middle", px=True)
    for b, x, cap in ((B0, 830, "앉은 밸브"), (B1, 1180, "뜬 밸브")):
        f.at(x - 6.0 * (S[0] + RX) + 40, 740 + 6.0 * (S[1] + Y_T), 6.0)
        zone = box(S[0] + WL - 3, S[1] + Y_T - 9, S[0] + WR + 3, S[1] + Y_END)
        f.path(zone, *PAL["받침"], 1.0)
        f.path(cav().intersection(zone), "#fffaf2", "#b45309", 1.0)
        f.path(flat(movers(b)["막대"]).intersection(zone), *PAL["막대"], 1.2)
        f.text(x + 40, 815, cap, "s", "middle", px=True)
    f.text(800, 625, "탑 꼭대기를 크게 본 모습", "t", "start", px=True)
    K.notes(f, 850, ["● 토는 들개를 밀기만 해요. 토가 내려가면 막대는 제 무게로 내려와 자리에 앉아요."], x=780)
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
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.0f}", *lines]):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    at_ = {"base": (250, 300, 2.6), "cover": (690, 300, 2.6), "rod": (1130, 280, 2.5), "toe": (330, 680, 2.7), "lever": (830, 680, 2.7)}
    more = {"base": [f"기둥 지름 {2 * PR:g}. 통의 두 옆에 비스듬한 홈"], "cover": [f"살 사이 {SLOT:g}라 손가락이 안 들어가요"], "rod": [f"막대 폭 {RW:g}, 밸브 폭 {VW:g}. 앞면에 {S_MK[1]:g} mm마다 눈금"], "toe": [f"구멍 지름 {2 * HB:.1f}. 윗면은 반지름 {RHO:.0f}의 둥근 곡선"], "lever": [f"축에서 끝까지 {LV_R:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at_[k], p["label"].split("(")[0], more[k])
    K.notes(g, 860, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.   뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, st, M = GUIDE["steps"], {k: flat(m) for k, m in statics().items() if k in ("받침", "덮개", "덮개 꼬치")}, {k: flat(m) for k, m in movers(B0).items()}
    base, toe, rod, cov, tab, lev, pin = [st["받침"].difference(cav()), cav().difference(Point(*S).buffer(PR + 0.4)).boundary.buffer(0.3), Point(*S).buffer(PR)], [M["토"]], [M["막대"]], [st["덮개"]], [st["덮개 꼬치"]], [M["손잡이"]], [M["손잡이 꼬치"]]
    up = lambda x, y0, y1: (S[0] + x, S[1] + y0, S[0] + x, S[1] + y1)          # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=H1, stack=[("뒤판", K.BOARD_T, "board"), ("받침", ZP, "new")], stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], old=base, sk=H2, sk_old=H1),
        dict(cap=T[3], new=toe, old=base, sk_old=HN),
        dict(cap=T[4], new=rod, old=base + toe, sk_old=HN),
        dict(cap=T[5], new=cov + tab, old=base + toe + rod, sk_old=HN, arrows=[up(-45, 100, 60), (S[0] - 35, S[1] + (TAB[0] + TAB[1]) / 2, S[0] - 8, S[1] + (TAB[0] + TAB[1]) / 2)]),
        dict(cap=T[6], new=lev + pin, old=base + toe + rod + cov + tab, sk_old=HN, arrows=[up(0, 62, 30)]),
        dict(cap=T[7], old=base + toe + rod + cov + tab + lev + pin, sk_old=HN, arrows=[up(78, 45, 20), up(52, 85, 105)]),
    ]
    fig = K.Fig

    class Low(fig):
        """탑이 뒤판보다 높으므로 칸 안에서 그림을 14 만큼 내려 그림"""
        def at(self, x, y, s):
            return super().at(x, y + 14, s)
    K.Fig = Low
    try:
        return step_fig(steps)
    finally:
        K.Fig = fig


def step_fig(steps):
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=4, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(B0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at_, m: dict(kind="skewer", len=n, at=at_, solid=m)        # noqa: E731
    return dict(turn=0, view=dict(az=-22, el=20), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1)]),
        dict(text=T[2], add=[s_(SK_B, h, st[f"꼬치 {h}"]) for h in H2]),
        dict(text=T[3], add=[pr("toe", mv["토"])]),
        dict(text=T[4], add=[pr("rod", mv["막대"])]),
        dict(text=T[5], add=[pr("cover", st["덮개"]), s_(SK_TAB, "덮개 귀의 구멍", st["덮개 꼬치"])]),
        dict(text=T[6], add=[pr("lever", mv["손잡이"]), s_(SK_PIN, "손잡이 구멍", mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
