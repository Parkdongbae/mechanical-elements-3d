# 137 팽창 편심(프랑스식)(구멍판 방식) — 크랭크 축에 고정된 편심 원판이 돌며, 원판을 위·아래에서 감싼 갈라진 흔들 팔(포크)을 오른쪽 축 둘레로 흔들고,
# 팔 아래 끝 핀에 매단 밸브 막대가 위아래로 오간다.
# 3D 모델 src/mm507/models/m137.ts, 키트 src/mm507/kit/k137.ts(K137·rock137·eccentric137·forkArm137·valveRod137), 설계표 docs/mm507-sheets/137.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것(설계표 9번의 풀이 그대로): 판화의 물결 테는 손그림의 편심 원판으로 읽는다(테 반지름 17 = 0.34, 테 중심이 축에서 2.5 = 0.05 어긋남).
#   팔의 두 끝은 축의 같은 세로줄 위·아래에서 편심을 위아래로 문다. 팔 오른쪽 끝의 눈이 축과 같은 높이에서 흔들리고,
#   밸브 막대는 아래 끝 핀(모델의 아래 굴른 핀 자리, 축에서 19.84 = 0.397 아래)에 걸려 축의 세로줄을 따라 오간다(행정 5 = 0.1), 반시계 회전.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 축 H9(모델 x −27.5 → −30), 흔들 팔 축 O9(43.5 → 40): 두 축 사이 70(모델 71). 두 축 모두 받침과 한 몸인 출력 굴대(지름 12) 위에서 돈다.
#   · 굴른(작은 바퀴) 대신 팔과 한 몸인 평평한 두 턱(검토에서 바꿈): 둥근 끝 둘은 굳은 팔에서 어긋남 0.31 이 생겨 틈이 0.6~0.9 이었고
#     눕히면 거꾸로 돌릴 때 많이 헛돌았다. 평행한 두 면은 폭이 늘 지름이라 틈 0.3(한쪽 0.15)이 한 바퀴 내내 같다. 막대 높이는 모델 식과 0.08 mm 안.
#   · 편심 + 허브 + 육각 돌기가 한 몸, 손잡이 팔은 육각 구멍으로 물린 따로 부품(한 몸으로는 받침 없이 못 뽑아서).
#   · 밸브 막대 안내는 모델의 두 뺨 대신 받침 갈비를 지나는 H4 꼬치 하나가 막대의 세로 홈을 지나고, 앞은 고리 하나, 뒤는 갈비(검토에서 꼬치 둘·고리 둘을 하나씩으로).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 137
NAME = "팽창 편심(프랑스식)"
MODEL = "m137"

# ═════════════════ 모델 값 → 치수(모델 × 50) ═════════════════
R = 0.34 * K.UNIT                  # 편심 테 반지름 17
EC = 0.05 * K.UNIT                 # 편심량 2.5(테 중심이 축에서 어긋난 거리)
RT = 0.06 * K.UNIT                 # 위 코 반지름 3(맞물림)
YT = math.sqrt((R + RT) ** 2 - EC ** 2)   # 코 중심이 축에서 떨어진 세로 거리 19.84(모델 0.397)
RI, RO = 0.45 * K.UNIT, 0.67 * K.UNIT     # C 띠 안·바깥 반지름 22.5·33.5(축 중심, 모델 31.5 — 손 힘에 버티게 띠를 2 mm 굵게)
ARM_HH = 0.115 * K.UNIT            # 오른쪽 팔 반높이 5.75
M_ROD_MODEL = 0.66 * K.UNIT        # 모델 밸브 막대 길이 33(눈 중심에서 아래 끝까지)
M_STROKE = 0.1 * K.UNIT            # 모델 행정 5
M_AX = (-0.55 * K.UNIT, 2.0 * K.UNIT)     # (−27.5, 100)
M_PV = (0.87 * K.UNIT, 2.0 * K.UNIT)      # (43.5, 100)
PHI_FIG = -49.0                    # 그림 자세(모델 t = 1, 판화 자세: 편심 −49도)

AX_H, PV_H = "H9", "O9"
AX = K.hole(AX_H)                  # (−30, 100) 편심 축
PV = K.hole(PV_H)                  # (40, 100) 흔들 팔 축
ARM_L = math.hypot(PV[0] - AX[0], YT)     # 팔 축에서 코 중심까지 72.76
T0 = (AX[0], AX[1] + YT)           # 모델의 위 굴른 중심(쉬는 자세, 원본 식 대조용)
B0 = (AX[0], AX[1] - YT)           # 모델의 아래 굴른 중심 = 핀 중심


def _rot(p, deg, c):
    t = math.radians(deg)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(t) - y * math.sin(t), c[1] + x * math.sin(t) + y * math.cos(t))


def model_pose(phi_deg, ax=AX, pv=PV):
    """원본 rock137 과 같은 식(원 교점): 테 중심 E, 위 코가 테에 얹힌 팔 기울기 psi(도, 반시계 +)"""
    E = (ax[0] + EC * math.cos(math.radians(phi_deg)), ax[1] + EC * math.sin(math.radians(phi_deg)))
    d = math.hypot(E[0] - pv[0], E[1] - pv[1])
    r1, r2 = math.hypot(T0[0] - pv[0], T0[1] - pv[1]), R + RT
    a = (d * d + r1 * r1 - r2 * r2) / (2 * d)
    h = math.sqrt(max(0.0, r1 * r1 - a * a))
    ux, uy = (E[0] - pv[0]) / d, (E[1] - pv[1]) / d
    bx, by = pv[0] + a * ux, pv[1] + a * uy
    cands = [(bx - uy * h, by + ux * h), (bx + uy * h, by - ux * h)]
    T = max(cands, key=lambda p: p[1])
    psi = math.degrees(math.atan2(T[1] - pv[1], T[0] - pv[0]) - math.atan2(T0[1] - pv[1], T0[0] - pv[0]))
    return E, psi


def _bottom_misfit():
    """위 코가 맞물렸을 때 아래 코(같은 반지름이라면)가 테에 파고드는 가장 큰 깊이(원본 설계표 9번의 0.0063 = 0.31)"""
    worst = 0.0
    for k in range(1440):
        E, psi = model_pose(0.25 * k)
        b = _rot(B0, psi, PV)
        worst = max(worst, (R + RT) - math.hypot(b[0] - E[0], b[1] - E[1]))
    return worst


MISFIT = _bottom_misfit()          # 0.314 — 둥근 코 둘이면 피할 수 없는 어긋남(편심량² ÷ 코 중심 거리 = 6.25 ÷ 19.84)
# 검토에서 고침: 둥근 코 둘은 어디에 두든 테 중심이 옆으로 비킬 때(±2.5) 두 접점이 지름 위에서 벗어나 어긋남이
# 편심량² ÷ 2 × (1/(테+위 코) + 1/(테+아래 코)) 만큼 생긴다(코 반지름이 클수록 줄고, 평평하면 0).
# 그래서 두 코를 평평한 턱으로 바꿨다: 평행한 두 면 사이의 원은 어느 자세에서도 폭이 지름 그대로라 틈을 늘 같게 작게 할 수 있다.
GAP = 0.30                         # 두 턱 사이 폭 − 테 지름(가운데에 두면 한쪽 0.15)
JAW_HW = 5.0                       # 턱 면 반폭(접점이 면을 따라 ±2.5 움직임)
JAW_CR = 1.5                       # 턱 면 모서리 둥글기
YJ = R + GAP / 2                   # 축 높이에서 턱 면까지 17.15
JT = (AX[0], AX[1] + YJ)           # 위 턱 면 가운데(쉬는 자세)
JB = (AX[0], AX[1] - YJ)           # 아래 턱 면 가운데

# ── 앞뒤(d) 쌓기 ──
PT = 3.0                           # 받침 판 두께(d 0~3)
C0 = PT + 0.4                      # 편심·팔 뒷면 3.4
C1 = C0 + 7.5                      # 편심 원판 앞면 10.9
F1 = C0 + 8.0                      # 팔 앞면 11.4(편심보다 0.5 앞 — 핀 뿌리가 편심 앞면 위를 지나게)
FT = F1 - C0                       # 팔 두께 8
DC = (C0 + C1) / 2                 # 턱과 테가 닿는 높이의 가운데
HUB_R = 10.0                       # 편심 허브 반지름(밸브 막대 눈을 피함)
CHAMF = 0.4                        # 편심 테 바닥 쪽 모서리 계단(첫 층이 퍼져도 턱에 안 걸리게)
ROD0, ROD1 = F1 + 0.4, F1 + 3.4    # 밸브 막대 d 11.8~14.8(두께 3)
HX0 = ROD1 + 2.2                   # 허브 끝 = 육각 돌기 뒤 17.0(손잡이 팔이 핀 끝 앞 2.3: 팔이 굴대 위에서 기울어 핀 끝이 1.8 앞으로 와도 안 닿게)
HX1 = HX0 + 3.7                    # 육각 돌기 앞 20.7
HEX_A = 17.0                       # 육각 돌기 마주 보는 변 사이
CJ_D = 12.0                        # 편심 굴대(받침 한 몸) 지름
BORE_D = CJ_D + 0.4                # 편심 굴대 구멍(한쪽 0.2)
CJ_TIP = HX1 - 0.3                 # 편심 굴대 끝 21.1
PJ_D = 12.0                        # 팔 굴대 지름
PB_D = PJ_D + 0.4                  # 팔 굴대 구멍
BOSS_R = 9.2                       # 팔 눈 보스 반지름
BOSS1 = C0 + 16.0 + 2.0            # 팔 눈 보스 앞 21.4(굴대 구멍 길이 16 + 막음 2: 팔 끝이 앞뒤로 덜 기울게)
LIP = 2.0                          # 팔 눈 앞 막음
PJ_TIP = BOSS1 - LIP - 0.3         # 팔 굴대 끝 19.1
LIP_HOLE = K.SKEWER_D + 1.0        # 막음의 꼬치 구멍(헐겁게)
PIN_D = 6.0                        # 팔 아래 끝 핀(팔 한 몸, 세워 뽑음)
PIN_TIP = ROD1 + 0.2               # 핀 끝 15.0(막대 눈 앞면보다 0.2 앞)
EYE_BORE = PIN_D + 0.4             # 막대 눈 구멍(한쪽 0.2)
EYE_PLAY = (EYE_BORE - PIN_D) / 2  # 막대가 핀에서 노는 양 한쪽 0.2
EYE_R = EYE_BORE / 2 + 2.5         # 눈 바깥 반지름 5.7
ROD_W = 6.0                        # 막대 목 폭
GD_H = "H4"                        # 밸브 막대 안내 꼬치(막대 판의 세로 홈을 지남)
GD = K.hole(GD_H)                  # (−30, 50)
GUIDE_C = 0.6                      # 세로 홈과 안내 꼬치 사이 한쪽 틈(핀이 옆으로 ±0.75 움직이면 막대가 살짝 기울어 따라감)
SLOT_GW = K.SKEWER_D + 2 * GUIDE_C # 세로 홈 폭
PAD_W = SLOT_GW + 2 * 2.5          # 막대 판 폭(홈 양쪽 살 2.5)
M_ROD_L = 45.0                     # 출력 막대 길이(눈 중심에서 아래 끝까지 — 안내 홈을 넣으려고 모델 33 보다 길게)
PAD_TOP = -12.0                    # 넓은 판 위 끝(눈 중심 기준)
SLOT_W, SLOT_L = 2.5, 6.0          # 막대 아래 끝의 갈라진 홈(판화의 텅)
RIB = (GD[0] - 6.0, 36.0, GD[0] + 6.0, 58.0)   # 받침 뒤 갈비(막대 뒤 막음, 안내 꼬치가 지남): x0, y0, x1, y1
RIB_D = ROD0 - 0.2                 # 갈비 앞면 11.6(막대 뒤에서 0.2)
CK0 = HX0 + 0.3                    # 손잡이 팔 뒷면 17.3
CK_CAP = HX1 + 0.3                 # 손잡이 팔 육각 구멍 끝 = 막음 뒷면 21.0
CK1 = CK_CAP + 2.0                 # 손잡이 팔 앞면 23.0
HUB_C = 12.2                       # 손잡이 팔 가운데 둥근 판
CW = 10.0                          # 손잡이 팔 폭
HR = 20.0                          # 손잡이 꼬치가 축에서 떨어진 거리
HB_R = K.FIT_D / 2 + 2.8           # 손잡이 꼬치 둘레 돋을 반지름
HB1 = CK1 + 6.0                    # 돋을 앞 29.0
HF0 = CK0 + 2.0                    # 손잡이 구멍 바닥 19.3
CR_DEG = 180.0                     # 손잡이 팔 방향(편심 원판에서 테가 덜 나온 쪽)
RING_T = 2.0
RING_GAP = 0.2

# ── 꼬치 ──
SK_BACK = K.BOARD_T + 2.0
AX_SK, PV_SK, GD_SK, H_SK = 40, 40, 30, 40
AX_RING = CK1 + RING_GAP           # 손잡이 팔 앞 고리
PV_RING = BOSS1 + RING_GAP         # 팔 눈 앞 고리
GD_RING = ROD1 + RING_GAP          # 안내 꼬치 고리(막대 앞 막음)
HANDLE_TIP = HF0 + H_SK            # 59.3
FINGER_D, FINGER_LEN = 16.0, 15.0
HAND_N = 10.0

