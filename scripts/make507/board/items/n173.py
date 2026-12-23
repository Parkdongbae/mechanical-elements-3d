# 173 나사로 바뀌는 왕복 거리 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m173.ts, 키트 kit/k173.ts, 설계표 docs/mm507-sheets/173.md.
# 원문: 원판에 나사가 얹혀 함께 돌고, 한 바퀴마다 나사 끝 태핏 바퀴가 고정 핀(태핏)에 걸려 1/4 바퀴 돎. 나사에 끼운 너트(핀)가 3 mm 옮겨 가
#   홈 막대의 왕복 거리가 한 바퀴마다 6 mm 달라짐.
#
# 원본 그대로: 나사 한 바퀴 12 mm, 한 걸음 1/4 바퀴 = 3 mm, 핀 자리 14~26 mm(다섯 자리), 왕복 거리 28~52 mm, 나사 축이 원판 가운데를 지남,
#   태핏 자리 30.4도, 원판은 앞에서 보아 시계 반대쪽, 홈 막대가 맨 앞.
# 다르게 한 것: 태핏이 바퀴 밑에 있어 왼나사(나머지 움직임 같음), 태핏 바퀴는 네모 몸 + 홈 넷(핀이 홈에 들어가 꼭 90도, 나머지 동안은 앞 고리판 면에 얹혀 못 돎),
#   원판 둘레에 이를 내어 작은 톱니바퀴와 손잡이로 돌림(앞은 홈 막대가 가로질러 손잡이를 둘 수 없음), 막대 안내를 양쪽에 둠(그래서 원판을 무대 가운데로 옮김. 막대는 가장 멀 때도 뒤판 폭 안), 되돌림은 거꾸로 돌리기.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 -6~0). 원판 자기 좌표: x = 나사 쪽(태핏 바퀴 쪽 +), y = 옆, z = 앞.
# 앞뒤(z): 뒤 받침판 0~4 · 원판과 작은 톱니바퀴 4.25~9.25 · 앞 고리판 9.5~13 · 나사 축 23.75 · 홈 막대 38.6~43.6 · 덮개 43.9~46.9 · 손잡이 팔 35~43.5 · 손잡이 끝 60.
import io
import itertools
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 173
NAME = "나사로 바뀌는 왕복 거리"
MODEL = "m173"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k173.ts K173 × 50) ═════════════════
RHO0, STEP, LEAD, BETA0, N_STEP = 14.0, 3.0, 12.0, 25.0, 4
# ═════════════════ 자리 ═════════════════
H_C, H_P = "K7", "K15"
C, P = K.hole(H_C), K.hole(H_P)                    # 원판 축, 손잡이 축(바로 위 80)
CD = P[1] - C[1]
Z1, Z2 = 50, 25                                    # 원판 이, 작은 톱니바퀴 이(손잡이 두 바퀴에 원판 한 바퀴)
MOD = 2 * CD / (Z1 + Z2)
RP1, RP2 = MOD * Z1 / 2, MOD * Z2 / 2
RF1, RA1, RA2 = RP1 - 1.25 * MOD, RP1 + MOD, RP2 + MOD
BL = 0.25
GX = 80.0                                          # 막대 안내 꼬치 자리(원판 축에서 좌우)
H_G = ("S8", "S6", "C8", "C6")                     # 안내 꼬치 넷
# ═════════════════ 앞뒤(z) ═════════════════
BP_T = 4.0
D0, D1 = 4.25, 9.25                                 # 원판·작은 톱니바퀴
F0, F1 = 9.5, 13.0                                 # 앞 고리판
WA = 10.5                                          # 태핏 바퀴 네모 반 폭
RAIL_GAP = 0.25
ZS = F1 + RAIL_GAP + WA                            # 나사 축
RT = K.SKEWER_D / 2                                # 태핏 핀(꼬치) 반지름
HP = 6.5 + RT                                        # 태핏 핀은 나사 축보다 이만큼 뒤
ZT = ZS - HP
B0, B1 = 38.6, 43.6                                # 홈 막대
CV0, CV1 = 43.9, 46.9                              # 안내 덮개
# ═════════════════ 나사(ρ = 원판 가운데에서 나사 축을 따라 잰 자리) ═════════════════
W0R, W1R, W2R = 43.5, 50.6, 54.3                   # 태핏 바퀴: 네모 / 홈 난 네모(핀이 닿는 곳)
SLOT_C = 0.25                                      # 홈과 핀 틈(한쪽)
TRIM = 10.7                                        # 홈 난 네모의 모서리를 깎은 반지름
RJ, RN, CJ = 3.5, 6.0, 0.2                         # 나사 굴대 반지름(먼 쪽, 바퀴 쪽), 귀 구멍 틈
R_SH = 7.6                                         # 어깨
EN = (31.5, 41.2)                                  # 바퀴 쪽 귀(앞이 열린 U 홈, 꼬치로 닫음)
EF = (-40.8, -34.4)                                # 먼 쪽 귀(막힌 구멍)
R_GR = 5.1                                         # 귀 꼬치가 지나는 골 바닥 반지름
AX_C = 0.3                                         # 나사 앞뒤(축 방향) 틈
R_O, R_I, CREST, FL = 7.5, 5.5, 1.0, 0.85          # 나사산(두 줄), 옆면 기울기(축 쪽 1 에 반지름 0.85)
STARTS = 2
C_TH = 0.3                                         # 나사산 틈(면에 수직)
R_COL = 9.5                                        # 안쪽 멈춤 턱
NUT_IN, NUT_OUT = 24.0, 7.03                       # 핀에서 너트 안쪽·바깥쪽 끝까지
COL_Z = -(RHO0 - NUT_IN - 1.0)                     # 안쪽 멈춤 턱 면
NUT_Z0 = 9.85                                      # 너트 밑면(원판 앞면에서 0.6)
NUT_HW = R_O + C_TH + 2.53
NUT_TOP = 37.7
ARM_T = 31.5                                       # 너트 발 끝(나사 축에서 옆으로)
FOOT_C = 8.5                                       # 발 가운데(핀에서)
FOOT_T = 7.0
PIN_R, SLOT_W = 4.0, 0.3
PIN_TOP = 46.6
EAR_T, EAR_TF, EAR_RF = RN + CJ + 5.25, 12.5, 41.9 # 귀 반 폭, 먼 쪽 귀 바깥을 둥글게 깎는 반지름
EAR_TOP, EAR_TOPF = 37.6, 32.5
Z_EP = ZS + R_GR + 0.25 + K.SKEWER_D / 2           # 귀 꼬치
GR_D = RN - R_GR - 0.25                            # 꼬치가 골에 들어간 깊이
GR_G = math.sqrt(2 * GR_D * RT - GR_D ** 2) + AX_C         # 골 입구 반 폭(꼬치와 앞뒤 틈 AX_C)
# ═════════════════ 고리판·받침판 ═════════════════
RI_F, RO_F = 42.7, 66.0
RIM, RIM_A, RIM_TOP = (56.4, 62.0), 28.0, 17.0        # 창 둘레를 버티는 테
T0 = 17.0                                          # 태핏 둘레 창 반 폭
WIN = (30.0, 56.0)
BLK = (56.1, 76.7)                                 # 태핏 블록
BLK_W, BLK_TOP = 6.0, 21.0
TP_L = 25
TW = (56.2, 103.8)                                 # 안내 기둥(원판 축에서)
TW_H = 15.0
ARM_HW, G_GAP = 4.9, 0.3                           # 막대 반 폭, 안내 틈
BAR_L = 87.9
SLOT_H, HEAD_W, HEAD_E = 26.9, 5.0, 2.1
HEAD_T, HEAD_YS = 3.2, (14.0, 18.0)                # 홈 벽은 끝 쪽으로 이 두께까지 얇아짐: 너트가 어느 자리여도 태핏 핀과 12 mm 넘게 떨어져 손가락이 안 끼임
STUB_R, STUB_C = 5.0, 0.25
STUB_TOP = 9.0
# ═════════════════ 손잡이 ═════════════════
CR0, CR1 = 35.0, 43.5
RH = 26.1
R_SINK, D_SINK = 5.5, 3.0                         # 고리가 들어앉는 자리(반지름, 깊이. 바닥은 45도 비탈)
Z_RING = CR1 - D_SINK - (R_SINK - K.RING_OD / 2) + 0.2
CR_OFF = 0.0                                       # 손잡이를 육각에 끼운 자리(60도씩)
HEX_ROT = 180.0 - (270.0 - 180.0 / Z2 + 90.0 * Z1 / Z2)   # 나사가 가로일 때 손잡이 팔이 아래로 가게
COL_R, HEX_A, POST_TOP, BORE_C = 8.9, 15.0, 37.0, 0.3
# ═════════════════ 꼬치 ═════════════════
SK_C, SK_P, SK_G, SK_E, SK_H = 15, 60, 60, 25, 25
BK = -8.0
# ═════════════════ 기준(앞 묶음과 같음) ═════════════════
HAND, HOLD = 10.0, 50.0
LIM_X, LIM_P, LIM_SK, PEG_PULL = 9.09, 13.6, 31.8, 13.6
FING_D, FING_L, FING_NEED, TIP = 16.0, 15.0, 13.2, 60.0
LOCK_NEED = 0.77
TOL_V = 0.01
RHO_PLA, G_ACC = 1.24e-3, 9.81                     # g/mm3, m/s2
MUS = (0.2, 0.3, 0.5)
T_HAND = HAND * RH                                 # 손잡이 돌림힘
T_DISC = T_HAND * Z1 / Z2                          # 원판에 걸리는 가장 큰 돌림힘


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def rot2(g, a, c=(0.0, 0.0)):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def teardrop(r):
    """위(+y)가 뾰족한 눈물 모양: 옆으로 뚫린 구멍의 천장이 45도"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(0, 0).buffer(r, 32), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])


def ax_t(g, x, z, y0, y1):
    """평면 (x, z) 모양을 옆(y) 방향으로 늘임. 평면의 y 가 앞(z)"""
    return tf(K.prism(g, 0.0, y1 - y0), [[-1, 0, 0, x], [0, 0, 1, y0], [0, 1, 0, z]])


def ax_x(g, y, z, x0, x1):
    """평면 (y, z) 모양을 x 방향으로 늘임"""
    return tf(K.prism(g, 0.0, x1 - x0), [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def from_axis(m):
    """나사 자기 좌표(X = 옆, Y = 앞, Z = ρ) → 원판 자기 좌표"""
    return tf(m, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, ZS]])


def place(m, a):
    """원판 자기 좌표 → 조립 좌표(나사가 a 도 쪽)"""
    return m.rotate((0.0, 0.0, a)).translate((C[0], C[1], 0.0))


def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 태핏 바퀴와 핀의 맞물림(실제 단면을 굴려 봄) ═════════════════
@lru_cache(None)
def wheel_plans():
    """(네모, 홈 난 네모) 평면. x = 옆, y = 앞"""
    sq = box(-WA, -WA, WA, WA)
    s = RT + SLOT_C
    slot = box(HP - RT - 0.3, -s, 30.0, s)
    cut = unary_union([rot2(slot, 45 + 90 * k) for k in range(4)])
    return sq, sq.difference(cut).intersection(Point(0, 0).buffer(TRIM, 64))


def _fixed2(gap):
    """바퀴가 지나는 앞 고리판 면과 핀(바퀴 단면 좌표, 핀이 옆 0). gap = 바퀴 밑면과 고리판 사이"""
    pin = Point(0.0, -HP).buffer(RT, 32)
    rail = unary_union([box(-90.0, -30.0, -T0, -WA - gap), box(T0, -30.0, 90.0, -WA - gap)])
    return rail, pin


def _bad2(d, phi, gap):
    sq, sl = wheel_plans()
    rail, pin = _fixed2(gap)
    a = affinity.rotate(sq, -phi, origin=(0, 0)).intersection(affinity.translate(rail, -d, 0)).area
    b = affinity.rotate(sl, -phi, origin=(0, 0)).intersection(affinity.translate(pin, -d, 0)).area
    return a + b > 1e-3


def _bound(d, p0, sg, gap, lim=60.0):
    """p0(비어 있음)에서 sg 쪽으로 돌려 처음 닿는 각"""
    s, step = 0.0, 0.5
    while s < lim and not _bad2(d, p0 + sg * (s + step), gap):
        s += step
    if s >= lim:
        return p0 + sg * lim
    lo, hi = s, s + step
    for _ in range(7):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if _bad2(d, p0 + sg * m, gap) else (m, hi)
    return p0 + sg * lo


D_ENG = 9.5                                        # 핀이 바퀴를 붙잡는 구간(바퀴가 핀을 지나기 전후 mm)


@lru_cache(None)
def engage(gap=RAIL_GAP, rev=False, p0=0.0, dd=0.25):
    """바퀴가 핀 위를 지날 때(d = 핀에서 바퀴까지, mm) 바퀴가 있을 수 있는 각의 범위 [(d, 아래, 위)]. 앞 자세에서 이어지는 쪽만 따라감.
    rev = 원판을 거꾸로 돌릴 때(90도에서 시작해 내려감), p0 = 들어올 때 틀어진 각. 길이 끊기면(어느 각도 겹치면) None"""
    out, sg = [], -1 if rev else 1
    p = (90.0 if rev else 0.0) + p0
    for d in np.arange(-D_ENG, D_ENG + 1e-9, dd) * sg:
        d = float(d)
        if _bad2(d, p, gap):                       # 핀이 미는 쪽으로 비는 곳을 먼저, 없으면 되돌리는 쪽
            q = next((p + sg * e * v for v in np.arange(0.1, 9.0, 0.1) for e in (1, -1) if not _bad2(d, p + sg * e * v, gap)), None)
            if q is None:
                return None
            p = q
        lo, hi = _bound(d, p, -1, gap), _bound(d, p, 1, gap)
        out.append((d, lo, hi))
        p = min(max(p, lo), hi) if hi - lo > 12 or abs(d) > 6.0 else (lo + hi) / 2
    return out


@lru_cache(None)
def _phi_table():
    t = engage()
    d = [q[0] for q in t]
    v = [min(max((lo + hi) / 2 if hi - lo < 12 else (0.0 if x < 0 else 90.0), 0.0), 90.0) for x, lo, hi in t]
    return np.array(d), np.array(v)


R_W = (W1R + W2R) / 2                              # 핀이 닿는 자리의 반지름


def turned(th):
    """원판이 th 도(0 = 핀 위) 돌았을 때 나사가 돈 각(도, 쌓인 값)과 너트 핀 자리(가운데에서 mm)"""
    n = math.floor((th + 180.0) / 360.0)
    dl = th - 360.0 * n
    if abs(dl) > 30:
        ph = 0.0 if dl < 0 else 90.0
    else:
        x = R_W * math.sin(dl * DEG)
        ds, vs = _phi_table()
        ph = float(np.interp(x, ds, vs, left=0.0, right=90.0))
    ph += 90.0 * n
    return ph, RHO0 + STEP * ph / 90.0


# ═════════════════ 나사산 ═════════════════
def _thread_section(z0, grow=0.0, n=240):
    """높이 z0 의 단면(왼나사 두 줄)"""
    p = LEAD / STARTS
    pts = []
    for j in range(n):
        w = 2 * math.pi * j / n
        u = (z0 + LEAD * w / (2 * math.pi) + p / 2) % p - p / 2
        r = R_O - FL * (abs(u) - CREST / 2) + grow * math.sqrt(1 + FL * FL)
        r = min(R_O + grow, max(R_I + grow, r))
        pts.append((r * math.cos(w), r * math.sin(w)))
    return Polygon(pts)


def thread_body(z0, z1, grow=0.0, n=120, da=4.0):
    h = z1 - z0
    tw = -360.0 * h / LEAD
    return mf.Manifold.extrude(K.CM.cross_section(_thread_section(z0, grow, n)), h, max(2, int(abs(tw) / da)), tw).translate((0.0, 0.0, z0))


TH_Z = (EF[1] + 0.4, COL_Z)                        # 나사산 구간


@lru_cache(None)
def screw_axis():
    """나사 + 태핏 바퀴(자기 좌표: Z = ρ, Y = 앞). 바퀴가 아래로 가게 세워 뽑음"""
    sq = wheel_plans()[0]
    s_ = RT + SLOT_C                                         # 홈 천장은 45도 지붕, 깎인 모서리는 45도 원뿔(세워 뽑을 때 안 처지게)
    gable = Polygon([(-s_, W2R + 1), (-s_, W1R - 0.2), (0, W1R - 0.2 - s_), (s_, W1R - 0.2), (s_, W2R + 1)])
    q = WA * math.sqrt(2) + 0.2 - TRIM
    m = K.prism(sq, W0R, W2R) ^ (_cyl(TRIM + q, W0R - 1, W1R - q + 0.01, n=256) + _cone(TRIM + q, TRIM, W1R - q, W1R, n=256) + _cyl(TRIM, W1R - 0.01, W2R + 1, n=256))
    for k in range(4):
        m = m - tf(K.prism(gable, HP - RT - 0.3, 30.0), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]]).rotate((0, 0, 45 + 90 * k))
    m = m + _cyl(R_SH, EN[1] + AX_C, W0R + 0.01) + _cyl(RN, 21.0, EN[1] + AX_C + 0.01) + _cone(R_I, RN, 20.0, 21.01) + _cyl(R_I, COL_Z, 20.01)
    e, g0 = (EN[0] + EN[1]) / 2, GR_G - (RN - R_GR)
    groove = _cone(R_GR, RN + 1, e + g0, e + GR_G + 1) + _cone(RN + 1, R_GR, e - GR_G - 1, e - g0) + _cyl(R_GR, e - g0 - 0.01, e + g0 + 0.01)
    m = m - (_cyl(12, e - GR_G - 0.999, e + GR_G + 0.999) - groove)
    b = COL_Z + 1.5
    m = m + _cyl(R_COL, COL_Z, b) + _cone(R_COL, R_I - 0.1, b - 0.01, b + R_COL - R_I + 0.1)
    m = m + thread_body(TH_Z[0], TH_Z[1] + 0.02, n=120, da=3.0)
    return m + _cyl(RJ, EF[0] - 0.2, TH_Z[0] + 0.02)


# ═════════════════ 너트(원판 자기 좌표에서 핀이 원점 x) ═════════════════
@lru_cache(None)
def nut_local(plain=False):
    """plain = 나사산 대신 가장 넓은 반지름의 민구멍(벽 두께를 잴 때)"""
    x0, x1 = -NUT_OUT, NUT_IN
    m = bx(x0, x1, -NUT_HW, NUT_HW, NUT_Z0, NUT_TOP) + _cyl(PIN_R, NUT_TOP - 0.01, PIN_TOP)
    foot = Polygon([(FOOT_C - 6, -NUT_HW), (FOOT_C - 2.5, -ARM_T), (FOOT_C + 2.5, -ARM_T), (FOOT_C + 6, -NUT_HW),
                    (FOOT_C + 6, NUT_HW), (FOOT_C + 2.5, ARM_T), (FOOT_C - 2.5, ARM_T), (FOOT_C - 6, NUT_HW)])
    m = m + K.prism(foot, NUT_Z0, NUT_Z0 + FOOT_T)
    r = R_O + C_TH
    v = _cyl(r, x0 - RHO0 - 1, x1 - RHO0 + 1) if plain else thread_body(x0 - RHO0 - 1, x1 - RHO0 + 1, C_TH)
    k = r * math.sqrt(0.5)
    roof = Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k), (0, 0)])
    v = v + K.prism(roof, x0 - RHO0 - 1, x1 - RHO0 + 1)
    return m - from_axis(v).translate((RHO0, 0.0, 0.0))


# ═════════════════ 원판 ═════════════════
@lru_cache(None)
def disc_plan():
    g = K.gear(Z1, MOD, bl=BL)
    ann = circ(RF1 - 5.0).difference(circ(STUB_R + STUB_C + 4.5))
    solid = [box(-60, -12.5, 60, 12.5), box(-5, -60, 5, 60), box(-25, -60, 2, -26.5), box(-25, 26.5, 2, 60)]
    win = ann.difference(unary_union(solid)).buffer(-2.0).buffer(2.0)
    win = unary_union([q for q in getattr(win, "geoms", (win,)) if q.area > 60])
    return g.difference(win).difference(circ(STUB_R + STUB_C))


@lru_cache(None)
def far_plan():
    return box(EF[0], -EAR_TF, EF[1], EAR_TF).intersection(circ(EAR_RF, n=256))


@lru_cache(None)
def disc_local():
    m = K.prism(disc_plan(), D0, D1)
    t = math.tan(10.8 * DEG)            # 바퀴가 돌 때 모서리가 지나는 자리(가장자리는 이와 이 사이로)
    m = m - K.prism(Polygon([(42.8, -42.8 * t), (60, -60 * t), (60, 60 * t), (42.8, 42.8 * t)]), D1 - 1.2, D1 + 1)
    e = bx(EN[0], EN[1], -EAR_T, EAR_T, D1 - 0.01, EAR_TOP) ^ _cyl(EAR_RF, 0, 60, n=256)
    r = RN + CJ
    e = e - ax_x(unary_union([circ(r), box(-r, 0, r, 40)]), 0.0, ZS, EN[0] - 1, EN[1] + 1)
    m = m + (e - ax_t(teardrop(K.FIT_D / 2), (EN[0] + EN[1]) / 2, Z_EP, -EAR_T - 1, EAR_T + 1))
    e = K.prism(far_plan(), D1 - 0.01, EAR_TOPF)
    m = m + (e - ax_x(teardrop(RJ + CJ), 0.0, ZS, EF[0] - 1, EF[1] + 1))
    return m


# ═════════════════ 뒤 받침판 ═════════════════
def _pads():
    return [circ(5.7, K.hole(h)) for h in H_G] + [box(C[0] - 8, C[1] - 66, C[0] + 8, C[1] - 57.5)]


@lru_cache(None)
def back_plan():
    g = unary_union([box(C[0] - TW[1], C[1] - TW_H, C[0] + TW[1], C[1] + TW_H), box(C[0] - 13, C[1] - 66, C[0] + 13, P[1] + 10)])
    return unary_union([g.buffer(-3).buffer(3)] + [q.buffer(0.3) for q in _pads()])


@lru_cache(None)
def back_asm():
    m = K.prism(back_plan(), 0.0, BP_T) + _cyl(STUB_R, BP_T - 0.01, STUB_TOP, *C) + _cyl(STUB_R, BP_T - 0.01, POST_TOP, *P)
    for q in _pads():
        m = m + K.prism(q, BP_T - 0.01, F0)
    for c in [C, P] + [K.hole(h) for h in H_G]:
        m = m - _cyl(K.FIT_D / 2, -1, 60, *c, 48)
    return m


# ═════════════════ 앞 고리판(원판 축이 원점인 좌표로 만들어 옮김) ═════════════════
@lru_cache(None)
def rim_plan():
    w = Polygon([(0, 0)] + [(90 * math.cos(q * DEG), 90 * math.sin(q * DEG)) for q in (-RIM_A, -RIM_A / 2, 0, RIM_A / 2, RIM_A)])
    return rot2(circ(RIM[1], n=256).difference(circ(RIM[0], n=256)).intersection(w).difference(box(0, -T0, WIN[1], T0)), BETA0)


@lru_cache(None)
def front_plan():
    g = unary_union([circ(RO_F, n=192), LineString([(0, 60), (0, CD)]).buffer(14.0, 32), box(-TW[1] - 0.5, -TW_H - 0.5, TW[1] + 0.5, TW_H + 0.5)])
    blk = unary_union([box(47, -(T0 + 5), RIM[1], T0 + 5), box(60, -BLK_W - 0.7, BLK[1] + 0.5, BLK_W + 0.7)])
    g = unary_union([g, rot2(blk, BETA0), rim_plan()]).buffer(1.5).buffer(-1.5)
    g = g.difference(circ(RI_F, n=192)).difference(circ(COL_R + 0.4, (0, CD)))
    g = g.difference(rot2(box(WIN[0], -T0, WIN[1], T0), BETA0))
    return unary_union([g] + [box(min(s * (TW[0] - 0.3), s * TW[1]), -TW_H, max(s * (TW[0] - 0.3), s * TW[1]), TW_H) for s in (1, -1)])   # 안내 기둥 밑은 창에 안 잘리게


@lru_cache(None)
def front_asm():
    m = K.prism(front_plan(), F0, F1) + K.prism(rim_plan(), F0 + 1.0, RIM_TOP)
    m = m + bx(BLK[0], BLK[1], -BLK_W, BLK_W, F0 + 1.0, BLK_TOP).rotate((0, 0, BETA0))
    hole = ax_x(teardrop(K.FIT_D / 2), 0.0, ZT, 47.0, 95.0)
    m = m - hole.rotate((0, 0, BETA0))
    c = ARM_HW + G_GAP
    for s in (0.0, 180.0):
        t = bx(TW[0], TW[1], -TW_H, TW_H, F0 + 1.0, B1 + 0.3) - bx(TW[0] - 1, TW[1] + 1, -c, c, B0 - 0.3, 60)
        w, h = 5.0, B0 - 0.3 - 3.0                              # 바닥 밑을 비움(지붕은 45도)
        arch = Polygon([(-w, F1 + 2), (w, F1 + 2), (w, h - w), (0, h), (-w, h - w)])
        t = t - ax_x(arch, 0.0, 0.0, TW[0] - 1, TW[1] + 1)
        m = m + t.rotate((0, 0, s))
    m = m.translate((C[0], C[1], 0.0))
    for h in H_G:
        m = m - _cyl(K.FIT_D / 2, 0, 60, *K.hole(h), 48)
    return m


@lru_cache(None)
def cover_plan():
    g = box(-(TW[1] - TW[0]) / 2, -TW_H, (TW[1] - TW[0]) / 2, TW_H).buffer(-2).buffer(2)
    x = GX - (TW[0] + TW[1]) / 2
    return g.difference(K.fit_hole(x, 10)).difference(K.fit_hole(x, -10))


def cover_asm(s):
    m = K.prism(cover_plan(), CV0, CV1)
    return m.rotate((0, 0, 0.0 if s > 0 else 180.0)).translate((C[0] + s * (TW[0] + TW[1]) / 2, C[1], 0.0))


# ═════════════════ 홈 막대·손잡이·작은 톱니바퀴 ═════════════════
@lru_cache(None)
def bar_plan():
    """가운데 세로 홈, 양쪽 팔. GLM 이 짠 함수를 고쳐 씀"""
    r = PIN_R + SLOT_W
    ln = LineString([(0, -SLOT_H), (0, SLOT_H)])
    xw, xt, (y0, y1), ye = r + HEAD_W, r + HEAD_T, HEAD_YS, SLOT_H + r + HEAD_E
    hd = ln.buffer(r + HEAD_W, 32).intersection(Polygon([(xw, y0), (xt, y1), (xt, ye), (-xt, ye), (-xt, y1), (-xw, y0), (-xw, -y0), (-xt, -y1), (-xt, -ye), (xt, -ye), (xt, -y1), (xw, -y0)]))
    g = unary_union([box(-BAR_L, -ARM_HW, BAR_L, ARM_HW).buffer(-1.5).buffer(1.5), hd])
    return g.buffer(2.0).buffer(-2.0).difference(ln.buffer(r, 32))


def bar_asm(x):
    return K.prism(bar_plan(), B0, B1).translate((C[0] + x, C[1], 0.0))


@lru_cache(None)
def pinion_plan():
    g = K.gear(Z2, MOD, bl=BL)
    win = unary_union([circ(3.2, (16.2 * math.cos(k * 60 * DEG), 16.2 * math.sin(k * 60 * DEG)), 32) for k in range(6)])
    return g.difference(win).difference(affinity.rotate(K.hex_shape(0, 0, HEX_A + 0.3), HEX_ROT, origin=(0, 0)))


@lru_cache(None)
def crank_local():
    """손잡이(원점 = 축, 팔이 +y)"""
    arm = unary_union([circ(10.0), LineString([(0, 0), (0, RH)]).buffer(6.0, 32)])
    m = K.prism(arm, CR0, CR1) + _cyl(COL_R, D1 + 0.15, CR0 + 0.01) + K.prism(K.hex_shape(0, 0, HEX_A), D0, D1 + 0.16)
    m = m - _cyl(STUB_R + BORE_C, 0, POST_TOP + 0.5) - _cyl(K.TURN_D / 2, POST_TOP, 60, n=48)
    m = m - _cyl(R_SINK, CR1 - D_SINK, 60) - _cone(K.TURN_D / 2, R_SINK, CR1 - D_SINK - R_SINK + K.TURN_D / 2, CR1 - D_SINK + 0.001)
    return m - _cyl(K.FIT_D / 2, CR0 - 1, 60, 0, RH, 48)


def pin_angle(a):
    """원판(이 0번이 a 도 쪽)에 물리는 작은 톱니바퀴의 각"""
    return 270.0 - 180.0 / Z2 + (90.0 - a) * Z1 / Z2


def crank_angle(th):
    """손잡이 팔(+y)이 도는 각. 육각이라 60도씩 바꿔 끼울 수 있음"""
    return pin_angle(th + BETA0) + HEX_ROT + CR_OFF


# ═════════════════ 조립(원판 각 th: 0 = 태핏 바퀴가 핀 위) ═════════════════
def board_solid():
    m = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_C, H_P) + H_G:
        m = m - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 48)
    return m


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, 0.0))


def _sk(x, y, z0, L):
    return _cyl(K.SKEWER_D / 2, z0, z0 + L, x, y, 32)


@lru_cache(None)
def statics():
    d = {"뒤 받침판": back_asm(), "앞 고리판": front_asm(), "뒤판": board_solid(), "바닥판": base_floor(),
         "원판 꼬치": _sk(*C, STUB_TOP - SK_C, SK_C), "손잡이 축 꼬치": _sk(*P, BK, SK_P),
         "오른쪽 덮개": cover_asm(1), "왼쪽 덮개": cover_asm(-1)}
    for i, h in enumerate(H_G):
        d[f"안내 꼬치 {i + 1}"] = _sk(*K.hole(h), BK, SK_G)
    tp = ax_x(circ(RT, n=32), 0.0, ZT, BLK[1] - TP_L, BLK[1])
    d["태핏 핀 꼬치"] = place(tp, BETA0)
    z = Z_RING
    d["손잡이 축 고리"] = _cyl(K.RING_OD / 2, z, z + 2, *P, 48) - _cyl(K.RING_D / 2, z - 1, z + 3, *P, 48)
    return d


def movers(th, ph=None, rho=None):
    p_, r_ = turned(th)
    ph, rho = p_ if ph is None else ph, r_ if rho is None else rho
    a = th + BETA0
    ep = ax_t(circ(K.SKEWER_D / 2, n=32), 0.0, Z_EP, -SK_E / 2, SK_E / 2)
    q = crank_angle(th)
    cr = lambda m: m.rotate((0, 0, q)).translate((*P, 0.0))   # noqa: E731
    return {"원판": place(disc_local(), a), "나사": place(from_axis(screw_axis().rotate((0, 0, -ph))), a),
            "너트": place(nut_local().translate((-rho, 0, 0)), a), "홈 막대": bar_asm(-rho * math.cos(a * DEG)),
            "귀 꼬치": place(ep.translate(((EN[0] + EN[1]) / 2, 0, 0)), a),
            "작은 톱니바퀴": K.prism(rot2(pinion_plan(), pin_angle(a), P), D0, D1),
            "손잡이": cr(crank_local()), "손잡이 꼬치": cr(_sk(0, RH, CR0, SK_H))}


def all_solids(th):
    return {**statics(), **movers(th)}


def overlaps(d, only=None):
    keys, worst, who = list(d), 0.0, ""
    for i, a in enumerate(keys):
        for b in keys[i + 1:]:
            if {a, b} == {"뒤판", "바닥판"} or (only and a not in only and b not in only):
                continue
            v = hit(d[a], d[b])
            if v > worst:
                worst, who = v, f"{a}~{b}"
    return worst, who


# ═════════════════ 무게·놀음(입체로 잼) ═════════════════
@lru_cache(None)
def masses():
    """속을 꽉 채운 무게(그램)"""
    return {k: float(m.volume()) * RHO_PLA for k, m in dict(원판=disc_local(), 나사=screw_axis(), 너트=nut_local(), 막대=bar_asm(0), 손잡이=crank_local(), 톱니=K.prism(pinion_plan(), D0, D1)).items()}


def _bis(hits, hi, it=14):
    """0(안 닿음)에서 hi 까지 늘려 처음 닿는 값. 안 닿으면 hi"""
    if not hits(hi):
        return hi
    lo = 0.0
    for _ in range(it):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if hits(m) else (m, hi)
    return lo


def _screw_d(ph):
    return from_axis(screw_axis().rotate((0, 0, -ph)))


@lru_cache(None)
def nut_play():
    """나사 각(걸음 0, 1.5, 3, 4)에서 너트가 앞뒤로 노는 양: (걸음, 안쪽, 바깥쪽)"""
    out = []
    for n in (0.0, 1.5, 3.0, 4.0):
        sc = _screw_d(90.0 * n)
        r = RHO0 + STEP * n
        nut = lambda q: nut_local().translate((-(r + q), 0, 0))   # noqa: E731
        out.append((float(n), _bis(lambda q: hit(sc, nut(-q)) > 1e-3, 1.5, 9), _bis(lambda q: hit(sc, nut(q)) > 1e-3, 1.5, 9)))
    return out


@lru_cache(None)
def stops():
    """너트가 안쪽 턱과 먼 쪽 귀에 닿는 핀 자리(나사는 그 자리에 맞게 돌려 둠)"""
    out = []
    for sg, r0 in ((-1, RHO0), (1, RHO0 + STEP * N_STEP)):
        def h(q, sg=sg, r0=r0):
            r = r0 + sg * q
            return hit(nut_local().translate((-r, 0, 0)), _screw_d(90.0 * (r - RHO0) / STEP)) + hit(nut_local().translate((-r, 0, 0)), disc_local()) > 1e-3
        out.append(r0 + sg * _bis(h, 2.5))
    return out


@lru_cache(None)
def lash():
    """(이 사이로 손잡이가 헛도는 각, 막대가 노는 폭): 톱니 맞물림은 실제 윤곽을 흔들어, 너트는 입체로, 핀·축 방향 틈은 치수로"""
    back = max(sum(_bis(lambda q: rot2(K.gear(Z2, MOD, bl=BL), pin_angle(BETA0 + t) + sg * q, P).intersection(rot2(K.gear(Z1, MOD, bl=BL), BETA0 + t, C)).area > 1e-4, 5.0) for sg in (1, -1)) for t in (0.0, 1.8, 3.6, 5.4))
    hexa = 2 * math.degrees(0.15 / (HEX_A / 2 / math.cos(math.pi / 6) / 2))
    a = max(i + o for _, i, o in nut_play())
    return back + hexa, a + 2 * SLOT_W + 2 * AX_C


# ═════════════════ 막대가 안내에서 안 끼임 ═════════════════
def bar_factor(mu, psi, dr, rho):
    """핀이 막대를 1 N 으로 밀 때 안내 두 곳에서 생기는 마찰(가장 나쁜 닿는 곳). 1 이상이면 끼임"""
    x, y = rho * math.cos(psi), rho * math.sin(psi)
    s = -1.0 if dr * math.sin(psi) > 0 else 1.0                # 막대가 가는 쪽
    V = mu * (1.0 if dr * math.cos(psi) > 0 else -1.0)         # 홈 벽에서 핀이 미끄러지며 막대를 위아래로 끄는 힘
    w = 0.0
    for xl in (-TW[0], max(-TW[1], x - BAR_L)):                # 막대 끝이 안내 안에 있으면 닿는 곳은 막대 끝까지
        for xr in (TW[0], min(TW[1], x + BAR_L)):
            for t in (1, -1):                                  # 안내 마찰이 막대 위·아래 면에 걸리는 비틀림
                M = (x - xl) * V - y * s + t * mu * ARM_HW
                nr = -M / (xr - xl)
                nl = -V - nr
                w = max(w, mu * (abs(nr) + abs(nl)))
    return w


@lru_cache(None)
def bar_lock():
    def bad(mu):
        return max(bar_factor(mu, i * math.pi / 90, dr, r) for i in range(180) for dr in (1, -1) for r in (RHO0, RHO0 + STEP * N_STEP)) >= 1.0
    lo, hi = 0.1, 2.0
    for _ in range(16):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if bad(m) else (m, hi)
    return lo


# ═════════════════ 너트가 나사에서 안 끼임(n151 의 너트 힘 평형을 이 모양에 맞춤) ═════════════════
RM = (R_O + R_I) / 2
LAM = math.atan(LEAD / (2 * math.pi * RM))
RC = R_I + C_TH
NUT_LEN = NUT_IN + NUT_OUT
NUT_CASES = [(xg, (ey, ez)) for xg in (-2.5, 2.5) for ey, ez in ((0.0, 0.0), (0.45, -1.9), (-0.45, -1.9), (0.0, -2.35), (0.0, -1.45), (0.45, 0.0), (-0.45, 0.0), (0.0, 0.45), (0.0, -0.45))]


def nut_solve(mu, xg, e, loads=None):
    """너트 하나의 힘 평형(너트를 1 N 으로 밀 때). 나사가 너트를 돌리려는 힘은 발 하나만 원판 면에 눌려 버티고(가장 나쁜 쪽), 그 마찰이 너트를 비틀면
    너트 구멍 두 끝이 나사에 눌림. 미지수: 나사산 힘, 두 끝이 앞뒤·옆으로 눌리는 힘 넷, 발을 미는 힘. 모든 접촉에 마찰 mu.
    loads = [(힘, 걸리는 점)]: 홈 막대가 너트 핀을 미는 힘처럼 나사 축에서 떨어진 곳에 걸리는 1 N 들(이때는 어느 쪽 발이든). 없으면 나사 축에 걸린 1 N.
    짐마다 나사를 돌리는 데 드는 돌림힘. 하나라도 안 풀리면(잠김) None"""
    fn = math.atan(math.cos(LAM) / FL)
    ph = math.atan(mu / math.cos(fn))
    if LAM + ph >= math.pi / 2:
        return None
    k = RM * math.tan(LAM + ph)
    lc = math.atan(LEAD / (2 * math.pi * RC))
    vt, va, h = math.cos(lc), math.sin(lc), ZS - NUT_Z0
    b = np.array([[1.0, 0, 0, 0, 0, 0]] if loads is None else [np.r_[-np.array(F), -np.cross(r, F)] for F, r in loads]).T
    best = np.full(b.shape[1], -1.0)
    for ft, *sg in itertools.product((-1,) if loads is None else (-1, 1), *[(1, -1)] * 4):
        A = np.zeros((6, 6))

        def put(c, F, r):
            A[:3, c] += F
            A[3:, c] += np.cross(r, F)
        put(0, np.array([1.0, 0, 0]), np.array([0, e[0], e[1]]))
        A[3, 0] += k
        for i, (x, ax) in enumerate(((-NUT_LEN / 2, 2), (NUT_LEN / 2, 2), (-NUT_LEN / 2, 1), (NUT_LEN / 2, 1))):
            n = np.zeros(3)
            n[ax] = 1.0
            q = sg[i]
            tv = np.cross(np.array([1.0, 0, 0]), q * n) * vt
            put(i + 1, n + q * mu * (tv + np.array([-va, 0, 0])), np.array([x, 0, 0]) + q * n * RC)
        put(5, np.array([-mu, 0, 1.0]), np.array([xg, ft * ARM_T, -h]))
        try:
            u = np.linalg.solve(A, b)
        except np.linalg.LinAlgError:
            continue
        ok = (u[0] > -1e-9) & (u[5] > -1e-9) & np.all((u[1:5] >= -1e-12) == (np.array(sg)[:, None] > 0) | (np.abs(u[1:5]) < 1e-9), axis=0)
        best = np.where(ok, np.maximum(best, u[0] * k + mu * vt * RC * np.abs(u[1:5]).sum(axis=0)), best)
    return None if best.min() < 0 else best


@lru_cache(None)
def nut_T(mu):
    v = [nut_solve(mu, *c) for c in NUT_CASES]
    return None if any(x is None for x in v) else float(max(x.max() for x in v))


PIN_ARM = (B0 + B1) / 2 - ZS                       # 막대가 핀을 미는 높이(나사 축에서)


@lru_cache(None)
def nut_Tp(mu):
    """막대가 너트 핀을 1 N 으로 미는 채 나사가 도는 경우: 나사 축과 이루는 각 0~180도(15도마다, 축 쪽은 늘 막는 쪽으로), 핀이 너트 가운데에서 앞·뒤 어느 쪽에 있어도"""
    ld = [((-math.cos(a * DEG), math.sin(a * DEG), 0.0), (px, 0.0, PIN_ARM)) for a in range(-90, 91, 15) for px in (-FOOT_C, FOOT_C)]
    v = [nut_solve(mu, xg, e, ld) for xg, e in NUT_CASES]
    return None if any(x is None for x in v) else float(max(x.max() for x in v))


@lru_cache(None)
def nut_lock():
    mu = 0.1
    for st in (0.05, 0.01):
        while mu < 1.5 and nut_T(round(mu + st, 3)) is not None and (st < 0.05 or nut_Tp(round(mu + st, 3)) is not None):
            mu = round(mu + st, 3)
    while nut_Tp(mu) is None:
        mu = round(mu - 0.01, 3)
    return mu


# ═════════════════ 핀이 바퀴를 돌리는 힘 ═════════════════
@lru_cache(None)
def push_contacts():
    """핀이 바퀴를 밀 때 닿는 곳(실제 단면): [(d, 바퀴 각, 닿는 점, 바퀴를 미는 쪽)]"""
    out = []
    for d, lo, hi in engage():
        if not -7.0 <= d <= 7.0 or hi - lo > 12:
            continue
        g = affinity.rotate(wheel_plans()[1], -(lo - 0.25), origin=(0, 0))
        pin = affinity.translate(_fixed2(RAIL_GAP)[1], -d, 0)
        q = g.intersection(pin)
        if q.is_empty:
            continue
        c = np.array(q.centroid.coords[0])
        n = c - np.array([-d, -HP])
        out.append((d, lo, c, n / np.linalg.norm(n)))
    return out


def _amp():
    """핀 힘 1 N 이 두 귀에 거는 힘(바퀴 쪽, 먼 쪽)"""
    a, b, w = sum(EN) / 2, sum(EF) / 2, R_W
    return (w - b) / (a - b), (w - a) / (a - b)


def push_force(d, c, n, mu):
    """핀이 바퀴를 1 N 으로 밀 때 바퀴가 받는 힘(마찰은 핀이 홈 벽을 스치는 실제 쪽)과, 굴대 마찰을 빼고 나사를 돌리는 데 남는 돌림힘"""
    e = engage()
    sl = float(np.interp(d, [q[0] for q in e][1:-1], np.gradient([q[1] for q in e], 0.25)[1:-1])) * DEG
    t = np.array([-n[1], n[0]])
    rel = np.array([-1.0, 0.0]) + sl * np.array([-c[1], c[0]])          # 바퀴에서 본 핀의 빠르기(바퀴는 시계 쪽으로 돎)
    f = n + mu * (1.0 if rel @ t > 0 else -1.0) * t
    a1, a2 = _amp()
    return f, -(c[0] * f[1] - c[1] * f[0]) - mu * (a1 * RN + a2 * RJ)


@lru_cache(None)
def push_lock():
    lo, hi = 0.1, 2.5
    for _ in range(18):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if min(push_force(d, c, n, m)[1] for d, _, c, n in push_contacts()) > 0 else (lo, m)
    return lo


# ═════════════════ 손잡이 ═════════════════
Z_HAND = CR0 + SK_H - FING_L / 2


def crank_lock(z):
    """손가락 하나로 높이 z 에서 옆으로만 밀 때(15도 비스듬한 것도) 손잡이가 잠기기 시작하는 마찰"""
    zt, zb, r = POST_TOP, D0 + 1.0, STUB_R
    nt = (z - zb) / (zt - zb)
    s = nt + abs(nt - 1.0)
    v = [RH / (r * s)]
    c, t = math.cos(15 * DEG), math.sin(15 * DEG)              # 뒤로 15도 눌러 밂: 뒤 받침판에 눌리는 면 마찰과 비틀림
    m2 = t * RH / (zt - zb)
    v.append(c * RH / (r * (c * s + 2 * m2) + COL_R * t))
    v.append(c * RH / (r * (c * s + 2 * m2)))                  # 손 힘이 옆으로 15도 치우침
    return min(v)


@lru_cache(None)
def slow_force(mu, dyn=0.0):
    """천천히(dyn = 1초에 원판이 도는 바퀴 수면 그만큼 빠르게) 돌릴 때 손잡이에 드는 힘(뉴턴): (핀이 걸리지 않을 때, 핀이 바퀴를 돌릴 때, 핀 힘)"""
    w = {k: v * G_ACC / 1000 for k, v in masses().items()}
    om = 2 * math.pi * dyn
    fac = max(bar_factor(mu, i * math.pi / 90, 1, RHO0 + STEP * N_STEP) for i in range(180))
    acc = (RHO0 + STEP * N_STEP) / 1000 * om * om * masses()["막대"] / 1000
    fb = (mu * 1.8 * w["막대"] + acc) / (1 - fac)
    base = fb * (RHO0 + STEP * N_STEP) + mu * (w["원판"] + w["나사"] + w["너트"]) * (STUB_R + STUB_C)
    v = R_W * om                                               # mm/s
    ds, vs = _phi_table()
    d2 = float(np.abs(np.gradient(np.gradient(np.convolve(np.r_[[vs[0]] * 4, vs, [vs[-1]] * 4], np.ones(9) / 9, "valid"), ds), ds)).max()) * DEG   # rad/mm2
    ine = K.to_mesh(screw_axis())
    izz = float(ine.moment_inertia[2][2]) * RHO_PLA            # g mm2
    alpha = d2 * v * v
    t_in = izz * alpha * 1e-6                                  # N mm
    f_nut = w["너트"] + masses()["너트"] / 1000 * (alpha * LEAD / (2 * math.pi)) / 1000
    ts = nut_T(mu) * f_nut + nut_Tp(mu) * fb + mu * (w["나사"] + w["너트"] + fb) * RN + t_in
    pf = [push_force(d, c, n, mu) for d, _, c, n in push_contacts()]
    pin = ts / min(q for _, q in pf)
    turn = base + max(ts / q * -f_[0] for f_, q in pf) * R_W
    cr = lambda t: (t * Z2 / Z1 * 1.05 + mu * (t / RP1 + w["손잡이"] + w["톱니"]) * STUB_R) / (RH - mu * STUB_R * 3)   # noqa: E731
    return cr(base), cr(turn), pin


@lru_cache(None)
def jam():
    """너트가 멈춤에 막혔는데 손잡이를 10 N 으로 억지로 더 돌릴 때: (핀 힘, 나사 돌림힘, 너트가 멈춤을 미는 힘)의 최댓값. 막히는 자리에서 핀이 닿는 곳만"""
    return tuple(max(jam_at(mu)[i] for mu in (0.0,) + MUS) for i in range(3))


@lru_cache(None)
def jam_at(mu):
    a_ = [(stops()[1] - RHO0 - STEP * N_STEP) / STEP * 90, (RHO0 - stops()[0]) / STEP * 90]       # 두 끝(거꾸로 돌릴 때는 거울상)
    lo = min(a_)
    hi = max(a_) + max(a + b for _, a, b in nut_play()) / STEP * 90
    F = T = Q = 0.0
    for _ in (0,):
        for d, p, c, n in push_contacts():
            if lo - 5 <= p <= hi + 5:
                f, tq = push_force(d, c, n, mu)
                k = T_DISC / R_W / -f[0]
                fn = math.atan(math.cos(LAM) / FL)
                F, T = max(F, k * math.hypot(1, mu)), max(T, k * tq)
                Q = max(Q, k * tq / (RM * math.tan(LAM + math.atan(mu / math.cos(fn)))))
    return F, T, Q


# ═════════════════ 1초 두 바퀴로 돌리다가 부딪힐 때 ═════════════════
RPS_FAST, E_HIT = 2.0, 3500.0                      # 손잡이 빠르기(n128 조건), 단단한 쪽 플라스틱 굳기(힘이 커져 불리)
X_ST = 20.5                                        # 나사 축이 굵은 몸에서 귀 쪽 굵기로 바뀌는 곳


@lru_cache(None)
def lobes():
    """핀이 닿는 자리마다 태핏 바퀴 날개 뿌리(홈 바닥 사이 가장 좁은 곳)의 굽힘: 핀 힘 1 N 에 걸리는 응력(뒤에 붙은 면 층 사이, 뿌리)"""
    s, d = RT + SLOT_C, HP - RT - 0.3
    y0, hw = (d + s) / math.sqrt(2), (d - s) / math.sqrt(2)
    out = 0.0
    for mu in (0.0,) + MUS:
        for dd, p, c, n in push_contacts():
            f = push_force(dd, c, n, mu)[0]
            for k in range(4):
                u = np.array([math.cos((90 * k - p) * DEG), math.sin((90 * k - p) * DEG)])
                r = c - y0 * u
                if r @ u > 0 and abs(c @ np.array([-u[1], u[0]])) < c @ u:             # 닿은 점이 있는 날개
                    out = max(out, abs(r[0] * f[1] - r[1] * f[0]) / ((W2R - W1R) * (2 * hw) ** 2 / 6) + abs(f @ u) / ((W2R - W1R) * 2 * hw))
    # 날개는 뿌리와 뒤쪽 네모 몸, 두 면에 붙어 있음. 핀 힘이 바깥쪽으로 치우쳐(세모꼴) 걸린다고 보고 두 면이 굳기대로 나눠 받음.
    # 0.5 mm 칸으로 나눈 유한 요소 셈(막히는 자리)과 견줌: 뒤 면 층 사이 1 N 에 0.08~0.10(홈 안쪽 모서리 바로 옆 한 칸만 0.12~0.15), 뿌리 둘레 0.14~0.19
    lob = wheel_plans()[1].intersection(box(-30, y0, 30, 30))
    yy = np.linspace(y0 + 1e-3, lob.bounds[3] - 1e-3, 200)
    ww = np.array([lob.intersection(LineString([(-30, v), (30, v)])).length for v in yy])
    ib, la, lr, ax = float((ww ** 3 / 12).sum() * (yy[1] - yy[0])), (W2R - W1R) - (W2R - BLK[1] + TP_L) / 3, HP + 0.5 - y0, W2R - W1R
    sh = 1.2 * 2 * 1.35
    cb, cr = la ** 3 / 3 / ib + sh * la / lob.area, lr ** 3 / 3 / (ax * (2 * hw) ** 3 / 12) + sh * lr / (ax * 2 * hw)
    return math.hypot(la * ww.max() / 2 / ib, math.sqrt(3) / lob.area), out * cb / (cb + cr)


@lru_cache(None)
def shaft_k():
    """바퀴를 옆으로 미는 힘에 나사 축이 휘는 굳기(N/mm). 바퀴 쪽 귀 바깥 끝과 먼 쪽 귀에서 받침"""
    a, b = EN[1], EF[1]
    x = np.linspace(b, R_W, 2001)
    r = np.where(x < X_ST, R_I, np.where(x < W0R, RN, WA))
    m = np.where(x > a, R_W - x, (R_W - a) * (x - b) / (a - b))
    return E_HIT / float(np.sum(m * m / (math.pi * r ** 4 / 4)) * (x[1] - x[0]))


@lru_cache(None)
def stop_hit():
    """손잡이를 1초에 두 바퀴로 돌리다가 너트가 멈춤에 막힐 때. 도는 것 모두의 기세(속을 꽉 채운 무게)를 나사 축의 휨과 비틀림이 받고, 그동안 손은 10 N 으로 계속 밂.
    안쪽 턱(나사 안에서 끝남)과 먼 쪽 귀(귀도 휨)를 따로. {끝: (핀 힘, 나사 돌림힘, 멈춤을 미는 힘)}, 기세(밀리줄)"""
    izz = lambda m: float(K.to_mesh(m).moment_inertia[2][2]) * RHO_PLA + float(m.volume()) * RHO_PLA * float(np.sum(np.array(K.to_mesh(m).center_mass[:2]) ** 2))   # noqa: E731
    w = 2 * math.pi * RPS_FAST * Z2 / Z1
    i1 = izz(disc_local()) + izz(from_axis(screw_axis())) + izz(nut_local().translate((-RHO0 - STEP * N_STEP, 0, 0)))
    i2 = izz(crank_local()) + izz(K.prism(pinion_plan(), D0, D1))
    en = 0.5e-6 * (i1 * w * w + i2 * (w * Z1 / Z2) ** 2)       # N mm(= 밀리줄)
    kt = E_HIT / 2.7 / ((W0R - X_ST) / (math.pi * RN ** 4 / 2) + (X_ST + 6.0) / (math.pi * R_I ** 4 / 2))
    ey = E_HIT * 2 * EAR_TF * 0.9 * (EF[1] - EF[0]) ** 3 / 12 * 3 / (ZS - D1) ** 3
    out = {}
    for end in ("안쪽 턱", "먼 쪽 귀"):
        best = (0.0, 0.0, 0.0)
        for mu in MUS:
            f, t, q = jam_at(mu)
            c = 1 / shaft_k() + (t / f) ** 2 / kt + ((q / f) ** 2 / ey if end == "먼 쪽 귀" else 0.0)
            g = 1 + math.sqrt(1 + 2 * en / (c * f * f))
            best = tuple(max(x, g * y) for x, y in zip(best, (f, t, q)))
        out[end] = best
    return out, en


@lru_cache(None)
def entry_hit():
    """손잡이 1초 두 바퀴에서 핀이 멈춰 있던 바퀴를 처음 칠 때와, 다 돈 바퀴가 고리 길에 부딪혀 설 때(n153 방식: 힘 = 빠르기 곱하기 무게와 굳기의 제곱근). (치는 힘, 멈추는 힘, 그때 나사 축을 휘는 힘)"""
    v = R_W * 2 * math.pi * RPS_FAST * Z2 / Z1
    sc = K.to_mesh(screw_axis())
    izz = float(sc.moment_inertia[2][2]) * RHO_PLA * 1e-6
    mw = float((screw_axis() ^ bx(-40, 40, -40, 40, EN[1], 99)).volume()) * RHO_PLA * 1e-6      # 귀 밖으로 나온 바퀴 쪽
    kc = math.pi / 4 * 2000.0 / 2 / (1 - 0.35 ** 2) * (W2R - W1R)
    f1 = fb = 0.0
    for d, _, c, n in push_contacts():
        arm = abs(c[0] * n[1] - c[1] * n[0])
        if d < 0:
            f1 = max(f1, v * abs(n[0]) * math.sqrt(kc / (1 / mw + arm ** 2 / izz)))
            fb = max(fb, v * abs(n[0]) * math.sqrt(mw * shaft_k()))
    e = engage()
    om = v * float(np.gradient([q[1] for q in e], 0.25)[2:-2].max()) * DEG
    return f1, om * math.sqrt(izz * kc), max(fb, om * WA * math.sqrt(mw * shaft_k()))


# ═════════════════ 응력 ═════════════════
def arc_beam(R, a0, a1, al, load, width, n=180, nu=0.35):
    """양 끝이 물린 고리 조각(가운데 반지름 R, a0~a1 도)을 al 도에서 앞뒤로 누를 때 가장 큰 응력과 그 자리. width(각) = 단면을 이루는 네모들 [(폭, 높이)].
    끊은 끝의 힘 하나·굽힘 둘을 변위 0 으로 푸는 셈. GLM 이 짠 함수를 확인해 줄여 씀"""
    th = np.linspace(a0 * DEG, a1 * DEG, n + 1)
    sec = [width(float(q)) for q in np.degrees(th)]
    W = np.array([sum(w * h * h / 6 for w, h in r) for r in sec])
    EI = np.array([sum(w * h ** 3 / 12 for w, h in r) for r in sec])
    J = np.array([sum(max(w, h) * min(w, h) ** 3 / 3 for w, h in r) for r in sec])
    mn = np.array([max(min(w, h) for w, h in r) for r in sec])
    mr, tq, d1 = np.zeros((4, n + 1)), np.zeros((4, n + 1)), a1 * DEG - th
    mr[1], tq[1] = R * np.sin(d1), R * (1 - np.cos(d1))
    mr[2], tq[2], mr[3], tq[3] = np.cos(th), -np.sin(th), np.sin(th), np.cos(th)
    m = th < al * DEG
    d0 = al * DEG - th[m]
    mr[0, m], tq[0, m] = load * R * np.sin(d0), load * R * (1 - np.cos(d0))
    wq = np.full(n + 1, th[1] - th[0])
    wq[0] = wq[-1] = wq[0] / 2
    GJ = J / (2 * (1 + nu))
    A = np.array([[np.sum(wq * (mr[i] * mr[j] / EI + tq[i] * tq[j] / GJ)) for j in range(4)] for i in range(4)])
    X = np.r_[1.0, np.linalg.solve(A[1:, 1:], -A[1:, 0])]
    vm = np.sqrt((X @ mr / W) ** 2 + 3 * ((X @ tq) * mn / J) ** 2)
    k = int(np.argmax(vm))
    return float(vm[k]), float(np.degrees(th[k]))


def _ring_sec(q):
    """앞 고리판 단면(각 q 도)"""
    t, h = abs((q - BETA0 + 180) % 360 - 180), F1 - F0
    if t < math.degrees(math.asin(T0 / 47.0)):
        return [(RIM[1] - WIN[1], h + RIM_TOP - F1)]
    return [(RO_F - RI_F, h)]


@lru_cache(None)
def ring_stress():
    e = math.degrees(math.asin(TW_H / RO_F))
    return max([arc_beam((RI_F + RO_F) / 2, e, 180 - e, a, HAND, _ring_sec) for a in range(20, 165, 8)] + [arc_beam((RI_F + RO_F) / 2, 180 + e, 360 - e, a, HAND, _ring_sec) for a in range(200, 345, 8)])


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계). 손잡이를 10 N 으로 억지로 돌리고, 홈 막대는 손으로 50 N 까지 붙잡거나(그보다 작게 버티면 그 힘), 다섯째 바퀴에서 너트가 귀에 막힌 채 핀을 미는 경우"""
    fit, z_b = K.FIT_D, (B0 + B1) / 2
    fbar = lambda y: min(HOLD, T_DISC / max(abs(y), 1e-6))   # noqa: E731  막대를 붙잡을 때 핀 힘
    L, tb = SLOT_H + PIN_R + SLOT_W, B1 - B0
    wy = lambda q: float(np.interp(q, HEAD_YS, (HEAD_W, HEAD_T)))   # noqa: E731  그 높이의 홈 벽 두께
    wall = 0.0                                                  # 막대 홈 벽: 팔이 붙은 가운데와 위·아래 끝에 물린 보
    for y in np.arange(ARM_HW, RHO0 + STEP * N_STEP + 0.5, 0.5):
        a, b = y - ARM_HW, L - y
        S = a + b
        ma, mb, mp = -a * b * b / S ** 2, -a * a * b / S ** 2, 2 * a * a * b * b / S ** 3
        wall = max(wall, fbar(y) * max(abs(float(np.interp(q, (ARM_HW, y, L), (ma, mp, mb)))) / (tb * wy(q) ** 2 / 6) for q in np.arange(ARM_HW, L + 0.01, 0.5)))
    arm = max(fbar(y) * y for y in np.arange(1.0, 26.6, 0.5)) / (tb * (2 * ARM_HW) ** 2 / 6) + HOLD / (tb * 2 * ARM_HW)
    e1, e2 = sum(EN) / 2, sum(EF) / 2
    span = e1 - e2
    core = shaft = groove = far = 0.0
    fp, ts, th = jam()
    for rho in np.arange(RHO0, RHO0 + STEP * N_STEP + 0.1, 1.0):
        rn, rf = HOLD * (-rho - e2) / span, HOLD * (e1 + rho) / span
        core = max(core, rn * (e1 + rho) / _w(2 * R_I))
        shaft = max(shaft, rn * (e1 - 21.0) / _w(2 * RN))
        groove = max(groove, (rn * 3.0) / _w(2 * R_GR))
        far = max(far, rf * (EF[1] + 0.4 - e2) / _w(2 * RJ))
    groove = max(groove, fp * (R_W - e1) / _w(2 * R_GR))
    ear_w = EN[1] - EN[0]
    rn_max = HOLD * (-RHO0 - e2) / span
    rf_max = HOLD * (e1 + RHO0 + STEP * N_STEP) / span
    ear_n = rn_max * (ZS - (ZS - RN - CJ)) / (ear_w * (EAR_T - RN - CJ) ** 2 / 6)
    fa = far_plan()
    cx, yy = fa.centroid.x, np.linspace(-EAR_TF, EAR_TF, 401)
    ln = [fa.intersection(LineString([(-60, y), (0, y)])) for y in yy]
    iy = sum(((q.bounds[2] - cx) ** 3 - (q.bounds[0] - cx) ** 3) / 3 for q in ln if not q.is_empty) * (yy[1] - yy[0])
    ear_f = max(HOLD, th) * (ZS - D1) / (iy / max(EF[1] - cx, cx - EF[0]))
    ear_nz = HOLD * (Z_EP - D1) / (2 * EAR_T * ear_w ** 2 / 6)
    wing_t = max(HOLD * (z_b - ZS), ts) / ARM_T
    wing = wing_t * (ARM_T - NUT_HW) / (10.0 * FOOT_T ** 2 / 6)
    teeth = T_DISC / RP1 / math.cos(20 * DEG) * (2.25 * MOD) / ((D1 - D0) * (1.9 * MOD) ** 2 / 6)
    post = HAND * (Z_HAND - BP_T) / _w(2 * STUB_R, fit)
    sw = min(2 * 13.0, 2 * (STUB_R + 6)) - fit
    plate = HAND * (Z_HAND - BP_T / 2) / (sw * BP_T ** 2 / 6) / 2     # 기둥 둘레 판은 위아래 두 쪽이 나눠 버팀
    pull = HAND * RH / _w(2 * STUB_R, fit)
    crank = HAND * math.hypot(Z_HAND - CR0, RH) / (2 * 6.0 * (CR1 - CR0) ** 2 / 6)
    side = HAND * (RH - 8) / ((CR1 - CR0) * 12.0 ** 2 / 6)
    ring = ring_stress()[0]
    tow = HOLD * (B1 - F1) / ((TW[1] - TW[0]) * (TW_H - ARM_HW - G_GAP) ** 2 / 6)
    ep = HOLD * (2 * (RN + CJ) + 5.0) / 4 / _w(K.SKEWER_D)
    tp = fp * (BLK[0] - (BLK[1] - TP_L)) / _w(K.SKEWER_D)
    hd = HAND * FING_L / _w(K.SKEWER_D) + HAND * (Z_HAND - CR1) / _w(K.SKEWER_D)
    pin = HOLD * (B1 - NUT_TOP) / _w(2 * PIN_R)
    hs, _ = stop_hit()
    hf, ht = max(v[0] for v in hs.values()), max(v[1] for v in hs.values())
    f1, f2, fs = entry_hit()
    a_, b_ = EN[1], EF[1]
    m_ = max(hf, fs) * (R_W - a_)                               # 바퀴 쪽 귀 바깥 끝에서 굽히는 힘
    tors = math.sqrt(3) * max(ht, jam()[1]) / (math.pi * R_GR ** 3 / 2)
    h_gr = math.hypot(m_ * (e1 + GR_G - b_) / (a_ - b_) / _w(2 * R_GR), tors)
    lob = max(hf, f1, fp)
    peg = max(hf, f1) * (BLK[0] - (BLK[1] - TP_L)) / _w(K.SKEWER_D)
    qh = max(v[2] for v in hs.values())
    e_hit = hs["먼 쪽 귀"][2] * (ZS - D1) / (iy / max(EF[1] - cx, cx - EF[0]))
    tip_h = max(qh, th) * (R_O - R_I) / 2 / (2 * math.pi * R_I * (CREST + 2 * (R_O - R_I) / FL) ** 2 / 6)      # 나사산 한 바퀴가 혼자 받을 때
    pf_, rw, rh, rr = max(hf, f1), RIM[1] - RIM[0], RIM_TOP - F0, sum(RIM) / 2                      # 핀 블록은 창을 건너지르는 테 가운데에 달림(양 끝 물린 보)
    rim = pf_ * (rr - (W2R + BLK[1] - TP_L) / 2) / 2 / (rh * rw ** 2 / 6) + pf_ / 2 / (rh * rw) + 0.5 * pf_ * 2 * T0 / 8 / (rw * rh ** 2 / 6)
    hit_rows = [("그때 핀 블록을 버티는 테", rim, LIM_P), ("빨리 돌리다 멈춤에 막힐 때 골", h_gr, LIM_X), ("그때 귀 바로 밖 굴대", math.hypot(m_ / _w(2 * RN), tors), LIM_X), ("그때 먼 쪽 귀 뿌리", e_hit, LIM_X), ("그때 나사산 한 줄", tip_h, LIM_X),
                ("태핏 바퀴 날개 뒤 면(막힐 때와 핀이 칠 때)", lobes()[0] * lob, LIM_X), ("태핏 바퀴 날개 뿌리", lobes()[1] * lob, LIM_P), ("그때 태핏 핀 꼬치", peg, LIM_SK), ("바퀴가 고리 길에 부딪혀 서는 자리를 누르는 힘", f2 / ((W1R - W0R) * 1.0), LIM_P)]
    return hit_rows + [("너트 핀 뿌리", pin, LIM_X), ("나사 골(너트 자리)", core, LIM_X), ("나사 축 가운데", shaft, LIM_X), ("귀 꼬치가 지나는 골", groove, LIM_X), ("나사 먼 쪽 굴대", far, LIM_X),
            ("바퀴 쪽 귀의 옆벽", ear_n, LIM_X), ("바퀴 쪽 귀 뿌리", ear_nz, LIM_X), ("먼 쪽 귀 뿌리", ear_f, LIM_X), ("너트 발", wing, LIM_P), ("홈 막대의 홈 벽", wall, LIM_P), ("홈 막대 팔", arm, LIM_P),
            ("안내 기둥 벽", tow, LIM_X), ("톱니", teeth, LIM_P), ("손잡이 기둥 뿌리", post, LIM_X), ("손잡이를 앞으로 당길 때 기둥 뿌리", pull, LIM_X), ("기둥 둘레 받침판", plate, LIM_P),
            ("손잡이 팔(앞뒤)", crank, LIM_P), ("손잡이 팔(옆)", side, LIM_P), ("앞 고리판(원판을 앞으로 당김)", ring, LIM_P), ("귀 꼬치", ep, LIM_SK), ("태핏 핀 꼬치", tp, LIM_SK), ("손잡이 꼬치", hd, LIM_SK)]


