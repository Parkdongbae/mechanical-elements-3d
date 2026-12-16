# 067 텀블러를 이용한 점프 운동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m067.ts, kit/k067.ts, 설계표 docs/mm507-sheets/067.md 를 따라 만듦.
# 웜(구동) → 웜기어 B(천천히 돎) → B 와 한 몸인 축 목의 핀 C → 반쯤 잘린 속 빈 축(텀블러 E 의 뒤에 붙은 반원 벽) → 반달 추 E(텀블러).
#   핀 C 가 반원 벽의 한쪽 끝을 밀어 추를 들어 올려요. 추의 무게중심이 꼭대기(가운데)를 넘으면 무게가 추를 앞으로 돌려,
#   추는 핀보다 먼저 「툭」 떨어져 반원 벽의 다른 끝이 핀에 부딪힐 때까지 반 바퀴 가까이 쏟아져요(점프). 핀이 따라잡을 때까지 아래에서 쉬어요.
#   웜이 스스로 잠기는 기어라 추가 떨어져 부딪혀도 B 는 밀려 돌지 않아요.
# 웜·웜기어·받침·덮개는 031(웜과 웜기어) 번호 파일의 방식을 이 파일 안으로 베껴 와서(가져다 쓰지 않음) 이 수 24 로 다시 만들고,
#   모델처럼 「031 배치(웜이 위)를 앞에서 보아 180° 돌린」 자리(웜이 웜기어 아래)에 둬요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 「아래 배치」 입체(웜·웜기어·받침·덮개)는 먼저 로컬 좌표(웜기어 가운데가 원점, 웜이 위 y = CD)로 만들고 glob() 으로 180° 돌려 K9 에 놓아요.
#   웜 로컬: 원점 = 웜 가운데, x = 웜 축, 각 ψ 는 +y 에서 +z 쪽으로. 웜기어 로컬: 원점 = 웜기어 가운데 면, z = 축.
# 텀블러·뚜껑·동전은 처음부터 조립 좌표(x·y 는 K9 가운데로 옮기기만, z 는 그대로)로 만들어요. 텀블러 로컬 각 = 모델 k067 의 추 윤곽 그대로.
# 앞뒤(z) 쌓기(K9 꼬치): 뒤판 −6~0 · 받침 판 0~6 · 받침 기둥 ~29 · 웜기어 29~37 · 축 목과 핀 C 37~45.5 · 반원 벽 38~46 · 추 판 46~49.6 ·
#   동전 뚜껑 49.6~55.5 · 멈춤 고리 55.7~57.7 · 꼬치 끝 59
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

NO = 67
NAME = "텀블러를 이용한 점프 운동"
MODEL = "m067"

DEG = math.pi / 180

# ═════════════════ 맞물림 치수(031 방식, 이 수만 모델의 24) ═════════════════
MOD = 2.5                        # 모듈(모델 0.05 × 50 — 모델과 같음)
P_AX = math.pi * MOD             # 웜 축 방향 피치 = 웜기어 이 간격 7.854
NG = 24                          # 웜기어 잇수(모델과 같음)
RG = NG * MOD / 2                # 웜기어 피치 반지름 30(모델 0.6 × 50 과 같음)
RW = 10.0                        # 웜 피치 반지름(모델 6 → 10: 굴대 자리, 굵은 이, 확실한 스스로 잠김)
CD = RG + RW                     # 두 축 사이 거리 40(모델 36)
A_R = 45.0 * DEG                 # 웜 나사산 옆면 각(축 단면): 오른쪽 — 세워 뽑을 때 아래를 봐요
A_L = 20.0 * DEG
S_W = 3.6                        # 웜 나사산 두께(피치 반지름에서, 축 방향)
ADD_W = 2.0
DED_W = 2.5
RW_TIP = RW + ADD_W              # 12
RW_ROOT = RW - DED_W             # 7.5
CLR = 0.3                        # 이 사이 틈(한쪽, 옆면에 수직) — 031 은 0.25. 웜기어가 앞뒤로 0.4 mm 밀려도 안 겹치게
TIP_CLR = 0.5
RG_TIP = CD - RW_ROOT - 0.7      # 웜기어 이끝 반지름 31.8(웜 뿌리와 0.7 mm)
RG_ROOT = CD - RW_TIP - TIP_CLR  # 웜기어 이뿌리 반지름 27.5
GW = 8.0                         # 웜기어 이 폭(앞뒤)
LEAD = math.atan(P_AX / (2 * math.pi * RW))   # 리드각 7.1°

# ═════════════════ 자리 ═════════════════
HOLE_G = "K9"                    # 웜기어·추 꼬치 (0, 100) — 모델 축 C (0, 97.5) 에서 2.5 mm 올림
HOLE_FIX = "K11"                 # 받침 고정 꼬치 (0, 120)
HOLE_CAP = ("H4", "N4")          # 덮개 꼬치 (∓30, 50)
XG, YG = K.hole(HOLE_G)
XW, YW = 0.0, CD                 # 웜 축(로컬) — 조립하면 (0, 60)
YW_G = YG - CD
XF, YF = 0.0, YG - K.hole(HOLE_FIX)[1]        # 받침 고정 꼬치(로컬) −20
CAP_X = 30.0
CAP_HY = YG - K.hole(HOLE_CAP[0])[1]          # 덮개 꼬치(로컬 y) 50 = 웜 축 + 10
ZW = 33.0                        # 웜 축 = 웜기어 가운데 면(뒤판 앞면에서). 손잡이 꼬치가 뒤판에서 12 mm 이상 떨어지게

# 웜(로컬 x)
ARM_IN, ARM_OUT = 24.0, 36.0
AX_GAP = 0.3
XL = -(ARM_IN - AX_GAP)          # 웜 왼끝 면 −23.7
XC = ARM_IN + RW_ROOT            # 오른쪽 45° 원뿔 꼭짓점 31.5
J_R = 3.9                        # 굴대 반지름(Ø7.8 — 덮개 꼬치 구멍 아래 살 2 mm 를 지키는 한도: 옆으로 밀 때 층 사이 응력 12 N/mm² 아래, shaft_stress 검사)
BORE_R = J_R + 0.2
X_JR0 = XC - J_R
X_LJ = -(ARM_OUT + 0.5)          # 왼 굴대 끝 −36.5

# 받침
PL_T = 6.0
STEM_W = 16.0
PL_Y0 = YF - 8.0                 # −28
ARM_Y0 = YW - 13.0               # 27
ARM_Z1 = ZW + 10.0               # 팔·덮개 앞면 43(추 판 뒤 46 보다 뒤)
BAR_Y1 = YW + 7.5
BAR_X = ARM_IN - 0.3
G_Z0 = ZW - GW / 2               # 웜기어 뒷면 29 = 받침 기둥 앞 끝
BOSS_R = 6.0                     # K9 둘레 받침 기둥(꼬치를 29 mm 까지 꼭 잡아요)
FIX_BOSS_R, FIX_BOSS_Z = 5.5, 11.5
SK_FIX = 15
FIX_DEPTH = SK_FIX - K.BOARD_T + 0.5

# 덮개(웜 아래에서 반달 홈을 덮는 두 덮개를 아래 막대로 이은 한 몸): 웜을 먼저 얹어 함께 들어 올려 대요
CAP_Y0 = YW
CAP_Y1 = YW + 17.0               # 아랫면(웜 이끝 52 보다 5 mm 아래)
CAP_BAR_T = 2.5                  # 두 덮개를 잇는 아래 막대 두께(웜 이끝과 2.5 mm)
SK_CAP = 45                      # H4·N4 꼬치: 뒤판 6 + 덮개 속 39
CAP_HOLE_Z1 = SK_CAP - K.BOARD_T + 0.5

# 손잡이(웜과 한 몸). 추가 쓸고 지나는 원(반지름 55) 밖까지 굵은 목으로 빼냈어요
CR_X0 = ARM_OUT + 0.5            # 목(허브) 안쪽 면 36.5
CR_X1 = 66.0                     # 바깥 면
PAD_T = 8.5                      # 손잡이 판 두께(바깥 면에서)
CR_HUB_R = 8.0
CR_ARM_T = 5.0
CR_ARM_W = 12.0
KNOB_R = 18.0                    # 손잡이 꼬치 구멍이 웜 축에서 떨어진 거리
PAD_R = 6.0
KNOB_FLOOR = 2.0
KNOB_LEN = 25
KNOB_X0 = CR_X1 - PAD_T + KNOB_FLOOR   # 손잡이 꼬치 안쪽 끝 59.5

# 웜기어 몸
G_RIM_IN = RG_ROOT - 4.0         # 테 안쪽 반지름 23.5
G_DISC_R = 15.5                  # 가운데 원판(핀 C 가 이 위에 서요)
G_SPOKES, G_SPOKE_W = 6, 5.0
G_ZF = ZW + GW / 2               # 웜기어 앞면 37

# 축 목과 핀 C(웜기어와 한 몸) — 모델의 「축 C 에 박힌 핀」
ZE0 = ZW + RW_TIP + 1.0          # 추 판 뒷면 46(웜 앞 끝 45 보다 1 mm 앞)
R_COL = 7.0                      # 축 목 반지름
COL_Z1 = ZE0 - 0.2               # 축 목·핀 앞 끝 45.8(웜기어가 앞으로 밀려도 0.4 mm 만 가게)
R_PIN = 12.8                     # 핀 바깥 끝 반지름
PIN_HALF = 18.0                  # 핀 반각(도): 옆면이 반지름 방향인 쐐기. 추가 떨어져 부딪히는 핀이라 굵게(뿌리 폭 4.7 mm) — 노는 각 144° 는 모델 145.5° 와 거의 같음
PIN_A = 0.0                      # 웜기어 로컬에서 핀 방향

# 반쯤 잘린 속 빈 축 = 추 판 뒤에 붙은 반원 벽(추와 한 몸)
W_R0, W_R1 = R_COL + 0.5, 13.5   # 벽 안·바깥 반지름
W_Z0 = G_ZF + 1.0                # 벽 뒤 끝 38(웜기어 앞면과 1 mm)
EPS_A = 0.2                      # 그림·겹침 검사에서 핀과 벽 사이에 두는 각 틈(도) — 닿은 면을 0 부피로 재려고

# 추 판 E
T_E = 3.6
ZE1 = ZE0 + T_E                  # 49.6
TUMBLER_R = 1.1 * K.UNIT         # 바깥 호 반지름 55
HUB_DISC = 14.0                  # 허브 둘레를 이만큼 둥글게 채움(벽 바깥 13.5 를 받침)
HEX_A = 10.0                     # 뚜껑 육각 돌기(마주 보는 변 사이)
HEX_CLR = 0.2

# 동전 뚜껑(100원 동전 추 주머니 2칸)
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_STACK, N_POCKET = 2, 2
N_COIN = N_STACK * N_POCKET
POCKET_R = COIN_D / 2 + 0.4
POCKET_H = N_STACK * COIN_T + 0.4
LID_FRONT = 2.0
ZL1 = ZE1 + POCKET_H + LID_FRONT   # 55.5
POCKET_RC = 36.0                 # 동전 칸 가운데 반지름
POCKET_DA = 24.0                 # 두 칸이 무게중심 방향 양옆으로 벌어진 각(도)

# 멈춤 고리·K9 꼬치
RING_T = 2.0
GAP_RING = 0.2
RING_Z0 = ZL1 + GAP_RING
SK_G = 65                        # K9 꼬치: 뒤판 6 + 앞 59

PLA = 1.24e-3                    # g/mm³(속까지 꽉 찬 PLA 로 셈)
MU = 0.4                         # 꼬치와 출력 구멍 사이 마찰 계수(넉넉히 크게)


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
    m = mf.Manifold.cylinder(x1 - x0, r, r if r1 is None else r1, seg)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def teardrop(cx, cy, r, deg=0.0):
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def cs(poly):
    return K.CM.cross_section(poly)


def glob(m):
    """로컬(웜기어 가운데 원점, 웜이 위) → 조립 자리(앞에서 보아 180° 돌려 K9 에)"""
    return m.rotate((0, 0, 180)).translate((XG, YG, 0))


def sector(r0, r1, a0, a1, n=64):
    """반지름 r0~r1, 각 a0~a1(도) 고리 조각 — 옆면이 반지름 방향"""
    outer = [(r1 * math.cos(math.radians(a0 + (a1 - a0) * k / n)), r1 * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]
    inner = [(r0 * math.cos(math.radians(a1 - (a1 - a0) * k / n)), r0 * math.sin(math.radians(a1 - (a1 - a0) * k / n))) for k in range(n + 1)]
    return Polygon(outer + inner)


def bb_hit(a, b):
    """두 입체의 둘레 상자가 겹치나(겹침 검사를 빨리)"""
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] < B[i + 3] and B[i] < A[i + 3] for i in range(3))


def ovl(a, b):
    return vol(a ^ b) if bb_hit(a, b) else 0.0


