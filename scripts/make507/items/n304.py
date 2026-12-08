# 304 핀 바퀴 탈진기 — 바퀴 앞면에 핀이 한 줄로 서 있고(292 처럼 앞뒤로 엇갈리지 않음), 닻의 위 팔레트 U 와 아래 팔레트 L 이
# 같은 핀 길을 높이를 달리해 막는다. 핀 하나가 먼저 U 에 얹혔다가, U 가 비켜나면 비탈을 미끄러져 L 에 얹히고, L 이 비켜나면 빠져나간다.
# 두 잠금면이 닻 축 F 를 중심으로 한 원호라서 얹힌 동안 바퀴는 꼼짝하지 않는다(정지). 핀은 두 모양: A 둥근 핀, B 뒤가 평평한 반쪽 핀.
# 원문의 장점(핀 하나가 망가지면 그것만 갈아 끼움)이 보이게, A 핀은 상자의 레고 핀(검정)을 바퀴 구멍에 꽂아 쓴다.
# 292 와 다른 점: 핀이 한 면에 한 줄, 두 팔레트가 같은 층에서 반지름(F 에서 거리)을 달리함, 핀 모양 두 가지·갈아 끼우는 핀.
# 설계표: docs/mm507-sheets/304.md (F 는 맞물림 자리 E 의 핀 길 접선 위, 위 팔레트는 오른쪽 칼날 팔, 아래 팔레트는 왼쪽 팔의 발)
# 받침: 11×15 틀을 세움. 닻 축 F = 틀 윗변 11번(오른쪽 위 모서리), 바퀴 축 = 왼변·오른변 9번에 건 11칸 빔의 6번(F 에서 왼쪽 40, 아래 48).
# 계산: 진자 각은 ψ(t) = 7°·sin(πt), 바퀴 각은 매 순간 「팔레트에 닿을 때까지 시계 방향으로 돈 각」을 다각형 겹침으로 구한다.
import math
from functools import lru_cache

import shapely

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 304
NAME = "핀 바퀴 탈진기"

W = (-5 * STUD, -6 * STUD)   # F 원점에서 바퀴 축(왼쪽 40, 아래 48)
FXY = (80.0, 112.0)          # 그림 좌표(틀 왼쪽 아래 구멍 0,0)에서 F 자리
NPIN = 12                    # 핀 수 → 30°
STEP = 360.0 / NPIN
NB = 6                       # 앞 6 개는 B 반쪽 핀(출력), 뒤 6 개는 A 둥근 핀(레고 핀)
RP = 34.0                    # 핀 원 반지름
PR = 2.4                     # 핀 반지름(레고 핀 지름 4.8)
BCUT = 0.35 * PR             # B 반쪽 핀: 중심에서 뒤로 0.84 떨어진 곳을 평평하게 자름(설계표 0.0105/0.03)
PIN_H = 7.0                  # B 핀 높이(앞으로)
DISC_R = 40.0
WIN = (9.0, 26.0)
AMP = 7.0
XL = 0.8                     # U 잠금면 끝이 E 를 지나간 각(풀림 여유)
XLL = -0.6                   # L 잠금면 끝 — L 자리의 핀은 F 쪽으로 곧게 오지 않아 풀리는 각이 커서 조금 당김
SPAN = 10.0                  # 잠금면 길이(닻 각)
DU, DCH = 2.0, 1.6           # 비탈: F 반지름 방향 2 mm, 닻 각 1.6°
TB = 2.6                     # 팔레트 칼날 두께(F 반지름 방향)
PAL_H = 12.0                 # 팔레트 층 높이(레고 핀이 앞으로 8 나와도 팔 층과 4 띄움)
ARM_W = 7.0
HUB_R = 7.0
PEND_HOLE = (0.0, -STUD)


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(x, y):
    return math.degrees(math.atan2(y, x))


DWF = math.hypot(*W)
RHO = math.sqrt(DWF * DWF - RP * RP)          # F ~ E
TH_E = _ang(-W[0], -W[1]) - math.degrees(math.acos(RP / DWF))   # 바퀴 중심에서 본 E 의 각(오른쪽 아래)
E_PT = pol(RP, TH_E, W)
CHI_E = _ang(*E_PT)
RU = RHO + PR                                  # U 잠금면 반지름 — 핀 중심이 E(F 에서 RHO)에 머문다
_EH = pol(RP, TH_E - STEP / 2, W)
RL = math.hypot(*_EH) + PR                     # L 잠금면 반지름 — 반 칸 더 간 핀 자리
CHI_H = _ang(*_EH)                             # L 에 얹힌 핀의 자리(F 에서 본 각)


