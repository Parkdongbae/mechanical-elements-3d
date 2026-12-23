# 170 교차 팔 조속기 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m170.ts(키트 src/mm507/kit/k170.ts), 설계표 docs/mm507-sheets/170.md.
# 손잡이가 큰 베벨 기어를 돌리고, 큰 기어가 작은 기어와 굴대를 두 배 빠르게 돌려요. 굴대 위쪽 핀 하나에 두 팔이 가위처럼 엇갈려 꽂혀 있어요.
# 빨리 돌면 아래의 두 공이 벌어지고, 팔은 핀 위로도 이어져 있어서 위 끝도 함께 벌어져요. 위 끝에 걸린 짧은 링크 둘이 밸브 막대를 끌어 내려요(팔을 미끄럼 통에 잇지 않는 것이 이 장치의 특징).
# 느려지면 공이 제 무게로 내려오고 밸브 막대가 올라가요(원본에도 스프링이 없어요. 무대가 서 있어 무게 방향이 원본과 같아요).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z −6~0). 이 파일의 조립 입체는 모두 이 좌표.
# 「굴대 좌표」(로컬): 세로 굴대 = 로컬 z(위 +), 원점 = 두 팔이 꽂힌 핀 높이, 로컬 x = 조립 x, 로컬 y = 뒤판 쪽. 조립 = (x, Y_H + z, ZC − y).
#   로컬 z 축 둘레로 + 돌리면 위에서 보아 시계 반대 방향(모델 rotation.y 와 같은 방향).
# 「팔 좌표」: 원점 = 핀, 공이 바로 아래(−z), 위 끝 핀이 바로 위(+z). 오른쪽으로 벌어진 각 A 만큼 젖히면 굴대 좌표(공이 오른쪽인 팔은 위 끝이 왼쪽 — 엇갈림).
import io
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

NO = 170
NAME = "교차 팔 조속기"
MODEL = "m170"
DEG = math.pi / 180
U = K.UNIT

# ═════════════════ 원본(모델 × 50 mm) ═════════════════
M_LU, M_LA, M_LK, M_BALL = 0.28 * U, 0.5 * U, 0.26 * U, 0.1 * U             # 핀 위 팔 14, 핀 아래 팔 25, 짧은 링크 13, 공 반지름 5
M_A0, M_A1 = 24.0, 48.0                                                     # 팔 각(느림·빠름)
M_NP, M_NC = 10, 20                                                         # 구동 기어 : 굴대 기어
M_ZC = (0.275 + 0.30) * U                                                   # 굴대가 뒤판 앞면에서 28.75
M_PV = 2.05 * U                                                             # 핀 높이 102.5


def m_top(a):
    """원본의 위 꼭짓점 높이(핀에서)"""
    return M_LU * math.cos(a * DEG) + math.sqrt(M_LK ** 2 - (M_LU * math.sin(a * DEG)) ** 2)


M_STROKE = m_top(M_A0) - m_top(M_A1)                                        # 밸브 막대 행정

# ═════════════════ 자리 ═════════════════
ZC = 39.2                                   # 굴대가 뒤판 앞면에서 떨어진 거리(손가락 자리 13.2 + 손가락 반지름 8 + 손잡이 반지름 18)
PEG_HOLES = ("A1", "B1", "N1", "A12", "B12", "N12", "N7")      # 받침틀을 거는 꼬치 구멍(왼쪽은 붙잡은 손잡이가 세게 당겨 둘씩)
PEG_XY = [K.hole(h) for h in PEG_HOLES]
PEG = 15
SK_BACK = K.BOARD_T + 2.0                   # 꼬치가 뒤판 뒤로 2 mm 나와요
PEG_DEPTH = PEG - SK_BACK + 1.0             # 받침틀 막힌 구멍 깊이

# ═════════════════ 팔·공·짧은 링크 ═════════════════
A0, A1 = M_A0, M_A1                         # 벌어진 각: 느릴 때(위 핀이 홈 위 끝에 닿음), 빠를 때(꼭짓점 핀이 홈 아래 끝에 닿음)
BR = 14.2                                   # 공 반지름
REACH = 37.0                                # 다 벌어졌을 때 공 바깥 끝이 축에서 떨어진 거리(뒤판과 2 mm 넘게)
L = (REACH - BR) / math.sin(A1 * DEG)       # 핀에서 공 가운데까지
LU, LK = 17.5, 21.0                         # 핀에서 팔 위 끝 핀까지, 짧은 링크 길이
RT, RF, RS = K.TURN_D / 2, K.FIT_D / 2, K.SKEWER_D / 2
EYE = RT + 2.1                              # 도는 구멍 둘레 눈 반지름
EYF = RF + 2.1                              # 꼭 끼는 구멍 둘레 눈 반지름
ARM_HW, ARM_HU = 4.8, 4.8                   # 팔 판 반폭(핀 아래, 핀 위)
EYA = RT + 2.9                              # 팔 가운데 구멍 둘레 눈 반지름(끝 멈춤에 부딪힐 때 가장 크게 휘는 곳이라 넓힘)
CUT = 0.80                                  # 공 아래를 자른 자리(반지름의 배) — 평평한 면을 바닥에 놓고 뽑아요

# ── 앞뒤(로컬 y) 켜: 밸브 막대 | 굴대 머리 | 안쪽 링크 | 바깥 링크(= 안쪽 팔) | 바깥 팔 ──
HB = 4.2                                    # 가운데 기둥(굴대 머리) 반두께. 이 면을 바닥에 놓고 굴대를 눕혀 뽑아요
GP = 0.3                                    # 켜 사이 틈
TK = 2.1                                    # 링크 판 두께
LKI = 0.7                                   # 링크 판의 안쪽 변(두 핀 줄에서 바깥으로)
TP = 3.1                                    # 팔 판 두께
YLA = HB + GP                               # 안쪽 링크 안면
YLB = YLA + TK + GP                         # 바깥 링크 안면
YA = YLA + TK + GP                          # 안쪽 팔 안면(위 핀에서 안쪽 링크 바깥)
YB = YA + TP + GP                           # 바깥 팔 안면
PPIN, APIN, BPIN, TPIN = 30, 20, 25, 20   # 가운데 핀, 안쪽 팔 위 핀, 바깥 팔 위 핀, 꼭짓점 핀 꼬치 길이

# ═════════════════ 굴대 머리(가운데 기둥의 홈) ═════════════════
R_S = 5.6                                   # 굴대 반지름
TUBE = 0.2                                  # 굴대와 구멍 틈(한쪽)
VR_T, VR_G = 3.1, 0.25                      # 밸브 막대 두께, 안내 통로와 틈(한쪽, 앞뒤)
VR_W = RF + 2.0                             # 밸브 막대 반폭(꼭짓점 핀 구멍 둘레 살 2)
SLOT = VR_W + 0.2                           # 홈·통로 반폭
BOX_L = 13.6                                # 머리 꼭대기의 네모 통로 길이
NECK = 4.1                                  # 팔 위 핀이 지나가는 높이의 기둥 반폭
HEAD = 7.6                                  # 핀 둘레의 기둥 반폭
HEAD2 = SLOT + 4.0                          # 홈 둘레의 기둥 반폭
Z_NK0 = 6.0                                 # 좁은 기둥이 시작하는 높이
ARC_R0, ARC_R1, ARC_DEG, ARC_T = 11.2, 15.8, 58.0, 5.0      # 곡선 막대: 안·바깥 반지름, 반각(아래에서), 두께


def top_z(a):
    """팔 각 a 에서 꼭짓점 핀 높이(핀에서)"""
    return LU * math.cos(a * DEG) + math.sqrt(LK * LK - (LU * math.sin(a * DEG)) ** 2)


def beta(a):
    """링크가 세로에서 기운 각(라디안)"""
    return math.asin(LU * math.sin(a * DEG) / LK)


STROKE = top_z(A0) - top_z(A1)
Z_S0 = top_z(A1) - VR_W                      # 홈 아래 끝(밸브 막대 아랫면이 닿는 끝 멈춤)
Z_S1 = top_z(A0) + RS                       # 홈 위 끝 = 통로 아랫면(꼭짓점 핀이 닿는 끝 멈춤)
Z_HD = Z_S1 + BOX_L                         # 머리 꼭대기
Z_NK1 = Z_S0 - 3.2                          # 좁은 기둥이 끝나는 높이
T_W = Z_HD - top_z(A1) + 2.5                # 밸브 막대의 넓은 곳이 끝나는 높이(꼭짓점 핀에서)
T_TIP = T_W + 5.0                           # 밸브 막대 끝

# ═════════════════ 베벨 기어(꼭짓점 = 두 축이 만나는 점) ═════════════════
NS, ND, MOD, FACE = 16, 32, 1.9, 11.0         # 작은 기어·큰 기어 잇수, 모듈(뒤끝), 이 폭
RPS_, RPD = NS * MOD / 2, ND * MOD / 2      # 피치 반지름
ADS, ADG, CLS, CLG = 0.66, 1.36, 0.30, 0.36  # 이끝 높이(작은·큰 기어)와 이뿌리 틈(모듈의 배) — 161 번과 같은 까닭(다가오며 미끄러지는 구간을 줄임)
BLS, BLG = 0.18, 0.50                       # 이를 얇게 깎은 양
RATIO = ND / NS
G_UP, G_OUT = 0.48, 0.45                    # 큰 기어를 이론 자리보다 위로·바깥(왼쪽)으로 띄운 양(구멍 틈만큼 놀아도 이가 끼지 않게)

# ═════════════════ 작은 기어(원점 = 두 축이 만나는 점, 위 +) ═════════════════
_ds = math.atan2(NS, ND)
W_HEEL = RPS_ / math.tan(_ds) + RPS_ * math.tan(_ds) - (RPS_ / math.cos(_ds) - (ADG + CLS) * MOD) * math.sin(_ds)      # 두 축이 만나는 점에서 작은 기어 넓은 끝 뒷면까지
KX, KR = 3.9, 4.8                           # 굴대 아래 끝: 옆을 평평하게 깎은 반폭(기어와 함께 돌게), 둥근 곳 반지름
KGAP = 0.12                                 # 그 구멍 틈
H_HUB = 11.0                                # 넓은 끝 밑 통 길이
HUB_R = 10.7
PIN_X = 5.0                                 # 가로 핀이 굴대 옆을 스쳐 지나가는 자리(굴대에는 옆 홈만 파여 살이 두껍게 남음)
XPIN = 20                                   # 가로 핀 꼬치 길이
H_FLOOR = 3.0                               # 굴대 끝을 받치는 바닥 두께
NUB_R, NUB_L = 4.0, 6.5                     # 선반 구멍에 서는 끝
PIN_UP = RF + 2.3                           # 가로 핀 구멍 가운데가 굴대 아래 끝에서 올라온 높이

# ═════════════════ 큰 기어·구동 굴대(로컬 w = 두 축이 만나는 점에서 왼쪽으로) ═════════════════
HR = 18.0                                   # 손잡이 구멍이 축에서 떨어진 거리
H_DEPTH = 10.0
HANDLE_SK = 25
W_BACK = 22.6                               # 큰 기어 뒷면
W_FRONT = R_S + 0.9                         # 큰 기어 가운데 앞면(굴대에 닿기 전)
DS_R = 6.2                                  # 구동 굴대 반지름
HEX = 11.0                                   # 끝 육각(마주 보는 변 사이)
HEXG = 0.12
COT, COT_GAP = 20, 0.15                     # 멈춤 꼬치 길이, 양옆 틈
SH_GAP = 0.15                               # 크랭크 어깨와 받침 사이
W_COT = W_BACK + COT_GAP + RS               # 멈춤 꼬치 자리
W_P0 = W_COT + RS + COT_GAP                 # 오른 받침 판 오른쪽 면
BO_T, BO_SP = 6.0, 34.0                     # 받침 판 두께, 판 사이(가운데에서 가운데)
W_P1 = W_P0 + BO_SP + BO_T                  # 왼 받침 판 왼쪽 면
CR_T = 13.1                                 # 크랭크 두께
SHO_R, SHO_T = DS_R + 2.2, 0.5              # 받침 판에 닿는 어깨(크랭크 안쪽 면에서 도드라진 둥근 턱) — 크랭크 팔이 판에 닿아 뻑뻑해지지 않게
W_CR = W_P1 + SH_GAP + SHO_T                # 크랭크 안쪽 면
W_END = W_CR + CR_T                         # 크랭크 바깥 면
CR_R = 9.2                                  # 크랭크 가운데 둥근 끝 반지름
BO_HY = DS_R + TUBE + 3.8                   # 받침 판 반높이

# ═════════════════ 높이 쌓기(조립 y) ═════════════════
SHELF_T = 8.4
PIV_DEPTH = 6.0
Y_SF = K.BASE_TOP + SHELF_T                 # 선반 윗면
Y_NB = Y_SF - PIV_DEPTH                     # 작은 기어 끝이 서는 바닥
Y_HUB = Y_NB + NUB_L                        # 작은 기어 통 아랫면
Y_AP = Y_HUB + H_HUB + W_HEEL               # 두 축이 만나는 점
Y_P = Y_AP + G_UP                           # 구동 축 높이
Y_SB = Y_HUB + H_FLOOR                      # 굴대 아래 끝
Y_R0 = Y_P + RPD + 0.6                      # 위 받침 고리 아랫면
RING_H = 12.2
Y_R1 = Y_R0 + RING_H
Y_H = Y_R1 + 1.5 + L * math.cos(A0 * DEG) + BR * math.cos(math.acos(CUT) - A0 * DEG)      # 두 팔이 꽂힌 핀 높이(공이 가장 낮을 때 받침 고리 위)
Z_BOT = Y_SB - Y_H                          # 굴대 아래 끝(굴대 좌표)
Z_GT = Y_AP - Y_H                           # 두 축이 만나는 점(굴대 좌표)

# ═════════════════ 받침틀 ═════════════════
PL_T, PL_T2 = 5.0, 8.0                       # 판 두께, 왼쪽 두 팔(걸이 꼬치로 뻗은 곳) 두께
PB_R, PB_T = 6.0, 10.0
SWEEP = REACH + 1.4
ARM_HX = R_S + TUBE + 2.4                   # 고리 받침 팔 반폭
COL_X = math.sqrt(SWEEP ** 2 - (ZC - PL_T) ** 2) + 0.3      # 공이 도는 높이에서 양쪽 기둥의 안쪽 끝
PL_XL, PL_XR = -107.0, 36.0
Y_TOP = PEG_XY[3][1] + PB_R + 0.5
Y_LOW = Y_R1                                # 아래쪽 판 윗면

FINGER_D, FINGER_LEN = 16.0, 15.0
PINCH = 13.2
PLA = 1.24
BAMBOO = 0.7
G = 9.81
HAND_N, HOLD_N = 10.0, 50.0
MUS = (0.2, 0.3, 0.5)
LIM_LAYER, LIM_FLAT, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
PEG_LIM = 15.0 / 1.1
PINCH_LIM = 140.0 / 4.0 / 1.1


