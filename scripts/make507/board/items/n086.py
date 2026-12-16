# 086 회전으로 펌프 작동(캠과 갈고리 걸쇠)(구멍판 방식) — 헐거운 큰 바퀴 · 갈고리 걸쇠 · 캠 · 멈춤 턱 · 동전 바구니
# 3D 모델 src/mm507/models/m086.ts, 설계표 docs/mm507-sheets/086.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 펌프 대 대신 매단 동전 바구니의 끈이 큰 바퀴 홈에 감겨 묶여 있고, 바퀴는 축 꼬치 위에서 헐겁게 돌아요.
#   같은 꼬치에 끼운 캠(손잡이와 한 몸)이 늘 시계 방향으로 돌며, 바퀴에 달린 갈고리 걸쇠의 코를 밀어 바퀴를 끌고 가요.
#   바퀴가 돌면 끈이 감겨 바구니가 올라가요. 걸쇠 꼬리가 고정 멈춤 턱(L8 꼬치)에 닿으면 걸쇠가 들려 코가 캠 끝을 넘어 풀리고,
#   바구니 무게로 바퀴가 되돌아가 바구니는 바닥판에 내려앉고 바퀴는 멈춤 꼬치(L11)에 멈춰요. 캠이 한 바퀴 돌 때마다 되풀이해요.
# 출력으로 바꾼 곳:
#   · 걸쇠는 제 무게(앞쪽 무게 혹)로 다시 걸리는 자세로 돌아와요(모델은 돌아오는 힘을 그리지 않음).
#   · 걸쇠 축은 걸쇠에 꼭 끼운 25 mm 꼬치(바퀴 구멍에서 돎), 바퀴 뒤 얇은 고리로 빠지지 않게 해요.
#   · 무대 틀(기둥·들보)은 뒤판이 대신하고, 바퀴 자리는 L12 로 올렸어요(바구니가 오르내릴 높이).
#   · 걸쇠 꼬리는 축 반대쪽이 아니라 갈고리 너머로 늘인 막대 끝이에요. 멈춤 턱(L8)이 꼬리를 들 때 바퀴를 덜 막아 마찰 0.5 에서도 잠기지 않아요.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

import core as K

NO = 86
NAME = "회전으로 펌프 작동(캠과 갈고리 걸쇠)"
MODEL = "m086"

DEG = math.pi / 180

# ── 3D 모델 값(m086.ts) ──
M_WHEEL = (0.25 * 50, 1.85 * 50)     # (12.5, 92.5) 바퀴 축
M_ROPE_R = 0.51 * 50                 # 25.5 줄 반지름
M_DRAG = 115.0                       # 모델에서 바퀴가 끌려가는 각
M_TIE = 150.0                        # 줄 묶는 자리(바퀴 각)

# ── 구멍판 위 자리 ──
WHEEL_H = "L12"                      # 바퀴 + 캠(같은 꼬치)
REST_H = "L11"                       # 바퀴가 되돌아 멈추는 꼬치(바퀴 뒤 턱이 닿음)
STOP_H = "L8"                        # 걸쇠 꼬리가 닿는 멈춤 턱
O = K.hole(WHEEL_H)                  # (10, 130)
REST = K.hole(REST_H)                # (10, 120)
STOP = K.hole(STOP_H)                # (40, 150)
REST_L = (REST[0] - O[0], REST[1] - O[1])     # 축 기준 (0, −10)
STOP_L = (STOP[0] - O[0], STOP[1] - O[1])     # 축 기준 (30, 20)

# ── 캠·걸쇠 모양(바퀴 쉬는 자세, 축 기준 좌표) ──
RPV, APV = 22.0, 177.0               # 걸쇠 축: 바퀴 축에서 22 mm(모델 0.44 × 50), 177°(모델과 같음) — 다 그리고 PHI0 만큼 돌림
RT = 14.0                            # 캠 끝 반지름
CLR = 1.6                            # 캠 끝과 걸쇠 막대 사이 틈
HW = 2.0                             # 걸쇠 막대 반폭(앞쪽)
NOSE_R = 2.2                         # 걸쇠 코(둥근 끝) 반지름
ENG = 2.0                            # 코가 캠 끝 원 안으로 들어간 깊이(걸림 깊이)
AN = 128.0                           # 코 자리 각(돌리기 전)
BETA = 4.0                           # 캠 미는 면을 걸쇠 축 쪽에서 안쪽으로 기울인 각(밀 때 코가 안으로 당겨짐)
CAM_HUB = 7.0
R_ROOT = 7.5
W_ARC = 10.0                         # 캠 끝 둥근 테 각
W_BACK = 80.0                        # 캠 뒤 비탈 각(거꾸로 돌리면 걸쇠를 타 넘음)
RHO_C = 1.2                          # 캠 모서리 둥글림
ARM_X = 38.0                         # 걸쇠 막대가 꺾이는 곳: 막대 줄이 바퀴 축에 가장 가까운 곳에서 갈고리 너머로
TAIL_G, TAIL_L = 0.0, 4.0            # 꼬리 끝(막대에서 꺾은 각, 길이) — 곧게
RELIEF = 8.0
LUMP_R, LUMP_AL, LUMP_OUT = 5.0, 8.0, -0.5    # 무게 혹: 반지름, 막대를 따라 자리, 막대 바깥으로 내민 양
PHI0 = -50.0                         # 위 모양을 통째로 돌린 각(무게 혹이 걸쇠 축 오른쪽에 오게)
CH_R = 4.8                           # 걸쇠 허브 반지름
LUG_D, LUG_R = 10.0, 2.0             # 걸쇠 뒤 돌기(바퀴 긴 구멍 속): 축에서 10 mm, 반지름 2
PSI_MAX = 22.0                       # 걸쇠가 들릴 수 있는 각(긴 구멍 끝)

# ── 바퀴 ──
R_O = 30.0                           # 테 바깥 반지름
R_B = 27.5                           # 홈 바닥 반지름(홈 깊이 2.5)
GW = 1.2
ROPE_D = 1.5
RC = R_B - GW / 2 + (ROPE_D / 2) * math.sqrt(2)   # 27.96 줄 가운데 반지름(V 홈)
HUB_R = 6.5                          # 뒤 돋을(뒤판에 닿아 고리 대신) 반지름
LUG_A1 = -90.0 - math.degrees(math.asin((K.SKEWER_OK[1] / 2) / 10.0))    # 되돌아 멈추는 턱의 면(−105.1°)
LUG_A0 = LUG_A1 - 40.0
LUG_RO = 14.5
WIN = (9.0, 13.0, 50.0)              # 바퀴살 창: 반지름 9~13, 각 50°
TIE_A = M_TIE                        # 줄 묶는 구멍 각(모델과 같음)
TIE_D = 2.6

# ── 앞뒤(z) ──
Z_HUB = (0.0, 12.0)                  # 바퀴 뒤 돋을
Z_WH = (12.0, 23.0)                  # 바퀴 판
Z_ROPE = (Z_WH[0] + Z_WH[1]) / 2     # 17.5 줄·바구니 가운데
Z_RLUG = (1.0, 12.0)                 # 되돌아 멈추는 턱
Z_CB = (23.5, 27.5)                  # 걸쇠 판
Z_CBOSS0 = 20.5                      # 걸쇠 허브가 바퀴 앞 오목한 자리로 들어간 뒤끝
Z_CLUG0 = 19.5                       # 걸쇠 뒤 돌기 뒤끝(바퀴 긴 구멍 속)
Z_CAM = (23.5, 30.5)                 # 캠(걸쇠와 같은 높이)
Z_PL = (30.5, 38.5)                  # 캠 앞판(손잡이 구멍) — 걸쇠 앞면과 3 mm 띄움(걸쇠가 꼬치 틈만큼 기울어도 안 닿게)
HANDLE_R = 20.0
HB_R = 4.8
HANDLE_LEN = 25

# ── 꼬치(길이, 앞끝 z) ──
SK_AX = (50, 44.0)                   # L12: 바퀴 돋을 0~12, 판 12~23, 캠 23.5~38.5, 고리 38.5~40.5
SK_REST = (15, 9.0)                  # L11
SK_STOP = (35, 29.0)                 # L8: 걸쇠 판 23.5~27.5 까지 닿음
SK_PIN = (25, 27.5)                  # 걸쇠 꼬치: 2.5~27.5(걸쇠에 꼭 낌, 바퀴 구멍에서 돎, 뒤 고리 10~12) — 손잡이와 같은 25 mm
Z_PIN_RING = 10.0

# ── 바구니(100원 동전 통, 458 두레박과 같은 모양) ──
B_BOT, B_RIM = -31.5, -11.5
B_RO_TOP, B_RO_BOT = 15.0, 14.5
B_WALL, B_FLOOR = 2.0, 2.0
BAR_Z = 2.0
B_HUB_R = 4.2
EYE_R = 1.5
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_COIN = 3
SLACK = 2 * COIN_T                   # 바구니가 바닥판에 앉았을 때 끈의 느슨함(동전 2개 두께 3.5 mm — 동전 2개를 받쳐 매고 빼면 돼요)
Y_E0 = K.BASE_TOP - B_BOT            # 바구니가 바닥판에 앉았을 때 끈 구멍 높이(39.5)
BUCKET_X = O[0] - RC

G_ACC = 9.81e-3
RHO_PLA = 1.24e-3
RHO_BAMBOO = 0.7e-3
FILL = 0.55
MUS = (0.3, 0.5)
TH0 = -60.0                          # 흉내 시작 캠 각(캠이 걸쇠에서 떨어져 있을 때)


# ═════════════════ 도우미 ═════════════════
def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def rotp(p, c, deg):
    x, y = p[0] - c[0], p[1] - c[1]
    ca, sa = math.cos(deg * DEG), math.sin(deg * DEG)
    return (c[0] + x * ca - y * sa, c[1] + x * sa + y * ca)


def unit(v):
    n = math.hypot(*v)
    return (v[0] / n, v[1] / n)


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def sector(r0, r1, d0, d1, c=(0.0, 0.0), n=32):
    ds = np.linspace(d0, d1, n)
    return Polygon([pol(r1, d, c) for d in ds] + [pol(r0, d, c) for d in ds[::-1]])


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def rot_about(m, c, deg):
    return m.translate((-c[0], -c[1], 0.0)).rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


def vol(m):
    return float(m.volume())


def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048·063 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _sh(g):
    """축 기준 → 조립 좌표"""
    return affinity.translate(g, *O)


# ═════════════════ 캠·걸쇠 모양(축 기준, 바퀴 쉬는 자세) ═════════════════
@lru_cache(None)
def mech():
    P = pol(RPV, APV)
    d_line = RT + CLR + HW
    aQ = APV - math.degrees(math.acos(d_line / RPV))
    Q = pol(d_line, aQ)
    u = unit((Q[0] - P[0], Q[1] - P[1]))
    N = pol(RT - ENG, AN)
    t = (N[0] - P[0]) * u[0] + (N[1] - P[1]) * u[1]
    Kp = (P[0] + u[0] * t, P[1] + u[1] * t)
    NV = unit((N[0] - P[0], N[1] - P[1]))
    n0 = rotp(NV, (0, 0), -BETA)          # 미는 면의 법선(캠 → 코)
    m = rotp(n0, (0, 0), 90)              # 면 방향(바깥쪽)
    F = (N[0] - NOSE_R * n0[0], N[1] - NOSE_R * n0[1])

    def on_face(r):
        b = F[0] * m[0] + F[1] * m[1]
        c = F[0] ** 2 + F[1] ** 2 - r * r
        s = -b + math.sqrt(b * b - c)
        return (F[0] + s * m[0], F[1] + s * m[1])
    tip, root = on_face(RT), on_face(R_ROOT)
    a_tip = math.degrees(math.atan2(tip[1], tip[0]))
    a_root = math.degrees(math.atan2(root[1], root[0]))
    pts = [root, tip] + [pol(RT, a_tip + W_ARC * i / 8) for i in range(1, 9)]
    a0 = a_tip + W_ARC
    pts += [pol(RT - (RT - CAM_HUB) * i / 30, a0 + W_BACK * i / 30) for i in range(1, 31)]
    a_b = a0 + W_BACK
    pts += [pol(CAM_HUB, a_b + (a_root + 360 - a_b) * i / 40) for i in range(1, 41)]
    cam = Polygon(pts).buffer(0).buffer(-RHO_C, join_style=1).buffer(RHO_C, join_style=1)
    cam = cam.union(circ(CAM_HUB, n=96))
    # 걸쇠: 꼬리 — 축 — 막대 — 팔꿈치(무게 혹) — 갈고리 — 코
    Bk = (Q[0] + u[0] * ARM_X, Q[1] + u[1] * ARM_X)        # 꺾이는 곳
    ut = rotp(u, (0, 0), TAIL_G)
    T = (Bk[0] + ut[0] * TAIL_L, Bk[1] + ut[1] * TAIL_L)    # 꼬리 끝(멈춤 턱에 닿는 쪽)
    bar = unary_union([LineString([P, Bk]).buffer(HW, cap_style=1), LineString([Bk, T]).buffer(HW, cap_style=1)])
    hub = circ(CH_R, P)
    nose = circ(NOSE_R, N)
    fl = F
    mr = rotp(m, (0, 0), -RELIEF)
    fr = (N[0] + NOSE_R * n0[0], N[1] + NOSE_R * n0[1])
    claw = Polygon([fl, (fl[0] + mr[0] * 12, fl[1] + mr[1] * 12), (fr[0] + m[0] * 12, fr[1] + m[1] * 12), fr]).buffer(0)
    claw = claw.intersection(circ(d_line + HW + 0.01, n=128))
    nout = unit(Q)                                           # 막대 바깥쪽(바퀴 축 반대)
    Lc = (Q[0] + u[0] * LUMP_AL + nout[0] * (HW + LUMP_R + LUMP_OUT), Q[1] + u[1] * LUMP_AL + nout[1] * (HW + LUMP_R + LUMP_OUT))
    lump = circ(LUMP_R, Lc) if LUMP_R > 0 else Point(*P).buffer(0.01)
    Kx = Kp
    catch = unary_union([bar, hub, nose, claw, lump]).buffer(0)
    lug = (P[0] + u[0] * LUG_D, P[1] + u[1] * LUG_D)
    R = lambda q: rotp(q, (0, 0), PHI0)     # noqa: E731
    g = dict(cam=affinity.rotate(cam, PHI0, origin=(0, 0)), catch=affinity.rotate(catch, PHI0, origin=(0, 0)),
             P=R(P), N=R(N), T=R(T), Kx=R(Kx), Lc=R(Lc), tip=R(tip), lug=R(lug), u=R(u))
    return g


