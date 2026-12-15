# 003 안내 풀리로 직각 전동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m003.ts, 설계표 docs/mm507-sheets/003.md 를 참고.
# 앞을 보는 축의 구동 풀리 P 가 고무줄을 돌리고, 고무줄은 서로 반대로 도는 안내 풀리 둘(가닥마다 하나)을 거쳐
# 옆으로 누운 축(= 뒤판과 나란한 X 축)의 드럼을 돌린다. 두 축이 직각이다.
# 드럼의 축은 뒤판 구멍에 꽂을 수 없어서, 꼬치 4개로 뒤판에 걸리는 「받침판」(팔 둘)에 가로 꼬치로 건다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로 잰 거리(앞면 = 0, 뒤판은 −6~0).
# (3D 모델의 z 는 뒤판 앞면이 −15 라서, 모델 z + 15 = 이 파일의 z.)
import math

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 3
NAME = "안내 풀리로 직각 전동"
MODEL = "m003"

# ═════════════════ 자리(구멍판 위) ═════════════════
H_P = "P12"                                   # 구동 풀리 축
H_G = "G13"                                   # 안내 풀리 축(풀리 둘이 나란히)
XP, YP = K.hole(H_P)                          # (50, 130) = 모델 (1.0, 2.6) × 50  → 옮김 0
XG, YG = K.hole(H_G)                          # (−40, 140) ← 모델 (−37.5, 137.5)
MODEL_G = (-0.75 * 50, 2.75 * 50)
MODEL_D = (-0.92 * 50, 1.05 * 50)             # 모델 드럼 (x 는 안내 풀리 왼쪽 끝, y)
H_BR = ["E2", "H2", "E6", "H6"]               # 받침판을 거는 꼬치 구멍 네 곳
BR_HOLES = [K.hole(h) for h in H_BR]

# ═════════════════ 고무줄 ═════════════════
BAND_D = 2.0                                  # 둥근 고무줄 굵기(1.5~2.2 mm 가능)
BAND_NAT = (410.0, 450.0)                     # 사는 고무줄의 둘레(편 길이) 범위 mm. 아래에서 늘어나는 정도를 검사

# ═════════════════ 풀리(V 홈) ═════════════════
GW = 1.2                                      # 홈 바닥 폭
# 구동 풀리 P
P_RO, P_RB, P_W = 21.0, 18.6, 10.0
P_HUB, P_WIN = 7.0, 16.4                      # 허브 반지름, 바퀴살 창 바깥 반지름
SPOKE_W = 3.0
ARM_R, ARM_W, ARM_T = 18.0, 11.0, 6.0         # 손잡이 팔: 가운데에서 손잡이 구멍까지, 폭, 두께
ARM_HUB = 6.5
BOSS_R, BOSS_H = 5.5, 8.0                     # 손잡이 꼬치를 꽂는 기둥(팔 위)
HANDLE_LEN = 25                               # 손잡이 꼬치(뒷끝이 팔 뒷면과 같게)
# 안내 풀리 G (둘)
G_RO, G_RB, G_W = 9.0, 6.6, 10.0
# 드럼 D(축 = X)
D_RO, D_RB, D_L = 16.0, 13.6, 24.0
D_HUB = 6.5                                   # 드럼 속 허브 바깥 반지름
D_POCK = D_RB - 2.0                           # 속 빈 곳 바깥 반지름(홈 바닥 밑 살 2 mm)
D_POCK_Z = 21.0                               # 속 빈 곳 높이(밑에서 열림, 위 뚜껑 3 mm)
D_RIBS, D_RIB_W = 4, 3.0
PTR_W, PTR_H, PTR_R0, PTR_R1 = 4.0, 3.0, 5.5, 14.5   # 표시 막대(+x 끝면 위)
YD = 50.0                                     # 드럼 축 높이(모델 52.5 에서 2.5 mm 내림)


def rc(r_b, d=BAND_D):
    """V 홈 바닥에 얹힌 고무줄 가운데 반지름"""
    return r_b + d / 2


RC_P, RC_G, RC_D = rc(P_RB), rc(G_RB), rc(D_RB)
XD = XG - RC_G                                # 드럼 홈 가운데 x = 안내 풀리 왼쪽 끝(−47.6): 두 가닥이 이 평면에서 곧게 내려와요

# ═════════════════ 높이(앞뒤 z) 쌓기 ═════════════════
Z_RING4 = 4.0
SK_Z0 = -8.0                                  # 꼬치 뒤 끝(뒤판 뒷면 −6 에서 2 mm 더 뒤)
SK_LEN = 50
SK_Z1 = SK_Z0 + SK_LEN                        # 42
GAP = 0.5                                     # 도는 부품과 고리 사이 틈
# 안내 풀리 축: 4 mm 고리 3개(0~12) → 틈 → GB → 고리 4 → GF → 틈 → 앞 고리 2
Z_GB0 = 12.0 + GAP                            # 12.5
Z_GB = Z_GB0 + G_W / 2                        # GB 가운데 17.5  (모델 z 2.5 + 15)
Z_GR_MID = Z_GB0 + G_W + GAP                  # 가운데 고리 뒷면 23.0
Z_GF0 = Z_GR_MID + Z_RING4 + GAP              # 27.5
Z_GF = Z_GF0 + G_W / 2                        # GF 가운데 32.5  (모델 z 17.5 + 15)
Z_GR_FRT = Z_GF0 + G_W + GAP                  # 앞 고리 뒷면 38.0
N_RING4_G = 3
# 구동 풀리 축: 4 mm 고리 5개(0~20) → 틈 → P → 팔 → 틈 → 앞 고리 2
N_RING4_P = 5
Z_PB = 4.0 * N_RING4_P + GAP                  # 20.5
Z_P = Z_PB + P_W / 2                          # 25.5 (모델 10 + 15 = 25: 0.5 mm 차이)
Z_ARM0 = Z_PB + P_W                           # 30.5
Z_ARM1 = Z_ARM0 + ARM_T                       # 36.5
Z_BOSS1 = Z_ARM1 + BOSS_H                     # 44.5
Z_PR_FRT = Z_ARM1 + GAP                       # 37.0
HANDLE_Z1 = Z_ARM0 + HANDLE_LEN               # 65.5
ZD = Z_P                                      # 드럼 축 높이도 25.5

# ═════════════════ 받침판(뒤판에 걸고 드럼 축을 받침) ═════════════════
BR_CX = XD                                    # 받침판 가운데 x
BR_HALF_X, BR_Y0, BR_Y1 = 23.6, 23.0, 77.0
BR_T = 4.0
ARM_X_IN = D_L / 2 + PTR_H + 0.6              # 드럼 가운데에서 팔 안쪽 면까지 15.6
ARM_X_T = 5.0
ARM_Y_HALF = 12.0                             # 팔 밑(판에 붙는 곳) 반폭
ARM_TOP_R = 7.5                               # 팔 끝 둥근 반지름(축 구멍 둘레)
AXLE_LEN = 45                                 # 드럼 굴대 꼬치
BRSK_LEN = 15
BR_RING_Z = BR_T                              # 받침판 꼬치 고리: 판 앞면에 붙여 2 mm
BR_SK_Z0 = SK_Z0
BR_SK_Z1 = BR_SK_Z0 + BRSK_LEN                # 7

DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    """(반지름, z) 윤곽 → z 축 둘레 회전체"""
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def cyl(r, z0, z1, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((0, 0, z0))


def vol(m):
    return float(m.volume())


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def groove_profile(ro, rb, w):
    zm = w / 2
    run = ro - rb
    return [(0, 0), (ro, 0), (ro, zm - GW / 2 - run), (rb, zm - GW / 2), (rb, zm + GW / 2), (ro, zm + GW / 2 + run), (ro, w), (0, w)]


def lips(ro, rb, w):
    """V 홈 양쪽 날(테두리) 두께"""
    return (w - GW - 2 * (ro - rb)) / 2


# ═════════════════ 구동 풀리 P + 손잡이(한 몸) ═════════════════
def _p_windows():
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, P_RO + 1, SPOKE_W / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = Point(0, 0).buffer(P_WIN, 96).difference(Point(0, 0).buffer(P_HUB, 96))
    return ring.difference(spokes)


def _arm_plan():
    return unary_union([LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48), Point(0, 0).buffer(ARM_HUB, 48)])


def pulley_p_print():
    """뒷면이 바닥(z 0). 축 z. 앞면 위에 손잡이 팔 + 꼬치 손잡이 기둥(손잡이 팔은 바퀴살 위에 놓여 받침 없이 뽑혀요)"""
    m = rev(groove_profile(P_RO, P_RB, P_W))
    m = m - K.prism(_p_windows(), -1, P_W + 1) - K.prism(K.turn_hole(), -1, P_W + 1)
    arm = _arm_plan().difference(K.turn_hole()).difference(K.fit_hole(0, ARM_R))
    m = m + K.prism(arm, P_W - 0.01, P_W + ARM_T)
    boss = Point(0, ARM_R).buffer(BOSS_R, 64).difference(K.fit_hole(0, ARM_R))
    m = m + K.prism(boss, P_W + ARM_T - 0.01, P_W + ARM_T + BOSS_H)
    return m


def pulley_p_asm(deg=0.0):
    return pulley_p_print().rotate((0, 0, deg)).translate((XP, YP, Z_PB))


