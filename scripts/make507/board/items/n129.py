# 129 중국식 윈들러스(차동 윈들러스) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m129.ts(kit/k128.ts 의 K129), 설계표 docs/mm507-sheets/129.md.
# 판화·모델처럼 통의 축이 뒤판과 나란히(가로로) 누워요. 오른쪽 받침의 굴대 하나에 통이 외팔로 꿰이고, 왼쪽 끝에 손잡이가 있어요.
# 굵기가 다른 두 통(지름 30·15, 원본 0.3·0.15 의 2 : 1 그대로)이 한 몸으로 돌아요. 줄 하나가 작은 통에서 풀려 움직도르래 밑을 돌아 큰 통에 감겨요.
# 손잡이를 한 바퀴 돌리면 줄 고리가 (큰 둘레 − 작은 둘레)만큼 짧아지고, 도르래는 그 절반(줄 가운데로 잰 둘레로 23.6 mm)만큼 올라가요.
# 좌표 mm: x 오른쪽, y 위, z 앞(뒤판 앞면 z = 0, 뒤판 z −6~0).
# 「통 좌표」(L): 통의 축 = L 의 z(받침 바깥면 0 에서 손잡이 쪽으로 +), L 의 x = 조립의 앞(z − ZC), y 는 조립과 같음.
#   조립 = (XD − Lz, y, ZC + Lx). 줄·도르래 계산은 모두 통 좌표에서 하고 조립으로 옮겨요(무게는 y 방향이라 그대로).
# 구성: 받침(뒤판에 대는 발 + 옆판 + 한 몸 굴대 지름 10) / 통(가운데 돋을·뒤 턱·작은 통·가운데 턱·큰 통·손잡이 판, 한 몸) / 도르래 바퀴 / 도르래 틀(옆판 둘 + 동전 칸, 한 몸).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 129
NAME = "중국식 윈들러스"
MODEL = "m129"
DEG = math.pi / 180

# ── 원본(모델 × 50 mm) ──
M_R1, M_R2 = 0.30 * 50, 0.15 * 50          # 큰 통·작은 통 반지름 15·7.5
M_LIFT = 0.4712 * 50                        # 한 바퀴에 도르래 23.56
M_AXLE_Y = 2.72 * 50                        # 통 축 높이 136
M_YAW = 31.28                               # 도르래가 위에서 볼 때 앞면에서 돌아간 각

# ── 자리 ──
AY = 152.0                                  # 통 축 높이
ZC = 39.2                                   # 통 축의 앞뒤 자리(뒤판 앞면에서)
XD = 45.0                                   # 받침 바깥면(통 좌표 Lz = 0)의 x
PEGS = ["L12", "L15", "N14"]                # 받침 발을 거는 꼬치 구멍
PEG_XY = [K.hole(h) for h in PEGS]

# ── 통·줄 ──
R1, R2 = M_R1, M_R2
ROPE_D = 1.5                                # 면실 끈
RHO1, RHO2 = R1 + ROPE_D / 2, R2 + ROPE_D / 2   # 줄 가운데 반지름 15.75 · 8.25
LIFT = math.pi * (RHO1 - RHO2)              # 한 바퀴에 오르는 높이
N_TURN = 2.5                                # 돌릴 수 있는 바퀴 수
S_TURN = 1.5                                # 늘 남겨 두는 바퀴 수
P_NOM, P_LO, P_HI = 1.7, 1.5, 2.0           # 감긴 줄 한 바퀴의 옆 간격

# ── 통 좌표 Lz 쌓기(받침 바깥면 0) ──
WEB_T = 6.0                                 # 받침 옆판 두께
GAP_T = 0.3
Z0 = WEB_T + GAP_T                          # 통 오른쪽 끝(가운데 돋을) 6.3
HUB_R = 8.0                                 # 가운데 돋을 반지름(받침 옆판에 닿는 곳)
KG = 5.0                                    # 돋을 길이 = 작은 통 줄 매듭이 들어앉는 틈
ZBF = Z0 + KG                               # 뒤 턱 바깥면 11.3
BF_R, BF_RIM = 13.5, 2.0                    # 뒤 턱 반지름, 테 두께(+ 45도 비탈)
A0 = ZBF + BF_RIM + (BF_R - R2)             # 작은 통 시작 19.3
L2 = 12.0
A1 = A0 + L2                                # 작은 통 끝 31.3
MF_R, MF_RIM = R1 + 2.5, 2.0                # 가운데 턱
B0 = A1 + MF_RIM + (MF_R - R1)              # 큰 통 시작 35.8
L1 = 12.0
B1 = B0 + L1                                # 큰 통 끝 47.8
T_S = 9.5                                   # 손잡이 판 두께
ZF = B1 + T_S                               # 통 왼쪽 끝(손잡이 판 바깥면) 57.3
FF_R = R1 + 4.8                             # 손잡이 판 원 반지름 19.8
FW = 3.0                                    # 굴대 구멍이 끝나는 앞 벽
PIN_R = 5.0                                 # 받침 굴대 반지름(지름 10)
BORE_R = PIN_R + 0.2
PIN_TIP = ZF - FW - 0.5                     # 굴대 끝 53.8
TIP_HOLE = 9.0                              # 굴대 끝 꼬치 구멍 깊이(꼭 끼움, 굴대 뿌리는 속이 꽉 참)
FRONT_HOLE_R = K.TURN_D / 2 + 0.4

R_C = 18.0                                  # 손잡이 반지름
ARM_ANG = -90.0                             # 통 좌표에서 손잡이 팔 방향(줄 구멍은 0도). 맨 아래(n = 0)에서 손잡이가 축 아래
ARM_W = 10.0
HAND_LEN = 45
BITE = 8.0
HAND0 = ZF - BITE
TIP = HAND0 + HAND_LEN                      # 손잡이 꼬치 끝(Lz) 94.3
FINGER_D, FINGER_LEN = 16.0, 15.0

R_HS, R_HB = 10.0, R1 + 1.3                 # 줄 끝 구멍: 작은 통(뒤 턱) 10, 큰 통(손잡이 판) 16.3
HOLE_D = 2.4
KNOT_D = 4.0                                # 끈 매듭 굵기(두 번 겹친 매듭)
ARROW_R, ARROW_W, ARROW_DEP = 11.5, 1.6, 0.4
ARROW_A0, ARROW_A1 = 150.0, 45.0

RING_Z = (ZF + 0.3, ZF + 2.3)               # 굴대 끝 꼬치의 얇은 고리
SK_A = (20, PIN_TIP - TIP_HOLE, PIN_TIP - TIP_HOLE + 20)    # 굴대 끝 꼬치(길이, 뒤끝, 앞끝 Lz)
SK_P = (15, -8.0, 7.0)                      # 받침 발 꼬치(길이, 뒤판 뒤 2 mm, 발 앞 3 mm)
SK_W = 20                                   # 도르래 바퀴 꼬치

# ── 받침 ──
P_F = 4.0                                   # 발 두께
FOOT_X = (XD - 48.0, XD)                    # 발 가로(조립 x)
FOOT_Y = (AY - 30.0, AY + 14.0)
WEB_R = 11.0                                # 옆판이 굴대 둘레를 감싸는 반지름

# ── 움직도르래 ──
SEP = B1 - A0 - (2 * S_TURN + N_TURN) * P_NOM + P_NOM      # 두 가닥이 통을 떠나는 곳의 축 방향 거리(늘 같음)
D_MID = math.hypot(RHO1 + RHO2, SEP)
R_P = D_MID / 2
W_W, GW, GRV = 10.0, 1.2, 2.4
RB = R_P - ROPE_D / 2
RO = RB + GRV
PL_IN, PL_T = 6.0, 2.5
PL_OUT = PL_IN + PL_T
BOSS_IN, BOSS_R2, BOSS_R = 5.3, 6.0, 6.5
PL_HW, EW_IN = 14.6, 12.6
COIN_D, COIN_T, COIN_G, N_COIN = 24.0, 1.75, 5.42, 5
FLOOR_T = 2.0
Y_FL = -(RO + 1.0 + COIN_D + FLOOR_T)
Y_EW = -math.sqrt((RO + 1.2) ** 2 - EW_IN ** 2)   # 동전 칸 옆벽 위끝(바퀴 둘레 밖)

MU, MU_BAD = 0.3, 0.5
PLA, FILL = 1.24, 0.55
SIG_LAYER = 10.0
SIG_SK = 35.0                               # 대나무 꼬치 굽힘 허용
HAND_N = 10.0

BETA0 = 0.0
N_FIG = 0.875


def beta_of(n):
    """n 바퀴 돌렸을 때 통의 각(도). 통 좌표에서 손잡이 쪽 끝을 보고 시계 방향이 −"""
    return BETA0 - 360.0 * n


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def rev(pts, seg=128):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def teardrop(cx, cy, r):
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def Wm(m):
    """통 좌표 입체 → 조립 좌표"""
    return m.rotate((0, -90, 0)).translate((XD, 0.0, ZC))


def Wp(p):
    return np.array([XD - p[2], p[1], ZC + p[0]])


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] - pad < q[k + 3] and q[k] - pad < p[k + 3] for k in range(3))