# ═════════════ 바퀴 ═════════════
def pins_local():
    return [TH_E + STEP * k for k in range(NPIN)]


def b_pin(a, phi=0.0, c=(0.0, 0.0)):
    """B 반쪽 핀(바퀴 좌표 각 a): 원에서 뒤쪽(반시계 접선 방향) BCUT 너머를 잘라냄"""
    aa = a + phi
    cx, cy = pol(RP, aa, c)
    tx, ty = -math.sin(math.radians(aa)), math.cos(math.radians(aa))   # 반시계 = 바퀴가 도는 쪽의 뒤
    circ = Point(cx, cy).buffer(PR, 64)
    keep = Polygon([(cx + BCUT * tx - 9 * ty, cy + BCUT * ty + 9 * tx), (cx + BCUT * tx + 9 * ty, cy + BCUT * ty - 9 * tx),
                    (cx - 9 * tx + 9 * ty, cy - 9 * ty - 9 * tx), (cx - 9 * tx - 9 * ty, cy - 9 * ty + 9 * tx)])
    return circ.intersection(keep)


def pin_shapes(phi=0.0, c=(0.0, 0.0)):
    out = []
    for k, a in enumerate(pins_local()):
        out.append(b_pin(a, phi, c) if k < NB else Point(*pol(RP, a + phi, c)).buffer(PR, 64))
    return out


@lru_cache(None)
def disc_plan():
    g = Point(0, 0).buffer(DISC_R, 180)
    wins = []
    for j in range(4):
        a0 = 90 * j + 16
        ring = [pol(WIN[1], a0 + 58 * i / 16) for i in range(17)] + [pol(WIN[0], a0 + 58 - 58 * i / 16) for i in range(17)]
        wins.append(Polygon(ring).buffer(-1.5, 16).buffer(1.5, 16))
    holes = [P.round_hole(*pol(RP, a)) for k, a in enumerate(pins_local()) if k >= NB]
    return g.difference(unary_union(wins + holes)).difference(P.cross_hole())


def b_pins_plan():
    return unary_union([b_pin(a) for k, a in enumerate(pins_local()) if k < NB])


def _wheel_make():
    return CM.layers([(disc_plan(), 0, T), (b_pins_plan(), T, T + PIN_H)])


# ═════════════ 닻 ═════════════
def _arc(r, a0, a1, n=24):
    return [pol(r, a0 + (a1 - a0) * i / n) for i in range(n + 1)]


@lru_cache(None)
def pallet_geom():
    """(U, L, U 잠금면, L 잠금면, U 비탈, L 비탈) — F 원점, ψ = 0"""
    cu = CHI_E - XL
    u_lock = _arc(RU, cu + SPAN, cu)
    u_poly = u_lock + [pol(RU + DU, cu - DCH), pol(RU + TB, cu - DCH)] + _arc(RU + TB, cu - DCH, cu + SPAN)[1:-1]
    cl = CHI_H + XLL
    l_lock = _arc(RL, cl - SPAN, cl)
    l_poly = l_lock + [pol(RL + DU, cl + DCH), pol(RL + TB, cl + DCH)] + _arc(RL + TB, cl + DCH, cl - SPAN)[1:-1]
    return (Polygon(u_poly).buffer(0), Polygon(l_poly).buffer(0), LineString(u_lock), LineString(l_lock),
            LineString([pol(RU, cu), pol(RU + DU, cu - DCH)]), LineString([pol(RL, cl), pol(RL + DU, cl + DCH)]))


@lru_cache(None)
def arm_layer():
    """팔 층(핀보다 앞): 허브 + 진자 핀 자리 + 두 팔 + 두 팔레트 자리를 모두 덮음(팔레트가 이 위에 서서 뽑힘)"""
    U, L, *_ = pallet_geom()
    hub = unary_union([Point(0, 0).buffer(HUB_R, 64), Point(*PEND_HOLE).buffer(5.2, 48)]).convex_hull
    arms = []
    for pal in (U, L):
        c = pal.centroid
        arms.append(LineString([(0, 0), (c.x, c.y)]).buffer(ARM_W / 2, 16))
        arms.append(pal.buffer(1.5, 16))
    body = unary_union([hub] + arms).buffer(1.0, 16).buffer(-1.0, 16)
    return body.difference(P.cross_hole()).difference(P.round_hole(*PEND_HOLE))


