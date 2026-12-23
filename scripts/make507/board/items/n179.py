# 179 단일 기관 역전 장치 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m179.ts, 키트 src/mm507/kit/k179.ts(K179·reverse179), 설계표 docs/mm507-sheets/179.md.
# 원문: 편심 막대를 들면 밸브 심축이 풀리고, 세운 레버로 뒤집은 뒤 막대를 다시 내린다. 편심은 축에 헐겁고, 축의 돌기가 편심 옆 반원형 돌출부를 밀어 돌려, 뒤집을 때 반 바퀴 미끄러진다.
#
# 원본과 같은 것: 편심 거리(모델 × 62.5 = 10 mm), 밸브 막대 행정 = 편심 거리의 두 배, 축과 편심이 어긋나는 각 꼭 180도, 두 물림의 각 관계(순행 편심각 = 축각, 역행 = 축각 + 180도), 들기·반 바퀴·내리기 순서.
# 원본과 다르게 한 것: 편심 핀 대신 판화의 테(편심 원판을 두르는 고리), 편심은 움직이지 않는 굴대 관 위에서 돎(축이 편심을 마찰로 끌고 가지 않게), 막대 길이 35 를 100 으로,
#   레버는 옆 팔을 더해 이음 고리로 막대를 곧게 위로 듦(원본 배치로는 옆으로 당겨 편심을 돌려 버림), 이음 고리에 긴 구멍(평소에는 레버가 쉼). 레버 쪽은 레버에 붙은 걸이(귀 둘)에 돌려 걸어 꼬치·고리를 하나씩 줄임.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~5 · 편심 뒤판 5.4~10.6 · 레버 판 5.4~10.4 · 밸브 막대 5.3~10 · 테와 편심 막대 10.9~16.9 · 편심 원판 ~17.2(홈 12.8~) · 굴대 관 턱 17.5
#   · 축 원판 18.5~27.2(뒤로 돌기 13.2, 가운데 통 17.7) · 이음 고리 21.3~26.1(레버 걸이 끝 30.2) · 빗장 27.3~30.9 · 관 끝 32.7 · 손잡이 끝 59.2.
# 앞으로 안 빠지게: 빗장(관 끝의 비탈 홈, 가운데 꼬치)이 축 원판을, 축 원판이 테와 편심을, 레일 턱이 밸브 막대을, 귀가 레버를, 레버의 걸이와 얇은 고리가 이음 고리를 막음.
import io
import itertools
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 179
NAME = "단일 기관 역전 장치"
MODEL = "m179"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k179.ts K179) ═════════════════
M_E, M_ROD = 0.16, 0.56                            # 편심 거리, 편심 막대
SC = 62.5                                         # mm / 단위 (50 의 1.25배)
EC = M_E * SC                                     # 편심 거리 10
L = 100.0                                         # 편심 막대(원본 비율 35 보다 길게: 덜 기울어 밸브 막대가 안 끼게)
H_O = "R6"
O = K.hole(H_O)                                   # 기관 축 (70, 70)
Y0 = O[1]                                         # 밸브 막대 높이
XM = O[0] - L                                     # 밸브 막대 돌기의 가운데 자리

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 5.0
F0, F1 = 5.4, 10.6                                # 편심 뒤판
D1 = 17.0                                         # 편심 원판 앞면
PK0 = 12.0                                        # 반원 홈 바닥
R0, R1 = 10.9, 16.9                               # 테와 편심 막대
STEP_Z = 17.5                                     # 굴대 관 턱
A0, A1 = 18.5, 27.2                               # 축 원판(앞면이 통째로 평평: 앞면을 바닥에 놓고 뽑음)
COL0, HUB1 = 17.7, A1                           # 축 원판 가운데 통
DOG0 = 13.2                                       # 돌기 끝
HB0, HTOP, SK_HAN = 19.2, A1, 40                  # 손잡이 구멍 바닥, 윗면, 꼬치
SL0, SLC, SL1 = 5.3, 7.4, 10.0                    # 밸브 막대 단면
SP_SH, SP_TOP = 10.6, 18.4                        # 밸브 막대 돌기 어깨, 끝
LV0, LV1, LHUB = 5.4, 10.4, 17.8                  # 레버 판, 가운데 통
BS_TOP, BS0 = 20.9, 12.9                          # 이음 고리가 얹히는 돋을, 꼬치 구멍 바닥
LK0, LK1 = 21.3, 26.1                             # 이음 고리
RING_Z = 26.5
PO_Z, PO_TOP, PO_W, PO_ANG = 26.5, 30.2, 5.0, 0.0    # 레버 걸이: 귀 밑, 끝, 귀 폭, 귀가 나온 쪽(옆 팔과 나란히: 이음 고리와 늘 거의 직각)
LH0, LHT = 6.4, 14.9                              # 레버 손잡이 구멍 바닥, 돋을
SK_AX, SK_AN, SK_LK, SK_BACK = 40, 20, 20, -8.0
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.2
TUBE_R, STEP_R = 9.8, 11.4                         # 굴대 관 앞쪽(축 원판), 뒤쪽(편심)
RS = 24.2                                         # 편심 원판 반지름
ST_IN, ST_OUT = RS + CLR, 29.2                    # 테 안·바깥
LIP = RS + 2.8
PR0, PR1 = 13.8, 17.8                             # 반원 홈 안·바깥 반지름
DR0, DR1 = 14.7, 16.9                             # 돌기
DOG_A = 24.0                                      # 돌기 폭(도)
PK_A = 180.0 + DOG_A                              # 홈이 벌어진 각 = 돌기 폭 + 꼭 반 바퀴
R_W, W_A = 41.2, 88.0                             # 균형추 반지름, 반각(도)
SL_IN, N_SLIT = 30.0, 3                           # 틈을 이어 주는 살의 각, 틈의 줄 수
RC = 41.2                                         # 축 원판 반지름
CR = 33.5                                         # 손잡이 자리
HUB_R = 12.6
PIN_S, NOT_HW, NOT_TOP = 3.6, 3.85, 0.05          # (홈 천장은 돌기 위에 얹히니 틈을 거의 안 둠) 밸브 막대 돌기, 갈고리 홈 반폭
SOLE = 7.5                                        # 막대 가운데 줄에서 밑면까지
HEAD_Y, HEAD_X = 15.0, 27.0                       # 갈고리 머리 윗면, 홈에서 왼쪽 끝까지
HP_Y = 9.6                                        # 갈고리 위 이음 핀
BS_R = 5.2
SL_HW, LIP_A, RG, RAIL_W = 13.0, 46.0, 0.3, 4.5
H_ST, ST_GAP = "A6", 12.7                                       # 밸브 막대 왼쪽 멈춤 꼬치
SL_L, SL_R = XM - EC - ST_GAP - (K.hole(H_ST)[0] + K.SKEWER_D / 2), 36.0      # 밸브 막대: 돌기에서 왼쪽·오른쪽 끝까지(왼쪽 틈은 손가락 두께 12 mm 보다 늘 넓게, 오른쪽 틈 3 mm)
H_LV = ("B14", "E14")                             # 레버 멈춤 꼬치
H_LO = "M10"                                      # 받침판 위쪽 가운데 꼬치
H_ANCH = (H_ST, H_LO) + H_LV
WALL_X = XM + EC + SL_R + 3.0                     # 레일 오른쪽 막힌 끝
RAIL_X0 = -84.0
ARM, LH_R = 52.0, 43.0                            # 레버 옆 팔, 손잡이까지
LV_W, LV_TH = 5.7, 11.0
K_REST = 108.0                                    # 레버가 쉴 때 옆 팔 끝 높이
Q = (-75.0, K_REST + ARM * math.sin(LV_TH * DEG))   # 레버 받침점
SHAFT_P, HUB_L = 6.5, 11.4
S0, S1 = 10.0, 33.6                               # 이음 고리: 위 구멍에서 긴 구멍 양 끝까지
PO_R, PO_HW = 3.4, 3.7                             # 레버 걸이 기둥, 이음 고리의 긴 구멍 반폭
LK_HW = PO_HW + 2.6
BK_R, PO_EAR = 6.6, 2.3                            # 걸이 밑 돋을, 걸이 귀가 나온 길이
CAP_T = 3.6
CAP_R = 11.4
CAP_HW = K.FIT_D / 2 + 2.4
SLOT_HW = CAP_HW + 0.25
CONE = 50.0
EAR_OUT, EAR_W, EAR_T, KEY_ALLOW = 1.6, 6.4, 2.0, 0.35
KEY_POSE, KEY_NOTCH = 100.0, 225.0                # 레버를 끼우는 각, 레버의 열쇠 홈
EAR_A = (KEY_POSE + KEY_NOTCH) % 360
PAD_R = 41.5

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
RHO = 1.24e-3
Z_HAND = HB0 + SK_HAN - FING_L / 2
Z_NEAR = HTOP + 0.5 + FING_L / 2
Z_LH = LH0 + SK_HAN - FING_L / 2
Z_ROD = (R0 + R1) / 2


# ═════════════════ 기구(닫힌 식) ═════════════════
def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


@lru_cache(None)
def lev_max():
    """레버가 멈춤 꼬치에 닿는 각(수직에서, 도)"""
    p = K.hole(H_LV[1])
    d = (p[0] - Q[0], p[1] - Q[1])
    return math.degrees(math.atan2(d[0], d[1]) - math.asin((LV_W + K.SKEWER_D / 2) / math.hypot(*d)))


def hp_of(c, rot):
    """갈고리 위 이음 핀 자리"""
    return (c[0] - L * math.cos(rot) - HP_Y * math.sin(rot), c[1] - L * math.sin(rot) + HP_Y * math.cos(rot))


def pose(sig, psi, up=0.0, xs=None, ride=0.0):
    """축 각 sig, 편심 각 psi(라디안), up 0(레버가 쉼)~1(다 당김). xs = 막대가 들렸을 때 밸브 막대 자리(없으면 물린 자리). ride = 막대를 손으로 더 든 각"""
    c = (O[0] + EC * math.cos(psi), O[1] + EC * math.sin(psi))
    dy = c[1] - Y0
    r0 = math.asin(dy / L)                                 # 물린 자세
    x0 = c[0] - L * math.cos(r0)
    lm = lev_max() - 0.03
    lev = (-lm + 2 * lm * up) * DEG
    k = (Q[0] + ARM * math.cos(lev), Q[1] + ARM * math.sin(lev))
    rot = r0 - ride
    if math.dist(k, hp_of(c, rot)) > S1:                   # 이음 고리가 팽팽: 막대를 듦
        lo, hi = r0 - 0.7, r0
        for _ in range(40):
            m = (lo + hi) / 2
            if math.dist(k, hp_of(c, m)) > S1:
                hi = m
            else:
                lo = m
        rot = lo
    h = hp_of(c, rot)
    return dict(sig=sig, psi=psi, C=c, rot=rot, xs=x0 if xs is None else xs, lev=lev, K=k, H=h, lk=math.atan2(k[1] - h[1], k[0] - h[0]), lift=(r0 - rot) * L, up=up)


def run(sig, mode="A"):
    """물려서 도는 자세: A 순행(편심각 = 축각), B 역행(축각 + 180도)"""
    return pose(sig, sig + (math.pi if mode == "B" else 0.0))


PARK = -math.pi / 2                                # 편심이 맨 아래일 때 들고 내림


def cycle(n=8):
    """한 주기(원본 가~자 순서): [(단계 이름, 자세)]"""
    xs = run(PARK)["xs"]
    out = [("순행", run(2 * math.pi * k / 36)) for k in range(36)]
    out += [("들기", pose(PARK, PARK, k / n, xs)) for k in range(n + 1)]
    out += [("반 바퀴", pose(PARK - math.pi * k / 18, PARK, 1.0, xs)) for k in range(19)]
    out += [("내리기", pose(PARK - math.pi, PARK, 1 - k / n, xs)) for k in range(n + 1)]
    out += [("역행", run(PARK - math.pi - 2 * math.pi * k / 36, "B")) for k in range(36)]
    return out


@lru_cache(None)
def kin_stats():
    s = [run(2 * math.pi * k / 720) for k in range(720)]
    xs = [t["xs"] for t in s]
    d = [math.dist(t["K"], t["H"]) for t in s]
    return dict(stroke=max(xs) - min(xs), lo=min(xs), hi=max(xs), tilt=max(abs(t["rot"]) for t in s) / DEG, dlo=min(d), dhi=max(d),
                lift=pose(PARK, PARK, 1.0)["lift"])


# ═════════════════ 도우미(n157·n168 과 같음) ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def up_(m, z):
    return m.translate((0.0, 0.0, float(z)))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def ear_top(z0, out=EAR_OUT, th=EAR_T):
    return z0 + out * math.tan(CONE * DEG) + th