def handle_sk(deg=0.0):
    """손잡이 꼬치(P 와 함께 돔)"""
    a = (90 + deg) * DEG
    hx, hy = ARM_R * math.cos(a), ARM_R * math.sin(a)
    return cyl(K.SKEWER_D / 2, Z_ARM0, HANDLE_Z1).translate((XP + hx, YP + hy, 0))


# ═════════════════ 안내 풀리(2개, 같은 모양) ═════════════════
def pulley_g_print():
    m = rev(groove_profile(G_RO, G_RB, G_W), 96)
    return m - K.prism(K.turn_hole(), -1, G_W + 1)


def pulley_g_asm(z0):
    return pulley_g_print().translate((XG, YG, z0))


# ═════════════════ 드럼(축 = X, 서서 뽑음) ═════════════════
def drum_pocket():
    """밑(바닥)에서 열린 속 빈 곳 모양: 허브와 바깥 벽 사이 고리에서 리브만 남김"""
    ring = Point(0, 0).buffer(D_POCK, 96).difference(Point(0, 0).buffer(D_HUB, 96))
    ribs = unary_union([affinity.rotate(box(0, -D_RIB_W / 2, D_RO, D_RIB_W / 2), k * 360 / D_RIBS, (0, 0)) for k in range(D_RIBS)])
    return ring.difference(ribs)


def drum_print():
    """한 끝(표시 막대 없는 쪽)이 바닥(z 0), 축 z. 맨 위 끝면에 표시 막대"""
    m = rev(groove_profile(D_RO, D_RB, D_L), 160)
    m = m - K.prism(K.turn_hole(), -1, D_L + 1) - K.prism(drum_pocket(), -1, D_POCK_Z)
    ptr = box(-PTR_W / 2, PTR_R0, PTR_W / 2, PTR_R1)
    return m + K.prism(ptr, D_L - 0.01, D_L + PTR_H)


def drum_asm(deg=0.0):
    """조립 자리: 축이 +x, 표시 막대 쪽이 +x 끝. deg = x 축 둘레로 돌린 각"""
    m = drum_print().rotate((0, 90, 0)).rotate((deg, 0, 0))
    return m.translate((XD - D_L / 2, YD, ZD))


# ═════════════════ 받침판 ═════════════════
def _arm_profile():
    """팔 옆모습(가로 = y, 세로 = z): 판에 붙는 밑에서 축 구멍 둘레의 둥근 끝까지"""
    foot = box(YD - ARM_Y_HALF, 0.0, YD + ARM_Y_HALF, BR_T)
    top = Point(YD, ZD).buffer(ARM_TOP_R, 64)
    return unary_union([foot, top]).convex_hull.difference(teardrop(YD, ZD, K.FIT_D / 2))


def bracket_asm():
    """조립 좌표(x, y 는 뒤판 좌표, z 는 뒤판 앞면 = 0). 뒷면(판)이 z 0 이라 그대로 바닥에 놓고 뽑는다"""
    plate = box(BR_CX - BR_HALF_X + 3, BR_Y0 + 3, BR_CX + BR_HALF_X - 3, BR_Y1 - 3).buffer(3, 32)
    plate = plate.difference(unary_union([K.fit_hole(x, y) for x, y in BR_HOLES]))
    m = K.prism(plate, 0, BR_T)
    prof = K.prism(_arm_profile(), 0, ARM_X_T)                     # (y, z, 두께)
    for sg in (-1, 1):
        x0 = BR_CX + sg * ARM_X_IN if sg > 0 else BR_CX - ARM_X_IN - ARM_X_T
        arm = prof.transform([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])  # → (x, y, z)
        m = m + arm
    return m


def bracket_print():
    return bracket_asm().translate((-BR_CX, -(BR_Y0 + BR_Y1) / 2, 0))