def P_L():
    return mech()["P"]


def P_abs():
    return (O[0] + P_L()[0], O[1] + P_L()[1])


# ═════════════════ 바퀴 ═════════════════
def slot_2d(extra=0.4):
    G = mech()
    c = extra / LUG_D / DEG
    ps = np.linspace(c, PSI_MAX - c, 24)
    pts = [rotp(G["lug"], G["P"], s) for s in ps]
    return unary_union([LineString(pts).buffer(LUG_R + extra, 32)])


def windows_2d():
    return unary_union([sector(WIN[0], WIN[1], (LUG_A0 + LUG_A1) / 2 + 72 * k - WIN[2] / 2, (LUG_A0 + LUG_A1) / 2 + 72 * k + WIN[2] / 2) for k in range(1, 5)])


def tie_c():
    return pol(R_B - 1.0, TIE_A)


@lru_cache(None)
def wheel_local():
    """바퀴(축 기준, 조립 z). 판 12~23 에 V 홈, 뒤 돋을 0~12, 되돌아 멈추는 턱"""
    G = mech()
    zm = (Z_WH[1] - Z_WH[0]) / 2
    run = R_O - R_B
    z0 = Z_WH[0]
    m = rev([(0, z0), (R_O, z0), (R_O, z0 + zm - GW / 2 - run), (R_B, z0 + zm - GW / 2), (R_B, z0 + zm + GW / 2),
             (R_O, z0 + zm + GW / 2 + run), (R_O, Z_WH[1]), (0, Z_WH[1])])
    m = m + _cyl(HUB_R, Z_HUB[0], Z_WH[0] + 0.5, n=64)
    m = m + K.prism(sector(HUB_R - 0.5, LUG_RO, LUG_A0, LUG_A1).buffer(0), Z_RLUG[0], Z_WH[0] + 0.5)
    P = G["P"]
    holes = [K.prism(K.turn_hole(), Z_HUB[0] - 1, Z_WH[1] + 1), K.prism(windows_2d(), Z_WH[0] - 1, Z_WH[1] + 1),
             K.prism(K.turn_hole(*P), Z_WH[0] - 1, Z_WH[1] + 1), K.prism(slot_2d(), Z_WH[0] - 1, Z_WH[1] + 1),
             K.prism(circ(TIE_D / 2, tie_c(), 32), Z_WH[0] - 1, Z_WH[1] + 1)]
    # 걸쇠 허브가 들어가는 오목한 자리(앞에서 2.5 mm) + 55° 비탈 천장(앞면을 바닥에 두고 뽑을 때 받침 없이)
    rb = CH_R + 0.4
    holes.append(_cyl(rb, Z_CBOSS0 - 0.4, Z_WH[1] + 1, *P, 64))
    r_t = K.TURN_D / 2 - 0.6                      # 끝이 꼬치 구멍 안에서 끝나게(겹치는 면 없이)
    hc = (rb - r_t) * math.tan(55 * DEG)
    holes.append(mf.Manifold.cylinder(hc + 0.3, r_t, rb + 0.3 / math.tan(55 * DEG), 60).rotate((0, 0, 1.7)).translate((P[0], P[1], Z_CBOSS0 - 0.4 - hc)))
    holes.append(K.prism(back_pocket_2d(), Z_WH[0] - 1, Z_POCKET))
    for h in holes:
        m = m - h
    return m


POCKET_R = (15.5, 24.5)                # 바퀴 뒤 오목한 고리(가볍게 — 되돌아 멈출 때 충격을 줄여요)
Z_POCKET = 20.0                        # 판 12~20 을 파고 앞 3 mm 를 남겨요


@lru_cache(None)
def back_pocket_2d():
    G = mech()
    ring = circ(POCKET_R[1], (0, 0), 160).difference(circ(POCKET_R[0], (0, 0), 160))
    keep = unary_union([circ(CH_R + 0.4 + 2.2, G["P"], 64), slot_2d().buffer(2.2), circ(TIE_D / 2 + 2.2, tie_c(), 32)])
    return ring.difference(keep).buffer(-0.01).buffer(0.01)


def wheel_asm():
    return wheel_local().translate((O[0], O[1], 0.0))


def wheel_solid(a):
    """a = 바퀴가 시계 방향으로 돈 각(도)"""
    return rot_about(wheel_asm(), O, -a)


def wheel_print():
    return _place(wheel_local().rotate((180.0, 0.0, 0.0)))


@lru_cache(None)
def wheel_plan():
    return K.D.man_plan(wheel_local())


# ═════════════════ 걸쇠 ═════════════════
@lru_cache(None)
def catch_local():
    G = mech()
    P = G["P"]
    body = G["catch"].difference(K.fit_hole(*P)).buffer(0)
    m = K.prism(body, *Z_CB)
    m = m + K.prism(circ(CH_R, P).difference(K.fit_hole(*P)), Z_CBOSS0, Z_CB[0] + 0.5)
    m = m + _cyl(LUG_R, Z_CLUG0, Z_CB[0] + 0.5, *G["lug"], 32)
    return m


def catch_solid(a, s):
    """s = 걸쇠가 바퀴에 대해 반시계로 들린 각"""
    return rot_about(rot_about(catch_local(), P_L(), s).translate((O[0], O[1], 0.0)), O, -a)


def catch_print():
    return _place(catch_local().rotate((180.0, 0.0, 0.0)))


def pin_solid(a, s):
    P = rotp(P_abs(), O, -a)
    return _sk(P[0], P[1], SK_PIN[1] - SK_PIN[0], SK_PIN[1])


def pin_ring(a):
    P = rotp(P_abs(), O, -a)
    return _ring(P[0], P[1], Z_PIN_RING)


@lru_cache(None)
def catch_com():
    """걸쇠 입체의 무게 중심(축 기준 평면 좌표)과 부피"""
    tm = K.to_mesh(catch_local())
    c = tm.center_mass
    return (float(c[0]), float(c[1])), float(tm.volume)


# ═════════════════ 캠 + 손잡이 ═════════════════
def handle_xy0():
    a = math.degrees(math.atan2(mech()["tip"][1], mech()["tip"][0])) + 180.0
    return pol(HANDLE_R, a)


def plate_2d():
    H = handle_xy0()
    return unary_union([mech()["cam"], circ(CAM_HUB + 1.0, n=96), K.stadium((0, 0), H, 2 * HB_R), circ(HB_R, H)]).buffer(0)


@lru_cache(None)
def cam_local():
    H = handle_xy0()
    m = K.prism(mech()["cam"], Z_CAM[0], Z_PL[0] + 0.5) + K.prism(plate_2d(), *Z_PL)
    m = m - K.prism(K.turn_hole(), Z_CAM[0] - 1, Z_PL[1] + 1) - K.prism(K.fit_hole(*H), Z_PL[0] - 1, Z_PL[1] + 1)
    return m


def cam_solid(th):
    """th = 캠이 시계 방향으로 돈 각"""
    return rot_about(cam_local().translate((O[0], O[1], 0.0)), O, -th)


def handle_solid(th):
    H = rotp(handle_xy0(), (0, 0), -th)
    return _sk(O[0] + H[0], O[1] + H[1], Z_PL[0], Z_PL[0] + HANDLE_LEN)


def cam_print():
    return _place(cam_local().rotate((180.0, 0.0, 0.0)))


# ═════════════════ 바구니·동전·끈 ═════════════════
def teardrop(cx, cy, r):
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def prism_xz(g, y0, y1):
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


@lru_cache(None)
def bucket_print():
    """입이 위, 바닥이 z = 0(458 두레박과 같은 모양). 통 위 ㅠ 손잡이 가로 막대 가운데에 끈 구멍"""
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)], 96)
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)], 96)
    pz = -B_BOT
    legs = unary_union([box(sg * (B_RO_TOP - B_WALL), top - 0.4, sg * B_RO_TOP, pz - B_HUB_R + 0.4) for sg in (-1, 1)])
    bar2d = unary_union([legs, box(-B_RO_TOP, pz - B_HUB_R, B_RO_TOP, pz + 1.0), Point(0, pz).buffer(B_HUB_R, 64)])
    bar2d = bar2d.difference(teardrop(0, pz, EYE_R))
    return (outer - cav) + prism_xz(bar2d, -BAR_Z, BAR_Z)


def lift_of(a):
    return max(0.0, RC * a * DEG - SLACK)


def eye_y(a):
    return Y_E0 + lift_of(a)


def bucket_solid(a):
    return bucket_print().translate((0, 0, B_BOT)).rotate((-90, 0, 0)).translate((BUCKET_X, eye_y(a), Z_ROPE))


def coins_solid(a):
    y0 = eye_y(a) + B_BOT + B_FLOOR + 0.02
    out = None
    for i in range(N_COIN):
        c = _cyl(COIN_D / 2, 0, COIN_T - 0.02, n=64).rotate((-90, 0, 0)).translate((BUCKET_X, y0 + i * COIN_T, Z_ROPE))
        out = c if out is None else out + c
    return out


def bucket_front(a):
    e = eye_y(a)
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    legs = [box(sg * (B_RO_TOP - B_WALL), B_RIM, sg * B_RO_TOP, -B_HUB_R) for sg in (-1, 1)]
    bar = unary_union([box(-B_RO_TOP, -B_HUB_R, B_RO_TOP, 1.0), Point(0, 0).buffer(B_HUB_R, 48)])
    g = unary_union([barrel, bar] + legs).difference(Point(0, 0).buffer(EYE_R, 24))
    return affinity.translate(g, BUCKET_X, e)


def coins_front(a):
    y0 = eye_y(a) + B_BOT + B_FLOOR
    return unary_union([box(BUCKET_X - COIN_D / 2, y0 + i * COIN_T + 0.05, BUCKET_X + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(N_COIN)])


def rope_pts(a, n=40):
    """바퀴 묶는 구멍 → 홈을 따라 반시계로 180° 까지 → 곧게 아래로 바구니 끈 구멍(조립 좌표, 앞모습)"""
    t0 = TIE_A - a
    pts = [pol(R_B - 1.0, t0, O)]
    for i in range(n + 1):
        pts.append(pol(RC, t0 + (180.0 - t0) * i / n, O))
    e = eye_y(a)
    slack = SLACK - min(SLACK, RC * a * DEG)
    pts.append((BUCKET_X - slack * 0.0, e + 1.0))
    return pts


def rope_len():
    """끈 길이: 묶는 구멍에서 홈을 따라 감긴 길이 + 바퀴 아래 곧은 길이(바구니가 바닥판에 앉은 때) + 느슨함"""
    arc = RC * (180.0 - TIE_A) * DEG
    return arc + (O[1] - Y_E0) + SLACK


def rope_tube(a):
    pts = rope_pts(a)
    out = None
    for p, q in zip(pts, pts[1:]):
        L = math.dist(p, q)
        if L < 1e-6:
            continue
        c = mf.Manifold.cylinder(L, ROPE_D / 2, ROPE_D / 2, 12)
        ang = math.degrees(math.atan2(q[1] - p[1], q[0] - p[0]))
        c = c.rotate((0, 90, 0)).rotate((0, 0, ang)).translate((p[0], p[1], Z_ROPE))
        out = c if out is None else out + c
    return out


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="086-wheel.stl", label="큰 바퀴(V 홈 · 되돌아 멈추는 턱 · 걸쇠 구멍)", count=1, make=wheel_print,
         pose="앞면(평평한 넓은 면)을 바닥에 놓고 가운데 돋을과 턱이 위로 서게 뽑아요(받침 없음)"),
    dict(file="086-catch.stl", label="갈고리 걸쇠(무게 혹 · 꼬리 · 뒤 돌기)", count=1, make=catch_print,
         pose="앞면을 바닥에 놓고 허브와 뒤 돌기가 위로 서게 뽑아요"),
    dict(file="086-cam.stl", label="캠 + 손잡이 판(한 몸)", count=1, make=cam_print,
         pose="앞판(손잡이 구멍이 있는 판)을 바닥에 놓고 캠이 위로 서게 뽑아요"),
    dict(file="086-bucket.stl", label="동전 바구니(펌프 대 대신 매다는 추, ㅠ 손잡이)", count=1, make=bucket_print,
         pose="입이 위로 가게 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_AX[0], count=1, use="바퀴·캠 축(둘이 따로 돌아요)", at=[WHEEL_H]),
    dict(len=SK_STOP[0], count=1, use="멈춤 턱(걸쇠 꼬리가 닿아 걸쇠가 풀려요)", at=[STOP_H]),
    dict(len=HANDLE_LEN, count=2, use="손잡이(캠 앞판 구멍에 꽂아요) 1개, 걸쇠 축(걸쇠에 꼭 끼우고 바퀴 구멍에서 돌아요) 1개", at=[]),
    dict(len=SK_REST[0], count=1, use="되돌아 멈추는 꼬치(바퀴 턱이 닿아요)", at=[REST_H]),
]
RINGS = {2: 2}       # L12 캠 앞, 걸쇠 축 바퀴 뒤
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "20 cm 1줄"),
       ("100원 동전(추)", f"{N_COIN}개")]


