# 402 거니의 쌍균형 바퀴 탈진기 — 균형 바퀴 둘이 같은 힘으로 움직이되 서로 반대로 흔들려, 갑작스러운 충격이 한 바퀴를 빠르게 하면 다른 바퀴는 늦춘다.
# 닻(289 와 같은 정지 탈진기)에 고정된 레버 B 끝에 같은 원(닻 축 중심, 반지름 40) 위의 두 토막 부채꼴이 있다:
# 안쪽에 이가 난 토막은 원 안쪽의 피니언과(같은 방향으로 돌림), 바깥에 이가 난 토막은 원 바깥의 피니언과(반대 방향으로 돌림) 맞물린다.
# 그래서 두 균형 바퀴는 늘 반대로, 같은 크기(80 : 16 = 5 배)로 흔들린다. 바퀴는 한 번 오갈 때 이 하나(20°).
# 설계표: docs/mm507-sheets/402.md (닻 각 = 위 균형 바퀴 각 / 7.2, 아래 균형 바퀴 = − 위, 탈진 바퀴는 289 의 접촉 계산)
# 여기서는 레고 진자를 닻 축에 달아 흔들개로 쓰고(머리카락 태엽 대신), 균형 바퀴 둘은 피니언과 한 몸으로 뽑은 가벼운 바퀴다.
# 틀 구멍(Studio 자료 39790): 11×15 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서 앞뒤)으로 뚫리고 짝수 번은 옆 구멍이다.
#   그래서 틀을 그림 좌표 x −8 ~ 72 에 세워(왼쪽 아래 구멍 (−8, 0)) 닻 축 = 윗변 7번, 기둥 아래 핀 = 아랫변 7번,
#   안쪽 피니언 축 = 윗변 11번(닻 축에서 32 mm), 바깥 피니언 축 = 윗변 1번(48 mm) — 32 + 8 = 48 − 8 = 40(모듈 1, 80이 · 16이).
#   고무줄 걸이 핀 = 윗변 9번. 바퀴 축 = 기둥 7번. 세운 틀은 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 발을 단다.
# 층(뒤 → 앞, 3D y): 반 부시(틀 뒤) → 틀 [0, 8] → 기둥 [−8, 0] → 탈진 바퀴·닻 [−15.8, −8] → 레버 B·피니언 → 균형 바퀴 테·진자 → 부시.
import math
from functools import lru_cache

from shapely.prepared import prep

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 402
NAME = "거니의 쌍균형 바퀴 탈진기"
RECOIL = False          # 288 은 True(잠금면이 비스듬한 곧은 면)

# ── 배치(닻 축 A 가 원점, mm) ──
D = 8 * STUD            # A ~ 바퀴 축 W 64 (기둥 15번 ~ 7번)
W = (0.0, -D)
AXY = (40.0, 112.0)     # 그림 좌표(틀 왼쪽 아래 구멍이 0,0)에서 A 자리
Z = 18                  # 이 수 → 이 간격 20°
PITCH = 360.0 / Z
R = D / math.sqrt(2)    # 이끝 반지름 45.25 (그레이엄: A 에서 그은 선이 닿는 점에서 이끝 원에 접함)
H_T = 12.0              # 이 높이
RR = R - H_T            # 이뿌리 반지름
LAND = 1.8              # 이끝 평평한 폭(각, 도) — 뾰족하면 부러지니 1 mm 남김
D_F, D_B = 3.5, 13.0    # 앞면 뿌리 뒤짐각, 등면 뿌리 뒤짐각(이끝에서)
CONC = 1.0              # 등면 오목 깊이
RHO = math.sqrt(D * D - R * R)   # A ~ 닿는 점 45.25
WP = 4.8                # 팔레트 폭(A 에서 잰 반지름 방향)
R_O, R_I = RHO + WP / 2, RHO - WP / 2
LAM = 4.0               # 충격면이 차지하는 닻 각
XU = 0.75               # 풀림이 가운데보다 먼저 시작하는 각 → 잠김 깊이 = LAM − 2·XU = 2.5°
EXT = 15.0              # 잠금면 길이(닻 각)
TILT = 34.0             # (288) 잠금면이 원호에서 기운 각
AMP = 7.0               # 진자 흔들림 ±7°
ARM_W = 6.0             # 닻 팔 폭
HUB_R = 7.0
PEND_HOLE = (0.0, -STUD)  # 진자 빔을 거는 핀 구멍(A 아래 8)
WIN = (11.0, 27.0)      # 바퀴 창 반지름
GM, ZS, ZP = 1.0, 80, 16             # 모듈, 부채꼴 온원 잇수, 피니언 잇수
RS, RPN = GM * ZS / 2, GM * ZP / 2   # 부채꼴 피치 반지름 40, 피니언 피치 반지름 8
RATIO = ZS / ZP                      # 5
BLG = 0.12                           # 이 두께 틈(한쪽)
ADD_P = 0.8                          # 피니언 이끝 높이(모듈 배) — 이끝이 뾰족하지 않게 줄임
PIN_IN = (32.0, 0.0)                 # 안쪽 피니언(닻 축 A 기준) = 윗변 11번(오른쪽 위 모서리)
PIN_OUT = (-48.0, 0.0)               # 바깥 피니언 = 윗변 1번(왼쪽 위 모서리)
TH_IN = 0.0
TH_OUT = math.degrees(math.atan2(PIN_OUT[1], PIN_OUT[0]))     # 180°
FR_X0 = -8.0                         # 그림 좌표에서 틀 왼쪽 아래 구멍 x
BAND_PIN = (56.0, 112.0)             # 고무줄 걸이 핀(그림 좌표) = 윗변 9번, 틀 뒤로 나옴
SPAN = 15.0                          # 부채꼴 반폭(도)
BAL_R = 15.0                         # 균형 바퀴 테 바깥 반지름


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(x, y):
    return math.degrees(math.atan2(y, x))


def _circ_meet(r_a, side):
    """A 중심 반지름 r_a 원과 이끝 원(W 중심 R)의 만남 점(side +1 오른쪽, −1 왼쪽)"""
    # x² + y² = r_a², x² + (y + D)² = R²  →  y = (R² − r_a² − D²) / (2D)
    y = (R * R - r_a * r_a - D * D) / (2 * D)
    x = side * math.sqrt(max(r_a * r_a - y * y, 0.0))
    return x, y


# ═════════════ 바퀴 ═════════════
@lru_cache(None)
def wheel_outline():
    """바퀴 윤곽(바퀴 중심 원점). 이 k 의 이끝 앞 모서리는 각 90° + 20°·k(바퀴가 반시계로 돌 때 앞장섬)"""
    pts = []
    for k in range(Z):
        a = 90.0 + PITCH * k
        B = pol(RR, a - D_B)
        T0 = pol(R, a - LAND)
        m = (B[0] + T0[0], B[1] + T0[1])
        ml = math.hypot(*m)
        for i in range(9):
            s = i / 8
            pts.append(((1 - s) * B[0] + s * T0[0] - CONC * s * (1 - s) * m[0] / ml,
                        (1 - s) * B[1] + s * T0[1] - CONC * s * (1 - s) * m[1] / ml))
        pts.append(pol(R, a))
        pts.append(pol(RR, a - D_F))
        a0, a1 = a - D_F, a + PITCH - D_B
        for i in range(1, 6):
            pts.append(pol(RR, a0 + (a1 - a0) * i / 6))
    return Polygon(pts).buffer(0)


def tips_local():
    return [pol(R, 90.0 + PITCH * k) for k in range(Z)] + [pol(R, 90.0 + PITCH * k - LAND) for k in range(Z)]


@lru_cache(None)
def wheel_plan():
    g = wheel_outline()
    wins = []
    for j in range(4):
        a0 = 90 * j + 14
        ring = [pol(WIN[1], a0 + (62 * i / 16)) for i in range(17)] + [pol(WIN[0], a0 + 62 - 62 * i / 16) for i in range(17)]
        wins.append(Polygon(ring).buffer(-1.5, 16).buffer(1.5, 16))
    return g.difference(unary_union(wins)).difference(P.cross_hole())


