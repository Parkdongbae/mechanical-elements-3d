# 177 기관 분리 장치(풀림) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m177.ts, 키트 kit/k177.ts(K177), 설계표 docs/mm507-sheets/177.md(짝은 176.md).
# 원문: 고리를 돌려 홈을 177 의 자리에 두면, 다른 크랭크의 손목(핀)이 홈을 그냥 지나가 이 고리가 달린 크랭크를 돌리지 않아요.
#
# 원본에서 그대로: 고리 반지름(0.40 x 50 = 20), 지름 방향으로 뚫린 홈, 고리가 크랭크 끝의 눈 둘레에서 90도 돎(풀 때 반시계, 이을 때 시계), 눈의 돌기는 핀이 지나는 길보다 뒤, 핀 왕복 +-36(손잡이를 좌우로 46도씩 흔들면).
# 바꾼 것: 팔 86 → 50(핀이 온 바퀴를 돌게), 핀은 같은 축의 손잡이 크랭크에 달림(원본은 유령 핀의 왕복), 핀이 굵음(속에 손잡이 꼬치), 홈은 핀 길을 따라 굽음, 고리는 꼬치로 잠금.
# 짝 번호 n176 과 같은 것: 핀을 홈 안에 둔 채 고리를 돌려 이음(헛도는 각이 작고, 크랭크가 앞서 떨어져 핀을 치지 않음). 다른 것: 크랭크가 도는 통이 아니라 붙박이 통 위에 앉아(끌려가지 않음) 무게추로 거의 균형.
# 무게추는 떨어짐을 막는 장치가 아님(채움에 따라 무게중심이 앞뒤로 바뀜): 손에서 놓치거나 핀을 홈 밖에 둔 채 이었을 때 떨어지는 힘을 작게 할 뿐.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~4.2(붙박이 통 ~20.9, 굴대 ~35.1) · 크랭크 팔 4.5~9.0(통 ~23.7, 무게추 ~13) · 고리 9.2~20.6(홈 바닥 13.1) · 핀 16.6~ · 손잡이 크랭크 막대 24~29.6(통은 뒤로 4.4 까지) · 빗장 29.7~33.3 · 손잡이 끝 58.6(놀음·기울기까지 60 안).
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

NO = 177
NAME = "기관 분리 장치(풀림)"
MODEL = "m177"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k177.ts K177) ═════════════════
M_ARM, M_RING, M_SLOT, M_STROKE = 1.72, 0.40, 0.09, 0.72
H_O = "K9"
S = K.hole(H_O)
L = 50.0                                          # 두 크랭크의 팔(축 ~ 고리 가운데 = 축 ~ 핀)
R = M_RING * K.UNIT                               # 고리 반지름 20(원본 그대로)
PIN_R = 5.0
SWEEP = 2 * math.asin((R + PIN_R) / (2 * L)) / DEG       # 핀이 고리 바깥을 밀 때 핀과 고리 가운데 사이 각(도)
SWING = math.asin(M_STROKE * K.UNIT / L) / DEG    # 핀이 원본처럼 좌우 36 씩 오가는 손잡이 각

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 4.2
D0 = 4.4                                          # 손잡이 크랭크 통 뒤 끝
A0, A1, AH = 4.5, 9.0, 23.7                       # 크랭크 팔 뒷면·앞면, 통 앞 끝
CW1 = 13.0                                        # 무게추 앞면(핀이 이 앞을 지나감)
SLV1 = 20.9                                       # 붙박이 통 앞 끝
G0, GB, FL, G1 = 9.2, 11.2, 13.1, 20.6            # 고리 뒷면, 귀가 덮는 바닥, 홈 바닥, 앞면
P0, B0, B1 = 16.6, 24.0, 29.6                     # 핀 뒤 끝, 손잡이 크랭크 막대 뒷면·앞면
CAP_T = 3.6
HB0, SK_HAN = 18.6, 40                            # 손잡이 꼬치 구멍 바닥, 길이
LB0, SK_LOCK = 6.5, 20                            # 잠금 꼬치 구멍 바닥, 길이
SK_AN, SK_BAR = 15, 15
AN_TOP = 4.0
SK_BACK = AN_TOP - SK_AN
TIP = 60.0
Z_PIN = (P0 + G1) / 2                             # 핀이 고리를 미는 높이

# ═════════════════ 치수 ═════════════════
CLR = 0.2
TUBE_R, DT = 9.6, 12.2                            # 굴대, 손잡이 크랭크 통 바깥
SLV_IN, SLV_R = DT + 0.25, 15.0                   # 붙박이 통(그 속에서 손잡이 크랭크 통이 돌고, 크랭크는 이 통 바깥을 돎)
HUB_F, HUB_A, HUB_D = 18.4, 21.0, 23.0            # 크랭크 통, 크랭크 가운데 판, 손잡이 크랭크 가운데 원
ARM_HW, BAR_W = 14.0, 16.0
BAR_END = 6.0                                     # 막대 끝이 핀 가운데에서 더 나간 길이(끝은 축을 가운데로 둥긂)
CAP_R, CAP_HW = 11.2, K.FIT_D / 2 + 2.15
SLOT_HW = CAP_HW + 0.25
CONE = 50.0
TC = math.tan(CONE * DEG)
H_CH = PIN_R + 1.5                                # 홈 폭의 반
BOSS = 5.4                                        # 고리가 도는 눈 돌기
LK = 14.2                                         # 고리 가운데 ~ 잠금 구멍
EAR_OUT, EAR_W, KEY_ALLOW = 1.6, (6.2, 4.4), 0.35    # 마주 보는 귀 둘. 폭이 달라 고리가 거꾸로는 안 끼워짐
EAR_Z = GB + 0.1
EAR_TIP = 0.95                                    # 귀 끝의 두께
EAR_TOP = EAR_Z + EAR_OUT * TC + EAR_TIP
WELL = EAR_TOP + 0.4                              # 귀 자리가 끝나고 홈 벽까지 비탈로 좁아지기 시작하는 높이(핀 뒤 끝보다 뒤)
CB_R = BOSS + EAR_OUT + 0.14                       # 귀 자리
CLOSED, OPEN, KEY = 0.0, 90.0, -45.0              # 고리가 팔에서 돌아간 각: 맞물림, 풀림, 고리를 끼우는 각
EAR_A = (90.0, 270.0)
NOTCH = tuple(a - KEY for a in EAR_A)
CW_IN, CW_OUT, CW_HALF = 18.0, 61.0, 60.0         # 무게추 안·바깥 반지름, 부채꼴 반각(채움 15~100퍼센트에서 두 쪽으로 치우친 돌림힘이 비슷한 값, worst_fill 로 확인)
B_OUT = 49.0
H_ANCH = ("H6", "N6", "H12", "N12")
HANG = 90.0                                       # 크랭크를 세워 둔 각(원본처럼 고리가 위)

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
TOL_V = 0.01
PLA = 1.24e-3                                     # 꽉 찬 무게(그램 / 세제곱 mm)
Z_HAND = HB0 + SK_HAN - FING_L / 2
Z_NEAR = B1 + FING_L / 2


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _place(m, deg, x=0.0, y=0.0):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def up(m, z):
    return m.translate((0.0, 0.0, float(z)))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def rot(g, deg, c=(0.0, 0.0)):
    return affinity.rotate(g, deg, origin=c)


def sector(at, wide, r, n=24):
    return Polygon([(0.0, 0.0)] + [polar(r, at + wide * (k / n - 0.5)) for k in range(n + 1)])


def polar(r, deg, c=(0.0, 0.0)):
    return c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG)


def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


# ═════════════════ 입체(부품마다 자기 원점 = 축, 팔·막대는 +x) ═════════════════
def key_hole():
    """고리 바닥 구멍: 돌기가 도는 구멍 + 두 귀가 지나는 열쇠 홈 둘"""
    r = BOSS + EAR_OUT + KEY_ALLOW
    return unary_union([circ(BOSS + CLR)] + [rot(box(0.0, -(w / 2 + KEY_ALLOW), r, w / 2 + KEY_ALLOW).intersection(circ(r)), a) for w, a in zip(EAR_W, NOTCH)])


@lru_cache(None)
def channel():
    """홈: 풀림 자세에서 축을 가운데로 한 둥근 띠(핀이 지나는 길). 고리 좌표에서는 축이 +y 쪽"""
    return circ(L + H_CH, (0.0, L), 360).difference(circ(L - H_CH, (0.0, L), 360))


@lru_cache(None)
def ring_plans():
    """고리의 세 층(원점 = 고리 가운데, 맞물림 자세): 바닥, 귀 자리가 파인 바닥, 앞으로 솟은 두 호. 잠금 구멍 둘(맞물림 = +x 홈 어귀, 풀림 = -y 호 속)"""
    fine = lambda g: g.buffer(-0.02).buffer(0.02).simplify(0.002)   # noqa: E731  # 아주 얇은 조각 없애기(STL 이 새지 않게)
    disc, key = circ(R, n=128), key_hole()
    fits = unary_union([circ(K.FIT_D / 2, c) for c in ((LK, 0.0), (0.0, -LK))])
    well = unary_union([circ(CB_R), key])
    return fine(disc.difference(unary_union([key, fits]))), fine(disc.difference(unary_union([well, fits]))), fine(disc.difference(unary_union([channel(), circ(K.TURN_D / 2, (0.0, -LK)), circ(K.TURN_D / 2, (LK, 0.0))])))


@lru_cache(None)
def ring_local():
    """앞으로 솟은 두 호는 홈 벽까지 가득. 뒤쪽 귀 자리(깊이 WELL 까지)는 50도 비탈로 좁아져 서포트가 필요 없음"""
    a, b, c = ring_plans()
    r = BOSS + EAR_OUT + KEY_ALLOW + 0.05
    well = _cyl(r, FL - 1.0, WELL, n=96) + mf.Manifold.cylinder((r - 2.0) * TC, r, 2.0, 96).translate((0.0, 0.0, WELL - 0.001))
    return K.prism(a, G0, GB) + K.prism(b, GB - 0.01, FL) + (K.prism(c, FL - 0.01, G1) - well)


def arm_front():
    return unary_union([circ(HUB_A), box(0.0, -ARM_HW, L, ARM_HW), circ(R, (L, 0.0))]).buffer(4.0).buffer(-4.0)


def cw_plan(half):
    """무게추: 고리 반대쪽 부채꼴(벌어진 각의 반 half 도), 모서리 둥글게"""
    return circ(CW_OUT).difference(circ(CW_IN)).intersection(sector(180.0, 2 * half, 200.0)).buffer(-3.0).buffer(3.0)


def cw_slits(half):
    """무게추에 난 좁은 틈(둥근 줄 넷, 가운데 살을 남겨 여덟 조각). 틈마다 벽이 생겨 속을 덜 채워도 무게가 거의 그대로임"""
    q = unary_union([circ(a + 1.5).difference(circ(a - 1.5)) for a in (29.0, 37.0, 45.0, 53.0)])
    q = q.intersection(sector(180.0, 2 * half, 200.0).buffer(-5.0)).difference(box(-90.0, -2.5, 0.0, 2.5))
    return q.buffer(-1.2).buffer(1.2)


@lru_cache(None)
def arm_plan(half=CW_HALF):
    return unary_union([arm_front(), cw_plan(half)]).buffer(3.0).buffer(-3.0).simplify(0.002)


def arm_solid(half=CW_HALF):
    """크랭크: 원점 = 축, 고리 자리가 +x. 통, 팔, 무게추, 눈 돌기(귀 둘), 잠금 꼬치가 꽂히는 막힌 구멍"""
    m = K.prism(arm_plan(half), A0, A1) + K.prism(cw_plan(half).buffer(-0.01), A1 - 0.5, CW1) + _cyl(HUB_F, A1 - 0.01, AH, n=96)
    m = m - _cyl(SLV_R + CLR, A0 - 1, AH + 1, n=96) - K.prism(cw_slits(half), A0 - 1, CW1 + 1)
    zb = EAR_Z - 0.5 * TC
    cone = mf.Manifold.cylinder(EAR_TOP - zb, BOSS - 0.5, BOSS - 0.5 + (EAR_TOP - zb) / TC, 96).translate((0, 0, zb))
    m = m + _cyl(BOSS, A1 - 0.01, EAR_TOP, L, 0.0, 96)
    for w, a in zip(EAR_W, EAR_A):
        tab = mf.Manifold.cube((BOSS + EAR_OUT, w, EAR_TOP - EAR_Z + 2.0)).translate((0.0, -w / 2, EAR_Z - 1.0))
        m = m + _place(tab ^ cone ^ _cyl(BOSS + EAR_OUT, 0, 40, n=96), a, L, 0.0)
    return m - _cyl(K.TURN_D / 2, LB0, A1 + 1, L + LK, 0.0, 48)


FILLS = [(a, b) for a in (0.15, 0.3, 0.6, 1.0) for b in (0.15, 0.3, 0.6, 1.0)]        # 속을 채우는 비율(크랭크, 고리)


@lru_cache(None)
def fill_parts(half):
    """겉 1.6 mm(벽 4겹)와 위아래 약 1 mm 는 꽉 차고 속은 비율만큼 찰 때를 위해 크랭크·고리를 1 mm 마다 자른 (겉까지 모두, 속) 의 (무게 g, 무게 x 거리, 관성)"""
    out = []
    for m, x0 in ((arm_solid(half), 0.0), (_place(ring_local(), OPEN), L)):
        b = m.bounding_box()
        zs = np.arange(b[2] + 0.5, b[5], 1.0)
        sl = [affinity.translate(K.D.man_slice(m, float(z)), x0, 0.0) for z in zs]
        tot = np.zeros((2, 3))
        for i, g in enumerate(sl):
            core = Point(0, 0).buffer(0)
            if 0 < i < len(sl) - 1:
                core = g.buffer(-1.6).intersection(sl[i - 1]).intersection(sl[i + 1])       # 바로 위나 아래가 비면 그 자리는 꽉 찬 겉
            for k, q in enumerate((g, core)):
                for t in getattr(q, "geoms", [q]):
                    if not t.is_empty:
                        a = t.area * PLA
                        tot[k] += (a, a * t.centroid.x, a * (t.centroid.x ** 2 + t.centroid.y ** 2 + t.area / math.pi / 2))
        out.append(tot)
    return out


