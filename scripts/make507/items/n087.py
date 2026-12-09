# 087 스스로 뒤집히는 운동 — 053 의 「빗면 기어 셋 + 작은 이중 클러치」 묶음에, 끝까지 가면 저절로 클러치를 넘겨 가로축의 방향을 바꾸는 넘김 장치를 더한다.
# 설계표: docs/mm507-sheets/087.md (베벨 B·C 헐거움, 클러치 D, 바퀴 E 의 스터드, 꺾쇠 G, 연결 막대, 추 달린 지레 F, 원호 홈의 헛돎)
# 053 에서 빌리는 것(뽑지 않음): 「53번의 헛도는 빗면 기어」 2개, 「53번의 작은 이중 클러치」 1개, 「53번의 클러치 미끄럼판」 1개, 틀·C 받침 짜임.
# 새로 뽑는 것: 앞판(뒤쪽 귀 둘을 핀으로 5×7 틀 앞 세로줄에 꽂음) · 추 지레 F 아래 조각(창) · 추 지레 F 위 조각(추 걸이) · 지레 G · 바퀴 E(스터드).
# 왜 앞판인가: E·G·F 는 앞을 보는(z) 축이 필요한데 053 의 5×7 틀은 가로(x) 구멍뿐이다. 앞판에 z 구멍을 원하는 자리에 내고, 앞판은 틀 앞 세로줄 구멍에 핀으로 건다.
# 움직임(앞에서 봄): C 를 앞에서 보아 반시계로 돌린다 → B 에 물리면 가로축 = C 와 같은 쪽 → 가로축 끝 12이 빗면 기어 → E(12이 빗면, 1 : 1)가 반시계.
#   E 의 스터드가 아래에서 G 의 위 팔을 왼쪽에서 밀면 G 가 시계 → 연결 막대(5칸 빔)가 왼쪽 → F 가 오른쪽 기울기에서 서기 시작.
#   F 가 꼭대기를 넘으면 추 무게로 왼쪽으로 넘어지고, F 아래 조각의 창 오른쪽 변이 미끄럼판 손잡이를 쳐서 클러치를 A 쪽으로 밀어 넣는다 → 가로축 거꾸로.
#   창이 손잡이보다 넓어(놀음) 꼭대기를 넘기 전에는 손잡이를 건드리지 않는다 = 꼭대기에서도 클러치가 B 에 물린 채라 스터드가 끝까지 밀어 준다(가운데 멈춤 없음).
# 좌표: 053 과 같다. x = 가로축 방향(오른쪽 +), y = 위, z = 앞. 가로축 높이 48, 5×7 틀 둘이 x = ±19.9(안쪽 면 ±16).
import math
from functools import lru_cache

from shapely import affinity
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

import common as CM
import holes as H
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 87
NAME = "스스로 뒤집히는 운동(빗면 기어와 클러치, 넘어가는 추)"

# ═════════════ 053 에서 그대로 빌린 치수(바꾸지 않음) ═════════════
OY = 6 * STUD                    # 가로축 높이 48
FR_IN = 16.0                     # 틀 안쪽 면 x
FR_OUT = FR_IN + H.THICK         # 틀 바깥 면 x 24(레고 틀 두께 8)
X_IN = 7.4544                    # 헛도는 빗면 기어 안쪽 끝면(꼭짓점에서)
JH, CL_LEN, CL_R = 1.5, 10.2, 6.0
GAP0 = X_IN - JH - CL_LEN / 2    # 가운데에서 턱 끝 ~ 턱 끝 0.85
SL_HALF = 5.8                    # 미끄럼판 반폭(x)
SL_STOP = STUD - SL_HALF         # 미끄럼판이 부시에 닿을 때까지 2.2
SL_Y0 = 3 * STUD - P.PIN_D / 2 - 2.0   # 미끄럼판 아래 끝 19.45
SL_Y1 = 4 * STUD + P.PIN_D / 2 + 2.0   # 미끄럼판 위 끝 36.55
SL_Z0 = 2 * STUD - P.PIN_D / 2 - 2.0   # 미끄럼판 뒤 끝 11.45
HANDLE_Z = 32.0                  # 손잡이 앞 끝 z
ENGAGE = SL_STOP - GAP0          # 끝까지 밀었을 때 턱 겹침 1.35

# ═════════════ 앞판과 층(z) ═════════════
PL_Z0, PL_Z1 = 20.4, 26.4        # 앞판(두께 6). 틀 앞 끝 20 보다 0.4 앞
EAR_Z0 = 10.3                    # 귀 뒤 끝(구멍 z 16 의 눈물 모양 지붕 끝 12.39 에서 살 2 넘게)
L1 = (26.8, 26.8 + T)            # F 아래 조각(손잡이와 같은 높이)
L2 = (L1[1] + 0.4, L1[1] + 0.4 + T)   # 연결 막대(5칸 빔) · 바퀴 E
L3 = (L2[1] + 0.4, L2[1] + 0.4 + T)   # 지레 G (스터드가 여기까지 나옴)
L4 = (L3[1] + 0.4, L3[1] + 0.4 + T)   # F 위 조각(추 걸이) — 맨 앞이라 추가 아무것과도 안 겹침
GROUND = -3.6                    # 책상 면(053 의 7칸 빔 다리 아래 끝)

# ═════════════ 넘김 장치 치수(앞에서 본 평면, mm) ═════════════
PF = (0.0, 1.5)                  # F 흔들 축(앞판 구멍)
A_F = 9.0                        # F 흔들 축 ~ 연결 막대 핀
ROD = 4 * STUD                   # 연결 막대 = 5칸 빔 1번~5번 구멍 32
PG = (4 * STUD, PF[1] + A_F + 12.0)   # G 흔들 축 (32, 22.5)
B_G = PG[1] - (PF[1] + A_F)      # G 흔들 축 ~ 연결 막대 핀 12
EC = (4 * STUD, OY)              # 바퀴 E 축 = 가로축 끝 빗면 기어 꼭짓점 (32, 48)
R_S = 15.0                       # 스터드 자리 반지름
RHO = 3.0                        # 스터드 반지름(Ø6)
STUD_LEN = 7.6                   # 스터드 길이(E 앞면 ~ G 앞면 근처)
R_E = R_S + RHO + 2.0            # 바퀴 E 반지름 20
HW = 3.0                         # G 위 팔 반폭
L_U = 27.0                       # G 위 팔 길이(축 ~ 끝)
HUB_R = 5.0                      # 십자 구멍 둘레 통 반지름
PIN_BOSS = P.PIN_D / 2 + 2.5     # 핀 구멍 둘레 반지름 5.05
# F: 창(놀음) — 꼭대기를 지나 PHI_C 까지 넘어간 뒤에야 창 변이 손잡이에 닿게
PHI_C = -12.0                    # 창 오른쪽 변이 손잡이(+2.2 자리)에 처음 닿는 F 기울기(°, 오른쪽 기울기 +)
H_TOP = SL_Y1 - PF[1]            # 흔들 축 ~ 손잡이 위 모서리 높이 35.05
H_BOT = SL_Y0 - PF[1]
WIN_W = round((SL_STOP + SL_HALF) * math.cos(math.radians(PHI_C)) - H_TOP * math.sin(math.radians(PHI_C)), 2)   # 창 반폭 15.11
WIN_Y0, WIN_Y1 = 13.75, 36.8     # 창 아래·위(흔들 축에서, F 따라)
WIN_WALL = 3.5                   # 창 옆 살
# F 위 조각: 추 걸이
HOOK = [(-12.0, 58.0), (12.0, 58.0)]  # 3칸 축(추 걸이) 십자 구멍 둘 — 좌우 cos 몫이 서로 지워져 돌림힘 = 2·m·g·58·sinφ
W_KG = 0.05                      # 50 g 고리 추 하나
N_W = 2
WEIGHT_H, WEIGHT_D = 38.0, 20.0  # 고리 ~ 바닥, 지름(어림, 다른 번호와 같음)
G_ACC = 9.81
PUSH_N = 0.13                    # 미끄럼판 + 걸린 턱을 빼는 데 드는 힘(어림, 053 계산)
PUSH_MJ = 0.7                    # 미끄럼판을 4.4 mm 옮기는 일(어림)
CRANK_RPS = 1.0                  # C 손잡이 빠르기(1초에 1바퀴로 어림)
# 12이 빗면 기어(상자) 자리 어림: 꼭짓점 ~ 피치원 면 6, ~ 뒷면 8
B12_PITCH, B12_BACK, B12_TIP = 6.0, 8.0, 7.0

# ═════════════ 레고 축·핀 자리 ═════════════
# 053 의 틀 짜임(빌림, 바꾸지 않음): 5×7 틀 둘을 7구멍 변이 앞뒤로 눕게 세움 — 윗변 y 48 · 아랫변 y 16, 앞에서 1번 z 16 … 7번 z −32.
# 틀 안쪽 면마다 7칸 빔 다리 둘(앞 z 16 · 뒤 z −16)을 3·7번 구멍으로 틀 아랫변·윗변 1번·5번에 핀으로 달아 책상(y −3.6)에 세운다.
ROW_Y = (2 * STUD, 6 * STUD)     # 틀 아랫변 · 윗변
COL_Z = (2 * STUD, -4 * STUD)    # 틀 앞 세로 z 16 · 뒤 세로 z −32
LEG_Z = (2 * STUD, -2 * STUD)    # 다리 z
LEG_X = (FR_IN - STUD, FR_IN)    # 다리 x 8~16
BLK_AX = (5 * STUD, -2 * STUD)   # C 받침 축: 뒤 다리 6번
LOCK_PIN = (4 * STUD, -2 * STUD) # 받침 축 멈춤 2칸 빔의 핀: 오른쪽 뒤 다리 5번
FR_C = FR_IN + H.THICK / 2
EAR_X = (FR_OUT, FR_OUT + T)     # 오른쪽 귀 x(왼쪽은 거울) — 틀 바깥 면에 붙음
# 귀 핀 = 틀 앞 세로의 위아래 모서리(아랫변·윗변 1번, 틀 면을 뚫는 구멍). 3칸 핀이 귀 · 틀 · 앞 다리를 한꺼번에 꿴다.
PIN_R = [(ROW_Y[0], COL_Z[0])]                                           # 오른쪽 귀: 아랫변 1번(윗변 1번 쪽은 E 축이 지나가 귀를 못 둠)
PIN_L = [(ROW_Y[0], COL_Z[0]), (ROW_Y[1], COL_Z[0])]                     # 왼쪽 귀: 아랫변 1번 · 윗변 1번
EAR_R_TOP = 22.5 + P.PIN_D / 2 + 2.0    # 오른쪽 귀 위 끝 — G 축(높이 22.5) 끝이 귀에 닿아 멈추게
SL_AX = [(3 * STUD, 2 * STUD), (4 * STUD, 2 * STUD)]                      # 미끄럼판 축(053, 4칸): 두 앞 다리 4·5번 사이
TIE_AX = [(ROW_Y[0], COL_Z[1])]                                          # 아래 잇는 축: 아랫변 7번 하나(앞은 앞판이 잡음)