# ═════════════════ 웜(031 방식) ═════════════════
def thread_r(u, grow=0.0, tip=RW_TIP):
    hr = S_W / 2 + grow / math.cos(A_R)
    hl = S_W / 2 + grow / math.cos(A_L)
    u = (u + P_AX / 2) % P_AX - P_AX / 2

    def one(v):
        return min(RW + (hr - v) / math.tan(A_R), RW + (hl + v) / math.tan(A_L))
    r = max(one(u), one(u - P_AX), one(u + P_AX))
    return min(tip, max(RW_ROOT, r))


def worm_section(grow=0.0, tip=RW_TIP, x0=XL, n=240):
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = thread_r(x0 - P_AX / 2 + P_AX * psi / (2 * math.pi), grow, tip)
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


def thread_body(grow=0.0, tip=RW_TIP, x0=XL, x1=X_JR0 + 0.01, n=240, deg_per_div=6.0):
    """나사산 몸(왼나사) — 단면을 비틀어 밀어 만듦(웜 로컬)"""
    h = x1 - x0
    twist = -360.0 * h / P_AX
    ndiv = int(math.ceil(abs(twist) / deg_per_div))
    m = mf.Manifold.extrude(cs(worm_section(grow, tip, x0, n)), h, ndiv, twist)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


def right_cone(grow=0.0):
    x0 = XL - 1.0
    return cyl_x(0, 0, x0, XC + grow, XC + grow - x0, 0.0, 128)


@lru_cache(None)
def worm_teeth():
    return thread_body() ^ right_cone()


def crank_local():
    """손잡이(웜 로컬, 오른쪽 끝): 굵은 목(허브)이 추가 쓸고 지나는 원 밖까지 나가고, 끝의 판에 손잡이 꼬치 구멍"""
    hub = cyl_x(0, 0, CR_X0, CR_X1, CR_HUB_R)
    arm = K.prism(LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48), 0, CR_ARM_T)
    pad = K.prism(circ(PAD_R, 64, KNOB_R, 0), 0, PAD_T)
    hole = K.prism(K.fit_hole(KNOB_R, 0), -1.0, PAD_T - KNOB_FLOOR)
    return hub + tf(arm + pad - hole, [[0, 0, -1, CR_X1], [1, 0, 0, 0], [0, -1, 0, 0]])


@lru_cache(None)
def worm_local():
    m = worm_teeth()
    m = m + cyl_x(0, 0, X_JR0 - 0.5, CR_X0 + 0.5, J_R)
    m = m + cyl_x(0, 0, X_LJ, XL + 0.5, J_R)
    return m + crank_local()


def worm_print():
    """뽑는 자세: 손잡이 바깥 면이 바닥, 웜이 위로 섬"""
    return tf(worm_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, CR_X1]])


def worm_loc(theta=0.0, dy=0.0):
    return worm_local().rotate((theta, 0, 0)).translate((XW, YW + dy, ZW))


def worm_asm(theta=0.0, dy=0.0):
    """조립 자리. theta = 로컬 +x 둘레로 돈 각(도)"""
    return glob(worm_loc(theta, dy))


def worm_teeth_loc(theta=0.0, dy=0.0):
    return worm_teeth().rotate((theta, 0, 0)).translate((XW, YW + dy, ZW))


def knob_loc(theta=0.0, dy=0.0):
    m = cyl_x(KNOB_R, 0, KNOB_X0, KNOB_X0 + KNOB_LEN, K.SKEWER_D / 2, seg=32)
    return m.rotate((theta, 0, 0)).translate((XW, YW + dy, ZW))


def knob_skewer(theta=0.0):
    return glob(knob_loc(theta))


# ═════════════════ 웜기어(031 방식으로 이를 팜) ═════════════════
def phi_of(theta):
    """웜 각(도) → 웜기어 각(도, 앞에서 보아 반시계 +)"""
    return -theta / NG


def theta_of(phi):
    return -phi * NG


HOB_DTH = 6.0
HOB_TH = 1000.0                  # 웜을 ±몇 도 돌려 보나(웜기어 ±41.7° — 물림 자리 ±36.7° 를 다 지나게)
REACH_X = 19.0
HOB_Z = sorted({round(s_ * v, 3) for s_ in (-1, 1) for v in [0.25 + 0.5 * k for k in range(6)] + [2.95 + 0.135 * k for k in range(11)]} | {0.0})
HOB_T = [(k / 36) ** 1.7 for k in range(37)]
SPACE_A = 90.0
PITCH_A = 360.0 / NG             # 이 하나의 각 15°


@lru_cache(None)
def _long_cutter():
    return thread_body(CLR, RW_TIP + TIP_CLR, -42.0, 42.0, n=360, deg_per_div=4.0)


def _wedge(a_mid, half, r=60.0):
    a0, a1 = math.radians(a_mid - half), math.radians(a_mid + half)
    return Polygon([(0, 0)] + [(r * math.cos(a0 + (a1 - a0) * k / 16), r * math.sin(a0 + (a1 - a0) * k / 16)) for k in range(17)])


@lru_cache(None)
def hob_slice(h):
    win = box(-REACH_X, -RW_TIP - 1, REACH_X, -4.0)
    sec = K.D.man_slice(_long_cutter(), h).intersection(box(-42, -RW_TIP - 1, 42, -4.0)).simplify(0.002)
    wedge = _wedge(SPACE_A, 10.0)              # 이 사이 하나(반 폭 약 6.5°)보다 넉넉히: 옆 이는 그대로 남고 이 사이만 골라 써요
    n = int(round(2 * HOB_TH / HOB_DTH))
    out = []
    for i in range(n + 1):
        th = -HOB_TH + HOB_DTH * i
        w = affinity.translate(affinity.rotate(wedge, phi_of(th), origin=(0, 0)), 0, -CD).intersection(win)
        if w.is_empty:
            continue
        x0, _, x1, _ = w.bounds
        dx = P_AX * th / 360.0
        g = affinity.translate(sec.intersection(box(x0 - dx, -RW_TIP - 1, x1 - dx, -4.0)), dx, 0).intersection(w)
        if g.is_empty:
            continue
        out.append(affinity.rotate(affinity.translate(g, 0, CD), -phi_of(th), origin=(0, 0)))
    return unary_union(out)


def _arc_at(cut, r, amid, half=9.5, n=1900, merge=0.0):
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
    cut = hob_slice(h)
    near = cut.intersection(_wedge(SPACE_A, 6.5))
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
    V, rings = [], []
    ro = RG_TIP + 1.5
    for h in HOB_Z:
        _, prof = space_profile(h)
        a0t, a1t = prof[-1][1], prof[-1][2]
        ring = ([(r, a0) for r, a0, _ in prof] + [(ro, a0t - 1.5), (ro, a1t + 1.5)]
                + [(r, a1) for r, _, a1 in reversed(prof)])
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
    return mf.Manifold.batch_boolean([space_solid().rotate((0, 0, PITCH_A * k)) for k in range(NG)], mf.OpType.Add)


def ring2d():
    return circ(RG_TIP, 256).difference(circ(G_RIM_IN, 128))


@lru_cache(None)
def gear_teeth():
    return K.prism(ring2d(), -GW / 2, GW / 2) - gear_cut()


def gear_web2d():
    spokes = unary_union([LineString([(0, 0), ((G_RIM_IN + 1) * math.cos(2 * math.pi * (k + 0.5) / G_SPOKES),
                                               (G_RIM_IN + 1) * math.sin(2 * math.pi * (k + 0.5) / G_SPOKES))]).buffer(G_SPOKE_W / 2, 16)
                          for k in range(G_SPOKES)])
    return unary_union([spokes, circ(G_DISC_R, 96)]).intersection(circ(G_RIM_IN + 0.5, 128)).difference(K.turn_hole())


def pin2d():
    """핀 C(웜기어 로컬 평면): 축 목에서 반지름 방향으로 나온 쐐기"""
    return sector(R_COL - 0.3, R_PIN, PIN_A - PIN_HALF, PIN_A + PIN_HALF, 24)


@lru_cache(None)
def lug_local():
    """축 목 + 핀 C(웜기어 로컬, z 는 웜기어 가운데 면 기준)"""
    z0, z1 = GW / 2 - 0.01, COL_Z1 - ZW
    return K.prism(unary_union([circ(R_COL, 96), pin2d()]).difference(K.turn_hole()), z0, z1)


@lru_cache(None)
def gear_local():
    """웜기어 B(로컬, 가운데 면 z = 0): 이 테 + 바퀴살 6 + 가운데 원판 + 앞의 축 목과 핀 C(한 몸). 뒷면은 평평(받침 기둥에 닿음)"""
    m = K.prism(unary_union([ring2d(), gear_web2d()]), -GW / 2, GW / 2) - gear_cut()
    return m + lug_local()


def gear_print():
    """뽑는 자세: 평평한 뒷면이 바닥, 축 목과 핀이 위로"""
    return gear_local().translate((0, 0, GW / 2))


def gear_loc(phi=0.0, dy=0.0, dz=0.0):
    return gear_local().rotate((0, 0, phi)).translate((0, dy, ZW + dz))


def gear_asm(phi=0.0, dz=0.0):
    return glob(gear_loc(phi, 0.0, dz))


def gear_teeth_loc(phi=0.0, dy=0.0, dz=0.0):
    return gear_teeth().rotate((0, 0, phi)).translate((0, dy, ZW + dz))


def lug_asm(phi=0.0):
    return glob(lug_local().rotate((0, 0, phi)).translate((0, 0, ZW)))


def pin_angle(phi):
    """웜기어 각 → 핀 C 가 가리키는 조립 각(도, 앞에서 보아 +x 에서 반시계)"""
    return PIN_A + phi + 180.0


# ═════════════════ 받침·덮개(031 방식) ═════════════════
def plate2d():
    return unary_union([box(-STEM_W / 2, PL_Y0, STEM_W / 2, ARM_Y0 + 1),
                        box(-ARM_OUT, ARM_Y0, ARM_OUT, YW),
                        box(-BAR_X, YW - 1, BAR_X, BAR_Y1)])


def seat_cone(x_face, sgn, grow=AX_GAP):
    apex = x_face + sgn * (RW_ROOT + grow)
    x0 = x_face - sgn * 0.5
    r0 = RW_ROOT + grow + 0.5
    n = 101
    if sgn > 0:
        return cyl_x(YW, ZW, x0, apex, r0, 0.0, n)
    return cyl_x(YW, ZW, apex, x0, 0.0, r0, n)


def groove():
    rr = BORE_R - 0.1
    k = rr * math.sqrt(0.5)
    roof = Polygon([(-k, k), (0, rr * math.sqrt(2)), (k, k)])
    shape = unary_union([Point(0, 0).buffer(BORE_R / math.cos(math.pi / 192), 48), roof])
    return x_prism(affinity.translate(shape, YW, ZW), -ARM_OUT - 1, ARM_OUT + 1)


@lru_cache(None)
def bracket_local():
    """받침(로컬): 판 + 반달 홈 팔 둘 + K9 둘레 긴 기둥(웜기어 뒷면까지) + K11 막힌 기둥. 뽑는 자세도 같음(뒤판에 닿는 면이 바닥)"""
    m = K.prism(plate2d(), 0.0, PL_T)
    for sx in (-1, 1):
        m = m + bx(min(sx * ARM_IN, sx * ARM_OUT), max(sx * ARM_IN, sx * ARM_OUT), ARM_Y0, YW, 0.0, ARM_Z1)
    m = m + cyl_z(0, 0, PL_T - 0.01, G_Z0, BOSS_R, 64) + cyl_z(XF, YF, PL_T - 0.01, FIX_BOSS_Z, FIX_BOSS_R, 64)
    m = m - cyl_z(0, 0, -1.0, G_Z0 + 1.0, K.FIT_D / 2) - cyl_z(XF, YF, -1.0, FIX_DEPTH, K.FIT_D / 2)
    m = m - groove() - seat_cone(ARM_IN, +1)
    return m


def bracket_asm():
    return glob(bracket_local())


def bracket_print():
    return bracket_local().translate((0.0, -(PL_Y0 + YW) / 2, 0.0))


@lru_cache(None)
def cap_local(sx=1):
    m = bx(CAP_X - (ARM_OUT - ARM_IN) / 2, CAP_X + (ARM_OUT - ARM_IN) / 2, CAP_Y0, CAP_Y1, 0.0, ARM_Z1)
    m = m - cyl_x(YW, ZW, ARM_IN - 1, ARM_OUT + 1, BORE_R / math.cos(math.pi / 96), seg=96)
    m = m - seat_cone(ARM_IN, +1) - seat_cone(ARM_OUT, -1)
    m = m - K.prism(teardrop(CAP_X, CAP_HY, K.FIT_D / 2, 180.0), -1.0, CAP_HOLE_Z1)
    return m if sx > 0 else m.translate((-2 * CAP_X, 0, 0))


@lru_cache(None)
def cradle_local():
    """덮개 한 몸: 두 덮개 + 웜 밑을 지나는 아래 막대(웜 이끝에서 CAP_Y1 - CAP_BAR_T - (YW + RW_TIP) 띄움)"""
    xin = CAP_X - (ARM_OUT - ARM_IN) / 2
    bar = bx(-xin - 0.5, xin + 0.5, CAP_Y1 - CAP_BAR_T, CAP_Y1, 0.0, ARM_Z1)
    return cap_local(1) + cap_local(-1) + bar


def cap_asm():
    return glob(cradle_local())