PEG_G = math.pi * K.SKEWER_D ** 2 / 4 * SK_LOCK * 0.7e-3


def fill_mass(p_arm, p_ring, half=CW_HALF):
    """크랭크와 고리의 속을 p 만큼만 채워 뽑을 때 크랭크 묶음(잠금 꼬치까지)의 (무게 g, 무게중심 x, 관성)"""
    q = sum(t[0] - (1.0 - p) * t[1] for t, p in zip(fill_parts(half), (p_arm, p_ring)))
    x = L + LK
    w, c, j = q[0] + PEG_G, q[1] + PEG_G * x, q[2] + PEG_G * x * x
    return float(w), float(c / w), float(j)


@lru_cache(None)
def arm_local():
    return arm_solid()


@lru_cache(None)
def eye_local():
    """크랭크 끝(눈 판과 돌기)만 잘라 낸 것: 고리와 견주는 셈을 빠르게"""
    return arm_local() ^ mf.Manifold.cube((80.0, 80.0, 40.0)).translate((25.0, -40.0, 0.0))


@lru_cache(None)
def drv_plan():
    return unary_union([circ(HUB_D), box(0.0, -BAR_W / 2, 90.0, BAR_W / 2).intersection(circ(L + BAR_END, n=192)).buffer(-1.5).buffer(1.5)]).buffer(4.0).buffer(-4.0).simplify(0.002)


@lru_cache(None)
def pin_local():
    """핀(손잡이 크랭크에서 뒤로 뻗은 기둥). 속은 앞에서 꽂는 손잡이 꼬치 구멍, 구멍 끝은 꼬치가 걸리는 50도 비탈(뒤집어 뽑을 때 천장이 뜨지 않게)"""
    r, z1 = K.FIT_D / 2, P0 - 0.5
    seat = mf.Manifold.cylinder(HB0 - z1, r - (HB0 - z1) / TC, r, 48).translate((L, 0.0, z1))
    return _cyl(PIN_R, P0, B0 + 0.01, L, 0.0) - _cyl(r, HB0, B1 + 1, L, 0.0, 48) - seat


@lru_cache(None)
def bar_only():
    """손잡이 크랭크에서 핀을 뺀 것: 막대와 뒤로 뻗은 긴 통"""
    m = K.prism(drv_plan(), B0, B1) + _cyl(DT, D0, B0 + 0.01, n=96)
    return m - _cyl(TUBE_R + CLR, D0 - 1, B1 + 1, n=96) - _cyl(K.FIT_D / 2, B0 - 1, B1 + 1, L, 0.0, 48)


@lru_cache(None)
def drv_local():
    return bar_only() + pin_local()


@lru_cache(None)
def bar_local():
    """빗장(뒷면 z = 0)"""
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, 0.0, CAP_T) - _cyl(K.FIT_D / 2, -1, CAP_T + 1, 0, 0, 48)


SLOT0, BAR0, SLOT1, HEAD_UP = 0.0, 0.1, CAP_T, CAP_T + 1.9     # 손잡이 크랭크 앞면에서 잰 높이: 홈 바닥, 빗장 뒷면, 비탈 시작, 굴대 끝
BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * TC - (BAR0 + CAP_T)
FWD = BAR0 + BAR_UP                                  # 손잡이 크랭크가 앞으로 노는 양
T_END = B1 + HEAD_UP


def slot_plan():
    dy = (HEAD_UP + 1.0 - SLOT1) / TC
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_UP + 1.0), (-SLOT_HW + dy, HEAD_UP + 1.0), (-SLOT_HW, SLOT1)])


def base_plan():
    """받침판(원점 = 축): 둥근 판. 가장자리가 크랭크 팔을 뒤에서 받쳐 덜 기울게 함"""
    return circ(B_OUT, n=128)


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, Z_BASE) + _cyl(TUBE_R, Z_BASE - 0.01, T_END, n=96) + (_cyl(SLV_R, Z_BASE - 0.01, SLV1, n=96) - _cyl(SLV_IN, Z_BASE - 1, SLV1 + 1, n=96))
    m = m - K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0)).translate((0.0, 0.0, B1)) - _cyl(K.FIT_D / 2, T_END - SK_BAR, T_END + 1, 0, 0, 32)
    m = m.translate((*S, 0.0))
    for h in H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BASE + 1, *K.hole(h), 32)
    return m


@lru_cache(None)
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 80.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}


@lru_cache(None)
def statics():
    d = {"받침판": base_asm()}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, AN_TOP)
    d["빗장"] = bar_local().translate((*S, B1 + BAR0))
    d["빗장 꼬치"] = _sk(*S, T_END - SK_BAR, T_END)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def arm_unit(rr):
    return {"크랭크": arm_local(), "고리": _place(ring_local(), rr, L, 0.0), "잠금 꼬치": _sk(L + LK, 0.0, LB0, LB0 + SK_LOCK)}


def drv_unit():
    return {"손잡이 크랭크": drv_local(), "손잡이 꼬치": _sk(L, 0.0, HB0, HB0 + SK_HAN)}


def movers(arm, rr, pin):
    """arm = 크랭크 각, rr = 고리가 크랭크에서 돌아간 각, pin = 손잡이 크랭크 각(도)"""
    return {**{k: _place(m, arm, *S) for k, m in arm_unit(rr).items()}, **{k: _place(m, pin, *S) for k, m in drv_unit().items()}}


def all_solids(*pose):
    return {**movers(*pose), **statics()}


def poses(step=5):
    """(상태, 크랭크 각, 고리 각, 핀 각): 풀림은 크랭크가 선 채 핀만 온 바퀴, 맞물림은 핀이 홈 안에서 함께, 바깥은 핀이 고리 바깥을 밀며(두 쪽)"""
    rg = [float(a) for a in range(0, 360, step)]
    out = [("풀림", HANG, OPEN, a) for a in rg] + [("맞물림", a, CLOSED, a) for a in rg]
    for sg in (1, -1):
        out += [("바깥", a + sg * (SWEEP + 0.02), CLOSED, a) for a in rg]
    return out


def overlaps(d, still=()):
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"} or (p in still and q in still):      # 무대끼리(뒤판이 바닥판 홈에 꽂힘), 이미 잰 붙박이끼리
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    (worst, who), ps = overlaps(statics()), poses(10)
    for st, *p in ps:
        v, w = overlaps(all_solids(*p), statics())
        if v > worst:
            worst, who = v, f"{w}({st}, 핀 {p[2]:g}도)"
    return worst, who, len(ps)


# ═════════════════ 움직임: 실제 입체의 단면을 굴려 봄(n176 과 같은 셈) ═════════════════
@lru_cache(None)
def cut_plans():
    """핀 단면과 고리 단면(크랭크에서, 맞물림·풀림)을 입체에서 잘라 냄"""
    pin = K.D.man_slice(drv_local(), Z_PIN).intersection(circ(PIN_R + 2.0, (L, 0.0)))
    return pin, {rr: K.D.man_slice(_place(ring_local(), rr, L, 0.0), Z_PIN) for rr in (CLOSED, OPEN)}


def roll(rr, arm0, drv0, turns, sgn=1, step=1.0):
    """손잡이 크랭크를 sgn 쪽으로 turns 바퀴 돌림. 핀이 고리에 파고들면 안 파고들 때까지만 크랭크를 같은 쪽으로 밂(크랭크는 스스로 움직이지 않음). 돌려줌: (손잡이 간 각, 크랭크 간 각)"""
    pin, rings = cut_plans()
    ring = rings[rr]
    bad = lambda a, d: abs((d - a + 180.0) % 360.0 - 180.0) < 40.0 and rot(pin, d - a).intersection(ring).area > 1e-4   # noqa: E731  # 40도 넘게 떨어지면 닿을 수 없음
    a, d = arm0, drv0
    for _ in range(int(round(turns * 360 / step))):
        d += sgn * step
        if bad(a, d):
            lo, hi = 0.0, step * 1.5
            if bad(a + sgn * hi, d):
                return sgn * (d - drv0), float("nan")
            while hi - lo > 1e-3:
                m = (lo + hi) / 2
                lo, hi = (m, hi) if bad(a + sgn * m, d) else (lo, m)
            a += sgn * hi
    return sgn * (d - drv0), sgn * (a - arm0)


@lru_cache(None)
def motion():
    return {(nm, sg): roll(rr, 0.0, d0, tn, sg) for nm, rr, d0, tn in (("맞물림", CLOSED, 0.0, 2), ("풀림", OPEN, 0.0, 2), ("바깥", CLOSED, 180.0, 1)) for sg in (1, -1)}


LAG = {sg: motion()["맞물림", sg][0] - motion()["맞물림", sg][1] for sg in (1, -1)}
LASH = LAG[1] + LAG[-1]                           # 맞물림에서 도는 쪽을 바꿀 때 헛도는 각


# ═════════════════ 놀음 ═════════════════
# 손잡이 크랭크: 구멍 두 끝이 굴대에 걸림(앞은 빗장, 뒤는 받침판). 크랭크: 구멍이 붙박이 통에, 뒤는 받침판 테, 앞은 손잡이 크랭크 막대에 걸림
T_DRV = min(2 * CLR / (B1 - D0), (D0 - Z_BASE + FWD) / (DT + CAP_HW))
A_FWD, A_BK = B0 + FWD - AH, A0 - Z_BASE
T_ARM = min(2 * CLR / (SLV1 - A0), (A_FWD + A_BK) / (B_OUT - 1.0 + HUB_F))