# ═════════════════ 움직임 흉내(평면, 축 기준) ═════════════════
class Sim:
    """캠 각 th(시계 방향)를 조금씩 돌리며 바퀴 각 a(시계 방향)·걸쇠 각 s(바퀴에 대해 반시계, 들림)를 실제 윤곽으로 구함.
    단계: 쉼 → 캠이 코를 밀어 끎(멈춤 턱이 꼬리를 들면 그 자세로) → 힘으로 보아 버틸 수 없으면 풀림 → 되돌아감(바구니 무게) → 쉼"""

    def __init__(self, mu=0.3, cam_off=(0.0, 0.0), stop_off=(0.0, 0.0), masses=None, pin_off=(0.0, 0.0)):
        G = mech()
        if pin_off != (0.0, 0.0):          # 걸쇠 축이 바퀴 구멍 안에서 옮겨 앉음(걸쇠 전체가 함께)
            G = dict(G, catch=affinity.translate(G["catch"], *pin_off),
                     **{k: (G[k][0] + pin_off[0], G[k][1] + pin_off[1]) for k in ("P", "N", "T", "Kx", "Lc", "lug")})
        self.G = G
        self.P = G["P"]
        self.cat = G["catch"]
        self.pin_off = pin_off
        self.cam = affinity.translate(G["cam"], *cam_off)
        self.cam_off = cam_off
        self.S = (STOP_L[0] + stop_off[0], STOP_L[1] + stop_off[1])
        self.stop = circ(K.SKEWER_D / 2, self.S)
        self.mu = mu
        ms = masses or _masses()
        self.m_b, self.m_c, self.m_w, self.m_pin = ms["bucket"] + ms["coins"], ms["catch"], ms["wheel"], ms["pin"] + ms["ring"]
        self.com = (catch_com()[0][0] + pin_off[0], catch_com()[0][1] + pin_off[1])
        self.r_pin = self.r_ax = K.SKEWER_D / 2
        self.bad = []
        self.events = []
        self.c_on = False
        self._cam_cache = {}

    def cw(self, a, s):
        return affinity.rotate(affinity.rotate(self.cat, s, origin=self.P), -a, origin=(0, 0))

    def camw(self, th):
        k = round(th, 6)
        if k not in self._cam_cache:
            if len(self._cam_cache) > 300:
                self._cam_cache.clear()
            self._cam_cache[k] = affinity.rotate(self.cam, -th, origin=self.cam_off)
        return self._cam_cache[k]

    def ptw(self, q, a, s):
        return rotp(rotp(q, self.P, s), (0, 0), -a)

    def ploc(self, qw, a, s):
        return rotp(rotp(qw, (0, 0), a), self.P, -s)

    @staticmethod
    def _over(A, B):
        return A.intersects(B) and A.intersection(B).area > 1e-6

    def psi_stop(self, a):
        """멈춤 턱이 꼬리를 들어 올린 걸쇠 각. 꼬리가 턱에 한 번 얹힌 뒤(c_on)에는 턱이 꼬리 아래에 남아 있으니,
        들리지 않은 자세에서 꼬리가 턱을 지나쳐 보이더라도(실제로는 뚫고 지나갈 수 없음) 턱과 겹치는 각의 위 끝까지 들린 것으로 봐요"""
        if not self._over(self.cw(a, 0.0), self.stop):
            if not self.c_on:
                return 0.0
            grid = [k * 0.5 for k in range(1, int(PSI_MAX / 0.5) + 1)]
            ov = [g for g in grid if self._over(self.cw(a, g), self.stop)]
            if not ov:
                return 0.0
            if ov[-1] >= PSI_MAX - 1e-9:
                return None
            lo, hi = ov[-1], ov[-1] + 0.5
            for _ in range(25):
                m = (lo + hi) / 2
                if self._over(self.cw(a, m), self.stop):
                    lo = m
                else:
                    hi = m
            return hi
        lo, hi = 0.0, PSI_MAX
        if self._over(self.cw(a, hi), self.stop):
            return None
        for _ in range(30):
            m = (lo + hi) / 2
            if self._over(self.cw(a, m), self.stop):
                lo = m
            else:
                hi = m
        return hi

    def psi_cam(self, a, th, lo=0.0):
        cm = self.camw(th)
        if not self._over(self.cw(a, lo), cm):
            return lo
        hi = PSI_MAX
        if self._over(self.cw(a, hi), cm):
            return None
        for _ in range(30):
            m = (lo + hi) / 2
            if self._over(self.cw(a, m), cm):
                lo = m
            else:
                hi = m
        return hi

    def T_L(self, a):
        return self.m_b * G_ACC * RC if RC * a * DEG > SLACK else 0.0

    def grad_V(self, a, s, h=0.01):
        def yc(a_, s_):
            return self.ptw(self.com, a_, s_)[1]
        dya = (yc(a + h, s) - yc(a - h, s)) / (2 * h * DEG)
        dys = (yc(a, s + h) - yc(a, s - h)) / (2 * h * DEG)
        return self.T_L(a) + self.m_c * G_ACC * dya, self.m_c * G_ACC * dys

    def jac(self, ql, a, s, h=0.01):
        pa = np.subtract(self.ptw(ql, a + h, s), self.ptw(ql, a - h, s)) / (2 * h * DEG)
        ps = np.subtract(self.ptw(ql, a, s + h), self.ptw(ql, a, s - h)) / (2 * h * DEG)
        return pa, ps

    def contact(self, a, s, th):
        A, B = self.cw(a, s), self.camw(th)
        pa, pb = nearest_points(A, B)
        n = np.array([pa.x - pb.x, pa.y - pb.y])
        L = float(np.linalg.norm(n))
        if L < 1e-9:
            return None
        return (pa.x, pa.y), n / L, L

    def holds(self, a, s, th, at_inner):
        """캠이 코를 누르는 힘 f·마찰 tau 로 바퀴와 걸쇠가 멈춰 버틸 수 있는가(버티면 끌려감, 못 버티면 미끄러져 풀림).
        바퀴 축·걸쇠 축 마찰 포함. 반환: (버팀, 정보)"""
        mu = self.mu
        c = self.contact(a, s + 0.05, th)
        if c is None:
            return True, {}
        cw_, n, _ = c
        ql = self.ploc(cw_, a, s)
        Ja, Js = self.jac(ql, a, s)
        t = np.array([-n[1], n[0]])
        an, at_, bn, bt = Ja @ n, Ja @ t, Js @ n, Js @ t
        ga, gs = self.grad_V(a, s)
        Wa = (self.m_w + self.m_b + self.m_c + self.m_pin) * G_ACC
        wc = (self.m_c + self.m_pin) * G_ACC
        ra, rp = mu * self.r_ax, mu * self.r_pin
        rows = [(-1, 0, 0), (-mu, 1, 0), (-mu, -1, 0), (-an - ra, -at_, ra * Wa - ga), (an - ra, at_, ra * Wa + ga), (1, 0, 1e4)]
        if at_inner:
            rows.append((0, 0, 1))
        else:
            rows.append((-bn - rp, -bt, rp * wc - gs))
        rows.append((bn - rp, bt, rp * wc + gs))
        for i in range(len(rows)):
            for j in range(i + 1, len(rows)):
                a1, b1, c1 = rows[i]
                a2, b2, c2 = rows[j]
                det = a1 * b2 - a2 * b1
                if abs(det) < 1e-12:
                    continue
                f = (c1 * b2 - c2 * b1) / det
                tau = (a1 * c2 - a2 * c1) / det
                if all(r[0] * f + r[1] * tau <= r[2] + 1e-9 for r in rows):
                    return True, dict(n=n, c=cw_)
        return False, dict(n=n, c=cw_)

    def _forces(self, a, s, th, a0, s0, th0, mu):
        """끄는 중 한 걸음: 캠이 코를 미는 힘 f1, 멈춤 턱이 꼬리를 미는 힘 f2(닿을 때), 손잡이에 드는 돌림힘(시계 +).
        마찰 방향은 실제로 미끄러지는 방향의 반대. 바퀴 축·걸쇠 축 마찰 포함"""
        c1 = self.contact(a, s, th - 0.02)
        if c1 is None:
            return None
        p1, n1, _ = c1
        ql1 = self.ploc(p1, a, s)
        v1 = np.subtract(self.ptw(ql1, a, s), self.ptw(ql1, a0, s0))
        vc = np.subtract(rotp(p1, self.cam_off, -(th - th0)), p1)
        sl = v1 - vc
        tg = sl - (sl @ n1) * n1
        F1 = n1 - (mu * tg / np.linalg.norm(tg) if np.linalg.norm(tg) > 1e-9 else 0.0)
        J1a, J1s = self.jac(ql1, a, s)
        ga, gs = self.grad_V(a, s)
        Wa = (self.m_w + self.m_b + self.m_c + self.m_pin) * G_ACC
        wc = (self.m_c + self.m_pin) * G_ACC
        fa = ga + mu * self.r_ax * Wa * np.sign(a - a0)
        if s > 1e-6:
            A_, B_ = nearest_points(self.cw(a, s + 0.05), self.stop)
            p2 = (A_.x, A_.y)
            n2 = np.array([A_.x - B_.x, A_.y - B_.y])
            n2 = n2 / np.linalg.norm(n2)
            ql2 = self.ploc(p2, a, s)
            v2 = np.subtract(self.ptw(ql2, a, s), self.ptw(ql2, a0, s0))
            tg2 = v2 - (v2 @ n2) * n2
            F2 = n2 - (mu * tg2 / np.linalg.norm(tg2) if np.linalg.norm(tg2) > 1e-9 else 0.0)
            J2a, J2s = self.jac(ql2, a, s)
            fs = gs + mu * self.r_pin * wc * np.sign(s - s0)
            M = np.array([[J1a @ F1, J2a @ F2], [J1s @ F1, J2s @ F2]])
            det = float(np.linalg.det(M))
            if abs(det) < 1e-9:
                return None
            f1, f2 = np.linalg.solve(M, np.array([fa, fs]))
            if f2 < 0:                       # 꼬리가 멈춤 턱에서 떨어짐(걸쇠가 스스로 들림) → 캠만 밂
                f1, f2 = fa / (J1a @ F1), 0.0
        else:
            den = J1a @ F1
            if abs(den) < 1e-9:
                return None
            f1, f2, det = fa / den, 0.0, float(den)
        Fv = f1 * F1
        r = np.subtract(p1, self.cam_off)
        T = -(r[0] * Fv[1] - r[1] * Fv[0]) + mu * self.r_ax * abs(f1) * float(np.linalg.norm(F1))
        return float(f1), float(f2), float(T), det

    def drive(self, a, s, th, a0, s0, th0):
        r = self._forces(a, s, th, a0, s0, th0, self.mu)
        r0 = self._forces(a, s, th, a0, s0, th0, 0.0)
        if r is None or r0 is None:
            return None
        return dict(a=a, s=s, f1=r[0], f2=r[1], T=r[2], T0=r0[2], lock=(r[3] * r0[3] <= 0), args=(a, s, th, a0, s0, th0))

    def lock_mu(self, args, lo=0.5, hi=1.2):
        """이 끄는 걸음이 스스로 잠기기 시작하는 마찰 계수(힘 평형의 행렬식 부호가 마찰 없을 때와 달라지는 곳). hi 까지 안 잠기면 hi"""
        r0 = self._forces(*args, 0.0)
        if r0 is None:
            return lo

        def locked(mu):
            r = self._forces(*args, mu)
            return r is None or r[3] * r0[3] <= 0
        mu = lo
        while mu < hi - 1e-9:
            if locked(mu + 0.05):
                a_, b_ = mu, mu + 0.05
                while b_ - a_ > 0.01:
                    c_ = (a_ + b_) / 2
                    if locked(c_):
                        b_ = c_
                    else:
                        a_ = c_
                return a_
            mu += 0.05
        return hi

    def run(self, th0, th1, dth=0.5):
        a, s, th = 0.0, 0.0, th0
        phase = "rest"
        rec = []
        ev = self.events
        nose_d = 0.0
        press = []
        stop_a = None
        while th < th1 - 1e-9:
            th_new = th + dth
            if phase == "rest":
                if self._over(self.cw(a, s), self.camw(th_new)):
                    lo, hi = th, th_new
                    for _ in range(25):
                        m = (lo + hi) / 2
                        if self._over(self.cw(a, s), self.camw(m)):
                            hi = m
                        else:
                            lo = m
                    c = self.contact(a, s, lo - 0.05)
                    Nw = self.ptw(self.G["N"], a, s)
                    dN = math.dist(c[0], Nw) if c else 99.0
                    ev.append(("engage", lo, dN))
                    if dN > NOSE_R + 0.3:
                        self.bad.append(("캠이 코가 아닌 곳에 닿음", round(lo, 1)))
                    phase = "drag"
                    stop_a = None
                    th_new = lo
                th = th_new
            elif phase == "drag":
                cm = self.camw(th_new)

                def free(a_):
                    s_ = self.psi_stop(a_)
                    if s_ is None:
                        return None
                    return not self._over(self.cw(a_, s_), cm)
                if free(a):
                    ev.append(("release_geo", th_new, a, s))
                    phase = "return"
                    th = th_new
                    continue
                lo, hi = a, a + 3 * dth + 1.0
                if not free(hi):
                    self.bad.append(("끌다가 막힘", round(th_new, 1), round(a, 1)))
                    break
                for _ in range(25):
                    m = (lo + hi) / 2
                    if free(m):
                        hi = m
                    else:
                        lo = m
                a_old, s_old = a, s
                a = hi
                s = self.psi_stop(a)
                if s > 1e-6:
                    self.c_on = True
                if s > 1e-6 and stop_a is None:
                    stop_a = a
                    ev.append(("stop", th_new, a))
                th = th_new
                c = self.contact(a, s, th - 0.02)
                if c is not None:
                    Nw = self.ptw(self.G["N"], a, s)
                    nose_d = max(nose_d, math.dist(c[0], Nw))
                    d = self.drive(a, s, th, a_old, s_old, th - dth)
                    if d is not None:
                        press.append(d)
                        if s > 1e-6 and d["f1"] <= 0 and not d["lock"]:
                            ev.append(("release", th, a, s))      # 캠이 더 밀 수 없음 = 코가 캠 끝을 넘음
                            phase = "return"
                            continue
                ok, _ = self.holds(a, s, th, at_inner=(s < 1e-6))
                if not ok:
                    ev.append(("release", th, a, s))
                    phase = "return"
            elif phase == "return":
                a_new = a - 0.25
                if a_new <= 0:
                    a, s = 0.0, 0.0
                    self.c_on = False
                    ps = self.psi_cam(0.0, th)
                    if ps is None or ps > 1e-6:
                        self.bad.append(("쉬는 자리에서 캠과 겹침", round(th, 1)))
                    ev.append(("land", th))
                    phase = "rest"
                    rec.append(dict(th=th, a=a, s=s, ph="land"))
                    continue
                pl = self.psi_stop(a_new) or 0.0
                pc = self.psi_cam(a_new, th, pl)
                if pc is None:
                    self.bad.append(("되돌아가다 막힘", round(th, 1), round(a_new, 1)))
                    break
                if pc > pl + 1e-4:
                    ok, _ = self.holds(a_new, pc, th, at_inner=False)
                    if ok:
                        self.bad.append(("되돌아가다 걸림", round(th, 1), round(a_new, 1)))
                        break
                a, s = a_new, pc
            rec.append(dict(th=th, a=a, s=s, ph=phase))
        self.nose_d = nose_d
        self.press = press
        return rec