def ovl(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def gap(a, b, lim=40.0):
    return float(a.min_gap(b, lim)) if _bb_hit(a, b, lim) else lim


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def tube(pts, r=0.75):
    ball = lambda q: mf.Manifold.sphere(r, 16).translate(tuple(float(v) for v in q))
    m = None
    for a, b in zip(pts, pts[1:]):
        cap = mf.Manifold.batch_hull([ball(a), ball(b)])
        m = cap if m is None else m + cap
    return m


def mass_g(m, fill=FILL):
    return vol(m) / 1000 * PLA * fill


# ═════════════════ 통(한 몸, 통 좌표: 축 = z, 축 가운데 = 원점) ═════════════════
def arm_xy(r=R_C, beta=0.0):
    a = (ARM_ANG + beta) * DEG
    return (r * math.cos(a), r * math.sin(a))


def slab2d():
    return unary_union([Point(0, 0).buffer(FF_R, 96), K.stadium((0.0, 0.0), arm_xy(), ARM_W)]).buffer(0)


def arrow2d():
    """손잡이 판 바깥면에 새긴 화살표: ARROW_A0 에서 ARROW_A1 로 시계 방향(올리는 방향)"""
    n = 30
    a0, a1 = ARROW_A0 * DEG, (ARROW_A1 + 14.0) * DEG
    pts = [(ARROW_R * math.cos(a0 + (a1 - a0) * i / n), ARROW_R * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    band = LineString(pts).buffer(ARROW_W / 2, 16)
    ah = ARROW_A1 * DEG
    ca, sa = math.cos(ah), math.sin(ah)
    tip = (ARROW_R * ca, ARROW_R * sa)
    back = (ARROW_R * math.cos(ah + 14 * DEG), ARROW_R * math.sin(ah + 14 * DEG))
    head = Polygon([tip, (back[0] + 2.4 * ca, back[1] + 2.4 * sa), (back[0] - 2.4 * ca, back[1] - 2.4 * sa)])
    return unary_union([band, head]).buffer(0)


@lru_cache(None)
def barrel_local():
    """오른쪽(받침 쪽, z 작음)부터: 가운데 돋을 · 뒤 턱 · 작은 통 · 가운데 턱 · 큰 통 · 손잡이 판"""
    pts = [(0.0, Z0), (HUB_R, Z0), (HUB_R, ZBF), (BF_R, ZBF), (BF_R, ZBF + BF_RIM), (R2, A0), (R2, A1), (MF_R, A1), (MF_R, A1 + MF_RIM),
           (R1, B0), (R1, B1 + 0.2), (0.0, B1 + 0.2)]
    body = rev(pts, 160) + K.prism(slab2d(), B1, ZF)
    cut = cyl(BORE_R, Z0 - 1.0, ZF - FW) + cyl(FRONT_HOLE_R, ZF - FW - 1.0, ZF + 1.0)
    cut += cyl(HOLE_D / 2, ZBF - 1.0, A0, R_HS, 0.0, 32)                           # 작은 통 줄 구멍(뒤 턱을 지나 돋을 옆 틈으로)
    cut += cyl(HOLE_D / 2, B1 - 0.5, ZF + 1.0, R_HB, 0.0, 32)                      # 큰 통 줄 구멍(손잡이 판을 지나 바깥면으로)
    cut += mf.Manifold.cylinder(1.0, HOLE_D / 2 + 1.0, HOLE_D / 2, 32).translate((R_HB, 0.0, B1))   # 큰 통 구멍 입구 깔때기
    hx, hy = arm_xy()
    cut += K.prism(K.fit_hole(hx, hy), HAND0, ZF + 1.0)                            # 손잡이 꼬치 구멍(바깥면에서 8 mm, 막힘)
    cut += K.prism(arrow2d(), ZF - ARROW_DEP, ZF + 1.0)
    return body - cut


def barrel_L(beta, dz=0.0):
    return barrel_local().rotate((0, 0, beta)).translate((0.0, AY, dz))


def barrel_solid(beta, dz=0.0):
    return Wm(barrel_L(beta, dz))


def barrel_print():
    return _place(barrel_local().rotate((180, 0, 0)))


def hand_local():
    hx, hy = arm_xy()
    return cyl(K.SKEWER_D / 2, HAND0, TIP, hx, hy, 32)


def hand_solid(beta):
    return Wm(hand_local().rotate((0, 0, beta)).translate((0.0, AY, 0.0)))


def handle_L(beta):
    hx, hy = arm_xy(R_C, beta)
    return hx, AY + hy


# ═════════════════ 받침(발 + 옆판 + 한 몸 굴대), 통 좌표 ═════════════════
def web2d():
    """옆판(통 좌표 x–y 평면, 축이 원점): 굴대 둘레 원과 발 쪽을 이은 판"""
    return unary_union([Point(0, 0).buffer(WEB_R, 64), box(-ZC, FOOT_Y[0] - AY, -ZC + P_F, FOOT_Y[1] - AY)]).convex_hull


def peg_L(i):
    x, y = PEG_XY[i]
    return XD - x, y - AY                      # (Lz, y − AY)


@lru_cache(None)
def bracket_local():
    web = K.prism(web2d(), 0.0, WEB_T)
    foot = bx(-ZC, -ZC + P_F, FOOT_Y[0] - AY + 0.05, FOOT_Y[1] - AY - 0.05, 1.0, XD - FOOT_X[0])   # 옆판 위에 얹혀 뽑힘(옆판과 같은 면을 0.05 비켜 물샐틈없게)
    pin = cyl(PIN_R, WEB_T - 0.2, PIN_TIP, n=96)
    m = web + foot + pin
    m -= cyl(K.FIT_D / 2, PIN_TIP - TIP_HOLE - 0.01, PIN_TIP + 1.0, n=48)
    for i in range(len(PEGS)):
        lz, ly = peg_L(i)
        # 발 꼬치 구멍: 통 좌표 x 방향. 뽑을 때 옆으로 누우므로 위(+Lz)가 뾰족한 눈물 모양
        h = K.prism(teardrop(ly, lz, K.FIT_D / 2), -ZC - 1.0, -ZC + P_F + 1.0)       # (u, v, w) = (y, Lz, Lx)
        h = h.transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
        m -= h
    return m


def bracket_solid():
    return Wm(bracket_local().translate((0.0, AY, 0.0)))


def bracket_print():
    return _place(bracket_local())


# ═════════════════ 도르래 바퀴 · 틀 ═════════════════
@lru_cache(None)
def wheel_local():
    h, run = W_W / 2, RO - RB
    pts = [(0.0, -h), (RO, -h), (RO, -GW / 2 - run), (RB, -GW / 2), (RB, GW / 2), (RO, GW / 2 + run), (RO, h), (0.0, h)]
    return rev(pts, 128) - cyl(K.TURN_D / 2, -h - 1, h + 1, n=48)


def wheel_print():
    return _place(wheel_local())


def plate2d():
    return unary_union([box(-PL_HW, Y_FL, PL_HW, 0.0), Point(0, 0).buffer(BOSS_R, 64)]).difference(teardrop(0.0, 0.0, K.FIT_D / 2))


@lru_cache(None)
def block_local():
    p2 = plate2d()
    m = K.prism(p2, PL_IN, PL_OUT) + K.prism(p2, -PL_OUT, -PL_IN)
    b2 = Point(0, 0).buffer(BOSS_R2, 64).difference(teardrop(0.0, 0.0, K.FIT_D / 2))
    m += K.prism(b2, BOSS_IN, PL_IN + 0.1) + K.prism(b2, -PL_IN - 0.1, -BOSS_IN)
    for s in (-1, 1):
        x0, x1 = sorted((s * EW_IN, s * PL_HW))
        m += K.prism(box(x0, Y_FL, x1, Y_EW), -PL_OUT, PL_OUT)
    m += K.prism(box(-PL_HW, Y_FL, PL_HW, Y_FL + FLOOR_T), -PL_OUT, PL_OUT)
    return m


def block_print():
    return _place(block_local().rotate((90, 0, 0)))


def coins_local():
    yc = Y_FL + FLOOR_T + COIN_D / 2
    z0 = -N_COIN * COIN_T / 2
    return [cyl(COIN_D / 2, z0 + i * COIN_T + 0.02, z0 + (i + 1) * COIN_T - 0.02, 0.0, yc, 64) for i in range(N_COIN)]


def wsk_local():
    return cyl(K.SKEWER_D / 2, -SK_W / 2, SK_W / 2, n=32)


# ═════════════════ 줄과 도르래 자리(통 좌표, 줄 길이를 그대로 두고 풂) ═════════════════
def takeoffs(n, p=P_NOM):
    """줄이 통을 떠나는 곳: 큰 통(조립의 뒤쪽 = 통 좌표 −x), 작은 통(조립의 앞쪽 = +x). 둘 다 n 이 늘면 받침 쪽으로 옮겨 가요"""
    zb = B1 - (S_TURN + n) * p + p / 2
    zs = A0 + (S_TURN + N_TURN - n) * p - p / 2
    return np.array([-RHO1, AY, zb]), np.array([RHO2, AY, zs])


def free_len(d, h):
    L = math.hypot(d / 2, h)
    t = math.sqrt(L * L - R_P * R_P)
    a = math.acos(R_P / L)
    angL = math.atan2(h, -d / 2) + a
    angR = math.atan2(h, d / 2) - a + 2 * math.pi
    return 2 * t + R_P * (angR - angL), angL, angR


def coil_len(n, p):
    return (S_TURN + n) * math.hypot(2 * math.pi * RHO1, p) + (S_TURN + N_TURN - n) * math.hypot(2 * math.pi * RHO2, p)


BOT_GAP = COIN_T
Y_P0 = K.BASE_TOP + BOT_GAP - Y_FL


@lru_cache(None)
def rope_total(p=P_NOM):
    tb, ts = takeoffs(0.0, p)
    d = float(np.hypot(*(ts - tb)[[0, 2]]))
    return coil_len(0.0, p) + free_len(d, AY - Y_P0)[0]


@lru_cache(None)
def pulley_state(n, p=P_NOM):
    """통 좌표: 바퀴 가운데, 비스듬한 각, 두 떠나는 곳, 두 닿는 곳"""
    tb, ts = takeoffs(n, p)
    v = ts - tb
    d = float(np.hypot(v[0], v[2]))
    ex = np.array([v[0] / d, 0.0, v[2] / d])
    target = rope_total(p) - coil_len(n, p)
    lo, hi = R_P + 0.01, 200.0
    for _ in range(80):
        mid = (lo + hi) / 2
        if free_len(d, mid)[0] > target:
            hi = mid
        else:
            lo = mid
    h = (lo + hi) / 2
    _, angL, angR = free_len(d, h)
    c = np.array([(tb[0] + ts[0]) / 2, AY - h, (tb[2] + ts[2]) / 2])
    ey = np.array([0.0, 1.0, 0.0])
    tl = c + R_P * (math.cos(angL) * ex + math.sin(angL) * ey)
    tr = c + R_P * (math.cos(angR) * ex + math.sin(angR) * ey)
    yaw = math.degrees(math.atan2(-ex[2], ex[0]))
    return dict(c=c, yaw=yaw, tb=tb, ts=ts, tl=tl, tr=tr, angL=angL, angR=angR, ex=ex, d=d)


def place_block(m, n, p=P_NOM):
    st = pulley_state(n, p)
    return Wm(m.rotate((0, st["yaw"], 0)).translate(tuple(st["c"])))


@lru_cache(None)
def moving_block(n, p=P_NOM):
    """(이름, 조립 입체): 틀·바퀴·바퀴 꼬치·동전"""
    out = [("도르래 틀", place_block(block_local(), n, p)), ("도르래 바퀴", place_block(wheel_local(), n, p)),
           ("바퀴 꼬치", place_block(wsk_local(), n, p))]
    cs = coins_local()
    coin = cs[0]
    for c in cs[1:]:
        coin += c
    out.append(("동전", place_block(coin, n, p)))
    return out


def strand_pts(n, p=P_NOM):
    """조립 좌표: (큰 통 떠나는 곳, 바퀴 닿는 곳), (작은 통 떠나는 곳, 바퀴 닿는 곳)"""
    st = pulley_state(n, p)
    return (Wp(st["tb"]), Wp(st["tl"])), (Wp(st["ts"]), Wp(st["tr"]))


def arc_pts(n, p=P_NOM, k=30):
    st = pulley_state(n, p)
    return [Wp(st["c"] + R_P * (math.cos(a) * st["ex"] + math.sin(a) * np.array([0.0, 1.0, 0.0]))) for a in np.linspace(st["angL"], st["angR"], k)]


def rope_path_L(n, p=P_NOM, beta=None, step=12.0):
    """줄 가운데 선(통 좌표): 작은 통 매듭(돋을 옆 틈) → 뒤 턱 구멍 → 작은 통 감김 → 앞 가닥 → 바퀴 밑 → 뒤 가닥 → 큰 통 감김 → 손잡이 판 구멍 → 매듭"""
    b = beta_of(n) if beta is None else beta
    st = pulley_state(n, p)
    ca, sa = math.cos(b * DEG), math.sin(b * DEG)
    pts = [(R_HS * ca, AY + R_HS * sa, ZBF - KNOT_D / 2), (R_HS * ca, AY + R_HS * sa, ZBF + BF_RIM + (BF_R - R_HS)),
           (RHO2 * ca, AY + RHO2 * sa, A0 + p / 2)]
    turns_s = S_TURN + N_TURN - n
    k = int(math.ceil(turns_s * 360 / step))
    for i in range(1, k + 1):
        t = turns_s * i / k
        a = (b - 360 * t) * DEG
        pts.append((RHO2 * math.cos(a), AY + RHO2 * math.sin(a), A0 + p / 2 + t * p))
    pts.append(tuple(st["tr"]))
    for i in range(1, 24):
        a = st["angR"] + (st["angL"] - st["angR"]) * i / 24
        q = st["c"] + R_P * (math.cos(a) * st["ex"] + math.sin(a) * np.array([0.0, 1.0, 0.0]))
        pts.append(tuple(q))
    pts.append(tuple(st["tl"]))
    turns_b = S_TURN + n
    k = int(math.ceil(turns_b * 360 / step))
    zb = st["tb"][2]
    for i in range(k + 1):
        t = turns_b * i / k
        a = (180.0 - 360 * t) * DEG
        pts.append((RHO1 * math.cos(a), AY + RHO1 * math.sin(a), zb + t * p))
    pts += [(R_HB * ca, AY + R_HB * sa, B1 + 0.3), (R_HB * ca, AY + R_HB * sa, ZF + KNOT_D / 2)]
    return pts


def rope_path(n, p=P_NOM, beta=None):
    return [Wp(q) for q in rope_path_L(n, p, beta)]


def path_len(pts):
    return sum(float(np.linalg.norm(np.subtract(b_, a_))) for a_, b_ in zip(pts, pts[1:]))


KNOT = 50.0                                 # 매듭 하나에 쓰는 끈 길이(124 와 같이)


@lru_cache(None)
def rope_cut_cm():
    L = path_len(rope_path(0.0))
    return int(math.ceil((L + 2 * KNOT + 100.0) / 50.0) * 5)      # 손으로 감고 맞출 여유 10 cm, 5 cm 단위


# ═════════════════ 고정된 것(조립 좌표) ═════════════════
@lru_cache(None)
def statics():
    holes = None
    for x, y in PEG_XY:
        h = cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, x, y, 32)
        holes = h if holes is None else holes + h
    board = bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0) - holes
    base = bx(K.BOARD_X[0], K.BOARD_X[1], 0.0, K.BASE_TOP, -K.BOARD_T, 60.0)
    ring = Wm(cyl(K.RING_OD / 2, RING_Z[0], RING_Z[1], 0.0, AY, 48) - cyl(K.RING_D / 2, RING_Z[0] - 1, RING_Z[1] + 1, 0.0, AY, 32))
    out = [("받침", bracket_solid()), ("굴대 끝 꼬치", Wm(cyl(K.SKEWER_D / 2, SK_A[1], SK_A[2], 0.0, AY, 32))), ("굴대 끝 고리", ring)]
    for h, (x, y) in zip(PEGS, PEG_XY):
        out.append((f"{h} 꼬치", cyl(K.SKEWER_D / 2, SK_P[1], SK_P[2], x, y, 32)))
    out += [("뒤판", board), ("바닥판", base)]
    return out


# ═════════════════ 무게와 힘 ═════════════════
@lru_cache(None)
def weights():
    """g: 매달린 것(틀 + 바퀴 + 꼬치 + 동전), 통(+ 손잡이 꼬치)"""
    sk = vol(wsk_local()) / 1000 * 0.7
    hang = mass_g(block_local()) + mass_g(wheel_local()) + sk + N_COIN * COIN_G
    bar = mass_g(barrel_local()) + vol(hand_local()) / 1000 * 0.7
    return hang, bar


def forces(mu):
    """천천히 올릴 때 손 힘, 손을 놓았을 때 내려가려는 돌림힘과 마찰이 막는 돌림힘(뉴턴 mm)"""
    hang, bar = weights()
    W, Wb = hang * 9.81e-3, bar * 9.81e-3
    dT = mu * W * (K.SKEWER_D / 2) / R_P
    up = (W / 2 + dT / 2) * RHO1 - (W / 2 - dT / 2) * RHO2
    F = (up + mu * BORE_R * (W + Wb)) / (R_C - mu * BORE_R)
    down = (W / 2 - dT / 2) * RHO1 - (W / 2 + dT / 2) * RHO2
    hold = mu * BORE_R * (W + Wb)
    return dict(W=W, Wb=Wb, F=F, down=down, hold=hold, ideal=W * (RHO1 - RHO2) / 2 / R_C)


def drum_inertia():
    """통의 관성(kg·mm²): 통 좌표 축 둘레, 채움 비율 그대로 고르게 퍼졌다고 봄"""
    m = barrel_local()
    tm = K.to_mesh(m)
    I = tm.moment_inertia                     # 밀도 1(부피 단위 mm³) 기준
    return float(I[2, 2]) * PLA * FILL * 1e-6


def fall(mu):
    """손을 놓았을 때(맨 위에서 정지): 돌림힘 차가 일정하니 고르게 빨라짐. 맨 아래까지 걸리는 시간(초)과 그때 빠르기(mm/초)"""
    f = forces(mu)
    net = f["down"] - f["hold"]
    if net <= 0:
        return None
    m_hang = weights()[0] / 1000
    k = (RHO1 - RHO2) / 2
    I_eff = drum_inertia() + m_hang * k * k
    alpha = net * 1000 / I_eff
    theta = N_TURN * LIFT / k
    t = math.sqrt(2 * theta / alpha)
    return t, alpha * t * k


# ═════════════════ 받침 발 꼬치가 받는 힘 ═════════════════
def peg_loads(point, Fs):
    """발이 뒤판에 납작이 대여 있고 꼬치만 발을 붙잡음. 힘 F 가 점 point 에 걸리면 발은 네 모서리 중 하나를 축으로 들리려 하고,
    꼬치는 축에서 먼 만큼 뽑히는 힘을 받아요(굳은 판이 도는 비례 나눔). 가장 큰 뽑는 힘(뉴턴)과 그때 힘·모서리"""
    x0, x1 = FOOT_X
    y0, y1 = FOOT_Y
    edges = {"왼": ((x0, 0.0), (1.0, 0.0)), "오른": ((x1, 0.0), (-1.0, 0.0)), "아래": ((0.0, y0), (0.0, 1.0)), "위": ((0.0, y1), (0.0, -1.0))}   # (모서리 위 점, 발 안쪽 방향)
    best = (0.0, None, None)
    P = np.array(point, float)
    for F in Fs:
        F = np.array(F, float)
        for nm, (q, nv) in edges.items():
            # 모서리 선: 점 q(뒤판 위, z = 0). 축 방향 = 안쪽 방향 × 앞(z) 이면 + 돌림힘이 발을 앞으로 들어 올려요
            qv = np.array([q[0], q[1], 0.0])
            axis = np.array([nv[1], -nv[0], 0.0])
            M = float(np.dot(np.cross(P - qv, F), axis))
            if M <= 0:
                continue
            nrm = np.array(nv)
            ds = [float(np.dot(np.array(h) - np.array([qv[0], qv[1]]), nrm)) for h in PEG_XY]
            if min(ds) < 0:
                continue
            T = M * max(ds) / sum(d * d for d in ds)
            if T > best[0]:
                best = (T, tuple(F), nm)
        if F[2] > 0:
            T = F[2] / len(PEG_XY)
            if T > best[0]:
                best = (T, tuple(F), "앞으로 곧게")
    return best


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="129-barrel.stl", label="두 통(가운데 돋을(조금 솟은 부분) + 뒤 턱 + 작은 통 + 가운데 턱 + 큰 통 + 손잡이 판, 한 몸)", count=1, make=barrel_print,
         pose="손잡이 판 바깥면(화살표가 있는 면)을 바닥에 놓고 뽑아요. 턱 아랫면은 45도 비탈(기울어진 면)이라 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요."),
    dict(file="129-bracket.stl", label="받침(뒤판에 대는 발 + 옆판 + 지름 10 mm 굴대, 한 몸)", count=1, make=bracket_print,
         pose="옆판을 바닥에 눕히고 굴대와 발이 위로 서게 뽑아요. 발의 꼬치 구멍은 옆으로 누우므로 위가 뾰족한 눈물 모양(위가 뾰족한 구멍)이에요."),
    dict(file="129-sheave.stl", label="움직도르래 바퀴(둘레에 줄 홈)", count=1, make=wheel_print,
         pose="납작하게 눕혀 뽑아요. 홈 비탈이 45도라 서포트가 필요 없어요."),
    dict(file="129-block.stl", label="움직도르래 틀(옆판 둘 + 동전 칸, 한 몸)", count=1, make=block_print,
         pose="동전 칸 바닥을 바닥에 놓고 옆판이 위로 서게 뽑아요. 옆으로 뚫린 꼬치 구멍은 위가 뾰족한 눈물 모양이에요."),
]
SKEWERS = [
    dict(len=HAND_LEN, count=1, use="손잡이(손잡이 판 구멍에 꼭 끼움)", at=[]),
    dict(len=SK_W, count=2, use="굴대 끝(굴대 끝 구멍에 꼭 끼우고 고리를 끼움)·도르래 바퀴 축(틀 옆판에 꼭 끼움)", at=[]),
    dict(len=SK_P[0], count=len(PEGS), use="받침 발(뒤판 " + "·".join(PEGS) + ")", at=list(PEGS)),
]
RINGS = {2: 1}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", f"{rope_cut_cm()} cm 1줄"),
       ("추: 100원 동전(집에 있는 것)", f"{N_COIN + 1}개(추 {N_COIN}개 + 줄을 매는 동안 틀을 받치는 1개)")]