def cap_print():
    """뽑는 자세: 아랫면(웜에서 먼 쪽)이 바닥, 두 반달 홈이 위를 봐요"""
    return tf(cradle_local(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, CAP_Y1]])


# ═════════════════ 텀블러 E(반달 추) ═════════════════
_LOWER = [(-1.1, 0.044), (-0.98, 0.048), (-0.849, 0.076), (-0.719, 0.163), (-0.566, 0.207), (-0.479, 0.196),
          (-0.403, 0.109), (-0.327, -0.011), (-0.25, -0.142), (-0.152, -0.24), (-0.022, -0.283), (0.109, -0.272),
          (0.218, -0.163), (0.327, -0.065), (0.436, -0.015), (0.545, 0), (0.61, -0.022), (0.719, -0.109),
          (0.784, -0.218), (0.849, -0.348), (0.937, -0.425), (1.002, -0.436)]   # kit/k067.ts LOWER(모델 단위)


def _catmull(pts, div):
    """three.js SplineCurve.getPoints(div) 와 같은 곡선 점"""
    n = len(pts)
    out = []
    for d in range(div + 1):
        p = (n - 1) * d / div
        i = int(math.floor(p))
        w = p - i
        p0 = pts[i if i == 0 else i - 1]
        p1 = pts[i]
        p2 = pts[min(n - 1, i + 1)]
        p3 = pts[min(n - 1, i + 2)]

        def cr(a, b, c, e):
            v0, v1 = (c - a) * 0.5, (e - b) * 0.5
            return (2 * b - 2 * c + v0 + v1) * w ** 3 + (-3 * b + 3 * c - 2 * v0 - v1) * w ** 2 + v0 * w + b
        out.append((cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])))
    return out


@lru_cache(None)
def tumbler_outline():
    """반달 추 윤곽(mm, 축이 원점): 바깥 호(−23.5° ~ 178°, 반지름 55) + 판화의 아래 가장자리 — 모델 tumblerOutline 그대로"""
    a0, a1 = math.radians(-23.5), math.radians(178.0)
    pts = [(TUMBLER_R * math.cos(a0 + (a1 - a0) * i / 72), TUMBLER_R * math.sin(a0 + (a1 - a0) * i / 72)) for i in range(73)]
    low = _catmull(_LOWER, 40)[1:-1]
    pts += [(x * K.UNIT, y * K.UNIT) for x, y in low]
    return Polygon(pts).buffer(0)


@lru_cache(None)
def plate2d_e():
    """추 판 모양: 윤곽 + 허브 둘레 원, 두 뿔 끝은 살 두께 2 mm 가 되게 둥글게(반지름 1.05 로 열기)"""
    g = unary_union([tumbler_outline(), circ(HUB_DISC, 96)])
    return g.buffer(-1.05, 32).buffer(1.05, 32)


GAMMA0 = math.degrees(math.atan2(tumbler_outline().centroid.y, tumbler_outline().centroid.x))   # 판 모양의 무게중심 각(모델 78.1°)
W_A0 = GAMMA0 + PIN_HALF         # 반원 벽 시작 각(추 로컬): 핀이 벽 끝을 밀 때 핀이 무게중심 쪽을 가리켜요
FREE_A = 180.0 - 2 * PIN_HALF    # 핀이 벽 안에서 놀 수 있는 각(설계) 156°


def wall2d():
    """반쯤 잘린 속 빈 축의 남은 반원 벽(추 로컬)"""
    return sector(W_R0, W_R1, W_A0, W_A0 + 180.0, 96)


def hex2d(across):
    return K.hex_shape(0, 0, across, 0.0)


def pocket_centers():
    return [(POCKET_RC * math.cos(math.radians(GAMMA0 + s * POCKET_DA)), POCKET_RC * math.sin(math.radians(GAMMA0 + s * POCKET_DA))) for s in (-1, 1)]


@lru_cache(None)
def tumbler_local():
    """추 E(추 로컬 x·y, 조립 z): 판 + 뒤에 붙은 반원 벽. 가운데는 뚜껑의 육각 돌기가 들어가는 육각 구멍"""
    plate = plate2d_e().difference(hex2d(HEX_A + 2 * HEX_CLR))
    return K.prism(plate, ZE0, ZE1) + K.prism(wall2d(), W_Z0, ZE0 + 0.01)


def lid2d():
    webs = [LineString([(0, 0), c]).buffer(6.0, 32) for c in pocket_centers()]
    g = unary_union([circ(9.0, 64)] + [circ(POCKET_R + 2.4, 96, *c) for c in pocket_centers()] + webs)
    return g.buffer(4.0, 32).buffer(-4.0, 32)          # 두 팔 사이 좁은 틈을 메움


@lru_cache(None)
def lid_local():
    """동전 뚜껑(추 로컬 x·y, 조립 z): 동전 칸 2개가 추 판 쪽(뒤)으로 열려 있고, 육각 돌기가 추 판 구멍에 끼어 함께 돌아요"""
    m = K.prism(lid2d().difference(K.turn_hole()), ZE1, ZL1)
    m = m - mf.Manifold.batch_boolean([K.prism(circ(POCKET_R, 96, *c), ZE1 - 1.0, ZE1 + POCKET_H) for c in pocket_centers()], mf.OpType.Add)
    return m + K.prism(hex2d(HEX_A).difference(K.turn_hole()), ZE0 + 0.05, ZE1 + 0.01)


@lru_cache(None)
def coins_local():
    out = []
    for cx, cy in pocket_centers():
        for i in range(N_STACK):
            out.append(cyl_z(cx, cy, ZE1 + 0.02 + i * COIN_T, ZE1 + (i + 1) * COIN_T - 0.02, COIN_D / 2, 64))
    return out


def tumbler_print():
    """뽑는 자세: 앞면이 바닥, 반원 벽이 위로"""
    return tf(tumbler_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, ZE1]])


def lid_print():
    """뽑는 자세: 앞면이 바닥, 동전 칸·육각 돌기가 위로"""
    return tf(lid_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, ZL1]])


def _place(m, psi):
    return m.rotate((0, 0, psi)).translate((XG, YG, 0))


def tumbler_asm(psi):
    """psi = 추 로컬을 앞에서 보아 반시계로 돌린 각(도)"""
    return _place(tumbler_local(), psi)


def lid_asm(psi):
    return _place(lid_local(), psi)


def coins_asm(psi):
    return [_place(c, psi) for c in coins_local()]


# ═════════════════ 꼬치·고리·무대 ═════════════════
def skewer_at(name, length, z_end=None):
    x, y = K.hole(name)
    z1 = (length - K.BOARD_T) if z_end is None else z_end
    return cyl_z(x, y, z1 - length, z1, K.SKEWER_D / 2, 32)


def skewer_G():
    return skewer_at(HOLE_G, SK_G)


def skewer_fix():
    return skewer_at(HOLE_FIX, SK_FIX)


def skewer_cap(i):
    return skewer_at(HOLE_CAP[i], SK_CAP)


def ring_G():
    return cyl_z(XG, YG, RING_Z0, RING_Z0 + RING_T, K.RING_OD / 2) - cyl_z(XG, YG, RING_Z0 - 1, RING_Z0 + RING_T + 1, K.RING_D / 2)


@lru_cache(None)
def statics():
    holes = [K.hole(h) for h in (HOLE_G, HOLE_FIX) + HOLE_CAP]
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for x, y in holes:
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    return dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=bracket_asm(),
                cap=cap_asm(), skG=skewer_G(), skF=skewer_fix(), skL=skewer_cap(0), skR=skewer_cap(1), ring=ring_G())


# ═════════════════ 한 주기(핀 각으로 추 자세를 정함) ═════════════════
@lru_cache(None)
def mass_props():
    """추 판·뚜껑·동전의 무게(g)와 무게중심(추 로컬 x, y). 출력 부품은 속까지 꽉 찬 PLA 로 셈"""
    parts = [(tumbler_local(), PLA), (lid_local(), PLA)] + [(c, COIN_G / vol(c)) for c in coins_local()]
    M, sx, sy = 0.0, 0.0, 0.0
    for m, rho in parts:
        tm = K.to_mesh(m)
        w = float(tm.volume) * rho
        cx, cy, _ = tm.center_mass
        M += w
        sx += w * cx
        sy += w * cy
    return M, sx / M, sy / M


def com_angle():
    _, cx, cy = mass_props()
    return math.degrees(math.atan2(cy, cx)), math.hypot(cx, cy)


def release_angle():
    """무게의 돌림힘이 꼬치 마찰을 이기는, 꼭대기를 넘은 각(도)"""
    _, d = com_angle()
    return math.degrees(math.asin(min(1.0, MU * (K.TURN_D / 2) / d)))


def psi_lift(p):
    """핀이 벽 시작 끝을 밀 때 추 자세(핀 각 p)"""
    return p + PIN_HALF - W_A0 + EPS_A


def psi_back(p):
    """떨어진 추의 벽 다른 끝이 핀 뒤쪽 옆면에 얹힐 때 추 자세"""
    return p - PIN_HALF - W_A0 + 180.0 - EPS_A


@lru_cache(None)
def cycle():
    """한 주기 자세 목록 [(이름, 핀 각 p, 추 자세 psi)] — 들어 올림 → 넘어감(떨어짐) → 핀에 얹혀 내려감 → 쉼"""
    g, _ = com_angle()
    dr = release_angle()
    p0 = 270.0 - g - psi_lift(0.0)          # 들어 올리기 시작: 무게중심이 맨 아래(270°)일 때 핀이 벽 끝에 닿음
    p_rel = 90.0 + dr - g - psi_lift(0.0)   # 놓는 자리: 무게중심이 꼭대기를 dr 만큼 넘음
    if p0 > p_rel:
        p0 -= 360.0
    out = []
    n = 12
    for k in range(n + 1):
        p = p0 + (p_rel - p0) * k / n
        out.append(("들어 올림", p, psi_lift(p)))
    a_rel = psi_lift(p_rel)
    a_stop = psi_back(p_rel)
    for k in range(1, 7):
        out.append(("떨어짐", p_rel, a_rel + (a_stop - a_rel) * k / 6))
    p_bot = 270.0 - g - psi_back(0.0)        # 핀에 얹힌 채 무게중심이 맨 아래에 닿는 핀 각
    while p_bot < p_rel:
        p_bot += 360.0
    for k in range(1, 5):
        p = p_rel + (p_bot - p_rel) * k / 4
        out.append(("핀에 얹혀 내려감", p, psi_back(p)))
    psi_rest = 270.0 - g
    p_end = p0 + 360.0
    for k in range(1, 8):
        p = p_bot + (p_end - p_bot) * k / 8
        out.append(("쉼", p, psi_rest))
    return tuple(out)


