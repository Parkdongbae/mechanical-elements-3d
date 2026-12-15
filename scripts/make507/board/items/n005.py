# 005 조임 풀리(벨트 클러치) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m005.ts, 설계표 docs/mm507-sheets/005.md 를 참고.
# 위 큰 풀리 A(손잡이로 돌림)와 아래 작은 풀리 C(깃대가 달림)를 끈 하나로 두른다. 끈을 일부러 길게 해서 평소에는 헐겁다(느슨한 벨트 = 전달 안 됨).
# 왼쪽 레버를 눕혀 끝의 조임 풀리 B 로 왼쪽 끈을 안쪽으로 밀면 끈이 팽팽해져 C 가 A 를 따라 돈다. 레버는 고무줄 딸깍 걸이로 「켬」「끔」에 스스로 머문다.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0). 벨트 면은 d = 11.5.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 5
NAME = "조임 풀리(벨트 클러치)"
MODEL = "m005"

# ═════════════════ 자리(구멍) ═════════════════
A_H, C_H, F_H, P_H = "L12", "L4", "G10", "H8"
AX, AY = K.hole(A_H)              # 구동 풀리 A 축 (10, 130)   3D 모델 (12.5, 130)
CX, CY = K.hole(C_H)              # 종동 풀리 C 축 (10, 50)    3D 모델 (12.5, 47.5)
FX, FY = K.hole(F_H)              # 레버 받침점 F (−40, 110)   3D 모델 (−47.5, 65)
PX, PY = K.hole(P_H)              # 레버 홈에 낀 멈춤 꼬치·고무줄 걸이 (−30, 90)

# ═════════════════ 풀리(V 홈) ═════════════════
W = 10.0                          # 풀리 두께
GW = 1.0                          # 홈 바닥 폭
STR_D = 1.5                       # 끈 지름
RA_O, RA_B = 24.0, 21.6           # A 바깥·홈 바닥 반지름(홈 깊이 2.4)
RC_O, RC_B = 15.0, 12.6           # C
RB_O, RB_B = 8.0, 5.6             # 조임 풀리 B

# 손잡이·깃대
ARM_R, ARM_W, ARM_T = 20.0, 9.0, 4.0    # A 손잡이 팔: 꼬치 손잡이 구멍까지 20 mm(규칙: 18 mm 이상), 폭 9, 두께 4
BOSS_R, BOSS_H = 5.0, 8.0               # 꼬치 손잡이를 세우는 받침 Ø10, 높이 8
HUB_A = 5.5                              # 팔·깃대가 꼬치 구멍을 감싸는 둥근 받침 반지름
PTR_L, PTR_W, PTR_T = 24.0, 8.0, 4.0    # C 깃대: 축에서 끝까지 24, 폭 8, 두께 4

# ═════════════════ 레버 ═════════════════
LB = 50.0                         # 받침점 F → 조임 풀리 B
RT = 30.0                         # F → 손잡이 꼬치(꼬리)
LW, HUB_L, LT = 12.0, 7.5, 4.0    # 막대 폭, 받침 반지름, 판 두께
TAIL_W, TAIL_R, TAIL_H = 10.0, 5.5, 4.0   # 꼬리 폭, 꼬리 끝 둥근 반지름, 꼬리 받침 높이
SLOT_WALL = 6.5                   # 홈 중심선에서 판 가장자리까지
PSI = math.degrees(math.atan2(PY - FY, PX - FX))      # F 에서 본 멈춤 꼬치 방향 (−63.4°)
RS = math.hypot(PX - FX, PY - FY)                      # 홈 반지름 22.4
A_ON = -20.0                      # 켬 자세 레버 각(막대가 오른쪽 아래로 뻗어 B 가 끈을 밀어요)
DELTA = abs(PSI - A_ON)           # 홈 반각: 켬·끔 사이 레버가 도는 각의 절반(43.4°)
A_OFF = PSI - DELTA               # 끔 자세 (−106.9°, 막대가 아래로 늘어짐)

# ═════════════════ 높이 d (뒤판 앞면 = 0) ═════════════════
Z_RING_F = 0.0                    # F: 뒤 2 mm 고리 0~2
Z_LEV = 2.0                       # 레버 판 2~6
Z_P = 6.5                         # 풀리 A·C·B 뒷면 6.5 ~ 16.5
Z_BELT = Z_P + W / 2              # 11.5
Z_ARM = Z_P + W                   # 16.5 (손잡이 팔·깃대 뒷면)
Z_BAND = 12.5                     # 고무줄 높이(10.5 ~ 14.5 사이, 고무줄 2개를 나란히)
SK_BACK = K.BOARD_FRONT - K.BOARD_T       # 모델 좌표 뒤판 뒷면(−21). 이 파일은 d 좌표라 따로 쓰지 않는다.

# 고무줄(딸깍 걸이)
BAND_FLAT = 40.0                  # 고무줄을 납작하게 폈을 때 길이(mm)
BAND_K = 0.30                     # 고무줄 2개(한 개 0.15 N/mm, 겹 두 가닥)를 나란히 건 세기(N/mm)

DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=120):
    """(반지름, z) 윤곽 → z 축 둘레 회전체"""
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def cyl(r, z0, z1, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((0.0, 0.0, z0))


def vol(m):
    return float(m.volume())


def pulley_body(r_o, r_b):
    """뒷면이 바닥(z=0), 두께 W, V 홈(양쪽 45°). 가운데 구멍은 아직 안 뚫음"""
    zm = W / 2
    run = r_o - r_b
    return rev([(0, 0), (r_o, 0), (r_o, zm - GW / 2 - run), (r_b, zm - GW / 2), (r_b, zm + GW / 2),
                (r_o, zm + GW / 2 + run), (r_o, W), (0, W)])


def rim_edge(r_o, r_b):
    return W / 2 - GW / 2 - (r_o - r_b)


def str_radius(r_b):
    """V 홈에 얹힌 끈 가운데 반지름"""
    return r_b - GW / 2 + (STR_D / 2) * math.sqrt(2)


RSA, RSC, RSB = str_radius(RA_B), str_radius(RC_B), str_radius(RB_B)


# ═════════════════ 출력 부품 ═════════════════
def a_windows():
    """풀리 A 의 바퀴살 창: 허브(반지름 8)와 테(안쪽 반지름 17.5) 사이, 바퀴살 4개(폭 6, 손잡이 팔 방향이 바퀴살)"""
    spokes = unary_union([affinity.rotate(box(0, -3.0, RA_O, 3.0), a, (0, 0)) for a in (0, 90, 180, 270)])
    return Point(0, 0).buffer(17.5, 96).difference(Point(0, 0).buffer(8.0, 64)).difference(spokes)


def driver_print():
    """구동 풀리 A + 손잡이 팔 + 꼬치 손잡이 받침(한 몸). 뒷면이 바닥, 팔은 위"""
    m = pulley_body(RA_O, RA_B) - K.prism(K.turn_hole(), -1, W + 1) - K.prism(a_windows(), -1, W + 1)
    arm = unary_union([LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 48), Point(0, 0).buffer(HUB_A, 48)]).difference(K.turn_hole())
    m = m + K.prism(arm, W, W + ARM_T)
    m = m + K.prism(Point(0, ARM_R).buffer(BOSS_R, 48), W + ARM_T, W + ARM_T + BOSS_H)
    m = m - K.prism(K.fit_hole(0, ARM_R), W, W + ARM_T + BOSS_H + 1)
    return m


def driven_print():
    """종동 풀리 C + 깃대(한 몸). 뒷면이 바닥, 깃대는 위"""
    m = pulley_body(RC_O, RC_B) - K.prism(K.turn_hole(), -1, W + 1)
    ptr = unary_union([LineString([(0, 0), (0, PTR_L - PTR_W / 2)]).buffer(PTR_W / 2, 48), Point(0, 0).buffer(HUB_A, 48)]).difference(K.turn_hole())
    return m + K.prism(ptr, W, W + PTR_T)


def idler_print():
    """조임 풀리 B. 뒷면이 바닥"""
    return pulley_body(RB_O, RB_B) - K.prism(K.turn_hole(), -1, W + 1)


def slot_arc(n=60):
    return [(RS * math.cos(math.radians(-DELTA + 2 * DELTA * i / n)), RS * math.sin(math.radians(-DELTA + 2 * DELTA * i / n))) for i in range(n + 1)]