CUT_TXT = f"{HAND_LEN} mm 1개, {SK_W} mm 2개, {SK_P[0]} mm {len(PEGS)}개"
PEG_TXT = "·".join(PEGS)

GUIDE = dict(
    principle="윈들러스는 통을 돌려 줄을 감아 무거운 것을 끌어 올리는 장치예요. 중국식 윈들러스는 굵기가 다른 두 통이 한 몸(한 덩어리)으로 붙어 함께 돌아요. "
              "줄 하나가 작은 통에서 내려와 움직도르래(짐과 함께 오르내리는 도르래) 밑을 돌아 큰 통으로 올라가요. 두 통에 줄이 서로 반대쪽으로 내려오게 감겨 있어요. "
              "그래서 손잡이를 돌리면 큰 통은 줄을 감고 작은 통은 줄을 풀어요. "
              "한 바퀴에 큰 통은 큰 둘레만큼 감고 작은 통은 작은 둘레만큼 풀어요. 그러니 도르래를 매단 줄 고리는 두 둘레의 차만큼 짧아져요. "
              f"줄 고리의 두 가닥(줄 한 줄기씩)이 그 차를 나눠 가져서, 도르래는 차의 절반만큼만 올라가요. "
              f"줄 가운데로 잰 둘레는 큰 통 약 {2 * math.pi * RHO1:.0f} mm, 작은 통 약 {2 * math.pi * RHO2:.0f} mm 라서 한 바퀴에 {LIFT:.1f} mm 올라가요(줄 굵기는 두 둘레에 똑같이 더해져 차에는 영향이 없어요). "
              f"손잡이 끝은 축에서 {R_C:g} mm 떨어져 있어서 한 바퀴에 {2 * math.pi * R_C:.0f} mm 를 움직여요. 그러니 손은 조금만 힘을 줘도 돼요. "
              "손을 놓으면 두 가닥이 짐 무게를 반씩 나눠 들어요. 큰 통 가닥은 통을 내리는 쪽으로, 작은 통 가닥은 올리는 쪽으로 돌리려 해요. "
              f"두 힘이 거의 비겨서, 통을 거꾸로 돌리려는 힘은 짐을 큰 통 하나에 매달 때의 약 {(RHO1 - RHO2) / (2 * RHO1) * 100:.0f}퍼센트밖에 안 돼요(4분의 1 아래). "
              "그래서 굴대 마찰(문질러 버티는 힘)이 크면 도르래는 그 자리에 멈춰 있고, 마찰이 작으면 내려가기 시작해 차츰 빨라져요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 무대는 세워 둬요.",
        f"받침의 발(넓은 판)을 뒤판 앞면에 대고, 발의 세 구멍을 {PEG_TXT} 구멍에 맞춰요. 굴대는 왼쪽을 보게 해요. "
        f"{SK_P[0]} mm 꼬치 세 개를 뒤에서 {PEG_TXT} 구멍에 꽂아 발까지 꼭 끼워요(뒤로 2 mm 남게).",
        "끈 한쪽 끝에서 10 mm 쯤 되는 곳에 매듭을 두 번 겹쳐 지어요. 통의 오른쪽 끝(가운데 돋을이 있는 쪽) 뒤 턱의 작은 구멍에 다른 끝을 넣어 작은 통 쪽으로 빼요. 매듭이 뒤 턱에 닿을 때까지 당겨요.",
        f"통을 손잡이 판이 왼쪽에 오게 앞에 들고, 줄이 통 위를 뒤에서 내 쪽(보는 사람 쪽)으로 넘어가게 작은 통에 {S_TURN + N_TURN:g}바퀴 감아요. 뒤 턱 쪽부터 왼쪽으로 한 줄씩 나란히 감아요. "
        "다 감은 줄은 작은 통의 앞(내 쪽)에서 아래로 늘어뜨려요. 뒤에서 내려오면 반대 방향으로 감은 거예요.",
        f"통의 오른쪽 구멍을 받침 굴대에 끼워 가운데 돋을이 받침 옆판에 닿을 때까지 밀어요. {SK_W} mm 꼬치를 손잡이 판 가운데 구멍에 넣어 굴대 끝 구멍에 꼭 끼우고(밖으로 7 mm 쯤 남게), "
        "꼬치 끝에 얇은 고리(2 mm)를 끼워 손잡이 판과 종이 몇 장 두께만큼 띄워요.",
        f"도르래 틀의 두 옆판 사이에 100원 동전 {N_COIN}개를 세워 넣어요. 늘어진 줄을 동전 위에 걸쳐 놓고, 바퀴를 옆판 사이에 넣어 줄이 바퀴 홈 밑으로 지나게 해요. "
        f"{SK_W} mm 꼬치를 옆판 구멍과 바퀴에 꿰어요.",
        f"줄의 남은 끝을 큰 통의 뒤(뒤판 쪽)로 올려, 통 위를 뒤에서 내 쪽으로 넘어가게 큰 통에 {S_TURN:g}바퀴 감아요(가운데 턱 쪽에서 손잡이 판 쪽으로). "
        "끝을 손잡이 판 안쪽의 깔때기 구멍(입구가 넓은 구멍)에 넣어 바깥면으로 빼요. 틀 밑에 100원 동전 한 개를 받쳐 놓아요. "
        "통이 돌지 않게 손잡이 판을 잡은 채 줄을 팽팽히 당기고, 바깥면에서 매듭을 두 번 겹쳐 지어요. 그다음 받친 동전은 빼요.",
        f"{HAND_LEN} mm 꼬치(손잡이)를 손잡이 판 끝 구멍에 왼쪽에서 꽂아, 구멍 바닥에 닿을 때까지(8 mm) 밀어 넣어요.",
        f"손잡이가 위에 있을 때 내 쪽으로 오게(손잡이 판의 화살표 방향) 천천히 돌려요. 한 바퀴에 도르래가 약 {LIFT:.0f} mm(구멍 두 칸 반쯤) 올라가요. {N_TURN:g}바퀴까지만 돌려요(약 {N_TURN * LIFT:.0f} mm). "
        "손을 놓으면 그 자리에 멈추거나, 천천히 내려가기 시작해 점점 빨라져요. 내려가면 손잡이를 잡아 멈춰요. 거꾸로 돌려 내리되, 틀이 바닥에 닿으면 더 돌리지 않아요(줄이 느슨해져 통에서 풀려 내려와요).",
    ],
    ask=["큰 통과 작은 통의 굵기를 똑같이 만들면 손잡이를 돌려도 도르래는 어떻게 될까요? 굵기 차이를 더 작게 하면 손 힘과 오르는 빠르기는 어떻게 바뀔까요?",
         "작은 통의 줄도 큰 통처럼 뒤쪽으로 내려오게 감으면, 손잡이를 돌릴 때 도르래는 한 바퀴에 얼마나 올라갈까요?"],
    simplify=[
        "책 그림과 모델처럼 통의 축을 뒤판과 나란히 눕혔어요. 책 그림은 통 양 끝을 기둥 둘이 받치지만, 여기서는 오른쪽 받침 하나의 굴대에 통을 꿰고 왼쪽 끝에 손잡이를 달았어요(책 그림에는 손잡이가 없어요).",
        f"두 통의 지름은 모델 그대로 30 mm 와 15 mm(2 대 1)예요. 줄 가운데로 잰 둘레 차의 절반, 곧 한 바퀴에 {LIFT:.1f} mm 오르는 것도 모델(약 {M_LIFT:.1f} mm)과 같아요. "
        f"통 길이는 줄을 {S_TURN + N_TURN:g}바퀴 감을 만큼 {L1:g} mm 씩으로 줄였어요(모델 약 48 mm). 그래서 두 가닥 사이가 축 방향으로 {SEP:.0f} mm 로 모델(44 mm)보다 가까워, "
        f"도르래가 위에서 볼 때 앞면에서 약 {90 - abs(pulley_state(0.0)['yaw']):.0f}도 돌아가 있어요(모델 {M_YAW:.0f}도). 통을 줄인 까닭은, 통이 길면 손 힘이 받침 굴대를 휘게 하는 팔(굴대 뿌리에서 손잡이까지의 거리)이 길어지기 때문이에요.",
        "책 그림과 모델은 큰 통 가닥이 앞, 작은 통 가닥이 뒤로 내려오지만, 여기서는 손잡이를 왼쪽에 두어 큰 통 가닥이 뒤, 작은 통 가닥이 앞으로 내려와요(거울에 비친 모양, 원리는 같아요).",
        f"통 축 높이는 모델보다 {AY - M_AXLE_Y:.0f} mm 높아요(도르래가 오르내릴 자리를 얻으려고). 책 그림의 갈고리(걸어 매다는 굽은 쇠) 대신 도르래 틀 아래에 동전 칸을 한 몸으로 붙여 100원 동전을 추(무게를 주는 덩이)로 써요.",
        f"모델은 1.15 바퀴를 감았다 풀었다 하지만, 여기서는 {N_TURN:g}바퀴까지 돌려요. 더 돌리면 바퀴가 가운데 턱에 닿아요.",
    ],
    note="통은 손잡이 판 바깥면을 바닥에 놓고, 받침은 옆판을 바닥에 눕혀, 바퀴는 눕혀서, 틀은 동전 칸 바닥을 바닥에 놓고 뽑아요. 모두 서포트가 필요 없어요. "
         "받침 굴대와 발에 손 힘이 걸리니 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. 통의 줄 구멍(지름 2.4 mm)에 실밥(출력하고 남은 가는 찌꺼기)이 남으면 꼬치 끝으로 다듬어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
