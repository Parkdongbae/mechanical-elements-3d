# 163 물레방아 조속기 2 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m163.ts(키트 src/mm507/kit/k163.ts·k162.ts), 설계표 docs/mm507-sheets/163.md.
# 공 조속기의 슬리브가 꺾인 지레를 흔들고, 지레가 연결 막대로 벨트 갈래를 오르내려 벨트(고무줄)를 풀리 셋(위·아래 고정, 가운데 헐거움) 사이로 옮긴다.
# 건너편에도 같은 높이의 풀리 셋: 아래 풀리는 아래 베벨 기어, 위 풀리는 위 베벨 기어와 한 몸이고, 두 기어가 수문 기어를 서로 반대로 돌린다.
#
# ★ 힘으로 따진 결론(check 「원심력」 줄): 손으로 1초에 2바퀴 돌려도 공이 벌어지는 힘은 공 무게도 못 이겨요(벌어지기 시작하는 빠르기가 훨씬 큼).
#   그래서 다른 손이 지레 손잡이로 「공이 벌어지는 힘」 노릇을 해요. 부품이 이어진 차례와 움직임은 원본과 같아요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z −6~0). 조립 입체는 모두 이 좌표.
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

NO = 163
NAME = "물레방아 조속기 2"
MODEL = "m163"
DEG = math.pi / 180
U = K.UNIT

# ═════════════════ 자리 ═════════════════
XS, ZS = -38.5, 39.3                        # 조속기 굴대(세로축). 뒤판 앞 39.3 = 손가락 자리 13.3 + 손가락 반지름 8 + 손잡이 반지름 18
FAR_HOLE, G1_HOLE, G2_HOLE = "바닥 O3", "바닥 L3", "바닥 L1"
XF, ZF = K.hole(FAR_HOLE)[0], K.hole(FAR_HOLE)[1] - K.BOARD_FRONT      # 건너편 세로축 (40, 35)
XG, ZG1 = K.hole(G1_HOLE)[0], K.hole(G1_HOLE)[1] - K.BOARD_FRONT       # 갈래 안내 꼬치 (10, 35)
ZG2 = K.hole(G2_HOLE)[1] - K.BOARD_FRONT                               # (10, 15)
XP, YP = -22.5, 68.0                        # 지레 받침점
LC, LA = 16.0, 22.0                         # 지레: 슬리브 쪽 팔, 연결 막대 쪽 팔
PEG_HOLES = ("E13", "I13", "E3", "R4")            # 받침틀 걸이 꼬치
PEG_XY = [K.hole(h) for h in PEG_HOLES]

# ═════════════════ 베벨 기어(45도, 1 : 1) — n007 함수 ═════════════════
NT, R = 12, 16.0
MOD = 2 * R / NT
FW = 3.0
ALPHA, ADD, DED, BL = 27.0, 0.65 * MOD, 0.9 * MOD, 0.45
SC = 1 - FW / R

# ═════════════════ 높이(y) ═════════════════
Y_FG = K.BASE_TOP + 4.0                     # 아래 기어 큰 면 = 4 mm 고리 위 12
YB = Y_FG + R                               # 가운데 풀리·수문 기어 축 높이 28
H_BODY = 12.6                               # 기어+풀리 한 몸의 높이
PW = 2 * (R - H_BODY)                       # 풀리 폭 = 풀리 간격 6.8(셋이 맞닿아 쌓임)
P = PW
LAND_R, LAND_H = K.TURN_D / 2 + 2.1, 0.3    # 건너편 기어 끝면의 돋은 테: 헐거운 풀리와 이 좁은 테로만 닿아 덜 끌고 끌려요
RP, CROWN = 10.0, 0.5                       # 풀리 반지름(가운데), 가장자리는 0.5 작게(볼록)
Y_PL = YB - 1.5 * P                         # 조속기 쪽 아래 풀리 밑 = 아래 선반 윗면
Y_PU = YB + 1.5 * P                         # 위 풀리 윗면
TH_MAX = math.asin(P / LA)                  # 지레가 기우는 각

# ═════════════════ 굴대(눕혀 뽑는 D 꼴) ═════════════════
SR, SR2 = 5.0, 4.3                          # 위쪽 반지름, 풀리 자리 반지름
FLAT = SR * math.sqrt(0.5)                  # 평평한 면까지 3.54
CL = 0.2                                    # 구멍 한쪽 틈
CLF = 0.1                                   # D 꼴 평평한 면 쪽 틈(헛도는 각을 줄이게)
Y_FOOT = K.BASE_TOP + 0.3
Y_SHO = Y_PU + 0.3                          # 굵어지는 턱(위 풀리를 위로 못 뜨게)
HR, HA_T, H_DEPTH, HANDLE_SK = 18.0, 10.0, 8.0, 30
HUB_R, HBOSS_R = 7.5, K.FIT_D / 2 + 2.6

# ═════════════════ 조속기(굴대 가운데에서 잰 반지름 방향 u, 높이 v, 옆 방향 t) ═════════════════
E0 = 12.6                                   # 팔 힌지·슬리브 귀 핀이 축에서 떨어진 거리
AL, LL = 15.5, 20.5                         # 힌지~링크 핀, 링크 길이(원본은 1 : 1.17, 여기는 1 : 1.32 — 공이 슬리브 귀를 비키게)
BL_L, BR = 22.5, 6.5                        # 힌지~공 가운데, 공 반지름(가장 벌어져도 뒤판과 1.5 — 굴대·머리·핀 구멍의 놀음 합 0.6 보다 넉넉하게)
EYE = 4.9                                   # 도는 눈 반지름
AT = 5.4                                    # 팔·링크 두께
AG = 0.3                                    # 옆 틈
PIN = 15                                    # 조속기 핀 꼬치 길이
T_LK = -(AT / 2 + AG + AT / 2)              # 링크 가운데 t = −5.3
A_LOW = 19.0                                # 가장 처진 각
S_TRAV = LC * math.sin(TH_MAX)              # 슬리브가 한쪽으로 가는 거리
TUBE_R = SR + CL + 2.2                      # 슬리브 바깥 7.4
DISC_R, DISC_T = 12.0, 3.4                  # 슬리브 원판(지레 끝 갈래가 위아래에서 묾)
EAR_V = 32.0                                # 원판 가운데 → 귀 핀 높이
SL_TOP = EAR_V + 16.5                      # 슬리브 위끝(길게 해서 굴대에 안 끼이게)
Y_EAR0 = YP - S_TRAV + EAR_V                # 가장 낮은 귀 핀 높이
Y_H = Y_EAR0 + AL * math.cos(A_LOW * DEG) + math.sqrt(LL ** 2 - (AL * math.sin(A_LOW * DEG)) ** 2)   # 팔 힌지 높이
HD_UP, HD_DN = 7.4, 5.2                     # 머리 위·아래(힌지에서)
CLIP_T, CLIP_R = 2.6, 7.2
SKIRT_IN, SKIRT_OUT = CLIP_R + 0.4, 10.2
SKIRT_D = 3.4                               # 치마 깊이
CORE = 4.3                                  # 굴대 홈 반지름
Y_CLIP1 = Y_H - HD_DN                       # 멈춤 조각 윗면 = 머리가 얹히는 곳
HEAD_UP = SKIRT_D + 0.3                     # 멈춤 조각을 끼울 때 머리를 들어 올리는 자리
Y_TSB = Y_H + HD_UP + HEAD_UP               # 위 선반 밑
TS_T = 10.0
Y_TS1 = Y_TSB + TS_T
Y_HA = Y_TS1 + 0.3                          # 손잡이 팔 밑
H_TIP = Y_HA + HA_T - H_DEPTH + HANDLE_SK

# ═════════════════ 지레(판 z LZ0~LZ1, 뒤로 굴대) ═════════════════
LZ1 = ZS - TUBE_R - 1.0                     # 판 앞면(슬리브 통과 1.0: 지레가 앞으로 밀리고 기운 몫 + 슬리브 놀음 0.4 보다 큼)
LT = 5.0
LZ0 = LZ1 - LT
LSR, LCORE, LCOL = 5.0, 3.6, 7.0                                   # 지레 굴대 반지름(한 몸)
BOSS_Z = LZ0 - 0.4                          # 받침 통 앞면
LOCK_D = LCORE + CL + K.SKEWER_D / 2          # 잠금 꼬치가 지레 축에서 떨어진 거리
LOCK_Z = 12.0
LOCK_SK = 20
NOSE_R = 3.0
PAD_Z = 1.1                                 # 갈래 코에서 원판에 닿는 앞쪽 폭(굴대에 가까운 곳만 닿게), 뒤쪽은 0.5 깎음
NOSE_G = 0.9                                # 수평일 때 갈래 코 둘과 원판 사이 틈(합)
RH, PH_H = 45.0, 25.8                       # 지레 손잡이 자리: 받침점에서 45, 팔보다 26도쯤 위
LPB = 4.6                                   # 핀·손잡이 구멍 자리 뒤 돋을
LH_SK = 35
LK_Z0 = LZ1 + 0.3                           # 연결 막대
LK_Z1 = LK_Z0 + AT
LPIN = 20

# ═════════════════ 벨트 갈래(안내 꼬치 둘) ═════════════════
FKX = -1.0                                  # 갈래 핀 x
FK_PV = 6.7                                 # 벨트 가운데 → 핀 높이
FK_H, FK_L = 11.0, 12.4                     # 벨트 가운데에서 갈래 통 위끝·아래끝까지
FK_W = 6.0                                  # 갈래 몸 반두께(x)
SLOT = 3.6                                  # 벨트가 지나는 틈
LK_L = YP - (YB + FK_PV)                    # 연결 막대 길이(지레 수평일 때 곧게)
GUIDE_SK = 50
FAR_SK = 50
# 윗받침 판(건너편 꼬치·안내 꼬치 둘의 위끝과 받침 기둥을 묶음)
CAP_Y0, CAP_T = YB + P + FK_PV + 4.8 + 0.4, 5.8
CAP_PIN_R, CAP_PIN_L = 3.0, 8.0

# ═════════════════ 수문 기어 ═════════════════
XPN = XF + R                                # 큰 면 x 56
FLAG_R, FLAG_T, FLAG_H = 18.0, 2.5, 4.0     # 깃발 원판 반지름·두께, 기어 큰 면과 원판 사이 목(건너편 기어 이끝이 지나가게)
POST_X = (70.0, 78.0)                       # 받침 기둥
GATE_SK = 30
GATE_WALL, GATE_TIP = 2.0, 0.2              # 수문 기어 구멍은 이 쪽이 막혀 있음(막힌 살 2). 꼬치 끝이 이 살을 받쳐 기어가 오른쪽으로 못 밀림
GS_X0 = XPN - FW + GATE_WALL + GATE_TIP     # 꼬치 안쪽 끝 55.2
GS_X1 = GS_X0 + GATE_SK                     # 바깥 끝 85.2(기둥 밖으로 7.2 — 손으로 잡고 맞춤)
RING_T = 2.0

# ═════════════════ 받침틀 ═════════════════
PT = 5.0
SHW = 9.5                                   # 선반 반폭
SHELF_F = ZS + 8.8
PEG, PBOSS_R, PBOSS_T = 15, 6.0, 9.0
STOP_T, STOP_G = 8.0, 0.3                   # 지레 멈춤 턱 두께, 끝 자세에서 남는 틈
STOP_Z = LZ0 - 0.6
SK_BACK = K.BOARD_T + 2.0
BAND_W, BAND_T = 2.0, 1.5


# ═════════════════ 입체 도구 ═════════════════
def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, max(8, n // 4))


def cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def ycyl(r, y0, y1, x=0.0, z=0.0, n=48):
    return mf.Manifold.cylinder(y1 - y0, r, r, n).rotate((-90, 0, 0)).translate((x, y0, z))


def xcyl(r, x0, x1, y=0.0, z=0.0, n=48):
    return mf.Manifold.cylinder(x1 - x0, r, r, n).rotate((0, 90, 0)).translate((x0, y, z))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def rev(pts, seg=96):
    p = np.array(pts, float)
    if 0.5 * np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]) < 0:
        p = p[::-1]
    return mf.Manifold.revolve(mf.CrossSection([p]), seg)


def teardrop(cx, cy, r, up=(0.0, 1.0), cap=None):
    """눕혀 뽑는 구멍 단면(위가 45도로 뾰족, cap 을 주면 가운데에서 cap 높이로 평평하게 자름)"""
    ux, uy = up
    k = r * math.sqrt(0.5)
    px, py = -uy, ux
    tip = (cx + ux * r * math.sqrt(2), cy + uy * r * math.sqrt(2))
    g = unary_union([circ(r, cx, cy, 64), Polygon([(cx + ux * k + px * k, cy + uy * k + py * k), tip, (cx + ux * k - px * k, cy + uy * k - py * k)])])
    if cap is not None:
        far = 3 * r
        g = g.intersection(Polygon([(cx + ux * cap + px * far, cy + uy * cap + py * far), (cx + ux * cap - px * far, cy + uy * cap - py * far),
                                    (cx - ux * far - px * far, cy - uy * far - py * far), (cx - ux * far + px * far, cy - uy * far + py * far)]))
    return g


def td(cx, cy, sg):
    """꼭 끼는 가로 구멍(뽑을 때 위 = sg y 쪽이 뾰족, 가운데에서 1.15배에서 평평)"""
    return teardrop(cx, cy, K.FIT_D / 2, up=(0.0, float(sg)), cap=K.FIT_D / 2 * 1.15)


def T(m, a):
    return m.transform(np.array(a, float))


def up(m):
    """축이 z 인 입체 → 축이 y(위)인 입체: (x, y, z) → (x, z, −y)"""
    return T(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])


