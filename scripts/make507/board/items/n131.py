# 131 홈 팔과 이 부채꼴(구멍판·출력만으로) — 크랭크 핀이 달린 원판을 손잡이로 돌리면, 핀이 홈 난 팔 속을 미끄러지며 팔을 ±37.5도 흔들고,
# 팔과 한 몸인 이 부채꼴(톱니가 난 부채 모양)이 아래의 랙(톱니 막대)을 곧게 왼쪽·오른쪽으로 오가게 해요.
# 따라 만든 3D 모델: src/mm507/models/m131.ts, 키트 src/mm507/kit/k131.ts(K131·rock131), 설계표 docs/mm507-sheets/131.md. 좌표 mm = 모델 × 50.
#
# 원본(모델): 원판 축 O(0, 1.99)·팔 축 P(0, 1.3) — 축 사이 0.69 : 크랭크 반지름 0.42(판화 510 : 310 px), 원판 반지름 0.5,
#   홈 0.24 ~ 1.14(양 끝 둥근 곳 가운데), 부채꼴 온 바퀴 30개·모듈 0.04(피치 반지름 0.6) 중 이 11개, 랙 이 10개(한가운데 이골)·길이 3.32,
#   랙 안내 둘(x ±1.16). 팔 흔들림 ±37.5도, 랙 왕복 ±0.393. 핀이 팔 끝 쪽(위쪽 호, 255도)을 지날 때 천천히, 축 쪽(아래쪽 호, 105도)을 지날 때 빨리(빠른 되돌아옴).
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 두 축은 받침틀과 한 몸인 고정 굴대(원판 지름 14, 팔 지름 8). 축 사이 34.5 : 크랭크 21 : 피치 반지름 30 : 홈 12~57 은 모델 × 50 그대로.
#     굴대가 받침틀에 붙어 있어 구멍 격자에 맞출 필요가 없어요. 받침틀은 꼬치 넷(F2·P2·G11·O11)으로 뒤판에 걸어요.
#   · 랙 안내: 모델의 네모 구멍 안내 대신, 랙에 긴 홈 둘을 뚫고 꼬치 F2·P2 에 꿴 롤러(굴림통)가 홈 속을 굴러요(113·127 방식).
#     홈이 꼬치에 바로 미끄러지면 이가 아래로 미는 힘(압력각) 때문에 모든 접촉 마찰 0.70 에서 잠겨요 → 롤러로 0.77 이상.
#   · 핀은 원판과 한 몸인 굵은 기둥(지름 10, 모델 4)이고 끝에 꼬치 손잡이 구멍(축에서 21)이 있어요. 팔이 원판 바로 앞을 쓸고 지나가서 핀이 곧 손잡이예요(093 과 같음).
#     핀이 굵어 원판 반지름을 25 → 28 로, 팔 반폭을 4 → 7.8 로 키웠어요.
#   · 랙·부채꼴을 이 하나 어긋나게 끼우지 않게, 조립할 때 손잡이가 될 40 mm 꼬치 하나를 랙 혀 구멍 → 부채꼴 살 구멍 → 받침틀에 꽂아 보고 뽑아요(127 방식).
#   · 멈칫함을 줄이려고 이 사이 틈 1.0 → 0.5, 핀·홈 틈 한쪽 0.3 → 0.25. 그러면 랙이 들려 이가 낄 수 있어 받침틀에 랙 들림 턱 둘(틈 0.25)을 달고,
#     부품이 제 무게로 내려앉은 자리에서 팔 축과 랙 피치선 사이가 피치 반지름이 되게 팔 굴대를 낮췄어요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 앞뒤(z) 쌓기: 받침틀 판 0~3(꼬치·굴대 둘레 받침 ~4.5, 위 꼬치 자리 ~7.5, 팔 받침 기둥 지름 12 ~14.2, 원판 굴대 지름 14 ~12.8, 팔 굴대 지름 8 ~30) · 원판 5~13(판 5~9, 통·둥근 턱 ~13, 핀 ~30)
#   · 팔·부채꼴 14.6~24.6(앞 통 ~28) · 랙 14.6~24.6(혀 22.2~24.6, 부채꼴 앞 홈 20.4~ 속) · 롤러 5~24.9(뒤 턱 5~14) · 다리 25.2~30.6(팔 굴대 자리 28.4~) · 고리 31~33 · 롤러 꼬치 끝 38 · 손잡이 꼬치 20~60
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

NO = 131
NAME = "홈 팔과 이 부채꼴"
MODEL = "m131"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K131, × 50 mm) ═════════════════
M_AXD = (1.99 - 1.3) * K.UNIT          # 축 사이 34.5
M_CR = 0.42 * K.UNIT                   # 크랭크 반지름 21
M_DISC = 0.5 * K.UNIT                  # 원판 반지름 25
M_MOD = 0.04 * K.UNIT                  # 모듈 2
M_ZS, M_NT = 30, 11                    # 부채꼴 온 바퀴 이 30, 난 이 11
M_RP = M_ZS * M_MOD / 2                # 피치 반지름 30
M_SLOT = (0.24 * K.UNIT, 1.14 * K.UNIT)   # 홈 양 끝 둥근 곳 가운데 12, 57
M_ZR = 10                              # 랙 이 10
M_RACK_HALF = 1.66 * K.UNIT            # 랙 반길이 83
M_GUIDE_X = 1.16 * K.UNIT              # 랙 안내 x ±58
M_SWING = math.degrees(math.asin(M_CR / M_AXD))   # 팔 흔들림 ±37.5
M_STROKE = M_RP * M_SWING * DEG        # 랙 왕복 반폭 19.6
M_ARM_HALF = 0.08 * K.UNIT             # 팔 반폭 4
M_PIN_R = 0.04 * K.UNIT                # 핀 반지름 2

# ═════════════════ 맞물림 치수 ═════════════════
M = M_MOD
ZS = M_ZS
RP = M_RP                              # 30
RB = RP * math.cos(20 * DEG)
PC = math.pi * M                       # 이 간격 6.28 (부채꼴 한 이 = 12도)
BL_S = 0.25                            # 부채꼴 이 두께에서 뺀 틈(피치원 위)
BL_R = 0.25                            # 랙 이 두께에서 뺀 틈(피치선 위)
BACKLASH = BL_S + BL_R                 # 0.5 — 멈춰 있을 때(모두 제 무게로 내려앉은 자리)의 이 사이 틈
RA = RP + 0.75 * M                     # 부채꼴 이끝 반지름 31.5
RF = RP - 1.5 * M                      # 부채꼴 이뿌리 반지름 27
ADD_R = 0.9 * M                        # 랙 이끝이 피치선 위로 1.8
DED_R = 1.25 * M                       # 랙 이뿌리 피치선 아래 2.5
T_R = math.pi * M / 2 - BL_R           # 랙 이 두께(피치선) 2.64
TAN20 = math.tan(20 * DEG)
SPAN = 66.0                            # 이 난 호 반각(이 11개 = 132도, 가장자리는 이골)
PHASE = 6.0                            # 기어 윤곽을 돌려 이 하나의 가운데가 아래(−90도)를 보게

# ═════════════════ 구멍판 자리 ═════════════════
ROLL_H = ("F2", "P2")                  # 롤러 꼬치(받침틀·롤러·다리·고리)
RP_XY = [K.hole(h) for h in ROLL_H]    # (−50, 30) (50, 30)
X_G = RP_XY[1][0]                      # 50
Y_G = RP_XY[0][1]                      # 30
STUB_H = ("G11", "O11")                # 받침틀 위 꼬치(짧음)
ST_XY = [K.hole(h) for h in STUB_H]    # (−40, 120) (40, 120)
ROLL_PLAY = (K.TURN_D - K.SKEWER_D) / 2
FITP = (K.FIT_D - K.SKEWER_D) / 2      # 받침틀이 꼬치 위에서 내려앉는 양
R_ROLL = 6.0                           # 롤러 반지름
R_FLANGE = 8.5                         # 롤러 뒤 턱 반지름(랙이 뒤로 빠지지 않게)
SLOT_GAP = 0.2
SLOT_HW = R_ROLL + SLOT_GAP            # 랙 홈 반폭 6.2
STOP = 22.5                            # 랙 홈 끝이 롤러에 닿는 거리(랙은 19.6 + 틈만큼만 가서 안 닿아요)
SLOT_C = STOP - SLOT_GAP               # 홈 곧은 부분 반길이
RPLAY = SLOT_GAP + ROLL_PLAY           # 랙이 위아래로 노는 양
RK_WALL = 2.5                          # 랙 홈 위·아래 살
Y_ROOT = Y_G + SLOT_HW + RK_WALL       # 랙 이뿌리 선 38.7
YP = Y_ROOT + DED_R                    # 랙 피치선 41.2
Y_TIP = YP + ADD_R
Y_RB = Y_G - SLOT_HW - RK_WALL         # 랙 아랫면 21.3
RK_HALF = M_RACK_HALF                  # 랙 반길이 83(모델 그대로)

# 멈춰 있을 때의 자리(받침틀 좌표): 받침틀은 꼬치 위에 FITP, 롤러는 꼬치 위에 ROLL_PLAY, 랙은 롤러 위에 SLOT_GAP 만큼
# 제 무게로 내려앉고(이가 랙을 미는 힘도 아래쪽), 팔·원판은 굴대 위에 AX_PLAY 만큼 내려앉아요.
# 이 자리에서 축 사이가 꼭 피치 반지름이 되게 팔 굴대를 RS 만큼 낮춰 둬요(틈을 늘 같은 쪽에 모아 이 사이 틈을 작게).
POST_P_D = 8.0                         # 팔 굴대 지름
BORE_P = POST_P_D + 0.4
AX_PLAY = (BORE_P - POST_P_D) / 2      # 팔·원판 굴대 놀음 0.2
# (입체 검사에서 맞닿은 면을 겹침으로 세지 않게 0.01 씩 덜 내려앉혀요)
SK_DY = FITP - 0.01                    # 롤러 꼬치가 받침틀 구멍 안에서 위로 붙은 자리
RO_DY = SK_DY - ROLL_PLAY + 0.01       # 롤러가 꼬치에 얹힌 자리
REST_R = RO_DY - SLOT_GAP + 0.01       # 랙이 롤러에 얹힌 자리(받침틀 좌표, 아래로 약 0.32)
REST_A = -AX_PLAY + 0.01               # 팔·원판이 굴대에 얹힌 자리
RS = REST_A - REST_R                   # 팔 굴대를 낮춘 양 0.125
LIP_GAP = 0.25                         # 받침틀 턱(랙 들림 멈춤)과 멈춰 있는 랙 윗변 사이
LIP_X = (60.0, 68.0)                   # 받침틀 턱 가로 자리(오른쪽, 왼쪽은 거울) — 롤러 턱(반지름 8.5) 바깥, 랙 이 구간 바깥
LIP_H = 6.0

PX, PY = 0.0, YP + RP - RS             # 팔 축 P (0, 71.075)
OX, OY = 0.0, PY + M_AXD               # 원판 축 O (0, 105.575)
P_ = (PX, PY)
O_ = (OX, OY)
AL_S_R = 16.0                          # 부채꼴 맞춤 구멍(팔이 곧게 섰을 때 P 아래 16)
AL_S_XY = (PX, PY + REST_A - AL_S_R)   # 받침틀 맞춤 구멍(멈춰 있는 팔의 맞춤 구멍과 같은 자리)
Y_TAB_H = AL_S_XY[1] - REST_R          # 랙 혀의 맞춤 구멍(랙 좌표 높이)
TAB_HW = 5.4                           # 혀 반폭
T_TAB = 2.4                            # 혀 두께: 랙 앞면과 같은 면에서 뒤로(랙과 한 판이라 앞면을 바닥에 두면 서포트 없이 뽑혀요)
G_POCK = 1.8                           # 혀 뒷면과 부채꼴 앞 홈 바닥 사이(랙 뒤로 0.6 + 팔 앞으로 0.4 + 팔 기움 끝 1.0 쯤을 겹침 검사로 확인)
C_POCK = 1.0                           # 혀가 쓸고 가는 자리 둘레 여유(평면, 이 사이 틈·굴대 놀음·랙 들림)

# 크랭크 원판(핀·손잡이 한 몸)
CR = M_CR                              # 21
PIN_R = 5.0                            # 핀 반지름(지름 10)
PIN_GAP = 0.25                         # 핀과 홈 틈 한쪽
R_DISC = 28.0                          # 원판 반지름(핀 둘레 살 2)
POST_O_D = 14.0                        # 원판 굴대 지름
BORE_O = POST_O_D + 0.4
HUB_R = BORE_O / 2 + 2.5               # 가운데 통 9.7
RING_IN, RING_OUT = 14.0, 17.5         # 둥근 턱(원판 앞, 팔 뒷면 바로 뒤 — 원판이 앞으로 빠지지 않게)

# 홈 팔 + 이 부채꼴
SLOT0, SLOT1 = M_SLOT                  # 12, 57(모델 그대로)
ARM_SHW = PIN_R + PIN_GAP              # 홈 반폭 5.3
ARM_HALF = ARM_SHW + 2.5               # 팔 반폭 7.8
FBOSS_R = 6.5                          # 팔 앞 통(굴대에 길게 걸리게)
SEC_HUB = 10.0                         # 부채꼴 가운데 몸 반지름
SPOKE_HW = 5.0                         # 가운데 살 반폭(맞춤 구멍 자리)
PED_R = 6.0                            # 받침틀 팔 굴대 받침 기둥 반지름(지름 12)
O_PAD_R = 9.0                          # 원판 굴대 둘레 받침(원판 가운데 통이 얹힘)