def movers_at(p, psi):
    phi = p - 180.0 - PIN_A
    th = theta_of(phi)
    d = dict(worm=worm_asm(th), knob=knob_skewer(th), gear=gear_asm(phi), tumbler=tumbler_asm(psi), lid=lid_asm(psi))
    for i, c in enumerate(coins_asm(psi)):
        d[f"coin{i}"] = c
    return d


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="067-worm.stl", label="웜 + 손잡이(한 몸, 양 끝 굴대 지름 7.8 mm)", count=1, make=worm_print,
         pose="손잡이 바깥 면을 바닥에 놓고 웜을 똑바로 세워 뽑아요. 나사산의 아래를 보는 옆면이 45° 라 서포트(허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. 높이 102.5 mm 로 가늘고 기니 브림(바닥에 넓게 까는 얇은 테두리)을 켜요"),
    dict(file="067-gear.stl", label="웜기어 + 축 목 + 핀(한 몸, 이 24개)", count=1, make=gear_print,
         pose="평평한 뒷면을 바닥에 놓고 축 목과 핀이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="067-bracket.stl", label="받침(뒤판에 붙는 판 + 반달 홈 팔 둘 + 긴 기둥, 한 몸)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 팔과 기둥이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="067-cap.stl", label="덮개(웜 양 끝 굴대를 아래에서 받치는 두 덮개를 아래 막대로 이은 한 몸)", count=1, make=cap_print,
         pose="아랫면을 바닥에 놓고 두 반달 홈이 위를 보게 뽑아요. 서포트 필요 없음"),
    dict(file="067-tumbler.stl", label="반달 추(텀블러) + 반쯤 잘린 속 빈 축(한 몸)", count=1, make=tumbler_print,
         pose="앞면(넓은 면)을 바닥에 놓고 반원 벽이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="067-lid.stl", label="동전 뚜껑(100원 동전 칸 2개 + 육각 돌기)", count=1, make=lid_print,
         pose="앞면을 바닥에 놓고 동전 칸과 육각 돌기가 위를 보게 뽑아요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_G, count=1, use=f"웜기어·추 축(뒤판의 {HOLE_G} 구멍에서 받침 기둥, 웜기어, 추, 동전 뚜껑, 앞 멈춤 고리 순으로 끼움)", at=[HOLE_G]),
    dict(len=SK_FIX, count=1, use=f"받침 고정(뒤판의 {HOLE_FIX} 구멍에서 받침의 볼록한 기둥 속까지)", at=[HOLE_FIX]),
    dict(len=SK_CAP, count=2, use=f"덮개 고정(뒤판의 {HOLE_CAP[0]}·{HOLE_CAP[1]} 구멍에서 덮개 속까지)", at=list(HOLE_CAP)),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = [("100원 동전(추를 무겁게)", f"{N_COIN}개")]

GUIDE = dict(
    principle="텀블러는 「넘어가는 추」예요. 손잡이로 웜(나사처럼 생긴 기어)을 돌리면 웜기어가 아주 천천히 돌아요. 반달 모양 추는 꼬치에 헐겁게 끼워져 있고, "
              "웜기어와 한 몸인 핀이 추 뒤의 반원 벽(부품 이름으로는 반쯤 잘린 속 빈 축) 끝을 밀어 추를 천천히 들어 올려요. "
              "추의 무게중심(무게가 모인 한 점)이 축 바로 위, 곧 꼭대기를 넘는 순간 무게가 추를 앞으로 돌려서, 추는 핀을 두고 먼저 「툭」 떨어져요. "
              "반원 벽의 다른 끝이 핀에 부딪힐 때까지 반 바퀴 가까이 쏟아진 뒤, 핀이 따라와 다시 밀 때까지 아래에서 쉬어요. 천천히 도는 바퀴가 갑자기 뛰는 움직임을 만드는 거예요.",
    steps=[
        f"꼬치를 잘라요. {SK_G} mm 1개, {SK_FIX} mm 1개, {SK_CAP} mm 2개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고, 판의 구멍을 {HOLE_G}·{HOLE_FIX} 구멍에 맞춰요(두 팔이 아래). {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 끝까지, "
        f"{SK_G} mm 꼬치를 뒤에서 {HOLE_G} 로 밀어 받침의 긴 기둥 끝까지 지나게 해요. 두 꼬치 뒤끝은 뒤판 뒷면과 같게 해요.",
        f"웜기어를 핀이 앞을 보게 {HOLE_G} 꼬치에 끼워 받침 기둥 끝에 닿게 해요.",
        "책상 위에서 덮개를 반달 홈이 위를 보게 놓고, 웜 양 끝의 굴대(웜 양 끝의 가는 막대)를 두 홈에 얹어요. 손잡이는 왼쪽이에요. "
        "덮개를 밑에서 잡고 웜과 함께 들어 올려, 굴대를 두 팔의 반달 홈에 넣어요. 나사산이 웜기어 이 사이에 들어가야 해요(안 들어가면 손잡이를 조금 돌려요).",
        f"덮개를 받친 채 {SK_CAP} mm 꼬치를 뒤에서 {HOLE_CAP[0]}·{HOLE_CAP[1]} 로 밀어 덮개 속 끝까지 넣어요. "
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아요.",
        f"동전 뚜껑을 칸이 위를 보게 놓고 칸마다 100원 동전을 {N_STACK}개씩 넣어요. 추를 반원 벽이 위를 보게 하여 뚜껑의 육각 돌기에 끼워 덮고, 둘을 함께 뒤집어 "
        f"반원 벽이 뒤를 보게 {HOLE_G} 꼬치에 끼워요. 핀이 반원 벽이 없는 쪽에 들어가야 해요. 앞에서 2 mm 멈춤 고리를 끼워 종이 한 장만큼 띄워요.",
        "손잡이 꼬치가 위에 있을 때 앞쪽(뒤판의 반대쪽)으로 넘어오는 방향으로 천천히 돌려요. 웜기어가 앞에서 보아 시계 반대 방향으로 돌며 핀이 추를 들어 올리다가, "
        "추가 꼭대기를 넘으면 혼자 「툭」 떨어져요. 손잡이를 24바퀴 돌리면 한 번 뛰어요.",
    ],
    ask=[
        "핀이 추를 꼭대기 바로 앞까지 들어 올렸을 때 손잡이를 멈추면 추는 어떻게 될까요? 꼭대기를 조금 넘긴 뒤 멈추면요? 왜 다를까요?",
        "동전을 빼면 추가 떨어지는 모습이 어떻게 달라질까요? 반원 벽이 반원보다 짧으면(벽이 핀을 더 일찍 막으면) 추는 얼마나 떨어질까요?",
    ],
    simplify=[
        f"웜기어 축 자리를 3D 모델(높이 97.5 mm)에서 가장 가까운 구멍 {HOLE_G}(높이 100 mm)로 2.5 mm 올렸어요.",
        f"웜과 웜기어는 「031 웜과 웜기어」와 같은 방법(웜으로 웜기어 이를 깎은 모양, 받침 하나가 두 축을 함께 잡음)으로 만들었어요. 이 수 24개와 이 크기는 모델과 같고, "
        f"웜만 굵게 해서(웜 가운데에서 맞물리는 곳까지 6 mm 에서 {RW:g} mm 로) 두 축 사이가 36 mm 에서 {CD:g} mm 로 늘었어요. 모델의 웜은 오른나사지만 031 번의 웜처럼 왼나사로 뽑아요. "
        "그래서 웜기어가 앞에서 보아 시계 반대 방향으로 돌도록 손잡이를 돌리는 방향을 정했어요.",
        "모델의 웜기어 축은 웜기어와 함께 도는 쇠 축이에요. 여기서는 축이 돌지 않는 꼬치라서, 웜기어 앞에 한 몸으로 「축 목」을 달고 핀을 그 목에 붙였어요.",
        f"모델의 반쯤 잘린 속 빈 축은 추 뒤에 한 몸으로 붙인 반원 벽(두께 {W_R1 - W_R0:g} mm)으로 만들었어요. 핀이 벽 안에서 놀 수 있는 각은 반원 180° 에서 핀 두께(36°)만큼 뺀 {FREE_A:g}° 예요.",
        f"반달 추의 모양은 모델과 같아요(바깥 반지름 {TUMBLER_R:g} mm). 출력한 추가 가벼워서 100원 동전 {N_COIN}개를 동전 뚜껑에 넣어 무게를 더했어요. "
        "동전 칸은 무게중심 쪽에 둬서 추가 더 힘차게 넘어가요.",
        "손잡이는 모델에 없어서 웜 끝에 한 몸으로 달았어요. 추가 도는 원(반지름 55 mm) 밖에서 돌도록 굵은 목으로 왼쪽으로 빼냈어요. 모델의 축받이 블록 둘은 받침 하나와 한 몸 덮개(두 덮개를 아래 막대로 이어, 웜을 먼저 얹어 함께 들어 올리게 했어요)로 바꿨어요.",
        f"모델은 웜 축 높이가 뒤판에서 15 mm 지만 여기서는 {ZW:g} mm 앞이에요. 손잡이 꼬치가 뒤판에 닿지 않고 손가락이 들어갈 자리를 두려고요. 그래서 추도 뒤판에서 {ZE0:g} mm 앞에 있어요.",
    ],
    note="모두 서포트 없이 뽑아요. 웜은 세워서(브림 켜기), 나머지는 넓은 면을 바닥에 놓아요. 웜과 웜기어는 이가 작으니 층 높이 0.12~0.16 mm, 벽 3겹 이상을 권해요. "
         "추가 잘 넘어가려면 추가 꼬치에서 술술 돌아야 해요. 뻑뻑하면 육각 돌기의 구멍에 연필심 가루를 묻혀요. 덮개는 꼬치에 꼭 끼어야 웜이 빠지지 않아요. 손잡이는 돌리기만 하고 옆으로 밀지 않아요.",
)


# ═════════════════ 검사 도우미(031 방식) ═════════════════
def mesh_overlap(theta, dphi=0.0, wdy=0.0, gdy=0.0, gdz=0.0):
    return vol(gear_teeth_loc(phi_of(theta) + dphi, gdy, gdz) ^ worm_teeth_loc(theta, wdy))


def free_side(theta, sgn, lim=2.0, it=9, **kw):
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
    m = bracket_local() + cradle_local()
    cut = tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -sx * CAP_X]])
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
    gw = []
    a_start, a_span = SPACE_A - 3 * PITCH_A, 6 * PITCH_A     # 이 사이 가운데에서 끊음
    for h in (-GW / 2 + 0.2, -2.0, 0.0, 2.0, GW / 2 - 0.2):
        sec = K.D.man_slice(gear_teeth(), h)
        r = RG_TIP - 0.05
        ring = LineString([(r * math.cos(math.radians(a_start + a_span * k / 3000)), r * math.sin(math.radians(a_start + a_span * k / 3000))) for k in range(3001)])
        seg = ring.intersection(sec)
        gw += [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.01 and 0.1 < g.length < 5]
    w = worm_teeth()
    m = tf(w, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])
    sec = K.D.man_slice(m, 0.0)
    seg = LineString([(-15, RW_TIP - 0.05), (15, RW_TIP - 0.05)]).intersection(sec)
    ww = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty]
    seg = LineString([(-15, RW_ROOT + 0.05), (15, RW_ROOT + 0.05)]).difference(sec)
    land = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length < 5]
    return min(gw), max(gw), min(ww), min(land)


def thinnest(g, lo=0.4, hi=12.0, it=24):
    """평면 모양에서 가장 얇은 살(mm): 반씩 깎았다 되돌려도 거의 그대로인 가장 큰 두께"""
    if g.is_empty:
        return 0.0
    for _ in range(it):
        mid = (lo + hi) / 2
        if K.D.thin_area(g, mid) < 0.05:
            lo = mid
        else:
            hi = mid
    return lo


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _pin_wall_free(psi0, phi, lim=200.0, it=12):
    """핀(웜기어 각 phi)은 그대로 두고 추를 psi0 에서 앞으로(반시계) 돌려 반원 벽 다른 끝이 핀에 닿기까지의 각(도) — 입체를 돌려 잼"""
    lug = lug_asm(phi)
    lo, hi = 0.0, lim
    if ovl(tumbler_asm(psi0 + hi), lug) < 1e-3:
        return None
    for _ in range(it):
        mid = (lo + hi) / 2
        if ovl(tumbler_asm(psi0 + mid), lug) < 1e-3:
            lo = mid
        else:
            hi = mid
    return lo


def _gravity_torque(psi):
    """추 자세 psi 에서 무게가 축 둘레에 거는 돌림힘(N·mm, 반시계 +) — 무게중심 자리를 돌린 입체에서 잼"""
    M, cx, cy = mass_props()
    c, s = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    x = cx * c - cy * s
    return -(M / 1000.0) * 9.81 * x


