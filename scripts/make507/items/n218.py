# 218 걸쇠와 홈 바퀴 — 217 과 한 기계(양모 빗질 기계의 롤러 돌리기). 이 카드는 캠·지레·걸쇠·홈 바퀴를 모두 갖춘 독립 카드다.
# 하트 홈 캠이 지레를 흔들고, 지레 위 끝에 핀으로 단 걸쇠 G 가 제 무게로 홈 바퀴 F 의 홈에 걸려 F 를 뒤로 조금·앞으로 많이 돌린다.
# 캠 뒷면의 돌기(긴 활꼴)가 e 직전에 걸쇠의 돌출부(3칸 핀)를 들어 올려, 걸쇠가 홈에서 빠진 채 지레가 되돌아가는 동안 홈 위를 지나가게 하고,
# 홈 사이 평평한 면에 내려놓는다. 걸쇠는 C 에서 한 칸 뒤 홈에 떨어진다. 한 주기에 F 는 홈 한 칸(45°)만큼 앞으로 간다.
# 설계표: docs/mm507-sheets/218.md · 217.md. 홈 모양은 n217.py 와 같은 식(번호 파일끼리 불러 쓰지 않는 규칙이라 식을 옮겨 적었다).
# 217 의 짜임을 180° 돌려 놓았다(롤러 축 H 가 위, 캠 축 K 가 왼쪽 아래) — 그래서 홈 가운데 선은 217 캠과 똑같다.
# 217 캠 STL 은 빌리지 않았다: 걸쇠를 들 돌기와 받침 기둥(허브)이 같은 캠에 붙어 있어야 해서(따로 끼우면 돌기 팔이 스터드를 친다).
import math
from functools import lru_cache

from shapely.geometry import LinearRing

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 218
NAME = "걸쇠와 홈 바퀴"

# ── 자리(mm). 7×11 틀을 짧은 변이 아래로 가게 세움: 왼쪽 아래 구멍 (0,0), 가로 0~48, 세로 0~80 ──
# 세운 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이고(holes.py) 홀수 번 구멍끼리는 가로·세로 모두 16 mm 의 배수만큼 떨어져 있어
# K − H = (−24, −8) 을 틀 구멍 둘로는 만들 수 없다. 그래서 짜임 전체를 오른쪽으로 한 칸 옮겨 H 를 윗변 5번에 두고,
# K 는 틀 뒤에 핀으로 단 L 빔(3×5)의 짧은 팔 가운데 구멍에 둔다(L 빔: 모서리 = 왼변 10번 뒤, 긴 팔이 왼변을 따라 아래로,
# 모서리에서 둘째·넷째 구멍 = 왼변 9번·7번에 핀). 캠 축은 틀 안쪽 빈 곳(왼변 테 안쪽 4 mm 에서 1.6 mm 떨어짐)을 지난다.
H = (32.0, 80.0)        # 롤러 축 H = 윗변 5번 구멍(홈 바퀴 F 가 꽉, 지레가 헐겁게 끼움)
K = (8.0, 72.0)         # 캠 축 K = 틀 뒤 L 빔 짧은 팔 가운데 구멍 (K − H = 왼쪽 3칸·아래 1칸: 217 과 같은 짜임을 180° 돌림)
LB_CORNER = (0.0, 72.0)
LB_PIN_N = (9, 7)       # L 빔 핀: 왼변 9번(z 64)·7번(z 48)
LA = 16.0               # H ~ 스터드 A (7칸 빔 3번 → 1번 구멍)
LE = 24.0               # H ~ 걸쇠 눈 E (7칸 빔 3번 → 6번 구멍)
BUSH_R = 3.7

# 층(틀 앞면에서 앞으로): 틀 0~7.8 / F·걸쇠 7.8~15.6 / 지레 15.6~23.4 / 돌기 층 23.4~31.6 / 캠
Z1, Z2, Z3 = T, 2 * T, 3 * T
CAM_FACE = 4 * T + 0.4  # 캠 홈 면(뒤를 봄)
LUG_BOT = Z3 + 1.2      # 돌기 아래 끝(지레 앞면·스터드 핀 머리 위로 띄움)

# ── 217 과 같은 하트 홈 ──
PIN_R = 2.4
GW = 2.65               # 홈 반폭(핀 + 틈 0.25)
FLOOR, DEPTH = 2.0, 7.8
HUB_R = 6.0             # 캠 뒷면 가운데 기둥(부시에 닿아 캠 자리를 잡음)
HUB_H = CAM_FACE - (Z3 + 0.2)


def lam(u):
    """책 설계표의 지레 각(도, n217.py 와 같은 식): e −137° → D −45° → e. 돌아서는 곳은 코사인으로 부드럽게"""
    u = u % 360.0
    if u < 180:
        return -137 + 92 * smooth(u / 180)
    return -45 - 92 * smooth((u - 180) / 180)


def lever_rot(u):
    """지레가 「A 가 바로 아래」 자세에서 돈 각(반시계 +). e 47°, D −45°"""
    return -90.0 - lam(u)


def cam_deg(u):
    """캠 각(반시계 +): 앞에서 보아 반시계로 고르게 돈다(217 과 같은 쪽)"""
    return u + 90.0


def _R(p, deg, c=(0.0, 0.0)):
    a = math.radians(deg)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a))


def lever_pt(p, u_or_rot, is_rot=False):
    """지레 좌표(H 가 원점, A 가 바로 아래일 때)의 점 → 틀 좌표"""
    r = u_or_rot if is_rot else lever_rot(u_or_rot)
    x, y = _R(p, r)
    return H[0] + x, H[1] + y


def stud(u):
    return lever_pt((0.0, -LA), u)


def to_cam(p, u):
    """틀 좌표 → 캠 좌표(캠 축이 원점, 캠과 함께 돎)"""
    return _R((p[0] - K[0], p[1] - K[1]), -cam_deg(u))


@lru_cache(None)
def centerline():
    return [to_cam(stud(u), u) for u in np.linspace(0, 360, 1441)[:-1]]


@lru_cache(None)
def groove():
    return LinearRing(centerline()).buffer(GW, 32)


MARKS = {"e": 0, "C": 90, "D": 180, "B": 270}

# ── 홈 바퀴 F(롤러 축 H 에 꽉) ──
RF = 17.0               # 테 반지름
NN = 8                  # 홈 8개(45° 마다)
DN, WN = 3.2, 5.0       # 홈 깊이·폭
TH = 7.5                # F·걸쇠 두께(한 층 7.8 에 틈 0.3)
HOOK_A = 40.0           # 걸쇠 갈고리 자리(지레 좌표의 각, 눈 E 는 90°)


def notch_angles(phi=0.0):
    return [HOOK_A + 45.0 * k + phi for k in range(NN)]


@lru_cache(None)
def wheel_local():
    """F 평면 모양(가운데 H 가 원점, phi = 0). 홈 가운데 = 40° + 45°·k"""
    g = Point(0, 0).buffer(RF, 180)
    for a in notch_angles():
        g = g.difference(rot(box(RF - DN, -WN / 2, RF + 2, WN / 2), a, 0, 0))
    return g


def wheel_plan():
    return wheel_local().difference(P.cross_hole())


# ── 걸쇠 G(지레 위 끝 눈 E 에 마찰 없는 핀으로) ──
E_L = (0.0, LE)
WH = 3.6                # 갈고리 이 폭
ARM_R0, ARM_W = RF + 1.0, 4.0
TIP_R = RF - DN + 0.3   # 갈고리 끝(β = 0 일 때 홈 바닥 위 0.3)
KNOB_RR, KNOB_A = 27.0, 40.0
KNOB_L = (KNOB_RR * math.cos(math.radians(KNOB_A)), KNOB_RR * math.sin(math.radians(KNOB_A)))
BOSS_R = 4.6            # 핀 구멍 둘레 보스(구멍 5.1 + 살 2.05)


