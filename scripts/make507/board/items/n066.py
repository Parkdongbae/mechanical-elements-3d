# 066 추를 이용한 점프 운동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m066.ts, 설계표 docs/mm507-sheets/066.md 를 따라 만듦.
# 웜(나사)이 웜기어(이 24개)를 쉬지 않고 천천히 돌린다. 웜기어 앞쪽에 솟은 핀이 「추 달린 팔」의 창 끝을 밀어 팔을 들어 올리다가,
# 꼭대기를 넘는 순간 추의 무게로 팔이 핀보다 앞서 툭 떨어져 맨 아래에 매달리고, 핀이 반 바퀴 가까이 돌아 따라잡을 때까지 쉰다.
#   웜기어 — 뒤판 K9 꼬치 둘레를 돈다(축은 앞뒤 방향). 앞면에 핀(부채꼴 기둥)이 한 몸으로 솟아 있다(모델: 웜기어 축에 박힌 핀).
#   추 팔 — 같은 꼬치에 헐겁게 끼워져 따로 돈다. 허브(가운데 둥근 판)에 반원보다 조금 넓은 창(호 모양 구멍)이 뚫려 있고 핀이 그 안을 돈다
#           (모델: 반쯤 잘린 속 빈 축). 팔 끝은 100원 동전 6개를 넣는 주머니(추 D). 주머니는 뚜껑과 꼬치 못 2개로 닫는다.
#   웜 — 손잡이와 한 몸. 양 끝 굴대(Ø7.8)가 받침 두 팔의 반달 홈 위에 얹혀 돈다(축은 옆 방향). 웜은 웜기어 아래에 가로로 누워 있다(모델과 같음).
#   받침 — 뒤판에 K11·K9 꼬치로 붙고, 웜기어 꼬치 구멍과 웜 굴대 홈을 한 판에서 잡아 두 축 사이 거리를 정확히 지킨다.
#   덮개 둘 — 웜을 아래에서 올려 얹은 뒤 홈을 덮는다. 뒤판 H4·N4 에서 나온 꼬치가 덮개 속까지 들어가 잡아 준다.
# 웜 맞물림 모양은 031(웜과 웜기어)과 같은 방식으로 이 파일 안에서 만든다: 웜(축 단면이 사다리꼴인 나사, 오른쪽 옆면 45°·왼쪽 옆면 20°)은 단면을 비틀어 밀어 만들고,
#   웜기어 이는 웜(틈만큼 두껍게 한 칼)을 웜기어와 함께 돌린 자취(포락)로 판다(공장의 호브 깎기와 같은 원리).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 웜 쪽 입체(웜·받침·덮개·웜기어 이)는 먼저 031 처럼 「웜이 웜기어 위, 왼나사」인 틀(밑그림 틀)에서 만들고, 조립할 때 웜기어 축을 지나는 가로 평면에 거울 대칭(F)으로 뒤집어 웜이 아래, 오른나사가 되게 한다.
# 웜 로컬: 원점 = 웜 가운데(XW, YW, ZW), x = 웜 축, 각 ψ 는 +y 에서 +z 쪽으로. 웜기어 로컬: 원점 = 웜기어 가운데(XG, YG, ZW), z = 축.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 66
NAME = "추를 이용한 점프 운동"
MODEL = "m066"

DEG = math.pi / 180

# ═════════════════ 맞물림 치수(웜은 031 과 같고, 웜기어 이만 24개) ═════════════════
MOD = 2.5                        # 모듈(모델 0.05 × 50 — 모델과 같음)
P_AX = math.pi * MOD             # 웜 축 방향 피치 = 웜기어 이 간격 7.854
NG = 24                          # 웜기어 잇수(모델과 같음: 웜 24바퀴에 웜기어 1바퀴)
RG = NG * MOD / 2                # 웜기어 피치 반지름 30(모델 0.6 × 50 = 30)
RW = 10.0                        # 웜 피치 반지름(모델 6 → 10: 굴대 자리, 굵은 이, 확실한 스스로 잠김)
CD = RG + RW                     # 두 축 사이 거리 40
A_R = 45.0 * DEG                 # 웜 나사산 옆면 각(축 단면): 오른쪽(+x 를 보는 면) — 세워 뽑을 때 아래를 봐요
A_L = 20.0 * DEG                 # 왼쪽(−x 를 보는 면)
S_W = 3.6                        # 웜 나사산 두께(피치 반지름에서, 축 방향)
ADD_W = 2.0                      # 웜 이끝 높이 → 바깥 반지름 12
DED_W = 2.5                      # 웜 이뿌리 깊이 → 뿌리 반지름 7.5
RW_TIP = RW + ADD_W
RW_ROOT = RW - DED_W
CLR = 0.25                       # 이 사이 틈(한쪽, 옆면에 수직) — 웜기어를 팔 때 웜을 이만큼 두껍게
TIP_CLR = 0.5                    # 웜 이끝 ↔ 웜기어 이뿌리 틈
RG_TIP = CD - RW_ROOT - 0.7      # 웜기어 이끝 반지름 31.8(웜 뿌리와 0.7 mm)
RG_ROOT = CD - RW_TIP - TIP_CLR  # 웜기어 이뿌리 반지름 27.5
GW = 8.0                         # 웜기어 이 폭(앞뒤)
LEAD = math.atan(P_AX / (2 * math.pi * RW))   # 리드각 7.1°(모델 11.8°)

# ═════════════════ 자리(무대에서 보이는 최종 자리 = 웜이 아래) ═════════════════
HOLE_G = "K9"                    # 웜기어 꼬치 (0, 100) — 모델 (0, 87.5) 에서 12.5 mm 올림(추가 맨 아래에서도 바닥판에 안 닿게)
HOLE_FIX = "K11"                 # 받침 고정 꼬치 (0, 120)
HOLE_CAP = ("H4", "N4")          # 덮개 꼬치 (∓30, 50)
XG, YG = K.hole(HOLE_G)
_xf, _yf = K.hole(HOLE_FIX)
XF, YF = 2 * XG - _xf, 2 * YG - _yf              # 밑그림 틀(웜이 위)에서의 받침 고정 꼬치 (0, 80)
XW, YW = XG, YG + CD                             # 밑그림 틀의 웜 축 (0, 140). 조립하면 (0, 60)
YW_F = YG - CD                                   # 조립한 모습의 웜 축 높이
ZW = 33.0                        # 웜 축 = 웜기어 가운데 면(뒤판 앞면에서). 모델 25 → 33: 옆에서 도는 손잡이 꼬치가 뒤판에서 12 mm 이상 떨어지게


def F(m):
    """밑그림 틀(웜이 웜기어 위, 왼나사) → 조립한 모습(웜이 아래, 오른나사): 웜기어 축을 지나는 가로 평면(y = YG)에 대한 거울 대칭.
    거울이라 나사 방향이 왼나사에서 오른나사(모델과 같음)로 바뀌고, 웜기어 도는 방향도 거꾸로 돼요. 출력 부품도 같은 거울 모양으로 뽑아요"""
    return m.translate((0.0, -YG, 0.0)).mirror((0.0, 1.0, 0.0)).translate((0.0, YG, 0.0))


def F2(g):
    """같은 거울을 평면 모양에 적용"""
    return affinity.scale(g, 1.0, -1.0, origin=(0.0, YG))


# 웜(로컬 x)
ARM_IN, ARM_OUT = 24.0, 36.0     # 받침 팔 안쪽·바깥 면 |x|
AX_GAP = 0.3                     # 웜 ↔ 팔(축 방향 틈)
XL = -(ARM_IN - AX_GAP)          # 웜 왼끝 면 −23.7
XC = ARM_IN + RW_ROOT            # 오른쪽 45° 원뿔 꼭짓점 31.5: 반지름 ≤ XC − x(팔 안쪽 면에서 뿌리 7.5)
J_R = 3.9                        # 굴대 반지름(Ø7.8 — 덮개 꼬치 구멍 아래 살 2 mm 를 지키는 한도: 옆으로 밀 때 층 사이 응력 12 N/mm² 아래, shaft_stress 검사)
BORE_R = J_R + 0.2               # 팔 홈 반지름(한쪽 0.2)
X_JR0 = XC - J_R                 # 오른 굴대가 원뿔에서 시작하는 자리 27.5
X_LJ = -(ARM_OUT + 0.5)          # 왼 굴대 끝 −36.5

# 받침
PL_T = 6.0                       # 판 두께
STEM_W = 16.0                    # 세로 막대 폭
PL_Y0 = YF - 8.0                 # 판 아래 끝 72
ARM_Y0 = YW - 13.0               # 팔 아래 127
ARM_Z1 = ZW + 11.0               # 팔·덮개 앞면 44(추 팔은 이보다 앞을 지나요)
BAR_Y1 = YW + 7.5                # 두 팔 사이 판 위끝
BAR_X = ARM_IN - 0.3             # 두 팔 사이 판 반폭(덮개와 0.3)
BOSS_R = 6.0                     # K9 꼬치를 감싸는 둥근 기둥(웜기어 뒷면이 이 기둥 끝에 닿아요)
G_BACK_GAP = 0.2                 # 웜기어 뒷면과 기둥 끝 사이
Z_BOSS = ZW - GW / 2 - G_BACK_GAP    # 기둥 끝 28.8
FIX_BOSS_R, FIX_BOSS_Z = 5.5, 11.5   # K11 꼬치를 덮는 돋을(막힌 구멍)
SK_FIX = 15                      # K11 꼬치: 뒤판 6 + 앞 9
FIX_DEPTH = SK_FIX - K.BOARD_T + 0.5

# 덮개(팔 위 반달 홈을 덮음, 2개 같은 모양)
CAP_Y0 = YW                      # 덮개 아랫면은 팔 윗면에 닿음(두 반달 홈이 한 구멍이 되게)
CAP_Y1 = YW + 15.0
CAP_HY = YW + 10.0               # 덮개 꼬치 높이
CAP_X = 30.0                     # 덮개 가운데 |x|(= H4·N4 꼬치)
SK_CAP = 50                      # H4·N4 꼬치: 뒤판 6 + 덮개 44(덮개 꼬치 구멍은 앞뒤로 뚫려 있어 무대를 눕혀 놓고 앞에서 꽂아요)

# 손잡이(웜과 한 몸, 웜 로컬 +x 끝 = 조립해도 오른쪽: 거울 F 는 위아래만 뒤집어요). 추 팔이 닿는 둘레(반지름 55) 밖에 두려고 굵은 목(Ø12)으로 길게 뺐다
NECK_X0 = ARM_OUT + 0.5          # 목 시작(팔 바깥 면에서 0.5) 36.5
NECK_R = 6.0
CR_X0 = 58.5                     # 손잡이 허브 안쪽 면
CR_X1 = CR_X0 + 8.5              # 바깥 면 67
CR_HUB_R = 8.0
CR_ARM_T = 5.0
CR_ARM_W = 12.0
KNOB_R = 18.0                    # 손잡이 꼬치 구멍이 웜 축에서 떨어진 거리
PAD_R = 6.0
KNOB_FLOOR = 2.0
KNOB_LEN = 25
KNOB_X0 = CR_X0 + KNOB_FLOOR     # 손잡이 꼬치 안쪽 끝

# 웜기어 몸
G_RIM_IN = RG_ROOT - 2.5         # 테 안쪽 반지름 25
G_HUB_R = 7.0
G_SPOKES, G_SPOKE_W = 6, 6.0
RING_T = 2.0
GAP_RING = 0.2

# 추 팔 쌓기(뒤판 앞면에서 z): 웜 나사산 앞면(ZW + 12 = 45)과 받침 팔·덮개(44)를 지나려고 팔은 z 47 부터.
#   팔 허브는 앞뒤 0.2 mm 틈 사이에서 기울 수 있고(추 무게중심이 허브보다 앞이라 무게가 팔 아래쪽을 뒤로 밀어요), 그때 주머니가 웜 쪽으로 다가와요 → 웜과 2 mm 띄움(검사 「기울어도」)
AZ0 = 47.0                       # 팔 허브 뒷면
HUB_T = 4.5                      # 허브·팔 두께
AZ1 = AZ0 + HUB_T                # 허브 앞면 51.5
Z_PED1 = AZ0 - 0.2               # 웜기어 앞 받침 끝 46.8(팔 허브와 0.2 띄움)
Z_PIN1 = AZ1 - 0.2               # 핀 끝 51.3
RING_Z0 = AZ1 + GAP_RING         # 멈춤 고리 51.7
SK_G = 65                        # K9 꼬치: 뒤판 6 + 앞 59(고리 앞으로 5.3)
HUB_R = 15.0                     # 팔 허브 반지름
WIN_R0, WIN_R1 = 6.0, 12.0       # 창(핀이 도는 호 모양 구멍)의 안·바깥 반지름
R_PIN0, R_PIN1 = 6.5, 11.5       # 핀 부채꼴의 안·바깥 반지름(창 안에서 0.5 씩 띄움)
R_PIN_MID = (R_PIN0 + R_PIN1) / 2
DELTA = 20.0                     # 핀 반각(도) — 떨어진 추를 받는 핀 뿌리를 굵게(가운데 폭 6.2 mm)
P0 = 90.0                        # 웜기어 로컬에서 핀 가운데 각(바퀴살 위)
WIN_HALF = 90.0 + DELTA + 1.0    # 창 반각(도): 창 전체 = 180° + 2 × 핀 반각 + 2°
PED_W = 12.0                     # 핀 뿌리 받침 폭
PED_R = 14.0                     # 웜기어 앞 받침의 둥근 판 반지름: 팔 허브의 창 바깥 살(반지름 12~15)까지 뒤에서 받쳐 팔이 덜 기울게

# 팔과 추 주머니
ARM_L = 40.0                     # 팔 축에서 동전 주머니 가운데까지(모델 52.5 → 40: 손잡이 둘레 밖으로)
BAR_W = 12.0
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_COIN = 6
POCKET_D = 25.6                  # 주머니 안 지름(동전 24 + 1.6)
POCKET_R = POCKET_D / 2
BLOCK_R = 15.0                   # 주머니 둘레 살 2.2
POCKET_FLOOR = 2.0               # 주머니 바닥 두께
POCKET_H = N_COIN * COIN_T + 0.6 # 주머니 깊이 11.1
BZ_TOP = AZ0 + POCKET_FLOOR + POCKET_H   # 주머니 윗면 60.1
LID_T = 2.5
EAR_D = 18.0                     # 뚜껑 못 자리가 주머니 가운데에서 옆으로 떨어진 거리
EAR_R = 5.0
PIN_LEN = 15                     # 뚜껑 못(꼬치 조각) 길이
PIN_DEEP = 7.5                   # 못이 주머니 몸 속으로 들어가는 깊이
REACH = ARM_L + BLOCK_R          # 추 팔이 도는 가장 먼 반지름 55

# 반지름 방향 놀이 등
# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def x_prism(shape_yz, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def cyl_x(y, z, x0, x1, r, r1=None, seg=64):
    """x 방향 원기둥(r1 을 주면 원뿔대)"""
    m = mf.Manifold.cylinder(x1 - x0, r, r if r1 is None else r1, seg)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def teardrop(cx, cy, r, deg=0.0):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림) — 옆으로 뚫는 구멍을 받침 없이 뽑게"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def cs(poly):
    return K.CM.cross_section(poly)


# ═════════════════ 웜 ═════════════════
def thread_r(u, grow=0.0, tip=RW_TIP):
    """축 단면에서 나사산 가운데로부터 축 방향 u 인 곳의 반지름(사다리꼴). grow = 옆면을 수직으로 키운 양(웜기어 팔 칼)"""
    hr = S_W / 2 + grow / math.cos(A_R)      # 피치 반지름에서 오른쪽 옆면 자리
    hl = S_W / 2 + grow / math.cos(A_L)
    u = (u + P_AX / 2) % P_AX - P_AX / 2

    def one(v):                              # 가운데가 0 인 나사산 하나(두 옆면 아래)
        return min(RW + (hr - v) / math.tan(A_R), RW + (hl + v) / math.tan(A_L))
    r = max(one(u), one(u - P_AX), one(u + P_AX))
    return min(tip, max(RW_ROOT, r))


def worm_section(grow=0.0, tip=RW_TIP, x0=XL, n=240):
    """웜을 x = x0 에서 자른 모양. 왼나사: 나사산 가운데 x = −p·ψ/2π + p/2(θ = 0 에서 맨 아래 나사산 가운데가 x = 0)"""
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = thread_r(x0 - P_AX / 2 + P_AX * psi / (2 * math.pi), grow, tip)
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


def thread_body(grow=0.0, tip=RW_TIP, x0=XL, x1=X_JR0 + 0.01, n=240, deg_per_div=6.0):
    """나사산 몸(왼나사, x0 ~ x1) — 단면을 비틀어 밀어 만듦(웜 로컬). 비틂 = 피치마다 −360°"""
    h = x1 - x0
    twist = -360.0 * h / P_AX
    ndiv = int(math.ceil(abs(twist) / deg_per_div))
    m = mf.Manifold.extrude(cs(worm_section(grow, tip, x0, n)), h, ndiv, twist)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


def right_cone(grow=0.0):
    """오른쪽 45° 원뿔(반지름 ≤ XC + grow − x) — 이보다 바깥은 깎아요"""
    x0 = XL - 1.0
    return cyl_x(0, 0, x0, XC + grow, XC + grow - x0, 0.0, 128)


@lru_cache(None)
def worm_teeth():
    """나사산 + 오른쪽 원뿔 끝(웜 로컬)"""
    return thread_body() ^ right_cone()


