# 290 또 다른 추 탈진기 — 진자에 큰 고리 틀이 달려 있고, 탈진 바퀴는 고리 한가운데에 고정된 축으로 돈다.
# 고리 안쪽 오른쪽 팔레트 A 는 위에서 내려오는 이를 윗면으로, 왼쪽 팔레트 B 는 아래에서 올라오는 이를 아랫면으로 막는다.
# 진자가 오른쪽으로 가면 고리가 오른쪽으로 밀려 A 가 빠지고 B 가 이 사이로 들어간다 → 바퀴가 반 칸쯤 툭 돌아 다음 이가 B 에 걸린다.
# 이가 7개(홀수)라 마주 보는 두 팔레트가 반 칸 어긋나 번갈아 문다. 진자가 한 번 오갈 때 바퀴는 이 하나(51.4°)씩 시계 방향으로 간다.
# 설계표: docs/mm507-sheets/290.md (갈고리 이 7, 고리 안 반지름 > 이끝, 매단 곳 C 는 바퀴 축 위, C–D ≈ 이끝 반지름의 3배)
# 받침: 11×15 틀을 세우고 오른변에 15칸 빔 기둥을 핀 2개로 달아 위로 내민다. 매단 곳 C = 기둥 15번(틀 위 56 mm), 바퀴 축 = 기둥 6번(= 틀 오른변 13번).
# 고리 틀(출력)은 5칸 빔(레고)에 핀 2개로 달려 C 에 매달리고, 고리 아래 귀에 50 g 추를 건다(고리 틀 + 빔 + 추가 진자).
# 계산: 진자 각은 ψ(t) = 5.5°·sin(πt), 바퀴 각은 매 순간 「팔레트에 닿을 때까지 시계 방향으로 돈 각」(팔레트가 밀면 뒤로)을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

import shapely

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 290
NAME = "또 다른 추 탈진기"

CD = 9 * STUD           # 매단 곳 C ~ 바퀴 축 D 72
DW = (0.0, -CD)         # C 원점에서 바퀴 중심
CXY = (80.0, 168.0)     # 그림 좌표(틀 왼쪽 아래 구멍이 0,0)에서 C 자리
Z = 7
PITCH = 360.0 / Z       # 51.43°
R = 24.0                # 이끝 반지름
RR = 13.75              # 이뿌리 반지름
LAND = 2.0              # 이끝 평평한 폭(도)
B_OFF, F_OFF, BULGE = 34.0, 6.0, 5.0   # 등면 뿌리 뒤짐각, 앞면 뿌리 뒤짐각, 등면 볼록
RING_I, RING_O = 34.0, 39.5            # 고리 안·바깥 반지름(D 중심)
XT, HT, SL = 22.15, 2.3, 1.6           # 팔레트 끝 x, 반두께, 끝 비탈
TOP_HOLES = (40.0, 48.0)               # 고리 위 귀: 5칸 빔을 거는 핀 구멍(D 에서 위로)
BOB_HOLE = -44.0                       # 고리 아래 귀: 추를 거는 구멍(D 에서 아래로)
AMP = 5.5


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


# ═════════════ 바퀴 ═════════════
@lru_cache(None)
def wheel_outline():
    """갈고리 이 7개(이끝이 시계 방향으로 앞섬). 이 k 의 앞 이끝 각 90° − 51.43°·k"""
    pts = []
    for k in range(Z):
        th = 90.0 - PITCH * k
        Bk = pol(RR, th + B_OFF)
        T0 = pol(R, th + LAND)
        m = (Bk[0] + T0[0], Bk[1] + T0[1])
        ml = math.hypot(*m)
        for i in range(13):
            s = i / 12
            pts.append(((1 - s) * Bk[0] + s * T0[0] + BULGE * s * (1 - s) * m[0] / ml,
                        (1 - s) * Bk[1] + s * T0[1] + BULGE * s * (1 - s) * m[1] / ml))
        pts.append(pol(R, th))
        pts.append(pol(RR, th + F_OFF))
        a0, a1 = th + F_OFF, th - PITCH + B_OFF
        for i in range(1, 6):
            pts.append(pol(RR, a0 + (a1 - a0) * i / 6))
    return Polygon(pts).buffer(0)


