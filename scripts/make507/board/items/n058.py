# 058 세 단 속도 기어 (구멍판·출력만으로) — 고무줄을 옮겨 거는 풀리에 따라 기어 세 쌍 가운데 한 쌍만 힘을 전해서 출력 축이 세 가지 빠르기로 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m058.ts, 설계표: docs/mm507-sheets/058.md
#
# 모델: 위 원동 드럼의 평벨트를 주축의 같은 크기 풀리(헐거운 L, P1, P2, P3) 사이로 옮겨 걸어요. P1·P2·P3 는 주축과 속 빈 축 둘로
#   기어 A(14이)·B(19이)·C(24이)와 각각 한 몸이고, 아래 축의 기어 A'(24)·B'(19)·C'(14)가 한 몸이라 속도 비 14/24, 1, 24/14.
# 여기서는 꼬치가 돌지 않으니 가로 축 셋을 뒤판에 수직인 꼬치 셋(K13 드럼, K8 받침, K4 출력)으로 바꿔요.
#   받침 꼬치에는 「풀리 + 기어」 한 몸 셋을 앞뒤로 쌓아 서로 따로 돌게 해요(속 빈 축 대신).
#   풀리 사이의 기어가 출력 기어와 맞물려 있으면 고무줄이 그 기어를 넘을 수 없어요(아래 물림 자리를 지나야 해서).
#   그래서 고무줄은 출력 계단 기어를 끼우기 전에 걸고, 빠르기를 바꿀 때는 출력 계단 기어를 앞으로 뺐다가 다시 끼워요.
#   (모델처럼 속 빈 축을 세 겹으로 끼우면 풀리끼리 붙일 수 있지만, 구멍 헐거움이 세 번 쌓여 기어가 흔들리고 꼬치가 더 길게 나와야 해요.)
#   기어 축 사이를 구멍 4칸(40 mm)에 맞추려고 모듈 2(모델과 같음)에서 이 수를 15 : 25, 20 : 20, 25 : 15 로 했어요(합 40, 모델은 합 38).
#   출력 몸통은 기어 셋(15·20·25이)과 그 사이 통이 한 몸인 계단 기어예요(앞쪽 큰 기어를 바닥에 놓고 뽑아요).
#   몸통 사이에 기어가 있어서 고무줄은 옮길 때 꼭 기어 위를 넘어가요. 그래서 두 풀리에 한꺼번에 걸릴 수 없어요.
#
# 층(뒤판 앞면 = 0, 앞으로 +, mm). 풀리 폭 7, 기어 두께 4.5, 몸통 사이 0.5.
#   풀리 홈: 기어 쪽 벽은 곧게 서고(뽑을 때 위를 보는 면) 뒤쪽 벽은 45° 비탈, 깊이 3.5, 바닥 폭 1. 고무줄은 두 벽 사이에 끼여 앉아요.
#   받침 축(K8): [몸통1] 풀리 0~7(홈 5.5) · 기어 25이 7~11.5 / [몸통2] 풀리 12~19(홈 17.5) · 기어 20이 19~23.5 /
#               [몸통3] 풀리 24~31(홈 29.5) · 기어 15이 31~35.5 / 고리 36~38
#   출력 축(K4): 허브 0~6.5 · 기어 15이 6.5~12 · 통 12~18.5 · 기어 20이 18.5~24 · 통 24~30.5 · 기어 25이 30.5~35.5 / 고리 36~38
#   원동 축(K13): 드럼 0~31(홈 5.5 · 17.5 · 29.5) · 앞 판과 손잡이 팔 31~37 / 고리 37.5~39.5
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 58
NAME = "세 단 속도 기어"
MODEL = "m058"

DEG = math.pi / 180
BOARD_T = K.BOARD_T

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_M = 0.04 * K.UNIT                        # 모듈 2 mm
MODEL_C = 0.76 * K.UNIT                        # 주축 ↔ 아래 축 38 mm
MODEL_DM = (2.52 - 1.52) * K.UNIT              # 드럼 ↔ 주축 50 mm
MODEL_R = 0.42 * K.UNIT                        # 드럼·풀리 반지름 21 mm
MODEL_PAIRS = ((14, 24), (19, 19), (24, 14))   # (주축 쪽, 아래 축 쪽)
MODEL_SPEED = tuple(a / b for a, b in MODEL_PAIRS)

# ═════════════════ 자리 ═════════════════
H_D, H_M, H_O = "K13", "K8", "K4"              # 원동 축 · 받침 축 · 출력 축 구멍
DX, DY = K.hole(H_D)                           # (0, 140)
MX, MY = K.hole(H_M)                           # (0, 90)
OX, OY = K.hole(H_O)                           # (0, 50)
C_MO = MY - OY                                 # 기어 축 사이 40 mm(구멍 4칸)
C_DM = DY - MY                                 # 드럼 ↔ 받침 축 50 mm(구멍 5칸, 모델과 같음)

# ═════════════════ 기어 ═════════════════
ZM = (25, 20, 15)                              # 받침 축 몸통 1·2·3(뒤에서 앞으로)의 기어 이 수
ZO = tuple(40 - z for z in ZM)                 # 출력 몸통 기어(같은 층): 15, 20, 25
M = 2 * C_MO / (ZM[0] + ZO[0])                 # 모듈 2.0
SPEED = tuple(a / b for a, b in zip(ZM, ZO))   # 출력 / 드럼: 1.667, 1, 0.6
MODEL_OF = (2, 1, 0)                           # 이 단이 모델의 어느 쌍과 같은가(빠름 24:14, 같음 19:19, 느림 14:24)
BL = 0.3                                       # 이 두께에서 뺀 틈(기어마다). 축이 0.4 mm 가까워져도 노는 틈이 남게
PLAY = (K.TURN_D - K.SKEWER_D) / 2             # 꼬치와 도는 구멍 사이 한쪽 여유(0.2)
TIP_MIN = 0.8


def rp(z):
    return M * z / 2


def ra(z):
    return rp(z) + M


def rf(z):
    return rp(z) - 1.25 * M


# ═════════════════ 풀리(한쪽 곧은 벽 + 45° 비탈 홈, 고무줄 Ø2) ═════════════════
RO = 12.0                                      # 풀리·드럼 바깥 반지름(모델 21)
DEPTH = 3.5                                    # 홈 깊이
GW = 1.0                                       # 홈 바닥 폭
RB = RO - DEPTH                                # 홈 바닥 반지름 8.5
MOUTH = GW + DEPTH                             # 홈 입구 4.5(곧은 벽 + 45° 비탈)
FL_BIG, FL_SMALL = 2.0, 0.5                    # 풀리 날: 이웃 몸통 쪽 2, 제 기어 쪽 0.5(기어 면이 받쳐 줌)
PW = FL_BIG + MOUTH + FL_SMALL                 # 풀리 폭 7
GT = 4.5                                       # 기어 두께
GAP = 0.5                                      # 몸통 사이 틈
BAND_D = 2.0
BAND_MIN, BAND_MAX = 1.5, 2.0
EA_BAND = 5.0                                  # 둥근 고무줄 Ø2 의 「늘어남 100% 가정 힘」N
MU_BELT = 0.4                                  # 고무줄 ↔ 풀리 마찰계수(낮게)
MU_FRIC = 0.3                                  # 몸통 ↔ 꼬치 마찰계수
E_BAMBOO, STRESS_BAMBOO = 5000.0, 60.0         # 대나무 꼬치 휨 탄성·강도(MPa, 낮게)


def seat(rb, d):
    """곧은 벽과 45° 비탈 사이에 끼여 앉은 둥근 줄 가운데 반지름(d/√2 ≥ GW 일 때 바닥에 안 닿음)"""
    return rb + d / 2 - GW + d / math.sqrt(2)


RHO = seat(RB, BAND_D)                         # 고무줄 경로 반지름 9.91

# ═════════════════ 층(z) ═════════════════
Z_P = ((0.0, 7.0), (12.0, 19.0), (24.0, 31.0))     # 받침 축 풀리 셋
Z_G = ((7.0, 11.5), (19.0, 23.5), (31.0, 35.5))    # 받침 축 기어 셋
ZF = tuple(p1 - FL_SMALL for _, p1 in Z_P)         # 홈의 곧은 벽(기어 쪽) 6.5 · 18.5 · 30.5 (드럼도 같음)
GC = tuple(z - BAND_D / 2 for z in ZF)             # 굵기 2 mm 고무줄 가운데 5.5 · 17.5 · 29.5
Z_OG = ((6.5, 12.0), (18.5, 24.0), (30.5, 35.5))   # 출력 몸통 기어 셋(받침 기어보다 조금 넓게)
Z_OHUB = (0.0, 6.5)
OHUB_R = 8.0
Z_OS = ((12.0, 18.5), (24.0, 30.5))                # 출력 몸통 통 둘
R_OS = ((ra(ZO[0]) + rf(ZO[1])) / 2, (ra(ZO[1]) + rf(ZO[2])) / 2)   # 17.25, 22.25: 아래 기어 이끝보다 크고 위 기어 이뿌리보다 작게
Z_DRUM = (0.0, 31.0)
Z_DARM = (31.0, 37.0)                              # 드럼 앞 판 + 손잡이 팔
DISK_R = RO + 1.0                                  # 앞 판 둥근 부분(드럼보다 1 mm 커서 뽑을 때 드럼이 판 위에 얹힘)
ARM_L, ARM_W, PAD_R = 18.0, 10.0, 5.5              # 손잡이 구멍은 축에서 18 mm
HANDLE_LEN = 25
HANDLE_Z0 = 32.0
HANDLE_Z1 = HANDLE_Z0 + HANDLE_LEN                 # 57
RING_T = 2.0
Z_RING_M = (36.0, 38.0)
Z_RING_O = (36.0, 38.0)
Z_RING_D = (37.5, 39.5)
SK_LEN = 50
SK_BACK = 2.0
SK_Z = (-BOARD_T - SK_BACK, SK_LEN - BOARD_T - SK_BACK)   # (-8, 42)
TH_VIEW = 20.0