@lru_cache(None)
def ring_play():
    """고리가 돌기 위에서 노는 양을 실제 입체로 잼(잠금 꼬치는 없는 셈): (옆으로 밀리는 양, 앞으로 나오는 양, 기우는 각(라디안))"""
    arm, ring = eye_local(), _place(ring_local(), OPEN, L, 0.0)

    def most(ok, hi):
        lo = 0.0
        for _ in range(9):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if ok(m) else (lo, m)
        return lo
    mv = max(most(lambda x, u=u: hit(ring.translate((u[0] * x, u[1] * x, 0.0)), arm) <= TOL_V, 2.0) for u in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    fw = most(lambda z: hit(up(ring, z), arm) <= TOL_V, 2.0)
    tl = max(most(lambda t, az=az: any(hit(up(tilt_solid(ring, t * DEG, az, (L, 0.0, G0)), z), arm) <= TOL_V for z in np.linspace(-0.2, fw + 0.8, 8)), 6.0) for az in range(0, 360, 45))
    return mv, fw, tl * DEG


RING_MV, RING_UP, T_RING = ring_play()
SLOP = ((K.TURN_D - K.SKEWER_D) / 2 + (K.FIT_D - K.SKEWER_D) / 2) / LK        # 잠금 꼬치가 있어도 고리가 도는 양(라디안)
FL_UP = A_FWD + T_ARM * (L + R - HUB_F) + RING_UP + T_RING * R                # 고리의 어느 곳이든 앞으로 올 수 있는 최대
CR_UP = A_FWD + T_ARM * (L + R - HUB_F)                                       # 크랭크의 어느 곳이든
PIN_DN = (D0 - Z_BASE) + T_DRV * (L + PIN_R - DT)                             # 핀과 막대가 뒤로 갈 수 있는 최대
DRV_UP = FWD + T_DRV * (L + PIN_R - CAP_HW)
SIDE = CLR + CLR + RING_MV + T_DRV * abs((D0 + B1) / 2 - Z_PIN) + T_ARM * (Z_PIN - (A0 + SLV1) / 2)       # 핀과 고리가 옆으로 어긋날 수 있는 최대


@lru_cache(None)
def pass_through():
    """풀림: 핀이 온 바퀴 지나갈 때 핀과 크랭크·고리·잠금 꼬치 사이. 실제 입체를 핀이 지나는 높이마다(1 mm) 잘라 0.25도마다 잼.
    돌려줌 (제자리 옆 틈, 놀음을 다 썼을 때 옆 틈, 그때 핀 끝과 홈 바닥 사이 앞뒤 틈, 그 자세의 실제 입체 겹침, 놀음을 2.5배로 했을 때 겹침)
    놀음: 핀이 옆으로 SIDE 만큼 열여섯 방향, 고리가 잠금 꼬치 틈만큼 두 쪽으로 돎"""
    d = movers(HANG, OPEN, HANG)
    e = polar(L, HANG, S)
    zs = np.arange(P0 + 0.2, G1, 1.0)
    cut_ = lambda m: unary_union([K.D.man_slice(m, float(z)) for z in zs])   # noqa: E731
    obs = {k: cut_(d[k]) for k in ("크랭크", "고리", "잠금 꼬치")}
    an = np.arange(0.0, 360.0, 0.25) * DEG
    pts = np.stack([S[0] + L * np.cos(an), S[1] + L * np.sin(an)], -1)
    g0 = min(float(shapely.distance(shapely.points(pts), o).min()) for o in obs.values()) - PIN_R
    g1 = 99.0
    for sg in (1, -1):
        r = affinity.rotate(obs["고리"], sg * SLOP / DEG, origin=e)
        for k in range(16):
            q = shapely.points(pts + np.array(polar(SIDE, 22.5 * k)))
            g1 = min([g1] + [float(shapely.distance(q, o).min()) - PIN_R for o in (r, obs["크랭크"], obs["잠금 꼬치"])])

    def clash(f):
        v, pin = 0.0, _place(pin_local(), 0.0)
        for sg in (1, -1):
            r = _place(ring_local(), OPEN + sg * f * SLOP / DEG, L, FL_UP * 0.0)
            r = up(r, f * FL_UP)
            for k in range(8):
                u = polar(f * SIDE, 45.0 * k)
                for a in range(-33, 34, 3):
                    q = _place(pin, a).translate((u[0], u[1], -f * PIN_DN))
                    v = max(v, hit(q, r), hit(q, up(arm_local(), f * CR_UP)))
        return v
    return g0, g1, P0 - FL - FL_UP - PIN_DN, clash(1.0), clash(2.5)


@lru_cache(None)
def play_hits():
    """두 묶음(크랭크·고리·잠금 꼬치 / 손잡이 크랭크·손잡이 꼬치)을 놀음만큼 실제로 옮기고 기울여도 다른 것에 안 닿나. 돌려줌 (겹침, 어디, 핀과 고리 호가 앞뒤로 물린 깊이의 최솟값)"""
    st, worst, who = statics(), 0.0, ""
    arm_n, drv_n = ("크랭크", "고리", "잠금 꼬치"), ("막대", "핀", "손잡이 꼬치")
    fix = [st[k] for k in ("뒤판", "바닥판", *PEG_NAMES.values())]
    fwd = {"고리": FL_UP, "크랭크": CR_UP, "잠금 꼬치": CR_UP}
    zc_a, zc_d = (A0 + SLV1) / 2, (D0 + B1) / 2
    for mode, arm, rho, pin in poses(30):
        d = movers(arm, rho, pin)
        d["막대"], d["핀"] = _place(bar_only(), pin, *S), _place(pin_local(), pin, *S)
        for az in range(0, 360, 45):
            a = {n: tilt_solid(d[n], T_ARM, az, (*S, zc_a)) for n in arm_n}
            b = {n: tilt_solid(d[n], T_DRV, az, (*S, zc_d)) for n in drv_n}
            for n, m in {**a, **b}.items():
                if n in arm_n:                         # 기울면 뒤쪽 가장자리가 받침판을 짚고 앞으로 들림
                    m = up(m, max(0.0, T_ARM * B_OUT - A_BK))
                for q in fix:
                    v = hit(m, q)
                    if v > worst:
                        worst, who = v, f"{n}~뒤판·꼬치({mode}, 핀 {pin:g}도)"
            tg = [("고리", "막대"), ("잠금 꼬치", "막대"), ("크랭크", "핀"), ("잠금 꼬치", "핀")] + ([("고리", "핀")] if mode == "풀림" else [])
            for x, y in tg:                        # 고리 쪽은 앞으로, 손잡이 쪽은 뒤로 가장 많이
                for m in (up(d[x], fwd[x]), up(a[x], fwd[x] - T_ARM * (L + R))):
                    for w in (up(d[y], -PIN_DN), up(b[y], T_DRV * (L + PIN_R) - PIN_DN)):
                        v = hit(m, w)
                        if v > worst:
                            worst, who = v, f"{x}~{y}({mode}, 핀 {pin:g}도)"
    return worst, who, (G1 - P0) - DRV_UP - A_BK - (G0 - A1)


@lru_cache(None)
def tip_worst():
    """손잡이 크랭크를 앞으로 끝까지 당기고 굴대 틈만큼 기울였을 때 손잡이 꼬치 끝의 가장 앞(입체)"""
    h = _sk(L, 0.0, HB0, HB0 + SK_HAN)
    return FWD + max(tilt_solid(h, T_DRV, az, (0.0, 0.0, (D0 + B1) / 2)).bounding_box()[5] for az in range(0, 360, 45))


@lru_cache(None)
def contact():
    """바깥: 핀을 붙박아 두고 크랭크를 돌려 고리 바깥이 핀에 닿는 각(도)을 입체로 찾음(두 쪽). 닿는 자리가 고리 가운데에서 얼마나 먼지도"""
    pin = _place(pin_local(), 90.0)
    out = []
    ring = lambda a: _place(_place(ring_local(), CLOSED, L, 0.0), a)   # noqa: E731
    for sg in (1, -1):
        lo, hi = 20.0, 60.0                         # lo 겹침, hi 안 겹침
        for _ in range(24):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if hit(ring(90.0 + sg * m), pin) > 1e-6 else (lo, m)
        c = K.to_mesh(ring(90.0 + sg * (hi - 0.15)) ^ pin).vertices.mean(0)
        e = polar(L, 90.0 + sg * hi)
        out.append((hi, math.hypot(c[0] - e[0], c[1] - e[1])))
    return out


SWEEPS = contact()


@lru_cache(None)
def ring_turn():
    """핀을 홈 안에 둔 채 고리를 풀림과 맞물림 사이로 돌릴 때(3도마다) 겹침 최댓값: 핀이 홈 가운데에서 비켜난 자리 포함. 잠금 구멍이 돌린 뒤 팔의 구멍과 어긋나는 거리도"""
    w = 0.0
    for off in (0.0, 0.7, -0.7):
        p = _place(drv_local(), off / L / DEG)
        for a in range(0, 91, 3):
            r = _place(ring_local(), float(a), L, 0.0)
            w = max(w, hit(r, p), hit(r, eye_local()))
    return w, Point(*rot(Point(0.0, -LK), OPEN).coords[0]).distance(Point(LK, 0.0))


@lru_cache(None)
def half_ring():
    """고리를 어중간한 각에 두고(잠금 꼬치 없이) 손잡이를 돌릴 때(n176 과 같은 셈): 핀이 고리에 닿는 자리와 방향을 단면으로 찾아 힘을 풂.
    닿는 힘이 고리 가운데에서 비켜난 거리가 마찰이 버티는 거리보다 크면 고리가 스스로 돌아 비킴. 아니면 크랭크를 밂 — 크랭크를 꼼짝 않게 붙잡으면 핀에 가장 큰 힘이 걸림.
    돌려줌: {마찰: (가장 큰 핀 힘, 그때 고리 각, 고리가 비키는 경우 수, 모든 경우 수)}"""
    pin, _ = cut_plans()
    ring0 = K.D.man_slice(ring_local(), Z_PIN)
    con = []
    for g in range(0, 91, 3):
        ring = affinity.translate(rot(ring0, float(g)), L, 0.0)
        for sg, starts in ((1, (0.0, 180.0, -10.0, -14.0)), (-1, (0.0, 180.0, 10.0, 14.0))):
            for d0 in starts:
                if rot(pin, d0).intersects(ring):
                    continue
                for k in range(1, 721):
                    d = d0 + sg * 0.25 * k
                    if rot(pin, d).intersects(ring):
                        c = np.array(polar(L, d))
                        q = np.array(min((h.exterior.interpolate(h.exterior.project(Point(*c))).coords[0] for h in K.D.polys(ring)), key=lambda t: math.dist(t, c)))
                        n = (q - c) / np.linalg.norm(q - c)
                        con.append((g, n, sg * np.array([-c[1], c[0]]) / L, q - np.array([L, 0.0])))
                        break
    out = {}
    for mu in (0.0, 0.2, 0.3, 0.5):
        best, at, free = 0.0, 0, 0
        for g, n, t, q in con:
            cs, tn = float(n @ t), np.array([-n[1], n[0]])
            sn = float(tn @ t)
            f = n + mu * math.copysign(1.0, sn) * tn                               # 핀이 미끄러지며 고리에 주는 힘(누르는 힘 1)
            arms = [abs(q[0] * v[1] - q[1] * v[0]) for v in (n, f)]
            if min(arms) > mu * (BOSS + CLR) * math.hypot(1.0, mu):
                free += 1
                continue
            nf = HAND / max(cs + mu * abs(sn), 1e-6) * math.hypot(1.0, mu)
            if nf > best:
                best, at = nf, g
        out[mu] = (best, at, free, len(con))
    return out


# ═════════════════ 안 빠짐(입체를 0.05 씩 옮겨 봄, n157·n176 과 같은 셈) ═════════════════
@lru_cache(None)
def holds():
    """{이름: (처음 닿을 때까지 간 거리, 거기서 0.3 더 간 뒤 3 mm 까지 걸리는 부피의 최솟값)}"""
    st = statics()

    def slide(m, blk, mv=up):
        x = 0.0
        while hit(mv(m, x), blk) <= TOL_V and x < 8.0:
            x += 0.05
        return x, min(hit(mv(m, x + e), blk) for e in np.arange(0.3, 3.01, 0.3))
    out, low = {}, lambda q: min(q, key=lambda t: t[1])   # noqa: E731
    bar, base, sk = st["빗장"], st["받침판"], st["빗장 꼬치"]
    out["손잡이 크랭크를 앞으로(빗장이 막음)"] = low(slide(_place(drv_local(), a, *S), bar) for a in range(0, 360, 30))
    out["빗장을 앞으로(굴대의 비탈 홈이 막음)"] = slide(bar, base)
    for s, w in ((1, "오른쪽"), (-1, "왼쪽")):
        out[f"빗장을 {w}으로(빗장 꼬치가 막음)"] = slide(bar, sk, lambda m, x, s=s: m.translate((s * x, 0.0, 0.0)))
    out["크랭크를 앞으로(손잡이 크랭크가 막음)"] = low(slide(arm_local(), _place(drv_local(), a)) for a in range(0, 360, 30))
    out["고리를 앞으로(풀림에서 맞물림까지 10도마다, 돌기의 귀가 막음)"] = low(slide(_place(ring_local(), float(r), L, 0.0), eye_local()) for r in range(0, 91, 10))
    for rr, nm in ((CLOSED, "맞물림"), (OPEN, "풀림")):
        for s, w in ((1, "반시계"), (-1, "시계")):
            out[f"고리를 {w} 쪽으로 돌림({nm}, 잠금 꼬치가 막음)"] = slide(_place(ring_local(), rr, L, 0.0), arm_unit(rr)["잠금 꼬치"], lambda m, x, s=s: _place(m.translate((-L, 0.0, 0.0)), s * x * 5.0, L, 0.0))
    t = 1e9
    for rr in (CLOSED, OPEN):                          # 테 한쪽을 붙박이로 젖혀 봄(여덟 방향)
        for az in range(0, 360, 45):
            piv = (L + R * math.sin(az * DEG), -R * math.cos(az * DEG), G0)
            t = min(t, max(hit(tilt_solid(_place(ring_local(), rr, L, 0.0), th, az, piv), eye_local()) for th in (0.12, 0.2)))
    out["고리 한쪽을 젖힐 때(귀가 막음)"] = (0.0, t)
    return out


@lru_cache(None)
def ear_cover():
    """귀가 고리 바닥을 덮는 넓이: 끼우는 각, 맞물림에서 풀림까지의 최솟값, 거꾸로 끼우려 할 때"""
    ear = unary_union([rot(box(0.0, -w / 2, BOSS + EAR_OUT, w / 2).intersection(circ(BOSS + EAR_OUT)).difference(circ(BOSS)), a) for w, a in zip(EAR_W, EAR_A)])
    f = lambda rr: ear.intersection(rot(ring_plans()[0], rr)).area   # noqa: E731
    return f(KEY), min(f(float(a)) for a in range(0, 91, 3)), f(KEY + 180.0)


# ═════════════════ 힘(맞물려 돌 때의 평형, 모든 접촉 같은 마찰) ═════════════════
def _x(a, b):
    return a[0] * b[1] - a[1] * b[0]


def _ends(loads, z0, z1):
    """구멍 두 끝이 따로 받는 힘의 합. loads = [((fx, fy), z)]"""
    a = [sum(f[i] * (z - z0) for f, z in loads) / (z1 - z0) for i in (0, 1)]
    b = [sum(f[i] * (z1 - z) for f, z in loads) / (z1 - z0) for i in (0, 1)]
    return math.hypot(*a) + math.hypot(*b)


R_A, R_D = SLV_R + CLR, TUBE_R + CLR
C15 = math.tan(15 * DEG)


def touch(s, mu, out):
    """크랭크가 +x 일 때 (핀 가운데, 핀이 고리에 주는 힘(누르는 힘 1), 닿는 자리). out = 핀이 고리 바깥을 밀 때, 아니면 홈 벽을 곧게 밀 때"""
    e = np.array([L, 0.0])
    p = np.array(polar(L, -SWEEP if out else 0.0))
    n = (e - p) / np.linalg.norm(e - p) if out else np.array([0.0, 1.0])
    return p, n + s * mu * np.array([-n[1], n[0]]), p + PIN_R * n


def push(mu, s, loads, deg=0.0, fz=0.0, z=Z_NEAR, own=(), out=False):
    """반시계로 밀며 돎. s = 닿는 곳 마찰의 쪽(-1, 0, 1). loads = 크랭크가 받는 [((x, y), (fx, fy), z)], own = 손잡이 크랭크가 받는 것. 돌려줌 (핀 힘 N, 손 힘 H), 잠기면 None"""
    p, f, c = touch(s, mu, out)
    q = sum(_x(r, F) for r, F, _ in loads)              # 짐의 돌림힘(막는 쪽이 음수)

    def bal(N):
        return N * _x(c, f) + q - mu * R_A * _ends([(N * f, Z_PIN)] + [(F, zz) for _, F, zz in loads], A0, SLV1)
    if bal(0.0) > 0:
        N = 0.0                                        # 무게가 앞서 끌고 감
    else:
        lo, hi = 0.0, 1.0
        while bal(hi) < 0:
            lo, hi = hi, hi * 2
            if hi > 1e5:
                return None
        for _ in range(50):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if bal(m) > 0 else (m, hi)
        N = hi
    t = np.array([-p[1], p[0]]) / L
    h = np.array([math.cos(deg * DEG) * t[0] - math.sin(deg * DEG) * t[1], math.sin(deg * DEG) * t[0] + math.cos(deg * DEG) * t[1]])
    q2 = -N * _x(c, f) + sum(_x(r, F) for r, F, _ in own)

    def bal2(H):
        ld = [(H * h, z), (-N * f, Z_PIN)] + [(F, zz) for _, F, zz in own]
        # 앞뒤 몫은 핀 자리에서 젖혀 구멍 두 끝을 누르고, 받침판이나 빗장(반지름 DT 안팎)을 누름
        return H * _x(p, h) + q2 - mu * R_D * math.hypot(_ends(ld, D0, B1), 2 * H * fz * L / (B1 - D0)) - mu * H * fz * DT
    lo, hi = 0.0, 1.0
    if bal2(0.0) > 0:
        return N, 0.0
    while bal2(hi) < 0:
        lo, hi = hi, hi * 2
        if hi > 1e5:
            return None
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if bal2(m) > 0 else (m, hi)
    return N, hi


HOLDS_AT = [((L + R, 0.0), (A0 + A1) / 2), ((L, 0.0), (A0 + A1) / 2), ((L, 0.0), G1), ((25.0, 0.0), (A0 + A1) / 2)]     # 크랭크를 막는 자리와 높이
PUSHES = {"곧게": dict(), "안쪽으로 15도": dict(deg=15.0), "바깥쪽으로 15도": dict(deg=-15.0), "앞뒤로 15도": dict(fz=C15), "안팎과 앞뒤로 함께 15도": dict(deg=10.6, fz=C15 * math.sqrt(0.5)),
          "꼬치 끝만": dict(z=Z_HAND), "꼬치 끝만 앞뒤로 15도": dict(z=Z_HAND, fz=C15)}


def lock_mu(ld, **kw):
    lo, hi = 0.0, 3.0
    while hi - lo > 0.004:
        m = (lo + hi) / 2
        ok = all(push(m, s, q, out=o, **kw) for q in ld for s in (-1, 0, 1) for o in (False, True))
        lo, hi = (m, hi) if ok else (lo, m)
    return lo


@lru_cache(None)
def locks():
    """맞물려 도는 때(홈 안, 고리 바깥 두 가지)와 손잡이 크랭크 혼자 도는 때(풀림)"""
    ld = [[(r, (0.0, -1.0), z)] for r, z in HOLDS_AT]
    out = {"맞물림, " + k: lock_mu(ld, **v) for k, v in PUSHES.items()}
    own = [((L, 0.0), (0.0, -0.05), Z_PIN)]             # 풀림: 손잡이 크랭크만(작은 짐)
    for k, v in PUSHES.items():
        lo, hi = 0.0, 3.0
        while hi - lo > 0.004:
            m = (lo + hi) / 2
            lo, hi = (m, hi) if push(m, 0, [((L, 0.0), (0.0, 0.0), Z_PIN)], own=own, **v) else (lo, m)
        out["풀림, " + k] = lo
    return out


@lru_cache(None)
def mass():
    """손잡이 묶음의 (무게 g, 무게중심 x, 높이, 관성), 크랭크 묶음의 무게중심 높이. 꽉 찬 무게"""
    w = c = z = j = 0.0
    for m, rho in ((drv_local(), PLA), (_sk(L, 0.0, HB0, HB0 + SK_HAN), 0.7e-3)):
        q = K.to_mesh(m)
        g, cm = q.volume * rho, q.center_mass
        w, c, z = w + g, c + g * cm[0], z + g * cm[2]
        j += float(q.moment_inertia[2][2]) * rho + g * (cm[0] ** 2 + cm[1] ** 2)
    ms = [K.to_mesh(m) for m in arm_unit(OPEN).values()]
    return w, c / w, z / w, j, sum(m.volume * m.center_mass[2] for m in ms) / sum(m.volume for m in ms)


@lru_cache(None)
def worst_fill():
    """채움 열여섯 가지 가운데 돌림힘(무게 x 비낀 양)이 고리 쪽·무게추 쪽으로 가장 큰 것: [(채움, 무게, 비낀 양, 관성)]"""
    q = [(p, *fill_mass(*p)) for p in FILLS]
    return max(q, key=lambda t: t[1] * t[2]), min(q, key=lambda t: t[1] * t[2])


@lru_cache(None)
def hand_force(rps, mu):
    """1초 rps 바퀴로 온 바퀴 돌릴 때 드는 손 힘의 최댓값(N): 크랭크 무게(가장 치우친 채움)와 바깥으로 당기는 몫까지"""
    w2, c2, zc2, _, zc = mass()
    om, best = 2 * math.pi * rps, 0.0
    for _, w, c, _ in worst_fill():
        for a in range(0, 360, 5):
            g = (-9.81e-3 * math.sin(a * DEG), -9.81e-3 * math.cos(a * DEG))      # 크랭크가 +x 인 자리에서 본 무게 방향
            cf, cf2 = w * 1e-6 * om * om * c, w2 * 1e-6 * om * om * c2
            for s, o in itertools.product((-1, 0, 1), (False, True)):
                p = polar(c2, -SWEEP if o else 0.0)
                r = push(mu, s, [((c, 0.0), (w * g[0] + cf, w * g[1]), zc)], own=[(p, (w2 * g[0] + cf2 * p[0] / c2, w2 * g[1] + cf2 * p[1] / c2), zc2)], out=o)
                best = max(best, 1e9 if r is None else r[1])
    return best


@lru_cache(None)
def balance():
    """풀림: (크랭크 통 마찰이 버티는 비낌 {마찰: mm}, 놀음으로 앞면이 닿을 때 손잡이 크랭크가 끌 수 있는 힘보다 붙박이 통 마찰이 몇 배 센가, 손잡이 크랭크가 가장 기울어도 크랭크 통과 남는 거리)"""
    zc = mass()[4]
    e = _ends([((0.0, 1.0), zc)], A0, SLV1)
    drag = abs(zc - (A0 + SLV1) / 2)                    # 무게가 통을 젖혀 앞면이 막대에 닿을 때 누르는 힘 x 닿는 반지름(무게 1, 마찰 1)
    return {mu: mu * R_A * e for mu in (0.1, 0.2, 0.3, 0.5)}, R_A * e / max(drag, 1e-9), B0 - (D0 - Z_BASE) - T_DRV * HUB_F - (AH - A_BK)


E_PLA = 2300.0
K_SKIN = 75.0                                      # 손가락 살이 눌리는 굳기(1 mm 에 75 뉴턴, n161 과 같은 값)


def fall(w, c, j, mu, out, om, back):
    """손잡이를 갑자기 om(라디안 매 초)으로 돌리기 시작해 그대로 돌릴 때 크랭크 각을 시간 흉내로 풂. 핀은 홈 안(작은 틈) 또는 고리 밖. 돌려줌 (서로 다가오는 빠르기의 최댓값(라디안 매 초), 크랭크의 가장 큰 빠르기)"""
    W, J_, dt = w * 9.81e-3, j * 1e-6, 2.5e-4              # N, N·mm·s²(g·mm² = 1e-6)
    if out:
        lo, hi = SWEEPS[0][0] * DEG, 2 * math.pi - SWEEPS[1][0] * DEG
    else:
        lo, hi = -LAG[-1] * DEG, LAG[1] * DEG
    vmax = wmax = 0.0
    fr = mu * R_A * W
    th, v = 100.0 * DEG, 0.0
    pin = th - (1.1 * lo if out else 0.0)
    for _ in range(int(4.0 / dt)):
        g = -W * c * math.cos(th)
        if abs(v) < 1e-3 and abs(g) <= fr:
            v = 0.0
        else:
            v += g / J_ * dt
            v -= math.copysign(min(fr / J_ * dt, abs(v)), v)
        th += v * dt
        pin += om * dt
        r = th - pin
        if out:
            r %= 2 * math.pi
        else:
            r = (r + math.pi) % (2 * math.pi) - math.pi
        if r < lo or r > hi:
            low = abs(r - lo) < abs(r - hi) if not out else r < math.pi
            u = v - om
            if (low and u < 0) or (not low and u > 0):
                vmax = max(vmax, abs(u))
                v = om - back * u
            th += (lo - r) if low else (hi - r)
        wmax = max(wmax, abs(v))
    return vmax, wmax


@lru_cache(None)
def impact():
    """핀과 고리의 부딪힘: 손잡이를 1초 두 바퀴로 갑자기 돌리기 시작하거나 그대로 돌릴 때. 채움은 열여섯 가지 가운데 가장 치우친 둘, 마찰 0·0.2·0.5, 튀는 정도 0·0.5.
    손은 전혀 물러나지 않는 것으로 보고(손잡이 쪽 무게가 한없이 큰 셈) 휘고 비틀리는 것(크랭크 팔, 손잡이 막대, 핀)이 크랭크의 움직임을 다 받아 냄 + 손 10 뉴턴이 갑자기 걸리는 몫(두 배).
    돌려줌 {홈 안/고리 밖: (빠르기 m/s, 힘 N)}, 굳기 N/mm"""
    g_ = E_PLA / 2.7                                    # 비틀림 굳기
    ha, hd = Z_PIN - (A0 + A1) / 2, (B0 + B1) / 2 - Z_PIN     # 핀이 미는 높이가 팔·막대의 두께 가운데에서 비켜난 거리(비틀림)
    cs = [ll ** 3 / (3 * E * I) for ll, E, I in ((L - HUB_A, E_PLA, (A1 - A0) * (2 * ARM_HW) ** 3 / 12), (L - HUB_D, E_PLA, (B1 - B0) * BAR_W ** 3 / 12), (B0 - Z_PIN, E_PLA, math.pi * (PIN_R ** 4 - (K.FIT_D / 2) ** 4) / 4))]
    cs += [h * h * ll / (g_ * w_ * t ** 3 / 3) for h, ll, w_, t in ((ha, L - HUB_A, 2 * ARM_HW, A1 - A0), (hd, L - HUB_D, BAR_W, B1 - B0))]
    kk = 1.0 / sum(cs)
    res = {}
    for nm, o in (("홈 안", False), ("고리 밖", True)):
        for _, w, c, j in worst_fill() + ((None, *fill_mass(1.0, 1.0)),):
            for mu, back in itertools.product((0.0, 0.2, 0.5), (0.0, 0.5)):
                v = max(fall(w, c, j, mu, o, om, back)[0] for om in ((4 * math.pi,) if not o else (4 * math.pi, 0.5))) * L * 1e-3
                f = v * math.sqrt(kk * 1e3 * j * 1e-9 / (L * 1e-3) ** 2) + 2 * HAND
                if f > res.get(nm, (0, 0))[1]:
                    res[nm] = (v, f)
    return res, kk


@lru_cache(None)
def drop_hit():
    """크랭크를 손에서 놓쳐 제 무게로 맨 위에서 맨 아래까지 떨어지며(마찰 0) 손가락을 칠 때(n161 의 셈: 살이 눌리며 다 받음): (에너지 밀리줄, 힘 N, 무게추가 없다면 에너지, 힘)"""
    e = max(2 * abs(w * 9.81e-3 * c) for _, w, c, _ in worst_fill())
    bare = [K.to_mesh(arm_solid_bare()), *[K.to_mesh(m) for k, m in arm_unit(OPEN).items() if k == "고리"]]
    e0 = 2 * (sum(m.volume * PLA * m.center_mass[0] for m in bare) + PEG_G * (L + LK)) * 9.81e-3
    return e, math.sqrt(2 * e * K_SKIN), e0, math.sqrt(2 * e0 * K_SKIN)


def arm_solid_bare():
    """견주기 위한 무게추 없는 크랭크(맨 아래 x < -HUB_A 를 잘라 냄)"""
    return arm_local() ^ mf.Manifold.cube((200.0, 200.0, 60.0)).translate((-HUB_A, -100.0, 0.0)) - (K.prism(cw_plan(CW_HALF).difference(circ(HUB_A)), A0 - 1, CW1 + 1))


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수) — n157 과 같은 셈"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