@lru_cache(None)
def _masses():
    tm_w = K.to_mesh(wheel_local())
    m = dict(wheel=float(tm_w.volume) * RHO_PLA * FILL, catch=catch_com()[1] * RHO_PLA * FILL,
             cam=vol(cam_local()) * RHO_PLA * FILL, bucket=vol(bucket_print()) * RHO_PLA * FILL,
             coins=N_COIN * COIN_G, pin=math.pi * (K.SKEWER_D / 2) ** 2 * SK_PIN[0] * RHO_BAMBOO,
             ring=vol(_ring(0, 0, 0)) * RHO_PLA)
    m["I_w"] = float(tm_w.moment_inertia[2, 2]) * RHO_PLA * FILL     # g·mm²(무게 중심 둘레 ≈ 축 둘레)
    return m


@lru_cache(None)
def sim(mu=0.3, cam_off=(0.0, 0.0), stop_off=(0.0, 0.0), dth=0.5, turns=2, pin_off=(0.0, 0.0)):
    s = Sim(mu, cam_off, stop_off, pin_off=pin_off)
    rec = s.run(TH0, TH0 + 360.0 * turns + 100.0, dth)
    return s, rec


def rest_state():
    return dict(th=TH0, a=0.0, s=0.0)


def high_state():
    s, rec = sim()
    i = max(range(len(rec)), key=lambda k: rec[k]["a"])
    return rec[i]