# 출력 몸통 속 빈 곳(앞면에서 판 창 셋, 45° 천장)
CAV_IN = K.TURN_D / 2 + 2.2                        # 꼬치 구멍 둘레 통
CAV_OUT = R_OS[0] - 2.0                            # 15.25
CAV_TOP = Z_OG[0][1] + (CAV_OUT - (rf(ZO[0]) - 2.0))   # 천장이 첫 기어 층에서 반지름 10.5 가 되는 높이(17.25)
CAV_SPW = 3.0                                      # 살 너비
MARK_DEG = 90.0                                    # 막힌 칸(표시)의 가운데 방향

# 받침 축 몸통1(25이) 창
G1_HUB, G1_RIM, G1_NSP, G1_SPW = RO + 2.0, 2.5, 4, 5.0

# 고무줄 길이
BAND_L = 2 * C_DM + 2 * math.pi * RHO              # 걸린 길이(늘어난 상태) 168.6
BAND_NAT = 140.0
BAND_NAT_LO, BAND_NAT_HI = 130.0, 150.0
BAND_BREAK = 2.5                                   # 이만큼(250%)까지는 잠깐 늘려도 괜찮다고 봄(고무는 보통 5배 넘게 늘어나요)


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def cyl(r, z0, z1, seg=128):
    return mf.Manifold.cylinder(z1 - z0, r, circular_segments=seg).translate((0, 0, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def vol(m):
    return float(m.volume())


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def at(m, x, y, deg=0.0):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def flip(m, z_front):
    """앞면(z_front)이 바닥(z=0)이 되도록 거꾸로 세워 뽑는 자세"""
    return m.rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, z_front))


# ═════════════════ 기어 만드는 함수(024 에서 베껴 씀, 홀수 이도 되게 고침) ═════════════════
@lru_cache(None)
def spur_outline(z, m=None, bl=BL):
    """곧은 이 기어 바깥 윤곽(인벌류트, 압력각 20°). 0번 이의 가운데가 +x 쪽. 이 두께 = πm/2 − bl"""
    return K.gear(z, M if m is None else m, bl=bl)


def mesh_phase(z1, z2, th1):
    """기어 1(이 0번이 +x, 기어 2 는 +x 쪽)이 th1 도 돌았을 때 기어 2 가 이 사이에 물리는 각(반대 방향). 홀수 이도 맞음"""
    return 180.0 - 180.0 / z2 - (z1 / z2) * th1


def _gears_at(th1, dc, z1, z2, bl=BL, dth2=0.0):
    g1 = affinity.rotate(spur_outline(z1, M, bl), th1, origin=(0, 0))
    g2 = affinity.translate(affinity.rotate(spur_outline(z2, M, bl), mesh_phase(z1, z2, th1) + dth2, origin=(0, 0)), dc, 0.0)
    return g1, g2


def free_arc(th1, z1, z2, dc=C_MO, bl=BL, eps=1e-6):
    """기어 1 을 th1 에 붙잡고 기어 2 를 흔들어 닿기 전까지 돌 수 있는 각 (lo, hi)(도). 처음부터 겹치면 None"""
    g1 = affinity.rotate(spur_outline(z1, M, bl), th1, origin=(0, 0))
    base = affinity.rotate(spur_outline(z2, M, bl), mesh_phase(z1, z2, th1), origin=(0, 0))

    def ov(d):
        return g1.intersection(affinity.translate(affinity.rotate(base, d, origin=(0, 0)), dc, 0.0)).area

    if ov(0.0) > eps:
        return None
    out = []
    for sg in (1, -1):
        a, b, step = 0.0, None, 0.1
        while a < 8.0:
            if ov(sg * (a + step)) > eps:
                b = a + step
                break
            a += step
        if b is None:
            return None
        for _ in range(14):
            mid = (a + b) / 2
            if ov(sg * mid) > eps:
                b = mid
            else:
                a = mid
        out.append(sg * a)
    return out[1], out[0]


def pose_angles(g):
    """출력 몸통이 g 도일 때 받침 축 몸통 셋의 각. 출력 기어(아래)에서 받침 기어(위)로 가는 방향은 +90°"""
    return [mesh_phase(zo, zm, g - 90.0) + 90.0 for zm, zo in zip(ZM, ZO)]


# ═════════════════ 모양 ═════════════════
def win_shape(hub, win, n, w, deg0=0.0):
    sp = unary_union([affinity.rotate(box(0, -w / 2, win + 2, w / 2), deg0 + 360.0 * k / n, origin=(0, 0)) for k in range(n)])
    ring = Point(0, 0).buffer(win, 96).difference(Point(0, 0).buffer(hub, 96))
    return ring.difference(sp).buffer(-0.8, join_style=1).buffer(0.8, join_style=1)


def groove_profile(z0, z1, fronts):
    """홈마다: 뒤쪽 45° 비탈 → 바닥(폭 GW) → 앞쪽 곧은 벽(zf). 기어 쪽이 아래로 오게 뽑으면 곧은 벽은 위를 봐요"""
    pts = [(0.0, z0), (RO, z0)]
    for zf in fronts:
        pts += [(RO, zf - GW - DEPTH), (RB, zf - GW), (RB, zf), (RO, zf)]
    pts += [(RO, z1), (0.0, z1)]
    return pts


WIN_G1 = win_shape(G1_HUB, rf(ZM[0]) - G1_RIM, G1_NSP, G1_SPW, 45.0)


def cav_keep():
    """속 빈 곳에서 남길 곳: 살 넷(45°, 135°, …) + 표시로 막은 칸 하나(위쪽)"""
    sp = [affinity.rotate(box(0, -CAV_SPW / 2, 40, CAV_SPW / 2), 45.0 + 90.0 * k, origin=(0, 0)) for k in range(4)]
    a0, a1 = MARK_DEG - 45.0, MARK_DEG + 45.0
    wedge = Polygon([(0, 0)] + [(40 * math.cos(math.radians(a0 + (a1 - a0) * i / 24)), 40 * math.sin(math.radians(a0 + (a1 - a0) * i / 24))) for i in range(25)])
    return unary_union(sp + [wedge])


def cav_windows():
    """앞면에서 본 창 셋(평면)"""
    ring = Point(0, 0).buffer(CAV_OUT, 128).difference(Point(0, 0).buffer(CAV_IN, 64))
    return ring.difference(cav_keep())


# ═════════════════ 몸통(조립 좌표, 축이 원점, z 는 뒤판 앞면에서 앞으로) ═════════════════
@lru_cache(None)
def body_mid(k):
    """받침 축 몸통 k(0·1·2): 풀리(뒤) + 기어(앞) 한 몸"""
    p0, p1 = Z_P[k]
    pul = rev(groove_profile(p0, p1, [ZF[k]]))
    g = K.prism(spur_outline(ZM[k]), Z_G[k][0] - 0.02, Z_G[k][1])
    if k == 0:
        g = g - K.prism(WIN_G1, Z_G[k][0] - 1.0, Z_G[k][1] + 1.0)
    return (pul + g) - K.prism(K.turn_hole(), p0 - 1.0, Z_G[k][1] + 1.0)


def cav_profile():
    """속 빈 곳 단면(반지름, z): 앞면에서 열리고 뒤로 가며 45° 로 좁아지는 천장"""
    z_front = Z_OG[2][1]
    z_apex = CAV_TOP - (CAV_OUT - CAV_IN)
    return [(CAV_IN, z_front + 1.0), (CAV_IN, z_apex), (CAV_OUT, CAV_TOP), (CAV_OUT, z_front + 1.0)]


@lru_cache(None)
def body_out():
    """출력 몸통: 허브 + 기어 15이 + 통 + 기어 20이 + 통 + 기어 25이 한 몸(계단 기어)"""
    m = cyl(OHUB_R, Z_OHUB[0], Z_OHUB[1] + 0.02)
    for k in range(3):
        m = m + K.prism(spur_outline(ZO[k]), Z_OG[k][0] - 0.01, Z_OG[k][1] + (0.01 if k < 2 else 0.0))
    for k in range(2):
        m = m + cyl(R_OS[k], Z_OS[k][0] - 0.02, Z_OS[k][1] + 0.02)
    cav = rev(cav_profile()) - K.prism(cav_keep(), 0.0, 50.0)
    return (m - cav) - K.prism(K.turn_hole(), -1.0, Z_OG[2][1] + 1.0)


def arm_plan():
    """손잡이 팔(위쪽 +y 로 뻗음): 가운데 도는 구멍 · 끝에 손잡이 꼬치 구멍"""
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(0, ARM_L).buffer(PAD_R, 48), Point(0, 0).buffer(DISK_R, 96)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


@lru_cache(None)
def body_drum():
    """원동 드럼: 홈 셋(0~31) + 앞 판과 손잡이 팔(31~37). 한 몸"""
    d = rev(groove_profile(Z_DRUM[0], Z_DRUM[1], list(ZF)))
    d = d + K.prism(arm_plan(), Z_DARM[0], Z_DARM[1]) + cyl(RB, Z_DARM[0] - 0.3, Z_DARM[0] + 0.3)   # 안쪽에서 겹쳐 붙임
    return d - K.prism(K.turn_hole(), -1.0, Z_DARM[1] + 1.0)


# 뽑는 자세
def make_drum():
    return flip(body_drum(), Z_DARM[1])


def make_mid(k):
    return lambda: flip(body_mid(k), Z_G[k][1])


def make_out():
    return flip(body_out(), Z_OG[2][1])


# ═════════════════ 조립 입체 ═════════════════
def handle_pt(dr=0.0):
    a = math.radians(90.0 + dr)
    return (DX + ARM_L * math.cos(a), DY + ARM_L * math.sin(a))


def handle_solid(dr=0.0):
    hx, hy = handle_pt(dr)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z1)


MID_NAMES = ("뒤 풀리 기어", "가운데 풀리 기어", "앞 풀리 기어")


def state(g=TH_VIEW, dr=0.0):
    pa = pose_angles(g)
    s = dict(출력=at(body_out(), OX, OY, g), 드럼=at(body_drum(), DX, DY, dr) + handle_solid(dr))
    for k in range(3):
        s[MID_NAMES[k]] = at(body_mid(k), MX, MY, pa[k])
    return s


