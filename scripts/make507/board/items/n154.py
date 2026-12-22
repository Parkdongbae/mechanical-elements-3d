# 154 추를 올리는 벨 크랭크(구멍판 방식) — 원판의 돌기(스터드) 셋이 돌면서 꺾인 레버(벨 크랭크)의 롤러를 차례로 밀고,
# 레버의 다른 끝에 묶은 끈이 도르래를 넘어 추를 올렸다 내린다. 원판 한 바퀴에 세 번.
# 3D 모델 src/mm507/models/m154.ts, 키트 src/mm507/kit/k154.ts(K154·state154·cord154), 설계표 docs/mm507-sheets/154.md.
# 좌표(mm): x 오른쪽 +, y 위 +, z = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 z −6~0). 길이는 모델 × 60.57(= 원판 축과 레버 축이 구멍 F5·M4 에 정확히 앉는 배율).
#
# 원본과 같은 것: 원판 반지름 0.735·돌기 궤도 0.62·돌기 셋 120도 간격, 레버 두 팔 0.667·0.623·꺾인 각 87.2도, 레버가 쉬는 각(롤러가 돌기 궤도보다 0.045 밖),
#   원판 앞면의 돌기가 롤러를 위에서 아래로 스치며 밂(시계 방향), 끈이 도르래 위를 시계 방향으로 넘어 오른쪽에서 수직으로 내려와 추에 묶임, 추 무게가 레버를 되돌림(스프링 없음).
# 바꾼 것(까닭은 GUIDE.simplify): 받침 기둥 둘 + 도르래 축 → 뒤판에 붙는 받침 하나, 돌기·롤러를 굵게(돌기 반지름 3, 롤러 5.5 — 그래서 레버가 원본 5.2도보다 크게 눌림),
#   쉬는 자리를 정하는 멈춤 기둥(원본 모델은 쉬는 자리를 식으로만 정하고 막는 것이 없음)과 레버가 너무 젖혀져 롤러가 빠지는 것을 막는 둘째 기둥, 도르래를 크게(마찰에 견줘 추가 레버를 넉넉히 되돌리게), 공 대신 100원 동전 주머니.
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

NO = 154
NAME = "추를 올리는 벨 크랭크"
MODEL = "m154"

# ═════════════════ 원본(모델 단위)과 배율 ═════════════════
M_D, M_P, M_C = (-0.70, 1.10), (0.455, 0.93), (1.00, 2.52)
M_RD, M_OR, M_STUD, M_ROLL = 0.735, 0.62, 0.032, 0.066
M_RHO, M_PSI = 0.665, math.radians(-37.2)
M_UP, M_EYE = 0.623, (0.21, 1.503)
D_H, P_H, C_H = "F5", "M4", "R12"
PEG_H = ["K1", "K9"]
D, P, C = K.hole(D_H), K.hole(P_H), K.hole(C_H)
S = math.dist(D, P) / math.dist(M_D, M_P)            # 60.57 mm
_ROT = math.atan2(P[1] - D[1], P[0] - D[0]) - math.atan2(M_P[1] - M_D[1], M_P[0] - M_D[0])   # 두 축을 잇는 줄이 돌아간 각 0.24도
_mr = (M_D[0] + M_RHO * math.cos(M_PSI) - M_P[0], M_D[1] + M_RHO * math.sin(M_PSI) - M_P[1])
LA = math.hypot(*_mr) * S                            # 아래팔(레버 축 ~ 롤러) 40.4
LU = M_UP * S                                        # 위팔(레버 축 ~ 끈 구멍) 37.7
PHI0 = math.degrees(math.atan2(_mr[1], _mr[0]) + _ROT)      # 쉬는 자리의 아래팔 방향(도)
BETA = math.degrees(math.atan2(M_EYE[1] - M_P[1], M_EYE[0] - M_P[0])) - math.degrees(math.atan2(_mr[1], _mr[0]))   # 위팔 − 아래팔(도)
OR = M_OR * S                                        # 돌기 궤도 37.6
RD = M_RD * S                                        # 원판 반지름 44.5
M_KICK, M_LIFT = 5.19, 0.046 * S                     # 원본 눌림 각·추가 오르는 높이(이 배율로 2.8 mm)

# ═════════════════ 치수 ═════════════════
R_ST, R_RO = 3.0, 5.5              # 돌기·롤러 반지름
RC = R_ST + R_RO                   # 닿을 때 중심 사이
R_PIN = 3.0                        # 롤러 핀(레버와 한 몸)
RO_BORE = 3.15                     # 롤러 구멍 반지름
R_SH = 5.0                         # 받침 한 몸 원판 굴대 반지름
R_BORE = 5.15                      # 굴대 구멍 반지름
R_SHL, R_BORL = 4.75, 4.9          # 레버 쪽 굴대·구멍 반지름(가늘수록 마찰이 덜 거슬러 추가 잘 되돌림. 살 2 mm 가 남는 가장 가는 값)
PAD_T = 4.0                        # 받침 판
COL_Z = PAD_T + 1.0                # 굴대 뿌리 목(원판이 기울어도 판에 안 닿게)
Z0 = COL_Z + 0.2                   # 원판·레버 허브 뒤
T_D = 5.0                          # 원판 두께
ZD1 = Z0 + T_D                     # 원판 앞면 10.2
ZST = ZD1 + 7.4                    # 돌기 앞끝 17.6
Z_HUB_D = 20.0                     # 원판 허브·손잡이 돋움 앞끝
R_HUB_D = 8.0
ZL0, ZL1 = 19.2, 23.2              # 레버 판
Z_PIN = ZD1 + 1.6                  # 롤러 핀 뒤끝
RO_L = 6.2                         # 롤러 길이
R_HUB_L = 8.0
ZR = (ZL0 + ZL1) / 2               # 끈 높이 21.2
W_LO, W_UP = 14.0, 12.5            # 아래팔·위팔 폭
R_EYE_END, R_EYE = 6.25, 1.5        # 위팔 끝 둥글기·끈 구멍
R_POST, S_POST = 5.0, 26.0         # 멈춤 기둥 반지름, 레버 축에서 위팔을 따라 잰 자리
STOP_DEG, S_LOW, R_LOW = 11.5, 24.0, 4.0   # 둘째(아래) 멈춤 기둥: 레버가 쉬는 자리에서 이만큼 눌리면 아래팔에 닿음. 레버 축에서 잰 자리, 반지름
RR = 27.0                          # 도르래 끈 가운데 반지름
ROPE_D = 1.5
RG = RR - ROPE_D / 2 - 0.05        # 홈 바닥
G_DEP, G_FLAT = 2.5, 1.6           # 홈 깊이·바닥 폭
P_HALF = G_FLAT / 2 + G_DEP + 2.0  # 도르래 반 두께 5.3
ZP0, ZP1 = ZR - P_HALF, ZR + P_HALF
Z_HUB_P = 30.0
R_HUB_P = 6.0
Z_BOSS = ZP0 - 0.3                 # 도르래 자리 받침 기둥 앞끝
R_BOSS = 7.0
HR = 20.0                          # 손잡이 구멍이 축에서 떨어진 거리
HA = 60.0                          # 손잡이 방향(돌기 0 에서 잰 도)
R_HB = 5.5
HANDLE_LEN, H_BOT = 45, 8.0        # 손잡이 꼬치 길이, 구멍 바닥 z
HANDLE_TIP = H_BOT + HANDLE_LEN
RING_T, RING_GAP = 2.0, 0.2
SK_BACK = K.BOARD_T + 2.0
SK_LEN = dict(d=35, p=40, c=45, peg=15)
FINGER_D, FINGER_LEN, FINGER_GAP = 16.0, 15.0, 13.2
HAND_N = 10.0
COIN_D, COIN_T, COIN_G, N_COIN = 24.0, 1.75, 5.42, 6
B_WI, B_ZI, B_W, B_FL, B_SIDE, B_BAR = 25.2, N_COIN * COIN_T + 0.9, 2.0, 2.0, 8.0, 33.0
B_BAR_H, B_BAR_W, B_TOP_W = 4.0, 6.0, 12.0
Y_BAG = 37.0                       # 쉴 때 주머니 바닥 높이(바닥판 윗면에서 29 mm = 손가락 두 개쯤)
Y_BAR = Y_BAG + B_BAR + B_BAR_H / 2
FILL, DENS = 0.4, 1.24e-3          # 가장 가볍게 채울 때 꽉 찬 무게의 몇 배, 그램/세제곱 mm
LIM_LAYER, LIM_FLAT, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
PEG_LIM = 15.0 / 1.1
PINCH_LIM = 140.0 / 4.0 / 1.1
MU_LOCK = 0.77 * 1.1
MUS = (0.2, 0.3, 0.5)

SKEWERS = [
    dict(len=HANDLE_LEN, count=1, use="손잡이(원판 앞의 구멍에 꽂아요)", at=[]),
    dict(len=SK_LEN["c"], count=1, use="도르래 축", at=[C_H]),
    dict(len=SK_LEN["p"], count=1, use="레버 축(받침 굴대 속을 지나요)", at=[P_H]),
    dict(len=SK_LEN["d"], count=1, use="원판 축(받침 굴대 속을 지나요)", at=[D_H]),
    dict(len=SK_LEN["peg"], count=2, use="받침 붙잡기", at=list(PEG_H)),
]
RINGS = {2: 3, 4: 0}