# ═════════════════ 앞뒤(z) ═════════════════
Z_FR = (0.0, 3.0)                      # 받침틀 판(원판이 기울어도 안 닿게 얇게)
Z_PAD = (0.0, 4.5)                     # 꼬치 자리·굴대 둘레 받침
Z_STUB = (0.0, 7.5)                    # 위 꼬치 자리
Z_PED = (0.0, 14.2)                    # 팔 굴대 받침 기둥(지름 12) — 팔 뒷면이 얹힘
Z_POST_O = (0.0, 12.8)                 # 원판 굴대(지름 14)
Z_POST_P = (0.0, 30.0)                 # 팔 굴대(지름 8, 다리 구멍까지)
Z_DISC = (5.0, 9.0)                    # 원판 판
Z_DHUB = (5.0, 13.0)                   # 가운데 통·둥근 턱
Z_PIN_TOP = 30.0
HOLE_D = 10.0                          # 손잡이 구멍 깊이
Z_HOLE0 = Z_PIN_TOP - HOLE_D           # 20
Z_ARM = (14.6, 24.6)                   # 팔·부채꼴
Z_FBOSS = (Z_ARM[1] - 0.1, 28.0)       # 팔 앞 통
Z_RK = (14.6, 24.6)                    # 랙
Z_TAB = (Z_RK[1] - T_TAB, Z_RK[1])     # 랙 혀 22.2~24.6(랙 앞면과 한 면)
Z_POCK = Z_TAB[0] - G_POCK             # 부채꼴 앞 홈 바닥 20.4 — 홈 아래(뒤)로 부채꼴 이 폭 5.8 이 남는 곳이 가운데 이 몇 개
Z_ROLL = (5.0, 24.9)                   # 롤러
Z_FLANGE = (5.0, 14.0)                 # 롤러 뒤 턱
Z_BR = (26.6, 30.6)                    # 다리 판
Z_BRS = (25.2, Z_BR[0] + 0.1)          # 다리 받침(롤러 꼬치 둘레, 랙 앞을 막음)
Z_BRP = (28.4, Z_BR[1])                # 다리의 팔 굴대 자리(팔 앞 통 앞)
Z_RING = (31.0, 33.0)
SK_R = (45, -7.0, 38.0)                # 롤러 꼬치(뒤판 뒤로 1, 고리 앞으로 5)
SK_ST = (15, Z_STUB[1] - 15.0, Z_STUB[1])   # 위 꼬치(받침틀 앞면까지)
SK_HAN = (40, Z_HOLE0, Z_HOLE0 + 40.0)      # 손잡이 20~60
SKEWERS = [
    dict(len=SK_R[0], count=2, use="롤러 꼬치(받침틀·롤러·다리를 꿰어요, 앞에 얇은 고리 1개씩, 뒤로 1 mm)", at=list(ROLL_H)),
    dict(len=SK_ST[0], count=2, use="받침틀 위 꼬치(받침틀 앞면과 같은 높이까지)", at=list(STUB_H)),
    dict(len=SK_HAN[0], count=1, use="손잡이(조립할 때는 먼저 맞춤 꼬치로 써서 이가 바르게 물렸는지 보고 뽑아요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

RHO_PLA = 1.24e-3
FILL = 0.55
EPS2 = 1e-4
HAND = 10.0
MU_LO = 0.3                            # 힘 계산에서 쓰는 가장 낮은 마찰(마찰이 낮을수록 손잡이 힘이 핀에 크게 걸려요)


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _flip(m):
    """앞뒤를 뒤집어(앞면이 바닥) 놓음"""
    return _place(m.rotate((180.0, 0.0, 0.0)))


# ═════════════════ 운동(닫힌 식) ═════════════════
def pin_xy(th):
    """크랭크 각 th(도, 반시계, 오른쪽 = 0)의 핀 가운데"""
    return (OX + CR * math.cos(th * DEG), OY + CR * math.sin(th * DEG))


def gamma_of(th):
    """팔이 핀을 똑바로 향할 때의 팔 각(도, 곧게 선 때 0, 반시계 +)"""
    x, y = pin_xy(th)
    return math.degrees(math.atan2(y - PY, x - PX)) - 90.0


def pin_dist(th):
    x, y = pin_xy(th)
    return math.hypot(x - PX, y - PY)


def rack_ideal(g):
    """팔 각 g(도) 에 맞물린 랙 자리(피치 반지름 곱하기 각)"""
    return RP * g * DEG


# ═════════════════ 홈 팔 + 이 부채꼴(자기 좌표: 원점 = P, 팔 +y, 이는 −y) ═════════════════
@lru_cache(None)
def gear_outline():
    g = K.CM.involute_gear(ZS, M, s=math.pi * M / 2 - BL_S, ra=RA, rf=RF)
    return affinity.rotate(g, PHASE, origin=(0, 0))


def _wedge(a0, a1, r, n=64):
    pts = [(0.0, 0.0)] + [(r * math.cos((a0 + (a1 - a0) * k / n) * DEG), r * math.sin((a0 + (a1 - a0) * k / n) * DEG)) for k in range(n + 1)]
    return Polygon(pts)


@lru_cache(None)
def sector_teeth_plan():
    """이 난 부채꼴(창·구멍 없음): 기어 윤곽 ∩ 아래 132도 부채꼴"""
    return gear_outline().intersection(_wedge(-90 - SPAN, -90 + SPAN, RA + 3.0)).buffer(0)


@lru_cache(None)
def sector_windows():
    """부채꼴 창 둘: 가장자리 살 3·가운데 살(맞춤 구멍) 사이, 가운데 몸 둘레 밖, 이뿌리 원에서 3 안"""
    inner = _wedge(-90 - SPAN, -90 + SPAN, RF - 3.0).buffer(-3.0)
    ann = circ(RF - 3.0, n=180).difference(circ(SEC_HUB + 2.5, n=96))
    w = inner.intersection(ann).difference(box(-SPOKE_HW, -RA, SPOKE_HW, 0.0))
    return w.buffer(-1.0).buffer(1.0).buffer(0)


@lru_cache(None)
def arm_plan():
    """팔(홈·구멍 포함) + 부채꼴 + 가운데 몸, 자기 좌표"""
    body = unary_union([sector_teeth_plan(), circ(SEC_HUB, n=96), K.stadium((0.0, 0.0), (0.0, SLOT1), 2 * ARM_HALF)])
    holes = unary_union([K.stadium((0.0, SLOT0), (0.0, SLOT1), 2 * ARM_SHW), circ(BORE_P / 2, n=96), sector_windows(),
                         circ(K.FIT_D / 2, (0.0, -AL_S_R), 48)])
    return body.difference(holes).buffer(0)


@lru_cache(None)
def slot_plan():
    return K.stadium((0.0, SLOT0), (0.0, SLOT1), 2 * ARM_SHW)


@lru_cache(None)
def pocket_plan():
    """부채꼴 앞 홈(자기 좌표): 랙 혀가 팔 각 ±41도 내내 부채꼴에 대해 쓸고 가는 자리 + 둘레 C_POCK. 앞 통(반지름 FBOSS_R + 1) 은 남겨요"""
    tab = tab_plan_local()
    sw = []
    for k in range(-82, 83):
        g = 0.5 * k
        t = affinity.translate(tab, RP * g * DEG - PX, REST_R - PY - REST_A)
        sw.append(affinity.rotate(t, -g, origin=(0, 0)))
    return unary_union(sw).buffer(C_POCK).difference(circ(FBOSS_R + 1.0, n=96)).buffer(0)


@lru_cache(None)
def arm_asm():
    """팔·부채꼴 입체(자기 좌표 xy, z 는 조립 높이): 판 − 앞 홈(랙 혀가 지나는 곳) + 앞 통"""
    body = K.prism(arm_plan().union(circ(BORE_P / 2 + 0.5, n=96)).buffer(0), *Z_ARM) - K.prism(pocket_plan(), Z_POCK, Z_ARM[1] + 1.0)
    body = body + K.prism(circ(FBOSS_R, n=96), *Z_FBOSS)
    return body - _cyl(BORE_P / 2, Z_ARM[0] - 1, Z_FBOSS[1] + 1, 0, 0, 96)


def arm_plan_at(g, dx=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(arm_plan(), g, origin=(0, 0)), PX + dx, PY + dy)


def arm_solid(g, dx=0.0, dy=0.0, tilt=0.0, tilt_axis="x", dz=0.0):
    m = arm_asm().rotate((0.0, 0.0, g))
    if tilt:
        zc = (Z_ARM[0] + Z_FBOSS[1]) / 2
        m = m.translate((0, 0, -zc)).rotate((tilt if tilt_axis == "x" else 0.0, tilt if tilt_axis == "y" else 0.0, 0.0)).translate((0, 0, zc))
    return m.translate((PX + dx, PY + dy, dz))


def arm_print():
    """팔 뒷면을 바닥에, 앞 통이 위로(서포트 없음)"""
    return _place(arm_asm())


# ═════════════════ 크랭크 원판(핀·손잡이 구멍 한 몸, 자기 좌표: 원점 = O, 핀은 +x) ═════════════════
@lru_cache(None)
def disc_asm():
    plate = K.prism(circ(R_DISC, n=180), *Z_DISC)
    hub = K.prism(circ(HUB_R, n=96), *Z_DHUB)
    ring = K.prism(circ(RING_OUT, n=128).difference(circ(RING_IN, n=128)), *Z_DHUB)
    pin = _cyl(PIN_R, Z_DISC[0], Z_PIN_TOP, CR, 0.0, 96)
    body = plate + hub + ring + pin
    holes = _cyl(BORE_O / 2, Z_DISC[0] - 1, Z_DHUB[1] + 1, 0, 0, 96) + _cyl(K.FIT_D / 2, Z_HOLE0, Z_PIN_TOP + 1, CR, 0.0, 48)
    return body - holes


def disc_solid(th, dx=0.0, dy=0.0, tilt=0.0, tilt_axis="x", dz=0.0, with_handle=False):
    m = disc_asm()
    if with_handle:
        m = m + _sk(CR, 0.0, SK_HAN[1], SK_HAN[2])
    m = m.rotate((0.0, 0.0, th))
    if tilt:
        zc = (Z_DHUB[0] + Z_POST_O[1]) / 2
        m = m.translate((0, 0, -zc)).rotate((tilt if tilt_axis == "x" else 0.0, tilt if tilt_axis == "y" else 0.0, 0.0)).translate((0, 0, zc))
    return m.translate((OX + dx, OY + dy, dz))


def handle_solid(th):
    x, y = pin_xy(th)
    return _sk(x, y + REST_A, SK_HAN[1], SK_HAN[2])


def disc_print():
    """원판 뒷면을 바닥에, 핀이 위로(서포트 없음)"""
    return _place(disc_asm())


def disc_plan_at(th):
    g = unary_union([circ(R_DISC, n=180), circ(PIN_R, (CR, 0.0), 64)])
    return affinity.translate(affinity.rotate(g, th, origin=(0, 0)), OX, OY)


# ═════════════════ 랙(긴 홈 둘 + 가운데 맞춤 구멍) ═════════════════
def _w(y):
    """랙 이의 반폭(높이 y)"""
    return T_R / 2 - (y - YP) * TAN20


@lru_cache(None)
def rack_plan_local():
    """랙 평면(x 는 랙 가운데 기준, y 는 조립 높이): 이 10개(한가운데 x = 0 은 이골) + 몸통 − 홈 둘 − 맞춤 구멍"""
    teeth = []
    for k in range(-M_ZR // 2, M_ZR // 2):
        xc = (k + 0.5) * PC
        y0 = Y_ROOT - 0.3
        teeth.append(Polygon([(xc - _w(y0), y0), (xc + _w(y0), y0), (xc + _w(Y_TIP), Y_TIP), (xc - _w(Y_TIP), Y_TIP)]))
    body = box(-RK_HALF, Y_RB, RK_HALF, Y_ROOT)
    slots = unary_union([K.stadium((sx * X_G - SLOT_C, Y_G), (sx * X_G + SLOT_C, Y_G), 2 * SLOT_HW) for sx in (-1, 1)])
    return unary_union([body] + teeth).difference(slots).buffer(0)


@lru_cache(None)
def tab_plan_local():
    """랙 혀(랙 앞면과 한 면, 부채꼴 앞 홈 속으로 올라가 맞춤 구멍을 품음), 랙 좌표"""
    return unary_union([box(-TAB_HW, Y_ROOT - 3.0, TAB_HW, Y_TAB_H), circ(TAB_HW, (0.0, Y_TAB_H), 64)]).buffer(0)


def tab_plan_holed():
    return tab_plan_local().difference(circ(K.FIT_D / 2, (0.0, Y_TAB_H), 48)).buffer(0)


def rack_plan_at(s, dy=0.0):
    return affinity.translate(rack_plan_local(), s, dy)


@lru_cache(None)
def rack_zone_local():
    return rack_plan_local().intersection(box(-RK_HALF, Y_ROOT - 3.0, RK_HALF, Y_TIP + 1.0)).buffer(0)


@lru_cache(None)
def rack_asm():
    """랙 판 + 혀. 혀는 랙 앞면과 같은 면(앞 2.4)에서 랙 몸통(가운데 이 몇 개 사이를 메움)으로부터 위로 올라가 부채꼴 앞 홈 속을 지나요"""
    hole = _cyl(K.FIT_D / 2, Z_TAB[0] - 1, Z_RK[1] + 1, 0.0, Y_TAB_H, 48)
    return K.prism(rack_plan_local(), *Z_RK) + K.prism(tab_plan_local(), *Z_TAB) - hole


@lru_cache(None)
def rack_zone_asm():
    return K.prism(rack_zone_local(), *Z_RK)


def rack_solid(s, dy=0.0, dz=0.0, zone=False):
    return (rack_zone_asm() if zone else rack_asm()).translate((s, dy, dz))


def rack_print():
    """앞면을 바닥에(혀도 앞면과 한 면이라 바닥에 닿음, 서포트 없음)"""
    return _flip(rack_asm())


# ═════════════════ 받침틀(두 굴대 한 몸) · 롤러 · 다리 ═════════════════
BAR_W = 10.0
PAD_R = 7.0


Y_LIP = Y_ROOT + REST_R + LIP_GAP     # 받침틀 턱 아랫면(멈춰 있는 랙 윗변 위 LIP_GAP)
Z_LIP = (0.0, Z_RK[1] - 0.3)


def lip_plans():
    """받침틀 턱 둘(랙이 들려 부채꼴 쪽으로 다가가지 않게 막음)"""
    return [box(sx * LIP_X[0], Y_LIP, sx * LIP_X[1], Y_LIP + LIP_H) if sx > 0 else box(-LIP_X[1], Y_LIP, -LIP_X[0], Y_LIP + LIP_H) for sx in (1, -1)]


@lru_cache(None)
def frame_pad_plan():
    return unary_union([circ(PAD_R, p) for p in RP_XY + ST_XY] + [circ(PAD_R, AL_S_XY), circ(O_PAD_R, O_)])


@lru_cache(None)
def frame_base_plan():
    g = [frame_pad_plan()]
    for p in ST_XY:
        g.append(LineString([p, O_]).buffer(BAR_W / 2, 32))
    g.append(LineString([O_, P_]).buffer(BAR_W / 2, 32))
    for p in RP_XY + [AL_S_XY]:
        g.append(LineString([P_, p]).buffer(BAR_W / 2, 32))
    for sx in (-1, 1):                 # 롤러 자리에서 턱까지 판
        g.append(box(min(sx * X_G, sx * LIP_X[1]), Y_G - 4.0, max(sx * X_G, sx * LIP_X[1]), Y_LIP + LIP_H))
    return unary_union(g)


@lru_cache(None)
def frame_plan():
    g = frame_base_plan()
    for p in RP_XY + ST_XY + [AL_S_XY]:
        g = g.difference(K.fit_hole(*p))
    return g.buffer(0)


@lru_cache(None)
def frame_asm():
    m = K.prism(frame_base_plan(), *Z_FR)
    m = m + K.prism(unary_union([circ(PAD_R - 0.2, p) for p in RP_XY] + [circ(O_PAD_R - 0.2, O_)]), Z_FR[1] - 0.1, Z_PAD[1])
    m = m + K.prism(unary_union([circ(PAD_R - 0.2, p) for p in ST_XY]), Z_FR[1] - 0.1, Z_STUB[1])
    m = m + _cyl(PED_R, Z_FR[1] - 0.1, Z_PED[1], *P_, 96) + _cyl(POST_P_D / 2, Z_PED[1] - 0.1, Z_POST_P[1], *P_, 96)
    m = m + _cyl(POST_O_D / 2, Z_PAD[1] - 0.1, Z_POST_O[1], *O_, 128)
    m = m + K.prism(unary_union(lip_plans()), Z_FR[1] - 0.1, Z_LIP[1])
    for p in RP_XY + ST_XY + [AL_S_XY]:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_STUB[1] + 1.0, p[0], p[1], 48)
    return m


def frame_print():
    return _place(frame_asm())


@lru_cache(None)
def roller_asm():
    """롤러: 뒤 턱(랙이 뒤로 빠지지 않게) + 굴림통, 자기 좌표 원점 = 꼬치"""
    m = _cyl(R_FLANGE, *Z_FLANGE, 0, 0, 96) + _cyl(R_ROLL, Z_FLANGE[1] - 0.1, Z_ROLL[1], 0, 0, 96)
    return m - _cyl(K.TURN_D / 2, Z_ROLL[0] - 1, Z_ROLL[1] + 1, 0, 0, 64)


def roller_solid(p, dx=0.0, dy=RO_DY):
    return roller_asm().translate((p[0] + dx, p[1] + dy, 0.0))


def roller_print():
    return _place(roller_asm())


BR_BAR = 12.0                          # 다리 팔 폭(앞으로 당길 때 휨 15 아래)
BR_PAD_P = 6.5


@lru_cache(None)
def bridge_plan():
    g = [circ(PAD_R, p) for p in RP_XY] + [circ(BR_PAD_P, P_)]
    for p in RP_XY:
        g.append(LineString([P_, p]).buffer(BR_BAR / 2, 32))
    g = unary_union(g)
    for p in RP_XY:
        g = g.difference(K.fit_hole(*p))
    return g.difference(circ(BORE_P / 2, P_)).buffer(0)


@lru_cache(None)
def bridge_asm():
    """다리: 판(26.6~30.6) + 롤러 꼬치 둘레 받침(25.2~, 랙 앞을 막음), 팔 굴대 자리는 뒤에서 판 자리(28.4~, 팔 앞 통이 들어감)"""
    holes = unary_union([K.fit_hole(*p) for p in RP_XY])
    stand = unary_union([circ(PAD_R - 0.3, p) for p in RP_XY]).difference(holes)
    plate = bridge_plan().difference(circ(BR_PAD_P + 1.0, P_)).buffer(0)
    ppad = circ(BR_PAD_P + 1.2, P_).intersection(bridge_plan()).buffer(0)
    return K.prism(plate, *Z_BR) + K.prism(stand, *Z_BRS) + K.prism(ppad, *Z_BRP)


def bridge_print():
    """다리 앞면을 바닥에(받침·자리가 위로, 서포트 없음)"""
    return _flip(bridge_asm())


PARTS = [
    dict(file="131-disc.stl", label="크랭크 원판 + 핀(손잡이 구멍) 한 몸", count=1, make=disc_print, pose="원판 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="131-arm.stl", label="홈 팔 + 이 부채꼴(이 11개) 한 몸", count=1, make=arm_print, pose="팔 앞면을 바닥에 놓고 뒤 통이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="131-rack.stl", label="랙(이 10개 + 긴 홈 둘 + 맞춤 구멍 난 혀)", count=1, make=rack_print, pose="앞면(혀가 있는 면)을 바닥에 놓고 뽑아요(서포트 없음)"),
    dict(file="131-frame.stl", label="받침틀(원판 굴대·팔 굴대 한 몸, 꼬치 구멍 넷 + 맞춤 구멍 하나 + 랙 들림 턱 둘)", count=1, make=frame_print,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대·턱이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="131-roller.stl", label="롤러(굴림통, 뒤에 넓은 턱)", count=2, make=roller_print, pose="넓은 턱을 바닥에 놓고 세워 뽑아요(서포트 없음)"),
    dict(file="131-bridge.stl", label="다리(롤러 꼬치 둘의 끝과 팔 굴대의 끝을 앞에서 함께 잡아 줘요)", count=1, make=bridge_print, pose="납작하게 눕혀 뽑아요(서포트 없음)"),
]


# ═════════════════ 움직임 흉내(실제 윤곽을 움직여 봄) ═════════════════
@lru_cache(None)
def sector_zone():
    """맞물림 계산용 부채꼴(이 둘레만)"""
    return sector_teeth_plan().difference(circ(RF - 2.0, n=180)).buffer(0)


def sector_at(g, dx=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(sector_zone(), g, origin=(0, 0)), PX + dx, PY + dy)


def rack_zone_at(s, dy=0.0):
    return affinity.translate(rack_zone_local(), s, dy)


def ov2(g, s, dy=0.0, adx=0.0, ady=0.0):
    """dy·ady 는 멈춰 있는 자리(REST_R·REST_A)에서 더 비킨 양"""
    return sector_at(g, adx, ady + REST_A).intersection(rack_zone_at(s, dy + REST_R)).area


def push_s(g, s, dirn, dy=0.0, lim=6.0, st=0.05):
    """부채꼴 각 g 에서 랙 s 가 겹치면 dirn 쪽으로 밀어 겹침 0 인 가장 가까운 자리(이가 닿은 자리)"""
    if ov2(g, s, dy) <= 0.0:
        return s
    x = s
    while abs(x - s) < lim:
        x += dirn * st
        if ov2(g, x, dy) <= 0.0:
            lo, hi = x - dirn * st, x
            for _ in range(16):
                mid = (lo + hi) / 2
                if ov2(g, mid, dy) <= 0.0:
                    hi = mid
                else:
                    lo = mid
            return hi
    return None


def arm_band(th):
    """핀이 홈 속에 있게 하는 팔 각 범위(도): 핀 가운데가 홈 가운데 선에서 옆으로 PIN_GAP 안"""
    g0, d = gamma_of(th), pin_dist(th)
    a = math.degrees(math.asin(PIN_GAP / d))
    return g0 - a, g0 + a


@lru_cache(None)
def drive(direction=1, revs=3, step=1.0, th0=90.0):
    """손잡이를 direction(+1 반시계, −1 시계) 으로 th0 부터 revs 바퀴 돌림. 팔은 핀이 홈 벽을 밀 때만 돌고(틈 안에선 그대로),
    랙은 부채꼴 이가 밀 때만 가요(겹침 0 인 가장 가까운 자리). 돌려주는 값: [(크랭크 각, 팔 각, 랙 자리)]"""
    n = int(round(360 * revs / step))
    g, s = gamma_of(th0), rack_ideal(gamma_of(th0))
    if ov2(g, s) > 0:
        s = push_s(g, s, 1) or s
    rec = []
    for k in range(n + 1):
        th = th0 + direction * step * k
        lo, hi = arm_band(th)
        g_new = min(max(g, lo), hi)
        if g_new != g:
            dirn = 1 if g_new > g else -1
            ns = push_s(g_new, s, dirn)
            if ns is None:
                raise RuntimeError(f"랙이 막힘 {th}")
            s = ns
            g = g_new
        rec.append((th, g, s))
    return tuple(rec)


def _extrema(rec, per):
    """두 번째 바퀴부터: 랙이 가장 오른쪽·왼쪽에 간 크랭크 각과, 오른쪽으로 가는 동안·왼쪽으로 가는 동안 돈 크랭크 각"""
    seg = rec[per:2 * per + 1]
    smax = max(r[2] for r in seg)
    smin = min(r[2] for r in seg)
    # 랙이 끝에 머무는 구간(헛돎)의 가운데를 끝 자리로 잡음
    imx = [i for i, r in enumerate(seg) if r[2] >= smax - 1e-6]
    imn = [i for i, r in enumerate(seg) if r[2] <= smin + 1e-6]
    return smin, smax, imx, imn, seg


@lru_cache(None)
def motion_stats():
    out = {}
    for d in (1, -1):
        rec = drive(d)
        per = 360
        smin, smax, imx, imn, seg = _extrema(rec, per)
        # 오른쪽으로 가는(랙 자리가 늘어나는) 크랭크 각 수, 왼쪽으로 가는 수, 서 있는 수
        right = sum(1 for a, b in zip(seg, seg[1:]) if b[2] > a[2] + 1e-9)
        left = sum(1 for a, b in zip(seg, seg[1:]) if b[2] < a[2] - 1e-9)
        still = per - right - left
        dev = max(abs(r[2] - rack_ideal(gamma_of(r[0]))) for r in rec)
        drift = max(abs(rec[k][2] - rec[k + per][2]) for k in range(per, len(rec) - per))
        out[d] = dict(smin=smin, smax=smax, right=right, left=left, still=still, dev=dev, drift=drift,
                      gmin=min(r[1] for r in rec), gmax=max(r[1] for r in rec))
    return out


def dead_band_by_cause(pin_play, backlash, bore_disc, bore_arm):
    """방향을 바꿀 때 랙이 멈칫하는 크랭크 각(한 번에, 도)을 원인별로 어림: 팔 끝 자리 둘레에서 팔 각은 크랭크 각의 제곱으로만 줄어(phi = 끝 − k 곱하기 각²)
    팔 쪽 헐거움(핀 쪽 틈 나누기 핀 거리 + 이 쪽 틈 나누기 피치 반지름, 라디안)을 다 지나는 데 sqrt(헐거움 / k) 가 걸려요. 틈은 모두 지름으로 잰 틈(mm)"""
    h = 1e-4
    phi = lambda t: math.atan2(M_AXD + CR * math.sin(t), CR * math.cos(t))   # noqa: E731
    te = math.pi + math.asin(CR / M_AXD)
    k = (2.0 * phi(te) - phi(te + h) - phi(te - h)) / (2.0 * h * h)
    d = math.sqrt(M_AXD ** 2 - CR ** 2)
    deg = lambda sl: math.degrees(math.sqrt(sl / k))   # noqa: E731
    s_pin, s_bl, s_bore = pin_play / d, backlash / RP, (bore_disc + bore_arm) / d + bore_arm / RP
    return dict(k=k, d=d, pin=deg(s_pin), backlash=deg(s_bl), bores=deg(s_bore), sim=deg(s_pin + s_bl), all=deg(s_pin + s_bl + s_bore))


def quick_return_ideal():
    """틈 없는 닫힌 식으로: 팔이 가장 왼쪽·오른쪽에 서는 크랭크 각과 두 호의 각"""
    a = math.degrees(math.asin(CR / M_AXD))
    th_r = 180.0 + a                    # 팔이 가장 반시계(랙 가장 오른쪽) — 핀이 왼쪽 아래
    th_l = -a                           # 팔이 가장 시계(랙 가장 왼쪽) — 핀이 오른쪽 아래
    lower = (th_l - (th_r - 360.0))     # 반시계로 돌 때 th_r → th_l(아래쪽 호, 축 쪽)
    return th_l, th_r, lower, 360.0 - lower


# ═════════════════ 맞물림 입체 겹침(놀음·기움 넣어) ═════════════════
TILT_A = math.degrees(math.atan((BORE_P - POST_P_D) / (Z_FBOSS[1] - Z_ARM[0])))     # 팔이 굴대 위에서 가장 기운 각
TILT_D = math.degrees(math.atan((BORE_O - POST_O_D) / (Z_POST_O[1] - Z_DHUB[0])))  # 원판이 굴대 위에서 가장 기운 각
FREE_NEED = 0.30                       # 멈춰 있을 때 피치원 위 이 사이 틈
FREE_NEED_W = 0.10                     # 가장 나쁜 놀음(랙을 턱까지 들어 올림 등)에서도 남아야 할 틈


@lru_cache(None)
def sector_zone_asm():
    return K.prism(sector_zone(), *Z_ARM)


def sector_solid(g, dx=0.0, dy=0.0, tilt=0.0, tilt_axis="x"):
    m = sector_zone_asm().rotate((0.0, 0.0, g))
    if tilt:
        zc = (Z_ARM[0] + Z_FBOSS[1]) / 2
        m = m.translate((0, 0, -zc)).rotate((tilt if tilt_axis == "x" else 0.0, tilt if tilt_axis == "y" else 0.0, 0.0)).translate((0, 0, zc))
    return m.translate((PX + dx, PY + dy, 0.0))


def free_window(s, dyr=0.0, adx=0.0, ady=0.0, tilt=0.0, tax="x"):
    """랙을 s(멈춰 있는 자리에서 위아래 dyr)에 두고 부채꼴(멈춰 있는 자리에서 축이 adx·ady 비킴, tilt 도 기움)을 돌려 입체가 전혀 안 겹치는 팔 각 범위를 이상 각에서 잰 값(도)"""
    rk = rack_solid(s, dyr + REST_R, 0.0, zone=True)
    g0 = s / RP / DEG
    free = lambda d: vol(sector_solid(g0 + d, adx, ady + REST_A, tilt, tax) ^ rk) <= 1e-6   # noqa: E731
    c = next((d for d in sorted((0.05 * k for k in range(-30, 31)), key=abs) if free(d)), None)   # 0.05도씩(틈이 좁은 자세에서 틈을 건너뛰지 않게)
    if c is None:
        return None
    out = []
    for sg in (-1, 1):
        lo, hi = 0.0, 5.0
        while hi - lo > 0.03:
            m = (lo + hi) / 2
            if free(c + sg * m):
                lo = m
            else:
                hi = m
        out.append(c + sg * lo)
    return out[0], out[1]


@lru_cache(None)
def mesh_windows():
    """랙 자리 한 피치 안 6곳 × 놀음(멈춰 있는 자리에서: 랙을 받침틀 턱까지 들어 올림, 팔 축 위·옆, 팔 기움 x·y 양쪽, 들어 올림과 기움을 함께)에서 안 겹치는 팔 각 범위.
    팔·랙은 멈춰 있을 때 이미 가장 아래(팔은 랙 쪽, 랙은 팔 반대쪽)라 더 가까워지는 놀음은 랙을 들어 올리는 것뿐이고, 받침틀 턱이 LIP_GAP 에서 막아요"""
    lift = LIP_GAP
    cases = [("멈춰 있을 때", 0, 0, 0, 0, "x"), (f"랙을 받침틀 턱까지 들어 올림({lift:g})", lift, 0, 0, 0, "x"),
             (f"팔 축 위로 {2 * AX_PLAY:g}", 0, 0, 2 * AX_PLAY, 0, "x"), (f"팔 축 옆으로 {AX_PLAY:g}", 0, AX_PLAY, AX_PLAY, 0, "x"),
             (f"랙 들림 + 팔 축 옆으로", lift, AX_PLAY, AX_PLAY, 0, "x")]
    for sg in (1, -1):
        for ax in ("x", "y"):
            nm = f"팔 기움 {'' if sg > 0 else '−'}{TILT_A:.1f}도({'가로축' if ax == 'x' else '세로축'})"
            cases.append((nm, 0, 0, -REST_A, sg * TILT_A, ax))          # 끝까지 기운 팔은 굴대 구멍 두 모서리가 굴대에 닿아 가운데에 있어요
            cases.append(("랙 들림 + " + nm, lift, 0, -REST_A, sg * TILT_A, ax))
    res = []
    for name, dyr, adx, ady, tl, tax in cases:
        worst, none, inc = 99.0, 0, True
        for i in range(6):
            s = -PC / 2 + i * PC / 5
            w = free_window(s, dyr, adx, ady, tl, tax)
            if w is None:
                none += 1
                continue
            worst = min(worst, w[1] - w[0])
            inc &= w[0] <= 1e-9 <= w[1] or (abs(dyr) + abs(ady) + abs(adx) + abs(tl)) > 0
        res.append((name, worst, none, inc, FREE_NEED if name == "멈춰 있을 때" else FREE_NEED_W))
    return res


# ═════════════════ 랙 안내 잠김 한계(이가 미는 힘 + 마찰, 127 과 같은 방법) ═════════════════
ALPHA = 20 * DEG
LOCK_NEED = 0.5 * 1.4 * 1.1
LOCK_SLIDE = math.tan(math.pi / 4 - ALPHA / 2)
V_ROLL = PY - Y_G                      # 팔 축에서 롤러 줄까지 아래로 41.2
V_TIP = RP - ADD_R
V_ROOT = RP + DED_R


def roll_drag(mu):
    k = mu * (K.TURN_D / 2) / R_ROLL
    return k / math.sqrt(max(1e-9, 1 - k * k))


def guide_capacity(mu, m, sf, uc, vc, slide=False, mut=None, seized=False):
    """랙이 부채꼴 이에 밀려 m(+1 오른쪽, −1 왼쪽)으로 갈 때. 이가 미는 힘 1(옆면에 수직, 압력각 20도 + 이 옆면 마찰)이 이 닿는 점(가로 uc, 축 아래 거리 vc)에 걸려요.
    랙은 두 롤러(가로 ±X_G, 축 아래 V_ROLL)의 위·아래 끝에서 홈 벽이 눌리고(n1, n2), 롤러 끌림이 가는 쪽 반대로 걸려요. 랙 가운데 줄에서 가는 쪽 반대로 일을 하는
    부하 q 를 이가 미는 힘의 몇 배 이길지 풀어요. q ≤ 0 이면 잠김"""
    mut = mu if mut is None else mut
    g = mu if (slide or seized) else roll_drag(mu)
    rc = K.SKEWER_D / 2 if slide else R_ROLL
    fx = m * math.cos(ALPHA) - sf * mut * math.sin(ALPHA)
    fy = math.sin(ALPHA) + sf * mut * m * math.cos(ALPHA)
    xs = (-X_G, X_G)
    best = None
    for c1 in (-1, 1):
        for c2 in (-1, 1):
            ys = [V_ROLL + c1 * rc, V_ROLL + c2 * rc]
            A = np.array([[-m * g * c1, -m * g * c2, -m],
                          [1.0, 1.0, 0.0],
                          [xs[0] + ys[0] * m * g * c1, xs[1] + ys[1] * m * g * c2, V_ROLL * m]])
            b = np.array([-fx, -fy, -(uc * fy - vc * fx)])
            try:
                n1, n2, q = np.linalg.solve(A, b)
            except np.linalg.LinAlgError:
                continue
            if c1 * n1 >= -1e-9 and c2 * n2 >= -1e-9:
                best = q if best is None else min(best, q)
    return best


def contact_points():
    return [(uc, vc) for uc in (-6.0, 0.0, 6.0) for vc in (V_TIP + 0.3, RP, RA)]


def capacity_at(mu, slide=False, seized=False):
    worst = 1e9
    for m in (1, -1):
        for sf in (1, -1):
            for uc, vc in contact_points():
                q = guide_capacity(mu, m, sf, uc, vc, slide=slide, seized=seized)
                if q is None:
                    return -1.0
                worst = min(worst, q)
    return worst


@lru_cache(None)
def lock_mu(slide=False, seized=False):
    mu, step, prev = 0.0, 0.05, 0.0
    while mu < 5.0:
        mu += step
        if capacity_at(mu, slide, seized) <= 1e-9:
            lo, hi = prev, mu
            while hi - lo > 0.002:
                mid = (lo + hi) / 2
                if capacity_at(mid, slide, seized) <= 1e-9:
                    hi = mid
                else:
                    lo = mid
            return lo
        prev = mu
    return 5.0


def chain_ok(mu, th):
    """크랭크 각 th 에서 손잡이 → 핀·홈 → 팔 굴대 → 이 → 랙 이 모두 같은 마찰 mu 로 돌 수 있는지: 랙 쪽에서 부하 0, 이가 미는 힘 1 을 낼 때
    팔에 필요한 핀 힘 N(팔 굴대 둘레 마찰·홈 벽 마찰 돌림 포함)과 원판에 필요한 손 돌림힘(원판 굴대 둘레 마찰 포함)이 양수로 풀리면 참"""
    x, y = pin_xy(th)
    d = pin_dist(th)
    t = ((x - PX) / d, (y - PY) / d)
    nvec = (-t[1], t[0])
    # 팔: N·d − mu·N·PIN_R(홈 벽 마찰이 P 둘레로 거스름) − mu·r_P·|반력| = 이 돌림 RB + 이 마찰 거스름(이 높이 차 어림 mu·2M)
    T_need = RB + mu * 2 * M
    # 반력 ≈ N 과 이 힘 1 의 합(가장 나쁜 쪽: 같은 방향)
    a = d - mu * PIN_R - mu * POST_P_D / 2 * (1 + mu)
    if a <= 0:
        return False, None
    N = (T_need + mu * POST_P_D / 2 * (1 + mu)) / a
    lever = (x - OX) * nvec[1] - (y - OY) * nvec[0]
    rt = (x - OX) * t[1] - (y - OY) * t[0]
    T_hand = N * (abs(lever) + mu * abs(rt)) + mu * POST_O_D / 2 * N * (1 + mu)
    return T_hand > 0, N


@lru_cache(None)
def chain_lock_mu():
    """앞 고리(핀·팔 굴대·원판 굴대)가 같은 마찰로 잠기기 시작하는 계수(0.05 씩, 5 까지)"""
    mu = 0.0
    while mu < 5.0:
        mu += 0.05
        if not all(chain_ok(mu, th)[0] for th in range(0, 360, 5)):
            return mu - 0.05
    return 5.0


@lru_cache(None)
def rack_mass():
    return vol(rack_asm()) * RHO_PLA * FILL


# ═════════════════ 손 10 의 힘이 지나가는 길(억지로 돌리거나 밀 때) ═════════════════
Z_C = (Z_ARM[0] + Z_ARM[1]) / 2        # 핀·홈, 이가 닿는 높이 19.6
Z_HAND = SK_HAN[2] - 7.5               # 손가락이 누르는 높이(꼬치 끝 15 mm 의 가운데)
ARM_TIP = SLOT1 + ARM_HALF             # 팔 끝(축에서) 64.8


@lru_cache(None)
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


def _geom_slot(th):
    x, y = pin_xy(th)
    d = pin_dist(th)
    t = ((x - PX) / d, (y - PY) / d)
    nv = (-t[1], t[0])
    lever = (x - OX) * nv[1] - (y - OY) * nv[0]
    rt = (x - OX) * t[1] - (y - OY) * t[0]
    return (x, y), d, t, nv, lever, rt


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def tooth_force(tau):
    """팔에 걸린 돌림힘 tau(반시계 +)를 붙잡힌 랙이 받을 때 부채꼴 이에 걸리는 힘(이 닿는 점 (0, YP), 압력각 20도)"""
    F = abs(tau) / RB
    return (-F * math.cos(ALPHA), F * math.sin(ALPHA)) if tau > 0 else (F * math.cos(ALPHA), F * math.sin(ALPHA))


@lru_cache(None)
def load_cases():
    """힘이 지나가는 모든 경우: [(이름, 크랭크 각, 원판에 걸린 힘들 [(fx, fy, z)], 팔 굴대 반력 (fx, fy, z), 이 힘 크기, 핀 힘 N)]
    가) 랙(또는 부채꼴)을 붙잡고 손잡이 꼬치를 HAND 로 아무 방향(15도 씩)에 민다 — 원판 돌림힘을 홈 벽이 받아요. 홈 벽 힘 N 은 손 돌림힘을
        (핀 힘의 팔 길이 + 마찰 MU_LO 곱하기 미끄럼 쪽 팔 길이)로 나눈 값(팔이 멈추는 끝 자리 근처에선 핀 힘의 팔 길이가 0 에 가까워 마찰이 받아요).
    나) 원판을 붙잡고(테두리를 쥠) 랙을 HAND 로 민다 / 다) 팔 끝을 HAND 로 민다 — 팔 돌림힘을 핀이 받아요(N = 돌림힘 ÷ (핀 거리 − 마찰 0.5 곱하기 핀 반지름))."""
    out = []
    ths = [k * 15 * DEG for k in range(24)]
    for th in np.arange(0.0, 360.0, 5.0):
        (x, y), d, t, nv, lever, rt = _geom_slot(th)
        rpin = (x - OX, y - OY)
        for a in ths:
            h = (HAND * math.cos(a), HAND * math.sin(a))
            T = _cross(rpin, h)
            if abs(T) < 1e-9:
                continue
            N = abs(T) / (abs(lever) + MU_LO * abs(rt))
            sg = -math.copysign(1.0, T)
            fn = sg * math.copysign(1.0, lever) * N
            ff = sg * math.copysign(1.0, rt) * MU_LO * N if abs(rt) > 1e-9 else 0.0
            Fsp = (fn * nv[0] + ff * t[0], fn * nv[1] + ff * t[1])           # 홈이 핀을 미는 힘
            Fap = (-Fsp[0], -Fsp[1])                                          # 핀이 팔을 미는 힘
            tau = _cross((x - PX, y - PY), Fap)
            Ft = tooth_force(tau)
            Rp = (-(Fap[0] + Ft[0]), -(Fap[1] + Ft[1]))
            out.append(("가", float(th), [(h[0], h[1], Z_HAND), (Fsp[0], Fsp[1], Z_C)], (Rp[0], Rp[1], Z_C), math.hypot(*Ft), N))
        for nm, tau0 in (("나", HAND * RP), ("다", HAND * ARM_TIP)):
            for sgn in (1, -1):
                tau = sgn * tau0                                              # 밀어서 팔에 건 돌림힘(반시계 +)
                N = abs(tau) / (d - 0.5 * PIN_R)                              # 홈 벽 마찰이 P 둘레로 거스르는 몫까지 넣은 가장 큰 핀 힘
                Fap = (-sgn * N * nv[0], -sgn * N * nv[1])                    # 붙잡힌 원판의 핀이 팔을 미는 힘(돌림힘을 거스름)
                Fsp = (-Fap[0], -Fap[1])
                if nm == "나":                                                # 랙을 가로로 밀면 랙 이가 부채꼴 이를 이 옆면에 수직으로 밀어요
                    F = HAND / math.cos(ALPHA)
                    Fin = (sgn * F * math.cos(ALPHA), F * math.sin(ALPHA))
                else:                                                         # 팔 끝을 팔에 수직으로 밀어요
                    g = gamma_of(th) * DEG
                    Fin = (-sgn * HAND * math.cos(g), -sgn * HAND * math.sin(g))
                Rp = (-(Fap[0] + Fin[0]), -(Fap[1] + Fin[1]))
                out.append((nm, float(th), [(Fsp[0], Fsp[1], Z_C)], (Rp[0], Rp[1], Z_C), HAND / math.cos(ALPHA) if nm == "나" else 0.0, N))
    return out


def _bend(forces, z):
    """높이 z 단면의 굽힘(N·mm): 그 위(앞)의 힘들 곱하기 높이 차를 방향 그대로 더함"""
    mx = sum(f[0] * (f[2] - z) for f in forces if f[2] > z)
    my = sum(f[1] * (f[2] - z) for f in forces if f[2] > z)
    return math.hypot(mx, my)


@lru_cache(None)
def pin_sections():
    """핀 단면(원판을 실제로 잘라 핀 원 둘레만): [(z, 단면 계수)]"""
    m = disc_asm()
    out = []
    z = Z_DISC[1] + 0.2
    while z < Z_PIN_TOP - 0.5:
        sl = K.D.man_slice(m, z).intersection(circ(PIN_R + 0.02, (CR, 0.0), 64))
        comp = [q for q in getattr(sl, "geoms", [sl]) if q.area > 1.0]
        if comp:
            out.append((z, _modulus(max(comp, key=lambda q: q.area))))
        z += 0.5
    return out


@lru_cache(None)
def post_sections(which):
    """받침틀 굴대 단면(받침틀을 실제로 잘라 굴대 둘레만): [(z, 단면 계수)]"""
    m = frame_asm()
    c, r, z0, z1 = (O_, POST_O_D / 2 + 0.3, Z_PAD[1] + 0.05, Z_POST_O[1] - 0.5) if which == "O" else (P_, PED_R + 0.3, Z_FR[1] + 0.05, Z_C)
    out = []
    z = z0
    while z < z1:
        sl = K.D.man_slice(m, z).intersection(circ(r, c, 96))
        if not sl.is_empty:
            out.append((z, _modulus(sl)))
        z += 0.5
    return out


def tooth_root_thickness(gear=True):
    """이뿌리 쪽 두께: 부채꼴은 이뿌리 원 바로 밖(0.3)에서 실제 윤곽을 잘라 이 하나가 차지한 길이(가운데 값), 랙은 이뿌리 선의 이 폭"""
    if gear:
        g_in = sector_teeth_plan().intersection(circ(RF + 0.3, n=720).exterior.buffer(0.01))
        ls = sorted(p.length for p in getattr(g_in, "geoms", [g_in]))
        return ls[len(ls) // 2] / 2
    return 2 * _w(Y_ROOT)


@lru_cache(None)
def stress_path():
    """경우마다 손 힘이 지나가는 길의 응력(N/제곱 mm)과 한계"""
    cs = load_cases()
    ps, pO, pP = pin_sections(), post_sections("O"), post_sections("P")
    best = {}

    def put(k, v, lim, info):
        if k not in best or v > best[k][0]:
            best[k] = (v, lim, info)
    Fmax, Nmax, Nwhere = 0.0, 0.0, None
    for nm, th, fdisc, Rp, Ft, N in cs:
        for z, zm in ps:
            put("크랭크 핀(층 사이)", _bend(fdisc, z) / zm, 10.0, (nm, th, z))
        for z, zm in pO:
            put("원판 굴대(층 사이)", _bend(fdisc, z) / zm, 10.0, (nm, th, z))
        for z, zm in pP:
            put("팔 굴대·받침 기둥(층 사이)", _bend([Rp], z) / zm, 10.0, (nm, th, z))
        Fmax = max(Fmax, Ft)
        if N > Nmax:
            Nmax, Nwhere = N, (nm, th)
    b = Z_POCK - Z_ARM[0]                  # 가운데 이 몇 개는 앞 홈(랙 혀 자리) 때문에 이 폭이 이만큼만 남아요 — 가장 좁은 폭으로 셈
    F_tip = Fmax * RB / RA
    h_g, t_g = RA - RF, tooth_root_thickness(True)
    put(f"부채꼴 이뿌리(이 폭 {b:.1f})", 6 * F_tip * h_g / (b * t_g ** 2), 15.0, None)
    h_r, t_r = Y_TIP - Y_ROOT, tooth_root_thickness(False)
    put(f"랙 이뿌리(이 폭 {b:.1f})", 6 * F_tip * h_r / (b * t_r ** 2), 15.0, None)
    zs_sk = math.pi * K.SKEWER_D ** 3 / 32
    put("손잡이 꼬치 휨(구멍 입구까지)", HAND * (Z_HAND - Z_PIN_TOP) / zs_sk, 35.0, None)
    # 팔 뿌리: 핀 힘이 팔을 휘게 함. 홈이 시작하는 곳(팔 축에서 SLOT0 − ARM_SHW)부터 단면이 홈 둘레 두 살뿐이라 거기서 재요
    t_a = Z_ARM[1] - Z_ARM[0]
    zarm = t_a * ((2 * ARM_HALF) ** 3 - (2 * ARM_SHW) ** 3) / (12 * ARM_HALF)
    r_root = SLOT0 - ARM_SHW
    marm, marm_w = max((N * (pin_dist(th) - r_root), (nm, th)) for nm, th, f, R, Ft, N in cs)
    put("팔 뿌리(홈 둘레 두 살)", marm / zarm, 15.0, marm_w)
    ex = extra_loads()
    put("다리 팔(앞으로 당길 때)", ex["bar"], 15.0, None)
    put("다리 팔 굴대 자리(두께 2.2)", ex["seat"], 15.0, None)
    put("받침틀 턱(랙을 들어 올릴 때, 층 사이)", ex["lip"], 10.0, None)
    return best, dict(Fmax=Fmax, Nmax=Nmax, Nwhere=Nwhere, n=len(cs), tg=t_g, tr=t_r, r_root=r_root, marm_w=marm_w, ex=ex)


def frame_tip_pull(force, z_force, y_pivot, anchors):
    """받침틀을 뒤판 쪽으로 기울여 뽑으려는 힘: 뒤판과 나란히 아래로 force 가 앞 z_force 에 걸리면 받침틀은 아랫변(y_pivot)을 축으로 넘어가려 하고,
    꼬치마다 아랫변에서 떨어진 거리에 비례해 뽑히는 힘을 받아요(굳은 판). 돌려주는 값: (모멘트, {이름: 뽑는 힘})"""
    arms = [(n_, y - y_pivot) for n_, y in anchors if y - y_pivot > 0]
    moment = force * z_force
    c = moment / math.fsum(d * d for _, d in arms)
    return moment, {n_: c * d for n_, d in arms}


@lru_cache(None)
def extra_loads():
    """손 10 이 앞뒤로 걸리는 길: (1) 손잡이를 앞으로 당기면 원판 → 팔 → 다리 자리(두께 2.2) → 다리 팔 둘 → 롤러 꼬치 고리. 다리는 두 꼬치에 걸린 브이 판이라
    팔 굴대 자리에 걸린 힘을 반씩 받아 팔 길이만큼 휘어요. 자리 판은 팔 앞 통 고리 가운데(반지름 rc)에서 다리 팔 뿌리(반지름 BR_PAD_P + 1)까지 외팔로 셈.
    (2) 손잡이를 뒤판과 나란히 아래로 누르면 받침틀이 아랫변을 축으로 넘어가려 해 위 꼬치 둘이 뽑히는 쪽으로 힘을 받아요.
    (3) 랙을 손으로 들어 올리면 받침틀 턱 둘이 반씩 막아요(턱은 서서 뽑혀 층이 가로지름)"""
    L = math.hypot(X_G - PX, PY - Y_G)
    z_bar = BR_BAR * (Z_BR[1] - Z_BR[0]) ** 2 / 6
    bar = (HAND / 2) * L / z_bar
    rc = (BORE_P / 2 + FBOSS_R) / 2
    t_s = Z_BRP[1] - Z_BRP[0]
    seat = (HAND / 2) * (BR_PAD_P + 1.0 - rc) / (BR_BAR * t_s ** 2 / 6)
    y_piv = frame_plan().bounds[1]
    mom, pulls = frame_tip_pull(HAND, Z_HAND, y_piv, [(h, p[1]) for h, p in zip(ROLL_H + STUB_H, RP_XY + ST_XY)])
    w_l, h_l = LIP_X[1] - LIP_X[0], LIP_H
    lip = (HAND / 2) * ((Z_RK[0] + Z_RK[1]) / 2 - Z_FR[1]) / (w_l * h_l ** 2 / 6)
    return dict(bar=bar, seat=seat, lip=lip, L=L, pulls=pulls, mom=mom, y_piv=y_piv, ring_pull=HAND / 2)


# ═════════════════ 자리(입체) ═════════════════
BOARD_HOLES = ROLL_H + STUB_H


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in BOARD_HOLES:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def roll_skewer(p):
    return _sk(p[0], p[1] + SK_DY, SK_R[1], SK_R[2])


def stub_skewer(p):
    return _sk(*p, SK_ST[1], SK_ST[2])


def ring_solids():
    return [_ring(*p, Z_RING[0]) for p in RP_XY]


def align_solid():
    """맞춤 꼬치(손잡이 꼬치 40 mm 를 먼저 씀): 랙 혀 구멍 → 부채꼴 가운데 살 구멍 → 받침틀 맞춤 구멍(끝은 뒤판 앞면에 닿음)"""
    return _sk(*AL_S_XY, 0.0, SK_HAN[0])


def arm_rest(g, **kw):
    return arm_solid(g, 0.0, REST_A, **kw)


def rack_rest(s, dz=0.0):
    return rack_solid(s, REST_R, dz)


def disc_rest(th, **kw):
    return disc_solid(th, 0.0, REST_A, **kw)


def statics():
    s = [(f"{h} 꼬치", roll_skewer(p)) for h, p in zip(ROLL_H, RP_XY)]
    s += [(f"{h} 꼬치", stub_skewer(p)) for h, p in zip(STUB_H, ST_XY)]
    s += [(f"{h} 고리", r) for h, r in zip(ROLL_H, ring_solids())]
    s += [(f"{h} 롤러", roller_solid(p)) for h, p in zip(ROLL_H, RP_XY)]
    s += [("받침틀", frame_asm()), ("다리", bridge_asm()), ("뒤판", board_solid()), ("바닥판", base_solid())]
    return s


def movers(st):
    out = []
    if not st.get("no_disc"):
        out.append(("원판 + 손잡이 꼬치", disc_solid(st["th"], 0.0, 0.0 if st.get("dt") else REST_A, st.get("dt", 0.0), st.get("dax", "x"), st.get("ddz", 0.0), True)))
    if not st.get("no_arm"):
        out.append(("홈 팔 + 부채꼴", arm_solid(st["g"], 0.0, 0.0 if st.get("at") else REST_A, st.get("at", 0.0), st.get("aax", "x"), st.get("adz", 0.0))))
    if not st.get("no_rack"):
        out.append(("랙", rack_solid(st["s"], REST_R + st.get("rdy", 0.0), st.get("rdz", 0.0))))
    return out


DZ_DISC_F = Z_ARM[0] - Z_DHUB[1]       # 원판이 앞으로 갈 수 있는 거리(팔 뒷면까지)
DZ_ARM_F = Z_BRP[0] - Z_FBOSS[1]       # 팔이 앞으로(다리 자리까지)
DZ_RACK_F = Z_BRS[0] - Z_RK[1]         # 랙이 앞으로(다리 받침까지)
DZ_RACK_B = Z_RK[0] - Z_FLANGE[1]      # 랙이 뒤로(롤러 턱까지)


def sample_states():
    rec = drive(1)
    sts = [dict(th=th, g=g, s=s, tag="돌리는 중") for th, g, s in rec[360:720:10]]
    rec2 = drive(-1)
    sts += [dict(th=th, g=g, s=s, tag="거꾸로 돌리는 중") for th, g, s in rec2[360:720:30]]
    smax = max(r[2] for r in rec)
    sts += [dict(th=th, g=g, s=s, tag="랙 끝") for th, g, s in rec[360:720] if abs(s) >= smax - 0.05][::6]
    for th, g, s in rec[360:720:45]:
        sts.append(dict(th=th, g=g, s=s, ddz=DZ_DISC_F - 0.05, adz=DZ_ARM_F - 0.05, rdz=DZ_RACK_F - 0.05, tag="앞으로 놀음 끝"))
        sts.append(dict(th=th, g=g, s=s, rdz=-(DZ_RACK_B - 0.05), tag="랙 뒤로 놀음 끝"))
        sts.append(dict(th=th, g=g, s=s, rdz=DZ_RACK_F - 0.05, adz=-(Z_ARM[0] - Z_PED[1]) + 0.05, tag="랙 앞으로·팔 뒤로 놀음 끝"))
        w = free_window(s, LIP_GAP - 0.05)
        sts.append(dict(th=th, g=s / RP / DEG + ((w[0] + w[1]) / 2 if w else 0.0), s=s, rdy=LIP_GAP - 0.05, no_disc=True, tag="랙을 턱까지 들어 올림"))
        for ax in ("x", "y"):
            for sg in (-1, 1):
                sts.append(dict(th=th, g=g, s=s, dt=sg * TILT_D, dax=ax, no_arm=True, no_rack=True, tag="원판 기움"))
                w = free_window(s, 0.0, 0.0, -REST_A, sg * TILT_A, ax)
                gg = s / RP / DEG + ((w[0] + w[1]) / 2 if w else 0.0)
                sts.append(dict(th=th, g=gg, s=s, at=sg * TILT_A, aax=ax, no_disc=True, tag="팔 기움"))
    return sts


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    states = sample_states()
    for s in states:
        mv = movers(s)
        lab = f"{s['tag']}, 크랭크 {s['th']:.0f}도"
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}({lab}) {v:.3f}")
            for sn, sm in st:
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}({lab}) {v:.3f}")
    return bad, worst, n, len(states)


# ═════════════════ 손가락 자리(손잡이 꼬치 끝 15 mm 를 지름 16 mm 원통으로) ═════════════════
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0


@lru_cache(None)
def finger_gap():
    rec = drive(1)
    best, where = 1e9, None
    st = statics()
    for th, g, s in rec[360:720:15]:
        x, y = pin_xy(th)
        f = _cyl(FING_D / 2, SK_HAN[2] - FING_L, SK_HAN[2], x, y + REST_A, 48)
        for nm, m in [("홈 팔 + 부채꼴", arm_rest(g)), ("랙", rack_rest(s))] + st:
            d = f.min_gap(m, 30.0)
            if d < best:
                best, where = d, (nm, th)
    return best, where


# ═════════════════ 조립 순서(입체 경로) ═════════════════
def assembly_seq():
    return [
        ("받침틀을 뒤판에 댐", [frame_asm()], 40.0, False),
        (f"롤러 꼬치 둘({'·'.join(ROLL_H)})을 받침틀 너머 뒤판까지", [roll_skewer(p) for p in RP_XY], 45.0, False),
        (f"위 꼬치 둘({'·'.join(STUB_H)})을 받침틀 너머 뒤판까지", [stub_skewer(p) for p in ST_XY], 45.0, False),
        ("원판을 원판 굴대에(핀이 위)", [disc_rest(90.0)], 40.0, False),
        ("롤러 둘을 롤러 꼬치에", [roller_solid(p) for p in RP_XY], 40.0, False),
        ("팔 구멍을 팔 굴대에, 홈을 핀에 씌움(팔이 곧게 섬)", [arm_rest(0.0)], 40.0, False),
        ("랙의 홈을 롤러에 씌우며 이를 부채꼴 이에 물리고 혀를 부채꼴 앞 홈에 넣음", [rack_rest(0.0)], 40.0, False),
        ("맞춤 꼬치를 랙 혀 구멍 → 부채꼴 살 구멍 → 받침틀", [align_solid()], 40.0, False),
        ("맞춤 꼬치를 앞으로 뽑음", [align_solid()], 60.0, True),
        ("다리를 롤러 꼬치 둘과 팔 굴대 끝에", [bridge_asm()], 40.0, False),
        ("롤러 꼬치 끝에 고리", ring_solids(), 10.0, False),
        ("뽑은 꼬치를 손잡이로 핀 끝 구멍에", [handle_solid(90.0)], 45.0, False),
    ]


@lru_cache(None)
def assembly_paths():
    placed = [board_solid(), base_solid()]
    out = []
    for name, sols, dist, rem in assembly_seq():
        if rem:
            keep = []
            for p in placed:
                if not any(vol(p ^ x) > vol(x) * 0.99 for x in sols):
                    keep.append(p)
            placed = keep
        worst = 0.0
        k = 0.0
        while k <= dist + 1e-9:
            for s_ in sols:
                m = s_.translate((0.0, 0.0, k))
                for p in placed:
                    worst = max(worst, vol(m ^ p))
            k += 2.0
        out.append((name, worst))
        if not rem:
            placed += sols
    return out


@lru_cache(None)
def misplace_check():
    """맞춤 꼬치 하나가 부채꼴 살 구멍·랙 혀 구멍·받침틀 구멍을 한 줄로 꿰면 랙과 팔이 꼭 바르게 물린 자리에서만 들어감.
    바르게 물린 채(랙 = 피치 반지름 곱하기 팔 각) 원판을 돌리면 두 구멍이 팔이 곧게 설 때만 겹치고, 이 하나 어긋나게 물리면(랙이 이 간격 하나 더 감)
    팔이 곧게 서도 혀 구멍이, 랙을 가운데에 두면 부채꼴 구멍이 비켜나 꼬치가 부품을 뚫어야 해요. 팔 각을 0.5도씩 훑어 가장 작은 겹침을 잼"""
    al = align_solid()
    ok = max(vol(rack_rest(0.0) ^ al), vol(arm_rest(0.0) ^ al), vol(frame_asm() ^ al))
    bad = 1e9
    for sg in (1, -1):
        for k in range(-30, 31):
            g = k * 0.5
            s = RP * g * DEG + sg * PC
            bad = min(bad, vol(rack_rest(s) ^ al) + vol(arm_rest(g) ^ al))
    good_off = min(vol(rack_rest(RP * g * DEG) ^ al) + vol(arm_rest(g) ^ al) for g in (-3.0, -1.5, 1.5, 3.0))
    return ok, bad, good_off


# ═════════════════ 안내 글 ═════════════════
QR_TEXT = (236, 90, 34, 26)            # 학생 글에 적은 잰 값(반시계로 돌 때 랙이 오른쪽으로 가는 크랭크 각, 왼쪽으로 가는 각, 멈칫하는 각 합, 굴대 틈까지 넣은 한 번 멈칫 어림) — check() 가 대조
GUIDE = dict(
    principle="원판에 크랭크 핀(원판 가장자리 가까이 붙은 굵은 기둥)이 있어요. 그 핀이 긴 홈이 파인 팔 속에 끼어 있어요. "
              "원판을 손잡이로 돌리면 핀이 원을 그리며 홈 속을 미끄러져 팔을 왼쪽·오른쪽으로 흔들어요. "
              "팔의 축과 원판의 축 사이(34.5 mm)가 크랭크 반지름(핀이 원판 축에서 떨어진 거리 21 mm)보다 길어요. 그래서 팔은 한 바퀴를 돌지 못하고, 양쪽으로 37.5도씩만 흔들려요. "
              "팔 아래에는 팔과 한 몸인 이 부채꼴(톱니가 난 부채 모양)이 있고, 그 아래의 랙(이가 한 줄로 난 곧은 톱니 막대)과 물려 있어요. "
              "그래서 팔이 흔들리면 랙이 왼쪽·오른쪽으로 곧게 오가요. 랙은 긴 홈 둘에 든 롤러(꼬치에 꿰어 굴러 도는 작은 굴림통)를 타고 곧게만 가요. "
              "이 장치에서 랙은 갈 때는 천천히, 돌아올 때는 빨리 움직여요. 이것을 빠른 되돌아옴이라고 해요. "
              f"손잡이를 앞에서 보아 시계 반대 방향으로 고르게 돌리면, 핀이 팔 끝 쪽(위쪽 큰 호, 원의 일부분)을 지나는 약 {QR_TEXT[0]}도 동안 랙이 오른쪽으로 천천히 가요. "
              f"핀이 팔 축 쪽(아래쪽 작은 호)을 지나는 약 {QR_TEXT[1]}도 동안은 왼쪽으로 빨리 돌아와요. 틈이 없다면 255도와 105도예요. "
              f"방향을 바꿀 때마다 원판이 {QR_TEXT[2] // 2}도쯤(기둥과 구멍 사이 틈까지 더해지면 많아야 {QR_TEXT[3]}도쯤) 도는 동안 랙이 멈칫해요. "
              f"그래서 {QR_TEXT[0]}도와 {QR_TEXT[1]}도에 멈칫하는 {QR_TEXT[2]}도를 더하면 한 바퀴(360도)가 돼요. "
              "이와 이 사이, 핀과 홈 사이에 종이 몇 장 두께의 틈을 일부러 두어서 그래요. 팔이 끝에서 방향을 바꿀 때는 아주 천천히 움직여서, 작은 틈을 지나는 데도 원판이 꽤 돌아야 해요. "
              "틈이 없으면 출력한 부품의 작은 크기 차이 때문에 이가 꽉 걸려서 안 돌아요. "
              "톱니는 랙을 옆으로 밀면서 아래로도 조금 눌러요. 홈이 꼬치에 바로 문질러지면 그 누르는 힘 때문에 뻑뻑해지지만, 롤러가 굴러 주면 훨씬 가벼워요.",
    steps=[
        "꼬치를 표대로 잘라요. 45 mm 2개, 15 mm 2개, 40 mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        "받침틀(굵은 기둥과 가는 기둥, 양옆에 작은 턱이 선 판)을 기둥이 앞으로 오게 뒤판에 대요. F2, P2 에 45 mm 꼬치를 앞에서 받침틀을 지나 뒤판까지 꽂아요. 꼬치가 뒤판 뒤로 1 mm 나오게 해요. "
        "G11, O11 에는 15 mm 꼬치를 꽂아요. 꼬치 끝이 받침틀 앞면과 나란해질 때까지 꽂아요.",
        "크랭크 원판의 가운데 구멍을 위쪽 굴대(받침틀에 선 굵은 기둥)에 끼워 끝까지 밀어요. 핀(원판에 선 굵은 기둥)이 앞으로 와요. 원판이 가볍게 도는지 봐요.",
        "롤러 둘을 넓은 턱이 뒤로 가게 F2, P2 꼬치에 하나씩 끼워 받침틀까지 밀어요. 손가락으로 돌려 잘 도는지 봐요.",
        "원판을 돌려 핀을 맨 위로 보내요. 팔의 구멍을 아래쪽 가는 기둥에, 긴 홈을 핀에 맞춰 씌워 뒤로 밀어요. 팔이 곧게 서요.",
        "랙(가운데에 혀, 곧 위로 솟은 작은 판이 있는 톱니 막대)을 이가 위로, 혀가 있는 면이 앞으로 오게 들어요. 긴 홈 둘을 두 롤러에 맞춰요. "
        "랙의 이를 부채꼴의 이 사이에, 혀를 부채꼴 앞면의 얕은 홈에 맞춰 뒤로 밀어요. 랙을 롤러에 얹은 채로 밀어요. 위로 들면 받침틀 양옆의 턱에 걸려요.",
        "40 mm 꼬치로 이가 바르게 물렸는지 봐요. 팔이 곧게 선 채로 꼬치를 랙 혀의 작은 구멍에 꽂아요. 꼬치를 그 뒤 부채꼴 가운데 살(가운데 쪽의 가는 부분)의 구멍으로 지나 받침틀까지 밀어요. "
        "끝까지 들어가면 바르게 물린 거예요. 안 들어가면 원판을 조금씩 돌려 보세요. 그래도 안 되면 팔을 앞으로 빼서 이 한 개만큼 옮겨 다시 물려요. 확인했으면 꼬치를 뽑아 둬요.",
        "다리(브이 모양 판)를 F2, P2 꼬치와 가는 기둥 끝에 함께 끼워 밀어요. 그다음 F2, P2 꼬치 끝에 얇은 고리를 1개씩 끼워요.",
        "뽑아 둔 40 mm 꼬치를 핀 끝의 작은 구멍에 바닥까지 꽂아요. 이 꼬치가 손잡이예요. 손잡이의 끝 15 mm 부분을 잡고 시계 반대 방향으로 천천히 돌려요. "
        "랙이 오른쪽으로 천천히 갔다가 왼쪽으로 빨리 돌아와요. 반대로도 돌려 봐요.",
    ],
    ask=["손잡이를 고르게 돌리면서 랙이 오른쪽으로 갈 때와 왼쪽으로 돌아올 때 어느 쪽이 더 빠른지 보세요. 핀이 원판의 어디를 지날 때 빠른가요? 왜 그럴까요?",
         "손잡이를 반대 방향으로 돌리면 빠른 쪽이 바뀌나요? 핀이 팔 축에 가까울 때와 멀 때, 팔이 흔들리는 빠르기는 어떻게 다를까요?"],
    simplify=[],
    note="뽑는 자세는 이래요. 원판은 뒷면을 바닥에 놓고 핀이 위로 서게 해요. 팔은 뒷면을 바닥에 놓아요. 받침틀은 뒤판에 닿는 면을 바닥에 놓고 기둥과 턱이 위로 서게 해요. "
         "롤러는 넓은 턱을 바닥에 놓고 세워요. 랙과 다리는 앞면을 바닥에 놓아요. 모두 서포트 없이 뽑혀요. "
         "핀과 기둥은 서서 뽑히니 채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 원판과 팔은 기둥 위에서, 롤러는 꼬치 위에서 손가락으로 가볍게 돌아야 해요.",
)
GUIDE["simplify"] = [
    f"축 사이 {M_AXD:g} mm, 크랭크 반지름 {CR:g} mm, 부채꼴 피치 반지름(이가 맞물리는 원의 반지름) {RP:g} mm(온 바퀴 이 {ZS}개 가운데 {M_NT}개), 모듈(이 크기의 기준) {M:g} mm, "
    f"랙 이 {M_ZR}개·길이 {2 * RK_HALF:g} mm, 홈 범위(팔 축에서 {SLOT0:g}~{SLOT1:g} mm)는 모델(책의 기계를 본뜬 3D 설계)의 값에 50 을 곱해 그대로 가져왔어요. 팔이 37.5도 흔들리는 것도 같아요.",
    f"모델은 두 축이 뒤판에서 나온 굴대예요. 여기서는 두 굴대(원판 쪽 지름 {POST_O_D:g} mm, 팔 쪽 지름 {POST_P_D:g} mm)가 받침틀 한 판에 붙어 있어서 두 축 사이가 정확해요. "
    f"받침틀은 꼬치 넷({', '.join(ROLL_H + STUB_H)})으로 뒤판에 걸어요. 그래서 모든 높이를 모델보다 {PY - 65.0:.1f} mm 올렸어요(모델 팔 축 65 mm, 여기 {PY:g} mm).",
    f"모델의 랙 안내는 네모 구멍 둘(가운데에서 양쪽으로 {M_GUIDE_X:g} mm 떨어진 곳)이에요. 여기서는 랙에 긴 홈 둘을 뚫고 꼬치 {ROLL_H[0]}·{ROLL_H[1]}(가운데에서 양쪽으로 {X_G:g} mm 떨어진 곳)에 꿴 롤러가 홈 속을 굴러요. "
    "홈이 꼬치나 네모 구멍에 바로 미끄러지면 톱니가 아래로 누르는 힘 때문에 뻑뻑해져 잠기기 쉬워서 롤러로 바꿨어요. 롤러 뒤의 넓은 턱이 랙을 뒤에서, 다리가 앞에서 막아요.",
    f"모델의 핀은 가늘어요(지름 {2 * M_PIN_R:g} mm). 여기서는 핀을 지름 {2 * PIN_R:g} mm 굵은 기둥으로 하고 끝에 꼬치 손잡이 구멍을 냈어요(손잡이는 모델에 없어요). "
    "팔이 원판 바로 앞을 쓸고 지나가서 원판의 다른 곳에 손잡이를 세우면 팔에 부딪쳐요. 그래서 핀이 곧 손잡이예요. "
    f"핀이 굵어져서 원판 반지름을 {M_DISC:g} mm 에서 {R_DISC:g} mm 로, 팔 반폭을 {M_ARM_HALF:g} mm 에서 {ARM_HALF:g} mm 로 키웠어요. 원판 앞의 둥근 턱은 원판이 앞으로 빠지지 않게 하려는 거예요.",
    f"핀과 홈 사이에 한쪽 {PIN_GAP:g} mm, 이 사이에 {BACKLASH:g} mm 틈을 두어서 랙이 오가는 거리는 모델의 {2 * M_STROKE:.1f} mm 보다 조금 짧고, 방향을 바꿀 때 잠깐 멈칫해요. "
    "받침틀 양옆의 작은 턱(모델에 없어요)은 랙이 들려 이가 너무 깊이 물리지 않게 막아 줘요. 이 턱 덕분에 이 사이 틈을 작게 할 수 있었어요.",
    "랙과 부채꼴을 이 하나 어긋나게 끼우면 랙이 한쪽으로 치우쳐 롤러 홈 끝에 부딪쳐요. 그래서 랙 가운데에 혀를 세워 부채꼴 앞면의 얕은 홈 속으로 지나가게 하고, 손잡이 꼬치를 먼저 맞춤 꼬치로 써서 "
    "혀 구멍과 부채꼴 구멍이 한 줄로 맞는지 본 뒤 뽑아 손잡이로 옮겨요(모델에 없어요). 혀가 부채꼴 앞 홈에 들어가서 가운데 이 몇 개는 이 폭이 조금 좁아요.",
    "부채꼴의 가장자리는 모델처럼 가운데 몸에 닿는 곧은 변이 아니라 팔 축에서 곧게 뻗은 변이에요. 살 사이 창 둘은 모델처럼 뚫었어요.",
]


# ═════════════════ 그림 ═════════════════
ARM_FILL, ARM_LINE = "#fde68a", "#b45309"   # 팔·부채꼴: 노랑(원판 앞)
BR_FILL, BR_LINE = "#bfdbfe", "#1d4ed8"     # 다리(맨 앞): 파랑
RO_FILL, RO_LINE = "#e2e8f0", "#475569"     # 롤러: 회색
TH_FIG = 140.0                              # 그림 자세: 크랭크 140도


def _fig_state(th=TH_FIG):
    rec = drive(1)
    r = min(rec[360:720], key=lambda q: abs(((q[0] - th + 180) % 360) - 180))
    return r


def draw():
    C_ = K.D.C
    th, g, s = _fig_state()
    f = K.Fig(1400, 980)
    f.at(700, 860, 3.6)
    f.text(20, 28, f"{NO:03d} 홈 팔과 이 부채꼴 조립 — 뒤판 정면도(파란 글자 = 꼬치를 꽂는 구멍)", "h", "start", px=True)
    f.board(cols=("A", "U"), rows=(1, 14))
    f.path(frame_plan(), "none", "#7c2d12", 1.0, 1.0, "4 3")
    f.printed(disc_plan_at(th), 0.95)
    for p in RP_XY:
        f.path(circ(R_FLANGE, p), RO_FILL, RO_LINE, 1.0)
    f.printed(rack_plan_at(s), 0.92, hatch="hp2")
    f.path(arm_plan_at(g), ARM_FILL, ARM_LINE, 1.3, 0.92)
    f.path(affinity.translate(tab_plan_holed(), s, 0.0), "#fed7aa", "#9a3412", 1.0, 0.95)
    f.path(bridge_plan(), BR_FILL, BR_LINE, 1.2, 0.25)
    for h, p in zip(ROLL_H + STUB_H, RP_XY + ST_XY):
        f.skewer_end(*p, name=h, dy=(-11 if p[1] < 60 else 7))
    hx, hy = pin_xy(th)
    f.skewer_end(hx, hy, name="")
    f.arc_arrow(OX, OY, R_DISC + 6, 60, 120)
    f.line(-25, Y_RB - 6, 25, Y_RB - 6, "arr", True, True)
    xl, xr = -112.0, 112.0
    f.label(hx, hy, xl, 150, "손잡이 꼬치(핀 끝, 맨 앞)", "end")
    f.label(OX - 20, OY + 12, xl, 136, "크랭크 원판(손으로 돌려요)", "end")
    f.label(OX, OY, xl, 122, "원판 굴대(받침틀 한 몸)", "end")
    gx, gy = PX - (SLOT0 + 30) * math.sin(g * DEG), PY + (SLOT0 + 30) * math.cos(g * DEG)
    f.label(*ST_XY[0], xl, 108, "받침틀(뒤에 가려짐, 점선)", "end")
    f.label(-14.0, PY - 22.0, xl, 80, "이 부채꼴(이 11개, 팔과 한 몸)", "end")
    f.label(-60.0, Y_ROOT - 2, xl, 60, "랙(이 10개)", "end")
    f.label(RP_XY[0][0] - 5, Y_G + 5, xl, 44, "롤러(긴 홈 속을 굴러요)", "end")
    f.label(-(LIP_X[0] + LIP_X[1]) / 2, Y_LIP + LIP_H / 2, xl, 30, "받침틀 턱(랙이 들리지 않게)", "end")
    f.label(gx, gy, xr, 150, "홈 팔(핀이 홈 속을 미끄러져요)", "start")
    f.label(PX, PY, xr, 108, "팔 굴대(받침틀 한 몸)", "start")
    f.label(25.0, 50.0, xr, 86, "다리(맨 앞, 파랑)", "start")
    f.label(40.0, Y_G, xr, 62, "랙의 긴 홈", "start")
    f.label(s + TAB_HW, Y_TAB_H - 8.0, xr, 128, "랙 혀(부채꼴 앞 홈 속, 맞춤 구멍)", "start")
    f.label(0.0, Y_RB - 6, xr, 22, "랙이 왼쪽·오른쪽으로 오가요", "start")
    K.notes(f, 880, [
        "● 주황 빗금 = 원판·랙(출력), 노랑 = 홈 팔과 이 부채꼴(원판 앞), 회색 원 = 롤러, 파랑 = 맨 앞의 다리, 갈색 점선 = 뒤에 가려진 받침틀, 붉은 선 = 부채꼴 앞 홈 속을 지나가는 랙의 혀.",
        f"● 축 사이 {M_AXD:g} : 크랭크 반지름 {CR:g} 이라 팔은 양쪽으로 37.5도씩만 흔들리고, 랙은 약 {2 * M_STROKE:.0f} mm 오가요(틈만큼 조금 짧아요).",
        f"● 시계 반대로 돌리면 랙이 약 {QR_TEXT[0]}도 동안 오른쪽으로 천천히, 약 {QR_TEXT[1]}도 동안 왼쪽으로 빨리 가요(빠른 되돌아옴).",
        "● 손잡이 꼬치 끝 15 mm 쪽을 잡고 돌려요. 원판·팔은 받침틀의 기둥에, 롤러는 꼬치에 꿰어 돌아요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 홈 팔과 이 부채꼴 조립 그림")

    # ───── 부품 그림 ─────
    q = K.Fig(1300, 1000)
    q.text(20, 28, f"{NO:03d} 부품 — 출력 6가지(7개) + 꼬치 자르기 표", "h", "start", px=True)
    q.at(190, 300, 3.0)
    dp = disc_plan_at(0.0)
    q.printed(affinity.translate(dp, -OX, -OY), 1.0)
    q.path(circ(BORE_O / 2), "#ffffff", C_["part_s"], 1.2)
    q.path(circ(K.FIT_D / 2, (CR, 0.0)), "#ffffff", C_["part_s"], 1.2)
    q.path(circ(RING_OUT).difference(circ(RING_IN)), "none", C_["part_s"], 0.8, 1.0, "3 2")
    q.dimension(0, -R_DISC - 4, CR, -R_DISC - 4, f"크랭크 {CR:g}", (0, 14))
    q.text(0, R_DISC + 10, "크랭크 원판 1개", "s")
    q.text(0, R_DISC + 5, f"지름 {2 * R_DISC:g}, 핀 지름 {2 * PIN_R:g}(손잡이 구멍)", "s")
    q.at(560, 330, 3.0)
    q.path(arm_plan(), ARM_FILL, ARM_LINE, 1.2)
    q.path(pocket_plan().intersection(arm_plan()), "none", "#9a3412", 0.9, 1.0, "3 2")
    q.dimension(ARM_HALF + 4, SLOT0, ARM_HALF + 4, SLOT1, f"홈 {SLOT0:g}~{SLOT1:g}", (48, 0))
    q.dimension(-RP, -RA - 4, 0, -RA - 4, f"피치 반지름 {RP:g}", (0, 14))
    q.text(0, ARM_TIP + 9, "홈 팔 + 이 부채꼴 1개(한 몸)", "s")
    q.text(0, ARM_TIP + 4, f"이 {M_NT}개(모듈 {M:g}), 앞 통 지름 {2 * FBOSS_R:g}, 점선 = 앞면 얕은 홈(깊이 {Z_ARM[1] - Z_POCK:.1f}, 랙 혀 자리)", "s")
    q.at(980, 260, 2.2)
    q.printed(affinity.translate(rack_plan_local(), 0.0, -Y_G), 1.0, hatch="hp2")
    q.dimension(-RK_HALF, -SLOT_HW - RK_WALL - 4, RK_HALF, -SLOT_HW - RK_WALL - 4, f"길이 {2 * RK_HALF:g}", (0, 14))
    q.path(affinity.translate(tab_plan_holed(), 0.0, -Y_G), "#fed7aa", "#9a3412", 1.0)
    q.text(0, Y_TAB_H - Y_G + TAB_HW + 5, f"랙 1개: 이 {M_ZR}개, 긴 홈 둘, 맞춤 구멍 난 혀(앞면과 한 면)", "s")
    q.at(300, 735, 2.0)
    q.printed(affinity.translate(frame_plan(), 0.0, -PY), 1.0)
    q.path(circ(POST_O_D / 2, (OX, OY - PY)), "#fde68a", C_["part_s"], 1.2)
    q.path(circ(PED_R, (0.0, 0.0)), "#fde68a", C_["part_s"], 1.2)
    q.path(circ(POST_P_D / 2, (0.0, 0.0)), "#fef3c7", C_["part_s"], 1.0)
    q.text(0, OY - PY + 32, f"받침틀 1개: 원판 굴대(지름 {POST_O_D:g}), 팔 굴대(지름 {POST_P_D:g})", "s")
    q.text(0, OY - PY + 26, "꼬치 구멍 넷 + 맞춤 구멍 하나, 양옆에 랙 들림 턱", "s")
    q.at(640, 740, 3.4)
    q.printed(circ(R_FLANGE).difference(circ(K.TURN_D / 2)), 1.0)
    q.path(circ(R_ROLL), "none", C_["part_s"], 0.9, 1.0, "3 2")
    q.text(0, R_FLANGE + 9, "롤러 2개", "s")
    q.text(0, R_FLANGE + 4, f"굴림통 지름 {2 * R_ROLL:g}, 턱 지름 {2 * R_FLANGE:g}", "s")
    q.at(1000, 740, 2.4)
    q.path(affinity.translate(bridge_plan(), 0.0, -Y_G), BR_FILL, BR_LINE, 1.2)
    q.text(0, PY - Y_G + 18, f"다리 1개(두께 {Z_BR[1] - Z_BR[0]:g})", "s")
    y0 = 880
    q.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s_['len']} mm {s_['count']}개 — {s_['use']}" + (f"  ({', '.join(s_['at'])})" if s_["at"] else "") for s_ in SKEWERS]
    K.notes(q, y0 + 22, rows)
    K.notes(q, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2)."])
    a2 = q.save(f"{NO:03d}-parts.svg", f"{NO:03d} 홈 팔과 이 부채꼴 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    base = [("뒤판", K.BOARD_T, "board")]
    fr0, br0 = frame_plan(), bridge_plan()
    ro0 = [circ(R_FLANGE, p) for p in RP_XY]
    dk0 = disc_plan_at(90.0)
    rk0 = rack_plan_at(0.0)
    tb0 = tab_plan_holed()
    am0 = arm_plan_at(0.0)
    als = circ(K.SKEWER_D / 2 + 0.4, AL_S_XY)
    hd0 = circ(K.SKEWER_D / 2 + 0.4, pin_xy(90.0))
    stk = [("받침틀", Z_PAD[1], "old"), ("", Z_ROLL[0] - Z_PAD[1], "gap"), ("롤러", Z_ROLL[1] - Z_ROLL[0], "old"),
           ("", Z_BRS[0] - Z_ROLL[1], "gap"), ("다리", Z_BR[1] - Z_BRS[0], "new"), ("", Z_RING[0] - Z_BR[1], "gap")]
    sk4 = list(ROLL_H + STUB_H)
    steps = [
        dict(cap="꼬치를 잘라요: 45 mm 2개, 15 mm 2개, 40 mm 1개. 무대는 똑바로 세워요."),
        dict(cap="받침틀을 뒤판에 대고 F2·P2 에 45 mm, G11·O11 에 15 mm 꼬치를 꽂아요.", new=[fr0], sk=sk4),
        dict(cap="원판 가운데 구멍을 위쪽 굵은 기둥에 끼워요. 핀이 앞으로.", new=[dk0], old=[fr0], sk_old=sk4),
        dict(cap="롤러 둘을 넓은 턱이 뒤로 가게 F2·P2 꼬치에 끼워요.", new=ro0, old=[fr0, dk0], sk_old=sk4),
        dict(cap="핀을 맨 위로. 팔을 가는 기둥과 핀에 씌워 곧게 세워요.", new=[am0], old=[fr0, dk0] + ro0, sk_old=sk4),
        dict(cap="랙을 롤러에 씌워 밀며 이를 물리고 혀를 부채꼴 앞 홈에 넣어요.", new=[rk0, tb0], old=[fr0, dk0, am0] + ro0, sk_old=sk4),
        dict(cap="40 mm 꼬치(주황 점)를 혀 구멍·살 구멍 너머 받침틀까지. 들어가면 뽑아요.", new=[als], old=[fr0, dk0, rk0, am0, tb0] + ro0, sk_old=sk4),
        dict(cap="다리를 끼운 뒤 F2·P2 꼬치 끝에 얇은 고리를 끼워요.", new=[br0], old=[fr0, dk0, rk0, am0, tb0] + ro0, sk_old=sk4,
             stack=base + stk + [("고리", 2, "ring")], stack_title=f"{ROLL_H[0]} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="그 꼬치를 핀 끝 구멍에 꽂아 손잡이로. 시계 반대로 돌려요.", new=[hd0], old=[fr0, dk0, rk0, am0, tb0, br0] + ro0, sk_old=sk4,
             spin=[(OX, OY, R_DISC + 5, 40, 140)], arrows=[(-20, Y_RB - 5, 20, Y_RB - 5)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 홈 팔과 이 부채꼴 — 만드는 순서", steps,
                        cols=("A", "U"), rows=(1, 14), per_row=3, pw=380,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def check():
    rows = []
    # 1 자리
    names = [K.name_of(*p) for p in RP_XY + ST_XY]
    d_rest = (PY + REST_A) - (YP + REST_R)
    ok1 = list(names) == list(ROLL_H + STUB_H) and abs(OY - PY - M_AXD) < 1e-9 and OX == PX == 0.0 and abs(d_rest - RP) < 1e-9 and K.name_of(*AL_S_XY) is None
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위({', '.join(ROLL_H + STUB_H)}), 두 굴대는 받침틀 한 몸이라 축 사이가 정확함, 멈춰 있을 때 팔 축과 랙 피치선 사이가 피치 반지름", ok1,
                      ", ".join(f"{h}({p[0]:g}, {p[1]:g})" for h, p in zip(ROLL_H + STUB_H, RP_XY + ST_XY))
                      + f". 원판 굴대 ({OX:g}, {OY:g}), 팔 굴대 ({PX:g}, {PY:g}) — 축 사이 {OY - PY:g}(모델 0.69 곱하기 50 = {M_AXD:g}). "
                      f"멈춰 있을 때(받침틀 {FITP:.3f}, 롤러 {ROLL_PLAY:g}, 랙 {SLOT_GAP:g}, 팔 {AX_PLAY:g} 씩 제 무게로 내려앉음) 팔 축 {PY + REST_A:.3f}, 랙 피치선 {YP + REST_R:.3f}, 사이 {d_rest:.3f}(피치 반지름 {RP:g}) — "
                      f"그러려고 팔 굴대를 {RS:.3f} 낮춰 놓았어요. 맞춤 구멍({AL_S_XY[0]:g}, {AL_S_XY[1]:.2f})은 뒤판 구멍 자리가 아니라 맞춤 꼬치 끝이 뒤판 앞면에 닿아요"))
    # 2 원본 비율
    a_sw = math.degrees(math.asin(CR / (OY - PY)))
    ok2 = (abs(CR / (OY - PY) - 310 / 510) < 0.005 and abs(CR - M_CR) < 1e-9 and abs(RP - M_RP) < 1e-9 and ZS == M_ZS and abs(M - M_MOD) < 1e-9
           and (SLOT0, SLOT1) == M_SLOT and abs(RK_HALF - M_RACK_HALF) < 1e-9 and abs(a_sw - 37.5) < 0.05)
    rows.append(K.row("원본 그대로: 축 사이 : 크랭크 반지름 = 510 : 310(판화), 부채꼴 피치 반지름 30·이 30개 중 11개·모듈 2, 홈 12~57, 랙 이 10개·길이 166, 팔 흔들림 37.5도", ok2,
                      f"축 사이 {OY - PY:g} : 크랭크 {CR:g} = {(OY - PY) / CR:.3f} (판화 510 : 310 = {510 / 310:.3f}, 모델 0.69 : 0.42 = {0.69 / 0.42:.3f}). 팔 흔들림 asin({CR:g}/{OY - PY:g}) = {a_sw:.2f}도. "
                      f"피치 반지름 {RP:g}(모델 0.6 곱하기 50), 이 {ZS}개 중 {M_NT}개(호 {2 * SPAN:g}도, 가장자리는 이골), 홈 {SLOT0:g}~{SLOT1:g}(모델 0.24~1.14), 랙 이 {M_ZR}개·반길이 {RK_HALF:g}. "
                      f"바꾼 것: 원판 반지름 {M_DISC:g}→{R_DISC:g}, 핀 지름 {2 * M_PIN_R:g}→{2 * PIN_R:g}, 팔 반폭 {M_ARM_HALF:g}→{ARM_HALF:g}(핀이 손잡이를 겸해 굵어짐)"))
    # 3 이 모양
    tip_g = K.CM.tip_thickness(ZS, M, s=math.pi * M / 2 - BL_S, ra=RA)
    tip_r = 2 * _w(Y_TIP)
    root_g, root_r = tooth_root_thickness(True), tooth_root_thickness(False)
    pa_r, rr_r = PY + REST_A, REST_R
    c_tip_rest = (pa_r - (Y_ROOT + rr_r)) - RA
    c_root_rest = (pa_r - RF) - (Y_TIP + rr_r)
    c_tip_lift, c_root_lift = c_tip_rest - LIP_GAP, c_root_rest - LIP_GAP
    ok3 = min(tip_g, tip_r) >= 1.2 and min(root_g, root_r) >= 3.0 and min(c_tip_rest, c_root_rest) >= 0.95 and min(c_tip_lift, c_root_lift) >= 0.6
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상(부채꼴·랙), 이뿌리 쪽 두께 3 mm 이상, 부채꼴 이끝과 랙 이뿌리·랙 이끝과 부채꼴 이뿌리 사이가 멈춰 있을 때 0.95, 랙을 턱까지 들어 올려도 0.6 이상", ok3,
                      f"부채꼴 이끝 {tip_g:.2f}, 랙 이끝 {tip_r:.2f}, 이뿌리 쪽 부채꼴 {root_g:.2f}·랙 {root_r:.2f}. 부채꼴 이끝 반지름 {RA:g}(랙 이뿌리 선까지 멈춰 있을 때 {c_tip_rest:.2f}, 들어 올리면 {c_tip_lift:.2f}), "
                      f"이뿌리 반지름 {RF:g}(랙 이끝까지 {c_root_rest:.2f}, {c_root_lift:.2f}). 이 두께에서 부채꼴 {BL_S:g}·랙 {BL_R:g} 빼서 이 사이 틈 {BACKLASH:g}"))
    # 4 맞물림 입체(놀음·기움)
    mw = mesh_windows()
    ok4 = all(none == 0 and w * DEG * RP >= need for _, w, none, inc, need in mw) and all(inc for _, w, none, inc, need in mw)
    rows.append(K.row(f"부채꼴·랙 입체 맞물림: 랙을 한 피치 안 6곳에 두고, 멈춰 있을 때 이 사이 틈이 피치원 위 {FREE_NEED:g} mm 이상(이상 각을 품음), 놀음 끝(랙을 받침틀 턱까지 들어 올림·팔 축 위·옆·팔 기움)에서도 {FREE_NEED_W:g} mm 이상 남아 이가 끼지 않음", ok4,
                      "; ".join(f"{nm}: {w * DEG * RP:.2f} mm" + (f", 겹치지 않는 각 없는 곳 {none}" if none else "") for nm, w, none, inc, need in mw)
                      + f". 멈춰 있을 때 팔·랙은 이미 놀음의 가장 아래(팔은 랙 쪽, 랙은 팔 반대쪽)라 더 다가가는 놀음은 랙을 손으로 들어 올리는 것뿐이고, 받침틀 턱 둘이 {LIP_GAP:g} mm 에서 막아요"
                      f"(턱이 없으면 롤러 홈·구멍 틈만큼 {2 * RPLAY:g} 들려 이 사이 틈이 모자라요). 팔 기움 {TILT_A:.2f}도 = 굴대 구멍 틈 {BORE_P - POST_P_D:.1f} 나누기 팔이 굴대에 걸친 길이 {Z_FBOSS[1] - Z_ARM[0]:.1f}. "
                      "가장 좁은 틈은 0.05도씩 찾아요(좁은 틈을 건너뛰지 않게)"))
    # 5 움직임 흉내 + 빠른 되돌아옴
    ms = motion_stats()
    a, b = ms[1], ms[-1]
    thl, thr, lower, upper = quick_return_ideal()
    sext = max(abs(a["smin"]), abs(a["smax"]), abs(b["smin"]), abs(b["smax"]))
    bl_rest = mesh_windows()[0][1] * DEG * RP
    db = dead_band_by_cause(2 * PIN_GAP, bl_rest, 2 * AX_PLAY, 2 * AX_PLAY)
    ok5 = (abs(a["right"] - QR_TEXT[0]) <= 3 and abs(a["left"] - QR_TEXT[1]) <= 3 and abs(a["still"] - QR_TEXT[2]) <= 3 and a["right"] > a["left"]
           and b["left"] == a["right"] and b["right"] == a["left"] and a["drift"] < 1e-6 and b["drift"] < 1e-6 and abs(lower - 105.0) < 0.1
           and 2 * M_STROKE - (a["smax"] - a["smin"]) <= BACKLASH + 1.0 and a["dev"] <= BACKLASH + 0.7 and abs(a["still"] / 2 - db["sim"]) <= 2.0
           and abs(QR_TEXT[3] - db["all"]) <= 1.0)
    rows.append(K.row("움직임 흉내(실제 윤곽으로 세 바퀴, 1도 씩): 랙이 왕복하고, 빠른 되돌아옴(가는 길·오는 길 각이 다름)을 재어 학생 글의 숫자와 맞음, 여러 바퀴 돌아도 어긋남이 쌓이지 않음, 거꾸로도 같음", ok5,
                      f"팔은 핀이 홈 벽을 밀 때만 돌고(틈 안에서는 그대로), 랙은 부채꼴 이가 밀 때만 가요(겹침 0 인 가장 가까운 자리). 시계 반대로 돌릴 때 한 바퀴 360도 가운데 "
                      f"랙이 오른쪽으로 가는 {a['right']}도, 왼쪽으로 가는 {a['left']}도, 방향을 바꾸며 멈칫한 {a['still']}도(학생 글 {QR_TEXT[0]}·{QR_TEXT[1]}·{QR_TEXT[2]}). "
                      f"틈이 없는 닫힌 식은 위쪽 호 {upper:.1f}도·아래쪽 호 {lower:.1f}도(모델 설계표 255·105), 비 {upper / lower:.2f}, 흉내 비 {a['right'] / a['left']:.2f}. "
                      f"거꾸로(시계) 돌리면 오른쪽 {b['right']}도·왼쪽 {b['left']}도로 빠른 쪽이 바뀌어요. 랙 {a['smin']:.2f} ~ {a['smax']:.2f} mm(왕복 {a['smax'] - a['smin']:.2f}, 모델 {2 * M_STROKE:.2f}; "
                      f"줄어든 만큼이 이 사이 틈과 핀·홈 틈), 팔 {a['gmin']:.2f} ~ {a['gmax']:.2f}도(모델 ±{M_SWING:.2f}). 닫힌 식 자리와의 어긋남 최대 {a['dev']:.2f} mm, "
                      f"둘째·셋째 바퀴 같은 각의 랙 자리 차 {max(a['drift'], b['drift']):.4f} mm. "
                      f"멈칫함을 원인별로(한 번 방향을 바꿀 때, 팔 끝 자리 둘레 제곱 식으로 어림): 핀과 홈 틈(지름으로 {2 * PIN_GAP:g})만이면 {db['pin']:.1f}도, 이 사이 틈({bl_rest:.2f})만이면 {db['backlash']:.1f}도, "
                      f"둘 다면 {db['sim']:.1f}도(흉내 {a['still'] / 2:.1f}도와 맞음). 두 굴대 구멍 틈(지름으로 {2 * AX_PLAY:g} 씩)까지 방향이 바뀔 때 반대쪽으로 붙는다고 치면 {db['all']:.1f}도까지 늘 수 있어요"
                      f"(굴대 구멍만이면 {db['bores']:.1f}도). 흉내는 모든 부품이 제 무게로 내려앉은 자리에서 돌렸어요"))
    # 6 핀·홈, 랙 끝, 이 남음
    dmin = min(pin_dist(t) for t in range(0, 360))
    dmax = max(pin_dist(t) for t in range(0, 360))
    in_lo = dmin - PIN_R - (SLOT0 - ARM_SHW)
    in_hi = (SLOT1 + ARM_SHW) - (dmax + PIN_R)
    slot_end = STOP - ROLL_PLAY - sext
    rack_x = RK_HALF + sext
    teeth_left = (M_ZR // 2) * PC - sext - RA * math.sin(math.acos((RA - 2 * M) / RA)) if False else (M_ZR // 2) * PC - sext
    arc_left = SPAN - max(abs(a["gmin"]), abs(a["gmax"]))
    play_pp = 2 * AX_PLAY                  # 두 굴대 놀음이 핀을 홈 길이 쪽으로 옮길 수 있는 양
    ok6 = (in_lo - play_pp >= 1.0 and in_hi - play_pp >= 1.0 and slot_end >= 0.3 and rack_x <= K.BOARD_X[1] - 1.0 and teeth_left >= 1.5 * PC and arc_left >= 2 * 360.0 / ZS
           and abs((dmax - dmin) / (SLOT1 - SLOT0) - (1.11 - 0.27) / (1.14 - 0.24)) < 0.01)
    rows.append(K.row("핀이 늘 홈 안(두 굴대 놀음을 다 넣어도 양 끝 1 mm 이상 남음, 굵어진 핀에서도 원본의 핀 거리 범위 : 홈 길이 그대로), 랙 홈 끝이 롤러에 안 닿음(0.3 이상), 랙 끝이 뒤판 폭 안, 끝 자세에서도 랙 이·부채꼴 이가 남음", ok6,
                      f"핀이 팔 축에서 {dmin:.1f}~{dmax:.1f}(모델 0.27~1.11 곱하기 50), 홈 {SLOT0:g}~{SLOT1:g}(둥근 끝 가운데) 이라 핀 가장자리와 홈 끝 사이 안쪽 {in_lo:.2f}·바깥쪽 {in_hi:.2f} mm, "
                      f"원판·팔 굴대 놀음 {play_pp:g} 를 홈 쪽으로 다 넣어도 {in_lo - play_pp:.2f}·{in_hi - play_pp:.2f} 남음. 핀 거리 범위 나누기 홈 길이 {(dmax - dmin) / (SLOT1 - SLOT0):.3f}(모델 {(1.11 - 0.27) / (1.14 - 0.24):.3f}). "
                      f"랙이 가장 멀리 {sext:.2f} 가도 홈 끝({STOP - ROLL_PLAY:g})까지 {slot_end:.2f} 남아 홈 끝·롤러에 손 힘이 안 가요. 랙 끝 ±{rack_x:.2f}(뒤판 ±{K.BOARD_X[1]:g}). "
                      f"랙 이가 맞물리는 곳 바깥으로 {teeth_left:.1f} mm({teeth_left / PC:.1f}개), 부채꼴 이 난 호 끝 여유 {arc_left:.1f}도({arc_left / (360 / ZS):.1f}개)"))
    # 7 랙 안내 잠김
    lk, lk_s, lk_z, lkc = lock_mu(), lock_mu(True), lock_mu(False, True), chain_lock_mu()
    cap = {mu: capacity_at(mu) for mu in (0.3, 0.5)}
    rows.append(K.row(f"스스로 잠기지 않음: 모든 접촉(이 옆면·롤러 구멍 둘레·핀과 홈·두 굴대 둘레)에 같은 마찰 계수를 쓸 때 잠기기 시작하는 계수가 {LOCK_NEED:.2f}(0.7 의 1.1배) 이상", min(lk, lkc) >= LOCK_NEED,
                      f"이가 미는 힘은 가로 cos20, 랙을 아래로 누르는 sin20 이고 이 옆면 마찰로 더 기울어요(방향 둘 다). 랙은 두 롤러(가로 {2 * X_G:g} mm 떨어짐, 팔 축 아래 {V_ROLL:g}, 반지름 {R_ROLL:g})의 "
                      f"위·아래 끝에서 홈 벽이 눌리고, 롤러가 구르며 구멍이 꼬치에 문질러지는 끌림(마찰 곱하기 구멍 반지름 {K.TURN_D / 2:.2f} 나누기 롤러 반지름)이 가는 쪽 반대로 걸려요. "
                      f"이 닿는 점(피치점 둘레 ±6 mm, 높이 3곳)·가는 방향 둘·이 마찰 둘·롤러 접촉 네 가지로 힘과 돌림의 평형을 풀어 잠기기 시작하는 계수 {lk:.2f}. "
                      f"롤러 없이 홈이 꼬치에 바로 미끄러지면 {lk_s:.2f}, 롤러가 안 구르고 끌리면 {lk_z:.2f} — 압력각 20도의 미끄럼 안내는 {LOCK_SLIDE:.2f} 를 못 넘어서 롤러로 했어요. "
                      f"앞 고리(손잡이 → 핀이 홈 벽을 밀며 미끄러짐 → 팔 굴대 둘레 → 이)는 원판 굴대·팔 굴대 둘레 마찰과 홈 벽 마찰을 모두 넣어 크랭크 각 5도마다 풀어 {lkc:.2f} 까지 안 잠겨요. "
                      f"참고: 마찰 0.3·0.5 에서 이가 미는 힘의 {cap[0.3] * 100:.0f}%·{cap[0.5] * 100:.0f}% 가 랙을 미는 일에 남아요. 랙 약 {rack_mass():.0f} g"))
    # 8 응력
    sp, info = stress_path()
    ok8 = all(v * 1.1 <= lim for v, lim, _ in sp.values())
    rows.append(K.row(f"억지로 돌리거나 밀어도(손 {HAND:g} 뉴턴, 가장 나쁜 방향 조합) 힘이 지나가는 길 전체의 응력이 한계의 1.1배 여유 아래(단위 N/제곱 mm)", ok8,
                      ", ".join(f"{k} {v:.1f}(한계 {lim:g})" for k, (v, lim, _) in sp.items())
                      + f". 세 경우를 크랭크 각 5도마다 셌어요({info['n']}가지): 가) 랙을 붙잡고 손잡이 꼬치를 아무 방향(15도 씩)으로 밀 때 — 홈 벽 힘은 손 돌림힘 나누기(핀 힘의 팔 길이 + 마찰 {MU_LO:g} 곱하기 미끄럼 쪽 팔 길이)라 "
                      f"팔이 멈추는 끝 자리(핀 힘의 팔 길이 0)에서 가장 커요. 나) 원판을 쥐고 랙을 밀 때, 다) 원판을 쥐고 팔 끝을 밀 때 — 핀 힘은 팔 돌림힘 나누기 핀 거리라 핀이 팔 축에 가까울수록 커요. "
                      f"핀 힘 최대 {info['Nmax']:.0f} N({info['Nwhere'][0]} 경우, 크랭크 {info['Nwhere'][1]:.0f}도), 이 힘 최대 {info['Fmax']:.0f} N. "
                      f"핀·두 굴대는 서서 뽑혀 층이 가로지르니, 실제 입체를 0.5 mm 마다 잘라 단면 계수를 재고 그 위 힘들의 굽힘을 방향 그대로 더해 나눴어요(손 힘과 홈 벽 힘이 같은 쪽으로 더해지는 조합 포함, 팔 굴대는 다리 구멍의 받침을 빼고 외팔로 셈). "
                      f"팔 뿌리는 홈이 시작하는 곳(팔 축에서 {info['r_root']:.1f})에서 핀 힘 곱하기 (핀 거리 − {info['r_root']:.1f}) 가 가장 큰 경우({info['marm_w'][0]} 경우, 크랭크 {info['marm_w'][1]:.0f}도). "
                      f"손잡이를 앞으로 {HAND:g} 당기면 원판 → 팔 → 다리 자리 → 다리 팔 둘(길이 {info['ex']['L']:.0f}, 폭 {BR_BAR:g}, 두께 {Z_BR[1] - Z_BR[0]:g}) → 롤러 꼬치 고리(하나에 {info['ex']['ring_pull']:g} 뉴턴, 고리가 꼭 껴서 버팀). "
                      f"손잡이를 아래로 누르면 받침틀이 아랫변(높이 {info['ex']['y_piv']:.0f})을 축으로 넘어가려 해(모멘트 {info['ex']['mom']:.0f} 뉴턴밀리미터) 위 꼬치 하나에 많아야 "
                      f"{max(info['ex']['pulls'].values()):.1f} 뉴턴이 뽑는 쪽으로 걸려요(받침틀 7.5 mm·뒤판 6 mm 꼭 끼움 구멍이 버팀 — 실제 출력에서 확인). 손잡이 꼬치는 핀 끝에서 {Z_HAND - Z_PIN_TOP:g} mm 앞을 누르는 외팔(한계 35 의 1.1배 여유 = {35 / 1.1:.1f} 아래)"))
    # 9 입체 움직임
    bad, wv, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 돌리는 중·거꾸로·랙 끝·앞뒤 놀음 끝·원판 기움·팔 기움), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {wv:.4f} 세제곱 mm(원판+손잡이 꼬치·팔과 부채꼴·랙·롤러 둘·꼬치 넷·고리 둘·받침틀·다리·뒤판·바닥판). "
                      f"원판 기움 {TILT_D:.2f}도(굴대 구멍 틈 0.4 나누기 걸친 길이 {Z_POST_O[1] - Z_DHUB[0]:.1f}), 팔 기움 {TILT_A:.2f}도에서도 받침틀·다리·롤러에 안 닿아요"))
    # 10 조립 경로 + 맞춤
    ap = assembly_paths()
    rows.append(K.row("조립 순서대로 앞에서 2 mm 씩 밀어 넣을 때 이미 끼운 것에 막히지 않음(입체 경로)", all(v_ <= 0.01 for _, v_ in ap), "; ".join(f"{nm} {v_:.3f}" for nm, v_ in ap)))
    okm, bad_m, off_m = misplace_check()
    rows.append(K.row("랙·팔을 이 하나 어긋나게 끼울 수 없음(모양으로): 맞춤 꼬치 하나(나중에 손잡이)가 랙 혀 구멍·부채꼴 살 구멍·받침틀 구멍을 한 줄로 꿸 때만 바르게 물림", okm <= 0.01 and bad_m > 1.0 and off_m > 1.0,
                      f"바르게 물리고 팔이 곧게 서면 맞춤 꼬치와 랙·팔·받침틀의 겹침 {okm:.4f}. 이 하나 어긋나게 물리면(랙이 이 간격 {PC:.2f} 더 감) 팔 각을 −15~15도 0.5도씩 훑어도 꼬치가 랙 혀나 부채꼴과 "
                      f"가장 적게 {bad_m:.0f} 세제곱 mm 겹쳐 못 들어가요. 바르게 물려도 팔이 곧게 서지 않으면(1.5·3도) {off_m:.0f} 겹쳐 안 들어가니, 원판을 돌려 팔을 세우면 들어가요. "
                      f"한 이 어긋나면 랙이 한쪽으로 {PC:.1f} mm 치우쳐 홈 끝(여유 {slot_end:.1f})에 부딪치기 때문에 맞춤을 해요"))
    # 11 손잡이·손가락
    fg, fwh = finger_gap()
    engage = Z_PIN_TOP - Z_HOLE0
    y_low = OY - CR - K.SKEWER_D / 2
    ok11 = CR >= 18 and engage >= 8 and SK_HAN[2] <= 60 and fg >= FING_NEED * 1.1 and y_low - K.BASE_TOP >= 12 and SK_HAN[2] - FING_L >= Z_BR[1] + FING_NEED
    rows.append(K.row(f"손가락 자리: 손잡이 꼬치 끝 {FING_L:g} mm 둘레 지름 {FING_D:g} mm 원통이 다른 모든 부품·뒤판·바닥판에서 {FING_NEED * 1.1:.1f} mm({FING_NEED:g} 의 1.1배) 이상(한 바퀴 내내), 손잡이 18 mm 이상·8 mm 이상 물림·끝 60 mm 이내, 다른 부품보다 앞", ok11,
                      f"손잡이 꼬치가 원판 축에서 {CR:g} mm, 핀 구멍에 {engage:g} mm 물림, 뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g}(팔 앞면 {Z_ARM[1]:g}, 다리 앞면 {Z_BR[1]:g} 보다 앞). "
                      f"손가락 원통을 크랭크 24곳에서 팔·랙·받침틀·롤러·다리·꼬치·고리·뒤판·바닥판과 잰 가장 가까운 거리 {fg:.1f} mm({fwh[0]}, 크랭크 {fwh[1] % 360:.0f}도). 가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm"))
    # 12 앞뒤 쌓기·빠지지 않음
    d_fwd = vol(disc_solid(90.0, dz=DZ_DISC_F + 0.4) ^ arm_solid(0.0))
    a_fwd = vol(arm_solid(0.0, dz=DZ_ARM_F + 0.4) ^ bridge_asm())
    r_fwd = vol(rack_solid(0.0, 0.0, DZ_RACK_F + 0.4) ^ bridge_asm())
    r_back = sum(vol(rack_solid(0.0, 0.0, -DZ_RACK_B - 0.4) ^ roller_solid(p)) for p in RP_XY)
    a_back = vol(arm_solid(0.0, dz=-(Z_ARM[0] - Z_PED[1]) - 0.4) ^ frame_asm())
    d_back = vol(disc_solid(90.0, dz=-(Z_DHUB[0] - Z_PAD[1]) - 0.4) ^ frame_asm())
    lip_up = vol(rack_rest(0.0).translate((0.0, LIP_GAP + 0.3, 0.0)) ^ frame_asm())
    lip_ok = vol(rack_rest(0.0).translate((0.0, LIP_GAP - 0.05, 0.0)) ^ frame_asm())
    eng_d = Z_POST_O[1] - (Z_DHUB[0] + DZ_DISC_F)
    pin_eng = Z_PIN_TOP - DZ_DISC_F * 0 - Z_ARM[1]
    ok12 = (lip_up > 0.5 and lip_ok <= 0.01 and d_fwd > 1 and a_fwd > 1 and r_fwd > 1 and r_back > 1 and a_back > 1 and d_back > 1 and eng_d >= 5.0 and Z_DISC[1] < Z_ARM[0]
            and SK_R[2] - Z_RING[1] >= 4.5 and SK_R[1] <= -K.BOARD_T - 0.5 and Z_POST_P[1] <= Z_BR[1] - 0.3 and Z_POST_P[1] >= Z_BRP[0] + 1.0
            and Z_HOLE0 > Z_ARM[0] and DZ_RACK_F < Z_RK[1] - Z_RK[0] and SK_ST[2] <= Z_STUB[1] + 1e-9)
    rows.append(K.row("앞뒤(z) 쌓기와 빠지지 않음: 원판은 팔이, 팔은 다리가, 랙은 다리 받침과 롤러 턱이 앞뒤로 막음, 핀과 부채꼴·랙이 같은 층, 롤러 꼬치는 고리 앞으로 5 mm, 위 꼬치는 받침틀 앞면까지", ok12,
                      f"받침틀 판 {Z_FR[0]:g}~{Z_FR[1]:g}(꼬치·굴대 둘레 받침 ~{Z_PAD[1]:g}, 팔 받침 기둥 ~{Z_PED[1]:g}, 원판 굴대 ~{Z_POST_O[1]:g}, 팔 굴대 ~{Z_POST_P[1]:g}) · 원판 {Z_DISC[0]:g}~{Z_DISC[1]:g}(통·둥근 턱 ~{Z_DHUB[1]:g}, 핀 ~{Z_PIN_TOP:g}) · "
                      f"팔·부채꼴·랙 {Z_ARM[0]:g}~{Z_ARM[1]:g}(팔 앞 통 ~{Z_FBOSS[1]:g}) · 롤러 {Z_ROLL[0]:g}~{Z_ROLL[1]:g}(턱 ~{Z_FLANGE[1]:g}) · 다리 {Z_BRS[0]:g}~{Z_BR[1]:g} · 고리 {Z_RING[0]:g}~{Z_RING[1]:g} · 롤러 꼬치 {SK_R[1]:g}~{SK_R[2]:g}. "
                      f"앞으로 놀음 끝보다 0.4 더 가려 하면 원판·팔 {d_fwd:.0f}, 팔·다리 {a_fwd:.0f}, 랙·다리 {r_fwd:.0f}; 뒤로 가려 하면 랙·롤러 턱 {r_back:.0f}, 팔·받침 기둥 {a_back:.0f}, 원판·받침틀 {d_back:.0f} 세제곱 mm 겹쳐 막혀요. "
                      f"원판이 가장 앞으로 가도 굴대에 {eng_d:.1f} mm 걸려 있어요. 랙을 들어 올리면 {LIP_GAP:g} mm 에서 받침틀 턱에 닿고(그보다 0.3 더 들면 {lip_up:.0f} 세제곱 mm 겹침, {LIP_GAP - 0.05:g} 까지는 {lip_ok:.3f})"))
    # 13 꼬치 길이
    ok13 = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and abs(SK_R[2] - SK_R[1] - SK_R[0]) < 1e-9 and abs(SK_ST[2] - SK_ST[1] - SK_ST[0]) < 1e-9
            and abs(SK_HAN[2] - SK_HAN[1] - SK_HAN[0]) < 1e-9 and SK_R[2] <= 40 and SK_HAN[2] <= 60 and SKEWERS[0]["count"] == len(ROLL_H) and SKEWERS[1]["count"] == len(STUB_H)
            and RINGS[2] == len(ROLL_H) and SKEWERS[2]["count"] == 1 and "45 mm 2개, 15 mm 2개, 40 mm 1개" in GUIDE["steps"][0] and SK_ST[1] <= -K.BOARD_T - 0.5)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에 꽂는 꼬치 앞으로 40 mm 이내·손잡이 끝 60 mm 이내, 개수·고리 수가 자리 수와 같고 학생 글과 같음", ok13,
                      f"롤러 꼬치 {SK_R[0]} mm {SKEWERS[0]['count']}개({SK_R[1]:g}~{SK_R[2]:g}), 위 꼬치 {SK_ST[0]} mm {SKEWERS[1]['count']}개({SK_ST[1]:g}~{SK_ST[2]:g}, 뒤판 뒤로 {-SK_ST[1] - K.BOARD_T:g}), "
                      f"맞춤·손잡이 {SK_HAN[0]} mm {SKEWERS[2]['count']}개(손잡이 {SK_HAN[1]:g}~{SK_HAN[2]:g}), 얇은 고리 {RINGS[2]}개"))
    # 14 구멍 크기
    hr = {"원판 굴대 구멍(도는)": (_hole_r(disc_asm(), 7.0, (0.0, 0.0)), BORE_O / 2),
          "팔 굴대 구멍(도는)": (_hole_r(arm_asm(), 20.0, (0.0, 0.0)), BORE_P / 2),
          "팔 앞 통 구멍": (_hole_r(arm_asm(), 26.0, (0.0, 0.0)), BORE_P / 2),
          "롤러 구멍(도는)": (_hole_r(roller_asm(), 18.0, (0.0, 0.0)), K.TURN_D / 2),
          "받침틀 꼬치 구멍(꼭 낌)": (_hole_r(frame_asm(), 2.0, RP_XY[0]), K.FIT_D / 2),
          "받침틀 위 꼬치 구멍": (_hole_r(frame_asm(), 6.0, ST_XY[1]), K.FIT_D / 2),
          "다리 꼬치 구멍(꼭 낌)": (_hole_r(bridge_asm(), 28.0, RP_XY[1]), K.FIT_D / 2),
          "다리 팔 굴대 구멍": (_hole_r(bridge_asm(), 29.5, P_), BORE_P / 2),
          "손잡이 구멍(꼭 낌)": (_hole_r(disc_asm(), 25.0, (CR, 0.0)), K.FIT_D / 2),
          "랙 긴 홈": (_hole_r(rack_asm(), 20.0, (X_G, Y_G)), SLOT_HW),
          "랙 혀 맞춤 구멍": (_hole_r(rack_asm(), (Z_TAB[0] + Z_TAB[1]) / 2, (0.0, Y_TAB_H)), K.FIT_D / 2),
          "받침틀 맞춤 구멍": (_hole_r(frame_asm(), 1.5, AL_S_XY), K.FIT_D / 2),
          "부채꼴 맞춤 구멍": (_hole_r(arm_asm(), 20.0, (0.0, -AL_S_R)), K.FIT_D / 2),
          "팔 홈(핀이 미끄러짐)": (_hole_r(arm_asm(), 20.0, (0.0, (SLOT0 + SLOT1) / 2)), ARM_SHW)}
    ok14 = all(abs(a_ - b_) < 0.06 and a_ > K.SKEWER_D / 2 for a_, b_ in hr.values())
    hb = _hole_r(disc_asm(), Z_HOLE0 - 0.3, (CR, 0.0))
    rows.append(K.row("꼬치·굴대·핀·롤러가 구멍에 들어감(부품을 잘라 잼), 손잡이 구멍은 바닥이 막힘, 굴대 틈 한쪽 0.2, 핀·홈 틈 한쪽 0.3", ok14 and hb == 0.0,
                      ", ".join(f"{k} 지름 {2 * a_:.2f}" for k, (a_, b_) in hr.items()) + f" — 꼬치 {K.SKEWER_D:g}, 원판 굴대 {POST_O_D:g}, 팔 굴대 {POST_P_D:g}, 핀 {2 * PIN_R:g}; 손잡이 구멍 바닥(z {Z_HOLE0:g}) 아래 막힘"))
    # 15 살 두께
    walls = {"원판 판(손잡이·핀 둘레)": K.min_wall(K.D.man_slice(disc_asm(), 7.0)),
             "원판 통·둥근 턱": K.min_wall(K.D.man_slice(disc_asm(), 11.0)),
             "핀 손잡이 구멍 둘레": K.min_wall(K.D.man_slice(disc_asm(), 25.0)),
             "팔·부채꼴(홈·창·구멍 둘레)": K.min_wall(K.D.man_slice(arm_asm(), 20.0).difference(box(-RA - 2, -RA - 2, RA + 2, -(RF - 0.5)))),
             "팔 앞 통": K.min_wall(K.D.man_slice(arm_asm(), 26.0)),
             "랙 몸통(홈 둘레)": K.min_wall(K.D.man_slice(rack_asm(), 20.0).intersection(box(-RK_HALF, Y_RB, RK_HALF, Y_ROOT))),
             "랙 혀(맞춤 구멍 둘레)": K.min_wall(K.D.man_slice(rack_asm(), (Z_TAB[0] + Z_TAB[1]) / 2)),
             "받침틀 턱·팔 굴대(높이 15)": K.min_wall(K.D.man_slice(frame_asm(), 15.0)),
             "받침틀 판(꼬치 구멍 둘레)": K.min_wall(K.D.man_slice(frame_asm(), 1.5)),
             "받침틀 위 꼬치 자리": K.min_wall(K.D.man_slice(frame_asm(), 6.0)),
             "받침틀 판 두께": Z_FR[1] - Z_FR[0],
             "롤러 턱": K.min_wall(K.D.man_slice(roller_asm(), 8.0)), "롤러 굴림통": K.min_wall(K.D.man_slice(roller_asm(), 18.0)),
             "다리": K.min_wall(K.D.man_slice(bridge_asm(), 28.0)), "다리 받침": K.min_wall(K.D.man_slice(bridge_asm(), 25.8)),
             "다리 팔 굴대 자리 두께": Z_BRP[1] - Z_BRP[0],
             "랙 홈 바깥 끝 살": RK_HALF - (X_G + SLOT_C + SLOT_HW), "랙 홈 위·아래 살": RK_WALL,
             "랙 이끝": tip_r, "부채꼴 이끝": tip_g}
    wmin = min(v for v in walls.values() if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(이끝은 위 이 모양 검사에서 1.2 mm 이상)", wmin >= 1.2 and all(v >= K.MIN_WALL - 1e-6 for k_, v in walls.items() if "이끝" not in k_ and v is not None),
                      ", ".join(f"{k_} {v:.2f}" for k_, v in walls.items() if v is not None)))
    # 16 서포트·STL·크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a_ = float(ar[badf].sum())
        ok_ov &= a_ < 1.0
        rep.append(f"{p['file'][4:-4]} {a_:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 45도보다 눕는 아래 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b_ = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b_[3] - b_[0], b_[4] - b_[1]), b_[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, z in sizes) + " mm"))
    # 17 무대 안
    arm_top = PY + ARM_TIP
    ok17 = arm_top <= K.BOARD_Y[1] - 5 and frame_plan().bounds[1] >= K.BASE_TOP + 1.0 and Y_RB >= K.BASE_TOP + 5 and RK_HALF + sext <= K.BOARD_X[1] - 1
    rows.append(K.row("무대 안: 팔 끝이 뒤판 위 끝 아래, 랙·받침틀이 바닥판 위, 랙 끝이 뒤판 가로 안", ok17,
                      f"팔 끝 가장 높이 {arm_top:g}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 랙 아랫면 {Y_RB:g}·받침틀 아래 끝 {frame_plan().bounds[1]:g}(바닥판 윗면 {K.BASE_TOP:g}), 랙 끝 ±{RK_HALF + sext:.1f}(뒤판 ±{K.BOARD_X[1]:g})"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    g = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-26, el=14, zoom=1.0),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="print", file="131-frame.stl", solid=frame_asm())]
                 + [dict(kind="skewer", len=SK_R[0], at=h, solid=roll_skewer(p)) for h, p in zip(ROLL_H, RP_XY)]
                 + [dict(kind="skewer", len=SK_ST[0], at=h, solid=stub_skewer(p)) for h, p in zip(STUB_H, ST_XY)]),
            dict(text=g[2], add=[dict(kind="print", file="131-disc.stl", solid=disc_rest(90.0))]),
            dict(text=g[3], add=[dict(kind="print", file="131-roller.stl", solid=roller_solid(p)) for p in RP_XY]),
            dict(text=g[4], add=[dict(kind="print", file="131-arm.stl", solid=arm_rest(0.0))]),
            dict(text=g[5], add=[dict(kind="print", file="131-rack.stl", solid=rack_rest(0.0))]),
            dict(text=g[6], add=[]),   # 맞춤 꼬치는 뽑아서 9단계 손잡이로 옮겨 꽂으니 입체 단계 그림엔 9단계에만(한 번 놓은 조각은 사라지지 않아서)
            dict(text=g[7], add=[dict(kind="print", file="131-bridge.stl", solid=bridge_asm())]
                 + [dict(kind="ring", t=2, solid=r) for r in ring_solids()]),
            dict(text=g[8], add=[dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=handle_solid(90.0))]),
        ])