# ═════════════════ 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    """판은 뒤에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))]. 꼬치 하나가 받는 뽑는 힘의 최댓값"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = Fz / len(pegs) if Fz > 0 else 0.0
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(F, float)))) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        best = max(best, M * max(ds) / den if den > 0 else float("inf"))
    return best


@lru_cache(None)
def peg_pulls():
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    g = [K.hole(h) for h in H_G]
    bp, out = back_plan().simplify(0.3), {}
    out["손잡이(26방향)"] = max(peg_pull_multi(bp, [C, P] + g, [((P[0] + RH * math.cos(a), P[1] + RH * math.sin(a), Z_HAND), tuple(HAND * x for x in v))]) for a in np.arange(0, 6.28, math.pi / 6) for v in dirs)
    fp = affinity.translate(front_plan(), *C).simplify(0.3)
    out["원판을 앞으로"] = max(peg_pull_multi(fp, g, [((C[0] + RP1 * math.cos(a), C[1] + RP1 * math.sin(a), 10.0), (0, 0, HAND))]) for a in np.arange(0, 6.28, math.pi / 12))
    out["막대를 붙잡고 손잡이를 돌림"] = max(peg_pull_multi(fp, g, [((C[0], C[1] + s * 20, (B0 + B1) / 2 - F0), (HOLD * q, 0, 0))]) for s in (1, -1) for q in (1, -1))
    cv = affinity.translate(cover_plan(), C[0] + (TW[0] + TW[1]) / 2, C[1])
    xe, s0 = BAR_L + RHO0 + STEP * N_STEP, TW[0] + TW[1]
    fz = HAND * (xe + TW[0]) / s0                              # 다른 쪽 안내의 안쪽 끝을 받침점으로
    out["막대 끝을 앞으로"] = max(peg_pull_multi(cv, g[:2], [((C[0] + x, C[1] + y, 0.0), (0, 0, fz))]) for x in TW for y in (-ARM_HW, ARM_HW))
    out["막대 가운데를 앞으로"] = max(peg_pull_multi(cv, g[:2], [((C[0] + TW[0], C[1] + y, 0.0), (0, 0, HAND))]) for y in (-ARM_HW, ARM_HW))
    out["손잡이 축 고리(손잡이를 앞으로)"] = HAND
    return out