# ═════════════════ 기본 도구 ═════════════════
def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, max(8, n // 4))


def cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def pol(r, deg, c=(0.0, 0.0)):
    t = math.radians(deg)
    return (c[0] + r * math.cos(t), c[1] + r * math.sin(t))


def cross(a, b):
    return float(a[0] * b[1] - a[1] * b[0])


def ovl(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _tilt(m, cx, cy, cd, ax_deg, th_deg):
    """입체를 점 (cx, cy, cd) 를 지나고 xy 평면에서 ax_deg 방향인 축 둘레로 th_deg 만큼 기울임"""
    t = m.translate((-cx, -cy, -cd)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate((cx, cy, cd))


def _flat_down(m):
    return m.translate((0.0, 0.0, -m.bounding_box()[2]))


def mass_g(m, fill=FILL):
    return float(m.volume()) * DENS * fill


def tube(pts, r=ROPE_D / 2, seg=10):
    """점을 잇는 끈 입체(공으로 이은 원기둥)"""
    out = []
    for a, b in zip(pts[:-1], pts[1:]):
        a, b = np.array(a, float), np.array(b, float)
        if np.linalg.norm(b - a) < 1e-9:
            continue
        ball = mf.Manifold.sphere(r, seg)
        out.append(mf.Manifold.batch_hull([ball.translate(tuple(a)), ball.translate(tuple(b))]))
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


# ═════════════════ 움직임(원본 k154 와 같은 두 원 접촉식, 돌기·롤러 반지름만 우리 값) ═════════════════
def stud_xy(a):
    """돌기 중심(세계 방향 a 도)"""
    return pol(OR, a, D)


def phi_contact(a, rc=RC, d=D, p=P):
    """방향 a 도의 돌기가 롤러에 닿아 있을 때 아래팔 방향(도). 닿을 수 없으면 None"""
    s = pol(OR, a, d)
    v = (s[0] - p[0], s[1] - p[1])
    q = math.hypot(*v)
    if q >= LA + rc or q <= abs(LA - rc):
        return None
    c = math.degrees(math.acos((LA * LA + q * q - rc * rc) / (2 * LA * q)))
    th = math.degrees(math.atan2(v[1], v[0]))
    return (th + c + 180.0) % 360.0 - 180.0


def phi_of(a0, rc=RC, d=D, p=P, rest=None):
    """원판을 돌려 돌기 0 이 방향 a0 도에 있을 때 레버 각(도): 추가 레버를 멈춤 기둥에 대고 있고, 닿은 돌기만 레버를 민다"""
    best = PHI0 if rest is None else rest
    for k in range(3):
        f = phi_contact(a0 + 120.0 * k, rc, d, p)
        if f is not None and f < PHI0 + 60.0:
            best = max(best, f)
    return best


@lru_cache(None)
def contact_span():
    """시계 방향으로 돌 때: 닿기 시작하는 돌기 방향, 가장 많이 눌린 방향, 떨어지는 방향, 가장 큰 눌림(도), 떨어질 때 남은 눌림(도)"""
    n = 40000
    A = [(20.0 - 90.0 * i / n) for i in range(n)]
    on = [(a, f) for a in A for f in [phi_contact(a)] if f is not None and PHI0 < f < PHI0 + 60.0]
    pk = max(on, key=lambda q: q[1])
    return on[0][0], pk[0], on[-1][0], pk[1] - PHI0, on[-1][1] - PHI0


@lru_cache(None)
def rev_block():
    """거꾸로(시계 반대) 돌 때 돌기가 쉬는 롤러에 걸리는 돌기 방향(도)"""
    r = pol(LA, PHI0, P)
    q, th = math.dist(r, D), math.degrees(math.atan2(r[1] - D[1], r[0] - D[0]))
    return th - math.degrees(math.acos((OR * OR + q * q - RC * RC) / (2 * OR * q)))


def eye_xy(phi):
    return pol(LU, phi + BETA, P)


def cord_path(eye, cc, r, x_len, seg=60):
    """끈 길(GLM 이 만든 함수를 줄임): 구멍 eye 에서 곧게 가 도르래(가운데 cc, 끈 가운데 반지름 r)의 왼쪽 위에 닿고, 위를 시계 방향으로 넘어
    오른쪽 끝에서 수직으로 내려온다. 원본 cord154 와 같은 닫힌 식"""
    dx, dy = cc[0] - eye[0], cc[1] - eye[1]
    q = math.hypot(dx, dy)
    straight = math.sqrt(q * q - r * r)
    ux, uy, sa, ca = dx / q, dy / q, r / q, straight / q
    tx, ty = eye[0] + straight * (ux * ca - uy * sa), eye[1] + straight * (ux * sa + uy * ca)
    wrap = math.atan2(ty - cc[1], tx - cc[0]) % (2 * math.pi)
    arc = [(cc[0] + r * math.cos(wrap * (1 - i / (seg + 1))), cc[1] + r * math.sin(wrap * (1 - i / (seg + 1)))) for i in range(1, seg + 1)]
    hook = (cc[0] + r, cc[1] - (x_len - straight - wrap * r))
    return dict(pts=[tuple(eye), (tx, ty)] + arc + [(cc[0] + r, cc[1]), hook], tangent=(tx, ty), wrap=wrap, straight=straight, hook=hook)


def moment_arm(p, eye, t):
    """점 p 에서 줄 eye–t 까지 거리"""
    dx, dy = t[0] - eye[0], t[1] - eye[1]
    return abs(dx * (p[1] - eye[1]) - dy * (p[0] - eye[0])) / math.hypot(dx, dy)


@lru_cache(None)
def cord_len():
    """쉴 때 주머니 가로 막대가 Y_BAR 에 오는 끈 길이(구멍 가운데 ~ 가로 막대 가운데)"""
    p0 = cord_path(eye_xy(PHI0), C, RR, 0.0)
    return p0["straight"] + p0["wrap"] * RR + C[1] - Y_BAR


def cord_at(phi):
    return cord_path(eye_xy(phi), C, RR, cord_len())


def lift_of(phi):
    return cord_at(phi)["hook"][1] - Y_BAR


def cord_arm(phi):
    """레버 축에서 끈까지 거리(지렛대)"""
    e = eye_xy(phi)
    return moment_arm(P, e, cord_at(phi)["tangent"])


def rope_cut_cm():
    return int(math.ceil((cord_len() + 2 * 70.0) / 50.0) * 5)


# ═════════════════ 입체 ═════════════════
def post_xy():
    """멈춤 기둥 가운데: 쉬는 위팔의 오른쪽 옆면에 꼭 닿는 자리"""
    u, a = pol(1.0, PHI0 + BETA), PHI0 + BETA - 90.0
    n = pol(1.0, a)
    return (P[0] + S_POST * u[0] + (W_UP / 2 + R_POST) * n[0], P[1] + S_POST * u[1] + (W_UP / 2 + R_POST) * n[1])


def low_post_xy():
    """둘째 멈춤 기둥 가운데: 레버가 STOP_DEG 만큼 눌렸을 때 아래팔 아래쪽 옆면에 꼭 닿는 자리"""
    f = PHI0 + STOP_DEG
    u, n = pol(1.0, f), pol(1.0, f + 90.0)
    h = W_LO / 2 - (W_LO / 2 - R_RO - 0.5) * S_LOW / LA + R_LOW
    return (P[0] + S_LOW * u[0] + h * n[0], P[1] + S_LOW * u[1] + h * n[1])


@lru_cache(None)
def base_plan():
    q, q2 = post_xy(), low_post_xy()
    k1, k9 = K.hole(PEG_H[0]), K.hole(PEG_H[1])
    st = [LineString(l).buffer(6.0, 16) for l in ([D, P], [P, q, C], [D, k1, P], [D, k9, q])]
    g = unary_union(st + [circ(14.0, *D), circ(13.0, *P), circ(12.0, *C), circ(9.0, *q), circ(8.0, *q2), circ(7.0, *k1), circ(7.0, *k9)])
    for h in (D, P, C, k1, k9):
        g = g.difference(K.fit_hole(*h))
    return g


@lru_cache(None)
def base_solid():
    q = post_xy()
    hole = lambda h: K.fit_hole(*h)
    m = K.prism(base_plan(), 0.0, PAD_T)
    for c in (D, P):
        m += K.prism(circ(7.5, *c).difference(hole(c)), PAD_T - 0.01, COL_Z)
    m += K.prism(circ(R_SH, *D).difference(hole(D)), PAD_T - 0.01, Z_HUB_D - 0.2)
    m += K.prism(circ(R_SHL, *P).difference(hole(P)), PAD_T - 0.01, ZL1 - 0.2)
    m += K.prism(circ(R_BOSS, *C).difference(hole(C)), PAD_T - 0.01, Z_BOSS)
    m += K.prism(circ(R_POST, *q), PAD_T - 0.01, ZL1)
    m += K.prism(circ(R_LOW, *low_post_xy()), PAD_T - 0.01, ZL1)
    return m


def disk_plan():
    """원판(원점 = 축, 돌기 0 이 +x): 바깥 테 + 허브 + 바퀴살 셋(손잡이가 선 살 포함)"""
    g = circ(RD, n=256).difference(circ(OR - 7.5, n=192))
    spokes = [LineString([(0, 0), pol(OR, HA + 120.0 * k)]).buffer(7.0, 8) for k in range(3)]
    g = unary_union([g, circ(12.0)] + spokes)
    return g.difference(circ(R_BORE))


@lru_cache(None)
def disk_local():
    h = pol(HR, HA)
    m = K.prism(disk_plan(), Z0, ZD1) + K.prism(circ(R_HUB_D).difference(circ(R_BORE)), ZD1 - 0.01, Z_HUB_D) + cyl(R_HB, ZD1 - 0.01, Z_HUB_D, *h)
    for k in range(3):
        m += cyl(R_ST, ZD1 - 0.01, ZST, *pol(OR, 120.0 * k), 96)
    return m - K.prism(K.fit_hole(*h), H_BOT, Z_HUB_D + 1)


def disk_solid(a0):
    """돌기 0 이 방향 a0 도인 원판"""
    return disk_local().rotate((0, 0, a0)).translate((D[0], D[1], 0.0))


def handle_xy(a0):
    return pol(HR, a0 + HA, D)


def handle_solid(a0):
    x, y = handle_xy(a0)
    return cyl(K.SKEWER_D / 2, H_BOT, HANDLE_TIP, x, y, 32)


def lever_plan():
    """레버 판(원점 = 레버 축, 아래팔이 +x)"""
    lo = Polygon([(0, W_LO / 2), (LA, R_RO + 0.5), (LA, -R_RO - 0.5), (0, -W_LO / 2)])
    e = pol(LU, BETA)
    up = affinity.rotate(box(0, -W_UP / 2, LU, W_UP / 2), BETA, origin=(0, 0))
    g = unary_union([lo, circ(R_RO + 0.5, LA, 0.0), up, circ(R_EYE_END, *e), circ(10.0)])
    return g.difference(circ(R_BORL)).difference(circ(R_EYE, *e))


@lru_cache(None)
def lever_local():
    return (K.prism(lever_plan(), ZL0, ZL1) + K.prism(circ(R_HUB_L).difference(circ(R_BORL)), Z0, ZL0 + 0.01)
            + cyl(R_PIN, Z_PIN, ZL0 + 0.01, LA, 0.0, 96))


def lever_solid(phi):
    return lever_local().rotate((0, 0, phi)).translate((P[0], P[1], 0.0))


def roller_plan():
    return circ(R_RO).difference(circ(RO_BORE))


ZRO0 = (ZD1 + ZL0 - RO_L) / 2      # 롤러 뒤끝(앞뒤로 놀 수 있는 자리의 가운데)


def roller_solid(phi, dz=0.0):
    x, y = pol(LA, phi, P)
    return K.prism(roller_plan(), ZRO0 + dz, ZRO0 + dz + RO_L).translate((x, y, 0.0))


def pulley_local(z0, z1, zc, z_front, r_groove, depth, flat, r_bore, r_hub, n_win, r_win):
    """도르래(원점 = 축, GLM 이 만든 함수를 줄임): 45도 비탈 홈이 난 테 + 앞으로 긴 허브, 둥근 창 n_win 개"""
    ro, hf = r_groove + depth, flat / 2.0
    prof = [(r_bore, z0), (ro, z0), (ro, zc - hf - depth), (r_groove, zc - hf), (r_groove, zc + hf), (ro, zc + hf + depth), (ro, z1), (r_hub, z1), (r_hub, z_front), (r_bore, z_front)]
    m = mf.Manifold.revolve(mf.CrossSection([prof], mf.FillRule.NonZero), 128)
    for i in range(n_win):
        m -= cyl(r_win, z0 - 1.0, z_front + 1.0, *pol((r_hub + r_groove) / 2.0, 360.0 * i / n_win), 48)
    return m


@lru_cache(None)
def pulley_l():
    return pulley_local(ZP0, ZP1, ZR, Z_HUB_P, RG, G_DEP, G_FLAT, K.TURN_D / 2, R_HUB_P, 6, 5.5)


def pulley_solid(phi):
    p, p0 = cord_at(phi), cord_at(PHI0)
    spin = -math.degrees((p["straight"] + p["wrap"] * RR - p0["straight"] - p0["wrap"] * RR) / RR)
    return pulley_l().rotate((0, 0, -spin)).translate((C[0], C[1], 0.0))


def bag_plate(wi, wall, floor, y_bar, bar_h, top_w, y_taper):
    w = wi / 2.0 + wall
    return Polygon([(-w, 0), (w, 0), (w, y_taper), (top_w / 2, y_bar), (top_w / 2, y_bar + bar_h), (-top_w / 2, y_bar + bar_h), (-top_w / 2, y_bar), (-w, y_taper)])


def basket_local(wi, zi, wall, floor, y_side, y_bar, bar_h, bar_w, top_w, y_taper):
    """추 주머니(x 좌우, y 위(바닥 0), z 앞뒤): 바닥 + 낮은 옆벽 둘 + 창 난 앞뒤 판 + 끈을 묶는 가로 막대.
    통짜에서 속을 파내어 만듦(GLM 이 만든, 조각을 붙이는 함수는 맞닿은 면 때문에 STL 에 틈이 생겨 바꿈)"""
    w, d, h = wi / 2.0 + wall, zi / 2.0, y_bar + bar_h
    m = K.prism(bag_plate(wi, wall, floor, y_bar, bar_h, top_w, y_taper), -d - wall, d + wall)
    cut = unary_union([box(-wi / 2, floor, wi / 2, y_side + 1.0), box(-w - 1, y_side, w + 1, y_bar), box(-w - 1, y_bar - 1, -bar_w / 2, h + 1), box(bar_w / 2, y_bar - 1, w + 1, h + 1)])
    return m - K.prism(cut, -d, d) - K.prism(circ(7.0, 0.0, floor + 12.0), -d - wall - 1, d + wall + 1)


def coins_local(n, dia, t, floor):
    """세워 담은 동전 n 개(GLM 이 만든 함수를 줄임)"""
    th = t - 0.04
    return [cyl(dia / 2, (i - n / 2.0) * th, (i + 1 - n / 2.0) * th - 0.005, 0.0, floor + 0.005 + dia / 2, 96) for i in range(n)]


@lru_cache(None)
def bag_l():
    return basket_local(B_WI, B_ZI, B_W, B_FL, B_SIDE, B_BAR, B_BAR_H, B_BAR_W, B_TOP_W, 20.0)


def bag_solid(phi):
    return bag_l().translate((C[0] + RR, cord_at(phi)["hook"][1] - B_BAR - B_BAR_H / 2, ZR))


def coin_solids(phi):
    return [c.translate((C[0] + RR, cord_at(phi)["hook"][1] - B_BAR - B_BAR_H / 2, ZR)) for c in coins_local(N_COIN, COIN_D, COIN_T, B_FL)]


def rope_pts(phi):
    """끈 가운데 줄(입체): 구멍 가장자리에서 시작해 가로 막대 위까지"""
    pts = cord_at(phi)["pts"]
    e, t = pts[0], pts[1]
    q = math.dist(e, t)
    st = R_EYE_END + 1.0
    a = (e[0] + (t[0] - e[0]) * st / q, e[1] + (t[1] - e[1]) * st / q)
    h = pts[-1]
    return [(x, y, ZR) for x, y in [a] + pts[1:-1] + [(h[0], h[1] + B_BAR_H / 2 + 1.0)]]


def rope_solid(phi):
    return tube(rope_pts(phi))


def knots_solid(phi):
    """두 매듭 고리(그림용): 구멍을 지나 팔 끝을 감은 고리, 가로 막대를 감은 고리"""
    e = eye_xy(phi)
    pts = rope_pts(phi)
    a = pts[0]
    r = ROPE_D / 2 + 0.1
    l1 = tube([a, (a[0], a[1], ZL1 + r), (e[0], e[1], ZL1 + r), (e[0], e[1], ZL0 - r), (a[0], a[1], ZL0 - r), a])
    h = pts[-1]
    y1 = h[1] - 1.0 - B_BAR_H - 1.0
    w = B_BAR_W / 2 + r
    l2 = tube([h, (h[0] - w, h[1] - 1.0, ZR), (h[0] - w, y1, ZR), (h[0] + w, y1, ZR), (h[0] + w, h[1] - 1.0, ZR), h])
    return l1 + l2


def sk(h, n):
    return cyl(K.SKEWER_D / 2, -SK_BACK, n - SK_BACK, *h, 32)


def ring(h, z):
    return K.prism(circ(K.RING_OD / 2, *h, 64).difference(circ(K.RING_D / 2, *h, 48)), z, z + RING_T)


RINGS_Z = {"원판 고리": (D, Z_HUB_D + RING_GAP), "레버 고리": (P, ZL1 + RING_GAP), "도르래 고리": (C, Z_HUB_P + RING_GAP)}


@lru_cache(None)
def statics():
    o = {"뒤판": bx(*K.BOARD_X, *K.BOARD_Y, -K.BOARD_T, 0.0), "바닥판": bx(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0), "받침": base_solid(),
         "원판 축 꼬치": sk(D, SK_LEN["d"]), "레버 축 꼬치": sk(P, SK_LEN["p"]), "도르래 축 꼬치": sk(C, SK_LEN["c"])}
    for h in PEG_H:
        o[f"{h} 꼬치"] = sk(K.hole(h), SK_LEN["peg"])
    for n, (h, z) in RINGS_Z.items():
        o[n] = ring(h, z)
    return o


def movers(a0):
    f = phi_of(a0)
    o = {"원판": disk_solid(a0), "손잡이 꼬치": handle_solid(a0), "레버": lever_solid(f), "롤러": roller_solid(f), "도르래": pulley_solid(f), "주머니": bag_solid(f), "끈": rope_solid(f)}
    for i, c in enumerate(coin_solids(f)):
        o[f"동전 {i + 1}"] = c
    return o



A_ON, A_PK, A_OFF, KICK, SNAP = contact_span()
A_REV = rev_block()
A_FIG = round(A_ON, 2) + 0.02      # 그림 자세: 돌기 0 이 롤러에 막 닿으려는 순간(원본 t = 1, 판화의 순간)
LIFT = lift_of(PHI0 + KICK)
SPAN = A_ON - A_OFF                # 돌기 하나가 롤러에 닿아 있는 원판 각


def base_print():
    return base_solid()


def disk_print():
    return _flat_down(disk_local())


def lever_print():
    return _flat_down(lever_local().rotate((180.0, 0.0, 0.0)))


def roller_print():
    return K.prism(roller_plan(), 0.0, RO_L)


def pulley_print():
    return _flat_down(pulley_l())


def bag_print():
    return _flat_down(bag_l().rotate((90.0, 0.0, 0.0)))


NOSUP = "서포트(허공에 뜬 곳을 받치는 기둥)는 필요 없어요"
PARTS = [
    dict(file="154-base.stl", label="받침(뒤판에 대는 판 + 굴대 둘 + 도르래 자리 기둥 + 멈춤 기둥 둘, 한 몸)", count=1, make=base_print,
         pose=f"판의 뒷면을 바닥에 놓고 기둥들이 위로 서게 뽑아요. 벽은 4겹, 채움(속을 채우는 정도)은 30퍼센트 이상으로 해요. {NOSUP}"),
    dict(file="154-disk.stl", label="원판(돌기 셋 + 손잡이 구멍 기둥, 한 몸)", count=1, make=disk_print,
         pose="평평한 뒷면을 바닥에 놓고 돌기가 위로 서게 뽑아요. 벽은 4겹으로 해요"),
    dict(file="154-lever.stl", label="꺾인 레버(두 팔 + 허브 + 롤러 핀, 한 몸)", count=1, make=lever_print,
         pose="평평한 앞면을 바닥에 놓고 허브와 핀이 위로 서게 뽑아요. 벽은 4겹으로 해요"),
    dict(file="154-roller.stl", label="롤러(레버 끝에서 구르는 작은 바퀴)", count=1, make=roller_print, pose="눕혀서 뽑아요"),
    dict(file="154-pulley.stl", label="도르래(홈에 끈을 거는 바퀴)", count=1, make=pulley_print, pose="넓은 뒷면을 바닥에 놓고 긴 허브가 위로 서게 뽑아요"),
    dict(file="154-pouch.stl", label="추 주머니(100원 동전을 담는 통)", count=1, make=bag_print, pose="주머니 바닥을 바닥에 놓고 똑바로 세워 뽑아요"),
]
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", f"{rope_cut_cm()} cm 1줄"), ("추: 100원 동전(집에 있는 것)", f"{N_COIN}개")]


# ═════════════════ 힘 ═════════════════
def contact(a, phi, dr=-1):
    """돌기(방향 a)와 롤러(레버 각 phi)의 접촉: 롤러 쪽 법선 n, 접선 t(돌기가 미끄러지는 쪽), 접점, 돌기 속도 방향 v. dr = −1 시계(앞으로), +1 거꾸로"""
    s, r = stud_xy(a), pol(LA, phi, P)
    q = math.dist(s, r)
    n = ((r[0] - s[0]) / q, (r[1] - s[1]) / q)
    v = pol(1.0, a + 90.0 * dr)
    t = (-n[1], n[0])
    rate = 0.0                      # 원판이 1 라디안 돌 때 레버가 도는 라디안
    if dr < 0:
        f0, f1 = phi_contact(a), phi_contact(a - 0.02)
        rate = (f1 - f0) / 0.02 if f0 is not None and f1 is not None else 0.0
    w = pol(1.0, phi + 90.0)
    vr = ((OR * v[0] - rate * LA * w[0]), (OR * v[1] - rate * LA * w[1]))
    if vr[0] * t[0] + vr[1] * t[1] < 0:
        t = (-t[0], -t[1])
    return n, t, (s[0] + n[0] * R_ST, s[1] + n[1] * R_ST), v


def lever_drive(mu, a, phi):
    """돌기가 1 뉴턴으로 밀 때 레버를 눌러 돌리는 돌림힘 − 레버 굴대 마찰(뉴턴밀리미터). 롤러가 전혀 구르지 않고 미끄러지는 가장 나쁜 경우로 봄. 0 이하면 잠김"""
    n, t, cp, _ = contact(a, phi)
    F = (n[0] + mu * t[0], n[1] + mu * t[1])
    return cross((cp[0] - P[0], cp[1] - P[1]), F) - mu * R_SHL * math.hypot(*F)


@lru_cache(None)
def lock_mu():
    """앞으로 돌려 레버를 누르는 모든 자세(0.1도마다)에서 잠기기 시작하는 마찰 계수: (값, 돌기 방향)"""
    best, at = 9.0, 0.0
    for i in range(int((A_ON - A_PK) / 0.1) + 1):
        a = A_ON - 0.001 - 0.1 * i
        f = phi_contact(a)
        lo, hi = 0.0, 9.0
        if lever_drive(hi, a, f) > 0:
            continue
        for _ in range(40):
            mid = (lo + hi) / 2
            if lever_drive(mid, a, f) > 0:
                lo = mid
            else:
                hi = mid
        if lo < best:
            best, at = lo, a
    return best, at


def pulley_load(phi, t1, t2):
    """끈 두 가닥의 당김(레버 쪽 t1, 추 쪽 t2)이 도르래에 거는 힘"""
    e, T = eye_xy(phi), cord_at(phi)["tangent"]
    q = math.dist(e, T)
    return ((e[0] - T[0]) / q * t1, (e[1] - T[1]) / q * t1 - t2 - mass_g(pulley_l()) * 9.81e-3)


def pulley_lock_mu():
    """도르래가 축 마찰로 잠겨 돌지 않게 되는 마찰 계수(축 꼬치 반지름, 두 가닥이 같은 힘일 때)"""
    w = pulley_load(PHI0, 1.0, 1.0)
    return 2.0 * RR / (K.SKEWER_D / 2 * math.hypot(*w)) / 2.0


def hang_g():
    return mass_g(bag_l()) + N_COIN * COIN_G


@lru_cache(None)
def lever_cm():
    tm = K.to_mesh(lever_local())
    return mass_g(lever_local()), tuple(tm.center_mass)


def return_torques(phi, mu):
    """추가 레버를 되돌리는 돌림힘과 그것을 막는 마찰 돌림힘(뉴턴밀리미터). 마찰 = 도르래 축 + 레버 굴대"""
    W = hang_g() * 9.81e-3
    arm = cord_arm(phi)
    ml, cm = lever_cm()
    c = pol(math.hypot(cm[0], cm[1]), math.degrees(math.atan2(cm[1], cm[0])) + phi)
    mr = mass_g(roller_print())
    r = pol(LA, phi)
    self_ = 9.81e-3 * (ml * c[0] + mr * r[0])          # 레버·롤러 무게의 돌림힘(반시계 +)
    drive = W * arm + self_                              # self_ 는 왼쪽 팔이 무거워 부호가 반대일 수 있음
    lossP = mu * K.SKEWER_D / 2 * math.hypot(*pulley_load(phi, W, W)) / RR * arm
    e, T = eye_xy(phi), cord_at(phi)["tangent"]
    q = math.dist(e, T)
    R = (W * (T[0] - e[0]) / q, W * (T[1] - e[1]) / q - 9.81e-3 * (ml + mr))
    return drive, lossP + mu * R_SHL * math.hypot(*R), W * arm, self_


@lru_cache(None)
def return_margin(mu):
    q = [return_torques(PHI0 + KICK * k / 20.0, mu) for k in range(21)]
    return min((a / b, a, b) for a, b, _, _ in q)


@lru_cache(None)
def fall_time():
    """가장 많이 눌린 레버가 돌기에서 떨어져 추 무게만으로 쉬는 자리까지 돌아오는 시간(초, 마찰 0.5, 가장 약한 되돌림 힘으로 고르게 빨라진다고 봄)과 각가속도"""
    tm = K.to_mesh(lever_local())
    ml, cm = lever_cm()
    inert = float(tm.moment_inertia[2][2]) * DENS * FILL + ml * (cm[0] ** 2 + cm[1] ** 2) + mass_g(roller_print()) * LA ** 2
    inert += (hang_g() + mass_g(pulley_l()) / 2) * cord_arm(PHI0) ** 2      # 추와 도르래(둘레 속도가 끈과 같음)
    acc = min(a - b for a, b, _, _ in [return_torques(PHI0 + KICK * k / 20.0, 0.5) for k in range(21)]) * 1e6 / inert
    return math.sqrt(2 * math.radians(KICK) / acc), acc


def held(mu, dr):
    """추나 레버를 꽉 붙잡은 채 손잡이를 손 10 뉴턴으로 돌릴 때의 힘. dr = −1: 앞으로(끈이 버팀), +1: 거꾸로(멈춤 기둥이 버팀).
    손 돌림힘 = 접촉 힘 × 지렛대(마찰 포함) + 원판 굴대 마찰. 돌려주는 것: 자세마다 dict(N, F, cp, T, Fp, Rp, ...)"""
    out = []
    if dr < 0:
        poses = [(A_ON - (A_ON - A_PK) * k / 40.0 - 0.001, None) for k in range(41)]
    else:
        poses = [(A_REV, PHI0)]
    for a, f in poses:
        f = phi_contact(a) if f is None else f
        n, t, cp, v = contact(a, f, dr)
        arm = OR * ((n[0] * v[0] + n[1] * v[1]) + mu * (t[0] * v[0] + t[1] * v[1]))
        N = HAND_N * HR / (arm + mu * R_SH * math.hypot(1.0, mu))
        F = (N * (n[0] + mu * t[0]), N * (n[1] + mu * t[1]))
        M = cross((cp[0] - P[0], cp[1] - P[1]), F)
        if dr < 0:
            e, T = eye_xy(f), cord_at(f)["tangent"]
            q = math.dist(e, T)
            B = M / cord_arm(f)
            Fb, zb = (B * (T[0] - e[0]) / q, B * (T[1] - e[1]) / q), ZR
        else:
            B = abs(M) / S_POST
            nn = pol(1.0, PHI0 + BETA + 90.0)
            Fb, zb = (B * nn[0], B * nn[1]), ZR
        out.append(dict(a=a, phi=f, N=N, F=F, cp=cp, M=M, B=B, Fb=Fb, mu=mu, dr=dr))
    return out


def vm(m, v, c, w, area, tor=0.0, wt=1.0, round_=False):
    """굽힘 m·전단 v·비틀림 tor 를 받는 단면의 폰 미제스 응력(가장자리: 굽힘 + 비틀림, 가운데: 전단 + 비틀림 중 큰 값)"""
    s, tt = m / w, tor / wt
    tv = (4.0 / 3.0 if round_ else 1.5) * v / area
    return max(math.sqrt(s * s + 3 * tt * tt), math.sqrt(3.0) * (tv + tt))


def w_ring(ro, ri=0.0):
    return math.pi * (ro ** 4 - ri ** 4) / (4 * ro), math.pi * (ro * ro - ri * ri)


def arm_sigma(M, V, wd, tor):
    """레버 팔 단면(폭 wd, 두께 4): 판 안쪽 굽힘 M(응력 집중 1.5배), 전단 V, 비틀림 tor"""
    t = ZL1 - ZL0
    return vm(1.5 * M, V, wd / 2, t * wd * wd / 6, t * wd, tor, 0.29 * wd * t * t)


@lru_cache(None)
def stresses():
    """힘이 지나가는 길의 가장 큰 응력 {곳: (값, 한도, 설명)}"""
    o = {}

    def put(k, v, lim, why):
        if k not in o or v > o[k][0]:
            o[k] = (v, lim, why)
    fr = K.FIT_D / 2
    wsh, ash = w_ring(R_SH, fr)
    wsl, asl = w_ring(R_SHL, fr)
    wst, ast = w_ring(R_ST)
    wsk, ask = w_ring(K.SKEWER_D / 2)
    zg = HANDLE_TIP - FINGER_LEN / 2
    ro_b, ro_f = ZD1, ZL0 - RO_L                          # 롤러가 앞뒤로 놀 때 뒤끝 자리
    zc_b = (max(ro_b, ZD1) + min(ro_b + RO_L, ZST)) / 2    # 롤러와 돌기가 겹친 높이의 가운데(뒤로·앞으로 놀았을 때)
    zc_f = (ro_f + min(ro_f + RO_L, ZST)) / 2
    for mu in MUS:
        for dr in (-1, 1):
            for h in held(mu, dr):
                why = f"{'앞으로' if dr < 0 else '거꾸로'}, 마찰 {mu:g}"
                F = math.hypot(*h["F"])
                put("돌기 뿌리", vm(F * (zc_f - ZD1), F, R_ST, wst, ast, round_=True), LIM_LAYER, why)
                put("롤러 핀 뿌리", vm(F * (ZL0 - zc_b), F, R_PIN, wst, ast, round_=True), LIM_LAYER, why)
                tor = F * (ZR - zc_b)
                for s in (10.0, 16.0, 24.0, 32.0):
                    put("아래팔", arm_sigma(F * (LA - s), F, W_LO - (W_LO - 2 * R_RO - 1.0) * s / LA, tor), LIM_FLAT, why)
                sb = LU if dr < 0 else S_POST
                for s in (10.0, 16.0, 24.0):
                    put("위팔", arm_sigma(h["B"] * (sb - s), h["B"], W_UP, 0.0), LIM_FLAT, why)
                for zc in (zc_b, zc_f):
                    m = math.hypot(*[h["F"][i] * (zc - PAD_T) + h["Fb"][i] * (ZR - PAD_T) for i in (0, 1)])
                    put("레버 굴대 뿌리", vm(m, math.hypot(h["F"][0] + h["Fb"][0], h["F"][1] + h["Fb"][1]), R_SHL, wsl, asl, round_=True), LIM_LAYER, why)
                    put("원판 굴대 뿌리", vm(HAND_N * (zg - PAD_T) + F * (zc - PAD_T), HAND_N + F, R_SH, wsh, ash, round_=True), LIM_LAYER, why)
                if dr < 0:
                    rc = math.hypot(*pulley_load(h["phi"], h["B"], h["B"]))
                    put("도르래 축 꼬치", vm(rc * (ZR - Z_BOSS), rc, K.SKEWER_D / 2, wsk, ask, round_=True), LIM_SK, why)
                    wb, ab = w_ring(R_BOSS, fr)
                    put("도르래 자리 기둥 뿌리", vm(rc * (ZR - PAD_T), rc, R_BOSS, wb, ab, round_=True), LIM_LAYER, why)
                    put("주머니 가로 막대", h["B"] * (B_ZI + B_W) / 4 / (B_BAR_W * B_BAR_H ** 2 / 6), LIM_FLAT, why)
                    put("주머니 앞뒤 판(층 사이로 당김)", h["B"] / (2 * B_W * B_TOP_W), LIM_LAYER, why)
                    put("끈 구멍 벽", h["B"] / (2 * (R_EYE_END - R_EYE) * (ZL1 - ZL0)), LIM_FLAT, why)
                else:
                    wp, ap = w_ring(R_POST)
                    put("멈춤 기둥 뿌리", vm(h["B"] * (ZR - PAD_T), h["B"], R_POST, wp, ap, round_=True), LIM_LAYER, why)
    # 손 10 뉴턴을 바로 대는 곳(마찰과 상관없음)
    put("손잡이 꼬치", vm(HAND_N * (zg - Z_HUB_D), HAND_N, K.SKEWER_D / 2, wsk, ask, round_=True), LIM_SK, "손 10 뉴턴")
    whb, ahb = w_ring(R_HB, fr)
    put("손잡이 구멍 기둥 뿌리", vm(HAND_N * (zg - ZD1), HAND_N, R_HB, whb, ahb, round_=True), LIM_LAYER, "손 10 뉴턴")
    put("원판 바퀴살(판 밖으로 휨)", 1.5 * HAND_N * (zg - ZD1) / (14.0 * T_D ** 2 / 6), LIM_FLAT, "손 10 뉴턴")
    dep = Z_HUB_D - H_BOT
    put("손잡이 구멍 벽 누름", 6 * HAND_N * (zg - Z_HUB_D) / (K.FIT_D * dep ** 2) + HAND_N / (K.FIT_D * dep), LIM_LAYER, "손 10 뉴턴")
    fp = HAND_N * LU / S_POST
    wp, ap = w_ring(R_POST)
    put("멈춤 기둥 뿌리", vm(fp * (ZR - PAD_T), fp, R_POST, wp, ap, round_=True), LIM_LAYER, "레버 끝을 손 10 뉴턴으로 밂")
    fp = HAND_N * LU / S_LOW
    wp, ap = w_ring(R_LOW)
    put("둘째 멈춤 기둥 뿌리", vm(fp * (ZR - PAD_T), fp, R_LOW, wp, ap, round_=True), LIM_LAYER, "레버 끝을 손 10 뉴턴으로 밂")
    # 받침 판: 굴대 뿌리의 굽힘이 판으로 넘어가는 곳(굴대 옆면을 스치는 줄로 자른 단면, 10도마다, 반쪽마다)
    pl = base_plan()
    zc = (zc_b + zc_f) / 2
    Fm = max(math.hypot(*h["F"]) for mu in MUS for dr in (-1, 1) for h in held(mu, dr))
    MD = HAND_N * (zg - PAD_T / 2) + Fm * (zc - PAD_T / 2)
    for th in range(0, 360, 10):
        for off in (7.5, 13.0):
            u, w = pol(1.0, th), pol(1.0, th + 90.0)
            q = (D[0] + off * u[0], D[1] + off * u[1])
            sec = pl.intersection(LineString([(q[0] - 60 * w[0], q[1] - 60 * w[1]), (q[0] + 60 * w[0], q[1] + 60 * w[1])])).length
            far = max((x - q[0]) * u[0] + (y - q[1]) * u[1] for x, y in orient(pl.convex_hull).exterior.coords)
            m = MD * far / (far + off)                      # 판이 그쪽 끝을 축으로 버틸 때 단면이 받는 굽힘
            put("받침 판(원판 굴대 둘레)", 6 * m / (sec * PAD_T ** 2), LIM_FLAT, f"{th}도 쪽")
    return o


# ═════════════════ 꼬치가 뽑히는 힘(n134 와 같은 셈) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    pts = list(orient(poly.convex_hull, 1.0).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads)
    best = (fz / len(pegs) if fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(Q, float) - a, np.array(F, float)))) for Q, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(q * q for q in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


DIRS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.707, 0.707, 0), (-0.707, 0.707, 0), (0.707, -0.707, 0), (-0.707, -0.707, 0)]


