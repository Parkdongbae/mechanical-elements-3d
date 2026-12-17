# 109 나사 절삭 장치 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m109.ts, 키트 src/mm507/kit/k107.ts(K109·screwCut109),
# 설계표 docs/mm507-sheets/109.md 를 따라 만듦. 좌표(mm) = 모델 × 50.
#
# 원본의 요지: 왼쪽 세로 나사(어미나사)를 돌리면, 어미나사에 끼운 너트(돌지 못함)가 축을 따라 고르게 곧게 내려가고
#   너트에 붙은 공구(가로 막대, 끝이 뾰족)도 함께 내려간다. 동시에 두 축 아래 끝의 기어 20 : 32 가 오른쪽 소재(깎이는 나사)를
#   반대 방향으로 0.625배 돌린다. 공구 끝이 도는 소재 위를 곧게 내려가며 지나간 자리가 나선 골이 된다.
#   돌기만 하는 것: 어미나사(+ 기어 20), 깎이는 나사(+ 기어 32). 곧게만 가는 것: 너트와 공구.
#   깎이는 나사의 피치 = 어미나사 피치 × 32/20. 기어가 두 개라 두 나사의 감김은 반대(어미나사 왼나사, 깎이는 나사 오른나사).
# 출력으로 바꾼 곳:
#   · 어미나사 피치 6 mm·깎이는 나사 골 피치 9.6 mm, 기어 모듈 1.5·두 축 사이 39(+0.3)은 모델과 같음. 나사산은 사다리꼴, 두 옆면 45°
#     (세워 뽑을 때 아래를 보는 면이 45°), 산 반지름 7.5·골 반지름 5.5(모델과 같음). 너트와의 틈 한쪽 0.34(옆면에 수직).
#   · 「깎기」는 흉내만: 깎이는 쪽에 같은 피치의 나선 골(깊이 2)을 미리 새겨 두고, 공구 끝이 그 골 속을 따라 내려간다.
#   · 너트가 돌지 않게 잡는 안내는 어미나사 바로 뒤(뒤판 쪽)의 세로 꼬치 하나 — 모델의 「뒤판 레일과 너트 뒤 돌기」 자리.
#     너트 뒤 귀의 구멍은 앞뒤로 긴 홈(꼬치가 앞뒤로 1 mm 휘어도 됨), 위아래 끝으로 갈수록 옆으로 조금 넓힌 모래시계 모양(꼬치가 비스듬해도 됨).
#   · 두 축의 앞뒤 자리: 손잡이가 앞으로 60 mm 안·뒤판과 손가락 자리 12 mm 넘게 되려면 어미나사 축이 뒤판 앞 39.35 에 있어야 하고,
#     기어 32(이끝 반지름 25.5)가 바닥판 앞 끝 63 안에 들려면 깎이는 나사 축은 36.8 보다 앞이면 안 된다. 그래서 기계 전체를
#     어미나사 축 둘레로 3.7° 돌려 놓았다(위에서 보면 공구 막대가 오른쪽으로 가며 뒤로 2.6 mm 비낌, 앞에서 보면 모델과 같음).
#     이 파일의 움직이는 부품은 「자기 좌표」(두 축이 같은 z = ZC, 공구가 +x)로 만들고, 무대에 놓을 때 W() 로 돌린다.
#   · 위·아래 판은 따로 뽑아 뒤판에 꼬치 둘씩으로 붙인다. 아래 판은 바닥판 위에 얹힌다. 아래 판에 세운 꼬치(굴대 꼬치) 둘레를
#     두 나사의 아래 끝 구멍이 돌고, 위 판의 구멍이 두 나사 위 끝 굴대(지름 11)를 잡는다. 기어 아랫면이 아래 판 돋을에,
#     나사 위 끝 턱이 위 판 아랫면에 걸려 축 방향으로 0.5 mm 만 논다.
#   · 맞춤 표시: 너트를 어미나사 턱까지 돌려 내리면 공구가 기어 20 의 맞춤 홈 쪽을 보게 나사 위상을 정했고, 기어 20·32 윗면의
#     맞춤 홈끼리 마주 보게 맞물리면 공구 끝 높이에 깎이는 나사의 골이 온다. 조립 때 너트를 턱까지 돌려 내리면 공구 끝이 골에 들어간다.
#   · 손잡이(모델에 없음): 어미나사 위 끝 육각에 끼우는 크랭크, 꼬치 손잡이는 위로 섬.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로(뒤판 z −6~0).
# 각(ω): +z(앞) 에서 +x(오른쪽) 쪽으로 도는 각(+y 둘레 오른손 회전)
#   — manifold 의 rotate((0, ω, 0)) 와 같은 방향. 점 (r, ω) = (x, z) = (r sin ω, r cos ω).
#   위에서 내려다보면 +z 가 아래쪽(앞), +x 가 오른쪽이므로 이 각이 늘면 위에서 보아 「반시계」로 돈다.
import io
import math
import time
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 109
NAME = "나사 절삭 장치"
MODEL = "m109"

DEG = math.pi / 180

# ═════════════════ 모델 값(× 50) ═════════════════
M_XL, M_XW = -0.42 * K.UNIT, 0.36 * K.UNIT       # 모델 두 축 x: −21, 18
M_ZC = (0.28 + 0.30) * K.UNIT                     # 모델 축 z(뒤판 앞면에서) 29
M_C = 0.78 * K.UNIT                               # 모델 두 축 사이 39
M_PL, M_PW = 0.12 * K.UNIT, 0.192 * K.UNIT        # 모델 피치 6, 9.6
M_STROKE = (2.03 - 0.95) * K.UNIT                 # 모델 너트가 오가는 길이 54

# ═════════════════ 축·기어 ═════════════════
MOD = 1.5                         # 모듈(모델 0.03 × 50)
N_L, N_W = 20, 32                 # 잇수(모델과 같음: 판화의 5 : 8)
RATIO = N_L / N_W                 # 0.625
R_PL, R_PW = MOD * N_L / 2, MOD * N_W / 2        # 피치 반지름 15, 24
BL = 0.15                         # 이 두께에서 뺀 틈(기어마다)
C_SHIFT = 0.3                     # 두 축 사이를 피치원 합(39)보다 0.3 넓힘: 꼬치·굴대 틈으로 두 축이 0.4 가까워져도 이가 안 끼게
C = R_PL + R_PW + C_SHIFT         # 39.3
XL = -21.0                        # 어미나사 축 x(모델과 같음)
XW = XL + C                       # 자기 좌표에서 깎이는 나사 축 x
ZC = 39.35                        # 어미나사 축 z(= 자기 좌표에서 두 축의 z). 손잡이 앞 끝 60 안 + 뒤판과 손가락 자리 13.35
ZW_B = 36.8                       # 무대에서 깎이는 나사 축 z: 기어 32 앞 끝 62.3(바닥판 앞 끝 63 안)
YAW = math.degrees(math.asin((ZC - ZW_B) / C))   # 기계를 어미나사 축 둘레로 돌린 각(3.7°)
GF = 7.0                          # 기어 이 폭(모델 6)

# ═════════════════ 높이(y) ═════════════════
Y_LS0, Y_LS1 = K.BASE_TOP, K.BASE_TOP + 10.0      # 아래 판 8~18(바닥판 위에 얹힘)
Y_BOSS = Y_LS1 + 1.0              # 아래 판 돋을 윗면 = 기어 아랫면 19
Y_G0, Y_G1 = Y_BOSS, Y_BOSS + GF  # 기어 19~26
Y_COL = Y_G1 + 2.0                # 어미나사 깃(너트 아래 멈춤) 윗면 28
COL_R = 9.0
Y_US0, Y_US1 = 109.0, 118.0       # 위 판(9 mm: 끝에서 억지로 돌릴 때 너트가 밀어 올리는 힘을 받음)
AX_GAP = 0.5                      # 나사가 축 방향으로 노는 양(위 턱과 위 판 아랫면 사이)
Y_TT = Y_US0 - AX_GAP             # 나사산·소재 위 끝(턱) 108.5
J_R = 5.5                         # 위 굴대 반지름(지름 11)
J_HOLE = J_R + 0.2                # 위 판 굴대 구멍(한쪽 0.2)
HEX_AF = 9.5                      # 육각(마주 보는 변 사이) — 모서리 반지름 5.48 이 너트 안쪽 산(5.84)을 지나감
HEX_CL = 0.2                      # 육각 구멍 틈(한쪽)
Y_HEX0, Y_HEX1 = Y_US1 + 0.5, Y_US1 + 10.5      # 육각 118.5~128.5
CR_GAP = 1.5                      # 크랭크 아랫면과 위 판 윗면 사이(크랭크가 육각 위에서 기울어도 안 닿게)
Y_CR0 = Y_US1 + CR_GAP            # 116.5
CR_TOP_T = 4.5                    # 육각 위 크랭크 두께(손잡이 꼬치 구멍 바닥 살을 위해)
Y_CR1 = Y_HEX1 + CR_TOP_T         # 130
BORE_TOP = Y_G0 + 19.0            # 나사 아래 끝 구멍(굴대 꼬치가 들어감) 꼭대기(원뿔 시작) 38

# ═════════════════ 어미나사(왼나사) ═════════════════
P_L = 6.0                         # 피치(모델과 같음)
HAND_L = -1                       # 왼나사
R_CREST, R_ROOT = 7.5, 5.5        # 산 반지름, 골 반지름(모델과 같음)
TH_H = R_CREST - R_ROOT           # 나사산 높이 2
BETA = 45.0                       # 옆면 비탈(가로에서)
CREST_W = 0.8                     # 산 꼭대기 폭(축 방향)
CLR = 0.34                        # 너트와의 틈(옆면에 수직, 한쪽) — 단면을 다각형으로 만들어 잰 틈은 0.3 남짓
Y_REF = 50.0                      # 산 가운데가 ω = 0 에서 지나는 높이(나사 자기 좌표)

# ═════════════════ 깎이는 나사(오른나사 골) ═════════════════
P_W = P_L / RATIO                 # 9.6
HAND_W = 1
R_W = 9.0                         # 소재 반지름(모델 7)
G_DEPTH = 2.0                     # 골 깊이
G_BETA = 45.0                     # 골 옆면 비탈(가로에서) — 세워 뽑을 때 아래를 보는 면 45°
G_BOT = 2.3                       # 골 바닥 폭(축 방향)

# ═════════════════ 너트와 공구 ═════════════════
H_N = 30.0                        # 너트 높이(나사산 5개) — 한 안내만 닿을 때 기울며 끼는 힘을 줄이려고 높게
NUT_R = 11.0                      # 너트 몸 반지름
Z_GUIDE = 8.0                     # 안내 꼬치 z(어미나사 바로 뒤, 뒤판 앞) → 어미나사 축에서 31.4
LUG_WALL = 2.2                    # 안내 귀 홈 둘레 살
SLOT_RUN = 1.3                    # 안내 홈을 앞뒤(축 쪽)로 더 길게 한 양(한쪽): 꼬치가 앞뒤로 1 mm 휘어도 됨
SLOT_FLARE = 0.4                  # 안내 홈을 너트 위·아래 끝에서 옆으로 더 넓힌 양(한쪽): 꼬치가 비스듬해도 됨
SLOT_MID = 3.0                    # 홈이 좁은(꼭 맞는) 가운데 띠의 반 높이
ARM_H = 8.0                       # 공구 막대 높이(너트 아랫면부터)
ARM_W = 6.0                       # 공구 막대 폭(앞뒤)
TIP_F = 0.6                       # 공구 끝 평평한 폭(위아래)
TIP_ZW = 2.0                      # 공구 끝 앞뒤 폭
PEN = 1.0                         # 공구 끝이 골 속으로 들어간 깊이(소재 겉면에서)
Y_N0 = Y_COL                      # 어미나사 각 0 에서 너트 아랫면 높이 = 깃 위(너트를 턱까지 내린 자리)
Y_NLO, Y_NHI = Y_COL, Y_US0 - H_N # 너트가 갈 수 있는 범위(아래 깃 ~ 위 판) 28 ~ 79
TIP_DY = ARM_H / 2                # 공구 끝 가운데 높이(너트 아랫면에서)
NOTCH_W, NOTCH_D = 1.2, 0.8       # 기어 윗면 맞춤 홈 폭·깊이

# ═════════════════ 손잡이(크랭크) ═════════════════
CR_HUB_R = 8.5
CR_ARM_W = 10.0
CR_ARM_T = 6.0
KNOB_R = 18.0                     # 손잡이 꼬치 구멍이 축에서
PAD_R = 6.0
KNOB_DEPTH = 8.0                  # 손잡이 꼬치 구멍 깊이
KNOB_LEN = 40                     # 손잡이 꼬치
Y_KNOB0 = Y_CR1 - KNOB_DEPTH      # 손잡이 꼬치 아래 끝 122
FINGER_D, FINGER_LEN = 16.0, 15.0

# ═════════════════ 판·꼬치 자리 ═════════════════
FL_T = 12.5                       # 판 뒤 귀(뒤판에 닿는 세운 판) 두께
SK_FIX = 15                       # 판 고정 꼬치(뒤판 6 + 귀 속 9)
FIX_DEPTH = SK_FIX - K.BOARD_T + 0.5
LOW_HOLES = ("H1", "O1")          # 아래 판 고정(기어 32 뒤를 비켜서)
UP_HOLES = ("H11", "M11")         # 위 판 고정
LOW_FL = (Y_LS0, 26.0)            # 아래 판 귀 높이(위로 섬, 너트 가장 낮은 자리 28 아래)
Y_SEAT = Y_LS0 + 2.0              # 아래 판 막힌 구멍 바닥(굴대 꼬치·안내 꼬치 아래 끝) 10
UP_FL = (Y_US0, 128.0)            # 위 판 귀 높이(위로 섬, 너트 가장 높은 자리 109 위)
BAR_W = 12.0                      # 판 살 폭
EAR_W = 11.0                      # 아래 판 귀(고정 구멍 둘레) 폭
BOSS_R = 8.0                      # 아래 판 돋을(기어가 얹힘) 바깥 반지름
STUB_LEN = 25                     # 굴대 꼬치(아래 판 막힌 구멍에 서서 나사 아래 끝 구멍으로)
STUB_Y0 = Y_SEAT
GUIDE_LEN = 105                   # 안내 꼬치(아래 판 막힌 구멍에 서서 위 판 속까지)
GUIDE_Y0 = Y_SEAT
G_HOLE_TOP = Y_US0 + 7.5          # 위 판 안내 꼬치 막힌 구멍 꼭대기(원뿔 시작) 116.5
G_PAD_R = 5.5                     # 판에서 안내 꼬치 구멍 둘레 돋을 반지름


def to_board(dx, dz):
    """자기 좌표에서 어미나사 축으로부터의 (dx, dz) → 무대 좌표(어미나사 축 둘레로 YAW 돌림)"""
    g = YAW * DEG
    return (XL + dx * math.cos(g) + dz * math.sin(g), ZC + dz * math.cos(g) - dx * math.sin(g))


def to_local(x, z):
    g = -YAW * DEG
    dx, dz = x - XL, z - ZC
    return (XL + dx * math.cos(g) + dz * math.sin(g), ZC + dz * math.cos(g) - dx * math.sin(g))


P_LEAD = (XL, ZC)
P_WORK = to_board(C, 0.0)          # 무대에서 깎이는 나사 축 (18.2, 36.8)
P_G = (XL, Z_GUIDE)                # 무대에서 안내 꼬치
P_GL = to_local(*P_G)              # 자기 좌표에서 안내 꼬치
D_G = math.hypot(P_GL[0] - XL, P_GL[1] - ZC)     # 31.85
G_DIR = math.degrees(math.atan2(P_GL[0] - XL, P_GL[1] - ZC))   # 자기 좌표에서 안내가 있는 ω

