# 303 정지(데드비트) 추 탈진기 — 원문: 팔레트 E 의 안쪽 면과 D 의 바깥 면이 닻 축과 같은 중심이라 되튐이 없다.
# 289 와 다른 점(원문·판화): (1) 바퀴가 시계 방향으로 돌고, 왼쪽 팔레트 D 는 바깥 면, 오른쪽 팔레트 E 는 안쪽 면으로 이를 막는다
# (289 를 좌우 거울로 뒤집은 배치). (2) 진자가 닻에 붙어 있지 않고 따로 매달려, 닻에서 내려온 목발(C) 끝의 포크(F)가
# 진자의 핀을 끼고 함께 흔든다. 사용자 지적(설계표 「변경」)대로 진자는 닻과 같은 축에 걸되, 축에 헐겁게(둥근 구멍) 걸려
# 목발 포크를 통해서만 닻을 흔든다.
# 설계표: docs/mm507-sheets/303.md (그레이엄 배치를 거울로: 두 팔레트가 바퀴 위 ±45°, a 거리 = 이끝 반지름 × √2)
# 받침: 11×15 틀을 세우고 15칸 빔 기둥을 틀 아랫변·윗변 7번 줄에 세움. 닻 축 = 기둥 15번(틀 윗변 7번과 같은 구멍), 바퀴 축 = 기둥 7번(64 mm 아래).
#   틀 구멍(Studio 자료 39790): 11×15 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서는 앞뒤)으로 뚫리고 짝수 번은 옆 구멍이라,
#   전에 쓰던 6번 줄(아랫변 6번 기둥 핀, 윗변 6번 닻 축)과 윗변 2번(고무줄 핀)을 7번 줄·윗변 3번으로 한 칸씩 옮겼다(틀만 한 칸 옮긴 셈 — 장치 자리는 그대로).
#   289 를 좌우 거울로 뒤집은 자리(289 는 5번 줄·윗변 9번). 세운 틀이 넘어지지 않게 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아
#   7칸 빔 두 개를 앞뒤로 눕혀 발로 단다.
# 층(뒤 → 앞): 틀 → 기둥 → 바퀴·닻 → 3칸 빔(띄우개) → 목발(출력) → 9칸 빔(진자, 축에 헐겁게) → 부시.
# 계산: 진자 각은 ψ(t) = 7°·sin(πt), 바퀴 각은 매 순간 「닻에 닿을 때까지 시계 방향으로 돈 각」을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

from shapely.prepared import prep

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 303
NAME = "정지(데드비트) 추 탈진기"
RECOIL = False

# ── 배치(닻 축 a 가 원점, mm). 아래 u_ 함수는 289 쪽 모양(반시계 바퀴)으로 짓고, 쓰는 모양은 모두 좌우 거울(MX) ──
D = 8 * STUD            # A ~ 바퀴 축 W 64 (기둥 15번 ~ 7번)
W = (0.0, -D)
AXY = (48.0, 112.0)     # 그림 좌표(틀 왼쪽 아래 구멍이 0,0)에서 A 자리 = 틀 윗변 7번(앞뒤로 뚫린 홀수 번 구멍)
BAND_PIN = (16.0, 112.0)  # 고무줄 핀 = 틀 윗변 3번(앞뒤로 뚫린 구멍)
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
FORK_Y = -6 * STUD      # 포크 가운데(닻 축 아래 48 = 9칸 빔 7번 구멍)
FORK_SLOT = 5.1         # 포크 홈 폭(핀 지름 4.8)
FORK_TINE = 3.0         # 포크 갈래 굵기
CRUTCH_W = 7.0          # 목발 폭


def MX(g):
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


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
def u_wheel_outline():
    """(289 쪽) 바퀴 윤곽. 이 k 의 이끝 앞 모서리는 각 90° + 20°·k(바퀴가 반시계로 돌 때 앞장섬)"""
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


@lru_cache(None)
def wheel_outline():
    """쓰는 바퀴: 거울로 뒤집어 이끝이 시계 방향으로 앞장섬(이 k 의 앞 모서리 각 90° − 20°·k)"""
    return MX(u_wheel_outline())


