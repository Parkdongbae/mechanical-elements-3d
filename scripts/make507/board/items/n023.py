# 023 움직이는 풀리 전동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m023.ts, 설계표 docs/mm507-sheets/023.md 를 참고.
# 큰 풀리 D 를 손잡이로 돌리면 고무줄이 움직이는 풀리 P 를 돌려요. P 를 위아래로 밀어도 고무줄은 늘 팽팽해요:
# 장력 풀리 A(한 축에 헐거운 풀리 2장, 서로 반대로 돔)가 고무줄 사이에 끼어 있고, 줄로 매단 추 C(100원 동전 바구니)가 A 를 위로 당겨요.
# P 가 올라가면 A 도 같이 올라가고 C 는 내려가요(줄 길이가 일정).
# A·P 는 뒤판 구멍에 꼬치를 꽂을 수 없는 자리라 「받침판」(꼬치 둘로 뒤판에 걸고 위아래로 긴 홈을 낸 판)의 홈에 꼬치 축이 끼워져 미끄러져요.
# A 는 고무줄이 옆으로 0.3 N 쯤 끌어서, 홈이 한 판(4 mm)뿐이면 꼬치가 기울어 홈에 끼여(마찰이 추 무게보다 커져) 안 움직여요.
# 그래서 A 의 홈은 뒤 받침판과 앞 받침판 둘에 있고(풀리·걸이는 그 사이), 앞 받침판은 긴 다리 둘로 뒤 받침판에 이어 50 mm 꼬치에 끼워요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z = 뒤판 앞면에서 앞으로 잰 거리(앞면 = 0, 뒤판은 −6~0).
# (3D 모델의 z 는 뒤판 앞면이 −15 라서 모델 z + 15 = 이 파일의 z.)
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 23
NAME = "움직이는 풀리 전동"
MODEL = "m023"

# ═════════════════ 자리 ═════════════════
H_D, H_B1, H_B2 = "E9", "N15", "S15"          # 고정 축: 구동 풀리 D, 안내 풀리 B1·B2
H_MA, H_MP = ["L6", "L15"], ["O2", "O7"]      # 받침판을 거는 꼬치 구멍(A 받침판·P 받침판). A 쪽은 줄이 지나는 가로 24.4 에서 떨어진 L 줄
XD, YD = K.hole(H_D)                           # (−60, 100) ← 모델 (−65.5, 99)
XB1, YB = K.hole(H_B1)                         # (30, 160)  ← 모델 (21, 142.5)
XB2, _ = K.hole(H_B2)                          # (80, 160)  ← 모델 (69, 142.5)
MA = [K.hole(h) for h in H_MA]                 # (10, 70)·(10, 160)
MP = [K.hole(h) for h in H_MP]                 # (40, 30)·(40, 80)
MODEL_POS = dict(D=(-65.5, 99.0), P=(41.0, 54.0), A=(16.5, 109.5), B1=(21.0, 142.5), B2=(69.0, 142.5), C=73.5)

# ═════════════════ 풀리(V 홈) ═════════════════
GW = 1.2                                       # 홈 바닥 폭
DEPTH = 2.4                                    # 홈 깊이(45° 옆면: 받침 없이 뽑힘)
W = 10.0                                       # 모든 풀리 두께(홈 입구 6.0 + 날 2 + 2)
D_RO = 20.0                                    # 구동 풀리 D 바깥 반지름(3D 모델 18.5)
P_RO = 16.0                                    # 움직이는 풀리 P(3D 모델 15)
A_RO = 10.5                                    # 장력 풀리 A 두 장(3D 모델 9.5)
B_RO = 7.5                                     # 안내 풀리 B(줄용, 3D 모델 4.5)
SPOKE_W = 3.0
D_HUB, P_HUB = 7.0, 6.5
BAND_D = 2.0                                   # 둥근 고무줄 굵기(1.5~2.2 mm 가능)
ROPE_D = 1.5                                   # 줄 굵기(1.0~2.0 mm 가능)
ARM_R, ARM_W, ARM_T = 18.0, 10.0, 6.0          # D 손잡이 팔(축에서 꼬치 구멍까지 18 mm 이상)
HANDLE_LEN = 25


def seat(rb, d):
    """V 홈(45°)에 얹힌 둥근 줄·고무줄 가운데 반지름"""
    return rb - GW / 2 + d / 2 * math.sqrt(2)


D_RB, P_RB, A_RB, B_RB = D_RO - DEPTH, P_RO - DEPTH, A_RO - DEPTH, B_RO - DEPTH
RHO_D, RHO_P, RHO_A = seat(D_RB, BAND_D), seat(P_RB, BAND_D), seat(A_RB, BAND_D)   # 고무줄 경로 반지름
RHO_B = seat(B_RB, ROPE_D)                                                         # 줄 경로 반지름
XA = XB1 - RHO_B                                                                   # A 축 가로 = 줄이 곧게 B1 왼쪽으로 올라가는 자리
XP = 40.0                                                                          # P 축 가로(3D 모델 41)
XC = XB2 + RHO_B                                                                   # 추 C 가로(줄이 B2 오른쪽으로 내려오는 자리)

# ═════════════════ 오르내림 ═════════════════
YP_LO, YP_MID, YP_HI = 47.0, 55.0, 63.0        # P 축 높이 범위(3D 모델 46~62, ±8)
YA_LO, YA_HI = 90.0, 128.0                     # A 축이 홈에서 갈 수 있는 범위(앞 받침판 다리와 4 mm 이상 떨어짐)
YA_MID = 110.0
BASE_TOP = K.BASE_TOP

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
ZC = 21.5                                      # 고무줄·줄·풀리 가운데 면
Z0, Z1 = ZC - W / 2, ZC + W / 2                # D·P·B 풀리 16.5 ~ 26.5
SP_LEN = 16.0                                  # 스페이서(통)
PL_Z0, PL_Z1, FOOT = 4.0, 8.0, 4.0             # 받침판: 발 0~4, 판 4~8
FP_Z0, FP_Z1 = 37.0, 41.0                      # A 앞 받침판(두께 4). 뒤 받침판 앞면(8)에서 다리 29 mm 로 이어져요
FOOT_R_F = 5.5                                 # 앞 받침판 다리(통) 바깥 반지름
A1_Z0, A1_Z1 = 9.0, 19.0                       # A 뒤쪽 풀리
YK_Z0, YK_Z1 = 19.5, 23.5                      # A 걸이(두 풀리 사이)
A2_Z0, A2_Z1 = 24.0, 34.0                      # A 앞쪽 풀리
ZA = [(A1_Z0 + A1_Z1) / 2, (A2_Z0 + A2_Z1) / 2]    # 고무줄이 앉는 두 풀리의 가운데 면(14, 29)
SK_BACK = -K.BOARD_T                           # −6: 뒤판 뒷면
MOUNT_LEN = 20                                 # P 받침판 거는 꼬치
MOUNT_A_LEN = 50                               # A 받침판 거는 꼬치(앞 받침판까지: z −6 ~ 44)
SLIDE_LEN = 40                                 # P 미끄럼 축 꼬치: z 1 ~ 41
SLIDE_A_LEN = 45                               # A 미끄럼 축 꼬치: z 1 ~ 46(앞 받침판 홈을 지나 5 mm 나와요)
SLIDE_Z0 = 1.0
D_LEN, B_LEN = 45, 40                          # D 축 −6 ~ 39, B 축 −6 ~ 34
ARM_Z0 = Z1
ARM_Z1 = Z1 + ARM_T
KNOB_Z0 = ARM_Z0
KNOB_Z1 = KNOB_Z0 + HANDLE_LEN
YOKE_R = 14.5                                  # 걸이 눈 구멍이 A 축보다 얼마나 위인가
YOKE_T = YK_Z1 - YK_Z0
PLATE_HW = 7.0                                 # 받침판 반폭
FOOT_R = 6.0

# ═════════════════ 추 C ═════════════════
B_BOT, B_RIM = -31.5, -11.5                    # 바구니 바닥·입 둘레(줄 구멍 기준)
B_RO_TOP, B_RO_BOT, B_WALL, B_FLOOR = 15.0, 14.5, 2.0, 2.0
BAR_Z, HUB_R, EYE_R = 2.0, 4.2, 1.5
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_COIN = 7
G_ACC = 0.00981                                # N/g
YCE_MID = 85.0                                 # A 가 가운데(110)일 때 바구니 줄 구멍 높이
K_ROPE = YCE_MID + YA_MID                      # 줄 길이가 일정: y_C + y_A = 195
# 고무줄(재료 짐작)
EA_BAND = 5.0                                  # 둥근 고무줄 Ø2 의 「늘어남 100% 가정 힘」N (10% 늘어나면 0.5 N 쯤)
MU_BELT = 0.4                                  # 고무줄 ↔ 풀리 마찰계수(낮게)
MU_SLOT = 0.3
DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def vol(m):
    return float(m.volume())


def rod(x, y, z0, z1, d=None, seg=48):
    return mf.Manifold.cylinder(z1 - z0, (d or K.SKEWER_D) / 2, circular_segments=seg).translate((x, y, z0))


def ring_m(x, y, z0, t):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, circular_segments=48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, circular_segments=48).translate((0, 0, -1.0))).translate((x, y, z0))


def hull_line(pts, r, seg=16):
    """점 목록을 지나는 굵기 2r 인 관(공 이어 붙이기)"""
    m = None
    balls = [mf.Manifold.sphere(r, seg).translate(tuple(p)) for p in pts]
    for a, b in zip(balls, balls[1:]):
        c = mf.Manifold.batch_hull([a, b])
        m = c if m is None else m + c
    return m


# ═════════════════ 고무줄 경로 ═════════════════
def tangent(c1, r1, s1, c2, r2, s2):
    """원 1 에서 원 2 로 가는 접선(벨트가 도는 방향 s: 반시계 +1, 시계 −1). 접점 둘을 돌려준다"""
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    dist = math.hypot(dx, dy)
    k = s2 * r2 - s1 * r1
    phi = math.atan2(dy, dx) + math.acos(max(-1.0, min(1.0, k / dist)))
    lx, ly = math.cos(phi), math.sin(phi)
    return (c1[0] - s1 * r1 * lx, c1[1] - s1 * r1 * ly), (c2[0] - s2 * r2 * lx, c2[1] - s2 * r2 * ly)


def circles(yA, yP):
    """고무줄이 감기는 차례: D(시계) → A 뒤쪽 풀리(시계, 위를 넘음) → P(시계) → A 앞쪽 풀리(반시계) → D"""
    return [dict(c=(XD, YD), r=RHO_D, s=-1, z=ZC, nm="D"),
            dict(c=(XA, yA), r=RHO_A, s=-1, z=ZA[0], nm="A1"),
            dict(c=(XP, yP), r=RHO_P, s=-1, z=ZC, nm="P"),
            dict(c=(XA, yA), r=RHO_A, s=+1, z=ZA[1], nm="A2")]


def belt(yA, yP):
    """(둘레, 곧은 줄 4개[(시작, 끝)], 감긴 각 4개[rad])"""
    cs = circles(yA, yP)
    n = len(cs)
    ts = [tangent(cs[i]["c"], cs[i]["r"], cs[i]["s"], cs[(i + 1) % n]["c"], cs[(i + 1) % n]["r"], cs[(i + 1) % n]["s"]) for i in range(n)]
    total, arcs = 0.0, []
    for i, c in enumerate(cs):
        pin, pout = ts[i - 1][1], ts[i][0]
        a_in = math.atan2(pin[1] - c["c"][1], pin[0] - c["c"][0])
        a_out = math.atan2(pout[1] - c["c"][1], pout[0] - c["c"][0])
        d = ((a_out - a_in) * c["s"]) % (2 * math.pi)
        arcs.append(d)
        total += c["r"] * d
        a, b = ts[i]
        zi, zj = c["z"], cs[(i + 1) % n]["z"]
        total += math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (zj - zi) ** 2)
    return total, ts, arcs


def perim(yA, yP):
    return belt(yA, yP)[0]


L_MID = perim(YA_MID, YP_MID)                  # 가운데 자세에서 고무줄 고리 길이(늘어난 상태)