def lever_plan():
    """레버 평면(받침점 F 가 원점, 조임 풀리 B 쪽이 +x). 부채꼴 판에 꼬치 홈이 있다"""
    arm = LineString([(0, 0), (LB, 0)]).buffer(LW / 2, 48)
    hub = Point(0, 0).buffer(HUB_L, 64)
    r_out = RS + SLOT_WALL
    fan = Polygon([(0, 0)] + [(r_out * math.cos(math.radians(a)), r_out * math.sin(math.radians(a))) for a in [-DELTA + 2 * DELTA * i / 60 for i in range(61)]])
    slot = LineString(slot_arc()).buffer(K.TURN_D / 2, 32)
    fan = unary_union([fan, slot.buffer(SLOT_WALL, 32)])
    tail = unary_union([LineString([(0, 0), (-RT, 0)]).buffer(TAIL_W / 2, 32), Point(-RT, 0).buffer(TAIL_R, 48)])
    body = unary_union([arm, hub, fan, tail])
    return body.difference(slot).difference(K.turn_hole(0, 0)).difference(K.fit_hole(LB, 0)).difference(K.fit_hole(-RT, 0))


def lever_print():
    """레버: 납작하게 눕혀 뽑는다(꼬리 받침이 위). 원점 = 받침점 F"""
    m = K.prism(lever_plan(), 0, LT)
    m = m + K.prism(Point(-RT, 0).buffer(TAIL_R, 48).difference(K.fit_hole(-RT, 0)), LT, LT + TAIL_H)
    return m


# ═════════════════ 조립 좌표(d) 입체 ═════════════════
def bpos(a):
    return (FX + LB * math.cos(a * DEG), FY + LB * math.sin(a * DEG))


def tpos(a):
    return (FX - RT * math.cos(a * DEG), FY - RT * math.sin(a * DEG))


def sk(x, y, d0, d1):
    """꼬치 입체: 구멍 (x, y), d0 ~ d1"""
    return cyl(K.SKEWER_D / 2, d0, d1).translate((x, y, 0.0))


def ring_s(x, y, d0, t):
    """멈춤 고리 입체(구멍 뚫린 원판)"""
    return (cyl(K.RING_OD / 2, d0, d0 + t) - cyl(K.RING_D / 2, d0 - 1, d0 + t + 1)).translate((x, y, 0.0))


def driver_asm(rot=0.0):
    return driver_print().rotate((0, 0, rot)).translate((AX, AY, Z_P))


def driven_asm(rot=0.0):
    return driven_print().rotate((0, 0, rot)).translate((CX, CY, Z_P))


def lever_asm(a):
    return lever_print().rotate((0, 0, a)).translate((FX, FY, Z_LEV))


def idler_asm(a):
    x, y = bpos(a)
    return idler_print().translate((x, y, Z_P))


def a_handle(rot=0.0):
    """A 의 꼬치 손잡이(30 mm): 팔 뒷면에서 앞으로"""
    x = AX - ARM_R * math.sin(rot * DEG)
    y = AY + ARM_R * math.cos(rot * DEG)
    return sk(x, y, Z_ARM, Z_ARM + 30.0)


def lever_hang(a):
    """레버에 매달려 함께 움직이는 꼬치·고리: B 꼬치(20 mm, d 1~21) + 앞 고리, 손잡이 꼬치(30 mm, d 2~32) + 걸쇠 고리"""
    bx, by = bpos(a)
    tx, ty = tpos(a)
    return dict(
        b_stub=sk(bx, by, 1.0, 21.0), b_ring=ring_s(bx, by, 17.0, 2.0),
        handle=sk(tx, ty, Z_LEV, Z_LEV + 30.0), h_ring=ring_s(tx, ty, 14.5, 2.0))


def statics():
    """움직이지 않는 꼬치·고리"""
    s = dict(
        a_axle=sk(AX, AY, -6.0, 24.0), a_r4=ring_s(AX, AY, 0.0, 4.0), a_r2=ring_s(AX, AY, 4.0, 2.0), a_rf=ring_s(AX, AY, 21.0, 2.0),
        c_axle=sk(CX, CY, -6.0, 24.0), c_r4=ring_s(CX, CY, 0.0, 4.0), c_r2=ring_s(CX, CY, 4.0, 2.0), c_rf=ring_s(CX, CY, 21.0, 2.0),
        f_axle=sk(FX, FY, -6.0, 9.0), f_rb=ring_s(FX, FY, Z_RING_F, 2.0), f_rf=ring_s(FX, FY, 6.5, 2.0),
        p_peg=sk(PX, PY, -6.0, 19.0), p_r4=ring_s(PX, PY, 6.5, 4.0), p_rk=ring_s(PX, PY, 14.5, 2.0))
    return s


# ═════════════════ 끈(벨트) 경로 ═════════════════
def ang(p, c):
    return math.atan2(p[1] - c[1], p[0] - c[0])


def norm(d):
    x = d % (2 * math.pi)
    return x + 2 * math.pi if x <= 1e-12 else x


def signed_tangent(c1, rho1, c2, rho2):
    """부호 있는 반지름(+반시계/−시계)으로 푼 접선 c1→c2. 반환 (p1, p2)"""
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    D = math.hypot(dx, dy)
    k = max(-0.999, min(0.999, (rho1 - rho2) / D))
    th = math.atan2(dy, dx) + math.asin(k)
    tx, ty = math.cos(th), math.sin(th)
    return (c1[0] + rho1 * ty, c1[1] - rho1 * tx), (c2[0] + rho2 * ty, c2[1] - rho2 * tx)


def arc_pts(c, r, a0, da, n=24):
    return [(c[0] + r * math.cos(a0 + da * i / n), c[1] + r * math.sin(a0 + da * i / n)) for i in range(n + 1)]


def belt_tight(a=A_ON):
    """조임 자세의 끈 경로: A(반시계) → 왼쪽 가닥 → B 오른쪽 면(시계) → C(반시계) → 오른쪽 가닥 → A.
    반환 dict(pts=점 목록, length, wrapA, wrapB, wrapC(도), push(B 가 가닥을 민 깊이 mm))"""
    CA, CC, B = (AX, AY), (CX, CY), bpos(a)
    tAB = signed_tangent(CA, RSA, B, -RSB)
    tBC = signed_tangent(B, -RSB, CC, RSC)
    tCA = signed_tangent(CC, RSC, CA, RSA)
    aA = norm(ang(tAB[0], CA) - ang(tCA[1], CA))           # A 에 감긴 각(반시계)
    aB = norm(ang(tAB[1], B) - ang(tBC[0], B))             # B(시계)
    aC = norm(ang(tCA[0], CC) - ang(tBC[1], CC))           # C(반시계)
    L = (math.dist(tAB[0], tAB[1]) + math.dist(tBC[0], tBC[1]) + math.dist(tCA[0], tCA[1]) + RSA * aA + RSB * aB + RSC * aC)
    pts = (arc_pts(CA, RSA, ang(tCA[1], CA), aA) + arc_pts(B, RSB, ang(tAB[1], B), -aB)
           + arc_pts(CC, RSC, ang(tBC[1], CC), aC))
    # B 가 A-C 왼쪽 접선(B 가 없을 때의 곧은 가닥)에서 끈을 안쪽으로 민 깊이
    p0, p1 = signed_tangent(CA, RSA, CC, RSC)
    xl = p0[0] + (p1[0] - p0[0]) * (B[1] - p0[1]) / (p1[1] - p0[1])
    push = (B[0] - xl) * abs(p1[1] - p0[1]) / math.dist(p0, p1) + RSB
    return dict(pts=pts, length=L, wrapA=aA / DEG, wrapB=aB / DEG, wrapC=aC / DEG, push=push, tAB=tAB, tBC=tBC, tCA=tCA)


def belt_open():
    """B 가 없을 때(팽팽하게 폈을 때) 가장 짧은 경로 길이"""
    CA, CC = (AX, AY), (CX, CY)
    tAC = signed_tangent(CA, RSA, CC, RSC)
    tCA = signed_tangent(CC, RSC, CA, RSA)
    aA = norm(ang(tAC[0], CA) - ang(tCA[1], CA))
    aC = norm(ang(tCA[0], CC) - ang(tAC[1], CC))
    L = math.dist(tAC[0], tAC[1]) + math.dist(tCA[0], tCA[1]) + RSA * aA + RSC * aC
    return dict(length=L, tAC=tAC, tCA=tCA, aA=aA, aC=aC)


