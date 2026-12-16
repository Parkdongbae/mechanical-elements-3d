# 014 복활차(블록과 태클) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m014.ts, 설계표 docs/mm507-sheets/014.md 를 참고.
# 끈 하나를 위쪽 도르래 둘(제자리에서 돌기만)과 아래쪽 도르래 둘(짐과 함께 오르내림)에 번갈아 감는다.
# 아래 블록을 받치는 끈 가닥이 4개라서, 손으로 끈을 80 mm 당기면 짐은 20 mm 올라오고, 힘은 4분의 1 쯤 들어요(마찰 때문에 조금 더).
# 3D 모델은 위 4·아래 4 도르래(8가닥, 8배). 출력판은 위 2·아래 2 도르래(4가닥, 4배)로 줄였다(GUIDE.simplify).
# 짐은 100원 동전을 담은 두레박(458 과 같은 모양)을 아래 블록에 매단다. 끈 한 끝은 뒤판 꼬치(걸이)에 매고, 다른 끝은 당김 손잡이에 맨다.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +(뒤판 앞면 = K.BOARD_FRONT = −15). 이 파일의 입체는 모델 좌표(뒤판 앞면 z = −15).
# 아래의 zr 는 "뒤판 앞면에서 앞으로 잰 거리"(앞면 = 0).
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 14
NAME = "복활차 (블록과 태클)"
MODEL = "m014"

DEG = math.pi / 180
BF = K.BOARD_FRONT                       # 뒤판 앞면 z(모델 좌표)

# ═════════════════ 치수 ═════════════════
HOLE_UP = "K13"                          # 위 블록(고정) 축 = (0, 140)      모델 (0, 127.5)
HOLE_PEG = "I9"                          # 끈 끝을 매는 걸이 꼬치 = (−20, 100)
X_U, Y_U = K.hole(HOLE_UP)
PEG = K.hole(HOLE_PEG)
ROPE_D = 1.5                             # 끈 지름(면실 1.5 mm 안팎)

# 도르래(축 방향 z 로 서서 뽑음: 한쪽 면이 바닥). 45° V 홈이라 받침 없이 뽑힌다.
W = 11.0                                 # 도르래 두께
G_DEPTH = 2.2                            # 홈 깊이
G_FLAT = 2.6                            # 홈 바닥 폭
G_RUN = 2.2                              # 홈 한쪽 벽의 폭(= 깊이: 45°)
FLANGE = (W - G_FLAT - 2 * G_RUN) / 2    # 홈 양쪽 날 두께 2.0
RO_U, RO_L = 28.0, 14.0                  # 위(Ø56)·아래(Ø28) 도르래 바깥 반지름
HUB_U, HUB_L = 6.5, 5.5                  # 허브 반지름
SPOKE_U, SPOKE_L = (6, 4.0), (4, 3.0)    # (바퀴살 수, 폭)


def rope_center(ro, d=ROPE_D):
    """홈 바닥(반지름 ro − G_DEPTH)에 앉은 끈 가운데 반지름. 끈이 굵어 벽에 걸리면 벽에 닿는 높이"""
    rb = ro - G_DEPTH
    r = d / 2
    return max(rb + r, rb - G_FLAT / 2 + r * math.sqrt(2))


RCU, RCL = rope_center(RO_U), rope_center(RO_L)       # 끈 가운데 반지름 위 26.55 · 아래 12.55

# z 쌓기(zr: 뒤판 앞면에서 앞으로). 끈 면 A(뒤쪽), B(앞쪽)
GAP = 0.5                                # 고리·도르래 사이 띄움
BACK = 12.0                              # 위 도르래 뒤 4 mm 고리 셋(두레박이 뒤판에 닿지 않게)
U_A0 = BACK + GAP                        # 위 도르래 A 뒷면 12.5
CA = U_A0 + W / 2                        # 위 도르래 A 끈 면 = 18
MID0 = U_A0 + W + GAP                    # 가운데 4 mm 고리(위) 24 ~ 28
MID1 = MID0 + 4.0
U_B0 = MID1 + GAP                        # 위 도르래 B 뒷면 28.5
CB = U_B0 + W / 2                        # 위 도르래 B 끈 면 = 34
FR0 = U_B0 + W + GAP                     # 앞 2 mm 고리 40 ~ 42
FR1 = FR0 + 2.0
# 아래 블록은 위 블록보다 DL 만큼 뒤쪽(뒤판 쪽)에 둔다: 끈이 위·아래 도르래 사이를 비스듬히 지나는 각(앞뒤로 비껴 가는 거리)을 줄여
# 끈이 홈 날에 쓸리지 않게 한다(위 A→아래 B 의 비껴감 = 도르래 간격 − DL).
DL = 6.0
CAL, CBL = CA - DL, CB - DL              # 아래 도르래 끈 면 12, 28
ZH = (CAL + CBL) / 2                     # 걸이판·두레박 가운데 z = 20
LO_A0 = CAL - W / 2                      # 아래 도르래 뒷면 6.5, 앞쪽 도르래 뒷면 22.5
LO_B0 = CBL - W / 2
HG0 = ZH - 2.0                           # 걸이판 18 ~ 22
LO_RB = LO_A0 - GAP - 2.0                # 아래 뒤 2 mm 고리 4 ~ 6
LO_RF = LO_B0 + W + GAP                  # 아래 앞 2 mm 고리 34 ~ 36
SK_UP = 50                               # 위 축 꼬치 길이(뒤판 뒷면 −6 ~ 앞 44)
SK_LO = 35                               # 아래 축 꼬치 길이(공중에 뜬 축: z 2.5 ~ 37.5)
SK_PEG = 25                              # 걸이 꼬치
PEG_RING0 = CAL + 2.0                    # 걸이 꼬치 앞 고리 14 ~ 16
LO_Z0 = ZH - SK_LO / 2

Y_L0, Y_L1 = 70.0, 90.0                  # 아래 블록 축 높이(맨 아래 ~ 맨 위): 짐 오르내림 20 mm
LIFT = Y_L1 - Y_L0
Y_ATT0 = 113.0                           # 맨 아래일 때 손잡이 끈 매는 막대 높이(손잡이 윗면 115)

# 걸이판(아래 블록에 끼움): 판 두께 4
HG_W = 14.0                              # 폭
HG_R = 7.0
HG_BOT = 17.0                            # 축 아래로 내려오는 길이(아래 막대 바깥)
HG_WIN = 3.0                             # 창 반폭(폭 6)
HG_BAR = 4.0                             # 아래 막대 두께

# 당김 손잡이(판, 두께 8): 원점 = 끈 매는 윗 막대 가운데
HD_W, HD_H, HD_T = 14.0, 24.0, 8.0       # 폭, 높이(윗면 +2 ~ 아랫면 −22), 두께
HD_TOP, HD_BOT = 2.0, -22.0
HD_X = -RCU                              # 손잡이 x(끈이 곧게 내려오는 자리)

# 두레박(458 과 같은 것): 입 위로. 좌표 PZ = 그룹 y − B_BOT, 그룹 원점 = 줄 구멍
B_BOT = -31.5
B_RIM = -11.5
B_RO_TOP, B_RO_BOT = 15.0, 14.5
B_WALL = 2.0
B_FLOOR = 2.0
BAR_Z = 2.0
HUB_R = 4.2
EYE_R = 1.5
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_COIN = 6                               # 짐 동전 수
BK_GAP = 10.0                            # 걸이판 아래 막대 바닥 ~ 두레박 줄 구멍(약 10 mm, 끈으로 맴)
BK_EYE = HG_BOT + BK_GAP                 # 두레박 줄 구멍이 아래 축보다 내려가는 길이 27
BASE_TOP = K.BASE_TOP

ETA = 0.9                                # 도르래 하나의 효율(마찰, 어림)
PLA, FILL = 1.24, 0.55                   # 밀도 g/cm³, 채움 20%·벽 3겹이 꽉 찬 것의 약 55%


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=96):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def prism_xz(g, y0, y1):
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def teardrop(cx, cy, r):
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def vol(m):
    return float(m.volume())


def cyl(r, z0, z1, x=0.0, y=0.0, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, BF + z0))


def ring_solid(x, y, z0, t):
    """멈춤 고리(모델 좌표): 뒤판 앞면에서 z0 떨어진 자리에 두께 t"""
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0, 0, -1.0))).translate((x, y, BF + z0))


# ═════════════════ 도르래 ═════════════════
def sheave_windows(ro, hub, spoke):
    n, sw = spoke
    rb = ro - G_DEPTH
    r_win = rb - 2.0
    spokes = unary_union([affinity.rotate(box(0, -sw / 2, ro + 1, sw / 2), 360.0 / n * i + 90.0, (0, 0)) for i in range(n)])
    ring = Point(0, 0).buffer(r_win, 96).difference(Point(0, 0).buffer(hub, 96))
    return ring.difference(spokes)