def _anchor_make():
    U, L, *_ = pallet_geom()
    return CM.layers([(arm_layer(), 0, T), (unary_union([U, L]), T, T + PAL_H)])


def psi_of(t):
    return AMP * math.sin(math.pi * t)


# ═════════════ 움직임 계산 ═════════════
def to_wheel(g, psi, phi):
    c, s = math.cos(math.radians(psi - phi)), math.sin(math.radians(psi - phi))
    cp, sp = math.cos(math.radians(-phi)), math.sin(math.radians(-phi))
    xo, yo = -(cp * W[0] - sp * W[1]), -(sp * W[0] + cp * W[1])
    return affinity.affine_transform(g, [c, -s, s, c, xo, yo])


def _overlap_fn():
    pins = MultiPolygon([p for p in pin_shapes()])
    shapely.prepare(pins)
    U, L, *_ = pallet_geom()
    pal = unary_union([U, L])

    def ov(phi, psi):
        return shapely.intersects(pins, to_wheel(pal, psi, phi))
    return ov


def run_escapement(overlap, sgn, phi0, t1, dt, max_adv, back_max=12.0, scan=0.25):
    """진자 각 ψ(t) 를 시간표로 주고, 바퀴는 늘 sgn 쪽으로 돌려 한다고 보고 매 순간
    겹치면(팔레트가 핀을 밀면) 뒤로 물러나고, 아니면 팔레트에 닿을 때까지 앞으로 돈다. [(t, ψ, φ)], 걸림, 헛돎"""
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


def pins_world(phi):
    return pin_shapes(phi, W)


@lru_cache(None)
def simulate():
    """t 0~4.6. [(t, ψ, φ, 닿은 팔레트, 닿은 면, 닿은 핀 번호, 닿은 점)], 걸림, 헛돎. φ 는 시계 방향이 −"""
    ov = _overlap_fn()
    phi0 = 0.0
    while ov(phi0, psi_of(0.0)):
        phi0 += 0.5
    log, jam, run = run_escapement(ov, -1, phi0, 4.6, 0.004, STEP)
    U, L, lu, ll, su, sl = pallet_geom()
    from shapely.ops import nearest_points
    rows = []
    for t, psi, phi in log:
        who, face, kk, cp = "", "", None, None
        pw = pins_world(phi)
        for nm, pal, lock, slope in (("U", U, lu, su), ("L", L, ll, sl)):
            pr = rot(pal, psi)
            for k, pg in enumerate(pw):
                if pr.distance(pg) < 0.02:
                    who, kk = nm, k
                    cp = nearest_points(pr, pg)[0]
                    face = "lock" if rot(lock, psi).distance(cp) <= rot(slope, psi).distance(cp) + 1e-6 else "impulse"
                    break
            if who:
                break
        rows.append((t, psi, phi, who, face, kk, cp))
    return tuple(rows), jam, run


def events():
    rows, _, _ = simulate()
    sec = [r for r in rows if r[0] >= 2.0 - 1e-9]
    drops = []
    for i in range(1, len(sec)):
        if sec[i][0] > 4.0 + 1e-9:
            break
        d = sec[i - 1][2] - sec[i][2]
        if d > 1.0:
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, phi=sec[i][2], who=sec[i][3], pin=sec[i][5]))
    locks = []
    for dr in drops:
        seg = [r for r in sec if r[0] >= dr["t"]]
        p0 = seg[0][2]
        unlock = None
        for r in seg[1:]:
            if abs(r[2] - p0) > 0.01:
                unlock = r
                break
        s_ = [seg[0]]
        for r in seg[1:]:
            s_.append(r)
            if (r[1] - dr["psi"]) * (seg[1][1] - dr["psi"]) < 0:
                break
        spread = max(r[2] for r in s_) - min(r[2] for r in s_)
        if unlock is None:
            continue
        locks.append(dict(who=dr["who"], pin=dr["pin"], psi_land=dr["psi"], psi_unlock=unlock[1], spread=spread, phi_lock=p0))
    return drops, locks


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-pin-wheel.stl", label="핀 바퀴(B 반쪽 핀 6 + A 핀 구멍 6)", count=1, make=_wheel_make, probe=None),
    dict(file=f"{NO}-anchor.stl", label="닻(위 팔레트 U·아래 팔레트 L, 두 층)", count=1, make=_anchor_make,
         probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), PEND_HOLE]),
]