def statics():
    return dict(
        board=bx(-115, 115, 3, 173, -BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
        꼬치M=sk_solid(MX, MY, *SK_Z), 꼬치O=sk_solid(OX, OY, *SK_Z), 꼬치D=sk_solid(DX, DY, *SK_Z),
        고리M=ring_solid(MX, MY, Z_RING_M[0]), 고리O=ring_solid(OX, OY, Z_RING_O[0]), 고리D=ring_solid(DX, DY, Z_RING_D[0]),
    )


def band_pts(zc, n_arc=24, r=RHO):
    """고무줄 가운데 선(3D): 드럼 위 반원 · 곧은 줄 · 받침 풀리 아래 반원 · 곧은 줄. 닫힌 고리"""
    pts = []
    for k in range(n_arc + 1):
        a = math.pi * k / n_arc
        pts.append((DX + r * math.cos(a), DY + r * math.sin(a), zc))
    for k in range(n_arc + 1):
        a = math.pi + math.pi * k / n_arc
        pts.append((MX + r * math.cos(a), MY + r * math.sin(a), zc))
    pts.append(pts[0])
    return pts


def hull_line(pts, r, seg=16):
    m = None
    balls = [mf.Manifold.sphere(r, seg).translate(tuple(p)) for p in pts]
    for a, b in zip(balls, balls[1:]):
        c = mf.Manifold.batch_hull([a, b])
        m = c if m is None else m + c
    return m


def band_solid(zc, d=BAND_D):
    return hull_line(band_pts(zc), d / 2, 12)


def open_belt(r1, r2, d):
    """두 원(반지름 r1, r2, 중심 거리 d)에 건 열린 고무줄 길이"""
    phi = math.asin((r2 - r1) / d)
    return 2 * d * math.cos(phi) + math.pi * (r1 + r2) + 2 * phi * (r2 - r1)


# ═════════════════ 목록 ═════════════════
STAGE = ("빠른 단", "같은 단", "느린 단")
PARTS = [
    dict(file="058-drum.stl", label="원동 드럼(홈 셋) + 손잡이 팔(한 몸)", count=1, make=make_drum,
         pose="손잡이 팔이 있는 앞면을 바닥에 놓고 세워 뽑아요. 받침 필요 없음(홈의 곧은 벽은 위를 보고 다른 벽은 45도)"),
    dict(file="058-stage1.stl", label=f"뒤 풀리 기어(빠른 단): 풀리 + 기어 {ZM[0]}이(한 몸)", count=1, make=make_mid(0),
         pose="기어 앞면을 바닥에 놓고 뽑아요(풀리가 위로 와요). 홈의 곧은 벽은 위를 보고 다른 벽은 45도라 받침 필요 없음"),
    dict(file="058-stage2.stl", label=f"가운데 풀리 기어(같은 단): 풀리 + 기어 {ZM[1]}이(한 몸)", count=1, make=make_mid(1),
         pose="기어 앞면을 바닥에 놓고 뽑아요(풀리가 위로 와요). 홈의 곧은 벽은 위를 보고 다른 벽은 45도라 받침 필요 없음"),
    dict(file="058-stage3.stl", label=f"앞 풀리 기어(느린 단): 풀리 + 기어 {ZM[2]}이(한 몸)", count=1, make=make_mid(2),
         pose="기어 앞면을 바닥에 놓고 뽑아요(풀리가 위로 와요). 홈의 곧은 벽은 위를 보고 다른 벽은 45도라 받침 필요 없음"),
    dict(file="058-output.stl", label=f"출력 계단 기어: 기어 {ZO[0]}이 · {ZO[1]}이 · {ZO[2]}이(한 몸)", count=1, make=make_out,
         pose=f"가장 큰 기어({ZO[2]}이)의 앞면을 바닥에 놓고 뽑아요. 위로 갈수록 작아져서 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_LEN, count=1, use="받침 축(풀리 기어 셋), 뒤로 2 mm, 앞에 얇은 고리", at=[H_M]),
    dict(len=SK_LEN, count=1, use="출력 축(계단 기어), 뒤로 2 mm, 앞에 얇은 고리", at=[H_O]),
    dict(len=SK_LEN, count=1, use="원동 축(드럼), 뒤로 2 mm, 앞에 얇은 고리", at=[H_D]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(드럼 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = [(f"둥근 고무줄(굵기 2 mm 안팎, 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm(늘이지 않고 납작하게 놓으면 길이 약 {BAND_NAT / 20:.0f} cm), {BAND_NAT_LO / 10:g}~{BAND_NAT_HI / 10:g} cm 도 돼요)", "1개")]

GUIDE = dict(
    principle=f"손잡이로 위 드럼(손잡이가 달려 도는 통)을 돌리면 고무줄이 가운데 축의 풀리 하나를 돌려요. 가운데 축에는 「풀리 + 기어」가 한 몸인 부품이 셋 있고 저마다 따로 돌아요. "
              f"고무줄을 건 부품의 기어만 아래 출력 계단 기어(크기가 다른 기어 셋이 계단처럼 붙은 부품, 줄여서 출력 기어)를 돌리고, 나머지 둘은 출력 기어에 끌려 헛돌아요. "
              f"뒤 풀리 기어는 큰 기어({ZM[0]}이)가 작은 기어({ZO[0]}이)를 돌려서 빠르게(드럼이 한 바퀴 돌 때 출력 기어는 약 {SPEED[0]:.2f}바퀴), 가운데 풀리 기어는 {ZM[1]}이가 {ZO[1]}이를 돌려서 같은 빠르기(출력 기어도 1바퀴), "
              f"앞 풀리 기어는 작은 기어({ZM[2]}이)가 큰 기어({ZO[2]}이)를 돌려서 느리게(출력 기어는 약 {SPEED[2]:.1f}바퀴) 돌아요. "
              f"(말 풀이: 모듈 = 이의 크기를 나타내는 수, 피치원 = 두 기어가 서로 굴러 닿는 가상의 원, 이끝 = 이의 맨 바깥, 이뿌리 = 이와 이 사이 바닥, 외팔 = 뒤판 밖으로 나온 꼬치의 길이.)",
    steps=[
        f"꼬치를 {SK_LEN} mm 3개와 {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {H_O} · {H_M} · {H_D} 구멍에 {SK_LEN} mm 꼬치를 하나씩 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"{H_M} 꼬치에 뒤 풀리 기어(기어 {ZM[0]}이), 가운데 풀리 기어(기어 {ZM[1]}이), 앞 풀리 기어(기어 {ZM[2]}이)를 차례로 끼워요. 셋 다 풀리가 뒤, 기어가 앞이에요. 앞에 얇은 고리 1개.",
        f"{H_D} 꼬치에 원동 드럼을 끼워요. 손잡이 팔이 앞으로 와요. 앞에 얇은 고리 1개를 끼우고, 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 앞에서 꽂아요.",
        "고무줄을 드럼의 가운데 홈과 가운데 풀리 홈에 걸어요. 아직 출력 기어가 없으니 고무줄을 늘려 앞에 있는 기어들 위로 앞에서 뒤로 넘겨 홈에 앉히면 돼요. 고무줄이 홈의 곧은 벽 쪽에 끼여 앉게 눌러요.",
        f"출력 계단 기어를 {H_O} 꼬치에 앞에서 끼워요. 가장 작은 기어가 뒤판 쪽이에요. 기어 셋이 받침 축 기어 셋과 한꺼번에 맞물리니, 받침 축 기어들을 손가락으로 조금씩 돌려 이를 맞추며 뒤판에 닿게 밀어요. 앞에 얇은 고리 1개.",
        f"손잡이를 돌리며 출력 기어의 막힌 칸이 몇 바퀴 도는지 세어 봐요. 빠르기를 바꿀 때는 {H_O} 의 고리와 출력 계단 기어를 앞으로 빼고, 고무줄을 앞 홈(느린 단)이나 뒤 홈(빠른 단)으로 옮겨요. 드럼 쪽도 같은 높이 홈으로 옮긴 뒤 출력 계단 기어와 고리를 다시 끼워요.",
    ],
    ask=[f"고무줄을 앞 풀리에 걸고 손잡이를 {ZO[2]}바퀴 돌리면 출력 기어는 몇 바퀴 돌까요? 뒤 풀리에 걸면요?",
         "고무줄이 걸리지 않은 풀리 기어 둘도 돌고 있어요. 무엇이 그 둘을 돌릴까요? 그 둘이 꼬치에 붙어 있다면 어떻게 될까요?",
         "출력 계단 기어를 끼운 채로는 왜 고무줄을 다른 홈으로 옮길 수 없을까요? 풀리와 풀리 사이에 있는 기어가 출력 계단 기어와 맞물린 곳을 살펴봐요."],
    simplify=[
        f"3D 모델의 축 셋은 옆으로 누운 축이에요. 꼬치는 뒤판에 수직으로만 꽂히니까 세로 꼬치 셋({H_D}, {H_M}, {H_O})으로 바꾸고, 풀리와 기어를 앞뒤로 쌓았어요.",
        "3D 모델은 풀리 셋이 주축과 속 빈 축 둘에 붙어 있어서 풀리끼리 나란히 붙어 있고, 벨트를 옆으로 밀면 옮겨 가요. 꼬치는 돌지 않으니 속 빈 축 대신 「풀리 + 기어」를 한 몸으로 뽑아 꼬치에 나란히 끼웠어요. "
        "그래서 풀리 사이에 기어가 있고, 이 기어는 아래에서 출력 기어와 맞물려 있어 고무줄이 그 위를 넘을 수 없어요. 그래서 빠르기를 바꿀 때는 출력 계단 기어를 잠깐 빼요. "
        "속 빈 축을 세 겹으로 끼우면 풀리끼리 붙일 수 있지만, 구멍마다 헐거움이 쌓여 맨 앞 기어가 흔들리고 꼬치가 더 길게 나와야 해서 쓰지 않았어요.",
        f"두 기어 축 사이를 구멍 4칸(40 mm)에 맞추려고 이 수를 바꿨어요. 모듈 2 는 모델과 같고, 모델의 14 : 24, 19 : 19, 24 : 14 (합 38, 축 사이 38 mm) 대신 15 : 25, 20 : 20, 25 : 15 (합 40)예요. "
        f"속도는 느린 단 {SPEED[2]:.3f}배(모델 {MODEL_SPEED[0]:.3f}배, 약 3% 빠름), 같은 단 1배(같음), 빠른 단 {SPEED[0]:.3f}배(모델 {MODEL_SPEED[2]:.3f}배, 약 3% 느림)예요.",
        "모델의 헐거운 풀리(벨트를 걸면 출력이 멈추는 자리)는 뺐어요. 꼬치를 너무 길게 내밀지 않으려고요. 고무줄을 벗기면 출력이 멈춰요.",
        f"드럼과 풀리 지름을 모델의 42 mm 에서 {2 * RO:g} mm 로 줄였어요(출력 기어 통과 닿지 않게). 드럼과 풀리 지름이 같아서 속도는 그대로 전해져요. 드럼과 받침 축 사이는 모델과 같은 {C_DM:g} mm, 받침 축과 출력 축 사이는 38 mm 에서 {C_MO:g} mm 예요. "
        f"축 자리는 모델보다 드럼 14 mm, 받침 축 14 mm, 출력 축 12 mm 위 구멍으로 옮겼어요.",
        f"평벨트는 둥근 고무줄로 바꾸고 풀리마다 깊이 {DEPTH:g} mm 홈을 팠어요. 기어 쪽 벽은 곧게 서고 다른 벽은 45도 비탈이라, 고무줄이 두 벽 사이에 끼여 앉아요. 모델처럼 벨트가 저절로 옆으로 옮겨 가지 않고 손으로 옮겨 걸어요.",
        f"출력 계단 기어의 기어는 받침 축 기어보다 조금 두껍게(5~5.5 mm) 만들어 받침 축 부품이 앞뒤로 조금 밀려도 맞물려요. 이 사이 틈(백래시)을 주려고 이 두께를 기어마다 {BL} mm 얇게 깎았어요.",
        "출력 기어 앞면에 창 셋을 내고 한 칸은 막아 두었어요. 막힌 칸이 바퀴 수를 세는 표시예요. 뒤 풀리 기어의 큰 기어에도 바퀴살 창을 냈어요.",
        "손잡이 팔과 손잡이 꼬치는 모델에 없어요. 모델의 회전 화살표와 이름표 대신 손잡이로 돌려요.",
    ],
    note="드럼은 팔이 있는 앞면, 풀리 기어 셋은 기어 앞면, 출력 계단 기어는 가장 큰 기어 앞면을 바닥에 놓아요. 모두 받침 없이 뽑혀요. "
         "이가 가늘어서 채움 20% 이상, 벽 3겹 이상을 권해요. 드럼은 속이 꽉 차 있으니 채움을 20% 로 해요. 기어는 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. "
         "이 사이가 빡빡하면 이 옆면을 사포로 살짝 문질러요. 고무줄이 헛돌면 풀리 홈 바닥을 사포로 문질러요.",
)


# ═════════════════ 그림용 평면 모양 ═════════════════
def plan_gear_mid(k):
    g = spur_outline(ZM[k]).difference(K.turn_hole())
    return g.difference(WIN_G1) if k == 0 else g


def plan_out_front():
    return spur_outline(ZO[2]).difference(cav_windows()).difference(K.turn_hole())


def plan_pulley():
    return Point(0, 0).buffer(RO, 128).difference(K.turn_hole())


def plan_drum():
    return arm_plan()


def _tr(g, x, y, deg=0.0):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y)


def _handle_c(dr=0.0):
    hx, hy = handle_pt(dr)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


COL_MID = (("#fde68a", "#b45309"), ("#bbf7d0", "#15803d"), ("#bfdbfe", "#1d4ed8"))
COL_OUT = ("#fecaca", "#b91c1c")
COL_DRUM = ("#e9d5ff", "#7e22ce")


def draw_assembly():
    f = K.Fig(1100, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)과 옆에서 자른 모습", "h", "start", px=True)
    sc = 4.0
    ox, oy = 262, 100 + 175.5 * sc
    f.at(ox, oy, sc)
    f.board(cols=("F", "P"), rows=(1, 15))
    pa = pose_angles(TH_VIEW)
    f.path(_tr(plan_out_front(), OX, OY, TH_VIEW), COL_OUT[0], COL_OUT[1], 1.0, 0.95)
    for k in range(3):
        f.path(_tr(plan_gear_mid(k), MX, MY, pa[k]), COL_MID[k][0], COL_MID[k][1], 1.1, 0.55 + 0.2 * k)
    f.path(Point(MX, MY).buffer(RO, 96), "none", "#334155", 0.8, 1.0, dash="2 2")
    f.path(_tr(plan_drum(), DX, DY, 0.0), COL_DRUM[0], COL_DRUM[1], 1.0, 0.9)
    f.polyline([(x, y) for x, y, _ in band_pts(0.0)], "#dc2626", 2.4)
    f.path(_handle_c(0.0), "#c8a165", "#6b4f2a", 1.0)
    for x, y, h in ((DX, DY, H_D), (MX, MY, H_M), (OX, OY, H_O)):
        f.skewer_end(x, y, h, dy=-9.5)
    f.arc_arrow(DX - 17.0, DY - 4, 6.0, 140, 220)
    f.arc_arrow(OX - 33.0, OY + 3, 6.0, -20, 40)
    hx, hy = handle_pt(0.0)
    xr = 62.0
    f.label(hx + 2, hy + 2, xr, hy + 8, "손잡이 꼬치(앞으로 나와요)", "start")
    f.label(DX + 10, DY + 4, xr, DY + 2, "원동 드럼과 손잡이 팔(보라)", "start")
    f.label(MX + RHO + 1, (MY + DY) / 2, xr, (MY + DY) / 2 - 4, "고무줄(빨강, 세 홈 가운데 하나)", "start")
    f.label(MX + 24.0, MY + 8.0, xr, MY + 16, f"뒤 풀리 기어 {ZM[0]}이(노랑)", "start")
    f.label(MX + 18.0, MY - 9.0, xr, MY + 2, f"가운데 풀리 기어 {ZM[1]}이(초록)", "start")
    f.label(MX + 9.0, MY - 13.0, xr, MY - 12, f"앞 풀리 기어 {ZM[2]}이(파랑)", "start")
    f.label(OX + 24.0, OY - 12.0, xr, OY - 16, f"출력 계단 기어(빨강, 앞이 {ZO[2]}이)", "start")
    ma = math.radians(MARK_DEG + TH_VIEW)
    f.label(OX + 10 * math.cos(ma), OY + 10 * math.sin(ma), xr, OY + 4, "막힌 칸 = 바퀴 수 세는 표시", "start")
    base = oy + 38
    f.text(20, base, "보라 = 원동 드럼, 노랑·초록·파랑 = 받침 축 풀리 기어 셋(풀리 + 기어 한 몸), 빨강 = 출력 계단 기어, 빨간 선 = 고무줄, 점선 = 풀리 둘레(기어 뒤에 숨음).", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치 {SK_LEN} mm 3개({H_D} · {H_M} · {H_O})와 손잡이 {HANDLE_LEN} mm 1개, 얇은 고리 3개, 둥근 고무줄 1개(한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm). 드럼 홈 셋은 풀리 홈 셋과 같은 높이예요.", "s", "start", px=True)
    f.text(20, base + 36, f"뒤 홈: {ZM[0]}이가 {ZO[0]}이를 돌려 {SPEED[0]:.2f}배(빠름). 가운데 홈: {ZM[1]}이와 {ZO[1]}이라 1배. 앞 홈: {ZM[2]}이가 {ZO[2]}이를 돌려 {SPEED[2]:.1f}배(느림). 출력은 드럼과 반대로 돌아요.", "s", "start", px=True)

    sx = 3.6
    f.at(730 + 6 * sx, 100 + 175.5 * sx, sx)
    f.text(700, 58, "옆에서 자른 모습(가운데 줄을 세로로 자름)", "t", "start", px=True)
    f.path(box(-BOARD_T, 3, 0, 173), "#e8d3b0", "#9a7b4f", 1.0)
    f.text(-BOARD_T / 2, 177.5, "뒤판", "s")

    def zbox(z0, z1, cy, r, col, op=0.95):
        f.path(box(z0, cy - r, z1, cy + r), col[0], col[1], 0.9, op)

    for cy in (MY, OY, DY):
        f.path(box(SK_Z[0], cy - K.SKEWER_D / 2, SK_Z[1], cy + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    zbox(*Z_OHUB, OY, OHUB_R, COL_OUT)
    for k in range(3):
        zbox(*Z_OG[k], OY, ra(ZO[k]), COL_OUT)
    for k in range(2):
        zbox(*Z_OS[k], OY, R_OS[k], COL_OUT)
    for k in range(3):
        zbox(*Z_P[k], MY, RO, COL_MID[k])
        zbox(*Z_G[k], MY, ra(ZM[k]), COL_MID[k])
    zbox(*Z_DRUM, DY, RO, COL_DRUM)
    zbox(*Z_DARM, DY, ARM_L + PAD_R, COL_DRUM, 0.6)
    f.path(box(HANDLE_Z0, DY + ARM_L - K.SKEWER_D / 2, HANDLE_Z1, DY + ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    for cy, zr in ((MY, Z_RING_M), (OY, Z_RING_O), (DY, Z_RING_D)):
        f.printed(box(zr[0], cy - K.RING_OD / 2, zr[1], cy + K.RING_OD / 2), 1.0, sw=0.9)
    for k in range(3):
        for cy in (DY + RHO, MY - RHO):
            f.path(Point(GC[k], cy).buffer(BAND_D / 2, 24), "#dc2626", "#7f1d1d", 0.8)
    for k, nm in enumerate(("빠름", "1배", "느림")):
        f.text(GC[k], DY + RO + 2.5, nm, "s")
    f.text(GC[1], DY + RO + 8.0, "고무줄 홈 셋(빨간 점)", "s")
    f.text(HANDLE_Z1 + 2.0, DY + ARM_L - 1.0, f"손잡이 {HANDLE_LEN} mm", "s", "start")
    for cy in (MY, OY, DY):
        f.text(SK_Z[1] + 3.0, cy - 2.0, f"꼬치 {SK_LEN} mm", "s", "start")
    f.text(Z_OG[1][0], OY - ra(ZO[2]) - 6.0, "출력 계단 기어", "s")
    f.h = base + 60
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 1020)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 5개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 3.0
    # ① 드럼
    f.at(150, 200, s1)
    f.text(150, 62, "① 원동 드럼 + 손잡이 팔 1개", "t", px=True)
    f.printed(plan_drum(), 0.95)
    f.path(Point(0, 0).buffer(RB, 96), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RO, -RO - 7, RO, -RO - 7, f"지름 {2 * RO:g}", (0, 14))
    f.label(0, ARM_L, 12, ARM_L + 10, f"손잡이 구멍(축에서 {ARM_L:g})", "start")
    f.text(150, 200 + s1 * RO + 64, f"길이 {Z_DARM[1]:g}, 홈 셋(깊이 {DEPTH:g})", "s", px=True)
    # ②③④ 몸통 셋
    xs = (430, 650, 860)
    for k in range(3):
        f.at(xs[k], 200, s1 * (0.85 if k == 0 else 1.0))
        f.text(xs[k], 62, f"{'②③④'[k]} {MID_NAMES[k]}({STAGE[k]}) 1개", "t", px=True)
        f.printed(plan_gear_mid(k), 0.95)
        f.path(Point(0, 0).buffer(RO, 96), "none", "#334155", 0.8, 1.0, dash="2 2")
        f.path(Point(0, 0).buffer(rp(ZM[k]), 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
        f.text(xs[k], 200 + s1 * 30 + 10, f"기어 {ZM[k]}이(이끝 지름 {2 * ra(ZM[k]):g})", "s", px=True)
        f.text(xs[k], 200 + s1 * 30 + 28, f"두께 {GT:g} + 풀리 {PW:g}(지름 {2 * RO:g})", "s", px=True)
    # ⑤ 출력 계단 기어 + 옆 단면
    f.at(230, 560, 3.0)
    f.text(230, 400, "⑤ 출력 계단 기어 1개(앞에서 본 모습)", "t", px=True)
    f.printed(plan_out_front(), 0.95)
    for k in range(2):
        f.path(Point(0, 0).buffer(ra(ZO[k]), 128), "none", "#b91c1c", 0.7, 1.0, dash="3 2")
    f.dimension(-ra(ZO[2]), -ra(ZO[2]) - 6, ra(ZO[2]), -ra(ZO[2]) - 6, f"큰 기어 이끝 지름 {2 * ra(ZO[2]):g}", (0, 14))
    f.label(0, 12.0, 22, 33, "막힌 칸(표시)", "start")
    # 옆 단면(가로 = 앞뒤, 세로 = 반지름)
    f.at(560, 572, 4.5)
    f.text(700, 400, "⑤ 출력 계단 기어를 세로로 자른 모습", "t", px=True)
    prof = [Z_OHUB + (OHUB_R,), Z_OG[0] + (ra(ZO[0]),), Z_OS[0] + (R_OS[0],), Z_OG[1] + (ra(ZO[1]),), Z_OS[1] + (R_OS[1],), Z_OG[2] + (ra(ZO[2]),)]
    outer = unary_union([box(z0, -r, z1, r) for z0, z1, r in prof])
    cav = Polygon([(z, r) for r, z in cav_profile()])
    cav = unary_union([cav, affinity.scale(cav, 1, -1, origin=(0, 0))])
    f.printed(outer.difference(cav).difference(box(-1, -K.TURN_D / 2, 40, K.TURN_D / 2)), 0.95)
    for k in range(3):
        f.text((Z_OG[k][0] + Z_OG[k][1]) / 2, ra(ZO[2]) + 3.0, f"{ZO[k]}이", "s")
    f.text(Z_OG[1][0], -ra(ZO[2]) - 12.0, "왼쪽이 뒤판 쪽, 오른쪽 앞면을 바닥에 놓고 뽑아요", "s")
    f.dimension(0, -ra(ZO[2]) - 2.5, Z_OG[2][1], -ra(ZO[2]) - 2.5, f"길이 {Z_OG[2][1]:g}", (0, 12))
    # 표
    x0, y0 = 20, 800
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f", 꽂는 구멍 {', '.join(sk['at'])}" if sk["at"] else ", 드럼 팔 끝 구멍에 꽂아요"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(꼬치마다 1개). 두꺼운 것(4 mm) {RINGS[4]}개.", "t", "start", px=True)
    f.text(x0 + 560, y0 + 28, f"더 살 것: 둥근 고무줄 1개(굵기 2 mm 안팎, 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm).", "t", "start", px=True)
    f.text(x0 + 560, y0 + 50, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * ra(25):.0f} mm).", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    pa = pose_angles(TH_VIEW)
    pout = [_tr(plan_out_front(), OX, OY, TH_VIEW)]
    pmid = [_tr(plan_gear_mid(k), MX, MY, pa[k]) for k in range(3)]
    pdrum = [_tr(plan_drum(), DX, DY, 0.0)]
    ringM = Point(MX, MY).buffer(K.RING_OD / 2 - 0.2, 48)
    ringO = Point(OX, OY).buffer(K.RING_OD / 2 - 0.2, 48)
    ringD = Point(DX, DY).buffer(K.RING_OD / 2 - 0.2, 48)
    hc = _handle_c(0.0).buffer(0.4)
    band = LineString([(x, y) for x, y, _ in band_pts(0.0)]).buffer(1.0)
    ax = [("뒤판", BOARD_T, "board")]
    sko = [H_O, H_M, H_D]
    out_stack = [("허브", Z_OHUB[1] - Z_OHUB[0], "new")]
    for k in range(3):
        out_stack.append((f"{ZO[k]}이", Z_OG[k][1] - Z_OG[k][0], "new"))
        if k < 2:
            out_stack.append(("통", Z_OS[k][1] - Z_OS[k][0], "new"))
    steps = [
        dict(cap=f"{H_O} · {H_M} · {H_D} 구멍에 꼬치 {SK_LEN} mm 를 뒤에서 하나씩 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=sko, stack=ax + [(f"앞으로 {SK_Z[1]:g}", SK_Z[1], "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"{H_M} 꼬치에 뒤 풀리 기어(기어 {ZM[0]}이)를 끼워요. 풀리가 뒤판 쪽이에요.",
             new=[pmid[0]], sk_old=sko,
             stack=ax + [("풀리", PW, "new"), (f"{ZM[0]}이", GT, "new")], stack_title="받침 축 옆모습"),
        dict(cap=f"가운데 풀리 기어(기어 {ZM[1]}이)와 앞 풀리 기어(기어 {ZM[2]}이)를 차례로 끼워요. 셋 다 풀리가 뒤예요. 앞에 얇은 고리 1개.",
             new=pmid[1:] + [ringM], old=[pmid[0]], sk_old=sko,
             stack=ax + [("뒤 부품", PW + GT, "old"), ("", GAP, "gap"), ("풀리", PW, "new"), (f"{ZM[1]}이", GT, "new"), ("", GAP, "gap"), ("풀리", PW, "new"), (f"{ZM[2]}이", GT, "new"), ("", 0.5, "gap"), ("고리", RING_T, "ring")],
             stack_title="받침 축 옆모습"),
        dict(cap=f"{H_D} 꼬치에 원동 드럼을 끼워요. 손잡이 팔이 앞이에요. 앞에 얇은 고리 1개.",
             new=pdrum + [ringD], old=pmid + [ringM], sk_old=sko,
             stack=ax + [("홈 셋", Z_DRUM[1], "new"), ("팔", Z_DARM[1] - Z_DARM[0], "new"), ("", 0.5, "gap"), ("고리", RING_T, "ring")],
             stack_title="원동 축 옆모습"),
        dict(cap=f"드럼 팔 끝 구멍에 손잡이 꼬치 {HANDLE_LEN} mm 를 앞에서 꽂아요(축에서 {ARM_L:g} mm).",
             new=[hc], old=pdrum + pmid + [ringM, ringD], sk_old=sko,
             stack=[("드럼 팔", Z_DARM[1] - HANDLE_Z0, "old"), (f"손잡이 앞으로 {HANDLE_Z1 - Z_DARM[1]:g}", HANDLE_Z1 - Z_DARM[1], "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="고무줄을 드럼 가운데 홈과 가운데 풀리 홈에 걸어요. 출력 기어를 끼우기 전이라 앞 기어 위로 늘려 넘길 수 있어요.",
             new=[band], old=pdrum + pmid + [ringM, ringD, hc], sk_old=sko),
        dict(cap=f"출력 계단 기어(작은 기어가 뒤)를 {H_O} 꼬치에 앞에서 끼워요. 받침 축 기어들을 살짝 돌려 세 쌍의 이를 맞추며 밀고, 앞에 얇은 고리 1개.",
             new=pout + [ringO], old=pdrum + pmid + [ringM, ringD, hc, band], sk_old=sko,
             stack=ax + out_stack + [("", 0.5, "gap"), ("고리", RING_T, "ring")], stack_title="출력 축 옆모습"),
        dict(cap="손잡이를 돌려요. 출력 기어가 같은 빠르기로 반대로 돌아요. 빠르기를 바꿀 때는 출력 계단 기어를 빼고 고무줄을 앞 홈(느리게)이나 뒤 홈(빠르게)으로 옮겨요.",
             old=pdrum + pmid + pout + [ringO, ringM, ringD, hc, band], sk_old=sko,
             spin=[(DX, DY, ARM_L + PAD_R + 4.0, 150, 30), (OX, OY, ra(ZO[2]) + 4.0, 160, 220)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _bb_overlap(a, b, eps=0.05):
    ba, bb = a.bounding_box(), b.bounding_box()
    return all(ba[i] <= bb[i + 3] + eps and bb[i] <= ba[i + 3] + eps for i in range(3))


def _wall(poly):
    """평면 모양에서 가장 얇은 살(구멍끼리·구멍과 바깥 둘레 사이)"""
    holes = [Polygon(r) for p in K.D.polys(poly) for r in p.interiors]
    d = 1e9
    for i, h in enumerate(holes):
        for q in holes[i + 1:]:
            d = min(d, h.exterior.distance(q.exterior))
    return d


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(n048 에서 베껴 옴)"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def check():
    rows = []
    # 1 자리
    names = [K.name_of(DX, DY), K.name_of(MX, MY), K.name_of(OX, OY)]
    rows.append(K.row("축 자리가 뒤판 구멍 위", names == [H_D, H_M, H_O] and DX == MX == OX,
                      f"원동 축은 {H_D}, 받침 축은 {H_M}, 출력 축은 {H_O} 구멍 위에 있고 셋이 같은 세로줄이에요. 드럼과 받침 축 사이 {C_DM:g} mm, 받침 축과 출력 축 사이 {C_MO:g} mm 예요."))
    ok_c = all(abs(rp(a) + rp(b) - C_MO) < 1e-9 for a, b in zip(ZM, ZO)) and abs(M - MODEL_M) < 1e-9 and abs(C_MO - 40) < 1e-9
    rows.append(K.row("세 쌍 모두 축 사이 거리 = 피치원 반지름 합 = 구멍 4칸", ok_c,
                      f"모듈 {M:g}(모델과 같음). 이 수 합이 세 쌍 모두 {ZM[0] + ZO[0]} 이라 축 사이가 {C_MO:g} mm 예요(모델은 합 38, 축 사이 {MODEL_C:g} mm). "
                      + ", ".join(f"{a}이와 {b}이: {rp(a):g} 더하기 {rp(b):g}" for a, b in zip(ZM, ZO))))
    # 2 속도 비
    txt = []
    for k in range(3):
        mo = MODEL_SPEED[MODEL_OF[k]]
        d = 100 * (SPEED[k] / mo - 1)
        txt.append(f"{['뒤', '가운데', '앞'][k]} 홈({MID_NAMES[k]}) {ZM[k]}이가 {ZO[k]}이를 돌려 {SPEED[k]:.3f}배(모델 {mo:.3f}배" + (f", {abs(d):.1f}% {'빠름' if d > 0 else '느림'})" if abs(d) > 0.05 else ", 같음)"))
    ok_s = abs(SPEED[0] - 5 / 3) < 1e-9 and abs(SPEED[1] - 1) < 1e-9 and abs(SPEED[2] - 0.6) < 1e-9 and all(abs(SPEED[k] / MODEL_SPEED[MODEL_OF[k]] - 1) < 0.04 for k in range(3))
    rows.append(K.row("세 자리 속도 비(출력 바퀴 수 나누기 손잡이 바퀴 수)", ok_s,
                      ". ".join(txt) + f". 드럼과 풀리는 지름이 같아(둘 다 {2 * RO:g} mm) 고무줄은 빠르기를 그대로 전해요. 세 비의 차이는 모델과 4% 안"))
    # 3 한 바퀴 맞물림(세 쌍, 축 사이 ±0.4)
    res = []
    worst, gmin_all, blmin = 0.0, 9e9, 9e9
    for k in range(3):
        z1, z2 = ZM[k], ZO[k]
        n = z1 * 6
        for dc in (C_MO - 2 * PLAY, C_MO, C_MO + 2 * PLAY):
            for i in range(n):
                th = 360.0 * (i + 0.37) / n
                g1, g2 = _gears_at(th, dc, z1, z2)
                worst = max(worst, g1.intersection(g2).area)
                if dc == C_MO:
                    gmin_all = min(gmin_all, g1.distance(g2))
            for j in range(6):
                fr = free_arc(360.0 / z1 * j / 6 + 0.31, z1, z2, dc)
                blmin = min(blmin, (fr[1] - fr[0]) * math.pi / 180 * rp(z2) / 2) if fr else -1.0
        res.append(f"{z1}이와 {z2}이")
    rows.append(K.row("세 쌍 모두 받침 기어 한 바퀴 내내 겹치지 않고 물림(축 사이가 0.4 mm 가깝거나 멀어도)", worst < 1e-6 and blmin > 0.0,
                      f"{', '.join(res)} 을 받침 기어 이 하나에 6곳씩 한 바퀴, 축 사이 {C_MO - 2 * PLAY:.1f} · {C_MO:g} · {C_MO + 2 * PLAY:.1f} mm 에서 돌려 봤어요(꼬치와 구멍 사이 한쪽 여유 {PLAY:.2f} mm 라서). "
                      f"겹친 넓이 최대 {worst:.6f} mm 제곱, 가장 좁을 때 이 사이에 노는 거리 {blmin:.3f} mm, 축 사이 {C_MO:g} mm 에서 이끼리 가장 가까운 거리 {gmin_all:.3f} mm"))
    # 4 맞물린 채 잰 속도
    slopes = []
    for k in range(3):
        z1, z2 = ZM[k], ZO[k]
        ths = [0.5 * i for i in range(12)]
        cs = []
        for th in ths:
            fr = free_arc(th, z1, z2)
            cs.append(mesh_phase(z1, z2, th) + (fr[0] + fr[1]) / 2 if fr else float("nan"))
        slopes.append((cs[-1] - cs[0]) / (ths[-1] - ths[0]))
    rows.append(K.row("맞물린 채 잰 속도 비 = 이 수 비(방향 반대)", all(abs(s + ZM[k] / ZO[k]) < 0.01 for k, s in enumerate(slopes)),
                      "받침 기어 1도 돌 때 출력 기어: " + ", ".join(f"{ZM[k]}이와 {ZO[k]}이 {-s:.3f}도(이 수 비 {ZM[k] / ZO[k]:.3f})" for k, s in enumerate(slopes)) + ". 출력은 드럼과 반대 방향이에요"))
    # 5 이끝 두께
    tips = {z: K.CM.tip_thickness(z, M, s=math.pi * M / 2 - BL) for z in sorted(set(ZM + ZO))}
    rows.append(K.row("이끝 두께 0.8 mm 이상", min(tips.values()) >= TIP_MIN and math.pi * M / 2 - BL >= 2.5,
                      ", ".join(f"{z}이 {t:.2f} mm" for z, t in tips.items()) + f". 피치원에서 이 두께 {math.pi * M / 2 - BL:.2f} mm, 이 높이 {2.25 * M:g} mm"))
    # 6 걸지 않은 몸통이 헛돌 때 틈
    clr = {
        "받침 축 부품끼리 앞뒤 틈": min(Z_P[k + 1][0] - Z_G[k][1] for k in range(2)),
        "앞 풀리 기어와 고리 사이": Z_RING_M[0] - Z_G[2][1],
        "풀리와 출력 계단 기어 통 사이(가장 좁은 곳)": C_MO - RO - max(R_OS),
        "출력 통과 이웃 받침 기어 앞뒤 틈": min(Z_G[1][0] - Z_OS[0][1], Z_OS[0][0] - Z_G[0][1], Z_OS[1][0] - Z_G[1][1], Z_G[2][0] - Z_OS[1][1]),
        "받침 기어와 이웃 출력 기어(같은 층이 아님) 사이": min(C_MO - ra(ZM[1]) - ra(ZO[0]), C_MO - ra(ZM[2]) - ra(ZO[1]), C_MO - RO - ra(ZO[2])),
        "드럼과 받침 축 가장 큰 기어 사이": C_DM - RO - ra(ZM[0]),
    }
    ok_g = clr["받침 축 부품끼리 앞뒤 틈"] >= 0.5 and clr["앞 풀리 기어와 고리 사이"] >= 0.5 and clr["풀리와 출력 계단 기어 통 사이(가장 좁은 곳)"] - 2 * PLAY >= 2.0 \
        and clr["출력 통과 이웃 받침 기어 앞뒤 틈"] >= 0.5 and clr["받침 기어와 이웃 출력 기어(같은 층이 아님) 사이"] - 2 * PLAY >= 0.5 and clr["드럼과 받침 축 가장 큰 기어 사이"] >= 5.0
    rows.append(K.row("고무줄을 걸지 않은 두 풀리 기어가 헛돌아도 서로·이웃에 안 닿음", ok_g,
                      ", ".join(f"{k} {v:.2f} mm" for k, v in clr.items()) + f". 옆으로 잰 틈은 꼬치 둘레 헐거움 {2 * PLAY:.1f} mm 를 빼도 남아요. 풀리 기어 셋은 따로 도는 부품이라 서로 붙지 않게 0.5 mm 씩 띄웠어요"))
    # 6-2 출력 계단 기어를 앞에서 빼고 끼울 때(빠르기를 바꿀 때) 받침 축 부품·고무줄에 안 닿음
    outs = [("허브", Z_OHUB, OHUB_R, None)] + [(f"출력 {ZO[k]}이", Z_OG[k], ra(ZO[k]), k) for k in range(3)] + [("출력 통", Z_OS[k], R_OS[k], None) for k in range(2)]
    mids = [(f"{ZM[j]}이 풀리", Z_P[j], RO, None) for j in range(3)] + [(f"받침 {ZM[j]}이", Z_G[j], ra(ZM[j]), j) for j in range(3)]
    slide, slide_at = 9e9, ""
    for on, (a, _), r, pk in outs:
        for mn, (c, d), rm, mk in mids:
            if d > a + 1e-9 and not (pk is not None and pk == mk):       # 지나가는 층(제 짝 기어는 맞물리는 곳)
                v = C_MO - r - rm - 2 * PLAY
                if v < slide:
                    slide, slide_at = v, f"{on}이 {mn} 옆을 지날 때"
        for k in range(3):
            if GC[k] > a:
                v = C_MO - (RHO + BAND_MAX / 2) - r - 2 * PLAY
                if v < slide:
                    slide, slide_at = v, f"{on}이 {k + 1}번 홈 고무줄 옆을 지날 때"
    rows.append(K.row("출력 계단 기어를 앞으로 빼고 다시 끼울 때 받침 축 기어·풀리·고무줄에 안 닿음(빠르기를 바꿀 때)", slide >= 0.3,
                      f"출력 계단 기어가 뒤판 쪽으로 밀려 들어가며 지나가는 층마다 반지름을 더해 축 사이 {C_MO:g} mm 와 견줬어요. 헐거움 {2 * PLAY:.1f} mm 를 빼고 가장 좁은 틈 {slide:.2f} mm({slide_at}). "
                      f"그래서 받침 축 부품과 고무줄을 그대로 둔 채 출력 계단 기어만 빼고 끼울 수 있어요. 끼울 때 세 쌍이 한꺼번에 맞물려요"))
    # 7 고무줄 둘레·늘어남·옮길 때
    eps_ = BAND_L / BAND_NAT - 1.0
    eps_lo, eps_hi = BAND_L / BAND_NAT_HI - 1.0, BAND_L / BAND_NAT_LO - 1.0
    cross = {ZM[k]: open_belt(RHO, ra(ZM[k]) + BAND_D / 2, C_DM) for k in range(2)}
    over = max(cross.values()) / BAND_NAT_LO
    rows.append(K.row("고무줄 둘레와 늘어난 비율, 옮길 때(출력 기어를 뺀 뒤) 기어를 넘으며 늘어나는 비율", 0.05 <= eps_lo and eps_hi <= 0.40 and over <= BAND_BREAK,
                      f"드럼과 풀리에 걸린 길이 {BAND_L:.1f} mm(곧은 줄 둘 {2 * C_DM:g} 더하기 반바퀴 둘). 한 바퀴 둘레 {BAND_NAT:.0f} mm 고무줄이면 {eps_ * 100:.0f}% 늘어나고, "
                      f"{BAND_NAT_LO / 10:g}~{BAND_NAT_HI / 10:g} cm 고무줄이면 {eps_lo * 100:.0f}~{eps_hi * 100:.0f}% 늘어나요. 옮길 때(출력 계단 기어를 뺀 뒤) 받침 기어 이끝 위를 넘으면 "
                      + ", ".join(f"{z}이 위 {L:.0f} mm" for z, L in cross.items()) + f" 까지 늘어나요(가장 짧은 고무줄의 {over:.2f}배. 고무줄은 보통 5배 넘게 늘어나야 끊어지니 {BAND_BREAK:g}배까지는 잠깐 늘려도 괜찮다고 봤어요)"))
    # 8 헛돌지 않음(고무줄 당김이 가장 약할 때와 가장 셀 때 모두)
    wmass = sum(MU_FRIC * (vol(v) / 1000.0 * 1.24 * 0.00981) * K.TURN_D / 2 for v in (body_mid(0), body_mid(1), body_mid(2), body_out()))   # 무게 마찰 N·mm
    ratios = []
    for e in (eps_lo, eps_hi):
        t = EA_BAND * e
        cap = t * (math.exp(MU_BELT * math.pi) - 1.0)
        need = 2.0 * (MU_FRIC * 2 * t * K.TURN_D / 2 + wmass * max(SPEED)) / RHO    # 걸린 부품이 꼬치에 눌린 마찰 + 무게 마찰, 2배로 넉넉히
        ratios.append((t, cap, need))
    rmin = min(c / n for _, c, n in ratios)
    rows.append(K.row("고무줄이 헛돌지 않음(여유)", rmin >= 3.0,
                      f"고무줄 당김 {ratios[0][0]:.2f}~{ratios[1][0]:.2f} N(N 은 힘의 단위 뉴턴). 마찰이 얼마나 센지 나타내는 수(마찰계수) {MU_BELT} 로 낮게 잡고 풀리에 반바퀴 감겼다고 보면 "
                      f"풀리를 {ratios[0][1]:.2f}~{ratios[1][1]:.2f} N 까지 끌어 줘요. 고무줄이 풀리 기어를 꼬치에 눌러 생기는 마찰과 부품 넷의 무게 마찰을 2배로 넉넉히 쳐도 "
                      f"필요한 힘은 {ratios[0][2]:.3f}~{ratios[1][2]:.3f} N 이라 {rmin:.1f}배 이상 여유예요"))
    # 9 홈
    lipok = True
    tt = []
    for d in (BAND_MIN, BAND_MAX):
        top = seat(RB, d) + d / 2
        lipok = lipok and RO - top >= 1.0 and d / math.sqrt(2) >= GW     # 윗면이 둘레보다 1 mm 넘게 낮고, 두 벽 사이에 끼여 앉음(바닥에 안 닿음)
        tt.append(f"굵기 {d:g} mm 이면 {RO - top:.2f}")
    rows.append(K.row("홈이 고무줄을 잡음(홈 깊이 2 mm 이상, 고무줄 윗면이 풀리 둘레보다 1 mm 넘게 낮음)", lipok and DEPTH >= 2.0 and FL_BIG >= 2.0,
                      f"홈 깊이 {DEPTH:g} mm, 바닥 폭 {GW:g} mm. 기어 쪽 벽은 곧게 서고 반대쪽 벽은 45도 비탈이라 고무줄이 두 벽 사이에 끼여 앉아요. "
                      f"이웃 쪽 날 {FL_BIG:g} mm. 고무줄 윗면이 바깥 둘레보다 낮은 정도(mm): " + ", ".join(tt)))
    # 10 두 풀리에 동시에 걸리지 않음
    reach = lambda zc: [k for k in range(3) if zc - BAND_MAX / 2 < Z_P[k][1] and zc + BAND_MAX / 2 > Z_P[k][0]]
    sweep = [GC[0] + (GC[2] - GC[0]) * i / 200.0 for i in range(201)]
    two = any(len(reach(zc)) >= 2 for zc in sweep)
    sep = min(Z_P[k + 1][0] - Z_P[k][1] for k in range(2))
    rows.append(K.row("고무줄을 옮기는 중에도 두 풀리에 한꺼번에 걸리지 않음", not two and sep > BAND_MAX + 2.0,
                      f"이웃한 두 풀리 사이에 받침 기어(두께 {GT:g} mm)와 틈이 있어 풀리끼리 {sep:g} mm 떨어져 있고 고무줄 굵기는 {BAND_MAX:g} mm 예요. "
                      f"홈 가운데를 뒤 홈에서 앞 홈까지 201곳으로 옮겨 봐도 두 풀리에 한꺼번에 닿는 곳이 없어요. 옮길 때는 출력 계단 기어를 빼 두어요"))
    # 11 고무줄 홈 높이
    rows.append(K.row("드럼 홈과 풀리 홈이 같은 높이", all(abs(Z_P[k][0] + FL_BIG + MOUTH - ZF[k]) < 1e-9 and abs(ZF[k] - BAND_D / 2 - GC[k]) < 1e-9 for k in range(3)),
                      f"풀리 홈과 드럼 홈의 곧은 벽이 뒤판 앞면에서 {ZF[0]:g} · {ZF[1]:g} · {ZF[2]:g} mm, 고무줄 가운데가 {GC[0]:g} · {GC[1]:g} · {GC[2]:g} mm 로 같아요"))
    # 12 고무줄이 다른 부품에 안 닿음
    stat = statics()
    s0 = state(TH_VIEW, 0.0)
    worst_b, where_b = 0.0, ""
    for k in range(3):
        bs = band_solid(GC[k], BAND_D - 0.1)
        for nm, m_ in list(s0.items()) + list(stat.items()):
            if not _bb_overlap(bs, m_):
                continue
            v = vol(bs ^ m_)
            if v > worst_b:
                worst_b, where_b = v, f"{k + 1}번 홈의 고무줄과 {nm}"
    side = min(GC[k] - BAND_D / 2 - (Z_G[k - 1][1] if k else -99) for k in range(3))
    side = min(side, min(Z_G[k][0] - GC[k] - BAND_D / 2 for k in range(3)))
    rows.append(K.row("고무줄이 세 홈 어디에 걸려도 다른 부품에 안 닿음", worst_b < 0.5,
                      f"입체로 겹쳐 본 가장 큰 겹침 {worst_b:.3f} mm 세제곱" + (f"({where_b})" if worst_b >= 0.5 else "") + f". 고무줄 옆면에서 가장 가까운 기어 면까지 {side:.1f} mm 예요"))
    # 13 꼬치 외팔이 고무줄 당김을 버팀
    f_ax = 2 * EA_BAND * eps_hi
    i_sk = math.pi * K.SKEWER_D ** 4 / 64
    z_arm = max(GC)
    sig = f_ax * z_arm * (K.SKEWER_D / 2) / i_sk
    dfl = f_ax * z_arm ** 3 / (3 * E_BAMBOO * i_sk)
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    tip_free = SK_Z[1] - max(Z_RING_M[1], Z_RING_O[1], Z_RING_D[1])
    rows.append(K.row("꼬치 길이 5 mm 단위, 외팔 60 mm 이내, 고무줄 당김을 버팀", lens_ok and SK_Z[1] <= 45 and tip_free >= 1.0 and sig <= STRESS_BAMBOO / 5 and dfl <= 0.3,
                      f"축 꼬치 {SK_LEN} mm 의 외팔 {SK_Z[1]:g} mm(고리 앞으로 {tip_free:.1f} mm 나와요). 가장 앞 홈({z_arm:g} mm)에서 두 가닥이 당기는 힘 {f_ax:.2f} N 이면 "
                      f"꼬치 속 응력 {sig:.1f} 메가파스칼(대나무 한계 {STRESS_BAMBOO:g} 의 {100 * sig / STRESS_BAMBOO:.0f}%), 끝이 휘는 양 {dfl:.2f} mm"))
    # 14 앞뒤(z) 쌓기
    lay = (Z_P[0][0] == 0.0 and all(Z_P[k][1] == Z_G[k][0] for k in range(3)) and all(abs(Z_P[k + 1][0] - Z_G[k][1] - GAP) < 1e-9 for k in range(2))
           and all(Z_OG[k][0] <= Z_G[k][0] and Z_OG[k][1] >= Z_G[k][1] for k in range(3)) and Z_OHUB[0] == 0.0 and Z_OHUB[1] == Z_OG[0][0]
           and Z_OS[0] == (Z_OG[0][1], Z_OG[1][0]) and Z_OS[1] == (Z_OG[1][1], Z_OG[2][0]) and Z_DARM[0] == Z_DRUM[1]
           and Z_RING_M[0] - Z_G[2][1] >= 0.5 and Z_RING_O[0] - Z_OG[2][1] >= 0.5 and Z_RING_D[0] - Z_DARM[1] >= 0.5)
    rows.append(K.row("앞뒤 쌓기: 짝 기어끼리 같은 층, 받침 축 부품 사이 0.5 mm, 고리 앞 여유", lay,
                      "; ".join(f"{MID_NAMES[k]}: 풀리 {Z_P[k][0]:g}~{Z_P[k][1]:g} · 기어 {Z_G[k][0]:g}~{Z_G[k][1]:g} 와 출력 기어 {Z_OG[k][0]:g}~{Z_OG[k][1]:g}" for k in range(3))
                      + f". 출력 기어는 짝보다 넓어서 받침 축 부품이 앞뒤로 0.5 mm 밀려도 물려요. 고리는 받침·출력 {Z_RING_M[0]:g}, 원동 {Z_RING_D[0]:g} mm 에서 시작해요"))
    # 15 손잡이
    clear_arm = C_DM - ra(ZM[2]) - (ARM_L + PAD_R)
    front_other = max(Z_RING_M[1], Z_RING_O[1], Z_RING_D[1], Z_G[2][1])
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 가장 앞, 끝이 뒤판 앞 60 mm 이내, 한 바퀴 돌아도 안 닿음",
                      ARM_L >= 18.0 and HANDLE_Z1 <= 60.0 and HANDLE_Z1 > front_other + 10 and HANDLE_Z0 > GC[2] + BAND_D and clear_arm > 3.0,
                      f"손잡이 구멍은 축에서 {ARM_L:g} mm, 손잡이 꼬치는 뒤판 앞 {HANDLE_Z0:g}~{HANDLE_Z1:g} mm(다른 부품과 고리는 {front_other:g} mm 까지라 손잡이가 가장 앞이고, 가장 앞 고무줄보다도 앞이에요). "
                      f"팔 끝이 도는 반지름 {ARM_L + PAD_R:g} mm, 같은 층의 앞 풀리 기어 이끝까지 {C_DM - ra(ZM[2]):g} mm 라서 여유 {clear_arm:.1f} mm"))
    # 16 살 두께
    walls = {
        "뒤 풀리 기어 바퀴살 창 사이": _wall(plan_gear_mid(0)), "뒤 풀리 기어 이뿌리 테": G1_RIM, "뒤 풀리 기어 창 안쪽 테(풀리 밖)": G1_HUB - RO,
        "풀리 허브(꼬치 구멍 둘레)": RB - K.TURN_D / 2, "풀리 날": FL_BIG, "출력 통 벽": R_OS[0] - CAV_OUT,
        "출력 첫 기어 층 벽": rf(ZO[0]) - (CAV_OUT - (CAV_TOP - Z_OG[0][1])), "출력 꼬치 구멍 둘레 통": CAV_IN - K.TURN_D / 2,
        "출력 살": CAV_SPW, "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2, "드럼 팔 두께": Z_DARM[1] - Z_DARM[0],
    }
    rows.append(K.row("살 두께 2 mm 이상", min(walls.values()) >= K.MIN_WALL - 1e-9 and len(K.D.polys(arm_plan())) == 1,
                      ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + " (mm)"))
    # 17 서포트 없이 뽑힘
    steps_ok = (R_OS[1] <= rf(ZO[2]) and R_OS[1] >= ra(ZO[1]) and R_OS[0] <= rf(ZO[1]) and R_OS[0] >= ra(ZO[0]) and OHUB_R <= rf(ZO[0])
                and all(RO <= rf(z) for z in ZM) and DISK_R >= RO)
    rows.append(K.row("받침 없이 뽑힘", steps_ok,
                      f"출력 계단 기어는 가장 큰 기어 앞면을 바닥에 놓으면 위로 갈수록 작아져요: 통 반지름 {R_OS[1]:g} 은 아래 기어 이뿌리 {rf(ZO[2]):g} 안이고 위 기어 이끝 {ra(ZO[1]):g} 보다 커요, "
                      f"다음 통 {R_OS[0]:g} 도 이뿌리 {rf(ZO[1]):g} 안, 이끝 {ra(ZO[0]):g} 보다 커요. 속 빈 곳 천장은 45도예요. "
                      f"풀리 기어 셋은 기어 앞면을 바닥에 놓으면 풀리(반지름 {RO:g})가 기어 이뿌리(가장 작은 것 {min(rf(z) for z in ZM):g}) 안에 얹혀요. 드럼은 앞 판(반지름 {DISK_R:g})이 드럼보다 커서 드럼이 판 위에 얹혀요. "
                      f"홈은 곧은 벽이 위를 보고 다른 벽은 45도 비탈이에요"))
    # 18 입체 겹침
    worst_v, where = 0.0, ""
    for g in (7.0, 31.0, 59.0, 83.0, 113.0, 157.0, 211.0, 263.0, 317.0):
        s = state(g, dr=g * 3.7)
        items = list(s.items())
        for i, (a, ma) in enumerate(items):
            for b, mb in items[i + 1:] + list(stat.items()):
                if not _bb_overlap(ma, mb):
                    continue
                v = vol(ma ^ mb)
                if v > worst_v:
                    worst_v, where = v, f"{a}와 {b}, 출력 {g:g}도"
    rows.append(K.row("부품 겹침 0 (출력을 9가지 각도로 돌리며, 꼬치·고리·손잡이·뒤판·바닥판·맞물림 포함)", worst_v < 0.5,
                      f"가장 큰 겹침 {worst_v:.3f} mm 세제곱" + (f"({where})" if worst_v >= 0.5 else "")))
    # 19 뒤판 안
    rows.append(K.row("부품이 뒤판 안·바닥판 위", OY - ra(ZO[2]) > K.BASE_TOP + 5 and DY + ARM_L + PAD_R < K.BOARD_Y[1] - 3,
                      f"출력 큰 기어 아래 끝은 바닥판 윗면에서 {OY - ra(ZO[2]) - K.BASE_TOP:g} mm 위, 손잡이 팔 끝은 뒤판 위 가장자리에서 {K.BOARD_Y[1] - DY - ARM_L - PAD_R:g} mm 아래예요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍 지름 {K.TURN_D}, 꼭 끼는 구멍 지름 {K.FIT_D}, 꼬치 지름 {K.SKEWER_D}"))
    rows.append(K.row("출력 기어에 바퀴 수를 세는 표시", len(K.D.polys(cav_windows())) == 3,
                      "출력 큰 기어 앞면의 네 칸 가운데 셋은 창으로 뚫고 한 칸은 막아 두었어요. 막힌 칸이 몇 번 지나가는지 세면 돼요"))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{p['label'].split('(')[0]} {'예' if wt[p['file']] else '아니오'}" for p in PARTS)))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0). 이 파일 입체가 이미 그 좌표."""
    g = TH_VIEW
    s = state(g, 0.0)
    st = statics()
    drum_only = at(body_drum(), DX, DY, 0.0)
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.15),
        steps=[
            dict(text=f"무대는 세워서 써요. 꼬치를 표대로 잘라요: {SK_LEN} mm 3개, {HANDLE_LEN} mm 1개예요.", add=[]),
            dict(text=f"{H_O} · {H_M} · {H_D} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 하나씩 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=H_O, solid=st["꼬치O"]),
                      dict(kind="skewer", len=SK_LEN, at=H_M, solid=st["꼬치M"]),
                      dict(kind="skewer", len=SK_LEN, at=H_D, solid=st["꼬치D"])]),
            dict(text=f"{H_M} 꼬치에 뒤 풀리 기어(기어 {ZM[0]}이)를 끼워요. 풀리가 뒤판 쪽이에요.",
                 add=[dict(kind="print", file="058-stage1.stl", solid=s[MID_NAMES[0]])]),
            dict(text=f"가운데 풀리 기어(기어 {ZM[1]}이), 앞 풀리 기어(기어 {ZM[2]}이)를 차례로 끼워요. 앞에 얇은 고리 1개를 밀어 넣어요.",
                 add=[dict(kind="print", file="058-stage2.stl", solid=s[MID_NAMES[1]]), dict(kind="print", file="058-stage3.stl", solid=s[MID_NAMES[2]]),
                      dict(kind="ring", t=2, solid=st["고리M"])]),
            dict(text=f"{H_D} 꼬치에 원동 드럼을 끼워요. 손잡이 팔이 앞이에요. 앞에 얇은 고리 1개를 끼우고, 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 앞에서 꽂아요.",
                 add=[dict(kind="print", file="058-drum.stl", solid=drum_only), dict(kind="ring", t=2, solid=st["고리D"]),
                      dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(0.0))]),
            dict(text="고무줄을 드럼 가운데 홈과 가운데 풀리 홈에 걸어요. 아직 출력 기어가 없으니 늘려서 앞에 있는 기어들 위로 앞에서 뒤로 넘겨 홈에 앉히면 돼요. 고무줄이 홈의 곧은 벽 쪽에 끼여 앉게 눌러요.",
                 add=[dict(kind="buy", label=f"둥근 고무줄(굵기 2 mm, 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm)", solid=band_solid(GC[1]))]),
            dict(text=f"출력 계단 기어를 {H_O} 꼬치에 앞에서 끼워요. 작은 기어가 뒤판 쪽이에요. 기어 세 쌍이 한꺼번에 맞물리니 받침 축 기어들을 손가락으로 살짝 돌려 이를 맞추며 밀어요. 앞에 얇은 고리 1개.",
                 add=[dict(kind="print", file="058-output.stl", solid=s["출력"]), dict(kind="ring", t=2, solid=st["고리O"])]),
            dict(text=f"손잡이를 돌려 출력 기어의 막힌 칸을 세어 봐요. 빠르기를 바꿀 때는 {H_O} 의 고리와 출력 계단 기어를 앞으로 빼고, 고무줄을 앞 홈(느리게)이나 뒤 홈(빠르게)으로 옮겨요. 드럼 쪽도 같은 높이 홈으로 옮기고 출력 계단 기어를 다시 끼워요.", add=[]),
        ])