def solve_yA(yP, L=None):
    """벨트 길이가 L 이 되는 A 높이(A 가 오르면 길이가 늘어남)"""
    L = L_MID if L is None else L
    lo, hi = 80.0, 140.0
    for _ in range(50):
        mid = (lo + hi) / 2
        if perim(mid, yP) > L:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def pull_on_A(yA, yP):
    """고무줄 장력이 1 일 때 A 축(두 풀리)을 끄는 힘(fx, fy): 감긴 풀리마다 들어오는·나가는 두 가닥의 단위 벡터 합"""
    cs, ts = circles(yA, yP), belt(yA, yP)[1]
    fx = fy = 0.0
    for i in (1, 3):
        a, b = ts[i - 1]
        dx, dy = a[0] - b[0], a[1] - b[1]
        n = math.hypot(dx, dy)
        fx += dx / n
        fy += dy / n
        a, b = ts[i]
        dx, dy = b[0] - a[0], b[1] - a[1]
        n = math.hypot(dx, dy)
        fx += dx / n
        fy += dy / n
    return fx, fy


def belt_pts3(yA, yP, n_arc=14):
    """고무줄 가운데 선(3D): 감긴 호(풀리 가운데 면)와 곧은 줄(면을 옮겨 가는 선)"""
    cs = circles(yA, yP)
    _, ts, _ = belt(yA, yP)
    pts = []
    n = len(cs)
    for i, c in enumerate(cs):
        pin, pout = ts[i - 1][1], ts[i][0]
        a0 = math.atan2(pin[1] - c["c"][1], pin[0] - c["c"][0])
        a1 = math.atan2(pout[1] - c["c"][1], pout[0] - c["c"][0])
        d = ((a1 - a0) * c["s"]) % (2 * math.pi)
        for k in range(n_arc + 1):
            a = a0 + c["s"] * d * k / n_arc
            pts.append((c["c"][0] + c["r"] * math.cos(a), c["c"][1] + c["r"] * math.sin(a), c["z"]))
    return pts


def strands3(yA, yP):
    """곧은 줄 4개(3D 끝점 둘씩)와 이어진 풀리 이름"""
    cs = circles(yA, yP)
    _, ts, _ = belt(yA, yP)
    out = []
    for i, (a, b) in enumerate(ts):
        c0, c1 = cs[i], cs[(i + 1) % len(cs)]
        out.append(((a[0], a[1], c0["z"]), (b[0], b[1], c1["z"]), c0["nm"], c1["nm"]))
    return out


# ═════════════════ 줄·추 ═════════════════
def yE(yA):
    """A 걸이 눈구멍 높이"""
    return yA + YOKE_R


def yCe(yA):
    """바구니 줄 구멍 높이(줄 길이 일정: y_A + y_C = 상수)"""
    return K_ROPE - yA


def rope_pts(yA, n=12):
    """줄: A 걸이 눈 → 위로 B1 왼쪽 → 위쪽 호 → 가로 → B2 위쪽 호 → B2 오른쪽 → 아래 바구니 줄 구멍"""
    pts = [(XA, yE(yA), ZC), (XA, YB, ZC)]
    for k in range(1, n + 1):
        a = math.pi - (math.pi / 2) * k / n
        pts.append((XB1 + RHO_B * math.cos(a), YB + RHO_B * math.sin(a), ZC))
    for k in range(1, n + 1):
        a = math.pi / 2 - (math.pi / 2) * k / n
        pts.append((XB2 + RHO_B * math.cos(a), YB + RHO_B * math.sin(a), ZC))
    pts.append((XC, yCe(yA), ZC))
    return pts


def rope_len(yA):
    p = rope_pts(yA)
    return sum(math.dist(a, b) for a, b in zip(p, p[1:]))


# ═════════════════ 풀리 ═════════════════
def face2d(ro, hub=None, win=None, spokes=0, deg0=0.0):
    """풀리 앞모습(바퀴 + 바퀴살 창), 가운데 = 원점"""
    disc = Point(0, 0).buffer(ro, 96)
    if not win:
        return disc
    sp = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, ro + 1, SPOKE_W / 2), deg0 + 360.0 * k / spokes, (0, 0)) for k in range(spokes)])
    ring = Point(0, 0).buffer(win, 96).difference(Point(0, 0).buffer(hub, 96))
    return disc.difference(ring.difference(sp))


def pulley_solid(ro, hub=None, win=None, spokes=0, deg0=0.0):
    """뒷면이 바닥(z=0), 축은 z. 홈은 45° V(받침 없이 뽑힘). 가운데 구멍 = 도는 구멍"""
    rb, zm = ro - DEPTH, W / 2
    m = rev([(0, 0), (ro, 0), (ro, zm - GW / 2 - DEPTH), (rb, zm - GW / 2), (rb, zm + GW / 2), (ro, zm + GW / 2 + DEPTH), (ro, W), (0, W)])
    if win:
        sp = unary_union([affinity.rotate(box(0, -SPOKE_W / 2, ro + 1, SPOKE_W / 2), deg0 + 360.0 * k / spokes, (0, 0)) for k in range(spokes)])
        ring = Point(0, 0).buffer(win, 96).difference(Point(0, 0).buffer(hub, 96))
        m = m - K.prism(ring.difference(sp), -1, W + 1)
    return m - K.prism(K.turn_hole(), -1, W + 1)


D_WIN, P_WIN = D_RB - 2.5, P_RB - 2.5


def arm_plan():
    arm = LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48)
    return arm.difference(K.turn_hole()).difference(K.fit_hole(0, ARM_R))


def pulley_d():
    return pulley_solid(D_RO, D_HUB, D_WIN, 4, 45.0) + K.prism(arm_plan(), W, W + ARM_T)


def pulley_p():
    return pulley_solid(P_RO, P_HUB, P_WIN, 3, 90.0)


def pulley_a():
    return pulley_solid(A_RO)


def pulley_b():
    return pulley_solid(B_RO)


def spacer():
    """통(안지름 = 고리 구멍): 서서 뽑는다"""
    return mf.Manifold.cylinder(SP_LEN, K.RING_OD / 2, circular_segments=64) - mf.Manifold.cylinder(SP_LEN + 2, K.RING_D / 2, circular_segments=48).translate((0, 0, -1.0))


def yoke_plan():
    strap = box(-4.0, 0.0, 4.0, YOKE_R)
    boss = Point(0, YOKE_R).buffer(4.5, 48)
    hub = Point(0, 0).buffer(5.0, 48)
    return unary_union([hub, strap, boss]).difference(K.fit_hole(0, 0)).difference(Point(0, YOKE_R).buffer(1.5, 24))


def yoke():
    """눕혀 뽑는다(판 두께 4)"""
    return K.prism(yoke_plan(), 0, YOKE_T)


def asm_pulley(m, x, y, z0, deg=0.0):
    return m.rotate((0, 0, deg)).translate((x, y, z0))


# ═════════════════ 받침판 ═════════════════
SLOT_P = (XP, YP_LO, YP_HI)
SLOT_A = (XA, YA_LO, YA_HI)
PLATE_A = dict(cx=MA[0][0], y0=MA[0][1], y1=MA[1][1], slot=SLOT_A, holes=MA)
PLATE_P = dict(cx=MP[0][0], y0=MP[0][1], y1=MP[1][1], slot=SLOT_P, holes=MP)


def slot_shape(sl):
    sx, s0, s1 = sl
    return LineString([(sx, s0), (sx, s1)]).buffer(K.TURN_D / 2, 32)


def plate_plan(pl):
    sx, s0, s1 = pl["slot"]
    parts = [LineString([(pl["cx"], pl["y0"]), (pl["cx"], pl["y1"])]).buffer(PLATE_HW, 48),
             LineString([(sx, s0), (sx, s1)]).buffer(PLATE_HW, 48)]
    if abs(sx - pl["cx"]) > PLATE_HW:                     # 꼬치 구멍 줄과 홈이 떨어져 있으면 사이를 판으로 잇는다
        parts.append(box(min(sx, pl["cx"]), s0 - PLATE_HW, max(sx, pl["cx"]), s1 + PLATE_HW))
    body = unary_union(parts)
    for hx, hy in pl["holes"]:
        body = body.difference(K.fit_hole(hx, hy))
    return body.difference(slot_shape(pl["slot"]))


def plate_asm(pl):
    """조립 자리: 발 z 0~4(뒤판에 닿음), 판 4~8"""
    m = K.prism(plate_plan(pl), PL_Z0, PL_Z1)
    for hx, hy in pl["holes"]:
        m = m + K.prism(Point(hx, hy).buffer(FOOT_R, 48).difference(K.fit_hole(hx, hy)), 0, FOOT)
    return m


def plate_print(pl):
    """판 앞면(z 8)이 바닥, 발이 위로 서게 뒤집는다. 가운데를 원점으로"""
    cy = (pl["y0"] + pl["y1"]) / 2
    return plate_asm(pl).rotate((180, 0, 0)).translate((-pl["cx"], cy, PL_Z1))


def plate_front_asm(pl):
    """A 앞 받침판: 판 z 37~41, 다리(통) 둘이 뒤 받침판 앞면(z 8)까지 이어져요. 홈·꼬치 구멍은 뒤 받침판과 같은 자리"""
    m = K.prism(plate_plan(pl), FP_Z0, FP_Z1)
    for hx, hy in pl["holes"]:
        m = m + K.prism(Point(hx, hy).buffer(FOOT_R_F, 48).difference(K.fit_hole(hx, hy)), PL_Z1, FP_Z0)
    return m


def plate_front_print(pl):
    """판 앞면(z 41)이 바닥, 다리 둘이 위로 서게 뒤집는다. 가운데를 원점으로"""
    cy = (pl["y0"] + pl["y1"]) / 2
    return plate_front_asm(pl).rotate((180, 0, 0)).translate((-pl["cx"], cy, FP_Z1))


def plate_a_p():
    return plate_print(PLATE_A)


def plate_p_p():
    return plate_print(PLATE_P)


def plate_a_front_p():
    return plate_front_print(PLATE_A)


# ═════════════════ 바구니(추) ═════════════════
def teardrop(cx, cy, r):
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def prism_xz(g, y0, y1):
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


def basket_print():
    """입이 위, 바닥이 z = 0. 통 위에 ㅠ 모양 손잡이, 가로 막대 가운데에 줄 구멍(위가 뾰족한 눈물 모양)"""
    top = B_RIM - B_BOT
    outer = rev([(0, 0), (B_RO_BOT, 0), (B_RO_TOP, top), (0, top)], 96)
    cav = rev([(0, B_FLOOR), (B_RO_BOT - B_WALL, B_FLOOR), (B_RO_TOP - B_WALL, top + 0.2), (0, top + 0.2)], 96)
    barrel = outer - cav
    pz = -B_BOT
    legs = unary_union([box(sg * (B_RO_TOP - B_WALL), top - 0.4, sg * B_RO_TOP, pz - HUB_R + 0.4) for sg in (-1, 1)])
    bar2d = unary_union([legs, box(-B_RO_TOP, pz - HUB_R, B_RO_TOP, pz + 1.0), Point(0, pz).buffer(HUB_R, 64)])
    bar2d = bar2d.difference(teardrop(0, pz, EYE_R))
    return barrel + prism_xz(bar2d, -BAR_Z, BAR_Z)


def basket_asm(yeye, x=None):
    """줄 구멍 (x, yeye, ZC). 뽑는 자세(입 위) → 세운 자세(앞쪽 z 가 동전 면)"""
    m = basket_print().translate((0, 0, B_BOT)).rotate((-90, 0, 0))
    return m.translate((XC if x is None else x, yeye, ZC))


def coin_solid(yeye, i):
    y0 = yeye + B_BOT + B_FLOOR + i * COIN_T
    c = mf.Manifold.cylinder(COIN_T - 0.05, COIN_D / 2, COIN_D / 2, 64).rotate((-90, 0, 0))
    return c.translate((XC, y0 + 0.025, ZC))


def basket_mass():
    return vol(basket_print()) / 1000 * 1.24 * 0.55     # PLA, 채움 20%·벽 3겹 → 꽉 찬 것의 약 55%