@lru_cache(None)
def peg_worst():
    zg = HANDLE_TIP - FINGER_LEN / 2
    pegs = [D, P, C] + [K.hole(h) for h in PEG_H]
    per = {}

    def add(kind, loads):
        T, e = peg_pull_multi(base_plan(), pegs, loads)
        if T > per.get(kind, (0.0, ""))[0]:
            per[kind] = (T, e)
    for d in DIRS:
        F = tuple(HAND_N * np.array(d, float))
        for k in range(12):
            add("손잡이를 손으로", [((*handle_xy(30.0 * k), zg), F)])
        add("레버 끝을 손으로", [((*eye_xy(PHI0), ZL1), F)])
        add("추를 손으로", [((C[0] + RR, C[1], ZR), F)])
        add("도르래를 손으로", [((C[0], C[1] + RR, ZP1), F)])
    for mu in MUS:
        for h in held(mu, -1):
            x, y = handle_xy(h["a"])
            v = pol(HAND_N, h["a"] + HA - 90.0)
            add("추를 붙잡고 억지로 돌림", [((x, y, zg), (v[0], v[1], 0.0)), ((C[0] + RR, C[1], ZR), (0.0, -h["B"], 0.0))])
    return max((v[0], k) for k, v in per.items()), per


# ═════════════════ 손가락 끼임(n130 방식: 지름 16 손가락이 4분의 1 눌려 틈이 12 일 때 누르는 힘) ═════════════════
def blocked_squeeze(roller_c, gap_):
    """롤러가 roller_c 에 막혀 있을 때, 원판에 달린 것(돌기·손잡이 구멍 기둥·손잡이 꼬치)과 롤러 사이 틈이 gap_ 인 순간 손 10 뉴턴이 누르는 힘(마찰을 빼고 가장 크게). 틈이 그만큼 닫히지 않으면 0"""
    out = {}
    for nm, r0, rr in (("돌기와 롤러 사이", OR, R_ST), ("손잡이 구멍 기둥과 롤러 사이", HR, R_HB), ("손잡이 꼬치와 롤러 사이", HR, K.SKEWER_D / 2)):
        q, rcf = math.dist(roller_c, D), rr + R_RO + gap_
        cb = (r0 * r0 + q * q - rcf * rcf) / (2 * r0 * q)
        out[nm] = 0.0 if abs(cb) >= 1.0 else HAND_N * HR / (r0 * q * math.sin(math.acos(cb)) / rcf)
    return out