NS = [0.0, 0.5, 1.0, 1.5, 2.0, 2.5]
BETAS = [15.0 * i for i in range(24)]


def _sec_r(m, z):
    sec = K.D.man_slice(m, z)
    ps = list(sec.geoms) if hasattr(sec, "geoms") else [sec]
    p = max(ps, key=lambda q: q.area)
    return math.sqrt(Polygon(p.exterior).area / math.pi)


def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if not sec.contains(Point(*xy)) else 0.0


def overlap_scan():
    st = statics()
    bad, worst, cnt = [], 0.0, 0
    for b in BETAS:
        for nm, m in (("통", barrel_solid(b)), ("손잡이 꼬치", hand_solid(b))):
            for sn, sm in st:
                v = ovl(m, sm)
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{b:g}도 {nm}·{sn} {v:.3f}")
    cases = [(n, P_NOM) for n in NS] + [(n, p) for p in (P_LO, P_HI) for n in (0.0, N_TURN)]
    for n, p in cases:
        mv = moving_block(n, p)
        for i, (na, ma) in enumerate(mv):
            for nb, mb in mv[i + 1:]:
                v = ovl(ma, mb)
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"n{n:g} {na}·{nb} {v:.3f}")
            for sn, sm in st:
                v = ovl(ma, sm)
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"n{n:g} {na}·{sn} {v:.3f}")
            for b in BETAS:
                for nm, m in (("통", barrel_solid(b)), ("손잡이 꼬치", hand_solid(b))):
                    v = ovl(ma, m)
                    cnt += 1
                    worst = max(worst, v)
                    if v > 0.01:
                        bad.append(f"n{n:g} {b:g}도 {na}·{nm} {v:.3f}")
    return bad, worst, cnt, len(cases)


def strand_gaps():
    st = statics()
    out = []
    for p in (P_LO, P_NOM, P_HI):
        for n in NS:
            (tb, tl), (ts, tr) = strand_pts(n, p)
            for name, a, b_ in (("큰 통 가닥", tb, tl), ("작은 통 가닥", ts, tr)):
                u = (b_ - a) / np.linalg.norm(b_ - a)
                seg = tube([a + 5.0 * u, b_ - 3.0 * u])
                for sn, sm in st:
                    out.append((gap(seg, sm, 20.0), f"{name}·{sn}"))
                for nm_, mm in moving_block(n, p):
                    if nm_ == "도르래 바퀴":
                        continue
                    out.append((gap(seg, mm, 20.0), f"{name}·{nm_}"))
                for bt in BETAS[::2]:
                    out.append((gap(seg, barrel_solid(bt), 20.0), f"{name}·통({bt:g}도, n {n:g}, 간격 {p:g})"))
                    out.append((gap(seg, hand_solid(bt), 20.0), f"{name}·손잡이 꼬치"))
    return min(out, key=lambda t: t[0])


def arc_gap():
    best = (99.0, "")
    for n in (0.0, N_TURN):
        t = tube(arc_pts(n))
        for nm_, mm in moving_block(n):
            if nm_ in ("도르래 바퀴", "바퀴 꼬치"):
                continue
            g = gap(t, mm, 10.0)
            if g < best[0]:
                best = (g, nm_)
    return best


def finger_L(beta):
    hx, hy = handle_L(beta)
    return Wm(cyl(FINGER_D / 2, TIP - FINGER_LEN, TIP, hx, hy, 48))


def finger_scan():
    st = statics()
    dmin, where = 99.0, ""
    for b in np.arange(0.0, 360.0, 10.0):
        fg = finger_L(b)
        for sn, sm in st:
            d = gap(fg, sm, 30.0)
            if d < dmin:
                dmin, where = d, f"{sn}({b:.0f}도)"
        for n in (0.0, N_TURN):
            for nm_, mm in moving_block(n):
                d = gap(fg, mm, 30.0)
                if d < dmin:
                    dmin, where = d, f"{nm_}({b:.0f}도)"
            for (a, c) in strand_pts(n):
                d = gap(fg, tube([a, c]), 30.0)
                if d < dmin:
                    dmin, where = d, f"줄({b:.0f}도)"
    return dmin, where


def tilt_scan():
    """통: 굴대 틈만큼 기울면서 앞뒤로 밀린 자세. 돋을이 받침 옆판에(또는 손잡이 판이 고리에) 닿는 데까지 밀고, 그 자세에서 닿은 테두리를 축으로 기울 수 있는 만큼 함께 기울여요.
    바퀴: 꼬치 틈만큼 기울면서 옆판 돋을 쪽으로 밀린 자세."""
    ang = math.degrees(math.atan2(2 * (BORE_R * math.cos(math.pi / 64) - PIN_R), (ZF - FW) - Z0))   # 굴대 구멍은 64각(안쪽 반지름)
    zc = (Z0 + ZF - FW) / 2
    t = math.tan(ang * DEG)
    st = [(nm, m) for nm, m in statics() if nm not in ("뒤판", "바닥판")]
    worst, where, n_pose = 0.0, "", 0
    # (밀림 방향, 닿는 테두리 반지름): 뒤로 밀리면 돋을(HUB_R)이 옆판에, 앞으로 밀리면 손잡이 판이 고리(바깥 반지름)에 닿음
    for sgn, r_c, room in ((-1, HUB_R, GAP_T), (1, K.RING_OD / 2, RING_Z[0] - ZF)):
        for a_ in (0.0, ang):
            dz = sgn * max(room - r_c * math.tan(a_ * DEG) - 0.005, 0.0)
            for b in BETAS[::3]:
                for rx, ry in ((a_, 0), (-a_, 0), (0, a_), (0, -a_)):
                    m = Wm(barrel_local().rotate((0, 0, b)).translate((0, 0, -zc)).rotate((rx, ry, 0)).translate((0.0, AY, zc + dz)))
                    n_pose += 1
                    for sn, sm in st:
                        v = ovl(m, sm)
                        if v > worst:
                            worst, where = v, f"통·{sn}"
    wang = math.degrees(math.atan2(K.TURN_D - K.SKEWER_D, W_W))
    room_w = BOSS_IN - W_W / 2
    wv = 0.0
    for a_ in (0.0, wang):
        dz = room_w - BOSS_R2 * math.tan(a_ * DEG) - 0.005           # 바퀴 옆면이 돋을(반지름 BOSS_R2)에 닿는 데까지
        for s in (-1, 1):
            for rx, ry in ((a_, 0), (-a_, 0), (0, a_), (0, -a_)):
                wv = max(wv, ovl(wheel_local().rotate((rx, ry, 0)).translate((0, 0, s * max(dz, 0.0))), block_local()))
    return ang, worst, where, wang, wv, n_pose, t


def _knot_room():
    """작은 통 매듭이 들어앉는 틈: 받침 옆판 안쪽 면 ~ 뒤 턱 바깥면, 그리고 돋을 겉 ~ 구멍"""
    return ZBF - WEB_T, R_HS - HUB_R - KNOT_D / 2