# ═════════════════ 도우미 ═════════════════
def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, max(8, n // 4))


def cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def cone(r0, r1, z0, z1, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((0, 0, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform(np.array(rows, dtype=float))


def yprism(poly_xz, y0, y1):
    """(x, z) 평면 모양을 y 방향으로 세움"""
    return tf(K.prism(poly_xz, y0, y1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


def xprism(poly_yz, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 세움"""
    return tf(K.prism(poly_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def teardrop(cx, cy, r, up=(0.0, 1.0), top=None):
    """구멍 단면(원 + 뽑는 위쪽이 45도로 뾰족) — 눕혀 뽑는 구멍이 받침 없이 뽑혀요. top = 뾰족한 끝을 구멍 위로 top 만큼에서 평평하게 자름(살이 얇아지지 않게. 폭 2 mm 쯤은 그냥 건너질러 뽑혀요)"""
    ux, uy = up
    k = r * math.sqrt(0.5)
    px, py = -uy, ux
    tip = (cx + ux * r * math.sqrt(2), cy + uy * r * math.sqrt(2))
    g = unary_union([circ(r, cx, cy, 64), Polygon([(cx + ux * k + px * k, cy + uy * k + py * k), tip, (cx + ux * k - px * k, cy + uy * k - py * k)])])
    if top is None:
        return g
    h, w = r + top, 3 * r
    return g.intersection(Polygon([(cx + ux * a + px * b, cy + uy * a + py * b) for a, b in ((h, w), (h, -w), (-w, -w), (-w, w))]))


def tilt_y(m, a):
    """팔 좌표 → 벌어진 각 a(도)"""
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return tf(m, [[c, 0, -s, 0], [0, 1, 0, 0], [s, 0, c, 0]])


def ovl(a, b):
    p, q = a.bounding_box(), b.bounding_box()
    if any(p[k] >= q[k + 3] or q[k] >= p[k + 3] for k in range(3)):
        return 0.0
    return float((a ^ b).volume())


def gap(a, b, lim=40.0):
    p, q = a.bounding_box(), b.bounding_box()
    if any(p[k] - lim >= q[k + 3] or q[k] - lim >= p[k + 3] for k in range(3)):
        return lim
    return float(a.min_gap(b, lim))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def to_asm(m, ang=0.0, up=0.0):
    """굴대 좌표 입체 → 조립: 굴대 둘레로 ang 도 돌리고 up 만큼 올림"""
    if ang:
        m = m.rotate((0, 0, ang))
    return tf(m, [[1, 0, 0, 0], [0, 0, 1, Y_H + up], [0, -1, 0, ZC]])


# ═════════════════ 베벨 이(앞 번호 025 의 만드는 법: 뒷원뿔에 편 평기어를 꼭짓점으로 줄임) ═════════════════
def add_ded(z):
    a, b = (ADS, ADG) if z == NS else (ADG, ADS)
    return a * MOD, (b + (CLS if z == NS else CLG)) * MOD


def bevel_teeth(z, mate):
    """꼭짓점 원점, 축 +w 인 베벨 기어 이(가운데까지 꽉 참)"""
    dl = math.atan2(z, mate)
    al = 20.0 * DEG
    rp = z * MOD / 2
    ao, rv, wq = rp / math.sin(dl), rp / math.cos(dl), rp / math.tan(dl) + rp * math.tan(dl)
    st = (ao - FACE) / ao
    rb, ra, rf = rv * math.cos(al), rv + add_ded(z)[0], rv - add_ded(z)[1]
    step = 2 * math.pi * math.cos(dl) / z

    def inv(a):
        return math.tan(a) - a

    def psi(r):
        r = max(r, rb)
        return (math.pi * MOD / 2 - (BLS if z == NS else BLG)) / (2 * rv) + inv(al) - inv(math.acos(min(1.0, rb / r)))
    r0 = max(rf, rb)
    radii = np.linspace(r0, ra, 12)
    out = []
    for k in range(z):
        c = step * k
        if rf < rb:
            out.append((rf, c - psi(rb)))
        out += [(r, c - psi(r)) for r in radii]
        out += [(ra, c + t) for t in np.linspace(-psi(ra), psi(ra), 6)[1:-1]]
        out += [(r, c + psi(r)) for r in radii[::-1]]
        if rf < rb:
            out.append((rf, c + psi(rb)))
        out += [(rf, a) for a in np.linspace(c + psi(r0), c + step - psi(r0), 7)[1:-1]]
    H = np.array([(r * math.cos(dl) * math.cos(p / math.cos(dl)), r * math.cos(dl) * math.sin(p / math.cos(dl)), wq - r * math.sin(dl)) for r, p in out])
    n = len(H)
    rq = rf * 0.995                                                    # 뒷면·앞면이 뒷원뿔을 따라 이뿌리 안쪽까지 가게 하는 고리(이 뒤가 패이지 않게)
    R = np.array([(rq * math.cos(dl) * math.cos(p / math.cos(dl)), rq * math.cos(dl) * math.sin(p / math.cos(dl)), wq - rq * math.sin(dl)) for _, p in out])
    cw = wq - rq * math.sin(dl)
    V = np.vstack([H, H * st, R, R * st, [[0, 0, cw]], [[0, 0, cw * st]]])
    F = []
    for i in range(n):
        j = (i + 1) % n
        h0, h1, t0, t1, a0, a1, b0, b1 = i, j, n + i, n + j, 2 * n + i, 2 * n + j, 3 * n + i, 3 * n + j
        F += [(h0, t1, h1), (h0, t0, t1), (a0, h0, h1), (a0, h1, a1), (4 * n, a0, a1), (b0, t1, t0), (b0, b1, t1), (4 * n + 1, b1, b0)]
    F = np.array(F, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=F[:, ::-1].copy()))
    assert m.status() == mf.Error.NoError and m.volume() > 0
    return m


# ═════════════════ 부품 ═════════════════
def rot2(p, a):
    """팔 좌표 (x, z) → 오른쪽으로 a 도 벌어진 굴대 좌표"""
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return p[0] * c - p[1] * s, p[0] * s + p[1] * c


def fillet(g, r):
    """안쪽 모서리를 반지름 r 로 둥글게(살을 보탬)"""
    return g.buffer(r, 24).buffer(-r, 24)


def slot_plan():
    return box(-SLOT, Z_S0, SLOT, Z_S1).buffer(-1.0).buffer(1.0, 16)


def arc_plan():
    n = 60
    q = [math.radians(-90 - ARC_DEG + 2 * ARC_DEG * i / n) for i in range(n + 1)]
    g = Polygon([(ARC_R1 * math.cos(t), ARC_R1 * math.sin(t)) for t in q] + [(ARC_R0 * math.cos(t), ARC_R0 * math.sin(t)) for t in q[::-1]])
    return g.buffer(-1.0).buffer(1.0, 16)


@lru_cache(None)
def head_plan():
    """굴대 머리(앞에서 본 x, z): 핀 둘레, 좁은 기둥, 홈 둘레"""
    g = unary_union([box(-HEAD, -7.0, HEAD, Z_NK0), box(-NECK, 0.0, NECK, Z_NK1 + 1.0), box(-HEAD2, Z_NK1, HEAD2, Z_HD), box(-R_S, -12.0, R_S, 0.0)])
    return fillet(g, 1.5).buffer(-1.5).buffer(1.5, 16)


@lru_cache(None)
def spindle_local():
    """굴대 + 곡선 막대 + 홈 달린 머리(한 몸). 로컬 y = −HB 면을 출력판에 놓음"""
    zt = Z_GT + PIN_TOP + 0.3                                             # 작은 기어 윗면 바로 위부터 굵어짐
    m = cyl(R_S, zt, -5.0, n=128) + (cyl(KR, Z_BOT, zt + 0.1, n=128) ^ bx(-KX, KX, -40, 40, Z_BOT - 1, zt + 1))
    m = m ^ bx(-40, 40, -HB, 40, Z_BOT - 1, 10)
    m += yprism(head_plan(), -HB, HB) + yprism(arc_plan(), -HB, -HB + ARC_T)
    m -= yprism(slot_plan(), -20.0, 20.0) + yprism(circ(RF, n=64), -20.0, 20.0)
    m -= yprism(circ(RF, PIN_X, Z_BOT + PIN_UP, 64), -20.0, 20.0)                # 가로 핀이 지나는 옆 홈
    m -= bx(-SLOT, SLOT, -VR_T / 2 - VR_G, VR_T / 2 + VR_G, Z_S1 - 2.0, Z_HD + 1.0)      # 밸브 막대가 지나는 네모 통로
    return m


def spindle_print():
    """앞에서 본 모양 그대로 눕혀요(층이 굴대 길이와 나란)"""
    return _place(tf(spindle_local(), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]).rotate((0, 0, 45)))


_toe = 1 - FACE / math.hypot(RPS_, RPD)
_rv = RPS_ / math.cos(_ds)
PIN_RR = (_rv - add_ded(NS)[1]) * math.cos(_ds) * _toe                    # 좁은 끝 이뿌리 반지름
PIN_TOP = -W_HEEL * _toe + (add_ded(NS)[0] + add_ded(NS)[1]) * math.sin(_ds) * _toe      # 작은 기어 윗면(두 축이 만나는 점에서)


@lru_cache(None)
def pinion_local():
    """작은 베벨 기어 + 통 + 선반 구멍에 서는 끝(원점 = 두 축이 만나는 점)"""
    zb = -W_HEEL - H_HUB
    m = tf(bevel_teeth(NS, ND), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]])
    m += cyl(PIN_RR - 0.3, -W_HEEL * _toe - 1.0, PIN_TOP)                 # 좁은 끝 가운데를 이끝 높이까지 채움(바닥에 통째로 붙게)
    m += cyl(HUB_R, zb, -W_HEEL + 0.1)
    m += cyl(NUB_R, zb - NUB_L + 0.8, zb + 0.1) + cone(NUB_R - 0.8, NUB_R, zb - NUB_L, zb - NUB_L + 0.81)
    zf = zb + H_FLOOR
    m -= cyl(KR + KGAP, zf, 5.0, n=128) ^ bx(-KX - KGAP, KX + KGAP, -HB - KGAP, 40, zf - 1, 6.0)
    m -= yprism(teardrop(PIN_X, zf + PIN_UP, RF, up=(0.0, -1.0), top=0.1), -20.0, 20.0)
    return m


def pinion_print():
    """이의 좁은 끝을 바닥에 놓고 거꾸로"""
    return _place(tf(pinion_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]]))


S_SH0 = 11.6                                # 바깥 팔이 안쪽으로 옮겨 오는 자리(핀에서 아래로)


@lru_cache(None)
def arm_plan():
    lo = unary_union([circ(EYA), LineString([(0, 0), (0, -L + 2)]).buffer(ARM_HW, 24)])
    return unary_union([lo, LineString([(0, 0), (0, LU)]).buffer(ARM_HU, 24), circ(EYF, 0.0, LU)])


@lru_cache(None)
def arm_local(outer):
    """팔 하나(팔 좌표, 오른쪽으로 벌어지는 쪽): 앞뒤 두 판 + 공. outer = 바깥 켜의 팔(아래에서 안쪽 켜로 옮겨 옴)"""
    y0 = YB if outer else YA
    pl = arm_plan()
    if outer:
        d = YB - YA
        prof = Polygon([(y0, 40), (y0, -S_SH0), (YA, -S_SH0 - d), (YA, -L), (YA + TP, -L), (YA + TP, -S_SH0 - d - 0.8), (y0 + TP, -S_SH0 - 0.8), (y0 + TP, 40)])
        h = yprism(pl, 0.0, 30.0) ^ xprism(prof, -40.0, 40.0)
    else:
        h = yprism(pl, y0, y0 + TP)
    m = h + tf(h, [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, 1, 0]])
    m += mf.Manifold.sphere(BR, 128).translate((0, 0, -L)) ^ bx(-40, 40, -40, 40, -L - BR * CUT, 0.0)
    m -= yprism(circ(RT, n=64), -20.0, 20.0)
    m -= yprism(teardrop(0.0, LU, RF, top=0.1), -20.0, 20.0)
    ch = cyl(R_S + 0.55, -200.0, -L + BR + 1.0, n=128) + bx(-60.0, 0.4, -30.0, 30.0, -200.0, -L * math.cos(A0 * DEG) + BR + 1.0)      # 오므렸을 때 굴대가 지나는 홈, 축을 넘는 살은 자름
    m -= tilt_y(ch, -A0) ^ bx(-60, 60, -60, 60, -200.0, -S_SH0 - 4.0)
    return max(m.decompose(), key=lambda q: q.volume())


def arm_print(outer):
    return _place(arm_local(outer))


@lru_cache(None)
def link_side():
    """짧은 링크 옆판(앞에서 본 x, z. 아래 핀이 원점). 오른쪽 변이 평평해 그 면으로 눕힘"""
    g = unary_union([circ(EYE), circ(EYE, 0.0, LK), box(LKI, 0.0, EYE, LK), box(0.0, -EYE * 0.55, EYE, EYE * 0.55), box(0.0, LK - EYE * 0.55, EYE, LK + EYE * 0.55)])
    return g.difference(circ(RT, n=64)).difference(circ(RT, 0.0, LK, 64))


@lru_cache(None)
def link_local(outer):
    """짧은 링크: 앞뒤 두 판을 아래 핀 바깥쪽 등살이 잇는 ㄷ자"""
    y0 = YLB if outer else YLA
    p = link_side()
    m = yprism(p, y0, y0 + TK) + yprism(p, -y0 - TK, -y0)
    return m + yprism(box(RT + 0.02, -EYE * 0.55, EYE, EYE * 0.55), -y0 - 0.1, y0 + 0.1)


def link_print(outer):
    return _place(tf(link_local(outer), [[0, 1, 0, 0], [0, 0, 1, 0], [-1, 0, 0, 0]]))


@lru_cache(None)
def rod_plan():
    """밸브 막대(앞에서 본 x, z. 원점 = 꼭짓점 핀)"""
    g = unary_union([box(-VR_W, -VR_W, VR_W, T_W), box(-2.8, T_W - 1.0, 2.8, T_TIP), Polygon([(-VR_W, T_W - 0.01), (VR_W, T_W - 0.01), (2.8, T_W + 1.8), (-2.8, T_W + 1.8)])])
    return g.buffer(-1.2).buffer(1.2, 12).difference(circ(RF, n=64))


@lru_cache(None)
def rod_local():
    return yprism(rod_plan(), -VR_T / 2, VR_T / 2)


def rod_print():
    return _place(K.prism(rod_plan(), 0.0, VR_T))


def drive_map(m, phi=0.0):
    """구동 쪽 로컬(축 +w = 왼쪽) → 조립. phi = 왼쪽에서 보아 시계 반대로 돈 각"""
    if phi:
        m = m.rotate((0, 0, phi))
    return tf(m, [[0, 0, -1, 0], [0, 1, 0, Y_P], [1, 0, 0, ZC]])


@lru_cache(None)
def gear_local():
    """큰 베벨 기어(육각 구멍)"""
    dl = math.atan2(ND, NS)
    rv = RPD / math.cos(dl)
    r_root = (rv - add_ded(ND)[1]) * math.cos(dl)
    w_root = G_OUT + RPD / math.tan(dl) + RPD * math.tan(dl) - (rv - add_ded(ND)[1]) * math.sin(dl)
    r_root -= 0.17                                                       # 이뿌리와 똑같은 면이 겹치지 않게
    m = bevel_teeth(ND, NS).translate((0, 0, G_OUT)) + cyl(r_root, w_root - 1.0, w_root + 1.6, n=127)
    r_b = r_root - (W_BACK - w_root - 1.5)
    m += cone(r_root, r_b, w_root + 1.5, W_BACK, n=128) + cyl(GH_R, W_FRONT, W_BACK)
    pocket = (cyl(r_b - 2.6, w_root + 0.6, W_BACK + 1, n=128) - cyl(PK_R, 0.0, 60.0)) - K.prism(unary_union([affinity.rotate(box(0, -3.0, 60, 3.0), q, origin=(0, 0)) for q in (30, 150, 270)]), 0.0, 60.0)
    m -= pocket
    return m - K.prism(K.hex_shape(across=HEX + 2 * HEXG), -5.0, 60.0)


GH_R = 9.2                                  # 큰 기어 가운데 통 반지름
PK_R = 13.2                                 # 뒷면 빈자리의 안쪽 반지름(뽑을 때 허공을 건너는 폭이 10 mm 를 넘지 않게)


def gear_print():
    return _place(tf(gear_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]]))


@lru_cache(None)
def crank_plan():
    return unary_union([circ(CR_R), circ(RF + 2.8, HR), Polygon([(0, CR_R), (HR, RF + 2.8), (HR, -RF - 2.8), (0, -CR_R)])])


@lru_cache(None)
def crank_local():
    """크랭크 + 구동 굴대(한 몸), 끝은 육각"""
    m = K.prism(K.hex_shape(across=HEX).intersection(circ(DS_R)), W_FRONT + 0.4, W_BACK + 0.1) + cyl(DS_R, W_BACK, W_CR + 0.1) + cyl(SHO_R, W_CR - SHO_T, W_CR + 0.1) + K.prism(crank_plan(), W_CR, W_END)
    m -= cyl(RF, W_END - H_DEPTH, W_END + 1.0, HR, 0.0, 48)
    return m - yprism(teardrop(0.0, W_COT, RF, up=(0.0, -1.0), top=0.1), -20.0, 20.0)


def crank_print():
    return _place(tf(crank_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]]))


def handle_local():
    return cyl(RS, W_END - H_DEPTH, W_END - H_DEPTH + HANDLE_SK, HR, 0.0, 32)


def ypin(half, x, z):
    """굴대 좌표 y 방향 꼬치"""
    return tf(cyl(RS, -half, half, n=32), [[1, 0, 0, x], [0, 0, 1, 0], [0, -1, 0, z]])


# ═════════════════ 받침틀(조립 좌표, 한 몸) ═════════════════
def back_plan():
    """뒤판에 대는 판(앞에서 본 x, y): 아래는 넓은 판, 위는 공이 도는 자리를 비운 두 기둥"""
    xm = -(W_P1 - 0.5)                                                        # 이보다 왼쪽은 크랭크와 손가락이 도는 자리라 위아래로만 뻗음
    win = unary_union([box(12.5, K.BASE_TOP + 24.0, PL_XR - 12.0, Y_LOW - 12.0), box(xm + 12.0, K.BASE_TOP + 22.0, -26.0, Y_P - BO_HY - 4.0) if Y_P - BO_HY - 4.0 > K.BASE_TOP + 28.0 else Polygon()])
    g = unary_union([box(PL_XL, K.BASE_TOP, PL_XR, 26.5), box(xm, K.BASE_TOP, PL_XR, Y_LOW), box(xm, K.BASE_TOP, -COL_X, Y_TOP), box(COL_X, K.BASE_TOP, PL_XR, Y_TOP), box(PL_XL, Y_TOP - 24.0, -COL_X, Y_TOP)])
    g = g.buffer(4.0, 16).buffer(-4.0, 16).simplify(0.01)
    return g.difference(win.buffer(-2.0).buffer(2.0)) if not win.is_empty else g


def shelf_plan():
    """선반(위에서 본 x, z)"""
    zf = ZC + 9.0
    g = unary_union([Polygon([(-9.0, 0), (24.0, 0), (24.0, PL_T + 3), (9.0, zf - 9.0), (9.0, zf - 9.0), (-9.0, zf - 9.0)]), circ(9.0, 0.0, ZC)])
    return g


@lru_cache(None)
def frame_solid():
    m = K.prism(back_plan(), 0.0, PL_T) + K.prism(back_plan().intersection(box(PL_XL, 0.0, -(W_P1 - 8.0), Y_TOP)).difference(box(-200.0, 26.5, 0.0, Y_TOP - 24.0)), 0.0, PL_T2)
    for x, y in PEG_XY:
        m += cyl(PB_R, 0.0, PB_T, x, y)
    m += yprism(shelf_plan(), K.BASE_TOP, Y_SF)
    m += bx(-ARM_HX, ARM_HX, Y_R0, Y_R1, 0.0, ZC + R_S + TUBE + 4.0)
    zf = ZC + DS_R + TUBE + 4.0
    for w0 in (W_P0, W_P1 - BO_T):
        m += bx(-w0 - BO_T, -w0, Y_P - BO_HY, Y_P + BO_HY, 0.0, zf)
    m += bx(-W_P1 + 1.0, -W_P0 - 1.0, Y_P - BO_HY, Y_P - BO_HY + 3.6, 0.0, zf)       # 두 판을 잇는 아래 판(비틀리지 않게)
    m -= yprism(teardrop(0.0, ZC, NUB_R + TUBE), Y_NB, Y_SF + 1.0)
    m -= yprism(teardrop(0.0, ZC, R_S + TUBE), Y_R0 - 1.0, Y_R1 + 1.0)
    m -= xprism(teardrop(Y_P, ZC, DS_R + TUBE), -W_P1 - 1.0, -W_P0 + 1.0)
    for x, y in PEG_XY:
        m -= cyl(RF, -1.0, PEG_DEPTH, x, y, 48)
    return m


def frame_print():
    return _place(frame_solid())


def pegs():
    return [cyl(RS, -SK_BACK, -SK_BACK + PEG, x, y, 32) for x, y in PEG_XY]


# ═════════════════ 한 자세의 입체 ═════════════════
PH0 = 5.25                                  # 큰 기어 이가 작은 기어 이골에 오는 각(아래에서 계산)


def link_solid(outer, a):
    """오른쪽 위 핀에서 꼭짓점으로 가는 링크(왼쪽 것은 굴대 둘레로 180도)"""
    return tilt_y(link_local(outer), math.degrees(beta(a))).translate((LU * math.sin(a * DEG), 0, LU * math.cos(a * DEG)))


def rotor(a):
    """굴대와 함께 도는 것(굴대 좌표, 도는 각 0). 안쪽 팔 = 공이 오른쪽(위 끝은 왼쪽), 바깥 팔 = 공이 왼쪽"""
    ux, uz, zt = LU * math.sin(a * DEG), LU * math.cos(a * DEG), top_z(a)
    half = lambda m: m.rotate((0, 0, 180.0))  # noqa: E731
    return {"굴대": spindle_local(), "작은 기어": pinion_local().translate((0, 0, Z_GT)), "가로 핀 꼬치": ypin(XPIN / 2, PIN_X, Z_BOT + PIN_UP),
            "가운데 핀 꼬치": ypin(PPIN / 2, 0, 0), "안쪽 팔": tilt_y(arm_local(False), a), "바깥 팔": half(tilt_y(arm_local(True), a)),
            "안쪽 링크": half(link_solid(False, a)), "바깥 링크": link_solid(True, a), "안쪽 위 핀 꼬치": ypin(APIN / 2, -ux, uz), "바깥 위 핀 꼬치": ypin(BPIN / 2, ux, uz),
            "밸브 막대": rod_local().translate((0, 0, zt)), "꼭짓점 핀 꼬치": ypin(TPIN / 2, 0, zt)}


def drive_group(phi, dw=0.0):
    c = tf(cyl(RS, -COT / 2, COT / 2, n=32), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, W_COT]])
    return {k: drive_map(m, phi).translate((-dw, 0, 0)) for k, m in (("큰 기어", gear_local()), ("크랭크", crank_local()), ("손잡이 꼬치", handle_local()), ("멈춤 꼬치", c))}


def pose(psi, a, dphi=0.0):
    """psi = 굴대가 돈 각(위에서 보아 시계 반대), a = 팔이 벌어진 각"""
    d = {k: to_asm(m, psi) for k, m in rotor(a).items()}
    d.update(drive_group(psi / RATIO * PSG + PH0 + dphi))
    return d


PSG = 1.0                                   # 굴대가 위에서 시계 반대로 돌 때 큰 기어가 도는 쪽(왼쪽에서 보아)


def board_slab():
    return bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return bx(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


@lru_cache(None)
def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "받침틀": frame_solid()}
    for i, p in enumerate(pegs()):
        st[f"받침틀 꼬치 {i + 1}"] = p
    return st


_NOSUP = "(서포트 없이 뽑혀요)"
PARTS = [
    dict(file="170-frame.stl", label="받침틀(뒤판에 대는 판 + 위 받침 + 구동 받침 + 아래 선반, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 대는 넓은 면을 출력판에 놓고 받침들이 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="170-spindle.stl", label="굴대 + 곡선 막대 + 홈 달린 머리(한 몸)", count=1, make=spindle_print,
         pose="평평한 뒷면을 출력판에 놓고 길게 눕혀 뽑아요" + _NOSUP + ". 속은 100퍼센트로 채워요"),
    dict(file="170-pinion.stl", label="작은 베벨 기어(굴대 아래 끝에 끼워요)", count=1, make=pinion_print,
         pose="이의 좁은 끝을 출력판에 놓고 가는 끝이 위로 가게 뽑아요" + _NOSUP + ". 속은 100퍼센트로 채워요"),
    dict(file="170-gear.stl", label="큰 베벨 기어(육각 구멍)", count=1, make=gear_print,
         pose="평평한 뒷면을 출력판에 놓고 이가 위로 가게 뽑아요" + _NOSUP + ". 속은 100퍼센트로 채워요"),
    dict(file="170-crank.stl", label="크랭크 + 구동 굴대(한 몸, 손잡이 구멍 있음)", count=1, make=crank_print,
         pose="크랭크의 넓은 면을 출력판에 놓고 굴대가 위로 서게 뽑아요" + _NOSUP + ". 속은 100퍼센트로 채워요"),
    dict(file="170-arm-in.stl", label="안쪽 팔(두 갈래 팔 + 공, 한 몸)", count=1, make=lambda: arm_print(False),
         pose="공의 평평한 면을 출력판에 놓고 두 갈래가 위로 서게 뽑아요" + _NOSUP + ". 공이 무거워야 하니 속은 꼭 100퍼센트로 채워요"),
    dict(file="170-arm-out.stl", label="바깥 팔(두 갈래 사이가 더 넓은 팔 + 공, 한 몸)", count=1, make=lambda: arm_print(True),
         pose="공의 평평한 면을 출력판에 놓고 두 갈래가 위로 서게 뽑아요" + _NOSUP + ". 속은 꼭 100퍼센트로 채워요"),
    dict(file="170-link-in.stl", label="안쪽 링크(폭이 좁은 ㄷ자)", count=1, make=lambda: link_print(False),
         pose="평평한 옆면을 출력판에 놓고 뽑아요" + _NOSUP + ". 속은 100퍼센트로 채워요"),
    dict(file="170-link-out.stl", label="바깥 링크(폭이 넓은 ㄷ자)", count=1, make=lambda: link_print(True),
         pose="평평한 옆면을 출력판에 놓고 뽑아요" + _NOSUP + ". 속은 100퍼센트로 채워요"),
    dict(file="170-rod.stl", label="밸브 막대", count=1, make=rod_print, pose="납작하게 눕혀 뽑아요" + _NOSUP + ". 속은 100퍼센트로 채워요"),
]
SKEWERS = [
    dict(len=PEG, count=7, use="받침틀을 뒤판에 거는 꼬치", at=list(PEG_HOLES)),
    dict(len=COT, count=1, use="큰 기어와 크랭크가 안 빠지게 막는 멈춤 꼬치", at=[]),
    dict(len=APIN, count=3, use="굴대와 작은 기어를 묶는 가로 핀 1개, 안쪽 팔과 안쪽 링크를 잇는 핀 1개, 두 링크와 밸브 막대를 잇는 꼭짓점 핀 1개", at=[]),
    dict(len=BPIN, count=2, use="바깥 팔과 바깥 링크를 잇는 핀 1개, 손잡이 1개", at=[]),
    dict(len=PPIN, count=1, use="가운데 핀(두 팔이 함께 꽂히는 핀)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 무게와 힘(위치 하나 = 팔 각) ═════════════════
SKIN, INFILL_LIGHT = 0.8, 0.15              # 속을 덜 채웠을 때: 벽 0.8 mm + 속 15 퍼센트
A_LIST = [A0 + (A1 - A0) * k / 31 for k in range(32)]


def _mass(m, fill=1.0):
    """g. fill < 1 이면 벽 두 겹은 꽉 차고 속만 fill"""
    tm = K.to_mesh(m)
    v = abs(float(tm.volume))
    if fill < 1.0:
        sk = min(v, float(tm.area) * SKIN)
        v = sk + fill * (v - sk)
    return v / 1000 * PLA


def _sk_g(n):
    return math.pi * RS ** 2 * n / 1000 * BAMBOO


@lru_cache(None)
def arm_moments(outer, fill=1.0):
    """팔 하나(위 핀 포함, 팔 좌표): 무게 g, 무게중심 (x, z), 제곱 모멘트 ∫x², ∫xz, ∫z², ∫y² (g·mm²)"""
    m = arm_local(outer)
    tm = K.to_mesh(m)
    ms = _mass(m, fill)
    c = tm.center_mass
    In = np.array(tm.moment_inertia) / abs(tm.volume) * ms
    S = np.trace(In) / 2 * np.eye(3) - In + ms * np.outer(c, c)
    n = BPIN if outer else APIN
    p = _sk_g(n)
    M = ms + p
    return M, ms * c[0] / M, (ms * c[2] + p * LU) / M, S[0, 0], S[0, 2], S[2, 2] + p * LU ** 2, S[1, 1] + p * n ** 2 / 12


@lru_cache(None)
def rod_mass():
    """밸브 막대(핀 포함) g"""
    return _mass(rod_local()) + _sk_g(TPIN)


@lru_cache(None)
def link_mass(outer):
    """링크 무게와 무게중심(아래 핀에서 위로, 바깥쪽으로)"""
    c = K.to_mesh(link_local(outer)).center_mass
    return _mass(link_local(outer)), float(c[2]), float(c[0])


def link_cg(outer, a):
    """링크 무게중심의 (축에서 거리, 높이)"""
    _, z, x = link_mass(outer)
    b = beta(a)
    return LU * math.sin(a * DEG) + x * math.cos(b) - z * math.sin(b), LU * math.cos(a * DEG) + x * math.sin(b) + z * math.cos(b)


def _d(f, a, h=0.02):
    return (f(a + h) - f(a - h)) / (2 * h * DEG)


def dtop(a):
    """팔이 dA(라디안) 벌어질 때 밸브 막대가 내려오는 양 ÷ dA (mm)"""
    return -_d(top_z, a)


def heights_work(a, fill=1.0):
    """팔이 dA(라디안) 더 벌어질 때 무게를 들어 올리는 일 ÷ dA (mN·mm). 내려오는 밸브 막대와 링크는 거꾸로 도움"""
    w = -rod_mass() * dtop(a)
    for o in (False, True):
        M, cx, cz = arm_moments(o, fill)[:3]
        w += M * _d(lambda q: rot2((cx, cz), q)[1], a) + link_mass(o)[0] * _d(lambda q: link_cg(o, q)[1], a)
    return G * w


def jz(a, fill=1.0):
    """세로축 둘레 관성(벌어지는 데 따라 바뀌는 부분, g·mm²)"""
    c, s, t = math.cos(a * DEG), math.sin(a * DEG), 0.0
    for o in (False, True):
        M, cx, cz, sxx, sxz, szz, syy = arm_moments(o, fill)
        t += c * c * sxx - 2 * c * s * sxz + s * s * szz + syy + link_mass(o)[0] * (link_cg(o, a)[0] ** 2 + (LK * math.sin(beta(a))) ** 2 / 12)
    return t


def rho_f(mu, r=None):
    """마찰 원 반지름: 구멍 반지름 × sin(마찰각)"""
    return (RT if r is None else r) * mu / math.sqrt(1 + mu * mu)


def friction(a, mu, w2=0.0, fill=1.0):
    """모든 닿는 곳의 마찰이 막는 힘(÷ dA, mN·mm): 가운데 핀, 팔 위 핀, 꼭짓점 핀(두 링크가 똑같이 밀어 밸브 막대가 옆으로 눌리는 힘은 0). w2 = (1초에 도는 라디안)²"""
    b, db = beta(a), _d(beta, a)
    mr, f = rod_mass(), 0.0
    for o in (False, True):
        M, cx, cz = arm_moments(o, fill)[:3]
        t = mr * G / 2 / math.cos(b)                                 # 링크 하나가 막대를 받치는 힘(mN)
        t2 = t + link_mass(o)[0] * G
        cen = M * rot2((cx, cz), a)[0] * w2 * 1e-3
        f += rho_f(mu) * (math.hypot(cen + t2 * math.sin(b), M * G + t2 * math.cos(b)) + t2 * (1 + db) + t * db)
    return f


@lru_cache(None)
def return_margin(mu, fill=1.0):
    """굴대가 멈췄을 때 무게로 오므라드는 여유(무게가 하는 일 ÷ 마찰이 먹는 일)의 가장 작은 값과 그 각"""
    return min((heights_work(a, fill) / friction(a, mu, 0.0, fill), a) for a in A_LIST)


@lru_cache(None)
def rps_at(a, mu, sg, fill=1.0):
    """팔 각 a 에서 더 벌어지기 시작(sg = +1)·오므라들기 시작(−1)하는 굴대 빠르기(1초에 바퀴)"""
    w2 = 400.0
    for _ in range(60):
        w2 = (heights_work(a, fill) + sg * friction(a, mu, w2, fill)) / (0.5 * _d(lambda q: jz(q, fill), a) * 1e-3)
    return math.sqrt(max(w2, 0.0)) / (2 * math.pi)


# ── 끼임(잠기기 시작하는 마찰 계수) ──
def _lock(f):
    lo, hi = 0.0, 10.0
    for _ in range(50):
        m = (lo + hi) / 2
        if f(m) > 0:
            lo = m
        else:
            hi = m
    return lo


def ball_net(mu, a, th):
    """공 하나만 손으로 밀 때(힘이 팔에 직각인 쪽에서 도는 쪽으로 th 도 치우침, 반대쪽 팔과 링크는 도움 없음) 밸브 막대를 움직이고 남는 힘(손 힘 1 마다). 0 이하면 잠김.
    한쪽 링크만 꼭짓점 핀을 비스듬히 당기므로 핀이 홈 옆벽에 눌리는 몫(당기는 힘 × sin)이 모두 마찰이 됨"""
    F1, F2 = math.cos(th * DEG), math.sin(th * DEG)
    b, db, r = beta(a), _d(beta, a), rho_f(mu)
    span = 2 * YA + TP                                                       # 두 판 가운데 사이(좁은 쪽 팔로 봐서 불리하게)
    t = F1 * L / (LU * math.sin(a * DEG + b))
    for _ in range(60):
        rx = F1 * math.cos(a * DEG) + t * math.sin(b)
        rz = F1 * math.sin(a * DEG) + t * math.cos(b)
        lose = r * math.hypot(rx, rz) + mu * F2 * (EYA + RT) / 2 + 2 * r * F2 * L / span + r * t * (1 + 2 * db)
        t = max(0.0, (F1 * L - lose) / (LU * math.sin(a * DEG + b)))
    return t * (math.cos(b) - mu * math.sin(b)) if t > 0 else -1.0


def rod_net(mu, th, plane, off=0.0):
    """밸브 막대 끝을 세로에서 th 도 비스듬히 누르거나 당길 때 세로로 남는 힘. plane x: 홈·통로 옆벽, y: 통로 앞뒤 벽(받침 길이 = 통로 길이). off = 막대 끝의 가운데에서 벗어나 누르는 거리. 막대가 가장 길게 나온 자세(오므렸을 때)"""
    s, c = math.sin(th * DEG), math.cos(th * DEG)
    h = top_z(A0) + T_TIP - Z_HD
    e = Z_HD - top_z(A0) + VR_W if plane == "x" else BOX_L
    return c - mu * (s * (2 * h / e + 1) + 2 * off * c / e)


def rod_open_net(mu, th, plane, off, a):
    """밸브 막대 끝을 눌러(비스듬히, 가장자리에서) 팔을 벌릴 때, 또는 당겨 오므릴 때 팔에 남는 돌림힘. 무게와 원심력의 도움은 뺌"""
    t = rod_net(mu, th, plane, off) / (2 * math.cos(beta(a)))
    db = _d(beta, a)
    return t * (LU * math.sin(a * DEG + beta(a)) - rho_f(mu) * (2 + 2 * db)) if t > 0 else -1.0


def crank_net(mu, ft, fr, fa, w=None):
    """손잡이를 힘 (도는 쪽 ft, 축에서 바깥쪽 fr, 축 방향 fa)로 밀 때 받침 두 곳과 어깨의 마찰을 빼고 남는 돌림힘. 힘은 손잡이 꼬치의 w(없으면 손가락 가운데)에"""
    a = (W_END - H_DEPTH + HANDLE_SK - FINGER_LEN / 2 if w is None else w) - (W_P1 - BO_T / 2)
    p, q = a / BO_SP, HR / BO_SP * fa
    r1 = math.hypot(ft * (1 + p), fr * (1 + p) + q)
    r2 = math.hypot(ft * p, fr * p + q)
    return ft * HR - rho_f(mu, DS_R + TUBE) * (r1 + r2) - mu * abs(fa) * ((SHO_R if fa > 0 else COT / 2) + DS_R) / 2      # 밀면 어깨, 당기면 멈춤 꼬치가 받침 판을 문지름


def tooth(z, mate):
    """이 하나(이 폭 가운데): 이뿌리 두께, 이끝에서 뿌리까지 높이, 가운데 피치 반지름"""
    dl = math.atan2(z, mate)
    k = 1 - FACE / 2 / (z * MOD / 2 / math.sin(dl))
    rv = z * MOD / 2 / math.cos(dl)
    al = 20.0 * DEG
    rb, rf = rv * math.cos(al), rv - add_ded(z)[1]
    r = max(rb, rf)
    inv = lambda a: math.tan(a) - a  # noqa: E731
    ps = (math.pi * MOD / 2 - (BLS if z == NS else BLG)) / (2 * rv) + inv(al) - inv(math.acos(min(1.0, rb / r)))
    return 2 * r * ps * k, (rv + add_ded(z)[0] - rf) * k, z * MOD / 2 * k


TILT_D = math.degrees(2 * TUBE / (W_P1 - W_P0))            # 구동 굴대가 받침 구멍 틈만큼 기우는 각
TILT_S = math.degrees(2 * TUBE / (Y_R1 - Y_NB))
TILT_P = math.degrees(2 * VR_G / BOX_L)                    # 밸브 막대가 앞뒤로 기우는 각
TILT_A = math.degrees((K.TURN_D - K.SKEWER_D) / (2 * YA + 2 * TP))        # 팔이 가운데 핀에서 기우는 각


def mesh_shift():
    """구멍 틈만큼 두 기어가 가장 멀어졌을 때 이 사이가 벌어진 양(피치 원뿔에 수직으로)"""
    x = (W_BACK - (W_P0 + W_P1) / 2) * math.tan(TILT_D * DEG)
    return (G_OUT + COT_GAP * 2 + TUBE) * math.cos(_ds) + (G_UP + TUBE + abs(x)) * math.sin(_ds)


Z_NU, Z_NL = Y_R0 - Y_AP, Y_NB + PIV_DEPTH / 2 - Y_AP       # 굴대가 옆으로 기대는 두 곳(두 축이 만나는 점에서): 위 고리 아랫모서리, 선반 구멍 가운데


def spindle_net(mu):
    """큰 기어 이가 작은 기어 이를 밀 때 굴대에 남는 돌림힘(이를 누르는 힘 1). 이 하나가 혼자 힘을 받기 시작하는, 가장 안쪽으로 미끄러지는 자리에서 봄(161 번과 같은 셈).
    이의 미끄럼 마찰, 베벨 기어라 생기는 축 방향 힘(아래로 누름 → 선반 구멍 바닥 마찰), 받침 두 곳의 마찰이 모두 같은 계수"""
    k = tooth(NS, ND)[2] / RPS_
    rs, rd = RPS_ * k / math.cos(_ds), RPD * k / math.sin(_ds)
    c20 = math.cos(20 * DEG)
    bs, bd = rs * c20, rd * c20
    aw = math.acos((bs + bd) / (rs + rd + mesh_shift()))
    tot = (rs + rd + mesh_shift()) * math.sin(aw)
    tip_s = math.sqrt((rs + add_ded(NS)[0] * k) ** 2 - bs ** 2)
    tip_d = min(tot, math.sqrt((rd + add_ded(ND)[0] * k) ** 2 - bd ** 2))
    zg = -RPD * k
    worst = 99.0
    for rho in (min(tip_s, tot - tip_d + math.pi * MOD * k * c20), tot - tip_d):
        t = (bs - mu * rho if rho > bs * math.tan(aw) else bs) * math.cos(_ds)
        for q in (mu, -mu):
            ft, fs = math.cos(aw) + q * math.sin(aw), math.sin(aw) - q * math.cos(aw)
            fr, fa, r = fs * math.cos(_ds), fs * math.sin(_ds), RPS_ * k
            up = math.hypot(ft * (zg - Z_NL), fr * (zg - Z_NL) - fa * r) / (Z_NU - Z_NL)
            dn = math.hypot(ft * (zg - Z_NU), fr * (zg - Z_NU) - fa * r) / (Z_NU - Z_NL)
            worst = min(worst, t - rho_f(mu, R_S + TUBE) * up - rho_f(mu, NUB_R + TUBE) * dn - mu * abs(fa) * (NUB_R - 0.8) * 2 / 3)
    return worst


@lru_cache(None)
def locks():
    aa = A_LIST[::3] + [A1]
    out = {}
    for nm, th in (("한쪽 공만 똑바로 벌림", 0.0), ("한쪽 공을 15도 비스듬히 벌림", 15.0), ("한쪽 공을 45도 비스듬히(도는 쪽으로) 벌림", 45.0)):
        out[nm] = _lock(lambda m: min(ball_net(m, a, th) for a in aa))
    for nm, pl in (("밸브 막대 끝을 옆으로 15도 비스듬히 누름", "x"), ("밸브 막대 끝을 앞뒤로 15도 비스듬히 누름", "y")):
        out[nm] = _lock(lambda m: rod_net(m, 15.0, pl))
        out[nm + "(막대 끝 가장자리를, 팔까지 움직임)"] = _lock(lambda m: min(rod_open_net(m, 15.0, pl, 2.8 if pl == "x" else VR_T / 2, a) for a in aa))
    for nm, d in (("손잡이를 도는 쪽으로 밂", (1.0, 0.0, 0.0)), ("손잡이를 45도 비스듬히(안팎으로) 밂", (0.707, 0.707, 0.0)), ("손잡이를 45도 비스듬히(축 방향으로) 밂", (0.707, 0.0, 0.707)), ("손잡이를 45도 비스듬히 당김", (0.707, 0.0, -0.707))):
        out[nm] = _lock(lambda m: crank_net(m, *d))
    out["손잡이를 크랭크 가까이에서 옆으로만 밂"] = _lock(lambda m: crank_net(m, 1.0, 0.0, 0.0, W_END + FINGER_D / 2))
    out["작은 기어가 굴대를 돌림"] = _lock(spindle_net)
    return out


CLR = 0.03                                  # 끝 멈춤에 막 닿기 직전(도)


def inertia_a(a, fill=1.0):
    """팔이 벌어지는 움직임에 대한 관성(g·mm²)"""
    t = rod_mass() * dtop(a) ** 2
    for o in (False, True):
        M, cx, cz, sxx, sxz, szz, syy = arm_moments(o, fill)
        t += sxx + szz + link_mass(o)[0] * (LU + LK * _d(beta, a)) ** 2
    return t


def _swing(ga, tw, tj, f0, f1, ti, speed, t_end, dt=2e-4):
    """팔 각 하나짜리 운동 흉내(라디안). 돌려줌: [(시각, 각)], 두 끝에 부딪히는 가장 큰 에너지(밀리줄)"""
    n = len(ga)
    lo, hi = float(ga[0]), float(ga[-1])
    st = (hi - lo) / (n - 1)

    def at(arr, a):
        x = min(n - 1.0001, max(0.0, (a - lo) / st))
        i = int(x)
        return float(arr[i] + (arr[i + 1] - arr[i]) * (x - i))
    out, a, v, e_up, e_dn = [], lo, 0.0, 0.0, 0.0
    for k in range(int(round(t_end / dt)) + 1):
        if k % 100 == 0:
            out.append((k * dt, a))
        w2 = speed(k * dt) ** 2
        drive, fr = at(tj, a) * w2 - at(tw, a), at(f0, a) + max(0.0, at(f1, a)) * w2
        if abs(v) < 1e-3 and abs(drive) <= fr:
            v = 0.0
        else:
            s = math.copysign(1.0, v if abs(v) >= 1e-3 else drive)
            nv = v + (drive - s * fr) * 1e3 / at(ti, a) * dt                    # mN·mm ÷ g·mm² = 1000/s²
            v = 0.0 if abs(drive) <= fr and v * nv < 0 else nv
        a += v * dt
        if a >= hi:
            e_up, a, v = max(e_up, 0.5 * at(ti, hi) * v * v * 1e-6), hi, 0.0
        elif a <= lo:
            e_dn, a, v = max(e_dn, 0.5 * at(ti, lo) * v * v * 1e-6), lo, 0.0
    return out, e_up, e_dn


@lru_cache(None)
def time_sim(prof, mu, fill=1.0, t_end=3.0):
    """prof: ((시각, 손잡이 1초 바퀴 수), …) 를 곧게 이은 빠르기"""
    ts, vs = [p[0] for p in prof], [p[1] for p in prof]
    ga = np.linspace(A0, A1, 60)
    tw = [heights_work(a, fill) for a in ga]
    tj = [0.5 * _d(lambda q: jz(q, fill), a) * 1e-3 for a in ga]
    f0 = [friction(a, mu, 0.0, fill) for a in ga]
    f1 = [(friction(a, mu, 900.0, fill) - f) / 900.0 for a, f in zip(ga, f0)]
    out, eu, ed = _swing(ga * DEG, tw, tj, f0, f1, [inertia_a(a, fill) for a in ga], lambda t: float(np.interp(t, ts, vs)) * RATIO * 2 * math.pi, t_end)
    return out[-1][1] / DEG, eu, ed


# ═════════════════ 입체로 재기 ═════════════════
def overlap_scan():
    """한 바퀴 15도마다, 팔 각 넷: 움직이는 부품끼리와 고정 부품까지 모든 쌍의 겹침"""
    st = statics()
    worst, n = (0.0, ""), 0
    dgs = {psi: drive_group(psi / RATIO + PH0) for psi in range(0, 360, 15)}

    def see(x, m, y, o, w):
        nonlocal worst, n
        v = ovl(m, o)
        n += 1
        if v > worst[0]:
            worst = (v, f"{x}와 {y}, {w}")
    for a in (A0 + CLR, 32.0, 40.0, A1 - CLR):
        rt = rotor(a)
        nm = list(rt)
        for i, x in enumerate(nm):
            for y in nm[i + 1:]:
                see(x, rt[x], y, rt[y], f"팔 {a:.0f}도")
        for psi, dg in dgs.items():
            for x, m in rt.items():
                q = to_asm(m, psi)
                for y, o in list(st.items()) + list(dg.items()):
                    see(x, q, y, o, f"굴대 {psi}도")
    for psi, dg in dgs.items():
        nm = list(dg)
        for i, x in enumerate(nm):
            for y, o in list(st.items()) + [(k, dg[k]) for k in nm[i + 1:]]:
                see(x, dg[x], y, o, f"굴대 {psi}도")
    return worst, n


@lru_cache(None)
def mesh_window(dw=0.0, sx=0.0, sz=0.0, up=0.0, tilt=(0.0, 0.0), psis=(0.0, 7.5, 15.0, 22.5)):
    """두 기어 입체가 겹치지 않는 큰 기어 각의 범위(도) = 헛도는 양. dw 큰 기어가 오른쪽(맞물리는 쪽)으로 놀음, (sx, sz) 굴대가 옆으로 놀음, up 굴대가 들림, tilt 구동 굴대 기욺(도, 위아래·앞뒤)"""
    out = []
    wm = (W_P0 + W_P1) / 2
    drv = tf(gear_local(), [[0, 0, -1, wm], [0, 1, 0, 0], [1, 0, 0, 0]])
    pin = pinion_local().translate((0, 0, Z_GT))
    for psi in psis:
        s = to_asm(pin, psi, up).translate((sx, 0, sz))

        def hit(o):
            m = drv.rotate((-(psi / RATIO + PH0 + o), 0, 0)).rotate((0, tilt[1], tilt[0])).translate((-wm + dw, Y_P, ZC))
            return ovl(s, m) > 1e-3
        free = [o for o in np.arange(-2.4, 2.41, 0.2) if not hit(o)]
        if not free:
            return -1.0, 0.0
        r = []
        for e, sg in ((free[0], -1), (free[-1], 1)):
            a, b = e, e + sg * 0.2
            for _ in range(6):
                m_ = (a + b) / 2
                a, b = (a, m_) if hit(m_) else (m_, b)
            r.append(a)
        out.append(r[1] - r[0])
    return min(out), max(out)


@lru_cache(None)
def mesh_play():
    """구멍 틈만큼 두 기어가 놀 때(굴대는 무게로 바닥에 앉음) 이가 끼지 않고 남는 헛도는 양"""
    o = {"제자리": mesh_window()}
    for dw, nw in ((-COT_GAP * 2, "왼"), (SH_GAP, "오른")):
        for sx, sz in ((TUBE, 0), (-TUBE, 0), (0, TUBE), (0, -TUBE)):
            for tl in ((0, 0), (TILT_D, 0), (-TILT_D, 0), (0, TILT_D), (0, -TILT_D)):
                o[f"큰 기어 {nw}쪽, 굴대 ({sx:g}, {sz:g}), 기욺 ({tl[0]:.1f}, {tl[1]:.1f})"] = mesh_window(dw, sx, sz, 0.0, tl, (0.0, 15.0))
    return o


def solid_slide(a):
    """팔을 붙잡았을 때 꼭짓점 핀이 링크 구멍 안에서 있을 수 있는 높이 범위(입체로): 링크를 팔 위 핀에 매단 채 놀게 하며 겹침을 봄. 두 링크 가운데 좁은 쪽"""
    r = []
    ux, uz, zt = LU * math.sin(a * DEG), LU * math.cos(a * DEG), top_z(a)
    be = beta(a)
    for sg in (1, -1):
        d = 9.0
        for o in (False, True):
            lk, top, e = link_solid(o, a), ypin(15.0, ux, uz), 0.0
            for k in range(1, 81):
                q = sg * 0.02 * k
                m = lk.translate((-q / 2 * math.sin(be), 0, q / 2 * math.cos(be)))      # 링크는 그 절반만큼 따라 놂
                if ovl(m, top) > 1e-3 or ovl(m, ypin(15.0, 0.0, zt + q)) > 1e-3:
                    break
                e = abs(q)
            d = min(d, e)
        r.append(zt + sg * d)
    return r[1], r[0]


def solid_stop(up=True):
    """팔 각을 조금씩 바꾸며 밸브 막대나 꼭짓점 핀이 굴대 머리에 처음 닿는 각(up: 벌어지는 끝)"""
    sp = spindle_local()

    def f(a):
        z = top_z(a)
        return ovl(rod_local().translate((0, 0, z)), sp) > 1e-3 or ovl(ypin(TPIN / 2, 0, z), sp) > 1e-3
    lo, hi = 36.0, (A1 + 3 if up else A0 - 3)
    for _ in range(18):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if f(m) else (m, hi)
    return lo


def rot_about(m, c, rx=0.0, ry=0.0, rz=0.0):
    return m.translate((-c[0], -c[1], -c[2])).rotate((rx, ry, rz)).translate(c)


@lru_cache(None)
def tilt_scan():
    """구멍 틈만큼 기울거나 앞뒤로 논 밸브 막대·팔·굴대·구동 굴대가 다른 부품을 파고들지 않는지(기울기 중심 = 그 구멍 가운데)"""
    st = statics()
    worst, n = (0.0, ""), 0

    def see(x, m, y, o):
        nonlocal worst, n
        v = ovl(m, o)
        n += 1
        if v > worst[0]:
            worst = (v, f"{x}와 {y}")
    cz = Z_HD - BOX_L / 2
    for a in (A0 + CLR, 36.0, A1 - CLR):
        r = rotor(a)
        edge = {A0 + CLR: -HB, A1 - CLR: VR_T / 2}.get(a, 0.0) * math.sin(TILT_P * DEG)      # 끝 멈춤: 기울면 한쪽 모서리가 먼저 닿아 그만큼 덜 간 데서 멈춤
        for sg in (1, -1):
            for kw in (dict(rx=sg * TILT_P * 0.98),):
                for k in ("밸브 막대", "꼭짓점 핀 꼬치"):
                    see(f"기운 {k}", rot_about(r[k], (0, 0, cz), **kw).translate((0, 0, edge * 1.05)), "굴대", r["굴대"])
            for nm, oth in (("안쪽 팔", "바깥 팔"), ("바깥 팔", "안쪽 팔")):
                ar = rot_about(r[nm], (0, 0, 0), rx=sg * min(TILT_A, math.degrees(GP / L)) * 0.98)
                for k in ("굴대", oth):
                    see(f"기운 {nm}", ar, k, r[k])
            for ax in (0, 1):
                for psi in (0, 45, 90, 135):
                    c = (0, (Y_NB + Y_R1) / 2, ZC)
                    lift = NUB_R * math.sin(TILT_S * DEG)
                    for k in ("굴대", "작은 기어", "안쪽 팔", "바깥 팔"):
                        q = rot_about(to_asm(r[k], psi), c, **{"rz" if ax else "rx": sg * TILT_S * 0.98}).translate((0, lift, 0))
                        for y in ("받침틀", "뒤판", "바닥판"):
                            see(f"기운 굴대의 {k}", q, y, st[y])
    for ry, rz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        for k, m in drive_group(PH0).items():
            q = rot_about(m, (-(W_P0 + W_P1) / 2, Y_P, ZC), ry=ry * TILT_D * 0.98, rz=rz * TILT_D * 0.98)
            for y in ("받침틀", "뒤판"):
                see(f"기운 {k}", q, y, st[y])
    return worst, n


@lru_cache(None)
def finger():
    """손가락(지름 16 원기둥이 손잡이 꼬치 끝 15 mm 를 감쌈)과 다른 것 사이 가장 가까운 거리(5도마다, 팔 각 셋)"""
    st = statics()
    best, front_ = (99.0, "", 0), 0.0
    w1 = W_END - H_DEPTH + HANDLE_SK
    f0 = cyl(FINGER_D / 2, w1 - FINGER_LEN, w1, HR, 0.0, 48)
    rots = [{k: to_asm(m, psi) for k, m in rotor(a).items()} for a in (A0 + CLR, 36.0, A1 - CLR) for psi in (0, 45, 90, 135)]
    for ph in range(0, 360, 5):
        fm = drive_map(f0, ph)
        front_ = max(front_, drive_map(handle_local(), ph).bounding_box()[5])
        for grp in [st] + (rots if ph % 15 == 0 else []):
            for k, o in grp.items():
                g = gap(fm, o, 30.0)
                if g < best[0]:
                    best = (g, k, ph)
    return best, front_


@lru_cache(None)
def pin_front():
    """도는 핀이 한 바퀴 도는 동안 앞으로 가장 많이 나온 자리(뒤판 앞에서)"""
    u = LU * math.sin(A1 * DEG)
    return {nm: ZC + math.hypot(x + RS, h) for nm, h, x in (("가운데 핀", PPIN / 2, 0.0), ("안쪽 팔 위 핀", APIN / 2, u), ("바깥 팔 위 핀", BPIN / 2, u), ("꼭짓점 핀", TPIN / 2, 0.0), ("가로 핀", XPIN / 2, PIN_X))}


# ═════════════════ 힘이 지나가는 길의 응력 ═════════════════
E_PLA = 3500.0                              # 단단한 쪽으로 잡음(부딪힘 힘이 커져 불리)
G_PLA = 1300.0
NOTCH = 1.5                                 # 단이 진 곳·구멍 옆 응력 집중
RPS_HIT = 2.5                               # 부딪히는 힘을 보는 손잡이 빠르기: 글에 적은 1초 2바퀴보다 빠른 손까지
R_BALL = L * math.sin(A1 * DEG)             # 다 벌어진 공 가운데가 축에서 떨어진 거리
T_RIM = HAND_N * RPD * 1.02                 # 큰 기어 테를 손가락 하나로 돌림(손잡이보다 큰 돌림힘)


# 공을 밀고 손잡이를 붙잡는 억지: 손 10 뉴턴이 공의 가장 바깥 끝에 걸린다고 봄(손가락 둘로 쥐면 힘의 줄이 바깥 끝까지 갈 수 있음). 받침 마찰이 덜어 주는 몫은 하나도 빼지 않음(139 번처럼 마찰 0 까지)
T_BALL = HAND_N * REACH
F_HOLD = min(HOLD_N, T_BALL * RATIO / HR)


def vm(m, v, w, area, tor=0.0, wt=1.0, rnd=False):
    s, tt = m / w, tor / wt
    tv = (4.0 / 3.0 if rnd else 1.5) * v / area
    return max(math.sqrt(s * s + 3 * tt * tt), math.sqrt(3.0) * (tv + tt))


def w_ring(ro, ri=0.0):
    return math.pi * (ro ** 4 - ri ** 4) / (4 * ro), math.pi * (ro * ro - ri * ri)


def sec_w(g, ang):
    """단면 g 를 방향 ang(도)으로 굽힐 때 단면 계수와 넓이(세밀한 띠로 나눠 셈)"""
    q = affinity.rotate(g, -ang, origin=(0, 0))
    c, y0, y1 = q.centroid.y, q.bounds[1], q.bounds[3]
    n = 200
    h = (y1 - y0) / n
    s = sum(q.intersection(LineString([(-99, y0 + (i + 0.5) * h), (99, y0 + (i + 0.5) * h)])).length * h * (y0 + (i + 0.5) * h - c) ** 2 for i in range(n))
    return s / max(y1 - c, c - y0), g.area


def link_t(a, f=1.0):
    """공을 팔에 수직으로 힘 f 로 벌릴 때(끝 멈춤에서) 링크 하나가 당기는 힘"""
    return f * L / (LU * math.sin(a * DEG + beta(a)))


def arm_m(d, side):
    """공을 힘 1 로 밀 때 팔의 굽힘 모멘트: side −1 = 핀 아래 d, +1 = 핀 위 d"""
    return (L - d) if side < 0 else L * (1 - d / LU)


@lru_cache(None)
def arm_secs(outer):
    """팔을 핀에서 아래로·위로 가며 가로로 자른 실제 단면(벌리는 쪽으로 휠 때): [(거리, 쪽, 단면 2차 모멘트, 단면 계수, 넓이)]"""
    out = []
    for sd, end in ((-1, L - BR * 0.6), (1, LU - EYF)):
        for d in np.arange(0.0, end, 0.6):
            g = K.D.man_slice(arm_local(outer), sd * float(d))
            w, a = sec_w(g, 90.0)
            x0, _, x1, _ = g.bounds
            out.append((float(d), sd, w * max(x1 - g.centroid.x, g.centroid.x - x0), w, a))
    return out


def arm_flex(outer):
    """공을 힘 1 로 밀 때 공이 물러나는 양(mm). 실제 단면으로 적분"""
    t = 0.0
    for sd, end in ((-1, L), (1, LU)):
        q = [v for v in arm_secs(outer) if v[1] == sd]
        x = np.linspace(0.0, end, 200)
        m = np.array([arm_m(v, sd) for v in x])
        t += float(np.trapezoid(m * m / (E_PLA * np.interp(x, [v[0] for v in q], [v[2] for v in q])), x))
    return t


@lru_cache(None)
def impact():
    """손잡이를 갑자기 RPS_HIT 로 돌리거나(벌어지는 끝) 거기서 갑자기 멈출 때(오므리는 끝), 부딪히는 에너지를 부품이 휘며 다 받는다고 본 힘. 돌려줌: 에너지 둘, 공 하나에 걸리는 힘 둘"""
    v = RPS_HIT
    e = (max(time_sim(((0.0, v), (3.0, v)), mu)[1] for mu in MUS), max(time_sim(((0.0, v), (1.0, v), (1.001, 0.0), (3.0, 0.0)), mu)[2] for mu in MUS))
    f = []
    for q, a in zip(e, (A1, A0)):
        cl = LK / (E_PLA * TK * 2 * (EYE - LKI)) * link_t(a) ** 2                      # 링크 늘어남
        k = 1.0 / (arm_flex(False) + cl) + 1.0 / (arm_flex(True) + cl)
        f.append(math.sqrt(2 * q * k) / 2)
    return e[0], e[1], f[0], f[1]


def j_axis(m):
    """입체의 z 축 둘레 관성(g·mm²)"""
    t = K.to_mesh(m)
    c, v = t.center_mass, abs(float(t.volume))
    return (abs(float(t.moment_inertia[2][2])) + v * (c[0] ** 2 + c[1] ** 2)) / 1000 * PLA


@lru_cache(None)
def inertias():
    """굴대 둘레로 모은 관성(g·mm²): 구동 쪽(큰 기어 + 크랭크 + 손잡이, 기어비로 옮김), 굴대 쪽(굴대 + 작은 기어 + 다 벌어진 팔·링크)"""
    jd = (j_axis(gear_local()) + j_axis(crank_local()) + _sk_g(HANDLE_SK) * HR ** 2) / RATIO ** 2
    js = j_axis(spindle_local()) + j_axis(pinion_local()) + j_axis(rod_local()) + _sk_g(PPIN) * PPIN ** 2 / 12 + _sk_g(TPIN) * TPIN ** 2 / 12 + _sk_g(XPIN) * (XPIN ** 2 / 12 + PIN_X ** 2)
    return jd, js + jz(A1)


def tooth_hit(rps):
    """한쪽이 멈춘 채 다른 쪽이 손잡이 1초 rps 바퀴만큼의 빠르기로 와서 이가 부딪힘. 두 물체가 부딪혀 같은 빠르기가 되는 순간 휨으로 바뀌는 에너지 = 1/2 × (관성의 곱 ÷ 합) × 빠르기 차의 제곱.
    굴대 비틀림(기어에서 팔 핀까지)과 두 이의 휨만 받는다고 봄(받침의 휨, 이 겉이 눌리는 것은 안 넣어 힘이 크게 나오는 쪽). 돌려줌: 굴대 쪽 돌림힘, 에너지"""
    jd, js = inertias()
    w = rps * RATIO * 2 * math.pi
    e = 0.5 * jd * js / (jd + js) * w * w * 1e-6
    rm = tooth(NS, ND)[2]
    ct = -Z_GT / (G_PLA * math.pi * R_S ** 4 / 2)
    for z, mt in ((NS, ND), (ND, NS)):
        s, ht, _ = tooth(z, mt)
        ct += (4 * ht ** 3 / (E_PLA * FACE * s ** 3) + 1.2 * ht / (G_PLA * FACE * s)) / rm ** 2
    return math.sqrt(2 * e / ct), e


K_SKIN = 75.0                               # 손·손가락 살이 눌리는 굳기(사람 곁에서 일하는 로봇의 안전 규격에 적힌 값, 1 mm 에 75 뉴턴)


def spindle_k():
    """공 하나를 옆으로 밀 때 공 높이에서 굴대가 휘는 굳기(받침 고리 위로 뻗은 쪽 + 고리와 선반 구멍 사이)"""
    c, s = Y_H + rot2((0, -L), A1)[1] - Y_R1, Y_R1 - Y_NB
    return 3 * E_PLA * math.pi * R_S ** 4 / 4 / (c * c * (c + s))


@lru_cache(None)
def body_hit(rps):
    """다 벌어진 공이 손가락(가만히 있고 살만 눌림)에 부딪힘. 도는 묶음 전체의 관성이 밀고, 굴대는 옆으로 휘며 받음. 공은 둥글어서 미는 줄이 공 가운데를 지남.
    돌려줌: 도는 묶음의 움직임 에너지(밀리줄), 가장 큰 힘(뉴턴), 굴대가 하나도 안 휜다고 볼 때의 힘"""
    w = rps * RATIO * 2 * math.pi
    j = sum(inertias())
    ms = _mass(spindle_local()) + rod_mass() + sum(arm_moments(o)[0] + link_mass(o)[0] for o in (False, True)) + _sk_g(PPIN)
    ks, om, y, vy, x, top, dt = spindle_k(), w, 0.0, 0.0, 0.0, 0.0, 1e-6
    for _ in range(6000):
        f = K_SKIN * max(0.0, x)
        top = max(top, f)
        om -= f * R_BALL / j * 1e6 * dt                                        # N·mm ÷ g·mm² = 1e6/s²
        vy += (-f - ks * y) / ms * 1e6 * dt
        y += vy * dt
        x += (om * R_BALL + vy) * dt
        if x < 0:
            break
    e = 0.5 * j * w * w * 1e-6
    return e, top, math.sqrt(2 * e * K_SKIN)


def spindle_sec(z):
    """굴대를 높이 z 에서 가로로 자른 단면(붙어 있는 덩어리 모두)"""
    return K.D.man_slice(spindle_local(), z)


@lru_cache(None)
def stresses():
    o = {}

    def put(k, v, lim, why):
        if k not in o or v / lim > o[k][0] / o[k][1]:
            o[k] = (v, lim, why)
    wsk, ask = w_ring(RS)
    xf = W_END - H_DEPTH + HANDLE_SK - FINGER_LEN / 2                          # 손가락 가운데
    T_hit = tooth_hit(RPS_HIT)[0]
    e_up, e_dn, fu, fd = impact()
    # 구동 쪽
    for f, why in ((HAND_N, "손잡이를 옆으로"), (F_HOLD, f"손잡이를 {F_HOLD:.0f} 뉴턴으로 붙잡고 공을 밂")):
        put("손잡이 꼬치", vm(f * (xf - W_END), f, wsk, ask, rnd=True), LIM_SK, why)
        put("손잡이 구멍 벽 누름", 6 * f * (xf - W_END + H_DEPTH / 2) / (K.FIT_D * H_DEPTH ** 2) + f / (K.FIT_D * H_DEPTH), LIM_LAYER, why)
        sec = 2 * (CR_R + (RF + 2.8 - CR_R) * 0.55)
        put("크랭크(가운데와 손잡이 사이)", max(NOTCH * f * HR / (CR_T * sec ** 2 / 6), NOTCH * HAND_N * HR / (sec * CR_T ** 2 / 6), math.sqrt(3) * (f * (xf - W_CR - CR_T / 2) / (0.23 * sec * CR_T ** 2) + 1.5 * f / (sec * CR_T))), LIM_FLAT, why)
        wd, ad = w_ring(DS_R)
        m = math.hypot(f * (xf - W_P1), HAND_N * HR)                            # 옆으로 미는 힘 + 축 방향 10 뉴턴이 치우친 몫까지 함께
        put("구동 굴대(크랭크 옆)", vm(NOTCH * m, f, wd, ad, f * HR, 2 * wd, True) + HAND_N / ad, LIM_LAYER, why)
        r1 = f * (xf - W_P1 + BO_T / 2 + BO_SP) / BO_SP
        zf, h = ZC - PL_T, 2 * BO_HY
        put("구동 받침 판 뿌리(위아래로)", vm(r1 * zf, r1, BO_T * h * h / 6, BO_T * h) + HAND_N * zf / 2 / (h * BO_T ** 2 / 6), LIM_LAYER, why)
        put("구동 받침 구멍 둘레", NOTCH * 2 * r1 / (2 * (BO_HY - DS_R - TUBE) * BO_T), LIM_LAYER, why)
    put("구동 받침 판 뿌리(좌우로)", HAND_N / (2 * BO_HY * BO_T) + HAND_N * zf / (2 * BO_HY * BO_T ** 2 / 6), LIM_LAYER, "손잡이를 축 방향으로")
    hs = circ(DS_R).difference(box(-RF, -9, RF, 9))
    put("구동 굴대(멈춤 꼬치 구멍)", NOTCH * HAND_N / hs.area + HAND_N * RS / (2 * RS * 2.4 * 2), LIM_LAYER, "손잡이를 당김")
    put("멈춤 꼬치", vm(HAND_N / 2 * 2.5, HAND_N / 2, wsk, ask, rnd=True), LIM_SK, "손잡이를 당김")
    hxw = HEX ** 3 * 0.1875
    for why, ts in (("큰 기어 테를 돌리고 공을 막음", T_RIM / RATIO), ("손잡이를 붙잡고 공을 밂", T_BALL), (f"1초 {RPS_HIT:g}바퀴에서 갑자기 멈춤", T_hit)):
        put("구동 굴대 육각 비틀림", math.sqrt(3) * NOTCH * ts * RATIO / hxw, LIM_LAYER, why)
        put("육각 구멍 벽 누름", ts * RATIO / (HEX / 2 * (W_BACK - W_FRONT) * HEX / 4), LIM_FLAT, why)
        put("큰 기어 통(육각 구멍 둘레)", math.sqrt(3) * NOTCH * ts * RATIO / (2 * math.pi * (GH_R - 1.2) ** 2 * (GH_R - (HEX + 2 * HEXG) / math.sqrt(3))), LIM_FLAT, why)
        for nm, z, mt, lim in (("작은 기어 이뿌리", NS, ND, LIM_FLAT), ("큰 기어 이뿌리", ND, NS, LIM_LAYER)):
            s, ht, rm = tooth(z, mt)
            f = ts / tooth(NS, ND)[2] / math.cos(20 * DEG)
            put(nm, 6 * f * ht / (FACE * s * s), lim, why)
        key = spindle_sec(Z_BOT + 14.0)                                        # 굴대 아래 끝(옆을 깎은 곳)
        ky = spindle_sec(Z_BOT + PIN_UP)
        put("굴대 아래 끝 비틀림", math.sqrt(3) * NOTCH * ts / (0.2 * (2 * KX) ** 3), LIM_FLAT, why)
        put("굴대 옆 깎은 면 누름", 6 * ts / ((2 * HB) ** 2 * (Y_HUB + H_HUB - Y_SB)), LIM_LAYER, why)
        put("작은 기어 통(구멍 둘레)", math.sqrt(3) * NOTCH * ts / (2 * math.pi * ((HUB_R + KR) / 2) ** 2 * (HUB_R - KR - KGAP)), LIM_FLAT, why)
        put("굴대 비틀림(통 위)", math.sqrt(3) * NOTCH * ts / (0.2 * (R_S + HB) ** 3), LIM_FLAT, why)
    f = HAND_N / (2 * math.sin(20 * DEG))
    for nm, z, mt, lim in (("작은 기어 이뿌리", NS, ND, LIM_FLAT), ("큰 기어 이뿌리", ND, NS, LIM_LAYER)):
        s, ht, rm = tooth(z, mt)
        put(nm, 6 * f * ht / (FACE * s * s), lim, "굴대를 위로 당김")
    put("가로 핀", vm(HAND_N / 2 * 2.5, HAND_N / 2, wsk, ask, rnd=True), LIM_SK, "굴대를 위로 당김")
    put("굴대(가로 핀 구멍 아래)", HAND_N / (2 * RS * (PIN_UP - RF) * 2) * 1.5 + NOTCH * HAND_N / ky.area, LIM_FLAT, "굴대를 위로 당김")
    # 굴대 굽힘: 밸브 막대 끝·공·머리를 옆으로 10 뉴턴(받침 고리에서 가장 큼), 높이마다 실제 단면
    tip = top_z(A0) + T_TIP
    zr = Y_R1 - Y_H
    zs = [zr, zr + 6.0, -36.0, -17.0, -7.5] + [float(v) for v in np.arange(-RF, Z_HD - 0.5, 1.5)]
    for z in zs:
        g = spindle_sec(z)
        core = unary_union([q for q in K.D.polys(g) if abs(q.centroid.x) < 9.5])      # 곡선 막대는 뺌
        wx, ar = sec_w(core, 90.0)
        wy = sec_w(core, 0.0)[0]
        put("굴대 굽힘", vm((NOTCH if z > -8 else 1.0) * HAND_N * (tip - z), HAND_N, min(wx, wy), ar), LIM_FLAT, f"밸브 막대 끝을 옆으로(높이 {z:.0f})")
    lo = sec_w(spindle_sec(Z_GT + PIN_TOP - 0.5), 90.0)
    lever = (Y_AP + PIN_TOP - Y_NB) / (Y_R0 - Y_NB)
    put("굴대 아래 끝 굽힘", vm(NOTCH * HAND_N * (Y_H + tip - Y_R0) * lever, HAND_N * 2, min(lo[0], sec_w(spindle_sec(Z_GT + PIN_TOP - 0.5), 0.0)[0]), lo[1]), LIM_FLAT, "밸브 막대 끝을 옆으로")
    wn, an = w_ring(NUB_R)
    rn = HAND_N * (Y_H + tip - Y_R1) / (Y_R1 - Y_NB)
    put("작은 기어 끝(선반 구멍에 선 곳)", vm(NOTCH * rn * (NUB_L - PIV_DEPTH / 2), rn, wn, an, rnd=True), LIM_LAYER, "밸브 막대 끝을 옆으로")
    # 홈 양옆 기둥: 핀이 옆으로 미는 힘으로 두 기둥이 따로 휨
    ws = 2 * HB * (HEAD2 - SLOT) ** 2 / 6
    put("홈 양옆 기둥", HAND_N * (tip - (Z_S0 + Z_HD) / 2) / (2 * SLOT + 4.0) / (2 * HB * (HEAD2 - SLOT)) + NOTCH * HAND_N * (Z_S1 - Z_S0) / 8 / ws, LIM_FLAT, "밸브 막대 끝을 옆으로")
    h = tip - Z_HD
    for zz in (h, 5.0):
        b = 2 * VR_W if zz == h else 5.6
        put("밸브 막대", vm(HAND_N * zz, HAND_N, b * VR_T ** 2 / 6, b * VR_T), LIM_FLAT, "막대 끝을 앞뒤로")
        put("밸브 막대", vm(HAND_N * zz, HAND_N, VR_T * b ** 2 / 6, b * VR_T), LIM_FLAT, "막대 끝을 옆으로")
    rb = HAND_N * (h + BOX_L) / BOX_L
    # 벽은 양옆 기둥에 붙은 판. 막대가 비틀려 한 줄·한 모서리로만 닿을 수 있어, 폭의 3분의 1 자리에 힘이 다 몰린 경우(양 끝이 붙은 보에서 뿌리 휨이 가장 큰 자리, 힘 × 폭 × 4/27)로 봄. 눕혀 뽑아 휘는 쪽이 층과 나란함
    put("네모 통로의 앞뒤 벽", NOTCH * rb * 2 * SLOT * 4 / 27 / (4.0 * (HB - VR_T / 2 - VR_G) ** 2 / 6), LIM_FLAT, "막대 끝을 앞뒤로")
    for z in (0.0,):
        put("밸브 막대(핀 구멍 둘레)", NOTCH * 2 * link_t(A1, max(fu, HAND_N)) / (2 * (VR_W - RF) * VR_T), LIM_FLAT, "공을 벌려 끝 멈춤에")
    # 핀·팔·링크
    for o_ in (False, True):
        y0, nm = (YB, "바깥 팔") if o_ else (YA, "안쪽 팔")
        yl, pin = (YLB, BPIN) if o_ else (YLA, APIN)
        span = 2 * YA + TP                                                      # 앞뒤 두 판(아래쪽) 가운데 사이
        f1 = HAND_N * L / (2 * y0 + TP)
        wlat, aarm = 2 * ARM_HW * TP * TP / 6, TP * 2 * ARM_HW
        put("가운데 핀", vm((f1 + HAND_N) * (y0 + TP / 2 - HB), f1 + HAND_N, wsk, ask, rnd=True), LIM_SK, "공을 앞뒤로 비틂")
        for why, f, a in (("공을 손으로 밂", HAND_N, A1), ("공을 손으로 밂", HAND_N, A0), ("벌어져 끝 멈춤에 부딪힘", fu, A1), ("오므라들어 끝 멈춤에 부딪힘", fd, A0)):
            t = link_t(a, f)
            put(f"{nm}(벌리는 쪽으로 휨, 실제 단면)", max(vm(NOTCH * f * arm_m(d, sd), t, w, ar) for d, sd, _, w, ar in arm_secs(o_)), LIM_LAYER, why)
            put(f"{nm} 위 핀", vm(t / 2 * (YA - YLA if not o_ else YB - YLB) / 2, t / 2, wsk, ask, rnd=True), LIM_SK, why)
            put(f"{nm} 위 핀 구멍 둘레", NOTCH * t / (2 * 2 * (EYF - RF) * TP), LIM_LAYER, why)
            put(f"{nm} 가운데 구멍 둘레", NOTCH * (t + f) / (2 * 2 * (EYE - RT) * TP), LIM_LAYER, why)
            put("링크 구멍 둘레", NOTCH * t / (2 * 2 * (EYE - RT) * TK), LIM_FLAT, why)
            e = (EYE + LKI) / 2                                                 # 판이 핀 줄에서 비켜 있어 당기면 휨
            put("링크 판(당김과 휨)", t / 2 / ((EYE - LKI) * TK) + t / 2 * e / (TK * (EYE - LKI) ** 2 / 6), LIM_FLAT, why)
            put("꼭짓점 핀", vm(t / 2 * ((YLB if o_ else YLA) + TK / 2 - VR_T / 2), t, wsk, ask, rnd=True), LIM_SK, why)
            put("밸브 막대가 멈춤에 눌림", 2 * t * math.cos(beta(a)) / (2 * VR_W * VR_T), LIM_FLAT, why)
            put("머리 위쪽이 당겨짐", NOTCH * 2 * t * math.cos(beta(a)) / (2 * 2 * HB * (HEAD2 - SLOT)), LIM_FLAT, why)
        put(f"{nm} 판(앞뒤로 휨)", f1 / aarm + HAND_N * (L - BR * 0.5) / 2 / 2 / wlat, LIM_LAYER, "공을 앞뒤로 밂")
        if o_:
            put("바깥 팔의 꺾인 곳", f1 / aarm + f1 * (YB - YA) / wlat, LIM_LAYER, "공을 앞뒤로 비틂")
    # 공을 붙잡고 도는 쪽으로 밀 때 링크가 옆으로 밀리는 몫: 가운데 핀이 거의 다 받고 링크는 틈 안에서 놂
    ac = 0.0
    for t in np.arange(0.0, ARC_DEG, 2.0):                                      # 막대를 따라가며: 끝에 앞뒤로 10 뉴턴이면 휨(막대 방향 팔 길이) + 비틀림(그 옆 거리), 막대 면 안에서는 휨 + 당김
        rm_ = (ARC_R0 + ARC_R1) / 2
        dx_, dz_ = ARC_R1 * math.sin(ARC_DEG * DEG) - rm_ * math.sin(t * DEG), rm_ * math.cos(t * DEG) - ARC_R0 * math.cos(ARC_DEG * DEG)
        if rm_ * math.sin(t * DEG) < R_S - 1.0:                                 # 굴대 속
            continue
        ln_, sd_ = abs(dx_ * math.cos(t * DEG) + dz_ * math.sin(t * DEG)), abs(dz_ * math.cos(t * DEG) - dx_ * math.sin(t * DEG))
        w_ = ARC_R1 - ARC_R0
        ac = max(ac, vm(NOTCH * HAND_N * ln_, HAND_N, w_ * ARC_T ** 2 / 6, w_ * ARC_T, NOTCH * HAND_N * sd_, 0.208 * min(w_, ARC_T) ** 2 * max(w_, ARC_T)),
                 NOTCH * HAND_N * math.hypot(dx_, dz_) / (ARC_T * w_ ** 2 / 6) + HAND_N / (w_ * ARC_T))
    put("곡선 막대", ac, LIM_FLAT, "막대 끝을 손으로 밂")
    # 받침틀
    ru = HAND_N * (Y_H + tip - Y_NB) / (Y_R1 - Y_NB)
    zu, b = ZC - PL_T, 2 * ARM_HX
    put("위 받침 팔 뿌리", vm(ru * zu, ru, RING_H * b ** 2 / 6, RING_H * b) + HAND_N * zu / (b * RING_H ** 2 / 6), LIM_LAYER, "밸브 막대 끝을 옆으로")
    put("위 받침 고리 옆벽", NOTCH * ru / (2 * (ARM_HX - R_S - TUBE) * RING_H), LIM_LAYER, "밸브 막대 끝을 앞으로")
    put("선반 뿌리", vm(rn * (ZC - PL_T), rn, SHELF_T * 30.0 ** 2 / 6, SHELF_T * 30.0) + 2 * HAND_N * (ZC - PL_T) / 30.0 / (SHELF_T ** 2 / 6), LIM_LAYER, "밸브 막대 끝을 옆으로·굴대를 누름")
    put("받침틀 기둥(앞뒤로 휨)", ru * (Y_TOP - Y_R1) / 2 / ((PL_XR - COL_X) * PL_T ** 2 / 6) / 2, LIM_FLAT, "밸브 막대 끝을 앞으로")
    tp = peg_worst()[1]["손잡이를 붙잡고 공을 밂"][0]
    dx = -(W_P1 - 0.5) - PEG_XY[0][0] - PB_R
    put("받침틀 왼쪽 아래 팔(앞뒤로 휨)", NOTCH * 2 * tp * dx / (18.5 * PL_T2 ** 2 / 6), LIM_FLAT, "손잡이를 붙잡고 공을 밂")
    span, q = PEG_XY[3][1] - PEG_XY[0][1], Y_P - PEG_XY[0][1]
    put("받침틀 왼쪽 기둥(앞뒤로 휨)", 4 * tp * q * (span - q) / span / ((W_P1 - 0.5 - COL_X) * PL_T ** 2 / 6), LIM_FLAT, "손잡이를 붙잡고 공을 밂")
    return o


# ═════════════════ 받침틀 걸이 꼬치가 뽑히는 힘(134 번과 같은 셈) ═════════════════
Z_FOOT = ZC + 9.0                           # 선반 앞끝(앞으로 넘어갈 때 바닥판에서 버티는 줄)


def peg_pull_multi(poly, holes, loads):
    """받침틀이 뒤판·바닥판에 닿는 모양의 변 하나를 축으로 들릴 때 꼬치가 받는 뽑는 힘. 아래 변은 선반이 바닥판에 얹혀 있어 선반 앞끝이 축"""
    pts = list(orient(poly.convex_hull.simplify(0.05), 1.0).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads)
    best = (fz / len(holes) if fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if abs(a[1] - K.BASE_TOP) < 1e-6 and abs(b[1] - K.BASE_TOP) < 1e-6:
            a[2] = b[2] = Z_FOOT
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(Q, float) - a, np.array(F, float)))) for Q, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in holes]
        T = M * max(ds) / sum(q * q for q in ds)
        if T > best[0]:
            best = (T, f"({a[0]:.0f}, {a[1]:.0f})~({b[0]:.0f}, {b[1]:.0f}) 변")
    return best


DIRS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.707, 0.707, 0), (-0.707, 0.707, 0), (0.707, -0.707, 0), (-0.707, -0.707, 0),
        (0.707, 0, 0.707), (-0.707, 0, 0.707), (0, 0.707, 0.707), (0, -0.707, 0.707)]


@lru_cache(None)
def peg_worst():
    per = {}
    bp = back_plan()
    wt = sum(_mass(m()) for m in (spindle_local, pinion_local, gear_local, crank_local)) + rod_mass() + sum(arm_moments(o)[0] + link_mass(o)[0] for o in (False, True))
    grav = [((0.0, Y_H, ZC), (0.0, -wt * G / 1000, 0.0))]
    xt = -(W_END - H_DEPTH + HANDLE_SK)
    circle = lambda r, y: [(r * math.cos(q * DEG), y, ZC + r * math.sin(q * DEG)) for q in range(0, 360, 30)]  # noqa: E731
    pts = {"손잡이 끝": [(xt, Y_P + HR * math.sin(q * DEG), ZC + HR * math.cos(q * DEG)) for q in range(0, 360, 30)],
           "큰 기어 테": [(-W_BACK, Y_P + RPD * math.sin(q * DEG), ZC + RPD * math.cos(q * DEG)) for q in range(0, 360, 30)],
           "공": circle(REACH, Y_H + rot2((0, -L), A1)[1]), "밸브 막대 끝": circle(2.8, Y_H + top_z(A0) + T_TIP), "굴대 머리": circle(HEAD2, Y_H + Z_HD),
           "위 받침 앞": [(0.0, Y_R1, ZC + 10.0)], "구동 받침 앞": [(-W_P1, Y_P + BO_HY, ZC + 9.0)]}
    for k, ps in pts.items():
        per[k] = max((peg_pull_multi(bp, PEG_XY, [(p, tuple(HAND_N * np.array(d, float)))] + grav) for p in ps for d in DIRS), key=lambda r: r[0])
    # 손잡이를 붙잡아 버티며 공을 밂: 두 손의 힘이 함께(손잡이 힘은 도는 쪽, 크기는 돌림힘이 맞는 만큼)
    xh, best = -(W_END - H_DEPTH + HANDLE_SK - FINGER_LEN / 2), (0.0, "")
    for q in range(0, 360, 30):
        hp = (xh, Y_P + HR * math.sin(q * DEG), ZC + HR * math.cos(q * DEG))
        for s in (1, -1):
            for p in range(0, 360, 30):
                bp_ = (R_BALL * math.cos(p * DEG), Y_H + rot2((0, -L), A1)[1], ZC + R_BALL * math.sin(p * DEG))
                fb = (-HAND_N * s * math.sin(p * DEG), 0.0, HAND_N * s * math.cos(p * DEG))
                fh = F_HOLD
                # 공을 s 쪽으로 밀면 굴대가 s 쪽(+x → +z)으로 돌려 하고, 큰 기어가 따라 도는 쪽의 반대로 손잡이를 버팀
                v = drive_dir(q)
                best = max(best, peg_pull_multi(bp, PEG_XY, [(hp, tuple(s * fh * c for c in v)), (bp_, fb)] + grav))
    per["손잡이를 붙잡고 공을 밂"] = best
    return max((v[0], k) for k, v in per.items()), per


def drive_dir(q):
    """공을 위에서 보아 +x 에서 +z 쪽(시계 방향)으로 밀 때, 앞(+z)에서 위로 q 도인 손잡이를 붙잡는 손의 힘 방향(손잡이가 가려는 쪽의 반대)"""
    e = 1e-3
    sg = -1.0                                                                  # +x → +z = 굴대 각이 줄어드는 쪽
    p = lambda ph: np.array(drive_map(cyl(0.5, 0.0, 1.0, HR * math.cos(ph * DEG), HR * math.sin(ph * DEG), 8)).bounding_box())  # noqa: E731
    # 로컬 (cosφ, sinφ) → 조립 (y, z) = (sinφ, cosφ): 앞에서 위로 q 도인 자리는 φ = q
    d = (p(q + sg * e * 100) - p(q))[1:3]
    d = d / np.linalg.norm(d)
    return 0.0, -float(d[0]), -float(d[1])


# ═════════════════ 손가락 끼임(130 번과 같은 셈) ═════════════════
@lru_cache(None)
def pinch_scan():
    """손가락(16)이 들어갈 만큼 열렸다가 닫히는 곳.
    (1) 팔이 오르내릴 때: 앞에서 본 모습에서 2 mm 칸마다 점을 두고, 점 양옆 두 부품까지 거리의 합(= 그 자리의 틈)이 어느 자세에서 16 이상이었다가 다른 자세에서 12 아래로 닫히는 모든 자리의 미는 힘
        = 손 10 뉴턴 × 손이 가는 길 ÷ 틈이 줄어드는 길. 점은 무대에 멈춘 것과 두 부품 각각에 붙어 다니는 것 셋 다 봄
    (2) 굴대·큰 기어가 돌 때: 도는 부품과 받침틀·뒤판 사이, 맞물리는 이"""
    import shapely
    aa = np.linspace(A0 + CLR, A1 - CLR, 13)
    sil = lambda m: K.D.man_project(to_asm(m)).simplify(0.04)  # noqa: E731
    dg = {k: K.D.man_project(m) for k, m in drive_group(PH0).items() if k == "큰 기어"}
    fr = []
    for a in aa:
        r = rotor(a)
        d = {k: sil(r[k]) for k in ("굴대", "안쪽 팔", "바깥 팔", "안쪽 링크", "바깥 링크", "밸브 막대", "안쪽 위 핀 꼬치", "바깥 위 핀 꼬치", "꼭짓점 핀 꼬치")}
        d["안쪽 팔"], d["바깥 팔"] = d["안쪽 팔"].union(d.pop("안쪽 위 핀 꼬치")), d["바깥 팔"].union(d.pop("바깥 위 핀 꼬치"))
        d["밸브 막대"] = d["밸브 막대"].union(d.pop("꼭짓점 핀 꼬치"))
        d["받침틀"] = K.D.man_project(frame_solid() ^ bx(-26.0, 60.0, 0.0, 200.0, PL_T + 0.1, 90.0))
        d.update(dg)
        for g in d.values():
            shapely.prepare(g)
        fr.append(d)
    ang = {"안쪽 팔": 1.0, "바깥 팔": -1.0}
    hand = HAND_N * (L + BR)                                                   # 손이 공의 가장 먼 끝을 미는 돌림힘
    xs, ys = np.meshgrid(np.arange(-46.0, 46.1, 2.0), np.arange(Y_R0 - 8, Y_H + 66, 2.0))
    P0 = np.stack([xs.ravel(), ys.ravel()], 1)
    nm = list(fr[0])
    out, seen = {}, 0

    def follow(who, k):
        """점들을 부품 who 에 붙여 자세 0 에서 k 로 옮긴 자리"""
        if who in ang:
            t = ang[who] * (aa[k] - aa[0]) * DEG
            c, s = math.cos(t), math.sin(t)
            q = P0 - (0, Y_H)
            return np.stack([q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c + Y_H], 1)
        if who == "밸브 막대":
            return P0 + (0, top_z(aa[k]) - top_z(aa[0]))
        return P0
    da = (aa[1] - aa[0]) * DEG
    for i, x in enumerate(nm):
        for y in nm[i + 1:]:
            if x in ("받침틀", "큰 기어") and y in ("받침틀", "큰 기어"):
                continue
            worst = 0.0
            for who in {"무대", x, y}:
                g = np.full((len(aa), len(P0)), np.nan)
                for k in range(len(aa)):
                    q = follow(who, k)
                    pt = shapely.points(q[:, 0], q[:, 1])
                    A, B = fr[k][x], fr[k][y]
                    da_, db_ = shapely.distance(A, pt), shapely.distance(B, pt)
                    ok = (da_ > 0.3) & (db_ > 0.3) & (da_ + db_ < 30)
                    idx = np.where(ok)[0]
                    if len(idx) == 0:
                        continue
                    na = shapely.get_coordinates(shapely.line_interpolate_point(shapely.shortest_line(pt[idx], A), 1.0, normalized=True)) - q[idx]
                    nb = shapely.get_coordinates(shapely.line_interpolate_point(shapely.shortest_line(pt[idx], B), 1.0, normalized=True)) - q[idx]
                    cs = (na * nb).sum(1) / (np.hypot(*na.T) * np.hypot(*nb.T))
                    keep = idx[cs < -0.7]                                      # 두 부품이 점의 마주 보는 쪽에 있을 때만 끼임
                    g[k, keep] = (da_ + db_)[keep]
                gm = np.nan_to_num(g, nan=99.0)
                for k in range(len(aa) - 1):
                    for u, v in ((k, k + 1), (k + 1, k)):
                        c = (gm[u] >= 12.0) & (gm[v] < 12.0) & (gm[u] < 90) & (np.nanmax(np.where(np.isnan(g), -1, g), 0) >= FINGER_D)
                        if c.any():
                            seen += int(c.sum())
                            worst = max(worst, float((hand * da / (gm[u][c] - gm[v][c])).max()))
            if worst:
                out[f"{x}와 {y}(팔이 움직일 때)"] = (0.0, 16.0, worst)
    st = statics()
    for lab, mk, tq, radii in (("공과 팔", lambda q: to_asm(rotor(A1 - CLR)["안쪽 팔"], q), T_BALL, (30.0, 24.0, 18.0, 12.0, 6.0)), ("곡선 막대와 굴대", lambda q: to_asm(spindle_local(), q), T_BALL, (12.0, 8.0, 5.0)),
                               ("크랭크", lambda q: drive_map(crank_local() - cyl(DS_R + 0.05, -5.0, W_CR), q), T_BALL * RATIO, (18.0, 12.0, 8.0))):
        ms = [mk(q) for q in range(0, 360, 30)]
        for y in ("받침틀", "뒤판", "바닥판"):
            gs = [gap(m, st[y], 40.0) for m in ms]
            near = ms[int(np.argmin(gs))]
            r = radii[-1]
            for r0 in radii:
                cr = drive_map(cyl(r0, -5.0, 90.0, n=96)) if lab == "크랭크" else to_asm(cyl(r0, -130.0, 80.0, n=96))
                if gap(near - cr, st[y], 40.0) <= min(gs) + 0.05:
                    r = r0
                    break
            out[f"{lab}, {y}"] = (min(gs), max(gs), tq / r)
    rm = tooth(NS, ND)[2]
    out["두 기어가 맞물리는 곳"] = (0.0, 40.0, max(T_BALL, T_RIM / RATIO) / rm)
    M, cx, cz = arm_moments(False)[:3]
    out["벌어지는 공이 바깥으로 미는 곳"] = (0.0, 40.0, M * 1e-6 * (2 * RATIO * 2 * math.pi) ** 2 * rot2((cx, cz), A1)[0])
    return out, seen


# ═════════════════ 조립 길 ═════════════════
def _path_worst(moving, fixed, moves):
    worst = (0.0, "")
    for t in moves:
        for mm in moving:
            q = mm.translate(t)
            for nm, f in fixed.items():
                v = ovl(q, f)
                if v > worst[0]:
                    worst = (v, f"{nm}, 옮김 ({t[0]:.0f}, {t[1]:.0f}, {t[2]:.0f})")
    return worst


@lru_cache(None)
def assembly_path():
    st = statics()
    a = A0 + CLR
    ro = rotor(a)
    out = {}
    far = lambda *v: [float(q) for q in v]  # noqa: E731
    out["받침틀을 앞에서 꼬치에"] = _path_worst([st["받침틀"]], {k: v for k, v in st.items() if k != "받침틀"}, [(0, 0, d) for d in (60, 40, 20, 10, 8, 6, 4, 2, 0)])
    pin = to_asm(ro["작은 기어"])
    up = PIV_DEPTH + 1.0
    out["작은 기어를 앞에서 넣어 선반 구멍에"] = _path_worst([pin], st, [(0, up, float(d)) for d in range(70, -1, -5)] + [(0, d, 0) for d in far(6, 4, 2, 1, 0)])
    gp = W_P0 - W_BACK - 0.1                                                # 큰 기어 뒷면이 오른 받침 판에 닿기 직전까지 왼쪽으로 뺄 수 있는 거리
    fx = dict(st, **{"작은 기어": pin})
    dg = drive_group(PH0)
    out["큰 기어를 앞에서 넣어 오른쪽으로 밀어 물리기"] = _path_worst([dg["큰 기어"]], fx, [(-gp, 0, float(d)) for d in range(75, -1, -5)] + [(-gp * d / 10, 0, 0) for d in range(10, -1, -1)])
    fx["큰 기어"] = dg["큰 기어"]
    out["크랭크 축을 왼쪽에서 밀어 넣기"] = _path_worst([dg["크랭크"]], fx, [(-float(d), 0, 0) for d in range(80, 0, -5)] + [(-d, 0, 0) for d in far(3, 2, 1, 0)])
    fx["크랭크"] = dg["크랭크"]
    out["멈춤 꼬치를 위에서 꽂기"] = _path_worst([dg["멈춤 꼬치"]], fx, [(0, d * math.cos(PH0 * DEG), -d * math.sin(PH0 * DEG)) for d in far(40, 30, 20, 10, 5, 2, 0)])
    fx["멈춤 꼬치"] = dg["멈춤 꼬치"]
    # 책상 위(굴대 좌표)
    d = {"굴대": ro["굴대"]}
    for nm, sg in (("안쪽 팔", 1), ("바깥 팔", -1)):
        out[f"{nm}을 옆에서 머리에"] = _path_worst([ro[nm]], d, [(sg * float(q), 0, 0) for q in range(60, -1, -4)])
        d[nm] = ro[nm]
    fr = lambda n: [(0, -float(q), 0) for q in range(n, -1, -3)]  # noqa: E731
    out["가운데 핀을 앞에서"] = _path_worst([ro["가운데 핀 꼬치"]], d, fr(36))
    d["가운데 핀 꼬치"] = ro["가운데 핀 꼬치"]
    out["밸브 막대를 위에서 통로에"] = _path_worst([ro["밸브 막대"]], d, [(0, 0, float(q)) for q in range(45, -1, -3)])
    d["밸브 막대"] = ro["밸브 막대"]
    for nm, sg in (("안쪽", -1), ("바깥", 1)):
        out[f"{nm} 링크를 옆에서"] = _path_worst([ro[f"{nm} 링크"]], d, [(sg * float(q), 0, 0) for q in range(40, -1, -2)])
        d[f"{nm} 링크"] = ro[f"{nm} 링크"]
        out[f"{nm} 위 핀을 앞에서"] = _path_worst([ro[f"{nm} 위 핀 꼬치"]], d, fr(30))
        d[f"{nm} 위 핀 꼬치"] = ro[f"{nm} 위 핀 꼬치"]
    out["꼭짓점 핀을 앞에서"] = _path_worst([ro["꼭짓점 핀 꼬치"]], d, fr(30))
    d["꼭짓점 핀 꼬치"] = ro["꼭짓점 핀 꼬치"]
    r = {k: to_asm(m) for k, m in d.items()}
    out["굴대 묶음을 위에서 내려 꽂기"] = _path_worst(list(r.values()), fx, [(0, float(q), 0) for q in range(110, 0, -5)] + [(0, q, 0) for q in far(3, 2, 1, 0)])
    fx.update(r)
    out["가로 핀을 앞에서"] = _path_worst([to_asm(ro["가로 핀 꼬치"])], fx, [(0, 0, float(q)) for q in range(40, -1, -2)])
    out["손잡이를 왼쪽에서"] = _path_worst([dg["손잡이 꼬치"]], fx, [(-d_, 0, 0) for d_ in far(30, 20, 10, 5, 2, 0)])
    return out


def bridge_span(m, dz=0.4, tol=0.45):
    """층마다 아래 층 밖으로 나온(공중에 걸친) 부분의 가장 넓은 폭(mm)과 그 높이"""
    zt = m.bounding_box()[5]
    worst, at, prev, z = 0.0, 0.0, None, dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(12):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                if 2 * lo + 2 * tol > worst:
                    worst, at = 2 * lo + 2 * tol, z
        prev = sl
        z += dz
    return worst, at


# ═════════════════ 검사 ═════════════════
def _sk_tot():
    t = {}
    for q in SKEWERS:
        t[q["len"]] = t.get(q["len"], 0) + q["count"]
    return t


def row_place():
    ok = all(K.name_of(*p) == h for p, h in zip(PEG_XY, PEG_HOLES)) and Y_TOP <= K.BOARD_Y[1] and NS * 2 == ND and PL_XL >= K.BOARD_X[0]
    return K.row("꼬치 자리가 모두 뒤판 구멍 위이고 받침틀이 뒤판 안. 세로 굴대와 구동 굴대는 받침틀 구멍에 서는 출력 굴대라 뒤판 구멍이 필요 없음", ok,
                 f"{', '.join(PEG_HOLES)}. 세로 굴대는 뒤판 앞 {ZC:g}(모델 {M_ZC:.2f}), 가운데 핀 높이 {Y_H:.1f}(모델 {M_PV:.1f}), 구동 굴대 높이 {Y_P:.1f}, 밸브 막대 끝 {Y_H + top_z(A0) + T_TIP:.1f}(뒤판 위끝 {K.BOARD_Y[1]:g}) mm. 잇수 큰 기어 {ND}, 작은 기어 {NS}(모델 구동 {M_NP}, 굴대 {M_NC})")


def row_motion():
    rep, ok = [], True
    for a in (A0 + CLR, 32.0, 40.0, A1 - CLR):
        lo, hi = solid_slide(a)
        c = top_z(a)
        ok &= lo <= c <= hi and hi - lo < 1.0 and abs((lo + hi) / 2 - c) < 0.06
        rep.append(f"팔 {a:.0f}도에서 {top_z(A0) - (lo + hi) / 2:.2f} 내려옴(식 {top_z(A0) - c:.2f})")
    mono = all(top_z(A_LIST[i + 1]) < top_z(A_LIST[i]) for i in range(31))
    ang = abs(LK / LU - M_LK / M_LU) / (M_LK / M_LU)
    return K.row("밸브 막대 높이: 링크 입체를 두 핀 입체에 걸어 겹치지 않는 높이 범위의 가운데가 식과 0.06 mm 안, 팔이 벌어질수록 늘 내려옴(원본처럼). 행정이 모델과 10 퍼센트 안", ok and mono and abs(STROKE - M_STROKE) < 0.1 * M_STROKE,
                 ", ".join(rep) + f" mm. 전체 {STROKE:.2f}(모델 {M_STROKE:.2f}) mm. 링크 대 팔 길이 비는 모델과 {100 * ang:.0f} 퍼센트 다름")


def row_stop():
    hi, lo = solid_stop(True), solid_stop(False)
    return K.row("두 끝을 입체로 잼: 밸브 막대 아랫면이 홈 바닥에 닿는 팔 각이 48도, 꼭짓점 핀이 홈 위 끝에 닿는 팔 각이 24도(모델의 두 각과 0.1도 안)", abs(hi - M_A1) < 0.1 and abs(lo - M_A0) < 0.1, f"끝 {hi:.2f}도, 쉬는 각 {lo:.2f}도")


def row_speed():
    op, fu, cl = [rps_at(A0, mu, 1) / RATIO for mu in MUS], [max(rps_at(a, mu, 1) for a in A_LIST) / RATIO for mu in MUS], [rps_at(A0, mu, -1) / RATIO for mu in MUS]
    s2 = [time_sim(((0.0, 0.0), (1.0, 2.0), (3.0, 2.0)), mu)[0] for mu in MUS]
    s1 = [time_sim(((0.0, 0.0), (0.5, 1.0), (3.0, 1.0)), mu)[0] for mu in MUS]
    s3 = [time_sim(((0.0, 0.0), (0.7, 2.0), (1.4, 2.0), (2.0, 0.0), (3.0, 0.0)), mu)[0] for mu in MUS]
    ok = max(fu) < 2.0 and min(cl) > 1.0 and min(s2) > A1 - 0.01 and max(s1) < A0 + 0.01 and max(s3) < A0 + 0.01
    return K.row("원심력으로 정말 벌어짐(마찰 0.2·0.3·0.5): 손잡이 1초 1바퀴로는 오므린 채이고, 1초 2바퀴면 끝까지 벌어지고, 멈추면 무게로 끝까지 오므라듦(시간 흉내로도)", ok,
                 "손잡이 1초에 벌어지기 시작 " + ", ".join(f"{v:.2f}" for v in op) + "바퀴, 끝까지 " + ", ".join(f"{v:.2f}" for v in fu) + "바퀴, 줄이면 다 오므라드는 것 " + ", ".join(f"{v:.2f}" for v in cl)
                 + f"바퀴. 굴대는 그 {RATIO:g}배. 속을 15 퍼센트만 채우면 벌어지기 시작 " + ", ".join(f"{rps_at(A0, mu, 1, INFILL_LIGHT) / RATIO:.2f}" for mu in MUS) + "바퀴, 끝까지 " + ", ".join(f"{max(rps_at(a, mu, 1, INFILL_LIGHT) for a in A_LIST) / RATIO:.2f}" for mu in MUS) + "바퀴로 조금 더 느릴 때 벌어짐(대신 무게로 돌아오는 여유가 줄어듦)")


def row_return():
    m5, m7 = return_margin(0.5), return_margin(0.77)
    l5, l7 = return_margin(0.5, INFILL_LIGHT), return_margin(0.77, INFILL_LIGHT)
    return K.row("무게로 돌아옴(원본도 스프링 없이 무게로 돌아옴): 굴대가 멈췄을 때 모든 팔 각에서 무게가 하는 일이 마찰이 먹는 일의 마찰 0.5 에서 5배, 0.77 에서 1.1배 이상(가운데 핀·링크 두 끝이 모두 같은 마찰. 밸브 막대와 링크의 무게는 거꾸로 벌리는 쪽이라 뺌. 속을 꽉 채운 무게)",
                 m5[0] >= 5.0 and m7[0] >= 1.1, f"마찰 0.5 에서 {m5[0]:.2f}배(팔 {m5[1]:.0f}도), 0.77 에서 {m7[0]:.2f}배. 속을 15 퍼센트만 채우면 {l5[0]:.2f}배, {l7[0]:.2f}배")


def row_lock():
    lk = locks()
    return K.row("잠기기 시작하는 마찰 계수 0.77 이상(모든 닿는 곳 같은 마찰, 한쪽 공만·비스듬히·가장자리를 밀 때 포함, 반대쪽은 도와주지 않는다고 봄)", min(lk.values()) >= 0.77, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()))


def row_overlap():
    w, n = overlap_scan()
    return K.row("부품끼리 겹침 0.01 세제곱밀리미터 이하: 굴대 15도마다 한 바퀴, 팔 각 넷(두 끝 포함), 모든 부품·꼬치를 쌍마다 따로", w[0] <= 0.01, f"{n}쌍 가운데 가장 큰 겹침 {w[0]:.4f} {w[1]}")


def row_mesh():
    p = mesh_play()
    lo = min((v[0], k) for k, v in p.items())
    a, b = p["제자리"]
    s = solid_slide(36.0)
    return K.row("두 기어가 구멍 틈만큼 놀거나 기울어도(20가지) 이가 끼지 않고 늘 헛도는 틈이 남음(입체로 잰 값)", lo[0] > 0.05,
                 f"손잡이가 헛도는 양: 제자리 {a:.1f}~{b:.1f}도, 가장 빡빡할 때 {lo[0]:.2f}도({lo[1]}), 가장 헐거울 때 {max(v[1] for v in p.values()):.1f}도(굴대로는 그 {RATIO:g}배). 밸브 막대는 팔을 붙잡고도 위아래 {s[1] - s[0]:.2f} mm 놀음")


def row_tilt():
    w, n = tilt_scan()
    return K.row("구멍 틈만큼 기울어도 걸리지 않음(굴대·밸브 막대·팔·구동 굴대 입체를 실제로 기울임, 두 끝과 가운데에서. 끝 멈춤에서는 기운 핀·막대의 한쪽 모서리가 먼저 닿는 만큼 덜 간 자리에 섬)", w[0] <= 0.01,
                 f"{n}쌍 가운데 가장 큰 겹침 {w[0]:.4f} {w[1]}. 기우는 각 굴대 {TILT_S:.2f}, 밸브 막대 {TILT_P:.2f}, 팔 {TILT_A:.2f}, 구동 굴대 {TILT_D:.2f}도")


def row_handle():
    (g, nm, ph), fr = finger()
    pf = pin_front()
    play = TUBE + (W_END - H_DEPTH + HANDLE_SK - (W_P0 + W_P1) / 2) * math.tan(TILT_D * DEG)      # 구동 굴대가 구멍 틈만큼 놀고 기울 때 손잡이 끝이 움직이는 양
    return K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 손가락(지름 16 원기둥이 꼬치 끝 15 mm 를 감쌈)이 한 바퀴 내내(5도마다) 다른 부품·뒤판에서 {PINCH:g} mm 이상, 구동 굴대가 구멍 틈만큼 놀고 기울어도 12 mm 이상. 도는 꼬치 끝이 모두 뒤판 앞 60 mm 안",
                 HR >= 18 and H_DEPTH >= 8 and g >= PINCH - 1e-6 and g - play >= 12.0 and max([fr] + list(pf.values())) <= 60.0,
                 f"가장 가까운 것 {nm} {g:.2f} mm({ph}도), 놀고 기울면 {g - play:.2f} mm. 앞으로 가장 나온 꼬치: 손잡이 {fr:.1f}, " + ", ".join(f"{k} {v:.1f}" for k, v in pf.items()) + f" mm(출력한 공은 {ZC + REACH:.0f} mm 까지)")


def row_pinch():
    p, n = pinch_scan()
    bad = [k for k, v in p.items() if v[0] < PINCH and v[1] >= FINGER_D and v[2] > PINCH_LIM]
    return K.row(f"손가락이 끼는 틈(130 번 방식): 손가락(16)이 들어갈 만큼 열렸다가 12 mm 아래로 닫히는 모든 자리에서, 그리고 도는 부품과 받침 사이에서 미는 힘이 {PINCH_LIM:.1f} 뉴턴 아래(손 10 뉴턴)", not bad,
                 f"닫히는 자리 {n}곳을 셈. " + ", ".join(f"{k} {v[2]:.1f} 뉴턴" if "움직일 때" in k else f"{k} 틈 {v[0]:.1f}~{v[1]:.0f}, {v[2]:.1f} 뉴턴" for k, v in p.items()) + (f". 끼는 곳 {bad}" if bad else ""))


def row_stress():
    st = stresses()
    e = impact()
    bad = [k for k, v in st.items() if v[0] > v[1]]
    return K.row(f"응력(제곱밀리미터당 뉴턴): 손 10 뉴턴을 손잡이·큰 기어 테·공·밸브 막대 끝·곡선 막대에 가장 나쁜 방향으로, 손잡이를 붙잡고(버티는 힘 {F_HOLD:.0f} 뉴턴) 공을 억지로 밀 때와 공을 막고 큰 기어를 돌릴 때, 1초 2.5바퀴로 갑자기 돌리거나 갑자기 멈춰 끝 멈춤·기어 이가 부딪힐 때. 한도: 층 사이 9.09, 층과 나란히 13.6, 꼬치 31.8", not bad,
                 ", ".join(f"{k} {v[0]:.1f}/{v[1]:.1f}({v[2]})" for k, v in st.items()) + f". 부딪히는 에너지 벌어지는 끝 {e[0]:.2f}, 오므리는 끝 {e[1]:.2f} 밀리줄. 마찰 0.2·0.3·0.5 가운데 가장 큰 값" + (f". 넘는 곳 {bad}" if bad else ""))


def row_peg():
    (t, k), per = peg_worst()
    return K.row(f"받침틀 꼬치가 안 뽑힘(134 번 방식): 손 10 뉴턴 14 방향을 손이 닿는 곳마다, 손잡이를 붙잡고 공을 밀 때도, 꼬치 하나의 뽑는 힘 {PEG_LIM:.1f} 뉴턴 아래", t < PEG_LIM, ", ".join(f"{q} {v[0]:.1f}" for q, v in per.items()) + " 뉴턴")


def push_chain(bodies, start, d, fixed, eps=0.3):
    """start 부품들을 d 만큼 옮기면 부딪히는 부품도 같이 밀려 옮겨진다고 보고 이어 감. 고정된 것에 닿으면 (True, 막은 차례), 끝까지 안 닿으면 (False, 함께 빠지는 부품)"""
    seen, queue, parent = set(start), list(start), {}
    while queue:
        m = queue.pop(0)
        q = bodies[m].translate(d)
        for o in bodies:
            if o not in seen and ovl(q, bodies[o]) > eps:
                parent[o] = m
                seen.add(o)
                if o in fixed:
                    path = [o]
                    while path[-1] in parent:
                        path.append(parent[path[-1]])
                    return True, path[::-1]
                queue.append(o)
    return False, sorted(seen)


def row_keep():
    """손으로 당기거나 밀어도 안 빠짐: 부품마다(꼭 끼운 꼬치와 함께) 14 방향으로 8 mm 까지 조금씩 옮기고, 부딪힌 부품은 같이 밀리게 해서 끝내 받침틀·뒤판·바닥판에 막히는지 봄"""
    st = {k: v for k, v in statics().items() if "꼬치" not in k}
    grp = {"굴대": ["굴대", "가운데 핀 꼬치", "가로 핀 꼬치"], "작은 기어": ["작은 기어"], "안쪽 팔": ["안쪽 팔", "안쪽 위 핀 꼬치"], "바깥 팔": ["바깥 팔", "바깥 위 핀 꼬치"], "안쪽 링크": ["안쪽 링크"], "바깥 링크": ["바깥 링크"],
           "밸브 막대": ["밸브 막대", "꼭짓점 핀 꼬치"], "큰 기어": ["큰 기어"], "크랭크": ["크랭크", "손잡이 꼬치", "멈춤 꼬치"]}
    free, longest, n = [], [], 0
    for a in (A0 + CLR, 36.0, A1 - CLR):
        for psi in (0.0, 90.0):
            al = dict(pose(psi, a), **st)
            for k, g in grp.items():
                for d in DIRS:
                    lg = math.sqrt(sum(v * v for v in d))
                    ok, path = False, []
                    for q in (1.0, 2.0, 3.0, 4.0, 6.0, 8.0):                                   # 처음 닿는 자리를 지나치지 않게 조금씩
                        ok, path = push_chain(al, g, tuple(v * q / lg for v in d), set(st))
                        if ok:
                            break
                    n += 1
                    if not ok:
                        free.append(f"{k} 방향 {d} 팔 {a:.0f}도: {path}")
                    elif len(path) > len(longest):
                        longest = path
    return K.row("손으로 어느 쪽으로 당기거나 밀어도 안 빠짐: 부품마다 14 방향으로 조금씩 8 mm 까지 옮기고, 부딪힌 부품도 함께 밀리게 했을 때 끝내 받침틀·뒤판·바닥판에 막힘(팔 각 셋, 굴대 두 방향, 입체로). 받침틀은 꼬치 일곱이 잡음(아래 뽑힘 검사)", not free,
                 f"{n}가지 모두 막힘. 가장 길게 이어진 것: {', '.join(longest)}" if not free else f"안 막힌 것 {len(free)}: {free[:3]}")


def row_hit():
    """도는 공이 손에 부딪힐 때, 공이 떨어져 나가려는 힘, 핀이 밀려 나오는 힘"""
    e2, f2, r2 = body_hit(2.0)
    e5, f5, r5 = body_hit(RPS_HIT)
    w = RPS_HIT * RATIO * 2 * math.pi
    M, cx, cz = arm_moments(False)[:3]
    cen = M * 1e-6 * w * w * rot2((cx, cz), A1)[0]
    acc = tooth_hit(RPS_HIT)[0] / inertias()[1] * 1e6                          # 굴대가 갑자기 멈출 때 각가속도(1/s²)
    pin = _sk_g(BPIN) * 1e-6 * acc * LU * math.sin(A1 * DEG)
    return K.row(f"도는 공이 손가락에 부딪히는 힘: 글에 적은 가장 빠른 1초 2바퀴에서 {PINCH_LIM:.1f} 뉴턴 아래(130 번의 끼임 기준과 같은 값), {RPS_HIT:g}바퀴에서도 잠깐 부딪히는 힘의 한도 {2 * PINCH_LIM:.1f} 뉴턴 아래. 원심력은 손 10 뉴턴보다 작고, 갑자기 멈춰도 핀이 안 밀려 나옴",
                 f2 <= PINCH_LIM and f5 <= 2 * PINCH_LIM and cen < HAND_N and pin < PEG_LIM,
                 f"움직임 에너지 {e2:.1f}·{e5:.1f} 밀리줄, 힘 {f2:.1f}·{f5:.1f} 뉴턴(굴대가 하나도 안 휜다고 보면 {r2:.1f}·{r5:.1f}), 공 바깥 끝 빠르기 1초에 {2 * RATIO * 2 * math.pi * REACH / 1000:.1f} 미터. "
                 f"팔 하나의 원심력 {cen:.2f} 뉴턴, 핀을 미는 힘 {pin:.2f} 뉴턴(꼭 끼운 꼬치 {PEG_LIM:.1f})")


def row_reverse():
    a, b = mesh_play()["제자리"]
    f = [ovl(to_asm(pinion_local().translate((0, 0, Z_GT)), -p), drive_map(gear_local(), -p / RATIO + PH0)) for p in (10, 47, 133, 250)]
    return K.row("거꾸로 돌려도 똑같이 됨: 원심력은 도는 방향과 상관없고 두 기어도 거꾸로 물려 겹침이 없음", max(f) <= 0.01 and a > 0, f"거꾸로 돌린 네 자세의 겹침 {max(f):.4f} 세제곱밀리미터")


def row_path():
    ap = assembly_path()
    return K.row("조립 순서가 입체 경로로 됨(그때 있는 부품과 겹침 0.01 이하)", all(v[0] <= 0.01 for v in ap.values()), ", ".join(f"{k} {v[0]:.3f}{v[1] if v[0] > 0.01 else ''}" for k, v in ap.items()))


def row_wall():
    w = {"핀 구멍 둘레(도는 곳)": EYE - RT, "팔 가운데 구멍 둘레": EYA - RT, "핀 구멍 둘레(꼭 끼는 곳)": EYF - RF, "팔 판": TP, "링크 판": TK, "밸브 막대 핀 구멍 옆": VR_W - RF, "네모 통로 앞뒤 벽": HB - VR_T / 2 - VR_G, "홈 양옆 기둥": HEAD2 - SLOT, "가운데 핀 옆": HEAD - RF,
         "작은 기어 통": HUB_R - KR - KGAP, "작은 기어 바닥": H_FLOOR, "큰 기어 통": GH_R - (HEX / 2 + HEXG) / math.cos(math.pi / 6), "크랭크 손잡이 구멍 바닥": CR_T - H_DEPTH, "크랭크 손잡이 구멍 둘레": 2.8,
         "위 받침 옆벽": ARM_HX - R_S - TUBE, "위 받침 앞벽": 4.0, "구동 받침 위아래": BO_HY - DS_R - TUBE, "선반 구멍 바닥": SHELF_T - PIV_DEPTH, "선반 구멍 앞": 9.0 - NUB_R - TUBE, "판": PL_T, "꼬치 구멍 앞 살": PB_T - PEG_DEPTH, "꼬치 둘레": PB_R - RF,
         "곡선 막대": ARC_R1 - ARC_R0, "멈춤 꼬치 구멍 옆": DS_R - RF}
    th, secs = 1.9, {}
    yz = lambda m, y: K.D.man_slice(m.rotate((90, 0, 0)), y)  # noqa: E731
    for q in (0.0, 30.0, 60.0):
        secs[f"큰 기어 {q:g}도"] = yz(gear_local().rotate((0, 0, q)), 0.0).intersection(box(0, -60, 60, 60))
    for y in (0.0, YA + TP / 2, YB + TP / 2, (YA + YB) / 2 + TP / 2):
        secs[f"안쪽 팔 앞뒤 {y:.1f}"], secs[f"바깥 팔 앞뒤 {y:.1f}"] = yz(arm_local(False), y), yz(arm_local(True), y)
    for y in (0.0, -3.0, 3.5):
        secs[f"굴대 앞뒤 {y:.1f}"] = yz(spindle_local(), y)
    for o in (False, True):
        for z in (0.0, LK / 2):
            secs[f"{'바깥' if o else '안쪽'} 링크 높이 {z:.0f}"] = K.D.man_slice(link_local(o), z)
    secs["밸브 막대"], secs["받침틀에 대는 판"], secs["선반"], secs["크랭크"] = rod_plan(), back_plan(), shelf_plan(), crank_plan()
    secs["작은 기어"] = yz(pinion_local(), 0.0)
    thin = {k: K.D.thin_area(g.simplify(0.01), th) for k, g in secs.items()}      # 0.01 = 둥근 면을 면 조각으로 자를 때 생기는 실금만 폄
    bad = {k: round(v, 2) for k, v in thin.items() if v > 0.6}
    return K.row("살 두께 2 mm 이상(치수로, 그리고 기어·팔·링크·굴대·판의 입체를 자른 단면으로)", min(w.values()) >= K.MIN_WALL - 1e-6 and not bad, ", ".join(f"{k} {v:.1f}" for k, v in w.items()) + f" mm. 입체를 자른 단면 {len(secs)}곳에서 1.9 mm 보다 얇은 곳 가장 넓어도 {max(thin.values()):.2f} 제곱밀리미터" + (f". 얇은 곳 {bad}" if bad else ""))


def rows_stl():
    ms = [(p["label"].split("(")[0], p["make"]()) for p in PARTS]
    wt = {k: _watertight(m) for k, m in ms}
    bb = {k: m.bounding_box() for k, m in ms}
    r1 = K.row("STL 이 물샐틈없음(저장했다 다시 읽어 봄), 한 덩어리, 출력판 안, 바닥 높이 0",
               all(wt.values()) and all(len(m.decompose()) == 1 for _, m in ms) and all(max(b[3] - b[0], b[4] - b[1], b[5]) <= K.BED - 6 and abs(b[2]) < 1e-6 for b in bb.values()),
               ", ".join(f"{k} {'예' if v else '아니오'}({bb[k][3] - bb[k][0]:.0f}, {bb[k][4] - bb[k][1]:.0f}, 높이 {bb[k][5]:.0f})" for k, v in wt.items()))
    br = {k: bridge_span(m) for k, m in ms}
    r2 = K.row("서포트 없이 뽑힘: 0.4 mm 층마다 아래 층 밖으로 나온 부분의 폭이 10 mm 이하", all(v[0] <= 10.0 for v in br.values()), ", ".join(f"{k} {v[0]:.1f}(높이 {v[1]:.0f})" for k, v in br.items()) + " mm")
    return [r1, r2]


def check():
    rows = [row_place(), row_motion(), row_stop(), row_speed(), row_return(), row_lock(), row_overlap(), row_mesh(), row_tilt(), row_keep(), row_reverse(), row_handle(), row_pinch(), row_hit(), row_stress(), row_peg(), row_path(), row_wall()] + rows_stl()
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판 앞 40 mm 안, 자르기 글의 길이·개수가 표와 같음",
                      cut == sorted(_sk_tot().items()) and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and PEG - SK_BACK <= 40, ", ".join(f"{a} mm {b}개" for a, b in cut)))
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    bad = [q for q in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "MPa", "뉴턴") if any(q in t for t in texts)]
    rows.append(K.row("학생 글에 기호나 힘의 단위 이름이 없음, 단계 5~9개", not bad and 5 <= len(GUIDE["steps"]) <= 9, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 안내 글 ═════════════════
_OP = [min(rps_at(A0, mu, 1) for mu in MUS) / RATIO, max(rps_at(A0, mu, 1) for mu in MUS) / RATIO]
_FU = [min(rps_at(A1, mu, 1) for mu in MUS) / RATIO, max(rps_at(A1, mu, 1) for mu in MUS) / RATIO]
_CUT = ", ".join(f"{a} mm {b}개" for a, b in sorted(_sk_tot().items(), reverse=True))
_ST = [
    f"꼬치를 잘라요. {_CUT}예요. 자른 끝은 사포로 다듬어요. 무대는 뒤판이 똑바로 서게 세워 두고 만들어요.",
    f"{PEG} mm 꼬치 일곱을 뒤판 {', '.join(PEG_HOLES)} 구멍에 끝까지 꼭 끼워요. 받침틀(뒤판에 대는 판에 받침이 달린 부품)의 뒷면 구멍 일곱을 이 꼬치에 맞춰 앞에서 끼워요. 판이 뒤판에 닿고, 아래 선반이 바닥판에 닿게 밀어요.",
    f"작은 기어의 가는 끝을 아래 선반 구멍에 세워요. 큰 기어를 이가 오른쪽을 보게 들고, 앞에서 작은 기어와 구동 받침(왼쪽에 선 판 둘) 사이에 넣어요. 오른쪽으로 밀어 두 기어의 이를 물려요. 크랭크(손잡이를 다는 팔)의 긴 축을 왼쪽에서 받침 구멍 둘에 밀어 넣어 큰 기어의 육각 구멍에 끝까지 꽂아요. "
    f"{COT} mm 꼬치를 큰 기어 바로 왼쪽의 축 구멍에 꽂아 가운데에 오게 해요. 이 꼬치가 큰 기어와 크랭크를 못 빠지게 막아요.",
    f"이번 단계와 다음 단계는 책상 위에서 해요. 그림에는 나중에 놓일 자리에 그려 두었어요. 굴대(세로로 도는 축)를 평평한 면이 앞을 보게 잡아요. 안쪽 팔(두 판 사이가 좁은 팔)을 오른쪽에서 머리에 끼워요. 바깥 팔(두 판 사이가 넓은 팔)은 왼쪽에서 끼워요. 두 팔이 가위처럼 엇갈려요. 팔 가운데 구멍을 곡선 막대 위의 굴대 구멍에 맞추고, {PPIN} mm 꼬치를 앞에서 밀어 넣어요. 양 끝이 똑같이 나오게 해요.",
    f"밸브 막대를 구멍이 아래로 가게 들고 굴대 꼭대기의 네모 통로에 위에서 넣어요. 안쪽 링크(폭이 좁은 짧은 막대)의 아래 구멍을 왼쪽 위로 솟은 팔 끝에 맞추고 {APIN} mm 꼬치를 꿰어요. 바깥 링크(폭이 넓은 짧은 막대)는 오른쪽 위로 솟은 팔 끝에 {BPIN} mm 꼬치로 이어요. "
    f"두 링크의 위 구멍과 밸브 막대 구멍을 굴대의 홈에 맞추고 {TPIN} mm 꼬치를 꿰어요. 이 핀이 꼭짓점 핀이에요.",
    f"이은 묶음을 통째로 들고 굴대 아래 끝을 위 받침 고리에 위에서 꽂아요. 굴대의 평평한 면과 작은 기어 구멍의 평평한 쪽이 모두 앞을 보게 돌려 바닥까지 내려요. {XPIN} mm 꼬치를 작은 기어 통 앞의 오른쪽 구멍에 밀어 넣어 굴대와 기어를 묶어요. 공을 손으로 벌렸다 놓아 가볍게 내려오는지 봐요.",
    f"{HANDLE_SK} mm 꼬치를 크랭크 바깥 면의 구멍에 바닥까지 꽂아요. 손잡이예요. 꽂힌 깊이는 {H_DEPTH:g} mm 예요.",
    "손잡이를 처음에는 천천히 돌려요. 공은 오므린 채로 돌아요. 점점 빨리 돌려 1초에 두 바퀴 가까이 되면 두 공이 벌어지고 밸브 막대가 내려가요. 느리게 돌리면 공이 내려오고 밸브 막대는 올라가요. 거꾸로 돌려도 똑같아요. "
    "1초에 두 바퀴보다 빨리 돌리지 않아요. 벌어진 공은 바닥판 앞끝보다 앞으로 나와서 돌아요. 도는 공과 맞물린 기어에는 손과 얼굴을 가까이 대지 않아요.",
]
_SL = solid_slide(36.0)
_PLAY = _SL[1] - _SL[0]
GUIDE = dict(
    principle="조속기는 기계가 도는 빠르기를 고르게 맞추는 장치예요. 세로로 선 굴대 위쪽 핀 하나에 공 달린 팔 둘이 가위처럼 엇갈려 꽂혀 있어요. 굴대가 빨리 돌면 공이 바깥으로 나가려고 해요. "
              "버스가 돌 때 몸이 바깥으로 쏠리는 것과 같아요. 이것을 원심력이라고 해요. 팔은 핀 위로도 이어져 있어서, 아래의 공이 벌어지면 팔의 위 끝도 함께 벌어져요. 위 끝에는 짧은 링크(두 부품을 잇는 막대) 둘이 걸려 있어요. "
              f"위 끝이 벌어지면 두 링크가 눕고, 두 링크가 만나는 꼭짓점의 밸브 막대가 {STROKE:.1f} mm 내려가요. 느려지면 공이 제 무게로 내려오고 밸브 막대가 올라가요. 161번 원심 조속기는 팔이 미끄럼 통에 이어져 있어 빨라지면 통이 올라가요. 이 장치에는 미끄럼 통이 없고, 빨라지면 거꾸로 막대가 내려가요. 진짜 증기 기관에서는 이 막대가 증기를 여닫는 밸브를 움직여요. "
              f"손잡이가 1초에 {_OP[0]:.1f}바퀴에서 {_OP[1]:.1f}바퀴쯤이면 벌어지기 시작하고, {_FU[0]:.1f}바퀴에서 {_FU[1]:.1f}바퀴쯤이면 끝까지 벌어져요. 큰 기어가 작은 기어를 돌리기 때문에 굴대는 손잡이보다 {RATIO:g}배 빨리 돌아요.",
    steps=_ST,
    ask=["팔이 핀에서 끝나지 않고 위로 더 이어져 있어요. 핀 위로 나온 부분이 두 배로 길면 밸브 막대는 더 많이 움직일까요, 더 적게 움직일까요?",
         "빨라지면 밸브 막대가 내려가요. 기계가 너무 빨라지지 않게 하려면, 막대가 내려갈 때 밸브를 열어야 할까요, 닫아야 할까요?",
         "무대를 눕히고 돌리면 어떻게 될까요? 공이 다시 오므라들까요?"],
    simplify=[
        f"기어를 바꿨어요: 3D 모델은 작은 기어({M_NP}개 이)가 굴대의 왕관 모양 기어({M_NC}개 이)를 돌려요. 그러면 굴대가 손잡이보다 느려서 손으로는 공을 벌릴 수 없어요. 그래서 크고 작은 것을 바꾸어, {ND}개 이의 큰 기어가 {NS}개 이의 작은 기어를 돌려요. "
        "두 기어는 베벨 기어(원뿔 모양이라 도는 방향을 직각으로 바꾸는 기어)로 했어요. 왼쪽의 가로 축이 굴대 아래쪽을 돌리는 것은 책 그림과 같아요.",
        "밸브 막대를 굴대가 잡아 줘요: 3D 모델은 밸브 막대 위쪽을 뒤판에서 나온 고리가 잡아요. 이 모형은 굴대 머리에 홈과 네모 통로를 내어 막대가 그 안에서 오르내려요. 한쪽 공만 밀어도 막대가 기울어 끼지 않게 하려는 거예요. 팔을 미끄럼 통에 잇지 않고 위로 늘여 링크로 막대에 잇는 것은 책이 말한 이 장치의 특징 그대로예요.",
        f"무게로 돌아와요: 책의 장치에도 용수철이 없고 공의 무게로 돌아와요. 이 모형도 같아요. 그래서 꼭 무대를 세워서 써요. 돌아오게 하는 무게의 힘은 껄끄러운 경우(마찰 계수 0.5)에도 마찰의 {math.floor(return_margin(0.5)[0])}배가 넘어요. "
        "마찰 계수는 얼마나 껄끄러운지를 나타내는 수예요. 속을 덜 채우면 이 여유가 절반 가까이 줄어드니 속을 꽉 채워 뽑아요.",
        f"팔과 공과 링크를 키웠어요: 꼬치가 들어갈 자리를 만들고 공을 무겁게 하려고, 3D 모델의 비율로 볼 때 핀에서 공까지를 {M_LA:g} mm 에서 {L:.0f} mm 로, 핀에서 팔 위 끝까지를 {M_LU:g} mm 에서 {LU:g} mm 로, 링크를 {M_LK:g} mm 에서 {LK:g} mm 로, 공 지름을 {2 * M_BALL:g} mm 에서 {2 * BR:.0f} mm 로 했어요. "
        f"벌어지는 각은 3D 모델과 똑같이 {A0:g}도에서 {A1:g}도예요. 밸브 막대가 움직이는 길이는 3D 모델이 {M_STROKE:.1f} mm, 이 모형이 {STROKE:.1f} mm 예요. "
        f"링크와 팔 위쪽의 비율은 모델과 달라요. 모델은 링크가 팔 위쪽의 {M_LK / M_LU:.2f}배이고, 이 모형은 {LK / LU:.2f}배예요. 팔 위쪽만 길게 하면 막대가 너무 많이 움직여서, 링크도 길게 하여 움직이는 길이를 모델에 맞췄어요.",
        "두 팔의 폭이 달라요: 두 팔과 두 링크가 서로 부딪치지 않게 앞뒤로 켜를 나누었어요. 그래서 안쪽 팔과 바깥 팔, 안쪽 링크와 바깥 링크는 두 판 사이의 폭이 달라요. 공의 크기와 팔 길이는 같아요.",
        "공과 곡선 막대를 다듬었어요: 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑으려고 공 아래를 평평하게 잘랐어요. 공 안쪽은 굴대가 지나는 자리만큼 파냈어요. 곡선 막대는 책 그림처럼 가운데 핀을 중심으로 한 활 모양이고 굴대와 한 몸이에요. 책 글에는 곡선 막대가 하는 일이 적혀 있지 않아요.",
        "두 끝에서 멈춰요: 가장 느릴 때는 꼭짓점 핀이 홈의 위 끝에 닿아 멈추고, 가장 빠를 때는 밸브 막대가 홈의 바닥에 닿아 멈춰요. 그래서 공이 끝없이 벌어지지 않아요.",
        f"받침을 하나로 합쳤어요: 책 그림에는 받침이 없어요. 3D 모델에 보태 그린 여러 받침을 받침틀 하나로 모아 뒤판에 걸어요. 굴대는 뒤판 앞 {ZC:g} mm 에 있어요. 손잡이를 잡은 손가락이 뒤판에 닿지 않게 하려고 3D 모델의 비율({M_ZC:.0f} mm)보다 앞으로 냈어요. 다 벌어진 공은 바닥판 앞끝보다 {ZC + REACH - 63:.0f} mm 쯤 앞으로 나와요. "
        "밸브 막대 끝은 뒤판 위끝보다 높이 올라와요. 밸브는 만들지 않았어요. 손잡이는 책에 없지만 손으로 돌리려고 달았어요.",
        f"헛도는 양이 있어요: 기어 이 사이에 틈이 있어서 손잡이를 거꾸로 돌리기 시작할 때 {math.floor(mesh_window()[0]):.0f}도에서 {math.ceil(max(v[1] for v in mesh_play().values())):.0f}도쯤 헛돌아요. 핀이 도는 구멍마다 틈이 있어서, 팔을 붙잡고 있어도 밸브 막대가 위아래로 종이 {round(_PLAY / 0.1):.0f}장 두께쯤 놀아요. 틈이 없으면 뻑뻑해서 안 돌아요.",
    ],
    note="모두 서포트 없이 뽑아요. 받침틀은 벽을 4겹으로 하고 속은 30퍼센트 이상 채워요. 나머지 부품은 속을 100퍼센트로 채워요. 팔과 작은 기어와 크랭크는 바닥에 닿는 곳이 작으니 브림(바닥 둘레에 붙는 얇은 테두리)을 켜고, 다 뽑으면 깨끗이 떼어 내요. "
         "밸브 막대가 네모 통로에서 뻑뻑하면 막대를 사포로 다듬어요. 팔과 링크는 꼬치 둘레에서 가볍게 흔들려야 해요. 무대는 꼭 세워서 써요. 1초에 두 바퀴보다 빨리 돌리지 않아요. 돌릴 때는 얼굴을 무대에서 팔 길이만큼 떨어뜨리고, 긴 머리나 끈은 묶어 둬요.",
)


# ═════════════════ 그림 ═════════════════
C_FR, C_DR, C_SH = ("#d3f0da", "#15803d"), ("#cfe5ff", "#1d4ed8"), ("#e9d5ff", "#7e22ce")
C_LK, C_SL, C_SK = ("#fde68a", "#a16207"), ("#99e6dc", "#0f766e"), ("#d9b47a", "#6b4f2a")


def front(m):
    """앞에서 본 그림자(x, y)"""
    return K.D.man_project(m)


@lru_cache(None)
def _front_pose(a):
    d = {k: front(to_asm(m)) for k, m in rotor(a).items()}
    d.update({k: front(m) for k, m in drive_group(PH0).items()})
    d["받침틀"] = front(frame_solid())
    return d


_PINS = ("가운데 핀 꼬치", "안쪽 위 핀 꼬치", "바깥 위 핀 꼬치", "꼭짓점 핀 꼬치", "가로 핀 꼬치")


def _mech(f, a):
    """한 자세를 앞에서 본 그림(뒤에 있는 것부터)"""
    d = _front_pose(a)
    f.path(d["받침틀"], C_FR[0], C_FR[1], 1.0, 0.8)
    f.path(d["손잡이 꼬치"], C_SK[0], C_SK[1], 1.0)
    f.path(d["크랭크"], C_DR[0], C_DR[1], 1.0, 0.95)
    f.path(d["멈춤 꼬치"], C_SK[0], C_SK[1], 1.0)
    f.path(d["작은 기어"], C_SH[0], C_SH[1], 1.0, 0.95)
    f.path(d["큰 기어"], C_DR[0], C_DR[1], 1.0, 0.95)
    f.path(d["밸브 막대"], C_SL[0], C_SL[1], 1.0)
    f.path(d["굴대"], C_SH[0], C_SH[1], 1.0, 0.8)
    f.path(d["안쪽 링크"], C_LK[0], C_LK[1], 1.0, 0.95)
    f.printed(d["안쪽 팔"], 0.9)
    f.path(d["바깥 링크"], C_LK[0], C_LK[1], 1.0, 0.95)
    f.printed(d["바깥 팔"], 0.9)
    for k in _PINS:
        f.path(d[k], C_SK[0], C_SK[1], 1.0)


def _speed_graph(f, gx, gy, gw, gh, up, dn, vmax, hmax):
    """손잡이 빠르기(가로)와 밸브 막대가 내려온 양(세로)"""
    X = lambda v: gx + gw * v / vmax  # noqa: E731
    Y = lambda h: gy + gh * h / hmax  # noqa: E731
    f.raw(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" fill="#ffffff" stroke="#94a3b8"/>')
    for v in (0.5, 1.0, 1.5, 2.0):
        f.raw(f'<line x1="{X(v):.1f}" y1="{gy}" x2="{X(v):.1f}" y2="{gy + gh}" stroke="#e2e8f0"/>')
        f.text(X(v), gy + gh + 16, f"1초 {v:g}바퀴", "s", "middle", px=True)
    for h in range(0, int(hmax) + 1, 2):
        f.raw(f'<line x1="{gx}" y1="{Y(h):.1f}" x2="{gx + gw}" y2="{Y(h):.1f}" stroke="#e2e8f0"/>')
        f.text(gx - 8, Y(h) + 4, f"{h:g} mm", "s", "end", px=True)
    for i, (pts, col, nm) in enumerate(((up, "#1d4ed8", "빨라질 때"), (dn, "#dc2626", "느려질 때"))):
        f.raw(f'<polyline fill="none" stroke="{col}" stroke-width="2.2" points="' + " ".join(f"{X(v):.1f},{Y(h):.1f}" for v, h in pts) + '"/>')
        ly = gy + gh - 34 + i * 20
        f.raw(f'<line x1="{gx + 12}" y1="{ly}" x2="{gx + 40}" y2="{ly}" stroke="{col}" stroke-width="2.2"/>')
        f.text(gx + 46, ly + 4, nm, "s", "start", px=True)
    f.text(gx, gy - 10, "손잡이 빠르기(가로)와 밸브 막대가 내려온 길이(세로)", "t", "start", px=True)


def draw_assembly():
    f = K.Fig(1130, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 천천히 돌 때(왼쪽)와 빨리 돌 때(오른쪽), 앞에서 본 모습", "h", "start", px=True)
    sc, oy = 2.8, 50 + (Y_H + top_z(A0) + T_TIP + 2.0) * 2.8
    z0, z1 = Y_H + top_z(A0) + T_TIP, Y_H + top_z(A1) + T_TIP
    f.at(345, oy, sc)
    f.board(cols=("A", "O"), rows=(1, 15), labels=False)
    _mech(f, A0)
    ux, uz = LU * math.sin(A0 * DEG), LU * math.cos(A0 * DEG)
    f.label(1.5, z0 - 4, 16, z0 + 1, "밸브 막대", "start")
    f.label(ux * 0.6 + 3, Y_H + uz + 10, 20, Y_H + uz + 14, "짧은 링크", "start")
    f.label(ux + 3, Y_H + uz - 4, 20, Y_H + uz - 2, "팔 위 끝", "start")
    f.label(2.0, Y_H, 24, Y_H + 3, "가운데 핀", "start")
    f.label(-14.5, Y_H - 5.5, -30, Y_H - 1, "곡선 막대", "end")
    f.label(-R_BALL * 0.55 - 12, Y_H - 27, -40, Y_H - 27, "공 달린 팔", "end")
    f.label(7.2, Y_R1 - 5, 26, Y_R1 - 5, "위 받침 고리", "start")
    f.label(9.0, Y_HUB + 6, 40, Y_HUB + 14, "작은 기어", "start")
    f.label(-14.0, Y_P + 20, -44, Y_P + 30, "큰 기어", "end")
    f.label(-W_CR - 6, Y_P - 4, -76, Y_P - 26, "크랭크", "end")
    f.label(-W_END - 10, Y_P + 1.5, -84, Y_P + 16, "손잡이", "end")
    f.at(880, oy, sc)
    f.board(cols=("A", "O"), rows=(1, 15), labels=False)
    _mech(f, A1)
    f.arc_arrow(0.0, Y_R1 + 7, 14.0, 200, 340)
    f.line(3, z0, 24, z0, "dim")
    f.line(3, z1, 24, z1, "dim")
    f.line(21, z0, 21, z1, "arr", False, True)
    f.text(26, z1 + 1, f"{STROKE:.1f} mm 내려감", "s", "start")
    pts = []
    for sg in (1, -1):
        v = [rps_at(a, 0.3, sg) / RATIO for a in A_LIST]
        pts.append([(0.0, 0.0), (v[0], 0.0)] + [(q, top_z(A0) - top_z(a)) for q, a in zip(v, A_LIST)] + [(2.2, STROKE)])
    gx, gy, gw, gh = 90, oy + 66, 420, 170
    _speed_graph(f, gx, gy, gw, gh, pts[0], pts[1], 2.2, 9.0)
    lines = ["주황 빗금 = 공 달린 팔 둘(가운데 핀에서 엇갈려요)", "노랑 = 짧은 링크, 청록 = 밸브 막대", "보라 = 굴대와 곡선 막대와 작은 기어, 파랑 = 큰 기어와 크랭크", "초록 = 받침틀, 갈색 = 꼬치",
             f"받침틀은 {', '.join(PEG_HOLES)} 구멍의", f"{PEG} mm 꼬치 일곱에 걸려요(판 뒤에 숨어 있어요).", "공은 제 무게로 내려와요. 무대는 꼭 세워서 써요."]
    for i, t in enumerate(lines):
        f.text(570, gy + 8 + 22 * i, t, "t", "start", px=True)
    f.h = gy + gh + 34
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    """부품 열 칸과 꼬치 자르기 표"""
    f = K.Fig(1040, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(하나씩)와 꼬치 자르기 표", "h", "start", px=True)
    side = (2, 3, 4, 5, 6)                                  # 옆에서 본 모습으로 그릴 것(나머지는 위에서)
    cw, ch = 252, 262
    for i, part in enumerate(PARTS):
        cx, cy = 20 + (i % 4) * cw, 48 + (i // 4) * ch
        f.text(cx, cy + 16, f"{chr(0x2460 + i)} {part['label'].split('(')[0].strip()} {part['count']}개", "t", "start", px=True)
        solid = part["make"]()
        poly = K.D.man_project((solid.rotate((0, 0, 90)) if i in (5, 6) else solid).rotate((-90, 0, 0))) if i in side else K.D.man_plan(solid)
        x0, y0, x1, y1 = poly.bounds
        sc = min(3.0, 205 / (x1 - x0), 190 / (y1 - y0))
        f.at(cx + 118 - (x0 + x1) / 2 * sc, cy + 124 + (y0 + y1) / 2 * sc, sc)
        f.printed(poly, 0.95)
        b = solid.bounding_box()
        f.text(cx + 118, cy + 238, f"가로 {b[3] - b[0]:.0f}, 세로 {b[4] - b[1]:.0f}, 높이 {b[5] - b[2]:.0f} mm({'옆에서' if i in side else '위에서'} 본 모습)", "s", "middle", px=True)
    y = 48 + 3 * ch + 16
    f.text(20, y, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치)", "h", "start", px=True)
    for q in SKEWERS:
        y += 24
        f.text(20, y, f"{q['len']} mm {q['count']}개{': ' + ', '.join(q['at']) + ' 구멍' if q['at'] else ''} — {q['use']}", "t", "start", px=True)
    y += 24
    f.text(20, y, "멈춤 고리: 없어요. 더 살 것: 없어요.", "t", "start", px=True)
    f.h = y + 20
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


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
            f.raw(f'<text x="{px + 10}" y="{yy + 4}" font-size="10" fill="#475569">{st.get("stack_title", "꼬치 옆모습(왼쪽 뒤판 → 오른쪽 앞)")}</text>')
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
    d = _front_pose(A0)
    fr, sh, pi_, ge, cr, ct, hd = [d[k] for k in ("받침틀", "굴대", "작은 기어", "큰 기어", "크랭크", "멈춤 꼬치", "손잡이 꼬치")]
    drv = [pi_, cr, ct, ge]
    a4 = [sh, d["안쪽 팔"], d["바깥 팔"], d["가운데 핀 꼬치"]]
    a5 = [d[k] for k in ("밸브 막대", "안쪽 링크", "바깥 링크", "안쪽 위 핀 꼬치", "바깥 위 핀 꼬치", "꼭짓점 핀 꼬치")]
    S = GUIDE["steps"]
    steps = [
        dict(cap=S[0], text=[(-30.0, 90.0, "뒤판이 앞을 봐요")]),
        dict(cap=S[1], new=[fr], sk=list(PEG_HOLES), stack=[("뒤판", K.BOARD_T, "board"), ("받침틀 판", PB_T, "new")], stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞). 꼬치 끝은 판 속에 숨어요"),
        dict(cap=S[2], new=drv, old=[fr], arrows=[(-104.0, Y_P + 16, -80.0, Y_P + 16)]),
        dict(cap=S[3], new=a4, text=[(-58.0, 150.0, "책상 위에서 이어요")]),
        dict(cap=S[4], new=a5, old=a4, text=[(-58.0, 150.0, "책상 위에서 이어요")]),
        dict(cap=S[5], new=[d["가로 핀 꼬치"]] + a4 + a5, old=[fr] + drv, arrows=[(24.0, 190.0, 24.0, 166.0)]),
        dict(cap=S[6], new=[hd], old=[fr] + drv + [d["가로 핀 꼬치"]] + a4 + a5, arrows=[(-108.0, Y_P + 10, -92.0, Y_P + 10)]),
        dict(cap=S[7], old=[fr] + drv + [hd, d["가로 핀 꼬치"]] + a4 + a5, spin=[(0.0, Y_R1 + 6, 34.0, 200, 340)], arrows=[(16.0, Y_H + top_z(A0) + T_TIP, 16.0, Y_H + top_z(A0) + T_TIP - 14)]),
    ]
    return _step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("A", "O"), rows=(1, 15), per_row=3, pw=350, head=Y_H + top_z(A0) + T_TIP + 3.0 - (K.Y0 + K.PITCH * 14 + 7),
                       note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 있는 것, 갈색 점 = 이번에 뒤판에 꽂는 꼬치(파란 글자 = 구멍 이름).", "밸브 막대는 뒤판 위끝보다 높이 올라와요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    r = {k: to_asm(m) for k, m in rotor(A0 + CLR).items()}
    dg = drive_group(PH0)
    pr = lambda file, m: dict(kind="print", file=file, solid=m)  # noqa: E731
    sk = lambda n, m: dict(kind="skewer", len=n, solid=m)  # noqa: E731
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.15),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="skewer", len=PEG, at=h, solid=p) for p, h in zip(pegs(), PEG_HOLES)] + [pr("170-frame.stl", frame_solid())]),
            dict(text=T[2], add=[pr("170-pinion.stl", r["작은 기어"]), pr("170-gear.stl", dg["큰 기어"]), pr("170-crank.stl", dg["크랭크"]), sk(COT, dg["멈춤 꼬치"])]),
            dict(text=T[3], add=[pr("170-spindle.stl", r["굴대"]), pr("170-arm-in.stl", r["안쪽 팔"]), pr("170-arm-out.stl", r["바깥 팔"]), sk(PPIN, r["가운데 핀 꼬치"])]),
            dict(text=T[4], add=[pr("170-rod.stl", r["밸브 막대"]), pr("170-link-in.stl", r["안쪽 링크"]), sk(APIN, r["안쪽 위 핀 꼬치"]), pr("170-link-out.stl", r["바깥 링크"]), sk(BPIN, r["바깥 위 핀 꼬치"]), sk(TPIN, r["꼭짓점 핀 꼬치"])]),
            dict(text=T[5], add=[sk(XPIN, r["가로 핀 꼬치"])]),
            dict(text=T[6], add=[sk(HANDLE_SK, dg["손잡이 꼬치"])]),
            dict(text=T[7], add=[]),
        ])