# ═════════════════ 손가락·끼임 ═════════════════
TH_VIEW = 24.0                                     # 그림에 쓰는 원판 각
ANGS = tuple(range(-180, 180, 10))


@lru_cache(None)
def finger_scan():
    best, who, tip = 1e9, "", CR0 + SK_H
    st = statics()
    for th in range(0, 360, 10):
        d = {**st, **movers(float(th))}
        q = crank_angle(th) * DEG
        x, y = P[0] - RH * math.sin(q), P[1] + RH * math.cos(q)
        fz = _cyl(FING_D / 2, tip - FING_L, tip, x, y, 48)
        for k, m in d.items():
            if k in ("손잡이 꼬치", "손잡이"):                        # 잡고 있는 것 자신
                continue
            g = float(fz.min_gap(m, 16.0))
            if g < best:
                best, who = g, k
    b = K.prism(bar_plan(), B0, B1).translate((*C, 0.0))          # 홈 막대는 1도마다, 너트 다섯 자리 모두
    for i in range(360):
        q, a = crank_angle(float(i)) * DEG, (i + BETA0) * DEG
        fz = _cyl(FING_D / 2, tip - FING_L, tip, P[0] - RH * math.sin(q), P[1] + RH * math.cos(q), 48)
        for j in range(N_STEP + 1):
            g = float(fz.min_gap(b.translate((-(RHO0 + STEP * j) * math.cos(a), 0.0, 0.0)), 16.0))
            if g < best:
                best, who = g, "홈 막대"
    return best, who, tip


