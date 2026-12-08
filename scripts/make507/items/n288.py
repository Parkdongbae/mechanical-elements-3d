# 288 되튐 탈진기(시계) — 닻의 잠금면이 닻 축 A 를 중심으로 한 원호가 아니라 비스듬한 곧은 면이라서, 이가 잡힌 뒤
# 진자가 더 가면 그 면이 이를 밀어 바퀴가 조금 뒤로 돈다(되튐). 진자가 돌아오면 바퀴도 다시 앞으로 따라온다.
# 설계표: docs/mm507-sheets/288.md (289 와 같은 바퀴·같은 닻 배치, 잠금면만 원호에서 34° 기운 곧은 면 — 여기서는 25°)
# 289(정지)와 바퀴·닻 틀·충격면·진자·받침이 모두 같고 잠금면 두 개만 다르다 — 두 번호를 나란히 놓고 견줘 볼 수 있다.
# 받침: 11×15 틀을 세우고 가운데에 15칸 빔 기둥. 닻 축 = 기둥 15번(틀 윗변 6번과 같은 구멍), 바퀴 축 = 기둥 7번(64 mm 아래).
# 바퀴는 뒤의 901 큰 도르래에 감은 끈을 고무줄이 당겨 늘 반시계로 돌리려 하고, 진자는 닻 축에 단 7칸 빔 + 50 g 추.
# 계산: 진자 각은 ψ(t) = 7°·sin(πt)(한 번 오가는 데 2), 바퀴 각은 매 순간 「닻에 닿을 때까지 앞으로 돈 각」(닻이 밀면 뒤로)을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

from shapely.prepared import prep

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 288
NAME = "되튐 탈진기"
RECOIL = True           # 289 는 False(잠금면이 원호)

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
EXT = 18.0              # 잠금면 길이(닻 각) — 되튐 면은 기울어 끝이 팔 쪽으로 다가가서 289 보다 길게
TILT = 25.0             # (288) 잠금면이 원호에서 기운 각
AMP = 7.0               # 진자 흔들림 ±7°
ARM_W = 6.0             # 닻 팔 폭
HUB_R = 7.0
PEND_HOLE = (0.0, -STUD)  # 진자 빔을 거는 핀 구멍(A 아래 8)
WIN = (11.0, 27.0)      # 바퀴 창 반지름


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


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-escape-wheel.stl", label="탈진 바퀴(이 18)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-anchor.stl", label="닻(팔레트 둘)" if not RECOIL else "되튐 닻(비스듬한 잠금면)", count=1,
         make=lambda: CM.layers([(anchor_plan(), 0, T)]), probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), PEND_HOLE]),
]