def crank_local():
    """손잡이(웜 로컬, 오른쪽 끝). 손잡이 꼬치 구멍은 +y 쪽(θ = 0 일 때 위)"""
    hub = cyl_x(0, 0, CR_X0, CR_X1, CR_HUB_R)
    arm = K.prism(LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48), 0, CR_ARM_T)
    pad = K.prism(circ(PAD_R, 64, KNOB_R, 0), 0, CR_X1 - CR_X0)
    hole = K.prism(K.fit_hole(KNOB_R, 0), -1.0, CR_X1 - CR_X0 - KNOB_FLOOR)
    # 판 좌표 (a, b, h): a = +y, b = −z, h = 바깥 면에서 안쪽(−x) 으로 잰 깊이
    return hub + tf(arm + pad - hole, [[0, 0, -1, CR_X1], [1, 0, 0, 0], [0, -1, 0, 0]])


@lru_cache(None)
def worm_local():
    """웜 + 굴대 둘 + 손잡이(한 몸, 웜 로컬)"""
    m = worm_teeth()
    m = m + cyl_x(0, 0, X_JR0 - 0.5, NECK_X0 + 0.5, J_R)     # 오른 굴대(받침 팔을 지나는 곳)
    m = m + cyl_x(0, 0, NECK_X0, CR_X0 + 0.5, NECK_R)        # 굵은 목: 손잡이를 추 팔이 닿는 둘레 밖으로
    m = m + cyl_x(0, 0, X_LJ, XL + 0.5, J_R)                 # 왼 굴대
    return m + crank_local()


def worm_print():
    """뽑는 자세: 손잡이 바깥 면이 바닥, 웜이 위로 섬(오른쪽 45° 옆면과 원뿔이 아래를 봐요)"""
    return tf(worm_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, CR_X1]])


def worm_asm(theta=0.0, dx=0.0, dy=0.0):
    """조립 자리. theta = 오른쪽에서 보아 반시계(손잡이가 맨 위에서 앞으로 오는 쪽)로 돈 각(도)"""
    return worm_local().rotate((theta, 0, 0)).translate((XW + dx, YW + dy, ZW))


def worm_teeth_asm(theta=0.0, dy=0.0):
    return worm_teeth().rotate((theta, 0, 0)).translate((XW, YW + dy, ZW))


def knob_skewer(theta=0.0, dy=0.0):
    m = cyl_x(KNOB_R, 0, KNOB_X0, KNOB_X0 + KNOB_LEN, K.SKEWER_D / 2, seg=32)
    return m.rotate((theta, 0, 0)).translate((XW, YW + dy, ZW))


# ═════════════════ 웜기어 ═════════════════
def phi_of(theta):
    """웜 각(도) → 웜기어 각(도, 앞에서 보아 반시계 +). 왼나사라 웜 각이 늘면 웜기어는 시계 방향"""
    return -theta / NG


# 웜기어 이 파기(포락): 웜기어는 z 축 둘레로 돌고, 웜이 도는 것은 나사산이 축 방향으로 밀리는 것과 같아서
# 두 움직임 모두 z = 일정한 면을 그대로 둬요. 그래서 z 면마다 「칼 단면을 밀면서 웜기어와 함께 돌린 자취」(평면 합)를
# 구하면 그 면의 이 사이 모양이 정확히 나와요. 면 사이는 반지름마다 옆면 자리를 이어 붙여요.
HOB_DTH = 6.0                    # 웜을 몇 도마다 놓고 파나(웜기어 0.2°, 나사산 0.13 mm)
HOB_TH = 900.0                   # 웜을 ±몇 도 돌려 보나(이 사이 하나가 물림 자리를 다 지나가게)
REACH_X = 19.0                   # 웜기어 이끝 원에 칼이 닿을 수 있는 가로 범위(±17.9)보다 조금 넓게
HOB_Z = sorted({round(s_ * v, 3) for s_ in (-1, 1) for v in [0.25 + 0.5 * k for k in range(6)] + [2.95 + 0.135 * k for k in range(11)]} | {0.0})   # 앞뒤 면 가까이 촘촘히(옆면이 빨리 바뀜)
HOB_T = [(k / 36) ** 1.7 for k in range(37)]   # 이뿌리 → 이끝, 뿌리 쪽을 촘촘히
SPACE_A = 90.0                   # θ = 0 에서 이 사이 하나가 꼭대기(90°)에 있어요
SPACE_HALF = 9.5                 # 이 사이 하나를 보는 각 범위 ±(이 사이가 비대칭이라 한쪽이 7.5° 보다 더 나가요. 이웃 이 사이와는 이 두께만큼 떨어져 있어요)


@lru_cache(None)
def _long_cutter():
    """칼(틈만큼 두꺼운 웜) — 물림 자리보다 긴 나사산만(웜의 두 끝은 물림 자리 밖이라 상관없음: 검사 8)"""
    return thread_body(CLR, RW_TIP + TIP_CLR, -42.0, 42.0, n=360, deg_per_div=4.0)


def _wedge(a_mid, half, r=60.0):
    a0, a1 = math.radians(a_mid - half), math.radians(a_mid + half)
    return Polygon([(0, 0)] + [(r * math.cos(a0 + (a1 - a0) * k / 16), r * math.sin(a0 + (a1 - a0) * k / 16)) for k in range(17)])


@lru_cache(None)
def hob_slice(h):
    """웜기어 로컬 z = h 면에서 칼이 지나간 자리(꼭대기 이 사이 둘레만, 웜기어 좌표 평면 모양)"""
    win = box(-REACH_X, -RW_TIP - 1, REACH_X, -4.0)
    sec = K.D.man_slice(_long_cutter(), h).intersection(box(-42, -RW_TIP - 1, 42, -4.0)).simplify(0.002)   # 웜 로컬 (x, y)
    wedge = _wedge(SPACE_A, SPACE_HALF + 0.5)
    n = int(round(2 * HOB_TH / HOB_DTH))
    out = []
    for i in range(n + 1):
        th = -HOB_TH + HOB_DTH * i
        w = affinity.translate(affinity.rotate(wedge, phi_of(th), origin=(0, 0)), 0, -CD).intersection(win)   # 웜 로컬로 옮긴 쐐기
        if w.is_empty:
            continue
        x0, _, x1, _ = w.bounds
        dx = P_AX * th / 360.0                  # 왼나사: 웜이 θ 돌면 나사산 무늬가 +x 로 p·θ/360 밀려요
        g = affinity.translate(sec.intersection(box(x0 - dx, -RW_TIP - 1, x1 - dx, -4.0)), dx, 0).intersection(w)
        if g.is_empty:
            continue
        out.append(affinity.rotate(affinity.translate(g, 0, CD), -phi_of(th), origin=(0, 0)))
    return unary_union(out)


def _arc_at(cut, r, amid, half=SPACE_HALF, n=1500, merge=0.0):
    """반지름 r 원에서 cut 안에 든 호(가운데에 가장 가까운 것) → (작은 각, 큰 각) 도.
    merge > 0 이면 그 각보다 좁은 틈으로 떨어진 이웃 호를 합쳐요(이뿌리 바닥의 작은 턱을 없앰)"""
    pts = [(r * math.cos(math.radians(amid - half + 2 * half * k / n)), r * math.sin(math.radians(amid - half + 2 * half * k / n))) for k in range(n + 1)]
    seg = LineString(pts).intersection(cut)
    arcs = []
    for gl in getattr(seg, "geoms", [seg]):
        if gl.is_empty or gl.geom_type != "LineString":
            continue
        a = [math.degrees(math.atan2(y, x)) for x, y in (gl.coords[0], gl.coords[-1])]
        arcs.append((min(a), max(a)))
    if not arcs:
        return None
    arcs.sort()
    best = min(range(len(arcs)), key=lambda i: 0 if arcs[i][0] <= amid <= arcs[i][1] else min(abs(arcs[i][0] - amid), abs(arcs[i][1] - amid)))
    a0, a1 = arcs[best]
    for j in range(best + 1, len(arcs)):
        if arcs[j][0] - a1 < merge:
            a1 = arcs[j][1]
    for j in range(best - 1, -1, -1):
        if a0 - arcs[j][1] < merge:
            a0 = arcs[j][0]
    return a0, a1


@lru_cache(None)
def space_profile(h):
    """z = h 면의 이 사이 하나(꼭대기 둘레): 가장 깊은 반지름, [(r, 작은 각, 큰 각)] 이뿌리 → 이끝"""
    cut = hob_slice(h)
    near = cut.intersection(_wedge(SPACE_A, 7.0))
    rmin = min(math.hypot(x, y) for p in K.D.polys(near) for x, y in p.exterior.coords)
    r0 = rmin + 0.03
    out = []
    for t in HOB_T:
        r = r0 + (RG_TIP + 0.05 - r0) * t
        a = _arc_at(cut, r, SPACE_A, merge=1.0 if r < rmin + 1.5 else 0.0)
        out.append((r, a[0], a[1]))
    return rmin, out


@lru_cache(None)
def space_solid():
    """이 사이 하나(웜기어 로컬): z 면마다 옆면 자리를 이어 붙인 입체. 앞뒤 끝은 웜기어 면 밖에서 뾰족하게 닫음"""
    V, rings = [], []
    ro = RG_TIP + 1.5
    for h in HOB_Z:
        _, prof = space_profile(h)
        a0t, a1t = prof[-1][1], prof[-1][2]
        ring = ([(r, a0) for r, a0, _ in prof] + [(ro, a0t - 2.0), (ro, a1t + 2.0)]
                + [(r, a1) for r, _, a1 in reversed(prof)])          # 앞에서 보아 반시계: 오른쪽 옆면 위로 → 바깥 → 왼쪽 옆면 아래로
        idx = []
        for r, a in ring:
            idx.append(len(V))
            V.append((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), h))
        rings.append(idx)
    M = len(rings[0])
    F = []
    for j in range(len(rings) - 1):
        A, B = rings[j], rings[j + 1]
        for i in range(M):
            i2 = (i + 1) % M
            F += [(A[i], A[i2], B[i2]), (A[i], B[i2], B[i])]
    rmid = (RG_ROOT + RG_TIP) / 2
    for idx, z, top in ((rings[0], HOB_Z[0] - 0.7, False), (rings[-1], HOB_Z[-1] + 0.7, True)):
        c = len(V)
        V.append((0.0, rmid, z))
        for i in range(M):
            i2 = (i + 1) % M
            F.append((idx[i], idx[i2], c) if top else (idx[i2], idx[i], c))
    V = np.array(V, dtype=np.float32)
    F = np.array(F, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F[:, ::-1].copy()))
    return m


@lru_cache(None)
def gear_cut():
    """이 사이 30개(웜기어 로컬)"""
    step = 360.0 / NG
    return mf.Manifold.batch_boolean([space_solid().rotate((0, 0, step * k)) for k in range(NG)], mf.OpType.Add)


def ring2d():
    return circ(RG_TIP, 256).difference(circ(G_RIM_IN, 128))


@lru_cache(None)
def gear_teeth():
    """이 테(웜기어 로컬): 둥근 테에서 이 사이 30개를 파냄 — 맞물림 검사에 씀"""
    return K.prism(ring2d(), -GW / 2, GW / 2) - gear_cut()


def gear_web2d():
    spokes = unary_union([LineString([(0, 0), ((G_RIM_IN + 1) * math.cos(2 * math.pi * (k + 0.5) / G_SPOKES),
                                               (G_RIM_IN + 1) * math.sin(2 * math.pi * (k + 0.5) / G_SPOKES))]).buffer(G_SPOKE_W / 2, 16)
                          for k in range(G_SPOKES)])
    return unary_union([spokes, circ(G_HUB_R + 2.0, 64)]).intersection(circ(G_RIM_IN + 0.5, 128)).difference(K.turn_hole())


@lru_cache(None)
def gear_body():
    """웜기어 몸(로컬, 가운데 면 z = 0): 이 테 + 바퀴살 6 + 가운데 허브. 이는 15° 마다 같은 모양이라 180° 돌려도 그대로"""
    return K.prism(unary_union([ring2d(), gear_web2d()]), -GW / 2, GW / 2) - gear_cut()


def pin_sector():
    """핀(앞으로 솟은 조각): 바깥은 반지름 R_PIN1 호, 옆면은 가운데 각 P0 ± DELTA 의 반지름 방향 평면(추 팔의 창 끝 면에 면으로 닿음),
    안쪽은 웜기어 가운데에서 R_PIN0 떨어진 곧은 면 — 오목한 호 모서리가 없어 어디나 볼록한 모양(얇은 조각이 안 생김)"""
    n = 16
    out = [(R_PIN1 * math.cos(math.radians(P0 - DELTA + 2 * DELTA * k / n)), R_PIN1 * math.sin(math.radians(P0 - DELTA + 2 * DELTA * k / n))) for k in range(n + 1)]
    r_in = R_PIN0 / math.cos(math.radians(DELTA))
    inn = [(r_in * math.cos(math.radians(a)), r_in * math.sin(math.radians(a))) for a in (P0 + DELTA, P0 - DELTA)]
    return Polygon(out + inn)


def pedestal2d():
    """핀 밑 받침(웜기어 앞면과 추 팔 사이): 둥근 판(반지름 PED_R, 팔 허브를 뒤에서 받침) + 핀 뿌리를 넓게 — 추가 핀을 칠 때 뿌리가 꺾이지 않게"""
    wide = affinity.rotate(box(R_PIN0 - 1.0, -PED_W / 2, R_PIN1 + 2.0, PED_W / 2), P0, origin=(0, 0))
    return unary_union([circ(PED_R, 128), wide])


@lru_cache(None)
def gear_local():
    """웜기어(로컬, 가운데 면 z = 0, 핀 각 P0): 몸 + 앞쪽 받침 + 핀. 뽑을 때는 뒷면이 바닥"""
    m = gear_body().mirror((0.0, 1.0, 0.0))     # 조립한 모습(웜이 아래)에 맞는 거울 몸
    m = m + K.prism(pedestal2d(), -GW / 2, Z_PED1 - ZW)   # 받침은 웜기어 뒷면부터 채워요(바퀴살 창 위로 허공에 뜨는 곳이 없게)
    m = m + K.prism(pin_sector(), Z_PED1 - ZW - 0.01, Z_PIN1 - ZW)
    return m - K.prism(K.turn_hole(), -GW / 2 - 1.0, Z_PIN1 - ZW + 1.0)


def gear_print():
    """뽑는 자세: 뒷면이 바닥, 핀·받침이 위로"""
    return gear_local().translate((0.0, 0.0, GW / 2))


# ═════════════════ 받침(판 + 두 팔, 한 몸) ═════════════════
def plate2d():
    return unary_union([box(-STEM_W / 2, PL_Y0, STEM_W / 2, ARM_Y0 + 1),
                        box(-ARM_OUT, ARM_Y0, ARM_OUT, YW),
                        box(-BAR_X, YW - 1, BAR_X, BAR_Y1)])


def seat_cone(x_face, sgn, grow=AX_GAP):
    """팔 안쪽 면(x_face)에 판 45° 원뿔 자리(웜 오른쪽 원뿔이 들어가 앉음). sgn = +1 이면 +x 쪽으로 좁아짐"""
    apex = x_face + sgn * (RW_ROOT + grow)
    x0 = x_face - sgn * 0.5
    r0 = RW_ROOT + grow + 0.5
    n = 101                      # 홈 원(192·96 각)과 꼭짓점이 겹치지 않게
    if sgn > 0:
        return cyl_x(YW, ZW, x0, apex, r0, 0.0, n)
    return cyl_x(YW, ZW, apex, x0, 0.0, r0, n)


def groove():
    """팔의 반달 홈: 둥근 구멍 + 앞(+z)쪽이 뾰족한 지붕(뽑을 때 위, 45°). 팔 윗면(y = YW) 위는 열려 있어요.
    지붕 빗변은 반지름 BORE_R − 0.1 원에 닿게 해 둥근 홈을 비스듬히 자르게 함(원뿔 자리 원과 한 점에서 스치지 않게)"""
    rr = BORE_R - 0.1
    k = rr * math.sqrt(0.5)
    roof = Polygon([(-k, k), (0, rr * math.sqrt(2)), (k, k)])
    shape = unary_union([Point(0, 0).buffer(BORE_R / math.cos(math.pi / 192), 48), affinity.translate(roof, 0, 0)])
    return x_prism(affinity.translate(shape, YW, ZW), -ARM_OUT - 1, ARM_OUT + 1)


@lru_cache(None)
def bracket_asm():
    """조립 자리 그대로. 뽑는 자세도 같음(뒤판에 닿는 면 z = 0 이 바닥, 팔이 위로 섬)"""
    m = K.prism(plate2d(), 0.0, PL_T)
    for sx in (-1, 1):
        m = m + bx(min(sx * ARM_IN, sx * ARM_OUT), max(sx * ARM_IN, sx * ARM_OUT), ARM_Y0, YW, 0.0, ARM_Z1)
    m = m + cyl_z(XG, YG, PL_T - 0.01, Z_BOSS, BOSS_R, 64) + cyl_z(XF, YF, PL_T - 0.01, FIX_BOSS_Z, FIX_BOSS_R, 64)
    m = m - cyl_z(XG, YG, -1.0, Z_BOSS + 1.0, K.FIT_D / 2) - cyl_z(XF, YF, -1.0, FIX_DEPTH, K.FIT_D / 2)
    m = m - groove() - seat_cone(ARM_IN, +1)
    return m