def _sector(r0, r1, a0, a1, n=60):
    pts = [(r1 * math.cos(math.radians(a)), r1 * math.sin(math.radians(a))) for a in np.linspace(a0, a1, n)]
    pts += [(r0 * math.cos(math.radians(a)), r0 * math.sin(math.radians(a))) for a in np.linspace(a1, a0, n)]
    return Polygon(pts)


@lru_cache(None)
def catch_body():
    """걸쇠 겉모양(지레 좌표, β = 0, 구멍 없음)"""
    arm = _sector(ARM_R0, ARM_R0 + ARM_W, HOOK_A - 4.0, 90.0)
    hook = rot(box(TIP_R, -WH / 2, ARM_R0 + 1.0, WH / 2), HOOK_A, 0, 0)
    eye = Point(*E_L).buffer(BOSS_R, 48)
    knob = Point(*KNOB_L).buffer(BOSS_R, 48)
    tip_root = rot(box(ARM_R0, -WH / 2 - 1.2, ARM_R0 + 1.0, WH / 2 + 1.2), HOOK_A, 0, 0)
    bridge = unary_union([knob, tip_root, _sector(ARM_R0, ARM_R0 + ARM_W, HOOK_A - 4.0, HOOK_A + 8.0)]).convex_hull
    return unary_union([arm, hook, eye, bridge]).buffer(0.6, 16).buffer(-0.6, 16)


def catch_plan():
    return catch_body().difference(unary_union([P.round_hole(*E_L), P.round_hole(*KNOB_L)]))


def catch_world(lr, beta):
    """지레가 lr 돈 자세에서 걸쇠를 β 만큼 들어 올린(눈 E 둘레로 반시계) 걸쇠 겉모양 — 틀 좌표"""
    return mv(rot(rot(catch_body(), beta, *E_L), lr, 0, 0), *H)


def knob_world(lr, beta):
    p = _R(KNOB_L, beta, E_L)
    return lever_pt(p, lr, True)


def hook_tip_r(beta):
    """갈고리 끝 가운데의 H 에서 거리"""
    p = _R((TIP_R * math.cos(math.radians(HOOK_A)), TIP_R * math.sin(math.radians(HOOK_A))), beta, E_L)
    return math.hypot(*p)


# ── 캠 뒷면 돌기: 걸쇠 돌출부(3칸 핀)를 e 직전에 들어 올려 갈고리가 홈 위를 다 지날 때까지 받친다 ──
KNOB_R = 2.4            # 3칸 핀 굵기
LIFT = 14.0             # 들어 올리는 각(갈고리 끝이 테 위로 올라오려면 약 11°)
U_A, U_RISE, U_D = 326.0, 22.0, 424.0   # 들기 시작·다 듦·내려놓기(캠 각 u, 360 넘으면 다음 바퀴)
CLR = 0.35              # 돌기와 핀 사이 틈


def beta_des(u):
    """돌기가 만드는 걸쇠 들림 각(설계값)"""
    if u < U_A or u > U_D:
        return 0.0
    return LIFT * smooth((u - U_A) / U_RISE)


def knob_cam(u, beta):
    return to_cam(knob_world(lever_rot(u), beta), u)


@lru_cache(None)
def lug_local():
    """돌기 평면 모양(캠 좌표). 걸쇠가 설계값만큼 들린 핀 자리들의 바로 아래(덜 들린 쪽)를 채우고,
    핀이 지나는 길은 모두 비운다. 홈(스터드 길)과 기둥에서도 비킨다"""
    raw = []
    for u in np.arange(U_A, U_D + 1e-9, 0.5):
        b = beta_des(u)
        pts = [knob_cam(u, bb) for bb in np.linspace(b - 26.0, b, 14)]
        raw.append(unary_union([Point(*p).buffer(KNOB_R, 16) for p in pts]).convex_hull)
    lug = unary_union(raw)
    free = [Point(*knob_cam(u, beta_des(u))).buffer(KNOB_R + CLR, 24) for u in np.arange(U_A - 40, U_D + 1e-9, 0.5)]
    after = []
    for u in np.arange(U_D + 0.5, U_A + 360 - 40 + 1e-9, 1.0):
        pts = [knob_cam(u, bb) for bb in (-4.0, 4.0, 10.0, 16.0, 22.0)]
        after.append(LineString(pts).buffer(KNOB_R + CLR, 16))
    keep_out = unary_union(free + after + [groove().buffer(0.8 + 0.45, 16), Point(0, 0).buffer(HUB_R + 1.0, 48)])
    lug = lug.difference(keep_out)
    lug = lug.buffer(-1.0, 16).buffer(1.0, 16)
    ps = polys(lug)
    return max(ps, key=lambda p: p.area) if ps else Polygon()


def lbeam_plan():
    """틀 뒤 L 빔(3×5)을 앞에서 본 모양: 긴 팔 (0, 40~72), 짧은 팔 (0~16, 72)"""
    g1, _ = beam(5, LB_CORNER[0], LB_CORNER[1] - 4 * STUD, 90.0)
    g2, _ = beam(3, LB_CORNER[0], LB_CORNER[1], 0.0)
    return unary_union([g1, g2])


def r_disc():
    return max(math.hypot(x, y) for x, y in centerline()) + GW + 2.5


@lru_cache(None)
def disc_plan():
    return unary_union([Point(0, 0).buffer(r_disc(), 180), lug_local().buffer(2.0, 24)]).buffer(1.0, 16).buffer(-1.0, 16)


@lru_cache(None)
def groove_layer():
    return disc_plan().difference(groove()).difference(P.cross_hole())


def hub_plan():
    return Point(0, 0).buffer(HUB_R, 64).difference(P.cross_hole())


def _mx(g):
    """좌우 뒤집기: 홈·돌기는 앞에서 본 좌표로 계산했는데 캠은 홈·돌기가 뒤(틀 쪽)를 보게 끼우므로, 뽑는 모양은 그 거울이어야
    끼웠을 때 계산한 모양과 같아진다(그대로 뽑으면 거울 꼴이 되어 스터드가 홈에서 엇나감)."""
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def _cam_make():
    t1 = FLOOR + DEPTH
    return CM.layers([(_mx(disc_plan()).difference(P.cross_hole()), 0, FLOOR), (_mx(groove_layer()), FLOOR, t1),
                      (hub_plan(), t1, t1 + HUB_H), (_mx(lug_local()), t1, t1 + (CAM_FACE - LUG_BOT))])


def _wheel_make():
    return CM.layers([(wheel_plan(), 0, TH)])


def _catch_make():
    return CM.layers([(catch_plan(), 0, TH)])


PARTS = [
    dict(file="218-heart-cam-lug.stl", label="하트 홈 캠(돌기·기둥 달림)", count=1, make=_cam_make, probe=None),
    dict(file="218-notch-wheel.stl", label="홈 바퀴 F(홈 8개)", count=1, make=_wheel_make, probe=None),
    dict(file="218-catch.stl", label="걸쇠 G", count=1, make=_catch_make, probe=[E_L, KNOB_L]),
]


# ── 한 주기 따라가기: 캠을 1° 씩 돌리며 걸쇠 높이(β)·홈 바퀴 각(φ)을 구한다 ──
def _hit(a, b, eps=1e-4):
    return a.intersection(b).area > eps