SKEWERS = [
    dict(len=H_SK, count=1, use="손잡이(손잡이 팔 끝 돋을 구멍에 꽂아요)", at=[]),
    dict(len=AX_SK, count=1, use="편심 축(편심 굴대 속을 지나 뒤판에 꽂히고, 손잡이 팔 앞 고리를 받쳐요)", at=[AX_H]),
    dict(len=PV_SK, count=1, use="흔들 팔 축(팔 굴대 속을 지나 뒤판에 꽂히고, 팔 앞 고리를 받쳐요)", at=[PV_H]),
    dict(len=GD_SK, count=1, use="밸브 막대 안내(받침 갈비를 지나 뒤판에 꽂히고, 막대 판의 세로 홈이 이 꼬치를 따라 오르내려요)", at=[GD_H]),
]
RINGS = {2: 3, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
SK_LIMIT = 35.0
E_BAMBOO, E_PLA = 15000.0, 2000.0


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, max(8, n // 4))


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _rot3(m, deg, c):
    """입체를 점 c=(x, y) 둘레로 deg 도(반시계) 돌림"""
    return m.translate((-c[0], -c[1], 0.0)).rotate((0, 0, deg)).translate((c[0], c[1], 0.0))


# ═════════════════ 받침(조립 좌표, 뒷면 d = 0 이 출력판) ═════════════════
def base_plan():
    g = unary_union([circ(11.0, 96, *AX), circ(11.0, 96, *PV), box(AX[0], AX[1] - 7.0, PV[0], AX[1] + 7.0),
                     box(AX[0] - 7.0, RIB[1], AX[0] + 7.0, AX[1]), box(*RIB)])
    holes = unary_union([K.fit_hole(*AX), K.fit_hole(*PV), K.fit_hole(*GD)])
    return g.difference(holes)


def rib_plan():
    return box(*RIB).difference(K.fit_hole(*GD))


def cj_plan():
    return circ(CJ_D / 2, 96, *AX).difference(K.fit_hole(*AX))


def pj_plan():
    return circ(PJ_D / 2, 96, *PV).difference(K.fit_hole(*PV))


@lru_cache(None)
def base_solid():
    return (K.prism(base_plan(), 0.0, PT) + K.prism(rib_plan(), PT - 0.01, RIB_D)
            + K.prism(cj_plan(), PT - 0.01, CJ_TIP) + K.prism(pj_plan(), PT - 0.01, PJ_TIP))


def base_print():
    return base_solid()


# ═════════════════ 편심(원점 = 축, 로컬 +x 가 테 중심 쪽) ═════════════════
def disc_plan():
    return circ(R, 192, EC, 0.0).difference(circ(BORE_D / 2, 96))


@lru_cache(None)
def cam_local():
    bore = circ(BORE_D / 2, 96)
    disc = (K.prism(circ(R - CHAMF, 192, EC, 0.0).difference(bore), C0, C0 + CHAMF + 0.01)
            + K.prism(circ(R, 192, EC, 0.0).difference(bore), C0 + CHAMF, C1))
    hub = K.prism(circ(HUB_R, 96).difference(bore), C0, HX0)
    hexb = K.prism(K.hex_shape(0, 0, HEX_A).difference(bore), HX0 - 0.01, HX1)
    return disc + hub + hexb


def cam_solid(phi, ox=0.0, oy=0.0, dd=0.0):
    return cam_local().rotate((0, 0, phi)).translate((AX[0] + ox, AX[1] + oy, dd))


def cam_print():
    return cam_local().translate((0.0, 0.0, -C0))


# ═════════════════ 손잡이 팔(원점 = 축, 편심과 함께 돈다) ═════════════════
def crank_plan():
    a = math.radians(CR_DEG)
    hx, hy = HR * math.cos(a), HR * math.sin(a)
    return unary_union([circ(HUB_C, 96), LineString([(0, 0), (hx, hy)]).buffer(CW / 2, 32), circ(HB_R + 0.5, 64, hx, hy)])


def handle_xy_local():
    a = math.radians(CR_DEG)
    return HR * math.cos(a), HR * math.sin(a)


@lru_cache(None)
def crank_local():
    hx, hy = handle_xy_local()
    body = K.prism(crank_plan(), CK0, CK1)
    boss = K.prism(circ(HB_R, 64, hx, hy), CK1 - 0.01, HB1)
    sock = K.prism(K.hex_shape(0, 0, HEX_A + 0.4), CK0 - 1.0, CK_CAP)
    cap_hole = K.prism(circ(LIP_HOLE / 2, 48), CK_CAP - 0.5, CK1 + 1.0)
    hole = K.prism(K.fit_hole(hx, hy), HF0, HB1 + 1.0)
    return body + boss - sock - cap_hole - hole


def crank_solid(phi, ox=0.0, oy=0.0, dd=0.0):
    return crank_local().rotate((0, 0, phi)).translate((AX[0] + ox, AX[1] + oy, dd))


def crank_print():
    return crank_local().translate((0.0, 0.0, -CK0))


def handle_local():
    hx, hy = handle_xy_local()
    return _sk(hx, hy, HF0, HANDLE_TIP)


def handle_solid(phi, ox=0.0, oy=0.0):
    return handle_local().rotate((0, 0, phi)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def handle_pos(phi):
    hx, hy = handle_xy_local()
    t = math.radians(phi)
    return AX[0] + hx * math.cos(t) - hy * math.sin(t), AX[1] + hx * math.sin(t) + hy * math.cos(t)


# ═════════════════ 갈라진 흔들 팔(조립 좌표 쉬는 자세, psi 만큼 팔 축 둘레로 돎) ═════════════════
def band_plan():
    pts = [(AX[0] + RO * math.cos(math.radians(a)), AX[1] + RO * math.sin(math.radians(a))) for a in np.linspace(-97, 97, 98)]
    pts += [(AX[0] + RI * math.cos(math.radians(a)), AX[1] + RI * math.sin(math.radians(a))) for a in np.linspace(97, -97, 98)]
    return Polygon(pts)


def jaw_plan(top):
    """평평한 턱(glm 이 짠 jaw_plan 을 줄여 씀): 면은 축 높이에서 YJ 떨어진 가로 선, 면 쪽 두 모서리만 둥글게, 반대쪽은 C 띠에 묻힘"""
    face = AX[1] + YJ if top else AX[1] - YJ
    sg = 1.0 if top else -1.0
    far = AX[1] + sg * (RI + 1.0)
    inner = face + sg * JAW_CR
    x0, x1 = AX[0] - JAW_HW, AX[0] + JAW_HW
    parts = [box(x0, min(inner, far), x1, max(inner, far)), box(x0 + JAW_CR, min(face, inner), x1 - JAW_CR, max(face, inner)),
             circ(JAW_CR, 32, x0 + JAW_CR, inner), circ(JAW_CR, 32, x1 - JAW_CR, inner)]
    return unary_union(parts)


def fork_plan():
    arm = box(AX[0] + 25.0, PV[1] - ARM_HH, PV[0], PV[1] + ARM_HH)
    g = unary_union([band_plan(), jaw_plan(True), jaw_plan(False), arm, circ(BOSS_R + 0.5, 96, *PV)])
    return g.difference(circ(PB_D / 2, 96, *PV))


@lru_cache(None)
def fork_local():
    plate = K.prism(fork_plan(), C0, F1)
    boss = K.prism(circ(BOSS_R, 96, *PV).difference(circ(PB_D / 2, 96, *PV)), F1 - 0.01, BOSS1 - LIP)
    lip = K.prism(circ(BOSS_R, 96, *PV).difference(circ(LIP_HOLE / 2, 48, *PV)), BOSS1 - LIP - 0.01, BOSS1)
    pin = K.prism(circ(PIN_D / 2, 96, *B0), F1 - 0.01, PIN_TIP)
    return plate + boss + lip + pin


def fork_solid(psi, fx=0.0, fy=0.0, dd=0.0):
    return _rot3(fork_local(), psi, PV).translate((fx, fy, dd))


def fork_print():
    return fork_local().translate((0.0, 0.0, -C0))


def pin_center(psi, fx=0.0, fy=0.0):
    p = _rot(B0, psi, PV)
    return p[0] + fx, p[1] + fy


# ═════════════════ 밸브 막대(원점 = 눈 중심, 매달린 채 세로) ═════════════════
def pad_w():
    return PAD_W


SWING = 2.7 + EYE_PLAY + 0.2       # 막대 눈이 가운데 높이에서 오르내리는 가장 큰 양(행정 반 + 눈 놀음 + 팔 놀음)
SLOT_Y0 = GD[1] - (B0[1] + SWING) - K.SKEWER_D / 2 - 0.6     # 세로 홈 아래 끝(눈 중심 기준)
SLOT_Y1 = GD[1] - (B0[1] - SWING) + K.SKEWER_D / 2 + 0.6     # 세로 홈 위 끝


def rod_plan():
    """밸브 막대(glm 이 짠 slotted_rod_plan 과 같은 짜임): 눈 + 목 + 넓은 판, 눈 구멍·안내 꼬치가 지나는 세로 홈·아래 끝 텅 홈"""
    g = unary_union([circ(EYE_R, 96), box(-ROD_W / 2, PAD_TOP - 1.0, ROD_W / 2, 0.0), box(-PAD_W / 2, -M_ROD_L, PAD_W / 2, PAD_TOP)])
    slot = LineString([(0.0, SLOT_Y0 + SLOT_GW / 2), (0.0, SLOT_Y1 - SLOT_GW / 2)]).buffer(SLOT_GW / 2, 32)
    tang = box(-SLOT_W / 2, -M_ROD_L - 1.0, SLOT_W / 2, -M_ROD_L + SLOT_L)
    return g.difference(circ(EYE_BORE / 2, 96)).difference(slot).difference(tang)


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), ROD0, ROD1)


def rod_xy(psi, fx=0.0, fy=0.0):
    """막대 눈 중심(기본: 눈 구멍 가운데에 핀)"""
    return pin_center(psi, fx, fy)


def rod_tilt(x, y):
    """막대가 눈(x, y)에 매달린 채 세로 홈이 안내 꼬치를 따라가며 기우는 각(도, 반시계 +): 눈에서 꼬치 쪽을 향함"""
    return math.degrees(math.atan2(GD[0] - x, y - GD[1]))


def rod_solid(psi, fx=0.0, fy=0.0, dy=0.0, dx=0.0, dd=0.0):
    x, y = rod_xy(psi, fx, fy)
    return rod_local().rotate((0, 0, rod_tilt(x + dx, y + dy))).translate((x + dx, y + dy, dd))


def rod_print():
    return rod_local().translate((0.0, 0.0, -ROD0))


PARTS = [
    dict(file="137-base.stl", label="받침(뒤판에 붙는 판 + 편심 굴대 + 팔 굴대 + 막대 뒤 갈비, 한 몸)", count=1, make=base_print,
         pose="뒤판에 닿는 평평한 면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥)는 필요 없어요)"),
    dict(file="137-eccentric.stl", label="편심(축에서 어긋난 둥근 판 + 허브 + 육각 돌기, 한 몸)", count=1, make=cam_print,
         pose="둥근 판을 바닥에 놓고 육각 돌기가 위로 오게 뽑아요(서포트 없어요)"),
    dict(file="137-fork.stl", label="갈라진 흔들 팔(C 모양 띠 + 위·아래 턱 + 오른쪽 눈 + 아래 핀, 한 몸)", count=1, make=fork_print,
         pose="평평한 뒷면을 바닥에 놓고 눈 보스(눈 둘레의 두툼한 테)와 핀이 위로 서게 뽑아요(서포트 없어요)"),
    dict(file="137-rod.stl", label="밸브 막대(위 눈 + 세로 홈이 난 넓은 아래 판)", count=1, make=rod_print, pose="눕혀서 뽑아요(서포트 없어요)"),
    dict(file="137-crank.stl", label="손잡이 팔(육각 구멍 + 손잡이 돋을, 곧 꼬치 구멍이 난 볼록한 곳)", count=1, make=crank_print,
         pose="육각 구멍이 뚫린 뒷면을 바닥에 놓고 돋을이 위로 오게 뽑아요(서포트 없어요)"),
]


# ═════════════════ 무대·꼬치·고리 ═════════════════
def ax_skewer():
    return _sk(AX[0], AX[1], -SK_BACK, AX_SK - SK_BACK)


def pv_skewer():
    return _sk(PV[0], PV[1], -SK_BACK, PV_SK - SK_BACK)


def gd_skewer():
    return _sk(GD[0], GD[1], -SK_BACK, GD_SK - SK_BACK)


def ax_ring():
    return _ring(AX[0], AX[1], AX_RING)


def pv_ring():
    return _ring(PV[0], PV[1], PV_RING)


def gd_ring():
    return _ring(GD[0], GD[1], GD_RING)


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "받침": base_solid(), "편심 축 꼬치": ax_skewer(), "팔 축 꼬치": pv_skewer(),
          "손잡이 팔 앞 고리": ax_ring(), "팔 앞 고리": pv_ring()}
    st["안내 꼬치"] = gd_skewer()
    st["안내 고리"] = gd_ring()
    return st


# ═════════════════ 움직임(실제 입체를 잘라 얻은 단면으로 잼) ═════════════════
@lru_cache(None)
def cam_section():
    g = max(_slices(K.D.man_slice(cam_local(), DC)), key=lambda p: p.area)
    return Polygon(g.exterior)


@lru_cache(None)
def fork_section():
    return unary_union(_slices(K.D.man_slice(fork_local(), DC)))


@lru_cache(None)
def nose_section(top):
    s = fork_section()
    if top:
        return s.intersection(box(AX[0] - 9.0, AX[1] + 8.0, AX[0] + 9.0, AX[1] + RI + 4.0))
    return s.intersection(box(AX[0] - 9.0, AX[1] - RI - 4.0, AX[0] + 9.0, AX[1] - 8.0))


def cam_poly(phi, ox=0.0, oy=0.0):
    return affinity.translate(affinity.rotate(cam_section(), phi, origin=(0, 0)), AX[0] + ox, AX[1] + oy)


def nose_poly(top, psi, fx=0.0, fy=0.0):
    return affinity.translate(affinity.rotate(nose_section(top), psi, origin=PV), fx, fy)


def _limit(top, phi, ox, oy, fx, fy):
    cp = cam_poly(phi, ox, oy)
    lo, hi = -8.0, 8.0                 # 위 코: lo 는 떠 있고 hi 는 파고듦 / 아래 코: 반대
    for _ in range(34):
        mid = (lo + hi) / 2
        hit = nose_poly(top, mid, fx, fy).intersects(cp)
        if top:
            lo, hi = (lo, mid) if hit else (mid, hi)
        else:
            lo, hi = (mid, hi) if hit else (lo, mid)
    return lo if top else hi


@lru_cache(None)
def psi_top(phi, ox=0.0, oy=0.0, fx=0.0, fy=0.0):
    """위 코가 편심 테에 얹힌 팔 기울기(도): 이보다 크면(왼쪽이 더 내려가면) 위 코가 테에 파고듦"""
    return _limit(True, round(phi, 6), ox, oy, fx, fy)