# ═════════════════ 자리(입체) ═════════════════
def board_m():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (WHEEL_H, REST_H, STOP_H):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    s = []
    s.append(("L12 꼬치", _sk(*O, -K.BOARD_T, SK_AX[1])))
    s.append(("L12 고리", _ring(*O, Z_PL[1])))
    s.append(("L11 꼬치", _sk(*REST, -K.BOARD_T, SK_REST[1])))
    s.append(("L8 꼬치", _sk(*STOP, -K.BOARD_T, SK_STOP[1])))
    s.append(("뒤판", board_m()))
    s.append(("바닥판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))))
    return s


def movers(r):
    a, s, th = r["a"], r["s"], r["th"]
    return [("바퀴", wheel_solid(a)), ("걸쇠", catch_solid(a, s)), ("걸쇠 꼬치", pin_solid(a, s)), ("걸쇠 고리", pin_ring(a)),
            ("캠", cam_solid(th)), ("손잡이", handle_solid(th)), ("바구니", bucket_solid(a)), ("동전", coins_solid(a))]


SAME = {frozenset(("걸쇠", "걸쇠 꼬치")), frozenset(("걸쇠 꼬치", "걸쇠 고리")), frozenset(("캠", "손잡이")), frozenset(("바구니", "동전"))}


def overlaps(states):
    st = statics()
    worst, bad, n = 0.0, [], 0
    for r in states:
        mv = movers(r)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                if frozenset((mv[i][0], mv[j][0])) in SAME:
                    continue
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(캠 {r['th']:.0f}°, 바퀴 {r['a']:.1f}°) {v:.2f}")
            for sn, sm in st:
                if mv[i][0] == "바구니" and sn == "바닥판":
                    pass
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}(캠 {r['th']:.0f}°, 바퀴 {r['a']:.1f}°) {v:.2f}")
    return bad, worst, n


def sample_states():
    """한 주기: 쉼, 끄는 중 10°마다, 멈춤 턱에 닿을 때, 풀리기 직전, 되돌아가는 중, 내려앉은 때"""
    s, rec = sim()
    out = [rest_state()]
    last_a = -99.0
    for r in rec:
        if r["ph"] == "drag" and r["a"] - last_a >= 10.0:
            out.append(r)
            last_a = r["a"]
    hi = max(rec, key=lambda r: r["a"])
    out.append(hi)
    ret = [r for r in rec if r["ph"] == "return"]
    out += ret[::40]
    out += [r for r in rec if r["ph"] == "land"][:1]
    # 쉬는 동안 캠이 한 바퀴 도는 모습
    rest = [r for r in rec if r["ph"] == "rest"]
    out += rest[::60]
    return out


# ═════════════════ 안내 글 ═════════════════
PRINCIPLE = ("손잡이로 캠을 늘 시계 방향으로 돌려요. 캠은 둥근 판에 한쪽만 튀어나온 혹이 달린 부품이에요. "
             "큰 바퀴는 같은 꼬치 위에서 캠과 따로 헐겁게 돌고, 바퀴 앞에는 갈고리 걸쇠(코가 굽은 걸이)가 달려 있어요. "
             "캠 혹이 걸쇠 코를 밀면 바퀴가 끌려 돌고, 홈에 묶인 끈이 감겨 동전 바구니가 올라가요. "
             "바구니는 펌프(우물물을 퍼 올리는 기계)의 펌프 막대 대신 매단 추예요. 책의 기계는 이 끈으로 펌프 막대를 끌어올렸다 놓아요. "
             "바퀴가 약 {stop:.0f}° 돌면 걸쇠 꼬리가 멈춤 턱(L8 꼬치)에 닿아 걸쇠가 들리고, 약 {rel:.0f}° 에서 코가 캠 끝을 넘어 풀려요. "
             "그러면 바구니 무게로 바퀴가 되돌아가 바구니가 바닥판에 내려앉고, 바퀴 뒤 턱이 L11 꼬치에 닿아 멈춰요. "
             "걸쇠는 제 무게로 다시 걸리는 자세로 돌아와, 캠이 한 바퀴 돌 때마다 바구니가 약 {lift:.0f} mm 올라갔다 떨어져요.")
GUIDE = dict(
    principle=PRINCIPLE.format(stop=110, rel=115, lift=53),
    steps=[
        "꼬치를 표대로 잘라요. 50·35·15 mm 를 1개씩, 25 mm 를 2개 잘라요. 자른 끝은 사포로 다듬어요. 끈은 20 cm 로 잘라요.",
        "L12 구멍에 50 mm 꼬치를 뒤에서 꼭 끼워 앞으로 44 mm 나오게 하고, L11 구멍에 15 mm 꼬치를 끼워 앞으로 9 mm 나오게 해요.",
        "25 mm 꼬치 1개를 걸쇠 허브 구멍에 앞에서 꼭 끼워 앞면과 같게 해요. 걸쇠 꼬치를 바퀴 앞의 오목한 자리 가운데 구멍에 넣고, 뒤 돌기는 긴 구멍에 넣어요. "
        "바퀴 뒤로 나온 꼬치에 얇은 고리 1개를 끼워 바퀴 뒷면에 붙여요. 걸쇠가 손가락으로 가볍게 들렸다 제 무게로 내려와야 해요.",
        "끈 한쪽 끝을 바퀴 홈 바닥의 작은 구멍(묶는 구멍)에 앞에서 뒤로 꿰어, 바퀴 뒤에서 큰 매듭을 두 번 지어요.",
        "바퀴를 돋을이 뒤판 쪽으로 가게 L12 꼬치에 끼워 뒤판까지 밀어요. 바퀴 뒤 턱이 L11 꼬치 왼쪽에 닿게 바퀴를 돌려 두면 걸쇠 무게 혹이 오른쪽 위에 와요.",
        "L8 구멍에 35 mm 꼬치를 꽂아요. 앞으로 29 mm 나와요(멈춤 턱).",
        "남은 25 mm 꼬치를 캠 앞판의 손잡이 구멍에 앞에서 꽂아 뒤끝을 판 뒷면과 같게 해요. 캠 혹이 뒤로 가게 캠을 L12 꼬치에 끼우고 앞에 얇은 고리 1개를 끼워요. "
        "고리는 캠과 0.5 mm 띄워요. 고리로 캠을 꽉 누르면 캠이 바퀴를 문질러 끌고 가요.",
        f"바퀴 뒤 턱이 L11 꼬치에 닿은 채로, 바닥판 위 바퀴 왼쪽 아래에 100원 동전 2개를 겹쳐 놓고 그 위에 바구니를 얹어요. 끈을 바퀴 홈 왼쪽으로 내려 바구니 끈 구멍에 꿰고 팽팽하게 매요. "
        f"바구니 밑 동전 2개를 빼서 바구니에 눕혀 넣고 1개를 더 넣어요(모두 {N_COIN}개). 바구니가 바닥판에 앉으면 끈이 동전 2개 두께(약 3.5 mm)만큼 느슨해져요.",
        "손잡이를 시계 방향으로 천천히 돌려요. 바구니가 올라갔다 툭 떨어지기를 되풀이해요.",
    ],
    ask=["캠이 한 바퀴 돌 때 바구니는 몇 번, 얼마나 올라가요? 멈춤 턱(L8)을 빼면 어떻게 될까요?",
         "걸쇠의 무게 혹을 테이프로 반대쪽에 붙이면 걸쇠가 다시 걸릴까요? 왜 그럴까요?",
         "끈을 동전 2개 두께만큼 느슨하게 매는 까닭은 무엇일까요? 끈이 짧아 바구니가 바닥판에 못 앉으면 떨어질 때 어디가 세게 부딪힐까요?",
         "손잡이를 거꾸로 돌리면 어떻게 되나요? 캠 뒤 비탈이 하는 일을 살펴봐요."],
    simplify=[],
    note="바퀴와 캠은 앞면을 바닥에 놓고, 걸쇠도 앞면을 바닥에 놓고, 바구니는 입을 위로 뽑아요. 채움 20% 이상, 벽 3겹으로 해요. "
         "걸쇠가 꼬치와 함께 바퀴 구멍에서 가볍게 돌아야 제 무게로 다시 걸려요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)
SIMPLIFY = [
    "모델의 틀(기둥·들보·A자 받침)과 펌프 대·나무 받침은 만들지 않았어요. 뒤판이 틀을 대신하고, 펌프 대 무게는 100원 동전 {nc}개를 담은 바구니가 대신해요. 바구니는 나무 받침 대신 바닥판에 내려앉아요.",
    "바퀴 축을 모델 자리(뒤판 위 {my:.0f} mm 높이)보다 위인 L12(130 mm)로 올렸어요. 끈을 감아 바구니가 {lift:.0f} mm 올라갈 높이가 필요하기 때문이에요. 바퀴 줄 반지름은 {rc:.0f} mm(모델 {mr:.1f} mm)예요.",
    "모델에는 걸쇠를 다시 걸리게 하는 힘이 그려져 있지 않아요. 여기서는 걸쇠 앞쪽에 무게 혹을 붙여, 바퀴가 쉬는 자세로 돌아오면 걸쇠가 제 무게로 안쪽(걸리는 자세)으로 돌아와요. 그래서 걸쇠 전체를 모델보다 {phi:.0f}° 돌려 달았어요.",
    "모델의 멈춤 턱 모서리(바퀴 위) 대신 바퀴 아래 L8 꼬치가 멈춤 턱이에요. 모델은 걸쇠 꼬리가 걸쇠 축 반대쪽으로 뻗어 있는데, 그렇게 하면 멈춤 턱이 꼬리를 들어 올리는 동안 바퀴를 세게 막아 "
    "마찰이 크면 손잡이가 잠겨요(힘 계산). 그래서 걸쇠 막대를 갈고리 너머로 길게 늘여 그 끝을 꼬리로 삼았어요. 꼬리가 멈춤 턱에 닿아 걸쇠가 들리고 코가 캠 끝을 넘어 풀리는 것은 모델과 같아요.",
    "바퀴가 되돌아 멈추는 턱(모델에 없음)은 바퀴 뒤 돋을에 붙은 턱과 L11 꼬치예요. 끈을 동전 2개 두께(3.5 mm)만큼 느슨하게 매어 바구니가 먼저 바닥판에 앉으니, 턱에는 바퀴 몫의 충격만 가요.",
    "바퀴 뒤를 고리 모양으로 8 mm 파서 가볍게 했어요. 바구니가 떨어진 뒤 바퀴가 혼자 더 돌아 L11 꼬치에 부딪힐 때 충격이 줄어, 가는 꼬치(4.8 mm)도 버텨요.",
    "걸쇠 코의 가운데는 캠 끝 원보다 2 mm 안쪽에 있어요. 더 깊으면 풀릴 때 코가 캠 면을 오래 미끄러져야 해서, 마찰이 클 때 손잡이가 무거워져요.",
    "캠 끝 뒤쪽은 비탈로 만들었어요. 손잡이를 거꾸로 돌려도 비탈이 걸쇠를 들어 올려 넘어가니 부서지지 않아요.",
    "걸쇠 축은 걸쇠에 꼭 끼운 25 mm 꼬치예요. 이 꼬치가 바퀴 구멍에서 돌고, 바퀴 뒤 얇은 고리가 빠지지 않게 잡아요. 걸쇠 뒤 돌기가 바퀴의 긴 구멍에 들어가 걸쇠가 들리는 각을 0~{pm:.0f}° 로 막아요.",
    "판화의 까닭 모를 빗금 띠 둘은 만들지 않았어요. 손잡이(꼬치)는 모델에 없던 보충 부품이에요.",
]


# ═════════════════ 그림 ═════════════════
def _wheel_g(a):
    return affinity.rotate(_sh(wheel_plan()), -a, origin=O)


def _catch_g(a, s):
    g = affinity.rotate(mech()["catch"].difference(K.fit_hole(*P_L())), s, origin=P_L())
    return affinity.rotate(_sh(g), -a, origin=O)


def _cam_g(th):
    return affinity.rotate(_sh(plate_2d().difference(K.turn_hole()).difference(K.fit_hole(*handle_xy0()))), -th, origin=O)


def _lobe_g(th):
    return affinity.rotate(_sh(mech()["cam"]), -th, origin=O)


def draw():
    C_ = K.D.C
    r0 = rest_state()
    r1 = high_state()
    a1, s1, th1 = r1["a"], r1["s"], r1["th"]
    # ───── 조립 그림 ─────
    f = K.Fig(1120, 900)
    f.at(560, 800, 4.0)
    f.text(20, 28, f"{NO:03d} 회전으로 펌프 작동 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("F", "Q"), rows=(1, 15))
    f.path(box(-58.0, 0.0, 68.0, K.BASE_TOP), "#d6bf94", "#9a7b4f", 1.0)
    f.text(60.0, 2.5, "바닥판", "n", "end")
    f.printed(_wheel_g(0.0), 0.9)
    f.polyline(rope_pts(0.0), "#7c3aed", 1.6)
    f.printed(bucket_front(0.0), 0.9)
    f.path(coins_front(0.0), "#cbd5e1", "#475569", 0.8, 1.0)
    f.path(bucket_front(a1), "none", "#64748b", 0.9, 1.0, "4 3")
    f.path(_catch_g(a1, s1), "none", "#2563eb", 1.0, 1.0, "4 3")
    f.path(_catch_g(0.0, 0.0), "#bfdbfe", "#1d4ed8", 1.1, 0.95)
    f.path(_cam_g(r0["th"]), "#fde7c8", C_["part_s"], 1.0, 0.55)
    f.path(_lobe_g(r0["th"]), "#f59e0b", "#b45309", 1.1, 0.9)
    H = rotp(handle_xy0(), (0, 0), -r0["th"])
    Hx, Hy = O[0] + H[0], O[1] + H[1]
    f.skewer_end(*O, name="")
    f.text(O[0] - 12, O[1] - 1.5, WHEEL_H, "hn")
    f.skewer_end(*REST, name=REST_H, dy=-7)
    f.skewer_end(*STOP, name=STOP_H, dy=-8)
    f.skewer_end(*P_abs(), name="")
    f.skewer_end(Hx, Hy, name="")
    f.arc_arrow(O[0], O[1], 37, 200, 150)
    G = mech()
    Pa, Na, Ta = P_abs(), (O[0] + G["N"][0], O[1] + G["N"][1]), (O[0] + G["T"][0], O[1] + G["T"][1])
    xl, xr = -72.0, 78.0
    f.label(*Pa, xl, 168, "갈고리 걸쇠(걸쇠 축)", "end")
    f.label(*Na, xl, 152, "걸쇠 코(캠이 밂)", "end")
    f.label(BUCKET_X, O[1] - 50, xl, 100, "끈(묶는 구멍에서 홈을 따라)", "end")
    f.label(BUCKET_X - B_RO_TOP, eye_y(a1) - 22, xl, 72, f"가장 높을 때(점선, {lift_of(a1):.0f} mm 위)", "end")
    f.label(BUCKET_X - B_RO_TOP, eye_y(0.0) - 22, xl, 22, f"동전 바구니(100원 {N_COIN}개)", "end")
    f.label(O[0] + G["Lc"][0], O[1] + G["Lc"][1], xr, 172, "걸쇠 무게 혹(제 무게로 다시 걸림)", "start")
    f.label(*Ta, xr, 158, "걸쇠 꼬리", "start")
    f.label(*pol(R_O - 1, 5, O), xr, 140, "큰 바퀴(헐겁게 돎, V 홈에 끈)", "start")
    f.label(*REST, xr, 124, "되돌아 멈추는 꼬치 L11(바퀴 뒤 턱)", "start")
    f.label(Hx, Hy, xr, 108, "캠 + 손잡이(시계 방향으로 돌림)", "start")
    f.label(*STOP, xr, 88, "멈춤 턱 L8(꼬리가 닿으면 풀림)", "start")
    K.notes(f, 830, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 바퀴·바구니, 파랑 = 걸쇠(점선 = 풀리기 직전), 주황 혹 = 캠, 옅은 주황 = 캠 앞판, 보라 = 끈.",
        f"● 바퀴·캠 {WHEEL_H}({SK_AX[0]} mm), 멈춤 턱 {STOP_H}({SK_STOP[0]} mm), 되돌아 멈추는 꼬치 {REST_H}({SK_REST[0]} mm), 걸쇠 꼬치 {SK_PIN[0]} mm, 손잡이 {HANDLE_LEN} mm.",
        f"● 캠 한 바퀴 = 바구니가 한 번 {lift_of(a1):.0f} mm 올라갔다 떨어짐. 바퀴가 약 {a1:.0f}° 끌려가 풀려요(모델 {M_DRAG:.0f}°).",
    ])
    a_svg = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 회전으로 펌프 작동 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1000, 940)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 4가지 + 꼬치 자르기 표", "h", "start", px=True)
    g.at(230, 260, 4.0)
    g.printed(wheel_plan(), 1.0)
    g.path(sector(HUB_R - 0.5, LUG_RO, LUG_A0, LUG_A1), "none", "#7c2d12", 1.0, 1.0, "4 2")
    g.dimension(-R_O, -R_O - 5, R_O, -R_O - 5, f"지름 {2 * R_O:.0f}", (0, 14))
    g.text(0, R_O + 6, f"큰 바퀴 1개 — 판 두께 {Z_WH[1] - Z_WH[0]:.0f}, 홈 깊이 {R_O - R_B:.1f}", "s")
    sl = slot_2d().centroid
    lug_c = sector(HUB_R - 0.5, LUG_RO, LUG_A0, LUG_A1).centroid
    g.label(*tie_c(), -36, 24, "묶는 구멍", "end", "s")
    g.label(*G["P"], 36, 30, "걸쇠 구멍", "start", "s")
    g.label(sl.x, sl.y, 36, 19, "긴 구멍(걸쇠 뒤 돌기)", "start", "s")
    g.label(lug_c.x, lug_c.y, 36, -24, "되돌아 멈추는 턱(뒤, 점선)", "start", "s")
    g.at(650, 210, 4.0)
    g.printed(mech()["catch"].difference(K.fit_hole(*G["P"])), 1.0)
    g.text(G["P"][0], G["P"][1] - 8, f"꼭 끼는 구멍", "s", "middle")
    g.text(G["Lc"][0], G["Lc"][1] + 8, "무게 혹", "s")
    g.text(G["N"][0] + 6, G["N"][1] - 6, "코", "s", "start")
    g.text(G["T"][0] - 4, G["T"][1] - 7, "꼬리", "s", "middle")
    g.text(15, -2, f"갈고리 걸쇠 1개 — 두께 {Z_CB[1] - Z_CB[0]:.0f}, 뒤에 허브와 돌기", "s")
    g.at(200, 560, 4.0)
    g.printed(plate_2d().difference(K.turn_hole()).difference(K.fit_hole(*handle_xy0())), 0.6)
    g.printed(mech()["cam"].difference(K.turn_hole()), 1.0)
    hx, hy = handle_xy0()
    g.text(hx, hy - 9, "손잡이 구멍", "s")
    g.text(0, RT + 6, f"캠 + 손잡이 판 1개 — 캠 끝 반지름 {RT:.0f}", "s")
    g.at(600, 600, 3.4)
    bf = affinity.translate(bucket_front(0.0), -BUCKET_X, -eye_y(0.0))
    g.printed(bf, 1.0)
    g.text(0, 6, f"동전 바구니 1개 — 지름 {2 * B_RO_TOP:.0f}, 100원 {N_COIN}개를 눕혀 넣음", "s")
    y0 = 760
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"얇은 멈춤 고리(2 mm) {RINGS[2]}개(공용 부품 000-ring2). 살 것: 끈 20 cm, 100원 동전 {N_COIN}개."])
    b_svg = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 회전으로 펌프 작동 부품 그림")
    return [a_svg, b_svg, draw_steps()]