# ═════════════════ 부품·꼬치·고리 목록 ═════════════════
PARTS = [
    dict(file="003-pulley-drive.stl", label="구동 풀리 P + 손잡이 팔(한 몸)", count=1, make=pulley_p_print,
         pose="뒷면(손잡이 반대쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="003-pulley-guide.stl", label="안내 풀리(작은 것)", count=2, make=pulley_g_print,
         pose="뒷면을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="003-drum.stl", label="드럼 + 표시 막대(한 몸)", count=1, make=drum_print,
         pose="표시 막대가 위로, 속이 빈 쪽이 바닥에 닿게 세워 뽑아요. 받침 필요 없음(홈 옆면은 45°, 속 빈 곳 천장은 5 mm 폭 다리 놓기)"),
    dict(file="003-bracket.stl", label="받침판(판 + 팔 둘)", count=1, make=bracket_print,
         pose="판 뒷면을 바닥에 놓고 팔이 위로 서게 뽑아요. 팔의 가로 구멍은 위가 뾰족한 눈물 모양이라 받침 없음"),
]
SKEWERS = [
    dict(len=SK_LEN, count=1, use=f"구동 풀리 축(뒤에 4 mm 고리 {N_RING4_P}개, 앞에 2 mm 고리)", at=[H_P]),
    dict(len=SK_LEN, count=1, use=f"안내 풀리 축(뒤에 4 mm 고리 {N_RING4_G}개, 풀리 사이 4 mm 고리 1개, 앞에 2 mm 고리)", at=[H_G]),
    dict(len=BRSK_LEN, count=4, use="받침판을 뒤판에 거는 꼬치(끝에 2 mm 고리)", at=H_BR),
    dict(len=AXLE_LEN, count=1, use="드럼 굴대(받침판 팔 둘과 드럼을 꿰요)", at=["받침판 팔 구멍"]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(구동 풀리 팔 끝 기둥에 꽂아요)", at=["손잡이 기둥"]),
]
RINGS = {2: 4 + 2, 4: N_RING4_P + N_RING4_G + 1}
BUY = [(f"둥근 고무줄(굵기 약 {BAND_D:g} mm, 헤어 고무줄 같은 것. 펴서 한 바퀴 둘레 약 {BAND_NAT[0] / 10:.0f}~{BAND_NAT[1] / 10:.0f} cm)", "1개"),
       ("(고무줄이 짧거나 없으면) 가는 고무끈 55 cm 를 매듭지어 고리로", "대신 1줄")]


# ═════════════════ 고무줄 3D 경로 ═════════════════
TAU = 2 * math.pi


def _wrap(a):
    return a % TAU


def _tangent(cA, rhoA, cB, rhoB):
    """Z축 원 A → B 접선(부호 있는 반지름 ρ: 반시계 +, 시계 −). 접점의 원 위 각도"""
    dx, dy = cB[0] - cA[0], cB[1] - cA[1]
    th = math.atan2(dy, dx) + math.asin((rhoA - rhoB) / math.hypot(dx, dy))

    def ang(rho):
        return math.atan2(-rho * math.cos(th), rho * math.sin(th))
    return ang(rhoA), ang(rhoB)


def _drum_tan(zg, front):
    dy, dz = YG - YD, zg - ZD
    phi = math.atan2(dz, dy)
    al = math.acos(RC_D / math.hypot(dy, dz))
    return phi + al if front else phi - al


def band_path(step=2.0):
    """고무줄 가운데선(닫힌 점 목록, mm) + 구간 이름 목록. 한 바퀴 방향: P 위 → GF → 드럼 앞 → 드럼 아래 → 드럼 뒤 → GB → P 아래"""
    cP, cG = (XP, YP), (XG, YG)
    aPG = _tangent(cP, RC_P, cG, RC_G)           # P 윗면 → GF 윗면(둘 다 반시계)
    aGP = _tangent(cG, -RC_G, cP, RC_P)          # GB(시계) 오른쪽 위 → P 아랫면(엇걸이)
    psiF, psiB = _drum_tan(Z_GF, True), _drum_tan(Z_GB, False)
    pts, seg = [], []

    def gp(a, r, c, z):
        return (c[0] + r * math.cos(a), c[1] + r * math.sin(a), z)

    def dr(psi):
        return (XD, YD + RC_D * math.cos(psi), ZD + RC_D * math.sin(psi))

    def arc(c, r, z, a0, a1, ccw, name):
        d = _wrap(a1 - a0) if ccw else _wrap(a0 - a1)
        n = max(2, math.ceil(d * r / step))
        for i in range(n):
            a = a0 + (d if ccw else -d) * i / n
            pts.append(gp(a, r, c, z))
            seg.append(name)

    def line(p, q, name):
        n = max(2, math.ceil(float(np.linalg.norm(np.subtract(q, p))) / step))
        for i in range(n):
            pts.append(tuple(np.add(p, (np.subtract(q, p)) * i / n)))
            seg.append(name)

    arc(cP, RC_P, Z_P, aGP[1], aPG[0], True, "P")
    line(gp(aPG[0], RC_P, cP, Z_P), gp(aPG[1], RC_G, cG, Z_GF), "P→GF")
    arc(cG, RC_G, Z_GF, aPG[1], math.pi, True, "GF")
    line(gp(math.pi, RC_G, cG, Z_GF), dr(psiF), "GF→D")
    d = _wrap(psiB - psiF)
    n = math.ceil(d * RC_D / step)
    for i in range(n):
        pts.append(dr(psiF + d * i / n))
        seg.append("D")
    line(dr(psiB), gp(math.pi, RC_G, cG, Z_GB), "D→GB")
    arc(cG, RC_G, Z_GB, math.pi, aGP[0], False, "GB")
    line(gp(aGP[0], RC_G, cG, Z_GB), gp(aGP[1], RC_P, cP, Z_P), "GB→P")
    info = dict(aPG=aPG, aGP=aGP, psiF=psiF, psiB=psiB, drum_wrap=d)
    return np.array(pts), seg, info


_BAND = {}


def band_data():
    if "d" not in _BAND:
        _BAND["d"] = band_path()
    return _BAND["d"]


def band_len(pts=None):
    P = band_data()[0] if pts is None else pts
    return float(sum(np.linalg.norm(P[(i + 1) % len(P)] - P[i]) for i in range(len(P))))


def band_solid(r=BAND_D / 2, every=1):
    """고무줄 입체(가는 관). every 로 점을 건너뛰어 가볍게"""
    P = band_data()[0][::every]
    sph = [mf.Manifold.sphere(r, 12).translate(tuple(p)) for p in P]
    hulls = [mf.Manifold.batch_hull([sph[i], sph[(i + 1) % len(sph)]]) for i in range(len(sph))]
    return mf.Manifold.batch_boolean(hulls, mf.OpType.Add)


# ═════════════════ 조립 입체(조립 좌표) ═════════════════
def sk_z(x, y, z0, z1, d=None):
    return cyl((d or K.SKEWER_D) / 2, z0, z1).translate((x, y, 0))


def ring_at(x, y, z0, t):
    g = Point(0, 0).buffer(K.RING_OD / 2, 48).difference(Point(0, 0).buffer(K.RING_D / 2, 48))
    return K.prism(g, 0, t).translate((x, y, z0))


def axle_sk():
    """드럼 굴대 꼬치(축 = x)"""
    m = cyl(K.SKEWER_D / 2, 0, AXLE_LEN).rotate((0, 90, 0))
    return m.translate((XD - AXLE_LEN / 2, YD, ZD))


def solids():
    """모든 조각(조립 좌표). 겹침 검사·입체 단계 그림에 쓴다"""
    s = dict(board=mf.Manifold.cube((230, 170, 6)).translate((-115, 3, -6)))
    s["P"] = pulley_p_asm()
    s["handle"] = handle_sk()
    s["P_sk"] = sk_z(XP, YP, SK_Z0, SK_Z1)
    for i in range(N_RING4_P):
        s[f"P_ring{i}"] = ring_at(XP, YP, 4.0 * i, 4.0)
    s["P_ringF"] = ring_at(XP, YP, Z_PR_FRT, 2.0)
    s["GB"] = pulley_g_asm(Z_GB0)
    s["GF"] = pulley_g_asm(Z_GF0)
    s["G_sk"] = sk_z(XG, YG, SK_Z0, SK_Z1)
    for i in range(N_RING4_G):
        s[f"G_ring{i}"] = ring_at(XG, YG, 4.0 * i, 4.0)
    s["G_ringM"] = ring_at(XG, YG, Z_GR_MID, 4.0)
    s["G_ringF"] = ring_at(XG, YG, Z_GR_FRT, 2.0)
    s["drum"] = drum_asm()
    s["axle"] = axle_sk()
    s["bracket"] = bracket_asm()
    for k, (x, y) in enumerate(BR_HOLES):
        s[f"B_sk{k}"] = sk_z(x, y, BR_SK_Z0, BR_SK_Z1)
        s[f"B_ring{k}"] = ring_at(x, y, BR_RING_Z, 2.0)
    return s


# ═════════════════ 그림용 평면 모양 ═════════════════
def p_front(with_arm=True):
    """구동 풀리 앞모습(원점 = 축)"""
    disc = Point(0, 0).buffer(P_RO, 96).difference(_p_windows())
    if not with_arm:
        return disc.difference(K.turn_hole())
    arm = unary_union([_arm_plan(), Point(0, ARM_R).buffer(BOSS_R, 48)])
    return unary_union([disc, arm]).difference(K.turn_hole())


def g_front():
    return Point(0, 0).buffer(G_RO, 64).difference(K.turn_hole())


def bracket_front():
    """받침판 앞모습: 판 + 팔 두 개의 바깥 모양(조립 좌표)"""
    plate = box(BR_CX - BR_HALF_X + 3, BR_Y0 + 3, BR_CX + BR_HALF_X - 3, BR_Y1 - 3).buffer(3, 32)
    arms = [box(BR_CX + sg * ARM_X_IN - (0 if sg > 0 else ARM_X_T), YD - ARM_Y_HALF, BR_CX + sg * ARM_X_IN + (ARM_X_T if sg > 0 else 0), YD + ARM_Y_HALF)
            for sg in (-1, 1)]
    return plate, arms


def drum_front():
    return box(XD - D_L / 2, YD - D_RO, XD + D_L / 2, YD + D_RO)


def band_xy():
    P = band_data()[0]
    return [(float(p[0]), float(p[1])) for p in P] + [(float(P[0][0]), float(P[0][1]))]


# ═════════════════ 그림 ═════════════════
HF = "#8b5a2b"


def draw_assembly():
    f = K.Fig(1020, 780)
    f.text(20, 26, "003 안내 풀리로 직각 전동 — 뒤판 앞에서 본 모습과 옆모습", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 고무줄, 파란 이름 = 꼬치를 꽂는 구멍. 구동 풀리(앞을 보는 축)와 드럼(옆으로 누운 축)은 서로 직각이에요.", "s", "start", px=True)
    # ── 앞모습 ──
    s = 3.7
    f.at(332, 690, s)
    xa, ya, xb, yb = f.board(cols=("D", "S"), rows=(1, 15))
    plate, arms = bracket_front()
    f.printed(plate, 0.55)
    for a in arms:
        f.printed(a, 0.8)
    f.printed(drum_front())
    f.polyline([(XD, YD - D_RO), (XD, YD + D_RO)], "#c2410c", 1.0, "3 2")
    f.printed(box(XD + D_L / 2, YD + PTR_R0, XD + D_L / 2 + PTR_H, YD + PTR_R1), 1.0)
    # 풀리
    f.printed(affinity.translate(p_front(), XP, YP))
    f.path(Point(XP, YP).buffer(P_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(affinity.translate(g_front(), XG, YG), 0.45)
    f.printed(affinity.translate(g_front(), XG, YG))
    f.polyline(band_xy(), HF, 2.6)
    for (x, y), nm in [(K.hole(H_P), H_P), (K.hole(H_G), H_G)]:
        pass
    f.path(Point(XP, YP).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.95)
    f.skewer_end(XP, YP, H_P, dy=-9.0)
    f.skewer_end(XG, YG, H_G, dy=-8.0)
    for (x, y), nm in zip(BR_HOLES, H_BR):
        f.skewer_end(x, y, nm, dy=-8.0 if y < 50 else 7.5)
    f.path(Point(XD, YD).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    # 움직임 화살표
    f.arc_arrow(XP, YP, P_RO + 3.5, 200, 290)
    f.text(XP + 14, YP - P_RO - 13, "손잡이를 반시계로", "s", "middle")
    f.arc_arrow(XG, YG, G_RO + 4.0, 330, 400)
    f.line(XD - 6.0, YD + 20.0, XD - 6.0, YD + 8.0, "arr", False, True)
    # 이름표
    f.label(XP + P_RO * 0.7, YP + P_RO * 0.7, 60, 156, "구동 풀리 P", anchor="start")
    f.label(XP, YP + ARM_R + 3.2, 4, 157, "손잡이 팔 + 꼬치 손잡이", anchor="start")
    f.label(XG - G_RO * 0.7, YG + G_RO * 0.7, -74, 157, "안내 풀리 둘(나란히)", anchor="start")
    f.label(XD - 6, YG - 40, XD - 5, 88, "고무줄 두 가닥", anchor="start")
    f.label(XD + D_L / 2 + 1.5, YD - 8, -20, 27, "드럼(옆으로 누운 축)", anchor="start")
    f.label(BR_CX - 20, BR_Y0 + 1.5, -71, 14, "받침판(꼬치 4개로 걸어요)", anchor="start")
    f.text(XD, YD - D_RO - 3.2, "표시 막대", "s")
    # ── 옆모습(왼쪽에서 본 모습: 뒤판이 왼쪽, 앞이 오른쪽) ──
    f.at(712, 690, 3.8)
    f.text(840, 92, "왼쪽에서 본 옆모습(왼쪽 = 뒤판, 오른쪽 = 앞)", "t", "middle", px=True)
    f.path(box(-K.BOARD_T, 20, 0, 157), "#e8d3b0", "#9a7b4f", 1.2)
    f.text(-3, 15, "뒤판", "s")
    # 구동 풀리(가장 먼 쪽, 옅게)
    f.printed(box(Z_PB, YP - P_RO, Z_PB + P_W, YP + P_RO), 0.35)
    f.printed(box(Z_ARM0, YP - ARM_HUB, Z_ARM1, YP + ARM_R + ARM_W / 2), 0.35)
    f.printed(box(Z_ARM1, YP + ARM_R - BOSS_R, Z_BOSS1, YP + ARM_R + BOSS_R), 0.35)
    f.path(box(Z_ARM0, YP + ARM_R - K.SKEWER_D / 2, HANDLE_Z1, YP + ARM_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9, 0.6)
    # 받침판 옆모습(판 + 팔)
    f.printed(box(0, BR_Y0, BR_T, BR_Y1), 0.8)
    arm_side = unary_union([box(0, YD - ARM_Y_HALF, BR_T, YD + ARM_Y_HALF), Point(ZD, YD).buffer(ARM_TOP_R, 48)]).convex_hull
    f.printed(arm_side.difference(Point(ZD, YD).buffer(K.FIT_D / 2, 24)), 0.8)
    # 안내 풀리 축과 풀리 둘
    for z0, t in [(4.0 * i, 4.0) for i in range(N_RING4_G)] + [(Z_GR_MID, 4.0), (Z_GR_FRT, 2.0)]:
        f.path(box(z0, YG - 5, z0 + t, YG + 5), "#ffffff", "#c2410c", 0.9)
    f.path(box(SK_Z0, YG - K.SKEWER_D / 2, SK_Z1, YG + K.SKEWER_D / 2), "none", "#6b4f2a", 0.9)
    f.printed(box(Z_GB0, YG - G_RO, Z_GB0 + G_W, YG + G_RO))
    f.printed(box(Z_GF0, YG - G_RO, Z_GF0 + G_W, YG + G_RO))
    # 드럼(원: 옆에서 보면 둥근 모양)
    f.printed(Point(ZD, YD).buffer(D_RO, 96), 0.85)
    f.path(Point(ZD, YD).buffer(D_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(ZD, YD).buffer(K.SKEWER_D / 2 + 0.3, 24), "#c8a165", "#6b4f2a", 1.0)
    # 고무줄 옆모습(가로 = 앞뒤 z, 세로 = y)
    P, _, _ = band_data()
    f.polyline([(float(p[2]), float(p[1])) for p in P] + [(float(P[0][2]), float(P[0][1]))], HF, 2.0)
    # 이름표
    f.text(Z_GB0 + G_W / 2, YG + G_RO + 3.0, "GB", "s")
    f.text(Z_GF0 + G_W / 2, YG + G_RO + 3.0, "GF", "s")
    f.label(Z_GR_FRT + 1, YG - G_RO + 1, 40, 118, "안내 풀리 둘", anchor="start")
    f.label(Z_P, YP - P_RO + 2, 36, 100, "구동 풀리(가장 먼 쪽)", anchor="start")
    f.label(HANDLE_Z1 - 6, YP + ARM_R, 46, 140, "손잡이 꼬치", anchor="start")
    f.text(ZD, YD + D_RO + 4.0, "드럼", "s")
    f.text(BR_T + 2, BR_Y0 - 6.0, "받침판", "s", "start")
    # ── 범례 ──
    x0, y = 20, 735
    for ln in [f"꼬치: {SK_LEN} mm × 2 (P12, G13), {BRSK_LEN} mm × 4 (받침판), {AXLE_LEN} mm × 1 (드럼 굴대), {HANDLE_LEN} mm × 1 (손잡이)",
               f"고리: 4 mm × {N_RING4_P + N_RING4_G + 1}, 2 mm × {4 + 2}.   고무줄 1개(굵기 {BAND_D:g} mm, 둘레 {BAND_NAT[0] / 10:.0f}~{BAND_NAT[1] / 10:.0f} cm)."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 17
    return f.save("003-assembly.svg", "003 안내 풀리로 직각 전동 조립")


def draw_parts():
    f = K.Fig(1020, 940)
    f.text(20, 26, "003 안내 풀리로 직각 전동 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 구동 풀리 앞모습 ──
    f.at(170, 235, 3.6)
    title(170, 100, "구동 풀리 P 앞모습(1개)")
    f.printed(p_front())
    f.path(Point(0, 0).buffer(P_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(0, ARM_R).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-P_RO, -P_RO - 5, P_RO, -P_RO - 5, f"Ø{2 * P_RO:g}", off=(0, 12))
    f.label(P_HUB * 0.6, -P_HUB * 0.6, 22, -30, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.label(0, ARM_R, 24, 25, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", anchor="start")
    # ── 구동 풀리 옆모습 ──
    f.at(530, 300, 3.6)
    title(530, 100, "P 옆모습(뒷면이 아래)")
    zm = P_W / 2
    ext = P_RO + 0.5
    run = ext - P_RB
    side = box(-P_RO, 0, P_RO, P_W)
    for sg in (-1, 1):
        side = side.difference(Polygon([(sg * P_RB, zm - GW / 2), (sg * ext, zm - GW / 2 - run), (sg * ext, zm + GW / 2 + run), (sg * P_RB, zm + GW / 2)]))
    side = unary_union([side, box(-ARM_W / 2, P_W, ARM_W / 2, P_W + ARM_T), box(-BOSS_R, P_W + ARM_T, BOSS_R, P_W + ARM_T + BOSS_H)])
    f.printed(side)
    f.dimension(P_RO + 3, 0, P_RO + 3, P_W, f"{P_W:g}", off=(13, 4))
    f.dimension(-P_RO - 3, P_W, -P_RO - 3, P_W + ARM_T + BOSS_H, f"{ARM_T + BOSS_H:g}", off=(-13, 4))
    f.text(0, -11, f"홈 바닥 Ø{2 * P_RB:g}, 홈 깊이 {P_RO - P_RB:.1f}, 날 {lips(P_RO, P_RB, P_W):.1f} mm", "s")
    f.text(BOSS_R + 2, P_W + ARM_T + BOSS_H - 4, "손잡이 기둥", "s", "start")
    # ── 안내 풀리 ──
    f.at(795, 215, 5.4)
    title(795, 100, "안내 풀리(2개 뽑아요) 앞·옆")
    f.printed(g_front())
    f.path(Point(0, 0).buffer(G_RB, 64), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(-G_RO, -G_RO - 3.5, G_RO, -G_RO - 3.5, f"Ø{2 * G_RO:g}", off=(0, 12))
    f.at(930, 215, 5.4)
    zg = G_W / 2
    e2 = G_RO + 0.3
    rn = e2 - G_RB
    gs = box(-G_W / 2, -G_RO, G_W / 2, G_RO)
    for sg in (-1, 1):
        gs = gs.difference(Polygon([(-GW / 2, sg * G_RB), (-GW / 2 - rn, sg * e2), (GW / 2 + rn, sg * e2), (GW / 2, sg * G_RB)]))
    f.printed(gs)
    f.dimension(-G_W / 2, -G_RO - 3.5, G_W / 2, -G_RO - 3.5, f"{G_W:g}", off=(0, 12))
    f.text(0, G_RO + 5.0, f"홈 깊이 {G_RO - G_RB:.1f}, 날 {lips(G_RO, G_RB, G_W):.1f}", "s")
    # ── 드럼 ──
    f.at(170, 630, 5.0)
    title(170, 440, "드럼 옆모습(표시 막대가 위)")
    zmd = D_L / 2
    extd = D_RO + 0.5
    rund = extd - D_RB
    dside = box(-D_RO, 0, D_RO, D_L)
    for sg in (-1, 1):
        dside = dside.difference(Polygon([(sg * D_RB, zmd - GW / 2), (sg * extd, zmd - GW / 2 - rund), (sg * extd, zmd + GW / 2 + rund), (sg * D_RB, zmd + GW / 2)]))
    dside = unary_union([dside, box(-PTR_R1, D_L, -PTR_R0, D_L)]) if False else dside
    f.printed(dside)
    f.printed(box(PTR_R0, D_L, PTR_R1, D_L + PTR_H))
    f.path(box(-K.TURN_D / 2, 0, K.TURN_D / 2, D_L), "#ffffff", "#9a3412", 0.9)
    for sg in (-1, 1):
        f.path(box(min(sg * D_HUB, sg * D_POCK), 0, max(sg * D_HUB, sg * D_POCK), D_POCK_Z), "#ffffff", "#9a3412", 0.9, 1.0, dash="3 2")
    f.text(0, D_POCK_Z - 3, "속 빈 곳(밑에서 열림)", "s")
    f.dimension(-D_RO, -3.5, D_RO, -3.5, f"Ø{2 * D_RO:g}", off=(0, 12))
    f.dimension(D_RO + 3, 0, D_RO + 3, D_L, f"{D_L:g}", off=(13, 4))
    f.label(PTR_R1 - 3, D_L + PTR_H, 9, D_L + 12, f"표시 막대 {PTR_W:g}×{PTR_H:g}", anchor="start")
    f.text(0, -13.5, f"홈 바닥 Ø{2 * D_RB:g}, 홈 깊이 {D_RO - D_RB:.1f}, 날 {lips(D_RO, D_RB, D_L):.1f} mm", "s")
    # 드럼 끝모습
    f.at(440, 600, 4.3)
    title(440, 440, "드럼 밑에서 본 모습")
    f.printed(Point(0, 0).buffer(D_RO, 96).difference(K.turn_hole()).difference(drum_pocket()))
    f.path(box(-PTR_W / 2, PTR_R0, PTR_W / 2, PTR_R1), "none", "#9a3412", 0.9, 1.0, dash="3 2")
    f.path(Point(0, 0).buffer(D_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.label(0, PTR_R1 - 1, 8, 21, "표시 막대(맞은편 위)", anchor="start")
    f.label(0, -9.0, -12, -21, f"리브 {D_RIBS}개 × {D_RIB_W:g}", anchor="end")
    f.label(2.0, -2.0, 11, -11, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    # ── 받침판 ──
    f.at(740, 640, 3.4)
    title(740, 440, "받침판 앞모습(판 뒷면이 아래)")
    ox, oy = BR_CX, (BR_Y0 + BR_Y1) / 2
    plate = box(BR_CX - BR_HALF_X + 3, BR_Y0 + 3, BR_CX + BR_HALF_X - 3, BR_Y1 - 3).buffer(3, 32)
    plate = plate.difference(unary_union([K.fit_hole(x, y) for x, y in BR_HOLES]))
    f.printed(affinity.translate(plate, -ox, -oy))
    _, arms = bracket_front()
    for a in arms:
        f.printed(affinity.translate(a, -ox, -oy), 0.9)
    for x, y in BR_HOLES:
        f.path(Point(x - ox, y - oy).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(-BR_HALF_X, -(BR_Y1 - BR_Y0) / 2 - 4, BR_HALF_X, -(BR_Y1 - BR_Y0) / 2 - 4, f"{2 * BR_HALF_X:.1f}", off=(0, 12))
    f.dimension(BR_HALF_X + 3, -(BR_Y1 - BR_Y0) / 2, BR_HALF_X + 3, (BR_Y1 - BR_Y0) / 2, f"{BR_Y1 - BR_Y0:g}", off=(14, 4))
    f.dimension(BR_CX - ARM_X_IN - ox, 0, BR_CX + ARM_X_IN - ox, 0, f"팔 사이 {2 * ARM_X_IN:.1f}", off=(0, -6))
    f.text(-BR_HALF_X, -(BR_Y1 - BR_Y0) / 2 - 12, f"판 두께 {BR_T:g}, 팔 두께 {ARM_X_T:g}, 팔 높이(판 앞면에서 축까지) {ZD:g}", "s", "start")
    f.text(0, (BR_Y1 - BR_Y0) / 2 + 5, f"꼬치 구멍 Ø{K.FIT_D:g} 네 개(꼭 끼움, 가로 30·세로 40 간격)", "s")
    # 받침판 옆모습
    f.at(890, 640, 3.4)
    title(935, 440, "받침판 옆모습")
    prof = _arm_profile()
    pl = box(0, -(BR_Y1 - BR_Y0) / 2, BR_T, (BR_Y1 - BR_Y0) / 2)
    # 옆모습: 가로 = 앞뒤 z, 세로 = y
    arm_s = affinity.translate(affinity.rotate(affinity.scale(prof, 1, 1), 0), 0, 0)
    arm_side = Polygon([(p[1], p[0] - oy) for p in prof.exterior.coords])
    f.printed(pl)
    f.printed(arm_side.difference(Point(ZD, YD - oy).buffer(K.FIT_D / 2, 24)), 0.9)
    f.dimension(0, -(BR_Y1 - BR_Y0) / 2 - 3, ZD, -(BR_Y1 - BR_Y0) / 2 - 3, f"{ZD:g}", off=(0, 12))
    # ── 표 ──
    y = 800
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치, 자른 끝은 사포로 다듬어요)",
              f"{SK_LEN} mm × 2   구동 풀리 축(P12), 안내 풀리 축(G13)",
              f"{BRSK_LEN} mm × 4   받침판 걸이(E2, H2, E6, H6)",
              f"{AXLE_LEN} mm × 1   드럼 굴대(받침판 팔 둘을 꿰요)",
              f"{HANDLE_LEN} mm × 1   손잡이(구동 풀리 팔 끝 기둥)"]),
        (470, [f"멈춤 고리(공용): 4 mm × {N_RING4_P + N_RING4_G + 1}개, 2 mm × {4 + 2}개",
               f"사서 쓰는 것: 둥근 고무줄 1개(굵기 {BAND_D:g} mm, 둘레 {BAND_NAT[0] / 10:.0f}~{BAND_NAT[1] / 10:.0f} cm)",
               "뽑을 부품: 구동 풀리 1, 안내 풀리 2(같은 모양), 드럼 1, 받침판 1",
               "도는 구멍 Ø%.1f(꼬치 둘레를 도는 곳: 풀리·드럼), 꼭 끼는 구멍 Ø%.1f(받침판·팔·손잡이 기둥)" % (K.TURN_D, K.FIT_D)]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("003-parts.svg", "003 안내 풀리로 직각 전동 부품")


def draw_steps():
    plate, arms = bracket_front()
    br_g = unary_union([plate] + arms)
    p_g = affinity.translate(p_front(), XP, YP)
    p_axle_ring = Point(XP, YP).buffer(K.RING_OD / 2, 48)
    g_g = affinity.translate(g_front(), XG, YG)
    g_ring = Point(XG, YG).buffer(K.RING_OD / 2, 48)
    drum = drum_front()
    ptr = box(XD + D_L / 2, YD + PTR_R0, XD + D_L / 2 + PTR_H, YD + PTR_R1)
    band = LineString(band_xy()).buffer(0.9)
    br_rings = [Point(*h).buffer(K.RING_OD / 2, 32) for h in BR_HOLES]
    sk_g = [("뒤판", K.BOARD_T, "board")]
    st_br = [("뒤판", K.BOARD_T, "board"), ("받침판", BR_T, "new"), ("고리2", 2, "ring")]
    st_g1 = sk_g + [(f"고리4 ×{N_RING4_G}", 4.0 * N_RING4_G, "ring")]
    st_g2 = st_g1 + [("", GAP, "gap"), ("GB", G_W, "new"), ("", GAP, "gap"), ("고리4", 4, "ring"), ("", GAP, "gap"), ("GF", G_W, "new")]
    st_p1 = sk_g + [(f"고리4 ×{N_RING4_P}", 4.0 * N_RING4_P, "ring")]
    st_p2 = st_p1 + [("", GAP, "gap"), ("P", P_W, "new"), ("팔", ARM_T, "new")]
    st_fr = st_g2 + [("", GAP, "gap"), ("고리2", 2, "ring")]
    steps = [
        dict(cap="뒤판 뒤에서 E2·H2·E6·H6 구멍에 15 mm 꼬치 4개를 꽂아요. 뒤로 2 mm 나오게 해요.",
             new=[], old=[], sk=H_BR),
        dict(cap="받침판의 구멍 네 개를 꼬치에 끼우고, 판 앞에서 2 mm 고리 4개를 밀어 넣어요.",
             new=[br_g] + br_rings, old=[], sk_old=H_BR, stack=st_br, stack_title="꼬치 옆모습(E2 …)"),
        dict(cap="G13 구멍에 50 mm 꼬치를 뒤에서 꽂고, 앞에서 4 mm 고리 3개를 뒤판 앞면까지 밀어 넣어요.",
             new=[g_ring], old=[br_g], sk=[H_G], stack=st_g1),
        dict(cap="안내 풀리 GB 를 끼우고 4 mm 고리 1개, 그 앞에 안내 풀리 GF 를 끼워요. 풀리와 고리 사이는 0.5 mm 띄워요.",
             new=[g_g], old=[br_g], sk_old=[H_G], stack=st_g2),
        dict(cap="P12 구멍에 50 mm 꼬치를 꽂고, 4 mm 고리 5개를 뒤판 앞면까지 밀어 넣어요.",
             new=[p_axle_ring], old=[br_g, g_g], sk=[H_P], sk_old=[H_G], stack=st_p1),
        dict(cap="구동 풀리 P 를 손잡이 팔이 앞으로 오게 끼워요. 아직 앞 고리는 끼우지 않아요.",
             new=[p_g], old=[br_g, g_g], sk_old=[H_G, H_P], stack=st_p2),
        dict(cap="고무줄을 드럼 홈에 감아 받침판 팔 사이에 넣고, 45 mm 굴대 꼬치로 팔·드럼을 꿰요. 고무줄 위쪽은 P 와 안내 풀리 홈에 걸어요(그림은 다 건 모습).",
             new=[drum, ptr, band], old=[br_g, g_g, p_g], sk_old=[H_G, H_P],
             stack=[("팔", ARM_X_T, "old"), ("틈", 3.6, "gap"), ("드럼", D_L, "new"), ("막대", PTR_H, "new"), ("", 0.6, "gap"), ("팔", ARM_X_T, "old")],
             stack_title="드럼 굴대 옆모습(왼쪽 → 오른쪽)"),
        dict(cap="안내 풀리 축과 P 축 앞에 2 mm 고리를 끼우고, P 의 손잡이 기둥에 25 mm 꼬치를 꽂아요.",
             new=[Point(XG, YG).buffer(K.RING_OD / 2, 48), p_axle_ring, Point(XP, YP + ARM_R).buffer(K.SKEWER_D / 2 + 0.4, 24)],
             old=[br_g, g_g, p_g, drum, band], sk_old=[H_G, H_P], stack=st_fr, stack_title="안내 풀리 축 옆모습"),
        dict(cap="손잡이를 반시계 방향으로 천천히 돌려요. 드럼이 옆으로 누운 축에서 돌아요. 반대로도 돌려 봐요.",
             old=[br_g, g_g, p_g, drum, ptr, band], sk_old=[H_G, H_P],
             spin=[(XP, YP, P_RO + 3.5, 200, 290)], arrows=[(XD - 6, YD + 20, XD - 6, YD + 8)]),
    ]
    return K.step_sheet("003-steps.svg", "003 안내 풀리로 직각 전동 — 만드는 순서", steps,
                        cols=("D", "S"), rows=(1, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 설명 ═════════════════
GUIDE = dict(
    principle="한쪽 축은 앞을 보고(구동 풀리 P), 다른 쪽 축은 옆으로 누워 있어요(드럼). 두 축은 직각이에요. "
              "고무줄 하나를 P 에서 안내 풀리 둘을 거쳐 드럼에 감으면, 드럼 쪽으로 내려가는 가닥이 안내 풀리의 왼쪽 끝에서 곧게 내려가 드럼 홈에 들어가요. "
              "가닥마다 안내 풀리가 하나씩 있어서(둘은 서로 반대로 돌아요) 고무줄이 꼬이지 않고 방향이 바뀌어요.",
    steps=[
        f"받침판 걸이: 뒤판 뒤에서 E2·H2·E6·H6 구멍에 {BRSK_LEN} mm 꼬치를 꽂아 끝이 뒤판 뒷면에서 2 mm 나오게 해요. 앞에서 받침판을 끼우고, 판 앞에서 2 mm 고리를 꼬치마다 1개씩 밀어 넣어요.",
        f"안내 풀리 축: G13 에 {SK_LEN} mm 꼬치를 꽂고, 4 mm 고리 {N_RING4_G}개를 뒤판 앞면까지 붙여요. 안내 풀리 GB, 4 mm 고리 1개, 안내 풀리 GF 순서로 끼워요(풀리와 고리 사이 0.5 mm 띄움). 앞 고리는 아직 끼우지 않아요.",
        f"구동 풀리 축: P12 에 {SK_LEN} mm 꼬치를 꽂고, 4 mm 고리 {N_RING4_P}개를 붙인 뒤 구동 풀리를 손잡이 팔이 앞으로 오게 끼워요. 앞 고리는 아직 끼우지 않아요.",
        f"드럼: 고무줄을 드럼 홈에 감고, 표시 막대가 오른쪽으로 가게 받침판 팔 사이에 넣어요. {AXLE_LEN} mm 꼬치를 한쪽 팔 구멍·드럼 구멍·다른 쪽 팔 구멍으로 꿰어요.",
        "고무줄 윗부분을 구동 풀리 홈에 걸고 안내 풀리 홈에 걸어요. 앞 풀리 GF 는 드럼 앞 가닥이, 뒤 풀리 GB 는 드럼 뒤 가닥이 지나요. 두 가닥은 풀리 가까이에서 엇갈려요.",
        f"안내 풀리 축과 구동 풀리 축 앞에 2 mm 고리를 1개씩 끼우고, 구동 풀리 팔 끝 기둥에 {HANDLE_LEN} mm 손잡이 꼬치를 꽂아요.",
        "손잡이를 반시계 방향으로 돌려 봐요. 고무줄이 홈을 벗어나면 풀리 홈에 다시 걸어요.",
    ],
    ask=[
        "손잡이를 반시계로 돌리면 드럼 앞쪽은 올라가요, 내려가요? 반대로 돌리면요? 구동 풀리가 한 바퀴 돌 때 드럼은 몇 바퀴 돌까요(지름 비)?",
        "안내 풀리를 한 개로 줄이면 두 가닥이 어디서 부딪힐까요? 두 안내 풀리가 서로 반대로 도는 까닭을 손으로 짚어 봐요.",
    ],
    simplify=[
        "3D 모델의 밧줄 대신 둥근 고무줄이에요. 홈은 둥근 홈 대신 V 홈(홈 깊이 2.4 mm)이고, 고무줄이 늘어나 홈을 누르게 걸어요.",
        f"안내 풀리 축을 모델 (−37.5, 137.5) 에서 G13 (−40, 140) 으로 옮겼어요(2.5 mm, 2.5 mm). 안내 풀리는 홈 깊이를 맞추려고 반지름 8 → 9 mm 로 키웠어요.",
        f"드럼은 모델 (x −46, y 52.5) 에서 x {XD:.1f}(안내 풀리 왼쪽 끝 = 두 가닥이 곧게 내려오는 평면), y {YD:g} 로 옮겼어요(2.5 mm 내림). 길이 25 → {D_L:g} mm. 지름 비는 모델 1.30 에서 {RC_P / RC_D:.2f} 로 조금 달라요.",
        "구동 풀리 P 는 모델과 같은 자리(P12)이고 앞뒤 높이만 0.5 mm 달라요(고리 쌓기 때문).",
        "드럼 축은 뒤판과 나란한 가로축이라 뒤판 구멍에 꽂을 수 없어요. 3D 모델의 받침대 기둥·축 받침 대신 꼬치 4개로 뒤판에 거는 받침판(팔 둘)에 굴대 꼬치를 꿰어요.",
        "드럼 끝면의 바퀴살·노란 점 대신 +x 끝에 표시 막대를 붙였어요. 모델에 없는 손잡이 팔과 꼬치 손잡이를 구동 풀리에 더했어요(손으로 돌리기 위해).",
    ],
    note="구동 풀리·안내 풀리·드럼은 뒷면을 바닥에 놓고 서서(드럼은 표시 막대가 위, 속 빈 쪽이 바닥) 뽑아요. 손잡이 기둥은 풀리 테두리 밖으로 2.5 mm 나와 있어요(살짝 처질 수 있어요). 받침판은 판을 바닥에 놓고 팔이 서게 뽑으면 받침이 필요 없어요(팔의 가로 구멍은 눈물 모양). "
         "채움 20% 이상, 벽 3겹. 고무줄이 너무 헐겁거나 팽팽하면 사는 고무줄 길이를 바꿔 봐요(고무줄은 약 10~20% 늘어나게 걸어요). 고무줄이 너무 두꺼우면 홈 밖으로 올라와 벗겨져요.",
)


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    P, seg, info = band_data()
    L = band_len()
    # 1. 고무줄 경로: 직선 구간이 두 원의 접선인가(끝점 속도 ⟂ 반지름)
    cP, cG = np.array([XP, YP]), np.array([XG, YG])
    a, b = info["aPG"]
    tp = np.array([cP + RC_P * np.array([math.cos(a), math.sin(a)]), cG + RC_G * np.array([math.cos(b), math.sin(b)])])
    v = tp[1] - tp[0]
    e1 = abs(np.dot(v, [math.cos(a), math.sin(a)])) / np.linalg.norm(v)
    e2 = abs(np.dot(v, [math.cos(b), math.sin(b)])) / np.linalg.norm(v)
    a2, b2 = info["aGP"]
    tg = np.array([cG + RC_G * np.array([math.cos(a2), math.sin(a2)]), cP + RC_P * np.array([math.cos(b2), math.sin(b2)])])
    v2 = tg[1] - tg[0]
    e3 = abs(np.dot(v2, [math.cos(a2), math.sin(a2)])) / np.linalg.norm(v2)
    e4 = abs(np.dot(v2, [math.cos(b2), math.sin(b2)])) / np.linalg.norm(v2)
    ok_tan = max(e1, e2, e3, e4) < 1e-6
    # 드럼 가닥: 속도 ⟂ 반지름(YZ 평면)
    pf = np.array([YG - YD, Z_GF - ZD])
    t = info["psiF"]
    rf = np.array([math.cos(t), math.sin(t)])
    q_f = np.array([YD + RC_D * rf[0], ZD + RC_D * rf[1]])
    vf = np.array([YG, Z_GF]) - q_f
    e5 = abs(np.dot(vf, rf)) / np.linalg.norm(vf)
    t = info["psiB"]
    rb_ = np.array([math.cos(t), math.sin(t)])
    q_b = np.array([YD + RC_D * rb_[0], ZD + RC_D * rb_[1]])
    vb = np.array([YG, Z_GB]) - q_b
    e6 = abs(np.dot(vb, rb_)) / np.linalg.norm(vb)
    rows.append(K.row("고무줄 직선 구간이 풀리 홈의 접선", ok_tan and max(e5, e6) < 1e-6,
                      f"P→GF·GB→P·드럼 가닥 모두 접선(오차 {max(e1, e2, e3, e4, e5, e6):.1e}). 드럼 가닥은 평면 x = {XD:.1f} 위(안내 풀리 왼쪽 끝 x = {XG - RC_G:.1f})"))
    # 2. 홈에 들어올 때 각(홈 평면에서 벗어난 각)
    def tilt(p, q):
        d = np.array(q) - np.array(p)
        return abs(math.degrees(math.atan2(d[2], math.hypot(d[0], d[1]))))
    gpt = lambda ang, r, c, z: np.array([c[0] + r * math.cos(ang), c[1] + r * math.sin(ang), z])
    ang_pgf = tilt(gpt(a, RC_P, cP, Z_P), gpt(b, RC_G, cG, Z_GF))
    ang_gbp = tilt(gpt(a2, RC_G, cG, Z_GB), gpt(b2, RC_P, cP, Z_P))
    ang_f = tilt([XD, q_f[0], q_f[1]], [XD, YG, Z_GF])        # 앞 가닥이 GF 평면에 대해
    ang_b = tilt([XD, q_b[0], q_b[1]], [XD, YG, Z_GB])
    mx = max(ang_pgf, ang_gbp, ang_f, ang_b)
    rows.append(K.row("고무줄이 풀리 홈 평면 가까이로 들어감(홈 평면에서 6° 이내)", mx <= 6.0,
                      f"P→GF {ang_pgf:.1f}°, GB→P {ang_gbp:.1f}°, 앞 가닥→GF {ang_f:.1f}°, 뒤 가닥→GB {ang_b:.1f}° (V 홈 45° 안쪽에서 받아 줘요). 드럼 가닥은 드럼 홈 평면 위(0°)"))
    # 3. 홈 깊이·날
    rows_g = [("P", P_RO, P_RB, P_W), ("안내", G_RO, G_RB, G_W), ("드럼", D_RO, D_RB, D_L)]
    ok_g = all(ro - rb >= max(2.0, BAND_D) and lips(ro, rb, w) >= 2.0 - 1e-9 and rb + BAND_D <= ro - 0.2 for _, ro, rb, w in rows_g)
    rows.append(K.row("홈 깊이 2 mm 이상, 고무줄이 홈 안에 들어가고 날 2 mm 이상", ok_g,
                      ", ".join(f"{n} 깊이 {ro - rb:.1f}·날 {lips(ro, rb, w):.1f}" for n, ro, rb, w in rows_g)
                      + f" (고무줄 {BAND_D:g} mm: 윗면이 림보다 {min(ro - rb - BAND_D for _, ro, rb, _ in rows_g):.1f} mm 이상 아래)"))
    # 4. 고무줄 길이·늘어남
    lo, hi = BAND_NAT
    st_lo, st_hi = L / hi - 1, L / lo - 1
    rows.append(K.row("고무줄 길이와 늘어남(10~30%)", 0.10 <= st_lo and st_hi <= 0.30,
                      f"고무줄 가운데선 길이 {L:.0f} mm. 사는 고무줄 둘레 {lo:.0f}~{hi:.0f} mm 이면 {st_lo * 100:.0f}~{st_hi * 100:.0f}% 늘어나요"))
    # 5. 감긴 각
    wrapP = math.degrees(_wrap(info["aPG"][0] - info["aGP"][1]))
    wrapD = math.degrees(info["drum_wrap"])
    cap = math.exp(0.3 * math.radians(min(wrapP, wrapD)))
    rows.append(K.row("고무줄이 풀리에 감긴 각(헛돌지 않게 150° 이상)", wrapP >= 150 and wrapD >= 150,
                      f"P {wrapP:.0f}°, 드럼 {wrapD:.0f}° (마찰 0.3 이면 줄 당김 비 {cap:.1f} 배까지 견뎌요)"))
    # 6. 속도 비
    ratio = RC_P / RC_D
    model = (0.42 + 0.01) / (0.32 + 0.01)
    rows.append(K.row("속도 비(드럼/구동 풀리)가 3D 모델과 비슷", abs(ratio / model - 1) <= 0.05,
                      f"고무줄 가운데 반지름 P {RC_P:.1f} / 드럼 {RC_D:.1f} = {ratio:.3f} (모델 {model:.3f}, 차이 {abs(ratio / model - 1) * 100:.1f}%)"))
    # 7. 가닥 사이 간격(엇걸이)
    n = len(P)
    far = 0.0
    dmin, where = 1e9, ""
    for i in range(0, n, 2):
        for j in range(i + 1, n, 2):
            sep = min(j - i, n - (j - i)) * 2.0
            if sep < 40:
                continue
            dd = float(np.linalg.norm(P[i] - P[j]))
            if dd < dmin:
                dmin, where = dd, f"{seg[i]}↔{seg[j]}"
    rows.append(K.row("고무줄 가닥끼리 부딪히지 않음(엇갈리는 곳)", dmin >= 2 * BAND_D + 1.0, f"가장 가까운 두 가닥 사이(가운데선) {dmin:.1f} mm ({where})"))
    # 8. 겹침: 정지 자세 모든 쌍, 구동 풀리·드럼은 여러 자세
    S = solids()
    band = band_solid(0.92, 1)
    names = [k for k in S if k not in ("board",)]
    worst, wh = 0.0, ""
    skip = lambda a, b: (a.endswith("_sk") or "_sk" in a or a == "axle") and False
    pairs = 0
    stat = dict(S)
    for i, a in enumerate(names):
        for b2_ in names[i + 1:]:
            v_ = vol(stat[a] ^ stat[b2_])
            pairs += 1
            if v_ > worst:
                worst, wh = v_, f"{a}↔{b2_}"
    rows.append(K.row("부품 겹침 0 (모든 쌍, 정지 자세)", worst < 0.5, f"{pairs}쌍 검사, 가장 큰 겹침 {worst:.3f} mm³ {wh}".rstrip()))
    # 구동 풀리(손잡이 꼬치 포함)·드럼 돌리기
    worst, wh = 0.0, ""
    others = {k: m for k, m in S.items() if k not in ("P", "handle", "drum", "board")}
    for dg in range(0, 360, 30):
        mov = dict(P=pulley_p_asm(dg), handle=handle_sk(dg))
        for a, ma in mov.items():
            for b, mb in list(others.items()) + [("board", S["board"]), ("band", band)]:
                if b == "P_sk" and a == "handle":
                    pass
                v_ = vol(ma ^ mb)
                if v_ > worst:
                    worst, wh = v_, f"{a}↔{b} {dg}°"
    rows.append(K.row("구동 풀리·손잡이를 돌려도 겹침 0 (12자세)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {wh}".rstrip()))
    worst, wh = 0.0, ""
    for dg in range(0, 360, 30):
        dm = drum_asm(dg)
        for b, mb in others.items():
            v_ = vol(dm ^ mb)
            if v_ > worst:
                worst, wh = v_, f"drum↔{b} {dg}°"
    rows.append(K.row("드럼(표시 막대)을 돌려도 받침판·꼬치에 안 걸림 (12자세)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {wh}".rstrip()))
    # 고무줄 관 대 모든 부품(홈 안에서 닿는 풀리·드럼은 관을 0.92 로 줄여 홈 바닥과 겹침 0 인지 본다)
    worst, wh = 0.0, ""
    for k, m in S.items():
        v_ = vol(band ^ m)
        if v_ > worst:
            worst, wh = v_, k
    rows.append(K.row("고무줄이 홈 밖의 부품과 겹치지 않음(받침판·고리·다른 풀리)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {wh}".rstrip()))
    # 9. 살 두께
    walls = dict(
        P_바퀴살=SPOKE_W, P_바퀴테=P_RB - P_WIN, P_허브=P_HUB - K.TURN_D / 2, P_홈날=lips(P_RO, P_RB, P_W),
        손잡이_구멍둘레=BOSS_R - K.FIT_D / 2, P_팔_허브=ARM_HUB - K.TURN_D / 2, 안내_허브=G_RB - K.TURN_D / 2, 안내_날=lips(G_RO, G_RB, G_W),
        드럼_홈아래=D_RB - K.TURN_D / 2, 드럼_날=lips(D_RO, D_RB, D_L), 표시막대=PTR_W,
        드럼_바깥벽=D_RB - D_POCK, 드럼_허브=D_HUB - K.TURN_D / 2, 드럼_리브=D_RIB_W, 드럼_뚜껑=D_L - D_POCK_Z, 드럼_바깥벽_밑=D_RO - D_POCK,
        받침판_판=BR_T, 받침판_팔=ARM_X_T, 받침판_팔_구멍둘레=ARM_TOP_R - K.FIT_D / 2)
    # 받침판 판 구멍과 가장자리·팔 사이
    plate_edge = min(min(abs(x - (BR_CX - BR_HALF_X)), abs(x - (BR_CX + BR_HALF_X))) - K.FIT_D / 2 for x, _ in BR_HOLES)
    plate_edge = min(plate_edge, min(min(abs(y - BR_Y0), abs(y - BR_Y1)) - K.FIT_D / 2 for _, y in BR_HOLES))
    walls["받침판_구멍둘레"] = plate_edge
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL, f"가장 얇은 곳 {wmin:.2f} mm({wname}). 바퀴살 {SPOKE_W:g}, 팔 {ARM_X_T:g}, 판 {BR_T:g}"))
    # 10. 높이(앞뒤) 쌓기: 고무줄 평면에 홈 가운데가 오는가, 부품 사이 틈
    centers = dict(P=Z_PB + P_W / 2, GB=Z_GB0 + G_W / 2, GF=Z_GF0 + G_W / 2)
    ok_c = abs(centers["P"] - Z_P) < 1e-9 and abs(centers["GB"] - Z_GB) < 1e-9 and abs(centers["GF"] - Z_GF) < 1e-9
    gaps = dict(GB뒤=Z_GB0 - 12.0, GB앞=Z_GR_MID - (Z_GB0 + G_W), GF뒤=Z_GF0 - (Z_GR_MID + 4.0), GF앞=Z_GR_FRT - (Z_GF0 + G_W),
                P뒤=Z_PB - 4.0 * N_RING4_P, P앞=Z_PR_FRT - Z_ARM1)
    ok_gap = all(v_ >= 0.4 for v_ in gaps.values())
    rows.append(K.row("높이 쌓기: 풀리 홈 가운데 = 고무줄 평면, 고리와 0.4 mm 이상 띄움", ok_c and ok_gap,
                      f"P {Z_P:g}(모델 {10 + 15}), GB {Z_GB:g}(모델 {2.5 + 15:g}), GF {Z_GF:g}(모델 {17.5 + 15:g}). 틈 " + ", ".join(f"{k} {v_:.1f}" for k, v_ in gaps.items())))
    # 11. 드럼 홈이 받침판 가운데, 굴대가 두 팔 구멍을 지남, 표시 막대와 팔 틈
    arm_in_l, arm_in_r = BR_CX - ARM_X_IN, BR_CX + ARM_X_IN
    drum_l, drum_r = XD - D_L / 2, XD + D_L / 2 + PTR_H
    ax_l, ax_r = XD - AXLE_LEN / 2, XD + AXLE_LEN / 2
    ok_d = (arm_in_l < drum_l and drum_r < arm_in_r and ax_l <= arm_in_l - ARM_X_T + 1.0 - 1e-9 and ax_r >= arm_in_r + ARM_X_T - 1.0 + 1e-9
            and abs(XD - (XG - RC_G)) < 1e-9)
    rows.append(K.row("드럼이 받침판 팔 사이에 들어가고 굴대가 두 팔을 지남", ok_d,
                      f"드럼 x {drum_l:.1f}~{drum_r:.1f}(표시 막대 포함), 팔 안쪽 {arm_in_l:.1f}·{arm_in_r:.1f}, 막대 쪽 틈 {arm_in_r - drum_r:.1f} mm, 굴대 꼬치 x {ax_l:.1f}~{ax_r:.1f}(팔 바깥보다 {ax_r - (arm_in_r + ARM_X_T):.1f} mm 더 나옴)"))
    # 12. 축 자리가 구멍 위
    on = (K.name_of(XP, YP) == H_P and K.name_of(XG, YG) == H_G and all(K.name_of(*h) == n for h, n in zip(BR_HOLES, H_BR))
          and abs(XP - 50) < 1e-9 and abs(YP - 130) < 1e-9)
    gm = math.hypot(XG - MODEL_G[0], YG - MODEL_G[1])
    rows.append(K.row("축 자리가 뒤판 구멍 위(또는 받침판)", on,
                      f"P {H_P}({XP:g}, {YP:g}), 안내 {H_G}({XG:g}, {YG:g}) 모델에서 {gm:.1f} mm, 받침판 꼬치 {', '.join(H_BR)}, 드럼 축 x {XD:.1f} y {YD:g}(받침판 팔 구멍)"))
    # 13. 꼬치 길이
    tips = dict(P축=SK_Z1, 안내축=SK_Z1, 손잡이=HANDLE_Z1 - Z_ARM0 + 0, 받침판꼬치=BR_SK_Z1)
    over = max(SK_Z1, BR_SK_Z1)
    ok_sk = over <= 60 and Z_PR_FRT + 2 <= SK_Z1 - 1.0 + 1e-9 and Z_GR_FRT + 2 <= SK_Z1 - 1.0 + 1e-9 and BR_RING_Z + 2 <= BR_SK_Z1 - 0.5 + 1e-9
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", ok_sk, f"축 꼬치 {SK_LEN} mm: 뒤판 앞으로 {SK_Z1:.0f} mm(고리·풀리가 받쳐요), 앞 고리 앞 {SK_Z1 - Z_PR_FRT - 2:.0f} mm, 받침판 꼬치 앞끝 {BR_SK_Z1:g}"))
    # 14. 손잡이는 맨 앞
    zmax_other = max(SK_Z1, Z_BOSS1, 41.0)
    ok_h = HANDLE_Z1 <= 60.0 and ARM_R >= 18.0 and HANDLE_Z1 > zmax_other + 8 and ARM_R - BOSS_R - K.RING_OD / 2 > -1.0
    rows.append(K.row("손잡이 꼬치가 맨 앞에 있어 손이 닿음", ok_h, f"손잡이 꼬치 앞끝 z {HANDLE_Z1:g}, 다른 부품 맨 앞 z {zmax_other:g}, 꼬치 구멍 둘레 살 {BOSS_R - K.FIT_D / 2:.2f} mm, 팔 돌림 반지름 {ARM_R + BOSS_R:.1f} mm"))
    # 15. 손잡이 팔·기둥(z 30.5 이상)이 고무줄(P 가까이에서는 z 26 이하)에 닿지 않음
    pr = np.hypot(P[:, 0] - XP, P[:, 1] - YP)
    zs = P[:, 2]
    near = pr < ARM_R + BOSS_R + 12.0
    zmax_near = float(zs[near].max())
    rows.append(K.row("손잡이 팔·기둥이 고무줄에 닿지 않음", zmax_near <= Z_ARM0 - 2.0,
                      f"P 중심에서 {ARM_R + BOSS_R + 12.0:.0f} mm 안의 고무줄은 가장 앞이 z {zmax_near:.1f}, 팔 뒷면은 z {Z_ARM0:g}. 팔 돌림 반지름 {ARM_R + BOSS_R:.1f} mm"))
    # 16. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    # 17. 받침판 가운데 꼬치 4개 간격, 팔과 고리 사이
    arm_y0, arm_y1 = YD - ARM_Y_HALF, YD + ARM_Y_HALF
    clr = min(arm_y0 - max(y for _, y in BR_HOLES if y < YD) - K.RING_OD / 2, min(y for _, y in BR_HOLES if y > YD) - K.RING_OD / 2 - arm_y1)
    rows.append(K.row("받침판 꼬치 고리가 팔·드럼과 안 부딪힘", clr >= 2.0 and BR_RING_Z + 2.0 < ZD - D_RO,
                      f"고리와 팔 밑 사이 {clr:.1f} mm, 드럼 뒷면 z {ZD - D_RO:.1f} 는 받침판 꼬치·고리 앞끝 {BR_SK_Z1:g} 보다 뒤"))
    # 18. 받침판 걸이(짐작: 고무줄 한 가닥 당김 4 N 으로 가정 — 실제로 뽑아 확인 필요)
    T = 4.0
    axial = 2 * T * ZD / (BR_HOLES[2][1] - BR_HOLES[0][1])
    rows.append(K.row("받침판 걸이(꼬치 4개 + 판 앞 고리)가 앞으로 빠지지 않음(짐작)", len(BR_HOLES) == 4 and BR_RING_Z >= BR_T - 1e-9,
                      f"고무줄 한 가닥 {T:g} N 으로 짐작하면 드럼을 위로 {2 * T:g} N, 받침판 위·아래 꼬치가 앞뒤로 {axial:.1f} N 씩 받아요(세로 간격 {BR_HOLES[2][1] - BR_HOLES[0][1]:g} mm). 판 뒷면이 뒤판에 닿고 고리가 앞에서 잡아요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리, 뒤판은 z −6~0)."""
    S = solids()
    ring = lambda key, t: dict(kind="ring", t=t, solid=S[key])
    br_sk = [dict(kind="skewer", len=BRSK_LEN, at=h, solid=S[f"B_sk{k}"]) for k, h in enumerate(H_BR)]
    br_rg = [ring(f"B_ring{k}", 2) for k in range(4)]
    return dict(
        turn=0,
        view=dict(az=-30, el=20, zoom=1.0),
        steps=[
            dict(text="무대를 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 부품을 앞쪽에서 끼워요.", add=[]),
            dict(text=f"받침판 걸이부터 만들어요. 뒤판 뒤에서 E2·H2·E6·H6 구멍에 {BRSK_LEN} mm 꼬치 4개를 꽂아요. 끝이 뒤판 뒷면에서 2 mm 나오게 해요.",
                 add=br_sk),
            dict(text="받침판의 구멍 네 개를 꼬치에 끼워요. 판 앞에서 2 mm 고리를 꼬치마다 1개씩 밀어 넣어 받침판이 빠지지 않게 해요. 팔 둘이 앞으로 서요.",
                 add=[dict(kind="print", file="003-bracket.stl", solid=S["bracket"])] + br_rg),
            dict(text=f"안내 풀리 축이에요. G13 구멍에 {SK_LEN} mm 꼬치를 꽂고, 4 mm 고리 {N_RING4_G}개를 뒤판 앞면까지 밀어 넣어요. "
                      "안내 풀리 GB, 4 mm 고리 1개, 안내 풀리 GF 순서로 끼워요. 풀리와 고리 사이는 0.5 mm 띄워요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=H_G, solid=S["G_sk"])] + [ring(f"G_ring{i}", 4) for i in range(N_RING4_G)]
                     + [dict(kind="print", file="003-pulley-guide.stl", solid=S["GB"]), ring("G_ringM", 4),
                        dict(kind="print", file="003-pulley-guide.stl", solid=S["GF"])]),
            dict(text=f"구동 풀리 축이에요. P12 구멍에 {SK_LEN} mm 꼬치를 꽂고, 4 mm 고리 {N_RING4_P}개를 뒤판 앞면까지 밀어 넣어요. "
                      "구동 풀리를 손잡이 팔이 앞으로 오게 끼워요. 앞 고리는 아직 끼우지 않아요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=H_P, solid=S["P_sk"])] + [ring(f"P_ring{i}", 4) for i in range(N_RING4_P)]
                     + [dict(kind="print", file="003-pulley-drive.stl", solid=S["P"])]),
            dict(text=f"드럼이에요. 고무줄을 드럼 홈에 먼저 감고, 드럼을 받침판 팔 사이에 넣고, {AXLE_LEN} mm 꼬치를 팔 구멍·드럼 구멍·다른 팔 구멍으로 꿰요. "
                      "고무줄 윗부분은 구동 풀리와 안내 풀리 홈에 걸어요(그림은 다 건 모습이에요).",
                 add=[dict(kind="print", file="003-drum.stl", solid=S["drum"]),
                      dict(kind="skewer", len=AXLE_LEN, at="받침판 팔 구멍", solid=S["axle"]),
                      dict(kind="buy", label="둥근 고무줄(굵기 2 mm)", solid=band_solid(BAND_D / 2, 2))]),
            dict(text=f"안내 풀리 축 앞과 구동 풀리 축 앞에 2 mm 고리를 1개씩 끼워요. 구동 풀리 팔 끝 기둥에 {HANDLE_LEN} mm 손잡이 꼬치를 꽂아요.",
                 add=[ring("G_ringF", 2), ring("P_ringF", 2),
                      dict(kind="skewer", len=HANDLE_LEN, at="손잡이 기둥", solid=S["handle"])]),
            dict(text="손잡이를 반시계 방향으로 돌려요. 드럼이 옆으로 누운 축에서 돌아요. 반대로 돌리면 드럼도 반대로 돌아요.", add=[]),
        ])
