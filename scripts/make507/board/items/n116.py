# 116 크랭크 대신 쓰는 이중 랙(구멍판 방식) — 이중 랙이 달린 틀을 손으로 좌우로 밀고 당기면,
#   틀 창 속의 두 피니언이 번갈아 래칫과 폴로 출력 축을 한 방향(시계 방향)으로만 돌려요.
# 3D 모델 src/mm507/models/m116.ts, 키트 src/mm507/kit/k116.ts(K116·state116·loosePinion116·ratchet116·doubleRackFrame116),
# 설계표 docs/mm507-sheets/116.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원본과 같은 것(래칫 방식 — 틀은 위아래로 옮겨 가지 않아요):
#   · 두 랙은 서로 다른 층: 윗랙(아래를 향한 이)은 앞 층, 아랫랙(위를 향한 이)은 뒤 층. 두 랙은 늘 제 피니언과 물려 있어요.
#   · 피니언 둘(이 12개, 모듈 2.5 = 모델 0.05)은 출력 축 위에서 헐겁게 돌고, 피니언마다 폴이 달려 제 바깥쪽 래칫(이 8개, 축에 고정)에 걸려요.
#     두 폴·래칫은 정면에서 보아 같은 방향(둘 다 시계 방향으로 밂). 원본에도 축을 붙잡는 멈춤 폴은 없어요.
#   · 틀이 오른쪽으로 가면 윗랙이 앞 피니언을 시계 방향으로 돌려 축을 밀고, 왼쪽으로 가면 아랫랙이 뒤 피니언을 시계 방향으로 돌려 축을 밀어요.
# 출력으로 바꾼 곳(자세히는 GUIDE.simplify):
#   · 피니언 = 피니언 + 폴 층(휘는 팔 + 폴 끝) 한 몸. 폴 층을 바닥에 놓고 뽑고, 폴 층 위로 뜨는 피니언 밑면은 48° 비탈 천장으로 파서 서포트가 없어요.
#     쉬는 자세에서 휘는 팔은 휘지 않아요(폴 끝이 이골 위 0.1 mm 에 떠 있음). 앞 피니언(두꺼움)과 뒤 피니언(얇음)은 두께로 구별해요.
#   · 래칫 들머리(피니언이 들어오는 쪽 끝)를 비스듬히 깎아, 끼울 때 폴 끝이 저절로 들려요(손톱으로 들 일이 없음).
#   · 틀 = 한 몸. 뒤 층(아랫랙)을 바닥에 놓고 뽑고, 앞 층 윗랙이 뒤 창 위로 뜨는 곳은 48° 비탈로 받쳐요.
#     양쪽 막대의 긴 구멍이 꼬치 둘(D8·R8)에 끼워져 미끄러지고, 긴 구멍 끝이 꼬치에 닿아 행정 끝을 정해요.
#   · 브레이크 판은 같은 꼬치 둘에 꽂고(틀 막대가 앞에서 막아 줘 고리가 필요 없음), 휘는 팔 둘이 출력 몸통의 컵 테두리를 눌러요.
#   · 앞 부품은 K8 꼬치 끝에 꼭 끼우는 넓은 멈춤판(반지름 20)이 막아요. (앞서 쓴 멈춤 고리는 바깥 지름 10.0 이라 앞 부품의 육각 구멍(마주 보는 면 사이 10.4)을 그대로 지나갔어요.
#     구멍만 좁혀 고리에 걸면 바늘 끝을 10 N 으로 당길 때 기우는 몫까지 고리가 20 N 넘게 받아 꼬치에 낀 마찰 한계 13.6 N 을 넘고, 넓은 멈춤판은 그 힘이 13.6 N 아래예요.)
import io
import math
import random
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 116
NAME = "크랭크 대신 쓰는 이중 랙"
MODEL = "m116"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K116, × 50 mm) ═════════════════
M_CY = 1.75 * K.UNIT                    # 축 높이 87.5
M_RP = 0.30 * K.UNIT                    # 피니언 피치 반지름 15
M_A = (0.30 * math.pi / 4) * K.UNIT     # 반 행정 11.78(한 행정 피니언 90°)
M_ROUT, M_RROOT = 0.15 * K.UNIT, 0.105 * K.UNIT     # 래칫 이끝 7.5·이골 5.25
M_SHAFT_R = 0.07 * K.UNIT               # 축 반지름 3.5
M_RACK_T = 9
M_N_R = 8

# ═════════════════ 자리 ═════════════════
AX_H = "K8"
AX = K.hole(AX_H)                       # (0, 90) 출력 축
GUIDE_H = ("D8", "R8")                  # 틀 막대의 긴 구멍이 끼워지는 안내 꼬치(브레이크 판도 여기에)
GUIDE_P = [K.hole(h) for h in GUIDE_H]
GX = GUIDE_P[1][0] - AX[0]              # 70

# ═════════════════ 기어(모델 그대로: 이 12개, 모듈 2.5, 랙 이 9개) ═════════════════
Z_PIN = 12
MOD = 2.5
RP = Z_PIN * MOD / 2                    # 15
RA = RP + MOD                           # 17.5 이끝
RF = RP - 1.25 * MOD                    # 11.875 이뿌리
BL = 0.15
RACK_N = 9
PR = math.pi * MOD                      # 랙 이 간격 7.854
CX = 0.60                               # 랙 피치선을 피니언에서 더 띄운 거리(꼬치·굴대·안내 놀음 몫)
RACK_BL = 0.10
Y_RT = RP + CX                          # 축에서 랙 피치선까지 15.6

# ═════════════════ 래칫·폴 ═════════════════
N_R = 8
PITCH = 360.0 / N_R                     # 45°
R_RT, R_RR = 13.2, 11.2                 # 래칫 이끝·이골 반지름
R_RIN = 8.9                             # 래칫 고리 안 반지름
LAND = 1.0
HUB_RI = 6.2                            # 피니언 굴대 구멍(관 반지름 6 + 0.2)
TUBE_R = 6.0
HUB_RO = 8.5                            # 폴 층의 허브 고리 바깥
PL_RI, PL_RO = 14.2, 18.2               # 폴 층 고리
ARM_T = 1.35                            # 휨 팔 두께(1.2 의 1.1배 넘게)
ARM_GAP = 0.6
ARM_R = PL_RO + ARM_GAP + ARM_T / 2
ARM_SPAN = 250.0
FIN_W = 3.0
FIN_REST = 0.1                          # 쉬는 자세(팔이 휘지 않음)에서 폴 끝이 이골 위로 뜬 틈
ABUT_GAP = 0.3
FREE_GAP = 1.6
SLOT_T = (-FIN_W / 2 - ABUT_GAP, FIN_W / 2 + FREE_GAP)    # 폴 끝 홈의 가로 범위(폴 끝 가운데 기준)
E_PLA = 3500.0
RHO_PLA = 1.24e-3
FILL = 0.6
G_ACC = 9.81e-3
MUS = (0.3, 0.5)
TOL = 1e-4
K_SL = math.tan(48 * DEG)               # 뽑을 때 아래를 보는 비탈(48°)의 기울기


def _gap_center():
    """피니언 로컬에서 105° 둘레 이 사이(피치원 위 빈 곳)의 가운데 각"""
    g = K.gear(Z_PIN, MOD, bl=BL)
    free = [a / 20 for a in range(90 * 20, 120 * 20) if not g.contains(Point(RP * math.cos(a / 20 * DEG), RP * math.sin(a / 20 * DEG)))]
    return (min(free) + max(free)) / 2


# 폴 끝 홈의 가운데가 피니언 이 사이에 오게: 홈 위 피니언을 덜 파요
FIN_A = _gap_center() + math.degrees(math.atan2((SLOT_T[0] + SLOT_T[1]) / 2, (PL_RI + PL_RO) / 2))

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
G_AX = 0.2                              # 앞뒤로 도는 부품 사이 틈(세 곳)
FRAME_PLAY = 0.3                        # 틀이 앞으로 놀 수 있는 양(브레이크 판 ~ 안내 고리)
T_PL = 5.4                              # 폴 층 두께
FIN_REC = 0.4                           # 폴 끝이 피니언 쪽 면에서 물러난 양
STACK_SLACK = 3 * G_AX                  # 꼬치 위 도는 부품들이 앞뒤로 밀릴 수 있는 합
Z_DISC_B = (0.0, 1.2)
Z_PLB = (Z_DISC_B[1] + G_AX, Z_DISC_B[1] + G_AX + T_PL)    # 뒤 폴 층 1.4~6.8
M_ARMB = 1.3                            # 뒤 폴 층과 틀 뒷면 사이
Z_FB0 = Z_PLB[1] + M_ARMB               # 틀 뒷면 8.1
RB_W = 4.0                              # 아랫랙 두께
Z_RB = (Z_FB0, Z_FB0 + RB_W)
M_R = 1.35                              # 아랫랙 윗면과 앞 피니언 사이
Z_GF0 = Z_RB[1] + M_R
Z_GB = (Z_PLB[1], Z_GF0 - G_AX)         # 뒤 피니언
HB = HF = RA + 1.5                      # 창의 랙 없는 쪽 가장자리(뒤 창 위, 앞 창 아래) 19.0
REACH = RA + 0.5                        # 피니언 이끝이 위아래로 닿을 수 있는 곳(놀음 포함)
M_G = 1.5                               # 뒤 피니언과 윗랙 비탈 사이
Z_MID = Z_GB[1] + M_G - K_SL * (HB - REACH)   # 틀의 뒤 층/앞 층 경계


def zu(y):
    """윗랙(앞 층)이 뒤 창 위로 뜬 곳의 뒷면(비탈) 높이: y 는 축 기준"""
    return Z_MID + K_SL * (HB - y)


FR_W = 4.1                              # 윗랙 피치선에서의 두께
Z_FF1 = zu(Y_RT) + FR_W                 # 틀 앞면
M_ARMF = 1.45                           # 틀 앞면과 앞 폴 층 사이
Z_PLF = (Z_FF1 + M_ARMF, Z_FF1 + M_ARMF + T_PL)
Z_GF = (Z_GF0, Z_PLF[0])                # 앞 피니언
Z_RAT_B = (Z_DISC_B[1], Z_PLB[1] - G_AX)
Z_RAT_F = (Z_PLF[0] + G_AX, Z_PLF[1] + G_AX)
Z_PTR = (Z_RAT_F[1], Z_RAT_F[1] + 2.0)   # 바늘 판(앞 원판 겸)
HEX = 10.0
HEX_CL = 0.2
Z_HEX = (Z_PTR[0] - 0.1, Z_PTR[1] - 0.1)
STOP_R, STOP_HUB = 20.0, 6.5            # K8 멈춤판: 넓은 판 반지름, 가운데 통 반지름(꼬치에 꼭 끼움)
STOP_T, STOP_L = 2.5, 6.0               # 판 두께, 꼬치를 무는 길이(판 + 통, 뒤판 두께와 같게)
Z_STOP = (Z_PTR[1] + 0.2, Z_PTR[1] + 0.2 + STOP_L)
Z_GRING = (Z_FF1 + FRAME_PLAY, Z_FF1 + FRAME_PLAY + 2.0)
CUP_R = (23.4, 25.8)
CUP_CH = 1.6                            # 컵 테두리 앞 바깥 모서리 비탈(브레이크 누름 끝이 타고 넘음)
Z_CUP1 = Z_FB0 - 1.0


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n)


def annulus(r0, r1, c=(0.0, 0.0), n=128):
    return circ(r1, c, n).difference(circ(r0, c, n))