def check():
    rows = []
    # 1. 자리
    holes_ok = all(K.name_of(x, y) == h for h, (x, y) in zip(PEGS, PEG_XY))
    inside = all(FOOT_X[0] + K.FIT_D / 2 + 2 <= x <= FOOT_X[1] - K.FIT_D / 2 - 2 and FOOT_Y[0] + K.FIT_D / 2 + 2 <= y <= FOOT_Y[1] - K.FIT_D / 2 - 2 for x, y in PEG_XY)
    rows.append(K.row("받침 발이 뒤판 구멍 셋에 걸림, 통의 축은 뒤판과 나란히(가로)", holes_ok and inside,
                      f"발 꼬치 {PEG_TXT}, 통 축 높이 {AY:g}(모델 {M_AXLE_Y:.0f} 에서 {AY - M_AXLE_Y:.0f} mm 위), 뒤판 앞 {ZC:g} mm, 축은 왼쪽(손잡이)–오른쪽(받침) 방향"))
    # 2. 두 통 지름
    r_big = _sec_r(barrel_local(), (B0 + B1) / 2)
    r_small = _sec_r(barrel_local(), (A0 + A1) / 2)
    rows.append(K.row("두 통 지름이 원본 비(2 대 1) 그대로", abs(r_big - R1) < 0.05 and abs(r_small - R2) < 0.05 and abs(r_big / r_small - M_R1 / M_R2) < 0.02,
                      f"입체를 잘라 잰 지름: 큰 통 {2 * r_big:.2f} mm, 작은 통 {2 * r_small:.2f} mm, 비 {r_big / r_small:.3f}(모델 {M_R1 / M_R2:.1f})"))
    # 3. 한 바퀴에 오르는 높이
    rise = [pulley_state(n + 1.0)["c"][1] - pulley_state(n)["c"][1] for n in (0.0, 0.5, 1.0, 1.5)]
    lens = [coil_len(n, P_NOM) + free_len(pulley_state(n)["d"], AY - pulley_state(n)["c"][1])[0] for n in NS]
    ok3 = all(abs(r - LIFT) / LIFT < 0.03 for r in rise) and abs(LIFT - M_LIFT) < 0.1 and max(lens) - min(lens) < 1e-6
    rows.append(K.row("한 바퀴에 도르래가 두 둘레 차의 절반만큼 오름(줄 길이를 그대로 두고 풀어 잼)", ok3,
                      f"줄 가운데 반지름 큰 통 {RHO1:g}, 작은 통 {RHO2:g} mm. 둘레 차의 절반 {LIFT:.2f} mm(모델 {M_LIFT:.2f}). 한 바퀴씩 " + ", ".join(f"{r:.2f}" for r in rise)
                      + f" mm 올라요. 바퀴 가운데 높이 {pulley_state(0.0)['c'][1]:.1f} ~ {pulley_state(N_TURN)['c'][1]:.1f} mm"))
    # 4. 감긴 줄 한 겹
    need = [(S_TURN + N_TURN) * p for p in (P_LO, P_NOM, P_HI)]
    ok4 = max(need) + 1.0 <= min(L1, L2) and BF_R - (R2 + ROPE_D) >= 1.0 and MF_R - (R1 + ROPE_D) >= 1.0 and FF_R - (R1 + ROPE_D) >= 1.0
    rows.append(K.row("감긴 줄이 한 겹으로 들어가고 턱이 줄보다 높음", ok4,
                      f"두 통 길이 {L1:g} mm 에 가장 많이 {S_TURN + N_TURN:g}바퀴: 옆 간격 {P_LO:g}·{P_NOM:g}·{P_HI:g} mm 이면 {need[0]:.1f}·{need[1]:.1f}·{need[2]:.1f} mm. "
                      f"턱이 감긴 줄 윗면보다 뒤 {BF_R - R2 - ROPE_D:.1f}, 가운데 {MF_R - R1 - ROPE_D:.1f}, 손잡이 판 {FF_R - R1 - ROPE_D:.1f} mm 높아요"))
    # 5. 맨 아래·맨 위
    lo = pulley_state(0.0)["c"][1] + Y_FL - K.BASE_TOP
    top_gap, top_who = min(((gap(mm, barrel_solid(b), 30.0), nm_) for b in BETAS for nm_, mm in moving_block(N_TURN)), key=lambda t: t[0])
    rows.append(K.row(f"{N_TURN:g}바퀴 돌릴 수 있음: 맨 아래 틀이 바닥판 위, 맨 위 도르래가 통에 안 닿음", abs(lo - COIN_T) < 0.05 and 3.0 <= top_gap <= 6.0,
                      f"맨 아래 틀 바닥 ↔ 바닥판 {lo:.2f} mm(학생 글: 100원 동전 한 개를 받쳐 맞춤), 맨 위 {top_who} ↔ 통 {top_gap:.1f} mm(24각). "
                      f"더 돌리면 바퀴가 가운데 턱에 닿아 멈춰요"))
    # 6. 겹침
    bad, wv, cnt, nc = overlap_scan()
    rows.append(K.row(f"부품 쌍마다 따로 겹침 0(통·손잡이 24각, 매달린 것 {nc}자세 × 24각)", not bad,
                      "; ".join(bad[:5]) if bad else f"{cnt}쌍, 겹친 부피 최대 {wv:.4f} 세제곱 mm"))
    # 7. 줄 쓸림
    g7, w7 = strand_gaps()
    ga, wa = arc_gap()
    rows.append(K.row("곧은 두 가닥과 바퀴 밑 줄이 다른 부품에 쓸리지 않음", g7 >= 0.5 and ga >= 1.0,
                      f"가닥 가장 가까운 곳 {g7:.2f} mm({w7}), 바퀴 밑 줄 ↔ {wa} {ga:.2f} mm. 감긴 간격 셋, 6자세, 통 12각"))
    # 8. 바퀴 홈
    land = (W_W - GW - 2 * GRV) / 2
    rim_gap = PL_IN - W_W / 2
    rows.append(K.row("바퀴 홈이 줄을 잡고 줄이 옆으로 빠지지 않음", GRV >= 2.0 and RO - (R_P + ROPE_D / 2) >= 0.8 and land >= 2.0 and rim_gap < ROPE_D,
                      f"홈 깊이 {GRV:g} mm, 줄 윗면이 바퀴 테보다 {RO - R_P - ROPE_D / 2:.2f} mm 안쪽, 홈 날 {land:.1f} mm, 바퀴 테와 틀 옆판 사이 {rim_gap:.1f} mm(줄 {ROPE_D:g} 보다 좁음). "
                      f"바퀴 줄 가운데 지름 {2 * R_P:.1f} = 두 가닥 사이 거리"))
    # 9. 손 힘
    f3, f5 = forces(MU), forces(MU_BAD)
    rows.append(K.row("손잡이 힘이 작음(천천히 올릴 때, 마찰 0.3·0.5)", f5["F"] < 1.0 and f3["F"] < f3["W"],
                      f"매달린 무게 {weights()[0]:.1f} g, 통 {weights()[1]:.1f} g. 손잡이 힘 마찰 0.3 에서 {f3['F']:.3f} 뉴턴, 0.5 에서 {f5['F']:.3f} 뉴턴(마찰 없으면 {f3['ideal']:.3f}, 매달린 무게 {f3['W']:.3f} 뉴턴)"))
    # 10. 놓으면
    fl3, fl5 = fall(MU), fall(MU_BAD)
    one = f3["W"] * RHO1
    rows.append(K.row("손을 놓으면: 0.3 에서 내려가기 시작해 차츰 빨라지고 0.5 에서 멈춤(학생 글과 같음)", fl3 is not None and fl5 is None and f3["down"] < 0.3 * one,
                      f"거꾸로 돌리려는 돌림힘 대 굴대 마찰(뉴턴 mm): 0.3 에서 {f3['down']:.2f} 대 {f3['hold']:.2f}, 0.5 에서 {f5['down']:.2f} 대 {f5['hold']:.2f}. "
                      f"짐을 큰 통 하나에 매달면 {one:.2f} 이라 그 {f3['down'] / one:.2f}배. 0.3 에서 맨 위부터 맨 아래까지 고르게 빨라지며 {fl3[0]:.2f}초, 끝 빠르기 {fl3[1]:.0f} mm/초"
                      f"(통 관성 {drum_inertia():.1f} kg 제곱mm) — 「천천히」는 처음 잠깐뿐이라 학생 글은 「점점 빨라져요, 손잡이를 잡아 멈춰요」"))
    # 11. 헛돎
    Ts = f3["W"] / 2 * 0.9
    need11 = MU_BAD * f3["W"] * (K.SKEWER_D / 2) / R_P
    grip = Ts * (math.exp(0.25 * math.pi) - 1)
    rows.append(K.row("줄이 바퀴 위에서 미끄러지지 않고 바퀴가 같이 돎", grip >= 5 * need11,
                      f"바퀴 축 마찰(0.5)을 이기려면 두 가닥 힘 차 {need11:.4f} 뉴턴, 반 바퀴 감긴 줄이 버티는 힘 차 {grip:.3f} 뉴턴(줄과 바퀴 마찰 0.25)"))
    # 12. 손 10 뉴턴: 굴대 뿌리·손잡이 꼬치·받침 옆판·발 꼬치
    W = f3["W"]
    z_grip = TIP - FINGER_LEN / 2                                     # 쥐는 곳(Lz)
    M_pin = HAND_N * (z_grip - WEB_T) + W * ((A0 + B1) / 2 - WEB_T)
    Z_pin = math.pi * (2 * PIN_R) ** 3 / 32
    s_pin = M_pin / Z_pin
    Z_sk = math.pi * K.SKEWER_D ** 3 / 32
    s_hand = HAND_N * (z_grip - ZF) / Z_sk
    # 옆판: 발에서 굴대까지 외팔(층과 나란히 굽음) + 손 힘이 옆으로 떨어져 비트는 것
    web_h = FOOT_Y[1] - FOOT_Y[0] - 8.0
    # 굴대 뿌리 둘레(폭 = 지름 2 × WEB_R)에서 판을 가로질러 굽는 것(손 힘이 축 방향으로 떨어져 생김) + 발 쪽에서 판 면 안으로 굽는 것을 더함
    s_web = HAND_N * (z_grip - WEB_T) / (2 * WEB_R * WEB_T ** 2 / 6) + HAND_N * ZC / (WEB_T * web_h ** 2 / 6)
    # 발 꼬치: 손 10 뉴턴을 여섯 방향으로(+ 매달린 무게·통 무게를 아래로 같이)
    gp = Wp((0.0, AY + R_C, z_grip))
    Fs = [tuple(np.array(d) * HAND_N + np.array([0.0, -(W + f3["Wb"]), 0.0])) for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]
    worst_T = (0.0, None, "")
    for yy in (AY - R_C, AY + R_C):
        for zz in (ZC - R_C, ZC + R_C):
            T_ = peg_loads((gp[0], yy, zz), Fs)
            if T_[0] > worst_T[0]:
                worst_T = T_
    T_peg = worst_T[0]
    V_peg = math.hypot(HAND_N, W + f3["Wb"]) / len(PEGS) + HAND_N * abs(gp[0] - np.mean([x for x, _ in PEG_XY])) / (len(PEGS) * 15.0)
    s_peg = V_peg * (P_F / 2) / Z_sk
    T_real = T_peg * f3["F"] / HAND_N
    rows.append(K.row("손 10 뉴턴(어느 방향이든, 추 무게와 같이): 세워 뽑은 굴대 뿌리 층 사이 10 메가파스칼 아래, 손잡이·발 꼬치 굽힘 35 아래, 발 꼬치는 뽑는 힘만",
                      s_pin < SIG_LAYER / 1.1 and s_hand < SIG_SK / 1.1 and s_peg < SIG_SK / 1.1 and s_web < 15.0,
                      f"쥐는 곳(받침 바깥면에서 축 방향 {z_grip:.1f} mm)에 10 뉴턴: 굴대 뿌리(지름 {2 * PIN_R:g}, 뿌리는 속이 꽉 참, 꼬치 구멍은 끝 {TIP_HOLE:g} mm 에만) 굽힘 {M_pin:.0f} 뉴턴 mm, "
                      f"{s_pin:.1f} 메가파스칼(허용 {SIG_LAYER:g}). 손잡이 꼬치(판 밖 {TIP - ZF:.0f} mm) {s_hand:.1f}. 받침 옆판(두께 {WEB_T:g}, 눕혀 뽑아 층과 나란히 굽음) {s_web:.1f}(허용 15). "
                      f"발은 뒤판에 넓게({FOOT_X[1] - FOOT_X[0]:g} × {FOOT_Y[1] - FOOT_Y[0]:g} mm) 대여 굽힘은 발 모서리가 뒤판을 눌러 받고, 꼬치는 뽑히는 힘 많아야 {T_peg:.1f} 뉴턴"
                      f"({worst_T[2]} 모서리가 축). 실제로 돌릴 때 손 힘 {f3['F']:.2f} 뉴턴이면 {T_real:.2f} 뉴턴. 발 꼬치 옆 힘 {V_peg:.1f} 뉴턴이 발 두께 절반에 걸린다고 봐도 굽힘 {s_peg:.1f}"))
    # 13. 맨 위에서 억지로
    T_jam = HAND_N * R_C / (RHO1 - RHO2)
    cap_big = math.exp(0.25 * 2 * math.pi * (S_TURN + N_TURN))
    cap_small = math.exp(0.25 * 2 * math.pi * S_TURN)
    s_wsk = 2 * T_jam * (2 * PL_IN + PL_T) / 4 / Z_sk
    rows.append(K.row("맨 위에서 10 뉴턴으로 억지로 더 돌려도: 두 가닥 힘, 끈·매듭·바퀴 꼬치가 견딤", T_jam < 30.0 and s_wsk < SIG_SK / 1.1,
                      f"바퀴가 가운데 턱에 닿아 막히면 손 돌림힘 {HAND_N * R_C:.0f} 뉴턴 mm 를 두 가닥이 두 통 반지름 차 {RHO1 - RHO2:g} mm 로 받아 가닥마다 {T_jam:.0f} 뉴턴(두 가닥 합 {2 * T_jam:.0f}, 손 힘의 {2 * T_jam / HAND_N:.1f}배). "
                      f"지름 1.5 mm 면실 끈은 수십 뉴턴을 견뎌요. 매듭에는 감긴 줄 마찰(0.25)로 큰 통 쪽 {T_jam / cap_big:.1f}, 작은 통 쪽 {T_jam / cap_small:.1f} 뉴턴만 와요. "
                      f"바퀴가 턱을 밀어 올리는 힘과 줄이 통을 끌어내리는 힘이 맞서 굴대에는 손 힘만 걸려요. 바퀴 꼬치가 두 가닥 합을 받는다고 해도 굽힘 {s_wsk:.1f} 메가파스칼"))
    # 14. 손잡이·손가락
    dmin, wf = finger_scan()
    hx, hy = arm_xy()
    hole_r = _hole_r(barrel_local(), ZF - 1.0, (hx, hy))
    zmax = ZC + R_C + K.SKEWER_D / 2
    rows.append(K.row("손잡이: 손잡이 판에 8 mm 물림, 축에서 18 mm 이상, 꼬치는 뒤판 앞 60 mm 이내, 손가락(지름 16 원기둥, 꼬치 끝 15 mm) 둘레 12 mm 이상(36각)",
                      BITE >= 8 and R_C >= 18 and zmax <= 60 and dmin >= 12.0 * 1.1 - 0.05 and abs(hole_r - K.FIT_D / 2) < 0.06 and TIP - ZF <= 40,
                      f"손잡이 꼬치 {HAND_LEN} mm 중 {BITE:g} mm 가 구멍(지름 {2 * hole_r:.2f})에, 판 밖으로 {TIP - ZF:.0f} mm(외팔 40 이하), 축에서 {R_C:g} mm. 축이 뒤판 앞 {ZC:g} mm 라 손잡이는 뒤판 앞 "
                      f"{ZC - R_C - K.SKEWER_D / 2:.1f} ~ {zmax:.1f} mm 를 돌아요. 손가락 원기둥과 가장 가까운 것 {wf} {dmin:.1f} mm(뒤판·바닥판·받침·발 꼬치·굴대 끝 꼬치와 고리·도르래·줄)"))
    # 15. 기울기
    ang, tw, twh, wang, wv, npose, _ = tilt_scan()
    rows.append(K.row("통이 굴대 틈만큼 기울면서 앞뒤로 밀려도, 바퀴가 꼬치 틈만큼 기울면서 밀려도 닿지 않음", tw <= 0.01 and wv <= 0.01,
                      f"통: 굴대 틈 한쪽 {BORE_R - PIN_R:g} mm, 얹힌 길이 {ZF - FW - Z0:.1f} mm 라 {ang:.2f}도. 돋을이 받침에, 손잡이 판이 고리에 닿을 때까지 밀린 자세에서 그 테두리를 축으로 {ang:.2f}도 기울인 "
                      f"{npose}자세 — 받침·꼬치·고리와 겹침 {tw:.4f}{'(' + twh + ')' if twh else ''}. 바퀴: {wang:.1f}도 기울며 돋을 쪽으로 밀림 — 틀과 겹침 {wv:.4f}"))
    # 16. 축 방향 쌓기
    kr_ax, kr_rad = _knot_room()
    okz = abs(Z0 - WEB_T - GAP_T) < 1e-9 and RING_Z[0] - ZF >= 0.3 - 1e-9 and SK_A[2] - RING_Z[1] >= 4.0 and PIN_TIP < ZF - FW \
        and SK_P[1] <= -K.BOARD_T - 2.0 + 1e-9 and SK_P[2] > P_F + 2.0 and kr_ax >= KNOT_D + 1.0 and kr_rad >= 0.0 and SK_A[1] >= PIN_TIP - TIP_HOLE - 1e-9
    rows.append(K.row("축 방향 쌓기: 받침·통·고리, 꼬치가 고리 밖으로 나옴, 매듭 틈", okz,
                      f"받침 옆판 0~{WEB_T:g}, 통 {Z0:g}~{ZF:g}(돋을 {Z0:g}~{ZBF:g}, 작은 통 {A0:g}~{A1:g}, 큰 통 {B0:g}~{B1:g}, 손잡이 판 {B1:g}~{ZF:g}), 굴대 끝 {PIN_TIP:g}, 고리 {RING_Z[0]:g}~{RING_Z[1]:g}, "
                      f"굴대 끝 꼬치 {SK_A[1]:g}~{SK_A[2]:g}(고리 밖으로 {SK_A[2] - RING_Z[1]:.1f}). 작은 통 매듭 틈: 축 방향 {kr_ax:.1f} mm, 돋을 겉에서 {kr_rad + KNOT_D / 2:.1f} mm(매듭 {KNOT_D:g}). "
                      f"발 꼬치 {SK_P[1]:g}~{SK_P[2]:g}(발 {P_F:g} mm 앞으로 {SK_P[2] - P_F:g})"))
    # 17. 꼬치
    ok17 = all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and abs(SK_A[0] - (SK_A[2] - SK_A[1])) < 1e-9 and abs(SK_P[0] - (SK_P[2] - SK_P[1])) < 1e-9 \
        and SK_W >= 2 * PL_OUT + 2
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상", ok17,
                      f"손잡이 {HAND_LEN}, 굴대 끝 {SK_A[0]}(구멍 {TIP_HOLE:g} mm 에 꼭 끼움), 바퀴 {SK_W}(틀 바깥 폭 {2 * PL_OUT:g}), 발 {SK_P[0]} × {len(PEGS)}"))
    # 18. 구멍 치수
    hr = {"통 굴대 구멍": (_hole_r(barrel_local(), (A0 + A1) / 2, (0, 0)), BORE_R), "앞 벽 꼬치 구멍": (_hole_r(barrel_local(), ZF - 1.0, (0, 0)), FRONT_HOLE_R),
          "굴대 끝 꼬치 구멍": (_hole_r(bracket_local(), PIN_TIP - 1.0, (0, 0)), K.FIT_D / 2), "줄 구멍(작은 통)": (_hole_r(barrel_local(), ZBF + 0.5, (R_HS, 0)), HOLE_D / 2),
          "줄 구멍(큰 통)": (_hole_r(barrel_local(), (B1 + ZF) / 2, (R_HB, 0)), HOLE_D / 2)}
    _ps = K.D.man_slice(bracket_local(), (WEB_T + PIN_TIP - TIP_HOLE) / 2)
    _pp = [q for q in (list(_ps.geoms) if hasattr(_ps, 'geoms') else [_ps]) if q.contains(Point(0, 0))][0]
    pin_r = math.sqrt(Polygon(_pp.exterior).area / math.pi)
    root_solid = K.D.man_slice(bracket_local(), WEB_T + 1.0).contains(Point(0, 0))
    ok18 = all(abs(a - b) < 0.06 for a, b in hr.values()) and abs(pin_r - PIN_R) < 0.05 and root_solid
    rows.append(K.row("구멍·굴대 치수(부품을 잘라 잼)", ok18, ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items())
                      + f", 굴대 지름 {2 * pin_r:.2f}, 굴대 뿌리 속 {'꽉 참' if root_solid else '비었음'}"))
    # 발 꼬치 구멍(옆으로 눕힌 눈물 모양)이 실제로 꼬치 자리에 뚫렸는지: 발 가운데 높이에서 꼬치를 넣어 봄
    sk_in = sum(ovl(bracket_solid(), cyl(K.SKEWER_D / 2 - 0.05, 0.5, P_F - 0.5, x, y, 32)) for x, y in PEG_XY)
    rows.append(K.row("발 꼬치 구멍이 뒤판 구멍과 한 줄(꼬치를 넣어 봄)", sk_in < 0.01, f"꼬치(지름 {K.SKEWER_D - 0.1:g})와 발 겹침 {sk_in:.4f} 세제곱 mm"))
    # 19. 살 두께
    walls = {"통 돋을": K.min_wall(K.D.man_slice(barrel_local(), Z0 + 1.0)), "뒤 턱(줄 구멍)": K.min_wall(K.D.man_slice(barrel_local(), ZBF + 1.0)),
             "작은 통": K.min_wall(K.D.man_slice(barrel_local(), (A0 + A1) / 2)), "가운데 턱": K.min_wall(K.D.man_slice(barrel_local(), A1 + 1.0)),
             "큰 통": K.min_wall(K.D.man_slice(barrel_local(), (B0 + B1) / 2)), "손잡이 판(구멍들)": K.min_wall(K.D.man_slice(barrel_local(), B1 + 2.0)),
             "앞 벽": K.min_wall(K.D.man_slice(barrel_local(), ZF - 1.0)), "받침 옆판": K.min_wall(K.D.man_slice(bracket_local(), WEB_T / 2)),
             "굴대 끝": K.min_wall(K.D.man_slice(bracket_local(), PIN_TIP - 1.0)), "바퀴": K.min_wall(K.D.man_slice(wheel_local(), 0.0)),
             "틀 옆판": K.min_wall(plate2d()), "홈 날": land, "틀 옆벽·바닥": min(PL_HW - EW_IN, FLOOR_T), "옆판 두께": PL_T, "발 두께": P_F}
    walls = {k: v for k, v in walls.items() if v is not None}
    rows.append(K.row("살 두께 2 mm 이상", min(walls.values()) >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())))
    # 20. 출력
    rep, ok = [], True
    for p_ in PARTS:
        tm = K.to_mesh(p_["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > ARROW_DEP + 0.2)].sum())
        ok &= a < 40.0
        rep.append(f"{p_['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면)", ok,
                      "넓이(제곱 mm): " + ", ".join(rep) + f". 통의 손잡이 구멍 바닥(지름 {K.FIT_D:g} 다리 놓기)이 들어 있어요. 화살표 홈은 첫 층 위로 건너 뽑혀 빼고 셈"))
    wt = {p_["file"][4:-4]: _watertight(p_["make"]()) for p_ in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sz = []
    for p_ in PARTS:
        b = p_["make"]().bounding_box()
        sz.append((p_["file"][4:-4], max(b[3] - b[0], b[4] - b[1], b[5] - b[2]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z_) < 1e-6 for _, s, z_ in sz), ", ".join(f"{n_} {s:.0f}" for n_, s, _ in sz) + " mm"))
    # 21. 동전 칸
    coin_top = Y_FL + FLOOR_T + COIN_D
    rows.append(K.row("동전 칸: 100원 동전이 세워 들어가고 빠지지 않으며 줄 길을 막지 않음",
                      2 * EW_IN - COIN_D >= 1.0 and 2 * PL_IN - N_COIN * COIN_T >= 1.5 and -RO - coin_top >= 0.9 and Y_EW >= coin_top and -RO - coin_top < 2.0,
                      f"옆벽 사이 {2 * EW_IN:g} mm(동전 {COIN_D:g}), 옆판 사이 {2 * PL_IN:g} mm 에 동전 {N_COIN}개 두께 {N_COIN * COIN_T:.2f} mm. 동전 위끝과 바퀴 사이 {-RO - coin_top:.1f} mm 라 "
                      f"틀이 흔들려도 바퀴가 동전을 덮어 빠지지 않아요. 옆벽은 동전 위끝보다 {Y_EW - coin_top:.1f} mm 높아요"))
    # 22. 줄 길이
    L0 = path_len(rope_path(0.0))
    LN = path_len(rope_path(N_TURN))
    rows.append(K.row("끈 길이(매듭 여유 124 와 같이 50 mm 씩)", abs(L0 - LN) < 3.0 and rope_cut_cm() * 10 >= L0 + 2 * KNOT + 50,
                      f"매듭에서 매듭까지 맨 아래 {L0:.0f} mm, 맨 위 {LN:.0f} mm. 매듭 둘 {2 * KNOT:.0f} mm 와 감고 맞출 여유 100 mm 를 더해 {rope_cut_cm()} cm 를 잘라요. "
                      f"마지막 매듭(큰 통 쪽)은 큰 통에 {S_TURN:g}바퀴만 감긴 채 틀을 동전에 받쳐 놓고 당겨 짓기라 처음 높이가 동전 두께로 정해져요"))
    # 23. 도르래 자세
    yaws = [pulley_state(n)["yaw"] for n in NS]
    face = [90 - abs(y_) for y_ in yaws]
    tilt = []
    for n in (0.0, N_TURN):
        for a, c in strand_pts(n):
            v = c - a
            tilt.append(math.degrees(math.atan2(math.hypot(v[0], v[2]), -v[1])))
    seps = [abs(pulley_state(n)["tb"][2] - pulley_state(n)["ts"][2]) for n in NS]
    rows.append(K.row("도르래가 두 가닥 사이에 매달림: 앞에서 보아 비스듬한 각이 늘 같고, 가닥은 거의 곧게 아래로", max(tilt) < 3.0 and max(seps) - min(seps) < 1e-6,
                      f"두 가닥 축 방향 사이 {min(seps):.2f} mm 로 그대로(모델처럼 두 감긴 끝이 같은 쪽으로 옮겨 감), 바퀴가 앞면에서 돌아간 각 {min(face):.1f}도(모델 {M_YAW:g}도), 가닥이 수직에서 기운 각 최대 {max(tilt):.1f}도"))
    # 24. 앞으로 튀어나옴
    zs = [barrel_solid(b).bounding_box()[5] for b in BETAS[::2]] + [mm.bounding_box()[5] for n in NS for _, mm in moving_block(n)]
    rows.append(K.row("뒤판 앞 깊이: 손잡이 꼬치 60 mm 이내, 도르래는 바닥판(60 mm) 안", zmax <= 60.0 and max(mm.bounding_box()[5] for n in NS for _, mm in moving_block(n)) <= 58.0,
                      f"손잡이 꼬치 끝 {zmax:.1f}, 도르래 앞끝 {max(mm.bounding_box()[5] for n in NS for _, mm in moving_block(n)):.1f}, 통(손잡이 판 끝 혹) {max(zs[:12]):.1f} mm"))
    # 25. 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    badc = [t_ for t_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "MPa", "뉴턴") if any(t_ in x for x in texts)]
    cut_ok = all(f"{s['len']} mm {s['count']}개" in GUIDE["steps"][0] for s in SKEWERS) and GUIDE["steps"][0].count(" mm ") == len(SKEWERS)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 자르기 글이 꼬치 목록과 같음, 단계 5~9개", not badc and cut_ok and 5 <= len(GUIDE["steps"]) <= 9,
                      ("기호 없음" if not badc else f"있음: {badc}") + f", 자르기 글 {'일치' if cut_ok else '다름'}, 단계 {len(GUIDE['steps'])}개"))
    return rows