@lru_cache(None)
def _fronts():
    pj = lambda m: K.D.man_project(m).simplify(0.15)   # noqa: E731
    sc = from_axis(screw_axis())
    ears = disc_local() - bx(-99, 99, -99, 99, 0, D1 + 0.5)
    base = {"원판의 귀": pj(ears), "나사와 태핏 바퀴": pj(sc), "너트": pj(nut_local())}
    fr = {"안내 기둥과 덮개": unary_union([pj(cover_asm(s)) for s in (1, -1)]), "태핏 블록": affinity.translate(rot2(unary_union([box(BLK[1] - TP_L, -RT, BLK[0] + 1, RT), box(BLK[0], -BLK_W, BLK[1], BLK_W)]), BETA0), *C),
          "바닥판": box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "손잡이 축": circ(COL_R, P)}
    return base, fr


def _front(i, n=180, rho=RHO0 + 3.0):
    base, fr = _fronts()
    th = 360.0 * i / n
    a, q = th + BETA0, crank_angle(th)
    d = {k: rot2(g if k != "너트" else affinity.translate(g, -rho, 0), a, C) for k, g in base.items()}
    d["홈 막대"] = affinity.translate(bar_plan(), C[0] - rho * math.cos(a * DEG), C[1])
    d["손잡이 팔"] = rot2(LineString([(0, 9.0), (0, RH)]).buffer(6.0), q, P)
    return {**fr, **d}