@lru_cache(None)
def simulate(du=1.0, cycles=3):
    """캠을 du 씩 돌린다. 걸쇠: 돌기에 밀리면 올라가고, 홈 바퀴에 막히면 홈 바퀴를 민다. 그 밖에는 제 무게로 내려간다.
    돌려주는 것: [(u, 지레 각, 걸쇠 β, 홈 바퀴 φ, 걸쇠~돌기 틈, 갈고리 끝 반지름)] — u 는 180(D) 에서 시작해 늘어남"""
    W = wheel_local()
    lugc = lug_local()
    u = 180.0
    lr = lever_rot(u)
    phi = lr
    # 처음 자리: 갈고리가 홈 바닥까지 내려간 자세
    beta = push_until_clear(lambda b: catch_world(lr, b), mv(rot(W, phi, 0, 0), *H), -6.0, 6.0)
    log, jam = [], []
    n = int(360 * cycles / du)
    for _ in range(n):
        u += du
        lr_new = lever_rot(u)
        s = 1.0 if lr_new >= lr else -1.0
        lr = lr_new
        lug_w = mv(rot(lugc, cam_deg(u), 0, 0), *K)

        def knob_g(b):
            return Point(*knob_world(lr, b)).buffer(KNOB_R, 24)

        # 1) 돌기가 핀을 밀면 걸쇠가 올라간다
        if _hit(knob_g(beta), lug_w):
            beta = push_until_clear(knob_g, lug_w, beta, 40.0)
        # 2) 걸쇠가 홈 바퀴에 박히면 홈 바퀴를 민다(지레가 가는 쪽으로)
        Fw = mv(rot(W, phi, 0, 0), *H)
        cw = catch_world(lr, beta)
        if _hit(cw, Fw):
            # 테 위를 미끄러지다 조금 걸린 것(테를 그린 다각형의 모서리)은 걸쇠가 살짝 올라타고 넘어간다(0.3° 까지)
            ride = [beta + db for db in (0.1, 0.2, 0.3) if not _hit(catch_world(lr, beta + db), Fw)]
            if ride:
                beta = ride[0]
                cw = catch_world(lr, beta)
        if _hit(cw, Fw):
            # 조금씩 밀어 보아 처음 비켜나는 곳을 찾는다(너무 많이 밀면 반대쪽 홈 벽에 닿으므로 작은 걸음으로)
            lo, hi = 0.0, None
            for k in range(1, 61):
                if not _hit(cw, mv(rot(W, phi + s * 0.1 * k, 0, 0), *H)):
                    hi = 0.1 * k
                    break
                lo = 0.1 * k
            if hi is None:
                jam.append(u)
                hi = lo
            else:
                for _ in range(10):
                    m = (lo + hi) / 2
                    if _hit(cw, mv(rot(W, phi + s * m, 0, 0), *H)):
                        lo = m
                    else:
                        hi = m
            phi += s * hi
            Fw = mv(rot(W, phi, 0, 0), *H)
        # 3) 제 무게로 내려간다(닿을 때까지 0.25° 씩)
        b = beta
        while b > -8.0:
            nb = b - 0.25
            if _hit(catch_world(lr, nb), Fw) or _hit(knob_g(nb), lug_w):
                lo, hi = nb, b
                for _ in range(12):
                    m = (lo + hi) / 2
                    if _hit(catch_world(lr, m), Fw) or _hit(knob_g(m), lug_w):
                        lo = m
                    else:
                        hi = m
                b = hi
                break
            b = nb
        beta = b
        gap = Point(*knob_world(lr, beta)).distance(lug_w) - KNOB_R
        log.append((u, lr, beta, phi, gap, hook_tip_r(beta)))
    return log, jam


# ── 한 주기 정리(두 번째 바퀴: e 에서 다음 e 까지) ──
U0 = 360.0               # 두 번째 바퀴의 e


def _row_at(log, u):
    return min(log, key=lambda r: abs(r[0] - u))


@lru_cache(None)
def cycle():
    log, jam = simulate()
    rows = [r for r in log if U0 <= r[0] <= U0 + 360 + 1e-9]
    p_e = _row_at(log, U0)[3]
    p_min_row = min(rows, key=lambda r: r[3])
    p_end = _row_at(log, U0 + 360)[3]
    moving = [rows[i] for i in range(1, len(rows)) if abs(rows[i][3] - rows[i - 1][3]) > 1e-6]
    fwd_rows = [r for r in moving if r[0] > p_min_row[0]]
    back_rows = [r for r in moving if r[0] <= p_min_row[0]]
    lifted = [r for r in log if U0 - 60 <= r[0] <= U0 + 180 and r[4] < 0.05 and r[5] > RF + 0.1]   # 돌기가 받치는 동안
    touch = next(r for r in log if U0 - 60 <= r[0] and r[4] < 0.05)                                 # 돌기가 핀에 닿음
    drop = next(r for r in rows if r[0] > lifted[-1][0] and r[5] < RF - 1.0)     # 다음 홈에 떨어짐
    land = next(r for r in rows if r[0] > lifted[-1][0])                          # 평평한 면에 내려앉음
    exit_row = max(fwd_rows, key=lambda r: r[0]) if fwd_rows else None
    return dict(log=log, jam=jam, rows=rows, adv=p_end - p_e, back=p_e - p_min_row[3], fwd=p_end - p_min_row[3],
                back_u=(back_rows[0][0], back_rows[-1][0]) if back_rows else None,
                fwd_u=(fwd_rows[0][0], fwd_rows[-1][0]) if fwd_rows else None,
                lift_u=(lifted[0][0], lifted[-1][0]), touch=touch, land=land, drop=drop, exit=exit_row,
                still=360 - len(moving))


def _hook_gaps(row):
    """갈고리(테 높이)와 앞뒤 홈 벽 사이 각(도): (뒤 홈까지, 앞 홈까지)"""
    u, lr, beta, phi, *_ = row
    hook_w = math.degrees(math.atan2(*_R((TIP_R * math.cos(math.radians(HOOK_A)), TIP_R * math.sin(math.radians(HOOK_A))), beta, E_L)[::-1])) + lr
    rels = sorted((((a - hook_w + 180) % 360) - 180) for a in notch_angles(phi))
    half = math.degrees(math.asin(WN / 2 / RF)) + math.degrees(math.asin(WH / 2 / RF))
    ahead = min(r for r in rels if r > 0) - half
    behind = -max(r for r in rels if r <= 0) - half
    return behind, ahead


