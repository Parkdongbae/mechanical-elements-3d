# 059 두 단 속도 기어 (구멍판·출력만으로) — 고무줄이 걸린 풀리를 바꾸면 같은 손잡이 속도로도 출력 축이 느리게 또는 빠르게 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m059.ts, 설계표: docs/mm507-sheets/059.md
#
# 모델: 위 원동 드럼에서 고무줄(평벨트)이 아래 축의 풀리 셋(헐거운 것·가운데·오른쪽) 중 하나에 걸려요.
#   가운데 풀리는 작은 기어(14이)와 한 몸, 오른쪽 풀리는 큰 기어(36이)와 한 몸이고, 출력 축에는 큰 기어(36이)와 작은 기어(14이)가 한 몸으로 있어요.
#   가운데에 걸면 작은 14이 → 큰 36이 로 느리게(14/36), 오른쪽에 걸면 큰 36이 → 작은 14이 로 빠르게(36/14), 헐거운 풀리에 걸면 출력은 멈춰요.
# 여기서는 같은 이 수(14 : 36)를 그대로 두고 모듈 1.25 를 1.6 으로 키워서 두 축 사이를 구멍 4칸(40 mm)에 맞췄어요(14이 이끝 두께를 0.8 mm 넘기려고).
#   꼬치는 돌지 않으니 모델의 가로 축 셋을 뒤판에 수직인 세로 꼬치 셋으로 바꾸고, 풀리 셋을 앞뒤로 나란히 쌓았어요.
#   풀리 순서만 달라요: 모델은 「헐거운 · 가운데 · 오른쪽」, 여기는 「가운데 · 헐거운 · 오른쪽」. 고무줄이 두 단 사이를 지날 때 꼭 헐거운 풀리를 지나서 두 단에 동시에 걸릴 수 없어요.
#
# 층(뒤판 앞면 = 0, 앞으로 +, mm). 풀리 폭 9 mm, 풀리 사이 0.5 mm 띄움.
#   받침 축(K8):   [느린 단 몸통] 작은 기어 0~5 · 풀리 5~14  /  [헐거운 풀리] 14.5~23.5  /  [빠른 단 몸통] 풀리 24~33 · 목 33~33.5 · 큰 기어 33.5~38.5  /  고리 39~41
#   출력 축(K4):   [출력 몸통] 큰 기어 0~4.5 · 통 · 원뿔 · 작은 기어 33~38  /  고리 38.5~40.5
#   원동 축(K14):  [원동 드럼] 뒤 허브 0~5 · 홈 셋(가운데 9.5·19·28.5) · 앞 판 33~38.5(손잡이 팔)  /  고리 39~41
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 59
NAME = "두 단 속도 기어"
MODEL = "m059"

DEG = math.pi / 180
BOARD_T = K.BOARD_T

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_M = 0.025 * K.UNIT                       # 1.25 mm
MODEL_AB = 0.625 * K.UNIT                      # 축 둘 사이 31.25 mm
MODEL_UA = 1.25 * K.UNIT                       # 드럼 ↔ 받침 축 62.5 mm
MODEL_R = 0.45 * K.UNIT                        # 드럼·풀리 반지름 22.5 mm

# ═════════════════ 자리 ═════════════════
H_U, H_A, H_B = "K14", "K8", "K4"              # 원동 축 · 받침 축 · 출력 축 구멍
UX, UY = K.hole(H_U)                           # (0, 150)
AX, AY = K.hole(H_A)                           # (0, 90)
BX, BY = K.hole(H_B)                           # (0, 50)

# ═════════════════ 기어 ═════════════════
Z1, Z2 = 14, 36                                # 작은 기어 · 큰 기어 이 수(3D 모델과 같음)
C_AB = AY - BY                                 # 두 기어 축 사이 40 mm(구멍 4칸)
C_UA = UY - AY                                 # 드럼 ↔ 받침 축 60 mm(구멍 6칸)
M = 2 * C_AB / (Z1 + Z2)                       # 모듈 1.6
RP1, RP2 = Z1 * M / 2, Z2 * M / 2              # 피치 반지름 11.2 · 28.8
RA1, RA2 = RP1 + M, RP2 + M                    # 이끝 반지름
RF1, RF2 = RP1 - 1.25 * M, RP2 - 1.25 * M      # 이뿌리 반지름
BL = 0.18                                      # 이 두께에서 뺀 틈(기어마다)
PLAY = (K.TURN_D - K.SKEWER_D) / 2             # 꼬치와 도는 구멍 사이 한쪽 여유(0.2)
TIP_MIN = 0.8                                  # 이끝 두께 최소

# ═════════════════ 풀리(V 홈, 고무줄 Ø2) ═════════════════
RO = 18.5                                      # 풀리·드럼 바깥 반지름(3D 모델 22.5)
DEPTH = 2.0                                    # 홈 깊이
GW = 1.0                                       # 홈 바닥 폭
RB = RO - DEPTH                                # 홈 바닥 반지름 16.5
PW = 9.0                                       # 풀리 폭(홈 입구 5 + 날 2 + 2)
BAND_D = 2.0                                   # 둥근 고무줄 굵기
BAND_MIN, BAND_MAX = 1.5, 2.0                  # 쓸 수 있는 고무줄 굵기
HUB_P, WIN_P, N_SP, SPOKE_W = 8.0, 14.0, 6, 3.0   # 풀리 허브·창 바깥 반지름·바퀴살 수·살 너비
EA_BAND = 5.0                                  # 둥근 고무줄 Ø2 의 「늘어남 100% 가정 힘」N
MU_BELT = 0.4                                  # 고무줄 ↔ 풀리 마찰계수(낮게)
MU_FRIC = 0.3                                  # 몸통 ↔ 꼬치 마찰계수


def seat(rb, d):
    """V 홈(45°)에 얹힌 둥근 줄 가운데 반지름"""
    return rb - GW / 2 + d / 2 * math.sqrt(2)


RHO = seat(RB, BAND_D)                         # 고무줄 경로 반지름 17.41

# ═════════════════ 층(z) ═════════════════
Z_PA = (0.0, 5.0)                              # 느린 단의 작은 기어
Z_PM = (5.0, 14.0)                             # 느린 단 풀리(가운데 홈 9.5)
Z_PL = (14.5, 23.5)                            # 헐거운 풀리(홈 19.0)
Z_PR = (24.0, 33.0)                            # 빠른 단 풀리(홈 28.5)
Z_NECK = (33.0, 33.5)                          # 빠른 단 목(풀리 ↔ 큰 기어)
Z_GH = (33.5, 38.5)                            # 빠른 단 큰 기어
Z_GB = (0.0, 4.5)                              # 출력 몸통의 큰 기어(작은 기어보다 0.5 얇음)
Z_PB = (33.0, 38.0)                            # 출력 몸통의 작은 기어
CONE_Z = (26.2, 33.0)                          # 출력 몸통의 원뿔(통 반지름 → 작은 기어 이끝 반지름, 45°)
TUBE_R = 6.0
GC = {"M": 9.5, "L": 19.0, "R": 28.5}          # 홈 가운데 z(느린·헐거운·빠른)
Z_DRUM = (5.0, 33.0)                           # 드럼 홈 몸통
Z_DHUB = (0.0, 5.0)                            # 드럼 뒤 허브
Z_DARM = (33.0, 38.5)                          # 드럼 앞 판 + 손잡이 팔
HUB_D = 8.0
ARM_L, ARM_W, PAD_R = 20.0, 10.0, 5.5          # 손잡이 구멍은 축에서 20 mm
HANDLE_LEN = 25
HANDLE_Z0 = 33.0                               # 손잡이 꼬치 뒤끝(팔 뒷면과 같게. 드럼 몸통 끝면에 닿아 더 안 들어가요)
HANDLE_Z1 = HANDLE_Z0 + HANDLE_LEN             # 58
RING_T = 2.0
Z_RING_A = (39.0, 41.0)                        # 받침 축 고리
Z_RING_B = (38.5, 40.5)                        # 출력 축 고리
Z_RING_U = (39.0, 41.0)                        # 원동 축 고리
SK_LEN = 50                                    # 꼬치 길이: 뒤판 6 + 앞으로 42 + 뒤로 2
SK_BACK = 2.0
SK_Z = (-BOARD_T - SK_BACK, SK_LEN - BOARD_T - SK_BACK)   # (-8, 42)
TH_VIEW = 25.0                                 # 그림에서 출력 몸통을 돌려 둔 각(도)

# 고무줄 길이
BAND_L = 2 * C_UA + 2 * math.pi * RHO          # 풀리에 걸린 길이(늘어난 상태)
BAND_NAT = 200.0                               # 사는 고무줄 한 바퀴 둘레(mm, 약 20 cm)
BAND_NAT_LO, BAND_NAT_HI = 185.0, 215.0        # 이 안이면 쓸 수 있는 한 바퀴 둘레


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def cyl(r, z0, z1, seg=96):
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


def shift0(m, z_back):
    """뒷면(z_back)이 바닥(z=0)이 되도록 내림"""
    return m.translate((0.0, 0.0, -z_back))


# ═════════════════ 기어 만드는 함수(024 에서 베껴 씀) ═════════════════
@lru_cache(None)
def spur_outline(z, m=None, bl=BL):
    """곧은 이 기어 바깥 윤곽(인벌류트, 압력각 20°). 0번 이의 가운데가 +x 쪽. 이 두께 = πm/2 − bl"""
    return K.gear(z, M if m is None else m, bl=bl)


def mesh_phase(z1, z2, th1):
    """기어 1(이 0번이 +x, 기어 2 는 +x 쪽에 놓임)이 th1 도 돌았을 때 기어 2(짝수 잇수)가 이 사이에 물리는 각. 방향은 반대"""
    return 180.0 / z2 - (z1 / z2) * th1