def deg(a):
    return math.radians(a)


# ═════════════ 4절 링크(앞에서 본 평면) ═════════════
def pin_f(phi):
    """F 의 연결 막대 핀(phi: F 기울기 °, 오른쪽 +)"""
    return (PF[0] + A_F * math.sin(deg(phi)), PF[1] + A_F * math.cos(deg(phi)))


def pin_w(psi):
    """G 의 연결 막대 핀(psi: G 각 °, 반시계 +, 0 = 위 팔이 곧게 위)"""
    return (PG[0] + B_G * math.sin(deg(psi)), PG[1] - B_G * math.cos(deg(psi)))


def _rodlen(phi, psi):
    a, b = pin_f(phi), pin_w(psi)
    return math.hypot(b[0] - a[0], b[1] - a[1])


def psi_of_phi(phi):
    lo, hi = -45.0, 45.0
    for _ in range(60):
        m = (lo + hi) / 2
        if _rodlen(phi, m) < ROD:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def phi_of_psi(psi):
    lo, hi = -45.0, 45.0
    for _ in range(60):
        m = (lo + hi) / 2
        if _rodlen(m, psi) > ROD:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


# ═════════════ F 의 창과 손잡이 ═════════════
def s_left(phi):
    """창 왼쪽 변이 손잡이를 밀 때 미끄럼판 자리(이보다 왼쪽엔 못 있음)"""
    h = H_TOP if phi >= 0 else H_BOT
    return SL_HALF + (-WIN_W + h * math.sin(deg(phi))) / math.cos(deg(phi))


def s_right(phi):
    h = H_TOP if phi <= 0 else H_BOT
    return -SL_HALF + (WIN_W + h * math.sin(deg(phi))) / math.cos(deg(phi))


def _solve(fn, target, lo, hi):
    flo = fn(lo) - target
    for _ in range(80):
        m = (lo + hi) / 2
        fm = fn(m) - target
        if (fm > 0) == (flo > 0):
            lo, flo = m, fm
        else:
            hi = m
    return (lo + hi) / 2


@lru_cache(None)
def phi_rest():
    """오른쪽으로 기대 쉬는 각: 창 왼쪽 변이 손잡이를 +2.2(부시)까지 민 자리"""
    return _solve(s_left, SL_STOP, 0.0, 40.0)


def phi_release():
    """B 가 풀리는 F 각(창 오른쪽 변이 손잡이를 턱 끝 자리 GAP0 까지 민 때)"""
    return _solve(s_right, GAP0, -40.0, 0.0)


def slider_after(phi, s):
    """F 가 phi 일 때 미끄럼판(부시 사이 ±2.2)"""
    s = min(s, s_right(phi))
    s = max(s, s_left(phi))
    return max(-SL_STOP, min(SL_STOP, s))


def torque_g(phi):
    """추 돌림힘(N·m, 오른쪽으로 넘기는 쪽 +)"""
    return N_W * W_KG * G_ACC * HOOK[1][1] / 1000 * math.sin(deg(phi))


def push_force(phi):
    """창이 손잡이를 미는 가로 힘(N) = 돌림힘 ÷ (손잡이 옮김 / F 각) — 가상 일"""
    d = 0.01
    ds = abs(s_right(phi + d) - s_right(phi - d)) / (2 * deg(d)) / 1000   # m/rad
    return abs(torque_g(phi)) / ds


# ═════════════ 스터드와 G 위 팔 ═════════════
def stud_xy(eps):
    return (EC[0] + R_S * math.cos(deg(eps)), EC[1] + R_S * math.sin(deg(eps)))


def _seg_dist(p, a, b):
    ax, ay = a
    bx, by = b
    px, py = p
    vx, vy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)))
    return math.hypot(px - ax - t * vx, py - ay - t * vy)


def arm_tip(psi):
    return (PG[0] - L_U * math.sin(deg(psi)), PG[1] + L_U * math.cos(deg(psi)))


def stud_gap(eps, psi):
    """스터드 ~ G 위 팔(둥근 끝 막대) 틈. 음수면 파고듦"""
    return _seg_dist(stud_xy(eps), PG, arm_tip(psi)) - RHO - HW


def stud_side(eps, psi):
    """+1: 스터드가 위 팔의 왼쪽(반시계 쪽, 밀면 G 시계), −1: 오른쪽"""
    ux, uy = -math.sin(deg(psi)), math.cos(deg(psi))
    sx, sy = stud_xy(eps)
    rx, ry = sx - PG[0], sy - PG[1]
    return 1 if ux * ry - uy * rx > 0 else -1


def push_psi(eps, psi, sgn):
    """스터드가 위 팔을 sgn 쪽(−1 = 시계)으로 밀어 낸 G 각"""
    if stud_gap(eps, psi) >= 0:
        return psi
    lo, hi = 0.0, 40.0
    for _ in range(50):
        m = (lo + hi) / 2
        if stud_gap(eps, psi + sgn * m) < 0:
            lo = m
        else:
            hi = m
    return psi + sgn * hi


@lru_cache(None)
def simulate(step=0.25):
    """C 를 앞에서 보아 반시계로 계속 돌린다. F 오른쪽(B 물림) 쉼에서 시작해 세 번 넘어갈 때까지.
    돌려줌: 기록 [(C 누적 각, E 각, F 각, 미끄럼판, 상태)], 사건 목록, 잘못(틀린 쪽에서 닿음 등)"""
    phi = phi_rest()
    s = SL_STOP
    eps = 90.0                         # 스터드가 맨 위에서 시작
    dirn = +1                          # E 의 돌림 방향(+1 = 반시계, B 물림)
    c = 0.0
    log, events, errs = [], [], []
    pushing = False
    flips = 0
    while flips < 3 and c < 2000:
        eps += dirn * step
        c += step
        psi = psi_of_phi(phi)
        sgn = -1 if phi > 0 else +1    # F 오른쪽 → G 를 시계로 밀어야 함
        if stud_gap(eps, psi) < 0:
            if stud_side(eps, psi) != (1 if sgn < 0 else -1):
                errs.append(f"C {c:.1f}° 에서 스터드가 위 팔의 틀린 쪽에 닿음")
                break
            if not pushing:
                events.append(("닿음", c, eps, phi))
                pushing = True
            psi = push_psi(eps, psi, sgn)
            phi = phi_of_psi(psi)
            if phi * sgn > 0 or abs(phi) < 1e-9:       # 꼭대기를 넘음
                events.append(("꼭대기", c, eps, 0.0))
                # 넘어짐: 추가 반대쪽 쉼까지(창이 손잡이를 밀어 클러치를 옮김)
                tgt = -phi_rest() if sgn < 0 else phi_rest()
                for ph in np.linspace(phi, tgt, 60):
                    s = slider_after(ph, s)
                phi = tgt
                events.append(("넘어감", c, eps, phi, s))
                dirn = -dirn
                flips += 1
                pushing = False
        elif pushing:
            errs.append(f"C {c:.1f}° 에서 꼭대기 전에 스터드가 위 팔 끝을 지나감(F 가 되돌아감)")
            break
        log.append((c, eps, phi, s, dirn))
    return tuple(log), tuple(events), tuple(errs)


def fall_dynamics(phi0_dot, dt=2e-5):
    """꼭대기(φ = 0)에서 넘어지기 시작해 B 가 풀릴 때 · A 에 다 물릴 때까지(마찰 PUSH_N 만큼 뺌).
    phi0_dot: 꼭대기에서 스터드가 주던 빠르기(rad/s). 돌려줌: (B 가 풀린 때 초, A 에 다 물린 때 초 또는 None, 끝 빠르기 rad/s)"""
    inertia = N_W * W_KG * ((HOOK[1][0] ** 2 + HOOK[1][1] ** 2) / 1e6)
    th, w, t = 0.0, -abs(phi0_dot), 0.0       # 왼쪽으로(음수) 넘어짐
    s = SL_STOP
    t_rel = None
    while t < 1.0:
        phi = math.degrees(th)
        load = 0.0
        s_new = slider_after(phi, s)
        if s_new < s - 1e-9:
            d = 0.01
            dsdphi = abs(s_right(phi + d) - s_right(phi - d)) / (2 * deg(d)) / 1000
            load = PUSH_N * dsdphi
        s = s_new
        acc = (torque_g(phi) - math.copysign(load, torque_g(phi))) / inertia
        w += acc * dt
        th += w * dt
        t += dt
        if t_rel is None and s < GAP0:
            t_rel = t
        if s <= -SL_STOP + 1e-6 and math.degrees(th) <= -phi_rest():
            return t_rel, t, w
        if w > 0:
            return t_rel, None, w
    return t_rel, None, w


# ═════════════ 부품 평면 모양(제 좌표: 흔들 축이 원점, 지레가 +y) ═════════════
def f_low_plan():
    """F 아래 조각: 십자 구멍(흔들 축) + 연결 막대 핀 구멍 + 손잡이가 드나드는 창"""
    outer = unary_union([
        Point(0, 0).buffer(HUB_R + 1.0, 64),
        box(-PIN_BOSS, 0, PIN_BOSS, A_F),
        Point(0, A_F).buffer(PIN_BOSS, 48),
        box(-WIN_W - WIN_WALL, WIN_Y0 - 3.0, WIN_W + WIN_WALL, WIN_Y1 + 3.0).buffer(2.0, 16).buffer(-2.0, 16),
        Polygon([(-PIN_BOSS, A_F), (PIN_BOSS, A_F), (WIN_W, WIN_Y0 - 3.0), (-WIN_W, WIN_Y0 - 3.0)]),
    ])
    holes = unary_union([P.cross_hole(0, 0), P.round_hole(0, A_F), box(-WIN_W, WIN_Y0, WIN_W, WIN_Y1)])
    return outer.difference(holes)