def sheave_print(ro, hub, spoke):
    """한쪽 면이 바닥(z = 0), 축은 z. 바퀴살 사이는 창. 45° V 홈"""
    rb = ro - G_DEPTH
    zm = W / 2
    m = rev([(0, 0), (ro, 0), (ro, zm - G_FLAT / 2 - G_RUN), (rb, zm - G_FLAT / 2), (rb, zm + G_FLAT / 2),
             (ro, zm + G_FLAT / 2 + G_RUN), (ro, W), (0, W)], 160)
    return m - K.prism(sheave_windows(ro, hub, spoke), -1, W + 1) - K.prism(K.turn_hole(), -1, W + 1)


def sheave_big():
    return sheave_print(RO_U, HUB_U, SPOKE_U)


def sheave_small():
    return sheave_print(RO_L, HUB_L, SPOKE_L)


def sheave_front(ro, hub, spoke):
    return Point(0, 0).buffer(ro, 96).difference(sheave_windows(ro, hub, spoke)).difference(K.turn_hole())


# ═════════════════ 걸이판 ═════════════════
def hanger_shape():
    outline = LineString([(0, 0), (0, -(HG_BOT - HG_R))]).buffer(HG_R, 64)
    win = LineString([(0, -8.0), (0, -(HG_BOT - HG_BAR - HG_WIN))]).buffer(HG_WIN, 48)
    return outline.difference(win).difference(K.fit_hole())


def hanger_print():
    return K.prism(hanger_shape(), 0.0, 4.0)


# ═════════════════ 당김 손잡이 ═════════════════
def handle_shape():
    outline = box(-HD_W / 2 + 3, HD_BOT + 3, HD_W / 2 - 3, HD_TOP - 3).buffer(3, 32)
    win = LineString([(0, -5.0), (0, -7.0)]).buffer(3, 32)             # y −2 ~ −10, 폭 6
    return outline.difference(win)


def handle_print():
    return K.prism(handle_shape(), 0.0, HD_T)


# ═════════════════ 두레박(458 과 같은 것) ═════════════════
def bucket_print():
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)])
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)])
    barrel = outer - cav
    pz = -B_BOT
    legs = unary_union([box(sg * (B_RO_TOP - B_WALL), top - 0.4, sg * B_RO_TOP, pz - HUB_R + 0.4) for sg in (-1, 1)])
    bar2d = unary_union([legs, box(-B_RO_TOP, pz - HUB_R, B_RO_TOP, pz + 1.0), Point(0, pz).buffer(HUB_R, 64)])
    bar2d = bar2d.difference(teardrop(0, pz, EYE_R))
    return barrel + prism_xz(bar2d, -BAR_Z, BAR_Z)


def _bucket_local(m):
    return m.translate((0, 0, B_BOT)).rotate((-90, 0, 0))


@lru_cache(maxsize=1)
def _bucket_model():
    return _bucket_local(bucket_print())


def bucket_shape():
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    legs = [box(sg * (B_RO_TOP - B_WALL), B_RIM, sg * B_RO_TOP, -HUB_R) for sg in (-1, 1)]
    bar = unary_union([box(-B_RO_TOP, -HUB_R, B_RO_TOP, 1.0), Point(0, 0).buffer(HUB_R, 48)])
    return unary_union([barrel, bar] + legs).difference(Point(0, 0).buffer(EYE_R, 24))


# ═════════════════ 끈 길 ═════════════════
def _tan_left(P, C, r):
    """점 P 에서 원(C, r)의 왼쪽 접점 각(끈이 반시계로 감김)"""
    dx, dy = P[0] - C[0], P[1] - C[1]
    return (math.atan2(dy, dx) + math.acos(r / math.hypot(dx, dy))) % (2 * math.pi)


def _arc(c, r, a0, a1, z, step=3.0):
    n = max(2, int(abs(a1 - a0) / (step * DEG)) + 1)
    return [(c[0] + r * math.cos(a0 + (a1 - a0) * i / n), c[1] + r * math.sin(a0 + (a1 - a0) * i / n), z) for i in range(n + 1)]


GROUP_NAMES = ["걸이에서 아래 뒤쪽 도르래까지 끈", "아래 뒤쪽 도르래에 감긴 끈", "아래 뒤쪽에서 위 뒤쪽 도르래까지 끈", "위 뒤쪽 도르래에 감긴 끈", "위 뒤쪽에서 아래 앞쪽 도르래까지 끈", "아래 앞쪽 도르래에 감긴 끈", "아래 앞쪽에서 위 앞쪽 도르래까지 끈", "위 앞쪽 도르래에 감긴 끈", "손잡이 쪽 끈"]
OWN = [("L1",), ("L1",), ("L1", "U1"), ("U1",), ("U1", "L2"), ("L2",), ("L2", "U2"), ("U2",), ("U2",)]


def rope_groups(y_l, y_att=None, total=None):
    """끈 가운데선(모델 좌표 점 목록, 길이 mm) 아홉 토막. y_att 를 주면 손잡이 매는 높이, total 을 주면 끈 전체 길이로 y_att 를 정한다."""
    th = math.asin((RCL - RCU) / (Y_U - y_l))                  # 바깥 접선 기울기(< 0: 아래가 좁음)
    zla, zlb, zua, zub = BF + CAL, BF + CBL, BF + CA, BF + CB
    phi = _tan_left(PEG, (X_U, y_l), RCL)
    p_s = (PEG[0], PEG[1])
    p_t = (X_U + RCL * math.cos(phi), y_l + RCL * math.sin(phi))
    cr, sr = math.cos(th), math.sin(th)
    low_r = (X_U + RCL * cr, y_l + RCL * sr)
    low_l = (X_U - RCL * cr, y_l + RCL * sr)
    up_r = (X_U + RCU * cr, Y_U + RCU * sr)
    up_l = (X_U - RCU * cr, Y_U + RCU * sr)
    c_l, c_u = (X_U, y_l), (X_U, Y_U)
    g = []
    g.append([(p_s[0], p_s[1], zla), (p_t[0], p_t[1], zla)])                                # 0 걸이 → 아래 뒤 도르래 왼쪽
    g.append(_arc(c_l, RCL, phi, 2 * math.pi + th, zla))                                    # 1 감김
    g.append([(low_r[0], low_r[1], zla), (up_r[0], up_r[1], zua)])                          # 2 오른쪽 위로(조금 비스듬히)
    g.append(_arc(c_u, RCU, th, math.pi - th, zua))                                         # 3 위 뒤 도르래 위를 넘음
    g.append([(up_l[0], up_l[1], zua), (low_l[0], low_l[1], zlb)])                          # 4 왼쪽 아래로(앞 도르래로 비스듬히)
    g.append(_arc(c_l, RCL, math.pi - th, 2 * math.pi + th, zlb))                           # 5 감김
    g.append([(low_r[0], low_r[1], zlb), (up_r[0], up_r[1], zub)])                          # 6 오른쪽 위로(조금 비스듬히)
    g.append(_arc(c_u, RCU, th, math.pi, zub))                                              # 7 위 앞 도르래 위를 넘어 곧게 내려감
    lens = [_plen(x) for x in g]
    if y_att is None:
        y_att = Y_U - (total - sum(lens))
    g.append([(X_U - RCU, Y_U, zub), (X_U - RCU, y_att, zub)])                                # 8 손잡이 쪽
    lens.append(Y_U - y_att)
    return g, lens, y_att


def _plen(pts):
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


@lru_cache(maxsize=1)
def rope_total():
    _, lens, _ = rope_groups(Y_L0, Y_ATT0)
    return sum(lens)


def att_of(y_l):
    return rope_groups(y_l, None, rope_total())[2]


# ═════════════════ 입체(모델 좌표) ═════════════════
def sheave_asm(big, y, zc):
    m = sheave_big() if big else sheave_small()
    return m.translate((X_U, y, BF + zc - W / 2))


def hanger_asm(y_l):
    return hanger_print().translate((X_U, y_l, BF + HG0))


def handle_asm(y_att):
    return handle_print().translate((HD_X, y_att, BF + CB - HD_T / 2))


def bucket_asm(y_l):
    return _bucket_model().translate((X_U, y_l - BK_EYE, BF + ZH))


def skewer_up():
    return cyl(K.SKEWER_D / 2, -K.BOARD_T, SK_UP - K.BOARD_T, X_U, Y_U)


def skewer_lo(y_l):
    return cyl(K.SKEWER_D / 2, LO_Z0, LO_Z0 + SK_LO, X_U, y_l)


