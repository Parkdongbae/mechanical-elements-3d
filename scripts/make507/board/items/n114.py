# 114 결손 피니언과 이중 랙(구멍판 방식) — 이가 4개만 남은 피니언이 한 방향으로 계속 돌면, 긴 고리 틀 안쪽의
# 위 랙과 아래 랙에 번갈아 물려 틀을 왼쪽·오른쪽으로 오가게 해요(고른 회전 → 곧은 왕복).
# 따라 만든 3D 모델: src/mm507/models/m114.ts, 키트 src/mm507/kit/k113.ts(K114·k114State·mutilatedOutline113·rackFrame113·barGuide113),
# 설계표: docs/mm507-sheets/114.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원본과 같은 것: 피니언 잇수 12·모듈 2(모델 0.04 × 50)·이 4개(30° 칸 0~3번), 모든 이의 이끝 반지름 14(처음 들어가는 이 하나만 아래 참고),
#   랙 이 9개씩 두 줄·피치선 ±12·이끝 높이 모듈의 0.7배, 틀 안쪽 반길이 42.5·끝 호 반지름 16·띠 4.5, 양 끝 납작 막대, 반시계로 돌림(설계표: 한 방향).
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 뒤 받침판(뒤판에 꼬치 셋으로 붙임)과 한 몸인 굴대(지름 12) 위에서 도는 몸(피니언 + 통 + D 꼴 끝)이 돌아요. 굴대가 도는 몸 구멍 길이 내내 받쳐서
#     피니언은 구멍 틈(한쪽 0.2)보다 더 비키지 않아요. 손잡이 팔은 D 꼴 끝에 끼우고, 굴대가 팔 앞까지 나와 그 끝을 가로지르는 빗장 꼬치(25 mm)가 팔을 막아요.
#     도는 몸은 팔이 막아요. 가운데 꼬치(K8)는 받침판 뒤에서 굴대 속으로 들어가 막힌 곳에서 끝나요.
#     (앞서는 K8 꼬치 끝의 고리로 눌렀는데, 고리 바깥 지름 10.0 이 팔의 D 꼴 구멍(가장 좁은 곳 10.2)을 그대로 지나가 팔이 빠졌어요. 구멍만 좁히면 고리는 꼬치에 낀 마찰로만
#      버티는데, 손 10 N 이 팔을 기울일 때 고리가 받는 힘이 마찰 한계 13.6 N 을 넘어서 마찰에 기대지 않는 빗장으로 바꿨어요.)
#   · 막대 안내(모델의 네모 구멍 블록 둘) 대신 막대에 긴 홈을 뚫어 꼬치 둘(D9·R9)에 꿴 출력 롤러(지름 17, 앞 턱)에 걸었어요(113 처럼).
#   · 끝 멈춤: 받침판의 작은 기둥 둘(굴대와 같은 부품)에 틀 안쪽 둥근 끝이 닿아요. 롤러 홈 끝은 닿지 않아요.
#   · 누름 팔: 받침판에서 나온 가는 휘는 팔이 틀 윗변을 가볍게 눌러, 쉬는 동안 틀이 이가 놓은 자리에 머물고(기세로 덜 미끄러짐) 롤러에서 뜨지 않게 해요.
#   · 처음 들어가는 이(반시계로 돌 때 맨 앞 이) 하나만 이끝을 12.6 으로 낮추고, 위 랙은 왼쪽·아래 랙은 오른쪽으로 0.55 씩 비켜 놓았어요:
#     맞은편 랙에 다시 물릴 때 이끝끼리 부딪히지 않게. 틀을 놓는 마지막 이는 원본 그대로라 왕복 폭이 거의 줄지 않아요.
#   · 축 높이 87.5 → 90(뒤판 K8 구멍), 랙 이뿌리를 0.5 mm 더 팜.
# 앞뒤(z) 쌓기: 받침판 0~3(굴대·기둥·누름 팔은 앞으로 섬) · 틀·피니언 3.2~9.2 · 도는 몸 통 ~12.2, D 꼴 끝 ~19.0 · 손잡이 팔 12.2~16.2(통 ~19.2, 기둥 ~34)
#   · 빗장 꼬치 19.5~24.7 · 굴대 끝 ~28.3 · 롤러 3.05~9.5, 앞 턱 9.5~11.1 · 안내 고리 11.1~13.1 · 손잡이 꼬치 24~54
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 114
NAME = "결손 피니언과 이중 랙"
MODEL = "m114"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K114, × 50 mm) ═════════════════
M_CY = 1.75 * K.UNIT                   # 축 높이 87.5
M_STROKE = 0.657 * K.UNIT              # 왕복 폭 32.85
M_REST = ((118.0, 132.6), (298.0, 312.6))   # 쉬는 각(설계표)

# ═════════════════ 기어·랙 치수 ═════════════════
Z_T = 12                               # 피니언 잇수 자리(원본)
CNT = 4                                # 남은 이(원본)
M = 2.0                                # 모듈(원본 0.04 × 50)
RP = Z_T * M / 2                       # 12
RA = RP + M                            # 14
RF = RP - 1.25 * M                     # 9.5
R_BLANK = 9.0                          # 이 없는 둘레
FIRST_TIP = 12.6                       # 처음 들어가는 이(반시계로 맨 앞, 칸 3번)만 이끝을 이 반지름까지 낮춤
BL = 0.2                               # 피니언 이 두께에서 뺀 틈(피치원)
CUT_EXTRA = 0.8                        # 이뿌리 깎기 깊이(랙 이끝보다 더)
RACK_K = 0.82                          # 랙 이 두께 = 반 피치의 0.82배
STEP = 360.0 / Z_T
N_RACK = 9                             # 랙 한 줄 이 수(원본)
PC = math.pi * M                       # 6.283
HP = RP                                # 틀 가운데에서 랙 피치선까지 12(원본 그대로)
ADD = 0.7 * M                          # 랙 이끝 높이 1.4(원본 0.7 모듈)
R_IN = 15.0                            # 안쪽 반높이 15(원본 14.5 보다 0.5 깊게)
DED = R_IN - HP                        # 랙 이뿌리 깊이 3
IN_HALF = 0.85 * K.UNIT                # 안쪽 반길이 42.5(원본)
END_R = 0.32 * K.UNIT                  # 끝 호 반지름 16(원본)
BAND = 0.09 * K.UNIT                   # 띠 4.5(원본)
C0 = IN_HALF - END_R                   # 26.5
Y_OUT = R_IN + BAND                    # 바깥 반높이 19.5
TAN20 = math.tan(20 * DEG)
RACK_SHIFT = -0.55                     # 위 랙을 이만큼 오른쪽(음수 = 왼쪽), 아래 랙은 반대로(반시계로 돌 때 다음 랙의 첫 이가 이 사이로 들어가게)

# ═════════════════ 구멍판 자리 ═════════════════
GUIDE_H = ("D9", "R9")                 # 막대 안내 꼬치(롤러를 꿰어 막대 홈에 넣음, 받침판도 붙잡음)
GUIDE_P = [K.hole(h) for h in GUIDE_H]
AX_H = "K8"                            # 피니언 축 = 받침판 굴대(가운데 꼬치가 굴대 속에 묻혀 K8 에 꽂힘)
AX = K.hole(AX_H)
GX = GUIDE_P[1][0] - AX[0]             # 안내 꼬치가 축에서 옆으로 70
YR = GUIDE_P[0][1] - AX[1]             # 안내 꼬치가 축보다 10 위
R_ROLL = 9.0                           # 롤러 반지름(지름 18)
R_FL = 12.0                            # 롤러 앞 턱 반지름
ROLL_PLAY = (K.TURN_D - K.SKEWER_D) / 2    # 롤러 구멍과 꼬치 틈 한쪽 0.2
SLOT_GAP = 0.1                         # 막대 홈 벽과 롤러 틈 한쪽
F_PLAY = SLOT_GAP + ROLL_PLAY          # 0.3: 틀이 눌린 자리에서 위로 뜰 수 있는 양의 반
FY_UP = 2 * F_PLAY                     # 틀이 가장 들렸을 때(홈이 롤러를 위아래로 감싸 더는 못 뜸)
SLOT_HW = R_ROLL + SLOT_GAP            # 홈 반폭 8.6
SLOT_CY = YR - F_PLAY                  # 틀 좌표에서 홈 가운데 높이(눌린 자리에서 틀 가운데 = 축 높이)
X_S = 16.25                            # 끝 멈춤(받침판 기둥에 틀 안쪽 둥근 끝이 닿는 틀 자리)
S_TOL = 0.05                           # 끝 멈춤 자리 흩어짐(받침판 구멍 꼭 낌 틈)
X_LIM = X_S - S_TOL                    # 흉내: 이가 틀을 여기 너머로 밀면 끝 멈춤에 밀어붙임
LUG_R = 2.5                            # 멈춤 기둥 반지름
X_LUG = C0 + END_R - LUG_R - X_S       # 멈춤 기둥 자리(축에서 옆으로) 23.9
X_STOP = X_S + 0.5                     # 롤러 홈 끝(닿지 않게 끝 멈춤보다 0.5 더)
SLOT_C = GX + X_STOP - SLOT_GAP        # 홈 바깥 끝 둥근 곳 가운데(틀 좌표)
SLOT_C0 = GX - X_STOP + SLOT_GAP       # 홈 안쪽 끝 둥근 곳 가운데
BAR_W = 2.5                            # 홈 둘레 살
BAR_END = SLOT_C + SLOT_HW + BAR_W     # 막대 끝(틀 좌표)

# ── 앞뒤(z) ──
Z_PL = (0.0, 3.0)                      # 받침판
Z_FR = (3.2, 9.2)                      # 틀·피니언
Z_HUB1 = 12.2                          # 도는 몸 통 앞면(손잡이 팔이 얹힘)
Z_D1 = 19.0                            # D 꼴 끝 앞면(= 굴대 구멍 앞끝)
Z_ARM = (12.2, 16.2)                   # 손잡이 팔 판
Z_AHUB1 = 19.2                         # 손잡이 팔 통 앞면(빗장이 막음)
BAR_L = 25                             # 빗장 꼬치 길이
BAR_GAP = 0.25                         # 손잡이 팔 앞면과 빗장 구멍 바닥 사이
ROOF = 46.0                            # 빗장 구멍 천장 비탈(서포트 없이 뽑히게 물방울 꼴)
CAP_T = 2.3                            # 빗장 구멍 천장 꼭대기 위 살
BAR_Z = Z_AHUB1 + BAR_GAP + K.FIT_D / 2                    # 빗장 꼬치 축 높이
BAR_APEX = BAR_Z + K.FIT_D / 2 / math.cos(ROOF * DEG)      # 빗장 구멍 천장 꼭대기
Z_SH1 = BAR_APEX + CAP_T               # 굴대 앞끝
Z_SKH = 16.0                           # 굴대 속 가운데 꼬치 구멍이 막히는 높이(그 위는 고깔 천장)
Z_PAD1 = 34.0                          # 손잡이 기둥 앞면
Z_HH = 24.0                            # 손잡이 구멍 바닥
Z_ROLL = (3.05, 9.5)                   # 롤러 몸통(받침판에 얹힘, 틀 두께를 다 덮음)
Z_FL = (9.5, 11.1)                     # 롤러 앞 턱
Z_GRING = (11.1, 13.1)                 # 안내 꼬치 고리
Z_LUG1 = 9.0                           # 멈춤 기둥 앞면
Z_FG1 = 9.2                            # 누름 팔 앞면
SH_R = 6.0                             # 굴대 반지름(지름 12)
BORE_CLR = 0.2                         # 도는 몸 구멍 틈(한쪽)
HUB_R1 = 11.2                          # 도는 몸 통 반지름(피니언 둘레에서 45도로 벌어짐)
D_R, D_FLAT = 10.4, 8.3                # D 꼴 끝: 둥근 반지름, 축에서 평평한 면까지
D_CL = 0.1                             # D 꼴 구멍 틈(한쪽)
HUB_R = 12.9                           # 손잡이 팔 통 반지름
HR = 20.0                              # 손잡이 구멍이 축에서
PAD_R = 5.5
PAD_CUT = 15.2                         # 손잡이 기둥에서 빗장 쪽을 깎은 반지름(축에서)
ARM_W = 11.0
TEETH_DIR = (CNT * STEP) / 2           # 이 구간 가운데 방향(피니언 자기 좌표) 60°
ARM_DIR = TEETH_DIR + 180.0            # 손잡이 팔은 이 구간 반대쪽(D 꼴 평평한 면도 이쪽)

# ── 누름 팔(받침판에서 나온 휘는 팔, 틀 윗변을 누름) ──
FG_L, FG_T = 30.0, 1.2                 # 팔 길이·두께
FG_B = Z_FG1 - Z_PL[0]                 # 팔 폭(앞뒤) 9.2
FG_X1 = 3.0                            # 누르는 끝(축에서 옆으로)
FG_X0 = FG_X1 - FG_L                   # 뿌리 −27
FG_P = 0.30                            # 누르는 힘(뉴턴, 조립했을 때)
E_PLA = 3000.0
FG_K = 3 * E_PLA * (FG_B * FG_T ** 3 / 12) / FG_L ** 3     # 끝 강성(뉴턴/mm)
FG_D = FG_P / FG_K                     # 조립하면 팔 끝이 들리는 양
FG_YB = 112.8                          # 팔 아랫면(뽑은 모양, 뿌리 쪽)
FR_TOP = AX[1] + Y_OUT                 # 틀 윗변(눌린 자리) 109.5