def bracket_print():
    return bracket_asm().translate((0.0, -(PL_Y0 + YW) / 2, 0.0))


# ═════════════════ 덮개(2개 같은 모양) ═════════════════
@lru_cache(None)
def cap_asm(sx=1):
    """오른쪽(sx = 1)·왼쪽(−1) 덮개. 가운데 면 x = ±30 에 대해 좌우가 같아서 왼쪽은 옮기기만 해요"""
    m = bx(CAP_X - (ARM_OUT - ARM_IN) / 2, CAP_X + (ARM_OUT - ARM_IN) / 2, CAP_Y0, CAP_Y1, 0.0, ARM_Z1)
    m = m - cyl_x(YW, ZW, ARM_IN - 1, ARM_OUT + 1, BORE_R / math.cos(math.pi / 96), seg=96)   # 다각형이 원 바깥에 닿게
    m = m - seat_cone(ARM_IN, +1) - seat_cone(ARM_OUT, -1)
    m = m - K.prism(teardrop(CAP_X, CAP_HY, K.FIT_D / 2, 180.0), -1.0, ARM_Z1 + 1.0)   # 꼬치 구멍(앞뒤로 뚫림: 앞에서 꽂아요), 뽑을 때 위(−y)가 뾰족
    return m if sx > 0 else m.translate((-2 * CAP_X, 0, 0))


def cap_print():
    """뽑는 자세: 덮개 윗면(y = 135)이 바닥, 반달 홈이 위를 봐요"""
    return tf(cap_asm(1), [[1, 0, 0, -CAP_X], [0, 0, 1, 0], [0, -1, 0, CAP_Y1]])



# ═════════════════ 조립한 모습 입체(웜이 아래) ═════════════════
def f_worm(theta=0.0, dx=0.0, dy=0.0):
    return F(worm_asm(theta, dx, dy))


def f_worm_teeth(theta=0.0):
    return F(worm_teeth_asm(theta))


def f_knob(theta=0.0):
    return F(knob_skewer(theta))


@lru_cache(None)
def f_bracket():
    return F(bracket_asm())


@lru_cache(None)
def f_cap(sx=1):
    """sx = +1 이면 조립한 모습에서 오른쪽(N4) 덮개"""
    return F(cap_asm(-sx))


def f_gear(phi=0.0):
    """웜기어(핀 포함). phi = 앞에서 보아 반시계로 돈 각(도). 웜 각 θ(밑그림 틀 기준)와는 phi = −phi_of(θ) = θ / 잇수"""
    return gear_local().rotate((0, 0, phi)).translate((XG, YG, ZW))


def f_phi(theta):
    return -phi_of(theta)


def gear_teeth_asm(phi=0.0, dy=0.0, dz=0.0):
    """밑그림 틀의 웜기어 이 테(맞물림 검사용)"""
    return gear_teeth().rotate((0, 0, phi)).translate((XG, YG + dy, ZW + dz))


def gear_base_asm(phi=0.0):
    """밑그림 틀의 웜기어 몸(웜을 얹는 순서 검사용)"""
    return gear_body().rotate((0, 0, phi)).translate((XG, YG, ZW))


# ═════════════════ 추 팔 ═════════════════
def hub_shape():
    return unary_union([circ(HUB_R, 96), LineString([(0, 0), (ARM_L, 0)]).buffer(BAR_W / 2, 32)])


def window_shape():
    """허브의 창(호 모양 구멍): 안 반지름 WIN_R0, 바깥 WIN_R1, 팔 방향(+x)을 가운데로 ±WIN_HALF"""
    n = 64
    pts = [(0.0, 0.0)] + [(40.0 * math.cos(math.radians(-WIN_HALF + 2 * WIN_HALF * k / n)), 40.0 * math.sin(math.radians(-WIN_HALF + 2 * WIN_HALF * k / n))) for k in range(n + 1)]
    return circ(WIN_R1, 192).difference(circ(WIN_R0, 192)).intersection(Polygon(pts))


def block_shape():
    """동전 주머니 몸(뚜껑도 같은 모양): 둥근 몸 + 옆으로 못 자리 둘"""
    return unary_union([circ(BLOCK_R, 128, ARM_L, 0)] + [circ(EAR_R, 64, ARM_L, s * EAR_D) for s in (-1, 1)])


@lru_cache(None)
def arm_local():
    """추 팔(로컬: 원점 = 팔 축, +x = 주머니 쪽, z 는 뒤판 앞면에서 잰 값 그대로)"""
    plate = K.prism(hub_shape().difference(window_shape()).difference(K.turn_hole()), AZ0, AZ1)
    block = K.prism(block_shape(), AZ0, BZ_TOP)
    m = plate + block
    m = m - cyl_z(ARM_L, 0.0, AZ0 + POCKET_FLOOR, BZ_TOP + 1.0, POCKET_R, 96)
    for s in (-1, 1):
        m = m - cyl_z(ARM_L, s * EAR_D, BZ_TOP - PIN_DEEP, BZ_TOP + 1.0, K.FIT_D / 2, 48)
    return m


@lru_cache(None)
def lid_local():
    shape = block_shape()
    for s in (-1, 1):
        shape = shape.difference(Point(ARM_L, s * EAR_D).buffer(K.FIT_D / 2, 48))
    return K.prism(shape, BZ_TOP, BZ_TOP + LID_T)


def pin_local(s):
    return cyl_z(ARM_L, s * EAR_D, BZ_TOP - PIN_DEEP, BZ_TOP - PIN_DEEP + PIN_LEN, K.SKEWER_D / 2, 32)


def coins_local():
    return cyl_z(ARM_L, 0.0, AZ0 + POCKET_FLOOR, AZ0 + POCKET_FLOOR + N_COIN * COIN_T, COIN_D / 2, 96)


def at_arm(m, A):
    """로컬 → 조립(팔 방향이 +x 에서 A 도, 반시계)"""
    return m.rotate((0, 0, A)).translate((XG, YG, 0.0))


def arm_asm(A=-90.0):
    return at_arm(arm_local(), A)


def lid_asm(A=-90.0):
    return at_arm(lid_local(), A)


def pins_asm(A=-90.0):
    return at_arm(pin_local(-1) + pin_local(1), A)


def coins_asm(A=-90.0):
    return at_arm(coins_local(), A)


def arm_print():
    """뽑는 자세: 뒷면이 바닥, 주머니가 위로 열려요"""
    return arm_local().translate((0.0, 0.0, -AZ0))


def lid_print():
    return lid_local().translate((0.0, 0.0, -BZ_TOP))


def worm_print_f():
    return worm_print().mirror((0.0, 1.0, 0.0))


def bracket_print_f():
    return bracket_print().mirror((0.0, 1.0, 0.0))


def cap_print_f():
    return cap_print().mirror((0.0, 1.0, 0.0))


# ═════════════════ 꼬치·고리·무대 ═════════════════
def skewer_z(x, y, length, z_end=None):
    z1 = (length - K.BOARD_T) if z_end is None else z_end
    return cyl_z(x, y, z1 - length, z1, K.SKEWER_D / 2, 32)


def skewer_G():
    return skewer_z(XG, YG, SK_G)


def skewer_fix():
    return skewer_z(_xf, _yf, SK_FIX)


def skewer_cap(sx):
    return skewer_z(sx * CAP_X, 2 * YG - CAP_HY, SK_CAP)


def ring_G():
    return cyl_z(XG, YG, RING_Z0, RING_Z0 + RING_T, K.RING_OD / 2) - cyl_z(XG, YG, RING_Z0 - 1, RING_Z0 + RING_T + 1, K.RING_D / 2)


@lru_cache(None)
def statics():
    holes = [K.hole(h) for h in (HOLE_G, HOLE_FIX) + HOLE_CAP]
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for x, y in holes:
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    return dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=f_bracket(), capR=f_cap(1), capL=f_cap(-1),
                skG=skewer_G(), skF=skewer_fix(), skR=skewer_cap(1), skL=skewer_cap(-1), ring=ring_G())


def movers(theta):
    """웜 각 theta(밑그림 틀 기준, 도)일 때 웜·손잡이 꼬치·웜기어(핀 포함)"""
    return dict(worm=f_worm(theta), knob=f_knob(theta), gear=f_gear(f_phi(theta)))


def theta_of_phi(phi):
    """웜기어를 phi(도, 반시계) 돌리는 웜 각(밑그림 틀 기준)"""
    return NG * phi


# ═════════════════ 팔의 자세(핀 각 P 와 팔 방향 A 사이) ═════════════════
def pin_angle(phi):
    return P0 + phi


def push_angle(A):
    """팔 방향 A 일 때 핀이 창 끝(반시계 쪽)을 밀고 있는 핀 가운데 각"""
    return A + WIN_HALF - DELTA


def stop_angle(A):
    """팔 방향 A 일 때 핀이 창의 반대 끝(시계 쪽)에 닿아 있는 핀 가운데 각"""
    return A - WIN_HALF + DELTA


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="066-gear.stl", label="웜기어(이 24개) + 핀(앞으로 솟은 기둥)", count=1, make=gear_print,
         pose="뒷면(꼬치 구멍이 뚫린 평평한 면)을 바닥에 놓고 핀 기둥이 위로 서게 뽑아요. 서포트 필요 없음. 이가 작으니 층 높이를 0.12~0.16 mm 로 얇게 해요"),
    dict(file="066-arm.stl", label="추 팔(가운데 허브의 창 + 끝의 동전 주머니, 한 몸)", count=1, make=arm_print,
         pose="뒷면(평평한 면)을 바닥에 놓고 동전 주머니가 위로 열리게 뽑아요. 서포트 필요 없음"),
    dict(file="066-lid.stl", label="동전 주머니 뚜껑", count=1, make=lid_print,
         pose="넓은 면을 바닥에 눕혀 뽑아요. 서포트 필요 없음"),
    dict(file="066-worm.stl", label="웜 + 손잡이(한 몸, 양 끝 굴대 지름 7.8 mm)", count=1, make=worm_print_f,
         pose="손잡이 바깥 면을 바닥에 놓고 웜을 똑바로 세워 뽑아요. 나사산의 아래를 보는 옆면이 45° 라 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. 높이 약 104 mm 로 가늘고 기니 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요"),
    dict(file="066-bracket.stl", label="받침(뒤판에 붙는 판 + 반달 홈 팔 둘, 한 몸)", count=1, make=bracket_print_f,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 두 팔과 둥근 기둥이 위로 서게 뽑아요. 반달 홈은 위가 뾰족한 눈물 모양이라 서포트 필요 없음"),
    dict(file="066-cap.stl", label="덮개(반달 홈을 덮음, 2개 같은 모양)", count=2, make=cap_print_f,
         pose="덮개 윗면을 바닥에 놓고 반달 홈이 위를 보게 뽑아요. 꼬치 구멍은 위가 뾰족한 눈물 모양이라 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_G, count=1, use=f"웜기어·추 팔 축(뒤판의 {HOLE_G} 구멍에서 받침 판·기둥, 웜기어, 추 팔, 앞 멈춤 고리 순으로 끼움)", at=[HOLE_G]),
    dict(len=SK_FIX, count=1, use=f"받침 고정(뒤판의 {HOLE_FIX} 구멍에서 받침 판의 볼록한 기둥 속까지)", at=[HOLE_FIX]),
    dict(len=SK_CAP, count=2, use=f"덮개 고정(뒤판의 {HOLE_CAP[0]}·{HOLE_CAP[1]} 구멍에서 덮개 속까지)", at=list(HOLE_CAP)),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂음)", at=[]),
    dict(len=PIN_LEN, count=2, use="동전 주머니 뚜껑 못(뚜껑 구멍을 지나 주머니 몸 구멍에 박음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = [("100원 동전(지름 24 mm, 무게 5.42 g)", f"{N_COIN}개")]

GUIDE = dict(
    principle="웜(나사처럼 생긴 기어)을 천천히 돌리면 웜기어가 아주 천천히(웜 24바퀴에 웜기어 1바퀴) 쉬지 않고 돌아요. 웜기어 앞에는 핀(작은 기둥)이 솟아 있어요. "
              "추 달린 팔은 웜기어와 같은 꼬치에 헐겁게 끼워져 있어서 웜기어와 따로 돌 수 있고, 팔 가운데 판에는 반원(180°)보다 넓은 호 모양 구멍(창)이 있어요. 핀은 이 창 안을 돌다가 창의 끝을 밀어 팔을 들어 올려요. "
              "팔이 맨 위를 넘어가는 순간 동전 추의 무게로 팔이 핀보다 먼저 툭 떨어져 맨 아래에 매달려요. 핀이 반 바퀴쯤 돌아 창의 반대쪽 끝을 다시 밀 때까지 팔은 쉬어요. "
              "웜은 나사산이 아주 눕게 감겨 있어서 팔의 무게가 웜기어를 거꾸로 돌리려 해도 웜은 꼼짝하지 않아요(스스로 잠김). "
              "비슷한 장치인 064 번(웜과 캠)은 스프링과 캠으로 튀게 하지만, 이 번호는 긴 팔 끝에 매단 추를 써요. 067 번은 팔 없이 반달 모양 추(텀블러) 자체가 넘어가요.",
    steps=[
        f"꼬치를 잘라요. {SK_G} mm 1개, {SK_FIX} mm 1개, {SK_CAP} mm 2개, {KNOB_LEN} mm 1개, {PIN_LEN} mm 2개. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고 판의 꼬치 구멍을 조립 그림의 {HOLE_G}·{HOLE_FIX} 구멍에 맞춰요. 받침의 반달 홈 팔 둘이 아래쪽에 와요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 끝까지, "
        f"{SK_G} mm 꼬치를 뒤에서 {HOLE_G} 로 밀어 받침의 둥근 기둥을 지나게 해요. 두 꼬치 뒤끝은 뒤판 뒷면과 같게 해요.",
        f"웜기어를 핀 기둥이 앞으로 오게 {HOLE_G} 꼬치에 끼워 받침의 둥근 기둥 끝에 닿게 해요.",
        "받침 팔의 반달 홈은 아래쪽이 열려 있어서, 세운 무대에서는 덮개를 대기 전에 웜이 아래로 빠져요. 그래서 무대를 뒤로 눕혀(뒤판 뒷면이 책상 쪽, 바닥판 쪽이 조금 들려요) 놓고 해요. "
        "웜을 손잡이가 오른쪽에 오게 들고 바닥판 쪽에서 뒤판을 따라 밀어 넣어, 양 끝의 굴대(웜 양 끝에 달린 가는 막대 부분)를 두 팔의 반달 홈에 넣어요. 나사산이 웜기어 이 사이에 들어가야 해요(안 들어가면 손잡이를 조금 돌려요). "
        "오른쪽 원뿔이 오른팔의 원뿔 자리에 앉아요. 누운 무대에서는 웜이 홈 안에 얹혀 있어요.",
        f"무대를 눕힌 채 덮개 두 개를 반달 홈이 웜 굴대를 감싸게 두 팔의 바닥판 쪽에 붙여 대요. {SK_CAP} mm 꼬치를 앞에서 덮개의 구멍에 꽂아 뒤판의 {HOLE_CAP[0]}·{HOLE_CAP[1]} 구멍까지 눌러 넣어요. "
        "꼬치 앞끝이 덮개 앞면과 같아지면 돼요. 이제 덮개가 웜을 받쳐 주니 무대를 다시 세워요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아 손잡이로 써요.",
        f"추 팔을 주머니가 아래로 오게 들고, 가운데 구멍을 {HOLE_G} 꼬치에 끼워요. 웜기어의 핀 기둥이 팔 허브의 창 안으로 들어가요. 앞에서 2 mm 멈춤 고리를 끼워 팔이 앞으로 빠지지 않게 해요.",
        f"100원 동전 {N_COIN}개를 쌓아 주머니에 넣고 뚜껑을 덮어요. {PIN_LEN} mm 꼬치 두 개를 뚜껑 구멍으로 더 안 들어갈 때까지 눌러 박아요. 그러면 꼬치 끝이 뚜껑 위로 5 mm 나와요.",
        "손잡이를 오른쪽에서 보아 시계 방향(손잡이 꼬치가 맨 아래를 지날 때 앞쪽, 곧 뒤판의 반대쪽으로 나오는 쪽)으로 천천히 돌려요. 웜기어가 앞에서 보아 반시계로 돌고, 팔이 오른쪽으로 올라가다가 꼭대기를 넘는 순간 툭 떨어져요.",
    ],
    ask=[
        "손잡이를 몇 바퀴 돌려야 추가 한 번 떨어질까요? 한 번 올라갔다 떨어질 때까지 웜기어는 몇 바퀴 돌까요?",
        "동전을 3개로 줄이면 팔이 떨어지는 때는 어떻게 달라질까요? 팔이 꼭대기를 넘는 곳은 무엇이 정할까요?",
    ],
    simplify=[
        f"모델의 「반쯤 잘린 속 빈 축」은 팔 가운데 판의 호 모양 창으로 바꿨어요. 핀이 창 안을 헐겁게 돌다가 끝을 미는 것은 같고, 창은 반원(180°)보다 넓어서({2 * WIN_HALF:g}°) 팔이 맨 위에서 맨 아래까지 떨어져도 핀에 걸리지 않아요. 책 그림에는 핀과 창이 그려져 있지 않아요. 이 부분은 064 번(웜과 캠)의 핀과 반달 고리 방식을 가져와 만들었어요.",
        f"추 주머니는 공 대신 100원 동전 {N_COIN}개를 넣는 주머니(뚜껑과 꼬치 못 2개로 닫음)예요. 팔 길이는 모델의 52.5 mm 에서 {ARM_L:g} mm(주머니 가운데까지)로 줄였어요. 팔이 도는 가장 큰 반지름이 {REACH:g} mm 라서 손잡이를 이 둘레 밖으로 뺐어요.",
        f"웜기어 축을 모델의 자리(바닥에서 87.5 mm)에서 구멍 {HOLE_G}(100 mm)로 12.5 mm 올렸어요. 추가 맨 아래에 매달려도 바닥판에 닿지 않게 하려고요. 웜 축은 웜기어 축보다 {CD:g} mm 아래예요.",
        f"웜을 모델보다 굵게 했어요(웜 가운데에서 웜기어 이와 맞물리는 곳까지의 거리를 6 mm 에서 {RW:g} mm 로). 가운데에 굴대(지름 7.8 mm)를 달 자리가 생기고 스스로 잠김이 확실해져요. 웜기어의 이 수(24개)와 이 크기는 모델과 같아요.",
        f"웜 축과 웜기어 가운데 면을 뒤판 앞면에서 {ZW:g} mm 앞(모델은 25 mm)으로 옮겼어요. 옆에서 도는 손잡이 꼬치가 뒤판에서 12 mm 이상 떨어지게 하려고요. 추 팔은 웜 나사산 앞({ZW + RW_TIP:g} mm)을 지나도록 뒤판에서 {AZ0:g} mm 앞에서 돌아요.",
        "모델은 축을 받치는 블록이 두 개지만, 여기서는 받침 하나가 웜기어 꼬치와 웜 굴대를 함께 잡아 두 축 사이 거리를 지켜요. 모델에는 손잡이가 없어서 웜 오른쪽 끝에 굵은 목을 길게 내고 손잡이를 한 몸으로 달았어요. "
        "웜을 아래(바닥판 쪽)에서 넣을 수 있게 팔 구멍을 아래가 열린 반달 홈으로 하고 덮개로 덮었어요. 덮개 꼬치 구멍은 앞뒤로 뚫어 무대를 눕힌 채 앞에서 꽂게 했어요.",
        "팔이 떨어질 때 받는 곳은 핀 기둥(옆면이 창 끝 면에 면으로 닿는 부채꼴)이에요. 핀 뿌리는 둥근 받침과 이어 두껍게 했어요. 떨어지면서 쿵 소리가 나요. "
        "둥근 받침은 팔 가운데 판을 뒤에서 받쳐서, 추 무게에 팔이 기울어도 주머니가 웜에 닿지 않아요.",
    ],
    note="웜기어·팔·뚜껑·받침·덮개는 넓은 면을 바닥에 놓고, 웜은 세워서 모두 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑아요. 웜기어 이는 작으니 층 높이를 0.12~0.16 mm 로 얇게, 벽은 3겹(바깥 테두리 3줄) 이상으로 권해요. "
         "웜은 높이가 약 104 mm 로 가늘어서 브림을 켜고, 바깥 벽을 천천히 뽑으면 나사산이 깨끗해요. 웜·웜기어·팔 구멍이 뻑뻑하면 꼬치에 연필심 가루를 조금 묻혀요. "
         "덮개는 꼬치에 꼭 끼어야 웜이 아래로 처지지 않아요. 뚜껑 못(15 mm 꼬치)은 손으로 눌러 박고, 동전을 바꿀 때는 뚜껑 위로 나온 5 mm 를 잡고 뽑아요. 손잡이는 돌리기만 하고 옆으로 밀지 않아요.",
)

PLA = 1.24
FILL = 0.60                      # 채움 20%·벽 3겹 → 꽉 찬 것의 약 60%
BAMBOO = 0.6
MU = 0.40                        # 출력한 PLA 와 대나무 꼬치 사이 마찰 계수(0.2~0.4 중 가장 큰 쪽: 팔이 안 떨어지는 쪽으로 가장 불리하게)
G = 9810.0                       # mm/s²


# ═════════════════ 검사 도우미 ═════════════════
def mesh_overlap(theta, dphi=0.0, wdy=0.0, gdy=0.0, gdz=0.0):
    """웜 θ, 웜기어는 제자리(φ(θ))에서 dphi 만큼 더 돌렸을 때 이끼리 겹친 부피(mm³) — 밑그림 틀"""
    return vol(gear_teeth_asm(phi_of(theta) + dphi, gdy, gdz) ^ worm_teeth_asm(theta, wdy))


def free_side(theta, sgn, lim=2.0, it=9, **kw):
    """웜을 잡고 웜기어만 sgn 쪽으로 돌려 이가 닿기까지의 각(도). lim 까지 안 닿으면 None(안 물림)"""
    if mesh_overlap(theta, sgn * lim, **kw) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if mesh_overlap(theta, sgn * mid, **kw) < 1e-4:
            lo = mid
        else:
            hi = mid
    return lo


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


def _bore_measure(sx=1):
    """팔(받침)과 덮개를 함께 x = ±30 에서 잘라 굴대 구멍을 잰다 → (가운데 y, 가운데 z, 위아래 지름) — 밑그림 틀"""
    m = bracket_asm() + cap_asm(sx)
    cut = tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -sx * CAP_X]])     # (y, z, x − 30)
    sec = K.D.man_slice(cut, 0.0)
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(YW, ZW)))
    y0, z0, y1, z1 = h.bounds
    return (y0 + y1) / 2, z0 + (y1 - y0) / 2, y1 - y0, h