# ═════════════════ 그림 ═════════════════
def side_proj(m):
    """오른쪽에서 본 그림자: 가로 = 뒤판에서 앞으로(z), 세로 = 높이(y)"""
    return K.D.man_project(m.rotate((0, 90, 0)))


def front_proj(m):
    return K.D.man_project(m)


def _rope_front(f, n, sw=1.4):
    for a, c in strand_pts(n):
        f.polyline([(a[0], a[1]), (c[0], c[1])], "#8b5a2b", sw)
    f.polyline([(q[0], q[1]) for q in arc_pts(n)], "#8b5a2b", 1.0, "2 2")


def coils_front(n, p=P_NOM):
    """앞에서 본 감긴 줄 띠"""
    tb, ts = takeoffs(n, p)
    zb0, zb1 = tb[2] - p / 2, B1
    zs0, zs1 = A0, ts[2] + p / 2
    big = box(XD - zb1, AY - RHO1 - 0.75, XD - zb0, AY + RHO1 + 0.75)
    small = box(XD - zs1, AY - RHO2 - 0.75, XD - zs0, AY + RHO2 + 0.75)
    return big, small


def draw_assembly():
    C = K.D.C
    n = N_FIG
    b = beta_of(n)
    f = K.Fig(1120, 790)
    f.text(20, 28, f"{NO:03d} 중국식 윈들러스 — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 끈, 파란 이름 = 꼬치를 꽂는 구멍. 손잡이를 0.9바퀴 돌린 모습", "s", "start", px=True)
    f.at(240, 720, 3.2)
    xa, ya, xb, yb = f.board(cols=("F", "P"), rows=(1, 15))
    f.path(box(xa - 6, 0, xb + 6, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    f.path(front_proj(bracket_solid()), "#fde3c4", "#b45309", 1.0, 0.95)          # 받침은 연한 색(통과 겹쳐 보여서)
    for h, (x, y) in zip(PEGS, PEG_XY):
        f.skewer_end(x, y, h, dy=-8.0)
    blk = moving_block(n)
    f.printed(front_proj(blk[0][1]), 0.85)
    f.path(front_proj(blk[1][1]), "#fde68a", C["part_s"], 1.0, 0.9)
    _rope_front(f, n)
    f.printed(front_proj(barrel_solid(b)), 0.95)
    big, small = coils_front(n)
    for g_ in (big, small):
        f.path(g_, "#b07a45", "#5b3a1b", 0.6, 0.9)
    f.path(front_proj(hand_solid(b)), "#c8a165", "#6b4f2a", 0.8)
    f.path(front_proj(statics()[2][1]), "#dbe3ec", "#64748b", 0.8)
    st = pulley_state(n)
    c = Wp(st["c"])
    hy_ = handle_L(b)[1]
    (tb, tl), (ts, tr) = strand_pts(n)
    LX = 64.0
    f.label(XD - (A0 + A1) / 2, AY + R2 - 1, LX, 196, "작은 통(지름 15)", "start")
    f.label(XD - (B0 + B1) / 2 - 2, AY + R1 - 1, LX, 186, "큰 통(지름 30)", "start")
    f.label(XD - 3, AY + WEB_R - 3, LX, 176, "받침(옆판 + 굴대)", "start")
    f.label(FOOT_X[1] - 4, FOOT_Y[0] + 3, LX, 150, "받침 발(뒤판에 댐)", "start")
    f.label(XD - TIP + 3, hy_, -60, 185, "손잡이", "end")
    f.label(ts[0], ts[1] - 30, LX, 124, "작은 통 줄(앞으로 내려옴)", "start")
    f.label(tb[0], tb[1] - 40, LX, 112, "큰 통 줄(뒤로 내려옴)", "start")
    f.label(c[0] + 6, c[1] + 4, LX, c[1] + 8, "움직도르래 바퀴", "start")
    f.label(c[0] + 4, c[1] - 30, LX, c[1] - 30, f"틀 + 동전 {N_COIN}개", "start")
    y0_, y1_ = Wp(pulley_state(0.0)["c"])[1], Wp(pulley_state(N_TURN)["c"])[1]
    f.line(-40, y0_, -40, y1_, "dim", True, True)
    f.text(-38, (y0_ + y1_) / 2, f"{N_TURN:g}바퀴에 {N_TURN * LIFT:.0f} mm", "s", "start")
    # 오른쪽에서 본 모습
    f.text(700, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(720, 720, 3.4)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 62, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    f.path(side_proj(bracket_solid()), "#fde3c4", "#b45309", 1.0, 0.95)
    f.printed(side_proj(barrel_solid(b)), 0.9)
    f.printed(side_proj(blk[0][1]), 0.8)
    f.path(side_proj(blk[1][1]), "#fde68a", C["part_s"], 0.8, 0.9)
    for a, c2 in ((tb, tl), (ts, tr)):
        f.polyline([(a[2], a[1]), (c2[2], c2[1])], "#8b5a2b", 1.4)
    for x, y in PEG_XY:
        f.path(side_proj(cyl(K.SKEWER_D / 2, SK_P[1], SK_P[2], x, y, 16)), "#d9b47a", "#6b4f2a", 0.6)
    f.path(Point(ZC, AY).buffer(R_C, 64).exterior.buffer(0.3), "#94a3b8", "none", 0)
    f.text(ZC, AY + R_C + 3, "손잡이가 도는 길", "s")
    f.label(ZC - RHO1, AY - 40, 70, 100, "큰 통 줄(뒤쪽 가닥)", "start")
    f.label(ZC + RHO2, AY - 30, 70, 110, "작은 통 줄(앞쪽 가닥)", "start")
    f.label(2.0, FOOT_Y[0] + 4, 70, 128, "받침 발", "start")
    f.label(Wp(st["c"])[2] + 6, Wp(st["c"])[1] - 25, 70, Wp(st["c"])[1] - 25, "도르래 틀", "start")
    K.notes(f, 760, [f"● 손잡이가 위에 있을 때 내 쪽으로 오게 돌리면 큰 통이 줄을 감고 작은 통이 풀어요. 한 바퀴에 도르래가 {LIFT:.1f} mm 올라요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 중국식 윈들러스 조립 그림")


def draw_parts():
    C = K.D.C
    g = K.Fig(1120, 900)
    g.text(20, 28, f"{NO:03d} 중국식 윈들러스 — 뽑을 부품 4가지와 치수(mm)", "h", "start", px=True)
    # 통 옆모습(축을 가로로: 왼쪽 손잡이 판, 오른쪽 돋을)
    g.text(40, 70, "두 통 옆모습(왼쪽 손잡이 판, 오른쪽 받침 쪽)", "t", "start", px=True)
    g.at(400, 250, 4.6)
    pr = [(Z0, HUB_R), (ZBF, HUB_R), (ZBF, BF_R), (ZBF + BF_RIM, BF_R), (A0, R2), (A1, R2), (A1, MF_R), (A1 + MF_RIM, MF_R), (B0, R1), (B1, R1), (B1, FF_R), (ZF, FF_R)]
    prof = Polygon([(-z, r) for z, r in pr] + [(-z, -r) for z, r in reversed(pr)])
    g.printed(prof, 0.9)
    g.path(box(-(ZF - FW), -BORE_R, -Z0, BORE_R), "#ffffff", C["part_s"], 0.8, 1.0, "2 2")
    g.dimension(-A1, -R2 - 3, -A0, -R2 - 3, f"작은 통 {L2:g}", (0, 14))
    g.dimension(-B1, -R1 - 3, -B0, -R1 - 3, f"큰 통 {L1:g}", (0, 14))
    g.dimension(-ZF - 3, -R1, -ZF - 3, R1, f"큰 통 지름 {2 * R1:g}", (-50, 4))
    g.dimension(-(A0 + A1) / 2, -R2, -(A0 + A1) / 2, R2, "", (0, 0))
    g.text(-(A0 + A1) / 2 + 5, BF_R + 3, f"작은 통 지름 {2 * R2:g}", "s")
    g.dimension(-ZF, FF_R + 4, -Z0, FF_R + 4, f"길이 {ZF - Z0:g}", (0, -8))
    g.text(-(Z0 + ZBF) / 2, -FF_R - 10, "돋을", "s")
    g.text(-(ZBF + A0) / 2, -FF_R - 10, "뒤 턱", "s")
    g.text(-(A1 + B0) / 2, -FF_R - 10, "가운데 턱", "s")
    g.text(-(B1 + ZF) / 2, -FF_R - 10, "손잡이 판", "s")
    g.text(-(B0 + B1) / 2 - 2, -1.0, f"굴대 구멍 {2 * BORE_R:.1f}", "s")
    # 손잡이 판 바깥면
    g.text(590, 70, "손잡이 판 바깥면", "t", "start", px=True)
    g.at(660, 210, 3.4)
    hx, hy = arm_xy()
    face = slab2d().difference(Point(0, 0).buffer(FRONT_HOLE_R)).difference(K.fit_hole(hx, hy)).difference(Point(R_HB, 0).buffer(HOLE_D / 2))
    g.printed(face, 1.0)
    g.path(arrow2d(), "#ffffff", C["part_s"], 0.8)
    g.label(R_HB, -0.5, 40, 8, "큰 통 줄 구멍", "start")
    g.label(hx + 1.5, hy, 40, -18, "손잡이 구멍", "start")
    g.text(0, -FF_R - 10, "화살표 = 올리는 방향", "s")
    # 받침
    g.text(880, 70, "받침(앞모습·위모습)", "t", "start", px=True)
    g.at(985, 165, 2.4)
    bf = affinity.translate(front_proj(bracket_solid()), -(FOOT_X[0] + FOOT_X[1]) / 2, -AY)
    g.printed(bf, 1.0)
    for x, y in PEG_XY:
        g.path(Point(x - (FOOT_X[0] + FOOT_X[1]) / 2, y - AY).buffer(K.FIT_D / 2), "#ffffff", C["part_s"], 0.8)
    g.dimension(FOOT_X[0] - (FOOT_X[0] + FOOT_X[1]) / 2, FOOT_Y[0] - AY - 4, FOOT_X[1] - (FOOT_X[0] + FOOT_X[1]) / 2, FOOT_Y[0] - AY - 4, f"발 {FOOT_X[1] - FOOT_X[0]:g}", (0, 12))
    g.at(985, 288, 1.6)
    bt = affinity.translate(K.D.man_project(bracket_solid().rotate((90, 0, 0))), -(FOOT_X[0] + FOOT_X[1]) / 2, 0.0)
    g.printed(bt, 1.0)
    g.text(0, -ZC - 14, f"굴대 지름 {2 * PIN_R:g}, 길이 {PIN_TIP - WEB_T:g}(위모습)", "s")
    # 바퀴 단면
    g.text(40, 430, "움직도르래 바퀴(옆 단면)", "t", "start", px=True)
    g.at(150, 580, 4.0)
    notch = lambda sg: Polygon([(-GW / 2 - (RO - RB) - 0.01, sg * (RO + 0.01)), (-GW / 2, sg * RB), (GW / 2, sg * RB), (GW / 2 + (RO - RB) + 0.01, sg * (RO + 0.01))])
    sec = box(-W_W / 2, -RO, W_W / 2, RO).difference(notch(1)).difference(notch(-1))
    g.printed(sec, 1.0)
    g.path(box(-W_W / 2 - 1, -K.TURN_D / 2, W_W / 2 + 1, K.TURN_D / 2), "#ffffff", C["part_s"], 0.8)
    g.path(Point(0, -R_P).buffer(ROPE_D / 2), "#8b5a2b", "none", 0)
    g.dimension(W_W / 2 + 3, -RO, W_W / 2 + 3, RO, f"지름 {2 * RO:.1f}", (30, 4))
    g.text(0, -RO - 7, f"폭 {W_W:g}, 홈 깊이 {GRV:g}", "s")
    # 틀
    g.text(330, 430, "움직도르래 틀(앞모습, 바퀴 자리 점선)", "t", "start", px=True)
    g.at(470, 560, 3.6)
    g.printed(plate2d(), 1.0)
    g.path(Point(0, 0).buffer(RO), "none", C["part_s"], 0.8, 1.0, "3 2")
    g.path(Point(0, Y_FL + FLOOR_T + COIN_D / 2).buffer(COIN_D / 2), "#cbd5e1", "#475569", 0.8)
    g.dimension(-PL_HW, Y_FL - 3, PL_HW, Y_FL - 3, f"{2 * PL_HW:g}", (0, 14))
    g.dimension(PL_HW + 3, Y_FL, PL_HW + 3, BOSS_R, f"{BOSS_R - Y_FL:.0f}", (16, 4))
    g.text(0, Y_FL + FLOOR_T + COIN_D / 2 - 1, "동전 칸", "s")
    g.text(680, 430, "틀 옆모습", "t", "start", px=True)
    g.at(740, 560, 3.6)
    for z0 in (-PL_OUT, PL_IN):
        g.printed(box(z0, Y_FL, z0 + PL_T, 0), 1.0)
    g.printed(box(-PL_OUT, Y_FL, PL_OUT, Y_FL + FLOOR_T), 1.0)
    g.path(box(-W_W / 2, -RO, W_W / 2, RO), "none", C["part_s"], 0.8, 1.0, "3 2")
    g.path(box(-N_COIN * COIN_T / 2, Y_FL + FLOOR_T, N_COIN * COIN_T / 2, Y_FL + FLOOR_T + COIN_D), "#cbd5e1", "#475569", 0.8)
    g.dimension(-PL_IN, Y_FL - 3, PL_IN, Y_FL - 3, f"안쪽 {2 * PL_IN:g}", (0, 14))
    y0 = 810
    lines = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): " + ", ".join(f"{s['len']} mm {s['count']}개" for s in SKEWERS) + f"   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 — 굴대 끝 꼬치",
             f"끈: 지름 1.5 mm 면실 {rope_cut_cm()} cm 1줄.   추: 100원 동전 {N_COIN}개(집에 있는 것).   뽑을 부품: 두 통 1, 받침 1, 움직도르래 바퀴 1, 움직도르래 틀 1"]
    K.notes(g, y0, lines)
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 중국식 윈들러스 부품 그림")


STEP_COLS, STEP_ROWS = ("F", "P"), (1, 15)


def _clip(g):
    """순서 그림 칸의 구멍판 안으로 자름(틀 아래 끝이 칸 밖으로 나가지 않게)"""
    i0, i1 = K.COLS.index(STEP_COLS[0]), K.COLS.index(STEP_COLS[1])
    xa, xb = K.X0 + K.PITCH * i0 - 7, K.X0 + K.PITCH * i1 + 7
    ya, yb = K.Y0 + K.PITCH * (STEP_ROWS[0] - 1) - 7, K.Y0 + K.PITCH * (STEP_ROWS[1] - 1) + 7
    return g.intersection(box(xa, ya, xb, yb))


def draw_steps():
    n = 0.0
    b = beta_of(n)
    br = _clip(front_proj(bracket_solid()))
    bar = _clip(front_proj(barrel_solid(b)))
    blk = moving_block(n)
    blk2 = [_clip(front_proj(blk[0][1])), _clip(front_proj(blk[1][1]))]
    (tb, tl), (ts, tr) = strand_pts(n)
    arc = arc_pts(n)
    big, small = coils_front(n)
    rope_s = _clip(unary_union([small, LineString([ts[:2], tr[:2]]).buffer(0.8)]))
    rope_all = _clip(unary_union([rope_s, big, LineString([tb[:2], tl[:2]]).buffer(0.8), LineString([(q[0], q[1]) for q in arc]).buffer(0.8)]))
    hand = _clip(front_proj(hand_solid(b)))
    DROP = -60.0                                    # 3·4 단계: 통을 손에 들고 있는 모습(굴대에서 내려 그림)
    bar_h = affinity.translate(bar, 0, DROP)
    rope_h = _clip(affinity.translate(unary_union([small, LineString([(ts[0], ts[1]), (ts[0], ts[1] - 45)]).buffer(0.8)]), 0, DROP))
    T = GUIDE["steps"]
    cx_ = XD - (A0 + B1) / 2
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[br], sk=list(PEGS)),
        dict(cap=T[2], new=[bar_h], old=[br], sk_old=list(PEGS), text=[(XD - (A0 + A1) / 2, AY + DROP - 28, "통을 손에 들고")]),
        dict(cap=T[3], new=[rope_h], old=[br, bar_h], sk_old=list(PEGS), text=[(XD - ZF - 2, AY + DROP - 30, "줄은 통 앞으로 내려오게")]),
        dict(cap=T[4], new=[bar], old=[br, rope_s], sk_old=list(PEGS), arrows=[(XD - ZF - 25, AY - 26, XD - ZF + 5, AY - 26)]),
        dict(cap=T[5], new=blk2, old=[br, bar, rope_s], sk_old=list(PEGS)),
        dict(cap=T[6], new=[rope_all], old=[br, bar] + blk2, sk_old=list(PEGS)),
        dict(cap=T[7], new=[hand], old=[br, bar, rope_all] + blk2, sk_old=list(PEGS)),
        dict(cap=T[8], old=[br, bar, rope_all, hand] + blk2, sk_old=list(PEGS),
             arrows=[(cx_ - 30, Wp(pulley_state(n)["c"])[1], cx_ - 30, Wp(pulley_state(n)["c"])[1] + 24)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 중국식 윈들러스 — 만드는 순서", steps, cols=STEP_COLS, rows=STEP_ROWS, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    st = {nm: m for nm, m in statics()}
    n = 0.0
    b = beta_of(n)
    blk = {nm: m for nm, m in moving_block(n)}
    path = rope_path(n)
    k_tr = min(range(len(path)), key=lambda i: np.linalg.norm(np.subtract(path[i], Wp(pulley_state(n)["tr"]))))
    coins = [dict(kind="buy", label="100원 동전(추)", solid=place_block(c, n)) for c in coins_local()]
    return dict(
        turn=0,
        view=dict(az=-28, el=14, zoom=1.0),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="print", file="129-bracket.stl", solid=st["받침"])]
                 + [dict(kind="skewer", len=SK_P[0], at=h, solid=st[f"{h} 꼬치"]) for h in PEGS]),
            dict(text=T[2], add=[dict(kind="print", file="129-barrel.stl", solid=barrel_solid(b)),
                                  dict(kind="buy", label=f"끈(지름 1.5 mm 면실) {rope_cut_cm()} cm", solid=tube(path[:3]))]),
            dict(text=T[3], add=[dict(kind="buy", label="끈: 작은 통에 감기", solid=tube(path[2:k_tr + 1]))]),
            dict(text=T[4], add=[dict(kind="skewer", len=SK_A[0], at="굴대 끝", solid=st["굴대 끝 꼬치"]), dict(kind="ring", t=2, solid=st["굴대 끝 고리"])]),
            dict(text=T[5], add=[dict(kind="print", file="129-block.stl", solid=blk["도르래 틀"]), dict(kind="print", file="129-sheave.stl", solid=blk["도르래 바퀴"]),
                                  dict(kind="skewer", len=SK_W, at="바퀴", solid=blk["바퀴 꼬치"])] + coins),
            dict(text=T[6], add=[dict(kind="buy", label="끈: 큰 통에 감고 매기", solid=tube(path[k_tr:]))],
                 extra=[dict(kind="buy", label="100원 동전(틀 밑 받침용)", n=1)]),
            dict(text=T[7], add=[dict(kind="skewer", len=HAND_LEN, at="손잡이", solid=hand_solid(b))]),
            dict(text=T[8], add=[]),
        ])
