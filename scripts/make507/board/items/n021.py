# 021 도르래 배열 (21) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m021.ts, 설계표 docs/mm507-sheets/021.md 를 참고.
# 고정 도르래 하나(뒤판 K14)와 움직도르래 하나가 있고, 끈이 둘이다.
#   끈 1: 두레박 오른쪽 구멍 → 고정 도르래 위를 넘어 → 움직도르래 틀 윗 구멍(움직도르래를 매다는 끈)
#   끈 2: 두레박 왼쪽 구멍 → 움직도르래 위를 넘어 → 아래로 늘어진 자유 끝(당김 손잡이)
# 끈 2 의 힘을 T 라 하면 움직도르래는 끈 2 의 두 가닥(2T)이 아래로 끌고, 끈 1 이 위로 받치므로 끈 1 의 힘은 2T.
# 두레박은 끈 1(2T)과 끈 2(T)가 함께 받쳐서 짐 = 3T. 손은 짐의 3분의 1 쯤의 힘으로 당기고, 대신 3배 길게 당겨요.
# (책의 2ⁿ 규칙이 아니라 이 연결을 그대로 계산한 값이다. 3D 모델도 3배.)
#
# 좌표(mm): x 오른쪽 +, y 위 +, z = 뒤판 앞면에서 앞으로 잰 거리(뒤판 앞면 0, 뒤판은 −6~0). 이 파일의 입체는 모두 이 조립 좌표.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 21
NAME = "도르래 배열 (21)"
MODEL = "m021"

DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
HOLE_F = "K14"                           # 고정 도르래 축 = (0, 150)   모델 (0, 130)
X_F, Y_F = K.hole(HOLE_F)
ROPE_D = 1.5                             # 끈 지름(면실 1.5 mm 안팎)

# 도르래(축 방향 z 로 서서 뽑음). 45° V 홈이라 받침 없이 뽑힌다. 끈 가운데 반지름은 3D 모델 그대로(고정 13, 움직 11).
W = 11.0                                 # 도르래 두께
G_DEPTH = 2.2                            # 홈 깊이
G_FLAT = 2.6                             # 홈 바닥 폭
G_RUN = 2.2                              # 홈 한쪽 벽 폭(= 깊이 → 45°)
FLANGE = (W - G_FLAT - 2 * G_RUN) / 2    # 홈 양쪽 날 두께 2.0
RC_F, RC_M = 13.0, 11.0                  # 끈 가운데 반지름(고정 · 움직)
RO_F = RC_F - ROPE_D / 2 + G_DEPTH       # 바깥 반지름 14.45 (Ø28.9)
RO_M = RC_M - ROPE_D / 2 + G_DEPTH       # 12.45 (Ø24.9)
HUB_F, HUB_M = 5.5, 5.0                  # 허브 반지름
SPOKE_F, SPOKE_M = (4, 3.5), (3, 3.0)    # (바퀴살 수, 폭)


def rope_center(ro, d=ROPE_D):
    """홈 바닥에 앉은 끈 가운데 반지름"""
    rb = ro - G_DEPTH
    r = d / 2
    return max(rb + r, rb - G_FLAT / 2 + r * math.sqrt(2))


# z 쌓기(뒤판 앞면에서 앞으로)
Z_G = 20.0                               # 끈이 지나는 면(도르래 가운데)
GAP = 0.5                                # 고리·도르래 사이 띄움
Z_A0 = Z_G - W / 2                       # 도르래 뒷면 14.5
Z_A1 = Z_G + W / 2                       # 도르래 앞면 25.5
F_REAR = [(0.0, 4.0), (4.0, 4.0), (8.0, 4.0), (12.0, 2.0)]   # 고정 도르래 뒤 고리(두꺼운 3 + 얇은 1): 0 ~ 14, 0.5 띄우고 도르래
F_FRONT = Z_A1 + GAP                     # 앞 2 mm 고리 26 ~ 28
SK_F = 35                                # 고정 도르래 꼬치(뒤판 뒷면 −6 ~ 앞 29)
M_PL0, M_PL1 = Z_G - 12.0, Z_G - 6.0     # 틀 뒤 판 8 ~ 14
M_PF0, M_PF1 = Z_G + 6.0, Z_G + 12.0     # 틀 앞 판 26 ~ 32
SK_M = 25                                # 움직도르래 꼬치 (z 7.5 ~ 32.5)
SK_M_Z0 = Z_G - SK_M / 2

# 움직도르래 틀(ㄇ자): 판 둘 + 윗 다리. 좌표 = 움직도르래 가운데 기준
PL_R = 10.0                              # 판 아래 둥근 부분 반지름
PL_NECK = 6.0                            # 판 목 반폭(폭 12)
BR_BOT, BR_TOP = 20.0, 24.0              # 윗 다리 아랫면·윗면(움직도르래 가운데에서)
BR_EYE_D = 3.0                           # 윗 다리 끈 구멍 Ø3(위에서 아래로 뚫음)
EYE_Y = BR_TOP                           # 끈 1 이 틀에 닿는 높이(윗면)

# 두레박(458 과 같은 통, 손잡이 막대에 구멍 둘)
XM = -RC_F                               # 움직도르래 가운데 x = −13 (끈 1 왼쪽 가닥이 곧게 내려오는 자리)
XR = RC_F                                # 끈 1 오른쪽 가닥 x = 13
XL = XM + RC_M                           # 끈 2 오른쪽 가닥 x = −2
XH = XM - RC_M                           # 끈 2 왼쪽(자유) 가닥 x = −24
XBK = (2 * XR + XL) / 3                  # 두레박 가운데 x = 8 (끈 힘 2T·T 의 합력 자리: 기울지 않음)
EX_R, EX_L = XR - XBK, XL - XBK          # 두레박 막대 구멍 자리 +5, −10
B_BOT, B_RIM = -31.5, -11.5
B_RO_TOP, B_RO_BOT = 15.0, 14.5
B_WALL, B_FLOOR = 2.0, 2.0
BAR_Z = 2.0
HUB_R = 4.2
EYE_R = 1.5
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_COIN = 8
ZR = Z_G + 3.2                           # 두레박 구멍에서 끈이 나오는 면(막대 앞에서 1.2 mm 앞)
BASE_TOP = K.BASE_TOP

# 당김 손잡이(판, 두께 8): 원점 = 끈 매는 윗 막대 가운데
HD_W, HD_T = 14.0, 8.0
HD_TOP, HD_BOT = 2.0, -20.0

# 움직임
LIFT = 18.0                              # 짐이 올라가는 거리
YE0 = BASE_TOP - B_BOT                   # 쉬는 자리: 두레박 구멍 높이(두레박이 바닥판에 놓임) 39.5
YM0 = 106.0                              # 쉴 때 움직도르래 가운데 높이
YH0 = 86.0                               # 쉴 때 손잡이 끈 매는 높이