def tips_local():
    return [(-x, y) for x, y in [pol(R, 90.0 + PITCH * k) for k in range(Z)] + [pol(R, 90.0 + PITCH * k - LAND) for k in range(Z)]]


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
    wl = u_wheel_outline()
    out = []
    for k in range(Z):
        a = 90.0 + PITCH * k
        a0, a1 = a - D_B - 0.5, a + PITCH - D_B - 0.5
        sector = Polygon([(0, 0)] + [pol(R + 5, a0 + (a1 - a0) * i / 8) for i in range(9)])
        piece = wl.intersection(sector).difference(Point(0, 0).buffer(RR - 1.5, 90))
        out.append((180.0 - a, MX(piece)))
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
    """(D 팔레트, E 팔레트, D 잠금면, E 잠금면, D 충격면, E 충격면) — 289 의 K·H 를 거울로. D 는 왼쪽(바깥 면), E 는 오른쪽(안쪽 면)"""
    return tuple(MX(g) for g in u_pallet_geom())


@lru_cache(None)
def u_pallet_geom():
    """(289 쪽) (K, H, K 잠금면, H 잠금면, K 충격면, H 충격면)"""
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
    """닻(팔레트 둘 + 팔 둘 + 허브), 구멍 빼기 전 — 거울"""
    return MX(u_anchor_body())


@lru_cache(None)
def u_anchor_body():
    pk, ph, *_ = u_pallet_geom()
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
        phi0 += 0.5
    log, jam, run = run_escapement(ov, -1, phi0, 4.0, 0.004, PITCH)
    pk, ph, lk, lh, ik, ih = pallet_geom()
    rows = []
    for t, psi, phi in log:
        w = wheel_near(phi)
        who, face, cp, tipd = "", "", None, None
        for nm, pal, lock, imp in (("D", pk, lk, ik), ("E", ph, lh, ih)):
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
        d = sec[i - 1][2] - sec[i][2]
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
                          back=max(phis) - dr["phi"], fwd=dr["phi"] - min(phis), spread=max(phis) - min(phis)))
    return drops, locks


# ═════════════ 목발(포크) ═════════════
@lru_cache(None)
def crutch_body():
    """목발: 닻 축(십자)과 핀 구멍으로 닻에 묶이고, 아래로 48 내려가 끝이 포크(아래가 열린 홈)"""
    hub = unary_union([Point(0, 0).buffer(HUB_R, 64), Point(*PEND_HOLE).buffer(5.2, 48)]).convex_hull
    arm = box(-CRUTCH_W / 2, FORK_Y, CRUTCH_W / 2, 0)
    head = box(-FORK_SLOT / 2 - FORK_TINE, FORK_Y - 7.0, FORK_SLOT / 2 + FORK_TINE, FORK_Y + 7.0)
    body = unary_union([hub, arm, head]).buffer(1.0, 16).buffer(-1.0, 16)
    return body


def fork_slot():
    return unary_union([Point(0, FORK_Y).buffer(FORK_SLOT / 2, 48), box(-FORK_SLOT / 2, FORK_Y - 9.0, FORK_SLOT / 2, FORK_Y)])


@lru_cache(None)
def crutch_plan():
    return crutch_body().difference(fork_slot()).difference(P.cross_hole()).difference(P.round_hole(*PEND_HOLE))


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-escape-wheel.stl", label="탈진 바퀴(이 18, 시계 방향)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-anchor.stl", label="닻(팔레트 D·E)", count=1,
         make=lambda: CM.layers([(anchor_plan(), 0, T)]), probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), PEND_HOLE]),
    dict(file=f"{NO}-crutch.stl", label="목발(끝에 포크)", count=1,
         make=lambda: CM.layers([(crutch_plan(), 0, T)]), probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), PEND_HOLE]),
]