@lru_cache(None)
def pinch():
    out = {}
    # 거꾸로: 레버가 위 멈춤 기둥에 막힘. 앞으로: 레버가 물러나다(추 무게만큼만 누름) 아래 멈춤 기둥에 막히면 손 힘이 그대로 걸림
    for why, f in (("거꾸로 돌릴 때 ", PHI0), ("앞으로 돌릴 때(레버가 아래 멈춤 기둥에 막힌 뒤) ", PHI0 + STOP_DEG)):
        for nm, v in blocked_squeeze(pol(LA, f, P), 0.75 * FINGER_D).items():
            out[why + nm] = v
    out["위팔과 위 멈춤 기둥 사이"] = hang_g() * 9.81e-3 * cord_arm(PHI0) / 15.0
    return out


@lru_cache(None)
def swing_stop():
    """레버를 손으로 젖힐 때: 둘째 멈춤 기둥에 닿기 전까지 레버·롤러와 고정된 것의 가장 큰 겹침, 0.4도 더 젖혔을 때 받침과의 겹침, 쉴 때 아래팔과 둘째 기둥 사이 틈"""
    st, worst = statics(), 0.0
    for k in range(9):
        f = PHI0 + (STOP_DEG - 0.05) * k / 8.0
        for m in (lever_solid(f), roller_solid(f)):
            worst = max([worst] + [ovl(m, s) for nm, s in st.items()])
    q = low_post_xy()
    gap_ = float(lever_solid(PHI0).min_gap(cyl(R_LOW, ZL0, ZL1, *q), 20.0))
    return worst, ovl(lever_solid(PHI0 + STOP_DEG + 0.4), base_solid()), gap_


def kick_play():
    """축이 어느 쪽으로든 0.3 mm 어긋나고 롤러 자리가 틈만큼 달라질 때 돌기가 레버를 누르는 가장 큰 각(도)"""
    v = 0.0
    for dx in (-0.3, 0.0, 0.3):
        for dy in (-0.3, 0.0, 0.3):
            for rc in (RC - 0.15, RC, RC + 0.15):
                v = max(v, max((phi_contact(A_ON + 3.0 - 0.1 * i, rc, (D[0] + dx, D[1] + dy)) or -999.0) for i in range(260)) - PHI0)
    return v


def retained(phi, shift, tilt_deg):
    """롤러를 원판 바깥쪽으로 shift 만큼 어긋나게 하고 핀 틈만큼 기울인 채, 핀에서 빠질 때까지 뒤로 0.2 mm 씩 밀 때 원판과 겹치는 부피의 가장 작은 값(세제곱밀리미터).
    0 보다 크면 원판이 늘 막아 빠질 수 없음(GLM 이 만든 함수를 줄임)"""
    c, dk, best = pol(LA, phi, P), disk_solid(A_ASM), math.inf
    az = math.degrees(math.atan2(c[1] - D[1], c[0] - D[0]))
    d = pol(shift, az)
    for k in range(int((ZD1 + RO_L - Z_PIN - 1.0) / 0.2) + 1):
        dz = -1.0 - 0.2 * k
        m = roller_solid(phi, ZD1 - ZRO0 + dz).translate((d[0], d[1], 0.0))
        for t in (tilt_deg, -tilt_deg):
            best = min(best, ovl(_tilt(m, c[0] + d[0], c[1] + d[1], ZD1 + dz + RO_L / 2, az + 90.0, t), dk))
    return best


# ═════════════════ 도구 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def bridge_span(make, dz=0.4, tol=0.45):
    """층마다 아래 층 밖으로 나온(공중에 걸친) 부분의 가장 넓은 폭(mm)과 그 높이"""
    m = make()
    zt = m.bounding_box()[5]
    worst, at, prev, z = 0.0, 0.0, None, dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                worst, at = (2 * lo + 2 * tol, z) if 2 * lo + 2 * tol > worst else (worst, at)
        prev = sl
        z += dz
    return worst, at


def _circle_of(g):
    c = g.centroid
    return (c.x, c.y), math.sqrt(g.area / math.pi)


def _parts2(m, z):
    g = K.D.man_slice(m, z)
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def solid_studs(a0):
    """원판 입체를 돌기 높이에서 잘라 얻은 돌기 셋(윤곽)"""
    ps = [q for q in _parts2(disk_solid(a0), ZST - 0.5) if q.area < 40.0]
    return sorted(ps, key=lambda q: -math.dist((q.centroid.x, q.centroid.y), D))[:3]


_LEV_CAL = {}


def solid_phi(a0):
    """실제 입체의 윤곽으로 잰 레버 각: 롤러 윤곽이 세 돌기 윤곽과 겹치지 않는 가장 작은(쉬는 자리 쪽) 각을 이분법으로"""
    studs = unary_union(solid_studs(a0))
    if not _LEV_CAL:
        _LEV_CAL["ro"] = Polygon(unary_union(_parts2(roller_solid(0.0), ZRO0 + RO_L / 2)).exterior)
    ro = _LEV_CAL["ro"]
    at = lambda f: affinity.rotate(ro, f, origin=P)
    if at(PHI0).distance(studs) > 0:
        return PHI0
    lo, hi = PHI0, PHI0 + 30.0
    for _ in range(26):
        mid = (lo + hi) / 2
        if at(mid).intersects(studs):
            lo = mid
        else:
            hi = mid
    return hi


@lru_cache(None)
def solid_curve(step=2.0):
    """원판이 시계로 한 바퀴 도는 동안: [(돈 각, 레버 눌림(입체), 레버 눌림(식), 추 높이(입체 레버의 끈 구멍 자리로))]"""
    out = []
    e0 = None
    for k in range(int(360 / step) + 1):
        t = step * k
        a0 = A_FIG - t
        f = solid_phi(a0)
        if e0 is None:
            g = unary_union(_parts2(lever_local(), ZR))
            e0 = min((Polygon(r).centroid for r in g.interiors), key=lambda c: -math.hypot(c.x, c.y))
        ang, rad = math.degrees(math.atan2(e0.y, e0.x)), math.hypot(e0.x, e0.y)
        e = pol(rad, ang + f, P)
        y = cord_path(e, C, RR, cord_len())["hook"][1] - Y_BAR
        out.append((t, f - PHI0, phi_of(a0) - PHI0, y))
    return out


def play_lifts():
    """굴대·롤러 구멍 틈(한쪽 0.15)과 꼬치 놀음(±0.3)으로 축 사이가 어긋날 때 추가 오르는 높이의 (작은, 큰) 값"""
    v = []
    for dx in (-0.3, 0.0, 0.3):
        for dy in (-0.3, 0.0, 0.3):
            for rc in (RC - 0.15, RC, RC + 0.15):
                d = (D[0] + dx, D[1] + dy)
                m = max((phi_contact(A_ON + 3.0 - 0.1 * i, rc, d) or -999.0) for i in range(260))
                v.append(lift_of(m) if m > PHI0 else 0.0)
    return min(v), max(v)


# ═════════════════ 검사 ═════════════════
A_ASM = A_FIG - 60.0               # 조립할 때 원판 자세(롤러 자리에 돌기가 없음)


@lru_cache(None)
def measured_span():
    """실제 입체 윤곽으로 0.05도마다 잰, 돌기 하나가 레버를 밀기 시작하는 곳에서 놓는 곳까지의 원판 각"""
    t0 = next(0.05 * i for i in range(-40, 200) if solid_phi(A_FIG - 0.05 * i) > PHI0 + 0.01)
    t1 = next(0.05 * i for i in range(900, 0, -1) if solid_phi(A_FIG - 0.05 * i) > PHI0 + 0.01)
    return t1 - t0


@lru_cache(None)
def solid_lift():
    c = solid_curve()
    peaks = [max(q[3] for q in c if 120.0 * k <= q[0] < 120.0 * (k + 1)) for k in range(3)]
    return peaks


def row_original():
    dk, lv = disk_solid(A_FIG), lever_local()
    plate = unary_union(_parts2(dk, Z0 + 1.0))
    rd = max(math.dist(q, D) for q in plate.convex_hull.exterior.coords)
    st = [((g.centroid.x, g.centroid.y), math.sqrt(g.area / math.pi)) for g in solid_studs(A_FIG)]
    orb = [math.dist(c, D) for c, _ in st]
    an = sorted(math.degrees(math.atan2(c[1] - D[1], c[0] - D[0])) % 360 for c, _ in st)
    step = [(an[(i + 1) % 3] - an[i]) % 360 for i in range(3)]
    pin = max(_parts2(lv, Z_PIN + 1.0), key=lambda g: g.centroid.x).centroid
    g = unary_union(_parts2(lv, ZR))
    eye = max((Polygon(r).centroid for r in g.interiors), key=lambda c: math.hypot(c.x, c.y))
    la, lu = math.hypot(pin.x, pin.y), math.hypot(eye.x, eye.y)
    bend = (math.degrees(math.atan2(eye.y, eye.x) - math.atan2(pin.y, pin.x))) % 360
    bend = min(bend, 360 - bend)
    r0 = pol(la, PHI0, P)
    rho = math.dist(r0, D)
    err = max(abs(rd / S - M_RD), max(abs(o / S - M_OR) for o in orb), abs(la / S - LA / S), abs(lu / S - M_UP), abs(rho / S - M_RHO))
    ok = err < 0.002 and all(abs(s - 120) < 0.05 for s in step) and abs(bend - 87.21) < 0.1 and [K.name_of(*h) for h in (D, P, C)] == [D_H, P_H, C_H]
    mc = (P[0] + (M_C[0] - M_P[0]) * S, P[1] + (M_C[1] - M_P[1]) * S)
    return K.row(f"원본과 같은 치수(만든 입체를 잘라 재어 배율 {S:.2f} 로 나눔): 원판 반지름 0.735, 돌기 셋이 도는 원 0.62 에 120도씩, 아래팔 0.667, 위팔 0.623, 꺾인 각 87.2도, 쉴 때 롤러가 원판 축에서 0.665. 축 자리는 모두 뒤판 구멍 위",
                 ok, f"원판 {rd / S:.4f}, 돌기 원 {', '.join(f'{o / S:.4f}' for o in orb)}, 간격 {', '.join(f'{s:.2f}' for s in step)}도, 아래팔 {la / S:.4f}, 위팔 {lu / S:.4f}, 꺾인 각 {bend:.2f}도, 롤러 자리 {rho / S:.4f}. "
                     f"원판 축과 레버 축 사이 {math.dist(D, P):.2f} mm(구멍 {D_H}·{P_H} 사이와 같음). 도르래는 원본 자리 ({mc[0]:.0f}, {mc[1]:.0f}) 에서 {math.dist(mc, C):.0f} mm 떨어진 {C_H} 로 옮김. 굵기를 바꾼 것은 돌기 {R_ST:g}·롤러 {R_RO:g}(원본 비로는 {M_STUD * S:.1f}·{M_ROLL * S:.1f})")