def pair_gaps(front, movers_, fixed, n=180, skip=frozenset()):
    """앞에서 본 두 부품 사이 거리가 한 바퀴 동안 13.2 아래로 닫히는 쌍: (가, 나, 가장 좁은, 가장 넓은, 틈 12 에서 누르는 힘). GLM 이 짠 함수에 힘 계산을 더함"""
    poses = [front(i) for i in range(n)]
    pairs = [(a, b) for i, a in enumerate(movers_) for b in movers_[i + 1:]] + [(m, f) for m in movers_ for f in fixed]
    out = []
    for a, b in pairs:
        if frozenset((a, b)) in skip:
            continue
        d = np.array([poses[i][a].distance(poses[i][b]) for i in range(n)])
        if d.min() >= FING_NEED or d.max() - d.min() <= 0.5:
            continue
        f12 = 0.0
        if d.max() >= FING_D and d.min() < 12.0:
            for k in range(n):
                x, y = d[k], d[(k + 1) % n]
                if (x - 12.0) * (y - 12.0) <= 0 and abs(x - y) > 1e-9:
                    f12 = max(f12, T_DISC / (abs(x - y) / (2 * math.pi / n)))
        out.append((a, b, float(d.min()), float(d.max()), f12))
    return out


@lru_cache(None)
def pinch():
    mv = ["원판의 귀", "나사와 태핏 바퀴", "너트", "홈 막대", "손잡이 팔"]
    one = {frozenset(p) for p in (("원판의 귀", "나사와 태핏 바퀴"), ("원판의 귀", "너트"), ("나사와 태핏 바퀴", "너트"), ("손잡이 팔", "손잡이 축"))}
    out = {}
    for rho in [RHO0 + STEP * j for j in range(N_STEP + 1)]:   # 가운데 자리가 더 나쁠 수 있어 다섯 자리 모두
        for a, b, mn, mx, f in pair_gaps(lambda i, r=rho: _front(i, 720, r), mv, ["안내 기둥과 덮개", "태핏 블록", "바닥판", "손잡이 축"], 720, frozenset(one)):
            p = out.get((a, b), (mn, mx, f))
            out[a, b] = (min(mn, p[0]), max(mx, p[1]), max(f, p[2]))
    return out


# ═════════════════ 안 빠짐·조립 길 ═════════════════
TH_ASM = 225.0 - BETA0 - 360.0                     # 나사를 끼울 때: 바퀴가 왼쪽 아래


def _hits(m, others):
    return max([hit(m, o) for o in others] or [0.0])


@lru_cache(None)
def keeps():
    """부품을 빠지는 쪽으로 옮겨 처음 닿는 거리와, 거기서 1 mm 더 갔을 때 걸리는 부피: [(이름, 거리, 부피, 막는 것)]"""
    d = all_solids(TH_ASM)
    a = (TH_ASM + BETA0) * DEG
    u = np.array([math.cos(a), math.sin(a), 0.0])
    out = []
    for nm, v, by in (("원판", (0, 0, 1), "앞 고리판"), ("작은 톱니바퀴", (0, 0, 1), "앞 고리판"), ("손잡이", (0, 0, 1), "손잡이 축 고리"), ("홈 막대", (0, 0, 1), "오른쪽 덮개"), ("홈 막대", (0, 0, 1), "왼쪽 덮개"),
                      ("나사", (0, 0, 1), "귀 꼬치"), ("나사", (0, 0, 1), "원판"), ("나사", tuple(u), "귀 꼬치"), ("나사", tuple(-u), "귀 꼬치"), ("너트", (0, 0, 1), "나사")):
        v = np.array(v, float)
        s = _bis(lambda q: hit(d[nm].translate(tuple(v * q)), d[by]) > 1e-3, 4.0)
        out.append((nm, s, hit(d[nm].translate(tuple(v * (s + 1.0))), d[by]), by))
    return out