def draw_steps():
    th = TH0
    wheel_g = _wheel_g(0.0)
    catch_g = _catch_g(0.0, 0.0)
    cam_g = _cam_g(th)
    buck_g = bucket_front(0.0)
    steps = [
        dict(cap="꼬치를 표대로 잘라요: 50·35·15 mm 1개씩, 25 mm 2개. 끈은 20 cm. 무대는 똑바로 세워요."),
        dict(cap="L12 에 50 mm 꼬치(앞으로 44 mm), L11 에 15 mm 꼬치(앞으로 9 mm)를 꽂아요.", sk=[WHEEL_H, REST_H]),
        dict(cap="무대 밖에서: 걸쇠에 25 mm 꼬치를 꼭 끼우고 바퀴 앞 오목한 자리에 넣어요(뒤 돌기는 긴 구멍). 바퀴 뒤 꼬치에 얇은 고리. 끈을 묶는 구멍에 꿰어 뒤에서 매듭.",
             new=[wheel_g, catch_g]),
        dict(cap="바퀴를 돋을이 뒤판 쪽으로 가게 L12 에 끼워요. 뒤 턱이 L11 꼬치 왼쪽에 닿게 돌려 둬요.",
             new=[wheel_g, catch_g], sk_old=[WHEEL_H, REST_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("바퀴 돋을", Z_HUB[1], "new"), ("바퀴", Z_WH[1] - Z_WH[0], "new"), ("", 0.5, "gap")], stack_title="L12 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="L8 에 35 mm 꼬치(멈춤 턱)를 꽂아요. 앞으로 29 mm 나와요.", old=[wheel_g, catch_g], sk=[STOP_H], sk_old=[WHEEL_H, REST_H]),
        dict(cap="캠 앞판 구멍에 25 mm 손잡이를 꽂고, 캠 혹이 뒤로 가게 L12 에 끼워요. 앞에 얇은 고리(캠과 0.5 mm 띄움).",
             new=[cam_g], old=[wheel_g, catch_g], sk_old=[WHEEL_H, REST_H, STOP_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("바퀴", Z_WH[1], "old"), ("", 0.5, "gap"), ("캠", Z_PL[1] - Z_CAM[0], "new"), ("고리2", 2, "ring")], stack_title="L12 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="동전 2개 위에 바구니를 얹고 끈을 바퀴 왼쪽으로 내려 팽팽하게 매요. 동전을 빼서 바구니에 넣고 1개 더(끈이 3.5 mm 느슨).",
             new=[buck_g], old=[wheel_g, catch_g, cam_g], sk_old=[WHEEL_H, REST_H, STOP_H]),
        dict(cap="손잡이를 시계 방향으로 천천히 돌려요. 바구니가 올라갔다 툭 떨어져요.",
             old=[wheel_g, catch_g, cam_g, buck_g], sk_old=[WHEEL_H, REST_H, STOP_H], spin=[(O[0], O[1], 37, 200, 150)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 회전으로 펌프 작동 — 만드는 순서", steps,
                        cols=("F", "Q"), rows=(1, 15), per_row=4, pw=260,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def _gravity_ratio():
    """쉬는 자세(바퀴 0°)에서 걸쇠가 0 ~ 들림 끝 어디에 있든, 제 무게가 걸쇠를 걸리는 쪽(들림 줄이는 쪽)으로 돌리는 힘 ÷ 걸쇠 축 마찰"""
    ms = _masses()
    (cx, cy), _ = catch_com()
    P = P_L()
    out = []
    for mu in MUS:
        fr = mu * (K.SKEWER_D / 2) * (ms["catch"] + ms["pin"] + ms["ring"])
        rx = min(rotp((cx, cy), P, s)[0] - P[0] for s in np.linspace(0, PSI_MAX, 23))
        out.append((mu, ms["catch"] * rx / fr, rx))
    return out


def _reverse():
    """손잡이를 거꾸로(반시계) 돌림: 바퀴는 L11 꼬치에 기대 멈춰 있고, 캠 뒤 비탈이 걸쇠 코를 들어 넘어가야 함"""
    s = Sim(0.5)
    P = s.P
    pmax, worst, jam = 0.0, 0.0, None
    for th in np.arange(-2.0, -352.0, -0.5):
        ps = s.psi_cam(0.0, th)
        if ps is None:
            jam = th
            break
        if ps > 1e-6:
            pmax = max(pmax, ps)
            c = s.contact(0.0, ps + 0.05, th)
            if c is None:
                continue
            r = np.array(c[0]) - np.array(P)
            v = np.array([-r[1], r[0]]) / np.linalg.norm(r)
            worst = max(worst, math.degrees(math.acos(max(-1.0, min(1.0, float(c[1] @ v))))))
    return pmax, worst, jam


def check():
    rows = []
    G = mech()
    ms = _masses()
    # 1. 자리
    names = [K.name_of(*p) for p in (O, REST, STOP)]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", all(names),
                      f"바퀴·캠 {WHEEL_H}, 되돌아 멈추는 꼬치 {REST_H}, 멈춤 턱 {STOP_H}. 모델 바퀴 자리에서 {math.dist(O, M_WHEEL):.0f} mm 옮김(바구니가 오르내릴 높이)"))
    # 2. 여러 바퀴 흉내(기본)
    out = {}
    for mu in MUS:
        s, rec = sim(mu)
        ev = s.events
        rel = [e for e in ev if e[0].startswith("release")]
        stp = [e for e in ev if e[0] == "stop"]
        eng = [e for e in ev if e[0] == "engage"]
        land = [e for e in ev if e[0] == "land"]
        out[mu] = (s, rec, rel, stp, eng, land)
    s3, rec3, rel3, stp3, eng3, land3 = out[0.3]
    ok2 = True
    txt = []
    for mu in MUS:
        s, rec, rel, stp, eng, land = out[mu]
        ok2 &= not s.bad and len(rel) >= 2 and len(land) >= 2 and len(eng) >= 3 and len(stp) >= 2
        ok2 &= all(e[0] == "release" for e in rel)
        if len(rel) >= 2:
            ok2 &= abs(rel[0][2] - rel[1][2]) < 0.05 and abs(rel[0][3] - rel[1][3]) < 0.05
            ok2 &= all(e[2] >= stp[0][2] for e in rel) and rel[0][2] - stp[0][2] <= 12.0
        ok2 &= s.nose_d <= NOSE_R + 0.3
        txt.append(f"마찰 {mu}: 캠이 {len(eng)}번 코에 닿아(닿는 곳이 코 가운데에서 {s.nose_d:.1f} mm 안) 바퀴를 끌고, "
                   f"바퀴 {stp[0][2]:.1f}° 에서 꼬리가 멈춤 턱에 닿아 {rel[0][2]:.1f}°(걸쇠 {rel[0][3]:.1f}° 들림)에서 풀려요. "
                   f"두 번 모두 같은 각({abs(rel[0][2] - rel[-1][2]):.3f}° 차이, 쌓이는 어긋남 없음), 되돌아가 L11 에서 {len(land)}번 멈춤" + (f". 문제: {s.bad[:3]}" if s.bad else ""))
    a_rel = max(e[2] for mu in MUS for e in out[mu][2])
    a_rel_min = min(e[2] for mu in MUS for e in out[mu][2])
    rows.append(K.row(f"캠을 {360 * 2 + 100:.0f}° 돌려 본 흉내: 걸림, 끌림, 멈춤 턱, 풀림, 되돌아감(실제 윤곽, 마찰 0.3·0.5)", ok2, " / ".join(txt)))
    GUIDE["principle"] = PRINCIPLE.format(stop=stp3[0][2], rel=rel3[0][2], lift=lift_of(rel3[0][2]))
    # 3. 끄는 동안 걸쇠가 미끄러지지 않음(면 기울기) · 미는 방향
    pr = [p for mu in MUS for p in out[mu][0].press]
    pr_s = [p for p in pr if p["s"] > 1e-6]
    f_ok = not any(p["lock"] or (p["f1"] <= 0 and p["s"] <= 1e-6) for p in pr)
    rat = max((p["T"] / p["T0"] for p in pr if p["T0"] > 0.5 and p["f1"] > 0), default=99)
    t_max = max(p["T"] for p in pr) if pr else 0
    s5 = out[0.5][0]
    lk = min(s5.lock_mu(p["args"]) for p in s5.press)
    rows.append(K.row("끄는 동안 잠기지 않음(캠이 코를 미는 힘·멈춤 턱 힘·손잡이 돌림힘, 마찰 0.3·0.5)", len(pr) > 50 and len(pr_s) > 5 and f_ok and rat <= 3.0 and lk >= 0.65,
                      f"끄는 {len(pr)} 자세(멈춤 턱이 꼬리를 드는 {len(pr_s)} 자세 포함)에서 잠기는 곳 없이 캠이 코를 밀다가, 코가 캠 끝에 이르면 더 밀 수 없게 되어 풀려요. 손잡이에 드는 돌림힘은 마찰 없을 때의 최대 {rat:.2f}배"
                      f"(3배 아래면 잠기지 않아요). 끄는 걸음마다 마찰을 키워 보면 마찰 {lk:.2f} 에서야 처음 잠겨요(0.5 보다 {lk - 0.5:.2f} 여유). 손잡이를 미는 힘은 가장 클 때 약 {t_max / HANDLE_R / G_ACC:.0f} g 무게만큼이에요. "
                      f"캠의 미는 면은 걸쇠 축 쪽보다 {BETA:.0f}° 안쪽으로 기울어, 멈춤 턱에 닿기 전에는 미는 힘이 코를 안으로 당겨 풀리지 않아요(마찰 0.3 에서도 턱에 닿은 뒤에 풀림)"))
    # 4. 걸쇠가 제 무게로 다시 걸림
    gr = _gravity_ratio()
    ok4 = all(r >= 5.0 for _, r, _ in gr)
    rows.append(K.row("걸쇠가 제 무게로 다시 걸리는 자세로 돌아옴(축 마찰의 5배 이상)", ok4,
                      f"걸쇠 약 {ms['catch']:.2f} g(+ 꼬치 {ms['pin']:.2f} g, 고리 {ms['ring']:.2f} g). 입체로 잰 무게 중심이 걸쇠 축보다 오른쪽으로 {min(x for _, _, x in gr):.1f} mm 이상(들림 0~{PSI_MAX:.0f}° 어디서나) 나가 있어 "
                      + ", ".join(f"마찰 {mu} 일 때 축 마찰의 {r:.1f}배" for mu, r, _ in gr) + "로 안쪽(걸리는 쪽)으로 돌아와 긴 구멍 끝에 얹혀요"))
    # 5. 거꾸로
    pmax, worst, jam = _reverse()
    ok5 = jam is None and pmax <= PSI_MAX - 2.0 and worst <= 60.0
    rows.append(K.row("손잡이를 거꾸로 돌려도 걸리지 않음(캠 뒤 비탈이 걸쇠를 타 넘음)", ok5,
                      f"바퀴는 L11 꼬치에 기대 멈춰 있고, 캠 뒤 비탈이 코를 밀어 걸쇠를 {pmax:.1f}° 까지 들어 넘어가요(긴 구멍 끝 {PSI_MAX:.0f}°). "
                      f"미는 방향과 코가 들리는 방향 사이 각 최대 {worst:.0f}°" + (f". {jam:.0f}° 에서 막힘" if jam is not None else "")))
    # 6. 꼬치 흔들림 — 캠 축·멈춤 턱 꼬치 ±0.3, 걸쇠 축이 바퀴 구멍 안에서 옮겨 앉음(구멍 틈 + 기울어짐) ±0.5
    pu = unit(P_L())
    pt = (-pu[1], pu[0])
    PO = 0.5
    plays = [((0.3, 0.0), (0, 0), (0, 0)), ((-0.3, 0.0), (0, 0), (0, 0)), ((0.0, 0.3), (0, 0), (0, 0)), ((0.0, -0.3), (0, 0), (0, 0)),
             ((0, 0), (0.3, 0.0), (0, 0)), ((0, 0), (-0.3, 0.0), (0, 0)), ((0, 0), (0.0, 0.3), (0, 0)), ((0, 0), (0.0, -0.3), (0, 0))]
    plays += [((0, 0), (0, 0), (round(sg * PO * v[0], 6), round(sg * PO * v[1], 6))) for v in (pu, pt) for sg in (1, -1)]
    res, early = [], []
    ok6 = True
    for mu in MUS:
        for co, so, po in plays:
            s, rec = sim(mu, co, so, 1.0, 1, po)
            rel = [e for e in s.events if e[0] == "release"]
            stp = [e for e in s.events if e[0] == "stop"]
            land = [e for e in s.events if e[0] == "land"]
            good = not s.bad and len(rel) >= 1 and len(land) >= 1 and len(stp) >= 1 and rel[0][2] >= stp[0][2]
            good &= not [e for e in s.events if e[0] == "release_geo"]
            ok6 &= good
            if rel:
                res.append(rel[0][2])
            if not good:
                early.append((mu, co, so, po))
    # 겹친 놀음: 캠 축 0.3 과 걸쇠 축 0.6 이 함께 가장 나쁜 쪽으로(바퀴 쉬는 자세의 위·아래·왼·오른) — 멈추거나 걸리면 안 되고, 일찍 풀리는 것은 세어 적어요
    combo = [((0.3, 0.0), (0.0, -0.6)), ((-0.3, 0.0), (0.0, 0.6)), ((0.0, 0.3), (0.6, 0.0)), ((0.0, -0.3), (-0.6, 0.0)),
             ((0.3, 0.0), (0.0, 0.6)), ((-0.3, 0.0), (0.0, -0.6)), ((0.0, 0.3), (-0.6, 0.0)), ((0.0, -0.3), (0.6, 0.0))]
    c_early, c_rel = [], []
    for mu in MUS:
        for co, po in combo:
            s, rec = sim(mu, co, (0, 0), 1.0, 1, po)
            rel = [e for e in s.events if e[0].startswith("release")]
            stp = [e for e in s.events if e[0] == "stop"]
            land = [e for e in s.events if e[0] == "land"]
            ok6 &= not s.bad and len(rel) >= 1 and len(land) >= 1
            if rel:
                c_rel.append(rel[0][2])
                if not stp or rel[0][2] < stp[0][2]:
                    c_early.append((mu, rel[0][2]))
    rows.append(K.row("꼬치 흔들림(캠 축·멈춤 턱 꼬치 ±0.3 mm, 걸쇠 축 ±0.5 mm 를 네 쪽으로 옮겨 봄, 마찰 0.3·0.5)", ok6 and res,
                      f"{2 * len(plays)} 경우 모두 캠이 코를 밀어 끌다가 꼬리가 멈춤 턱에 닿은 뒤에 풀리고 되돌아가요(턱에 닿기 전에 미끄러져 풀리는 일 없음). 풀리는 바퀴 각 {min(res):.1f}~{max(res):.1f}°"
                      + (f". 문제: {early[:3]}" if early else "")
                      + f". 캠 축 0.3 mm 와 걸쇠 축 0.6 mm 가 함께 어긋난 {2 * len(combo)} 경우도 모두 풀리고 되돌아가 멈추거나 걸리는 일은 없어요(풀리는 각 {min(c_rel):.0f}~{max(c_rel):.0f}°)"
                      + (f". 다만 {len(c_early)} 경우(마찰 {', '.join(f'{m_}' for m_, _ in c_early)})는 턱에 닿기 전 바퀴 {', '.join(f'{a_:.0f}°' for _, a_ in c_early)} 에서 일찍 풀려 바구니가 덜 올라가요" if c_early else "")))
    # 7. 바구니 내려앉음·되돌아 멈춤 충격
    m_load = ms["bucket"] + ms["coins"]
    I_w = ms["I_w"] + ms["catch"] * RPV ** 2 + ms["pin"] * RPV ** 2
    h = lift_of(a_rel) / 1000.0
    E_all = m_load / 1000.0 * 9.81 * h * 1000.0           # mJ
    share = I_w / (I_w + m_load * RC ** 2)
    E_w = E_all * share
    # 닿는 굳기: 꼬치 두 개(L11 멈춤 꼬치, 바퀴를 받치는 L12 꼬치 — 바퀴 무게 중심은 움직이지 않으니 L12 도 같은 힘을 같은 높이에서 받아요)가
    # 휘는 것과 닿는 곳(PLA 턱 면·꼬치 옆면)이 눌리는 것을 잇달아 둔 용수철로 봐요. 닿는 곳은 081 과 같게 1 mm 에 500 N 으로 어림하고,
    # 5배 굳을 때도 함께 적어요. 꼬치 한도는 081 과 같은 35 N/mm²(대나무 굽힘 세기 100 쯤을 되풀이 충격이라 3분의 1로).
    L_c = (Z_RLUG[0] + SK_REST[1]) / 2                    # 뒤판 앞면에서 닿는 곳 가운데까지(턱 1~12 와 꼬치 끝 9 가 겹치는 곳)
    I_sk = math.pi * K.SKEWER_D ** 4 / 64
    Z_sk = math.pi * K.SKEWER_D ** 3 / 32
    k_sk = 3 * 1.0e4 * I_sk / L_c ** 3                    # 대나무 E ≈ 10000 N/mm², 외팔 끝 힘
    K_C = 500.0

    def peak(E, kc):
        k = 1.0 / (2.0 / k_sk + 1.0 / kc)
        F = math.sqrt(2 * E * k)                          # N (E mJ = N·mm)
        return F, F * L_c / Z_sk
    F_pk, sig_sk = peak(E_w, K_C)
    F_5, sig_5 = peak(E_w, 5 * K_C)
    F_ns, sig_ns = peak(E_all, K_C)                       # 끈을 짧게 매어 바구니가 바닥판에 못 앉으면 바구니 몫까지 턱으로
    SIG_SK = 35.0
    Z_hub = math.pi * ((2 * HUB_R) ** 4 - K.TURN_D ** 4) / (32 * 2 * HUB_R)
    sig_lug = F_pk * (Z_WH[0] - L_c) / Z_hub              # 턱이 붙은 돋을 뿌리(층 사이)를 굽히는 응력 — 돋을 고리만 셈(작은 쪽)
    # 바구니가 바닥판에 앉을 때 속도와 동전이 튀어 오르는 높이(되튐 0.5 로 어림)
    v_b = math.sqrt(2 * E_all * (1.0 - share) / m_load)   # m/s (mJ / g)
    bounce = 0.25 * v_b ** 2 / (2 * 9.81) * 1000.0         # mm
    room = (B_RIM - B_BOT) - B_FLOOR - N_COIN * COIN_T
    ok7 = sig_sk < SIG_SK and sig_lug < 12.0 and SLACK >= 2.0 and bounce < room
    rows.append(K.row("바구니가 바닥판에 내려앉고, 바퀴는 L11 꼬치에 멈춤(충격 어림)", ok7,
                      f"바구니 {m_load:.0f} g 이 {lift_of(a_rel):.0f} mm 떨어져요(일 {E_all:.1f} mJ). 끈을 동전 2개 두께({SLACK:.1f} mm)만큼 느슨하게 매어 바구니가 먼저 바닥판에 앉고, "
                      f"바퀴(도는 무게 몫 {share * 100:.0f}%, 약 {E_w:.1f} mJ)만 혼자 더 돌아 뒤 턱이 L11 꼬치에 부딪혀요(끈이 느슨해도 바퀴는 제 기세로 돌아요). "
                      f"L11·L12 꼬치가 휘는 것과 닿는 곳이 눌리는 것(1 mm 에 {K_C:.0f} N 어림)을 함께 보면 가장 센 힘 약 {F_pk:.0f} N, 두 꼬치를 굽히는 응력 1 제곱 mm 에 {sig_sk:.0f} N"
                      f"(대나무 꼬치 한도로 잡은 {SIG_SK:.0f} N 의 {100 * sig_sk / SIG_SK:.0f}퍼센트). 닿는 곳이 5배 굳다고 보면 {sig_5:.0f} N(한도의 {100 * sig_5 / SIG_SK:.0f}퍼센트), "
                      f"끈을 너무 짧게 매어 바구니가 바닥판에 못 앉으면 {sig_ns:.0f} N 이라 꼭 느슨하게 매요. 턱이 붙은 돋을 뿌리(층 사이)는 1 제곱 mm 에 {sig_lug:.1f} N(PLA 층 사이 12 N 아래). "
                      f"바구니는 초당 {v_b:.2f} 미터로 앉고, 동전은 되튀어도 약 {bounce:.0f} mm 라 통 가장자리까지 {room:.0f} mm 를 넘지 않아요(위에는 손잡이 가로 막대도 있어요). "
                      f"바퀴가 0~2° 튀어도 캠이 걸쇠에 닿을 때까지 {360 - (out[0.3][2][0][1] - out[0.3][4][0][1]):.0f}° 남아 쉬어요"))
    # 8. 끈
    rl = rope_len()
    wrap0 = 180.0 - TIE_A
    s_states = sample_states()
    near = 99.0
    for r in s_states:
        ln = LineString(rope_pts(r["a"])[2:])
        for nm, m in movers(r) + statics():
            if nm in ("바퀴", "바구니", "동전") or nm in ("뒤판", "바닥판"):
                continue
            sec = K.D.man_slice(m, Z_ROPE) if m.bounding_box()[2] < Z_ROPE < m.bounding_box()[5] else None
            if sec is not None and not sec.is_empty:
                near = min(near, ln.distance(sec))
    ok8 = R_O - R_B >= 2.0 and near >= 1.0 and wrap0 >= 20
    rows.append(K.row("끈: 묶는 곳·길이·홈·닿는 것 없음·미끄러지지 않음", ok8,
                      f"한 끝은 바퀴 홈 바닥 묶는 구멍(지름 {TIE_D:g} mm, 바퀴 각 {TIE_A:.0f}° = 모델 자리)에 꿰어 바퀴 뒤에서 매듭, 다른 끝은 바구니 끈 구멍. "
                      f"쓰는 길이 {rl:.0f} mm(감긴 {RC * wrap0 * DEG:.0f} + 곧은 {O[1] - Y_E0:.0f} + 느슨함 {SLACK:.0f}) — 매듭 몫을 더해 20 cm 로 잘라요. "
                      f"홈 깊이 {R_O - R_B:.1f} mm(V 홈), 끈은 묶여 있어 미끄러지지 않고, 감긴 각이 {wrap0:.0f}°~{wrap0 + a_rel:.0f}° 라 홈에서 빠지지 않아요. "
                      f"바퀴·바구니 말고 다른 부품과 끈 사이 가장 가까운 거리 {near:.1f} mm"))
    # 9. 바구니
    a_hi = a_rel
    bb = bucket_solid(a_hi).bounding_box()
    wheel_bot = O[1] - math.sqrt(max(0.0, R_O ** 2 - (BUCKET_X + B_RO_TOP - O[0]) ** 2))
    gap_top = wheel_bot - (eye_y(a_hi) + 1.0)
    ok9 = 2 * (B_RO_BOT - B_WALL) >= COIN_D + 0.8 and gap_top >= 3.0 and abs(eye_y(0.0) + B_BOT - K.BASE_TOP) < 1e-6
    rows.append(K.row("동전 바구니: 동전이 들어가고, 가장 높이 올라도 바퀴에 안 닿음", ok9,
                      f"안지름 바닥 {2 * (B_RO_BOT - B_WALL):.0f} mm 에 100원 {N_COIN}개(지름 {COIN_D:g} mm)를 눕혀 넣어요. 쉴 때 바닥판 위에 앉고, "
                      f"가장 높이(바퀴 {a_hi:.0f}°, {lift_of(a_hi):.0f} mm) 올라도 손잡이 막대 위와 바퀴 테 사이 {gap_top:.0f} mm"))
    # 10. 손잡이
    H = handle_xy0()
    hz1 = Z_PL[0] + HANDLE_LEN
    y_low = O[1] - HANDLE_R - K.SKEWER_D / 2
    f_hand = t_max / HANDLE_R / G_ACC
    # 손가락: 지름 16 mm 원기둥이 손잡이 꼬치 끝 15 mm 를 감싼 채 한 바퀴(10°마다) 돌아도 다른 것(쉬는 자세의 부품·꼬치·고리·뒤판·바닥판)에 안 닿음
    r0s = rest_state()
    others = [(nm, m) for nm, m in movers(r0s) if nm not in ("캠", "손잡이")] + list(statics())
    f_hit, f_near = 0.0, 99.0
    for k_ in range(36):
        hh = rotp(H, (0, 0), -10.0 * k_)
        fc = _cyl(8.0, hz1 - 15.0, hz1, O[0] + hh[0], O[1] + hh[1], 48)
        for nm, m in others:
            f_hit = max(f_hit, vol(fc ^ m))
    f_near = HANDLE_R - 8.0 - K.SKEWER_D / 2
    ok10 = HANDLE_R >= 18 and hz1 <= 60 and Z_PL[1] - Z_PL[0] >= 8 and hz1 > SK_AX[1] + 5 and y_low - K.BASE_TOP >= 12 and f_hit < 1e-3 and f_near >= 3.0 \
        and Z_PL[0] - Z_CB[1] >= 0.5 and math.hypot(*STOP_L) - HANDLE_R - HB_R - K.SKEWER_D / 2 >= 1.0
    rows.append(K.row("손잡이(캠 앞판에): 축에서 18 mm 이상, 가장 앞, 꼬치 끝 60 mm 이내, 손가락 자리", ok10,
                      f"손잡이 꼬치 구멍이 축에서 {HANDLE_R:.0f} mm, 판에 {Z_PL[1] - Z_PL[0]:.0f} mm 물림. 꼬치 {HANDLE_LEN} mm 가 뒤판 앞 {Z_PL[0]:g}~{hz1:g} mm(가장 앞, 축 꼬치 끝 {SK_AX[1]:g}). "
                      f"지름 16 mm 손가락이 꼬치 끝 15 mm 를 감싸고 한 바퀴 돌아도 다른 것과 겹친 부피 {f_hit:.3f} 세제곱 밀리미터(축 꼬치와 {f_near:.1f} mm 띄어 지나감). "
                      f"가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm. 판 뒤와 걸쇠 앞 {Z_PL[0] - Z_CB[1]:.1f} mm, 멈춤 턱 꼬치(뒤판 앞 {SK_STOP[1]:.0f} mm 까지)는 판보다 {math.hypot(*STOP_L) - HANDLE_R - HB_R - K.SKEWER_D / 2:.1f} mm 바깥. "
                      f"손잡이를 미는 힘은 가장 클 때(풀리기 직전, 마찰 0.5) 약 {f_hand:.0f} g"))
    # 10-2. 캠이 바퀴를 마찰로 끌지 않음
    cam_back = mech()["cam"].union(circ(CAM_HUB + 1.0, n=96)).difference(K.turn_hole())
    xy = np.array([[x_, y_] for x_ in np.arange(-RT, RT, 0.25) for y_ in np.arange(-RT, RT, 0.25)])
    from shapely import contains_xy
    rr = np.hypot(xy[:, 0], xy[:, 1])[contains_xy(cam_back, xy[:, 0], xy[:, 1])]
    r_m = float(rr.mean())                                  # 캠 뒷면이 바퀴 앞면에 닿을 때 마찰이 걸리는 평균 반지름
    T_b = (ms["bucket"] + ms["coins"]) * G_ACC * RC          # 바구니 무게가 바퀴를 되돌리는 돌림힘
    f_push = T_b / (0.5 * r_m) / G_ACC                      # 이만큼 손잡이를 뒤판 쪽으로 눌러야 바퀴가 따라 돎(마찰 0.5)
    W_wh = (ms["wheel"] + ms["catch"] + ms["pin"] + ms["ring"] + ms["bucket"] + ms["coins"]) * G_ACC
    t_sk = 0.5 * (K.SKEWER_D / 2) * W_wh                    # 축 꼬치가 함께 돌아 버려도 바퀴 구멍에 걸리는 마찰 돌림힘
    ok10b = Z_CAM[0] - Z_WH[1] >= 0.5 and f_push >= 2.0 * f_hand and t_sk < 0.2 * T_b
    rows.append(K.row("캠이 바퀴를 마찰로 끌지 않음(바구니 무게가 이김, 마찰 0.5)", ok10b,
                      f"캠은 바퀴와 {Z_CAM[0] - Z_WH[1]:.1f} mm 띄워 고정된 축 꼬치 위에서 따로 돌아요. 손잡이를 뒤판 쪽으로 눌러 캠 뒷면(평균 반지름 {r_m:.1f} mm)이 바퀴 앞면을 문질러도, "
                      f"바구니 무게가 바퀴를 되돌리는 힘을 이기려면 약 {f_push:.0f} g 무게로 눌러야 해요(손잡이를 돌리는 힘 {f_hand:.0f} g 의 {f_push / f_hand:.1f}배). "
                      f"축 꼬치가 뒤판 구멍에서 함께 돌아 버려도 바퀴 구멍 마찰은 바구니 힘의 {100 * t_sk / T_b:.0f}퍼센트뿐이에요. 앞 고리는 캠과 0.5 mm 띄워 끼워요(꽉 누르면 늘 문질러요)"))
    # 11. 입체 겹침
    bad, worst, n = overlaps(s_states)
    rows.append(K.row(f"한 주기 입체로 움직여 겹침 0({len(s_states)} 자세: 쉼·끄는 중·풀리기 직전·되돌아가는 중·내려앉음·캠 한 바퀴)", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f} 세제곱 밀리미터(부품·꼬치·고리·뒤판·바닥판)"))
    # 12. 구멍 크기
    P = G["P"]
    hr = {}
    hr["바퀴 축(도는)"] = (_hole_r(wheel_local(), 17.5, (0.0, 0.0)), K.TURN_D / 2)
    hr["바퀴 걸쇠 꼬치(도는)"] = (_hole_r(wheel_local(), 14.0, P), K.TURN_D / 2)
    hr["걸쇠(꼭 낌)"] = (_hole_r(catch_local(), 25.5, P), K.FIT_D / 2)
    hr["캠 축(도는)"] = (_hole_r(cam_local(), 32.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["손잡이(꼭 낌)"] = (_hole_r(cam_local(), 32.0, H), K.FIT_D / 2)
    ok12 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    rows.append(K.row("꼬치가 구멍에 들어감(부품을 잘라 구멍 크기를 잼)", ok12,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 지름 {K.SKEWER_D:g}"))
    # 13. 앞뒤 쌓기
    lst = [(Z_HUB[0], Z_WH[1], "바퀴(뒤 돋을 포함)"), (Z_CAM[0], Z_PL[1], "캠(혹 + 앞판)"), (Z_PL[1], Z_PL[1] + 2, "고리")]
    ok13 = abs(lst[0][0]) < 1e-9 and abs(lst[1][0] - lst[0][1] - 0.5) < 1e-9 and abs(lst[2][0] - lst[1][1]) < 1e-9 and SK_AX[1] - lst[2][1] >= 1.0
    ok13 &= abs(Z_CB[0] - Z_CAM[0]) < 1e-9 and Z_CB[1] <= Z_CAM[1] and Z_PL[0] - Z_CB[1] >= 0.5
    ok13 &= SK_STOP[1] > Z_CB[1] and SK_STOP[1] < Z_PL[0] + 1.5 and SK_REST[1] < Z_WH[0] - 1.0 and SK_REST[1] > Z_RLUG[0] + 5
    ok13 &= abs(SK_PIN[1] - Z_CB[1]) < 1e-9 and SK_PIN[1] - SK_PIN[0] <= Z_PIN_RING - 1.0 and abs(Z_PIN_RING + 2 - Z_WH[0]) < 1e-9
    rows.append(K.row("앞뒤(z) 쌓기: 닿아야 할 것은 같은 높이, 꼬치가 고리 앞으로 나옴", ok13,
                      f"L12: 바퀴 {Z_HUB[0]:g}~{Z_WH[1]:g}(뒤 돋을이 뒤판에 닿아 고리 대신) · 틈 0.5 · 캠 {Z_CAM[0]:g}~{Z_PL[1]:g} · 고리 {Z_PL[1]:g}~{Z_PL[1] + 2:g}, 꼬치 끝 {SK_AX[1]:g}; "
                      f"걸쇠 판 {Z_CB[0]:g}~{Z_CB[1]:g} = 캠 혹 {Z_CAM[0]:g}~{Z_CAM[1]:g} 높이(코를 밂), 캠 앞판 {Z_PL[0]:g} 은 걸쇠보다 {Z_PL[0] - Z_CB[1]:g} 앞; "
                      f"걸쇠 꼬치 {SK_PIN[1] - SK_PIN[0]:g}~{SK_PIN[1]:g}(걸쇠 허브 {Z_CBOSS0:g}~{Z_CB[1]:g} 에 꼭 낌, 바퀴 뒤 고리 {Z_PIN_RING:g}~{Z_PIN_RING + 2:g}); "
                      f"멈춤 턱 L8 끝 {SK_STOP[1]:g} 이 걸쇠 꼬리 {Z_CB[0]:g}~{Z_CB[1]:g} 를 다 받침; L11 끝 {SK_REST[1]:g} 은 바퀴 판 {Z_WH[0]:g} 보다 뒤, 뒤 턱 {Z_RLUG[0]:g}~{Z_RLUG[1]:g} 에 닿음"))
    # 13-2. 걸쇠·캠이 꼬치 틈만큼 기울어도(바퀴를 잘라 잰 받침 길이와 틈으로)
    w_loc = wheel_local()
    zs = np.arange(Z_WH[0] + 0.05, Z_WH[1], 0.1)
    bear = [z for z in zs if abs(_hole_r(w_loc, z, P) - K.TURN_D / 2) < 0.02]
    L_b = max(bear) - min(bear) + 0.1
    c_pin = (K.TURN_D - K.SKEWER_D) / 2
    gap_rec = _hole_r(w_loc, (Z_CBOSS0 + Z_WH[1]) / 2, P) - CH_R
    th_c = min(2 * c_pin / L_b, (c_pin + gap_rec) / (Z_WH[1] - min(bear)))
    r_sw = HANDLE_R + HB_R + 0.3
    inner = G["catch"].intersection(circ(r_sw, n=128))
    d_far = max(math.dist(q, P) for gm in getattr(inner, "geoms", [inner]) for q in gm.exterior.coords)
    th_cam = 2 * c_pin / (Z_PL[1] - Z_CAM[0])
    dz_far, dz_cam = th_c * d_far, max(Z_CAM[0] - Z_WH[1], th_cam * r_sw)
    dz_n, dz_t = th_c * math.dist(G["N"], P), th_c * math.dist(G["T"], P)
    gap_pl = Z_PL[0] - Z_CB[1]
    ok13b = dz_far + dz_cam < gap_pl and Z_CB[1] + dz_n <= Z_CAM[1] and Z_CB[0] + dz_t <= SK_STOP[1] - 1.0
    rows.append(K.row("걸쇠·캠이 꼬치 틈만큼 기울어도 캠 앞판에 안 닿고, 코는 캠 혹에, 꼬리는 멈춤 턱 꼬치에 남음", ok13b,
                      f"걸쇠 꼬치는 바퀴 구멍 {L_b:.1f} mm 길이로 받쳐지고(틈 한쪽 {c_pin:.2f} mm), 걸쇠 허브와 오목한 자리 벽 사이 {gap_rec:.2f} mm 라 걸쇠는 많아야 {math.degrees(th_c):.1f}° 기울어요. "
                      f"캠 앞판이 지나는 반지름 {r_sw:.0f} mm 안의 걸쇠 끝(걸쇠 축에서 {d_far:.0f} mm)이 {dz_far:.1f} mm 앞으로 들려도, 캠이 바퀴 쪽으로 {dz_cam:.1f} mm 밀리거나 기울어도 "
                      f"걸쇠 앞면과 캠 앞판 사이 {gap_pl:.1f} mm 안이에요. 코는 {dz_n:.1f} mm 들려도 캠 혹 앞끝 {Z_CAM[1]:g} 안, 꼬리 끝은 {dz_t:.1f} mm 들려도 멈춤 턱 꼬치 끝 {SK_STOP[1]:g} 보다 뒤예요(뒤로는 바퀴 앞면에 얹혀 더 못 기울어요)"))
    # 14. 꼬치 길이·외팔
    sk_list = [(SK_AX, -K.BOARD_T), (SK_REST, -K.BOARD_T), (SK_STOP, -K.BOARD_T)]
    ok14 = all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and all(abs((z1 - z0) - L) < 1e-9 for (L, z1), z0 in sk_list) and max(z1 for (L, z1), z0 in sk_list) <= 60
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판 앞으로 60 mm 이내", ok14,
                      f"L12 {SK_AX[0]}(앞 {SK_AX[1]:g}), L8 {SK_STOP[0]}(앞 {SK_STOP[1]:g}, 외팔 {SK_STOP[1]:g} mm), L11 {SK_REST[0]}(앞 {SK_REST[1]:g}), 걸쇠 꼬치 {SK_PIN[0]}, 손잡이 {HANDLE_LEN}(앞 끝 {hz1:g}). 길이는 {len(set(s['len'] for s in SKEWERS))}가지"))
    # 15. 살 두께
    walls = {}
    walls["바퀴 판"] = K.min_wall(K.D.man_slice(wheel_local(), 13.0))
    walls["바퀴 앞(오목한 자리)"] = K.min_wall(K.D.man_slice(wheel_local(), 22.0))
    walls["바퀴 뒤 오목한 고리의 앞 살"] = Z_WH[1] - Z_POCKET
    walls["바퀴 돋을·턱"] = K.min_wall(K.D.man_slice(wheel_local(), 6.0))
    walls["걸쇠"] = K.min_wall(K.D.man_slice(catch_local(), 25.5))
    walls["캠"] = K.min_wall(K.D.man_slice(cam_local(), 26.0))
    walls["캠 앞판"] = K.min_wall(K.D.man_slice(cam_local(), 32.0))
    walls = {k: v for k, v in walls.items() if v is not None}
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())))
    # 16. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        if p["file"].endswith("bucket.stl"):
            badf &= np.abs(zc - (-B_BOT - B_HUB_R)) > 0.05      # 손잡이 가로 막대 밑(다리 사이를 걸쳐 뽑는 다리 놓기)
        a = float(ar[badf].sum())
        ok_ov &= a < 40.0
        rep.append(f"{p['file'][4:-4]} {a:.0f}")
    span = 2 * (B_RO_TOP - B_WALL)
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면이 거의 없음)", ok_ov and span <= 30.0,
                      "넓이(제곱 mm): " + ", ".join(rep) + f". 바구니 손잡이 가로 막대 밑은 다리 사이 {span:.0f} mm 를 걸쳐 뽑아요(30 mm 이하)"))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z) < 1e-6 for _, s, z in sizes), ", ".join(f"{n} {s:.0f}" for n, s, _ in sizes) + " mm"))
    # 17. 무대 안
    lows, xs = [], []
    for r in s_states:
        for nm, m in movers(r):
            b = m.bounding_box()
            if nm not in ("바구니", "동전"):
                lows.append(b[1])
            xs += [b[0], b[3]]
    lo = min(lows)
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", lo > K.BASE_TOP + 5 and min(xs) > K.BOARD_X[0] and max(xs) < K.BOARD_X[1],
                      f"바구니 말고 가장 낮은 부품이 바닥판 위 {lo - K.BASE_TOP:.1f} mm, 가로 {min(xs):.0f} ~ {max(xs):.0f}(뒤판 {K.BOARD_X[0]:.0f} ~ {K.BOARD_X[1]:.0f})"))
    GUIDE["simplify"] = [t.format(nc=N_COIN, my=M_WHEEL[1], lift=lift_of(a_rel), rc=RC, mr=M_ROPE_R, phi=-PHI0, pm=PSI_MAX) for t in SIMPLIFY]
    return rows