def row_motion():
    c = solid_curve()
    dev = max(abs(q[1] - q[2]) for q in c)
    pk = solid_lift()
    y = [q[3] for q in c]
    ups = sum(1 for i in range(1, len(y)) if y[i - 1] <= 0.02 < y[i])
    ms = measured_span()
    ok = dev < 0.03 and ups == 3 and max(pk) - min(pk) < 0.05 and abs(max(pk) - LIFT) < 0.08 and abs(ms - SPAN) < 0.4 and abs(y[-1] - y[0]) < 1e-6 and min(y) > -1e-6
    return K.row("원판이 시계 방향으로 한 바퀴 도는 동안 추가 꼭 세 번 오르내림: 실제 입체의 롤러 윤곽이 돌기 윤곽과 겹치지 않는 자리를 2도마다 찾아 잰 레버 각이, 원본과 같은 식(두 원이 맞닿는 닫힌 식, 굵기만 우리 값)과 0.03도 안에서 같음. 한 바퀴 뒤 제자리(어긋남이 쌓이지 않음)",
                 ok, f"식과 가장 큰 차이 {dev:.4f}도. 레버는 가장 많이 {KICK:.2f}도 눌리고(원본 {M_KICK}도) 추는 세 번 모두 {min(pk):.2f}~{max(pk):.2f} mm 오름(원본을 같은 배율로 하면 {M_LIFT:.1f}). "
                     f"돌기 하나가 롤러를 미는 동안 원판이 {ms:.1f}도 돌고(입체로 잼), 나머지 {120 - ms:.1f}도는 레버가 쉼. 놓는 순간 남은 눌림 {SNAP:.2f}도는 톡 떨어지듯 돌아옴")


ALLOWED = {frozenset(q) for q in [("원판", "받침"), ("레버", "받침"), ("롤러", "레버"), ("롤러", "원판"), ("도르래", "도르래 축 꼬치"), ("손잡이 꼬치", "원판"), ("끈", "도르래"), ("끈", "주머니"), ("끈", "레버"),
                                 ("원판", "원판 고리"), ("레버", "레버 고리"), ("도르래", "도르래 고리")]}


def _pair_ok(a, b):
    return frozenset((a, b)) in ALLOWED or (a.startswith("동전") and (b.startswith("동전") or b == "주머니")) or (b.startswith("동전") and a == "주머니")


@lru_cache(None)
def scan():
    """한 바퀴 5도마다(+ 가장 많이 눌린 자세) 모든 쌍의 겹침, 15도마다 닿으면 안 되는 쌍의 틈"""
    st = statics()
    worst, tight, n = (0.0, ""), (99.0, ""), 0
    for i, a in enumerate([A_FIG - 5.0 * k for k in range(72)] + [A_PK]):
        mv = movers(a)
        f = phi_of(a)
        extra = {"롤러(맨 뒤)": roller_solid(f, ZD1 - ZRO0), "롤러(맨 앞)": roller_solid(f, ZL0 - RO_L - ZRO0)}
        names = list(mv)
        prs = [(x, mv[x], y, mv[y]) for j, x in enumerate(names) for y in names[j + 1:]] + [(x, mv[x], y, m) for x in names for y, m in st.items()]
        prs += [(x, m, y, o) for x, m in extra.items() for y, o in list(mv.items()) + list(st.items()) if y != "롤러"]
        for x, m, y, o in prs:
            v = ovl(m, o)
            n += 1
            if v > worst[0]:
                worst = (v, f"{x}–{y}({A_FIG - a:.0f}도)")
        if i % 3 == 0:
            for x, m, y, o in prs:
                if not x.startswith("롤러(") and not _pair_ok(x, y):
                    g = float(m.min_gap(o, 3.0))
                    if g < tight[0]:
                        tight = (g, f"{x}–{y}")
    return worst, tight, n


def row_overlap():
    w, _, n = scan()
    return K.row(f"부품끼리 겹침 0: 원판·손잡이 꼬치·레버·롤러(앞뒤로 논 자리 둘도)·도르래·끈·주머니·동전 {N_COIN}개와 받침·꼬치 다섯·고리 셋·뒤판·바닥판을 쌍마다 따로(한 바퀴 5도마다 + 가장 눌린 자세)",
                 w[0] < 0.01, f"{n}쌍 가운데 가장 큰 겹침 {w[0]:.4f} 세제곱밀리미터 {w[1]}")


def row_gap():
    _, t, _ = scan()
    return K.row("닿으면 안 되는 부품 사이가 모두 0.29 mm 넘게 벌어짐(한 바퀴 15도마다, 입체 사이 가장 가까운 거리. 굴대와 구멍·돌기와 롤러·끈과 홈·고리처럼 일부러 닿거나 끼는 쌍은 뺌. 끈은 레버·주머니에 묶는 매듭 자리에서만 닿으므로 매듭 밖의 끈은 아래 끈 검사에서 따로 잼)",
                 t[0] >= 0.29, f"가장 좁은 곳 {t[0]:.2f} mm({t[1]})")


def row_tilt():
    st = statics()
    worst, n = (0.0, ""), 0
    th = dict(d=math.degrees(2 * (R_BORE - R_SH) / (Z_HUB_D - Z0)), l=math.degrees(2 * (R_BORL - R_SHL) / (ZL1 - Z0)), p=math.degrees((K.TURN_D - K.SKEWER_D) / (Z_HUB_P - ZP0)))
    for a in (A_FIG, A_PK, A_FIG - 60.0, A_FIG - 90.0):
        f, mv = phi_of(a), movers(a)
        for ax in (0.0, 45.0, 90.0, 135.0):
            for sg in (1, -1):
                td = _tilt(mv["원판"], *D, (Z0 + Z_HUB_D) / 2, ax, sg * th["d"])
                tls = [(_tilt(mv["레버"], *P, (Z0 + ZL1) / 2, ax2, s2 * th["l"])) for ax2 in (0.0, 90.0) for s2 in (1, -1)]
                tp = _tilt(mv["도르래"], *C, (ZP0 + Z_HUB_P) / 2, ax, sg * th["p"])
                prs = [("기운 원판", td, "기운 레버", t) for t in tls]
                prs += [("기운 원판", td, k, st[k]) for k in st if k not in ("원판 축 꼬치", "받침")] + [("기운 원판", td, "받침 판", _pad_only()), ("기운 원판", td, "끈", mv["끈"])]
                prs += [("기운 레버", t, k, st[k]) for t in tls for k in st if k not in ("레버 축 꼬치", "받침", "레버 고리")] + [("기운 레버", t, "손잡이 꼬치", mv["손잡이 꼬치"]) for t in tls]
                prs += [("기운 도르래", tp, k, st[k]) for k in st if k not in ("도르래 축 꼬치", "도르래 고리")] + [("기운 도르래", tp, k, mv[k]) for k in ("레버", "주머니")]
                for x, m, y, o in prs:
                    v = ovl(m, o)
                    n += 1
                    if v > worst[0]:
                        worst = (v, f"{x}–{y}")
    return K.row("구멍 틈만큼 기울어도 걸리지 않음(구멍 틈 나누기 구멍 길이만큼 원판·레버·도르래 입체를 실제로 기울임, 원판과 레버는 서로 반대로 함께 기울임, 자세 넷)",
                 worst[0] < 0.01, f"{n}쌍 가운데 가장 큰 겹침 {worst[0]:.4f} 세제곱밀리미터{" " + worst[1] if worst[1] else ""}. 기우는 각 원판 {th['d']:.2f}도(테에서 {math.radians(th['d']) * RD:.2f} mm), 레버 {th['l']:.2f}도(롤러에서 {math.radians(th['l']) * LA:.2f} mm), 도르래 {th['p']:.2f}도. "
                 f"원판과 받침 판 사이 {Z0 - PAD_T:.1f}, 돌기 끝과 레버 판 사이 {ZL0 - ZST:.1f}, 핀 끝과 원판 사이 {Z_PIN - ZD1:.1f} mm")


@lru_cache(None)
def _pad_only():
    return K.prism(base_plan(), 0.0, PAD_T)


def row_roller():
    back, front = ZD1, ZL0 - RO_L
    e1, e2 = back + RO_L - Z_PIN, ZST - front
    slip = R_BORE - R_SH + RO_BORE - R_PIN + 0.3                                     # 두 구멍 틈 + 축 어긋남 0.3
    over = math.degrees((R_BORL - R_SHL) / S_LOW)                                    # 레버 구멍 틈만큼 더 젖혀지는 각
    lean = 2 * (R_BORE - R_SH) * RD / (Z_HUB_D - Z0) + 2 * (R_BORL - R_SHL) * LA / (ZL1 - Z0)      # 원판과 레버가 기울어 서로 멀어지거나 다가오는 거리
    tilt = math.degrees(math.atan(2 * (RO_BORE - R_PIN) / (e1 - lean)))
    vols = [retained(PHI0 + (STOP_DEG + over) * k / 6.0, slip, tilt) for k in range(7)]
    cov = lambda f: RD - (math.dist(pol(LA, PHI0 + f, P), D) - R_RO)
    free, hit, _ = swing_stop()
    kp = kick_play()
    room = math.radians(STOP_DEG - kp) * S_LOW
    ok = e1 >= 4.0 and e2 >= 4.0 and e1 - lean >= 2.5 and front - back - lean > 0.3 and min(vols) > 1.0 and free < 0.01 and hit > 0.01 and room >= 0.5
    return K.row("레버를 손으로 끝까지 젖혀도 롤러가 핀에서 빠지지 않음: 둘째 멈춤 기둥이 레버를 막는 자리까지(구멍 틈만큼 더 간 자리 포함) 원판이 늘 롤러 뒤를 막음. 롤러를 원판 바깥쪽으로 틈과 축 어긋남만큼 옮기고 핀 틈만큼 기울인 입체를 핀에서 빠질 때까지 뒤로 밀어, 내내 원판에 걸리는지로 확인. "
                 "원판과 레버가 멀어지게 기울어도 핀에 2.5 mm 넘게 걸리고, 다가오게 기울어도 끼이지 않음. 둘째 멈춤 기둥은 돌기가 가장 많이 누를 때(축 어긋남 포함)보다 0.5 mm 넘게 떨어져 돌기의 움직임을 막지 않음",
                 ok, f"원판에 걸리는 부피 가장 작은 곳 {min(vols):.1f} 세제곱밀리미터(바깥쪽으로 {slip:.2f} mm, {tilt:.1f}도 기울임). 원판이 롤러 뒤를 가린 폭: 쉴 때 {cov(0):.1f}, 가장 눌렸을 때 {cov(KICK):.1f}, 멈춤 기둥에 닿았을 때 {cov(STOP_DEG):.1f} mm. "
                     f"레버는 {STOP_DEG:g}도에서 막힘(그 앞까지 겹침 {free:.3f}, 0.4도 더 가면 {hit:.2f}), 돌기가 누르는 각은 가장 커도 {kp:.1f}도라 기둥에서 {room:.2f} mm 남음. "
                     f"앞뒤로 노는 거리 {front - back:.1f}, 맨 뒤일 때 핀에 걸린 길이 {e1:.1f}(기울면 {e1 - lean:.1f}), 맨 앞일 때 돌기와 닿는 길이 {e2:.1f}, 다가오게 기울었을 때 남는 틈 {front - back - lean:.1f} mm")


def row_lock():
    mu, at = lock_mu()
    mp = pulley_lock_mu()
    mh = HR / R_SH
    ok = min(mu, mp, mh) >= MU_LOCK
    return K.row(f"앞으로 돌릴 때 잠기지 않음: 레버가 눌리는 모든 자세(0.1도마다)에서 돌기–롤러(롤러가 전혀 안 구르고 미끄러지는 가장 나쁜 경우)·롤러에 걸린 힘을 받는 레버 굴대·도르래 축·원판 굴대에 모두 같은 마찰 계수를 넣어, 잠기기 시작하는 값이 {MU_LOCK:.3f}(0.77 의 1.1배) 이상",
                 ok, f"돌기가 레버를 누르는 곳 {mu:.2f}(막 닿은 때 가장 나쁨), 도르래 축 {mp:.2f}, 원판 굴대와 손잡이 {mh:.2f}")


def row_reverse():
    h = [held(mu, 1)[0] for mu in MUS]
    s, r = stud_xy(A_REV), pol(LA, PHI0, P)
    # 조금 더 돌리면 실제 입체가 겹침(= 막힘), 그 앞까지는 겹치지 않음
    a0, a1 = A_REV - 0.3, A_REV + 1.0
    v0, v1 = ovl(disk_solid(a0), roller_solid(PHI0)), ovl(disk_solid(a1), roller_solid(PHI0))
    stop = ovl(lever_solid(PHI0 - 0.3), base_solid())
    M = [q["M"] for q in h]
    ok = v0 < 0.01 and v1 > 0.01 and stop > 0.01 and all(m < 0 for m in M)
    return K.row("거꾸로(시계 반대) 돌리면 돌기가 쉬는 롤러에 밑에서 걸려 멈춤: 레버는 멈춤 기둥에 막혀 더 돌 수 없고, 돌기는 롤러를 지나갈 수 없음(입체를 조금 더 돌려 겹치는지로 확인). 이때 힘은 아래 응력 검사에 넣음",
                 ok, f"돌기가 {A_REV % 360:.1f}도 방향에 오면 걸림(0.3도 앞에서는 겹침 {v0:.3f}, 1도 더 가면 {v1:.2f} 세제곱밀리미터), 레버를 0.3도 더 돌리면 멈춤 기둥과 {stop:.2f} 겹침. "
                     f"손 10 뉴턴일 때 돌기가 롤러를 미는 힘 {max(q['N'] for q in h):.1f}, 멈춤 기둥이 받는 힘 {max(q['B'] for q in h):.1f} 뉴턴")