def wheel_world(phi):
    return mv(rot(wheel_outline(), phi), *W)


@lru_cache(None)
def _tooth_pieces():
    """이 하나씩(이 + 그 앞 뿌리 부채꼴) 나눈 조각들과 이끝 각 — 닻 가까이의 이만 골라 계산을 빠르게"""
    wl = wheel_outline()
    out = []
    for k in range(Z):
        a = 90.0 + PITCH * k
        a0, a1 = a - D_B - 0.5, a + PITCH - D_B - 0.5
        sector = Polygon([(0, 0)] + [pol(R + 5, a0 + (a1 - a0) * i / 8) for i in range(9)])
        piece = wl.intersection(sector).difference(Point(0, 0).buffer(RR - 1.5, 90))
        out.append((a, piece))
    return out


def wheel_near(phi, lo=5.0, hi=175.0):
    ps = []
    for a, piece in _tooth_pieces():
        aa = (a + phi) % 360.0
        if lo <= aa <= hi:
            ps.append(piece)
    return mv(rot(MultiPolygon(ps), phi, 0, 0), *W)


# ═════════════ 닻 ═════════════
def _arc(r, a0, a1, n=24):
    return [pol(r, a0 + (a1 - a0) * i / n) for i in range(n + 1)]


@lru_cache(None)
def pallet_geom():
    """(K 팔레트, H 팔레트, K 잠금면 선, H 잠금면 선, K 충격면, H 충격면) — 닻 좌표, ψ = 0"""
    xk, yk = _circ_meet(R_O, +1)
    xh, yh = _circ_meet(R_I, -1)
    th_pk, th_ph = _ang(xk, yk), _ang(xh, yh)
    th_lk = th_pk + XU                  # K 잠금 모서리
    th_lh = th_ph - XU                  # H 잠금 모서리
    LK, EK = pol(R_O, th_lk), pol(R_I, th_lk - LAM)
    LH, EH = pol(R_I, th_lh), pol(R_O, th_lh + LAM)
    if not RECOIL:
        lock_k = _arc(R_O, th_lk, th_lk + EXT)
        lock_h = _arc(R_I, th_lh, th_lh - EXT)
        k_poly = [EK] + lock_k + _arc(R_I, th_lk + EXT, th_lk - LAM)[:-1]
        h_poly = [EH] + lock_h + _arc(R_O, th_lh - EXT, th_lh + LAM)[:-1]
    else:
        # 잠금면을 곧게: 잠금 모서리에서 원호의 접선 방향보다 TILT 만큼 바깥(K)·안쪽(H)으로 기울임
        L = math.radians(EXT) * RHO
        tk = math.radians(th_lk + 90 - TILT)      # K: θ 가 커지는 방향(접선)에서 바깥(반지름 +)으로 기움
        FK = (LK[0] + L * math.cos(tk), LK[1] + L * math.sin(tk))
        th_fk = _ang(*FK)
        th_hk = math.radians(th_lh - 90 - TILT)   # H: θ 가 작아지는 방향에서 안쪽(반지름 −)으로 기움
        FH = (LH[0] + L * math.cos(th_hk), LH[1] + L * math.sin(th_hk))
        th_fh = _ang(*FH)
        lock_k = [LK, FK]
        lock_h = [LH, FH]
        # 팔레트는 기운 잠금면을 따라 폭 WP 인 띠(K 는 안쪽, H 는 바깥쪽으로 두께)
        def off(p, q, d):
            ux, uy = q[0] - p[0], q[1] - p[1]
            n = math.hypot(ux, uy)
            nx, ny = -uy / n, ux / n          # 왼쪽 법선
            return (p[0] + d * nx, p[1] + d * ny), (q[0] + d * nx, q[1] + d * ny)
        LKi, FKi = off(LK, FK, WP)            # K: L→F 왼쪽 = A 쪽(안쪽)
        LHo, FHo = off(LH, FH, WP)            # H: L→F 왼쪽 = 바깥쪽
        k_poly = [EK, LK, FK, FKi, LKi]
        h_poly = [EH, LH, FH, FHo, LHo]
        del th_fk, th_fh
    return (Polygon(k_poly).buffer(0), Polygon(h_poly).buffer(0), LineString(lock_k), LineString(lock_h),
            LineString([LK, EK]), LineString([LH, EH]))


@lru_cache(None)
def anchor_body():
    """닻(팔레트 둘 + 팔 둘 + 허브), 구멍 빼기 전"""
    pk, ph, *_ = pallet_geom()
    hub = unary_union([Point(0, 0).buffer(HUB_R, 64), Point(*PEND_HOLE).buffer(5.2, 48)]).convex_hull
    arms = []
    for p in (pk, ph):
        # 팔레트 윗부분(바퀴에서 먼 쪽)을 향해 곧게 — 이끝과 떨어지게
        c = p.centroid
        th_end = max(_ang(x, y) for x, y in p.exterior.coords) if c.x > 0 else min(_ang(x, y) for x, y in p.exterior.coords)
        th_up = th_end + (-2.0 if c.x > 0 else 2.0)
        tip = pol(RHO, th_up)
        arms.append(LineString([(0, 0), tip]).buffer(ARM_W / 2, 16))
    body = unary_union([hub, pk, ph] + arms)
    return body.buffer(1.0, 16).buffer(-1.0, 16).union(pk).union(ph)


@lru_cache(None)
def anchor_plan():
    return anchor_body().difference(P.cross_hole()).difference(P.round_hole(*PEND_HOLE))


def anchor_world(psi):
    return rot(anchor_body(), psi)


def psi_of(t):
    return AMP * math.sin(math.pi * t)


# ═════════════ 움직임 계산 ═════════════
def to_wheel(g, psi, phi):
    """닻 좌표의 모양 g 를 (진자 ψ, 바퀴 φ) 일 때 바퀴 좌표(바퀴 중심 원점, 바퀴와 함께 돎)로 옮긴다"""
    c, s = math.cos(math.radians(psi - phi)), math.sin(math.radians(psi - phi))
    cp, sp = math.cos(math.radians(-phi)), math.sin(math.radians(-phi))
    xo, yo = -(cp * W[0] - sp * W[1]), -(sp * W[0] + cp * W[1])
    return affinity.affine_transform(g, [c, -s, s, c, xo, yo])


@lru_cache(None)
def _anchor_core():
    """닻에서 바퀴에 닿을 수 있는 곳(허브 빼고)"""
    return anchor_body().difference(Point(0, 0).buffer(D - R - 1.0, 64))


def _overlap_fn():
    import shapely
    wl = Polygon(wheel_outline().exterior)
    shapely.prepare(wl)
    core = _anchor_core()

    def ov(phi, psi):
        return shapely.intersects(wl, to_wheel(core, psi, phi))
    return ov


def run_escapement(overlap, sgn, phi0, t1, dt, max_adv, back_max=12.0, scan=0.25):
    """진자 각 ψ(t) 를 시간표로 주고, 바퀴는 늘 sgn 쪽으로 돌려 한다고 보고 매 순간
    겹치면(닻이 이를 밀면) 뒤로 물러나고, 아니면 닻에 닿을 때까지 앞으로 돈다. [(t, ψ, φ)], 걸림, 헛돎"""
    phi, t, log, jam, run = phi0, 0.0, [], False, False
    while t <= t1 + 1e-9:
        psi = psi_of(t)
        if overlap(phi, psi):
            lo, hi, b = 0.0, None, 0.0
            while b < back_max:
                b += 0.05
                if not overlap(phi - sgn * b, psi):
                    hi = b
                    break
                lo = b
            if hi is None:
                jam, hi = True, 0.0
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if overlap(phi - sgn * m, psi):
                        lo = m
                    else:
                        hi = m
            phi -= sgn * hi
        else:
            lo, hi, d = 0.0, None, 0.0
            while d < max_adv:
                d = min(d + scan, max_adv)
                if overlap(phi + sgn * d, psi):
                    hi = d
                    break
                lo = d
            if hi is None:
                run, adv = True, max_adv
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if overlap(phi + sgn * m, psi):
                        hi = m
                    else:
                        lo = m
                adv = lo
            phi += sgn * adv
        log.append((round(t, 6), psi, phi))
        t += dt
    return log, jam, run