ETA = 0.9                                # 도르래 하나의 효율(어림)
PLA, FILL = 1.24, 0.55


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=96):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def prism_xz(g, y0, y1):
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def teardrop_dn(cx, cy, r):
    """아래(−y)가 뾰족한 눈물 모양 구멍"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy - k), (cx, cy - r * math.sqrt(2)), (cx + k, cy - k)])])


def vol(m):
    return float(m.volume())


def cyl(r, z0, z1, x=0.0, y=0.0, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def ring_solid(x, y, z0, t):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0, 0, -1.0))).translate((x, y, z0))


def _bb(m):
    return m.bounding_box()


def _hit(a, b, eps=0.0):
    A, B = _bb(a), _bb(b)
    return all(A[i] < B[i + 3] - eps and B[i] < A[i + 3] - eps for i in range(3))


def inter(a, b):
    return vol(a ^ b) if _hit(a, b) else 0.0


def tube(pts, r=ROPE_D / 2, seg=10):
    sp = [mf.Manifold.sphere(r, seg).translate(p) for p in pts]
    hulls = [mf.Manifold.batch_hull([a, b]) for a, b in zip(sp, sp[1:])]
    return mf.Manifold.batch_boolean(hulls, mf.OpType.Add)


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


def sheave_fixed():
    return sheave_print(RO_F, HUB_F, SPOKE_F)


def sheave_move():
    return sheave_print(RO_M, HUB_M, SPOKE_M)


def sheave_front(ro, hub, spoke):
    return Point(0, 0).buffer(ro, 96).difference(sheave_windows(ro, hub, spoke)).difference(K.turn_hole())


# ═════════════════ 움직도르래 틀(ㄇ자) ═════════════════
def plate_shape():
    """틀 판 앞모습(움직도르래 가운데 = 원점): 둥근 아래 + 목. 꼬치 구멍은 아래가 뾰족한 눈물(윗 다리를 바닥에 놓고 뽑으므로)"""
    body = unary_union([Point(0, 0).buffer(PL_R, 64), box(-PL_NECK, 0, PL_NECK, BR_TOP)])
    return body.difference(teardrop_dn(0, 0, K.FIT_D / 2))


def bracket_local():
    """틀: 뒤 판 + 앞 판 + 윗 다리(끈 구멍). 조립 좌표 z, 원점 x·y = 움직도르래 가운데"""
    pl = plate_shape()
    back = K.prism(pl, M_PL0, M_PL1)
    front = K.prism(pl, M_PF0, M_PF1)
    bridge = mf.Manifold.cube((2 * PL_NECK, BR_TOP - BR_BOT, M_PF1 - M_PL0)).translate((-PL_NECK, BR_BOT, M_PL0))
    eye = mf.Manifold.cylinder(BR_TOP - BR_BOT + 2.0, BR_EYE_D / 2, BR_EYE_D / 2, 32).rotate((-90, 0, 0)).translate((0, BR_BOT - 1.0, Z_G))
    return back + front + bridge - eye


def bracket_print():
    """윗 다리를 바닥에 놓고 판 둘이 위로 서게 뽑는다(받침 없음)"""
    m = bracket_local().rotate((-90, 0, 0))             # y(위) → −z 방향, 윗 다리 윗면이 바닥
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))


def bracket_asm(ym):
    return bracket_local().translate((XM, ym, 0))


# ═════════════════ 당김 손잡이 ═════════════════
def handle_shape():
    outline = box(-HD_W / 2 + 3, HD_BOT + 3, HD_W / 2 - 3, HD_TOP - 3).buffer(3, 32)
    win = LineString([(0, -5.0), (0, -7.0)]).buffer(3, 32)             # y −2 ~ −10, 폭 6
    return outline.difference(win)


def handle_print():
    return K.prism(handle_shape(), 0.0, HD_T)


def handle_asm(yh):
    return handle_print().translate((XH, yh, Z_G - HD_T / 2))


# ═════════════════ 두레박(통 가운데 x = 0 기준, 줄 구멍 높이 = 0) ═════════════════
def bucket_print():
    """입이 위, 바닥이 z = 0. 통 위에 ㅠ 손잡이, 가로 막대에 줄 구멍 둘(가운데에서 +5, −10)"""
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)])
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)])
    barrel = outer - cav
    pz = -B_BOT
    legs = unary_union([box(sg * (B_RO_TOP - B_WALL), top - 0.4, sg * B_RO_TOP, pz - HUB_R + 0.4) for sg in (-1, 1)])
    bar2d = unary_union([legs, box(-B_RO_TOP, pz - HUB_R, B_RO_TOP, pz + 1.0)] + [Point(ex, pz).buffer(HUB_R, 64) for ex in (EX_R, EX_L)])
    for ex in (EX_R, EX_L):
        bar2d = bar2d.difference(teardrop(ex, pz, EYE_R))
    return barrel + prism_xz(bar2d, -BAR_Z, BAR_Z)


def _bucket_local(m):
    return m.translate((0, 0, B_BOT)).rotate((-90, 0, 0))


def bucket_asm(ye):
    return _bucket_local(bucket_print()).translate((XBK, ye, Z_G))


def bucket_shape():
    """두레박 앞모습(통 가운데 x = 0, 줄 구멍 높이 y = 0)"""
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    legs = [box(sg * (B_RO_TOP - B_WALL), B_RIM, sg * B_RO_TOP, -HUB_R) for sg in (-1, 1)]
    bar = unary_union([box(-B_RO_TOP, -HUB_R, B_RO_TOP, 1.0)] + [Point(ex, 0).buffer(HUB_R, 48) for ex in (EX_R, EX_L)])
    g = unary_union([barrel, bar] + legs)
    for ex in (EX_R, EX_L):
        g = g.difference(Point(ex, 0).buffer(EYE_R, 24))
    return g


# ═════════════════ 끈 길 ═════════════════
def _arc(c, r, a0, a1, z, step=3.0):
    n = max(2, int(abs(a1 - a0) / (step * DEG)) + 1)
    return [(c[0] + r * math.cos(a0 + (a1 - a0) * i / n), c[1] + r * math.sin(a0 + (a1 - a0) * i / n), z) for i in range(n + 1)]


DZ = ZR - Z_G


def _rope1_len(ye, ym):
    return math.hypot(Y_F - ye, DZ) + math.pi * RC_F + (Y_F - (ym + EYE_Y))


def _rope2_len(ye, ym, yh):
    return math.hypot(ym - ye, DZ) + math.pi * RC_M + (ym - yh)


L1 = _rope1_len(YE0, YM0)
L2 = _rope2_len(YE0, YM0, YH0)


def pose(u):
    """짐이 u 올랐을 때 (두레박 구멍 높이, 움직도르래 가운데 높이, 손잡이 끈 매는 높이). 두 끈의 길이는 그대로"""
    ye = YE0 + u
    ym = Y_F - EYE_Y - (L1 - math.hypot(Y_F - ye, DZ) - math.pi * RC_F)
    yh = ym - (L2 - math.hypot(ym - ye, DZ) - math.pi * RC_M)
    return ye, ym, yh


def rope_groups(u):
    """(이름, 점 목록(x, y, z)) 여섯 토막: 끈 1 셋, 끈 2 셋"""
    ye, ym, yh = pose(u)
    g = []
    g.append(("끈1 두레박→고정", [(XR, ye, ZR), (XR, Y_F, Z_G)]))
    g.append(("끈1 고정 위", _arc((X_F, Y_F), RC_F, 0.0, math.pi, Z_G)))
    g.append(("끈1 고정→틀", [(-RC_F, Y_F, Z_G), (XM, ym + EYE_Y - 2.0, Z_G)]))
    g.append(("끈2 두레박→움직", [(XL, ye, ZR), (XL, ym, Z_G)]))
    g.append(("끈2 움직 위", _arc((XM, ym), RC_M, 0.0, math.pi, Z_G)))
    g.append(("끈2 자유 끝", [(XH, ym, Z_G), (XH, yh, Z_G)]))
    return g


def _plen(pts):
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


def rope_xy(u):
    pts = []
    for nm, p in rope_groups(u):
        if nm.startswith("끈1"):
            pts.append([(x, y) for x, y, _ in p])
    r1 = [q for seg in pts for q in seg]
    pts2 = []
    for nm, p in rope_groups(u):
        if nm.startswith("끈2"):
            pts2.append([(x, y) for x, y, _ in p])
    r2 = [q for seg in pts2 for q in seg]
    return r1, r2


# ═════════════════ 조립 입체 ═════════════════
def sheave_asm(fixed, x, y):
    m = sheave_fixed() if fixed else sheave_move()
    return m.translate((x, y, Z_A0))


def skewer_f():
    return cyl(K.SKEWER_D / 2, -K.BOARD_T, SK_F - K.BOARD_T, X_F, Y_F)


def skewer_m(ym):
    return cyl(K.SKEWER_D / 2, SK_M_Z0, SK_M_Z0 + SK_M, XM, ym)


def f_rings():
    return [ring_solid(X_F, Y_F, z0, t) for z0, t in F_REAR] + [ring_solid(X_F, Y_F, F_FRONT, 2.0)]


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="021-sheave-fixed.stl", label="고정 도르래(큰 것, Ø28.9)", count=1, make=sheave_fixed,
         pose="한쪽 면을 바닥에 놓고 서서 뽑아요. 홈은 45° 라 받침 필요 없음"),
    dict(file="021-sheave-move.stl", label="움직도르래(작은 것, Ø24.9)", count=1, make=sheave_move,
         pose="한쪽 면을 바닥에 놓고 서서 뽑아요. 홈은 45° 라 받침 필요 없음"),
    dict(file="021-bracket.stl", label="움직도르래 틀(ㄇ자)", count=1, make=bracket_print,
         pose="윗 다리(끈 구멍 있는 판)를 바닥에 놓고 두 판이 위로 서게 뽑아요. 꼬치 구멍은 아래가 뾰족한 눈물 모양이라 받침 필요 없음"),
    dict(file="021-bucket.stl", label="두레박(동전 통 + ㅠ 손잡이, 줄 구멍 둘)", count=1, make=bucket_print,
         pose="입이 위로 가게 바닥에 놓고 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요(받침 없음)"),
    dict(file="021-handle.stl", label="당김 손잡이", count=1, make=handle_print,
         pose="납작하게 눕혀 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_F, count=1, use="고정 도르래 축(뒤판에 꼭 끼움)", at=[HOLE_F]),
    dict(len=SK_M, count=1, use="움직도르래 축(틀 두 판에 꼭 끼워요. 뒤판에는 꽂지 않고 공중에 매달려요)", at=[]),
]
RINGS = {2: 2, 4: 3}                     # 2 mm: 고정 도르래 뒤 1 + 앞 1 / 4 mm: 고정 도르래 뒤 3
CUT1 = 300                               # 끈 1 자를 길이(mm)
CUT2 = 250                               # 끈 2 자를 길이(mm)
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", f"{CUT1 // 10} cm 1줄(끈 1) + {CUT2 // 10} cm 1줄(끈 2)"),
       ("추: 100원 동전", f"{N_COIN}개(두레박에 넣어요)")]

_YE1, _YM1, _YH1 = pose(LIFT)
_PULL = YH0 - _YH1
_ASK_PULL = round(_PULL)

GUIDE = dict(
    principle="끈이 둘이에요. 끈 1 은 두레박에서 올라가 위쪽 고정 도르래를 넘은 뒤 움직도르래를 매달아요. 끈 2 는 두레박에서 올라가 움직도르래를 아래에서 감싸 넘은 뒤 손잡이로 늘어져요. "
              "손잡이를 당기는 힘을 1 이라고 하면 끈 2 는 어디서나 1 이에요. 움직도르래는 끈 2 의 두 가닥이 아래로 2 만큼 끌고 있어서, 끈 1 이 위로 2 만큼 받쳐요. "
              "두레박은 끈 1(2)과 끈 2(1)가 함께 위로 당기니 모두 3 이에요. 그래서 손은 두레박 무게의 3분의 1 쯤만 당겨도 돼요. "
              f"대신 두레박이 {LIFT:g} mm 올라오려면 손은 3배인 {_PULL:.0f} mm 를 당겨야 해요. 힘이 3분의 1 이면 거리는 3배예요.",
    steps=[
        f"꼬치를 {SK_F} mm 1개, {SK_M} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"고정 도르래 축을 만들어요. 뒤판 뒤에서 {HOLE_F} 구멍에 {SK_F} mm 꼬치를 꼭 끼워 끝이 뒤판 뒷면과 같게 해요. "
        "앞쪽에서 4 mm 고리 3개, 2 mm 고리 1개를 차례로 뒤판 앞면에 붙여 밀어 넣어요.",
        "고정 도르래(큰 것)를 끼우고 앞 끝에 2 mm 고리 1개를 밀어 넣어요. 고리와 도르래 사이는 0.5 mm(종이 한 장 두께) 띄워 도르래가 잘 돌게 해요.",
        f"움직도르래를 손에 들고 만들어요. 틀(ㄇ자)의 두 판 사이에 움직도르래(작은 것)를 넣고, {SK_M} mm 꼬치를 한쪽 판에서 도르래를 지나 다른 판까지 꽂아요. "
        "꼬치는 틀에는 꼭 끼고 도르래는 헐겁게 돌아야 해요. 틀의 끈 구멍이 있는 윗 다리가 위로 가게 해요.",
        f"두레박에 100원 동전 {N_COIN}개를 눕혀 넣어요(손잡이 가로 막대 밑 틈으로 밀어 넣어요). 두레박은 바닥판 위에, 가운데에서 8 mm 쯤 오른쪽(뒤판 {HOLE_F} 오른쪽 아래)에 둬요.",
        f"끈 1({CUT1 // 10} cm)의 한쪽 끝을 두레박 막대의 오른쪽 구멍(가운데에 가까운 쪽)에 꿰어 매요. 끈을 고정 도르래 위로 넘겨요. 끈은 오른쪽에서 위로 올라가 왼쪽으로 내려와요. "
        f"움직도르래 틀의 윗 다리 구멍에 위에서 아래로 꿰어, 아래쪽에서 매듭지어요. 두레박이 바닥판에 놓인 채 끈이 팽팽하고 틀 윗면이 뒤판 {K.name_of(0.0, YM0 + EYE_Y)} 구멍과 같은 높이가 되게 길이를 맞춰요.",
        f"끈 2({CUT2 // 10} cm)의 한쪽 끝을 두레박 막대의 왼쪽 구멍(먼 쪽)에 꿰어 매요. 끈을 움직도르래 오른쪽에서 위로 넘겨 왼쪽으로 내려오게 하고, 끝을 당김 손잡이 윗 막대에 감아 매요. "
        f"손잡이 윗면이 바닥판에서 {YH0 + HD_TOP - BASE_TOP:.0f} mm 높이에 오게 길이를 맞추고 남는 끈은 잘라요.",
        f"손잡이를 천천히 아래로 {_PULL:.0f} mm 당겨 봐요. 두레박은 {LIFT:g} mm 올라오고, 움직도르래는 {LIFT:g} mm 내려와요. 손을 놓으면 두레박이 천천히 내려오니 손잡이를 잡고 놓아요.",
    ],
    ask=[
        f"손잡이를 {_ASK_PULL} mm 당기면 두레박은 몇 mm 올라올까요? 두 끈이 두레박을 받치는 힘을 2 와 1 로 세어 보고, 당긴 거리 : 올라간 거리의 비와 비교해 봐요.",
        "움직도르래가 없다면(끈 하나로 곧바로 들면) 손은 얼마의 힘을 써야 할까요? 이 장치는 힘을 얼마나 줄여 주고, 그 대신 무엇이 늘어났나요?",
    ],
    simplify=[
        "3D 모델은 들보 고리에 고정 도르래가 매달려 있어요. 출력판에서는 고정 도르래를 뒤판 K14 구멍의 꼬치에 달았어요(높이 130 → 150 mm: 두레박과 손잡이가 오르내릴 자리를 만들려고 올렸어요). 도르래 크기(고정 지름 26, 움직 22)와 끈 가닥의 가로 자리(13, −2, −13, −24 mm)는 모델 그대로예요.",
        "움직도르래의 틀은 판 둘과 윗 다리를 한 몸으로 뽑은 ㄇ자 틀이에요. 판이 둘이라 도르래가 한쪽으로 기울지 않고, 끈 1 이 틀의 윗 다리 구멍으로 곧게 내려와요. 모델의 쇠 눈고리는 이 구멍이에요.",
        f"모델의 쇠 추는 100원 동전 {N_COIN}개를 담은 두레박이에요. 두레박 막대의 구멍 둘은 가운데에서 5 mm·10 mm 떨어져 있어요. 끈 1 의 힘(2)과 끈 2 의 힘(1)을 합친 자리가 가운데에서 5 mm 쪽이 되도록 해서 두레박이 기울지 않게 했어요.",
        "모델은 사람 손이 끈 끝을 잡아요. 출력판에서는 끈 끝을 당김 손잡이에 달았어요. 손잡이를 아래로 잡아당겨요.",
        f"움직임은 모델(5 mm 오름)보다 크게 {LIFT:g} mm 오르도록 했어요. 쉬는 자리에서 두레박이 바닥판에 놓이고, 맨 위에서도 움직도르래와 두레박이 닿지 않아요.",
        "도르래 축은 꼬치라서 마찰이 있어요. 힘이 정확히 3분의 1 은 아니고 조금 더 들어요(아래 검사 결과에 마찰을 넣어 어림한 값이 나와요). 움직도르래 틀의 무게도 끈 2 가 받는 짐을 조금 덜어 줘요.",
        "이 장치는 움직도르래가 하나 늘 때마다 힘이 반씩 줄어드는 간단한 규칙(움직도르래 1개면 2배)과 달라요. 끈 가닥을 하나씩 세어 계산해야 3배가 나와요.",
    ],
    note="도르래는 한쪽 면을 바닥에 놓고 서서 뽑아요(45° 홈이라 받침 필요 없음). 움직도르래 틀은 윗 다리가 바닥에 닿게 뽑아요. 두레박은 입이 위로 가게, 당김 손잡이는 납작하게 눕혀 뽑아요. "
         "채움은 20% 이상, 벽은 3겹 이상으로 해요. 도르래 홈이 거칠면 끈이 걸려요. 칼이나 사포로 홈의 실밥을 다듬어요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 ═════════════════
def sheave_f(fixed, x=0.0, y=0.0):
    g = sheave_front(RO_F, HUB_F, SPOKE_F) if fixed else sheave_front(RO_M, HUB_M, SPOKE_M)
    return affinity.translate(g, x, y)


def bracket_front(ym):
    return affinity.translate(plate_shape(), XM, ym)


def bucket_front(ye):
    return affinity.translate(bucket_shape(), XBK, ye)


def handle_front(yh):
    return affinity.translate(handle_shape(), XH, yh)


def coins_front(ye, n=N_COIN):
    y0 = ye + B_BOT + B_FLOOR
    return unary_union([box(XBK - COIN_D / 2, y0 + i * COIN_T + 0.05, XBK + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


def move_front(ym):
    return [sheave_f(False, XM, ym), bracket_front(ym)]


def draw_assembly():
    f = K.Fig(1240, 930)
    f.at(400, 835, 4.0)
    f.text(20, 26, f"{NO:03d} 도르래 배열 — 뒤판 앞에서 본 모습(두레박이 맨 아래일 때)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈 1, 올리브색 선 = 끈 2, 회색 = 동전, 파란 이름 = 꼬치를 꽂는 구멍. 점선 = 손잡이를 끝까지 당겼을 때", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("F", "N"), rows=(1, 15))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    ye0, ym0, yh0 = pose(0.0)
    ye1, ym1, yh1 = pose(LIFT)
    for gg in [handle_front(yh1), bucket_front(ye1)] + move_front(ym1):
        f.path(gg, "none", "#c2410c", 0.9, 1.0, dash="3 2")
    r1, r2 = rope_xy(0.0)
    f.polyline(r1, "#8b5a2b", 2.0)
    f.polyline(r2, "#7a8a2b", 2.0)
    f.printed(bucket_front(ye0))
    f.path(coins_front(ye0), "#cbd5e1", "#475569", 0.8)
    f.printed(sheave_f(False, XM, ym0))
    f.printed(bracket_front(ym0))
    f.path(Point(XM, ym0).buffer(K.SKEWER_D / 2 + 0.8, 32), "#c8a165", "#6b4f2a", 1.0)
    f.printed(sheave_f(True, X_F, Y_F))
    f.path(Point(X_F, Y_F).buffer(RO_F - G_DEPTH, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(handle_front(yh0))
    f.path(Point(X_F, Y_F).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    f.skewer_end(X_F, Y_F, HOLE_F, dy=-8.5)
    f.arc_arrow(X_F, Y_F, RO_F + 3.5, 160, 40)
    # 움직임 화살표
    f.line(-45, yh0 - 6, -45, yh1 - 6, "arr", False, True)
    f.text(-43, (yh0 + yh1) / 2 - 1, f"손 {yh0 - yh1:.0f} mm", "s", anchor="start")
    f.text(-43, (yh0 + yh1) / 2 - 6, "아래로 당김", "s", anchor="start")
    f.line(26, ye0 + 4, 26, ye1 + 4, "arr", False, True)
    f.text(28, (ye0 + ye1) / 2 + 6, f"짐 {LIFT:.0f} mm", "s", "start")
    f.text(28, (ye0 + ye1) / 2 + 1, "올라옴", "s", "start")
    # 이름표
    f.label(X_F - 10, Y_F + RO_F * 0.8, -62, 168, "고정 도르래", anchor="end")
    f.text(-62, 162.5, "제자리에서만 돌아요", "s", anchor="end")
    f.label(XM - RO_M * 0.8, ym0 + RO_M * 0.6, -62, 128, "움직도르래 + 틀", anchor="end")
    f.text(-62, 122.5, f"{LIFT:.0f} mm 내려와요", "s", anchor="end")
    f.label(XBK + 14, ye0 - 8, 36, 66, f"두레박(동전 {N_COIN}개)", anchor="start")
    f.text(36, 60.5, "끈 1 오른쪽 구멍, 끈 2 왼쪽 구멍", "s", "start")
    f.label(XH - 5, yh0 - 12, -62, 76, "당김 손잡이", anchor="end")
    f.label(XR + 0.5, 118, 36, 118, "끈 1", anchor="start")
    f.label(XH, (ym0 + yh0) / 2 + 3, -62, 100, "끈 2", anchor="end")
    # ── 오른쪽: 옆에서 본 축 ──
    s = 3.6
    bb, bfz = -K.BOARD_T, 0.0
    f.text(740, 46, "옆에서 본 고정 도르래 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(800, 215, s)
    f.path(box(bb, -40, bfz, 40), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(bb, -K.SKEWER_D / 2, SK_F - K.BOARD_T, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)

    def ring_(z0, t, y=0.0):
        f.printed(box(z0, y - 5, z0 + t, y + 5), 1.0, sw=0.9)

    def sheave_side(zc, ro, y=0.0):
        rb = ro - G_DEPTH
        side = box(zc - W / 2, y - ro, zc + W / 2, y + ro)
        for sg in (-1, 1):
            side = side.difference(Polygon([(zc - G_FLAT / 2, y + sg * rb), (zc - G_FLAT / 2 - G_RUN - 0.5, y + sg * (ro + 0.5)),
                                            (zc + G_FLAT / 2 + G_RUN + 0.5, y + sg * (ro + 0.5)), (zc + G_FLAT / 2, y + sg * rb)]))
        f.printed(side)

    for z0, t in F_REAR:
        ring_(z0, t)
    sheave_side(Z_G, RO_F)
    ring_(F_FRONT, 2)
    f.text(0, -RO_F - 5.5, "뒤 고리 4×3 + 2", "s", "end")
    f.text(Z_G - 2, RO_F + 3.0, "고정 도르래", "s")
    f.text(F_FRONT + 6, RO_F + 8.5, "고리 2", "s", "start")
    f.text(8, -RO_F - 5.5, f"꼬치 {SK_F} mm", "s", "start")
    # 움직도르래 축
    f.at(800, 515, s)
    f.text(740, 392, "옆에서 본 움직도르래 축 (뒤판과 떨어져 매달려요)", "t", "start", px=True)
    f.path(box(SK_M_Z0, -K.SKEWER_D / 2, SK_M_Z0 + SK_M, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(unary_union([box(M_PL0, -PL_R, M_PL1, BR_TOP), box(M_PF0, -PL_R, M_PF1, BR_TOP), box(M_PL0, BR_BOT, M_PF1, BR_TOP)]), 1.0, sw=0.9)
    sheave_side(Z_G, RO_M)
    f.path(box(SK_M_Z0, -K.SKEWER_D / 2, M_PL0, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(box(M_PF1, -K.SKEWER_D / 2, SK_M_Z0 + SK_M, K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.text(Z_G, BR_TOP + 3.0, "윗 다리(끈 구멍)", "s")
    f.text(Z_G, -RO_M - 4.0, "움직도르래", "s")
    f.text((M_PL0 + M_PL1) / 2 - 4, PL_R + 3.0, "뒤 판", "s")
    f.text((M_PF0 + M_PF1) / 2 + 4, PL_R + 3.0, "앞 판", "s")
    f.text(SK_M_Z0 + SK_M + 2, 6, f"꼬치 {SK_M} mm", "s", "start")
    # 범례
    x0, y = 740, 650
    for ln in ["꼬치 자르기", f"{SK_F} mm × 1 ({HOLE_F} 고정 도르래 축),  {SK_M} mm × 1 (움직도르래 축)",
               "", "멈춤 고리", "4 mm × 3,  2 mm × 2 (모두 고정 도르래 축에)",
               "", "끈", f"끈 1: {CUT1 // 10} cm,  끈 2: {CUT2 // 10} cm (지름 1.5 mm 면실)",
               "", "추", f"100원 동전 × {N_COIN} (두레박에)",
               "", "두레박은 끈 1(힘 2)과 끈 2(힘 1)가 함께 받쳐요 = 3."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 도르래 배열 조립")


def draw_parts():
    f = K.Fig(1020, 1070)
    f.text(20, 26, f"{NO:03d} 도르래 배열 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    def side(ro):
        rb = ro - G_DEPTH
        s_ = box(-ro, 0, ro, W)
        zm = W / 2
        for sg in (-1, 1):
            s_ = s_.difference(Polygon([(sg * rb, zm - G_FLAT / 2), (sg * (ro + .5), zm - G_FLAT / 2 - G_RUN - .5),
                                        (sg * (ro + .5), zm + G_FLAT / 2 + G_RUN + .5), (sg * rb, zm + G_FLAT / 2)]))
        return s_

    # 고정 도르래
    f.at(150, 215, 3.4)
    title(150, 90, "고정 도르래 앞모습 ×1")
    f.printed(sheave_front(RO_F, HUB_F, SPOKE_F))
    f.path(Point(0, 0).buffer(RO_F - G_DEPTH, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-RO_F, -RO_F - 4.5, RO_F, -RO_F - 4.5, f"Ø{2 * RO_F:.1f}", off=(0, 12))
    f.label(HUB_F * 0.7, HUB_F * 0.7, 17, 21, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.text(0, -RO_F - 16, f"바퀴살 {SPOKE_F[0]}개 × 폭 {SPOKE_F[1]:g}, 허브 Ø{2 * HUB_F:g}", "s")
    # 움직도르래
    f.at(430, 215, 3.4)
    title(430, 90, "움직도르래 앞모습 ×1")
    f.printed(sheave_front(RO_M, HUB_M, SPOKE_M))
    f.path(Point(0, 0).buffer(RO_M - G_DEPTH, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-RO_M, -RO_M - 4.5, RO_M, -RO_M - 4.5, f"Ø{2 * RO_M:.1f}", off=(0, 12))
    f.label(HUB_M * 0.7, HUB_M * 0.7, 16, 20, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.text(0, -RO_M - 16, f"바퀴살 {SPOKE_M[0]}개 × 폭 {SPOKE_M[1]:g}, 허브 Ø{2 * HUB_M:g}", "s")
    # 도르래 옆모습
    f.at(780, 215, 5.2)
    title(780, 90, "도르래 옆모습(한쪽 면이 아래, 두께 11)")
    f.printed(side(RO_F))
    f.dimension(RO_F + 2, 0, RO_F + 2, W, f"{W:g}", off=(14, 4))
    f.text(0, -3.2, f"홈 깊이 {G_DEPTH:g}, 바닥 폭 {G_FLAT:g}, 벽 45°, 양쪽 날 {FLANGE:g} mm", "s")
    # 틀
    f.at(160, 570, 4.6)
    title(160, 370, "움직도르래 틀 앞모습(판 둘이 겹쳐 보임)")
    f.printed(plate_shape())
    f.path(box(-PL_NECK, BR_BOT, PL_NECK, BR_TOP), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(-PL_NECK, -PL_R - 2.5, PL_NECK, -PL_R - 2.5, f"{2 * PL_NECK:g}", off=(0, 12))
    f.dimension(-PL_R - 2, -PL_R, -PL_R - 2, BR_TOP, f"{BR_TOP + PL_R:g}", off=(-14, 4))
    f.label(0, 0, 11, 6, f"꼬치 구멍 Ø{K.FIT_D:g}(꼭 낌)", anchor="start")
    f.label(PL_NECK, (BR_BOT + BR_TOP) / 2, 11, 21, "윗 다리(점선) 끈 구멍 Ø3", anchor="start")
    f.text(0, -PL_R - 14, f"판 아래 둥근 반지름 {PL_R:g}", "s")
    # 틀 옆모습(가로 = z)
    f.at(520, 570, 4.6)
    title(560, 370, "틀 옆모습(왼쪽이 뒤)")
    zz = Z_G
    f.printed(unary_union([box(M_PL0 - zz, -PL_R, M_PL1 - zz, BR_TOP), box(M_PF0 - zz, -PL_R, M_PF1 - zz, BR_TOP), box(M_PL0 - zz, BR_BOT, M_PF1 - zz, BR_TOP)]))
    f.path(Point(0, (BR_BOT + BR_TOP) / 2).buffer(BR_EYE_D / 2, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(M_PL0 - zz, -PL_R - 2.5, M_PF1 - zz, -PL_R - 2.5, f"{M_PF1 - M_PL0:g}", off=(0, 12))
    f.dimension(M_PL0 - zz, BR_TOP + 2.5, M_PL1 - zz, BR_TOP + 2.5, f"{M_PL1 - M_PL0:g}", off=(0, -6))
    f.text(0, -PL_R - 14.5, f"두 판 사이 {M_PF0 - M_PL1:g} = 도르래 {W:g} + 양쪽 0.5", "s")
    f.text(0, BR_TOP + 8, "윗 다리 두께 4", "s")
    # 당김 손잡이
    f.at(780, 540, 5.0)
    title(780, 440, "당김 손잡이 ×1 (두께 8)")
    f.printed(handle_shape())
    f.dimension(-HD_W / 2, HD_BOT - 3, HD_W / 2, HD_BOT - 3, f"{HD_W:g}", off=(0, 12))
    f.dimension(-HD_W / 2 - 3, HD_TOP, -HD_W / 2 - 3, HD_BOT, f"{HD_TOP - HD_BOT:g}", off=(-16, 4))
    f.label(0, 0, 11, 7, "윗 막대에 끈을 감아 매요", anchor="start")
    f.label(0, -6, 11, -13, "창(끈이 지나가요)", anchor="start")
    # 두레박
    f.at(240, 880, 4.4)
    title(240, 790, "두레박 ×1 (줄 구멍 둘)")
    f.printed(bucket_shape())
    for ex in (EX_R, EX_L):
        f.path(Point(ex, 0).buffer(EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.path(unary_union([box(-COIN_D / 2, B_BOT + B_FLOOR + i * COIN_T + 0.05, COIN_D / 2, B_BOT + B_FLOOR + (i + 1) * COIN_T - 0.05) for i in range(N_COIN)]), "#cbd5e1", "#475569", 0.8)
    f.dimension(-B_RO_TOP, B_BOT - 3, B_RO_TOP, B_BOT - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.dimension(-B_RO_TOP - 4, B_BOT, -B_RO_TOP - 4, HUB_R, f"{HUB_R - B_BOT:.1f}", off=(-14, 0))
    f.dimension(EX_L, 7.5, EX_R, 7.5, f"{EX_R - EX_L:g}", off=(0, -5))
    f.text(EX_R, -11.5, "끈 1", "s")
    f.text(EX_L, -11.5, "끈 2", "s")
    f.label(B_RO_TOP, (B_RIM - HUB_R) / 2, 19, -2, "동전 넣는 틈", anchor="start")
    f.text(0, B_BOT - 11, f"통 가운데에서 구멍까지 +{EX_R:g}(끈 1)·{EX_L:g}(끈 2). 동전 {N_COIN}개", "s")
    # 표
    y = 850
    cols = [
        (480, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)",
               f"{SK_F} mm × 1개  고정 도르래 축({HOLE_F})", f"{SK_M} mm × 1개  움직도르래 축(공중에 매달림)",
               "자른 끝은 사포로 다듬어요", "", "멈춤 고리(공용)", "4 mm × 3개, 2 mm × 2개"]),
        (480, [])
    ]
    for x, lines in cols[:1]:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    y2 = 990
    for i, ln in enumerate(["사서 쓰는 것: 끈(지름 1.5 mm 안팎 면실) 끈 1 " + f"{CUT1 // 10} cm + 끈 2 {CUT2 // 10} cm,  100원 동전 {N_COIN}개",
                            "뽑을 부품: 고정 도르래 1, 움직도르래 1, 틀 1, 두레박 1, 당김 손잡이 1"]):
        f.text(420, y2 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 도르래 배열 부품")


def draw_steps():
    base = box(-77, 5.5, 77, BASE_TOP)
    ring_f = Point(X_F, Y_F).buffer(K.RING_OD / 2, 48)
    big = sheave_f(True, X_F, Y_F)
    ye0, ym0, yh0 = pose(0.0)
    ye1, ym1, yh1 = pose(LIFT)
    mv = move_front(ym0)
    bk = bucket_front(ye0)
    co = coins_front(ye0)
    hd = handle_front(yh0)
    r1, r2 = rope_xy(0.0)
    rope1 = LineString(r1).buffer(0.8)
    rope2 = LineString(r2).buffer(0.8)
    ax = [("뒤판", K.BOARD_T, "board"), ("고리4 ×3", 12.0, "ring"), ("고리2", 2.0, "ring")]
    steps = [
        dict(cap=f"{HOLE_F} 구멍에 {SK_F} mm 꼬치를 뒤에서 꼭 끼우고, 4 mm 고리 3개와 2 mm 고리 1개를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_f], old=[base], sk=[HOLE_F], stack=ax),
        dict(cap="고정 도르래를 끼우고 앞 끝에 2 mm 고리를 밀어 넣어요. 사이는 0.5 mm 씩 띄워요.",
             new=[big], old=[base, ring_f], sk_old=[HOLE_F],
             stack=ax + [("", GAP, "gap"), ("도르래", W, "new"), ("", GAP, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"움직도르래를 틀 두 판 사이에 넣고 {SK_M} mm 꼬치를 꽂아요. 뒤판에는 꽂지 않고 손에 들어요.",
             new=mv, old=[base, big, ring_f], sk_old=[HOLE_F],
             stack=[("뒤 판", 6, "new"), ("", GAP, "gap"), ("도르래", W, "new"), ("", GAP, "gap"), ("앞 판", 6, "new")], stack_title="움직도르래 축 옆모습(왼쪽이 뒤)"),
        dict(cap=f"두레박에 100원 동전 {N_COIN}개를 눕혀 넣고 바닥판 위에 놓아요.",
             new=[bk, co], old=[base, big, ring_f] + mv, sk_old=[HOLE_F]),
        dict(cap="끈 1: 두레박 오른쪽 구멍 → 고정 도르래 위 → 움직도르래 틀 윗 구멍에 매요.",
             new=[rope1], old=[base, big, ring_f, bk, co] + mv, sk_old=[HOLE_F]),
        dict(cap="끈 2: 두레박 왼쪽 구멍 → 움직도르래 위 → 내려와 당김 손잡이에 매요.",
             new=[rope2, hd], old=[base, big, ring_f, bk, co, rope1] + mv, sk_old=[HOLE_F]),
        dict(cap=f"손잡이를 {_PULL:.0f} mm 아래로 당겨요. 두레박은 {LIFT:g} mm 올라오고 움직도르래는 {LIFT:g} mm 내려와요.",
             old=[base, big, ring_f, bk, co, rope1, rope2, hd] + mv, sk_old=[HOLE_F],
             arrows=[(-45, yh0 - 6, -45, yh1 - 6), (26, ye0 + 4, 26, ye1 + 4)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 도르래 배열 — 만드는 순서", steps,
                        cols=("F", "N"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _g(m):
    return vol(m) / 1000 * PLA * FILL


def check():
    rows = []
    ye0, ym0, yh0 = pose(0.0)
    ye1, ym1, yh1 = pose(LIFT)
    # 1. 당긴 거리 : 오른 거리 = 3 : 1, 움직도르래는 같은 만큼 내려옴
    hand = yh0 - yh1
    ratio = hand / LIFT
    rows.append(K.row("당긴 거리 : 짐 오른 거리 = 3 : 1", abs(ratio - 3.0) < 0.02 and abs((ym0 - ym1) - LIFT) < 0.2,
                      f"끈 두 줄의 길이를 그대로 두고 풀면: 짐이 {LIFT:.0f} mm 오르는 동안 움직도르래는 {ym0 - ym1:.1f} mm 내려오고, 손잡이는 {yh0:.1f} mm 높이에서 {yh1:.1f} mm 높이로 {hand:.1f} mm 내려와요(비 {ratio:.3f} : 1)"))
    # 2. 끈 길이
    cut1 = L1 + 100.0
    cut2 = L2 + 100.0
    rows.append(K.row("끈 길이", cut1 <= CUT1 and cut2 <= CUT2,
                      f"끈 1: 도르래 감는 길이 {L1:.0f} mm + 매듭 여유 100 = {cut1:.0f} mm 이라 {CUT1 // 10} cm 로 잘라요. 끈 2: {L2:.0f} + 100 = {cut2:.0f} mm 이라 {CUT2 // 10} cm 로 잘라요"))
    # 3. 힘의 이득 3배(질량과 마찰)
    m_bk = _g(bucket_print())
    w_load = m_bk + N_COIN * COIN_G
    m_br = _g(bracket_print())
    m_wh = _g(sheave_move())
    skw = math.pi * (K.SKEWER_D / 2) ** 2 * SK_M / 1000 * 0.6
    m_m = m_br + m_wh + skw
    t2 = (w_load - m_m) / 3.0
    t1 = 2 * t2 + m_m
    ok_bal = abs(t1 + t2 - w_load) < 1e-6 and abs(t1 - 2 * t2 - m_m) < 1e-6
    f_real = t2 / ETA ** 2
    m_hd = _g(handle_print())
    rows.append(K.row("힘의 이득 3배(끈 힘 2 : 1)", ok_bal and t2 < w_load / 2.5 and t2 < f_real < w_load / 2,
                      f"짐(두레박 {m_bk:.1f} g + 동전 {N_COIN}개 {N_COIN * COIN_G:.1f} g) = {w_load:.1f} g. 움직도르래(틀 {m_br:.1f} + 도르래 {m_wh:.1f} + 꼬치 {skw:.1f} = {m_m:.1f} g)가 아래로 끌어요. "
                      f"끈 2 의 힘 = (짐 {w_load:.1f} g − 움직도르래 {m_m:.1f} g) ÷ 3 = {t2:.1f} g, 끈 1 의 힘 = 끈 2 의 힘 × 2 + 움직도르래 {m_m:.1f} g = {t1:.1f} g, 두레박을 받치는 힘의 합은 {t1 + t2:.1f} g 예요. "
                      f"마찰이 없으면 손 힘 {t2:.1f} g, 도르래 둘의 효율(마찰로 줄지 않고 전해지는 힘의 비율)이 {ETA:.0%} 면 어림 {f_real:.1f} g(손잡이 {m_hd:.0f} g 포함해도 {f_real + m_hd:.0f} g). 끈 하나로 곧바로 드는 힘 {w_load:.1f} g 의 약 {f_real / w_load:.0%}"))
    rows.append(K.row("힘 × 거리가 같음(일의 원리)", abs((w_load - m_m) * LIFT - t2 * hand) < 0.02 * (w_load - m_m) * LIFT + 1.0,
                      f"올린 일: 짐 {w_load:.1f} g × {LIFT:.0f} mm − 움직도르래가 내려가며 한 일 {m_m:.1f} g × {LIFT:.0f} mm = 약 {(w_load - m_m) * LIFT:.0f} g·mm, "
                      f"손이 한 일 {t2:.1f} g × {hand:.1f} mm = 약 {t2 * hand:.0f} g·mm"))
    # 4. 두레박이 기울지 않음(끈 힘의 합력 자리)
    cm = K.to_mesh(_bucket_local(bucket_print())).center_mass
    cm_x = float(cm[0])
    x_c = (XR * t1 + XL * t2) / (t1 + t2)                          # 움직도르래 무게까지 넣은 실제 합력 자리
    tilt = math.degrees(math.atan2(abs(x_c - XBK - cm_x), 18.0))   # 무게중심이 구멍보다 18 mm 쯤 아래라서 이만큼 기울어 매달려요
    rows.append(K.row("두레박이 기울지 않음", abs(x_c - XBK) < 1.5 and abs(cm_x) < 0.8 and tilt < 4.0,
                      f"가로 위치는 뒤판 가운데에서 오른쪽으로 잰 거리(mm)예요. 끈 1(힘 {t1:.1f} g)은 {XR:g} 에서, 끈 2(힘 {t2:.1f} g)는 {XL:g} 에서 당기니 두 힘을 합친 자리는 {x_c:.1f} 예요. 통 가운데는 {XBK:g}(차이 {abs(x_c - XBK):.1f} mm), "
                      f"두레박의 무게중심은 통 가운데에서 {abs(cm_x):.2f} mm 떨어져 있어요. 매달렸을 때 기울기는 {tilt:.1f}° 정도"))
    # 5. 홈이 끈을 잡음
    ok_g = G_DEPTH >= 2.0 and all(rope_center(ro, d) + d / 2 <= ro - 0.15 for ro in (RO_F, RO_M) for d in (1.0, 1.5, 2.0)) and FLANGE >= 2.0 - 1e-9
    rows.append(K.row("홈이 끈을 잡음(깊이 2 mm 이상)", ok_g and abs(rope_center(RO_F) - RC_F) < 1e-9 and abs(rope_center(RO_M) - RC_M) < 1e-9,
                      f"홈 깊이 {G_DEPTH} mm, 바닥 폭 {G_FLAT}, 45° 벽, 날 두께 {FLANGE:g}. 1.5 mm 끈 가운데 반지름 고정 {rope_center(RO_F):.2f}·움직 {rope_center(RO_M):.2f}(3D 모델과 같은 13·11), 끈 1~2 mm 모두 윗면이 바깥 둘레 안쪽"))
    # 6. 겹침·끈 닿음: 세 자세
    stat = dict(board=mf.Manifold.cube((230, 170, 6)).translate((-115, 3, -6)),
                base=mf.Manifold.cube((240, BASE_TOP, 110)).translate((-120, 0, -40)))
    sk_f = skewer_f()
    f_parts = [sk_f, sheave_asm(True, X_F, Y_F)] + f_rings()
    worst, worst_w = 0.0, ""
    rw, rw_w = 0.0, ""
    rope_gap, rope_gap_w = 99.0, ""
    bk_min, hd_min = 99.0, 99.0
    for u in (0.0, LIFT / 2, LIFT):
        ye, ym, yh = pose(u)
        bodies = {
            "고정 도르래": f_parts,
            "움직도르래": [bracket_asm(ym), sheave_asm(False, XM, ym), skewer_m(ym)],
            "두레박": [bucket_asm(ye)],
            "손잡이": [handle_asm(yh)],
        }
        names = list(bodies)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                for ma in bodies[a]:
                    for mb in bodies[b]:
                        v = inter(ma, mb)
                        if v > worst:
                            worst, worst_w = v, f"{a}와 {b}, 짐을 {u:.0f} mm 올렸을 때"
            for ma in bodies[a]:
                if ma is sk_f:
                    continue                                   # 꼬치는 뒤판 구멍에 꽂히는 것
                for nm, mb in stat.items():
                    v = inter(ma, mb)
                    if v > worst:
                        worst, worst_w = v, f"{a}와 {nm}, 짐을 {u:.0f} mm 올렸을 때"
        for grp in ("고정 도르래", "움직도르래"):
            ms = bodies[grp]
            for i, ma in enumerate(ms):
                for mb in ms[i + 1:]:
                    v = inter(ma, mb)
                    if v > worst:
                        worst, worst_w = v, f"{grp} 안, 짐을 {u:.0f} mm 올렸을 때"
        # 끈: 자기 도르래를 뺀 모든 부품과 닿지 않는가
        groups = rope_groups(u)
        allp = [(nm, m) for nm, lst in bodies.items() for m in lst] + list(stat.items())
        for gi, (gname, pts) in enumerate(groups):
            tb = tube(pts)
            for nm, m in allp:
                if gname == "끈2 자유 끝" and nm == "손잡이":
                    continue                                   # 손잡이 윗 막대에 끈을 맨다
                v = inter(tb, m)
                if v > rw:
                    rw, rw_w = v, f"{gname}과 {nm}, 짐을 {u:.0f} mm 올렸을 때"
        # 끈 토막끼리 최소 거리(같은 끈 이웃 토막은 빼고, 다른 끈끼리·끈 안 멀리 떨어진 토막끼리)
        for i in range(len(groups)):
            for j in range(i + 1, len(groups)):
                if groups[i][0][:2] == groups[j][0][:2] and j - i == 1:
                    continue
                d = min(math.dist(p, q) for p in groups[i][1][::2] for q in groups[j][1][::2])
                if d < rope_gap:
                    rope_gap, rope_gap_w = d, f"{groups[i][0]}과 {groups[j][0]}"
        bk_min = min(bk_min, ye + B_BOT - BASE_TOP)
        hd_min = min(hd_min, yh + HD_BOT - BASE_TOP)
    rows.append(K.row("부품 겹침 0 (짐을 3곳에 놓고)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³" + (f"({worst_w})" if worst >= 0.5 else "")))
    rows.append(K.row("끈이 부품에 닿지 않음(짐을 3곳에 놓고)", rw < 1.0, f"끈 지름 {ROPE_D} mm 관과 모든 부품(자기 도르래 포함)의 가장 큰 겹침 {rw:.3f} mm³" + (f"({rw_w})" if rw >= 1.0 else "")))
    rows.append(K.row("끈 토막끼리 안 닿음", rope_gap > ROPE_D + 1.0, f"가장 가까운 두 끈 토막이 {rope_gap:.1f} mm 떨어져 있어요(끈 굵기 {ROPE_D} mm 에 1 mm 를 더한 값보다 넓어요)"))
    rows.append(K.row("바닥판과 틈", bk_min >= -1e-9 and hd_min >= 2.0,
                      f"두레박 바닥은 쉴 때 바닥판 위에 놓여요(틈 {bk_min:.1f} mm), 손잡이는 맨 아래에서도 바닥판에서 {hd_min:.1f} mm(2 mm 이상) 위예요"))
    # 7. 움직이는 동안 부품 사이 거리(앞뒤가 겹칠 때만)
    gaps = {}
    for u in [LIFT * i / 6 for i in range(7)]:
        ye, ym, yh = pose(u)
        bk = bucket_front(ye)
        mv_g = unary_union([Point(XM, ym).buffer(RO_M, 96), bracket_front(ym)])
        hd = handle_front(yh)
        fx = Point(X_F, Y_F).buffer(RO_F, 96)
        for nm, g in (("두레박과 움직도르래", bk.distance(mv_g)), ("손잡이와 움직도르래", hd.distance(mv_g)), ("움직도르래 틀과 고정 도르래", bracket_front(ym).distance(fx)),
                      ("두레박과 고정 도르래", bk.distance(fx)), ("손잡이와 두레박", hd.distance(bk))):
            if nm not in gaps or g < gaps[nm][0]:
                gaps[nm] = (g, u)
    lim = {"두레박과 움직도르래": 6.0, "손잡이와 움직도르래": 4.0, "움직도르래 틀과 고정 도르래": 4.0, "두레박과 고정 도르래": 20.0, "손잡이와 두레박": 10.0}
    bad = [(k, v) for k, v in gaps.items() if v[0] < lim[k] - 1e-9]
    rows.append(K.row("움직이는 동안 부품 사이 간격", not bad,
                      "가장 가까울 때(mm, 앞에서 본 거리): " + ", ".join(f"{k} {v[0]:.1f}" for k, v in gaps.items()) + f". 모두 한계({', '.join(f'{v:g}' for v in lim.values())}) 이상"))
    # 8. 끈 묶는 자리
    ex_wall = min(bucket_shape().exterior.distance(Point(ex, 0).buffer(EYE_R, 24).exterior) for ex in (EX_R, EX_L))
    bar_top_wall = HUB_R - EYE_R * math.sqrt(2)
    rows.append(K.row("끈 매는 자리", 2 * EYE_R >= 2.5 and BR_EYE_D >= 2.5 and bar_top_wall >= 2.0 - 1e-9 and ex_wall >= 2.0 - 1e-9 and BR_BOT - (RC_M + ROPE_D / 2) >= 6.0,
                      f"두레박 구멍 Ø{2 * EYE_R:g} 둘(구멍 둘레 벽 {ex_wall:.1f} mm)에 끈을 꿰어 매요. 틀 윗 다리 구멍 Ø{BR_EYE_D:g}: 끈 1 이 위에서 곧게 내려와 아래쪽에서 매듭 — "
                      f"매듭 자리(윗 다리 아랫면 {BR_BOT:g} ~ 끈 2 윗면 {RC_M + ROPE_D / 2:.1f}) {BR_BOT - RC_M - ROPE_D / 2:.1f} mm. 손잡이 윗 막대에 끈 2 를 감아 매요(창 폭 6 mm, 막대 4 mm)"))
    # 9. 살 두께
    walls = dict(
        고정_바퀴살=SPOKE_F[1], 고정_바퀴테=2.0, 고정_허브=HUB_F - K.TURN_D / 2, 고정_날=FLANGE,
        움직_바퀴살=SPOKE_M[1], 움직_바퀴테=2.0, 움직_허브=HUB_M - K.TURN_D / 2, 움직_날=FLANGE,
        틀_판=M_PL1 - M_PL0, 틀_윗다리=BR_TOP - BR_BOT, 틀_구멍옆=PL_NECK - BR_EYE_D / 2, 틀_구멍아래=PL_R - K.FIT_D / 2 * math.sqrt(2),
        두레박_벽=B_WALL, 두레박_바닥=B_FLOOR, 두레박_구멍둘레=HUB_R - EYE_R * math.sqrt(2))
    wmin = min(walls.values())
    wname = min(walls, key=walls.get).replace("고정_", "고정 도르래 ").replace("움직_", "움직도르래 ").replace("틀_", "움직도르래 틀 ").replace("두레박_", "두레박 ")
    pl_f = K.min_wall(sheave_front(RO_F, HUB_F, SPOKE_F))
    pl_m = K.min_wall(sheave_front(RO_M, HUB_M, SPOKE_M))
    hd_ = handle_shape()
    hd_w = min(hd_.exterior.distance(Polygon(r).exterior) for r in hd_.interiors)
    ok_w = wmin >= K.MIN_WALL and all(v is None or v >= 2.0 for v in (pl_f, pl_m)) and hd_w >= 2.0
    rows.append(K.row("살 두께 2 mm 이상", ok_w,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 고정 도르래 바퀴살 사이 {pl_f:.1f}, 움직도르래 {pl_m:.1f}, 손잡이 창 둘레 {hd_w:.1f}"))
    span = 2 * (B_RO_TOP - B_WALL)
    rows.append(K.row("받침 없이 뽑음", span <= 30.0 and G_RUN >= G_DEPTH - 1e-9,
                      f"도르래 홈 45°(벽 폭 {G_RUN} mm 가 깊이 {G_DEPTH} mm 이상), 두레박 손잡이는 다리 사이 {span:.0f} mm(30 mm 이하), 틀은 윗 다리가 바닥(꼬치 구멍은 아래 뾰족한 눈물 모양), 손잡이는 납작"))
    # 10. 축 자리, 꼬치, 쌓기
    tip = SK_F - K.BOARD_T
    fr_end = F_FRONT + 2.0
    rows.append(K.row("축 자리가 뒤판 구멍 위", K.name_of(X_F, Y_F) == HOLE_F and Y_F + RO_F <= K.BOARD_Y[1] - 1.0,
                      f"고정 도르래 축은 뒤판 {HOLE_F} 구멍 위에 있고, 위쪽 끝({Y_F + RO_F:.1f} mm)이 뒤판 위 끝({K.BOARD_Y[1]:g} mm)보다 낮아요. 움직도르래 축은 공중에 매달린 꼬치예요"))
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 밖으로 나온 길이(외팔) 60 mm 이내", tip <= 60.0 and tip - fr_end >= 1.0 and SK_F % 5 == 0 and SK_M % 5 == 0
                      and SK_M_Z0 < M_PL0 and SK_M_Z0 + SK_M > M_PF1,
                      f"고정 도르래 꼬치 {SK_F} mm: 뒤판 앞으로 {tip} mm(앞 고리 끝 {fr_end:g} + 여유 {tip - fr_end:g}). 움직도르래 꼬치 {SK_M} mm: 뒤판 앞면에서 앞으로 {SK_M_Z0:g} ~ {SK_M_Z0 + SK_M:g} mm 에 걸쳐 있고, 틀 두 판({M_PL0:g}~{M_PF1:g} mm)을 모두 지나 양쪽으로 {M_PL0 - SK_M_Z0:g} mm 씩 나와요"))
    stk = [("뒤 고리", F_REAR[0][0], F_REAR[-1][0] + F_REAR[-1][1]), ("도르래", Z_A0, Z_A1), ("앞 고리", F_FRONT, fr_end)]
    gaps_z = [stk[1][1] - stk[0][2], stk[2][1] - stk[1][2]]
    mstk = [("뒤 판", M_PL0, M_PL1), ("도르래", Z_A0, Z_A1), ("앞 판", M_PF0, M_PF1)]
    mgaps = [mstk[1][1] - mstk[0][2], mstk[2][1] - mstk[1][2]]
    rows.append(K.row("고리·도르래 앞뒤 쌓기", all(abs(g_ - GAP) < 1e-9 for g_ in gaps_z + mgaps) and abs((M_PL0 + M_PF1) / 2 - Z_G) < 1e-9,
                      "고정 도르래 축(뒤판 앞면에서 앞으로 잰 mm): " + ", ".join(f"{n} {a_:g}~{b_:g}" for n, a_, b_ in stk)
                      + " / 움직도르래 축: " + ", ".join(f"{n} {a_:g}~{b_:g}" for n, a_, b_ in mstk)
                      + f" (사이 {GAP} mm 띄움). 모든 끈이 지나는 면은 뒤판 앞면에서 {Z_G:g} mm(틀 두 판 한가운데), 두레박 구멍에서 끈이 나오는 면은 {ZR:g} mm 예요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍 Ø{K.TURN_D}(도르래), 꼭 끼는 구멍 Ø{K.FIT_D}(고리·틀 판), 꼬치 Ø{K.SKEWER_D}"))
    # 11. 동전 자리
    in_bot = 2 * (B_RO_BOT - B_WALL)
    depth = (B_RIM - B_BOT) - B_FLOOR
    gap_in = (-HUB_R) - B_RIM
    rows.append(K.row("동전 넣는 자리", in_bot >= COIN_D + 0.8 and gap_in >= 5.0 and depth / COIN_T >= N_COIN,
                      f"통 바닥 안지름 {in_bot:.0f} mm 는 100원 Ø{COIN_D:g} 에 0.8 mm 를 더한 값 이상이에요. 가로 막대 밑 틈 {gap_in:.1f} mm, 동전 {int(depth / COIN_T)}개까지 들어가요(쓰는 것 {N_COIN}개)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표(뒤판 앞면 z = 0). 이 파일의 입체가 이미 그 좌표."""
    ye, ym, yh = pose(0.0)
    groups = rope_groups(0.0)

    def rope_solid(names, r=0.9):
        ms = [tube(p, r=r, seg=12) for nm, p in groups if nm in names]
        return mf.Manifold.batch_boolean(ms, mf.OpType.Add)

    r1 = rope_solid(["끈1 두레박→고정", "끈1 고정 위", "끈1 고정→틀"])
    r2 = rope_solid(["끈2 두레박→움직", "끈2 움직 위", "끈2 자유 끝"])

    def coin(i):
        c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
        y0 = ye + B_BOT + B_FLOOR + i * COIN_T
        return c.translate((XBK, y0 + COIN_T - 0.05, Z_G))

    coins = [dict(kind="buy", label="100원 동전(추)", solid=coin(i)) for i in range(N_COIN)]
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 도르래와 두레박이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"고정 도르래 축부터 만들어요. {HOLE_F} 구멍에 {SK_F} mm 꼬치를 뒤에서 꼭 끼워요. "
                      "두꺼운 고리(4 mm) 3개와 얇은 고리(2 mm) 1개를 뒤판 앞면까지 붙여 차곡차곡 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_F, at=HOLE_F, solid=skewer_f())]
                     + [dict(kind="ring", t=int(t), solid=ring_solid(X_F, Y_F, z0, t)) for z0, t in F_REAR]),
            dict(text="고정 도르래를 꼬치에 끼우고, 꼬치 끝에 얇은 고리(2 mm) 1개를 밀어 넣어요. 고리와 도르래 사이를 0.5 mm 씩 띄워 도르래가 잘 돌게 해요.",
                 add=[dict(kind="print", file="021-sheave-fixed.stl", solid=sheave_asm(True, X_F, Y_F)),
                      dict(kind="ring", t=2, solid=ring_solid(X_F, Y_F, F_FRONT, 2.0))]),
            dict(text=f"움직도르래는 손에 들고 만들어요. 틀의 두 판 사이에 움직도르래를 넣고 {SK_M} mm 꼬치를 꽂아요. "
                      "그림처럼 뒤판 구멍에 꽂지 않고 끈에 매달려 있게 돼요.",
                 add=[dict(kind="print", file="021-bracket.stl", solid=bracket_asm(ym)),
                      dict(kind="skewer", len=SK_M, at="", solid=skewer_m(ym)),
                      dict(kind="print", file="021-sheave-move.stl", solid=sheave_asm(False, XM, ym))]),
            dict(text=f"두레박에 100원 동전 {N_COIN}개를 눕혀 넣어요. 손잡이 가로 막대 밑 틈으로 밀어 넣으면 바닥에 깔려요. 두레박은 바닥판 위에 놓아요.",
                 add=[dict(kind="print", file="021-bucket.stl", solid=bucket_asm(ye))] + coins),
            dict(text=f"끈 1({CUT1 // 10} cm)로 두레박 오른쪽 구멍과 움직도르래 틀 윗 구멍을 이어요. 두레박에서 올라가 고정 도르래 위를 넘어 내려와요. "
                      "틀 구멍에는 위에서 아래로 꿰어 아래쪽에서 매듭지어요.",
                 add=[dict(kind="buy", label=f"끈 1 ({CUT1 // 10} cm)", solid=r1)]),
            dict(text=f"끈 2({CUT2 // 10} cm)로 두레박 왼쪽 구멍과 당김 손잡이를 이어요. 두레박에서 올라가 움직도르래 위를 넘어 내려와 손잡이 윗 막대에 매요.",
                 add=[dict(kind="buy", label=f"끈 2 ({CUT2 // 10} cm)", solid=r2),
                      dict(kind="print", file="021-handle.stl", solid=handle_asm(yh))]),
            dict(text=f"손잡이를 {_PULL:.0f} mm 아래로 천천히 당겨 봐요. 두레박은 {LIFT:g} mm 올라오고 움직도르래는 {LIFT:g} mm 내려와요. 힘은 3분의 1, 당기는 거리는 3배예요.", add=[]),
        ])