@lru_cache(None)
def psi_bot(phi, ox=0.0, oy=0.0, fx=0.0, fy=0.0):
    """아래 코가 테 밑에 닿는 팔 기울기(도): 이보다 작으면 아래 코가 파고듦"""
    return _limit(False, round(phi, 6), ox, oy, fx, fy)


def psi_mid(phi, ox=0.0, oy=0.0, fx=0.0, fy=0.0):
    """두 턱 사이 가운데 자세(무게 없이 따지는 기본 자세)"""
    return (psi_top(phi, ox, oy, fx, fy) + psi_bot(phi, ox, oy, fx, fy)) / 2


def rod_curve(step=1.0):
    """편심 각마다 막대 눈 높이(턱 사이 가운데 자세)"""
    n = int(round(360.0 / step))
    return [(k * step, rod_xy(psi_mid(k * step))[1]) for k in range(n)]


CAM_PLAY = (BORE_D - CJ_D) / 2     # 편심이 굴대 위에서 노는 양 0.2
FORK_PLAY = (PB_D - PJ_D) / 2      # 팔이 굴대 위에서 노는 양 0.2


@lru_cache(None)
def curve_stats(step=0.5):
    """한 바퀴 동안 막대 자리(실제 입체 단면으로 잰 두 턱 한계의 가운데)와 사인 곡선 맞춤"""
    cur = rod_curve(step)
    ang = np.array([a for a, _ in cur])
    ys = np.array([y for _, y in cur])
    hi, lo = float(ys.max()), float(ys.min())
    v = (np.roll(ys, -1) - np.roll(ys, 1)) / (2 * step)          # mm/도
    k_fast = int(np.argmax(np.abs(v)))
    mid = (hi + lo) / 2
    cross = [ang[i] for i in range(len(ys)) if (ys[i] - mid) * (ys[(i + 1) % len(ys)] - mid) <= 0]
    th = np.radians(ang)
    A = np.c_[np.sin(th), np.cos(th), np.ones_like(th)]
    coef, *_ = np.linalg.lstsq(A, ys, rcond=None)
    resid = float(np.abs(A @ coef - ys).max())
    near = float(np.sum(ys >= hi - 0.05 * (hi - lo))) * step      # 맨 위에서 행정의 20분의 1 안에 머무는 각(사인 곡선이면 약 52도)
    return dict(hi=hi, lo=lo, stroke=hi - lo, step=step, vmax=float(abs(v[k_fast])), a_fast=float(ang[k_fast]),
                a_hi=float(ang[int(np.argmax(ys))]), a_lo=float(ang[int(np.argmin(ys))]), cross=cross, resid=resid, near=near,
                amp=float(math.hypot(coef[0], coef[1])))


def pin_limits(c, play=True):
    """눕힌 무대(무게 없음)에서 편심 각 c 일 때 핀 높이가 있을 수 있는 아래·위 한계.
    위 턱이 닿으면(편심이 위 턱을 밀어 올림) 편심은 굴대 위에서 아래로, 팔은 위로 쏠리고, 아래 턱이면 반대.
    팔이 쏠린 만큼 핀도 함께 옮겨 셈(핀은 실제로 팔과 함께 움직임)"""
    cp = CAM_PLAY if play else 0.0
    fp = FORK_PLAY if play else 0.0
    lo = pin_center(psi_top(c, 0.0, -cp, 0.0, fp), 0.0, fp)[1]
    hi = pin_center(psi_bot(c, 0.0, cp, 0.0, -fp), 0.0, -fp)[1]
    return lo, hi


def flat_sim(direction=1, revs=2, step=1.0, play=True, start=0.0, eye=True):
    """눕힌 무대: 팔은 턱이 밀릴 때만, 막대는 핀이 눈 구멍 벽을 밀 때만 움직임. [(편심 각, 핀 높이, 막대 눈 높이)]"""
    n = int(round(360.0 * revs / step))
    pin, rod, out = None, None, []
    for k in range(n + 1):
        c = (start + direction * step * k) % 360.0
        lo, hi = pin_limits(c, play)
        pin = (lo + hi) / 2 if pin is None else min(max(pin, lo), hi)
        ep = EYE_PLAY if eye else 0.0
        rod = pin if rod is None else min(max(rod, pin - ep), pin + ep)
        out.append((c, pin, rod))
    return out


@lru_cache(None)
def hex_play():
    """손잡이 팔 육각 구멍(폭 HEX_A + 0.4)에서 편심의 육각 돌기(폭 HEX_A)가 헛도는 각(도): 실제 두 육각을 돌려 닿는 각"""
    sock = K.hex_shape(0, 0, HEX_A + 0.4)
    lo, hi = 0.0, 10.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if affinity.rotate(K.hex_shape(0, 0, HEX_A), mid, origin=(0, 0)).difference(sock).area > 1e-6:
            hi = mid
        else:
            lo = mid
    return 2 * lo


def idle_after(c0, direction=1, step=0.5, play=True, eye=True):
    """눕힌 무대에서 c0 까지 한 방향으로 돌린 뒤 거꾸로 돌릴 때 막대가 다시 움직이기까지 손잡이가 헛도는 각(도).
    편심이 헛도는 각 + 육각 끼움이 헛도는 각"""
    seq = flat_sim(direction, 1, 1.0, play, start=(c0 - direction * 360.0) % 360.0, eye=eye)
    _, pin, rod = seq[-1]
    k = 0
    while k < 1440:
        k += 1
        c = (c0 - direction * step * k) % 360.0
        lo, hi = pin_limits(c, play)
        pin = min(max(pin, lo), hi)
        ep = EYE_PLAY if eye else 0.0
        nr = min(max(rod, pin - ep), pin + ep)
        if abs(nr - rod) > 1e-4:
            return step * k + (hex_play() if play else 0.0)
        rod = nr
    return step * k


# ═════════════════ 힘: 잠김 ═════════════════
def rod_lock_ratio(mu, r_pin, a, y_contact, w, v, s):
    """핀에 매달린 막대가 안내 꼬치 한쪽에 닿을 때, 꼬치 마찰 ÷ 막대를 미는 힘(1 이상이면 잠김).
    핀 마찰 돌림힘 s·mu·r_pin·|P| 와 꼬치 접촉(옆 힘 n, 마찰 mu·n)의 돌림힘 균형. glm 이 짠 식을 고쳐 씀(근이 없으면 잠김)"""
    k = y_contact - v * mu * a
    c = mu * r_pin
    if c > 0.0 and s * (-w * k) <= 0.0:
        return None
    denom = k * k - c * c
    if denom <= 0.0:
        return math.inf
    return mu * (c / math.sqrt(denom))


def rod_lock_scan(mu):
    """한 바퀴 막대 높이 전체(눈이 가장 낮을 때 꼬치가 가장 가까움), 두 방향, 꼬치 두 쪽, 핀 마찰 두 방향"""
    ys = [y for _, y in rod_curve(5.0)]
    a = SLOT_GW / 2
    best = 0.0
    for ye in (min(ys), max(ys)):
        for yg in (GD[1] - K.SKEWER_D / 2, GD[1] + K.SKEWER_D / 2):
            yc = yg - ye
            for w in (1, -1):
                for v in (1, -1):
                    for s in (1, -1):
                        q = rod_lock_ratio(mu, PIN_D / 2, a, yc, w, v, s)
                        if q is not None:
                            best = max(best, q)
    return best


def _bisect_mu(fn, lo=0.05, hi=8.0):
    if fn(hi) < 1.0:
        return hi
    for _ in range(40):
        mid = (lo + hi) / 2
        if fn(mid) >= 1.0:
            hi = mid
        else:
            lo = mid
    return hi


def contact_geom(phi, top, psi=None):
    """편심 각 phi 에서 코가 테에 닿는 곳: 테 중심 E, 단위 법선 n(테 → 코), 접선 t, 접점 cp(조립 좌표)"""
    E = (AX[0] + EC * math.cos(math.radians(phi)), AX[1] + EC * math.sin(math.radians(phi)))
    if psi is None:
        psi = psi_top(phi) if top else psi_bot(phi)
    sg = 1.0 if top else -1.0
    n = sg * np.array([-math.sin(math.radians(psi)), math.cos(math.radians(psi))])    # 평평한 턱 면의 법선(테에서 턱 쪽)
    t = np.array([-n[1], n[0]])
    cp = np.array(E) + R * n
    return np.array(E), n, t, cp, psi


def _cross(a, b):
    return float(a[0] * b[1] - a[1] * b[0])


def fork_lock_scan(mu, step=5.0):
    """편심이 턱을 밀어 팔을 돌릴 때: 막는 마찰(턱 마찰 + 팔 굴대 마찰) ÷ 미는 돌림힘(팔 축 둘레). 위·아래 턱 모두"""
    best = 0.0
    pv = np.array(PV)
    for k in range(int(360 / step)):
        phi = k * step
        for top in (True, False):
            _, n, t, cp, _ = contact_geom(phi, top)
            arm_n = abs(_cross(cp - pv, n))
            arm_t = abs(_cross(cp - pv, t))
            q = mu * (arm_t + (1 + mu) * PJ_D / 2) / arm_n
            best = max(best, q)
    return best


def force_held(mu, step=2.0):
    """막대를 손으로 꽉 붙잡은 채(팔이 못 움직임) 손잡이를 손 10 뉴턴으로 억지로 돌릴 때(앞으로·거꾸로), 편심이 코 하나를 미는 힘.
    손 돌림힘 = 힘 × (법선 쪽 지렛대 + 마찰 계수 × 접선 쪽 지렛대). 돌려주는 것: [(힘, phi, top, n, t, cp, psi)]"""
    T = HAND_N * HR
    out = []
    ax = np.array(AX)
    for k in range(int(360 / step)):
        phi = k * step
        for top in (True, False):
            E, n, t, cp, psi = contact_geom(phi, top)
            r = cp - ax
            lever = abs(_cross(r, n)) + mu * abs(_cross(r, t))
            out.append((T / lever, phi, top, n, t, cp, psi))
    return out


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _modulus(g):
    """단면 g 를 가장 약한 방향으로 굽힐 때의 단면계수(mm 세제곱)"""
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


def bridge_span(make, dz=0.4, tol=0.45):
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol))
            u = u.buffer(-0.05)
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


def band_moments(poly, cuts, loads, thick):
    """평판 부품의 자름선마다 굽힘 응력(glm 이 짠 것을 그대로 씀). cuts = [(자름선, 끝 쪽 점)], loads = [(x, y, fx, fy, _)]"""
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
        results.append({"width": width, "M": moment, "sigma": sigma, "centre": (cx, cy)})
    return results


def fork_cuts():
    """흔들 팔(쉬는 자세)의 자름선: C 띠를 축에서 뻗은 줄로 5도마다, 두 코의 목, 오른쪽 팔을 세로로"""
    cuts = []
    for a in range(-80, 81, 5):
        u = (math.cos(math.radians(a)), math.sin(math.radians(a)))
        ln = LineString([(AX[0] + (RI - 1.0) * u[0], AX[1] + (RI - 1.0) * u[1]), (AX[0] + (RO + 1.0) * u[0], AX[1] + (RO + 1.0) * u[1])])
        cuts.append((ln, JT if a > 0 else JB, f"C 띠 {a}도"))
    for top, yy in ((True, AX[1] + RI - 0.2), (True, AX[1] + YJ + 1.0), (False, AX[1] - RI + 0.2), (False, AX[1] - YJ - 1.0)):
        ln = LineString([(AX[0] - 9.0, yy), (AX[0] + 9.0, yy)])
        cuts.append((ln, JT if top else JB, "위 턱 목" if top else "아래 턱 목"))
    for x in (AX[0] + 26.0, 5.0, 15.0, 25.0, PV[0] - BOSS_R - 0.5):
        cuts.append((LineString([(x, PV[1] - 20.0), (x, PV[1] + 20.0)]), AX, "오른쪽 팔"))
    return cuts