def sector(r0, r1, a0, a1, n=48):
    out = [pol(r1, a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    inn = [pol(r0, a1 - (a1 - a0) * i / n) for i in range(n + 1)]
    return Polygon(out + inn).buffer(0)


def rotg(g, deg, c=(0.0, 0.0)):
    return affinity.rotate(g, deg, origin=c)


def trg(g, dx, dy):
    return affinity.translate(g, dx, dy)


def rbox(x0, y0, x1, y1, r):
    return box(x0, y0, x1, y1).buffer(-r, join_style=2).buffer(r, 24)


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


def _flip(m):
    """뒤집어 놓기(y 축 둘레 180°)"""
    return m.rotate((0.0, 180.0, 0.0))


def _revolve(prof, n=128):
    """(반지름, z) 다각형을 z 축 둘레로 돌린 입체"""
    return mf.Manifold.revolve(mf.CrossSection([prof]), n)


# ═════════════════ 피니언 ═════════════════
@lru_cache(None)
def pinion_outline():
    return K.gear(Z_PIN, MOD, bl=BL)


@lru_cache(None)
def pinion_plan():
    return pinion_outline().difference(circ(HUB_RI)).buffer(0)


# ═════════════════ 랙 ═════════════════
def rack_teeth(up, ph=0.0):
    """윗랙(up=True, 이가 아래로) 또는 아랫랙의 이 + 뿌리 띠(틀 로컬: 창 가운데 원점)"""
    a = 20 * DEG
    hp = PR / 4 - RACK_BL / 2
    ht = hp - MOD * math.tan(a)
    hr = hp + 1.25 * MOD * math.tan(a)
    teeth = []
    for k in range(RACK_N):
        c = (k - (RACK_N - 1) / 2) * PR + ph
        teeth.append(Polygon([(c - hr, Y_RT + 1.25 * MOD + 0.3), (c - hr, Y_RT + 1.25 * MOD), (c - ht, Y_RT - MOD),
                              (c + ht, Y_RT - MOD), (c + hr, Y_RT + 1.25 * MOD), (c + hr, Y_RT + 1.25 * MOD + 0.3)]))
    g = unary_union(teeth)
    return g if up else affinity.scale(g, 1.0, -1.0, origin=(0, 0))


# ═════════════════ 래칫(출력 축에 고정, 이 8개) ═════════════════
LAND_DEG = LAND / R_RT / DEG
FACE_OFF = FIN_W / 2


def _face_pt(k, r):
    a = k * PITCH * DEG
    t = math.sqrt(r * r - FACE_OFF ** 2)
    return (FACE_OFF * math.cos(a - math.pi / 2) + t * math.cos(a), FACE_OFF * math.sin(a - math.pi / 2) + t * math.sin(a))


@lru_cache(None)
def ratchet_teeth():
    """래칫(로컬: 이 면 k 는 반지름 선 k·45° 에서 시계 쪽으로 FACE_OFF 띄운 곧은 선, 면의 시계 쪽이 이 몸통). 시계 방향으로 밀려요"""
    pts = []
    for k in range(N_R):
        r0 = _face_pt(k, R_RR)
        t1 = _face_pt(k + 1, R_RT)
        a1 = math.atan2(t1[1], t1[0]) / DEG
        pts.append(r0)
        for i in range(4):
            pts.append(pol(R_RT, a1 - LAND_DEG + LAND_DEG * i / 4))
        pts.append(t1)
        pts.append(_face_pt(k + 1, R_RR))
    return Polygon(pts).buffer(0)


@lru_cache(None)
def ratchet_plan():
    return ratchet_teeth().difference(circ(R_RIN)).buffer(0)


R_FIN0 = R_RR + FIN_REST                 # 쉬는 폴 끝 안쪽 끝 반지름
R_CH = R_FIN0 - 0.15                     # 래칫 들머리 끝에서 이끝을 깎아 남긴 반지름(쉬는 폴 끝보다 0.15 안)
CH_Z = R_RT - R_CH                       # 들머리 45° 비탈 길이(이끝만 깎고 이 면·이골은 그대로)


def ratchet_cone_r(z, zr, lead_top):
    """래칫(z 범위 zr) 의 높이 z 에서 이끝을 깎은 반지름(들머리 45° 원뿔)"""
    t = (z - (zr[1] - CH_Z)) if lead_top else ((zr[0] + CH_Z) - z)
    return R_RT - max(0.0, min(CH_Z, t))


def ratchet_solid(zr, lead_top):
    """래칫 입체: 들머리(lead_top 이면 앞 끝, 아니면 뒤 끝) 쪽 이끝을 45° 원뿔로 깎음"""
    z0, z1 = zr
    body = K.prism(ratchet_plan(), z0, z1)
    R1 = R_RT + 1.0
    if lead_top:
        cone = _revolve([(0.0, z0 - 1.0), (R1, z0 - 1.0), (R1, z1 - CH_Z - 1.0), (R_CH, z1), (R_CH, z1 + 1.0), (0.0, z1 + 1.0)], 160)
    else:
        cone = _revolve([(0.0, z0 - 1.0), (R_CH, z0 - 1.0), (R_CH, z0), (R1, z0 + CH_Z + 1.0), (R1, z1 + 1.0), (0.0, z1 + 1.0)], 160)
    return body ^ cone


# ═════════════════ 폴 층(휨 팔 + 폴 끝 + 고리 + 허브) ═════════════════
ARM_A0 = FIN_A - ARM_SPAN
ROOT_SPAN = 10.0


@lru_cache(None)
def arm_line(n=180):
    return [pol(ARM_R, ARM_A0 + ARM_SPAN * i / n) for i in range(n + 1)]


def finger_rect(r0=None):
    r0 = R_FIN0 if r0 is None else r0
    return box(-FIN_W / 2, r0, FIN_W / 2, ARM_R + ARM_T / 2 - 0.05)


@lru_cache(None)
def finger_local():
    return rotg(finger_rect(), FIN_A - 90.0)


@lru_cache(None)
def arm_poly():
    return LineString(arm_line()).buffer(ARM_T / 2, 16, cap_style=2)


@lru_cache(None)
def slot_poly():
    return rotg(box(SLOT_T[0], PL_RI - 1.0, SLOT_T[1], PL_RO + 1.0), FIN_A - 90.0)


@lru_cache(None)
def plate_ring():
    ring = annulus(PL_RI, PL_RO)
    root = sector(PL_RO - 0.2, ARM_R + ARM_T / 2, ARM_A0 - ROOT_SPAN + 0.5, ARM_A0 + 0.5)
    return unary_union([ring, root]).difference(slot_poly()).buffer(0)


@lru_cache(None)
def plate_plan_rest():
    return unary_union([plate_ring(), arm_poly(), finger_local(), annulus(HUB_RI, HUB_RO)]).buffer(0)


# ═════════════════ 휨 팔 굽힘(곡선 보, 오일러-베르누이) ═════════════════
ARM_B = T_PL
ARM_I = ARM_B * ARM_T ** 3 / 12.0
ARM_Z = ARM_B * ARM_T ** 2 / 6.0
F_DIR = (math.cos(FIN_A * DEG), math.sin(FIN_A * DEG))   # 래칫이 폴 끝을 미는 방향(바깥)


def _c_pt():
    return pol(R_FIN0 + 0.3, FIN_A)


@lru_cache(None)
def beam_unit():
    pts = arm_line(360)
    C = _c_pt()
    mids, Ms, ds = [], [], []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
        M = (C[0] - xm) * F_DIR[1] - (C[1] - ym) * F_DIR[0]
        mids.append((xm, ym))
        Ms.append(M)
        ds.append(math.hypot(x1 - x0, y1 - y0))
    return mids, Ms, ds


def disp_unit(q):
    mids, Ms, ds = beam_unit()
    ux = uy = 0.0
    for (xm, ym), M, d in zip(mids, Ms, ds):
        k = M * d / (E_PLA * ARM_I)
        ux += -k * (q[1] - ym)
        uy += k * (q[0] - xm)
    return ux, uy


@lru_cache(None)
def compliance():
    ux, uy = disp_unit(_c_pt())
    return ux * F_DIR[0] + uy * F_DIR[1]


@lru_cache(None)
def tip_rot_unit():
    mids, Ms, ds = beam_unit()
    return sum(M * d / (E_PLA * ARM_I) for M, d in zip(Ms, ds))


def arm_stress(h):
    P = h / compliance()
    _, Ms, _ = beam_unit()
    return P * max(abs(M) for M in Ms) / ARM_Z


@lru_cache(None)
def plate_deflected(h, parts=False):
    """폴 끝을 h 만큼 들었을 때(팔은 휜 모양, 폴 끝은 팔 끝과 함께 움직임)"""
    P = h / compliance()
    pts = arm_line(90)
    mids, Ms, ds = beam_unit()
    acc_k = [(xm, ym, P * M * d / (E_PLA * ARM_I)) for (xm, ym), M, d in zip(mids, Ms, ds)]
    step = len(acc_k) // 90
    new = []
    for i, q in enumerate(pts):
        upto = acc_k[:i * step]
        ux = sum(-k * (q[1] - ym) for xm, ym, k in upto)
        uy = sum(k * (q[0] - xm) for xm, ym, k in upto)
        new.append((q[0] + ux, q[1] + uy))
    arm = LineString(new).buffer(ARM_T / 2, 16, cap_style=2)
    tip = arm_line(90)[-1]
    rot = P * tip_rot_unit() / DEG
    fin = trg(rotg(finger_local(), rot, tip), new[-1][0] - tip[0], new[-1][1] - tip[1])
    if parts:
        return arm, fin
    return unary_union([plate_ring(), arm, fin]).buffer(0)


def _hq(h):
    return round(max(0.0, h), 3)


def finger_at(h):
    return plate_deflected(_hq(h), parts=True)[1] if h > 1e-9 else finger_local()


# ═════════════════ 폴 들림(실제 윤곽으로) ═════════════════
def ratchet_rel(rho, rc=None):
    g = rotg(ratchet_teeth(), rho)
    return g if rc is None or rc >= R_RT else g.intersection(circ(rc, n=256))


def h_need(rho, lo=0.0, hi=4.5, step=0.25, rc=None):
    """래칫(피니언 로컬 각 rho, 이끝을 반지름 rc 로 깎은 높이)에서 폴 끝이 처음으로 안 겹치는 가장 낮은 들림"""
    rt = ratchet_rel(rho, rc)
    if rt.intersection(finger_at(lo)).area <= TOL:
        return lo
    h = lo
    while True:
        nh = min(hi, h + step)
        if rt.intersection(finger_at(nh)).area <= TOL:
            break
        if nh >= hi:
            return None
        h = nh
    a, b = h, nh
    for _ in range(12):
        m = (a + b) / 2
        if rt.intersection(finger_at(m)).area > TOL:
            a = m
        else:
            b = m
    return b


@lru_cache(None)
def rho_face():
    """폴이 걸린 자리의 rho(래칫 각 − 피니언 각): rho 를 키우면 들림이 확 커지는 곳"""
    n = 45
    hs = [h_need(PITCH * i / n) for i in range(n + 1)]
    i = max(range(n), key=lambda j: hs[j + 1] - hs[j])
    lo, hi = PITCH * i / n, PITCH * (i + 1) / n
    mid_h = (hs[i] + hs[i + 1]) / 2
    for _ in range(30):
        m = (lo + hi) / 2
        if h_need(m) > mid_h:
            hi = m
        else:
            lo = m
    return lo


def rho_of_u(u):
    return rho_face() - (u % PITCH)


@lru_cache(None)
def lift_table(n=90):
    return [h_need(rho_of_u(PITCH * i / n - (1e-6 if i == n else 0.0))) for i in range(n + 1)]


def lift_h(u):
    t = lift_table()
    n = len(t) - 1
    f = (u % PITCH) / PITCH * n
    i = min(n - 1, int(f))
    return t[i] + (t[i + 1] - t[i]) * (f - i)


def lift_slope(u):
    t = lift_table()
    n = len(t) - 1
    f = (u % PITCH) / PITCH * n
    i = min(n - 1, int(f))
    return (t[i + 1] - t[i]) / (PITCH / n)


def h_tip():
    return lift_table()[-1]


def h_seat():
    return lift_table()[0]


# ═════════════════ 피니언 한 몸(폴 층 + 피니언) ═════════════════
@lru_cache(None)
def unit_cavity(side):
    """피니언 밑면 중 폴 층이 받치지 못하는 곳(래칫 고리 자리·폴 끝 홈 위)을 48° 비탈 천장으로 판 빈 곳"""
    zi = Z_PLB[1] if side == "B" else Z_PLF[0]
    r0, r1 = HUB_RO - 0.1, PL_RI + 0.1
    ra = (r0 + r1) / 2
    ann = _revolve([(r0 - 1 / K_SL, -1.0), (r1 + 1 / K_SL, -1.0), (ra, K_SL * (ra - r0))])
    t0, t1 = SLOT_T[0] - 0.1, SLOT_T[1] + 0.1
    tri = [(t0 - 1 / K_SL, -1.0), (t1 + 1 / K_SL, -1.0), ((t0 + t1) / 2, K_SL * (t1 - t0) / 2)]
    ra0, ra1 = PL_RI - 2.0, RA + 1.5
    g = mf.Manifold.extrude(mf.CrossSection([tri]), ra1 - ra0).transform([[1, 0, 0, 0], [0, 0, -1, ra1], [0, 1, 0, 0]])
    cav = ann + g.rotate((0.0, 0.0, FIN_A - 90.0))
    if side == "F":
        cav = cav.mirror((0.0, 0.0, 1.0))
    return cav.translate((0.0, 0.0, zi))


@lru_cache(None)
def pinion_body(side):
    z0, z1 = (Z_PLB[1] - 0.05, Z_GB[1]) if side == "B" else (Z_GF[0], Z_PLF[0] + 0.05)
    return K.prism(pinion_plan(), z0, z1) - unit_cavity(side)


@lru_cache(None)
def pawl_layer(side, h=0.0):
    if h <= 1e-9:
        arm, fin = arm_poly(), finger_local()
    else:
        arm, fin = plate_deflected(_hq(h), parts=True)
    body = unary_union([plate_ring(), arm, annulus(HUB_RI, HUB_RO)]).buffer(0)
    z0, z1 = Z_PLB if side == "B" else Z_PLF
    fz = (z0, z1 - FIN_REC) if side == "B" else (z0 + FIN_REC, z1)
    return K.prism(body, z0, z1) + K.prism(fin, *fz)


def unit_local(side, h=0.0):
    return pawl_layer(side, _hq(h)) + pinion_body(side)


def unit_solid(side, ang, h=0.0):
    return unit_local(side, h).rotate((0.0, 0.0, ang)).translate((AX[0], AX[1], 0.0))


def unit_b_print():
    return _place(unit_local("B"))


def unit_f_print():
    return _place(_flip(unit_local("F")))


# ═════════════════ 랙과 피니언의 맞물림(실제 윤곽) ═════════════════
PH_F = PH_R = 15.0


def pin_ang(side, X):
    d = X / RP / DEG
    return PH_F - d if side == "F" else PH_R + d


@lru_cache(None)
def rack_local(side):
    return rack_teeth(side == "F")


def mesh_free(side, X, off=(0.0, 0.0), lim=20.0):
    rk = trg(rack_local(side), X, 0.0)
    g0 = trg(pinion_outline(), off[0], off[1])
    a0 = pin_ang(side, X - off[0])

    def hit(d):
        return rotg(g0, a0 + d, off).intersection(rk).area > TOL

    if hit(0.0):
        return None
    out = []
    for sg in (-1, 1):
        lo, hi = 0.0, sg * lim
        if not hit(hi):
            out.append(hi)
            continue
        for _ in range(24):
            m = (lo + hi) / 2
            if hit(m):
                hi = m
            else:
                lo = m
        out.append(lo)
    return tuple(out)


# ═════════════════ 틀(한 몸: 뒤 층 아랫랙 + 앞 층 윗랙 + 막대 둘) ═════════════════
A_STOP = 12.6                            # 틀이 가운데에서 갈 수 있는 끝(긴 구멍 끝이 안내 꼬치에 닿음)
WX = A_STOP + RA + 2.5                   # 창 반길이
Y_ROOT = Y_RT + 1.25 * MOD               # 랙 뿌리선
RIM = 5.0
HX = WX + RIM
HY = max(HB, HF) + RIM
SL_HW = K.SKEWER_D / 2 + 0.2             # 긴 구멍 반폭(꼬치와 한쪽 0.2)
BAR_HH = 6.0
HANDLE_X = 91.0
HANDLE_DEPTH = 9.0
BAR_END = 97.0
POCKET_WALL = 2.5


@lru_cache(None)
def win_back():
    return rbox(-WX, -Y_ROOT, WX, HB, 5.0)


@lru_cache(None)
def win_front():
    return rbox(-WX, -HF, WX, Y_ROOT, 5.0)


@lru_cache(None)
def outer_plan():
    return rbox(-HX, -HY, HX, HY, 6.0)


@lru_cache(None)
def bars_plan():
    return unary_union([box(-BAR_END, -BAR_HH, -(HX - 1.0), BAR_HH), box(HX - 1.0, -BAR_HH, BAR_END, BAR_HH)])


@lru_cache(None)
def slots_plan():
    """막대의 긴 구멍(끝이 안내 꼬치에 닿으면 틀이 A_STOP 에서 멈춤)"""
    e = A_STOP - (SL_HW - K.SKEWER_D / 2)
    return unary_union([K.stadium((s * GX - e, 0.0), (s * GX + e, 0.0), 2 * SL_HW) for s in (-1, 1)])


@lru_cache(None)
def pockets_plan():
    x0, x1 = HX + POCKET_WALL, GX - A_STOP - SL_HW - POCKET_WALL
    hh = BAR_HH - POCKET_WALL
    return unary_union([box(x0, -hh, x1, hh), box(-x1, -hh, -x0, hh)])


@lru_cache(None)
def front_plan():
    return unary_union([outer_plan().difference(win_front()), rack_teeth(True)]).buffer(0)


@lru_cache(None)
def back_ring_plan():
    return outer_plan().difference(win_back()).buffer(0)


@lru_cache(None)
def wedge():
    """z ≥ zu(y) 인 곳(틀 로컬 y): x 로 길게 민 쐐기"""
    ztop = Z_FF1 + 5.0
    yc = HB - (ztop - Z_MID) / K_SL
    tri = [(HB + 3.0, Z_MID - 3.0 * K_SL), (HB + 3.0, ztop), (yc, ztop)]
    return mf.Manifold.extrude(mf.CrossSection([tri]), 300.0).transform([[0, 0, 1, -150.0], [1, 0, 0, 0], [0, 1, 0, 0]])


@lru_cache(None)
def frame_local():
    """한 덩어리에서 창을 깎아 냄(층마다 따로 쌓으면 바깥 윤곽이 겹쳐 STL 이 새어요)"""
    m = K.prism(unary_union([outer_plan(), bars_plan()]).buffer(0), Z_FB0, Z_FF1)
    m = m - K.prism(win_back().difference(rack_teeth(False)).buffer(0), Z_FB0 - 1.0, Z_RB[1] + 0.01)
    m = m - (K.prism(win_back(), Z_RB[1], Z_FF1 + 1.0) - wedge())
    m = m - K.prism(win_front().difference(rack_teeth(True)).buffer(0), Z_MID, Z_FF1 + 1.0)
    m = m - K.prism(slots_plan(), Z_FB0 - 1, Z_FF1 + 1) - K.prism(pockets_plan(), Z_FB0 + POCKET_WALL, Z_FF1 + 1)
    return m - _cyl(K.FIT_D / 2, Z_FF1 - HANDLE_DEPTH, Z_FF1 + 1, HANDLE_X, 0.0, 48)


def frame_solid(X, dy=0.0):
    return frame_local().translate((AX[0] + X, AX[1] + dy, 0.0))


def frame_print():
    return _place(frame_local())


SK_HAN = (45, Z_FF1 - HANDLE_DEPTH, Z_FF1 - HANDLE_DEPTH + 45)


def handle_xy(X):
    return (AX[0] + X + HANDLE_X, AX[1])


def handle_skewer(X):
    return _sk(*handle_xy(X), SK_HAN[1], SK_HAN[2])


# ═════════════════ 출력 몸통(컵 + 뒤 래칫 + 관 + 앞 육각)·앞 부품(앞 래칫 + 바늘 판) ═════════════════
DISC_R = 16.0
PTR_R = 28.0
PTR_W = 7.0


@lru_cache(None)
def output_local():
    cup = _revolve([(CUP_R[0], 0.0), (CUP_R[1], 0.0), (CUP_R[1], Z_CUP1 - CUP_CH), (CUP_R[1] - CUP_CH, Z_CUP1), (CUP_R[0], Z_CUP1)], 160)
    m = cup + K.prism(circ(CUP_R[0] + 0.1), *Z_DISC_B) + ratchet_solid((Z_RAT_B[0] - 0.1, Z_RAT_B[1]), True)
    m = m + K.prism(circ(TUBE_R), Z_DISC_B[1] - 0.1, Z_HEX[0] + 0.05) + K.prism(K.hex_shape(0, 0, HEX), Z_HEX[0], Z_HEX[1])
    return m - _cyl(K.TURN_D / 2, -1.0, Z_HEX[1] + 1.0, n=64)


@lru_cache(None)
def ptr_plan():
    lobe = Polygon([(-PTR_W / 2, 0.0), (PTR_W / 2, 0.0), (1.2, PTR_R), (-1.2, PTR_R)])
    return unary_union([circ(DISC_R), lobe, circ(1.2, (0.0, PTR_R), 24)]).buffer(0)


@lru_cache(None)
def front_local():
    m = ratchet_solid((Z_RAT_F[0], Z_RAT_F[1] + 0.1), False) + K.prism(ptr_plan(), *Z_PTR)
    return m - K.prism(K.hex_shape(0, 0, HEX + 2 * HEX_CL), Z_PTR[0] - 0.5, Z_PTR[1] + 1.0)


def output_solid(s_ang):
    return output_local().rotate((0.0, 0.0, s_ang)).translate((AX[0], AX[1], 0.0))


def front_solid(s_ang):
    return front_local().rotate((0.0, 0.0, s_ang)).translate((AX[0], AX[1], 0.0))


def output_print():
    return _place(output_local())


def front_print():
    return _place(_flip(front_local()))


@lru_cache(None)
def stop_local():
    """K8 멈춤판: 넓은 판(뒤) + 가운데 통(앞) − 꼬치 구멍(꼭 낌)"""
    m = _cyl(STOP_R, Z_STOP[0], Z_STOP[0] + STOP_T, n=128) + _cyl(STOP_HUB, Z_STOP[0] + STOP_T - 0.1, Z_STOP[1], n=64)
    return m - _cyl(K.FIT_D / 2, Z_STOP[0] - 1.0, Z_STOP[1] + 1.0, n=64)


def stop_solid():
    return stop_local().translate((AX[0], AX[1], 0.0))


def stop_print():
    return _place(stop_local())


# ═════════════════ 브레이크 판(D8·R8 꼬치에 꽂음, 휨 팔 둘이 컵 테두리를 눌러 축이 거꾸로 끌려가지 않게) ═════════════════
BRK_T = 2.0
BRK_ZB = (0.0, 4.0)                      # 판 몸통
BRK_Z = (0.0, 6.5)                       # 휨 팔·기둥(뒤판에 닿아도 돼요: 조립 때만 휨)
BOSS_Z = (0.0, Z_FB0 - FRAME_PLAY)       # 꼬치 둘레 혹(앞면에 틀 막대가 미끄러짐)
BOSS_R = 6.5
BRK_ROOT = 43.0
PAD_X = 7.0
PAD_R = 1.5
BRK_PRE = 1.55
Y_CLEAR = AX[1] - math.sqrt((CUP_R[1] + PAD_R) ** 2 - PAD_X ** 2)
PAD_Y = Y_CLEAR + BRK_PRE
BRK_Y1 = PAD_Y
BRK_Y0 = PAD_Y - BRK_T
BODY_Y = (50.0, 60.0)
BRK_L = BRK_ROOT - PAD_X
BRK_B = BRK_Z[1] - BRK_Z[0]
BRK_I = BRK_B * BRK_T ** 3 / 12.0


@lru_cache(None)
def brake_body_plan():
    gs = [rbox(-GX - 5.0, BODY_Y[0], GX + 5.0, BODY_Y[1], 3.0)]
    for s in (-1, 1):
        gs.append(box(min(s * (GX - 4.0), s * (GX + 4.0)), BODY_Y[0] + 1.0, max(s * (GX - 4.0), s * (GX + 4.0)), AX[1]))
        gs.append(circ(BOSS_R - 0.6, (s * GX, AX[1]), 40))
    return unary_union(gs).buffer(0)


@lru_cache(None)
def brake_arm_plan(dy=0.0):
    gs = [box(BRK_ROOT, BODY_Y[0] + 1.0, BRK_ROOT + 4.0, BRK_Y1), box(-BRK_ROOT - 4.0, BODY_Y[0] + 1.0, -BRK_ROOT, BRK_Y1)]
    for s in (-1, 1):
        n = 60
        top, bot = [], []
        for i in range(n + 1):
            x = BRK_ROOT - BRK_L * i / n
            xi = BRK_ROOT - x
            w = dy * (3 * BRK_L * xi ** 2 - xi ** 3) / (2 * BRK_L ** 3)
            top.append((s * x, BRK_Y1 - w))
            bot.append((s * x, BRK_Y0 - w))
        gs += [Polygon(top + bot[::-1]).buffer(0), circ(PAD_R, (s * PAD_X, PAD_Y - dy), 48)]
    return unary_union(gs).buffer(0)


def brake_plan(dy=0.0):
    g = unary_union([brake_body_plan(), brake_arm_plan(round(dy, 3))])
    for p in GUIDE_P:
        g = g.difference(K.fit_hole(*p))
    return g.buffer(0)


@lru_cache(None)
def _brake_fixed():
    m = K.prism(brake_body_plan(), *BRK_ZB) + K.prism(unary_union([circ(BOSS_R, (s * GX, AX[1]), 48) for s in (-1, 1)]), *BOSS_Z)
    return m


@lru_cache(None)
def brake_solid(dy=0.0):
    m = _brake_fixed() + K.prism(brake_arm_plan(round(dy, 3)), *BRK_Z)
    for p in GUIDE_P:
        m = m - _cyl(K.FIT_D / 2, -1.0, BOSS_Z[1] + 1.0, *p, 48)
    return m


def brake_print():
    return _place(brake_solid(0.0))


def brake_play():
    """누름 끝이 실제로 눌리는 양: 컵이 꼬치 둘레 놀음만큼 들리고 브레이크가 꽂힘 놀음만큼 내려간 뒤"""
    return BRK_PRE - (K.TURN_D - K.SKEWER_D) / 2 - (K.FIT_D - K.SKEWER_D) / 2


BRK_TOL = 0.2                            # 누름 깊이의 출력 오차(덜 눌림)


def brake_force(mu, d=None):
    d = brake_play() if d is None else d
    Ny = 3 * E_PLA * BRK_I * d / BRK_L ** 3
    th = math.atan2(PAD_X, AX[1] - PAD_Y)
    Nn = Ny / (math.cos(th) + mu * math.sin(th))
    T = mu * 2 * Nn * CUP_R[1]
    sig = Ny * BRK_L / (BRK_B * BRK_T ** 2 / 6.0)
    return Nn, T, sig


def brake_stress(d):
    return 3 * E_PLA * BRK_T * d / (2 * BRK_L ** 2)


def cup_r_at(z):
    """컵 바깥 반지름(높이 z), 컵이 없으면 0"""
    if z < 0 or z > Z_CUP1:
        return 0.0
    return CUP_R[1] - max(0.0, z - (Z_CUP1 - CUP_CH))


def brake_dy_need(z_back):
    """브레이크 누름 끝의 뒷면이 높이 z_back 에 있을 때 컵에 안 닿게 내려야 하는 양"""
    r = max(cup_r_at(z) for z in np.linspace(max(0.0, z_back), max(0.0, z_back) + BRK_B, 14)) if z_back <= Z_CUP1 else 0.0
    if r <= 0:
        return 0.0
    return max(0.0, PAD_Y - (AX[1] - math.sqrt((r + PAD_R) ** 2 - PAD_X ** 2)))


# ═════════════════ 움직임 흉내(손 → 틀 → 랙·피니언(놀음) → 폴(휨 팔 용수철) → 축(관성·브레이크·마찰)) ═════════════════
@lru_cache(None)
def masses():
    import trimesh
    fin = finger_local().area * (T_PL - FIN_REC) * RHO_PLA
    arm = arm_poly().area * T_PL * RHO_PLA
    m_p = fin + arm / 3.0
    J = 0.0
    for m in (output_local(), front_local()):
        tm = K.to_mesh(m)
        tm.density = RHO_PLA * FILL
        c = tm.center_mass
        J += tm.moment_inertia[2, 2] + tm.mass * (c[0] ** 2 + c[1] ** 2)
    w_pin = vol(unit_local("F")) * FILL * RHO_PLA
    return dict(m_p=m_p, J=J * 1e-9, w_hub=w_pin * G_ACC)


@lru_cache(None)
def backlash_deg():
    out = []
    for off in [(0.0, 0.0), (0.0, 0.3), (0.0, -0.3)]:
        r = mesh_free("F", 0.0, off)
        out.append(r[1] - r[0])
    return min(out), max(out)


def _profile(kind, seed=0):
    rnd = random.Random(seed)
    if isinstance(kind, tuple):
        _, d, spd = kind
        t1 = d / spd
        return (lambda t: max(-A_STOP, min(A_STOP, spd * t if t <= t1 else d - spd * (t - t1)))), t1 + 0.12
    if kind == "slow":
        T, n = 2.0, 3
        return (lambda t: max(-A_STOP, min(A_STOP, 1.25 * A_STOP * math.sin(2 * math.pi * t / T)))), T * n
    if kind == "fast":
        T, n = 0.35, 4
        return (lambda t: max(-A_STOP, min(A_STOP, 1.25 * A_STOP * math.sin(2 * math.pi * t / T)))), T * n
    pts = [(0.0, 0.0)]
    t = 0.0
    x = 0.0
    for _ in range(10 if kind == "random" else 12):
        if kind == "short":
            nx = rnd.uniform(-A_STOP, A_STOP)
            nx = max(-A_STOP, min(A_STOP, x + (1 if nx > x else -1) * rnd.uniform(2.0, 7.0)))
            spd = rnd.uniform(20.0, 120.0)
        else:
            nx = rnd.uniform(-1.3 * A_STOP, 1.3 * A_STOP)
            spd = rnd.uniform(25.0, 300.0)
        t += abs(nx - x) / spd + rnd.uniform(0.0, 0.08)
        pts.append((t, nx))
        x = nx

    def f(tt):
        for (t0, x0), (t1, x1) in zip(pts, pts[1:]):
            if tt <= t1:
                a = 0.0 if t1 <= t0 else (tt - t0) / (t1 - t0)
                return max(-A_STOP, min(A_STOP, x0 + (x1 - x0) * (1 - math.cos(math.pi * a)) / 2))
        return max(-A_STOP, min(A_STOP, pts[-1][1]))
    return f, pts[-1][0] + 0.05


def simulate(kind, mu, u0=(0.0, 0.0), seed=0, bl=None, brake=True, dt=6e-5, mu_b=None, brake_d=None):
    """돌려 본 결과: fwd 출력 앞으로 간 각, back 가장 크게 거꾸로 간 각, skip 이 건너뜀 수, depth 걸릴 때 가장 얕은 물림(mm),
    lost 방향을 바꾼 뒤 걸리기까지 틀이 헛간 거리 목록(mm), air 폴이 공중에 뜬 가장 긴 시간(s), strokes 행정 수.
    mu = 폴·굴대 마찰, mu_b = 브레이크 마찰(없으면 mu), brake_d = 브레이크 누름 깊이(없으면 설계값)"""
    Xf, T_end = _profile(kind, seed)
    b = (backlash_deg()[1] if bl is None else bl)
    ms = masses()
    m_p = ms["m_p"] * 1e-3
    J = ms["J"]
    k = 1.0 / compliance()
    c_d = 2 * 0.05 * math.sqrt(k * 1e3 * m_p)
    Tb = brake_force(mu if mu_b is None else mu_b, brake_d)[1] if brake else 0.0
    phf = math.atan(mu)
    hs, ht = h_seat(), h_tip()
    X = Xf(0.0)
    ph = {"F": pin_ang("F", X), "R": pin_ang("R", X)}
    s = 0.0
    v = 0.0
    cst = {i: ph[i] - s - u0[n] for n, i in enumerate("FR")}
    nt = {"F": 0, "R": 0}
    u = {i: u0[n] for n, i in enumerate("FR")}
    h = {i: lift_h(u[i]) for i in "FR"}
    hv = {"F": 0.0, "R": 0.0}
    eng = {i: u[i] <= 1e-9 for i in "FR"}
    air0 = {"F": None, "R": None}
    out = dict(fwd=0.0, back=0.0, skip=0, depth=9.0, lost=[], air=0.0, strokes=0, maxdrag=0.0)
    s_min = 0.0
    t = 0.0
    X_prev = X
    dirn = 0
    rev_X = None
    while t < T_end:
        t += dt
        X = Xf(t)
        dX = X - X_prev
        if abs(dX) > 1e-9:
            nd = 1 if dX > 0 else -1
            if nd != dirn:
                if dirn != 0:
                    out["strokes"] += 1
                    rev_X = X_prev
                dirn = nd
        X_prev = X
        phv = {}
        for i in "FR":
            nom = pin_ang(i, X)
            new = min(max(ph[i], nom - b / 2), nom + b / 2)
            phv[i] = (new - ph[i]) / dt
            ph[i] = new
        Td = 0.0
        for i in "FR":
            rel = phv[i] - v
            if not eng[i] and 0.0 < u[i] < PITCH and h[i] - lift_h(u[i]) < 2e-4 and h[i] > 1e-6:
                P = h[i] * k
                rc = R_FIN0 + h[i]
                bt = math.atan(lift_slope(u[i]) / DEG / rc)
                Td += P * rc * math.tan(bt + (phf if rel >= 0 else -phf))
            if abs(rel) > 1e-6:
                Td += mu * ms["w_hub"] * TUBE_R * (1 if rel > 0 else -1)
        out["maxdrag"] = max(out["maxdrag"], Td)
        a_d = Td / 1000.0 / J / DEG
        a_b = Tb / 1000.0 / J / DEG
        vs = v + dt * a_d
        if abs(vs) <= dt * a_b:
            vs = 0.0
        else:
            vs -= math.copysign(dt * a_b, vs)
        s_new = s + vs * dt
        for i in "FR":
            if h[i] < ht:
                bound = ph[i] - cst[i] - PITCH * nt[i]
                if u[i] < PITCH * 0.5 and s_new > bound:
                    if not eng[i]:
                        out["depth"] = min(out["depth"], ht - h[i])
                        if rev_X is not None:
                            out["lost"].append(abs(X - rev_X))
                            rev_X = None
                    eng[i] = True
                    s_new = bound
        vs = (s_new - s) / dt
        s, v = s_new, vs
        for i in "FR":
            ur = ph[i] - s - cst[i] - PITCH * nt[i]
            if ur >= PITCH:
                nt[i] += 1
                ur -= PITCH
            elif ur < -1e-7:
                if h[i] >= ht:
                    out["skip"] += 1
                    nt[i] -= 1
                    ur += PITCH
                else:
                    ur = 0.0
            if ur > 1e-6:
                eng[i] = False
            u[i] = ur
            hn = lift_h(ur) if ur > 1e-6 else hs
            acc = (-k * h[i] - c_d * hv[i] * 1e-3) / m_p * 1e3
            hv[i] += dt * acc
            hh = h[i] + hv[i] * dt
            if hh < hn:
                hv[i] = (hn - h[i]) / dt if hn > h[i] else 0.0
                hh = hn
                if air0[i] is not None:
                    out["air"] = max(out["air"], t - air0[i])
                    air0[i] = None
            elif air0[i] is None and hh > hn + 0.02:
                air0[i] = t
            h[i] = hh
        s_min = min(s_min, s)
        out["back"] = max(out["back"], s - s_min)
    out["fwd"] = -s
    return out


SIM_CASES = (("slow", "끝까지 느리게(한 행정 1초)"), ("fast", "끝까지 빠르게(한 행정 0.18초)"), ("short", "짧게 오가기(2~7 mm)"), ("random", "제멋대로"))
SIM_STARTS = [(0.0, 0.0), (0.0, 22.5), (30.0, 0.0), (44.0, 10.0)]


@lru_cache(None)
def sim_stats():
    """마찰 0.3·0.5, 처음 폴 자리 넷, 놀음 가장 클 때·작을 때. 브레이크를 뺀 것도 비교로"""
    rows = []
    for kind, _ in SIM_CASES:
        for mu in MUS:
            for j, u0 in enumerate(SIM_STARTS):
                for bl in backlash_deg():
                    r = simulate(kind, mu, u0, seed=j + 1, bl=bl)
                    rows.append(dict(kind=kind, mu=mu, u0=u0, bl=bl, **r))
    nob = [simulate("slow", mu, (0.0, 22.5), bl=backlash_deg()[1], brake=False) for mu in MUS]
    return rows, nob


@lru_cache(None)
def sim_bad_pair():
    """나쁜 짝: 브레이크 마찰 0.3, 폴 마찰 0.5, 브레이크가 출력 오차만큼 덜 눌림(BRK_TOL)"""
    out = []
    for kind, _ in SIM_CASES:
        for j, u0 in enumerate(SIM_STARTS):
            out.append(simulate(kind, 0.5, u0, seed=j + 1, bl=backlash_deg()[1], mu_b=0.3, brake_d=brake_play() - BRK_TOL))
    return out


@lru_cache(None)
def knife_stats():
    res = []
    for mu in MUS:
        for i in range(21):
            d = 0.40 + 0.02 * i
            r = simulate(("knife", d, 300.0), mu, (0.0, PITCH - 1.0), bl=backlash_deg()[1], dt=2e-5)
            res.append((mu, d, r["skip"], r["depth"]))
    return res


# ═════════════════ 자리(입체) ═════════════════
SK_K8 = (50, -K.BOARD_T - 4.0, 50 - K.BOARD_T - 4.0)               # −10 ~ 40
SK_GD = (35, -K.BOARD_T - 1.0, 35 - K.BOARD_T - 1.0)               # −7 ~ 28
FINGER_D, FINGER_LEN = 16.0, 15.0


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for p in [AX] + GUIDE_P:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *p, 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def statics(brake_dy=None):
    s = [("K8 꼬치", _sk(*AX, SK_K8[1], SK_K8[2])), ("K8 멈춤판", stop_solid())]
    for h, p in zip(GUIDE_H, GUIDE_P):
        s.append((f"{h} 꼬치", _sk(*p, SK_GD[1], SK_GD[2])))
        s.append((f"{h} 고리", _ring(*p, Z_GRING[0])))
    s.append(("브레이크 판", brake_solid(BRK_PRE + 0.02 if brake_dy is None else brake_dy)))
    s.append(("뒤판", board_solid()))
    s.append(("바닥판", base_solid()))
    return s


def state_at(X, s):
    ph = {i: pin_ang(i, X) for i in "FR"}
    u = {i: (ph[i] - s + rho_face()) % PITCH for i in "FR"}
    h = {i: lift_h(u[i]) for i in "FR"}
    return ph, u, h


def movers(X, s, lift=None):
    ph, u, h = state_at(X, s)
    if lift:
        h.update(lift)
    return [("출력 몸통", output_solid(s)), ("앞 부품", front_solid(s)),
            ("앞 피니언", unit_solid("F", ph["F"], h["F"])), ("뒤 피니언", unit_solid("B", ph["R"], h["R"])),
            ("틀", frame_solid(X)), ("손잡이 꼬치", handle_skewer(X))]


def sample_states():
    sts = []
    for X in (-A_STOP, -A_STOP / 2, 0.0, A_STOP / 2, A_STOP):
        ph = pin_ang("F", X)
        for k in range(5):
            sts.append((X, ph + rho_face() - PITCH * k / 5.0 - 3.3 * k))
    return sts


def _bb_hit(a, b, pad=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - pad <= B[i + 3] and B[i] - pad <= A[i + 3] for i in range(3))


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    for X, s in sample_states():
        mv = movers(X, s)
        pairs = [(mv[i], mv[j]) for i in range(len(mv)) for j in range(i + 1, len(mv))] + [(a, b) for a in mv for b in st]
        for (na, ma), (nb, mb) in pairs:
            if not _bb_hit(ma, mb):
                continue
            v = vol(ma ^ mb)
            n += 1
            worst = max(worst, v)
            if v > 0.01:
                bad.append(f"{na} · {nb}(틀 {X:+.1f}, 축 {s:.0f}°) {v:.2f}")
    return bad, worst, n, len(sample_states())


# ═════════════════ 조립 순서(입체 경로, 비탈이 폴 끝·누름 끝을 저절로 들어 올림) ═════════════════
U_ASM = PITCH * 0.97                     # 조립 때 가장 나쁜 자리: 폴 끝이 래칫 이끝 바로 앞 등 위


def asm_state():
    ph = {i: pin_ang(i, 0.0) for i in "FR"}
    s = ph["F"] + rho_face() - U_ASM
    return ph, s


def unit_cam_lift(side, d):
    """피니언(뒤) 또는 앞 부품(앞)을 d 만큼 앞에 둔 채 밀어 넣을 때 폴 끝이 들려야 하는 양(래칫 들머리 비탈의 실제 윤곽으로)"""
    ph, s = asm_state()
    pa = ph["R"] if side == "B" else ph["F"]
    rho = rho_of_u(U_ASM)
    if side == "B":
        zf0 = Z_PLB[0] + d                   # 폴 끝 뒷면(앞으로 d)
        zr = Z_RAT_B
        if zf0 >= zr[1]:
            return 0.0
        rc = ratchet_cone_r(max(zf0, zr[0]), zr, True)
    else:
        zr = (Z_RAT_F[0] + d, Z_RAT_F[1] + d)   # 앞 래칫(앞으로 d)
        zf1 = Z_PLF[1]
        if zr[0] >= zf1:
            return 0.0
        rc = ratchet_cone_r(min(zf1, zr[1]) - d, Z_RAT_F, False)
    del pa, s
    hn = h_need(rho, rc=rc)
    return 0.0 if hn is None else hn


def assembly_seq():
    """(이름, d → 새 입체 목록, 거리, d → 이미 끼운 것 바꿔 둠 {이름: 입체})"""
    ph, s = asm_state()
    h0 = lift_h(U_ASM)
    return [
        ("꼬치 세 개를 앞에서 꽂음", lambda d: [_sk(*AX, SK_K8[1] + d, SK_K8[2] + d)] + [_sk(*p, SK_GD[1] + d, SK_GD[2] + d) for p in GUIDE_P], 45.0, None),
        ("출력 몸통", lambda d: [output_solid(s).translate((0, 0, d))], 45.0, None),
        ("브레이크 판(누름 끝이 컵 비탈을 타고 벌어짐)", lambda d: [brake_solid(brake_dy_need(BRK_Z[0] + d) + 0.02).translate((0, 0, d))], 40.0, None),
        ("뒤 피니언(폴 끝이 래칫 들머리 비탈을 타고 들림)", lambda d: [unit_solid("B", ph["R"], unit_cam_lift("B", d) + 0.03).translate((0, 0, d))], 45.0, None),
        ("틀", lambda d: [frame_solid(0.0).translate((0, 0, d))], 45.0, None),
        ("앞 피니언", lambda d: [unit_solid("F", ph["F"], 0.0).translate((0, 0, d))], 45.0, None),
        ("앞 부품(앞 폴 끝이 래칫 들머리 비탈을 타고 들림)", lambda d: [front_solid(s).translate((0, 0, d))], 40.0,
         lambda d: {"unitF": unit_solid("F", ph["F"], unit_cam_lift("F", d) + 0.03)}),
        ("멈춤판과 고리 두 개", lambda d: [stop_solid().translate((0, 0, d))] + [_ring(*p, Z_GRING[0] + d) for p in GUIDE_P], 30.0, None),
        ("손잡이 꼬치", lambda d: [handle_skewer(0.0).translate((0, 0, d))], 45.0, None),
    ], h0


@lru_cache(None)
def assembly_paths():
    seq, h0 = assembly_seq()
    ph, s = asm_state()
    placed = {"board": board_solid(), "base": base_solid()}
    final = {2: {"brake": brake_solid(BRK_PRE + 0.02)}, 3: {"unitB": unit_solid("B", ph["R"], h0 + 0.03)},
             5: {"unitF": unit_solid("F", ph["F"], 0.0)}, 6: {"unitF": unit_solid("F", ph["F"], h0 + 0.03)}}
    out = []
    lifts = {}
    for k, (name, fn, dist, swap) in enumerate(seq):
        worst = 0.0
        d = dist
        mx = 0.0
        while d >= -1e-9:
            cur = dict(placed)
            if swap:
                cur.update(swap(d))
            for m in fn(d):
                for p in cur.values():
                    if _bb_hit(m, p):
                        worst = max(worst, vol(m ^ p))
            if k == 3:
                mx = max(mx, unit_cam_lift("B", d))
            elif k == 6:
                mx = max(mx, unit_cam_lift("F", d))
            elif k == 2:
                mx = max(mx, brake_dy_need(BRK_Z[0] + d))
            d -= 0.5 if k in (2, 3, 6) and d < 12 else 1.0
        out.append((name, worst))
        lifts[k] = mx
        for j, m in enumerate(fn(0.0)):
            placed[f"{k}-{j}"] = m
        if k in final:
            for key, m in final[k].items():
                placed[key] = m
            for j in range(len(fn(0.0))):
                placed.pop(f"{k}-{j}", None) if k in (2, 3, 5) else None
    return out, lifts


def cam_slope():
    """들머리 비탈이 폴 끝을 미는 기울기(들림 ÷ 밀어 넣은 거리)의 가장 큰 값 — 1 쯤이면 45° 비탈"""
    out = {}
    for side in "BF":
        ds = np.arange(0.0, 8.0, 0.1)
        hs = [unit_cam_lift(side, float(d)) for d in ds]
        out[side] = max(abs(hs[i + 1] - hs[i]) / 0.1 for i in range(len(hs) - 1))
    zs = np.arange(Z_CUP1 + 0.5, Z_CUP1 - CUP_CH - 1.0, -0.05)
    dys = [brake_dy_need(float(z)) for z in zs]
    out["brake"] = max(abs(dys[i + 1] - dys[i]) / 0.05 for i in range(len(dys) - 1))
    return out


# ═════════════════ 틀 안내: 스스로 잠기는 마찰 계수(xy·xz 두 평면) ═════════════════
def _plane_push(F_dir, F_pt, contacts, mu, m, fixed):
    best = math.inf
    fx, fy, fm = fixed
    for i in range(len(contacts)):
        for j in range(i + 1, len(contacts)):
            cols = [(F_dir[0], F_dir[1], F_pt[0] * F_dir[1] - F_pt[1] * F_dir[0])]
            for (n, p) in (contacts[i], contacts[j]):
                vx, vy = n[0] - m * mu, n[1]
                cols.append((vx, vy, p[0] * vy - p[1] * vx))
            A = np.array(cols).T
            try:
                F, n1, n2 = np.linalg.solve(A, -np.array([fx, fy, fm]))
            except np.linalg.LinAlgError:
                continue
            if F > 0 and n1 >= -1e-9 and n2 >= -1e-9:
                best = min(best, F)
    return best


def guide_contacts(X, plane):
    """틀이 닿을 수 있는 곳(축 기준 고정 자리): xy = 꼬치 둘이 긴 구멍 위·아래 변, xz = 브레이크 판 혹(막대 뒷면)·안내 고리(막대 앞면)"""
    out = []
    if plane == "xy":
        for gx in (-GX, GX):
            out.append(((0.0, -1.0), (gx, K.SKEWER_D / 2)))
            out.append(((0.0, 1.0), (gx, -K.SKEWER_D / 2)))
        return out
    for gx in (-GX, GX):
        out.append(((0.0, 1.0), (gx, Z_FB0)))
        out.append(((0.0, -1.0), (gx, Z_FF1)))
    return out


Z_RACK_MID = (Z_RB[0] + Z_FF1) / 2


def push_need(X, plane, mu, tilt, m, W=1.0, R=1.0):
    a = tilt * DEG
    d = (m * math.cos(a), math.sin(a))
    if plane == "xy":
        pt = (HANDLE_X + X, 0.0)
        yr = Y_RT if m > 0 else -Y_RT
        fx, fy = -m * R, -W
        fm = (X * (-W)) - yr * (-m * R)
    else:
        pt = (HANDLE_X + X, SK_HAN[2] - FINGER_LEN / 2)
        fx, fy = -m * R, 0.0
        fm = -Z_RACK_MID * (-m * R)
    return _plane_push(d, pt, guide_contacts(X, plane), mu, m, (fx, fy, fm))


def lock_mu_guides(hi=3.0):
    worst = (hi, None)
    for X in (-A_STOP, 0.0, A_STOP):
        for plane in ("xy", "xz"):
            for tilt in (-15.0, 0.0, 15.0):
                for m in (1, -1):
                    if not math.isfinite(push_need(X, plane, 0.01, tilt, m)):
                        return (0.0, (X, plane, tilt, m))
                    mu = 0.01
                    lk = hi
                    while mu < hi:
                        nx = min(hi, mu + 0.05)
                        if not math.isfinite(push_need(X, plane, nx, tilt, m)):
                            a, b = mu, nx
                            while b - a > 0.005:
                                c = (a + b) / 2
                                if math.isfinite(push_need(X, plane, c, tilt, m)):
                                    a = c
                                else:
                                    b = c
                            lk = a
                            break
                        mu = nx
                    if lk < worst[0]:
                        worst = (lk, (X, plane, tilt, m))
    return worst


@lru_cache(None)
def frame_mass():
    return vol(frame_local()) * RHO_PLA * FILL


@lru_cache(None)
def hand_force():
    """마찰 0.3·0.5 에서 손이 틀을 밀 힘(N): 랙이 막는 힘(브레이크 + 헛도는 폴·굴대 마찰 ÷ 피치 반지름) + 틀 무게 + 안내 마찰"""
    out = {}
    W = frame_mass() * G_ACC
    for mu in MUS:
        T = brake_force(mu)[1] + max(r["maxdrag"] for r in sim_stats()[0] if r["mu"] == mu)
        R = T / RP / math.cos(20 * DEG)
        worst = 0.0
        for X in (-A_STOP, 0.0, A_STOP):
            for m in (1, -1):
                for tilt in (-15.0, 0.0, 15.0):
                    for plane in ("xy", "xz"):
                        worst = max(worst, push_need(X, plane, mu, tilt, m, W, R))
        out[mu] = (worst, T, R)
    return out


# ═════════════════ 거꾸로 돌리면 잠김·틀은 양쪽으로 움직임(실제 윤곽) ═════════════════
@lru_cache(None)
def lock_check():
    X = 0.0
    phF, phR = pin_ang("F", X), pin_ang("R", X)
    s0 = phF + rho_face()
    sR = phR + rho_face()
    res = {}
    fin0 = finger_at(h_seat())
    for nm, ph, s in (("앞", phF, s0), ("뒤", phR, sR)):
        rel = rotg(ratchet_teeth(), s + 0.5 - ph)
        res[nm + " 거꾸로"] = rel.intersection(fin0).area
    out = []
    for dX in (0.3, -0.3):
        d = dX / RP / DEG
        if dX > 0:
            rel_slip = rotg(ratchet_teeth(), (sR - d) - (phR + d))
        else:
            rel_slip = rotg(ratchet_teeth(), (s0 + d) - (phF - d))
        hneed = lift_h(2 * abs(d))
        out.append((dX, rel_slip.intersection(finger_at(hneed)).area, hneed))
    return res, out


# ═════════════════ 힘 길(손 10 N) ═════════════════
PUSH_N = 10.0


def _modulus(g):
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


def _polar(g):
    J = 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            c = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(c, c[1:]):
                cr = x0 * y1 - x1 * y0
                J += cr * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1) / 12.0
    return J


FULL_C = T_PL - FIN_REC - CH_Z           # 폴 끝과 래칫 이 면이 온 두께로 닿는 길이


@lru_cache(None)
def force_path():
    """억지로 거꾸로: 바늘 끝(반지름 PTR_R)에 손 10 N → 비틀림 T. 한 폴이 다 받는다고 봄."""
    out = {}
    T = PUSH_N * PTR_R
    tw, bd = 0.0, 0.0
    z = Z_DISC_B[1] + 0.1
    while z < Z_HEX[1] - 0.1:
        sec = K.D.man_slice(output_local(), z).intersection(circ(TUBE_R + 0.01))
        if not sec.is_empty:
            tw = max(tw, T * TUBE_R / _polar(sec))
            bd = max(bd, PUSH_N * (Z_PTR[1] - z) / _modulus(sec))
        z += 0.5
    out["출력 관 비틀림(층 사이)"] = tw
    out["출력 관 옆 굽힘(층 사이)"] = bd
    f_hex = T / (HEX / 2) / 2
    out["육각 면 누름"] = f_hex / ((Z_HEX[1] - Z_HEX[0]) * HEX / math.sqrt(3) * 0.5)
    F_f = T / R_RR
    out["폴 끝 누름"] = F_f / (FULL_C * (R_RT - R_FIN0))
    arm_len = PL_RI - R_RT + ABUT_GAP + 0.5
    out["폴 끝 굽힘(판 방향)"] = F_f * arm_len / (FULL_C * FIN_W ** 2 / 6.0)
    # 폴 끝이 받침 턱(고리 홈 벽)을 밀고, 고리가 위의 피니언에 층 사이로 붙어 힘을 넘김
    out["받침 턱 굽힘(판 방향)"] = F_f * 2.0 / (T_PL * (PL_RO - PL_RI) ** 2 / 6.0)
    ring_top = annulus(PL_RI, RA).difference(slot_poly()).intersection(pinion_outline()).area
    out["폴 층과 피니언 이음 자름(층 사이)"] = (T / ((PL_RI + RA) / 2)) / ring_top
    F_t = T / RP
    out["랙·피니언 이 굽힘"] = F_t / (min(RB_W, FR_W) * MOD * 0.3)
    d_s = 4.8
    out["안내 꼬치 굽힘(대나무)"] = 32 * PUSH_N * ((Z_FB0 + Z_FF1) / 2 + K.BOARD_T / 2) / (math.pi * d_s ** 3)
    out["손잡이 꼬치 굽힘(대나무)"] = 32 * PUSH_N * (SK_HAN[2] - FINGER_LEN / 2 - Z_FF1) / (math.pi * d_s ** 3)
    return out, T


# ═════════════════ 앞 부품·앞 피니언이 앞으로 빠지지 않음 ═════════════════
PEG_HOLD = 15.0 / 1.1                    # 꼭 낀 6 mm 가 꼬치에서 미끄러지기 시작하는 힘 15 N 의 1.1배 여유(n134 와 같은 기준)


@lru_cache(None)
def front_hold():
    """입체를 실제로 앞으로 옮김(한 바퀴 12 자세). 돌려줌: (0.2 만큼 놀 때 겹침의 최댓값, 앞 부품이 0.3~8 mm 더 갈 때 멈춤판과 겹침의 최솟값, 앞 피니언이 앞 부품보다 더 갈 때의 최솟값, 출력 몸통이 더 갈 때 멈춤판과의 최솟값)"""
    st = stop_solid()
    up = lambda m, z: m.translate((0.0, 0.0, float(z)))   # noqa: E731
    fwd = Z_STOP[0] - Z_PTR[1]
    free, d1, d2, d3 = 0.0, 1e9, 1e9, 1e9
    for a in range(0, 360, 30):
        fr, ou = front_solid(a), output_solid(a)
        pn = unit_solid("F", a + 17.0, h_tip())
        free = max(free, vol(up(fr, fwd - 0.01) ^ st), vol(up(ou, fwd - 0.01) ^ st))
        d1 = min([d1] + [vol(up(fr, fwd + z) ^ st) for z in (0.3, 1.0, 2.0, 4.0, 8.0)])
        d2 = min([d2] + [vol(up(pn, fwd + G_AX + z) ^ up(fr, fwd)) for z in (0.3, 1.0, 2.0, 4.0)])
        d3 = min([d3] + [vol(up(ou, fwd + 0.1 + z) ^ st) for z in (0.3, 1.0, 2.0, 4.0)])
    return free, d1, d2, d3


def stop_loads():
    """손 10 N 이 앞을 막는 것들을 앞으로 미는 힘. 돌려줌: 바늘 끝을 당길 때 멈춤판, 견줌(반지름 5 고리였다면), 틀 손잡이를 당기고 옆으로 미는 몫이 가장 나쁘게 섞일 때 안내 고리 하나"""
    a, off = PL_RI, (Z_PTR[1] - Z_PTR[0])                  # 뒤는 폴 층 고리의 안쪽 가장자리에 닿는다고 봄(가장 불리)
    num = PUSH_N * math.hypot(PTR_R + a, off)
    guide = PUSH_N * math.hypot(HANDLE_X + A_STOP + GX, SK_HAN[2] - (Z_FB0 + Z_FF1) / 2) / (2 * GX)
    return num / (a + STOP_R), num / (a + K.RING_OD / 2), guide


# ═════════════════ 헛걸음(방향을 바꾼 뒤 바늘이 가만히 있는 동안) ═════════════════
def lost_cycle():
    """끝에서 끝까지 오갈 때: 한 행정에 피니언이 도는 각 P(놀음 뺌). 다음 행정 헛걸음 = (2P − 이번 헛걸음) 을 한 칸(45°)으로 나눈 나머지.
    → 두 행정 헛걸음의 합은 c 또는 c + 45 (c = 2P 를 45 로 나눈 나머지). 앞뒤 래칫의 위상 차이는 식에 들어가지 않음"""
    P = 2 * A_STOP / RP / DEG - backlash_deg()[1]
    c = (2 * P) % PITCH
    return P, c


# ═════════════════ 부품 목록 ═════════════════
PARTS = [
    dict(file="116-output.stl", label="출력 몸통(컵(속이 빈 그릇 모양 부분) + 뒤 래칫 + 관 + 앞 육각)", count=1, make=output_print,
         pose="컵 바닥을 바닥에 놓고 관이 위로 서게 뽑아요(받침(서포트, 허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="116-front.stl", label="앞 부품(앞 래칫 + 바늘 판)", count=1, make=front_print,
         pose="바늘 판(앞면)을 바닥에 놓고 래칫이 위로 서게 뽑아요(받침 없음)"),
    dict(file="116-stop.stl", label="넓은 멈춤판(앞 부품이 빠지지 않게 K8 꼬치 끝에 꼭 끼우는 판)", count=1, make=stop_print,
         pose="넓은 판을 바닥에 놓고 가운데 통이 위로 서게 뽑아요(받침 없음)"),
    dict(file="116-pinion-back.stl", label="뒤 피니언(얇은 것, 폴 한 몸)", count=1, make=unit_b_print,
         pose="휘는 팔이 있는 면을 바닥에 놓고 뽑아요(받침 없음, 피니언 밑의 빈 곳은 위가 비스듬한 천장)"),
    dict(file="116-pinion-front.stl", label="앞 피니언(두꺼운 것, 폴 한 몸)", count=1, make=unit_f_print,
         pose="휘는 팔이 있는 면을 바닥에 놓고 뽑아요(받침 없음, 피니언 밑의 빈 곳은 위가 비스듬한 천장)"),
    dict(file="116-frame.stl", label="틀(아랫랙 + 윗랙 + 막대 둘, 한 몸)", count=1, make=frame_print,
         pose="아랫랙이 있는 뒷면을 바닥에 놓고 뽑아요(받침 없음, 윗랙 밑은 비스듬한 면으로 받쳐요)"),
    dict(file="116-brake.stl", label="브레이크 판(휘는 팔 둘)", count=1, make=brake_print,
         pose="뒷면을 바닥에 놓고 뽑아요(받침 없음)"),
]

SKEWERS = [
    dict(len=SK_K8[0], count=1, use="출력 축(출력 몸통·피니언 둘·앞 부품이 이 둘레를 돌아요, 뒤로 4 mm)", at=[AX_H]),
    dict(len=SK_GD[0], count=2, use="틀 안내 + 브레이크 판(뒤로 1 mm)", at=list(GUIDE_H)),
    dict(len=SK_HAN[0], count=1, use="손잡이(틀 오른쪽 막대 구멍에 끝까지 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}                     # 안내 꼬치 둘
BUY = []


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="틀(가운데에 창이 뚫린 판)의 창 위쪽에는 윗랙(곧은 막대에 줄지어 난 톱니, 이가 아래를 봐요)이, 아래쪽에는 아랫랙(이가 위를 봐요)이 있어요. "
              "두 랙은 앞뒤로 다른 층에 있어서 윗랙은 앞 피니언(작은 톱니바퀴)과만, 아랫랙은 뒤 피니언과만 물려요. "
              "두 피니언은 출력 축 둘레를 헐겁게 돌고, 저마다 폴(래칫 이에 걸리는 작은 손가락)이 한 몸으로 붙어 있어요. "
              "폴은 휘는 팔 끝에 있어서, 래칫(한쪽으로만 걸리는 톱니바퀴, 출력 축에 붙어 있어요)의 이 사이로 들어가 있어요. "
              "틀을 오른쪽으로 밀면 윗랙이 앞 피니언을 시계 방향으로 돌리고, 앞 폴이 앞 래칫 이를 밀어 바늘이 시계 방향으로 돌아요. "
              "그동안 뒤 피니언은 반대로 돌고, 뒤 폴은 래칫 이의 비탈(기울어진 면)을 타고 넘어가며 딸깍거려요(헛돎). "
              "틀을 왼쪽으로 당기면 이번에는 뒤 폴이 밀고 앞 폴이 헛돌아서, 바늘은 여전히 시계 방향으로 돌아요. 크랭크 없이 왕복 운동이 한 방향 회전이 되는 거예요. "
              "브레이크(뒤판에 꽂은 판의 휘는 팔 두 개)는 출력 몸통의 컵 테두리를 살짝 눌러, 헛도는 폴이 바늘을 거꾸로 끌고 가지 못하게 해요. "
              f"방향을 바꾸면 처음 얼마 동안은 피니언만 돌고 바늘은 가만히 있어요(헛걸음). 새로 밀 폴은 래칫 이 한 칸(바늘로 {PITCH:g}도) 안의 아무 데나 있어요. "
              "그래서 다음 이에 닿을 때까지는 그냥 지나가야 해요. 헛걸음은 0에서 한 칸까지 그때그때 다르고, 오래 오가면 평균 반 칸쯤이에요.",
    steps=[
        "꼬치 자르기 표대로 잘라요(50 mm 1개, 45 mm 1개, 35 mm 2개). K8 구멍에 50 mm 꼬치를 앞에서 꽂아 뒤로 4 mm 나오게 하고, D8·R8 구멍에 35 mm 꼬치를 뒤로 1 mm 나오게 꽂아요.",
        "출력 몸통을 컵이 뒤판 쪽으로 오게 K8 꼬치에 끼워 뒤판까지 밀어요.",
        "브레이크 판을 휘는 팔 두 개가 위(출력 몸통 쪽)를 보게 들고, 양쪽 둥근 혹(볼록 나온 작은 돌기)의 구멍을 D8·R8 꼬치에 끼워 뒤판까지 밀어요. 팔 끝의 혹이 컵 테두리의 비스듬한 모서리를 타고 저절로 벌어져요.",
        "얇은 피니언을 휘는 팔이 있는 면이 뒤판 쪽으로 오게 출력 몸통의 관(가운데가 빈 기둥 모양 부분)에 끼우고, 살짝 돌리면서 끝까지 밀어요. 폴 끝은 래칫 끝의 비스듬한 면을 타고 저절로 들려요.",
        "틀을 손잡이 구멍이 오른쪽에 오게 들고, 양쪽 막대의 긴 구멍을 D8·R8 꼬치에 끼워 뒤판 쪽으로 밀어요. 아랫랙이 얇은 피니언에 물리지 않으면 피니언을 조금 돌려 맞춰요.",
        "두꺼운 피니언을 휘는 팔이 있는 면이 앞으로 오게 관에 끼우고, 윗랙에 물리도록 조금 돌려 맞추며 밀어요.",
        "앞 부품을 래칫이 뒤로 오게 들고, 가운데 육각 구멍을 관 끝의 육각에 맞춰 밀어요. 이번에도 앞 폴 끝이 비스듬한 면을 타고 저절로 들려요.",
        "넓은 멈춤판을 넓은 쪽이 뒤로 오게 들고 K8 꼬치 끝에 꼭 끼워요. 이 판이 앞 부품을 막아서 앞 부품과 앞 피니언이 빠지지 않아요. "
        "D8·R8 꼬치 앞 끝에는 얇은 고리를 1개씩 끼워요. 이 고리는 틀이 빠지지 않게 해요. 멈춤판과 앞 부품 사이, 고리와 틀 사이에는 종이 두 장 두께의 틈을 남겨요.",
        "45 mm 손잡이 꼬치를 틀 오른쪽 막대의 구멍에 끝까지 꽂아요. 손잡이를 잡고 틀을 좌우로 밀고 당기면 바늘이 늘 시계 방향으로 돌아요.",
    ],
    ask=["틀을 왼쪽 끝에서 오른쪽 끝까지 한 번 밀면 피니언은 몇 도 돌까요? 민 거리와 피니언 크기로 어림해 보고, 바늘이 실제로 돈 각과 견주어 봐요. 왜 바늘이 덜 돌까요?",
         "브레이크 판을 빼고 틀을 오가 보세요. 방향을 바꿀 때 바늘이 어떻게 움직이나요? 왜 그럴까요?"],
    simplify=[],
    note="출력 몸통은 컵 바닥을, 앞 부품은 바늘 판을, 멈춤판은 넓은 판을, 두 피니언은 휘는 팔이 있는 면을, 틀과 브레이크 판은 뒷면을 바닥에 놓고 뽑아요(모두 받침 없음). "
         "채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. 휘는 팔은 가늘어서 잘 휘어야 해요. 꼬치 굵기가 가게마다 달라서, 먼저 시험 조각으로 구멍을 골라요. "
         "틀이 뻑뻑하면 긴 구멍 안쪽을 사포로 다듬어요. 두 피니언은 두께가 달라요: 얇은 것이 뒤, 두꺼운 것이 앞이에요. "
         "한쪽 방향으로만 바늘이 안 돌면 그쪽 피니언을 뒤집어 끼운 거예요(휘는 팔이 있는 면이 얇은 것은 뒤판 쪽, 두꺼운 것은 앞쪽을 봐야 해요).",
)
GUIDE["simplify"] = [
    f"원본처럼 래칫 방식이에요(틀은 위아래로 옮겨 가지 않아요). 피니언 이 {Z_PIN}개, 모듈(이 크기를 나타내는 수) {MOD:g}, 래칫 이 {N_R}개, 랙 이 {RACK_N}개는 원본 그대로예요.",
    f"원본의 폴은 받침 핀에 매달려 무게로 걸리는데, 피니언과 함께 돌면서 무게 방향이 바뀌어 걸림이 들쭉날쭉해요. 그래서 폴을 피니언과 한 몸(한 덩어리)으로 뽑고, 휘는 팔(두께 {ARM_T:g} mm)이 폴 끝을 래칫 쪽으로 돌려보내게 했어요.",
    f"래칫을 키웠어요(래칫 이끝, 곧 이의 맨 끝의 반지름을 모델 {M_ROUT:g} mm 에서 {R_RT:g} mm 로). 꼬치가 가운데를 지나가야 해서 축을 지름 {2 * TUBE_R:g} mm 관(모델 축 지름 {2 * M_SHAFT_R:g} mm)으로 만들고, 래칫을 관 둘레를 두른 고리 모양으로 했어요.",
    f"축을 모델 자리(높이 {M_CY:g} mm)에서 {AX[1] - M_CY:g} mm 올려 구멍 K8 에 두었어요.",
    "모델에 없는 브레이크를 더했어요. 헛도는 폴이 래칫의 등(이의 뒤쪽 면)을 넘을 때 출력을 함께 끌고 가서, 방향을 바꿀 때마다 바늘이 조금씩 거꾸로 돌아가요(모의 계산으로 확인). 브레이크가 이것을 막아요. 원본에도 축을 붙잡는 멈춤 폴은 없어요.",
    f"랙과 피니언의 간격을 {CX:g} mm 넓혔어요(꼬치와 구멍의 놀음(헐거운 틈)에도 이가 끼지 않게). 틀 한쪽 끝까지 {A_STOP:g} mm(모델 {M_A:.2f} mm)로 조금 늘렸어요.",
    "틀은 한 몸으로 뽑아요. 윗랙이 뒤쪽 창 위로 떠 있는 곳은 뒤쪽을 비탈로 깎아 받침 없이 뽑혀요. 모델의 안내 블록(미끄러져 이끄는 작은 덩이) 대신 양쪽 막대의 긴 구멍이 꼬치 두 개에 끼워져 미끄러지고, 긴 구멍 끝이 꼬치에 닿아 끝을 정해요.",
    "원본에는 없는 바늘을 앞에 달아 출력 축이 도는 것을 보이게 했고, 틀 오른쪽 막대에 손잡이 꼬치를 꽂아 손으로 틀을 밀고 당기게 했어요.",
    f"앞 부품은 얇은 고리 대신 넓은 멈춤판(지름 {2 * STOP_R:g} mm)으로 막아요. 앞 부품 가운데의 육각 구멍이 고리보다 커서 고리로는 막을 수 없어요. 판이 넓으면 바늘 끝을 앞으로 당겨도 잘 밀려나지 않아요.",
]


# ═════════════════ 그림 ═════════════════
def _plan_pinion(i, X):
    return trg(rotg(pinion_outline().difference(circ(HUB_RI)), pin_ang(i, X)), *AX)


def _plan_plate(i, X, s):
    ph, u, h = state_at(X, s)
    arm, fin = (arm_poly(), finger_local()) if h[i] <= 1e-9 else plate_deflected(_hq(h[i]), parts=True)
    g = unary_union([plate_ring(), arm, fin]).buffer(0)
    return trg(rotg(g, ph[i]), *AX)


def _plan_front(s):
    return trg(rotg(ptr_plan().difference(circ(K.TURN_D / 2)), s), *AX)


def _frame_plan():
    return unary_union([front_plan(), back_ring_plan(), bars_plan()]).difference(slots_plan()).difference(K.fit_hole(HANDLE_X, 0.0)).buffer(0)


def _plan_frame(X):
    return trg(_frame_plan(), AX[0] + X, AX[1])


def _plan_cup():
    return trg(annulus(*CUP_R), *AX)


def draw():
    C_ = K.D.C
    X_p = 6.0
    s_p = pin_ang("F", X_p) + rho_face()
    f = K.Fig(1400, 800)
    f.at(700, 690, 3.6)
    f.text(20, 28, f"{NO:03d} 크랭크 대신 쓰는 이중 랙 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.printed(brake_plan(BRK_PRE), 0.9, hatch="hp2")
    f.printed(_plan_cup(), 0.9)
    f.path(_plan_frame(-A_STOP), "none", C_["part_s"], 1.0, 1.0, "5 3")
    f.printed(_plan_frame(X_p), 0.85)
    f.printed(_plan_pinion("F", X_p), 0.95, hatch="hp2")
    f.printed(_plan_plate("F", X_p, s_p), 0.95)
    f.printed(_plan_front(s_p), 0.55, hatch="hp2")
    f.path(circ(STOP_R, AX), "#dbe3ec", "#475569", 1.0, 0.45)
    f.path(circ(STOP_HUB, AX), "#cbd5e1", "#475569", 1.0, 0.9)
    for p, h in zip(GUIDE_P, GUIDE_H):
        f.skewer_end(*p, name=h, dy=-9)
    f.skewer_end(*AX, name="")
    f.skewer_end(*handle_xy(X_p), name="")
    f.text(AX[0] + 3, AX[1] - 6, AX_H, "hn", "start")
    f.arc_arrow(AX[0], AX[1], PTR_R + 5, 120, 60)
    f.line(AX[0] - 30, 150, AX[0] + 30, 150, "arr", True, True)
    f.text(AX[0], 153, "틀을 좌우로 밀고 당겨요", "s")
    # 이름표: 왼쪽은 왼쪽 것, 오른쪽은 오른쪽 것만, 위에서 아래 차례(선이 서로 엇갈리지 않게)
    LX = K.BOARD_X[1] + 3.0
    f.label(-22 + X_p, AX[1] + Y_ROOT + 2.0, -LX, 140, "틀(윗랙 + 아랫랙 + 막대 둘)", "end")
    f.label(-A_STOP - BAR_END + 1.0, AX[1] - BAR_HH + 1.0, -LX, 104, "점선 = 틀이 왼쪽 끝에 갔을 때", "end")
    f.label(-PAD_X - 14, AX[1] - 23.0, -LX, 70, "출력 몸통 컵", "end")
    f.label(-BRK_ROOT + 2, BRK_Y0, -LX, 46, "브레이크 판(휘는 팔 둘)", "end")
    f.label(AX[0] + 18, AX[1] + 28, LX, 150, "바늘은 늘 시계 방향", "start")
    f.label(AX[0] + ARM_R * 0.94, AX[1] + ARM_R * 0.4, LX, 130, "앞 피니언 + 폴(한 몸)", "start")
    f.label(AX[0] - 12, AX[1] + 12, -LX, 122, "넓은 멈춤판(맨 앞)", "end")
    hx = handle_xy(X_p)
    f.label(hx[0] + 2, hx[1] + 2, LX, 112, "손잡이 꼬치(오른쪽 막대)", "start")
    f.label(GX + 1.5, AX[1] - SL_HW + 0.5, LX, 64, "긴 구멍(끝이 꼬치에 닿아 멈춤)", "start")
    K.notes(f, 705, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품. 틀은 양쪽 막대의 긴 구멍이 D8·R8 꼬치에 끼워져 미끄러지고, 긴 구멍 끝이 꼬치에 닿는 곳이 끝이에요.",
        f"● 틀을 끝에서 끝까지({2 * A_STOP:.1f} mm) 밀면 피니언이 약 {2 * A_STOP / RP / DEG:.0f}° 돌아요. 방향을 바꾸면 처음 조금은 헛걸음이에요(바늘이 가만히 있어요).",
        "● 앞 폴은 틀을 오른쪽으로 밀 때, 뒤 폴은 왼쪽으로 당길 때 래칫을 밀어요. 브레이크가 컵 테두리를 눌러 출력이 거꾸로 끌려가지 않아요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 크랭크 대신 쓰는 이중 랙 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1200, 960)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 7가지(7개) + 꼬치 자르기 표", "h", "start", px=True)
    g.at(330, 170, 2.7)
    g.printed(_frame_plan(), 1.0)
    g.path(rack_teeth(False), "none", C_["part_s"], 1.0, 1.0, "3 2")
    g.dimension(-BAR_END, -HY - 5, BAR_END, -HY - 5, f"{2 * BAR_END:.0f}", (0, 15))
    g.text(0, HY + 5, f"틀 1개(윗랙·아랫랙 이 {RACK_N}개씩, 두께 {Z_FF1 - Z_FB0:.1f}, 점선 = 뒤 층 아랫랙)", "s")
    g.text(HANDLE_X, -BAR_HH - 6, "손잡이 구멍", "s")
    g.text(-GX, -BAR_HH - 6, "긴 구멍", "s")
    g.at(330, 470, 2.7)
    g.printed(trg(brake_plan(0.0), 0.0, -AX[1] + 20.0), 1.0, hatch="hp2")
    g.text(0, 20.0 + AX[1] - AX[1] + 9, f"브레이크 판 1개(휘는 팔 두께 {BRK_T:g}, 혹 구멍 = D8·R8)", "s")
    g.at(800, 200, 4.0)
    g.printed(pinion_outline().difference(circ(HUB_RI)), 0.5, hatch="hp2")
    g.printed(plate_plan_rest(), 1.0)
    g.text(0, ARM_R + 6, f"뒤 피니언 1개(얇음, 두께 {Z_GB[1] - Z_PLB[0]:.1f})", "s")
    g.at(1040, 200, 4.0)
    g.printed(pinion_outline().difference(circ(HUB_RI)), 0.5, hatch="hp2")
    g.printed(plate_plan_rest(), 1.0)
    g.text(0, ARM_R + 6, f"앞 피니언 1개(두꺼움, 두께 {Z_PLF[1] - Z_GF[0]:.1f})", "s")
    g.text(-120, -ARM_R - 9, "두 피니언 모두 휘는 팔이 있는 면을 바닥에 놓고 뽑아요", "s")
    g.at(800, 500, 3.4)
    g.printed(circ(CUP_R[1]).difference(circ(K.TURN_D / 2)), 0.6)
    g.printed(ratchet_plan(), 1.0, hatch="hp2")
    g.path(K.hex_shape(0, 0, HEX), "none", C_["part_s"], 1.2, 1.0, "3 2")
    g.text(0, CUP_R[1] + 5, f"출력 몸통 1개(래칫 이 {N_R}개)", "s")
    g.at(1040, 500, 3.4)
    g.printed(ptr_plan().difference(circ(K.TURN_D / 2)), 0.7)
    g.printed(ratchet_plan(), 1.0, hatch="hp2")
    g.text(0, PTR_R + 5, "앞 부품 1개(바늘)", "s")
    g.at(800, 730, 2.6)
    g.printed(circ(STOP_R).difference(circ(K.FIT_D / 2)), 0.7)
    g.printed(circ(STOP_HUB).difference(circ(K.FIT_D / 2)), 1.0, hatch="hp2")
    g.text(0, STOP_R + 5, f"넓은 멈춤판 1개(지름 {2 * STOP_R:g}, 두께 {STOP_T:g}, 통까지 {STOP_L:g})", "s")
    y0 = 820
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2)."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 크랭크 대신 쓰는 이중 랙 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    s0 = pin_ang("F", 0.0) + rho_face()
    base = [("뒤판", K.BOARD_T, "board")]
    brk = brake_plan(BRK_PRE)
    cup = unary_union([_plan_cup(), trg(rotg(ratchet_plan(), s0), *AX)])
    pR = unary_union([_plan_pinion("R", 0.0), _plan_plate("R", 0.0, s0)])
    fr = _plan_frame(0.0)
    pF = unary_union([_plan_pinion("F", 0.0), _plan_plate("F", 0.0, s0)])
    fp = _plan_front(s0)
    sk_all = [AX_H] + list(GUIDE_H)
    st = GUIDE["steps"]
    steps = [
        dict(cap=st[0], sk=sk_all),
        dict(cap=st[1], new=[cup], sk_old=sk_all,
             stack=base + [("컵", Z_CUP1, "new")], stack_title="K8 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=st[2], new=[brk], old=[cup], sk_old=sk_all),
        dict(cap=st[3], new=[pR], old=[brk, cup], sk_old=sk_all,
             stack=base + [("출력 몸통 바닥", Z_DISC_B[1], "old"), ("폴 층", T_PL, "new"), ("얇은 피니언", Z_GB[1] - Z_GB[0], "new")], stack_title="K8 꼬치 옆모습"),
        dict(cap=st[4], new=[fr], old=[brk, cup, pR], sk_old=sk_all),
        dict(cap=st[5], new=[pF], old=[brk, fr], sk_old=sk_all,
             stack=base + [("얇은 피니언까지", Z_GB[1], "old"), ("두꺼운 피니언", Z_GF[1] - Z_GF[0], "new"), ("폴 층", T_PL, "new")], stack_title="K8 꼬치 옆모습"),
        dict(cap=st[6], new=[fp], old=[brk, fr, pF], sk_old=sk_all,
             stack=base + [("앞 폴 층까지", Z_PLF[1], "old"), ("앞 부품", Z_PTR[1] - Z_PLF[1], "new")], stack_title="K8 꼬치 옆모습"),
        dict(cap=st[7], new=[circ(STOP_R, AX).difference(K.fit_hole(*AX))] + [circ(K.RING_OD / 2 - 0.3, p) for p in GUIDE_P], old=[brk, fr, fp], sk_old=sk_all,
             stack=base + [("앞 부품까지", Z_PTR[1], "old"), ("", Z_STOP[0] - Z_PTR[1], "gap"), ("멈춤판", STOP_L, "new")], stack_title="K8 꼬치 옆모습"),
        dict(cap=st[8], old=[brk, _plan_frame(A_STOP / 2), fp, circ(STOP_R, AX)], sk_old=sk_all, sk=[],
             arrows=[(AX[0] - 20, 150, AX[0] + 20, 150), (AX[0] + 20, 143, AX[0] - 20, 143)], spin=[(AX[0], AX[1], PTR_R + 4, 120, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 크랭크 대신 쓰는 이중 랙 — 만드는 순서", steps,
                        cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def nob_back():
    return max(r["back"] for r in sim_stats()[1])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def check():
    rows = []
    # 1 자리
    names = [K.name_of(*K.hole(h)) for h in (AX_H,) + GUIDE_H]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", all(names),
                      f"출력 축 {AX_H}(모델 축 높이 {M_CY:g} 에서 {AX[1] - M_CY:+.1f} mm), 틀 안내·브레이크 판 {'·'.join(GUIDE_H)}"))
    # 2 원본 요지
    ok2 = Z_PIN == 12 and abs(MOD - 0.05 * K.UNIT) < 1e-9 and N_R == M_N_R and RACK_N == M_RACK_T and Z_RB[1] <= Z_MID and zu(Y_ROOT) >= Z_MID
    rows.append(K.row("원본 요지: 래칫 방식(틀은 위아래로 안 옮김), 두 랙은 다른 층, 피니언 이 12·모듈 2.5(모델 0.05), 래칫 이 8, 랙 이 9", ok2,
                      f"한 쪽 끝까지 {A_STOP:g} mm(모델 {M_A:.2f}): 피니언 {A_STOP / RP / DEG:.1f}°(래칫 한 칸 {PITCH:g}°). 아랫랙 층 {Z_RB[0]:.2f}~{Z_RB[1]:.2f}(뒤 피니언 {Z_GB[0]:.2f}~{Z_GB[1]:.2f}), "
                      f"윗랙 층 {Z_MID:.2f}~{Z_FF1:.2f}(앞 피니언 {Z_GF[0]:.2f}~{Z_GF[1]:.2f})"))
    # 3 랙·피니언
    bad3, bl_all = [], []
    for side in "FR":
        for off in [(0.0, 0.0), (0.0, 0.5), (0.0, -0.5), (0.5, 0.0), (-0.5, 0.0), (0.4, 0.4), (-0.4, -0.4)]:
            for i in range(-26, 27):
                X = A_STOP * i / 26
                r = mesh_free(side, X, off)
                if r is None or r[1] - r[0] < 0.3:
                    bad3.append(f"{side} {off} {X:.1f}")
                else:
                    bl_all.append(r[1] - r[0])
    rows.append(K.row("랙과 피니언: 틀이 끝에서 끝까지 가는 동안(53 자리) 축이 0.5 mm 비켜도 이가 겹치지 않고, 놀음이 늘 0.3° 넘게 남음(실제 윤곽)", not bad3,
                      "; ".join(bad3[:4]) if bad3 else f"놀음(피니언 각) {min(bl_all):.2f}~{max(bl_all):.2f}°, 가운데 {backlash_deg()[0]:.2f}°(틀 {backlash_deg()[0] * DEG * RP:.2f} mm). 랙 피치선을 {CX:g} mm 띄움"))
    # 4 폴
    tb = lift_table()
    hmax = max(tb)
    h_hand = h_tip() + 0.15
    sig = arm_stress(h_hand)
    k = 1.0 / compliance()
    strain = sig / E_PLA * 100
    ok4 = all(x is not None for x in tb) and sig < 15.0 and h_seat() == 0.0 and ARM_T >= 1.2 * 1.1 and R_RT - R_FIN0 >= 1.5
    rows.append(K.row("폴: 휘는 팔이 폴 끝을 래칫 이 사이로 돌려보냄, 쉬는 자세에서 팔이 휘지 않음(오래 눌려 처질 일 없음), 이끝을 넘을 때까지 들어도 응력 15 아래, 팔 두께 1.2 의 1.1배 이상", ok4,
                      f"실제 윤곽으로 폴 끝이 겹치지 않는 가장 낮은 들림을 잼: 이 사이에 있을 때 {h_seat():.2f} mm(폴 끝이 이골 위 {FIN_REST:g} mm 에 떠 팔이 곧음), "
                      f"이끝 {hmax:.2f} mm(그때 누르는 힘 {hmax * k:.2f} N). {h_hand:.2f} mm 들 때 응력 {sig:.1f}, 굽힘 변형률 {strain:.2f}%(2% 아래, 되풀이 휨은 응력 15 아래로 봄). "
                      f"팔은 판 모양 그대로 바닥에 눕혀 뽑아 층 결을 따라 휘어요. 이 면에 걸리는 깊이 {R_RT - R_FIN0:.1f} mm"))
    # 5 시간 흉내
    srows, nob = sim_stats()
    skip = sum(r["skip"] for r in srows)
    back = max(r["back"] for r in srows)
    depth = min(r["depth"] for r in srows)
    lost = [x for r in srows for x in r["lost"]]
    air = max(r["air"] for r in srows)
    per = {kind: min(r["fwd"] / max(1, r["strokes"]) for r in srows if r["kind"] == kind) for kind, _ in SIM_CASES}
    fwd_ok = all(r["fwd"] > 0 for r in srows)
    ok5 = skip == 0 and back <= 0.2 and depth >= 1.5 and fwd_ok and min(nob[i]["back"] for i in range(len(nob))) > 2.0
    rows.append(K.row("시간 흉내(빠르기·마찰·놀음): 방향을 바꿀 때 새 폴이 늘 이골 깊이 걸리고(이 건너뜀 0), 출력은 거꾸로 0.2° 넘게 안 감", ok5,
                      f"손이 미는 틀 자리 → 랙·피니언(실제 윤곽에서 잰 놀음 {backlash_deg()[0]:.1f}°·{backlash_deg()[1]:.1f}°) → 폴 끝(실제 윤곽에서 잰 들림 표, 휘는 팔 용수철 {k:.2f} N/mm, 폴 무게 {masses()['m_p']:.2f} g) "
                      f"→ 축(입체에서 잰 관성, 브레이크, 굴대 마찰)을 0.06 밀리초 걸음으로 풀었어요. {len(srows)}번(" + ", ".join(nm for _, nm in SIM_CASES) + f" × 마찰 0.3·0.5 × 처음 폴 자리 4 × 놀음 2): "
                      f"이 건너뜀 {skip}, 거꾸로 간 가장 큰 각 {back:.2f}°, 걸릴 때 가장 얕은 물림 {depth:.2f} mm, 폴이 공중에 뜬 가장 긴 때 {air * 1000:.1f} 밀리초, "
                      f"헛걸음 {min(lost):.1f}~{max(lost):.1f} mm. 한 행정에 바늘(가장 적을 때) " + ", ".join(f"{nm.split('(')[0]} {per[kind]:.0f}°" for kind, nm in SIM_CASES)
                      + f". 브레이크를 빼면 방향을 바꿀 때마다 바늘이 {nob_back():.1f}° 거꾸로 감(그래서 브레이크를 둠)"))
    # 6 이끝 충돌
    kn = knife_stats()
    caught = [d_ for _, _, _, d_ in kn if d_ < 9.0]
    ok6 = all(sk_ == 0 for _, _, sk_, _ in kn) and caught and min(caught) >= 1.5
    rows.append(K.row("넘어가는 순간: 헛돌던 폴이 이끝을 막 넘은 바로 뒤 빠르게(300 mm/초) 방향을 바꿔도 이끝끼리 부딪거나 건너뛰지 않음", ok6,
                      f"틀을 {kn[0][1]:.2f}~{kn[-1][1]:.2f} mm 밀다 곧바로 되돌리는 {len(kn)}번(마찰 0.3·0.5, 0.02 밀리초 걸음): 건너뜀 {sum(s_ for _, _, s_, _ in kn)}, "
                      f"걸릴 때 물림 {min(caught) if caught else 0:.2f}~{max(caught) if caught else 0:.2f} mm"))
    # 7 잠김
    lk, fr_ = lock_check()
    ok7 = all(v_ > 0.05 for v_ in lk.values()) and all(a_ <= TOL for _, a_, _ in fr_)
    rows.append(K.row("두 폴이 다 걸린 자리: 출력을 거꾸로 돌리면 두 폴이 다 막고, 틀은 좌우 어느 쪽으로도 움직임(이중 물림 잠김 없음, 실제 윤곽)", ok7,
                      ", ".join(f"{k_} 0.5° 에서 겹침 {v_:.2f} 제곱 mm(막힘)" for k_, v_ in lk.items()) + "; "
                      + ", ".join(f"틀 {dX:+.1f} mm: 헛도는 폴을 {h_:.2f} mm 들면 겹침 {a_:.5f}" for dX, a_, h_ in fr_)))
    # 8 브레이크
    drag = {mu: max(r["maxdrag"] for r in srows if r["mu"] == mu) for mu in MUS}
    d_lo = brake_play() - BRK_TOL
    combos = {(mb, mp): brake_force(mb, d_lo)[1] / drag[mp] for mb in MUS for mp in MUS}
    worst_c = min(combos, key=combos.get)
    bad = sim_bad_pair()
    back_bad = max(r["back"] for r in bad)
    skip_bad = sum(r["skip"] for r in bad)
    sig_b = brake_stress(BRK_PRE + 0.1)
    need_ratio = 1.4
    ok8 = min(combos.values()) >= need_ratio and back_bad <= 0.2 and skip_bad == 0 and sig_b < 15.0 and brake_play() - BRK_TOL > 0.6
    rows.append(K.row(f"브레이크: 브레이크·폴 마찰이 서로 나쁜 짝(0.3·0.5)이고 누름이 출력 오차 {BRK_TOL:g} mm 만큼 덜 되어도 끄는 비틀림의 {need_ratio:g}배 넘게 붙잡고, 그때 흉내에서도 바늘이 거꾸로 0.2° 넘게 안 감", ok8,
                      f"누름 끝 겹침 {BRK_PRE:g} mm 에서 꼬치 놀음을 빼면 {brake_play():.2f} mm, 오차를 빼면 {d_lo:.2f} mm(팔 하나 {brake_force(0.3, d_lo)[0]:.2f} N). "
                      + ", ".join(f"브레이크 {mb:g}·폴 {mp:g}: {v_:.2f}배" for (mb, mp), v_ in combos.items())
                      + f" (가장 나쁜 짝 브레이크 {worst_c[0]:g}·폴 {worst_c[1]:g}). 끄는 비틀림은 흉내에서 잰 봉우리(마찰 0.3: {drag[0.3]:.1f}, 0.5: {drag[0.5]:.1f} N·mm). "
                      f"두 힘 다 출력한 휘는 팔에서 나와 플라스틱 굳기가 달라도 비율은 같아요. 나쁜 짝으로 {len(bad)}번 흉내: 거꾸로 {back_bad:.2f}°, 건너뜀 {skip_bad}. "
                      f"팔 길이 {BRK_L:g}, 두께 {BRK_T:g}, {BRK_PRE + 0.1:.1f} mm 눌러도 응력 {sig_b:.1f}"))
    # 9 틀 안내
    lmu, where = lock_mu_guides()
    hf = hand_force()
    ok9 = lmu >= 1.4 * max(MUS) and all(math.isfinite(hf[mu][0]) and hf[mu][0] < 10.0 for mu in MUS)
    rows.append(K.row(f"틀 안내: 손 힘이 15° 기울어도 막대가 꼬치 둘에서 끼지 않음(잠기기 시작하는 마찰 계수 {1.4 * max(MUS):g} 이상), 미는 힘 10 N 아래", ok9,
                      f"정면(긴 구멍 위·아래 변)과 위에서 본 평면(브레이크 판 혹·안내 고리)에서 닿는 곳 둘을 고르는 모든 경우로 힘 평형을 풀었어요. 잠기기 시작하는 마찰 계수 {lmu:.2f}"
                      f"(틀 {where[0]:+.1f}, {where[1]}, 기울기 {where[2]:+.0f}°). 틀 {frame_mass():.0f} g. "
                      + ", ".join(f"마찰 {mu:g}: 랙이 막는 힘 {hf[mu][2]:.2f} N(축 비틀림 {hf[mu][1]:.1f}, 그중 브레이크 {brake_force(mu)[1]:.1f}) → 손 힘 {hf[mu][0]:.2f} N" for mu in MUS)))
    # 10 겹침
    bad10, worst, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 틀 다섯 자리 × 축 다섯 각, 폴은 실제 들림), 부품 쌍마다 따로", not bad10,
                      "; ".join(bad10[:5]) if bad10 else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f} 세제곱 mm(출력 몸통·앞 부품·피니언 둘·틀·손잡이·꼬치·멈춤판·고리·브레이크 판·뒤판·바닥판)"))
    # 11 조립 경로
    ap, lifts = assembly_paths()
    cs = cam_slope()
    ok11 = all(v_ <= 0.01 for _, v_ in ap) and max(cs.values()) <= 1.3 and lifts[2] <= BRK_PRE + 0.05 and lifts[3] <= h_tip() + 0.05 and lifts[6] <= h_tip() + 0.05
    rows.append(K.row("조립 순서대로 부품을 앞에서 밀어 넣을 때 이미 끼운 것에 막히지 않음(입체 경로). 폴 끝·브레이크 누름 끝은 비탈을 타고 저절로 들림(손으로 들지 않음)", ok11,
                      "; ".join(f"{nm} {v_:.3f}" for nm, v_ in ap)
                      + f". 래칫 들머리 45° 비탈(이끝만 {CH_Z:.1f} mm 깎음, 이 면·이골은 그대로)로 폴 끝이 가장 크게 들리는 양 뒤 {lifts[3]:.2f}·앞 {lifts[6]:.2f} mm, "
                        f"밀어 넣는 1 mm 에 들리는 양 가장 큰 것 뒤 {cs['B']:.2f}·앞 {cs['F']:.2f} mm(45° 비탈쯤). 컵 비탈({CUP_CH:g} mm)로 브레이크 누름 끝이 {lifts[2]:.2f} mm 벌어짐(1 mm 에 {cs['brake']:.2f} mm)"))
    # 12 손잡이
    gap = 14.0
    tip = SK_HAN[2]
    others = [m for _, m in statics()] + [output_solid(0.0), front_solid(0.0)]
    for X in np.linspace(-A_STOP, A_STOP, 7):
        hx, hy = handle_xy(float(X))
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        for o in others + [frame_solid(float(X))]:
            if _bb_hit(finger, o, 14.0):
                gap = min(gap, finger.min_gap(o, 14.0))
    y_low = AX[1] - K.SKEWER_D / 2
    ok12 = HANDLE_DEPTH >= 8 and tip <= 60 and gap >= 12 and y_low - K.BASE_TOP >= 12
    rows.append(K.row("손잡이: 손이 움직이는 것은 틀(손잡이 꼬치는 틀 오른쪽 막대에 꽂음), 꼬치 8 mm 이상 물림, 끝이 뒤판 앞 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 다른 부품과 12 mm 이상", ok12,
                      f"손잡이 꼬치 {SK_HAN[1]:.2f}~{tip:.2f}(막대에 {HANDLE_DEPTH:g} mm 물림), 틀이 끝에서 끝까지 가는 7 자리에서 손가락 원기둥과 가장 가까운 것 {gap:.1f} mm{'(14 mm 안에 아무것도 없음)' if gap >= 14.0 else ''}, 바닥판 위 {y_low - K.BASE_TOP:.0f} mm"))
    # 13 앞뒤 쌓기·기울기
    LB = Z_GB[1] - Z_PLB[0]
    LF = Z_PLF[1] - Z_GF[0]
    tiltB = 2 * (HUB_RI - TUBE_R) / LB
    tiltF = 2 * (HUB_RI - TUBE_R) / LF
    r_arm = ARM_R + ARM_T / 2 + h_tip() + 0.2
    needs = {"뒤 폴 층-틀 뒷면": 2 * G_AX + tiltB * r_arm, "앞 폴 층-틀 앞면": 2 * G_AX + tiltF * r_arm + FRAME_PLAY,
             "뒤 피니언-윗랙 비탈": 2 * G_AX + tiltB * RA + FRAME_PLAY, "앞 피니언-아랫랙": 2 * G_AX + tiltF * RA + FRAME_PLAY}
    gaps13 = {"뒤 폴 층-틀 뒷면": Z_FB0 - Z_PLB[1], "앞 폴 층-틀 앞면": Z_PLF[0] - Z_FF1,
              "뒤 피니언-윗랙 비탈": zu(REACH) - Z_GB[1], "앞 피니언-아랫랙": Z_GF[0] - Z_RB[1]}
    ok13 = all(gaps13[k_] >= 1.1 * needs[k_] for k_ in needs) and Z_CUP1 <= Z_FB0 - STACK_SLACK - 0.3 \
        and SK_K8[2] - Z_STOP[1] >= 3 and SK_GD[2] - Z_GRING[1] >= 3 and BOSS_Z[1] < Z_FB0
    rows.append(K.row("앞뒤(z) 쌓기: 도는 부품과 틀 사이가 (앞뒤 밀림 + 굴대 틈 기울기 + 틀 놀음)의 1.1배 넘음, 꼬치가 멈춤판·고리 앞으로 3 mm 넘게 나옴", ok13,
                      ", ".join(f"{k_} {gaps13[k_]:.2f}(필요 {needs[k_]:.2f})" for k_ in needs)
                      + f". 기울기 뒤 {math.degrees(tiltB):.2f}°·앞 {math.degrees(tiltF):.2f}°, 들린 팔 바깥 반지름 {r_arm:.1f}. 컵 앞 {Z_CUP1:.2f} < 틀 뒷면 {Z_FB0:.2f}, 브레이크 혹 앞 {BOSS_Z[1]:.2f}. "
                      f"뒤 원판 {Z_DISC_B[1]:g} · 뒤 폴 층 {Z_PLB[0]:g}~{Z_PLB[1]:g} · 뒤 피니언 ~{Z_GB[1]:.2f} · 앞 피니언 ~{Z_GF[1]:.2f} · 앞 폴 층 ~{Z_PLF[1]:.2f} · 바늘 판 ~{Z_PTR[1]:.2f} · "
                      f"K8 멈춤판 {Z_STOP[0]:.2f}~{Z_STOP[1]:.2f} · K8 꼬치 끝 {SK_K8[2]:g}, 안내 고리 {Z_GRING[0]:.2f}~{Z_GRING[1]:.2f} · 안내 꼬치 끝 {SK_GD[2]:g}"))
    # 14 꼬치 길이
    ok14 = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and all(abs((z1 - z0) - Ln) < 1e-9 for Ln, z0, z1 in (SK_K8, SK_GD, SK_HAN)) \
        and max(SK_K8[2], SK_GD[2]) <= 40 and SK_HAN[2] <= 60 and SK_GD[1] < -K.BOARD_T and SK_K8[1] < -K.BOARD_T
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에 꽂는 꼬치는 앞으로 40 mm 이내·뒤로 나옴, 손잡이 끝 60 mm 이내", ok14,
                      f"K8 {SK_K8[0]}({SK_K8[1]:g}~{SK_K8[2]:g}), 안내 {SK_GD[0]}({SK_GD[1]:g}~{SK_GD[2]:g}), 손잡이 {SK_HAN[0]}"))
    # 15 구멍
    hr = {}
    hr["출력 관(도는)"] = (_hole_r(output_local(), 10.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["손잡이 구멍(꼭 낌)"] = (_hole_r(frame_local(), Z_FF1 - 3.0, (HANDLE_X, 0.0)), K.FIT_D / 2)
    hr["브레이크 혹(꼭 낌)"] = (_hole_r(brake_solid(0.0), 6.0, GUIDE_P[1]), K.FIT_D / 2)
    hr["멈춤판(꼭 낌)"] = (_hole_r(stop_local(), Z_STOP[0] + 4.0, (0.0, 0.0)), K.FIT_D / 2)
    ok15 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    hb = _hole_r(frame_local(), Z_FF1 - HANDLE_DEPTH - 0.5, (HANDLE_X, 0.0))
    sl = K.D.man_slice(frame_local(), (Z_FB0 + Z_FF1) / 2)
    sl_w = 2 * Point(GX, 0.0).distance(sl.boundary)
    hub_gap = HUB_RI - TUBE_R
    hex_gap = K.D.man_slice(front_local(), Z_HEX[0] + 1.0).distance(K.D.man_slice(output_local(), Z_HEX[0] + 1.0))
    rows.append(K.row("꼬치·관이 구멍에 들어감(부품을 잘라 잼), 손잡이 구멍은 바닥이 막힘, 긴 구멍 폭 = 꼬치 + 0.4, 피니언 굴대 틈 한쪽 0.2, 육각 틈 0.2",
                      ok15 and hb == 0.0 and abs(sl_w - 2 * SL_HW) < 0.06 and abs(hub_gap - 0.2) < 1e-6 and 0.15 < hex_gap <= 0.21,
                      ", ".join(f"{k_} 지름 {2 * a:.2f}" for k_, (a, b) in hr.items()) + f", 긴 구멍 폭 {sl_w:.2f} — 꼬치 {K.SKEWER_D:g}; 피니언 구멍 {2 * HUB_RI:g} / 출력 관 {2 * TUBE_R:g}, 육각 틈 {hex_gap:.2f}"))
    # 16 살 두께
    walls = {}
    walls["틀 앞 층(창)"] = K.min_wall(front_plan().difference(rack_teeth(True)))
    walls["틀 뒤 층(창)"] = K.min_wall(back_ring_plan())
    walls["막대(긴 구멍·손잡이 구멍)"] = K.min_wall(K.D.man_slice(frame_local(), Z_FF1 - 3.0).intersection(box(WX - 1.0, -40, 120, 40)))
    walls["막대 주머니 벽"] = POCKET_WALL
    walls["출력 관"] = K.min_wall(K.D.man_slice(output_local(), 10.0))
    walls["래칫 고리(이골~안)"] = R_RR - R_RIN
    walls["컵 테두리"] = CUP_R[1] - CUP_R[0]
    walls["피니언 허브(폴 층)"] = HUB_RO - HUB_RI
    walls["폴 층 고리"] = PL_RO - PL_RI
    cav_top = K_SL * ((PL_RI + 0.1 - (HUB_RO - 0.1)) / 2)
    walls["피니언 빈 곳 천장 위 살(뒤)"] = (Z_GB[1] - Z_PLB[1]) - cav_top
    walls["바늘 판"] = K.min_wall(K.D.man_slice(front_local(), Z_PTR[0] + 1.0))
    walls["멈춤판"] = STOP_T
    walls["멈춤판 통(꼬치 구멍 둘레)"] = K.min_wall(K.D.man_slice(stop_local(), Z_STOP[1] - 1.0))
    walls["브레이크 판"] = K.min_wall(brake_plan(0.0).intersection(box(-120, 0, 120, BODY_Y[1] + 0.5)).union(brake_body_plan()).difference(unary_union([K.fit_hole(*p) for p in GUIDE_P])))
    walls["폴 끝 폭"] = FIN_W
    wmin = min(walls.values())
    flex = {"폴 휘는 팔": ARM_T, "브레이크 휘는 팔": BRK_T}
    rows.append(K.row("살 두께 2 mm 이상(부품을 잘라 잼), 용수철로 휘는 팔만 1.2 이상", wmin >= K.MIN_WALL - 1e-6 and min(flex.values()) >= 1.2,
                      ", ".join(f"{k_} {v_:.1f}" for k_, v_ in walls.items()) + "; 휘는 팔 " + ", ".join(f"{k_} {v_:g}" for k_, v_ in flex.items())))
    # 17 힘 길
    fp_, T = force_path()
    lay = {k_: v_ for k_, v_ in fp_.items() if "층 사이" in k_}
    pl_ = {k_: v_ for k_, v_ in fp_.items() if "층 사이" not in k_ and "대나무" not in k_}
    bam = {k_: v_ for k_, v_ in fp_.items() if "대나무" in k_}
    ok17 = all(v_ < 10.0 for v_ in lay.values()) and all(v_ < 12.0 for v_ in pl_.values()) and all(v_ < 30.0 for v_ in bam.values())
    rows.append(K.row("손 10 N 이 지나가는 길(바늘을 억지로 거꾸로, 틀을 끝 멈춤에 밀 때): 층 사이 10 아래, 판 방향 12 아래, 대나무 꼬치 30 아래(가장 가는 꼬치 4.8)", ok17,
                      f"바늘 끝에 10 N = 비틀림 {T:.0f} N·mm 를 한 폴이 다 받는다고 봄(폴 끝과 이 면이 온 두께로 닿는 길이 {FULL_C:.2f} mm): " + ", ".join(f"{k_} {v_:.1f}" for k_, v_ in fp_.items())
                      + f". 출력 관은 지름 {2 * TUBE_R:g} 로 굴대 기준 지름 8 보다 굵어요"))
    # 17b 앞으로 빠지지 않음
    fr0, d1, d2, d3 = front_hold()
    v_st, v_rg, v_gd = stop_loads()
    s_fl = v_st * (STOP_R - STOP_HUB) * 6 / (2 * math.sqrt(STOP_R ** 2 - STOP_HUB ** 2) * STOP_T ** 2)
    s_sk = 32 * PUSH_N * PTR_R / (math.pi * 4.8 ** 3)
    ok17b = fr0 <= 0.01 and min(d1, d2, d3) > 0.3 and max(v_st, v_gd) < PEG_HOLD and s_fl < 10.0 and s_sk < 30.0
    rows.append(K.row(f"앞 부품과 앞 피니언이 앞으로 안 빠짐: 멈춤판이 모양으로 막고(입체를 12 자세로 실제로 당겨 봄), 손 10 N 이 가장 나쁘게 기울여도 꼬치에 낀 멈춤판·고리가 받는 힘이 {PEG_HOLD:.1f} N 아래", ok17b,
                      f"앞 부품은 {Z_STOP[0] - Z_PTR[1]:.1f} mm 만 놀고(겹침 {fr0:.4f}) 0.3~8 mm 더 당기면 멈춤판에 늘 {d1:.0f} 세제곱 mm 넘게 걸림. 앞 피니언은 앞 부품에 {d2:.0f}, 출력 몸통은 멈춤판에 {d3:.0f} 넘게 걸림. "
                      f"바늘 끝(축에서 {PTR_R:g} mm)을 10 N 으로 당기면 앞 부품이 기울어 멈춤판이 {v_st:.1f} N 을 받음(반지름 5 고리였다면 {v_rg:.1f}). 멈춤판은 꼬치를 {STOP_L:g} mm 물어 뒤판과 같은 길이로 버팀. 판 휨 {s_fl:.1f}, K8 꼬치 휨 {s_sk:.0f}(대나무 30 아래). "
                      f"틀 손잡이를 가장 나쁜 쪽으로 당기면 D8·R8 고리 하나가 {v_gd:.1f} N"))
    # 18 서포트·물샐틈·크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 아래를 보는 면이 없음, 비탈은 48°)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k_} {'예' if v_ else '아니오'}" for k_, v_ in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sizes) + " mm"))
    # 19 무대 안
    side = BAR_END + A_STOP
    low = min(BODY_Y[0], AX[1] - HY) - K.BASE_TOP
    top = AX[1] + HY
    sl_end = GX + A_STOP
    ok19 = side <= K.BOARD_X[1] and low >= 5 and top <= K.BOARD_Y[1] and BAR_END - sl_end - SL_HW >= 2.0
    rows.append(K.row("무대 안(뒤판 안·바닥판 위), 긴 구멍 끝 살", ok19,
                      f"막대 끝이 가장 멀리 ±{side:.1f}(뒤판 ±{K.BOARD_X[1]:g}), 가장 낮은 부품 바닥판 위 {low:.0f} mm, 틀 위 끝 {top:.1f}"))
    # 20 헛걸음
    P, c = lost_cycle()
    slow = [r for r in srows if r["kind"] == "slow"]
    pair = []
    for r in slow:
        L = [x / RP / DEG for x in r["lost"]]
        pair += [L[i] + L[i + 1] for i in range(1, len(L) - 1)]
    bl_d = backlash_deg()[1]
    okp = all(min(abs(x - (c + 2 * bl_d + k_ * PITCH)) for k_ in (-1, 0, 1)) < 3.0 for x in pair) if pair else False
    rows.append(K.row("헛걸음: 끝에서 끝까지 오갈 때 두 행정 헛걸음의 합이 식(c 또는 c + 한 칸)과 맞음 — 앞뒤 래칫 위상과 상관없음", okp,
                      f"한 행정 피니언 {P:.1f}°(놀음 뺌), 래칫 한 칸 {PITCH:g}° → c = {c:.1f}°. 흉내(끝까지 느리게, 처음 폴 자리 4가지)의 두 행정 합(놀음 몫 {2 * bl_d:.1f}° 포함) "
                      + ", ".join(f"{x:.1f}" for x in sorted(set(round(x, 1) for x in pair))) + "°. 한 행정 헛걸음은 처음 자리에 따라 0~한 칸이고 평균 반 칸(22.5°) — "
                      "래칫 이 8개(원본)를 지키면 줄일 수 없고, 앞뒤 래칫을 어긋나게 해도 식에 들어가지 않아요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    s0 = pin_ang("F", 0.0) + rho_face()
    ph, u, h = state_at(0.0, s0)
    st = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-24, el=18, zoom=1.0),
        steps=[
            dict(text=st[0], add=[dict(kind="skewer", len=SK_K8[0], at=AX_H, solid=_sk(*AX, SK_K8[1], SK_K8[2]))]
                 + [dict(kind="skewer", len=SK_GD[0], at=h_, solid=_sk(*p, SK_GD[1], SK_GD[2])) for h_, p in zip(GUIDE_H, GUIDE_P)]),
            dict(text=st[1], add=[dict(kind="print", file="116-output.stl", solid=output_solid(s0))]),
            dict(text=st[2], add=[dict(kind="print", file="116-brake.stl", solid=brake_solid(BRK_PRE))]),
            dict(text=st[3], add=[dict(kind="print", file="116-pinion-back.stl", solid=unit_solid("B", ph["R"], h["R"]))]),
            dict(text=st[4], add=[dict(kind="print", file="116-frame.stl", solid=frame_solid(0.0))]),
            dict(text=st[5], add=[dict(kind="print", file="116-pinion-front.stl", solid=unit_solid("F", ph["F"], h["F"]))]),
            dict(text=st[6], add=[dict(kind="print", file="116-front.stl", solid=front_solid(s0))]),
            dict(text=st[7], add=[dict(kind="print", file="116-stop.stl", solid=stop_solid())] + [dict(kind="ring", t=2, solid=_ring(*p, Z_GRING[0])) for p in GUIDE_P]),
            dict(text=st[8], add=[dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=handle_skewer(0.0))]),
        ])