def weight_n():
    return (basket_mass() + N_COIN * COIN_G) * G_ACC


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="023-pulley-d.stl", label="구동 풀리 D + 손잡이 팔(한 몸)", count=1, make=pulley_d,
         pose="뒷면(팔 반대쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음(홈이 45°)"),
    dict(file="023-pulley-p.stl", label="움직이는 풀리 P", count=1, make=pulley_p, pose="뒷면을 바닥에 놓고 뽑아요. 받침 필요 없음(홈이 45°)"),
    dict(file="023-pulley-a.stl", label="장력 풀리 A(같은 모양 2장)", count=2, make=pulley_a, pose="뒷면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="023-yoke.stl", label="A 걸이(줄 매는 눈이 달린 판)", count=1, make=yoke, pose="판을 눕혀서 뽑아요"),
    dict(file="023-pulley-b.stl", label="안내 풀리 B(줄용, 2개)", count=2, make=pulley_b, pose="뒷면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="023-spacer.stl", label="스페이서(속 빈 통 16 mm)", count=3, make=spacer, pose="서서 뽑아요"),
    dict(file="023-plate-a.stl", label="A 뒤 받침판(위아래로 긴 홈 + 발 둘)", count=1, make=plate_a_p, pose="판 앞면이 아래, 발이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="023-plate-p.stl", label="P 받침판(위아래로 긴 홈 + 발 둘)", count=1, make=plate_p_p, pose="판 앞면이 아래, 발이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="023-plate-a-front.stl", label="A 앞 받침판(위아래로 긴 홈 + 긴 다리 둘)", count=1, make=plate_a_front_p,
         pose="판 앞면이 아래, 긴 다리 둘이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="023-basket.stl", label="추 바구니 C(동전을 담는 통 + ㅠ 손잡이)", count=1, make=basket_print,
         pose="입이 위로 가게 바닥에 놓고 뽑아요. 손잡이 가로 막대는 다리처럼 걸쳐 뽑혀요(받침 없음)"),
]
SKEWERS = [
    dict(len=D_LEN, count=1, use="구동 풀리 D 축(뒤판 구멍에 꼭 끼움)", at=[H_D]),
    dict(len=SLIDE_A_LEN, count=1, use="A 미끄럼 축(앞뒤 받침판 홈에 끼움. 뒤판에는 꽂지 않음)", at=[]),
    dict(len=B_LEN, count=3, use="안내 풀리 B 축 2개(뒤판 구멍에 꼭 끼움) + P 미끄럼 축 1개(P 받침판 홈에 끼움)", at=[H_B1, H_B2]),
    dict(len=MOUNT_A_LEN, count=2, use="A 받침판 거는 긴 꼬치(뒤 받침판과 앞 받침판 둘 다 끼워요)", at=H_MA),
    dict(len=MOUNT_LEN, count=2, use="P 받침판 거는 꼬치", at=H_MP),
    dict(len=HANDLE_LEN, count=1, use="손잡이(D 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 11, 4: 2}
BUY = [("둥근 고무줄(굵기 2 mm 안팎, 둘레 약 40 cm: 풀리에 걸기 전 편 길이 약 20 cm)", "1개"),
       ("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "30 cm 1줄"),
       ("추: 100원 동전", f"{N_COIN}개")]

GUIDE = dict(
    principle="큰 풀리 D 를 손잡이로 돌리면 고무줄이 움직이는 풀리 P 를 돌려요. P 를 위아래로 밀면 D 와 P 사이 거리가 달라져서 고무줄이 느슨해지려 해요. "
              "그래서 두 풀리 사이에 장력 풀리 A 를 끼웠어요(장력은 고무줄을 팽팽하게 당기는 힘이에요). A 는 줄로 추 C(동전 바구니)에 매달려 있어서 늘 고무줄을 위로 당겨요. "
              "P 가 올라가면 A 도 올라가고 C 는 내려가요. 그래서 P 가 어디에 있든 고무줄이 팽팽해요. 풀리 크기가 달라서 P 가 D 보다 조금 더 빨리 돌아요(약 1.28배).",
    steps=[
        f"꼬치를 {D_LEN} mm 로 2개, {B_LEN} mm 로 3개, {MOUNT_A_LEN} mm 로 2개, {MOUNT_LEN} mm 로 2개, {HANDLE_LEN} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"A 뒤 받침판 만들기: 먼저 {SLIDE_A_LEN} mm 꼬치의 뒤끝에서 1 mm 안쪽에 2 mm 고리를 눌러 끼워요. 판을 뒤집어 뒷면이 보이게 들고, 그 꼬치의 앞쪽을 긴 홈에 뒤에서 앞으로 끼워서 고리가 홈에 걸리게 해요. "
        f"뒤판 L6·L15 구멍에 {MOUNT_A_LEN} mm 꼬치를 꼭 끼우고, 뒤 받침판 발 구멍(두 개)을 그 꼬치에 끼워 뒤판에 붙여요. 앞 받침판은 나중에 끼워요.",
        f"P 받침판은 한 장이에요. 홈에 {B_LEN} mm 꼬치와 2 mm 고리를 끼워서, 뒤판 O2·O7 구멍의 {MOUNT_LEN} mm 꼬치에 걸고 앞에서 2 mm 고리를 1개씩 눌러 끼워요.",
        f"고정 축 셋을 만들어요. E9 에 {D_LEN} mm 꼬치, N15·S15 에 {B_LEN} mm 꼬치를 뒤판 뒷면과 끝이 같게 꼭 끼워요. 세 꼬치에 스페이서를 하나씩 뒤판 앞면까지 밀어 넣어요.",
        "A 미끄럼 꼬치(뒤 받침판 홈에 끼워 둔 것)에 차례로 끼워요: 뒤쪽 풀리 A, 걸이(눈이 위로), 앞쪽 풀리 A, 2 mm 고리. 걸이만 꼬치에 꼭 끼고, 두 풀리는 헐겁게 돌아야 해요. "
        "P 축에는 4 mm 고리 2개를 판 앞면에 붙여 밀어 넣고, 풀리 P 를 끼운 다음 2 mm 고리를 끼워요.",
        f"A 앞 받침판 끼우기: 앞 받침판의 긴 다리 구멍 둘을 L6·L15 의 {MOUNT_A_LEN} mm 꼬치 끝에 맞춰요. 홈에는 A 미끄럼 꼬치의 앞 끝이 들어가게 해요. 다리가 뒤 받침판 앞면에 닿을 때까지 밀어요. "
        "다리 끝 앞에서 2 mm 고리를 1개씩 눌러 끼워요. 이제 A 꼬치가 앞뒤 두 판의 홈에서 잡혀요.",
        f"D 풀리는 팔이 앞으로 오게 끼우고 2 mm 고리를 끼워요. 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 앞에서 꽂아요. 안내 풀리 B 둘도 스페이서 앞에 끼우고 2 mm 고리를 끼워요.",
        f"추 바구니에 100원 동전 {N_COIN}개를 가로 막대 밑 틈으로 눕혀 넣어요.",
        "고무줄을 D 위쪽에서 A 뒤쪽 풀리 위를 넘겨 P 오른쪽 위로 감아요. P 를 한 바퀴 돌아 왼쪽에서 올라와 A 앞쪽 풀리를 넘고 D 아래로 돌아와요. "
        "끈은 A 걸이 눈에서 위로 올라가 안내 풀리 B 둘 중 N15 쪽 풀리 위를 넘고, 가로로 S15 쪽 풀리 위를 넘어 아래로 내려가 바구니 줄 구멍에 매요. P 를 홈 한가운데에 놓아요. A 도 홈 한가운데쯤 오게 해요. 바구니 바닥이 바닥판 위 4~5 cm 에 오도록 끈 길이를 맞춰 매요(눈구멍과 바구니 구멍 사이 약 18 cm).",
        "D 손잡이를 천천히 돌려요. 그 상태로 P 의 꼬치 끝을 잡고 위아래로 밀어 봐요. A 가 따라 오르내리고 추는 반대로 움직여요. 고무줄은 늘 팽팽해요.",
    ],
    ask=[
        "P 를 위로 밀면 A 와 추 C 는 어느 쪽으로 움직여요? P 를 8 mm 올리면 C 는 얼마나 내려올까요?",
        "추 바구니의 동전을 빼면 고무줄은 어떻게 될까요? 추가 너무 무거우면 어떻게 될까요?",
    ],
    simplify=[
        "3D 모델에서 P 는 저절로 위아래로 오가요. 여기서는 손으로 P 의 꼬치 끝을 잡고 밀어요(오르내림 ±8 mm 는 같아요).",
        "구멍 격자에 맞춰 자리를 옮겼어요. D 는 3D 모델보다 오른쪽으로 5.5 mm, 위로 1 mm 옮긴 E9, 안내 풀리 B 둘은 N15·S15(모델보다 위쪽·바깥쪽)예요. "
        "P·A 는 받침판 홈이라 거의 그대로예요(P 는 1 mm, A 는 오른쪽으로 8 mm). 추 C 는 오른쪽으로 12 mm 옮겼어요.",
        "P·A 는 뒤판 구멍에 못 꽂는 자리라서, 꼬치 둘로 뒤판에 거는 받침판의 긴 홈에 꼬치 축이 끼워져 미끄러져요(3D 모델의 안내 홈 상자 대신). 홈 뒤에는 고리를 달아 축이 앞으로 빠지지 않게 했어요.",
        "풀리 크기를 조금 키웠어요(D 37→40, P 30→32, A 19→21, B 9→15 mm, 지름). 고무줄이 둥근 줄이라 V 홈을 팠고, 줄을 거는 안내 풀리 B 도 같은 V 홈이에요.",
        "A 는 3D 모델처럼 한 축에 헐거운 풀리 2장이에요(서로 반대로 돌아요). 그 사이에 걸이를 끼워 줄을 매요. 풀리 폭은 모든 풀리 10 mm 로 같게 했어요.",
        "A 의 홈은 앞뒤 두 판에 있어요. 고무줄이 A 를 옆으로 당기는데, 홈이 한 판뿐이면 꼬치가 기울어 홈에 끼여서 추가 A 를 못 올려요. 풀리와 걸이를 두 판 사이에 두면 꼬치가 곧게 미끄러져요.",
        "추는 3D 모델의 상자 대신 100원 동전을 담는 바구니예요. 3D 모델의 벨트 무늬 표시는 없어요.",
    ],
    note="풀리는 뒷면을 바닥에 놓고 서서 뽑아요(홈이 45°라 받침이 필요 없어요). 받침판은 앞면을 바닥에 놓고 발이 위로 오게 뽑아요. 채움은 20% 이상, 벽은 3겹 이상. "
         "홈과 꼬치가 뻑뻑하면 홈 안쪽을 사포로 살짝 문질러요. 고무줄이 헛돌면 풀리 홈 바닥을 사포로 문질러요. "
         "꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 조립 상태(겹침 검사·입체 그림용) ═════════════════
def board_m():
    m = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for hx, hy in [XYH for XYH in (K.hole(h) for h in [H_D, H_B1, H_B2] + H_MA + H_MP)]:
        m = m - rod(hx, hy, -K.BOARD_T - 1, 1, K.FIT_D)
    return m


def base_m():
    return bx(-120, 120, 0, BASE_TOP, -33, 63)


def state(yP, yA=None, d_deg=0.0, a_deg=0.0):
    """모든 조각(이름 → 입체). A 높이는 벨트 길이가 일정하게 풀어요"""
    if yA is None:
        yA = solve_yA(yP)
    s = {}
    s["뒤판"], s["바닥판"] = board_m(), base_m()
    for k, (x, y) in enumerate(MA + MP):
        if k < len(MA):                                   # A 받침판: 긴 꼬치, 앞 받침판 앞에서 고리로 누름
            s[f"걸이꼬치{k}"] = rod(x, y, SK_BACK, SK_BACK + MOUNT_A_LEN)
            s[f"걸이고리{k}"] = ring_m(x, y, FP_Z1, 2.0)
        else:
            s[f"걸이꼬치{k}"] = rod(x, y, SK_BACK, SK_BACK + MOUNT_LEN)
            s[f"걸이고리{k}"] = ring_m(x, y, PL_Z1, 2.0)
    s["받침판A"], s["받침판P"], s["받침판A앞"] = plate_asm(PLATE_A), plate_asm(PLATE_P), plate_front_asm(PLATE_A)
    # A
    s["A꼬치"] = rod(XA, yA, SLIDE_Z0, SLIDE_Z0 + SLIDE_A_LEN)
    s["A뒷고리"] = ring_m(XA, yA, 2.0, 2.0)
    s["A풀리1"] = asm_pulley(pulley_a(), XA, yA, A1_Z0, a_deg)
    s["A걸이"] = yoke().translate((XA, yA, YK_Z0))
    s["A풀리2"] = asm_pulley(pulley_a(), XA, yA, A2_Z0, -a_deg)
    s["A앞고리"] = ring_m(XA, yA, A2_Z1 + 0.5, 2.0)
    # P
    s["P꼬치"] = rod(XP, yP, SLIDE_Z0, SLIDE_Z0 + SLIDE_LEN)
    s["P뒷고리"] = ring_m(XP, yP, 2.0, 2.0)
    s["P고리a"] = ring_m(XP, yP, PL_Z1, 4.0)
    s["P고리b"] = ring_m(XP, yP, PL_Z1 + 4.0, 4.0)
    s["P풀리"] = asm_pulley(pulley_p(), XP, yP, Z0, a_deg)
    s["P앞고리"] = ring_m(XP, yP, Z1 + 0.5, 2.0)
    # D
    s["D꼬치"] = rod(XD, YD, SK_BACK, SK_BACK + D_LEN)
    s["D스페이서"] = spacer().translate((XD, YD, 0))
    s["D풀리"] = asm_pulley(pulley_d(), XD, YD, Z0, d_deg)
    s["D앞고리"] = ring_m(XD, YD, ARM_Z1 + 0.5, 2.0)
    a = math.radians(d_deg + 90)
    s["손잡이꼬치"] = rod(XD + ARM_R * math.cos(a), YD + ARM_R * math.sin(a), KNOB_Z0, KNOB_Z1)
    # B
    for nm, hx in (("B1", XB1), ("B2", XB2)):
        s[f"{nm}꼬치"] = rod(hx, YB, SK_BACK, SK_BACK + B_LEN)
        s[f"{nm}스페이서"] = spacer().translate((hx, YB, 0))
        s[f"{nm}풀리"] = asm_pulley(pulley_b(), hx, YB, Z0)
        s[f"{nm}앞고리"] = ring_m(hx, YB, Z1 + 0.5, 2.0)
    s["바구니"] = basket_asm(yCe(yA))
    return s


# ═════════════════ 그림 ═════════════════
def d_face(deg=0.0, x=XD, y=YD):
    g = unary_union([face2d(D_RO, D_HUB, D_WIN, 4, 45.0), arm_plan_face()])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y)


def arm_plan_face():
    return LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48).difference(K.turn_hole()).difference(K.fit_hole(0, ARM_R))


def p_face(y, x=XP):
    return affinity.translate(face2d(P_RO, P_HUB, P_WIN, 3, 90.0).difference(K.turn_hole()), x, y)


def a_face(y, x=XA):
    return affinity.translate(face2d(A_RO).difference(K.turn_hole()), x, y)


def b_face(x):
    return affinity.translate(face2d(B_RO).difference(K.turn_hole()), x, YB)


def yoke_face(y, x=XA):
    return affinity.translate(yoke_plan(), x, y)


def bucket_shape():
    """바구니 앞모습(줄 구멍 = 원점)"""
    barrel = Polygon([(-B_RO_TOP, B_RIM), (B_RO_TOP, B_RIM), (B_RO_BOT, B_BOT), (-B_RO_BOT, B_BOT)])
    legs = [box(sg * (B_RO_TOP - B_WALL), B_RIM, sg * B_RO_TOP, -HUB_R) for sg in (-1, 1)]
    bar = unary_union([box(-B_RO_TOP, -HUB_R, B_RO_TOP, 1.0), Point(0, 0).buffer(HUB_R, 48)])
    return unary_union([barrel, bar] + legs).difference(Point(0, 0).buffer(EYE_R, 24))


def bucket_front(yeye):
    return affinity.translate(bucket_shape(), XC, yeye)


def coins_front(yeye, n=N_COIN):
    y0 = yeye + B_BOT + B_FLOOR
    return unary_union([box(XC - COIN_D / 2, y0 + i * COIN_T + 0.05, XC + COIN_D / 2, y0 + (i + 1) * COIN_T - 0.05) for i in range(n)])


def plate_face(pl):
    return plate_plan(pl).union(unary_union([Point(hx, hy).buffer(FOOT_R, 32).difference(K.fit_hole(hx, hy)) for hx, hy in pl["holes"]]))


def belt_line(yA, yP):
    p = belt_pts3(yA, yP)
    return [(x, y) for x, y, _ in p] + [(p[0][0], p[0][1])]


def draw_assembly():
    f = K.Fig(1020, 1420)
    f.at(500, 890, 4.6)
    f.text(20, 26, "023 움직이는 풀리 전동 — 뒤판 앞에서 본 모습(세워 놓은 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 빨간 선 = 고무줄, 갈색 선 = 끈, 회색 = 동전 추, 파란 이름 = 꼬치를 꽂는 구멍. P 가 가운데(55 mm)일 때예요. 빨간 화살표 = 움직이는 방향(P 를 올리면 A 도 올라가고 추 C 는 내려가요)", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("B", "U"))
    f.path(box(xa, 0, xb, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    yP, yA = YP_MID, solve_yA(YP_MID)
    # 받침판(뒤쪽) + 홈
    for pl in (PLATE_A, PLATE_P):
        f.printed(plate_face(pl), 0.85)
    for pl in (PLATE_A, PLATE_P):
        f.path(slot_shape(pl["slot"]), "#fff8ec", "#9a3412", 0.9)
    for (x, y), nm in zip(MA + MP, H_MA + H_MP):
        f.path(Point(x, y).buffer(K.RING_OD / 2, 32), "#ffffff", "#c2410c", 1.0, 0.9)
        if nm == "L15":
            f.skewer_end(x, y, "", dy=0)
            f.text(x - 7.5, y - 1.2, nm, "hn", "end")
        else:
            f.skewer_end(x, y, nm, dy=-8.0)
    # 풀리·벨트
    f.printed(p_face(yP))
    f.path(Point(XP, yP).buffer(P_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(d_face())
    f.path(Point(XD, YD).buffer(D_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.polyline(belt_line(yA, yP), "#b91c1c", 2.0)
    f.printed(a_face(yA))
    f.printed(yoke_face(yA))
    for hx in (XB1, XB2):
        f.printed(b_face(hx))
    # 줄·추
    rp = rope_pts(yA)
    f.polyline([(x, y) for x, y, _ in rp], "#8b5a2b", 1.8)
    f.printed(bucket_front(yCe(yA)))
    f.path(coins_front(yCe(yA)), "#cbd5e1", "#475569", 0.8)
    # 꼬치 끝
    for pt, nm in ((K.hole(H_D), H_D), (K.hole(H_B1), H_B1), (K.hole(H_B2), H_B2)):
        f.path(Point(*pt).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
        f.skewer_end(pt[0], pt[1], nm, dy=-8.0)
    f.skewer_end(XA, yA, None, dy=0)
    f.skewer_end(XP, yP, None, dy=0)
    f.skewer_end(XD, YD + ARM_R, None, dy=0)
    # 움직임 표시
    f.arc_arrow(XD, YD, D_RO + 3.5, 150, 30)
    f.text(XD, YD + D_RO + 6.5, "시계 방향으로 돌려요", "s")
    f.line(XP + P_RO + 7, YP_LO, XP + P_RO + 7, YP_HI, "arr", True, True)
    f.text(XP + P_RO + 9, 49.0, "손으로 밀어요", "s", "start")
    f.text(XP + P_RO + 9, 44.5, f"위아래 {YP_HI - YP_LO:g} mm", "s", "start")
    ax_ = XA - PLATE_HW - 3
    f.line(ax_, a_lo_ := solve_yA(YP_LO), ax_, solve_yA(YP_HI), "arr", True, True)
    cx_ = XC + B_RO_TOP + 5
    f.line(cx_, yCe(solve_yA(YP_LO)), cx_, yCe(solve_yA(YP_HI)), "arr", True, True)
    # 이름표
    f.label(XD - D_RO * 0.7, YD - D_RO * 0.7, -92, 68, "구동 풀리 D(손잡이)", anchor="start")
    f.label(XP + P_RO - 2, yP - 7, 66, 37, "움직이는 풀리 P", anchor="start")
    f.label(XA - A_RO + 1, yA - 6, 6, 80, "장력 풀리 A(2장)", anchor="end")
    f.label(XA, YA_HI + 2, -4, 138, "받침판 홈(A). 같은 판이 풀리 앞에도 있어요", anchor="end")
    f.label(XB1 - 6, YB + 7, 14, 169, "안내 풀리 B", anchor="end")
    f.label(XC + 3, yCe(yA) - 24, 98, 30, f"추 C(동전 {N_COIN}개)", anchor="end")
    f.label(-20, YD + RHO_D + 0.5, -34, 126, "고무줄", anchor="end")
    f.label(XB1 + 25, YB + RHO_B, 52, 172, "끈", anchor="start")
    f.label(XP, 38, 6, 26, "받침판 홈(P)", anchor="end")
    # 옆모습: D 축·A 축(왼쪽이 뒤판, 가로 = 앞뒤)
    sc = 5.2
    f.text(20, 940, "옆에서 본 모습(왼쪽이 뒤판, 가로 = 앞뒤, 세로 = 위아래)", "t", "start", px=True)
    bf = 0.0
    f.text(40, 968, "D 축(E9) — 구동 풀리와 손잡이", "s", "start", px=True)
    f.at(60 + 6 * sc, 1150, sc)
    f.path(box(-K.BOARD_T, -22, bf, 30), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SK_BACK, -2.6, SK_BACK + D_LEN, 2.6), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(0, -5, SP_LEN, 5), 1.0, sw=0.9)
    f.printed(box(Z0, -D_RO, Z1, D_RO))
    f.printed(box(ARM_Z0, -5, ARM_Z1, ARM_R + 5))
    f.path(box(KNOB_Z0, ARM_R - K.SKEWER_D / 2, KNOB_Z1, ARM_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(ARM_Z1 + 0.5, -5, ARM_Z1 + 2.5, 5), 1.0, sw=0.9)
    f.path(box(SK_BACK, -2.6, 0, 2.6), "#d9b47a", "#6b4f2a", 0.9)
    f.text(-3, 25.5, "뒤판", "s")
    f.text(SP_LEN / 2, -8.5, "스페이서 16", "s")
    f.text(ZC, -D_RO - 3.5, "D 10", "s")
    f.text(ARM_Z1 + 4, ARM_R + 8.5, "손잡이 꼬치 25", "s", "start")
    f.text(ARM_Z1 + 3.5, -8.5, "고리 2", "s", "start")
    f.text(ARM_Z0 + 1, ARM_R - 7.5, "팔 6", "s", "start")
    f.text(40, 8.5, "축 꼬치 45", "s", "start")
    f.at(540 + 6 * sc, 1150, sc)
    f.text(-6, 30.5, "", "s")
    f.raw(f'<text x="520" y="968" font-size="11" fill="#334155">A 축 — 받침판 홈에서 미끄러지는 축(뒤판 구멍 밖)</text>')
    f.path(box(-K.BOARD_T, -22, bf, 30), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(SLIDE_Z0, -2.6, SLIDE_Z0 + SLIDE_A_LEN, 2.6), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(2.0, -5, 4.0, 5), 1.0, sw=0.9)
    f.printed(box(PL_Z0, -18, PL_Z1, 18))
    for yy in (-18, 12):
        f.printed(box(0, yy, FOOT, yy + 6))
    f.printed(box(FP_Z0, -18, FP_Z1, 18))
    f.printed(box(PL_Z1, -18, FP_Z0, -12))
    f.printed(box(PL_Z1, 12, FP_Z0, 18))
    f.printed(box(FP_Z1, -20, FP_Z1 + 2.0, -10), 1.0, sw=0.9)
    f.printed(box(FP_Z1, 10, FP_Z1 + 2.0, 20), 1.0, sw=0.9)
    f.printed(box(A1_Z0, -A_RO, A1_Z1, A_RO))
    f.printed(box(YK_Z0, -5, YK_Z1, YOKE_R + 4.5))
    f.printed(box(A2_Z0, -A_RO, A2_Z1, A_RO))
    f.printed(box(A2_Z1 + 0.5, -5, A2_Z1 + 2.5, 5), 1.0, sw=0.9)
    f.text(-3, 25.5, "뒤판", "s")
    f.text(PL_Z0 + 2, -21.5, "뒤 받침판 4", "s", "start")
    f.text(FP_Z0 - 2, -21.5, "앞 받침판 4(앞에 고리 2)", "s", "start")
    f.text((PL_Z1 + FP_Z0) / 2, -25.5, "긴 다리(통)", "s")
    f.text(A1_Z0 + 5, -A_RO - 3.5, "A 10", "s")
    f.text(A2_Z0 + 5, -A_RO - 3.5, "A 10", "s")
    f.text(YK_Z0 + 2, YOKE_R + 8.5, "걸이 4", "s")
    f.text(A2_Z1 + 1.5, YOKE_R + 8.5, "고리 2", "s")
    f.text(47, 8.6, "꼬치 45", "s", "start")
    # 범례
    x0 = 20
    y = 1290
    for ln in ["꼬치 자르기", f"{D_LEN} mm × 2 (E9: D 축, 받침판 홈: A 축)", f"{B_LEN} mm × 3 (N15·S15: B 축 2, 받침판 홈: P 축)",
               f"{MOUNT_A_LEN} mm × 2 (A 받침판 거는 꼬치: L6, L15), {MOUNT_LEN} mm × 2 (P 받침판: O2, O7)", f"{HANDLE_LEN} mm × 1 (손잡이)",
               "고리: 4 mm × 2, 2 mm × 11", f"고무줄 1개(둘레 약 40 cm), 끈 30 cm, 100원 동전 {N_COIN}개",
               "D 를 시계 방향으로 돌리면 P 도 시계 방향, 장력 풀리 A 의 두 장은 서로 반대로 돌아요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 17
    return f.save("023-assembly.svg", "023 움직이는 풀리 전동 조립")


def draw_parts():
    f = K.Fig(1020, 1340)
    f.text(20, 26, "023 움직이는 풀리 전동 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 구동 풀리 D(앞모습)
    f.at(170, 235, 3.6)
    title(170, 85, "구동 풀리 D + 팔(1개)")
    f.printed(face2d(D_RO, D_HUB, D_WIN, 4, 45.0).difference(K.turn_hole()))
    f.printed(arm_plan_face())
    f.path(Point(0, ARM_R).buffer(K.FIT_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, 0).buffer(D_RB, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.dimension(-D_RO, -D_RO - 4.5, D_RO, -D_RO - 4.5, f"Ø{2 * D_RO:g}", off=(0, 12))
    f.label(D_HUB * 0.7, -D_HUB * 0.7, 18, -12, f"축 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.label(0, ARM_R, 8, ARM_R + 8, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", anchor="start")
    # 풀리 단면(홈)
    f.at(480, 190, 11.0)
    title(480, 85, "풀리 테두리 단면(홈)")
    prof = Polygon([(-W / 2, -1.0), (W / 2, -1.0), (W / 2, DEPTH), (W / 2 - 2, DEPTH), (GW / 2, 0), (-GW / 2, 0), (-W / 2 + 2, DEPTH), (-W / 2, DEPTH)])
    f.printed(prof)
    f.path(Point(0, seat(0, BAND_D)).buffer(BAND_D / 2, 32), "#b91c1c", "#7f1d1d", 0.8)
    f.label(0.8, 1.2, 4.6, 4.6, "고무줄 Ø2", anchor="start")
    f.dimension(-W / 2 - 0.5, 0, -W / 2 - 0.5, DEPTH, f"깊이 {DEPTH:g}", off=(-18, 0))
    f.dimension(-GW / 2, -1.9, GW / 2, -1.9, f"바닥 {GW:g}", off=(0, 12))
    f.dimension(-W / 2 + 2, DEPTH + 1.6, W / 2 - 2, DEPTH + 1.6, f"입구 {GW + 2 * DEPTH:g}", off=(0, -8))
    f.text(0, -6.0, f"두께 {W:g} mm. 홈 옆면이 45° 라 받침 없이 뽑혀요", "s")
    # P, A, B 앞모습
    f.at(780, 235, 3.6)
    title(780, 85, "움직이는 풀리 P(1개)")
    f.printed(face2d(P_RO, P_HUB, P_WIN, 3, 90.0).difference(K.turn_hole()))
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-P_RO, -P_RO - 4.0, P_RO, -P_RO - 4.0, f"Ø{2 * P_RO:g}", off=(0, 12))
    f.at(150, 520, 4.4)
    title(150, 395, "장력 풀리 A(2장)")
    f.printed(face2d(A_RO).difference(K.turn_hole()))
    f.dimension(-A_RO, -A_RO - 3.5, A_RO, -A_RO - 3.5, f"Ø{2 * A_RO:g}", off=(0, 12))
    f.at(330, 520, 4.4)
    title(330, 395, "안내 풀리 B(2개)")
    f.printed(face2d(B_RO).difference(K.turn_hole()))
    f.dimension(-B_RO, -B_RO - 3.5, B_RO, -B_RO - 3.5, f"Ø{2 * B_RO:g}", off=(0, 12))
    # 걸이
    f.at(510, 540, 5.4)
    title(510, 395, "A 걸이(1개)")
    f.printed(yoke_plan())
    f.path(Point(0, 0).buffer(K.FIT_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, YOKE_R).buffer(1.5, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(7.0, 0, 7.0, YOKE_R, f"{YOKE_R:g}", off=(16, 0))
    f.label(0, YOKE_R, 9, YOKE_R + 6, "줄 구멍 Ø3", anchor="start")
    f.text(0, -8.0, f"판 두께 {YOKE_T:g}, 눕혀서 뽑아요", "s")
    # 스페이서
    f.at(670, 540, 6.0)
    title(670, 395, "스페이서(3개)")
    f.printed(box(-5, 0, -K.RING_D / 2, SP_LEN))
    f.printed(box(K.RING_D / 2, 0, 5, SP_LEN))
    f.dimension(-7.0, 0, -7.0, SP_LEN, f"{SP_LEN:g}", off=(-14, 0))
    f.dimension(-5, -2.0, 5, -2.0, "Ø10", off=(0, 12))
    f.text(0, SP_LEN + 3.2, f"속 구멍 Ø{K.RING_D:g}", "s")
    # 바구니
    f.at(890, 470, 4.0)
    title(890, 395, "추 바구니 C(1개)")
    f.printed(bucket_shape())
    f.path(affinity.translate(coins_front(0.0), -XC, 0), "#cbd5e1", "#475569", 0.8)
    f.path(Point(0, 0).buffer(EYE_R, 24), "#ffffff", "#9a3412", 1.0)
    f.dimension(-B_RO_TOP, B_BOT - 3, B_RO_TOP, B_BOT - 3, f"Ø{2 * B_RO_TOP:g}", off=(0, 12))
    f.label(0, 0, 8, 7, "줄 구멍 Ø3", anchor="start")
    f.label(-B_RO_TOP + 4, (B_RIM - HUB_R) / 2, -20, -4, "동전 넣는 틈", anchor="end")
    f.text(0, B_BOT - 11, f"벽·바닥 {B_WALL:g} mm, 안지름 {2 * (B_RO_BOT - B_WALL):g}~{2 * (B_RO_TOP - B_WALL):g}", "s")
    # 받침판 둘
    f.at(150, 920, 3.3)
    cy_a = (PLATE_A["y0"] + PLATE_A["y1"]) / 2
    title(150, 700, "A 받침판(앞모습, 뒤판용·앞판용 같은 모양)")
    ga = affinity.translate(plate_face(PLATE_A), -PLATE_A["cx"], -cy_a)
    f.printed(ga)
    ha = [(hx - PLATE_A["cx"], hy - cy_a) for hx, hy in PLATE_A["holes"]]
    f.path(affinity.translate(slot_shape(PLATE_A["slot"]), -PLATE_A["cx"], -cy_a), "#ffffff", "#9a3412", 1.0)
    for hx, hy in ha:
        f.path(Point(hx, hy).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    xl_a, xr_a = plate_face(PLATE_A).bounds[0] - PLATE_A["cx"], plate_face(PLATE_A).bounds[2] - PLATE_A["cx"]
    f.dimension(xr_a + 3, -(PLATE_A["y1"] - PLATE_A["y0"]) / 2, xr_a + 3, (PLATE_A["y1"] - PLATE_A["y0"]) / 2,
                f"구멍 사이 {PLATE_A['y1'] - PLATE_A['y0']:g}", off=(30, 4))
    f.dimension(xl_a, -(PLATE_A["y1"] - PLATE_A["y0"]) / 2 - FOOT_R - 2.5, xr_a, -(PLATE_A["y1"] - PLATE_A["y0"]) / 2 - FOOT_R - 2.5, f"{xr_a - xl_a:.1f}", off=(0, 12))
    sx, s0, s1 = PLATE_A["slot"]
    f.dimension(-PLATE_HW - 4, s0 - cy_a, -PLATE_HW - 4, s1 - cy_a, f"홈 {s1 - s0 + K.TURN_D:.1f}", off=(-24, 4))
    f.at(440, 920, 3.3)
    cy_p = (PLATE_P["y0"] + PLATE_P["y1"]) / 2
    title(440, 700, "P 받침판(앞모습)")
    f.printed(affinity.translate(plate_face(PLATE_P), -PLATE_P["cx"], -cy_p))
    f.path(affinity.translate(slot_shape(PLATE_P["slot"]), -PLATE_P["cx"], -cy_p), "#ffffff", "#9a3412", 1.0)
    for hx, hy in PLATE_P["holes"]:
        f.path(Point(hx - PLATE_P["cx"], hy - cy_p).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    sx, s0, s1 = PLATE_P["slot"]
    f.dimension(PLATE_HW + 3, -(PLATE_P["y1"] - PLATE_P["y0"]) / 2, PLATE_HW + 3, (PLATE_P["y1"] - PLATE_P["y0"]) / 2,
                f"구멍 사이 {PLATE_P['y1'] - PLATE_P['y0']:g}", off=(30, 4))
    f.dimension(-PLATE_HW - 4, s0 - cy_p, -PLATE_HW - 4, s1 - cy_p, f"홈 {s1 - s0 + K.TURN_D:.1f}", off=(-24, 4))
    # 받침판 옆모습(위: 뒤 받침판, 아래: A 앞 받침판)
    title(790, 700, "받침판 옆모습(왼쪽이 뒤판 쪽)")
    f.at(620, 800, 7.0)
    f.text(0, 17.5, "뒤 받침판(A·P)", "s", "start")
    f.printed(box(0, 0, FOOT, 12))
    f.printed(box(PL_Z0, 0, PL_Z1, 12))
    f.printed(box(0, 0, PL_Z1, 0.01))
    f.dimension(0, -1.5, FOOT, -1.5, f"발 {FOOT:g}", off=(0, 12))
    f.dimension(PL_Z0, 13.5, PL_Z1, 13.5, f"판 {PL_Z1 - PL_Z0:g}", off=(0, -6))
    f.text(PL_Z1 + 2, 6, "홈 뒤에서 2 mm 고리가 걸려요(틈 4 mm)", "s", "start")
    f.at(620, 960, 7.0)
    f.text(PL_Z1, 17.5, "A 앞 받침판(긴 다리 둘)", "s", "start")
    f.printed(box(PL_Z1, 0, FP_Z0, 2 * FOOT_R_F))
    f.printed(box(FP_Z0, 0, FP_Z1, 12))
    f.dimension(PL_Z1, -1.5, FP_Z0, -1.5, f"긴 다리 {FP_Z0 - PL_Z1:g}", off=(0, 12))
    f.dimension(FP_Z0, 13.5, FP_Z1, 13.5, f"판 {FP_Z1 - FP_Z0:g}", off=(0, -6))
    f.text(PL_Z1 + 1, 2 * FOOT_R_F + 2.0, f"다리 바깥 Ø{2 * FOOT_R_F:g}", "s", "start")
    # 표
    y = 1150
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{D_LEN} mm × 2  D 축 + A 미끄럼 축", f"{B_LEN} mm × 3  B 축 둘 + P 미끄럼 축", f"{MOUNT_A_LEN} mm × 2  A 받침판 거는 꼬치",
              f"{MOUNT_LEN} mm × 2  P 받침판 거는 꼬치", f"{HANDLE_LEN} mm × 1  손잡이", "자른 끝은 사포로 다듬어요", "", "멈춤 고리(공용)", "4 mm × 2개, 2 mm × 11개"]),
        (480, ["사서 쓰는 것", "고무줄 1개: 둥근 것(굵기 2 mm 안팎), 둘레 약 40 cm", f"끈 30 cm: 지름 1.5 mm 안팎 면실 끈", f"100원 동전 {N_COIN}개(추)", "",
               "뽑을 부품 14개", "D 1, P 1, A 2, B 2, 걸이 1, 스페이서 3, 받침판 3(뒤 2, 앞 1), 바구니 1"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 17 * i, ln, "s", "start", px=True)
    return f.save("023-parts.svg", "023 움직이는 풀리 전동 부품")


def draw_steps():
    base = box(-107, 5.5, 107, BASE_TOP)
    yP, yA = YP_MID, solve_yA(YP_MID)
    rings = lambda pts: [Point(x, y).buffer(K.RING_OD / 2, 48) for x, y in pts]
    pa, pp = plate_face(PLATE_A), plate_face(PLATE_P)
    slot_a, slot_p = slot_shape(SLOT_A), slot_shape(SLOT_P)
    fixed = [Point(*K.hole(h)).buffer(K.RING_OD / 2, 48) for h in (H_D, H_B1, H_B2)]
    pl_all = [pa.difference(slot_a), pp.difference(slot_p)]
    pa_front = pa.difference(slot_a)
    pa_line = pa.boundary.buffer(0.5)                         # 풀리 앞에 있는 앞 받침판은 가는 윤곽선만
    wheels = [a_face(yA), yoke_face(yA), p_face(yP)]
    dpl = d_face()
    bs = [b_face(XB1), b_face(XB2)]
    band = LineString(belt_line(yA, yP)).buffer(1.0)
    rope = LineString([(x, y) for x, y, _ in rope_pts(yA)]).buffer(0.8)
    bkt = [bucket_front(yCe(yA))]
    coin = [coins_front(yCe(yA))]
    ax_a = [("뒤판", K.BOARD_T, "board"), ("틈(고리 2)", FOOT, "gap"), ("판", PL_Z1 - PL_Z0, "new")]
    steps = [
        dict(cap=f"긴 꼬치({MOUNT_A_LEN} mm) 둘을 L6·L15 에 꽂고, A 뒤 받침판을 끼워요. 홈에는 {SLIDE_A_LEN} mm 꼬치를 먼저 끼워 둬요(뒤끝에 2 mm 고리).",
             new=[pa], old=[base], sk=H_MA, stack=ax_a, stack_title="A 뒤 받침판 옆모습(왼쪽 뒤판 → 오른쪽 앞)"),
        dict(cap=f"P 받침판은 O2·O7 의 {MOUNT_LEN} mm 꼬치에 끼우고 2 mm 고리 2개로 눌러요. 홈에는 {B_LEN} mm 꼬치를 먼저 끼워 둬요.",
             new=[pp], old=[base, pa], sk=H_MP, stack=ax_a, stack_title="P 받침판 옆모습"),
        dict(cap=f"E9 에 {D_LEN} mm, N15·S15 에 {B_LEN} mm 꼬치를 꼭 끼우고 스페이서를 하나씩 뒤판 앞면까지 밀어 넣어요.",
             new=fixed, old=[base, pa, pp], sk=[H_D], sk_old=H_MA + H_MP,
             text=[(XB1, YB - 13.0, "N15"), (XB2, YB - 13.0, "S15")],
             stack=[("뒤판", K.BOARD_T, "board"), ("스페이서 16", SP_LEN, "new"), ("틈", 0.5, "gap")], stack_title="고정 축 옆모습"),
        dict(cap="A 축에는 뒤쪽 풀리 A, 걸이(눈이 위로), 앞쪽 풀리 A 를 차례로 끼우고 2 mm 고리를 끼워요. P 축에는 4 mm 고리 2개, 풀리 P, 2 mm 고리를 끼워요.",
             new=wheels, old=[base] + fixed + pl_all, sk_old=H_MA + H_MP + [H_D, H_B1, H_B2],
             stack=[("판", PL_Z1 - PL_Z0, "old"), ("A 10", W, "new"), ("걸이 4", YOKE_T, "new"), ("A 10", W, "new"), ("고리2", 2, "ring")], stack_title="A 축 옆모습"),
        dict(cap=f"A 앞 받침판: 긴 다리 구멍 둘을 L6·L15 꼬치 끝에, 홈을 A 꼬치 앞 끝에 끼워 뒤 받침판에 닿게 밀고, 앞에서 2 mm 고리 2개로 눌러요.",
             new=[pa_front], old=[base] + fixed + pl_all + wheels, sk_old=H_MA + H_MP + [H_D, H_B1, H_B2],
             stack=[("뒤 판", PL_Z1 - PL_Z0, "old"), ("A·걸이·A", 2 * W + YOKE_T, "old"), ("고리", 2, "ring"), ("앞 판", FP_Z1 - FP_Z0, "new"), ("고리2", 2, "ring")],
             stack_title="A 축 옆모습(앞 받침판 끼운 뒤)"),
        dict(cap=f"D 풀리를 팔이 앞으로 오게 끼우고 2 mm 고리를 끼워요. 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 꽂고, 안내 풀리 B 둘도 끼워 2 mm 고리로 막아요.",
             new=[dpl] + bs + [Point(XD, YD + ARM_R).buffer(K.SKEWER_D / 2 + 0.4, 32)], old=[base] + fixed + pl_all + [pa_line] + wheels, sk_old=H_MA + H_MP + [H_D, H_B1, H_B2],
             stack=[("뒤판", K.BOARD_T, "board"), ("스페이서", SP_LEN, "old"), ("", 0.5, "gap"), ("D 10", W, "new"), ("팔 6", ARM_T, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")], stack_title="D 축 옆모습"),
        dict(cap=f"추 바구니에 100원 동전 {N_COIN}개를 가로 막대 밑 틈으로 눕혀 넣어요.",
             new=bkt + coin, old=[base, dpl] + bs + wheels + fixed + pl_all + [pa_line], sk_old=H_MA + H_MP + [H_D, H_B1, H_B2]),
        dict(cap="고무줄을 D → 위 A 의 뒤쪽 풀리 → P 오른쪽 위 → P 한 바퀴 → A 앞쪽 풀리 → D 아래로 걸어요. 끈은 A 걸이 → B1 → B2 → 바구니 줄 구멍으로 매요.",
             new=[band, rope], old=[base, dpl] + bs + wheels + fixed + pl_all + [pa_line] + bkt + coin, sk_old=H_MA + H_MP + [H_D, H_B1, H_B2]),
        dict(cap="D 손잡이를 돌리면서 P 의 꼬치 끝을 위아래로 밀어 봐요. A 가 따라 오르내리고 추는 반대로 움직여요. 고무줄은 늘 팽팽해요.",
             old=[base, dpl] + bs + wheels + fixed + pl_all + [pa_line] + bkt + coin + [band, rope], sk_old=H_MA + H_MP + [H_D, H_B1, H_B2],
             spin=[(XD, YD, D_RO + 3.5, 150, 30)],
             arrows=[(XP, YP_LO + 2, XP, YP_HI - 2), (XA - 14, YA_LO + 4, XA - 14, YA_HI - 4)]),
    ]
    return K.step_sheet("023-steps.svg", "023 움직이는 풀리 전동 — 만드는 순서", steps,
                        cols=("B", "U"), rows=(1, 15), turn=0, per_row=3, pw=324,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 띠 모양 = 고무줄·끈, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    cs = circles(YA_MID, YP_MID)
    # 1. 자리
    names_ok = all(K.name_of(*K.hole(h)) == h for h in [H_D, H_B1, H_B2] + H_MA + H_MP)
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위", names_ok,
                      f"구동 풀리 D 축은 {H_D}, 안내 풀리 B 축은 {H_B1}·{H_B2}, 받침판 꼬치는 {', '.join(H_MA + H_MP)} 구멍에 꽂아요. "
                      f"풀리 A·P 는 뒤판 구멍이 아니라 받침판 홈 위에 있어요."))
    # 2. 벨트: 감김각, 속도비, 방향
    _, ts, arcs = belt(YA_MID, YP_MID)
    ad = [a / DEG for a in arcs]
    rows.append(K.row("고무줄이 풀리에 충분히 감김", ad[0] >= 150 and ad[2] >= 150 and ad[1] >= 40 and ad[3] >= 80,
                      f"D {ad[0]:.0f}°, A 뒤쪽 {ad[1]:.0f}°, P {ad[2]:.0f}°, A 앞쪽 {ad[3]:.0f}° (D·P 는 반바퀴 넘게 감겨 헛돌지 않아요)"))
    ratio = RHO_D / RHO_P
    rows.append(K.row("속도비·방향이 3D 모델과 같음", abs(ratio - 0.38 / 0.31) < 0.1 and cs[0]["s"] == cs[2]["s"] == cs[1]["s"] == -cs[3]["s"],
                      f"D : P = 1 : {ratio:.2f}(3D 모델 0.38 : 0.31 = 1 : 1.23). D·P·A 뒤쪽 풀리는 같은 방향(시계), A 앞쪽 풀리는 반대 방향이라 A 두 장은 서로 반대로 돌아요. "
                      f"A 뒤쪽은 D 의 {RHO_D / RHO_A:.2f}배 빠름"))
    # 3. 균형추: P 를 움직여도 고무줄이 팽팽한가
    yPs = [YP_LO + (YP_HI - YP_LO) * i / 8 for i in range(9)]
    yAs = [solve_yA(y) for y in yPs]
    fys = [pull_on_A(a, p) for a, p in zip(yAs, yPs)]
    Wc = weight_n()
    Ts = [Wc / -fy for _, fy in fys]
    t_lo, t_hi = min(Ts), max(Ts)
    a_lo, a_hi = min(yAs), max(yAs)
    straight = all(abs(perim(a, p) - L_MID) < 1e-6 for a, p in zip(yAs, yPs))
    rows.append(K.row("P 가 움직여도 고무줄 길이가 같게 A 가 따라 움직임", straight and a_lo >= YA_LO + 3 and a_hi <= YA_HI - 3,
                      f"P {YP_LO:g}~{YP_HI:g} mm 에서 A 높이 {a_lo:.1f}~{a_hi:.1f} mm(받침판 홈 {YA_LO:g}~{YA_HI:g} 안, 양쪽 {min(a_lo - YA_LO, YA_HI - a_hi):.1f} mm 여유). "
                      f"P 가 1 mm 오르면 A 는 {(a_hi - a_lo) / (YP_HI - YP_LO):.2f} mm 오름. 고무줄이 두르는 길이 {L_MID:.0f} mm 는 늘 같아요"))
    rows.append(K.row("추가 고무줄을 늘 팽팽하게 당김", t_lo >= 0.12 and t_hi / t_lo <= 1.15,
                      f"추 C = 바구니 {basket_mass():.0f} g + 동전 {N_COIN}개 {N_COIN * COIN_G:.0f} g = {Wc / G_ACC:.0f} g({Wc:.2f} N, N 은 힘의 단위 뉴턴). "
                      f"A 를 위로 당겨 고무줄 장력 {t_lo:.2f}~{t_hi:.2f} N(P 위치에 따라 {100 * (t_hi / t_lo - 1):.0f}% 만 달라요). 장력이 늘 0.12 N 이상이라 처지지 않아요"))
    # 고무줄 길이 허용 범위
    eps = (t_lo + t_hi) / 2 / EA_BAND
    L_lo, L_hi = perim(YA_LO + 3, YP_LO), perim(YA_HI - 3, YP_HI)
    nat = L_MID / (1 + eps)
    n_lo, n_hi = L_lo / (1 + eps), L_hi / (1 + eps)
    rows.append(K.row("고무줄 길이가 조금 달라도 됨", nat - n_lo >= 15.0 and n_hi - nat >= 15.0,
                      f"고무줄이 장력 {(t_lo + t_hi) / 2:.2f} N 에 약 {eps * 100:.0f}% 늘어난다고 짐작하면 둘레 {nat:.0f} mm 가 딱 맞고, "
                      f"{n_lo:.0f}~{n_hi:.0f} mm 고무줄이면 P 를 끝까지 움직여도 A 가 홈 안에 있어요(둘레 40 cm 안팎 사면 돼요)"))
    # 4. 줄·추 오르내림
    c_lo, c_hi = yCe(max(yAs)), yCe(min(yAs))
    c_ext_lo, c_ext_hi = yCe(YA_HI), yCe(YA_LO)
    bottom_clear = c_ext_lo + B_BOT - BASE_TOP
    top_clear = (YB - B_RO) - (c_ext_hi + HUB_R)
    rows.append(K.row("추가 A 와 반대로 같은 만큼 움직임", abs((c_hi - c_lo) - (a_hi - a_lo)) < 1e-9 and bottom_clear >= 3.0 and top_clear >= 15.0
                      and all(abs(rope_len(a) - rope_len(YA_MID)) < 1e-6 for a in (YA_LO, YA_HI)),
                      f"A 가 {a_hi - a_lo:.1f} mm 오르면 C 는 {c_hi - c_lo:.1f} mm 내려와요. 줄 길이 {rope_len(YA_MID):.0f} mm 일정. "
                      f"A 가 홈 끝까지 가도 바구니 바닥은 바닥판 위 {bottom_clear:.1f} mm, 바구니 윗면은 B 아래 {top_clear:.1f} mm"))
    rows.append(K.row("끈 길이", rope_len(YA_MID) + 80 <= 300, f"{rope_len(YA_MID):.0f} + 매듭 여유 80 = {rope_len(YA_MID) + 80:.0f} mm 라서 30 cm 를 사요"))
    # 5. 줄이 곧게 올라감: A 걸이 눈 ↔ B1 왼쪽, 바구니 ↔ B2 오른쪽
    rows.append(K.row("줄이 A·바구니에서 곧게 오르내림", abs(XA - (XB1 - RHO_B)) < 1e-9 and abs(XC - (XB2 + RHO_B)) < 1e-9 and abs(rope_pts(YA_MID)[0][0] - rope_pts(YA_MID)[1][0]) < 1e-9,
                      f"뒤판 가운데에서 잰 가로 위치로 말하면, A 걸이({XA:.2f} mm)는 N15 쪽 안내 풀리의 왼쪽 가장자리와 같고, 바구니({XC:.2f} mm)는 S15 쪽 안내 풀리의 오른쪽 가장자리와 같아서 줄이 곧게 올라가요"))
    # 6. 헛돌지 않음
    mu_t = [math.exp(MU_BELT * ar) for ar in (arcs[0], arcs[2])]
    t_use = t_lo
    cap_force = t_use * (min(mu_t) - 1)
    need = 0.05
    rows.append(K.row("고무줄이 헛돌지 않음", cap_force >= 3 * need,
                      f"마찰이 얼마나 센지 나타내는 수(마찰계수) {MU_BELT} 로 낮게 잡아도, 장력 {t_use:.2f} N 이면 D·P 홈에서 {cap_force:.2f} N 까지 끌어 줘요(풀리 돌리는 데 드는 힘은 0.05 N 도 안 돼요)"))
    # 7. 받침판 홈
    top_need = max(a for a in yAs)
    sl_len = (YA_HI - YA_LO) + K.TURN_D
    ring_ok = K.RING_OD > K.TURN_D + 2.0 and 2.0 < FOOT
    slot_wall = PLATE_HW - K.TURN_D / 2
    p_wall = PLATE_HW - K.TURN_D / 2
    fx_n = [abs(fx) * t for (fx, _), t in zip(fys, Ts)]
    # 홈이 닿는 힘: 고무줄이 두 풀리를 옆으로 끄는 힘(풀리마다 높이 z 가 달라요)을 앞뒤 두 받침판(가운데 z)이 나눠 받아요.
    zb, zf = (PL_Z0 + PL_Z1) / 2, (FP_Z0 + FP_Z1) / 2
    n_two, n_one = [], []
    for a_, p_ in zip(yAs, yPs):
        cs_, ts_ = circles(a_, p_), belt(a_, p_)[1]
        t_ = Wc / -pull_on_A(a_, p_)[1]
        fz = []                                               # (옆 힘, z) 풀리마다
        for i_ in (1, 3):
            a0, b0 = ts_[i_ - 1]
            a1, b1 = ts_[i_]
            fx_ = ((a0[0] - b0[0]) / math.hypot(a0[0] - b0[0], a0[1] - b0[1]) + (b1[0] - a1[0]) / math.hypot(b1[0] - a1[0], b1[1] - a1[1])) * t_
            fz.append((fx_, cs_[i_]["z"]))
        r_f = sum(F_ * (z_ - zb) for F_, z_ in fz) / (zf - zb)          # 앞 판이 받는 힘(모멘트 평형)
        r_b = sum(F_ for F_, _ in fz) - r_f                             # 뒤 판이 받는 힘
        n_two.append(abs(r_f) + abs(r_b))
        # 앞 판이 없이 뒤 판 한 장(두께 4)뿐이라면: 홈 앞·뒤 모서리가 모멘트를 받아서 힘이 크게 늘어요
        g_ = PL_Z1 - PL_Z0
        r_fr = sum(F_ * (z_ - PL_Z0) for F_, z_ in fz) / g_
        n_one.append(abs(r_fr) + abs(sum(F_ for F_, _ in fz) - r_fr))
    fric = MU_SLOT * max(n_two) / Wc
    fric_one = MU_SLOT * max(n_one) / Wc
    rows.append(K.row("받침판 홈과 뒤 고리", ring_ok and slot_wall >= 2.0 and p_wall >= 2.0 and sl_len < PLATE_A["y1"] - PLATE_A["y0"] - 2 * FOOT_R - 4,
                      f"홈 폭 {K.TURN_D:g}(꼬치 {K.SKEWER_D:g}), 고리 바깥 {K.RING_OD:g} 이 홈보다 넓어 앞으로 안 빠져요. 홈 옆 살 {min(slot_wall, p_wall):.1f} mm, "
                      f"A 홈 길이 {sl_len:.1f} mm(발 사이 {PLATE_A['y1'] - PLATE_A['y0']:g} mm 안), 고리 2 mm 가 틈 {FOOT:g} mm 안에서 움직임"))
    rows.append(K.row("홈 마찰이 추 무게보다 훨씬 작음(짐작)", fric <= 0.35,
                      f"고무줄이 A 를 옆으로 끄는 힘 최대 {max(fx_n):.2f} N. 앞뒤 두 받침판 홈이 나눠 받으면 홈이 꼬치를 누르는 힘 합 {max(n_two):.2f} N × 마찰이 얼마나 센지 나타내는 수(마찰계수) {MU_SLOT} = {MU_SLOT * max(n_two):.2f} N 이니 추 무게의 {fric * 100:.0f}%. "
                      f"(홈이 뒤 판 한 장뿐이면 꼬치가 기울어 누르는 힘이 {max(n_one):.2f} N 으로 늘어 마찰이 추 무게의 {fric_one * 100:.0f}% 라서 A 가 끼어 안 움직여요.) 홈 안쪽을 사포로 매끄럽게 하면 더 좋아요"))
    # 8. 홈이 줄을 잡는가
    ok_groove = True
    txt = []
    for nm, ro, rb, ds in (("D", D_RO, D_RB, (1.5, 2.2)), ("P", P_RO, P_RB, (1.5, 2.2)), ("A", A_RO, A_RB, (1.5, 2.2)), ("B", B_RO, B_RB, (1.0, 2.0))):
        top = max(seat(rb, d) + d / 2 for d in ds)
        ok_groove &= top <= ro - 0.3
        txt.append(f"{nm} {top:.2f} / {ro:g}")
    flange = (W - GW - 2 * DEPTH) / 2
    rows.append(K.row("홈이 고무줄·줄을 잡음", ok_groove and DEPTH >= 2.0 and flange >= 2.0,
                      f"홈 깊이 {DEPTH:g} mm, 날 두께 {flange:g} mm, 줄 윗면이 풀리 바깥 둘레보다 낮아요(고무줄 1.5~2.2·줄 1.0~2.0 mm 가능). 풀리마다 줄 윗면 높이 / 풀리 바깥 반지름(mm): " + ", ".join(txt)))
    # 9. 동전
    in_bot, leg_in = 2 * (B_RO_BOT - B_WALL), 2 * (B_RO_TOP - B_WALL)
    gap_in = (-HUB_R) - B_RIM
    depth = (B_RIM - B_BOT) - B_FLOOR
    rows.append(K.row("동전 넣는 자리", in_bot >= COIN_D + 0.8 and gap_in >= 5.0 and leg_in >= COIN_D + 1.5 and depth / COIN_T >= N_COIN + 2,
                      f"통 바닥 안지름 {in_bot:.0f} mm 는 100원 Ø{COIN_D:g} 에 0.8 mm 를 더한 값 이상이에요. 가로 막대 밑 틈 {gap_in:.1f} mm, 다리 사이 {leg_in:.0f} mm, 깊이 {depth:.0f} mm 에 동전 {int(depth / COIN_T)}개까지"))
    # 10. 앞뒤(z) 쌓기
    belt_z = abs((ZA[0] + ZA[1]) / 2 - ZC) < 1e-9 and abs((YK_Z0 + YK_Z1) / 2 - ZC) < 1e-9
    stack_a = [(2.0, 4.0), (PL_Z0, PL_Z1), (A1_Z0, A1_Z1), (YK_Z0, YK_Z1), (A2_Z0, A2_Z1), (A2_Z1 + 0.5, A2_Z1 + 2.5), (FP_Z0, FP_Z1)]
    ordered = all(b0 >= a1 - 1e-9 for (_, a1), (b0, _) in zip(stack_a[1:], stack_a[2:]))
    tip_a, tip_p = SLIDE_Z0 + SLIDE_A_LEN, SLIDE_Z0 + SLIDE_LEN
    rows.append(K.row("앞뒤 쌓기(D·P·B 가운데 면 = 고무줄·줄 면)", belt_z and ordered and abs(Z0 - (SP_LEN + 0.5)) < 1e-9 and abs(Z0 - (PL_Z1 + 8.0 + 0.5)) < 1e-9
                      and FP_Z1 + 1.0 <= tip_a and Z1 + 2.5 <= tip_p - 1.0 and abs(FP_Z0 - (A2_Z1 + 2.5) - 0.5) < 1e-9
                      and abs((FP_Z0 - PL_Z1) - 29.0) < 1e-9,
                      f"앞뒤 위치는 뒤판 앞면에서 잰 거리(mm)로 써요. 고무줄과 줄이 지나는 가운데 면은 뒤판 앞면에서 {ZC:g} mm 예요. D·P·B 풀리 {Z0:g}~{Z1:g}(스페이서 {SP_LEN:g} 또는 P 는 판 앞 4 mm 고리 2개 뒤 0.5 띄움). A 뒤쪽 {A1_Z0:g}~{A1_Z1:g}, 걸이 {YK_Z0:g}~{YK_Z1:g}, "
                      f"A 앞쪽 {A2_Z0:g}~{A2_Z1:g}(고무줄이 풀리 가운데 면 {ZA[0]:g}·{ZA[1]:g} 에 앉아요), 앞 고리 {A2_Z1 + 0.5:g}~{A2_Z1 + 2.5:g}, 앞 받침판 {FP_Z0:g}~{FP_Z1:g}(고리와 0.5 띄움, 다리 {FP_Z0 - PL_Z1:g} mm), A 꼬치 앞끝 {tip_a:g}"))
    # 11. 손잡이
    swing = ARM_R + K.SKEWER_D / 2
    gap_k = (ARM_R - K.SKEWER_D / 2) - K.RING_OD / 2
    rows.append(K.row("손잡이가 앞에 있고 안 부딪힘", ARM_R >= 18 and ARM_Z0 >= Z1 and KNOB_Z1 <= 60 and gap_k > 2.0,
                      f"손잡이 꼬치가 축에서 {ARM_R:g} mm 떨어져 있고, 팔·손잡이는 풀리 앞쪽({ARM_Z0:g} mm 부터)에 있어요. 꼬치 앞끝은 뒤판 앞면에서 {KNOB_Z1:g} mm(60 mm 이내), 손잡이 끝이 도는 원의 반지름은 {swing:.1f} mm, 앞 고리와는 {gap_k:.1f} mm 떨어져 있어요"))
    # 12. 꼬치 길이·외팔
    tips = dict(D축=SK_BACK + D_LEN, B축=SK_BACK + B_LEN, 받침판꼬치=SK_BACK + MOUNT_LEN, 긴꼬치=SK_BACK + MOUNT_A_LEN, 미끄럼축=tip_a)
    ok_len = (all(l % 5 == 0 for l in (D_LEN, B_LEN, MOUNT_LEN, MOUNT_A_LEN, HANDLE_LEN, SLIDE_LEN, SLIDE_A_LEN)) and max(tips.values()) <= 60 and max(KNOB_Z1, *tips.values()) <= 60
              and tips["긴꼬치"] - (FP_Z1 + 2.0) >= 1.0)
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 밖으로 나온 길이(외팔) 60 mm 이내", ok_len and SK_BACK + D_LEN - (ARM_Z1 + 2.5) >= 1.0 and SK_BACK + B_LEN - (Z1 + 2.5) >= 1.0,
                      f"D 축 {D_LEN} mm: 앞끝 {tips['D축']:g}, 고리 앞 {tips['D축'] - ARM_Z1 - 2.5:.1f} mm. B 축 {B_LEN} mm: 앞끝 {tips['B축']:g}(고리 앞 {tips['B축'] - Z1 - 2.5:.1f}). "
                      f"P 받침판 꼬치 {MOUNT_LEN} mm: 앞끝 {tips['받침판꼬치']:g}. A 받침판 긴 꼬치 {MOUNT_A_LEN} mm: 앞끝 {tips['긴꼬치']:g}(앞 받침판 앞면 {FP_Z1:g} + 고리 2 = {FP_Z1 + 2:g}, 고리 앞 {tips['긴꼬치'] - FP_Z1 - 2:.0f} mm, 뒤판 밖으로 {tips['긴꼬치']:g} mm 나와요. 60 mm 기준 안이고, 앞 받침판만 들어서 힘은 적게 받아요). "
                      f"미끄럼 축 A {SLIDE_A_LEN} mm: 뒤판 앞면에서 {SLIDE_Z0:g}~{tip_a:g} mm(앞 받침판 앞으로 {tip_a - FP_Z1:g} mm), P {SLIDE_LEN} mm: {SLIDE_Z0:g}~{tip_p:g} mm, 손으로 잡는 앞쪽이 고리 앞으로 {tip_p - Z1 - 2.5:.0f} mm"))
    # 13. 살 두께
    flange_d = flange
    plate_pl = K.min_wall(plate_plan(PLATE_A))
    walls = dict(D_바퀴살=SPOKE_W, D_바퀴테=D_RB - D_WIN, D_허브=D_HUB - K.TURN_D / 2, P_바퀴살=SPOKE_W, P_바퀴테=P_RB - P_WIN, P_허브=P_HUB - K.TURN_D / 2,
                 A_바퀴=A_RB - K.TURN_D / 2, B_바퀴=B_RB - K.TURN_D / 2, 홈날=flange_d, 팔_두께=ARM_T, 팔_끝둘레=ARM_W / 2 - K.FIT_D / 2,
                 스페이서=(K.RING_OD - K.RING_D) / 2, 걸이_허브=5.0 - K.FIT_D / 2, 걸이_눈=4.5 - 1.5, 걸이_띠=YOKE_T, 걸이_띠폭=8.0,
                 받침판_홈옆=min(slot_wall, p_wall), 받침판_두께=PL_Z1 - PL_Z0, 받침판_구멍둘레=PLATE_HW - K.FIT_D / 2,
                 바구니_벽=B_WALL, 바구니_바닥=B_FLOOR, 바구니_구멍둘레=HUB_R - EYE_R * math.sqrt(2), 바구니_다리=B_WALL)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    for _a, _b in (("D_", "풀리 D "), ("P_", "풀리 P "), ("A_", "풀리 A "), ("B_", "풀리 B "), ("걸이_", "A 걸이 "), ("받침판_", "받침판 "), ("바구니_", "추 바구니 "), ("팔_", "손잡이 팔 ")):
        wname = wname.replace(_a, _b) if wname.startswith(_a) else wname
    wname = wname.replace("_", " ").replace("허브", "가운데 굵은 부분")
    pl2 = K.min_wall(unary_union([face2d(D_RO, D_HUB, D_WIN, 4, 45.0), face2d(P_RO, P_HUB, P_WIN, 3, 90.0)]).difference(K.turn_hole()))
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL and (plate_pl is None or plate_pl >= 2.0) and (pl2 is None or pl2 >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 풀리 바퀴살 {SPOKE_W:g}, 바퀴테 {D_RB - D_WIN:g}, 받침판 평면 {plate_pl:.1f}, 바퀴 평면 {pl2:.1f}"
                      if plate_pl is not None and pl2 is not None else f"가장 얇은 곳 {wmin:.2f} mm({wname})"))
    # 14. 겹침(여러 자세)
    worst, where = 0.0, ""
    poses = []
    for yP in (YP_LO, YP_MID, YP_HI):
        for d in (0, 90, 180, 270):
            poses.append((yP, None, d, 30 * d / 90))
    poses += [(YP_MID, YA_LO, 0, 0), (YP_MID, YA_HI, 0, 0)]
    for yP, yA, d, ad_ in poses:
        s = state(yP, yA, d, ad_)
        names = list(s)
        bbs = {k: s[k].bounding_box() for k in names}
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                ba, bb_ = bbs[a], bbs[b]
                if {a, b} == {"뒤판", "바닥판"} or any(ba[j] >= bb_[j + 3] - 1e-9 or bb_[j] >= ba[j + 3] - 1e-9 for j in range(3)):
                    continue
                v = vol(s[a] ^ s[b])
                if v > worst:
                    worst, where = v, f"{a}과 {b}, 풀리 P 높이 {yP:g} mm, 풀리 D {d}° 돌렸을 때"
    rows.append(K.row(f"부품 겹침 0 (풀리 P 세 곳 × 풀리 D 네 각도, A 홈 양 끝: 모두 {len(poses)}가지 모양)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³" + (f"({where})" if worst >= 0.5 else "")))
    # 15. 고무줄·줄이 다른 부품에 안 닿음
    worst_b, where_b = 0.0, ""
    for yP, yA in ((YP_LO, None), (YP_MID, None), (YP_HI, None), (YP_MID, YA_LO), (YP_MID, YA_HI)):
        yA_ = solve_yA(yP) if yA is None else yA
        s = state(yP, yA_, 0, 0)
        own = {"D": ["D풀리", "D꼬치", "D스페이서", "D앞고리", "손잡이꼬치"], "A1": ["A풀리1"], "A2": ["A풀리2"], "P": ["P풀리"]}
        for p0, p1, n0, n1 in strands3(yA_, yP):
            cut = 3.0
            L = math.dist(p0, p1)
            u = [(p1[k] - p0[k]) / L for k in range(3)]
            q0 = [p0[k] + u[k] * cut for k in range(3)]
            q1 = [p1[k] - u[k] * cut for k in range(3)]
            st = hull_line([q0, q1], BAND_D / 2 + 0.2, 12)
            skip = set(own.get(n0, []) + own.get(n1, []))
            for k, m in s.items():
                if k in skip or k in ("뒤판", "바닥판"):
                    continue
                v = vol(st ^ m)
                if v > worst_b:
                    worst_b, where_b = v, f"{n0}에서 {n1}로 가는 곧은 줄과 {k}, 풀리 P 높이 {yP:g} mm"
        # 줄(끈)
        rp = rope_pts(yA_)
        for a, b in zip(rp, rp[1:]):
            L = math.dist(a, b)
            if L < 1e-6:
                continue
            st = hull_line([a, b], ROPE_D / 2 + 0.2, 12)
            for k, m in s.items():
                if k in ("뒤판", "바닥판", "A걸이", "B1풀리", "B2풀리", "바구니", "A꼬치") or k.startswith("B1") or k.startswith("B2"):
                    continue
                v = vol(st ^ m)
                if v > worst_b:
                    worst_b, where_b = v, f"끈과 {k}, 풀리 P 높이 {yP:g} mm"
    rows.append(K.row("고무줄 곧은 줄·끈이 다른 부품에 안 닿음(5가지 모양)", worst_b < 0.5, f"가장 큰 겹침 {worst_b:.3f} mm³" + (f"({where_b})" if worst_b >= 0.5 else "")))
    # 16. 구멍·출력
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    rows.append(K.row("고리 개수", RINGS[2] == 11 and RINGS[4] == 2,
                      f"2 mm 11개(A 긴 꼬치 앞 2, P 받침판 꼬치 2, 미끄럼 축 뒤 2·앞 2, D 1, B 2), 4 mm 2개(P 축). 스페이서 3개(D, B 둘)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표(뒤판 앞면 z = 0)가 이 파일의 입체 좌표와 같아서 그대로 쓴다."""
    yP = YP_MID
    yA = solve_yA(yP)
    s = state(yP, yA, 0, 0)

    def sk(x, y, z0, z1):
        return rod(x, y, z0, z1)

    def pc(kind, **kw):
        return dict(kind=kind, **kw)

    skw = lambda ln, at, key: pc("skewer", len=ln, at=at, solid=s[key])
    ring2 = lambda key: pc("ring", t=2, solid=s[key])
    mount = [skw(MOUNT_A_LEN if k < 2 else MOUNT_LEN, nm, f"걸이꼬치{k}") for k, nm in enumerate(H_MA + H_MP)]
    mring = [ring2(f"걸이고리{k}") for k in range(4)]
    coin = [pc("buy", label=f"100원 동전 {N_COIN}개(쌓아서)", solid=mf.Manifold.batch_boolean([coin_solid(yCe(yA), i) for i in range(N_COIN)], mf.OpType.Add))]
    band_solid = hull_line(belt_pts3(yA, yP) + [belt_pts3(yA, yP)[0]], BAND_D / 2, 12)
    rope_solid = hull_line(rope_pts(yA), ROPE_D / 2, 12)
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 풀리와 고무줄이 보이는 앞쪽에서 만들어요.", add=[]),
            dict(text=f"A 뒤 받침판: 판 뒷면에서 {SLIDE_A_LEN} mm 꼬치를 긴 홈에 끼우고 뒤끝 가까이에 2 mm 고리를 눌러 끼워요. L6·L15 에 꽂은 {MOUNT_A_LEN} mm 긴 꼬치에 판을 걸어요. 앞 받침판은 풀리를 끼운 뒤에 달아요.",
                 add=[mount[0], mount[1], pc("print", file="023-plate-a.stl", solid=s["받침판A"]),
                      skw(SLIDE_A_LEN, "A 축(홈)", "A꼬치"), ring2("A뒷고리")]),
            dict(text=f"P 받침판도 똑같이 해요. 홈에 {B_LEN} mm 꼬치와 2 mm 고리를 끼우고, O2·O7 의 {MOUNT_LEN} mm 꼬치에 걸어 2 mm 고리 2개로 눌러요.",
                 add=[mount[2], mount[3], pc("print", file="023-plate-p.stl", solid=s["받침판P"]), mring[2], mring[3],
                      skw(B_LEN, "P 축(홈)", "P꼬치"), ring2("P뒷고리")]),
            dict(text=f"고정 축 셋: E9 에 {D_LEN} mm, N15·S15 에 {B_LEN} mm 꼬치를 뒤에서 꼭 끼워요. 스페이서(16 mm 통)를 하나씩 뒤판 앞면까지 밀어 넣어요.",
                 add=[skw(D_LEN, H_D, "D꼬치"), skw(B_LEN, H_B1, "B1꼬치"), skw(B_LEN, H_B2, "B2꼬치")]
                     + [pc("print", file="023-spacer.stl", solid=s[k]) for k in ("D스페이서", "B1스페이서", "B2스페이서")]),
            dict(text="A 축에는 뒤쪽 풀리 A, 걸이(눈이 위로), 앞쪽 풀리 A, 2 mm 고리를 차례로 끼워요. 걸이만 꼬치에 꼭 끼고 풀리 둘은 헐겁게 돌아요. P 축에는 4 mm 고리 2개, 풀리 P, 2 mm 고리를 끼워요.",
                 add=[pc("print", file="023-pulley-a.stl", solid=s["A풀리1"]), pc("print", file="023-yoke.stl", solid=s["A걸이"]),
                      pc("print", file="023-pulley-a.stl", solid=s["A풀리2"]), ring2("A앞고리"),
                      pc("ring", t=4, solid=s["P고리a"]), pc("ring", t=4, solid=s["P고리b"]), pc("print", file="023-pulley-p.stl", solid=s["P풀리"]), ring2("P앞고리")]),
            dict(text=f"A 앞 받침판을 끼워요. 긴 다리 구멍 둘을 L6·L15 의 긴 꼬치 끝에, 홈을 A 꼬치의 앞 끝에 맞춰 뒤 받침판에 닿을 때까지 밀고, 앞에서 2 mm 고리를 1개씩 눌러 끼워요. "
                      "이제 A 꼬치가 앞뒤 두 판의 홈에서 잡혀서 옆으로 끌려도 기울지 않고 위아래로 잘 미끄러져요.",
                 add=[pc("print", file="023-plate-a-front.stl", solid=s["받침판A앞"]), mring[0], mring[1]]),
            dict(text=f"D 풀리는 팔이 앞으로 오게 끼우고 2 mm 고리로 막아요. 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 꽂아요. 안내 풀리 B 둘도 끼우고 2 mm 고리로 막아요.",
                 add=[pc("print", file="023-pulley-d.stl", solid=s["D풀리"]), ring2("D앞고리"), skw(HANDLE_LEN, "손잡이", "손잡이꼬치"),
                      pc("print", file="023-pulley-b.stl", solid=s["B1풀리"]), ring2("B1앞고리"),
                      pc("print", file="023-pulley-b.stl", solid=s["B2풀리"]), ring2("B2앞고리")]),
            dict(text=f"추 바구니를 놓고 100원 동전 {N_COIN}개를 가로 막대 밑 틈으로 눕혀 넣어요. 고무줄을 D 위쪽에서 A 뒤쪽 풀리 위로 넘겨요. 그다음 P 오른쪽 위로 감고, P 를 한 바퀴 돌아요. 이어서 A 앞쪽 풀리를 넘겨 D 아래로 내려요. "
                      "끈은 A 걸이 눈에서 위로 올라가 안내 풀리 B 둘을 차례로 넘어 바구니 줄 구멍에 매요(눈구멍과 바구니 구멍 사이 약 18 cm).",
                 add=[pc("print", file="023-basket.stl", solid=s["바구니"])] + coin
                     + [pc("buy", label="둥근 고무줄(둘레 약 40 cm)", solid=band_solid), pc("buy", label="끈(지름 1.5 mm 면실) 30 cm", solid=rope_solid)]),
            dict(text="D 손잡이를 돌리면서 P 의 꼬치 끝을 위아래로 밀어 봐요. A 가 따라 오르내리고 추는 반대로 움직여요. 고무줄은 늘 팽팽해요.", add=[]),
        ])