def down(m):
    """up 의 거꾸로: (x, y, z) → (x, −z, y)"""
    return T(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


def yprism(poly_xz, y0, y1):
    """(x, z) 평면 모양을 y 로 세움"""
    return T(K.prism(poly_xz, y0, y1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


def xprism(poly_zy, x0, x1):
    """(z, y) 평면 모양을 x 로 세움"""
    return T(K.prism(poly_zy, x0, x1), [[0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0]])


def spin(m, psi=0.0, x=XS, z=ZS, dy=0.0):
    """y 축 둘레로 psi 도(위에서 보아 시계 반대 +) 돌려 세로축 자리로"""
    if psi:
        m = m.rotate((0, psi, 0))
    return m.translate((x, dy, z))


def _bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] - pad < q[k + 3] and q[k] - pad < p[k + 3] for k in range(3))


def ovl(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def gap(a, b, lim=40.0):
    return float(a.min_gap(b, lim)) if _bb_hit(a, b, lim) else lim


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 굴대 + 손잡이 팔 ═════════════════
def d_shape(r, flat=FLAT, chamfer=False):
    """평평한 면이 −x 인 D 꼴. chamfer 면 평평한 면 가장자리를 45도로 더 깎아 눕혀 뽑을 때 처지지 않게"""
    g = circ(r, n=128).intersection(box(-flat, -20, 20, 20))
    if chamfer:
        y0 = math.sqrt(max(r * r - flat * flat, 0.0))
        g = g.intersection(Polygon([(-flat, -y0), (-flat + 20, -y0 - 20), (-flat + 20, y0 + 20), (-flat, y0)]))
    return g


@lru_cache(None)
def shaft_local():
    """축 = y, 높이는 조립 y 그대로. 손잡이 팔은 +x 쪽(평평한 면 반대)"""
    m = K.prism(d_shape(SR2, chamfer=True), Y_FOOT, Y_SHO + 0.05)
    m += K.prism(d_shape(SR), Y_SHO, Y_HA + HA_T)
    ring = circ(9.0).difference(circ(CORE))
    m -= K.prism(ring, Y_CLIP1 - CLIP_T - 0.2, Y_CLIP1)
    arm = unary_union([circ(HUB_R), LineString([(0, 0), (HR, 0)]).buffer(HBOSS_R, 32)]).intersection(box(-FLAT, -30, 60, 30))
    m += K.prism(arm, Y_HA, Y_HA + HA_T)
    m -= cyl(K.FIT_D / 2, Y_HA + HA_T - H_DEPTH, Y_HA + HA_T + 1, HR, 0, 48)
    return up(m)


def shaft_print():
    m = down(shaft_local())
    return _place(T(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]).rotate((180, 0, 0)))


def crank_sk():
    return ycyl(K.SKEWER_D / 2, Y_HA + HA_T - H_DEPTH, H_TIP, HR, 0.0, 32)


@lru_cache(None)
def clip_local():
    """굴대 홈에 옆에서 끼우는 ㄷ 꼴 멈춤 조각(축 = y, 윗면 y = 0)"""
    g = circ(CLIP_R).difference(unary_union([circ(CORE + 0.15), box(-CORE - 0.15, 0, CORE + 0.15, 20)]))
    return up(K.prism(g, -CLIP_T, 0.0))


# ═════════════════ 조속기 머리·팔·링크·슬리브 ═════════════════
@lru_cache(None)
def head_local():
    """힌지 높이 v = 0. 팔이 앞뒤 가운데 틈(t = 0)에 들어가요"""
    ro = E0 + K.FIT_D / 2 + 2.05
    m = K.prism(box(-ro, -PIN / 2, ro, PIN / 2), -HD_DN, HD_UP) + cyl(SKIRT_OUT, -HD_DN - SKIRT_D, HD_UP, n=96)
    s = AT / 2 + AG
    for sg in (1, -1):
        m -= bx(*sorted((sg * (E0 - EYE - 0.3), sg * 30)), -s, s, -40, EYE + 0.4)
        m -= bx(*sorted((sg * 6.0, sg * 30)), -s, s, -40, -HD_DN)                  # 치마 자리에서는 틈을 안쪽까지(얇은 끝이 안 남게)
        m -= K.prism(td(sg * E0, 0, -1), -20, 20).rotate((90, 0, 0))
    m -= K.prism(d_shape(SR + CL, FLAT + CLF), -40, 40)
    m -= cyl(SKIRT_IN, -40, -HD_DN)
    return up(m)


def head_print():
    return _place(down(head_local()).rotate((180, 0, 0)))


@lru_cache(None)
def arm_local():
    """팔이 곧게 처진 자세(힌지가 원점, 공이 아래). (u, v, t)"""
    g = unary_union([circ(EYE), LineString([(0, 0), (0, -BL_L)]).buffer(4.0, 24), circ(K.FIT_D / 2 + 2.1, 0, -AL)])
    m = K.prism(g, -AT / 2, AT / 2)
    ball = mf.Manifold.sphere(BR, 96).translate((0, -BL_L, 0))
    m += ball.trim_by_plane((0, 0, 1), -AT / 2)
    m -= cyl(K.TURN_D / 2, -20, 20, n=48)
    m -= cyl(K.FIT_D / 2, -20, 20, 0, -AL, 48)
    return m


def arm_print():
    return _place(arm_local())


@lru_cache(None)
def glink_local():
    g = LineString([(0, 0), (0, -LL)]).buffer(EYE, 32).difference(circ(K.TURN_D / 2)).difference(circ(K.TURN_D / 2, 0, -LL))
    return K.prism(g, T_LK - AT / 2, T_LK + AT / 2)


@lru_cache(None)
def sleeve_local():
    """원판 가운데 v = 0. 귀 핀은 v = EAR_V, u = ±E0"""
    m = cyl(DISC_R, -DISC_T / 2, DISC_T / 2, n=128) + cyl(TUBE_R, -DISC_T / 2, SL_TOP, n=96)
    w = K.FIT_D / 2 + 2.05
    ro = E0 + w
    ear = Polygon([(3.0, EAR_V + w), (ro, EAR_V + w), (ro, EAR_V - w), (TUBE_R - 0.5, EAR_V - w - (ro - TUBE_R + 0.5)), (3.0, EAR_V - w - (ro - TUBE_R + 0.5))])
    e = K.prism(ear, T_LK - PIN / 2, T_LK + PIN / 2)
    v0 = EAR_V - w - (ro - TUBE_R + 0.5)                       # 귀 밑: 옆(t)으로도 45도로 올라가 받침 없이 뽑히게
    e = e ^ xprism(Polygon([(-5.2, v0), (5.2, v0), (25.2, v0 + 20), (25.2, 90), (-25.2, 90), (-25.2, v0 + 20)]), -5, 40)
    e -= bx(E0 - EYE - 0.3, 40, EAR_V - EYE - 0.6, 90, T_LK - AT / 2 - AG, T_LK + AT / 2 + AG)
    e -= K.prism(td(E0, EAR_V, 1), -30, 30)
    m = up(m) + e + e.rotate((0, 180, 0))
    m -= up(cyl(SR + CL, -40, 90, n=96))
    return m


def sleeve_print():
    return _place(down(sleeve_local()))


def gov_angle(th):
    """지레 각 th(라디안, 슬리브 쪽이 올라가면 +) → 슬리브 원판 높이, 팔 각(라디안)"""
    ys = YP + LC * math.sin(th)
    h = Y_H - (ys + EAR_V)                          # 힌지에서 귀 핀까지(같은 세로선)
    return ys, math.acos((AL ** 2 + h ** 2 - LL ** 2) / (2 * AL * h))


# ═════════════════ 풀리 ═════════════════
def rim(r_hole_pts=None):
    return [(RP - CROWN, 0.0), (RP, PW / 2), (RP - CROWN, PW)]


@lru_cache(None)
def pulley_fix_local():
    m = rev([(0, 0)] + rim() + [(0, PW)]) - K.prism(d_shape(SR2 + CL, FLAT + CLF), -1, PW + 1)
    return up(m)


@lru_cache(None)
def pulley_loose_local():
    return up(rev([(SR2 + CL, 0)] + rim() + [(SR2 + CL, PW)]))


@lru_cache(None)
def far_loose_local():
    return up(rev([(K.TURN_D / 2, 0)] + rim() + [(K.TURN_D / 2, PW)]))


@lru_cache(None)
def _profile():
    return K.CM.involute_gear(NT, MOD, alpha=ALPHA, s=math.pi * MOD / 2 - BL, ra=R + ADD, rf=R - DED)


def gear_z(rot=0.0):
    """베벨 기어: 축 z, 큰 면 z = 0, 이는 +z 로 갈수록 작아져 꼭짓점 (0, 0, R) 로 모임"""
    return K.CM.cross_section(affinity.rotate(_profile(), rot, origin=(0, 0))).extrude(FW, 0, 0.0, (SC, SC))


@lru_cache(None)
def far_body_z():
    """베벨 기어 + 풀리(한 몸, 축 z, 큰 면 바닥)"""
    m = gear_z(0.0) + rev([(0, 0), (RP - CROWN, 0), (RP - CROWN, H_BODY - PW)] + [(RP - CROWN, H_BODY - PW), (RP, H_BODY - PW / 2), (RP - CROWN, H_BODY - LAND_H), (LAND_R, H_BODY - LAND_H), (LAND_R, H_BODY)] + [(0, H_BODY)])
    return m - cyl(K.TURN_D / 2, -1, H_BODY + 1, n=64)


@lru_cache(None)
def pinion_z():
    """수문 기어 + 깃발 원판(한 몸, 축 z, 원판이 바닥, 이는 위)"""
    m = gear_z(0.0)
    sb = (R + ADD - FLAG_H * 0.95) / (R + ADD)                  # 이 뒤쪽은 원판까지 45도로 좁아져 받침 없이 뽑혀요
    back = K.CM.cross_section(_profile()).extrude(FLAG_H + 0.05, 0, 0.0, (sb, sb)).rotate((180, 0, 0)).translate((0, 0, 0.0))
    disc = circ(FLAG_R, n=128).difference(unary_union([Polygon([(FLAG_R + 1, -4.0), (FLAG_R + 1, 4.0), (R - 1.0, 0)])]))
    m += K.prism(disc, -FLAG_H - FLAG_T, -FLAG_H) + back
    return m - cyl(K.TURN_D / 2, -10, FW - GATE_WALL, n=64)          # 이 쪽이 막힌 구멍


def pinion_asm(phi=0.0, dx=0.0):
    """축 z → −x(이가 왼쪽). phi 도: 오른쪽 끝에서 왼쪽을 보며 시계 반대 +(= 축 +x 둘레 회전)"""
    m = pinion_z().rotate((0, 0, -phi))
    return T(m, [[0, 0, -1, XPN + dx], [0, 1, 0, YB], [1, 0, 0, ZF]])


def far_low(phi=0.0):
    return spin(up(far_body_z()), phi, XF, ZF, Y_FG)


def far_up(phi=0.0):
    return spin(up(far_body_z()).rotate((180, 0, 0)), phi, XF, ZF, YB + R)


def ring_y(t, y0, x, z):
    return up(K.prism(circ(K.RING_OD / 2, n=64).difference(circ(K.RING_D / 2, n=48)), 0, t)).translate((x, y0, z))


def ring_z(t, z0, x, y):
    return K.prism(circ(K.RING_OD / 2, x, y, 64).difference(circ(K.RING_D / 2, x, y, 48)), z0, z0 + t)


# ═════════════════ 지레 ═════════════════
HX, HY = RH * math.cos(PH_H * DEG), RH * math.sin(PH_H * DEG)


@lru_cache(None)
def lever_plan():
    """받침점이 원점, 수평 자세. 왼쪽 끝은 슬리브 원판을 위아래로 무는 갈래"""
    yn = DISC_T / 2 + NOSE_G / 2 + NOSE_R
    jaw = unary_union([Polygon([(-LC - NOSE_R, 0), (-LC - NOSE_R, yn), (-LC, yn + NOSE_R), (-4.5, 11.2), (6, 9.5), (8, 0)]),
                       Polygon([(-LC - NOSE_R, 0), (-LC - NOSE_R, -yn), (-LC, -yn - NOSE_R), (-4.5, -11.2), (6, -9.5), (8, 0)])])
    body = unary_union([jaw, circ(8.4), LineString([(0, 0), (LA, 0)]).buffer(6.0, 32), LineString([(0, 0), (HX, HY)]).buffer(6.0, 32),
                        circ(NOSE_R, -LC, yn), circ(NOSE_R, -LC, -yn)])
    # 원판이 지나는 자리: 기운 자세마다 원판(가운데가 슬리브 축)이 지레에서 보이는 자리
    xr = math.sqrt(DISC_R ** 2 - (ZS - LZ1) ** 2) + 1.1                 # 지레가 앞으로 밀리고 슬리브가 지레 쪽으로 몰려도 안 닿게
    cuts = []
    for k in range(-20, 21):
        th = TH_MAX * 1.06 * k / 20
        cx, cy = -LC * 1.0, 0.0
        dxw = XS - XP                                   # 원판 가운데(세계) − 받침점
        dyw = LC * math.sin(th)
        ang = th                                        # 지레는 왼끝이 th 만큼 올라가게(시계 방향 th) 돌아요
        px = dxw * math.cos(ang) - dyw * math.sin(ang)
        py = dxw * math.sin(ang) + dyw * math.cos(ang)
        q = box(-30, -DISC_T / 2 - 0.15, xr, DISC_T / 2 + 0.15)
        cuts.append(affinity.translate(affinity.rotate(q, math.degrees(ang), origin=(0, 0)), px, py))
    cut = unary_union(cuts)
    noses = unary_union([circ(NOSE_R, -LC, yn), circ(NOSE_R, -LC, -yn)])
    left = box(-40, -40, -LC, 40)
    b = body.difference(cut.difference(left)).difference(left)
    b = unary_union([b, noses])
    return b.buffer(-0.6, 16).buffer(0.6, 16)


@lru_cache(None)
def lever_local():
    """받침점 (0, 0), z 는 조립 z"""
    m = K.prism(lever_plan(), LZ0, LZ1)
    yn = DISC_T / 2 + NOSE_G / 2 + NOSE_R
    for sg in (1, -1):                                          # 코의 뒤쪽을 깎아 앞쪽 PAD_Z 만 닿게
        m -= bx(-LC - 9, -LC + 7.5, *sorted((sg * (yn - NOSE_R - 1.5), sg * (yn - NOSE_R + 0.5))), LZ0 - 1, LZ1 - PAD_Z)
    m += cyl(LCOL, LZ0 - 0.25, LZ0 + 0.1, n=96)                 # 받침 통 앞면에 닿는 얇은 테(반지름을 작게 해 마찰 팔을 줄임)
    s = cyl(LSR, 0.6, LZ0 + 0.1, n=96)
    gw = K.SKEWER_D / 2 + 0.3
    g1 = (K.SKEWER_D / 2 + 0.15) * math.sqrt(2) - (LOCK_D - LCORE)       # 45도 뒤 벽이 꼬치와 0.15 떨어지게(지레가 앞으로 덜 밀리게)
    m += s - rev([(LCORE, LOCK_Z + gw), (LSR + 1, LOCK_Z + gw), (LSR + 1, LOCK_Z - g1 - LSR - 1 + LCORE), (LCORE, LOCK_Z - g1)])     # 뒤쪽 벽은 45도(받침 없이)
    for x, y in ((LA, 0.0), (HX, HY)):
        m += cyl(K.FIT_D / 2 + 2.2, LZ0 - LPB, LZ0 + 0.1, x, y)
        m -= cyl(K.FIT_D / 2, LZ0 - LPB - 1, LZ1 + 1, x, y, 48)
    return m


def lever_asm(th=0.0):
    """th(라디안) > 0: 슬리브 쪽 끝이 올라가고 손잡이 쪽이 내려감(빠름)"""
    return lever_local().rotate((0, 0, -math.degrees(th))).translate((XP, YP, 0))


def lever_print():
    return _place(lever_local().rotate((180, 0, 0)))


def lpt(th, x, y):
    c, s = math.cos(th), math.sin(th)
    return XP + x * c + y * s, YP - x * s + y * c


# ═════════════════ 연결 막대·갈래 ═════════════════
@lru_cache(None)
def link_local():
    g = LineString([(0, 0), (0, -LK_L)]).buffer(EYE, 32).difference(circ(K.TURN_D / 2)).difference(circ(K.TURN_D / 2, 0, -LK_L))
    return K.prism(g, LK_Z0, LK_Z1)


def fork_y(th):
    """벨트 가운데 높이: 연결 막대(길이 LK_L)로 이어진 지레 핀 → 갈래 핀"""
    ax, ay = lpt(th, LA, 0.0)
    return ay - math.sqrt(LK_L ** 2 - (FKX - ax) ** 2) - FK_PV


def link_asm(th):
    ax, ay = lpt(th, LA, 0.0)
    yb = fork_y(th) + FK_PV
    ang = math.degrees(math.atan2(FKX - ax, ay - yb))
    return link_local().rotate((0, 0, ang)).translate((ax, ay, 0))


def strand_z(x, side):
    """벨트 두 가닥(앞 +1, 뒤 −1)의 z (위에서 본 바깥 공통 접선)"""
    t = (x - XS) / (XF - XS)
    zc = ZS + (ZF - ZS) * t
    return zc + side * (RP + BAND_T / 2) / math.cos(math.atan2(ZF - ZS, XF - XS))


@lru_cache(None)
def fork_local():
    """벨트 가운데 높이가 v = 0. (x, z 는 조립 그대로)"""
    h = SLOT / 2
    zf, zr = strand_z(XG, 1), strand_z(XG, -1)
    r1 = K.TURN_D / 2 + 2.3
    prof = unary_union([
        box(ZG1 - r1, -FK_L, ZG1 + r1, FK_H),                       # 가운데 통
        box(ZG1, h, zf + 4.0, h + 4.0), box(ZG1, -h - 4.0, zf + 4.0, -h),       # 앞 갈래
        box(ZG1, h, LK_Z1 + 10.3, FK_PV + EYE - 0.1),               # 갈래 핀 자리
        box(ZG2 - r1, h, ZG1, FK_H),                                # 뒤로 가는 다리와 뒤 통
        box(zr - 4.0, -h - 4.0, ZG1, -h),                           # 뒤 아래 갈래
    ])
    m = xprism(prof, XG - FK_W, XG + FK_W)
    lug = box(LK_Z1 + 0.3, h, LK_Z1 + 0.3 + 10.0, FK_PV + EYE - 0.1)
    m += xprism(lug, FKX - K.FIT_D / 2 * 1.15 - 2.1, XG - FK_W + 0.1)
    for z in (ZG1, ZG2):
        m -= yprism(teardrop(XG, z, K.TURN_D / 2, up=(-1.0, 0.0), cap=FK_W - 2.0), -40, 40)
    m -= K.prism(teardrop(FKX, FK_PV, K.FIT_D / 2, up=(-1.0, 0.0), cap=K.FIT_D / 2 * 1.15), LK_Z1 - 5, LK_Z1 + 0.3 + 11.0)
    return m


def fork_asm(yb):
    return fork_local().translate((0, yb, 0))


def fork_print():
    return _place(T(fork_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


# ═════════════════ 받침틀 ═════════════════
@lru_cache(None)
def ball_sweep():
    """공이 지나는 둘레: (가장 큰 반지름, 아래 y, 위 y)"""
    r, lo, hi = 0.0, 1e9, -1e9
    for k in range(-10, 11):
        ys, al = gov_angle(TH_MAX * k / 10)
        r = max(r, math.hypot(E0 + BL_L * math.sin(al) + BR, 0))
        yc = Y_H - BL_L * math.cos(al)
        lo, hi = min(lo, yc - BR), max(hi, yc + BR)
    return r, lo, hi


def stop_blocks():
    """지레 핀 뒤 돋을(반지름 rb)이 양 끝 자세에서 STOP_G 를 남기고 닿는 턱: (x 범위), 느림 쪽 턱 밑, 빠름 쪽 턱 위"""
    rb = K.FIT_D / 2 + 2.2
    xm = XP + LA * math.cos(TH_MAX)
    return (xm - 5.0, xm + 5.0), YP + LA * math.sin(TH_MAX) + rb + STOP_G, YP - LA * math.sin(TH_MAX) - rb - STOP_G


CAP_PX = POST_X[0] + 5.5


@lru_cache(None)
def cap_plan():
    """위에서 본 윗받침 판 (x, z)"""
    w = 5.2
    return unary_union([LineString([(XG, ZG1), (XG, ZG2), (XF, ZF), (CAP_PX, ZF)]).buffer(w, 24), LineString([(XG, ZG1), (XF, ZF)]).buffer(w, 24)])


@lru_cache(None)
def cap_solid():
    m = yprism(cap_plan(), CAP_Y0, CAP_Y0 + CAP_T)
    m += ycyl(5.2, YB + R + 0.3, CAP_Y0 + 0.1, XF, ZF)
    for x, z in ((XG, ZG1), (XG, ZG2), (XF, ZF)):
        m -= ycyl(K.FIT_D / 2, 0, GUIDE_SK + 0.4, x, z)             # 막힌 구멍(꼬치 위끝을 덮음)
    return m + ycyl(CAP_PIN_R, CAP_Y0 - CAP_PIN_L, CAP_Y0 + 0.1, CAP_PX, ZF)


def cap_print():
    return _place(down(cap_solid()).rotate((180, 0, 0)))


def frame_plan():
    r, lo, hi = ball_sweep()
    yt = Y_TS1 + 3.0
    left, right = -67.0, 7.0
    g = unary_union([box(left, K.BASE_TOP, right, yt), box(right - 1, K.BASE_TOP, CAP_PX + 6.5, 57.0)])
    hw = math.sqrt(max(r * r - (ZS - PT - 1.6) ** 2, 0)) + 1.0
    win = box(XS - hw, lo - 2.0, XS + hw, hi + 2.0)
    low = box(XS + SHW + 9.0, 17.0, POST_X[0] - 8.0, 41.0)
    lft = box(left + 9, 50.0, XP - 19.0, lo - 11.0)
    return g.difference(unary_union([win, low, lft])).buffer(-1.5, 12).buffer(3.0, 12).buffer(-1.5, 12)


@lru_cache(None)
def frame_solid():
    m = K.prism(frame_plan(), 0.0, PT)
    c = 5.0
    f = SHELF_F
    sh = Polygon([(XS - SHW, 0), (XS + SHW, 0), (XS + SHW, f - c), (XS + SHW - c, f), (XS - SHW + c, f), (XS - SHW, f - c)])
    m += yprism(sh, K.BASE_TOP, Y_PL) + yprism(sh, Y_TSB, Y_TS1)
    m += bx(XP - 9.6, XP + LOCK_D + K.FIT_D / 2 + 2.1, YP - 9.6, YP + 9.6, 0, BOSS_Z)
    m += bx(POST_X[0], POST_X[1], YB - 7.0, YB + 7.0, 0, ZF + 6.6)
    m += bx(CAP_PX - 6.5, CAP_PX + 6.5, YB + 6.9, CAP_Y0 - 0.2, 0, ZF + 6.6)
    (sx0, sx1), slow, fast = stop_blocks()
    m += bx(sx0, sx1, slow, slow + STOP_T, 0, STOP_Z) + bx(sx0, sx1, fast - STOP_T, fast, 0, STOP_Z)
    for x, y in PEG_XY:
        m += cyl(PBOSS_R, 0, PBOSS_T, x, y)
    m -= yprism(teardrop(CAP_PX, ZF, CAP_PIN_R + 0.15), CAP_Y0 - 0.2 - CAP_PIN_L - 0.5, CAP_Y0 + 5)
    m -= yprism(teardrop(XS, ZS, SR2 + CL), 0, Y_PL + 1)
    m -= yprism(teardrop(XS, ZS, SR + CL), Y_TSB - 1, Y_TS1 + 1)
    m -= cyl(LSR + CL, -1, BOSS_Z + 1, XP, YP, 96)
    m -= yprism(td(XP + LOCK_D, LOCK_Z, 1), YP - 9.6 + 2.2, YP + 20)
    m -= bx(XP + 3.4, XP + LOCK_D, YP - 5.2, YP + 5.2, LOCK_Z - K.FIT_D / 2 + 0.22, LOCK_Z + K.FIT_D / 2 * 1.15 - 0.02)       # 두 구멍이 만나는 얇은 모서리를 없앰
    m -= xprism(teardrop(ZF, YB, K.FIT_D / 2, up=(1.0, 0.0)), POST_X[0] - 1, POST_X[1] + 1)
    for x, y in PEG_XY:
        m -= cyl(K.FIT_D / 2, -1, PBOSS_T + 1, x, y, 48)
    return m


def frame_print():
    return _place(frame_solid())


# ═════════════════ 꼬치 ═════════════════
SKR = K.SKEWER_D / 2


def pegs():
    return [cyl(SKR, -SK_BACK, -SK_BACK + PEG, x, y, 32) for x, y in PEG_XY]


def lock_sk():
    y0 = YP - 9.6 + 2.2
    return ycyl(SKR, y0, y0 + LOCK_SK, XP + LOCK_D, LOCK_Z, 32)


def statics():
    return dict(_statics())


@lru_cache(None)
def _statics():
    st = {"뒤판": bx(*K.BOARD_X, *K.BOARD_Y, -K.BOARD_T, 0.0), "바닥판": bx(-120, 120, 0, K.BASE_TOP, -33, 63),
          "받침틀": frame_solid(), "지레 잠금 꼬치": lock_sk(),
          "건너편 꼬치": ycyl(SKR, 0, FAR_SK, XF, ZF, 32), "건너편 아래 고리": ring_y(4.0, K.BASE_TOP, XF, ZF), "윗받침 판": cap_solid(),
          "앞 안내 꼬치": ycyl(SKR, 0, GUIDE_SK, XG, ZG1, 32), "뒤 안내 꼬치": ycyl(SKR, 0, GUIDE_SK, XG, ZG2, 32),
          "수문 꼬치": xcyl(SKR, GS_X0, GS_X1, YB, ZF, 32)}
    for i, p in enumerate(pegs()):
        st[f"걸이 꼬치 {i + 1}"] = p
    return tuple(st.items())


def pfix_print():
    return _place(down(pulley_fix_local()))


def ploose_print():
    return _place(down(pulley_loose_local()))


def floose_print():
    return _place(down(far_loose_local()))


def clip_print():
    return _place(down(clip_local()))


def pinion_print():
    return _place(pinion_z())


PH_LOW, PH_UP, PH_PIN = 0.0, 0.0, 15.0


def pose(th, psi=0.0, gate=0.0):
    """th 지레 각(라디안, + 빠름), psi 굴대 각(도), gate 수문 기어 각(도). 움직이는 입체 dict"""
    ys, al = gov_angle(th)
    a = math.degrees(al)
    d = {"굴대·손잡이 팔": spin(shaft_local(), psi), "손잡이 꼬치": spin(crank_sk(), psi),
         "멈춤 조각": spin(clip_local(), psi, dy=Y_CLIP1 - 0.02), "조속기 머리": spin(head_local(), psi, dy=Y_H),
         "슬리브": spin(sleeve_local(), psi, dy=ys),
         "아래 고정 풀리": spin(pulley_fix_local(), psi, dy=Y_PL), "헐거운 풀리": spin(pulley_loose_local(), 0, dy=Y_PL + PW),
         "위 고정 풀리": spin(pulley_fix_local(), psi, dy=Y_PL + 2 * PW)}
    for k, nm in ((0, "오른"), (180, "왼")):
        arm = arm_local().rotate((0, 0, a)).translate((E0, Y_H, 0))
        lx, ly = E0 + AL * math.sin(al), Y_H - AL * math.cos(al)
        lk = glink_local().rotate((0, 0, -math.degrees(math.asin(AL * math.sin(al) / LL)))).translate((lx, ly, 0))
        p1 = cyl(SKR, -PIN / 2, PIN / 2, E0, Y_H, 32)
        p2 = cyl(SKR, T_LK - AT / 2 - 2.0, T_LK - AT / 2 - 2.0 + PIN, lx, ly, 32)
        p3 = cyl(SKR, T_LK - PIN / 2, T_LK + PIN / 2, E0, ys + EAR_V, 32)
        for n_, s_ in (("팔과 공", arm), ("링크", lk), ("팔 핀", p1), ("링크 핀", p2), ("귀 핀", p3)):
            d[f"{nm} {n_}"] = spin(s_, psi + k)
    yb = fork_y(th)
    ax, ay = lpt(th, LA, 0)
    hx, hy = lpt(th, HX, HY)
    d.update({"지레": lever_asm(th), "지레 핀": cyl(SKR, LZ0 - LPB, LZ0 - LPB + LPIN, ax, ay, 32), "지레 핀 고리": ring_z(2.0, LK_Z1 + 0.3, ax, ay),
              "지레 손잡이 꼬치": cyl(SKR, LZ0 - LPB, LZ0 - LPB + LH_SK, hx, hy, 32),
              "연결 막대": link_asm(th), "벨트 갈래": fork_asm(yb), "갈래 핀": cyl(SKR, LK_Z0, LK_Z0 + PIN, FKX, yb + FK_PV, 32),
              "수문 기어": pinion_asm(PH_PIN + gate), "아래 기어·풀리": far_low(PH_LOW + gate), "위 기어·풀리": far_up(PH_UP - gate),
              "건너편 헐거운 풀리": spin(far_loose_local(), 0, XF, ZF, Y_FG + H_BODY)})
    return d


# ═════════════════ 힘: 상수 ═════════════════
G9, HAND_N, PLA, BAMBOO = 9.81, 10.0, 1.24, 0.7
MUS = (0.2, 0.3, 0.5)
LIM_ACROSS, LIM_ALONG, LIM_SK = 9.09, 13.6, 31.8
PEG_LIM = 13.6
FING_D, FING_LEN, FING_GAP = 16.0, 15.0, 13.2
PINCH_LIM = 140.0 / 4 / 1.1                 # n130 방식: 손가락이 4분의 1 눌린 자리에서 누르는 힘
BAND_NAT = (150.0, 180.0)                   # 사 올 고무줄 한 바퀴 둘레
BAND_E, BAND_A = (1.0, 2.0), (1.5, 4.0)     # 고무 굳기 범위(뉴턴 / 제곱밀리미터, n132 와 같음)와 고무줄 단면 넓이(1 곱하기 1.5 ~ 2 곱하기 2 mm)


def band_len():
    d = math.hypot(XF - XS, ZF - ZS)
    return 2 * d + 2 * math.pi * (RP + BAND_T / 2)


def band_tension():
    """한 가닥 당김 범위(n132 와 같은 셈): 고무는 늘인 비 λ 에서 응력 E/3 (λ − 1/λ²)"""
    f = lambda e, a, nat: e / 3 * (band_len() / nat - (nat / band_len()) ** 2) * a          # noqa: E731
    return f(BAND_E[0], BAND_A[0], BAND_NAT[1]), f(BAND_E[1], BAND_A[1], BAND_NAT[0])


def capsule_loop(p0, p1, r, n=48):
    """(glm) 같은 반지름 두 원을 감는 고무줄 가운데 선 (x, z)"""
    a = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
    return [(c[0] + r * math.cos(a + b + math.pi * i / (n - 1)), c[1] + r * math.sin(a + b + math.pi * i / (n - 1))) for c, b in ((p0, math.pi / 2), (p1, -math.pi / 2)) for i in range(n)]


def loop_inside(pts, q):
    """(glm) 점 q 가 닫힌 고리 안에 있는지(감긴 수)"""
    ang = 0.0
    for (x0, z0), (x1, z1) in zip(pts, pts[1:] + pts[:1]):
        ax, az, bx_, bz = x0 - q[0], z0 - q[1], x1 - q[0], z1 - q[1]
        ang += math.atan2(ax * bz - az * bx_, ax * bx_ + az * bz)
    return abs(ang) > math.pi


def lay_ends():
    """2단계에서 벨트 갈래 두 틈에 끼워 늘어뜨린 고무줄(안 늘어남, 가장 긴 것)의 두 끝: 오른쪽 끝이 건너편 꼬치에 안 걸리게 왼쪽으로 치워 둠"""
    r = RP + BAND_T / 2
    d = (BAND_NAT[1] - 2 * math.pi * r) / 2
    x1 = XF - K.RING_OD / 2 - 3.0 - r - BAND_T
    zc = lambda x: ZS + (ZF - ZS) * (x - XS) / (XF - XS)                        # noqa: E731
    return (x1 - d, zc(x1 - d)), (x1, zc(x1))


def belt_shift():
    """갈래가 벨트를 옆 풀리로 옮길 때: (갈래가 벨트 두 가닥을 옆으로 미는 힘, 조속기 쪽 풀리가 두 바퀴 돈 뒤 덜 옮겨진 거리, 볼록한 비탈의 기울기).
    도는 풀리에는 벨트가 들어오는 쪽 줄이 비스듬한 만큼 옆으로 감겨서, 덜 옮겨진 거리가 (감긴 길이 ÷ 갈래까지 거리)의 지수로 줄어요"""
    a, b = XG - XS, XF - XG
    return 2 * band_tension()[1] * P * (1 / a + 1 / b), P * math.exp(-4 * math.pi * (RP + BAND_T / 2) / a), CROWN / (PW / 2 - LAND_H)


def belt_rest():
    """벨트가 늘 당기는 힘(가장 센 고무줄 두 가닥)으로 생기는 쉬는 응력: 이름 → (응력, 기준 = 짧은 때 한도의 5분의 1 — 오래 두어 처지는 것까지)"""
    f, yb0, yt0 = 2 * band_tension()[1], (K.BASE_TOP + Y_PL) / 2, Y_TS1
    a, c, tot = YB - K.BASE_TOP, CAP_Y0 - YB, CAP_Y0 - K.BASE_TOP
    return {"굴대": (f * (YB - yb0) * (yt0 - YB) / (yt0 - yb0) / _w_round(SR2 + FLAT), LIM_ALONG / 5), "건너편 꼬치": (f * a * c / tot / _w_round(K.SKEWER_D), LIM_SK / 5),
            "아래 선반 뿌리": (f * (XS + SHW - XS) / _w_rect(ZS - PT, 2 * SHW) + f * (ZS - PT) / _w_rect(Y_PL - K.BASE_TOP, 2 * SHW), LIM_ACROSS / 5)}


def hook_stretch():
    """건너편 꼬치 위끝을 넘겨 걸 때 고무줄 길이 ÷ 안 늘인 둘레(가장 짧은 고무줄)"""
    up_ = FAR_SK + 2.0 + PW / 2 - YB
    a, b = math.hypot(XG - XS, ZG1 - ZS), XF - XG
    return (2 * a + 2 * math.hypot(b, up_) + 2 * math.pi * (RP + BAND_T / 2)) / BAND_NAT[0]


@lru_cache(None)
def belt_route():
    """고무줄 거는 길: (갈래 틈에 옆으로 밀어 넣을 때 겹침, 고무줄을 끼운 갈래를 내릴 때 겹침, 처음·마지막 고리 안팎)"""
    f, st = fork_asm(YB), statics()
    ins = 0.0
    for sd in (1, -1):
        z = strand_z(XG, sd)
        for k in range(16):
            ins = max(ins, ovl(f, bx(XG - 14, XG + 14, YB - BAND_W / 2, YB + BAND_W / 2, z - BAND_T / 2 + sd * k, z + BAND_T / 2 + sd * k)))
    lay = band_solid(*lay_ends(), RP + 0.02, YB, YB, BAND_W, BAND_T, 96)
    low = ovl(lay, f)
    for y in range(60, -1, -3):
        low = max([low] + [ovl(lay.translate((0, y, 0)), st[k]) for k in ("받침틀", "뒤판", "앞 안내 꼬치", "뒤 안내 꼬치")])
    pts = {"앞 안내 꼬치": (XG, ZG1), "뒤 안내 꼬치": (XG, ZG2), "건너편 꼬치": (XF, ZF), "수문 기어": (XPN, ZF)}
    a, b = capsule_loop(*lay_ends(), RP), capsule_loop((XS, ZS), (XF, ZF), RP + BAND_T / 2)
    return ins, low, {k: loop_inside(a, q) for k, q in pts.items()}, {k: loop_inside(b, q) for k, q in pts.items()}


def kg(m):
    return float(m.volume()) * 1e-6 * PLA


SK_KG_MM = math.pi * SKR ** 2 * 1e-6 * BAMBOO


@lru_cache(None)
def gov_mass():
    """(부품 이름, 질량 kg, 무게중심 (u, v)) — 팔(핀 포함), 링크(핀 없음), 슬리브(귀 핀 포함)"""
    a, b = K.to_mesh(arm_local()), K.to_mesh(glink_local())
    ma, mp = kg(arm_local()), SK_KG_MM * PIN
    ca = np.array(a.center_mass[:2]) * ma + np.array([0, -AL]) * mp
    return ma + mp, ca / (ma + mp), kg(glink_local()), np.array(b.center_mass[:2]), kg(sleeve_local()) + 2 * mp


def gov_state(al):
    """팔 각 al 에서 (위치 에너지 mJ, 세로축 둘레 관성(점질량) kg mm²)"""
    ma, ca, ml, cl, ms = gov_mass()
    be = math.asin(AL * math.sin(al) / LL)
    rot = lambda p, a: (p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a))   # noqa: E731
    ua, va = rot(ca, al)
    ul, vl = rot(cl, -be)
    ua, va = E0 + ua, Y_H + va
    ul, vl = E0 + AL * math.sin(al) + ul, Y_H - AL * math.cos(al) + vl
    ys = Y_H - AL * math.cos(al) - LL * math.cos(be)
    return G9 * (2 * ma * va + 2 * ml * vl + ms * ys), 2 * ma * ua ** 2 + 2 * ml * ul ** 2


def open_rps(al, h=1e-3):
    """마찰이 전혀 없을 때 공이 이 각에 떠 있으려면 필요한 빠르기(1초에 몇 바퀴). 지레·연결 막대·갈래·벨트 무게는 뺌"""
    v0, j0 = gov_state(al - h)
    v1, j1 = gov_state(al + h)
    return math.sqrt(2 * (v1 - v0) * 1e3 / (j1 - j0)) / (2 * math.pi)


def lever_moment(th, h=1e-3):
    """손을 뗐을 때 무게가 지레를 돌리려는 돌림힘(N·mm, + = 빠름 쪽: 슬리브가 올라가는 쪽). 조속기·지레·연결 막대·갈래 무게를 모두 넣어 위치 에너지로"""
    def pot(t):
        ys, al = gov_angle(t)
        v = gov_state(al)[0]
        d = pose(t)
        for k in ("지레", "연결 막대", "벨트 갈래"):
            v += G9 * kg(d[k]) * float(K.to_mesh(d[k]).center_mass[1])
        for k in ("지레 핀", "지레 손잡이 꼬치", "갈래 핀"):
            v += G9 * float(d[k].volume()) * 1e-6 * BAMBOO * float(K.to_mesh(d[k]).center_mass[1])
        return v
    return -(pot(th + h) - pot(th - h)) / (2 * h)


# ═════════════════ 벨트 구동 ═════════════════
@lru_cache(None)
def belt_drive():
    """마찰·고무줄 당김마다: (고무줄이 안 미끄러지고 끌 수 있는 돌림힘) ÷ (건너편 기어 셋을 돌리는 데 드는 돌림힘). 그리고 알맞음에서 수문 기어가 끌려가지 않는 여유"""
    wl, wf, wg = (G9 * kg(m) for m in (far_body_z(), far_loose_local(), pinion_z()))
    r_in, r_out, r_b = K.RING_D / 2, K.RING_OD / 2, K.TURN_D / 2
    out = {}
    for mu in MUS:
        e = math.exp(mu * math.pi)
        for t in band_tension():
            cap = 2 * t * (e - 1) / (e + 1) * (RP - CROWN)
            need = mu * ((2 * wl + wf) * r_out + (wf + wl) * LAND_R + wl * LAND_R + 2 * t * r_b + wg * r_b) * 1.35      # 마지막 1.35 = 베벨 이 두 번 맞물림 손실
            out[(mu, round(t, 2))] = cap / need
    # 알맞음: 건너편 헐거운 풀리가 돌며 아래 기어는 (자기 + 위 기어) 무게로, 위 기어는 위 기어 무게로 같은 쪽으로 끎. 두 기어는 거꾸로만 돌 수 있어 차이만 남음
    # 가장 나쁘게: 아래쪽 테에는 바깥 끝, 위쪽 테에는 안쪽 끝으로만 닿을 때
    drag = (wf + wl) * LAND_R - wl * r_b
    hold = (2 * wl + wf) * r_in + wg * r_b
    return out, hold / drag, (wl, wf, wg)


@lru_cache(None)
def coast_deg(rps=2.0):
    """벨트가 헐거운 풀리로 옮겨진 뒤 수문 기어 묶음이 제 기세로 더 도는 각(도), 마찰이 가장 작을 때"""
    J = 0.0
    for m in (far_body_z(), far_body_z(), pinion_z()):
        tm = K.to_mesh(m)
        J += float(tm.moment_inertia[2][2]) * 1e-6 * PLA                  # kg mm²
    wl, wf, wg = belt_drive()[2]
    tq = min(MUS) * ((2 * wl + wf) * K.RING_D / 2 + wg * K.TURN_D / 2)    # N·mm
    return math.degrees(0.5 * J * (2 * math.pi * rps) ** 2 * 1e-3 / tq)


# ═════════════════ 안 잠김(모든 접촉 같은 마찰) ═════════════════
def slide_need(mu, y1, y2, r, F, Pt, extra=0.0):
    """세로 기둥(반지름 r, 원점)에 끼운 구멍(높이 y1~y2)의 부품을 힘 F 로 점 Pt 에서 밀 때: 양 끝이 기둥에 기대는 힘을 풀어
    (마찰이 버티는 힘 − 미는 힘) ÷ 미는 힘. 0 이상이면 잠김. 끝 마찰이 만드는 돌림힘도 넣고, extra = 다른 곳(둘째 안내)이 더하는 옆 힘"""
    F, Pt = np.array(F, float), np.array(Pt, float)
    s = np.sign(F[1])
    n1 = n2 = np.zeros(3)
    ps = [np.array([0, y1, 0.0]), np.array([0, y2, 0.0])]
    for _ in range(60):
        # 기둥이 부품에 주는 옆 힘 n1, n2: 힘 합 = 0, 원점(y1) 둘레 돌림힘 합 = 0
        M = np.cross(Pt - ps[0], F)
        for n in (n1, n2):
            a = np.linalg.norm(n)
            if a > 1e-12:
                p = (ps[0] if n is n1 else ps[1]) + r * (-n / a) * -1.0      # 기둥 겉면에서 부품에 닿는 곳(힘을 받는 쪽)
                M = M + np.cross(p - ps[0], np.array([0, -s * mu * a, 0]))
        L = y2 - y1
        # (0, L, 0) × n2 = (L n2z, 0, −L n2x) = −M(x, z 성분)
        new2 = np.array([M[2] / L, 0.0, -M[0] / L])
        new1 = np.array([-F[0], 0, -F[2]]) - new2
        n1, n2 = 0.5 * n1 + 0.5 * new1, 0.5 * n2 + 0.5 * new2
    tot = mu * (np.linalg.norm(n1) + np.linalg.norm(n2) + extra)
    return tot / abs(F[1]) - 1.0


def _bis(bad, lo=0.05, hi=3.0, it=22):
    if not bad(hi):
        return hi
    for _ in range(it):
        mid = (lo + hi) / 2
        if bad(mid):
            hi = mid
        else:
            lo = mid
    return lo


@lru_cache(None)
def lock_sleeve():
    """코 하나만 닿고(둥근 코가 기운 만큼 비킨 자리, 굴대에서 가장 먼 곳), 그 코가 원판을 옆으로 끄는 마찰(16 방향)을 함께. 돌려주는 것: (옆 마찰 함께, 옆 마찰 없이)"""
    z = -(ZS - (LZ1 - PAD_Z))
    pts = [(x, sg * DISC_T / 2, z) for x in (-NOSE_R * math.sin(TH_MAX), 0.0, NOSE_R * math.sin(TH_MAX)) for sg in (1, -1)]

    def bad(mu, side=True):
        for p in pts:
            s = -1.0 if p[1] > 0 else 1.0
            fr = [(0.0, 0.0)] + ([(math.cos(k * math.pi / 8), math.sin(k * math.pi / 8)) for k in range(16)] if side else [])
            if any(slide_need(mu, -DISC_T / 2, SL_TOP, SR, (mu * a, s, mu * b), p) >= 0 for a, b in fr):
                return True
        return False
    return _bis(bad), _bis(lambda m: bad(m, False))


@lru_cache(None)
def lock_fork():
    """연결 막대가 갈래 핀을 미는 힘(막대 기울기·핀 마찰만큼 어느 쪽으로든 비스듬히). 앞 안내 구멍 양 끝이 기울기를 막고, 비틀림은 앞뒤 안내가 나눔"""
    tilt = max(abs(math.atan((FKX - lpt(TH_MAX * k / 20, LA, 0)[0]) / LK_L)) for k in range(-20, 21))
    zp = (LK_Z0 + LK_Z1) / 2 - ZG1

    def bad(mu):
        fr = math.asin(min(0.999, mu / math.sqrt(1 + mu * mu) * (K.TURN_D / 2) * 2 / LK_L))     # 두 핀 마찰원에 막대 힘이 비스듬한 각
        t = math.tan(tilt + fr)
        for s in (1.0, -1.0):
            for sx in (1, -1):
                F = (sx * t, s, 0.0)
                yaw = abs(F[0] * zp) / (ZG1 - ZG2)
                if slide_need(mu, -FK_L, FK_H, K.SKEWER_D / 2, F, (FKX - XG, FK_PV, zp), extra=2 * yaw) >= 0:
                    return True
        return False
    return _bis(bad), math.degrees(tilt)


@lru_cache(None)
def lock_lever(cone=60.0):
    """지레 손잡이를 미는 힘이 팔에 수직인 쪽에서 cone 도까지 어느 쪽으로나 비스듬할 때 지레 굴대가 받침 통 안에서 잠기는 마찰.
    옆 힘은 통의 앞뒤 끝 둘이 받고(손이 앞으로 나와 있어 지렛대로 커짐), 앞뒤로 미는 몫은 굴대를 기울이고 통 앞면을 눌러요"""
    zh, L = LZ0 - LPB + LH_SK - FING_LEN / 2 - 0.6, BOSS_Z - 0.6

    def bad(mu):
        for off in (0.0, cone / 2, cone):
            for k in range(13):
                rad, ax = math.sin(off * DEG) * math.cos(k * 15 * DEG), math.sin(off * DEG) * math.sin(k * 15 * DEG)
                f = math.hypot(math.cos(off * DEG), rad)
                nf, nr, tl = f * zh / L, f * zh / L - f, abs(ax) * RH / L
                if mu * LSR * (nf + nr + 2 * tl) + mu * abs(ax) * LCOL >= RH * math.cos(off * DEG):
                    return True
        return False
    return _bis(bad)


@lru_cache(None)
def lock_gear():
    """건너편 기어가 수문 기어를 밀 때(거꾸로도 같음): 이끼리 미끄러지는 마찰(닿기 시작하는 끝, 가장 나쁜 곳) + 두 기어 꼬치 구멍 마찰"""
    al = ALPHA * DEG
    rb, ra = R * math.cos(al), R + ADD
    s = math.sqrt(ra * ra - rb * rb)                           # 밀리는 이의 끝에서 접점~접선점 거리(가장 긺)
    rj = K.TURN_D / 2

    def bad(mu):
        n = math.sqrt(1 + mu * mu)
        over = 2.0      # 기어가 꼬치 구멍 끝에 치우쳐 구멍 양 끝이 받는 힘의 합(두 배로 크게)
        return rb - mu * s - mu * n * over * rj <= 0
    return _bis(bad)


def _pins(al, mu):
    """팔 각 al 에서 링크가 팔을 미는 힘 선: (팔 힌지에서 힘 선까지 거리 − 핀 셋의 마찰원, 링크가 선 각)"""
    rho = K.TURN_D / 2 * mu / math.sqrt(1 + mu * mu)
    be = math.asin(AL * math.sin(al) / LL)
    return AL * math.sin(al + be - math.asin(2 * rho / LL)) - 2 * rho, be


@lru_cache(None)
def lock_pins():
    """슬리브를 밀 때 팔·링크가 핀 셋의 마찰로 버텨 안 움직이는 마찰"""
    return _bis(lambda mu: any(_pins(gov_angle(TH_MAX * k / 10)[1], mu)[0] <= 0 for k in range(-10, 11)))


@lru_cache(None)
def head_lift():
    """아무도 공을 안 붙잡고 지레로 슬리브를 밀어 올릴 때 링크가 머리를 들어 올리는 힘 ÷ 머리·팔 무게(마찰 0.2·0.3·0.5, 다섯 자세). 1 아래면 머리가 멈춤 조각 위에 그대로 앉아 있음"""
    ma, ca, ml, _, _ = gov_mass()
    wa, wh = G9 * (ma + ml / 2), G9 * (kg(head_local()) + 2 * SK_KG_MM * PIN)
    out = 0.0
    for mu in MUS:
        for k in range(-10, 11):
            al = gov_angle(TH_MAX * k / 10)[1]
            d, be = _pins(al, mu)
            s = wa * (AL * math.sin(al) + 0.3 * (BL_L - AL) + mu * K.TURN_D / 2) / d          # 팔 무게가 팔을 닫으려는 돌림힘을 링크가 이김(무게중심 팔을 크게 잡음)
            out = max(out, 2 * s * math.cos(be) / (2 * wa + wh))
    return out


# ═════════════════ 헛도는 양(실제 입체를 움직여 닿을 때까지) ═════════════════
def travel(move, fixed, hi, tol=2e-3, it=18):
    """move(s) 입체를 0 에서 hi 쪽으로 옮겨 fixed 에 닿기까지 간 양"""
    lo, n = 0.0, max(8, int(abs(hi) / 0.2))
    for k in range(1, n + 1):                                   # 지나쳐 빠져나간 자리를 「안 닿음」으로 잘못 보지 않게 조금씩 옮겨 처음 닿는 곳을 찾음
        if ovl(move(hi * k / n), fixed) > tol:
            lo, hi = hi * (k - 1) / n, hi * k / n
            break
    else:
        return abs(hi)
    for _ in range(it):
        mid = (lo + hi) / 2
        if ovl(move(mid), fixed) > tol:
            hi = mid
        else:
            lo = mid
    return abs(lo)


@lru_cache(None)
def slack():
    d = pose(0.0)
    s = {}
    both = lambda f, fx, h: travel(f, fx, h) + travel(f, fx, -h)          # noqa: E731
    s["막대 위"] = both(lambda t: d["연결 막대"].translate((0, t, 0)), d["지레 핀"], 2.0)
    s["막대 아래"] = both(lambda t: d["갈래 핀"].translate((0, t, 0)), d["연결 막대"], 2.0)
    s["코"] = both(lambda t: d["슬리브"].translate((0, t, 0)), d["지레"], 3.0)
    s["수문"] = both(lambda a: pinion_asm(PH_PIN + a), d["아래 기어·풀리"], 14.0)
    s["수문 위"] = both(lambda a: pinion_asm(PH_PIN + a), d["위 기어·풀리"], 14.0)
    s["풀리 열쇠"] = both(lambda a: spin(pulley_fix_local(), a, dy=Y_PL), d["굴대·손잡이 팔"], 40.0)
    s["머리 열쇠"] = both(lambda a: spin(head_local(), a, dy=Y_H), d["굴대·손잡이 팔"], 40.0)
    s["지레 앞뒤"] = travel(lambda t: d["지레"].translate((0, 0, t)), lock_sk(), 6.0) + travel(lambda t: d["지레"].translate((0, 0, t)), frame_solid(), -6.0)
    # 지레 손잡이를 거꾸로 밀 때 갈래가 다시 움직이기까지 손잡이가 헛도는 거리
    s["손잡이"] = (s["막대 위"] + s["막대 아래"] + 2 * CL) * RH / LA
    return s


# ═════════════════ 응력 ═════════════════
def _w_rect(b, h):
    return b * h * h / 6


def _w_round(d):
    return math.pi * d ** 3 / 32


@lru_cache(None)
def stresses():
    """[(이름, 응력, 기준)] — 마찰 0.2·0.3·0.5 가운데 가장 큰 값. 손 10 뉴턴: 굴대 손잡이(가장 나쁜 방향)와 지레 손잡이(가장 나쁜 방향)를 함께,
    그리고 받는 부품(공·슬리브·갈래·깃발·건너편 기어)을 붙잡고 억지로 밀 때"""
    out = {}

    def put(nm, v, lim):
        if v > out.get(nm, (0, 0))[0]:
            out[nm] = (v, lim)
    ws = _w_round(K.SKEWER_D)
    zh = LZ0 - LPB + LH_SK - FING_LEN / 2
    f_nose = HAND_N * RH / LC                                   # 슬리브를 붙잡고 지레를 밀 때 코가 원판을 미는 힘
    f_link = HAND_N * RH / LA                                   # 갈래를 붙잡거나 멈춤 턱에 닿았을 때 지레 핀 쪽 힘
    f_piv = f_nose + HAND_N
    tq = HAND_N * HR
    y_f = H_TIP - FING_LEN / 2
    yb0, yt0 = (K.BASE_TOP + Y_PL) / 2, Y_TS1
    lv = lever_plan()
    for mu in MUS:
        # 굴대: 위 = 손 힘의 굽힘, 가운데 = 코가 옆으로 끄는 마찰 + 코가 한쪽을 미는 치우침, 비틀림 = 손 돌림힘 전부
        rho = ZS - (LZ1 - PAD_Z)
        side = mu * f_nose
        y_n = YP
        m_top = HAND_N * (y_f - Y_TS1)
        for nm, y, r in (("굴대 위 선반 자리", Y_TS1, SR), ("굴대 멈춤 조각 홈", Y_CLIP1 - 1, CORE), ("굴대 지레 높이", y_n, SR), ("굴대 가는 곳", Y_SHO, SR2), ("굴대 풀리 자리", YB, SR2)):
            span = yt0 - yb0
            t = (y - yb0) / span
            t_b = 2 * band_tension()[1]                         # 고무줄 두 가닥이 풀리를 당기는 힘
            m = m_top * t + t_b * (min(y, YB) - yb0) * (yt0 - max(y, YB)) / span + side * (min(y, y_n) - yb0) * (yt0 - max(y, y_n)) / span + f_nose * rho * max(t, 1 - t)
            dd = r + min(FLAT, r)                               # D 꼴 속에 드는 원의 지름
            put(nm, math.sqrt((m / _w_round(dd)) ** 2 + 3 * (tq / (2 * _w_round(dd))) ** 2), LIM_ALONG)
        put("손잡이 팔 뿌리(층을 가로지름)", (HAND_N * (HR - HUB_R + 2.5) + HAND_N * (y_f - Y_HA - HA_T / 2)) / _w_rect(2 * HBOSS_R, HA_T), LIM_ACROSS)
        put("굴대 손잡이 꼬치", HAND_N * (H_TIP - Y_HA - HA_T) / ws, LIM_SK)
        # 공을 붙잡고 굴대를 돌리거나 공을 옆으로 밀 때(둘 중 큰 것)
        f_ball = max(HAND_N, tq / (E0 + BL_L * math.sin(A_LOW * DEG)))
        put("팔 힌지 눈(옆으로 꺾임)", f_ball * BL_L / _w_rect(2 * EYE - K.TURN_D, AT), LIM_ALONG)
        put("팔 가운데(옆으로 꺾임)", f_ball * (BL_L - AL) / _w_rect(2 * (K.FIT_D / 2 + 2.1) - K.FIT_D, AT), LIM_ALONG)
        cheek = (PIN - AT - 2 * AG) / 2
        put("머리 볼(팔이 밀어 벌림, 층을 가로지름)", f_ball * BL_L / (2 * EYE) * (HD_UP - 2.1 + EYE) / _w_rect(2 * EYE, cheek), LIM_ACROSS)
        # 공을 붙잡고 지레를 밀 때: 링크 하나가 다 받음(한쪽만 붙잡음)
        th_l = math.asin(AL * math.sin(gov_angle(TH_MAX)[1]) / LL)
        f_lk = f_nose / math.cos(th_l)
        put("링크 핀 꼬치(한쪽 공만 붙잡을 때)", f_lk * (AT + AG) / ws, LIM_SK)
        put("귀 핀·팔 핀 꼬치", f_lk * PIN / 4 / ws, LIM_SK)
        put("링크 눈", f_lk / ((2 * EYE - K.TURN_D) * AT) * 3.0, LIM_ALONG)     # 눈 둘레 몰림 3배
        put("슬리브 귀", f_lk * (E0 - TUBE_R + 1) / _w_rect(PIN - AT - 2 * AG, 9.4), LIM_ALONG)
        put("슬리브 원판", f_nose * (DISC_R - TUBE_R) / _w_rect(2 * TUBE_R, DISC_T), LIM_ALONG)
        w_sl = math.pi * (TUBE_R ** 4 - (SR + CL) ** 4) / (4 * TUBE_R)
        put("멈춤 조각(공을 붙잡고 지레를 올려 머리를 내리누를 때)", f_nose * (CLIP_R - SR - CL) / _w_rect(2 * CLIP_R, CLIP_T), LIM_ALONG)
        put("슬리브 통(층을 가로지름)", f_nose * (DISC_R + E0) / w_sl, LIM_ACROSS)
        # 지레
        jx = -LC + math.sqrt(DISC_R ** 2 - rho ** 2) + 1.0
        for sg in (1, -1):
            seg = lv.intersection(LineString([(jx, 0), (jx, sg * 40)]))
            hj = seg.length
            put("지레 코 뿌리", f_nose * (1 + mu) * (jx + LC) / _w_rect(LT, hj), LIM_ALONG)
        put("지레 팔(손잡이 쪽, 옆으로·앞뒤로)", max(HAND_N * RH / _w_rect(LT, 12.0), HAND_N * RH / _w_rect(12.0, LT)), LIM_ALONG)
        put("지레 팔 비틀림(손이 앞으로 나와서)", math.sqrt(3) * HAND_N * (zh - (LZ0 + LZ1) / 2) / (0.29 * 12 * LT * LT), LIM_ALONG)
        wl_ = _w_round(2 * LSR)
        m_lv = HAND_N * (zh - BOSS_Z) + f_nose * (LZ1 - BOSS_Z)
        put("지레 굴대 뿌리(층을 가로지름)", max(m_lv, HAND_N * RH + f_nose * LT) / wl_, LIM_ACROSS)
        put("지레 굴대 홈(층을 가로지름)", (max(m_lv, HAND_N * RH) * LOCK_Z / BOSS_Z) / _w_round(2 * LCORE), LIM_ACROSS)
        put("지레 손잡이 꼬치", HAND_N * (LZ0 - LPB + LH_SK - LZ1) / ws, LIM_SK)
        put("지레 핀 꼬치", f_link * (LK_Z1 - LZ1) / ws, LIM_SK)
        put("갈래 핀 꼬치", f_link * (AT + 0.3) / ws, LIM_SK)
        put("갈래 핀 자리(층을 가로지름)", f_link * (XG - FK_W - FKX + 3) / _w_rect(10.0, FK_PV + EYE - 0.1 - SLOT / 2), LIM_ACROSS)
        put("안내 꼬치", f_link * math.hypot(FKX - XG, (LK_Z0 + LK_Z1) / 2 - ZG1) / ws + mu * f_link * 10 / ws, LIM_SK)
        put("갈래 앞 이", HAND_N * (strand_z(XG, 1) + 4 - ZG1 - 5) / _w_rect(2 * FK_W, 4.0), LIM_ALONG)
        # 수문 기어(깃발을 손으로 돌리고 건너편 기어를 붙잡음)
        ft = HAND_N * FLAG_R / R
        fn = ft * math.sqrt(1 + mu * mu) / math.cos(ALPHA * DEG)
        hw = MOD * 1.35
        put("기어 이", ft * (1 + mu) * (ADD + DED) / _w_rect(FW, hw), LIM_ALONG)
        put("수문 꼬치", math.hypot(HAND_N * FLAG_R, fn * (POST_X[0] - XPN + FW / 2)) / ws, LIM_SK)   # 손 힘이 어느 쪽으로 비스듬해도(옆으로 미는 몫과 돌리는 몫의 제곱 합이 10)
        a_, L_ = YB + R - 1.5 - K.BASE_TOP, CAP_Y0 - K.BASE_TOP
        put("건너편 꼬치(위아래 끝 받침)", fn * a_ * (L_ - a_) / L_ / ws + 2 * band_tension()[1] * (YB - K.BASE_TOP) * (CAP_Y0 - YB) / L_ / ws, LIM_SK)
        put("윗받침 다리(층을 가로지름)", fn * CAP_PIN_L / 2 / _w_round(2 * CAP_PIN_R), LIM_ACROSS)
        # 받침틀
        rt = HAND_N * (y_f - yb0) / (yt0 - yb0) + side * (y_n - yb0) / (yt0 - yb0)
        arm = ZS - PT
        put("위 선반 뿌리(층을 가로지름)", rt * arm / _w_rect(TS_T, 2 * SHW) + (f_nose + HAND_N) * arm / _w_rect(2 * SHW, TS_T), LIM_ACROSS)
        put("아래 선반 뿌리(층을 가로지름)", (rt + side) * arm / _w_rect(Y_PL - K.BASE_TOP, 2 * SHW), LIM_ACROSS)
        put("지레 받침 통 뿌리(층을 가로지름)", (f_piv * (BOSS_Z - PT) + HAND_N * (zh - BOSS_Z)) / (_w_rect(19.2, 19.2) - _w_round(2 * LSR + 0.4) * 1.2), LIM_ACROSS)
        put("지레 멈춤 턱(층을 가로지름)", f_link * (STOP_Z - PT) / _w_rect(10.0, STOP_T), LIM_ACROSS)
        put("수문 받침 기둥(층을 가로지름)", (fn + HAND_N) * (ZF - PT) / _w_rect(14.0, POST_X[1] - POST_X[0]), LIM_ACROSS)
        # 공 창 옆 기둥 둘: 위 선반에서 지레 받침까지 도는 힘(코가 슬리브를 밀어 올림) + 손이 위로·앞으로
        fp = frame_plan()
        ww = 1e9
        for y in np.arange(ball_sweep()[1] - 3, ball_sweep()[2] + 3, 1.0):
            ww = min(ww, fp.intersection(LineString([(-90, y), (7.5, y)])).length)
        put("받침틀 공 창 옆 기둥", ((f_nose + HAND_N) * ZS) / _w_rect(ww, PT), LIM_ALONG)
    return [(k, v[0], v[1]) for k, v in out.items()]


def cap_load():
    """(이가 위 기어를 밀어 올려 윗받침 판을 드는 힘, 안내 꼬치 위끝이 구멍 벽을 누르는 세기)"""
    ft = HAND_N * FLAG_R / R
    f_link = HAND_N * RH / LA
    up_ = max(ft * math.tan(ALPHA * DEG + math.atan(mu)) * math.cos(45 * DEG) for mu in MUS)       # 이끼리 벌어지는 힘(이 마찰까지)의 축 방향 몫
    return up_, f_link * (FK_PV + FK_L) / (GUIDE_SK - K.BASE_TOP) / ((GUIDE_SK - CAP_Y0) * K.SKEWER_D)


# ═════════════════ 받침틀 걸이 꼬치(n134 방식) ═════════════════
def peg_pull_all(poly, pg, groups):
    """groups = [짐 묶음, …], 묶음마다 짐 하나씩 고른 모든 짝에서 꼬치 하나를 뽑는 힘의 최댓값(n134 방식을 한꺼번에: 둘레 변마다 젖히는 돌림힘을 짐마다 구해 더함)"""
    pts = list(orient(Polygon(poly).convex_hull).exterior.coords)[:-1]
    grid = lambda vs: [v.reshape([-1 if k == q else 1 for q in range(len(vs))]) for k, v in enumerate(vs)]       # noqa: E731
    Ps, Fs = [np.array([q[0] for q in g], float) for g in groups], [np.array([q[1] for q in g], float) for g in groups]
    best = max(0.0, float(np.max(sum(grid([F[:, 2] for F in Fs])))) / len(pg))
    for k in range(len(pts)):
        a, b = np.array([*pts[k], 0.0]), np.array([*pts[(k + 1) % len(pts)], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = float(np.max(sum(grid([np.cross(P_ - a, F) @ e for P_, F in zip(Ps, Fs)]))))
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pg]
        den = sum(q * q for q in ds)
        best = max(best, M * max(ds) / den if den > 0 else float("inf"))
    return best


DIRS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)] + [tuple(np.array(v) / math.sqrt(2)) for v in
        ((1, 1, 0), (-1, 1, 0), (1, -1, 0), (-1, -1, 0), (1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1))]


@lru_cache(None)
def peg_worst():
    """굴대 손잡이·지레 손잡이에 각각, 그리고 두 손이 함께 10 뉴턴씩. 받침틀에 실린 부품 무게도 더함"""
    poly = frame_plan().convex_hull
    wt = ((0.0, 60.0, 25.0), (0.0, -1.0, 0.0))
    zh = LZ0 - LPB + LH_SK - FING_LEN / 2
    crank = [((XS + HR * math.cos(a), H_TIP - FING_LEN / 2, ZS + HR * math.sin(a)), tuple(HAND_N * np.array(v, float))) for a in (0, math.pi / 2, math.pi, -math.pi / 2) for v in DIRS]
    lev = [((*lpt(t, HX, HY), zh), tuple(HAND_N * np.array(v, float))) for t in (-TH_MAX, 0, TH_MAX) for v in DIRS]
    r = {"굴대 손잡이": peg_pull_all(poly, PEG_XY, [crank, [wt]]),
         "지레 손잡이": peg_pull_all(poly, PEG_XY, [lev, [wt]]),
         "두 손 함께": peg_pull_all(poly, PEG_XY, [crank, lev, [wt]])}
    fl = HAND_N * FLAG_R / R
    r["수문 깃발"] = peg_pull_all(poly, PEG_XY, [[((POST_X[0], YB + s * 10, ZF), tuple(HAND_N * np.array(v, float))) for v in DIRS for s in (1, -1)], [wt]])
    return r


# ═════════════════ 손가락 ═════════════════
def finger_crank(psi):
    return spin(ycyl(FING_D / 2, H_TIP - FING_LEN, H_TIP, HR, 0.0), psi)


def finger_lever(th):
    z1 = LZ0 - LPB + LH_SK
    return cyl(FING_D / 2, z1 - FING_LEN, z1, *lpt(th, HX, HY), 48)


THS5 = [TH_MAX * k / 2 for k in range(-2, 3)]


@lru_cache(None)
def finger_scan():
    st = statics()
    out = {"굴대 손잡이": (1e9, ""), "지레 손잡이": (1e9, "")}
    for th in THS5:
        fl = finger_lever(th)
        for psi in range(0, 360, 15):
            d = pose(th, psi)
            fc = finger_crank(psi)
            for nm, fz, own in (("굴대 손잡이", fc, ("손잡이 꼬치", "굴대·손잡이 팔")), ("지레 손잡이", fl, ("지레 손잡이 꼬치", "지레"))):
                if nm == "굴대 손잡이" and th != THS5[0]:
                    continue
                for k, m in list(d.items()) + list(st.items()) + [("다른 손가락", fl if nm[0] == "굴" else fc)]:
                    if k in own or not _bb_hit(fz, m, 22.0):
                        continue
                    g = float(fz.min_gap(m, 22.0))
                    if g < out[nm][0]:
                        out[nm] = (g, k)
    return out


def _sum(ms):
    return mf.Manifold.batch_boolean(list(ms), mf.OpType.Add)


def rigid_groups(d):
    """함께 움직이는(서로 안 움직이는) 부품끼리 한 덩어리로. 꼬치는 꼭 끼운 쪽 부품에 넣어요"""
    st = statics()
    g = {"뒤판": st["뒤판"], "바닥판": st["바닥판"],
         "받침틀": _sum([st["받침틀"], st["지레 잠금 꼬치"], st["수문 꼬치"]] + [v for k, v in st.items() if k[:2] == "걸이"]),
         "윗받침 판과 세로 꼬치 셋": _sum([st["윗받침 판"], st["앞 안내 꼬치"], st["뒤 안내 꼬치"], st["건너편 꼬치"]]),
         "굴대와 머리": _sum([d["굴대·손잡이 팔"], d["조속기 머리"], d["멈춤 조각"], d["오른 팔 핀"], d["왼 팔 핀"]]),
         "슬리브": _sum([d["슬리브"], d["오른 귀 핀"], d["왼 귀 핀"]]),
         "지레": _sum([d["지레"], d["지레 핀"], d["지레 핀 고리"], d["지레 손잡이 꼬치"]]),
         "연결 막대": d["연결 막대"], "벨트 갈래": d["벨트 갈래"] + d["갈래 핀"], "수문 기어": d["수문 기어"],
         "아래 기어": d["아래 기어·풀리"], "위 기어": d["위 기어·풀리"]}
    for nm in ("오른", "왼"):
        g[f"{nm} 팔과 공"] = d[f"{nm} 팔과 공"] + d[f"{nm} 링크 핀"]
        g[f"{nm} 링크"] = d[f"{nm} 링크"]
    return {k: m.simplify(0.02) for k, m in g.items()}                 # 틈 재기가 빨라지게 0.02 안에서 면을 줄임


ROT = ("굴대와 머리", "슬리브", "오른 팔과 공", "왼 팔과 공", "오른 링크", "왼 링크")
FIX = ("뒤판", "바닥판", "받침틀", "윗받침 판과 세로 꼬치 셋")


@lru_cache(None)
def pinch_scan():
    """손가락(16)이 들어갈 만큼 벌어졌다 닫히는 틈: (쌍, 가장 좁은, 가장 넓은, 틈 12 mm 에서 누르는 힘).
    굴대가 돌 때: 힘 = 손 돌림힘 ÷ 그 틈을 만드는 곳의 반지름(가장 큰 반지름으로 다시 잘라 확인), 지레가 흔들릴 때: 힘 = 손이 하는 일 ÷ 틈이 줄어드는 거리"""
    out = []
    for th in (-TH_MAX, 0.0, TH_MAX):
        rows_, snap = {}, {}
        for psi in range(0, 180, 15):
            g = snap[psi] = rigid_groups(pose(th, psi))
            rot = _sum(g[k] for k in ROT)
            for k in FIX + ("지레", "연결 막대"):
                rows_.setdefault(k, []).append((gap(rot, g[k], 20.0), psi))
        for k, v in rows_.items():
            lo, psi = min(v)
            hi = max(v)[0]
            if hi >= FING_D and lo < FING_GAP:
                g = snap[psi]
                rot, rc = _sum(g[q] for q in ROT), 0.0
                for r0 in (34.0, 30.0, 26.0, 22.0, 18.0, 14.0, 10.0, 7.0):
                    if gap(rot - ycyl(r0, -10, 250, XS, ZS), g[k], 20.0) <= lo + 0.05:
                        rc = r0
                        break
                out.append((f"도는 조속기와 {k}(지레 {math.degrees(th):+.0f}도)", lo, hi, HAND_N * HR / rc if rc else 1e9))
    n = 24
    seq = [rigid_groups(pose(-TH_MAX + 2 * TH_MAX * i / n, 0.0)) for i in range(n + 1)]
    names = list(seq[0])
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if a in FIX and b in FIX:
                continue
            g = [gap(s[a], s[b], 24.0) for s in (seq[0], seq[n // 2], seq[-1])]
            if max(g) < FING_D or min(g) >= 12.0:
                continue
            g = [gap(s[a], s[b], 24.0) for s in seq]
            f12 = 0.0
            for u, v in list(zip(g, g[1:])) + list(zip(g[1:], g)):
                if u > 12.0 >= v:
                    f12 = max(f12, HAND_N * RH * (2 * TH_MAX / n) / (u - v))
            if f12:
                out.append((f"{a}와 {b}", min(g), max(g), f12))
    return out


# ═════════════════ 조립 길 ═════════════════
def _path(moving, fixed, moves):
    worst = (0.0, "")
    for t in moves:
        mm = moving.translate(tuple(float(q) for q in t))
        for nm, f in fixed.items():
            v = ovl(mm, f)
            if v > worst[0]:
                worst = (v, f"{nm} {tuple(round(float(q), 1) for q in t)}")
    return worst


GATE_SHIFT = CAP_PX - 6.5 - (XPN + FLAG_H + FLAG_T) - 0.2          # 깃발 원판이 받침틀 기둥에 닿기 바로 앞까지


def _gov(d, head_too=True):
    return mf.Manifold.batch_boolean([d[k] for k in d if k[:2] in ("오른", "왼 ") or k == "슬리브" or (head_too and k == "조속기 머리")], mf.OpType.Add)


@lru_cache(None)
def assembly_path():
    """단계 순서 그대로. 지레는 손잡이를 끝까지 올린(느림) 자세로 두고 조립해요"""
    st = statics()
    d = pose(-TH_MAX, 0.0)
    Z = lambda a, s=-2: [(0, 0, z) for z in range(a, -1, s)]                  # noqa: E731
    Y = lambda a, s=-2: [(0, y, 0) for y in range(a, -1, s)]                  # noqa: E731
    out = {}
    fx = {k: st[k] for k in ("뒤판", "바닥판") + tuple(f"걸이 꼬치 {i + 1}" for i in range(len(PEG_HOLES)))}

    def go(nm, m, moves, keep):
        out[nm] = _path(m, fx, moves)
        fx[keep] = m
    go("받침틀을 앞에서", st["받침틀"], Z(20), "받침틀")
    fx.update({k: st[k] for k in ("앞 안내 꼬치", "뒤 안내 꼬치")})
    go("벨트 갈래를 위에서", d["벨트 갈래"], Y(60), "벨트 갈래")
    go("지레를 앞에서", d["지레"] + d["지레 핀"] + d["지레 손잡이 꼬치"], Z(40), "지레")
    go("지레 잠금 꼬치를 위에서", st["지레 잠금 꼬치"], Y(26), "지레 잠금 꼬치")
    # 연결 막대: 아래끝을 왼쪽으로 60도 젖힌 채 앞에서 핀에 끼우고, 아래끝을 갈래 뒤로 돌려 내림
    ax, ay = lpt(-TH_MAX, LA, 0)
    swing = lambda a: d["연결 막대"].translate((-ax, -ay, 0)).rotate((0, 0, -a)).translate((ax, ay, 0))      # noqa: E731
    w1 = _path(swing(60), fx, Z(20))
    w2 = max((_path(swing(a), fx, [(0, 0, 0)]) for a in range(60, -1, -5)), key=lambda v: v[0])
    out["연결 막대를 젖혀 끼우고 돌려 내리기"] = max(w1, w2, key=lambda v: v[0])
    fx["연결 막대"] = d["연결 막대"]
    go("갈래 핀을 앞에서", d["갈래 핀"], Z(20), "갈래 핀")
    gs = st["수문 꼬치"].translate((GATE_SHIFT, 0, 0))
    out["수문 꼬치를 오른쪽에서"] = _path(gs, fx, [(k, 0, 0) for k in range(26, -1, -2)])
    fx["수문 꼬치"] = gs
    out["수문 기어를 왼쪽에서"] = _path(d["수문 기어"].translate((GATE_SHIFT, 0, 0)), fx, [(-k, 0, 0) for k in range(16, -1, -2)])
    gate = d["수문 기어"] + st["수문 꼬치"]
    del fx["수문 꼬치"]
    fx["수문 기어 묶음"] = gate.translate((GATE_SHIFT, 0, 0))
    fx.update({k: st[k] for k in ("건너편 꼬치", "건너편 아래 고리")})
    go("아래 기어를 위에서", d["아래 기어·풀리"], Y(60), "아래 기어·풀리")
    go("조속기 묶음을 앞에서", _gov(d), Z(90), "조속기 묶음")
    go("풀리 셋을 앞에서", d["아래 고정 풀리"] + d["헐거운 풀리"] + d["위 고정 풀리"], Z(60), "풀리 셋")
    go("굴대를 위에서", d["굴대·손잡이 팔"], Y(150, -3), "굴대")
    # 멈춤 조각: 지레 손잡이를 내려 슬리브를 올린 채 머리를 위 선반까지 들고 앞에서
    fc = {"받침틀": st["받침틀"], "굴대": fx["굴대"], "들어 올린 머리": d["조속기 머리"].translate((0, HEAD_UP - 0.05, 0)), "슬리브": pose(TH_MAX)["슬리브"]}
    out["멈춤 조각을 앞에서(머리를 들고)"] = _path(d["멈춤 조각"], fc, Z(24))
    del fx["조속기 묶음"]
    fx.update({k: d[k] for k in d if k[:2] in ("오른", "왼 ") or k in ("슬리브", "조속기 머리", "멈춤 조각")})
    go("건너편 헐거운 풀리를 위에서", d["건너편 헐거운 풀리"], Y(60), "건너편 헐거운 풀리")
    go("위 기어를 위에서", d["위 기어·풀리"], Y(60), "위 기어·풀리")
    del fx["수문 기어 묶음"]
    out["수문 기어를 밀어 맞물리기"] = _path(gate, fx, [(GATE_SHIFT * k / 10, 0, 0) for k in range(10, -1, -1)])
    fx["수문 기어 묶음"] = gate
    h = CAP_PIN_L + 0.6
    out["윗받침 판을 앞에서 넣고 내리기"] = _path(st["윗받침 판"], fx, [(0, h, z) for z in range(60, -1, -2)] + [(0, h * k / 8, 0) for k in range(8, -1, -1)])
    return out


@lru_cache(None)
def head_reach():
    """머리를 들어 올릴 때 팔·링크가 닿는지: 슬리브가 낮은 자세에서 팔을 다 편 길이 − 지금 길이"""
    return AL + LL - (Y_H - Y_EAR0)


def band_solid(p0, p1, r, y0, y1, w, t, n=40):
    if r <= 0 or t <= 0 or w <= 0:
        raise ValueError(f"r, t, w must be positive, got r={r}, t={t}, w={w}")
    x0, z0 = p0
    x1, z1 = p1
    dx, dz = x1 - x0, z1 - z0
    dist = math.hypot(dx, dz)
    if dist <= 2 * r:
        raise ValueError(f"Center distance {dist:.3f} must exceed 2*r={2 * r:.3f}")
    ux, uz = dx / dist, dz / dist          # 중심선 방향
    nx, nz = -uz, ux                       # 접선점 오프셋용 수직 방향
    phi = math.atan2(uz, ux)
    pi = math.pi
    k = max(2, n // 4)                     # 파트(반원/가닥)당 단면 수
    hw = w / 2.0
    pts = []  # 안쪽 면 경로상의 (cx, cz, yc, 바깥법선x, 바깥법선z)

    for i in range(k):                     # p0 반원: y=y0, 접선점 A0 -> B0 (먼 쪽 경유)
        th = phi + pi / 2 + pi * i / k
        pts.append((x0 + r * math.cos(th), z0 + r * math.sin(th), y0,
                    math.cos(th), math.sin(th)))
    for i in range(k):                     # 가닥 B0 -> B1: y0 -> y1, 바깥법선 -n
        s = i / k
        pts.append((x0 - r * nx + dx * s, z0 - r * nz + dz * s,
                    y0 + (y1 - y0) * s, -nx, -nz))
    for i in range(k):                     # p1 반원: y=y1, B1 -> A1
        th = phi + 3 * pi / 2 + pi * i / k
        pts.append((x1 + r * math.cos(th), z1 + r * math.sin(th), y1,
                    math.cos(th), math.sin(th)))
    for i in range(k):                     # 가닥 A1 -> A0: y1 -> y0, 바깥법선 +n
        s = i / k
        pts.append((x1 + r * nx - dx * s, z1 + r * nz - dz * s,
                    y1 + (y0 - y1) * s, nx, nz))

    m = len(pts)
    verts = np.empty((m, 4, 3), dtype=np.float32)
    for i, (cx, cz, yc, qx, qz) in enumerate(pts):
        # 순서: (안,아래), (바깥,아래), (바깥,위), (안,위)
        verts[i, 0] = (cx, yc - hw, cz)
        verts[i, 1] = (cx + qx * t, yc - hw, cz + qz * t)
        verts[i, 2] = (cx + qx * t, yc + hw, cz + qz * t)
        verts[i, 3] = (cx, yc + hw, cz)
    vp = verts.reshape(-1, 3)

    quads = []  # 이웃 단면(마지막은 처음과) 사이 4개 사각면 -> 삼각형 8개
    for i in range(m):
        a, b = 4 * i, 4 * ((i + 1) % m)
        for e in range(4):
            f = (e + 1) % 4
            quads += [(a + e, a + f, b + f), (a + e, b + f, b + e)]
    tv = np.array(quads, dtype=np.uint32)

    solid = mf.Manifold(mf.Mesh(vert_properties=vp, tri_verts=tv))
    if solid.volume() < 0:                 # 부피 음수면 감김 방향 반전
        tv = np.ascontiguousarray(tv[:, [0, 2, 1]])
        solid = mf.Manifold(mf.Mesh(vert_properties=vp, tri_verts=tv))
    return solid


def belt_asm(yb):
    """벨트(고무줄) 입체: 조속기 쪽과 건너편 풀리의 가장 불룩한 곳에 감김"""
    return band_solid((XS, ZS), (XF, ZF), RP + 0.02, yb, yb, BAND_W, BAND_T, 96)


# ═════════════════ 부품·꼬치·고리 ═════════════════
PARTS = [
    dict(file="163-frame.stl", label="받침틀(뒤판에 대는 판 + 선반 둘 + 지레 받침 통 + 수문 받침 기둥, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 대는 넓은 판을 출력판에 놓고 선반이 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="163-shaft.stl", label="굴대와 손잡이 팔(한 몸)", count=1, make=shaft_print, pose="굴대의 평평한 면을 출력판에 놓고 눕혀 뽑아요. 손잡이 팔은 위로 서요(서포트 없이 뽑혀요)"),
    dict(file="163-clip.stl", label="멈춤 조각(말굽 모양)", count=1, make=clip_print, pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-head.stl", label="조속기 머리", count=1, make=head_print, pose="평평한 윗면을 출력판에 놓고 뒤집어 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-sleeve.stl", label="슬리브(원판과 귀 둘이 달린 긴 관)", count=1, make=sleeve_print, pose="원판을 출력판에 놓고 세워 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-arm.stl", label="공 달린 팔", count=2, make=arm_print, pose="공의 잘린 평평한 면을 출력판에 놓고 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-glink.stl", label="조속기 링크(짧은 막대)", count=2, make=lambda: _place(glink_local()), pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-pulley-fix.stl", label="고정 풀리(구멍 한쪽이 평평함)", count=2, make=pfix_print, pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-pulley-loose.stl", label="헐거운 풀리(큰 둥근 구멍)", count=1, make=ploose_print, pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-far-loose.stl", label="건너편 헐거운 풀리(작은 둥근 구멍)", count=1, make=floose_print, pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-far-gear.stl", label="풀리 달린 베벨 기어", count=2, make=lambda: _place(far_body_z()), pose="이가 난 쪽을 아래로 놓고 풀리가 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-gate-gear.stl", label="수문 기어(깃발 원판이 붙은 베벨 기어)", count=1, make=pinion_print, pose="깃발 원판을 출력판에 놓고 이가 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-lever.stl", label="꺾인 지레(집게 끝과 굴대, 한 몸)", count=1, make=lever_print, pose="평평한 앞면을 출력판에 놓고 굴대가 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-link.stl", label="연결 막대", count=1, make=lambda: _place(link_local()), pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-fork.stl", label="벨트 갈래", count=1, make=fork_print, pose="평평한 옆면을 출력판에 놓고 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="163-cap.stl", label="윗받침 판", count=1, make=cap_print, pose="평평한 윗면을 출력판에 놓고 뒤집어 뽑아요(서포트 없이 뽑혀요)"),
]
SKEWERS = [
    dict(len=PIN, count=len(PEG_HOLES), use="받침틀을 뒤판에 거는 꼬치", at=list(PEG_HOLES)),
    dict(len=PIN, count=7, use="조속기 핀 여섯과 벨트 갈래 핀 하나", at=[]),
    dict(len=LPIN, count=2, use="지레 핀 하나와 지레 잠금 꼬치 하나", at=[]),
    dict(len=GATE_SK, count=1, use="수문 기어 축(오른쪽 받침 기둥에 꽂아요)", at=[]),
    dict(len=HANDLE_SK, count=1, use="굴대 손잡이", at=[]),
    dict(len=LH_SK, count=1, use="지레 손잡이", at=[]),
    dict(len=FAR_SK, count=3, use="벨트 갈래 안내 둘과 건너편 축 하나(바닥판에 세워요)", at=[G1_HOLE, G2_HOLE, FAR_HOLE]),
]
RINGS = {2: 1, 4: 1}
BAND_LABEL = f"가는 고무줄(눌러 편 길이 {BAND_NAT[0] / 20:g}~{BAND_NAT[1] / 20:g} cm, 폭 1~2 mm)"
BUY = [(BAND_LABEL + ": 흔한 노란 고무줄이면 돼요. 고리를 납작하게 눌러 폈을 때 한쪽 끝에서 끝까지 자로 재요. 폭이 3 mm 를 넘는 넓적한 고무줄은 벨트 갈래 틈에 걸려요", "1개(여분 1개)")]


def cut_text():
    n = {}
    for s in SKEWERS:
        n[s["len"]] = n.get(s["len"], 0) + s["count"]
    return ", ".join(f"{k} mm {v}개" for k, v in sorted(n.items()))


# ═════════════════ 검사 ═════════════════
def _support_area(m, skip=0.25):
    tm = K.to_mesh(m)
    nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
    return float(ar[(nz < -0.72) & (zc > skip)].sum())


def thin_scan(m):
    """0.5 mm 높이마다: 2 mm 보다 얇은 곳의 넓이(가장 큰 층), 구멍 둘레 가장 얇은 살"""
    z, top, ta, mw = 0.25, m.bounding_box()[5], 0.0, 99.0
    while z < top:
        s = K.D.man_slice(m, z)
        if not s.is_empty:
            ta = max(ta, K.D.thin_area(s.simplify(0.01), 2.0))
            mw = min(mw, K.min_wall(s) or 99.0)
        z += 0.5
    return ta, mw


STATIC_OK = [{"뒤판", "바닥판"}, {"바닥판", "건너편 꼬치"}, {"바닥판", "앞 안내 꼬치"}, {"바닥판", "뒤 안내 꼬치"}]


@lru_cache(None)
def overlap_scan():
    """세 자리(느림·알맞음·빠름)와 그 사이, 굴대 각 여덟, 벨트까지: (가장 큰 겹침, 어디, 본 쌍 수)"""
    st = statics()
    worst, where, n = 0.0, "없음", 0
    for th in (-TH_MAX, -TH_MAX / 2, 0.0, TH_MAX / 2, TH_MAX):
        for psi in range(0, 180, 23):
            d = pose(th, psi, psi)
            if abs(th) in (0.0, TH_MAX):
                d["벨트"] = belt_asm(YB - P * round(th / TH_MAX))
            L = list(d.items())
            for i, (a, ma) in enumerate(L):
                for b, mb in L[i + 1:] + list(st.items()):
                    v, n = ovl(ma, mb), n + 1
                    if v > worst:
                        worst, where = v, f"{a}와 {b}"
    S = list(st.items())
    for i, (a, ma) in enumerate(S):
        for b, mb in S[i + 1:]:
            if {a, b} in STATIC_OK or (a == "뒤판" and b[:2] == "걸이"):
                continue
            v, n = ovl(ma, mb), n + 1
            if v > worst:
                worst, where = v, f"{a}와 {b}"
    return worst, where, n


@lru_cache(None)
def mesh_scan():
    """세 베벨 기어를 이 하나 넘게(2도마다) 함께 돌려: (바른 방향 겹침 최댓값, 위 기어를 같은 방향으로 돌렸을 때 겹침 최댓값)"""
    good = bad = 0.0
    for k in range(0, 32, 2):
        g, lo, hi = pinion_asm(PH_PIN + k), far_low(PH_LOW + k), far_up(PH_UP - k)
        good = max(good, ovl(g, lo), ovl(g, hi), ovl(lo, hi))
        bad = max(bad, ovl(g, far_up(PH_UP + k)))
    return good, bad


@lru_cache(None)
def pull_scan():
    """손으로 당기거나 밀어도 안 빠지는지: 이름 → (움직일 수 있는 거리, 빠지려면 움직여야 하는 거리)"""
    st, d = statics(), pose(0.0)
    fr = st["받침틀"]
    top = d["굴대·손잡이 팔"] + d["조속기 머리"] + d["멈춤 조각"]
    gears = d["아래 기어·풀리"] + d["위 기어·풀리"]
    lr = lambda t: d["오른 링크"].translate((0, 0, t))          # noqa: E731
    lv = d["지레"]
    out = {
        "굴대를 위로": (travel(lambda t: top.translate((0, t, 0)), fr, 20.0), Y_PL - Y_FOOT),
        "지레를 앞으로": (travel(lambda t: lv.translate((0, 0, t)), lock_sk(), 20.0), LOCK_Z),
        "수문 기어를 오른쪽으로": (travel(lambda t: d["수문 기어"].translate((t, 0, 0)), st["수문 꼬치"], 9.0), FW),
        "수문 기어를 왼쪽으로(위아래 기어 이에 닿음)": (travel(lambda t: d["수문 기어"].translate((-t, 0, 0)), gears, 9.0), GS_X0 - XPN + FLAG_H + FLAG_T),
        "벨트 갈래를 위로(윗받침 판까지)": (travel(lambda t: d["벨트 갈래"].translate((0, t, 0)), st["윗받침 판"], 30.0), GUIDE_SK - YB - FK_H),
        "위 기어를 위로": (travel(lambda t: d["위 기어·풀리"].translate((0, t, 0)), st["윗받침 판"], 9.0), FW),
        "연결 막대 위쪽을 앞으로(고리)": (travel(lambda t: d["연결 막대"].translate((0, 0, t)), d["지레 핀 고리"], 9.0), AT),
        "연결 막대 아래쪽을 앞으로(갈래)": (travel(lambda t: d["연결 막대"].translate((0, 0, t)), d["벨트 갈래"], 9.0), AT),
        "아래 기어를 아래로(두꺼운 고리)": (travel(lambda t: d["아래 기어·풀리"].translate((0, -t, 0)) if t else d["아래 기어·풀리"], st["건너편 아래 고리"], 9.0), FW),
        "조속기 링크를 핀 끝 쪽으로(슬리브 귀)": (travel(lambda t: lr(t), d["슬리브"], 9.0) + LL * (K.TURN_D - K.SKEWER_D) / AT, 2.0 + AT),
        "조속기 링크를 팔 쪽으로": (travel(lambda t: lr(-t), d["오른 팔과 공"] + d["슬리브"], 9.0), AT),
        "연결 막대를 뒤로": (travel(lambda t: d["연결 막대"].translate((0, 0, -t)), d["지레"], 9.0), AT),
        "멈춤 조각을 옆으로(머리 치마에 갇힘)": (travel(lambda t: d["멈춤 조각"].translate((0, 0, t)), d["조속기 머리"], 20.0), CORE),
    }
    return out


@lru_cache(None)
def tilt_scan():
    """구멍 틈만큼 기울인 입체가 이웃에 닿는지: 이름 → (기운 각, 겹침)"""
    st = statics()
    out = {}
    t = math.degrees(math.atan(2 * CL / (BOSS_Z + 0.0)))
    fwd = pull_scan()["지레를 앞으로"][0]
    w = 0.0
    for th in (-TH_MAX, 0.0, TH_MAX):
        d = pose(th)
        for rx, ry in ((t, 0), (-t, 0), (0, t), (0, -t)):
            m = d["지레"].translate((-XP, -YP, -BOSS_Z / 2)).rotate((rx, ry, 0)).translate((XP, YP, BOSS_Z / 2 + fwd))
            for k in ("굴대·손잡이 팔", "오른 링크", "왼 링크"):
                w = max(w, ovl(m, d[k]))
            # 슬리브가 지레 쪽으로 몰린 자리와도. 슬리브는 위아래로 자유로워 집게 사이에서 저절로 맞는 높이(0.1 간격으로 찾음)로 가요
            w = max(w, ovl(m, st["윗받침 판"]), min(ovl(m, d["슬리브"].translate((0, q / 10, -2 * CL))) for q in range(-6, 7)))
    out["지레(앞으로 끝까지 당기고 기울임)"] = (t, w)
    L = FLAG_H + FLAG_T + FW - GATE_WALL
    t = math.degrees(math.atan((K.TURN_D - K.SKEWER_D) / L))
    w = 0.0
    c = XPN + (FLAG_H + FLAG_T) / 2
    for ry, rz in ((t, 0), (-t, 0), (0, t), (0, -t)):
        m = pinion_asm(PH_PIN).translate((-c, -YB, -ZF)).rotate((0, ry, rz)).translate((c, YB, ZF))
        w = max(w, ovl(m, st["받침틀"]), ovl(m, st["윗받침 판"]), ovl(m, st["바닥판"]), ovl(m, st["뒤판"]))
    out["수문 기어"] = (t, w)
    t = math.degrees(math.atan((K.TURN_D - K.SKEWER_D) / (FK_H + FK_L)))
    w = 0.0
    for th in (-TH_MAX, 0.0, TH_MAX):
        d = pose(th)
        y = fork_y(th)
        for rx, rz in ((t, 0), (-t, 0), (0, t), (0, -t)):
            m = d["벨트 갈래"].translate((-XG, -y, -ZG1)).rotate((rx, 0, rz)).translate((XG, y, ZG1))
            for k in ("아래 고정 풀리", "헐거운 풀리", "위 고정 풀리", "아래 기어·풀리", "위 기어·풀리", "건너편 헐거운 풀리"):
                w = max(w, ovl(m, d[k]))
            w = max(w, ovl(m, st["받침틀"]), ovl(m, st["바닥판"]))
    out["벨트 갈래"] = (t, w)
    return out


def _texts():
    return [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]


def check():
    rows = []
    add = lambda nm, ok, tx: rows.append(K.row(nm, bool(ok), tx))                # noqa: E731
    # 1 원심력
    rp = [open_rps(a * DEG) for a in (A_LOW, 30.0, 40.0, math.degrees(gov_angle(TH_MAX)[1]))]
    add("원심력 따지기: 마찰이 없다고 쳐도 공·팔·슬리브 무게를 이기고 공이 벌어지기 시작하는 빠르기가 손으로 돌리는 빠르기(1초에 2바퀴)보다 큼 — 그래서 손으로 돌려서는 공이 안 벌어지고, 다른 손이 지레로 그 일을 대신함(학생 글에 사실대로 적음)",
        min(rp) > 2.0 and "대신" in GUIDE["principle"], "필요한 빠르기(1초에 몇 바퀴): " + ", ".join(f"{v:.1f}" for v in rp) + f" (팔이 처진 자세부터 벌어진 자세까지). 원심력은 빠르기의 제곱이라 1초 2바퀴에서는 필요한 힘의 {100 * (2 / rp[0]) ** 2:.0f} 퍼센트")
    # 2 움직임
    a0, am, a1 = (math.degrees(gov_angle(TH_MAX * k)[1]) for k in (-1, 0, 1))
    fy = {k: fork_y(TH_MAX * k) for k in (-1, 0, 1)}
    add("움직임이 원본과 같음: 빠름(공이 벌어지고 슬리브가 오름)이면 벨트가 아래 풀리, 느림이면 위 풀리, 알맞으면 가운데 헐거운 풀리 한가운데(0.1 mm 안). 지레 기울기·팔 각이 원본(19도, 21~56도)과 3도 안",
        all(abs(fy[k] - (YB - P * k)) < 0.1 for k in fy) and gov_angle(TH_MAX)[0] > gov_angle(0)[0] and abs(math.degrees(TH_MAX) - 19) <= 3 and abs(a0 - 21) <= 3 and abs(a1 - 56) <= 3,
        f"벨트 높이 느림 {fy[-1]:.2f}, 알맞음 {fy[0]:.2f}, 빠름 {fy[1]:.2f}(풀리 가운데 {YB + P:.1f}, {YB:.1f}, {YB - P:.1f}). 지레 위아래 {math.degrees(TH_MAX):.1f}도씩, 슬리브 {2 * S_TRAV:.1f} mm, 팔 각 {a0:.0f}, {am:.0f}, {a1:.0f}도")
    good, bad = mesh_scan()
    add("베벨 기어 셋: 이 하나 넘게 2도마다 함께 돌린 입체가 안 겹치고(0.01 세제곱 mm 이하), 위 기어를 아래 기어와 같은 방향으로 돌리면 겹침(= 위·아래 기어는 서로 거꾸로 돌아야만 함 → 벨트가 어느 쪽에 걸리느냐로 수문 기어가 도는 방향이 바뀜)",
        good <= 0.01 and bad > 1.0, f"바른 방향 {good:.4f}, 틀린 방향 {bad:.1f}")
    # 3 벨트
    dr, neu, ws = belt_drive()
    t0, t1 = band_tension()
    add("벨트가 안 미끄러짐: 고무줄이 끌 수 있는 돌림힘 나누기 건너편 기어 셋을 돌리는 데 드는 돌림힘(무게·고무줄 당김이 만드는 마찰, 이 맞물림 손실 35 퍼센트)이 마찰 0.2·0.3·0.5, 가장 무르고 가는·가장 단단하고 굵은 고무줄(굳기 1~2, n132 와 같은 범위) 모두에서 1.5 이상",
        min(dr.values()) >= 1.5, ", ".join(f"마찰 {m:g}·당김 {t:g} 에서 {v:.2f}배" for (m, t), v in dr.items()) + f". 벨트가 지나는 길 {band_len():.0f} mm, 고무줄이 {100 * (band_len() / BAND_NAT[1] - 1):.0f}~{100 * (band_len() / BAND_NAT[0] - 1):.0f} 퍼센트 늘어나 한 가닥을 {t0:.1f}~{t1:.1f} 뉴턴으로 당김")
    add("알맞음(가운데 헐거운 풀리)에서 수문 기어가 쉼: 건너편 헐거운 풀리가 위·아래 기어를 끄는 힘은 두 기어가 거꾸로만 돌 수 있어 서로 지워지고, 남는 몫을 바닥 고리·수문 축 마찰이 막는 여유가 1.1배 이상(마찰 계수가 얼마든 같음)",
        neu >= 1.1 and f"{coast_deg():.0f}도" in " ".join(_texts()), f"{neu:.2f}배(헐거운 풀리가 아래 기어에는 테 바깥 끝, 위 기어에는 테 안쪽 끝으로만 닿는 가장 나쁜 경우). 벨트가 가운데로 온 뒤 제 기세로 더 도는 각은 마찰 0.2, 1초 2바퀴에서 많아야 {coast_deg():.0f}도")
    slot = SLOT - BAND_W
    sl = slack()
    off = slot / 2 + (sl["막대 위"] + sl["막대 아래"]) / 2 + STOP_G * LA * math.cos(TH_MAX) / LA
    add("벨트가 제 풀리에 머묾: 갈래 틈·핀 틈·멈춤 턱 틈이 모두 한쪽으로 몰려도 고무줄 가장자리가 옆 풀리로 안 넘어감", off + BAND_W / 2 < P / 2, f"벗어남 {off:.2f} mm 에 고무줄 반폭 {BAND_W / 2:g} 을 더해 {off + BAND_W / 2:.2f}, 풀리 반폭 {P / 2:.1f} mm(가운데가 {CROWN:g} mm 볼록해 가운데로 모임)")
    fs_, left, slope = belt_shift()
    add("갈래가 도는 벨트를 볼록한 풀리 사이로 옮김: 미는 힘이 손잡이에서 2 뉴턴 아래, 두 바퀴 돌리면 덜 옮겨진 몫과 틈을 다 더해도 고무줄이 제 풀리 안, 볼록한 비탈이 마찰 0.2 보다 완만해 감긴 자리에서 안 미끄러져 내림",
        fs_ * LA / RH < 2.0 and off + left + BAND_W / 2 < P / 2 and slope < min(MUS) and "두 바퀴" in " ".join(_texts()),
        f"벨트 두 가닥을 미는 힘 {fs_:.1f}, 손잡이에서 {fs_ * LA / RH:.1f} 뉴턴. 두 바퀴 뒤 덜 옮겨진 거리 {left:.2f} mm(모두 더해 {off + left + BAND_W / 2:.2f}, 풀리 반폭 {P / 2:.1f}), 비탈 {slope:.2f}")
    ins, low, i0, i1 = belt_route()
    hs = hook_stretch()
    add("고무줄 거는 길: 갈래 앞뒤 틈에 옆에서 밀어 넣고, 고무줄을 끼운 갈래를 안내 꼬치에 내리는 길이 입체로 안 막힘. 고리 안에는 앞 안내 꼬치만(뒤 안내 꼬치는 밖) — 처음과 마지막이 같아 꼬치를 뚫고 지나가지 않음. 건너편 꼬치 위로 넘길 때 처음 둘레의 2배 아래로 늘어남",
        max(ins, low) <= 0.01 and i0["앞 안내 꼬치"] and i1["앞 안내 꼬치"] and not i0["뒤 안내 꼬치"] and not i1["뒤 안내 꼬치"] and not i0["건너편 꼬치"] and i1["건너편 꼬치"] and hs < 2.0,
        f"밀어 넣기 {ins:.3f}, 내리기 {low:.3f}. 넘길 때 가장 짧은 고무줄이 {hs:.2f}배")
    br = belt_rest()
    add("벨트가 늘 당겨도 버팀(오래 두어 처지는 것까지): 쉬는 응력이 짧은 때 한도의 5분의 1 아래", all(a < b for a, b in br.values()), ", ".join(f"{k} {a:.2f}(기준 {b:.1f})" for k, (a, b) in br.items()))
    # 4 겹침
    w, wh, n = overlap_scan()
    add("실제 입체끼리 안 겹침(느림~빠름 다섯 자세, 굴대 여덟 각, 벨트까지, 부품 쌍마다 0.01 세제곱 mm 이하)", w <= 0.01, f"가장 큰 겹침 {w:.4f}({wh}), 본 쌍 {n}")
    # 5 끼임
    lk = {"슬리브(코가 굴대에서 먼 앞쪽만 밀 때, 코가 옆으로 끄는 마찰까지)": lock_sleeve()[0], "벨트 갈래(막대가 비스듬히 밀 때)": lock_fork()[0],
          "지레 굴대(손이 60도까지 어느 쪽으로든 비스듬할 때)": lock_lever(), "베벨 이와 기어 구멍": lock_gear(), "조속기 팔·링크 핀": lock_pins()}
    add("안 끼임: 모든 닿는 곳에 같은 마찰을 줄 때 잠기기 시작하는 마찰 계수가 0.77 이상", min(lk.values()) >= 0.77, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) )
    # 6 응력
    sr = stresses()
    for nm, lim in (("층 사이(층을 가로지르는 곳)", LIM_ACROSS), ("층과 나란한 굽힘", LIM_ALONG), ("꼬치", LIM_SK)):
        q = [(a, v) for a, v, l_ in sr if l_ == lim]
        add(f"손 10 뉴턴(두 손 함께, 가장 나쁜 방향, 공·슬리브·갈래·건너편 기어를 붙잡고 억지로 밀 때까지)에 {nm} 응력이 {lim:g} 아래(마찰 0.2·0.3·0.5 가운데 가장 큰 값, 제곱밀리미터당 뉴턴)", all(v < lim for _, v in q),
            ", ".join(f"{a.replace('(층을 가로지름)', '')} {v:.1f}" for a, v in sorted(q, key=lambda s: -s[1])))
    pw = peg_worst()
    add(f"받침틀 걸이 꼬치 하나를 뽑는 힘이 {PEG_LIM:g} 뉴턴 아래(손 10 뉴턴 14 방향, 두 손 함께인 짝 모두)", max(pw.values()) < PEG_LIM, ", ".join(f"{k} {v:.1f}" for k, v in pw.items()))
    # 7 손잡이
    fs = finger_scan()
    zt = ZS + HR + SKR
    zl = LZ0 - LPB + LH_SK
    add(f"손가락 자리: 지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감싼 입체가 굴대 한 바퀴·지레 다섯 자세 내내 다른 부품에서 {FING_GAP:g} mm 이상(그 꼬치를 꽂은 부품은 함께 움직여 뺌), 꼬치 끝은 뒤판 앞 60 mm 안",
        all(v[0] >= FING_GAP for v in fs.values()) and max(zt, zl) <= 60.0, ", ".join(f"{k} {v[0]:.2f}({v[1]})" for k, v in fs.items()) + f". 가장 앞: 굴대 손잡이 {zt:.1f}, 지레 손잡이 {zl:.1f} mm")
    ps = pinch_scan()
    add(f"손가락이 끼는 틈: 손가락(16 mm)이 들어갈 만큼 벌어졌다가 닫히는 곳마다, 손가락이 4분의 1 눌린 자리에서 누르는 힘이 {PINCH_LIM:.1f} 뉴턴 아래(돌 때 = 손 돌림힘 나누기 반지름, 지레가 움직일 때 = 손이 한 일 나누기 닫힌 거리)",
        all(v[3] < PINCH_LIM for v in ps), ", ".join(f"{a} {lo:.1f}~{hi:.1f} mm {f:.0f}" for a, lo, hi, f in ps))
    # 8 놀음
    bg = min(gap(spin(arm_local().rotate((0, 0, math.degrees(gov_angle(TH_MAX)[1]))).translate((E0, Y_H, 0)), a), statics()["뒤판"], 9.0) for a in range(60, 121, 5))
    pl_ = 2 * CL + (K.TURN_D - K.SKEWER_D) / 2 + 2 * CL / (HD_UP + HD_DN + SKIRT_D) * BL_L
    add("가장 벌어진 공이 뒤판에 안 스침: 가장 가까운 틈이 굴대·머리·팔 구멍 놀음과 머리 기울기를 모두 더한 것보다 큼", bg > pl_, f"틈 {bg:.2f} mm, 놀음 합 {pl_:.2f} mm")
    s_ = slack()
    add("헛도는 양을 입체로 잼(움직여 닿을 때까지): 학생 글에 적은 값과 같음", f"{s_['손잡이']:.1f} mm" in " ".join(_texts()) and f"{s_['수문']:.0f}도" in " ".join(_texts()) and f"{s_['풀리 열쇠']:.0f}도" in " ".join(_texts()),
        f"지레 손잡이 방향을 바꿀 때 갈래가 따라오기까지 {s_['손잡이']:.2f} mm(핀 둘 {s_['막대 위']:.2f}, {s_['막대 아래']:.2f}), 집게와 슬리브 원판 {s_['코']:.2f} mm, 굴대와 고정 풀리 {s_['풀리 열쇠']:.1f}도, 굴대와 머리 {s_['머리 열쇠']:.1f}도, 수문 기어 {s_['수문']:.1f}도, 지레 앞뒤 {s_['지레 앞뒤']:.2f} mm")
    ts = tilt_scan()
    add("기울어 놀음: 구멍 틈만큼 기울이고 끝까지 당긴 입체가 이웃 부품과 안 겹침(0.01 이하)", all(v[1] <= 0.01 for v in ts.values()), ", ".join(f"{k} {v[0]:.1f}도 {v[1]:.3f}" for k, v in ts.items()))
    pl = pull_scan()
    hl = head_lift()
    add("손으로 당기거나 밀어도 안 빠짐(입체를 옮겨 막히는 거리가 빠지는 거리보다 짧음). 멈춤 고리 바깥 지름이 도는 구멍보다 큼", all(a < b for a, b in pl.values()) and K.RING_OD > K.TURN_D + 2 and hl < 1.0, ", ".join(f"{k} {a:.1f}(빠지려면 {b:.1f})" for k, (a, b) in pl.items()) + f". 머리를 {SKIRT_D:g} mm 넘게 들어 올리며 멈춤 조각을 앞으로 {CORE:g} mm 넘게 당겨야만 빠짐(분해 방법). 쓰는 동안 지레로 슬리브를 밀어도 링크가 머리를 드는 힘은 머리·팔 무게의 {hl:.2f}배(마찰 0.5 까지)라 머리가 안 들려요. 공을 손으로 붙잡고 지레를 밀면 머리는 들릴 수 있지만, 그때도 멈춤 조각을 따로 당기지 않으면 굴대 홈에 남아요")
    lm = [lever_moment(TH_MAX * k) for k in (-1, 0, 1)]
    f_c = 1e-3 * gov_mass()[0] * 1e3 * (4 * math.pi) ** 2 * (E0 + BL_L * math.sin(gov_angle(TH_MAX)[1])) * 1e-3
    s_c = f_c * BL_L / _w_rect(2 * EYE - K.TURN_D, AT)
    add("빨리(1초에 2바퀴) 돌려도 됨: 공 하나의 원심력이 만드는 팔 응력이 한도의 10분의 1 아래이고, 공을 벌리는 힘이 공 무게보다 작아 지레를 놓치지 않음", s_c < LIM_ALONG / 10 and min(rp) > 2.0, f"공 하나 원심력 {f_c:.3f} 뉴턴, 팔 응력 {s_c:.2f}. 고무줄 빠르기 1초에 {4 * math.pi * RP / 10:.0f} cm")
    add("무게에 맡기지 않음: 지레 집게가 슬리브 원판을 위아래에서 물어 손이 양쪽으로 다 움직임. 손을 놓았을 때 무게가 지레를 돌리는 쪽을 학생 글에 사실대로 적음(원본은 공 무게로 내려옴)", s_["코"] < 1.0 and min(lm) > 0 and "손잡이 쪽이 조금 더 무거워" in " ".join(_texts()),
        "손을 놓았을 때 돌림힘 " + ", ".join(f"{v:+.2f}" for v in lm) + " 뉴턴밀리미터(+ 는 손잡이가 내려가는 쪽)")
    # 9 출력
    wl = {p["file"][4:-4]: thin_scan(p["make"]() if p["file"] != "163-shaft.stl" else _place(down(shaft_local()))) for p in PARTS}
    fl = {"받침틀 판": PT, "지레": LT, "멈춤 조각": CLIP_T, "깃발 원판": FLAG_T, "수문 기어 막힌 살": GATE_WALL, "윗받침 막힌 구멍 위": CAP_Y0 + CAP_T - GUIDE_SK - 0.4, "손잡이 구멍 바닥": HA_T - H_DEPTH, "슬리브 원판": DISC_T, "머리 치마": SKIRT_OUT - SKIRT_IN}
    add("살 두께 2 mm 이상(0.5 mm 마다 자른 단면에서 2 mm 보다 얇은 곳 넓이 0.5 제곱 mm 아래, 구멍 둘레 살과 바닥 두께 2 mm 이상. 굴대는 축에 수직으로 자름)", all(a < 0.5 and w_ >= K.MIN_WALL for a, w_ in wl.values()) and min(fl.values()) >= K.MIN_WALL - 1e-9,
        "구멍 둘레 " + ", ".join(f"{k} {w_:.2f}" for k, (a, w_) in wl.items() if w_ < 90) + ". 두께 " + ", ".join(f"{k} {v:.2f}" for k, v in fl.items()) + f". 얇은 곳 넓이 최대 {max(a for a, _ in wl.values()):.2f}")
    sp = {p["file"][4:-4]: _support_area(p["make"]()) for p in PARTS}
    add("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 45도보다 눕은 면이 부품마다 40 제곱 mm 아래)", all(v < 40.0 for v in sp.values()), ", ".join(f"{k} {v:.0f}" for k, v in sp.items() if v > 0.5))
    ok, tx = True, []
    for p in PARTS:
        m = p["make"]()
        b = m.bounding_box()
        o = _watertight(m) and len(m.decompose()) == 1 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6
        ok &= o
        tx.append(f"{p['file'][4:-4]} {b[3] - b[0]:.0f}·{b[4] - b[1]:.0f}·{b[5]:.0f}{'' if o else ' 문제'}")
    add("STL 이 물샐틈없고 한 덩이(저장했다 다시 읽어 봄), 출력판 안, 바닥 높이 0", ok, ", ".join(tx) + " mm")
    grip = {"굴대 손잡이": H_DEPTH, "지레 손잡이": LPB + LT, "지레 핀": LPB + LT, "수문 꼬치": POST_X[1] - POST_X[0], "갈래 핀": 10.0, "지레 잠금 꼬치": LOCK_SK * 1.0}
    free = LZ0 - LPB + LPIN - (LK_Z1 + 0.3 + RING_T)
    add("꼬치: 길이 15 mm 이상 5 mm 단위, 물림 8 mm 이상(윗받침 판에 들어가는 위끝 셋은 옆으로만 붙잡는 자리라 아래 「윗받침 판」 줄에서 따로 봄), 지레 핀이 고리 앞으로 나옴, 굴대 손잡이는 축에서 18 mm 이상",
        all(s["len"] >= 15 and s["len"] % 5 == 0 for s in SKEWERS) and all(v >= 8.0 for v in grip.values()) and free >= 0 and HR >= 18.0,
        ", ".join(f"{k} {v:.1f}" for k, v in grip.items()) + f". 지레 핀이 고리 앞으로 {free:.1f} mm")
    lift, side = cap_load()
    add(f"윗받침 판이 안 들리고 안 뭉개짐: 깃발을 손 10 뉴턴으로 돌리고 건너편 기어를 붙잡을 때 이가 위 기어를 밀어 올리는 힘이 건너편 꼬치 구멍 하나가 붙잡는 힘(걸이 꼬치 기준 {PEG_LIM:g} 뉴턴을 뒤판 두께에 견준 길이 비로) 아래, 구멍 벽을 누르는 세기는 {LIM_ACROSS:g} 아래",
        lift < PEG_LIM * (GUIDE_SK - YB - R - 0.3) / K.BOARD_T and side < LIM_ACROSS, f"밀어 올리는 힘 {lift:.1f} 뉴턴(붙잡는 힘 {PEG_LIM * (GUIDE_SK - YB - R - 0.3) / K.BOARD_T:.1f}), 벽 누름 {side:.2f}. 안내 꼬치 위끝은 윗받침 판에 {GUIDE_SK - CAP_Y0:.1f} mm 들어가 옆으로만 붙잡혀요")
    ap = assembly_path()
    lft = head_reach() + 2 * S_TRAV
    add("조립 순서가 실제로 됨(입체를 단계 순서대로 옮겨 그때 있는 부품과 겹침 0.01 세제곱 mm 이하, 지레 손잡이를 내렸을 때 머리가 멈춤 조각을 끼울 만큼 들림)", all(v[0] <= 0.01 for v in ap.values()) and lft > HEAD_UP, f"머리가 들릴 수 있는 높이 {lft:.1f}(필요 {HEAD_UP:.1f} mm), " + ", ".join(f"{k} {v[0]:.3f}" for k, v in ap.items()))
    texts = _texts()
    badc = [t for t in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "MPa", "뉴턴") if any(t in x for x in texts)]
    warn = all(k in " ".join(texts) for k in ("손을 떼지 말아요", "손가락을 넣지 않아요"))
    add("학생 글: 기호·어려운 단위 없음, 꼬치 자르기 글이 꼬치 목록과 같음, 단계 5~9개, 경고가 있음", not badc and cut_text() in GUIDE["steps"][0] and 5 <= len(GUIDE["steps"]) <= 9 and warn,
        f"기호 {badc or '없음'}, 자르기 {cut_text()}, 단계 {len(GUIDE['steps'])}개")
    return rows


# ═════════════════ 안내 글 ═════════════════
_SL = slack()
_RPS = open_rps(A_LOW * DEG)
_PH = ", ".join(PEG_HOLES)
_ST = [
    f"꼬치를 잘라요. {cut_text()}예요. 자른 끝은 사포로 매끈하게 다듬어요. {PIN} mm 꼬치 넷을 뒤판 {_PH} 구멍에 끝까지 꼭 끼워요. 받침틀(다른 부품을 모두 붙잡는 큰 판)의 구멍 넷을 이 꼬치에 맞춰요. 판이 뒤판에 닿을 때까지 밀어요.",
    f"{GUIDE_SK} mm 꼬치 둘을 {G1_HOLE}·{G2_HOLE} 구멍에 끝까지 세워요. 고무줄이 벨트 노릇을 해요. 책상 위에서 벨트 갈래(벨트를 위아래로 옮기는 부품)의 앞 틈과 뒤 틈에 고무줄을 끼워요. 고무줄 고리 안에 갈래의 앞 구멍만 들어가고, 뒤 구멍은 고리 밖에 있어야 해요. "
    "핀 구멍이 있는 쪽이 앞을 보게 해서, 고무줄을 끼운 채 두 꼬치에 위에서 끼워 내려요. 고무줄은 왼쪽으로 늘어뜨려 둬요.",
    f"꺾인 지레의 오른쪽 구멍 둘에 꼬치를 뒤에서 꽂아요. 곧은 팔 끝에는 {LPIN} mm, 위로 올라간 팔 끝에는 {LH_SK} mm 꼬치예요. 꼬치 뒤끝이 지레 뒷면의 돋은 곳과 나란하면 돼요. "
    f"지레의 굵은 굴대를 받침틀의 받침 통에 앞에서 끝까지 넣어요. {LOCK_SK} mm 꼬치를 받침 통 윗면 구멍에 꽂아 지레를 잠가요. "
    "지레 손잡이를 끝까지 올려요. 연결 막대를 왼쪽 아래로 비스듬히 들고 위 구멍을 지레 핀에 끼워요. 막대 아래끝을 벨트 갈래의 핀 자리 뒤로 돌려 내려요. 지레 핀 앞에 얇은 멈춤 고리(꼬치에 끼워 빠짐을 막는 고리)를 끼워요. "
    f"{PIN} mm 꼬치를 벨트 갈래 앞 구멍에 넣어 막대 아래 구멍까지 꽂아요.",
    f"{GATE_SK} mm 꼬치를 오른쪽 받침 기둥 구멍에 오른쪽에서 꽂아 왼쪽으로 조금 나오게 해요. 나온 끝에 수문 기어(깃발 원판이 붙은 기어)를 끼우고, 깃발 원판이 받침틀에 닿을 때까지 오른쪽으로 밀어 둬요. "
    f"{FAR_SK} mm 꼬치를 {FAR_HOLE} 구멍에 끝까지 세우고, 두꺼운 멈춤 고리를 바닥판까지 내려요. 풀리 달린 베벨 기어(원뿔 모양 기어) 하나를 이가 난 넓은 쪽이 아래로 가게 끼워요. 고무줄이 이 꼬치에 걸리지 않게 해요. 그림은 나중에 두 기어를 맞물린 모습이에요.",
    f"책상 위에서 팔과 링크를 이어요. 링크(짧은 막대)의 한쪽 구멍을 팔 가운데 구멍에 맞춰요. {PIN} mm 꼬치를 링크 쪽부터 넣어 팔까지 꽂아요. 꼬치가 링크 바깥으로 2 mm 쯤 남게 해요. 두 벌 만들어요.",
    f"팔 위쪽 구멍을 조속기 머리(위에서 팔을 매다는 부품)의 틈에 넣고 {PIN} mm 꼬치로 꿰어요. 두 팔 모두 해요. 링크 아래 구멍은 슬리브(굴대를 따라 오르내리는 긴 관)의 귀 틈에 넣고 {PIN} mm 꼬치로 꿰어요. "
    "다 만든 조속기를 앞에서 받침틀 가운데로 밀어 넣어요. 머리는 위 선반 밑에, 슬리브 아래 원판은 지레의 집게 사이에 들어가요. 머리 구멍의 평평한 쪽을 왼쪽에 둬요.",
    "고정 풀리, 헐거운 풀리, 고정 풀리를 차례로 쌓아요. 고정 풀리는 구멍 한쪽이 평평해요. 평평한 쪽 둘을 모두 왼쪽에 맞춰요. 쌓은 셋에 고무줄 왼쪽 끝을 두르고, 앞에서 받침틀 아래 선반 위로 밀어 넣어요. "
    "굴대를 위에서 꽂아요. 손잡이 팔이 오른쪽을 보게 하고 살살 돌리며 아래 선반까지 내려요. "
    f"지레 손잡이를 내리고, 조속기 머리를 위 선반까지 들어 올려요. 머리 밑에 보이는 굴대 홈에 멈춤 조각을 앞에서 끼워요. 머리를 내리면 멈춤 조각이 머리 밑에 숨어요. 굴대 손잡이 구멍에 {HANDLE_SK} mm 꼬치를 꽂아요.",
    "지레의 곧은 팔을 수평으로 둬요. 고무줄 오른쪽 끝을 당겨 건너편 꼬치 위로 넘기고, 건너편 헐거운 풀리에 두른 채 꼬치를 따라 끼워 내려요. 두 번째 베벨 기어를 이가 난 넓은 쪽이 위로 가게 끼워요. "
    f"기둥 밖으로 나온 수문 꼬치를 왼쪽으로 밀어요. 꼬치가 기둥 밖으로 {GS_X1 - POST_X[1]:.0f} mm 쯤 남으면 기어 셋의 이가 맞물려요. 뻑뻑하면 꼬치를 오른쪽으로 종이 한두 장 두께만큼 물려요. "
    "윗받침 판을 앞에서 가져와 꼬치 셋과 기둥 구멍에 맞춰 끝까지 눌러 끼워요.",
    "한 손으로 지레 손잡이를 잡아요. 다른 손으로 굴대 손잡이를 위에서 보아 시계 반대 방향으로 천천히 돌려요. 지레의 곧은 팔이 수평이면 벨트가 가운데 풀리에 있고 수문 기어는 쉬어요. 돌리면서 지레 손잡이를 천천히 끝까지 내리고 두 바퀴쯤 더 돌려요. 공이 벌어지고, 벨트가 아래 풀리로 옮겨 가 수문 기어가 돌아요. "
    "이번에는 지레 손잡이를 끝까지 올려요. 공이 처지고, 벨트가 위 풀리로 가서 수문 기어가 거꾸로 돌아요. 굴대가 멈춰 있을 때는 벨트가 잘 안 옮겨 가니 꼭 돌리면서 움직여요. 돌리는 동안 지레 손잡이에서 손을 떼지 말아요. 도는 공과 받침틀 사이, 지레와 윗받침 판 사이, 맞물린 기어 사이에는 손가락을 넣지 않아요.",
]
GUIDE = dict(
    principle="물레방아 조속기는 물레방아가 너무 빨라지거나 느려지지 않게 물의 양을 바꿔 주는 장치예요(조속기는 빠르기를 고르게 맞추는 장치예요). 물레방아가 돌리는 세로 굴대에 공 둘이 매달려 있어요. "
              "진짜 기계는 빨리 돌수록 공이 바깥으로 벌어지려는 힘(원심력)이 커져요. 공이 벌어지면 슬리브(굴대를 따라 오르내리는 관)가 올라가요. 슬리브는 꺾인 지레의 한쪽 끝을 밀고, 지레의 다른 쪽 끝은 연결 막대로 벨트 갈래를 내려요. "
              "굴대에는 풀리(벨트를 거는 바퀴)가 셋 쌓여 있어요. 위와 아래 풀리는 굴대와 함께 돌고, 가운데 풀리는 헐거워서 굴대가 돌아도 힘을 전하지 않아요. 알맞은 빠르기에서는 벨트가 가운데 풀리에 있어서 수문(물길을 여닫는 문)이 그대로 있어요. "
              "빨라지면 벨트가 아래 풀리로 옮겨 가서 수문을 움직여 물을 줄여요. 느려지면 위 풀리로 옮겨 가서 물을 늘려요. 건너편의 위·아래 베벨 기어(원뿔 모양 기어)는 같은 수문 기어를 서로 반대쪽에서 물고 있어요. 그래서 굴대는 늘 같은 방향으로 도는데도 수문 기어는 두 방향으로 돌 수 있어요. "
              f"이 모형의 공은 가벼워요. 계산해 보니 공이 스스로 벌어지려면 1초에 {_RPS:.1f}바퀴보다 빨리 돌려야 해요. 손으로는 어려워요. 그래서 다른 손이 지레 손잡이로 공이 벌어지는 힘을 대신해요. 손잡이를 내리면 빠를 때, 올리면 느릴 때예요. 부품이 이어진 차례와 움직이는 방향은 책의 기계와 같아요. "
              "다만 진짜 기계에서는 공이 지레를 움직이고, 이 모형에서는 지레가 공을 움직여요. 그래서 이 모형의 공은 벨트를 옮기는 일을 하지 않아요. 진짜 기계라면 공이 어떻게 벌어지고 처지는지를 보여 줄 뿐이에요.",
    steps=_ST,
    ask=["벨트가 가운데 헐거운 풀리에 있을 때 굴대는 도는데 수문 기어는 왜 쉴까요?",
         "굴대는 늘 같은 방향으로 도는데 수문 기어는 어떻게 두 방향으로 돌 수 있을까요? 위 베벨 기어와 아래 베벨 기어가 도는 방향을 살펴봐요.",
         "공을 더 무겁게 만들면, 공이 스스로 벌어지는 데 필요한 빠르기가 달라질까요? 공을 벌리는 힘과 공의 무게가 함께 커지는 것을 생각해 봐요."],
    simplify=[
        f"움직이는 힘: 원본은 원심력으로 공이 벌어져 지레를 움직여요. 출력한 공은 1초에 {_RPS:.1f}바퀴를 넘어야 벌어지기 시작해요. 손은 1초에 2바퀴쯤이라 힘이 많이 모자라요. 게다가 벨트를 옮기는 힘까지 더 들어요. 그래서 지레에 손잡이를 달아 손이 그 힘을 대신해요.",
        "내려오는 힘: 원본은 느려지면 공이 제 무게로 처져요. 여기서는 지레 끝 집게가 슬리브 원판을 위아래에서 물어서, 손이 공을 벌리기도 하고 처지게도 해요. 지레는 손잡이 쪽이 조금 더 무거워서, 손을 놓으면 손잡이가 저절로 내려갈 수 있어요.",
        "건너편: 책의 그림에는 벨트 오른쪽이 나오지 않아요. 위와 아래 풀리가 같은 굴대에 붙어 있어서, 건너편에도 풀리 셋과 베벨 기어 둘이 있어야 수문을 두 방향으로 움직일 수 있어요. 3D 모델도 이렇게 채워 넣었어요. 수문은 만들지 않았어요. 홈이 난 깃발 원판이 도는 방향으로 수문이 움직이는 쪽을 보여 줘요.",
        f"크기: 벨트를 옮기는 거리가 너무 작으면 헛도는 틈에 묻혀 버려요. 그래서 풀리 사이를 {P:.1f} mm 로 넓혔어요(모델은 4.5 mm). 조속기는 받침틀 안에 들어가게 줄였어요. 지레는 위아래로 {math.degrees(TH_MAX):.0f}도씩(모델 19도), 팔은 {math.degrees(gov_angle(-TH_MAX)[1]):.0f}도에서 {math.degrees(gov_angle(TH_MAX)[1]):.0f}도까지(모델 21도에서 56도) 움직여요. "
        "링크는 팔의 힌지에서 핀까지보다 조금 더 길어요. 공이 슬리브의 귀에 부딪히지 않게 하려는 거예요.",
        "기어: 이의 수를 16개에서 12개로 줄여 이를 굵게 했어요. 위와 아래가 똑같은 모양이라 한 가지를 두 개 뽑아요.",
        "굴대: 굴대를 눕혀 뽑으려고 한쪽을 평평하게 깎았어요. 이 평평한 면이 풀리와 머리를 함께 돌려요. 머리는 굴대 홈에 끼운 멈춤 조각이 받쳐요. 손잡이는 책에 없지만 물레방아 대신 손으로 돌리려고 달았어요.",
        "받침: 책의 틀과 지레 받침대를 받침틀 하나로 합쳤어요. 윗받침 판이 세로 꼬치 셋의 위끝을 묶어서 휘지 않게 해요. 지레가 너무 기울지 않게 받침틀에 멈춤 턱이 위아래로 있어요.",
        f"헛도는 틈: 지레 손잡이의 방향을 바꾸면 처음 {_SL['손잡이']:.1f} mm 쯤은 벨트 갈래가 안 움직여요. 핀 구멍을 조금 크게 뚫어 잘 돌게 했기 때문이에요. 굴대는 고정 풀리 안에서 {_SL['풀리 열쇠']:.0f}도쯤, 수문 기어는 이 사이에서 {_SL['수문']:.0f}도쯤 헛돌아요.",
        f"벨트: 납작한 가죽 벨트 대신 고무줄을 써요. 풀리 가운데를 {CROWN:g} mm 볼록하게 해서 고무줄이 가운데로 모여요. 수문 기어를 빨리 돌리다가 벨트를 가운데로 옮기면, 수문 기어가 제 기세로 많으면 {coast_deg():.0f}도(4분의 1바퀴에 가까워요)까지 더 돌고 멈춰요. 천천히 돌리면 훨씬 덜 돌아요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 굴대는 평평한 면을, 받침틀은 넓은 판을 출력판에 놓아요. 머리와 윗받침 판은 뒤집어 뽑아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
         "고무줄이 미끄러지면 조금 더 짧은 것으로 바꿔요. 바꾸려면 굴대와 윗받침 판, 벨트 갈래를 빼야 하니 처음부터 길이를 재고 골라요. 분해할 때는 조속기 머리를 들어 올리고 멈춤 조각을 앞으로 빼요.",
)


# ═════════════════ 그림 ═════════════════
COL = {"받침틀": ("#d3f0da", "#15803d"), "굴대": ("#e9d5ff", "#7e22ce"), "조속기": ("#ffd9b3", "#c2560c"), "링크": ("#fde68a", "#a16207"), "지레": ("#ccfbf1", "#0f766e"),
       "막대": ("#fecdd3", "#be123c"), "갈래": ("#cfe5ff", "#1d4ed8"), "고정": ("#c7b8f5", "#5b21b6"), "헐": ("#f1f5f9", "#475569"), "기어": ("#fbcfe8", "#a21caf"),
       "꼬치": ("#d9b47a", "#6b4f2a"), "고리": ("#dbe3ec", "#64748b"), "판": ("#e5e7eb", "#6b7280"), "벨트": ("#dc2626", "#7f1d1d")}


COL_R = K.COLS[-1]


def front(m):
    """앞에서 본 모양(뚫린 창·구멍은 뚫린 채로)"""
    return K.D.man_plan(m)


def top_view(m):
    """위에서 본 그림자(가로 x, 아래쪽이 앞)"""
    return K.D.man_plan(T(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]))


def color_of(k):
    for key, words in (("고리", ("고리",)), ("꼬치", ("꼬치", "핀")), ("벨트", ("벨트입체",)), ("고정", ("고정 풀리",)), ("헐", ("헐거운",)), ("기어", ("기어",)), ("갈래", ("갈래",)), ("막대", ("연결 막대",)),
                       ("링크", ("링크",)), ("지레", ("지레",)), ("조속기", ("공", "슬리브", "머리", "멈춤")), ("굴대", ("굴대",)), ("판", ("윗받침",)), ("받침틀", ("받침틀",))):
        if any(w in k for w in words):
            return COL[key]
    return COL["판"]


def _scene(th, psi=0.0):
    d, st = pose(th, psi), statics()
    d.update({k: v for k, v in st.items() if k not in ("뒤판", "바닥판")})
    d["벨트입체"] = belt_asm(fork_y(th))
    return d


def _paint(f, d, view, key, skip=()):
    for k in sorted((k for k in d if k not in skip), key=lambda k: -1e9 if k == "받침틀" else key(d[k])):          # 받침틀 판이 맨 뒤
        c = color_of(k)
        f.path(view(d[k]), c[0], c[1], 1.0, 0.95)


def draw():
    f = K.Fig(1230, 1160)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(알맞은 빠르기: 벨트가 가운데 풀리)", "h", "start", px=True)
    fz = lambda m: m.bounding_box()[5]                                        # noqa: E731
    fy = lambda m: m.bounding_box()[4]                                        # noqa: E731
    sc = 3.5
    oy = 60 + 188 * sc
    f.at(440, oy, sc)
    f.board(cols=("E", COL_R), rows=(1, 15), labels=False)
    f.path(box(-88, 0, 88, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = _scene(0.0)
    _paint(f, d, front, fz)
    f.arc_arrow(XS, H_TIP + 1, 20.0, 200, 340)
    L = f.label
    L(XS + HR, H_TIP - 5, 12, H_TIP, "굴대 손잡이", "start")
    L(XS - 8, (Y_TSB + Y_TS1) / 2, -74, Y_TS1 + 12, "받침틀 위 선반", "end")
    L(XS - 10, Y_H, -74, Y_H + 10, "조속기 머리", "end")
    L(XS - 29, Y_H - 18, -74, Y_H - 12, "공 달린 팔", "end")
    L(XS - 11, Y_EAR0 + 8, -74, Y_EAR0 + 10, "링크", "end")
    L(XS - 5, YP + 14, -74, YP + 16, "슬리브", "end")
    L(XS - 9, YP, -74, YP - 2, "슬리브 원판", "end")
    L(XS - 8, YB + P, -74, YB + P + 6, "고정 풀리(위)", "end")
    L(XS - 8, YB - 2.5, -74, YB - 3, "헐거운 풀리(가운데)", "end")
    L(XS - 8, YB - P, -74, YB - P - 5, "고정 풀리(아래)", "end")
    hx, hy = lpt(0, HX, HY)
    L(hx, hy, 40, hy + 14, "지레 손잡이", "start")
    L(XP + 12, YP + 4, 40, hy + 2, "꺾인 지레", "start")
    L(-1, YP - 14, 40, YP - 2, "연결 막대", "start")
    L(XG + 3, YB + 9, 92, YP + 2, "벨트 갈래", "start")
    L(24, YB, 92, YB + 33, "벨트(고무줄)", "start")
    L(XF + 12, CAP_Y0 + 3, 92, CAP_Y0 + 4, "윗받침 판", "start")
    L(XF + 6, YB + 14, 92, YB + 11, "위 베벨 기어", "start")
    L(XPN + 5, YB - 4, 92, YB, "수문 기어(깃발 원판)", "start")
    L(XF + 6, YB - 14, 92, YB - 12, "아래 베벨 기어", "start")
    # 오른쪽 위: 느림·빠름
    s2 = 1.55
    keep = ("슬리브", "지레", "연결 막대", "벨트 갈래", "벨트입체", "오른 팔과 공", "왼 팔과 공", "오른 링크", "왼 링크", "아래 고정 풀리", "헐거운 풀리", "위 고정 풀리", "조속기 머리", "지레 손잡이 꼬치")
    for i, (th, t1, t2) in enumerate(((TH_MAX, "빠를 때(지레 손잡이를 내림)", "벨트가 아래 풀리로 가요"), (-TH_MAX, "느릴 때(지레 손잡이를 올림)", "벨트가 위 풀리로 가요"))):
        y0 = 78 + i * 262
        f.text(960, y0, t1, "t", "start", px=True)
        f.text(960, y0 + 18, t2, "s", "start", px=True)
        f.at(1065, y0 + 28 + 140 * s2, s2)
        dd = _scene(th)
        _paint(f, {k: dd[k] for k in keep}, front, fz)
    # 아래: 위에서 본 벨트와 기어
    f.text(20, oy + 34, "위에서 본 벨트와 기어(아래쪽이 앞, 윗부분은 뺐어요)", "t", "start", px=True)
    s3 = 3.2
    f.at(440, oy + 78, s3)
    f.path(box(-88, 0, 88, K.BOARD_T), "#e8d3b0", "#9a7b4f", 1.0)
    dd = {k: d[k] for k in ("아래 기어·풀리", "수문 기어", "수문 꼬치", "헐거운 풀리", "건너편 헐거운 풀리", "벨트 갈래", "벨트입체", "앞 안내 꼬치", "뒤 안내 꼬치", "건너편 꼬치")}
    _paint(f, dd, top_view, fy)
    f.path(circ(SR2, XS, -ZS).intersection(box(XS - FLAT, -99, 99, 99)), *COL["굴대"], 1.0)
    f.label(XS, -ZS, -74, -ZS + 8, "굴대", "end")
    f.label(XG, -ZG2, 88, -8, "뒤 안내 꼬치(고무줄 고리 밖)", "start")
    f.label(XG, -ZG1, -74, -ZG1 + 16, "앞 안내 꼬치(고무줄 고리 안)", "end")
    f.label(-14, -strand_z(-14, 1), -74, -strand_z(-14, 1) - 4, "벨트 앞 가닥", "end")
    f.label(XPN + 5, -ZF + 12, 88, -22, "수문 기어", "start")
    f.label(XF, -ZF, 88, -50, f"건너편 축({FAR_HOLE})", "start")
    yn = oy + 78 + 60 * s3 + 24
    K.notes(f, yn, [
        f"뒤판에 꽂는 꼬치: 받침틀 걸이 {_PH}. 바닥판에 세우는 꼬치: {G1_HOLE}·{G2_HOLE}(벨트 갈래 안내), {FAR_HOLE}(건너편 축).",
        f"벨트는 {P:.1f} mm 씩 옮겨 가요. 위 베벨 기어와 아래 베벨 기어는 늘 서로 거꾸로 돌아서, 벨트가 어느 쪽에 걸리느냐에 따라 수문 기어가 도는 방향이 바뀌어요.",
        f"공이 스스로 벌어지려면 1초에 {_RPS:.1f}바퀴를 넘어야 해서, 손이 지레 손잡이로 공의 힘을 대신해요.",
    ], x=20)
    f.h = yn + 3 * 18 + 16
    out = [f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")]
    return out + [draw_parts(), draw_steps()]


def draw_parts():
    """(glm 163_g3 를 고침)"""
    f = K.Fig(1180, 1200)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    cw, ch, left, top = 288, 215, 14, 45
    for i, p in enumerate(PARTS):
        cx, cy = left + (i % 4) * cw, top + (i // 4) * ch
        f.raw(f'<rect x="{cx}" y="{cy}" width="{cw - 6}" height="{ch - 6}" rx="10" fill="none" stroke="#cccccc" stroke-width="1"/>')
        m = p["make"]()
        side = p["file"][4:-4] in ("head", "sleeve", "far-gear", "lever", "shaft", "gate-gear")
        plan = K.D.man_project(m.rotate((-90, 0, 0))) if side else K.D.man_plan(m)
        x0, y0, x1, y1 = plan.bounds
        s = min((cw - 40) / (x1 - x0), 138 / (y1 - y0), 3.2)
        f.text(cx + 10, cy + 20, f"{chr(0x2460 + i)} {p['label'].split('(')[0].strip()} {p['count']}개", "t", "start", px=True)
        f.at(cx + cw / 2 - (x0 + x1) / 2 * s, cy + 104 + (y0 + y1) / 2 * s, s)
        f.printed(plan, 0.95)
        b = m.bounding_box()
        f.text(cx + cw / 2, cy + 198, f"{b[3] - b[0]:.0f} 곱하기 {b[4] - b[1]:.0f}, 높이 {b[5]:.0f} mm({'옆에서' if side else '위에서'} 본 모습)", "s", "middle", px=True)
    y = top + 4 * ch + 26
    f.text(20, y, f"꼬치 자르기 표(모두 {sum(s['count'] for s in SKEWERS)}개): {cut_text()}", "t", "start", px=True)
    for s in SKEWERS:
        y += 21
        f.text(32, y, f"{s['len']} mm {s['count']}개 — {s['use']}" + (f": {', '.join(s['at'])}" if s["at"] else ""), "s", "start", px=True)
    y += 24
    f.text(20, y, f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개, 두꺼운 것(4 mm) {RINGS[4]}개. 준비물: {BAND_LABEL} {BUY[0][1]}", "t", "start", px=True)
    f.h = y + 22
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


# ═════════════════ 단계(그림·입체 함께 쓰는 표) ═════════════════
@lru_cache(None)
def stages():
    """단계마다 새로 끼우는 것: (종류, 파일·길이·두께·이름, 자리, 입체)"""
    d, st = pose(0.0), statics()
    pr = lambda f, m: ("print", f"163-{f}.stl", None, m)                       # noqa: E731
    sk = lambda n, m, at=None: ("skewer", n, at, m)                            # noqa: E731
    rg = lambda t, m: ("ring", t, None, m)                                     # noqa: E731
    lay = band_solid(*lay_ends(), RP + 0.02, YB, YB, BAND_W, BAND_T, 96)
    return (
        tuple(sk(PIN, st[f"걸이 꼬치 {i + 1}"], h) for i, h in enumerate(PEG_HOLES)) + (pr("frame", st["받침틀"]),),
        (sk(GUIDE_SK, st["앞 안내 꼬치"], G1_HOLE), sk(GUIDE_SK, st["뒤 안내 꼬치"], G2_HOLE), pr("fork", d["벨트 갈래"]), ("lay", BAND_LABEL, None, lay)),
        (pr("lever", d["지레"]), sk(LPIN, d["지레 핀"]), sk(LH_SK, d["지레 손잡이 꼬치"]), sk(LOCK_SK, st["지레 잠금 꼬치"]), pr("link", d["연결 막대"]), rg(2, d["지레 핀 고리"]), sk(PIN, d["갈래 핀"])),
        (sk(GATE_SK, st["수문 꼬치"]), pr("gate-gear", d["수문 기어"]), sk(FAR_SK, st["건너편 꼬치"], FAR_HOLE), rg(4, st["건너편 아래 고리"]), pr("far-gear", d["아래 기어·풀리"])),
        (pr("arm", d["오른 팔과 공"]), pr("arm", d["왼 팔과 공"]), pr("glink", d["오른 링크"]), pr("glink", d["왼 링크"]), sk(PIN, d["오른 링크 핀"]), sk(PIN, d["왼 링크 핀"])),
        (pr("head", d["조속기 머리"]), sk(PIN, d["오른 팔 핀"]), sk(PIN, d["왼 팔 핀"]), pr("sleeve", d["슬리브"]), sk(PIN, d["오른 귀 핀"]), sk(PIN, d["왼 귀 핀"])),
        (pr("pulley-fix", d["아래 고정 풀리"]), pr("pulley-loose", d["헐거운 풀리"]), pr("pulley-fix", d["위 고정 풀리"]), pr("shaft", d["굴대·손잡이 팔"]), pr("clip", d["멈춤 조각"]), sk(HANDLE_SK, d["손잡이 꼬치"])),
        (pr("far-loose", d["건너편 헐거운 풀리"]), pr("far-gear", d["위 기어·풀리"]), pr("cap", st["윗받침 판"]), ("belt", BAND_LABEL, None, belt_asm(YB))),
        (),
    )


def draw_steps():
    cap = [f"꼬치를 잘라요({cut_text()}). {PIN} mm 꼬치 넷을 {_PH} 에 꽂고 받침틀을 밀어 끼워요.",
           "안내 꼬치 둘을 바닥판에 세워요. 고무줄을 끼운 벨트 갈래를 위에서 내려 끼워요. 고무줄은 앞 꼬치만 둘러요.",
           "지레를 받침 통에 넣고 위에서 잠금 꼬치를 꽂아요. 연결 막대로 지레와 벨트 갈래를 이어요.",
           "수문 기어를 오른쪽 기둥 꼬치에 끼워요. 건너편 꼬치에 두꺼운 고리와 베벨 기어를 끼워요.",
           f"책상 위에서 팔과 링크를 {PIN} mm 꼬치로 이어요(두 벌).",
           "머리와 슬리브를 달아 조속기를 만들고, 받침틀 가운데로 밀어 넣어요.",
           "풀리 셋에 고무줄을 둘러 아래 선반에 올려요. 굴대를 위에서 꽂고 멈춤 조각과 손잡이를 끼워요.",
           "고무줄을 건너편 헐거운 풀리에 걸고, 위 베벨 기어를 끼워요. 수문 기어를 밀어 맞물리고 윗받침 판을 덮어요.",
           "굴대를 돌리며 지레 손잡이를 내리고 올려요. 벨트가 옮겨 가고 수문 기어가 도는 방향이 바뀌어요."]
    steps, old = [], []
    for i, stg in enumerate(stages()):
        new = [front(m) for _, _, _, m in stg]
        e = dict(cap=cap[i], new=new, old=list(old))
        if i == 0:
            e.update(sk=list(PEG_HOLES), stack=[("뒤판", K.BOARD_T, "board"), ("받침틀", PBOSS_T, "new")], stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)")
        else:
            e["sk_old"] = list(PEG_HOLES)
        if i == 6:
            e["arrows"] = [(XS - 14, Y_TS1 + 26, XS - 14, Y_TS1 + 6)]
        if i == 8:
            hx, hy = lpt(0, HX, HY)
            e["arrows"] = [(hx + 10, hy + 2, hx + 10, hy - 14), (hx + 18, hy - 2, hx + 18, hy + 14)]
            e["spin"] = [(XS, Y_TS1 + 34, 20.0, 200, 340)]
        steps.append(e)
        old += [front(m) for k, _, _, m in stg if k != "lay"]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("D", COL_R), rows=(1, 15), turn=0, per_row=3, pw=360,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 파란 글자 = 뒤판 구멍 이름. 뒤에 가려 안 보이는 부품은 입체 단계 그림에서 봐요."])


def steps3d():
    out = []
    for text, stg in zip(GUIDE["steps"], stages()):
        add = []
        for kind, a, at, m in stg:
            if kind == "print":
                add.append(dict(kind="print", file=a, solid=m))
            elif kind == "skewer":
                add.append(dict(kind="skewer", len=a, solid=m, **({"at": at} if at else {})))
            elif kind == "ring":
                add.append(dict(kind="ring", t=a, solid=m))
            elif kind == "belt":
                add.append(dict(kind="buy", label=a, solid=m))
        out.append(dict(text=text, add=add))
    out[1]["extra"] = [dict(kind="buy", label=BAND_LABEL, n=1)]
    return dict(turn=0, view=dict(az=28, el=20, zoom=1.0), steps=out)
