"""155 래칫 이송 장치 — 출력 부품과 대나무 꼬치.
왕복하는 미끄럼 막대가 연결봉으로 엘보 레버를 흔들고, 레버 위 팔의 폴이 네모 이 22개 바퀴를 한 왕복에 두 칸씩 돌린다.
좌표: 바퀴 축이 원점(x, y), d = 뒤판 앞면에서 앞으로. 조립할 때만 O 만큼 옮긴다."""
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity, contains_xy
from shapely import transform as shp_transform
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union

import core as K

NO = 155
NAME = "래칫 이송 장치"
MODEL = "m155"
DEG = math.pi / 180

# ═════════════════ 자리(바퀴 축이 원점인 좌표로 설계하고, 조립할 때 O 만큼 옮김) ═════════════════
AX_H = "J5"
O = K.hole(AX_H)                    # (−10, 60): 모델 (−7.5, 65)
PEG_H = ("O2", "O8", "O15")         # 받침을 붙잡는 꼬치: 멈춤 턱, 안내틀 바닥 아래쪽·위쪽
PEG = [(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]) for h in PEG_H]     # (50, −30) (50, 30) (50, 100)

# ═════════════════ 원본(kit/k155.ts 의 K155) × 50 ═════════════════
NT = 22                             # 네모 이 22개
PA = 360.0 / NT                     # 한 칸 16.36도
RT, RR = 0.72 * K.UNIT, 0.614 * K.UNIT   # 이끝 36, 이뿌리 30.7
OVER = 3.2                          # 헛걸음(도)
S2 = PA + OVER / 2                  # 레버 흔들림 한쪽 = 17.96도(모두 35.93도 = 두 칸 + 헛걸음)
ROD = 0.7 * K.UNIT                  # 연결봉 핀 사이 35
ARM = 50.0                          # 레버 두 팔(모델 44): 폴 등이 이를 타 넘을 때 안 끼이게 늘림. 판화의 옆 팔 비율(이끝의 1.38배)과 같음

# ── 바퀴 ──
RND_W = 0.5                         # 이끝 모서리 둥글림
RIM_IN = 24.5
HUB_W = 10.0
WIN_N = 5
SPOKE = 6.0
# ── 폴 ──
AF = PA * 2.25 + S2                 # 레버가 0도일 때 폴 앞면(미는 면)의 각: 레버가 끝까지 갔을 때 이골 가운데가 바로 아래(멈춤 코 자리)에 오게
NIB_R = 32.7                        # 코 끝 반지름(이골 속 3.3 mm)
NIB_W = 2.2                         # 코 끝 폭
NIB_B = 36.0                        # 코 등(물러날 때 이를 타는 면)이 반지름선에서 기운 각
SHOE = 6.0                          # 앞 이 위에 얹히는 턱(도)
HORN = (16.8, 5.0)
HORN_R = 5.0
PBOSS = 5.6
# ── 굴대·레버 ──
JD = 12.0
CLR = 0.3
BORE = JD + CLR
HUB_L = 10.0                        # 레버 허브 반지름
EYE_R = 6.5                         # 레버 팔 끝 반지름
ARM_W = 13.0
# ── 안내틀·미끄럼 막대 ──
EYE_Y = ARM * math.sin(S2 * DEG)    # 옆 팔 끝이 오르내리는 한쪽 높이
STOP_Y = EYE_Y + EYE_R              # 위·아래 멈춤 면
GX = ARM * (1 + math.cos(S2 * DEG)) / 2      # 안내틀 가운데선
SL_H = 10.0                         # 미끄럼 막대 반폭
LEG_IN = 7.1                        # 막대 아래쪽 두 다리 사이(연결봉이 지나는 홈)의 반폭
SL_C = 4.0                          # 앞 모서리를 45도로 깎은 양
SL_G = 0.3                          # 통로 틈(한쪽)
RAIL_T = 5.0
COL_T, COL_Y = 7.0, 80.0            # 통로 어귀(위쪽)의 두꺼운 옆벽과 그 시작 높이: 손잡이를 옆으로 밀 때 가장 큰 힘이 걸리는 곳
G1 = 110.0                          # 안내틀 위 끝(손잡이를 비스듬히 밀어도 안 끼이게 길게)
SL_LOW = 22.0                       # 막대 아래 끝(핀에서 아래로): 두 다리가 연결봉 양옆으로 내려와 통로에 물리는 길이를 늘림
SL_UP = 90.9                        # 막대 위 끝(핀에서 위로)
PIN_D, PIN_HOLE = 8.0, 8.4
ROD_W = 10.0
ROD_R0, ROD_R1 = 5.9, 6.7           # 연결봉 아래·위 눈 반지름
# ── 멈춤 손가락(휨 팔) ──
FG_T, FG_L = 2.3, PEG[0][0] - 7.0    # 손가락 두께, 뿌리(멈춤 턱 옆면)에서 코까지
FG_Y = -37.0                        # 손가락 윗면
NOSE_H = 1.3                        # 코가 이골에 들어가는 깊이
NOSE_F = 2.7                        # 코 꼭대기 폭(이골을 거의 채워, 손가락이 오래 눌려 조금 처져도 바퀴가 덜 놂)
NOSE_A = 40.0                       # 코 옆면 기울기(가로에서 잰 도)

# ═════════════════ 앞뒤(d = 뒤판 앞면에서 앞으로) ═════════════════
PT = 3.0                            # 받침 판
PT2 = 2.2                           # 폴 뒤를 지나는 판(기울어도 폴이 안 닿게 얇음)
PAD1 = 3.6
WZ = (3.8, 9.8)
WH1 = 11.4
PZ = (4.0, 11.2)
LZ = (11.6, 19.6)
LH1 = 33.2                          # 레버 통 앞끝
LIP_D, LIP_T = 6.6, 2.0             # 통 앞쪽 입술(고리보다 구멍이 작아야 고리가 레버를 막음)과 두께
LC1 = LH1 - LIP_T - (BORE - LIP_D) / 2   # 굵은 구멍이 끝나는 곳(여기서 45도로 좁아짐)
SH1 = LC1 - 0.2                     # 굴대 앞끝
RG = 0.2
RING_T = 2.0
RZ = (20.2, 24.2)
FLOOR = 17.3
SZ = (17.6, 29.4)
TONG = 24.4                         # 막대 아래쪽 혀(연결봉 앞)의 뒷면
SPIN0 = 17.8
RAIL1 = SZ[1] + SL_G
HAX = 23.2                          # 손잡이 꼬치 축의 높이
FZ1 = 9.8
SK_BACK = K.BOARD_T + 2.0
SK = dict(ax=50, peg1=25, peg2=20, peg3=20, pawl=20, j=20, hand=40)
PP0 = 4.0                           # 폴 꼬치 뒤끝
J0 = LZ[0]
H_DEP = 11.5