# ═════════════════ 검사 ═════════════════
# ═════════════════ 손잡이를 옆으로 밀 때 굴대 층 사이 응력 ═════════════════
PUSH_N = 10.0                    # 학생이 손잡이를 옆(굴대에 수직)으로 미는 힘(N) — 돌리기만 하라고 하지만 실수로 밀 수 있어요
SHAFT_SIGMA_MAX = 12.0           # 층 사이 견딤(약 20 N/mm²)의 6할 아래만 허용
HUB_X0 = CR_X0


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
    S = statics()
    # 1 축 자리
    yc, zc, d, _ = _bore_measure(1)
    ycl, zcl, dl, _ = _bore_measure(-1)
    holes = (HOLE_G, HOLE_FIX) + HOLE_CAP
    ok_holes = all(K.name_of(*K.hole(h)) == h for h in holes) and K.hole(HOLE_CAP[0]) == (XG - CAP_X, YG - CAP_HY) and K.hole(HOLE_FIX) == (XG, YG - YF)
    rows.append(K.row("축 자리: 웜기어·추 축은 뒤판 구멍, 웜 축은 받침 홈 + 덮개가 만든 구멍(잘라서 잼)",
                      ok_holes and abs(yc - YW) < 0.05 and abs(zc - ZW) < 0.05 and abs(d - 2 * BORE_R) < 0.06 and abs(ycl - yc) < 1e-6 and abs(zcl - zc) < 1e-6,
                      f"웜기어·추 {HOLE_G}, 받침 고정 {HOLE_FIX}, 덮개 {HOLE_CAP[0]}·{HOLE_CAP[1]}. 두 팔에서 잰 굴대 구멍 가운데가 {HOLE_G} 보다 {yc:.2f} mm 아래, 뒤판에서 {zc:.2f} mm 앞, "
                      f"위아래 {d:.2f} mm(굴대 지름 {2 * J_R:g} + 틈). 두 축 사이 {yc:.2f} mm(설계 {CD:g} = 웜기어 {RG:g} + 웜 {RW:g}), 두 축은 직각"))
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
    kb = [knob_skewer(t).bounding_box() for t in (170.0, 190.0)]       # 손잡이 꼬치가 맨 위 근처에서 theta 가 늘 때 어디로 가나
    over_back = kb[0][4] > YW_G + KNOB_R - 3 and kb[1][4] > YW_G + KNOB_R - 3 and (kb[1][2] + kb[1][5]) < (kb[0][2] + kb[0][5])
    rows.append(K.row(f"속도 비: 웜 1바퀴 = 웜기어 이 1개(1 : {NG}, 모델과 같음)", over_back and n_teeth == NG and starts == 1 and engaged and abs(turn + 360.0 / NG) < 0.02 and dev < 0.05,
                      f"웜기어 이 {n_teeth}개(잘라서 셈), 웜 나사산 {starts}줄. 웜을 22.5° 씩 한 바퀴(17곳) 돌리며 웜기어가 실제로 노는 범위의 가운데를 재면 {abs(turn):.3f}° 돌아요(이 하나 = {PITCH_A:g}°). 손잡이 꼬치를 위에서 뒤판 쪽으로 넘기면 웜기어가 앞에서 보아 시계 방향{'' if turn < 0 else '(방향이 거꾸로예요)'}, 내 쪽으로 넘기면 시계 반대 방향. 1 : {NG} 직선에서 벗어난 것 최대 {dev:.3f}°. 손잡이 {NG}바퀴에 웜기어 한 바퀴 = 추가 한 번 뜀"))
    # 3 한 바퀴 내내 물림
    plays = [a + b for a, b in sides] if engaged else [0]
    gaps = []
    worst = 0.0
    for k in range(24):
        th = 15.0 * k + 3.0
        a, b = gear_teeth_loc(phi_of(th)), worm_teeth_loc(th)
        worst = max(worst, vol(a ^ b))
        gaps.append(a.min_gap(b, 2.0))
    lin = [math.radians(p) * RG for p in plays]
    rows.append(K.row("웜 한 바퀴 내내 겹치지 않고 늘 물림(이 사이 틈 한쪽 0.2~0.3 mm)",
                      worst < 1e-4 and 0.2 <= min(gaps) and max(gaps) <= 0.3 and engaged and max(plays) < 2.5,
                      f"24곳에서 잰 겹친 부피 최대 {worst:.5f} mm³, 이 옆면 사이 가장 가까운 틈 {min(gaps):.3f}~{max(gaps):.3f} mm(설계 {CLR:g}). "
                      f"웜을 잡고 웜기어를 돌려 보면 {min(plays):.2f}~{max(plays):.2f}° 만 놀아요(맞물리는 원에서 {min(lin):.2f}~{max(lin):.2f} mm)"))
    # 4 밀린 자세
    cases = [(-0.2, -0.2, 0.0, "웜·웜기어 둘 다 틈만큼 밀림"), (0.2, -0.2, 0.0, "웜이 덮개 쪽으로, 웜기어는 반대로"),
             (-0.2, 0.0, 0.0, "웜만 웜기어 쪽으로(두 축이 가장 가까움)"), (0.0, 0.0, 0.4, "웜기어가 추 쪽으로 밀림"), (-0.2, 0.0, 0.4, "가장 가깝고 앞으로 밀림")]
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
                      f"굴대 틈 0.2·꼬치 틈 0.2·웜기어가 앞으로 밀릴 수 있는 0.4 mm(축 목과 추 0.2 + 뚜껑과 고리 0.2) 를 섞은 5 가지 경우를 8곳에서 재어 겹친 부피 최대 {w2:.5f} mm³{(' (' + wn + ')') if wn else ''}. "
                      + (f"두 축이 0.4 mm 멀어져도 웜기어가 노는 각 {max(a + b for a, b in far):.2f}° 이하" if far_ok else "멀어지면 안 물리는 자세 있음")))
    # 5 스스로 잠김(추가 떨어져 부딪혀도 웜기어가 밀려 돌지 않음)
    lam = LEAD
    an = [math.atan(math.tan(a) * math.cos(lam)) for a in (A_L, A_R)]
    mu_need = [math.tan(lam) * math.cos(a) for a in an]
    mu = 0.15
    rho = [math.atan(mu / math.cos(a)) for a in an]
    eta_f = [math.tan(lam) / math.tan(lam + r) for r in rho]
    eta_b = [math.tan(lam - r) / math.tan(lam) for r in rho]
    rows.append(K.row("스스로 잠김: 추가 떨어져 핀을 쳐도 웜기어·웜이 밀려 돌지 않음", lam < min(rho) and max(mu_need) < mu and max(eta_b) < 0,
                      f"리드각(나사산이 옆으로 기운 각) {math.degrees(lam):.2f}°. 잠기려면 마찰 계수가 {max(mu_need):.3f} 보다 크면 돼요. 가장 미끄러운 {mu:g} 로 쳐도 마찰로 버티는 각 "
                      f"{math.degrees(min(rho)):.1f}° 가 리드각보다 커서, 웜기어 쪽에서 웜을 돌리는 효율이 {max(eta_b) * 100:.0f}%(0% 이하 = 안 돎)예요. 웜으로 웜기어를 돌리는 효율 {min(eta_f) * 100:.0f}~{max(eta_f) * 100:.0f}%"))
    # 6 이 모양
    gmin, gmax, wtip, land = _tip_widths()
    rows.append(K.row("이 모양: 이끝 두께 0.8 mm 이상, 이뿌리 틈", gmin >= 0.8 and wtip >= 0.8 and land > 0.3 and TIP_CLR >= 0.5 and CD - RW_ROOT - RG_TIP >= 0.5,
                      f"웜기어 이끝 두께 {gmin:.2f}~{gmax:.2f} mm(앞뒤 5곳 단면), 웜 이끝 두께 {wtip:.2f} mm, 웜 이뿌리 바닥 폭 {land:.2f}. 웜 이끝과 웜기어 이뿌리 사이 {TIP_CLR:g}, "
                      f"웜기어 이끝과 웜 뿌리 사이 {CD - RW_ROOT - RG_TIP:.1f} mm"))
    # 7 웜 끝
    reach = math.sqrt(RG_TIP ** 2 - (CD - RW_TIP - TIP_CLR) ** 2)
    left_d = math.hypot(XL, CD - RW_TIP)
    right_x = XC - RW_TIP
    right_d = math.hypot(right_x, CD - RW_TIP)
    rows.append(K.row("웜 두 끝(평평한 끝, 45° 원뿔)은 웜기어 이끝 원 밖, 이 파기 범위가 물림 자리보다 넓음",
                      left_d > RG_TIP + 0.5 and right_d > RG_TIP + 0.5 and reach < REACH_X and reach < RG_TIP * math.sin(math.radians(HOB_TH / NG)),
                      f"웜기어 이가 웜에 닿을 수 있는 가로 범위 양쪽 {reach:.1f} mm(이를 팔 때 본 범위 {REACH_X:g} mm, 돌려 본 각 ±{HOB_TH / NG:.1f}°). 웜 평평한 끝은 웜기어 가운데에서 {left_d:.1f} mm, "
                      f"원뿔 시작은 {right_d:.1f} mm 로 이끝 원 {RG_TIP:g} 보다 멀어요"))

    # ── 텀블러 ──
    M, cx, cy = mass_props()
    g_deg, d_com = com_angle()
    dr = release_angle()
    psi_top = 90.0 - g_deg                       # 무게중심이 축 바로 위(가운데)인 추 자세
    psi_bot = 270.0 - g_deg
    # 8 자세와 각
    cyc = cycle()
    lift = [c for c in cyc if c[0] == "들어 올림"]
    fall = [c for c in cyc if c[0] == "떨어짐"]
    back = [c for c in cyc if c[0] == "핀에 얹혀 내려감"]
    p_rel, a_rel = lift[-1][1], lift[-1][2]
    free = _pin_wall_free(a_rel, p_rel - 180.0 - PIN_A)
    com_stop = (a_rel + (free or 0)) + g_deg
    lean = 270.0 - (com_stop % 360.0)
    rows.append(K.row("텀블러 자세: 넘어가는 자세(가운데)와 양쪽에 머무는 자세",
                      free is not None and 0 < dr < 10 and 0.0 < lean < 45.0,
                      f"추의 무게중심은 추 판 모양만으로는 축에서 본 각 {GAMMA0:.1f}°(모델 78.1°), 동전·뚜껑까지 넣으면 {g_deg:.1f}°, 축에서 {d_com:.1f} mm(무게 {M:.1f} g, 동전 {N_COIN * COIN_G:.1f} g 포함). "
                      f"가운데 = 무게중심이 축 바로 위(앞에서 보아 90°)인 자세. 한쪽에 머무는 자세 = 핀이 벽 끝을 받친 채 들어 올리는 동안(무게중심 맨 아래 270° 에서 가운데까지 180°), "
                      f"핀이 가운데를 {dr:.1f}° 넘기면 놓쳐요. 다른 쪽에 머무는 자세 = 앞으로 {free:.1f}° 떨어져 벽 다른 끝이 핀에 얹힌 자세(무게중심이 맨 아래보다 {lean:.1f}° 앞). 그 뒤 핀과 함께 맨 아래로 내려가 쉼"
                      if free is not None else "벽 다른 끝이 핀에 닿지 않아요"))
    # 9 돌림힘
    taus = {a: _gravity_torque(psi_top + a) for a in (-30, -10, -3, 3, 10, 30)}
    t_fric = MU * (M / 1000.0) * 9.81 * (K.TURN_D / 2)
    t_max = (M / 1000.0) * 9.81 * d_com
    lift_ok = all(_gravity_torque(c[2]) < 0 for c in lift[1:-1])   # 들어 올리는 동안 무게는 늘 추를 핀 쪽(시계)으로 눌러요
    rows.append(K.row("돌림힘: 가운데 앞에서는 추를 핀에 누르고(시계), 가운데를 넘으면 앞으로 돌림(반시계), 마찰보다 큼",
                      all(taus[a] < 0 for a in (-30, -10, -3)) and all(taus[a] > 0 for a in (3, 10, 30)) and taus[10] > 2 * t_fric and lift_ok,
                      f"추를 가운데에서 −30°·−10°·−3° 돌린 자세의 돌림힘 {taus[-30]:.2f}·{taus[-10]:.2f}·{taus[-3]:.2f} N·mm(− = 시계, 핀 쪽), "
                      f"+3°·+10°·+30° 는 {taus[3]:+.2f}·{taus[10]:+.2f}·{taus[30]:+.2f} N·mm(+ = 반시계, 앞으로 떨어짐). 꼬치와 구멍 사이 마찰이 막는 돌림힘은 많아야 {t_fric:.2f} N·mm"
                      f"(마찰 계수 {MU:g}, 구멍 반지름 {K.TURN_D / 2:g} mm) 라 가운데를 {dr:.1f}° 넘기면 떨어지기 시작하고, 10° 에서는 마찰의 {taus[10] / t_fric:.1f}배예요. "
                      f"들어 올리는 13자세 모두 무게가 핀 쪽(−)으로 눌러요. 가장 큰 돌림힘 {t_max:.1f} N·mm(웜기어 반지름 {RG:g} mm 에서 {t_max / RG:.2f} N)"))
    # 10 넘어가며 움직이는 양
    drop = (math.sin(math.radians(90 + dr)) - math.sin(math.radians(com_stop))) * d_com
    tip = math.radians(free or 0) * TUMBLER_R
    rows.append(K.row("넘어가며 움직이는 양: 추가 갑자기 도는 각·거리(입체를 돌려 잼)",
                      free is not None and abs(free - (FREE_A - 2 * EPS_A)) < 0.5 and free > 120 and drop > 30,
                      f"핀은 그대로 두고 추만 앞으로 돌려 반원 벽 다른 끝이 핀에 닿기까지 {free:.1f}°(설계 {FREE_A:g}° − 그림 틈 {2 * EPS_A:g}°; 모델은 145.5°). "
                      f"그동안 추 바깥 호 끝은 {tip:.0f} mm 를 휙 지나가고, 무게중심은 {drop:.1f} mm 내려가요. 그동안 웜기어(핀)는 거의 돌지 않아요. "
                      f"부딪힐 때 추·뚜껑·동전({M:.0f} g)이 가진 에너지는 {M / 1000.0 * 9.81 * drop:.0f} N·mm 이고, 이것을 핀(뿌리 폭 {2 * math.radians(PIN_HALF) * (R_COL + 0.5):.1f} mm, 높이 {COL_Z1 - G_ZF:.1f} mm)가 받아요. "
                      "웜기어는 스스로 잠긴 웜이 잡고 있어서 밀려 돌지 않아요"
                      if free is not None else "닿지 않아요"))
    # 11 한 주기 전체 겹침
    ko = dict(worm="웜", knob="손잡이 꼬치", gear="웜기어", tumbler="추", lid="동전 뚜껑", board="뒤판", base="바닥판", bracket="받침", cap="덮개",
              skG=f"{HOLE_G} 꼬치", skF=f"{HOLE_FIX} 꼬치", skL=f"{HOLE_CAP[0]} 꼬치", skR=f"{HOLE_CAP[1]} 꼬치", ring="고리")
    worst, where = 0.0, ""
    for ph, p, psi in cyc:
        mv = movers_at(p, psi)
        names = list(mv)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if a.startswith("coin") and b.startswith("coin"):
                    continue
                v = ovl(mv[a], mv[b])
                if v > worst:
                    worst, where = v, f"{ko.get(a, '동전')}와 {ko.get(b, '동전')}, {ph}"
            for nm, s in S.items():
                v = ovl(mv[a], s)
                if v > worst:
                    worst, where = v, f"{ko.get(a, '동전')}와 {ko[nm]}, {ph}"
    rows.append(K.row(f"한 주기 전체 입체 겹침 0 ({len(cyc)}자세: 들어 올림·떨어짐·핀에 얹혀 내려감·쉼, 웜·손잡이·웜기어·추·뚜껑·동전, 받침·덮개·꼬치·고리·뒤판·바닥판)",
                      worst < 1e-3, f"가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()))
    # 12 손잡이 한 바퀴(추가 어떤 자세든)
    hw, hwhere = 0.0, ""
    tl = {psi: dict(tumbler=tumbler_asm(psi), lid=lid_asm(psi)) for psi in (psi_top, psi_bot, psi_top + 90, psi_top - 90)}
    for th in range(0, 360, 30):
        for kn, part in (("worm", worm_asm(float(th))), ("knob", knob_skewer(float(th)))):
            for nm, s in list(S.items()) + [(k, v) for d_ in tl.values() for k, v in d_.items()]:
                v = ovl(part, s)
                if v > hw:
                    hw, hwhere = v, f"{ko[kn]}와 {ko[nm]}, 손잡이 {th}°"
    tip_z = ZW + KNOB_R + K.SKEWER_D / 2
    back_z = ZW - KNOB_R - K.SKEWER_D / 2
    low_y = YW_G - KNOB_R - K.SKEWER_D / 2 - K.BASE_TOP
    pad_back = ZW - KNOB_R - PAD_R
    r_sweep = math.hypot(CR_X1 - PAD_T, CD - KNOB_R - PAD_R)
    rows.append(K.row("손잡이(축에서 18 mm 이상, 추가 도는 원 밖·맨 옆에서 손이 닿음, 꼬치 끝 60 mm 이내, 손가락 자리 12 mm, 어느 각도에서도 안 닿음)",
                      KNOB_R >= 18.0 and tip_z <= 60.0 and back_z >= 12.0 and low_y >= 12.0 and pad_back > 1.0 and CR_X0 - ARM_OUT >= 0.5 and r_sweep > TUMBLER_R + 2 and hw < 1e-3,
                      f"손잡이 꼬치 구멍이 웜 축에서 {KNOB_R:g} mm. 손잡이 판은 추가 도는 원(반지름 {TUMBLER_R:g}) 밖, 웜기어 축에서 {r_sweep:.1f} mm 보다 멀리서 돌아요. "
                      f"꼬치가 가장 앞일 때 뒤판에서 {tip_z:.1f} mm, 가장 뒤일 때 뒤판과 {back_z:.1f} mm, 가장 아래일 때 바닥판과 {low_y:.1f} mm(손가락 자리). "
                      f"손잡이 판 끝과 뒤판 {pad_back:g} mm, 손잡이 목과 팔 사이 {CR_X0 - ARM_OUT:g} mm. 추 4자세마다 손잡이 12곳의 겹침 {hw:.4f} mm³ {hwhere}".rstrip()))
    # 13 조립 순서
    pw, pwhere = 0.0, ""
    fixed = dict(gear=gear_loc(0.0), bracket=bracket_local())
    for dy in (0.05, 0.3, 0.8, 1.5, 2.5, 4.0, 6.0, 9.0, 14.0, 20.0):
        for b, mb in fixed.items():
            v = vol(worm_loc(0.0, dy=dy) ^ mb)
            if v > pw:
                pw, pwhere = v, f"웜과 {ko[b]}, 웜이 {dy:g} mm 떨어졌을 때"
        v = vol((cradle_local() + worm_loc(0.0)).translate((0, dy, 0)) ^ (bracket_local() + gear_loc(0.0)))
        if v > pw:
            pw, pwhere = v, f"웜을 얹은 덮개와 받침·웜기어, {dy:g} mm 떨어졌을 때"
        v = vol(cradle_local().translate((0, dy, 0)) ^ (bracket_local() + worm_loc(0.0)))
        if v > pw:
            pw, pwhere = v, f"덮개와 받침·웜, 덮개가 {dy:g} mm 떨어졌을 때"
    pair = tumbler_local() + lid_local()
    ins = 0.0
    for dz in (60.0, 40.0, 25.0, 15.0, 8.0, 3.0, 1.0):        # 추 + 뚜껑을 함께 K9 꼬치에 앞에서 밀어 넣기(핀이 벽 없는 쪽)
        psi = psi_bot
        m = _place(pair, psi).translate((0, 0, dz))
        for nm in ("skG",):
            ins = max(ins, ovl(m, S[nm]))
        ins = max(ins, ovl(m, gear_asm(0.0)))
    seat = vol(worm_loc(0.0, dy=0.5) ^ cradle_local())      # 덮개 홈에 얹은 웜은 덮개 쪽(아래)으로 더 내려가지 않음
    rows.append(K.row("조립 순서: 웜을 덮개에 얹어 함께 아래에서 밀어 올려 넣고, 추와 뚜껑을 앞에서 끼울 때 걸리는 곳 없음", pw < 1e-3 and ins < 1e-3 and seat > 0.1,
                      f"웜을 덮개 홈에 얹으면 그대로 앉아요(0.5 mm 더 내리면 {seat:.1f} mm³ 겹침). 웜·덮개를 20 mm 아래에서 제자리까지 10곳에서 재어 가장 큰 겹침 {pw:.4f} mm³ {pwhere}".rstrip()
                      + f". 추 + 뚜껑을 60 mm 앞에서 제자리까지 7곳에서 재어 꼬치·웜기어와 겹침 {ins:.4f} mm³(추가 아래로 늘어진 자세, 핀은 벽이 없는 쪽)"))
    # 14 틈
    g0 = gear_asm(0.0)
    boss = glob(cyl_z(0, 0, PL_T - 0.5, G_Z0 + 0.5, BOSS_R + 0.01, 64))
    gaps = {"웜기어와 받침(받침 기둥 끝은 빼고)": g0.min_gap(S["bracket"] - boss, 5.0),
            "웜기어 앞면과 반원 벽": W_Z0 - G_ZF, "축 목 끝과 추 판": ZE0 - COL_Z1, "축 목과 반원 벽(반지름)": W_R0 - R_COL,
            "핀 끝과 반원 벽 바깥": W_R1 - R_PIN, "웜 앞과 추 판": ZE0 - (ZW + RW_TIP), "팔·덮개 앞과 추 판": ZE0 - ARM_Z1,
            "웜 왼끝과 왼팔": AX_GAP, "손잡이 목과 팔": CR_X0 - ARM_OUT, "추와 바닥판": YG - TUMBLER_R - K.BASE_TOP,
            "동전과 칸 벽(반지름)": POCKET_R - COIN_D / 2, "뚜껑과 고리": GAP_RING}
    rows.append(K.row("움직이는 부품과 다른 부품 사이 틈 0.2 mm 이상", min(gaps.values()) >= 0.2 - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    # 15 꼬치
    g_front = SK_G - K.BOARD_T
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔", all(s["len"] % 5 == 0 for s in SKEWERS) and g_front <= 60 and g_front - (RING_Z0 + RING_T) >= 1.0 and g_front - G_Z0 <= 40
                      and SK_FIX - K.BOARD_T < FIX_BOSS_Z - 2 and SK_CAP - K.BOARD_T < ARM_Z1 - 2,
                      f"{HOLE_G} {SK_G} mm: 뒤판 앞으로 {g_front:g} mm(고리 앞으로 {g_front - RING_Z0 - RING_T:.1f} 나옴). 뒤판과 받침의 긴 기둥이 {G_Z0:g} mm 까지 꼭 잡아서, "
                      f"그 앞으로 매달린 길이는 {g_front - G_Z0:g} mm 예요. {HOLE_FIX} {SK_FIX} mm: 볼록한 기둥 속 {SK_FIX - K.BOARD_T:g} mm 까지. "
                      f"{HOLE_CAP[0]}·{HOLE_CAP[1]} {SK_CAP} mm: 덮개 속 {SK_CAP - K.BOARD_T:g} mm 까지. 손잡이 {KNOB_LEN} mm(구멍 속 {PAD_T - KNOB_FLOOR:g})"))
    # 16 앞뒤 쌓기
    pin_z = (G_ZF, COL_Z1)
    wall_z = (W_Z0, ZE0)
    over_z = min(pin_z[1], wall_z[1]) - max(pin_z[0], wall_z[0])
    over_r = min(R_PIN, W_R1) - max(R_COL, W_R0)
    stack_ok = abs(G_ZF - GW / 2 - zc) < 0.05 and over_z >= 6.0 and over_r >= 4.0 and ZL1 + GAP_RING == RING_Z0 and ZE0 > ZW + RW_TIP and ZE0 > ARM_Z1
    rows.append(K.row("앞뒤 쌓기: 웜기어 가운데 면 = 웜 축, 핀과 반원 벽이 같은 높이에서 만남", stack_ok,
                      f"{HOLE_G} 꼬치(뒤판 앞면에서): 받침 판 0~{PL_T:g}, 긴 기둥 ~{G_Z0:g}, 웜기어 {G_Z0:g}~{G_ZF:g}(가운데 {ZW:g}), 축 목·핀 {G_ZF:g}~{COL_Z1:g}, "
                      f"반원 벽 {W_Z0:g}~{ZE0:g}, 추 판 {ZE0:g}~{ZE1:g}, 동전 뚜껑 {ZE1:g}~{ZL1:g}, 멈춤 고리 {RING_Z0:g}~{RING_Z0 + RING_T:g}, 꼬치 끝 {g_front:g}. "
                      f"핀과 벽이 앞뒤로 {over_z:.1f} mm, 반지름으로 {over_r:.1f} mm 겹쳐 맞닿아요. 받침·덮개 구멍에서 잰 웜 축 {zc:.2f} mm, 추 판은 웜 앞 끝({ZW + RW_TIP:g})·팔 앞({ARM_Z1:g})보다 앞"))
    # 17 살 두께(멈춤 턱 = 핀과 반원 벽 포함)
    walls = {}
    for h in (-GW / 2 + 0.5, 0.0, GW / 2 - 0.5):
        mw = K.min_wall(K.D.man_slice(gear_local(), h))
        if mw is not None:
            walls[f"웜기어_바퀴살_{h:g}"] = mw
    # 멈춤 턱은 잘라서 직접 잼: 핀은 뿌리 바로 바깥(반지름 R_COL + 0.5) 원호 위의 폭, 반원 벽은 가운데 각에서 반지름 방향 두께
    lug_sec = K.D.man_slice(lug_local(), (G_ZF + COL_Z1) / 2 - ZW)
    rr = R_COL + 0.5
    arc = LineString([(rr * math.cos(math.radians(PIN_A - 40 + 80 * k / 800)), rr * math.sin(math.radians(PIN_A - 40 + 80 * k / 800))) for k in range(801)])
    pin_w = arc.intersection(lug_sec).length
    wsec = K.D.man_slice(tumbler_local(), (W_Z0 + ZE0) / 2)
    am = math.radians(W_A0 + 90.0)
    wall_w = LineString([(0, 0), (30 * math.cos(am), 30 * math.sin(am))]).intersection(wsec).length
    wall_end = thinnest(wsec)                  # 벽 두 끝 모서리까지 깎았다 되돌려 본 가장 얇은 살(곡선을 꺾은선으로 깎아 작게 나와요)
    plate_w = min(thinnest(K.D.man_slice(tumbler_local(), (ZE0 + ZE1) / 2)), K.min_wall(K.D.man_slice(tumbler_local(), (ZE0 + ZE1) / 2)) or 99)
    lid_w = thinnest(K.D.man_slice(lid_local(), ZE1 + POCKET_H / 2))
    walls.update(멈춤턱_핀=pin_w or 0.0, 멈춤턱_반원벽=wall_w or 0.0, 반원벽_깎아봄=wall_end, 추판=plate_w or 0.0, 뚜껑_칸벽=lid_w or 0.0,
                 핀_뿌리폭=2 * R_COL * math.sin(math.radians(PIN_HALF)), 축목=R_COL - K.TURN_D / 2,
                 육각돌기=HEX_A / 2 - K.TURN_D / 2, 뚜껑_앞판=LID_FRONT, 추판_두께=T_E,
                 웜기어_테=RG_ROOT - G_RIM_IN, 받침_홈아래=YW - BORE_R - ARM_Y0, 받침_홈앞=ARM_Z1 - (ZW + BORE_R * math.sqrt(2)),
                 받침_K9기둥=BOSS_R - K.FIT_D / 2, 받침_K11=FIX_BOSS_R - K.FIT_D / 2, 받침_K11천장=FIX_BOSS_Z - FIX_DEPTH, 받침_막대=STEM_W / 2 - K.FIT_D / 2,
                 덮개_구멍끝쪽=CAP_Y1 - CAP_HY - K.FIT_D / 2, 덮개_구멍홈쪽=CAP_HY - K.FIT_D / 2 * math.sqrt(2) - (YW + BORE_R),
                 덮개_구멍옆=(ARM_OUT - ARM_IN) / 2 - K.FIT_D / 2, 덮개_구멍끝=ARM_Z1 - CAP_HOLE_Z1, 덮개_홈위=CAP_Y1 - YW - BORE_R, 덮개_아래막대=CAP_BAR_T,
                 손잡이_끝=PAD_R - K.FIT_D / 2, 손잡이_팔=CR_ARM_W / 2 - K.FIT_D / 2, 손잡이_구멍바닥=KNOB_FLOOR, 웜_이뿌리=RW_ROOT)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상(멈춤 턱인 핀·반원 벽 포함)", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 멈춤 턱(잘라서 잼): 핀 뿌리 바깥 원호 폭 {walls['멈춤턱_핀']:.2f} mm, 반원 벽 두께 {walls['멈춤턱_반원벽']:.2f} mm, "
                      f"추 판 단면 {walls['추판']:.2f}, 동전 칸 벽 {walls['뚜껑_칸벽']:.2f}, 웜기어 바퀴살 창 둘레 {min(v for k, v in walls.items() if k.startswith('웜기어_바퀴살')):.2f}"))
    # 18 서포트·한 덩어리
    rep, ok_ov = [], True
    pname = {"worm": "웜(손잡이 꼬치 구멍 천장)", "gear": "웜기어", "bracket": f"받침({HOLE_FIX} 막힌 구멍 천장)", "cap": "덮개", "tumbler": "추", "lid": "뚜껑"}
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m)
        pieces = len(m.decompose())
        bb = m.bounding_box()
        rep.append(f"{pname[p['file'][4:-4]]} {area:.0f} mm²")
        ok_ov &= area < 30.0 and pieces == 1 and abs(bb[2]) < 1e-6
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 위층이 45° 보다 더 밖으로 나간 곳은 작은 구멍 천장뿐), 부품마다 한 덩어리, 바닥 z = 0", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이: " + ", ".join(rep)))
    # 19 STL 물샐틈없음
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k[4:-4]} {'예' if v else '아니오'}" for k, v in wt.items())))
    # 20 구멍·동전 칸
    lid_in = lid2d().difference(unary_union([tumbler_outline(), circ(HUB_DISC)])).area
    hex_keep = (ZE1 - ZE0 - 0.05) - (GAP_RING + (ZE0 - COL_Z1))     # 뚜껑과 추가 앞뒤로 가장 벌어져도 남는 육각 물림 길이
    rows.append(K.row("구멍 크기·굴대 틈·육각 끼움·동전 칸",
                      K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(BORE_R - J_R - 0.2) < 1e-9 and HEX_CLR >= 0.15
                      and POCKET_R * 2 >= COIN_D + 0.6 and POCKET_H >= N_STACK * COIN_T + 0.3 and lid_in < 1e-6 and hex_keep >= 2.0,
                      f"웜기어·뚜껑 꼬치 구멍 {K.TURN_D:g} mm(도는 구멍), 받침·덮개·손잡이 {K.FIT_D:g} mm(꼭 끼움), 웜 굴대 {2 * J_R:g} 와 홈 {2 * BORE_R:g} mm. "
                      f"추 판 육각 구멍은 뚜껑 돌기보다 한쪽 {HEX_CLR:g} mm 커서 끼워 함께 돌아요(추는 뚜껑 돌기를 통해 꼬치 둘레를 돎). "
                      f"동전 칸 지름 {2 * POCKET_R:g}·깊이 {POCKET_H:g} mm 에 100원 동전(지름 {COIN_D:g}, 두께 {COIN_T:g}) {N_STACK}개씩. 뚜껑은 추 판 안에 들어가요. "
                      f"추와 뚜껑은 앞의 멈춤 고리(틈 {GAP_RING:g})와 뒤의 축 목(틈 {ZE0 - COL_Z1:.1f}) 사이에 갇혀서, 추가 떨어져 부딪혀도 육각 돌기가 {hex_keep:.1f} mm 넘게 물려 있고 동전 칸도 열리지 않아요"))
    # 21 무대 안
    xs = (XG - (KNOB_X0 + KNOB_LEN), XG - X_LJ)
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위, 뒤판 위 끝 아래)",
                      xs[0] > K.BOARD_X[0] and xs[1] < K.BOARD_X[1] and YG - TUMBLER_R > K.BASE_TOP + 10 and YG + TUMBLER_R < K.BOARD_Y[1] - 5,
                      f"뒤판 가운데에서 왼쪽 {-xs[0]:g} mm(손잡이 꼬치 끝) ~ 오른쪽 {xs[1]:g} mm(웜 굴대 끝), 추가 돌며 닿는 높이 {YG - TUMBLER_R:g}~{YG + TUMBLER_R:g} mm"
                      f"(바닥판 윗면 {K.BASE_TOP:g}, 뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 손잡이를 옆으로 밀 때 굴대 층 사이 응력(실제 단면에서 잼)
    sh = shaft_stress()
    rows.append(K.row("손잡이를 옆으로 {n} N 밀 때 굴대 층 사이 응력이 {m} N/mm² 미만".replace("{n}", f"{PUSH_N:g}").replace("{m}", f"{SHAFT_SIGMA_MAX:g}"),
                      sh["sigma"] < SHAFT_SIGMA_MAX,
                      f"웜은 세워서 뽑아 층이 굴대를 가로질러요. 받침 팔 바깥 면에서 손잡이 몸까지 드러난 굴대를 입체에서 잘라 재면 가장 가는 곳은 팔 바깥 면에서 {sh['x'] - ARM_OUT:.1f} mm 떨어진 곳, 지름 {sh['d']:.2f} mm "
                      f"(굽힘 단면 계수 {sh['Z']:.1f} mm³). 손이 닿는 꼬치 끝까지 {sh['arm']:.1f} mm 라서 {PUSH_N:g} N 으로 옆으로 밀면 굽힘 {sh['M']:.0f} N·mm, 응력 {sh['sigma']:.1f} N/mm² "
                      f"(기준 {SHAFT_SIGMA_MAX:g} 미만, 층 사이 견딤 약 20)"))
    return rows


