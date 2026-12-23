# 161 원심 조속기 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m161.ts(키트 src/mm507/kit/k161.ts), 설계표 docs/mm507-sheets/161.md.
# 손잡이 단 큰 베벨 기어가 세로 굴대를 세 배 빠르게 돌려요. 빨리 돌면 두 공이 바깥으로 벌어지고, 팔 중간에 걸린 연결 막대가 아래의 미끄럼 통(슬라이드)을 들어 올려요.
# 느려지면 공과 미끄럼 통이 제 무게로 내려와요(원본도 무게로 돌아와요 — 스프링이 없어요. 무대가 서 있어 무게 방향이 원본과 같아요).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z −6~0). 이 파일의 조립 입체는 모두 이 좌표.
# 「굴대 좌표」(로컬): 세로 굴대 = 로컬 z(위 +), 원점 = 팔 걸이 꼬치 높이, 로컬 x = 조립 x, 로컬 y = 뒤판 쪽. 조립 = (x, Y_H + z, ZC − y).
#   로컬 z 축 둘레로 + 돌리면 위에서 보아 시계 반대 방향이에요(모델 rotation.y 와 같은 방향).
# 「팔 좌표」: 원점 = 걸이 꼬치, 팔이 아래(−z)로 곧게 늘어진 자세. 벌어진 각 A 만큼 바깥으로 젖히면 굴대 좌표(오른팔). 왼팔은 굴대 둘레로 180도 돌린 같은 부품.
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

NO = 161
NAME = "원심 조속기"
MODEL = "m161"
DEG = math.pi / 180
U = K.UNIT

# ═════════════════ 원본(모델 × 50 mm) ═════════════════
M_L, M_LUG, M_LINK, M_BALL = 0.45 * U, 0.2745 * U, 0.32 * U, 0.095 * U     # 팔 22.5, 팔 걸이에서 연결 막대 걸이까지 13.7, 연결 막대 16, 공 반지름 4.75
M_HX, M_SX = 0.052 * U, 0.055 * U                                           # 팔 걸이·통 핀이 축에서 떨어진 거리 2.6, 2.75
M_A0, M_A1 = 24.0, 55.0                                                     # 팔 각(느림·빠름)
M_STROKE = 0.164 * U                                                        # 슬라이드 행정 8.2
M_ADJ, M_VALVE = 0.45 * U, 0.78 * U                                         # 조절 지레 22.5, 밸브 지레 39
M_NP, M_NC = 10, 20                                                         # 구동 기어 : 굴대 기어
M_ZC = (0.275 + 0.30) * U                                                   # 굴대가 뒤판 앞면에서 28.75
M_HY = 2.34 * U                                                             # 팔 걸이 높이 117

# ═════════════════ 자리 ═════════════════
ZC = 39.2                                   # 굴대가 뒤판 앞면에서 떨어진 거리(손가락 자리 13.2 + 손가락 반지름 8 + 손잡이 반지름 18)
PEG_HOLES = ("H1", "N1", "H14", "K14")      # 받침틀을 거는 꼬치 구멍
PEG_XY = [K.hole(h) for h in PEG_HOLES]
PEG = 15
SK_BACK = K.BOARD_T + 2.0                   # 꼬치가 뒤판 뒤로 2 mm 나와요
PEG_DEPTH = PEG - SK_BACK + 1.0             # 받침틀 막힌 구멍 깊이

# ═════════════════ 팔·공·연결 막대(굴대 좌표) ═════════════════
A0, A1 = M_A0, M_A1                         # 벌어진 각: 쉴 때(공이 굴대에 닿음), 끝(미끄럼 통이 굴대 턱에 닿음)
BR = 10.8                                   # 공 반지름
REACH = 36.0                                # 다 벌어졌을 때 공 바깥 끝이 축에서 떨어진 거리(뒤판과 2 mm 넘게)
L = (REACH - BR) / math.sin(A1 * DEG)       # 걸이에서 공 가운데까지
LUG_OFF = 20.0                              # 연결 막대 걸이가 팔 줄(걸이–공)에서 바깥으로 벗어난 각
LUG_R1 = 15.5                               # 다 벌어졌을 때 연결 막대 걸이가 축에서 떨어진 거리(꼬치 끝이 뒤판 앞 60 mm 를 안 넘게)
LA = LUG_R1 / math.sin((A1 + LUG_OFF) * DEG)   # 걸이에서 연결 막대 걸이까지
LUG = (LA * math.sin(LUG_OFF * DEG), -LA * math.cos(LUG_OFF * DEG))   # 팔 좌표 (x, z)
RT, RF, RS = K.TURN_D / 2, K.FIT_D / 2, K.SKEWER_D / 2
EYE = K.TURN_D / 2 + 2.1                    # 눈(구멍 둘레 둥근 끝) 반지름
ARM_HW = 4.0                                # 팔 판 반폭
YI, TP = 6.3, 3.2                           # 팔 판 안쪽 면(굴대 가운데에서)·두께
YO = YI + TP + 0.3                          # 바깥 갈래 안쪽 면(다른 팔의 안쪽 갈래와 0.3 틈)
PAD_Y = 2.9                                 # 연결 막대 자리 안쪽 면
LK_T = 5.0                                  # 연결 막대 두께
SLOT = 3.0                                  # 공의 연결 막대 홈 반폭
GV = 0.7                                    # 공 안쪽 홈을 앞뒤로 넓힌 양(팔이 구멍 틈만큼 앞뒤로 기울어도 홈 가장자리가 굴대를 파고들지 않게)
CUT = 0.72                                  # 공 아래를 자른 자리(반지름의 배) — 평평한 면을 바닥에 놓고 뽑아요
HPIN, LPIN, SPIN = 30, 20, 15               # 걸이 꼬치, 팔–연결 막대 꼬치, 통–연결 막대 꼬치 길이

# ═════════════════ 굴대 ═════════════════
R_H = 6.0                                   # 걸이 꼬치가 가로지르는 곳·위 받침 속 굴대 반지름
R_U = 5.0                                   # 공이 쉴 때 닿는 곳
R_S = 4.0                                   # 미끄럼 통 속·아래 받침 속
TUBE = 0.2                                  # 굴대와 구멍 틈(한쪽)
Z_U = -7.5                                  # R_H 가 끝나는 높이(그 아래는 R_U)

# ═════════════════ 미끄럼 통(원점 = 연결 막대 핀 높이) ═════════════════
SB_R = R_S + TUBE                           # 구멍 반지름
SO_R = SB_R + 2.0
SX = SO_R + 0.3 + EYE                       # 핀이 축에서 떨어진 거리
S_TOP, S_BOT = 5.0, 36.0                    # 핀 위·아래로 통 길이(길어서 한쪽 연결 막대만 당기거나 조절 지레 끝을 들어도 안 끼어요)
EAR_Y0, EAR_Y1 = PAD_Y, 6.1                 # 핀 귀(양쪽)
AD_T, AD_W = 4.0, 6.0                       # 조절 지레 두께·폭
BALL_CLR = 0.6                              # 쉴 때 공과 핀 귀 사이


def rot2(p, a):
    """팔 좌표 (x, z) → 벌어진 각 a(도)의 굴대 좌표(오른팔)"""
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return p[0] * c - p[1] * s, p[0] * s + p[1] * c


BX0, BZ0 = rot2((0.0, -L), A0)
Z_P0 = BZ0 - math.sqrt((BR + EYE + BALL_CLR) ** 2 - (SX - BX0) ** 2)       # 쉴 때 통 핀 높이(공 바로 아래로 비켜요)
_l0 = rot2(LUG, A0)
LK = math.hypot(_l0[0] - SX, _l0[1] - Z_P0)                                # 연결 막대 길이(핀에서 핀)


def link_geo(a):
    """벌어진 각 a 에서 (연결 막대 위 핀 x·z, 연결 막대 기울기(라디안, 위가 바깥이면 +), 통 핀 높이)"""
    px, pz = rot2(LUG, a)
    be = math.asin((px - SX) / LK)
    return px, pz, be, pz - LK * math.cos(be)


A_R = A0 - math.degrees((math.sqrt(5.0 ** 2 - (SLOT - GV) ** 2) - math.sqrt(5.0 ** 2 - SLOT ** 2)) / (L * math.cos(A0 * DEG))) + 0.06   # 실제로 쉬는 각(넓힌 홈이 굴대에 닿음)
Z_P1 = link_geo(A1)[3]
STROKE = Z_P1 - link_geo(A_R)[3]
Z_SH = Z_P1 + S_TOP                         # 굴대 턱(통 윗면이 닿는 끝 멈춤) 높이

# ═════════════════ 베벨 기어(꼭짓점 = 두 축이 만나는 점) ═════════════════
NS, ND, MOD, FACE = 15, 45, 1.6, 12.0        # 굴대 기어·구동 기어 잇수, 모듈(뒤끝), 이 폭
RPS_, RPD = NS * MOD / 2, ND * MOD / 2      # 피치 반지름 12, 36
ADS, ADG, CLS, CLG = 0.66, 1.36, 0.30, 0.36  # 이끝 높이(굴대 기어·구동 기어)와 이뿌리 틈(모듈의 배). 구동 쪽 이끝을 길게 해 다가오며 미끄러지는 구간을 줄여요
BLS, BLG = 0.20, 0.48                       # 이를 얇게 깎은 양: 약한 작은 기어 이는 두껍게 두고 큰 기어 쪽에서 틈을 냄
RATIO = ND / NS
G_UP, G_OUT = 0.48, 0.26                    # 구동 기어를 이론 자리보다 위로·바깥으로 띄운 양(구멍 틈만큼 두 굴대가 놀아도 이가 끼지 않게)

# ═════════════════ 받침틀 위쪽(굴대 좌표 높이) ═════════════════
ZB0, ZB1 = 5.7, 15.7                        # 위 받침 팔
G_GAP = 0.3
G_HUB = 3.0                                 # 굴대 기어 밑 원판 두께
W_HEEL_S = RPS_ / math.tan(math.atan2(NS, ND)) + RPS_ * math.tan(math.atan2(NS, ND)) - (RPS_ / math.cos(math.atan2(NS, ND)) - (ADG + CLS) * MOD) * math.sin(math.atan2(NS, ND))
H_AP = ZB1 + G_GAP + G_HUB + W_HEEL_S       # 꼭짓점(구동 축) 높이

# ═════════════════ 구동 기어(로컬 w = 꼭짓점에서 오른쪽으로) ═════════════════
HR = 18.0                                   # 손잡이 구멍이 축에서 떨어진 거리
H_DEPTH = 8.0
HANDLE_SK = 25
W_BACK = 21.5                               # 기어 뒷면(오른쪽 면)
DS_R = 5.0                                  # 구동 굴대 반지름
DH_R = 7.5                                  # 받침에 기대는 어깨 반지름
BO_X1, BO_T, BO_SP = -13.5, 6.0, 36.0       # 구동 받침 판 둘: 오른 판 오른쪽 면, 두께, 판 사이 간격(가운데에서 가운데)
BO_X0 = BO_X1 - BO_SP - BO_T                # 왼 판 왼쪽 면
COT_GAP = 0.15
SH_GAP = 0.15                               # 구동 기어 어깨와 받침 사이
COT_X = BO_X0 - COT_GAP - K.SKEWER_D / 2    # 멈춤 꼬치 자리
DS_X0 = COT_X - RF - 2.4                    # 구동 굴대 왼끝
COT = 15
BO_HY = DS_R + TUBE + 3.8                   # 받침 판 반높이

# ═════════════════ 높이 쌓기(조립 y) ═════════════════
SHELF_T = 8.4                               # 아래 선반 두께
PIV_DEPTH = 6.0                             # 굴대 아래 끝이 들어가는 깊이
LEV_GAP = 3.0                               # 쉴 때 조절 지레와 밸브 지레 사이
Y_SF = K.BASE_TOP + SHELF_T                 # 아래 선반(밸브 지레) 윗면
Y_H = Y_SF + LEV_GAP + S_BOT - Z_P0         # 팔 걸이 높이
Y_P = Y_H + H_AP + G_UP                            # 구동 축 높이
Z_BOT = Y_SF - PIV_DEPTH - Y_H              # 굴대 아래 끝(굴대 좌표)

# ═════════════════ 받침틀 ═════════════════
PL_X0, PL_XR, PL_XF = -39.0, 6.2, 36.0      # 판 왼끝, 위쪽 오른끝(손가락 자리), 아래쪽 오른끝
PL_XT = -58.0                               # 위쪽(구동 받침 높이)의 왼끝
PL_T, PL_T2 = 5.0, 8.0                      # 판 두께(아래·공 높이), 위쪽과 기둥
Y_FT = 31.0                                 # 오른쪽 발 높이
PB_R, PB_T = 6.0, 10.0                       # 걸이 꼬치 둘레 돋을
SWEEP = REACH + 1.4                         # 공이 도는 자리(틈 포함)
COL_X1 = -math.sqrt(SWEEP ** 2 - (ZC - PL_T) ** 2)      # 공 높이에서 기둥 오른끝
COL_X2 = -math.sqrt(SWEEP ** 2 - (ZC - PL_T2) ** 2)
Y_B0 = Y_H - L - BR * CUT - 1.6             # 공이 도는 높이
Y_B1 = Y_H - 4.6
Y_TOP = max(Y_P + BO_HY + 1.2, max(y for _, y in PEG_XY) + 4.8)
ARM_HX = 8.5                                # 위 받침 팔 반폭
LV_HZ = 5.0                                 # 밸브 지레 반폭

FINGER_D, FINGER_LEN = 16.0, 15.0
PINCH = 13.2
PLA = 1.24
BAMBOO = 0.7
G = 9.81
HAND_N = 10.0
MUS = (0.2, 0.3, 0.5)
MU_LOCK = 0.847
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


# ═════════════════ 부품(굴대 좌표) ═════════════════
@lru_cache(None)
def spindle_local():
    """세로 굴대 + 작은 베벨 기어(한 몸)"""
    m = cyl(R_S, Z_BOT + 0.8, Z_SH + 0.1) + cone(R_S - 0.8, R_S, Z_BOT, Z_BOT + 0.81)      # 아래 끝 모서리를 깎아 구멍 바닥에 안 걸리게
    m += cyl(R_U, Z_SH, Z_U - (R_H - R_U) + 0.1)
    m += cone(R_U, R_H, Z_U - (R_H - R_U), Z_U + 0.0)
    zg = ZB1 + G_GAP
    m += cyl(R_H, Z_U - 0.01, zg + 0.1)
    m += cyl(RPS_ - add_ded(NS)[1] - 0.35, zg, zg + G_HUB + 0.1)
    m += tf(bevel_teeth(NS, ND), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, H_AP]])
    toe = 1 - FACE / math.hypot(RPS_, RPD)                                 # 좁은 끝(이 앞쪽) 비율
    rv = RPS_ / math.cos(math.atan2(NS, ND))
    rr = (rv - add_ded(NS)[1]) * math.cos(math.atan2(NS, ND)) * toe
    wt = (H_AP - zg - G_HUB) * toe
    m += cyl(rr - 0.4, H_AP - wt - 1.0, H_AP - wt + (add_ded(NS)[0] + add_ded(NS)[1]) * math.sin(math.atan2(NS, ND)) * toe)      # 좁은 끝 가운데를 이끝 높이까지 채움(바닥에 통째로 붙게)
    m -= yprism(teardrop(0.0, 0.0, RF, up=(0.0, -1.0)), -20.0, 20.0)       # 거꾸로 세워 뽑을 때 위(로컬 아래)가 뾰족
    return m


def spindle_print():
    """작은 기어의 좁은 끝을 바닥에 놓고 거꾸로 세워요"""
    return _place(tf(spindle_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]]))


@lru_cache(None)
def arm_plan():
    return unary_union([LineString([(0, 0), LUG]).buffer(EYE, 24), LineString([(0, 0), (0, -L + 2)]).buffer(ARM_HW, 24), LineString([LUG, (0, -L)]).buffer(ARM_HW, 24)])


S_SH0, S_SH1 = 11.0, 11.0 + (YO - YI)       # 바깥 갈래가 안쪽으로 옮겨 오는 자리(걸이에서 아래로)