GUIDE = dict(
    principle=("바퀴 앞면에 핀이 한 줄로 서 있어요. 닻의 위 팔레트 U 와 아래 팔레트 L 은 같은 핀 길을 높이를 달리해 막아요. "
               "핀 하나가 먼저 U 에 얹혔다가, 진자가 흔들려 U 가 비켜나면 비탈을 미끄러져 내려가 L 에 얹히고, 반대로 흔들리면 L 에서도 빠져나가요. "
               "잠금면이 닻 축을 중심으로 한 원호라서 핀이 얹힌 동안 바퀴는 꼼짝하지 않아요. 진자가 한 번 오갈 때 바퀴는 핀 한 칸(30°)씩 나아가요. "
               "A 핀은 레고 핀이라 하나가 망가져도 그것만 갈아 끼우면 돼요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam11", 1, "바퀴 축 가로 빔"), ("axle8", 1, "닻 축"), ("axle4", 1, "바퀴 축"),
          ("bush", 6), ("half_bush", 1), ("pin", 10, "A 핀 6·가로 빔 2·진자 1·고무줄 걸이 1"),
          ("beam9", 1, "진자"), ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번이에요. 11칸 빔(자홍)을 틀 앞에 가로로 대고 1번·11번 구멍을 왼변·오른변 9번에 핀(검정)으로 꽂아요(빔 6번이 바퀴 축 자리).",
        "핀 바퀴의 구멍 6개에 핀(검정)을 앞으로 반만 나오게 꽂아요(A 둥근 핀). 4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 가로 빔 6번 → 핀 바퀴 차례로 꽂아요. 핀이 앞을 보고, B 반쪽 핀의 평평한 면이 반시계 쪽(뒤)을 보게 끼워요.",
        "8칸 축(검정)을 뒤에서 틀 윗변 11번 → 부시 3개 → 반 부시(노랑) → 닻(팔 층이 앞, 두 팔레트가 뒤를 보게) 차례로 꽂아요. 위 팔레트 U 는 핀 길 오른쪽에서, 아래 팔레트 L 은 왼쪽에서 핀 사이로 들어가요.",
        "9칸 빔(검정) 1번 구멍을 닻 축에 끼우고, 2번 구멍과 닻의 둥근 구멍을 핀(검정)으로 묶어 진자로 해요. 앞에 부시를 끼우고, 9칸 빔 9번 구멍에 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로 나가게), 끝을 노랑 고무줄에 묶어 틀 윗변 2번 구멍에 뒤로 꽂은 핀에 걸어요. 진자를 흔들어 같은 핀이 U → L 차례로 얹히는 것을 봐요.",
    ],
    ask=["핀 하나가 U 에서 L 로 떨어질 때 바퀴는 몇 도 돌까요? 진자가 한 번 오갈 때와 견줘 봐요.",
         "A 핀 하나를 빼면 어떻게 될까요? 핀을 다시 꽂으면 바로 고쳐지는 까닭을 이 달린 바퀴와 견줘 생각해 봐요."],
    note="핀 바퀴는 원판을 바닥에 두고 B 반쪽 핀이 위로 서게 뽑아요. 닻은 팔 층을 바닥에 두면 두 팔레트가 그 위에 그대로 서서 지지대가 필요 없어요(팔레트 높이 12).",
    common=["901"],
    simplify=["판화의 핀은 아주 촘촘하지만, 팔레트 칼날(두께 2.6)이 핀 사이에 들어가게 12개(30°)로 줄였어요.",
              "판화는 두 팔레트 팔이 핀과 같은 높이에 그려져 있어요. 여기서는 팔을 핀보다 앞층에 두고 팔레트만 핀 층으로 내려오게 했어요(설계표와 같음).",
              "B 반쪽 핀은 바퀴와 한 몸으로 뽑고, A 둥근 핀은 레고 핀을 꽂아 써요(갈아 끼우는 장점을 A 로 보여요). 두 핀의 앞쪽 반은 같아서 움직임은 같아요.",
              "책의 태엽통 대신 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌리고, 책에 없는 진자(9칸 빔 + 추)를 더했어요. 진자 흔들림은 ±7° 로 책(±4°)보다 커요."],
)