def row_weight():
    m = {mu: return_margin(mu) for mu in (0.3, 0.5, 0.77)}
    ft, acc = fall_time()
    rest = (120.0 - SPAN) / 360.0
    _, _, wa, se = return_torques(PHI0, 0.5)
    slip = min(math.exp(mu * cord_at(PHI0)["wrap"]) for mu in (0.2, 0.3, 0.5))
    ax = max((1 + mu * K.SKEWER_D / 2 / RR) / (1 - mu * K.SKEWER_D / 2 / RR) for mu in (0.2, 0.3, 0.5))
    ok = m[0.3][0] >= 5.0 and m[0.5][0] >= 5.0 and m[0.77][0] >= 1.1 and ft < rest / 2.0 / 2.0 and slip > ax
    return K.row("추 무게가 레버를 되돌림(원본처럼 스프링 없음): 되돌리는 돌림힘이 도르래 축·레버 굴대 마찰의 5배 이상(마찰 0.3·0.5. 0.77 에서도 1.1배 이상. 레버의 모든 자세, 부품은 꽉 찬 무게의 0.4배로 가장 가볍게 봄). 1초에 두 바퀴로 돌려도 다음 돌기가 오기 전 쉬는 시간의 반 안에 돌아옴. 끈은 도르래에서 미끄러지지 않고 도르래를 돌림",
                 ok, f"마찰 0.3 에서 {m[0.3][0]:.1f}배, 0.5 에서 {m[0.5][0]:.2f}배, 0.77 에서 {m[0.77][0]:.1f}배. 매달린 무게 {hang_g():.1f} 그램(동전 {N_COIN}개 {N_COIN * COIN_G:.1f}), 추가 레버를 돌리는 돌림힘 {wa:.1f}, 왼쪽으로 치우친 레버 무게가 거스르는 몫 {-se:.2f} 뉴턴밀리미터. "
                     f"가장 많이 눌린 데서 돌아오는 시간 {ft:.3f}초(쉬는 시간은 1초에 두 바퀴일 때 {rest / 2:.2f}초). 끈이 버틸 수 있는 두 가닥 힘의 비 {slip:.2f}, 도르래 축 마찰이 만드는 비 {ax:.2f}")


def row_stress():
    q = stresses()
    ok = all(v < lim for v, lim, _ in q.values())
    n1, n2 = max(h["N"] for mu in MUS for h in held(mu, -1)), max(h["B"] for mu in MUS for h in held(mu, -1))
    return K.row(f"추(또는 레버)를 꽉 붙잡고 손잡이를 손 10 뉴턴으로 억지로 돌려도(앞으로·거꾸로, 마찰 0.2·0.3·0.5, 레버가 눌리는 모든 자세), 그리고 손 10 뉴턴을 바로 대도 힘이 지나가는 길 전체가 버팀. 한도: 층 사이 {LIM_LAYER:.2f}, 층과 나란한 굽힘 {LIM_FLAT:.1f}, 꼬치 {LIM_SK:.1f}(1 제곱밀리미터당 뉴턴)",
                 ok, f"돌기가 롤러를 미는 힘 가장 커서 {n1:.0f}, 끈이 당기는 힘 {n2:.0f} 뉴턴(가장 많이 눌린 자세, 마찰 0.2). " + ", ".join(f"{k} {v:.1f}(한도 {lim:.1f}, {why})" for k, (v, lim, why) in q.items()))


def row_peg():
    (t, k), per = peg_worst()
    return K.row(f"받침이 뒤판에서 들뜨지 않음: 받침 판 둘레의 어느 변을 축으로 앞이 들리려 해도 꼬치 하나가 받는 뽑는 힘이 {PEG_LIM:.1f} 뉴턴 아래(손잡이 자리 12곳·레버 끝·추·도르래에 손 10 뉴턴을 앞으로 당기기 포함 10 방향으로, 추를 붙잡고 억지로 돌릴 때는 마찰 0.2·0.3·0.5)",
                 t < PEG_LIM, f"가장 큰 뽑는 힘 {t:.1f} 뉴턴({k}). " + ", ".join(f"{a} {b[0]:.1f}" for a, b in per.items()) + f". 받침을 잡는 꼬치 다섯({D_H}·{P_H}·{C_H}·{PEG_H[0]}·{PEG_H[1]})")


def row_pinch():
    p = pinch()
    free, _, g = swing_stop()
    return K.row(f"닫히는 틈에 손가락이 끼어도 다치지 않음(지름 16 손가락이 4분의 1 눌려 틈이 12 일 때 누르는 힘, 손 10 뉴턴, 마찰을 뺀 가장 큰 값): 모두 {PINCH_LIM:.1f} 뉴턴 아래. 아래팔과 둘째 멈춤 기둥 사이는 가장 벌어져도 6 mm 아래라 손가락이 들어가지 않음",
                 max(p.values()) < PINCH_LIM and g < 6.0 and free < 0.01, ", ".join(f"{k} {v:.1f}" for k, v in p.items()) + f" 뉴턴(0 은 틈이 12 까지 닫히지 않는 곳). 아래팔과 둘째 멈춤 기둥 사이 {g:.1f} mm. "
                 f"원판 테와 바닥판 사이 {D[1] - RD - K.BASE_TOP:.1f} mm 는 매끈한 테라 닫히지 않음. 주머니와 바닥판 사이는 추 무게로만 닫힘")


@lru_cache(None)
def finger():
    best = (99.0, "", 0.0)
    st = statics()
    for k in range(72):
        a = A_FIG - 5.0 * k
        x, y = handle_xy(a)
        fg = cyl(FINGER_D / 2, HANDLE_TIP - FINGER_LEN, HANDLE_TIP, x, y, 48)
        o = dict(st)
        o.update({n: m for n, m in movers(a).items() if n != "손잡이 꼬치"})
        for n, m in o.items():
            g = float(fg.min_gap(m, 30.0))
            if g < best[0]:
                best = (g, n, A_FIG - a)
    return best


def row_handle():
    g, n, a = finger()
    ok = g >= FINGER_GAP and HR >= 18.0 and Z_HUB_D - H_BOT >= 8.0 and HANDLE_TIP <= 60.0
    return K.row(f"손잡이: 축에서 18 mm 이상, 구멍에 8 mm 이상 물림, 꼬치 끝은 뒤판 앞 60 mm 안, 손가락(지름 16 원기둥이 꼬치 끝 15 mm 를 감쌈)이 한 바퀴 내내(5도마다) 다른 부품·꼬치·고리·뒤판·바닥판에서 {FINGER_GAP:g} mm 이상",
                 ok, f"축에서 {HR:g}, 물림 {Z_HUB_D - H_BOT:g}, 꼬치 끝 {HANDLE_TIP:g}, 손가락에서 가장 가까운 것 {n} {g:.2f} mm({a:.0f}도)")


def row_stack():
    fr = {k: SK_LEN[s] - SK_BACK - (z + RING_T) for (k, (_, z)), s in zip(RINGS_Z.items(), ("d", "p", "c"))}
    peg = SK_LEN["peg"] - SK_BACK
    far = min(math.dist(K.hole(h), D) for h in PEG_H) - RD - K.SKEWER_D / 2
    roomy = min(Z0 - COL_Z, RING_GAP) > 0.05
    ok = all(4.5 <= v <= 9.0 for v in fr.values()) and max(SK_LEN.values()) - SK_BACK <= 60.0 and peg > PAD_T + 1.0 and far > 2.0 and roomy and Z_HUB_D - 0.2 > Z0 and abs(ZR - (ZP0 + ZP1) / 2) < 1e-9
    return K.row("앞뒤 쌓기: 받침 판, 원판, 돌기와 롤러, 레버 판(끈·도르래 홈·주머니와 같은 높이) 차례. 꼬치 셋은 고리 앞으로 4.5~9 mm 나오고, 받침을 잡는 짧은 꼬치 둘은 원판 테 밖에 있음",
                 ok, f"받침 판 0~{PAD_T:g}, 원판 {Z0:.1f}~{ZD1:.1f}(돌기 {ZST:.1f}, 허브·손잡이 기둥 {Z_HUB_D:g}), 레버 판 {ZL0:g}~{ZL1:g}, 끈 높이 {ZR:g}, 도르래 {ZP0:.1f}~{ZP1:.1f}(허브 {Z_HUB_P:g}). 고리 앞으로 나온 길이 "
                     + ", ".join(f"{k} {v:.1f}" for k, v in fr.items()) + f". 짧은 꼬치는 판 앞으로 {peg - PAD_T:g} mm, 원판 테에서 {far:.1f} mm")


def row_path():
    st = statics()
    mv = movers(A_ASM)
    placed = [st[k] for k in ("받침", "원판 축 꼬치", "레버 축 꼬치", "도르래 축 꼬치", f"{PEG_H[0]} 꼬치", f"{PEG_H[1]} 꼬치")]
    q = {}
    ro = roller_solid(PHI0, ZD1 - ZRO0)
    for nm, m in (("원판", mv["원판"]), ("원판 고리", st["원판 고리"]), ("손잡이 꼬치", mv["손잡이 꼬치"]), ("롤러(원판 위에 놓음)", ro), ("레버", mv["레버"]), ("레버 고리", st["레버 고리"]),
                  ("도르래", mv["도르래"]), ("도르래 고리", st["도르래 고리"])):
        q[nm] = max(ovl(m.translate((0, 0, dz)), o) for dz in (45.0, 30.0, 20.0, 14.0, 9.0, 6.0, 4.0, 2.0, 1.0, 0.4, 0.0) for o in placed)
        placed.append(m)
    return K.row("조립 순서가 입체 경로로 됨(뒤판이 위를 보게 눕힌 채 모두 위에서 내려 끼움): 원판과 고리, 손잡이, 롤러를 원판 위 제자리에 놓고 레버의 허브와 핀을 함께 내림, 고리, 도르래와 고리",
                 max(q.values()) < 0.01, ", ".join(f"{k} {v:.3f}" for k, v in q.items()) + " 세제곱밀리미터 겹침")


def rope_far(phi, away=4.0):
    """두 매듭에서 away 만큼 떨어진 곳 사이의 끈 입체"""
    q = rope_pts(phi)
    a, b, L = q[0], q[1], math.dist(q[0], q[1])
    return tube([tuple(a[i] + (b[i] - a[i]) * away / L for i in range(3))] + q[1:-1] + [(q[-1][0], q[-1][1] + away, ZR)])


def row_cord():
    st = statics()
    worst, ends, knot = 99.0, 99.0, 99.0
    for k in range(5):
        f = PHI0 + KICK * k / 4.0
        rp = rope_solid(f)
        for m in (st["받침"], st["도르래 고리"], disk_solid(A_FIG), handle_solid(A_FIG), st["레버 고리"]):
            worst = min(worst, float(rp.min_gap(m, 20.0)))
        far, kn = rope_far(f), knots_solid(f)
        ends = min(ends, float(far.min_gap(lever_solid(f), 20.0)), float(far.min_gap(bag_solid(f), 20.0)))
        knot = min([knot] + [float(kn.min_gap(m, 20.0)) for m in (st["받침"], st["레버 고리"], st["도르래 고리"], pulley_solid(f), disk_solid(A_FIG), handle_solid(A_FIG))])
    floor_ = Y_BAG - K.BASE_TOP
    top = C[1] - (RG + G_DEP) - (Y_BAR + B_BAR_H / 2 + LIFT)
    use = cord_len() + 2 * 60.0
    ok = worst >= 3.0 and ends >= 3.0 and knot >= 3.0 and floor_ >= 25.0 and top >= 15.0 + 5.0 and rope_cut_cm() * 10 >= use and G_DEP >= 2.0
    return K.row("끈: 매듭 자리에 따라 주머니가 위아래로 15 mm 달라져도 바닥판·도르래에 닿지 않고, 끈과 두 매듭이 다른 부품에서 3 mm 넘게 떨어짐. 레버와 주머니에는 매듭 자리에서만 닿고, 매듭에서 4 mm 벗어난 끈은 레버·주머니에서도 3 mm 넘게 떨어짐(레버가 눌리는 내내). 자를 길이에 두 매듭 몫(60 mm 씩)이 들어 있음. 도르래 홈 깊이 2 mm 이상",
                 ok, f"구멍에서 가로 막대까지 {cord_len():.0f} mm, 자를 길이 {rope_cut_cm()} cm. 주머니 밑과 바닥판 사이 {floor_:.0f}, 가장 올랐을 때 주머니 위와 도르래 사이 {top:.0f}, 끈과 다른 부품 {worst:.1f}, 매듭과 다른 부품 {knot:.1f}, 매듭 밖의 끈과 레버·주머니 {ends:.1f} mm. 도르래에 감긴 각 {math.degrees(cord_at(PHI0)['wrap']):.0f}도(원본 151도)")


def row_pouch():
    bag, c = bag_l(), coins_local(N_COIN, COIN_D, COIN_T, B_FL)
    up = B_SIDE - B_FL + 0.4
    path = max(ovl(q.translate((dx, up, 0.0)), bag) for q in c for dx in (40.0, 30.0, 20.0, 12.0, 6.0, 0.0))
    drop = max(ovl(q.translate((0.0, u, 0.0)), bag) for q in c for u in (up, up / 2, 0.0))
    held_ = min(ovl(q.translate((8.0, 0.5 * (up - 0.4), 0.0)), bag) for q in c)
    ok = path < 0.01 and drop < 0.01 and held_ > 0.01
    return K.row(f"추 주머니: 100원 동전 {N_COIN}개가 옆의 낮은 턱 위로 굴러 들어가 바닥에 앉고(입체로 옮겨 봄), 반쯤 들려도 턱에 걸려 옆으로 빠지지 않음",
                 ok, f"넣는 길의 겹침 {path:.4f}, 앉는 길 {drop:.4f}, 반쯤 들려 옆으로 밀면 턱에 걸림({held_:.1f} 세제곱밀리미터 겹침). 턱 높이 {B_SIDE - B_FL:g} mm, 앞뒤 안쪽 {B_ZI:.2f} mm(동전 {N_COIN}개 두께 {N_COIN * COIN_T:.2f})")


def row_play():
    lo, hi = play_lifts()
    return K.row("축이 어느 쪽으로든 0.3 mm 어긋나고 구멍 틈(한쪽 0.15)만큼 롤러 자리가 달라져도 추가 원본(같은 배율로 한 값) 이상 오름(접촉식으로 어긋남 27가지를 풂)",
                 lo >= M_LIFT, f"추가 오르는 높이 {lo:.2f}~{hi:.2f} mm(제값 {LIFT:.2f}, 원본 {M_LIFT:.2f}). 추가 레버를 늘 멈춤 기둥 쪽으로 당겨 두므로 헛도는 각은 생기지 않고, 오르는 높이만 이만큼 달라짐")


def row_wall():
    pl = {"받침 판": base_plan(), "원판": disk_plan(), "레버": lever_plan(), "롤러": roller_plan(), "도르래": K.D.man_plan(pulley_l())}
    w = {k: K.min_wall(v) for k, v in pl.items()}
    thin = {k: K.D.thin_area(v, 2.0) for k, v in pl.items()}
    wl = {"원판 굴대 벽": R_SH - K.FIT_D / 2, "레버 굴대 벽": R_SHL - K.FIT_D / 2, "도르래 자리 기둥 벽": R_BOSS - K.FIT_D / 2, "원판 허브 벽": R_HUB_D - R_BORE, "레버 허브 벽": R_HUB_L - R_BORL, "손잡이 구멍 벽": R_HB - K.FIT_D / 2, "손잡이 구멍 바닥": H_BOT - Z0,
          "도르래 허브 벽": R_HUB_P - K.TURN_D / 2, "도르래 홈 옆 테": ZP1 - ZR - G_FLAT / 2 - G_DEP, "도르래 창과 홈 바닥 사이": RG - ((R_HUB_P + RG) / 2 + 5.5), "주머니 벽": B_W, "주머니 바닥": B_FL}
    ok = min(wl.values()) >= 2.0 - 1e-9 and min(w.values()) >= 2.0 and max(thin.values()) < 1.0
    return K.row("살 두께 2 mm 이상(평면 윤곽에서 잰 가장 얇은 살과 기둥·허브·구멍 둘레)", ok,
                 "평면 " + ", ".join(f"{k} {v:.1f}" for k, v in w.items()) + ". " + ", ".join(f"{k} {v:.2f}" for k, v in wl.items()) + " mm")