def ear(r_pin, ang, z0, x=0.0, y=0.0, out=EAR_OUT, w=EAR_W, th=EAR_T):
    """돌려 거는 귀(n157 과 같음): 핀 끝에서 ang 방향으로 나온 혀, 밑면은 50도 비탈"""
    top, tn = ear_top(z0, out, th), math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(r_pin - 0.5, r_pin - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    tab = mf.Manifold.cube((r_pin + out, w, top - z0 + 2.0)).translate((0.0, -w / 2, z0 - 1.0))
    return (tab ^ cone).rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def ear_plan(ang):
    return affinity.rotate(box(SHAFT_P - 0.3, -EAR_W / 2, SHAFT_P + EAR_OUT, EAR_W / 2), ang, origin=(0, 0))


def key_hole():
    g = box(0.0, -(EAR_W / 2 + KEY_ALLOW), SHAFT_P + EAR_OUT + KEY_ALLOW, EAR_W / 2 + KEY_ALLOW)
    return unary_union([circ(SHAFT_P + CLR), affinity.rotate(g, KEY_NOTCH, origin=(0, 0))])


def rail_profiles(hw, z0, z1, zc, slope_deg, gap, wall, base_t):
    """미끄럼 막대와 레일 둘의 가로 단면(n157 과 같음)"""
    th = math.radians(slope_deg)
    dx = (z1 - zc) / math.tan(th)
    sl = Polygon([(-hw, z0), (hw, z0), (hw, zc), (hw - dx, z1), (-hw + dx, z1), (-hw, zc)])
    zr, xt = zc + gap * (1.0 - math.sin(th)) / math.cos(th), hw + gap / math.sin(th) - dx

    def rail(s):
        return Polygon([(s * (hw + gap), base_t - 0.05), (s * (hw + gap), zr), (s * xt, z1), (s * (hw + gap + wall), z1), (s * (hw + gap + wall), base_t - 0.05)])
    return sl, rail(1.0), rail(-1.0)


def along_x(prof, x0, x1):
    """(가로 y, 앞뒤 z) 단면을 x0~x1 로 늘인 입체"""
    return K.prism(prof, 0.0, x1 - x0).rotate((90.0, 0.0, 90.0)).translate((x0, 0.0, 0.0))


def sector(r0, r1, a0, a1, n=64):
    """반지름 r0~r1, 각 a0~a1(도)의 부채꼴 띠"""
    t = np.radians(np.linspace(a0, a1, n))
    return Polygon([(r1 * math.cos(a), r1 * math.sin(a)) for a in t] + [(r0 * math.cos(a), r0 * math.sin(a)) for a in t[::-1]])


def soft(g, r=1.5):
    """모서리를 둥글린 창"""
    return g.buffer(-r).buffer(r)


# ═════════════════ 부품(자기 원점) ═════════════════
@lru_cache(None)
def ecc_plans():
    """(뒤판, 원판, 반원 홈, 가벼워지는 창). 원점 = 축, 편심 쪽이 +x"""
    c = (EC, 0.0)
    fl = unary_union([circ(LIP, c), sector(1.0, R_W, 180.0 - W_A, 180.0 + W_A)]).buffer(-2.0).buffer(2.0)
    pk = sector(PR0, PR1, -PK_A / 2, PK_A / 2)
    lens = circ(RS - 3.0, c).difference(circ(PR1 + 2.4))
    win = [soft(lens.intersection(sector(1.0, 60.0, a, b))) for a, b in ((6.0, 62.0), (-62.0, -6.0))]
    return fl, circ(RS, c, 128), pk, unary_union(win)


RIB, SLIT = 3.3, 0.9                                # 균형추를 가는 살로 나눔: 살이 벽 네 겹(3.4)보다 얇아 늘 꽉 차게 뽑힘(채움이 달라도 무게가 같음)


@lru_cache(None)
def ecc_slits():
    """균형추의 가는 틈(축 둘레의 호). 두 줄의 살이 호를 이어 줌"""
    a1 = W_A - 6.0
    seg = [(180 - a1, 180 - SL_IN - 3), (180 - SL_IN + 3, 180 + SL_IN - 3), (180 + SL_IN + 3, 180 + a1)]
    return unary_union([sector(R_W - RIB - k * (RIB + SLIT) - SLIT, R_W - RIB - k * (RIB + SLIT), a, b) for k in range(N_SLIT) for a, b in seg])


@lru_cache(None)
def ecc_local():
    """편심 바퀴: 뒤판(테를 받치는 턱 + 반대쪽 균형추), 원판, 앞에서 판 반원 홈"""
    fl, di, pk, win = ecc_plans()
    m = K.prism(fl, F0, F1) + K.prism(di, F1 - 0.01, D1)
    m = m - K.prism(pk, PK0, D1 + 1.0) - _cyl(STEP_R + CLR, F0 - 1, D1 + 1, n=128)
    return m - K.prism(win, F0 - 1.0, D1 + 1.0) - K.prism(ecc_slits(), F0 - 1.0, F1 + 1.0)


@lru_cache(None)
def crank_plan():
    g = circ(RC, n=128)
    w1 = [soft(sector(PR0 + 0.4, PR1 + 1.4, a, b), 1.2) for a, b in ((118.0, 193.0), (227.0, 313.0), (347.0, 422.0))]
    w2 = [soft(sector(PR1 + 4.0, RC - 4.2, a, b)) for a, b in ((20.0, 62.0), (72.0, 108.0), (118.0, 154.0), (164.0, 196.0), (206.0, 242.0), (252.0, 288.0), (298.0, 340.0))]
    return g.difference(unary_union(w1 + w2))


@lru_cache(None)
def crank_local():
    """축 원판(기관 축): 손잡이 자리가 +x, 돌기가 +y. 가운데 긴 통"""
    m = K.prism(crank_plan(), A0, A1) + _cyl(TUBE_R + CLR + 2.15, COL0, A0 + 0.01, n=96)
    m = m + K.prism(sector(DR0, DR1, 90.0 - DOG_A / 2, 90.0 + DOG_A / 2, 16), DOG0, A0 + 0.01)
    m = m - _cyl(TUBE_R + CLR, COL0 - 1, HUB1 + 1, n=128)
    r, d = K.FIT_D / 2, HB0 - A0                        # 손잡이 구멍 끝은 막힌 천장 대신 45도 비탈 턱(꼬치가 여기 앉음, 뒤집어 뽑아도 뜬 면 없음)
    return m - _cyl(r, HB0, HTOP + 1, CR, 0.0, 32) - _cone(r - d, r, A0, HB0 + 0.001, CR, 0.0, 32) - _cyl(r - d, A0 - 1, A0 + 0.001, CR, 0.0, 32)


@lru_cache(None)
def rod_plan():
    """편심 막대: 원점 = 테 가운데, 갈고리가 -x. 갈고리 홈은 아래로 열림. 홈 양쪽 밑면은 밸브 막대 돌기 위를 미끄러질 만큼 긺"""
    x0 = -L - HEAD_X
    head = Polygon([(x0, -SOLE), (-L + 12.0, -SOLE), (-L + 12.0, HEAD_Y), (x0 + 4.0, HEAD_Y), (x0, HEAD_Y - 4.0)])
    arm = Polygon([(-L + 5.0, -SOLE), (-20.0, -SOLE), (-20.0, 9.0), (-L + 5.0, 9.0)])
    g = unary_union([circ(ST_OUT, n=128), head, arm]).buffer(3.0).buffer(-3.0)
    notch = box(-L - NOT_HW, -SOLE - 5.0, -L + NOT_HW, PIN_S + NOT_TOP)
    mouth = Polygon([(-L - NOT_HW - 1.5, -SOLE - 0.01), (-L + NOT_HW + 1.5, -SOLE - 0.01), (-L + NOT_HW, -SOLE + 1.5), (-L - NOT_HW, -SOLE + 1.5)])
    return g.difference(circ(ST_IN, n=128)).difference(unary_union([notch, mouth]))


@lru_cache(None)
def rod_local():
    m = K.prism(rod_plan(), R0, R1) + _cyl(BS_R, R1 - 0.01, BS_TOP, -L, HP_Y)
    return m - _cyl(K.FIT_D / 2, BS0, BS_TOP + 1, -L, HP_Y, 32)


SL_PROF, RAIL_U, RAIL_D = rail_profiles(SL_HW, SL0, SL1, SLC, LIP_A, RG, RAIL_W, Z_BASE)
RAIL_YO = SL_HW + RG + RAIL_W


@lru_cache(None)
def slide_local():
    """밸브 막대: 원점 = 돌기. 기운 옆면이 레일 턱 밑에 물림"""
    return along_x(SL_PROF, -SL_L, SL_R) + _cyl(5.2, SL1 - 0.01, SP_SH) + _cyl(PIN_S, SP_SH - 0.01, SP_TOP, n=96)


@lru_cache(None)
def lever_plan():
    g = [circ(HUB_L), Polygon([(0, -9.5), (ARM, -BK_R - 0.6), (ARM, BK_R + 0.6), (0, 9.5)]), circ(BK_R + 0.6, (ARM, 0.0)), box(-LV_W, 0.0, LV_W, LH_R), circ(BS_R + 1.0, (0.0, LH_R))]
    return unary_union(g).buffer(2.0).buffer(-2.0)


@lru_cache(None)
def lever_local():
    """세운 레버: 원점 = 받침점, 옆 팔(끝에 걸이)이 +x, 손잡이가 +y"""
    m = K.prism(lever_plan(), LV0, LV1) + _cyl(HUB_L - 0.05, LV1 - 0.01, LHUB, n=96)
    m = m + _cyl(BK_R, LV1 - 0.01, BS_TOP, ARM, 0.0) + _cyl(PO_R, BS_TOP - 0.01, PO_TOP, ARM, 0.0)
    for a in (0.0, 180.0):                             # 걸이: 이음 고리의 긴 구멍을 옆으로 눕혀 끼운 뒤 돌리면 귀 둘이 앞을 막음
        m = m + ear(PO_R, PO_ANG + a, PO_Z, ARM, 0.0, PO_EAR, PO_W, 1.0)
    m = m + _cyl(BS_R + 0.9, LV1 - 0.01, LHT, 0.0, LH_R)
    m = m - K.prism(key_hole(), LV0 - 1.0, LHUB + 1.0)
    return m - _cyl(K.FIT_D / 2, LH0, LHT + 1, 0.0, LH_R, 32)


@lru_cache(None)
def link_plan():
    r = K.TURN_D / 2
    return K.stadium((0, 0), (S1, 0), 2 * LK_HW).difference(circ(r, n=48)).difference(K.stadium((S0, 0), (S1, 0), 2 * PO_HW))


@lru_cache(None)
def link_local():
    """이음 고리: 원점 = 갈고리 쪽 둥근 구멍, 긴 구멍(레버의 걸이)이 +x"""
    return K.prism(link_plan(), LK0, LK1)


@lru_cache(None)
def bar_local():
    """빗장(n168 과 같음, 뒷면 z = 0)"""
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, 0.0, CAP_T) - _cyl(K.FIT_D / 2, -1, CAP_T + 1, 0, 0, 48)


BAR0, SLOT1, HEAD_UP = 0.1, CAP_T, CAP_T + 1.9
HEAD_TOP = HUB1 + HEAD_UP
BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (BAR0 + CAP_T)
FWD = BAR0 + BAR_UP                                # 축 원판이 앞으로 노는 양


def slot_plan():
    dy = (HEAD_UP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, 0.0), (SLOT_HW, 0.0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_UP + 1.0), (-SLOT_HW + dy, HEAD_UP + 1.0), (-SLOT_HW, SLOT1)])


@lru_cache(None)
def base_plan():
    g = [circ(PAD_R, O), box(-108.0, Y0 - 20.0, O[0], Y0 + 20.0), box(-98.0, Y0, -52.0, 157.5), circ(19.0, Q), K.stadium(K.hole(H_LO), O, 14.0)]
    return unary_union(g).buffer(4.0).buffer(-4.0)


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판, 턱과 빗장 홈이 있는 굴대 관, 밸브 막대 레일(오른쪽 끝 막힘), 레버 굴대와 귀"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    t = _cyl(STEP_R, Z_BASE - 0.01, STEP_Z, n=128) + (_cyl(TUBE_R, Z_BASE - 0.01, HEAD_TOP, n=128) - K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0)).translate((0.0, 0.0, HUB1)))
    m = m + t.translate((*O, 0.0))
    m = m + (along_x(RAIL_U, RAIL_X0, WALL_X) + along_x(RAIL_D, RAIL_X0, WALL_X)).translate((0.0, Y0, 0.0))
    m = m + mf.Manifold.cube((4.0, 10.0, SL1 - Z_BASE + 0.05)).translate((WALL_X, Y0 - 5.0, Z_BASE - 0.05))
    m = m + _cyl(SHAFT_P, Z_BASE - 0.01, ear_top(LHUB + 0.4), *Q, 96) + ear(SHAFT_P, EAR_A, LHUB + 0.4, *Q)
    for h in (H_O,) + H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, HEAD_TOP + 1, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_O,) + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {H_ST: "밸브 막대 멈춤 꼬치", H_LO: "받침 꼬치", H_LV[0]: "레버 멈춤 꼬치 왼쪽", H_LV[1]: "레버 멈춤 꼬치 오른쪽"}
STATIC = ("받침판", "축 꼬치", "빗장", "뒤판", "바닥판") + tuple(PEG_NAMES.values())


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "축 꼬치": _sk(*O, SK_BACK, SK_BACK + SK_AX), "빗장": bar_local().translate((*O, HUB1 + BAR0))}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def movers(t):
    s, lv = t["sig"], t["lev"]
    h = (O[0] + CR * math.cos(s), O[1] + CR * math.sin(s))
    lh = (Q[0] - LH_R * math.sin(lv), Q[1] + LH_R * math.cos(lv))
    return {"편심 바퀴": _place(ecc_local(), t["psi"] / DEG, *O), "편심 막대": _place(rod_local(), t["rot"] / DEG, *t["C"]), "축 원판": _place(crank_local(), s / DEG, *O),
            "손잡이 꼬치": _sk(*h, HB0, HB0 + SK_HAN), "밸브 막대": slide_local().translate((t["xs"], Y0, 0.0)), "세운 레버": _place(lever_local(), lv / DEG, *Q),
            "레버 손잡이 꼬치": _sk(*lh, LH0, LH0 + SK_HAN), "이음 고리": _place(link_local(), t["lk"] / DEG, *t["H"]),
            "막대 쪽 꼬치": _sk(*t["H"], BS0, BS0 + SK_LK), "막대 쪽 고리": _ring(*t["H"], RING_Z)}


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


def overlaps(d):
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"} or (p in STATIC and q in STATIC and p != "받침판"):
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    worst, who, n = 0.0, "", 0
    for st, t in cycle():
        v, w = overlaps(all_solids(t))
        n += 1
        if v > worst:
            worst, who = v, f"{w}({st}, 축 {t['sig'] / DEG:.0f}도)"
    return worst, who, n


# ═════════════════ 무게 ═════════════════
@lru_cache(None)
def mass():
    """부품마다 (그램, 무게중심 x, y), 꽉 찬 무게"""
    out = {}
    for k, f in (("ecc", ecc_local), ("rod", rod_local), ("crank", crank_local), ("slide", slide_local), ("lever", lever_local), ("link", link_local)):
        q = K.to_mesh(f())
        out[k] = (q.volume * RHO, *q.center_mass[:2])
    sk = math.pi * K.SKEWER_D ** 2 / 4 * SK_LK * 0.7e-3
    out["pin"] = (sk + math.pi * (K.RING_OD ** 2 - K.RING_D ** 2) / 2 * RHO, 0.0, 0.0)
    return out


FILLS = (0.15, 0.3, 1.0)


@lru_cache(None)
def fill_mass(f):
    """벽 1.7 mm(네 겹)와 위아래 1 mm 만 꽉 차고 속은 0.15·0.3·1 비율로 찬 무게: {채움: (그램, 무게중심 x, y)}"""
    m, dz = f(), 0.5
    b = m.bounding_box()
    sl = [K.D.man_slice(m, z) for z in np.arange(b[2] + dz / 2, b[5], dz)]
    out = {q: np.zeros(3) for q in FILLS}
    for k, g in enumerate(sl):
        core = Polygon()
        if 2 <= k < len(sl) - 2:
            core = g.buffer(-1.7)
            for h in sl[k - 2:k + 3]:
                core = core.intersection(h)
        for q in FILLS:
            for p, w in ((g, 1.0), (core, q - 1.0)):
                if not p.is_empty:
                    a = p.area * w * dz * RHO
                    out[q] += (a, a * p.centroid.x, a * p.centroid.y)
    return {q: (v[0], v[1] / v[0], v[2] / v[0]) for q, v in out.items()}


def rod_split():
    """편심 막대와 이음 꼬치·고리의 무게가 나뉘는 몫(그램): (테 쪽, 갈고리 쪽)"""
    m, x, _ = mass()["rod"]
    h = m * -x / L + mass()["pin"][0]
    return m * (1 + x / L), h


# ═════════════════ 힘(모든 접촉 같은 마찰) ═════════════════
RB, RT, RD = STEP_R + CLR, TUBE_R + CLR, (DR0 + DR1) / 2      # 편심 구멍, 축 원판 구멍, 돌기가 미는 자리
LAM = 1.0 / math.cos(LIP_A * DEG)
G9 = 9.81e-3                                       # 그램 → 뉴턴