def _tilt(m, cx, cy, cd, ax_deg, th_deg):
    """입체 m 을 점 (cx, cy, cd) 를 지나고 xy 평면에서 ax_deg 방향인 축 둘레로 th_deg 만큼 기울임"""
    t = m.translate((-cx, -cy, -cd)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate((cx, cy, cd))


def _wa(w):
    ch = w[-1]
    return w + ("과" if 0xAC00 <= ord(ch) <= 0xD7A3 and (ord(ch) - 0xAC00) % 28 else "와")


def _dyn(phi, psi, ox=0.0, oy=0.0, fx=0.0, fy=0.0):
    return {"편심": cam_solid(phi, ox, oy), "손잡이 팔": crank_solid(phi, ox, oy), "손잡이 꼬치": handle_solid(phi, ox, oy),
            "흔들 팔": fork_solid(psi, fx, fy), "밸브 막대": rod_solid(psi, fx, fy, dy=0.01)}


def hand_d():
    return HANDLE_TIP - FINGER_LEN / 2


def stress_report():
    """막대를 붙잡고 손 10 뉴턴으로 억지로 돌릴 때(앞으로·거꾸로, 마찰 0.3·0.5, 코 마찰 방향 두 가지) 힘이 지나가는 길 전체"""
    fp = fork_plan()
    cuts = fork_cuts()
    pv = np.array(PV)
    pin_lev = (ROD0 + ROD1) / 2 - F1
    w_pin = math.pi * PIN_D ** 3 / 32.0
    best = dict(N=(0.0, None), fork=(0.0, ""), pin=(0.0, None), piv=(0.0, None), Fc=0.0)
    for mu in MU_LIST:
        for N, phi, top, n, t, cp, psi in force_held(mu):
            for sg in (1, -1):
                Fc = N * n + sg * mu * N * t                       # 편심이 코에 주는 힘(코 마찰은 어느 쪽이든)
                pin = np.array(pin_center(psi))
                # 막대가 핀을 붙잡는 힘(세로): 팔 축 둘레 돌림힘 균형
                fpy = -_cross(cp - pv, Fc) / (pin[0] - pv[0])
                Fp = np.array([0.0, fpy])
                Fv = -(Fc + Fp)
                if N > best["N"][0]:
                    best["N"] = (N, (phi, top, mu))
                if abs(fpy) > best["pin"][0]:
                    best["pin"] = (abs(fpy), (phi, top, mu))
                if float(np.hypot(*Fv)) > best["piv"][0]:
                    best["piv"] = (float(np.hypot(*Fv)), (phi, top, mu))
                best["Fc"] = max(best["Fc"], float(np.hypot(*Fc)))
                if int(phi) % 6 != 0:
                    continue
                # 쉬는 자세로 되돌려 자름선마다 굽힘
                def back(p, f):
                    q = _rot(p, -psi, PV)
                    fr = _rot((f[0], f[1]), -psi, (0.0, 0.0))
                    return (q[0], q[1], fr[0], fr[1], None)
                loads = [back(cp, Fc), back(pin, Fp)]
                res = []
                for ln, tip, nm in cuts:
                    # 코 목은 코 쪽 작은 조각만(반평면 전체가 아니라 끝에서 12 mm 안의 힘)
                    lim = 12.0 if "목" in nm else 1e9
                    near = [l_ for l_ in loads if math.hypot(l_[0] - tip[0], l_[1] - tip[1]) < lim]
                    res += band_moments(fp, [(ln, tip)], near, FT)
                for (_, _, nm), r_ in zip(cuts, res):
                    if r_["sigma"] > best["fork"][0]:
                        best["fork"] = (r_["sigma"], f"{nm}(폭 {r_['width']:.1f} mm, 편심 {phi:.0f}도, {'위' if top else '아래'} 턱, 마찰 {mu:g})")
    # 손잡이를 붙잡은 채 흔들 팔 띠를 손으로 직접 10 뉴턴 밀 때(띠 맨 위·맨 아래·왼쪽 끝, 위·아래·옆): 받는 곳은 턱 한쪽과 팔 굴대
    hand_pts = [(AX[0], AX[1] + RO), (AX[0], AX[1] - RO), (AX[0] + RO * math.cos(math.radians(97)), AX[1] + RO * math.sin(math.radians(97))),
                (AX[0] + RO * math.cos(math.radians(-97)), AX[1] - RO * math.sin(math.radians(97)))]
    best["hand"] = (0.0, "")
    for hp in hand_pts:
        for f in ((0.0, HAND_N), (0.0, -HAND_N), (HAND_N, 0.0), (-HAND_N, 0.0)):
            m_pv = _cross(np.array(hp) - pv, np.array(f))
            top = m_pv < 0                                        # 왼쪽이 내려가려 하면 위 턱이 편심에 닿음
            cpj = np.array(JT if top else JB)
            nrm = np.array([0.0, -1.0 if top else 1.0])           # 편심이 턱을 미는 쪽
            nmag = abs(m_pv) / abs(_cross(cpj - pv, nrm))
            loads = [(hp[0], hp[1], f[0], f[1], None), (cpj[0], cpj[1], nrm[0] * nmag, nrm[1] * nmag, None)]
            for ln, tip, nm in cuts:
                lim = 12.0 if "목" in nm else 1e9
                near = [l_ for l_ in loads if math.hypot(l_[0] - tip[0], l_[1] - tip[1]) < lim]
                r_ = band_moments(fp, [(ln, tip)], near, FT)[0]
                if r_["sigma"] > best["hand"][0]:
                    best["hand"] = (r_["sigma"], nm)
    return best, pin_lev, w_pin


def check():
    rows = []
    st0 = statics()
    cs = curve_stats()

    # 1 자리
    names = [K.name_of(*p) for p in [AX, PV, GD]]
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위(편심 축 {AX_H}, 흔들 팔 축 {PV_H}, 막대 안내 {GD_H}). 두 굴대와 막대 뒤 갈비는 받침 한 몸이라 서로 어긋나지 않음",
                      names == [AX_H, PV_H, GD_H],
                      f"{', '.join(str(n) for n in names)}. 편심 축은 모델에서 {math.dist(AX, M_AX):.1f} mm 왼쪽, 팔 축은 {math.dist(PV, M_PV):.1f} mm 왼쪽"
                      f"(두 축 사이 {PV[0] - AX[0]:g} mm, 모델 {M_PV[0] - M_AX[0]:g} mm)"))

    # 2 원본 치수(만든 입체를 잘라 잼)
    sec = cam_section()
    cxy = sec.centroid
    rad = [math.hypot(x - cxy.x, y - cxy.y) for x, y in sec.exterior.coords]
    ecc = math.hypot(cxy.x, cxy.y)
    flat_hw = JAW_HW - JAW_CR - 0.05
    ft = [y for x, y in nose_section(True).exterior.coords if abs(x - AX[0]) <= flat_hw and y < AX[1] + YJ + 0.5]
    fb = [y for x, y in nose_section(False).exterior.coords if abs(x - AX[0]) <= flat_hw and y > AX[1] - YJ - 0.5]
    width = min(ft) - max(fb)
    flatness = max(max(ft) - min(ft), max(fb) - min(fb))
    ok2 = (abs(np.mean(rad) - R) < 0.05 and abs(ecc - EC) < 0.02 and abs(width - (2 * R + GAP)) < 0.02 and flatness < 0.01
           and abs((min(ft) + max(fb)) / 2 - AX[1]) < 0.02)
    rows.append(K.row("원본과 같은 편심(설계표 9번의 풀이: 판화의 물결 테는 손그림의 원으로 읽음): 테는 원(반지름 17), 테 중심이 축에서 2.5 어긋남. 모델의 위·아래 굴른 자리(축의 같은 세로줄 위·아래)에 "
                      "평평한 두 턱 — 둥근 코 둘은 굳은 팔에서 어긋남이 생겨서(아래 글) — 만든 입체를 닿는 높이에서 잘라 잼",
                      ok2,
                      f"테 반지름 평균 {np.mean(rad):.3f}(가장 작은·큰 {min(rad):.2f}~{max(rad):.2f}), 테 중심이 축에서 {ecc:.3f}, 두 턱 면 사이 {width:.3f}(테 지름 {2 * R:g} 더하기 틈 {GAP:g}), "
                      f"턱 면의 굽음 {flatness:.4f}, 두 턱 가운데가 축 높이에서 {abs((min(ft) + max(fb)) / 2 - AX[1]):.3f} 벗어남. "
                      f"모델처럼 둥근 코(반지름 3) 둘이었다면 굳은 팔의 두 끝이 한 원에서 {MISFIT:.3f} mm 어긋나 틈이 그만큼 커져야 해요"))

    # 3 움직임 = 원본
    cs = curve_stats()
    dev_rod = []
    for k in range(720):
        c = 0.5 * k
        dev_rod.append(rod_xy(psi_mid(c))[1] - _rot(B0, model_pose(c)[1], PV)[1])
    dev_c = np.array(dev_rod) - np.mean(dev_rod)
    rows.append(K.row(f"밸브 막대 움직임이 원본과 같음: 행정(모델 0.1 = {M_STROKE:g} mm)과, 원본 식(키트 rock137: 위 굴른이 테에 맞물리는 원 교점)으로 푼 막대 높이를 한 바퀴 0.5도마다 견줌 "
                      "(두 턱 사이 가운데 자세, 실제 편심 단면과 실제 턱 단면으로 잼)",
                      abs(cs["stroke"] - M_STROKE) < 0.05 and float(np.abs(dev_c).max()) < 0.05 * M_STROKE,
                      f"막대 눈 높이 {cs['lo']:.2f}~{cs['hi']:.2f} mm, 오간 거리 {cs['stroke']:.3f} mm, 원본 식과의 차이(평균 높이를 맞추면) {dev_c.min():+.3f}~{dev_c.max():+.3f} mm"
                      f"(행정의 20분의 1 아래), 막대 아래 끝 {cs['lo'] - M_ROD_L:.1f}~{cs['hi'] - M_ROD_L:.1f} mm"))

    # 4 막대 자리 곡선 = 사인 곡선
    rows.append(K.row("한 바퀴에 막대가 한 번 오르고 한 번 내림. 원판 편심이라 막대 높이는 사인 곡선(그네처럼): 가운데서 가장 빠르고 끝으로 갈수록 느려질 뿐, 따로 멈춰 쉬는 구간은 없음 "
                      "(가장 잘 맞는 사인 곡선과의 차이를 잼)",
                      len(cs["cross"]) == 2 and cs["resid"] < 0.02 * cs["stroke"],
                      f"사인 곡선(진폭 {cs['amp']:.2f} mm)과 차이 {cs['resid']:.3f} mm 이하, 맨 위 {cs['a_hi']:.0f}도·맨 아래 {cs['a_lo']:.0f}도, 가장 빠를 때 편심 1도에 {cs['vmax']:.3f} mm"
                      f"({cs['a_fast']:.0f}도 근처). 맨 위에서 행정의 20분의 1 안에 머무는 각 {cs['near']:.0f}도는 사인 곡선이면 누구나 갖는 값(약 52도)"))

    # 5 틈: 두 턱
    tot, gts, gbs = [], [], []
    for k in range(144):
        c = 2.5 * k
        pm = psi_mid(c)
        cpoly = cam_poly(c)
        gt_, gb_ = nose_poly(True, pm).distance(cpoly), nose_poly(False, pm).distance(cpoly)
        gts.append(gt_)
        gbs.append(gb_)
        pt_ = psi_top(c)
        tot.append(nose_poly(False, pt_).distance(cpoly) + nose_poly(True, pt_ - 0.0005).distance(cpoly))
    rows.append(K.row(f"두 턱과 편심 테 사이 틈이 한 바퀴 내내 거의 같음(평행한 두 면 사이의 원은 폭이 늘 지름): 위 턱이 닿을 때 아래 턱 틈 {GAP - 0.02:g}~0.4 mm, 가운데에 두면 한쪽 0.15 안팎 "
                      "(2.5도마다 실제 단면으로 잼)",
                      min(tot) >= GAP - 0.02 and max(tot) <= 0.4 and min(gts + gbs) >= GAP / 2 - 0.02,
                      f"위 턱이 닿을 때 아래 턱 틈 {min(tot):.3f}~{max(tot):.3f} mm, 가운데 자세에서 위 {min(gts):.3f}~{max(gts):.3f}, 아래 {min(gbs):.3f}~{max(gbs):.3f} mm"
                      f"(둥근 코 둘이었으면 틈이 {MISFIT:.2f} 만큼 오르내림)"))

    # 6 헛도는 각(무게 없이)
    turns, idl, idl0, jaw = idle_table()
    mid, mid0 = max(idl[0], idl[18]), max(idl0[0], idl0[18])
    fl = flat_sim(1, 2, 1.0, True)
    rs = [r for _, _, r in fl[360:]]
    slack = cs["stroke"] - (max(rs) - min(rs))
    rows.append(K.row("되돌릴 때 헛도는 각(무게를 빼고 — 무대를 눕혀도 같음): 두 턱 틈, 막대 눈이 핀에서 노는 양, 편심이 굴대에서 노는 양(가장 헐겁게 쏠린다고 봄), 육각 끼움이 헛도는 각까지 넣어 "
                      "10도마다 되돌려 잼. 두 턱 틈만으로 헛도는 각이 막대가 가장 빠른 가운데에서 10도 아래(둥근 코 때는 가운데에서 틈이 0.9 mm 라 약 21도)",
                      jaw < 10.0 and slack < 1.5,
                      f"막대가 가장 빠른 가운데(편심 0·180도)에서 되돌리면 손잡이가 {mid:.0f}도 헛돎 — 그 가운데 두 턱 틈 몫 {jaw:.0f}도, 굴대·육각 놀음을 빼면 {mid0:.0f}도(육각 끼움만 {hex_play():.1f}도). "
                      f"편심 40·130·220·310도에서 되돌리면 {', '.join(f'{idl[turns.index(v)]:.0f}' for v in (40.0, 130.0, 220.0, 310.0))}도, 가장 크게 {max(idl):.0f}도(막대가 맨 끝에서 느릴 때). "
                      f"무게 없이 한쪽으로만 돌리면 막대가 {max(rs) - min(rs):.2f} mm 오감(틈 합계 {slack:.2f} mm 만큼 덜 감)"))

    # 8 잠김
    mu_rod = _bisect_mu(rod_lock_scan)
    mu_fork = _bisect_mu(fork_lock_scan)
    rows.append(K.row("밸브 막대 안내가 잠기지 않음: 핀에 매달린 막대가 안내 꼬치 한쪽에 닿는 모든 자세(막대 가장 높을 때·낮을 때, 꼬치 위·아래 끝, 두 쪽, 오르내림, 핀 마찰 두 방향)로 힘·돌림힘 균형을 풀어, "
                      "잠기기 시작하는 마찰 계수(모든 곳 같은 마찰, 핀 둘레 포함)가 0.77 이상. 편심이 턱을 밀어 팔을 돌릴 때(턱 마찰 + 팔 굴대 마찰)도 같은 기준",
                      mu_rod >= 0.77 and mu_fork >= 0.77,
                      f"막대 안내 {mu_rod:.2f}, 흔들 팔 {mu_fork:.2f}. 세로 홈과 꼬치 사이는 양쪽 합쳐 {2 * GUIDE_C:g} mm 남아요. "
                      f"0.5 에서 막는 마찰은 미는 힘의 {rod_lock_scan(0.5):.2f}배(막대), {fork_lock_scan(0.5):.2f}배(팔)"))

    # 9 부품 겹침
    worst, where, npair = 0.0, "", 0
    order = list(_dyn(0.0, 0.0))
    for k in range(36):
        c = 10.0 * k
        for p in (psi_top(c) - 0.003, psi_bot(c) + 0.003):
            dyn = _dyn(c, p)
            for i_, a_ in enumerate(order):
                oth = [(b_, dyn[b_]) for b_ in order[i_ + 1:]] + list(st0.items())
                for b_, m_ in oth:
                    v = _vol(dyn[a_], m_)
                    npair += 1
                    if v > worst:
                        worst, where = v, f"{_wa(a_)} {b_}({c:.0f}도)"
    rows.append(K.row(f"부품끼리 겹침 0: 편심·손잡이 팔·손잡이 꼬치·흔들 팔(핀 포함)·밸브 막대와 받침·꼬치·고리·뒤판·바닥판, 쌍마다 따로(한 바퀴 36자세, 위 턱이 닿을 때와 아래 턱이 닿을 때 둘 다, {npair}쌍). "
                      "편심과 굴대·축 꼬치, 막대 눈과 핀, 손잡이 꼬치와 구멍도 합치지 않고 따로 잼",
                      worst < 0.01, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}"))

    # 10 놀음
    worst_p, where_p, npp = 0.0, "", 0
    cpl, fpl = 0.98 * CAM_PLAY, 0.98 * FORK_PLAY      # 구멍 틈만큼 다 밀면 굴대에 맞닿으므로 그 바로 앞까지
    for ox, oy in ((cpl, 0.0), (-cpl, 0.0), (0.0, cpl), (0.0, -cpl)):
        for fx, fy in ((fpl, 0.0), (-fpl, 0.0), (0.0, fpl), (0.0, -fpl)):
            for k in range(0, 12):
                c = 30.0 * k
                for p in (psi_top(c, ox, oy, fx, fy) - 0.003, psi_bot(c, ox, oy, fx, fy) + 0.003):
                    dyn = _dyn(c, p, ox, oy, fx, fy)
                    for nm_, a_, b_ in (("흔들 팔과 편심", dyn["흔들 팔"], dyn["편심"]), ("흔들 팔과 손잡이 팔", dyn["흔들 팔"], dyn["손잡이 팔"]),
                                        ("밸브 막대와 손잡이 팔", dyn["밸브 막대"], dyn["손잡이 팔"]), ("밸브 막대와 편심", dyn["밸브 막대"], dyn["편심"]),
                                        ("흔들 팔과 받침", dyn["흔들 팔"], st0["받침"]), ("밸브 막대와 받침", dyn["밸브 막대"], st0["받침"]),
                                        ("밸브 막대와 안내 꼬치", dyn["밸브 막대"], st0["안내 꼬치"]), ("밸브 막대와 안내 고리", dyn["밸브 막대"], st0["안내 고리"]),
                                        ("편심과 받침", dyn["편심"], st0["받침"])):
                        v = _vol(a_, b_)
                        npp += 1
                        if v > worst_p:
                            worst_p, where_p = v, f"{nm_}({c:.0f}도)"
    rows.append(K.row(f"놀음이 있어도 걸리지 않음: 편심이 굴대 위에서 {CAM_PLAY:g} mm, 팔이 굴대 위에서 {FORK_PLAY:g} mm 씩 어긋난 모든 짝(한 바퀴 12자세, 위·아래 턱 한계 둘 다)",
                      worst_p < 0.01, f"{npp}쌍 재어 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}"))

    # 11 기울어도
    th_c = math.degrees((BORE_D - CJ_D) / (HX1 - C0))
    th_f = math.degrees((PB_D - PJ_D) / (BOSS1 - LIP - C0))
    worst_t, where_t, ntt, jam = 0.0, "", 0, 0.0
    for c in (0.0, 90.0, 180.0, 270.0):
        p = (psi_top(c) + psi_bot(c)) / 2
        for axd in (0.0, 90.0):
            for sg in (1, -1):
                fk = _tilt(fork_solid(p), PV[0], PV[1], (C0 + BOSS1 - LIP) / 2, axd, sg * th_f)
                cm = _tilt(cam_solid(c), AX[0], AX[1], (C0 + HX1) / 2, axd, sg * th_c)
                ck = _tilt(crank_solid(c), AX[0], AX[1], (C0 + HX1) / 2, axd, sg * th_c)
                hd = _tilt(handle_solid(c), AX[0], AX[1], (C0 + HX1) / 2, axd, sg * th_c)
                for nm_, a_, b_ in (("흔들 팔과 손잡이 팔", fk, ck), ("흔들 팔과 손잡이 꼬치", fk, hd),
                                    ("흔들 팔과 팔 앞 고리", fk, st0["팔 앞 고리"]), ("편심과 밸브 막대", cm, rod_solid(p)), ("손잡이 팔과 밸브 막대", ck, rod_solid(p)),
                                    ("손잡이 팔과 안내 고리", ck, st0["안내 고리"])):
                    v = _vol(a_, b_)
                    ntt += 1
                    if v > worst_t:
                        worst_t, where_t = v, f"{nm_}({c:.0f}도)"
                # 턱과 테: 기운 팔·기운 편심 그대로, 두 턱 사이에서 팔 기울기(psi)를 골라 둘 다 안 닿는 자세가 있는지(끼여 멈추지 않는지)
                lo_p, hi_p = psi_bot(c), psi_top(c)
                best_v = min(_vol(_tilt(fork_solid(lo_p + (hi_p - lo_p) * j / 10.0), PV[0], PV[1], (C0 + BOSS1 - LIP) / 2, axd, sg * th_f), cm)
                             for j in range(11))
                jam = max(jam, best_v)
    reach = math.dist(PV, (AX[0] - JAW_HW, AX[1] + YJ))
    dz_f = reach * math.sin(math.radians(th_f))
    dz_c = (R + EC) * math.sin(math.radians(th_c))
    z_ov = min(C1, F1 - dz_f) - max(C0, C0 + dz_c)
    rows.append(K.row("기울어도 걸리지 않음(입체를 실제로 기울여 잼): 편심(손잡이 팔·손잡이 꼬치와 함께)은 굴대 구멍 틈 0.4 나누기 구멍 길이, 팔은 0.4 나누기 굴대 구멍 길이 16 만큼 기울여, "
                      "팔(아래 핀 포함)이 손잡이 팔·손잡이 꼬치·고리에, 편심·손잡이 팔이 밸브 막대·고리에 안 닿음. 턱과 테는 원래 닿아 미는 사이라, 기운 채로 두 턱 사이에서 "
                      "안 닿는 팔 자세가 남는지(끼여 멈추지 않는지)를 따로 잼. 턱과 테가 앞뒤로 3 mm 넘게 겹쳐 맞닿음(팔 왼쪽이 뒤로 기우는 것은 받침 판이 막음, 막대는 고리와 갈비가 붙잡음 — 아래 빠지지 않음 검사)",
                      worst_t < 0.01 and jam < 0.01 and z_ov >= 3.0,
                      f"편심 {th_c:.2f}도, 팔 {th_f:.2f}도(팔 끝이 앞뒤로 {dz_f:.1f} mm 움직임). {ntt}쌍 재어 겹친 부피 가장 큼 {worst_t:.4f} 세제곱 mm {where_t}. "
                      f"기운 채 두 턱 사이에서 고른 가장 좋은 자세의 겹침 {jam:.4f} 세제곱 mm(16가지 기울임 모두), 턱과 테가 앞뒤로 겹치는 길이 {z_ov:.1f} mm"))

    # 12 밸브 막대가 핀에서 안 빠짐
    fg, bg = GD_RING - ROD1, ROD0 - RIB_D
    worst_fwd, worst_cov = 0.0, 9.0
    ring_g = circ(K.RING_OD / 2, 64, *GD).difference(circ(K.RING_D / 2, 48, *GD))
    for ye in (cs["lo"] - EYE_PLAY - 0.2, cs["hi"] + EYE_PLAY + 0.2):
        for off in (-GUIDE_C, 0.0, GUIDE_C):                          # 꼬치가 세로 홈 한쪽에 붙은 때까지
            rp = affinity.translate(rod_plan(), GD[0] + off, ye)
            ov_r = rp.intersection(ring_g)
            ov_b = rp.intersection(rib_plan())
            cov = min(ring_g.intersection(rp.intersection(box(GD[0] - 9, GD[1] - 9, GD[0], GD[1] + 9))).area,
                      ring_g.intersection(rp.intersection(box(GD[0], GD[1] - 9, GD[0] + 9, GD[1] + 9))).area)
            worst_cov = min(worst_cov, cov)
            r1, b0 = ov_r.bounds[3], ov_b.bounds[1]
            worst_fwd = max(worst_fwd, fg + (fg + bg) * (ye - r1) / (r1 - b0))
    eng = (PIN_TIP - ROD0) - worst_fwd
    rows.append(K.row("밸브 막대가 핀에서 안 빠짐: 막대 판 앞을 안내 고리가(세로 홈 양쪽을 덮음), 뒤를 받침 갈비가 막아서, 막대가 이 둘 사이에서 앞으로 기울어도 눈이 핀에 2 mm 넘게 걸려 있고 손잡이 팔에 안 닿음 "
                      "(막대 가장 낮을 때·높을 때, 꼬치가 홈 가운데·양쪽에 붙을 때)",
                      worst_cov >= 3.0 and worst_fwd < CK0 - ROD1 - 0.3 and eng >= 2.0,
                      f"고리가 홈 양쪽 판을 덮는 넓이 가장 작게 {worst_cov:.1f} 제곱 mm, 막대 눈이 앞으로 나올 수 있는 거리 {worst_fwd:.2f} mm(손잡이 팔까지 {CK0 - ROD1:.1f}), 그때도 눈이 핀에 {eng:.1f} mm 걸림"))

    # 13 앞뒤 쌓기
    ok13 = (C0 - PT >= 0.35 and F1 - C1 >= 0.45 and ROD0 - F1 >= 0.35 and CK0 - ROD1 >= 1.0 and CK0 - PIN_TIP >= 1.0 and CK_CAP - HX1 >= 0.25
            and CJ_TIP <= HX1 - 0.25 and PJ_TIP <= BOSS1 - LIP - 0.25 and AX_RING >= CK1 and PV_RING >= BOSS1 and GD_RING >= ROD1
            and all(4.5 <= v <= 9.0 for v in ((AX_SK - SK_BACK) - (AX_RING + RING_T), (PV_SK - SK_BACK) - (PV_RING + RING_T), (GD_SK - SK_BACK) - (GD_RING + RING_T)))
            and HB1 - HF0 >= 8.0)
    rows.append(K.row("앞뒤 쌓기: 뒤에서 앞으로 받침 판, 편심 원판과 흔들 팔(같은 높이, 턱이 테에 닿음), 밸브 막대(핀에 걸림), 손잡이 팔(편심 육각 돌기에 물림). 고리 셋은 각 꼬치 앞에 있고 "
                      "꼬치는 고리 앞으로 4.5~9 mm 나옴, 굴대 끝은 막음보다 뒤",
                      ok13,
                      f"받침 0~{PT:g}, 편심 {C0:g}~{C1:g}(허브 ~{HX0:g}, 육각 ~{HX1:g}), 팔 {C0:g}~{F1:g}(눈 ~{BOSS1:g}, 핀 ~{PIN_TIP:g}), 막대 {ROD0:g}~{ROD1:g}, 손잡이 팔 {CK0:g}~{CK1:g}(돋을 ~{HB1:g}), "
                      f"고리 손잡이 팔 앞 {AX_RING:g}, 팔 앞 {PV_RING:g}, 막대 앞 {GD_RING:g}. 꼬치 앞끝 편심 {AX_SK - SK_BACK:g}, 팔 {PV_SK - SK_BACK:g}, 안내 {GD_SK - SK_BACK:g}"))

    # 14 손잡이
    hg_, near, hb_, hx_ok = 9e9, "", 9e9, True
    for k in range(36):
        c = 10.0 * k
        hx, hy = handle_pos(c)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, HANDLE_TIP - FINGER_LEN))
        p = psi_top(c)
        dy = _dyn(c, p)
        oth = dict(st0)
        oth.update({n_: dy[n_] for n_ in ("편심", "손잡이 팔", "흔들 팔", "밸브 막대")})
        for n_, o in oth.items():
            d_ = _dist(finger, o, 30.0)
            if d_ < hg_:
                hg_, near = d_, n_
        hb_ = min(hb_, hy - K.BASE_TOP)
        hx_ok = hx_ok and K.BOARD_X[0] + FINGER_D / 2 <= hx <= K.BOARD_X[1] - FINGER_D / 2
    rows.append(K.row("손잡이: 꼬치 손잡이가 축에서 18 mm 이상, 돋을 구멍에 8 mm 넘게 물림, 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 다른 부품·꼬치·고리·뒤판·바닥판에서 "
                      "12 mm 이상(36자세), 손잡이는 어느 자세에서도 뒤판 폭 안",
                      HR >= 18.0 and HB1 - HF0 >= 8.0 and HANDLE_TIP <= 60.0 and hg_ >= 12.0 and hb_ >= 12.0 and hx_ok,
                      f"축에서 {HR:g} mm, 구멍에 {HB1 - HF0:.1f} mm 물림, 꼬치 끝 뒤판에서 {HANDLE_TIP:.1f} mm, 손가락 원기둥은 가장 가까운 것({near})에서 {hg_:.1f} mm, 가장 낮을 때 바닥판 위 {hb_:.0f} mm"))

    # 15 힘이 지나가는 길
    best, pin_lev, w_pin = stress_report()
    nmax = best["N"][0]
    T = HAND_N * HR
    hd_ = hand_d()
    pin_sig = best["pin"][0] * pin_lev / w_pin
    fork_sig = max(best["fork"][0], best["hand"][0])
    sl_c = [q for q in _slices(K.D.man_slice(base_solid(), PT + 0.3)) if q.distance(Point(*AX)) < CJ_D]
    sl_p = [q for q in _slices(K.D.man_slice(base_solid(), PT + 0.3)) if q.distance(Point(*PV)) < PJ_D]
    w_cj = _modulus(sl_c[0])
    w_pj = _modulus(sl_p[0])
    m_cj = best["Fc"] * (DC - PT) + HAND_N * (hd_ - PT)
    cj_sig = m_cj / w_cj
    m_pj = best["piv"][0] * ((C0 + BOSS1 - LIP) / 2 - PT)
    pj_sig = m_pj / w_pj
    w_sk = math.pi * K.SKEWER_D ** 3 / 32.0
    hsk_sig = HAND_N * (hd_ - HB1) / w_sk
    i_sk = math.pi * K.SKEWER_D ** 4 / 64.0
    share_c = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * math.pi * (CJ_D ** 4 - K.FIT_D ** 4) / 64.0)
    share_p = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * math.pi * (PJ_D ** 4 - K.FIT_D ** 4) / 64.0)
    axs_sig = max(share_c * m_cj, share_p * m_pj) / w_sk
    crank_sig = HAND_N * (HR - HUB_C) / ((CK1 - CK0) * CW ** 2 / 6.0)
    dep = HB1 - HF0
    m_h = HAND_N * (hd_ - HB1)
    hole_p = 6.0 * m_h / (K.FIT_D * dep ** 2) + HAND_N / (K.FIT_D * dep)
    jp = math.pi * (HEX_A ** 4 - BORE_D ** 4) / (16.0 * HEX_A)
    hex_tau = T / jp
    ok15 = (fork_sig < 15.0 / 1.1 and pin_sig < 10.0 / 1.1 and cj_sig < 10.0 / 1.1 and pj_sig < 10.0 / 1.1 and hsk_sig < SK_LIMIT / 1.1
            and axs_sig < SK_LIMIT / 1.1 and crank_sig < 15.0 / 1.1 and hole_p < 10.0 and hex_tau < 10.0 / 1.1)
    rows.append(K.row("손 10 뉴턴(1 킬로그램짜리 물건 무게쯤)으로 밸브 막대를 붙잡아 둔 채 억지로 돌려도(앞으로·거꾸로, 한 바퀴 내내, 마찰 0.3·0.5, 턱 마찰 방향 두 가지), 또 손잡이를 붙잡고 흔들 팔 띠를 손으로 직접 밀어도 힘이 지나가는 길 전체가 버팀: "
                      "흔들 팔 띠·턱 목·오른쪽 팔과 손잡이 팔(눕혀 뽑아 층을 따라감, 15의 1.1분의 1 아래), 세워 뽑은 핀·두 굴대·육각 돌기(층을 가로지름, 10의 1.1분의 1 아래), "
                      f"꼬치(대나무 한도 {SK_LIMIT:g}의 1.1분의 1 아래)",
                      ok15,
                      f"편심이 턱을 미는 힘 가장 커서 {nmax:.0f} 뉴턴(손 돌림힘 {T:g} 뉴턴밀리미터, 편심 {best['N'][1][0]:.0f}도, {'위' if best['N'][1][1] else '아래'} 턱, 마찰 {best['N'][1][2]:g}). "
                      f"흔들 팔 가장 큼 {best['fork'][0]:.1f}({best['fork'][1]}), 띠를 손으로 밀 때 {best['hand'][0]:.1f}({best['hand'][1]}), 핀 {pin_sig:.1f}(막대가 붙잡는 힘 {best['pin'][0]:.0f} 뉴턴, 지름 {PIN_D:g}, 뿌리에서 {pin_lev:.2f} mm), "
                      f"편심 굴대 뿌리 {cj_sig:.1f}, 팔 굴대 뿌리 {pj_sig:.1f}(받치는 힘 {best['piv'][0]:.0f} 뉴턴), 육각 돌기 비틀림 {hex_tau:.1f}, 손잡이 팔 {crank_sig:.1f}, 손잡이 구멍 벽 누름 {hole_p:.1f}, "
                      f"손잡이 꼬치 {hsk_sig:.1f}(가장 가는 {K.SKEWER_D:g} mm 꼬치), 축 꼬치 {axs_sig:.1f}(굴대와 함께 휘어 굽힘의 100 가운데 {max(share_c, share_p) * 100:.0f} 만 받음) — 모두 1 제곱밀리미터당 뉴턴"))

    # 16 조립 경로
    q = {}
    bs = st0["받침"]
    p0 = psi_mid(PHI_FIG % 360)
    q["받침 대기"] = max(_vol(bs.translate((0, 0, dz)), m_) for dz in (30.0, 10.0, 0.5) for m_ in (board_slab(), base_slab()))
    q["꼬치 셋"] = max(_vol(s_.translate((0, 0, dz)), bs) for s_ in [ax_skewer(), pv_skewer(), gd_skewer()] for dz in (40.0, 20.0, 0.0))
    base_stat = [bs, ax_skewer(), pv_skewer(), gd_skewer()]
    cm = cam_solid(PHI_FIG)
    q["편심"] = max(_vol(cm.translate((0, 0, dz)), m_) for dz in (40.0, 20.0, 10.0, 4.0, 0.0) for m_ in base_stat)
    fk = fork_solid(p0)
    q["흔들 팔"] = max(_vol(fk.translate((0, 0, dz)), m_) for dz in (40.0, 20.0, 10.0, 6.0, 3.0, 0.0) for m_ in base_stat + [cm])
    q["팔 앞 고리"] = max(_vol(pv_ring().translate((0, 0, dz)), m_) for dz in (20.0, 5.0, 0.0) for m_ in (fk, pv_skewer()))
    rd = rod_solid(p0)
    q["밸브 막대"] = max(_vol(rd.translate((0, 0, dz)), m_) for dz in (30.0, 15.0, 8.0, 4.0, 2.0, 0.0) for m_ in base_stat + [cm, fk])
    q["안내 고리"] = max(_vol(gd_ring().translate((0, 0, dz)), m_) for dz in (20.0, 5.0, 0.0) for m_ in (gd_skewer(), rd))
    ck = crank_solid(PHI_FIG)
    q["손잡이 팔"] = max(_vol(ck.translate((0, 0, dz)), m_) for dz in (30.0, 15.0, 5.0, 2.0, 0.0) for m_ in base_stat + [cm, fk, rd])
    q["편심 앞 고리"] = max(_vol(ax_ring().translate((0, 0, dz)), m_) for dz in (20.0, 5.0, 0.0) for m_ in (ck, ax_skewer()))
    q["손잡이 꼬치"] = max(_vol(handle_solid(PHI_FIG).translate((0, 0, dz)), m_) for dz in (40.0, 20.0, 5.0, 0.0) for m_ in (ck, ax_ring(), fk, rd))
    qmax = max(q.values())
    rows.append(K.row("조립 순서가 입체 경로로 됨(무대를 뒤로 눕힌 채 모두 앞에서 넣음): 받침, 꼬치 셋, 편심, 흔들 팔(두 턱이 편심 위·아래로), 팔 앞 고리, 밸브 막대(눈을 핀에, 세로 홈을 안내 꼬치에), "
                      "안내 고리, 손잡이 팔(육각에), 편심 앞 고리, 손잡이 꼬치",
                      qmax < 0.01, f"경로를 따라 겹친 부피 가장 큼 {qmax:.4f} 세제곱 mm(" + ", ".join(f"{k_} {v_:.3f}" for k_, v_ in q.items()) + ")"))

    # 17 살 두께
    plans = {"받침": base_plan(), "편심 원판": disc_plan(), "흔들 팔": fork_plan(), "밸브 막대": rod_plan(), "손잡이 팔": crank_plan().difference(K.hex_shape(0, 0, HEX_A + 0.4))}
    thin = {k_: K.D.thin_area(v_, 2.0) for k_, v_ in plans.items()}
    w_min = {k_: K.min_wall(v_) for k_, v_ in plans.items()}
    wl_ = {"편심 굴대 벽": CJ_D / 2 - K.FIT_D / 2, "팔 굴대 벽": PJ_D / 2 - K.FIT_D / 2, "편심 허브 벽": HUB_R - BORE_D / 2,
           "육각 돌기 벽": HEX_A / 2 - BORE_D / 2, "손잡이 팔 육각 둘레": HUB_C - (HEX_A + 0.4) / 2 / math.cos(math.pi / 6),
           "팔 눈 보스 벽": BOSS_R - PB_D / 2, "팔 눈 막음": LIP, "손잡이 팔 막음": CK1 - CK_CAP, "막대 눈 벽": EYE_R - EYE_BORE / 2,
           "막대 두께": ROD1 - ROD0, "막대 홈 옆 살": (PAD_W - SLOT_GW) / 2, "턱 폭": 2 * JAW_HW, "손잡이 돋을 벽": HB_R - K.FIT_D / 2, "손잡이 구멍 바닥": HF0 - CK0, "갈비 폭": RIB[2] - RIB[0], "받침 판": PT}
    rows.append(K.row("살 두께 2 mm 이상(받침 판·굴대·갈비, 편심 원판·허브·육각, 흔들 팔 띠·턱·눈, 밸브 막대 눈·판, 손잡이 팔)",
                      min(wl_.values()) >= 2.0 - 1e-9 and max(thin.values()) < 1.0 and min(w_min.values()) >= 2.0,
                      ", ".join(f"{k_} {v_:.1f}" for k_, v_ in wl_.items()) + " mm. 가장 얇은 살(평면) " + ", ".join(f"{k_} {v_:.1f}" for k_, v_ in w_min.items())
                      + ". 2 mm 보다 얇은 곳의 넓이(제곱 mm): " + ", ".join(f"{k_} {v_:.2f}" for k_, v_ in thin.items())))

    # 18 STL
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", all(wt.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
                      ", ".join(f"{k.replace('137-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm)" for k, v in wt.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('137-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())))

    # 19 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    sk_txt = GUIDE["steps"][0]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에서 앞으로 내민 길이 60 mm 이내, 꼬치 자르기 글의 길이·개수가 표와 같음, 뒤판 뒤로 2 mm 나옴",
                      lens_ok and max(AX_SK - SK_BACK, PV_SK - SK_BACK, GD_SK - SK_BACK, HANDLE_TIP) <= 60.0
                      and all(f"{ln} mm {n}개" in sk_txt for ln, n in _sk_totals().items()) and all(f"{ln} mm {n}개" in GUIDE_CAP0 for ln, n in _sk_totals().items()),
                      f"손잡이 {H_SK} mm(돋을 구멍 바닥 {HF0:g} 에서 끝 {HANDLE_TIP:g}), 편심 축 {AX_SK} mm(앞끝 {AX_SK - SK_BACK:g}), 팔 축 {PV_SK} mm(앞끝 {PV_SK - SK_BACK:g}), "
                      f"안내 {GD_SK} mm 하나(앞끝 {GD_SK - SK_BACK:g}). 고리는 얇은 것 {RINGS[2]}개"))

    # 20 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s for s in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·나눗셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 학생 글 ═════════════════
