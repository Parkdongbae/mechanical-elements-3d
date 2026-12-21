# 150 양정이 다른 캠 묶음(팽창 조절 밸브 장치)(구멍판 방식) — 한 축에 양정(혹 높이)이 다른 캠 셋을 한 몸으로 묶어 축을 따라 앞뒤로 밀어 바꾸면,
# 같은 자리의 지렛대 코가 다른 캠을 타서 밸브 막대가 오가는 거리(행정)가 바뀐다(증기를 얼마나 오래 들여보낼지 = 팽창 조절).
# 3D 모델 src/mm507/models/m150.ts, 키트 src/mm507/kit/k149.ts(K150), 설계표 docs/mm507-sheets/150.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, z = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 z −6~0).
#
# 원본과 같은 것: 캠 셋(바탕원 반지름 22.5 = 0.45, 혹 양정 3.25·8.25·13.25 = 0.065·0.165·0.265, 혹 반폭 60도, 반지름 = 바탕 + 양정 × cos² 모양),
#   작은 캠이 앞·큰 캠이 뒤, 굴른 자리(지렛대 코)는 그대로이고 캠 묶음이 축을 따라 움직임, 지렛대 72.3(1.446), 막대 핀은 축에서 43.3(0.866),
#   굴른 반지름 6(0.12), 막대 길이 50(1.0), 반시계 회전, 바꾸기는 세 혹이 모두 숨은 바탕원 구간에서.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 캠 축 H7(모델 x −27.5 → −30), 지렛대 축 P8((54.7, 88.65) → (50, 90)), 막대 안내 L6(모델 (13, 65) → (10, 70)).
#   · 캠 묶음(셋 한 몸)은 손잡이 팔과 한 몸인 육각 소매 위를 미끄러지고, 소매가 받침 한 몸 굴대 위에서 돈다. 자리마다 딸깍 멈춤(묶음 속 휘는 팔 + 소매 V 홈).
#   · 굴른 대신 지렛대 한 몸 둥근 코(반지름 6 그대로). 지렛대는 모델처럼 제 무게로 캠을 따라감(무대를 세워 돌림).
#     (검토에서 뺀 것: 지렛대 한 몸 용수철 판 + 용수철 꼬치 — 돌기가 꼬치 위를 미끄러지는 마찰의 팔이 미는 팔보다 길어 마찰 0.5 에서 거의 못 밀었음)
#   · 캠 두께 5.5 → 4(손잡이 꼬치 끝을 뒤판에서 60 mm 안에 두려고), 모델의 바꿈 고리 홈 대신 손가락으로 묶음을 직접 밂.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union

import core as K

NO = 150
NAME = "양정이 다른 캠 묶음(팽창 조절 밸브 장치)"
MODEL = "m150"

# ═════════════════ 모델 값 → 치수(모델 × 50) ═════════════════
U = K.UNIT
M_S = (-0.55 * U, 1.6 * U)            # (−27.5, 80) 캠 축
M_Q = (1.094 * U, 1.773 * U)          # (54.7, 88.65) 지렛대 축
M_GD = (0.26 * U, 1.3 * U)            # (13, 65) 막대 안내
L_ARM = 1.446 * U                     # 72.3 지렛대(축에서 굴른 중심까지)
PIN_L = 0.866 * U                     # 43.3 막대 핀 자리
RR = 0.12 * U                         # 6 굴른(코) 반지름
RB = 0.45 * U                         # 22.5 바탕원
LIFTS = (0.065 * U, 0.165 * U, 0.265 * U)   # 3.25·8.25·13.25 (작은·가운데·큰 캠)
HALFW = 60.0                          # 혹 반폭(도)
M_CAMW = 0.11 * U                     # 5.5 모델 캠 두께
M_ROD_L = 1.0 * U                     # 50 모델 막대 길이
M_STROKE = (1.9, 4.75, 7.55)          # 모델 행정(작은·가운데·큰)
M_SWING = (2.61, 6.59, 10.55)         # 모델 지렛대 흔들림(도)
CAM_NAME = ("작은 캠", "가운데 캠", "큰 캠")

S_H, Q_H, GD_H = "H7", "P8", "L6"
S = K.hole(S_H)                       # (−30, 80)
Q = K.hole(Q_H)                       # (50, 90)
GD = K.hole(GD_H)                     # (10, 70)


def _cc(c1, r1, c2, r2):
    """두 원의 교점 가운데 위쪽"""
    d = math.dist(c1, c2)
    a = (r1 * r1 - r2 * r2 + d * d) / (2 * d)
    h = math.sqrt(max(0.0, r1 * r1 - a * a))
    ux, uy = (c2[0] - c1[0]) / d, (c2[1] - c1[1]) / d
    bx, by = c1[0] + a * ux, c1[1] + a * uy
    p1, p2 = (bx - uy * h, by + ux * h), (bx + uy * h, by - ux * h)
    return max(p1, p2, key=lambda p: p[1])


N0 = _cc(S, RB + RR, Q, L_ARM)        # 코 중심(바탕원에 얹힌 쉬는 자세)
UV = ((N0[0] - Q[0]) / L_ARM, (N0[1] - Q[1]) / L_ARM)   # 지렛대 방향(축 → 코)
NV = (UV[1], -UV[0])                  # 지렛대 위쪽 방향
PIN0 = (Q[0] + PIN_L * UV[0], Q[1] + PIN_L * UV[1])
NOSE_DEG = math.degrees(math.atan2(N0[1] - S[1], N0[0] - S[0]))   # 캠 축에서 본 코 방향 70도(모델 65도)


def _lq(s, h):
    """지렛대 좌표(축에서 지렛대를 따라 s, 위로 h) → 조립 좌표(쉬는 자세)"""
    return (Q[0] + s * UV[0] + h * NV[0], Q[1] + s * UV[1] + h * NV[1])


def _rot(p, deg, c):
    t = math.radians(deg)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(t) - y * math.sin(t), c[1] + x * math.sin(t) + y * math.cos(t))


def cam_r(rel_deg, lift, rb=RB):
    """원본 캠 모양(k149 camR150): 혹 가운데에서 rel_deg 떨어진 곳의 반지름"""
    a = (rel_deg + 180.0) % 360.0 - 180.0
    if abs(a) >= HALFW:
        return rb
    return rb + lift * math.cos(math.pi * a / (2 * HALFW)) ** 2


RB_K = (RB - 0.02, RB - 0.01, RB)     # 층마다 바탕원을 0.01 씩 작게(앞뒤 층의 옆면이 한 면에 겹치지 않게 — STL 이 물샐틈없도록)


# ── 앞뒤(z) 쌓기 ──
PT = 3.0                              # 받침 판
W = 4.0                               # 캠 두께(모델 5.5)
ST_LEN = 3 * W                        # 캠 묶음 길이 12
SL0 = PT + 0.4                        # 소매 뒤 끝·묶음 가장 뒤 3.4
Z_N = SL0 + 2.5 * W                   # 코가 타는 캠의 가운데 높이 13.4(고정)


def zs(k):
    """캠 k(0 작은, 1 가운데, 2 큰)를 코에 맞췄을 때 묶음 뒷면 높이: 3.4·7.4·11.4"""
    return Z_N - (2.5 - k) * W


def cam_z(k):
    """묶음 안(뒷면 0)에서 캠 k 가 차지하는 높이: 큰 캠 0~4, 가운데 4~8, 작은 캠 8~12"""
    return (2 - k) * W, (3 - k) * W


GAP_N = 2.2                           # 코 뒷면과 다음(더 큰) 캠 앞면 사이(지렛대·묶음이 기울어도 큰 캠에 안 올라타게)
NCH = 0.3                             # 코 뒤 끝 모따기(경사로) 반지름 쪽 깊이
NCH_Z = NCH / math.tan(math.radians(30.0))   # 모따기 앞뒤 길이 0.52(축에서 30도로 눕힘 — 반쯤 걸쳐 돌릴 때 코를 미는 힘이 축 방향으로 덜 새게)
NZ0 = Z_N - W / 2 + GAP_N             # 코 뒷면 12.9
NZ1 = NZ0 + 3.4                       # 코 앞면 16.3(타는 캠보다 0.9 앞 — 앞쪽 캠은 늘 더 작아 안 닿음)
ZC = (NZ0 + NCH_Z + Z_N + W / 2) / 2    # 코와 캠이 닿는 높이의 가운데 14.4
LV0 = zs(2) + ST_LEN + 0.4            # 지렛대 판 뒤 23.8
LV1 = LV0 + 3.5                       # 지렛대 판 앞 27.3
CK0 = LV0                             # 손잡이 팔 뒤 23.8(지렛대 판과 같은 높이 — 손잡이 팔은 축에서 R_EX 안, 지렛대는 밖)
CK1 = 27.0                            # 손잡이 팔 앞 27(팔 두께 3.2)
H_DEPTH = 8.0                         # 손잡이 꼬치가 박히는 깊이
HF0 = CK1 - H_DEPTH                   # 손잡이 구멍 바닥 19 — 돋을이 팔 뒤로 18.4 까지 내려가 작은 캠 혹 속 구멍(묶음 앞쪽)에 들어감
HB0 = HF0 - 0.6                       # 손잡이 돋을 뒤 끝 18.4
LIP = 2.0
LIP_Z1 = 25.0                         # 손잡이 팔 막음 앞면(그 앞은 고리가 앉는 오목한 곳)
LIP_Z0 = LIP_Z1 - LIP
CB_R = K.RING_OD / 2 + 0.3            # 고리가 앉는 오목한 곳 반지름
CJ_D = 10.0                           # 캠 굴대(받침 한 몸)
BORE_D = CJ_D + 0.4
AXT = LIP_Z0 - 0.3                    # 캠 굴대 끝 22.7
LIP_HOLE = K.SKEWER_D + 1.0
HEX_A = 16.0                          # 소매 육각(마주 보는 변 사이)
HEX_S = HEX_A + 0.3                   # 묶음 육각 구멍
HUB_C = 11.0                          # 손잡이 팔 가운데 둥근 판
CW = 10.0                             # 손잡이 팔 폭
HR = 18.0                             # 손잡이 꼬치가 축에서 떨어진 거리
HB_R = K.FIT_D / 2 + 2.0              # 손잡이 꼬치 둘레 돋을 반지름
CR_DEG = 0.0                          # 손잡이 팔 방향(캠 혹과 같은 쪽 — 돋을이 작은 캠 혹 속 구멍에 들어감)
POCK_R = HB_R + 0.5                   # 묶음 앞쪽 돋을 구멍 반지름
R_EX = 28.5                           # 지렛대가 들어오지 않는 캠 축 둘레 반지름(손잡이 팔이 도는 곳, 손잡이 팔 끝은 22.7)
PJ_D = 10.0                           # 지렛대 굴대
PB_D = PJ_D + 0.4
BOSS_R = 8.0
BOSS0 = PT + 0.2                      # 지렛대 눈 뒤 3.2
PJT = LV1 - LIP - 0.3                 # 지렛대 굴대 끝 25.0
LW = 14.0                             # 지렛대 판 폭
PIN_D = 6.0
ROD0, ROD1 = 19.9, 23.4               # 밸브 막대(지렛대 판 뒤)
PIN_TIP = ROD0 - 0.2
EYE_BORE = PIN_D + 0.4
EYE_PLAY = (EYE_BORE - PIN_D) / 2
EYE_R = EYE_BORE / 2 + 2.5
ROD_W = 6.0
GUIDE_C = 0.6
SLOT_GW = K.SKEWER_D + 2 * GUIDE_C
PAD_W = SLOT_GW + 2 * 2.5
PAD_TOP = -20.0
RIB_D = ROD0 - 0.2                    # 받침 갈비 앞면 19.7
RING_T, RING_GAP = 2.0, 0.2
BASE_DISC = RB + LIFTS[2] + 2.5         # 받침 판이 캠 묶음 밑을 덮는 둥근 판 반지름 38.25
SKID0 = PT + 0.2                      # 지렛대 미끄럼 발 뒤 3.3(눕혔을 때 받침 판이 받침)

# ── 딸깍 멈춤(묶음 속 곧은 휘는 팔 + 소매 여섯 면의 V 홈) — 팔 좌표: o = 면에서 바깥쪽, s = 면을 따라 ──
FL_DEG = 180.0                        # 휘는 팔이 있는 육각 면 방향(묶음 좌표, 혹은 0도)
BM_O0 = HEX_S / 2                     # 팔 안쪽 면 8.15(육각 구멍 면 그대로)
BM_T = 1.2                            # 팔 두께
BM_S0, BM_S1 = -4.5, 15.0             # 팔 끝 ~ 뿌리
CUT_O0, CUT_O1, CUT_S0 = 7.0, BM_O0 + BM_T + 1.0, -5.5
BUMP_TIP = 7.45                       # 돌기 끝(힘 안 받을 때 축에서)
BUMP_S = (-4.2, -1.2)
BUMP_HW = 0.2                         # 돌기 끝 반폭(앞뒤)
ZB = 6.0                              # 돌기 높이(묶음 안)
GR_BOT = 7.4                          # 홈 바닥(축에서)
GR_HW = 0.2                           # 홈 바닥 반폭
BM_L = BM_S1 - (BUMP_S[0] + BUMP_S[1]) / 2   # 돌기에서 뿌리까지 17.7

# ── 지렛대 미끄럼 발(눕혔을 때 받침 판에 얹힘) ──
ROOT_S = (64.0, 68.0)
ROOT_H = (LW / 2 - 0.5, LW / 2 + 6.0)

# ── 꼬치 ──
SK_BACK = K.BOARD_T + 2.0
S_SK, Q_SK, GD_SK, H_SK = 40, 45, 40, 40
S_RING = LIP_Z1 + RING_GAP
Q_RING = LV1 + RING_GAP
GD_RING = ROD1 + RING_GAP
HANDLE_TIP = HF0 + H_SK               # 59
FINGER_D, FINGER_LEN = 16.0, 15.0
FINGER_GAP = 12.0 * 1.1               # 손가락 자리 12 mm 의 1.1배
HAND_N = 10.0
PEG_PULL = 15.0                       # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(뉴턴, n134 와 같음)