def slide_grip(xs, ty, mu):
    """밸브 막대를 가로로 1 N 밀 때(세로 몫 ty) 레일을 누르는 힘의 합(n157 과 같은 셈, 비틀림을 나쁜 쪽으로 더함)"""
    a, b = max(xs - SL_L, RAIL_X0), min(xs + SL_R, WALL_X)
    ln = b - a
    zs, zl = (SL0 + SLC) / 2, (SLC + SL1) / 2
    zf = (SL0 + LAM * zl) / (1 + LAM)
    side, yaw = abs(ty), 2 * (abs(ty) * abs(xs - (a + b) / 2) + mu * SL_HW) / ln
    pit, rol = (Z_ROD - zf) / ln, abs(ty) * (Z_ROD - zs) / (2 * (SL_HW - 1.5))
    return side + yaw + (1 + LAM) * (pit + rol), side, yaw, pit, rol


def chain(psi, mu, q):
    """편심 각 psi, 밸브 막대를 막는 힘 q(N) 일 때: (막대 힘, 돌기 힘, 편심 돌림힘). 막히면 None. 막대 힘의 줄은 두 마찰 원(테, 돌기)에 닿게 기울고 두 쪽 가운데 나쁜 쪽"""
    t = run(psi)
    s = mu * (ST_IN + PIN_S) / L
    if s >= 1 or mu * RB >= RD:
        return None
    best = (0.0, 0.0, 0.0)
    for sg in (1, -1):
        an = t["rot"] + sg * math.asin(s)
        ty = math.tan(an)
        den = 1 - mu * slide_grip(t["xs"], ty, mu)[0]
        if den <= 0:
            return None
        p = q / den / math.cos(an)
        r = (t["C"][0] - O[0], t["C"][1] - O[1])
        tp = p * (abs(r[0] * math.sin(an) - r[1] * math.cos(an)) + mu * ST_IN)
        tq = (tp + mu * RB * p) / (1 - mu * RB / RD)
        best = max(best, (p, tq / RD, tq), key=lambda v: v[2])
    return best


def hand_den(mu, z, deg, axial):
    """손 1 N 이 축 원판을 돌리는 데 남기는 돌림힘. 접선에서 deg 만큼 비스듬(axial: 앞뒤로, 아니면 바퀴 가운데 쪽으로). 기울이는 힘은 관 턱과 빗장이 짝으로 받음"""
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    if axial:
        arm = math.hypot((z - HUB1) * c, CR * s) + RT * (c + s)
    else:
        arm = (z - HUB1) + RT
    return CR * c - mu * arm


HANDS = [(z, d, ax) for z in (Z_NEAR, Z_HAND) for d, ax in ((0.0, False), (15.0, False), (15.0, True))]


def hand_need(mu, q, hands=tuple(HANDS), n=180):
    """한 바퀴 동안 손이 내야 하는 가장 큰 힘(N). 막히면 None"""
    den = min(hand_den(mu, *h) for h in hands)
    if den <= 0:
        return None
    w = 0.0
    for k in range(n):
        c = chain(2 * math.pi * k / n, mu, q)
        if c is None:
            return None
        w = max(w, (c[2] + mu * c[1] * (RT + COL0 - (DOG0 + D1) / 2)) / den)
    return w


@lru_cache(None)
def lock_mu():
    """(전체가 잠기기 시작하는 마찰, 손 힘 여섯 경우마다, 밸브 막대·편심만)"""
    def bis(f):
        lo, hi = 0.1, 4.0
        while hi - lo > 1e-3:
            m = (lo + hi) / 2
            lo, hi = (m, hi) if f(m) else (lo, m)
        return lo
    each = [bis(lambda m, h=h: hand_den(m, *h) > 0) for h in HANDS]
    mech = bis(lambda m: all(chain(2 * math.pi * k / 90, m, 1.0) for k in range(90)))
    return bis(lambda m: hand_need(m, 1.0, n=90) is not None), each, mech


def lever_lock():
    """레버 손잡이를 꼬치 끝에서 15도 비스듬히 밀 때 레버가 잠기기 시작하는 마찰"""
    c, s = math.cos(15 * DEG), math.sin(15 * DEG)
    return LH_R * c / (math.hypot((Z_LH - LHUB) * c, LH_R * s) + (SHAFT_P + CLR) * (c + s))


def run_load(mu, rps=0.0):
    """부품 무게와 빨라짐으로 밸브 막대가 버티는 힘(N)"""
    ms, mh = mass()["slide"][0], rod_split()[1]
    return mu * (ms + mh) * G9 + (ms + mh) * 1e-6 * EC * (2 * math.pi * rps) ** 2


@lru_cache(None)
def ecc_calm():
    """편심이 제풀에 돌거나 축보다 앞서가지 않는가: {마찰: (천천히, 1초 두 바퀴, 막대를 들 때)} = 붙드는 마찰 돌림힘 / 돌리려는 돌림힘. 편심 바퀴와 편심 막대의 채움이 15·30·100퍼센트로 서로 달라도(아홉 경우의 최솟값)"""
    out = {mu: (9e9, 9e9, 9e9) for mu in (0.2, 0.3, 0.5, 0.77)}
    for fe, fr in itertools.product(FILLS, FILLS):
        me, xe, ye = fill_mass(ecc_local)[fe]
        g, pn = fill_mass(rod_local)[fr], mass()["pin"][0]
        ws, wh = g[0] * (1 + g[1] / L), g[0] * -g[1] / L + pn
        ub = math.hypot(me * xe + ws * EC, me * ye) + 0.05 * ws * EC + 0.05 * abs(me * xe)           # 남는 치우침 + 부품 무게가 5퍼센트씩 어긋날 때(g mm)
        iner = (mass()["slide"][0] + wh) * EC ** 2 * (4 * math.pi) ** 2 / 2 / 9810             # g mm
        lift = 0.0
        for k in range(1, 21):
            t = pose(PARK, PARK, k / 20)
            if t["lift"] < 0.01:
                continue
            u = (t["K"][0] - t["H"][0], t["K"][1] - t["H"][1])
            n = math.hypot(*u)
            u = (u[0] / n, u[1] / n)
            c = t["C"]
            gx = c[0] + g[1] * math.cos(t["rot"]) - g[2] * math.sin(t["rot"])
            r = (t["H"][0] - c[0], t["H"][1] - c[1])
            T = (g[0] * (c[0] - gx) + pn * -r[0]) / abs(r[0] * u[1] - r[1] * u[0])                # 이음 고리가 당기는 힘(g)
            S = (T * u[0], T * u[1] - g[0] - pn)                                                  # 테가 편심을 미는 힘
            rc = (c[0] - O[0], c[1] - O[1])
            lift = max(lift, abs(rc[0] * S[1] - rc[1] * S[0] - me * (xe * math.cos(PARK) - ye * math.sin(PARK))))
        for mu in out:
            h = mu * ((me + ws) * RB + ws * ST_IN)
            out[mu] = tuple(min(a, b) for a, b in zip(out[mu], (h / ub, h / (ub + iner), h / lift)))
    return out


def drop_ratio(mu):
    """레버를 놓았을 때 갈고리가 제 무게로 내려오려는 돌림힘 / 테 마찰"""
    ws, wh = rod_split()
    return wh * L / (mu * (ws + 0.0) * ST_IN)


def climb():
    """도는 동안 홈 벽의 마찰이 갈고리를 들어 올릴 수 있는 가장 큰 높이(mm) = 돌기 반지름 곱하기 막대가 기우는 폭. 마찰이 아무리 커도 이보다 못 올라감"""
    return PIN_S * 2 * kin_stats()["tilt"] * DEG


# ═════════════════ 미끄러지는 각·헛도는 양을 입체로 ═════════════════
@lru_cache(None)
def slip_solid():
    """편심을 붙박이로 두고 축 원판을 두 쪽으로 돌려 돌기가 홈 끝에 닿는 각: (반시계 쪽, 시계 쪽, 사이 각)"""
    e = _place(ecc_local(), 90.0, *O)
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, 130.0
        for _ in range(16):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if hit(_place(crank_local(), sg * m, *O), e) > 1e-3 else (m, hi)
        out.append(lo)
    return out[0], out[1], out[0] + out[1]


@lru_cache(None)
def lash_solid():
    """편심을 붙박이로 둘 때와 구멍 틈까지 더할 때 밸브 막대가 좌우로 노는 폭(mm): 짝마다 실제 입체를 옮겨 처음 닿는 거리를 더함"""
    t = run(PARK)
    d, b = movers(t), statics()["받침판"]
    tot = 0.0
    for a, o in ((d["편심 바퀴"], b), (d["편심 막대"], d["편심 바퀴"]), (d["밸브 막대"], d["편심 막대"])):
        for sg in (1, -1):
            lo, hi = 0.0, 1.0
            for _ in range(14):
                m = (lo + hi) / 2
                lo, hi = (lo, m) if hit(a.translate((sg * m, 0.0, 0.0)), o) > 1e-3 else (m, hi)
            tot += lo
    return tot


# ═════════════════ 안 빠짐 ═════════════════
TILT_C = min(2 * CLR / (HUB1 - COL0), (COL0 - STEP_Z + FWD) / (STEP_R + CAP_HW))      # 축 원판이 기우는 각(라디안)
TILT_L = 2 * CLR / (LHUB - LV0)
TILT_R = (A0 - R1 + R0 - F1) / (2 * ST_OUT)


def first_touch(m, o, zmax=3.0):
    """앞으로 옮길 때 처음 닿는 거리(mm). zmax 까지 0.05 mm 씩"""
    for z in np.arange(0.0, zmax, 0.25):
        if hit(up_(m, z), o) > 1e-3:
            return next((float(x) for x in np.arange(max(z - 0.25, 0.0), z, 0.05) if hit(up_(m, x), o) > 1e-3), float(z))
    return zmax


@lru_cache(None)
def ride_poses():
    """갈고리가 어긋나 밸브 막대 돌기 위에 얹힌 자세들(편심 20도마다, 밸브 막대 5 mm 마다): 막대가 돌기에 닿을 때까지 내림"""
    out = []
    for a in range(0, 360, 20):
        for xs in np.arange(XM - EC, XM + EC + 0.1, 5.0):
            if abs(xs - run(a * DEG)["xs"]) < 4.0:
                continue
            sl, lo, hi = slide_local().translate((float(xs), Y0, 0.0)), 0.0, 0.3
            for _ in range(9):
                m = (lo + hi) / 2
                q = pose(a * DEG, a * DEG, 0.0, float(xs), m)
                lo, hi = (m, hi) if hit(_place(rod_local(), q["rot"] / DEG, *q["C"]), sl) > 1e-3 else (lo, m)
            out.append(pose(a * DEG, a * DEG, 0.0, float(xs), hi))
    return out


@lru_cache(None)
def misuse():
    """순서를 틀리게 다룰 때(실제 입체): (겹침 최대, 어디, 자세 수, 이음 꼬치와 걸이 사이 최소 거리, 걸이 귀와 이음 고리가 직각에서 벗어나는 각 최대, 손잡이 꼬치와 편심·막대의 최소 거리)"""
    ps = [("레버를 당긴 채 계속 돌림", pose(a * DEG, a * DEG, u)) for a in range(0, 360, 20) for u in (0.5, 1.0)]
    ps += [("어중간한 각에서 내림", pose(PARK - a * DEG, PARK, u, run(PARK)["xs"])) for a in (30, 75, 120, 165) for u in (0.0, 0.5)]
    ps += [("갈고리를 안 들고 거꾸로", run(PARK) | {"sig": PARK - a * DEG}) for a in (45, 90, 135)]
    ps += [("갈고리가 돌기 위에 얹힘", t) for t in ride_poses()]
    worst, who, dv, d0, pg = 0.0, "", 0.0, 99.0, 99.0
    for i, (n, t) in enumerate(ps):
        d = all_solids(t)
        if n.startswith("레버를"):
            d.pop("밸브 막대")                               # 풀린 밸브 막대는 갈고리 밑 어디에나 있을 수 있음(얹힌 자세에서 봄)
        v, w = overlaps(d)
        if v > worst:
            worst, who = v, f"{w}({n})"
        d0, dv = min(d0, math.dist(t["K"], t["H"])), max(dv, abs(_wrap(t["lk"] - t["lev"] - math.pi / 2 - PO_ANG * DEG)) / DEG)
        for k in ("편심 막대", "편심 바퀴") if i % 8 == 0 else ():      # 축 원판에 닿을 때까지 앞으로 밀어도 손잡이 꼬치에는 못 닿음
            z = first_touch(d[k], d["축 원판"])
            pg = min(pg, float(up_(d[k], z).min_gap(d["손잡이 꼬치"], 5.0)))
    return worst, who, len(ps), d0, dv, pg


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def keep_report():
    """[(무엇, 노는 만큼 갔을 때 겹침, 더 갔을 때 막는 것과 겹치는 부피의 최솟값)]"""
    st, out = statics(), []
    base, bar = st["받침판"], st["빗장"]
    ps = [t for _, t in cycle(2)][::3]
    ds = [movers(t) for t in ps]
    fr = max([hit(up_(d["축 원판"], FWD - 0.02), up_(bar, BAR_UP)) for d in ds] + [hit(up_(bar, BAR_UP - 0.02), base)])
    out.append(("축 원판은 빗장에", fr, min(hit(up_(d["축 원판"], FWD + z), up_(bar, BAR_UP)) for d in ds for z in (0.3, 1.0, 2.5))))
    out.append(("빗장은 관 끝 비탈 홈에", 0.0, min(hit(up_(bar, BAR_UP + z), base) for z in (0.2, 0.6, 1.2, 1.8))))
    out.append(("빗장은 옆으로 축 꼬치에", 0.0, min(hit(bar.translate((sg * x, 0.0, 0.0)), st["축 꼬치"]) for sg in (1, -1) for x in (0.4, 1.0, 2.0, 3.0))))
    g = min(A0 - D1, DOG0 - PK0, COL0 - D1)
    out.append(("편심 바퀴는 축 원판에", max(hit(up_(d["편심 바퀴"], g - 0.02), d["축 원판"]) for d in ds), min(hit(up_(d["편심 바퀴"], g + z), d["축 원판"]) for d in ds for z in (0.3, 1.0, 3.0))))
    g = A0 - R1
    out.append(("편심 막대는 축 원판에", max(hit(up_(d["편심 막대"], g - 0.02), d["축 원판"]) for d in ds), min(hit(up_(d["편심 막대"], g + z), d["축 원판"]) for d in ds for z in (0.3, 1.0, 3.0, 6.0))))
    pull = 1e9
    for t, d in zip(ps, ds):                       # 갈고리 끝을 앞으로 당김: 테의 먼 쪽 뒤 모서리를 축으로 젖힘
        a = t["rot"]
        p = (t["C"][0] + ST_OUT * math.cos(a), t["C"][1] + ST_OUT * math.sin(a), R0)
        pull = min([pull] + [hit(tilt_solid(d["편심 막대"], th, a / DEG + 90.0, p), d["축 원판"]) for th in (0.08, 0.12, 0.2)])
    out.append(("갈고리 끝만 당기면 테가 축 원판에", 0.0, pull))
    s0 = ds[0]["밸브 막대"]
    out.append(("밸브 막대는 앞으로 레일 턱에", hit(up_(s0, 0.3), base), min(hit(up_(d["밸브 막대"], z), base) for d in ds for z in (0.6, 1.2, 2.4))))
    s_ = lambda x: slide_local().translate((x, Y0, 0.0))   # noqa: E731
    out.append(("밸브 막대는 옆으로 멈춤 꼬치와 막힌 끝에", max(hit(s_(XM - EC - ST_GAP + 0.1), st["밸브 막대 멈춤 꼬치"]), hit(s_(XM + EC + 2.9), base)),
                min(min(hit(s_(XM - EC - ST_GAP - z), st["밸브 막대 멈춤 꼬치"]) for z in (0.2, 1.0, 3.0)), min(hit(s_(XM + EC + 3.0 + z), base) for z in (0.2, 1.0, 3.0)))))
    lv = lambda a, z=0.0: up_(_place(lever_local(), a, *Q), z)   # noqa: E731
    lm = lev_max()
    z0 = [first_touch(lv(a), base) for a in np.linspace(-lm, lm, 5)]
    out.append((f"세운 레버는 앞으로 귀에(처음 닿는 거리 {max(z0):.2f} mm)", 0.0 if max(z0) < 1.2 else 1.0, min(hit(lv(a, z + e), base) for a, z in zip(np.linspace(-lm, lm, 5), z0) for e in (0.3, 0.8, 1.5))))
    out.append(("세운 레버는 옆으로 멈춤 꼬치에", max(hit(lv(-lm + 0.05), st[PEG_NAMES[H_LV[1]]]), hit(lv(lm - 0.05), st[PEG_NAMES[H_LV[0]]])),
                min(min(hit(lv(-lm - z), st[PEG_NAMES[H_LV[1]]]), hit(lv(lm + z), st[PEG_NAMES[H_LV[0]]])) for z in (1.0, 3.0, 6.0))))
    out.append(("이음 고리는 얇은 고리에", max(hit(up_(d["이음 고리"], 0.38), d["막대 쪽 고리"]) for d in ds), min(hit(up_(d["이음 고리"], z), d["막대 쪽 고리"]) for d in ds for z in (0.7, 1.4))))
    qs = ds + [movers(t) for t in ride_poses()[::9]] + [movers(pose(a * DEG, a * DEG, 1.0)) for a in range(0, 360, 60)]
    z0 = [first_touch(d["이음 고리"], d["세운 레버"]) for d in qs]
    out.append((f"이음 고리는 레버 걸이의 귀 둘에(처음 닿는 거리 {max(z0):.2f} mm)", 0.0 if max(z0) < 1.5 else 1.0, min(hit(up_(d["이음 고리"], z + e), d["세운 레버"]) for d, z in zip(qs, z0) for e in (0.4, 0.8, 1.5))))
    return out