GUIDE = dict(
    principle=("진자에 붙은 닻이 좌우로 흔들리면 두 팔레트가 번갈아 바퀴의 이를 잡았다 놓아요. 한 번 흔들릴 때마다 바퀴는 이 반 칸(10°)씩 툭 나아가요. "
               "잠금면이 닻 축을 중심으로 한 원호가 아니라 비스듬한 곧은 면이라서, 이가 잡힌 뒤 진자가 더 가면 그 면이 이를 밀어 바퀴가 조금 뒤로 돌아요(되튐). "
               "진자가 돌아오면 바퀴도 앞으로 따라오고, 팔레트 끝 비탈에서 이가 빠지며 툭 나아가요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam15", 1, "가운데 기둥"), ("axle6", 1, "닻 축"), ("axle4", 1, "바퀴 축"),
          ("bush", 3), ("pin", 2, "기둥 아래·고무줄 걸이"), ("pin3", 1, "진자 고정"), ("beam3_yellow", 1, "진자 띄우개"),
          ("beam7", 1, "진자"), ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍을 왼쪽부터 1~11번이라고 해요. 15칸 빔(검정)을 틀 앞 가운데에 세로로 대고, 빔 1번 구멍을 틀 아랫변 6번에 핀(검정)으로 꽂아요. 빔 구멍은 아래부터 1~15번이에요.",
        "4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래 → 기둥 7번 구멍 → 탈진 바퀴 차례로 꽂아요(축 끝이 바퀴 앞면과 같은 높이). 바퀴는 이끝이 앞장서는 쪽이 반시계(앞에서 볼 때)가 되게 끼워요.",
        "6칸 축(빨강)을 뒤에서 틀 윗변 6번 → 기둥 15번 → 닻(십자 구멍) 차례로 꽂아요. 3칸 빔(노랑)과 7칸 빔(하늘색)을 1번 구멍이 축에 오게 겹쳐 끼우고, 2번 구멍끼리를 3칸 핀(파랑)으로 닻의 둥근 구멍까지 꿰어 진자를 닻에 고정해요. 앞에 부시를 끼워요.",
        "끈 한쪽을 도르래에 묶어 앞에서 볼 때 시계 방향으로 3바퀴 감고(끈이 도르래 오른쪽에서 위로 나가게), 다른 끝을 노랑 고무줄에 묶어 틀 윗변 10번 구멍에 뒤로 꽂은 핀(검정)에 걸어요. 7칸 빔 7번 구멍에 50 g 추를 걸어요.",
        "틀을 손으로 잡고 진자를 옆으로 조금 당겼다 놓아요. 진자가 한 번 갈 때마다 바퀴가 이 반 칸씩 툭툭 나아가고, 이가 잡힌 뒤 진자가 끝까지 가는 동안 바퀴가 살짝 뒤로 돌았다가 돌아올 때 다시 앞으로 오는 것을 봐요(바퀴 이 하나에 색 펜으로 점을 찍으면 잘 보여요).",
    ],
    ask=["진자가 열 번 오가면 바퀴는 몇 도 돌까요? 이 수(18개)로 생각해 봐요.",
         "이가 잡혀 있을 때 진자를 손으로 조금 더 밀어 보세요. 바퀴가 어느 쪽으로 움직이나요? 289 정지 탈진기와 견줘 봐요."],
    note="바퀴와 닻 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요(두께 7.8). 이끝은 1 mm 평평하게 남겼어요.",
    common=["901"],
    simplify=["원문은 되튐 잠금면의 모양을 설명하지 않아요. 곧은 면으로 만들었는데, 설계표(34°)보다 덜 기운 25° 로 했어요. 진자를 더 크게(±7°) 흔들어서 34° 면 그대로면 되튐이 너무 커져 다른 이에 걸려요.",
              "책의 태엽통 대신, 바퀴 뒤 901 큰 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요. 고무줄이 다 줄면 진자를 손가락으로 들어 이에서 떼고 바퀴를 거꾸로 돌려 끈을 다시 감아요.",
              "판화의 닻은 가로 띠에 짧은 다리지만, 289 와 같은 두 팔 닻으로 만들었어요(진자가 닻 축에서 곧게 내려가게, 두 번호를 견줄 수 있게).",
              "책 그림은 이가 30개예요. 뽑은 이가 부러지지 않게 18개로 줄이고 이를 굵게 했어요(이 간격 15.8 mm). 그만큼 한 번에 나아가는 각이 커요(반 칸 10°).",
              "진자 흔들림은 ±7° 로 책(±4°)보다 크게 잡았어요. 레고 구멍의 헐거움이 있어도 잠김이 남게 하려고요. 그만큼 되튐도 책(1.6~1.9°)보다 커요."],
)


# ═════════════ 그림 ═════════════
def _stand(f):
    """11×15 틀(뒤, 흐리게) + 기둥(15칸 빔)"""
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.35, 0.8, dash="4 2")
    hole_numbers(f, top, dy=6.2)
    g, pts = beam(15, 40, 0, 90)
    f.lego(g, "beam15", 0.55, 0.9)
    hole_numbers(f, pts, dx=-6.8, dy=-1.2, every=2)
    return pts