GUIDE = dict(
    principle="캠을 고르게 돌리면 홈 속의 핀(스터드 A)이 지레를 흔들어요. 지레 위 끝에 매단 걸쇠 G 는 제 무게로 홈 바퀴 F 의 홈에 걸려 있어서, "
              "걸려 있는 동안은 지레가 F 를 직접 끌고 밀어요: 뒤로 약 40°, 앞으로 약 85°. e 바로 앞에서 캠 뒤쪽 돌기가 걸쇠의 돌출부를 들어 올려 걸쇠를 홈에서 빼요. "
              "지레가 되돌아가는 동안 걸쇠는 들린 채 그 홈 위를 지나 홈 사이 평평한 면에 내려앉고, C 에서 한 칸 뒤 홈에 떨어져 다시 F 를 끌어요. "
              "그래서 F 는 캠 한 바퀴에 홈 한 칸(45°)씩 앞으로 가고, 그사이 쉬어요.",
    lego=[("frame7x11", 1, "세움"), ("pin", 4, "발 2 · L 빔 2"), ("beam7", 3, "지레 1 · 발 2"), ("lbeam_white", 1, "캠 축 받침(틀 뒤)"),
          ("axle3", 1, "롤러 축 H"), ("axle7", 1, "캠 축 K"), ("bush", 2, "캠 축"),
          ("pin_free", 1, "걸쇠 눈 E"), ("pin3", 2, "스터드 A·걸쇠 돌출부"), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워요(홀수 번 구멍만 앞뒤로 뚫림). 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 달아요. "
        "왼변 7번·9번에 핀을 뒤로 꽂고 L 빔 3×5(하양)를 틀 뒤에 대어 긴 팔이 왼변을 따라 내려가고 짧은 팔이 오른쪽(틀 안쪽)을 보게 끼워요. "
        "윗변 왼쪽에서 5번 구멍이 롤러 축 H, L 빔 짧은 팔 가운데 구멍이 캠 축 K 예요.",
        "7칸 빔(하늘색) 1번 구멍에 3칸 핀(파랑)을 긴 쪽이 앞으로 나오게 꽂아요(스터드 A). 걸쇠 돌출부 구멍에도 3칸 핀을 긴 쪽이 앞으로 나오게 꽂고, "
        "걸쇠 눈을 빔 6번 구멍 뒤에 대고 마찰 없는 핀(연회색)으로 이어요.",
        "3칸 축(노랑)을 틀 뒤에서 H 구멍에 꽂아 홈 바퀴 F → 빔 3번 구멍 순으로 끼워요. 걸쇠 갈고리를 F 의 맨 위쪽 홈에 얹어요.",
        "7칸 축(노랑)을 틀 뒤에서 L 빔 K 구멍에 꽂아 틀 안쪽 빈 곳으로 내밀고 부시(연회색) 2개를 끼워요. 캠을 홈·돌기·기둥이 뒤를 보게 끼우면서 스터드 A 를 홈에 넣어요. 앞에 12이 기어(검정) 손잡이를 달아요.",
        "틀을 한 손으로 잡고 앞에서 보아 반시계로 손잡이를 천천히 돌려요. F 에 펜으로 금을 하나 그어 두면 한 바퀴에 한 칸씩 가는 것이 잘 보여요.",
    ],
    ask=["걸쇠가 들려 있거나 평평한 면 위에 있는 동안 홈 바퀴 F 는 어떻게 될까요? 그동안 지레는 무엇을 하고 있나요?",
         "돌기가 짧아서 걸쇠를 바로 떨어뜨리면 어떻게 될까요? 걸쇠가 방금 빠진 홈에 다시 떨어지면 F 는 어느 쪽으로 돌까요?"],
    note="캠은 바닥판이 프린터 바닥에 오게(홈·돌기·기둥이 위) 눕혀 뽑아요(뽑는 모양은 끼운 모습의 거울 꼴). 홈 바퀴와 걸쇠도 눕혀 뽑아요. 지지대는 필요 없어요. "
         "걸쇠는 제 무게로 홈에 떨어지므로 틀을 꼭 세워서 돌려요.",
    simplify=["책 그림을 레고 구멍에 맞추려고 180° 돌려 놓았어요(217 처럼 짜임을 바꿈). 캠이 롤러 축의 왼쪽 아래에서 반시계로 돌고, 걸쇠는 F 위에서 오른쪽으로 뻗어요. 하트 홈은 217 캠과 같아요.",
              "책의 「뒤로 1/3 바퀴, 앞으로 2/3 바퀴」는 지레가 240° 흔들려야 해서 만들 수 없어요(217 과 같은 까닭). 판화의 홈 8개에 맞춰 뒤로 약 40°, 앞으로 약 85°(약 1 : 2), 한 바퀴에 홈 한 칸(45°) 앞으로 가게 했어요.",
              "책은 돌기가 걸쇠를 「쳐 올린다」고만 해요. 그런데 진짜 걸쇠는 곧바로 떨어져서, 그대로면 방금 빠진 홈에 다시 걸려 F 를 뒤로 끌어요. 그래서 돌기를 긴 활꼴로 만들어, 지레가 되돌아가며 갈고리가 그 홈 위를 다 지날 때까지 걸쇠를 받쳤다가 평평한 면에 내려놓아요.",
              "돌기는 책처럼 캠 바퀴에 붙어 있지만, 캠 뒷면(지레 쪽)에 있어요. 걸쇠의 돌출부는 걸쇠에 꽂은 3칸 핀이 앞으로 길게 나와 돌기에 닿아요.",
              "지레는 판화의 S자 대신 곧은 7칸 빔이에요. 롤러는 넣지 않았어요 — F 가 롤러 축과 함께 도는 것으로 봐요.",
              "캠 뒷면 가운데의 기둥은 책에 없어요. 부시에 닿아 캠이 돌기 층만큼 떠 있게 해요.",
              "세운 틀의 앞뒤로 뚫린 구멍(홀수 번)만으로는 H 와 K 를 이 자리에 둘 수 없어서, 캠 축은 틀 뒤에 핀으로 단 L 빔의 구멍에 꽂아요. 틀이 넘어지지 않게 7칸 빔 발 둘을 달았어요."],
)


# ── 그림 ──
def _frame_scene(f, u, title):
    """앞에서 본 한 자세. u 는 캠 각(0 = e). 두 번째 바퀴의 값을 쓴다"""
    log = cycle()["log"]
    row = _row_at(log, u + U0 if u < 180 else u)
    _, lr, beta, phi, *_ = row
    fr, bot, left, right, top = frame(7, 11)
    f.lego(fr, "frame7x11", 0.9)
    # 홈 바퀴 F(빨간 점 = 돈 만큼 보이는 표지), 걸쇠
    f.printed(mv(rot(wheel_plan(), phi, 0, 0), *H), 0.9)
    a = notch_angles(phi)[0] + 22.5
    f.path(Point(H[0] + (RF - 5) * math.cos(math.radians(a)), H[1] + (RF - 5) * math.sin(math.radians(a))).buffer(1.4, 16), C["red"], C["red"], 0.5)
    f.printed(mv(rot(rot(catch_plan(), beta, *E_L), lr, 0, 0), *H), 1.0, "hp2", 1.5)
    # 지레(7칸 빔: 1번 = A, 3번 = H, 6번 = E)
    A = stud(row[0])
    g, pts = beam(7, A[0], A[1], lr + 90)
    f.lego(g, "beam7", 0.55)
    f.axle(*H, phi, key="axle3")
    f.pin(*A, "pin3")
    f.pin(*lever_pt(E_L, lr, True), "pin_free")
    f.pin(*knob_world(lr, beta), "pin3")
    # 캠(맨 앞, 비쳐 보이게)과 뒷면 돌기
    cd = cam_deg(row[0])
    f.path(mv(rot(disc_plan(), cd, 0, 0), *K), LC.PRINT_FILL, LC.PRINT_STROKE, 0.8, 0.16)
    f.path(mv(rot(groove(), cd, 0, 0), *K), "none", C["red"], 0.7, 1.0, dash="3 2")
    f.path(mv(rot(lug_local(), cd, 0, 0), *K), LC.PRINT_FILL, LC.PRINT_STROKE, 1.3, 0.75)
    f.lego(Point(*K).buffer(BUSH_R, 32), "bush", 0.9, 0.8)
    f.axle(*K, cd, key="axle7")
    f.arc_arrow(K[0], K[1], 10, cd + 30, cd + 100)
    hole_numbers(f, left, dx=-6.5, dy=-1.0, every=2)
    hole_numbers(f, top, dy=-6.0)
    f.lego(lbeam_plan(), "lbeam_white", 0.35, 0.8, dash="3 2")
    X, _ = f.xy(H[0] - 6, 0)
    f.text(X, f.oy - f.s * 122, title, "t", px=True)
    return row