@lru_cache(None)
def idle_table():
    """10도마다 되돌려 잰 헛도는 각(모든 틈, 굴대·육각 놀음 뺌), 막대가 가장 빠른 가운데(0·180도)에서 턱 틈만 있을 때"""
    turns = [10.0 * k for k in range(36)]
    jaw = max(idle_after(c0, play=False, eye=False) for c0 in (0.0, 180.0))
    return turns, [idle_after(c0) for c0 in turns], [idle_after(c0, play=False) for c0 in turns], jaw


_CS = curve_stats()
_TURNS, _IDL, _IDL0, _JAW = idle_table()
_MID = max(_IDL[0], _IDL[18])
_FLAT = flat_sim(1, 2, 1.0, True)
_FLAT_STROKE = max(r for _, _, r in _FLAT[360:]) - min(r for _, _, r in _FLAT[360:])


def _sk_totals():
    tot = {}
    for s_ in SKEWERS:
        tot[s_["len"]] = tot.get(s_["len"], 0) + s_["count"]
    return tot


_SK_TXT = ", ".join(f"{ln} mm {n}개" for ln, n in sorted(_sk_totals().items(), reverse=True)) + "(손잡이·편심 축·팔 축에 40 mm 하나씩, 막대 안내에 30 mm 하나)"