def rows_stl():
    sh = lambda p: p["label"].split("(")[0]
    ms = [(p, p["make"]()) for p in PARTS]
    wt = {sh(p): _watertight(m) for p, m in ms}
    bb = {sh(p): m.bounding_box() for p, m in ms}
    r1 = K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 출력판 안, 바닥 높이 0", all(wt.values()) and all(max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 for b in bb.values()),
               ", ".join(f"{k} {'예' if v else '아니오'}({max(bb[k][3] - bb[k][0], bb[k][4] - bb[k][1]):.0f} mm)" for k, v in wt.items()))
    br = {sh(p): bridge_span(p["make"]) for p in PARTS}
    r2 = K.row("서포트 없이 뽑힘: 0.4 mm 층마다 아래 층 밖으로 나온 부분의 가장 넓은 폭이 10 mm 이하(주머니 가로 막대는 앞뒤 판 사이를 건너지르는 다리)", all(v[0] <= 10.0 for v in br.values()),
               ", ".join(f"{k} {v[0]:.1f}" for k, v in br.items()) + f" mm. 주머니 가로 막대가 건너는 거리 {B_ZI:.2f} mm")
    return [r1, r2]


def _sk_tot():
    t = {}
    for s in SKEWERS:
        t[s["len"]] = t.get(s["len"], 0) + s["count"]
    return t


def check():
    rows = [row_original(), row_motion(), row_overlap(), row_gap(), row_tilt(), row_roller(), row_play(), row_lock(), row_reverse(), row_weight(), row_stress(), row_peg(), row_pinch(), row_handle(),
            row_stack(), row_path(), row_cord(), row_pouch(), row_wall()] + rows_stl()
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    rings = sum(t.count("멈춤 고리 하나") for t in GUIDE["steps"])
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 꼬치 자르기 글의 길이·개수가 표와 같음, 조립 글의 멈춤 고리 개수가 표와 같음",
                      cut == sorted(_sk_tot().items()) and all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and rings == RINGS[2],
                      ", ".join(f"{a} mm {b}개" for a, b in cut) + f". 고리 {rings}개"))
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [s["use"] for s in SKEWERS] + [b[0] + b[1] for b in BUY]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [s for s in sym if any(s in t for t in texts + [r[0] + r[2] for r in rows])] + [s for s in ("뉴턴", "스터드", "단위") if any(s in t for t in texts)]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호나 힘의 단위 이름이 없음(검사 글에도 기호 없음)", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 학생 글 ═════════════════
_MS = measured_span()
_PL = play_lifts()
_CUT = ", ".join(f"{a} mm {b}개" for a, b in sorted(_sk_tot().items(), reverse=True))
GUIDE = dict(
    principle="벨 크랭크는 가운데 축에 걸려 흔들리는, 두 팔이 꺾인 레버예요. 도는 원판 앞면에는 둥근 돌기가 셋 있어요. 원판을 시계 방향으로 돌리면 돌기가 레버 아래팔 끝의 롤러(구르는 작은 바퀴)를 아래로 밀어요. "
              "그러면 위팔이 끈을 당기고, 끈은 도르래(홈에 끈을 걸어 방향을 바꾸는 바퀴)를 넘어 추를 끌어 올려요. 돌기가 지나가면 추가 제 무게로 내려오면서 레버를 되돌려요. "
              f"그래서 원판이 한 바퀴 돌 때마다 추가 세 번, {LIFT:.1f} mm 씩 오르내려요. 빙글빙글 도는 움직임이 위아래로 곧게 오가는 움직임으로 바뀌는 거예요.",
    steps=[
        f"꼬치를 잘라요. {_CUT}예요. 자른 끝은 사포로 다듬어요. 무대는 뒤판이 위를 보게 눕혀 놓아요.",
        f"받침의 평평한 뒷면을 뒤판에 대요. {SK_LEN['d']} mm 꼬치는 {D_H}, {SK_LEN['p']} mm 꼬치는 {P_H}, {SK_LEN['c']} mm 꼬치는 {C_H} 구멍에 꽂아요. 받침 기둥 속을 지나 뒤판까지 꼭 끼워요. "
        f"{SK_LEN['peg']} mm 꼬치 둘은 {PEG_H[0]}과 {PEG_H[1]}에 꽂아요. 다섯 꼬치가 받침을 붙잡아요.",
        f"원판을 돌기가 앞을 보게 {D_H} 기둥에 끼워요. 그 앞에 멈춤 고리 하나를 끼워요. {HANDLE_LEN} mm 꼬치를 원판의 구멍 난 기둥에 끝까지 꽂아요. 이것이 손잡이예요.",
        f"롤러를 원판 앞면의 오른쪽 아래에 올려놓아요. 레버의 큰 구멍을 {P_H} 기둥에 맞춰 내리면서, 핀이 롤러 구멍에 들어가게 해요. 롤러가 돌기와 부딪치면 원판을 조금 돌려요. "
        f"위팔은 굵은 멈춤 기둥의 왼쪽, 아래팔은 가는 멈춤 기둥의 위쪽에 와야 해요. {P_H} 꼬치에 멈춤 고리 하나를 끼워요.",
        f"도르래를 긴 통이 앞을 보게 {C_H} 꼬치에 끼워요. 그 앞에 멈춤 고리 하나를 끼워요. 손으로 돌려 가볍게 도는지 봐요.",
        f"추 주머니를 만들어요. 100원 동전 {N_COIN}개를 세워서 옆의 낮은 턱 위로 굴려 넣어요.",
        f"끈을 {rope_cut_cm()} cm 로 잘라요. 한 끝을 레버 위팔 끝 구멍에 꿰어 두 번 묶어요. 무대를 일으켜 세워요. 끈을 도르래 위로 넘겨 홈에 걸어요. "
        "다른 끝은 주머니 위의 가로 막대에 두 번 묶어요. 주머니 밑이 바닥판에서 손가락 두 개쯤(3 cm) 뜨게 해요.",
        "손잡이를 시계 방향으로 천천히 돌려요. 돌기가 롤러를 밀 때마다 추가 올라갔다 내려와요. 반대로 돌리면 돌기가 롤러에 걸려 멈춰요. 그때는 억지로 돌리지 말고 다시 시계 방향으로 돌려요.",
    ],
    ask=["원판을 한 바퀴 돌리는 동안 추가 몇 번 올라가나요? 돌기가 넷이면 어떻게 될까요?",
         "추를 손으로 받쳐 끈을 느슨하게 하고 원판을 돌려 봐요. 레버가 제자리로 돌아오나요? 추는 어떤 일을 하고 있을까요?"],
    simplify=[
        "추 무게로 되돌아와요: 책의 장치도 용수철(늘었다 줄며 되돌리는 쇠줄) 없이 추 무게로 레버를 되돌려요. 이 모형도 같아요. 그래서 꼭 무대를 세워서 써요. "
        f"추가 되돌리는 힘은 축에서 생기는 마찰보다 껄끄러운 경우(마찰 계수 0.5)에도 {math.floor(return_margin(0.5)[0])}배 넘게 커요. 마찰 계수는 얼마나 껄끄러운지를 나타내는 수예요.",
        f"멈춤 기둥 둘을 더했어요: 책에는 레버가 쉬는 자리를 막아 주는 것이 그려져 있지 않아요. 하지만 막는 것이 없으면 추가 레버를 끝없이 끌고 가요. 그래서 위팔 오른쪽에 굵은 기둥을 세워, 레버가 늘 책과 같은 자리에서 쉬게 했어요. "
        "이 기둥 때문에 원판은 시계 방향으로만 돌아요. 아래팔 밑의 가는 기둥은 레버를 손으로 젖혔을 때 막아 줘요. 그래서 롤러가 원판 밖으로 나가 빠지지 않아요. 원판을 돌릴 때는 레버가 이 기둥에 닿지 않아요.",
        f"돌기와 롤러를 굵게 했어요: 책의 비율대로면 돌기 지름이 {2 * M_STUD * S:.1f} mm 라 쉽게 부러져요. 그래서 {2 * R_ST:g} mm 로 했어요. 롤러는 지름 {2 * M_ROLL * S:.0f} mm 에서 {2 * R_RO:g} mm 로 키웠어요. "
        f"굵어진 만큼 레버가 더 많이 눌려요. 책은 {M_KICK:.0f}도쯤, 이 모형은 {KICK:.0f}도쯤이에요. 추는 {M_LIFT:.1f} mm 대신 {LIFT:.1f} mm 올라가서 눈에 더 잘 보여요.",
        f"쉬는 동안이 있어요: 돌기 하나가 롤러를 미는 동안 원판은 {_MS:.0f}도 돌아요. 다음 돌기가 올 때까지 {120 - _MS:.0f}도는 원판만 돌고 추는 쉬어요. 책의 장치도 돌기 셋이 띄엄띄엄 있어서 이렇게 쉬어요. "
        f"돌기가 롤러를 놓는 순간에는 레버가 굵은 멈춤 기둥에 톡 닿아요. 구멍마다 틈이 조금씩 있어서, 추가 오르는 높이는 {_PL[0]:.1f} mm 에서 {_PL[1]:.1f} mm 사이로 달라질 수 있어요.",
        f"도르래를 키우고 옮겼어요: 반지름을 책 비율의 두 배 남짓한 {RR:g} mm 로 했어요. 도르래가 크면 축의 마찰이 덜 방해해서 추가 레버를 잘 되돌려요. 자리는 책보다 오른쪽 아래인 {C_H}예요. 그러면 끈이 레버를 더 곧게 당겨요.",
        f"받침을 하나로 합쳤어요: 책에는 원판과 레버의 받침이 따로 서 있고, 도르래를 받치는 것은 그려져 있지 않아요. 이 모형은 세 축을 받침 하나에 모아 뒤판에 붙여요. 그래서 축 사이 거리가 어긋나지 않아요. "
        f"전체 크기는 원판 축과 레버 축이 {D_H}와 {P_H} 구멍에 꼭 맞게 정했어요.",
        f"추는 공 대신 주머니예요: 공은 속이 빈 출력물이라 가벼워요. 그래서 100원 동전 {N_COIN}개를 담는 주머니로 바꿨어요. 손잡이도 책에는 없지만 손으로 돌리려고 달았어요.",
    ],
    note="여섯 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 받침·원판·레버는 가는 기둥이 있으니 벽을 4겹으로 해요. 받침은 채움(속을 채우는 정도)을 30퍼센트 이상, 나머지는 20퍼센트 이상으로 해요. "
         "레버와 원판이 기둥에서 빡빡하면 구멍 안을 사포로 살짝 다듬어요. 롤러와 돌기 옆면도 매끈하게 다듬으면 더 부드러워요.",
)


# ═════════════════ 그림 ═════════════════
C_BASE, C_LEV, C_ROLL = ("#d3f0da", "#15803d"), ("#ccfbf1", "#0f766e"), ("#fca5a5", "#b91c1c")
C_PUL, C_BAG, C_COIN = ("#cfe5ff", "#1d4ed8"), ("#ede9fe", "#6d28d9"), ("#cbd5e1", "#475569")
C_DISK, C_RING, C_SK = ("#fde3c4", "#b45309"), ("#dbe3ec", "#64748b"), ("#c8a165", "#6b4f2a")
ROPE_COL = "#8b5a2b"


def front(m):
    return K.D.man_plan(m).simplify(0.03)



def bag2d(phi):
    y = cord_at(phi)["hook"][1] - B_BAR - B_BAR_H / 2
    g = bag_plate(B_WI, B_W, B_FL, B_BAR, B_BAR_H, B_TOP_W, 20.0).difference(circ(7.0, 0.0, B_FL + 12.0))
    return affinity.translate(g, C[0] + RR, y), circ(COIN_D / 2, C[0] + RR, y + B_FL + COIN_D / 2)


def rope2d(phi, w=0.8):
    e = eye_xy(phi)
    pts = cord_at(phi)["pts"]
    return unary_union([LineString(pts).buffer(w), circ(2.4, *e).difference(circ(1.3, *e))])


def _mech(f, a0):
    phi = phi_of(a0)
    f.path(front(base_solid()), *C_BASE, 1.1, 0.95)
    f.path(affinity.translate(affinity.rotate(disk_plan(), a0, origin=(0, 0)), *D), *C_DISK, 1.2, 0.85)
    for k in range(3):
        f.path(circ(R_ST, *stud_xy(a0 + 120.0 * k)), "#f97316", "#7c2d12", 1.0)
    f.path(circ(R_HB, *handle_xy(a0)), "#fdba74", C_DISK[1], 1.0)
    bg, cn = bag2d(phi)
    f.path(cn, *C_COIN, 0.9)
    f.path(bg, *C_BAG, 1.0, 0.75)
    f.path(front(pulley_solid(phi)), *C_PUL, 1.1, 0.9)
    f.path(affinity.translate(affinity.rotate(roller_plan(), phi, origin=(0, 0)), *pol(LA, phi, P)), *C_ROLL, 1.0)
    f.path(front(lever_solid(phi)), *C_LEV, 1.2, 0.75)
    f.path(circ(R_RO, *pol(LA, phi, P)), "none", C_ROLL[1], 1.0, 1.0, "3 2")
    f.path(rope2d(phi, 0.7), ROPE_COL, ROPE_COL, 0.4)
    for h, _ in RINGS_Z.values():
        f.path(circ(K.RING_OD / 2, *h).difference(circ(K.RING_D / 2, *h)), *C_RING, 0.9)
    f.path(circ(K.SKEWER_D / 2 + 0.3, *handle_xy(a0)), *C_SK, 1.0)