MUS = (0.3, 0.5)
PUSH_N = 10.0
G_ACC = 9.81e-3
RHO_PLA = 1.24e-3
FILL = 0.5
BOW = 1.0                          # 안내 꼬치가 곧지 않은 정도(가운데가 휜 양) mm


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def circ(r, x=0.0, z=0.0, n=96):
    return Point(x, z).buffer(r, max(8, n // 4))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def W(m):
    """자기 좌표 입체 → 무대(어미나사 축 둘레로 YAW 돌림)"""
    return m.translate((-XL, 0, -ZC)).rotate((0, YAW, 0)).translate((XL, 0, ZC))


def Winv(m):
    return m.translate((-XL, 0, -ZC)).rotate((0, -YAW, 0)).translate((XL, 0, ZC))


# 평면 모양(x, z) → y 방향으로 민 입체.  (X, Y, Z) = (x, −z, y) 로 민 뒤 (x, y, z) = (X, Z, −Y)
_MAP = [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]


def yprism(g_xz, y0, y1):
    g = affinity.scale(g_xz, 1.0, -1.0, origin=(0, 0))
    return tf(K.prism(g, y0, y1), _MAP)


def local_up(m):
    """자기 좌표(X, Y, 높이 Z) 입체 → 조립 방향(축 = y). 자기 X = 조립 x, 자기 Y = 조립 −z"""
    return tf(m, _MAP)


def cyl_y(x, z, y0, y1, r, n=64):
    return tf(mf.Manifold.cylinder(y1 - y0, r, r, n).translate((x, -z, y0)), _MAP)


def cyl_z(x, y, z0, z1, r, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def hex_xz(af, x=0.0, z=0.0, deg=0.0):
    return K.hex_shape(x, z, af, deg)


def teardrop_xy(cx, cy, r, up=True):
    """앞뒤로 뚫는 구멍(평면 x, y): 뽑을 때 위쪽이 뾰족한 눈물 모양. up=True 면 +y 쪽이 뾰족"""
    k = r * math.sqrt(0.5)
    s = 1.0 if up else -1.0
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + s * k), (cx, cy + s * r * math.sqrt(2)), (cx + k, cy + s * k)])])


def _cs(g):
    return K.CM.cross_section(g)


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


# ═════════════════ 나사산 단면 ═════════════════
def lead_r(u, grow=0.0):
    """어미나사 축 단면: 산 가운데에서 축 방향 u 인 곳의 반지름. grow = 옆면에 수직으로 키운 양(너트 구멍)"""
    u = (u + P_L / 2) % P_L - P_L / 2
    tb = math.tan(BETA * DEG)          # 옆면: 축 방향으로 tb 만큼 가면 반지름이 1 줄어듦(가로에서 BETA 기운 선)
    fl = R_CREST - (abs(u) - CREST_W / 2) / tb + grow / math.sin(BETA * DEG)   # 옆면(수직으로 grow 키운 것)
    return min(R_CREST + grow, max(R_ROOT + grow, fl))


def work_r(u):
    """깎이는 나사 축 단면: 골 가운데에서 축 방향 u 인 곳의 반지름(사다리꼴 골)"""
    u = (u + P_W / 2) % P_W - P_W / 2
    r = R_W - G_DEPTH + max(0.0, abs(u) - G_BOT / 2) / math.tan(G_BETA * DEG)
    return min(R_W, r)


def _section(rfun, pitch, hand, y_ref, y0, n):
    """높이 y0 의 단면(자기 X, Y). 산(골) 가운데 높이 = y_ref + hand·pitch·ω/360"""
    pts = []
    for j in range(n):
        w = 360.0 * j / n
        r = rfun(y0 - (y_ref + hand * pitch * w / 360.0))
        pts.append((r * math.sin(w * DEG), -r * math.cos(w * DEG)))
    return Polygon(pts)


def helix_body(rfun, pitch, hand, y_ref, y0, y1, n=180, dpd=5.0):
    """단면을 비틀어 밀어 만든 나사 몸(자기 좌표: 축 = 자기 Z, 높이 y0~y1) → 조립 방향(축 = y, 원점 = 축)"""
    h = y1 - y0
    twist = hand * 360.0 * h / pitch
    ndiv = max(1, int(math.ceil(abs(twist) / dpd)))
    m = mf.Manifold.extrude(_cs(_section(rfun, pitch, hand, y_ref, y0, n)), h, ndiv, twist).translate((0, 0, y0))
    return local_up(m)


# ═════════════════ 기어 ═════════════════
def rot_xz(g, w):
    """평면 (x, z) 모양을 축 둘레로 ω 만큼(ω 증가 방향: +z 에서 +x 쪽) 돌림. shapely 는 x 에서 z 쪽이 + 라서 −ω"""
    return affinity.rotate(g, -w, origin=(0, 0))


def gear2d(n, phase_deg):
    """기어 평면 모양(x, z, 원점 = 축). phase 0 에서 이 하나가 +x 쪽(ω = 90°), phase 만큼 ω 증가 방향으로 더 돌림"""
    return rot_xz(K.gear(n, MOD, 0.0, 0.0, 0.0, BL), phase_deg)


GEAR_PH_L = 0.0                   # 기어 20: 각 0 에서 이 하나가 깎이는 나사 쪽(+x)
GEAR_PH_W = 180.0 / N_W           # 기어 32: 반 이 돌려 −x 쪽이 이 사이


# ═════════════════ 어미나사(한 몸: 기어 20 + 깃 + 나사 + 굴대 + 육각) ═════════════════
@lru_cache(None)
def lead_thread():
    return helix_body(lead_r, P_L, HAND_L, Y_REF, Y_COL - 0.01, Y_TT)


def _bore(y0, y1):
    """아래 끝 구멍(굴대 꼬치가 도는 구멍, 꼭대기는 45° 원뿔)"""
    r = K.TURN_D / 2
    m = cyl_y(0, 0, y0 - 1.0, y1, r, 48)
    cone = tf(mf.Manifold.cylinder(r + 0.01, r, 0.0, 48).translate((0, 0, y1 - 0.001)), _MAP)
    return m + cone


@lru_cache(None)
def lead_local():
    """어미나사(원점 = 축, 각 0). 기어 아랫면 y = 19"""
    g = yprism(gear2d(N_L, GEAR_PH_L), Y_G0, Y_G1)
    g = g - yprism(box(COL_R + 0.3, -NOTCH_W / 2, R_PL + MOD + 2.0, NOTCH_W / 2), Y_G1 - NOTCH_D, Y_G1 + 1.0)   # 맞춤 홈(+x 쪽 이)
    col = cyl_y(0, 0, Y_G1 - 0.01, Y_COL, COL_R, 96)
    th = lead_thread()
    core_ = cyl_y(0, 0, Y_COL - 0.02, Y_TT, R_ROOT + 0.01, 96)
    jr = cyl_y(0, 0, Y_TT - 0.01, Y_HEX0, J_R, 96)
    hx = yprism(hex_xz(HEX_AF), Y_HEX0 - 0.01, Y_HEX1)
    m = g + col + th + core_ + jr + hx
    return m - _bore(Y_G0, BORE_TOP)


def lead_at(a, dx=0.0, dz=0.0, dy=0.0):
    """어미나사가 a 도(ω 증가 방향 = 위에서 보아 반시계) 돈 자리"""
    return lead_local().rotate((0, a, 0)).translate((XL + dx, dy, ZC + dz))


def lead_print():
    return lead_local().translate((0, -Y_G0, 0)).transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


# ═════════════════ 깎이는 나사(한 몸: 기어 32 + 소재(나선 골) + 굴대) ═════════════════
W_HUB_R = 11.0
W_RIM_IN = 18.0
W_SPOKES, W_SPOKE_W = 5, 5.0
YG0_W = Y_N0 + TIP_DY + P_W / 4   # 골 가운데가 깎이는 나사 각 0·자기 ω = 0 에서 지나는 높이(공구 끝과 맞춤, 아래 work_angle 참고)


def work_angle(a):
    """어미나사 각 a → 깎이는 나사 각(기어 둘이라 반대로 0.625배)"""
    return -RATIO * a


def nut_y(a):
    """어미나사 각 a → 너트 아랫면 높이(왼나사: ω 증가(위에서 보아 반시계)로 돌리면 너트가 올라감)"""
    return Y_N0 - HAND_L * P_L * a / 360.0


def gear32_web():
    spokes = unary_union([LineString([(0, 0), ((W_RIM_IN + 1) * math.sin(2 * math.pi * (k + 0.5) / W_SPOKES),
                                               (W_RIM_IN + 1) * math.cos(2 * math.pi * (k + 0.5) / W_SPOKES))]).buffer(W_SPOKE_W / 2, 16)
                          for k in range(W_SPOKES)])
    win = circ(W_RIM_IN, n=128).difference(circ(W_HUB_R, n=96)).difference(spokes)
    return win.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)


@lru_cache(None)
def work_groove():
    return helix_body(work_r, P_W, HAND_W, YG0_W, Y_G1 - 0.01, Y_TT, n=180, dpd=6.0)


@lru_cache(None)
def work_local():
    g2 = gear2d(N_W, GEAR_PH_W).difference(gear32_web())
    g = yprism(g2, Y_G0, Y_G1)
    g = g - yprism(box(-(R_PW + MOD + 2.0), -NOTCH_W / 2, -(W_RIM_IN + 0.6), NOTCH_W / 2), Y_G1 - NOTCH_D, Y_G1 + 1.0)   # 맞춤 홈(−x 쪽 이 사이)
    body = work_groove() + cyl_y(0, 0, Y_G1 - 0.02, Y_TT, R_W - G_DEPTH + 0.01, 96)
    jr = cyl_y(0, 0, Y_TT - 0.01, Y_US1, J_R, 96)
    m = g + body + jr
    return m - _bore(Y_G0, BORE_TOP)


def work_at(w, dx=0.0, dz=0.0, dy=0.0):
    return work_local().rotate((0, w, 0)).translate((XW + dx, dy, ZC + dz))


def work_print():
    return work_local().translate((0, -Y_G0, 0)).transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


# ═════════════════ 너트와 공구(한 몸) ═════════════════
TIP_X = C - R_W + PEN              # 공구 끝(평평한 면)이 어미나사 축에서 31.4
TIP_RUN = (ARM_H / 2 - TIP_F / 2) / math.tan(G_BETA * DEG)   # 끝 쐐기 길이(옆면 45°)
TIP_SHEAR = P_W / (2 * math.pi * (R_W - PEN / 2))   # 공구 끝을 골의 나선 기울기만큼 비스듬히(앞으로 갈수록 위로)
ARM_X0 = NUT_R - 1.0


def nut_plan():
    """너트 몸 + 뒤 귀(자기 좌표, 원점 = 어미나사 축). 귀는 안내 꼬치 쪽(ω = G_DIR)으로 뻗음"""
    body = circ(NUT_R, n=128)
    half = K.TURN_D / 2 + SLOT_FLARE + LUG_WALL
    run = D_G + K.TURN_D / 2 + SLOT_RUN + LUG_WALL
    lug = box(-half, 0.0, half, run).buffer(-1.0, join_style=1).buffer(1.0, join_style=1)   # 귀(+z 쪽으로 만든 뒤 돌림)
    lug = affinity.rotate(lug, -G_DIR, origin=(0, 0))      # +z(ω 0) → ω = G_DIR (shapely 는 x→z 가 +)
    return unary_union([body, lug])


@lru_cache(None)
def slot_solid():
    """안내 꼬치가 지나는 귀의 홈(자기 좌표, 너트 아랫면 y = 0). 앞뒤(축 쪽)로 긴 홈, 가운데 띠(±SLOT_MID)는 꼭 맞고
    위·아래 끝으로 갈수록 옆으로 SLOT_FLARE 만큼 넓어지는 모래시계 모양"""
    sec = _cs(K.stadium((0.0, -SLOT_RUN), (0.0, SLOT_RUN), K.TURN_D))      # 자기 X = 옆(둘레 방향), 자기 Y = 앞뒤(축 쪽)
    h = H_N / 2 + 1.0 - SLOT_MID
    k = (K.TURN_D / 2 + SLOT_FLARE * h / (H_N / 2 - SLOT_MID)) / (K.TURN_D / 2)
    up = mf.Manifold.extrude(sec, h, 1, 0.0, (k, 1.0)).translate((0, 0, H_N / 2 + SLOT_MID - 0.05))
    dn = mf.Manifold.extrude(sec, h, 1, 0.0, (k, 1.0)).mirror((0, 0, 1)).translate((0, 0, H_N / 2 - SLOT_MID + 0.05))
    mid = mf.Manifold.extrude(sec, 2 * SLOT_MID + 0.2).translate((0, 0, H_N / 2 - SLOT_MID - 0.1))
    m = local_up(up + dn + mid)                              # 자기 Y → 조립 −z(ω 180)
    gx, gz = P_GL[0] - XL, P_GL[1] - ZC
    return m.rotate((0, G_DIR - 180.0, 0)).translate((gx, 0, gz))


def tool_solid():
    """공구 막대 + 끝 쐐기(자기 좌표: 원점 = 어미나사 축, y = 0 이 너트 아랫면)"""
    xe = TIP_X - TIP_RUN
    arm = yprism(box(ARM_X0, -ARM_W / 2, xe + 0.01, ARM_W / 2), 0.0, ARM_H)
    # 쐐기: 옆에서 본 모양(x, y)을 앞뒤로 민 것 ∩ 위에서 본 모양(x, z)을 위아래로 민 것
    side = Polygon([(xe, 0.0), (TIP_X, TIP_DY - TIP_F / 2), (TIP_X, TIP_DY + TIP_F / 2), (xe, ARM_H)])
    wedge_v = K.prism(side, -ARM_W / 2, ARM_W / 2)               # (x, y) 평면, z 방향
    top = Polygon([(xe, -ARM_W / 2), (TIP_X, -TIP_ZW / 2), (TIP_X, TIP_ZW / 2), (xe, ARM_W / 2)])
    wedge_h = yprism(top, -1.0, ARM_H + 1.0)
    w = (wedge_v ^ wedge_h).transform([[1, 0, 0, 0], [0, 1, TIP_SHEAR, 0], [0, 0, 1, 0]]) ^ bx(xe - 1.0, TIP_X + 1.0, 0.0, ARM_H, -ARM_W, ARM_W)
    return arm + w


@lru_cache(None)
def nut_cavity():
    """너트 속 나사(어미나사 각 0, 너트 아랫면 = Y_N0 일 때 어미나사를 옆면에 수직으로 CLR 만큼 키운 것) — 자기 좌표(y 0 = 너트 아랫면)"""
    m = helix_body(lambda u: lead_r(u, CLR), P_L, HAND_L, Y_REF - Y_N0, -1.0, H_N + 1.0)
    return m


@lru_cache(None)
def nut_local():
    m = yprism(nut_plan(), 0.0, H_N) - nut_cavity() - slot_solid()
    return m + tool_solid()


def nut_at(a, dx=0.0, dy=0.0, dz=0.0, tilt=0.0):
    """어미나사 각 a 에서 너트 자리. tilt = 너트 가운데를 지나는 앞뒤 축(z) 둘레로 기운 각(도, + 이면 공구 끝이 올라감)"""
    m = nut_local()
    if tilt:
        m = m.translate((0, -H_N / 2, 0)).rotate((0, 0, tilt)).translate((0, H_N / 2, 0))
    return m.translate((XL + dx, nut_y(a) + dy, ZC + dz))


def nut_print():
    return nut_local().transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


# ═════════════════ 손잡이(크랭크) ═════════════════
def crank_plan_arm():
    return unary_union([circ(CR_HUB_R, n=96), K.stadium((0, 0), (KNOB_R, 0), CR_ARM_W), circ(PAD_R, KNOB_R, 0, 96)])