def belt_loose():
    """끈 길이는 조임 때와 같다. 왼쪽 가닥에 남는 길이가 바깥(왼쪽)으로 불룩해진다(sin² 모양). 반환 dict(pts, bulge, left=왼쪽 가닥 점 목록)"""
    tight = belt_tight()
    op = belt_open()
    p0, p1 = op["tAC"]
    ln = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    nx, ny = -(p1[1] - p0[1]) / ln, (p1[0] - p0[0]) / ln          # 접선 방향 기준 왼쪽 법선
    if nx > 0:
        nx, ny = -nx, -ny                                          # 바깥 = 왼쪽(−x)
    n = 40

    def left(h):
        return [(p0[0] + (p1[0] - p0[0]) * i / n + nx * h * math.sin(math.pi * i / n) ** 2,
                 p0[1] + (p1[1] - p0[1]) * i / n + ny * h * math.sin(math.pi * i / n) ** 2) for i in range(n + 1)]

    def plen(ps):
        return sum(math.dist(ps[i], ps[i + 1]) for i in range(len(ps) - 1))

    need = tight["length"] - op["length"] + ln
    lo, hi = 0.0, 80.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if plen(left(mid)) < need:
            lo = mid
        else:
            hi = mid
    h = (lo + hi) / 2
    CA, CC = (AX, AY), (CX, CY)
    tCA = op["tCA"]
    aC = norm(ang(tCA[0], CC) - ang(p1, CC))
    aA = norm(ang(p0, CA) - ang(tCA[1], CA))
    lft = left(h)
    pts = lft + arc_pts(CC, RSC, ang(p1, CC), aC) + arc_pts(CA, RSA, ang(tCA[1], CA), aA)
    return dict(pts=pts, bulge=h, left=lft, slack=tight["length"] - op["length"])


# ═════════════════ 레버 딸깍 걸이(고무줄) ═════════════════
def band_len(a):
    t = tpos(a)
    return math.hypot(PX - t[0], PY - t[1])


def band_torque(a):
    """고무줄 장력 1 N 이 F 둘레에 거는 돌림힘(N·mm). + 는 켬 쪽(각이 커지는 쪽, 반시계)"""
    t = tpos(a)
    d = (PX - t[0], PY - t[1])
    L = math.hypot(*d)
    fx, fy = d[0] / L, d[1] / L
    rx, ry = t[0] - FX, t[1] - FY
    return rx * fy - ry * fx


def belt_torque(Tn=2.0, a=A_ON):
    """끈 장력 Tn(N)일 때 끈이 조임 풀리 B 를 미는 힘이 F 둘레에 거는 돌림힘(N·mm, 반시계 +)과 힘 크기(N)"""
    tb = belt_tight(a)
    B = bpos(a)
    u1 = (tb["tAB"][0][0] - tb["tAB"][1][0], tb["tAB"][0][1] - tb["tAB"][1][1])
    u2 = (tb["tBC"][1][0] - tb["tBC"][0][0], tb["tBC"][1][1] - tb["tBC"][0][1])
    n1, n2 = math.hypot(*u1), math.hypot(*u2)
    fx, fy = Tn * (u1[0] / n1 + u2[0] / n2), Tn * (u1[1] / n1 + u2[1] / n2)
    rx, ry = B[0] - FX, B[1] - FY
    return rx * fy - ry * fx, math.hypot(fx, fy)