@lru_cache(None)
def simulate():
    """두 번 오가는 동안(t 0~4). 반환: 줄 목록 [(t, ψ, φ, 닿은 팔레트, 닿은 면, 닿은 점, 이끝까지 거리)], 걸림, 헛돎"""
    ov = _overlap_fn()
    phi0 = 0.0
    while ov(phi0, psi_of(0.0)):
        phi0 -= 0.5
    log, jam, run = run_escapement(ov, +1, phi0, 4.0, 0.004, PITCH)
    pk, ph, lk, lh, ik, ih = pallet_geom()
    rows = []
    for t, psi, phi in log:
        w = wheel_near(phi)
        who, face, cp, tipd = "", "", None, None
        for nm, pal, lock, imp in (("K", pk, lk, ik), ("H", ph, lh, ih)):
            pw = rot(pal, psi)
            if pw.distance(w) < 0.02:
                who = nm
                from shapely.ops import nearest_points
                cp = nearest_points(pw, w)[0]
                dl = rot(lock, psi).distance(cp)
                di = rot(imp, psi).distance(cp)
                face = "lock" if dl <= di + 1e-6 else "impulse"
                tips = [mv(rot(Point(*q), phi), *W) for q in tips_local()]
                tipd = min(cp.distance(q) for q in tips)
                break
        rows.append((t, psi, phi, who, face, cp, tipd))
    return tuple(rows), jam, run


def events():
    """두 번째 주기(t 2~4)의 드롭(툭 떨어짐)과 잠김·풀림 각"""
    rows, _, _ = simulate()
    sec = [r for r in rows if r[0] >= 2.0 - 1e-9]
    drops = []
    for i in range(1, len(sec)):
        d = sec[i][2] - sec[i - 1][2]
        if d > 0.3:
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, phi=sec[i][2], who=sec[i][3]))
    locks = []
    for i, dr in enumerate(drops):
        who = dr["who"]
        seg = [r for r in sec if r[0] >= dr["t"] and r[3] == who]
        # 잠금면에 닿아 있는 동안 → 처음 충격면으로 넘어가는 곳
        lock_rows, unlock = [], None
        for r in seg:
            if r[4] == "lock":
                lock_rows.append(r)
            elif r[4] == "impulse" and lock_rows:
                unlock = r
                break
        if not lock_rows or unlock is None:
            continue
        phis = [r[2] for r in lock_rows]
        locks.append(dict(who=who, psi_land=dr["psi"], psi_unlock=unlock[1], phi_land=dr["phi"],
                          back=dr["phi"] - min(phis), fwd=max(phis) - dr["phi"], spread=max(phis) - min(phis)))
    return drops, locks


# ═════════════ 레버 B(안·밖 톱니 부채꼴) + 피니언·균형 바퀴 ═════════════
def _wedge(th, span, r=60.0):
    return Polygon([(0, 0)] + [pol(r, th - span + 2 * span * i / 24) for i in range(25)])


@lru_cache(None)
def seg_out():
    """바깥에 이가 난 토막(왼쪽, 바깥 피니언과 맞물림) — 닻 축 A 원점"""
    g = rot(CM.involute_gear(ZS, GM, s=math.pi * GM / 2 - BLG), TH_OUT - 180.0 / ZS, 0, 0)
    return g.intersection(_wedge(TH_OUT, SPAN)).difference(Point(0, 0).buffer(RS - 1.25 * GM - 3.5, 180))


@lru_cache(None)
def seg_in():
    """안쪽에 이가 난 토막(오른쪽, 안쪽 피니언과 맞물림)"""
    hole = CM.involute_gear(ZS, GM, s=math.pi * GM / 2 + BLG, ra=RS + 1.25 * GM, rf=RS - 1.0 * GM, n_flank=16)
    hole = rot(hole, TH_IN, 0, 0)
    rim = Point(0, 0).buffer(RS + 1.25 * GM + 3.5, 180).intersection(_wedge(TH_IN, SPAN))
    return rim.difference(hole)


@lru_cache(None)
def lever_body():
    hub = unary_union([Point(0, 0).buffer(7.0, 64), Point(*PEND_HOLE).buffer(5.2, 48)]).convex_hull
    arm_i = LineString([(0, 0), (7.0, 20.0), (22.0, 32.0), pol(RS + 6.0, TH_IN + SPAN + 11.0), pol(RS + 4.8, TH_IN + SPAN - 3.0)]).buffer(3.5, 16)   # 안쪽 피니언 위로 크게 돌아감(진자 ±7° 에도 피니언에서 떨어짐)
    arm_o = LineString([(0, 0), pol(RS - 6.0, TH_OUT)]).buffer(3.5, 16)
    teeth_zone = (Point(0, 0).buffer(RS + 1.25 * GM + 0.6, 180).difference(Point(0, 0).buffer(RS - 1.25 * GM - 0.6, 180))
                  .intersection(unary_union([_wedge(TH_IN, SPAN + 1.0), _wedge(TH_OUT, SPAN + 1.0)])))   # 이 자리만 비움(팔이 고리를 건너는 곳은 남김)
    frame_ = unary_union([hub, arm_i, arm_o]).buffer(0.5, 16).buffer(-0.5, 16).difference(teeth_zone)
    return unary_union([frame_, seg_in(), seg_out()])      # 이 사이를 메우지 않게, 다듬기는 팔에만


def lever_plan():
    return lever_body().difference(P.cross_hole()).difference(P.round_hole(*PEND_HOLE))


@lru_cache(None)
def pinion_geom():
    return CM.involute_gear(ZP, GM, s=math.pi * GM / 2 - BLG, ra=RPN + ADD_P * GM)


@lru_cache(None)
def balance_rim():
    ring = Point(0, 0).buffer(BAL_R, 120).difference(Point(0, 0).buffer(BAL_R - 3.0, 120))
    spokes = unary_union([LineString([(0, 0), pol(BAL_R - 1.5, 90 + 120 * k)]).buffer(1.6, 8) for k in range(3)])
    mark = Point(*pol(BAL_R - 1.5, 90)).buffer(2.6, 24)
    return unary_union([ring, spokes, Point(0, 0).buffer(5.5, 48), mark])


def pinion_plan():
    return pinion_geom().difference(P.cross_hole())


def rim_plan():
    return balance_rim().difference(P.cross_hole())


def pinion_angle(which, psi):
    """닻 각 ψ 일 때 피니언 각: 안쪽 = 같은 쪽 RATIO 배, 바깥 = 반대쪽"""
    if which == "in":
        return TH_IN + RATIO * psi
    return TH_OUT - 180.0 + RATIO * (-psi)


def pinion_world(which, psi, g=None):
    c = PIN_IN if which == "in" else PIN_OUT
    g = pinion_geom() if g is None else g
    return mv(rot(g, pinion_angle(which, psi), 0, 0), *c)


def mesh_rows(n=57):
    """닻 각 −AMP ~ +AMP 에서 (ψ, 안쪽 겹침, 안쪽 틈, 바깥 겹침, 바깥 틈)"""
    out = []
    for i in range(n):
        psi = -AMP + 2 * AMP * i / (n - 1)
        si = so = rot(lever_body(), psi, 0, 0)
        pi, po = pinion_world("in", psi), pinion_world("out", psi)
        out.append((psi, si.intersection(pi).area, si.distance(pi), so.intersection(po).area, so.distance(po)))
    return out