# ── 꼬치(길이, 뒤판 앞면 기준 z) ──
SK_BACK = 1.0
SK_G = (25, -K.BOARD_T - SK_BACK, 25 - K.BOARD_T - SK_BACK)    # −7 ~ 18
SK_A = (25, Z_SKH - 25, Z_SKH)         # −9 ~ 16(굴대 속 막힌 곳까지)
SK_HAN = (30, Z_HH, Z_HH + 30)
SKEWERS = [
    dict(len=25, count=2, use="막대 안내 꼬치(받침판 양 끝 구멍으로 꽂고, 롤러를 꿰어 틀 막대 홈에 넣어요, 앞에 고리)", at=list(GUIDE_H)),
    dict(len=SK_A[0], count=1, use="가운데 꼬치(받침판 뒤에서 굴대 속으로 꽂아요)", at=[AX_H]),
    dict(len=BAR_L, count=1, use="빗장 꼬치(굴대 끝 구멍을 위아래로 가로질러 손잡이 팔을 막아요)", at=[]),
    dict(len=30, count=1, use="손잡이(손잡이 기둥 구멍에 끝까지 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}                   # D9·R9 앞 얇은 고리
BUY = []

G_ACC = 9.81e-3                        # 그램 무게 → 뉴턴
RHO_PLA = 1.24e-3
FILL = 0.55
MUS = (0.3, 0.5)
LOCK_NEED = 0.5 * 1.4 * 1.1            # 모든 접촉(이 옆면·롤러 구멍)에 같은 마찰 계수를 쓸 때 잠기기 시작하는 계수 기준 0.77(0.7 의 1.1배)
PUSH_N = 10.0                          # 손 힘
SIG_MAX = 10.0                         # 층이 가로지르는 곳
SIG_FLAT = 15.0                        # 층과 나란한 곳(눕혀 뽑은 이)
SIG_SPRING = SIG_MAX / 1.1             # 휘는 팔(쉬는 동안 늘 휨)
TOL = 1e-4
PSI_ASM = 300.0                        # 조립 때 피니언 각(이 구간이 오른쪽, 손잡이 팔이 왼쪽)
RPS_FAST = 1.0                         # 「빨리」 돌림: 한 바퀴에 1초
PLAY_R = 0.3                           # 흉내에 넣는 피니언 축 놀음(틀에 대해, 여덟 방향)
CW_OK = False                          # 거꾸로 돌려도 되는지(학생 글이 이 값으로 바뀜, 검사가 흉내와 맞는지 봄)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def rotp(p, deg, c=(0.0, 0.0)):
    x, y = p[0] - c[0], p[1] - c[1]
    ca, sa = math.cos(deg * DEG), math.sin(deg * DEG)
    return (c[0] + x * ca - y * sa, c[1] + x * sa + y * ca)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _wedge(a0, a1, r=40.0, n=40):
    return Polygon([(0.0, 0.0)] + [(r * math.cos((a0 + (a1 - a0) * i / n) * DEG), r * math.sin((a0 + (a1 - a0) * i / n) * DEG)) for i in range(n + 1)])


# ═════════════════ 결손 피니언 ═════════════════
@lru_cache(None)
def cutter_sweep():
    """이뿌리 깎기: 이끝을 CUT_EXTRA 만큼 더 깊게 한, 틈 없는 랙이 피니언 피치원 위를 굴러 지나간 자리(합친 모양).
    피니언 이 옆면(인벌류트)은 그대로 두고, 축이 놀아 랙이 더 깊이 들어와도 랙 이끝이 피니언 이뿌리 옆을 긁지 않게 함"""
    t = PC - (math.pi * M / 2 - BL)
    hw = t / 2
    a_ = ADD + CUT_EXTRA
    tooth = Polygon([(-hw - 3 * TAN20, RP + 3), (-hw + a_ * TAN20, RP - a_), (hw - a_ * TAN20, RP - a_), (hw + 3 * TAN20, RP + 3)])
    rack = unary_union([affinity.translate(tooth, k * PC + PC / 2, 0.0) for k in range(-4, 5)])
    out = []
    for i in range(-60, 61):
        th = i * 0.75
        out.append(affinity.rotate(affinity.translate(rack, -RP * th * DEG, 0.0), -th, origin=(0, 0)))
    return unary_union(out).buffer(0)


@lru_cache(None)
def pinion_plan(n=96):
    """이 12칸 중 0~3번(가운데 15°·45°·75°·105°) 4개만 남은 피니언 윤곽(구멍 없음, 축 원점). 3번(반시계로 맨 앞) 이만 이끝을 낮춤"""
    full = K.CM.involute_gear(Z_T, M, s=math.pi * M / 2 - BL, rf=RF)
    full = affinity.rotate(full, STEP / 2, origin=(0, 0))
    teeth = full.intersection(_wedge(0.0, CNT * STEP))
    teeth = unary_union([affinity.rotate(affinity.rotate(teeth, -STEP * (j + 0.5) + 90.0, origin=(0, 0)).difference(cutter_sweep()),
                                         STEP * (j + 0.5) - 90.0, origin=(0, 0)).intersection(_wedge(STEP * j, STEP * (j + 1)))
                         for j in range(CNT)])
    g = unary_union([circ(R_BLANK, n=n), teeth])
    rel = _wedge((CNT - 1) * STEP, CNT * STEP).difference(circ(FIRST_TIP, n=n))
    return g.difference(rel).buffer(0)


def d_plan(grow=0.0):
    """D 꼴(둥근 반지름 D_R, 평평한 면 하나가 축에서 D_FLAT — 손잡이 팔 쪽), 피니언 자기 좌표"""
    g = circ(D_R + grow, n=96).intersection(box(-D_R - 2, -D_R - 2, D_FLAT + grow, D_R + 2))
    return affinity.rotate(g, ARM_DIR, origin=(0, 0))


@lru_cache(None)
def rotor_asm():
    """도는 몸(자기 좌표, 축 원점, 피니언 각 0): 피니언(z 3.2~9.2) + 통(45° 로 벌어져 반지름 HUB_R1, ~Z_HUB1) + D 꼴 끝(~Z_D1) − 굴대 구멍(끝까지 뚫림)"""
    dz = (HUB_R1 - R_BLANK + 0.6) * 1.03
    flare = mf.Manifold.cylinder(dz, R_BLANK - 0.6, HUB_R1, 96).translate((0, 0, Z_FR[1] - 0.3))     # 피니언 앞면에서 반지름이 이 없는 둘레보다 0.3 작게 시작
    m = K.prism(pinion_plan(), *Z_FR) + flare + _cyl(HUB_R1, Z_FR[1] - 0.3 + dz - 0.001, Z_HUB1, n=96) + K.prism(d_plan(), Z_HUB1 - 0.1, Z_D1)
    return m - _cyl(SH_R + BORE_CLR, Z_FR[0] - 1, Z_D1 + 1, n=96)


def rotor_solid(psi, off=(0.0, 0.0)):
    return rotor_asm().rotate((0.0, 0.0, psi)).translate((AX[0] + off[0], AX[1] + off[1], 0.0))


def rotor_print():
    return _place(rotor_asm())


# ═════════════════ 손잡이 팔(D 꼴 끝에 끼움, 굴대 끝 빗장이 막음) ═════════════════
def _arm_base():
    hx, hy = HR * math.cos(ARM_DIR * DEG), HR * math.sin(ARM_DIR * DEG)
    return unary_union([circ(HUB_R, n=96), K.stadium((0.0, 0.0), (hx, hy), ARM_W), circ(PAD_R, (hx, hy))]), (hx, hy)


@lru_cache(None)
def arm_asm():
    """손잡이 팔(자기 좌표, 피니언 각 0일 때): 팔 판(Z_ARM) + 통(~Z_AHUB1) + 손잡이 기둥(~34, 빗장 쪽을 조금 깎음) − D 꼴 구멍 − 손잡이 구멍(바닥 막힘)"""
    base, (hx, hy) = _arm_base()
    m = K.prism(base, *Z_ARM) + K.prism(circ(HUB_R - 0.05, n=96), Z_ARM[1] - 0.5, Z_AHUB1) \
        + K.prism(circ(PAD_R - 0.05, (hx, hy)), Z_ARM[1] - 0.5, Z_PAD1)
    m = m - K.prism(d_plan(D_CL), Z_ARM[0] - 1, Z_AHUB1 + 1)
    m = m - (_cyl(PAD_CUT, Z_AHUB1 - 1.0, Z_PAD1 + 1, n=128) - _cyl(HUB_R + 0.6, 0.0, Z_PAD1 + 2, n=96))           # 멈춰 있는 빗장 끝이 지나갈 자리
    return m - K.prism(K.fit_hole(hx, hy), Z_HH, Z_PAD1 + 1)


def arm_solid(psi, off=(0.0, 0.0)):
    return arm_asm().rotate((0.0, 0.0, psi)).translate((AX[0] + off[0], AX[1] + off[1], 0.0))


def arm_print():
    return _place(arm_asm())


def handle_xy(psi):
    return rotp((AX[0] + HR, AX[1]), ARM_DIR + psi, AX)


def handle_skewer(psi):
    return _sk(*handle_xy(psi), SK_HAN[1], SK_HAN[2])


# ═════════════════ 이중 랙 틀 ═════════════════
def rack_tooth(xc, top=True):
    """랙 이 하나(틀 좌표). 위 랙은 이끝이 아래(y = HP − ADD), 뿌리 y = R_IN(살 속으로 0.5 묻힘)"""
    hw = PC / 4 * RACK_K
    yt = HP - ADD
    xf = hw - ADD * TAN20
    pts = [(-hw - DED * TAN20, R_IN + 0.5), (-hw - DED * TAN20, R_IN), (-xf, yt), (xf, yt), (hw + DED * TAN20, R_IN), (hw + DED * TAN20, R_IN + 0.5)]
    if top:
        return affinity.translate(Polygon(pts), xc + RACK_SHIFT, 0.0)
    return affinity.scale(affinity.translate(Polygon(pts), xc - RACK_SHIFT, 0.0), 1.0, -1.0, origin=(0, 0))


def tooth_xs():
    return [(k - (N_RACK - 1) / 2) * PC for k in range(N_RACK)]


@lru_cache(None)
def frame_plan():
    """틀(가운데 = 원점): 긴 고리 + 안쪽 위·아래 랙 + 양 끝 막대(롤러 홈)"""
    outer = unary_union([box(-C0, -Y_OUT, C0, Y_OUT), circ(END_R + BAND, (-C0, 0.0), 128), circ(END_R + BAND, (C0, 0.0), 128)])
    hole = unary_union([box(-C0, -R_IN, C0, R_IN), circ(END_R, (-C0, 0.0), 128), circ(END_R, (C0, 0.0), 128)]).intersection(box(-200, -R_IN, 200, R_IN))
    parts = [outer]
    for s in (-1, 1):
        h = SLOT_HW + BAR_W
        parts += [box(min(s * C0, s * SLOT_C), SLOT_CY - h, max(s * C0, s * SLOT_C), SLOT_CY + h), circ(h, (s * SLOT_C, SLOT_CY), 96)]
    g = unary_union(parts).difference(hole)          # 막대가 고리 바깥 둘레와 패인 곳 없이 이어짐
    g = unary_union([g] + [rack_tooth(x, True) for x in tooth_xs()] + [rack_tooth(x, False) for x in tooth_xs()])
    for s in (-1, 1):
        g = g.difference(K.stadium((s * SLOT_C0, SLOT_CY), (s * SLOT_C, SLOT_CY), 2 * SLOT_HW))
    return g.buffer(0)


@lru_cache(None)
def roller_asm():
    """롤러(자기 좌표, 꼬치 축 원점): 몸통 + 앞 턱 − 도는 구멍"""
    m = _cyl(R_ROLL, Z_ROLL[0], Z_FL[0] + 0.05, n=96) + _cyl(R_FL, Z_FL[0], Z_FL[1], n=96)
    return m - _cyl(K.TURN_D / 2, Z_ROLL[0] - 1, Z_FL[1] + 1, n=64)


def roller_solid(p):
    return roller_asm().translate((p[0], p[1], 0.0))


def roller_print():
    return _place(roller_asm().rotate((180.0, 0.0, 0.0)))


@lru_cache(None)
def frame_asm():
    return K.prism(frame_plan(), *Z_FR)


def frame_solid(X, fy=0.0):
    return frame_asm().translate((AX[0] + X, AX[1] + fy, 0.0))


def frame_at(X, fy=0.0):
    return affinity.translate(frame_plan(), AX[0] + X, AX[1] + fy)


def frame_print():
    return _place(frame_asm())


# ═════════════════ 뒤 받침판(굴대·멈춤 기둥·누름 팔 한 몸) ═════════════════
def plate_low():
    """받침판 판(z 0~3): 안내 꼬치 둘을 잇는 띠 + 가운데 판 + 누름 팔 뿌리로 가는 띠"""
    g = unary_union([box(-GX - 8, AX[1] + 2, GX + 8, AX[1] + 17), box(-X_LUG - 5, AX[1] - 6, X_LUG + 5, AX[1] + 3),
                     circ(SH_R + 6, AX, 96), circ(LUG_R + 2.5, (AX[0] - X_LUG, AX[1])), circ(LUG_R + 2.5, (AX[0] + X_LUG, AX[1])),
                     box(FG_X0 - 10, AX[1] + 16, FG_X0, FG_YB + 1)])
    return g


def finger_plan(lift=None):
    """누름 팔(뽑은 모양, 받침판 좌표): 뿌리 덩어리 + 가는 팔 + 아래로 내민 누름 끝. lift = 팔 끝이 들린 양(뿌리를 축으로 돌려 어림, None = 뽑은 그대로)"""
    root = box(FG_X0 - 10, FG_YB, FG_X0, FG_YB + 12)
    tip_y = FR_TOP - FG_D                  # 뽑은 모양에서 누름 끝 아랫점(조립하면 틀 윗변까지 들림)
    beam = box(FG_X0 - 0.5, FG_YB, FG_X1 + 1.0, FG_YB + FG_T)
    stem = unary_union([box(FG_X1 - 1.0, tip_y + 1.0, FG_X1 + 1.0, FG_YB + 0.5), circ(1.0, (FG_X1, tip_y + 1.0), 32)])
    arm = unary_union([beam, stem]).buffer(0)
    if lift is not None:
        arm = affinity.rotate(arm, math.degrees(math.atan2(lift, FG_L)), origin=(FG_X0, FG_YB + FG_T / 2))
    return unary_union([root, arm]).buffer(0)


def bar_slot():
    """굴대 끝 빗장 구멍(위아래로 가로지름, 굴대 축이 원점): 아래는 꼭 끼는 둥근 구멍, 위는 비탈이 꼭대기에서 만나는 물방울 꼴. 사방이 막혀 빗장이 앞으로 못 나옴"""
    rh, a = K.FIT_D / 2, ROOF * DEG
    g = unary_union([circ(rh, n=24), Polygon([(-rh * math.sin(a), rh * math.cos(a)), (rh * math.sin(a), rh * math.cos(a)), (0.0, rh / math.cos(a))])])
    return K.prism(g, -SH_R - 3, SH_R + 3).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, BAR_Z))


@lru_cache(None)
def plate_asm(lift=None):
    """받침판(조립 자리 좌표): 판 + 굴대(지름 12, 끝에 빗장 구멍) + 멈춤 기둥 둘(~9) + 누름 팔(~9.2) − 꼬치 구멍(꼭 낌)"""
    m = K.prism(plate_low(), *Z_PL) + _cyl(SH_R, Z_PL[1] - 0.1, Z_SH1, *AX, n=96)
    for s in (-1, 1):
        m = m + _cyl(LUG_R, Z_PL[1] - 0.1, Z_LUG1, AX[0] + s * X_LUG, AX[1], n=48)
    m = m + K.prism(finger_plan(lift), Z_PL[0], Z_FG1)
    for p in GUIDE_P:
        m = m - _cyl(K.FIT_D / 2, Z_PL[0] - 1, Z_SH1 + 1, *p, n=48)
    rh = K.FIT_D / 2                       # 가운데 꼬치 구멍: 뒤에서 들어가 Z_SKH 에서 막힘(고깔 천장이라 서포트 없음)
    m = m - _cyl(rh, Z_PL[0] - 1, Z_SKH, *AX, n=48) - mf.Manifold.cylinder(rh * 1.04 + 0.01, rh, 0.0, 48).translate((*AX, Z_SKH - 0.01))
    return m - bar_slot().translate((*AX, 0.0))


def plate_set():
    """조립한 받침판: 누름 팔 끝이 틀 윗변에 얹혀 들린 자리(틀과 0.02 띄워 어림)"""
    return plate_asm(round(FG_D + 0.02, 4))


def plate_print():
    return _place(plate_asm())


PARTS = [
    dict(file="114-frame.stl", label="이중 랙 틀(긴 고리 + 위·아래 랙 이 9개씩 + 양 끝 납작 막대)", count=1, make=frame_print,
         pose="납작하게 눕혀 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="114-plate.stl", label="뒤 받침판(굴대(끝에 빗장 구멍) + 멈춤 기둥 둘 + 누름 팔, 한 몸)", count=1, make=plate_print,
         pose="뒷면을 바닥에 놓고 굴대·기둥·누름 팔이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="114-pinion.stl", label="도는 몸(결손 피니언 이 4개 + 통 + D 꼴 끝, 한 몸)", count=1, make=rotor_print,
         pose="피니언을 바닥에 놓고 D 꼴 끝이 위로 서게 뽑아요(통은 피니언에서 비스듬히 벌어져 서포트 없음)"),
    dict(file="114-arm.stl", label="손잡이 팔(D 꼴 구멍 통 + 손잡이 기둥)", count=1, make=arm_print,
         pose="팔 판을 바닥에 놓고 통과 손잡이 기둥이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="114-roller.stl", label="롤러(앞 턱 달림)", count=2, make=roller_print,
         pose="앞 턱을 바닥에 놓고 몸통이 위로 서게 뽑아요(서포트 없음)"),
]


# ═════════════════ 움직임 흉내(틀 층 평면에서 실제 윤곽을 돌리고 밀어 봄) ═════════════════
# 좌표: 피니언 축이 원점. 틀 가운데 (X, fy). 피니언 각 psi(도, 반시계 +). dirn +1 = 반시계(책과 같음), −1 = 거꾸로.
# off = 피니언 축이 놀음으로 비킨 양, fy = 틀이 눌린 자리에서 위로 뜬 양(0 ~ FY_UP).
SIM_D = 1.0                            # 걸음(도)
MAIN_D = 0.5


@lru_cache(None)
def pin_sim():
    return pinion_plan(48)


@lru_cache(None)
def rack_pieces():
    """랙 이 하나씩(뿌리 띠 한 칸 포함): (x 작은 쪽, x 큰 쪽, 모양)"""
    out = []
    for top in (True, False):
        for x in tooth_xs():
            q = rack_tooth(x, top)
            x0, _, x1, _ = q.bounds
            xm = (x0 + x1) / 2
            sgn = 1 if top else -1
            band = box(xm - PC / 2, min(sgn * R_IN, sgn * (R_IN + 1.0)), xm + PC / 2, max(sgn * R_IN, sgn * (R_IN + 1.0)))
            g = unary_union([q, band]).buffer(0)
            out.append((g.bounds[0], g.bounds[2], g))
    return out


@lru_cache(None)
def zone():
    """흉내에 쓰는 틀 부분: 피니언이 닿을 수 있는 곳(위·아래 랙 이와 그 뿌리 띠). 고리 끝 호·멈춤 기둥은 피니언 이끝에서 멀어 빼요(입체 겹침 검사는 전체로)"""
    return unary_union([q for _, _, q in rack_pieces()]).buffer(0)