@lru_cache(None)
def arm_local():
    """공 달린 팔(팔 좌표): 두 판 + 연결 막대 자리 + 공, 한 몸"""
    pl = arm_plan()
    m = yprism(pl, YI, YI + TP)
    prof = Polygon([(-YO, EYE + 1), (-YO, -S_SH0), (-YI, -S_SH1), (-YI, -L), (-YI - TP, -L), (-YI - TP, -S_SH1 - 0.8), (-YO - TP, -S_SH0 - 0.8), (-YO - TP, EYE + 1)])
    m += yprism(pl, -YO - TP - 1, 0.0) ^ xprism(prof, -40.0, 40.0)
    m += yprism(unary_union([circ(EYE - 0.03, *LUG), LineString([LUG, (0, -L)]).buffer(ARM_HW - 0.1, 24)]), -YI - 0.1, YI + 0.1)
    m += mf.Manifold.sphere(BR, 128).translate((0, 0, -L)) ^ bx(-40, 40, -40, 40, -L - BR * CUT, 0.0)
    sweep = [LineString([LUG, rot2((SX, link_geo(a)[3]), -a)]).buffer(LK_HW + 0.6, 24) for a in np.linspace(A0, A1 + 1.0, 12)]
    slot = unary_union(sweep + [circ(EYE + 0.5, *LUG)])
    a_ = -A0 * DEG                                                             # 연결 막대 홈과 굴대 홈 사이에 남는 얇은 막은 없앰(2.3 mm 보다 얇은 곳)
    face = [(R_U * math.cos(a_) - z * math.sin(a_), R_U * math.sin(a_) + z * math.cos(a_)) for z in (60.0, -200.0)]
    ball = Point(0, -L).buffer(BR, 64).union(LineString([LUG, (0, -L)]).buffer(ARM_HW - 0.1, 24)).intersection(Polygon(face + [(face[1][0] + 100, face[1][1]), (face[0][0] + 100, face[0][1])]))
    web = ball.difference(slot)
    thin = web.difference(web.buffer(-1.15, join_style=2).buffer(1.15, join_style=2)).intersection(box(-60, -L, 60, 60))
    m -= yprism(slot.union(thin.buffer(0.15)), -SLOT, SLOT)
    m -= yprism(teardrop(LUG[0], LUG[1], RF, top=0.1), -20.0, 20.0)
    m -= yprism(circ(RT, n=64), -20.0, 20.0)      # 뾰족한 위쪽이면 꼬치가 두 빗면에 끼어 마찰이 1.4배가 돼서 둥글게
    ch = K.prism(unary_union([circ(R_U, 0.0, q, 128) for q in (-GV, GV)]).convex_hull, -200.0, 60.0) + bx(-60.0, 0.3, -30.0, 30.0, -200.0, 0.0 - 12.0)      # 쉴 때 굴대가 닿는 홈, 축을 넘어가는 살은 자름
    m -= tilt_y(ch, -A0)
    return m


LK_HW = 3.2                                 # 연결 막대 가운데 반폭


def arm_print():
    return _place(arm_local())


@lru_cache(None)
def link_plan():
    p = unary_union([circ(EYE), circ(EYE, 0.0, -LK), box(-LK_HW, -LK, LK_HW, 0.0)])
    return p.difference(circ(RT)).difference(circ(RT, 0.0, -LK))


def link_local():
    """연결 막대(위 핀이 원점, 아래로 LK)"""
    return yprism(link_plan(), -LK_T / 2, LK_T / 2)


def link_print():
    return _place(K.prism(link_plan(), 0.0, LK_T))


@lru_cache(None)
def sleeve_local():
    """미끄럼 통 + 핀 귀 넷 + 조절 지레(한 몸, 원점 = 핀 높이)"""
    m = cyl(SO_R, -S_BOT, S_TOP)
    ear = unary_union([circ(EYE, SX, 0.0), Polygon([(SX, EYE), (0, EYE), (0, -EYE - SX), (SO_R - 1.0, -EYE - SX + SO_R - 1.0 - 3.4), (SX + EYE * math.sqrt(0.5), -EYE * math.sqrt(0.5))])])
    for sx in (1, -1):
        e = ear if sx > 0 else affinity.scale(ear, -1, 1, origin=(0, 0))
        for y0, y1 in ((EAR_Y0, EAR_Y1), (-EAR_Y1, -EAR_Y0)):
            m += yprism(e, y0, y1)
        m -= yprism(teardrop(sx * SX, 0.0, RF, top=0.1), -20.0, 20.0)
    m += K.prism(LineString([(0, 0), (-M_ADJ + AD_W / 2, 0)]).buffer(AD_W / 2, 32), -S_BOT, -S_BOT + AD_T)
    zb, zt, w = -S_BOT + AD_T + 3.0, -EYE - SX - 1.0, 3.2              # 가운데를 창으로 비워 가볍게(위아래 끝에서만 굴대에 닿아요)
    win = Polygon([(-w, zb), (w, zb), (w, zt - w), (0.0, zt), (-w, zt - w)])
    m -= xprism(win, -20.0, 20.0)
    return m - cyl(SB_R, -60.0, 60.0)


def sleeve_print():
    return _place(sleeve_local())


def driver_map(m, phi=0.0):
    """구동 기어 로컬(축 +w) → 조립. phi = 오른쪽에서 보아 시계 반대로 돈 각"""
    if phi:
        m = m.rotate((0, 0, phi))
    return tf(m, [[0, 0, 1, 0], [0, 1, 0, Y_P], [-1, 0, 0, ZC]])


W_HOLE = W_BACK - H_DEPTH                   # 손잡이 구멍 바닥


@lru_cache(None)
def driver_local():
    """구동 베벨 기어 + 굴대(한 몸). 손잡이 구멍은 뒷면에서"""
    t = bevel_teeth(ND, NS).translate((0, 0, G_OUT))
    dl = math.atan2(ND, NS)
    rv = RPD / math.cos(dl)
    r_root = (rv - add_ded(ND)[1]) * math.cos(dl)
    w_root = G_OUT + RPD / math.tan(dl) + RPD * math.tan(dl) - (rv - add_ded(ND)[1]) * math.sin(dl)
    m = t + cyl(r_root, w_root - 0.2, w_root + 1.6, n=128)
    m += cone(r_root, r_root - (W_BACK - w_root - 1.5), w_root + 1.5, W_BACK, n=128)
    m += cyl(HR + RF + 2.4, w_root + 1.0, W_BACK, n=128) ^ yp_sector()
    # 속을 비워 가볍게: 뒷면에서 45도로 넓어졌다가 다시 45도로 좁아지는 빈자리(서포트 없이 뽑혀요). 살 셋은 남기고, 손잡이 기둥은 살 하나에 얹음
    wm = w_root + RIM_T
    r_b = r_root - (W_BACK - w_root - 1.5) - RIM_T
    r_m = r_b + (W_BACK - wm)
    hol = cone(r_m, r_b, wm, W_BACK + 0.01, 128) + cone(r_m - 15.0 - TOE_E, r_m - TOE_E, wm - 15.0, wm, 128)
    hol += cyl(R_WIN1, -1.0, wm, n=128) - cyl(60.0, wm - (r_m - TOE_E - R_WIN1), 60.0)
    keep = unary_union([circ(DH_R + 1.0)] + [affinity.rotate(box(0, -3.0, 60, 3.0), d, origin=(0, 0)) for d in (0, 120, 240)] + [circ(RF + 2.6, HR, 0.0)])
    m -= hol - K.prism(keep, -5.0, 60.0)
    m += cyl(DH_R, BO_X1 + SH_GAP, w_root + 1.0)
    m += cyl(DS_R, DS_X0, BO_X1 + 0.5)
    m -= cyl(RF, W_HOLE, W_BACK + 1.0, HR, 0.0, 48)
    m -= yprism(teardrop(0.0, COT_X, RF, up=(0.0, -1.0)), -20.0, 20.0)
    return m


R_WIN1 = 18.0                               # 이 쪽 창 반지름
TOE_E = 2.0                                 # 이 안쪽 끝 밑의 살을 두껍게 하려고 빈자리를 안쪽으로 물린 양
RIM_T = 2.9                                 # 빈자리 둘레 살(가로로)


def yp_sector():
    """손잡이 구멍 둘레 살"""
    return cyl(RF + 2.4, -5.0, W_BACK, HR, 0.0)


def driver_print():
    """기어 뒷면(손잡이 구멍 쪽)을 바닥에"""
    return _place(tf(driver_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]]))


def handle_local():
    return cyl(RS, W_HOLE, W_HOLE + HANDLE_SK, HR, 0.0, 32)


def cotter_local():
    return tf(cyl(RS, -COT / 2, COT / 2, n=32), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, COT_X]])


def ypin(half, x, z):
    """굴대 좌표 y 방향 꼬치"""
    return tf(cyl(RS, -half, half, n=32), [[1, 0, 0, x], [0, 0, 1, 0], [0, -1, 0, z]])


# ═════════════════ 받침틀(조립 좌표, 한 몸) ═════════════════
def shelf_plan():
    """아래 선반 = 밸브 지레(위에서 본 x, z): 굴대 아래 끝을 잡는 눈과 왼쪽으로 뻗은 지레(끝에 홈), 뒤판까지 버팀"""
    lev = unary_union([box(-M_VALVE, ZC - LV_HZ, 0.0, ZC + LV_HZ), circ(9.0, 0.0, ZC), box(-9.0, 0.0, 9.0, ZC)])
    wall = box(PL_X0, 0.0, -8.0, ZC - LV_HZ + 0.1)
    h = 13.0
    cx = (PL_X0 + -8.0) / 2
    win = Polygon([(cx - h, PL_T2 + 3), (cx + h, PL_T2 + 3), (cx + h, ZC - LV_HZ - 2.4 - h), (cx, ZC - LV_HZ - 2.4), (cx - h, ZC - LV_HZ - 2.4 - h)])
    sx = -M_VALVE + 7.5
    slot = Polygon([(sx - 4, ZC - 3), (sx + 4, ZC - 3), (sx + 4, ZC - 1), (sx + 0.8, ZC + 2.2), (sx - 0.8, ZC + 2.2), (sx - 4, ZC - 1)])
    return unary_union([lev, wall]).difference(win).difference(slot)


def back_plan():
    """뒤판에 대는 판(앞에서 본 x, y)"""
    return unary_union([box(PL_X0, K.BASE_TOP, PL_XF, Y_FT), box(PL_X0, K.BASE_TOP, COL_X1, Y_TOP), box(PL_X0, Y_B1, PL_XR, Y_TOP), box(PL_XT, Y_P - BO_HY - 2.0, PL_XR, Y_TOP)])


@lru_cache(None)
def frame_solid():
    bp = back_plan()
    m = K.prism(bp, 0.0, PL_T)
    m += K.prism(bp.intersection(unary_union([box(-100, Y_FT, COL_X2, Y_TOP), box(-100, Y_B1, 100, Y_TOP)])), 0.0, PL_T2)
    for x, y in PEG_XY:
        m += cyl(PB_R, 0.0, PB_T, x, y)
    m += yprism(shelf_plan(), K.BASE_TOP, Y_SF)
    zf = ZC + R_H + TUBE + 6.5
    m += bx(-ARM_HX, ARM_HX, Y_H + ZB0, Y_H + ZB1, 0.0, zf)
    for x0 in (BO_X0, BO_X1 - BO_T):
        m += bx(x0, x0 + BO_T, Y_P - BO_HY, Y_P + BO_HY, 0.0, ZC + DS_R + TUBE + 6.5)
    m += bx(BO_X0 + 1.0, BO_X1 - 1.0, Y_P - BO_HY, Y_P - BO_HY + 4.0, 0.0, ZC + DS_R + TUBE + 6.5)       # 두 판을 잇는 아래 판(비틀리지 않게)
    m -= yprism(teardrop(0.0, ZC, SB_R), Y_SF - PIV_DEPTH, Y_SF + 1.0)
    m -= yprism(teardrop(0.0, ZC, R_H + TUBE), Y_H + ZB0 - 1.0, Y_H + ZB1 + 1.0)
    m -= xprism(teardrop(Y_P, ZC, DS_R + TUBE), BO_X0 - 1.0, BO_X1 + 1.0)
    for x, y in PEG_XY:
        m -= cyl(RF, -1.0, PEG_DEPTH, x, y, 48)
    return m


def frame_print():
    return _place(frame_solid())


def pegs():
    return [cyl(RS, -SK_BACK, -SK_BACK + PEG, x, y, 32) for x, y in PEG_XY]


# ═════════════════ 한 자세의 입체 ═════════════════
PH0 = (-90.0 * ND / 360.0 - 0.5) % 1.0 * 360.0 / ND                            # 구동 기어 이가 굴대 기어 이골에 오게 하는 각


def link_solid(a):
    px, pz, be, _ = link_geo(a)
    return tilt_y(link_local(), -math.degrees(be)).translate((px, 0, pz))


def rotor(a):
    """굴대와 함께 도는 것(굴대 좌표, 도는 각 0)"""
    px, pz, _, zs = link_geo(a)
    arm, lk = tilt_y(arm_local(), a), link_solid(a)
    d = {"굴대": spindle_local(), "걸이 꼬치": ypin(HPIN / 2, 0, 0), "미끄럼 통": sleeve_local().translate((0, 0, zs))}
    for nm, q in (("오른", 0.0), ("왼", 180.0)):
        d[f"{nm}팔"] = arm.rotate((0, 0, q))
        d[f"{nm} 연결 막대"] = lk.rotate((0, 0, q))
        d[f"{nm} 위 핀 꼬치"] = ypin(LPIN / 2, px, pz).rotate((0, 0, q))
        d[f"{nm} 아래 핀 꼬치"] = ypin(SPIN / 2, SX, zs).rotate((0, 0, q))
    return d


def driver_group(phi, dx=0.0):
    return {"구동 기어": driver_map(driver_local(), phi).translate((dx, 0, 0)), "손잡이 꼬치": driver_map(handle_local(), phi).translate((dx, 0, 0)),
            "멈춤 꼬치": driver_map(cotter_local(), phi).translate((dx, 0, 0))}


def pose(psi, a, dphi=0.0):
    """psi = 굴대가 돈 각(위에서 보아 시계 반대), a = 팔이 벌어진 각"""
    d = {k: to_asm(m, psi) for k, m in rotor(a).items()}
    d.update(driver_group(psi / RATIO + PH0 + dphi))
    return d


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