def backlash(which, psi=0.0):
    """피니언을 붙잡고 부채꼴을 앞뒤로 돌려 닿을 때까지 — 놀음(부채꼴 각, 도)"""
    c = PIN_IN if which == "in" else PIN_OUT
    seg = lever_body()
    pin = pinion_world(which, psi)
    res = []
    for sg in (+1, -1):
        lo, hi = 0.0, 3.0
        for _ in range(30):
            m = (lo + hi) / 2
            if rot(seg, psi + sg * m, 0, 0).intersects(pin):
                hi = m
            else:
                lo = m
        res.append(lo)
    return res


# ═════════════ 레고·조립 ═════════════
def _pin_make():
    return CM.layers([(rim_plan(), 0, 4.0), (pinion_plan(), 4.0, 4.0 + T)])


PARTS = [
    dict(file=f"{NO}-escape-wheel.stl", label="탈진 바퀴(이 18)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-anchor.stl", label="닻 A(팔레트 둘)", count=1,
         make=lambda: CM.layers([(anchor_plan(), 0, T)]), probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), PEND_HOLE]),
    dict(file=f"{NO}-lever-b.stl", label="레버 B(안쪽·바깥 톱니 부채꼴)", count=1,
         make=lambda: CM.layers([(lever_plan(), 0, T)]), probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), PEND_HOLE]),
    dict(file=f"{NO}-balance-pinion.stl", label="균형 바퀴 + 피니언(이 14)", count=2, make=_pin_make, probe=None),
]

GUIDE = dict(
    principle=("균형 바퀴가 둘이고, 둘은 늘 서로 반대로 흔들려요. 닻에 붙은 레버 B 끝의 두 토막 부채꼴 가운데 안쪽에 이가 난 토막은 원 안쪽의 피니언을 같은 쪽으로, "
               "바깥에 이가 난 토막은 원 바깥의 피니언을 반대쪽으로 돌리기 때문이에요. 시계가 갑자기 흔들려 한 바퀴를 빠르게 하는 힘은 다른 바퀴를 늦추는 쪽으로 걸려 서로 줄어들어요. "
               "닻의 두 팔레트는 289 정지 탈진기처럼 바퀴 이를 번갈아 잡았다 놓아, 한 번 오갈 때 바퀴가 이 하나(20°)씩 나아가요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam15", 1, "가운데 기둥"), ("axle7", 1, "닻 축"), ("axle6", 2, "피니언 축 2"), ("axle4", 1, "바퀴 축"),
          ("bush", 8), ("half_bush", 3, "틀 뒤 축 멈춤"), ("pin", 4, "기둥 아래·고무줄 걸이·발 2"), ("pin3", 1, "진자 고정"),
          ("beam7", 3, "진자 1·발 2"), ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고 홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. 15칸 빔(검정)을 틀 앞에 세로로 대고 1번 구멍을 아랫변 7번에 핀(검정)으로 꽂아요.",
        "4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래 → 기둥 7번 → 탈진 바퀴 차례로 꽂아요(이끝이 반시계 쪽으로 앞서게).",
        "7칸 축(노랑)에 반 부시(노랑)를 끼워 뒤에서 틀 윗변 7번 → 기둥 15번 → 닻 A → 레버 B(십자 구멍, 안쪽 이 토막이 오른쪽) → 7칸 빔(하늘색, 1번 구멍) → 부시 차례로 꽂아요. 3칸 핀(파랑)을 7칸 빔 2번 구멍 → 레버 B → 닻의 둥근 구멍까지 꿰어 한 몸으로 묶어요.",
        "6칸 축(빨강)에 반 부시를 끼워 뒤에서 틀 윗변 11번 → 부시 2개 → 균형 바퀴(피니언이 뒤, 테가 앞; 피니언이 안쪽 이 토막과 맞물림) → 부시 차례로 꽂아요. 다른 균형 바퀴는 틀 윗변 1번에 똑같이 꽂아 바깥 이 토막과 맞물려요. 진자가 가운데일 때 두 바퀴의 빨간 표시(혹)가 위를 보게 맞춰요.",
        "윗변 9번에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 해요. 끈을 도르래에 묶어 시계 방향으로 3바퀴 감고(끈이 도르래 오른쪽에서 위로), 노랑 고무줄로 그 핀에 걸어요. 7칸 빔 7번 구멍에 50 g 추를 걸고 흔들어, 두 균형 바퀴가 늘 반대로 도는 것을 봐요.",
    ],
    ask=["진자가 오른쪽으로 갈 때 두 균형 바퀴는 각각 어느 쪽으로 도나요? 안쪽 이 토막과 바깥 이 토막의 차이로 설명해 봐요.",
         "틀을 손으로 툭 쳐 보세요. 두 바퀴가 반대로 돌기 때문에 진자 흔들림은 어떻게 될까요?"],
    note="바퀴·닻·레버 B 는 그대로 눕혀 뽑아요. 균형 바퀴는 테를 바닥에 두면 피니언이 위에 서서 지지대가 필요 없어요(같은 파일 2개).",
    common=["901"],
    simplify=["책의 시계는 균형 바퀴가 머리카락 태엽으로 흔들리지만, 여기서는 닻 축에 단 레고 진자가 흔들개예요. 균형 바퀴 둘은 레버 B 를 따라 도는 가벼운 바퀴예요.",
              "책은 두 부채꼴이 레버 한쪽 끝에 붙어 있지만, 레고 틀의 앞뒤로 뚫린 구멍에 피니언 축을 두려고 같은 원(반지름 40) 위 오른쪽(안쪽 이)과 왼쪽(바깥 이)에 나눠 달았어요.",
              f"책의 비 7.2 대신 54 : 14 = {RATIO:.2f} 로 했어요(진자 ±{AMP:.0f}° → 균형 바퀴 ±{RATIO * AMP:.0f}°). 두 바퀴의 비는 같아요.",
              "탈진 바퀴와 닻은 289 정지 탈진기와 같아요(이 18, 반 칸 10°). 책의 태엽 대신 도르래에 감은 끈을 고무줄이 당겨요."],
)


# ═════════════ 그림 ═════════════
def _stand(f):
    fr, bot, left, right, top = frame(11, 15, FR_X0, 0)
    f.lego(fr, "frame11x15", 0.35, 0.8, dash="4 2")
    hole_numbers(f, top, dy=6.2)
    hole_numbers(f, left, dx=-6.8, dy=-1.2, every=2)
    g, pts = beam(15, 40, 0, 90)
    f.lego(g, "beam15", 0.55, 0.9)
    return pts