def _graph(f, x0, y0, w):
    """한 주기(e → e) 그래프 세 줄: 지레 각, 홈 바퀴 F 각, 걸쇠 들림. 픽셀 좌표"""
    cy = cycle()
    rows = cy["rows"]
    k = w / 360.0
    f.at(0, 0, 1.0)
    p_ref = rows[0][3]
    strips = [("지레 각(°)", lambda r: r[1], -50, 50, C["dim"], 0.9),
              ("홈 바퀴 F 각(°)", lambda r: r[3] - p_ref, -45, 50, C["red"], 0.9),
              ("걸쇠 들림(°)", lambda r: r[2], -2, 15, C["blue"], 3.6)]
    y = y0
    tops = []
    for name, fn, lo, hi, col, sc in strips:
        hgt = (hi - lo) * sc
        f.raw(f'<rect x="{x0}" y="{y:.1f}" width="{w}" height="{hgt:.1f}" fill="#f8fafc" stroke="#e2e8f0"/>')
        if name.startswith("홈"):
            for i in range(1, len(rows)):
                if abs(rows[i][3] - rows[i - 1][3]) < 1e-6:
                    xx = x0 + (rows[i][0] - U0) * k
                    f.raw(f'<rect x="{xx - k / 2:.1f}" y="{y:.1f}" width="{k + 0.3:.1f}" height="{hgt:.1f}" fill="#e2e8f0"/>')
        if lo < 0 < hi:
            f.line(x0, -(y + hi * sc), x0 + w, -(y + hi * sc), "dim", extra=' stroke-dasharray="2 2"')
        f.polyline([(x0 + (r[0] - U0) * k, -(y + (hi - fn(r)) * sc)) for r in rows], col, 1.8)
        f.text(x0 - 8, y + hgt / 2 + 4, name, "s", "end", px=True, color=col)
        tops.append((y, hgt))
        y += hgt + 14
    for kk, uu in list(MARKS.items()) + [("e", 360)]:
        xx = x0 + uu * k
        f.raw(f'<line x1="{xx:.1f}" y1="{y0 - 4:.1f}" x2="{xx:.1f}" y2="{y - 14:.1f}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3 3"/>')
        f.text(xx, y0 - 8, kk, "t", px=True)
    # 걸쇠 줄에 무엇을 하는지 적기
    yb, hb = tops[2]
    lu0, lu1 = cy["lift_u"]
    spans = [(0, (lu1 - U0), "돌기가 받침"), ((cy["land"][0] - U0), (cy["drop"][0] - U0), "평평한 면 위"),
             ((cy["drop"][0] - U0), (lu0 % 360), "홈에 걸림(F 를 끌고 밂)")]
    for a, b, s in spans:
        f.text(x0 + (a + b) / 2 * k, yb + hb + 13 + 0, s, "n", px=True, color=C["blue"])
    yf, hf = tops[1]
    f.text(x0 + w + 8, yf + 14, "회색 칸 = F 멈춤", "n", "start", px=True)
    f.text(x0 + w / 2, y + 12, "가로: 캠이 돈 각(e 에서 다음 e 까지, 한 바퀴)", "s", px=True)
    return y + 20