def _gears_at(th1, dc, z1=Z1, z2=Z2, m=None, bl=BL, dth2=0.0):
    m = M if m is None else m
    g1 = affinity.rotate(spur_outline(z1, m, bl), th1, origin=(0, 0))
    g2 = affinity.translate(affinity.rotate(spur_outline(z2, m, bl), mesh_phase(z1, z2, th1) + dth2, origin=(0, 0)), dc, 0.0)
    return g1, g2


def free_arc(th1, dc=None, z1=Z1, z2=Z2, m=None, bl=BL, eps=1e-6):
    """기어 1 을 th1 에 붙잡고 기어 2 를 흔들어 보았을 때 닿기 전까지 돌 수 있는 각 (lo, hi)(도). 처음부터 겹치면 None"""
    m = M if m is None else m
    dc = C_AB if dc is None else dc
    g1 = affinity.rotate(spur_outline(z1, m, bl), th1, origin=(0, 0))
    base = affinity.rotate(spur_outline(z2, m, bl), mesh_phase(z1, z2, th1), origin=(0, 0))

    def ov(d):
        return g1.intersection(affinity.translate(affinity.rotate(base, d, origin=(0, 0)), dc, 0.0)).area

    if ov(0.0) > eps:
        return None
    out = []
    for sg in (1, -1):
        a, b, step = 0.0, None, 0.1
        while a < 6.0:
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
    """출력 몸통(큰 기어·작은 기어 이 0번이 같은 방향)이 g 도일 때 물리는 작은 기어(느린 단)·큰 기어(빠른 단)의 각.
    느린 단: 작은 기어가 받침 축(위), 큰 기어가 출력 축(아래) → 작은 기어에서 큰 기어로 가는 방향이 아래(−90°).
    빠른 단: 작은 기어가 출력 축(아래), 큰 기어가 받침 축(위) → 방향이 위(+90°)."""
    th2 = g + 90.0
    th1 = (180.0 / Z2 - th2) * Z2 / Z1
    pa = th1 - 90.0
    gh = mesh_phase(Z1, Z2, g - 90.0) + 90.0
    return dict(B=g, Pa=pa, Gh=gh)


# ═════════════════ 창(바퀴살) ═════════════════
def win_shape(hub, win, n, w, deg0=0.0):
    sp = unary_union([affinity.rotate(box(0, -w / 2, win + 2, w / 2), deg0 + 360.0 * k / n, origin=(0, 0)) for k in range(n)])
    ring = Point(0, 0).buffer(win, 96).difference(Point(0, 0).buffer(hub, 96))
    return ring.difference(sp).buffer(-0.8, join_style=1).buffer(0.8, join_style=1)


def groove_profile(z0, z1, centers):
    pts = [(0.0, z0), (RO, z0)]
    for c in centers:
        pts += [(RO, c - GW / 2 - DEPTH), (RB, c - GW / 2), (RB, c + GW / 2), (RO, c + GW / 2 + DEPTH)]
    pts += [(RO, z1), (0.0, z1)]
    return pts


WIN_PULLEY = win_shape(HUB_P, WIN_P, N_SP, SPOKE_W)
# 큰 기어(출력 몸통): 얇아서 창을 끝까지 뚫어요. 빠른 단 큰 기어: 앞면에서 판 오목(주머니)
GB_HUB, GB_WIN_RIM, GB_NSP, GB_SPW = 8.0, 4.5, 4, 8.0
WIN_GB = win_shape(GB_HUB, RF2 - GB_WIN_RIM, GB_NSP, GB_SPW, 45.0)
GH_HUB, GH_RIM, GH_NSP, GH_SPW = 10.0, 5.0, 4, 8.0
GH_POCKET = 2.9                                # 앞면에서 판 깊이(남는 천장 2.1 mm)
WIN_GH = win_shape(GH_HUB, RF2 - GH_RIM, GH_NSP, GH_SPW, 45.0)
PA_BACK_WALL = 2.1                             # 느린 단 풀리의 창 천장 두께
Z_WIN_M0 = Z_PM[0] + PA_BACK_WALL              # 느린 단 풀리 창은 앞면에서 여기까지 판다(7.1)


# ═════════════════ 몸통(조립 좌표, 축이 원점, z 는 뒤판 앞면에서 앞으로) ═════════════════
@lru_cache(None)
def body_slow():
    """느린 단 몸통: 작은 기어(14이, 뒤 0~5) + 풀리(5~14, 홈 가운데 9.5). 한 몸"""
    pul = rev(groove_profile(Z_PM[0], Z_PM[1], [GC["M"]]))
    pul = pul - K.prism(WIN_PULLEY, Z_WIN_M0, Z_PM[1] + 1.0)
    pa = K.prism(spur_outline(Z1), Z_PA[0], Z_PA[1] + 0.02)
    return (pul + pa) - K.prism(K.turn_hole(), -1.0, Z_PM[1] + 1.0)


@lru_cache(None)
def body_loose():
    """헐거운 풀리: 한 장(14.5~23.5, 홈 19.0)"""
    pul = rev(groove_profile(Z_PL[0], Z_PL[1], [GC["L"]]))
    pul = pul - K.prism(WIN_PULLEY, Z_PL[0] - 1.0, Z_PL[1] + 1.0)
    return pul - K.prism(K.turn_hole(), Z_PL[0] - 1.0, Z_PL[1] + 1.0)


@lru_cache(None)
def body_fast():
    """빠른 단 몸통: 풀리(24~33, 홈 28.5) + 목(33~33.5) + 큰 기어(36이, 33.5~38.5, 앞면에서 판 주머니). 한 몸"""
    pul = rev(groove_profile(Z_PR[0], Z_PR[1], [GC["R"]]))
    pul = pul - K.prism(WIN_PULLEY, Z_PR[0] - 1.0, Z_PR[1])
    neck = cyl(RO, Z_NECK[0] - 0.01, Z_NECK[1] + 0.01)
    gh = K.prism(spur_outline(Z2), Z_GH[0], Z_GH[1])
    gh = gh - K.prism(WIN_GH, Z_GH[1] - GH_POCKET, Z_GH[1] + 1.0)
    return (pul + neck + gh) - K.prism(K.turn_hole(), Z_PR[0] - 1.0, Z_GH[1] + 1.0)


@lru_cache(None)
def body_out():
    """출력 몸통: 큰 기어(36이, 뒤 0~4.5) + 통 + 원뿔 + 작은 기어(14이, 33~38). 한 몸"""
    gb = K.prism(spur_outline(Z2), Z_GB[0], Z_GB[1])
    gb = gb - K.prism(WIN_GB, -1.0, Z_GB[1] + 1.0)
    tube = cyl(TUBE_R, Z_GB[1] - 0.02, CONE_Z[0] + 0.02)
    cone = rev([(0.0, CONE_Z[0]), (TUBE_R, CONE_Z[0]), (RA1, CONE_Z[1]), (0.0, CONE_Z[1])])
    pb = K.prism(spur_outline(Z1), Z_PB[0] - 0.02, Z_PB[1])
    return (gb + tube + cone + pb) - K.prism(K.turn_hole(), -1.0, Z_PB[1] + 1.0)


def arm_plan():
    """손잡이 팔(위쪽 +y 로 뻗음): 가운데 도는 구멍 · 끝에 손잡이 꼬치 구멍"""
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(0, ARM_L).buffer(PAD_R, 48)])
    return g.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_L))


@lru_cache(None)
def body_drum():
    """원동 드럼: 뒤 허브(0~5) + 홈 셋(5~33) + 앞 판(33~38.5) + 손잡이 팔. 바퀴살 창은 끝까지. 한 몸"""
    pul = rev(groove_profile(Z_DRUM[0], Z_DRUM[1], [GC["M"], GC["L"], GC["R"]]))
    hub = cyl(HUB_D, Z_DHUB[0], Z_DHUB[1] + 0.02)
    front = cyl(RO, Z_DRUM[1] - 0.01, Z_DARM[1])
    d = (pul + hub + front) - K.prism(WIN_PULLEY, Z_DRUM[0] - 0.5, Z_DARM[1] + 1.0)
    d = d + K.prism(arm_plan(), Z_DARM[0], Z_DARM[1])
    d = d - K.prism(K.fit_hole(0.0, ARM_L), Z_DARM[0] - 0.01, Z_DARM[1] + 1.0)      # 앞 판 가장자리에 걸친 손잡이 구멍까지 뚫는다
    return d - K.prism(K.turn_hole(), -1.0, Z_DARM[1] + 1.0)


# 뽑는 자세
def make_drum():
    return flip(body_drum(), Z_DARM[1])


def make_loose():
    return shift0(body_loose(), Z_PL[0])


def make_slow():
    return flip(body_slow(), Z_PM[1])


def make_fast():
    return flip(body_fast(), Z_GH[1])


def make_out():
    return body_out()


# ═════════════════ 조립 입체 ═════════════════
def handle_pt(dr=0.0):
    a = math.radians(90.0 + dr)
    return (UX + ARM_L * math.cos(a), UY + ARM_L * math.sin(a))


def handle_solid(dr=0.0):
    hx, hy = handle_pt(dr)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z1)


def state(g=TH_VIEW, dr=0.0, dl=0.0):
    """출력 몸통이 g 도일 때 모든 입체(조립 좌표)"""
    pa = pose_angles(g)
    return dict(
        출력=at(body_out(), BX, BY, g),
        느린=at(body_slow(), AX, AY, pa["Pa"]),
        헐거운=at(body_loose(), AX, AY, dl),
        빠른=at(body_fast(), AX, AY, pa["Gh"]),
        드럼=at(body_drum(), UX, UY, dr) + handle_solid(dr),
    )