def _scene(f, psi, phi, title):
    ax, ay = AXY
    _stand(f)
    f.path(Point(ax, ay - D).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(ax + 14.3, ay - D), (ax + 14.3, 84), BAND_PIN], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(ax + 14.3, 86), (BAND_PIN[0], BAND_PIN[1] - 2)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(*BAND_PIN)
    f.printed(mv(rot(wheel_plan(), phi), ax, ay - D), 0.9)
    f.axle(ax, ay - D, phi, key="axle4")
    f.printed(mv(rot(anchor_plan(), psi), ax, ay), 0.6, "hp2")
    f.printed(mv(rot(lever_plan(), psi, 0, 0), ax, ay), 1.0)
    for w in ("in", "out"):
        c = PIN_IN if w == "in" else PIN_OUT
        f.printed(mv(pinion_world(w, psi, pinion_plan()), ax, ay), 1.0, "hp2")
        f.printed(mv(rot(rim_plan(), pinion_angle(w, psi) - (TH_IN if w == "in" else TH_OUT - 180.0), 0, 0), ax + c[0], ay + c[1]), 0.55, "hp", sw=0.9)
        f.axle(ax + c[0], ay + c[1], pinion_angle(w, psi), key="axle6")
    g, _ = beam(7, 0, 0, -90)
    f.lego(mv(rot(g, psi), ax, ay), "beam7", 0.8, 0.9)
    bob = pol(48.0, -90 + psi, (ax, ay))
    f.line(bob[0], bob[1], bob[0], bob[1] - 10, "dim")
    f.path(box(bob[0] - 9, bob[1] - 42, bob[0] + 9, bob[1] - 10).buffer(2), "#9ca3af", "#374151", 1.0, op=0.75)
    f.text(bob[0], bob[1] - 28, "50 g", "n")
    f.axle(ax, ay, psi, key="axle6")
    f.pin(*pol(8.0, -90 + psi, (ax, ay)), "pin3")
    X, _ = f.xy(ax, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    """두 번째 주기의 진자 각(회색)과 바퀴 각(주황) 시간 그래프"""
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][2]
    phmax = max(r[2] for r in sec) - ph0
    sx = w / 2.0
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    f.raw(f'<line x1="{x0}" y1="{mid:.1f}" x2="{x0 + w}" y2="{mid:.1f}" stroke="#cbd5e1" stroke-dasharray="3 3"/>')
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    sy = (h - 16) / max(phmax + 2, PITCH + 2)
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (r[2] - ph0 + 1) * sy:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 닻(진자) 각(±{AMP:.0f}°) — 균형 바퀴는 그 {RATIO:.2f}배로 하나는 같은 쪽, 하나는 반대쪽  주황: 바퀴가 나아간 각(한 번 오갈 때 {PITCH:.0f}°)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, locks = events()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 레버 B(안·밖 톱니 부채꼴) + 균형 바퀴·피니언 2개 + 탈진 바퀴·닻(289 와 같음)", "h", "start", px=True)
    f.at(300, 205, 2.8)
    f.printed(lever_plan())
    cross_mark(f, 0, 0)
    round_mark(f, *PEND_HOLE)
    for w, c, cap in (("in", PIN_IN, "안쪽 피니언(같은 쪽으로 돎)"), ("out", PIN_OUT, "바깥 피니언(반대쪽으로 돎)")):
        f.printed(pinion_world(w, 0.0, pinion_plan()), 0.7, "hp2")
        f.path(Point(*c).buffer(RPN, 64), "none", C["blue"], 0.8, dash="2 2")
    f.path(Point(0, 0).buffer(RS, 180), "none", C["blue"], 0.8, dash="4 3")
    f.label(*pol(RS + 2.5, TH_IN + SPAN - 3), 30, 34, "안쪽에 이가 난 토막", "start", "s")
    f.label(*pol(RS - 2.5, TH_OUT - SPAN + 3), -52, -28, "바깥에 이가 난 토막", "start", "s")
    f.label(*PIN_IN, 18, -26, "안쪽 피니언 자리(윗변 11번)", "start", "s")
    f.label(*PIN_OUT, -58, 24, "바깥 피니언 자리(윗변 1번)", "start", "s")
    f.text(300, 205 + 2.8 * 40, f"파란 점선: 피치 원(부채꼴 반지름 {RS:.1f}, 피니언 {RPN:.1f}, 모듈 {GM})", "s", px=True)
    f.at(700, 150, 3.4)
    f.printed(rim_plan(), 1.0, "hp")
    f.printed(pinion_plan(), 0.8, "hp2")
    cross_mark(f, 0, 0)
    f.text(700, 150 + 3.4 * BAL_R + 20, f"균형 바퀴 + 피니언(이 {ZP}) — 2개", "s", px=True)
    f.text(700, 150 + 3.4 * BAL_R + 34, "테(앞, 두께 4) + 피니언(뒤, 7.8)", "s", px=True)
    f.at(700, 360, 1.15)
    f.printed(wheel_plan(), 0.9)
    f.printed(mv(anchor_plan(), 0, D), 1.0, "hp2")
    f.text(700, 360 - 1.15 * (R + 40), "탈진 바퀴(이 18) + 닻 A — 289 와 같음", "s", px=True)
    ib, ob = backlash("in"), backlash("out")
    notes(f, 455, [
        f"안쪽 피니언은 부채꼴 원 안쪽(닻 축에서 {RS - RPN:.1f} mm), 바깥 피니언은 원 바깥({RS + RPN:.1f} mm)에 있어요. 둘 다 같은 원 {RS:.1f} 위의 이와 맞물려요.",
        f"닻(진자)이 1° 돌면 안쪽 피니언은 같은 쪽으로, 바깥 피니언은 반대쪽으로 {RATIO:.2f}° 돌아요. 그래서 두 균형 바퀴는 늘 반대로 흔들려요.",
        f"이 놀음(부채꼴 각): 안쪽 {ib[0] + ib[1]:.2f}°, 바깥 {ob[0] + ob[1]:.2f}° — 레고 기어처럼 조금 헐겁게 했어요.",
    ], x=20)
    _chart(f, 20, 530, 840, 110)
    f.h = 680
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    lockrow = min((r for r in rows if r[0] >= 2.0 and r[3] == "H" and r[4] == "lock"), key=lambda r: abs(r[1] - AMP))
    lockrow2 = min((r for r in rows if r[0] >= 2.0 and r[3] == "K" and r[4] == "lock"), key=lambda r: abs(r[1] + AMP))
    f = Fig(880, 790)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(닻은 레버 B 뒤라 흐리게)", "h", "start", px=True)
    f.at(70, 420, 2.4)
    _scene(f, lockrow[1], lockrow[2], f"진자 오른쪽(+{AMP:.0f}°): 두 균형 바퀴가 반대로")
    hole_tag(f, 72, 112, "11번", dx=6, dy=10)
    hole_tag(f, -8, 112, "1번", dx=-9, dy=10)
    f.at(500, 420, 2.4)
    _scene(f, lockrow2[1], lockrow2[2], f"진자 왼쪽(−{AMP:.0f}°)")
    y = notes(f, 470, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → 기둥 → 탈진 바퀴·닻 A → 레버 B·피니언 둘 → 균형 바퀴 테·진자(7칸 빔).",
        f"닻 축 = 윗변 7번(= 기둥 15번), 바퀴 축 = 기둥 7번, 안쪽 피니언 축 = 윗변 11번, 바깥 피니언 축 = 윗변 1번(모두 앞뒤로 뚫린 구멍).",
        "균형 바퀴의 둥근 혹(표시)을 보면: 진자가 오른쪽으로 가면 오른쪽 바퀴는 반시계, 왼쪽 바퀴는 시계 방향으로 돌아요.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "닻 A", "1개", anchor_plan()), ("print", "레버 B", "1개", lever_plan()),
             ("print", "균형 바퀴+피니언", "2개", rim_plan()), ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")),
             ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def _check289():
    rows, jam, run = simulate()
    drops, locks = events()
    sec = [r for r in rows if r[0] >= 2.0 - 1e-9]
    per = sec[-1][2] - sec[0][2]
    lands = [d["phi"] for d in drops]
    halves = [lands[i + 1] - lands[i] for i in range(len(lands) - 1)]
    # 겹침(바퀴 × 닻) 최대
    ovmax = 0.0
    for r in sec[::5]:
        ovmax = max(ovmax, anchor_world(r[1]).intersection(wheel_near(r[2])).area)
    # 닿는 곳은 이끝만
    tipd = max((r[6] for r in sec if r[6] is not None), default=0.0)
    # 놓인 팔레트와 이 사이 가장 가까운 거리(드롭 뒤 0.03 지나서)
    pk, ph, *_ = pallet_geom()
    free = 9e9
    tdrops = [d["t"] for d in drops]
    for r in sec[::3]:
        if not r[3] or any(0 <= r[0] - td < 0.03 for td in tdrops):
            continue
        other = ph if r[3] == "K" else pk
        free = min(free, rot(other, r[1]).distance(wheel_near(r[2])))
    # 팔(팔레트 빼고)과 이
    arms = anchor_body().difference(pk.buffer(0.5)).difference(ph.buffer(0.5))
    armd = min(rot(arms, r[1]).distance(wheel_near(r[2])) for r in sec[::5])
    wl = wheel_outline()
    # 이 굵기: 이끝에서 2 mm 안쪽 반지름의 활꼴 폭
    ring = Point(0, 0).buffer(R - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(p.length / 2 for p in polys(wl.intersection(ring)) if p.length < 30)
    root_w = min(p.length / 2 for p in polys(wl.difference(Point(0, 0).buffer(RR + 0.3, 360)).intersection(Point(0, 0).buffer(RR + 0.8, 360).exterior.buffer(0.05))) if p.length < 40)
    ap = anchor_plan()
    thin = thin_area(ap)
    hole_wall = min(P.cross_hole().distance(LineString(list(Point(0, 0).buffer(RR, 360).exterior.coords))), 99)
    rows_out = [
        ("한 번 오갈 때(주기) 바퀴가 이 한 칸", abs(per - PITCH) < 0.05, f"{per:.3f}° (이 간격 {PITCH:.0f}°)"),
        ("한 번 흔들 때마다 반 칸(드롭 사이)", len(halves) >= 1 and all(abs(h - PITCH / 2) < 1.0 for h in halves), " · ".join(f"{h:.2f}°" for h in halves) + f" (반 칸 {PITCH / 2:.0f}°)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("드롭(툭 떨어지는 각)", all(0.5 < d["drop"] < 4.0 for d in drops), " · ".join(f"{d['who']} {d['drop']:.2f}°(ψ {d['psi']:+.2f}°)" for d in drops)),
        ("잠김·풀림 각(진자)", len(locks) >= 2, " · ".join(f"{l['who']} 잠김 ψ {l['psi_land']:+.2f}° → 풀림 ψ {l['psi_unlock']:+.2f}°" for l in locks)),
        ("잠김 깊이(닻 각, 팔레트 자리 mm)", all(abs(l["psi_land"] - l["psi_unlock"]) * math.pi / 180 * RHO >= 1.5 for l in locks),
         " · ".join(f"{l['who']} {abs(l['psi_land'] - l['psi_unlock']):.2f}° = {abs(l['psi_land'] - l['psi_unlock']) * math.pi / 180 * RHO:.2f} mm" for l in locks)),
        ("진자가 드롭 각을 넉넉히 넘음", all(AMP - abs(d["psi"]) >= 3.0 for d in drops), f"흔들림 ±{AMP:.0f}°, 드롭 ψ " + " · ".join(f"{d['psi']:+.2f}°" for d in drops)),
    ]
    if RECOIL:
        rows_out.append(("되튐: 잠긴 동안 바퀴가 뒤로 물러남", all(l["back"] > 1.0 for l in locks), " · ".join(f"{l['who']} 뒤로 {l['back']:.2f}°" for l in locks)))
    else:
        rows_out.append(("정지: 잠긴 동안 바퀴가 꼼짝 않음", all(l["spread"] < 0.02 for l in locks), " · ".join(f"{l['who']} 움직임 {l['spread']:.4f}°" for l in locks)))
    rows_out += [
        ("바퀴 × 닻 겹침", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("닿는 곳은 이끝(앞 모서리)", tipd < 1.0, f"닿는 점 ~ 이끝 가장 먼 거리 {tipd:.2f} mm"),
        ("놓인 팔레트 ~ 이(닿지 않음)", free >= 0.3, f"{free:.2f} mm"),
        ("닻 팔 ~ 이", armd >= 1.0, f"{armd:.2f} mm"),
        ("이 간격(이끝, 6 mm 이상)", 2 * math.pi * R / Z >= 6.0, f"{2 * math.pi * R / Z:.1f} mm"),
        ("이 굵기(이끝 2 mm 안쪽 / 뿌리)", tooth_w >= 2.0 and root_w >= 4.0, f"{tooth_w:.2f} / {root_w:.2f} mm"),
        ("살 두께: 닻(2 mm 보다 얇은 곳)", thin < 1.0, f"{thin:.2f} mm²"),
        ("살 두께: 닻 구멍 둘레", min_wall(ap) >= 2.0, f"{min_wall(ap):.2f} mm"),
        ("살 두께: 팔레트 폭", WP >= 2.0, f"{WP:.1f} mm"),
        ("살 두께: 바퀴 십자 구멍 ~ 창", min_wall(wheel_plan()) >= 2.0, f"{min_wall(wheel_plan()):.2f} mm (뿌리 원까지 {hole_wall:.1f})"),
        ("바퀴 아래 ~ 틀 아래 끝", AXY[1] - D - R - (-4.0) >= 3.0, f"{AXY[1] - D - R + 4.0:.1f} mm (책상은 발 빔 밑, 8 mm 더 아래)"),
        ("닻 허브 ~ 맨 위 이끝", (D - R) - (5.2 + STUD) >= 2.0, f"{(D - R) - (5.2 + STUD):.1f} mm"),
    ]
    return rows_out


def check():
    base = _check289()
    mr = mesh_rows()
    ov_i = max(r[1] for r in mr)
    ov_o = max(r[3] for r in mr)
    ib, ob = backlash("in"), backlash("out")
    # 방향: 닻이 +1° 돌 때 안쪽 피니언 각 변화와 바깥 피니언 각 변화
    di = pinion_angle("in", 1.0) - pinion_angle("in", 0.0)
    do = pinion_angle("out", 1.0) - pinion_angle("out", 0.0)
    lp = lever_plan()
    # 레버 B 와 피니언 축 부시·균형 바퀴 테 ~ 진자 막대
    rod = lambda psi: rot(LineString([(0, 0), (0, -48.0)]).buffer(3.6, 16), psi, 0, 0)
    rim_rod = min(min(mv(balance_rim(), *PIN_IN).distance(rod(p)), mv(balance_rim(), *PIN_OUT).distance(rod(p))) for p in (-AMP, 0, AMP))
    rim_rim = mv(Point(0, 0).buffer(BAL_R), *PIN_IN).distance(mv(Point(0, 0).buffer(BAL_R), *PIN_OUT))
    arms = lever_body().difference(seg_in().buffer(0.3)).difference(seg_out().buffer(0.3))
    lev_axle = min(rot(arms, p, 0, 0).distance(Point(*c).buffer(RPN + ADD_P * GM)) for p in (-AMP, 0, AMP) for c in (PIN_IN, PIN_OUT))
    span_need = AMP + 360.0 / ZS * 1.2
    tipw = CM.tip_thickness(ZP, GM, s=math.pi * GM / 2 - BLG, ra=RPN + ADD_P * GM)
    extra = [
        ("두 피니언 축 자리 = 부채꼴 피치 반지름 ∓ 피니언", abs(math.hypot(*PIN_IN) - (RS - RPN)) < 0.05 and abs(math.hypot(*PIN_OUT) - (RS + RPN)) < 0.05,
         f"안쪽 {math.hypot(*PIN_IN):.2f} = {RS:.1f} − {RPN:.1f}, 바깥 {math.hypot(*PIN_OUT):.2f} = {RS:.1f} + {RPN:.1f}"),
        ("안쪽 이 토막은 같은 쪽, 바깥 이 토막은 반대쪽(같은 크기)", di > 0 and do < 0 and abs(di + do) < 1e-9, f"닻 +1° → 안쪽 {di:+.3f}°, 바깥 {do:+.3f}°"),
        ("기어 겹침(진자 ±흔들림 내내)", ov_i < 1e-3 and ov_o < 1e-3, f"안쪽 {ov_i:.5f}, 바깥 {ov_o:.5f} mm²"),
        ("이 놀음(헐거움) 0.1~2°", 0.1 < sum(ib) < 2.0 and 0.1 < sum(ob) < 2.0, f"안쪽 {sum(ib):.2f}°, 바깥 {sum(ob):.2f}°"),
        ("부채꼴 폭이 흔들림을 덮음", SPAN >= span_need, f"반폭 {SPAN:.0f}° ≥ {span_need:.1f}°"),
        ("레버 팔·허브 ~ 피니언 이끝 원", lev_axle >= 0.5, f"{lev_axle:.2f} mm"),
        ("균형 바퀴 테 ~ 진자 막대, 두 테 사이", rim_rod >= 1.0 and rim_rim >= 2.0, f"{rim_rod:.2f} / {rim_rim:.1f} mm"),
        ("피니언 이끝 두께", tipw >= 0.6, f"{tipw:.2f} mm(모듈 {GM})"),
        ("살 두께: 레버 B(2 mm 보다 얇은 곳, 이 빼고)", thin_area(lever_body().difference(Point(0, 0).buffer(RS + 1.25 * GM + 0.8).difference(Point(0, 0).buffer(RS - 1.25 * GM - 0.8)).intersection(unary_union([_wedge(TH_IN, SPAN + 1.0), _wedge(TH_OUT, SPAN + 1.0)])))) < 1.0 and min_wall(lp) >= 2.0,
         f"구멍 둘레 {min_wall(lp):.2f} mm"),
        ("살 두께: 균형 바퀴(테 3, 살 3.2, 구멍 둘레)", min_wall(rim_plan()) >= 2.0, f"구멍 둘레 {min_wall(rim_plan()):.2f} mm"),
    ]
    return base + extra + rows3d()


# ═════════════ 3D(틀 좌표: x 오른쪽 = 그림 x, y 뒤, z 위 = 그림 y) — 틀 구멍 방향·겹침·축 길이·발 ═════════════
import holes as H        # noqa: E402

FT = H.THICK
FRAME = H.Frame("frame11x15", at=(FR_X0, FT / 2, 0.0), i="+x", j="+z")    # 세운 11×15 틀, 구멍 축 y, 틀 y 0 ~ 8
Y_COL = (-FT, 0.0)                     # 15칸 빔 기둥
Y_WH = (-FT - T, -FT)                  # 탈진 바퀴·닻 (−15.8 ~ −8)
Y_LEV = (Y_WH[0] - T, Y_WH[0])         # 레버 B (−23.6 ~ −15.8)
Y_PEND = (Y_LEV[0] - FT, Y_LEV[0])     # 진자 7칸 빔 (−31.6 ~ −23.6)
Y_ABUSH = (Y_PEND[0] - FT, Y_PEND[0])  # 닻 축 앞 부시
Y_HB = (FT, FT + 4.0)                  # 틀 뒤 반 부시(8 ~ 12)
AX_A = (Y_HB[1], Y_HB[1] - 7 * STUD)   # 닻 축 7칸 (12 ~ −44)
Y_PB = [(-FT, 0.0), (-2 * FT, -FT)]    # 피니언 축 부시 2개
Y_PIN = (-2 * FT - T, -2 * FT)         # 피니언(−23.8 ~ −16): 레버 B 와 7.6 겹쳐 물림
Y_RIM = (Y_PIN[0] - 4.0, Y_PIN[0])     # 균형 바퀴 테(−27.8 ~ −23.8): 레버 앞면 −23.6 과 0.2 띄움
Y_PFB = (Y_RIM[0] - FT, Y_RIM[0])      # 피니언 축 앞 부시
AX_P = (Y_HB[1], Y_HB[1] - 6 * STUD)   # 피니언 축 6칸 (12 ~ −36)
Y_WB = (FT, 2 * FT)                    # 바퀴 축 뒤 부시(틀 뒤)
Y_PUL = (0.1, 0.1 + T)                 # 901 큰 도르래(틀 안 빈 곳)
AX_W = (2 * FT, 2 * FT - 4 * STUD)     # 바퀴 축 4칸 (16 ~ −16)
PIN3_Y = (Y_PEND[0], Y_PEND[0] + 3 * FT)   # 진자 3칸 핀(진자 빔 → 레버 → 닻)
# ── 발: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로, 7칸 빔을 앞뒤로 눕힘(n119 와 같은 방법) ──
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FT / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)     # 7칸 빔 끝 구멍 y −36 ~ 12
FRAME_BOT = -4.0
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)    # 2칸 핀: 발 빔 8 + 틀 아랫변 8
FLOOR = FOOT_TOP - STUD                           # 책상(발 빔 밑면) −12


def A3():
    return (AXY[0], 0.0, AXY[1])


def pose3():
    """그림·검사에 쓰는 자세: 두 번째 주기에서 진자가 가운데(ψ ≈ 0)를 지나는 때"""
    rows, _, _ = simulate()
    r = min((r for r in rows if r[0] >= 2.0), key=lambda r: abs(r[1]))
    return r[1], r[2]


def _put(g, y_back, x0, z0, front=False):
    """그림(앞에서 본) 평면 g 를 두께 T 판으로: y_back 이 뒷면. 돌림이라 거울이 아님(그림 = 앞에서 본 모습)"""
    m = CM.layers([(g, 0, T)])
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (x0, y_back, z0)))