@lru_cache(None)
def assembly_path():
    st, mv = statics(), movers(TH_ASM)
    a = TH_ASM + BETA0
    ar = a * DEG
    down = lambda m, oth, z0, step=1.0: max(_hits(m.translate((0, 0, z)), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur, out = [st["뒤판"], st["바닥판"]], []

    def add(nm, v, *ms):
        out.append((nm, v))
        cur.extend(ms)
    add("뒤 받침판", down(st["뒤 받침판"], cur, 12.0, 2.0), st["뒤 받침판"])
    for k in ("원판 꼬치", "손잡이 축 꼬치"):
        add(k, down(st[k], cur, 60.0, 4.0), st[k])
    for k in ("원판", "작은 톱니바퀴"):
        add(k, down(mv[k], cur, 60.0, 1.0), mv[k])
    add("앞 고리판", down(st["앞 고리판"], cur, 50.0, 1.0), st["앞 고리판"])
    for i in range(4):
        add("안내 꼬치", down(st[f"안내 꼬치 {i + 1}"], cur, 60.0, 4.0), st[f"안내 꼬치 {i + 1}"])
    u = (math.cos(BETA0 * DEG), math.sin(BETA0 * DEG))
    add("태핏 핀", max(_hits(st["태핏 핀 꼬치"].translate((u[0] * r, u[1] * r, 0)), cur) for r in np.arange(0, 30.1, 2.0)), st["태핏 핀 꼬치"])
    add("손잡이", down(mv["손잡이"], cur, 60.0, 1.0), mv["손잡이"])
    add("손잡이 축 고리", down(st["손잡이 축 고리"], cur, 15.0), st["손잡이 축 고리"])
    add("손잡이 꼬치", down(mv["손잡이 꼬치"], cur, 30.0, 2.0), mv["손잡이 꼬치"])
    # 책상: 너트를 나사 끝에서 돌려 끼움(나사를 돌리는 만큼 너트가 안쪽으로)
    w = 0.0
    for r in np.arange(RHO0, 46.0, 2.0):
        w = max(w, hit(nut_local().translate((-r, 0, 0)), _screw_d(90.0 * (r - RHO0) / STEP)))
    add("너트를 나사에 돌려 끼우기(책상)", w)
    unit = mv["나사"] + mv["너트"]
    sh = 7.2                                       # 먼 쪽 굴대가 귀 안쪽 면을 벗어날 만큼 바퀴 쪽으로 물린 채 내림
    s = (math.cos(ar) * sh, math.sin(ar) * sh)
    add("나사를 앞에서 내리기", max(_hits(unit.translate((s[0], s[1], z)), cur) for z in np.arange(0.0, 40.1, 1.0)))
    add("나사를 먼 쪽 귀 구멍으로 밀기", max(_hits(unit.translate((s[0] * k / 12, s[1] * k / 12, 0)), cur) for k in range(13)), mv["나사"], mv["너트"])
    t = (-math.sin(ar), math.cos(ar))
    add("귀 꼬치를 옆에서", max(_hits(mv["귀 꼬치"].translate((t[0] * r, t[1] * r, 0)), cur) for r in np.arange(0, 40.1, 1.0)), mv["귀 꼬치"])
    add("홈 막대", down(mv["홈 막대"], cur, 25.0), mv["홈 막대"])
    for k in ("오른쪽 덮개", "왼쪽 덮개"):
        add(k, down(st[k], cur, 15.0), st[k])
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
back_make = lru_cache(None)(lambda: _flat(back_asm()))
front_make = lru_cache(None)(lambda: _flat(front_asm()))
disc_make = lru_cache(None)(lambda: _flat(disc_local()))
gear_make = lru_cache(None)(lambda: _flat(K.prism(pinion_plan(), 0, D1 - D0)))
crank_make = lru_cache(None)(lambda: _flat(crank_local().rotate((180, 0, 0))))
screw_make = lru_cache(None)(lambda: _flat(screw_axis().rotate((180, 0, 0))))
nut_make = lru_cache(None)(lambda: _flat(nut_local()))
bar_make = lru_cache(None)(lambda: _flat(bar_asm(0)))
cover_make = lru_cache(None)(lambda: _flat(cover_asm(1)))

PARTS = [
    dict(file="173-back.stl", label="뒤 받침판(원판 기둥과 손잡이 기둥 한 몸)", count=1, make=back_make, pose="뒤판에 닿는 면을 바닥에 놓고 두 기둥이 위로 서게 뽑아요"),
    dict(file="173-front.stl", label="앞 고리판(바퀴가 스치는 고리 길, 핀 블록, 막대 안내 둘 한 몸)", count=1, make=front_make, pose="납작한 면을 바닥에 놓고 안내 기둥이 위로 서게 뽑아요"),
    dict(file="173-disc.stl", label="원판(이 50개, 나사를 받치는 귀 둘 한 몸)", count=1, make=disc_make, pose="납작한 뒷면을 바닥에 놓고 귀가 위로 서게 뽑아요"),
    dict(file="173-gear.stl", label="작은 톱니바퀴(이 25개, 가운데 육각 구멍)", count=1, make=gear_make, pose="납작하게 놓고 뽑아요"),
    dict(file="173-crank.stl", label="손잡이(팔과 굵은 관, 끝은 육각)", count=1, make=crank_make, pose="팔의 앞면을 바닥에 놓고 관이 위로 서게 뽑아요"),
    dict(file="173-screw.stl", label="나사와 태핏 바퀴(한 몸, 왼나사)", count=1, make=screw_make, pose="태핏 바퀴를 바닥에 놓고 나사가 위로 서게 뽑아요. 바닥에 닿는 면이 작으니 브림(바닥 둘레에 얇게 까는 테)을 켜요"),
    dict(file="173-nut.stl", label="너트(앞으로 선 핀, 양옆으로 뻗은 발 한 몸)", count=1, make=nut_make, pose="넓은 발을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="173-bar.stl", label="홈 막대(가운데 세로 홈, 양쪽 팔)", count=1, make=bar_make, pose="납작하게 놓고 뽑아요"),
    dict(file="173-cover.stl", label="안내 덮개(막대가 앞으로 못 나오게 막는 판)", count=2, make=cover_make, pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_G, count=5, use="안내 꼬치 넷(덮개, 앞 고리판, 뒤 받침판을 지나 뒤판에), 손잡이 축 하나(손잡이 기둥 속을 지나 뒤판에)", at=[H_P] + list(H_G)),
    dict(len=SK_H, count=3, use="태핏 핀 하나, 귀 꼬치 하나, 손잡이 하나", at=[]),
    dict(len=SK_C, count=1, use="원판 꼬치(원판 기둥 속을 지나 뒤판에)", at=[H_C]),
]
RINGS = {2: 1, 4: 0}
BUY = []


# ═════════════════ 글 ═════════════════
def _cut_text():
    return ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)


CUT_TXT = _cut_text()
LASH_DEG, LASH_MM = lash()
ST0, ST1 = 2 * RHO0, 2 * (RHO0 + STEP * N_STEP)

GUIDE = dict(
    principle="원판 위에 나사가 가로질러 얹혀 있어요. 원판이 돌면 나사도 함께 돌아요. 나사에는 너트가 끼워져 있고, 너트에는 핀이 하나 서 있어요. "
              "핀은 홈 막대의 세로 홈에 들어가 있어서, 원판이 돌면 막대가 왼쪽 오른쪽으로 왔다 갔다 해요. 핀이 원판 가운데에서 멀수록 막대가 가는 거리도 길어요. "
              "나사의 한쪽 끝에는 네모난 태핏 바퀴가 달려 있어요. 태핏은 톡 건드려 움직이게 하는 부분이에요. 원판이 한 바퀴 돌 때마다 이 바퀴가 멈춰 있는 태핏 핀에 걸려 4분의 1바퀴 돌아요. "
              f"그러면 너트가 나사를 따라 {STEP:.0f} mm 옮겨 가요. 그래서 막대가 왕복하는 거리가 한 바퀴마다 {2 * STEP:.0f} mm씩 저절로 달라져요. "
              f"처음에는 {ST0:.0f} mm, 네 바퀴 뒤에는 {ST1:.0f} mm예요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 얇은 고리(2 mm) {RINGS[2]}개도 준비해요. 자른 끝은 사포로 다듬어요.",
        f"뒤 받침판을 뒤판 앞에 대요. 높은 기둥이 위로, 낮은 기둥이 아래로 오게 해요. 높은 기둥 속으로 {SK_P} mm 꼬치 1개를 넣어 {H_P} 구멍에 꽂고, 뒤판 뒤로 2 mm 나오게 밀어요. "
        f"낮은 기둥 속으로 {SK_C} mm 꼬치 1개를 넣어 {H_C} 구멍에 꽂아요. 이 꼬치는 앞 끝이 기둥 끝과 나란하면 돼요.",
        "원판을 낮은 기둥에 끼워요. 귀(나사를 받치는 두 벽)가 앞을 보게 해요. 작은 톱니바퀴를 높은 기둥에 끼워 원판의 이와 맞물려요. 원판을 손으로 돌리면 둘이 함께 술술 돌아야 해요.",
        f"앞 고리판을 그 앞에 덮어요. 블록(네모난 덩어리)이 오른쪽 위에 오게 해요. {SK_G} mm 꼬치 4개를 양옆 안내 기둥의 구멍을 지나 {'·'.join(H_G)} 구멍에 꽂고, 뒤판 뒤로 2 mm 나오게 밀어요. "
        f"그다음 {SK_H} mm 꼬치 1개를 블록 바깥쪽 구멍으로 밀어 넣어요. 꼬치 끝이 블록 겉과 나란해지면 멈춰요. 이 꼬치가 태핏 핀이에요.",
        f"원판을 돌려 두 귀가 가로로 나란히 놓이게 해요. 손잡이의 육각 끝을 작은 톱니바퀴의 육각 구멍에 끼워요. 이때 팔이 되도록 아래를 가리키게 맞춰요. 앞의 우묵한 자리에 얇은 고리를 넣어 꼬치에 끼우고, 종이 두 장 두께만큼 띄워요. "
        f"팔 끝 구멍에 {SK_H} mm 꼬치 1개를 팔 뒷면과 나란해질 때까지 밀어 넣어요. 여기를 잡고 돌려요.",
        "책상에서 해요. 나사의 가는 끝에 너트를 대고 돌려 끼워요. 이 나사는 왼나사(보통 나사와 반대로 도는 나사)라서 보통과 반대로 돌려야 들어가요. 핀이 너트의 한쪽 끝에 치우쳐 있어요. 핀에서 먼 긴 쪽이 네모 바퀴를 보게 해요. "
        "너트가 굵은 턱에 닿을 때까지 돌린 다음, 조금만 되돌려요. 너트의 납작한 발과 네모 바퀴의 한 면이 나란해지면 멈춰요. 이 자리가 첫째 자리예요. 입체 그림에는 다음 단계에서 놓일 자리에 그렸어요.",
        f"무대를 뒤로 눕혀요. 원판을 돌려 앞이 트인 귀가 왼쪽 아래에 오게 해요. 너트의 핀이 앞을 보게 나사를 들고 내려놓아요. 네모 바퀴를 왼쪽 아래로 조금 당긴 채 내린 뒤, 오른쪽 위로 밀어 가는 끝을 다른 귀의 구멍에 끼워요. "
        f"마지막으로 {SK_H} mm 꼬치 1개를 트인 귀의 옆 구멍으로 넣어요. 양쪽으로 똑같이 나오게 해요. 이제 나사는 빠지지 않고 제자리에서 돌기만 해요.",
        "홈 막대의 세로 홈에 너트 핀을 넣고, 양쪽 팔을 안내 기둥의 골에 내려놓아요. 안내 덮개 2개를 안내 기둥 위로 나온 꼬치에 하나씩 끼워 끝까지 눌러요. 막대가 옆으로 술술 움직여야 해요. 무대를 다시 세워요.",
        f"손잡이를 시계 방향으로 천천히 돌려요. 두 바퀴 돌리면 원판이 시계 반대 방향으로 한 바퀴 돌아요. 네모 바퀴가 오른쪽 위 태핏 핀을 지날 때마다 4분의 1바퀴 돌고, 막대의 왕복 거리가 {2 * STEP:.0f} mm 늘어나요. "
        f"원판을 네 바퀴 돌리면 너트가 끝에 와요. 다섯째 바퀴에서는 너트가 막혀 손잡이가 멈춰요. 힘주지 말고 거꾸로 돌려요. 그러면 왕복 거리가 한 바퀴마다 {2 * STEP:.0f} mm씩 줄어 처음으로 돌아가요. "
        f"핀마다 틈이 있어서 손잡이는 {LASH_DEG:.0f}도쯤 헛돌고, 막대는 {LASH_MM:.0f} mm쯤 놀아요. 1초에 두 바퀴보다 빨리 돌리지 않아요. 도는 동안 원판 앞에는 손가락을 넣지 않아요.",
    ],
    ask=["막대가 가장 오른쪽에 온 자리와 가장 왼쪽에 온 자리를 바퀴마다 재어 보세요. 왕복 거리가 얼마씩 달라지나요?",
         f"나사를 한 바퀴 돌리면 너트는 {LEAD:.0f} mm 옮겨 가요. 네모 바퀴의 홈이 넷이 아니라 여섯이라면 왕복 거리는 한 바퀴에 얼마씩 달라질까요?",
         "네모 바퀴는 태핏 핀을 지나지 않을 때 왜 저절로 돌지 않을까요? 바퀴 밑의 고리 길을 살펴보세요."],
    simplify=[
        f"너트가 한 걸음에 옮겨 가는 {STEP:.0f} mm, 왕복 거리 {ST0:.0f} mm에서 {ST1:.0f} mm까지, 태핏이 있는 오른쪽 위 자리, 원판이 도는 쪽은 3D 모델 그대로예요.",
        "책의 기계에는 손잡이가 없어요. 홈 막대가 원판 앞을 가로지르기 때문에 원판에 손잡이를 꽂을 수 없어요. 그래서 원판 둘레에 이를 내고, 위쪽의 작은 톱니바퀴와 손잡이로 돌려요. 손잡이 두 바퀴에 원판이 한 바퀴 돌아요.",
        "3D 모델에서는 바퀴가 걸리면 너트가 갔다가 저절로 돌아오는 것처럼 그렸어요. 책에는 되돌리는 장치가 없어요. 여기서는 손잡이를 거꾸로 돌려 되돌려요.",
        f"3D 모델의 원판은 무대 왼쪽에 있어요. 여기서는 오른쪽으로 {C[0] + 42.5:.0f} mm쯤 옮겨 무대 한가운데({H_C})에 두었어요. 막대를 양쪽에서 잡고, 막대 끝이 무대 옆으로 나가지 않게 하려고요.",
        "태핏 바퀴를 네모나게 만들고 모서리마다 홈을 냈어요. 핀이 홈에 들어가 바퀴를 꼭 4분의 1바퀴만 돌려요. 나머지 동안은 네모의 평평한 면이 고리 길 위에 놓여 저절로 돌지 못해요.",
        "태핏 핀이 바퀴의 뒤쪽을 스치기 때문에 나사를 왼나사로 했어요. 너트가 옮겨 가는 쪽은 모델과 같아요.",
        "3D 모델의 홈 막대는 안내가 한쪽에만 있어요. 여기서는 양쪽에 두었어요. 한쪽만 잡으면 막대가 비틀려 끼기 쉬워요.",
        f"핀과 나사에는 술술 돌게 틈을 두었어요. 그래서 막대의 실제 왕복 거리는 적힌 값보다 많게는 {LASH_MM:.0f} mm쯤 짧아요. 한 바퀴마다 달라지는 {2 * STEP:.0f} mm는 그대로예요.",
    ],
    note="아홉 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 나사는 바닥에 닿는 면이 작아요. 브림(바닥 둘레에 얇게 까는 테)을 켜고 천천히 뽑아요. "
         "나사와 너트는 층 두께 0.2 mm 아래로 뽑으면 더 부드러워요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def _walls():
    out = {}
    for p in PARTS:
        m = _flat(nut_local(True)) if p["file"] == "173-nut.stl" else p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


POSES = sorted({float(t) for t in range(-170, 1441, 36)} | {360.0 * k + d for k in range(4) for d in (-9, -6, -3, 0, 3, 6, 9)})


@lru_cache(None)
def scan():
    """(겹침 최대, 어느 쌍, 자세 수). 네 바퀴. 원판 위에서 서로의 자리가 나사 각으로만 정해지는 쌍은 나사 각이 바뀔 때만 다시 잼"""
    st, w, who, seen = statics(), 0.0, "", set()
    on = ["원판", "나사", "너트", "귀 꼬치"]
    v, a = overlaps(st)
    w, who = max((v, a), (w, who))
    for t in POSES:
        d, ph = movers(t), round(turned(t)[0], 3)
        ks = list(d)
        for i, a in enumerate(ks):
            for b in ks[i + 1:] + list(st):
                if a in on and b in on:
                    if (a, b, ph) in seen:
                        continue
                    seen.add((a, b, ph))
                v = hit(d[a], d[b] if b in d else st[b])
                if v > w:
                    w, who = v, f"{a}~{b}, 원판 {t:.0f}도"
    return w, who, len(POSES)


@lru_cache(None)
def solid_motion():
    """입체를 잘라 잰 움직임: (너트 핀 자리의 어긋남, 막대 홈 가운데의 어긋남, 태핏 바퀴 단면이 맞물림 셈에 쓴 단면과 다른 넓이, 걸음마다 핀 자리)"""
    e1 = e2 = 0.0
    pos = []
    for k in range(N_STEP + 1):
        for da in (110.0, 200.0):
            th = 360.0 * k + da - 360.0
            d, a = movers(th), (th + BETA0) * DEG
            _, r = turned(th)
            c = K.D.man_slice(d["너트"], B0 + 2.0).centroid.coords[0]
            e1 = max(e1, math.dist(c, (C[0] - r * math.cos(a), C[1] - r * math.sin(a))))
            hole = box(c[0] - 30, C[1] + 6, c[0] + 30, C[1] + 12).difference(K.D.man_slice(d["홈 막대"], B0 + 2.0))
            mid = min(getattr(hole, "geoms", [hole]), key=lambda g: abs(g.centroid.x - c[0])).centroid.x
            e2 = max(e2, abs(mid - c[0]))
            if da == 200.0:
                pos.append(math.dist(c, C))
    sl = K.D.man_slice(screw_axis(), R_W)
    return e1, e2, sl.symmetric_difference(wheel_plans()[1]).area, pos


@lru_cache(None)
def clear_pairs():
    """서로 닿으면 안 되는 쌍의 가장 가까운 거리와 두 부품이 틈 안에서 다가올 수 있는 거리(mm)"""
    ears = disc_local() - bx(-99, 99, -99, 99, 0, D1 + 0.5)
    lat, up = STUB_C + 0.16, 0.30                              # 원판이 옆으로(기울어 귀 끝이 가는 0.16 까지), 앞뒤로(테에서 0.25, 바퀴 자리에서 0.30)
    ns = max(max(a, b) for _, a, b in nut_play())
    L = [("귀", "앞 고리판", lat), ("귀", "홈 막대", up + G_GAP), ("나사", "홈 막대", up + CJ + G_GAP), ("귀 꼬치", "홈 막대", up + G_GAP), ("나사", "손잡이", up + CJ + 0.2), ("너트", "앞 고리판", lat + ns),
         ("너트", "손잡이", 1.0), ("귀 꼬치", "앞 고리판", lat), ("홈 막대", "손잡이", 0.6), ("홈 막대", "손잡이 꼬치", 0.6), ("나사", "블록", STUB_C + AX_C + 0.16), ("너트", "귀", C_TH)]
    out = {k: 8.0 for k in L}
    st = statics()
    blk = st["앞 고리판"] ^ bx(-200, 200, 0, 300, F1 + 0.5, 60)     # 길 앞으로 솟은 테·블록·안내 기둥
    for t in list(range(-170, 190, 15)) + [-3, 3, 6, -6, 60, 239, 260, 330, 400, 470, 540, 610, 690, 760, 830, 900, 1000, 1070, 1160, 1230, 1300, 1370, 1428]:             # 마지막 둘은 너트가 멈춤에 막히는 자리까지
        d = {**st, **movers(float(t), None, min(turned(float(t))[1], stops()[1]))}
        d["귀"] = place(ears, t + BETA0)
        d["블록"] = blk
        for k in L:
            if k[:2] != ("너트", "귀"):
                out[k] = min(out[k], float(d[k[0]].min_gap(d[k[1]], 8.0)))
    out[L[-1]] = min(EN[0] - (-RHO0 + NUT_IN), -EF[1] - (RHO0 + STEP * N_STEP + NUT_OUT))
    # 너트 몸 윗면과 막대 뒷면(핀은 홈 벽에 닿는 것이 일이라 따로)
    out["너트 몸", "홈 막대", up + C_TH] = B0 - NUT_TOP
    return out


GAP_MAX = RAIL_GAP + 0.25 + CJ * sum(_amp())       # 원판이 앞으로 0.25, 나사가 귀 구멍 틈만큼 기울어 들릴 때


@lru_cache(None)
def wheel_hold():
    """핀에 안 걸리는 동안 바퀴를 가장 많이 들어 놓고 손으로 돌려 봄(입체): (두 쪽으로 도는 각의 최댓값, 45도까지 돌리면 걸리는 부피의 최솟값)"""
    fr, w, v = statics()["앞 고리판"], 0.0, 1e9
    wh = screw_axis() ^ bx(-40, 40, -40, 40, W0R, 99)
    for th in (-170, -130, -90, -60, -40, -30, -22, 22, 30, 40, 60, 90, 130, 170):
        put = lambda q, th=th: place(from_axis(wh.rotate((0, 0, q))), th + BETA0).translate((0, 0, GAP_MAX - RAIL_GAP))   # noqa: E731
        for sg in (1, -1):
            w = max(w, _bis(lambda q: hit(put(sg * q), fr) > 1e-3, 45.0, 9))
            v = min(v, hit(put(sg * 45.0), fr))
    return w, v


def gate_ok():
    """틈(바퀴 밑면과 고리 길) 네 가지, 두 방향, 틀어져 들어오는 세 가지에서 핀이 바퀴를 꼭 한 칸 돌리는지: (모두 됨, 핀이 물고 있을 때 가장 큰 놀음, 끝에서 가장 덜 돈 각)"""
    ok, w, end = True, 0.0, 90.0
    for gap in (0.0, RAIL_GAP, 0.5, GAP_MAX):
        for rev in (False, True):
            d0, p_ = (D_ENG, 90.0) if rev else (-D_ENG, 0.0)      # 들어오기 직전에 고리 길이 놓아주는 만큼 틀어진 두 끝에서도
            for p0 in (_bound(d0, p_, -1, gap) - p_ + 0.1, 0.0, _bound(d0, p_, 1, gap) - p_ - 0.1):
                e = engage(gap, rev, p0, 0.5)
                if e is None:
                    return False, 99.0, 0.0
                w = max([w] + [hi - lo for d, lo, hi in e if abs(d) <= 6.0])
                q = [(lo if not rev else 90.0 - hi) for d, lo, hi in e if 7.0 <= (d if not rev else -d) <= 8.5]
                end = min(end, max(q))
    return ok, w, end


def check():
    rows = []
    st = statics()
    bs = [m.bounding_box() for t in range(-170, 200, 30) for k, m in movers(float(t)).items() if k not in ("홈 막대",)] + [st["뒤 받침판"].bounding_box(), st["앞 고리판"].bounding_box()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    holes = (H_C, H_P) + H_G
    xe = BAR_L + RHO0 + STEP * N_STEP
    STOP_OUT = LASH_MM / 2                         # 노는 만큼 더 나간 자리
    ok = all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP and C[0] - xe - STOP_OUT >= K.BOARD_X[0] and C[0] + xe + STOP_OUT <= K.BOARD_X[1]
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 부품이 바닥판 위·뒤판 폭 안", ok,
                      f"원판 축 {H_C}, 손잡이 축 {H_P}(위로 {CD:g} mm), 안내 꼬치 {'·'.join(H_G)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g}). "
                      f"홈 막대 끝은 가장 멀 때 노는 양까지 더해 가로 {C[0] - xe - STOP_OUT:.1f}~{C[0] + xe + STOP_OUT:.1f}, 이때 반대쪽 끝은 안내 속에 {BAR_L - RHO0 - STEP * N_STEP - STOP_OUT - TW[0]:.1f} mm 남음. 손잡이는 위로 갈 때 뒤판 위로 {max(0.0, hi_y - K.BOARD_Y[1]):.0f} mm 나옴(뒤판보다 앞이라 닿지 않음)"))
    e1, e2, e3, pos = solid_motion()
    want = [RHO0 + STEP * k for k in range(N_STEP + 1)]
    np_ = nut_play()
    ok = max(e1, e2) < 0.03 and e3 < 0.05 and all(abs(a - b) < 0.03 for a, b in zip(pos, want)) and all(min(a, b) > 0.2 for _, a, b in np_)
    rows.append(K.row("원본과 같은 움직임(설계표 값): 원판 한 바퀴에 나사 4분의 1바퀴, 너트 3 mm, 왕복 거리 28~52 mm", ok,
                      f"입체를 잘라 잰 핀 자리(가운데에서): {', '.join(f'{v:.2f}' for v in pos)} mm, 왕복 거리 {', '.join(f'{2 * v:.0f}' for v in pos)} mm. 핀 자리 어긋남 {e1:.3f}, 막대 홈 가운데 어긋남 {e2:.3f} mm. "
                      f"나사 입체를 걸음마다 4분의 1바퀴씩 돌려도 너트가 앞뒤로 {min(min(a, b) for _, a, b in np_):.2f} mm 넘게 놂(나사산 간격과 감긴 쪽이 맞음)"))
    gk, gw, ge = gate_ok()
    wa, wv = wheel_hold()
    rows.append(K.row("태핏 핀이 바퀴를 꼭 한 칸 돌리고, 나머지 동안은 고리 길이 못 돌게 막음(실제 단면을 굴림)", gk and gw < 8.0 and ge > 80.0 and e3 < 0.05 and wa < 22.5 and wv > 0.3,
                      f"바퀴 밑 틈 0·{RAIL_GAP:g}·0.5·{GAP_MAX:.2f} mm(원판이 앞으로 놀고 나사가 귀 구멍 틈만큼 들린 가장 나쁜 합까지), 앞뒤 두 방향, 들어오기 직전 틀어질 수 있는 두 끝과 가운데에서 길이 끊기지 않고 이어짐. 핀이 물고 있을 때 놀음 {gw:.1f}도 이하, 핀을 떠날 때 적어도 {ge:.0f}도 돌아 있고 나머지는 고리 길 가장자리가 눌러 맞춤. "
                      f"셈에 쓴 단면과 입체 단면의 차이 {e3:.3f} 제곱 mm. 핀에 안 걸린 동안(입체 열네 자리, 가장 많이 들린 채) 손으로 돌려도 {wa:.0f}도 안에서 고리 길에 막히고(핀 바로 앞뒤에서 가장 큼), 45도로 돌리려면 {wv:.0f} 세제곱 mm 를 파고들어야 해 저절로 못 돎"))
    s0, s1 = stops()
    rows.append(K.row("너트가 두 끝에서 멈춤에 막히고, 다섯 자리는 모두 멈춤 전", s0 < RHO0 - 0.5 and s1 > RHO0 + STEP * N_STEP + 0.5 and s1 < RHO0 + STEP * (N_STEP + 1) - 0.5 and s0 > RHO0 - STEP + 0.5,
                      f"입체로 잰 멈추는 자리 {s0:.2f}, {s1:.2f} mm(일하는 자리 {RHO0:g}~{RHO0 + STEP * N_STEP:g})"))
    v, w, n = scan()
    rows.append(K.row("실제 입체끼리 겹침 0(네 바퀴)", v <= TOL_V, f"{n}자세(핀 둘레는 3도마다) 모든 부품·꼬치·고리·뒤판·바닥판 쌍 겹침 최대 {v:.4f} 세제곱 mm {('(' + w + ')') if v > 1e-6 else ''}"))
    cp = clear_pairs()
    rows.append(K.row("놀음: 틈 안에서 가장 나쁜 쪽으로 움직이고 기울어도 닿으면 안 되는 이웃에 안 닿음", all(g > k[2] for k, g in cp.items()),
                      "; ".join(f"{k[0]}~{k[1]} 거리 {g:.2f}{'(넘게)' if g >= 8 else ''}(다가올 수 있는 거리 {k[2]:.2f})" for k, g in cp.items())))
    rows.append(K.row("헛도는 양을 재어 학생 글에 적음", f"{LASH_DEG:.0f}도쯤 헛돌고" in GUIDE["steps"][8] and f"{LASH_MM:.0f} mm쯤 놀아요" in GUIDE["steps"][8] and LASH_DEG < 10 and LASH_MM < 2 * STEP / 2,
                      f"손잡이 {LASH_DEG:.1f}도(톱니와 육각 구멍 틈), 막대 {LASH_MM:.2f} mm(너트와 나사 {max(a + b for _, a, b in np_):.2f}, 핀과 홈 {2 * SLOT_W:.2f}, 나사 축 방향 {2 * AX_C:.2f})"))
    kp = keeps()
    rows.append(K.row("부품이 손으로 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", all(s < 1.0 and q > 0.3 for _, s, q, _ in kp),
                      "; ".join(f"{a} {s:.2f} mm 가면 {b}에 걸림(1 mm 더 가면 {q:.1f} 세제곱 mm)" for a, s, q, b in kp)))
    bl, nl, pl = bar_lock(), nut_lock(), push_lock()
    zr = CR1 + FING_L / 2
    c1, c2 = crank_lock(zr), crank_lock(Z_HAND)
    rows.append(K.row(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상(모든 접촉에 같은 마찰)", min(bl, nl, pl, c1, c2) >= LOCK_NEED,
                      f"홈 막대 {bl:.2f}(안내 네 모서리 어느 쪽이 닿아도, 한 바퀴 180자세, 두 방향), 너트 {nl:.2f}(발 하나만 닿고 나사산이 치우쳐 닿는 {len(NUT_CASES)}가지, 막대가 너트 핀을 어느 쪽으로 밀고 있어도), 핀이 바퀴를 밀 때 {pl:.2f}, "
                      f"손잡이를 손가락 하나로 옆으로만 밀 때 고리 가까이 {c1:.2f}·끝 {c2:.2f}(15도 비스듬한 손 힘까지)"))
    sf = {mu: slow_force(mu) for mu in MUS}
    f2 = {mu: slow_force(mu, RPS_FAST * Z2 / Z1) for mu in MUS}
    hs, en = stop_hit()
    e1_, e2_, _ = entry_hit()
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감: 천천히 돌릴 때 드는 힘의 1.5배 이상, 손잡이를 1초에 두 바퀴로 돌려도 10 뉴턴 아래", all(HAND / b >= 1.5 for _, b, _ in sf.values()) and all(b < HAND / 1.1 for _, b, _ in f2.values()),
                      "손잡이에 드는 가장 큰 힘(핀이 바퀴를 돌리는 순간. 손잡이 두 바퀴에 원판 한 바퀴인 톱니 비, 막대가 너트 핀을 미는 힘까지 넣음): " + ", ".join(f"마찰 {mu:g} 에서 천천히 {sf[mu][1]:.1f}·1초 두 바퀴 {f2[mu][1]:.1f} 뉴턴" for mu in MUS)
                      + f". 1초 두 바퀴에서 핀이 바퀴를 처음 치는 힘 {e1_:.0f}, 다 돈 바퀴가 고리 길에 부딪혀 서는 힘 {e2_:.0f} 뉴턴(n153 방식). 너트가 멈춤에 막히는 순간 도는 것 모두의 기세 {en:.1f} 밀리줄과 손 10 뉴턴을 함께 받는 핀 힘은 "
                      + ", ".join(f"{k} {v[0]:.0f}" for k, v in hs.items()) + " 뉴턴. 모두 아래 응력 표에 넣음"))
    sr = stress_rows()
    jf, jt, jq = jam()
    rows.append(K.row(f"부러지지 않음: 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(q <= l_ for _, q, l_ in sr),
                      f"경우: 손잡이를 10 뉴턴으로 억지로 돌림, 홈 막대를 손으로 {HOLD:g} 뉴턴까지 붙잡음, 너트가 멈춤에 막힌 채 더 돌림(핀 {jf:.1f} 뉴턴, 나사 돌림힘 {jt:.0f} 뉴턴밀리미터, 멈춤을 미는 힘 {jq:.0f} 뉴턴. 마찰 0·0.2·0.3·0.5 가운데 가장 나쁜 값), 원판을 앞으로 10 뉴턴 당김, 손잡이를 1초에 두 바퀴로 돌리다가 너트가 두 끝에서 막힘(거꾸로 돌릴 때는 거울상이라 같은 셈). "
                      + "; ".join(f"{a} {q:.1f}(한계 {l_:.1f})" for a, q, l_ in sr)))
    pp = peg_pulls()
    rows.append(K.row(f"꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL:g} 뉴턴 아래(n134 와 같은 셈)", max(pp.values()) < PEG_PULL, ", ".join(f"{k} {q:.1f} 뉴턴" for k, q in pp.items()) + f". 홈 막대는 끝(가운데에서 {xe:.0f} mm 나갔을 때)과 안내 바로 안쪽을 10 뉴턴으로 당김"))
    fd, fw, ftip = finger_scan()
    tl = 2 * BORE_C / (POST_TOP - D0) * K.RING_OD / 2
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:g} mm 이상", RH >= 18 and CR1 - CR0 >= 8 and ftip <= TIP and fd >= FING_NEED and Z_RING + 2 < CR1 and K.TURN_D < K.RING_OD < 2 * R_SINK and tl < kp[2][1],
                      f"축에서 {RH:g}, 물림 {CR1 - CR0:g}, 꼬치 끝 {ftip:g}, 한 바퀴 내내 가장 가까운 것 {fw} {fd:.1f} mm. 손잡이 축 고리도 넣어 잼(팔 앞면보다 {CR1 - Z_RING - 2:.1f} mm 뒤 우묵한 자리). 고리 바깥 지름 {K.RING_OD:g} 은 손잡이 구멍 {K.TURN_D:g} 보다 큼. 손잡이가 틈만큼 기울면 고리 자리는 {tl:.2f} mm 만 움직여 앞뒤 틈 {kp[2][1]:.2f} 안이라, 고리는 곧게 당기는 10 뉴턴만 받음"))
    pn = pinch()
    rows.append(K.row(f"손가락 끼임(n130 방식): 손가락(지름 16)이 들어갔다가 닫히는 틈은 틈 12 mm 에서 누르는 힘 {31.8 / 1.1:.1f} 뉴턴 아래", all(q[2] < 31.8 / 1.1 for q in pn.values()),
                      "앞에서 본 모습, 한 바퀴 0.5도마다(가장 바깥이 0.5 mm 움직일 때마다), 너트 다섯 자리 모두: " + "; ".join(f"{a}~{b} {mn:.1f}~{mx:.1f}" + (f"(틈 12 에서 {q:.0f} 뉴턴)" if q > 0 else ("(손가락이 못 들어감)" if mx < FING_D else "(12 아래로 안 좁아짐)")) for (a, b), (mn, mx, q) in pn.items())))
    ap = assembly_path()
    w = max(q for _, q in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(dict.fromkeys(a for a, _ in ap)) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rb = R_O + C_TH
    wl["173-nut.stl"] = min(wl["173-nut.stl"], NUT_HW - rb, NUT_TOP - ZS - rb * math.sqrt(2), ZS - rb - NUT_Z0)
    th_s, th_n = CREST + 2 * (R_O - R_I) / FL, LEAD / STARTS - CREST - 2 * C_TH * math.sqrt(1 + FL * FL) / FL + 2 * C_TH / FL
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(list(wl.values()) + [th_s, th_n]) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90) + f". 너트는 나사산을 뺀 벽이고, 나사산 뿌리 폭은 나사 {th_s:.1f}, 너트 {th_n:.1f}"))
    tips = {"손잡이 축": (BK + SK_P, Z_RING + 2.0), "안내": (BK + SK_G, CV1)}
    nr = len([k for k in st if "고리" in k and k != "앞 고리판"])
    ok = all(a <= TIP and a - b >= 1.0 for a, b in tips.values()) and nr == RINGS[2] and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and BK == -K.BOARD_T - 2.0 and STUB_TOP - SK_C <= -K.BOARD_T
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판을 끝까지 지남, 고리와 덮개 앞으로 1 mm 넘게 나옴, 고리 수", ok,
                      f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 끝 {a:.1f}(앞으로 {a - b:.1f})" for k, (a, b) in tips.items()) + f"; 얇은 고리 {nr}개. 원판 꼬치는 앞에서 당기는 것이 없어 뒤판 두께만큼만 꽂힘"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = {}
    for t_ in GUIDE["steps"][1:]:
        for a, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(a)] = used.get(int(a), 0) + int(b)
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and sorted(used.items()) == cut and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] + GUIDE["steps"][3] for h in holes)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
SKC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"뒤 받침판": ("#e2e8f0", "#64748b"), "앞 고리판": ("#fde3c4", "#b45309"), "원판": ("#fde68a", "#92400e"), "귀": ("#fbbf24", "#92400e"), "작은 톱니바퀴": ("#a7f3d0", "#047857"), "나사": ("#fca5a5", "#991b1b"),
       "너트": ("#86efac", "#166534"), "홈 막대": ("#93c5fd", "#1e40af"), "오른쪽 덮개": ("#c4b5fd", "#5b21b6"), "왼쪽 덮개": ("#c4b5fd", "#5b21b6"), "손잡이": ("#f9a8d4", "#9d174d"), "손잡이 축 고리": RGC}