@lru_cache(None)
def zone_half(top):
    return zone().intersection(box(-50, 0.0, 50, 30) if top else box(-50, -30, 50, 0.0)).buffer(0)


_ROT = {}


def pin_at(psi, off=(0.0, 0.0)):
    k = (int(round((psi % 360.0) * 100)), off)
    g = _ROT.get(k)
    if g is None:
        if len(_ROT) > 30000:
            _ROT.clear()
        g = affinity.rotate(pin_sim(), k[0] / 100.0, origin=(0, 0))
        if off != (0.0, 0.0):
            g = affinity.translate(g, *off)
        _ROT[k] = g
    return g


def _pieces(psi, X, off, fy):
    pg = pin_at(psi, off)
    lim = RA + 0.1
    return pg, [affinity.translate(g, X, fy) for a, b, g in rack_pieces() if a + X - off[0] < lim and b + X - off[0] > -lim]


def ov(psi, X, off=(0.0, 0.0), fy=0.0):
    pg, ps = _pieces(psi, X, off, fy)
    parts = [pg.intersection(q) for q in ps]
    parts = [q for q in parts if not q.is_empty]
    return unary_union(parts) if parts else Polygon()


def _area(psi, X, off, fy):
    pg, ps = _pieces(psi, X, off, fy)
    return sum(pg.intersection(q).area for q in ps)


def push(psi, X, sg, off, fy, guess):
    """겹친 틀을 sg 쪽으로 겹치지 않는 가장 가까운 자리까지 밀어요(못 빠져나오면 None)"""
    s = max(0.02, guess * 1.3)
    x1 = X + sg * s
    while _area(psi, x1, off, fy) > TOL:
        s *= 1.8
        if s > 12.0:
            return None
        x1 = X + sg * s
    lo, hi = X, x1
    for _ in range(10):
        m = (lo + hi) / 2
        if _area(psi, m, off, fy) <= TOL:
            hi = m
        else:
            lo = m
    return hi


def normal(psi, X, off, fy, h=0.02):
    """겹친 넓이를 줄이는 틀 이동 방향 = 피니언이 틀을 미는 방향(단위)"""
    nx = -(_area(psi, X + h, off, fy) - _area(psi, X - h, off, fy))
    ny = -(_area(psi, X, off, fy + h) - _area(psi, X, off, fy - h))
    L = math.hypot(nx, ny)
    return (nx / L, ny / L) if L > 0 else None


@lru_cache(None)
def frame_mass():
    return vol(frame_asm()) * RHO_PLA * FILL


def roll_drag(mu):
    """롤러가 홈 벽을 따라 구를 때 홈 벽이 받는 끌림(누르는 힘 1 에 대한 몫, 113 과 같음): 롤러 구멍이 꼬치에 마찰 mu 로 문질러지는 돌림힘 ÷ 롤러 반지름.
    k = mu × 구멍 반지름 ÷ 롤러 반지름, 끌림 = k ÷ √(1 − k²)"""
    k = mu * (K.TURN_D / 2) / R_ROLL
    return k / math.sqrt(max(1e-9, 1 - k * k))


def _guide_solve(c, u, mu, m, W, yq):
    """틀이 m(+1 오른쪽) 쪽으로 갈 때: 피니언이 닿은 점 c(축 기준)에서 힘 u 로 밀고, 아래로 W 가 걸리고, 두 롤러(x = ±GX, 높이 YR)의
    위·아래 끝에서 홈 벽이 눌리고(N1, N2) 롤러 끌림이 가는 쪽 반대로 걸려요. 틀 높이 yq 에서 가는 쪽 반대로 일을 하는 부하 Q 를 얼마나 이길지 풀어요(풀이 없으면 None)"""
    g = roll_drag(mu)
    best = None
    for c1 in (-1, 1):
        for c2 in (-1, 1):
            ys = (YR + c1 * R_ROLL, YR + c2 * R_ROLL)
            A = np.array([[-m * g * c1, -m * g * c2, -m],
                          [1.0, 1.0, 0.0],
                          [-GX + ys[0] * m * g * c1, GX + ys[1] * m * g * c2, yq * m]])
            b = np.array([-u[0], -u[1] + W, -(c[0] * u[1] - c[1] * u[0])])
            try:
                n1, n2, q = np.linalg.solve(A, b)
            except np.linalg.LinAlgError:
                continue
            if c1 * n1 >= -1e-9 and c2 * n2 >= -1e-9:
                best = q if best is None else min(best, q)
    return best


def push_ratio(c, u, mu, X, fy):
    """피니언이 닿은 점 c 에서 방향 u 로 미는 힘 F 가 아래로 1 이 걸린 틀을 옆으로 밀 때 필요한 F. 끼면 무한대"""
    m = 1.0 if u[0] > 0 else -1.0
    q1 = _guide_solve(c, u, mu, m, 0.0, fy)
    if q1 is None or q1 <= 1e-9:
        return math.inf

    def moves(F):
        q = _guide_solve(c, (F * u[0], F * u[1]), mu, m, 1.0, fy)
        return q is not None and q > 0.0

    lo, hi = 0.0, 1.0
    while not moves(hi):
        hi *= 2.0
        if hi > 1e5:
            return math.inf
    for _ in range(30):
        mid = (lo + hi) / 2
        if moves(mid):
            hi = mid
        else:
            lo = mid
    return hi


def _fric_dirs(c, n, dirn, off, vx=0.0):
    """닿은 점에서 피니언 면이 틀 면에 대해 스치는 방향(틀이 받는 마찰 방향). 거의 미끄러지지 않으면 양쪽 다 봐요"""
    t = (-n[1], n[0])
    v = (-dirn * (c[1] - off[1]) - vx, dirn * (c[0] - off[0]))
    vt = v[0] * t[0] + v[1] * t[1]
    if abs(vt) < 0.05 * math.hypot(c[0] - off[0], c[1] - off[1]):
        return (t, (-t[0], -t[1]))
    return ((t if vt > 0 else (-t[0], -t[1])),)


def lock_mu(c, n, dirn, off, X, fy, vx=0.0, hi=2.0):
    """이 걸음에서 틀이 잠기기 시작하는 마찰 계수(이 옆면·롤러 구멍 모두 같은 마찰, 부하 없이 113 처럼). hi 까지 안 잠기면 hi"""
    ts = _fric_dirs(c, n, dirn, off, vx)
    m = 1.0 if n[0] > 0 else -1.0

    def ok(mu):
        for t in ts:
            q = _guide_solve(c, (n[0] + mu * t[0], n[1] + mu * t[1]), mu, m, 0.0, fy)
            if q is None or q <= 1e-9:
                return False
        return True

    if not ok(0.01):
        return 0.0
    if ok(hi):
        return hi
    lo, up = 0.01, hi
    while up - lo > 0.01:
        mid = (lo + up) / 2
        if ok(mid):
            lo = mid
        else:
            up = mid
    return lo


def run(X, psi, deg, dirn=1, off=(0.0, 0.0), fy=0.0, d=SIM_D, lock=True, stop_after=None, fy_after=None, until_rel=False):
    """손잡이를 deg 도 돌려요(d 도 씩). 틀은 닿은 면이 미는 쪽으로 겹치지 않을 만큼만 밀려요(천천히 돌릴 때, 누름 팔이 이가 놓은 자리에 잡아 둠).
    stop_after = 쉬었다가 다시 물린 뒤 이만큼 걸음을 더 보고 멈춤. fy_after = (걸음 수, fy): 그 걸음부터 틀이 fy 만큼 들림. until_rel = 처음 놓으면(4 걸음 안 닿음) 멈춤.
    돌려주는 값: steps, rel(이가 틀을 놓은 각·자리·밀던 쪽·걸음 번호), entries(쉬었다 처음 닿은 걸음), bad, lock(잠기기 시작하는 마찰 계수 가장 작을 때),
    both(두 랙 함께), opp_gap(미는 동안 맞은편 랙까지), dwell_gap(쉬는 각 가운데 틈), back(뒤로 밀린 양), brush(같은 랙을 다시 스침)"""
    rec = dict(steps=[], rel=[], bad=[], lock=9.0, lock_at=None, both=False, dwell_gap=9.0, opp_gap=9.0, entries=[], back=0.0, brush=0.0)
    contacts = []
    was, last_sg, guess = False, 0, 0.2
    pend = None
    after = None
    psi0 = psi
    n = int(round(deg / d))
    fy0 = fy
    for i in range(n):
        if fy_after is not None and i == fy_after[0]:
            fy = fy_after[1]
        psi += dirn * d
        g = ov(psi, X, off, fy)
        if g.area > TOL:
            parts = [q for q in getattr(g, "geoms", [g]) if q.area > TOL * 0.1]
            ys = [q.centroid.y - fy for q in parts]
            if any(y > 0 for y in ys) and any(y < 0 for y in ys):
                rec["both"] = True
            cy = g.centroid.y - fy
            sg0 = -dirn if cy > 0 else dirn            # 이 랙이 미는 쪽
            nv = normal(psi, X, off, fy)
            c = (g.centroid.x, g.centroid.y)
            sg = (1 if nv[0] > 0 else -1) if nv and abs(nv[0]) > 0.05 else sg0
            nx = push(psi, X, sg, off, fy, guess)
            if nx is None:
                rec["bad"].append(("밀리지 않음", round(psi % 360, 1), round(X, 2)))
                break
            if abs(nx) > X_LIM + 1e-6:
                rec["bad"].append(("끝 멈춤에 밀어붙임", round(psi % 360, 1), round(nx, 2)))
                break
            if lock:
                vp = (-dirn * (c[1] - off[1]), dirn * (c[0] - off[0]))
                vx = (vp[0] * nv[0] + vp[1] * nv[1]) / nv[0] if nv and abs(nv[0]) > 0.05 else 0.0
                lm = lock_mu(c, nv, dirn, off, X, fy, vx) if nv else 0.0
                if lm < rec["lock"]:
                    rec["lock"], rec["lock_at"] = lm, (round(psi % 360, 1), round(X, 2))
                rec["steps"].append(dict(psi=psi, X=X, c=c, n=nv, sg=sg, Xa=nx, vx=vx, fy=fy))
            if not was:
                if pend is not None and i - pend[3] <= 3 and pend[2] == sg0:
                    pend = None
                else:
                    if pend is not None or not rec["entries"]:
                        if pend is not None:
                            rec["rel"].append(pend)
                        pend = None
                        after = 0
                    rec["entries"].append((round(psi % 360, 1), round(X, 2), abs(nx - X), i, sg0))
            if sg != sg0:
                rec["back"] = max(rec["back"], abs(nx - X))
            guess = max(abs(nx - X), 0.05)
            X = nx
            if i % 3 == 0:
                rec["opp_gap"] = min(rec["opp_gap"], pin_at(psi, off).distance(affinity.translate(zone_half(cy < 0), X, fy)))
            if contacts and contacts[-1][1] == sg0 and i - contacts[-1][0] > 1:
                rec["brush"] = max(rec["brush"], abs(nx - X))
            contacts.append((i, sg0))
            was, last_sg = True, sg0
            if after is not None:
                after += 1
                if stop_after is not None and after >= stop_after:
                    break
        else:
            if was:
                pend = (round(psi % 360, 2), X, last_sg, i)
            was = False
            if until_rel and pend is not None and i - pend[3] >= 4:
                break
    if pend is not None:
        rec["rel"].append(pend)
    rec["X"] = X
    for k in range(1, len(contacts)):
        if contacts[k][1] != contacts[k - 1][1] and contacts[k][0] - contacts[k - 1][0] > 2:
            e = [q for q in rec["entries"] if q[3] == contacts[k][0]]
            if not e:
                continue
            mid = psi0 + dirn * d * ((contacts[k - 1][0] + contacts[k][0]) / 2 + 1)
            rec["dwell_gap"] = min(rec["dwell_gap"], pin_at(mid, off).distance(affinity.translate(zone(), e[0][1], fy0)))
    return rec


@lru_cache(None)
def main_run(dirn=1):
    """조립 자세(틀은 오른쪽 끝 멈춤, 피니언 PSI_ASM)에서 2바퀴 남짓(0.5° 씩)"""
    return run(X_LIM if dirn > 0 else X_LIM - 1.0, PSI_ASM, 2 * 360.0 + 40.0, dirn, d=MAIN_D)


def rest_spans(r, dirn=1):
    """두 번째 바퀴의 쉬는 각(놓은 각 ~ 다음에 닿는 각, 피니언 각 0~360)"""
    out = []
    for p, _, _, ir in r["rel"][1:3]:
        nxt = [e for e in r["entries"] if e[3] > ir][0]
        out.append((p, nxt[0], ((nxt[0] - p) * dirn) % 360.0))
    return out


def play_cases():
    """놀음: 피니언 축이 틀에 대해 여덟 방향으로 PLAY_R 만큼(틀은 누름 팔에 눌려 롤러 위 — 뜬 자리는 따로 봄)"""
    p = PLAY_R
    q = round(p / math.sqrt(2), 3)
    return (("피니언 축 오른쪽", (p, 0.0)), ("피니언 축 왼쪽", (-p, 0.0)), ("피니언 축 위", (0.0, p)), ("피니언 축 아래", (0.0, -p)),
            ("피니언 축 오른쪽 위", (q, q)), ("피니언 축 왼쪽 위", (-q, q)), ("피니언 축 오른쪽 아래", (q, -q)), ("피니언 축 왼쪽 아래", (-q, -q)))


def all_cases():
    return (("놀음 없음", (0.0, 0.0)),) + play_cases()


@lru_cache(None)
def play_runs():
    """반시계로 한 바퀴 남짓(1° 씩): 놀음마다 끼임·두 랙 함께 닿음·미는 동안 잠김. 조립 자세(끝 멈춤)에서 시작해서 끝 멈춤에서 첫 물림도 봄"""
    return [(name, off, run(X_LIM, PSI_ASM, 360.0 + 60.0, 1, off)) for name, off in play_cases()]


@lru_cache(None)
def coast(rps, mu):
    """한 바퀴 rps 번 빠르기로 돌릴 때, 이가 틀을 놓은 뒤 틀이 기세로 더 미끄러지는 거리·멈추는 시간·놓을 때 빠르기(가장 클 때).
    이는 틀을 밀기만 하고 당기지 못해요. 틀은 롤러 끌림(무게 + 누름 팔 힘)과 누름 팔 끝 마찰로만 느려진다고 보고 흉내(반시계, 0.5° 씩)"""
    st = [s_ for s_ in main_run(1)["steps"] if "c" in s_]
    dt = MAIN_D / (360.0 * rps)
    W = frame_mass() * G_ACC
    acc = (mu * FG_P + roll_drag(mu) * (W + FG_P)) / (frame_mass() * 1e-3) * 1000.0      # mm/s²
    phases, cur = [], [st[0]]
    for s0, s1 in zip(st, st[1:]):
        if abs(s1["psi"] - s0["psi"] - MAIN_D) > 1e-6:
            phases.append(cur)
            cur = []
        cur.append(s1)
    phases.append(cur)
    worst = (0.0, 0.0, 0.0)
    for ph in phases[1:-1]:
        xs = [ph[0]["X"]] + [s_["Xa"] for s_ in ph]
        if len(xs) < 3:
            continue
        D = 1.0 if xs[-1] > xs[0] else -1.0
        uf, v = D * xs[0], 0.0
        for x in xs[1:]:
            uq = D * x
            cu = uf + v * dt - 0.5 * acc * dt * dt if v > acc * dt else uf + v * v / (2 * acc)
            if uq > cu:
                v = (uq - uf) / dt
                uf = uq
            else:
                v = max(0.0, v - acc * dt)
                uf = cu
        extra = uf + v * v / (2 * acc) - D * xs[-1]
        if extra > worst[0]:
            worst = (extra, v / acc, v)
    return worst


ENTRY_STEPS = 24                       # 다시 물린 뒤 이만큼(0.5° 씩) 더 봄
ENTRY_MARGIN = 0.5                     # 이가 놓은 자리보다 이만큼 더 밀려 있어도(기세 + 넉넉히) 물리는지 봄, 그 너머가 끝 멈춤이면 멈춤 양 끝도