GUIDE["simplify"] = [t.format(nc=N_COIN, my=M_WHEEL[1], lift=53, rc=RC, mr=M_ROPE_R, phi=-PHI0, pm=PSI_MAX) for t in SIMPLIFY]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th = TH0
    Pa = P_abs()
    coins = coins_solid(0.0)
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.0),
        steps=[
            dict(text="꼬치를 표대로 잘라요(50·35·15 mm 1개씩, 25 mm 2개). 끈은 20 cm 로 잘라요. 무대는 똑바로 세워요.", add=[]),
            dict(text="L12 구멍에 50 mm 꼬치를 뒤에서 꼭 끼워 앞으로 44 mm 나오게 하고, L11 구멍에 15 mm 꼬치를 끼워 앞으로 9 mm 나오게 해요.",
                 add=[dict(kind="skewer", len=SK_AX[0], at=WHEEL_H, solid=_sk(*O, -K.BOARD_T, SK_AX[1])),
                      dict(kind="skewer", len=SK_REST[0], at=REST_H, solid=_sk(*REST, -K.BOARD_T, SK_REST[1]))]),
            dict(text="25 mm 꼬치 1개를 걸쇠 허브 구멍에 앞에서 꼭 끼워 앞면과 같게 해요. 꼬치를 바퀴 앞 오목한 자리 가운데 구멍에 넣고 뒤 돌기를 긴 구멍에 넣은 뒤, 바퀴 뒤로 나온 꼬치에 얇은 고리를 끼워요. "
                      "끈 한 끝을 홈 바닥 묶는 구멍에 꿰어 바퀴 뒤에서 매듭지어요. 바퀴를 돋을이 뒤판 쪽으로 가게 L12 에 끼우고, 뒤 턱이 L11 꼬치 왼쪽에 닿게 돌려 둬요.",
                 add=[dict(kind="print", file="086-wheel.stl", solid=wheel_solid(0.0)),
                      dict(kind="print", file="086-catch.stl", solid=catch_solid(0.0, 0.0)),
                      dict(kind="skewer", len=SK_PIN[0], at="걸쇠", solid=pin_solid(0.0, 0.0)),
                      dict(kind="ring", t=2, solid=pin_ring(0.0))]),
            dict(text="L8 구멍에 35 mm 꼬치를 꽂아요. 앞으로 29 mm 나와 걸쇠 꼬리가 닿는 멈춤 턱이 돼요.",
                 add=[dict(kind="skewer", len=SK_STOP[0], at=STOP_H, solid=_sk(*STOP, -K.BOARD_T, SK_STOP[1]))]),
            dict(text="남은 25 mm 꼬치를 캠 앞판 손잡이 구멍에 앞에서 꽂아 뒤끝을 판 뒷면과 같게 해요. 캠 혹이 뒤로 가게 캠을 L12 꼬치에 끼우고, 앞에 얇은 고리 1개를 캠과 0.5 mm 띄워 끼워요(꽉 누르면 캠이 바퀴를 문질러 끌어요).",
                 add=[dict(kind="print", file="086-cam.stl", solid=cam_solid(th)),
                      dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(th)),
                      dict(kind="ring", t=2, solid=_ring(*O, Z_PL[1]))]),
            dict(text=f"바퀴 왼쪽 아래 바닥판에 100원 동전 2개를 겹쳐 놓고 바구니를 얹어요. 끈을 바퀴 홈 왼쪽으로 내려 바구니 끈 구멍에 꿰고 팽팽하게 매요. 받친 동전 2개를 빼서 바구니에 넣고 1개를 더 넣으면(모두 {N_COIN}개) 끈이 약 3.5 mm 느슨해져요.",
                 add=[dict(kind="print", file="086-bucket.stl", solid=bucket_solid(0.0)),
                      dict(kind="buy", label="끈 20 cm", solid=rope_tube(0.0)),
                      dict(kind="buy", label="100원 동전", solid=coins)]),
            dict(text="손잡이를 시계 방향으로 천천히 돌려요. 캠이 걸쇠를 밀어 바퀴가 돌고 바구니가 올라가다가, 걸쇠 꼬리가 멈춤 턱에 닿으면 풀려 바구니가 툭 떨어져요.", add=[]),
        ])