ORDER = ["뒤 받침판", "원판 꼬치", "원판", "작은 톱니바퀴", "태핏 핀 꼬치", "앞 고리판", "귀", "나사", "귀 꼬치", "너트", "홈 막대", "오른쪽 덮개", "왼쪽 덮개", "안내 꼬치 1", "안내 꼬치 2", "안내 꼬치 3", "안내 꼬치 4",
         "손잡이", "손잡이 축 고리", "손잡이 축 꼬치", "손잡이 꼬치"]


def _clean(g):
    """그림자에 남는 실금(나사산·맞붙은 면)을 없앰"""
    g = g.buffer(0.06).buffer(-0.06)
    return unary_union([Polygon(q.exterior, [h for h in q.interiors if Polygon(h).area > 1.5]) for q in getattr(g, "geoms", [g]) if q.area > 1.0])


def front_proj(m):
    return _clean(K.D.man_plan(m))


def side_proj(m):
    return _clean(K.D.man_plan(m.rotate((0, 90, 0))))


def _with_ears(th):
    d = all_solids(th)
    d["귀"] = place(disc_local() - bx(-99, 99, -99, 99, 0, D1 + 0.01), th + BETA0)
    return d


def _paint(f, d, proj, op=0.95):
    for k in ORDER:
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, op)
        if k == "나사" and proj is front_proj:                    # 나사 축에서 앞으로 보이는 나사산 줄
            f.path(proj(d["귀"] ^ bx(-200, 200, -200, 300, ZS + 2, 60)), *COL["귀"], 0.6, op)