@lru_cache(None)
def crank_local():
    """크랭크(원점 = 어미나사 축, 각 0 에서 손잡이가 +x). 육각 구멍은 아래에서, 손잡이 구멍은 위에서"""
    # 허브·끝 기둥은 위아래 전체, 팔 막대는 위쪽 6 mm 만(옆면이 원기둥 벽과 비스듬히 만나게 — 겹치는 벽이 없어야 STL 이 닫힘)
    m = yprism(unary_union([circ(CR_HUB_R, n=96), circ(PAD_R, KNOB_R, 0, 96)]), Y_CR0, Y_CR1)
    m = m + yprism(box(CR_HUB_R - 1.0, -CR_ARM_W / 2, KNOB_R - PAD_R + 1.0, CR_ARM_W / 2), Y_CR1 - CR_ARM_T, Y_CR1)
    sock = yprism(hex_xz(HEX_AF + 2 * HEX_CL), Y_CR0 - 1.0, Y_HEX1)
    r = K.FIT_D / 2
    hole = cyl_y(KNOB_R, 0, Y_KNOB0, Y_CR1 + 1.0, r, 48)
    cone = tf(mf.Manifold.cylinder(r + 0.01, 0.0, r, 48).translate((KNOB_R, 0, Y_KNOB0 - r)), _MAP)   # 뽑을 때 천장(아래 끝)을 뾰족하게
    return m - sock - hole - cone


def crank_at(a):
    return crank_local().rotate((0, a, 0)).translate((XL, 0, ZC))


def crank_print():
    """위 면을 바닥에: y 뒤집기"""
    return crank_local().transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, Y_CR1]])


def knob_xz(a):
    w = (90.0 + a) * DEG            # 각 0 에서 손잡이 = +x 쪽(ω 90°)
    return (XL + KNOB_R * math.sin(w), ZC + KNOB_R * math.cos(w))


def knob_skewer(a):
    x, z = knob_xz(a)
    return cyl_y(x, z, Y_KNOB0, Y_KNOB0 + KNOB_LEN, K.SKEWER_D / 2, 32)


# ═════════════════ 위·아래 판 ═════════════════
def _plate_plan(lower):
    """판 평면(무대 x, z): 뒤 귀 띠 + 두 축 둘레 돋을 + 축과 귀를 잇는 살 + 안내 꼬치 둘레"""
    x_fix = [K.hole(h)[0] for h in (LOW_HOLES if lower else UP_HOLES)]
    xa, xb = min(x_fix) - 5.0, max(x_fix) + 5.0
    back = box(xa, 0.0, xb, FL_T)
    bars = [K.stadium(P_LEAD, P_WORK, BAR_W), K.stadium((P_WORK[0], FL_T - 1), P_WORK, BAR_W),
            K.stadium((XL, FL_T - 1), P_LEAD, BAR_W)]
    pads = [circ(BOSS_R + 1.0, *P_LEAD), circ(BOSS_R + 1.0, *P_WORK), circ(G_PAD_R, *P_G)]
    return unary_union([back] + bars + pads)


@lru_cache(None)
def lower_plate():
    g = _plate_plan(True)
    m = yprism(g, Y_LS0, Y_LS1)
    for p in (P_LEAD, P_WORK):
        m = m + yprism(circ(BOSS_R, *p).difference(circ(4.0, *p)), Y_LS1 - 0.01, Y_BOSS)
    for h in LOW_HOLES:                                                   # 귀는 고정 구멍 둘레만(기어 32 뒤는 판 두께만: 기어가 귀 위를 지남)
        x = K.hole(h)[0]
        m = m + bx(x - EAR_W / 2, x + EAR_W / 2, LOW_FL[0], LOW_FL[1], 0.0, FL_T)
    m = m + yprism(circ(G_PAD_R, *P_G), Y_LS0, LOW_FL[1])
    for p in (P_LEAD, P_WORK):
        m = m - yprism(K.fit_hole(*p), Y_SEAT, Y_BOSS + 1)
    m = m - yprism(K.fit_hole(*P_G), Y_SEAT, LOW_FL[1] + 1)
    for h in LOW_HOLES:
        x, y = K.hole(h)
        m = m - K.prism(teardrop_xy(x, y, K.FIT_D / 2, True), -1.0, FIX_DEPTH)
    return m


@lru_cache(None)
def upper_plate():
    g = _plate_plan(False)
    m = yprism(g, Y_US0, Y_US1)
    xa, xb = g.bounds[0], g.bounds[2]
    m = m + bx(xa, xb, UP_FL[0], UP_FL[1], 0.0, FL_T) + yprism(circ(G_PAD_R, *P_G), Y_US0, UP_FL[1])
    for p in (P_LEAD, P_WORK):
        m = m - yprism(circ(J_HOLE, *p, n=128), Y_US0 - 1, Y_US1 + 1)
    r = K.FIT_D / 2                                                       # 안내 꼬치 막힌 구멍(아래에서), 천장은 45° 원뿔
    m = m - cyl_y(P_G[0], P_G[1], Y_US0 - 1, G_HOLE_TOP, r, 48)
    m = m - tf(mf.Manifold.cylinder(r + 0.01, r, 0.0, 48).translate((P_G[0], -P_G[1], G_HOLE_TOP - 0.001)), _MAP)
    for h in UP_HOLES:
        x, y = K.hole(h)
        m = m - K.prism(teardrop_xy(x, y, K.FIT_D / 2, True), -1.0, FIX_DEPTH)
    return m


def lower_print():
    return lower_plate().translate((0, -Y_LS0, 0)).transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


def upper_print():
    return upper_plate().translate((0, -Y_US0, 0)).transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


# ═════════════════ 꼬치·무대 ═════════════════
def stub(p):
    return cyl_y(p[0], p[1], STUB_Y0, STUB_Y0 + STUB_LEN, K.SKEWER_D / 2, 32)


def guide(p):
    return cyl_y(p[0], p[1], GUIDE_Y0, GUIDE_Y0 + GUIDE_LEN, K.SKEWER_D / 2, 32)


def fix_skewer(h):
    x, y = K.hole(h)
    return cyl_z(x, y, -K.BOARD_T, SK_FIX - K.BOARD_T, K.SKEWER_D / 2, 32)


def board_solid():
    b = bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)
    for h in LOW_HOLES + UP_HOLES:
        b = b - cyl_z(*K.hole(h), -K.BOARD_T - 1, 1, K.FIT_D / 2, 32)
    return b


def base_solid():
    return bx(K.BOARD_X[0] - 5, K.BOARD_X[1] + 5, 0.0, K.BASE_TOP, -33.0, 63.0)


# ═════════════════ 자세 ═════════════════
A_LO = (Y_NLO - Y_N0) * 360.0 / P_L      # 너트가 맨 아래(깃에 닿음)일 때 어미나사 각 0
A_HI = (Y_NHI - Y_N0) * 360.0 / P_L      # 너트가 맨 위(위 판에 닿음) 3060
A_FIG = 1661.0                           # 그림 자세: 너트가 가운데쯤, 손잡이는 왼쪽 앞


def poses(n=24, margin=0.0):
    """너트가 오가는 범위 전체에서 고른 n 자세(각이 360 의 배수에 몰리지 않게 조금씩 비킴)"""
    a0, a1 = A_LO + margin, A_HI - margin
    return [a0 + (a1 - a0) * k / (n - 1) for k in range(n)]


def movers(a):
    """무대 좌표의 움직이는 부품"""
    return {"lead": W(lead_at(a)), "work": W(work_at(work_angle(a))), "nut": W(nut_at(a)), "crank": W(crank_at(a)), "knob": W(knob_skewer(a))}


@lru_cache(None)
def statics():
    st = {"lower": lower_plate(), "upper": upper_plate(), "board": board_solid(), "base": base_solid(),
          "stubL": stub(P_LEAD), "stubW": stub(P_WORK), "guide": guide(P_G)}
    for h in LOW_HOLES + UP_HOLES:
        st["fix" + h] = fix_skewer(h)
    return st


KO = dict(lead="어미나사", work="깎이는 나사", nut="너트와 공구", crank="크랭크", knob="손잡이 꼬치", lower="아래 판", upper="위 판",
          board="뒤판", base="바닥판", stubL="왼쪽 굴대 꼬치", stubW="오른쪽 굴대 꼬치", guide="안내 꼬치")
for _h in LOW_HOLES + UP_HOLES:
    KO["fix" + _h] = f"{_h} 고정 꼬치"


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="109-lead.stl", label="어미나사(왼나사 + 기어 20 + 너트 멈춤 턱 + 위 굴대 + 육각, 한 몸)", count=1, make=lead_print,
         pose="기어 아랫면을 바닥에 놓고 똑바로 세워 뽑아요. 나사산의 아래를 보는 면이 45도라서 서포트(허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. "
              "높이가 97.5 mm 로 기니 브림(바닥에 넓게 까는 얇은 테두리)을 켜요"),
    dict(file="109-work.stl", label="깎이는 나사(나선 골이 새겨진 막대 + 기어 32 + 위 굴대, 한 몸)", count=1, make=work_print,
         pose="기어 아랫면을 바닥에 놓고 똑바로 세워 뽑아요. 골의 아래를 보는 면이 45도라서 서포트 없이 뽑혀요. 브림을 켜요"),
    dict(file="109-nut.stl", label="너트와 공구(안쪽 나사 + 뒤 안내 귀 + 공구 막대, 한 몸)", count=1, make=nut_print,
         pose="너트 아랫면(공구 막대 아랫면과 같은 면)을 바닥에 놓고 뽑아요. 안쪽 나사와 공구 끝의 아래를 보는 면이 45도라서 서포트 없이 뽑혀요"),
    dict(file="109-crank.stl", label="크랭크(육각 구멍 + 팔 + 손잡이 꼬치 구멍)", count=1, make=crank_print,
         pose="윗면을 바닥에 놓고 뽑아요. 손잡이 꼬치 구멍의 막힌 끝은 뾰족한 지붕이라 서포트가 필요 없어요"),
    dict(file="109-lower.stl", label="아래 판(굴대 꼬치·안내 꼬치 구멍 + 기어가 얹히는 둥근 받침턱 + 뒤판에 붙는 귀)", count=1, make=lower_print,
         pose="판 아랫면을 바닥에 놓고 귀가 위로 서게 뽑아요. 귀의 꼬치 구멍은 위가 뾰족한 눈물 모양이라 서포트가 필요 없어요"),
    dict(file="109-upper.stl", label="위 판(두 나사 위 굴대 구멍·안내 꼬치 구멍 + 뒤판에 붙는 귀)", count=1, make=upper_print,
         pose="판 아랫면을 바닥에 놓고 귀가 위로 서게 뽑아요. 안내 꼬치 구멍의 막힌 끝은 뾰족한 지붕이고 귀의 꼬치 구멍은 위가 뾰족한 눈물 모양이라 서포트가 필요 없어요"),
]
SKEWERS = [
    dict(len=SK_FIX, count=4, use=f"판 고정(뒤판 뒤에서 {LOW_HOLES[0]}·{LOW_HOLES[1]} 로 아래 판 귀 속까지, {UP_HOLES[0]}·{UP_HOLES[1]} 로 위 판 귀 속까지)", at=list(LOW_HOLES + UP_HOLES)),
    dict(len=STUB_LEN, count=2, use="굴대 꼬치(아래 판의 두 받침턱 가운데 구멍에 세움, 두 나사의 아래 끝이 이 둘레를 돌아요)", at=[]),
    dict(len=GUIDE_LEN, count=1, use="안내 꼬치(아래 판 뒤쪽 구멍에 세워 너트 뒤 귀의 홈을 지나 위 판 속까지)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이(크랭크 끝 구멍에 위에서 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 검사 도우미 ═════════════════
def lead_band(a, y0, y1, dx=0.0, dz=0.0):
    """어미나사의 높이 y0~y1 부분만(실제 입체를 잘라 냄) — 너트 둘레 검사를 빠르게"""
    return lead_at(a, dx, dz) ^ cyl_y(XL + dx, ZC + dz, y0, y1, R_CREST + 1.0, 64)


def work_band(a, y0, y1):
    """깎이는 나사의 공구 끝 둘레(−x 쪽 작은 상자)만"""
    return work_at(work_angle(a)) ^ bx(XW - R_W - 4.0, XW - R_W + 6.0, y0, y1, ZC - 8.0, ZC + 8.0)


def guide_band(y0, y1):
    """안내 꼬치(자기 좌표로 옮김)의 높이 y0~y1 부분"""
    p = P_GL
    return [guide(p) ^ bx(p[0] - 4, p[0] + 4, y0, y1, p[1] - 4, p[1] + 4)]


def _bis(hit, lo, hi, it=12):
    """hit(lo) 거짓, hit(hi) 참인 경계(거짓 쪽)"""
    if not hit(hi):
        return None
    for _ in range(it):
        mid = (lo + hi) / 2
        if hit(mid):
            hi = mid
        else:
            lo = mid
    return lo


def _ov(m, others, tol=1e-4):
    return any(_vol(m, o) > tol for o in others)


@lru_cache(None)
def nut_play(a):
    """어미나사 각 a 에서 너트가 실제 입체(어미나사·안내 꼬치)에 닿기까지 움직일 수 있는 양:
    위·아래(축 방향), 오른쪽·왼쪽(x), 그리고 위·아래 끝에서 기울 수 있는 각. 돌려주는 값 dict"""
    yn = nut_y(a)
    hold = [lead_band(a, yn - 3.0, yn + H_N + 3.0)] + guide_band(yn - 3.0, yn + H_N + 3.0)
    up = _bis(lambda d: _ov(nut_at(a, dy=d), hold), 0.0, 1.5, 8)
    dn = _bis(lambda d: _ov(nut_at(a, dy=-d), hold), 0.0, 1.5, 8)
    xp = _bis(lambda d: _ov(nut_at(a, dx=d), hold), 0.0, 1.5, 8)
    xn = _bis(lambda d: _ov(nut_at(a, dx=-d), hold), 0.0, 1.5, 8)
    tp = _bis(lambda d: _ov(nut_at(a, tilt=d), hold), 0.0, 4.0, 8)
    tn = _bis(lambda d: _ov(nut_at(a, tilt=-d), hold), 0.0, 4.0, 8)
    # 끝 자세(닿기 바로 앞): 위·아래 끝, 기울기 끝, 오른쪽·왼쪽 끝. 공구 끝과 골의 검사는 이 자세들에서
    corners = [(0.0, up, 0.0), (0.0, -dn, 0.0), (0.0, 0.0, tp), (0.0, 0.0, -tn), (xp, 0.0, 0.0), (-xn, 0.0, 0.0)]
    return dict(up=up, dn=dn, xp=xp, xn=xn, tp=tp, tn=tn, corners=corners, hold=hold)


def groove_center(a):
    """깎이는 나사를 공구 끝 높이 둘레에서 앞뒤 가운데 면(z = ZC)으로 잘라, 공구 끝 자리(겉에서 PEN/2 안)의 골 가운데 높이(실제 입체)"""
    yt = nut_y(a) + TIP_DY
    wb = work_band(a, yt - P_W, yt + P_W)
    sec = K.D.man_slice(wb, ZC)
    x = XW - R_W + PEN / 2
    seg = LineString([(x, yt - P_W + 0.2), (x, yt + P_W - 0.2)]).difference(sec)
    best = None
    for g in getattr(seg, "geoms", [seg]):
        if g.is_empty or g.length < 0.5 or g.length > P_W - 0.5:
            continue
        c = (g.coords[0][1] + g.coords[-1][1]) / 2
        if best is None or abs(c - yt) < abs(best - yt):
            best = c
    return best, yt


def _ridges(sec, x, y0, y1, inside=True):
    """평면 단면에서 세로줄 x 를 따라 입체 안(inside)·밖 구간의 가운데 높이들"""
    ln = LineString([(x, y0), (x, y1)])
    seg = ln.intersection(sec) if inside else ln.difference(sec)
    out = []
    for g in getattr(seg, "geoms", [seg]):
        if g.is_empty or g.geom_type != "LineString" or g.length < 0.3:
            continue
        a, b = g.coords[0][1], g.coords[-1][1]
        if min(a, b) > y0 + 0.5 and max(a, b) < y1 - 0.5:
            out.append((a + b) / 2)
    return sorted(out)


def helix_measure(m, ax_x, r, y0, y1, inside):
    """세로 축(ax_x, ZC) 나사 입체를 오른쪽 옆(ω 90°, z = ZC 면)과 앞(ω 0°, x = ax_x 면)에서 잘라
    산(inside)·골 가운데 높이를 재서 → (피치, 앞에서 오른쪽으로 갈 때 오르는 높이 ÷ 피치: +0.25 오른나사, −0.25 왼나사)"""
    s_right = K.D.man_slice(m, ZC)
    rr = _ridges(s_right, ax_x + r, y0, y1, inside)
    mf_ = tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])            # (z, y, −x) 로 돌려 x = ax_x 면을 자름
    s_front = K.D.man_slice(mf_, -ax_x)
    rf = _ridges(s_front, ZC + r, y0, y1, inside)
    pitch = float(np.mean(np.diff(rr)))
    d = (rr[len(rr) // 2] - min(rf, key=lambda v: abs(v - rr[len(rr) // 2]))) / pitch
    d = (d + 0.5) % 1.0 - 0.5
    return pitch, d, len(rr)


def _count_teeth(g2d, r):
    """피치원 조금 밖 원을 따라 기어 모양 안에 드는 구간 수(원의 시작점이 이 속이면 처음·끝 구간이 한 이)"""
    n = 7200
    ring = LineString([(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n + 1)])
    seg = ring.intersection(g2d)
    cnt = len([g for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.05])
    return cnt - (1 if g2d.contains(Point(r, 0.0)) else 0)


def gear_slab_lead(a, dx=0.0):
    return lead_at(a, dx=dx) ^ bx(XL - 20 + dx, XL + 20 + dx, Y_G0 + 0.2, Y_G1 - 0.2, ZC - 20, ZC + 20)


def gear_slab_work(w, dx=0.0):
    return work_at(w, dx=dx) ^ bx(XW - 28 + dx, XW - 8 + dx, Y_G0 + 0.2, Y_G1 - 0.2, ZC - 20, ZC + 20)


def gear_free(a, sg, dx=0.0, lim=4.0):
    """어미나사를 a 에 잡고 깎이는 나사만 sg 쪽으로 더 돌려 이가 닿기까지의 각(도). lim 까지 안 닿으면 None"""
    L = gear_slab_lead(a)
    w0 = work_angle(a)
    return _bis(lambda d: _vol(L, gear_slab_work(w0 + sg * d, dx)) > 1e-4, 0.0, lim, 11)


def lock_mu(guides=2):
    """너트를 들어 올릴 때 스스로 잠기기 시작하는 마찰 계수. 나사 마찰이 너트를 돌리려는 힘을 안내가 받고, 그 마찰이 다시 너트를 막는다.
    guides=2: 앞뒤 두 안내가 같이 받음(마찰이 너트를 비트는 힘이 서로 지워짐). guides=1: 한 안내만 닿음(그 마찰이 너트를 비틀어
    너트 위·아래 끝이 나사에 눌리고, 45° 옆면이라 마찰이 1/sin45 배)"""
    rm = (R_CREST + R_ROOT) / 2
    lam = math.atan(P_L / (2 * math.pi * rm))

    def need(mu):
        rho = math.atan(mu / math.cos(BETA * DEG))
        t = rm * math.tan(lam + rho)
        f = mu * t / D_G
        if guides == 1:
            f += 2.0 * (mu / math.sin(BETA * DEG)) * mu * t / H_N
        return f
    lo, hi = 0.01, 3.0
    if need(hi) < 1.0:
        return hi
    for _ in range(40):
        mid = (lo + hi) / 2
        if need(mid) >= 1.0:
            hi = mid
        else:
            lo = mid
    return lo


def hand_force(mu):
    """손잡이 끝에서 필요한 힘(뉴턴): 너트(+공구) 무게를 들어 올리는 나사 돌림힘 + 안내 마찰 + 나사 아래 끝 돋을 마찰"""
    rm = (R_CREST + R_ROOT) / 2
    lam = math.atan(P_L / (2 * math.pi * rm))
    rho = math.atan(mu / math.cos(BETA * DEG))
    t = rm * math.tan(lam + rho)
    W = vol(nut_local()) * RHO_PLA * FILL * G_ACC
    F = W / (1 - mu * t / D_G)
    Ws = (vol(lead_local()) + vol(work_local())) * RHO_PLA * FILL * G_ACC
    T = F * t + mu * (F + Ws) * (BOSS_R + 4.0) / 2 + mu * Ws * K.SKEWER_D / 2
    return T / KNOB_R, W, F


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 최솟값(15° 씩 돌려 가며, 066 방식). mm³"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for ang in range(0, 180, 15):
        r = affinity.rotate(g, ang, origin=(0, 0))
        inertia = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, inertia / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def _polar(g):
    """극 단면 계수(비틀림) J / r_max, 가운데 = 축(0, 0)"""
    j = 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            c = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(c, c[1:]):
                cr = x0 * y1 - x1 * y0
                j += cr * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1) / 12.0
    rmax = max(math.hypot(x, y) for p in getattr(g, "geoms", [g]) for x, y in p.exterior.coords)
    return j / rmax


def _hsec(m, y):
    """세로 축 부품을 높이 y 에서 자른 평면 모양(x, −z)"""
    return K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]), y)