def skewer_peg():
    return cyl(K.SKEWER_D / 2, -K.BOARD_T, SK_PEG - K.BOARD_T, PEG[0], PEG[1])


def tube(pts, r=ROPE_D / 2, seg=10):
    sp = [mf.Manifold.sphere(r, seg).translate(p) for p in pts]
    hulls = [mf.Manifold.batch_hull([a, b]) for a, b in zip(sp, sp[1:])]
    return mf.Manifold.batch_boolean(hulls, mf.OpType.Add)


def _bb(m):
    return m.bounding_box()


def _hit(a, b, eps=0.0):
    A, B = _bb(a), _bb(b)
    return all(A[i] < B[i + 3] - eps and B[i] < A[i + 3] - eps for i in range(3))


def inter(a, b):
    return vol(a ^ b) if _hit(a, b) else 0.0


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="014-sheave-big.stl", label="위 도르래(큰 것, Ø56)", count=2, make=sheave_big,
         pose="한쪽 면을 바닥에 놓고 서서 뽑아요. 홈은 45° 라 받침 필요 없음"),
    dict(file="014-sheave-small.stl", label="아래 도르래(작은 것, Ø28)", count=2, make=sheave_small,
         pose="한쪽 면을 바닥에 놓고 서서 뽑아요. 홈은 45° 라 받침 필요 없음"),
    dict(file="014-hanger.stl", label="걸이판(아래 도르래 둘 사이에 끼움)", count=1, make=hanger_print,
         pose="납작하게 눕혀 뽑아요. 받침 필요 없음"),
    dict(file="014-bucket.stl", label="두레박(동전 통 + ㅠ 손잡이)", count=1, make=bucket_print,
         pose="입이 위로 가게 바닥에 놓고 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요(받침 없음)"),
    dict(file="014-handle.stl", label="당김 손잡이", count=1, make=handle_print,
         pose="납작하게 눕혀 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_UP, count=1, use="위 블록 축(뒤판에 꼭 끼움)", at=[HOLE_UP]),
    dict(len=SK_LO, count=1, use="아래 블록 축(구멍에 꽂지 않고 공중에 매달려요)", at=[]),
    dict(len=SK_PEG, count=1, use="끈 끝을 매는 걸이", at=[HOLE_PEG]),
]
RINGS = {2: 4, 4: 4}                     # 2 mm: 위 앞 1 + 아래 앞뒤 2 + 걸이 꼬치 1 / 4 mm: 위 뒤 3 + 위 가운데 1
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "70 cm 1줄(도르래에 감는 끈) + 20 cm 1줄(두레박 매는 끈)"),
       ("추: 100원 동전", f"{N_COIN}개(두레박에 넣어요)")]