GUIDE = dict(
    principle="편심(축이 가운데에서 비켜 꽂힌 둥근 판)은 돌 때 테가 축 둘레로 작은 원을 그리며 흔들려요. 이 편심을 갈라진 흔들 팔(포크)의 위·아래 두 턱이 사이에 끼우고 있어요. 턱은 편심을 위아래에서 무는 평평한 면이에요. "
              "편심이 돌면 두 턱이 번갈아 밀려요. 그러면 팔이 오른쪽 눈(팔이 흔들리는 중심이 되는 구멍)을 중심으로 끄덕이듯 흔들려요. "
              "팔 아래 끝 핀에는 밸브 막대가 걸려 있어요. 밸브는 증기 기관에서 증기가 드나드는 문이고, 밸브 막대는 그 문을 여닫는 막대예요. "
              f"이 막대가 한 바퀴에 한 번 {_CS['stroke']:.0f} mm 올라갔다 내려와요. 막대는 가운데에서 가장 빠르고, 맨 위·맨 아래로 갈수록 느려졌다가 되돌아가요(그네처럼). "
              "「팽창」은 증기를 실린더(증기가 피스톤을 미는 통)에 조금만 들여보내고 밸브를 일찍 닫는 방법이에요. 이미 들어간 증기가 스스로 부풀어서(팽창해서) 피스톤(실린더 안에서 오가는 마개)을 마저 밀게 해요. "
              "프랑스에서 증기 기관의 미끄럼 밸브(미끄러지며 증기 길을 여닫는 문)를 움직이는 데 썼어요.",
    steps=[
        f"꼬치를 표대로 잘라요. {_SK_TXT}예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침의 평평한 뒷면을 뒤판에 대요. 편심 굴대(굵은 굴대)를 {AX_H} 구멍에, 팔 굴대(가는 굴대)를 {PV_H} 구멍에 맞춰요. 아래 갈비(받침 아래쪽에 붙은 판)의 구멍은 {GD_H} 구멍에 맞춰요. "
        f"{GD_SK} mm 꼬치를 갈비 구멍으로 {GD_H} 까지 꼭 끼워요.",
        f"{AX_SK} mm 꼬치를 편심 굴대 가운데 구멍으로 넣어 {AX_H} 까지 꼭 끼워요. 이어서 {PV_SK} mm 꼬치를 팔 굴대 가운데 구멍으로 넣어 {PV_H} 까지 꼭 끼워요.",
        "편심을 둥근 판이 뒤로, 육각 돌기가 앞으로 오게 들고 편심 굴대에 끼워 끝까지 밀어요. 손으로 돌려 보아 가볍게 돌아야 해요.",
        f"흔들 팔을 핀이 앞으로 오게 들어요. 팔의 오른쪽 눈(둥근 구멍)을 팔 굴대에 끼워요. 이때 위 턱은 편심 위에, 아래 턱은 편심 아래에 오게 해서 끝까지 밀어요. "
        f"얇은 고리 하나를 {PV_H} 꼬치에 끼워 팔의 눈 앞에 대요.",
        f"밸브 막대의 눈(위쪽의 둥근 구멍)을 팔 아래 핀에 걸어요. 동시에 막대 판의 세로 홈을 {GD_H} 꼬치에 끼워요. 얇은 고리 하나를 {GD_H} 꼬치에 끼워 막대 앞에 닿을 듯 말 듯하게 대요(종이 한 장 틈).",
        f"손잡이 팔의 육각 구멍(여섯 변이 있는 구멍)을 편심의 육각 돌기에 끼워 끝까지 밀어요. 얇은 고리 하나를 {AX_H} 꼬치에 끼워 손잡이 팔 앞에 대요.",
        f"{H_SK} mm 꼬치를 손잡이 팔 끝 돋을(볼록 솟은 곳)의 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 일으켜 세우고 손잡이를 천천히 돌려요. 흔들 팔이 끄덕이듯 흔들리고 밸브 막대가 오르내려요. 가운데에서 빠르고 맨 위·맨 아래에서 느려지는 것을 봐요. 반대 방향으로도 돌려 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 밸브 막대는 몇 번 올라가고 내려가나요? 막대가 가장 높을 때 편심의 볼록한 쪽(테가 축에서 가장 멀리 나온 쪽)은 어디를 보고 있나요?",
         "돌리던 방향을 거꾸로 바꾸면 손잡이가 조금 헛돈 뒤에야 막대가 움직여요. 막대가 빠를 때 바꾸면 덜 헛돌고, 맨 위나 맨 아래에서 바꾸면 더 많이 헛돌아요. 왜 그럴까요?"],
    simplify=[
        "책의 그림은 편심의 테가 살짝 물결 모양이에요. 설계표(이 모형의 치수를 적은 표)에서는 이것을 손으로 그린 둥근 원판으로 읽었어요. "
        "물결 모양 그대로 두 곳에서 감싸면 두 끝이 동시에 테에 맞을 수 없어서 계속 돌 수 없기 때문이에요. 그래서 테를 반지름 17 mm 원(테 중심이 축에서 2.5 mm 비켜남)으로 만들었어요.",
        "이 모형에는 밸브와 증기 실린더가 없어요. 그래서 「밸브를 일찍 닫는」 팽창 자체는 보여 줄 수 없어요. 편심이 갈라진 팔을 흔들어 밸브 막대를 오르내리게 하는 부분만 보여 줘요. "
        f"원판 편심이라 막대 높이는 사인 곡선(그네 같은 움직임)이고, 따로 멈춰 쉬는 구간은 없어요. 가장 빠를 때는 편심이 1도 돌 때 막대가 {_CS['vmax']:.3f} mm 움직여요.",
        f"모델은 팔 두 끝에 작은 바퀴(굴른)를 달아 테에 대요. 그런데 둥근 끝 둘은 굳은 팔에서 한 원에 동시에 맞을 수 없어요(어긋남 {MISFIT:.2f} mm). 그래서 틈을 크게 둬야 하고, "
        f"그러면 거꾸로 돌릴 때 많이 헛돌아요. 그래서 평평한 두 턱으로 바꿨어요. 평행한 두 면 사이에 낀 원은 어느 자세에서도 폭이 지름 그대로예요. 그래서 틈을 {GAP:g} mm"
        f"(가운데에 두면 한쪽 {GAP / 2:g} mm)로 작게 할 수 있어요. 막대 움직임은 모델과 0.2 mm 안에서 같아요.",
        f"거꾸로 돌리면 손잡이가 헛돌아요. 까닭은 틈 넷이에요. 두 턱 사이의 틈, 막대 눈이 핀에서 노는 틈({2 * EYE_PLAY:g} mm), 편심이 굴대에서 노는 틈, 육각 끼움의 틈이에요. "
        f"막대가 가장 빠른 가운데에서 되돌리면 많아야 약 {_MID:.0f}도(그 가운데 두 턱 틈 몫은 {_JAW:.0f}도) 헛돌아요. 맨 위·맨 아래 근처에서는 {max(_IDL):.0f}도까지 헛돌아요(막대가 거의 안 움직이는 자리라서). "
        f"무대를 눕히면 이 틈 때문에 막대가 오가는 거리가 {_FLAT_STROKE:.1f} mm 쯤으로 줄어요. 세우면 팔과 막대가 제 무게로 한쪽에 붙어서 {_CS['stroke']:.0f} mm 를 거의 다 오가요.",
        f"편심 축은 {AX_H}(모델보다 {math.dist(AX, M_AX):.1f} mm 왼쪽), 흔들 팔 축은 {PV_H}(모델보다 {math.dist(PV, M_PV):.1f} mm 왼쪽)로 옮겼어요. 그래서 두 축 사이가 70 mm(모델 71 mm)예요. "
        "두 축 모두 꼬치가 아니라 받침과 한 몸인 지름 12 mm 출력 굴대 위에서 돌아요. 굴대 속 꼬치는 받쳐 주기만 해요.",
        f"편심 원판·허브·육각 돌기는 한 몸이고, 손잡이 팔은 따로 뽑아 육각 돌기에 끼워요. 한 몸으로 만들면 서포트 없이 뽑을 수 없어서예요. 육각 끼움에는 약 {hex_play():.1f}도의 틈이 있어요. "
        "손잡이는 모델에 없어요.",
        f"모델은 밸브 막대 아래쪽을 두 뺨 사이로 지나게 해요. 출력으로는 받침 갈비를 지나는 {GD_H} 꼬치 하나가 막대 판의 세로 홈 속을 지나 좌우를 잡아요(양쪽 틈 {GUIDE_C:g} mm 씩). "
        f"앞은 고리가, 뒤는 갈비가 막아요. 그래서 막대가 모델(33 mm)보다 긴 {M_ROD_L:g} mm 예요. 막대 끝의 갈라진 텅(갈래진 혀 모양)은 홈 하나로 나타냈어요.",
    ],
    note="받침은 뒷면을 바닥에, 편심은 둥근 판을 바닥에, 흔들 팔은 평평한 뒷면을 바닥에, 밸브 막대는 눕혀서, 손잡이 팔은 육각 구멍 쪽을 바닥에 놓고 뽑아요. 모두 서포트 없이 뽑혀요. "
         "편심 구멍과 팔 눈 구멍이 굴대에 빡빡하면 사포로 살짝 다듬어요. 출력할 때 바닥에 닿는 첫 층은 조금 옆으로 퍼져요. 편심 테의 바닥 쪽 모서리를 조금 깎아 두어서, 그 퍼짐이 턱에 걸리지 않아요. "
         "편심 테와 두 턱은 매끈하게 다듬을수록 부드럽게 미끄러져요. 채움(속을 채우는 비율) 20퍼센트 이상, 바깥 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. "
         "굴대와 팔 아래 핀은 세워서 뽑아요. 힘이 층과 층 사이로 지나가면 약하니, 벽 3겹이 꼭 필요해요.",
)