def shaft_stress():
    """손잡이 꼬치 끝을 옆으로 PUSH_N 밀 때: 위 판 윗면에서 위로 드러난 어미나사(굴대·육각)를 0.1 mm 마다 실제 입체에서 잘라
    굽힘 응력(세워 뽑아 층이 가로지름 = 층 사이 응력)의 가장 큰 곳. 비틀림(손잡이를 돌리는 방향으로 PUSH_N)도 같은 단면에서"""
    tip = Y_KNOB0 + KNOB_LEN
    L = lead_local()
    best, tbest = None, None
    y = Y_US1
    while y <= Y_HEX1 - 0.3:
        s = _hsec(L, y)
        z = _modulus(s)
        sig = PUSH_N * (tip - y) / z
        if best is None or sig > best[0]:
            best = (sig, y, s.bounds[2] - s.bounds[0])
        tau = PUSH_N * KNOB_R / _polar(s)
        if tbest is None or tau > tbest[0]:
            tbest = (tau, y)
        y += 0.1
    # 나사산 골 단면(위 판 아래, 비틀림만)
    s = _hsec(L, (Y_COL + Y_TT) / 2)
    tau_core = PUSH_N * KNOB_R / _polar(s)
    return best, tbest, tau_core


def _zx(g):
    """평면 단면(shapely, 두 번째 좌표가 굽힘 방향)의 굽힘 단면 계수 I / c (중립축 = 첫 번째 좌표 방향)"""
    g = affinity.translate(g, 0.0, -g.centroid.y)
    inertia = 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            c = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(c, c[1:]):
                inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
    return inertia / max(abs(g.bounds[1]), abs(g.bounds[3]))


def stop_force(mu=0.1):
    """너트가 끝(깃·위 판)에 닿은 뒤에도 손잡이를 PUSH_N 으로 억지로 돌릴 때 너트를 미는 축 방향 힘(뉴턴, 마찰이 작을수록 큼)과
    그 힘이 지나가는 길의 응력(N/mm²): 맞물린 나사산 2바퀴 뿌리, 어미나사 속(당김), 위 판(맨 위에서 너트가 밀어 올림: 판 굽힘,
    귀 뿌리 층 사이), 고정 꼬치(자름)"""
    rm = (R_CREST + R_ROOT) / 2
    lam = math.atan(P_L / (2 * math.pi * rm))
    rho = math.atan(mu / math.cos(BETA * DEG))
    F = PUSH_N * KNOB_R / (rm * math.tan(lam + rho))
    root_w = CREST_W + 2 * TH_H / math.tan(BETA * DEG)        # 산뿌리 축 방향 폭
    q = F / (2 * 2 * math.pi * rm)                             # 둘레 1 mm 에 걸리는 힘
    sig_root = q * (TH_H / 2) / (root_w ** 2 / 6)
    sig_core = F / (math.pi * R_ROOT ** 2)
    upp = upper_plate()
    # 위 판: 너트가 어미나사 둘레(반지름 NUT_R)를 밀어 올림 → 귀 앞면(z = FL_T)에서 판을 앞뒤로 자른 단면이 굽힘
    zc = FL_T + 0.5
    cut = K.D.man_slice(upp, zc)                               # (x, y) 단면
    cut = cut.intersection(box(-200, Y_US0 - 1, 200, Y_US1 + 0.01))
    sig_plate = F * (ZC - zc) / _zx(cut)                      # 힘을 모두 어미나사 축에 모아 봄(더 셈)
    # 귀 뿌리: 판 윗면 바로 위를 가로로 자른 단면(층과 나란한 면) — 귀와 안내 꼬치 둘레 돋을
    ear = _hsec(upp, Y_US1 + 0.5)
    sig_ear = F * (ZC - FL_T / 2) / _zx(ear)
    tau_fix = F / 2 / (math.pi * K.SKEWER_D ** 2 / 4)
    return F, dict(root=sig_root, core=sig_core, plate=sig_plate, ear=sig_ear, fix=tau_fix)