SKEWERS = [
    dict(len=S_SK, count=1, use="캠 축(받침의 큰 굴대 속을 지나 뒤판에 꽂히고, 손잡이 팔 앞 고리를 받쳐요)", at=[S_H]),
    dict(len=Q_SK, count=1, use="지렛대 축(받침의 작은 굴대 속을 지나 뒤판에 꽂히고, 지렛대 앞 고리를 받쳐요)", at=[Q_H]),
    dict(len=GD_SK, count=1, use="밸브 막대 안내(받침 갈비를 지나 뒤판에 꽂히고, 막대의 세로 홈이 이 꼬치를 따라 오르내려요)", at=[GD_H]),
    dict(len=H_SK, count=1, use="손잡이(손잡이 팔 끝 돋을 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
E_PLA, E_BAMBOO = 3500.0, 15000.0
SAFE = 1.1
REST_MAX, FLEX_MAX = 10.0 / SAFE, 15.0 / SAFE
LAYER_MAX, PLATE_MAX, BAMBOO_MAX = 10.0 / SAFE, 15.0 / SAFE, 35.0 / SAFE
MU_JAM = 0.5 * 1.4 * 1.1
PLA_G = 1.24


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, max(8, n // 4))


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _box3(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _sk(x, y, z0, z1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(z1 - z0, r, r, 32).translate((x, y, z0))


def _ring(x, y, z0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, z0, z0 + t)


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _rot3(m, deg, c):
    return m.translate((-c[0], -c[1], 0.0)).rotate((0, 0, deg)).translate((c[0], c[1], 0.0))


def _cone(x, y, z0, z1, r0, r1, n=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _bf(o, s):
    """딸깍 팔 좌표(o, s) → 묶음 좌표"""
    return _rot((o, s), FL_DEG, (0.0, 0.0))


def _bf_poly(g):
    return affinity.rotate(g, FL_DEG, origin=(0, 0))


# ═════════════════ 받침(조립 좌표) ═════════════════
def skid_plan():
    """지렛대 미끄럼 발이 흔들리며 지나는 자리를 덮는 받침 판"""
    g = root_plan()
    return unary_union([affinity.rotate(g, a, origin=Q) for a in np.linspace(-13.0, 2.0, 16)]).buffer(1.5)


def rib_plan():
    return box(GD[0] - 6.0, GD[1] - 10.0, GD[0] + 6.0, GD[1] + 9.0).difference(circ(36.4, 256, *S)).difference(K.fit_hole(*GD))


def base_plan():
    pad = skid_plan()
    pc = pad.centroid
    g = unary_union([circ(BASE_DISC, 256, *S), circ(11.0, 96, *Q), K.stadium(S, Q, 14.0), K.stadium(S, (pc.x, pc.y), 12.0), pad,
                     box(GD[0] - 6.0, GD[1] - 10.0, GD[0] + 6.0, 86.0)])
    holes = unary_union([K.fit_hole(*S), K.fit_hole(*Q), K.fit_hole(*GD)])
    return g.difference(holes)


def cj_plan():
    return circ(CJ_D / 2, 96, *S).difference(K.fit_hole(*S))


def pj_plan():
    return circ(PJ_D / 2, 96, *Q).difference(K.fit_hole(*Q))


@lru_cache(None)
def base_solid():
    return (K.prism(base_plan(), 0.0, PT) + K.prism(rib_plan(), PT - 0.01, RIB_D)
            + K.prism(cj_plan(), PT - 0.01, AXT) + K.prism(pj_plan(), PT - 0.01, PJT))


def base_print():
    return base_solid()


# ═════════════════ 캠 묶음(묶음 좌표: 원점 = 축, 혹 = +x, 뒷면 z = 0) ═════════════════
@lru_cache(None)
def cam_poly_local(k, n=720):
    pts = []
    for i in range(n):
        a = 360.0 * i / n
        r = cam_r(a, LIFTS[k], RB_K[k])
        pts.append((r * math.cos(math.radians(a)), r * math.sin(math.radians(a))))
    return Polygon(pts)


def beam_plan():
    return _bf_poly(box(BM_O0, BM_S0, BM_O0 + BM_T, BM_S1))


def detent_cut():
    return _bf_poly(box(CUT_O0, CUT_S0, CUT_O1, BM_S1))


def socket():
    return K.hex_shape(0, 0, HEX_S)


@lru_cache(None)
def stack_plan(k):
    """캠 k 한 층의 평면: 캠 모양 − 육각 구멍 − 휘는 팔 둘레 틈(얇은 조각은 열림 연산으로 없앰) + 휘는 팔"""
    return unary_union([cam_poly_local(k).difference(hole_plan()), beam_plan()])


@lru_cache(None)
def hole_plan():
    """세 캠에 똑같이 뚫리는 곳(육각 구멍 + 휘는 팔 둘레 틈, 얇은 조각은 열림 연산으로 없앰)"""
    p = cam_poly_local(0)
    g = p.difference(socket()).difference(detent_cut()).buffer(-0.8, 32).buffer(0.8, 32)
    return p.buffer(-0.5).difference(g)


POCK_Z0 = (HB0 - 0.4) - zs(2)          # 돋을 구멍 바닥(묶음 안 높이 6.6): 큰 캠 자리에서도 돋을 뒤 끝과 0.4 mm


def pocket_plan():
    """돋을 구멍: 묶음이 육각 소매 위에서 헛도는 각(양쪽)보다 1도 더 길게 둥글게 늘인 구멍(축 쪽·바깥쪽 틈은 0.5)"""
    a = math.radians(CR_DEG)
    g = circ(POCK_R, 64, HR * math.cos(a), HR * math.sin(a))
    sw = hex_play() / 2 + 1.0
    return unary_union([affinity.rotate(g, t, origin=(0, 0)) for t in np.linspace(-sw, sw, 13)])


def pocket_local():
    """손잡이 팔 돋을이 들어가는 구멍(묶음 앞면에서 작은 캠 혹 속으로, 가운데 캠까지 조금)"""
    return K.prism(pocket_plan(), POCK_Z0, ST_LEN + 1.0)


def bump_local():
    """휘는 팔 안쪽의 V 돌기(앞뒤로 45도 비탈): 팔 좌표에서 만든 뒤 돌림"""
    s0, s1 = BUMP_S
    tip = _box3(BUMP_TIP, BM_O0 + 0.06, s0, s1, ZB - BUMP_HW, ZB + BUMP_HW)
    foot = _box3(BM_O0 + 0.05, BM_O0 + 0.06, s0, s1, ZB - BUMP_HW - (BM_O0 + 0.05 - BUMP_TIP), ZB + BUMP_HW + (BM_O0 + 0.05 - BUMP_TIP))
    return mf.Manifold.batch_hull([tip, foot]).rotate((0, 0, FL_DEG))


@lru_cache(None)
def stack_local(bump=True):
    m = None
    for k in range(3):
        z0, z1 = cam_z(k)
        p = K.prism(cam_poly_local(k), z0 - (0.01 if z0 > 0 else 0.0), z1)
        m = p if m is None else m + p
    m = m - K.prism(hole_plan(), -1.0, ST_LEN + 1.0) - pocket_local()
    m = m + K.prism(_bf_poly(box(BM_O0, BM_S0, BM_O0 + BM_T, BM_S1 + 0.5)), 0.0, ST_LEN)
    if bump:
        m = m + bump_local()
    return m


def stack_solid(phi, k, ox=0.0, oy=0.0, dz=0.0, bump=True):
    return stack_local(bump).rotate((0, 0, phi)).translate((S[0] + ox, S[1] + oy, zs(k) + dz))


def stack_print():
    return stack_local()


# ═════════════════ 손잡이 팔 + 육각 소매(한 몸, 원점 = 축) ═════════════════
def handle_xy_local():
    a = math.radians(CR_DEG)
    return HR * math.cos(a), HR * math.sin(a)


def crank_plan():
    hx, hy = handle_xy_local()
    return unary_union([circ(HUB_C, 96), LineString([(0, 0), (hx, hy)]).buffer(CW / 2, 32), circ(HB_R, 64, hx, hy)])


def groove_cut():
    """소매에 도는 V 홈 셋(축 둘레 한 바퀴 — 여섯 면 모두에 홈이 생겨 묶음을 어느 면으로 끼워도 됨)"""
    out = None
    for k in range(3):
        zg = zs(k) + ZB
        h = HEX_A / 2 + 2.0 - GR_BOT
        pts = [(GR_BOT, zg - GR_HW), (GR_BOT + h, zg - GR_HW - h), (GR_BOT + h, zg + GR_HW + h), (GR_BOT, zg + GR_HW)]
        g = mf.Manifold.revolve(mf.CrossSection([pts]), 187).rotate((0, 0, 0.7))
        out = g if out is None else out + g
    return out


@lru_cache(None)
def crank_local():
    hx, hy = handle_xy_local()
    body = K.prism(crank_plan(), CK0, CK1)
    sleeve = K.prism(K.hex_shape(0, 0, HEX_A), SL0, CK0 + 0.01) - groove_cut()
    boss = K.prism(circ(HB_R, 64, hx, hy), HB0, CK0 + 0.01)
    bore = K.prism(circ(BORE_D / 2, 96), SL0 - 1.0, LIP_Z0)
    lip = K.prism(circ(LIP_HOLE / 2, 48), LIP_Z0 - 0.5, CK1 + 1.0)
    cb = K.prism(circ(CB_R, 64), LIP_Z1, CK1 + 1.0)
    hole = K.prism(K.fit_hole(hx, hy), HF0, CK1 + 1.0)
    return body + sleeve + boss - bore - lip - cb - hole


def crank_solid(phi, ox=0.0, oy=0.0, dz=0.0):
    return crank_local().rotate((0, 0, phi)).translate((S[0] + ox, S[1] + oy, dz))


def crank_print():
    return crank_local().rotate((180, 0, 0)).translate((0.0, 0.0, CK1))


def handle_local():
    hx, hy = handle_xy_local()
    return _sk(hx, hy, HF0, HANDLE_TIP)


def handle_solid(phi, ox=0.0, oy=0.0):
    return handle_local().rotate((0, 0, phi)).translate((S[0] + ox, S[1] + oy, 0.0))


def handle_pos(phi):
    hx, hy = handle_xy_local()
    p = _rot((hx, hy), phi, (0.0, 0.0))
    return S[0] + p[0], S[1] + p[1]


# ═════════════════ 지렛대(조립 좌표 쉬는 자세 psi = 0, psi 만큼 지렛대 축 둘레로 돎. 코가 올라가면 psi < 0) ═════════════════
def root_plan():
    pts = [_lq(ROOT_S[0], ROOT_H[0]), _lq(ROOT_S[1], ROOT_H[0]), _lq(ROOT_S[1], ROOT_H[1]), _lq(ROOT_S[0], ROOT_H[1])]
    return Polygon(pts)


def plate_plan(cut=True):
    g = unary_union([K.stadium(Q, N0, LW), circ(RR + 0.5, 96, *N0)])
    return g.difference(circ(R_EX, 256, *S)) if cut else g


@lru_cache(None)
def lever_rigid():
    """지렛대(판 + 눈 + 코 + 핀 + 미끄럼 발)"""
    plate = K.prism(plate_plan(False), LV0, LV1)
    boss = K.prism(circ(BOSS_R, 96, *Q), BOSS0, LV1)
    nose = (_cone(N0[0], N0[1], NZ0, NZ0 + NCH_Z, RR - NCH, RR) + _cone(N0[0], N0[1], NZ0 + NCH_Z, LV0 + 0.3, RR, RR))
    zr = NZ1 + (R_EX - RB + 1.0)
    cut = _cone(S[0], S[1], NZ1, zr, RB - 1.0, R_EX, 256) + _cone(S[0], S[1], zr, LV1 + 1.0, R_EX, R_EX, 256)
    front = (plate + nose) - cut
    pin = K.prism(circ(PIN_D / 2, 96, *PIN0), PIN_TIP, LV0 + 0.01)
    root = K.prism(root_plan().difference(circ(36.4, 256, *S)), SKID0, LV1)
    bore = K.prism(circ(PB_D / 2, 96, *Q), BOSS0 - 1.0, LV1 - LIP)
    lip = K.prism(circ(LIP_HOLE / 2, 48, *Q), LV1 - LIP - 0.5, LV1 + 1.0)
    return front + boss + pin + root - bore - lip


def lever_solid(psi, fx=0.0, fy=0.0, dz=0.0):
    return _rot3(lever_rigid(), psi, Q).translate((fx, fy, dz))


def lever_print():
    return lever_rigid().rotate((180, 0, 0)).translate((0.0, 0.0, LV1))


def pin_center(psi, fx=0.0, fy=0.0):
    p = _rot(PIN0, psi, Q)
    return p[0] + fx, p[1] + fy


def nose_center(psi):
    return _rot(N0, psi, Q)


# ═════════════════ 밸브 막대(원점 = 눈 중심) ═════════════════
SWING = 4.5
SLOT_Y0 = GD[1] - (PIN0[1] + 8.0 + EYE_PLAY + 0.3) - K.SKEWER_D / 2 - 0.6
SLOT_Y1 = GD[1] - (PIN0[1] - EYE_PLAY - 0.3) + K.SKEWER_D / 2 + 0.6


def rod_plan():
    g = unary_union([circ(EYE_R, 96), box(-ROD_W / 2, PAD_TOP - 1.0, ROD_W / 2, 0.0), box(-PAD_W / 2, -M_ROD_L, PAD_W / 2, PAD_TOP)])
    slot = LineString([(0.0, SLOT_Y0 + SLOT_GW / 2), (0.0, SLOT_Y1 - SLOT_GW / 2)]).buffer(SLOT_GW / 2, 32)
    return g.difference(circ(EYE_BORE / 2, 96)).difference(slot)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), ROD0, ROD1)


def rod_tilt(x, y):
    return math.degrees(math.atan2(GD[0] - x, y - GD[1]))


def rod_solid(psi, fx=0.0, fy=0.0, dy=0.0, dz=0.0):
    x, y = pin_center(psi, fx, fy)
    return rod_local().rotate((0, 0, rod_tilt(x, y + dy))).translate((x, y + dy, dz))


def rod_print():
    return rod_local().translate((0.0, 0.0, -ROD0))


PARTS = [
    dict(file="150-base.stl", label="받침(뒤판에 붙는 판 + 캠 굴대 + 지렛대 굴대 + 막대 뒤 갈비(막대 뒤를 받치는 얇은 판), 한 몸)", count=1, make=base_print,
         pose="뒤판에 닿는 평평한 면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="150-cams.stl", label="캠 묶음(혹 높이가 다른 캠 셋 + 딸깍 멈춤 팔, 한 몸)", count=1, make=stack_print,
         pose="가장 큰 캠을 바닥에 놓고 작은 캠이 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="150-crank.stl", label="손잡이 팔(손잡이 팔 + 육각 소매, 한 몸)", count=1, make=crank_print,
         pose="손잡이 팔 앞면을 바닥에 놓고 육각 소매가 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="150-lever.stl", label="지렛대(판 + 눈 + 코 + 핀 + 미끄럼 발, 한 몸)", count=1, make=lever_print,
         pose="평평한 앞면을 바닥에 놓고 눈·코·핀·미끄럼 발이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="150-rod.stl", label="밸브 막대(위 눈(핀이 들어가는 구멍 부분) + 세로 홈이 난 아래 판)", count=1, make=rod_print, pose="눕혀서 뽑아요(서포트 없이 뽑혀요)"),
]


# ═════════════════ 무대·꼬치·고리 ═════════════════
def s_skewer():
    return _sk(S[0], S[1], -SK_BACK, S_SK - SK_BACK)


def q_skewer():
    return _sk(Q[0], Q[1], -SK_BACK, Q_SK - SK_BACK)


def gd_skewer():
    return _sk(GD[0], GD[1], -SK_BACK, GD_SK - SK_BACK)


def s_ring():
    return _ring(S[0], S[1], S_RING)


def q_ring():
    return _ring(Q[0], Q[1], Q_RING)


def gd_ring():
    return _ring(GD[0], GD[1], GD_RING)


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


@lru_cache(None)
def statics():
    return {"뒤판": board_slab(), "바닥판": base_slab(), "받침": base_solid(), "캠 축 꼬치": s_skewer(), "지렛대 축 꼬치": q_skewer(),
            "안내 꼬치": gd_skewer(), "손잡이 팔 앞 고리": s_ring(), "지렛대 앞 고리": q_ring(), "안내 고리": gd_ring()}


# ═════════════════ 움직임(실제 입체를 잘라 얻은 단면으로 잼) ═════════════════
@lru_cache(None)
def cam_section(k):
    z = ZC - zs(k)
    g = max(_slices(K.D.man_slice(stack_local(), z)), key=lambda p: p.area)
    return Polygon(g.exterior)


@lru_cache(None)
def nose_section():
    s = unary_union(_slices(K.D.man_slice(lever_rigid(), ZC)))
    return [p for p in _slices(s) if p.distance(Point(*N0)) < 0.5][0]


def cam_poly(phi, k):
    return affinity.translate(affinity.rotate(cam_section(k), phi, origin=(0, 0)), *S)


@lru_cache(None)
def psi_at(phi, k):
    """캠 k 가 phi 만큼 돌았을 때 코가 캠에 얹힌 지렛대 기울기(도): 이보다 크면 코가 캠에 파고듦"""
    cp = cam_poly(phi, k)
    ns = nose_section()
    lo, hi = -16.0, 3.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if affinity.rotate(ns, mid, origin=Q).intersects(cp):
            hi = mid
        else:
            lo = mid
    return lo


@lru_cache(None)
def curve(k, step=2.0):
    n = int(round(360.0 / step))
    return [(i * step, pin_center(psi_at(i * step, k))[1], psi_at(i * step, k)) for i in range(n)]


@lru_cache(None)
def curve_stats(k, step=1.0):
    cur = curve(k, step)
    ys = [y for _, y, _ in cur]
    ps = [p for _, _, p in cur]
    hi, lo = max(ys), min(ys)
    still = sum(step for y in ys if y < lo + 0.02)
    return dict(lo=lo, hi=hi, stroke=hi - lo, swing=max(ps) - min(ps), still=still, a_hi=cur[int(np.argmax(ys))][0])


# ═════════════════ 힘: 딸깍 멈춤·무게로 따라감·잠김·억지로 돌리기 ═════════════════
def detent_numbers(E, t, b, L, depth, flank_deg, mu):
    """glm 이 짠 함수(150_detent.py 에서 검사 줄만 뺌): 외팔보 끝 돌기가 V 홈 비탈을 타고 오를 때 휨 강도·힘·응력·빠져나오는 힘"""
    k = 3.0 * E * b * t ** 3 / (12.0 * L ** 3)
    f_rad = k * depth
    ang, fric = math.radians(flank_deg), math.atan(mu)
    return {"k": k, "F_rad": f_rad, "sigma": 6.0 * f_rad * L / (b * t ** 2), "F_release": f_rad * math.tan(ang + fric),
            "F_back": f_rad * math.tan(ang - fric) if ang > fric else 0.0}


@lru_cache(None)
def detent_measure():
    """실제 입체로 잼(팔 좌표로 돌려서): 돌기 끝이 축에서 떨어진 거리, 휘는 팔 두께, 바깥 틈, 소매 면·홈 바닥"""
    sl = affinity.rotate(unary_union(_slices(K.D.man_slice(stack_local(), ZB))), -FL_DEG, origin=(0, 0))
    sb = (BUMP_S[0] + BUMP_S[1]) / 2
    tip = sl.intersection(LineString([(0.0, sb), (12.0, sb)])).bounds[0]
    sl2 = affinity.rotate(unary_union(_slices(K.D.man_slice(stack_local(), 2.0))), -FL_DEG, origin=(0, 0))
    seg = sl2.intersection(LineString([(7.6, 8.0), (CUT_O1 + 1.5, 8.0)]))
    parts = sorted(_slices(seg), key=lambda g: g.bounds[0])
    t_meas = parts[0].length
    slot = parts[1].bounds[0] - parts[0].bounds[2] if len(parts) > 1 else 0.0
    cr = crank_local()
    ray = LineString([(0.0, 0.0), (20.0, 0.0)])
    flat = unary_union(_slices(K.D.man_slice(cr, zs(0) + ZB + W / 2))).intersection(ray).bounds[2]
    bot = unary_union(_slices(K.D.man_slice(cr, zs(1) + ZB))).intersection(ray).bounds[2]
    return dict(tip=tip, flat=flat, bot=bot, t=t_meas, slot=slot)


def follow_speed_gravity(psi_deg, step_deg, t_net_nmm, inertia_kgmm2):
    """지렛대 각 표(캠 step_deg 도마다, 한 바퀴)에서 각가속도를 구해
    내려앉는 돌림힘 t_net 으로 따라갈 수 있는 가장 빠른 빠르기(초당 바퀴). 돌려주는 값 (n_max, 가장 나쁜 자리 번호)"""
    psi = np.radians(np.asarray(psi_deg, dtype=float))
    h = math.radians(step_deg)
    d2 = (np.roll(psi, -1) - 2.0 * psi + np.roll(psi, 1)) / (h * h)
    d2 = sum(np.roll(d2, j) for j in range(-2, 3)) / 5.0
    if t_net_nmm <= 0:
        return 0.0, -1
    pos = d2 > 1e-12
    if not np.any(pos):
        return math.inf, -1
    n = np.full(len(psi), math.inf)
    n[pos] = np.sqrt(t_net_nmm / (inertia_kgmm2 * 1e-3 * d2[pos])) / (2.0 * math.pi)
    i = int(np.argmin(n))
    return float(n[i]), i


@lru_cache(None)
def gravity_follow():
    """제 무게로 따라가기: 지렛대(실제 입체)·막대의 무게 중심, 굴대 마찰, 도는 무게(관성), 빨리 돌릴 때"""
    import trimesh  # noqa: F401
    g = 9.81e-3
    tm = K.to_mesh(lever_rigid())
    c0 = np.array(tm.center_mass[:2])
    m_l, m_r = mass_g(lever_print()), mass_g(rod_print())
    i_c = float(tm.moment_inertia[2, 2]) * PLA_G / 1000.0 / 1000.0          # 무게 중심 둘레(킬로그램 제곱밀리미터)
    i_q = i_c + m_l / 1000.0 * float(np.sum((c0 - np.array(Q)) ** 2)) + m_r / 1000.0 * (Q[0] - PIN0[0]) ** 2
    t_fr = 0.5 * g * (m_l + m_r) * PJ_D / 2
    t_min, best = 9e9, (math.inf, 0)
    for k in range(3):
        ps = [psi_at(2.0 * i, k) for i in range(180)]
        tg = []
        for p in ps:
            c = _rot(tuple(c0), p, Q)
            tg.append(g * (m_l * (Q[0] - c[0]) + m_r * (Q[0] - pin_center(p)[0])))
        t_min = min(t_min, min(tg))
        n_max, _ = follow_speed_gravity(ps, 2.0, min(tg) - t_fr, i_q)
        if n_max < best[0]:
            best = (n_max, k)
    return dict(m_l=m_l, m_r=m_r, arm=Q[0] - c0[0], t_min=t_min, t_fr=t_fr, ratio=t_min / t_fr, inertia=i_q, n_max=best[0], k=best[1])


def _cross(a, b):
    return float(a[0] * b[1] - a[1] * b[0])


def contact_geom(phi, k, psi=None):
    """캠 k 가 phi 일 때 코와 닿는 곳: 접점 C, 법선 n(캠 → 코), 접선 t"""
    if psi is None:
        psi = psi_at(phi, k)
    nc = np.array(nose_center(psi))
    c = nearest_points(cam_poly(phi, k).exterior, Point(*nc))[0]
    C = np.array([c.x, c.y])
    n = (nc - C) / np.linalg.norm(nc - C)
    return C, n, np.array([-n[1], n[0]]), psi


def rising(phi, k, step=1.0):
    return psi_at((phi + step) % 360.0, k) < psi_at(phi, k) - 1e-4


def nose_lock_scan(mu, step=2.0):
    """캠이 코를 밀어 지렛대를 올릴 때: 막는 마찰(코 마찰 + 지렛대 굴대 마찰) 나누기 미는 돌림힘(지렛대 축 둘레). 세 캠, 오르는 쪽 전체"""
    best = 0.0
    q = np.array(Q)
    for k in range(3):
        for i in range(int(360 / step)):
            phi = i * step
            if not rising(phi, k):
                continue
            C, n, t, _ = contact_geom(phi, k)
            an = abs(_cross(C - q, n))
            at = abs(_cross(C - q, t))
            best = max(best, mu * (at + (1 + mu) * PJ_D / 2) / max(an, 1e-9))
    return best


def rod_lock_ratio(mu, r_pin, a, y_contact, w, v, s):
    """n137 과 같은 식: 핀에 매달린 막대가 안내 꼬치 한쪽에 닿을 때 꼬치 마찰 나누기 막대를 미는 힘(1 이상이면 잠김)"""
    k = y_contact - v * mu * a
    c = mu * r_pin
    if c > 0.0 and s * (-w * k) <= 0.0:
        return None
    denom = k * k - c * c
    if denom <= 0.0:
        return math.inf
    return mu * (c / math.sqrt(denom))


def rod_lock_scan(mu):
    ys = [y for k in range(3) for _, y, _ in curve(k, 4.0)]
    a = SLOT_GW / 2
    best = 0.0
    for ye in (min(ys), max(ys)):
        for yg in (GD[1] - K.SKEWER_D / 2, GD[1] + K.SKEWER_D / 2):
            for w in (1, -1):
                for v in (1, -1):
                    for s in (1, -1):
                        q = rod_lock_ratio(mu, PIN_D / 2, a, yg - ye, w, v, s)
                        if q is not None:
                            best = max(best, q)
    return best


def _bisect_mu(fn, lo=0.05, hi=8.0):
    if fn(hi) < 1.0:
        return hi
    for _ in range(30):
        mid = (lo + hi) / 2
        if fn(mid) >= 1.0:
            hi = mid
        else:
            lo = mid
    return hi


def peg_pull_multi(poly, pegs, loads):
    """n134 의 것 그대로: 판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(Polygon(poly).convex_hull.exterior.coords)[:-1]
    if not Polygon(pts).exterior.is_ccw:
        pts = pts[::-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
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
    """손 10 뉴턴(10 방향 곱하기 손잡이 자리 8곳)이 손잡이 꼬치 손가락 자리에 걸릴 때 받침 꼬치 셋(캠 축·지렛대 축·막대 안내) 가운데 가장 많이 뽑히는 힘.
    손잡이 팔·묶음·지렛대·막대가 받는 힘은 모두 받침의 두 굴대·갈비를 거쳐 받침으로 가므로 손 힘을 그대로 받침에 걸어 봄(돌림힘까지 받침이 받는다고 셈 — 더 나쁜 쪽)"""
    z = HANDLE_TIP - FINGER_LEN / 2
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.707, 0.707, 0), (-0.707, 0.707, 0), (0.707, -0.707, 0), (-0.707, -0.707, 0)]
    worst = (0.0, "")
    for k in range(8):
        a = math.radians(CR_DEG + 45.0 * k)
        gx, gy = S[0] + HR * math.cos(a), S[1] + HR * math.sin(a)
        for dv in dirs:
            T, e = peg_pull_multi(base_plan(), [S, Q, GD], [((gx, gy, z), tuple(np.array(dv) * HAND_N))])
            if T > worst[0]:
                worst = (T, e)
    return worst


@lru_cache(None)
def force_held(mu, step=3.0):
    """막대를 손으로 꽉 붙잡은 채(지렛대가 못 움직임) 손잡이를 손 10 뉴턴으로 억지로 돌릴 때(앞으로·거꾸로) 캠이 코를 미는 힘.
    손 돌림힘 = 힘 곱하기(법선 쪽 지렛대 + 마찰 계수 곱하기 접선 쪽 지렛대). [(힘, phi, k, C, n, t, psi)]"""
    T = HAND_N * HR
    out = []
    s = np.array(S)
    for k in range(3):
        for i in range(int(360 / step)):
            phi = i * step
            C, n, t, psi = contact_geom(phi, k)
            r = C - s
            out.append((T / (abs(_cross(r, n)) + mu * abs(_cross(r, t))), phi, k, C, n, t, psi))
    return tuple(out)


def _modulus(g):
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        inertia = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, inertia / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def band_moments(poly, cuts, loads, thick):
    """n137 과 같은 것(glm 이 짠 것): 평판 부품의 자름선마다 굽힘 응력"""
    results = []
    for line, tip_xy in cuts:
        seg = poly.intersection(line)
        piece = max(seg.geoms, key=lambda g: g.length) if seg.geom_type == "MultiLineString" else seg
        width = piece.length
        (x1, y1), (x2, y2) = piece.coords[0], piece.coords[-1]
        cx, cy = (x1 + x2) / 2.0, (y1 + y2) / 2.0
        ux, uy = x2 - x1, y2 - y1
        tip_sign = ux * (tip_xy[1] - y1) - uy * (tip_xy[0] - x1)
        moment = 0.0
        for x, y, fx, fy, _side in loads:
            s = ux * (y - y1) - uy * (x - x1)
            if s * tip_sign > 0:
                moment += (x - cx) * fy - (y - cy) * fx
        sigma = abs(moment) / (thick * width ** 2 / 6.0) if width > 0 else math.inf
        results.append({"width": width, "M": moment, "sigma": sigma})
    return results


@lru_cache(None)
def post_moduli():
    """코 기둥(코 앞면에서 지렛대 판 뒷면까지)을 1 mm 마다 잘라 가장 약한 방향 단면계수"""
    out = []
    z = NZ1 + 0.3
    while z < LV0:
        sl = [p for p in _slices(K.D.man_slice(lever_rigid(), z)) if p.distance(Point(*N0)) < RR]
        out.append((z, _modulus(sl[0]), sl[0].area))
        z += 1.0
    return out


def stress_report():
    """막대를 붙잡고 손 10 뉴턴으로 억지로 돌릴 때(앞으로·거꾸로, 세 캠, 마찰 0.3·0.5, 코 마찰 방향 두 가지) 힘이 지나는 길 전체"""
    pp = plate_plan()
    q = np.array(Q)
    cuts = [(LineString([_lq(s_, -12.0), _lq(s_, 12.0)]), N0) for s_ in (12.0, 20.0, 30.0, 40.0, 50.0, 58.0, 64.0)]
    rod_z = (ROD0 + ROD1) / 2
    best = dict(N=(0.0, None), Fc=0.0, plate=(0.0, ""), pin=0.0, piv=0.0, mq=0.0)
    for mu in MU_LIST:
        for N, phi, k, C, n, t, psi in force_held(mu):
            for sg in (1, -1):
                Fc = N * n + sg * mu * N * t
                pin = np.array(pin_center(psi))
                fpy = -_cross(C - q, Fc) / (pin[0] - q[0])
                Fp = np.array([0.0, fpy])
                Fv = -(Fc + Fp)
                if N > best["N"][0]:
                    best["N"] = (N, (phi, k, mu))
                best["Fc"] = max(best["Fc"], float(np.hypot(*Fc)))
                best["pin"] = max(best["pin"], abs(fpy))
                best["piv"] = max(best["piv"], float(np.hypot(*Fv)))
                mq = Fc * (ZC - PT) + Fp * (rod_z - PT)
                best["mq"] = max(best["mq"], float(np.hypot(*mq)))
                if int(phi) % 9 != 0:
                    continue

                def back(p, f):
                    p2 = _rot(p, -psi, Q)
                    f2 = _rot((f[0], f[1]), -psi, (0.0, 0.0))
                    return (p2[0], p2[1], f2[0], f2[1], None)
                loads = [back(C, Fc), back(pin, Fp)]
                for (ln, tip), r_ in zip(cuts, band_moments(pp, cuts, loads, LV1 - LV0)):
                    if r_["sigma"] > best["plate"][0]:
                        best["plate"] = (r_["sigma"], f"폭 {r_['width']:.1f} mm, {CAM_NAME[k]} {phi:.0f}도, 마찰 {mu:g}")
    return best


# ═════════════════ 기타 도구 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight) and len(tm.split(only_watertight=False)) == 1


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def bridge_span(make, dz=0.4, tol=0.45):
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                span = 2 * lo + 2 * tol
                if span > worst:
                    worst, at = span, z
        prev = sl
        z += dz
    return worst, at


def _tilt(m, cx, cy, cz, ax_deg, th_deg):
    t = m.translate((-cx, -cy, -cz)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate((cx, cy, cz))


def _rot_axis(m, p, u, deg):
    """점 p(x, y, z)를 지나는 방향 u 축으로 deg 도 돌림(n140 에서 베낌)"""
    ux, uy, uz = u
    n = math.sqrt(ux * ux + uy * uy + uz * uz)
    ux, uy, uz = ux / n, uy / n, uz / n
    c, s_ = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    R = np.array([[c + ux * ux * (1 - c), ux * uy * (1 - c) - uz * s_, ux * uz * (1 - c) + uy * s_],
                  [uy * ux * (1 - c) + uz * s_, c + uy * uy * (1 - c), uy * uz * (1 - c) - ux * s_],
                  [uz * ux * (1 - c) - uy * s_, uz * uy * (1 - c) + ux * s_, c + uz * uz * (1 - c)]])
    pv = np.array(p)
    t = pv - R @ pv
    return m.transform([[R[0, 0], R[0, 1], R[0, 2], t[0]], [R[1, 0], R[1, 1], R[1, 2], t[1]], [R[2, 0], R[2, 1], R[2, 2], t[2]]])


def tilt_drop(m, o, ov):
    """glm 이 짠 함수(150_tilt.py, n140 과 같은 식): 기운 부품 m 이 상대 o 의 면에 처음 닿았을 때, 그 면 높이보다 아래로 상대 모양 가장자리 너머까지
    내려간 깊이(mm). 0 이면 면 위에서 미끄러질 뿐이고, 0 보다 크면 움직이다가 그 가장자리(옆벽)에 걸릴 수 있음"""
    b = ov.bounding_box()
    mb = m.bounding_box()
    up = (mb[2] + mb[5]) / 2 > (b[2] + b[5]) / 2
    zf = b[2] if up else b[5]
    pl = unary_union(_slices(K.D.man_slice(o, zf - 0.05 if up else zf + 0.05)))
    if pl.is_empty:
        return 0.0
    ring = pl.buffer(6.0, 8).difference(pl.buffer(0.01))
    slab = K.prism(ring, zf - 6.0, zf - 0.01) if up else K.prism(ring, zf + 0.01, zf + 6.0)
    c = m ^ slab
    if c.volume() < 1e-4:
        return 0.0
    cb = c.bounding_box()
    return (zf - cb[2]) if up else (cb[5] - zf)


@lru_cache(None)
def stack_tilt_scan(step=45.0):
    """glm 이 짠 함수(150_tilt.py 를 고쳐 씀): 캠 묶음을 소매·굴대 틈이 허락하는 각까지 실제로 기울여(네 축 곱하기 양쪽, 세 캠 자리, 혹 방향 여러 자세)
    소매 밖에서 처음 닿는 곳을 찾고, 그곳이 상대의 넓은 면(받쳐 줄 뿐)인지 모서리(걸릴 수 있음)인지 가림. 돌려주는 값 (모서리 목록, 면 목록)"""
    deg = math.degrees(sum(float_budget()[3:]))
    cut = mf.Manifold.cylinder(60.0, 11.0, 11.0, 64).translate((S[0], S[1], -5.0))
    edges, faces = [], []
    phis = sorted(set([step * i for i in range(int(360 / step))] + [round(NOSE_DEG % 360.0, 6), round((NOSE_DEG + 180.0) % 360.0, 6)]))
    for k in range(3):
        p = (S[0], S[1], zs(k) + ST_LEN / 2)
        for phi in phis:
            mv = stack_solid(phi, k, bump=False)
            psi = psi_at(round(phi, 6), k)
            objs = {"받침": statics()["받침"], "지렛대": lever_solid(psi - 0.3), "밸브 막대": rod_solid(psi - 0.3)}   # 지렛대는 코가 캠에서 조금 뜬 자세(코가 캠 옆면에 닿는 것은 원래 닿는 짝)
            for a in (0.0, 45.0, 90.0, 135.0):
                u = (math.cos(math.radians(a)), math.sin(math.radians(a)), 0.0)
                for sg in (1, -1):
                    full = _rot_axis(mv, p, u, sg * deg) - cut
                    hits = []
                    for name, o in objs.items():
                        if _vol(full, o) < 0.005:
                            continue
                        lo, hi = 0.0, deg
                        for _ in range(10):
                            mid = 0.5 * (lo + hi)
                            if _vol(_rot_axis(mv, p, u, sg * mid) - cut, o) < 0.005:
                                lo = mid
                            else:
                                hi = mid
                        hits.append((lo, name, o))
                    if not hits:
                        continue
                    t_first = min(h[0] for h in hits)
                    for t0, name, o in hits:
                        if t0 > t_first + 0.15:
                            continue
                        m2 = _rot_axis(mv, p, u, sg * min(deg, t0 + 0.15)) - cut
                        ov = m2 ^ o
                        if ov.volume() < 1e-6:
                            continue
                        dep = tilt_drop(m2, o, ov)
                        msg = f"{name}({CAM_NAME[k]} 자리, 혹 {phi:.0f}도, {t0:.2f}도 기울 때" + (f", 가장자리 너머로 {dep:.2f} mm" if dep > 0.05 else "") + ")"
                        (edges if dep > 0.05 else faces).append((t0, msg))
    return sorted(edges), sorted(faces)


def _wa(w):
    ch = w[-1]
    return w + ("과" if 0xAC00 <= ord(ch) <= 0xD7A3 and (ord(ch) - 0xAC00) % 28 else "와")


def _dyn(phi, k, psi, ox=0.0, oy=0.0, fx=0.0, fy=0.0):
    return {"캠 묶음": stack_solid(phi, k, ox, oy), "손잡이 팔": crank_solid(phi, ox, oy), "손잡이 꼬치": handle_solid(phi, ox, oy),
            "지렛대": lever_solid(psi, fx, fy), "밸브 막대": rod_solid(psi, fx, fy, dy=0.01)}


def mass_g(m):
    return float(m.volume()) / 1000.0 * PLA_G


@lru_cache(None)
def shift_table(step=1.0):
    """더 큰 캠으로 바꿀 때(묶음을 앞으로): 코 자세에서 다음 캠이 코의 모따기 안쪽 원(반지름 6 − 0.6)에 닿으면 계단에 막힘,
    코 원에만 닿으면 경사로가 코를 들어 올림, 안 닿으면 그냥 지나감. [(k, phi, 0 지나감 / 1 경사로 / 2 막힘)]"""
    out = []
    ns = nose_section()
    for k in (0, 1):
        for i in range(int(360 / step)):
            phi = i * step
            psi = psi_at(phi, k)
            nxt = cam_poly(phi, k + 1)
            nz = affinity.rotate(ns, psi, origin=Q)
            c = nz.centroid
            inner = circ(RR - NCH, 96, c.x, c.y)
            st = 2 if nxt.intersects(inner) else (1 if nxt.intersects(nz.buffer(-0.05)) else 0)
            out.append((k, phi, st))
    return tuple(out)


def lever_com():
    import trimesh  # noqa: F401
    tm = K.to_mesh(lever_rigid())
    c = tm.center_mass
    return float(c[0]), float(c[1])


def float_budget():
    """코 뒷면이 뒤쪽(더 큰 캠 쪽)으로 올 수 있는 가장 큰 거리: 묶음이 소매 위에서·소매가 굴대 위에서 기운 몫(바탕원 자리), 딸깍 멈춤 앞뒤 놀음,
    지렛대가 눈 뒤 받침 판과 미끄럼 발 뒤 받침 판까지 내려앉는 몫(코는 미끄럼 발보다 축에서 멀어 늘려 셈)"""
    th_s = (HEX_S - HEX_A) / ST_LEN
    th_c = (BORE_D - CJ_D) / (AXT - SL0)
    dm = detent_measure()
    play = (GR_HW + (math.hypot(dm["tip"], BUMP_S[1]) - dm["bot"])) - BUMP_HW
    s_skid = (ROOT_S[0] + ROOT_S[1]) / 2
    lever = (BOSS0 - PT) + ((SKID0 - PT) - (BOSS0 - PT)) * L_ARM / s_skid
    return RB * (th_s + th_c), play, lever, th_s, th_c


# ═════════════════ 반쯤 걸친 채 돌리기·축 방향 밀림 ═════════════════
HALF_STEP = 2.0


def nose_reach(z_lo, z_hi):
    """캠 높이 범위가 코 높이 범위와 겹칠 때 그 캠에 닿는 코 반지름(뒤 끝 모따기 포함), 안 겹치면 None"""
    a, b = max(z_lo, NZ0), min(z_hi, NZ1)
    if b <= a + 1e-9:
        return None
    return min(RR, RR - NCH + (b - NZ0) * NCH / NCH_Z)


def half_psi(phi, k, d):
    """묶음이 캠 k 자리에서 d 만큼 앞으로 나와 있을 때(두 캠 사이) 지렛대 기울기: 코에 걸친 캠마다 닿는 반지름으로 얹고 가장 높이 든 쪽. (psi, 캠, 닿는 반지름)"""
    best = None
    for j in range(3):
        z0, z1 = cam_z(j)
        r = nose_reach(zs(k) + d + z0, zs(k) + d + z1)
        if r is None:
            continue
        cp = cam_poly(phi, j)
        lo, hi = -20.0, 3.0
        for _ in range(26):
            mid = (lo + hi) / 2
            c = Point(*nose_center(mid))
            if cp.contains(c) or cp.exterior.distance(c) < r:
                hi = mid
            else:
                lo = mid
        if best is None or lo < best[0]:
            best = (lo, j, r)
    return best


@lru_cache(None)
def half_table():
    """두 캠 사이 모든 자리(축 방향 0.25 mm 간격, 딸깍 봉우리 위 포함) 곱하기 한 바퀴(2도마다)"""
    out = {}
    for k in (0, 1):
        for i in range(int(round(W / 0.25)) + 1):
            d = 0.25 * i
            out[(k, d)] = tuple(half_psi(HALF_STEP * p, k, d) for p in range(int(round(360.0 / HALF_STEP))))
    return out


def half_lock(mu):
    """반쯤 걸친 채 돌릴 때(앞으로·거꾸로): 캠이 코를 들어 올리는 자세마다 막는 것 나누기 미는 것(지렛대 축 둘레, 모든 접촉 같은 마찰).
    코 모따기에 닿으면 법선이 축 방향으로 기울어 미는 몫이 줄고, 그 축 방향 힘이 지렛대 앞 고리 면에 마찰(반지름 BOSS_R 로 늘려 셈)을 더함. 돌려주는 값 (가장 큰 비, 자리)"""
    q = np.array(Q)
    hyp = math.hypot(NCH, NCH_Z)
    best = (0.0, None)
    for (k, d), row in half_table().items():
        n = len(row)
        for p in range(n):
            psi, j, r = row[p]
            if not (row[(p + 1) % n][0] < psi - 1e-4 or row[p - 1][0] < psi - 1e-4):
                continue
            phi = HALF_STEP * p
            nc = np.array(nose_center(psi))
            c = nearest_points(cam_poly(phi, j).exterior, Point(*nc))[0]
            C = np.array([c.x, c.y])
            nn = (nc - C) / np.linalg.norm(nc - C)
            tt = np.array([-nn[1], nn[0]])
            cc, ss = (NCH_Z / hyp, NCH / hyp) if r < RR - 1e-6 else (1.0, 0.0)
            an, at = abs(_cross(C - q, nn)), abs(_cross(C - q, tt))
            v = mu * (at + (1 + mu) * PJ_D / 2 + ss * BOSS_R) / max(cc * an, 1e-9)
            if v > best[0]:
                best = (v, (k, d, phi, j, r < RR - 1e-6))
    return best


@lru_cache(None)
def half_overlap():
    """반쯤 걸친 자리마다 실제 입체(묶음·지렛대) 겹침 가장 큰 값(20도마다)"""
    worst = (0.0, None)
    for (k, d), row in half_table().items():
        for p in range(0, len(row), int(round(20.0 / HALF_STEP))):
            v = _vol(stack_solid(HALF_STEP * p, k, dz=d, bump=False), lever_solid(row[p][0]))
            if v > worst[0]:
                worst = (v, (k, d, HALF_STEP * p))
    return worst


def axial_push():
    """막대를 붙잡고 억지로 돌릴 때 가장 큰 코 힘(응력 검사와 같은 값)이 묶음을 축 방향으로 미는 힘: 지렛대 굴대 기울기 + 묶음이 소매에서 + 소매가 굴대에서 기운 몫을
    모두 같은 쪽으로 더한 각(틈만큼)으로 접점 법선이 기움. 마찰이 막아 주는 몫은 0. 코 모따기는 이 각(몇 도)보다 훨씬 눕혀져(30도) 큰 캠 쪽에 닿지 않음(10번)"""
    _, _, _, th_s, th_c = float_budget()
    th_l = (PB_D - PJ_D) / (PJT - BOSS0)
    fc = stress_report()["Fc"]
    th = th_s + th_c + th_l
    return dict(Fc=fc, th=th, th_l=th_l, th_s=th_s, th_c=th_c, F=fc * math.sin(th))


def check():
    rows = []
    st0 = statics()
    cs = [curve_stats(k) for k in range(3)]

    # 1 자리
    names = [K.name_of(*p) for p in [S, Q, GD]]
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위(캠 축 {S_H}, 지렛대 축 {Q_H}, 막대 안내 {GD_H}). 두 굴대와 막대 뒤 갈비는 받침 한 몸이라 서로 어긋나지 않음",
                      names == [S_H, Q_H, GD_H],
                      f"{', '.join(str(n) for n in names)}. 캠 축은 모델에서 {math.dist(S, M_S):.1f} mm, 지렛대 축은 {math.dist(Q, M_Q):.1f} mm, 막대 안내는 {math.dist(GD, M_GD):.1f} mm 옮김"
                      f"(두 축 사이 {math.dist(S, Q):.1f} mm, 모델 {math.dist(M_S, M_Q):.1f} mm)"))

    # 2 원본 치수(입체를 잘라 잼)
    errs, info = [], []
    for k in range(3):
        sec = cam_section(k)
        ang = [math.degrees(math.atan2(y, x)) for x, y in sec.exterior.coords]
        rad = [math.hypot(x, y) for x, y in sec.exterior.coords]
        model = [cam_r(a, LIFTS[k], RB_K[k]) for a in ang]
        errs.append(max(abs(a - b) for a, b in zip(rad, model)))
        info.append(f"{CAM_NAME[k]} 가장 큰 반지름 {max(rad):.2f}(모델 {RB + LIFTS[k]:g}), 가장 작은 {min(rad):.2f}")
    nsec = nose_section()
    nr = math.sqrt(nsec.area / math.pi)
    ok2 = max(errs) < 0.05 and abs(nr - RR) < 0.05 and abs(L_ARM - math.dist(Q, (nsec.centroid.x, nsec.centroid.y))) < 0.05
    rows.append(K.row("원본과 같은 캠 셋: 바탕원 반지름 22.5(층마다 0.01 씩 작게 — 앞뒤 층 옆면이 한 면에 겹치지 않게), 혹 반폭 60도, 반지름 = 바탕 + 양정 곱하기 cos 제곱(키트 camR150 식), 양정 3.25·8.25·13.25(0.065·0.165·0.265). "
                      "코는 굴른과 같은 반지름 6, 지렛대 축에서 72.3 — 만든 입체를 닿는 높이에서 잘라 잼",
                      ok2, "; ".join(info) + f". 모델 식과 가장 큰 차이 {max(errs):.3f} mm, 코 반지름 {nr:.2f}, 축에서 코 중심 "
                      f"{math.dist(Q, (nsec.centroid.x, nsec.centroid.y)):.2f} mm. 작은 캠이 앞(묶음 앞 4 mm), 큰 캠이 뒤"))

    # 3 캠마다 행정 = 원본
    ok3 = all(abs(cs[k]["stroke"] - M_STROKE[k]) < 0.1 and abs(cs[k]["swing"] - M_SWING[k]) < 0.1 for k in range(3))
    rows.append(K.row("캠마다 밸브 막대 행정이 원본과 같음(실제 캠 단면과 실제 코 단면으로 1도마다 지렛대 기울기를 풀어 핀 높이를 잼): 모델 1.9·4.75·7.55 mm, 지렛대 흔들림 2.61·6.59·10.55도",
                      ok3, ", ".join(f"{CAM_NAME[k]} {cs[k]['stroke']:.2f} mm(지렛대 {cs[k]['swing']:.2f}도)" for k in range(3))
                      + f". 세 캠 모두 한 바퀴에 {cs[0]['still']:.0f}도쯤은 바탕원이라 막대가 맨 아래에 멈춰 있음(혹이 코 쪽 {NOSE_DEG:.0f}도를 지날 때만 올라감)"))

    # 4 캠 바꾸기: 낮은 자리에서만(모양으로 막힘)
    st = shift_table()
    cnt = {k: [0.0, 0.0, 0.0] for k in (0, 1)}
    for k, phi, s in st:
        cnt[k][s] += 1.0
    lo_ok = all(cnt[k][0] >= 200.0 and cnt[k][2] >= 60.0 for k in (0, 1))
    worst_f, worst_b, blk = 0.0, 0.0, 9e9
    for k in (0, 1):
        phi_free = (NOSE_DEG + 180.0) % 360.0
        psi = min(psi_at(round(phi_free, 6), k), psi_at(round(phi_free, 6), k + 1))
        for j in range(1, 9):
            v = _vol(stack_solid(phi_free, k, dz=0.5 * j, bump=False), lever_solid(psi))
            worst_f = max(worst_f, v)
        phi_blk = round(NOSE_DEG % 360.0, 6)
        blk = min(blk, _vol(stack_solid(phi_blk, k, dz=GAP_N + 0.3, bump=False), lever_solid(psi_at(phi_blk, k))))
    for k in (1, 2):
        for i in range(12):
            phi = 30.0 * i
            psi = psi_at(phi, k)
            for j in range(1, 9):
                worst_b = max(worst_b, _vol(stack_solid(phi, k, dz=-0.5 * j, bump=False), lever_solid(psi)))
    rows.append(K.row(f"캠 바꾸기는 낮은 자리에서만 되게 모양이 막음: 더 큰 캠으로(묶음을 앞으로) 밀 때 다음 캠이 코 뒤 끝 모따기 안쪽까지 올라와 있으면 계단 면이 코에 막히고, 모따기 깊이({NCH:g} mm) "
                      "안이면 경사로가 코를 들어 올리며 지나감. 작은 캠으로(뒤로) 밀 때는 어느 각에서나 코가 내려앉을 뿐 안 걸림 — 1도마다 실제 단면으로 가리고, 입체를 실제로 밀어 확인",
                      lo_ok and worst_f < 0.01 and blk > 0.5 and worst_b < 0.01,
                      "작은 캠에서 가운데 캠으로: " + f"그냥 지나감 {cnt[0][0]:.0f}도, 경사로 {cnt[0][1]:.0f}도, 막힘 {cnt[0][2]:.0f}도. 가운데 캠에서 큰 캠으로: 지나감 {cnt[1][0]:.0f}도, "
                      f"경사로 {cnt[1][1]:.0f}도, 막힘 {cnt[1][2]:.0f}도. 혹이 코 반대쪽일 때 묶음을 한 칸 앞으로 밀며 잰 겹침 {worst_f:.4f}, 혹이 코 앞일 때 {GAP_N + 0.3:g} mm 밀면 겹침 {blk:.1f} 세제곱 mm"
                      f"(막힘), 뒤로 밀 때 12자세 겹침 가장 큼 {worst_b:.4f} 세제곱 mm"))

    # 4-2 반쯤 걸친 채 돌리기
    hl = half_lock(MU_JAM)
    mu_h = _bisect_mu(lambda m_: half_lock(m_)[0])
    ho = half_overlap()
    rows.append(K.row(f"묶음을 두 캠 사이 어느 자리에 두고(축 방향 0.25 mm 간격, 딸깍 봉우리 위 포함) 한 바퀴 돌려도(앞으로·거꾸로) 끼지 않음: 코가 캠·계단 가장자리·모따기 경사로에 얹혀 "
                      f"들릴 때 잠기기 시작하는 마찰 계수(모든 접촉 같은 마찰, 모따기에 닿으면 축 방향으로 기운 법선과 그 힘이 지렛대 앞 면에 만드는 마찰까지) {MU_JAM:.2f} 이상, "
                      "실제 입체(묶음·지렛대) 겹침 0(코가 두 캠에 걸쳐 올라탈 때 포함, 20도마다)",
                      mu_h >= MU_JAM and ho[0] < 0.01,
                      f"잠기기 시작하는 마찰 {mu_h:.2f}(가장 나쁜 곳: {CAM_NAME[hl[1][0]]} 자리에서 {hl[1][1]:g} mm 앞, {hl[1][2]:.0f}도, {CAM_NAME[hl[1][3]]}"
                      f"{'의 앞 모서리가 코 모따기에' if hl[1][4] else '에'} 닿음), 겹침 가장 큼 {ho[0]:.4f} 세제곱 mm. 코 모따기는 깊이 {NCH:g}, 앞뒤 {NCH_Z:.2f} mm(축에서 30도)"))

    # 5 딸깍 멈춤
    dm = detent_measure()
    dfl = dm["flat"] - dm["tip"]
    rest_c = dm["tip"] - dm["bot"]
    d3 = detent_numbers(E_PLA, dm["t"], ST_LEN, BM_L, dfl, 45.0, 0.3)
    d5 = detent_numbers(E_PLA, dm["t"], ST_LEN, BM_L, dfl, 45.0, 0.5)
    dm_f0 = detent_numbers(E_PLA, dm["t"], ST_LEN, BM_L, dfl, 45.0, 0.0)["F_release"]
    sig_pass = 1.5 * E_PLA * dm["t"] * dfl / BM_L ** 2
    play = (GR_HW + (math.hypot(dm["tip"], BUMP_S[1]) - dm["bot"])) - BUMP_HW
    ok5 = (rest_c >= 0.0 and sig_pass < FLEX_MAX and dm["t"] >= 1.2 - 1e-6 and dm["slot"] > dfl + 0.2 and 1.0 <= d3["F_release"] <= 10.0
           and d5["F_release"] <= 10.0 and play < 0.2)
    rows.append(K.row("캠 자리마다 딸깍 멈춤(묶음 속 곧은 휘는 팔의 V 돌기가 소매를 한 바퀴 도는 V 홈 셋에 걸림 — 묶음을 어느 면으로 끼워도 됨): 쉴 때 휘는 팔에 힘이 없음(돌기 끝이 홈 바닥에서 떨어짐), "
                      "홈 사이를 지날 때 응력이 15의 1.1분의 1 아래, 팔 두께 1.2 이상·눕혀 뽑음, 손가락으로 밀 만한 힘(1~10 뉴턴), 앞뒤 놀음 0.2 mm 아래 — 입체를 잘라 잼",
                      ok5, f"돌기 끝 축에서 {dm['tip']:.2f}, 소매 면 {dm['flat']:.2f}, 홈 바닥 {dm['bot']:.2f} mm: 쉴 때 틈 {rest_c:.2f}(응력 0), 지날 때 휨 {dfl:.2f} mm, 응력 {sig_pass:.1f}"
                      f"(glm 식 {d3['sigma']:.1f}), 팔 두께 {dm['t']:.2f}, 길이 {BM_L:.1f}, 바깥 틈 {dm['slot']:.2f}. 빼는 힘 {d3['F_release']:.1f} 뉴턴(마찰 0.3), {d5['F_release']:.1f} 뉴턴(마찰 0.5), "
                      f"홈 비탈이 되밀어 넣는 힘 {d3['F_back']:.1f} 뉴턴. 앞뒤 놀음 {play:.2f} mm, 홈 사이 {W:g} mm = 캠 두께"))

    # 5-2 축 방향 밀림과 딸깍
    ap = axial_push()
    rel = min(d3["F_release"], d5["F_release"])
    rows.append(K.row("억지로 돌릴 때 묶음이 축 방향으로 밀려 딸깍이 풀리지 않음: 막대를 붙잡고 손 10 뉴턴으로 돌릴 때의 가장 큰 코 힘(14번과 같음, 세 캠·두 방향·한 바퀴)이 "
                      "지렛대 굴대 기울기·묶음 기울기(소매 틈과 굴대 틈만큼, 모두 같은 쪽)로 묶음을 축 방향으로 미는 힘(마찰이 막아 주는 몫 0)보다 딸깍을 푸는 힘 가운데 작은 쪽이 1.1배 이상",
                      rel >= SAFE * ap["F"],
                      f"코 힘 {ap['Fc']:.1f} 뉴턴, 기울기 {math.degrees(ap['th']):.2f}도(지렛대 {math.degrees(ap['th_l']):.2f}, 묶음 {math.degrees(ap['th_s']):.2f}, 소매 {math.degrees(ap['th_c']):.2f}) "
                      f"이라 축 방향 {ap['F']:.2f} 뉴턴. 딸깍 푸는 힘 {rel:.1f} 뉴턴으로 {rel / ap['F']:.2f}배(마찰까지 0 으로 두면 푸는 힘 {dm_f0:.1f} 뉴턴)"))

    # 6 제 무게로 따라감(모델과 같음, 무대를 세워서)
    gw = gravity_follow()
    rows.append(K.row("지렛대가 제 무게로 캠을 따라감(모델처럼 용수철 없이, 무대를 세워서): 실제 무게 중심(지렛대 입체·막대 입체)으로 셈한 내려앉는 돌림힘이 세 캠 한 바퀴(2도마다) 내내 "
                      "지렛대 굴대 마찰(마찰 0.5)의 5배 이상, 손으로 빨리 돌려도(1초에 1.5바퀴) 코가 캠에서 뜨지 않음(혹이 지나가 코가 내려올 때 필요한 각가속도를 실제 곡선에서 셈)",
                      gw["ratio"] >= 5.0 and gw["n_max"] >= 1.5,
                      f"지렛대 {gw['m_l']:.1f} 그램(무게 중심이 축에서 왼쪽으로 {gw['arm']:.0f} mm), 막대 {gw['m_r']:.1f} 그램. 내려앉는 돌림힘 가장 약할 때 {gw['t_min']:.2f} 뉴턴밀리미터, "
                      f"굴대 마찰 {gw['t_fr']:.2f} 이라 {gw['ratio']:.0f}배. 지렛대 도는 무게(관성) {gw['inertia']:.1f} 킬로그램 제곱밀리미터로, 코가 떨어지지 않는 가장 빠른 손잡이 빠르기 "
                      f"1초에 {gw['n_max']:.1f}바퀴({CAM_NAME[gw['k']]}). 무대를 눕히면 무게가 앞뒤로 걸려 코가 캠을 따라가지 않아요(모델과 같음)"))

    # 7 잠김
    mu_n = _bisect_mu(nose_lock_scan)
    mu_r = _bisect_mu(rod_lock_scan)
    rows.append(K.row("잠기지 않음(모든 곳 같은 마찰, 핀·굴대 둘레 포함, 잠기기 시작하는 마찰 계수 0.77 이상): 캠이 코를 밀어 지렛대를 올릴 때(세 캠 오르는 쪽 2도마다, 코 마찰 + 지렛대 굴대 마찰), "
                      "핀에 매달린 막대가 안내 꼬치 한쪽에 닿을 때(막대 가장 높을 때·낮을 때, 꼬치 위·아래 끝, 두 쪽, 오르내림, 핀 마찰 두 방향)",
                      mu_n >= MU_JAM and mu_r >= MU_JAM,
                      f"캠과 코 {mu_n:.2f}, 막대 안내와 핀 {mu_r:.2f}. 마찰 0.5 에서 막는 힘은 미는 힘의 {nose_lock_scan(0.5):.2f}배(코), {rod_lock_scan(0.5):.2f}배(막대)"))

    # 8 부품 겹침
    worst, where, npair = 0.0, "", 0
    order = list(_dyn(0.0, 0, 0.0))
    for k in range(3):
        for i in range(18):
            phi = 20.0 * i
            dyn = _dyn(phi, k, psi_at(phi, k))
            for i_, a_ in enumerate(order):
                oth = [(b_, dyn[b_]) for b_ in order[i_ + 1:]] + list(st0.items())
                for b_, m_ in oth:
                    v = _vol(dyn[a_], m_)
                    npair += 1
                    if v > worst:
                        worst, where = v, f"{_wa(a_)} {b_}({CAM_NAME[k]}, {phi:.0f}도)"
    rows.append(K.row(f"부품끼리 겹침 0: 캠 묶음·손잡이 팔·손잡이 꼬치·지렛대·밸브 막대와 받침·꼬치 넷·고리 셋·뒤판·바닥판, 쌍마다 따로"
                      f"(세 캠 자리 곱하기 한 바퀴 18자세, {npair}쌍). 묶음과 소매, 딸깍 돌기와 홈도 따로 잼",
                      worst < 0.01, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}"))

    # 9 놀음
    worst_p, where_p, npp = 0.0, "", 0
    cpl, fpl = 0.98 * (BORE_D - CJ_D) / 2, 0.98 * (PB_D - PJ_D) / 2
    for ox, oy in ((cpl, 0.0), (-cpl, 0.0), (0.0, cpl), (0.0, -cpl)):
        for fx, fy in ((fpl, 0.0), (-fpl, 0.0), (0.0, fpl), (0.0, -fpl)):
            for k in (0, 2):
                for i in range(6):
                    phi = 60.0 * i + 10.0
                    psi = psi_at(phi, k) - 0.4
                    dyn = _dyn(phi, k, psi, ox, oy, fx, fy)
                    for nm_, a_, b_ in (("지렛대와 손잡이 팔", dyn["지렛대"], dyn["손잡이 팔"]), ("지렛대와 손잡이 꼬치", dyn["지렛대"], dyn["손잡이 꼬치"]),
                                        ("밸브 막대와 캠 묶음", dyn["밸브 막대"], dyn["캠 묶음"]), ("지렛대와 받침", dyn["지렛대"], st0["받침"]),
                                        ("밸브 막대와 받침", dyn["밸브 막대"], st0["받침"]), ("밸브 막대와 안내 고리", dyn["밸브 막대"], st0["안내 고리"]),
                                        ("캠 묶음과 받침", dyn["캠 묶음"], st0["받침"]), ("손잡이 팔과 받침", dyn["손잡이 팔"], st0["받침"])):
                        v = _vol(a_, b_)
                        npp += 1
                        if v > worst_p:
                            worst_p, where_p = v, f"{nm_}({CAM_NAME[k]}, {phi:.0f}도)"
    hp = hex_play() / 2
    worst_h, gap_h = 0.0, 9e9
    for k in (0, 1, 2):
        for i in range(6):
            phi = 60.0 * i + 10.0
            ck_ = crank_solid(phi)
            for sg in (1, -1):
                st_ = stack_solid(phi + sg * hp, k, bump=False)
                worst_h = max(worst_h, _vol(st_, ck_))
                if k > 0:
                    gap_h = min(gap_h, _dist(st_ - _sk(S[0], S[1], -5.0, 40.0, HEX_S / 2 / math.cos(math.pi / 6) + 0.5), ck_, 5.0))
    rows.append(K.row(f"놀음이 있어도 걸리지 않음: 손잡이 팔(캠 묶음과 함께)이 굴대 위에서 {(BORE_D - CJ_D) / 2:g} mm, 지렛대가 굴대 위에서 {(PB_D - PJ_D) / 2:g} mm 씩 어긋난 모든 짝"
                      f"(작은·큰 캠 자리, 6자세, 지렛대는 코가 캠에서 조금 뜬 자세). 캠 묶음이 육각 소매 위에서 헛도는 만큼({hp:.1f}도씩 양쪽) 돌아도 손잡이 팔 돋을이 묶음 구멍 벽에 안 닿음(세 캠 자리)",
                      worst_p < 0.01 and worst_h < 0.01 and gap_h > 0.1,
                      f"{npp}쌍 재어 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}. 헛돈 묶음과 손잡이 팔 겹침 {worst_h:.4f}, 돋을과 구멍 벽 사이 가장 좁게 {gap_h:.2f} mm"))

    # 10 기울어도
    fb_s, fb_play, fb_lev, th_s, th_c = float_budget()
    tot = fb_s + fb_play + fb_lev
    worst_t, where_t, ntt = 0.0, "", 0
    th_all = math.degrees(th_s + th_c)
    for k in (0, 1, 2):
        for i in range(18):
            phi = 20.0 * i + NOSE_DEG % 20.0
            psi = psi_at(round(phi, 6), k)
            lv = lever_solid(psi - 0.3, dz=-SAFE * fb_lev)
            rd = rod_solid(psi - 0.3, dz=-SAFE * fb_lev)
            for axd in (0.0, 45.0, 90.0, 135.0):
                for sg in (1, -1):
                    sk_ = _tilt(stack_solid(phi, k, dz=SAFE * fb_play, bump=False), S[0], S[1], zs(k) + ST_LEN / 2, axd, sg * SAFE * th_all)
                    for nm_, b_ in (("지렛대", lv), ("밸브 막대", rd)):
                        v = _vol(sk_, b_)
                        ntt += 1
                        if v > worst_t:
                            worst_t, where_t = v, f"캠 묶음과 {nm_}({CAM_NAME[k]}, 혹 {phi:.0f}도)"
    rows.append(K.row("기울어도 다른 캠에 올라타지 않음: 코 뒷면과 다음(더 큰) 캠 앞면 사이가, 묶음이 소매 위에서(육각 틈 0.3 나누기 길이 12)·소매가 굴대 위에서 기운 몫(바탕원 자리에서), "
                      "딸깍 멈춤 앞뒤 놀음, 지렛대가 눕혀져 눈과 미끄럼 발이 받침 판에 내려앉는 몫을 다 더한 것의 1.1배보다 큼. 실제 입체로도 기울기·놀음·내려앉음을 모두 1.1배로 해서 "
                      "세 캠 자리, 혹 18자세(20도마다, 혹이 코 밑일 때 포함), 네 축 양쪽으로 기울여 지렛대·막대에 안 닿음",
                      SAFE * tot < GAP_N and worst_t < 0.01,
                      f"코 뒤 틈 {GAP_N:g} mm, 다 더한 것 {tot:.2f} mm(묶음 기울기 {fb_s:.2f}, 딸깍 놀음 {fb_play:.2f}, 지렛대 {fb_lev:.2f}), 여유 {GAP_N / tot:.2f}배. 묶음은 모두 {th_all:.2f}도까지 기울 수 있고, "
                      f"그 1.1배로 {ntt}쌍 겹친 부피 가장 큼 {worst_t:.4f} 세제곱 mm {where_t}. 코가 캠에 닿는 폭 {Z_N + W / 2 - NZ0 - NCH_Z:.1f} mm"))
    t_ed, t_fa = stack_tilt_scan()
    rows.append(K.row("캠 묶음이 소매·굴대 틈만큼 기울 때(n140 과 같은 방식: 세 캠 자리, 혹 10자세, 네 축 양쪽으로 실제 입체를 기울여 소매 밖에서 처음 닿는 곳을 찾음): 받침·지렛대·밸브 막대에 "
                      "처음 닿는 곳이 넓은 면(받쳐 줄 뿐)이고 상대 모양의 가장자리(돌다가 걸릴 수 있는 모서리)가 아님. 손잡이 팔은 묶음과 함께 돌아 서로 미끄러지지 않으므로 뺌",
                      not t_ed,
                      (f"모서리에 처음 닿는 경우 {len(t_ed)}번(가장 먼저: {t_ed[0][1]})" if t_ed else "모서리에 처음 닿는 경우 없음")
                      + f". 넓은 면에 받쳐지는 경우 {len(t_fa)}번" + (f"(가장 먼저: {t_fa[0][1]})" if t_fa else "") + ". 받침 판은 캠 묶음 밑을 둥글게 다 덮어(반지름 "
                      f"{BASE_DISC:g} mm, 큰 캠 혹 끝 {RB + LIFTS[2]:g} mm) 기운 묶음 뒷면이 판 가장자리에 걸리지 않고 판 윗면에 얹혀요"))

    # 11 막대가 핀에서 안 빠짐
    ring_g = circ(K.RING_OD / 2, 64, *GD).difference(circ(K.RING_D / 2, 48, *GD))
    covs = []
    for k in (0, 2):
        for ye in (cs[k]["lo"] - EYE_PLAY - 0.2, cs[k]["hi"] + EYE_PLAY + 0.2):
            for off in (-GUIDE_C, 0.0, GUIDE_C):
                rp = affinity.translate(rod_plan(), GD[0] + off, ye)
                covs.append(min(ring_g.intersection(rp.intersection(box(GD[0] - 9, GD[1] - 9, GD[0], GD[1] + 9))).area,
                                ring_g.intersection(rp.intersection(box(GD[0], GD[1] - 9, GD[0] + 9, GD[1] + 9))).area))
    eng = (LV0 - PIN_TIP) - (ROD1 - ROD0)
    rows.append(K.row("밸브 막대가 핀에서 안 빠짐: 막대 눈 앞은 지렛대 판이, 막대 판 앞은 안내 고리가(세로 홈 양쪽을 덮음), 뒤는 받침 갈비가 막음. 핀은 막대 두께를 다 지나 갈비 앞까지 옴",
                      min(covs) >= 3.0 and LV0 - ROD1 <= 0.5 and PIN_TIP <= ROD0 and GD_RING - ROD1 <= 0.3 and ROD0 - RIB_D <= 0.3,
                      f"고리가 홈 양쪽 판을 덮는 넓이 가장 작게 {min(covs):.1f} 제곱 mm(세 캠의 맨 위·맨 아래, 꼬치가 홈 가운데·양쪽), 지렛대 판과 막대 사이 {LV0 - ROD1:.1f}, "
                      f"갈비와 막대 사이 {ROD0 - RIB_D:.1f}, 고리와 막대 사이 {GD_RING - ROD1:.1f} mm, 핀 끝은 막대 뒷면보다 {ROD0 - PIN_TIP:.1f} mm 뒤(걸린 길이 {ROD1 - ROD0 + eng:.1f})"))

    # 12 앞뒤 쌓기
    prot = {"캠 축": (S_SK - SK_BACK) - (S_RING + RING_T), "지렛대 축": (Q_SK - SK_BACK) - (Q_RING + RING_T), "안내": (GD_SK - SK_BACK) - (GD_RING + RING_T)}
    ok12 = (zs(0) - PT >= 0.35 and CK0 - (zs(2) + ST_LEN) >= 0.35 and LV0 - ROD1 >= 0.35 and AXT <= LIP_Z0 - 0.25 and PJT <= LV1 - LIP - 0.25
            and all(4.5 <= v <= 9.0 for v in prot.values()) and H_DEPTH >= 8.0 and abs(NZ0 - (Z_N - W / 2) - GAP_N) < 1e-9)
    rows.append(K.row("앞뒤 쌓기: 뒤에서 앞으로 받침 판, 캠 묶음(소매 위 세 자리), 코(굴른 자리 고정), 밸브 막대, 지렛대 판과 손잡이 팔(같은 높이 — 손잡이 팔은 캠 축에서 반지름 28.5 안, 지렛대는 밖), "
                      "고리. 꼬치는 고리 앞으로 4.5~9 mm 나옴, 굴대 끝은 막음보다 뒤. 손잡이 팔 앞 고리는 손잡이 팔 앞면의 오목한 곳에 앉음",
                      ok12,
                      f"받침 0~{PT:g}, 묶음 뒷면 {zs(0):g}·{zs(1):g}·{zs(2):g}(앞면 ~{zs(2) + ST_LEN:g}), 코 {NZ0:g}~{NZ1:g}(캠이 닿는 곳 {Z_N - W / 2:g}~{Z_N + W / 2:g}), 막대 {ROD0:g}~{ROD1:g}, "
                      f"지렛대 판 {LV0:g}~{LV1:g}, 손잡이 팔 {CK0:g}~{CK1:g}, 고리 {S_RING:g}·{Q_RING:g}·{GD_RING:g}. 꼬치가 고리 앞으로 나온 길이 "
                      + ", ".join(f"{k_} {v_:.1f}" for k_, v_ in prot.items())))

    # 13 손잡이
    hg_, near, hb_, inside = 9e9, "", 9e9, True
    xs = []
    for k in (0, 2):
        for i in range(36):
            phi = 10.0 * i
            hx, hy = handle_pos(phi)
            finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, HANDLE_TIP - FINGER_LEN))
            dy = _dyn(phi, k, psi_at(phi, k))
            oth = dict(st0)
            oth.update({n_: dy[n_] for n_ in ("캠 묶음", "손잡이 팔", "지렛대", "밸브 막대")})
            for n_, o in oth.items():
                d_ = _dist(finger, o, 30.0)
                if d_ < hg_:
                    hg_, near = d_, n_
            hb_ = min(hb_, hy - K.BASE_TOP)
            for n_ in ("캠 묶음", "손잡이 팔", "지렛대", "밸브 막대", "손잡이 꼬치"):
                bb = dy[n_].bounding_box()
                xs += [bb[0], bb[3]]
            inside = inside and K.BOARD_X[0] + FINGER_D / 2 <= hx <= K.BOARD_X[1] - FINGER_D / 2
    rows.append(K.row("손잡이: 꼬치 손잡이가 축에서 18 mm 이상, 손잡이 팔 구멍에 8 mm 넘게 물림, 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 다른 부품·꼬치·고리·뒤판·바닥판에서 "
                      f"{FINGER_GAP:.1f} mm(12 mm 의 1.1배) 이상(작은·큰 캠 자리, 36자세, 손잡이를 잡는 손잡이 팔 돋을 포함), 모든 자세·모든 캠 자리에서 움직이는 부품이 뒤판 폭 안",
                      HR >= 18.0 and H_DEPTH >= 8.0 and HANDLE_TIP <= 60.0 and hg_ >= FINGER_GAP and hb_ >= FINGER_GAP and inside
                      and K.BOARD_X[0] <= min(xs) and max(xs) <= K.BOARD_X[1],
                      f"축에서 {HR:g} mm, 구멍에 {H_DEPTH:.1f} mm 물림, 꼬치 끝 뒤판에서 {HANDLE_TIP:.1f} mm, 손가락 원기둥은 가장 가까운 것({near})에서 {hg_:.2f} mm, 가장 낮을 때 바닥판 위 {hb_:.0f} mm, "
                      f"움직이는 부품 가로 {min(xs):.0f}~{max(xs):.0f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g})"))

    # 14 힘이 지나는 길
    best = stress_report()
    T = HAND_N * HR
    hd_ = HANDLE_TIP - FINGER_LEN / 2
    pm = post_moduli()
    post_sig = max(best["Fc"] * (z - ZC) / zz for z, zz, _ in pm)
    pin_sig = best["pin"] * (LV0 - (ROD0 + ROD1) / 2) / (math.pi * PIN_D ** 3 / 32.0)
    w_ax = math.pi * (CJ_D ** 4 - K.FIT_D ** 4) / (32.0 * CJ_D)
    i_sk = math.pi * K.SKEWER_D ** 4 / 64.0
    share = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * math.pi * (CJ_D ** 4 - K.FIT_D ** 4) / 64.0)
    m_s = best["Fc"] * (ZC - PT) + HAND_N * (hd_ - PT)
    s_sig = (1 - share) * m_s / w_ax
    q_sig = (1 - share) * best["mq"] / w_ax
    w_sk = math.pi * K.SKEWER_D ** 3 / 32.0
    sk_sig = max(share * m_s, share * best["mq"]) / w_sk
    hsk_sig = HAND_N * (hd_ - CK1) / w_sk
    crank_sig = HAND_N * (HR - HUB_C) / ((CK1 - CK0) * CW ** 2 / 6.0)
    d_in = 2 * GR_BOT
    tau = T * (d_in / 2) / (math.pi * (d_in ** 4 - BORE_D ** 4) / 32.0)
    hole_p = 6.0 * HAND_N * (hd_ - CK1) / (K.FIT_D * H_DEPTH ** 2) + HAND_N / (K.FIT_D * H_DEPTH)
    r_bot = HAND_N * (hd_ - CK1) / H_DEPTH                 # 꼬치 끝이 구멍 바닥 쪽 벽을 미는 힘
    do_, di_ = 2 * HB_R, K.FIT_D
    boss_sig = r_bot * (CK0 - HF0) / (math.pi * (do_ ** 4 - di_ ** 4) / (32.0 * do_))
    ok14 = (post_sig < LAYER_MAX and best["plate"][0] < PLATE_MAX and pin_sig < LAYER_MAX and s_sig < LAYER_MAX and q_sig < LAYER_MAX
            and sk_sig < BAMBOO_MAX and hsk_sig < BAMBOO_MAX and crank_sig < PLATE_MAX and tau < LAYER_MAX and hole_p < 10.0 and boss_sig < LAYER_MAX and peg_worst()[0] < PEG_PULL / SAFE)
    rows.append(K.row("손 10 뉴턴(1 킬로그램짜리 물건 무게쯤)으로 밸브 막대를 붙잡아 둔 채 억지로 돌려도(앞으로·거꾸로, 세 캠, 한 바퀴 내내, 마찰 0.3·0.5, 코 마찰 방향 두 가지) 힘이 지나가는 길 전체가 버팀. "
                      "힘은 압력각(캠 면이 기운 각)을 넣은 실제 접점 방향으로 셈: 세워 뽑은 코 기둥·핀·두 굴대·육각 소매(층을 가로지름, 10의 1.1분의 1 아래), 눕혀 뽑은 지렛대 판·손잡이 팔(15의 1.1분의 1 아래), "
                      f"꼬치(대나무 35의 1.1분의 1 아래). 손 10 뉴턴(10 방향, 손잡이 자리 8곳)이 받침을 들어 올리려 할 때 받침 꼬치 하나가 뽑히는 힘 {PEG_PULL / SAFE:.1f} 뉴턴 아래(n134 와 같은 셈)",
                      ok14,
                      f"캠이 코를 미는 힘 가장 커서 {best['N'][0]:.0f} 뉴턴(손 돌림힘 {T:g} 뉴턴밀리미터, {CAM_NAME[best['N'][1][1]]} {best['N'][1][0]:.0f}도, 마찰 {best['N'][1][2]:g} — 코가 바탕원에 있어 "
                      f"마찰만으로 버틸 때), 마찰까지 더한 힘 {best['Fc']:.0f} 뉴턴. 코 기둥 {post_sig:.1f}(1 mm 마다 자른 가장 약한 단면), 지렛대 판 {best['plate'][0]:.1f}({best['plate'][1]}), "
                      f"핀 {pin_sig:.1f}(막대가 붙잡는 힘 {best['pin']:.0f} 뉴턴), 캠 굴대 뿌리 {s_sig:.1f}, 지렛대 굴대 뿌리 {q_sig:.1f}(받치는 힘 {best['piv']:.0f} 뉴턴), "
                      f"육각 소매 비틀림 {tau:.1f}, 손잡이 팔 {crank_sig:.1f}, 손잡이 구멍 벽 누름 {hole_p:.1f}, 팔 뒤로 내려간 손잡이 돋을 뿌리(세워 뽑힘) {boss_sig:.1f}, 손잡이 꼬치 {hsk_sig:.1f}, 축 꼬치 {sk_sig:.1f}"
                      f"(굴대와 함께 휘어 굽힘의 100 가운데 {share * 100:.0f} 만 받음) — 모두 1 제곱밀리미터당 뉴턴. "
                      f"받침 꼬치 가장 많이 뽑히는 힘 {peg_worst()[0]:.1f} 뉴턴({peg_worst()[1]}, 기준 {PEG_PULL:g} 뉴턴 나누기 1.1)"))

    # 15 조립 경로
    q = {}
    bs = st0["받침"]
    pa = (NOSE_DEG + 180.0) % 360.0
    q["받침"] = max(_vol(bs.translate((0, 0, dz)), m_) for dz in (30.0, 10.0, 0.5) for m_ in (board_slab(), base_slab()))
    q["꼬치 셋"] = max(_vol(s_.translate((0, 0, dz)), bs) for s_ in [s_skewer(), q_skewer(), gd_skewer()] for dz in (40.0, 20.0, 0.0))
    base_stat = [bs, s_skewer(), q_skewer(), gd_skewer()]
    ck = crank_solid(pa)
    q["캠 묶음을 소매에"] = max(_vol(stack_solid(pa, 0, dz=dz, bump=False), ck) for dz in (-30.0, -20.0, -14.0, -8.0, -4.0, -2.0, 0.0))
    stk = stack_solid(pa, 0)
    q["손잡이 팔과 묶음"] = max(_vol(m1.translate((0, 0, dz)), m_) for dz in (40.0, 25.0, 12.0, 5.0, 1.0, 0.0) for m1 in (ck, stk) for m_ in base_stat)
    q["캠 축 고리"] = max(_vol(s_ring().translate((0, 0, dz)), m_) for dz in (20.0, 5.0, 0.0) for m_ in (ck, s_skewer()))
    rd = rod_solid(0.0)
    q["밸브 막대"] = max(_vol(rd.translate((0, 0, dz)), m_) for dz in (30.0, 15.0, 8.0, 4.0, 2.0, 0.0) for m_ in base_stat + [ck, stk])
    q["안내 고리"] = max(_vol(gd_ring().translate((0, 0, dz)), m_) for dz in (20.0, 5.0, 0.0) for m_ in (gd_skewer(), rd))
    lv0 = _rot3(lever_rigid(), psi_at(pa, 0), Q)
    q["지렛대"] = max(_vol(lv0.translate((0, 0, dz)), m_) for dz in (40.0, 25.0, 15.0, 8.0, 4.0, 2.0, 0.0) for m_ in base_stat + [ck, stk, rd, gd_ring(), s_ring()])
    lv = lever_solid(psi_at(pa, 0))
    q["지렛대 고리"] = max(_vol(q_ring().translate((0, 0, dz)), m_) for dz in (20.0, 5.0, 0.0) for m_ in (lv, q_skewer()))
    q["손잡이 꼬치"] = max(_vol(handle_solid(pa).translate((0, 0, dz)), m_) for dz in (40.0, 20.0, 5.0, 0.0) for m_ in (ck, s_ring(), lv))
    qmax = max(q.values())
    rows.append(K.row("조립 순서가 입체 경로로 됨(무대를 뒤로 눕힌 채): 받침, 꼬치 셋, 캠 묶음을 소매 뒤에서 끼움(딸깍 돌기는 휘는 팔이 비켜 주므로 빼고 잼), 손잡이 팔과 묶음을 캠 굴대에, 고리, "
                      "밸브 막대(세로 홈을 안내 꼬치에), 안내 고리, 지렛대(핀을 막대 눈에, 코는 혹이 반대쪽일 때 작은 캠 옆으로), 지렛대 고리, 손잡이 꼬치",
                      qmax < 0.01, f"경로를 따라 겹친 부피 가장 큼 {qmax:.4f} 세제곱 mm(" + ", ".join(f"{k_} {v_:.3f}" for k_, v_ in q.items()) + ")"))

    # 16 살 두께
    mat = {k: cam_poly_local(k).difference(socket()).difference(detent_cut()).buffer(-0.8, 32).buffer(0.8, 32) for k in range(3)}
    mat = {k: (v.difference(pocket_plan()) if cam_z(k)[1] > POCK_Z0 else v) for k, v in mat.items()}
    plans = {"받침": base_plan(), "갈비": rib_plan(), "작은 캠": mat[0], "가운데 캠": mat[1], "큰 캠": mat[2], "지렛대 판": unary_union([plate_plan(), circ(BOSS_R, 96, *Q)]).difference(circ(PB_D / 2, 64, *Q)),
             "손잡이 팔": crank_plan().difference(circ(BORE_D / 2, 64)), "밸브 막대": rod_plan()}
    thin = {k_: K.D.thin_area(v_, 2.0) for k_, v_ in plans.items()}
    w_min = {k_: K.min_wall(v_) for k_, v_ in plans.items()}
    wl_ = {"캠 굴대 벽": CJ_D / 2 - K.FIT_D / 2, "지렛대 굴대 벽": PJ_D / 2 - K.FIT_D / 2, "소매 벽(홈 바닥)": GR_BOT - BORE_D / 2, "지렛대 눈 벽": BOSS_R - PB_D / 2,
           "막음": LIP, "손잡이 구멍 바닥": HF0 - HB0, "막대 눈 벽": EYE_R - EYE_BORE / 2, "막대 두께": ROD1 - ROD0, "막대 홈 옆 살": (PAD_W - SLOT_GW) / 2,
           "손잡이 돋을 벽": HB_R - K.FIT_D / 2, "받침 판": PT, "지렛대 판": LV1 - LV0, "손잡이 팔": CK1 - CK0, "고리 자리 벽": HUB_C - CB_R}
    rows.append(K.row("살 두께 2 mm 이상(받침 판·굴대·갈비, 캠 셋, 손잡이 팔·소매, 지렛대 판·눈, 밸브 막대). 휘는 딸깍 팔은 일부러 얇게 1.2 — 앞 검사에서 따로 잼. "
                      "손잡이 구멍 바닥은 꼬치가 안 닿는 덮개라 0.6",
                      min(v for k_, v in wl_.items() if k_ != "손잡이 구멍 바닥") >= 2.0 - 1e-9 and max(thin.values()) < 1.0 and min(w_min.values()) >= 2.0,
                      ", ".join(f"{k_} {v_:.1f}" for k_, v_ in wl_.items()) + " mm. 가장 얇은 살(평면) " + ", ".join(f"{k_} {v_:.1f}" for k_, v_ in w_min.items())
                      + ". 2 mm 보다 얇은 곳의 넓이(제곱 mm): " + ", ".join(f"{k_} {v_:.2f}" for k_, v_ in thin.items())))

    # 17 STL
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2])
    rows.append(K.row("STL 이 물샐틈없고 한 덩어리(STL 로 저장했다 다시 읽어 봄 — 따로 떨어진 조각이 없음), 256 mm 출력판 안, 바닥 높이 0", all(wt.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
                      ", ".join(f"{k.replace('150-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm)" for k, v in wt.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('150-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())))

    # 18 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    sk_txt = GUIDE["steps"][0]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에서 앞으로 내민 길이 60 mm 이내, 꼬치 자르기 글의 길이·개수가 표와 같음, 뒤판 뒤로 2 mm 나옴, 다섯 개 이하",
                      lens_ok and max(S_SK, Q_SK, GD_SK) - SK_BACK <= 60.0 and HANDLE_TIP <= 60.0 and len(SKEWERS) <= 5
                      and all(f"{ln} mm {n}개" in sk_txt for ln, n in _sk_totals().items()) and all(f"{ln} mm {n}개" in GUIDE_CAP0 for ln, n in _sk_totals().items()),
                      f"캠 축 {S_SK} mm(앞끝 {S_SK - SK_BACK:g}), 지렛대 축 {Q_SK} mm(앞끝 {Q_SK - SK_BACK:g}), 안내 {GD_SK} mm(앞끝 {GD_SK - SK_BACK:g}), "
                      f"손잡이 {H_SK} mm(구멍 바닥 {HF0:g} 에서 끝 {HANDLE_TIP:g}). 고리는 얇은 것 {RINGS[2]}개"))

    # 19 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s for s in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·나눗셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


def _sk_totals():
    tot = {}
    for s_ in SKEWERS:
        tot[s_["len"]] = tot.get(s_["len"], 0) + s_["count"]
    return tot


@lru_cache(None)
def hex_play():
    """손잡이 팔 소매(폭 HEX_A)가 캠 묶음 육각 구멍(폭 HEX_S)에서 헛도는 각(도): 실제 두 육각을 돌려 닿는 각"""
    sock = K.hex_shape(0, 0, HEX_S)
    lo, hi = 0.0, 10.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if affinity.rotate(K.hex_shape(0, 0, HEX_A), mid, origin=(0, 0)).difference(sock).area > 1e-6:
            hi = mid
        else:
            lo = mid
    return 2 * lo


# ═════════════════ 학생 글 ═════════════════
_CS = [curve_stats(k) for k in range(3)]
_ST = [round(c["stroke"], 1) for c in _CS]
_SK_TXT = ", ".join(f"{ln} mm {n}개" for ln, n in sorted(_sk_totals().items(), reverse=True)) + \
    f"(캠 축·막대 안내·손잡이에 {S_SK} mm, 지렛대 축에 {Q_SK} mm)"
GUIDE_CAP0 = "꼬치 자르기 표대로 잘라요(" + ", ".join(f"{ln} mm {n}개" for ln, n in sorted(_sk_totals().items(), reverse=True)) + "). 무대를 뒤로 눕혀요."
_STROKE_TXT = f"작은 캠 {_ST[0]:.1f} mm, 가운데 캠 {_ST[1]:.1f} mm, 큰 캠 {_ST[2]:.1f} mm"

GUIDE = dict(
    principle="캠(돌면서 밀어 주는 판) 셋이 한 몸으로 묶여 손잡이와 함께 돌아요. 세 캠은 바탕이 같은 원이에요. 혹(볼록 나온 곳)의 높이만 달라요. 이 높이를 양정이라고 해요. "
              "지렛대 끝의 둥근 코가 그 가운데 한 캠을 타요. 혹이 코를 밀어 올리면 지렛대가 오른쪽 축을 중심으로 위아래로 흔들려요. "
              f"지렛대 가운데 핀에 건 밸브 막대(증기가 드나드는 문을 여닫는 막대)는 혹이 민 높이의 {PIN_L / L_ARM:.1f}배쯤 올라갔다 내려와요. "
              "캠 묶음을 축을 따라 앞뒤로 밀면 코가 다른 캠을 타요. 그러면 막대가 오가는 거리(행정)가 바뀌어요. "
              f"행정은 {_STROKE_TXT}예요. "
              "「팽창 조절」은 밸브를 얼마나 크게·오래 열지 바꾸는 방법이에요. 증기를 조금만 넣어요. 나머지는 들어간 증기가 스스로 부풀며 피스톤(증기가 밀어 움직이는 판)을 밀게 해요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {_SK_TXT}예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침의 평평한 뒷면을 뒤판에 대요. 큰 굴대를 {S_H}, 작은 굴대를 {Q_H} 에 맞춰요. 아래 갈비(막대 뒤를 받치는 얇은 판) 구멍은 {GD_H} 에 맞춰요. "
        f"{S_SK} mm 꼬치를 큰 굴대 속으로 {S_H} 까지 꼭 끼워요. {Q_SK} mm 꼬치를 작은 굴대 속으로 {Q_H} 까지 꼭 끼워요. {GD_SK} mm 꼬치를 갈비 구멍으로 {GD_H} 까지 꼭 끼워요.",
        "캠 묶음을 작은 캠이 손잡이 팔 쪽으로 오게 들어요. 작은 캠 혹 쪽에 둥근 구멍이 있어요. 손잡이 팔 뒤로는 둥근 기둥(돋을, 볼록 솟은 곳)이 튀어나와 있어요. "
        "둥근 구멍과 돋을이 같은 쪽에 오게 돌려 맞춰요. 그대로 손잡이 팔의 육각 소매에 소매 끝부터 끼워 밀어요. 처음 딸깍 하고 걸리는 자리에서 멈춰요. 이 자리가 작은 캠 자리예요.",
        f"손잡이 팔과 캠 묶음을 함께 들고 소매 구멍을 큰 굴대에 끼워 끝까지 밀어요. 멈춤 고리(꼬치에 끼워 부품이 빠지지 않게 막는 얇은 고리) 하나를 {S_H} 꼬치에 끼워요. "
        "고리를 손잡이 팔 앞면 가운데의 오목한 곳 바닥까지 밀어 넣어요.",
        f"밸브 막대를 눈(핀이 들어가는 구멍 부분)이 위로 오게 들어요. 세로 홈을 {GD_H} 꼬치에 끼워 갈비 앞에 대요. 멈춤 고리 하나를 {GD_H} 꼬치에 끼워 막대 앞에 대요.",
        f"손잡이를 돌려 앞에서 보아 캠 혹이 왼쪽 아래를 보게 해요. 지렛대를 핀과 코가 뒤로 오게 들어요. 지렛대의 눈(굴대에 끼우는 구멍 부분)을 작은 굴대에 끼워요. "
        "이때 핀을 막대 눈에 끼워요. 그러면서 둥근 코를 작은 캠 옆에 넣어 끝까지 밀어요. "
        f"멈춤 고리 하나를 {Q_H} 꼬치에 끼워 지렛대 앞에 대요.",
        f"{H_SK} mm 꼬치를 손잡이 팔 끝 돋을 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 세우고 손잡이를 시계 반대 방향으로 천천히 돌려요. 막대가 맨 아래에 멈춰 있을 때만 캠 묶음을 밀어요. "
        "그때는 세 혹이 모두 코에서 벗어나 바탕 원(혹이 없는 둥근 부분)만 코 쪽에 있어요. 캠 묶음을 손가락으로 앞으로 밀어 딸깍 한 칸씩 옮겨요. 캠마다 막대가 오가는 거리를 자로 재어 봐요.",
    ],
    ask=["캠 묶음을 한 칸씩 앞으로 옮기면 막대가 오가는 거리는 어떻게 바뀌나요? 세 캠의 혹 높이(3.25, 8.25, 13.25 mm)와 막대가 오간 거리를 견주어 봐요. 지렛대는 혹 높이를 얼마쯤으로 줄여서 막대에 전하나요?",
         "혹이 코를 밀고 있을 때 캠 묶음을 더 큰 캠 쪽으로 밀면 왜 안 밀릴까요? 막대가 맨 아래에 멈춰 있을 때는 왜 잘 밀릴까요?"],
    simplify=[
        f"캠 축은 {S_H}(모델보다 {math.dist(S, M_S):.1f} mm 왼쪽), 지렛대 축은 {Q_H}(모델보다 {math.dist(Q, M_Q):.1f} mm 옮겼어요), 막대 안내는 {GD_H} 로 뒤판 구멍에 맞췄어요. "
        "지렛대 길이 72.3 mm, 핀 자리 43.3 mm, 코 반지름 6 mm 는 모델 그대로예요. "
        f"그래서 막대 행정이 모델(1.9, 4.75, 7.55 mm)과 0.1 mm 안에서 같아요({_STROKE_TXT}).",
        "모델은 지렛대 끝에 작은 바퀴(굴른)를 달아요. 출력으로는 바퀴 대신 지렛대와 한 몸인 둥근 코(바퀴와 같은 반지름 6 mm)로 바꿨어요. 움직임은 같고, 코가 캠 위를 미끄러질 뿐이에요. "
        "미끄러져도 잠기지 않게 압력각(미는 힘의 방향과 움직이는 방향 사이의 각)을 넣어 셈했어요.",
        "모델처럼 용수철 없이 지렛대가 제 무게로 캠에 얹혀요. 그래서 무대를 세워서 돌려요. 눕히면 코가 캠을 따라 내려오지 않아요.",
        "모델의 캠 두께는 5.5 mm 지만 출력은 4 mm 예요. 세 캠이 두 칸 움직일 자리까지 앞뒤로 쌓으면 손잡이 꼬치 끝이 뒤판에서 60 mm 를 넘기 때문이에요. "
        f"코가 캠에 닿는 폭은 {Z_N + W / 2 - NZ0 - NCH_Z:.1f} mm 예요. 묶음이 소매 틈만큼 기울어도 코가 뒤쪽 큰 캠에 닿지 않게, 코 뒤에 {GAP_N:g} mm 를 띄웠어요.",
        "모델은 캠 묶음의 홈을 바꿈 고리로 잡아 네 바퀴마다 큰, 가운데, 작은, 가운데 캠 순서로 저절로 옮겨요. 출력으로는 학생이 손가락으로 묶음을 직접 밀어 옮겨요. "
        "묶음 속 휘는 팔이 소매 홈에 걸려 캠 자리마다 딸깍 멈춰요. 모델처럼 세 혹이 모두 숨은 바탕 원 구간에서만 옮길 수 있어요. "
        "혹이 코 앞에 있으면 더 큰 캠의 계단 면(계단처럼 턱진 면)이 코 뒷면에 막혀 안 밀려요. 혹 가장자리의 낮은 계단은 코 뒤 끝의 비탈(경사로)이 타고 넘어요.",
        "손잡이는 모델에 없어요. 손잡이 팔과 육각 소매는 한 몸이에요. 이 소매는 받침과 한 몸인 지름 10 mm 굴대 위에서 돌아요. 캠 묶음은 이 소매 위를 앞뒤로 미끄러지며 함께 돌아요. "
        f"육각 끼움은 약 {hex_play():.1f}도 헐거워요(꼭 끼지 않고 놀 틈이 있다는 뜻이에요). 그래서 손잡이를 반대로 돌리기 시작할 때 그만큼 헛돌아요. "
        "손잡이 꼬치를 꽂는 돋을은 손잡이 팔 뒤로 길게 내려가 작은 캠 혹 속 구멍에 들어가요. "
        "그래서 손잡이 꼬치가 길게 나와요. 꼬치 끝을 잡는 손가락이 다른 부품에서 12 mm 넘게 떨어져요.",
        "모델의 막대 안내는 구멍 하나예요. 출력으로는 받침 갈비를 지나는 꼬치 하나가 막대 판의 세로 홈 속을 지나 좌우를 잡아요. 앞은 고리가, 뒤는 갈비가 막아요. "
        "막대 길이(눈 가운데에서 아래 끝까지)는 모델과 같은 50 mm 예요.",
    ],
    note="받침은 뒷면을 바닥에 놓고 뽑아요. 캠 묶음은 큰 캠을 바닥에 놓고 뽑아요. 손잡이 팔은 앞면을 바닥에 놓고 소매가 위로 서게 뽑아요. "
         "지렛대는 평평한 앞면을 바닥에 놓고 뽑아요. 밸브 막대는 눕혀서 뽑아요. 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. "
         "캠 묶음 속 딸깍 팔(딸깍 소리 나게 걸리는 얇은 팔)은 일부러 얇게(1.2 mm) 만든 휘는 부분이에요. 부러지지 않게 살살 다뤄요. 소매와 묶음 구멍이 빡빡하면 사포로 살짝 다듬어요. "
         "채움(속을 채우는 정도)은 20퍼센트 이상, 바깥 벽은 3겹으로 해요. 굴대와 지렛대의 코, 핀은 세워 뽑혀서 벽 3겹이 꼭 필요해요.",
)


# ═════════════════ 그림 ═════════════════
C_CAM = (("#fde68a", "#b45309"), ("#bfdbfe", "#1d4ed8"), ("#c7f9cc", "#15803d"))   # 작은·가운데·큰
C_BASE = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
C_ROD = ("#ede9fe", "#6d28d9")
C_CRANK = ("#ccfbf1", "#0f766e")
C_CURVE = ("#b45309", "#1d4ed8", "#15803d")


def base2d():
    return unary_union([base_plan(), rib_plan(), cj_plan(), pj_plan()])


def cam2d(phi, k):
    g = cam_poly_local(k).difference(socket())
    return affinity.translate(affinity.rotate(g, phi, origin=(0, 0)), *S)


def crank2d(phi):
    hx, hy = handle_xy_local()
    g = crank_plan().difference(circ(LIP_HOLE / 2, 48)).difference(K.fit_hole(hx, hy))
    return affinity.translate(affinity.rotate(g, phi, origin=(0, 0)), *S)


def lever2d(psi):
    g = unary_union([plate_plan(), circ(BOSS_R, 96, *Q), root_plan()]).difference(circ(LIP_HOLE / 2, 48, *Q))
    return affinity.rotate(g, psi, origin=Q)


def rod2d(psi):
    x, y = pin_center(psi)
    return affinity.translate(affinity.rotate(rod_plan(), rod_tilt(x, y), origin=(0, 0)), x, y)


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def along_sec(m):
    """캠 축에서 코 쪽으로 뻗은 세로 면에서 자른 모습: 가로 = 앞뒤 z(오른쪽이 앞), 세로 = 캠 축에서 코 쪽으로 잰 거리"""
    t = m.translate((-S[0], -S[1], 0.0)).rotate((0.0, 0.0, -NOSE_DEG)).rotate((-90.0, 0.0, 0.0))
    g = K.D.man_slice(t, 0.0)
    return affinity.affine_transform(g, [0, 1, 1, 0, 0, 0])


def draw_lift_curves(f, x0, y0, w, h, angles, curves, colors, labels):
    """glm 이 짠 함수(150_curves.py 에서 검사 줄만 뺌): 캠 각마다 막대 높이 곡선 여럿"""
    vals = [v for c in curves for v in c]
    ymin, ymax = min(vals), max(vals)

    def px(a):
        return x0 + w * a / 360.0

    def py(v):
        return y0 + h * (ymax - v) / (ymax - ymin)

    f.raw(f'<rect x="{x0:.2f}" y="{y0:.2f}" width="{w:.2f}" height="{h:.2f}" fill="none" stroke="#94a3b8"/>')
    for gy in (y0, y0 + h):
        f.raw(f'<line x1="{x0:.2f}" y1="{gy:.2f}" x2="{x0 + w:.2f}" y2="{gy:.2f}" stroke="#cbd5e1" stroke-dasharray="3 2"/>')
    for deg in range(0, 361, 90):
        f.text(px(deg), y0 + h + 14, f"{deg}도", "s", "middle", px=True)
    f.text(x0 - 4, y0 + 4, f"{ymax:.1f} mm", "s", "end", px=True)
    f.text(x0 - 4, y0 + h + 4, f"{ymin:.1f} mm", "s", "end", px=True)
    for pts, col in zip(curves, colors):
        pts_svg = " ".join(f"{px(a):.2f},{py(v):.2f}" for a, v in zip(angles, pts))
        f.raw(f'<polyline points="{pts_svg}" fill="none" stroke="{col}" stroke-width="2"/>')
    for i, (col, lab) in enumerate(zip(colors, labels)):
        ly = y0 + 14 + 18 * i
        f.raw(f'<line x1="{x0 + w + 10:.2f}" y1="{ly - 4:.2f}" x2="{x0 + w + 28:.2f}" y2="{ly - 4:.2f}" stroke="{col}" stroke-width="2"/>')
        f.text(x0 + w + 34, ly, lab, "s", "start", px=True)


PHI_FIG = round(_CS[2]["a_hi"], 6)    # 그림 자세: 큰 캠 혹이 코를 가장 높이 민 때


def _front(f, phi, k, psi, labels=True):
    f.path(base2d(), C_BASE[0], C_BASE[1], 1.2, 0.9)
    for kk in (2, 1, 0):
        f.path(cam2d(phi, kk), C_CAM[kk][0], C_CAM[kk][1], 1.2 if kk == k else 0.8, 0.9 if kk == k else 0.55)
    f.path(rod2d(psi), C_ROD[0], C_ROD[1], 1.2, 0.85)
    f.path(ring2d(*GD), C_RING[0], C_RING[1], 1.0)
    f.printed(lever2d(psi), 0.9)
    f.path(circ(PIN_D / 2, 64, *pin_center(psi)), "#fdba74", "#b45309", 1.0)
    f.path(circ(RR, 64, *nose_center(psi)), "none", "#b45309", 1.2, 1.0, "3 2")
    f.path(crank2d(phi), C_CRANK[0], C_CRANK[1], 1.2, 0.8)
    f.path(ring2d(*S), C_RING[0], C_RING[1], 1.0)
    f.path(ring2d(*Q), C_RING[0], C_RING[1], 1.0)
    hx, hy = handle_pos(phi)
    f.path(circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy), "#c8a165", "#6b4f2a", 1.0)


def draw():
    out = []
    f = K.Fig(1000, 1240)
    sc = 3.4
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 캠 축에서 코 쪽으로 자른 모습(오른쪽)", "h", "start", px=True)
    oy = 70 + 158.0 * sc
    f.at(120 + 75 * sc, oy, sc)
    f.board(cols=("D", "Q"), rows=(4, 14))
    psi = psi_at(PHI_FIG, 2)
    _front(f, PHI_FIG, 2, psi)
    hx, hy = handle_pos(PHI_FIG)
    f.path(circ(HR, 128, *S), "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.skewer_end(*S, name=S_H, dy=-12.0)
    f.skewer_end(*Q, name=Q_H, dy=-12.0)
    f.skewer_end(*GD, name=GD_H, dy=-9.5)
    f.arc_arrow(S[0], S[1], 40.0, 200, 260)
    nc = nose_center(psi)
    f.label(S[0] - 20.0, S[1] - 16.0, -66, 48, "캠 묶음(큰 캠이 맨 뒤)", "start")
    f.label(nc[0] - 4.0, nc[1] + 2.0, -66, 140, "둥근 코", "start")
    f.label(Q[0] - 20.0, Q[1] + 4.0, 20, 150, "지렛대", "start")
    f.label(GD[0] + PAD_W / 2, 62.0, 26, 52, "밸브 막대", "start")
    f.label(hx - 2.0, hy + 2.0, -66, 120, "손잡이", "start")
    f.label(Q[0] + 6.0, Q[1] - 8.0, 40, 62, "받침", "start")
    # 옆 자름면
    s2 = 3.3
    f.at(690, oy - 30, s2)
    f.text(660, 70, "캠 축에서 코 쪽으로 자른 모습", "t", "start", px=True)
    f.text(660, 88, "(왼쪽이 뒤판, 오른쪽이 앞, 작은 캠 자리)", "s", "start", px=True)
    f.path(box(-K.BOARD_T, -45.0, 0.0, 50.0), "#e8d3b0", "#9a7b4f", 1.0)
    phi0 = (NOSE_DEG + 180.0) % 360.0
    p0 = psi_at(round(phi0, 6), 0)
    for g_ in _slices(along_sec(base_solid())):
        f.path(g_, C_BASE[0], C_BASE[1], 1.0, 0.95)
    st_ = stack_solid(phi0, 0)
    for kk in range(3):
        z0, z1 = cam_z(kk)
        part = st_ ^ _box3(-200, 200, -200, 300, zs(0) + z0 + 0.01, zs(0) + z1 - 0.01)
        for g_ in _slices(along_sec(part)):
            f.path(g_, C_CAM[kk][0], C_CAM[kk][1], 1.0, 0.95)
    for g_ in _slices(along_sec(crank_solid(phi0))):
        f.path(g_, C_CRANK[0], C_CRANK[1], 1.0, 0.95)
    for g_ in _slices(along_sec(lever_solid(p0))):
        f.printed(g_, 0.95)
    f.path(box(-SK_BACK, -K.SKEWER_D / 2, S_SK - SK_BACK, K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0)
    for g_ in _slices(along_sec(s_ring())):
        f.path(g_, C_RING[0], C_RING[1], 1.0)
    for zz, kk in ((zs(1), 1), (zs(2), 2)):
        f.path(box(zz, -RB, zz + ST_LEN, RB + LIFTS[0]), "none", "#64748b", 0.8, 1.0, "3 3")
    f.label(-3.0, -40.0, 4, -44, "뒤판", "start", "s")
    f.label(PT / 2, 9.0, 3, 56, "받침과 굴대", "start", "s")
    f.label(zs(0) + 10.0, RB - 2.0, 16, -30, "작은 캠", "start", "s")
    f.label(zs(0) + 2.0, -RB + 2.0, 6, -38, "큰 캠", "start", "s")
    f.label((NZ0 + NZ1) / 2, RB + RR, 18, 44, "코", "start", "s")
    f.label((LV0 + LV1) / 2, R_EX + 3.0, 34, 40, "지렛대 판", "start", "s")
    f.label((CK0 + CK1) / 2, -12.0, 40, -50, "손잡이 팔과 육각 소매", "start", "s")
    f.label(zs(2) + ST_LEN, 0.0, 44, 12, "점선 = 가운데·큰 캠 자리", "start", "s")
    # 막대 높이 곡선
    yc = oy + 40
    f.text(20, yc - 12, "한 바퀴 동안 밸브 막대 높이(실제 입체로 잼, 가로 = 캠 혹이 오른쪽을 볼 때 0도, 시계 반대로 잰 각)", "t", "start", px=True)
    cur = [curve(k, 2.0) for k in range(3)]
    draw_lift_curves(f, 110, yc + 8, 700, 160, [a for a, _, _ in cur[0]], [[y for _, y, _ in c] for c in cur], list(C_CURVE),
                     [f"{CAM_NAME[k]} {_ST[k]:.1f} mm" for k in range(3)])
    y_note = yc + 8 + 160 + 40
    K.notes(f, y_note, [
        f"막대가 오가는 거리(입체로 잼): 1번 캠(작은 캠) {_ST[0]:.1f} mm, 2번 캠(가운데 캠) {_ST[1]:.1f} mm, 3번 캠(큰 캠) {_ST[2]:.1f} mm. 모델 1.9, 4.75, 7.55 mm.",
        "노랑 = 작은 캠(앞), 파랑 = 가운데 캠, 연두 = 큰 캠(뒤), 초록 = 받침, 주황 빗금 = 지렛대(코·핀 한 몸), 보라 = 밸브 막대, 청록 = 손잡이 팔, 회색 동그라미 = 고리, 갈색 = 꼬치.",
        f"그림은 큰 캠 자리에서 혹이 코를 가장 높이 민 모습이에요. 점선 동그라미 = 손잡이가 도는 길(축에서 {HR:g} mm). 화살표 방향(앞에서 보아 시계 반대)으로 돌려요.",
        f"혹이 코 반대쪽에 있는 동안(한 바퀴에 {_CS[0]['still']:.0f}도쯤) 막대가 맨 아래에 멈춰 있어요. 이때 캠 묶음을 앞뒤로 밀어 딸깍 한 칸씩 옮겨요.",
    ], x=20)
    f.h = y_note + 4 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(1000, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 받침
    s1 = 2.4
    f.text(20, 62, "① 받침 1개 (뒷면이 바닥, 굴대가 위)", "t", "start", px=True)
    f.at(130 + s1 * 45, 90 + s1 * 75, s1)
    g1 = affinity.translate(base2d(), 0.0, -60.0)
    f.path(g1, C_BASE[0], C_BASE[1], 1.1)
    f.path(circ(CJ_D / 2, 64, S[0], S[1] - 60.0), "#bbf7d0", C_BASE[1], 1.1)
    f.path(circ(PJ_D / 2, 64, Q[0], Q[1] - 60.0), "#bbf7d0", C_BASE[1], 1.1)
    f.label(S[0], S[1] - 60.0 - CJ_D / 2, -40, -8, "캠 굴대", "end", "s")
    f.label(Q[0], Q[1] - 60.0 - PJ_D / 2, 60, 12, "지렛대 굴대", "start", "s")
    f.label(GD[0] + 4, GD[1] - 66.0, 40, 2, "갈비", "start", "s")
    f.text(130, 90 + s1 * 75 + 56, f"판 두께 {PT:g}, 두 굴대 지름 {CJ_D:g}(높이 {AXT:g}·{PJT:g}), 갈비 높이 {RIB_D:g}", "s", "start", px=True)
    # ② 캠 묶음
    s2 = 3.6
    x2, y2 = 720, 170
    f.text(x2 - 150, 62, "② 캠 묶음 1개 (큰 캠이 바닥)", "t", "start", px=True)
    f.at(x2, y2, s2)
    for kk in (2, 1, 0):
        f.path(stack_plan(kk), C_CAM[kk][0], C_CAM[kk][1], 1.0)
    f.path(beam_plan(), "#f59e0b", "#b45309", 1.0)
    f.label(-BM_O0 - BM_T, 10.0, -32, -12, "딸깍 팔", "end", "s")
    f.dimension(-RB, -RB - 4, RB + LIFTS[2], -RB - 4, f"큰 캠 {2 * RB + LIFTS[2]:.1f}", (0, 14))
    f.text(x2, y2 + s2 * RB + 52, f"캠 두께 {W:g} 셋(묶음 {ST_LEN:g}), 육각 구멍 폭 {HEX_S:g}, 혹 양정 3.25, 8.25, 13.25", "s", px=True)
    # ③ 손잡이 팔
    s3 = 3.0
    x3, y3 = 120, 500
    f.text(20, 400, "③ 손잡이 팔 1개 (앞면이 바닥, 소매가 위)", "t", "start", px=True)
    f.at(x3, y3, s3)
    hx, hy = handle_xy_local()
    f.path(crank_plan().difference(circ(LIP_HOLE / 2, 48)).difference(K.fit_hole(hx, hy)), C_CRANK[0], C_CRANK[1], 1.0)
    f.path(K.hex_shape(0, 0, HEX_A).difference(circ(BORE_D / 2, 48)), "#99f6e4", C_CRANK[1], 1.0)
    f.dimension(0.0, 14.0, HR, 14.0, f"축에서 손잡이 구멍까지 {HR:g}", (0, -10))
    f.text(x3 + 10, y3 + s3 * HUB_C + 30, f"두께 {CK1 - CK0:.1f}, 소매 길이 {CK0 - SL0:.1f}", "s", "start", px=True)
    # ④ 지렛대
    s4 = 2.6
    f.text(300, 400, "④ 지렛대 1개 (앞면이 바닥, 눈·코·핀·미끄럼 발이 위)", "t", "start", px=True)
    f.at(300 - s4 * (N0[0] - 10.0), 480 + s4 * 120.0, s4)
    f.printed(lever2d(0.0), 0.95)
    f.path(circ(PIN_D / 2, 64, *PIN0), "#fdba74", "#b45309", 1.0)
    f.label(N0[0], N0[1], N0[0] - 6, N0[1] - 22, "둥근 코", "start", "s")
    f.label(*PIN0, PIN0[0] + 4, 82, "핀", "start", "s")
    f.dimension(N0[0], 74.0, Q[0], 74.0, f"코에서 눈까지 {L_ARM:g}", (0, 14))
    # ⑤ 밸브 막대
    s5 = 2.8
    x5, y5 = 920, 450
    f.text(x5 - 120, 400, "⑤ 밸브 막대 1개 (눕혀서)", "t", "start", px=True)
    f.at(x5, y5, s5)
    f.path(rod_plan(), C_ROD[0], C_ROD[1], 1.0)
    f.line(PAD_W / 2 + 5, 0.0, PAD_W / 2 + 5, -M_ROD_L, "dim", True, True)
    f.text(PAD_W / 2 + 7, -M_ROD_L / 2, f"{M_ROD_L:g}", "s", "start")
    # 꼬치 표
    x0, y0 = 20, 760
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 손잡이 팔 끝 돋을 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yb = y0 + 30 + 40 * len(SKEWERS) + 8
    f.text(x0, yb, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(캠 축·지렛대 축·막대 안내). 두꺼운 것: 없음. 더 살 것: 없음.", "t", "start", px=True)
    f.h = yb + 30
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    phi = (NOSE_DEG + 180.0) % 360.0
    psi = psi_at(round(phi, 6), 0)
    bs = base2d()
    cams = [cam2d(phi, 2), cam2d(phi, 1), cam2d(phi, 0)]
    ck = crank2d(phi)
    lv = lever2d(psi)
    lv_free = lever2d(psi)
    rd = rod2d(psi)
    hx, hy = handle_pos(phi)
    hand = circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy)
    rg = [ring2d(*S)]
    st_title = "캠 축 꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board"), ("받침 판", PT, "old")]
    allsk = [S_H, Q_H, GD_H]
    steps = [
        dict(cap=GUIDE_CAP0, text=[(-20.0, 120.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침을 대고 꼬치 셋을 {S_H}, {Q_H}, {GD_H} 에 꼭 끼워요.", new=[bs], sk=allsk),
        dict(cap="캠 묶음을 손잡이 팔 소매에 끼워 첫 딸깍에서 멈춰요.", new=cams, old=[bs], sk_old=allsk,
             stack=[("캠 묶음", ST_LEN, "new"), ("", CK0 - SL0 - ST_LEN, "gap"), ("손잡이 팔", CK1 - CK0, "old")], stack_title="소매 옆모습(소매 끝이 왼쪽)"),
        dict(cap=f"손잡이 팔과 묶음을 큰 굴대에 끼우고 {S_H} 에 멈춤 고리.", new=[ck] + rg, old=[bs] + cams, sk_old=allsk,
             stack=base_stack + [("", SL0 - PT, "gap"), ("캠 묶음", ST_LEN, "old"), ("", CK0 - SL0 - ST_LEN, "gap"), ("손잡이 팔", CK1 - CK0, "new"),
                                 ("", RING_GAP, "gap"), ("고리", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"밸브 막대 홈을 {GD_H} 꼬치에 끼우고 멈춤 고리.", new=[rd, ring2d(*GD)], old=[bs] + cams + [ck] + rg, sk_old=allsk),
        dict(cap=f"혹을 왼쪽 아래로. 지렛대를 {Q_H} 굴대에, 핀은 막대 눈에. 멈춤 고리.", new=[lv_free, ring2d(*Q)], old=[bs] + cams + [ck, rd, ring2d(*GD)] + rg, sk_old=allsk),
        dict(cap=f"{H_SK} mm 손잡이 꼬치를 손잡이 팔 끝에 꽂아요.", new=[hand], old=[bs] + cams + [ck, lv, rd, ring2d(*GD), ring2d(*Q)] + rg, sk_old=allsk),
        dict(cap="세우고 돌려요. 막대가 멈춘 동안 묶음을 밀어 캠을 바꿔요.", old=[bs] + cams + [ck, lv, rd, hand, ring2d(*GD), ring2d(*Q)] + rg, sk_old=allsk,
             spin=[(S[0], S[1], 40.0, 200, 260)], arrows=[(GD[0] + 9, 92.0, GD[0] + 9, 100.0), (GD[0] + 13, 100.0, GD[0] + 13, 92.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "Q"), rows=(4, 14), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 그림은 무대를 세운 모습으로 그렸어요."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    phi = (NOSE_DEG + 180.0) % 360.0
    psi = psi_at(round(phi, 6), 0)
    St = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-30, el=16, zoom=1.6),
        steps=[
            dict(text=St[0], add=[]),
            dict(text=St[1], add=[dict(kind="print", file="150-base.stl", solid=base_solid()),
                                  dict(kind="skewer", len=S_SK, at=S_H, solid=s_skewer()), dict(kind="skewer", len=Q_SK, at=Q_H, solid=q_skewer()),
                                  dict(kind="skewer", len=GD_SK, at=GD_H, solid=gd_skewer())]),
            dict(text=St[2], add=[dict(kind="print", file="150-cams.stl", solid=stack_solid(phi, 0))]),
            dict(text=St[3], add=[dict(kind="print", file="150-crank.stl", solid=crank_solid(phi)), dict(kind="ring", t=2, solid=s_ring())]),
            dict(text=St[4], add=[dict(kind="print", file="150-rod.stl", solid=rod_solid(psi)), dict(kind="ring", t=2, solid=gd_ring())]),
            dict(text=St[5], add=[dict(kind="print", file="150-lever.stl", solid=_rot3(lever_rigid(), psi, Q)),
                                  dict(kind="ring", t=2, solid=q_ring())]),
            dict(text=St[6], add=[dict(kind="skewer", len=H_SK, solid=handle_solid(phi))]),
            dict(text=St[7], add=[]),
        ])