def wheel_at(phi=None):
    if phi is None:
        phi = pose3()[1]
    return _put(rot(wheel_plan(), phi, 0, 0), Y_WH[1], AXY[0], AXY[1] - D)


def anchor_at(psi=None):
    if psi is None:
        psi = pose3()[0]
    return _put(rot(anchor_plan(), psi, 0, 0), Y_WH[1], *AXY)


def lever_at(psi=None):
    if psi is None:
        psi = pose3()[0]
    return _put(rot(lever_plan(), psi, 0, 0), Y_LEV[1], *AXY)


def pinion_at(which, psi=None):
    """균형 바퀴 + 피니언(뽑은 그대로: 테가 바닥 z 0~4, 피니언 4~11.8) — 테가 앞(작은 y). 뽑은 모양을 앞에서 보면 좌우가 바뀌므로
    (x = −u) 그림 각의 반대로 돌린 평면으로 만든다(피니언 16이·테 살 셋은 좌우 대칭이라 모양은 같음)."""
    if psi is None:
        psi = pose3()[0]
    a = pinion_angle(which, psi)
    c = PIN_IN if which == "in" else PIN_OUT
    m = CM.layers([(rot(rim_plan(), -a, 0, 0), 0, 4.0), (rot(pinion_plan(), -a, 0, 0), 4.0, 4.0 + T)])
    return m.transform(CM.mat([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], (AXY[0] + c[0], Y_RIM[0], AXY[1] + c[1])))