def tooth_stress():
    """기어 이뿌리 굽힘(루이스 식, 이는 출력할 때 층과 나란히 굽음): 손잡이 PUSH_N 이 기어 20 피치원에 주는 힘"""
    Ft = PUSH_N * KNOB_R / R_PL
    return Ft / (GF * MOD * 0.32)


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(층 높이 × allow 만큼 45° 비탈 허용)보다 밖으로 나간 넓이(mm²): (가장 큰 층, 높이)"""
    top = m.bounding_box()[5]
    prev = K.D.man_slice(m, dz / 2)
    worst, at = 0.0, 0.0
    z = dz / 2 + dz
    while z < top - 0.05:
        cur = K.D.man_slice(m, z)
        a = cur.difference(prev.buffer(dz * allow + 0.03, 16)).area
        if a > worst:
            worst, at = a, z
        prev = cur
        z += dz
    return worst, at


def finger_stats():
    """손잡이 꼬치 끝 15 mm 를 감싼 지름 16 mm 원기둥이 36 자세에서 다른 부품·뒤판·바닥판에서 떨어진 가장 가까운 거리(무대 좌표)"""
    st = statics()
    tip = Y_KNOB0 + KNOB_LEN
    worst, where = 9e9, ""
    for k in range(36):
        a = A_FIG + 10.0 * k
        fing = W(cyl_y(*knob_xz(a), tip - FINGER_LEN, tip, FINGER_D / 2, 48))
        others = dict(st)
        others["work"] = W(work_at(work_angle(a)))
        others["nut"] = W(nut_at(min(max(a, A_LO), A_HI)))
        for nm, o in others.items():
            d = fing.min_gap(o, 20.0)
            if d < worst:
                worst, where = d, KO[nm]
    return worst, where


# ═════════════════ 조립 순서(입체 경로) ═════════════════
A_ASM = A_LO                        # 조립할 때 어미나사 각: 너트를 턱까지 내린 자리(공구가 기어 20 의 맞춤 홈 쪽)
SWING = -25.0                       # 어미나사를 넣을 때 너트를 되돌려 둔 각(공구 끝이 깎이는 나사 앞으로 비킴)


def nut_swung(a, phi):
    """어미나사 각 a 에 너트만 phi 만큼 더 돌린 자리(자기 좌표). 어미나사에 대해 너트가 phi 돌면 어미나사가 −phi 돈 것과 같아서 높이 = nut_y(a − phi)"""
    m = nut_local().rotate((0, phi, 0))
    return m.translate((XL, nut_y(a - phi), ZC))


def _sweep(sols, d, dist, placed):
    worst = 0.0
    k = 0.0
    while k <= dist + 1e-9:
        for s_ in sols:
            m = s_.translate((d[0] * k, d[1] * k, d[2] * k))
            for p in placed:
                worst = max(worst, _vol(m, p))
        k += 1.0 if k < 6 else 3.0
    return worst


def assembly_paths():
    """(단계, 가장 큰 겹침 mm³). 경로를 1 mm(돌리는 것은 2°) 마다 놓아 이미 놓인 것과 겹침을 잼(무대 좌표)"""
    st = statics()
    a = A_ASM
    w = work_angle(a)
    seq = [
        ("아래 판을 뒤판 앞면에 댐", [st["lower"]], (0, 0, 1), 40.0),
        (f"고정 꼬치를 뒤에서 {'·'.join(LOW_HOLES)} 로", [st["fix" + h] for h in LOW_HOLES], (0, 0, -1), 30.0),
        ("굴대 꼬치를 위에서 아래 판 구멍에", [st["stubL"], st["stubW"]], (0, 1, 0), 40.0),
        ("깎이는 나사를 위에서 오른쪽 굴대 꼬치에", [W(work_at(w))], (0, 1, 0), 40.0),
        ("너트를 끼운 어미나사를 위에서 왼쪽 굴대 꼬치에(공구 끝은 앞으로 비킴)", [W(lead_at(a)), W(nut_swung(a, SWING))], (0, 1, 0), 40.0),
    ]
    placed = [st["board"], st["base"]]
    out = []
    for name, sols, d, dist in seq:
        out.append((name, _sweep(sols, d, dist, placed)))
        placed += sols
    # 너트를 돌려 턱까지 내리며 공구 끝을 골에 넣음(너트만 돎, 나사를 따라 높이도 바뀜). 어미나사 몸은 너트 둘레만 잘라 잼
    worst = 0.0
    others = placed[:-1]
    lead_b = placed[-2]
    nsteps = int(abs(SWING) / 2.0)
    for i in range(nsteps + 1):
        phi = SWING * (1 - i / nsteps)
        m = W(nut_swung(a, phi))
        yn = nut_y(a - phi)
        for p in others:
            if p is lead_b:
                worst = max(worst, _vol(m, W(lead_band(a, yn - 3, yn + H_N + 3))))
            else:
                worst = max(worst, _vol(m, p))
    out.append(("너트를 턱까지 돌려 내려 공구 끝을 옆에서 골에 넣음", worst))
    placed = placed[:-1] + [W(nut_at(a))]
    seq2 = [
        ("안내 꼬치를 위에서 너트 귀 홈으로 아래 판까지", [st["guide"]], (0, 1, 0), 30.0),
        ("위 판을 위에서 두 굴대·안내 꼬치에 씌움", [st["upper"]], (0, 1, 0), 30.0),
        (f"고정 꼬치를 뒤에서 {'·'.join(UP_HOLES)} 로", [st["fix" + h] for h in UP_HOLES], (0, 0, -1), 30.0),
        ("크랭크를 위에서 육각에", [W(crank_at(a))], (0, 1, 0), 30.0),
        ("손잡이 꼬치를 위에서", [W(knob_skewer(a))], (0, 1, 0), 40.0),
    ]
    for name, sols, d, dist in seq2:
        out.append((name, _sweep(sols, d, dist, placed)))
        placed += sols
    return out


def bowed_guide(y0, y1, sx, sz):
    """안내 꼬치가 가운데에서 (sx, sz) 방향으로 BOW 만큼 휜 것(포물선)의 높이 y0~y1 부분(무대 좌표, 짧은 원기둥을 이어 붙임)"""
    ya, yb = GUIDE_Y0, GUIDE_Y0 + GUIDE_LEN
    off = lambda y: 4.0 * BOW * (y - ya) * (yb - y) / (yb - ya) ** 2
    m = None
    y = y0
    while y < y1 - 1e-9:
        yn = min(y + 2.0, y1)
        o = off((y + yn) / 2)
        c = cyl_y(P_G[0] + sx * o, P_G[1] + sz * o, y - 0.05, yn + 0.05, K.SKEWER_D / 2, 32)
        m = c if m is None else m + c
        y = yn
    return m, off


def bow_check():
    """안내 꼬치가 앞뒤·옆(둘레 방향)으로 BOW 휘었을 때, 너트가 오가는 길 5 자세에서 너트가 꼬치를 따라 조금 돌면(옆으로 휜 양 ÷ 축에서 거리)
    너트·공구가 휜 꼬치·어미나사·깎이는 나사 어디에도 안 닿는지(실제 입체). 돌려주는 값: (가장 큰 겹침, 가장 많이 돈 각, 공구와 깎이는 나사 사이 가장 가까운 틈)"""
    worst, rot_max, gap_min = 0.0, 0.0, 9e9
    tx, tz = 1.0, 0.0                                        # 둘레 방향(안내가 축 바로 뒤라 무대 x)
    rx, rz = 0.0, 1.0                                        # 앞뒤(축 쪽)
    for a in poses(5, 30.0):
        yn = nut_y(a)
        for sx, sz in ((tx, tz), (-tx, -tz), (rx, rz), (-rx, -rz)):
            gb, off = bowed_guide(yn - 2.0, yn + H_N + 2.0, sx, sz)
            o = off(yn + H_N / 2) * (sx * tx + sz * tz)       # 너트 가운데 높이에서 꼬치가 둘레 방향으로 비킨 양
            phi = -math.degrees(o / D_G)                     # 안내가 +x 로 가면 너트 뒤 귀가 +x 로: 위에서 보아 시계 방향(ω 감소)
            n_ = W(nut_swung(a, phi))
            lb = W(lead_band(a, yn - 3.0, yn + H_N + 3.0))
            wb = W(work_band(a, yn - 6.0, yn + H_N + 6.0))
            worst = max(worst, _vol(n_, gb), _vol(n_, lb), _vol(n_, wb))
            gap_min = min(gap_min, n_.min_gap(wb, 3.0))
            rot_max = max(rot_max, abs(phi))
    return worst, rot_max, gap_min


# ═════════════════ 설명 ═════════════════
_SK = {s_["len"]: s_["count"] for s_ in SKEWERS}
CUT_TEXT = ", ".join(f"{s_['len']} mm {s_['count']}개" for s_ in SKEWERS)
PLAY_AX = 2 * CLR / math.sin(BETA * DEG)          # 너트가 나사 위에서 위아래로 노는 양(옆면 틈 양쪽) 0.96
BACK_DEG = PLAY_AX / P_L * 360.0                   # 그 틈만큼 손잡이가 헛도는 각(도) 58

GUIDE = dict(
    principle="나사 절삭 장치는 나사 하나를 돌려서 다른 막대에 나사를 깎는 장치예요(절삭은 깎아 낸다는 뜻이에요). "
              "왼쪽의 세로 나사를 어미나사라고 해요. 다른 나사를 만들 때 기준이 되는 나사라는 뜻이에요. "
              "어미나사에는 너트(안쪽에 나사가 파인 고리)가 끼워져 있고, 너트에는 끝이 뾰족한 공구 막대가 붙어 있어요. "
              "너트 뒤 귀의 홈에는 세로 꼬치(안내 꼬치)가 지나가서 너트는 돌지 못해요. 그래서 손잡이로 어미나사를 돌리면 너트와 공구는 돌지 않고 곧게 오르내려요. "
              f"한 바퀴에 나사산 사이 거리(피치) {P_L:g} mm 씩, 늘 같은 빠르기로요. "
              f"그동안 아래쪽 두 기어(톱니가 맞물려 도는 바퀴예요. 이가 {N_L}개인 「기어 {N_L}」과 {N_W}개인 「기어 {N_W}」)가 오른쪽 막대(깎이는 나사)를 반대 방향으로 돌려요. 어미나사가 한 바퀴 돌 때 깎이는 나사는 {RATIO:g} 바퀴 돌아요. "
              "도는 막대 위를 공구 끝이 곧게 내려가며 지나간 자리는 막대를 비스듬히 감는 줄, 곧 나선이 돼요. 이렇게 나사가 깎여요. "
              f"깎이는 나사가 한 바퀴 도는 동안 공구는 {P_W:g} mm 내려가서 그 나사의 피치는 {P_W:g} mm 예요. "
              "기어가 둘이라 두 나사는 서로 반대로 돌아서, 어미나사는 왼나사(시계 반대 방향으로 돌려야 조여지는 나사)인데 깎이는 나사는 보통의 오른나사가 돼요. "
              "도는 것은 어미나사와 깎이는 나사, 곧게만 가는 것은 너트와 공구예요.",
    steps=[
        f"꼬치를 표대로 잘라요. {CUT_TEXT}예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 세워 놓아요.",
        f"아래 판을 바닥판 위에 얹고 귀를 뒤판 앞면의 {LOW_HOLES[0]}·{LOW_HOLES[1]} 구멍 자리에 대요. {SK_FIX} mm 꼬치 둘을 뒤판 뒤에서 {LOW_HOLES[0]}·{LOW_HOLES[1]} 로 꽂아 귀 속까지 밀어요. 꼬치 뒤끝이 뒤판 뒷면과 나란해져요.",
        f"{STUB_LEN} mm 꼬치 둘을 아래 판의 두 둥근 받침턱 가운데 구멍에 바닥까지 꽂아요. 두 나사가 이 굴대 꼬치 둘레를 돌아요.",
        "깎이는 나사(기어가 큰 것)를 기어가 아래로 가게 들고, 아래 끝 구멍을 오른쪽 굴대 꼬치에 끼워 받침턱에 닿게 내려요. "
        "기어 윗면의 작은 홈(맞춤 홈)이 왼쪽 굴대 꼬치를 보게 돌려 놓아요.",
        "너트를 공구 막대가 아래쪽에 오게 들고 어미나사 위 끝에서 돌려 끼워, 더 내려가지 않을 때까지(어미나사 아래 턱에 닿을 때까지) 내려요. "
        f"이때 공구는 기어 {N_L}의 윗면 맞춤 홈과 같은 쪽을 봐요. 그다음 너트만 위에서 보아 시계 방향으로 조금 되돌려 공구 끝이 손가락 한 마디쯤 앞으로 비키게 해요. "
        f"이제 어미나사를 기어 {N_L}의 맞춤 홈이 오른쪽(깎이는 나사의 맞춤 홈 쪽)을 보게 들고, 아래 끝 구멍을 왼쪽 굴대 꼬치에 끼워 내려 두 맞춤 홈이 마주 보게 "
        "기어를 맞물려요(한두 톱니 어긋나도 괜찮아요). 어미나사는 그대로 둔 채 너트를 위에서 보아 시계 반대 방향으로 턱에 닿을 때까지 돌리면 공구 끝이 옆에서 깎이는 나사의 골에 쏙 들어가요.",
        f"{GUIDE_LEN} mm 꼬치를 위에서 너트 뒤 귀의 홈으로 끼워 아래 판 구멍 바닥까지 꽂아요. 이제 너트는 돌지 못해요.",
        f"위 판을 위에서 씌워 두 나사의 위 굴대와 안내 꼬치를 구멍에 넣고, {SK_FIX} mm 꼬치 둘을 뒤판 뒤에서 {UP_HOLES[0]}·{UP_HOLES[1]} 로 꽂아 위 판 귀 속까지 밀어요.",
        f"{KNOB_LEN} mm 꼬치를 크랭크 끝 구멍에 바닥까지 꽂고, 크랭크(손잡이를 달아 돌리는 팔)를 어미나사 위의 육각에 끼워요. 너트가 맨 아래에 있으니 먼저 손잡이를 위에서 보아 "
        "시계 반대 방향으로 돌려 너트를 올려요. 그다음 시계 방향으로 돌리면 너트와 공구가 곧게 내려가며 깎이는 나사의 골을 따라가고, 깎이는 나사는 반대로 돌아요.",
    ],
    ask=[f"손잡이를 한 바퀴 돌리면 공구는 얼마나 내려가나요? 깎이는 나사는 몇 바퀴 도나요? 깎이는 나사의 골 하나를 따라 공구가 한 바퀴 내려가려면 손잡이를 몇 바퀴 돌려야 할까요?",
         f"기어 {N_W}를 톱니가 더 많은 기어로 바꾸면 깎이는 나사의 피치는 어떻게 될까요? 안내 꼬치를 빼면 너트는 어떻게 움직일까요?"],
    simplify=[
        f"깎는 것은 흉내만 내요. 깎이는 나사에 같은 피치({P_W:g} mm)의 나선 골(깊이 {G_DEPTH:g} mm)을 미리 새겨 출력하고, 공구 끝은 그 골 속을 벽에 닿지 않고 따라 내려가요. "
        "플라스틱 공구로 플라스틱을 실제로 깎을 수는 없어서예요. 공구 끝과 골 벽 사이에는 위아래로 1 mm 넘는 틈이 있어요.",
        f"어미나사 피치 {P_L:g} mm, 깎이는 나사의 골 피치 {P_W:g} mm, 기어 {N_L}과 {N_W}, 톱니(이)의 크기와 두 축 사이 거리는 모델과 같아요. "
        f"나사산은 사다리꼴이고 옆면이 45도라서 세워 뽑을 수 있어요. 너트와 어미나사 사이에는 옆면마다 종이 3장 두께쯤({CLR:g} mm) 틈이 있어요. "
        f"그래서 너트가 나사 위에서 위아래로 {PLAY_AX:.1f} mm 쯤 놀아요. 너트는 보통 제 무게로 아래쪽에 얹혀 있지만, 걸려 있으면 돌리는 방향을 바꿀 때 손잡이가 "
        f"6분의 1바퀴쯤(약 {round(BACK_DEG / 5) * 5:g}도) 헛돌고 나서 너트가 움직여요.",
        f"두 축은 뒤판 앞 {ZC:g} mm 쯤(모델 {M_ZC:g} mm)에 있어요. 손잡이가 뒤로 왔을 때도 손가락이 뒤판에 닿지 않게 하려고요. "
        "큰 기어가 바닥판 앞 끝을 넘지 않게 하려고, 위에서 보면 공구 막대가 오른쪽으로 갈수록 뒤로 4도쯤 비스듬해요. 앞에서 보면 모델과 같아요. "
        f"두 축 사이는 톱니가 맞물리는 거리보다 {C_SHIFT:g} mm 넓혀서, 꼬치와 구멍 사이 틈만큼 두 축이 가까워져도 기어 톱니가 끼지 않아요.",
        f"모델에서 너트가 돌지 못하게 잡는 뒤판의 레일과 너트 뒤 돌기는, 어미나사 바로 뒤에 세운 안내 꼬치 하나와 너트 뒤 귀로 바꿨어요. "
        f"귀의 홈은 앞뒤로 길고 위아래 끝이 조금 넓어서, 대나무 꼬치가 {BOW:g} mm 쯤 휘어 있어도 너트가 끼지 않아요.",
        "모델의 위·아래 받침은 판 두 장으로 따로 뽑아 각각 꼬치 둘로 뒤판에 붙여요. 두 나사의 아래 끝은 아래 판에 세운 굴대 꼬치 둘레를 돌고, 위 끝 굴대는 위 판 구멍 속에서 돌아요. "
        f"나사가 위아래로 노는 양은 {AX_GAP:g} mm 뿐이에요(기어 아랫면이 받침턱에, 나사 위 끝 턱이 위 판 아랫면에 걸려요).",
        f"손잡이(크랭크)와 기어의 맞춤 홈은 모델에 없어서 더했어요. 깎이는 나사 막대는 모델보다 굵게(지름 {2 * R_W:g} mm, 모델 14 mm) 해서 골을 새길 살을 두었어요. "
        f"너트는 어미나사의 턱(맨 아래)과 위 판(맨 위) 사이 {Y_NHI - Y_NLO:g} mm 를 오가요(모델 {M_STROKE:g} mm). 너트를 모델보다 높게 만들어서(안내 꼬치에서 끼이지 않게) 오가는 길이 조금 짧아요.",
    ],
    note="어미나사와 깎이는 나사는 기어 아랫면을 바닥에 놓고 세워서, 너트는 아랫면을 바닥에, 크랭크는 윗면을 바닥에, 두 판은 아랫면을 바닥에 놓고 뽑아요. 모두 받침(서포트) 없이 뽑혀요. "
         "두 나사는 서서 뽑히니까 채움 20퍼센트 이상, 벽 3겹으로 하고 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요. 너트가 빡빡하면 어미나사 산을 사포로 살짝 다듬어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 휘지 않은 곧은 꼬치를 안내 꼬치로 골라요.",
)


# ═════════════════ 검사 ═════════════════
def thread_profile(m, ax_x, r_out, r_in, y0, y1):
    """축을 지나는 면(z = ZC)으로 자른 단면에서, 반지름 r_out·r_in 세로줄을 따라 산(입체 안) 구간 폭의 가운데값 → (바깥 폭, 안 폭, 옆면 비탈 도)"""
    sec = K.D.man_slice(m, ZC)

    def widths(r):
        ln = LineString([(ax_x + r, y0), (ax_x + r, y1)])
        seg = ln.intersection(sec)
        w = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.geom_type == "LineString"
             and min(g.coords[0][1], g.coords[-1][1]) > y0 + 0.5 and max(g.coords[0][1], g.coords[-1][1]) < y1 - 0.5]
        return float(np.median(w)) if w else float("nan")
    wo, wi = widths(r_out), widths(r_in)
    beta = math.degrees(math.atan2(2 * (r_out - r_in), wi - wo))
    return wo, wi, beta


def groove_profile(m, ax_x, y0, y1):
    """깎이는 나사 골: 겉에서 0.1 안과 골 바닥에서 0.1 위의 골(입체 밖) 폭 → (위 폭, 바닥 폭, 비탈 도)"""
    sec = K.D.man_slice(m, ZC)

    def widths(r):
        ln = LineString([(ax_x + r, y0), (ax_x + r, y1)])
        seg = ln.difference(sec)
        w = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.geom_type == "LineString"
             and min(g.coords[0][1], g.coords[-1][1]) > y0 + 0.5 and max(g.coords[0][1], g.coords[-1][1]) < y1 - 0.5]
        return float(np.median(w)) if w else float("nan")
    r1, r2 = R_W - 0.1, R_W - G_DEPTH + 0.1
    w1, w2 = widths(r1), widths(r2)
    return w1, w2, math.degrees(math.atan2(2 * (r1 - r2), w1 - w2))


def tip_vertical(a, corner=(0.0, 0.0, 0.0)):
    """끝 자세 corner = (dx, dy, tilt)에 있는 너트를 위·아래로 더 옮겨 공구가 깎이는 나사에 닿기까지의 거리(실제 입체)"""
    dx, dy, tl = corner
    yt = nut_y(a) + TIP_DY
    wb = work_band(a, yt - P_W, yt + P_W)
    tool = nut_at(a, dx=dx, dy=dy, tilt=tl) ^ bx(XW - R_W - 3.0, XW - R_W + 3.0, yt - 6.0, yt + 6.0, ZC - 6.0, ZC + 6.0)
    up = _bis(lambda d: _vol(tool.translate((0, d, 0)), wb) > 1e-4, 0.0, 3.0, 10)
    dn = _bis(lambda d: _vol(tool.translate((0, -d, 0)), wb) > 1e-4, 0.0, 3.0, 10)
    return up, dn, tool, wb


def _inside(m, x, y, z, e=0.1):
    return _vol(m, bx(x - e, x + e, y - e, y + e, z - e, z + e)) > (2 * e) ** 3 * 0.5


def marks_check():
    """맞춤: (1) 너트를 턱까지 내리면(어미나사 각 A_LO) 너트가 깃에 얹혀 멈추고(0.2 더 내리면 겹침), (2) 그때 공구가 보는 쪽(+x)에
    기어 20 윗면의 맞춤 홈이, 기어 32 의 맞춤 홈은 어미나사 쪽(−x)에 있어 둘이 마주 봄(실제 입체에서 홈 자리가 비었는지),
    (3) 공구 끝이 그 자리에서 골 가운데에 옴은 검사 3(9 자세에 A_LO 가 들어 있음)"""
    a = A_LO
    L, Wk, N = lead_at(a), work_at(work_angle(a)), nut_at(a)
    lb = lead_band(a, Y_COL - 3.0, Y_COL + H_N + 3.0) + (L ^ cyl_y(XL, ZC, Y_G1, Y_COL + 0.01, COL_R + 0.5, 64))
    sits = _vol(N, lb) < 1e-3 and _vol(nut_at(a, dy=-0.2), lb) > 0.05
    tip_x = N.bounding_box()[3]
    yh = Y_G1 - NOTCH_D / 2
    nl = (not _inside(L, XL + R_PL, yh, ZC)) and _inside(L, XL + R_PL, Y_G1 - NOTCH_D - 0.6, ZC) and _inside(L, XL + 11.6, yh, ZC + 3.0)
    xr = XW - (W_RIM_IN + 1.8)
    nw = (not _inside(Wk, xr, yh, ZC)) and _inside(Wk, xr, Y_G1 - NOTCH_D - 0.6, ZC) and _inside(Wk, xr, yh, ZC + 3.0)
    return sits, nl, nw, tip_x


def axial_gap(nut, lead, yn):
    """너트와 어미나사를 축을 지나는 두 면(앞뒤 면 z = ZC, 좌우 면 x = XL)으로 잘라, 너트 속(높이 yn+1 ~ yn+H_N−1) 단면끼리 가장 가까운 거리.
    나선이 기운 각(5도 남짓)만큼 실제 틈과 차이가 나지만(1000분의 4), 실제 입체를 잘라 재는 값"""
    win_z = box(XL - NUT_R + 0.5, yn + 1.0, XL + NUT_R - 0.5, yn + H_N - 1.0)
    d1 = K.D.man_slice(nut, ZC).intersection(win_z).distance(K.D.man_slice(lead, ZC).intersection(win_z))
    rot = [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]
    win_x = box(ZC - NUT_R + 0.5, yn + 1.0, ZC + NUT_R - 0.5, yn + H_N - 1.0)
    d2 = K.D.man_slice(tf(nut, rot), -XL).intersection(win_x).distance(K.D.man_slice(tf(lead, rot), -XL).intersection(win_x))
    return min(d1, d2)


def comps(m):
    return len(m.decompose())


def check():
    t_start = time.time()
    rows = []
    st = statics()
    # 1 자리
    names = [K.name_of(*K.hole(h)) for h in LOW_HOLES + UP_HOLES]
    lp, upp = lower_plate(), upper_plate()
    hole_ok = True
    for pl, hs in ((lp, LOW_HOLES), (upp, UP_HOLES)):
        for h in hs:
            x, y = K.hole(h)
            hole_ok &= _vol(fix_skewer(h), pl) < 1e-3 and _vol(fix_skewer(h).translate((0, 0, 1.0)), pl) > 1.0   # 귀 구멍에 꼭 들어감(1 mm 더 밀면 막힌 끝에 닿음)
    rows.append(K.row(f"판 고정 꼬치 자리가 모두 뒤판 구멍 위({', '.join(LOW_HOLES + UP_HOLES)}), 귀 구멍 깊이와 꼬치 길이가 맞음",
                      all(names) and hole_ok,
                      f"{', '.join(names)}: 뒤판 {K.BOARD_T:g} mm 를 지나 귀 속 {SK_FIX - K.BOARD_T:g} mm (구멍 깊이 {FIX_DEPTH:g})"))
    # 2 원본 요지(실제 입체를 잘라 잼)
    nt_l, nt_w = _count_teeth(gear2d(N_L, 0), R_PL + 0.75), _count_teeth(gear2d(N_W, 0), R_PW + 0.75)
    pl_, hl_, nl_ = helix_measure(lead_at(0), XL, (R_CREST + R_ROOT) / 2, 45, 100, True)
    pw_, hw_, nw_ = helix_measure(work_at(0), XW, R_W - G_DEPTH / 2, 45, 100, False)
    ok = (nt_l == N_L and nt_w == N_W and abs(pl_ - P_L) < 0.02 and abs(pw_ - P_L * nt_w / nt_l) < 0.03 and hl_ < -0.2 and hw_ > 0.2)
    rows.append(K.row(f"원본 요지: 기어 이 수 20 : 32(셈), 어미나사 피치 {P_L:g} 왼나사, 깎이는 나사 골 피치 = {P_L:g} × 32/20 = {P_W:g} 오른나사, 모듈 {MOD:g}·두 축 사이 {C:g} (입체를 잘라 잼)", ok and abs(math.hypot(P_WORK[0] - XL, P_WORK[1] - ZC) - C) < 1e-6,
                      f"이 수 {nt_l} : {nt_w}, 어미나사 산 {nl_}개 간격 {pl_:.3f} mm, 앞에서 오른쪽으로 돌 때 {hl_:+.3f} 피치(왼나사), "
                      f"깎이는 나사 골 {nw_}개 간격 {pw_:.3f} mm(계산 {P_L * nt_w / nt_l:.3f}), {hw_:+.3f} 피치(오른나사)"))
    # 3 움직임: 공구 끝이 너트 길 전체에서 골 가운데를 따라감(골 가운데 = 입체를 잘라 잼, 공구 끝 = 너트 높이 + 4)
    devs, ys = [], []
    for a in poses(9):
        gc, yt = groove_center(a)
        devs.append(abs(gc - yt) if gc is not None else 99.0)
        ys.append(yt)
    a1, a2 = 0.0, -360.0
    dw = work_angle(a2) - work_angle(a1)
    rows.append(K.row(f"돌고 곧게 가는 것: 어미나사를 위에서 보아 시계 방향으로 한 바퀴 돌리면 너트·공구는 돌지 않고 {P_L:g} mm 곧게 내려가고, 깎이는 나사는 반대(시계 반대)로 0.625 바퀴 — "
                      "너트가 오가는 길 전체(9 자세)에서 공구 끝 높이가 깎이는 나사 골 가운데(실제 입체를 잘라 잼)와 같음",
                      max(devs) < 0.05 and abs(nut_y(a2) - nut_y(a1) + P_L) < 1e-9 and abs(dw - RATIO * 360) < 1e-9,
                      f"공구 끝 높이 {min(ys):.1f} ~ {max(ys):.1f} mm 에서 골 가운데와 어긋남 가장 큼 {max(devs):.3f} mm. 한 바퀴에 너트 {nut_y(a2) - nut_y(a1):+.1f} mm, 깎이는 나사 {dw:+.0f}도(위에서 보아 시계 반대)"))
    # 4 나사산 모양
    wo, wi, beta = thread_profile(lead_at(0), XL, R_CREST - 0.1, R_ROOT + 0.1, 45, 100)
    gw1, gw2, gb = groove_profile(work_at(0), XW, 45, 100)
    rows.append(K.row("나사산 사다리꼴, 옆면 비탈 45도 이상(세워 뽑을 때 아래를 보는 면): 어미나사 산과 깎이는 나사 골을 축으로 잘라 잼",
                      beta >= 44.0 and gb >= 44.0 and wo >= 0.6,
                      f"어미나사: 산 꼭대기 폭 {wo:.2f}, 뿌리 폭 {wi:.2f}, 옆면 {beta:.1f}도, 산 높이 {TH_H:.1f} / 깎이는 나사 골: 위 폭 {gw1:.2f}, 바닥 폭 {gw2:.2f}, 옆면 {gb:.1f}도, 깊이 {G_DEPTH:g}"))
    # 5 너트와 어미나사: 여러 자세에서 겹침 0, 가장 가까운 틈 0.3~0.4
    gaps, ovs = [], []
    for a in poses(8) + [37.0, 211.0, 299.0]:
        yn = nut_y(a)
        L = lead_band(a, max(yn - 2.0, Y_COL + 0.05), yn + H_N + 2.0)       # 나사 부분만(맨 아래에서 너트가 앉는 턱은 빼고)
        n_ = nut_at(a)
        ovs.append(_vol(n_, L))
        gaps.append(axial_gap(n_, L, yn))
    rows.append(K.row("너트와 어미나사(실제 나선 입체): 11 자세에서 겹침 0, 가장 가까운 틈이 한쪽 0.3~0.4 mm", max(ovs) < 0.01 and 0.3 <= min(gaps) and max(gaps) <= 0.4,
                      f"겹침 가장 큼 {max(ovs):.4f} 세제곱 mm, 틈 {min(gaps):.3f} ~ {max(gaps):.3f} mm(축을 지나는 두 면으로 잘라 잼, 옆면에 수직으로 키운 양 {CLR:g} 이 다각형으로 만들어 조금 줄어듦)"))
    # 6 너트가 노는 양과 공구 끝(끝 자세에서 실제 입체)
    tips, worst_tip, depth_min, plays = [], 9e9, 9e9, []
    for a in (757.0, A_FIG):                 # 너트가 턱·위 판에서 떨어진 자리 둘(턱 위에서는 아래로·기울어 놀 수 없음)
        pv = nut_play(a)
        plays.append(pv)
        for cn in pv["corners"]:
            up, dn, tool, wb = tip_vertical(a, cn)
            tips.append((up, dn))
            worst_tip = min(worst_tip, up if up is not None else 9.0, dn if dn is not None else 9.0)
        for dx in (-pv["xn"],):
            tb = nut_at(a, dx=dx).bounding_box()
            depth_min = min(depth_min, tb[3] - (XW - R_W))
    pv = plays[0]
    rows.append(K.row("너트가 노는 양(어미나사·안내 꼬치 입체에 닿기까지): 위아래·옆·기울기를 재고, 그 끝 자세마다 공구가 깎이는 나사에 안 닿음(위아래로 0.3 mm 넘게 남음), 공구 끝은 골에서 안 빠짐(0.5 mm 넘게 들어가 있음)",
                      worst_tip > 0.3 and depth_min > 0.5 and pv["up"] < 0.7 and pv["tp"] < 2.0,
                      f"위 {pv['up']:.2f}·아래 {pv['dn']:.2f} mm, 옆 {pv['xp']:.2f}·{pv['xn']:.2f} mm, 기울기 {pv['tp']:.2f}·{pv['tn']:.2f}도. "
                      f"끝 자세 12개에서 공구가 깎이는 나사에 닿기까지 가장 짧은 거리 {worst_tip:.2f} mm, 왼쪽 끝에서도 공구 끝이 골 속 {depth_min:.2f} mm"))
    # 7 공구 끝과 깎이는 나사: 오가는 길 전체에서 겹침 0, 틈
    ov_t, gap_t = 0.0, 9e9
    for a in poses(12):
        yt = nut_y(a) + TIP_DY
        wb = work_band(a, yt - P_W, yt + P_W)
        n_ = nut_at(a)
        ov_t = max(ov_t, _vol(n_, wb))
        gap_t = min(gap_t, n_.min_gap(wb, 3.0))
    tol0 = tip_vertical(A_LO)[:2]          # 조립 자리(너트가 턱 위)에서 공구 끝이 위·아래로 비킬 수 있는 거리
    sits, nl, nw, tip_x = marks_check()
    tooth_h = P_W / N_W                     # 기어 32 를 이 하나 어긋나게 물리면 공구 자리에서 골 높이가 바뀌는 양
    n_ok = int((min(tol0) - 0.3) / tooth_h)
    rows.append(K.row("공구 끝이 깎이는 나사 골 속을 벽에 닿지 않고 따라감(오가는 길 12 자세, 실제 입체). 맞춤: 너트를 턱까지 내리면 깃에 얹혀 멈추고 그때 공구가 기어 20 의 맞춤 홈 쪽을, "
                      "기어 32 의 맞춤 홈은 어미나사 쪽을 봄(입체에서 홈 자리가 빔), 맞춤 홈이 이 2개까지 어긋나도 공구 끝이 골에 들어감",
                      ov_t < 0.01 and gap_t > 0.2 and sits and nl and nw and tip_x > XW - R_W and n_ok >= 2,
                      f"겹침 가장 큼 {ov_t:.4f} 세제곱 mm, 가장 가까운 틈 {gap_t:.2f} mm. 너트 턱 위 멈춤 {'예' if sits else '아니오'}, 기어 20 맞춤 홈 {'예' if nl else '아니오'}, "
                      f"기어 32 맞춤 홈 {'예' if nw else '아니오'}. 공구 끝이 위 {tol0[0]:.2f}·아래 {tol0[1]:.2f} mm 비켜도 안 닿고 이 하나 어긋남은 {tooth_h:.2f} mm 라서 "
                      f"{n_ok}개 어긋나도 됨(0.3 mm 남김)"))
    # 8 기어
    gov, gfree = 0.0, []
    for k in range(12):
        a = A_FIG + 1.5 * k
        gov = max(gov, _vol(gear_slab_lead(a), gear_slab_work(work_angle(a))))
    for a in (A_FIG, A_FIG + 6.0, A_FIG + 11.0):
        for sg in (1, -1):
            gfree.append(gear_free(a, sg))
    gnear = [gear_free(A_FIG + 3.0, sg, dx=-0.4) for sg in (1, -1)]
    rows.append(K.row("기어 20·32 맞물림: 이 하나 지나는 동안(12 자세) 겹침 0, 양쪽으로 틈이 남음, 두 축이 0.4 mm 가까워져도(꼬치·굴대 틈) 끼지 않음",
                      gov < 0.01 and all(g is not None and g > 0.1 for g in gfree + gnear),
                      f"겹침 가장 큼 {gov:.4f} 세제곱 mm, 깎이는 나사 기어가 더 돌 수 있는 각 {min(gfree):.2f} ~ {max(gfree):.2f}도, 0.4 mm 가까울 때 {min(g or 0 for g in gnear):.2f}도"))
    # 9 끼임
    mu1 = lock_mu(1)
    hf = {mu: hand_force(mu) for mu in MUS}
    rows.append(K.row(f"안내 꼬치에서 너트가 끼이지 않음: 잠기기 시작하는 마찰 계수가 0.77(마찰 0.5 의 1.4배에 1.1배 여유) 이상 — 안내가 하나라 늘 한 꼬치만 닿음"
                      f"(그 마찰이 너트를 비틀어 위·아래 끝이 나사에 눌림, 너트 높이 {H_N:g}·축에서 안내까지 {D_G:.1f}). 손잡이 힘은 마찰 0.3·0.5 에서 작음",
                      mu1 >= 0.77 and all(v[0] < PUSH_N for v in hf.values()),
                      f"잠기기 시작하는 마찰 계수 {mu1:.2f}. 손잡이 끝 힘 마찰 0.3 에서 {hf[0.3][0]:.3f}, 0.5 에서 {hf[0.5][0]:.3f} 뉴턴(너트 무게 {hf[0.3][1]:.3f} 뉴턴)"))
    # 9-2 안내 꼬치가 휘었을 때
    bw, brot, bgap = bow_check()
    rows.append(K.row(f"안내 꼬치(대나무)가 가운데에서 {BOW:g} mm 휘어도(앞·뒤·왼·오른 4 방향, 너트 길 5 자세) 너트가 꼬치를 따라 조금 돌 뿐 휜 꼬치·어미나사·깎이는 나사에 안 닿음(실제 입체)",
                      bw < 0.01 and bgap > 0.2,
                      f"겹침 가장 큼 {bw:.4f} 세제곱 mm, 너트가 따라 도는 각 가장 큼 {brot:.2f}도, 그때 공구와 깎이는 나사 사이 가장 가까운 틈 {bgap:.2f} mm"))
    # 10 턱(축 방향 멈춤)
    lead_up = _bis(lambda d: _vol(W(lead_at(A_FIG, dy=d)), upp) > 1e-4, 0.0, 2.0, 10)
    lead_dn = _bis(lambda d: _vol(W(lead_at(A_FIG, dy=-d)), lp) > 1e-4, 0.0, 2.0, 10)
    work_up = _bis(lambda d: _vol(W(work_at(work_angle(A_FIG), dy=d)), upp) > 1e-4, 0.0, 2.0, 10)
    work_dn = _bis(lambda d: _vol(W(work_at(work_angle(A_FIG), dy=-d)), lp) > 1e-4, 0.0, 2.0, 10)
    lo_ok = _vol(nut_at(A_LO), lead_at(A_LO)) < 1e-3 and _vol(nut_at(A_LO - 20.0), lead_at(A_LO - 20.0)) > 0.5
    hi_ok = _vol(W(nut_at(A_HI)), upp) < 1e-3 and _vol(W(nut_at(A_HI + 20.0)), upp) > 0.5
    rows.append(K.row("나사가 위아래로 밀리지 않게 잡는 턱: 두 나사가 노는 양 0.5 mm 쯤(기어 아랫면이 받침턱에, 위 턱이 위 판에), 너트는 어미나사의 턱과 위 판에서 멈춤",
                      all(v is not None for v in (lead_up, lead_dn, work_up, work_dn)) and lead_up + lead_dn < 0.7 and work_up + work_dn < 0.7 and lo_ok and hi_ok,
                      f"어미나사 위 {lead_up:.2f}·아래 {lead_dn:.2f}, 깎이는 나사 위 {work_up:.2f}·아래 {work_dn:.2f} mm. 너트 맨 아래(높이 {Y_NLO:g})·맨 위(윗면 {Y_US0:g})에서 겹침 0, 20도 더 돌리면 겹침"))
    # 11 끝에서 억지로 돌릴 때(마찰이 작을수록 나사가 키우는 힘이 커서 0.1 로)
    F_stop, sg = stop_force(0.1)
    rows.append(K.row("너트가 끝에 닿은 뒤 손잡이를 10 뉴턴으로 억지로 돌려도(나사 마찰 0.1): 힘이 지나가는 길 — 맞물린 나사산 뿌리, 어미나사 속(당김), "
                      "위 판(너트가 밀어 올림, 귀 앞에서 판 굽힘), 위 판 귀 뿌리(서서 뽑힘, 층 사이), 고정 꼬치 — 모두 10 미만",
                      max(sg.values()) < 10,
                      f"너트를 미는 힘 {F_stop:.0f} 뉴턴, 나사산 뿌리 {sg['root']:.2f}, 어미나사 속 {sg['core']:.2f}, 위 판 {sg['plate']:.2f}, 귀 뿌리 {sg['ear']:.2f}, "
                      f"고정 꼬치 {sg['fix']:.2f} 메가파스칼(맨 아래에서는 너트가 어미나사 자기 턱에 닿아 힘이 어미나사 안에서 끝남)"))
    # 12 층 사이 응력(세워 뽑은 어미나사)
    sb, tb_, tcore = shaft_stress()
    ts = tooth_stress()
    rows.append(K.row("세워 뽑은 어미나사 층 사이 응력: 손잡이 끝을 옆으로 10 뉴턴 밀 때 육각·위 굴대의 굽힘 10 미만, 돌릴 때 비틀림, 기어 이뿌리",
                      sb[0] < 10 and tb_[0] < 10 and tcore < 10 and ts < 10,
                      f"굽힘 가장 셈 {sb[0]:.2f} 메가파스칼(높이 {sb[1]:.1f}, 단면 폭 {sb[2]:.1f}), 비틀림 {tb_[0]:.2f}·나사 속 {tcore:.2f}, 기어 이뿌리 {ts:.2f}"))
    # 13 부품 겹침
    worst, where, npair = 0.0, "", 0
    for a in poses(10):
        mv = movers(a)
        names_m = list(mv)
        for i, an in enumerate(names_m):
            others = [(bn, mv[bn]) for bn in names_m[i + 1:]] + list(st.items())
            for bn, bm in others:
                if {an, bn} == {"nut", "lead"}:
                    L = W(lead_band(a, nut_y(a) - 2.0, nut_y(a) + H_N + 2.0))
                    v = _vol(mv["nut"], L)
                else:
                    v = _vol(mv[an], bm)
                npair += 1
                if v > worst:
                    worst, where = v, f"{KO[an]}와 {KO[bn]}({a:.0f}도)"
    rows.append(K.row(f"부품끼리 겹침 0: 움직이는 것 5개와 판·꼬치·뒤판·바닥판, 너트가 오가는 길 10 자세 ({npair}쌍)", worst < 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}".rstrip()))
    # 14 손잡이
    fd, fwhere = finger_stats()
    tip_y = Y_KNOB0 + KNOB_LEN
    zmax = ZC + KNOB_R + K.SKEWER_D / 2
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 꼬치 구멍 깊이 8 이상·바닥 살 2 이상, 앞으로 60 mm 안, 손가락(지름 16 원기둥, 끝 15 mm)이 한 바퀴 내내 다른 것에서 12 mm 이상",
                      KNOB_R >= 18 and KNOB_DEPTH >= 8 and (Y_KNOB0 - K.FIT_D / 2 - Y_CR0) >= 2.0 and zmax <= 60.0 and fd >= 12.0,
                      f"손잡이 반지름 {KNOB_R:g}, 구멍 깊이 {KNOB_DEPTH:g}, 바닥 살 {Y_KNOB0 - K.FIT_D / 2 - Y_CR0:.1f}, 꼬치 끝 높이 {tip_y:g}·뒤판에서 가장 먼 곳 {zmax:.1f} mm. "
                      f"손가락 둘레가 가장 가까운 것 {fwhere} {fd:.1f} mm"))
    # 15 꼬치 길이·물림
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    stub_in_plate = Y_BOSS - STUB_Y0
    stub_in_screw = STUB_Y0 + STUB_LEN - Y_G0
    g_top = GUIDE_Y0 + GUIDE_LEN
    knob_free = KNOB_LEN - KNOB_DEPTH
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 굴대 꼬치는 판 속과 나사 구멍 속에 충분히, 안내 꼬치는 위 판 막힌 구멍 속에서 끝남, 손잡이 꼬치 내민 길이 40 이하",
                      lens_ok and stub_in_plate >= 8 and stub_in_screw >= 12 and STUB_Y0 + STUB_LEN < BORE_TOP and Y_US0 + 3 <= g_top <= G_HOLE_TOP - 0.5 and knob_free <= 40,
                      f"굴대 꼬치 {STUB_LEN} mm(판 속 {stub_in_plate:g}, 나사 구멍 속 {stub_in_screw:g}, 구멍 끝까지 {BORE_TOP - STUB_Y0 - STUB_LEN:g} 남음), "
                      f"안내 꼬치 {GUIDE_LEN} mm(아래 판·귀 속 {LOW_FL[1] - GUIDE_Y0:g}, 위 판 속 {g_top - Y_US0:g}, 구멍 끝까지 {G_HOLE_TOP - g_top:g}), 손잡이 {KNOB_LEN} mm(구멍 속 {KNOB_DEPTH:g}, 내민 {knob_free:g})"))
    # 16 꼬치 위 부품이 기울 때
    cr_tilt = 2 * HEX_CL / (Y_HEX1 - Y_CR0)
    cr_drop = cr_tilt * (KNOB_R + PAD_R)
    sc_tilt = ((K.TURN_D - K.SKEWER_D) / 2 + (J_HOLE - J_R)) / (Y_US0 - Y_G0)
    sc_top = sc_tilt * (H_N + 20)
    rows.append(K.row("꼬치·굴대 위 부품이 틈만큼 기울어도 안 닿음: 크랭크(육각 구멍 틈 0.2 ÷ 걸린 길이) 끝이 위 판에 안 닿음, 나사가 기울어 옮겨지는 양은 위 너트 놀음 안",
                      cr_drop < CR_GAP - 0.3 and sc_tilt * (Y_TT - Y_G0) < pv["xp"] + 0.3,
                      f"크랭크 기울기 {math.degrees(cr_tilt):.1f}도, 끝 패드가 {cr_drop:.2f} mm 내려옴(위 판과 틈 {CR_GAP:g}), 나사 기울기 {math.degrees(sc_tilt):.2f}도(위 끝 {sc_tilt * (Y_TT - Y_G0):.2f} mm)"))
    # 17 살 두께
    walls = {"너트 벽": NUT_R - (R_CREST + CLR), "너트 귀(안내 홈 둘레)": LUG_WALL, "공구 막대 폭": ARM_W,
             "어미나사 아래 구멍 둘레(나사 속)": R_ROOT - K.TURN_D / 2, "깎이는 나사 아래 구멍 둘레": R_W - G_DEPTH - K.TURN_D / 2,
             "기어 32 테": MOD * (N_W / 2 - 1.25) - W_RIM_IN, "기어 32 통": W_HUB_R - K.TURN_D / 2, "기어 32 살": W_SPOKE_W,
             "받침턱 고리": BOSS_R - K.FIT_D / 2, "크랭크 육각 구멍 둘레": CR_HUB_R - (HEX_AF / 2 + HEX_CL) / math.cos(math.pi / 6),
             "크랭크 손잡이 구멍 둘레": PAD_R - K.FIT_D / 2, "판 살 폭": BAR_W, "판 귀(구멍 앞뒤)": (FL_T - K.FIT_D) / 2,
             "위 판 굴대 구멍 둘레": BOSS_R + 1.0 - J_HOLE,
             "판 안내 구멍 둘레": min(G_PAD_R - K.FIT_D / 2, Z_GUIDE - K.FIT_D / 2)}
    thin = {"아래 판": K.D.thin_area(_hsec(lp, (Y_LS0 + Y_LS1) / 2), 2.0), "위 판": K.D.thin_area(_hsec(upp, (Y_US0 + Y_US1) / 2), 2.0),
            "너트": K.D.thin_area(_hsec(nut_local(), H_N / 2 + 0.3), 2.0), "크랭크": K.D.thin_area(_hsec(crank_local(), Y_CR1 - 1.0), 2.0)}
    root_w = CREST_W + 2 * TH_H / math.tan(BETA * DEG)
    tooth_w = math.pi * MOD / 2 - BL
    rows.append(K.row("살 두께 2 mm 이상(너트 벽·귀, 나사 속 구멍 둘레, 기어 테·통·살, 크랭크, 판), 얇게 남는 곳 없음. 나사산 뿌리 폭과 기어 이 두께도 2 이상",
                      min(walls.values()) >= 2.0 - 1e-9 and max(thin.values()) < 1.0 and root_w >= 2.0 and tooth_w >= 2.0,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + f" / 나사산 뿌리 폭 {root_w:.1f}, 기어 이 두께(피치원) {tooth_w:.2f} / 2 mm 보다 얇은 넓이 "
                      + ", ".join(f"{k} {v:.2f}" for k, v in thin.items()) + " 제곱 mm"))
    # 18 STL·출력판·한 덩어리·받침 없이
    wt, sizes, cps, ovh, z0s = {}, {}, {}, {}, {}
    for p in PARTS:
        m = p["make"]()
        bb = m.bounding_box()
        wt[p["file"]] = _watertight(m)
        sizes[p["file"]] = max(bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2])
        z0s[p["file"]] = bb[2]
        cps[p["file"]] = comps(m)
        ovh[p["file"]] = overhang_layers(m)
    nm = lambda f_: f_.replace("109-", "").replace(".stl", "")
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 한 덩어리, 바닥 z = 0, 256 mm 출력판 안",
                      all(wt.values()) and all(v == 1 for v in cps.values()) and all(abs(v) < 1e-6 for v in z0s.values()) and all(v <= K.BED - 6 for v in sizes.values()),
                      ", ".join(f"{nm(k)} {'예' if v else '아니오'}({sizes[k]:.0f} mm, {cps[k]}덩어리)" for k, v in wt.items())))
    rows.append(K.row("서포트 없이 뽑힘: 층마다(0.3 mm) 바로 아래 층을 45도 비탈만큼 넓힌 것 밖으로 나온 넓이가 1 제곱 mm 미만 (입체를 실제로 잘라 잼)",
                      all(v[0] < 1.0 for v in ovh.values()),
                      ", ".join(f"{nm(k)} {v[0]:.2f}(높이 {v[1]:.1f})" for k, v in ovh.items())))
    # 19 조립 순서
    ap = assembly_paths()
    rows.append(K.row("조립 순서가 입체 경로로 됨(1 mm 마다 겹침 잼): 아래 판, 고정 꼬치, 굴대 꼬치, 깎이는 나사, 너트 낀 어미나사, 너트를 턱까지 돌려 공구 넣기, 안내 꼬치, 위 판, 고정 꼬치, 크랭크, 손잡이",
                      max(v for _, v in ap) < 0.01, ", ".join(f"{n_} {v:.3f}" for n_, v in ap)))
    # 20 무대 안
    allm = list(movers(A_FIG).values()) + [v for k, v in st.items() if k not in ("board", "base")]
    bbs = [m.bounding_box() for m in allm]
    xa, ya, za = min(b[0] for b in bbs), min(b[1] for b in bbs), min(b[2] for b in bbs)
    xb, yb, zb = max(b[3] for b in bbs), max(b[4] for b in bbs), max(b[5] for b in bbs)
    base_front = base_solid().bounding_box()[5]
    rows.append(K.row(f"무대 안: 뒤판 앞(꼬치 뒤끝은 뒤판 뒷면까지), 바닥판 위, 뒤판 가로·세로 범위 안, 바닥판 앞 끝({base_front:g} mm) 안(손잡이는 위 검사에서 60 mm 안)",
                      xa > K.BOARD_X[0] and xb < K.BOARD_X[1] and ya >= K.BASE_TOP and yb < K.BOARD_Y[1] and za >= -K.BOARD_T - 1e-6 and zb <= base_front,
                      f"x {xa:.0f} ~ {xb:.0f}, 높이 {ya:.0f} ~ {yb:.0f}, 앞뒤 {za:.0f} ~ {zb:.1f} mm"))
    # 21 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["pose"] for p in PARTS] + [p["label"] for p in PARTS]
    bad = [s_ for s_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "뉴턴", "MPa", "메가파스칼") if any(s_ in t for t in texts)]
    cnt_ok = all(f"{s_['len']} mm {s_['count']}개" in GUIDE["steps"][0] for s_ in SKEWERS)
    rows.append(K.row("학생 글에 기호·힘 단위가 없음, 꼬치 자르기 글이 꼬치 표와 같음, 만드는 순서 5~9 단계",
                      not bad and cnt_ok and 5 <= len(GUIDE["steps"]) <= 9,
                      ("기호 없음" if not bad else f"있음: {bad}") + f", 자르기 글 {'표와 같음' if cnt_ok else '표와 다름'}, {len(GUIDE['steps'])}단계"))
    rows.append(K.row("검사 시간 3분 안", time.time() - t_start < 180.0, f"{time.time() - t_start:.0f}초"))
    return rows


# ═════════════════ 그림 ═════════════════
COL = dict(lead=("#cfe5ff", "#1d4ed8"), work=("#d3f0da", "#15803d"), nut=("#fde2c4", "#c2410c"), crank=("#ead9ff", "#7e22ce"),
           plate=("#e2e8f0", "#475569"), sk=("#d9b47a", "#6b4f2a"))


def front(m):
    """앞에서 본 모습(x, y) — 뚫린 곳은 비움"""
    return K.D.man_plan(m)


def side(m):
    """오른쪽에서 본 모습(가로 = 앞뒤 z, 오른쪽이 앞)"""
    return K.D.man_plan(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def side_cut(m, x):
    """x 에서 세로로 자른 모습(가로 = z, 세로 = y)"""
    return K.D.man_slice(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]), -x)


def top_cut(m, y):
    """높이 y 에서 가로로 자른 모습(가로 x, 세로 = −z: 그림 아래쪽이 앞)"""
    return _hsec(m, y)


def _paint(f, g, key, op=0.95, sw=1.0, dash=None):
    if key == "nut":
        f.printed(g, op, "hp", sw, dash)
    else:
        f.path(g, COL[key][0], COL[key][1], sw, op, dash)


def draw():
    out = []
    a = A_FIG
    st = statics()
    mv = movers(a)
    f = K.Fig(1000, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습, 앞뒤로 자른 모습, 공구 높이에서 가로로 자른 모습", "h", "start", px=True)
    mvl = None
    sc = 3.0
    top = 70
    oy = top + 176 * sc
    # ── 앞 모습 ──
    f.at(300, oy, sc)
    f.board(cols=("F", "P"), rows=None)
    for k in ("lower", "upper"):
        _paint(f, front(st[k]), "plate", 0.9)
    _paint(f, front(mv["work"]), "work", 0.9)
    _paint(f, front(mv["lead"]), "lead", 0.9)
    _paint(f, front(mv["nut"]), "nut", 0.92)
    _paint(f, front(mv["crank"]), "crank", 0.95)
    _paint(f, front(mv["knob"]), "sk", 1.0)
    for h in LOW_HOLES + UP_HOLES:
        x, y = K.hole(h)
        f.text(x, y + 4.0, h, "hn")
    yn = nut_y(a)
    L_ = -68.0
    f.label(XL - NUT_R, yn + H_N - 6, L_, yn + 22, "너트와 공구", "end", "s")
    f.label(XL - 6, 100.0, L_, 100.0, "어미나사", "end", "s")
    f.label(XL - 14, Y_G0 + 3, L_, 34.0, "기어 20", "end", "s")
    f.label(XL - 12, Y_LS0 + 3, L_, 16.0, "아래 판", "end", "s")
    f.label(XL - 15, Y_US1 - 2, L_, 120.0, "위 판", "end", "s")
    f.label(knob_xz(a)[0], Y_KNOB0 + KNOB_LEN - 4, L_, 158.0, "손잡이", "end", "s")
    f.label(XL - 18, Y_CR1 - 2, L_, 140.0, "크랭크", "end", "s")
    R_ = 62.0
    f.label(XW + R_W - 1, 96.0, R_, 100.0, "깎이는 나사", "start", "s")
    f.label(XW + R_PW, Y_G0 + 3, R_, 36.0, "기어 32", "start", "s")
    f.line(52, Y_NLO, 58, Y_NLO, "dim")
    f.line(52, Y_NHI, 58, Y_NHI, "dim")
    f.dimension(55, Y_NLO, 55, Y_NHI, "", (0, 0))
    f.text(R_ - 4.0, (Y_NLO + Y_NHI) / 2 + 2, "너트가", "s", "start")
    f.text(R_ - 4.0, (Y_NLO + Y_NHI) / 2 - 4, f"오가는 길 {Y_NHI - Y_NLO:g}", "s", "start")
    # ── 앞뒤로 자른 모습(어미나사 축) ──
    s2 = 2.9
    ox2 = 590
    f.at(ox2, oy, s2)
    f.text(ox2 - 10 * s2, top - 18, "앞뒤로 자른 모습", "t", "start", px=True)
    f.text(ox2 - 10 * s2, top - 2, "(어미나사 축, 오른쪽이 앞)", "s", "start", px=True)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0] + 5, 0.0, 172.0), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0.0, 63.0, K.BASE_TOP), "#d9c9aa", "#9a7b4f", 1.0)
    for k in ("lower", "upper"):
        _paint(f, side_cut(st[k], XL), "plate", 0.9)
    _paint(f, side_cut(st["stubL"], XL), "sk", 0.95)
    _paint(f, side_cut(st["guide"], XL), "sk", 0.95)
    _paint(f, side_cut(mv["lead"], XL), "lead", 0.9)
    _paint(f, side_cut(mv["nut"], XL), "nut", 0.95)
    _paint(f, side_cut(mv["crank"], XL), "crank", 0.95)
    for h in LOW_HOLES[:1] + UP_HOLES[:1]:
        _paint(f, side(st["fix" + h]), "sk", 0.95)
    f.label(P_G[1], 100.0, 8.0, 146.0, "안내 꼬치", "start", "s")
    f.label(ZC + NUT_R - 2, yn + H_N / 2, 62.0, yn + H_N + 8, "너트", "end", "s")
    f.label(ZC, 32.0, 64.0, 2.0, "굴대 꼬치", "end", "s")
    f.label(-K.BOARD_T / 2, 150.0, 6.0, 160.0, "뒤판", "start", "s")
    f.label(FL_T / 2, 30.0, 6.0, 48.0, "고정 꼬치", "start", "s")
    # ── 공구 높이에서 가로로 자른 모습 ──
    yt = yn + TIP_DY
    s3 = 1.9
    ox3, oy3 = 850, top + 92
    f.text(800, top - 18, f"높이 {yt:.0f} mm 가로 단면", "t", "start", px=True)
    f.text(800, top - 2, "(아래쪽이 앞)", "s", "start", px=True)
    f.at(ox3, oy3, s3)
    tr = lambda g: affinity.translate(g, -XL, ZC)
    for k in ("work", "lead", "nut"):
        _paint(f, tr(top_cut(mv[k], yt)), k, 0.95)
    _paint(f, tr(top_cut(st["guide"], yt)), "sk", 0.95)
    f.text(0.0, -30.0, "어미나사", "s")
    f.text(P_WORK[0] - XL, 16.0, "깎이는 나사", "s")
    # ── 공구 끝 확대 ──
    s4 = 15.0
    zx, zy = 880, top + 330
    f.text(800, top + 190, "공구 끝 확대", "t", "start", px=True)
    f.text(800, top + 206, "(축으로 자름, 골 속에서 틈)", "s", "start", px=True)
    f.at(zx, zy, s4)
    win = box(XW - R_W - 3.0, yt - 4.5, XW - R_W + 2.5, yt + 4.5)
    trz = lambda g: affinity.translate(g.intersection(win), -(XW - R_W), -yt)
    f.path(trz(K.D.man_slice(work_at(work_angle(a)), ZC)), COL["work"][0], COL["work"][1], 1.0)
    f.printed(trz(K.D.man_slice(nut_at(a), ZC)), 0.95)
    f.path(affinity.translate(win, -(XW - R_W), -yt), "none", "#94a3b8", 0.8, 1.0, "3 2")
    f.text(-1.6, -5.6, "공구", "s")
    f.text(1.4, -5.6, "골", "s")
    K.notes(f, oy + 44, [
        "파랑 = 어미나사(기어 20 과 한 몸, 왼나사), 초록 = 깎이는 나사(기어 32 와 한 몸, 나선 골), 주황 빗금 = 너트와 공구, 보라 = 크랭크, 회색 = 위·아래 판, 갈색 = 꼬치.",
        f"손잡이를 위에서 보아 시계 방향으로 돌리면 너트와 공구는 돌지 않고 곧게 내려가요(한 바퀴에 {P_L:g} mm). 깎이는 나사는 반대로 {RATIO:g} 바퀴 돌아요.",
        f"공구 끝은 미리 새긴 골 속을 따라가요(깎는 흉내). 골 피치 {P_W:g} mm 는 어미나사 피치 {P_L:g} mm 에 {N_W}/{N_L} 을 곱한 값이에요.",
        f"뒤판 구멍: 아래 판 {LOW_HOLES[0]}·{LOW_HOLES[1]}, 위 판 {UP_HOLES[0]}·{UP_HOLES[1]}(꼬치 {SK_FIX} mm 를 뒤에서 꽂음). 안내 꼬치는 어미나사 바로 뒤에 서서 너트 뒤 귀의 홈을 지나요.",
    ], x=20)
    f.h = oy + 44 + 4 * 18 + 20
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 2.6
    base_y = 92 + 112 * s1
    side_of = lambda m: K.D.man_plan(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))
    # ① 어미나사
    f.text(20, 58, "① 어미나사 (세워 뽑음)", "t", "start", px=True)
    f.at(150, base_y, s1)
    f.path(side_of(lead_print()), COL["lead"][0], COL["lead"][1], 1.0)
    h_l = lead_print().bounding_box()[5]
    f.dimension(-20, 0, -20, h_l, "", (0, 0))
    f.text(-22, h_l / 2, f"높이 {h_l:.1f}", "s", "end")
    f.label(R_CREST, Y_REF - Y_G0, 14, Y_REF - Y_G0 + 6, f"피치 {P_L:g}, 지름 {2 * R_CREST:g}", "start", "s")
    f.label(R_PL, GF / 2, 14, -6, f"기어 이 {N_L}개", "start", "s")
    f.label(HEX_AF / 2, Y_HEX1 - Y_G0 - 3, 12, Y_HEX1 - Y_G0 - 8, f"육각 {HEX_AF:g}", "start", "s")
    f.label(J_R, Y_TT - Y_G0 + 3, 12, Y_TT - Y_G0 - 4, f"위 굴대 지름 {2 * J_R:g}", "start", "s")
    # ② 깎이는 나사
    f.text(320, 58, "② 깎이는 나사 (세워 뽑음)", "t", "start", px=True)
    f.at(440, base_y, s1)
    f.path(side_of(work_print()), COL["work"][0], COL["work"][1], 1.0)
    h_w = work_print().bounding_box()[5]
    f.dimension(-28, 0, -28, h_w, "", (0, 0))
    f.text(-30, h_w / 2, f"높이 {h_w:.1f}", "s", "end")
    f.label(R_W, 60.0, 14, 70.0, f"골 피치 {P_W:g}, 지름 {2 * R_W:g}", "start", "s")
    f.label(R_PW, GF / 2, 26, -6, f"기어 이 {N_W}개", "start", "s")
    # ③ 너트와 공구(위에서)
    f.text(640, 58, "③ 너트와 공구 (위에서 본 모습)", "t", "start", px=True)
    s3 = 4.0
    f.at(740, 90 + 45 * s3, s3)
    g = unary_union([_hsec(nut_local(), H_N / 2), _hsec(nut_local(), TIP_DY)])
    f.printed(g, 0.95)
    gx, gz = P_GL[0] - XL, -(P_GL[1] - ZC)
    f.label(gx + 3, gz, gx + 14, gz + 3, "안내 귀(홈)", "start", "s")
    f.dimension(0, -16, TIP_X, -16, f"축에서 공구 끝 {TIP_X:.1f}", (0, 13))
    f.text(640, 90 + 45 * s3 + 90, f"너트 높이 {H_N:g}, 지름 {2 * NUT_R:g}, 축에서 안내 홈까지 {D_G:.1f}", "s", "start", px=True)
    # ④ 크랭크
    y2 = 470
    f.text(20, y2, "④ 크랭크 (위에서)", "t", "start", px=True)
    s4 = 4.0
    f.at(70, y2 + 60, s4)
    f.path(_hsec(crank_local(), Y_CR1 - 1.0), COL["crank"][0], COL["crank"][1], 1.0)
    f.dimension(0, -12, KNOB_R, -12, f"손잡이까지 {KNOB_R:g}", (0, 13))
    # ⑤ 아래 판 ⑥ 위 판(위에서)
    s5 = 3.0
    f.text(260, y2, "⑤ 아래 판 (위에서, 아래쪽이 앞)", "t", "start", px=True)
    f.at(410, y2 + 22, s5)
    f.path(_hsec(lower_plate(), Y_LS1 - 0.5), COL["plate"][0], COL["plate"][1], 1.0)
    f.text(330, y2 + 22 + 66 * s5, f"판 두께 {Y_LS1 - Y_LS0:g}, 귀 높이 {LOW_FL[1] - LOW_FL[0]:g}", "s", "start", px=True)
    f.text(620, y2, "⑥ 위 판 (위에서, 아래쪽이 앞)", "t", "start", px=True)
    f.at(770, y2 + 22, s5)
    f.path(_hsec(upper_plate(), Y_US1 - 1.0), COL["plate"][0], COL["plate"][1], 1.0)
    f.text(690, y2 + 22 + 66 * s5, f"판 두께 {Y_US1 - Y_US0:g}, 귀 높이 {UP_FL[1] - UP_FL[0]:g}", "s", "start", px=True)
    # 꼬치 표
    x0, y0 = 30, 740
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ""), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    f.text(x0, y0 + 30 + 40 * len(SKEWERS) + 10, "멈춤 고리: 안 써요. 더 살 것: 없어요. 모두 256 mm 출력판 안에 들어가요.", "t", "start", px=True)
    f.h = y0 + 30 + 40 * len(SKEWERS) + 30
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    a = A_ASM
    st = statics()
    lp, up = front(st["lower"]), front(st["upper"])
    stubs = [front(st["stubL"]), front(st["stubW"])]
    wk = front(W(work_at(work_angle(a))))
    ld = front(W(lead_at(a)))
    nt = front(W(nut_at(a)))
    gds = [front(st["guide"])]
    cr = unary_union([front(W(crank_at(a))), front(W(knob_skewer(a)))])
    stt = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요({CUT_TEXT}). 무대를 세워 놓아요.", text=[(0.0, 100.0, "뒤판이 앞을 봐요")]),
        dict(cap=f"아래 판을 바닥판에 얹고 {SK_FIX} mm 꼬치 둘을 뒤에서 {LOW_HOLES[0]}·{LOW_HOLES[1]} 로 꽂아요.", new=[lp], sk=list(LOW_HOLES),
             stack=base_stack + [("아래 판 귀", FL_T, "new")], stack_title=stt),
        dict(cap=f"{STUB_LEN} mm 굴대 꼬치 둘을 아래 판의 받침턱 가운데 구멍에 꽂아요.", new=stubs, old=[lp], sk_old=list(LOW_HOLES)),
        dict(cap="깎이는 나사를 오른쪽 굴대 꼬치에 끼우고 맞춤 홈이 왼쪽을 보게 해요.", new=[wk], old=[lp] + stubs, sk_old=list(LOW_HOLES), arrows=[(P_WORK[0] + 30, 120, P_WORK[0] + 30, 95)]),
        dict(cap="너트를 턱까지 내렸다 되돌린 어미나사를 꽂아 맞춤 홈끼리 맞물리고, 너트를 턱까지 돌려 공구 끝을 골에 넣어요.", new=[ld, nt], old=[lp, wk] + stubs,
             sk_old=list(LOW_HOLES), arrows=[(XL - 30, 120, XL - 30, 95)]),
        dict(cap=f"{GUIDE_LEN} mm 안내 꼬치를 너트 뒤 귀의 홈으로 아래 판까지 꽂아요.", new=gds, old=[lp, wk, ld, nt] + stubs, sk_old=list(LOW_HOLES)),
        dict(cap=f"위 판을 씌우고 {SK_FIX} mm 꼬치 둘을 뒤에서 {UP_HOLES[0]}·{UP_HOLES[1]} 로 꽂아요.", new=[up], old=[lp, wk, ld, nt] + gds, sk=list(UP_HOLES), sk_old=list(LOW_HOLES),
             stack=base_stack + [("위 판 귀", FL_T, "new")], stack_title=stt),
        dict(cap="손잡이를 꽂은 크랭크를 육각에 끼우고 위에서 보아 시계 방향으로 돌리면 너트가 내려가요.", new=[cr], old=[lp, up, wk, ld, nt] + gds, sk_old=list(LOW_HOLES + UP_HOLES),
             arrows=[(XL - 4, 152.0, XL - 26, 152.0)], text=[(XL + 52, 142.0, "손잡이가 앞에 올 때 왼쪽으로")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(1, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """무대 좌표(x 오른쪽, y 위, z 뒤판 앞면에서 앞). 조립 자세 = A_ASM(너트가 턱 위)"""
    a = A_ASM
    st = statics()
    S_ = GUIDE["steps"]
    fx = lambda h: dict(kind="skewer", len=SK_FIX, at=h, solid=st["fix" + h])
    return dict(
        turn=0,
        view=dict(az=-30, el=20, zoom=1.3),
        steps=[
            dict(text=S_[0], add=[]),
            dict(text=S_[1], add=[dict(kind="print", file="109-lower.stl", solid=st["lower"])] + [fx(h) for h in LOW_HOLES]),
            dict(text=S_[2], add=[dict(kind="skewer", len=STUB_LEN, solid=st["stubL"]), dict(kind="skewer", len=STUB_LEN, solid=st["stubW"])]),
            dict(text=S_[3], add=[dict(kind="print", file="109-work.stl", solid=W(work_at(work_angle(a))))]),
            dict(text=S_[4], add=[dict(kind="print", file="109-lead.stl", solid=W(lead_at(a))), dict(kind="print", file="109-nut.stl", solid=W(nut_at(a)))]),
            dict(text=S_[5], add=[dict(kind="skewer", len=GUIDE_LEN, solid=st["guide"])]),
            dict(text=S_[6], add=[dict(kind="print", file="109-upper.stl", solid=st["upper"])] + [fx(h) for h in UP_HOLES]),
            dict(text=S_[7], add=[dict(kind="print", file="109-crank.stl", solid=W(crank_at(a))), dict(kind="skewer", len=KNOB_LEN, solid=W(knob_skewer(a)))]),
        ])