def tips_local():
    return [pol(R, 90.0 - PITCH * k) for k in range(Z)] + [pol(R, 90.0 - PITCH * k + LAND) for k in range(Z)]


@lru_cache(None)
def wheel_plan():
    return wheel_outline().difference(P.cross_hole())


# ═════════════ 고리 틀(진자) ═════════════
@lru_cache(None)
def pallet_geom():
    """(A, B, A 잠금면, B 잠금면, A 비탈, B 비탈) — 바퀴 중심 D 원점, ψ = 0"""
    xo = RING_I + 1.5
    a_poly = [(xo, -HT), (XT, -HT), (XT, HT - SL), (XT + SL, HT), (xo, HT)]
    A = Polygon(a_poly)
    Bp = rot(A, 180, 0, 0)
    la = LineString([(XT + SL, HT), (RING_I, HT)])
    sa = LineString([(XT, HT - SL), (XT + SL, HT)])
    return A, Bp, la, rot(la, 180, 0, 0), sa, rot(sa, 180, 0, 0)


@lru_cache(None)
def ring_body():
    """고리 + 위 귀(핀 구멍 둘) + 아래 귀(추 구멍) + 팔레트 A·B — D 원점"""
    A, B, *_ = pallet_geom()
    ring = Point(0, 0).buffer(RING_O, 180).difference(Point(0, 0).buffer(RING_I, 180))
    top = LineString([(0, TOP_HOLES[0]), (0, TOP_HOLES[1])]).buffer(5.6, 32)
    bot = Point(0, BOB_HOLE).buffer(5.6, 32)
    body = unary_union([ring, top, bot, A, B]).buffer(1.0, 16).buffer(-1.0, 16)
    return unary_union([body, A, B])


@lru_cache(None)
def ring_plan():
    holes = unary_union([P.round_hole(0, y) for y in TOP_HOLES] + [P.round_hole(0, BOB_HOLE)])
    return ring_body().difference(holes)


def psi_of(t):
    return AMP * math.sin(math.pi * t)


# ═════════════ 움직임 계산 ═════════════
def to_wheel(g, psi, phi):
    """D 원점 고리 좌표의 모양 g 를 (진자 ψ — C 둘레, 바퀴 φ) 일 때 바퀴 좌표로"""
    # 세계(C 원점) = Rot(ψ)·(g + DW);  바퀴 좌표 = Rot(−φ)·(세계 − DW)
    c, s = math.cos(math.radians(psi - phi)), math.sin(math.radians(psi - phi))
    gx, gy = DW
    # Rot(ψ)·DW − DW
    cps, sps = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    tx, ty = cps * gx - sps * gy - gx, sps * gx + cps * gy - gy
    cp, sp = math.cos(math.radians(-phi)), math.sin(math.radians(-phi))
    xo, yo = cp * tx - sp * ty, sp * tx + cp * ty
    return affinity.affine_transform(g, [c, -s, s, c, xo, yo])


def ring_world(psi):
    """C 원점 세계 좌표의 고리 틀"""
    return rot(mv(ring_body(), *DW), psi, 0, 0)


def _overlap_fn():
    wl = Polygon(wheel_outline().exterior)
    shapely.prepare(wl)
    core = ring_body().intersection(Point(0, 0).buffer(RING_O + 0.5, 180))

    def ov(phi, psi):
        return shapely.intersects(wl, to_wheel(core, psi, phi))
    return ov