GUIDE = dict(
    principle="도르래 여러 개를 틀에 묶은 한 덩어리를 「블록」, 블록 둘과 끈을 함께 쓰는 장치를 「태클」, 그 가운데 도르래를 겹쳐 쓰는 것을 「복활차」라고 해요. "
              "위쪽 도르래 둘은 제자리에서 돌기만 해요. 아래쪽 도르래 둘은 동전 짐과 함께 올라가고 내려가요. "
              "끈 하나가 이 네 도르래를 번갈아 감고 있어서, 짐을 받치는 끈 가닥이 4개예요. 짐 무게를 네 가닥이 나눠 받으니 손으로 당기는 힘은 약 4분의 1이면 돼요. "
              "대신 짐이 20 mm 올라오려면 끈 네 가닥이 모두 20 mm 씩 짧아져야 해서, 손은 약 80 mm 를 당겨야 해요. 힘은 덜 들지만 더 멀리 당겨요.",
    steps=[
        f"꼬치를 {SK_UP} mm 1개, {SK_LO} mm 1개, {SK_PEG} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"위 블록 축을 만들어요. 뒤판 뒤에서 {HOLE_UP} 구멍에 {SK_UP} mm 꼬치를 꼭 끼워 끝이 뒤판 뒷면과 같게 해요. "
        "앞쪽에서 4 mm 고리 3개를 뒤판 앞면에 붙여 밀어 넣어요.",
        "큰 도르래, 4 mm 고리 1개, 큰 도르래, 2 mm 고리 1개 순서로 꼬치에 끼워요. 고리와 도르래 사이는 0.5 mm(종이 한 장 두께)씩 띄워 도르래가 잘 돌게 해요.",
        f"걸이 꼬치를 만들어요. {HOLE_PEG} 구멍에 {SK_PEG} mm 꼬치를 뒤에서 꼭 끼우고, 앞 끝에 2 mm 고리를 밀어 넣어요(끈이 빠지지 않게 하는 마개예요).",
        f"아래 블록을 손에 들고 만들어요. {SK_LO} mm 꼬치에 2 mm 고리, 작은 도르래, 걸이판, 작은 도르래, 2 mm 고리를 차례로 끼워요. "
        "걸이판은 꼭 끼게, 도르래는 헐겁게 돌게 하고 고리와 도르래 사이는 0.5 mm 띄워요. 걸이판의 긴 쪽이 아래로 가게 해요.",
        f"두레박에 100원 동전 {N_COIN}개를 넣어요(손잡이 가로 막대 밑 틈으로 눕혀 밀어 넣어요). 끈 20 cm 로 걸이판 아래 막대를 한 바퀴 감아 매고, "
        "두레박 손잡이의 구멍에 꿰어 매요. 걸이판 막대와 두레박 손잡이 사이는 10 mm 쯤 띄워요.",
        f"끈 70 cm 의 한쪽 끝을 {HOLE_PEG} 걸이 꼬치에 두 번 감아 단단히 매요. 이 걸이 꼬치는 앞뒤 위치가 아래 뒤쪽 도르래와 같아요(뒤판 앞면에서 앞으로 {CAL:g} mm). "
        "끈을 이 순서로 감아요. "
        "① 아래 뒤쪽 도르래: 왼쪽에서 밑을 돌아 오른쪽으로 올라가요. "
        "② 위 뒤쪽 도르래: 오른쪽에서 위를 넘어 왼쪽으로 내려와요. "
        "③ 아래 앞쪽 도르래: 왼쪽에서 밑을 돌아 오른쪽으로 올라가요. "
        "④ 위 앞쪽 도르래: 오른쪽에서 위를 넘어 왼쪽으로 곧게 내려와요.",
        "아래 블록을 손으로 들어 올려 아래 도르래 축이 뒤판 6번 줄 구멍(높이 70 mm)과 같은 높이가 되게 하고, 끈을 팽팽히 당겨요. 내려온 끈 끝을 당김 손잡이 윗 막대에 감아 매요. "
        "손잡이 윗면이 뒤판 10번 줄 구멍보다 5 mm 쯤 위에 오게 끈 길이를 맞추고 남는 끈은 잘라요.",
        "손잡이를 천천히 아래로 당겨 봐요. 손이 약 80 mm 내려오는 동안 동전 두레박은 20 mm 올라와요. 놓으면 짐이 천천히 내려오니 손잡이를 잡고 놓아요.",
    ],
    ask=[
        "손잡이를 약 80 mm 당기면 동전 짐은 몇 mm 올라갈까요? 아래 블록을 받치는 끈 가닥을 세어 보고, 그 수와 당긴 거리 : 올라간 거리의 비를 비교해 봐요.",
        "같은 동전 짐을 끈 하나로 곧바로 들어 올릴 때와 비교하면 손에 느끼는 힘은 어떻게 달라요? 힘이 덜 드는 대신 무엇이 늘어났나요?",
    ],
    simplify=[
        "3D 모델은 위 도르래 4개·아래 도르래 4개로 끈이 8가닥(힘 8배)이에요. 출력판에서는 위 2개·아래 2개로 줄여 4가닥(힘 4배)으로 만들었어요. "
        "도르래를 8개 쓰면 꼬치가 길어져서 뒤판에서 60 mm 넘게 튀어나오기 때문이에요. 원리(가닥 수 = 힘의 이득, 당긴 거리 = 가닥 수 × 오른 거리)는 같아요.",
        "모델은 도르래가 모두 같은 크기예요. 출력판에서는 위 도르래는 지름 56 mm, 아래 도르래는 지름 28 mm 로 달리했어요. "
        "작은 아래 도르래가 끈 끝 쪽의 곧은 끈과 부딪히지 않게 하고, 두레박·손잡이가 서로 지나다닐 자리를 만들려는 거예요.",
        "위 블록의 틀(띠쇠·고리·들보)은 뒤판과 꼬치가 대신해요. 끈의 묶는 끝도 모델은 위 블록 눈에 매지만, 출력판은 뒤판 걸이 꼬치에 매요. "
        "아래 블록의 틀 대신 걸이판이 두 도르래 사이에서 축을 잡고, 짐을 매다는 막대가 돼요.",
        "모델은 쇠 공 추를 달았어요. 출력판은 100원 동전 6개를 담은 두레박을 달아요(동전 한 개 5.42 g). 끝에 사람 손 대신 당김 손잡이를 달았어요.",
        "위 블록 높이를 구멍 격자(10 mm 간격)에 맞춰 K13(높이 140 mm)에 뒀어요(모델은 127.5 mm). 도르래가 커져서 아래 블록이 오르내릴 자리와 두레박 자리를 만들려고 올린 거예요.",
        "도르래 축은 꼬치라서 마찰이 있어요. 힘이 정확히 4분의 1은 아니고, 조금 더 들어요(아래 「계산으로 확인한 것」에 마찰을 넣어 어림한 값이 있어요). 손잡이를 놓으면 마찰이 짐을 잡아 주기도 하고, 짐이 무거우면 천천히 내려오기도 해요.",
    ],
    note="도르래는 한쪽 면을 바닥에 놓고 서서 뽑아요(45° 홈이라 받침 필요 없음). 두레박은 입이 위로 가게, 걸이판·당김 손잡이는 납작하게 눕혀 뽑아요. "
         "채움은 20% 이상, 벽은 3겹 이상으로 해요. 도르래 홈이 거칠면 끈이 걸려요. 칼이나 사포로 홈의 실밥을 다듬어요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 ═════════════════
def sheave_f(big, x=0.0, y=0.0):
    g = sheave_front(RO_U, HUB_U, SPOKE_U) if big else sheave_front(RO_L, HUB_L, SPOKE_L)
    return affinity.translate(g, x, y)


def hanger_front(y_l):
    return affinity.translate(hanger_shape(), X_U, y_l)


def handle_front(y_att):
    return affinity.translate(handle_shape(), HD_X, y_att)


def bucket_front(y_l):
    return affinity.translate(bucket_shape(), X_U, y_l - BK_EYE)


def coins_front(y_l, n=N_COIN):
    y0 = y_l - BK_EYE + B_BOT + B_FLOOR
    return unary_union([box(X_U - COIN_D / 2, y0 + i * COIN_T + 0.05, X_U + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


def rope_xy(y_l):
    g, _, _ = rope_groups(y_l, None, rope_total())
    pts = []
    for grp in g:
        pts += [(p[0], p[1]) for p in grp]
    return pts


def lower_front(y_l):
    return [sheave_f(False, X_U, y_l), hanger_front(y_l)]


def draw_assembly():
    f = K.Fig(1240, 930)
    f.at(370, 835, 4.0)
    f.text(20, 26, "014 복활차 — 뒤판 앞에서 본 모습(아래 블록이 맨 아래일 때)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 회색 = 동전, 파란 이름 = 꼬치를 꽂는 구멍. 점선 = 손잡이를 끝까지 당겼을 때", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("F", "N"), rows=(1, 15))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    # 끝까지 당긴 모습(점선)
    yt = Y_L1
    ya_t = att_of(yt)
    for gg in [handle_front(ya_t), bucket_front(yt)] + lower_front(yt):
        f.path(gg, "none", "#c2410c", 0.9, 1.0, dash="3 2")
    f.polyline(rope_xy(Y_L0), "#8b5a2b", 2.0)
    for gg in lower_front(Y_L0) + [bucket_front(Y_L0)]:
        f.printed(gg)
    f.path(coins_front(Y_L0), "#cbd5e1", "#475569", 0.8)
    f.printed(sheave_f(True, X_U, Y_U))
    f.path(Point(X_U, Y_U).buffer(RO_U - G_DEPTH, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    ya0 = att_of(Y_L0)
    f.printed(handle_front(ya0))
    f.path(Point(X_U, Y_U).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.skewer_end(X_U, Y_U, HOLE_UP, dy=7.5)
    f.path(Point(PEG[0], PEG[1]).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.skewer_end(PEG[0], PEG[1], HOLE_PEG, dy=-8.0)
    f.path(Point(X_U, Y_L0).buffer(K.SKEWER_D / 2 + 0.8, 32), "#c8a165", "#6b4f2a", 1.0)
    # 화살표·치수
    f.line(-47, ya0 - 12, -47, ya_t - 12, "arr", False, True)
    f.text(-49, (ya0 + ya_t) / 2 - 12, "손 약 80 mm", "s", anchor="end")
    f.text(-49, (ya0 + ya_t) / 2 - 17, "아래로 당김", "s", anchor="end")
    f.line(30, Y_L0, 30, Y_L1, "arr", False, True)
    f.text(32, (Y_L0 + Y_L1) / 2 + 2, "짐 20 mm", "s", "start")
    f.text(32, (Y_L0 + Y_L1) / 2 - 3, "올라옴", "s", "start")
    # 이름표
    f.label(-RO_U * 0.75, Y_U + RO_U * 0.5, -62, 168, "위 도르래 둘(큰 것)", anchor="end")
    f.text(-62, 162.5, "제자리에서만 돌아요", "s", anchor="end")
    f.label(RO_L * 0.7, Y_L0 + RO_L * 0.7, 46, 110, "아래 도르래 둘(작은 것)", anchor="start")
    f.text(50, 104.5, "짐과 함께 올라와요", "s", "start")
    f.label(X_U + 10, Y_L0 - 12, 46, 52, f"걸이판 + 두레박", anchor="start")
    f.text(50, 46.5, f"(동전 {N_COIN}개)", "s", "start")
    f.label(HD_X - 6, ya0 - 14, -62, 75, "당김 손잡이", anchor="end")
    f.label(PEG[0] - 5, PEG[1] + 1, -62, 128, "끈 걸이 꼬치", anchor="end")
    # ── 오른쪽: 옆에서 본 축 ──
    s = 3.4
    bb, bfz = BF - K.BOARD_T, BF
    f.text(720, 46, "옆에서 본 위 블록 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(800, 215, s)
    f.path(box(bb, -40, bfz, 40), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(bb, -K.SKEWER_D / 2, BF + SK_UP - K.BOARD_T, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)

    def ring_(z0, t, y=0.0):
        f.printed(box(BF + z0, y - 5, BF + z0 + t, y + 5), 1.0, sw=0.9)

    def sheave_side(zc, ro, y=0.0):
        rb = ro - G_DEPTH
        side = box(BF + zc - W / 2, y - ro, BF + zc + W / 2, y + ro)
        for sg in (-1, 1):
            side = side.difference(Polygon([(BF + zc - G_FLAT / 2, y + sg * rb), (BF + zc - G_FLAT / 2 - G_RUN - 0.5, y + sg * (ro + 0.5)),
                                            (BF + zc + G_FLAT / 2 + G_RUN + 0.5, y + sg * (ro + 0.5)), (BF + zc + G_FLAT / 2, y + sg * rb)]))
        f.printed(side)

    ring_(0, 4)
    ring_(4, 4)
    ring_(8, 4)
    sheave_side(CA, RO_U)
    ring_(MID0, 4)
    sheave_side(CB, RO_U)
    ring_(FR0, 2)
    f.text(BF + 6, -RO_U - 5.5, "뒤 고리 4×3", "s")
    f.text(BF + CA, RO_U + 3.0, "도르래", "s")
    f.text(BF + MID0 + 2, RO_U + 9.0, "고리 4", "s")
    f.text(BF + CB, RO_U + 3.0, "도르래", "s")
    f.text(BF + FR0 + 1, RO_U + 9.0, "고리 2", "s", "start")
    f.text(BF + 22, -RO_U - 5.5, f"꼬치 {SK_UP} mm", "s", "start")
    f.at(800, 525, s)
    f.text(720, 385, "옆에서 본 아래 블록 축 (뒤판과 떨어져 매달려요)", "t", "start", px=True)
    f.path(box(BF + LO_Z0, -K.SKEWER_D / 2, BF + LO_Z0 + SK_LO, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    ring_(LO_RB, 2)
    sheave_side(CAL, RO_L)
    f.printed(box(BF + HG0, -HG_BOT, BF + HG0 + 4, 0), 1.0, sw=0.9)
    sheave_side(CBL, RO_L)
    ring_(LO_RF, 2)
    f.text(BF + CAL, RO_L + 3.0, "도르래", "s")
    f.text(BF + ZH - 4, -HG_BOT - 4.5, "걸이판", "s")
    f.text(BF + CBL, RO_L + 3.0, "도르래", "s")
    f.text(BF + LO_RF + 8, RO_L + 3.0, "고리 2", "s")
    f.text(BF + LO_RB - 2, RO_L + 3.0, "고리 2", "s", "end")
    f.text(BF + LO_Z0 + 24, -RO_L - 5.5, f"꼬치 {SK_LO} mm", "s", "start")
    # 범례
    x0, y = 720, 660
    for ln in ["꼬치 자르기", f"{SK_UP} mm × 1 ({HOLE_UP} 위 축),  {SK_LO} mm × 1 (아래 축),  {SK_PEG} mm × 1 ({HOLE_PEG} 걸이)",
               "", "고리", "4 mm × 4 (위 뒤 3·가운데 1),  2 mm × 4 (위 앞 1·아래 앞뒤 2·걸이 1)",
               "", "끈", "70 cm 1줄(도르래에 감는 끈) + 20 cm 1줄(두레박 매는 끈), 지름 1.5 mm 면실",
               "", "추", f"100원 동전 × {N_COIN} (두레박에)",
               "", "끈 가닥 4개가 아래 블록을 받쳐요(힘 4분의 1, 당기는 거리 4배)."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    return f.save("014-assembly.svg", "014 복활차 조립")


def draw_parts():
    f = K.Fig(1020, 1010)
    f.text(20, 26, "014 복활차 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 큰 도르래 앞모습·옆모습
    f.at(160, 215, 3.0)
    title(160, 100, "위 도르래(큰 것) 앞모습 ×2")
    f.printed(sheave_front(RO_U, HUB_U, SPOKE_U))
    f.path(Point(0, 0).buffer(RO_U - G_DEPTH, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-RO_U, -RO_U - 5.5, RO_U, -RO_U - 5.5, f"Ø{2 * RO_U:g}", off=(0, 12))
    f.label(HUB_U * 0.7, HUB_U * 0.7, 20, 30, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.at(460, 215, 3.0)
    title(450, 100, "큰 도르래 옆모습(한쪽 면이 아래)")

    def side(ro, zc_off=0.0):
        rb = ro - G_DEPTH
        s_ = box(-ro, 0, ro, W)
        zm = W / 2
        for sg in (-1, 1):
            s_ = s_.difference(Polygon([(sg * rb, zm - G_FLAT / 2), (sg * (ro + .5), zm - G_FLAT / 2 - G_RUN - .5),
                                        (sg * (ro + .5), zm + G_FLAT / 2 + G_RUN + .5), (sg * rb, zm + G_FLAT / 2)]))
        return s_

    f.printed(side(RO_U))
    f.dimension(RO_U + 3, 0, RO_U + 3, W, f"{W:g}", off=(14, 4))
    f.text(0, -13.5, f"홈 깊이 {G_DEPTH:g}, 홈 바닥 폭 {G_FLAT:g}, 홈 벽 45°, 양쪽 날 {FLANGE:g} mm", "s")
    f.text(0, -23, f"바퀴살 {SPOKE_U[0]}개 × 폭 {SPOKE_U[1]:g}, 허브 Ø{2 * HUB_U:g}", "s")
    # 작은 도르래
    f.at(760, 215, 4.2)
    title(790, 100, "아래 도르래(작은 것) 앞모습 ×2")
    f.printed(sheave_front(RO_L, HUB_L, SPOKE_L))
    f.path(Point(0, 0).buffer(RO_L - G_DEPTH, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-RO_L, -RO_L - 3.5, RO_L, -RO_L - 3.5, f"Ø{2 * RO_L:g}", off=(0, 12))
    f.text(0, -RO_L - 11, f"바퀴살 {SPOKE_L[0]}개 × 폭 {SPOKE_L[1]:g}, 두께 {W:g}, 모양은 큰 도르래와 같음", "s")
    # 걸이판
    f.at(150, 560, 5.0)
    title(150, 470, "걸이판 ×1 (두께 4)")
    f.printed(hanger_shape())
    f.dimension(-HG_W / 2, -HG_BOT - 3, HG_W / 2, -HG_BOT - 3, f"{HG_W:g}", off=(0, 12))
    f.dimension(-HG_W / 2 - 3, 0, -HG_W / 2 - 3, -HG_BOT, f"{HG_BOT:g}", off=(-16, 4))
    f.label(2, -9, 11, -5, "끈·매듭이 들어가는 창", anchor="start")
    f.label(0, -(HG_BOT - HG_BAR / 2), 12, -22, f"아래 막대 {HG_BAR:g} (두레박 끈을 감아요)", anchor="start")
    f.label(K.FIT_D / 2, 0, 11, 8, f"꼬치 구멍 Ø{K.FIT_D:g}(꼭 낌)", anchor="start")
    # 당김 손잡이
    f.at(520, 540, 5.0)
    title(520, 470, "당김 손잡이 ×1 (두께 8)")
    f.printed(handle_shape())
    f.dimension(-HD_W / 2, HD_BOT - 3, HD_W / 2, HD_BOT - 3, f"{HD_W:g}", off=(0, 12))
    f.dimension(-HD_W / 2 - 3, HD_TOP, -HD_W / 2 - 3, HD_BOT, f"{HD_TOP - HD_BOT:g}", off=(-16, 4))
    f.label(0, 0, 12, 7, "윗 막대에 끈을 감아 매요", anchor="start")
    f.label(0, -6, 12, -14, "창(끈이 지나가요)", anchor="start")
    # 두레박
    f.at(830, 640, 4.4)
    title(830, 470, "두레박 ×1 (458 과 같은 것)")
    f.printed(bucket_shape())
    f.path(Point(0, 0).buffer(EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.path(unary_union([box(-COIN_D / 2, B_BOT + B_FLOOR + i * COIN_T + 0.05, COIN_D / 2, B_BOT + B_FLOOR + (i + 1) * COIN_T - 0.05) for i in range(N_COIN)]), "#cbd5e1", "#475569", 0.8)
    f.dimension(-B_RO_TOP, B_BOT - 3, B_RO_TOP, B_BOT - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.dimension(-B_RO_TOP - 5, B_BOT, -B_RO_TOP - 5, HUB_R, f"{HUB_R - B_BOT:.1f}", off=(-14, 0))
    f.label(0, 0, 11, 12, "줄 구멍 Ø3", anchor="start")
    f.label(B_RO_TOP + 3, (B_RIM - HUB_R) / 2, 22, -4, "동전 넣는 틈", anchor="start")
    f.text(0, B_BOT - 11, f"안지름 25 · 동전 {N_COIN}개가 눕혀 들어가요", "s")
    # 표
    y = 790
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)",
              f"{SK_UP} mm × 1개  위 블록 축({HOLE_UP})", f"{SK_LO} mm × 1개  아래 블록 축(공중에 매달림)", f"{SK_PEG} mm × 1개  끈 걸이({HOLE_PEG})",
              "자른 끝은 사포로 다듬어요", "", "멈춤 고리(공용)", "4 mm × 4개, 2 mm × 4개"]),
        (480, ["사서 쓰는 것", "끈: 지름 1.5 mm 안팎 면실 끈 70 cm 1줄 + 20 cm 1줄", f"추: 100원 동전 {N_COIN}개",
               "", "뽑을 부품", "위 도르래 2, 아래 도르래 2, 걸이판 1, 두레박 1, 당김 손잡이 1"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("014-parts.svg", "014 복활차 부품")


def draw_steps():
    base = box(-77, 5.5, 77, BASE_TOP)
    ring_u = Point(X_U, Y_U).buffer(K.RING_OD / 2, 48)
    big = sheave_f(True, X_U, Y_U)
    peg_g = Point(*PEG).buffer(K.RING_OD / 2, 48)
    lo = lower_front(Y_L0)
    bk = bucket_front(Y_L0)
    co = coins_front(Y_L0)
    ya0 = att_of(Y_L0)
    hd = handle_front(ya0)
    rope = LineString(rope_xy(Y_L0)).buffer(0.8)
    up_stack = [("뒤판", K.BOARD_T, "board"), ("고리4 ×3", BACK, "ring")]
    steps = [
        dict(cap=f"{HOLE_UP} 구멍에 {SK_UP} mm 꼬치를 뒤에서 꼭 끼우고, 4 mm 고리 3개를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_u], old=[base], sk=[HOLE_UP], stack=up_stack),
        dict(cap="큰 도르래, 4 mm 고리, 큰 도르래, 2 mm 고리 순서로 끼워요. 사이는 0.5 mm 씩 띄워요.",
             new=[big], old=[base], sk_old=[HOLE_UP],
             stack=up_stack + [("", GAP, "gap"), ("도르래", W, "new"), ("", GAP, "gap"), ("고리4", 4, "ring"), ("", GAP, "gap"),
                               ("도르래", W, "new"), ("", GAP, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"{HOLE_PEG} 구멍에 {SK_PEG} mm 꼬치를 꼭 끼우고, 앞 끝에 2 mm 고리를 끼워요(끈 마개).",
             new=[peg_g], old=[base, big], sk=[HOLE_PEG], sk_old=[HOLE_UP]),
        dict(cap=f"{SK_LO} mm 꼬치에 2 mm 고리, 작은 도르래, 걸이판, 작은 도르래, 2 mm 고리를 끼워 아래 블록을 만들어요. 뒤판 6번 줄 구멍 높이에 매달려요.",
             new=lo, old=[base, big, peg_g], sk_old=[HOLE_UP, HOLE_PEG],
             stack=[("고리2", 2, "ring"), ("", GAP, "gap"), ("도르래", W, "new"), ("", GAP, "gap"), ("걸이판", 4, "new"), ("", GAP, "gap"),
                    ("도르래", W, "new"), ("", GAP, "gap"), ("고리2", 2, "ring")], stack_title="아래 블록 꼬치 옆모습"),
        dict(cap=f"두레박에 100원 동전 {N_COIN}개를 넣고, 끈 20 cm 로 걸이판 아래 막대에 매요.",
             new=[bk, co], old=[base, big, peg_g] + lo, sk_old=[HOLE_UP, HOLE_PEG]),
        dict(cap=f"끈 70 cm 를 {HOLE_PEG} 꼬치에 매고, 아래 뒤 → 위 뒤 → 아래 앞 → 위 앞 도르래 순으로 감아 내려와 손잡이에 매요.",
             new=[rope, hd], old=[base, big, peg_g, bk, co] + lo, sk_old=[HOLE_UP, HOLE_PEG]),
        dict(cap="손잡이를 아래로 당겨요. 손이 약 80 mm 내려오면 짐은 20 mm 올라와요.",
             old=[base, big, peg_g, rope, hd, bk, co] + lo, sk_old=[HOLE_UP, HOLE_PEG],
             arrows=[(-58, ya0 - 10, -58, ya0 - 50), (32, Y_L0 - 20, 32, Y_L0 - 2)]),
    ]
    return K.step_sheet("014-steps.svg", "014 복활차 — 만드는 순서", steps,
                        cols=("F", "N"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _g(m):
    return vol(m) / 1000 * PLA * FILL


def check():
    rows = []
    rt = rope_total()
    # 1. 줄 가닥 수 = 배율, 당긴 거리 ÷ 오른 거리
    g0, l0, a0 = rope_groups(Y_L0, Y_ATT0)
    g1, l1, a1 = rope_groups(Y_L1, None, rt)
    strands = sum(1 for k in (0, 2, 4, 6) if k < len(g0))          # 아래 도르래에 닿는 곧은 끈: 걸이→, 오른쪽, 왼쪽(비스듬히), 오른쪽
    hand = a0 - a1
    ratio = hand / LIFT
    rows.append(K.row("끈 가닥 4개 = 힘 4배, 당긴 거리 4배", strands == 4 and abs(ratio - 4.0) < 0.3,
                      f"아래 블록을 받치는 곧은 끈 {strands}가닥. 짐이 {LIFT:.0f} mm 오르는 동안(아래 블록 축 높이 {Y_L0:.0f}→{Y_L1:.0f} mm) 손잡이 윗면은 "
                      f"{a0:.1f}→{a1:.1f} mm 로 {hand:.1f} mm 내려와요(당긴 거리 : 오른 거리 = {ratio:.2f} : 1, 끈 가닥 수 4에 가까워요)"))
    # 2. 줄 길이
    cut = rt + 120.0
    rows.append(K.row("끈 길이", cut <= 700, f"도르래를 감는 길이 {rt:.0f} mm + 걸이·손잡이 매듭 여유 120 mm = {cut:.0f} mm → 70 cm 를 사요"))
    # 3. 힘: 질량과 마찰
    m_sh_l = _g(sheave_small())
    m_hg = _g(hanger_print())
    m_bk = _g(bucket_print())
    ring2 = math.pi * ((K.RING_OD / 2) ** 2 - (K.RING_D / 2) ** 2) * 2.0 / 1000 * PLA
    skw = math.pi * (K.SKEWER_D / 2) ** 2 * SK_LO / 1000 * 0.6
    m_load = 2 * m_sh_l + m_hg + m_bk + 2 * ring2 + skw + N_COIN * COIN_G + 1.0
    f_ideal = m_load / 4
    f_real = m_load / sum(ETA ** k for k in (1, 2, 3, 4))
    m_hd = _g(handle_print())
    rows.append(K.row("힘의 이득 4배(마찰 넣어 어림)", f_real < m_load / 2.5 and f_ideal < f_real,
                      f"아래 블록 + 두레박 + 동전 {N_COIN}개 = {m_load:.0f} g. 마찰 없으면 손 힘 {f_ideal:.0f} g(= {m_load:.0f} ÷ 4), "
                      f"도르래마다 효율 {ETA:.0%} 로 어림하면 {f_real:.0f} g(손잡이 {m_hd:.0f} g 포함해도 {f_real + m_hd:.0f} g). 끈 하나로 곧바로 드는 힘 {m_load:.0f} g 의 {f_real / m_load:.0%}"))
    # 4. 홈이 끈을 잡음
    ok_g = G_DEPTH >= 2.0 and all(rope_center(ro, d) + d / 2 <= ro - 0.15 for ro in (RO_U, RO_L) for d in (1.0, 1.5, 2.0)) and FLANGE >= 2.0 - 1e-9
    rows.append(K.row("홈이 끈을 잡음(깊이 2 mm 이상)", ok_g,
                      f"홈 깊이 {G_DEPTH} mm, 바닥 폭 {G_FLAT} mm, 45° 벽, 날 두께 {FLANGE:g} mm. 끈 1~2 mm 모두 윗면이 바퀴 바깥 둘레 안쪽(1.5 mm 끈 가운데 반지름: 위 도르래 {RCU:.2f} mm·아래 도르래 {RCL:.2f} mm)"))
    # 5. 겹침·끈 닿음: 아래 블록 세 자세
    stat = dict(board=mf.Manifold.cube((230, 170, 6)).translate((-115, 3, BF - K.BOARD_T)),
                base=mf.Manifold.cube((240, BASE_TOP, 96)).translate((-120, 0, -48)))
    sk_up = skewer_up()
    up_rings = [ring_solid(X_U, Y_U, 0.0, 4.0), ring_solid(X_U, Y_U, 4.0, 4.0), ring_solid(X_U, Y_U, 8.0, 4.0), ring_solid(X_U, Y_U, MID0, 4.0), ring_solid(X_U, Y_U, FR0, 2.0)]
    peg = skewer_peg()
    peg_ring = ring_solid(PEG[0], PEG[1], PEG_RING0, 2.0)
    u1, u2 = sheave_asm(True, Y_U, CA), sheave_asm(True, Y_U, CB)
    worst, worst_w = 0.0, ""
    rw, rw_w = 0.0, ""
    rope_gap, rope_gap_w = 99.0, ""
    min_base, min_base_w = 99.0, ""
    for y_l in (Y_L0, (Y_L0 + Y_L1) / 2, Y_L1):
        ya = att_of(y_l)
        bodies = {
            "위 블록": [sk_up, u1, u2] + up_rings,
            "아래 블록": [sheave_asm(False, y_l, CAL), sheave_asm(False, y_l, CBL), hanger_asm(y_l), skewer_lo(y_l),
                      ring_solid(X_U, y_l, LO_RB, 2.0), ring_solid(X_U, y_l, LO_RF, 2.0)],
            "두레박": [bucket_asm(y_l)],
            "손잡이": [handle_asm(ya)],
            "걸이": [peg, peg_ring],
        }
        names = list(bodies)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                for ma in bodies[a]:
                    for mb in bodies[b]:
                        v = inter(ma, mb)
                        if v > worst:
                            worst, worst_w = v, f"{a}↔{b} (아래 블록 높이 {y_l:.0f} mm)"
            for ma in bodies[a]:
                if ma is sk_up or ma is peg:
                    continue                                   # 꼬치는 뒤판 구멍에 꽂히는 것
                for nm, mb in stat.items():
                    v = inter(ma, mb)
                    if v > worst:
                        worst, worst_w = v, f"{a}↔{nm} (아래 블록 높이 {y_l:.0f} mm)"
        # 블록 안의 부품끼리(고리·도르래 사이 0.5 mm 틈)
        for grp in ("위 블록", "아래 블록"):
            ms = bodies[grp]
            for i, ma in enumerate(ms):
                for mb in ms[i + 1:]:
                    v = inter(ma, mb)
                    if v > worst:
                        worst, worst_w = v, f"{grp} 안 (아래 블록 높이 {y_l:.0f} mm)"
        # 끈: 자기 도르래를 뺀 모든 부품과 닿지 않는가
        groups, _, _ = rope_groups(y_l, None, rt)
        allp = [(nm, m) for nm, lst in bodies.items() for m in lst] + list(stat.items())
        tubes = []
        for gi, pts in enumerate(groups):
            tb = tube(pts)
            tubes.append(tb)
            for nm, m in allp:
                if m is peg and gi == 0:
                    continue                                   # 걸이 꼬치에 끈 끝을 맨다(첫 토막의 시작)
                if gi == 8 and nm == "손잡이":
                    continue                                   # 손잡이 윗 막대에 끈을 맨다
                v = inter(tb, m)
                if v > rw:
                    rw, rw_w = v, f"끈 {GROUP_NAMES[gi]}↔{nm} (아래 블록 높이 {y_l:.0f} mm)"
        # 끈 토막끼리 최소 거리(이웃 토막은 빼고)
        for i in range(len(groups)):
            for j in range(i + 2, len(groups)):
                if (i, j) == (0, 8) or False:
                    pass
                d = min(math.dist(p, q) for p in groups[i][::2] for q in groups[j][::2])
                if d < rope_gap:
                    rope_gap, rope_gap_w = d, f"{GROUP_NAMES[i]}↔{GROUP_NAMES[j]} (아래 블록 높이 {y_l:.0f} mm)"
        # 바닥판과의 틈(두레박 바닥, 손잡이 아래)
        bk_bottom = y_l - BK_EYE + B_BOT - BASE_TOP
        hd_bottom = ya + HD_BOT - BASE_TOP
        for v, w in ((bk_bottom, "두레박 바닥"), (hd_bottom, "손잡이 아래")):
            if v < min_base:
                min_base, min_base_w = v, f"{w} (아래 블록 높이 {y_l:.0f} mm)"
    rows.append(K.row("부품 겹침 0(아래 블록 3곳 높이에서)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {worst_w}".rstrip()))
    rows.append(K.row("끈이 부품에 닿지 않음(아래 블록 3곳 높이에서)", rw < 1.0, f"끈 지름 {ROPE_D} mm 관과 모든 부품(자기 도르래 포함)의 가장 큰 겹침 {rw:.3f} mm³ {rw_w}".rstrip()))
    rows.append(K.row("끈 토막끼리 안 닿음", rope_gap > ROPE_D + 1.0, f"가장 가까운 두 끈 토막 사이 {rope_gap:.1f} mm({rope_gap_w})는 끈 지름 {ROPE_D} mm + 1 mm 보다 커요"))
    rows.append(K.row("바닥판과 틈", min_base >= 2.0, f"가장 낮을 때 {min_base:.1f} mm ({min_base_w})로 2 mm 이상"))
    # 6. 틈
    top_gap = (Y_U - RO_U) - (Y_L1 + RO_L)
    hd_to_bk = (-HD_X - HD_W / 2) - B_RO_TOP                      # 손잡이 안쪽 가장자리 ~ 두레박 가장자리
    bk_back = (ZH - B_RO_TOP) - 0.0
    rows.append(K.row("블록·두레박·손잡이 사이 틈", top_gap >= 6.0 and hd_to_bk >= 3.0 and bk_back >= 4.0,
                      f"맨 위에서 위·아래 도르래 사이 {top_gap:.1f} mm, 손잡이~두레박 옆 {hd_to_bk:.1f} mm(앞뒤로도 다른 높이 면), 두레박~뒤판 {bk_back:.1f} mm"))
    # 7. 끈 묶는 자리
    rows.append(K.row("끈 매는 자리", PEG_RING0 >= CAL + 1.5 and CAL < SK_PEG - K.BOARD_T and ya0_ok(a0),
                      f"걸이 꼬치({HOLE_PEG}, 뒤판 앞으로 {SK_PEG - K.BOARD_T} mm)에서 끈은 뒤판 앞면에서 앞으로 {CAL:g} mm 되는 곳에 감기고, 마개 고리는 그 앞 {PEG_RING0:g}~{PEG_RING0 + 2:g} mm 에 있어요. "
                      f"손잡이 윗 막대(맨 아래일 때 높이 {a0:.0f} mm)에 감아 매요. 창 폭 6 mm, 막대 {HG_BAR:g} mm"))
    # 8. 살 두께
    walls = dict(
        큰도르래_바퀴살=SPOKE_U[1], 큰도르래_바퀴테=(RO_U - G_DEPTH) - (RO_U - G_DEPTH - 2.0), 큰도르래_허브=HUB_U - K.TURN_D / 2, 큰도르래_날=FLANGE,
        작은도르래_바퀴살=SPOKE_L[1], 작은도르래_바퀴테=2.0, 작은도르래_허브=HUB_L - K.TURN_D / 2, 작은도르래_날=FLANGE,
        두레박_벽=B_WALL, 두레박_바닥=B_FLOOR, 두레박_구멍둘레=HUB_R - EYE_R * math.sqrt(2))
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    pl_u = K.min_wall(sheave_front(RO_U, HUB_U, SPOKE_U))
    pl_l = K.min_wall(sheave_front(RO_L, HUB_L, SPOKE_L))
    hg = hanger_shape()
    hg_w = min(hg.exterior.distance(Polygon(r).exterior) for r in hg.interiors)
    hd = handle_shape()
    hd_w = min(hd.exterior.distance(Polygon(r).exterior) for r in hd.interiors)
    ok_w = wmin >= K.MIN_WALL and all(v is None or v >= 2.0 for v in (pl_u, pl_l)) and hg_w >= 2.0 and hd_w >= 2.0
    rows.append(K.row("살 두께 2 mm 이상", ok_w,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace(chr(95), chr(32))}). 큰 도르래 바퀴살 사이 {pl_u:.1f} mm, 작은 도르래 {pl_l:.1f} mm, 걸이판 창·구멍 둘레 {hg_w:.1f} mm, 손잡이 창 둘레 {hd_w:.1f} mm"))
    span = 2 * (B_RO_TOP - B_WALL)
    rows.append(K.row("받침 없이 뽑음", span <= 30.0 and G_RUN >= G_DEPTH - 1e-9,
                      f"도르래 홈 45°(홈 벽 폭 {G_RUN} mm 는 깊이 {G_DEPTH} mm 이상), 두레박 손잡이는 다리 사이 {span:.0f} mm(30 mm 이하), 걸이판·손잡이는 납작"))
    # 9. 축 자리, 꼬치
    ux, uy = K.hole(HOLE_UP)
    on = K.name_of(ux, uy) == HOLE_UP and K.name_of(*PEG) == HOLE_PEG
    tip = SK_UP - K.BOARD_T
    rows.append(K.row("축 자리가 뒤판 구멍 위", on, f"위 축은 구멍 {HOLE_UP}, 걸이 꼬치는 구멍 {HOLE_PEG} 에 꽂아요. 아래 축은 공중에 매달린 꼬치예요"))
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", tip <= 60.0 and tip - (FR1) >= 1.0 and SK_PEG - K.BOARD_T - (PEG_RING0 + 2) >= 1.0
                      and SK_UP % 5 == 0 and SK_LO % 5 == 0 and SK_PEG % 5 == 0 and LO_Z0 + SK_LO - (LO_RF + 2.0) >= 1.0 and LO_RB - LO_Z0 >= 1.0,
                      f"위 축 {SK_UP} mm: 뒤판 앞으로 {tip} mm(앞 고리 끝 {FR1:g} mm + 여유 {tip - FR1:g} mm), 아래 축 {SK_LO} mm: 고리 밖 양쪽 1.5 mm, 걸이 {SK_PEG} mm: 앞으로 {SK_PEG - K.BOARD_T} mm"))
    # 10. 쌓기(z)
    stack = [("뒤 고리 셋", 0.0, BACK), ("뒤쪽 도르래", U_A0, U_A0 + W), ("가운데 고리", MID0, MID1), ("앞쪽 도르래", U_B0, U_B0 + W), ("앞 고리", FR0, FR1)]
    gaps = [b_[1] - a_[2] for a_, b_ in zip(stack, stack[1:])]
    lstack = [("뒤 고리", LO_RB, LO_RB + 2.0), ("뒤쪽 도르래", LO_A0, LO_A0 + W), ("걸이판", HG0, HG0 + 4.0), ("앞쪽 도르래", LO_B0, LO_B0 + W), ("앞 고리", LO_RF, LO_RF + 2.0)]
    lgaps = [b_[1] - a_[2] for a_, b_ in zip(lstack, lstack[1:])]
    rows.append(K.row("고리·도르래 쌓기(z)", all(abs(g_ - GAP) < 1e-9 for g_ in gaps + lgaps) and abs(CB - CA - (W + 5.0)) < 1e-9 and BACK == 12.0,
                      "위 축(뒤판 앞면에서 앞으로 잰 거리): " + ", ".join(f"{n} {a_:g}~{b_:g} mm" for n, a_, b_ in stack)
                      + " / 아래 축: " + ", ".join(f"{n} {a_:g}~{b_:g} mm" for n, a_, b_ in lstack)
                      + f" (사이 {GAP} mm 띄움). 끈이 지나는 면: 위 도르래 {CA:g} mm·{CB:g} mm, 아래 도르래 {CAL:g} mm·{CBL:g} mm, 걸이판·두레박 가운데 {ZH:g} mm"))
    # 끈이 위·아래 도르래 사이에서 앞뒤로 비껴가는 정도(날에 쓸리지 않는 한계는 겹침 검사로 본다)
    worst_fleet = 0.0
    for y_l in (Y_L0, Y_L1):
        gg, _, _ = rope_groups(y_l, None, rt)
        for k in (2, 4, 6):
            pa, pb = gg[k][0], gg[k][-1]
            worst_fleet = max(worst_fleet, math.degrees(math.atan2(abs(pb[2] - pa[2]), math.hypot(pb[0] - pa[0], pb[1] - pa[1]))))
    rows.append(K.row("끈이 비껴가는 각", worst_fleet <= 14.0,
                      f"위·아래 도르래 사이에서 끈이 앞뒤로 비껴가는 거리: 가장 큰 토막 {CB - CA - DL:g} mm, 끈 길이 50~80 mm → 가장 큰 각 {worst_fleet:.1f}°(아래 블록을 위 블록보다 {DL:g} mm 뒤에 둬서 줄였어요)"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍 Ø{K.TURN_D}(도르래), 꼭 끼는 구멍 Ø{K.FIT_D}(걸이판·고리·뒤판), 꼬치 Ø{K.SKEWER_D}"))
    # 11. 동전 자리
    in_bot = 2 * (B_RO_BOT - B_WALL)
    depth = (B_RIM - B_BOT) - B_FLOOR
    gap_in = (-HUB_R) - B_RIM
    rows.append(K.row("동전 넣는 자리", in_bot >= COIN_D + 0.8 and gap_in >= 5.0 and depth / COIN_T >= N_COIN,
                      f"통 바닥 안지름 {in_bot:.0f} mm 는 100원 동전 Ø{COIN_D:g} mm 보다 0.8 mm 이상 커요, 가로 막대 밑 틈 {gap_in:.1f} mm, 동전 {int(depth / COIN_T)}개까지 들어가요(쓰는 것 {N_COIN}개)"))
    return rows


def ya0_ok(a0):
    return 30.0 <= a0 <= 125.0


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리). 이 파일의 입체는 모델 좌표(뒤판 앞면 −15)라서 +15 옮긴다."""
    AZ = -BF

    def mv(m):
        return m.translate((0.0, 0.0, AZ))

    def sk(m):
        return mv(m)

    ux, uy = X_U, Y_U
    ya0 = att_of(Y_L0)
    groups, _, _ = rope_groups(Y_L0, None, rope_total())
    rope_pts = [p for grp in groups for p in grp]
    rope_pieces = [tube(p, r=0.9, seg=12) for p in groups]
    rope = mf.Manifold.batch_boolean(rope_pieces, mf.OpType.Add)
    # 두레박 끈: 걸이판 아래 막대 ~ 두레박 줄 구멍(두 가닥)
    yb = Y_L0 - HG_BOT + 2.0
    ye = Y_L0 - BK_EYE
    zc = BF + ZH
    bk_rope = mf.Manifold.batch_boolean([
        mf.Manifold.batch_hull([mf.Manifold.sphere(0.9, 12).translate((ux + dx, yb, zc)), mf.Manifold.sphere(0.9, 12).translate((ux + dx, ye, zc))])
        for dx in (-2.5, 2.5)], mf.OpType.Add)
    coin_lb = "100원 동전(추)"

    def coin(i):
        y0 = Y_L0 - BK_EYE + B_BOT + B_FLOOR + i * COIN_T
        c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        return mv(c.translate((ux, y0 + COIN_T - 0.05, zc)))

    coins = [dict(kind="buy", label=coin_lb, solid=coin(i)) for i in range(N_COIN)]
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 도르래와 두레박이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"위 블록 축부터 만들어요. {HOLE_UP} 구멍에 {SK_UP} mm 꼬치를 뒤에서 꼭 끼워요. "
                      "두꺼운 고리(4 mm) 3개를 뒤판 앞면까지 붙여 차곡차곡 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_UP, at=HOLE_UP, solid=mv(skewer_up())),
                      dict(kind="ring", t=4, solid=mv(ring_solid(ux, uy, 0.0, 4.0))),
                      dict(kind="ring", t=4, solid=mv(ring_solid(ux, uy, 4.0, 4.0))),
                      dict(kind="ring", t=4, solid=mv(ring_solid(ux, uy, 8.0, 4.0)))]),
            dict(text="큰 도르래를 끼우고, 두꺼운 고리(4 mm) 1개, 큰 도르래를 끼운 뒤, 꼬치 끝에 얇은 고리(2 mm) 1개를 밀어 넣어요. "
                      "고리와 도르래 사이를 0.5 mm 씩 띄워 도르래가 잘 돌게 해요.",
                 add=[dict(kind="print", file="014-sheave-big.stl", solid=mv(sheave_asm(True, Y_U, CA))),
                      dict(kind="ring", t=4, solid=mv(ring_solid(ux, uy, MID0, 4.0))),
                      dict(kind="print", file="014-sheave-big.stl", solid=mv(sheave_asm(True, Y_U, CB))),
                      dict(kind="ring", t=2, solid=mv(ring_solid(ux, uy, FR0, 2.0)))]),
            dict(text=f"끈을 묶을 걸이를 만들어요. {HOLE_PEG} 구멍에 {SK_PEG} mm 꼬치를 뒤에서 꼭 끼우고, "
                      "앞 끝에 얇은 고리(2 mm) 1개를 끼워 끈이 빠지지 않게 해요.",
                 add=[dict(kind="skewer", len=SK_PEG, at=HOLE_PEG, solid=mv(skewer_peg())),
                      dict(kind="ring", t=2, solid=mv(peg_ring_()))]),
            dict(text=f"아래 블록은 손에 들고 만들어요. {SK_LO} mm 꼬치에 얇은 고리(2 mm), 작은 도르래, 걸이판, 작은 도르래, 얇은 고리(2 mm)를 차례로 끼워요. "
                      "그림처럼 뒤판 구멍에 꽂지 않고 끈에 매달려 있게 돼요.",
                 add=[dict(kind="skewer", len=SK_LO, at="", solid=mv(skewer_lo(Y_L0))),
                      dict(kind="ring", t=2, solid=mv(ring_solid(ux, Y_L0, LO_RB, 2.0))),
                      dict(kind="print", file="014-sheave-small.stl", solid=mv(sheave_asm(False, Y_L0, CAL))),
                      dict(kind="print", file="014-hanger.stl", solid=mv(hanger_asm(Y_L0))),
                      dict(kind="print", file="014-sheave-small.stl", solid=mv(sheave_asm(False, Y_L0, CBL))),
                      dict(kind="ring", t=2, solid=mv(ring_solid(ux, Y_L0, LO_RF, 2.0)))]),
            dict(text=f"두레박에 100원 동전 {N_COIN}개를 넣어요. 손잡이 가로 막대 밑 틈으로 눕혀 밀어 넣으면 바닥에 깔려요. "
                      "짧은 끈(20 cm)으로 걸이판 아래 막대에 두레박을 매달아요.",
                 add=[dict(kind="print", file="014-bucket.stl", solid=mv(bucket_asm(Y_L0)))] + coins
                     + [dict(kind="buy", label="끈 20 cm(두레박 매는 끈)", solid=mv(bk_rope))]),
            dict(text=f"긴 끈(70 cm)의 한쪽 끝을 {HOLE_PEG} 걸이 꼬치에 감아 매요. 아래 뒤쪽 도르래 밑 → 위 뒤쪽 도르래 위 → 아래 앞쪽 도르래 밑 → 위 앞쪽 도르래 위 순서로 감고, "
                      "내려온 끈 끝을 당김 손잡이 윗 막대에 매요. 손잡이 윗면은 뒤판 10번 줄 구멍보다 5 mm 쯤 위예요.",
                 add=[dict(kind="buy", label="끈(지름 1.5 mm 면실) 70 cm", solid=mv(rope)),
                      dict(kind="print", file="014-handle.stl", solid=mv(handle_asm(ya0)))]),
            dict(text="손잡이를 천천히 아래로 당겨 봐요. 손이 약 80 mm 내려오는 동안 동전 짐은 20 mm 올라와요. "
                      "힘은 덜 드는 대신 더 멀리 당겨야 해요.", add=[]),
        ])


def peg_ring_():
    return ring_solid(PEG[0], PEG[1], PEG_RING0, 2.0)