def pulley_at():
    return CM.pulley("big").transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (AXY[0], Y_PUL[1], AXY[1] - D)))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("기둥 아래 핀", ("아랫변", 7), "y"), ("닻 축", ("윗변", 7), "y"), ("안쪽 피니언 축", ("윗변", 11), "y"),
            ("바깥 피니언 축", ("윗변", 1), "y"), ("고무줄 걸이 핀", ("윗변", 9), "y")] + \
           [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def _solids3():
    import solids as SD
    psi, phi = pose3()
    ax, _, az = A3()
    wx, wz = ax, az - D
    yax = lambda x, z, y0, y1, r=2.4: SD.cylinder((x, y0, z), (x, y1, z), r)
    col = SD.box((ax - 3.6, Y_COL[0], -3.6), (ax + 3.6, Y_COL[1], 112 + 3.6))
    for k in range(15):
        col = col - yax(ax, STUD * k, -FT - 1, 1, 2.45)
    sol = [("틀", SD.frame(FRAME)), ("15칸 기둥", col),
           ("기둥 아래 핀", yax(ax, 0.0, -FT, FT)), ("고무줄 걸이 핀", yax(BAND_PIN[0], BAND_PIN[1], 0.0, 2 * FT)),
           ("닻 축", SD.axle((ax, AX_A[0], az), (ax, AX_A[1], az))),
           ("닻 축 반 부시", SD.tube((ax, Y_HB[0], az), (ax, Y_HB[1], az), 3.6)),
           ("닻 축 앞 부시", SD.tube((ax, Y_ABUSH[0], az), (ax, Y_ABUSH[1], az), 3.6)),
           ("탈진 바퀴", wheel_at(phi)), ("닻 A", anchor_at(psi)), ("레버 B", lever_at(psi)),
           ("바퀴 축", SD.axle((wx, AX_W[0], wz), (wx, AX_W[1], wz))),
           ("바퀴 축 부시", SD.tube((wx, Y_WB[0], wz), (wx, Y_WB[1], wz), 3.6)), ("901 큰 도르래", pulley_at())]
    pb = SD.box((-3.6, Y_PEND[0], -48 - 3.6), (3.6, Y_PEND[1], 3.6))
    for k in range(7):
        pb = pb - SD.cylinder((0, Y_PEND[0] - 1, -STUD * k), (0, Y_PEND[1] + 1, -STUD * k), 2.45)
    th = math.radians(psi)
    R3 = [[math.cos(th), 0, -math.sin(th)], [0, 1, 0], [math.sin(th), 0, math.cos(th)]]
    sol.append(("진자 7칸 빔", pb.transform(CM.mat(R3, (ax, 0, az)))))
    pp = pol(STUD, -90 + psi, (ax, az))
    sol.append(("진자 3칸 핀", yax(pp[0], pp[1], PIN3_Y[0], PIN3_Y[1])))
    for w in ("in", "out"):
        c = PIN_IN if w == "in" else PIN_OUT
        x, z = ax + c[0], az + c[1]
        sol += [(f"{w} 피니언 축", SD.axle((x, AX_P[0], z), (x, AX_P[1], z))),
                (f"{w} 반 부시", SD.tube((x, Y_HB[0], z), (x, Y_HB[1], z), 3.6)),
                (f"{w} 부시1", SD.tube((x, Y_PB[0][0], z), (x, Y_PB[0][1], z), 3.6)),
                (f"{w} 부시2", SD.tube((x, Y_PB[1][0], z), (x, Y_PB[1][1], z), 3.6)),
                (f"{w} 균형 바퀴", pinion_at(w, psi)),
                (f"{w} 앞 부시", SD.tube((x, Y_PFB[0], z), (x, Y_PFB[1], z), 3.6))]
    for x in FOOT_X:
        sol.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            bm = bm - SD.cylinder((x, FOOT_Y[0] + STUD * k, FOOT_TOP - STUD - 1), (x, FOOT_Y[0] + STUD * k, FOOT_TOP + 1), 2.45)
        sol.append((f"발 7칸 빔 x{x:.0f}", bm))
    return sol


# 축(십자) ↔ 십자 구멍 부품, 축 ↔ 부시, 이 물림·탈진(2D 로 따로 검사)
ALLOWED3 = {("닻 축", "닻 A"), ("닻 축", "레버 B"), ("닻 축", "닻 축 반 부시"), ("닻 축", "닻 축 앞 부시"),
            ("바퀴 축", "탈진 바퀴"), ("바퀴 축", "901 큰 도르래"), ("바퀴 축", "바퀴 축 부시"),
            ("탈진 바퀴", "닻 A"), ("레버 B", "in 균형 바퀴"), ("레버 B", "out 균형 바퀴")} | \
           {(f"{w} 피니언 축", f"{w} {k}") for w in ("in", "out") for k in ("반 부시", "부시1", "부시2", "균형 바퀴", "앞 부시")}


def overlaps3():
    import solids as SD
    sol = _solids3()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in ALLOWED3 or (b, a) in ALLOWED3:
                continue
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


def _stack(name, axle, parts, rear, front):
    """축 하나: parts = [(이름, (y0, y1))] 를 뒤 → 앞 차례로. 사이가 0.3 넘게 비지 않고, 축이 맨 뒤 ~ 맨 앞 부품을 다 꿰고,
    rear·front 가 축에 끼워 고정된 멈춤(부시·반 부시·십자 구멍 부품)이라 앞뒤로 빠지지 않는지"""
    ys = sorted((min(a, b), max(a, b), n) for n, (a, b) in parts)
    gaps = [ys[k + 1][0] - ys[k][1] for k in range(len(ys) - 1)]
    lo, hi = min(axle), max(axle)
    ok = all(g <= 0.3 + 1e-9 for g in gaps) and lo <= ys[0][0] + 0.5 and hi >= ys[-1][1] - 0.5
    return (f"{name}: 차례·길이·양쪽 멈춤", ok,
            f"축 y {hi:.1f} ~ {lo:.1f}({(hi - lo) / STUD:.0f}칸), 부품 {ys[-1][1]:.1f} ~ {ys[0][0]:.1f}, 사이 틈 최대 {max(gaps):.1f} mm, "
            f"뒤 멈춤 {rear}, 앞 멈춤 {front}")


def rows3d():
    bad, worst, n = overlaps3()
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = min(Y_ABUSH[0], Y_PFB[0])           # 가장 앞 부품(축 끝 4 mm 는 뺌)
    rim_top = AXY[1] + BAL_R
    low_bob = AXY[1] - 48.0 - 42.0            # 추(걸이 10 + 몸 32) 아래 끝
    a_stack = [("반 부시", Y_HB), ("틀", (0, FT)), ("기둥", Y_COL), ("닻", (Y_WH[0], Y_WH[1])), ("레버 B", Y_LEV), ("진자 빔", Y_PEND), ("부시", Y_ABUSH)]
    p_stack = [("반 부시", Y_HB), ("틀", (0, FT)), ("부시", Y_PB[0]), ("부시", Y_PB[1]), ("피니언+테", (Y_RIM[0], Y_PIN[1])), ("부시", Y_PFB)]
    w_stack = [("부시", Y_WB), ("도르래", Y_PUL), ("기둥", Y_COL), ("탈진 바퀴", Y_WH)]
    return [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 축·핀은 앞뒤로 뚫린 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(입체, 진자 가운데 자세)", not bad,
         "; ".join(bad[:6]) if bad else f"입체 {n}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        _stack("닻 축(7칸)", AX_A, a_stack, "반 부시(틀 뒤)", "부시"),
        _stack("피니언 축 둘(6칸)", AX_P, p_stack, "반 부시(틀 뒤)", "부시"),
        _stack("바퀴 축(4칸)", AX_W, w_stack, "부시·도르래(기둥 뒤에 닿음)", "탈진 바퀴(기둥 앞에 닿음)"),
        ("균형 바퀴 테 ~ 레버 B 앞면 / 피니언 ~ 레버 겹친 두께", Y_RIM[1] < Y_LEV[0] and min(Y_LEV[1], Y_PIN[1]) - max(Y_LEV[0], Y_PIN[0]) >= 7.0,
         f"테 뒷면 {Y_RIM[1]:.1f}, 레버 앞면 {Y_LEV[0]:.1f}(틈 {Y_LEV[0] - Y_RIM[1]:.1f}), 물리는 두께 {min(Y_LEV[1], Y_PIN[1]) - max(Y_LEV[0], Y_PIN[0]):.1f} mm"),
        ("진자 3칸 핀 = 진자 빔 + 레버 + 닻", abs((PIN3_Y[1] - PIN3_Y[0]) - 3 * FT) < 1e-9 and PIN3_Y[1] <= Y_WH[1] + 0.5,
         f"y {PIN3_Y[0]:.1f} ~ {PIN3_Y[1]:.1f} (끝은 기둥 14번 구멍 안 {PIN3_Y[1] - Y_WH[1]:.1f} mm)"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= front + 4.0 and f1 >= FT + 4.0 and FOOT_X[1] - FOOT_X[0] >= 6 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 가장 앞 부품 {front:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 발 핀 2칸 {FOOT_PIN[1] - FOOT_PIN[0]:.0f} mm"),
        ("바퀴·추가 책상에 안 닿음", AXY[1] - D - R - FLOOR >= 8 and low_bob - FLOOR >= 20,
         f"탈진 바퀴 아래 끝 z {AXY[1] - D - R:.1f}, 50 g 추 아래 끝 z {low_bob:.0f}(진자 가운데), 책상 z {FLOOR:.0f}; 균형 바퀴 테 위 끝 z {rim_top:.0f}"),
    ]