def f_top_plan():
    """F 위 조각: 십자 구멍(흔들 축) + 곧은 막대 + 위 가로대(추 걸이 3칸 축 십자 구멍 둘)"""
    hy = HOOK[0][1]
    bar = LineString([(0, 0), (0, hy)]).buffer(4.0, 16)
    cross = LineString([HOOK[0], HOOK[1]]).buffer(4.9, 32)
    g = unary_union([Point(0, 0).buffer(HUB_R + 0.5, 64), bar, cross])
    return g.difference(unary_union([P.cross_hole(0, 0)] + [P.cross_hole(x, y) for x, y in HOOK]))


def g_plan():
    """G: 곧은 지레. 가운데 십자 구멍(흔들 축), 아래 핀 구멍(연결 막대), 위 팔(스터드가 미는 곳)"""
    up = LineString([(0, 0), (0, L_U)]).buffer(HW, 32)
    low = LineString([(0, 0), (0, -B_G)]).buffer(HW, 16)
    g = unary_union([Point(0, 0).buffer(HUB_R, 64), up, low, Point(0, -B_G).buffer(PIN_BOSS, 48)])
    return g.difference(unary_union([P.cross_hole(0, 0), P.round_hole(0, -B_G)]))


def e_plan():
    """바퀴 E: 원판 + 십자 구멍, 살 빼기 창 셋(스터드 쪽 피함)"""
    disc = Point(0, 0).buffer(R_E, 128)
    wins = []
    for k in range(3):
        a0 = 60 + 120 * k
        ring = Point(0, 0).buffer(R_E - 3.0, 96).difference(Point(0, 0).buffer(HUB_R + 3.0, 64))
        sec = Polygon([(0, 0)] + [(40 * math.cos(deg(a)), 40 * math.sin(deg(a))) for a in np.linspace(a0 - 38, a0 + 38, 20)])
        wins.append(ring.intersection(sec).buffer(-1.0, 16).buffer(1.0, 16))
    return disc.difference(unary_union(wins + [P.cross_hole(0, 0)]))


def stud_plan():
    return Point(R_S, 0).buffer(RHO, 48)


def plate_plan():
    """앞판 앞모습(세계 x, y): 왼쪽 기둥 · 아래 띠 · 오른쪽 기둥(가운데는 비워 클러치가 보이게)"""
    left = box(-EAR_X[1], GROUND, -FR_IN, 6 * STUD + 4.65)
    bottom = box(-EAR_X[1], GROUND, EC[0] + 8.0, 14.0)
    right = box(FR_IN, GROUND, EC[0] + 8.0, EC[1] + 7.5)
    g = unary_union([left, bottom, right]).buffer(-2.0, 16).buffer(2.0, 16)
    holes = unary_union([P.round_hole(*PF), P.round_hole(*PG), P.round_hole(*EC)])
    return g.difference(holes)


def ear_zy(side):
    """귀의 옆모습(가로 = z, 세로 = y). 핀·축 끝 구멍(눈물 모양, 뽑을 때 위 = 세계 −z)"""
    holes_yz = PIN_R if side > 0 else PIN_L
    ys = [y for y, _ in holes_yz]
    y0, y1 = min(ys) - P.PIN_D / 2 - 2.1, max(ys) + P.PIN_D / 2 + 2.1
    if side > 0:
        y1 = EAR_R_TOP
    body = box(EAR_Z0, y0, PL_Z0 + 0.5, y1)
    return body.difference(unary_union([teardrop(z, y, up=(-1.0, 0.0)) for y, z in holes_yz]))


def teardrop(x, y, r=P.PIN_D / 2, up=(0.0, 1.0)):
    """둥근 구멍 + 한쪽(up)으로 뾰족한 지붕(053 과 같은 모양)"""
    c = Point(x, y).buffer(r, 48)
    ux, uy = up
    vx, vy = -uy, ux
    s2 = 1 / math.sqrt(2)
    tri = Polygon([(x + r * s2 * (vx + ux), y + r * s2 * (vy + uy)), (x + r * math.sqrt(2) * ux, y + r * math.sqrt(2) * uy),
                   (x + r * s2 * (-vx + ux), y + r * s2 * (-vy + uy))])
    return unary_union([c, tri])


def max_push(side=+1, step=0.1):
    """F 가 넘어지지 않는다고 칠 때 스터드가 G 를 어디까지 밀 수 있나(F 각, °). side +1 = 오른쪽 쉼에서 출발"""
    phi = side * phi_rest()
    sgn = -1 if side > 0 else +1
    dirn = +1 if side > 0 else -1
    eps = 90.0
    touched = False
    best = phi
    for _ in range(int(400 / step)):
        eps += dirn * step
        psi = psi_of_phi(phi)
        if stud_gap(eps, psi) < 0:
            touched = True
            psi = push_psi(eps, psi, sgn)
            phi = phi_of_psi(psi)
            best = min(best, phi) if side > 0 else max(best, phi)
        elif touched:
            break
    return best


def tip_rate():
    """꼭대기에서 F 가 C 1 rad 에 몇 rad 움직이나(스터드가 밀 때)"""
    log, ev, _ = simulate()
    c_top = ev[1][1]
    pts = [(c, phi) for c, e, phi, s, d in log if c_top - 2.0 <= c < c_top]
    (c0, p0), (c1, p1) = pts[0], pts[-1]
    return abs((p1 - p0) / (c1 - c0))


# ═════════════ 입체(뽑는 자세) ═════════════
def _yz(g, x0, x1):
    """(z, y) 평면 모양 → x0~x1 두께 입체(053 과 같은 방법)"""
    m = CM.prism(g, -x1, -x0)
    return m.transform(CM.mat([[0, 0, -1], [0, 1, 0], [1, 0, 0]]))


def plate_world():
    m = CM.prism(plate_plan(), PL_Z0, PL_Z1)
    m = m + _yz(ear_zy(+1), EAR_X[0], EAR_X[1]) + _yz(ear_zy(-1), -EAR_X[1], -EAR_X[0])
    return m


def plate_print():
    """앞면을 바닥에: 귀가 위로 선다(귀 구멍 지붕은 눈물 모양)"""
    return plate_world().transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]], (0, 0, PL_Z1)))


def f_low_solid():
    return CM.prism(f_low_plan(), 0, T)


def f_top_solid():
    return CM.prism(f_top_plan(), 0, T)


def g_solid():
    return CM.prism(g_plan(), 0, T)


def e_solid():
    return CM.prism(e_plan(), 0, T) + CM.prism(stud_plan(), T - 0.01, T + STUD_LEN)


PARTS = [
    dict(file="087-front-plate.stl", label="앞판(귀 둘, F·G·E 축 구멍)", count=1, make=plate_print,
         probe=[(PF[0], -PF[1]), (PG[0], -PG[1]), (EC[0], -EC[1])]),
    dict(file="087-lever-f-window.stl", label="추 지레 F 아래 조각(손잡이 창)", count=1, make=f_low_solid, probe=None),
    dict(file="087-lever-f-weights.stl", label="추 지레 F 위 조각(추 걸이)", count=1, make=f_top_solid, probe=None),
    dict(file="087-lever-g.stl", label="지레 G(스터드가 미는 위 팔)", count=1, make=g_solid, probe=None),
    dict(file="087-wheel-e.stl", label="바퀴 E(스터드 달림)", count=1, make=e_solid, probe=None),
]