GUIDE_CAP0 = "꼬치를 표대로 잘라요(" + ", ".join(f"{ln} mm {n}개" for ln, n in sorted(_sk_totals().items(), reverse=True)) + "). 무대를 뒤로 눕혀요."

# ═════════════════ 그림 ═════════════════
C_CAM = ("#cfe5ff", "#1d4ed8")
C_BASE = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
C_ROD = ("#ede9fe", "#6d28d9")
C_CRANK = ("#ccfbf1", "#0f766e")


def cam2d(phi):
    g = unary_union([disc_plan(), circ(HUB_R, 96).difference(circ(BORE_D / 2, 96))])
    return affinity.translate(affinity.rotate(g, phi, origin=(0, 0)), *AX)


def crank2d(phi):
    hx, hy = handle_xy_local()
    g = crank_plan().difference(circ(LIP_HOLE / 2, 48)).difference(K.fit_hole(hx, hy))
    return affinity.translate(affinity.rotate(g, phi, origin=(0, 0)), *AX)


def fork2d(psi):
    g = unary_union([fork_plan(), circ(PIN_D / 2, 64, *B0)])
    return affinity.rotate(g, psi, origin=PV)


def rod2d(psi):
    x, y = rod_xy(psi)
    return affinity.translate(rod_plan(), x, y)