PARTS = [
    dict(file="161-frame.stl", label="받침틀(뒤판에 대는 판 + 위 받침 + 구동 받침 + 아래 선반과 밸브 지레, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 대는 넓은 면을 출력판에 놓고 받침들이 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="161-spindle.stl", label="굴대 + 작은 베벨 기어(한 몸)", count=1, make=spindle_print,
         pose="작은 기어의 좁은 끝을 출력판에 놓고 거꾸로 세워 뽑아요(서포트 없이 뽑혀요. 길고 가늘어서 바닥 둘레 얇은 테두리(브림)를 꼭 켜요). 속은 100퍼센트로 채워요"),
    dict(file="161-driver.stl", label="큰 베벨 기어 + 구동 굴대(한 몸, 손잡이 구멍 있음)", count=1, make=driver_print,
         pose="손잡이 구멍이 있는 뒷면을 출력판에 놓고 이와 굴대가 위로 서게 뽑아요(서포트 없이 뽑혀요). 속은 100퍼센트로 채워요"),
    dict(file="161-slide.stl", label="미끄럼 통 + 조절 지레(한 몸)", count=1, make=sleeve_print,
         pose="지레가 있는 아래 면을 출력판에 놓고 세워 뽑아요(서포트 없이 뽑혀요). 속은 100퍼센트로 채워요"),
    dict(file="161-arm.stl", label="공 달린 팔(두 갈래 팔 + 공, 한 몸)", count=2, make=arm_print,
         pose="공의 평평한 면을 출력판에 놓고 두 갈래가 위로 서게 뽑아요(서포트 없이 뽑혀요). 공이 무거워야 하니 속은 꼭 100퍼센트로 채워요"),
    dict(file="161-link.stl", label="연결 막대(구멍 둘)", count=2, make=link_print,
         pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요). 속은 100퍼센트로 채워요"),
]
SKEWERS = [
    dict(len=PEG, count=4, use="받침틀을 뒤판에 거는 꼬치", at=list(PEG_HOLES)),
    dict(len=SPIN, count=3, use="미끄럼 통과 연결 막대를 잇는 핀 2개, 구동 굴대가 안 빠지게 막는 멈춤 꼬치 1개", at=[]),
    dict(len=LPIN, count=2, use="팔과 연결 막대를 잇는 핀", at=[]),
    dict(len=HPIN, count=1, use="걸이 꼬치(두 팔을 굴대에 거는 핀)", at=[]),
    dict(len=HANDLE_SK, count=1, use="손잡이(큰 기어 뒷면 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 무게와 힘(위치 하나 = 팔 각) ═════════════════
SKIN, INFILL_LIGHT = 0.8, 0.15              # 속을 덜 채웠을 때: 벽 0.8 mm + 속 15 퍼센트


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
def arm_moments(fill=1.0):
    """팔 하나(핀 포함, 팔 좌표): 무게 g, 무게중심 (x, z), 제곱 모멘트 ∫x², ∫xz, ∫z², ∫y² (g·mm²)"""
    m = arm_local()
    tm = K.to_mesh(m)
    ms = _mass(m, fill)
    c = tm.center_mass
    In = np.array(tm.moment_inertia) / abs(tm.volume) * ms
    tr = np.trace(In) / 2
    S = tr * np.eye(3) - In + ms * np.outer(c, c)
    p = _sk_g(LPIN)
    M = ms + p
    return (M, (ms * c[0] + p * LUG[0]) / M, (ms * c[2] + p * LUG[1]) / M,
            S[0, 0] + p * LUG[0] ** 2, S[0, 2] + p * LUG[0] * LUG[1], S[2, 2] + p * LUG[1] ** 2, S[1, 1] + p * LPIN ** 2 / 12)


@lru_cache(None)
def slide_mass():
    """미끄럼 통(핀 둘 포함) g, 무게중심 x(조절 지레 쪽 −)"""
    m = sleeve_local()
    g_ = _mass(m)
    return g_ + 2 * _sk_g(SPIN), float(K.to_mesh(m).center_mass[0]) * g_ / (g_ + 2 * _sk_g(SPIN))


@lru_cache(None)
def link_mass():
    return _mass(link_local())


def _d(f, a, h=0.02):
    return (f(a + h) - f(a - h)) / (2 * h * DEG)


def heights_work(a, fill=1.0):
    """팔이 dA(라디안) 더 벌어질 때 무게를 들어 올리는 일 ÷ dA (mN·mm)"""
    M, cx, cz = arm_moments(fill)[:3]
    ms, ml = slide_mass()[0], link_mass()
    return G * (2 * M * _d(lambda q: rot2((cx, cz), q)[1], a) + 2 * ml * _d(lambda q: (link_geo(q)[1] + link_geo(q)[3]) / 2, a) + ms * _d(lambda q: link_geo(q)[3], a))


def jz(a, fill=1.0):
    """세로축 둘레 관성(벌어지는 데 따라 바뀌는 부분, g·mm²)"""
    M, cx, cz, sxx, sxz, szz, syy = arm_moments(fill)
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    px, _, be, _ = link_geo(a)
    xm = (px + SX) / 2
    return 2 * (c * c * sxx - 2 * c * s * sxz + s * s * szz + syy) + 2 * link_mass() * (xm * xm + (px - SX) ** 2 / 12)


def rho_f(mu, r=None):
    """마찰 원 반지름: 구멍 반지름 × sin(마찰각)"""
    return (RT if r is None else r) * mu / math.sqrt(1 + mu * mu)


def friction(a, mu, w2=0.0, fill=1.0):
    """모든 닿는 곳의 마찰이 막는 힘(÷ dA, mN·mm): 걸이 꼬치·연결 막대 양 끝 핀·통과 굴대(지레가 한쪽에 달려 기우는 힘 포함). w2 = (1초에 도는 라디안)²"""
    M, cx, cz = arm_moments(fill)[:3]
    ms, xs = slide_mass()
    ml = link_mass()
    be = link_geo(a)[2]
    t = ms * G / 2 / math.cos(be)                                    # 연결 막대 하나가 당기는 힘(mN)
    t2 = t + ml * G
    cen = (M * rot2((cx, cz), a)[0] + ml * SX) * w2 * 1e-3
    hx, hz = cen - t2 * math.sin(be), M * G + t2 * math.cos(be)
    db = _d(lambda q: link_geo(q)[2], a)
    pin = 2 * rho_f(mu) * (math.hypot(hx, hz) + t2 * abs(1 + db) + t * abs(db))
    hh = S_TOP + S_BOT
    side = 2 * ms * G * abs(xs) / hh + ms * abs(xs) * w2 * 1e-3
    return pin + mu * side * abs(_d(lambda q: link_geo(q)[3], a))


A_LIST = [A_R + (A1 - A_R) * k / 31 for k in range(32)]


@lru_cache(None)
def return_margin(mu, fill=1.0):
    """굴대가 멈췄을 때 무게로 오므라드는 여유(무게가 하는 일 ÷ 마찰이 먹는 일)의 가장 작은 값과 그 각"""
    return min((heights_work(a, fill) / friction(a, mu, 0.0, fill), a) for a in A_LIST)


@lru_cache(None)
def return_lock(fill=1.0):
    lo, hi = 0.1, 20.0
    for _ in range(50):
        m = (lo + hi) / 2
        if return_margin(m, fill)[0] > 1:
            lo = m
        else:
            hi = m
    return lo


@lru_cache(None)
def rps_at(a, mu, sg, fill=1.0):
    """팔 각 a 에서 더 벌어지기 시작(sg = +1)·오므라들기 시작(−1)하는 굴대 빠르기(1초에 바퀴)"""
    w2 = 500.0
    for _ in range(60):
        w2 = (heights_work(a, fill) + sg * friction(a, mu, w2, fill)) / (0.5 * _d(lambda q: jz(q, fill), a) * 1e-3)
    return math.sqrt(max(w2, 0.0)) / (2 * math.pi)


# ── 끼임(잠기기 시작하는 마찰 계수) ──
def slide_net(mu, ex, be):
    """통의 한 점(축에서 ex)을 기울기 be 인 힘 1 로 위로 당길 때(반대쪽은 아무 도움 없음) 위로 남는 힘. 통 위아래 끝 두 곳이 굴대에 닿고 모두 같은 마찰"""
    hh = S_TOP + S_BOT
    r = rho_f(mu)
    best = 9.0
    for rr in (r, -r):
        # 두 닿는 힘 n1(위)·n2(아래): n2 − n1 = sin, 돌림 평형
        sb, cb = math.sin(be), math.cos(be)
        n1 = (cb * ex + rr + mu * R_S * sb - S_BOT * sb) / hh
        n2 = n1 + sb
        best = min(best, cb - mu * (abs(n1) + abs(n2)))
    return best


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
    """한쪽 공만 손으로 벌릴 때(힘이 벌리는 방향에서 도는 방향으로 th 도 치우침, 반대쪽 공은 도움 없음): 통까지 전해져 위로 남는 힘. 0 이하면 잠김"""
    F1, F2 = math.cos(th * DEG), math.sin(th * DEG)
    px, pz, be, _ = link_geo(a)
    arm_ = px * math.cos(be) - pz * math.sin(be)                       # 걸이에서 연결 막대 줄까지 거리
    r = rho_f(mu)
    span = YI + YO + TP                                                # 두 갈래 가운데 사이
    lose = r * F1 + mu * F2 * (R_H + RT) / 2 + 2 * r * F2 * L / span   # 걸이 둘레·갈래 옆면·비틀려 생긴 짝힘
    t = (F1 * L - lose) / (arm_ + 3 * r)
    return t * slide_net(mu, SX, be) if t > 0 else -1.0


@lru_cache(None)
def locks():
    aa = A_LIST[::3] + [A1]
    out = {"한쪽 공만 바깥으로 벌림": _lock(lambda m: min(ball_net(m, a, 0.0) for a in aa)),
           "한쪽 공을 45도 비스듬히(도는 쪽으로) 벌림": _lock(lambda m: min(ball_net(m, a, 45.0) for a in aa)),
           "연결 막대 하나만 통을 당김": _lock(lambda m: min(slide_net(m, SX, link_geo(a)[2]) for a in aa)),
           "조절 지레 끝을 손으로 들어 올림": _lock(lambda m: slide_net(m, M_ADJ, 0.0))}
    for nm, d in (("손잡이를 도는 쪽으로 밂", (1.0, 0.0, 0.0)), ("손잡이를 45도 비스듬히(안팎으로) 밂", (0.707, 0.707, 0.0)), ("손잡이를 45도 비스듬히(축 방향으로) 밂", (0.707, 0.0, 0.707))):
        out[nm] = _lock(lambda m: crank_net(m, *d))
    out["작은 기어가 굴대를 돌림"] = _lock(spindle_net)
    return out


def crank_net(mu, ft, fr, fa):
    """손잡이를 힘 (도는 쪽 ft, 축에서 바깥쪽 fr, 축 방향 fa)로 밀 때 받침 두 곳과 어깨의 마찰을 빼고 남는 돌림힘. 힘은 손가락 가운데에"""
    a = W_BACK + HANDLE_SK - H_DEPTH - FINGER_LEN / 2 - (BO_X1 - BO_T / 2)
    p, q = a / BO_SP, HR / BO_SP * fa
    r1 = math.hypot(ft * (1 + p), fr * (1 + p) + q)                    # 오른 받침
    r2 = math.hypot(ft * p, fr * p + q)                                # 왼 받침
    return ft * HR - rho_f(mu, DS_R + TUBE) * (r1 + r2) - mu * fa * (DH_R + DS_R) / 2


def mesh_shift():
    """구멍 틈만큼 두 기어가 가장 멀어졌을 때 이 사이가 벌어진 양(피치 원뿔에 수직으로)"""
    ds = math.atan2(NS, ND)
    x = (W_BACK - (BO_X0 + BO_X1) / 2) * math.tan(TILT_D * DEG)
    return (G_OUT + COT_GAP + TUBE) * math.cos(ds) + (G_UP + TUBE / 2 + x / 2) * math.sin(ds)


def spindle_net(mu):
    """구동 기어 이가 굴대 기어 이를 밀 때 굴대에 남는 돌림힘(이를 누르는 힘 1). 이 하나가 혼자 힘을 받기 시작하는, 가장 안쪽으로 미끄러지는 자리에서 봄(이 폭 가운데, 뒷원뿔에 편 평기어).
    이의 미끄럼 마찰이 바꾼 힘의 방향, 베벨 기어라 생기는 축 방향 힘(굴대를 아래로 누름 → 선반 구멍 바닥 마찰), 받침 두 곳(위 받침 윗모서리·아래 구멍 가운데)의 마찰이 모두 같은 계수"""
    ds = math.atan2(NS, ND)
    k = tooth(NS, ND)[2] / RPS_
    rs, rd = RPS_ * k / math.cos(ds), RPD * k / math.sin(ds)
    c20 = math.cos(20 * DEG)
    bs, bd = rs * c20, rd * c20
    aw = math.acos((bs + bd) / (rs + rd + mesh_shift()))
    tot = (rs + rd + mesh_shift()) * math.sin(aw)
    tip_s = math.sqrt((rs + add_ded(NS)[0] * k) ** 2 - bs ** 2)
    tip_d = min(tot, math.sqrt((rd + add_ded(ND)[0] * k) ** 2 - bd ** 2))
    zg, zu, zl = H_AP - RPD * k, ZB1, Z_BOT + PIV_DEPTH / 2
    worst = 99.0
    for rho in (min(tip_s, tot - tip_d + math.pi * MOD * k * c20), tot - tip_d):      # 물리기 시작하는 쪽(미끄럼이 거스름)·끝나는 쪽(미끄럼 마찰이 도와주는 몫은 안 넣음)
        t = (bs - mu * rho if rho > bs * math.tan(aw) else bs) * math.cos(ds)                   # 뒷원뿔에 편 돌림힘 → 굴대 축 둘레
        for q in (mu, -mu):
            ft, fs = math.cos(aw) + q * math.sin(aw), math.sin(aw) - q * math.cos(aw)
            fr, fa, r = fs * math.cos(ds), fs * math.sin(ds), RPS_ * k
            up = math.hypot(ft * (zg - zl), fr * (zg - zl) - fa * r) / (zu - zl)
            dn = math.hypot(ft * (zg - zu), fr * (zg - zu) - fa * r) / (zu - zl)
            worst = min(worst, t - rho_f(mu, R_H + TUBE) * up - rho_f(mu, R_S + TUBE) * dn - mu * abs(fa) * (R_S - 0.8) * 2 / 3)
    return worst


# ── 시간 흉내: 손잡이 빠르기를 따라 굴대가 돌 때 팔 각 ──
def inertia_a(a, fill=1.0):
    M, cx, cz, sxx, sxz, szz, syy = arm_moments(fill)
    dz = _d(lambda q: link_geo(q)[3], a)
    return 2 * (sxx + szz) + slide_mass()[0] * dz * dz + 2 * link_mass() * (LA * LA)


@lru_cache(None)
def time_sim(prof, mu, fill=1.0, t_end=3.0, dt=2e-4):
    """prof: ((시각, 손잡이 1초 바퀴 수), …) 를 곧게 이은 빠르기. 돌려줌: [(시각, 손잡이 빠르기, 팔 각)], 위 멈춤·아래 멈춤에 부딪히는 가장 큰 운동 에너지(밀리줄)"""
    ts, vs = [p[0] for p in prof], [p[1] for p in prof]
    ga = np.linspace(A_R, A1, 60)
    tw = np.array([heights_work(a, fill) for a in ga])
    tj = np.array([0.5 * _d(lambda q: jz(q, fill), a) * 1e-3 for a in ga])
    f0 = np.array([friction(a, mu, 0.0, fill) for a in ga])
    f1 = np.array([(friction(a, mu, 900.0, fill) - friction(a, mu, 0.0, fill)) / 900.0 for a in ga])
    ti = np.array([inertia_a(a, fill) for a in ga])
    a, v, out, e_up, e_dn = A_R, 0.0, [], 0.0, 0.0
    n = int(t_end / dt)
    for i in range(n):
        t = i * dt
        cr = float(np.interp(t, ts, vs))
        w2 = (cr * RATIO * 2 * math.pi) ** 2
        k = min(58.0, max(0.0, (a - A_R) / (A1 - A_R) * 59.0))
        j = int(k)
        q = k - j
        gt = lambda arr: arr[j] * (1 - q) + arr[j + 1] * q  # noqa: E731
        drive, fr = gt(tj) * w2 - gt(tw), gt(f0) + max(0.0, gt(f1)) * w2
        if abs(v) < 1e-3 and abs(drive) <= fr:
            v = 0.0
        else:
            s = math.copysign(1.0, v) if abs(v) >= 1e-3 else math.copysign(1.0, drive)
            v += (drive - s * fr) * 1e3 / gt(ti) * dt                  # mN·mm ÷ g·mm² = 1000/s²
        a += v * dt / DEG
        if a >= A1:
            e_up = max(e_up, 0.5 * gt(ti) * v * v * 1e-6)
            a, v = A1, 0.0
        if a <= A_R:
            e_dn = max(e_dn, 0.5 * gt(ti) * v * v * 1e-6)
            a, v = A_R, 0.0
        if i % 100 == 0:
            out.append((t, cr, a))
    return out, e_up, e_dn


# ═════════════════ 입체로 재는 것 ═════════════════
CLR = 0.03                                  # 끝 멈춤에서 입체를 잴 때 닿은 자리에서 물러난 각(도)


@lru_cache(None)
def overlap_scan():
    """한 바퀴 15도마다, 팔 각 넷: 움직이는 부품끼리와 고정 부품까지 모든 쌍의 겹침"""
    st = statics()
    worst, n = (0.0, ""), 0
    for a in (A_R + CLR, 34.0, 45.0, A1 - CLR):
        rt = rotor(a)
        nm = list(rt)
        for i, x in enumerate(nm):
            for y in nm[i + 1:]:
                v = ovl(rt[x], rt[y])
                n += 1
                if v > worst[0]:
                    worst = (v, f"{x}와 {y}, 팔 {a:.0f}도")
        for psi in range(0, 360, 15):
            mv = {k: to_asm(m, psi) for k, m in rt.items()}
            dg = driver_group(psi / RATIO + PH0)
            prs = [(x, m, y, o) for x, m in mv.items() for y, o in list(st.items()) + list(dg.items())] + [(x, m, y, o) for x, m in dg.items() for y, o in st.items()]
            for x, m, y, o in prs:
                v = ovl(m, o)
                n += 1
                if v > worst[0]:
                    worst = (v, f"{x}와 {y}, 굴대 {psi}도")
    return worst, n


@lru_cache(None)
def mesh_window(dx=0.0, sx=0.0, sz=0.0, up=0.0, tilt=(0.0, 0.0), psis=(0.0, 7.5, 15.0, 22.5)):
    """두 기어 입체가 겹치지 않는 구동 기어 각의 범위(도) = 헛도는 양. dx 구동 기어가 오른쪽으로 놀음, (sx, sz) 굴대가 옆으로 놀음, up 굴대가 들림, tilt 구동 굴대 기욺(도, 위아래·앞뒤)"""
    out = []
    xm = (BO_X0 + BO_X1) / 2
    drv = tf(driver_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])
    for psi in psis:
        s = to_asm(spindle_local(), psi, up).translate((sx, 0, sz))

        def hit(o):
            m = drv.rotate((psi / RATIO + PH0 + o, 0, 0)).translate((-xm, 0, 0)).rotate((0, tilt[1], tilt[0])).translate((xm + dx, Y_P, ZC))
            return ovl(s, m) > 1e-3
        free = [o for o in np.arange(-2.4, 2.41, 0.2) if not hit(o)]
        if not free:
            return -1.0, 0.0
        lo, hi = free[0], free[-1]
        for sg in (-1, 1):
            a, b = (lo, lo - 0.2) if sg < 0 else (hi, hi + 0.2)
            for _ in range(6):
                m_ = (a + b) / 2
                if hit(m_):
                    b = m_
                else:
                    a = m_
            if sg < 0:
                lo = a
            else:
                hi = a
        out.append(hi - lo)
    return min(out), max(out)


TILT_D = math.degrees(2 * TUBE / (BO_X1 - BO_X0))          # 구동 굴대가 받침 구멍 틈만큼 기우는 각
TILT_S = math.degrees(2 * TUBE / (ZB1 - Z_BOT))
TILT_P = math.degrees(2 * TUBE / (S_TOP + S_BOT))
TILT_A = math.degrees((K.TURN_D - K.SKEWER_D) / (YI + YO + 2 * TP))


@lru_cache(None)
def mesh_play():
    """구멍 틈만큼 두 기어가 놀 때(굴대는 무게로 바닥에 앉음) 이가 끼지 않고 남는 헛도는 양"""
    o = {"제자리": mesh_window()}
    for dx, nx in ((-SH_GAP, "왼"), (COT_GAP, "오른")):
        for sx, sz in ((TUBE, 0), (-TUBE, 0), (0, TUBE), (0, -TUBE)):
            for tl in ((0, 0), (TILT_D, 0), (-TILT_D, 0), (0, TILT_D), (0, -TILT_D)):
                o[f"구동 {nx}쪽, 굴대 ({sx:g}, {sz:g}), 기욺 ({tl[0]:.1f}, {tl[1]:.1f})"] = mesh_window(dx, sx, sz, 0.0, tl, (0.0, 15.0))
    return o


def solid_slide(a, lim=2.0):
    """팔이 a 도일 때 두 핀이 연결 막대 구멍 안에 있을 수 있는 통 높이 범위(입체로): 연결 막대를 위 핀에 매단 채 아래위로 놀게 하며 겹침을 봄"""
    px, pz, be, zs = link_geo(a)
    top = ypin(LPIN / 2, px, pz)
    r = []
    for sg in (1, -1):
        d = 0.0
        for k in range(1, 81):
            q = sg * 0.02 * k
            dl = (q / 2 * math.sin(be), 0.0, q / 2 * math.cos(be))        # 연결 막대는 그 절반만큼 따라 놂
            lk = tilt_y(link_local(), -math.degrees(be)).translate((px + dl[0], 0, pz + dl[2]))
            if ovl(lk, top) > 1e-3 or ovl(lk, ypin(SPIN / 2, SX, zs + q)) > 1e-3:
                break
            d = q
        r.append(zs + d)
    return r[1], r[0]


def solid_stop(up=True):
    """팔 각을 조금씩 바꾸며 입체가 처음 닿는 각(끝 멈춤 / 쉬는 자리)"""
    sp = spindle_local()
    if up:
        f = lambda a: ovl(sleeve_local().translate((0, 0, link_geo(a)[3])), sp) > 1e-3
        lo, hi = A1 - 3, A1 + 3
    else:
        f = lambda a: ovl(tilt_y(arm_local(), 2 * A0 - a), sp) > 1e-3
        lo, hi = A0 - 3, A0 + 3
    for _ in range(16):
        m = (lo + hi) / 2
        if f(m):
            hi = m
        else:
            lo = m
    return lo if up else 2 * A0 - lo


def rot_about(m, c, rx=0.0, ry=0.0, rz=0.0):
    return m.translate((-c[0], -c[1], -c[2])).rotate((rx, ry, rz)).translate(c)


@lru_cache(None)
def tilt_scan():
    """구멍 틈만큼 기운 굴대·미끄럼 통·팔·연결 막대가 다른 부품을 파고들지 않는지(기울기 중심 = 그 구멍 가운데)"""
    st = statics()
    worst, n = (0.0, ""), 0

    def see(x, m, y, o):
        nonlocal worst, n
        v = ovl(m, o)
        n += 1
        if v > worst[0]:
            worst = (v, f"{x}와 {y}")
    for a in (A0 + CLR, 40.0, A1 - CLR):
        r = rotor(a)
        zs = link_geo(a)[3]
        low = R_U * math.sin(TILT_P * DEG) if a > 50 else 0.0                   # 끝 멈춤: 기울면 윗면 한쪽이 턱에 먼저 닿아 그만큼 낮은 데서 멈춤
        for ax in (0, 1):
            for sg in (1, -1):
                sl = rot_about(r["미끄럼 통"], (0, 0, zs + (S_TOP - S_BOT) / 2), **{"rx" if ax else "ry": sg * TILT_P * 0.98}).translate((0, 0, -low))
                for k in ("굴대", "오른팔", "왼팔"):
                    see("기운 미끄럼 통", sl, k, r[k])
                ar = rot_about(r["오른팔"], (0, 0, 0), **{"rx" if ax else "rz": sg * TILT_A * 0.98})
                for k in ("굴대", "왼팔", "미끄럼 통", "왼 연결 막대"):
                    see("기운 팔", ar, k, r[k])
        lift = R_S * math.sin(TILT_S * DEG)                                    # 기울면 아래 끝 모서리로 서서 그만큼 들림
        grp = {k: r[k] for k in ("굴대", "미끄럼 통", "오른팔", "왼팔")}
        for psi in (0, 45, 90, 135):
            for rx, rz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                for k, m in grp.items():
                    q = rot_about(to_asm(m, psi), (0, Y_H + (ZB1 + Z_BOT) / 2, ZC), rx=rx * TILT_S * 0.98, rz=rz * TILT_S * 0.98).translate((0, lift, 0))
                    for y in ("받침틀", "뒤판", "바닥판"):
                        see(f"기운 굴대의 {k}", q, y, st[y])
    dg = driver_group(PH0)
    for ry, rz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        for k, m in dg.items():
            q = rot_about(m, ((BO_X0 + BO_X1) / 2, Y_P, ZC), ry=ry * TILT_D * 0.98, rz=rz * TILT_D * 0.98)
            for y in ("받침틀", "뒤판"):
                see(f"기운 {k}", q, y, st[y])
    return worst, n


@lru_cache(None)
def finger():
    """손가락(지름 16 원기둥이 손잡이 꼬치 끝 15 mm 를 감쌈)과 다른 것 사이 가장 가까운 거리(5도마다, 팔 각 셋)"""
    st = statics()
    best, front = (99.0, "", 0), 0.0
    f0 = cyl(FINGER_D / 2, W_HOLE + HANDLE_SK - FINGER_LEN, W_HOLE + HANDLE_SK, HR, 0.0, 48)
    rots = []
    for a in (A_R + CLR, 40.0, A1 - CLR):
        for psi in (0, 45, 90, 135):
            rots.append({k: to_asm(m, psi) for k, m in rotor(a).items()})
    for ph in range(0, 360, 5):
        fm = driver_map(f0, ph)
        front = max(front, driver_map(handle_local(), ph).bounding_box()[5])
        for grp in [st] + (rots if ph % 15 == 0 else []):
            for k, o in grp.items():
                g = gap(fm, o, 30.0)
                if g < best[0]:
                    best = (g, k, ph)
    return best, front


@lru_cache(None)
def pin_front():
    """앞으로 가장 많이 나온 꼬치 끝(뒤판 앞에서): 도는 핀들이 한 바퀴 도는 동안"""
    out = {}
    for nm, h, x in (("걸이 꼬치", HPIN / 2, 0.0), ("팔과 연결 막대 핀", LPIN / 2, max(link_geo(a)[0] for a in A_LIST)), ("통과 연결 막대 핀", SPIN / 2, SX)):
        out[nm] = ZC + math.hypot(x + RS, h)
    return out


# ═════════════════ 힘이 지나가는 길의 응력 ═════════════════
E_PLA = 3500.0                              # 단단한 쪽으로 잡음(부딪힘 힘이 커져 불리)
G_PLA = 1300.0
NOTCH = 1.5                                 # 단이 진 곳·구멍 옆 응력 집중


def vm(m, v, w, area, tor=0.0, wt=1.0, rnd=False):
    s, tt = m / w, tor / wt
    tv = (4.0 / 3.0 if rnd else 1.5) * v / area
    return max(math.sqrt(s * s + 3 * tt * tt), math.sqrt(3.0) * (tv + tt))


def w_ring(ro, ri=0.0):
    return math.pi * (ro ** 4 - ri ** 4) / (4 * ro), math.pi * (ro * ro - ri * ri)


def sec_w(g, ang):
    """단면 g 를 방향 ang(도)으로 굽힐 때 단면 계수와 넓이(세밀한 띠로 나눠 셈)"""
    q = affinity.rotate(g, -ang, origin=(0, 0))
    c = q.centroid.y
    y0, y1 = q.bounds[1], q.bounds[3]
    n = 200
    h = (y1 - y0) / n
    I = 0.0
    for i in range(n):
        y = y0 + (i + 0.5) * h
        I += q.intersection(LineString([(-99, y), (99, y)])).length * h * (y - c) ** 2
    return I / max(y1 - c, c - y0), g.area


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


RPS_HIT = 2.5                               # 부딪히는 힘을 보는 손잡이 빠르기: 글에 적은 1초 2바퀴보다 빠른 손까지


@lru_cache(None)
def arm_secs():
    """팔을 걸이에서 공 쪽으로 가며 가로로 자른 실제 단면(벌리는 쪽으로 휠 때): [(걸이에서 거리, 단면 2차 모멘트, 단면 계수, 넓이)]"""
    out = []
    for d in np.arange(EYE + 0.1, L - BR * 0.6, 0.6):
        g = K.D.man_slice(arm_local(), -float(d))
        w, a = sec_w(g, 90.0)
        x0, _, x1, _ = g.bounds
        out.append((float(d), w * max(x1 - g.centroid.x, g.centroid.x - x0), w, a))
    return out


def arm_moment(d):
    """공을 팔에 수직으로 힘 1 로 밀 때 걸이에서 d 인 곳의 굽힘 모멘트(연결 막대 걸이에서 받침)"""
    ds = -LUG[1]
    return (L - ds) * d / ds if d <= ds else L - d


def arm_flex():
    """공을 힘 1 로 밀 때 공이 물러나는 양(mm). 실제 단면으로 적분"""
    q = arm_secs()
    x = np.linspace(0.0, L, 400)
    m = np.array([arm_moment(v) for v in x])
    return float(np.trapezoid(m * m / (E_PLA * np.interp(x, [v[0] for v in q], [v[1] for v in q])), x))


@lru_cache(None)
def impact():
    """손잡이를 갑자기 RPS_HIT 로 돌리거나(위 끝) 거기서 갑자기 멈출 때(아래 끝), 부딪히는 에너지를 부품이 휘며 다 받는다고 본 힘"""
    v = RPS_HIT
    e_up = max(time_sim(((0.0, v), (3.0, v)), mu)[1] for mu in MUS)
    e_dn = max(time_sim(((0.0, v), (1.0, v), (1.001, 0.0), (3.0, 0.0)), mu)[2] for mu in MUS)
    px, pz, be, _ = link_geo(A1)
    d = px * math.cos(be) - pz * math.sin(be)
    cl = (LK / (E_PLA * LK_T * 2 * LK_HW)) * (L / d) ** 2                     # 연결 막대 늘어남
    k = 2.0 / (arm_flex() + cl)
    fb = math.sqrt(2 * e_up * k) / 2                                          # 공 하나
    za, zb = ZB0 - BZ0, BZ0 - (Y_SF - Y_H)
    ks = 3 * E_PLA * math.pi * R_S ** 4 / 4 * (za + zb) / (za * zb) ** 2
    return e_up, e_dn, fb, fb * L / d, math.sqrt(2 * e_dn * ks)


def j_axis(m):
    """입체의 z 축 둘레 관성(g·mm²)"""
    t = K.to_mesh(m)
    c, v = t.center_mass, abs(float(t.volume))
    return (abs(float(t.moment_inertia[2][2])) + v * (c[0] ** 2 + c[1] ** 2)) / 1000 * PLA


@lru_cache(None)
def inertias():
    """굴대 둘레로 모은 관성(g·mm²): 구동 쪽(큰 기어 + 손잡이, 기어비로 옮김), 굴대 쪽(굴대 + 통 + 다 벌어진 팔 — 가장 큰 자세)"""
    jd = (j_axis(driver_local()) + _sk_g(HANDLE_SK) * HR ** 2) / RATIO ** 2
    js = j_axis(spindle_local()) + j_axis(sleeve_local()) + 2 * _sk_g(SPIN) * (SX ** 2 + SPIN ** 2 / 12) + _sk_g(HPIN) * HPIN ** 2 / 12
    return jd, js + jz(A1)


def tooth_hit(rps):
    """한쪽이 멈춘 채 다른 쪽이 손잡이 1초 rps 바퀴만큼의 빠르기로 와서 이가 부딪힘(갑자기 돌리거나 갑자기 멈출 때). 두 물체가 부딪혀 같은 빠르기가 되는 순간
    휨으로 바뀌는 에너지 = 1/2 × (관성의 곱 ÷ 합) × 빠르기 차의 제곱. 굴대 비틀림과 두 이의 휨만 받는다고 봄(굴대·받침의 휨, 이 겉이 눌리는 것은 안 넣어 힘이 크게 나오는 쪽). 돌려줌: 굴대 쪽 돌림힘, 에너지"""
    jd, js = inertias()
    w = rps * RATIO * 2 * math.pi
    e = 0.5 * jd * js / (jd + js) * w * w * 1e-6
    rm = tooth(NS, ND)[2]
    ct = H_AP / (G_PLA * math.pi * R_H ** 4 / 2)
    for z, mt in ((NS, ND), (ND, NS)):                                         # 두 기어 이가 휨(굽힘 + 전단)
        s, ht, _ = tooth(z, mt)
        ct += (4 * ht ** 3 / (E_PLA * FACE * s ** 3) + 1.2 * ht / (G_PLA * FACE * s)) / rm ** 2
    return math.sqrt(2 * e / ct), e


K_SKIN = 75.0                               # 손·손가락 살이 눌리는 굳기(사람 곁에서 일하는 로봇의 안전 규격에 적힌 값, 1 mm 에 75 뉴턴)


def spindle_k():
    """공 하나를 옆으로 밀 때 공 높이에서 굴대가 휘는 굳기(위 받침과 선반 구멍 사이, 굵은 쪽 굵기로 봐서 힘이 크게 나오게)"""
    zb = rot2((0, -L), A1)[1]
    za, zc = ZB0 - zb, zb - (Y_SF - Y_H)
    return 3 * E_PLA * math.pi * R_U ** 4 / 4 * (za + zc) / (za * zc) ** 2


@lru_cache(None)
def body_hit(rps):
    """다 벌어진 공이 손가락(가만히 있고 살만 눌림)에 부딪힘. 도는 묶음 전체(공·팔·통·굴대·큰 기어)의 관성이 밀고, 굴대는 옆으로 휘며 받음. 공은 둥글어서 미는 줄이 공 가운데를 지남.
    돌려줌: 도는 묶음의 움직임 에너지(밀리줄), 가장 큰 힘(뉴턴), 굴대가 하나도 안 휜다고 볼 때의 힘"""
    w = rps * RATIO * 2 * math.pi
    j = sum(inertias())
    rc = REACH - BR
    ms = _mass(spindle_local()) + slide_mass()[0] + 2 * arm_moments()[0] + 2 * link_mass() + _sk_g(HPIN)
    ks, om, y, vy, x, top, dt = spindle_k(), w, 0.0, 0.0, 0.0, 0.0, 1e-6
    for _ in range(4000):
        f = K_SKIN * max(0.0, x)
        top = max(top, f)
        om -= f * rc / j * 1e6 * dt                                            # N·mm ÷ g·mm² = 1e6/s²
        vy += (-f - ks * y) / ms * 1e6 * dt
        y += vy * dt
        x += (om * rc + vy) * dt
        if x < 0:
            break
    e = 0.5 * j * w * w * 1e-6
    return e, top, math.sqrt(2 * e * K_SKIN)


@lru_cache(None)
def stresses():
    o = {}

    def put(k, v, lim, why):
        if k not in o or v > o[k][0]:
            o[k] = (v, lim, why)
    wsk, ask = w_ring(RS)
    xh = W_BACK + HANDLE_SK - H_DEPTH - FINGER_LEN / 2                         # 손가락 가운데(꼭짓점에서 오른쪽)
    # 구동 쪽: 손 10 뉴턴이 손잡이 꼬치 손가락 자리 가운데에
    put("손잡이 꼬치", vm(HAND_N * (xh - W_BACK), HAND_N, wsk, ask, rnd=True), LIM_SK, "손잡이를 옆으로")
    put("손잡이 구멍 벽 누름", 6 * HAND_N * (xh - W_BACK + H_DEPTH / 2) / (K.FIT_D * H_DEPTH ** 2) + HAND_N / (K.FIT_D * H_DEPTH), LIM_LAYER, "손잡이를 옆으로")
    xs = HR - RF - 2.6 - 0.5                                                   # 손잡이 기둥과 가운데 축 사이 살: 축과 나란히 자른 실제 단면(y, 축 방향)
    sp = K.D.man_slice(driver_local().rotate((0, -90, 0)), xs)                 # (−축, y)
    sp = max(K.D.polys(sp.intersection(box(-60, -5.0, 60, 5.0))), key=lambda g: g.area)
    ms = HAND_N * (xh + sp.centroid.x)
    aa, bb = sorted((sp.bounds[2] - sp.bounds[0], sp.bounds[3] - sp.bounds[1]))
    put("큰 기어의 살(손잡이 기둥 안쪽)", max(NOTCH * ms / sec_w(sp, 90.0)[0], math.sqrt(3) * (ms / (0.208 * bb * aa * aa) + 1.5 * HAND_N / sp.area)), LIM_LAYER, "손잡이를 옆으로")
    wd, ad = w_ring(DS_R)
    arm_ = xh - BO_X1
    T = HAND_N * RPD * 1.02                                                    # 큰 기어 테를 손가락 하나로 붙잡고 돌림(손잡이보다 큰 돌림힘)
    m = math.hypot(HAND_N * arm_, HAND_N * HR)                                 # 옆으로 10 뉴턴 + 축 방향 10 뉴턴이 치우친 몫까지 함께
    put("구동 굴대(받침 앞)", vm(NOTCH * m, HAND_N, wd, ad, T, 2 * wd, True) + HAND_N / ad, LIM_LAYER, "손잡이를 옆으로")
    wh, ah = w_ring(DS_R)
    hole_sec = circ(DS_R).difference(box(-RF, -9, RF, 9))
    put("구동 굴대(멈춤 꼬치 구멍)", NOTCH * HAND_N / hole_sec.area + HAND_N * RS / (2 * RS * 2.4 * 2), LIM_LAYER, "손잡이를 오른쪽으로 당김")
    put("멈춤 꼬치", vm(HAND_N / 2 * 2.5, HAND_N / 2, wsk, ask, rnd=True), LIM_SK, "손잡이를 오른쪽으로 당김")
    # 구동 받침 판 둘
    r1 = HAND_N * (arm_ + BO_T / 2 + BO_SP) / BO_SP
    zf, h = ZC - PL_T2, 2 * BO_HY
    wy, wx, ab = BO_T * h * h / 6, h * BO_T * BO_T / 6, BO_T * h
    put("구동 받침 판 뿌리(위아래로)", vm(r1 * zf, r1, wy, ab) + HAND_N * zf / 2 / wx, LIM_LAYER, "손잡이를 옆으로")
    put("구동 받침 판 뿌리(앞뒤로)", r1 / ab + HAND_N * zf / wx, LIM_LAYER, "손잡이를 앞뒤로·축 방향으로")
    net = 2 * (BO_HY - DS_R - TUBE) * BO_T
    put("구동 받침 구멍 둘레", NOTCH * 2 * r1 / net, LIM_LAYER, "손잡이를 앞으로")
    # 기어 이
    T_hit = tooth_hit(RPS_HIT)[0]
    for why, ts in (("큰 기어 테를 붙잡고 공을 막음", T / RATIO), (f"1초 {RPS_HIT:g}바퀴에서 갑자기 멈춤", T_hit)):
        for nm, z, mt, lim in (("작은 기어 이뿌리", NS, ND, LIM_FLAT), ("큰 기어 이뿌리", ND, NS, LIM_LAYER)):
            s, ht, rm = tooth(z, mt)
            f = ts / tooth(NS, ND)[2] / math.cos(20 * DEG)
            put(nm, 6 * f * ht / (FACE * s * s), lim, why)
        rim = K.D.man_slice(driver_local().rotate((0, 0, -60.0 + 120.0)).rotate((90, 0, 0)), 0.0).intersection(box(R_WIN1, -60, 60, 60))      # 살과 살 사이 큰 기어 테의 단면
        put("큰 기어 테(살 사이)", NOTCH * f * math.sin(20 * DEG) * 1.5 * (RPD * 2 * math.pi / 3) / 8 / sec_w(rim, 0.0)[0] + math.sqrt(3) * 1.5 * f / rim.area, LIM_LAYER, why)      # 이가 축 쪽으로 미는 힘으로 휨(굽은 막대라 1.5배) + 도는 쪽 전단
        w6, a6 = w_ring(R_H)
        put("굴대 비틀림(기어 아래)", vm(0.0, ts / tooth(NS, ND)[2], w6, a6, NOTCH * ts, 2 * w6, True), LIM_LAYER, why)
    s, ht, rm = tooth(NS, ND)
    f = HAND_N / (2 * math.sin(20 * DEG))
    put("작은 기어 이뿌리", 6 * f * ht / (FACE * s * s), LIM_FLAT, "공을 손으로 들어 굴대가 들림")
    s, ht, rm = tooth(ND, NS)
    put("큰 기어 이뿌리", 6 * f * ht / (FACE * s * s), LIM_LAYER, "공을 손으로 들어 굴대가 들림")
    e_up, e_dn, fb, fl, fs = impact()
    # 굴대 굽힘: 공 하나를 손으로 옆으로 / 공 하나만 쉬는 자리에 부딪힘
    top, bot = ZB0, Y_SF - Y_H
    for a in (A0, A1):
        zb = rot2((0, -L), a)[1]
        for why, f in (("공 하나를 옆으로 밂", HAND_N), ("공이 굴대에 부딪힘", fs)):
            span = top - bot
            rb = f * (top - zb) / span
            for z, r, nt in ((Z_SH, R_S, NOTCH), (zb, R_U if zb > Z_SH else R_S, 1.0), (Z_U - 1.0, R_U, NOTCH)):
                mm = rb * (z - bot) if z <= zb else rb * (z - bot) - f * (z - zb)
                mm = abs(mm)
                w_, a_ = w_ring(r)
                put("굴대 굽힘", vm(nt * mm, f, w_, a_, rnd=True), LIM_LAYER, why)
    hs = circ(R_H).difference(box(-RF, -9, RF, 9))
    put("굴대(걸이 꼬치 구멍)", NOTCH * HAND_N * L / min(sec_w(hs, 0)[0], sec_w(hs, 90)[0]) + HAND_N / hs.area, LIM_LAYER, "공 하나를 옆으로 밂")
    # 걸이 꼬치·팔
    span = YI + YO + TP
    f1 = HAND_N * L / span
    put("걸이 꼬치", vm((f1 + HAND_N) * (YO + TP / 2 - R_H), f1 + HAND_N, wsk, ask, rnd=True), LIM_SK, "공을 앞뒤로 비틂")
    wlat = 2 * ARM_HW * TP * TP / 6
    aarm = TP * 2 * ARM_HW
    for why, f in (("공을 손으로 밂", HAND_N), ("끝 멈춤에 부딪힘", fb)):
        put("팔(벌리는 쪽으로 휨, 실제 단면)", max(vm(NOTCH * f * arm_moment(d), f * max(1.0, (L + LUG[1]) / -LUG[1]), w, a) for d, _, w, a in arm_secs()), LIM_LAYER, why)
    put("팔 판(앞뒤로 휨)", f1 / aarm + HAND_N * (S_SH1 + 4.0) / 2 / 2 / wlat, LIM_LAYER, "공을 앞뒤로 밂")
    put("팔 갈래의 꺾인 곳", f1 / aarm + f1 * (YO - YI) / wlat, LIM_LAYER, "공을 앞뒤로 비틂")
    put("팔의 걸이 구멍 둘레", NOTCH * (f1 + max(fb, HAND_N)) / (2 * (EYE - RT) * TP), LIM_LAYER, "공을 앞뒤로 비틂")
    # 연결 막대·핀·통
    px, pz, be, _ = link_geo(A1)
    d = px * math.cos(be) - pz * math.sin(be)
    for why, t in (("공 하나를 손으로 벌려 끝 멈춤에", HAND_N * L / d), ("끝 멈춤에 부딪힘", fl)):
        put("연결 막대 구멍 둘레", NOTCH * t / (2 * (EYE - RT) * LK_T), LIM_FLAT, why)
        put("핀 꼬치", vm(t / 2 * (PAD_Y - LK_T / 2 + LK_T / 4), t / 2, wsk, ask, rnd=True), LIM_SK, why)
        put("통 핀 귀", vm(t / 2 * (SX - SO_R), t / 2, (EAR_Y1 - EAR_Y0) * (2 * EYE) ** 2 / 6, (EAR_Y1 - EAR_Y0) * 2 * EYE), LIM_FLAT, why)
        put("굴대 턱·통 윗면 누름", 2 * t / (math.pi * (R_U ** 2 - SB_R ** 2)), LIM_LAYER, why)
        put("굴대 당김(턱 아래 단)", 2 * t / (math.pi * R_U ** 2), LIM_LAYER, why)
    fl_ = HAND_N * M_ADJ / (2 * SX)
    put("연결 막대 옆 휨", vm(fl_ * LK, fl_, 2 * LK_HW * LK_T ** 2 / 6, 2 * LK_HW * LK_T), LIM_FLAT, "공을 붙잡고 조절 지레를 돌림")
    put("통 핀 귀(옆으로 휨)", fl_ * LK / (2 * EYE) * (SX - SO_R + 1.0) / (2 * EYE * (EAR_Y1 - EAR_Y0) ** 2 / 6), LIM_FLAT, "공을 붙잡고 조절 지레를 돌림")
    la = M_ADJ - SO_R
    put("조절 지레", vm(HAND_N * la, HAND_N, AD_W * AD_T ** 2 / 6, AD_W * AD_T), LIM_FLAT, "지레 끝을 위아래로")
    put("조절 지레", vm(HAND_N * la, HAND_N, AD_T * AD_W ** 2 / 6, AD_W * AD_T), LIM_FLAT, "지레 끝을 옆으로")
    sec = K.D.man_slice(sleeve_local(), -S_BOT + AD_T + 6.0)
    wmin = min(sec_w(sec, q)[0] for q in (0, 45, 90))
    put("통의 창 둘레", NOTCH * HAND_N * M_ADJ / wmin + HAND_N * M_ADJ / (2 * SO_R * sec.area / 2), LIM_LAYER, "지레 끝을 위아래로·옆으로")
    # 받침틀
    ru = HAND_N * (BZ0 - bot) / (top - bot) + HAND_N
    zu = ZC - PL_T2
    hb = ZB1 - ZB0
    put("위 받침 팔 뿌리", vm(ru * zu, ru, hb * (2 * ARM_HX) ** 2 / 6, hb * 2 * ARM_HX) + HAND_N * zu / (2 * ARM_HX * hb * hb / 6), LIM_LAYER, "공을 옆으로 밀고 손잡이로 누름")
    # 뒤판에 대는 판: 공 높이의 기둥(손잡이 힘이 위쪽 꼬치 둘과 아래 꼬치 둘로 나뉘어 지나감)
    wc = COL_X1 - PL_X0
    mcol = HAND_N * (Y_TOP - Y_FT) / 4 + HAND_N * (xh - (PL_X0 + COL_X1) / 2) / 2
    put("판의 기둥(앞뒤로 휨)", mcol / (wc * PL_T ** 2 / 6), LIM_FLAT, "손잡이를 앞뒤로")
    put("판의 기둥(판 안에서 휨)", HAND_N * (xh - (PL_X0 + COL_X1) / 2 + (Y_P - Y_B0)) / (PL_T * wc ** 2 / 6), LIM_FLAT, "손잡이를 위아래·좌우로")
    vl = HAND_N
    put("밸브 지레 끝", vm(vl * 10.0, vl, SHELF_T * (2 * LV_HZ - 5.2) ** 2 / 6 * 0.5, SHELF_T * (2 * LV_HZ - 5.2)), LIM_FLAT, "지레 끝을 앞으로")
    return o


# ═════════════════ 받침틀 걸이 꼬치가 뽑히는 힘(134 번과 같은 셈) ═════════════════
def peg_pull_multi(poly, holes, loads):
    """판이 뒤판에 닿는 모양(볼록 껍질)의 변 하나를 축으로 들릴 때 꼬치가 받는 뽑는 힘. 아래 변으로는 아래 선반이 바닥판에 얹혀 있어 앞으로 못 넘어가요"""
    pts = list(orient(poly.convex_hull, 1.0).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads)
    best = (fz / len(holes) if fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if abs(a[1] - K.BASE_TOP) < 1e-6 and abs(b[1] - K.BASE_TOP) < 1e-6:
            continue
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
    wt = sum(_mass(m()) for m in (spindle_local, sleeve_local, driver_local)) + 2 * _mass(arm_local()) + 2 * link_mass()
    grav = [((0.0, Y_H, ZC), (0.0, -wt * G / 1000, 0.0))]
    xt = W_HOLE + HANDLE_SK
    pts = {"손잡이 끝": [(xt, Y_P + HR * math.sin(q * DEG), ZC + HR * math.cos(q * DEG)) for q in range(0, 360, 30)],
           "큰 기어 테": [(W_BACK, Y_P + RPD * math.sin(q * DEG), ZC + RPD * math.cos(q * DEG)) for q in range(0, 360, 30)],
           "공": [(REACH * math.cos(q * DEG), Y_H + rot2((0, -L), A1)[1], ZC + REACH * math.sin(q * DEG)) for q in range(0, 360, 30)],
           "조절 지레": [(M_ADJ * math.cos(q * DEG), Y_SF + LEV_GAP + STROKE, ZC + M_ADJ * math.sin(q * DEG)) for q in range(0, 360, 30)],
           "밸브 지레 끝": [(-M_VALVE, Y_SF, ZC + LV_HZ)], "위 받침 앞": [(0.0, Y_H + ZB1, ZC + 12.0)], "구동 받침 앞": [(BO_X0, Y_P + BO_HY, ZC + 12.0)]}
    for k, ps in pts.items():
        per[k] = max((peg_pull_multi(bp, PEG_XY, [(p, tuple(HAND_N * np.array(d, float)))] + grav) for p in ps for d in DIRS), key=lambda r: r[0])
    return max((v[0], k) for k, v in per.items()), per


# ═════════════════ 손가락 끼임(130 번과 같은 셈) ═════════════════
@lru_cache(None)
def pinch_scan():
    """도는 부품과 고정 부품 사이가 손가락(16)이 들어갈 만큼 열렸다가 닫히는 곳: 틈이 가장 좁을 때와 넓을 때, 닿는 자리 반지름, 미는 힘"""
    st = statics()
    out = {}
    T = HAND_N * RPD * 1.02
    for nm, mk, tq, radii in (("공과 팔", lambda q: to_asm(rotor(A1 - CLR)["오른팔"], q), T / RATIO, (30.0, 24.0, 18.0, 12.0, 6.0)),
                              ("조절 지레와 통", lambda q: to_asm(rotor(A_R + CLR)["미끄럼 통"], q), T / RATIO, (18.0, 12.0, 7.0, 4.2)),
                              ("큰 기어", lambda q: driver_map(driver_local() - cyl(DH_R + 0.6, -60.0, 8.0), q), T, (24.0, 18.0, 12.0, 8.1))):
        ms = [mk(q) for q in range(0, 360, 30)]
        for y in ("받침틀", "뒤판"):
            gs = [gap(m, st[y], 40.0) for m in ms]
            near = [m for m, g in zip(ms, gs) if g <= min(gs) + 0.05][:2]
            r = radii[-1]
            for r0 in radii:
                core_ = driver_map(cyl(r0, -60.0, 60.0, n=96)) if nm == "큰 기어" else to_asm(cyl(r0, -120.0, 60.0, n=96))
                if min(gap(m - core_, st[y], 40.0) for m in near) <= min(gs) + 0.05:
                    r = r0
                    break
            out[f"{nm}, {y}"] = (min(gs), max(gs), r, tq / r)
    # 두 기어 이가 맞물려 들어가는 곳: 손잡이 10 뉴턴이 이를 미는 힘을 손가락이 다 받음
    out["두 기어가 맞물리는 곳"] = (0.0, 40.0, tooth(ND, NS)[2], T / tooth(ND, NS)[2])
    # 돌 때 벌어지는 공이 미는 힘(1초 2바퀴)
    M, cx, cz = arm_moments()[:3]
    w = 2 * RATIO * 2 * math.pi
    out["벌어지는 공이 바깥으로 미는 곳"] = (0.0, 40.0, REACH, M * 1e-6 * w * w * rot2((cx, cz), A1)[0])
    # 팔이 오므라들며 굴대·통에 닿는 곳: 무게만
    d = _d(lambda q: rot2((0, -L), q)[0], A0)
    out["공이 무게로 오므라드는 곳"] = (0.0, 25.0, L, heights_work(A0) / 1000 / d)
    return out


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
    fx = dict(st)
    a = A_R + CLR
    r = {k: to_asm(m) for k, m in rotor(a).items()}
    lk = [k for k in r if k not in ("굴대", "걸이 꼬치")]
    out = {}
    out["받침틀을 앞에서 꼬치에"] = _path_worst([st["받침틀"]], {k: v for k, v in st.items() if k != "받침틀"}, [(0, 0, d) for d in (60, 40, 20, 10, 8, 6, 4, 2, 0)])
    dn = Y_SF - (Y_H + link_geo(a)[3] - S_BOT) + 0.02                                                       # 미끄럼 통이 아래 선반에 얹힌 높이
    out["팔과 미끄럼 통 묶음을 앞에서 받침틀 안으로"] = _path_worst([r[k] for k in lk], fx, [(0, dn, float(d)) for d in range(90, -1, -5)])
    fl = dict(fx, **{k: r[k].translate((0, dn, 0)) for k in lk})
    out["굴대를 위에서 꽂기"] = _path_worst([r["굴대"]], fl, [(0, float(d), 0) for d in range(130, 3, -4)] + [(0, 3.2, 0)])
    fx2 = dict(fx, 굴대=r["굴대"])
    out["묶음을 들어 구멍 맞추기"] = _path_worst([r[k] for k in lk], fx2, [(0, dn * q / 6, 0) for q in range(6, -1, -1)])
    fx2.update({k: r[k] for k in lk})
    out["걸이 꼬치를 앞에서 밀기"] = _path_worst([r["걸이 꼬치"]], fx2, [(0, 0, float(d)) for d in (40, 30, 20, 12, 6, 3, 1, 0)])
    fx2["걸이 꼬치"] = r["걸이 꼬치"]
    dg = driver_group(PH0)
    out["구동 기어를 오른쪽에서 밀어 넣기"] = _path_worst([dg["구동 기어"]], fx2, [(float(d), 0, 0) for d in range(70, 6, -4)] + [(d / 2, 0, 0) for d in range(12, -1, -1)])
    out["멈춤 꼬치를 위에서 꽂기"] = _path_worst([dg["멈춤 꼬치"]], dict(fx2, 구동=dg["구동 기어"]), [(0, d * math.cos(PH0 * DEG), d * math.sin(PH0 * DEG)) for d in (30, 20, 10, 5, 2, 0)])
    out["손잡이 꼬치를 오른쪽에서 꽂기"] = _path_worst([dg["손잡이 꼬치"]], dict(fx2, 구동=dg["구동 기어"]), [(float(d), 0, 0) for d in (30, 20, 10, 5, 2, 0)])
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
    ok = all(K.name_of(*p) == h for p, h in zip(PEG_XY, PEG_HOLES)) and Y_TOP <= K.BOARD_Y[1] and NS * 3 == ND
    return K.row("꼬치 자리가 모두 뒤판 구멍 위이고 받침틀이 뒤판 안. 세로 굴대와 구동 굴대는 받침틀 구멍에 서는 출력 굴대라 뒤판 구멍이 필요 없음", ok,
                 f"{', '.join(PEG_HOLES)}. 세로 굴대는 뒤판 앞 {ZC:g}(모델 {M_ZC:.2f}), 팔 걸이 높이 {Y_H:.1f}(모델 {M_HY:.0f}), 구동 굴대 높이 {Y_P:.1f}, 받침틀 위끝 {Y_TOP:.1f}(뒤판 위끝 {K.BOARD_Y[1]:g}) mm. 잇수 구동 {ND}, 굴대 {NS}(모델 {M_NP}, {M_NC})")


def row_motion():
    rep, ok = [], True
    for a in (A_R + CLR, 34.0, 45.0, A1 - CLR):
        lo, hi = solid_slide(a)
        c = link_geo(a)[3]
        ok &= lo - 1e-9 <= c <= hi + 1e-9 and hi - lo < 1.0 and abs((lo + hi) / 2 - c) < 0.06
        rep.append(f"팔 {a:.0f}도에서 {(lo + hi) / 2 - link_geo(A_R)[3]:.2f}(식 {c - link_geo(A_R)[3]:.2f})")
    mono = all(link_geo(A_LIST[i + 1])[3] > link_geo(A_LIST[i])[3] for i in range(31))
    return K.row("미끄럼 통 높이: 연결 막대 입체를 두 핀 입체에 걸어 겹치지 않는 높이 범위의 가운데가 식과 0.06 mm 안, 팔이 벌어질수록 늘 오름(원본처럼)", ok and mono,
                 ", ".join(rep) + f" mm. 전체 {STROKE:.1f}(모델 {M_STROKE:.1f}) mm")


def row_stop():
    hi, lo = solid_stop(True), solid_stop(False)
    return K.row("두 끝을 입체로 잼: 미끄럼 통 윗면이 굴대 턱에 닿는 팔 각이 55도, 공이 굴대에 닿아 쉬는 팔 각이 계산과 0.1도 안(모델 24도에서 1.5도 안)",
                 abs(hi - A1) < 0.05 and -0.1 < A_R - lo < 0.1 and abs(lo - M_A0) < 1.5, f"끝 {hi:.2f}도, 쉬는 각 {lo:.2f}도(계산 {A_R:.2f}, 모델 {M_A0:g}도에서 {M_A1:g}도)")


def row_speed():
    op, fu, cl = [rps_at(A_R, mu, 1) / RATIO for mu in MUS], [max(rps_at(a, mu, 1) for a in A_LIST) / RATIO for mu in MUS], [rps_at(A_R, mu, -1) / RATIO for mu in MUS]
    sims = [time_sim(((0.0, 0.0), (1.0, 2.0), (3.0, 2.0)), mu)[0][-1][2] for mu in MUS]
    s1 = [time_sim(((0.0, 0.0), (0.5, 1.0), (3.0, 1.0)), mu)[0][-1][2] for mu in MUS]
    s3 = [time_sim(((0.0, 0.0), (0.7, 2.0), (1.4, 2.0), (2.0, 0.0), (3.0, 0.0)), mu)[0][-1][2] for mu in MUS]
    ok = max(fu) < 2.0 and min(cl) > 1.0 and min(sims) > A1 - 0.01 and max(s1) < A_R + 0.01 and max(s3) < A_R + 0.01
    return K.row("원심력으로 정말 벌어짐(마찰 0.2·0.3·0.5): 손잡이 1초 1바퀴로는 오므린 채이고, 1초 2바퀴면 끝까지 벌어지고, 멈추면 무게로 끝까지 오므라듦(시간 흉내로도)", ok,
                 "손잡이 1초에 벌어지기 시작 " + ", ".join(f"{v:.2f}" for v in op) + "바퀴, 끝까지 " + ", ".join(f"{v:.2f}" for v in fu) + "바퀴, 줄이면 다 오므라드는 것 " + ", ".join(f"{v:.2f}" for v in cl)
                 + f"바퀴. 굴대는 그 {RATIO:g}배. 속을 15 퍼센트만 채우면 끝까지 {max(rps_at(a, 0.5, 1, INFILL_LIGHT) for a in A_LIST) / RATIO:.2f}바퀴(마찰 0.5)라서 속을 꽉 채움")


def row_return():
    m5, m7 = return_margin(0.5), return_margin(0.77)
    l5, l7 = return_margin(0.5, INFILL_LIGHT), return_margin(0.77, INFILL_LIGHT)
    return K.row("무게로 돌아옴(원본도 스프링 없이 무게로 돌아옴): 굴대가 멈췄을 때 모든 팔 각에서 무게가 하는 일이 마찰이 먹는 일의 마찰 0.5 에서 5배, 0.77 에서 1.1배 이상(걸이 꼬치·연결 막대 두 끝·통과 굴대가 모두 같은 마찰, 조절 지레가 한쪽에 달린 몫 포함. 속을 꽉 채운 무게)",
                 m5[0] >= 5.0 and m7[0] >= 1.1, f"마찰 0.5 에서 {m5[0]:.2f}배(팔 {m5[1]:.0f}도), 0.77 에서 {m7[0]:.2f}배. 속을 15 퍼센트만 채우면 {l5[0]:.2f}배, {l7[0]:.2f}배")


def row_lock():
    lk = locks()
    return K.row("잠기기 시작하는 마찰 계수 0.77 이상(모든 닿는 곳 같은 마찰, 한쪽 공만·손잡이나 공을 45도로 치우쳐 밀 때와 조절 지레 끝을 들 때 포함, 반대쪽은 도와주지 않는다고 봄)", min(lk.values()) >= 0.77,
                 ", ".join(f"{k} {v:.2f}" for k, v in lk.items()))


def row_overlap():
    w, n = overlap_scan()
    return K.row("부품끼리 겹침 0.01 세제곱밀리미터 이하: 굴대 15도마다 한 바퀴, 팔 각 넷(쉴 때·끝 포함), 도는 부품·꼬치 13개와 구동 기어·받침틀·뒤판·바닥판·꼬치를 쌍마다 따로", w[0] <= 0.01, f"{n}쌍 가운데 가장 큰 겹침 {w[0]:.4f} {w[1]}")


def row_mesh():
    p = mesh_play()
    lo = min((v[0], k) for k, v in p.items())
    hi = max(v[1] for v in p.values())
    a, b = p["제자리"]
    return K.row("두 기어가 구멍 틈만큼 놀거나 기울어도(20가지) 이가 끼지 않고 늘 헛도는 틈이 남음(입체로 잰 값)", lo[0] > 0.05,
                 f"손잡이가 헛도는 양: 제자리 {a:.1f}~{b:.1f}도, 가장 빡빡할 때 {lo[0]:.2f}도({lo[1]}), 가장 헐거울 때 {hi:.1f}도(굴대로는 그 {RATIO:g}배). 미끄럼 통은 팔을 붙잡고도 위아래 0.4 mm 쯤씩 놀음")


def row_tilt():
    w, n = tilt_scan()
    return K.row("구멍 틈만큼 기울어도 걸리지 않음(굴대·미끄럼 통·팔·구동 굴대 입체를 실제로 기울임, 쉬는 자리·가운데·끝 멈춤에서. 끝 멈춤에서는 기운 통의 윗면 한쪽이 턱에 먼저 닿는 만큼 낮은 자리에 섬)", w[0] <= 0.01,
                 f"{n}쌍 가운데 가장 큰 겹침 {w[0]:.4f} {w[1]}. 기우는 각 굴대 {TILT_S:.2f}, 통 {TILT_P:.2f}, 팔 {TILT_A:.2f}, 구동 굴대 {TILT_D:.2f}도. 기울어 한쪽이 먼저 닿는 양: 끝 멈춤의 통 {R_U * math.sin(TILT_P * DEG):.3f}, 선반 구멍 바닥의 굴대 {R_S * math.sin(TILT_S * DEG):.3f} mm")


def row_handle():
    (g, nm, ph), fr = finger()
    pf = pin_front()
    play = TUBE + (W_BACK + HANDLE_SK - H_DEPTH - (BO_X0 + BO_X1) / 2) * math.tan(TILT_D * DEG)      # 구동 굴대가 구멍 틈만큼 놀고 기울 때 손잡이 끝이 움직이는 양
    return K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 손가락(지름 16 원기둥이 꼬치 끝 15 mm 를 감쌈)이 한 바퀴 내내(5도마다) 다른 부품·뒤판에서 {PINCH:g} mm 이상, 구동 굴대가 구멍 틈만큼 놀고 기울어도 12 mm 이상. 도는 꼬치 끝이 모두 뒤판 앞 60 mm 안",
                 HR >= 18 and H_DEPTH >= 8 and g >= PINCH - 1e-6 and g - play >= 12.0 and max([fr] + list(pf.values())) <= 60.0,
                 f"가장 가까운 것 {nm} {g:.2f} mm({ph}도), 놀고 기울면 {g - play:.2f} mm. 앞으로 가장 나온 꼬치: 손잡이 {fr:.1f}, " + ", ".join(f"{k} {v:.1f}" for k, v in pf.items()) + f" mm(출력한 공은 {ZC + REACH:.0f} mm 까지)")


def row_pinch():
    p = pinch_scan()
    bad = [k for k, v in p.items() if v[0] < PINCH and v[1] >= FINGER_D and v[3] > PINCH_LIM]
    return K.row(f"손가락이 끼는 틈(130 번 방식): 손가락(16)이 들어갈 만큼 열렸다가 {PINCH:g} mm 아래로 닫히는 곳은 미는 힘이 {PINCH_LIM:.1f} 뉴턴 아래(손 10 뉴턴이 큰 기어 테를 돌릴 때)", not bad,
                 ", ".join(f"{k} 틈 {v[0]:.1f}~{v[1]:.0f}, {v[3]:.1f} 뉴턴" for k, v in p.items()) + (f". 끼는 곳 {bad}" if bad else ""))


def row_stress():
    st = stresses()
    e = impact()
    bad = [k for k, v in st.items() if v[0] > v[1]]
    return K.row("응력(제곱밀리미터당 뉴턴): 손 10 뉴턴을 손잡이·큰 기어 테·공·조절 지레·밸브 지레에 가장 나쁜 방향으로, 공을 붙잡고 억지로 돌릴 때, 1초 2.5바퀴로 갑자기 돌리거나 갑자기 멈춰 끝 멈춤·기어 이가 부딪힐 때(부딪히는 두 부품이 휘며 다 받는다고 셈). 한도: 층 사이 9.09, 층과 나란히 13.6, 꼬치 31.8", not bad,
                 ", ".join(f"{k} {v[0]:.1f}/{v[1]:.1f}({v[2]})" for k, v in st.items()) + f". 부딪히는 에너지 위 {e[0]:.2f}, 아래 {e[1]:.2f} 밀리줄. 마찰 0.2·0.3·0.5 가운데 가장 큰 값" + (f". 넘는 곳 {bad}" if bad else ""))


def row_peg():
    (t, k), per = peg_worst()
    return K.row(f"받침틀 꼬치가 안 뽑힘(134 번 방식): 손 10 뉴턴 14 방향을 손이 닿는 곳마다, 꼬치 하나의 뽑는 힘 {PEG_LIM:.1f} 뉴턴 아래", t < PEG_LIM, ", ".join(f"{q} {v[0]:.1f}" for q, v in per.items()) + " 뉴턴")


def push_chain(bodies, start, d, fixed, eps=0.05):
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
    """손으로 당기거나 밀어도 안 빠짐: 부품마다(꼭 끼운 꼬치와 함께) 14 방향으로 2.5 mm 옮기고, 부딪힌 부품은 같이 밀리게 해서 끝내 받침틀·뒤판·바닥판에 막히는지 봄"""
    st = {k: v for k, v in statics().items() if "꼬치" not in k}
    grp = {"굴대": ["굴대", "걸이 꼬치"], "큰 기어": ["구동 기어", "멈춤 꼬치", "손잡이 꼬치"], "미끄럼 통": ["미끄럼 통", "오른 아래 핀 꼬치", "왼 아래 핀 꼬치"],
           "오른팔": ["오른팔", "오른 위 핀 꼬치"], "왼팔": ["왼팔", "왼 위 핀 꼬치"], "오른 연결 막대": ["오른 연결 막대"], "왼 연결 막대": ["왼 연결 막대"]}
    free, longest, n = [], [], 0
    for a in (A_R + CLR, 40.0, A1 - CLR):
        for psi in (0.0, 90.0):
            al = dict(pose(psi, a), **st)
            for k, g in grp.items():
                for d in DIRS:
                    q = 2.5 / math.sqrt(sum(v * v for v in d))
                    ok, path = push_chain(al, g, tuple(v * q for v in d), set(st))
                    n += 1
                    if not ok:
                        free.append(f"{k} 방향 {d} 팔 {a:.0f}도: {path}")
                    elif len(path) > len(longest):
                        longest = path
    return K.row("손으로 어느 쪽으로 당기거나 밀어도 안 빠짐: 부품마다 14 방향으로 2.5 mm 옮기고, 부딪힌 부품도 함께 밀리게 했을 때 끝내 받침틀·뒤판·바닥판에 막힘(팔 각 셋, 굴대 두 방향, 입체로). 받침틀은 꼬치 넷이 잡음(아래 뽑힘 검사)", not free,
                 f"{n}가지 모두 막힘. 가장 길게 이어진 것: {', '.join(longest)}" if not free else f"안 막힌 것 {len(free)}: {free[:3]}")


def row_hit():
    """도는 공이 손에 부딪힐 때, 공이 떨어져 나가려는 힘, 핀이 밀려 나오는 힘"""
    e2, f2, r2 = body_hit(2.0)
    e5, f5, r5 = body_hit(RPS_HIT)
    w = RPS_HIT * RATIO * 2 * math.pi
    M, cx, cz = arm_moments()[:3]
    cen = M * 1e-6 * w * w * rot2((cx, cz), A1)[0]
    acc = tooth_hit(RPS_HIT)[0] / inertias()[1] * 1e6                          # 굴대가 갑자기 멈출 때 각가속도(1/s²)
    pin = _sk_g(LPIN) * 1e-6 * acc * link_geo(A1)[0]
    return K.row(f"도는 공이 손가락에 부딪히는 힘: 글에 적은 가장 빠른 1초 2바퀴에서 {PINCH_LIM:.1f} 뉴턴 아래(130 번의 끼임 기준과 같은 값), {RPS_HIT:g}바퀴에서도 잠깐 부딪히는 힘의 한도 {2 * PINCH_LIM:.1f} 뉴턴 아래. 원심력은 손 10 뉴턴보다 작고, 갑자기 멈춰도 핀이 안 밀려 나옴",
                 f2 <= PINCH_LIM and f5 <= 2 * PINCH_LIM and cen < HAND_N and pin < PEG_LIM,
                 f"움직임 에너지 {e2:.1f}·{e5:.1f} 밀리줄, 힘 {f2:.1f}·{f5:.1f} 뉴턴(굴대가 하나도 안 휜다고 보면 {r2:.1f}·{r5:.1f}), 공 바깥 끝 빠르기 1초에 {2 * RATIO * 2 * math.pi * REACH / 1000:.1f} 미터. "
                 f"팔 하나의 원심력 {cen:.2f} 뉴턴(팔·걸이 꼬치는 10 뉴턴으로 응력을 봄), 핀을 미는 힘 {pin:.2f} 뉴턴(꼭 끼운 꼬치 {PEG_LIM:.1f})")


def row_reverse():
    a, b = mesh_play()["제자리"]
    f = [ovl(to_asm(spindle_local(), -p), driver_map(driver_local(), -p / RATIO + PH0)) for p in (10, 47, 133, 250)]
    return K.row("거꾸로 돌려도 똑같이 됨: 원심력은 도는 방향과 상관없고 두 기어도 거꾸로 물려 겹침이 없음", max(f) <= 0.01 and a > 0, f"거꾸로 돌린 네 자세의 겹침 {max(f):.4f} 세제곱밀리미터")


def row_path():
    ap = assembly_path()
    return K.row("조립 순서가 입체 경로로 됨(그때 있는 부품과 겹침 0.01 이하)", all(v[0] <= 0.01 for v in ap.values()), ", ".join(f"{k} {v[0]:.3f}{v[1] if v[0] > 0.01 else ''}" for k, v in ap.items()))


def hole_floor():
    """손잡이 구멍 바닥에서 기어 앞(이) 쪽으로 남은 살(입체를 구멍 자리에서 꿰뚫어 잼)"""
    b = (driver_local() ^ cyl(RF * 0.7, -60.0, W_HOLE, HR, 0.0, 24))
    return b.volume() / (math.pi * (RF * 0.7) ** 2)


def row_wall():
    w = {"통 벽": SO_R - SB_R, "핀 구멍 둘레": EYE - RT, "팔 판": TP, "연결 막대 자리": YI - PAD_Y + TP, "통 핀 귀": EAR_Y1 - EAR_Y0, "조절 지레": AD_T, "손잡이 구멍 바닥 앞": hole_floor(),
         "손잡이 구멍 둘레": 2.4, "멈춤 꼬치 구멍 앞 살": 2.4, "위 받침 앞벽": 6.5, "위 받침 옆벽": ARM_HX - (R_H + TUBE), "구동 받침 위아래": BO_HY - DS_R - TUBE, "선반 구멍 바닥": SHELF_T - PIV_DEPTH, "판": PL_T,
         "꼬치 구멍 앞 살": PB_T - PEG_DEPTH, "꼬치 둘레": PB_R - RF,
         "핀 구멍 위 평평하게 자른 끝": EYE - RF - 0.1, "굴대(걸이 구멍 옆)": R_H - RF, "연결 막대 평면": K.min_wall(link_plan()), "선반 평면": K.min_wall(shelf_plan())}
    th, secs = 1.9, {}
    for q in (-60.0, -25.0, 0.0, 25.0):                                        # 큰 기어를 축을 지나는 면으로 자른 단면(살 사이·살 옆·손잡이 구멍과 살)
        secs[f"큰 기어 {q:g}도"] = K.D.man_slice(driver_local().rotate((0, 0, q)).rotate((90, 0, 0)), 0.0).intersection(box(R_WIN1 - 9.0, -60, 60, 60))
    yz = lambda m, y: K.D.man_slice(m.rotate((90, 0, 0)), y)  # noqa: E731
    for y in (0.0, 1.5, (PAD_Y + YI) / 2, YI + TP / 2, -YO - TP / 2):
        secs[f"팔 앞뒤 {y:.1f}"] = yz(arm_local(), y)
    for y in (0.0, (EAR_Y0 + EAR_Y1) / 2):
        secs[f"통 앞뒤 {y:.1f}"] = yz(sleeve_local(), y)
    for z in (2.0, -12.0, -S_BOT + 14.0, -S_BOT + 5.5):
        secs[f"통 높이 {z:.1f}"] = K.D.man_slice(sleeve_local(), z)
    secs["굴대 가운데"] = yz(spindle_local(), 0.0).intersection(box(-50, -ZB1, 50, 200))
    secs["받침틀에 대는 판"] = back_plan()
    thin = {k: K.D.thin_area(g, th) for k, g in secs.items()}
    bad = {k: round(v, 2) for k, v in thin.items() if v > 0.6}
    return K.row("살 두께 2 mm 이상(치수로, 그리고 큰 기어·팔·통·굴대·판의 입체를 자른 단면으로)", min(w.values()) >= K.MIN_WALL - 1e-6 and not bad, ", ".join(f"{k} {v:.1f}" for k, v in w.items()) + f" mm. 입체를 자른 단면 {len(secs)}곳에서 1.9 mm 보다 얇은 곳 가장 넓어도 {max(thin.values()):.2f} 제곱밀리미터" + (f". 얇은 곳 {bad}" if bad else ""))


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
_OP = [min(rps_at(A_R, mu, 1) for mu in MUS) / RATIO, max(rps_at(A_R, mu, 1) for mu in MUS) / RATIO]
_FU = [min(rps_at(A1, mu, 1) for mu in MUS) / RATIO, max(rps_at(A1, mu, 1) for mu in MUS) / RATIO]
_CUT = ", ".join(f"{a} mm {b}개" for a, b in sorted(_sk_tot().items(), reverse=True))
_ST = [
    f"꼬치를 잘라요. {_CUT}예요. 자른 끝은 사포로 다듬어요. 무대는 뒤판이 똑바로 서게 세워 두고 만들어요.",
    f"{PEG} mm 꼬치 넷을 뒤판 {', '.join(PEG_HOLES)} 구멍에 끝까지 꼭 끼워요. 받침틀(뒤판에 대는 판에 받침이 달린 부품)의 뒷면 구멍 넷을 이 꼬치에 맞춰 앞에서 끼워요. 판이 뒤판에 닿고, 아래 선반이 바닥판에 닿게 밀어요.",
    f"책상 위에서 팔과 연결 막대를 이어요. 공에 난 홈에 연결 막대를 끼우고, 막대의 한쪽 구멍을 팔 가운데의 구멍에 맞춰요. {LPIN} mm 꼬치를 팔, 연결 막대, 팔 차례로 꿰어요. 꼬치 양 끝이 똑같이 나오게 해요. 다른 팔도 똑같이 만들어요.",
    f"미끄럼 통(굴대를 따라 오르내리는 통)을 지레가 아래로 가게 세워요. 두 팔을 마주 보게 놓아요. 팔 위쪽의 좁은 갈래가 다른 팔의 넓은 갈래 안쪽에 들어가요. 연결 막대의 남은 구멍을 통 옆의 귀(구멍 난 판) 사이에 넣고 {SPIN} mm 꼬치를 꿰어요. 양쪽 모두 해요.",
    "이은 묶음을 앞에서 받침틀 안으로 넣어, 통을 아래 선반 구멍 위에 세워요. 두 공을 오므려 잡아요. 굴대(세로로 도는 축)를 작은 기어가 위로 가게 들고 위에서 꽂아요. 위 받침 구멍, 두 팔 사이, 통 구멍을 차례로 지나 선반 구멍 바닥까지 내려요.",
    f"굴대를 돌려 옆으로 뚫린 구멍이 앞을 보게 해요. 묶음을 조금 들어 올려 두 팔 위쪽 구멍을 굴대 구멍에 맞춰요. {HPIN} mm 꼬치를 앞에서 밀어 넣어요. 꼬치 양 끝이 앞뒤 팔 바깥으로 똑같이 조금씩 나오게 해요. 공을 손으로 벌렸다 놓아 가볍게 내려오는지 봐요.",
    f"큰 기어의 긴 축을 오른쪽에서 구동 받침(왼쪽 위의 판 둘) 구멍에 밀어 넣어요. 기어 이가 부딪치면 굴대를 조금 돌려요. 축 왼쪽 끝의 구멍에 {COT} mm 꼬치를 꽂아 가운데에 오게 해요. 이 꼬치가 축이 빠지지 않게 막아요.",
    f"{HANDLE_SK} mm 꼬치를 큰 기어 오른쪽 면의 구멍에 바닥까지 꽂아요. 손잡이예요. 꽂힌 깊이는 {H_DEPTH:g} mm 예요.",
    "손잡이를 처음에는 천천히 돌려요. 공은 오므린 채로 돌아요. 점점 빨리 돌려 1초에 두 바퀴 가까이 되면 두 공이 바깥으로 벌어지고 미끄럼 통이 올라가요. 느리게 돌리면 공이 내려오고 통도 내려와요. 거꾸로 돌려도 똑같아요. "
    "1초에 두 바퀴보다 빨리 돌리지 않아요. 벌어진 공은 바닥판 앞끝보다 앞으로 나와서 돌아요. 도는 공과 맞물린 기어에는 손과 얼굴을 가까이 대지 않아요.",
]
GUIDE = dict(
    principle="원심 조속기는 기계가 얼마나 빨리 도는지를 스스로 알아채는 장치예요(조속기는 빠르기를 고르게 맞추는 장치예요). 세로로 선 굴대에 공 달린 팔 둘이 걸려 있어요. 굴대가 빨리 돌면 공이 바깥으로 나가려고 해요. "
              "버스가 돌 때 몸이 바깥으로 쏠리는 것과 같아요. 이것을 원심력이라고 해요. 공이 벌어지면 팔 가운데에 걸린 연결 막대가 미끄럼 통을 굴대를 따라 끌어 올려요. 느려지면 공과 통이 제 무게로 내려와요. "
              f"그래서 통의 높이를 보면 빠르기를 알 수 있어요. 진짜 증기 기관에서는 이 통이 증기를 여닫는 밸브를 움직여요. 이 모형에서는 통이 {STROKE:.1f} mm 오르내려요. "
              f"손잡이가 1초에 {_OP[0]:.1f}바퀴에서 {_OP[1]:.1f}바퀴쯤이면 벌어지기 시작하고, {_FU[0]:.1f}바퀴에서 {_FU[1]:.1f}바퀴쯤이면 끝까지 벌어져요. 큰 기어가 작은 기어를 돌리기 때문에 굴대는 손잡이보다 {RATIO:g}배 빨리 돌아요.",
    steps=_ST,
    ask=["공이 더 무거우면 더 느리게 돌아도 벌어질까요? 공을 손으로 살짝 들어 보고, 무게가 하는 일이 무엇인지 생각해 봐요.",
         "빨라지면 통이 올라가요. 통에 밸브를 이어 기계가 너무 빨라지지 않게 하려면, 통이 올라갈 때 밸브를 열어야 할까요, 닫아야 할까요?",
         "무대를 눕히고 돌리면 어떻게 될까요? 공이 다시 오므라들까요?"],
    simplify=[
        f"기어 크기를 바꿨어요: 책 그림에는 굴대 위의 기어만 있고, 이것을 돌리는 기어는 안 그려져 있어요. 3D 모델에서는 작은 기어({M_NP}개 이)가 굴대의 큰 기어({M_NC}개 이)를 돌려요. 그러면 굴대가 손잡이보다 느려서 손으로는 공을 벌릴 수 없어요. 그래서 크고 작은 것을 바꾸어, {ND}개 이의 큰 기어가 {NS}개 이의 작은 기어를 돌려요. "
        "베벨 기어(원뿔 모양이라 도는 방향을 직각으로 바꾸는 기어)로 굴대 위쪽을 돌리는 것은 책과 같아요.",
        f"무게로 돌아와요: 책의 장치도 용수철 없이 공과 통의 무게로 돌아와요. 이 모형도 같아요. 그래서 꼭 무대를 세워서 써요. 돌아오게 하는 무게의 힘은 껄끄러운 경우(마찰 계수 0.5)에도 마찰의 {math.floor(return_margin(0.5)[0])}배가 넘어요. "
        "마찰 계수는 얼마나 껄끄러운지를 나타내는 수예요. 속을 덜 채우면 이 여유가 줄고 더 빨리 돌려야 하니 속을 꽉 채워 뽑아요.",
        f"팔과 공을 키웠어요: 3D 모델의 비율과 견주면, 꼬치가 들어갈 자리를 만들고 공을 무겁게 하려고, 걸이에서 공까지를 {M_L:g} mm 에서 {L:.0f} mm 로, 공 지름을 {2 * M_BALL:g} mm 에서 {2 * BR:.0f} mm 로 했어요. 3D 모델은 굴대 양옆에 핀을 하나씩 두어 두 팔을 따로 걸지만, 이 모형은 굴대를 꿰뚫는 꼬치 하나에 두 팔을 함께 걸었어요. "
        f"벌어지는 각은 3D 모델이 {M_A0:g}도에서 {M_A1:g}도, 이 모형이 {A_R:.0f}도에서 {A1:g}도예요. 통이 오르내리는 길이는 3D 모델의 비율로 {M_STROKE:.1f} mm, 이 모형이 {STROKE:.1f} mm 예요.",
        "공 모양을 다듬었어요: 연결 막대가 지나가도록 공 가운데에 홈을 냈어요. 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑으려고 공 아래를 평평하게 잘랐어요. 안쪽은 굴대에 닿는 자리만큼 파냈어요.",
        "두 끝에서 멈춰요: 가장 느릴 때는 공이 굴대에 닿아 멈추고, 가장 빠를 때는 통이 굴대의 턱(굵어지는 곳)에 닿아 멈춰요. 그래서 공이 끝없이 벌어지지 않아요.",
        "밸브 지레는 움직이지 않아요: 책 글에는 통이 오르내리면 이어진 밸브가 움직인다고 적혀 있어요. 하지만 책 그림에는 통과 밸브 지레를 잇는 막대가 없어요. 그래서 3D 모델도 이 모형도 밸브 지레를 멈춰 두었고, 이 모형은 받침틀의 아래 선반과 한 몸으로 만들었어요. 밸브를 여닫는 데까지는 보여 주지 않아요. 통에 달린 짧은 막대는 조절 지레예요. 통과 함께 돌면서 오르내려요.",
        f"통을 길게 했어요: 통이 짧으면 한쪽 공만 밀거나 조절 지레 끝을 들 때 굴대에 끼어요. 그래서 길이를 {S_TOP + S_BOT:.0f} mm 로 하고 가운데는 창을 내어 가볍게 했어요.",
        f"받침을 하나로 합쳤어요: 책 그림에는 받침이 없어요. 3D 모델에 보태 그린 여러 받침을 받침틀 하나로 모아 뒤판에 걸어요. 굴대는 뒤판 앞 {ZC:g} mm 에 있어요. 손잡이를 잡은 손가락이 뒤판에 닿지 않게 하려고 3D 모델의 비율({M_ZC:.0f} mm)보다 앞으로 냈어요. 다 벌어진 공은 바닥판 앞끝보다 {ZC + REACH - 63:.0f} mm 쯤 앞으로 나와요. 손잡이는 책에 없지만 손으로 돌리려고 달았어요.",
        f"헛도는 양이 있어요: 기어 이 사이에 틈이 있어서 손잡이를 거꾸로 돌리기 시작할 때 {math.floor(mesh_window()[0]):.0f}도에서 {math.ceil(max(v[1] for v in mesh_play().values())):.0f}도쯤 헛돌아요. 구멍마다 틈이 있어 통도 위아래로 조금(0.4 mm 쯤) 놀아요. 한 방향으로 돌릴 때는 느껴지지 않아요.",
    ],
    note="모두 서포트 없이 뽑아요. 굴대, 큰 기어, 미끄럼 통, 팔, 연결 막대는 속을 100퍼센트로 채워요. 받침틀은 벽을 4겹으로 하고 속은 30퍼센트 이상 채워요. 굴대와 팔은 바닥에 닿는 곳이 작으니 브림(바닥 둘레에 붙는 얇은 테두리)을 켜고, 다 뽑으면 깨끗이 떼어 내요. "
         "통이 굴대에서 뻑뻑하면 통 구멍을 사포로 다듬어요. 팔과 연결 막대는 꼬치 둘레에서 가볍게 흔들려야 해요. 무대는 꼭 세워서 써요. 1초에 두 바퀴보다 빨리 돌리지 않아요. 돌릴 때는 얼굴을 무대에서 팔 길이만큼 떨어뜨리고, 긴 머리나 끈은 묶어 둬요.",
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
    d.update({k: front(m) for k, m in driver_group(PH0).items()})
    d["받침틀"] = front(frame_solid())
    return d


def _mech(f, a):
    """한 자세를 앞에서 본 그림(뒤에 있는 것부터)"""
    d = _front_pose(a)
    f.path(d["받침틀"], C_FR[0], C_FR[1], 1.0, 0.8)
    for k in ("멈춤 꼬치", "손잡이 꼬치"):
        f.path(d[k], C_SK[0], C_SK[1], 1.0)
    f.path(d["구동 기어"], C_DR[0], C_DR[1], 1.0, 0.95)
    f.path(d["굴대"], C_SH[0], C_SH[1], 1.0, 0.95)
    for k in ("왼 연결 막대", "오른 연결 막대"):
        f.path(d[k], C_LK[0], C_LK[1], 1.0, 0.95)
    f.path(d["미끄럼 통"], C_SL[0], C_SL[1], 1.0, 0.95)
    for k in ("왼팔", "오른팔"):
        f.printed(d[k], 0.9)
    for k in d:
        if k.endswith("핀 꼬치") or k == "걸이 꼬치":
            f.path(d[k], C_SK[0], C_SK[1], 1.0)


def draw_assembly():
    f = K.Fig(1050, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 천천히 돌 때(왼쪽)와 빨리 돌 때(오른쪽), 앞에서 본 모습", "h", "start", px=True)
    sc, oy = 3.3, 56 + 192 * 3.3
    d0, d1 = A_R, A1
    f.at(255, oy, sc)
    f.board(cols=("E", "O"), rows=(1, 15), labels=False)
    for (x, y), h in zip(PEG_XY[1:2], PEG_HOLES[1:2]):
        f.skewer_end(x, y, name=h, dy=8.0)
    _mech(f, d0)
    zs0, zs1 = Y_H + link_geo(d0)[3], Y_H + link_geo(d1)[3]
    f.label(DS_X0 + 8, Y_P + 3, -46, Y_P + 24, "구동 굴대", "start")
    f.label(20.0, Y_P + 24, 30, Y_P + 24, "큰 기어", "start")
    f.label(W_HOLE + 21, Y_P + 1, 46, Y_P + 10, "손잡이", "start")
    f.label(6.0, Y_H + H_AP - 26, 24, Y_H + H_AP - 30, "작은 기어", "start")
    f.label(4.0, Y_H + 1, 24, Y_H + 5, "걸이 꼬치", "start")
    f.label(BX0 + 7, Y_H + BZ0, 32, Y_H + BZ0 + 6, "공 달린 팔", "start")
    f.label(SX, zs0 + 9, 32, zs0 + 9, "연결 막대", "start")
    f.label(SX - 2, zs0 - 8, 32, zs0 - 8, "미끄럼 통", "start")
    f.label(-M_ADJ + 3, zs0 - S_BOT + 2, 24, zs0 - S_BOT + 9, "조절 지레", "start")
    f.label(-M_VALVE + 3, Y_SF - 3, 40, Y_SF - 5, "밸브 지레(선반)", "start")
    f.at(765, oy, sc)
    f.board(cols=("E", "O"), rows=(1, 15), labels=False)
    _mech(f, d1)
    f.arc_arrow(0.0, Y_H + H_AP - 34, 15.0, 200, 340)
    f.line(48, zs0 - S_BOT, 48, zs1 - S_BOT, "arr", False, True)
    f.line(8, zs0 - S_BOT, 50, zs0 - S_BOT, "dim")
    f.line(8, zs1 - S_BOT, 50, zs1 - S_BOT, "dim")
    f.text(47, zs1 - S_BOT + 3, f"{STROKE:.1f} mm 올라감", "s", "middle")
    # 빠르기와 통 높이
    gx, gy, gw, gh = 90, oy + 70, 400, 170
    f.raw(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" fill="#ffffff" stroke="#94a3b8"/>')
    f.text(gx, gy - 10, "손잡이 빠르기(가로)와 미끄럼 통 높이(세로)", "t", "start", px=True)
    X = lambda v: gx + gw * v / 2.2  # noqa: E731
    Y = lambda h: gy + gh - gh * h / 9.0  # noqa: E731
    for v in (0.5, 1.0, 1.5, 2.0):
        f.raw(f'<line x1="{X(v):.1f}" y1="{gy}" x2="{X(v):.1f}" y2="{gy + gh}" stroke="#e2e8f0"/>')
        f.text(X(v), gy + gh + 16, f"1초 {v:g}바퀴", "s", "middle", px=True)
    for h in (0, 4, 8):
        f.text(gx - 6, Y(h) + 4, f"{h} mm", "s", "end", px=True)
    h0 = link_geo(A_R)[3]
    for sg, col, nm in ((1, "#1d4ed8", "빨라질 때"), (-1, "#dc2626", "느려질 때")):
        v = [rps_at(a, 0.3, sg) / RATIO for a in A_LIST]
        pts = [(X(0), Y(0)), (X(v[0]), Y(0))] + [(X(q), Y(link_geo(a)[3] - h0)) for q, a in zip(v, A_LIST)] + [(X(2.2), Y(STROKE))]
        f.raw(f'<polyline fill="none" stroke="{col}" stroke-width="2.2" points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts) + '"/>')
        k = 0 if sg > 0 else 1
        f.raw(f'<line x1="{gx + 14}" y1="{gy + 20 + 20 * k}" x2="{gx + 44}" y2="{gy + 20 + 20 * k}" stroke="{col}" stroke-width="2.2"/>')
        f.text(gx + 50, gy + 24 + 20 * k, nm, "s", "start", px=True)
    lines = ["주황 빗금 = 공 달린 팔 둘(같은 부품)", "노랑 = 연결 막대, 청록 = 미끄럼 통과 조절 지레", "보라 = 굴대와 작은 기어, 파랑 = 큰 기어와 구동 굴대", "초록 = 받침틀, 갈색 = 꼬치",
             f"받침틀은 {', '.join(PEG_HOLES)} 구멍의", f"{PEG} mm 꼬치 넷에 걸려요(판 뒤에 숨어 있어요).", "공과 통은 제 무게로 내려와요. 무대는 꼭 세워서 써요."]
    for i, t in enumerate(lines):
        f.text(540, gy + 8 + 22 * i, t, "t", "start", px=True)
    f.h = gy + gh + 34
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    """부품 여섯 칸과 꼬치 자르기 표"""
    total = sum(p["count"] for p in PARTS)
    f = K.Fig(980, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {total}개)와 꼬치 자르기 표", "h", "start", px=True)
    side = (1, 2, 3, 4)                                     # 옆에서 본 모습으로 그릴 것(나머지는 위에서)
    for i, part in enumerate(PARTS):
        cx, cy = 20 + (i % 3) * 310, 50 + (i // 3) * 330
        f.text(cx, cy + 18, f"{chr(0x2460 + i)} {part['label'].split('(')[0].strip()} {part['count']}개", "t", "start", px=True)
        solid = part["make"]()
        poly = K.D.man_project(solid.rotate((-90, 0, 0))) if i in side else K.D.man_plan(solid)
        x0, y0, x1, y1 = poly.bounds
        sc = min(3.0, 250 / max(x1 - x0, y1 - y0))
        f.at(cx + 155 - (x0 + x1) / 2 * sc, cy + 165 + (y0 + y1) / 2 * sc, sc)
        f.printed(poly, 0.95)
        b = solid.bounding_box()
        f.text(cx + 155, cy + 312, f"가로 {b[3] - b[0]:.0f}, 세로 {b[4] - b[1]:.0f}, 높이 {b[5] - b[2]:.0f} mm({'옆에서' if i in side else '위에서'} 본 모습)", "s", "middle", px=True)
    f.text(20, 730, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치)", "h", "start", px=True)
    y = 756
    for q in SKEWERS:
        f.text(20, y, f"{q['len']} mm {q['count']}개{': ' + ', '.join(q['at']) + ' 구멍' if q['at'] else ''} — {q['use']}", "t", "start", px=True)
        y += 22
    f.text(20, y, "멈춤 고리: 없어요. 더 살 것: 없어요.", "t", "start", px=True)
    f.h = y + 24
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
    d = _front_pose(A_R)
    fr = d["받침틀"]
    arms = [d["왼팔"], d["오른팔"]]
    lks = [d["왼 연결 막대"], d["오른 연결 막대"]]
    tp, bp = [d["왼 위 핀 꼬치"], d["오른 위 핀 꼬치"]], [d["왼 아래 핀 꼬치"], d["오른 아래 핀 꼬치"]]
    sl, sh, hp, dr, ct, hd = d["미끄럼 통"], d["굴대"], d["걸이 꼬치"], d["구동 기어"], d["멈춤 꼬치"], d["손잡이 꼬치"]
    dn = Y_SF - (Y_H + link_geo(A_R)[3] - S_BOT)
    low = [affinity.translate(g, 0, dn) for g in lks + [sl] + arms + tp + bp]
    pg = list(PEG_HOLES)
    S = GUIDE["steps"]
    steps = [
        dict(cap=S[0], text=[(0.0, 90.0, "뒤판이 앞을 봐요")]),
        dict(cap=S[1], new=[fr], sk=pg, stack=[("뒤판", K.BOARD_T, "board"), ("판과 돋을", PB_T, "new")], stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞). 꼬치 끝은 판 속에 숨어요"),
        dict(cap=S[2], new=lks + arms + tp, text=[(0.0, 140.0, "책상 위에서 이어요")]),
        dict(cap=S[3], new=[sl] + bp, old=lks + arms + tp, text=[(0.0, 140.0, "책상 위에서 이어요")]),
        dict(cap=S[4], new=[sh], old=[fr] + low, sk_old=[], arrows=[(26.0, 158.0, 26.0, 130.0)]),
        dict(cap=S[5], new=[hp], old=[fr, sh] + lks + [sl] + arms + tp + bp, arrows=[(-28.0, 62.0, -28.0, 70.0)]),
        dict(cap=S[6], new=[dr, ct], old=[fr, sh] + lks + [sl] + arms + tp + bp + [hp], arrows=[(52.0, Y_P, 32.0, Y_P)]),
        dict(cap=S[7], new=[hd], old=[fr, sh, dr, ct] + lks + [sl] + arms + tp + bp + [hp], arrows=[(62.0, Y_P + 9, 42.0, Y_P + 9)]),
        dict(cap=S[8], old=[fr, sh, dr, ct, hd] + lks + [sl] + arms + tp + bp + [hp], spin=[(0.0, 66.0, 34.0, 200, 340)], arrows=[(46.0, 48.0, 46.0, 60.0)]),
    ]
    return _step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("E", "P"), rows=(1, 15), per_row=3, pw=330, head=Y_P + RPD + 4.0 - (K.Y0 + K.PITCH * 14 + 7),
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 있는 것, 갈색 점 = 이번에 뒤판에 꽂는 꼬치(파란 글자 = 구멍 이름).", "큰 기어는 뒤판 위끝보다 높이 올라와요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    r = {k: to_asm(m) for k, m in rotor(A_R + CLR).items()}
    dg = driver_group(PH0)
    pr = lambda file, m: dict(kind="print", file=file, solid=m)  # noqa: E731
    sk = lambda n, m: dict(kind="skewer", len=n, solid=m)  # noqa: E731
    return dict(
        turn=0,
        view=dict(az=28, el=16, zoom=1.22),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="skewer", len=PEG, at=h, solid=p) for p, h in zip(pegs(), PEG_HOLES)] + [pr("161-frame.stl", frame_solid())]),
            dict(text=T[2], add=[pr("161-arm.stl", r["왼팔"]), pr("161-arm.stl", r["오른팔"]), pr("161-link.stl", r["왼 연결 막대"]), pr("161-link.stl", r["오른 연결 막대"]), sk(LPIN, r["왼 위 핀 꼬치"]), sk(LPIN, r["오른 위 핀 꼬치"])]),
            dict(text=T[3], add=[pr("161-slide.stl", r["미끄럼 통"]), sk(SPIN, r["왼 아래 핀 꼬치"]), sk(SPIN, r["오른 아래 핀 꼬치"])]),
            dict(text=T[4], add=[pr("161-spindle.stl", r["굴대"])]),
            dict(text=T[5], add=[sk(HPIN, r["걸이 꼬치"])]),
            dict(text=T[6], add=[pr("161-driver.stl", dg["구동 기어"]), sk(COT, dg["멈춤 꼬치"])]),
            dict(text=T[7], add=[sk(HANDLE_SK, dg["손잡이 꼬치"])]),
            dict(text=T[8], add=[]),
        ])