def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, max(8, n // 4))


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def _rot(g, deg):
    return affinity.rotate(g, deg, origin=(0, 0))


def _tr(g, p):
    return affinity.translate(g, p[0], p[1])


# ═════════════════ 평면 윤곽(축이 원점) ═════════════════
@lru_cache(None)
def wheel_outline():
    """네모 이 바퀴(이 0번 가운데가 0도). 이 폭 = 반 칸, 옆면은 반지름선(kit wheelOutline155 와 같음), 이끝 모서리만 둥글림"""
    pts = []
    for k in range(NT):
        c = k * PA
        pts += [pol(RR, c - PA / 4)] + [pol(RT, c + PA * f) for f in (-1 / 4, -1 / 8, 0, 1 / 8, 1 / 4)] + [pol(RR, c + PA * f) for f in (1 / 4, 3 / 8, 1 / 2, 5 / 8)]
    g = Polygon(pts)
    return g.buffer(-RND_W, 16).buffer(RND_W, 16).simplify(0.003)


@lru_cache(None)
def wheel_plan():
    ring = circ(RIM_IN).difference(circ(HUB_W))
    for k in range(WIN_N):
        a = 90 + 360 / WIN_N * k
        ring = ring.difference(LineString([(0, 0), pol(40, a)]).buffer(SPOKE / 2, cap_style=2))
    ring = ring.buffer(-1.5).buffer(1.5)
    return wheel_outline().difference(ring).difference(circ(BORE / 2)).buffer(0)


@lru_cache(None)
def pawl_outline(over=None, beta=None):
    """폴(핀이 원점, 레버 0도에서 이골에 앉은 자세)"""
    piv = (0.0, ARM)
    f0, f1 = pol(NIB_R, AF), pol(RT + 0.05, AF)
    rad = pol(1.0, AF)
    ccw = (-rad[1], rad[0])
    b0 = (f0[0] + NIB_W * ccw[0], f0[1] + NIB_W * ccw[1])
    d = pol(1.0, AF + NIB_B)
    b1 = (b0[0] + 4.8 * d[0], b0[1] + 4.8 * d[1])
    arcs = [pol(RT + 0.05, AF - SHOE * k / 8) for k in range(9)]
    s1 = pol(RT + 4.5, AF - SHOE)
    h = (piv[0] + HORN[0], piv[1] + HORN[1])
    hull = unary_union([circ(PBOSS, 128, *piv), circ(HORN_R, 96, *h), Point(s1).buffer(0.1), Polygon([f1, b1, arcs[-1]])]).convex_hull
    main = hull.difference(circ(RT + 0.6, 1024))
    nib = Polygon([f0, f1, pol(RT + 3, AF), b1, b0])
    shoe = Polygon([f1] + arcs + [s1, pol(RT + 4.5, AF)])
    g = unary_union([main, nib, shoe]).buffer(0)
    g = g.buffer(1.0).buffer(-1.0).difference(circ(RT + 0.05, 1024).difference(nib.buffer(0.001)))
    if g.geom_type != "Polygon":
        g = max(g.geoms, key=lambda q: q.area)
    # 코 끝 모서리 살짝 둥글림
    g = g.buffer(-0.35, 16).buffer(0.35, 16)
    return _tr(g, (-piv[0], -piv[1]))


def pawl_plan():
    return pawl_outline().difference(K.turn_hole()).buffer(0)


@lru_cache(None)
def lever_plan():
    u, s = (0.0, ARM), (ARM, 0.0)
    g = unary_union([circ(HUB_L), K.stadium((0, 0), u, ARM_W), K.stadium((0, 0), s, ARM_W), circ(EYE_R, 96, *u), circ(EYE_R, 96, *s)])
    g = g.buffer(6.0).buffer(-6.0)
    return g.difference(circ(BORE / 2)).difference(K.fit_hole(*u)).difference(K.fit_hole(*s)).buffer(0)


@lru_cache(None)
def rod_plan():
    """연결봉(아래 눈이 원점, 위 눈이 +y 로 ROD)"""
    g = unary_union([K.stadium((0, 0), (0, ROD), ROD_W), circ(ROD_R0), circ(ROD_R1, 128, 0, ROD)])
    return g.difference(K.turn_hole()).difference(circ(PIN_HOLE / 2, 96, 0, ROD)).buffer(0)


def nose_plan():
    h0 = FG_Y - 0.5
    top = -(RT - NOSE_H)
    w = lambda y: NOSE_F / 2 + (top - y) / math.tan(NOSE_A * DEG)
    y1 = -RT - 0.4
    return Polygon([(-w(y1), h0), (-w(y1), y1), (-NOSE_F / 2, top), (NOSE_F / 2, top), (w(y1), y1), (w(y1), h0)]).buffer(-0.3, 16).buffer(0.3, 16)


def bend(g, d):
    """손가락(뿌리 x = FG_L, 코 x = 0)이 코에서 d mm 처졌을 때의 꼴: 뿌리가 붙박인 외팔보의 처짐 곡선으로 옮김"""
    def fn(c):
        q = np.clip(FG_L - c[:, 0], 0.0, None)
        v = np.where(q <= FG_L, (3 * FG_L * q * q - q ** 3) / (2 * FG_L ** 3), 1.0 + 1.5 * (q - FG_L) / FG_L)
        return np.column_stack([c[:, 0], c[:, 1] - d * v])
    return shp_transform(g, fn)


@lru_cache(64)
def finger_plan(d100=0):
    """멈춤 손가락(d100 = 코가 내려간 양의 100배)"""
    f = box(-3.5, FG_Y - FG_T, PEG[0][0] + 0.5, FG_Y)
    g = unary_union([f, nose_plan(), box(PEG[0][0], FG_Y - 4.0, PEG[0][0] + 8.0, FG_Y + 2.0)]).buffer(0)
    return bend(g.segmentize(1.0), d100 / 100.0) if d100 else g


def stop_plan():
    return box(PEG[0][0] - 7.0, -36.0, PEG[0][0] + 8.0, -STOP_Y)


def guide_box(x0=None):
    return box(GX - SL_H - SL_G - RAIL_T if x0 is None else x0, STOP_Y, GX + SL_H + SL_G + RAIL_T, G1)


def collar():
    """통로 어귀를 두껍게 한 곳(바닥부터 앞까지)"""
    return box(GX - SL_H - SL_G - COL_T, COL_Y, GX + SL_H + SL_G + COL_T, G1)


X_LOW = 39.2                        # 안내틀 왼쪽 아래 부분의 왼쪽 면(폴이 지나는 높이)


def guide_windows():
    return unary_union([box(GX - 5.0, a, GX + 5.0, b).buffer(-1.5).buffer(1.5) for a, b in ((PEG[1][1] + 6.0, PEG[2][1] - 6.0),)])


@lru_cache(2)
def plate_plan(full=True):
    """받침 판. full=False 면 두꺼운 가운데만(폴 뒤를 지나는 띠들을 뺌)"""
    disc = circ(14.0)
    web = unary_union([circ(8.0, 64, 5.0, -3.0), box(PEG[0][0] - 7, -34.0, PEG[0][0] + 4, -24.0)]).convex_hull
    a0, a1 = 28.0, 142.0
    arc = Polygon([pol(ARM + 4.0, a0 + (a1 - a0) * k / 48) for k in range(49)] + [pol(ARM - 5.0, a1 - (a1 - a0) * k / 48) for k in range(49)])
    sp = [LineString([(0, 0), pol(ARM, a)]).buffer(4.0) for a in (138.0, 88.0)]
    lo = K.stadium((8, 4), (X_LOW + 6.5, STOP_Y + 7.5), 10.0)
    thick = unary_union([disc, web]).buffer(1.5).buffer(-1.5)
    allp = unary_union([thick, lo, guide_box(X_LOW).buffer(-1.0, join_style=2), arc.intersection(box(-60, -60, X_LOW + 3, 80)), *sp]).buffer(1.5).buffer(-1.5)
    return allp if full else thick


def rail_section(t=RAIL_T):
    """안내틀 단면((x, d) 평면, 가운데가 0): 바닥 위 두 옆벽과 45도로 안쪽으로 기운 앞 입술"""
    a = SL_H + SL_G
    zc = SZ[1] - SL_C + SL_G * (math.sqrt(2) - 1)     # 옆벽이 안쪽으로 꺾이는 높이(빗면 사이 틈도 SL_G)
    xf = a - (RAIL1 - zc)
    r = Polygon([(a, FLOOR - 1.0), (a + t, FLOOR - 1.0), (a + t, RAIL1), (xf, RAIL1), (a, zc)])
    return unary_union([r, affinity.scale(r, -1, 1, origin=(0, 0))])


def slider_section():
    return Polygon([(-SL_H, SZ[0]), (SL_H, SZ[0]), (SL_H, SZ[1] - SL_C), (SL_H - SL_C, SZ[1]), (-SL_H + SL_C, SZ[1]), (-SL_H, SZ[1] - SL_C)])


def _along_y(sec, y0, y1):
    """(x, d) 단면을 y0~y1 로 뽑은 입체(조립 좌표 x, y, d)"""
    return K.prism(sec, 0.0, y1 - y0).transform(np.array([[1.0, 0, 0, 0], [0, 0, 1.0, y0], [0, 1.0, 0, 0]]))


# ═════════════════ 입체(축이 원점, d) ═════════════════
@lru_cache(None)
def base_core():
    peg = unary_union([K.fit_hole()] + [K.fit_hole(*p) for p in PEG])
    m = K.prism(plate_plan(), 0.0, PT2) + K.prism(plate_plan(False).buffer(-0.2), 1.0, PT) + K.prism(circ(14.0), PT - 0.1, PAD1) + K.prism(circ(JD / 2), PT - 0.1, SH1)
    m = m + K.prism(stop_plan(), 0.0, LZ[1])
    # 안내틀 받침: 아래는 왼쪽을 비우고, 위로 가며 45도로 넓어짐
    xl = GX - SL_H - SL_G - RAIL_T
    z1 = FLOOR - 0.3
    z0 = z1 - (X_LOW - xl)
    sec = Polygon([(X_LOW, 0.0), (GX + SL_H + SL_G + RAIL_T, 0.0), (GX + SL_H + SL_G + RAIL_T, FLOOR), (xl, FLOOR), (xl, z1), (X_LOW, z0)])
    m = m + _along_y(unary_union([sec, affinity.translate(rail_section(), GX, 0.0)]), STOP_Y, COL_Y + 0.05)
    cw = SL_H + SL_G + COL_T
    m = m + _along_y(unary_union([box(GX - cw, 0.0, GX + cw, FLOOR), affinity.translate(rail_section(COL_T), GX, 0.0)]), COL_Y, G1)
    m = m - K.prism(guide_windows(), -1.0, FLOOR + 1.0) - K.prism(peg, -1.0, 40.0)
    return m


@lru_cache(64)
def finger_solid(d100=0):
    return K.prism(finger_plan(d100), 0.0, FZ1) - K.prism(K.fit_hole(*PEG[0]), -1.0, 40.0)


@lru_cache(None)
def base_local():
    return base_core() + finger_solid(0)


def wheel_local():
    return K.prism(wheel_plan(), *WZ) + K.prism(circ(HUB_W - 0.01).difference(circ(BORE / 2)), WZ[1] - 0.1, WH1)


def lever_local():
    m = K.prism(lever_plan().union(circ(BORE / 2 + 0.5)), *LZ) + K.prism(circ(HUB_L - 0.01), LZ[1] - 0.1, LH1)
    h, r0, r1, z0 = (BORE - LIP_D) / 2, BORE / 2, LIP_D / 2, LZ[0] - 1.0
    bore = mf.CrossSection([[(0.0, z0), (r0, z0), (r0, LC1), (r1, LC1 + h), (r1, LH1 + 1.0), (0.0, LH1 + 1.0)]]).revolve(128)
    return m - bore


def pawl_local():
    return K.prism(pawl_plan(), *PZ)


def rod_local():
    return K.prism(rod_plan(), *RZ)


@lru_cache(None)
def slider_local():
    """미끄럼 막대(핀이 원점, 위가 +y)"""
    m = _along_y(slider_section(), -SL_LOW, SL_UP)
    m = m - K.prism(box(-LEG_IN, -SL_LOW - 1, LEG_IN, ROD_R1 + 1.3), SZ[0] - 1, TONG)
    m = m + K.prism(circ(PIN_D / 2, 96), SPIN0, TONG + 0.1)
    h = mf.Manifold.cylinder(H_DEP + 1.0, K.FIT_D / 2, K.FIT_D / 2, 64).rotate((-90.0, 0.0, 0.0)).translate((0.0, SL_UP - H_DEP, HAX))
    return m - h


# ═════════════════ 움직임 흉내(실제 평면 윤곽을 움직여 닿음을 풂) ═════════════════
W0 = AF - S2 - PA / 4                # 막 밀기를 끝낸 자세의 바퀴 각(그때 이골 가운데가 바로 아래 = 멈춤 코 자리)


@lru_cache(None)
def _wheel_sim():
    return wheel_outline()


@lru_cache(None)
def _wheel_top():
    """폴이 닿을 수 있는 위쪽 이들만(흉내를 빠르게): 반지름 28 바깥, -5~125도. 한 칸 안에서만 돌리므로 늘 폴 둘레를 덮음"""
    sec = Polygon([(0, 0)] + [pol(60.0, a) for a in range(-5, 126, 5)])
    return _wheel_sim().intersection(sec).difference(circ(28.0))


@lru_cache(8192)
def _wheel_at(w1000):
    return _rot(_wheel_top(), w1000 / 1000.0)


def wheel_at(w):
    return _wheel_at(int(round((w % PA) * 1000)))


@lru_cache(2)
def _pawl_low(flip):
    """폴에서 바퀴에 닿을 수 있는 아랫부분만(흉내를 빠르게). 핀 둘레와 위쪽 뿔은 바퀴에서 늘 멂"""
    g = pawl_outline().intersection(box(-40.0, -60.0, 60.0, -9.0)).simplify(0.001)
    return affinity.scale(g, -1, 1, origin=(0, 0)) if flip else g


def pawl_low(a, lift, dx, dy, flip):
    q = pol(ARM, 90 + a)
    return _tr(_rot(_pawl_low(flip), a + (-lift if flip else lift)), (q[0] + dx, q[1] + dy))


def pawl_poly(a, lift, dx=0.0, dy=0.0, flip=False):
    """레버 각 a, 폴 들림 lift(도)일 때 폴 윤곽. flip = 뒤집어 끼운 폴(왼쪽 이를 밂). (dx, dy) = 폴 핀 놀음"""
    g = pawl_outline()
    if flip:
        g = affinity.scale(g, -1, 1, origin=(0, 0))
        lift = -lift
    q = pol(ARM, 90 + a)
    return _tr(_rot(g, a + lift), (q[0] + dx, q[1] + dy))


def _hit(a, b):
    return a.intersects(b) and a.intersection(b).area > 2e-5


def detent_curve(wheel, nose, angles, dmax=4.0):
    """바퀴가 각마다 코를 아래로 얼마나 밀어 내리나(mm). 겹치지 않는 가장 작은 내림을 0.1 씩 찾고 이분법으로 좁힘"""
    out = []
    for ang in angles:
        w = _rot(wheel, ang)
        if not _hit(w, nose):
            out.append(0.0)
            continue
        d = 0.1
        while d <= dmax and _hit(w, bend(nose, d)):
            d += 0.1
        lo, hi = d - 0.1, d
        for _ in range(12):
            m = (lo + hi) / 2
            if _hit(w, bend(nose, m)):
                lo = m
            else:
                hi = m
        out.append(hi)
    return np.array(out)


@lru_cache(None)
def detent_table():
    """한 칸(0~PA)을 0.1도 안팎으로 나눈 (각, 코 내림). 각 0 = 이골 가운데가 코 위"""
    n = 164
    xs = np.linspace(-PA / 2, PA / 2, n + 1)
    return xs, detent_curve(_wheel_sim(), nose_plan().segmentize(0.3), [W0 + x for x in xs])


CREEP = 0.3                         # 늘 휜 플라스틱이 며칠 뒤 되돌아오지 않는 몫(n136 과 같은 30퍼센트)


def detent_ds(creep=0.0):
    """코 내림 표. creep = 이끝 위에 오래 걸쳐 둔 손가락이 그 휨의 몇 배만큼 처진 채 굳은 때(코가 그만큼 낮아짐)"""
    ds = detent_table()[1]
    return np.maximum(ds - creep * ds.max(), 0.0) if creep else ds


def detent_d(x, creep=0.0):
    return float(np.interp((x + PA / 2) % PA - PA / 2, detent_table()[0], detent_ds(creep)))


@lru_cache(None)
def detent_slack(creep=0.0):
    """바퀴가 코에 안 닿고 앞뒤로 놀 수 있는 각(한쪽, 도)"""
    xs, ds = detent_table()[0], detent_ds(creep)
    z = [x for x, d in zip(xs, ds) if d < 1e-3]
    return min(z), max(z)


class Mech:
    """레버 각 a 를 조금씩 움직이며 폴(제 무게로 내려앉음)과 바퀴를 푼다. sg = +1 폴이 오른쪽(바퀴 시계 방향), −1 뒤집은 폴.
    snap=True: 멈춤 코 스프링이 바퀴를 가까운 이골로 끌어 당겨 넣음(마찰이 작은 쪽), False: 바퀴가 마찰로 그 자리에 서 있음(큰 쪽)"""

    def __init__(self, snap, flip=False, play=(0.0, 0.0), w=0.0, drag=False, creep=0.0):
        self.creep = creep
        self.sg = -1 if flip else 1
        self.flip, self.snap, self.play, self.drag = flip, snap, play, drag
        self.a, self.w, self.lift = self.sg * S2, w, 20.0
        self.bad = []
        self.settle()

    def P(self, lift=None):
        return pawl_low(self.a, self.lift if lift is None else lift, self.play[0], self.play[1], self.flip)

    def W(self, w=None):
        w = self.w if w is None else w
        return affinity.scale(wheel_at(W0 - w), -1, 1, origin=(0, 0)) if self.flip else wheel_at(W0 + w)

    def settle(self):
        """폴: 겹치면 들리고, 떠 있으면 닿을 때까지 내려앉음"""
        W = self.W()
        l0 = self.lift
        if _hit(self.P(), W):
            d, st = 0.05, 0.05
            while d < 40 and _hit(self.P(l0 + d), W):
                st = 0.05 if d < 0.3 else 0.25
                d += st
            if d >= 40:
                self.bad.append(("폴이 못 들림", self.a, self.w))
                return False
            lo, hi = l0 + d - st, l0 + d
        else:
            d = 0.25
            while d < 60 and not _hit(self.P(l0 - d), W):
                d += 0.25
            lo, hi = l0 - d, l0 - d + 0.25
        for _ in range(9):
            m = (lo + hi) / 2
            if _hit(self.P(m), W):
                lo = m
            else:
                hi = m
        self.lift = hi
        return True

    def relax(self):
        """멈춤 코가 바퀴를 가까운 이골로 끎: 앞으로는 폴 등을 밀어 올리며, 뒤로는 폴 앞면에 막힐 때까지"""
        for _ in range(200):
            d0 = detent_d(self.w, self.creep)
            if d0 < 1e-3:
                return
            st = 0.1
            fw, bw = detent_d(self.w - self.sg * st, self.creep), detent_d(self.w + self.sg * st, self.creep)
            if min(fw, bw) >= d0 - 1e-6:
                return
            s = -self.sg if fw < bw else self.sg
            w2 = self.w + s * st
            if s == self.sg and _hit(self.P(), self.W(w2)):
                return
            self.w = w2
            self.settle()

    def move(self, a):
        fwd = (a - self.a) * self.sg < 0
        self.a = a
        if fwd:
            # 폴 앞면이 이를 밀면 바퀴가 감(겹침이 없어질 때까지). 앞면이 아니라 이 위에 얹힌 것이면 폴이 들림
            # 폴이 0.2도 안에서 살짝 들려(턱이 이 위에 얹히는 몫) 풀리지 않으면 앞면이 이 옆면을 민 것: 풀릴 때까지 바퀴가 감
            l1, w0 = self.lift + 0.2, self.w
            if _hit(self.P(), self.W()) and _hit(self.P(l1), self.W()):
                lo, hi = 0.0, 0.05
                while hi < 1.5 and _hit(self.P(l1), self.W(w0 - self.sg * hi)):
                    lo, hi = hi, hi + 0.05
                if hi < 1.5:
                    for _ in range(8):
                        m = (lo + hi) / 2
                        if _hit(self.P(l1), self.W(w0 - self.sg * m)):
                            lo = m
                        else:
                            hi = m
                    self.w, self.lift = w0 - self.sg * hi, l1
        self.settle()
        if self.snap:
            self.relax()
        if self.drag and not fwd:
            # 물러나는 폴이 바퀴를 거꾸로 끌고 감: 멈춤 코가 막는 데(놀 수 있는 끝)까지
            x = ((self.w + PA / 2) % PA - PA / 2) * self.sg
            lim = detent_slack(self.creep)[1]
            if x < lim:
                self.w += self.sg * min(0.3, lim - x)
                self.settle()

    def state(self):
        return dict(a=self.a, w=self.w, lift=self.lift)


def run(n=2, snap=False, flip=False, play=(0.0, 0.0), step=0.5, lo=S2, hi=S2, w=0.0, drag=False, creep=0.0):
    """n 번 왕복. (기록, 문제 목록). 레버는 sg·hi 에서 −sg·lo 까지 갔다가 돌아옴"""
    M = Mech(snap, flip, play, w, drag, creep)
    sg = M.sg
    k = int(math.ceil((lo + hi) / step))
    log = [M.state()]
    for _ in range(n):
        for i in range(1, k + 1):
            M.move(sg * (hi - (lo + hi) * i / k))
            log.append(dict(M.state(), drive=True))
        for i in range(1, k + 1):
            M.move(sg * (-lo + (lo + hi) * i / k))
            log.append(dict(M.state(), drive=False))
    return log, M.bad, k


def per_cycle(log, k):
    ws = [log[i * 2 * k]["w"] for i in range((len(log) - 1) // (2 * k) + 1)]
    return [b - a for a, b in zip(ws, ws[1:])]


# ═════════════════ 힘 ═════════════════
MU_LIST = (0.2, 0.3, 0.5)
LOCK_NEED = 0.847                   # 0.5 의 1.4배(0.7)에 1.1 을 두 번
HAND_N = 10.0
G_ACC = 9.81e-3                     # 뉴턴 / 그램
DENS = 1.24e-3
FILL_LO, FILL_HI = 0.4, 1.0         # 속을 가장 적게 / 꽉 채웠을 때의 무게 비
E_LO, E_HI = 2000.0, 3000.0         # PLA 탄성 계수의 낮은 쪽·높은 쪽(뉴턴/제곱 mm)
LIM_LAYER, LIM_FLAT, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def pin_of(a, play=(0.0, 0.0)):
    q = pol(ARM, 90 + a)
    return (q[0] + play[0], q[1] + play[1])


def touch(P, W):
    """폴과 바퀴가 닿은 곳들: [(점, 폴이 받는 쪽 단위 법선)]. 0.03 부풀려 겹친 얇은 조각의 짧은 쪽이 법선"""
    it = P.buffer(0.03).intersection(W.buffer(0.03))
    out = []
    for g in (it.geoms if hasattr(it, "geoms") else [it]):
        if g.is_empty or g.area < 1e-4:
            continue
        c = (g.centroid.x, g.centroid.y)
        cs = list(g.minimum_rotated_rectangle.exterior.coords)
        e1, e2 = (cs[1][0] - cs[0][0], cs[1][1] - cs[0][1]), (cs[2][0] - cs[1][0], cs[2][1] - cs[1][1])
        e = e1 if math.hypot(*e1) < math.hypot(*e2) else e2
        L = math.hypot(*e)
        n = (e[0] / L, e[1] / L)
        if P.distance(Point(c[0] + n[0] * 0.4, c[1] + n[1] * 0.4)) > P.distance(Point(c[0] - n[0] * 0.4, c[1] - n[1] * 0.4)):
            n = (-n[0], -n[1])
        out.append((c, n))
    return out


@lru_cache(None)
def return_contacts(play=(0.0, 0.0), step=0.4):
    """물러날 때 폴이 이를 타고 오르는 자세들: [(레버 각, 들림, 닿는 점, 법선, 핀)] — 바퀴는 멈춤 코가 잡아 서 있음"""
    log, bad, k = run(2, False, False, play, step)
    out = []
    for i in range(3 * k + 1, 4 * k + 1):
        s0, s1 = log[i - 1], log[i]
        if s1["lift"] <= s0["lift"] + 0.02:
            continue
        P, W = pawl_poly(s1["a"], s1["lift"], *play), wheel_at(W0 + s1["w"])
        q = pin_of(s1["a"], play)
        tc = [(c, n) for c, n in touch(P, W) if _cross((c[0] - q[0], c[1] - q[1]), n) > 0.0]
        if tc:
            c, n = max(tc, key=lambda x: x[0][0])
            out.append((s1["a"], s1["lift"], c, n, q, (s1["lift"] - s0["lift"]) / (s1["a"] - s0["a"])))
    return tuple(out)


def climb_margin(row, mu):
    """폴이 들리려는 돌림힘 팔(누르는 힘 1 뉴턴에): 법선 몫 − 이와의 마찰 몫 − 폴 핀 마찰 몫. 0 이하면 끼임"""
    a, l, c, n, q, _ = row
    r = (c[0] - q[0], c[1] - q[1])
    return _cross(r, n) - mu * abs(r[0] * n[0] + r[1] * n[1]) - mu * K.SKEWER_D / 2


@lru_cache(None)
def pawl_mass():
    g = pawl_plan()
    return g.area * (PZ[1] - PZ[0]) * DENS, (g.centroid.x, g.centroid.y)


def pawl_cg_arm(a, lift):
    """폴 무게 중심이 핀에서 바퀴 쪽(오른쪽)으로 나간 거리"""
    c = pawl_mass()[1]
    t = (a + lift) * DEG
    return c[0] * math.cos(t) - c[1] * math.sin(t)


def back_drag(mu):
    """물러나는 폴이 바퀴를 거꾸로(시계 반대로) 끄는 돌림힘의 가장 큰 값(뉴턴밀리미터, 폴 속이 꽉 찬 무게)"""
    worst = 0.0
    for row in return_contacts():
        a, l, c, n, q, _ = row
        m = climb_margin(row, mu)
        if m <= 0:
            return float("inf")
        N = pawl_mass()[0] * FILL_HI * G_ACC * max(pawl_cg_arm(a, l), 0.0) / m
        r = (c[0] - q[0], c[1] - q[1])
        t = (-n[1], n[0])
        s = -1.0 if _cross(r, t) > 0 else 1.0                # 마찰은 들림을 막는 쪽
        F = (N * (n[0] + mu * s * t[0]), N * (n[1] + mu * s * t[1]))
        worst = max(worst, -_cross(c, F))
    return worst


def finger_k(E):
    """멈춤 손가락의 스프링 상수(뉴턴/mm)와 1 mm 휠 때 뿌리 응력"""
    I = FZ1 * FG_T ** 3 / 12.0
    return 3.0 * E * I / FG_L ** 3, 3.0 * E * FG_T / (2.0 * FG_L ** 2)


def detent_hold(mu, E, creep=0.0):
    """멈춤 코가 버티는 가장 큰 돌림힘: 코를 밀어 내리며 이가 넘어가려면 필요한 돌림힘(뉴턴밀리미터).
    필요한 접선 힘 = 스프링 힘 × (기울기 + 마찰) / (1 − 기울기 × 마찰), 기울기 = 바퀴가 도는 거리당 코가 내려가는 거리(입체 윤곽에서 잼)"""
    xs, ds = detent_table()[0], detent_ds(creep)
    k, _ = finger_k(E)
    best = 0.0
    for i in range(1, len(xs) - 1):
        g = abs(ds[i + 1] - ds[i - 1]) / ((xs[i + 1] - xs[i - 1]) * DEG * RT)
        if ds[i] <= 1e-3 or xs[i] < 0:
            continue
        den = 1.0 - g * mu
        if den <= 0.02:
            continue
        best = max(best, k * ds[i] * (g + mu) / den * RT)
    return best


def slide_cases():
    """미끄럼 막대의 자리들: 레버 각마다 (핀 높이, 통로와 겹친 구간, 연결봉이 기운 각)"""
    out = []
    for i in range(25):
        a = S2 - 2 * S2 * i / 24
        e = pol(ARM, a)
        dx = GX - e[0]
        py = e[1] + math.sqrt(ROD ** 2 - dx * dx)
        out.append((a, py, max(STOP_Y, py - SL_LOW), min(G1, py + SL_UP), math.degrees(math.atan2(dx, math.sqrt(ROD ** 2 - dx * dx)))))
    return out


def finger_deflected(d):
    """코가 d mm 내려간 손가락(백분의 일 mm 단위로 올림해 이와 겹치지 않게)"""
    return finger_solid(int(math.ceil((d + 0.004) * 100)) if d > 1e-3 else 0)


# ═════════════════ 미끄럼 막대가 통로에 끼이는지(3차원 힘 균형) ═════════════════
GRIP = SL_UP - H_DEP + SK["hand"] - 7.5          # 손가락이 쥐는 곳(핀에서 위로): 꼬치 끝에서 7.5 mm
ROD_DM = (RZ[0] + RZ[1]) / 2
HAND_TILT = 15.0                                 # 손이 비스듬히 미는 각(n123 의 랙과 같은 값. 거기는 두 방향, 여기는 둘레 24 방향)


def guide_contacts(y0, y1, hx, d0, d1, c):
    """막대(반폭 hx, 앞뒤 d0~d1, 앞 두 모서리를 45도로 c 만큼 깎음)가 통로 벽에 닿을 수 있는 16곳: (자리, 막대가 받는 쪽 단위 법선). 옆벽 뒤·앞, 바닥, 45도 입술을 양옆·위아래 끝마다"""
    P, N, q = [], [], math.sqrt(0.5)
    for y in (y0, y1):
        for s in (1, -1):
            P += [(s * hx, y, d0), (s * hx, y, d1 - c), (s * hx, y, d0), (s * (hx - c / 2), y, d1 - c / 2)]
            N += [(-s, 0, 0), (-s, 0, 0), (0, 0, 1), (-s * q, 0, -q)]
    return np.array(P, float), np.array(N, float)


def fit_sets(P, N, g):
    """통로 틈 g 안에서 다섯 곳이 한꺼번에 닿을 수 있는 짝들(막대가 옆·앞뒤로 밀리고 세 축으로 기우는 움직임을 풀어, 나머지 열한 곳이 벽을 안 뚫는 것만)"""
    S = np.array(list(itertools.combinations(range(len(P)), 5)))
    J = np.concatenate([N[:, [0, 2]], np.cross(P - P.mean(0), N)], 1)
    A = J[S]
    ok = np.abs(np.linalg.det(A)) > 1e-6
    S, A = S[ok], A[ok]
    q = np.linalg.solve(A, np.full((len(A), 5, 1), -g))[..., 0]
    return S[((q @ J.T) >= -g - 1e-6).all(1)]


def _wrench(p, f):
    p, f = np.asarray(p, float), np.asarray(f, float)
    return np.concatenate([f, np.cross(p, f)], -1)


@lru_cache(None)
def _slide_geo():
    """막대 자리 5곳(맨 위·맨 아래 포함)마다: 연결봉 기운 각, 레버 각, 닿는 곳, 법선, 닿는 짝"""
    out = []
    for a, py, y0, y1, th in slide_cases()[::6]:
        P, N = guide_contacts(y0 - py, y1 - py, SL_H, SZ[0], SZ[1], SL_C)
        out.append((th * DEG, a, P, N, fit_sets(P, N, SL_G)))
    return out


def _hands(dr, tilt):
    """손 힘 1 의 (자리, 방향)들: 기운 쪽 24 방향, 꼬치 끝에서 7.5 mm 와 맨 끝, 꼬치 한가운데와 네 옆면"""
    t, r = tilt * DEG, K.SKEWER_D / 2
    return np.array([_wrench((ox, y, HAX + od), (math.sin(t) * math.cos(z * DEG), dr * math.cos(t), math.sin(t) * math.sin(z * DEG)))
                     for z in (range(0, 360, 15) if tilt else (0,)) for y in (GRIP, GRIP + 7.5) for ox, od in ((0, 0), (r, 0), (-r, 0), (0, r), (0, -r))]).T


def slide_eff(mu, tilt=0.0):
    """손 힘 1 이 연결봉에 전하는 힘의 가장 작은 값과 (레버 각, 미는 쪽). 0 이하 = 끼임.
    닿는 짝마다 마찰이 다 걸린 채 힘 셋·돌림 셋의 균형을 풀어(핀 마찰 두 쪽 다), 벽이 미는 힘이 모두 0 이상인 풀이 가운데 가장 나쁜 것"""
    best = (9.0, None, None)
    for th, a, P, N, S in _slide_geo():
        for dr in (1, -1):
            W = _wrench(P, N + np.array([0.0, -dr * mu, 0.0]))
            H = _hands(dr, tilt)
            for ms in (1, -1):
                w = _wrench((0.0, 0.0, ROD_DM), (dr * math.sin(th), -dr * math.cos(th), 0.0))
                w[5] += ms * mu * PIN_D / 2
                A = np.empty((len(S), 6, 6))
                A[:, :, 0], A[:, :, 1:] = w, np.swapaxes(W[S], 1, 2)
                A = A[np.abs(np.linalg.det(A)) > 1e-7]
                X = np.linalg.solve(A, np.broadcast_to(-H, (len(A),) + H.shape))
                R = np.where((X[:, 1:, :] >= -1e-7).all(1), X[:, 0, :], np.inf).min(0)
                if not np.isfinite(R).all():
                    return (-1.0, a, dr)                      # 어떤 짝으로도 균형이 안 되면 끼인 것으로 봄
                if R.min() < best[0]:
                    best = (float(R.min()), a, dr)
    return best


def _first_bad(bad, lo, hi, n=60):
    """lo~hi 를 훑어 bad 가 처음 참이 되는 값(이분법으로 좁힘). 없으면 hi"""
    prev = lo
    for i in range(1, n + 1):
        cur = lo + (hi - lo) * i / n
        if bad(cur):
            a, b = prev, cur
            for _ in range(24):
                m = (a + b) / 2
                a, b = (a, m) if bad(m) else (m, b)
            return (a + b) / 2
        prev = cur
    return hi


def _bisect(ok, lo, hi, n=11):
    """ok 가 참에서 거짓으로 바뀌는 값(hi 도 참이면 hi)"""
    if ok(hi):
        return hi
    for _ in range(n):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if ok(m) else (lo, m)
    return lo


@lru_cache(None)
def slide_lock(tilt=0.0):
    """손을 tilt 도 비스듬히 밀 때 막대가 끼이기 시작하는 마찰 계수(3 까지 봄)"""
    return _bisect(lambda m: slide_eff(m, tilt)[0] > 0, 0.02, 3.0)


@lru_cache(None)
def tilt_lock(mu):
    """마찰 mu 에서 끼이기 시작하는 기울기(도, 24 방향 가운데 가장 나쁜 쪽)"""
    return _bisect(lambda t: slide_eff(mu, t)[0] > 0, 1.0, 70.0, 8)


def pawl_lock(play=(0.0, 0.0)):
    R = return_contacts(play)
    return _first_bad(lambda m: min(climb_margin(r, m) for r in R) <= 0, 0.05, 4.0), len(R)


@lru_cache(None)
def pawl_lock_all():
    r = 0.5
    ps = [(0.0, 0.0)] + [(r * math.cos(k * math.pi / 4), r * math.sin(k * math.pi / 4)) for k in range(8)]
    vals = {p: pawl_lock(p)[0] for p in ps}
    p = min(vals, key=vals.get)
    return vals[(0.0, 0.0)], vals[p], p


def lever_ratio(mu):
    """레버를 돌릴 때 손 쪽 돌림힘이 굴대 마찰을 이기는 여유: (막는 돌림힘에 쓰이는 몫, 폴이 바퀴를 미는 힘 / 연결봉 힘) — 가장 나쁜 자리. 굴대가 받는 힘은 두 힘의 크기 합으로 크게 봄"""
    arm = min(abs(ARM * math.cos((a - th) * DEG)) for a, _, _, _, th in slide_cases())
    rj = BORE / 2
    return (arm - mu * rj) / (RT + mu * rj)


def lever_lock():
    arm = min(abs(ARM * math.cos((a - th) * DEG)) for a, _, _, _, th in slide_cases())
    return min(arm, RR) / (BORE / 2)          # 레버(팔)와 바퀴(이) 가운데 먼저 멈추는 쪽


# ═════════════════ 무게·관성 ═════════════════
@lru_cache(None)
def masses():
    out = {k: m.volume() * DENS for k, m in (("바퀴", wheel_local()), ("레버", lever_local()), ("폴", pawl_local()), ("연결봉", rod_local()), ("미끄럼 막대", slider_local()))}
    return out


@lru_cache(None)
def coast():
    """막대가 갑자기 멈췄을 때 바퀴가 제 힘으로 더 돌아 멈춤 코를 넘어갈 빠르기(레버의 순간 각속도, 라디안/초).
    멈춤 코를 넘는 데 드는 일(스프링이 가장 무를 때, 마찰은 뺌) = 바퀴의 회전 에너지(속이 꽉 찬 무게)"""
    g = wheel_plan()
    n = 0
    J = 0.0
    x0, y0, x1, y1 = g.bounds
    st = 0.5
    X, Y = np.meshgrid(np.arange(x0, x1, st), np.arange(y0, y1, st))
    ins = contains_xy(g, X, Y)
    J = float(((X ** 2 + Y ** 2) * ins).sum()) * st * st * (WZ[1] - WZ[0]) * DENS        # g·mm2
    E = 0.5 * finger_k(E_LO)[0] * max(detent_table()[1]) ** 2 * 1e-3                       # 줄
    w = math.sqrt(2 * E / (J * 1e-9))
    return w, J, E


def pawl_drop_time():
    """폴이 이끝 높이에서 이골로 다 떨어지는 시간(초): 무게 돌림힘(마찰 0.5 를 뺌)으로 고르게 빨라진다고 봄"""
    m, c = pawl_mass()
    lift = max(s["lift"] for s in run(1)[0][1:])
    arm = min(pawl_cg_arm(s["a"], s["lift"]) for s in run(1)[0]) - 0.5 * K.SKEWER_D / 2
    g = pawl_plan()
    x0, y0, x1, y1 = g.bounds
    X, Y = np.meshgrid(np.arange(x0, x1, 0.5), np.arange(y0, y1, 0.5))
    ins = contains_xy(g, X, Y)
    k2 = float(((X ** 2 + Y ** 2) * ins).sum() / ins.sum())
    al = 9810.0 * arm / k2
    return math.sqrt(2 * lift * DEG / al), lift


# ═════════════════ 빠르기를 넣은 시간 흉내 ═════════════════
FAST = 2.0                          # 1초에 두 번 왕복(n128 의 「1초에 두 바퀴」와 같은 빠르기)


@lru_cache(None)
def lift_curve():
    """폴 들림은 (레버 각 − 바퀴 각)에만 달림(같은 축). 그 차이 0~한 칸을 0.05도마다: (들림 목록, 폴 앞면이 이에 닿는 차이 각)"""
    M = Mech(False)
    M.w = 0.0

    def L(r):
        M.a, M.lift = -S2 + r, 7.5
        M.settle()
        return M.lift
    n = int(round(PA / 0.05))
    tab = [L(PA * i / n) for i in range(n + 1)]
    lo, hi = 0.0, 3.0
    for _ in range(20):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if L(m) > 3.0 else (lo, m)
    return tab, hi


def pawl_fall(mu):
    """폴이 떨어지는 각가속도(도/초 제곱, 가장 느린 자세, 핀 마찰 mu 를 뺌)"""
    arm = min(pawl_cg_arm(s["a"], s["lift"]) for s in _run2()[0]) - mu * K.SKEWER_D / 2
    g = pawl_plan()
    x0, y0, x1, y1 = g.bounds
    X, Y = np.meshgrid(np.arange(x0, x1, 0.5), np.arange(y0, y1, 0.5))
    ins = contains_xy(g, X, Y)
    return 9810.0 * arm / float(((X ** 2 + Y ** 2) * ins).sum() / ins.sum()) / DEG


def time_sim(freq, mu, E, slam, creep=0.0, n=3, dt=1e-4):
    """레버를 1초에 freq 번 왕복시킬 때(slam: 고른 빠르기로 가다 끝에서 갑자기 멈춰 되돌아옴, 아니면 물결처럼) 바퀴 관성, 멈춤 손가락의 스프링과 마찰, 떨어지는 폴을 dt 초마다 풂.
    돌려주는 값: 왕복 끝마다 바퀴가 간 각(도, 두 칸의 배수에서 벗어난 양)"""
    tab, rf = lift_curve()
    nt = len(tab) - 1
    J = coast()[1] * 1e-6                                          # 뉴턴밀리미터·초 제곱
    k = finger_k(E)[0]
    N = 1600
    d = [detent_d(PA * i / N, creep) for i in range(N + 1)]        # 도는 쪽으로 간 각에 대한 코 내림(좌우가 같음)
    Ts = [-k * d[i] * (d[(i + 1) % N] - d[(i - 1) % N]) / (2 * PA / N * DEG) for i in range(N)]
    Tf = [mu * (k * d[i] * RT + masses()["바퀴"] * G_ACC * JD / 2) for i in range(N)]
    bd, fall, top = back_drag(mu), pawl_fall(mu), max(tab)
    T = 1.0 / freq
    w = v = 0.0                                                    # 바퀴가 도는 쪽으로 간 각(도), 빠르기(도/초)
    uL, phi, vphi = 0.0, 0.0, 0.0
    kk = int((2 * S2 - rf) // PA)                                  # 폴이 물고 있는 이
    out = []
    for i in range(1, int(round(n * T / dt)) + 1):
        ph = (i * dt / T) % 1.0
        u2 = 2 * S2 * (1 - abs(1 - 2 * ph)) if slam else S2 * (1 - math.cos(2 * math.pi * ph))
        vL, uL = (u2 - uL) / dt, u2
        # 바퀴
        j = int((w % PA) / PA * N) % N
        ts = Ts[j] - (bd if vL < 0 and phi > 0.3 else 0.0)
        if v == 0.0:
            ac = 0.0 if abs(ts) <= Tf[j] else (ts - math.copysign(Tf[j], ts)) / J
        else:
            ac = (ts - math.copysign(Tf[j], v)) / J
        v2 = v + ac / DEG * dt
        v = 0.0 if v * v2 < 0 else v2
        w += v * dt
        # 폴
        r = 2 * S2 - uL + w
        vphi -= fall * dt
        phi += vphi * dt
        face = rf + kk * PA
        if r < face:
            if phi < 0.8 * top:                                    # 폴이 이골에 들어 있음: 앞면이 이를 밂
                w += face - r
                v = max(v, vL)
                r = face
            else:
                kk -= 1
        elif r >= face + PA:
            kk += 1
        lm = tab[min(nt, int(((r % PA) / PA) * nt + 0.5))] if r > face + 0.06 else 0.0
        if phi < lm:
            phi, vphi = lm, 0.0
        if i % int(round(T / dt)) == 0:
            out.append(w - 2 * PA * round(i * dt / T))
    return out


@lru_cache(None)
def speed_table():
    """(1초에 두 번까지 가장 많이 벗어난 각, 자리, 흉내 수, 두 칸이 안 지켜지기 시작하는 왕복 수)"""
    lim = PA / 4
    worst, at, cnt = 0.0, "", 0
    for f in (1.0, FAST):
        for mu in MU_LIST:
            for E in (E_LO, E_HI):
                for slam in (False, True):
                    for cr in (0.0, CREEP):
                        e = max(abs(x) for x in time_sim(f, mu, E, slam, cr))
                        cnt += 1
                        if e > worst:
                            worst, at = e, f"1초에 {f:g}번, 마찰 {mu:g}{', 끝에서 갑자기 멈춤' if slam else ''}{', 처진 손가락' if cr else ''}"
    bad = 12.0
    for f in (3.0, 4.0, 5.0, 6.0, 8.0, 10.0):
        if any(abs(x) > lim for mu in (0.2, 0.5) for slam in (False, True) for cr in (0.0, CREEP) for x in time_sim(f, mu, E_LO, slam, cr, 3, 5e-5)):
            bad = f
            break
    return worst, at, cnt, bad


def pawl_room(freq):
    """폴이 떨어지기 시작해 앞면이 다시 이에 닿을 때까지의 시간(초, 물결처럼 왕복. 레버가 0.5도 모자라게 가고 바퀴가 끌려온 만큼 뺌)"""
    m = 2 * S2 - (lift_curve()[1] + 2 * PA) - 0.5 - detent_slack()[1]
    return 2 * math.acos(1 - m / S2) / (2 * math.pi * freq)


# ═════════════════ 응력(힘이 지나가는 길 전체) ═════════════════
def vm_peak(m, v, n_ax, inertia, area, c, kt, round_=False):
    """굽힘 m(뉴턴밀리미터)·전단 v·축 힘 n_ax(뉴턴)을 한꺼번에 받는 단면의 가장 큰 폰 미제스 응력: 단면 높이를 따라 9곳에서 잼(응력 집중 kt 는 굽힘에만)"""
    best = 0.0
    tmax = (4.0 / 3.0 if round_ else 1.5) * abs(v) / area
    for k in range(9):
        y = c * k / 8.0
        sg = kt * abs(m) * y / inertia + abs(n_ax) / area
        tau = tmax * (1.0 - (y / c) ** 2)
        best = max(best, math.sqrt(sg * sg + 3.0 * tau * tau))
    return best


def _rect(m, v, n, b, h, kt=1.0):
    """폭 b, 굽히는 쪽 높이 h 인 네모 단면"""
    return vm_peak(m, v, n, b * h ** 3 / 12.0, b * h, h / 2.0, kt)


def _round(m, v, n, d, di=0.0, kt=1.0):
    return vm_peak(m, v, n, math.pi * (d ** 4 - di ** 4) / 64.0, math.pi * (d * d - di * di) / 4.0, d / 2.0, kt, True)


def pawl_body(N, mu):
    """이를 미는 힘 N(앞면에 수직)과 마찰(두 방향)이 부리에 걸릴 때, 핀에서 부리까지 2 mm 마다 자른 폴 단면의 가장 큰 응력"""
    c = pol((NIB_R + RT) / 2, AF)
    c = (c[0], c[1] - ARM)                               # 핀이 원점
    rad = pol(1.0, AF)
    L = math.hypot(*c)
    u = (c[0] / L, c[1] / L)
    v = (-u[1], u[0])
    g = pawl_plan()
    best = 0.0
    for i in range(int(L // 2)):
        s = 2.0 * i
        cut = g.intersection(LineString([(u[0] * s + v[0] * 40 * k, u[1] * s + v[1] * 40 * k) for k in (-1, 1)]))
        h = cut.length                                   # 구멍을 지나는 곳은 두 살의 합(안쪽에 구멍이 있어 굽힘에는 더 셈)
        if h < 1.0:
            continue
        m0 = (cut.centroid.x, cut.centroid.y)
        for sg in (1, -1):
            F = (N * (-rad[1] + sg * mu * rad[0]), N * (rad[0] + sg * mu * rad[1]))
            M = _cross((c[0] - m0[0], c[1] - m0[1]), F)
            best = max(best, _rect(M, F[0] * v[0] + F[1] * v[1], F[0] * u[0] + F[1] * u[1], PZ[1] - PZ[0], h, 1.5))
    return best


@lru_cache(None)
def stress_items():
    """[(이름, 응력, 한도, 까닭)] — 마찰 0.2·0.3·0.5 와 두 방향 가운데 가장 나쁜 값.
    억지: 바퀴를 붙잡아 둔 채 손 10 뉴턴으로 막대를 밀거나(폴이 이를 밂), 막대를 당기는데 레버가 막힌 때. 연결봉 힘 = 손 힘(통로 마찰로 줄어드는 몫은 빼지 않아 크게 봄), 굴대 마찰은 폴 힘을 키우는 쪽으로 봄"""
    out = {}

    def put(nm, v, lim):
        if nm not in out or v > out[nm][0]:
            out[nm] = (v, lim)
    dsk = K.SKEWER_D
    for mu in MU_LIST:
        R = HAND_N / math.cos(max(abs(c[4]) for c in slide_cases()) * DEG)
        rj = BORE / 2
        N = R * (ARM + mu * rj) / (RR - mu * rj)            # 폴이 이뿌리 가까이를 밀 때 가장 큼
        Fn = N * math.sqrt(1 + mu * mu)
        # 미끄럼 막대: 핀(세워 뽑음), 혀(판 안쪽 굽힘), 연결봉
        a_pin = TONG - RZ[0]
        put("막대 핀 뿌리", _round(R * a_pin, R, 0, PIN_D, 0, 1.5), LIM_LAYER)
        e = (TONG + SZ[1]) / 2 - ROD_DM
        put("막대 아래 혀(앞뒤로 굽힘)", _rect(R * e + R * mu * PIN_D / 2, R * math.sin(3 * DEG), R, 2 * SL_H - SL_C, SZ[1] - TONG, 1.5), LIM_FLAT)
        put("연결봉 눈 벽", 3.0 * R / ((ROD_W - PIN_HOLE + 2 * (ROD_R1 - ROD_W / 2)) * (RZ[1] - RZ[0])), LIM_FLAT)
        put("연결봉 가는 곳(핀 마찰로 굽힘)", _rect(R * mu * PIN_D / 2, 0, R, RZ[1] - RZ[0], ROD_W), LIM_FLAT)
        # 레버 꼬치 둘, 팔
        put("연결봉 꼬치", _round(R * (RZ[1] - LZ[1]), R, 0, dsk), LIM_SK)
        put("폴 꼬치", _round(Fn * (LZ[0] - PZ[0]), Fn, 0, dsk), LIM_SK)
        for nm, F, off in (("레버 위 팔", Fn, LZ[0] - PZ[0] + 4.0), ("레버 옆 팔", R, RZ[1] - LZ[1] + 4.0)):
            b, h = LZ[1] - LZ[0], ARM_W
            s = _rect(F * (ARM - 8.0), F, F, b, h, 1.3)
            tau = F * off / (0.21 * h * b * b)              # 옆으로 벗어난 힘이 비트는 몫
            put(nm, math.sqrt(s * s + 3 * tau * tau), LIM_FLAT)
            put(nm + " 눈의 구멍 벽 누름", F / (dsk * b) * (1 + 6 * off / b), LIM_FLAT)
        # 폴 코, 바퀴 이
        put("폴 코(이를 미는 부리)", _rect(Fn * (RT - NIB_R + 0.5), Fn, 0, PZ[1] - PZ[0], NIB_W + 1.6, 1.5), LIM_FLAT)
        put("폴 몸통", pawl_body(N, mu), LIM_FLAT)
        put("바퀴 이", _rect(Fn * (RT - RR), Fn, 0, WZ[1] - WZ[0], 2 * RR * math.sin(PA / 4 * DEG), 1.5), LIM_FLAT)
        put("바퀴 살", _rect(Fn * RIM_IN / 2, Fn, Fn, WZ[1] - WZ[0], SPOKE, 1.5), LIM_FLAT)
        # 굴대 뿌리(세워 뽑음): 연결봉 힘·폴 힘·바퀴가 되미는 힘을 모두 같은 쪽으로 더해 크게 봄
        M = R * (RZ[1] - PAD1) + Fn * (PZ[1] - PAD1) + Fn * (WZ[1] - PAD1)
        put("굴대 뿌리", _round(M, R + 2 * Fn, 0, JD, K.FIT_D, 1.5), LIM_LAYER)
        # 안내틀 옆벽·입술(세워 뽑음): 손을 옆·앞·비스듬히(45도) 밀 때. 통로 어귀(위 끝, 두꺼운 벽)와 막대 아래 끝이 미는 곳(얇은 벽)을 따로 봄
        low = max(HAND_N * (py + GRIP + 7.5 - y1) / (y1 - y0) for _, py, y0, y1, _ in slide_cases())
        for tx, td in ((1, 0), (0, 1), (0.707, 0.707)):
            for nm, P1, t in (("안내틀 어귀 옆벽 뿌리", low + HAND_N, COL_T), ("안내틀 아래쪽 옆벽 뿌리", low, RAIL_T)):
                Nx, Nd = P1 * tx, P1 * td
                h1 = (SZ[1] - SL_C) - FLOOR
                hl = SZ[1] - SL_C / 2 - FLOOR
                half = Nd if tx else Nd / 2                     # 비스듬하면 한쪽 입술이 다 받는 것으로
                Mo = Nx * h1 + half * hl + half * (SL_C / 2 + t / 2)
                fr = mu * math.hypot(Nx, half)
                # 막대 모서리 한 점(닿는 길이 0)이 벽 끝을 밀 때: 외팔 판의 끝 모서리에 걸린 힘은 벽 높이만큼의 폭이 버팀
                put(nm, _rect(Mo, Nx + half, half, h1, t, 1.3) + fr / (h1 * t), LIM_LAYER)
        # 막대 아래 두 다리: 손을 옆으로 밀 때 아래 끝 모서리가 벽을 되밀어, 세워 뽑은 다리를 벌림
        lh = TONG - SZ[0]
        put("막대 아래 다리 뿌리", _rect(low * lh, low, 0, lh, SL_H - LEG_IN, 1.3) + mu * low / (lh * (SL_H - LEG_IN)), LIM_LAYER)
        # 손잡이 꼬치·구멍
        put("손잡이 꼬치", _round(HAND_N * (SK["hand"] - H_DEP), HAND_N, 0, dsk), LIM_SK)
        Lh = H_DEP
        put("손잡이 구멍 벽 누름", HAND_N / (dsk * Lh) + 6 * HAND_N * (SK["hand"] - H_DEP / 2) / (dsk * Lh * Lh), LIM_FLAT)
        Fm = HAND_N * (SK["hand"] - H_DEP / 3) / (2 * H_DEP / 3)    # 구멍 어귀에 모이는 힘
        ct = SZ[1] - HAX - K.FIT_D / 2                       # 구멍 앞 살
        put("손잡이 구멍 앞 살(층이 벌어지는 쪽)", Fm / (2 * (SL_H - SL_C / 2 - K.FIT_D / 2) * H_DEP / 2) + _rect(Fm * K.FIT_D / 8, 0, 0, H_DEP / 2, ct), LIM_LAYER)
        # 막대 몸통(높이 솟은 때 옆으로 밀림)
        put("미끄럼 막대 몸통", _rect(HAND_N * (GRIP + 7.5 - ROD_R1), HAND_N, HAND_N, SZ[1] - SZ[0] - SL_C, 2 * SL_H - K.FIT_D, 1.3), LIM_FLAT)
        # 멈춤 손가락(판 안쪽으로 휨)
        s1 = finger_k(E_HI)[1] * (FG_T + 0.1) / FG_T * max(detent_table()[1])      # 0.1 두껍게 뽑힌 판
        fr_ = detent_hold(mu, E_HI) * ((FG_T + 0.1) / FG_T) ** 3 / RT / (FZ1 * FG_T)      # 이가 코를 옆으로 미는 힘(판을 길이 쪽으로 누르거나 당김)
        put("멈춤 손가락 뿌리", 1.3 * s1 + fr_, LIM_FLAT)
    return out


# ═════════════════ 받침이 뒤판에서 들뜨지 않는지 ═════════════════
PEG_PULL = 15.0


def peg_pull_multi(poly, pegs, loads):
    """받침 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 가장 큰 값과 그 변"""
    pts = list(orient(poly.convex_hull, 1.0).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads)
    best = (fz / len(pegs) if fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(Q, float) - a, np.array(F, float)))) for Q, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(dd * dd for dd in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


@lru_cache(None)
def peg_worst():
    poly = base_contact()
    pegs = [(0.0, 0.0)] + PEG
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (.707, .707, 0), (-.707, .707, 0), (.707, 0, .707), (-.707, 0, .707), (0, .707, .707), (0, -.707, .707)]
    per = {}
    for a, py, y0, y1, th in slide_cases()[::4]:
        for dv in dirs:
            F = tuple(HAND_N * np.array(dv, float))
            per["손잡이에 손 10 뉴턴"] = max(per.get("손잡이에 손 10 뉴턴", 0.0), peg_pull_multi(poly, pegs, [((GX, py + GRIP, HAX), F)])[0])
        for mu in MU_LIST:
            N = HAND_N * (ARM + mu * BORE / 2) / (RR - mu * BORE / 2)
            for sg in (1, -1):
                for ang in range(0, 360, 30):                  # 바퀴를 붙잡은 손가락 자리
                    q = pol(RT, ang)
                    f = (sg * N * math.sin(ang * DEG), -sg * N * math.cos(ang * DEG), 0.0)
                    v = peg_pull_multi(poly, pegs, [((GX, py + GRIP, HAX), (0.0, sg * HAND_N, 0.0)), ((q[0], q[1], WZ[1]), f)])[0]
                    per["바퀴를 붙잡고 억지로"] = max(per.get("바퀴를 붙잡고 억지로", 0.0), v)
    return per


@lru_cache(None)
def base_contact():
    """받침이 뒤판에 닿는 넓이(휘는 손가락은 뺌)"""
    return unary_union([plate_plan(), stop_plan(), guide_box(X_LOW), collar()])


# ═════════════════ 조립 자세 ═════════════════
def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, ln):
    return mf.Manifold.cylinder(ln, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((x, y, d0))


def _ring(x, y, d0):
    return K.prism(circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y)), d0, d0 + RING_T)


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


AX_RING0 = LH1 + RG
J_RING0 = RZ[1] + RG


def pin_y(a):
    e = pol(ARM, a)
    dx = GX - e[0]
    return e[1] + math.sqrt(ROD ** 2 - dx * dx), math.degrees(math.atan2(dx, math.sqrt(ROD ** 2 - dx * dx)))


def statics():
    """축이 원점인 좌표의 고정 부품"""
    o = {"뒤판": _box3(K.BOARD_X[0] - O[0], K.BOARD_X[1] - O[0], K.BOARD_Y[0] - O[1], K.BOARD_Y[1] - O[1], -K.BOARD_T, 0.0),
         "바닥판": _box3(-120 - O[0], 120 - O[0], -O[1], K.BASE_TOP - O[1], -33.0, 63.0),
         "받침": base_core(), "축 꼬치": _sk(0, 0, -SK_BACK, SK["ax"]), "축 고리": _ring(0, 0, AX_RING0)}
    for h, p, k in zip(PEG_H, PEG, ("peg1", "peg2", "peg3")):
        o[f"{h} 꼬치"] = _sk(p[0], p[1], -SK_BACK, SK[k])
    return o


def dynamics(st, flip=False):
    """흉내의 한 자세 st 를 실제 입체로"""
    a, w, lift = st["a"], st["w"], st["lift"]
    e, u = pol(ARM, a), pol(ARM, 90 + a)
    py, th = pin_y(a)
    pw = pawl_local()
    if flip:
        pw = pw.mirror((1, 0, 0))
        lift = -lift
    return {"바퀴": wheel_local().rotate((0, 0, W0 + w)), "레버": lever_local().rotate((0, 0, a)),
            "폴": pw.rotate((0, 0, a + lift + (-0.01 if flip else 0.01))).translate((u[0], u[1], 0.0)),
            "폴 꼬치": _sk(u[0], u[1], PP0, SK["pawl"]), "연결봉 꼬치": _sk(e[0], e[1], J0, SK["j"]), "연결봉 고리": _ring(e[0], e[1], J_RING0),
            "연결봉": rod_local().rotate((0, 0, -th)).translate((e[0], e[1], 0.0)), "미끄럼 막대": slider_local().translate((GX, py, 0.0)),
            "손잡이 꼬치": hand_solid(py), "멈춤 손가락": finger_deflected(detent_d(w))}


def hand_solid(py):
    return mf.Manifold.cylinder(SK["hand"], K.SKEWER_D / 2, K.SKEWER_D / 2, 32).rotate((-90.0, 0.0, 0.0)).translate((GX, py + SL_UP - H_DEP, HAX))


def rest_state():
    """그림·조립 자세(원본 그림처럼 레버 0도): 막대를 올리는 가운데. 바퀴는 멈춤 코가 이골에 든 자리에 서 있음"""
    log, _, k = _run2()
    return min(log[3 * k + 1:4 * k], key=lambda s: abs(s["a"]))


@lru_cache(None)
def _run2():
    return run(2)


SKEWERS = [
    dict(len=SK["ax"], count=1, use="축 꼬치(굵은 굴대 속을 지나 뒤판에 꽂히고, 앞 고리를 받쳐요)", at=[AX_H]),
    dict(len=SK["hand"], count=1, use="손잡이(미끄럼 막대 위쪽 구멍에 위에서 꽂아요)", at=[]),
    dict(len=SK["peg1"], count=1, use="받침 아래쪽을 뒤판에 붙잡아요", at=[PEG_H[0]]),
    dict(len=SK["peg2"], count=2, use="안내틀 바닥을 뒤판에 붙잡아요", at=[PEG_H[1], PEG_H[2]]),
    dict(len=SK["pawl"], count=2, use="하나는 폴을 다는 핀, 하나는 연결봉을 잇는 핀(둘 다 레버 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []


def _flat(m):
    return m.translate((0.0, 0.0, -m.bounding_box()[2]))


def base_print():
    return base_local()


def wheel_print():
    return _flat(wheel_local())


def lever_print():
    return _flat(lever_local())


def pawl_print():
    return _flat(pawl_local())


def rod_print():
    return _flat(rod_local())


def slider_print():
    return _flat(slider_local().rotate((180.0, 0.0, 0.0)))


PARTS = [
    dict(file="155-base.stl", label="받침(판 + 굵은 굴대 + 안내틀 + 휘는 멈춤 손가락, 한 몸)", count=1, make=base_print,
         pose="뒤판에 닿는 평평한 면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="155-wheel.stl", label="톱니바퀴(네모 이 22개)", count=1, make=wheel_print, pose="이가 있는 넓은 뒷면을 바닥에 놓고 가운데 돋움이 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="155-lever.stl", label="엘보 레버(기역 자로 꺾인 두 팔 + 굴대에 끼우는 통, 한 몸)", count=1, make=lever_print, pose="팔의 뒷면을 바닥에 놓고 둥근 통이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="155-pawl.stl", label="폴(톱니를 미는 갈고리)", count=1, make=pawl_print, pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="155-rod.stl", label="연결봉(구멍 둘 난 짧은 막대)", count=1, make=rod_print, pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="155-slider.stl", label="미끄럼 막대(오르내리는 막대 + 핀, 한 몸)", count=1, make=slider_print, pose="앞면(모서리가 깎인 쪽)을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
]


# ═════════════════ 도구: 물샐틈·다리·기울임 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def bridge_span(make, dz=0.4, tol=0.45):
    """층마다 아래 층 밖으로 나온(공중에 걸친) 부분의 가장 넓은 폭(mm)과 그 높이"""
    m = make()
    zt = m.bounding_box()[5]
    worst, at, prev, z = 0.0, 0.0, None, dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    lo, hi = (lo, mid) if u.buffer(-mid).is_empty else (mid, hi)
                if 2 * lo + 2 * tol > worst:
                    worst, at = 2 * lo + 2 * tol, z
        prev = sl
        z += dz
    return worst, at


def _tilt(m, c, ax_deg, th_deg):
    """입체를 점 c=(x, y, d) 를 지나고 앞면과 나란한 ax_deg 방향 축 둘레로 기울임"""
    t = m.translate((-c[0], -c[1], -c[2])).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate(c)


def _wa(w):
    ch = w[-1]
    return w + ("과" if 0xAC00 <= ord(ch) <= 0xD7A3 and (ord(ch) - 0xAC00) % 28 else "와")


def _sk_totals():
    tot = {}
    for s_ in SKEWERS:
        tot[s_["len"]] = tot.get(s_["len"], 0) + s_["count"]
    return tot


# ═════════════════ 재기 ═════════════════
@lru_cache(None)
def backlash():
    """헛도는 양: 막대를 내리기 시작해 바퀴가 따라 돌기 시작할 때까지(위 끝에서 막대가 내려간 mm, 레버 각). 놀음이 없는 때와, 핀·구멍 틈이 모두 한쪽으로 몰린 때 더해지는 양"""
    log, _, k = run(2, step=0.1)
    s0 = log[2 * k]
    st = next(s for s in log[2 * k:3 * k + 1] if abs(s["w"] - s0["w"]) > 0.03)
    y0, y1 = pin_y(s0["a"])[0], pin_y(st["a"])[0]
    joints = (K.TURN_D - K.SKEWER_D) + (PIN_HOLE - PIN_D) + (BORE - JD) + (K.TURN_D - K.SKEWER_D)
    return y0 - y1, s0["a"] - st["a"], joints


STROKE = pin_y(S2)[0] - pin_y(-S2)[0]


@lru_cache(None)
def sim_table():
    """여러 놀음·멈춤 자리·마찰 가정에서 여섯 번 왕복: [(이름, 왕복마다 돈 각(첫 왕복 뺌), 문제, 끝에서 이골이 코에서 벗어난 각의 범위)]"""
    out = []
    r = 0.5
    plays = [(0.0, 0.0)] + [(r * math.cos(k * math.pi / 4), r * math.sin(k * math.pi / 4)) for k in range(8)]
    cases = []
    for i, p in enumerate(plays):
        if i == 0:
            cases += [(False, p, d, sn, 4) for d in (0.0, 0.5, -0.5) for sn in (False, True)] + [(True, p, d, True, 3) for d in (0.0, 0.5, -0.5)] + [(True, p, 0.0, False, 3)]
        else:
            cases += [(False, p, 0.5, True, 2), (False, p, -0.5, CREEP, 2)]
            if i % 2 == 0:
                cases += [(False, p, 0.5, False, 2), (False, p, -0.5, False, 2), (True, p, -0.5, CREEP, 2)]
    for flip, p, d, sn, n in cases:             # sn: CREEP 이면 처진 손가락. 멈춤 손가락이 바퀴를 끌어 넣고, 물러나는 폴이 바퀴를 끌고 감
        log, bad, k = run(n, bool(sn), flip, p, 0.9, S2 + d, S2 + d, 0.0, bool(sn), 0.0 if sn in (True, False) else sn)
        out.append((flip, p, d, sn, per_cycle(log, k)[1:], bad, max(s["lift"] for s in log[1:])))
    return out


# ═════════════════ 검사 ═════════════════
def row_holes():
    names = [K.name_of(*O)] + [K.name_of(p[0] + O[0], p[1] + O[1]) for p in PEG]
    return K.row(f"꼬치 자리가 모두 뒤판 구멍 위(바퀴·레버 축 {AX_H}, 받침을 붙잡는 {', '.join(PEG_H)}). 굴대·안내틀·멈춤 손가락은 받침 한 몸이라 서로 어긋나지 않음",
                 names == [AX_H] + list(PEG_H), f"{', '.join(names)}. 축 자리는 ({O[0]:g}, {O[1]:g}), 모델은 (-7.5, 65)")


def row_original():
    sl = K.D.man_slice(wheel_local(), (WZ[0] + WZ[1]) / 2)
    band = [g for g in _slices(sl.intersection(circ((RT + RR) / 2 + 0.3, 512).difference(circ((RT + RR) / 2 - 0.3, 512)))) if g.area > 0.05]
    r_out = max(math.hypot(x, y) for g in _slices(sl) for x, y in g.exterior.coords)
    log, _, k = _run2()
    turn = abs(per_cycle(log, k)[-1])
    ok = len(band) == NT and abs(r_out - 36.0) < 0.02 and abs(turn / PA - 2.0) < 0.01 and abs(2 * S2 - 35.93) < 0.02 and ROD == 35.0
    return K.row("원본과 같은 원리·부품 구성·잇수: 네모 이 22개 바퀴(이끝 36, 이뿌리 30.7), 직각 엘보 레버(바퀴와 같은 축), 왕복 막대와 연결봉 35, 한 왕복에 두 칸(입체 단면에서 이를 세고, 흉내로 한 왕복에 돈 각을 잼)",
                 ok, f"잰 잇수 {len(band)}개, 이끝 반지름 {r_out:.2f}, 레버가 흔들리는 각 {2 * S2:.2f}도(모델 35.93), 한 왕복에 {turn:.2f}도 = {turn / PA:.2f}칸. "
                 f"다르게 한 것: 레버 팔 {ARM:g}(모델 44), 막대 행정 {STROKE:.1f}(모델 27), 되돌이를 막는 멈춤 손가락을 더함")


def _sim_row(flip):
    T = [t for t in sim_table() if t[0] == flip]
    sg = 1 if flip else -1
    errs = [abs(v - sg * 2 * PA) for t in T for v in t[4]]
    bad = [t[5] for t in T if t[5]]
    who = "폴을 뒤집어 끼우면 바퀴가 반대로(시계 반대 방향) 한 왕복에 두 칸 돎" if flip else "막대를 오르내리면 바퀴가 시계 방향으로 한 왕복에 꼭 두 칸 돌고, 여러 번 왕복해도 밀려나지 않음"
    ncyc = sum(len(t[4]) for t in T)
    return K.row(who + ": 폴과 바퀴의 실제 윤곽을 닿음까지 풀어 흉내 냄. 폴 핀 놀음 0.5 mm 를 여덟 방향으로, 레버가 끝에서 멈추는 각을 0.5도 넘치거나 모자라게, 멈춤 손가락이 바퀴를 끌어당겨 넣을 때와 마찰로 서 있을 때, 물러나는 폴이 바퀴를 끌고 갈 때, 손가락이 오래 눌려 휜 양의 10분의 3만큼 처진 때(바퀴가 더 많이 끌려감)까지",
                 not bad and max(errs) < 0.05, f"{len(T)}가지, 왕복 {ncyc}번. 두 칸({2 * PA:.2f}도)에서 벗어난 각 가장 큼 {max(errs):.3f}도, 풀리지 않은 자세 {len(bad)}개, 폴이 가장 높이 들린 각 {max(t[6] for t in T):.1f}도")


def _cycle_states(flip, n=24):
    log, _, k = run(2, False, flip)
    seg = log[2 * k:4 * k]
    return [seg[int(i * len(seg) / n)] for i in range(n)]


SAME = {frozenset(("받침", "멈춤 손가락"))}        # 한 몸
PRESS = {frozenset(x) for x in (("폴 꼬치", "레버"), ("연결봉 꼬치", "레버"), ("손잡이 꼬치", "미끄럼 막대"), ("축 꼬치", "받침"), ("축 꼬치", "축 고리"), ("연결봉 꼬치", "연결봉 고리"),
                                 ("O2 꼬치", "받침"), ("O8 꼬치", "받침"), ("O15 꼬치", "받침"), ("O2 꼬치", "멈춤 손가락"))}


def _pairs(d, s):
    n = list(d)
    for i, a in enumerate(n):
        for b in n[i + 1:]:
            yield a, d[a], b, d[b]
        for b, m in s.items():
            yield a, d[a], b, m


def row_overlap():
    s0 = statics()
    worst, where, cnt = 0.0, "", 0
    for flip in (False, True):
        for st in _cycle_states(flip):
            for a, ma, b, mb in _pairs(dynamics(st, flip), s0):
                if frozenset((a, b)) in SAME:
                    continue
                v = _vol(ma, mb)
                cnt += 1
                if v > worst:
                    worst, where = v, f"{_wa(a)} {b}(레버 {st['a']:.1f}도{', 폴 뒤집음' if flip else ''})"
    n = list(s0)
    for i, a in enumerate(n):
        for b in n[i + 1:]:
            if a == "뒤판" and (b == "바닥판" or b.endswith("꼬치")):
                continue
            v = _vol(s0[a], s0[b])
            cnt += 1
            if v > worst:
                worst, where = v, f"{_wa(a)} {b}"
    return K.row("부품끼리 겹침 0: 흉내에서 나온 자세(한 왕복 24자세, 폴을 바로 끼운 때와 뒤집어 끼운 때)를 실제 입체로 세워 쌍마다 따로 잼(움직이는 부품 여섯, 꼬치 일곱, 고리 둘, 휜 멈춤 손가락, 받침, 뒤판, 바닥판). 뒤판에 꽂힌 꼬치와 뒤판, 뒤판을 끼워 세운 바닥판은 무대라서 뺌",
                 worst < 0.01, f"{cnt}쌍, 가장 큰 겹침 {worst:.4f} 세제곱 mm {where}")


TOUCH = PRESS | {frozenset(x) for x in (("뒤판", "멈춤 손가락"), ("폴", "바퀴"), ("바퀴", "멈춤 손가락"), ("바퀴", "받침"), ("레버", "받침"), ("레버", "바퀴"), ("레버", "축 고리"), ("폴", "폴 꼬치"), ("연결봉", "연결봉 꼬치"), ("연결봉", "연결봉 고리"),
                                        ("연결봉", "미끄럼 막대"), ("미끄럼 막대", "받침"), ("바퀴", "축 꼬치"), ("레버", "축 꼬치"))}


def row_gaps():
    s0 = statics()
    tight = {}
    for flip in (False, True):
        for st in _cycle_states(flip, 12):
            for a, ma, b, mb in _pairs(dynamics(st, flip), s0):
                key = frozenset((a, b))
                if key in SAME:
                    continue
                # 레버가 끝에서 멈춤 면에 닿는 자세는 뺌(일부러 닿음)
                if key == frozenset(("레버", "받침")) and abs(abs(st["a"]) - S2) < 1.0:
                    continue
                tight[key] = min(tight.get(key, 9.0), float(ma.min_gap(mb, 5.0)))
    bad = {tuple(sorted(k)): round(v, 2) for k, v in tight.items() if v < 0.3 and k not in TOUCH}
    free = sorted((v, tuple(sorted(k))) for k, v in tight.items() if k not in TOUCH)
    need = {("레버", "축 고리"): 0.15, ("연결봉", "연결봉 고리"): 0.15, ("바퀴", "받침"): 0.1, ("레버", "받침"): 0.1, ("미끄럼 막대", "받침"): 0.25, ("연결봉", "미끄럼 막대"): 0.15}
    low = {k: round(tight[frozenset(k)], 3) for k, v in need.items() if tight.get(frozenset(k), 9.0) < v}
    return K.row("닿으면 안 되는 부품 사이가 0.3 mm 이상(두 방향, 12자세씩, 실제 입체 사이 거리). 헐겁게 끼우는 곳(굴대, 통로, 핀, 고리)도 틈이 닫혀 있지 않음",
                 not bad and not low, (f"좁은 쌍 {bad}{low}. " if bad or low else "좁은 쌍 없음. ") + "가장 가까운 쌍: " + ", ".join(f"{a}-{b} {v:.2f}" for v, (a, b) in free[:6])
                 + " mm. 헐거운 곳: " + ", ".join(f"{a}-{b} {tight.get(frozenset((a, b)), 9.0):.2f}" for a, b in need) + " mm")


def tilt_angles():
    """구멍 틈 때문에 기울 수 있는 각(도): 바퀴는 앞뒤 놀음과 닿는 면 반지름(뒤 14, 앞 10)이, 연결봉은 위 끝이 통로 바닥에 기대는 것이 먼저 막음"""
    slack = LZ[0] - PAD1 - (WH1 - WZ[0]) + RG
    return {"바퀴": min(math.degrees((BORE - JD) / (WH1 - WZ[0])), math.degrees(slack / 24.0)), "레버": math.degrees((BORE - JD) / (SH1 - LZ[0])),
            "폴": math.degrees((K.TURN_D - K.SKEWER_D) / (PZ[1] - PZ[0])), "연결봉": min(math.degrees((K.TURN_D - K.SKEWER_D) / (RZ[1] - RZ[0])), math.degrees(math.atan((RZ[0] - FLOOR - 0.1) / (ROD + ROD_R1))))}


def row_tilt():
    s0 = statics()
    th = tilt_angles()
    worst, where, cnt = 0.0, "", 0
    for st in _cycle_states(False, 8):
        d = dynamics(st)
        u, e = pol(ARM, 90 + st["a"]), pol(ARM, st["a"])
        grp = {"바퀴": (["바퀴"], (0.0, 0.0, (WZ[0] + WH1) / 2), ("레버", "받침", "폴", "멈춤 손가락", "축 꼬치")),
               "레버": (["레버", "폴 꼬치", "연결봉 꼬치", "연결봉 고리"], (0.0, 0.0, (LZ[0] + LH1) / 2), ("축 고리", "받침", "축 꼬치", "폴", "연결봉")),
               "폴": (["폴"], (u[0], u[1], (PZ[0] + PZ[1]) / 2), ("바퀴", "폴 꼬치", "레버")),
               "연결봉": (["연결봉"], (e[0], e[1], (RZ[0] + RZ[1]) / 2), ("연결봉 꼬치", "미끄럼 막대", "연결봉 고리"))}
        for nm, (grpn, c, skip) in grp.items():
            for axd in (0.0, 45.0, 90.0, 135.0):
                for sg in (1, -1):
                    for g in grpn:
                        t = _tilt(d[g], c, axd, sg * th[nm])
                        for b, m in list(d.items()) + list(s0.items()):
                            if b in grpn or b in skip or b == "뒤판" and g in ("폴 꼬치",):
                                continue
                            v = _vol(t, m)
                            cnt += 1
                            if v > worst:
                                worst, where = v, f"{_wa(g)} {b}(레버 {st['a']:.0f}도)"
    # 판끼리 스치는 곳: 기운 만큼 앞뒤로 벌어져 있는지(테두리에서 앞뒤로 움직이는 양과 남는 틈)
    rim = math.radians(th["바퀴"]) * (RT - 10.0)
    end = math.radians(th["레버"]) * (ARM + EYE_R)
    left = {"바퀴 테두리와 레버 팔": LZ[0] - WZ[1] - rim - RG, "바퀴 테두리와 받침 판": WZ[0] - PT - math.radians(th["바퀴"]) * (RT - 14.0),
            "폴과 받침 판(레버와 함께 기울 때)": PZ[0] - PT2 - math.radians(th["레버"]) * ARM}
    nib = math.radians(th["폴"]) * 25.0
    keep = min(WZ[1] - (PZ[0] + nib + LZ[0] - PZ[1]), PZ[1] - nib - (PZ[0] - PT2) - WZ[0])
    return K.row("구멍 틈만큼 기울어도 걸리지 않음: 바퀴·레버(꼬치·고리와 함께)·폴·연결봉을 실제로 여덟 방향으로 기울여(8자세) 이웃 부품과 겹치는지 재고, 나란한 판 사이에 남는 틈과 폴이 기운 때 이와 겹친 두께가 3 mm 이상인지 봄",
                 worst < 0.01 and min(left.values()) > 0.0 and keep >= 3.0,
                 f"{cnt}쌍, 겹친 부피 가장 큼 {worst:.4f} 세제곱 mm {where}. 기우는 각: " + ", ".join(f"{k} {v:.2f}도" for k, v in th.items())
                 + ". 남는 틈: " + ", ".join(f"{k} {v:.2f}" for k, v in left.items()) + f" mm. 폴이 가장 기울고 앞뒤로 밀린 때도 이와 겹친 두께 {keep:.1f} mm")


def row_lock():
    p0, p1, at = pawl_lock_all()
    sl, st, lv = slide_lock(), slide_lock(HAND_TILT), lever_lock()
    grad = max(abs(b - a) for a, b in zip(detent_table()[1], detent_table()[1][1:])) / ((detent_table()[0][1] - detent_table()[0][0]) * DEG * RT)
    dt = 1.0 / grad
    return K.row(f"끼이지 않음: 물러나는 폴이 이를 타 넘는 곳(이와의 마찰과 폴 핀 마찰을 같은 값으로), 미끄럼 막대가 통로를 오르내리는 곳(손을 곧게, 그리고 {HAND_TILT:g}도 비스듬히 둘레 24 방향으로, 꼬치 맨 끝까지 밀 때. 옆벽·바닥·45도 입술·핀 마찰, 힘 셋과 돌림 셋의 균형, 통로 틈 안에서 함께 닿을 수 있는 다섯 곳의 모든 짝, 두 방향, 막대 자리 5곳), 레버와 바퀴의 굴대, 이가 멈춤 손가락을 밀어 내리는 곳이 끼이기 시작하는 마찰 계수가 모두 {LOCK_NEED} 이상",
                 min(p1, sl, st, lv, dt) >= LOCK_NEED,
                 f"폴 {p0:.3f}(폴 핀 놀음 0.5 mm 를 여덟 방향으로 몰아 가장 나쁜 값 {p1:.3f}), 미끄럼 막대 곧게 밀 때 {sl:.2f}·{HAND_TILT:g}도 비스듬히 밀 때 {st:.3f}, 굴대 {lv:.1f}, 멈춤 손가락 {dt:.2f}. "
                 f"닿는 짝 {sum(len(g[4]) for g in _slide_geo())}가지. 마찰 0.5 에서 손 힘은 막는 힘의 곧게 {1 / slide_eff(0.5)[0]:.2f}배, 비스듬히 {1 / slide_eff(0.5, HAND_TILT)[0]:.2f}배. 끼이기 시작하는 기울기는 "
                 + ", ".join(f"마찰 {m:g} 에서 {tilt_lock(m):.0f}도" for m in MU_LIST))


def row_weight():
    log = run(2)[0]
    rat = {m: min(pawl_cg_arm(s["a"], s["lift"]) for s in log) / (m * K.SKEWER_D / 2) for m in MU_LIST + (0.77,)}
    t, lift = pawl_drop_time()
    room = pawl_room(FAST)
    return K.row("폴은 원본처럼 제 무게로만 톱니에 내려앉음(되돌리는 스프링 없음): 모든 자세에서 무게 돌림힘이 폴 핀 마찰 돌림힘의 5배 이상(폴의 실제 무게 중심으로 셈), 떨어지는 데 걸리는 시간이 1초에 두 번 왕복할 때 폴이 떨어지기 시작해 앞면이 다시 이에 닿기까지의 시간(흉내에서 잰 각으로 셈)의 절반 아래",
                 min(rat.values()) >= 5.0 and t < room / 2, "무게 대 마찰: " + ", ".join(f"마찰 {m:g} 에서 {v:.1f}배" for m, v in rat.items())
                 + f". 폴 무게 {pawl_mass()[0]:.1f} g(속이 꽉 찬 때, 비율은 무게와 상관없음), 들린 {lift:.1f}도를 떨어지는 시간 {t:.3f}초, 떨어질 수 있는 시간 {room:.3f}초")


def row_detent():
    res = {m: (back_drag(m), detent_hold(m, E_LO, CREEP)) for m in MU_LIST + (0.77,)}
    ms = masses()
    g = 9.81e-3
    # 손을 놓았을 때 막대·연결봉·꼬치 무게가 레버를 돌려 폴로 바퀴를 미는 돌림힘
    skg = 0.7e-3 * math.pi / 4 * K.SKEWER_D ** 2 * (SK["hand"] + SK["j"])
    drop = ((ms["미끄럼 막대"] + ms["연결봉"] + skg) * ARM + ms["레버"] * 0.5 * ARM * 0.5) * g
    w, J, E = coast()
    wlim = S2 * DEG * 2 * math.pi * FAST   # 1초에 두 번 물결처럼 왕복할 때 레버의 가장 빠른 각속도
    hand = detent_hold(0.5, E_HI) / RR / lever_ratio(0.5) / slide_eff(0.5)[0]
    sp, at, cnt, bad = speed_table()
    return K.row("멈춤 손가락이 바퀴를 붙잡음: 물러나는 폴이 거꾸로 끄는 돌림힘의 5배 이상을 버팀(마찰 0.2·0.3·0.5·0.77 을 두 곳에 같이, 스프링이 가장 무를 때, 폴이 가장 무거울 때, 이끝에 걸친 채 오래 두어 손가락이 휜 양의 10분의 3만큼 처진 뒤에도). 1초에 두 번 왕복해도 바퀴가 제 힘으로 더 돌지 않아 한 왕복에 꼭 두 칸: 바퀴 관성·손가락 스프링·마찰·떨어지는 폴을 만분의 1초마다 푼 시간 흉내에서 왕복 끝마다 두 칸의 배수에서 4분의 1 칸 안(다음 왕복이 바로잡음)",
                 all(h >= 5 * d for d, h in res.values()) and (wlim / w) ** 2 < 0.2 and sp < PA / 4 and bad > FAST,
                 ", ".join(f"마찰 {m:g}: 끄는 {d:.1f}, 버티는 {h:.0f}({h / d:.0f}배)" for m, (d, h) in res.items()) + f" 뉴턴밀리미터. 손을 놓으면 막대 무게가 바퀴를 미는 돌림힘 {drop:.1f}(마찰 0.2 에서 버티는 힘 {res[0.2][1]:.0f} 보다 작아 멈춤). "
                 f"시간 흉내 {cnt}가지(1초에 한 번·두 번, 마찰 0.2·0.3·0.5, 무른·단단한 손가락, 물결처럼·끝에서 갑자기 멈춤, 처진 손가락)에서 가장 많이 벗어난 각 {sp:.2f}도({at}). {'1초에 10번 왕복까지도 지켜짐' if bad > 11 else f'1초에 {bad:g}번 왕복하면 어긋나기 시작'}. 가장 빠를 때 바퀴의 회전 에너지는 손가락을 넘는 데 드는 일의 {(wlim / w) ** 2:.2f}배. 손가락을 넘기며 막대를 미는 손 힘 가장 커서 약 {hand:.1f} 뉴턴(마찰 0.5)")


def row_backlash():
    mm, deg, j = backlash()
    return K.row("헛도는 양을 재어 글에 적음: 막대를 내리기 시작해 바퀴가 따라 돌 때까지 막대가 헛가는 길이(흉내에서 잼)가 막대가 오가는 길이의 5분의 1 아래(남는 길이로 두 칸을 밂)",
                 mm + j < STROKE / 5 and f"{mm:.1f} mm" in GUIDE["simplify"][2], f"헛가는 길이 {mm:.2f} mm(레버 {deg:.2f}도), 오가는 길이 {STROKE:.1f} mm. 핀과 구멍의 틈이 모두 한쪽으로 몰리면 {j:.1f} mm 까지 더 늘어남(이때도 두 칸씩 도는 것은 놀음 흉내에서 봄)")


def row_stress():
    it = stress_items()
    return K.row("힘이 지나가는 길 전체가 버팀: 바퀴를 붙잡아 둔 채 손 10 뉴턴으로 막대를 밀고 당길 때, 손잡이 꼬치 맨 끝을 옆·앞·비스듬히 10 뉴턴으로 밀 때(바퀴 이끝을 10 뉴턴으로 거꾸로 돌리면 폴이 받는 힘은 이보다 작음. 마찰 0.2·0.3·0.5 가운데 가장 나쁜 값). 한도는 층 사이로 벌어지는 곳 9.09, 층과 나란히 굽는 곳 13.6, 꼬치 31.8",
                 all(v < l for v, l in it.values()), ", ".join(f"{k} {v:.1f}/{l:.1f}".replace("/", "(한도 ") + ")" for k, (v, l) in it.items()) + " — 모두 1 제곱밀리미터당 뉴턴")


def row_peg():
    per = peg_worst()
    return K.row(f"받침이 뒤판에서 들뜨지 않음: 받침 둘레의 어느 변을 축으로 들리려 해도 꼬치 하나가 받는 뽑는 힘이 {PEG_PULL / 1.1:.1f} 뉴턴 아래(손잡이에 손 10 뉴턴을 12 방향, 앞으로 당기기 포함, 막대 자리 7곳. 바퀴를 12자리에서 붙잡고 억지로 두 방향)",
                 max(per.values()) < PEG_PULL / 1.1, f"꼬치 넷({AX_H}, {', '.join(PEG_H)}). 가장 큰 뽑는 힘: " + ", ".join(f"{k} {v:.1f}" for k, v in per.items()) + " 뉴턴")


FINGER_D, FINGER_LEN, FINGER_GAP = 16.0, 15.0, 13.2
PINCH_LIM = 35.0 / 1.1


def pinch_table():
    """닫히는 틈마다 (가장 벌어진 틈, 손가락이 눌려 틈이 12 mm 가 된 때 누르는 힘): 손 10 뉴턴이 레버를 돌리는 돌림힘을 그 자리까지의 팔로 나눔"""
    T = HAND_N * ARM
    side = lever_plan().intersection(box(30.0, -30.0, 70.0, 30.0))
    gb = guide_box(X_LOW).union(collar())
    sp = stop_plan()
    out = {}

    def scan(nm, mov, fix, states, lever=True):
        gmax, F = 0.0, 0.0
        for st in states:
            g = mov(st)
            d = g.distance(fix)
            gmax = max(gmax, d)
            if d <= 0:
                continue
            p, q = nearest_points(g, fix)
            if 11.0 <= d <= 13.0:
                n = ((q.x - p.x) / d, (q.y - p.y) / d)
                F = max(F, T / max(abs(_cross((p.x, p.y), n)), 1e-6))
        out[nm] = (gmax, F)
    angs = [dict(a=S2 - 2 * S2 * i / 72) for i in range(73)]
    scan("레버 옆 팔과 안내틀 아랫면", lambda s: _rot(side, s["a"]), gb, angs)
    scan("레버 옆 팔과 멈춤 턱", lambda s: _rot(side, s["a"]), sp, angs)
    log, _, k = _run2()
    scan("폴과 안내틀 왼쪽 면", lambda s: pawl_poly(s["a"], s["lift"]), gb, log[2 * k:4 * k])
    out["도는 바퀴 이와 멈춤 턱"] = (sp.distance(circ(RT, 256)), T / RR)
    return out


def row_pinch():
    t = pinch_table()
    top = pin_y(-S2)[0] + SL_UP - G1
    ok = all(f < PINCH_LIM for _, f in t.values()) and top > 0
    return K.row(f"손가락 끼임(지름 16 mm 손가락이 눌려 틈이 12 mm 가 될 때, 손 10 뉴턴): 닫히는 틈마다 누르는 힘이 {PINCH_LIM:.1f} 뉴턴 아래(아파지기 시작하는 140 뉴턴의 4분의 1을 1.1로 나눔). 막대 위 끝은 가장 낮을 때도 안내틀 위로 나와 있어 손잡이와 안내틀 사이가 닫히지 않음",
                 ok, ", ".join(f"{k}: 가장 벌어져 {g:.0f} mm, 누르는 힘 {f:.0f} 뉴턴" for k, (g, f) in t.items()) + f". 막대 위 끝이 안내틀 위로 {top:.2f} mm")


def row_handle():
    s0 = statics()
    hg, near = 9e9, ""
    for flip in (False, True):
        for st in _cycle_states(flip, 16):
            d = dynamics(st, flip)
            py = pin_y(st["a"])[0]
            y1 = py + SL_UP - H_DEP + SK["hand"]
            fg = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 64).rotate((-90.0, 0.0, 0.0)).translate((GX, y1 - FINGER_LEN, HAX))
            for b, m in list(d.items()) + list(s0.items()):
                if b == "손잡이 꼬치":
                    continue
                v = float(fg.min_gap(m, 40.0))
                if v < hg:
                    hg, near = v, b
    out = SK["hand"] - H_DEP
    return K.row(f"손잡이: 꼬치가 막대 구멍에 8 mm 이상 물리고, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 꽂힌 막대·안내틀·뒤판까지 모든 것에서 {FINGER_GAP} mm 이상(두 방향 16자세씩), 밖으로 나온 길이 60 mm 이하, 축에서 18 mm 이상",
                 H_DEP >= 8.0 and hg >= FINGER_GAP and out <= 60.0 and GX >= 18.0, f"물림 {H_DEP:g} mm, 나온 길이 {out:g} mm, 손가락에서 가장 가까운 것은 {near} {hg:.2f} mm, 축에서 {GX:.1f} mm, 손잡이가 오르내리는 길이 {STROKE:.1f} mm")


def row_stack():
    front = {"축 꼬치": SK["ax"] - SK_BACK, "연결봉 꼬치": J0 + SK["j"], "폴 꼬치": PP0 + SK["pawl"], "O2 꼬치": SK["peg1"] - SK_BACK, "O8·O15 꼬치": SK["peg2"] - SK_BACK}
    prot = {"축 꼬치": front["축 꼬치"] - AX_RING0 - RING_T, "연결봉 꼬치": front["연결봉 꼬치"] - J_RING0 - RING_T}
    pawl_out = front["폴 꼬치"] - LZ[1]
    ok = all(4.5 <= v <= 9.0 for v in prot.values()) and max(list(front.values()) + [SZ[1]]) <= 60.0 and pawl_out >= 4.0 and K.RING_OD - LIP_D >= 3.0 and K.RING_OD - K.TURN_D >= 3.0 and front["O2 꼬치"] <= LZ[1] + 1e-9 and front["O8·O15 꼬치"] <= FLOOR
    return K.row("앞뒤 쌓기: 뒤에서 앞으로 받침 판, 바퀴와 폴, 레버, 연결봉, 미끄럼 막대 혀. 꼬치가 고리 앞으로 4.5~9 mm 나오고, 받침을 붙잡는 꼬치는 받침 속에 묻히며, 꼬치 앞끝은 뒤판에서 60 mm 안. 고리가 막는 구멍보다 3 mm 넘게 커서 레버와 연결봉이 빠지지 않음",
                 ok, f"받침 0~{PT:g}(폴 뒤는 {PT2:g}), 바퀴 {WZ[0]:g}~{WZ[1]:g}(가운데 돋움 ~{WH1:g}), 폴 {PZ[0]:g}~{PZ[1]:g}, 레버 {LZ[0]:g}~{LZ[1]:g}(통 ~{LH1:g}), 연결봉 {RZ[0]:g}~{RZ[1]:g}, 막대 {SZ[0]:g}~{SZ[1]:g}. 앞끝: "
                 + ", ".join(f"{k} {v:g}" for k, v in front.items()) + ". 고리 앞으로 " + ", ".join(f"{k} {v:.1f}" for k, v in prot.items()) + f". 폴 꼬치는 레버 앞으로 {pawl_out:.1f} mm 나와 손으로 뽑을 수 있음. 고리 바깥 지름 {K.RING_OD:g}, 레버 통 앞 구멍 {LIP_D:g}, 연결봉 구멍 {K.TURN_D:g}")


def row_path():
    """조립 순서대로 넣는 길을 입체로: 이미 놓인 것과 겹치는지"""
    st = rest_state()
    d, s0 = dynamics(st), statics()
    placed = [s0[k] for k in ("받침", "축 꼬치", "O2 꼬치", "O8 꼬치", "O15 꼬치")] + [finger_solid(0)]
    q = {}
    fr = [(0, 0, z) for z in (45.0, 30.0, 20.0, 12.0, 8.0, 5.0, 3.0, 1.5, 0.5, 0.0)]
    order = [("바퀴", ["바퀴"], fr), ("레버와 폴", ["레버", "폴", "폴 꼬치"], fr), ("축 고리", ["축 고리"], fr),
             ("연결봉과 막대", ["연결봉", "미끄럼 막대"], [(0, y, 0) for y in (110.0, 90.0, 75.0, 60.0, 50.0, 40.0, 30.0, 20.0, 12.0, 6.0, 3.0, 1.0, 0.0)]),
             ("연결봉 꼬치", ["연결봉 꼬치"], fr), ("연결봉 고리", ["연결봉 고리"], fr), ("손잡이", ["손잡이 꼬치"], [(0, y, 0) for y in (40.0, 25.0, 12.0, 5.0, 0.0)])]
    allm = {**s0, **d}
    # 연결봉은 막대와 나란히(곧게) 세워 통로로 내려보낸 뒤 레버 구멍에 맞춤
    e = pol(ARM, st["a"])
    py, th = pin_y(st["a"])
    straight = rod_local().translate((GX, py - ROD, 0.0))
    for nm, items, way in order:
        v = 0.0
        for it in items:
            for w in way:
                m = straight if it == "연결봉" and w != (0, 0.0, 0) else allm[it]
                v = max([v] + [_vol(m.translate(w), o) for o in placed])
        q[nm] = v
        placed += [allm[i] for i in items]
    # 연결봉을 막대 핀에 거는 길(막대 뒤쪽에서)
    q["핀에 연결봉 걸기"] = max(_vol(rod_local().translate((0, -ROD, -z)), slider_local()) for z in (20.0, 10.0, 6.0, 3.0, 1.0, 0.0))
    # 폴 뒤집기: 꼬치를 앞으로 뽑는 길
    q["폴 꼬치 뽑기"] = max(_vol(d["폴 꼬치"].translate((0, 0, z)), m) for z in (0.0, 5.0, 10.0, 20.0, 30.0) for k, m in allm.items() if k not in ("폴 꼬치",))
    return K.row("조립 순서가 입체 경로로 됨: 받침과 꼬치 넷, 바퀴(앞에서), 레버에 단 폴(앞에서), 고리, 연결봉을 건 미끄럼 막대(안내틀 위에서 아래로), 연결봉 꼬치(앞에서)와 고리, 손잡이(위에서). 폴을 뒤집을 때 폴 꼬치가 앞으로 뽑히는 길도 봄",
                 max(q.values()) < 0.01, "길을 따라 겹친 부피: " + ", ".join(f"{k} {v:.3f}" for k, v in q.items()) + " 세제곱 mm")


def plans_for_wall():
    return {"받침 판": base_contact().difference(unary_union([K.fit_hole()] + [K.fit_hole(*p) for p in PEG])), "멈춤 손가락": finger_plan().difference(K.fit_hole(*PEG[0])), "바퀴": wheel_plan(), "레버": lever_plan(), "폴": pawl_plan(), "연결봉": rod_plan(),
            "막대 단면": slider_section().difference(box(-K.FIT_D / 2, HAX - K.FIT_D / 2, K.FIT_D / 2, HAX + K.FIT_D / 2)), "안내틀 단면": unary_union([rail_section(), box(-SL_H - SL_G - RAIL_T, FLOOR - 5.0, SL_H + SL_G + RAIL_T, FLOOR)])}


def thinnest(g):
    """가장 얇은 살(mm): 구멍 없는 모양은 깎았다 되살릴 때 넓이를 1 제곱 mm 넘게 잃기 시작하는 두께로 잼"""
    v = K.min_wall(g)
    if v is not None:
        return v
    lo, hi = 0.5, 20.0
    for _ in range(20):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if K.D.thin_area(g, m) < 1.0 else (lo, m)
    return lo


def row_wall():
    pl = plans_for_wall()
    thin = {k: K.D.thin_area(v, 2.0) for k, v in pl.items()}
    wm = {k: thinnest(v) for k, v in pl.items()}
    wl = {"굴대 벽": (JD - K.FIT_D) / 2, "바퀴 가운데 벽": HUB_W - BORE / 2, "레버 통 벽": HUB_L - BORE / 2, "레버 팔 끝 벽": EYE_R - K.FIT_D / 2, "받침 판 두께": PT, "받침 얇은 띠 두께": PT2, "연결봉 아래 눈 벽": ROD_R0 - K.TURN_D / 2,
          "연결봉 위 눈 벽": ROD_R1 - PIN_HOLE / 2, "막대 혀 두께": SZ[1] - TONG, "막대 아래 다리": SL_H - LEG_IN, "레버 통 앞 입술": LIP_T, "막대 손잡이 구멍 앞 살": SZ[1] - HAX - K.FIT_D / 2, "멈춤 손가락": FG_T}
    return K.row("살 두께 2 mm 이상(예외 없음): 평면·단면에서 가장 얇은 살과 구멍 둘레 벽", min(wl.values()) >= 2.0 - 1e-9 and min(wm.values()) >= 2.0 - 1e-6 and max(thin.values()) < 1.0,
                 ", ".join(f"{k} {v:.1f}" for k, v in wl.items()) + " mm. 가장 얇은 살 " + ", ".join(f"{k} {v:.1f}" for k, v in wm.items()) + ". 2 mm 보다 얇은 곳의 넓이(제곱 mm) " + ", ".join(f"{k} {v:.2f}" for k, v in thin.items()))


def row_stl():
    wt, sz, br, one = {}, {}, {}, {}
    for p in PARTS:
        k = p["label"].split("(")[0]
        m = p["make"]()
        bb = m.bounding_box()
        wt[k], sz[k], one[k] = _watertight(m), (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2]), len(m.decompose())
        br[k] = bridge_span(p["make"])
    return [K.row("STL 이 물샐틈없음(저장했다 다시 읽어 봄), 한 덩어리, 256 mm 출력판 안, 바닥 높이 0", all(wt.values()) and all(v == 1 for v in one.values()) and all(a <= K.BED - 6 and abs(b) < 1e-6 for a, b in sz.values()),
                  ", ".join(f"{k} {'예' if v else '아니오'}({sz[k][0]:.0f} mm, 덩어리 {one[k]})" for k, v in wt.items())),
            K.row("서포트 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(0.4 mm 마다 잘라 잼)", all(v[0] <= 10.0 for v in br.values()),
                  ", ".join(f"{k} {v[0]:.1f} mm(높이 {v[1]:.1f})" for k, v in br.items()))]


BAD_SIGNS = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa", "μ")


def check():
    rows = [row_holes(), row_original(), _sim_row(False), _sim_row(True), row_overlap(), row_gaps(), row_tilt(), row_lock(), row_weight(), row_detent(), row_backlash(), row_stress(), row_peg(), row_pinch(), row_handle(), row_stack(), row_path(), row_wall()]
    rows += row_stl()
    t = _sk_totals()
    S0 = GUIDE["steps"][0]
    rows.append(K.row("꼬치는 5 mm 단위·15 mm 이상, 자르기 글의 길이·개수가 표와 같음. 부품 6개, 꼬치 7개, 고리 2개", all(l % 5 == 0 and l >= 15 for l in t) and all(f"{l} mm {n}개" in S0 and f"{l} mm {n}개" in GUIDE_CAP0 for l, n in t.items())
                      and sum(t.values()) == 7 and len(PARTS) == 6 and RINGS[2] == 2, ", ".join(f"{l} mm {n}개" for l, n in sorted(t.items(), reverse=True))))
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r[0] + " " + r[2] for r in rows]
    bad = [s for s in BAD_SIGNS if any(s in x for x in texts)]
    rows.append(K.row("학생 글과 검사 글에 화살표·곱셈·지름 기호·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 글 ═════════════════
_BL = backlash()
_CO = coast()[0]
_TL5 = tilt_lock(0.5)
_CNT = ", ".join(f"{l} mm {n}개" for l, n in sorted(_sk_totals().items(), reverse=True))
GUIDE_CAP0 = f"꼬치 자르기 표대로 잘라요({_CNT}). 무대를 뒤로 눕혀요."
_HANDMM = SK["hand"] - H_DEP

GUIDE = dict(
    principle="위아래로 오가는 움직임을 한쪽으로만 도는 움직임으로 바꾸는 장치예요. 이렇게 한쪽으로만 톱니를 밀어 돌리는 장치를 래칫이라고 해요. "
              "손잡이가 달린 미끄럼 막대를 아래로 내리면 연결봉(두 부품을 잇는 짧은 막대)이 엘보 레버의 옆 팔을 내려요. 엘보 레버는 팔꿈치처럼 직각으로 꺾인 지렛대예요. "
              "그러면 위 팔이 오른쪽으로 기울어요. 위 팔 끝에는 폴이 달려 있어요. 폴은 톱니를 미는 갈고리예요. 폴이 톱니를 밀어 바퀴가 시계 방향으로 돌아요. "
              "막대를 올리면 폴이 톱니 등을 타고 넘어 되돌아가요. 폴은 제 무게로 톱니 사이에 다시 내려앉아요. 그동안 바퀴 아래의 멈춤 손가락(휘는 얇은 판)이 바퀴를 붙잡아요. "
              f"막대를 한 번 내렸다 올릴 때마다 바퀴가 톱니 두 칸, 곧 {2 * PA:.1f}도씩 돌아요. 폴이 무게로 내려앉으니 무대를 꼭 세워서 써요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {_CNT}예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침의 평평한 뒷면을 뒤판에 대요. 굵은 굴대(부품을 끼워 돌리는 둥근 기둥)의 구멍을 {AX_H} 에 맞춰요. {SK['ax']} mm 꼬치를 굴대 구멍에 넣어 뒤판까지 꼭 끼워요. "
        f"{SK['peg1']} mm 꼬치는 {PEG_H[0]} 에, {SK['peg2']} mm 꼬치 둘은 안내틀 바닥의 구멍을 지나 {PEG_H[1]} 과 {PEG_H[2]} 에 꼭 끼워요. 꼬치 넷이 받침을 붙잡아요.",
        "톱니바퀴를 굴대에 끼워요. 가운데 도톰한 곳이 앞을 보게 해요. 바퀴를 살짝 돌려 맨 아래 톱니 사이에 멈춤 손가락의 코가 들어가게 해요. 바퀴를 돌리면 딸깍딸깍 한 칸씩 걸려요.",
        f"엘보 레버를 손에 들어요. 둥근 통이 앞을 보고, 한 팔은 위로, 한 팔은 오른쪽으로 가게 해요. {SK['pawl']} mm 꼬치를 위 팔 구멍에 앞에서 꽂아 뒤로 밀어요. 꼬치가 레버 앞으로 약 4 mm 남으면 멈춰요. "
        "뒤로 나온 꼬치에 폴을 끼워요. 폴의 뾰족한 부리가 오른쪽 아래를 봐요. 폴은 건드리면 덜렁덜렁 가볍게 돌아야 해요. 그림은 다음 단계에서 끼울 자리에 놓고 그렸어요.",
        "레버의 둥근 통을 굴대에 끼워요. 이때 폴의 부리를 톱니 사이에 내려놓아요. 멈춤 고리(부품이 빠지지 않게 꼬치에 끼우는 얇은 고리) 하나를 굴대 앞 꼬치에 끼워요. 고리와 레버 사이는 종이 두 장 두께만큼 띄워요.",
        "연결봉의 큰 구멍을 미끄럼 막대 뒤쪽 핀에 걸어요. 연결봉이 아래로 늘어지게 잡아요. 연결봉은 막대 아래쪽 두 다리 사이에 들어가요. 막대의 깎인 모서리가 앞을 보게 하고 안내틀 위에서 아래로 밀어 넣어요. 막대가 통로에서 부드럽게 미끄러져야 해요.",
        f"연결봉의 작은 구멍을 레버 옆 팔 구멍에 맞춰요. {SK['j']} mm 꼬치를 앞에서 두 구멍에 꽂아요. 꼬치 뒤끝이 레버 뒷면과 나란해질 때까지만 밀어요. 멈춤 고리 하나를 연결봉 앞에 끼워요. 연결봉과의 사이는 종이 두 장 두께만큼 띄워요.",
        f"{SK['hand']} mm 꼬치를 미끄럼 막대 위쪽 구멍에 위에서 끝까지 꽂아요. 이 꼬치가 손잡이예요. 손잡이는 {_HANDMM:g} mm 쯤 나와요.",
        "무대를 일으켜 세워요. 손잡이 끝을 잡고 위아래로 곧게 움직여요. 멈출 때까지 끝에서 끝으로 움직여요. 한 번 왕복할 때마다 바퀴가 시계 방향으로 두 칸씩 돌아요.",
    ],
    ask=[f"톱니가 {NT}개예요. 한 번 왕복에 두 칸 돌아요. 바퀴가 한 바퀴 돌려면 손잡이를 몇 번 왕복해야 할까요?",
         "손잡이를 올릴 때 바퀴는 왜 거꾸로 돌지 않을까요? 폴과 멈춤 손가락을 잘 살펴봐요.",
         "폴 꼬치를 앞으로 뽑아 폴을 좌우로 뒤집어 다시 끼워 봐요. 이제 바퀴는 어느 쪽으로 돌까요? 막대를 내릴 때 돌까요, 올릴 때 돌까요?"],
    simplify=[
        "원본에는 바퀴를 붙잡는 부품이 없어요. 3D 모델에서는 폴이 되돌아갈 때 바퀴가 그냥 멈춰 있어요. 진짜 물건은 저절로 멈춰 있지 않아요. 이 모형의 바퀴는 가벼워서 물러나는 폴에 끌려 되돌아올 수 있어요. "
        "그래서 받침 아래쪽에 멈춤 손가락을 더했어요. 받침과 한 몸인 얇은 판이 살짝 휘며 톱니 사이를 딸깍딸깍 드나들어요. "
        "다 쓰고 나면 손잡이를 끝까지 올리거나 내려 둬요. 그러면 코가 톱니 사이에 들어가 손가락이 휜 채로 있지 않아요.",
        f"엘보 레버의 두 팔을 44 mm 에서 {ARM:g} mm 로 늘렸어요. 모델 길이로는 폴이 톱니를 타 넘을 때 마찰 때문에 끼일 수 있었어요. 폴의 부리 등도 비스듬히 깎았어요. "
        f"팔이 길어져 막대가 오가는 길이도 27 mm 에서 {STROKE:.0f} mm 로 늘었어요. 바퀴 크기, 톱니 수, 레버가 흔들리는 각, 연결봉 길이는 그대로예요.",
        f"막대를 위 끝에서 내리기 시작하면 처음 {_BL[0]:.1f} mm 는 헛가요. 폴이 다음 톱니에 닿기까지 가는 길이예요. 폴이 톱니를 넉넉히 넘어 떨어지게 하려고 남긴 길이예요. 원본도 레버 각으로 똑같이 3도쯤 헛가요. "
        f"핀과 구멍 사이의 틈 때문에 {_BL[2]:.1f} mm 쯤 더 헛갈 수 있어요. 헛가는 길이를 빼고도 두 칸을 밀 만큼 넉넉해요.",
        "폴은 원본처럼 스프링 없이 제 무게로 내려앉아요. 그래서 무대를 눕히면 폴이 톱니에 걸리지 않아요. 세워서만 써요. "
        "폴을 묵직하게 만들고 핀 구멍을 헐겁게 해서 잘 떨어지게 했어요.",
        "폴 꼬치를 앞으로 뽑아 폴을 좌우로 뒤집어 끼울 수 있어요. 그러면 폴이 왼쪽 톱니에 걸려요. 이번에는 막대를 올릴 때 톱니를 밀어요. 바퀴는 시계 반대 방향으로 한 왕복에 두 칸 돌아요. 책에서 폴을 어느 쪽에나 걸 수 있다고 한 것을 해 볼 수 있어요. "
        "막대 대신 바퀴를 손으로 거꾸로 돌리면 폴이 톱니에 밀려 레버와 막대도 함께 움직여요. 막대가 끝에 닿으면 바퀴도 멈춰요.",
        f"축 자리는 {AX_H} 구멍에 맞춰 왼쪽으로 2.5 mm, 아래로 5 mm 옮겼어요. 미끄럼 막대의 길은 레버 팔이 길어진 만큼 바깥으로 옮겼어요. 안내틀은 받침과 한 몸이에요. 앞 모서리가 안으로 기울어 막대가 앞으로 빠지지 않아요. "
        f"손잡이는 판화처럼 막대 위로 곧게 뻗은 꼬치예요. 안내틀과 막대를 모델보다 길게 해서, 손잡이를 {HAND_TILT:g}도쯤 비스듬히 밀어도 끼이지 않아요. 막대 아래쪽은 두 다리가 연결봉 양옆으로 내려와 길이를 늘려요. 아주 빡빡할 때 {math.floor(_TL5):g}도 넘게 비스듬히 밀면 끼일 수 있어요. 그러면 힘을 빼고 곧게 다시 밀어요.",
    ],
    note="받침은 뒷면을 바닥에 놓고 굴대가 위로 오게 뽑아요. 톱니바퀴와 엘보 레버도 뒷면을 바닥에 놓아요. 폴과 연결봉은 눕혀요. 미끄럼 막대는 앞면을 바닥에 놓고 핀이 위로 오게 해요. "
         "모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 채움(속을 채우는 정도)은 20퍼센트 이상, 바깥 벽은 3겹으로 해요. "
         "안내틀의 통로와 막대 옆면, 폴 부리와 톱니는 사포로 매끈하게 다듬으면 더 부드러워요. 막대나 폴이 빡빡하면 구멍을 살짝 다듬어요. "
         "멈춤 손가락은 손으로 세게 젖히지 말아요. 손잡이는 1초에 두 번 왕복하는 것보다 빠르지 않게 움직여요.",
)


# ═════════════════ 그림 ═════════════════
C_BASE = ("#d3f0da", "#15803d")
C_WHEEL = ("#cfe5ff", "#1d4ed8")
C_LEVER = ("#99e6da", "#0f766e")
C_PAWL = ("#fed7aa", "#c2410c")
C_ROD = ("#fef08a", "#a16207")
C_SLIDE = ("#ede9fe", "#6d28d9")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")


def base2d():
    """받침 앞모습(축이 원점): 판·멈춤 턱·손가락과 굴대, 안내틀의 두 옆벽"""
    return unary_union([base_contact().difference(guide_windows()), finger_plan()])


def rails2d():
    x = SL_H - SL_C + SL_G * 1.4
    return unary_union([box(GX - SL_H - SL_G - RAIL_T, STOP_Y, GX - x, G1), box(GX + x, STOP_Y, GX + SL_H + SL_G + RAIL_T, G1), box(GX - SL_H - SL_G - COL_T, COL_Y, GX - x, G1), box(GX + x, COL_Y, GX + SL_H + SL_G + COL_T, G1)])


def slider2d():
    return box(-SL_H, -SL_LOW, SL_H, SL_UP)


def fig2d(st=None):
    """뒤판 좌표의 앞모습 모양들"""
    st = st or rest_state()
    a = st["a"]
    e, u = pol(ARM, a), pol(ARM, 90 + a)
    py, th = pin_y(a)
    r2 = circ(K.RING_OD / 2, 48).difference(circ(K.RING_D / 2, 32))
    y1 = py + SL_UP
    g = {"받침": unary_union([base2d(), circ(JD / 2), rails2d()]), "바퀴": _rot(wheel_plan(), W0 + st["w"]), "레버": _rot(lever_plan(), a), "폴": pawl_poly(a, st["lift"]),
         "연결봉": _tr(_rot(rod_plan(), -th), e), "막대": _tr(slider2d(), (GX, py)), "손잡이": box(GX - K.SKEWER_D / 2, y1, GX + K.SKEWER_D / 2, y1 - H_DEP + SK["hand"]),
         "축 고리": r2, "연결봉 고리": _tr(r2, e), "폴 꼬치": circ(K.SKEWER_D / 2, 32, *u), "연결봉 꼬치": circ(K.SKEWER_D / 2, 32, *e)}
    return {k: _tr(v, O) for k, v in g.items()}


def side_sec(m, x0):
    """x = x0 세로줄에서 자른 모습: 가로 = 앞뒤(오른쪽이 앞), 세로 = 높이"""
    return K.D.man_slice(m.translate((-x0, 0.0, 0.0)).rotate((0.0, 90.0, 0.0)), 0.0)


def draw():
    out = []
    f = K.Fig(1020, 900)
    sc = 2.9
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    oy = 66 + 218.0 * sc
    f.at(30 + 77 * sc, oy, sc)
    f.board(cols=("D", "T"), rows=(1, 15))
    st = rest_state()
    g = fig2d(st)
    base = _tr(base2d(), O)
    f.path(base, C_BASE[0], C_BASE[1], 1.2, 0.95)
    f.path(_tr(guide_box(X_LOW).union(collar()), O), C_BASE[0], C_BASE[1], 1.0, 0.9)
    for p in PEG:
        f.skewer_end(p[0] + O[0], p[1] + O[1], name="")
    f.path(g["바퀴"], C_WHEEL[0], C_WHEEL[1], 1.2, 0.95)
    f.path(g["폴"], C_PAWL[0], C_PAWL[1], 1.2, 0.95)
    f.path(g["레버"], C_LEVER[0], C_LEVER[1], 1.2, 0.85)
    f.path(g["연결봉"], C_ROD[0], C_ROD[1], 1.2, 0.95)
    f.path(g["막대"], C_SLIDE[0], C_SLIDE[1], 1.2, 0.82)
    f.path(g["연결봉"], "none", C_ROD[1], 0.8, 1.0, "3 2")
    f.path(_tr(rails2d(), O), "#a7dfb6", C_BASE[1], 1.0, 0.95)
    f.path(_tr(circ(JD / 2), O), "#a7dfb6", C_BASE[1], 1.0)
    f.path(g["손잡이"], C_SK[0], C_SK[1], 1.0)
    for k in ("축 고리", "연결봉 고리"):
        f.path(g[k], C_RING[0], C_RING[1], 1.0)
    for k in ("폴 꼬치", "연결봉 꼬치"):
        f.path(g[k], C_SK[0], C_SK[1], 1.0)
    f.skewer_end(*O, name=AX_H, dy=-11.0)
    for h, p in zip(PEG_H, PEG):
        f.text(p[0] + O[0], p[1] + O[1] - 7.5, h, "hn")
    f.arc_arrow(O[0], O[1], 30.0, 165, 105)
    gx = GX + O[0]
    hy = pin_y(st["a"])[0] + SL_UP + O[1]
    f.label(gx + 2, hy + 20, gx - 22, hy + 26, "손잡이 꼬치", "end")
    f.label(gx + 1, hy - 8, gx - 24, hy + 6, "미끄럼 막대", "end")
    f.label(gx + 14, O[1] + 60, gx + 24, O[1] + 74, "안내틀", "start")
    f.label(O[0] + 14, O[1] + 50, O[0] - 18, O[1] + 78, "폴", "end")
    f.label(O[0] - 4, O[1] + 40, O[0] - 40, O[1] + 66, "엘보 레버", "end")
    f.label(gx + 3, O[1] + 12, gx + 26, O[1] + 4, "연결봉", "start")
    f.label(O[0] - 31, O[1] - 12, O[0] - 44, O[1] - 34, "톱니바퀴", "end")
    f.label(O[0] + 12, O[1] - 38, O[0] - 8, 10.5, "멈춤 손가락(받침과 한 몸)", "end")
    # 세로로 자른 모습 둘
    s2 = 2.5
    d, s0 = dynamics(st), statics()
    pal = {"받침": C_BASE, "바퀴": C_WHEEL, "레버": C_LEVER, "폴": C_PAWL, "연결봉": C_ROD, "미끄럼 막대": C_SLIDE, "멈춤 손가락": C_BASE}
    for x0, ox, t1 in ((0.0, 640, "바퀴 축에서 자름"), (GX, 850, "막대 가운데에서 자름")):
        f.at(ox, oy, s2)
        f.text(ox - 16, 70, t1, "t", "start", px=True)
        f.path(box(-K.BOARD_T, K.BASE_TOP, 0.0, 173.0), "#e8d3b0", "#9a7b4f", 1.0)
        f.path(box(-14.0, 0.0, 52.0, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.0)
        for nm, m in {**s0, **d}.items():
            if nm in ("뒤판", "바닥판"):
                continue
            col = pal.get(nm, C_RING if "고리" in nm else C_SK)
            for q in _slices(side_sec(m, x0)):
                if not q.is_empty:
                    f.path(affinity.translate(q, 0.0, O[1]), col[0], col[1], 1.0, 0.95)
    f.text(624, 88, "(왼쪽이 뒤판, 오른쪽이 앞)", "s", "start", px=True)
    yn = oy + 34
    K.notes(f, yn, [
        "초록 = 받침(굴대·안내틀·멈춤 손가락이 한 몸), 파랑 = 톱니바퀴, 청록 = 엘보 레버, 주황 = 폴, 노랑 = 연결봉, 보라 = 미끄럼 막대, 회색 = 멈춤 고리, 갈색 = 꼬치.",
        f"파란 글자 = 꼬치를 꽂는 구멍: 축 {AX_H}({SK['ax']} mm), 받침 {PEG_H[0]}({SK['peg1']} mm), {PEG_H[1]}·{PEG_H[2]}({SK['peg2']} mm). 폴과 연결봉은 레버 구멍에 꽂은 {SK['pawl']} mm 꼬치에 달려요.",
        f"손잡이를 내리면 폴이 톱니를 밀어 바퀴가 화살표 쪽(시계 방향)으로 돌고, 올리면 폴이 톱니를 타 넘어요. 막대는 {STROKE:.0f} mm 를 오가고 한 왕복에 두 칸 돌아요.",
        "폴은 제 무게로 톱니에 내려앉아요. 그래서 무대를 세워서 써요.",
    ], x=20)
    f.h = yn + 4 * 18 + 20
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    """뽑을 부품 6개와 꼬치 자르기 표를 한 장의 SVG 부품 그림으로 저장한다."""
    items = [
        ("① 받침 1개 (뒷면이 바닥)", base2d(), "#d3f0da", "#15803d",
         f"판 {PT:g}, 굴대 지름 {JD:g}, 휨 손가락 {FG_T:g}"),
        ("② 톱니바퀴 1개 (뒷면이 바닥)", wheel_plan(), "#cfe5ff", "#1d4ed8",
         f"이 {NT}개, 지름 {2 * RT:g}, 두께 {WZ[1] - WZ[0]:g}"),
        ("③ 엘보 레버 1개 (뒷면이 바닥)", lever_plan(), "#ccfbf1", "#0f766e",
         f"두 팔 {ARM:g}, 두께 {LZ[1] - LZ[0]:g}, 구멍 {BORE:g}"),
        ("④ 폴 1개 (눕혀서)", pawl_plan(), "#fed7aa", "#c2410c",
         f"두께 {PZ[1] - PZ[0]:g}, 구멍 {K.TURN_D:g}"),
        ("⑤ 연결봉 1개 (눕혀서)", rod_plan(), "#fef08a", "#a16207",
         f"구멍 사이 {ROD:g}, 두께 {RZ[1] - RZ[0]:g}"),
        ("⑥ 미끄럼 막대 1개 (앞면이 바닥)", slider2d(), "#ede9fe", "#6d28d9",
         f"길이 {SL_LOW + SL_UP:g}, 폭 {2 * SL_H:g}, 핀 지름 {PIN_D:g}"),
    ]

    # 겹쳐 보이는 굴대·안내틀 옆벽·핀·손잡이 구멍은 점선으로
    extra = {0: [circ(JD / 2), rails2d()] + [K.fit_hole(*p) for p in PEG], 5: [circ(PIN_D / 2), box(-LEG_IN, -SL_LOW, LEG_IN, ROD_R1 + 1.3), box(-K.FIT_D / 2, SL_UP - H_DEP, K.FIT_D / 2, SL_UP)]}

    f = K.Fig(1010, 900)
    f.text(20, 28,
           f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지와 꼬치 자르기 표(치수는 mm)",
           "h", "start", px=True)

    # 부품 여섯 개: 두 줄 × 세 칸 (칸 폭 330px, 왼쪽 여백 20px)
    for i, (title, shape, fill, line, desc) in enumerate(items):
        cell_x = 20 + (i % 3) * 330
        ty = 62 if i < 3 else 400
        f.text(cell_x, ty, title, "t", "start", px=True)

        # 280x230px 칸 안에 들어가도록 bounds 로 배율을 스스로 계산해 가운데 놓기
        x0, y0, x1, y1 = shape.bounds
        w = max(x1 - x0, 1e-9)
        h = max(y1 - y0, 1e-9)
        s = min(280.0 / w, 230.0 / h)
        # 모양 중심이 칸 중심(가로 cell_x+165, 세로 ty+128)에 오도록 원점 보정
        f.at(cell_x + 165.0 - s * (x0 + x1) / 2.0,
             ty + 128.0 + s * (y0 + y1) / 2.0, s)
        f.path(shape, fill, line, 1.5)
        for g in extra.get(i, []):
            f.path(g, "none", line, 1.0, 1.0, "3 2")

        # 설명 한 줄: 30자 안쪽으로 잘라 320px 폭을 넘지 않게 함
        f.text(cell_x, ty + 268, desc, "s", "start", px=True)

    # 꼬치 자르기 표: 두 단(왼쪽 x=28, 오른쪽 x=520), 항목 간격 40px
    f.text(20, 735, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치)", "h", "start", px=True)
    half = (len(SKEWERS) + 1) // 2
    last_y = 775
    for j, sk in enumerate(SKEWERS):
        x = 28 if j < half else 520
        y = 775 + (j if j < half else j - half) * 40
        # at 목록이 비어 있으면 "부품에 꽂아요"로 대체
        head = ", ".join(sk["at"]) + " 구멍" if sk.get("at") else "부품에 꽂아요"
        f.text(x, y, f"{sk['len']:g} mm {sk['count']}개: {head}",
               "t", "start", px=True)
        f.text(x, y + 18, sk["use"], "s", "start", px=True)
        last_y = max(last_y, y + 18)

    ring_y = last_y + 34
    f.text(20, ring_y,
           f"멈춤 고리 얇은 것(2 mm) {RINGS[2]}개. 더 살 것은 없어요.",
           "t", "start", px=True)

    # 캔버스 높이는 마지막 글 y + 30
    f.h = ring_y + 30
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _step_sheet(fname, title, steps, cols, rows, head, per_row=3, pw=300, note=None):
    """core.step_sheet 과 같은 그림. 손잡이가 뒤판보다 높이 솟아, 칸마다 뒤판 위로 head mm 를 비워 둠"""
    c0, c1 = cols or (K.COLS[0], K.COLS[-1])
    r0, r1 = rows or (1, K.ROWS)
    i0, i1 = K.COLS.index(c0), K.COLS.index(c1)
    xa, xb = K.X0 + K.PITCH * i0 - 7, K.X0 + K.PITCH * i1 + 7
    ya, yb = K.Y0 + K.PITCH * (r0 - 1) - 7, K.Y0 + K.PITCH * (r1 - 1) + 7
    bx0, by0, bx1, by1 = xa, ya, xb, yb
    sc = (pw - 40) / (bx1 - bx0)
    board_h = (by1 - by0) * sc + 26 + head * sc
    chars = int((pw - 16) / 11.5)
    caps = [K._wrap(st["cap"], chars) for st in steps]
    nrow = (len(steps) + per_row - 1) // per_row
    rows_ = [list(range(r * per_row, min(len(steps), (r + 1) * per_row))) for r in range(nrow)]
    stack_hs = [74 if any(steps[k].get("stack") for k in ks) else 0 for ks in rows_]
    phs = [26 + board_h + stack_hs[r] + max(len(caps[k]) for k in ks) * 15 + 14 for r, ks in enumerate(rows_)]
    top = 44 + (16 * len(note) if note else 0)
    W = per_row * pw + (per_row + 1) * 12
    f = K.Fig(W, top + sum(h + 12 for h in phs) + 8)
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
        f.at(px + 26 - bx0 * sc, py + 30 + (by1 + head) * sc, sc)
        f.path(box(xa, ya, xb, yb), "#e8d3b0", "#9a7b4f", 1.0)
        for i in range(i0, i1 + 1):
            for j in range(r0 - 1, r1):
                f.path(Point(K.X0 + K.PITCH * i, K.Y0 + K.PITCH * j).buffer(K.FIT_D / 2, 16), "#fff8ec", "#b08d5c", 0.5)
        for i in range(i0, i1 + 1):
            f.text(K.X0 + K.PITCH * i, yb + 1.5, K.COLS[i], "n")
        for j in range(r0 - 1, r1):
            tx, ty = (xa - 3.5, K.Y0 + K.PITCH * j - 1.2)
            f.text(tx, ty, str(j + 1), "n")
        for g in st.get("old", []):
            f.path(g, K.STEP_OLD_FILL, K.STEP_OLD_LINE, 0.9)
        for h in st.get("sk_old", []):
            f.path(Point(*K.hole(h)).buffer(K.SKEWER_D / 2, 16), "#e7d6b8", "#a08660", 0.7)
        for g in st.get("new", []):
            f.printed(g, 0.95)
        for h in st.get("sk", []):
            x, y = K.hole(h)
            f.path(Point(x, y).buffer(K.SKEWER_D / 2 + 0.4, 24), "#c8a165", "#6b4f2a", 1.0)
            f.path(Point(x, y).buffer(0.9, 12), "#6b4f2a", "none", 0)
            f.raw(f'<text x="{f.xy(x, y)[0]:.1f}" y="{f.xy(x, y)[1] - 7:.1f}" text-anchor="middle" font-size="10.5" '
                  f'font-weight="bold" fill="#1d4ed8" stroke="#fff" stroke-width="2.6" paint-order="stroke">{h}</text>')
        for x0_, y0_, x1_, y1_ in st.get("arrows", []):
            a0, a1 = (x0_, y0_), (x1_, y1_)
            f.line(a0[0], a0[1], a1[0], a1[1], "arr", False, True)
        for cx, cy, r, a0, a1 in st.get("spin", []):
            c = (cx, cy)
            f.arc_arrow(c[0], c[1], r, a0, a1)
        for x, y, t in st.get("text", []):
            tx, ty = (x, y)
            f.text(tx, ty, t, "s")
        f.raw('</g>')
        # 꼬치 옆모습
        yy = py + 26 + board_h
        if st.get("stack"):
            f.raw(f'<text x="{px + 10}" y="{yy + 4}" font-size="10" fill="#475569">{st.get("stack_title", "")}</text>')
            tot = sum(t for _, t, _ in st["stack"])
            kx = min(6.0, (pw - 40) / max(tot, 1))
            x = px + 16
            cy = yy + 38
            if st.get("rod", True):
                f.raw(f'<rect x="{x - 8}" y="{cy - 2.5}" width="{tot * kx + 18}" height="5" fill="#d9b47a" stroke="#6b4f2a" stroke-width="0.7"/>')
            nl = 0
            for lab, t, kind in st["stack"]:
                fill, line = K._STACK_COL.get(kind, K._STACK_COL["old"])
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


def draw_steps():
    g = fig2d()
    four = [AX_H] + list(PEG_H)
    ttl = "축 꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    st0 = [("뒤판", K.BOARD_T, "board"), ("받침", PAD1, "old")]
    old = lambda *k: [g[i] for i in k]
    b, w = ("받침",), ("받침", "바퀴")
    lv = w + ("폴", "레버", "축 고리")
    rs = lv + ("연결봉", "막대")
    al = rs + ("연결봉 고리",)
    ox, gx = O[0], GX + O[0]
    hy = g["손잡이"].bounds[3]
    steps = [
        dict(cap=GUIDE_CAP0, text=[(0.0, 100.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침을 대고 꼬치 넷을 꽂아요: {AX_H}({SK['ax']}), {PEG_H[0]}({SK['peg1']}), {PEG_H[1]}·{PEG_H[2]}({SK['peg2']}).", new=old(*b), sk=four),
        dict(cap="톱니바퀴를 굴대에 끼워요. 맨 아래 톱니 사이에 멈춤 손가락의 코가 들어가게 해요.", new=old("바퀴"), old=old(*b), sk_old=four,
             stack=st0 + [("톱니바퀴", WH1 - WZ[0], "new")], stack_title=ttl),
        dict(cap=f"손에 들고 해요. 레버 위 팔 구멍에 {SK['pawl']} mm 꼬치를 꽂고, 뒤로 나온 쪽에 폴을 끼워요(그림은 끼울 자리에 놓은 모습).", new=old("폴", "레버", "폴 꼬치")),
        dict(cap="레버를 굴대에 끼우고 폴 부리를 톱니 사이에 내려놓아요. 축 꼬치에 멈춤 고리를 끼워요.", new=old("폴", "레버", "축 고리"), old=old(*w), sk_old=four,
             stack=st0 + [("톱니바퀴", LZ[0] - PAD1, "old"), ("레버", LH1 - LZ[0], "new"), ("", RG, "gap"), ("고리", RING_T, "ring")], stack_title=ttl),
        dict(cap="연결봉을 미끄럼 막대 뒤쪽 핀에 걸어요. 막대를 안내틀 위에서 아래로 밀어 넣어요.", new=old("연결봉", "막대"), old=old(*lv), sk_old=four, arrows=[(gx + 19, 196.0, gx + 19, 178.0)]),
        dict(cap=f"연결봉 아래 구멍과 레버 옆 팔 구멍에 {SK['j']} mm 꼬치를 앞에서 꽂고 멈춤 고리를 끼워요.", new=old("연결봉 꼬치", "연결봉 고리"), old=old(*rs), sk_old=four),
        dict(cap=f"{SK['hand']} mm 손잡이 꼬치를 막대 위쪽 구멍에 위에서 끝까지 꽂아요.", new=old("손잡이"), old=old(*al), sk_old=four),
        dict(cap="무대를 세우고 손잡이를 곧게 오르내려요. 한 왕복에 바퀴가 두 칸 돌아요.", old=old(*al, "손잡이"), sk_old=four,
             spin=[(ox, O[1], 28.0, 165, 105)], arrows=[(gx + 14, 190.0, gx + 14, 208.0), (gx - 14, 208.0, gx - 14, 190.0)]),
    ]
    return _step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("D", "T"), rows=(1, 15), head=60.0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(곁의 글자 = 구멍 이름). 그림은 무대를 세운 모습으로 그렸어요."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    st = rest_state()
    S = GUIDE["steps"]
    mv = lambda m: m.translate((O[0], O[1], 0.0))
    d = {k: mv(m) for k, m in dynamics(st).items()}
    s0 = {k: mv(m) for k, m in statics().items() if k not in ("뒤판", "바닥판")}
    pr = lambda n, m: dict(kind="print", file=f"155-{n}.stl", solid=m)
    return dict(
        turn=0, view=dict(az=-28, el=16, zoom=1.2),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[pr("base", mv(base_local())), dict(kind="skewer", len=SK["ax"], at=AX_H, solid=s0["축 꼬치"])]
                 + [dict(kind="skewer", len=SK[k], at=h, solid=s0[f"{h} 꼬치"]) for h, k in zip(PEG_H, ("peg1", "peg2", "peg3"))]),
            dict(text=S[2], add=[pr("wheel", d["바퀴"])]),
            dict(text=S[3], add=[pr("lever", d["레버"]), dict(kind="skewer", len=SK["pawl"], solid=d["폴 꼬치"]), pr("pawl", d["폴"])]),
            dict(text=S[4], add=[dict(kind="ring", t=2, solid=s0["축 고리"])]),
            dict(text=S[5], add=[pr("rod", d["연결봉"]), pr("slider", d["미끄럼 막대"])]),
            dict(text=S[6], add=[dict(kind="skewer", len=SK["j"], solid=d["연결봉 꼬치"]), dict(kind="ring", t=2, solid=d["연결봉 고리"])]),
            dict(text=S[7], add=[dict(kind="skewer", len=SK["hand"], solid=d["손잡이 꼬치"])]),
            dict(text=S[8], add=[]),
        ])