@lru_cache(None)
def entry_scan():
    """다시 물릴 때: 놀음마다(없음 + 여덟 방향), 위→아래·아래→위 둘 다, 틀이 이가 놓은 자리(놀음 흉내에서 봄)보다
    ① 빨리 돌려 기세로 더 미끄러진 자리(마찰 0.3), ② 그보다 넉넉히 ENTRY_MARGIN 더 간 자리(끝 멈춤을 넘으면 멈춤 흩어짐 양 끝)에 서 있을 때 맞은편 랙에 물리는 앞뒤를 0.5° 씩 돌려 봄.
    돌려주는 값: [(놀음 이름, 랙, 놓은 자리, [(틀 자리, 끼임 없음, 잠김 계수, 문제)])]"""
    out = []
    cz = coast(RPS_FAST, MUS[0])[0]
    base = [("놀음 없음", (0.0, 0.0), main_run(1))] + list(play_runs())
    for name, off, r in base:
        for which, nm in ((-1, "위 랙 → 아래 랙"), (1, "아래 랙 → 위 랙")):
            tr = [t for t in r["rel"] if t[2] == which]
            if not tr:
                out.append((name, nm, None, [(None, False, 0.0, r["bad"][:1])]))
                continue
            p, X, sg, _ = tr[0]
            far = abs(X) + ENTRY_MARGIN
            xs = sorted({round(min(abs(X) + cz, X_S - S_TOL), 3), round(min(far, X_S - S_TOL), 3)}
                        | ({round(X_S - S_TOL, 3), round(X_S + S_TOL, 3)} if far >= X_S - S_TOL else set()))
            res = []
            for ax in xs:
                if ax < abs(X) - 1e-9:
                    continue
                q = run(sg * ax, p + 1, 40.0, 1, off, 0.0, d=MAIN_D, stop_after=ENTRY_STEPS)
                bad = [b for b in q["bad"] if not (b[0] == "끝 멈춤에 밀어붙임" and q["back"] < 0.02 and abs(ax) > X_LIM)]
                res.append((ax, (not bad) and q["lock"] >= LOCK_NEED and not q["both"] and q["back"] < 0.02, q["lock"], bad[:1] or ([("뒤로 밀림", q["back"])] if q["back"] >= 0.02 else [])))
            out.append((name, nm, X, res))
    return out


@lru_cache(None)
def lifted_runs():
    """틀이 뜬 자리: 위 랙에 물린 뒤(처음 30° 는 눌린 자리) 틀이 홈 틈 끝까지(FY_UP) 떠서 위 랙을 밀고, 놓으면
    누름 팔에 눌려 내려앉음(그때 마지막 이가 위 랙을 조금 더 밀 수 있음) → 아래 랙에 물림(놀음 다섯 가지)"""
    out = []
    cases = (("놀음 없음", (0.0, 0.0)),) + tuple(c for c in play_cases() if c[1][0] == 0.0 or c[1][1] == 0.0)
    for name, off in cases:
        r = run(X_LIM, PSI_ASM, 200.0, 1, off, 0.0, fy_after=(30, FY_UP), until_rel=True)
        tr = [t for t in r["rel"] if t[2] == -1]
        q = None
        if tr:
            p, X, sg, _ = tr[0]
            q = run(X, p + 1, 40.0, 1, off, 0.0, d=MAIN_D, stop_after=ENTRY_STEPS)
        out.append((name, off, r, q))
    return out


@lru_cache(None)
def five_teeth():
    """비교: 이를 5개 남기면(판화처럼 많이) 두 랙에 한꺼번에 물려 끼는지"""
    global pin_sim
    keep = pin_sim
    full = K.CM.involute_gear(Z_T, M, s=math.pi * M / 2 - BL, rf=RF)
    full = affinity.rotate(full, STEP / 2, origin=(0, 0))
    g5 = unary_union([circ(R_BLANK, n=48), full.intersection(_wedge(0.0, 5 * STEP))]).buffer(0)
    _ROT.clear()
    pin_sim = lambda: g5   # noqa: E731
    try:
        r = run(X_LIM, PSI_ASM, 400.0, 1, lock=False)
    finally:
        pin_sim = keep
        _ROT.clear()
    return r


def lift_ratio(steps, off, mu):
    """위 랙을 미는 걸음마다 틀을 옆으로 미는 데 드는 힘(아래로 누르는 힘 1, 롤러 끌림·이 옆면 마찰 mu)의 위쪽 성분 ÷ 누르는 힘"""
    worst, at = 0.0, None
    for s_ in steps:
        if s_["c"][1] <= 0 or not s_["n"]:
            continue
        for t in _fric_dirs(s_["c"], s_["n"], 1, off, s_["vx"]):
            u = (s_["n"][0] + mu * t[0], s_["n"][1] + mu * t[1])
            F = push_ratio(s_["c"], u, mu, s_["X"], 0.0)
            L = F * u[1] / math.hypot(*u) if math.isfinite(F) else math.inf
            if L > worst:
                worst, at = L, (round(s_["psi"] % 360, 1), round(s_["X"], 2))
    return worst, at


def frame_drop_time(drop_mm, force_n, mass_g):
    """틀이 아래로 force_n(누름 팔 + 무게)에 눌려 drop_mm 만큼 내려앉는 데 걸리는 시간(초): t = √(2d / a)"""
    a = force_n / (mass_g * 1e-3) * 1000.0
    return math.sqrt(2.0 * drop_mm / a)


def dwell_time(dwell_deg, rps):
    return dwell_deg / 360.0 / rps


def finger_spring(extra=0.0):
    """누름 팔(외팔 판 스프링): 누르는 힘·끝 들림·뿌리 응력. extra = 조립한 자리보다 더 들린 양"""
    P = FG_P + FG_K * extra
    return dict(P=P, d=FG_D + extra, sig=6.0 * P * FG_L / (FG_B * FG_T ** 2))


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in GUIDE_H + (AX_H,):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def guide_rings():
    return [_ring(*p, Z_GRING[0]) for p in GUIDE_P]


def rollers():
    """롤러 자리: 틀이 눌려 롤러 구멍 위쪽이 꼬치에 얹힘(가운데가 꼬치보다 ROLL_PLAY 아래)"""
    return [roller_solid((p[0], p[1] - ROLL_PLAY)) for p in GUIDE_P]


def bar_skewer():
    """빗장 꼬치: 굴대 끝을 위아래로 가로지름"""
    return _cyl(K.SKEWER_D / 2, -BAR_L / 2, BAR_L / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((*AX, BAR_Z))


@lru_cache(None)
def statics():
    s = []
    for h, p in zip(GUIDE_H, GUIDE_P):
        s.append((f"{h} 꼬치", _sk(*p, SK_G[1], SK_G[2])))
    s += [(f"{h} 롤러", r) for h, r in zip(GUIDE_H, rollers())]
    s += [(f"{h} 고리", r) for h, r in zip(GUIDE_H, guide_rings())]
    s += [("받침판", plate_set()), ("가운데 꼬치", _sk(*AX, SK_A[1], SK_A[2])), ("빗장 꼬치", bar_skewer())]
    s += [("뒤판", board_solid()), ("바닥판", base_solid())]
    return s


def movers(psi, X, off=(0.0, 0.0), fy=0.0):
    return [("도는 몸", rotor_solid(psi, off)), ("손잡이 팔", arm_solid(psi, off)), ("손잡이 꼬치", handle_skewer(psi)), ("틀", frame_solid(X, fy))]


def sample_states():
    sts = [dict(psi=PSI_ASM, X=X_LIM)]
    st = [s for s in main_run(1)["steps"] if "c" in s]
    for s in st[::40]:
        sts.append(dict(psi=s["psi"], X=s["Xa"]))
    for X in (-X_LIM, X_LIM):
        for psi in range(0, 360, 60):
            if _area(float(psi), X, (0.0, 0.0), 0.0) <= TOL:
                sts.append(dict(psi=float(psi), X=X))
    return sts


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    states = sample_states()
    for s in states:
        mv = movers(s["psi"], s["X"])
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(각 {s['psi'] % 360:.0f}, 틀 {s['X']:.1f}) {v:.3f}")
            for sn, sm in st:
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}(각 {s['psi'] % 360:.0f}, 틀 {s['X']:.1f}) {v:.3f}")
    # 틀이 가장 떴을 때(누름 팔이 더 들림)도 틀·누름 팔·롤러
    for X in (-X_LIM, 0.0, X_LIM):
        up = frame_solid(X, FY_UP)
        for sn, sm in [("받침판(누름 팔 더 들림)", plate_asm(round(FG_D + FY_UP + 0.04, 4)))] + [(f"{h} 롤러(함께 들림)", roller_solid((p[0], p[1] + ROLL_PLAY))) for h, p in zip(GUIDE_H, GUIDE_P)]:
            v = vol(up ^ sm)
            n += 1
            worst = max(worst, v)
            if v > 0.01:
                bad.append(f"뜬 틀 · {sn}(틀 {X:.1f}) {v:.3f}")
    return bad, worst, n, len(states)


# ═════════════════ 조립 순서(입체 경로) ═════════════════
def assembly_seq():
    """(단계 이름, 새로 넣는 입체 목록, 넣는 방향, 거리)"""
    return [
        ("받침판(굴대 속에 가운데 꼬치를 꽂은 채)", [plate_set(), _sk(*AX, SK_A[1], SK_A[2])], (0, 0, 1), 40.0),
        ("안내 꼬치 둘(받침판 구멍으로)", [_sk(*p, SK_G[1], SK_G[2]) for p in GUIDE_P], (0, 0, 1), 40.0),
        ("틀(오른쪽 끝 멈춤까지 민 자리, 홈이 꼬치를 둘러쌈 — 누름 팔은 손가락으로 들었다 놓음)", [frame_solid(X_LIM)], (0, 0, 1), 40.0),
        ("롤러(홈 속 꼬치에)", rollers(), (0, 0, 1), 25.0),
        ("안내 꼬치 고리", guide_rings(), (0, 0, 1), 25.0),
        ("도는 몸(굴대에, 이 구간이 오른쪽)", [rotor_solid(PSI_ASM)], (0, 0, 1), 40.0),
        ("손잡이 팔(D 꼴 끝에)", [arm_solid(PSI_ASM)], (0, 0, 1), 40.0),
        ("빗장 꼬치(위에서 아래로)", [bar_skewer()], (0, 1, 0), 45.0),
        ("손잡이 꼬치", [handle_skewer(PSI_ASM)], (0, 0, 1), 40.0),
    ]


@lru_cache(None)
def assembly_paths():
    placed = [board_solid(), base_solid()]
    out = []
    for name, sols, d, dist in assembly_seq():
        worst = 0.0
        k = 0.0
        while k <= dist + 1e-9:
            for s_ in sols:
                m = s_.translate((d[0] * k, d[1] * k, d[2] * k))
                for p in placed:
                    worst = max(worst, vol(m ^ p))
            k += 1.0
        out.append((name, worst))
        placed += sols
    return out