def base2d():
    return unary_union([base_plan(), rib_plan(), cj_plan(), pj_plan()])


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m, x0=AX[0]):
    """x = x0 세로줄에서 자른 모습: 가로 = 앞뒤 d(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.translate((-x0, 0.0, 0.0)).rotate((0.0, 90.0, 0.0)), 0.0)


def draw_curve(f, x0, y0, w, h, angles, ys, marks):
    """막대 자리 곡선(가로 = 편심 각, 세로 = 막대 높이). glm 이 짠 것에서 360도 눈금 자리만 고침"""
    pad = 2
    px0, py0, pw, ph = x0 + pad, y0 + pad, w - 2 * pad, h - 2 * pad
    ymin, ymax = min(ys), max(ys)
    span = (ymax - ymin) or 1.0

    def xa(a):
        return px0 + (a if 0 <= a <= 360 else a % 360) / 360.0 * pw

    def ya(v):
        return py0 + (1.0 - (v - ymin) / span) * ph

    for a0, a1, colour, label in marks:
        if a1 < a0:
            f.raw(f'<rect x="{xa(a0):.2f}" y="{py0:.2f}" width="{px0 + pw - xa(a0):.2f}" height="{ph:.2f}" fill="{colour}" fill-opacity="0.18" stroke="none"/>')
            f.raw(f'<rect x="{px0:.2f}" y="{py0:.2f}" width="{xa(a1) - px0:.2f}" height="{ph:.2f}" fill="{colour}" fill-opacity="0.18" stroke="none"/>')
        else:
            f.raw(f'<rect x="{xa(a0):.2f}" y="{py0:.2f}" width="{xa(a1) - xa(a0):.2f}" height="{ph:.2f}" fill="{colour}" fill-opacity="0.18" stroke="none"/>')
        mid = (a0 + ((a1 - a0) % 360) / 2.0) % 360
        f.text(xa(mid), y0 - 5, label, "s", "middle", px=True)
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#94a3b8"/>')
    for gy in (py0, py0 + ph):
        f.raw(f'<line x1="{px0:.2f}" y1="{gy:.2f}" x2="{px0 + pw:.2f}" y2="{gy:.2f}" stroke="#cbd5e1" stroke-dasharray="3 2"/>')
    pts = " ".join(f"{xa(a):.2f},{ya(v):.2f}" for a, v in zip(angles, ys))
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#1d4ed8" stroke-width="2"/>')
    for a in range(0, 361, 90):
        f.text(xa(a), y0 + h + 14, f"{a}도", "s", "middle", px=True)
    f.text(x0 - 4, py0 + 4, f"{ymax:.1f} mm", "s", "end", px=True)
    f.text(x0 - 4, py0 + ph + 4, f"{ymin:.1f} mm", "s", "end", px=True)


def draw():
    out = []
    f = K.Fig(1000, 1100)
    sc = 3.6
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 편심 축 세로줄에서 자른 모습(오른쪽)", "h", "start", px=True)
    oy = 62 + 160.0 * sc
    f.at(150 + 85 * sc, oy, sc)
    f.board(cols=("C", "P"), rows=(2, 14))
    phi = PHI_FIG
    psi = psi_mid(phi % 360)
    f.path(base2d(), C_BASE[0], C_BASE[1], 1.2, 0.9)
    f.path(cam2d(phi), C_CAM[0], C_CAM[1], 1.2, 0.85)
    f.printed(fork2d(psi), 0.9)
    f.path(circ(PIN_D / 2, 64, *pin_center(psi)), "#fdba74", "#b45309", 1.0)
    f.path(rod2d(psi), C_ROD[0], C_ROD[1], 1.2, 0.85)
    f.path(ring2d(*GD), C_RING[0], C_RING[1], 1.0)
    f.path(crank2d(phi), C_CRANK[0], C_CRANK[1], 1.2, 0.75)
    f.path(ring2d(*AX), C_RING[0], C_RING[1], 1.0)
    f.path(ring2d(*PV), C_RING[0], C_RING[1], 1.0)
    hx, hy = handle_pos(phi)
    f.path(circ(HR, 128, *AX), "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.path(circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(*AX, name=AX_H, dy=-12.0)
    f.skewer_end(*PV, name=PV_H, dy=-14.0)
    f.skewer_end(*GD, name=GD_H, dy=-9.5)
    f.arc_arrow(AX[0], AX[1], 30.0, 140, 220)
    f.label(AX[0] + EC * math.cos(math.radians(phi)) - 12.0, AX[1] - 6.0, -78, 92, "편심", "end")
    f.label(AX[0] - 3.0, JT[1] + 1.0, -78, 140, "위 턱", "end")
    f.label(AX[0] + 2.0, B0[1] - 1.0, -78, 74, "아래 턱과 핀", "end")
    f.label(AX[0] + RO - 3.0, AX[1] + 14.0, 8, 145, "갈라진 흔들 팔", "start")
    f.label(PV[0] + 4.0, PV[1] + 6.0, 30, 125, "흔들리는 축(눈)", "start")
    f.label(AX[0] + pad_w() / 2, 62.0, 0, 64, "밸브 막대", "start")
    f.label(hx - 2.0, hy + 2.0, -78, 118, "손잡이", "end")
    f.label(RIB[0] + 1.0, RIB[1] + 2.0, -78, 34, "받침 갈비", "end")
    f.label(15.0, PV[1] - 7.0, 20, 62, "받침", "start")
    # 옆 자름면
    s2 = 3.2
    f.at(760, oy, s2)
    f.text(730, 70, "편심 축 세로줄에서 자른 모습", "t", "start", px=True)
    f.text(730, 88, "(왼쪽이 뒤판, 오른쪽이 앞)", "s", "start", px=True)
    f.path(box(-K.BOARD_T, 30.0, 0.0, 150.0), "#e8d3b0", "#9a7b4f", 1.0)
    p0 = psi_top(90.0)
    dyn = _dyn(90.0, p0)
    for g_ in _slices(side_sec(base_solid())):
        f.path(g_, C_BASE[0], C_BASE[1], 1.0, 0.95)
    for g_ in _slices(side_sec(dyn["편심"])):
        f.path(g_, C_CAM[0], C_CAM[1], 1.0, 0.95)
    for g_ in _slices(side_sec(dyn["흔들 팔"])):
        f.printed(g_, 0.95)
    for g_ in _slices(side_sec(dyn["밸브 막대"])):
        f.path(g_, C_ROD[0], C_ROD[1], 1.0, 0.95)
    for g_ in _slices(side_sec(dyn["손잡이 팔"])):
        f.path(g_, C_CRANK[0], C_CRANK[1], 1.0, 0.95)
    f.path(box(-SK_BACK, AX[1] - K.SKEWER_D / 2, AX_SK - SK_BACK, AX[1] + K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0)
    for g_ in _slices(side_sec(ax_ring())):
        f.path(g_, C_RING[0], C_RING[1], 1.0)
    hd = handle_solid(90.0)
    for g_ in _slices(side_sec(hd)):
        f.path(g_, C_SK[0], C_SK[1], 1.0)
    f.label(-3.0, 40.0, 10, 36, "뒤판", "start", "s")
    f.label(PT / 2, AX[1] + 9.0, 4, 150, "받침", "start", "s")
    f.label(DC, AX[1] + 14.0, 24, 144, "편심", "start", "s")
    f.label(DC, JT[1] + 1.5, 24, 136, "위 턱", "start", "s")
    f.label((ROD0 + ROD1) / 2, 66.0, 30, 46, "밸브 막대", "start", "s")
    f.label((CK0 + CK1) / 2, AX[1] - 15.0, 34, 86, "손잡이 팔", "start", "s")
    f.label(AX_SK - SK_BACK - 1.0, AX[1], 36, 108, "고리·축 꼬치", "start", "s")
    # 막대 자리 곡선
    cur = rod_curve(1.0)
    yc = oy + 40
    f.text(20, yc - 22, "한 바퀴 동안 밸브 막대 높이(실제 입체로 잼, 가로 = 편심이 돈 각, 편심이 오른쪽을 볼 때 0도) — 사인 곡선이에요", "t", "start", px=True)
    draw_curve(f, 110, yc + 8, 780, 150, [a for a, _ in cur], [y for _, y in cur], [])
    y_note = yc + 8 + 150 + 40
    K.notes(f, y_note, [
        "초록 = 받침(굴대 둘과 갈비 한 몸), 파랑 = 편심, 주황 빗금 = 흔들 팔(두 턱·핀 한 몸), 보라 = 밸브 막대, 청록 = 손잡이 팔, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 편심 축 {AX_H}({AX_SK} mm), 팔 축 {PV_H}({PV_SK} mm), 막대 안내 {GD_H}({GD_SK} mm). 손잡이 꼬치({H_SK} mm)는 손잡이 팔에 꽂아요.",
        f"그림은 편심이 시계 방향으로 49도 돌아간 모습(책의 그림과 같은 자세)이에요. 점선 동그라미 = 손잡이가 도는 길(축에서 {HR:g} mm). 화살표 방향(앞에서 보아 시계 반대)으로 돌려요.",
        f"막대는 가운데서 가장 빠르고(편심 1도에 {_CS['vmax']:.3f} mm) 맨 위·맨 아래로 갈수록 느려져요. 따로 멈춰 쉬는 구간은 없어요.",
    ], x=20)
    f.h = y_note + 4 * 18 + 20
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 받침
    s1 = 2.6
    f.text(20, 62, "① 받침 1개 (뒷면이 바닥, 굴대가 위)", "t", "start", px=True)
    f.at(160, 90 + s1 * (AX[1] + 12 - 40), s1)
    g1 = affinity.translate(base2d(), -AX[0], -40.0)
    f.path(g1, C_BASE[0], C_BASE[1], 1.1)
    f.path(circ(CJ_D / 2, 64, 0.0, AX[1] - 40.0), "#bbf7d0", C_BASE[1], 1.1)
    f.path(circ(PJ_D / 2, 64, PV[0] - AX[0], PV[1] - 40.0), "#bbf7d0", C_BASE[1], 1.1)
    f.dimension(0.0, AX[1] - 40 + 15, PV[0] - AX[0], AX[1] - 40 + 15, f"굴대 사이 {PV[0] - AX[0]:g}", (0, -6))
    f.label(0.0, AX[1] - 40 - CJ_D / 2, 20, 42, "편심 굴대", "start", "s")
    f.label(PV[0] - AX[0], PV[1] - 40 - PJ_D / 2, 52, 42, "팔 굴대", "start", "s")
    f.label(RIB[2] - AX[0], 12.0, 18, 6, "갈비", "start", "s")
    yt = 90 + s1 * (AX[1] + 12 - 40) + 26
    f.text(160, yt, f"판 두께 {PT:g}, 편심 굴대 지름 {CJ_D:g}·높이 {CJ_TIP:g}, 팔 굴대 지름 {PJ_D:g}·높이 {PJ_TIP:g}, 갈비 높이 {RIB_D:g}", "s", "start", px=True)
    # ② 편심
    s2 = 4.2
    x2, y2 = 760, 150
    f.text(x2 - 120, 62, "② 편심 1개 (둥근 판이 바닥)", "t", "start", px=True)
    f.at(x2, y2, s2)
    f.path(unary_union([disc_plan(), circ(HUB_R, 64).difference(circ(BORE_D / 2, 64))]), C_CAM[0], C_CAM[1], 1.0)
    f.path(K.hex_shape(0, 0, HEX_A).difference(circ(BORE_D / 2, 64)), "#93c5fd", C_CAM[1], 1.0)
    f.dimension(EC - R, -R - 3, EC + R, -R - 3, f"테 지름 {2 * R:g}", (0, 14))
    f.text(x2, y2 + s2 * R + 44, f"테 중심이 축에서 {EC:g} mm 비켜남, 판 두께 {C1 - C0:g}", "s", px=True)
    f.text(x2, y2 + s2 * R + 62, f"육각 돌기 폭 {HEX_A:g}, 높이 {HX1 - C0:g}, 구멍 지름 {BORE_D:g}", "s", px=True)
    # ③ 흔들 팔
    s3 = 2.6
    x3, y3 = 120, 520
    f.text(20, 400, "③ 갈라진 흔들 팔 1개 (뒷면이 바닥, 눈 보스와 핀이 위)", "t", "start", px=True)
    f.at(x3 - s3 * (AX[0] - RO - 2), y3, s3)
    g3 = affinity.translate(fork2d(0.0), 0.0, -AX[1])
    f.printed(g3, 0.95)
    f.path(circ(PIN_D / 2, 64, B0[0], B0[1] - AX[1]), "#fdba74", "#b45309", 1.0)
    f.dimension(AX[0], -RO - 6, PV[0], -RO - 6, f"턱 가운데 줄에서 눈까지 {PV[0] - AX[0]:g}", (0, 14))
    f.label(AX[0] - JAW_HW, YJ + 2.0, AX[0] - 22, YJ + 12, "위 턱(평평한 면)", "end", "s")
    f.label(B0[0], -YT - PIN_D / 2, AX[0] - 22, -YT - 14, f"아래 턱과 핀(지름 {PIN_D:g})", "end", "s")
    f.line(AX[0] - 12, -YJ, AX[0] - 12, YJ, "dim", True, True)
    f.text(AX[0] - 14, 0.0, f"턱 사이 {2 * YJ:.1f}", "s", "end")
    f.text(x3 + 160, y3 + s3 * (RO + 18), f"두께 {FT:g}, 눈 보스 높이 {BOSS1 - C0:g}, 핀 높이 {PIN_TIP - C0:g}", "s", "start", px=True)
    # ④ 밸브 막대
    s4 = 3.0
    x4, y4 = 560, 440
    f.text(x4 - 60, 400, "④ 밸브 막대 1개 (눕혀서)", "t", "start", px=True)
    f.at(x4, y4, s4)
    f.path(rod_plan(), C_ROD[0], C_ROD[1], 1.0)
    f.line(pad_w() / 2 + 5, 0.0, pad_w() / 2 + 5, -M_ROD_L, "dim", True, True)
    f.text(pad_w() / 2 + 7, -M_ROD_L / 2, f"{M_ROD_L:g}", "s", "start")
    f.dimension(-pad_w() / 2, -M_ROD_L - 4, pad_w() / 2, -M_ROD_L - 4, f"{pad_w():.1f}", (0, 14))
    f.text(x4, y4 + s4 * (M_ROD_L + 4) + 40, f"두께 {ROD1 - ROD0:g}, 눈 구멍 지름 {EYE_BORE:g}", "s", px=True)
    # ⑤ 손잡이 팔
    s5 = 3.0
    x5, y5 = 860, 470
    f.text(x5 - 120, 400, "⑤ 손잡이 팔 1개 (육각 구멍 쪽이 바닥)", "t", "start", px=True)
    f.at(x5, y5, s5)
    hx, hy = handle_xy_local()
    f.path(crank_plan().difference(K.hex_shape(0, 0, HEX_A + 0.4)), C_CRANK[0], C_CRANK[1], 1.0)
    f.path(K.hex_shape(0, 0, HEX_A + 0.4), "#ffffff", C_CRANK[1], 0.9, 1.0, "3 2")
    f.path(K.fit_hole(hx, hy), "#ffffff", C_CRANK[1], 1.0)
    f.dimension(hx, -HUB_C - 4, 0.0, -HUB_C - 4, f"{HR:g}", (0, 14))
    f.text(x5 - 30, y5 + s5 * HUB_C + 52, f"두께 {CK1 - CK0:.1f}, 돋을 높이 {HB1 - CK1:g}", "s", px=True)
    # 꼬치 표
    x0, y0 = 20, 700
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 32 + 44 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 손잡이 팔 끝 돋을 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 18, sk["use"], "s", "start", px=True)
    yb = y0 + 32 + 44 * len(SKEWERS) + 10
    f.text(x0, yb, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(편심 축·팔 축·막대 안내). 두꺼운 것: 없음. 더 살 것: 없음.", "t", "start", px=True)
    big = max(max(p["make"]().bounding_box()[3] - p["make"]().bounding_box()[0], p["make"]().bounding_box()[4] - p["make"]().bounding_box()[1]) for p in PARTS)
    f.text(x0, yb + 24, f"모두 256 mm 출력판 안에 들어가요(가장 큰 받침 {big:.0f} mm).", "s", "start", px=True)
    f.h = yb + 50
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    phi = PHI_FIG
    psi = psi_mid(phi % 360)
    bs = base2d()
    cam = cam2d(phi)
    fk = fork2d(psi)
    rd = rod2d(psi)
    ck = crank2d(phi)
    rings_g = [ring2d(*GD)]
    hx, hy = handle_pos(phi)
    hand = circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy)
    st_title = "편심 축 꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    allsk = [AX_H, PV_H, GD_H]
    steps = [
        dict(cap=GUIDE_CAP0, text=[(-10.0, 100.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침을 대고 {GD_SK} mm 꼬치를 갈비 구멍으로 {GD_H} 에 꼭 끼워요.", new=[bs], sk=[GD_H]),
        dict(cap=f"{AX_SK} mm 꼬치를 {AX_H}, {PV_SK} mm 꼬치를 {PV_H} 에 굴대 속으로 꼭 끼워요.", old=[bs], sk=[AX_H, PV_H], sk_old=[GD_H],
             stack=base_stack + [("받침 판", PT, "old"), ("편심 굴대", CJ_TIP - PT, "old")], stack_title=st_title),
        dict(cap="편심을 편심 굴대에 끼워요. 육각 돌기가 앞이에요.", new=[cam], old=[bs], sk_old=allsk,
             stack=base_stack + [("받침 판", PT, "old"), ("", C0 - PT, "gap"), ("편심", HX1 - C0, "new")], stack_title=st_title),
        dict(cap=f"흔들 팔을 팔 굴대에 끼워요. 두 턱이 편심 위·아래예요. {PV_H} 꼬치에 고리.", new=[fk, ring2d(*PV)], old=[bs, cam], sk_old=allsk),
        dict(cap=f"밸브 막대 눈을 핀에 걸고 세로 홈을 {GD_H} 꼬치에. 고리로 막아요.", new=[rd] + rings_g, old=[bs, cam, fk, ring2d(*PV)], sk_old=allsk),
        dict(cap=f"손잡이 팔을 육각 돌기에 끼우고 {AX_H} 꼬치에 고리.", new=[ck, ring2d(*AX)], old=[bs, cam, fk, rd, ring2d(*PV)] + rings_g, sk_old=allsk,
             stack=base_stack + [("받침 판", PT, "old"), ("", C0 - PT, "gap"), ("편심", HX0 - C0, "old"), ("손잡이 팔", CK1 - HX0, "new"), ("", RING_GAP, "gap"),
                                 ("고리", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"{H_SK} mm 손잡이 꼬치를 손잡이 팔 끝에 꽂아요.", new=[hand], old=[bs, cam, fk, rd, ck, ring2d(*PV), ring2d(*AX)] + rings_g, sk_old=allsk),
        dict(cap="무대를 세우고 손잡이를 돌려요. 막대가 오르내리고 끝에서 느려져요.", old=[bs, cam, fk, rd, ck, hand, ring2d(*PV), ring2d(*AX)] + rings_g, sk_old=allsk,
             spin=[(AX[0], AX[1], 32.0, 140, 220)], arrows=[(AX[0] + 16, 50.0, AX[0] + 16, 62.0), (AX[0] + 22, 62.0, AX[0] + 22, 50.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("C", "P"), rows=(2, 14), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 그림은 무대를 세운 모습으로 그렸어요."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    phi = PHI_FIG
    psi = psi_mid(phi % 360)
    S = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-30, el=16, zoom=1.6),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[dict(kind="print", file="137-base.stl", solid=base_solid())]
                 + [dict(kind="skewer", len=GD_SK, at=GD_H, solid=gd_skewer())]),
            dict(text=S[2], add=[dict(kind="skewer", len=AX_SK, at=AX_H, solid=ax_skewer()), dict(kind="skewer", len=PV_SK, at=PV_H, solid=pv_skewer())]),
            dict(text=S[3], add=[dict(kind="print", file="137-eccentric.stl", solid=cam_solid(phi))]),
            dict(text=S[4], add=[dict(kind="print", file="137-fork.stl", solid=fork_solid(psi)), dict(kind="ring", t=2, solid=pv_ring())]),
            dict(text=S[5], add=[dict(kind="print", file="137-rod.stl", solid=rod_solid(psi))] + [dict(kind="ring", t=2, solid=gd_ring())]),
            dict(text=S[6], add=[dict(kind="print", file="137-crank.stl", solid=crank_solid(phi)), dict(kind="ring", t=2, solid=ax_ring())]),
            dict(text=S[7], add=[dict(kind="skewer", len=H_SK, solid=handle_solid(phi))]),
            dict(text=S[8], add=[]),
        ])