def draw_assembly():
    f = K.Fig(1240, 860)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 50, "돌기가 막 롤러에 닿은 순간이에요(책의 그림과 같은 순간). 파란 글자 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    f.at(412, 640, 3.3)
    xa, ya, xb, yb = f.board()                       # 뒤판을 실제 크기대로 다 그림(주머니가 뒤판 안에 있음이 보이게)
    f.path(box(xa - 6, 0, xb + 6, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    a0, phi = A_FIG, PHI0
    _mech(f, a0)
    for n, h, dy in ((D_H, D, -10.0), (P_H, P, -12.0), (C_H, C, -10.0), (PEG_H[0], K.hole(PEG_H[0]), -7.0), (PEG_H[1], K.hole(PEG_H[1]), 5.0)):
        f.skewer_end(*h, n, dy=dy)
    f.arc_arrow(D[0], D[1], 30.0, 165.0, 105.0)
    hx, hy = handle_xy(a0)
    q, r, e, s1 = post_xy(), pol(LA, phi, P), eye_xy(phi), stud_xy(a0 + 120.0)
    yh = Y_BAG
    f.label(s1[0] + 1, s1[1] + 2, -62, 122, "돌기(셋)", "end")
    f.label(D[0] - 34, D[1] + 28, -84, 106, "원판", "end")
    f.label(hx, hy + 2, -34, 132, "손잡이 꼬치", "end")
    f.label(r[0] - 2, r[1] - 4, -30, 13, "롤러", "end")
    f.label(pol(20.0, phi, P)[0], pol(20.0, phi, P)[1] - 5, 22, 24, "벨 크랭크(꺾인 레버)", "start")
    f.label(q[0] + 4, q[1], 34, 90, "멈춤 기둥(굵은 것)", "start")
    q2 = low_post_xy()
    f.label(q2[0] + 1, q2[1] - 1, 22, 13, "멈춤 기둥(가는 것)", "start")
    f.label(P[0] + 11, P[1] - 4, 40, 42, "받침", "start")
    t = cord_at(phi)["tangent"]
    f.label((e[0] + t[0]) / 2, (e[1] + t[1]) / 2, 0, 146, "끈", "end")
    f.label(C[0] - 14, C[1] + 20, 34, 160, "도르래", "end")
    f.label(C[0] + RR - 12, yh + 6, 73, 52, f"추 주머니(동전 {N_COIN}개)", "end")
    # 오른쪽에서 본 모습
    f.text(925, 58, "오른쪽에서 본 모습(왼쪽이 뒤판)", "t", "start", px=True)
    f.at(932, 640, 3.3)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-33, 0, 63, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    mv = movers(a0)
    sd = lambda m: K.D.man_plan(m.rotate((0.0, -90.0, 0.0)).scale((-1.0, 1.0, 1.0)))
    for m, c in ((base_solid(), C_BASE), (mv["원판"], C_DISK), (mv["손잡이 꼬치"], C_SK), (mv["레버"], C_LEV), (mv["롤러"], C_ROLL), (mv["도르래"], C_PUL), (mv["끈"], (ROPE_COL, ROPE_COL)), (mv["주머니"], C_BAG)):
        f.path(sd(m), *c, 1.0, 0.8)
    st = statics()
    for k in ("원판 축 꼬치", "레버 축 꼬치", "도르래 축 꼬치", f"{PEG_H[0]} 꼬치", f"{PEG_H[1]} 꼬치"):
        f.path(sd(st[k]), *C_SK, 0.7, 0.8)
    for k in RINGS_Z:
        f.path(sd(st[k]), *C_RING, 0.8)
    f.label(HANDLE_TIP - 4, hy, 62, hy + 5, "손잡이 꼬치", "start")
    f.label(Z_HUB_P - 1, C[1] - 4, 50, 118, "도르래", "start")
    f.label(ZR + 0.5, 97, 50, 102, "끈", "start")
    f.label(ZL1, 84, 50, 86, "레버", "start")
    f.label(ZR + B_ZI / 2 + B_W, Y_BAG + 6, 50, 34, "추 주머니", "start")
    f.label(ZD1 - 1, D[1] - RD + 3, 50, 18, "원판", "start")
    K.notes(f, 690, [
        "초록 = 받침(세 축의 기둥과 멈춤 기둥 둘, 한 몸), 주황 = 원판과 돌기, 빨강 = 롤러, 청록 = 꺾인 레버, 파랑 = 도르래, 보라 = 추 주머니, 갈색 줄 = 끈, 회색 고리 = 멈춤 고리.",
        f"원판을 화살표(시계) 방향으로 돌리면 돌기가 롤러를 아래로 밀어 추가 {LIFT:.1f} mm 올라가요. 돌기가 지나가면 추 무게로 되돌아와 위팔이 굵은 멈춤 기둥에 닿아요. 한 바퀴에 세 번 되풀이해요.",
        f"꼬치: 원판 축 {D_H} {SK_LEN['d']} mm, 레버 축 {P_H} {SK_LEN['p']} mm, 도르래 축 {C_H} {SK_LEN['c']} mm, 받침 붙잡기 {PEG_H[0]}·{PEG_H[1]} {SK_LEN['peg']} mm, 손잡이 {HANDLE_LEN} mm.",
    ], x=20)
    cv = solid_curve()
    x0, y0, w, h = 90, 775, 1080, 60
    f.text(20, 764, "원판이 한 바퀴 도는 동안 추의 높이(실제 입체로 잼)", "t", "start", px=True)
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#94a3b8"/>')
    pts = " ".join(f"{x0 + w * t_ / 360:.1f},{y0 + h - 4 - (h - 10) * y / LIFT:.1f}" for t_, _, _, y in cv)
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#6d28d9" stroke-width="2"/>')
    f.text(x0 - 6, y0 + 12, f"{LIFT:.1f} mm", "s", "end", px=True)
    f.text(x0 - 6, y0 + h, "0", "s", "end", px=True)
    for g in range(0, 361, 60):
        f.text(x0 + w * g / 360, y0 + h + 15, f"{g}도", "s", "middle", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts() -> str:
    """뽑을 부품 6가지와 꼬치 표(GLM 이 만든 함수)"""
    g = K.Fig(1120, 1040)
    g.text(20, 28, '154 추를 올리는 벨 크랭크 — 뽑을 부품 6가지와 치수(mm)', 'h', 'start', px=True)

    # --- row 1: captions y=62, drawings centred y=230, notes y=400/418 ---
    g.text(20, 62, '① 받침 1개(앞에서 본 모습)', 't', 'start', px=True)
    # origin shift recentres the plan so the hub lands mid-cell at (200,230)
    g.at(200, 230, 2.0)
    g.printed(affinity.translate(K.D.man_plan(base_solid()), -5, -73), 1.0)
    K.notes(g, 400, [
        f'판 두께 {PAD_T:g}, 굴대 지름 {2 * R_SH:g}(원판)·{2 * R_SHL:g}(레버), '
        f'기둥 높이 {Z_HUB_D - 0.2:g}·{ZL1 - 0.2:g}·{Z_BOSS:g}',
    ], x=20)

    g.text(420, 62, '② 원판 1개(앞에서 본 모습)', 't', 'start', px=True)
    g.at(580, 230, 3.0)
    g.printed(disk_plan(), 1.0)
    # studs and handle post are drawn on top of the disk outline
    for k in range(3):
        g.path(circ(R_ST, *pol(OR, 120 * k)), '#fdba74', '#b45309', 1.0)
    g.path(circ(R_HB, *pol(HR, HA)), '#fdba74', '#b45309', 1.0)
    g.path(K.fit_hole(*pol(HR, HA)), '#ffffff', '#b45309', 1.0)
    K.notes(g, 400, [
        f'지름 {2 * RD:.0f}, 두께 {T_D:g}, '
        f'돌기 셋(지름 {2 * R_ST:g})은 축에서 {OR:.1f}',
        f'손잡이 구멍은 축에서 {HR:g}, 깊이 {Z_HUB_D - H_BOT:g}',
    ], x=420)

    g.text(780, 62, '③ 꺾인 레버 1개(앞에서 본 모습)', 't', 'start', px=True)
    # drawn at the closed angle PHI0 so the pin sits where it is used
    g.at(990, 250, 4.0)
    g.printed(affinity.rotate(lever_plan(), PHI0, origin=(0, 0)), 1.0)
    g.path(circ(R_PIN, *pol(LA, PHI0)), '#fdba74', '#b45309', 1.0)
    K.notes(g, 400, [
        f'아래팔 {LA:.1f}, 위팔 {LU:.1f}, 판 두께 {ZL1 - ZL0:g}',
        f'허브 길이 {ZL1 - Z0:.1f}, 롤러 핀 지름 {2 * R_PIN:g}(뒤로 나옴)',
    ], x=780)

    # --- row 2: captions y=470, drawings centred y=600, notes y=720/738 ---
    g.text(20, 470, '④ 롤러 1개', 't', 'start', px=True)
    # scale 8: smallest part of the six, so it gets the strongest zoom
    g.at(120, 600, 8.0)
    g.printed(roller_plan(), 1.0)
    K.notes(g, 720, [
        f'지름 {2 * R_RO:g}, 구멍 {2 * RO_BORE:g}, 길이 {RO_L:g}',
    ], x=20)

    g.text(270, 470, '⑤ 도르래 1개(앞에서 본 모습)', 't', 'start', px=True)
    g.at(430, 596, 3.3)
    g.printed(K.D.man_plan(pulley_l()), 1.0)
    K.notes(g, 720, [
        f'지름 {2 * (RG + G_DEP):.1f}, 두께 {2 * P_HALF:.1f}, '
        f'허브까지 {Z_HUB_P - ZP0:.1f}',
        f'홈 깊이 {G_DEP:g}',
    ], x=270)

    g.text(640, 470, '⑥ 추 주머니 1개(앞에서 본 모습)', 't', 'start', px=True)
    # origin (740,690), y up: the pouch grows upward from its bottom edge
    g.at(740, 690, 4.6)
    pouch = bag_plate(B_WI, B_W, B_FL, B_BAR, B_BAR_H, B_TOP_W, 20.0)
    g.printed(pouch.difference(circ(7.0, 0.0, B_FL + 12.0)), 1.0)
    K.notes(g, 720, [
        f'높이 {B_BAR + B_BAR_H:g}, 앞뒤 안쪽 {B_ZI:.1f}',
        f'100원 동전 {N_COIN}개가 들어가요',
    ], x=640)

    # --- row 3 from y=790: cutting table (left half), extras (right half) ---
    g.text(20, 790, '꼬치 자르기 표(지름 5 mm 대나무 꼬치)', 'h', 'start', px=True)
    y = 824
    for s in SKEWERS:
        line = f"{s['len']} mm {s['count']}개 — {s['use']}"
        if s['at']:
            line += f" (구멍 {', '.join(s['at'])})"
        g.text(20, y, line, 't', 'start', px=True)
        y += 24

    g.text(620, 790, '더 준비할 것', 'h', 'start', px=True)
    y = 824
    g.text(620, y, f'멈춤 고리 얇은 것(2 mm) {RINGS[2]}개', 't', 'start', px=True)
    for b in BUY:
        y += 24
        g.text(620, y, f'{b[0]}: {b[1]}', 't', 'start', px=True)

    return g.save('154-parts.svg', '154 추를 올리는 벨 크랭크 — 뽑을 부품 6가지와 치수(mm)')


def draw_steps():
    a, phi = A_ASM, PHI0
    base = box(K.BOARD_X[0] - 5, 0.0, K.BOARD_X[1] + 5, K.BASE_TOP)
    bs, dk = front(base_solid()), front(disk_solid(a))
    hand = circ(K.SKEWER_D / 2 + 0.6, *handle_xy(a))
    ro, lv = affinity.translate(roller_plan(), *pol(LA, phi, P)), front(lever_solid(phi))
    pu, (bg, cn), rp = front(pulley_solid(phi)), bag2d(phi), rope2d(phi, 0.9)
    rg = lambda h: circ(K.RING_OD / 2, *h).difference(circ(K.RING_D / 2, *h))
    allsk = [D_H, P_H, C_H] + PEG_H
    T = GUIDE["steps"]
    ttl = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    old = [base, bs, dk, rg(D), hand]
    old2 = old + [ro, lv, rg(P)]
    old3 = old2 + [pu, rg(C)]
    steps = [
        dict(cap=T[0], old=[base]),
        dict(cap=T[1], new=[bs], old=[base], sk=allsk),
        dict(cap=T[2], new=[dk, rg(D), hand] + [circ(R_ST, *stud_xy(a + 120.0 * k)) for k in range(3)], old=[base, bs], sk_old=allsk, stack_title=f"{D_H} {ttl}",
             stack=[("뒤판", K.BOARD_T, "board"), ("받침", Z0, "old"), ("원판", Z_HUB_D - Z0, "new"), ("", RING_GAP, "gap"), ("고리", RING_T, "ring")]),
        dict(cap=T[3], new=[lv, ro, rg(P)], old=old, sk_old=allsk, stack_title=f"{P_H} {ttl}",
             stack=[("뒤판", K.BOARD_T, "board"), ("받침", Z0, "old"), ("레버", ZL1 - Z0, "new"), ("", RING_GAP, "gap"), ("고리", RING_T, "ring")]),
        dict(cap=T[4], new=[pu, rg(C)], old=old2, sk_old=allsk, stack_title=f"{C_H} {ttl}",
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 기둥", ZP0, "old"), ("도르래", Z_HUB_P - ZP0, "new"), ("", RING_GAP, "gap"), ("고리", RING_T, "ring")]),
        dict(cap=T[5], new=[bg, cn], old=old3, sk_old=allsk),
        dict(cap=T[6], new=[rp], old=old3 + [cn, bg], sk_old=allsk),
        dict(cap=T[7], old=old3 + [cn, bg, rp], sk_old=allsk, spin=[(D[0], D[1], 33.0, 165.0, 105.0)],
             arrows=[(C[0] + RR - 22, Y_BAG + 8, C[0] + RR - 22, Y_BAG + 26)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=340,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 있는 것(맨 아래 띠는 바닥판), 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    st, mv, f = statics(), movers(A_ASM), PHI0
    sk1 = lambda n, h, k: dict(kind="skewer", len=SK_LEN[k], at=h, solid=st[n])
    pr = lambda file, m: dict(kind="print", file=file, solid=m)
    rg = lambda n: dict(kind="ring", t=2, solid=st[n])
    return dict(
        turn=0,
        view=dict(az=-26, el=16, zoom=1.0),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[pr("154-base.stl", base_solid()), sk1("원판 축 꼬치", D_H, "d"), sk1("레버 축 꼬치", P_H, "p"), sk1("도르래 축 꼬치", C_H, "c")]
                 + [sk1(f"{h} 꼬치", h, "peg") for h in PEG_H]),
            dict(text=T[2], add=[pr("154-disk.stl", mv["원판"]), rg("원판 고리"), dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=mv["손잡이 꼬치"])]),
            dict(text=T[3], add=[pr("154-roller.stl", mv["롤러"]), pr("154-lever.stl", mv["레버"]), rg("레버 고리")]),
            dict(text=T[4], add=[pr("154-pulley.stl", mv["도르래"]), rg("도르래 고리")]),
            dict(text=T[5], add=[pr("154-pouch.stl", mv["주머니"])] + [dict(kind="buy", label="100원 동전", solid=c) for c in coin_solids(f)]),
            dict(text=T[6], add=[dict(kind="buy", label=f"끈 {rope_cut_cm()} cm", solid=mv["끈"] + knots_solid(f))]),
            dict(text=T[7], add=[]),
        ])