# ═════════════════ 힘·응력 ═════════════════
def _modulus(g):
    """단면의 굽힘 단면 계수 최솟값(15° 씩 돌려 봄, 066 방식). 세제곱 mm"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        I = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, I / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def _scan(m, z0, z1, clip, moment):
    best, where = 0.0, None
    z = z0
    while z < z1:
        s = K.D.man_slice(m, z).intersection(clip)
        if not s.is_empty:
            sig = moment(z) / _modulus(s)
            if sig > best:
                best, where = sig, z
        z += 0.25
    return best, where


def layer_stress():
    """세워 뽑아 층이 가로지르는 곳: 손잡이 꼬치 끝을 옆으로 PUSH_N 에 밀 때 실제 입체를 잘라 잰 굽힘 응력.
    도는 몸은 굴대 위 통이므로 굴대 구멍 두 끝(앞 R1, 뒤 R2)이 짝힘으로 받아요: 통 단면 모멘트 = F(끝 − z) − R1(구멍 앞끝 − z)"""
    out = {}
    tip = SK_HAN[2]
    F = PUSH_N
    R1 = F * (tip - Z_FR[0]) / (Z_D1 - Z_FR[0])
    out["받침판 굴대"] = _scan(plate_asm(), Z_PL[1] + 0.1, Z_D1, circ(SH_R + 0.5, AX), lambda z: F * (tip - z))
    out["도는 몸 통"] = _scan(rotor_asm(), Z_FR[1] + 0.1, Z_HUB1 - 0.1, circ(HUB_R1 + 0.5), lambda z: abs(F * (tip - z) - R1 * (Z_D1 - z)))
    out["도는 몸 D 꼴 끝"] = _scan(rotor_asm(), Z_HUB1 + 0.1, Z_D1 - 0.2, circ(D_R + 0.5), lambda z: F * (tip - z) * max(0.0, Z_AHUB1 - z) / (Z_AHUB1 - Z_ARM[0]))
    hx, hy = HR * math.cos(ARM_DIR * DEG), HR * math.sin(ARM_DIR * DEG)
    out["손잡이 기둥"] = _scan(arm_asm(), Z_ARM[1] + 0.1, Z_PAD1 - 0.1, circ(PAD_R + 0.5, (hx, hy)), lambda z: F * (tip - z))
    out["멈춤 기둥"] = _scan(plate_asm(), Z_PL[1] + 0.1, Z_LUG1 - 0.2, circ(LUG_R + 0.5, (AX[0] + X_LUG, AX[1])),
                         lambda z: jam_force() * max(0.0, (Z_FR[0] + Z_FR[1]) / 2 - z))
    return out


def jam_force():
    """억지로 돌려 이가 막혔을 때 이 하나에 걸리는 힘(뉴턴): 손 힘 × 손잡이 반지름 ÷ 가장 안쪽 닿는 반지름(기초원)"""
    rb = RP * math.cos(20 * DEG)
    return PUSH_N * HR / rb


def tooth_root_stress():
    """억지로 돌려 이가 막혔을 때: 피니언 이·랙 이 하나에 거는 힘과 이뿌리 굽힘 응력(눕혀 뽑아 층과 나란함)"""
    F = jam_force()
    ring = Point(0, 0).buffer(RF + 0.3, 256).exterior
    g_in = pinion_plan().intersection(ring.buffer(0.01)).difference(circ(R_BLANK + 0.05, n=256))
    root_t = max((p.length for p in getattr(g_in, "geoms", [g_in])), default=0.0) / 2
    h = RA - RF
    sig = 6 * F * h / ((Z_FR[1] - Z_FR[0]) * root_t ** 2) if root_t else math.inf
    rt = 2 * (PC / 4 * RACK_K + DED * TAN20)
    sig_r = 6 * F * (ADD + DED) / ((Z_FR[1] - Z_FR[0]) * rt ** 2)
    return dict(F=F, sig=sig, root_t=root_t, sig_r=sig_r, rt=rt)


def skewer_bend(F, arm):
    """대나무 꼬치(지름 SKEWER_D)를 뒤판 앞면에서 팔 arm 끝에 F 로 굽힐 때 응력"""
    return F * arm / (math.pi * K.SKEWER_D ** 3 / 32)


# ═════════════════ 손잡이 팔·도는 몸이 앞으로 빠지지 않음 ═════════════════
BAR_UP = (K.FIT_D - K.SKEWER_D) / 2 / math.cos(ROOF * DEG)         # 빗장이 천장 비탈에 닿을 때까지 앞으로 노는 양
ARM_FWD = BAR_Z - K.SKEWER_D / 2 + BAR_UP - Z_AHUB1                # 그때까지 손잡이 팔이 앞으로 노는 양


@lru_cache(None)
def arm_hold():
    """입체를 실제로 앞으로 옮김(한 바퀴 12 자세). 돌려줌: (놀음만큼 갔을 때 겹침의 최댓값, 팔이 더 갈 때 빗장과 겹침의 최솟값, 도는 몸이 팔보다 더 갈 때 팔과의 최솟값,
    빗장이 더 갈 때 굴대와의 최솟값, 빗장이 옆으로 갈 때 굴대와의 최솟값, 치우친 빗장 끝과 손잡이 기둥 사이 가장 가까운 거리)"""
    bar, base = bar_skewer(), plate_set()
    up = lambda m, z: m.translate((0.0, 0.0, float(z)))   # noqa: E731
    bar1 = up(bar, BAR_UP - 0.005)
    free, da, dr, gap = vol(bar1 ^ base), 1e9, 1e9, 9.0
    side = BORE_CLR + D_CL + 0.3
    pillar = arm_asm() - _cyl(HUB_R + 0.1, 0.0, 40.0, n=64)            # 빗장이 막는 통 앞면은 빼고 손잡이 기둥 쪽만
    for a in range(0, 360, 30):
        arm, rot = arm_solid(a), rotor_solid(a)
        arm1 = up(arm, ARM_FWD - 0.02)
        free = max(free, vol(arm1 ^ bar1), vol(arm1 ^ base))
        da = min([da] + [vol(up(arm, ARM_FWD + z) ^ bar1) for z in (0.3, 1.0, 2.0, 3.5, 5.0, 8.0)])
        dr = min([dr] + [vol(up(rot, ARM_FWD + z) ^ arm1) for z in (0.3, 1.0, 2.0, 4.0)])
        u = rotp((-side, 0.0), ARM_DIR + a)
        near = pillar.rotate((0.0, 0.0, a)).translate((AX[0] + u[0], AX[1] + u[1], 0.0))
        gap = min([gap] + [float(near.min_gap(bar.translate((0.0, s_, 0.0)), 9.0)) for s_ in (0.8, -0.8)])
    db = min(vol(up(bar, BAR_UP + z) ^ base) for z in (0.3, 1.0, 2.0, 3.0, 5.0))
    ds = min(vol(bar.translate((x, 0.0, 0.0)) ^ base) for x in (-3.0, -1.0, -0.4, 0.4, 1.0, 3.0))
    return free, da, dr, db, ds, gap


def bar_loads():
    """손 10 N 이 손잡이 꼬치 끝에서 팔과 도는 몸을 가장 나쁘게 기울일 때 앞을 막는 것이 받는 힘. 뒤는 피니언의 이 없는 둘레(반지름 R_BLANK)만 받침판에 닿고, 앞은 빗장에 닿고,
    굴대는 옆으로만 버틴다고 봄. 빗장과 나란한 쪽이 아닌 데로 기울면 앞 닿는 곳이 축까지 가까워지므로 0 으로 봄. 돌려줌: (빗장, 견줌: 반지름 5 고리로 막았을 때 고리)"""
    num = PUSH_N * math.hypot(HR + R_BLANK, SK_HAN[2] - (Z_FR[0] + Z_AHUB1) / 2)
    return num / R_BLANK, num / (R_BLANK + K.RING_OD / 2)


def bar_post_stress(V):
    """굴대 끝(빗장 구멍 옆 두 기둥과 천장)이 빗장에게서 V 를 받을 때 (기둥, 천장) 응력. 빗장이 팔에 끌리는 마찰(0.5)만큼 한쪽 비탈이 더 받음"""
    return post_loads(SH_R, K.FIT_D / 2, ROOF * DEG, CAP_T, V, 0.5 + 0.5 / (2 * math.tan(ROOF * DEG)))


@lru_cache(None)
def post_loads(R, rh, ang, cap, load, share, h=0.4):
    """둥근 굴대(반지름 R) 끝을 가로지르는 물방울 꼴 구멍(반지름 rh, 천장 비탈 ang)의 천장을 빗장이 앞으로 load 로 밀 때 응력. 구멍과 수직인 면을 잘게 나눈 평면 탄성 계산(칸마다 두께 = 굴대의 현 길이).
    오른쪽 비탈이 share 만큼 받고 비탈은 바깥으로도 밂. 돌려줌: (구멍 옆 기둥, 천장)의 단면 응력(고르게 당기는 몫 + 굽힘)의 가장 큰 값"""
    zt, apex = rh * math.cos(ang), rh / math.cos(ang)
    nx = 2 * int(round(R / h))
    dx = 2 * R / nx
    nb, nz = int(round(3 * rh / h)), int(round((apex + cap) / h))
    dz = (apex + cap) / nz
    xs, zs = -R + dx * np.arange(nx + 1), dz * np.arange(-nb, nz + 1)
    xc, zc = (xs[1:] + xs[:-1]) / 2, (zs[1:] + zs[:-1]) / 2
    solid = np.array([[not (x * x + z * z < rh * rh or (z > zt and abs(x) < (apex - z) / math.tan(ang))) for z in zc] for x in xc])
    D = E_PLA / (1 - 0.35 ** 2) * np.array([[1, 0.35, 0], [0.35, 1, 0], [0, 0, 0.325]])

    def bmat(s, t):
        dn = np.array([[-(1 - t), 1 - t, 1 + t, -(1 + t)], [-(1 - s), -(1 + s), 1 + s, 1 - s]]) / 4 * np.array([[2 / dx], [2 / dz]])
        b = np.zeros((3, 8))
        b[0, 0::2], b[1, 1::2], b[2, 0::2], b[2, 1::2] = dn[0], dn[1], dn[1], dn[0]
        return b

    g = 1 / math.sqrt(3)
    ke = sum(bmat(s, t).T @ D @ bmat(s, t) for s in (-g, g) for t in (-g, g)) * dx * dz / 4
    nid = lambda i, j: i * (nb + nz + 1) + j   # noqa: E731
    n = 2 * (nx + 1) * (nb + nz + 1)
    A, used, dofs = np.zeros((n, n)), set(), {}
    thick = 2 * np.sqrt(R * R - xc * xc)
    for i, j in zip(*np.nonzero(solid)):
        nd = [nid(i, j), nid(i + 1, j), nid(i + 1, j + 1), nid(i, j + 1)]
        d = np.array([q for k in nd for q in (2 * k, 2 * k + 1)])
        A[np.ix_(d, d)] += ke * thick[i]
        dofs[i, j] = d
        used.update(nd)
    f = np.zeros(n)
    for sg, part in ((1, share), (-1, 1 - share)):
        near = sorted(used, key=lambda k: math.hypot(xs[k // (nb + nz + 1)] - sg * rh * math.sin(ang), zs[k % (nb + nz + 1)] - zt))[:3]
        for k in near:
            f[2 * k] += sg * load * part * math.tan(ang) / 3
            f[2 * k + 1] += load * part / 3
    free = np.array([q for k in sorted(used) if k % (nb + nz + 1) != 0 for q in (2 * k, 2 * k + 1)])
    u = np.zeros(n)
    u[free] = np.linalg.solve(A[np.ix_(free, free)], f[free])
    B0 = bmat(0.0, 0.0)
    sig = {k: D @ B0 @ u[d] for k, d in dofs.items()}

    def lin(c, w, s, half):
        a = w.sum()
        c0 = (c * w).sum() / a
        inert = (w * (c - c0) ** 2).sum() + (w * (2 * half) ** 2).sum() / 12
        m = (s * w * (c - c0)).sum()
        return max(abs((s * w).sum() / a + m * (e - c0) / inert) for e in (c.min() - half, c.max() + half))

    post = 0.0
    for j in range(nb, nb + nz):
        if zc[j] < zt:
            for sg in (1, -1):
                ii = [i for i in range(nx) if solid[i, j] and xc[i] * sg > 0]
                post = max(post, lin(xc[ii], thick[ii] * dx, np.array([sig[i, j][1] for i in ii]), dx / 2))
    top = 0.0
    for i in range(nx):
        if abs(xc[i]) < rh * math.sin(ang):
            jj = [j for j in range(nb, nb + nz) if solid[i, j] and zc[j] > zt]
            top = max(top, lin(zc[jj], np.full(len(jj), thick[i] * dz), np.array([sig[i, j][0] for j in jj]), dz / 2))
    return post, top


# ═════════════════ 손가락 자리 ═════════════════
FINGER_R, FINGER_L = 8.0, 15.0


def finger_check():
    """손잡이 꼬치 바깥 15 mm 둘레 지름 16 mm 원기둥(손가락)이 한 바퀴 내내 다른 부품·뒤판·바닥판에서 몇 mm"""
    worst, who = 99.0, ""
    for k in range(24):
        psi = 15.0 * k
        hx, hy = handle_xy(psi)
        fing = _cyl(FINGER_R, SK_HAN[2] - FINGER_L, SK_HAN[2], hx, hy, 32)
        for X in (-X_S, 0.0, X_S):
            for nm, o in list(statics()) + [("틀", frame_solid(X))]:
                g = fing.min_gap(o, 14.0)
                if g < worst:
                    worst, who = g, nm
    return worst, who


# ═════════════════ D 꼴 헛도는 각 ═════════════════
@lru_cache(None)
def d_play():
    """D 꼴 끝을 D 꼴 구멍(한쪽 틈 D_CL) 속에서 돌려 처음 닿는 각(도)"""
    inner, outer = d_plan(), d_plan(D_CL)
    lo, hi = 0.0, 10.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if outer.buffer(1e-6).contains(affinity.rotate(inner, mid, origin=(0, 0))):
            lo = mid
        else:
            hi = mid
    return lo


# ═════════════════ 안내 글 ═════════════════
STEP_TEXTS = [
    "꼬치를 표대로 잘라요. 25 mm 4개, 30 mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
    "뒤 받침판(뒤판에 붙이는 판)의 뒷면에는 굴대(가운데 굵은 기둥) 속으로 들어가는 구멍이 있어요. 여기에 25 mm 꼬치 1개를 뒤에서 막힐 때까지 밀어 넣어요. "
    "굴대가 앞을 보게 들고, 뒤로 나온 꼬치 끝을 K8 에 꽂으며 받침판을 뒤판에 딱 붙여요. 그다음 25 mm 꼬치 2개를 받침판 양 끝 구멍으로 D9·R9 에 꽂아요. 이 둘은 뒤판 뒤로 1 mm 쯤 나오게 밀어요.",
    "받침판 위쪽의 가는 누름 팔(휘는 팔) 끝을 손가락으로 살짝 들고, 이중 랙 틀을 받침판 앞에 대요. 이때 틀 양 끝 막대의 긴 홈에 D9·R9 꼬치가 들어가게 해요. "
    "틀을 오른쪽 끝까지 밀어요(틀 안쪽 둥근 끝이 받침판의 작은 기둥에 닿을 때까지). 그다음 누름 팔을 놓아요. 누름 팔 끝이 틀 윗변에 얹혀요.",
    "롤러(꼬치에 끼워 구르는 작은 바퀴) 2개를 앞 턱이 앞을 보게 들어요. D9·R9 꼬치에 끼워 홈 속으로 밀어 넣어요. 꼬치 끝에 얇은 고리를 1개씩 끼워 롤러가 빠지지 않게 해요.",
    "도는 몸(피니언과 통이 한 몸)을 이가 4개 있는 쪽이 오른쪽을 보게 들어요. 굴대에 끼워 받침판까지 밀어요. 피니언이 틀 안쪽 한가운데에 들어가요.",
    "손잡이 팔 가운데의 D 꼴 구멍(둥근 구멍의 한쪽이 평평한 모양)을 도는 몸 앞 끝의 D 꼴에 맞춰 끼워요. 손잡이 기둥은 왼쪽을 봐요. "
    "이제 굴대 끝이 팔 앞으로 나와 있어요. 굴대 끝의 구멍에 25 mm 꼬치를 위에서 아래로 밀어 넣어요. 위와 아래로 똑같이 나오게 해요. "
    "이 꼬치가 빗장(문을 가로질러 잠그는 막대)이 되어 손잡이 팔과 도는 몸이 앞으로 빠지지 않아요.",
    "손잡이 기둥 구멍에 30 mm 꼬치를 끝까지 꽂아요.",
    "손잡이를 반시계 방향(시곗바늘과 반대)으로 돌려요. 피니언의 이가 위 랙에 물리면 틀이 왼쪽으로, 아래 랙에 물리면 오른쪽으로 가요. "
    "한 바퀴에 두 번, 이가 어느 랙에도 닿지 않아 틀이 쉬어요. 시계 방향(거꾸로)으로는 돌리지 마세요. 실수로 돌려서 이가 걸리면, 반시계 방향으로 조금 되돌린 뒤 다시 돌려요.",
]

GUIDE = dict(
    principle="결손 피니언(이가 둘레의 일부에만 남은 작은 톱니바퀴)은 12개 자리 가운데 4개에만 이가 있어요. "
              "피니언을 둘러싼 긴 고리 틀의 안쪽 윗변과 아랫변에는 랙(곧은 막대에 줄지어 난 톱니)이 서로 마주 보고 나 있어요. "
              "손잡이로 피니언을 한 방향으로 계속 돌려요. 이 4개가 위로 올라가면 위 랙을 밀어 틀이 왼쪽으로 가요. 아래로 내려가면 아래 랙을 밀어 틀이 오른쪽으로 가요. "
              "이가 한쪽 랙을 다 놓고 맞은편 랙에 닿기 전까지 잠깐은 틀이 쉬어요. 고르게 도는 움직임이 곧게 오가는 움직임으로 바뀌어요.",
    steps=STEP_TEXTS,
    ask=["피니언에 이가 5개 있으면 어떻게 될까요? 이가 위 랙과 아래 랙에 한꺼번에 닿으면 틀은 어느 쪽으로 가야 할까요?",
         "손잡이를 한 바퀴 돌리면 틀은 몇 번 오가고, 몇 mm 를 갈까요? 피니언 둘레(원의 바깥 길이)에서 이 4개가 지나가는 길이와 비교해 봐요."],
    simplify=[],      # 아래에서 숫자를 넣어 채워요
    note="뽑는 자세는 이래요. 틀은 납작하게 눕혀요. 받침판은 뒷면을 바닥에 놓아요. 도는 몸은 피니언을 바닥에 놓아요. 손잡이 팔은 팔 판을 바닥에 놓아요. 롤러는 앞 턱을 바닥에 놓아요. 모두 서포트 없이 뽑혀요. "
         "채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
         "롤러는 꼬치 위에서 손가락으로 튕기면 빙글 돌아야 해요. 뻑뻑하면 사포를 감은 꼬치로 롤러 구멍을 문질러 다듬어요. 도는 몸도 굴대에서 손가락으로 가볍게 돌아야 해요.",
)


STROKE_SIM = M_STROKE                  # _fill_guide 가 흉내 값으로 바꿈
REST_SIM = 0.0


def _fill_guide():
    r = main_run(1)
    rs = rest_spans(r, 1)
    rest = sum(x[2] for x in rs) / max(1, len(rs))
    xs = [x for _, x, *_ in r["rel"]]
    stroke = max(xs) - min(xs)
    global STROKE_SIM, REST_SIM
    STROKE_SIM, REST_SIM = stroke, rest
    lk = r["lock"]
    STEP_TEXTS[7] = ("손잡이를 반시계 방향(시곗바늘과 반대)으로 돌려요. 피니언의 이가 위 랙에 물리면 틀이 왼쪽으로, 아래 랙에 물리면 오른쪽으로 가요. "
                     f"한 바퀴에 두 번, 피니언이 {rest:.0f}도쯤 도는 동안은 이가 어느 랙에도 닿지 않아 틀이 쉬어요. "
                     + ("거꾸로 돌려도 돼요." if CW_OK else "시계 방향(거꾸로)으로는 돌리지 마세요. 실수로 돌려서 이가 걸리면, 반시계 방향으로 조금 되돌린 뒤 다시 돌려요."))
    fs = finger_spring()
    GUIDE["simplify"] = [
        f"피니언 축을 모델(책의 기계를 본뜬 3D 설계) 자리(높이 {M_CY:g} mm)에서 {AX[1] - M_CY:g} mm 올려 뒤판 {AX_H} 구멍 높이 {AX[1]:g} mm 에 두었어요.",
        f"모델은 피니언 축이 뒤판에서 나온 굵은 통에 꽂혀 있어요. 여기서는 뒤판에 대는 받침판과 한 몸인 굴대(굵기 {2 * SH_R:g} mm 둥근 기둥) 위에서 "
        "도는 몸(피니언 + 통 + D 꼴 끝)이 돌아요. 굴대가 피니언 구멍 길이 내내 받쳐 주어서 피니언이 구멍 틈보다 더 비키지 않아요. "
        f"받침판은 꼬치 셋(D9·R9·{AX_H})이 붙잡고, 가운데 꼬치는 굴대 속에 묻혀요. 꼬치를 바로 축으로 쓰면 꼬치 둘레가 많이 놀아서 이가 덜 물려요.",
        f"모델에는 손잡이가 없어요. 손잡이 팔(손잡이 구멍이 축에서 {HR:g} mm)을 도는 몸 앞 끝의 D 꼴(둥근 막대의 한쪽을 평평하게 깎은 모양)에 끼워 돌림을 전해요. "
        "굴대 끝을 가로지르는 빗장 꼬치가 손잡이 팔을 막고, 손잡이 팔이 도는 몸을 막아서 둘 다 앞으로 빠지지 않아요. 손으로 당겨도 풀리지 않게 고리 대신 빗장을 썼어요. 손잡이 팔은 피니언 이 구간의 반대쪽을 봐요.",
        f"모델의 막대 안내(네모 구멍이 뚫린 덩어리 둘) 대신 막대에 긴 홈을 뚫고, 홈 속 꼬치(D9·R9, 축에서 옆으로 {GX:g} mm)에 꿴 롤러(지름 {2 * R_ROLL:g} mm) 위에 틀을 걸었어요. "
        "이가 랙을 미는 힘은 옆으로만 가지 않고 위아래로도 기울어요. 홈 벽이 꼬치에 바로 미끄러지면 마찰이 조금만 커도 틀이 기울어 잠겨요. "
        f"롤러가 구르면 꼬치 둘레 마찰이 롤러 반지름 비만큼 줄어서, 모든 곳의 마찰 계수가 {lk:.2f} 를 넘기 전에는 잠기지 않아요(보통은 0.3~0.5). "
        f"홈은 롤러를 위아래로 감싸서(틈 한쪽 {SLOT_GAP:g} mm) 틀이 롤러에서 {FY_UP:.1f} mm 넘게 뜰 수 없어요.",
        f"받침판 위쪽의 가는 누름 팔(휘는 팔)이 틀 윗변을 약 {fs['P'] * 1000 / 9.81:.0f} 그램 무게로 눌러요. 이가 틀을 놓으면 틀은 그 자리에 머물고, "
        "빨리 돌려도 기세로 조금만 더 미끄러져요. 틀이 롤러에서 뜨지 않게 눌러 주기도 해요.",
        f"끝 멈춤은 받침판의 작은 기둥 둘(굴대와 한 몸)이에요. 틀 안쪽 둥근 끝이 기둥에 닿는 곳이 틀 가운데에서 {X_S:g} mm 예요. "
        f"이가 틀을 놓는 자리({STROKE_SIM / 2:.1f} mm 쯤)보다 조금 바깥이라 이가 틀을 멈춤에 밀어붙이지 않고, 틀이 멈춤에 닿아 있어도 다음 이가 잘 물려요(검사에서 확인).",
        f"처음 들어가는 이(반시계로 돌 때 맨 앞 이) 하나만 이끝(이의 맨 끝)을 반지름 {RA:g} mm 에서 {FIRST_TIP:g} mm 까지 낮추고, 위 랙은 왼쪽으로·아래 랙은 오른쪽으로 {abs(RACK_SHIFT):g} mm 씩 비켜 놓았어요. "
        "이가 한 랙을 놓고 맞은편 랙에 처음 닿을 때 이끝끼리 부딪히지 않고 이의 옆쪽 면이 먼저 닿아서, 굴대나 틀이 조금 놀아도 잘 물려요. "
        f"틀을 놓는 마지막 이는 원본 그대로여서 왕복 폭은 {stroke:.1f} mm(모델 {M_STROKE:.1f}), 쉬는 각은 {rest:.0f}도쯤(모델 {M_REST[0][1] - M_REST[0][0]:.1f}도)이에요. "
        "랙을 비켜 놓아서 반시계로만 돌려야 해요(원본도 한 방향으로 돌려요).",
        "랙 이뿌리(이와 이 사이의 밑바닥)를 모델보다 0.5 mm 더 깊게 팠고, 피니언 이뿌리 옆도 조금 깎았어요. 굴대·꼬치 놀음으로 피니언이 랙 쪽으로 조금 다가가도 이끝이 바닥이나 이뿌리에 걸리지 않아요.",
        "모델처럼 이는 4개만 남겼어요. 5개를 남기면 위 랙과 아래 랙에 한꺼번에 물려 돌 수 없어요(검사에서 비교).",
    ]


_fill_guide()


# ═════════════════ 그림 ═════════════════
def pinion_draw(psi):
    return affinity.translate(affinity.rotate(pinion_plan(), psi, origin=(0, 0)), *AX)


def arm_draw(psi):
    base, (hx, hy) = _arm_base()
    g = base.difference(K.fit_hole(hx, hy)).difference(d_plan(D_CL))
    return affinity.translate(affinity.rotate(g, psi, origin=(0, 0)), *AX)


def plate_draw():
    m = unary_union([plate_low(), finger_plan(FG_D), circ(SH_R, AX, 96), circ(LUG_R, (AX[0] - X_LUG, AX[1])), circ(LUG_R, (AX[0] + X_LUG, AX[1]))])
    for p in GUIDE_P + [AX]:
        m = m.difference(K.fit_hole(*p))
    return m


def bar_draw():
    return box(AX[0] - K.SKEWER_D / 2, AX[1] - BAR_L / 2, AX[0] + K.SKEWER_D / 2, AX[1] + BAR_L / 2)


def _push_state(dirn=1, top=True):
    """그림에 쓸 자세: 위(또는 아래) 랙을 미는 한가운데쯤"""
    st = [s for s in main_run(dirn)["steps"] if "c" in s and (s["c"][1] > 0) == top]
    st = [s for s in st if abs(s["X"]) < 3.0]
    s = st[len(st) // 2]
    return s["psi"], s["Xa"]


def draw():
    C_ = K.D.C
    psi_p, X_p = _push_state(1, True)
    f = K.Fig(1300, 900)
    f.at(650, 760, 3.9)
    f.text(20, 28, f"{NO:03d} {NAME} 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("A", "U"), rows=(2, 13))
    f.path(plate_draw(), "#dbe3ec", "#64748b", 1.0, 0.8)
    f.path(frame_at(X_S), "none", C_["part_s"], 1.0, 1.0, "5 3")
    f.printed(frame_at(X_p), 0.9)
    f.printed(pinion_draw(psi_p), 0.95, hatch="hp2")
    f.printed(arm_draw(psi_p), 0.6)
    for s_ in (-1, 1):
        f.path(circ(LUG_R, (AX[0] + s_ * X_LUG, AX[1])), "#94a3b8", "#475569", 1.0)
    for p in GUIDE_P:
        f.printed(circ(R_ROLL, (p[0], p[1] - ROLL_PLAY)), 0.7)
        f.path(circ(R_FL, (p[0], p[1] - ROLL_PLAY)), "none", C_["part_s"], 0.8, 1.0, "2 2")
    for h, p in zip(GUIDE_H, GUIDE_P):
        f.skewer_end(*p, name=h, dy=16)
    f.text(AX[0] + 7, AX[1] - 9, AX_H, "hn", "start")
    f.path(circ(SH_R, AX), "#dbe3ec", "#64748b", 0.9)
    f.path(bar_draw(), "#e8c48a", "#8a5a1f", 0.9)
    hx = handle_xy(psi_p)
    f.skewer_end(*hx, name="")
    f.arc_arrow(AX[0], AX[1], RA + 14, 200, 330)
    f.line(-40, AX[1] + 32, -62, AX[1] + 32, "arr", False, True)
    f.text(-51, AX[1] + 35, "위 랙에 물리면 왼쪽으로", "s")
    f.line(40, AX[1] - 30, 62, AX[1] - 30, "arr", False, True)
    f.text(51, AX[1] - 36, "아래 랙에 물리면 오른쪽으로", "s")
    f.label(X_p + 18, AX[1] + HP + 1.5, 70, 166, "위 랙(이가 아래로)", "start")
    f.label(X_p - 18, AX[1] - HP - 1.5, -70, 20, "아래 랙(이가 위로)", "end")
    tp = rotp((AX[0] + RP, AX[1]), psi_p + 45, AX)
    f.label(tp[0], tp[1], -95, 150, "결손 피니언(이 4개, 반시계로 돎)", "end")
    f.label(hx[0] - 2, hx[1] + 2, -100, 136, "손잡이 팔 + 손잡이 꼬치(맨 앞)", "end")
    f.label(GUIDE_P[1][0] + R_ROLL * 0.7, GUIDE_P[1][1] - R_ROLL * 0.7, 96, 70, "막대 홈 속 롤러(꼬치에 꿰어 굴러요)", "start")
    f.label(FG_X0 + 8, FG_YB + FG_T, -40, 160, "누름 팔(틀 윗변을 가볍게 눌러요)", "end")
    f.label(AX[0] + X_LUG, AX[1] + 1, 70, 120, "멈춤 기둥(틀 안쪽 끝이 닿아요)", "start")
    f.label(AX[0] + 0.5, AX[1] - BAR_L / 2 + 1.5, -70, 40, "빗장 꼬치(굴대 끝을 가로질러 막아요)", "end")
    f.label(-GX - 4, AX[1] + 6, -110, 104, "뒤 받침판(굴대·기둥·누름 팔 한 몸)", "end")
    K.notes(f, 820, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품(틀·피니언·롤러는 받침판 바로 앞, 손잡이 팔은 맨 앞), 회색 = 뒤 받침판. 점선 = 조립할 때 틀 자리(오른쪽 끝), 롤러 둘레 점선 = 앞 턱.",
        f"● 손잡이 한 바퀴에 틀이 한 번 오가요(폭 약 {STROKE_SIM:.0f} mm, 모델 {M_STROKE:.0f}). 이가 한쪽 랙을 놓고 맞은편에 닿기 전까지 틀이 쉬어요(피니언 {REST_SIM:.0f}° 쯤).",
        f"● 피니언은 받침판 굴대(굵기 {2 * SH_R:g} mm) 위에서 돌아요. 가운데 꼬치({AX_H})는 굴대 속에 묻혀 있고, 굴대 끝의 빗장 꼬치가 손잡이 팔을 막아요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1100, 1000)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지 + 꼬치 자르기 표", "h", "start", px=True)
    g.at(550, 160, 2.6)
    g.printed(frame_plan(), 1.0)
    g.dimension(-BAR_END, -Y_OUT - 6, BAR_END, -Y_OUT - 6, f"{2 * BAR_END:.0f}", (0, 15))
    g.dimension(C0 + 22, -Y_OUT, C0 + 22, Y_OUT, f"{2 * Y_OUT:.0f}", (22, 0))
    g.text(0, Y_OUT + 8, f"이중 랙 틀 1개(두께 {Z_FR[1] - Z_FR[0]:g}, 랙 이 {N_RACK}개씩, 이 간격 {PC:.2f}, 막대 홈 폭 {2 * SLOT_HW:.1f})", "s")
    # 받침판
    g.at(550, 400, 2.6)
    pd = affinity.translate(plate_draw(), -AX[0], -AX[1] - 8)
    g.path(pd, "#dbe3ec", "#64748b", 1.2)
    for c_ in [(0.0, -8.0), (-X_LUG, -8.0), (X_LUG, -8.0)]:
        g.path(circ(SH_R if c_[0] == 0.0 else LUG_R, c_).difference(circ(K.FIT_D / 2, c_) if c_[0] == 0.0 else Point(0, 0).buffer(0)), "#94a3b8", "#475569", 1.0)
    g.label(FG_X1 - 8, FG_YB + FG_T - AX[1] - 8, FG_X1 + 20, FG_YB - AX[1], "누름 팔(가늘게 휘어 틀을 눌러요)", "start")
    g.text(0, 45, f"뒤 받침판 1개(판 두께 {Z_PL[1] - Z_PL[0]:g}, 굴대 지름 {2 * SH_R:g} 높이 {Z_SH1:.1f}, 멈춤 기둥 둘, 누름 팔 길이 {FG_L:g} 두께 {FG_T:g})", "s")
    # 도는 몸
    g.at(170, 640, 4.6)
    bore = circ(SH_R + BORE_CLR)
    g.printed(pinion_plan().difference(bore), 1.0, hatch="hp2")
    g.path(circ(HUB_R1).difference(bore), "#fde68a", C_["part_s"], 1.0)
    g.path(d_plan().difference(bore), "#fcd34d", C_["part_s"], 1.0)
    g.path(circ(RP, n=128), "none", "#c2410c", 0.7, 1.0, "2 2")
    g.dimension(-RA, -RA - 4, RA, -RA - 4, f"이끝 지름 {2 * RA:g}", (0, 15))
    g.text(0, RA + 10, "도는 몸 1개(앞에서 본 모양)", "s")
    g.text(0, RA + 5.5, f"굴대 구멍 {2 * (SH_R + BORE_CLR):.1f}, D 꼴 끝 {Z_D1 - Z_HUB1:.1f} 길이", "s")
    # 손잡이 팔
    g.at(480, 640, 3.6)
    base, (hx, hy) = _arm_base()
    ap = affinity.rotate(base.difference(K.fit_hole(hx, hy)).difference(d_plan(D_CL)), 180.0 - ARM_DIR, origin=(0, 0))
    g.printed(ap, 1.0)
    g.dimension(-HR, -HUB_R - 6, 0, -HUB_R - 6, f"손잡이 구멍까지 {HR:g}", (0, 15))
    g.text(-HR / 2, HUB_R + 10, "손잡이 팔 1개(가운데 D 꼴 구멍)", "s")
    # 롤러
    g.at(860, 620, 5.0)
    g.printed(circ(R_FL).difference(circ(K.TURN_D / 2)), 0.5)
    g.printed(circ(R_ROLL).difference(circ(K.TURN_D / 2)), 1.0)
    g.text(0, R_FL + 9, "롤러 2개", "s")
    g.text(0, R_FL + 5, f"지름 {2 * R_ROLL:g}(앞 턱 {2 * R_FL:g}), 길이 {Z_FL[1] - Z_ROLL[0]:.1f}, 도는 구멍 {K.TURN_D:.2f}", "s")
    # 꼬치 표
    y0 = 860
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2). 더 살 것은 없어요."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    fr0 = frame_at(X_S)
    pin0 = pinion_draw(PSI_ASM)
    pl0 = plate_draw()
    arm0 = arm_draw(PSI_ASM)
    rolls = [circ(R_FL, (p[0], p[1] - ROLL_PLAY)).difference(circ(K.TURN_D / 2, p)) for p in GUIDE_P]
    rings_g = [circ(K.RING_OD / 2 - 0.3, p) for p in GUIDE_P]
    bar_a = [bar_draw()]
    base = [("뒤판", K.BOARD_T, "board")]
    sk_all = list(GUIDE_H) + [AX_H]
    t = STEP_TEXTS
    steps = [
        dict(cap=t[0]),
        dict(cap=t[1], new=[pl0], sk=sk_all, stack=base + [("받침판", Z_PL[1], "new")], stack_title="D9 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=t[2], new=[fr0], old=[pl0], sk_old=sk_all),
        dict(cap=t[3], new=rolls + rings_g, old=[pl0, fr0], sk_old=sk_all,
             stack=base + [("받침판", Z_PL[1], "old"), ("롤러", Z_ROLL[1] - Z_ROLL[0], "new"), ("앞 턱", Z_FL[1] - Z_FL[0], "new"), ("고리", 2, "ring")],
             stack_title="D9 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=t[4], new=[pin0], old=[pl0, fr0] + rolls + rings_g, sk_old=sk_all),
        dict(cap=t[5], new=[arm0] + bar_a, old=[pl0, fr0, pin0] + rolls + rings_g, sk_old=sk_all,
             stack=base + [("받침판", Z_PL[1], "old"), ("피니언", Z_HUB1 - Z_PL[1], "old"), ("손잡이 팔", Z_AHUB1 - Z_ARM[0], "new"), ("빗장", K.SKEWER_D, "new")],
             stack_title="굴대 옆모습(왼쪽이 뒤판)"),
        dict(cap=t[6], old=[pl0, fr0, pin0, arm0] + rolls + rings_g + bar_a, sk_old=sk_all),
        dict(cap=t[7], old=[pl0, fr0, pin0, arm0] + rolls + rings_g + bar_a, sk_old=sk_all,
             spin=[(AX[0], AX[1], HR + 9, 200, 330)], arrows=[(-45, AX[1] + 32, -65, AX[1] + 32), (45, AX[1] - 30, 65, AX[1] - 30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps,
                        cols=("A", "U"), rows=(2, 13), per_row=4, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def check():
    rows = []
    # 1 자리
    names = [K.name_of(*K.hole(h)) for h in GUIDE_H + (AX_H,)]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위, 두 안내 꼬치는 축에서 좌우 같은 거리·같은 높이, 피니언 축은 뒤판 구멍 위(받침판 굴대 속)",
                      all(names) and abs(GUIDE_P[0][1] - GUIDE_P[1][1]) < 1e-9 and abs(GUIDE_P[0][0] + GUIDE_P[1][0] - 2 * AX[0]) < 1e-9,
                      f"안내 꼬치 {', '.join(GUIDE_H)}(축에서 옆으로 {GX:g}, 축보다 {YR:g} 위), 가운데 꼬치 {AX_H}. 축 높이 {AX[1]:g}(모델 {M_CY:g} 에서 {AX[1] - M_CY:g} mm 올림)"))
    # 2 원본 구성
    tip_t = K.CM.tip_thickness(Z_T, M, s=math.pi * M / 2 - BL)
    tips = [max(math.hypot(*c) for c in pinion_plan().intersection(_wedge(STEP * j + 1, STEP * (j + 1) - 1)).exterior.coords) for j in range(CNT)]
    ok2 = (Z_T == 12 and CNT == 4 and N_RACK == 9 and abs(M - 0.04 * K.UNIT) < 1e-9 and abs(ADD - 0.7 * M) < 1e-9 and abs(HP - 0.24 * K.UNIT) < 1e-9
           and tip_t >= 1.0 and all(abs(t_ - RA) < 0.05 for t_ in tips[:-1]) and abs(tips[-1] - FIRST_TIP) < 0.05)
    rows.append(K.row("원본과 같은 이: 피니언 잇수 12·모듈 2·이 4개(0~3번 칸), 이끝 14(처음 들어가는 이 하나만 낮춤), 랙 이 9개씩 두 줄·피치선 ±12·이끝 모듈의 0.7배", ok2,
                      f"피니언 피치 반지름 {RP:g}, 칸마다 이끝(실제 윤곽) {', '.join(f'{t_:.2f}' for t_ in tips)}, 이 없는 둘레 {R_BLANK:g}, 이끝 두께 {tip_t:.2f}; "
                      f"랙 이 간격 {PC:.3f}, 피치선 ±{HP:g}, 이끝 {HP - ADD:g}, 이뿌리 {R_IN:g}(모델 {0.24 * K.UNIT + 1.25 * M:g} 보다 0.5 깊게), 위·아래 랙 비킴 {RACK_SHIFT:+g}·{-RACK_SHIFT:+g}"))
    # 3 왕복
    r1 = main_run(1)
    rel = r1["rel"]
    xs = [x for _, x, *_ in rel]
    per = len(rel) >= 4 and abs(rel[2][1] - rel[0][1]) < 0.01 and abs(rel[3][1] - rel[1][1]) < 0.01
    stroke = max(xs) - min(xs) if xs else 0.0
    rs = rest_spans(r1, 1)
    rest = [w for _, _, w in rs]
    ok3 = (not r1["bad"]) and per and abs(stroke - M_STROKE) <= 0.05 * M_STROKE and len(rest) == 2 and abs(rest[0] - rest[1]) <= 1.0 and min(rest) > 0
    rows.append(K.row("반시계로 2바퀴 넘게 돌리면(피니언·틀 실제 윤곽을 0.5° 씩, 끝 멈춤 조립 자세에서 시작) 틀이 오가고, 바퀴마다 같은 자리에서 놓아 어긋남이 쌓이지 않음, 왕복 폭이 모델의 5% 안", ok3,
                      f"이가 틀을 놓는 자리(놓는 각) {', '.join(f'{x:+.2f}({p:.1f}°)' for p, x, *_ in rel[:4])}, 왕복 폭 {stroke:.2f} mm(모델 {M_STROKE:.2f}, {100 * (stroke / M_STROKE - 1):+.1f}%). "
                      f"쉬는 각 {', '.join(f'{a:.1f}~{b:.1f}°({w:.1f}°)' for a, b, w in rs)}(모델 {', '.join(f'{a:g}~{b:g}°({b - a:.1f}°)' for a, b in M_REST)} — 처음 들어가는 이를 낮춘 만큼 늦게 물려요)"
                      + (f". 문제: {r1['bad'][:2]}" if r1["bad"] else "")))
    # 4 다시 물릴 때
    sc = entry_scan()
    n_all = sum(len(res) for *_, res in sc)
    bad5 = [f"{nm} {rk}(놓은 자리 {X}, 틀 자리 {ax}: 잠김 {lk:.2f} {bd})" for nm, rk, X, res in sc for ax, ok, lk, bd in res if not ok]
    lk5 = min((lk for *_, res in sc for _, _, lk, _ in res), default=0.0)
    rels = [abs(X) for _, _, X, _ in sc if X is not None]
    cz = {mu: coast(RPS_FAST, mu) for mu in MUS}
    room = X_LIM - max(rels)
    rows.append(K.row("맞은편 랙에 처음 물릴 때 이끝끼리 부딪히지 않음: 놀음마다(없음 + 여덟 방향 0.3), 위→아래·아래→위 둘 다, 틀이 이가 놓은 자리·기세로 더 미끄러진 자리·그보다 0.5 더 간 자리(넘으면 끝 멈춤 양 끝) 어디에 서 있든(실제 윤곽, 0.5° 씩, 잠김 계수 기준까지)",
                      not bad5 and room >= 0.1,
                      ("; ".join(bad5[:4]) + ". " if bad5 else "")
                      + f"{len(sc)}가지 × 틀 자리 = {n_all}번(이가 놓은 자리에서 물리는 것은 다음 검사의 놀음 흉내에서). 이가 놓는 자리 {min(rels):.2f}~{max(rels):.2f}, "
                      f"끝 멈춤 {X_S:g}(흩어짐 {S_TOL:g}) — 이가 틀을 멈춤에 밀어붙이지 않는 여유 가장 적을 때 {room:.2f} mm. "
                      f"한 바퀴 1초로 돌려 이가 놓은 뒤 기세로 더 미끄러지는 거리: " + ", ".join(f"마찰 {mu:g} 이면 {c[0]:.2f} mm" for mu, c in cz.items())
                      + f". 첫 이가 닿은 뒤 {ENTRY_STEPS} 걸음 동안 잠기기 시작하는 마찰 계수 가장 작을 때 {lk5:.2f}(기준 {LOCK_NEED:.2f}; 이끝끼리 맞서면 0)"))
    # 5 놀음을 넣고 돌림
    pr = play_runs()
    bad6 = [f"{nm}: {r['bad'][:1]}" for nm, _, r in pr if r["bad"]]
    both = [nm for nm, _, r in pr if r["both"]] + (["놀음 없음"] if r1["both"] else [])
    opp = min([r["opp_gap"] for *_, r in pr] + [r1["opp_gap"]])
    lkp = min((r["lock"], nm, r["lock_at"]) for nm, _, r in pr)
    f5 = five_teeth()
    ok6 = not bad6 and not both and opp > 0.1 and lkp[0] >= LOCK_NEED and (bool(f5["bad"]) or f5["both"])
    rows.append(K.row(f"놀음(피니언 축이 틀에 대해 여덟 방향 {PLAY_R:g} mm)을 넣고 끝 멈춤에서 한 바퀴 남짓 돌려도 끼지 않고 잠기지 않음, 한 랙을 미는 동안 맞은편 랙에 닿지 않음. 이 5개면 잠김(비교)", ok6,
                      ("; ".join(bad6[:3]) + ". " if bad6 else "") + ("함께 닿음: " + ", ".join(both[:3]) + ". " if both else "")
                      + f"놀음 {len(pr)}가지. 잠기기 시작하는 마찰 계수 가장 작을 때 {lkp[0]:.2f}({lkp[1]}, 각·틀 {lkp[2]}). 미는 동안 피니언과 맞은편 랙 사이가 가장 가까울 때 {opp:.2f} mm. "
                      f"비교로 이를 5개 남기면: {'두 랙에 함께 닿고 ' if f5['both'] else ''}{'끼임 ' + str(f5['bad'][:1]) if f5['bad'] else '끼지 않음'}"))
    # 6 쉬는 동안·누름 팔
    dg = min([r["dwell_gap"] for *_, r in pr] + [r1["dwell_gap"]])
    br = max([r["brush"] for *_, r in pr] + [r1["brush"]])
    w_rest = dwell_time(min(rest), RPS_FAST)
    W = frame_mass() * G_ACC
    t_drop = frame_drop_time(FY_UP, FG_P + W, frame_mass())
    fs0, fs1 = finger_spring(), finger_spring(FY_UP)
    ok7 = dg > 0.2 and br < 0.1 and t_drop < 0.5 * w_rest and fs1["sig"] < SIG_SPRING and FG_T >= 1.2 and FG_D >= 0.4
    rows.append(K.row(f"쉬는 동안: 피니언이 틀에 안 닿음, 누름 팔이 틀을 이가 놓은 자리에 잡아 두고 눌러 내려앉힘(휘는 팔 응력 {SIG_SPRING:.1f} 아래, 두께 1.2 이상)", ok7,
                      f"쉬는 각 가운데에서 피니언과 틀 사이가 가장 가까울 때 {dg:.2f} mm(놀음 섞어). 이가 랙을 놓은 뒤 같은 랙을 다시 스쳐 틀이 밀린 양 가장 클 때 {br:.2f} mm. "
                      f"누름 팔(길이 {FG_L:g}, 두께 {FG_T:g}, 폭 {FG_B:g}): 조립하면 끝이 {FG_D:.2f} mm 들려 {fs0['P']:.2f} 뉴턴으로 누르고 뿌리 응력 {fs0['sig']:.1f}, "
                      f"틀이 가장 떠서 {FY_UP:g} mm 더 들리면 {fs1['P']:.2f} 뉴턴·응력 {fs1['sig']:.1f}. 틀 {frame_mass():.1f} 그램. "
                      f"뜬 틀이 누름 팔 힘과 무게로 다시 내려앉는 데 {t_drop * 1000:.0f} 천분의 1초(한 바퀴 1초로 돌려도 쉬는 시간 {w_rest * 1000:.0f} 의 반 아래)"))
    # 7 끼임(안내)
    allr = [("놀음 없음", (0.0, 0.0), r1)] + list(pr)
    lk = min((r["lock"], nm, r["lock_at"]) for nm, _, r in allr)
    hands = {}
    for mu in MUS:
        h = 0.0
        for s_ in r1["steps"]:
            if "c" in s_ and s_["n"]:
                u_ = s_["n"]
                F_ = push_ratio(s_["c"], u_, mu, s_["X"], 0.0)
                h = max(h, F_ * abs(s_["c"][0] * u_[1] - s_["c"][1] * u_[0]) / HR if math.isfinite(F_) else math.inf)
        hands[mu] = h * (W + FG_P) + mu * FG_P * RP / HR
    ok8 = lk[0] >= LOCK_NEED and all(math.isfinite(h) for h in hands.values())
    rows.append(K.row(f"틀이 롤러 안내에서 기울어 끼지 않음: 미는 걸음마다 모든 접촉(이 옆면·롤러 구멍)에 같은 마찰 계수를 쓸 때 잠기기 시작하는 계수가 {LOCK_NEED:.2f}(0.7 의 1.1배) 이상", ok8,
                      f"미는 걸음마다 실제 닿은 점과 미는 방향, 이 면이 스치는 쪽 마찰로 힘의 평형을 풀었어요(부하 없이, 가는 쪽 반대 부하를 조금이라도 이기는지). "
                      f"틀은 양 끝 막대 홈이 롤러(축에서 옆으로 {GX:g}, 위로 {YR:g}, 반지름 {R_ROLL:g})의 위·아래 끝에 걸리고, 롤러 구멍이 꼬치에 문질러지는 끌림(마찰 × {K.TURN_D / 2:.1f} ÷ {R_ROLL:g})이 가는 쪽 반대로 걸려요. "
                      f"잠기기 시작하는 마찰 계수 가장 작을 때 {lk[0]:.2f}({lk[1]}, 각·틀 {lk[2]}; 놀음 {len(allr)}가지 — 뜬 자리는 아래 검사). "
                      "손잡이 꼬치에 드는 힘(누름 팔 힘·무게·마찰로): " + ", ".join(f"마찰 {mu:g} 에서 약 {h * 1000 / 9.81:.0f} 그램 무게" for mu, h in hands.items())))
    # 7b 틀이 뜬 자리
    lr = lifted_runs()
    bad8b = []
    lk8b = 9.0
    for nm, off, r, q in lr:
        if r["bad"] or r["both"]:
            bad8b.append(f"{nm}: 미는 동안 {r['bad'][:1]}{' 두 랙' if r['both'] else ''}")
        lk8b = min(lk8b, r["lock"])
        if q is None:
            bad8b.append(f"{nm}: 놓지 않음")
            continue
        lk8b = min(lk8b, q["lock"])
        if q["bad"] or q["both"] or q["back"] >= 0.02:
            bad8b.append(f"{nm}: 다음 물림 {q['bad'][:1]}")
    lifts = {mu: max(lift_ratio(r["steps"], off, mu)[0] for _, off, r in allr) for mu in (0.3, 0.5)}
    ok8b = not bad8b and lk8b >= LOCK_NEED
    rows.append(K.row(f"틀이 롤러에서 가장 뜬 자리({FY_UP:g} mm, 홈이 롤러를 위아래로 감싸 더 못 뜸)로 위 랙을 밀어도 끼지 않고 잠기지 않음, 놓은 자리에서 내려앉아 다음 물림도 됨", ok8b,
                      ("; ".join(bad8b[:3]) + ". " if bad8b else "")
                      + f"위 랙에 물린 뒤 30° 부터 틀을 {FY_UP:g} mm 띄운 채 밀었어요(놀음 {len(lr)}가지: 없음·오른쪽·왼쪽·위·아래). 잠기기 시작하는 마찰 계수 가장 작을 때 {lk8b:.2f}. "
                      f"뜬 틀은 위 랙이 피니언에서 멀어 놓는 자리가 이르고, 내려앉은 뒤 아래 랙에 잘 물려요. "
                      f"(참고: 틀을 옆으로 미는 힘의 위쪽 성분 ÷ 아래로 누르는 힘 가장 클 때 마찰 0.3 에서 {lifts[0.3]:.2f}, 0.5 에서 {lifts[0.5]:.2f} — 1 아래라 보통은 뜨지 않아요. 그래도 뜬 자리를 흉내에 넣었어요)"))
    # 8 거꾸로
    r2 = run(X_LIM - 1.0, PSI_ASM, 360.0, -1, d=SIM_D, lock=False)
    trs = tooth_root_stress()
    sk_g = skewer_bend(trs["F"], (Z_ROLL[0] + Z_ROLL[1]) / 2 + K.BOARD_T / 2)
    ls = layer_stress()
    ok9 = (CW_OK == (not r2["bad"])) and trs["sig"] < SIG_FLAT and trs["sig_r"] < SIG_FLAT and ls["멈춤 기둥"][0] < SIG_MAX and sk_g < 40.0
    rows.append(K.row("거꾸로(시계 방향) 돌리면: 흉내 결과와 학생 글이 맞고, 걸린 채 손 힘으로 억지로 돌려도 힘이 지나가는 길(피니언 이, 랙 이, 멈춤 기둥, 안내 꼬치)이 견딤", ok9,
                      (f"거꾸로 돌리면 {'걸림 ' + str(r2['bad'][:1]) if r2['bad'] else '오감'}. 원본은 한 방향(반시계)으로 정해 돌리고, 여기서는 랙을 반시계에 맞춰 비켜 놓아서 "
                       "글에 「반시계로만 돌려요, 걸리면 반시계로 되돌려요」라고 썼어요. " if not CW_OK else "거꾸로 돌려도 괜찮아서 글에 그렇게 썼어요. ")
                      + f"억지로 돌리면(손 {PUSH_N:g} 뉴턴 × 손잡이 {HR:g} mm, 이 힘은 가장 안쪽 기초원 반지름으로 잡아 {trs['F']:.1f} 뉴턴): "
                      f"피니언 이뿌리(두께 {2 * trs['root_t']:.1f}) {trs['sig']:.1f}, 랙 이뿌리(두께 {trs['rt']:.1f}) {trs['sig_r']:.1f}(둘 다 눕혀 뽑아 층과 나란해서 {SIG_FLAT:g} 아래면 됨), "
                      f"틀이 멈춤 기둥에 밀릴 때 기둥 뿌리(층이 가로지름) {ls['멈춤 기둥'][0]:.1f}({SIG_MAX:g} 아래), 틀이 롤러를 밀 때 안내 꼬치 굽힘 {sk_g:.1f}(대나무, 40 아래)"))
    # 9 겹침
    bad, worst, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세 + 틀이 가장 뜬 자리), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 가장 클 때 {worst:.4f} 세제곱 mm(도는 몸·손잡이 팔·손잡이 꼬치·틀·받침판(누름 팔 얹힌 자리)·롤러·꼬치 셋·빗장·고리 둘·뒤판·바닥판)"))
    # 10 조립 경로
    ap = assembly_paths()
    asm_ov = _area(PSI_ASM, X_LIM, (0.0, 0.0), 0.0)
    rows.append(K.row("조립 순서대로 부품을 앞에서 밀어 넣을 때 이미 끼운 것에 막히지 않음(입체 경로), 조립 자세에서 피니언이 틀에 안 닿음", all(v_ <= 0.01 for _, v_ in ap) and asm_ov <= TOL,
                      "; ".join(f"{nm} {v_:.3f}" for nm, v_ in ap) + f". 조립 자세(틀 오른쪽 끝, 이 구간 오른쪽)에서 피니언과 틀 겹친 넓이 {asm_ov:.4f}"))
    # 11 손잡이
    fg, fwho = finger_check()
    y_low = AX[1] - HR - K.SKEWER_D / 2
    engage = Z_PAD1 - Z_HH
    ok11 = HR >= 18 and engage >= 8 and SK_HAN[2] <= 60 and fg >= 12.0 and y_low - K.BASE_TOP >= 12
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 꼬치 8 mm 이상 물림, 끝이 뒤판 앞 60 mm 이내, 손가락 자리(꼬치 끝 15 mm 둘레 지름 16 원기둥) 12 mm 이상", ok11,
                      f"손잡이 꼬치가 축에서 {HR:g} mm, 기둥에 {engage:g} mm 물림, 뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g} mm, 가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm. "
                      f"손가락 원기둥을 15° 씩 한 바퀴 돌리며 틀(왼쪽 끝·가운데·오른쪽 끝)·받침판·꼬치·고리·뒤판·바닥판까지 가장 가까울 때 {fg:.1f} mm({fwho})"))
    # 12 앞뒤 쌓기
    ok12 = (Z_FR[0] - Z_PL[1] >= 0.2 and Z_FL[0] - Z_FR[1] >= 0.3 and Z_ROLL[1] >= Z_FR[1] and Z_ROLL[0] >= Z_PL[1] and Z_GRING[0] >= Z_FL[1]
            and SK_G[2] - Z_GRING[1] >= 4 and SK_A[2] + 1.5 < BAR_Z - K.FIT_D / 2 and Z_ARM[0] - Z_FR[1] >= 3.0 - 1e-9 and Z_D1 < Z_AHUB1 < BAR_Z - K.SKEWER_D / 2 and Z_SH1 < Z_PAD1
            and Z_LUG1 > Z_FR[0] + 4 and Z_LUG1 < Z_HUB1 and Z_FG1 >= Z_FR[1] and Z_HH - Z_ARM[1] >= 2.0)
    rows.append(K.row("앞뒤(z) 쌓기: 피니언과 랙이 같은 층, 틀은 받침판과 롤러 앞 턱 사이, 롤러 몸통이 틀 두께를 다 덮음, 멈춤 기둥·누름 팔이 틀 층에 있음, 안내 꼬치가 고리 앞으로 4 mm 이상, 가운데 꼬치는 빗장 구멍 뒤에서 끝남", ok12,
                      f"받침판 {Z_PL[0]:g}~{Z_PL[1]:g} · 틀·피니언 {Z_FR[0]:g}~{Z_FR[1]:g} · 도는 몸 통 ~{Z_HUB1:g}, D 꼴 끝 ~{Z_D1:g} · 손잡이 팔 {Z_ARM[0]:g}~{Z_AHUB1:g}(기둥 ~{Z_PAD1:g}) · "
                      f"롤러 {Z_ROLL[0]:g}~{Z_ROLL[1]:g}, 앞 턱 {Z_FL[0]:g}~{Z_FL[1]:g} · 안내 고리 {Z_GRING[0]:g}~{Z_GRING[1]:g}(꼬치 끝 {SK_G[2]:g}) · 빗장 {BAR_Z - K.SKEWER_D / 2:.1f}~{BAR_Z + K.SKEWER_D / 2:.1f}(가운데 꼬치 끝 {SK_A[2]:g}, 굴대 끝 {Z_SH1:.1f}) · "
                      f"멈춤 기둥 ~{Z_LUG1:g} · 누름 팔 ~{Z_FG1:g} · 손잡이 꼬치 {SK_HAN[1]:g}~{SK_HAN[2]:g}"))
    # 13 꼬치 길이
    ok13 = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(SK_G[2], SK_A[2]) <= 40 and SK_HAN[2] <= 60 \
        and abs(SK_G[2] - SK_G[1] - SK_G[0]) < 1e-9 and abs(SK_A[2] - SK_A[1] - SK_A[0]) < 1e-9 \
        and sum(s_["count"] for s_ in SKEWERS) == 5 and STEP_TEXTS[0].count("25 mm 4개") == 1 and sum(s_["count"] for s_ in SKEWERS if s_["len"] == 25) == 4 and STEP_TEXTS[0].count("30 mm 1개") == 1
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판 꼬치는 앞으로 40 mm 이내, 손잡이 끝 60 mm 이내, 꼬치 자르기 글이 표와 같음", ok13,
                      f"안내 {SK_G[0]}(앞 {SK_G[2]:g}), 가운데 {SK_A[0]}(앞 {SK_A[2]:g}, 뒤판 뒤로 {-K.BOARD_T - SK_A[1]:g}), 빗장 {BAR_L}, 손잡이 {SK_HAN[0]}(뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g}), 모두 {sum(s_['count'] for s_ in SKEWERS)}개"))
    # 14 구멍·D 꼴
    hr = {}
    for h, p in zip(GUIDE_H, GUIDE_P):
        hr[f"받침판 {h}(꼭 낌)"] = (_hole_r(plate_asm(), 1.5, p), K.FIT_D / 2)
    hr[f"굴대 속 {AX_H}(꼭 낌)"] = (_hole_r(plate_asm(), 8.0, AX), K.FIT_D / 2)
    hr["도는 몸 굴대 구멍"] = (_hole_r(rotor_asm(), 6.0, (0.0, 0.0)), SH_R + BORE_CLR)
    hr["도는 몸 굴대 구멍(D 꼴 끝)"] = (_hole_r(rotor_asm(), 18.0, (0.0, 0.0)), SH_R + BORE_CLR)
    hr["굴대 끝 빗장 구멍(꼭 낌)"] = (_hole_r(plate_asm().translate((0.0, -AX[1], -BAR_Z)).rotate((-90.0, 0.0, 0.0)), 3.0, (AX[0], 0.0)), K.FIT_D / 2)
    hx, hy = HR * math.cos(ARM_DIR * DEG), HR * math.sin(ARM_DIR * DEG)
    hr["손잡이 구멍(꼭 낌)"] = (_hole_r(arm_asm(), Z_HH + 4.0, (hx, hy)), K.FIT_D / 2)
    hr["롤러 구멍(돎)"] = (_hole_r(roller_asm(), 6.0, (0.0, 0.0)), K.TURN_D / 2)
    ok14 = all(abs(a - b) < 0.06 for a, b in hr.values())
    shaft_r = K.D.man_slice(plate_asm(), 8.0).intersection(circ(SH_R + 1, AX)).bounds
    hb = _hole_r(arm_asm(), Z_HH - 1.0, (hx, hy))
    dp = d_play()
    d_in = vol(rotor_asm() ^ arm_asm())
    rows.append(K.row("구멍 크기(부품을 잘라 잼), 손잡이 팔 D 꼴 구멍이 D 꼴 끝에 들어가고 돌림을 모양으로 전함(헛도는 각 2° 이하)", ok14 and hb == 0.0 and d_in < 0.01 and 2 * dp <= 2.0,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f", 굴대 지름 {shaft_r[2] - shaft_r[0]:.2f}. "
                      f"D 꼴 끝(둥근 반지름 {D_R:g}, 평평한 면이 축에서 {D_FLAT:g}, 구멍 틈 한쪽 {D_CL:g})과 손잡이 팔 겹침 {d_in:.3f}, 실제 윤곽으로 돌려 처음 닿는 각 {dp:.2f}° — "
                      f"돌리기 시작할 때 손잡이가 헛도는 각 {2 * dp:.1f}°(손잡이 끝에서 {HR * 2 * dp * DEG:.1f} mm, 돌림은 꼬치가 아니라 D 꼴 면이 전함). 손잡이 구멍 바닥 막힘"))
    # 15 기울기
    tilt = 2 * BORE_CLR / (Z_D1 - Z_FR[0])
    rim_z = tilt * RA / 2
    ok15 = rim_z < Z_FR[0] - Z_PL[1] + 0.3 and BORE_CLR <= PLAY_R
    rows.append(K.row("도는 몸이 굴대 위에서 기울어도(구멍 틈 ÷ 구멍 길이) 피니언이 받침판에 걸리지 않고, 피니언 가운데가 비키는 양이 흉내의 놀음 안", ok15,
                      f"기울기 {math.degrees(tilt):.1f}°(틈 {2 * BORE_CLR:.1f} ÷ 길이 {Z_D1 - Z_FR[0]:.1f}), 피니언 이끝이 앞뒤로 {rim_z:.2f} mm 흔들려요(받침판까지 {Z_FR[0] - Z_PL[1]:.1f}, 닿아도 받침판에 미끄러짐). "
                      f"피니언은 굴대 구멍 안에 있어서 가운데가 구멍 틈 {BORE_CLR:g} 보다 더 비키지 않고, 흉내에는 꼬치·받침판 구멍 틈까지 넉넉히 {PLAY_R:g} 를 넣었어요"))
    # 16 손 힘이 지나가는 길
    ok16 = all(v_[0] < SIG_MAX for k_, v_ in ls.items() if k_ != "멈춤 기둥")
    sk_a = skewer_bend(PUSH_N, SK_HAN[2])
    rows.append(K.row(f"손 힘 {PUSH_N:g} 뉴턴으로 손잡이 꼬치 끝을 옆으로 밀 때 힘이 지나가는 길(손잡이 기둥, D 꼴 끝, 도는 몸 통, 받침판 굴대): 세워 뽑은 곳 층 사이 응력 {SIG_MAX:g} 아래", ok16,
                      ", ".join(f"{k_} {v_[0]:.1f}(높이 {v_[1]:.1f})" for k_, v_ in ls.items() if k_ != "멈춤 기둥")
                      + f" — 실제 입체를 0.25 mm 마다 잘라 단면 계수로 셈(손잡이 꼬치 끝 z {SK_HAN[2]:g} 를 옆으로 밂). 도는 몸 통은 굴대 구멍 두 끝이 짝힘으로 받아 줄어요. "
                      f"받침판 굴대 속 가운데 꼬치는 같은 기울이는 힘을 뒤판 구멍까지 나눠 받아요(꼬치만 받는다 쳐도 {sk_a:.0f}, 대나무에 견딤)"))
    # 16b 앞으로 빠지지 않음
    fr, da, dr, db, ds, pg = arm_hold()
    V, V_ring = bar_loads()
    s_post, s_cap = bar_post_stress(V)
    s_bar = V * math.sqrt(SH_R ** 2 - (K.SKEWER_D / 2) ** 2) / 2 / (math.pi * K.SKEWER_D ** 3 / 32)
    ok16b = fr <= 0.01 and min(da, dr, db, ds) > 0.3 and pg >= 0.5 and max(s_post, s_cap) * 1.1 < SIG_MAX and s_bar < 30.0
    rows.append(K.row("손잡이 팔과 도는 몸이 앞으로 안 빠짐: 모양이 막음(입체를 12 자세로 실제로 당겨 봄), 손 10 뉴턴이 가장 나쁘게 기울여도 굴대 끝 빗장 구멍과 빗장이 견딤(층 사이 10 의 1.1배 여유, 대나무 30 아래)", ok16b,
                      f"손잡이 팔은 앞으로 {ARM_FWD:.2f} mm 만 놀고(그때 겹침 {fr:.4f}) 그 뒤로 0.3~8 mm 더 당기면 빗장 꼬치에 늘 {da:.1f} 세제곱 mm 넘게 걸림. 도는 몸은 손잡이 팔에 {dr:.1f}, 빗장은 앞으로 갈 때 굴대에 {db:.1f}, 옆으로 갈 때 {ds:.1f} 넘게 걸림. "
                      f"빗장이 길이 쪽으로 0.8 mm 치우치고 팔이 구멍 틈만큼 다가와도 손잡이 기둥과 빗장 끝 사이 {pg:.2f} mm. "
                      f"손잡이 꼬치 끝을 당기고 옆으로 미는 몫이 가장 나쁘게 섞일 때 빗장이 받는 힘 {V:.0f} 뉴턴(굴대가 옆에서 나눠 받는 몫은 뺀 큰 어림. 구멍을 좁혀 고리로 막았다면 고리가 {V_ring:.0f} 뉴턴을 받아 꼬치 마찰 한계 13.6 을 넘음). "
                      f"그때 굴대 끝 구멍 옆 기둥 {s_post:.1f}, 천장 {s_cap:.1f}, 빗장 휨 {s_bar:.1f}"))
    # 17 살 두께
    walls = {}
    walls["틀(띠·막대)"] = K.min_wall(frame_plan())
    walls["막대 홈 둘레"] = BAR_W
    walls["롤러(구멍~바깥)"] = R_ROLL - K.TURN_D / 2
    walls["받침판 판"] = K.min_wall(K.D.man_slice(plate_asm(), 1.5).difference(K.D.man_slice(plate_asm(), 1.5).intersection(box(FG_X0, FG_YB - 4, FG_X1 + 3, FG_YB + FG_T + 0.01))))
    walls["굴대(꼬치 구멍 둘레)"] = SH_R - K.FIT_D / 2
    walls["도는 몸 통(굴대 구멍 둘레)"] = HUB_R1 - SH_R - BORE_CLR
    walls["D 꼴(평평한 면~굴대 구멍)"] = D_FLAT - SH_R - BORE_CLR
    walls["굴대 끝(빗장 구멍 옆)"] = SH_R - K.FIT_D / 2
    walls["굴대 끝(빗장 구멍 천장 위)"] = CAP_T
    walls["손잡이 팔 통(D 꼴 구멍 둘레)"] = HUB_R - D_R - D_CL
    walls["손잡이 팔 판"] = K.min_wall(K.D.man_slice(arm_asm(), 15.0))
    walls["손잡이 기둥"] = K.min_wall(K.D.man_slice(arm_asm(), Z_HH + 4.0))
    walls["멈춤 기둥"] = 2 * LUG_R
    walls["피니언(이 없는 둘레~굴대 구멍)"] = R_BLANK - SH_R - BORE_CLR
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상(부품을 잘라 잼; 누름 팔은 휘는 팔이라 두께 1.2 기준으로 위에서)", wmin >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v_:.1f}" for k, v_ in walls.items())
                      + f" (피니언 이끝 두께 {tip_t:.2f} 는 위 이 검사에서)"))
    # 18 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 45°보다 눕는 아래 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v_ else '아니오'}" for k, v_ in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sizes) + " mm"))
    # 19 무대 안
    side = BAR_END + X_S + S_TOL
    low = AX[1] - Y_OUT
    pl = plate_low().bounds
    ok19 = side <= K.BOARD_X[1] and low - K.BASE_TOP >= 5 and pl[0] >= K.BOARD_X[0] and pl[2] <= K.BOARD_X[1] and SLOT_C - SLOT_HW > 0
    rows.append(K.row("무대 안(뒤판 안·바닥판 위), 롤러 홈 끝은 끝 멈춤보다 바깥(롤러가 멈춤 노릇을 하지 않음)", ok19 and X_STOP - ROLL_PLAY > X_S + S_TOL + 0.2,
                      f"막대 끝이 가장 멀 때 ±{side:.1f}(뒤판 ±{K.BOARD_X[1]:g}), 홈 길이 {SLOT_C - SLOT_C0 + 2 * SLOT_HW:.1f} = 롤러 지름 {2 * R_ROLL:g} + 왕복 {2 * X_STOP:g} + 틈, "
                      f"롤러가 홈 끝에 닿는 틀 자리 {X_STOP - ROLL_PLAY:.1f} 이상(끝 멈춤 {X_S:g}), 가장 낮은 부품 바닥판 위 {low - K.BASE_TOP:.0f} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    t = STEP_TEXTS
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.0),
        steps=[
            dict(text=t[0], add=[]),
            dict(text=t[1], add=[dict(kind="print", file="114-plate.stl", solid=plate_set())]
                 + [dict(kind="skewer", len=SK_G[0], at=h, solid=_sk(*p, SK_G[1], SK_G[2])) for h, p in zip(GUIDE_H, GUIDE_P)]
                 + [dict(kind="skewer", len=SK_A[0], at=AX_H, solid=_sk(*AX, SK_A[1], SK_A[2]))]),
            dict(text=t[2], add=[dict(kind="print", file="114-frame.stl", solid=frame_solid(X_LIM))]),
            dict(text=t[3], add=[dict(kind="print", file="114-roller.stl", solid=r) for r in rollers()]
                 + [dict(kind="ring", t=2, solid=r) for r in guide_rings()]),
            dict(text=t[4], add=[dict(kind="print", file="114-pinion.stl", solid=rotor_solid(PSI_ASM))]),
            dict(text=t[5], add=[dict(kind="print", file="114-arm.stl", solid=arm_solid(PSI_ASM)), dict(kind="skewer", len=BAR_L, at="빗장", solid=bar_skewer())]),
            dict(text=t[6], add=[dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=handle_skewer(PSI_ASM))]),
            dict(text=t[7], add=[]),
        ])