def statics():
    return dict(
        board=bx(-115, 115, 3, 173, -BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
        꼬치A=sk_solid(AX, AY, *SK_Z), 꼬치B=sk_solid(BX, BY, *SK_Z), 꼬치U=sk_solid(UX, UY, *SK_Z),
        고리A=ring_solid(AX, AY, Z_RING_A[0]), 고리B=ring_solid(BX, BY, Z_RING_B[0]), 고리U=ring_solid(UX, UY, Z_RING_U[0]),
    )


def band_pts(zc, n_arc=24):
    """고무줄 가운데 선(3D): 드럼 위 반원 · 왼쪽 곧은 줄 · 받침 풀리 아래 반원 · 오른쪽 곧은 줄. 닫힌 고리"""
    pts = []
    for k in range(n_arc + 1):
        a = math.pi * k / n_arc
        pts.append((UX + RHO * math.cos(a), UY + RHO * math.sin(a), zc))
    for k in range(n_arc + 1):
        a = math.pi + math.pi * k / n_arc
        pts.append((AX + RHO * math.cos(a), AY + RHO * math.sin(a), zc))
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


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="059-drum.stl", label="원동 드럼 + 손잡이 팔(한 몸)", count=1, make=make_drum,
         pose="손잡이 팔이 있는 앞면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="059-pulley-loose.stl", label="헐거운 풀리", count=1, make=make_loose,
         pose="한쪽 면을 바닥에 놓고 납작하게 뽑아요. 받침 필요 없음"),
    dict(file="059-slow.stl", label=f"느린 단 몸통: 작은 기어({Z1}이) + 풀리(한 몸)", count=1, make=make_slow,
         pose="풀리 앞면을 바닥에 놓고 뽑아요(작은 기어가 위로 와요). 받침 필요 없음"),
    dict(file="059-fast.stl", label=f"빠른 단 몸통: 큰 기어({Z2}이) + 풀리(한 몸)", count=1, make=make_fast,
         pose="큰 기어의 앞면(오목한 면)을 바닥에 놓고 뽑아요(풀리가 위로 와요). 받침 필요 없음"),
    dict(file="059-output.stl", label=f"출력 몸통: 큰 기어({Z2}이) + 작은 기어({Z1}이)(한 몸)", count=1, make=make_out,
         pose="큰 기어 뒷면을 바닥에 놓고 뽑아요(작은 기어가 위로 와요). 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_LEN, count=1, use="받침 축(풀리 셋과 느린·빠른 몸통), 뒤로 2 mm, 앞에 얇은 고리", at=[H_A]),
    dict(len=SK_LEN, count=1, use="출력 축(출력 몸통), 뒤로 2 mm, 앞에 얇은 고리", at=[H_B]),
    dict(len=SK_LEN, count=1, use="원동 축(드럼), 뒤로 2 mm, 앞에 얇은 고리", at=[H_U]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(드럼 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = [(f"둥근 고무줄(굵기 2 mm 안팎, 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm(늘이지 않고 납작하게 놓으면 길이 약 {BAND_NAT / 20:.0f} cm), {BAND_NAT_LO / 10:g}~{BAND_NAT_HI / 10:g} cm 도 돼요)", "1개")]

GUIDE = dict(
    principle=f"손잡이로 위 드럼(손잡이가 달려 도는 통)을 돌리면 고무줄이 아래 풀리를 돌려요. 풀리는 셋이고, 고무줄을 어느 풀리에 거느냐로 속도가 바뀌어요. "
              f"뒤판에 가까운 풀리(느린 단)는 작은 기어({Z1}이)와 한 몸이라, 작은 기어가 큰 기어({Z2}이)를 돌려서 출력 축이 느려져요(드럼이 한 바퀴 돌 때 출력 축은 {Z1}/{Z2} 바퀴, 약 0.39바퀴). "
              f"세 풀리 가운데 맨 앞 풀리(빠른 단)는 그 바로 앞의 큰 기어({Z2}이)와 한 몸이라, 큰 기어가 작은 기어({Z1}이)를 돌려서 출력 축이 빨라져요(드럼이 한 바퀴 돌 때 출력 축은 {Z2}/{Z1} 바퀴, 약 2.57바퀴). "
              f"가운데 헐거운 풀리에 걸면 풀리만 헛돌아서 출력 축은 멈춰요. 느린 단과 빠른 단은 약 6.6배 차이가 나요. "
              f"(말 풀이: 피치원 = 두 기어가 서로 굴러 닿는 가상의 원, 모듈 = 이의 크기를 나타내는 수, 백래시 = 이 사이의 헐거운 틈, 이끝 = 이의 맨 바깥, 이뿌리 = 이의 맨 아래, 외팔 = 뒤판 밖으로 나온 꼬치의 길이.)",
    steps=[
        f"꼬치를 {SK_LEN} mm 3개와 {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {H_B} · {H_A} · {H_U} 구멍에 {SK_LEN} mm 꼬치를 하나씩 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"출력 몸통(큰 기어가 뒤, 작은 기어가 앞)을 {H_B} 꼬치에 끼우고 뒤판에 닿을 때까지 밀어요. 앞에 얇은 고리 1개를 밀어 넣어요.",
        f"{H_A} 꼬치에 느린 단 몸통을 끼워요. 작은 기어가 뒤판 쪽, 풀리가 앞이에요. 작은 기어의 이가 출력 몸통 큰 기어의 이 사이에 들어가게 살짝 돌려 가며 밀어요. 이어서 헐거운 풀리를 끼워요. 빠른 단 몸통은 아직 끼우지 않아요(고무줄을 먼저 걸어야 해요).",
        f"{H_U} 꼬치에 원동 드럼을 끼워요. 손잡이 팔이 앞으로 와요. 앞에 얇은 고리 1개를 밀어 넣고, 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 앞에서 막힐 때까지 꽂아요(뒤끝이 팔 뒷면과 같아져요).",
        "고무줄을 드럼의 홈 중 뒤판에서 가장 가까운 홈에 걸고, 같은 높이의 느린 단 풀리 홈에 걸어요. 고무줄을 늘려서 손잡이 팔 위로 넘긴 다음 뒤로 밀어 내려요. 드럼과 풀리 둘레에 팽팽하게 감겨야 해요.",
        f"마지막으로 빠른 단 몸통(풀리가 뒤, 큰 기어가 앞)을 {H_A} 꼬치에 끼워요. 큰 기어가 출력 몸통 작은 기어의 이 사이에 들어가게 살짝 돌려 가며 밀어요. 고무줄은 뒤쪽 홈에 있어서 걸리지 않아요. 앞에 얇은 고리 1개를 밀어 넣어요. 큰 기어가 고무줄 길을 막기 때문에 빠른 단 몸통을 맨 나중에 끼워요.",
        "손잡이를 돌려요. 출력 몸통이 느리게 돌아요. 고무줄을 가운데 헐거운 풀리 홈으로 옮기면 멈추고, 맨 앞 빠른 단 홈으로 옮기면 빠르게 돌아요. 드럼 홈과 풀리 홈이 같은 높이인 곳끼리 걸어요. 옮길 때는 손잡이를 멈추고 고무줄을 들어 올려 옮겨요. 고무줄은 풀리가 있는 자리(뒤판에서 5~29 mm 사이)에서만 움직여서 출력 몸통은 그대로 두어도 돼요.",
    ],
    ask=[f"고무줄을 느린 단 풀리에 걸고 드럼을 {Z2}바퀴 돌리면 출력 몸통은 몇 바퀴 돌까요? 빠른 단에 걸고 {Z1}바퀴 돌리면 출력 몸통은 몇 바퀴 돌까요?",
         "느린 단에서는 출력 몸통이 천천히 돌아요. 이때 빠른 단 몸통은 풀리에 고무줄이 없는데도 돌아요. 왜 그럴까요? 헐거운 풀리가 두 단 사이에 있는 까닭도 생각해 봐요."],
    simplify=[
        f"3D 모델의 축 셋은 가로(옆으로 누운) 축이에요. 꼬치는 뒤판에 수직으로만 꽂히니까 세로 꼬치 셋({H_U}, {H_A}, {H_B})으로 바꾸고 풀리 셋을 앞뒤로 나란히 쌓았어요. 같은 원리예요.",
        f"풀리 순서가 달라요. 3D 모델은 헐거운 풀리가 맨 끝이지만 여기서는 가운데(느린 단과 빠른 단 사이)예요. 그러면 고무줄을 한 단에서 다른 단으로 옮길 때 꼭 헐거운 풀리를 지나서, 두 단에 동시에 걸려 기어가 끼는 일이 없어요.",
        f"두 기어 축 사이를 구멍 격자에 맞추려고 모듈(이의 크기)을 1.25 에서 {M:g} 로 키웠어요(축 사이 31.25 mm 에서 {C_AB:g} mm 로). 이 수({Z1}이·{Z2}이)와 속도 비는 3D 모델과 그대로예요. 작은 기어의 이끝이 너무 가늘어지지 않게 하려고 키웠어요.",
        f"드럼과 풀리의 지름은 모델의 45 mm 에서 {2 * RO:g} mm 로 줄였고, 드럼과 풀리 사이는 62.5 mm 에서 {C_UA:g} mm 로 줄였어요. 드럼과 풀리 지름이 같아서 속도는 그대로 전해져요. 드럼 축은 모델보다 높이 10 mm, 받침 축은 12.5 mm 위, 출력 축은 3.75 mm 위 구멍으로 옮겼어요.",
        "3D 모델의 속 빈 축(풀리와 큰 기어를 잇는 통)은 꼬치가 돌지 않아서 필요 없어요. 대신 빠른 단 풀리와 큰 기어를 한 몸으로 뽑아요. 가운데 단 풀리와 작은 기어도 한 몸이에요.",
        "고무줄은 모델의 넓은 평벨트 대신 둥근 고무줄이에요. 풀리에 브이 모양 홈을 팠어요. 3D 모델처럼 벨트가 옆으로 옮겨 가는 것은 손으로 고무줄을 들어 옮겨요.",
        f"출력 몸통 큰 기어는 4.5 mm 로 작은 기어 쪽보다 조금 얇게 만들었어요(풀리 앞면과 0.5 mm 띄우려고). 이 사이에 틈(백래시)을 주려고 이 두께를 기어마다 {BL} mm 얇게 깎았어요.",
        "큰 기어는 속이 꽉 찬 판이 아니라 바퀴살 창을 냈어요(빠른 단 큰 기어는 앞면에서 판 오목이에요). 풀리도 창을 냈어요.",
        "손잡이 팔과 손잡이 꼬치는 모델에 없어요. 모델의 회전 화살표와 이름표 대신 손잡이로 돌려요.",
    ],
    note="출력 몸통의 큰 기어는 뒷면을 바닥에 놓아요. 느린 단 몸통은 풀리 앞면, 빠른 단 몸통은 큰 기어 앞면(오목한 면), 드럼은 팔이 있는 앞면을 바닥에 놓아요. 모두 받침 없이 뽑혀요. "
         "이가 가늘어서 채움 20% 이상, 벽 3겹 이상을 권해요. 기어는 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. 이 사이가 빡빡하면 이 옆면을 사포로 살짝 문질러요. "
         "고무줄이 헛돌면 풀리 홈 바닥을 사포로 문질러요. 다 만든 뒤 출력 몸통 큰 기어 한 곳과 드럼 팔에 색연필로 점을 찍으면 몇 바퀴 도는지 세기 쉬워요.",
)

R_TIP = RA2


# ═════════════════ 그림용 평면 모양 ═════════════════
def plan_pulley():
    return Point(0, 0).buffer(RO, 128).difference(WIN_PULLEY).difference(K.turn_hole())


def plan_drum():
    d = Point(0, 0).buffer(RO, 128).difference(WIN_PULLEY).difference(K.turn_hole())
    return unary_union([d, arm_plan()])


def plan_gb():
    return spur_outline(Z2).difference(WIN_GB).difference(K.turn_hole())


def plan_gh():
    return spur_outline(Z2).difference(K.turn_hole())


def plan_small():
    return spur_outline(Z1).difference(K.turn_hole())


def _tr(g, x, y, deg=0.0):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y)


def band_line(zc=None):
    """고무줄 가운데 선(정면에서 본 모양)"""
    pts = [(x, y) for x, y, _ in band_pts(0.0)]
    return LineString(pts)


def drum_arm_plan(dr=0.0):
    return _tr(arm_plan(), UX, UY, dr)


def _handle_c(dr=0.0):
    hx, hy = handle_pt(dr)
    return Point(hx, hy).buffer(K.SKEWER_D / 2, 32)


# ═════════════════ 그림 ═════════════════
COL_SLOW = ("#fde68a", "#b45309")
COL_FAST = ("#bfdbfe", "#1d4ed8")
COL_OUT = ("#fecaca", "#b91c1c")
COL_LOOSE = ("#e5e7eb", "#6b7280")
COL_DRUM = ("#d9f99d", "#4d7c0f")


def draw_assembly():
    f = K.Fig(1100, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)과 옆에서 자른 모습", "h", "start", px=True)
    sc = 4.0
    ox, oy = 262, 100 + 175.5 * sc
    f.at(ox, oy, sc)
    f.board(cols=("F", "P"), rows=(1, 15))
    pa = pose_angles(TH_VIEW)
    f.path(_tr(plan_gb(), BX, BY, pa["B"]), COL_OUT[0], COL_OUT[1], 1.0, 0.95)
    f.path(_tr(plan_pulley(), AX, AY, 0.0), COL_SLOW[0], COL_SLOW[1], 1.0, 0.9)
    f.path(_tr(plan_small(), AX, AY, pa["Pa"]), COL_SLOW[0], COL_SLOW[1], 1.2, 1.0)
    f.path(_tr(plan_pulley(), AX, AY, 0.0), COL_LOOSE[0], COL_LOOSE[1], 1.0, 0.75)
    f.path(_tr(plan_gh(), AX, AY, pa["Gh"]), COL_FAST[0], COL_FAST[1], 1.2, 0.55)
    f.path(_tr(plan_small(), BX, BY, pa["B"]), COL_OUT[0], COL_OUT[1], 1.2, 1.0)
    f.path(_tr(plan_drum(), UX, UY, 0.0), COL_DRUM[0], COL_DRUM[1], 1.0, 0.9)
    f.path(Point(AX, AY).buffer(RP2, 128), "none", "#1d4ed8", 0.8, 1.0, dash="2 2")
    f.path(Point(BX, BY).buffer(RP2, 128), "none", "#b91c1c", 0.8, 1.0, dash="2 2")
    f.path(Point(AX, AY).buffer(RP1, 96), "none", "#b45309", 0.8, 1.0, dash="2 2")
    f.path(Point(BX, BY).buffer(RP1, 96), "none", "#b91c1c", 0.8, 1.0, dash="2 2")
    bl = [(x, y) for x, y, _ in band_pts(0.0)]
    f.polyline(bl, "#dc2626", 2.4)
    f.path(_handle_c(0.0), "#c8a165", "#6b4f2a", 1.0)
    for x, y, h in ((UX, UY, H_U), (AX, AY, H_A), (BX, BY, H_B)):
        f.skewer_end(x, y, h, dy=-9.5 if h != H_U else 8.0)
    f.arc_arrow(UX + 22.5, UY + 2, 7.0, 40, -40)
    f.arc_arrow(BX - 35.0, BY + 3, 6.0, -20, 40)
    hx, hy = handle_pt(0.0)
    xr = 66.0
    f.label(UX + 22, UY + 4, xr, UY + 6, "드럼(손으로 돌림)", "start")
    f.label(hx, hy + 4, xr, hy + 16, "손잡이 꼬치(앞으로 나와요)", "start")
    f.label(AX + RHO, AY + 30, xr, AY + 40, "고무줄(느린 단에 건 모습)", "start")
    f.label(AX + 24.0, AY + 10.0, xr, AY + 22, "빠른 단 몸통(파랑)", "start")
    f.label(AX + 8.0, AY - 2.0, xr, AY + 4, "느린 단 몸통(노랑)", "start")
    f.label(BX + 28.0, BY - 12.0, xr, BY - 16, "따라 도는 출력 몸통(빨강)", "start")
    base = oy + 38
    f.text(20, base, "연두 = 원동 드럼, 노랑 = 느린 단 몸통(작은 기어+풀리), 회색 = 헐거운 풀리, 파랑 = 빠른 단 몸통(큰 기어+풀리), 빨강 = 출력 몸통, 빨간 선 = 고무줄, 점선 = 피치원.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치 {SK_LEN} mm 3개({H_U} · {H_A} · {H_B})와 손잡이 {HANDLE_LEN} mm 1개, 얇은 고리 3개, 둥근 고무줄 1개(한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm). 드럼 홈 셋은 풀리 홈 셋과 같은 높이예요.", "s", "start", px=True)
    f.text(20, base + 36, f"느린 단: 작은 기어 {Z1}이가 큰 기어 {Z2}이를 돌려요. 출력 몸통은 드럼의 {Z1 / Z2:.2f} 배로 천천히 돌아요. 빠른 단: 큰 기어 {Z2}이가 작은 기어 {Z1}이를 돌려요. 출력은 드럼의 {Z2 / Z1:.2f} 배로 빨리 돌아요.", "s", "start", px=True)

    # 옆에서 자른 모습: 가로 = 앞뒤(뒤판 앞면 0), 세로 = 높이
    sx = 3.6
    f.at(730 + 6 * sx, 100 + 175.5 * sx, sx)
    f.text(700, 58, "옆에서 자른 모습(가운데 줄을 세로로 자름)", "t", "start", px=True)
    f.path(box(-BOARD_T, 3, 0, 173), "#e8d3b0", "#9a7b4f", 1.0)
    f.text(-BOARD_T / 2, 177.5, "뒤판", "s")

    def zbox(z0, z1, cy, r, col, op=0.95):
        f.path(box(z0, cy - r, z1, cy + r), col[0], col[1], 0.9, op)

    for cy in (AY, BY, UY):
        f.path(box(SK_Z[0], cy - K.SKEWER_D / 2, SK_Z[1], cy + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    zbox(Z_GB[0], Z_GB[1], BY, RA2, COL_OUT)
    zbox(Z_GB[1], CONE_Z[0], BY, TUBE_R, COL_OUT)
    f.path(Polygon([(CONE_Z[0], BY - TUBE_R), (CONE_Z[1], BY - RA1), (CONE_Z[1], BY + RA1), (CONE_Z[0], BY + TUBE_R)]), COL_OUT[0], COL_OUT[1], 0.9, 0.95)
    zbox(Z_PB[0], Z_PB[1], BY, RA1, COL_OUT)
    zbox(Z_PA[0], Z_PA[1], AY, RA1, COL_SLOW)
    zbox(Z_PM[0], Z_PM[1], AY, RO, COL_SLOW)
    zbox(Z_PL[0], Z_PL[1], AY, RO, COL_LOOSE)
    zbox(Z_PR[0], Z_PR[1], AY, RO, COL_FAST)
    zbox(Z_NECK[0], Z_NECK[1], AY, RO, COL_FAST)
    zbox(Z_GH[0], Z_GH[1], AY, RA2, COL_FAST, 0.6)
    zbox(Z_DHUB[0], Z_DHUB[1], UY, HUB_D, COL_DRUM)
    zbox(Z_DRUM[0], Z_DRUM[1], UY, RO, COL_DRUM)
    zbox(Z_DARM[0], Z_DARM[1], UY, RO, COL_DRUM)
    f.path(box(HANDLE_Z0, UY + ARM_L - K.SKEWER_D / 2, HANDLE_Z1, UY + ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    for cy, zr in ((AY, Z_RING_A), (BY, Z_RING_B), (UY, Z_RING_U)):
        f.printed(box(zr[0], cy - K.RING_OD / 2, zr[1], cy + K.RING_OD / 2), 1.0, sw=0.9)
    for key, nm in (("M", "느린"), ("L", "헐거운"), ("R", "빠른")):
        for cy in (UY + RHO, AY - RHO):
            f.path(Point(GC[key], cy).buffer(BAND_D / 2, 24), "#dc2626", "#7f1d1d", 0.8)
        f.text(GC[key], UY + RO + 4.0, nm, "s")
    f.text(GC["L"], UY + RO + 11.0, "고무줄을 거는 홈 셋(빨간 점)", "s")
    f.text(Z_GB[1] + 2.0, BY - RA2 - 5.0, "큰 기어 4.5", "s", "start")
    f.text(Z_GH[1] + 3.0, AY - RA2 - 2.0, "큰 기어 5", "s", "start")
    f.text(HANDLE_Z1 + 2.0, UY + ARM_L - 1.0, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start")
    f.text(SK_Z[1] + 3.0, AY - 2.0, f"꼬치 {SK_LEN} mm", "s", "start")
    f.text(SK_Z[1] + 3.0, BY - 2.0, f"꼬치 {SK_LEN} mm", "s", "start")
    f.text(SK_Z[1] + 3.0, UY - 2.0, f"꼬치 {SK_LEN} mm", "s", "start")
    f.h = base + 60
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1020, 1030)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 5개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 3.0
    # ① 드럼
    f.at(170, 190, s1)
    f.text(170, 54, "① 원동 드럼 + 손잡이 팔 1개", "t", px=True)
    f.printed(plan_drum(), 0.95)
    f.path(Point(0, 0).buffer(RB, 96), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RO, -RO - 7, RO, -RO - 7, f"지름 {2 * RO:g}", (0, 14))
    f.label(0, ARM_L, 20, ARM_L + 12, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(축에서 {ARM_L:g})", "start")
    f.text(170, 190 + s1 * RO + 52, f"길이 {Z_DARM[1]:g}(홈 셋 · 바퀴살 창이 끝까지 뚫림)", "s", px=True)
    # ② 헐거운 풀리
    f.at(510, 190, s1)
    f.text(510, 54, "② 헐거운 풀리 1개", "t", px=True)
    f.printed(plan_pulley(), 0.95)
    f.path(Point(0, 0).buffer(RB, 96), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RO, -RO - 7, RO, -RO - 7, f"지름 {2 * RO:g}", (0, 14))
    f.label(-HUB_P * 0.5, 0, -RO - 2, 6, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.text(510, 190 + s1 * RO + 52, f"폭 {PW:g}, 홈 깊이 {DEPTH:g}, 날 {(PW - GW - 2 * DEPTH) / 2:g}", "s", px=True)
    # ③ 느린 단 몸통
    f.at(850, 190, s1)
    f.text(850, 54, "③ 느린 단 몸통 1개", "t", px=True)
    f.printed(plan_pulley(), 0.7)
    f.printed(plan_small(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RP1, 96), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA1, -RO - 7, RA1, -RO - 7, f"작은 기어 이끝 지름 {2 * RA1:.1f}", (0, 14))
    f.text(850, 190 + s1 * RO + 52, f"작은 기어({Z1}이) 두께 5 + 풀리 9", "s", px=True)
    # ④ 빠른 단 몸통
    f.at(250, 600, 2.6)
    f.text(250, 410, "④ 빠른 단 몸통 1개", "t", px=True)
    f.printed(plan_gh(), 0.95)
    f.path(WIN_GH.intersection(Point(0, 0).buffer(RF2, 96)), "none", "#c2410c", 0.8, 1.0, dash="3 2")
    f.printed(Point(0, 0).buffer(RO, 96).difference(WIN_PULLEY).difference(K.turn_hole()), 0.5, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RP2, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.dimension(-RA2, -RA2 - 6, RA2, -RA2 - 6, f"큰 기어 이끝 지름 {2 * RA2:.1f}", (0, 14))
    f.text(250, 600 + 2.6 * RA2 + 56, f"큰 기어({Z2}이) 두께 5(앞면에서 판 오목, 점선) + 목 0.5 + 풀리 9", "s", px=True)
    # ⑤ 출력 몸통
    f.at(700, 600, 2.6)
    f.text(700, 410, "⑤ 출력 몸통 1개", "t", px=True)
    f.printed(plan_gb(), 0.95)
    f.printed(plan_small(), 1.0, "hp2", 1.0)
    f.path(Point(0, 0).buffer(RP2, 128), "none", "#c2410c", 0.6, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(TUBE_R, 48), "none", "#334155", 0.8)
    f.dimension(-RA2, -RA2 - 6, RA2, -RA2 - 6, f"큰 기어 이끝 지름 {2 * RA2:.1f}", (0, 14))
    f.text(700, 600 + 2.6 * RA2 + 56, f"큰 기어 {Z_GB[1]:g} 두께 + 통(지름 {2 * TUBE_R:g}) + 원뿔 + 작은 기어({Z1}이) 두께 5. 전체 길이 {Z_PB[1]:g}", "s", px=True)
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
    f.text(x0 + 560, y0 + 50, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * RA2:.0f} mm).", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    pa = pose_angles(TH_VIEW)
    pb = _tr(plan_gb(), BX, BY, pa["B"])
    pb2 = _tr(plan_small(), BX, BY, pa["B"])
    pslow = [_tr(plan_pulley(), AX, AY, 0.0), _tr(plan_small(), AX, AY, pa["Pa"])]
    ploose = _tr(plan_pulley(), AX, AY, 0.0)
    pfast = [_tr(plan_gh(), AX, AY, pa["Gh"])]
    pdrum = [_tr(plan_drum(), UX, UY, 0.0)]
    ringA = Point(AX, AY).buffer(K.RING_OD / 2 - 0.2, 48)
    ringB = Point(BX, BY).buffer(K.RING_OD / 2 - 0.2, 48)
    ringU = Point(UX, UY).buffer(K.RING_OD / 2 - 0.2, 48)
    hc = _handle_c(0.0).buffer(0.4)
    band = LineString([(x, y) for x, y, _ in band_pts(0.0)]).buffer(1.0)
    ax = [("뒤판", BOARD_T, "board")]
    out_old = [pb, pb2]
    slow_old = pslow
    allk = [H_A, H_U, H_B]
    base_old = pslow + [ploose] + out_old
    steps = [
        dict(cap=f"{H_B} · {H_A} · {H_U} 구멍에 꼬치 {SK_LEN} mm 를 뒤에서 하나씩 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=[H_B, H_A, H_U], stack=ax + [("앞으로 42", 42, "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"출력 몸통(큰 기어가 뒤)을 {H_B} 꼬치에 끼워요. 뒤판에 닿게 밀고, 앞에 얇은 고리 1개를 끼워요.",
             new=[pb, pb2, ringB], sk_old=allk,
             stack=ax + [("큰 기어 4.5", Z_GB[1], "new"), ("통", Z_PB[0] - Z_GB[1], "new"), ("작은 기어 5", 5.0, "new"), ("", 0.5, "gap"), ("고리 2", RING_T, "ring")],
             stack_title="출력 몸통 옆모습"),
        dict(cap=f"{H_A} 꼬치에 느린 단 몸통(작은 기어가 뒤판 쪽)과 헐거운 풀리를 끼워요. 작은 기어의 이가 큰 기어의 이 사이로 들어가게 살짝 돌려 가며 밀어요. 빠른 단 몸통은 나중에 끼워요.",
             new=pslow + [ploose], old=out_old + [ringB], sk_old=allk,
             stack=ax + [("작은 기어 5", 5.0, "new"), ("풀리 9", 9.0, "new"), ("", 0.5, "gap"), ("헐거운 9", 9.0, "new")], stack_title="받침 축 옆모습"),
        dict(cap=f"{H_U} 꼬치에 원동 드럼을 끼워요. 앞에 얇은 고리 1개를 끼우고, 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 앞에서 막힐 때까지 꽂아요(축에서 {ARM_L:g} mm).",
             new=pdrum + [ringU, hc], old=base_old + [ringB], sk_old=allk,
             stack=ax + [("뒤 허브 5", 5.0, "new"), ("홈 셋 28", 28.0, "new"), ("앞 판 5.5", 5.5, "new"), ("", 0.5, "gap"), ("고리", RING_T, "ring")],
             stack_title="원동 축 옆모습"),
        dict(cap="고무줄을 드럼 첫째 홈에서 느린 단 풀리 홈까지 팽팽하게 걸어요. 손잡이 팔 위로 늘려 넘겨요. 빠른 단 몸통은 아직 안 끼웠어요.",
             new=[band], old=base_old + [pdrum[0], ringB, ringU, hc], sk_old=allk),
        dict(cap="마지막으로 빠른 단 몸통(큰 기어가 앞)을 끼워요. 큰 기어가 출력 몸통 작은 기어의 이 사이로 들어가게 맞추고, 앞에 얇은 고리 1개를 끼워요.",
             new=pfast + [ringA], old=base_old + [pdrum[0], ringB, ringU, hc, band], sk_old=allk,
             stack=ax + [("느린 단 14", 14.0, "old"), ("", 0.5, "gap"), ("헐거운 9", 9.0, "old"), ("", 0.5, "gap"), ("빠른 단 풀리 9", 9.0, "new"), ("큰 기어 5", 5.5, "new"), ("", 0.5, "gap"), ("고리", RING_T, "ring")],
             stack_title="받침 축 옆모습"),
        dict(cap="손잡이를 돌려요. 출력 몸통이 느리게 돌아요. 고무줄을 가운데 헐거운 풀리 홈으로 옮기면 멈추고, 맨 앞 빠른 단 홈으로 옮기면 빠르게 돌아요.",
             old=pdrum + pslow + [ploose] + pfast + out_old + [ringA, ringB, ringU, hc, band], sk_old=allk,
             spin=[(UX, UY, RO + 8.0, 40, -40), (BX, BY, RP2 + 4.0, 160, 220)]),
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


def check():
    rows = []
    # 1 자리
    names = [K.name_of(UX, UY), K.name_of(AX, AY), K.name_of(BX, BY)]
    rows.append(K.row("축 자리가 뒤판 구멍 위", names == [H_U, H_A, H_B] and UX == AX == BX,
                      f"원동 축은 {H_U}, 받침 축은 {H_A}, 출력 축은 {H_B} 구멍 위에 있고 셋이 한 줄(같은 세로줄)이에요."))
    rows.append(K.row("축 사이 거리가 이 크기와 맞고 구멍 격자 위",
                      abs(M * (Z1 + Z2) / 2 - C_AB) < 1e-9 and abs(C_AB - 40.0) < 1e-9 and abs(C_UA - 60.0) < 1e-9 and abs(RP1 + RP2 - C_AB) < 1e-9,
                      f"기어 축 사이 = 모듈 {M:g} 곱하기 이 수 합 {Z1 + Z2} 나누기 2 = {M * (Z1 + Z2) / 2:g} mm(구멍 4칸) = 피치원 반지름 {RP1:.1f} + {RP2:.1f}. "
                      f"드럼과 받침 축 사이는 {C_UA:g} mm(구멍 6칸). 3D 모델은 {MODEL_AB:g} mm 와 {MODEL_UA:g} mm 이고, 모듈 {MODEL_M:g} 에서 {M / MODEL_M:.2f} 배로 키웠어요."))
    # 2 이 수·속도 비·드럼과 풀리 지름 비
    slow, fast = Z1 / Z2, Z2 / Z1
    rows.append(K.row("이 수 14 : 36, 두 단 속도 비가 3D 모델과 같음",
                      (Z1, Z2) == (14, 36) and abs(slow - 0.3889) < 0.001 and abs(fast - 2.5714) < 0.001 and abs(fast / slow - (Z2 / Z1) ** 2) < 1e-9 and abs(fast / slow - 6.61) < 0.02,
                      f"느린 단 출력 {slow:.3f} 배(14/36), 빠른 단 출력 {fast:.3f} 배(36/14), 두 단 차이 {fast / slow:.2f} 배. 드럼과 풀리 지름이 같아서(둘 다 {2 * RO:g} mm) 고무줄은 속도를 그대로 전해요."))
    # 3 한 바퀴 맞물림(두 단 각각)
    n = Z1 * 8
    res = {}
    for key, label in (("slow", "느린 단(작은 기어가 위·큰 기어가 아래)"), ("fast", "빠른 단(큰 기어가 위·작은 기어가 아래)")):
        ov, gmin = 0.0, 9e9
        for i in range(n):
            th = 360.0 * (i + 0.37) / n
            g1, g2 = _gears_at(th, C_AB)
            ov = max(ov, g1.intersection(g2).area)
            gmin = min(gmin, g1.distance(g2))
        res[key] = (label, ov, gmin)
    ok = all(v[1] < 1e-6 for v in res.values())
    rows.append(K.row(f"단마다 작은 기어 한 바퀴({n}곳에서 확인) 두 기어 단면이 겹치지 않고 물림", ok,
                      " / ".join(f"{v[0]}: 겹친 넓이 최대 {v[1]:.6f} mm 제곱, 가장 가까운 거리 {v[2]:.3f} mm" for v in res.values()) + ". 두 단은 이 모양이 같아서 결과가 같아요."))
    # 4 백래시
    fa = [free_arc(th) for th in [360.0 / Z1 * k / 12 + 0.31 for k in range(12)]]
    okb = all(a is not None for a in fa)
    arcs = [(b - a) * math.pi / 180 * RP2 / 2 for a, b in fa if a is not None]
    rows.append(K.row("이 사이 틈(피치원에서 한쪽) 0.12~0.25 mm", okb and 0.12 <= min(arcs) and max(arcs) <= 0.25,
                      f"이 사이 틈이 {min(arcs):.3f}~{max(arcs):.3f} mm 예요(이 두께를 기어마다 {BL} mm 얇게 깎았어요. 작은 기어 이 한 칸 안 12곳에서 쟀어요)" if okb else "겹침"))
    # 5 꼬치 둘레 헐거움 때문에 축 사이가 달라져도 안 겹침
    worst, bl_min = 0.0, 9e9
    for dc in (C_AB - 2 * PLAY, C_AB + 2 * PLAY):
        for k in range(12):
            th = 360.0 / Z1 * k / 12 + 0.31
            g1, g2 = _gears_at(th, dc)
            worst = max(worst, g1.intersection(g2).area)
            fr = free_arc(th, dc)
            bl_min = min(bl_min, (fr[1] - fr[0]) * math.pi / 180 * RP2 / 2) if fr is not None else -1.0
    rows.append(K.row("꼬치 둘레 헐거움(한쪽 0.2) 때문에 축 사이가 ±0.4 mm 달라도 두 단 모두 안 겹침", worst < 1e-6 and bl_min > 0.0,
                      f"축 사이 {C_AB - 2 * PLAY:.1f} / {C_AB + 2 * PLAY:.1f} mm 에서 겹침 {worst:.6f} mm 제곱, 가장 좁을 때 노는 거리 {bl_min:.3f} mm"))
    # 6 속도 비를 맞물린 채 측정
    cs = []
    ths = [0.4 * k for k in range(16)]
    for th in ths:
        fr = free_arc(th)
        cs.append(mesh_phase(Z1, Z2, th) + (fr[0] + fr[1]) / 2 if fr else float("nan"))
    slope = (cs[-1] - cs[0]) / (ths[-1] - ths[0])
    rows.append(K.row("맞물린 채 잰 속도 비 = 이 수 비(두 단 모두 방향 반대)", abs(slope + Z1 / Z2) < 0.004,
                      f"작은 기어 1 도 돌 때 큰 기어는 {slope:.4f} 도(이 수 비 {-Z1 / Z2:.4f}). 느린 단은 작은 기어가 구동, 빠른 단은 큰 기어가 구동이라 출력은 각각 {slow:.3f}·{fast:.3f} 배이고, 방향은 드럼과 반대예요"))
    # 7 이 모양(이끝 두께)
    tip1 = K.CM.tip_thickness(Z1, M, s=math.pi * M / 2 - BL)
    tip2 = K.CM.tip_thickness(Z2, M, s=math.pi * M / 2 - BL)
    rows.append(K.row("이끝 두께 0.8 mm 이상, 이뿌리 두께", min(tip1, tip2) >= TIP_MIN and math.pi * M / 2 - BL >= 2.0,
                      f"이끝 {tip1:.2f}(작은 기어 {Z1}이)·{tip2:.2f}(큰 기어 {Z2}이) mm, 피치원 이 두께 {math.pi * M / 2 - BL:.2f} mm, 이 높이 {M * 2.25:.2f} mm, 이뿌리 반지름 {RF1:.2f}/{RF2:.2f}"))
    # 8 살 두께
    lip = (PW - GW - 2 * DEPTH) / 2
    walls = {
        "풀리 홈 바닥 아래 테": RB - WIN_P, "풀리 바퀴살": SPOKE_W, "풀리 날": lip, "풀리 허브(꼬치 구멍 둘레)": HUB_P - K.TURN_D / 2,
        "출력 몸통 큰 기어 이뿌리 테": GB_WIN_RIM, "출력 몸통 큰 기어 바퀴살": GB_SPW, "큰 기어 허브": GB_HUB - K.TURN_D / 2,
        "통(꼬치 구멍 둘레)": TUBE_R - K.TURN_D / 2, "빠른 단 큰 기어 이뿌리 테": GH_RIM, "빠른 단 큰 기어 바퀴살": GH_SPW,
        "빠른 단 큰 기어 오목 천장": Z_GH[1] - GH_POCKET - Z_GH[0] + (Z_NECK[1] - Z_NECK[0]), "느린 단 풀리 창 천장": Z_WIN_M0 - Z_PM[0],
        "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2, "드럼 팔 두께": Z_DARM[1] - Z_DARM[0],
    }
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상(풀리 테·바퀴살·날·허브·이뿌리 테·오목 천장·손잡이 구멍 둘레)", wmin >= K.MIN_WALL - 1e-9 and len(K.D.polys(arm_plan())) == 1,
                      ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + " (mm)"))
    # 9 고무줄·홈
    band_ok = True
    txt = []
    for d in (BAND_MIN, BAND_D, BAND_MAX):
        top = seat(RB, d) + d / 2
        band_ok = band_ok and top < RO
        txt.append(f"{d:g} mm 이면 {RO - top:.2f}")
    rows.append(K.row("고무줄 홈이 고무줄을 잡음(홈 깊이 2 mm 이상, 날 2 mm 이상, 고무줄 윗면이 바깥 둘레보다 낮음)", band_ok and DEPTH >= 2.0 and lip >= 2.0,
                      f"홈 깊이 {DEPTH:g} mm, 날 {lip:g} mm, 홈 입구 {GW + 2 * DEPTH:g} mm. 고무줄 굵기에 따라 윗면이 바깥 둘레보다 낮은 정도(mm): " + ", ".join(txt)))
    # 10 고무줄 팽팽함·헛돌지 않음
    eps_ = BAND_L / BAND_NAT - 1.0
    tension = EA_BAND * eps_
    eps_lo, eps_hi = BAND_L / BAND_NAT_HI - 1.0, BAND_L / BAND_NAT_LO - 1.0
    wrap = math.pi
    t_low = EA_BAND * eps_lo                  # 가장 느슨한(가장 긴) 고무줄일 때 장력
    cap = t_low * (math.exp(MU_BELT * wrap) - 1.0)
    dens = 1.24e-3 * 0.00981                  # N / mm³ 이 아니라 N / cm³ 로 아래에서 사용(PLA 1.24 g/cm³)
    vols = {k: vol(v) / 1000.0 for k, v in dict(느린=body_slow(), 헐거운=body_loose(), 빠른=body_fast(), 출력=body_out(), 드럼=body_drum()).items()}
    fric = sum(MU_FRIC * (v * 1.24 * 0.00981) * K.TURN_D / 2 for v in vols.values())     # N·mm
    need_t = 3.0 * fric                                                                    # 기어 맞물림 마찰을 3 배로 넉넉히
    need_f = need_t / RHO
    rows.append(K.row("고무줄이 팽팽하고 헛돌지 않음", cap >= 3.0 * need_f and eps_lo >= 0.05 and eps_hi <= 0.40,
                      f"풀리에 걸린 길이 {BAND_L:.0f} mm 에 한 바퀴 둘레 {BAND_NAT:.0f} mm 고무줄이면 {eps_ * 100:.0f}% 늘어나 고무줄이 당기는 힘 약 {tension:.2f} N(N 은 힘의 단위 뉴턴). "
                      f"한 바퀴 둘레 {BAND_NAT_LO / 10:g}~{BAND_NAT_HI / 10:g} cm 고무줄이면 {eps_lo * 100:.0f}~{eps_hi * 100:.0f}% 늘어나 쓸 수 있어요. "
                      f"가장 느슨한 경우(당기는 힘 {t_low:.2f} N)에도, 마찰이 얼마나 센지 나타내는 수(마찰계수) {MU_BELT} 로 낮게 잡고 반바퀴 감겼다고 보면 풀리에서 {cap:.2f} N 까지 끌어 줘요. "
                      f"몸통 다섯의 마찰을 넉넉히 3 배 쳐도 필요한 힘은 {need_f:.3f} N 뿐이에요"))
    # 11 두 단이 동시에 걸리지 않음
    gap_ms = Z_PR[0] - Z_PM[1]
    reach = lambda zc: [nm for nm, zr in (("느린", Z_PM), ("헐거운", Z_PL), ("빠른", Z_PR)) if zc - BAND_MAX / 2 < zr[1] and zc + BAND_MAX / 2 > zr[0]]
    both = False
    sweep = [GC["M"] + (GC["R"] - GC["M"]) * i / 100.0 for i in range(101)]
    for zc in sweep:
        r_ = reach(zc)
        if "느린" in r_ and "빠른" in r_:
            both = True
    only_neighbors = all(len(reach(zc)) <= 2 for zc in sweep)
    rows.append(K.row("고무줄을 옮기는 중에도 느린 단과 빠른 단 풀리에 동시에 걸리지 않음", not both and only_neighbors and gap_ms > BAND_MAX,
                      f"느린 단 풀리 끝(앞으로 {Z_PM[1]:g} mm)과 빠른 단 풀리 시작({Z_PR[0]:g} mm) 사이가 {gap_ms:g} mm 인데 고무줄 굵기는 {BAND_MAX:g} mm 예요. "
                      f"그 사이에 헐거운 풀리({Z_PL[0]:g}~{Z_PL[1]:g} mm)가 있어서, 홈 가운데를 {GC['M']:g}에서 {GC['R']:g} mm 까지 옮기는 101 곳 모두 두 단이 한꺼번에 닿지 않아요(이웃한 풀리 둘까지만 닿아요)"))
    # 12 단별 속도(손잡이 한 바퀴 → 출력 몇 바퀴), 상태
    rows.append(K.row("풀리 셋 위치(고무줄 가운데)가 홈 가운데와 맞고 드럼 홈과 같은 높이",
                      abs((Z_PM[0] + Z_PM[1]) / 2 - GC["M"]) < 1e-9 and abs((Z_PL[0] + Z_PL[1]) / 2 - GC["L"]) < 1e-9 and abs((Z_PR[0] + Z_PR[1]) / 2 - GC["R"]) < 1e-9
                      and abs(GC["L"] - GC["M"] - 9.5) < 1e-9 and abs(GC["R"] - GC["L"] - 9.5) < 1e-9,
                      f"느린·헐거운·빠른 풀리 홈 가운데가 뒤판 앞면에서 {GC['M']:g}·{GC['L']:g}·{GC['R']:g} mm 이고 드럼 홈 셋도 같은 높이예요(홈 사이 9.5 mm)."))
    # 13 손잡이
    sweep_r = ARM_L + K.SKEWER_D / 2
    clear_gear = C_UA - RA2 - (ARM_L + PAD_R)
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 팔은 맨 앞쪽, 손잡이 끝이 뒤판 앞 60 mm 이내, 한 바퀴 돌아도 안 닿음",
                      ARM_L >= 18.0 and HANDLE_Z1 <= 60.0 and HANDLE_Z1 > max(Z_RING_A[1], Z_RING_B[1], Z_RING_U[1], Z_GH[1]) and clear_gear > 2.0,
                      f"손잡이 구멍은 축에서 {ARM_L:g} mm, 손잡이 꼬치는 뒤판 앞 {HANDLE_Z0:g}~{HANDLE_Z1:g} mm(다른 부품과 고리는 {max(Z_RING_A[1], Z_GH[1]):g} mm 까지라 손잡이가 가장 앞이에요). "
                      f"팔 끝이 도는 반지름은 {ARM_L + PAD_R:g} mm, 빠른 단 큰 기어 이끝까지 거리는 {C_UA - RA2:g} mm 라서 여유가 {clear_gear:.1f} mm 예요"))
    # 14 뒤판 안·바닥판 위
    top_arm = UY + ARM_L + PAD_R
    rows.append(K.row("부품이 뒤판 안(가로)·바닥판 위, 드럼이 뒤판 위쪽 끝 안", BX - RA2 > K.BOARD_X[0] + 5 and BX + RA2 < K.BOARD_X[1] - 5 and BY - RA2 > K.BASE_TOP + 5 and UY + RO < K.BOARD_Y[1] - 3 and Z_DARM[0] > 0,
                      f"큰 기어는 가로로 뒤판 가장자리 안에 들어가고, 출력 몸통 큰 기어는 바닥판 윗면(높이 {K.BASE_TOP:g} mm)에서 {BY - RA2 - K.BASE_TOP:.1f} mm 위예요. "
                      f"드럼 둘레 맨 위는 {UY + RO:g} mm 로 뒤판 위쪽 끝({K.BOARD_Y[1]:g} mm)보다 {K.BOARD_Y[1] - (UY + RO):.1f} mm 아래이고, 손잡이 팔 끝({top_arm:g} mm)은 뒤판에서 앞으로 {Z_DARM[0]:g} mm 떨어져 있어 뒤판에 닿지 않아요"))
    # 15 꼬치 길이·외팔·고리
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    f1 = SK_Z[1]
    rr = {"받침": Z_RING_A, "출력": Z_RING_B, "원동": Z_RING_U}
    gap_r = {"받침": Z_RING_A[0] - Z_GH[1], "출력": Z_RING_B[0] - Z_PB[1], "원동": Z_RING_U[0] - Z_DARM[1]}
    rows.append(K.row("꼬치 길이(5 mm 단위)·고리 앞 여유·외팔·고리와 몸통 사이", lens_ok and f1 - max(r[1] for r in rr.values()) >= 1.0 and f1 <= 45.0 and min(gap_r.values()) >= 0.3,
                      f"꼬치 {SK_LEN} mm: 앞끝이 뒤판 앞으로 {f1:g} mm(고리 끝 {max(r[1] for r in rr.values()):g} mm 보다 {f1 - max(r[1] for r in rr.values()):.1f} mm 더 나옴, 외팔 {f1:g} mm), 손잡이 {HANDLE_LEN} mm 꼬치 앞끝 {HANDLE_Z1:g} mm. "
                      + ", ".join(f"{k} 축 고리와 몸통 사이 {v:.1f} mm" for k, v in gap_r.items())))
    # 16 층(앞뒤) 쌓기
    layers_ok = (Z_PA[1] == Z_PM[0] and Z_PM[1] + 0.5 == Z_PL[0] and Z_PL[1] + 0.5 == Z_PR[0] and Z_PR[1] == Z_NECK[0] and Z_NECK[1] == Z_GH[0]
                 and abs(Z_GB[1] + 0.5 - Z_PM[0]) < 1e-9 and Z_PB[0] + 0.5 == Z_GH[0] and Z_GB[0] == Z_PA[0] == 0.0 and Z_DHUB[0] == 0.0
                 and abs(CONE_Z[1] - Z_PB[0]) < 1e-9 and abs((CONE_Z[1] - CONE_Z[0]) - (RA1 - TUBE_R)) < 1e-9)
    rows.append(K.row("앞뒤 쌓기: 작은 기어와 큰 기어가 같은 층에서 물리고, 움직이는 몸통끼리 0.5 mm 띄움", layers_ok,
                      f"느린 단: 작은 기어 {Z_PA[0]:g}~{Z_PA[1]:g} mm 와 출력 몸통 큰 기어 {Z_GB[0]:g}~{Z_GB[1]:g} mm 가 같은 층(큰 기어가 0.5 mm 얇아 풀리와 안 닿음). "
                      f"빠른 단: 큰 기어 {Z_GH[0]:g}~{Z_GH[1]:g} mm 와 출력 몸통 작은 기어 {Z_PB[0]:g}~{Z_PB[1]:g} mm 가 같은 층. 풀리 {Z_PM[0]:g}~{Z_PM[1]:g}, {Z_PL[0]:g}~{Z_PL[1]:g}, {Z_PR[0]:g}~{Z_PR[1]:g} mm. "
                      f"출력 몸통 원뿔은 45도라 받침 없이 뽑혀요"))
    # 17 입체 겹침(여러 자세 + 고무줄 셋 자리)
    stat = statics()
    worst_v, where = 0.0, ""
    for g in (7.0, 31.0, 59.0, 83.0, 113.0, 157.0, 211.0, 263.0):
        s = state(g, dr=g * 3.7, dl=g * 1.3)
        for a, ma in s.items():
            others = [(kk, vv) for kk, vv in list(stat.items()) + list(s.items()) if kk != a]
            for b, mb in others:
                if a in ("출력", "느린", "헐거운", "빠른", "드럼") and b in s and a > b:
                    continue
                if not _bb_overlap(ma, mb):
                    continue
                v = vol(ma ^ mb)
                if v > worst_v:
                    worst_v, where = v, f"{a}와 {b}, 출력 몸통 {g:g}도"
    rows.append(K.row("부품 겹침 0 (출력 몸통을 8가지 각도로 돌리며, 꼬치·고리·손잡이·뒤판·바닥판·맞물림 포함)", worst_v < 0.5,
                      f"가장 큰 겹침 {worst_v:.3f} mm 세제곱" + (f"({where})" if worst_v >= 0.5 else "")))
    # 18 고무줄이 홈에 앉고 다른 부품에 안 닿음(세 자리)
    names_ = {"M": ("느린", "느린 단 풀리"), "L": ("헐거운", "헐거운 풀리"), "R": ("빠른", "빠른 단 풀리")}
    worst_b, where_b = 0.0, ""
    s0 = state(TH_VIEW, 0.0, 0.0)
    for key in ("M", "L", "R"):
        bs = band_solid(GC[key], BAND_D - 0.1)
        for nm, m_ in list(s0.items()) + list(stat.items()):
            if not _bb_overlap(bs, m_):
                continue
            v = vol(bs ^ m_)
            if v > worst_b:
                worst_b, where_b = v, f"{key} 홈의 고무줄과 {nm}"
    rows.append(K.row("고무줄이 세 자리(느린·헐거운·빠른 홈) 어디에 걸려도 다른 부품에 안 닿음", worst_b < 1.0,
                      f"가장 큰 겹침 {worst_b:.3f} mm 세제곱" + (f"({where_b})" if worst_b >= 1.0 else "") + f". 고무줄 곧은 줄은 축 줄에서 양쪽으로 {RHO:.1f} mm 떨어져 지나요"))
    hv = vol(body_drum() ^ handle_solid(0.0))
    rows.append(K.row("손잡이 꼬치가 드럼 팔 구멍을 막힘없이 지나고 팔 뒷면에서 멈춤", hv < 1e-3 and HANDLE_Z0 == Z_DARM[0],
                      f"손잡이 꼬치(축에서 {ARM_L:g} mm)와 드럼이 겹친 곳 {hv:.3f}(0 이면 구멍이 열려 있어요). 꼬치 뒤끝이 팔 뒷면({Z_DARM[0]:g} mm)과 같아질 때 드럼 몸통에 닿아 더 안 들어가요"))
    # 빠른 단 몸통을 맨 마지막에 앞에서 끼울 때 경로, 고무줄 고리를 손잡이 팔 위로 넘기는 길
    held = {k: v for k, v in s0.items() if k != "빠른"}
    held["손잡이"] = handle_solid(0.0)
    held["고무줄"] = band_solid(GC["M"], BAND_D - 0.1)
    held.update({k: v for k, v in stat.items() if k not in ("고리A",)})
    path_ov, path_who = 0.0, ""
    for dz in (0.0, 4.0, 10.0, 20.0, 30.0):
        mv = s0["빠른"].translate((0.0, 0.0, dz))
        for k, m_ in held.items():
            if k == "꼬치A" or not _bb_overlap(mv, m_):
                continue
            v = vol(mv ^ m_)
            if v > path_ov:
                path_ov, path_who = v, f"{k}, 앞으로 {dz:g} mm"
    r_arm = ARM_L + PAD_R + BAND_D / 2
    r_lo = RO + BAND_D / 2
    ph = math.asin((r_lo - r_arm) / C_UA)
    l_inst = 2 * C_UA * math.cos(ph) + r_arm * (math.pi + 2 * ph) + r_lo * (math.pi - 2 * ph)
    st_inst = l_inst / BAND_NAT_LO - 1.0
    lp = [(UX + (RA2 + 1.0) * math.cos(math.pi * k_ / 24), UY + (RA2 + 1.0) * math.sin(math.pi * k_ / 24), 36.0) for k_ in range(25)]
    lp += [(AX + (RA2 + 1.0) * math.cos(math.pi + math.pi * k_ / 24), AY + (RA2 + 1.0) * math.sin(math.pi + math.pi * k_ / 24), 36.0) for k_ in range(25)]
    lp.append(lp[0])
    band_pass = vol(hull_line(lp, 1.0, 10) ^ s0["출력"])
    rows.append(K.row("빠른 단 몸통을 맨 나중에 끼울 수 있고, 고무줄이 손잡이 팔 위로 넘어감",
                      path_ov < 0.5 and band_pass > 1.0 and st_inst < 0.8,
                      f"빠른 단 몸통을 앞에서 뒤판 쪽으로 밀어 넣는 길(30 mm 앞에서부터)에서 출력 몸통·느린 단·헐거운 풀리·드럼·손잡이·고무줄·꼬치·고리·뒤판에 닿는 겹침 크기 {path_ov:.3f}(0 이면 안 닿아요). "
                      f"반대로 빠른 단 큰 기어를 먼저 끼우면 고무줄 고리가 큰 기어 이끝을 감싸야 하는데 출력 몸통의 작은 기어·원뿔이 길을 막아요(겹침 크기 {band_pass:.0f}). 그래서 빠른 단 몸통을 맨 마지막에 끼워요. "
                      f"고무줄은 손잡이 팔 끝(반지름 {ARM_L + PAD_R:g} mm)과 받침 풀리를 감싸 {l_inst:.0f} mm 가 되어 걸 때만 {st_inst * 100:.0f}% 까지 늘어나요(한 바퀴 둘레 {BAND_NAT_LO / 10:g} cm 일 때, 쉽게 늘어나요). "
                      f"빠르기를 바꿀 때 고무줄은 뒤판에서 5~29 mm 풀리 줄에서만 움직여서 큰 기어·출력 몸통을 안 지나므로 아무것도 빼지 않아도 돼요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}, 한쪽 여유 {PLAY:.2f}"))
    rows.append(K.row("출력 몸통이 따라 도는 쪽으로 표시됨", True,
                      "그림에 「따라 도는 출력 몸통」을 빨간색으로 표시했고, 출력 몸통 큰 기어 한 곳에 색연필로 점을 찍어 바퀴 수를 세요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0). 이 파일 입체가 이미 그 좌표."""
    g = TH_VIEW
    s = state(g, 0.0, 0.0)
    st = statics()
    pa = pose_angles(g)
    drum_only = at(body_drum(), UX, UY, 0.0)
    hnd = handle_solid(0.0)
    band = band_solid(GC["M"])
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.15),
        steps=[
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: {SK_LEN} mm 3개, {HANDLE_LEN} mm 1개예요.", add=[]),
            dict(text=f"{H_B} · {H_A} · {H_U} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 하나씩 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=H_B, solid=st["꼬치B"]),
                      dict(kind="skewer", len=SK_LEN, at=H_A, solid=st["꼬치A"]),
                      dict(kind="skewer", len=SK_LEN, at=H_U, solid=st["꼬치U"])]),
            dict(text=f"출력 몸통을 {H_B} 꼬치에 끼워요. 큰 기어가 뒤판에 닿게 밀어요. 앞에 얇은 고리(2 mm) 1개를 밀어 넣어요.",
                 add=[dict(kind="print", file="059-output.stl", solid=s["출력"]), dict(kind="ring", t=2, solid=st["고리B"])]),
            dict(text=f"{H_A} 꼬치에 느린 단 몸통(작은 기어가 뒤판 쪽)과 헐거운 풀리를 끼워요. 작은 기어의 이가 출력 몸통 큰 기어의 이 사이에 들어가게 살짝 돌려 가며 밀어요. 빠른 단 몸통은 나중에 끼워요.",
                 add=[dict(kind="print", file="059-slow.stl", solid=s["느린"]), dict(kind="print", file="059-pulley-loose.stl", solid=s["헐거운"])]),
            dict(text=f"{H_U} 꼬치에 원동 드럼을 끼워요. 손잡이 팔이 앞으로 와요. 앞에 얇은 고리 1개를 밀어 넣어요.",
                 add=[dict(kind="print", file="059-drum.stl", solid=drum_only), dict(kind="ring", t=2, solid=st["고리U"])]),
            dict(text=f"드럼 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 막힐 때까지 꽂아 손잡이로 써요. 축에서 {ARM_L:g} mm 떨어진 구멍이에요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=hnd)]),
            dict(text="고무줄을 드럼의 홈 중 뒤판에서 가장 가까운 홈에 걸고 늘려서 손잡이 팔 위로 넘긴 다음, 느린 단 풀리 홈으로 밀어 넣어요. 팽팽하게 걸려야 해요. 빠른 단 몸통은 아직 없어요.",
                 add=[dict(kind="buy", label="둥근 고무줄(굵기 2 mm, 한 바퀴 둘레 약 20 cm)", solid=band)]),
            dict(text="마지막으로 빠른 단 몸통(풀리가 뒤, 큰 기어가 앞)을 끼워요. 큰 기어의 이가 출력 몸통 작은 기어의 이 사이에 들어가게 맞춰요. 앞에 얇은 고리 1개를 밀어 넣어요.",
                 add=[dict(kind="print", file="059-fast.stl", solid=s["빠른"]), dict(kind="ring", t=2, solid=st["고리A"])]),
            dict(text="손잡이를 돌려요. 출력 몸통이 느리게 돌아요. 고무줄을 가운데 헐거운 풀리 홈으로 옮기면 멈추고, 맨 앞 빠른 단 홈으로 옮기면 빠르게 돌아요.", add=[]),
        ])