def bar_stress(n1):
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨) — n157·n168 과 같은 셈"""
    ar, cy, _, wl, _ = section_props(circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0)))
    horn = n1 / ar + n1 * (TC * (BAR0 + CAP_T + BAR_UP - SLOT0) + cy - CAP_HW) / wl
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)
    m = n1 * (CAP_R - xe)
    return horn, max(m / (2 * CAP_HW * CAP_T ** 2 / 6), m * TUBE_R / (xe + TUBE_R) / ((2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6))


def cut(plan, x, th):
    """+x 로 뻗은 판을 x 에서 자른 단면의 (앞뒤로 휠 때, 판 안에서 휠 때) 단면 계수"""
    g = LineString([(x, -60.0), (x, 60.0)]).intersection(plan)
    seg = sorted((q.bounds[1], q.bounds[3]) for q in getattr(g, "geoms", [g]) if q.length > 1e-6)
    y = max(abs(v) for q in seg for v in q)
    return sum(b - a for a, b in seg) * th ** 2 / 6, sum(b ** 3 - a ** 3 for a, b in seg) * th / 3 / y


@lru_cache(None)
def pin_force():
    """핀이 고리를 미는 가장 큰 힘(N): 가) 크랭크를 붙잡고 손잡이를 10 N 으로 돌림, 나) 손잡이를 붙잡고(50 N 까지) 크랭크 끝(고리 바깥)을 10 N 으로 밂, 다) 고리를 어중간하게 두고 억지로 돌림, 라) 1초 두 바퀴로 부딪침.
    마찰 0·0.2·0.3·0.5, 닿는 곳 마찰의 두 쪽, 홈 안과 고리 바깥"""
    arm = 1e9
    for mu, s, o in itertools.product((0.0, 0.2, 0.3, 0.5), (-1, 1), (False, True)):
        _, f, c = touch(s, mu, o)
        arm = min(arm, _x(c, f) / math.hypot(1.0, mu))
    hits = impact()[0]
    return {"크랭크를 붙잡고 손잡이를 돌림": HAND * L / arm, "손잡이를 붙잡고 크랭크 끝을 밂": HAND * (L + R) / arm, "고리를 어중간하게 두고 돌림": max(v[0] for v in half_ring().values()),
            "홈 안에서 부딪침": hits["홈 안"][1], "고리 밖에서 부딪침": hits["고리 밖"][1]}, HAND * (L + R) / L


@lru_cache(None)
def stress_rows():
    F, hold = pin_force()
    N, fit = max(F.values()), K.FIT_D
    hz = max(HAND, hold)                                # 손잡이를 붙잡는 힘(가장 나쁠 때)
    far = L + R
    side = lambda z: math.hypot(hz * (Z_HAND - z), HAND * L)       # noqa: E731  # 손잡이를 옆으로 + 앞으로
    ear = max(HAND * 2 * R / (R + BOSS), N * (Z_PIN - G0) / (R + BOSS))          # 고리 테를 앞으로 당길 때(반대쪽 테가 지렛대), 핀이 앞쪽에서 밀 때 귀 하나가 받는 힘
    ap = arm_plan()
    armb = max(math.hypot(HAND * (far - x) / cut(ap, x, A1 - A0)[0], max(HAND * (far - x), N * (L - x)) / cut(ap, x, A1 - A0)[1]) + 3 * N * (Z_PIN - (A0 + A1) / 2) / (2 * ARM_HW * (A1 - A0) ** 2) for x in np.arange(HUB_A, L - 8, 2.0))
    dp = drv_plan()
    drvb = max(math.hypot((HAND * (L - x) + hz * (Z_HAND - B1)) / cut(dp, x, B1 - B0)[0], N * (L - x) / cut(dp, x, B1 - B0)[1]) for x in np.arange(HUB_D, L - PIN_R, 2.0))
    n_bar = HAND * (L + DT) / (DT + CAP_HW)               # 손잡이를 앞으로 당길 때 빗장(구멍이 먼저 걸리는 도움은 셈에 안 넣음)
    n_bar2 = HAND * (far + B_OUT) / (B_OUT + 4.0)         # 크랭크 끝을 앞으로 당겨 손잡이 크랭크를 미는 힘
    horn, bend = bar_stress(max(n_bar, n_bar2))
    tw = HAND * R / LK + 0.5 * N * H_CH / LK              # 고리 테를 손으로 비틀 때 + 핀이 홈 벽을 비비며 돌릴 때 잠금 꼬치
    spoke = 2 * math.sqrt(B_OUT ** 2 - 33.0 ** 2)          # 받침판을 축에서 33 떨어져(꼬치 바로 안쪽) 곧게 자른 길이
    slv = N * (Z_PIN - Z_BASE) + HAND * far
    return [
        ("굴대 뿌리", (side(Z_BASE) + N * (Z_PIN - Z_BASE)) / _w(2 * TUBE_R), LIM_X),
        ("굴대(꼬치 구멍이 시작하는 높이)", side(T_END - SK_BAR) / _w(2 * TUBE_R, fit), LIM_X),
        ("굴대 끝 뿔", horn, LIM_X),
        ("빗장 휨", bend, LIM_P),
        ("붙박이 통 뿌리", slv / _w(2 * SLV_R, 2 * SLV_IN), LIM_X),
        ("받침판", max(side(0.0) + N * Z_PIN, slv) / (spoke * Z_BASE ** 2 / 6), LIM_P),
        ("손잡이 크랭크 통", (side(D0) + N * (Z_PIN - D0)) / _w(2 * DT, 2 * (TUBE_R + CLR)), LIM_X),
        ("손잡이 크랭크 막대", drvb, LIM_P),
        ("핀 뿌리", max(hz * (Z_HAND - B0), N * (B0 - Z_PIN)) / _w(2 * PIN_R, fit), LIM_X),
        ("손잡이 꼬치", hz * (Z_HAND - B1) / _w(K.SKEWER_D), LIM_SK),
        ("크랭크 팔", armb, LIM_P),
        ("눈 돌기 뿌리", (N * (Z_PIN - A1) + HAND * R) / _w(2 * BOSS), LIM_X),
        ("눈 돌기 귀(좁은 쪽)", ear * EAR_OUT / (min(EAR_W) * (EAR_OUT * TC + EAR_TIP) ** 2 / 6), LIM_X),
        ("귀 밑 고리 바닥", ear * EAR_OUT / (min(EAR_W) * (GB - G0) ** 2 / 6), LIM_P),
        ("고리 호 뿌리", N * (Z_PIN - FL) / (2 * math.sqrt(R ** 2 - H_CH ** 2) * (R - H_CH) ** 2 / 6 * 0.6), LIM_X),
        ("고리 홈 바닥", N * (Z_PIN - (G0 + FL) / 2) / (2 * (R - CB_R - EAR_OUT) * (FL - G0) ** 2 / 6), LIM_P),
        ("잠금 꼬치", tw * ((FL + G0) / 2 - (LB0 + A1) / 2) / _w(K.SKEWER_D), LIM_SK),
        ("잠금 구멍(크랭크 눈 판)", tw * ((G0 - A1) + (A1 - LB0) / 2) * 6 / (K.SKEWER_D * (A1 - LB0) ** 2), LIM_P),
    ]


def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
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
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


@lru_cache(None)
def anchor_pull():
    """손 10 N(26 방향)이 손잡이 끝·크랭크 끝에(24 자세) / 크랭크 끝을 손으로 붙잡은 채(버티는 힘 그대로) 손잡이를 26 방향으로"""
    plan, pegs = affinity.translate(circ(B_OUT, n=6), *S), [K.hole(h) for h in H_ANCH]
    dirs = [np.array(v) / math.sqrt(sum(y * y for y in v)) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이": 0.0, "크랭크 끝": 0.0, "크랭크를 붙잡고 손잡이를 돌림": 0.0}
    for a in range(0, 360, 15):
        p, q, t = polar(L, a, S), polar(L + R, a, S), np.array([*polar(1.0, a + 90.0), 0.0])
        for v in dirs:
            h = ((*p, Z_HAND), tuple(HAND * v))
            for k, ld in (("손잡이", [h]), ("크랭크 끝", [((*q, G1), tuple(HAND * v))]), ("크랭크를 붙잡고 손잡이를 돌림", [h, ((*q, A1), tuple(-HAND * float(v @ t) * L / (L + R) * t))])):
                out[k] = max(out[k], peg_pull_multi(plan, pegs, ld)[0])
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이 꼬치 끝 15 mm 를 감싼 지름 16 손가락과 나머지 모든 것(손잡이 크랭크 자신도) 사이 거리. 풀림·맞물림·바깥 한 바퀴"""
    best, who = 40.0, ""
    for mode, arm, rho, pin in poses(15):
        fz = _cyl(FING_D / 2, HB0 + SK_HAN - FING_L, HB0 + SK_HAN, *polar(L, pin, S), 48)
        for k, m in all_solids(arm, rho, pin).items():
            if k != "손잡이 꼬치" and _bb_hit(fz, m, best):
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, f"{k}({mode})"
    return best, who