# ═════════════════ 그림 ═════════════════
TH_FIG = None


def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """오른쪽에서 본 모습(가로 = 앞뒤 z, 왼쪽이 뒤판, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def fig_pose(kind="lift"):
    """그림 자세: lift = 꼭대기 바로 앞(판화 모양), fall = 떨어지는 중, rest = 쉼"""
    cyc = cycle()
    if kind == "lift":
        c = [x for x in cyc if x[0] == "들어 올림"][-2]
    elif kind == "fall":
        c = [x for x in cyc if x[0] == "떨어짐"][2]
    elif kind == "back":
        c = [x for x in cyc if x[0] == "떨어짐"][-1]
    else:
        c = [x for x in cyc if x[0] == "쉼"][2]
    return c[1], c[2]


@lru_cache(None)
def _views(kind="lift"):
    S = statics()
    p, psi = fig_pose(kind)
    mv = movers_at(p, psi)
    items = [(k, v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")]
    return {k: _front(v) for k, v in items}, {k: _side(v) for k, v in items}


SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#dbe3ec", "#64748b")
COINC = ("#cbd5e1", "#475569")


def _coins_front(fr):
    return unary_union([fr[k] for k in fr if k.startswith("coin")])


def _draw_front(f, fr, coins=True):
    f.printed(fr["bracket"], 0.9)
    f.path(fr["skL"], *SKC, 0.8, 0.5)
    f.path(fr["skR"], *SKC, 0.8, 0.5)
    f.printed(fr["cap"], 0.95)
    f.printed(fr["worm"], 0.95, "hp2")
    f.path(fr["knob"], *SKC, 0.9)
    f.printed(fr["gear"], 0.95)
    f.printed(fr["tumbler"], 0.55)
    f.printed(fr["lid"], 0.75, "hp2")
    if coins:
        f.path(_coins_front(fr), COINC[0], COINC[1], 0.7, 0.35, dash="3 2")
    f.path(fr["ring"], *RINGC, 1.0)
    f.skewer_end(XG, YG, "", 0)


def _pin_marks(f, p, psi):
    """앞에서 안 보이는 핀 C 와 반원 벽을 점선으로"""
    w = affinity.translate(affinity.rotate(wall2d(), psi, origin=(0, 0)), XG, YG)
    pn = affinity.translate(affinity.rotate(pin2d(), p - PIN_A, origin=(0, 0)), XG, YG)
    f.path(w, "#fde68a", "#92400e", 1.1, 0.9, dash="4 2")
    f.path(pn, "#1d4ed8", "#1e3a8a", 1.0, 0.85)


def draw_assembly():
    fr, sd = _views("lift")
    p, psi = fig_pose("lift")
    f = K.Fig(1000, 700)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 회청 = 멈춤 고리, 회색 점선 = 동전. 파란 쐐기 = 핀, 노란 점선 = 반원 벽(추 뒤에 숨어 있어요).", "s", "start", px=True)
    sc = 2.9
    f.at(330, 625, sc)
    f.text(f.xy(-20, 0)[0], 78, "앞에서 본 모습 (핀이 추를 꼭대기 바로 앞까지 들어 올린 순간)", "t", px=True)
    f.board(cols=("B", "O"), rows=(2, 15))
    _draw_front(f, fr)
    _pin_marks(f, p, psi)
    f.skewer_end(XG, YG, "", 0)
    f.text(XG + 9, YG - 3, HOLE_G, "hn", "start")
    f.text(XG + 9, YG - YF + 2, HOLE_FIX, "hn", "start")
    for sx, h in zip((-1, 1), HOLE_CAP):
        f.text(XG + sx * CAP_X, YW_G - 19, h, "hn")
    f.arc_arrow(XG, YG, TUMBLER_R + 4, 20, 70)
    f.label(XG - 35, YG + 35, -95, 162, "반달 추(텀블러)", "start", "s")
    f.label(XG - 30, YG + 22, -95, 152, f"동전 뚜껑(100원 동전 {N_COIN}개)", "start", "s")
    f.label(XG + 28, YG - 16, 60, 40, "웜기어(이 24개)", "start", "s")
    f.label(XG - 14, YW_G - 3, -95, 30, "웜(손잡이와 한 몸)", "start", "s")
    th_f = theta_of(p - 180.0 - PIN_A)
    kx, ky = XG - (KNOB_X0 + KNOB_LEN - 4), YW_G - KNOB_R * math.cos(math.radians(th_f))
    f.label(kx, ky, -95, 92, "손잡이 꼬치(돌리는 곳)", "start", "s")
    # ── 오른쪽 옆 ──
    f.at(640, 625, sc)
    f.text(f.xy(30, 0)[0], 78, "오른쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 22, 0, 168), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["bracket"], 0.9)
    for k in ("skF", "skG", "skR"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["cap"], 0.9)
    f.printed(sd["worm"], 0.8, "hp2")
    f.path(sd["knob"], *SKC, 0.9)
    f.printed(sd["gear"], 0.9)
    f.printed(sd["tumbler"], 0.8)
    f.printed(sd["lid"], 0.9, "hp2")
    f.path(sd["ring"], *RINGC, 1.0)
    f.label(ZE0 + 1, YG + 40, 70, 160, "추 판", "start", "s")
    f.label(ZL1 - 1, YG + 30, 70, 148, "동전 뚜껑", "start", "s")
    f.label((W_Z0 + ZE0) / 2, YG + 10, 70, 122, "반원 벽(추와 한 몸)", "start", "s")
    f.label((G_ZF + COL_Z1) / 2, YG - 6, 70, 106, "축 목 + 핀", "start", "s")
    f.label(ZW, YG - 25, 70, 88, "웜기어", "start", "s")
    f.label(ZW + 8, YW_G, 70, 58, "웜", "start", "s")
    f.dimension(0, 28, ZW, 28, f"{ZW:g}", off=(0, -6))
    f.dimension(0, 172, ZE0, 172, f"{ZE0:g}", off=(0, -6))
    f.text(-3, 15, "뒤판", "s")
    lines = [f"꼬치: {SK_G} mm 는 {HOLE_G}(웜기어·추 축), {SK_FIX} mm 는 {HOLE_FIX}(받침 고정), {SK_CAP} mm 2개는 {HOLE_CAP[0]}·{HOLE_CAP[1]}(덮개), {KNOB_LEN} mm 는 손잡이. 멈춤 고리 2 mm 1개.",
             "손잡이를 돌리면 웜기어가 천천히 시계 반대 방향으로 돌고, 웜기어와 한 몸인 핀이 추 뒤의 반원 벽 끝을 밀어 추를 들어 올려요.",
             "추의 무게중심이 꼭대기(가운데)를 넘으면 추가 핀을 두고 혼자 반 바퀴 가까이 「툭」 떨어져요. 손잡이 24바퀴에 한 번."]
    for i, ln in enumerate(lines):
        f.text(20, 640 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # ── 추 ──
    f.at(170, 250, 2.2)
    title(170, 66, "반달 추 뒤에서 (1개)")
    tb = affinity.scale(_front(tumbler_local()), -1, 1, origin=(0, 0))      # 뒤에서 본 모습(좌우가 바뀜)
    f.printed(tb)
    f.path(affinity.scale(wall2d(), -1, 1, origin=(0, 0)), "#fde68a", "#92400e", 1.2, 0.9)
    f.dimension(-TUMBLER_R, -30, TUMBLER_R, -30, f"Ø{2 * TUMBLER_R:g}(바깥 호)", off=(0, 16))
    f.label(9, -10, 30, -46, f"반원 벽(속 빈 축) 반지름 {W_R0:g}~{W_R1:g}, 높이 {ZE0 - W_Z0:g}", "middle", "s")
    f.label(-3, 2, -40, -46, f"육각 구멍 {HEX_A + 2 * HEX_CLR:g}", "middle", "s")
    f.text(0, -64, f"판 두께 {T_E:g}. 반원 벽 쪽이 위로 서게 뽑아요", "s")
    # ── 뚜껑 ──
    f.at(470, 250, 2.2)
    title(470, 66, "동전 뚜껑 뒤에서 (1개)")
    lb = affinity.scale(_front(lid_local()), -1, 1, origin=(0, 0))
    f.printed(lb, 0.95, "hp2")
    for cx_, cy_ in pocket_centers():
        f.path(circ(COIN_D / 2, 64, -cx_, cy_), COINC[0], COINC[1], 0.8, 0.5, dash="3 2")
    c0 = pocket_centers()[0]
    f.dimension(-c0[0] - POCKET_R, c0[1] - POCKET_R - 4, -c0[0] + POCKET_R, c0[1] - POCKET_R - 4, f"칸 Ø{2 * POCKET_R:g}", off=(0, 15))
    f.text(-10, -40, f"칸 깊이 {POCKET_H:g}: 100원 동전 {N_STACK}개씩", "s")
    f.label(0, 0, 20, -20, f"육각 돌기 {HEX_A:g}, 높이 {ZE1 - ZE0 - 0.05:.2f}", "start", "s")
    # ── 웜기어 ──
    f.at(800, 230, 2.6)
    title(800, 66, "웜기어 + 축 목 + 핀 (1개, 한 몸)")
    f.printed(_front(gear_local()))
    f.path(circ(RG, 192), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.path(pin2d(), "#1d4ed8", "#1e3a8a", 1.0, 0.85)
    f.dimension(-RG_TIP, -RG_TIP - 5, RG_TIP, -RG_TIP - 5, f"이끝 Ø{2 * RG_TIP:g}", off=(-40, 16))
    f.text(0, RG_TIP + 4, f"이 {NG}개, 파란 점선 = 피치원 Ø{2 * RG:g}", "s")
    f.label(R_PIN - 3, 0, 18, -RG_TIP - 26, f"핀(앞으로 {COL_Z1 - G_ZF:g} mm)", "start", "s")
    # ── 웜 ──
    f.at(130, 600, 2.4)
    title(330, 430, "웜 + 손잡이 옆에서 (1개, 한 몸)")
    f.printed(_front(worm_local()), 0.95, "hp2")
    f.dimension(XL, -RW_TIP - 4, X_JR0, -RW_TIP - 4, f"나사 {X_JR0 - XL:.1f}", off=(0, 15))
    f.dimension(X_LJ, -RW_TIP - 22, CR_X1, -RW_TIP - 22, f"{CR_X1 - X_LJ:g}", off=(0, 15))
    f.dimension(-RW_TIP - 16, -RW_TIP, -RW_TIP - 16, RW_TIP, f"Ø{2 * RW_TIP:g}", off=(-22, 4))
    f.label(CR_X1 - 1, KNOB_R, CR_X1 + 6, KNOB_R + 10, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(축에서 {KNOB_R:g})", "start", "s")
    f.label(48, -CR_HUB_R, 50, -RW_TIP - 10, f"굵은 목 Ø{2 * CR_HUB_R:g}", "start", "s")
    f.text(0, RW_TIP + 14, f"왼나사 1줄, 한 바퀴에 {P_AX:.2f} mm 나아감", "s")
    # ── 받침 ──
    f.at(620, 610, 1.9)
    title(640, 430, "받침 앞에서 (1개, 조립하면 팔이 아래)")
    fb = affinity.rotate(_front(bracket_local()), 180, origin=(0, 0))
    f.printed(fb)
    f.dimension(-ARM_OUT, -CD - 5, ARM_OUT, -CD - 5, f"{2 * ARM_OUT:g}", off=(0, 14))
    f.label(2, 0, 22, 14, f"{HOLE_G} 긴 기둥(높이 {G_Z0:g})", "start", "s")
    f.label(2, -YF, 22, 34, f"{HOLE_FIX} 막힌 기둥", "start", "s")
    f.label(-CAP_X, -CD + 2, -78, -CD + 30, f"반달 홈 Ø{2 * BORE_R:g}", "start", "s")
    # ── 덮개 ──
    f.at(830, 600, 2.6)
    title(890, 430, "덮개 옆 (1개)")
    cs_ = affinity.translate(_side(cradle_local()), 0, -CAP_Y0)
    f.printed(cs_)
    f.dimension(0, CAP_Y1 - CAP_Y0 + 4, ARM_Z1, CAP_Y1 - CAP_Y0 + 4, f"{ARM_Z1:g}", off=(0, -6))
    f.text(ZW, -8, "반달 홈", "s")
    f.text(ZW - 8, -16, f"꼬치 구멍 Ø{K.FIT_D:g} 깊이 {CAP_HOLE_Z1:g}", "s")
    f.text(ZW - 12, -24, "두 덮개를 막대로 이은 한 몸", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_G} mm 1개({HOLE_G}), {SK_FIX} mm 1개({HOLE_FIX}), {SK_CAP} mm 2개({HOLE_CAP[0]}·{HOLE_CAP[1]}), {KNOB_LEN} mm 1개(손잡이)",
             f"멈춤 고리(공용) 2 mm 1개(동전 뚜껑 앞). 더 살 것: 100원 동전 {N_COIN}개.",
             "뽑을 부품: 웜(손잡이 한 몸)·웜기어(핀 한 몸)·받침·덮개·추·동전 뚜껑 각 1개. 모두 서포트 없이 뽑아요(웜은 세워서, 브림을 켜요).",
             "핀이 반원 벽의 한 끝을 밀어 추를 올리고, 추가 꼭대기를 넘으면 반원 벽의 다른 끝이 핀에 닿을 때까지 혼자 떨어져요."]
    for i, ln in enumerate(rows_):
        f.text(30, 880 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views("lift")
    frr, _ = _views("rest")
    base = box(-95, 5.5, 65, K.BASE_TOP)
    br, gr, ring, wm, kn = fr["bracket"], fr["gear"], fr["ring"], fr["worm"], fr["knob"]
    caps = fr["cap"]
    tl = unary_union([frr["tumbler"], frr["lid"]])
    steps = [
        dict(cap=f"받침을 팔이 아래로 가게 {HOLE_G}·{HOLE_FIX} 에 대고 {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로, {SK_G} mm 꼬치를 {HOLE_G} 로 밀어 넣어요.",
             new=[br], old=[base], sk=[HOLE_FIX, HOLE_G],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 긴 기둥", G_Z0, "new"), ("앞으로", SK_G - K.BOARD_T - G_Z0, "gap")], stack_title=f"{HOLE_G} 꼬치 옆모습({SK_G} mm)"),
        dict(cap="웜기어를 핀이 앞을 보게 꼬치에 끼워 받침 기둥 끝에 닿게 해요.",
             new=[gr], old=[base, br], sk_old=[HOLE_FIX, HOLE_G],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 기둥", G_Z0, "old"), ("웜기어", GW, "new"), ("목·핀", COL_Z1 - G_ZF, "new")], stack_title=f"{HOLE_G} 꼬치 옆모습"),
        dict(cap="웜 양 끝 굴대를 덮개의 두 반달 홈에 얹고, 덮개를 밑에서 잡아 웜과 함께 들어 올려 굴대를 두 팔의 홈에 넣어요.",
             new=[wm, caps], old=[base, br, gr], sk_old=[HOLE_FIX, HOLE_G], arrows=[(10, YW_G - 34, 10, YW_G - 20)]),
        dict(cap=f"덮개를 받친 채 {SK_CAP} mm 꼬치를 뒤에서 {HOLE_CAP[0]}·{HOLE_CAP[1]} 로 덮개 속 끝까지 넣어요. 손잡이 끝에 {KNOB_LEN} mm 꼬치를 꽂아요.",
             new=[kn], old=[base, br, gr, wm, caps], sk=list(HOLE_CAP), sk_old=[HOLE_FIX, HOLE_G],
             stack=[("뒤판", K.BOARD_T, "board"), (f"덮개(꼬치는 속 {SK_CAP - K.BOARD_T:g} mm 까지)", ARM_Z1, "new")], stack_title=f"덮개 꼬치 옆모습({SK_CAP} mm)"),
        dict(cap=f"동전 뚜껑 칸에 100원 동전을 {N_STACK}개씩 넣고 추를 덮어 육각 돌기에 끼워요. 둘을 함께 반원 벽이 뒤를 보게 {HOLE_G} 꼬치에 끼우고 2 mm 멈춤 고리를 끼워요.",
             new=[tl, ring], old=[base, br, gr, wm, caps, kn], sk_old=[HOLE_FIX, HOLE_G] + list(HOLE_CAP),
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 기둥", G_Z0, "old"), ("웜기어", GW, "old"), ("목·핀", COL_Z1 - G_ZF, "old"), ("", ZE0 - COL_Z1, "gap"),
                    ("추", T_E, "new"), ("뚜껑", ZL1 - ZE1, "new"), ("", GAP_RING, "gap"), ("고리", RING_T, "ring")], stack_title=f"{HOLE_G} 꼬치 옆모습"),
        dict(cap="손잡이 꼬치가 위에서 앞쪽(뒤판의 반대쪽)으로 넘어오게 돌려요. 핀이 추를 들어 올리다 꼭대기를 넘으면 추가 혼자 「툭」 떨어져요.",
             old=[base, br, gr, wm, caps, kn, unary_union([fr["tumbler"], fr["lid"]]), ring], sk_old=[HOLE_FIX, HOLE_G] + list(HOLE_CAP),
             spin=[(XG, YG, TUMBLER_R + 4, 20, 75)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("B", "Q"), rows=(2, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로."""
    p, psi = fig_pose("lift")
    phi = p - 180.0 - PIN_A
    th = theta_of(phi)
    coin_lb = "100원 동전"
    return dict(
        turn=0,
        view=dict(az=-32, el=20, zoom=1.35),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_G} mm 1개, {SK_FIX} mm 1개, {SK_CAP} mm 2개, {KNOB_LEN} mm 1개. 천천히 도는 바퀴가 무거운 추를 들어 올렸다가 놓쳐서, 추가 갑자기 뛰어요.", add=[]),
            dict(text=f"받침의 넓은 판을 뒤판 앞면에 대요. 두 팔이 아래, 긴 기둥이 {HOLE_G} 에 와요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 끝까지 넣어요.",
                 add=[dict(kind="print", file="067-bracket.stl", solid=bracket_asm()),
                      dict(kind="skewer", len=SK_FIX, at=HOLE_FIX, solid=skewer_fix())]),
            dict(text=f"{SK_G} mm 꼬치를 뒤에서 {HOLE_G} 로 밀어 받침의 긴 기둥을 지나게 해요. 뒤끝은 뒤판 뒷면과 같게 해요. 웜기어와 추의 축이 돼요.",
                 add=[dict(kind="skewer", len=SK_G, at=HOLE_G, solid=skewer_G())]),
            dict(text="웜기어를 핀(축 목에서 튀어나온 쐐기)이 앞을 보게 꼬치에 끼워 받침 기둥 끝에 닿게 해요.",
                 add=[dict(kind="print", file="067-gear.stl", solid=gear_asm(phi))]),
            dict(text="덮개를 반달 홈이 위를 보게 들고 웜 양 끝 굴대를 두 홈에 얹어요(손잡이가 왼쪽). 덮개를 밑에서 잡고 웜과 함께 들어 올려, 굴대를 두 팔의 반달 홈에 넣어요. 나사산이 웜기어 이 사이로 들어가야 해요.",
                 add=[dict(kind="print", file="067-worm.stl", solid=worm_asm(th)),
                      dict(kind="print", file="067-cap.stl", solid=cap_asm())]),
            dict(text=f"덮개를 받친 채 {SK_CAP} mm 꼬치를 뒤에서 {HOLE_CAP[0]}·{HOLE_CAP[1]} 로 밀어 덮개 속 끝까지 넣어요.",
                 add=[dict(kind="skewer", len=SK_CAP, at=HOLE_CAP[0], solid=skewer_cap(0)),
                      dict(kind="skewer", len=SK_CAP, at=HOLE_CAP[1], solid=skewer_cap(1))]),
            dict(text=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text=f"동전 뚜껑 칸에 100원 동전을 {N_STACK}개씩 넣고 추를 덮어 육각 돌기에 끼워요. 둘을 함께 반원 벽이 뒤를 보게 {HOLE_G} 꼬치에 끼우고(핀은 벽이 없는 쪽), 2 mm 멈춤 고리를 끼워요.",
                 add=[dict(kind="print", file="067-tumbler.stl", solid=tumbler_asm(psi)),
                      dict(kind="print", file="067-lid.stl", solid=lid_asm(psi)),
                      dict(kind="ring", t=2, solid=ring_G())]
                 + [dict(kind="buy", label=coin_lb, solid=c) for c in coins_asm(psi)]),
            dict(text="손잡이 꼬치가 위에서 앞쪽(뒤판의 반대쪽)으로 넘어오게 천천히 돌려요. 핀이 추를 들어 올리다가 추가 꼭대기를 넘으면 혼자 「툭」 떨어져 반 바퀴 가까이 뛰어요. 24바퀴에 한 번이에요.", add=[]),
        ])