def draw_assembly():
    f = K.Fig(1240, 790)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 너트가 첫째 자리에 있을 때예요. 점선 = 막대가 가장 왼쪽에 갔을 때(첫째 자리와 다섯째 자리)", "s", "start", px=True)
    f.at(440, 690, 2.75)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    th = 60.0 - BETA0 - 360.0
    a = 60.0 * DEG
    d = _with_ears(th)
    _paint(f, d, front_proj)
    for r in (RHO0, RHO0 + STEP * N_STEP):
        f.path(affinity.translate(bar_plan(), C[0] - r, C[1]), "none", "#1e40af", 0.8, 0.9, dash="4 3")
    f.path(circ(PIN_R, (C[0] - RHO0 * math.cos(a), C[1] - RHO0 * math.sin(a))), "#4ade80", "#166534", 1.2)
    for h in H_G:
        f.skewer_end(*K.hole(h), h, dy=-7.5 if h.endswith("6") else 6.5)
    P_ = lambda r, t=0.0: (C[0] + r * math.cos(a) - t * math.sin(a), C[1] + r * math.sin(a) + t * math.cos(a))   # noqa: E731
    q = crank_angle(th) * DEG
    f.label(P[0] - RH * math.sin(q), P[1] + RH * math.cos(q), -123, 196, "손잡이 꼬치", "end")
    f.label(P[0], P[1], 34, 196, f"손잡이 축 꼬치와 고리({H_P})", "start")
    f.label(P[0] - 20, P[1] + 3, -123, 182, "작은 톱니바퀴", "end")
    f.label(*P_(-38, 0), -123, 20, "먼 쪽 귀(구멍)", "end")
    f.label(*P_(48, -5), 62, 164, "태핏 바퀴(네모)", "start")
    f.label(C[0] + 68 * math.cos(BETA0 * DEG), C[1] + 68 * math.sin(BETA0 * DEG), 90, 136, "블록과 태핏 핀", "start")
    f.label(*P_(27, 0), 82, 150, "나사", "start")
    f.label(*P_(-RHO0 + FOOT_C, 28), -123, 34, "너트의 발", "end")
    f.label(C[0] - RHO0 * math.cos(a), C[1] - RHO0 * math.sin(a), -123, 48, "너트 핀", "end")
    f.label(C[0] - 50, C[1] + 1, -123, 118, "홈 막대", "end")
    f.label(C[0] + GX + 14, C[1] - 9, 88, 52, "안내 기둥과 덮개", "start")
    f.label(C[0] + 48, C[1] - 32, 88, 30, "앞 고리판", "start")
    f.label(C[0] - 29, C[1] + 16, -123, 134, "원판(이 50개)", "end")
    f.arc_arrow(P[0], P[1], 34, 150, 40)
    f.text(P[0] - 34, P[1] + 22, "돌려요", "s", "end")
    f.text(900, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(940, 690, 2.75)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, _with_ears(180.0 - BETA0 - 360.0), side_proj, 0.8)
    f.label(56, P[1] - RH, 66, 150, "손잡이", "start")
    f.label(17, C[1] + 43, 66, 126, "블록", "start")
    f.label(43, C[1] + 12, 66, 102, "덮개", "start")
    f.label(39, C[1] - 28, 66, 62, "홈 막대", "start")
    f.label(11, C[1] - 60, 66, 32, "앞 고리판", "start")
    K.notes(f, 730, [f"● 원판이 한 바퀴 돌 때마다 태핏 바퀴가 핀에 걸려 4분의 1바퀴 돌고, 너트가 {STEP:.0f} mm 옮겨 가요. 막대의 왕복 거리는 {', '.join(f'{2 * (RHO0 + STEP * k):.0f}' for k in range(N_STEP + 1))} mm로 달라져요.",
                     "● 뒤에서 앞으로: 뒤 받침판, 원판과 작은 톱니바퀴, 앞 고리판, 나사와 너트, 홈 막대, 덮개, 손잡이. 거꾸로 돌리면 왕복 거리가 줄어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 1110)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.0

    def put(m, cx, cy, title, lines=(), step=2.0):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 5.3, b[5] - 0.2, step):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.6, 0.8)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    put(back_make(), 228, 250, "뒤 받침판", [f"기둥 지름 {2 * STUB_R:g}. 높은 기둥 {POST_TOP:g}, 낮은 기둥 {STUB_TOP:g}", "꼬치 구멍 여섯"], 6.0)
    put(front_make(), 662, 255, "앞 고리판", [f"고리 안쪽 지름 {2 * RI_F:.0f}. 안내 골 폭 {2 * (ARM_HW + G_GAP):.1f}", "블록 옆면에 태핏 핀 구멍"], 6.0)
    put(disc_make(), 1000, 215, "원판", [f"이 {Z1}개, 바깥 지름 {2 * RA1:.0f}. 귀 높이 {EAR_TOP - D0:.0f}", "앞이 트인 귀와 구멍 난 귀"], 6.0)
    put(bar_make(), 250, 600, "홈 막대", [f"팔 폭 {2 * ARM_HW:.1f}, 두께 {B1 - B0:g}. 세로 홈 폭 {2 * (PIN_R + SLOT_W):.1f}"], 9.0)
    put(gear_make(), 590, 600, "작은 톱니바퀴", [f"이 {Z2}개, 바깥 지름 {2 * RA2:.0f}", f"육각 구멍 {HEX_A + 0.3:.1f}"], 9.0)
    put(crank_make(), 750, 600, "손잡이", [f"구멍 사이 {RH:g}, 높이 {CR1 - D0:.0f}", f"육각 {HEX_A:g}"], 6.0)
    put(nut_make(), 890, 600, "너트", [f"핀 지름 {2 * PIN_R:g}, 발 폭 {2 * ARM_T:g}", "왼나사 구멍"], 6.0)
    b = screw_make().bounding_box()
    g.at(1080, 710, S)
    g.text(1080, 710 - b[5] * S - 14, "나사와 태핏 바퀴(옆에서 본 모습)", "t", "middle", px=True)
    side = K.D.man_project(screw_make().rotate((-90, 0, 0)))
    g.printed(affinity.translate(side, 0, -side.bounds[1]), 1.0)
    p = LEAD / STARTS
    for k in range(int((TH_Z[1] - TH_Z[0]) / p)):
        z = W2R - COL_Z + 1.5 + k * p
        g.line(-R_O + 0.6, z + p, R_O - 0.6, z, "dim")
    g.dimension(R_COL + 6, 0, R_COL + 6, b[5], f"{b[5]:.0f}", (16, 0))
    g.text(1080, 710 + 24, f"한 바퀴에 {LEAD:g} 나아가는 왼나사, 바깥 지름 {2 * R_O:g}", "s", "middle", px=True)
    g.text(1080, 710 + 39, f"네모 {2 * WA:g}, 모서리마다 홈 폭 {2 * (RT + SLOT_C):.1f}", "s", "middle", px=True)
    put(cover_make(), 250, 850, "안내 덮개(2개)", [f"{TW[1] - TW[0]:g}, {2 * TW_H:g}, 두께 {CV1 - CV0:g}"], 9.0)
    g.at(620, 860, 5.0)
    g.text(620, 780, "태핏 바퀴를 끝에서 본 모습(크게)", "t", "middle", px=True)
    g.printed(wheel_plans()[1], 1.0)
    g.text(620, 930, "네모의 평평한 면이 고리 길에 놓이고, 핀은 모서리의 홈으로 들어가요", "s", "middle", px=True)
    K.notes(g, 1010, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _step_sheet(fname, title, steps, cols=None, rows=None, turn=0.0, per_row=3, pw=300, note=None, head=0.0):
    """공통 step_sheet 와 같은 그림. 뒤판 위로 head mm 만큼 자리를 더 두어 높이 솟은 부품이 안 잘리게 함"""
    def R(g):
        return affinity.rotate(g, turn, origin=(0, 0)) if turn else g

    def RP(x, y):
        if not turn:
            return x, y
        c, s_ = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        return x * c - y * s_, x * s_ + y * c

    c0, c1 = cols or (K.COLS[0], K.COLS[-1])
    r0, r1 = rows or (1, K.ROWS)
    i0, i1 = K.COLS.index(c0), K.COLS.index(c1)
    xa, xb = K.X0 + K.PITCH * i0 - 7, K.X0 + K.PITCH * i1 + 7
    ya, yb = K.Y0 + K.PITCH * (r0 - 1) - 7, K.Y0 + K.PITCH * (r1 - 1) + 7
    bx0, by0, bx1, by1 = R(box(xa, ya, xb, yb)).bounds
    sc = (pw - 40) / (bx1 - bx0)
    board_h = (by1 - by0 + head) * sc + 26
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
        f.path(R(box(xa, ya, xb, yb)), "#e8d3b0", "#9a7b4f", 1.0)
        for i in range(i0, i1 + 1):
            for j in range(r0 - 1, r1):
                f.path(R(Point(K.X0 + K.PITCH * i, K.Y0 + K.PITCH * j).buffer(K.FIT_D / 2, 16)), "#fff8ec", "#b08d5c", 0.5)
        for i in range(i0, i1 + 1):
            f.text(*RP(K.X0 + K.PITCH * i, yb + 1.5), K.COLS[i], "n")
        for j in range(r0 - 1, r1):
            tx, ty = RP(xa - 3.5, K.Y0 + K.PITCH * j - 1.2)
            f.text(tx, ty, str(j + 1), "n")
        for g in st.get("old", []):
            f.path(R(g), K.STEP_OLD_FILL, K.STEP_OLD_LINE, 0.9)
        for h in st.get("sk_old", []):
            f.path(R(Point(*K.hole(h)).buffer(K.SKEWER_D / 2, 16)), "#e7d6b8", "#a08660", 0.7)
        for g in st.get("new", []):
            f.printed(R(g), 0.95)
        for h in st.get("sk", []):
            x, y = RP(*K.hole(h))
            f.path(Point(x, y).buffer(K.SKEWER_D / 2 + 0.4, 24), "#c8a165", "#6b4f2a", 1.0)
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
            f.raw(f'<text x="{px + 10}" y="{yy + 4}" font-size="10" fill="#475569">{st.get("stack_title", "꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)")}</text>')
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
    fr = {k: front_proj(m) for k, m in _with_ears(TH_ASM).items()}
    f5 = {k: front_proj(m) for k, m in _with_ears(-BETA0 - 360.0).items()}
    T, pegs = GUIDE["steps"], list(H_G)
    s2 = [H_P, H_C]
    base = lambda d: [d["뒤 받침판"], d["원판"], d["작은 톱니바퀴"], d["태핏 핀 꼬치"], d["앞 고리판"], d["귀"]]   # noqa: E731
    cr = lambda d: [d["손잡이"], d["손잡이 축 고리"], d["손잡이 꼬치"]]   # noqa: E731
    pin = circ(PIN_R, (C[0] + RHO0 * math.cos(45 * DEG), C[1] + RHO0 * math.sin(45 * DEG)))
    o8 = base(fr) + [fr["나사"], fr["귀 꼬치"], fr["너트"], pin]
    desk = place(from_axis(screw_axis()), 0.0) + place(nut_local().translate((-RHO0, 0, 0)), 0.0)
    e = (EN[0] + EN[1]) / 2
    ear = (C[0] + e * math.cos(225 * DEG), C[1] + e * math.sin(225 * DEG))
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[fr["뒤 받침판"], circ(STUB_R, C), circ(STUB_R, P)], sk=s2,
             stack=[("뒤판", 6.0, "board"), ("받침판", BP_T, "new"), ("높은 기둥", POST_TOP - BP_T, "new")], stack_title="손잡이 축 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=[f5["원판"], f5["작은 톱니바퀴"], f5["귀"]], old=[f5["뒤 받침판"]], sk_old=s2),
        dict(cap=T[3], new=[f5["앞 고리판"], f5["태핏 핀 꼬치"]], old=[f5["뒤 받침판"], f5["원판"], f5["작은 톱니바퀴"]], sk=pegs, sk_old=s2, arrows=[(C[0] + 84, C[1] + 50, C[0] + 68, C[1] + 41)]),
        dict(cap=T[4], new=cr(f5), old=base(f5), sk_old=s2 + pegs,
             stack=[("받침판 기둥", POST_TOP, "old"), ("틈", Z_RING - POST_TOP, "gap"), ("고리", 2.0, "ring")], stack_title="손잡이 축 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[5], new=[front_proj(desk), circ(PIN_R, (C[0] - RHO0, C[1]))], text=[(C[0], C[1] + 60, "책상에서")], spin=[(C[0] - RHO0 - 6, C[1], 44, 150, 210)]),
        dict(cap=T[6], new=[fr["나사"], fr["귀 꼬치"], fr["너트"], pin], old=base(fr) + cr(fr), sk_old=s2 + pegs, arrows=[(ear[0] - 30, ear[1] + 30, ear[0] - 14, ear[1] + 14)]),
        dict(cap=T[7], new=[fr["홈 막대"], fr["오른쪽 덮개"], fr["왼쪽 덮개"]], old=o8 + cr(fr), sk_old=s2 + pegs),
        dict(cap=T[8], old=o8 + [fr["홈 막대"], pin, fr["오른쪽 덮개"], fr["왼쪽 덮개"]] + cr(fr), sk_old=s2 + pegs, spin=[(P[0], P[1], 27.5, 150, 30)], arrows=[(C[0] - 20, C[1] - 48, C[0] + 20, C[1] - 48), (C[0] + 20, C[1] - 52, C[0] - 20, C[1] - 52)]),
    ]
    return _step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=320, head=26.0,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "6단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(TH_ASM), statics()
    pr = lambda f_, m: dict(kind="print", file=f"173-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=20, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("back", st["뒤 받침판"]), sk(SK_P, H_P, st["손잡이 축 꼬치"]), sk(SK_C, H_C, st["원판 꼬치"])]),
        dict(text=T[2], add=[pr("disc", mv["원판"]), pr("gear", mv["작은 톱니바퀴"])]),
        dict(text=T[3], add=[pr("front", st["앞 고리판"])] + [sk(SK_G, h, st[f"안내 꼬치 {i + 1}"]) for i, h in enumerate(H_G)] + [sk(SK_H, "블록", st["태핏 핀 꼬치"])]),
        dict(text=T[4], add=[pr("crank", mv["손잡이"]), dict(kind="ring", t=2, solid=st["손잡이 축 고리"]), sk(SK_H, "손잡이", mv["손잡이 꼬치"])]),
        dict(text=T[5], add=[pr("screw", mv["나사"]), pr("nut", mv["너트"])]),
        dict(text=T[6], add=[sk(SK_H, "트인 귀", mv["귀 꼬치"])]),
        dict(text=T[7], add=[pr("bar", mv["홈 막대"]), pr("cover", st["오른쪽 덮개"]), pr("cover", st["왼쪽 덮개"])]),
        dict(text=T[8], add=[]),
    ])