def draw():
    out = []
    cy = cycle()
    # ── 부품 그림 ──
    f = Fig(900, 720)
    R = r_disc()
    f.text(20, 32, "218 뽑을 부품 3개 — 하트 홈 캠(돌기·기둥), 홈 바퀴 F, 걸쇠 G", "h", "start", px=True)
    f.at(300, 310, 2.6)
    f.printed(disc_plan().difference(P.cross_hole()), 0.35)
    f.printed(groove_layer())
    f.printed(lug_local(), 1.0, "hp2", 1.6)
    f.printed(hub_plan(), 1.0, "hp2", 1.6)
    f.polyline(centerline(), C["red"], 0.9, dash="4 3", close=True)
    cross_mark(f, 0, 0)
    for k, uu in MARKS.items():
        x, y = centerline()[int(uu * 4) % 1440]
        f.path(Point(x, y).buffer(1.2, 16), "#ffffff", C["red"], 1.0)
        f.text(x + 3, y + 2, k, "t", "start")
    lc = lug_local().representative_point()
    x0, y0, x1, y1 = disc_plan().bounds
    f.label(lc.x, lc.y, -14, y0 - 3, "돌기(높이 7): 걸쇠 돌출부를 들어요", "end")
    f.label(-HUB_R * 0.7, HUB_R * 0.7, -40, 46, f"기둥 Ø{2 * HUB_R:.0f}, 높이 {HUB_H:.0f}", "end")
    f.line(x0, y0 - 12, x1, y0 - 12, "dim", True, True)
    f.text((x0 + x1) / 2, y0 - 18, f"너비 {x1 - x0:.0f} (원판 지름 {2 * R:.0f} + 돌기 받침)", "s")
    f.text((x0 + x1) / 2, y0 - 25, f"캠 두께: 바닥 {FLOOR:.0f} + 홈 깊이 {DEPTH} + 기둥·돌기 {HUB_H:.0f}", "s")
    # 홈 바퀴
    f.at(660, 180, 3.4)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    a0 = notch_angles()[1]
    f.label((RF - DN / 2) * math.cos(math.radians(a0)), (RF - DN / 2) * math.sin(math.radians(a0)), -12, 28,
            f"홈 8개: 폭 {WN:.0f}, 깊이 {DN}", "end")
    f.line(-RF, -RF - 5, RF, -RF - 5, "dim", True, True)
    f.text(0, -RF - 10, f"홈 바퀴 F: 지름 {2 * RF:.0f}, 두께 {TH}", "s")
    # 걸쇠
    f.at(600, 560, 3.4)
    f.path(Point(0, 0).buffer(RF, 120), "none", C["dim"], 0.8, dash="3 3")
    f.printed(catch_plan(), 1.0, "hp2")
    round_mark(f, *E_L)
    round_mark(f, *KNOB_L)
    f.label(E_L[0], E_L[1] + 2.6, -6, 36, "눈 E(마찰 없는 핀)", "end")
    f.label(KNOB_L[0] + 2.6, KNOB_L[1], 32, 26, "돌출부 구멍(3칸 핀)", "start")
    tip = (TIP_R * math.cos(math.radians(HOOK_A)), TIP_R * math.sin(math.radians(HOOK_A)))
    f.label(*tip, 30, 6, f"갈고리(폭 {WH})", "start")
    f.text(0, -4, f"걸쇠 G: 두께 {TH}", "s")
    f.text(0, -9, "(점선 = 홈 바퀴 테)", "s")
    notes(f, 652, ["빨간 점선: 스터드 A 가 지나는 홈 가운데 선(217 캠과 같은 하트). 글자 e·C·D·B 는 책 그림의 글자 자리.",
                   f"돌기는 캠 뒷면 바깥쪽에 붙은 긴 활꼴: 걸쇠 돌출부(3칸 핀)를 약 {max(r[2] for r in cy['rows']):.0f}° 들어 캠 약 {cy['lift_u'][1] - cy['lift_u'][0]:.0f}° 동안 받쳐요.",
                   "핀 구멍 둘레 살 두께 2 mm 이상, 홈과 돌기 사이 2 mm 떨어짐."], x=20)
    out.append(f.save("218-parts.svg", "218 걸쇠와 홈 바퀴 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(940, 1300)
    f.text(20, 32, "218 조립 — 앞에서 본 모습(캠은 맨 앞이라 비쳐 보이게, 진한 주황 = 캠 뒷면 돌기)", "h", "start", px=True)
    scenes = [(270, "① 걸쇠가 홈에 걸려 F 를 앞으로 밀어요"), (20, "② e 지나: 돌기가 걸쇠를 받쳐요(F 멈춤)"),
              (75, "③ 걸쇠가 평평한 면 위(F 멈춤)"), (135, "④ C 지나: 한 칸 뒤 홈에 걸려 F 를 뒤로")]
    pos = [(150, 340), (610, 340), (150, 650), (610, 650)]
    for (u, t), (ox, oy) in zip(scenes, pos):
        f.at(ox, oy, 2.1)
        row = _frame_scene(f, u, t)
        if u == 270:
            f.label(H[0] + 3, H[1] + 2, 66, 106, "H: 윗변 5번(롤러 축)", "start")
            f.label(K[0] - 2.5, K[1] - 2, -11, 14, "K: 틀 뒤 L 빔(점선)의 구멍(캠 축)", "end")
            f.label(*stud(row[0]), 66, 50, "스터드 A(빔 1번, 3칸 핀)", "start")
        if u == 20:
            kx, ky = knob_world(row[1], row[2])
            f.label(kx, ky, 66, 104, "돌출부(3칸 핀)가 돌기에 얹힘", "start")
            ex, ey = lever_pt(E_L, row[1], True)
            f.label(ex, ey, 66, 90, "걸쇠 눈 E(빔 6번)", "start")
        if u == 75:
            a = row[1] + HOOK_A + 30
            f.label(H[0] + RF * math.cos(math.radians(a)), H[1] + RF * math.sin(math.radians(a)), 66, 104,
                    "평평한 면(두 홈 사이)", "start")
        if u == 135:
            f.label(H[0] + 12, H[1] + 2, 66, 104, "걸쇠가 다음 홈에 걸림", "start")
    y = _graph(f, 150, 740, 600)
    notes_ = [
        f"계산: 캠 한 바퀴에 F 가 뒤로 {cy['back']:.1f}°, 앞으로 {cy['fwd']:.1f}°, 모두 앞으로 {cy['adv']:.1f}°(홈 한 칸). F 가 쉬는 동안 캠 {cy['still']:.0f}°.",
        f"걸쇠: 캠 {cy['touch'][0] % 360:.0f}°(e 앞)에 들리기 시작 → 지레가 되돌아가는 동안 받침 → {cy['land'][0] % 360:.0f}° 에 평평한 면 → {cy['drop'][0] % 360:.0f}°(C 근처)에 다음 홈.",
        "층(뒤 → 앞): 틀 → F·걸쇠 → 7칸 빔 지레 → 돌기 층(3칸 핀 두 개의 긴 쪽, 캠 기둥) → 캠 → 12이 기어 손잡이.",
        "축: 롤러 축 H = 3칸 축(틀 윗변 5번·F·빔 3번), 캠 축 K = 7칸 축(틀 뒤 L 빔·틀 안쪽 빈 곳·부시 2개·캠·손잡이). 앞에서 보아 반시계로 돌려요.",
        "L 빔은 틀 뒤 왼변 7번·9번에 핀으로. 발: 틀 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀요.",
    ]
    yy = notes(f, y + 10, notes_)
    prep = [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [
        ("print", "하트 홈 캠", "1개", groove_layer()), ("print", "홈 바퀴 F", "1개", wheel_plan()), ("print", "걸쇠 G", "1개", catch_plan())]
    f.table(20, yy + 12, prep)
    out.append(f.save("218-assembly.svg", "218 걸쇠와 홈 바퀴 조립 그림"))
    return out


# ── 검사 ──
def _cg_rx(lr, beta, with_pin):
    """걸쇠 무게 중심이 눈 E 에서 오른쪽(틀 x)으로 떨어진 거리: + 면 제 무게로 갈고리가 홈 쪽으로 내려감"""
    g = catch_plan()
    m = g.area * TH * 1.24e-3 * 0.5          # 채움 50% 쯤
    c = g.centroid
    pts = [((c.x, c.y), m)]
    if with_pin:
        pts.append((KNOB_L, 0.4))            # 3칸 핀 약 0.4 g
    tot = sum(w for _, w in pts)
    cx = sum(p[0] * w for p, w in pts) / tot
    cy_ = sum(p[1] * w for p, w in pts) / tot
    cw = lever_pt(_R((cx, cy_), beta, E_L), lr, True)
    ew = lever_pt(E_L, lr, True)
    return cw[0] - ew[0]


# ═════════════ 3D: 조립 자리, 틀 구멍 방향, 겹침(solids.py) ═════════════
# x 오른쪽, y 뒤(앞 = −y), z 위(그림의 (x, y) = 3D 의 (x, z)). 레고 한 칸 = 8 mm 로:
#   L 빔 y 8~16(틀 뒤) / 틀 0~8 / F·걸쇠 −8~0 / 지레 −16~−8 / 기둥·돌기 −16.4·−17.4 ~ −24.4 / 캠 −24.4 ~ −34.2 / 손잡이 −34.2 ~ −42.2
FRAME = HOL.Frame("frame7x11", at=(0.0, 4.0, 0.0), i="+x", j="+z")
Y_LB = (STUD, 2 * STUD)
Y_FC = (-0.15 - TH, -0.15)               # F·걸쇠(두께 7.5)
Y_LEV = (-2 * STUD, -STUD)
Y_CAM_FACE = -(4 * STUD + 0.4) + STUD     # 캠 홈 면 −24.4
Y_CAM_FRONT = Y_CAM_FACE - (FLOOR + DEPTH)
Y_KNOB = (Y_CAM_FRONT - STUD, Y_CAM_FRONT)
Y_BUSH = ((-STUD, 0.0), (-2 * STUD, -STUD))
AX7_Y = (2 * STUD, 2 * STUD - 7 * STUD)   # 7칸 축 y 16 ~ −40
AX3_Y = (STUD, STUD - 3 * STUD)           # 3칸 축 y 8 ~ −16
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
RIM_Z = -4.0
FOOT_Y = (4.0 - 5 * STUD, 4.0 + STUD)
FOOT_Z = RIM_Z - 4.0
DESK = RIM_Z - STUD
SHOW_U = 270.0                            # 그림 자세(걸쇠가 홈에 걸려 F 를 앞으로 미는 중)


def show_row(u=SHOW_U):
    return _row_at(cycle()["log"], u + U0 if u < 180 else u)


def _flat(m2d_layers, yb):
    """평평한 출력 부품(뽑는 바닥 = 뒤, 위 = 앞)을 앞에서 본 그림 좌표 그대로 놓기: (x, y, z) → (x, yb − z, y)"""
    return m2d_layers.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, yb, 0.0)))


def wheel_at(phi):
    return _flat(_wheel_make().rotate((0.0, 0.0, phi)).translate((H[0], H[1], 0.0)), Y_FC[1])


def catch_at(lr, beta):
    m = _catch_make().translate((-E_L[0], -E_L[1], 0.0)).rotate((0.0, 0.0, beta)).translate((E_L[0], E_L[1], 0.0))
    return _flat(m.rotate((0.0, 0.0, lr)).translate((H[0], H[1], 0.0)), Y_FC[1])