# ═════════════ 매뉴얼 ═════════════
GUIDE = dict(
    principle="053 처럼 C 를 돌리면 A 와 B 가 서로 반대로 돌고, 클러치가 물린 쪽을 따라 가로축이 돌아요. 가로축 끝의 작은 빗면 기어가 바퀴 E 를 돌리고, "
              "E 의 스터드(돌기)가 한 바퀴 가까이 돈 끝에 지레 G 를 밀어요. G 는 연결 막대로 추 지레 F 를 끌어 세워요. F 가 꼭대기를 넘는 순간 추 무게로 "
              "반대쪽으로 툭 넘어지며 미끄럼판을 쳐서 클러치를 반대쪽 기어로 밀어 넣어요 → 가로축과 E 가 거꾸로 돌아요. 그러면 스터드가 반대로 한 바퀴 가까이 "
              "돌아와 G 를 반대쪽에서 밀고, 또 뒤집혀요. F 의 창이 손잡이보다 넓어서, 꼭대기를 넘기 전에는 클러치를 건드리지 않아요. 그래서 꼭대기에서도 클러치가 물려 있어 "
              "스터드가 끝까지 밀어 줘요 — 가운데에 서서 멈추는 일이 없어요.",
    lego=[("frame5x7", 2, "양쪽 받침(053 처럼 세움)"), ("beam7", 4, "다리(053)"), ("gear20_bevel", 1, "C"), ("gear12_bevel", 2, "가로축 끝 · 바퀴 E 뒤"),
          ("axle7", 2, "가로축 · 아래 잇는 축"), ("axle6", 1, "F 흔들 축"), ("axle5", 3, "E 축 · G 축 · C 받침 축"),
          ("axle4", 4, "추 걸이 2 · 미끄럼판 축 2"), ("axle3", 1, "C 의 축"), ("perp_red22", 1, "C 받침"),
          ("beam2", 2, "C 손잡이 · 받침 축 멈춤"), ("beam5", 1, "연결 막대(1번·5번 구멍)"),
          ("pin", 6, "다리 5 · 받침 축 멈춤 1"), ("pin3", 4, "귀·틀·다리 3 · C 손잡이 1"), ("pin_free", 2, "연결 막대 양 끝"),
          ("bush", 11), ("half_bush", 11)],
    buy=[("50 g 고리 추", "2개")],
    steps=[
        "053 묶음(틀 · 7칸 빔 다리 · 미끄럼판 · C 받침 · 가로축 · C)을 짜요. 다른 곳만 적어요: 가로축은 7칸 축(왼쪽 끝 반 부시)이고, 오른쪽 틀 밖에 12이 빗면 기어(이가 오른쪽)를 틀에 바짝 끼워요. "
        "아래 잇는 축은 뒤쪽 하나(아랫변 7번)만, 가로축 끝 표시 빔은 없어요. 앞 다리를 다는 핀 가운데 왼쪽 틀 아랫변·윗변 1번과 오른쪽 틀 아랫변 1번은 "
        "3칸 핀(파랑)으로 바꿔 한 칸이 틀 바깥으로 나오게 해요.",
        "앞판: 귀 둘을 틀 바깥 면에 대고, 틀 밖으로 나온 3칸 핀 끝을 귀 구멍에 끼워요 — 왼쪽 귀 2개(아랫변·윗변 1번), 오른쪽 귀 1개(아랫변 1번). "
        "미끄럼판 손잡이는 앞판 가운데 빈 곳으로 나와요.",
        "바퀴 E: 5칸 축 앞 끝에 바퀴 E(스터드가 앞)를 맞춰 끼우고 부시를 끼워 앞판 오른쪽 위 구멍에 앞에서 꿰어요. 뒤로 나온 쪽에 반 부시 → 부시 → "
        "12이 빗면 기어(이가 뒤, 가로축 끝 기어와 물리게). "
        "G: 5칸 축을 앞판 오른쪽 가운데 구멍에 앞에서 꿰어 끝이 귀에 닿게 하고, 부시 2 → G(위 팔이 E 쪽) → 부시.",
        "F: 6칸 축을 앞판 아래 가운데 구멍에 뒤에서 꿰어 뒤쪽 반 부시, 앞쪽에 F 아래 조각(창이 손잡이를 둘러싸게) → 부시 2 → F 위 조각 → 반 부시. "
        "두 조각이 같은 쪽(위)으로 서게 맞춰요. 5칸 빔 1번 구멍을 F 아래 조각의 핀 구멍에, 5번 구멍을 G 아래 핀 구멍에 마찰 없는 핀으로 이어요.",
        "F 위 조각의 두 구멍에 4칸 축을 앞으로 꽂고 50 g 고리 추를 하나씩 걸어 반 부시로 막아요. C 손잡이를 앞에서 보아 반시계(뒤에서 보면 시계)로만 돌려요.",
    ],
    ask=["F 가 꼭대기를 넘기 바로 전, 클러치는 어느 기어에 물려 있나요? 창이 손잡이에 꼭 맞았다면 어떻게 될까요?",
         "C 는 늘 같은 쪽으로 도는데 가로축은 한쪽으로 얼마쯤 돌다가 뒤집히나요? 스터드 자리를 바꾸면 그 각은 어떻게 될까요?"],
    note="빌려 쓰는 것은 053 의 STL 을 그대로 뽑아요: 053-loose-bevel(2개) · 053-double-clutch · 053-shift-slider. 새것은 모두 바닥에 눕혀 뽑아요. 앞판은 앞면을 바닥에 두면 귀가 위로 서요(귀의 가로 구멍은 위가 뾰족한 눈물 모양). 바퀴 E 는 원판을 바닥에, 스터드가 위. "
         "12이 빗면 기어 두 개의 자리(꼭짓점에서 뒷면 8 mm)는 어림이에요 — 축 위에서 밀어 바짝 물리게 맞춰요.",
    common=[],
    simplify=["053 의 헛도는 빗면 기어 2 · 작은 이중 클러치 · 클러치 미끄럼판을 그대로 빌려요. 책의 B·C 는 여기서 A·B, 책의 구동 베벨은 여기서 C(상자 20이 빗면)예요.",
              "책의 원호 홈 가로대(헛돎) 대신 F 아래 조각의 넓은 창이 같은 일을 해요: F 가 꼭대기를 지나 12° 넘어가서야 창 변이 미끄럼판 손잡이에 닿아요.",
              "책의 포크 대신 053 미끄럼판의 갈래가 클러치 홈을 잡고, F 는 그 손잡이를 옆에서 쳐요.",
              "책의 꺾쇠 G 는 굽은 모양이지만 여기서는 곧은 지레예요(아래 팔은 연결 막대, 위 팔은 스터드). 책의 공 추 대신 50 g 고리 추 두 개를 F 위 가로대 양쪽에 걸어요.",
              "책의 바퀴 E 는 가로축의 반 빠르기지만, 상자의 12이 빗면 기어 두 개라 1 : 1 이에요. 그래서 한쪽으로 한 바퀴가 조금 못 되게 돌고 뒤집혀요.",
              "레고 틀은 가로 구멍뿐이라, 앞을 보는 축(E · G · F)을 받칠 앞판을 새로 뽑아 틀 앞 모서리 구멍(틀 면을 뚫는 구멍)에 3칸 핀으로 걸었어요. 053 의 앞쪽 아래 잇는 축 대신 앞판이 두 틀을 잡아요.",
              "C 는 한 방향(앞에서 보아 반시계)으로만 돌려야 해요. 거꾸로 돌리면 스터드가 G 를 쉼 쪽으로 밀어 걸려요(책도 구동 방향이 정해져 있어요)."],
)


# ═════════════ 그림 도우미(앞에서 본 세계 평면) ═════════════
def f_low_world(phi):
    return affinity.translate(affinity.rotate(f_low_plan(), -phi, origin=(0, 0)), *PF)


def f_top_world(phi):
    return affinity.translate(affinity.rotate(f_top_plan(), -phi, origin=(0, 0)), *PF)


def g_world(psi):
    return affinity.translate(affinity.rotate(g_plan(), psi, origin=(0, 0)), *PG)


def e_world(eps):
    return affinity.translate(affinity.rotate(e_plan(), eps, origin=(0, 0)), *EC)


def stud_world(eps):
    return Point(*stud_xy(eps)).buffer(RHO, 48)


def rod_world(phi):
    a = pin_f(phi)
    b = pin_w(psi_of_phi(phi))
    ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    return beam(5, a[0], a[1], ang)[0]


def handle_world(s):
    return box(s - SL_HALF, SL_Y0, s + SL_HALF, SL_Y1)


def bush_disc(x, y, r=3.7):
    return Point(x, y).buffer(r, 32)


def weight_shapes(phi):
    out = []
    for hx, hy in HOOK:
        x = PF[0] + hx * math.cos(deg(phi)) + hy * math.sin(deg(phi))
        y = PF[1] - hx * math.sin(deg(phi)) + hy * math.cos(deg(phi))
        out.append((x, y, box(x - WEIGHT_D / 2, y - WEIGHT_H, x + WEIGHT_D / 2, y - 12.0)))
    return out


def _behind(f):
    """앞판 뒤의 053 묶음(앞에서 본 어림 모양)"""
    for sx in (-1, 1):
        f.lego(box(sx * FR_IN, ROW_Y[0] - 4, sx * FR_OUT, ROW_Y[1] + 4), "frame5x7", 0.5, 0.8)
        f.lego(box(sx * LEG_X[0], GROUND, sx * LEG_X[1], 6 * STUD + 3.6), "beam7", 0.4, 0.8)
    f.lego(Point(0, OY).buffer(11.0, 64), "gear20_bevel", 0.25, 0.8, dash="3 2")
    f.lego(box(-28, OY - 2.4, 28, OY + 2.4), "axle7", 0.8, 0.7)
    for sx in (-1, 1):
        f.printed(Polygon([(sx * X_IN, OY - 7.5), (sx * X_IN, OY + 7.5), (sx * 10, OY + 10.7), (sx * 15.9, OY + 5.7),
                           (sx * 15.9, OY - 5.7), (sx * 10, OY - 10.7)]), 0.55)
    f.printed(box(SL_STOP - CL_LEN / 2, OY - CL_R, SL_STOP + CL_LEN / 2, OY + CL_R), 0.8, "hp2")
    f.lego(Polygon([(FR_OUT + 0.2, OY - 6.8), (FR_OUT + 0.2, OY + 6.8), (EC[0] - 3.5, OY + 3.5), (EC[0] - 3.5, OY - 3.5)]), "gear12_bevel", 0.8, 0.8)


def linkage_panel(f, x0, y0, s, phi, eps, slider, title, sub):
    """넘김 장치만 그린 작은 앞모습"""
    f.at(x0, y0, s)
    f.lego(handle_world(slider), "frame5x7", 0.0, 0.0)
    f.printed(handle_world(slider), 0.5)
    f.path(Point(*EC).buffer(R_S, 64), "none", C["dim"], 0.8, dash="3 2")
    f.printed(e_world(eps), 0.35)
    f.printed(stud_world(eps), 1.0, "hp2")
    f.printed(f_low_world(phi), 0.9)
    f.lego(rod_world(phi), "beam5", 0.9, 0.8)
    f.printed(g_world(psi_of_phi(phi)), 0.9)
    tx, ty = PF[0] + 64 * math.sin(deg(phi)), PF[1] + 64 * math.cos(deg(phi))
    f.line(PF[0], PF[1], tx, ty, "lead")
    f.path(Point(tx, ty).buffer(4.5, 32), "#64748b", "#334155", 0.8)
    f.text(0, -12, title, "s")
    f.text(0, -20, sub, "s")