# ═════════════ 그림 ═════════════
def _scene(f, psi, phi, title):
    fx, fy = FXY
    wx, wy = fx + W[0], fy + W[1]
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, top, dy=6.2)
    hole_numbers(f, left, dx=-7.0, dy=-1.2, every=2)
    g, _ = beam(11, 0, wy)
    f.lego(g, "beam11", 0.45, 0.8)
    f.path(Point(wx, wy).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(wx - 14.3, wy), (wx - 14.3, 96), (8, 112)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(wx - 14.3, 98), (8, 110)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(8, 112)
    f.printed(mv(rot(disc_plan(), phi), wx, wy), 0.8)
    for k, a in enumerate(pins_local()):
        if k < NB:
            f.printed(b_pin(a, phi, (wx, wy)), 1.0, "hp2")
        else:
            f.pin(*pol(RP, a + phi, (wx, wy)))
    U, L, *_ = pallet_geom()
    f.printed(mv(rot(arm_layer(), psi), fx, fy), 0.55, sw=0.9)
    f.printed(mv(rot(unary_union([U, L]), psi), fx, fy), 1.0, "hp2")
    g, _ = beam(9, 0, 0, -90)
    f.lego(mv(rot(g, psi), fx, fy), "beam9", 0.75, 0.9)
    bob = pol(8 * STUD, -90 + psi, (fx, fy))
    f.line(bob[0], bob[1], bob[0], bob[1] - 8, "dim")
    f.path(box(bob[0] - 8, bob[1] - 36, bob[0] + 8, bob[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.75)
    f.text(bob[0], bob[1] - 22, "50 g", "n")
    f.axle(fx, fy, psi, key="axle8")
    f.axle(wx, wy, phi, key="axle4")
    f.pin(*pol(8.0, -90 + psi, (fx, fy)))
    X, _ = f.xy(wx, 0)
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
    sy = (h - 16) / (STEP + 2)
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 8 - (ph0 - r[2] + 1) * sy:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 바퀴가 시계 방향으로 나아간 각(한 번 오갈 때 {STEP:.0f}°) — 평평한 곳 = 핀이 U 또는 L 에 얹혀 멈춤", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, locks = events()
    U, L, lu, ll, su, sl = pallet_geom()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 핀 바퀴(B 반쪽 핀 6 + A 핀 구멍 6) + 닻(두 층)", "h", "start", px=True)
    f.at(190, 250, 2.6)
    f.printed(disc_plan())
    f.printed(b_pins_plan(), 1.0, "hp2")
    for k, a in enumerate(pins_local()):
        if k >= NB:
            round_mark(f, *pol(RP, a))
    cross_mark(f, 0, 0)
    f.dimension(-DISC_R, -DISC_R - 6, DISC_R, -DISC_R - 6, f"지름 {2 * DISC_R:.0f}, 핀 원 반지름 {RP:.0f}", (0, 15))
    f.label(*pol(RP, pins_local()[1]), 14, DISC_R + 16, f"B 반쪽 핀 6(높이 {PIN_H:.0f}, 뒤가 평평)", "start")
    f.label(*pol(RP, pins_local()[8]), 14, -DISC_R - 24, "A: 둥근 구멍 6 — 레고 핀을 꽂음", "start")
    f.at(600, 110, 2.6)
    f.printed(arm_layer(), 0.55, sw=0.9)
    f.printed(unary_union([U, L]), 1.0, "hp2")
    for ln, col in ((lu, C["red"]), (ll, C["red"]), (su, C["blue"]), (sl, C["blue"])):
        f.polyline(list(ln.coords), col, 2.0)
    cross_mark(f, 0, 0)
    round_mark(f, *PEND_HOLE)
    f.label(*lu.interpolate(0.3, normalized=True).coords[0], 26, -50, f"위 팔레트 U(잠금면 반지름 {RU:.1f})", "start")
    f.label(*ll.interpolate(0.3, normalized=True).coords[0], -26, -84, f"아래 팔레트 L(반지름 {RL:.1f})", "end")
    f.text(30, 6, "닻: 팔 층(흐림) 위에 두 팔레트(진함)", "s", "start")
    notes(f, 456, [
        f"잠금면(빨강)은 닻 축 F 중심 원호: U {RU:.1f}, L {RL:.1f}(차이 {RL - RU:.1f} = 핀이 반 칸 가는 거리). 핀이 얹힌 동안 바퀴가 멈춰요.",
        f"비탈(파랑): 팔레트가 비켜날 때 핀이 미끄러지며 진자를 밀어요. 칼날 두께 {TB:.1f} + 핀 지름 {2 * PR:.1f} 가 반 칸 {math.pi * RP / NPIN:.1f} 보다 작아요.",
        "B 반쪽 핀의 평평한 면은 뒤(반시계 쪽). 팔레트에 닿는 앞쪽 반은 A 둥근 핀과 같아요.",
    ], x=20)
    _chart(f, 20, 552, 840, 100)
    f.h = 690
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    r1 = min((r for r in rows if r[0] >= 2.0 and r[3] == "L" and r[4] == "lock"), key=lambda r: abs(r[1] - AMP))
    r2 = min((r for r in rows if r[0] >= 2.0 and r[3] == "U" and r[4] == "impulse"), key=lambda r: abs(r[1] - 3.0))
    f = Fig(880, 780)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래는 가로 빔 뒤)", "h", "start", px=True)
    f.at(60, 430, 2.4)
    _scene(f, r1[1], r1[2], f"진자 끝(+{AMP:.0f}°): 핀이 아래 팔레트 L 에 얹혀 멈춤")
    hole_tag(f, 80, 112, "윗변 11번", dx=-2, dy=12)
    hole_tag(f, 40, 64, "6번", dx=-10, dy=-8)
    f.at(490, 430, 2.4)
    _scene(f, r2[1], r2[2], "핀이 U 비탈을 미끄러짐(바퀴가 나아감)")
    f.label(8, 112, 20, 132, "핀에 고무줄", "start")
    y = notes(f, 500, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → 가로 빔 → 핀 바퀴 → 핀·두 팔레트 → 닻 팔 층 → 9칸 빔(진자).",
        f"닻 축 8칸 축 = 틀 윗변 11번, 바퀴 축 4칸 축 = 가로 빔 6번. 두 축 사이 가로 {-W[0]:.0f}·세로 {-W[1]:.0f} mm, 맞물림 자리 E 는 바퀴 오른쪽 {-TH_E:.0f}° 아래.",
        "진자가 한 번 흔들릴 때 바퀴가 반 칸씩: 드롭 " + ", ".join(f"{d['who']} 에 {d['drop']:.1f}°" for d in drops) + ".",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "핀 바퀴", "1개", disc_plan()), ("print", "닻", "1개", arm_layer()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    drops, locks = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = sec[0][2] - sec[-1][2]
    lands = [l["phi_lock"] for l in locks]
    halves = [lands[i] - lands[i + 1] for i in range(len(lands) - 1)]
    U, L, *_ = pallet_geom()
    ovmax, free = 0.0, 9e9
    tdrops = [d["t"] for d in drops]
    cosmin = 1.0
    for r in sec[::3]:
        pw = pins_world(r[2])
        allp = unary_union(pw)
        uw, lw = rot(U, r[1]), rot(L, r[1])
        ovmax = max(ovmax, uw.intersection(allp).area, lw.intersection(allp).area)
        if r[3] and not any(0 <= r[0] - td < 0.03 for td in tdrops):
            other = lw if r[3] == "U" else uw
            free = min(free, other.distance(allp))
        if r[6] is not None and r[5] is not None:
            # 닿는 점이 핀의 앞쪽 반인가(진행 방향 = 시계 접선)
            a = pins_local()[r[5]] + r[2]
            cx, cy = pol(RP, a, W)
            vx, vy = math.sin(math.radians(a)), -math.cos(math.radians(a))
            dx, dy = r[6].x - cx, r[6].y - cy
            n = math.hypot(dx, dy) or 1.0
            cosmin = min(cosmin, (dx * vx + dy * vy) / n)
    half_arc = math.pi * RP / NPIN
    # 같은 핀이 U → L 차례로
    seq = []
    for r in rows:
        if r[4] == "lock" and (not seq or seq[-1] != (r[3], r[5])):
            seq.append((r[3], r[5]))
    same_pin = all(seq[i + 1] == ("L", seq[i][1]) for i in range(len(seq) - 1) if seq[i][0] == "U") and len(seq) >= 4
    dp, al = disc_plan(), arm_layer()
    bp = b_pins_plan()
    bw = min(p.bounds[2] - p.bounds[0] for p in polys(bp))
    return [
        ("한 번 오갈 때 바퀴가 핀 한 칸", abs(per - STEP) < 0.05, f"{per:.3f}° (핀 간격 {STEP:.0f}°)"),
        ("한 번 흔들 때마다 반 칸쯤(잠긴 자리 사이)", len(halves) >= 1 and all(abs(h - STEP / 2) < 3.0 for h in halves), " · ".join(f"{h:.2f}°" for h in halves) + f" (반 칸 {STEP / 2:.0f}°)"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("같은 핀이 U → L 차례로 얹힘", same_pin, " → ".join(f"{w}(핀 {k})" for w, k in seq)),
        ("드롭(툭 떨어지는 각)", all(1.0 < d["drop"] < 12.0 for d in drops), " · ".join(f"{d['who']} 에 {d['drop']:.2f}°(ψ {d['psi']:+.2f}°)" for d in drops)),
        ("잠김·풀림 각(진자)", len(locks) >= 2, " · ".join(f"{l['who']} 잠김 ψ {l['psi_land']:+.2f}° → 풀림 ψ {l['psi_unlock']:+.2f}°" for l in locks)),
        ("잠김 깊이(닻 각 → 팔레트 자리 mm)", all(abs(l["psi_land"] - l["psi_unlock"]) * math.pi / 180 * RHO >= 2.0 for l in locks),
         " · ".join(f"{l['who']} {abs(l['psi_land'] - l['psi_unlock']):.2f}° = {abs(l['psi_land'] - l['psi_unlock']) * math.pi / 180 * RHO:.2f} mm" for l in locks)),
        ("진자가 놓는 각을 넘음(여유)", all(AMP - abs(d["psi"]) >= 1.0 for d in drops), f"흔들림 ±{AMP:.0f}°, 놓는 ψ " + " · ".join(f"{d['psi']:+.2f}°" for d in drops)),
        ("정지: 얹혀 있는 동안 바퀴가 꼼짝 않음", all(l["spread"] < 0.02 for l in locks), " · ".join(f"{l['who']} 움직임 {l['spread']:.4f}°" for l in locks)),
        ("팔레트 × 핀 겹침", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("놓인 팔레트 ~ 핀(닿지 않음)", free >= 0.3, f"{free:.2f} mm"),
        ("닿는 곳은 핀의 앞쪽 반(B 반쪽 핀도 같은 움직임)", cosmin > -BCUT / PR, f"닿는 방향 cos 최소 {cosmin:.3f} (B 가 남긴 곳 > {-BCUT / PR:.2f})"),
        ("칼날 두께 + 핀 지름 < 반 칸", TB + 2 * PR + 0.8 <= half_arc, f"{TB:.1f} + {2 * PR:.1f} + 0.8 ≤ {half_arc:.2f} mm"),
        ("레고 핀 앞 끝 ~ 닻 팔 층", PAL_H - 8.0 >= 2.0, f"{PAL_H - 8.0:.1f} mm (레고 핀은 앞으로 8 나옴)"),
        ("B 핀 굵기(평평한 쪽까지)", bw >= 3.0, f"{bw:.2f} mm"),
        ("살 두께: 핀 바퀴(창·구멍)", min_wall(dp) >= 2.0, f"{min_wall(dp):.2f} mm"),
        ("살 두께: A 핀 구멍 ~ 원판 끝", DISC_R - RP - P.PIN_D / 2 >= 2.0, f"{DISC_R - RP - P.PIN_D / 2:.2f} mm"),
        ("살 두께: 닻 팔 층·팔레트 칼날", thin_area(al) < 1.0 and min_wall(al) >= 2.0 and TB >= 2.0,
         f"{thin_area(al):.2f} mm², 구멍 둘레 {min_wall(al):.2f}, 칼날 {TB:.1f} mm"),
        ("바퀴 ~ 틀 안(왼쪽·아래)", FXY[0] + W[0] - DISC_R >= -4.0 and FXY[1] + W[1] - DISC_R >= 0.0,
         f"왼끝 {FXY[0] + W[0] - DISC_R:.1f}, 아래끝 {FXY[1] + W[1] - DISC_R:.1f}"),
        ("바퀴 ~ 닻 축 부시(F)", DWF - DISC_R - 5.0 >= 2.0, f"{DWF - DISC_R - 5.0:.1f} mm"),
        ("진자 추 아래 ~ 책상", FXY[1] - 8 * STUD - 44 + 3.6 >= 3.0, f"{FXY[1] - 8 * STUD - 44 + 3.6:.1f} mm"),
    ]