def _count_arcs(geom, r, n=7200):
    ring = LineString([(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n + 1)])
    seg = ring.intersection(geom)
    return len([g for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.05])


def _tip_widths():
    """웜기어 이끝(반지름 RG_TIP − 0.05) 두께(mm): 이 폭 여러 면에서 가장 얇은 것, 웜 이끝 두께(축 단면)"""
    gw = []
    for h in (-GW / 2 + 0.2, -2.0, 0.0, 2.0, GW / 2 - 0.2):
        sec = K.D.man_slice(gear_teeth(), h)
        r = RG_TIP - 0.05
        ring = LineString([(r * math.cos(math.radians(45 + 90 * k / 3000)), r * math.sin(math.radians(45 + 90 * k / 3000))) for k in range(3001)])   # 이 사이 가운데(45°·135°)에서 끊음
        seg = ring.intersection(sec)
        gw += [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.01 and 0.1 < g.length < 5]
    w = worm_teeth()
    m = tf(w, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])     # 축 단면(위쪽)
    sec = K.D.man_slice(m, 0.0)
    seg = LineString([(-15, RW_TIP - 0.05), (15, RW_TIP - 0.05)]).intersection(sec)
    ww = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty]
    seg = LineString([(-15, RW_ROOT + 0.05), (15, RW_ROOT + 0.05)]).difference(sec)
    land = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length < 5]
    return min(gw), max(gw), min(ww), min(land)


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def mass_print(m):
    return vol(m) / 1000.0 * PLA * FILL


@lru_cache(None)
def arm_dynamics():
    """추 팔 전체(팔 + 뚜껑 + 못 2개 + 동전 N개)를 실제 입체에서 잰 값 — 로컬 틀(원점 = 팔 축, +x = 주머니 쪽).
    질량(g), 무게중심 (cx, cy)(mm), 축에 대한 관성모멘트(g·mm²)"""
    items = []
    for m, rho in ((arm_local(), PLA * FILL), (lid_local(), PLA * FILL), (pin_local(-1), BAMBOO), (pin_local(1), BAMBOO)):
        tm = K.to_mesh(m)
        mass = float(tm.volume) / 1000.0 * rho
        cen = np.asarray(tm.center_mass)
        izz = float(tm.moment_inertia[2][2]) / float(tm.volume) * mass          # 무게중심 둘레 → 아래에서 축 둘레로 옮겨요
        items.append((mass, cen[0], cen[1], izz))
    mc = N_COIN * COIN_G
    items.append((mc, ARM_L, 0.0, mc * COIN_D ** 2 / 8))       # 쌓은 동전 = 속이 찬 원기둥(축은 z)
    M = sum(i[0] for i in items)
    cx = sum(i[0] * i[1] for i in items) / M
    cy = sum(i[0] * i[2] for i in items) / M
    I = sum(i[3] + i[0] * (i[1] ** 2 + i[2] ** 2) for i in items)
    return dict(M=M, cx=cx, cy=cy, I=I, d=math.hypot(cx, cy), psi=math.degrees(math.atan2(cy, cx)), coins=mc,
                printed=sum(i[0] for i in items[:2]), pins=items[2][0] + items[3][0])


def fall_sim(eps_deg=2.0, mu=MU):
    """꼭대기를 eps 넘은 팔이 맨 아래까지 떨어지는 시간(s)과 맨 아래에서의 각속도(rad/s). 마찰(축 구멍 둘레) 포함, 핀·창은 안 닿는 것으로 봐요"""
    a = arm_dynamics()
    M, d, I = a["M"] / 1000.0, a["d"] / 1000.0, a["I"] * 1e-9          # kg, m, kg·m²
    r = K.TURN_D / 2000.0
    b, w, t, dt = math.pi - math.radians(eps_deg), 0.0, 0.0, 1e-4        # b = 무게중심이 맨 아래에서 반시계로 잰 각
    while b > 0.0 and t < 5.0:
        torque = -M * 9.81 * d * math.sin(b) + (mu * M * 9.81 * r if w > 0 else 0.0)
        w += torque / I * dt
        b += w * dt
        t += dt
    return t, abs(w)