def _scene(f, psi, phi, title):
    ax, ay = AXY
    _stand(f)
    # 도르래(뒤)와 끈·고무줄
    f.path(Point(ax, ay - D).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(ax + 14.3, ay - D), (ax + 14.3, 84), (72, 112)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(ax + 14.3, 86), (72, 110)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(72, 112)
    wg = mv(rot(wheel_plan(), phi), ax, ay - D)
    f.printed(wg, 0.95)
    f.axle(ax, ay - D, phi, key="axle4")
    a = mv(rot(anchor_plan(), psi), ax, ay)
    f.printed(a, 1.0, "hp2")
    # 진자(3칸 빔 + 7칸 빔, 앞), 추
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
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 바퀴가 나아간 각(한 번 오갈 때 {PITCH:.0f}°)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, locks = events()
    f = Fig(860, 640)
    f.text(20, 32, f"{NO} 탈진 바퀴(이 18) + 닻 — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(200, 250, 2.9)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R, -R - 6, R, -R - 6, f"이끝 지름 {2 * R:.1f}", (0, 15))
    f.label(*pol(R, 90 + PITCH), -10, R + 14, f"이 18개, 이 높이 {H_T:.0f}, 이 간격 {2 * math.pi * R / Z:.1f}", "start")
    f.at(560, 190, 2.9)
    f.printed(anchor_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    round_mark(f, *PEND_HOLE)
    pk, ph, lk, lh, ik, ih = pallet_geom()
    f.polyline(list(lk.coords), C["red"], 2.2)
    f.polyline(list(lh.coords), C["red"], 2.2)
    f.polyline(list(ik.coords), C["blue"], 2.2)
    f.polyline(list(ih.coords), C["blue"], 2.2)
    ck = lk.interpolate(0.6, normalized=True)
    f.label(ck.x, ck.y, 46, 6, "K 잠금면" + ("(원호)" if not RECOIL else "(비스듬)"), "start")
    ch = lh.interpolate(0.6, normalized=True)
    f.label(ch.x, ch.y, -46, 6, "H 잠금면" + ("(원호)" if not RECOIL else "(비스듬)"), "end")
    f.label(*ik.interpolate(0.5, normalized=True).coords[0], 48, -40, "충격면(파랑)", "start")
    f.label(*PEND_HOLE, 22, 22, "진자 거는 핀 구멍", "start")
    f.text(0, -52, f"닻: 팔레트 폭 {WP:.1f}, A 에서 {RHO:.1f}", "s")
    notes(f, 470, [
        f"잠금면(빨강): {'닻 축 A 를 중심으로 한 원호(K 바깥 반지름 ' + format(R_O, '.1f') + ', H 안쪽 반지름 ' + format(R_I, '.1f') + ')' if not RECOIL else '원호에서 ' + format(TILT, '.0f') + '° 기운 곧은 면 — 진자가 더 가면 이를 뒤로 민다'}.",
        f"충격면(파랑): 닻이 {LAM:.0f}° 도는 동안 이 끝이 {WP:.1f} mm 미끄러져 바퀴가 나아가며 진자를 민다.",
    ], x=20)
    _chart(f, 20, 530, 820, 110)
    f.h = 680
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    lockrow = min((r for r in rows if r[0] >= 2.0 and r[3] == "H" and r[4] == "lock"), key=lambda r: abs(r[1] - AMP))
    improw = min((r for r in rows if r[0] >= 2.0 and r[3] == "K" and r[4] == "impulse"), key=lambda r: abs(r[1] - 1.0))
    f = Fig(880, 760)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래는 기둥 뒤라 점선)", "h", "start", px=True)
    f.at(50, 430, 2.4)
    _scene(f, lockrow[1], lockrow[2], f"진자 끝(+{AMP:.0f}°): H 에 잠김")
    hole_tag(f, 40, 112, "15번", dx=10, dy=6)
    hole_tag(f, 40, 48, "7번", dx=-9, dy=-7)
    f.at(480, 430, 2.4)
    _scene(f, improw[1], improw[2], "가운데 근처: K 충격면을 미끄러짐")
    f.label(72, 112, 100, 128, "핀에 고무줄", "start")
    f.label(56, 60, 100, 70, "끈(도르래에 감음)", "start")
    f.label(40, 80, 100, 96, "닻", "start")
    y = notes(f, 500, [
        "층(뒤 → 앞): 틀 → 기둥(15칸 빔) → 바퀴·닻 → 3칸 빔(띄우개) → 7칸 빔(진자). 도르래는 기둥 뒤(틀 안 빈칸), 그 뒤에 부시.",
        f"바퀴 축 4칸 축 = 기둥 7번, 닻 축 6칸 축 = 기둥 15번(틀 윗변 6번과 같은 구멍). 두 축 사이 {D:.0f} mm.",
        f"진자가 한 번 갈 때 바퀴가 이 반 칸(10°)씩: 드롭 각 {', '.join(format(d['drop'], '.1f') for d in drops)}°.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "닻", "1개", anchor_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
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
        ("바퀴 아래 ~ 책상(틀 아래 끝)", AXY[1] - D - R - (-3.6) >= 3.0, f"{AXY[1] - D - R + 3.6:.1f} mm"),
        ("닻 허브 ~ 맨 위 이끝", (D - R) - (5.2 + STUD) >= 2.0, f"{(D - R) - (5.2 + STUD):.1f} mm"),
    ]
    return rows_out