def cam_at(u):
    """캠(뽑는 모양이 거울)을 홈 면이 뒤로 가게: (x, y, z) → (−x, Y_CAM_FRONT + z, y), 돌림 −cam_deg"""
    m = _cam_make().rotate((0.0, 0.0, -cam_deg(u)))
    return m.transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (K[0], Y_CAM_FRONT, K[1])))


def lever_holes(u):
    """지레 7칸 빔 구멍 1~7 (x, z): 1 = A, 3 = H, 6 = E"""
    A = stud(u)
    d = ((H[0] - A[0]) / LA, (H[1] - A[1]) / LA)
    return [(A[0] + 8 * k * d[0], A[1] + 8 * k * d[1]) for k in range(7)]


def inserts():
    return ([("롤러 축 H(3칸 축)", ("윗변", 5), "y")] + [(f"L 빔 핀 왼변 {n}번", ("왼변", n), "y") for n in LB_PIN_N]
            + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def solids3d(u=SHOW_U):
    import solids as SD
    row = show_row(u)
    uu, lr, beta, phi = row[0], row[1], row[2], row[3]
    out = [("틀", SD.frame(FRAME))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, 4.0, RIM_Z - T), (x, 4.0, RIM_Z + T), 2.4)))
        fb = SD.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, RIM_Z))
        for k in range(7):
            fb = fb - SD.cylinder((x, FOOT_Y[0] + STUD * k, DESK - 1), (x, FOOT_Y[0] + STUD * k, RIM_Z + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", fb))
    lb = SD.box((-3.6, Y_LB[0], 40 - 3.6), (3.6, Y_LB[1], 72 + 3.6)) + SD.box((-3.6, Y_LB[0], 72 - 3.6), (16 + 3.6, Y_LB[1], 72 + 3.6))
    for p in [(0, 40 + 8 * k) for k in range(5)] + [(8, 72), (16, 72)]:
        lb = lb - SD.cylinder((p[0], Y_LB[0] - 1, p[1]), (p[0], Y_LB[1] + 1, p[1]), 2.45)
    out.append(("L 빔", lb))
    for n in LB_PIN_N:
        z = 8.0 * (n - 1)
        out.append((f"L 빔 핀 {n}번", SD.cylinder((0, STUD - T, z), (0, STUD + T, z), 2.4)))
    hs = lever_holes(uu)
    lv = None
    for k in range(6):
        seg = SD.cylinder((hs[k][0], Y_LEV[0], hs[k][1]), (hs[k][0], Y_LEV[1], hs[k][1]), 3.6)
        lv = seg if lv is None else lv + seg
    lv = lv + SD.cylinder((hs[6][0], Y_LEV[0], hs[6][1]), (hs[6][0], Y_LEV[1], hs[6][1]), 3.6)
    for k in range(6):   # 구멍 사이를 잇는 판(어림)
        import manifold3d as mf
        lv = lv + mf.Manifold.batch_hull([SD.cylinder((hs[k][0], Y_LEV[0], hs[k][1]), (hs[k][0], Y_LEV[1], hs[k][1]), 3.6),
                                          SD.cylinder((hs[k + 1][0], Y_LEV[0], hs[k + 1][1]), (hs[k + 1][0], Y_LEV[1], hs[k + 1][1]), 3.6)])
    for (x, z) in hs:
        lv = lv - SD.cylinder((x, Y_LEV[0] - 1, z), (x, Y_LEV[1] + 1, z), 2.45)
    out.append(("7칸 빔 지레", lv))
    A, E = hs[0], hs[5]
    kx, kz = knob_world(lr, beta)
    out += [("스터드 3칸 핀", SD.cylinder((A[0], Y_LEV[1], A[1]), (A[0], Y_LEV[1] - 3 * T, A[1]), 2.4)),
            ("돌출부 3칸 핀", SD.cylinder((kx, 0.0, kz), (kx, -3 * T, kz), 2.4)),
            ("눈 E 마찰 없는 핀", SD.cylinder((E[0], -STUD - T, E[1]), (E[0], -STUD + T, E[1]), 2.4)),
            ("3칸 축 H", SD.axle((H[0], AX3_Y[0], H[1]), (H[0], AX3_Y[1], H[1]))),
            ("7칸 축 K", SD.axle((K[0], AX7_Y[0], K[1]), (K[0], AX7_Y[1], K[1])))]
    for i, (a, b) in enumerate(Y_BUSH):
        out.append((f"부시 {i + 1}", SD.tube((K[0], a, K[1]), (K[0], b, K[1]), BUSH_R)))
    out += [("12이 기어 손잡이", SD.tube((K[0], Y_KNOB[0], K[1]), (K[0], Y_KNOB[1], K[1]), 4.75)),
            ("홈 바퀴 F", wheel_at(phi)), ("걸쇠 G", catch_at(lr, beta)), ("하트 홈 캠", cam_at(uu))]
    return out


def overlaps3d(us=(SHOW_U, 20.0, 75.0, 135.0)):
    import solids as SD
    skip = {("3칸 축 H", "홈 바퀴 F"), ("7칸 축 K", "하트 홈 캠"),          # 십자 구멍에 꿴 축
            ("3칸 축 H", "7칸 빔 지레")}                                  # 지레 3번 구멍(둥근 구멍)에 헐겁게
    bad, worst, n = [], 0.0, 0
    for u in us:
        sol = solids3d(u)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in skip or (b, a) in skip:
                    continue
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f}(u {u:.0f})")
    return bad, worst, n


def check():
    bad3, worst3, n3 = overlaps3d()
    r_out = max(math.hypot(*p) for p in disc_plan().exterior.coords)
    rows3d = [
        FRAME.check_row(inserts()),
        ("틀·발·L 빔·핀·지레·축·부시·F·걸쇠·캠·손잡이끼리 겹치지 않음(입체, 네 자세 — 스터드는 홈 속, 돌출부 핀은 돌기 옆)", not bad3,
         "; ".join(bad3[:6]) if bad3 else f"짝 {n3}번 재어 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("캠 축이 틀 안쪽 빈 곳을 지남(왼변 테 안쪽 x 4, 윗변 테 안쪽 z 76)", K[0] - 2.4 - 4.0 >= 1.0 and 76.0 - (K[1] + 2.4) >= 1.0,
         f"테까지 {K[0] - 2.4 - 4.0:.1f} / {76.0 - (K[1] + 2.4):.1f} mm"),
        ("7칸 축 56 = L 빔 + 틀(빈 곳) + 부시 2 + 기둥·캠 + 손잡이", abs(AX7_Y[0] - AX7_Y[1] - 7 * STUD) < 1e-9 and Y_KNOB[0] - STUD <= AX7_Y[1] <= Y_KNOB[1] - 5,
         f"축 y {AX7_Y[0]:.0f} ~ {AX7_Y[1]:.0f}, 손잡이 y {Y_KNOB[1]:.1f} ~ {Y_KNOB[0]:.1f}"),
        ("3D 핀 길이: 스터드 끝 ~ 홈 바닥 / 돌출부 핀 끝 ~ 캠 면", (Y_LEV[1] - 3 * STUD) - (Y_CAM_FACE - DEPTH) >= 0.15 and -3 * STUD - Y_CAM_FACE >= 0.3,
         f"{(Y_LEV[1] - 3 * STUD) - (Y_CAM_FACE - DEPTH):.1f} / {-3 * STUD - Y_CAM_FACE:.1f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음, 캠 아래 끝 ~ 발 윗면", FOOT_Y[0] - 3.6 <= Y_KNOB[0] + 8 and K[1] - r_out > RIM_Z + 1,
         f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f}(손잡이 앞면 {Y_KNOB[0]:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 캠 아래 끝 z {K[1] - r_out:.1f}"),
    ]
    return rows3d + _check2d()


def _check2d():
    cy = cycle()
    log, jam, rows = cy["log"], cy["jam"], cy["rows"]
    adv2 = _row_at(log, U0 + 720)[3] - _row_at(log, U0 + 360)[3]
    # 걸쇠가 들린 동안·평평한 면 위에서 F 가 멈춤
    lu0, lu1 = cy["lift_u"]
    still_lift = max(abs(r[3] - _row_at(log, lu0)[3]) for r in rows if lu0 <= r[0] <= lu1)
    still_flat = max(abs(r[3] - cy["land"][3]) for r in rows if cy["land"][0] <= r[0] < cy["drop"][0])
    flat_tip = min(r[5] for r in rows if cy["land"][0] <= r[0] < cy["drop"][0] - 1)
    gb, ga = _hook_gaps(cy["land"])
    # 돌기가 핀을 미는 것은 들림 구간뿐
    a0, a1 = (cy["touch"][0] - 2) % 360, (lu1 + 3) % 360
    off = [r[4] for r in rows if a1 < r[0] % 360 < a0]
    # 지레·걸쇠·핀과 캠 축 부시, 걸쇠와 틀 밖
    lev_min, cat_min, knob_min, pin_lev = 9e9, 9e9, 9e9, 9e9
    kb = Point(*K).buffer(BUSH_R, 32)
    for r in rows[::2]:
        u, lr, beta = r[0], r[1], r[2]
        bm, _ = beam(7, *stud(u), lr + 90)
        lev_min = min(lev_min, bm.distance(kb))
        cat_min = min(cat_min, catch_world(lr, beta).distance(kb))
        knob_min = min(knob_min, Point(*knob_world(lr, beta)).distance(kb) - 3.1)
        pin_lev = min(pin_lev, bm.distance(Point(*knob_world(lr, beta)).buffer(3.1, 24)))   # 돌출부 핀 턱은 지레 층을 지남
    lug = lug_local()
    lug_groove = lug.distance(groove())
    lug_on = lug.difference(groove_layer().buffer(0.01)).area
    island = min(polys(groove_layer()), key=lambda p: p.distance(Point(0, 0)))
    walls = [min_wall(island), min_wall(catch_plan()), RF - DN - P.AX_LEN / 2 * math.sqrt(2)]
    rx = [_cg_rx(r[1], r[2], False) for r in rows[::3]]
    r_out = max(math.hypot(*p) for p in disc_plan().exterior.coords)
    wheel_gap = math.hypot(H[0] - K[0], H[1] - K[1]) - RF - BUSH_R
    return [
        ("한 바퀴에 홈 한 칸(45°) 앞으로 — 두 바퀴 모두", abs(cy["adv"] - 45) < 0.3 and abs(adv2 - 45) < 0.3, f"{cy['adv']:.2f}° / {adv2:.2f}°"),
        ("뒤로 조금·앞으로 많이(약 1 : 2)", 1.8 <= cy["fwd"] / cy["back"] <= 2.4, f"뒤로 {cy['back']:.1f}°, 앞으로 {cy['fwd']:.1f}° (1 : {cy['fwd'] / cy['back']:.2f})"),
        ("걸쇠가 홈 바퀴·돌기에 박히지 않음(밀어야 할 때 밀림)", not jam, f"막힘 {len(jam)}번"),
        ("걸쇠가 지레가 돌아서기 전에 홈에서 빠짐", cy["exit"] is not None and cy["exit"][0] % 360 < 359, f"F 가 멈추는 캠 각 {cy['exit'][0] % 360:.0f}°(e = 360°), 그때 지레 {cy['exit'][1]:.1f}° / 끝 47°"),
        ("돌기가 받치는 동안 F 멈춤", still_lift < 0.05, f"캠 {lu0 % 360:.0f}°~{lu1 % 360:.0f}°, F 움직임 {still_lift:.3f}°"),
        ("갈고리가 빠진 홈을 다 지난 뒤 평평한 면에 내려앉음", gb >= 3.0 and ga >= 3.0,
         f"내려앉는 캠 각 {cy['land'][0] % 360:.0f}°: 지나온 홈까지 {gb:.1f}°, 다음 홈까지 {ga:.1f}°"),
        ("평평한 면 위에서 F 멈춤·갈고리가 테 위", still_flat < 0.05 and flat_tip >= RF - 0.05, f"F 움직임 {still_flat:.3f}°, 갈고리 끝 반지름 {flat_tip:.2f} (테 {RF})"),
        ("C 근처에서 한 칸 뒤 홈에 떨어짐", 75 <= cy["drop"][0] % 360 <= 110, f"캠 {cy['drop'][0] % 360:.0f}° (C = 90°)"),
        ("걸쇠가 늘 걸려 있지 않음: 걸림·들림·평평한 면이 차례로", cy["still"] >= 60,
         f"F 가 쉬는 캠 각 {cy['still']:.0f}° / 360°"),
        ("돌기가 핀을 미는 것은 e 둘레뿐", min(off) >= 0.3, f"그 밖에서 핀~돌기 가장 가까울 때 {min(off):.2f} mm"),
        ("걸쇠가 제 무게로 홈 쪽으로 눌림(무게 중심이 눈 E 오른쪽)", min(rx) >= 1.0, f"가장 작을 때 {min(rx):.1f} mm(핀 무게 빼고)"),
        ("돌기가 홈(스터드 길)에서 비킴", lug_groove >= 1.0, f"{lug_groove:.2f} mm"),
        ("돌기가 캠 판 위에 얹힘(지지대 없이 뽑힘)", lug_on < 0.01, f"판 밖으로 나간 넓이 {lug_on:.3f} mm²"),
        ("돌기 살 두께", thin_area(lug, 2.0) < 1.0, f"2 mm 보다 얇은 곳 {thin_area(lug, 2.0):.2f} mm², 넓이 {lug.area:.0f} mm²"),
        ("살 두께: 캠 십자 구멍 둘레·걸쇠 핀 구멍·F 홈 바닥~십자 구멍", min(walls) >= 2.0, " / ".join(f"{w:.2f}" for w in walls) + " mm"),
        ("지레·걸쇠·돌출부 핀이 캠 축 부시에 닿지 않음", min(lev_min, cat_min, knob_min) >= 0.5,
         f"지레 {lev_min:.2f} / 걸쇠 {cat_min:.2f} / 돌출부 핀 {knob_min:.2f} mm"),
        ("돌출부 핀(턱 Ø6.2)이 지레 빔에 닿지 않음", pin_lev >= 0.5, f"{pin_lev:.2f} mm"),
        ("홈 바퀴가 캠 축 부시에 닿지 않음", wheel_gap >= 1.0, f"{wheel_gap:.2f} mm"),
        ("핀 길이: 스터드 끝~홈 바닥, 돌출부 핀 끝~캠 면", CAM_FACE + DEPTH - (Z3 + 2 * T) >= 0.3 and CAM_FACE - (Z2 + 2 * T) >= 0.3,
         f"{CAM_FACE + DEPTH - (Z3 + 2 * T):.1f} / {CAM_FACE - (Z2 + 2 * T):.1f} mm, 돌기와 핀이 겹치는 높이 {Z2 + 2 * T - LUG_BOT:.1f} mm"),
        ("캠이 책상에 닿지 않음", K[1] - r_out > -3.6, f"캠 아래 끝 y {K[1] - r_out:.1f} (틀 아래 끝 -3.6)"),
    ]