def _rings(g):
    for p in getattr(g, "geoms", [g]):
        if not p.is_empty:
            p = orient(p)
            yield from [p.exterior] + list(p.interiors)


def _edge(g, step):
    """윤곽 위 점들과 바깥쪽 법선"""
    P_, N_ = [], []
    for r in _rings(g):
        n = max(8, int(r.length / step))
        for k in range(n):
            a, p, b = (r.interpolate((r.length * k / n + e) % r.length) for e in (-0.05, 0.0, 0.05))
            h = math.hypot(b.x - a.x, b.y - a.y) or 1.0
            P_.append((p.x, p.y))
            N_.append(((b.y - a.y) / h, -(b.x - a.x) / h))
    return np.array(P_), np.array(N_)


FING_TRAP = 53.0                         # 손가락 양쪽 면이 이보다 크게 벌어지면(두 면 마찰 0.5 의 각 두 배) 손가락이 밀려 나와 안 끼임(n158·n168 과 같음)


def nip_bodies(rho):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (무엇과 함께 도나, 축을 원점으로 본 윤곽, 앞면 높이)"""
    skr = K.SKEWER_D / 2
    at = lambda g: affinity.translate(rot(g, rho), L, 0.0)   # noqa: E731
    top = circ(TUBE_R).union(circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW)))
    return {"크랭크": ("arm", arm_plan(), A1), "무게추": ("arm", cw_plan(CW_HALF), CW1), "크랭크 통": ("arm", circ(HUB_F), AH), "고리 바닥": ("arm", circ(R, (L, 0.0)), FL), "고리": ("arm", at(ring_plans()[2]), G1),
            "잠금 꼬치": ("arm", circ(skr, (L + LK, 0.0)), LB0 + SK_LOCK), "손잡이 크랭크": ("pin", drv_plan(), B1), "손잡이 꼬치": ("pin", circ(skr, (L, 0.0)), HB0 + SK_HAN),
            "받침판": ("fix", base_plan(), Z_BASE), "굴대": ("fix", top, T_END), "바닥판": ("fix", box(K.BOARD_X[0] - S[0], -20.0 - S[1], K.BOARD_X[1] - S[0], K.BASE_TOP - S[1]), 60.0)}


@lru_cache(None)
def pinch(n=180, step=1.5):
    """손가락 끼임을 점마다(n130 의 기준, n158·n168 의 셈): 윤곽의 점마다 거기 옆면을 댄 지름 16 손가락이 들어간 뒤 맞은편과의 틈이 12 로 닫힐 때 누르는 힘 = 손 돌림힘 나누기 틈이 줄어드는 빠르기.
    풀림(크랭크는 서 있고 핀만 돎)과 맞물림(핀이 크랭크를 밀며 함께 돎, 두 쪽) 모두, 두 방향. 돌려줌 {(가, 나): (자리 수, 가장 센 힘, 상태)}"""
    out, hits = {}, {}
    for mode, rho, off in (("풀림", OPEN, None), ("맞물림", CLOSED, 0.0), ("바깥", CLOSED, SWEEP), ("바깥", CLOSED, -SWEEP)):
        bod = nip_bodies(rho)
        th = [360.0 * k / n for k in range(n)]
        ang = lambda kd, t: {"pin": t, "arm": HANG if off is None else t + off, "fix": 0.0}[kd]   # noqa: E731, B023
        still = lambda kd: kd == "fix" or (kd == "arm" and off is None)   # noqa: E731, B023
        G, E = {}, {}
        for nm, (kd, g, _) in bod.items():
            g = g.simplify(0.02)
            E[nm] = _edge(g, step)
            G[nm] = [affinity.rotate(g, ang(kd, t), origin=(0, 0)) for t in (th[:1] if still(kd) else th)] * (n if still(kd) else 1)
            for h in G[nm]:
                shapely.prepare(h)
        GA = {k: np.array(v) for k, v in G.items()}
        for a, b in itertools.permutations(bod, 2):
            ka, kb = bod[a][0], bod[b][0]
            if ka == kb or (still(ka) and still(kb)) or (off is not None and {ka, kb} == {"arm", "pin"}):       # 서로 움직이지 않는 짝(맞물리면 핀과 크랭크는 함께 돎: 닿으러 가는 길은 풀림에서 셈)
                continue
            tip = min(bod[a][2], bod[b][2])
            obs = [o for o in bod if bod[o][2] >= tip]
            near = shapely.distance(GA[a], GA[b])
            if near.min() >= 12.0:
                continue
            P0, N0 = E[a]
            f12, Pa, Na = np.full((n, len(P0)), 50.0), [], []
            for k, t in enumerate(th):
                an = ang(ka, t) * DEG
                rot = np.array([[math.cos(an), math.sin(an)], [-math.sin(an), math.cos(an)]])
                p, nn = P0 @ rot, N0 @ rot
                Pa.append(p)
                Na.append(nn)
                if near[k] < 14.0:
                    f12[k] = shapely.distance(shapely.points(p + nn * 6.0), G[b][k]) - 6.0
            P16 = np.array(Pa) + np.array(Na) * FING_D / 2
            free = {}

            def way(j):
                if j not in free:      # noqa: B023
                    pt = shapely.points(P16[:, j])      # noqa: B023
                    free[j] = (shapely.distance(pt, GA[b]) >= FING_D / 2) & np.all([shapely.distance(pt, GA[o]) >= FING_D / 2 - 0.3 for o in obs if o != b], axis=0)      # noqa: B023
                return free[j]      # noqa: B023
            for dr in (1, -1):
                nx = np.roll(f12, -dr, axis=0)
                for k, j in zip(*np.where((f12 > 0) & (nx <= 0))):
                    c = Pa[k][j] + Na[k][j] * 6.0
                    qq = np.array(shapely.shortest_line(Point(*c), G[b][k]).coords[1])
                    u = (qq - c) / max(np.linalg.norm(qq - c), 1e-9)
                    if math.degrees(math.acos(max(-1.0, min(1.0, float(u @ Na[k][j]))))) > FING_TRAP:
                        continue
                    if any(G[o][k].distance(Point(*c)) < 5.7 for o in obs if o not in (a, b)):
                        continue
                    w_, got, kk = way(j), False, k
                    for _ in range(n):
                        if f12[kk, j] <= 0 or w_[kk]:
                            got = bool(f12[kk, j] > 0 and w_[kk])
                            break
                        kk = (kk - dr) % n
                    if not got:
                        continue
                    v = HAND * L * (2 * math.pi / n) / max(f12[k, j] - nx[k, j], 1e-9)
                    key = tuple(sorted((a, b)))
                    m, w, at = out.get(key, (0, 0.0, ""))
                    hits.setdefault(key, []).append((v, bod, off, a, b, P0[j], th[k], dr, mode))
                    out[key] = (m + 1, max(w, v), f"{mode}, 핀 {th[k]:.0f}도, 축에서 {math.hypot(*c):.0f} mm" if v > w else at)
    for key, q in hits.items():                         # 센 자리(쌍마다 스무 곳까지) 둘레만 0.5 mm·0.25도로 다시
        done, top = [], (0.0, "")
        for h in sorted(q, key=lambda t: -t[0]):
            if len(done) >= 20:
                break
            if any(h[3] == d[3] and h[7] == d[7] and h[8] == d[8] and math.dist(h[5], d[5]) < 3.0 and abs(h[6] - d[6]) < 5.0 for d in done):
                continue
            done.append(h)
            v, at = nip_fine(*h[1:8])
            if not v:                                   # 촘촘히 봐서 못 찾으면 성긴 값을 그대로 씀(센 쪽)
                v, at = h[0], f"핀 {h[6]:.0f}도"
            if v > top[0]:
                top = (v, f"{h[8]}, {at}")
        out[key] = (out[key][0], *top)
    return out


def nip_fine(bod, off, a, b, pt, t0, dr):
    """pinch 가 찾은 자리(윤곽의 점 pt, 핀 각 t0) 둘레 2 mm·3도를 0.5 mm·0.25도로 다시 셈. 손가락이 들어올 길은 이미 있다고 봄(센 쪽)"""
    ang = lambda kd, t: {"pin": t, "arm": HANG if off is None else t + off, "fix": 0.0}[kd]   # noqa: E731
    P0, N0 = _edge(bod[a][1].simplify(0.02), 0.5)
    sel = np.hypot(*(P0 - pt).T) < 2.0
    P0, N0 = P0[sel], N0[sel]
    tip = min(bod[a][2], bod[b][2])
    obs = [o for o in bod if bod[o][2] >= tip and o not in (a, b)]
    best, prev = (0.0, ""), None
    for k in range(-12, 13):
        t = t0 + dr * 0.25 * k
        an = ang(bod[a][0], t) * DEG
        rm = np.array([[math.cos(an), math.sin(an)], [-math.sin(an), math.cos(an)]])
        c, nn = (P0 + N0 * 6.0) @ rm, N0 @ rm
        gb = rot(bod[b][1], ang(bod[b][0], t))
        f = shapely.distance(shapely.points(c), gb) - 6.0
        if prev is not None:
            for j in np.where((prev > 0) & (f <= 0))[0]:
                q = np.array(shapely.shortest_line(Point(*c[j]), gb).coords[1])
                u = (q - c[j]) / max(np.linalg.norm(q - c[j]), 1e-9)
                if math.degrees(math.acos(max(-1.0, min(1.0, float(u @ nn[j]))))) > FING_TRAP or any(rot(bod[o][1], ang(bod[o][0], t)).distance(Point(*c[j])) < 5.7 for o in obs):
                    continue
                v = HAND * L * 0.25 * DEG / (prev[j] - f[j])
                if v > best[0]:
                    best = (v, f"핀 {t % 360:.1f}도, 축에서 {math.hypot(*c[j]):.0f} mm")
        prev = f
    return best


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, au, out = statics(), movers(HANG, OPEN, HANG + 180.0), arm_unit(OPEN), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=1.0: max(most(up(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down(st["받침판"], cur, 30.0, 2.0)))
    cur.append(st["받침판"])
    for n_ in PEG_NAMES.values():
        out.append(("받침 꼬치", down(st[n_], cur, 40.0, 4.0)))
        cur.append(st[n_])
    out.append(("고리를 귀에 맞춰(책상)", down(_place(ring_local(), KEY, L, 0.0), [au["크랭크"]], 12.0, 0.25)))
    out.append(("고리 돌리기(책상)", max(hit(_place(ring_local(), float(r), L, 0.0), au["크랭크"]) for r in range(-45, 91, 3))))
    out.append(("잠금 꼬치(책상)", down(au["잠금 꼬치"], [au["크랭크"], au["고리"]], 30.0)))
    unit = [mv["크랭크"], mv["고리"], mv["잠금 꼬치"]]
    out.append(("크랭크와 고리를 붙박이 통에", max(down(m, cur, 40.0) for m in unit)))
    cur += unit
    out.append(("손잡이 크랭크", down(mv["손잡이 크랭크"], cur, 40.0)))
    cur.append(mv["손잡이 크랭크"])
    out.append(("빗장을 왼쪽에서", max(most(st["빗장"].translate((-x, 0.0, 0.0)), cur) for x in np.arange(0.0, 32.1, 0.5))))
    cur.append(st["빗장"])
    out.append(("빗장 꼬치", down(st["빗장 꼬치"], cur, 40.0, 2.0)))
    cur.append(st["빗장 꼬치"])
    out.append(("손잡이 꼬치", down(mv["손잡이 꼬치"], cur, 45.0, 2.0)))
    for nm, rr in (("핀이 홈 안일 때 잠금 꼬치 빼기", OPEN), ("고리를 돌린 뒤 다시 꽂기", CLOSED)):
        d = all_solids(HANG, rr, HANG)
        out.append((nm, down(d.pop("잠금 꼬치"), list(d.values()), 40.0)))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))
ring_make = lru_cache(None)(lambda: _flat(ring_local()))
drv_make = lru_cache(None)(lambda: _flat(drv_local().rotate((180.0, 0.0, 0.0))))
bar_make = lru_cache(None)(lambda: _flat(bar_local()))

PARTS = [
    dict(file="177-base.stl", label="받침판(굴대와 붙박이 통이 선 둥근 판)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게 뽑아요"),
    dict(file="177-crank.stl", label="크랭크(무게추와 눈 돌기가 달린 팔)", count=1, make=arm_make, pose="납작한 뒷면을 바닥에 놓고 뽑아요. 귀 밑이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="177-ring.stl", label="홈 난 고리", count=1, make=ring_make, pose="납작한 면을 바닥에 놓고 넓은 홈이 위를 보게 뽑아요"),
    dict(file="177-drive.stl", label="손잡이 크랭크(통과 핀이 한 몸인 팔)", count=1, make=drv_make, pose="막대의 앞면을 바닥에 놓고 통과 핀이 위로 서게 뽑아요"),
    dict(file="177-bar.stl", label="빗장(문빗장처럼 가로질러 막는 작은 막대)", count=1, make=bar_make, pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(손잡이 크랭크의 핀 속 끝까지)", at=[]),
    dict(len=SK_LOCK, count=1, use="잠금 꼬치(고리를 두 자리에 붙잡음)", at=[]),
    dict(len=SK_BAR, count=1, use="빗장 꼬치(빗장을 지나 굴대 속으로)", at=[]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()

GUIDE = dict(
    principle="크랭크는 축에서 비껴난 곳을 돌리는 팔이에요. 책의 기계에는 크랭크가 둘 있어요. 한 크랭크의 손목(팔 끝에 박힌 핀)이 다른 크랭크 끝의 고리를 밀어 함께 돌려요. "
              "고리에는 핀이 지나갈 수 있는 홈이 하나 나 있어요. 고리를 돌려 홈을 핀이 가는 길과 나란하게 두면 핀은 홈을 그냥 지나가요. 그러면 한쪽 크랭크만 돌고 고리가 달린 크랭크는 가만히 있어요. 이것이 풀림이고 177번 그림이에요. 기관(증기 기관 같은 큰 엔진)을 떼어 놓은 거예요. "
              "고리를 90도 돌려 홈이 길을 가로막으면 핀이 고리에 걸려 두 크랭크가 함께 돌아요. 이것이 맞물림이고 176번 그림이에요. 176번과 177번은 같은 기계의 두 모습이에요. 그래서 하나만 만들어도 두 모습을 다 볼 수 있어요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 멈춤 고리는 쓰지 않아요.",
        f"받침판을 뒤판 앞에 대요. 굴대(부품이 끼워져 도는 기둥)가 앞을 보게 하고, 굴대 끝의 홈이 가로로 눕게 해요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. "
        "꼬치 앞 끝이 받침판 면보다 튀어나오지 않게 밀어요. 튀어나오면 크랭크가 걸려요. 뒤판 뒤로는 5 mm쯤 나와요.",
        "책상에서 해요. 크랭크 끝의 돌기에는 귀(옆으로 나온 작은 혀)가 둘 있어요. 하나는 넓고 하나는 좁아요. 고리 구멍에도 넓은 틈과 좁은 틈이 있어요. 짝을 맞춰 고리를 끼워요. 고리의 큰 홈이 팔과 직각이 될 때까지 시계 반대 방향으로 돌려요. "
        f"고리의 구멍이 팔 맨 끝에 오면 {SK_LOCK} mm 꼬치를 바닥까지 꽂아요. 이 꼬치가 고리를 붙잡는 잠금 꼬치예요.",
        "크랭크를 받침판의 굵은 통에 끝까지 끼워요. 고리가 앞을 보게 해요. 고리를 위로 세워 둬요. 아래쪽의 넓은 무게추가 고리와 무게를 맞춰 줘요.",
        "손잡이 크랭크의 긴 통을 굴대와 굵은 통 사이의 틈에 끼워요. 핀이 뒤를 보고 팔이 아래를 보게 해요. "
        f"빗장(문빗장처럼 가로질러 막는 막대)을 굴대 끝의 홈에 왼쪽에서 밀어 넣어요. {SK_BAR} mm 꼬치를 빗장 구멍에 넣고 굴대 끝과 나란해질 때까지 밀어요. 이제 두 크랭크 모두 앞으로 안 빠져요.",
        f"{SK_HAN} mm 꼬치를 손잡이 크랭크 끝의 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "떼어 놓은 기관이에요. 손잡이를 쥐고 돌려 봐요. 어느 쪽으로 돌려도 돼요. 핀이 고리의 홈을 지나가는데 크랭크는 가만히 있어요. 크랭크가 무게 때문에 천천히 돌아 내려올 수도 있어요. 그래도 핀은 홈을 똑같이 지나가요. "
        f"손잡이를 좌우로 {SWING:.0f}도씩만 흔들면 핀이 3D 설계처럼 왔다 갔다 해요. 도는 동안 두 크랭크 사이에는 손가락을 넣지 않아요.",
        "이제 이어 봐요. 핀을 고리의 홈 한가운데에 멈춰요. 잠금 꼬치를 뽑고 고리를 시계 방향으로 90도 돌려요. 홈이 팔과 나란해지면 잠금 꼬치를 다시 바닥까지 꽂아요. 꽂기 전에는 손잡이를 돌리지 않아요. 핀이 고리를 멋대로 돌려요. "
        f"손잡이를 돌리면 핀이 홈의 벽을 밀어 두 크랭크가 함께 돌아요. 도는 쪽을 바꾸면 {LASH:.0f}도쯤 헛돌아요. 다시 뗄 때는 잠금 꼬치를 뽑고 고리를 시계 반대 방향으로 90도 돌려 잠가요. 입체 그림은 풀림 모습이니, 맞물림은 앞에서 본 조립 그림에서 봐요.",
    ],
    ask=["떼어 놓았을 때 크랭크를 손으로 옆으로 눕혀 붙잡아도 핀이 홈을 지나가나요? 왜 그럴까요? 핀과 고리가 축에서 얼마나 떨어져 있는지 견주어 보세요.",
         f"핀을 고리 밖에 두고 이으면 핀은 고리의 어느 곳을 미나요? 도는 쪽을 바꾸면 얼마나 헛도나요? 핀이 홈 속에 있을 때의 {LASH:.0f}도와 견주어 보세요. 천천히 돌려요."],
    simplify=[
        f"3D 설계(책의 기계를 본뜬 모델)는 팔 길이가 {M_ARM * K.UNIT:.0f} mm예요. 여기서는 {L:.0f} mm로 줄였어요. 그래야 손잡이가 바닥판에 안 닿고 한 바퀴를 다 돌아요. 고리 지름은 {2 * R:.0f} mm로 똑같아요.",
        f"책의 그림에는 미는 쪽 크랭크가 없어요. 3D 설계는 핀만 좌우로 {M_STROKE * K.UNIT:.0f} mm씩 곧게 움직여요. 여기서는 같은 축에 손잡이 크랭크를 더해서 핀이 동그라미를 그려요. 그래야 이었을 때 두 크랭크가 함께 온 바퀴를 돌아요. 좌우로 흔들면 3D 설계의 움직임도 볼 수 있어요.",
        f"핀 지름은 {2 * PIN_R:.0f} mm예요. 3D 설계는 {2 * 0.03 * K.UNIT:.0f} mm인데 그러면 부러지기 쉬워요. 그래서 홈도 {2 * M_SLOT * K.UNIT:.0f} mm에서 {2 * H_CH:.0f} mm로 넓혔고, 핀이 가는 길을 따라 살짝 굽혔어요.",
        "3D 설계의 크랭크는 멈춰 있어요. 여기서는 정말로 돌 수 있어요. 그래서 고리 반대쪽에 무게추를 달았어요. 책의 그림에는 없어요. 무게가 딱 맞지는 않아서 크랭크를 꼭 세워 주지는 못해요. 손에서 놓쳤을 때 세게 떨어지지 않게 해 줘요.",
        "크랭크가 앞서 떨어지지 않게 하는 것은 무게추가 아니라 홈이에요. 핀을 홈 속에 넣고 이으면 핀이 두 벽 사이에 갇혀요. 176번도 이렇게 이어요.",
        "고리가 저절로 돌아가지 않게 잠금 꼬치를 더했어요. 책에는 고리를 무엇으로 붙잡는지 나오지 않아요.",
    ],
    note="다섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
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


@lru_cache(None)
def solid_dims():
    """실제 입체를 잘라 잰 값: 고리 바깥 반지름, 고리 가운데의 홈 폭, 크랭크 팔 길이(축 ~ 돌기 가운데), 핀까지"""
    r = K.D.man_slice(ring_local(), Z_PIN)
    b = r.bounds
    boss = max((g for g in K.D.polys(K.D.man_slice(arm_local(), EAR_Z - 0.6)) if g.centroid.x > 25), key=lambda g: g.area)
    ys = sorted((q.bounds[1], q.bounds[3]) for q in LineString([(9.0, -30.0), (9.0, 30.0)]).intersection(r).geoms)
    pin = min(K.D.polys(K.D.man_slice(drv_local(), P0 + 0.2)), key=lambda g: g.area)
    return (b[3] - b[1]) / 2, max(b_[0] - a_[1] for a_, b_ in zip(ys, ys[1:])), boss.centroid.x, pin.centroid.x


def check():
    rows = []
    bs = [m.bounding_box() for _, *p in poses(10) for m in movers(*p).values()] + [base_asm().bounding_box()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    ok = all(K.name_of(*K.hole(n)) == n for n in H_ANCH + (H_O,)) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP + FING_D * 1.1
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품이 온 바퀴 동안 뒤판 안, 바닥판과는 손가락보다 넓게", ok,
                      f"받침판 꼬치 {'·'.join(H_ANCH)}, 굴대는 {H_O} 자리(받침판 한 몸). 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    rr, sw, la, lp = solid_dims()
    ok = abs(rr - M_RING * K.UNIT) < 0.05 and abs(la - L) < 0.05 and abs(lp - L) < 0.05 and sw > 2 * PIN_R and abs(L * math.sin(SWING * DEG) - M_STROKE * K.UNIT) < 1e-6 and L * (1 - math.cos(SWING * DEG)) < 2 * L
    rows.append(K.row("원본과 같은 짜임(실제 입체를 잘라 잼): 고리 크기, 홈, 90도 돌리기, 두 팔 길이가 같음", ok,
                      f"고리 반지름 {rr:.2f}(설계표 0.40 곱하기 50 = 20), 홈 폭 {sw:.2f}(설계표 9.0, 핀이 굵어 넓힘), 크랭크 팔 {la:.2f}·핀 자리 {lp:.2f}(설계표 86 을 50 으로 줄임). 핀을 좌우 36 씩(설계표) 보내려면 손잡이를 {SWING:.1f}도씩 흔듦. "
                      f"핀이 설계표처럼 곧게만 움직이는 미끄럼 막대라면 맞물렸을 때 크랭크가 {math.acos(L / (L + R)) / DEG:.0f}도 기울면 핀이 고리를 벗어나 온 바퀴를 못 돌림"))
    g0, g1, gz, gv, gv2 = pass_through()
    mo = motion()
    rows.append(K.row("풀림: 핀이 온 바퀴 돌아도 크랭크·고리·잠금 꼬치에 한 번도 안 닿아 크랭크를 돌리지 않음(놀음을 다 써도)", g1 > 0.1 and gz > 0.1 and gv <= TOL_V and gv2 > TOL_V and all(mo["풀림", s] == (720.0, 0.0) for s in (1, -1)),
                      f"단면을 1도씩 굴려 손잡이 720도에 크랭크 {mo['풀림', 1][1]:.4f}·{mo['풀림', -1][1]:.4f}도(두 방향). 0.25도마다 잰 옆 틈: 제자리 {g0:.2f} mm, 핀이 옆으로 {SIDE:.2f} mm(열여섯 방향) 밀리고 고리가 잠금 꼬치 틈만큼 {SLOP / DEG:.1f}도 돌아도 {g1:.2f} mm. "
                      f"핀 끝과 홈 바닥 사이는 앞뒤 놀음과 기욺을 다 써도 {gz:.2f} mm. 그 자세의 실제 입체 겹침 {gv:.4f} 세제곱 mm, 놀음을 2.5배로 하면 {gv2:.1f} 겹침(검사가 살아 있음). 핀 길과 고리가 같은 축에서 같은 거리라 크랭크가 어느 각에 있어도 똑같음"))
    fr, ratio, gap = balance()
    (pa, wa, ca, _), (pb, wb, cb, _) = worst_fill()
    rows.append(K.row("풀림: 손잡이 크랭크가 크랭크를 끌고 가지 않음(붙박이 통 마찰이 끄는 힘의 5배 이상)", ratio >= 5.0 and gap > 0.1,
                      f"크랭크는 붙박이 통 위에 앉아 도는 통과 안 닿고, 손잡이 크랭크가 가장 젖혀져도 {gap:.2f} mm 떨어질 수 있음. 놀음으로 앞면이 닿아도 붙잡는 마찰이 끄는 마찰의 {ratio:.1f}배(마찰이 얼마든, 1초 두 바퀴라도 같은 비). 무게중심은 채움 15~100퍼센트(크랭크·고리 따로 열여섯 가지)에서 고리 쪽 {ca:.1f} mm(채움 {pa[0]:g}·{pa[1]:g})부터 "
                      f"무게추 쪽 {-cb:.1f} mm(채움 {pb[0]:g}·{pb[1]:g})까지. 통 마찰이 버티는 비낌은 " + ", ".join(f"마찰 {mu:g} 에서 {v:.1f}" for mu, v in fr.items()) + " mm 라 마찰이 작으면 천천히 내려올 수 있음(글에 적음). 핀이 지나가는 일은 무게에 맡기지 않음"))
    v1, w1, n1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(풀림, 맞물림, 고리 바깥을 밀 때 두 쪽, 온 바퀴)", v1 <= TOL_V, f"{n1}자세(10도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    ok = all(mo["맞물림", s][0] == 720.0 and 0 < LAG[s] < 4.0 for s in (1, -1)) and f"{LASH:.0f}도쯤 헛돌" in GUIDE["steps"][7]
    rows.append(K.row("맞물림: 핀이 홈 벽을 밀어 크랭크가 함께 돎, 헛도는 각을 글에 적음(입체에서 자른 핀과 고리를 1도씩 굴려 봄)", ok,
                      f"손잡이 720도에 크랭크 {mo['맞물림', 1][1]:.1f}·{mo['맞물림', -1][1]:.1f}도. 처음 틈 {LAG[1]:.2f}·{LAG[-1]:.2f}도를 채운 뒤로는 뒤처지지 않음. 도는 쪽을 바꿀 때 헛도는 각 {LASH:.1f}도"))
    e_ = max(abs(a - SWEEP) for a, _ in SWEEPS)
    rows.append(K.row("고리 바깥: 핀을 고리 밖에 두고 이어도(3D 설계의 176 방식) 둥근 테를 밀어 함께 돎", e_ < 0.2 and all(abs(r - R) < 0.3 for _, r in SWEEPS) and all(abs(mo["바깥", s][1] - (180 + SWEEPS[0][0])) < 0.3 for s in (1, -1)),
                      f"입체가 처음 닿는 각 {SWEEPS[0][0]:.2f}·{SWEEPS[1][0]:.2f}도(셈 {SWEEP:.2f}), 닿는 곳은 고리 가운데에서 {SWEEPS[0][1]:.2f} mm. 반대쪽에서 떠나 한 바퀴에 크랭크 {mo['바깥', 1][1]:.1f}도. 이때 도는 쪽을 바꾸면 {360 - SWEEPS[0][0] - SWEEPS[1][0]:.0f}도 헛돎(그래서 글에서는 핀을 홈 안에 두고 이음)"))
    pv, pw, dep = play_hits()
    rows.append(K.row("놀음: 두 크랭크가 저마다 가장 나쁜 쪽으로 밀리고 기울어도 이웃에 안 닿고, 핀은 고리에 물려 있음", pv <= TOL_V and dep >= 2.0,
                      f"크랭크 기욺 {T_ARM / DEG:.2f}도, 손잡이 크랭크 {T_DRV / DEG:.2f}도(여덟 방향), 고리 {T_RING / DEG:.2f}도·앞으로 {RING_UP:.2f}·옆으로 {RING_MV:.2f} mm(입체로 잼). 고리는 앞으로 {FL_UP:.2f}, 막대는 뒤로 {PIN_DN:.2f} mm 까지. 실제 입체를 옮기고 기울인 겹침 최대 {pv:.4f} {pw}. "
                      f"거꾸로 가장 멀어져도 핀과 고리 호가 {dep:.1f} mm 물림"))
    rw, rh = ring_turn()
    c0, c1, c2 = ear_cover()
    rows.append(K.row("고리: 끼우는 각에서만 귀가 지나고, 핀을 품은 채 풀림과 맞물림 사이로 걸림 없이 돌며, 두 자리 모두 잠금 구멍이 맞음", c0 < 0.01 and c1 >= 5.0 and c2 > 0.5 and rw <= TOL_V and rh < 0.01,
                      f"끼우는 각에서 귀에 걸리는 넓이 {c0:.2f}, 맞물림에서 풀림까지 {c1:.1f}, 거꾸로 끼우려 하면 {c2:.1f} 제곱 mm(안 들어감). 핀이 홈 가운데에서 0.7 mm 비켜나도 겹침 {rw:.4f}. 90도 돌린 뒤 구멍 어긋남 {rh:.3f} mm"))
    hr = half_ring()
    rows.append(K.row("고리를 어중간한 각에 두고 돌려도(잠금 꼬치 없이) 꼼짝 못 하게 물리는 자리 없음", all(v[0] <= HOLD for v in hr.values()) and "꽂기 전에는" in GUIDE["steps"][7],
                      "고리 각 3도마다, 핀이 홈 안과 밖에서 떠나 두 방향: " + "; ".join(f"마찰 {mu:g} 에서 {n}가지 가운데 {f_}가지는 고리가 스스로 돌아 비키고, 나머지는 크랭크를 밂(크랭크를 붙잡으면 핀 힘 최대 {v:.1f} 뉴턴, 고리 {g}도)" for mu, (v, g, f_, n) in hr.items()) + ". 이 힘을 아래 응력에 넣음"))
    ho = holds()
    rows.append(K.row("손으로 당겨도 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 0.05씩 옮겨 봄)", all(x < 1.0 and v > 0.3 for x, v in ho.values()),
                      "; ".join(f"{k} {x * (5 if '돌림' in k else 1):.2f}{'도' if '돌림' in k else ' mm'} 가서 닿고 {v:.2f} 세제곱 mm 넘게 걸림" for k, (x, v) in ho.items()) + ". 잠금 꼬치와 손잡이 꼬치는 손으로 뽑는 부품"))
    lk = locks()
    rows.append(K.row(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(lk.values()) >= LOCK_NEED,
                      "모든 접촉에 같은 마찰, 홈 안과 고리 바깥, 닿는 곳 마찰은 두 쪽 모두, 크랭크를 막는 짐은 고리 끝·고리 가운데 앞뒤·팔 가운데: " + ", ".join(f"{k} {v:.2f}{' 넘음' if v > 2.9 else ''}" for k, v in lk.items())))
    N0 = push(0.0, 0, [((L, 0.0), (0.0, -1.0), 8.0)])
    dv = {q: hand_force(*q) for q in ((0.2, 0.3), (2.0, 0.5), (2.0, 0.77))}
    rows.append(K.row("손 힘: 천천히도, 1초에 두 바퀴로도 넉넉히 돌아감(마찰 0.5 에서 5배, 0.77 에서 1.1배 이상)", abs(N0[1] - 1.0) < 1e-6 and HAND / dv[(2.0, 0.5)] >= 5.0 and HAND / dv[(2.0, 0.77)] >= 1.1,
                      "부품 무게(채움이 가장 나쁠 때)와 바깥으로 당기는 몫을 걸고 온 바퀴 드는 손 힘 최대: " + ", ".join(f"1초 {r:g}바퀴·마찰 {m:g} 에서 {v:.2f}" for (r, m), v in dv.items()) + f" 뉴턴. 마찰 0 에서 크랭크 짐 1 뉴턴에 손 {N0[1]:.6f} 뉴턴(두 팔이 같아 1 이어야 함)"))
    st, (F, hold), (im, ik) = stress_rows(), pin_force(), impact()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(a <= b for _, a, b in st) and hold <= HOLD,
                      "핀이 고리를 미는 힘: " + ", ".join(f"{k} {v:.1f}" for k, v in F.items()) + f" 뉴턴(부딪침은 1초 두 바퀴로 갑자기 돌리기 시작하거나 크랭크가 앞서 떨어질 때, 손이 전혀 안 물러난다고 보고 채움 15~100퍼센트에서 가장 나쁜 값, 빠르기 {im['홈 안'][0]:.2f}·{im['고리 밖'][0]:.2f} 미터 매 초, 굳기 1 mm 에 {ik:.0f} 뉴턴, 손 10 뉴턴의 두 배를 더함). "
                      "손잡이를 앞으로·옆으로 10 뉴턴 당기는 몫도 함께. " + "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in st)))
    ap_ = anchor_pull()
    rows.append(K.row(f"받침판 꼬치({'·'.join(H_ANCH)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + ". 손 10 뉴턴은 비스듬한 쪽까지 26방향·24자세"))
    fd, fw = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝은 당겨지고 기울어도 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", L >= 18 and B1 - HB0 >= 8 and tip_worst() <= TIP and fd >= FING_NEED,
                      f"축에서 {L:g}, 물림 {B1 - HB0:.1f}, 꼬치 끝 {HB0 + SK_HAN:.1f}(앞으로 당기고 기울면 {tip_worst():.1f}), 온 바퀴(15도마다, 네 상태) 가장 가까운 것 {fw} {fd:.1f} mm(손잡이 크랭크 자신도 넣음)"))
    pn = pinch()
    rows.append(K.row(f"손가락 끼임(n130 기준, 점마다): 손가락(지름 16)이 들어갔다가 틈이 12 mm 로 닫힐 때 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래", bool(pn) and all(v[1] <= PINCH_LIM for v in pn.values()),
                      "크랭크를 붙박이로 붙잡았다고 본 센 쪽 셈. 윤곽의 1.5 mm 마다, 2도마다(센 자리 둘레는 0.5 mm·0.25도), 두 방향, 풀림·맞물림·고리 바깥. 닫히는 쌍: " + "; ".join(f"{a}~{b} {n}자리 가장 센 힘 {v:.1f}({at})" for (a, b), (n, v, at) in sorted(pn.items(), key=lambda q: -q[1][1]))))
    e1, f1, e0, f0 = drop_hit()
    rows.append(K.row(f"크랭크를 놓쳐 떨어질 때 손가락을 치는 힘 {PINCH_LIM:.1f} 뉴턴 아래(n161 과 같은 셈)", f1 <= PINCH_LIM, f"채움 15~100퍼센트에서 가장 나쁠 때, 마찰 없이 맨 위에서 맨 아래까지: {e1:.1f} 밀리줄, {f1:.1f} 뉴턴. 무게추가 없으면 {e0:.1f} 밀리줄, {f0:.1f} 뉴턴이라 무게추를 둠. 글대로 핀을 홈 안에 두고 이으면 크랭크는 떨어지지 않음"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼울 때, 고리 자리를 바꿀 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면, 막힌 구멍 바닥)", min(wl.values()) >= K.MIN_WALL and min(LB0 - A0, HB0 - P0, GB - G0, SLV_R - SLV_IN) >= 2.0 - 1e-9,
                      ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90) + f". 바닥 두께: 잠금 구멍 {LB0 - A0:.1f}, 핀 끝 비탈 {HB0 - P0:.1f}, 고리 가운데 {GB - G0:.1f}"))
    ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and AN_TOP < Z_BASE and LB0 + SK_LOCK - G1 >= 5 and len([k for k in all_solids(HANG, OPEN, 0.0) if "꼬치" in k]) == sum(q["count"] for q in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치가 크랭크 길로 안 나옴, 수가 표와 같음", ok,
                      f"{CUT_TXT}; 받침 꼬치 앞 끝 {AN_TOP:g}(받침판 앞면 {Z_BASE:g}, 크랭크 뒷면 {A0:g}), 뒤판 뒤로 {-SK_BACK - K.BOARD_T:.1f} mm. 잠금 꼬치 앞 끝은 고리 앞으로 {LB0 + SK_LOCK - G1:.1f} mm 나와 손으로 잡음. 멈춤 고리 없음"))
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
    cut_ = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    want = {n: sum(q["count"] for q in SKEWERS if q["len"] == n) for n in {q["len"] for q in SKEWERS}}
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in GUIDE["steps"][1] and cut_ == sorted(want.items()) \
        and sorted(used) == sorted([SK_AN, SK_BAR, SK_HAN, SK_LOCK]) and 5 <= len(GUIDE["steps"]) <= 9 and all(q in GUIDE["steps"][1] for q in H_ANCH)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut_} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양"""
    return K.D.man_plan(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC, BARC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"받침판": ("#fde3c4", "#b45309"), "크랭크": ("#93c5fd", "#1e40af"), "고리": ("#fbbf24", "#92400e"), "손잡이 크랭크": ("#86efac", "#166534"), "빗장": BARC}