@lru_cache(None)
def crank_clear():
    """반 바퀴 미끄러지는 동안 축 원판을 손으로 끝까지 기울이고(관 턱을 축으로, 여덟 방향) 옆으로 구멍 틈 둘만큼 밀어도 편심과 막대에 안 닿아 편심을 끌고 가지 않음: (겹침 최대, 가장 가까운 거리)"""
    w, g = 0.0, 9.0
    for k in range(5):
        t = pose(PARK - (20.0 + 35.0 * k) * DEG, PARK, 1.0, run(PARK)["xs"])
        d = movers(t)
        c0 = d["축 원판"].translate((0.0, 0.0, STEP_Z - COL0))
        for az in range(0, 360, 45):
            u = (az - 90.0) * DEG
            m = tilt_solid(c0, TILT_C, az, (O[0] + STEP_R * math.cos(u), O[1] + STEP_R * math.sin(u), STEP_Z))
            for sg in (1, -1):
                q = m.translate((2 * CLR * sg * math.cos(u), 2 * CLR * sg * math.sin(u), 0.0))
                for b in ("편심 바퀴", "편심 막대"):
                    v = hit(q, d[b])
                    w, g = max(w, v), min(g, float(q.min_gap(d[b], 1.0)) if v == 0 else 0.0)
    return w, g


# ═════════════════ 놀음으로 이웃과 닿나 ═════════════════
JOINTS = {frozenset(p) for p in [
    ("받침판", "편심 바퀴"), ("받침판", "축 원판"), ("받침판", "밸브 막대"), ("받침판", "세운 레버"), ("받침판", "편심 막대"), ("빗장", "축 원판"), ("축 원판", "편심 바퀴"), ("축 원판", "편심 막대"), ("편심 바퀴", "편심 막대"),
    ("편심 막대", "밸브 막대"), ("축 원판", "손잡이 꼬치"), ("세운 레버", "레버 손잡이 꼬치"), ("세운 레버", "이음 고리"), ("편심 막대", "이음 고리"), ("편심 막대", "막대 쪽 꼬치"),
    ("이음 고리", "막대 쪽 꼬치"), ("이음 고리", "막대 쪽 고리"), ("막대 쪽 꼬치", "막대 쪽 고리"),
    ("세운 레버", PEG_NAMES[H_LV[0]]), ("세운 레버", PEG_NAMES[H_LV[1]]), ("편심 막대", "막대 쪽 고리"),
    ("편심 막대", "손잡이 꼬치"), ("편심 바퀴", "손잡이 꼬치")]}        # 끝 둘: 손잡이 꼬치는 축 원판 속(뒷면보다 1 mm 앞에서 끝남)이라 축 원판이 사이를 막음


def deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤)"""
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = d["받침판"] = (0.0, 0.0, 0.0)
    d["빗장"] = (0.3, BAR_UP, 0.1)
    d["축 원판"] = (CLR + TILT_C * (HTOP - COL0), FWD + TILT_C * RC, COL0 - STEP_Z + TILT_C * (RC - STEP_R))
    d["손잡이 꼬치"] = (CLR + TILT_C * (TIP - COL0), d["축 원판"][1], d["축 원판"][2])
    d["편심 바퀴"] = (CLR + 0.1, COL0 - D1, F0 - Z_BASE)
    f = A0 - R1 + TILT_R * (L + HEAD_X - 20.0)
    d["편심 막대"] = (2 * CLR + TILT_R * (R1 - R0) + 0.3, f, R0 - SP_SH + TILT_R * HEAD_X)
    d["막대 쪽 꼬치"] = d["막대 쪽 고리"] = (d["편심 막대"][0] + TILT_R * SK_LK, f, d["편심 막대"][2])
    d["밸브 막대"] = (RG + 0.2, RG * LAM + 0.3, SL0 - Z_BASE)
    d["세운 레버"] = (CLR + TILT_L * (BS_TOP - LV0), 0.4 + TILT_L * (ARM + BS_R), LV0 - Z_BASE)
    d["레버 손잡이 꼬치"] = (CLR + TILT_L * (LH0 + SK_HAN - LV0), d["세운 레버"][1], d["세운 레버"][2])
    d["이음 고리"] = (d["편심 막대"][0] + 0.3, max(f, d["세운 레버"][1]) + 0.4, 1.0)
    return d


@lru_cache(None)
def play_hits():
    """맞닿아 움직이는 짝 밖의 모든 쌍: 두 부품이 저마다 나쁜 쪽으로 움직인 몫을 한 부품에 몰아 실제 입체를 옮겨 봄(n168 과 같음). (겹친 부피의 최댓값, 어디, 살펴본 쌍)"""
    dl, worst, who, seen = deltas(), 0.0, "", set()
    for st, t in cycle(3)[::3]:
        d = all_solids(t)
        for p, q in itertools.combinations(d, 2):
            if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 7.0) or d[p].min_gap(d[q], 7.0) >= 7.0:
                continue
            seen.add((p, q))
            side = dl[p][0] + dl[q][0]
            for fz in (dl[p][1] + dl[q][2], -(dl[p][2] + dl[q][1])):
                for k, z in itertools.product(range(8), (0.0, 0.5, 1.0)):
                    v = hit(d[p].translate((side * math.cos(k * math.pi / 4), side * math.sin(k * math.pi / 4), z * fz)), d[q])
                    if v > worst:
                        worst, who = v, f"{p}~{q}({st}, 축 {t['sig'] / DEG:.0f}도)"
    return worst, who, sorted(seen)


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수)(n157 과 같음)"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


def link_pull():
    """이음 고리의 한쪽 끝을 앞으로 10 N 당길 때(가장 가까워진 자세: 갈고리가 돌기 위에 얹힘): (레버 걸이가 받는 힘, 얇은 고리가 받는 힘, 걸이 밖으로 나온 길이)"""
    d = misuse()[3]
    return HAND * (S1 + LK_HW) / (d + BS_R), HAND * (d + LK_HW) / (d + BK_R), S1 + LK_HW - d


def bar_forces():
    """빗장이 받는 힘(N): (손잡이를 가장 나쁜 쪽으로 밀고 당길 때, 갈고리 끝을 앞으로 당길 때, 그때 테가 축 원판 테두리를 미는 힘)"""
    arm = math.hypot(CR + STEP_R, Z_HAND - (COL0 + HUB1) / 2)
    b1 = HAND * arm / (STEP_R + CAP_HW)
    far = L + HEAD_X + EC                            # 편심이 왼쪽일 때 갈고리 끝까지
    xr = ST_OUT - EC
    f1 = HAND * (far + xr) / (RC + xr)
    return b1, f1 * (RC + STEP_R) / (STEP_R + RT), f1


def bar_stress(n_horn, n_end):
    """(관 끝 두 뿔 뿌리, 빗장 휨)(n168 과 같은 셈)"""
    ar, cy, _, wl, _ = section_props(circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0)))
    horn = n_horn / ar + n_horn * (math.tan(CONE * DEG) * (BAR0 + CAP_T + BAR_UP) + cy - CAP_HW) / wl
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)
    m = n_end * (CAP_R - xe)
    return horn, max(m / (2 * CAP_HW * CAP_T ** 2 / 6), m * TUBE_R / (xe + TUBE_R) / ((2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6))


@lru_cache(None)
def hold_peak():
    """밸브 막대를 손으로 HOLD 까지 붙잡고 손잡이를 10 N 으로 억지로 돌리거나, 축 원판을 붙잡고 밸브 막대를 HOLD 로 밀 때: (막대 힘, 돌기 힘, 레일이 받는 힘의 짝(옆, 앞뒤)), 마찰 0·0.2·0.3·0.5, 1도마다"""
    p = f = side = lip = 0.0
    for mu in (0.0, 0.2, 0.3, 0.5):
        for k in range(360):
            c = chain(k * DEG, mu, 1.0)
            q = min(HOLD, HAND * CR / max(c[2], 1e-9)) if mu > 0 else HOLD
            t = run(k * DEG)
            p, f = max(p, min(HOLD * 1.02, q * c[0])), max(f, min(HAND * CR / RD, q * c[1]) if mu > 0 else HOLD * EC / RD)
            ty = abs(math.tan(t["rot"])) + mu * (ST_IN + PIN_S) / L
            _, s, y, pi, ro = slide_grip(t["xs"], ty, mu)
            side, lip = max(side, q * (s + y)), max(lip, q * (pi + ro))
    return p, f, side, lip


@lru_cache(None)
def stress_rows():
    fit = K.FIT_D
    p, fd, side, lip = hold_peak()
    b1, b2, f1 = bar_forces()
    pull = HAND * (L + HEAD_X + EC)                    # 갈고리 끝을 앞으로 10 N
    hyp = lambda z: HAND * math.hypot(Z_HAND - z, CR)   # noqa: E731
    share = 0.5 + RT * math.sin(10 * DEG) / (2 * CAP_HW)   # 빗장 끝 쪽(왼쪽 ±10도)에서 밀 때 한쪽 뿔이 받는 몫
    hn, bn = bar_stress(max(b1, b2 * share), max(b1, b2))
    t_c, t_r = A1 - A0, R1 - R0
    fk, _, over = link_pull()
    aw = 2 * (9.5 + (BK_R + 0.6 - 9.5) * HUB_L / ARM)   # 옆 팔 뿌리의 폭
    ear_arm = HUB_L + (SHAFT_P + EAR_OUT / 2) * math.cos((360.0 - EAR_A + lev_max()) * DEG)     # 뒤 모서리에서 귀까지(걸이를 당길 때 가장 짧은 각)
    spoke = min(sum(w * abs(math.cos((a - k) * DEG)) for a, w in ((90.0, 56.0), (210.0, 34.0), (330.0, 34.0))) for k in range(0, 360, 5)) * DEG * (PR0 + 0.4)
    hh = HEAD_Y - PIN_S - 0.05                        # 갈고리 홈 위 다리의 높이
    i_n = t_r * hh ** 3 / 12 - (R1 - BS0) * fit ** 3 / 12
    neck = t_r ** 2 * (SOLE + 9.0) / 6
    ln = 2.0 * (SL1 - Z_BASE) + 20.0
    m_root = p * (Z_ROD - Z_BASE) + max(HAND * (Z_HAND - Z_BASE), 0.0)
    zs = _w(K.SKEWER_D)
    lw = 2 * LV_W
    return [
        ("굴대 관 뿌리", max(m_root, pull) / _w(2 * STEP_R, fit), LIM_X),
        ("굴대 관 턱 위", max(hyp(STEP_Z), pull) / _w(2 * TUBE_R, fit), LIM_X),
        ("관 끝 빗장 홈 뿔", hn, LIM_X),
        ("빗장 휨", bn, LIM_P),
        ("축 원판 살(가운데 통 둘레)", f1 * (RC - HUB_R) / (spoke * t_c ** 2 / 6), LIM_P),
        ("축 원판 돌기 뿌리", fd * (A0 - (DOG0 + D1) / 2) / ((DR1 - DR0) * (RD * DOG_A * DEG) ** 2 / 6), LIM_X),
        ("편심 막대 갈고리 홈 위", p * (PIN_S + hh / 2) / (i_n / (hh / 2)) + p / (t_r * hh - (R1 - BS0) * fit), LIM_P),
        ("편심 막대 목(앞으로 당길 때)", HAND * (L + HEAD_X - ST_OUT) / neck, LIM_P),
        ("테 벽(당김, 굽은 벽이라 2.5배)", 2.5 * p / (2 * (ST_OUT - ST_IN) * t_r), LIM_P),
        ("밸브 막대 돌기 뿌리", p * (Z_ROD - SP_SH) / _w(2 * PIN_S), LIM_X),
        ("레일 뿌리", (LAM * lip * (SL1 - Z_BASE) + side * (SL0 - Z_BASE + 1.2)) / (ln * RAIL_W ** 2 / 6), LIM_X),
        ("레버 굴대 뿌리", max(HAND * math.hypot(Z_LH - Z_BASE, LH_R), fk * ARM) / _w(2 * SHAFT_P), LIM_X),
        ("레버 귀(걸이를 당기는 젖힘을 귀 혼자 받을 때)", fk * (ARM + HUB_L) / ear_arm * EAR_OUT / (EAR_W * (EAR_OUT * math.tan(CONE * DEG) + EAR_T) ** 2 / 6), LIM_X),
        ("레버 옆 팔 뿌리(걸이를 앞으로)", fk * (ARM - HUB_L) / (aw * (LV1 - LV0) ** 2 / 6), LIM_P),
        ("레버 걸이 귀(한쪽 혼자)", fk * PO_EAR / (PO_W * (PO_EAR * math.tan(CONE * DEG) + 1.0) ** 2 / 6), LIM_X),
        ("레버 걸이 기둥", fk / (math.pi * PO_R ** 2) + HAND * (LK1 - BS_TOP) / _w(2 * PO_R), LIM_X),
        ("이음 고리 옆살(끝을 앞으로 당길 때)", HAND * over / (2 * (LK_HW - PO_HW) * (LK1 - LK0) ** 2 / 6), LIM_P),
        ("편심 홈 끝(돌기가 누름)", fd / ((DR1 - DR0) * (D1 - DOG0)), LIM_X),
        ("레버 자루", HAND * math.hypot(LH_R - HUB_L, 0.0) / (lw * (LV1 - LV0) ** 2 / 6) + 3 * HAND * (Z_LH - (LV0 + LV1) / 2) / (lw * (LV1 - LV0) ** 2) * 0.5, LIM_P),
        ("레버 옆 팔 돋을 뿌리", HAND * (LK1 - LV1) / _w(2 * BK_R), LIM_X),
        ("레버 손잡이 돋을 뿌리", HAND * (Z_LH - LV1) / _w(2 * BS_R + 1.8, fit), LIM_X),
        ("이음 고리 옆살", HAND * (S1 - S0) / 8 / (2 * (LK1 - LK0) * (LK_HW - PO_HW) ** 2 / 6), LIM_P),
        ("받침판 판(굴대 관 둘레)", max(m_root, pull) / (2 * PAD_R * Z_BASE ** 2 / 6), LIM_P),
        ("받침판 판(레버 굴대 둘레)", max(HAND * math.hypot(Z_LH - Z_BASE, LH_R), fk * ARM) / (38.0 * Z_BASE ** 2 / 6), LIM_P),
        ("손잡이 구멍 끝 비탈 턱(꼬치를 50 뉴턴으로 밀 때)", HOLD / (math.pi * (fit - (HB0 - A0)) * (HB0 - A0)), LIM_X),
        ("손잡이 꼬치", HAND * (Z_HAND - HTOP) / zs, LIM_SK),
        ("레버 손잡이 꼬치", HAND * (Z_LH - LHT) / zs, LIM_SK),
        ("레버 멈춤 꼬치", HAND * LH_R / (K.hole(H_LV[0])[1] - Q[1]) * ((LV0 + LV1) / 2 - Z_BASE) / zs, LIM_SK),
    ]


def peg_pull_multi(poly, pegs, loads):
    """받침판 꼬치 뽑힘(n134 의 셈 그대로)"""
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
def anchor_pull():
    plan = base_plan().simplify(0.2)
    pegs = [K.hole(h) for h in (H_O,) + H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이": 0.0, "밸브 막대를 붙잡고 손잡이": 0.0, "레버 손잡이": 0.0, "갈고리 끝을 앞으로": 0.0, "이음 고리 끝을 앞으로": 0.0}
    put = lambda k, ld: out.__setitem__(k, max(out[k], peg_pull_multi(plan, pegs, ld)))   # noqa: E731
    for k in range(12):
        t = run(k * 30 * DEG)
        h = (O[0] + CR * math.cos(t["sig"]), O[1] + CR * math.sin(t["sig"]), Z_HAND)
        for dv in dirs:
            f = (h, tuple(HAND * x for x in dv))
            put("손잡이", [f])
            for s in (1, -1):
                put("밸브 막대를 붙잡고 손잡이", [f, ((t["xs"], Y0, SP_TOP), (s * HOLD, 0.0, 0.0))])
        a = t["rot"]
        put("갈고리 끝을 앞으로", [((t["C"][0] - (L + HEAD_X) * math.cos(a), t["C"][1] - (L + HEAD_X) * math.sin(a), R1), (0.0, 0.0, HAND))])
    for a in (-lev_max(), 0.0, lev_max()):
        for dv in dirs:
            put("레버 손잡이", [((Q[0] - LH_R * math.sin(a * DEG), Q[1] + LH_R * math.cos(a * DEG), Z_LH), tuple(HAND * x for x in dv))])
    for t in ride_poses()[::9] + [run(PARK)]:
        put("이음 고리 끝을 앞으로", [((t["H"][0] + (S1 + LK_HW) * math.cos(t["lk"]), t["H"][1] + (S1 + LK_HW) * math.sin(t["lk"]), LK1), (0.0, 0.0, HAND))])
    return out


# ═════════════════ 손가락 자리와 끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    """(가장 가까운 거리, 무엇) 둘: 축 손잡이, 레버 손잡이"""
    res = []
    for nm, z1 in (("손잡이 꼬치", HB0 + SK_HAN), ("레버 손잡이 꼬치", LH0 + SK_HAN)):
        best, who = 40.0, ""
        for _, t in cycle(4)[::2]:
            d = all_solids(t)
            b = d[nm].bounding_box()
            fz = _cyl(FING_D / 2, z1 - FING_L, z1, (b[0] + b[3]) / 2, (b[1] + b[4]) / 2, 48)
            for k, m in d.items():
                if k == nm or not _bb_hit(fz, m, best):
                    continue
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
        res.append((best, who, z1))
    return res


def _edge(g, step):
    """윤곽 위 점들과 바깥쪽 법선(n168 과 같음)"""
    P_, N_ = [], []
    for q in getattr(g, "geoms", [g]):
        q = orient(q)
        for r in [q.exterior] + list(q.interiors):
            n = max(8, int(r.length / step))
            for k in range(n):
                a, p, b = (r.interpolate((r.length * k / n + e) % r.length) for e in (-0.05, 0.0, 0.05))
                h = math.hypot(b.x - a.x, b.y - a.y) or 1.0
                P_.append((p.x, p.y))
                N_.append(((b.y - a.y) / h, -(b.x - a.x) / h))
    return np.array(P_), np.array(N_)


def nip_bodies():
    """이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이)"""
    skr = K.SKEWER_D / 2
    rl = unary_union([box(RAIL_X0, Y0 + s * (SL_HW + RAIL_W / 2) - 2.5, WALL_X, Y0 + s * (SL_HW + RAIL_W / 2) + 2.5) for s in (1, -1)] + [box(WALL_X, Y0 - 5.0, WALL_X + 4.0, Y0 + 5.0)])
    top = circ(TUBE_R).union(circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW)))
    d = {"축 원판": ("sig", Polygon(crank_plan().exterior), A1), "빗장": ("fix", affinity.translate(top, *O), HEAD_TOP),
         "손잡이": ("sig", circ(skr, (CR, 0.0)), HB0 + SK_HAN), "편심 바퀴": ("psi", unary_union([ecc_plans()[0], ecc_plans()[1]]), D1),
         "편심 막대": ("rot", unary_union([rod_plan(), circ(ST_OUT)]), R1), "막대 쪽 고리": ("rot", circ(K.RING_OD / 2, (-L, HP_Y)), BS0 + SK_LK), "이음 고리": ("lk", Polygon(link_plan().exterior), LK1), "레버 걸이": ("lev", circ(PO_R + PO_EAR, (ARM, 0.0)), PO_TOP),
         "밸브 막대": ("xs", box(-SL_L, -SL_HW, SL_R, SL_HW), SL1), "밸브 막대 돌기": ("xs", circ(PIN_S), SP_TOP), "세운 레버": ("lev", lever_plan(), LHUB), "레버 손잡이": ("lev", circ(skr, (0.0, LH_R)), LH0 + SK_HAN),
         "레일": ("fix", rl, SL1), "받침판": ("fix", base_plan(), Z_BASE), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 54.0)}
    for h, nm in PEG_NAMES.items():
        d[nm] = ("fix", circ(skr, K.hole(h)), SK_BACK + SK_AN)
    return d


ONE_BODY = [{"축 원판", "손잡이", "빗장"}, {"편심 막대", "막대 쪽 고리"}, {"밸브 막대", "밸브 막대 돌기"}, {"세운 레버", "레버 손잡이", "레버 걸이"}, {"막대 쪽 고리", "이음 고리"}, {"이음 고리", "레버 걸이"}]
FING_TRAP = 53.0                                   # 손가락 양쪽 면이 이보다 벌어지면 손가락이 밀려 나옴(n158·n168 과 같음)


@lru_cache(None)
def pinch(n=360, step=0.5):
    """손가락 끼임을 점마다(n130 의 기준, n168 의 셈 그대로): 부품 윤곽의 점마다(0.5 mm) 옆면을 댄 손가락이 맞은편에 닿을 때까지의 틈을 두 물림(순행·역행) 한 바퀴 두 방향으로 따라감.
    {(가, 나): (자리 수, 가장 센 힘, 축 각, 점)}"""
    bod, out = nip_bodies(), {}
    for mode in ("A", "B"):
        ts = [run(2 * math.pi * k / n, mode) for k in range(n)]
        where = lambda kd, t: {"sig": (t["sig"], O), "psi": (t["psi"], O), "rot": (t["rot"], t["C"]), "lk": (t["lk"], t["H"]), "xs": (0.0, (t["xs"], Y0)), "lev": (t["lev"], Q), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
        still = ("fix", "lev")
        G, E, X = {}, {}, {}
        for nm, (kd, g, _) in bod.items():
            g = g.simplify(0.02)
            E[nm] = _edge(g, step)
            ps = [where(kd, t) for t in (ts if kd not in still else ts[:1])]
            h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in ps]
            shapely.prepare(h)
            G[nm] = np.array(h * (n if kd in still else 1))
            X[nm] = tuple(np.array([q[i] for q in ps] * (n if kd in still else 1), float) for i in (0, 1))

        def at(nm, k, j, d):
            """k 자세에서 j 점의 바깥쪽 d 만큼 떨어진 자리"""
            q = E[nm][0][j] + d * E[nm][1][j]
            a, c = X[nm][0][k], X[nm][1][k]
            return np.stack([np.cos(a) * q[..., 0] - np.sin(a) * q[..., 1] + c[..., 0], np.sin(a) * q[..., 0] + np.cos(a) * q[..., 1] + c[..., 1]], -1)
        kc = np.arange(0, n, 4)
        mv = {q: float(max(np.abs(at(q, (kc[:, None] + 4) % n, np.arange(len(E[q][0]))[None], 6.0) - at(q, kc[:, None], np.arange(len(E[q][0]))[None], 6.0)).max(), 0.0)) * math.sqrt(2) for q in bod}
        for a, b in itertools.permutations(bod, 2):
            if (bod[a][0] in still and bod[b][0] in still) or any({a, b} <= s for s in ONE_BODY) or shapely.distance(G[a], G[b]).min() >= 12.0:
                continue
            if mode == "B" and "sig" not in (bod[a][0], bod[b][0]) and not any(bod[o][0] == "sig" and bod[o][2] >= min(bod[a][2], bod[b][2]) for o in bod):
                continue                                      # 축 원판이 끼어들지 않는 짝은 순행과 똑같이 움직임
            J = np.arange(len(E[a][0]))
            tip = min(bod[a][2], bod[b][2])
            obs = [o for o in bod if bod[o][2] >= tip]
            C = np.stack([shapely.distance(shapely.points(at(a, np.full(len(J), k), J, 6.0)), G[b][k]) - 6.0 for k in kc])
            f = np.repeat(np.where(C > 0, 50.0, -50.0), 4, axis=0)
            nearc = np.minimum(np.abs(C), np.abs(np.roll(C, -1, axis=0))) < 1.2 * (mv[a] + mv[b])
            k_, j_ = np.nonzero(np.repeat(nearc, 4, axis=0))
            f[k_, j_] = shapely.distance(shapely.points(at(a, k_, j_, 6.0)), G[b][k_]) - 6.0
            cand = []
            for dr in (1, -1):
                nx = np.roll(f, -dr, axis=0)
                for k, j in zip(*np.where((f > 0) & (nx <= 0))):
                    cand.append((HAND * CR * (2 * math.pi / n) / max(f[k, j] - nx[k, j], 1e-9), int(k), int(j), dr))
            for v, k, j, dr in sorted(cand, reverse=True):
                c = at(a, np.array(k), j, 6.0)
                qq = np.array(shapely.shortest_line(Point(*c), G[b][k]).coords[1])
                u = (qq - c) / max(np.linalg.norm(qq - c), 1e-9)
                nn = (c - at(a, np.array(k), j, 0.0)) / 6.0
                if math.degrees(math.acos(max(-1.0, min(1.0, float(u @ nn))))) > FING_TRAP:
                    continue                                  # 벌어진 쐐기라 손가락이 밀려 나옴
                back = (k - dr * np.arange(n)) % n            # 거꾸로 되짚어 틈이 열려 있던 동안
                sh = np.nonzero(f[back, j] <= 0)[0]
                back = back[:sh[0]] if len(sh) else back
                pt = shapely.points(at(a, back, np.full(len(back), j), FING_D / 2))
                ok = shapely.distance(pt, G[b][back]) >= FING_D / 2
                for o in obs:
                    ok[ok] = shapely.distance(pt[ok], G[o][back[ok]]) >= FING_D / 2 - 0.3
                if not ok.any():
                    continue
                key = tuple(sorted((a, b)))
                if v > out.get(key, (0, 0.0))[1]:
                    out[key] = (len(cand), float(v), round(k * 360 / n), tuple(float(x) for x in np.round(c, 1)))
                break
    return out


@lru_cache(None)
def pinch_lift(n=60):
    """레버로 갈고리를 들고 내릴 때: 부품 둘 사이가 12 mm 로 닫히는 모든 쌍(손가락이 못 들어가는 자리까지 모두 셈)의 누르는 힘. {(가, 나): 힘}"""
    bod, out, old = nip_bodies(), {}, {}
    for i in range(n + 1):
        t = pose(PARK, PARK, i / n, run(PARK)["xs"])
        wh = {"sig": (t["sig"], O), "psi": (t["psi"], O), "rot": (t["rot"], t["C"]), "lk": (t["lk"], t["H"]), "xs": (0.0, (t["xs"], Y0)), "lev": (t["lev"], Q), "fix": (0.0, (0.0, 0.0))}
        g = {k: affinity.translate(affinity.rotate(v[1], wh[v[0]][0], origin=(0, 0), use_radians=True), *wh[v[0]][1]) for k, v in bod.items()}
        for p in itertools.combinations(bod, 2):
            if any(set(p) <= s for s in ONE_BODY):
                continue
            d = g[p[0]].distance(g[p[1]])
            if i and (old[p] - 12.0) * (d - 12.0) <= 0 and d != old[p]:
                out[p] = max(out.get(p, 0.0), HAND * LH_R * 2 * (lev_max() - 0.03) * DEG / n / abs(d - old[p]))
            old[p] = d
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
ecc_make = lru_cache(None)(lambda: _flat(ecc_local()))
crank_make = lru_cache(None)(lambda: _flat(crank_local().rotate((180.0, 0.0, 0.0))))
rod_make = lru_cache(None)(lambda: _flat(rod_local()))
slide_make = lru_cache(None)(lambda: _flat(slide_local()))
lever_make = lru_cache(None)(lambda: _flat(lever_local()))
link_make = lru_cache(None)(lambda: _flat(link_local()))
bar_make = lru_cache(None)(lambda: _flat(bar_local()))


PARTS = [
    dict(file="179-base.stl", label="받침판(굴대 관, 레일 둘, 레버 굴대와 귀 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대 관이 위로 서게 뽑아요. 레일 턱과 귀 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="179-eccentric.stl", label="편심 바퀴(반원 홈과 균형추 한 몸)", count=1, make=ecc_make, pose="넓은 뒷면을 바닥에 놓고 반원 홈이 위를 보게 뽑아요"),
    dict(file="179-rod.stl", label="편심 막대(테와 갈고리 한 몸)", count=1, make=rod_make, pose="납작한 뒷면을 바닥에 놓고 볼록한 꼬치 자리가 위를 보게 뽑아요"),
    dict(file="179-shaft.stl", label="축 원판(뒷면에 돌기)", count=1, make=crank_make, pose="평평한 앞면을 바닥에 놓고 돌기가 위로 서게 뽑아요"),
    dict(file="179-slider.stl", label="밸브 막대(돌기 한 몸)", count=1, make=slide_make, pose="넓은 면을 바닥에 놓고 돌기가 위로 서게 뽑아요"),
    dict(file="179-lever.stl", label="세운 레버(옆 팔과 걸이 한 몸)", count=1, make=lever_make, pose="납작한 뒷면을 바닥에 놓고 볼록한 꼬치 자리들이 위를 보게 뽑아요"),
    dict(file="179-link.stl", label="이음 고리(긴 구멍이 있는 짧은 막대)", count=1, make=link_make, pose="납작하게 놓고 뽑아요"),
    dict(file="179-bar.stl", label="빗장(문빗장처럼 가로질러 축 원판을 막는 작은 막대)", count=1, make=bar_make, pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="축 손잡이(축 원판 구멍 끝까지)", at=[]),
    dict(len=SK_HAN, count=1, use="레버 손잡이(세운 레버 위 구멍 끝까지)", at=[]),
    dict(len=SK_AX, count=1, use="축 꼬치(빗장과 굴대 관 속을 지나 뒤판에)", at=[H_O]),
    dict(len=SK_LK, count=1, use="이음 꼬치(갈고리 위 구멍 끝까지)", at=[]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 1, 4: 0}
BUY = []


# ═════════════════ 조립 길 ═════════════════
def _hits(m, others):
    return max([hit(m, o) for o in others] or [0.0])


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t = statics(), pose(PARK, PARK)
    mv, out = movers(t), []
    down = lambda m, oth, z0, step=1.0: max(_hits(up_(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    base, xs = st["받침판"], t["xs"]
    lv = lambda a: _place(lever_local(), a, *Q)   # noqa: E731
    out.append(("밸브 막대를 레일 왼쪽 끝에서 오른쪽으로(책상)", max(_hits(slide_local().translate((xs - x, Y0, 0.0)), [base]) for x in np.arange(0.0, 90.1, 2.0))))
    out.append(("세운 레버를 눕혀서 굴대에(책상)", down(lv(KEY_POSE), [base, mv["밸브 막대"]], 20.0, 0.5)))
    rest = t["lev"] / DEG
    out.append(("세운 레버 세우기(책상)", max(_hits(lv(KEY_POSE + (rest - KEY_POSE) * k / 50), [base, mv["밸브 막대"]]) for k in range(51))))
    unit, stage = [base, mv["밸브 막대"], mv["세운 레버"]], [st["뒤판"], st["바닥판"]]
    out.append(("셋을 함께 뒤판에", max(down(u, stage, 30.0, 2.0) for u in unit)))
    cur = stage + unit
    for n in PEG_NAMES.values():
        out.append((n, down(st[n], cur, 40.0, 2.0)))
        cur.append(st[n])
    for k in ("편심 바퀴", "편심 막대", "축 원판"):
        out.append((k, down(mv[k], cur, 28.0, 0.5)))
        cur.append(mv[k])
    out.append(("빗장을 왼쪽에서 옆으로", max(_hits(st["빗장"].translate((-x, 0.0, 0.0)), cur) for x in np.arange(0.0, 40.1, 0.5))))
    cur.append(st["빗장"])
    out.append(("축 꼬치", down(st["축 꼬치"], cur, 40.0, 2.0)))
    cur.append(st["축 꼬치"])
    h, k_, d = t["H"], t["K"], math.dist(t["H"], t["K"])
    lay = lambda a: _place(link_local(), a / DEG + 180.0, k_[0] + d * math.cos(a), k_[1] + d * math.sin(a))   # noqa: E731  # 걸이에서 둥근 구멍 쪽으로 a
    a0, a1 = t["lev"], math.atan2(h[1] - k_[1], h[0] - k_[0])
    out.append(("이음 고리를 옆 팔과 나란히 눕혀 걸이에", down(lay(a0), cur, 25.0, 0.5)))
    out.append(("이음 고리를 아래로 돌리기", max(_hits(lay(a0 + (a1 - a0) * i / 40), cur) for i in range(41))))
    cur.append(mv["이음 고리"])
    for k in ("막대 쪽 꼬치", "막대 쪽 고리", "손잡이 꼬치", "레버 손잡이 꼬치"):
        out.append((k, down(mv[k], cur, 25.0)))
        cur.append(mv[k])
    return out


@lru_cache(None)
def hook_ratio():
    """1초 두 바퀴에서 갈고리를 누르는 힘이 무게 몫의 몇 배로 줄어드나(가장 작을 때). 테 가운데의 빨라짐과 막대가 흔들리는 빨라짐을 모두 나쁜 쪽으로"""
    m, x, y = mass()["rod"]
    q = K.to_mesh(rod_local())
    izz = float(q.moment_inertia[2][2]) * RHO + m * (x * x + y * y)      # 테 가운데 둘레의 관성 모멘트(g mm2)
    w = 4 * math.pi
    return 1.0 - (m * -x * EC * w * w + izz * EC / L * w * w) / (m * -x * 9810.0)


def lever_back(mu):
    """막대를 내릴 때: 레버를 쉬는 쪽으로 돌리는 무게의 돌림힘(레버, 손잡이 꼬치, 이음 고리, 매달린 갈고리) / 굴대 마찰"""
    m, x, y = mass()["lever"]
    hs = math.pi * K.SKEWER_D ** 2 / 4 * SK_HAN * 0.7e-3
    pin, wl, wh, w = mass()["pin"][0], mass()["link"][0], rod_split()[1], 9e9
    for lev in (-lev_max(), 0.0, lev_max()):
        c, s = math.cos(lev * DEG), math.sin(lev * DEG)
        tq = m * (x * c - y * s) - hs * LH_R * s + (wl + wh + pin) * ARM * c
        w = min(w, tq / (mu * (m + hs + pin + wl + wh) * (SHAFT_P + CLR)))
    return w


@lru_cache(None)
def solid_kin():
    """실제 입체 대조(30도마다, 두 물림): 갈고리 홈 천장과 돌기, 테와 편심, 편심과 굴대 관의 틈이 설계 틈과 어긋나는 양의 최댓값(mm)"""
    w, b = 0.0, statics()["받침판"]
    for mode in ("A", "B"):
        for a in range(0, 360, 30):
            d = movers(run(a * DEG, mode))
            for p, q, g in ((d["편심 막대"], d["밸브 막대"], NOT_TOP), (d["편심 막대"], d["편심 바퀴"], CLR), (d["편심 바퀴"], b, CLR)):
                w = max(w, abs(float(p.min_gap(q, 3.0)) - g))
    return w


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{a} mm {c}개" for a, c in sorted(by.items(), reverse=True))


_KS = kin_stats()


def _mid(ln):
    """편심이 맨 위·아래일 때 밸브 막대가 한가운데에서 벗어난 거리(mm): 막대가 짧을수록 큼"""
    return ln - math.sqrt(ln * ln - EC * EC)


CUT_TXT = _cut_text()
LASH = lash_solid()

GUIDE = dict(
    principle="증기 기관은 밸브(증기 길을 여닫는 문)를 언제 여느냐에 따라 도는 쪽이 바뀌어요. 밸브를 움직이는 것은 편심 바퀴예요. 편심 바퀴는 가운데가 축에서 조금 비껴난 바퀴예요. "
              f"편심 바퀴가 돌면 둘레의 테가 끌려다니고, 테에 달린 편심 막대가 밸브 막대를 좌우로 {_KS['stroke']:.0f} mm 움직여요. "
              "그런데 편심 바퀴는 축에 붙어 있지 않고 헐거워요. 축 원판의 돌기가 편심 바퀴의 반원 홈 끝을 밀 때만 함께 돌아요. "
              "축을 거꾸로 돌리면 돌기가 홈의 반대쪽 끝까지 반 바퀴를 혼자 가요. 그동안 편심 바퀴는 서 있어요. 그래서 밸브가 움직이는 때가 축보다 반 바퀴 어긋나고, 기관은 거꾸로 돌 수 있어요. "
              "이렇게 도는 쪽을 뒤집는 일을 역전이라고 해요. 역전할 때는 세운 레버로 편심 막대의 갈고리를 들어 밸브 막대를 풀어 줘요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 얇은 고리(2 mm) {RINGS[2]}개도 준비해요. 자른 끝은 사포로 다듬어요.",
        "책상에서 해요. 받침판의 굵은 굴대 관(바퀴가 끼워져 도는 기둥)이 오른쪽에 오게 놓아요. 밸브 막대는 돌기가 앞을 보고 돌기에서 조금 더 긴 쪽이 왼쪽에 오게 잡아요. 레일(막대가 미끄러지는 길)의 왼쪽 끝에서 오른쪽으로 밀어 넣어요. "
        "세운 레버는 긴 손잡이 팔을 왼쪽으로 눕혀요. 레버 구멍의 홈을 가는 굴대의 귀(작은 혀)에 맞춰 끼워요. 끝까지 내려가면 손잡이 팔이 위로 서게 돌려요. 이제 레버는 앞으로 빠지지 않아요.",
        f"받침판을 뒤판 앞에 대요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. "
        f"{H_LV[0]}와 {H_LV[1]} 꼬치 사이에 세운 레버가 서 있어야 해요. 굴대 관은 아직 비워 둬요.",
        "편심 바퀴를 굴대 관에 끼워요. 반원 홈이 앞을 보게 해요. 둥근 원판이 아래로, 넓은 균형추(반대쪽에서 무게를 맞추는 살)가 위로 가게 돌려 놓아요. 테를 씌우기 전에는 균형추가 조금 더 무거워요. 저절로 돌아가려고 하면 다음 단계까지 손으로 잡아요.",
        "편심 막대의 테를 편심 바퀴의 원판에 씌워요. 볼록한 꼬치 자리가 앞을 보게 해요. 밸브 막대를 좌우로 조금 움직여 돌기를 갈고리 홈 밑에 맞춰요. 그대로 뒤로 밀면 돌기가 홈에 들어가요.",
        f"축 원판을 굴대 관에 끼워요. 손잡이 구멍이 맨 아래에 오게 하면 뒷면의 돌기가 반원 홈에 쏙 들어가요. 빗장을 굴대 관 끝의 홈에 왼쪽에서 밀어 넣어요. 구멍이 가운데에 오면 {SK_AX} mm 꼬치를 빗장과 굴대 관 속으로 넣어 {H_O} 구멍에 꽂아요. "
        "꼬치 앞 끝이 굴대 관 끝보다 조금 안쪽에 올 때까지 밀어요. 이제 축 원판도 편심 바퀴도 테도 빠지지 않아요.",
        f"레버 옆 팔 끝에는 걸이(귀 둘이 달린 짧은 기둥)가 있어요. 이음 고리를 옆 팔과 나란히 눕혀요. 둥근 구멍이 오른쪽에 오게 해요. 긴 구멍을 걸이에 끼우고 끝까지 밀어요. 둥근 구멍이 갈고리 위로 가게 아래로 돌리면 귀가 이음 고리를 붙잡아요. "
        f"{SK_LK} mm 꼬치 1개를 둥근 구멍에 넣어 갈고리 위 구멍에 끝까지 밀어요. 꼬치에 얇은 고리를 끼워요. 고리와 이음 고리 사이는 종이 네 장 두께만큼 띄워요.",
        f"{SK_HAN} mm 꼬치 2개를 손잡이로 써요. 하나는 축 원판 구멍에, 하나는 세운 레버 위 구멍에 끝까지 밀어 넣어요.",
        "축 손잡이를 시계 반대 방향으로 천천히 돌려요. 밸브 막대가 좌우로 오가요. 이제 역전해요. 손잡이가 맨 아래에 오면 멈춰요. 세운 레버를 왼쪽으로 밀어요. 갈고리가 올라가 밸브 막대가 풀려요. "
        "레버를 잡은 채 축 손잡이를 시계 방향으로 반 바퀴 돌려 맨 위로 보내요. 이때 편심 바퀴는 서 있어요. 레버를 천천히 놓으면 갈고리가 제 무게로 내려와 돌기를 다시 물어요. 축을 시계 방향으로 계속 돌려요. "
        "반 바퀴를 다 못 돌리고 레버를 놓아도 괜찮아요. 축을 더 돌리면 돌기가 홈 끝에 닿은 뒤부터 밀어요. 어긋나서 갈고리가 돌기 위에 얹히면 밸브 막대를 좌우로 조금 움직여요. 도는 동안 편심 바퀴와 테 사이에 손가락을 넣지 않아요.",
    ],
    ask=["앞으로 돌 때와 거꾸로 돌 때를 견주어 보세요. 축 손잡이가 맨 오른쪽에 있을 때 밸브 막대는 각각 어느 쪽 끝에 있나요?",
         "이번에는 갈고리를 들지 않고 축을 거꾸로 돌려 보세요. 반 바퀴 동안 밸브 막대는 어떻게 되나요? 그 까닭을 돌기와 반원 홈으로 말해 보세요."],
    simplify=[
        f"편심 거리(바퀴 가운데가 축에서 비껴난 거리)는 모델(책의 기계를 본뜬 3D 설계)의 비율대로 {EC:.0f} mm예요. 이 사이트의 다른 번호보다 {SC / 50:.2f}배 크게 만들었어요. 밸브 막대가 움직이는 거리 {_KS['stroke']:.0f} mm와 돌기가 혼자 가는 각 {slip_solid()[2]:.0f}도는 모델과 같아요.",
        f"편심 막대는 모델 비율로는 {M_ROD * SC:.0f} mm인데 {L:.0f} mm로 늘렸어요. 짧으면 막대가 많이 기울어 밸브 막대가 레일에 끼기 쉬워요. 움직이는 거리는 그대로예요. 다만 막대가 짧을수록 한가운데를 지나는 때가 치우치는데, 긴 막대에서는 그 치우침이 {_mid(M_ROD * SC):.1f} mm에서 {_mid(L):.1f} mm로 줄어요.",
        "3D 설계는 편심 바퀴에 박은 핀에 막대를 끼웠어요. 여기서는 책의 그림처럼 편심 바퀴 둘레를 테로 감쌌어요.",
        "책에서는 편심 바퀴가 축에 헐겁게 끼워져 있어요. 여기서는 축과 나란히 서 있는 굴대 관의 굵은 부분에 끼웠어요. 관은 돌지 않아요. 그래서 축 원판이 편심 바퀴를 마찰로 끌고 가지 않고 돌기로만 밀어요.",
        "편심 바퀴에 균형추를 더했어요. 무거운 쪽이 아래로 저절로 돌아가면 역전하는 동안 편심 바퀴가 서 있지 못하기 때문이에요.",
        f"책의 레버는 아래 팔이 편심 막대를 비스듬히 당겨요. 여기서는 레버에 옆 팔 {ARM:.0f} mm를 달아 갈고리를 곧게 위로 {_KS['lift']:.0f} mm까지 들어요. 옆으로 당기면 편심 바퀴까지 돌아가기 때문이에요. 이음 고리에는 긴 구멍을 내서 돌 때는 레버가 가만히 쉬어요. 3D 설계에서는 도는 동안 레버도 함께 흔들려요.",
        "3D 설계는 축이 다른 각에 섰을 때 갈고리를 들어요. 여기서는 손잡이가 맨 아래일 때 들어요. 멈출 자리를 눈으로 찾기 쉬워요. 손잡이 둘과 밸브 막대의 레일, 빗장도 새로 더했어요.",
        f"도는 자리마다 틈이 조금씩 있어요. 축을 꽉 잡아도 밸브 막대는 {LASH:.1f} mm쯤 놀아요. 역전할 때 헛도는 반 바퀴는 틈이 아니라 이 장치가 일하는 방법이에요.",
    ],
    note="여덟 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 레일 턱과 귀 밑면이 비탈이기 때문이에요. "
         "굴대와 돌기에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. 편심 바퀴의 균형추에 난 가는 틈은 막지 않아요. 살을 얇게 나눠서 채움이 달라도 무게가 거의 같게 한 거예요. "
         "갈고리는 제 무게로 내려와 돌기를 물어요. 책의 기계도 막대를 내려놓아 무게로 걸어요. 그래서 무대는 세워 놓고 써요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for _, t in cycle(4) for m in movers(t).values()] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


def check():
    rows = []
    add = lambda n, ok, tx: rows.append(K.row(n, ok, tx))   # noqa: E731
    ks, S_, holes = _KS, GUIDE["steps"], (H_O,) + H_ANCH
    lo_x, hi_x, lo_y, hi_y = extent()
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안",
        all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP,
        f"축 {H_O}, 받침판 꼬치 {'·'.join(H_ANCH)}. 한 주기 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    a, b, sl = slip_solid()
    er = solid_kin()
    ph = [abs(run(x * DEG, "A")["xs"] - run((x + 180) * DEG, "B")["xs"]) for x in range(0, 360, 10)]
    add("원본과 같은 움직임: 돌기가 꼭 반 바퀴 미끄러지고, 두 물림이 180도 어긋나고, 밸브 막대 행정은 편심 거리의 두 배",
        abs(sl - 180.0) < 0.1 and abs(ks["stroke"] - 2 * EC) < 0.01 and abs(EC / SC - 0.16) < 1e-9 and max(ph) < 1e-6 and er < 0.03,
        f"편심 바퀴를 붙들고 축 원판 입체를 돌려 돌기가 홈 끝에 닿는 각 {a:.2f}·{b:.2f}도, 합 {sl:.2f}도(원본 180). 행정 {ks['stroke']:.2f} mm(원본 편심 거리 0.16 곱하기 배율 {SC:g} 곱하기 2 = {2 * 0.16 * SC:.1f}). "
        f"편심 막대 {L:g} mm 는 원본 비율 {M_ROD * SC:.0f} 와 다름(학생 글에 적음), 기울기 최대 {ks['tilt']:.1f}도. 두 물림 24자세의 실제 입체에서 갈고리 홈 천장·테·편심 구멍의 틈이 설계와 어긋나는 양 최대 {er:.3f} mm")
    lift0 = pose(PARK, PARK, 1.0)
    rel = min(hit(movers(pose(PARK, PARK, 1.0, x))["편심 막대"], slide_local().translate((x + dx, Y0, 0.0))) for x in (run(PARK)["xs"],) for dx in (0.0,))
    free = max(hit(movers(lift0)["편심 막대"], slide_local().translate((run(PARK)["xs"] + dx, Y0, 0.0))) for dx in np.arange(-12.0, 12.1, 1.0))
    slack = S1 - ks["dhi"]
    add("레버를 당기면 갈고리가 밸브 막대를 놓고, 쉴 때는 이음 고리가 갈고리를 안 당김", rel < 1e-6 and free < 1e-6 and slack > 0.5 and S0 + 0.5 < ks["dlo"],
        f"갈고리를 {ks['lift']:.1f} mm 들면 밸브 막대가 좌우 12 mm 를 지나도 겹침 {free:.4f}. 도는 동안 두 이음 꼬치 사이 {ks['dlo']:.1f}~{ks['dhi']:.1f} mm, 긴 구멍은 {S0:g}~{S1:g} mm 까지 받아 줘서 레버가 쉼")
    v1, w1, n1 = nominal_overlaps()
    add("실제 입체끼리 겹침 0(한 주기 다섯 단계)", v1 <= TOL_V, f"{n1}자세 모든 부품·꼬치·고리·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm")
    pv, pw, seen = play_hits()
    add("놀음: 두 부품이 저마다 나쁜 쪽으로 움직여도 이웃과 안 닿음(여덟 방향, 앞뒤 다섯 자리)", pv <= TOL_V,
        f"겹침 최대 {pv:.4f} {pw}. 가까운 쌍 {len(seen)}: " + ", ".join(f"{p}~{q}" for p, q in seen) + ". 움직이는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in deltas().items() if max(v) > 0.35))
    cv, cg = crank_clear()
    add("미끄러지는 동안 축 원판이 편심 바퀴를 마찰로 끌지 않음: 손으로 기울이고 밀어도 돌기 옆면 말고는 안 닿음(실제 입체)", cv <= TOL_V and cg >= 0.2,
        f"구멍 틈만큼 {TILT_C / DEG:.1f}도 기울이고 옆으로 {2 * CLR:g} mm 밀 때 여덟 방향·다섯 자리 겹침 {cv:.4f}, 가장 가까운 거리 {cg:.2f} mm")
    ec = ecc_calm()
    ok = all(min(v) > 1.1 for v in ec.values()) and min(ec[0.5]) >= 5.0
    fm = fill_mass(ecc_local)
    add("역전하는 동안 편심 바퀴가 제자리에 서 있고, 돌 때 돌기를 앞지르지 않음(마찰 0.5 에서 5배, 어느 마찰에서도 1.1배 넘게)", ok,
        "붙드는 마찰 돌림힘 나누기 돌리려는 돌림힘(천천히, 1초에 두 바퀴, 막대를 드는 동안): " + "; ".join(f"마찰 {m} 에서 {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}배" for m, v in ec.items()) + ". 부품 무게가 5퍼센트 어긋난 몫과, 편심 바퀴·편심 막대의 채움이 15·30·100퍼센트로 서로 다른 아홉 경우의 가장 나쁜 값. 편심 바퀴 무게 " + "·".join(f"{fm[q][0]:.0f}" for q in FILLS) + " 그램")
    hk, d5, d7, l5, l7 = hook_ratio(), drop_ratio(0.5), drop_ratio(0.77), lever_back(0.5), lever_back(0.77)
    add("갈고리가 제 무게로 내려오고 도는 동안 안 벗겨짐(무게에 맡기는 곳, 원본도 내려놓아 걸음)", d5 >= 5 and l5 >= 5 and min(d7, l7) >= 1.1 and hk > 0 and ST_IN < L and climb() < SOLE - 1.5 - 1.0,
        f"내려오려는 돌림힘 나누기 마찰: 막대 {d5:.1f}배(마찰 0.5)·{d7:.1f}배(0.77), 레버 {l5:.1f}배·{l7:.1f}배. 1초에 두 바퀴에서도 갈고리를 누르는 힘이 멈췄을 때의 {hk:.2f}배 남음. "
        f"테 마찰이 갈고리를 들려는 팔 {ST_IN:g} mm 는 돌기 마찰이 붙드는 팔 {L:g} mm 보다 짧아서 마찰이 얼마든 못 들고, 막대가 기울며 타고 오르는 높이는 {climb():.2f} mm 까지(물린 깊이 {SOLE - 1.5:.1f} mm)")
    mu_ = misuse()
    add("순서를 틀리게 다뤄도 부딪히지 않음(실제 입체): 레버를 당긴 채 한 바퀴, 어중간한 각에서 내림, 갈고리를 안 들고 거꾸로, 갈고리가 돌기 위에 얹힘", mu_[0] <= TOL_V and mu_[4] < 60.0 and mu_[5] > 0.3,
        f"{mu_[2]}자세 겹침 최대 {mu_[0]:.4f} {mu_[1]}. 걸이와 이음 꼬치 사이 가장 가까울 때 {mu_[3]:.1f} mm(긴 구멍은 {S0:g} 부터). 이음 고리가 걸이 귀와 직각에서 벗어나는 각 {mu_[4]:.0f}도까지(빠지는 자리는 90도 둘레). "
        f"편심 막대와 편심 바퀴를 축 원판에 닿을 때까지 앞으로 밀어도 손잡이 꼬치와 {mu_[5]:.2f} mm 떨어짐")
    lm, each, mech = lock_mu()
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", lm >= LOCK_NEED and lever_lock() >= LOCK_NEED,
        f"모든 접촉(굴대 관 둘, 돌기, 테, 갈고리, 레일 바닥·옆·턱)에 같은 마찰: 전체 {lm:.3f}, 레일과 편심만 {mech:.3f}. 손이 축 손잡이를 미는 여섯 경우(가까이·꼬치 끝 곱하기 곧게·가운데 쪽 15도·앞뒤 15도) "
        + "·".join(f"{v:.2f}" for v in each) + f". 레버 손잡이 끝을 15도 비스듬히 밀 때 {lever_lock():.2f}")
    nd = {(m, r): hand_need(m, run_load(m, r)) for m in (0.2, 0.3, 0.5) for r in (0.0, 2.0)}
    add("손 10 뉴턴 안에서 돌아감(천천히, 1초에 두 바퀴)", all(v is not None and v < HAND for v in nd.values()),
        "가장 나쁜 자리·나쁜 손 방향에서 드는 힘: " + ", ".join(f"마찰 {m} {'1초 두 바퀴' if r else '천천히'} {v:.2f} 뉴턴" for (m, r), v in nd.items()))
    kp = keep_report()
    add("손으로 당겨도 안 빠짐: 모양이 막음(입체를 옮겨 봄, 막는 부품도 잡혀 있음)", all(f <= TOL_V and v > 0.3 for _, f, v in kp) and link_pull()[1] <= PEG_PULL / 1.1 and K.RING_OD > K.TURN_D + 2,
        "; ".join(f"{n} {v:.2f}" for n, _, v in kp) + f" 세제곱 mm 넘게 걸림. 노는 만큼(축 원판 {FWD:.2f} mm)은 겹침 0. 얇은 고리(바깥 지름 {K.RING_OD:g}, 구멍 {K.TURN_D:g})가 받는 힘은 이음 고리 끝을 당길 때 {link_pull()[1]:.1f} 뉴턴(한계 {PEG_PULL / 1.1:.1f}), 레버 걸이는 {link_pull()[0]:.1f} 뉴턴(귀로 받음)")
    st = stress_rows()
    p, fd, _, _ = hold_peak()
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 1도마다): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s_ <= l_ for _, s_, l_ in st),
        f"경우: 밸브 막대를 {HOLD:g} 뉴턴까지 붙잡고 손잡이를 억지로 돌림(막대 {p:.0f}, 돌기 {fd:.0f} 뉴턴), 손잡이·레버·갈고리 끝을 가장 나쁜 쪽과 앞으로 10 뉴턴(빗장 {max(bar_forces()[:2]):.0f} 뉴턴). " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in st))
    ap_ = anchor_pull()
    add(f"받침판 꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
        ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + ". 손 10 뉴턴은 비스듬한 쪽까지 26방향")
    fg = finger_scan()
    add(f"손잡이 둘: 축에서 18 mm 이상, 8 mm 이상 물림(축 {HTOP - HB0:.1f}, 레버 {LHT - LH0:.1f}), 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상",
        CR >= 18 and LH_R >= 18 and HTOP - HB0 >= 8 and LHT - LH0 >= 8 and all(z <= TIP and g >= FING_NEED for g, _, z in fg),
        "; ".join(f"{n} 축에서 {r:.1f}, 끝 {z:.1f}, 가장 가까운 것 {w} {g:.1f} mm" for n, r, (g, w, z) in zip(("축 손잡이", "레버 손잡이"), (CR, LH_R), fg)))
    pn, pl = pinch(), pinch_lift()
    add(f"손가락 끼임(n130 방식, 점마다): 손가락(지름 16)이 들어갔다가 닫히는 자리는 틈 12 mm 에서 {PINCH_LIM:.1f} 뉴턴 아래", all(v[1] <= PINCH_LIM for v in pn.values()) and all(v <= PINCH_LIM for v in pl.values()),
        "두 물림 한 바퀴 1도마다 두 방향, 윤곽 0.5 mm 마다, 판·레일까지 모든 쌍. 닫히는 쌍: " + ("; ".join(f"{a}~{b} {v[1]:.1f} 뉴턴(축 {v[2]}도)" for (a, b), v in pn.items()) or "없음") + ". 레버로 들고 내릴 때: " + ("; ".join(f"{a}~{b} {v:.1f} 뉴턴" for (a, b), v in pl.items()) or "없음"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음(실제 입체를 움직임)", w <= TOL_V, ", ".join(n for n, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    wl = _walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{q['label'].split('(')[0]} {wl[q['file']]:.2f}" for q in PARTS if wl[q['file']] < 90))
    tips = {"축 손잡이": (HB0 + SK_HAN, HTOP), "레버 손잡이": (LH0 + SK_HAN, LHT), "이음": (BS0 + SK_LK, RING_Z + 2.0), "축": (SK_BACK + SK_AX, HUB1 + BAR0 + CAP_T), "받침판": (SK_BACK + SK_AN, Z_BASE)}
    nr = len([k for k in movers(run(0.0)) if k.endswith("쪽 고리")])
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 고리와 빗장 앞으로 1 mm 넘게 나옴, 고리 수",
        all(x <= TIP and x - y >= 1.0 for x, y in tips.values()) and nr == RINGS[2] and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0,
        f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 끝 {x:.1f}" for k, (x, _) in tips.items()) + f"; 얇은 고리 {nr}개")
    msgs, ok = [], True
    for q in PARTS:
        m = q["make"]()
        bb, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh, wt = float(ar[(nz < -0.72) & (zc > 0.05)].sum()), _watertight(m)
        ok = ok and wt and oh < 1.0 and max(bb[3] - bb[0], bb[4] - bb[1]) <= K.BED - 6 and abs(bb[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{q['label'].split('(')[0]} {bb[3] - bb[0]:.0f}, {bb[4] - bb[1]:.0f}, 높이 {bb[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    cut = sorted((int(x), int(y)) for x, y in re.findall(r"(\d+) mm (\d+)개", S_[0]))
    used = {}
    for t_ in S_[1:]:
        for x, y in re.findall(r"(\d+) mm 꼬치(?: (\d+)개)?", t_):
            used[int(x)] = used.get(int(x), 0) + int(y or 1)
    texts = [GUIDE["principle"], GUIDE["note"]] + S_ + GUIDE["ask"] + GUIDE["simplify"] + [q["label"] + " " + q["pose"] for q in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and dict(cut) == used and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and 5 <= len(S_) <= 9 and all(h in S_[2] + S_[5] for h in holes) and f"{LASH:.1f} mm" in GUIDE["simplify"][7]
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개, 헛도는 양을 입체로 재어 적음", ok, (f"맞음. 밸브 막대가 노는 폭 {LASH:.2f} mm" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양(뚫린 구멍은 비움)"""
    return K.D.man_plan(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def rail_fronts():
    """앞에서 본 레일 둘(윗면)과 막힌 끝"""
    tip = RAIL_U.bounds[0]
    return [box(RAIL_X0, Y0 + tip, WALL_X, Y0 + RAIL_YO), box(RAIL_X0, Y0 - RAIL_YO, WALL_X, Y0 - tip), box(WALL_X, Y0 - 5.0, WALL_X + 4.0, Y0 + 5.0)]


def horn_fronts():
    """앞에서 본 굴대 관 끝의 두 뿔"""
    y = SLOT_HW - (HEAD_UP - SLOT1) / math.tan(CONE * DEG)
    return [circ(TUBE_R, O).intersection(box(O[0] - 20, O[1] + a, O[0] + 20, O[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


SKC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
BASE_HI = ("#fdba74", "#b45309")
COL = {"받침판": ("#fde3c4", "#b45309"), "편심 바퀴": ("#fbbf24", "#92400e"), "편심 막대": ("#93c5fd", "#1e40af"), "축 원판": ("#c4b5fd", "#5b21b6"), "밸브 막대": ("#86efac", "#166534"),
       "세운 레버": ("#fca5a5", "#991b1b"), "이음 고리": ("#5eead4", "#115e59"), "빗장": RGC, "막대 쪽 고리": RGC}
ORDER = ("받침판",) + tuple(PEG_NAMES.values()) + ("밸브 막대", "세운 레버", "편심 바퀴", "편심 막대", "축 원판", "축 꼬치", "빗장", "이음 고리", "막대 쪽 고리", "막대 쪽 꼬치", "손잡이 꼬치", "레버 손잡이 꼬치")


def _paint(f, d, proj, op=0.95):
    for k in ORDER:
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, op)
        if proj is front_proj and k == "밸브 막대":                # 레일 턱이 막대 가장자리를 앞에서 덮음
            for g in rail_fronts():
                f.path(g, *BASE_HI, 0.8, op)
        if proj is front_proj and k == "세운 레버":
            f.path(circ(SHAFT_P, Q).union(affinity.translate(ear_plan(EAR_A), *Q)), *BASE_HI, 0.8, op)
            f.path(rod_top(d), *COL["밸브 막대"], 0.8, op)
        if proj is front_proj and k == "이음 고리":                # 레버 걸이는 이음 고리 앞으로 나옴
            f.path(hook_front(d), *COL["세운 레버"], 0.8, op)
        if proj is front_proj and k == "빗장":
            for g in horn_fronts():
                f.path(g, *BASE_HI, 0.8, op)
        if proj is front_proj and k == "편심 막대":                # 갈고리 홈에 물린 돌기는 막대와 나란함
            f.path(rod_top(d), *COL["밸브 막대"], 0.8, op)


def hook_front(d):
    """레버 걸이(기둥과 귀 둘)의 앞모습: 레버를 귀 높이에서 자른 단면"""
    return K.D.man_slice(d["세운 레버"], PO_TOP - 0.5)


def rod_top(d):
    """밸브 막대 돌기의 앞모습"""
    b = d["밸브 막대"].bounding_box()
    return circ(PIN_S, (b[0] + SL_L, Y0))


def slip_pic(f, cx, cy, s, sig, psi, title):
    """축 원판을 걷어 낸 그림: 편심 바퀴와 반원 홈, 돌기 자리"""
    f.at(cx, cy, s)
    fl, di, pk, win = ecc_plans()
    tr = lambda g, a: affinity.rotate(g, a / DEG, origin=(0, 0))   # noqa: E731
    f.path(tr(fl.difference(win).difference(ecc_slits()).difference(circ(STEP_R + CLR)), psi), "#fde68a", "#92400e", 0.9)
    f.path(tr(di.difference(win).difference(circ(STEP_R + CLR)), psi), "#fbbf24", "#92400e", 0.9)
    f.path(tr(pk, psi), "#ffffff", "#92400e", 0.9)
    f.path(circ(STEP_R), *BASE_HI, 0.8)
    f.path(tr(sector(DR0, DR1, 90.0 - DOG_A / 2, 90.0 + DOG_A / 2, 16), sig), "#7c3aed", "#5b21b6", 0.9)
    f.path(circ(K.SKEWER_D / 2, (CR * math.cos(sig), CR * math.sin(sig))), *SKC, 0.9)
    f.text(cx, cy + 40.5 * s + 20, title, "s", "middle", px=True)


def draw_assembly():
    f = K.Fig(1220, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 앞으로 도는 모습. 빨간 점선 = 레버를 왼쪽으로 밀었을 때의 레버와 갈고리", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = run(PARK)
    d = all_solids(t)
    _paint(f, d, front_proj)
    up = movers(pose(PARK, PARK, 1.0))
    for k in ("세운 레버", "편심 막대"):
        f.path(front_proj(up[k]), "none", "#dc2626", 0.9, 0.9, dash="4 3")
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    f.label(Q[0], Q[1] + LH_R, -20, 168, "레버 손잡이 꼬치", "start")
    f.label(Q[0] - 1, Q[1] + 16, -84, 134, "세운 레버", "end")
    f.label(t["K"][0], t["K"][1], 6, 149, "레버의 걸이", "start")
    f.label(t["H"][0] + 2, t["H"][1], 6, 125, "이음 꼬치와 얇은 고리", "start")
    f.label((t["K"][0] + t["H"][0]) / 2 + 2, (t["K"][1] + t["H"][1]) / 2, 6, 137, "이음 고리", "start")
    f.label(2, Y0 - 1, 14, 38, "편심 막대", "start")
    f.label(-66, Y0 - 4, -74, 34, "밸브 막대(레일 속)", "end")
    f.label(t["xs"], Y0 - 2, -34, 20, "밸브 막대의 돌기", "end")
    f.label(O[0] + 26, O[1] + 26, 92, 126, "축 원판", "start")
    f.label(O[0] - 9, O[1] + 1, 50, 156, f"빗장과 축 꼬치({H_O})", "start")
    f.label(O[0] + 3, O[1] - CR, 78, 14, "축 손잡이 꼬치", "start")
    f.arc_arrow(O[0], O[1], RC + 4, -60, 10)
    f.text(790, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(850, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, side_proj, 0.8)
    f.label(40, Q[1] + LH_R, 66, 168, "레버 손잡이", "start")
    f.label(23, 100, 46, 122, "이음 고리", "start")
    f.label(8, 104, 46, 134, "편심 바퀴의 균형추", "start")
    f.label(24, 88, 46, 104, "축 원판", "start")
    f.label(30, O[1], 46, 76, "빗장", "start")
    f.label(52, O[1] - CR, 66, 28, "축 손잡이", "start")
    f.text(20, 690, "축 원판을 걷어 내고 본 반원 홈. 보라색 = 축 원판의 돌기, 노란색 = 편심 바퀴, 갈색 점 = 축 손잡이 자리", "t", "start", px=True)
    for i, (a, tx) in enumerate(((PARK, "① 앞으로 돌 때: 돌기가 홈 끝을 밀어요"), (PARK - math.pi / 2, "② 거꾸로 돌리는 중: 편심 바퀴는 서 있어요"), (PARK - math.pi, "③ 반 바퀴 뒤: 돌기가 반대쪽 끝에 닿아요"))):
        slip_pic(f, 200 + 400 * i, 792, 1.9, a, PARK, tx)
    K.notes(f, 910, [f"● 축을 한 바퀴 돌리면 밸브 막대가 좌우로 {_KS['stroke']:.0f} mm 갔다 와요. 축을 거꾸로 돌리면 돌기만 반 바퀴를 혼자 가고, 그 뒤로는 편심 바퀴를 반대쪽에서 밀어요.",
                     "● 뒤에서 앞으로: 받침판, 편심 바퀴와 밸브 막대와 레버, 편심 막대, 축 원판, 이음 고리, 빗장."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 960)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.0

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 260, 220, "받침판", [f"굴대 관 지름 {2 * STEP_R:g}(뒤)와 {2 * TUBE_R:g}(앞), 레버 굴대 지름 {2 * SHAFT_P:g}", "가운데에 레일 둘, 꼬치 구멍 다섯"])
    put(ecc_make(), 660, 180, "편심 바퀴", [f"원판 지름 {2 * RS:g}, 가운데가 축에서 {EC:g} 비껴남", "반원 홈과 반대쪽 균형추"])
    put(crank_make(), 980, 180, "축 원판", [f"지름 {2 * RC:g}, 손잡이는 축에서 {CR:g}", "뒷면에 돌기 하나(그림에서는 가운데 구멍 아래)"])
    put(rod_make(), 260, 540, "편심 막대", [f"테 가운데에서 갈고리 홈까지 {L:g}, 테 안지름 {2 * ST_IN:g}"])
    put(lever_make(), 660, 520, "세운 레버", [f"손잡이까지 {LH_R:g}, 옆 팔 {ARM:g}. 구멍에 열쇠 홈, 팔 끝에 걸이"])
    put(link_make(), 980, 440, "이음 고리", [f"둥근 구멍 하나와 긴 구멍 하나, 두께 {LK1 - LK0:g}"])
    put(bar_make(), 980, 580, "빗장", [f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}"])
    put(slide_make(), 260, 770, "밸브 막대", [f"돌기 지름 {2 * PIN_S:g}. 옆면은 레일 턱 밑에 물리는 비탈"])
    K.notes(g, 900, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    t = run(PARK)
    sol = all_solids(t)
    d, hk = {k: front_proj(m) for k, m in sol.items()}, hook_front(sol)
    tip = RAIL_U.bounds[0]
    sl = box(t["xs"] - SL_L, Y0 - tip, t["xs"] + SL_R, Y0 + tip)
    pin = circ(PIN_S, (t["xs"], Y0))
    T, pegs = GUIDE["steps"], list(H_ANCH)
    sks = pegs + [H_O]
    b_ = [d["받침판"]] + rail_fronts() + [circ(STEP_R, O), circ(SHAFT_P, Q)]
    o3 = b_ + [sl, pin, d["세운 레버"]]
    o4 = o3 + [d["편심 바퀴"]]
    o5 = o4 + [d["편심 막대"], pin]
    o6 = o5 + [d["축 원판"], d["빗장"]]
    o7 = o6 + [d["이음 고리"], hk, d["막대 쪽 고리"], d["막대 쪽 꼬치"]]
    o8 = o7 + [d["손잡이 꼬치"], d["레버 손잡이 꼬치"]]
    lying = front_proj(_place(lever_local(), KEY_POSE, *Q))
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[affinity.translate(sl, -12.0, 0.0), affinity.translate(pin, -12.0, 0.0), lying], old=b_, arrows=[(-108, Y0 - 26, -84, Y0 - 26)], spin=[(Q[0], Q[1], 34, 165, 105)], text=[(60, 140, "책상에서")]),
        dict(cap=T[2], new=o3, sk=pegs),
        dict(cap=T[3], new=[d["편심 바퀴"]], old=o3, sk_old=pegs),
        dict(cap=T[4], new=[d["편심 막대"], pin], old=o4, sk_old=pegs),
        dict(cap=T[5], new=[d["축 원판"], d["빗장"]] + horn_fronts(), old=o5, sk=[H_O], sk_old=pegs, arrows=[(O[0] - 40, O[1], O[0] - 14, O[1])],
             stack=[("뒤판", 6.0, "board"), ("받침판", Z_BASE, "old"), ("편심 바퀴와 테", D1 - Z_BASE, "old"), ("틈", A0 - D1, "gap"), ("축 원판", A1 - A0, "new"), ("빗장", CAP_T, "new")],
             stack_title="축 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[6], new=[d["이음 고리"], hk, d["막대 쪽 고리"], d["막대 쪽 꼬치"]], old=o6, sk_old=sks,
             stack=[("갈고리 위", BS_TOP - BS0, "old"), ("이음 고리", LK1 - BS_TOP, "new"), ("고리", RING_Z + 2.0 - LK1, "ring"), ("", BS0 + SK_LK - RING_Z - 2.0, "gap")], stack_title="이음 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[7], new=[d["손잡이 꼬치"], d["레버 손잡이 꼬치"]], old=o7, sk_old=sks),
        dict(cap=T[8], old=o8, sk_old=sks, spin=[(O[0], O[1], RC - 4, -70, 0)], arrows=[(Q[0] - 4, 156, Q[0] - 26, 156), (t["xs"] - 14, 40, t["xs"] + 14, 40)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "2단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(run(PARK)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"179-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda ln, at, m: dict(kind="skewer", len=ln, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), pr("slider", mv["밸브 막대"]), pr("lever", mv["세운 레버"])]),
        dict(text=T[2], add=[sk(SK_AN, h, st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[3], add=[pr("eccentric", mv["편심 바퀴"])]),
        dict(text=T[4], add=[pr("rod", mv["편심 막대"])]),
        dict(text=T[5], add=[pr("shaft", mv["축 원판"]), pr("bar", st["빗장"]), sk(SK_AX, H_O, st["축 꼬치"])]),
        dict(text=T[6], add=[pr("link", mv["이음 고리"]), sk(SK_LK, "갈고리 위", mv["막대 쪽 꼬치"]), dict(kind="ring", t=2, solid=mv["막대 쪽 고리"])]),
        dict(text=T[7], add=[sk(SK_HAN, "축 손잡이", mv["손잡이 꼬치"]), sk(SK_HAN, "레버 손잡이", mv["레버 손잡이 꼬치"])]),
        dict(text=T[8], add=[]),
    ])