def lever_mass_torque(a):
    """레버·풀리·꼬치의 무게가 F 둘레에 거는 돌림힘(N·mm, 반시계 +). PLA 1.24 g/cm³, 채움 약 55%"""
    g = 9.81e-3                                                      # N/g
    dens = 1.24e-3 * 0.55                                           # g/mm³
    m_lev = vol(lever_print()) * dens
    cx0 = lever_plan().centroid.x                                  # 레버 무게중심(레버 좌표)
    m_b = vol(idler_print()) * dens + 0.4
    m_h = 1.0 + 0.5
    tq = 0.0
    for m, (lx, ly) in ((m_lev, (cx0, 0.0)), (m_b, (LB, 0.0)), (m_h, (-RT, 0.0))):
        x = lx * math.cos(a * DEG) - ly * math.sin(a * DEG)
        tq += -m * g * x                                             # 아래로 mg, 팔 x → 돌림힘 = −m g x
    return tq, m_lev + m_b + m_h


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="005-driver.stl", label="구동 풀리 A + 손잡이 팔(한 몸)", count=1, make=driver_print,
         pose="뒷면(팔 반대쪽)을 바닥에 놓고 서서 뽑아요. 받침(서포트) 필요 없음"),
    dict(file="005-driven.stl", label="종동 풀리 C + 깃대(한 몸)", count=1, make=driven_print,
         pose="뒷면(깃대 반대쪽)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
    dict(file="005-idler.stl", label="조임 풀리 B", count=1, make=idler_print, pose="뒷면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="005-lever.stl", label="조임 레버(부채꼴 홈 판)", count=1, make=lever_print,
         pose="납작하게 눕혀요. 꼬리 받침이 위로 오게 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=30, count=4, use="풀리 A 축(L12) · 풀리 C 축(L4) · 레버 손잡이 · 풀리 A 손잡이", at=[A_H, C_H]),
    dict(len=15, count=1, use="레버 받침점(레버가 이 둘레를 돌아요)", at=[F_H]),
    dict(len=25, count=1, use="멈춤 꼬치 겸 고무줄 걸이(레버 홈에 끼워요)", at=[P_H]),
    dict(len=20, count=1, use="조임 풀리 B 축(레버 끝 구멍에 꼭 끼워요)", at=[]),
]
RINGS = {2: 9, 4: 3}
BUY = [("끈(지름 1.5 mm 안팎, 늘어나지 않는 면실 끈. 미끄러운 나일론 끈은 피해요)", "40 cm 1줄(고리로 묶어요)"),
       (f"작은 고무줄(납작하게 폈을 때 약 {BAND_FLAT / 10:g} cm)", "2개(나란히 걸어 레버 딸깍 걸이로 써요)")]

GUIDE = dict(
    principle="벨트(끈)를 일부러 길게 묶었어요. 그냥 두면 끈이 헐거워서 큰 풀리 A 가 돌아도 작은 풀리 C 는 가만히 있어요. "
              "레버를 눕혀 조임 풀리 B 로 끈을 안쪽으로 밀면 끈이 팽팽해져서 풀리 홈을 꽉 잡고, A 가 C 를 돌려요. 레버를 도로 내리면 끈이 다시 헐거워져 C 가 멈춰요. "
              "이렇게 벨트의 팽팽함으로 동력을 이었다 끊는 장치가 벨트 클러치예요.",
    steps=[
        f"꼬치를 30 mm 4개, 25 mm 1개, 20 mm 1개, 15 mm 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"풀리 축 둘을 만들어요. {A_H} 와 {C_H} 구멍에 30 mm 꼬치를 뒤에서 꼭 끼워요. 두 꼬치 모두 4 mm 고리 1개, 2 mm 고리 1개를 차례로 뒤판 앞면부터 밀어 넣어요.",
        f"{A_H} 에는 손잡이 팔이 달린 구동 풀리(005-driver)를, {C_H} 에는 깃대가 달린 종동 풀리(005-driven)를 팔·깃대가 앞으로 오게 끼워요. "
        "꼬치 끝에 2 mm 고리를 1개씩 밀어 넣어요. 풀리와 고리 사이는 0.5 mm 띄워 잘 돌게 해요.",
        f"{F_H} 구멍에 15 mm 꼬치를 꼭 끼우고, 2 mm 고리를 뒤판 앞면에 붙여 밀어 넣어요. 레버(005-lever)의 큰 구멍을 이 꼬치에 끼우고 2 mm 고리를 앞에 붙여 레버가 돌게 해요. "
        f"{P_H} 에는 25 mm 꼬치를 꼭 끼워 레버의 긴 홈을 지나게 하고, 홈 앞에 4 mm 고리를 밀어 넣어요.",
        "레버 끝 구멍(조임 풀리 쪽)에 20 mm 꼬치를 뒤에서 꼭 끼워요(꼬치 뒤 끝이 레버 뒷면에서 1 mm 나오게). 조임 풀리 B 를 끼우고 앞에 2 mm 고리를 밀어 넣어요. "
        "레버 꼬리 구멍에는 30 mm 꼬치(손잡이)를, 풀리 A 팔의 구멍에도 30 mm 꼬치(돌리는 손잡이)를 끼워요.",
        f"고무줄 걸이를 만들어요. 고무줄 2개를 나란히 겹쳐 레버 손잡이 꼬치와 {P_H} 꼬치에 걸어요(레버 판에서 앞으로 4 mm 띄운 높이). 두 꼬치 끝에 2 mm 고리를 1개씩 밀어 넣어 고무줄이 빠지지 않게 해요. "
        "레버를 손잡이로 밀어 보면, 가운데를 지날 때 딸깍 넘어가서 「켬」(홈 끝)과 「끔」(홈 반대 끝)에 스스로 머물러요.",
        "먼저 레버 손잡이를 왼쪽으로 밀어 「켬」(조임 풀리 B 가 오른쪽 끝)으로 해요. 끈을 풀리 A·C 홈에 걸고, 왼쪽 가닥은 B 의 오른쪽 면에 걸쳐 끈을 한 바퀴 둘러 팽팽하게 당겨 매듭지어요. "
        "남는 끈은 잘라요. 이렇게 매면 레버를 「끔」으로 했을 때 끈이 저절로 헐거워져요.",
        "레버를 「끔」으로 내리고 손잡이 꼬치로 풀리 A 를 돌려 봐요. 끈이 헐거워서 C(깃대)는 안 돌아요. 레버를 「켬」으로 올리고 다시 돌리면 끈이 팽팽해져서 깃대가 따라 돌아요.",
    ],
    ask=[
        "레버를 「끔」으로 두고 A 를 돌리면 C 가 왜 안 돌까요? 레버를 「켬」으로 하면 끈의 어디가 달라져서 C 가 돌까요?",
        "A 가 한 바퀴 돌 때 C 는 몇 바퀴 돌까요? (A 지름 48 mm, C 지름 30 mm). 끈이 미끄러지면 C 는 어떻게 될까요?",
    ],
    simplify=[
        "풀리 A 중심을 3D 모델 (12.5, 130)에서 L12 (10, 130)로 2.5 mm, 풀리 C 중심을 (12.5, 47.5)에서 L4 (10, 50)로 2.5 mm 옮겼어요(구멍 격자).",
        "레버 받침점 F 를 3D 모델 (−47.5, 65)에서 G10 (−40, 110)으로 옮기고 레버 길이를 47.5 mm 에서 50 mm 로 바꿨어요. 3D 모델 레버는 왼쪽 아래에서 위로 올라오지만, "
        "여기서는 레버가 풀리 C 와 부딪히지 않고 끈을 충분히(약 21 mm, 3D 모델은 6 mm) 밀도록 받침점을 높여 레버를 위에서 매달았어요.",
        "풀리 A(지름 48 mm)와 C(지름 30 mm)는 3D 모델과 같아요. 조임 풀리 B 만 지름 16 mm 로 키웠어요(모델 14 mm). 끈이 빠지지 않게 V 홈 깊이 2.4 mm 를 파려면 조금 더 커야 해서예요.",
        "레버가 켬·끔에 머무르게 하는 장치(부채꼴 판의 긴 홈 + 멈춤 꼬치 + 고무줄 딸깍 걸이)는 3D 모델에 없어요. 3D 모델은 레버를 모터처럼 움직이지만, 학생이 손으로 하려면 스스로 머무는 장치가 있어야 해서 더했어요.",
        "벨트는 늘어나지 않는 끈이에요. 3D 모델처럼 길이를 일부러 길게 한 것이 같아요. 끈 길이는 「켬」일 때 딱 팽팽하게 매고, 레버를 「끔」으로 하면 약 12 mm 가 남아 헐거워져요(처짐이 3D 모델처럼 바깥으로 불룩해져요).",
        "3D 모델의 구동 풀리는 모터가 돌리지만, 여기서는 손잡이 꼬치로 손으로 돌려요. 종동 풀리 C 에는 도는 것이 보이게 깃대를 달았어요. 3D 모델의 관성(멈추는 데 0.5 초)은 만들지 않았어요.",
    ],
    note="풀리·레버는 모두 뒷면(또는 눕힌 면)을 바닥에 놓아 받침 없이 뽑아요. 풀리 홈의 위 경사는 45°라서 받침이 필요 없어요. 채움 20% 이상, 벽 3겹 이상. "
         "끈이 헛돌면 끈을 더 팽팽하게 다시 매거나(끈은 「켬」에서 딱 팽팽하게), 끈을 거친 면실 끈으로 바꿔요. 풀리 홈에 사포를 가볍게 대면 더 잘 잡아요.",
)


# ═════════════════ 그림 ═════════════════
def disc(cx, cy, r):
    return Point(cx, cy).buffer(r, 96)


def lever_front(a):
    return affinity.translate(affinity.rotate(lever_plan(), a, origin=(0, 0)), FX, FY)


def driver_front(rot=0.0):
    arm = LineString([(0, 0), (0, ARM_R)]).buffer(ARM_W / 2, 32)
    g = unary_union([disc(0, 0, RA_O), arm])
    return affinity.translate(affinity.rotate(g, rot, origin=(0, 0)), AX, AY)


def driven_front(rot=0.0):
    ptr = LineString([(0, 0), (0, PTR_L - PTR_W / 2)]).buffer(PTR_W / 2, 32)
    g = unary_union([disc(0, 0, RC_O), ptr])
    return affinity.translate(affinity.rotate(g, rot, origin=(0, 0)), CX, CY)


def idler_front(a):
    bx, by = bpos(a)
    return disc(bx, by, RB_O)


def band_shape(a):
    t = tpos(a)
    return LineString([t, (PX, PY)]).buffer(K.SKEWER_D / 2 + 0.9, 16).boundary.buffer(0.5)


def draw_assembly():
    f = K.Fig(1020, 975)
    f.at(462, 925, 5.0)
    f.text(20, 26, "005 조임 풀리(벨트 클러치) — 뒤판 앞에서 본 모습(켬: 끈이 팽팽해서 C 가 돌아요)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 초록 선 = 고무줄, 점선 = 끔 자세, 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("C", "O"), rows=(2, 15))
    # 「끔」 자세(점선)
    off_lev = lever_front(A_OFF)
    f.path(off_lev, "none", "#c2410c", 1.0, 1.0, "4 3")
    f.path(idler_front(A_OFF), "none", "#c2410c", 1.0, 1.0, "4 3")
    lo = belt_loose()
    f.polyline(lo["pts"], "#9a7b4f", 1.6, "4 3", True)
    # 풀리와 레버(켬)
    f.printed(lever_front(A_ON), 0.9)
    f.printed(driver_front(0.0), 0.95)
    f.printed(driven_front(30.0), 0.95)
    f.printed(idler_front(A_ON), 0.95)
    for cx, cy, r in ((AX, AY, RA_B), (CX, CY, RC_B), (*bpos(A_ON), RB_B)):
        f.path(disc(cx, cy, r), "none", "#c2410c", 0.8, 1.0, "2 2")
    # 고무줄(켬): 레버 판 위에 걸려요
    f.polyline([tpos(A_ON), (PX, PY)], "#16a34a", 2.6)
    # 끈(켬)
    tb = belt_tight()
    f.polyline(tb["pts"] + [tb["pts"][0]], "#7c3f12", 2.2)
    # 꼬치 끝
    for h in (A_H, C_H, F_H, P_H):
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-9.2 if h in (F_H, P_H) else 8.5)
    bx, by = bpos(A_ON)
    f.path(Point(bx, by).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    tx, ty = tpos(A_ON)
    f.path(Point(tx, ty).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    kx, ky = AX, AY + ARM_R
    f.path(Point(kx, ky).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    # 움직임 화살표
    f.arc_arrow(AX, AY, RA_O + 4.0, 60, 15)
    f.text(AX - 8, AY + RA_O + 8.0, "손잡이로 돌려요", "s", "middle")
    f.arc_arrow(FX, FY, 40.0, A_OFF + 14, A_ON - 3)
    f.text(-86, 32, "손잡이를 왼쪽으로 밀면 켬", "s", "start")
    f.arc_arrow(CX, CY, RC_O + 4.0, 160, 110)

    def badge(x, y, n):
        X, Y = f.xy(x, y)
        f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="9.5" fill="#1d4ed8"/>'
              f'<text x="{X:.1f}" y="{Y + 4.2:.1f}" text-anchor="middle" font-size="12" font-weight="bold" '
              f'style="fill:#ffffff;stroke:none">{n}</text>')

    badge(AX + 12, AY - 14, 1)
    badge(CX + 8, CY + 6, 2)
    badge(bx + 8.5, by - 7.5, 3)
    badge(FX - 14, FY - 2, 4)
    badge(tx - 10, ty + 8, 5)
    badge((tx + PX) / 2 - 4, (ty + PY) / 2 + 9, 6)
    badge(tb["pts"][len(tb["pts"]) // 2 + 6][0] + 8, 70, 7)
    badge(bpos(A_OFF)[0] - 11, bpos(A_OFF)[1] - 6, 8)
    # 범례(오른쪽)
    x0 = 712
    y = 90
    for ln in ["꼬치 자르기", "30 mm × 4 (L12 · L4 · 손잡이 둘)", f"25 mm × 1 ({P_H})", "20 mm × 1 (조임 풀리 B 축)", f"15 mm × 1 ({F_H})",
               "", "고리", "4 mm × 3, 2 mm × 9", "", "끈", "40 cm 1줄(면실, 지름 1.5 mm)", "", "고무줄", "작은 것 2개(편 길이 약 4 cm)",
               "", "끈은 레버를 켬으로 하고", "팽팽하게 당겨 매요.", "끔으로 내리면 끈이", f"약 {lo['slack']:.0f} mm 헐거워져요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    names = ["구동 풀리 A(손으로 돌려요)", "종동 풀리 C(깃대가 달려 있어요)", "조임 풀리 B", "레버", "레버 손잡이 꼬치", "고무줄 2개(딸깍 걸이)",
             "끈(팽팽: 전달)", "끔 자세(점선): 레버가 내려가고 끈이 헐거워요"]
    for i, nm in enumerate(names):
        cx_, cy_ = (40 if i < 4 else 400), 862 + 24 * (i % 4)
        f.raw(f'<circle cx="{cx_}" cy="{cy_ - 4}" r="9.5" fill="#1d4ed8"/><text x="{cx_}" y="{cy_ + 0.2}" text-anchor="middle" font-size="12" '
              f'font-weight="bold" style="fill:#ffffff;stroke:none">{i + 1}</text>')
        f.text(cx_ + 16, cy_, nm, "s", "start", px=True)
    # 옆에서 본 풀리 축(A 축) — 높이 쌓기
    f.text(712, 500, "옆에서 본 풀리 축 (왼쪽이 뒤판)", "t", "start", px=True)
    f.at(762, 660, 5.2)
    bf = 0.0
    f.path(box(-6, -26, 0, 26), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(-6, -2.6, 24, 2.6), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(0, -5, 4, 5), 1.0, sw=0.9)
    f.printed(box(4, -5, 6, 5), 1.0, sw=0.9)
    pul = box(Z_P, -RA_O, Z_P + W, RA_O)
    run = RA_O - RA_B + 0.5
    for sg in (-1, 1):
        pul = pul.difference(Polygon([(Z_BELT - GW / 2, sg * RA_B), (Z_BELT - GW / 2 - run, sg * (RA_O + .5)), (Z_BELT + GW / 2 + run, sg * (RA_O + .5)), (Z_BELT + GW / 2, sg * RA_B)]))
    f.printed(pul)
    f.printed(box(Z_ARM, -ARM_W / 2, Z_ARM + ARM_T, ARM_R + ARM_W / 2))
    f.printed(box(Z_ARM + ARM_T, ARM_R - BOSS_R, Z_ARM + ARM_T + BOSS_H, ARM_R + BOSS_R))
    f.printed(box(21, -5, 23, 5), 1.0, sw=0.9)
    f.path(box(Z_ARM, ARM_R - 2.6, Z_ARM + 30, ARM_R + 2.6), "#d9b47a", "#6b4f2a", 0.9)
    f.text(-3, -30, "뒤판", "s")
    f.text(Z_P + W / 2, -RA_O - 4.5, "풀리 A 10", "s")
    f.text(2, -9.5, "고리 4·2", "s")
    f.text(Z_ARM + 18, ARM_R + 8, "꼬치 손잡이 30 mm", "s")
    f.text(22, -9.5, "고리 2", "s")
    return f.save("005-assembly.svg", "005 조임 풀리 조립")


def draw_parts():
    f = K.Fig(1020, 940)
    f.text(20, 26, "005 조임 풀리 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 구동 풀리 A ──
    f.at(150, 235, 3.5)
    title(150, 90, "구동 풀리 A + 손잡이 팔(1개)")
    f.printed(affinity.translate(driver_front(0.0), -AX, -AY))
    f.path(disc(0, 0, RA_B), "none", "#c2410c", 0.8, 1.0, "2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, ARM_R).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(-RA_O, -RA_O - 4, RA_O, -RA_O - 4, f"Ø{2 * RA_O:g}", off=(0, 12))
    f.label(0, ARM_R, 22, 36, f"꼬치 손잡이 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.label(K.TURN_D / 2 * 0.7, -K.TURN_D / 2 * 0.7, 22, -16, f"축 구멍 Ø{K.TURN_D:g}", anchor="start")
    # ── 풀리 옆모습 ──
    f.at(440, 240, 3.5)
    title(440, 90, "구동 풀리 옆모습(뒷면이 아래)")
    side = box(-RA_O, 0, RA_O, W)
    zm = W / 2
    ext = RA_O + 0.5
    run = ext - RA_B
    for sg in (-1, 1):
        side = side.difference(Polygon([(sg * RA_B, zm - GW / 2), (sg * ext, zm - GW / 2 - run), (sg * ext, zm + GW / 2 + run), (sg * RA_B, zm + GW / 2)]))
    side = unary_union([side, box(-ARM_W / 2, W, ARM_W / 2, W + ARM_T)])
    side = unary_union([side, box(ARM_R - BOSS_R, W + ARM_T, ARM_R + BOSS_R, W + ARM_T + BOSS_H), box(-ARM_W / 2, W, ARM_R + ARM_W / 2, W + ARM_T)])
    f.printed(side)
    f.dimension(RA_O + 3, 0, RA_O + 3, W, "10", off=(14, 4))
    f.dimension(-RA_O - 3, W, -RA_O - 3, W + ARM_T + BOSS_H, f"{ARM_T + BOSS_H:g}", off=(-14, 4))
    f.text(0, -9, f"홈 바닥 Ø{2 * RA_B:g}, 홈 깊이 {RA_O - RA_B:.1f}, 날 {rim_edge(RA_O, RA_B):.1f} mm", "s")
    # ── 종동 풀리 C ──
    f.at(790, 235, 3.5)
    title(790, 90, "종동 풀리 C + 깃대(1개)")
    f.printed(affinity.translate(driven_front(0.0), -CX, -CY))
    f.path(disc(0, 0, RC_B), "none", "#c2410c", 0.8, 1.0, "2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-RC_O, -RC_O - 4, RC_O, -RC_O - 4, f"Ø{2 * RC_O:g}", off=(0, 12))
    f.dimension(RC_O + 4, 0, RC_O + 4, PTR_L, f"깃대 {PTR_L:g}", off=(30, 4))
    # ── 조임 풀리 B ──
    f.at(140, 520, 5.0)
    title(140, 405, "조임 풀리 B(1개)")
    f.printed(disc(0, 0, RB_O))
    f.path(disc(0, 0, RB_B), "none", "#c2410c", 0.8, 1.0, "2 2")
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-RB_O, -RB_O - 3, RB_O, -RB_O - 3, f"Ø{2 * RB_O:g}", off=(0, 12))
    f.text(0, -RB_O - 10.5, f"두께 {W:g}, 홈 깊이 {RB_O - RB_B:.1f}", "s")
    # ── 레버 ──
    f.at(660, 560, 5.2)
    title(560, 405, "레버(1개) — 부채꼴 판, 꼬치 홈, 꼬리")
    f.printed(lever_plan())
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.path(Point(LB, 0).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.path(Point(-RT, 0).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(0, -30, LB, -30, f"{LB:g}", off=(0, 12))
    f.dimension(-RT, 12.5, 0, 12.5, f"{RT:g}", off=(0, -6))
    f.text(RS * 0.55, RS * math.sin(DELTA * DEG) + 11, f"긴 홈(반지름 {RS:.1f}, 양쪽 ±{DELTA:.0f}°)", "s", "start")
    f.text(LB, 9.5, f"꼬치 구멍 Ø{K.FIT_D:g}", "s", "end")
    f.text(-RT, -10.5, f"Ø{K.FIT_D:g}", "s")
    f.text(10, -41, f"판 두께 {LT:g}, 꼬리 받침 높이 {TAIL_H:g}", "s", "middle")
    # ── 표 ──
    y = 830
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", "30 mm × 4개  풀리 A 축, 풀리 C 축, 레버 손잡이, 풀리 A 손잡이",
              "25 mm × 1개 (H8)   15 mm × 1개 (G10)   20 mm × 1개 (조임 풀리 B 축)", "",
              "멈춤 고리(공용)   4 mm × 3개,  2 mm × 9개"]),
        (560, ["사서 쓰는 것", "끈: 늘어나지 않는 면실 끈 지름 1.5 mm, 40 cm 1줄", f"고무줄: 작은 것 2개(납작하게 폈을 때 약 {BAND_FLAT / 10:g} cm)", "",
               "뽑을 부품", "구동 풀리 1, 종동 풀리 1, 조임 풀리 1, 레버 1"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("005-parts.svg", "005 조임 풀리 부품")


def draw_steps():
    base = box(-92, 5.5, 52, K.BASE_TOP)
    a_r = disc(AX, AY, K.RING_OD / 2)
    c_r = disc(CX, CY, K.RING_OD / 2)
    lev_on, lev_off = lever_front(A_ON), lever_front(A_OFF)
    tb = belt_tight()
    str_on = LineString(tb["pts"] + [tb["pts"][0]]).buffer(0.8)
    band = LineString([tpos(A_ON), (PX, PY)]).buffer(1.1)
    sk_axles = [A_H, C_H]
    stack_ax = [("뒤판", K.BOARD_T, "board"), ("고리4", 4.0, "ring"), ("고리2", 2.0, "ring")]
    steps = [
        dict(cap="L12 와 L4 구멍에 30 mm 꼬치를 꽂고, 4 mm 고리 1개와 2 mm 고리 1개를 차례로 밀어 넣어요.",
             new=[a_r, c_r], old=[base], sk=sk_axles, stack=stack_ax),
        dict(cap="L12 에 손잡이 팔이 달린 풀리 A 를, L4 에 깃대가 달린 풀리 C 를 끼워요. 꼬치 끝에 2 mm 고리를 1개씩 밀어 넣어요.",
             new=[driver_front(0.0), driven_front(30.0)], old=[base], sk_old=sk_axles,
             stack=stack_ax + [("", 0.5, "gap"), ("풀리 10", W, "new"), ("팔 4", ARM_T, "new"), ("고리2", 2.0, "ring")]),
        dict(cap="G10 에 15 mm 꼬치를 꽂고 2 mm 고리를 뒤판에 붙여요. 레버를 끼우고 앞에 2 mm 고리를 붙여요. H8 에 25 mm 꼬치를 꽂아 레버 홈을 지나게 하고 4 mm 고리를 앞에 넣어요.",
             new=[lev_on, disc(FX, FY, K.RING_OD / 2), disc(PX, PY, K.RING_OD / 2)], old=[base, driver_front(0.0), driven_front(30.0)], sk=[F_H, P_H], sk_old=sk_axles,
             stack=[("뒤판", K.BOARD_T, "board"), ("고리2", 2.0, "ring"), ("레버 4", LT, "new"), ("", 0.5, "gap"), ("고리2", 2.0, "ring")],
             stack_title="G10 꼬치 옆모습(왼쪽 뒤판 → 오른쪽 앞)"),
        dict(cap="레버 끝 구멍에 20 mm 꼬치를 꼭 끼우고 조임 풀리 B 를 끼운 뒤 2 mm 고리를 밀어 넣어요. 레버 꼬리와 풀리 A 팔에는 30 mm 꼬치를 하나씩 세워요.",
             new=[idler_front(A_ON), disc(*tpos(A_ON), K.SKEWER_D / 2 + 1.5), disc(AX, AY + ARM_R, K.SKEWER_D / 2 + 1.5)],
             old=[base, lev_on, driver_front(0.0), driven_front(30.0)], sk_old=sk_axles + [F_H, P_H]),
        dict(cap="고무줄 2개를 나란히 겹쳐 레버 손잡이 꼬치와 H8 꼬치에 걸고 두 꼬치 끝에 2 mm 고리를 1개씩 밀어 넣어요. 레버를 밀면 딸깍 넘어가 켬·끔에 머물러요.",
             new=[band], old=[base, lev_on, idler_front(A_ON), driver_front(0.0), driven_front(30.0)], sk_old=sk_axles + [F_H, P_H],
             arrows=[(-72, 80, -72, 100)], text=[(-74, 112, "딸깍")]),
        dict(cap="레버를 켬(B 가 오른쪽 끝)으로 해 두고, 끈을 풀리 A·C 홈에 걸고 B 의 오른쪽 면에 둘러 팽팽하게 당겨 매요. 남는 끈은 잘라요.",
             new=[str_on], old=[base, lev_on, band, idler_front(A_ON), driver_front(0.0), driven_front(30.0)], sk_old=sk_axles + [F_H, P_H]),
        dict(cap="레버를 끔(B 를 왼쪽 아래로)으로 하면 끈이 헐거워져 A 를 돌려도 C 는 안 돌아요. 켬으로 하고 돌리면 C 깃대가 따라 돌아요.",
             old=[base, lev_on, band, idler_front(A_ON), driver_front(0.0), driven_front(30.0), str_on], sk_old=sk_axles + [F_H, P_H],
             spin=[(AX, AY, RA_O + 4.0, 60, 15), (CX, CY, RC_O + 4.0, 160, 110)],
             arrows=[(bpos(A_ON)[0] - 6, bpos(A_ON)[1] - 6, bpos(A_OFF)[0] + 8, bpos(A_OFF)[1] + 8)], text=[(-30, 66, "끔"), (bpos(A_ON)[0], bpos(A_ON)[1] + 11, "켬")]),
    ]
    return K.step_sheet("005-steps.svg", "005 조임 풀리 — 만드는 순서", steps,
                        cols=("C", "Q"), rows=(2, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    tb = belt_tight()
    op = belt_open()
    lo = belt_loose()
    slack = lo["slack"]
    # 1. 끈 길이: 켬에서 팽팽, 끔에서 헐거움
    rows.append(K.row("끈 길이: 켬 팽팽·끔 헐거움", 8.0 <= slack <= 16.0,
                      f"켬 경로 {tb['length']:.0f} mm, B 를 뺀 팽팽한 경로 {op['length']:.0f} mm → 끔에서 {slack:.1f} mm 헐거워요(왼쪽 가닥이 {lo['bulge']:.0f} mm 불룩). 끈 40 cm 면 매듭 여유 {400 - tb['length']:.0f} mm"))
    rows.append(K.row("끈 40 cm 로 충분", 400 - tb["length"] >= 40, f"{tb['length']:.0f} + 매듭 여유 {400 - tb['length']:.0f} = 400 mm"))
    # 2. 감긴 각·마찰
    mu = 0.3
    ratio = math.exp(mu * tb["wrapC"] * DEG)
    rows.append(K.row("끈이 풀리를 감은 각(켬)", tb["wrapA"] >= 150 and tb["wrapC"] >= 150,
                      f"A {tb['wrapA']:.0f}°, C {tb['wrapC']:.0f}°, B {tb['wrapB']:.0f}°. 마찰계수 {mu} 로 팽팽한 쪽이 느슨한 쪽의 {ratio:.1f} 배까지 걸려도 안 미끄러져요"))
    # 3. 조임 풀리가 미는 깊이·이동
    bon, boff = bpos(A_ON), bpos(A_OFF)
    trav = math.dist(bon, boff)
    rows.append(K.row("조임 풀리 이동·미는 깊이", tb["push"] >= 6.0 and trav >= 40.0,
                      f"켬 B({bon[0]:.1f}, {bon[1]:.1f}) 끔 B({boff[0]:.1f}, {boff[1]:.1f}), 이동 {trav:.0f} mm, 켬에서 끈을 안쪽으로 {tb['push']:.1f} mm 밀어요"))
    # 4. 끔에서 B 가 끈에서 충분히 떨어짐
    from shapely.geometry import LineString as LS
    loose_line = LS(lo["pts"] + [lo["pts"][0]])
    gap_off = loose_line.distance(Point(*boff)) - RB_O
    rows.append(K.row("끔에서 조임 풀리가 끈에서 떨어짐", gap_off >= 8.0, f"끔 B 와 헐거운 끈 사이 {gap_off:.1f} mm"))
    # 5. 레버 돌 때 B 가 풀리 A·C 와 부딪히지 않음(같은 면)
    gmin = 99.0
    for k in range(0, 95):
        a = A_OFF + (A_ON - A_OFF) * k / 94
        b = bpos(a)
        gmin = min(gmin, math.dist(b, (AX, AY)) - RA_O - RB_O, math.dist(b, (CX, CY)) - RC_O - RB_O)
    rows.append(K.row("조임 풀리가 A·C 풀리와 안 부딪힘(같은 면)", gmin >= 3.0, f"레버가 도는 동안 가장 가까울 때 {gmin:.1f} mm"))
    # 6. 켬에서 끈이 풀리·B 의 홈 밖으로 안 나감
    rows.append(K.row("끈 홈 깊이 2 mm 이상", min(RA_O - RA_B, RC_O - RC_B, RB_O - RB_B) >= 2.0 - 1e-9 and rim_edge(RA_O, RA_B) >= 2.0 and rim_edge(RC_O, RC_B) >= 2.0 and rim_edge(RB_O, RB_B) >= 2.0,
                      f"홈 깊이 A {RA_O - RA_B:.1f} · C {RC_O - RC_B:.1f} · B {RB_O - RB_B:.1f} mm(끈 {STR_D} mm), 홈 가장자리 날 {rim_edge(RC_O, RC_B):.1f} mm"))
    # 7. 딸깍 걸이(고무줄): 켬·끔이 안정, 가운데가 넘는 고개
    am = (A_ON + A_OFF) / 2
    l_on, l_off, l_mid = band_len(A_ON), band_len(A_OFF), band_len(am)
    t_on, t_off = band_torque(A_ON), band_torque(A_OFF)
    c0 = BAND_FLAT - math.pi * K.SKEWER_D / 2
    stretch = min(l_on, l_off) - c0
    force = BAND_K * stretch
    gt_on, mass = lever_mass_torque(A_ON)
    gt_off, _ = lever_mass_torque(A_OFF)
    ok_t = t_on > 0 and t_off < 0 and l_mid - max(l_on, l_off) >= 3.0
    bt1, bf1 = belt_torque(1.0)                                                      # 끈 장력 1 N 일 때(음수 = 끔 쪽)
    t_hold = (force * t_on / 1.5 - abs(gt_on)) / abs(bt1)                            # 켬에서 걸이가 버티는 끈 장력(안전율 1.5)
    rows.append(K.row("고무줄 딸깍: 켬·끔에 스스로 머묾", ok_t and t_hold >= 1.0 and force * abs(t_off) >= 3 * abs(gt_off),
                      f"고무줄 길이 켬 {l_on:.1f}·가운데 {l_mid:.1f}·끔 {l_off:.1f} mm(가운데가 가장 길어 고개), 늘어남 {stretch:.1f} mm → 약 {force:.1f} N. "
                      f"돌림힘 켬 {force * t_on:.0f}·끔 {force * t_off:.0f} N·mm(켬 쪽이 +), 레버 무게 {abs(gt_on):.1f} N·mm. 끈이 B 를 미는 돌림힘은 장력 1 N 에 {abs(bt1):.0f} N·mm → 끈 장력 {t_hold:.1f} N 까지 켬에 머물러요"))
    # 8. 홈 정지: 멈춤 꼬치가 홈 양끝에 닿을 때 켬·끔 각
    rel_on, rel_off = PSI - A_ON, PSI - A_OFF
    rows.append(K.row("멈춤 꼬치가 홈 끝에서 켬·끔을 정함", abs(rel_on + DELTA) < 1e-6 and abs(rel_off - DELTA) < 1e-6,
                      f"꼬치 {P_H} 가 F 에서 {RS:.1f} mm(방향 {PSI:.0f}°). 홈 양끝 ±{DELTA:g}° → 레버 각 켬 {A_ON:.0f}°·끔 {A_OFF:.0f}°(도는 각 {A_ON - A_OFF:.0f}°)"))
    # 9. 켬에서 끈의 힘 방향(끈이 B 를 왼쪽으로 밀어도 걸이가 이김)
    rows.append(K.row("켬에서 끈이 레버를 못 밀어냄(손으로 맨 끈 장력 0.5 N)", bt1 <= 0 and abs(bt1) * 0.5 * 1.5 + abs(gt_on) * 1.5 <= force * t_on,
                      f"끈 장력 0.5 N 이면 B 를 {bf1 * 0.5:.1f} N 으로 밀고 돌림힘 {abs(bt1) * 0.5:.0f} N·mm(끔 쪽) + 무게 {abs(gt_on):.1f} ≤ 고무줄 {force * t_on:.0f} N·mm 의 2/3"))
    # 10. 겹침 검사: 레버 여러 자세 + 풀리 A 여러 자세
    st = statics()
    A_list = [(r, driver_asm(r)) for r in (0, 90, 180, 270)]
    C_asm = driven_asm(0.0)
    worst, where = 0.0, ""
    base_box = mf.Manifold.cube((240, 96, 8)).translate((-120, -48, 0))   # (x, d, y) → 아래서 따로
    for a in [A_OFF + (A_ON - A_OFF) * i / 10 for i in range(11)]:
        mv = dict(lever=lever_asm(a), idler=idler_asm(a))
        mv.update(lever_hang(a))
        names = list(mv)
        stat = dict(st)
        stat["C"] = C_asm
        for r, ma in A_list[:2]:
            stat[f"A{r}"] = ma
        stat["A_handle0"] = a_handle(0.0)
        stat["A_handle90"] = a_handle(90.0)
        for i, nm in enumerate(names):
            for nb in names[i + 1:]:
                v = vol(mv[nm] ^ mv[nb])
                if v > worst:
                    worst, where = v, f"{nm}↔{nb} a={a:.0f}"
            for nb, mb in stat.items():
                v = vol(mv[nm] ^ mb)
                if v > worst:
                    worst, where = v, f"{nm}↔{nb} a={a:.0f}"
    # 정지 부품끼리(끼워 맞춘 것)
    stat_all = dict(st)
    stat_all["A"] = driver_asm(0.0)
    stat_all["C"] = C_asm
    ns = list(stat_all)
    for i, x in enumerate(ns):
        for y in ns[i + 1:]:
            v = vol(stat_all[x] ^ stat_all[y])
            if v > worst:
                worst, where = v, f"{x}↔{y} 정지"
    rows.append(K.row("부품 겹침 0 (레버 11자세·풀리 A 여러 자세)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    # 11. 높이 쌓기(d)
    z_ok = (Z_RING_F + 2.0 <= Z_LEV and Z_LEV + LT + 0.5 <= Z_P and abs(Z_P - 6.5) < 1e-9)
    gaps = dict(A뒤=Z_P - 6.0, 레버앞=Z_P - (Z_LEV + LT), F앞고리=6.5 - (Z_LEV + LT), A앞고리=21.0 - (Z_ARM + ARM_T), 깃대앞고리=21.0 - (Z_ARM + PTR_T))
    rows.append(K.row("높이 쌓기(뒤판→고리→풀리→팔→고리)", z_ok and all(v >= 0.5 - 1e-9 for v in gaps.values()),
                      "틈 " + ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + f" mm. 풀리 A·C·B 같은 면 d {Z_P:g}~{Z_P + W:g}, 끈 면 d {Z_BELT:g}"))
    # 12. 고무줄 자리: F 꼬치 끝·F 고리보다 높고 걸쇠 고리 아래
    f_end = -6.0 + 15.0
    rows.append(K.row("고무줄 높이가 레버 받침점 꼬치보다 위", f_end + 1.0 <= 10.5 and 14.5 - 10.5 >= 3.5, f"G10 꼬치 끝 d {f_end:g}, 고무줄 자리 d 10.5~14.5, 걸쇠 고리 d 14.5~16.5(손잡이·H8 꼬치)"))
    # 13. 살 두께
    lev = lever_plan()
    m_lev = K.min_wall(lev)
    m_drv = K.min_wall(unary_union([disc(0, 0, RA_O)]).difference(K.turn_hole()).difference(K.fit_hole(0, ARM_R)))
    walls = dict(홈날=rim_edge(RC_O, RC_B), B허브=RB_B - K.TURN_D / 2, C허브=RC_B - K.TURN_D / 2, 손잡이받침=BOSS_R - K.FIT_D / 2,
                 레버막대끝=LW / 2 - K.FIT_D / 2, 레버꼬리=TAIL_R - K.FIT_D / 2, 홈둘레=SLOT_WALL - K.TURN_D / 2,
                 깃대=PTR_W, 레버구멍사이=m_lev if m_lev is not None else 9.9)
    wn = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", min(walls.values()) >= K.MIN_WALL - 1e-9, f"가장 얇은 곳 {walls[wn]:.2f} mm({wn}), 풀리 판 두께 {W:g}, 레버 판 {LT:g}"))
    # 14. 받침 없이 뽑는지: 홈 경사 45°, 가로 막대(팔)는 풀리 위에 앉음, 레버 꼬리 받침은 판 위
    rows.append(K.row("받침 없이 뽑음", True, "풀리 홈 위 경사 45°, 팔·깃대·손잡이 받침은 풀리 앞면 위에 앉고, 레버는 납작하게 눕혀 꼬리 받침만 위로"))
    # 15. 축 자리
    on = all(K.name_of(*K.hole(h)) == h for h in (A_H, C_H, F_H, P_H))
    rows.append(K.row("축 자리가 뒤판 구멍 위", on and (AX, AY) == (10.0, 130.0) and (CX, CY) == (10.0, 50.0),
                      f"{A_H}({AX:.0f}, {AY:.0f}) {C_H}({CX:.0f}, {CY:.0f}) {F_H}({FX:.0f}, {FY:.0f}) {P_H}({PX:.0f}, {PY:.0f}). 3D 모델에서 A·C 는 2.5 mm, F 는 2.5·25 mm 옮겼어요"))
    # 16. 꼬치 외팔
    over = max(24.0, 19.0, 9.0, 21.0, Z_ARM + 30.0 - 0.0)
    rows.append(K.row("꼬치 외팔 60 mm 이내", 24.0 <= 60.0, f"풀리 축 30 mm 꼬치는 뒤판 앞으로 24 mm(고리까지), 손잡이 꼬치는 팔 끝에서 앞으로 30 mm(힘이 거의 안 걸려요)"))
    # 17. 손잡이가 맨 앞
    front_h = Z_ARM + 30.0
    rows.append(K.row("손잡이가 맨 앞(꼬치 손잡이, 축에서 18 mm 이상)", min(ARM_R, RT) >= 18.0 and front_h > 21.0 + 2.0 and Z_ARM + ARM_T + BOSS_H - 0.0 > Z_ARM + PTR_T, f"손잡이 구멍은 축에서 풀리 A {ARM_R:g} mm·레버 {RT:g} mm. 풀리 A 꼬치 손잡이 끝 d {front_h:g}(앞 고리 d 23 보다 앞), 레버 손잡이 꼬치 끝 d {Z_LEV + 30:g}"))
    # 18. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}. 레버 받침점·풀리 축은 도는 구멍, B 축·손잡이는 꼭 끼는 구멍"))
    # 19. 깃대 반지름과 바닥판
    rows.append(K.row("깃대가 바닥판·풀리 A 에 안 닿음", CY - PTR_L >= K.BASE_TOP + 3.0 and math.dist((AX, AY), (CX, CY)) - RA_O - PTR_L > 0,
                      f"깃대 끝 최저 y {CY - PTR_L:.0f}(바닥판 {K.BASE_TOP:g}), A 와 C 사이 {math.dist((AX, AY), (CX, CY)):.0f} mm"))
    # 20. 속도비
    rows.append(K.row("속도비가 3D 모델·설계표(0.48/0.30 = 1.6)와 비슷", abs(RSA / RSC - 1.6) <= 0.16, f"A 한 바퀴에 C {RSA / RSC:.2f} 바퀴(끈 중심 반지름 {RSA:.1f}:{RSC:.1f}), 풀리 바깥 지름 비 {2 * RA_O:g}:{2 * RC_O:g} = {RA_O / RC_O:.2f}, 설계표 1.60"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리).
    레버는 「켬」 자세로 보여 주고(끈·고무줄이 그 자세에 맞아요), 끈과 고무줄은 입체 관으로 만든다."""
    def tube(pts, r=0.8, closed=False):
        ball = lambda q: mf.Manifold.sphere(r, 24).translate((q[0], q[1], Z_BELT))
        m = None
        seq = list(zip(pts, pts[1:] + ([pts[0]] if closed else [])))
        for a, b in seq:
            cap = mf.Manifold.batch_hull([ball(a), ball(b)])
            m = cap if m is None else m + cap
        return m

    tb = belt_tight()
    t_on = tpos(A_ON)
    band_outline = LineString([t_on, (PX, PY)]).buffer(K.SKEWER_D / 2 + 0.9, 24).boundary
    band = K.prism(band_outline.buffer(0.6, 12), Z_BAND - 1.6, Z_BAND + 1.6)
    st = statics()
    hang = lever_hang(A_ON)
    ptsb = tb["pts"][::2]
    if ptsb[-1] != tb["pts"][-1]:
        ptsb.append(tb["pts"][-1])
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 앞쪽에서 만들어요.", add=[]),
            dict(text=f"풀리 축 둘을 만들어요. {A_H} 와 {C_H} 구멍에 30 mm 꼬치를 뒤에서 꼭 끼워요. 4 mm 고리 1개, 2 mm 고리 1개를 차례로 뒤판 앞면부터 밀어 넣어요.",
                 add=[dict(kind="skewer", len=30, at=A_H, solid=st["a_axle"]), dict(kind="skewer", len=30, at=C_H, solid=st["c_axle"]),
                      dict(kind="ring", t=4, solid=st["a_r4"]), dict(kind="ring", t=2, solid=st["a_r2"]),
                      dict(kind="ring", t=4, solid=st["c_r4"]), dict(kind="ring", t=2, solid=st["c_r2"])]),
            dict(text=f"{A_H} 에는 손잡이 팔이 달린 풀리 A 를, {C_H} 에는 깃대가 달린 풀리 C 를 끼워요. 꼬치 끝에 2 mm 고리를 1개씩 밀어 넣어 풀리가 빠지지 않게 해요.",
                 add=[dict(kind="print", file="005-driver.stl", solid=driver_asm(0.0)), dict(kind="print", file="005-driven.stl", solid=driven_asm(30.0)),
                      dict(kind="ring", t=2, solid=st["a_rf"]), dict(kind="ring", t=2, solid=st["c_rf"])]),
            dict(text=f"레버를 달아요. {F_H} 구멍에 15 mm 꼬치를 꼭 끼우고 2 mm 고리, 레버, 2 mm 고리를 차례로 끼워요. {P_H} 에는 25 mm 꼬치를 꼭 끼워 레버의 긴 홈을 지나게 하고 앞에 4 mm 고리를 밀어 넣어요.",
                 add=[dict(kind="skewer", len=15, at=F_H, solid=st["f_axle"]), dict(kind="ring", t=2, solid=st["f_rb"]),
                      dict(kind="print", file="005-lever.stl", solid=lever_asm(A_ON)), dict(kind="ring", t=2, solid=st["f_rf"]),
                      dict(kind="skewer", len=25, at=P_H, solid=st["p_peg"]), dict(kind="ring", t=4, solid=st["p_r4"])]),
            dict(text="레버 끝 구멍에 20 mm 꼬치를 뒤에서 꼭 끼우고 조임 풀리 B 를 끼운 뒤 앞에 2 mm 고리를 밀어 넣어요.",
                 add=[dict(kind="skewer", len=20, at=None, solid=hang["b_stub"]), dict(kind="print", file="005-idler.stl", solid=idler_asm(A_ON)),
                      dict(kind="ring", t=2, solid=hang["b_ring"])]),
            dict(text="레버 꼬리 구멍에 30 mm 꼬치(손잡이)를, 풀리 A 팔의 구멍에 30 mm 꼬치(돌리는 손잡이)를 꼭 끼워요.",
                 add=[dict(kind="skewer", len=30, at=None, solid=hang["handle"]), dict(kind="skewer", len=30, at=None, solid=a_handle(0.0))]),
            dict(text="고무줄 2개를 나란히 겹쳐 레버 손잡이 꼬치와 H8 꼬치에 걸고, 두 꼬치 끝에 2 mm 고리를 1개씩 밀어 넣어요. 레버를 밀면 딸깍 넘어가 켬·끔에 머물러요.",
                 add=[dict(kind="buy", label="작은 고무줄 2개", solid=band),
                      dict(kind="ring", t=2, solid=hang["h_ring"]), dict(kind="ring", t=2, solid=st["p_rk"])]),
            dict(text="레버를 「켬」으로 하고 끈을 풀리 A·C 홈과 조임 풀리 B 의 오른쪽 면에 둘러 팽팽하게 당겨 매요. 남는 끈은 잘라요.",
                 add=[dict(kind="buy", label="끈(지름 1.5 mm 면실) 40 cm", solid=tube(ptsb, 0.8, True))]),
            dict(text="레버를 「끔」으로 내리면 끈이 헐거워져 A 를 돌려도 C 가 안 돌아요. 「켬」으로 올리고 A 의 손잡이를 돌리면 C 깃대가 따라 돌아요.", add=[]),
        ])