GUIDE = dict(
    principle=("진자는 닻 축에 헐겁게 걸려 혼자 흔들려요. 닻에서 내려온 목발 끝의 포크가 진자의 핀을 끼고 있어서, 진자가 흔들리면 닻도 함께 흔들려요. "
               "바퀴는 시계 방향으로 돌고, 왼쪽 팔레트 D 는 바깥 면으로, 오른쪽 팔레트 E 는 안쪽 면으로 이를 막아요. "
               "두 면이 닻 축을 중심으로 한 원호라서 이가 얹혀 있는 동안 진자가 더 가도 바퀴는 뒤로 밀리지 않고 꼼짝하지 않아요(되튐 없음). "
               "진자가 한 번 흔들릴 때마다 바퀴는 이 반 칸(10°)씩 툭 나아가요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam15", 1, "가운데 기둥"), ("axle7", 1, "닻 축"), ("axle4", 1, "바퀴 축"),
          ("bush", 2), ("pin", 5, "기둥 아래·고무줄 걸이·포크 핀·발 2"), ("pin3", 1, "닻·띄우개·목발 묶기"), ("beam3_yellow", 1, "띄우개"),
          ("beam9", 1, "진자(축에 헐겁게)"), ("beam7", 2, "발"), ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 윗변·아랫변 구멍을 왼쪽부터 1~11번이라고 해요(홀수 번만 앞뒤로 뚫려 있어요). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. "
        "15칸 빔(검정)을 틀 앞에 세로로 대고, 빔 1번 구멍을 틀 아랫변 7번에 핀(검정)으로 꽂아요. 빔 구멍은 아래부터 1~15번이고, 빔 15번이 틀 윗변 7번과 겹쳐요.",
        "4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래 → 기둥 7번 구멍 → 탈진 바퀴 차례로 꽂아요(축 끝이 바퀴 앞면과 같은 높이). 바퀴는 이끝이 앞장서는 쪽이 시계 방향(앞에서 볼 때)이 되게 끼워요.",
        "7칸 축(노랑)을 뒤에서 틀 윗변 7번 → 기둥 15번 → 닻 → 3칸 빔(노랑, 1번 구멍) → 목발(십자 구멍) 차례로 꽂아요. 목발의 둥근 구멍, 3칸 빔 2번 구멍, 닻의 둥근 구멍을 3칸 핀(파랑)으로 한꺼번에 꿰어 셋을 묶어요(목발의 포크가 아래를 보게).",
        "9칸 빔(검정) 7번 구멍에 핀(검정)을 뒤로 반만 나오게 꽂아요. 9칸 빔 1번 구멍을 7칸 축에 끼우면서 그 핀을 목발 포크 홈에 넣고, 앞에 부시를 끼워요. 9칸 빔은 축에 헐겁게 걸려 있어서 포크만이 진자와 닻을 이어요. 9칸 빔 9번 구멍에 50 g 추를 걸어요.",
        "끈 한쪽을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로 나가게), 다른 끝을 노랑 고무줄에 묶어 틀 윗변 3번 구멍에 뒤로 꽂은 핀(검정)에 걸어요. 진자를 옆으로 조금 당겼다 놓아 바퀴가 이 반 칸씩 툭툭 나아가는 것을 봐요.",
    ],
    ask=["이가 D 나 E 에 얹혀 있을 때 진자를 손으로 조금 더 밀어 보세요. 바퀴가 뒤로 밀리나요? 289 와 288 을 떠올려 봐요.",
         "진자를 포크에서 살짝 빼면(핀을 홈 밖으로) 진자는 혼자 흔들릴 수 있어요. 진자와 닻을 따로 두면 무엇이 좋을까요?"],
    note="바퀴·닻·목발 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요(두께 7.8). 이끝은 1 mm 평평하게 남겼어요.",
    common=["901"],
    simplify=["책의 태엽통 대신, 바퀴 뒤 901 큰 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요.",
              "판화의 진자는 닻 위에 따로 매달려 있어요. 설계표의 고친 대로 진자를 닻과 같은 축에 걸었지만, 축에 헐겁게 걸어 목발 포크로만 닻을 흔들게 했어요(그래서 진자 각 = 닻 각).",
              "판화의 이는 30개, 두 팔레트 벌림은 약 83° 예요. 뽑은 이가 부러지지 않게 18개로 줄이고, 그레이엄 표준 배치(바퀴 위 ±45°)로 맞췄어요(이 반 칸 10°).",
              "진자 흔들림은 ±7° 로 책(±4°)보다 크게 잡았어요. 레고 구멍의 헐거움이 있어도 잠김이 남게 하려고요."],
)


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래 모서리.
# 층(뒤 → 앞): 바퀴 축 뒤 부시 [8, 16] → 틀·도르래 [0, 8] → 기둥(15칸 빔) [−8, 0] → 바퀴·닻 [−15.8, −8] → 3칸 빔 [−24, −16]
#   → 목발 [−31.8, −24] → 9칸 빔(진자) [−40, −32] → 앞 부시 [−48, −40]. 7칸 축은 틀 뒷면에서 앞 부시 앞면까지(56).
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y), 윗변 7번 = (48, 4, 112)
COL_X = AXY[0]                      # 기둥 줄 x 48(틀 아랫변·윗변 7번)
WZ = AXY[1] - D                     # 바퀴 축 높이 48 (기둥 7번)
Y_BB = (8.0, 16.0)                  # 바퀴 축 뒤 부시
Y_PUL = (0.1, 7.9)                  # 901 큰 도르래(틀 안 빈칸)
Y_PR = (-8.0, -8.0 - T)             # 바퀴·닻(출력, 두께 7.8)
Y_B3 = (-16.0, -24.0)               # 3칸 빔(띄우개)
Y_CR = (-24.0, -24.0 - T)           # 목발(출력)
Y_B9 = (-32.0, -40.0)               # 9칸 빔(진자, 축에 헐겁게)
Y_BF = (-40.0, -48.0)               # 앞 부시
AX4_Y = (16.0, -16.0)               # 4칸 축: 뒤 부시 ~ 바퀴 앞면(0.2 나옴)
AX7_Y = (8.0, -48.0)                # 7칸 축: 틀 뒷면 ~ 앞 부시
FOOT_N = (2, 10)                    # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)     # 7칸 빔 끝 구멍 y −36 ~ 12 (핀이 앞에서 6번째 구멍)
FOOT_Z = -4.0 - 4.0                 # 발 빔 가운데 z −8 (틀 아랫면 −4 바로 밑)
DESK = -12.0                        # 책상 = 발 빔 아랫면