def run_escapement(overlap, sgn, phi0, t1, dt, max_adv, back_max=12.0, scan=0.25):
    """진자 각 ψ(t) 를 시간표로 주고, 바퀴는 늘 sgn 쪽으로 돌려 한다고 보고 매 순간
    겹치면(닻이 핀을 밀면) 뒤로 물러나고, 아니면 닻에 닿을 때까지 앞으로 돈다. [(t, ψ, φ)], 걸림, 헛돎"""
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
    """t 0~4.6. [(t, ψ, φ, 닿은 팔레트, 닿은 면, 닿은 점(바퀴 좌표), 이끝까지 거리)], 걸림, 헛돎. φ 는 시계 방향이 −"""
    ov = _overlap_fn()
    phi0 = 0.0
    while ov(phi0, psi_of(0.0)):
        phi0 += 0.5
    log, jam, run = run_escapement(ov, -1, phi0, 4.6, 0.004, PITCH)
    A, B, la, lb, sa, sb = pallet_geom()
    from shapely.ops import nearest_points
    wl = wheel_outline()
    tips = [Point(*q) for q in tips_local()]
    rows = []
    for t, psi, phi in log:
        who, face, cp, tipd = "", "", None, None
        for nm, pal, lock, slope in (("A", A, la, sa), ("B", B, lb, sb)):
            pw = to_wheel(pal, psi, phi)
            if pw.distance(wl) < 0.02:
                who = nm
                cp = nearest_points(pw, wl)[1]
                face = "lock" if to_wheel(lock, psi, phi).distance(cp) <= to_wheel(slope, psi, phi).distance(cp) + 1e-6 else "impulse"
                tipd = min(cp.distance(q) for q in tips)
                break
        rows.append((t, psi, phi, who, face, cp, tipd))
    return tuple(rows), jam, run


def events():
    """두 번째 주기의 드롭과, 드롭 뒤 잠김(잠금면)·풀림(비탈로 넘어감), 잠긴 동안 바퀴가 앞뒤로 움직인 폭"""
    rows, _, _ = simulate()
    sec = [r for r in rows if r[0] >= 2.0 - 1e-9]
    drops = []
    for i in range(1, len(sec)):
        if sec[i][0] > 4.0 + 1e-9:
            break
        d = sec[i - 1][2] - sec[i][2]
        if d > 1.5:
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, phi=sec[i][2], who=sec[i][3]))
    locks = []
    for dr in drops:
        seg = [r for r in sec if r[0] >= dr["t"] and r[3] == dr["who"]]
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
        locks.append(dict(who=dr["who"], psi_land=dr["psi"], psi_unlock=unlock[1], phi_land=dr["phi"],
                          back=max(phis) - dr["phi"], spread=max(phis) - min(phis)))
    return drops, locks


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-hook-wheel.stl", label="갈고리 이 바퀴(이 7)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-ring-frame.stl", label="고리 틀(팔레트 A·B)", count=1, make=lambda: CM.layers([(ring_plan(), 0, T)]),
         probe=[(0, TOP_HOLES[0]), (0, TOP_HOLES[1]), (0, BOB_HOLE)]),
]

GUIDE = dict(
    principle=("진자에 달린 큰 고리 틀 한가운데에서 바퀴가 돌아요. 진자가 오른쪽으로 가면 고리가 오른쪽으로 밀려 오른쪽 팔레트 A 가 이에서 빠지고, "
               "왼쪽 팔레트 B 가 이 사이로 들어가요. 그래서 A 에 걸려 있던 이가 풀려 바퀴가 툭 돌고 다음 이가 B 에 걸려요. 진자가 왼쪽으로 가면 반대로요. "
               "이가 7개(홀수)라 마주 보는 두 팔레트가 반 칸 어긋나 번갈아 물고, 진자가 한 번 오갈 때 바퀴는 이 하나(51.4°)씩 나아가요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam15", 1, "기둥(오른변, 위로 내밈)"), ("beam5", 1, "고리 틀을 매다는 빔"),
          ("pin", 5, "기둥 2·고리 틀 2·고무줄 걸이 1"), ("axle4", 1, "매단 곳 C 축"), ("axle5", 1, "바퀴 축"), ("bush", 4),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 오른변 구멍은 아래부터 1~15번이에요. 15칸 빔(검정)을 오른변 앞에 세로로 대고, 빔 1번·2번 구멍을 오른변 8번·9번에 핀(검정)으로 꽂아요. 빔이 틀 위로 7칸 솟아요(빔 15번이 매단 곳 C).",
        "5칸 축(연회색)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 뒤) → 틀 오른변 13번 → 기둥 6번 → 갈고리 이 바퀴 차례로 꽂아요. 바퀴는 이끝이 시계 방향으로 앞서게(앞에서 볼 때) 끼워요.",
        "고리 틀의 위 귀 두 구멍에 5칸 빔(자홍)의 4번·5번 구멍을 핀으로 달아요(빔이 고리 틀 앞). 4칸 축(검정)을 기둥 15번에 뒤에서 꽂고 부시 → 5칸 빔 1번 구멍 → 부시 차례로 끼워, 고리 틀이 바퀴를 둘러싸고 매달리게 해요.",
        "끈을 도르래에 묶어 앞에서 볼 때 시계 방향으로 3바퀴 감고(끈이 도르래 오른쪽에서 아래로 나가게), 끝을 노랑 고무줄에 묶어 틀 오른변 1번 구멍에 뒤로 꽂은 핀에 걸어요. 고리 틀 아래 귀에 50 g 추를 걸어요.",
        "진자(고리 틀)를 옆으로 조금 당겼다 놓아요. 고리가 오른쪽·왼쪽으로 갈 때마다 바퀴가 툭툭 나아가고, A 와 B 가 번갈아 이를 잡는 것을 봐요.",
    ],
    ask=["진자가 열 번 오가면 바퀴는 몇 바퀴 돌까요? 이가 7개인 것으로 셈해 봐요.",
         "이가 8개(짝수)라면 마주 보는 두 팔레트가 어떻게 될까요? 둘이 동시에 이 사이에 들어갈 수 있을까요?"],
    note="바퀴와 고리 틀 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요(두께 7.8). 고리 틀은 높이 약 100 mm 예요.",
    common=["901"],
    simplify=["판화는 고리 틀 위아래 막대가 고리와 한 몸이에요. 여기서는 위 막대를 5칸 빔(레고)으로 바꾸고, 아래에는 막대 대신 추를 거는 귀를 두었어요.",
              "고리 틀이 C 를 중심으로 흔들려 팔레트 면이 조금 오르내리기 때문에, 이가 걸려 있는 동안에도 바퀴가 몇 도 앞뒤로 움직여요(판화대로 만들면 생기는 성질, 설계표와 같음).",
              "책의 태엽통 대신 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요. 판화에 없는 추·받침을 더했어요."],
)