# ═════════════════ 검사 ═════════════════
# ═════════════════ 손잡이를 옆으로 밀 때 굴대 층 사이 응력 ═════════════════
PUSH_N = 10.0                    # 학생이 손잡이를 옆(굴대에 수직)으로 미는 힘(N) — 돌리기만 하라고 하지만 실수로 밀 수 있어요
SHAFT_SIGMA_MAX = 12.0           # 층 사이 견딤(약 20 N/mm²)의 6할 아래만 허용
HUB_X0 = NECK_X0


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 mm³"""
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


def shaft_stress():
    """손잡이 꼬치 끝(손이 닿는 가장 먼 곳)을 옆으로 PUSH_N 밀 때, 받침 팔 바깥 면에서 손잡이 몸까지 드러난 굴대를
    0.1 mm 마다 실제 입체에서 잘라 굽힘 응력(층이 굴대를 가로지르므로 층 사이 응력)을 재서 가장 큰 곳. 단위 N/mm²"""
    tip = KNOB_X0 + KNOB_LEN
    W = worm_local()
    best = None
    x = ARM_OUT
    while x <= HUB_X0 - 0.05 + 1e-9:
        s = K.D.man_slice(tf(W, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x]]), 0.0)
        z = _modulus(s)
        sig = PUSH_N * (tip - x) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, x=x, d=s.bounds[2] - s.bounds[0], arm=tip - x, M=PUSH_N * (tip - x), Z=z)
        x += 0.1
    return best


def check():
    rows = []
    # 1 축 자리
    yc, zc, d, _ = _bore_measure(1)
    ycl, zcl, dl, _ = _bore_measure(-1)
    holes = (HOLE_G, HOLE_FIX) + HOLE_CAP
    ok_holes = all(K.name_of(*K.hole(h)) == h for h in holes) and K.hole(HOLE_CAP[1]) == (CAP_X, 2 * YG - CAP_HY) and K.hole(HOLE_CAP[0]) == (-CAP_X, 2 * YG - CAP_HY)
    rows.append(K.row("축 자리: 웜기어 축은 뒤판 구멍, 웜 축은 받침 홈 + 덮개가 만든 구멍(잘라서 잼)",
                      ok_holes and abs(yc - YW) < 0.05 and abs(zc - ZW) < 0.05 and abs(d - 2 * BORE_R) < 0.06 and abs(ycl - yc) < 1e-6 and abs(zcl - zc) < 1e-6,
                      f"웜기어·추 팔 축 {HOLE_G}, 받침 고정 {HOLE_FIX}, 덮개 {HOLE_CAP[0]}·{HOLE_CAP[1]}. 두 팔에서 잰 굴대 구멍 가운데: {HOLE_G} 보다 {YG - (2 * YG - yc):.2f} mm 아래, 뒤판에서 {zc:.2f} mm 앞, "
                      f"위아래 {d:.2f} mm(굴대 지름 {2 * J_R:g} mm + 틈). 두 축 사이 {yc - YG:.2f} mm(설계 {CD:g} = 웜기어 {RG:g} + 웜 {RW:g}, 가운데에서 맞물리는 곳까지), 두 축은 직각(웜은 옆으로, 웜기어는 앞뒤로 누운 축)"))
    # 2 속도 비
    n_teeth = _count_arcs(K.D.man_slice(gear_teeth(), 0.0), RG_TIP - 0.1)
    top = K.D.man_slice(tf(_long_cutter(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    crossings = len([g for g in getattr(LineString([(-5 * P_AX, RW), (5 * P_AX, RW)]).intersection(top), "geoms", []) if g.length > 0.1])
    starts = round(crossings / 10)
    ths = [22.5 * k for k in range(17)]
    sides = [(free_side(t, +1), free_side(t, -1)) for t in ths]
    engaged = all(a is not None and b is not None for a, b in sides)
    mids = [phi_of(t) + (a - b) / 2 for t, (a, b) in zip(ths, sides)] if engaged else [0.0]
    turn = mids[-1] - mids[0] if engaged else 0.0
    dev = max(abs(m - phi_of(t) - (mids[0] - phi_of(0))) for t, m in zip(ths, mids)) if engaged else 9
    # 조립한 모습(거울)에서 웜기어가 도는 방향을 거울 입체끼리 직접 잰다: 웜 θ → 웜기어 +θ/24(반시계)가 겹치지 않고, 반대로 돌린 자세는 겹쳐야 한다
    g_ok = vol(f_worm_teeth(37.0) ^ (gear_teeth().mirror((0, 1, 0)).rotate((0, 0, 37.0 / NG)).translate((XG, YG, ZW))))
    g_bad = vol(f_worm_teeth(37.0) ^ (gear_teeth().mirror((0, 1, 0)).rotate((0, 0, -37.0 / NG)).translate((XG, YG, ZW))))
    rows.append(K.row("속도 비: 웜 24바퀴 = 웜기어 1바퀴(24 : 1), 웜기어는 앞에서 보아 반시계", n_teeth == NG and starts == 1 and engaged and abs(turn + 360.0 / NG) < 0.02 and dev < 0.05 and g_ok < 1e-4 and g_bad > 1.0,
                      f"웜기어 이 {n_teeth}개(잘라서 셈), 웜 나사산 {starts}줄(10 피치에 {crossings}번). 웜을 22.5° 씩 한 바퀴(17곳) 돌리며 웜기어가 실제로 노는 범위의 가운데를 재면 "
                      f"웜 1바퀴에 웜기어가 {abs(turn):.3f}° 돌아요(이 하나 = {360 / NG:g}°). 24 : 1 직선에서 벗어난 것 최대 {dev:.3f}°. "
                      f"조립한 모습의 거울 입체에서 웜을 시계 방향(오른쪽에서 보아)으로 37° 돌린 자세와 웜기어를 반시계로 {37.0 / NG:.2f}° 돌린 자세는 겹침 {g_ok:.5f} mm³, 반대 방향으로 놓으면 겹침 {g_bad:.1f} mm³"))
    # 3 한 바퀴 내내 겹치지 않고 물림
    plays = [a + b for a, b in sides] if engaged else [0]
    gaps = []
    worst = 0.0
    for k in range(24):
        th = 15.0 * k + 3.0
        a, b = gear_teeth_asm(phi_of(th)), worm_teeth_asm(th)
        worst = max(worst, vol(a ^ b))
        gaps.append(a.min_gap(b, 2.0))
    lin = [math.radians(p) * RG for p in plays]
    rows.append(K.row("웜 한 바퀴 내내 겹치지 않고 늘 물림(이 사이 틈 한쪽 0.2~0.3 mm)",
                      worst < 1e-4 and 0.2 <= min(gaps) and max(gaps) <= 0.3 and engaged and max(plays) < 2.0,
                      f"24곳에서 잰 겹친 부피 최대 {worst:.5f} mm³, 이 옆면 사이 가장 가까운 틈 {min(gaps):.3f}~{max(gaps):.3f} mm(설계 {CLR:g}). "
                      f"웜을 잡고 웜기어를 돌려 보면 {min(plays):.2f}~{max(plays):.2f}° 만 놀아요(이가 맞물리는 원에서 {min(lin):.2f}~{max(lin):.2f} mm) — 17곳 모두 양쪽 이가 닿아 늘 물려 있어요"))
    # 4 밀린 자세
    cases = [(-0.2, -0.2, 0.0, "웜·웜기어 둘 다 무게로 내려앉음"), (0.2, -0.2, 0.0, "웜이 덮개 쪽으로 밀리고 웜기어는 내려앉음(돌릴 때)"),
             (-0.2, 0.0, 0.0, "웜만 내려앉아 두 축이 가장 가까움"), (0.0, 0.0, GAP_RING, "웜기어가 앞으로 밀림"), (-0.2, 0.0, GAP_RING, "가장 가깝고 앞으로 밀림")]
    w2, wn = 0.0, ""
    for wdy, gdy, gdz, nm in cases:
        for k in range(8):
            th = 45.0 * k + 7.0
            v = mesh_overlap(th, 0.0, wdy, gdy, gdz)
            if v > w2:
                w2, wn = v, nm
    far = [(free_side(t, +1, wdy=0.2, gdy=-0.2), free_side(t, -1, wdy=0.2, gdy=-0.2)) for t in (0.0, 90.0, 180.0, 270.0)]
    far_ok = all(a is not None and b is not None for a, b in far)
    rows.append(K.row("틈만큼 밀린 자세에서도 겹치지 않고, 가장 멀어져도 물림", w2 < 1e-4 and far_ok,
                      f"굴대 틈 0.2 mm·꼬치 틈 0.2 mm·앞뒤 틈 {GAP_RING:g} mm 를 섞은 5 가지 경우를 각각 8곳에서 재어 겹친 부피 최대 {w2:.5f} mm³{(' (' + wn + ')') if wn else ''}. "
                      f"두 축이 0.4 mm 멀어져도 웜기어가 노는 각 {max(a + b for a, b in far):.2f}° 이하" if far_ok else "멀어지면 안 물리는 자세 있음"))
    # 5 스스로 잠김
    lam = LEAD
    an = [math.atan(math.tan(a) * math.cos(lam)) for a in (A_L, A_R)]
    mu_need = [math.tan(lam) * math.cos(a) for a in an]
    mu = 0.15
    rho = [math.atan(mu / math.cos(a)) for a in an]
    eta_f = [math.tan(lam) / math.tan(lam + r) for r in rho]
    eta_b = [math.tan(lam - r) / math.tan(lam) for r in rho]
    rows.append(K.row("스스로 잠김: 웜기어 쪽(팔의 무게)에서는 웜을 못 돌림", lam < min(rho) and max(mu_need) < mu and max(eta_b) < 0,
                      f"리드각(나사산이 옆으로 기운 각) {math.degrees(lam):.2f}°(웜 반지름 {RW:g} mm 에서, 한 바퀴에 {P_AX:.2f} mm 나아감). 잠기려면 마찰 계수(두 면이 서로 미끄러지지 않으려는 정도)가 {max(mu_need):.3f} 보다 크면 돼요"
                      f"(옆면 20°: {mu_need[0]:.3f}, 45°: {mu_need[1]:.3f}). 출력한 PLA 끼리는 0.2~0.35, 가장 미끄러운 {mu:g} 로 쳐도 마찰로 버티는 각 {math.degrees(min(rho)):.1f}° 가 리드각보다 커요. "
                      f"웜기어로 웜을 돌리는 효율은 {max(eta_b) * 100:.0f}% 예요. 0% 이하라서 아무리 힘을 줘도 웜은 돌지 않아요. 웜으로 웜기어를 돌리는 효율 {min(eta_f) * 100:.0f}~{max(eta_f) * 100:.0f}%"))
    # 6 이 모양
    gmin, gmax, wtip, land = _tip_widths()
    rows.append(K.row("이 모양: 이끝 두께 0.8 mm 이상, 이뿌리 틈", gmin >= 0.8 and wtip >= 0.8 and land > 0.3 and TIP_CLR >= 0.5 and CD - RW_ROOT - RG_TIP >= 0.5,
                      f"(이끝 = 이의 맨 바깥, 이뿌리 = 이의 맨 아래.) 웜기어 이끝 두께 {gmin:.2f}~{gmax:.2f} mm(앞뒤 5곳의 단면에서 쟀어요), 웜 이끝 두께 {wtip:.2f} mm(축 단면), 웜 이뿌리 바닥 폭 {land:.2f}. "
                      f"웜 이끝과 웜기어 이뿌리 사이 {TIP_CLR:g} mm, 웜기어 이끝과 웜 뿌리 사이 {CD - RW_ROOT - RG_TIP:.1f} mm. 웜 옆면 오른쪽 45°·왼쪽 20°, 웜기어 이는 그 웜으로 깎은 모양"))
    # 7 웜 끝은 물림 자리 밖
    reach = math.sqrt(RG_TIP ** 2 - (CD - RW_TIP - TIP_CLR) ** 2)
    left_d = math.hypot(XL, CD - RW_TIP)
    right_x = XC - RW_TIP
    right_d = math.hypot(right_x, CD - RW_TIP)
    rows.append(K.row("웜 두 끝(평평한 왼끝, 오른쪽 45° 원뿔)은 웜기어 이끝 원 밖", left_d > RG_TIP + 0.5 and right_d > RG_TIP + 0.5 and reach < REACH_X,
                      f"웜기어 이가 웜 나사산에 닿을 수 있는 가로 범위는 가운데에서 양쪽으로 {reach:.1f} mm(이 사이를 팔 때 본 범위는 양쪽 {REACH_X:g} mm). 웜 왼끝(웜 가운데에서 왼쪽 {-XL:g} mm)은 웜기어 가운데에서 {left_d:.1f} mm, "
                      f"원뿔이 시작하는 곳(웜 가운데에서 오른쪽 {right_x:g} mm)은 {right_d:.1f} mm 로 이끝 원 {RG_TIP:g} 보다 멀어요"))
    # ── 여기부터 추 팔 ──
    rows += check_arm()
    rows += check_motion()
    # 손잡이를 옆으로 밀 때 굴대 층 사이 응력(실제 단면에서 잼)
    sh = shaft_stress()
    rows.append(K.row("손잡이를 옆으로 {n} N 밀 때 굴대 층 사이 응력이 {m} N/mm² 미만".replace("{n}", f"{PUSH_N:g}").replace("{m}", f"{SHAFT_SIGMA_MAX:g}"),
                      sh["sigma"] < SHAFT_SIGMA_MAX,
                      f"웜은 세워서 뽑아 층이 굴대를 가로질러요. 받침 팔 바깥 면에서 손잡이 몸까지 드러난 굴대를 입체에서 잘라 재면 가장 가는 곳은 팔 바깥 면에서 {sh['x'] - ARM_OUT:.1f} mm 떨어진 곳, 지름 {sh['d']:.2f} mm "
                      f"(굽힘 단면 계수 {sh['Z']:.1f} mm³). 손이 닿는 꼬치 끝까지 {sh['arm']:.1f} mm 라서 {PUSH_N:g} N 으로 옆으로 밀면 굽힘 {sh['M']:.0f} N·mm, 응력 {sh['sigma']:.1f} N/mm² "
                      f"(기준 {SHAFT_SIGMA_MAX:g} 미만, 층 사이 견딤 약 20)"))
    return rows


PHI0 = -150.0                    # 조립할 때 웜기어 자세(핀이 오른쪽 아래, 맨 아래 매달린 팔의 창 안): 웜 각 theta_of_phi(PHI0) = 3600° = 0°
SX = 1.0e-3


def arm_all(A=-90.0):
    """추 팔 + 뚜껑 + 못 + 동전(한 덩어리로 합침 — 다른 부품과의 겹침을 재는 데만 씀)"""
    return arm_asm(A) + lid_asm(A) + pins_asm(A) + coins_asm(A)


@lru_cache(None)
def fixed_all():
    S = statics()
    return mf.Manifold.batch_boolean(list(S.values()), mf.OpType.Add)


def cycle_states():
    """한 주기(웜기어 한 바퀴)의 모든 자세 (이름, 핀 각 P, 팔 방향 A). 올림은 P = A + 91°(핀이 창 끝을 밂),
    떨어짐은 팔이 A_tip → 맨 아래로 가는 동안 핀은 거의 그대로(한 주기의 1% 만큼만 돎), 쉼은 팔이 맨 아래에 매달려 핀만 돎"""
    a = arm_dynamics()
    A_rest, A_tip = -90.0 - a["psi"], 90.0 - a["psi"]
    P_lo, P_hi = push_angle(A_rest), push_angle(A_tip)
    out = []
    for P in np.linspace(P_lo, P_hi, 25):
        out.append(("올림", float(P), float(P) - (WIN_HALF - DELTA)))
    for A in list(np.arange(A_tip, A_rest + 360.0, 10.0)) + [A_rest + 360.0]:
        out.append(("떨어짐", P_hi + 3.6 * (A - A_tip) / 180.0, float(A)))
    for P in np.linspace(P_hi + 3.6, P_lo + 360.0, 25):
        out.append(("쉼", float(P), A_rest + 360.0))
    return out


def check_arm():
    rows = []
    a = arm_dynamics()
    S = statics()
    yc, zc, _d, _ = _bore_measure(1)
    ko = dict(worm="웜", knob="손잡이 꼬치", gear="웜기어(핀)", board="뒤판", base="바닥판", bracket="받침", capR="오른 덮개", capL="왼 덮개",
              skG=f"{HOLE_G} 꼬치", skF=f"{HOLE_FIX} 꼬치", skR=f"{HOLE_CAP[1]} 꼬치", skL=f"{HOLE_CAP[0]} 꼬치", ring="고리")
    # ── 8 웜·손잡이·웜기어(핀) 부품 겹침, 웜 한 바퀴 ──
    worst, where = 0.0, ""
    for th in range(0, 360, 30):
        mv = movers(float(th))
        names = list(mv)
        for i, n1 in enumerate(names):
            for n2 in names[i + 1:]:
                v = vol(mv[n1] ^ mv[n2])
                if v > worst:
                    worst, where = v, f"{ko[n1]}와 {ko[n2]}, 웜 {th}°"
            for nm, s in S.items():
                if n1 == "gear" and nm in ("skG",):
                    continue
                v = vol(mv[n1] ^ s)
                if v > worst:
                    worst, where = v, f"{ko[n1]}와 {ko[nm]}, 웜 {th}°"
    holder = S["bracket"] + S["capL"] + S["capR"]
    for dy in (-0.2, 0.2):
        for th in (0.0, 120.0, 240.0):
            v = vol(f_worm(th, dy=dy) ^ holder)
            if v > worst:
                worst, where = v, f"웜(위아래로 {dy:+g} mm 밀림)과 받침·덮개, 웜 {th:g}°"
    rows.append(K.row("부품 겹침 0 (웜·손잡이 꼬치·웜기어(핀 포함)를 12곳에서 돌려 보며, 받침·덮개·꼬치·고리·뒤판·바닥판, 웜이 위아래로 0.2 밀린 자세 포함. 웜기어 꼬치 구멍은 도는 구멍이라 꼬치와 잰 겹침은 0)", worst < 1e-3,
                      f"가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()))
    # ── 9 조립 순서: 웜을 아래에서 올려 넣기, 덮개 대기 ──
    pw, pwhere = 0.0, ""
    fixed = dict(gear=f_gear(PHI0), bracket=S["bracket"], skG=S["skG"], skF=S["skF"], ring=S["ring"])
    for dy in (0.05, 0.3, 0.8, 1.5, 2.5, 4.0, 6.0, 9.0, 14.0, 20.0):
        for b, mb in fixed.items():
            v = vol(f_worm(theta_of_phi(PHI0), dy=dy) ^ mb)
            if v > pw:
                pw, pwhere = v, f"웜과 {ko[b]}, 웜이 {dy:g} mm 아래일 때"
        for sx in (1, -1):
            v = vol(f_cap(sx).translate((0, -dy, 0)) ^ (S["bracket"] + f_worm(theta_of_phi(PHI0))))
            if v > pw:
                pw, pwhere = v, f"덮개와 받침·웜, 덮개가 {dy:g} mm 아래일 때"
    # 덮개 꼬치는 무대를 눕힌 채 앞에서 꽂아요: 꼬치가 지나갈 길(덮개 앞 60 mm 부터 뒤판 뒷면까지)이 덮개 구멍·뒤판 구멍 말고는 아무것도 안 지나는지
    path_ov, path_open = 0.0, True
    blockers = S["bracket"] + f_worm(theta_of_phi(PHI0)) + f_gear(PHI0) + S["capL"] + S["capR"] + S["board"] + S["skG"] + S["skF"]
    for sx in (1, -1):
        x_, y_ = sx * CAP_X, 2 * YG - CAP_HY
        path = cyl_z(x_, y_, -K.BOARD_T, ARM_Z1 + 60.0, K.SKEWER_D / 2, 32)
        path_ov = max(path_ov, vol(path ^ blockers))
        path_open &= not K.D.man_slice(f_cap(sx), ARM_Z1 - 0.5).contains(Point(x_, y_))
    rows.append(K.row("조립 순서: 웜을 아래에서 똑바로 올려 넣고, 덮개를 아래에서 대고, 덮개 꼬치를 앞에서 꽂는 동안 걸리는 곳 없음", pw < 1e-3 and path_ov < 1e-3 and path_open,
                      f"20 mm 아래에서 제자리까지 10곳에서 재어 가장 큰 겹침 {pw:.4f} mm³ {pwhere}".rstrip() + ". 나사산이 웜기어 이 사이에 들어가는 자세(손잡이 꼬치 구멍이 맨 아래)에서 올려요. "
                      f"받침의 반달 홈은 아래가 열려 있어 세운 무대에서는 웜이 빠지므로, 무대를 뒤로 눕혀(바닥판이 뒤로 {-S['base'].bounding_box()[2] - K.BOARD_T:g} mm 더 나와 있어 바닥판 쪽이 들림 → 웜이 홈 안쪽으로 밀림) 웜과 덮개를 놓고 "
                      f"덮개 꼬치를 앞에서 꽂아요. 꼬치가 지나갈 길(앞 60 mm 부터 뒤판 뒷면까지)과 받침·웜·웜기어·덮개·뒤판·꼬치의 겹침 {path_ov:.4f} mm³, 덮개 구멍은 앞면까지 뚫림 {'예' if path_open else '아니오'}"))
    # ── 10 틈 ──
    mv0 = movers(0.0)
    g_pin = mv0["gear"].min_gap(S["bracket"] - cyl_z(XG, YG, PL_T - 0.5, Z_BOSS + 0.5, BOSS_R + 0.01, 64), 5.0)
    g_crank = min(F(crank_local().rotate((float(t), 0, 0)).translate((XW, YW, ZW))).min_gap(mv0["gear"], 10.0) for t in range(0, 360, 30))
    g_cap = mv0["worm"].min_gap(S["capR"] + S["capL"], 3.0)
    gaps = {"웜기어와 받침(웜기어 뒤를 받치는 둥근 기둥은 빼고)": g_pin, "웜과 덮개": g_cap, "웜 왼끝과 왼팔": AX_GAP, "웜 원뿔과 원뿔 자리(축 방향)": AX_GAP,
            "손잡이와 웜기어": g_crank, "웜기어와 바닥판": YG - RG_TIP - K.BASE_TOP, "웜 앞면과 추 팔 뒷면": AZ0 - (ZW + RW_TIP), "받침·덮개 앞면과 추 팔 뒷면": AZ0 - ARM_Z1,
            "웜기어 앞 받침과 추 팔 허브": AZ0 - Z_PED1, "핀 끝과 추 팔 허브 앞면": AZ1 - Z_PIN1}
    rows.append(K.row("움직이는 부품과 다른 부품 사이 틈 0.2 mm 이상", min(gaps.values()) >= 0.2 - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    # ── 11 손잡이 ──
    kn = [f_knob(float(t)) for t in range(0, 360, 30)]
    bb = S["board"] + S["base"]
    fing = min(k.min_gap(bb, 15.0) for k in kn)
    tipz = max(k.bounding_box()[5] for k in kn)
    cr = [F(crank_local().rotate((float(t), 0, 0)).translate((XW, YW, ZW))) for t in range(0, 360, 30)]
    others = S["bracket"] + S["capL"] + S["capR"]
    g_cr = min(c.min_gap(others, 10.0) for c in cr)
    xs = (X_LJ, KNOB_X0 + KNOB_LEN)
    rows.append(K.row("손잡이(축에서 18 mm 이상, 맨 옆에서 손이 닿음, 꼬치 끝 60 mm 이내, 뒤판·바닥판과 12 mm 이상, 어느 각도에서도 다른 부품에 안 닿음)",
                      KNOB_R >= 18.0 and tipz <= 60.0 and fing >= 12.0 and g_cr >= 0.5 and CR_X0 > ARM_OUT and CR_X0 - REACH >= 3.0,
                      f"손잡이 꼬치 구멍이 웜 축에서 {KNOB_R:g} mm. 손잡이는 추 팔이 도는 둘레(웜기어 축에서 {REACH:g} mm) 밖, 웜 축을 따라 가운데에서 {CR_X0:g} mm 바깥에서 돌아요(굵은 목 {NECK_R * 2:g} mm 로 길게 뺌, 둘레 밖으로 {CR_X0 - REACH:.1f} mm). "
                      f"꼬치는 오른쪽으로 {KNOB_LEN - (CR_X1 - KNOB_X0):g} mm 나와요. 12곳에서 잰 손잡이 꼬치와 뒤판·바닥판 사이 가장 가까운 거리 {fing:.1f} mm, 꼬치가 앞으로 가장 나왔을 때 뒤판 앞면에서 {tipz:.1f} mm, 손잡이와 받침·덮개 사이 {g_cr:.1f} mm"))
    # ── 12 꼬치 ──
    g_front = SK_G - K.BOARD_T
    deflect = (a["M"] / 1000.0 * 9.81) * (AZ0 + HUB_T / 2) ** 3 / (3 * 3000.0 * math.pi * K.SKEWER_D ** 4 / 64)
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔 60 mm 이내", all(s["len"] % 5 == 0 for s in SKEWERS) and g_front <= 60 and g_front - (RING_Z0 + RING_T) >= 1.0
                      and SK_FIX - K.BOARD_T < FIX_BOSS_Z - 2 and abs(SK_CAP - K.BOARD_T - ARM_Z1) < 1e-9,
                      f"{HOLE_G} {SK_G} mm: 뒤판 앞으로 {g_front:g} mm(고리 앞으로 {g_front - RING_Z0 - RING_T:.1f} 나옴). 추 팔이 웜 나사산 앞을 지나려고 40 mm 이내보다 길어요 — 팔 무게 {a['M']:.0f} g 이 {AZ0 + HUB_T / 2:.0f} mm 앞에 걸릴 때 꼬치 끝이 {deflect:.2f} mm 휘어요(대나무 탄성 3 GPa 로 계산)이고, 뒤판 구멍에 꼭 끼워요. "
                      f"{HOLE_FIX} {SK_FIX} mm: 받침의 볼록한 기둥 속 {SK_FIX - K.BOARD_T:g} mm 까지. {HOLE_CAP[0]}·{HOLE_CAP[1]} {SK_CAP} mm: 뒤판 6 + 덮개 {ARM_Z1:g} 를 꿰뚫어 앞끝이 덮개 앞면과 같아요(매달린 곳 없음, 추 팔 뒷면보다 {AZ0 - ARM_Z1:g} mm 뒤). 손잡이 {KNOB_LEN} mm(구멍 속 {CR_X1 - KNOB_X0:g}), 뚜껑 못 {PIN_LEN} mm(몸 속 {PIN_DEEP:g}, 뚜껑 {LID_T:g}, 위로 {PIN_LEN - PIN_DEEP - LID_T:g} 나옴)"))
    # ── 13 앞뒤 쌓기 ──
    bz = [Z_BOSS, ZW - GW / 2, ZW + GW / 2, Z_PED1, AZ0, AZ1, RING_Z0, RING_Z0 + RING_T]
    stack_ok = abs(ZW - GW / 2 - Z_BOSS - G_BACK_GAP) < 1e-9 and abs(zc - ZW) < 0.05 and all(b2 > b1 for b1, b2 in zip(bz, bz[1:])) and AZ0 > ZW + RW_TIP and AZ0 > ARM_Z1 and Z_PIN1 < AZ1 and Z_PIN1 > AZ0 + 0.5 * HUB_T
    rows.append(K.row("앞뒤 쌓기: 웜기어 가운데 면 = 웜 축, 추 팔은 웜 나사산·받침·덮개 앞", stack_ok,
                      f"{HOLE_G} 꼬치(뒤판 앞면에서): 받침 판 0~{PL_T:g}, 둥근 기둥 ~{Z_BOSS:g}, 웜기어 {ZW - GW / 2:g}~{ZW + GW / 2:g}(가운데 {ZW:g}), 앞 받침 ~{Z_PED1:g}, 추 팔 허브 {AZ0:g}~{AZ1:g}(핀 끝 {Z_PIN1:g}), "
                      f"멈춤 고리 {RING_Z0:g}~{RING_Z0 + RING_T:g}, 꼬치 끝 {g_front:g}. 웜 앞면 {ZW + RW_TIP:g}, 받침·덮개 앞면 {ARM_Z1:g} 는 모두 추 팔 뒷면 {AZ0:g} 보다 뒤. 받침·덮개 구멍에서 잰 웜 축 {zc:.2f} mm"))
    # ── 14 살 두께 ──
    walls = {}
    for h in (-GW / 2 + 0.5, 0.0, GW / 2 - 0.5):
        mw = K.min_wall(K.D.man_slice(gear_local(), h))        # 핀 받침까지 붙은 실제 출력 모양
        if mw is not None:
            walls[f"웜기어_바퀴살_{h:g}"] = mw
    arm_mid = K.D.man_slice(arm_local(), AZ0 + HUB_T / 2)
    mw_arm = K.min_wall(arm_mid)
    walls.update(웜기어_테=RG_ROOT - G_RIM_IN, 웜기어_허브=G_HUB_R - K.TURN_D / 2,
                 받침_홈아래=YW - BORE_R - ARM_Y0, 받침_홈앞=ARM_Z1 - (ZW + BORE_R * math.sqrt(2)), 받침_K9기둥=BOSS_R - K.FIT_D / 2, 받침_K11=FIX_BOSS_R - K.FIT_D / 2,
                 받침_K11천장=FIX_BOSS_Z - FIX_DEPTH, 받침_막대=STEM_W / 2 - K.FIT_D / 2,
                 덮개_구멍위=CAP_Y1 - CAP_HY - K.FIT_D / 2, 덮개_구멍아래=CAP_HY - K.FIT_D / 2 * math.sqrt(2) - (YW + BORE_R), 덮개_구멍옆=(ARM_OUT - ARM_IN) / 2 - K.FIT_D / 2,
                 덮개_홈위=CAP_Y1 - YW - BORE_R,
                 손잡이_끝=PAD_R - K.FIT_D / 2, 손잡이_팔=CR_ARM_W / 2 - K.FIT_D / 2, 손잡이_구멍바닥=KNOB_FLOOR, 웜_이뿌리=RW_ROOT, 웜_목=NECK_R,
                 팔_창_안쪽=WIN_R0 - K.TURN_D / 2, 팔_창_바깥=HUB_R - WIN_R1, 팔_허브_두께=HUB_T, 팔_막대=BAR_W, 팔_주머니_옆벽=BLOCK_R - POCKET_R, 팔_주머니_바닥=POCKET_FLOOR,
                 팔_못구멍_안=EAR_D - K.FIT_D / 2 - POCKET_R, 팔_못구멍_바깥=EAR_R - K.FIT_D / 2, 팔_못구멍_바닥=BZ_TOP - PIN_DEEP - AZ0, 뚜껑=LID_T, 핀_가장_좁은_폭=2 * R_PIN0 * math.tan(math.radians(DELTA)))
    if mw_arm is not None:
        walls["팔_허브_구멍둘레"] = mw_arm
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 웜기어 바퀴살 창 둘레 {min(v for k, v in walls.items() if k.startswith('웜기어_바퀴살')):.2f}, 팔 허브 둘레(구멍·창·주머니·못 구멍 사이) {mw_arm:.2f}, "
                      f"웜은 속이 꽉 찬 굵은 막대(뿌리 반지름 {RW_ROOT:g})"))
    # ── 15 서포트 없이 뽑음·한 덩어리 ──
    rep, ok_ov = [], True
    pname = {"gear": "웜기어", "arm": "추 팔", "lid": "뚜껑", "worm": "웜(손잡이 꼬치 구멍 천장)", "bracket": f"받침({HOLE_FIX} 막힌 구멍 천장)", "cap": "덮개"}
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m)
        pieces = len(m.decompose())
        rep.append(f"{pname[p['file'][4:-4]]} {area:.0f} mm²")
        ok_ov &= area < 30.0 and pieces == 1
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 위층이 45° 보다 더 밖으로 나간 곳은 작은 구멍 천장뿐), 부품마다 한 덩어리", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이: " + ", ".join(rep) + ". 웜은 아래를 보는 옆면·원뿔이 45°, 받침 홈·덮개 꼬치 구멍은 위가 뾰족한 눈물 모양, 팔·웜기어는 평평한 면을 바닥에"))
    # ── 16 구멍·굴대 ──
    rows.append(K.row("구멍 크기·굴대 틈", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(BORE_R - J_R - 0.2) < 1e-9,
                      f"웜기어·추 팔 꼬치 구멍 지름 {K.TURN_D:g} mm(도는 구멍), 받침·덮개·손잡이·뚜껑 못 구멍 지름 {K.FIT_D:g} mm(꼭 끼움), 웜 굴대 지름 {2 * J_R:g} mm 와 받침 홈 지름 {2 * BORE_R:g} mm(한쪽 0.2 mm 틈). 꼬치 지름 {K.SKEWER_D:g} mm"))
    # ── 17 무대 안 ──
    allm = [arm_all(A) for A in range(0, 360, 30)] + [S["bracket"], f_worm(0.0)] + [f_knob(float(t)) for t in range(0, 360, 90)]
    bbs = [m.bounding_box() for m in allm]
    x0, x1 = min(b[0] for b in bbs), max(b[3] for b in bbs)
    y0, y1 = min(b[1] for b in bbs), max(b[4] for b in bbs)
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위, 뒤판 위 끝 아래)", x0 > K.BOARD_X[0] and x1 < K.BOARD_X[1] and y0 > K.BASE_TOP + 10 and y1 < K.BOARD_Y[1],
                      f"뒤판 가운데에서 왼쪽 {-x0:g} mm ~ 오른쪽 {x1:g} mm(손잡이 꼬치 끝), 맨 아래 {y0:.1f} mm(추 팔이 맨 아래일 때 주머니, 바닥판 윗면 {K.BASE_TOP:g}), 맨 위 {y1:.1f} mm(추 팔이 맨 위일 때 주머니, 뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # ── 18 STL 물샐틈 ──
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('066-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    return rows


def _com_world(A):
    """회전한 실제 입체에서 다시 잰 추 팔 전체의 무게중심(x, y)(mm)과 질량(g)"""
    pieces = [(arm_asm(A), PLA * FILL), (lid_asm(A), PLA * FILL), (at_arm(pin_local(-1), A), BAMBOO), (at_arm(pin_local(1), A), BAMBOO)]
    ms, cs = [], []
    for m, rho in pieces:
        tm = K.to_mesh(m)
        ms.append(float(tm.volume) / 1000.0 * rho)
        cs.append(np.asarray(tm.center_mass)[:2])
    mc = N_COIN * COIN_G
    ms.append(mc)
    cs.append(np.asarray(coins_asm(A).bounding_box()).reshape(2, 3).mean(axis=0)[:2])
    M = sum(ms)
    return sum(m * c[0] for m, c in zip(ms, cs)) / M, sum(m * c[1] for m, c in zip(ms, cs)) / M, M


def check_motion():
    rows = []
    a = arm_dynamics()
    M, d, I = a["M"], a["d"], a["I"]
    A_rest, A_tip = -90.0 - a["psi"], 90.0 - a["psi"]
    # ── 창과 핀 ──
    free = 2 * WIN_HALF - 2 * DELTA
    ov_in, ov_where = 0.0, ""
    for A in (-90.0, 0.0, 90.0, 180.0):
        for P in np.linspace(stop_angle(A) + 0.3, push_angle(A) - 0.3, 5):
            v = vol(arm_asm(A) ^ f_gear(float(P) - P0))
            if v > ov_in:
                ov_in, ov_where = v, f"팔 {A:g}°, 핀 {P:.1f}°"
    over = []
    for A in (-90.0, 90.0):
        for sgn in (+1, -1):
            P = push_angle(A) + 1.0 if sgn > 0 else stop_angle(A) - 1.0
            over.append(vol(arm_asm(A) ^ f_gear(float(P) - P0)))
    touch = [arm_asm(A).min_gap(f_gear(push_angle(A) - P0), 0.5) for A in (-90.0, 90.0)]
    rows.append(K.row(f"창과 핀: 핀이 창 안에서 헐겁게 돌고, 창 양 끝에서 멈춤(창 {2 * WIN_HALF:g}° − 핀 {2 * DELTA:g}° = 반 바퀴보다 조금 넉넉한 놀이)",
                      ov_in < 1e-3 and min(over) > 0.05 and max(touch) < 0.05 and 180.0 <= free <= 190.0 and WIN_R0 < R_PIN0 and R_PIN1 < WIN_R1,
                      f"핀을 창 안(양 끝에서 0.3° 안쪽까지) 5곳씩 4가지 팔 자세에서 놓고 입체로 재면 겹침 최대 {ov_in:.4f} mm³ {ov_where}. 끝을 1° 넘어가면 겹침 {min(over):.2f} mm³ 이상(실제로 막혀요). "
                      f"핀 옆면이 창 끝 면에 닿는 자세에서 두 면 사이 {max(touch):.3f} mm(면으로 닿음). 핀은 반지름 {R_PIN0:g}~{R_PIN1:g}, 창은 {WIN_R0:g}~{WIN_R1:g} 라 양옆 0.5 mm 씩 띄움. "
                      f"핀이 창 안에서 헐겁게 도는 각 {free:g}°(= 창 {2 * WIN_HALF:g}° − 핀 {2 * DELTA:g}°)"))
    # ── 한 주기 전체 겹침 0 ──
    sts = cycle_states()
    worst, where = 0.0, ""
    fa = fixed_all()
    gmin = 9.9
    for nm, P, A in sts:
        aa = arm_all(A)
        mv = movers(theta_of_phi(P - P0))
        for k_, m in (("받침·뒤판·고리·덮개·꼬치", fa), ("웜", mv["worm"]), ("손잡이 꼬치", mv["knob"]), ("웜기어(핀)", mv["gear"])):
            v = vol(aa ^ m)
            if v > worst:
                worst, where = v, f"{nm}, 팔 {A:.0f}°, 핀 {P:.0f}°, {k_}"
    cl = []
    for A in range(0, 360, 30):
        aa = arm_all(float(A))
        for th in (0.0, 90.0, 180.0, 270.0):
            mv = movers(th)
            cl.append(min(aa.min_gap(mv["worm"], 6.0), aa.min_gap(mv["knob"], 6.0)))
    gmin = min(cl)
    n_l = sum(1 for s in sts if s[0] == "올림")
    n_f = sum(1 for s in sts if s[0] == "떨어짐")
    n_r = sum(1 for s in sts if s[0] == "쉼")
    rows.append(K.row("한 주기(웜기어 한 바퀴) 전체 입체 겹침 0: 올림·떨어짐·쉼, 추 팔과 모든 부품(웜·손잡이·웜기어·받침·덮개·꼬치·고리·뒤판·바닥판)",
                      worst < 1e-3 and gmin >= 0.5,
                      f"올림 {n_l}곳 + 떨어짐 {n_f}곳(10° 씩) + 쉼 {n_r}곳, 곳마다 웜 각도는 웜기어 각에서 구해 맞췄어요. 가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()
                      + f". 팔(뚜껑·못·동전 포함)과 웜·손잡이 꼬치 사이 가장 가까운 거리 {gmin:.1f} mm(팔 12 방향 × 웜 4 자세)"))
    # ── 팔이 기울어도 웜에 안 닿음 ──
    # 추 팔 허브는 앞(멈춤 고리)·뒤(웜기어 앞 둥근 받침) 0.2 mm 틈 사이에 있어 조금 기울 수 있어요. 무게중심이 허브보다 앞이라
    # 무게는 늘 팔의 아래쪽을 뒤(웜 쪽)로 밀어요(가로축 둘레 돌림). 허브 앞면을 고리에 대고 고리 위끝을 받침점으로 실제 입체를 기울여,
    # 받침·핀·고리·꼬치에 닿기 직전까지 기울인 자세에서 웜과의 틈을 재요(팔이 아래쪽에 있는 자세들: 쉼 전체 + 올림 첫머리)
    yp, zp = YG + K.RING_OD / 2, RING_Z0
    ring = ring_G()
    skg = skewer_G()

    def tilted(m, deg):
        return m.translate((0, 0, GAP_RING)).translate((0, -yp, -zp)).rotate((deg, 0, 0)).translate((0, yp, zp))
    t_rows = []
    rest_P = [s_[1] for s_ in sts if s_[0] == "쉼"][::3]
    lift_low = [s_ for s_ in sts if s_[0] == "올림" and s_[2] <= -40.0]
    for nm, P, A in [("쉼", P, A_rest + 360.0) for P in rest_P] + lift_low:
        gear = f_gear(P - P0) ^ bx(-80, 80, 0, 200, 0, Z_PED1 + 0.01)   # 핀은 빼고 받침까지만(핀 옆면이 기울기를 막는다고 치지 않아요 — 더 불리하게)
        stop = gear + ring + skg
        lo, hi = 0.0, 8.0
        for _ in range(14):
            mid = (lo + hi) / 2
            if vol(tilted(arm_asm(A), mid) ^ stop) > 1e-4:
                hi = mid
            else:
                lo = mid
        aa = tilted(arm_all(A), lo)
        w = f_worm(theta_of_phi(P - P0))
        t_rows.append((aa.min_gap(w, 4.0), lo, P, A, nm))
    t_gap, t_deg, t_P, t_A, t_nm = min(t_rows)
    rows.append(K.row("추 팔이 꼬치 위에서 앞뒤 틈만큼 기울어도(무게가 아래쪽을 웜 쪽으로 밂) 주머니가 웜에 안 닿음(0.2 mm 이상)", t_gap >= 0.2,
                      f"팔이 아래쪽에 있는 {len(t_rows)}자세에서 실제 입체를 받침·고리·꼬치에 닿을 때까지(핀은 빼고 — 더 불리하게) 기울이면 {min(r[1] for r in t_rows):.2f}~{max(r[1] for r in t_rows):.2f}° 기울어요(웜기어 앞 둥근 받침이 반지름 {PED_R:g} mm 까지 팔 판을 받쳐서). "
                      f"그 자세에서 팔(뚜껑·못·동전 포함)과 웜 사이 가장 가까운 틈 {t_gap:.2f} mm({t_nm}, 팔 {t_A:.0f}°, 핀 {t_P:.0f}°, 기울기 {t_deg:.2f}°). 기울지 않았을 때 틈 {AZ0 - (ZW + RW_TIP):g} mm"))
    # ── 넘어가는 각(무게중심) ──
    xt, yt, Mt = _com_world(A_tip)
    xb, yb, _ = _com_world(A_tip - 1.0)
    xa, ya, _ = _com_world(A_tip + 1.0)
    mt = a["M"]
    rows.append(K.row("추 팔이 넘어가는 각: 팔 전체(팔 + 뚜껑 + 못 + 동전 6개)의 무게중심이 축 바로 위를 지나는 자세",
                      abs(xt - XG) < 0.05 and (xb - XG) * (xa - XG) < 0 and abs(Mt - mt) < 0.01 and abs(A_tip - 90.0) < 3.0,
                      f"무게중심은 축에서 {d:.1f} mm, 팔 방향에서 {a['psi']:+.2f}° 돌아 있어요(팔·주머니가 팔 방향에 대해 좌우 대칭이라 거의 0). 팔 방향이 위(수직)에서 {-a['psi']:+.2f}° 인 {A_tip:.2f}° 에서 회전한 입체로 다시 재면 무게중심 가로 {xt - XG:+.3f} mm(0), "
                      f"1° 전 {xb - XG:+.2f} mm, 1° 후 {xa - XG:+.2f} mm 로 부호가 바뀌어요. 이 자세를 지나는 순간 무게가 팔을 앞으로 넘겨요. "
                      f"무게 {Mt:.1f} g(출력물 {a['printed']:.1f} g[채움 20% 로 약 60%] + 꼬치 못 {a['pins']:.1f} g + 동전 {a['coins']:.1f} g), 축에 대한 관성모멘트 {I / 1000:.0f} g·cm²(= {I:.0f} g·mm²)"))
    # ── 돌림힘과 마찰 ──
    g = G / 1000.0
    tau = M / 1000.0 * g * d / 1000.0 * 1000.0                      # N·mm  (M g d)
    r_h = K.TURN_D / 2
    tau_f = MU * (M / 1000.0 * g) * r_h                             # N·mm (마찰 계수 × 무게 × 구멍 반지름)
    ratio = tau / tau_f
    over_deg = math.degrees(math.asin(min(1.0, tau_f / tau)))
    t_fall, w_bot = fall_sim(over_deg + 0.5)
    rows.append(K.row("추의 돌림힘이 꼬치 구멍 마찰보다 충분히 큼(5배 이상)", ratio >= 5.0,
                      f"팔이 가로일 때 추 팔의 돌림힘(회전시키려는 힘의 세기) = 무게 {M:.1f} g × 9.8 × 거리 {d:.1f} mm = {tau:.1f} N·mm. 꼬치 구멍 둘레 마찰 돌림힘 = 마찰 계수 {MU:g}(가장 불리하게 큰 값) × 무게 × 구멍 반지름 {r_h:.2f} mm = {tau_f:.2f} N·mm. "
                      f"돌림힘이 마찰의 {ratio:.0f}배. 무게중심이 꼭대기에서 {over_deg:.1f}° 만 넘어가도 마찰을 이기고 떨어지기 시작해요"))
    # ── 떨어지는 각과 멈춤 ──
    fall = A_rest + 360.0 - A_tip
    margin = free - fall
    t_f, w_b = fall_sim(2.0)
    adv = 360.0 / NG * t_f                                         # 손잡이를 1초에 한 바퀴 돌릴 때 떨어지는 동안 웜기어가 돈 각(1 바퀴 = 15°)
    ke = 0.5 * (I * 1e-9) * w_b ** 2 * 1000.0                      # mJ
    rows.append(K.row("꼭대기를 넘은 뒤 툭 떨어지는 각과 멈춤: 맨 위 → 맨 아래 180°, 창이 그만큼 넉넉하고 창의 반대 끝이 핀에 걸려 멈춤",
                      abs(fall - 180.0) < 1e-6 and 0.0 <= margin <= 5.0 and t_f < 1.0,
                      f"팔이 꼭대기를 넘은 자세({A_tip:.1f}°)에서 맨 아래({A_rest + 360:.1f}°, 무게중심이 축 바로 아래)까지 {fall:.0f}° 움직여요. 창은 핀보다 {free:g}° 넉넉하니 핀이 서 있어도 팔이 맨 아래에 닿고 {margin:.1f}° 더 가서 창의 반대 끝이 핀 옆면에 면으로 닿아 멈춰요(핀이 그동안 {adv:.1f}° 더 돌면 그만큼 더 가요: 손잡이를 1초에 한 바퀴 돌릴 때). "
                      f"마찰을 넣고 계산하면 떨어지는 데 {t_f:.2f} 초, 맨 아래에서 각속도 {w_b:.0f} rad/s(운동 에너지 {ke:.0f} mJ). 팔이 맨 아래에서 한 바퀴를 안 도는 까닭: 창의 끝이 핀에 걸려요"))
    # ── 핀(턱)의 살 두께와 힘 ──
    zmid = (Z_PED1 + Z_PIN1) / 2 - ZW
    root_sec = K.D.man_slice(gear_local(), Z_PED1 - ZW + 0.1)        # 핀 뿌리(받침 바로 위) 단면 — 실제 입체를 잘라요
    pin_sec = root_sec.intersection(circ(WIN_R1, 192).difference(circ(WIN_R0, 192)))
    thin = K.D.thin_area(root_sec, K.MIN_WALL)
    # 뿌리 단면을 0.05 mm 격자로 재어 접선 방향(핀이 밀리는 방향)으로 굽힐 때의 단면 계수를 구해요
    gx0, gy0, gx1, gy1 = pin_sec.bounds
    hgrid = 0.05
    ux, uy = math.cos(math.radians(P0)), math.sin(math.radians(P0))
    pts = [(x, y) for x in np.arange(gx0, gx1, hgrid) for y in np.arange(gy0, gy1, hgrid)]
    inside = [(x, y) for x, y in pts if pin_sec.contains(Point(x, y))]
    tt = np.array([-x * uy + y * ux for x, y in inside])            # 접선 좌표
    tt = tt - tt.mean()
    z_sec = float((tt ** 2).sum() * hgrid * hgrid / np.abs(tt).max())
    w_in = 2 * R_PIN0 * math.tan(math.radians(DELTA))
    w_mid = 2 * R_PIN_MID * math.sin(math.radians(DELTA))
    f_push = tau / R_PIN_MID                                       # N (가로일 때 핀이 창 끝을 미는 힘)
    lever = AZ0 + HUB_T / 2 - Z_PED1
    sig = f_push * lever / z_sec
    omega = w_b
    f_imp = (I * 1e-9) * omega / (R_PIN_MID / 1000.0 * 0.005)       # N (맨 아래에서 5 ms 에 멈춘다고 봄)
    f_imp2 = f_imp * 5.0 / 2.0                                     # 2 ms 에 멈추면(더 딱딱하게 부딪히면)
    sig_imp, sig_imp2 = f_imp * lever / z_sec, f_imp2 * lever / z_sec
    f_tooth = f_imp2 * R_PIN_MID / RG                              # 그때 웜기어 이가 웜에 받는 힘(피치원에서)
    contact = (R_PIN1 - R_PIN0 / math.cos(math.radians(DELTA))) * min(AZ1 - AZ0, Z_PIN1 - AZ0)
    wall_ang = 360.0 - 2 * WIN_HALF
    rows.append(K.row("떨어진 추를 받는 턱(핀 기둥과 창 끝의 벽) 살 두께 2 mm 이상, 힘을 견딤", thin < 1e-3 and w_in >= 2.0 and (R_PIN1 - R_PIN0) >= 2.0 and sig < 10.0 and sig_imp2 < 20.0 and wall_ang > 90.0,
                      f"핀 기둥(반지름 {R_PIN0:g}~{R_PIN1:g}, 폭 가장 좁은 곳 {w_in:.1f} mm·가운데 {w_mid:.1f} mm, 안쪽은 곧은 면이라 오목한 모서리 없음): 뿌리를 잘라 잰 2 mm 보다 얇은 곳 {thin:.4f} mm². 핀 뿌리는 웜기어 앞 둥근 받침과 이어져 위쪽 {lever:.1f} mm 만 따로 서 있어요. "
                      f"창 끝 벽: 창 바깥 살 {HUB_R - WIN_R1:g} mm, 안쪽 살 {WIN_R0 - r_h:.2f} mm, 창 뒤로 이어진 허브 몸 {wall_ang:.0f}°(반지름 {R_PIN_MID:g} 에서 호 길이 {math.radians(wall_ang) * R_PIN_MID:.0f} mm), 닿는 면 {contact:.0f} mm². "
                      f"핀 뿌리 단면을 잘라 잰 굽힘 단면 계수 {z_sec:.1f} mm³. 가로일 때 핀이 미는 힘 {f_push:.2f} N → 뿌리 굽힘 {sig:.1f} MPa. "
                      f"떨어져 멈출 때 {f_imp:.0f} N(5 ms 에 멈춘다고 어림) → {sig_imp:.1f} MPa, 더 딱딱하게 2 ms 에 멈추면 {f_imp2:.0f} N → {sig_imp2:.1f} MPa(출력물 층 사이 견딤 약 20 MPa 보다 작음 — 핀은 뽑을 때 층이 쌓이는 방향으로 서 있어 층 사이가 가장 약해요). "
                      f"그때 웜기어 이가 웜에서 받는 힘 {f_tooth:.0f} N(이 폭 {GW:g} mm, 이는 눕혀 뽑아 층을 따라 힘을 받음), 웜은 스스로 잠겨 밀려 돌지 않아요"))
    # ── 한 주기가 모델과 같음 ──
    lift = push_angle(A_tip) - push_angle(A_rest)
    rest = (push_angle(A_rest) + 360.0) - (push_angle(A_tip) + 3.6)
    rows.append(K.row("한 주기가 모델과 같음: 웜기어 한 바퀴 = 올림 반 바퀴 → 떨어짐 → 쉼(반 바퀴 가까이)", abs(lift - 180.0) < 1e-6 and 170.0 <= rest <= 180.0 and abs(24 * lift / 360.0 - 12.0) < 1e-9,
                      f"핀이 팔을 올리는 동안 웜기어 {lift:.0f}°(웜 {24 * lift / 360:.0f}바퀴), 팔이 떨어지는 동안 웜기어 {3.6:.1f}°(손잡이를 1초에 한 바퀴로 돌릴 때), 쉬는 동안 웜기어 {rest:.0f}°. "
                      f"핀 각: 올림 시작 {push_angle(A_rest) % 360:.0f}°(오른쪽 수평 근처 — 모델과 같음), 꼭대기를 넘을 때 {push_angle(A_tip) % 360:.0f}°(왼쪽 수평 근처 — 모델과 같음). 속도비 웜 24바퀴 : 웜기어 1바퀴"))
    # ── 동전 주머니 ──
    cav_ov = vol(coins_local() ^ arm_local())
    lid_ov = vol(lid_local() ^ arm_local())
    pin_ov = vol(pin_local(-1) ^ arm_local()) + vol(pin_local(1) ^ arm_local()) + vol(pin_local(-1) ^ lid_local()) + vol(pin_local(1) ^ lid_local())
    mouth = circ(POCKET_R, 128, ARM_L, 0)
    lid_shape = block_shape()
    for s in (-1, 1):
        lid_shape = lid_shape.difference(Point(ARM_L, s * EAR_D).buffer(K.FIT_D / 2, 48))
    covered = mouth.difference(lid_shape).area
    coin_edge = POCKET_R - COIN_D / 2
    cut = K.D.man_slice(arm_local(), AZ0 + POCKET_FLOOR + 2.0)
    pocket_ok = any(abs(Polygon(r).area - math.pi * POCKET_R ** 2) < 3.0 for p in K.D.polys(cut) for r in p.interiors)
    rows.append(K.row("동전 주머니: 동전 6개가 들어가고 빠지지 않음(바닥 + 둘레 벽 + 뚜껑), 뚜껑과 못이 팔과 안 겹침",
                      POCKET_R * 2 >= COIN_D + 1.2 and POCKET_H >= N_COIN * COIN_T + 0.4 and cav_ov < 1e-3 and lid_ov < 1e-3 and pin_ov < 1e-3 and covered < 1e-3 and pocket_ok and PIN_DEEP >= 7.0 and BZ_TOP - PIN_DEEP - AZ0 >= 2.0,
                      f"주머니 지름 {POCKET_D:g} mm(동전 {COIN_D:g} mm + 놀이 {coin_edge * 2:.1f}), 깊이 {POCKET_H:.1f} mm(동전 {N_COIN}개 쌓은 높이 {N_COIN * COIN_T:.1f} mm + 0.6). 동전 6개의 입체를 넣고 재면 팔과 겹침 {cav_ov:.4f} mm³, 뚜껑·못과 팔·뚜껑 겹침 {lid_ov + pin_ov:.4f} mm³. "
                      f"뚜껑이 주머니 입구를 덮지 못한 넓이 {covered:.3f} mm². 뚜껑은 꼬치 못 2개(지름 {K.SKEWER_D:g}, 길이 {PIN_LEN} mm: 몸에 {PIN_DEEP:g} mm 박힘)로 눌러 막아 동전이 앞으로 빠지지 않고, 옆과 뒤는 주머니 벽(두께 {BLOCK_R - POCKET_R:.1f} mm)과 바닥({POCKET_FLOOR:g} mm)이 막아요"))
    return rows


# ═════════════════ 그림 ═════════════════
TH_FIG = theta_of_phi(41.0)       # 그림에 쓰는 자세: 웜기어 41°(핀 131°), 추 팔이 오른쪽으로 40° 올라간 모습
A_FIG = 40.0
SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#dbe3ec", "#64748b")
COINC = ("#cbd5e1", "#475569")
ARMC = ("#bfdbfe", "#1d4ed8")     # 조립 그림에서 추 팔·뚜껑(출력 부품)을 웜기어와 구별하는 파랑


def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


@lru_cache(None)
def _views():
    S = statics()
    mv = movers(TH_FIG)
    items = [(k, v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")]
    items += [("arm", arm_asm(A_FIG)), ("lid", lid_asm(A_FIG)), ("pins", pins_asm(A_FIG)), ("coins", coins_asm(A_FIG)),
              ("armRest", arm_asm(-90.0)), ("lidRest", lid_asm(-90.0)), ("armTop", arm_asm(90.0)), ("lidTop", lid_asm(90.0))]
    return {k: _front(v) for k, v in items}, {k: _side(v) for k, v in items}


def _draw_front(f, fr):
    f.printed(fr["bracket"], 0.9)
    f.printed(fr["capR"], 0.95)
    f.printed(fr["capL"], 0.95)
    f.path(fr["skR"], *SKC, 0.8, 0.5)
    f.path(fr["skL"], *SKC, 0.8, 0.5)
    f.printed(fr["gear"], 0.95)
    f.printed(fr["worm"], 0.95, "hp2")
    f.path(fr["knob"], *SKC, 0.9)
    f.skewer_end(XG, YG, "", 0)
    f.path(fr["ring"], *RINGC, 1.0)
    f.path(fr["arm"], *ARMC, 1.6, 0.95)
    f.path(fr["coins"], *COINC, 0.8, 0.6)
    f.path(fr["lid"], *ARMC, 1.2, 0.97)
    f.path(fr["pins"], *SKC, 0.9)


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 700)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 파랑 = 추 팔과 뚜껑(출력 부품), 갈색 = 꼬치, 회청 = 멈춤 고리, 회색 = 동전. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    sc = 2.9
    f.at(350, 590, sc)
    f.text(f.xy(0, 0)[0], 72, "앞에서 본 모습(추 팔이 오른쪽으로 올라가는 중)", "t", px=True)
    f.board(cols=("A", "U"), rows=(2, 15))
    _draw_front(f, fr)
    f.path(fr["armRest"], "none", "#64748b", 1.0, 1.0, dash="4 3")
    f.path(fr["armTop"], "none", "#64748b", 1.0, 1.0, dash="4 3")
    f.skewer_end(*K.hole(HOLE_FIX), HOLE_FIX, dy=-8.5)
    for sx, h in zip((-1, 1), HOLE_CAP):
        x_, y_ = K.hole(h)
        f.skewer_end(x_, y_, h, dy=-8.5)
    f.text(XG + 8, YG - 8, HOLE_G, "hn", "start")
    f.arc_arrow(XG, YG, 22, 20, 100)
    f.label(XG + 22 * math.cos(math.radians(60)), YG + 22 * math.sin(math.radians(60)), 38, 86, "웜기어: 앞에서 보아 반시계", "start", "s")
    f.label(ARM_L * math.cos(math.radians(A_FIG)), YG + ARM_L * math.sin(math.radians(A_FIG)), 48, 150, "추 팔(끝에 동전 주머니)", "start", "s")
    f.label(-15, 66, -98, 78, "웜(나사, 손잡이와 한 몸)", "start", "s")
    f.label(-CAP_X, 50, -98, 30, "덮개(2개)", "start", "s")
    f.label(XG + R_PIN_MID * math.cos(math.radians(P0 + 41.0)), YG + R_PIN_MID * math.sin(math.radians(P0 + 41.0)), -55, 135, "웜기어 앞의 핀", "end", "s")
    f.label(CR_X1 + 3, YW_F + KNOB_R * math.cos(math.radians(TH_FIG)), 75, 100, "손잡이 꼬치", "start", "s")
    f.label(XG - 4, YG + 28, -98, 150, "받침 판", "start", "s")
    f.text(40, 625, "점선 = 맨 아래·맨 위에 있을 때의 추 팔", "s", "start", px=True)
    # ── 오른쪽 옆 ──
    f.at(745, 640, 2.35)
    f.text(f.xy(25, 0)[0], 66, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 22, 0, 158), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["bracket"], 0.9)
    for k in ("skF", "skG", "skL", "skR"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["gear"], 0.9)
    f.printed(sd["worm"], 0.8, "hp2")
    f.printed(sd["capL"], 0.9)
    f.path(sd["knob"], *SKC, 0.9)
    f.path(sd["ring"], *RINGC, 1.0)
    f.path(sd["arm"], *ARMC, 1.2, 0.95)
    f.path(sd["coins"], *COINC, 0.8, 0.6)
    f.path(sd["lid"], *ARMC, 1.2, 0.95)
    f.path(sd["pins"], *SKC, 0.9)
    f.line(-3, YG, 70, YG, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    X, Y = f.xy(ZW, YW_F)
    f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="3.5" fill="#2563eb"/>')
    f.label(ZW + 1, YW_F - 1, 62, YW_F - 18, "웜 축", "start", "s")
    f.label(60, YG, 66, YG + 10, "웜기어 축", "start", "s")
    f.label(AZ0 + 2, YG - 10, 62, 70, "추 팔", "start", "s")
    f.dimension(0, 160, AZ0, 160, f"{AZ0:g}", off=(0, -6))
    f.text(-3, 16, "뒤판", "s")
    lines = [f"꼬치: {SK_G} mm 는 {HOLE_G}(웜기어·추 팔 축), {SK_FIX} mm 는 {HOLE_FIX}(받침 고정), {SK_CAP} mm 2개는 {HOLE_CAP[0]}·{HOLE_CAP[1]}(덮개), {KNOB_LEN} mm 는 손잡이, {PIN_LEN} mm 2개는 뚜껑 못. 멈춤 고리 2 mm 1개. 100원 동전 {N_COIN}개.",
             "손잡이를 오른쪽에서 보아 시계 방향으로 돌리면 웜기어가 반시계로 천천히 돌아요(24 : 1). 핀이 팔을 올리다가 꼭대기를 넘으면 팔이 툭 떨어져요."]
    for i, ln in enumerate(lines):
        f.text(20, 676 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    def note(x, y, lines, anchor="middle"):
        for k, ln in enumerate(lines):
            f.text(x, y + 15 * k, ln, "s", anchor, px=True)
    # ── 1행: 웜기어, 웜기어 옆, 추 팔, 뚜껑 ──
    title(130, 58, "웜기어 앞에서 (1개)")
    f.at(130, 170, 2.0)
    f.printed(_front(gear_local()))
    f.path(circ(RG, 192), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.path(pin_sector(), "none", "#7c2d12", 1.4)
    f.dimension(-RG_TIP, -RG_TIP - 6, RG_TIP, -RG_TIP - 6, f"이끝 Ø{2 * RG_TIP:g}", off=(0, 15))
    note(130, 278, [f"이 {NG}개, 모듈(이 크기) {MOD:g}, 피치원 Ø{2 * RG:g}(파란 점선)", f"가운데 구멍 Ø{K.TURN_D:g}(도는 구멍)",
                    f"작은 부채꼴 = 핀(반지름 {R_PIN0:g}~{R_PIN1:g})"])
    title(330, 58, "웜기어 옆에서")
    f.at(300, 190, 4.0)
    zz = gear_local()
    f.printed(K.D.man_project(tf(zz, [[0, 0, 1, GW / 2], [0, 1, 0, 0], [-1, 0, 0, 0]])).intersection(box(-1, -2, 30, 32)))
    note(330, 278, [f"왼쪽이 뒷면(뽑을 때 바닥)", f"이 폭 {GW:g}, 앞 받침 + 핀 {Z_PIN1 - ZW - GW / 2:.1f}"])
    title(520, 58, "추 팔 앞에서 (1개, 한 몸)")
    f.at(500, 165, 2.4)
    f.printed(_front(arm_local()))
    f.path(window_shape(), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.dimension(0, -25, ARM_L + BLOCK_R, -25, f"{ARM_L + BLOCK_R:g}", off=(0, 14))
    note(560, 278, [f"창(호 모양 구멍) {2 * WIN_HALF:g}°, 반지름 {WIN_R0:g}~{WIN_R1:g}", f"가운데 구멍 Ø{K.TURN_D:g}(도는 구멍)", f"동전 주머니 Ø{POCKET_D:g}, 깊이 {POCKET_H:.1f}",
                    f"못 구멍 Ø{K.FIT_D:g}(깊이 {PIN_DEEP:g}) 두 개, 허브 두께 {HUB_T:g}"])
    title(840, 58, "뚜껑 (1개)")
    f.at(840, 165, 2.4)
    f.printed(affinity.translate(_front(lid_local()), -ARM_L, 0))
    f.dimension(-BLOCK_R, -25, BLOCK_R, -25, f"Ø{2 * BLOCK_R:g}", off=(0, 14))
    note(840, 278, [f"두께 {LID_T:g}", f"못 구멍 Ø{K.FIT_D:g} 두 개"])
    # ── 2행: 웜 ──
    title(200, 335, "웜 + 손잡이 옆에서 (1개, 한 몸)")
    f.at(110, 440, 2.4)
    f.printed(_front(worm_local()))
    f.dimension(XL, -RW_TIP - 3, X_JR0, -RW_TIP - 3, f"나사 {X_JR0 - XL:.1f}", off=(0, 14))
    f.dimension(-RW_TIP - 4, -RW_TIP, -RW_TIP - 4, RW_TIP, f"Ø{2 * RW_TIP:g}", off=(-24, -16))
    note(200, 525, [f"오른나사 1줄(조립한 모습), 한 바퀴에 {P_AX:.2f} mm 나아가요", f"양 끝 굴대 Ø{2 * J_R:g}, 굵은 목 Ø{2 * NECK_R:g}",
                    f"맨 오른쪽 손잡이 구멍 Ø{K.FIT_D:g}(깊이 {CR_X1 - KNOB_X0:g}), 45° 원뿔은 팔의 원뿔 자리에 앉아요"])
    title(800, 335, "웜 뽑는 자세 (손잡이 바깥 면이 바닥)")
    f.at(780, 560, 2.0)
    wp = worm_print_f()
    f.printed(K.D.man_project(tf(wp, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])))
    htot = wp.bounding_box()[5]
    f.dimension(20, 0, 20, htot, f"{htot:.1f}", off=(18, 4))
    # ── 3행: 받침, 덮개 ──
    title(130, 600, "받침 앞에서 (1개)")
    ymin = F2(_front(bracket_asm())).bounds[1]
    f.at(130, 760, 2.0)
    f.printed(affinity.translate(F2(_front(bracket_asm())), 0, -ymin))
    f.path(K.fit_hole(XG, YG - ymin), "#ffffff", "#9a3412", 1.0)
    f.path(K.fit_hole(_xf, _yf - ymin), "none", "#9a3412", 1.0, dash="2 2")
    f.dimension(-ARM_OUT, -5, ARM_OUT, -5, f"{2 * ARM_OUT:g}", off=(0, 14))
    f.label(XG, YG - ymin, 10, YG - ymin + 10, f"{HOLE_G} Ø{K.FIT_D:g}", "start", "s")
    f.label(_xf, _yf - ymin, 14, _yf - ymin + 4, f"{HOLE_FIX}(막힌 구멍)", "start", "s")
    title(350, 600, "받침 옆에서 (왼쪽이 바닥)")
    f.at(310, 760, 2.0)
    f.printed(affinity.translate(_side(bracket_asm()), 0, -PL_Y0))
    f.dimension(0, -4, Z_BOSS, -4, f"둥근 기둥 {Z_BOSS:g}", off=(0, 14))
    note(350, 805, [f"앞뒤 길이 {ARM_Z1:g}, 위에 반달 홈 Ø{2 * BORE_R:g}(위가 뾰족)"])
    title(600, 600, "덮개 옆에서 (2개)")
    f.at(540, 700, 2.4)
    f.printed(affinity.translate(_side(cap_asm(1)), 0, -CAP_Y0))
    note(600, 740, [f"길이 {ARM_Z1:g}, 높이 {CAP_Y1 - CAP_Y0:g}", f"꼬치 구멍 Ø{K.FIT_D:g} 는 앞뒤로 뚫림", "홈이 위를 보게 뽑아요"])
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_G} mm 1개({HOLE_G}), {SK_FIX} mm 1개({HOLE_FIX}), {SK_CAP} mm 2개({HOLE_CAP[0]}·{HOLE_CAP[1]}), {KNOB_LEN} mm 1개(손잡이), {PIN_LEN} mm 2개(뚜껑 못)",
             f"멈춤 고리(공용) 2 mm 1개(추 팔 앞). 더 살 것: 100원 동전 {N_COIN}개(추).",
             "뽑을 부품: 웜기어·추 팔·뚜껑·웜·받침 각 1개, 덮개 2개. 모두 서포트 없이 뽑아요(웜은 세워서, 브림을 켜요)."]
    for i, ln in enumerate(rows_):
        f.text(30, 900 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-68, 5.5, 78, K.BASE_TOP)
    th0 = theta_of_phi(PHI0)
    arm0, lid0, pins0 = _front(arm_asm(-90.0)), _front(lid_asm(-90.0)), _front(pins_asm(-90.0))
    mv = movers(th0)
    br, gr, ring, wm, kn = _front(statics()["bracket"]), _front(mv["gear"]), fr["ring"], _front(mv["worm"]), _front(mv["knob"])
    caps = unary_union([fr["capL"], fr["capR"]])
    coins = _front(coins_asm(-90.0))
    z_g0 = ZW - GW / 2
    steps = [
        dict(cap=f"받침을 {HOLE_G}·{HOLE_FIX} 에 대고 {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로, {SK_G} mm 꼬치를 {HOLE_G} 로 밀어 넣어요.",
             new=[br], old=[base], sk=[HOLE_FIX, HOLE_G],
             stack=[("뒤판", K.BOARD_T, "board"), (f"받침 판·기둥 ~{Z_BOSS:g}", Z_BOSS, "new"), ("앞으로", SK_G - K.BOARD_T - Z_BOSS, "gap")], stack_title=f"{HOLE_G} 꼬치 옆모습({SK_G} mm)"),
        dict(cap="웜기어를 핀 기둥이 앞으로 오게 꼬치에 끼워 둥근 기둥 끝에 닿게 해요.",
             new=[gr], old=[base, br], sk_old=[HOLE_FIX, HOLE_G],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 판·기둥", Z_BOSS, "old"), ("", G_BACK_GAP, "gap"), ("웜기어", GW, "new"), ("앞 받침 + 핀", Z_PIN1 - ZW - GW / 2, "new")], stack_title=f"{HOLE_G} 꼬치 옆모습"),
        dict(cap="무대를 뒤로 눕혀요. 웜을 손잡이가 오른쪽에 오게 들고 바닥판 쪽에서 밀어 넣어 양 끝 굴대를 두 팔의 반달 홈에 넣어요. 나사산이 웜기어 이 사이로 들어가요.",
             new=[wm], old=[base, br, gr], sk_old=[HOLE_FIX, HOLE_G], arrows=[(-8, YW_F - 28, -8, YW_F - 14)]),
        dict(cap=f"눕힌 채 덮개 두 개를 두 팔 아래에 대고 {SK_CAP} mm 꼬치를 앞에서 덮개를 지나 {HOLE_CAP[0]}·{HOLE_CAP[1]} 까지 꽂아요. 무대를 다시 세워요.",
             new=[caps], old=[base, br, gr, wm], sk=list(HOLE_CAP), sk_old=[HOLE_FIX, HOLE_G],
             stack=[("뒤판", K.BOARD_T, "board"), ("덮개(꼬치가 앞뒤로 꿰뚫음)", ARM_Z1, "new")], stack_title=f"덮개 꼬치 옆모습({SK_CAP} mm)"),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아요.",
             new=[kn], old=[base, br, gr, wm, caps], sk_old=[HOLE_FIX, HOLE_G] + list(HOLE_CAP)),
        dict(cap="추 팔을 주머니가 아래로 오게 끼우고 앞에서 2 mm 멈춤 고리를 끼워요. 핀 기둥이 팔 허브의 창 안에 들어가요.",
             new=[arm0, ring], old=[base, br, gr, wm, caps, kn], sk_old=[HOLE_FIX, HOLE_G] + list(HOLE_CAP),
             stack=[("팔 허브", HUB_T, "new"), ("", GAP_RING, "gap"), ("멈춤 고리", RING_T, "ring")], stack_title=f"{HOLE_G} 꼬치 앞쪽(웜기어 앞 받침 끝 {Z_PED1:g} 부터)"),
        dict(cap=f"동전 {N_COIN}개를 쌓아 주머니에 넣고 뚜껑을 덮은 뒤 {PIN_LEN} mm 꼬치 두 개로 눌러 닫아요.",
             new=[lid0, pins0], old=[base, br, gr, wm, caps, kn, arm0, ring, coins], sk_old=[HOLE_FIX, HOLE_G] + list(HOLE_CAP)),
        dict(cap="손잡이를 오른쪽에서 보아 시계 방향으로 천천히 돌려요. 웜기어가 반시계로 돌고 팔이 올라갔다가 툭 떨어져요.",
             old=[base, br, gr, wm, caps, kn, arm0, ring, coins, lid0, pins0], sk_old=[HOLE_FIX, HOLE_G] + list(HOLE_CAP), spin=[(XG, YG, 22, 20, 100)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(2, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로."""
    th0 = theta_of_phi(PHI0)
    a = arm_dynamics()
    Ar = -90.0 - a["psi"]
    return dict(
        turn=0,
        view=dict(az=-30, el=20, zoom=1.35),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_G} mm 1개, {SK_FIX} mm 1개, {SK_CAP} mm 2개, {KNOB_LEN} mm 1개, {PIN_LEN} mm 2개. 100원 동전 {N_COIN}개도 준비해요.", add=[]),
            dict(text=f"받침의 넓은 판을 뒤판 앞면에 대고 판의 꼬치 구멍을 {HOLE_G}·{HOLE_FIX} 구멍에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로, {SK_G} mm 꼬치를 뒤에서 {HOLE_G} 로 끝까지 밀어 넣어요.",
                 add=[dict(kind="print", file="066-bracket.stl", solid=f_bracket()),
                      dict(kind="skewer", len=SK_FIX, at=HOLE_FIX, solid=skewer_fix()),
                      dict(kind="skewer", len=SK_G, at=HOLE_G, solid=skewer_G())]),
            dict(text="웜기어를 핀 기둥이 앞으로 오게 꼬치에 끼워 받침의 둥근 기둥 끝에 닿게 해요.",
                 add=[dict(kind="print", file="066-gear.stl", solid=f_gear(PHI0))]),
            dict(text="받침 팔의 반달 홈은 아래가 열려 있어 세운 무대에서는 웜이 빠져요. 무대를 뒤로 눕혀(뒤판 뒷면이 책상 쪽) 놓아요. 웜을 손잡이가 오른쪽에 오게 들고 바닥판 쪽에서 밀어 넣어, "
                      "양 끝의 굴대(웜 양 끝에 달린 가는 막대 부분)를 두 팔의 반달 홈에 넣어요. 나사산이 웜기어 이 사이로 들어가야 해요(안 들어가면 손잡이를 조금 돌려요).",
                 add=[dict(kind="print", file="066-worm.stl", solid=f_worm(th0))]),
            dict(text=f"무대를 눕힌 채 덮개 두 개를 반달 홈이 웜 굴대를 감싸게 두 팔의 바닥판 쪽에 대요. {SK_CAP} mm 꼬치를 앞에서 덮개 구멍에 꽂아 뒤판의 {HOLE_CAP[0]}·{HOLE_CAP[1]} 구멍까지 눌러 넣어요(꼬치 앞끝이 덮개 앞면과 같게). 무대를 다시 세워요.",
                 add=[dict(kind="print", file="066-cap.stl", solid=f_cap(-1)),
                      dict(kind="print", file="066-cap.stl", solid=f_cap(1)),
                      dict(kind="skewer", len=SK_CAP, at=HOLE_CAP[0], solid=skewer_cap(-1)),
                      dict(kind="skewer", len=SK_CAP, at=HOLE_CAP[1], solid=skewer_cap(1))]),
            dict(text=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=KNOB_LEN, solid=f_knob(th0))]),
            dict(text="추 팔을 주머니가 아래로 오게 들고 가운데 구멍을 꼬치에 끼워요. 웜기어의 핀 기둥이 팔 허브의 창 안으로 들어가요. 앞에서 2 mm 멈춤 고리를 끼워 팔이 앞으로 빠지지 않게 해요.",
                 add=[dict(kind="print", file="066-arm.stl", solid=arm_asm(Ar)),
                      dict(kind="ring", t=2, solid=ring_G())]),
            dict(text=f"100원 동전 {N_COIN}개를 쌓아 주머니에 넣고 뚜껑을 덮어요. {PIN_LEN} mm 꼬치 두 개를 뚜껑 구멍으로 더 안 들어갈 때까지 눌러 박아요.",
                 add=[dict(kind="buy", label=f"100원 동전 {N_COIN}개(쌓아서)", solid=coins_asm(Ar)),
                      dict(kind="print", file="066-lid.stl", solid=lid_asm(Ar)),
                      dict(kind="skewer", len=PIN_LEN, solid=pin_local(-1).rotate((0, 0, Ar)).translate((XG, YG, 0.0))),
                      dict(kind="skewer", len=PIN_LEN, solid=pin_local(1).rotate((0, 0, Ar)).translate((XG, YG, 0.0)))]),
            dict(text="손잡이를 오른쪽에서 보아 시계 방향으로 천천히 돌려요. 웜기어가 앞에서 보아 반시계로 돌고, 팔이 올라갔다가 꼭대기를 넘는 순간 툭 떨어져요. 손잡이를 24바퀴 돌리면 웜기어가 한 바퀴 돌아요.", add=[]),
        ])