ORDER = ("받침판", *PEG_NAMES.values(), "크랭크", "고리", "잠금 꼬치", "손잡이 크랭크", "빗장", "빗장 꼬치", "손잡이 꼬치")


def lobes_front(arm, rho):
    """앞에서 본 고리의 두 호(홈 바닥보다 앞으로 솟은 곳)"""
    return affinity.translate(rot(affinity.translate(rot(ring_plans()[2], rho), L, 0.0), arm), *S)


def cw_front(arm):
    return affinity.translate(rot(cw_plan(CW_HALF).difference(cw_slits(CW_HALF)), arm), *S)


def horn_fronts():
    """앞에서 본 굴대 끝의 두 뿔(빗장 옆을 앞에서 덮음)"""
    y = SLOT_HW - (HEAD_UP - SLOT1) / TC
    return [circ(TUBE_R, S).intersection(box(S[0] - 20, S[1] + a, S[0] + 20, S[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


def pin_front(pin):
    return circ(PIN_R, polar(L, pin, S), 24)


def _paint(f, pose, proj, op=0.95):
    d = all_solids(*pose)
    for k in ORDER:
        front = proj is front_proj
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, 0.6 if front and k == "손잡이 크랭크" else op)
        if front:
            if k == "받침 꼬치 4":
                for h in H_ANCH:
                    f.skewer_end(*K.hole(h), "")
            if k == "크랭크":
                f.path(cw_front(pose[0]), "#60a5fa", "#1e40af", 0.9, op)
            if k == "고리":
                f.path(lobes_front(*pose[:2]), "#f59e0b", "#92400e", 0.9, op)
            if k == "손잡이 크랭크":
                f.path(pin_front(pose[2]), "none", "#166534", 1.0, 1.0, dash="3 2")
            if k == "빗장":
                for g in horn_fronts():
                    f.path(g, "#fdba74", "#b45309", 0.9, op)


def draw_switch(f, x0, y0, s):
    """핀을 홈 속에 둔 채 고리를 90도 돌려 잇는 모습 셋(GLM 이 짠 것을 고쳐 씀). 팔은 위로 뻗음"""
    for i, (rr, ttl) in enumerate(((OPEN, "핀을 홈 속에"), (45.0, "꼬치를 빼고 고리를 돌림"), (CLOSED, "다시 잠그면 함께 돎"))):
        px = x0 + i * 62 * s
        f.at(px, y0, s)
        f.path(circ(R), "#fbbf24", "#92400e", 1.2, 1.0)
        f.path(rot(ring_plans()[2], rr + 90.0), "#f59e0b", "#92400e", 1.0, 1.0)
        f.path(circ(PIN_R), "#86efac", "#166534", 1.2, 1.0)
        if i == 1:
            f.arc_arrow(0, 0, R + 5, 130, 50)
        else:
            f.path(circ(K.SKEWER_D / 2, (0.0, LK)), *SKC, 1.0, 1.0)
        f.text(px, y0 + R * s + 20, ttl, "s", "middle", px=True)


def draw_assembly():
    f = K.Fig(1240, 940)
    f.text(20, 28, f"{NO:03d} {NAME} — 떼어 놓은 모습(왼쪽)과 이어 놓은 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 초록 손잡이 크랭크는 뒤가 비치게 그렸어요. 초록 점선 = 핀, 빨간 점선 = 핀이 지나가는 길, 파란 이름 = 꼬치 구멍", "s", "start", px=True)
    for cx, pose, ttl in ((300, (HANG, OPEN, 128.0), "풀림(177): 홈이 핀 길과 나란"), (900, (HANG - 40.0, CLOSED, HANG - 40.0), "맞물림(176): 홈이 길을 막음")):
        f.at(cx, 592, 2.9)
        f.text(cx, 74, ttl, "t", "middle", px=True)
        f.board(cols=("C", "S"), rows=(3, 15))
        _paint(f, pose, front_proj)
        f.path(circ(L, S), "none", "#dc2626", 1.3, 1.0, dash="4 3")
        for h in H_ANCH:
            f.text(K.hole(h)[0], K.hole(h)[1] - 6.5, h, "hn")
        e, p, q = polar(L, pose[0], S), polar(L, pose[2], S), polar(L + LK, pose[0], S)
        if pose[1] == OPEN:
            labs = (((e[0] + 14, e[1] - 6), 46, 146, "홈 난 고리"), (q, 46, 164, "잠금 꼬치"), (p, -50, 158, "손잡이와 핀"), (polar(28, 128, S), -52, 128, "손잡이 크랭크"), ((12, 124), 50, 122, "크랭크"), ((S[0] - 8, S[1]), -56, 110, "빗장과 꼬치"), ((20, 57), 56, 52, "무게추"), ((-46, 88), -56, 58, "받침판"))
        else:
            labs = (((e[0] + 14, e[1] + 4), 62, 150, "홈 난 고리"), (p, 4, 163, "손잡이와 핀"), (polar(50, 220, S), -62, 54, "무게추"))
        for (x_, y_), tx, ty, t_ in labs:
            f.label(x_, y_, tx, ty, t_, "end" if tx < 0 else "start")
        f.arc_arrow(S[0], S[1], L + (18 if pose[1] == OPEN else 26), *((203, 183) if pose[1] == OPEN else (12, -14)))
    f.text(40, 556, "오른쪽에서 본 모습(왼쪽이 뒤판, 오른쪽이 앞). 풀림이고 핀이 홈 속에 있을 때", "t", "start", px=True)
    f.at(300, 915, 1.85)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, (HANG, OPEN, HANG), side_proj, 0.85)
    for px_, py_, tx, ty, s_ in ((52, 150, 76, 154, "손잡이 꼬치"), (18, 167, 76, 172, "고리와 잠금 꼬치"), (27, 128, 76, 136, "손잡이 크랭크"), (32, 100, 76, 104, "빗장"), (10, 45, 76, 52, "무게추"), (2, 60, -14, 40, "받침판"), (AN_TOP - 12, 70, -26, 84, "받침 꼬치")):
        f.label(px_, py_, tx, ty, s_, "end" if tx < 0 else "start")
    f.text(700, 600, "맞물림으로 바꾸는 법(크랭크 끝만 크게 그렸어요. 팔은 아래에 있어요)", "t", "start", px=True)
    draw_switch(f, 770, 690, 2.9)
    K.notes(f, 800, ["● 풀림이면 핀이 고리의 홈을 그냥 지나가고 크랭크는 가만히 있어요.", "● 맞물림이면 핀이 홈의 벽을 밀어 두 크랭크가 함께 돌아요.",
                     "● 핀을 홈 속에 둔 채 잠금 꼬치를 뽑고 고리를 90도 돌려 바꿔요.", "● 뒤에서 앞으로: 받침판, 크랭크, 고리, 손잡이 크랭크, 빗장, 손잡이."], x=700)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1140, 730)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 2.2

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 1.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 190, 190, "받침판", (f"굴대 지름 {2 * TUBE_R:.1f}, 붙박이 통 바깥 {2 * SLV_R:.0f}·안 {2 * SLV_IN:.1f}", "꼬치 구멍 넷"))
    put(arm_make(), 560, 190, "크랭크", (f"축에서 돌기까지 {L:.0f}, 큰 구멍 지름 {2 * (SLV_R + CLR):.1f}", "왼쪽 부채꼴은 무게추(좁은 틈이 나 있음)"))
    put(ring_make(), 930, 190, "홈 난 고리", (f"지름 {2 * R:.0f}, 홈 폭 {2 * H_CH:.0f}, 높이 {G1 - G0:.1f}", "잠금 구멍 둘, 가운데에 넓은 틈과 좁은 틈"))
    put(drv_make(), 330, 530, "손잡이 크랭크", (f"축에서 핀까지 {L:.0f}, 핀 지름 {2 * PIN_R:.0f}", f"통 바깥 {2 * DT:.1f}, 안 {2 * (TUBE_R + CLR):.1f}, 높이 {B1 - D0:.1f}"))
    put(bar_make(), 760, 530, "빗장", (f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}",))
    K.notes(g, 690, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, pegs = GUIDE["steps"], list(H_ANCH)
    dn = HANG + 180.0
    d = {k: front_proj(m) for k, m in all_solids(HANG, OPEN, dn).items()}
    o2 = [d["받침판"], circ(SLV_R, S).difference(circ(SLV_IN, S)), circ(TUBE_R, S)]
    crank = [d["크랭크"], cw_front(HANG), circ(HUB_F, S).difference(circ(SLV_R, S))]
    ring = [d["고리"], lobes_front(HANG, OPEN), d["잠금 꼬치"]]
    top = [d["손잡이 크랭크"], d["빗장"]] + horn_fronts()
    eng = {k: front_proj(m) for k, m in movers(HANG, CLOSED, HANG).items()}
    pas = {k: front_proj(m) for k, m in movers(HANG, OPEN, 128.0).items()}
    e = polar(L, HANG, S)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o2, sk=pegs),
        dict(cap=T[2], new=crank + ring, text=[(-56, 150, "책상에서")], spin=[(*e, R + 5, 50, 130)]),
        dict(cap=T[3], new=crank + ring, old=o2, sk_old=pegs),
        dict(cap=T[4], new=top + [pin_front(dn)], old=o2 + crank + ring, sk_old=pegs, arrows=[(S[0] - 46, S[1], S[0] - 21, S[1])],
             stack=[("받침판", Z_BASE, "old"), ("손잡이 크랭크 통", B1 - D0, "new"), ("빗장", CAP_T, "new"), ("끝", HEAD_UP - CAP_T, "old")], stack_title="굴대 옆모습(왼쪽 뒤, 오른쪽 앞)", rod=False),
        dict(cap=T[5], new=[d["손잡이 꼬치"]], old=o2 + crank + ring + top, sk_old=pegs),
        dict(cap=T[6], old=o2 + crank + ring + [d["빗장"]], new=[pas["손잡이 크랭크"], pin_front(128.0)], sk_old=pegs, spin=[(S[0], S[1], L + 14, 160, 116)]),
        dict(cap=T[7], old=o2 + crank + [eng["손잡이 크랭크"], d["빗장"]], new=[eng["고리"], lobes_front(HANG, CLOSED), pin_front(HANG), eng["잠금 꼬치"]], sk_old=pegs, spin=[(*e, R + 5, 130, 50)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("C", "S"), rows=(3, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "3단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st = GUIDE["steps"], statics()
    mv = movers(HANG, OPEN, HANG + 180.0)
    pr = lambda f_, m: dict(kind="print", file=f"177-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-32, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [dict(kind="skewer", len=SK_AN, at=h, solid=st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2], add=[pr("crank", mv["크랭크"]), pr("ring", mv["고리"]), dict(kind="skewer", len=SK_LOCK, at="고리 테", solid=mv["잠금 꼬치"])]),
        dict(text=T[3], add=[]),
        dict(text=T[4], add=[pr("drive", mv["손잡이 크랭크"]), pr("bar", st["빗장"]), dict(kind="skewer", len=SK_BAR, at="굴대 끝", solid=st["빗장 꼬치"])]),
        dict(text=T[5], add=[dict(kind="skewer", len=SK_HAN, at="손잡이", solid=mv["손잡이 꼬치"])]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[]),
    ])