def timeline(f, x0, y0, w, h):
    """시간표: 가로 = C 를 돌린 각, 세로 = F 기울기. 바탕 = 물린 기어"""
    log, ev, _ = simulate()
    cmax = [e[1] for e in ev if e[0] == "넘어감"][-1]
    log = [r for r in log if r[0] <= cmax]
    sx = w / cmax
    sy = h / 50.0
    X = lambda c: x0 + c * sx          # noqa: E731
    Y = lambda p: y0 + h / 2 - p * sy  # noqa: E731
    flips = [e[1] for e in ev if e[0] == "넘어감"]
    edges = [0.0] + flips[:-1] + [cmax]
    for i in range(len(edges) - 1):
        col = "#fde68a" if i % 2 == 0 else "#bfdbfe"
        f.out.append(f'<rect x="{X(edges[i]):.1f}" y="{y0:.1f}" width="{(edges[i + 1] - edges[i]) * sx:.1f}" height="{h:.1f}" fill="{col}" opacity="0.6"/>')
        f.text((X(edges[i]) + X(edges[i + 1])) / 2, y0 + 14, "B 에 물림 · 가로축 +" if i % 2 == 0 else "A 에 물림 · 가로축 −", "s", px=True)
    f.out.append(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="{C["dim"]}"/>')
    pts = " ".join(f"{X(c):.1f},{Y(p):.1f}" for c, e, p, s, d in log[::4])
    f.out.append(f'<polyline points="{pts}" fill="none" stroke="#9a3412" stroke-width="2"/>')
    f.line(x0, Y(0), x0 + w, Y(0), "dim")
    f.text(x0 - 6, Y(0) + 4, "0°", "s", "end", px=True)
    f.text(x0 - 6, Y(phi_rest()) + 4, f"+{phi_rest():.0f}°", "s", "end", px=True)
    f.text(x0 - 6, Y(-phi_rest()) + 4, f"−{phi_rest():.0f}°", "s", "end", px=True)
    for k, e in enumerate([e for e in ev if e[0] == "꼭대기"]):
        f.line(X(e[1]), y0 + 20, X(e[1]), y0 + h, "dim")
        last = e[1] >= cmax - 1
        f.text(X(e[1]) + (-3 if last else 3), y0 + h - 6, f"꼭대기 {e[1]:.0f}°", "n", "end" if last else "start", px=True)
    for e in [e for e in ev if e[0] == "닿음"]:
        f.text(X(e[1]) - 3, Y(phi_rest() if e[3] > 0 else -phi_rest()) + (14 if e[3] > 0 else -6), "닿음", "n", "end", px=True)
    for c in range(0, int(cmax) + 1, 180):
        f.text(X(c), y0 + h + 14, f"{c}°", "n", px=True)
    f.text(x0 + w / 2, y0 + h + 30, "C 를 돌린 각(앞에서 보아 반시계, 늘 같은 쪽)", "s", px=True)
    f.text(x0, y0 - 8, "F 기울기(주황 선, 오른쪽 +) — 바탕색 = 클러치가 물린 기어", "s", "start", px=True)


def frame_view(f, ox, oy, s, side):
    """틀을 바깥에서 본 모습(가로 = z, 앞이 오른쪽(오른쪽 틀) / 왼쪽(왼쪽 틀)), 핀·축 자리"""
    f.at(ox, oy, s)
    mz = 1 if side > 0 else -1
    fr, bot, left, right, top = frame(7, 5, COL_Z[1], ROW_Y[0])
    if mz < 0:
        fr = affinity.scale(fr, -1, 1, origin=(0, 0))
        top = [(-z, y) for z, y in top]
    f.lego(fr, "frame5x7", 0.9)
    for z in LEG_Z:
        g, _ = beam(7, mz * z, 0.0, 90)
        f.lego(g, "beam7", 0.35, 0.8, dash="3 2")
    for i, (z, y) in enumerate(sorted(top, key=lambda p: -mz * p[0])):
        f.text(z, y + 6.5, str(i + 1), "n")
    pins = PIN_R if side > 0 else PIN_L
    for z in LEG_Z:
        for y in ROW_Y:
            f.pin(mz * z, y, key="pin3" if (y, z) in pins else "pin")
    for y, z in SL_AX:
        f.axle(mz * z, y, 0, key="axle4")
    f.axle(0, OY, 0, key="axle7")
    f.axle(mz * TIE_AX[0][1], TIE_AX[0][0], 0, key="axle7")
    f.axle(mz * BLK_AX[1], BLK_AX[0], 0, key="axle5")
    ys = [y for y, _ in pins]
    ear = box(mz * EAR_Z0, min(ys) - 4.65, mz * PL_Z0, (EAR_R_TOP if side > 0 else max(ys) + 4.65))
    f.printed(ear, 0.45, dash="3 2")
    f.text(0, -12, ("오른쪽" if side > 0 else "왼쪽") + " 틀(바깥에서 봄, 앞이 " + ("오른쪽" if side > 0 else "왼쪽") + ")", "s")


def side_view(f, ox, oy, sc):
    """오른쪽에서 본 층(가로 = z, 오른쪽이 앞)"""
    f.at(ox, oy, sc)
    f.lego(box(COL_Z[1] - 4, ROW_Y[0] - 4, COL_Z[0] + 4, ROW_Y[1] + 4), "frame5x7", 0.35, 0.8)
    for z in LEG_Z:
        f.lego(box(z - 3.6, GROUND, z + 3.6, 6 * STUD + 3.6), "beam7", 0.3, 0.8)
    for sx in (-1, 1):
        f.printed(Point(0, OY).buffer(11.0, 64), 0.3)
    f.lego(box(-13.0, OY - 11, -7.5, OY + 11), "gear20_bevel", 0.8, 0.8)
    f.lego(Point(0, OY).buffer(2.4, 24), "axle7", 1.0, 0.7)
    f.lego(box(4.0, OY - B12_TIP, B12_BACK, OY + B12_TIP), "gear12_bevel", 0.9, 0.8)
    f.printed(box(EAR_Z0, ROW_Y[0] - 4.65, PL_Z0, ROW_Y[1] + 4.65), 0.5, dash="3 2")
    f.printed(box(PL_Z0, GROUND, PL_Z1, EC[1] + 7.5), 0.9)
    for (z0, z1), (y0, y1) in ((L1, (PF[1] - HUB_R - 1, PF[1] + WIN_Y1 + 3)), (L3, (PG[1] - B_G - PIN_BOSS, PG[1] + L_U + HW)),
                               (L4, (PF[1] - HUB_R, PF[1] + HOOK[0][1] + 5))):
        f.printed(box(z0, y0, z1, y1), 0.9)
    f.printed(box(L2[0], EC[1] - R_E, L2[1], EC[1] + R_E), 0.9)
    f.lego(box(L2[0], PF[1] + A_F - 3.6, L2[1], PF[1] + A_F + 3.6), "beam5", 0.95, 0.8)
    f.printed(box(L2[1], EC[1] - R_S - RHO, L2[1] + STUD_LEN, EC[1] - R_S + RHO), 1.0, "hp2")
    f.lego(box(2.8, EC[1] - 2.4, L2[1], EC[1] + 2.4), "axle5", 0.8, 0.6)
    f.lego(box(PL_Z0, PG[1] - 2.4, PL_Z0 + 40, PG[1] + 2.4), "axle5", 0.8, 0.6)
    f.lego(box(PL_Z0 - 4, PF[1] - 2.4, PL_Z0 - 4 + 48, PF[1] + 2.4), "axle6", 0.8, 0.6)
    f.lego(box(L4[0], HOOK[0][1] - 2.4, L4[0] + 4 * STUD, HOOK[0][1] + 2.4), "axle4", 0.9, 0.7)
    zc = L4[1] + 16
    f.line(zc, HOOK[0][1], zc, HOOK[0][1] - 12, "lead")
    f.path(box(zc - WEIGHT_D / 2, HOOK[0][1] - WEIGHT_H, zc + WEIGHT_D / 2, HOOK[0][1] - 12).buffer(2, 16), "#cbd5e1", "#334155", 0.9, 0.9)
    tags = [(-10, OY + 8, "C(뒤)", -40, 70), (0, OY + 2, "가로축 · A·B", -40, 80), (6, OY + 6, "12이 빗면(E 뒤)", -40, 90),
            (14, 40, "귀", 8, 70), ((PL_Z0 + PL_Z1) / 2, 30, "앞판", 16, 80), (L1[0] + 3, 36, "F 아래(창)", 22, 90),
            ((L2[0] + L2[1]) / 2, 64, "바퀴 E", 44, 70), (L2[1] + 3, EC[1] - R_S, "스터드", 50, 80), ((L3[0] + L3[1]) / 2, 44, "G", 58, 90),
            ((L4[0] + L4[1]) / 2, 60, "F 위", 66, 100), (zc, HOOK[0][1] - 26, "50 g 추", 86, 70)]
    for x, y, t, tx, ty in tags:
        f.label(x, y, tx, ty, t, "start")
    f.label((L2[0] + L2[1]) / 2, PF[1] + A_F, (L2[0] + L2[1]) / 2 + 30, -8, "연결 막대", "start")
    f.line(-25, -18, 95, -18, "arr", False, True)
    f.text(97, -16, "앞(z)", "s", "start")


def draw():
    out = []
    pr = phi_rest()
    # ── 부품 그림 ──
    f = Fig(940, 760)
    f.text(20, 32, "087 뽑을 것: 앞판 1 · 추 지레 F 아래 조각 1 · F 위 조각 1 · 지레 G 1 · 바퀴 E 1", "h", "start", px=True)
    f.at(150, 290, 4.0)
    f.printed(f_low_plan())
    cross_mark(f, 0, 0)
    round_mark(f, 0, A_F)
    f.dimension(-WIN_W, WIN_Y1 + 6.5, WIN_W, WIN_Y1 + 6.5, f"창 폭 {2 * WIN_W:.1f}", (0, -6))
    f.dimension(WIN_W + WIN_WALL + 3, WIN_Y0, WIN_W + WIN_WALL + 3, WIN_Y1, f"{WIN_Y1 - WIN_Y0:.1f}", (18, 4))
    f.label(1.5, -1.5, 12, -9, "십자(흔들 축)", "start")
    f.label(2.5, A_F, 12, 3, f"핀 구멍(축에서 {A_F:.0f})", "start")
    f.text(0, -18, "F 아래 조각 — 손잡이가 창 속에", "s")
    f.at(370, 320, 3.0)
    f.printed(f_top_plan())
    cross_mark(f, 0, 0)
    for x, y in HOOK:
        cross_mark(f, x, y)
    f.dimension(HOOK[0][0], HOOK[0][1] + 9, HOOK[1][0], HOOK[1][1] + 9, f"{HOOK[1][0] - HOOK[0][0]:.0f}", (0, -6))
    f.dimension(-18, 0, -18, HOOK[0][1], f"{HOOK[0][1]:.0f}", (-14, 4))
    f.label(HOOK[1][0], HOOK[1][1] - 3, 22, 34, "추 걸이 구멍 둘(십자)", "start")
    f.text(0, -15, "F 위 조각(추 걸이)", "s")
    f.at(590, 300, 4.0)
    f.printed(g_plan())
    cross_mark(f, 0, 0)
    round_mark(f, 0, -B_G)
    f.dimension(-7, 0, -7, L_U, f"{L_U:.0f}", (-16, 4))
    f.dimension(-7, -B_G, -7, 0, f"{B_G:.0f}", (-14, 4))
    f.label(-2, L_U - 2, -12, L_U + 6, "위 팔(스터드가 밂)", "end")
    f.label(2, -B_G, 10, -B_G - 4, "핀 구멍(연결 막대)", "start")
    f.text(0, -B_G - 12, "지레 G", "s")
    f.at(830, 280, 2.6)
    f.printed(e_plan())
    f.printed(stud_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.dimension(0, -R_E - 3, R_S, -R_E - 3, f"{R_S:.0f}", (0, 14))
    f.label(R_S, RHO, R_S - 4, R_E + 12, f"스터드 Ø{2 * RHO:.0f}, 높이 {STUD_LEN}", "end")
    f.text(0, -R_E - 14, f"바퀴 E(Ø{2 * R_E:.0f})", "s")
    f.at(170, 650, 2.3)
    f.printed(plate_plan())
    for x, y in (PF, PG, EC):
        round_mark(f, x, y)
    for sx in (-1, 1):
        ys = [y for y, _ in (PIN_R if sx > 0 else PIN_L)]
        f.printed(box(sx * EAR_X[0], min(ys) - 4.65, sx * EAR_X[1], EAR_R_TOP if sx > 0 else max(ys) + 4.65), 0.45, "hp2", dash="3 2")
    f.label(PF[0] + 2, PF[1] - 1, 46, 2, "F 흔들 축", "start")
    f.label(PG[0] + 2, PG[1], 46, 22, "G 축", "start")
    f.label(EC[0] + 2, EC[1] + 2, 46, 50, "E 축", "start")
    f.label(-28, 50, -26, 66, "귀(뒤로 나옴, 점선) — 3칸 핀으로 틀에", "start")
    f.text(4, -14, "앞판 앞모습(가운데를 비워 클러치가 보여요)", "s")
    f.at(500, 650, 2.3)
    f.printed(ear_zy(-1))
    f.printed(box(PL_Z0, GROUND, PL_Z1, 6 * STUD + 4.65), 0.6)
    f.label(16, 48 + 3, 26, 64, "3칸 핀 구멍(눈물 모양)", "start")
    f.label(PL_Z1, 20, 30, 24, "앞판", "start")
    f.text(15, -14, "왼쪽 귀 옆모습(왼쪽이 뒤)", "s")
    notes(f, 560, [f"F·G·E 는 두께 {T} mm 판, 눕혀 뽑아요.",
                   f"앞판은 6 mm, 앞면을 바닥에(귀 높이 {PL_Z0 - EAR_Z0:.1f}).",
                   f"창 반폭 {WIN_W:.2f} = 손잡이 반폭 {SL_HALF} + 놀음 {WIN_W - SL_HALF:.2f}.",
                   f"그래서 F 가 꼭대기를 {-PHI_C:.0f}° 넘어서야 손잡이를 쳐요.",
                   f"추 걸이: 축에서 {HOOK[1][1]:.0f} mm, 좌우 {HOOK[1][0]:.0f} mm.",
                   f"G: 축 ~ 위 팔 끝 {L_U:.0f}, 축 ~ 아래 핀 {B_G:.0f}.",
                   f"E: 스터드 반지름 {R_S:.0f}, 스터드 Ø{2 * RHO:.0f}.",
                   "구멍: 십자 4.9×1.9, 둥근 Ø5.1, 살 2 mm 넘게."], x=640)
    out.append(f.save("087-parts.svg", "087 스스로 뒤집히는 운동 부품 그림"))

    # ── 조립 그림 ──
    log, ev, _ = simulate()
    flips = [e for e in ev if e[0] == "넘어감"]
    f = Fig(1000, 1600)
    f.text(20, 32, "087 조립 — 앞에서 본 모습(F 가 오른쪽에 쉬고 B 에 물림, 스터드가 G 로 다가가는 중)", "h", "start", px=True)
    f.at(420, 430, 4.4)
    _behind(f)
    f.printed(plate_plan(), 0.35)
    f.printed(handle_world(SL_STOP), 0.9)
    eps0 = 205.0
    psi0 = psi_of_phi(pr)
    f.printed(f_low_world(pr), 0.95)
    for x, y in (PF, PG):
        f.lego(bush_disc(x, y), "bush", 0.9, 0.7)
    f.lego(rod_world(pr), "beam5", 0.95, 0.9)
    f.printed(e_world(eps0), 0.75)
    f.printed(stud_world(eps0), 1.0, "hp2")
    f.printed(g_world(psi0), 0.95)
    f.printed(f_top_world(pr), 0.45, dash="4 2")
    for x, y, wsh in weight_shapes(pr):
        f.path(wsh.buffer(3.0, 16), "none", "#334155", 1.0, 1.0, dash="4 3")
        f.line(x, y, x, y - 12.0, "lead")
    for p in (pin_f(pr), pin_w(psi0)):
        f.pin(*p, key="pin_free")
    f.path(Point(*EC).buffer(R_S, 96), "none", C["dim"], 0.8, dash="3 2")
    f.arc_arrow(EC[0], EC[1], R_S + 6, 160, 215)
    f.label(-14, OY + 8, -40, 80, "헛도는 빗면 기어 A(53번)", "end")
    f.label(SL_STOP - 2, OY + 5, -40, 72, "작은 이중 클러치(53번) — B 에 물림", "end")
    f.label(-3, 58, -40, 62, "F 위 조각(맨 앞, 점선)", "end")
    f.label(-12, 34, -40, 30, "F 아래 조각(창)", "end")
    f.label(-FR_OUT, 12, -40, 14, "앞판(뒤의 틀에 핀으로)", "end")
    f.label(12, OY + 9, 62, 82, "헛도는 빗면 기어 B(53번)", "start")
    f.label(EC[0] + 14, EC[1] + 10, 62, 74, "바퀴 E", "start")
    f.label(FR_OUT + 3, OY + 3, 62, 66, "12이 빗면 기어 둘(1 : 1, 뒤)", "start")
    wx, wy, _ = weight_shapes(pr)[1]
    f.label(wx + 10, wy - 25, 62, 52, "50 g 고리 추 2(맨 앞, 점선)", "start")
    f.label(PG[0] + 3, PG[1] + 10, 62, 38, "지레 G", "start")
    sx_, sy_ = stud_xy(eps0)
    f.label(sx_ + 2, sy_ - 2, 62, 24, "스터드(E 에 달림)", "start")
    f.label(SL_STOP + 4, 22, 62, 10, "미끄럼판 손잡이(53번)", "start")
    f.label(pin_f(pr)[0] + 8, pin_f(pr)[1] - 1, 62, -4, "연결 막대(5칸 빔)", "start")
    f.text(-30, -14, "C 손잡이(뒤)를 앞에서 보아 반시계로 돌려요 → 지금 E 도 반시계(화살표)", "s", "start")
    # 세 자세
    f.at(0, 0, 1)
    f.text(20, 560, "넘어가는 차례(넘김 장치만)", "t", "start", px=True)
    c_touch, c_top = ev[0][1], ev[1][1]
    e_touch, e_top = ev[0][2], ev[1][2]
    linkage_panel(f, 110, 760, 2.2, pr, e_touch - 15, SL_STOP, "① 오른쪽 쉼 · B 에 물림", "스터드가 아래로 다가옴")
    linkage_panel(f, 400, 760, 2.2, 0.0, e_top, SL_STOP, "② 꼭대기 — 아직 B 에 물림", "창이 손잡이에 안 닿음")
    linkage_panel(f, 690, 760, 2.2, -pr, e_top + 5, -SL_STOP, "③ 넘어진 뒤 · A 에 물림", "가로축·E 거꾸로")
    # 시간표
    f.at(0, 0, 1)
    timeline(f, 70, 860, 880, 150)
    # 옆모습 층
    side_view(f, 150, 1390, 2.6)
    f.at(0, 0, 1)
    f.text(20, 1100, "옆에서 본 층(오른쪽이 앞) — 겹치는 것 없이 앞뒤로 쌓여요", "t", "start", px=True)
    notes(f, 1475, [f"층(z, mm): 앞판 {PL_Z0}~{PL_Z1} · F 아래 {L1[0]:.1f}~{L1[1]:.1f} · 막대·E {L2[0]:.1f}~{L2[1]:.1f}",
                    f"G {L3[0]:.1f}~{L3[1]:.1f} · F 위 {L4[0]:.1f}~{L4[1]:.1f} · 추 고리 약 {L4[1] + 16:.0f}"])
    # 틀 구멍
    frame_view(f, 640, 1360, 2.3, -1)
    frame_view(f, 870, 1360, 2.3, +1)
    f.at(0, 0, 1)
    f.text(560, 1200, "귀 핀 = 3칸 핀(틀 · 앞 다리를 함께 꿰어 귀까지) · 미끄럼판 축은 두 앞 다리 사이", "s", "start", px=True)
    y = notes(f, 1530, [
        f"넘김: 스터드가 G 를 밀면 F 가 +{pr:.1f}° 에서 서기 시작해, C 를 {c_top - c_touch:.1f}° 더 돌리면 꼭대기를 넘어요. 그때도 클러치는 B 에 {ENGAGE:.2f} mm 물려 있어요.",
        f"넘어진 F 는 {PHI_C:.0f}° 에서 창이 손잡이를 치고, {phi_release():.1f}° 에서 B 를 놓고, −{pr:.1f}° 에서 A 에 {ENGAGE:.2f} mm 물려 멈춰요.",
        f"가로축 · E · C 는 한쪽으로 {flips[1][1] - flips[0][1]:.0f}° 돌고 뒤집혀요(C 는 늘 같은 쪽으로 돌려요).",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("buy", "50 g 고리 추", "2개"),
             ("print", "앞판", "1개", plate_plan()), ("print", "F 아래 조각", "1개", f_low_plan()), ("print", "F 위 조각", "1개", f_top_plan()),
             ("print", "지레 G", "1개", g_plan()), ("print", "바퀴 E", "1개", e_plan()),
             ("print", "53번의 헛도는 빗면 기어", "2개(빌림)", Point(0, 0).buffer(10.5, 40).difference(Point(0, 0).buffer(2.55, 24))),
             ("print", "53번의 작은 이중 클러치", "1개(빌림)", Point(0, 0).buffer(6, 40).difference(P.cross_hole())),
             ("print", "53번의 클러치 미끄럼판", "1개(빌림)", box(0, 0, 20, 17))])
    out.append(f.save("087-assembly.svg", "087 스스로 뒤집히는 운동 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def _direction_chain():
    """C(앞에서 보아 반시계 +1) → B → 가로축 → E 의 돌림(맞물리는 점의 빠르기가 같다는 것으로)"""
    def vel(w_axis, w, center, p):
        r = np.subtract(p, center)
        return np.cross(np.multiply(w_axis, w), r)
    # C–B: C 피치원(z = −10, 반지름 10) · B 피치원(x = +10) 이 만나는 점
    pc = (10.0, OY, -10.0)
    vc = vel((0, 0, 1), 1.0, (0, OY, -10.0), pc)
    wb = vc[1] / vel((1, 0, 0), 1.0, (10.0, OY, 0.0), pc)[1]
    # 가로축 12이 – E 12이: 가로축 피치원(x = 32 − 6) · E 피치원(z = +6)
    pe = (EC[0] - B12_PITCH, OY, B12_PITCH)
    vs = vel((1, 0, 0), wb, (EC[0] - B12_PITCH, OY, 0.0), pe)
    we = vs[1] / vel((0, 0, 1), 1.0, (EC[0], OY, B12_PITCH), pe)[1]
    return wb, we


# ═════════════ 틀 짜임 검사(053 과 같은 짜임 + 앞판) ═════════════
def W(p):
    """이 파일 좌표(x 오른쪽, y 위, z 앞) → 단계 그림 좌표(x 오른쪽, y 뒤, z 위)"""
    return (float(p[0]), -float(p[2]), float(p[1]))


S2I = [[1.0, 0, 0, 0], [0, 0, 1.0, 0], [0, -1.0, 0, 0]]
FRAMES = [H.Frame("frame5x7", at=W((s * FR_C, ROW_Y[0], COL_Z[0])), i="+z", j="+y") for s in (-1, 1)]
FRAME_NAMES = ["왼쪽 틀", "오른쪽 틀"]
E_AX_Z = (PL_Z0 - 0.4 - 4 - 8 - 4 - 1.2, PL_Z0 - 0.4 - 4 - 8 - 4 - 1.2 + 5 * STUD)   # E 축(5칸) 뒤 끝 ~ 앞 끝
G_AX_Z = (PL_Z0 + 0.5, PL_Z0 + 0.5 + 5 * STUD)    # G 축(5칸): 뒤 끝이 귀에 닿음
F_AX_Z = (PL_Z0 - 4, PL_Z0 - 4 + 6 * STUD)        # F 축(6칸): 뒤 반 부시 ~


def inserts(s):
    out = [("가로축", W((s * FR_C, OY, 0.0)), "x")]
    pins = PIN_R if s > 0 else PIN_L
    out += [(f"{'3칸 ' if (y, z) in pins else ''}다리 핀(z {z:.0f}, y {y:.0f})", W((s * FR_C, y, z)), "x") for z in LEG_Z for y in ROW_Y]
    out += [("잇는 축", W((s * FR_C, y, z)), "x") for y, z in TIE_AX]
    return out


def _xcyl(x0, x1, y, z, r=2.4):
    return SO.cylinder((x0, y, z), (x1, y, z), r)


def _zcyl(x, y, z0, z1, r=2.4):
    return SO.cylinder((x, y, z0), (x, y, z1), r)


def _beam_x(x0, x1, holes):
    ys, zs = [h[0] for h in holes], [h[1] for h in holes]
    b = SO.box((x0, min(ys) - 3.6, min(zs) - 3.6), (x1, max(ys) + 3.6, max(zs) + 3.6))
    for y, z in holes:
        b = b - _xcyl(x0 - 1, x1 + 1, y, z, SO.HOLE_R)
    return b


def lego_solids():
    """틀 · 다리 · 핀 · 축 · C 받침 · 앞판(귀) 입체(이 파일 좌표)"""
    out = [(n, SO.frame(F).transform(S2I)) for n, F in zip(FRAME_NAMES, FRAMES)]
    for s in (-1, 1):
        pins = PIN_R if s > 0 else PIN_L
        for z in LEG_Z:
            out.append((f"다리({s:+d}, z {z:.0f})", _beam_x(min(s * LEG_X[0], s * LEG_X[1]), max(s * LEG_X[0], s * LEG_X[1]), [(STUD * k, z) for k in range(7)])))
            for y in ROW_Y:
                x1 = s * (FR_OUT + (T if (y, z) in pins else 0.0))
                out.append((f"다리 핀({s:+d}, z {z:.0f}, y {y:.0f})", _xcyl(min(s * LEG_X[0], x1), max(s * LEG_X[0], x1), y, z)))
    out.append(("가로축", _xcyl(-28, 28, OY, 0)))
    for y, z in TIE_AX:
        out.append(("잇는 축", _xcyl(-28, 28, y, z)))
        out.append(("잇는 축 부시", SO.tube((-FR_IN, y, z), (FR_IN, y, z), 3.7)))
    for y, z in SL_AX:
        out.append((f"미끄럼판 축 y {y:.0f}", _xcyl(-FR_IN, FR_IN, y, z)))
    by, bz = BLK_AX
    out.append(("C 받침 축", _xcyl(-FR_IN, FR_IN + STUD, by, bz)))
    blk = SO.box((-4, by - 3.6, bz - 4), (4, by + 2 * STUD + 3.6, bz + 4)) - _xcyl(-5, 5, by, bz, SO.HOLE_R)
    for y in (OY, OY + STUD):
        blk = blk - _zcyl(0, y, bz - 5, bz + 5, SO.HOLE_R)
    out.append(("직각 이음", blk))
    out.append(("받침 축 멈춤 2칸 빔", _beam_x(FR_IN, FR_OUT, [LOCK_PIN, BLK_AX])))
    out.append(("멈춤 핀", _xcyl(LEG_X[0], FR_OUT, *LOCK_PIN)))
    out.append(("앞판(귀 포함)", plate_world()))
    out.append(("E 축", _zcyl(EC[0], EC[1], *E_AX_Z)))
    out.append(("G 축", _zcyl(PG[0], PG[1], *G_AX_Z)))
    out.append(("F 축", _zcyl(PF[0], PF[1], *F_AX_Z)))
    out.append(("F 축 뒤 반 부시", SO.tube((PF[0], PF[1], PL_Z0 - 4), (PF[0], PF[1], PL_Z0), 3.7)))
    return out


def structure_rows():
    rows = [F.check_row(inserts(s), f"{n}: 축·핀은 틀 면을 뚫은 구멍(긴 변 홀수 번)에만") for n, F, s in zip(FRAME_NAMES, FRAMES, (-1, 1))]
    sols = lego_solids()
    bad, n = [], 0
    for i in range(len(sols)):
        for j in range(i + 1, len(sols)):
            (na, a), (nb, b) = sols[i], sols[j]
            ba, bb = a.bounding_box(), b.bounding_box()
            if any(ba[k + 3] < bb[k] - 0.01 or bb[k + 3] < ba[k] - 0.01 for k in range(3)):
                continue
            n += 1
            v = (a ^ b).volume()
            if v > 0.5:
                bad.append(f"{na} ~ {nb} {v:.1f} mm³")
    rows.append(("틀 · 다리 · 핀 · 축 · 앞판(귀)끼리 겹침 없음(solids 입체)", not bad, "; ".join(bad) or f"가까운 짝 {n}개 모두 0.5 mm³ 아래"))
    low = min(m.bounding_box()[1] for _, m in sols)
    rows.append(("다리 아래 끝 = 앞판 아래 끝 = 책상(틀은 책상에서 떠 있음)", abs(low - GROUND) < 0.05 and abs(plate_world().bounding_box()[1] - GROUND) < 0.05,
                 f"가장 낮은 곳 y {low:.1f}, 틀 아래 끝 y {ROW_Y[0] - 4:.0f}"))
    return rows


def check():
    log, ev, errs = simulate()
    pr = phi_rest()
    psr = psi_of_phi(pr)
    tops = [e for e in ev if e[0] == "꼭대기"]
    touches = [e for e in ev if e[0] == "닿음"]
    flips = [e for e in ev if e[0] == "넘어감"]
    runs = [flips[i + 1][1] - flips[i][1] for i in range(len(flips) - 1)]
    push_c = [tops[i][1] - touches[i][1] for i in range(len(tops))]
    # 꼭대기에서 클러치: 창이 손잡이에 안 닿음(미끄럼판 그대로 +2.2)
    ph_range = np.linspace(PHI_C + 0.05, pr, 200)
    free_ok = all(s_right(p) >= SL_STOP - 1e-6 and s_left(p) <= SL_STOP + 1e-6 for p in ph_range)
    top_gap = s_right(0.0) - SL_STOP
    after = [e[4] for e in flips]
    # 힘·일
    fall_ph = np.linspace(PHI_C - 0.01, -pr + 0.01, 200)
    fmin = min(push_force(p) for p in fall_ph)
    f_c, f_rel = push_force(PHI_C - 0.01), push_force(phi_release())
    du = N_W * W_KG * G_ACC * HOOK[1][1] / 1000 * (1 - math.cos(deg(pr))) * 1000   # mJ
    hold = abs(torque_g(pr)) / (H_TOP / 1000)
    lift_mj = du
    # 스터드가 밀 수 있는 끝
    mp_r, mp_l = max_push(+1), max_push(-1)
    # 넘어지는 동안
    rate = tip_rate()
    w0 = rate * 2 * math.pi * CRANK_RPS
    t_rel, t_full, w_end = fall_dynamics(w0)
    stud_deg = 360.0 * CRANK_RPS * (t_rel or 0)
    # 4절 링크
    pa, pb = pin_f(0.0), pin_w(0.0)
    rod_mid = (math.hypot(pb[0] - pa[0], pb[1] - pa[1]), pb[1] - pa[1])
    rod_err = max(abs(_rodlen(p, psi_of_phi(p)) - ROD) for p in np.linspace(-pr, pr, 41))
    # 쉼에서 스터드가 위 팔에 파고드는 깊이(들어갈 자리가 있는지)
    depth = -min(stud_gap(e, psr) for e in np.arange(180.0, 360.0, 0.25))
    # 스터드 ~ G 의 통·아래 팔·핀 둘레(어느 각에서도 안 닿음)
    low_g = lambda ps: unary_union([Point(*PG).buffer(HUB_R, 48), affinity.translate(affinity.rotate(  # noqa: E731
        unary_union([LineString([(0, 0), (0, -B_G)]).buffer(HW, 16), Point(0, -B_G).buffer(PIN_BOSS, 32)]), ps, origin=(0, 0)), *PG)])
    ring = Point(*EC).buffer(R_S + RHO, 128).difference(Point(*EC).buffer(R_S - RHO, 128))
    g_low = min(ring.distance(low_g(p)) for p in (-psr, 0.0, psr))
    # 겹침(층마다)
    phs = np.linspace(-pr, pr, 25)
    e_full = Point(*EC).buffer(R_E, 128)
    ov_l1 = max(f_low_world(p).intersection(handle_world(s)).area for c, e, p, s, d in log[::6])
    ov_l2 = max(max(rod_world(p).intersection(e_full).area, rod_world(p).intersection(bush_disc(*PF)).area,
                    rod_world(p).intersection(bush_disc(*PG)).area) for p in phs)
    g_l2 = min(min(rod_world(p).distance(bush_disc(*PF)), rod_world(p).distance(e_full)) for p in phs)
    g_eb = e_full.distance(bush_disc(*PG))
    g_l4 = min(f_top_world(p).distance(bush_disc(*PG)) for p in phs)
    ws = weight_shapes(pr)
    w_low = min(wsh.bounds[1] - 0.0 for _, _, wsh in ws) - GROUND
    w_sep = ws[0][2].distance(ws[1][2])
    # 살 두께
    plans = {"앞판": plate_plan(), "F 아래": f_low_plan(), "F 위": f_top_plan(), "G": g_plan(), "E": e_plan(), "귀(왼)": ear_zy(-1), "귀(오른)": ear_zy(+1)}
    walls = {k: CM.hole_walls(g) for k, g in plans.items()}
    thin = max(CM.thin_area(g) for g in plans.values())
    # 핀·축 자리
    pins_ok = all(y in ROW_Y and z == COL_Z[0] for y, z in PIN_L + PIN_R)
    pin_len = STUD * 3
    # 상자 부품 수
    over = [(k, n, LC.LEGO[k][2]) for k, n, *_ in GUIDE["lego"] if n > LC.LEGO[k][2]]
    wb, we = _direction_chain()
    # 축 쌓기
    stack_e = B12_BACK + 8 + 4
    sh_end = FR_OUT + 4.0 + 0.2
    e_ax0 = PL_Z0 - 0.4 - 4 - 8 - 4 - 1.2
    p_ax = (PL_Z0 - 4, L4[1] + 4)
    g_ax = (PL_Z0, L3[1] + 8)
    gs = lambda g: f"{g:.2f}"  # noqa: E731
    return [
        ("시간표: 세 번 넘어갈 때까지 걸림 없음(스터드가 틀린 쪽에 닿지 않음)", not errs and len(flips) == 3, "; ".join(errs) or f"넘어감 {len(flips)}번"),
        ("한 방향으로 도는 각(C · 가로축 · E 모두 같음, 1 : 1 : 1)", len(runs) == 2 and abs(runs[0] - runs[1]) < 1.0 and 200 < runs[0] < 360,
         " / ".join(f"{r:.1f}°" for r in runs)),
        ("스터드가 닿은 뒤 꼭대기까지 C 를 돌리는 각", all(5 < p < 60 for p in push_c), " / ".join(f"{p:.1f}°" for p in push_c) +
         f" (E 각 {tops[0][2] % 360:.1f}° · {tops[1][2] % 360:.1f}° 에서 꼭대기)"),
        ("4절 링크: 가운데 자세에서 막대가 수평 32(5칸 빔 1~5번), 길이 일정", abs(rod_mid[0] - ROD) < 1e-6 and abs(rod_mid[1]) < 1e-6 and rod_err < 1e-6,
         f"{rod_mid[0]:.3f} mm, 높이 차 {rod_mid[1]:.3f}, 오차 {rod_err:.1e}"),
        ("F · G 의 쉼 각", 15 < pr < 25 and 8 < psr < 18, f"F ±{pr:.2f}°, G ±{psr:.2f}° (F 가 1° 기울 때 G {psr / pr:.2f}°)"),
        ("쉼 자세에서 스터드가 위 팔에 들어갈 깊이", depth >= 1.5, f"{depth:.2f} mm"),
        ("스터드가 끝까지 밀면 F 가 꼭대기를 넘어감(F 가 안 넘어진다 쳐도)", mp_r < -5 and mp_l > 5, f"오른쪽 쉼에서 {mp_r:+.0f}°, 왼쪽 쉼에서 {mp_l:+.0f}° 까지 밀 수 있음(계산은 ±45° 에서 그침)"),
        ("가운데 멈춤 없음 ①: 쉼 ~ 꼭대기 ~ 넘어가기 시작까지 창이 손잡이를 안 건드림 → 꼭대기에서도 B 에 물림", free_ok and top_gap > 3.0 and PHI_C < -5,
         f"꼭대기에서 창 변 ~ 손잡이 {top_gap:.2f} mm, 턱 겹침 {ENGAGE:.2f} / {JH} mm, 창이 닿는 F 각 {PHI_C:.0f}°"),
        ("가운데 멈춤 없음 ②: 넘어진 뒤에는 추 힘이 늘 마찰보다 큼(풀린 클러치를 끝까지 밂)", fmin > PUSH_N, f"가장 작은 힘 {fmin:.2f} N > {PUSH_N} N"),
        ("넘어간 뒤 반대쪽 물림 깊이", all(abs(abs(s) - SL_STOP) < 1e-6 for s in after) and after[0] < 0 < after[1],
         f"미끄럼판 {', '.join(f'{s:+.1f}' for s in after)} → 턱 겹침 {ENGAGE:.2f} mm(남는 틈 {JH - ENGAGE:.2f})"),
        ("추 돌림힘 대 클러치 미는 힘(여유 배수, 50 g 둘)", f_c / PUSH_N >= 2.0,
         f"창이 닿을 때 {f_c:.2f} N({f_c / PUSH_N:.1f}배), B 가 풀릴 때 {f_rel:.2f} N({f_rel / PUSH_N:.1f}배) / 50 g 하나면 {f_c / 2 / PUSH_N:.1f}배"),
        ("넘어지며 내놓는 일 > 클러치 옮기는 일", du > 2 * PUSH_MJ, f"{du:.2f} mJ > {PUSH_MJ} mJ"),
        ("쉬는 동안 추가 미끄럼판을 부시 쪽으로 누르는 힘", hold > PUSH_N, f"{hold:.2f} N"),
        ("넘어지는 시간(C 1초 1바퀴, 마찰 뺌)", t_rel is not None and t_full is not None and t_full < 0.5,
         f"꼭대기 → B 풀림 {1000 * (t_rel or 0):.0f} ms(그동안 스터드 {stud_deg:.0f}°), → A 에 다 물림 {1000 * (t_full or 0):.0f} ms"),
        ("돌림 방향: C 를 앞에서 보아 반시계로 돌리면 B 물림 때 E 도 반시계(스터드가 아래에서 왼쪽 → 오른쪽)", wb > 0 and we > 0,
         f"B/C = {wb:+.2f}, E/가로축 = {we:+.2f}"),
        ("스터드가 G 의 통·아래 팔에 안 닿음(한 바퀴 내내)", g_low >= 0.5, f"{g_low:.2f} mm"),
        ("겹침 1층: F 아래 조각 ~ 손잡이(닿기만)", ov_l1 < 0.05, f"겹침 넓이 최대 {ov_l1:.3f} mm²"),
        ("겹침 2층: 연결 막대 ~ 바퀴 E · F 축 부시 · G 축 부시", ov_l2 < 1e-6 and g_l2 > 0.3, f"겹침 {ov_l2:.4f}, 가장 가까움 {gs(g_l2)} mm"),
        ("바퀴 E ~ G 축 부시 / 4층 F 위 조각 ~ G 축 앞 부시", g_eb > 0.5 and g_l4 > 0.5, f"{gs(g_eb)} / {gs(g_l4)} mm"),
        ("추: 책상에 안 닿음 · 둘이 안 부딪침", w_low > 5 and w_sep > 2, f"아래 끝 ~ 책상 {w_low:.1f} mm, 추 사이 {w_sep:.1f} mm"),
        ("앞판 ~ 틀 앞 끝 · F ~ 앞판", PL_Z0 - (COL_Z[0] + H.THICK / 2) >= 0.3 and L1[0] - PL_Z1 >= 0.4,
         f"{PL_Z0 - (COL_Z[0] + H.THICK / 2):.1f} / {L1[0] - PL_Z1:.1f} mm"),
        ("F 창 변과 손잡이가 앞뒤로 겹치는 길이(치는 면)", HANDLE_Z - L1[0] >= 4.0, f"{HANDLE_Z - L1[0]:.1f} mm (손잡이 앞 끝 {HANDLE_Z:.0f}, F 뒷면 {L1[0]})"),
        ("살 두께(구멍 둘레 2 mm 이상, 얇은 곳 넓이)", min(walls.values()) >= 2.0 - 1e-6 and thin < 0.3,
         ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + f" / 얇은 곳 {thin:.3f} mm²"),
        ("귀 핀이 틀 앞 모서리(아랫변·윗변 1번, 틀 면을 뚫는 구멍)에, 3칸 핀 길이 = 다리 + 틀 + 귀", pins_ok and abs(pin_len - (STUD + H.THICK + T)) < 0.3,
         f"왼쪽 {len(PIN_L)}개(아랫변·윗변 1번), 오른쪽 {len(PIN_R)}개(아랫변 1번) · 다리 8 + 틀 {H.THICK:.0f} + 귀 {T} ≈ {pin_len:.0f}"),
        ("축 자리: E 축 = 가로축 끝 기어 꼭짓점, G 축 끝이 귀에 닿아 멈춤", EC[1] == OY and PG[0] - P.PIN_D / 2 < EAR_X[1] < PG[0],
         f"E ({EC[0]:.0f}, {EC[1]:.0f}), G 구멍 왼쪽 {PG[0] - P.PIN_D / 2:.2f} < 귀 끝 {EAR_X[1]:.1f}"),
        ("12이 빗면 기어 쌓기: 가로축 기어 뒷면이 틀 바깥 면에 닿음 · E 뒤 부시+반 부시 ~ 앞판", stack_e <= PL_Z0 and sh_end < EC[0] - 2.4,
         f"E 쪽 {stack_e:.1f} ≤ {PL_Z0}, 가로축 끝 x {sh_end - 0.2:.0f} < E 축 겉 {EC[0] - 2.4:.1f}"),
        ("축 길이: F 6칸 · G 5칸 · E 5칸", abs((p_ax[1] - p_ax[0]) - 48) < 1.5 and abs((g_ax[1] - g_ax[0]) - 40) < 1.5 and e_ax0 > 2.4,
         f"F {p_ax[1] - p_ax[0]:.1f} · G {g_ax[1] - g_ax[0]:.1f} · E 뒤 끝 z {e_ax0:.1f}(가로축 겉 2.4 보다 앞)"),
        ("상자 부품 수를 넘지 않음(20이 빗면 기어 2개 중 1개)", not over, "넘침 없음" if not over else str(over)),
        *structure_rows(),
    ]