def show_pose():
    """그림·겹침 검사 자세: 진자가 가운데(ψ 0)를 지날 때(두 번째 주기 시작) — (ψ, φ)"""
    rows, _, _ = simulate()
    r = min(rows, key=lambda q: abs(q[0] - 2.0))
    return r[1], r[2]


def _front(m, cx, cz, y_back):
    """평면 모양(제 x, y, 두께 z 0~)을 앞에서 보이게 세움: 제 (u, v, w) → (cx + u, y_back − w, cz + v) (돌림, 거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (cx, y_back, cz)))


def wheel_at(phi):
    return _front(CM.layers([(rot(wheel_plan(), phi, 0, 0), 0, T)]), COL_X, WZ, Y_PR[0])


def anchor_at(psi):
    return _front(CM.layers([(rot(anchor_plan(), psi, 0, 0), 0, T)]), COL_X, AXY[1], Y_PR[0])


def crutch_at(psi):
    return _front(CM.layers([(rot(crutch_plan(), psi, 0, 0), 0, T)]), COL_X, AXY[1], Y_CR[0])


def pulley_at(phi):
    return _front(CM.pulley("big").transform(CM.mat([[math.cos(math.radians(phi)), -math.sin(math.radians(phi)), 0],
                                                     [math.sin(math.radians(phi)), math.cos(math.radians(phi)), 0], [0, 0, 1]])),
                  COL_X, WZ, Y_PUL[1])


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("기둥 아래 핀", ("아랫변", 7), "y"), ("닻 축(7칸 축)", ("윗변", 7), "y"), ("고무줄 핀", ("윗변", 3), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _beam_solid(p0, p1, hole):
    """곧은 빔(끝 구멍 p0·p1, 두 점은 한 축으로만 다름), 구멍 축 hole('y'|'z')"""
    import solids as SD
    p0, p1 = [float(v) for v in p0], [float(v) for v in p1]
    k = [i for i in range(3) if abs(p0[i] - p1[i]) > 1e-9][0]
    h = "xyz".index(hole)
    lo, hi = list(p0), list(p0)
    for i in range(3):
        if i == k:
            lo[i], hi[i] = min(p0[k], p1[k]) - 3.6, max(p0[k], p1[k]) + 3.6
        elif i == h:
            lo[i], hi[i] = p0[i] - 4.0, p0[i] + 4.0
        else:
            lo[i], hi[i] = p0[i] - 3.6, p0[i] + 3.6
    m = SD.box(lo, hi)
    n = int(round(abs(p1[k] - p0[k]) / STUD)) + 1
    for j in range(n):
        c = list(p0)
        c[k] = min(p0[k], p1[k]) + STUD * j
        a, b = list(c), list(c)
        a[h], b[h] = c[h] - 5, c[h] + 5
        m = m - SD.cylinder(a, b, 2.45, 24)
    return m


def _axle_y(x, z, y0, y1, deg=0.0):
    """y 방향 십자 축(팔 4.8 × 1.8, 바깥 r 2.4 로 깎음) — 출력 부품 십자 구멍(4.9 × 1.9)에 맞춰 deg 만큼 돌림"""
    import solids as SD
    lo, hi = min(y0, y1), max(y0, y1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, hi - lo)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, hi - lo))
    cr = cr ^ SD.cylinder((0, 0, 0), (0, 0, hi - lo), 2.4, 32)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return cr.transform([[c, -s, 0, x], [0, 0, -1, hi], [s, c, 0, z]])


def solids_at(psi, phi):
    """[(이름, 입체)] — 레고는 실제 구멍 방향대로, 출력 부품은 조립 자리"""
    import solids as SD
    out = [("틀", SD.frame(FRAME)),
           ("기둥 15칸 빔", _beam_solid((COL_X, -4, 0), (COL_X, -4, 112), "y")),
           ("기둥 아래 핀", SD.cylinder((COL_X, 8, 0), (COL_X, -8, 0), 2.4)),
           ("4칸 축", _axle_y(COL_X, WZ, *AX4_Y, deg=phi)),
           ("바퀴 축 뒤 부시", SD.tube((COL_X, Y_BB[0], WZ), (COL_X, Y_BB[1], WZ), 3.6)),
           ("901 큰 도르래", pulley_at(phi)),
           ("탈진 바퀴", wheel_at(phi)),
           ("7칸 축", _axle_y(COL_X, AXY[1], *AX7_Y, deg=psi)),
           ("닻", anchor_at(psi)),
           ("목발", crutch_at(psi)),
           ("고무줄 핀", SD.cylinder((BAND_PIN[0], 0, BAND_PIN[1]), (BAND_PIN[0], 16, BAND_PIN[1]), 2.4))]
    ux, uz = math.sin(math.radians(psi)), -math.cos(math.radians(psi))   # 진자 방향(아래로, ψ 만큼 기움)
    ax, az = AXY

    def pend(n, y):
        m = _beam_solid((0, y, 0), (0, y, -(n - 1) * STUD), "y")
        c, s = math.cos(math.radians(psi)), math.sin(math.radians(psi))
        return m.transform([[c, 0, -s, ax], [0, 1, 0, 0], [s, 0, c, az]])
    fk = -FORK_Y
    out += [("3칸 빔(띄우개)", pend(3, sum(Y_B3) / 2)), ("9칸 빔(진자)", pend(9, sum(Y_B9) / 2)),
            ("3칸 핀", SD.cylinder((ax + STUD * ux, Y_PR[0], az + STUD * uz), (ax + STUD * ux, Y_CR[1] - 0.2, az + STUD * uz), 2.4)),
            ("포크 핀", SD.cylinder((ax + fk * ux, Y_B9[1], az + fk * uz), (ax + fk * ux, Y_B9[0] + STUD, az + fk * uz), 2.4)),
            ("닻 축 앞 부시", SD.tube((ax, Y_BF[0], az), (ax, Y_BF[1], az), 3.6))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
    return out


def overlaps():
    """두 자세(가운데, 진자 끝)에서 모든 짝의 겹친 부피"""
    rows, _, _ = simulate()
    poses = [show_pose(), min(((r[1], r[2]) for r in rows if r[0] >= 2.0), key=lambda q: -q[0])]
    bad, worst, n = [], 0.0, 0
    for k, (psi, phi) in enumerate(poses):
        sol = solids_at(psi, phi)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v = (sol[i][1] ^ sol[j][1]).volume()
                n += 1
                worst = max(worst, v)
                if v > 0.5:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]}(자세 {k + 1}) {v:.2f}")
    return bad, worst, n


def stand_rows():
    """틀 구멍 방향·겹침·축 길이·발 검사 줄"""
    bad, worst, n = overlaps()
    bob = sum(Y_B9) / 2                  # 진자·추 y(가장 무거운 것)
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(두 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("4칸 축 32 = 뒤 부시 + 도르래(틀 안) + 기둥 + 바퀴", abs(AX4_Y[0] - AX4_Y[1] - 4 * STUD) < 1e-9 and AX4_Y[1] <= Y_PR[1] + 0.3,
         f"축 y {AX4_Y[0]:.0f} ~ {AX4_Y[1]:.0f}, 바퀴 앞면 {Y_PR[1]:.1f}"),
        ("7칸 축 56 = 틀 + 기둥 + 닻 + 3칸 빔 + 목발 + 9칸 빔 + 앞 부시", abs(AX7_Y[0] - AX7_Y[1] - 7 * STUD) < 1e-9 and AX7_Y[1] == Y_BF[1] and AX7_Y[0] == 8.0,
         f"축 y {AX7_Y[0]:.0f} ~ {AX7_Y[1]:.0f}"),
        ("3칸 핀 24 = 닻 + 3칸 빔 + 목발", abs(Y_PR[0] - (Y_CR[1] - 0.2) - 3 * STUD) < 1e-9, f"y {Y_PR[0]:.0f} ~ {Y_CR[1] - 0.2:.0f}"),
        ("포크 핀 16 = 9칸 빔 + 목발 포크 홈", abs((Y_B9[0] + STUD) - Y_CR[0]) < 1e-9, f"핀 y {Y_B9[1]:.0f} ~ {Y_B9[0] + STUD:.0f}, 목발 {Y_CR[0]:.0f} ~ {Y_CR[1]:.1f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음(앞 끝 ~ 진자·추)", f0 <= bob and f1 >= 12.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD
         and FOOT_X[0] - 3.6 <= COL_X <= FOOT_X[1] + 3.6,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 진자·추 y {bob:.0f}), 두 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}(진자 x {COL_X:.0f})"),
    ]


# ═════════════ 그림 ═════════════
def _stand(f):
    """11×15 틀(뒤, 흐리게) + 기둥(15칸 빔)"""
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.35, 0.8, dash="4 2")
    hole_numbers(f, top, dy=6.2)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, -4.0), "beam7", 0.45, 0.9)
    g, pts = beam(15, COL_X, 0, 90)
    f.lego(g, "beam15", 0.55, 0.9)
    hole_numbers(f, pts, dx=6.8, dy=-1.2, every=2)
    return pts


def _scene(f, psi, phi, title):
    ax, ay = AXY
    _stand(f)
    # 도르래(뒤)와 끈·고무줄 — 바퀴가 시계 방향이라 끈은 왼쪽에서 위로
    f.path(Point(ax, ay - D).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(ax - 14.3, ay - D), (ax - 14.3, 84), BAND_PIN], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(ax - 14.3, 86), (BAND_PIN[0], BAND_PIN[1] - 2)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(*BAND_PIN)
    wg = mv(rot(wheel_plan(), phi), ax, ay - D)
    f.printed(wg, 0.95)
    f.axle(ax, ay - D, phi, key="axle4")
    a = mv(rot(anchor_plan(), psi), ax, ay)
    f.printed(a, 1.0, "hp2")
    f.printed(mv(rot(crutch_plan(), psi), ax, ay), 0.85, "hp")
    # 진자(9칸 빔, 앞, 축에 헐겁게), 포크 핀, 추
    g, _ = beam(9, 0, 0, -90)
    f.lego(mv(rot(g, psi), ax, ay), "beam9", 0.75, 0.9)
    fp = pol(-FORK_Y, -90 + psi, (ax, ay))
    f.pin(*fp)
    bob = pol(8 * STUD, -90 + psi, (ax, ay))
    f.line(bob[0], bob[1], bob[0], bob[1] - 8, "dim")
    f.path(box(bob[0] - 8, bob[1] - 36, bob[0] + 8, bob[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.75)
    f.text(bob[0], bob[1] - 22, "50 g", "n")
    f.axle(ax, ay, psi, key="axle7")
    f.pin(*pol(8.0, -90 + psi, (ax, ay)), "pin3")
    X, _ = f.xy(ax, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    """두 번째 주기의 진자 각(회색)과 바퀴가 시계 방향으로 나아간 각(주황)"""
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][2]
    phmax = ph0 - min(r[2] for r in sec)
    sx = w / 2.0
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    f.raw(f'<line x1="{x0}" y1="{mid:.1f}" x2="{x0 + w}" y2="{mid:.1f}" stroke="#cbd5e1" stroke-dasharray="3 3"/>')
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    sy = (h - 16) / max(phmax + 2, PITCH + 2)
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (ph0 - r[2] + 1) * sy:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 바퀴가 시계 방향으로 나아간 각(한 번 오갈 때 {PITCH:.0f}°) — 평평한 곳 = 원호에 얹혀 꼼짝 않음", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, locks = events()
    f = Fig(880, 640)
    f.text(20, 32, f"{NO} 탈진 바퀴(이 18) + 닻 + 목발 — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(170, 250, 2.6)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R, -R - 6, R, -R - 6, f"이끝 지름 {2 * R:.1f}", (0, 15))
    f.label(*pol(R, 90 - PITCH), 8, R + 14, f"이 18개(이끝이 시계 방향으로 앞섬), 이 간격 {2 * math.pi * R / Z:.1f}", "start")
    f.at(500, 190, 2.6)
    f.printed(anchor_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    round_mark(f, *PEND_HOLE)
    pk, ph, lk, lh, ik, ih = pallet_geom()
    for ln, col in ((lk, C["red"]), (lh, C["red"]), (ik, C["blue"]), (ih, C["blue"])):
        f.polyline(list(ln.coords), col, 2.2)
    ck = lk.interpolate(0.6, normalized=True)
    f.label(ck.x, ck.y, -40, 8, "D 바깥 면(원호)", "end")
    ch = lh.interpolate(0.6, normalized=True)
    f.label(ch.x, ch.y, 40, 8, "E 안쪽 면(원호)", "start")
    f.label(*ik.interpolate(0.5, normalized=True).coords[0], -44, -42, "충격면(파랑)", "end")
    f.text(0, -56, f"닻: 팔레트 폭 {WP:.1f}, 축에서 {RHO:.1f}", "s")
    f.at(760, 140, 2.6)
    f.printed(crutch_plan(), 1.0, "hp")
    cross_mark(f, 0, 0)
    round_mark(f, *PEND_HOLE)
    f.dimension(12, 0, 12, FORK_Y, f"{-FORK_Y:.0f}", (14, 0))
    f.label(FORK_SLOT / 2 + FORK_TINE, FORK_Y - 4, 14, FORK_Y - 16, f"포크 홈 {FORK_SLOT:.1f}", "start")
    f.text(0, 20, "목발", "s")
    notes(f, 470, [
        f"D 는 닻 축 중심 반지름 {R_O:.1f} 원호의 바깥 면, E 는 반지름 {R_I:.1f} 원호의 안쪽 면으로 이를 막아요(빨강).",
        f"충격면(파랑): 닻이 {LAM:.0f}° 도는 동안 이 끝이 미끄러져 바퀴가 나아가며 진자를 밀어요.",
        "목발은 닻과 같은 축(십자)과 3칸 핀으로 닻에 묶이고, 끝의 포크가 진자(9칸 빔) 7번 구멍의 핀을 껴요.",
    ], x=20)
    _chart(f, 20, 548, 840, 100)
    f.h = 690
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    lockrow = min((r for r in rows if r[0] >= 2.0 and r[3] == "E" and r[4] == "lock"), key=lambda r: abs(abs(r[1]) - AMP))
    improw = min((r for r in rows if r[0] >= 2.0 and r[3] == "D" and r[4] == "impulse"), key=lambda r: abs(abs(r[1]) - 1.0))
    f = Fig(880, 780)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래는 기둥 뒤라 점선)", "h", "start", px=True)
    f.at(50, 430, 2.4)
    _scene(f, lockrow[1], lockrow[2], f"진자 끝({lockrow[1]:+.0f}°): E 안쪽 면에 얹혀 멈춤")
    hole_tag(f, AXY[0], 112, "15번", dx=17, dy=-9)
    hole_tag(f, AXY[0], 48, "7번", dx=-24, dy=-2)
    f.at(480, 430, 2.4)
    _scene(f, improw[1], improw[2], "가운데 근처: D 충격면을 미끄러짐")
    f.label(*BAND_PIN, 30, 132, "윗변 3번 핀에 고무줄", "start")
    f.label(AXY[0] + 12, 112 - 12, 100, 124, "닻", "start")
    f.label(AXY[0], 112 + FORK_Y, 100, 76, "목발 포크 + 진자 핀", "start")
    y = notes(f, 500, [
        "층(뒤 → 앞): 틀 → 기둥(15칸 빔, 아랫변·윗변 7번 줄) → 바퀴·닻 → 3칸 빔(띄우개) → 목발 → 9칸 빔(진자, 축에 헐겁게) → 부시. 도르래는 기둥 뒤(틀 안 빈칸). 발: 아랫변 2번·10번 아래 7칸 빔.",
        f"바퀴 축 4칸 축 = 기둥 7번, 닻 축 7칸 축 = 기둥 15번(틀 윗변 7번과 같은 구멍). 두 축 사이 {D:.0f} mm.",
        "진자가 한 번 흔들릴 때 바퀴가 시계 방향으로 이 반 칸(10°)씩: 드롭 " + ", ".join(f"{d['who']} 에서 {d['drop']:.1f}°" for d in drops) + ".",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "닻", "1개", anchor_plan()), ("print", "목발", "1개", crutch_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    drops, locks = events()
    sec = [r for r in rows if r[0] >= 2.0 - 1e-9]
    per = sec[0][2] - sec[-1][2]
    lands = [d["phi"] for d in drops]
    halves = [lands[i] - lands[i + 1] for i in range(len(lands) - 1)]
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
        other = ph if r[3] == "D" else pk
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
        ("바퀴 아래 ~ 틀 아래 끝", AXY[1] - D - R - (-3.6) >= 3.0, f"{AXY[1] - D - R + 3.6:.1f} mm"),
        ("닻 허브 ~ 맨 위 이끝", (D - R) - (5.2 + STUD) >= 2.0, f"{(D - R) - (5.2 + STUD):.1f} mm"),
        ("거울 배치: 바퀴 시계 방향, D 바깥 면(왼쪽)·E 안쪽 면(오른쪽)", per > 0 and pk.centroid.x < 0 < ph.centroid.x and R_O > R_I,
         f"한 주기 시계 방향 {per:.2f}°, D 가운데 x {pk.centroid.x:+.1f}, E {ph.centroid.x:+.1f}"),
        ("포크 홈 ~ 진자 핀(지름 4.8)", 0.1 <= (FORK_SLOT - 4.8) / 2 <= 0.4, f"한쪽 틈 {(FORK_SLOT - 4.8) / 2:.2f} mm"),
        ("포크 자리 = 9칸 빔 7번 구멍", abs(-FORK_Y - 6 * STUD) < 1e-9, f"{-FORK_Y:.0f} mm"),
        ("살 두께: 목발(2 mm 보다 얇은 곳·구멍 둘레·갈래)", thin_area(crutch_plan()) < 1.0 and min_wall(crutch_plan()) >= 2.0 and FORK_TINE >= 2.0,
         f"{thin_area(crutch_plan()):.2f} mm², {min_wall(crutch_plan()):.2f} mm, 갈래 {FORK_TINE:.1f}"),
        ("진자 추 아래 ~ 책상(발 빔 아랫면)", AXY[1] - 8 * STUD - 44 - DESK >= 3.0, f"{AXY[1] - 8 * STUD - 44 - DESK:.1f} mm(추 고리+몸 44 mm 로 봄)"),
    ]
    return rows_out + stand_rows()