# ═════════════ 그림 ═════════════
def _scene(f, psi, phi, title):
    cx, cy = CXY
    dx, dy = cx + DW[0], cy + DW[1]
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    g, pts = beam(15, 80, 56, 90)
    f.lego(g, "beam15", 0.55, 0.9)
    f.path(Point(dx, dy).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(dx + 14.3, dy), (dx + 14.3, 30)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(dx + 14.3, 32), (80, 0)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(80, 0)
    f.printed(mv(rot(wheel_plan(), phi), dx, dy), 0.95)
    f.axle(dx, dy, phi, key="axle5")
    rg = rot(mv(ring_plan(), *DW), psi, 0, 0)
    f.printed(mv(rg, cx, cy), 1.0, "hp2")
    g5, _ = beam(5, 0, 0, -90)
    f.lego(mv(rot(g5, psi, 0, 0), cx, cy), "beam5", 0.85, 0.9)
    for y in TOP_HOLES:
        q = rot(Point(DW[0], DW[1] + y), psi, 0, 0)
        f.pin(q.x + cx, q.y + cy)
    f.axle(cx, cy, 0, key="axle4")
    kb = rot(Point(DW[0], DW[1] + BOB_HOLE), psi, 0, 0)
    bx, by = kb.x + cx, kb.y + cy
    f.line(bx, by, bx, by - 8, "dim")
    f.path(box(bx - 9, by - 40, bx + 9, by - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.8)
    f.text(bx, by - 26, "50 g", "n")
    X, _ = f.xy(dx, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][2]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    span = max(ph0 - r[2] for r in sec) + 6
    sy = (h - 16) / span
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (ph0 - r[2] + 3) * sy:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.1f}°)  주황: 바퀴가 시계 방향으로 나아간 각(한 번 오갈 때 {PITCH:.1f}°) — 걸려 있는 동안에도 조금 앞뒤로 움직임", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, locks = events()
    A, B, la, lb, sa, sb = pallet_geom()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 갈고리 이 바퀴(이 7) + 고리 틀(팔레트 A·B) — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(150, 230, 3.0)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R, -R - 6, R, -R - 6, f"이끝 지름 {2 * R:.0f}", (0, 15))
    f.label(*pol(R, 90), 10, R + 12, f"갈고리 이 7개(이끝이 시계 방향으로 앞섬), 이 간격 {2 * math.pi * R / Z:.1f}", "start")
    f.arc_arrow(0, 0, 9, 60, -30)
    f.at(560, 250, 2.3)
    f.printed(ring_plan(), 1.0, "hp2")
    for ln, col in ((la, C["red"]), (lb, C["red"]), (sa, C["blue"]), (sb, C["blue"])):
        f.polyline(list(ln.coords), col, 2.2)
    f.dimension(-RING_I, 0, RING_I, 0, f"안 지름 {2 * RING_I:.0f}", (0, -8))
    f.label(XT + 4, HT, 44, 18, "A 윗면(잠금)", "start")
    f.label(-XT - 4, -HT, -44, -18, "B 아랫면(잠금)", "end")
    f.label(0, TOP_HOLES[1], 22, TOP_HOLES[1] + 8, "5칸 빔을 거는 핀 구멍 2", "start")
    f.label(0, BOB_HOLE, 22, BOB_HOLE - 10, "추를 거는 구멍", "start")
    notes(f, 410, [
        f"팔레트 A·B: 고리 안쪽에서 바퀴 쪽으로 {RING_I - XT:.1f} mm 나온 막대(두께 {2 * HT:.1f}). 끝 안쪽 모서리의 비탈(파랑)에서 이가 빠지며 진자를 밀어요.",
        f"고리 안 반지름 {RING_I:.0f} 이 이끝 반지름 {R:.0f} 보다 커서, 고리가 ±{CD * math.sin(math.radians(AMP)):.1f} mm 흔들려도 바퀴에 닿지 않아요.",
    ], x=20)
    _chart(f, 20, 520, 840, 110)
    f.h = 670
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    r1 = min((r for r in rows if r[0] >= 2.0 and r[3] == "B" and r[4] == "lock"), key=lambda r: abs(r[1] - AMP))
    r2 = min((r for r in rows if r[0] >= 2.0 and r[3] == "A" and r[4] == "impulse"), key=lambda r: abs(r[1] - 0.8))
    f = Fig(880, 800)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래는 틀 뒤라 점선)", "h", "start", px=True)
    f.at(40, 470, 2.25)
    _scene(f, r1[1], r1[2], f"진자 오른쪽 끝(+{AMP:.1f}°): B 에 걸림")
    hole_tag(f, 80, 168, "기둥 15번(C)", dx=-22, dy=8)
    hole_tag(f, 80, 96, "13번", dx=-11, dy=-8)
    f.at(470, 470, 2.25)
    _scene(f, r2[1], r2[2], "A 비탈에서 이가 빠지는 중")
    f.label(80, 152, 30, 180, "5칸 빔(고리 틀을 매닮)", "end")
    f.label(118, 96, 128, 128, "고리 틀", "start")
    y = notes(f, 530, [
        "층(뒤 → 앞): 도르래 → 틀 → 기둥(15칸 빔) → 바퀴·고리 틀 → 5칸 빔. 매단 곳 C 축(4칸 축)은 기둥 15번, 바퀴 축(5칸 축)은 기둥 6번(= 틀 오른변 13번).",
        f"C ~ 바퀴 축 {CD:.0f} mm. 진자가 한 번 흔들릴 때 바퀴가 반 칸쯤: 드롭 " + ", ".join(f"{d['who']} 에 {d['drop']:.1f}°" for d in drops) + ".",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "갈고리 이 바퀴", "1개", wheel_plan()), ("print", "고리 틀", "1개", ring_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    drops, locks = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[0][2] - sec[-1][2]

    def phi_at(t):
        return min(rows, key=lambda r: abs(r[0] - t))[2]
    halves = [phi_at(2.0) - phi_at(3.0), phi_at(3.0) - phi_at(4.0)]
    wl = wheel_outline()
    rp = ring_body().difference(unary_union(polys(pallet_geom()[0]) + polys(pallet_geom()[1])).buffer(0.5))
    ovmax, ringd, free = 0.0, 9e9, 9e9
    A, B, *_ = pallet_geom()
    tdrops = [d["t"] for d in drops]
    for r in sec[::3]:
        ovmax = max(ovmax, wl.intersection(to_wheel(ring_body(), r[1], r[2])).area)
        ringd = min(ringd, wl.distance(to_wheel(rp, r[1], r[2])))
        if r[3] and not any(0 <= r[0] - td < 0.03 for td in tdrops):
            free = min(free, wl.distance(to_wheel(B if r[3] == "A" else A, r[1], r[2])))
    tipd = max((r[6] for r in sec if r[6] is not None), default=0.0)
    ring = Point(0, 0).buffer(R - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(p.length / 2 for p in polys(wl.intersection(ring)) if p.length < 30)
    rpl = ring_plan()
    return [
        ("한 번 오갈 때 바퀴가 이 하나(시계 방향)", abs(per - PITCH) < 0.05, f"{per:.3f}° (이 간격 {PITCH:.2f}°)"),
        ("한 번 흔들 때마다 반 칸(진자가 가운데를 지날 때)", all(abs(h - PITCH / 2) < 0.3 for h in halves), " · ".join(f"{h:.2f}°" for h in halves) + f" (반 칸 {PITCH / 2:.2f}°)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("A·B 가 번갈아 잡음", len(drops) >= 2 and drops[0]["who"] != drops[1]["who"], " → ".join(d["who"] for d in drops)),
        ("드롭(툭 떨어지는 각)", all(5.0 < d["drop"] < 30.0 for d in drops), " · ".join(f"{d['who']} 에 {d['drop']:.2f}°(ψ {d['psi']:+.2f}°)" for d in drops)),
        ("잠김·풀림 각(진자)", len(locks) >= 2, " · ".join(f"{l['who']} 잠김 ψ {l['psi_land']:+.2f}° → 풀림 ψ {l['psi_unlock']:+.2f}°" for l in locks)),
        ("잠김 깊이(진자 각 → 팔레트 자리 mm)", all(abs(l["psi_land"] - l["psi_unlock"]) * math.pi / 180 * CD >= 1.5 for l in locks),
         " · ".join(f"{l['who']} {abs(l['psi_land'] - l['psi_unlock']):.2f}° = {abs(l['psi_land'] - l['psi_unlock']) * math.pi / 180 * CD:.2f} mm" for l in locks)),
        ("걸려 있는 동안 바퀴가 앞뒤로 움직인 폭(고리가 C 둘레로 흔들려서)", all(l["spread"] < 10.0 for l in locks), " · ".join(f"{l['who']} {l['spread']:.2f}°" for l in locks)),
        ("진자가 놓는 각을 넘음(여유)", all(AMP - abs(d["psi"]) >= 2.0 for d in drops), f"흔들림 ±{AMP:.1f}°, 놓는 ψ " + " · ".join(f"{d['psi']:+.2f}°" for d in drops)),
        ("바퀴 × 고리 틀 겹침", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("닿는 곳은 이끝", tipd < 1.5, f"닿는 점 ~ 이끝 가장 먼 거리 {tipd:.2f} mm"),
        ("놓인 팔레트 ~ 이(닿지 않음)", free >= 0.3, f"{free:.2f} mm"),
        ("고리(팔레트 빼고) ~ 이", ringd >= 2.0, f"{ringd:.2f} mm"),
        ("이 간격(이끝, 6 mm 이상)", 2 * math.pi * R / Z >= 6.0, f"{2 * math.pi * R / Z:.1f} mm"),
        ("이 굵기(이끝 2 mm 안쪽)", tooth_w >= 2.0, f"{tooth_w:.2f} mm"),
        ("살 두께: 팔레트·고리", 2 * HT >= 2.0 and RING_O - RING_I >= 4.0, f"팔레트 {2 * HT:.1f}, 고리 {RING_O - RING_I:.1f} mm"),
        ("살 두께: 고리 틀(2 mm 보다 얇은 곳)", thin_area(rpl) < 1.0, f"{thin_area(rpl):.2f} mm²"),
        ("살 두께: 고리 틀 구멍 둘레", min_wall(rpl) >= 2.0, f"{min_wall(rpl):.2f} mm"),
        ("살 두께: 바퀴 십자 구멍 ~ 이뿌리", RR - 2.75 >= 2.0, f"{RR - 2.75:.2f} mm"),
        ("추 아래 ~ 책상(추 높이 45 mm 로 봄)", CXY[1] + DW[1] + BOB_HOLE - 45 + 3.6 >= 3.0, f"{CXY[1] + DW[1] + BOB_HOLE - 45 + 3.6:.1f} mm"),
    ]
