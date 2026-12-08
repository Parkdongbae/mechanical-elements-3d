# 098 불규칙 진동 운동(고리 홈 팔) — 원판의 핀이 팔의 닫힌 고리 홈을 한 바퀴 돌아, 팔이 고르지 않은 빠르기로 흔들린다.
# 설계표: docs/mm507-sheets/098.md (닫힘 조건 a + r = c: 고리 홈 가까운 끝 = D − c, 먼 끝 = D + c,
#   핀이 위쪽 반 바퀴일 때 위쪽 길·아래쪽 반 바퀴일 때 아래쪽 길 → 팔이 ±15.8° 쯤, 내려가는 데 212° · 올라가는 데 148°)
# 레고: 7칸 빔 3번 구멍 = 원판 축 O, 7번 구멍 = 팔 받침 P(O 에서 32 mm = 4칸). 원판의 핀 반지름 c = 16(2칸).
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403
from shapely.geometry import LinearRing

NO = 98
NAME = "불규칙 진동 운동(고리 홈 팔)"

D = 4 * STUD          # 원판 축 ~ 팔 받침 32
C_R = 2 * STUD        # 크랭크 핀 반지름 16
LOOP_R = 7.0          # 고리 홈 가운데 선의 끝 반원 반지름
LOOP_A = C_R - LOOP_R  # 곧은 구간 반길이 9 (닫힘 조건 a + r = c)
PIN_R = 2.4           # 레고 핀 반지름
GW = 2.65             # 홈 반폭(핀과 틈 0.25)
WALL = 2.5            # 홈 바깥 벽 두께
FLOOR, DEPTH = 2.0, 8.6
TH = FLOOR + DEPTH    # 팔 두께 10.6
DISC_R = 21.0         # 원판 반지름
BOSS_R = 6.0          # 팔 받침 둘레
TAIL = 2 * STUD       # 받침 뒤로 나온 꼬리(흔들림이 잘 보이게)


# ── 모양(팔 로컬: 받침 P 가 원점, 팔 축은 −x 쪽, 고리 가운데가 (−D, 0)) ──
def centerline(n=720):
    """고리 홈 가운데 선(반시계 닫힌 점열)"""
    pts = []
    cx = -D
    for t in np.linspace(0, 1, n, endpoint=False):
        L = 4 * LOOP_A + 2 * math.pi * LOOP_R
        s = t * L
        if s < 2 * LOOP_A:                      # 아래 곧은 길(왼 → 오)
            pts.append((cx - LOOP_A + s, -LOOP_R))
            continue
        s -= 2 * LOOP_A
        if s < math.pi * LOOP_R:                # 가까운 끝 반원(받침 쪽)
            a = -math.pi / 2 + s / LOOP_R
            pts.append((cx + LOOP_A + LOOP_R * math.cos(a), LOOP_R * math.sin(a)))
            continue
        s -= math.pi * LOOP_R
        if s < 2 * LOOP_A:                      # 위 곧은 길(오 → 왼)
            pts.append((cx + LOOP_A - s, LOOP_R))
            continue
        s -= 2 * LOOP_A
        a = math.pi / 2 + s / LOOP_R            # 먼 끝 반원
        pts.append((cx - LOOP_A + LOOP_R * math.cos(a), LOOP_R * math.sin(a)))
    return pts


@lru_cache(None)
def groove():
    return LinearRing(centerline()).buffer(GW, 32)


@lru_cache(None)
def arm_outline():
    loop = LinearRing(centerline()).buffer(GW + WALL, 32)
    loop = Polygon(loop.exterior)
    boss = Point(0, 0).buffer(BOSS_R, 64)
    tail = LineString([(0, 0), (TAIL, 0)]).buffer(4.0, 32)
    neck = unary_union([loop, boss]).convex_hull.intersection(box(-D - 40, -4.5, 0, 4.5))
    return unary_union([loop, boss, neck, tail]).buffer(0.8, 16).buffer(-0.8, 16)


@lru_cache(None)
def arm_groove_layer():
    """홈이 파인 층: 팔 − 홈 − 받침 구멍(가운데 섬은 바닥판으로 이어짐)"""
    return arm_outline().difference(groove()).difference(P.round_hole(0, 0))


def arm_floor():
    return arm_outline().difference(P.round_hole(0, 0))


def disc_plan():
    return Point(0, 0).buffer(DISC_R, 128).difference(unary_union([P.cross_hole(0, 0), P.round_hole(C_R, 0)]))


def _arm_make():
    return CM.layers([(arm_floor(), 0, FLOOR), (arm_groove_layer(), FLOOR, TH)])


PARTS = [
    dict(file="098-crank-disc.stl", label="크랭크 원판(핀 구멍 반지름 16)", count=1,
         make=lambda: CM.layers([(disc_plan(), 0, T)]), probe=None),
    dict(file="098-loop-groove-arm.stl", label="고리 홈 팔", count=1, make=_arm_make, probe=None),
]


# ── 움직임 ──
def pin_world(th):
    return (C_R * math.cos(math.radians(th)), C_R * math.sin(math.radians(th)))


@lru_cache(None)
def _upper_path():
    """위쪽 길(가까운 끝 → 먼 끝) 점들과 받침까지 거리"""
    pts = []
    for psi in np.linspace(0, 90, 200):
        a = math.radians(psi)
        pts.append((-D + LOOP_A + LOOP_R * math.cos(a), LOOP_R * math.sin(a)))
    for x in np.linspace(-D + LOOP_A, -D - LOOP_A, 200)[1:]:
        pts.append((x, LOOP_R))
    for psi in np.linspace(90, 180, 200)[1:]:
        a = math.radians(psi)
        pts.append((-D - LOOP_A + LOOP_R * math.cos(a), LOOP_R * math.sin(a)))
    pts = np.array(pts)
    return pts, np.hypot(pts[:, 0], pts[:, 1])


def arm_angle(th, flip=False):
    """원판 각 th(도) 일 때 팔 각(도, 반시계 +). 핀이 위쪽 반 바퀴면 위쪽 길(flip=True 면 반대 길 — 비교용)"""
    qx, qy = pin_world(th)
    qx -= D
    d = math.hypot(qx, qy)
    pts, ds = _upper_path()
    x = np.interp(d, ds, pts[:, 0])
    y = np.interp(d, ds, pts[:, 1])
    up = math.sin(math.radians(th)) >= 0
    if flip:
        up = not up
    if not up:
        y = -y
    return math.degrees(math.atan2(qy, qx) - math.atan2(y, x))


def arm_at(beta, geom=None):
    g = arm_groove_layer() if geom is None else geom
    return mv(rot(g, beta, 0, 0), D, 0)


def _overlap(beta, pin):
    return pin.intersection(arm_at(beta)).area


def push_arm(beta, pin, eps=1e-5, lim=40.0):
    """팔이 핀에 밀릴 만큼만 돈다(게으른 팔): 겹치지 않는 가장 작은 돌림"""
    if _overlap(beta, pin) < eps:
        return beta
    best = None
    for sgn in (1, -1):
        m = 0.0
        while m < lim:
            m += 0.5
            if _overlap(beta + sgn * m, pin) < eps:
                lo, hi = m - 0.5, m
                for _ in range(14):
                    mm = (lo + hi) / 2
                    if _overlap(beta + sgn * mm, pin) < eps:
                        hi = mm
                    else:
                        lo = mm
                if best is None or hi < abs(best):
                    best = sgn * hi
                break
    return beta + (best if best is not None else 0.0)


@lru_cache(None)
def simulate(step=1.0):
    """원판을 반시계로 두 바퀴: 팔은 밀릴 때만 돈다. [(th, 계산 각, 흉내 각)]"""
    th = 90.0
    beta = arm_angle(th)
    out = []
    while th <= 90.0 + 720.0:
        pin = Point(*pin_world(th)).buffer(PIN_R, 32)
        beta = push_arm(beta, pin)
        out.append((th, arm_angle(th), beta))
        th += step
    return tuple(out)


def _clearance(th):
    """핀과 홈 벽 사이 가장 가까운 틈(팔을 계산 각에 둠)"""
    g = rot(groove(), arm_angle(th), 0, 0)
    g = mv(g, D, 0)
    q = Point(*pin_world(th))
    return g.boundary.distance(q) - PIN_R, Point(*pin_world(th)).buffer(PIN_R, 32).difference(g).area


def _pressure(th, dth=0.2):
    """밀리는 각: 홈 벽이 핀을 미는 방향(홈의 법선)과 팔의 그 점이 움직이는 방향 사이 각"""
    b = arm_angle(th)
    qx, qy = pin_world(th)
    # 팔 로컬에서 핀 자리와 그 앞뒤 → 홈 접선
    def loc(t):
        bx, by = pin_world(t)
        bb = math.radians(-arm_angle(t))
        x, y = bx - D, by
        return (x * math.cos(bb) - y * math.sin(bb), x * math.sin(bb) + y * math.cos(bb))
    p0, p1 = loc(th - dth), loc(th + dth)
    tx, ty = p1[0] - p0[0], p1[1] - p0[1]
    tl = math.hypot(tx, ty)
    if tl < 1e-9:
        return 0.0
    tx, ty = tx / tl, ty / tl
    nb = math.radians(b)
    nx, ny = -ty, tx
    nx, ny = nx * math.cos(nb) - ny * math.sin(nb), nx * math.sin(nb) + ny * math.cos(nb)
    vx, vy = -(qy), (qx - D)       # 받침 둘레로 도는 점의 방향
    vl = math.hypot(vx, vy)
    c = abs(nx * vx + ny * vy) / vl
    return math.degrees(math.acos(min(1.0, c)))


GUIDE = dict(
    principle="원판의 핀이 팔에 판 닫힌 고리 홈을 한 바퀴 돌아요. 핀이 받침에서 멀어질 때는 고리의 한쪽 길로, 가까워질 때는 다른 쪽 길로 지나가서 "
              "팔이 원판 한 바퀴에 한 번 흔들려요. 그런데 내려갈 때와 올라올 때 걸리는 원판 각이 달라 흔들림의 빠르기가 고르지 않아요.",
    lego=[("beam7", 1, "뒤 받침"), ("axle3", 1, "원판 축"), ("axle4", 1, "팔 받침 축"), ("pin", 1, "크랭크 핀"),
          ("bush", 1), ("half_bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        "7칸 빔(하늘색)을 가로로 놓아요. 3번 구멍이 원판 축 O, 7번 구멍이 팔 받침 P 예요(4칸 = 32 mm 떨어짐).",
        "크랭크 원판의 둥근 구멍에 핀(검정)을 앞으로 나오게 꽂아요. 3칸 축(노랑)을 뒤에서 12이 기어(손잡이) → 빔 3번 구멍 → 원판 순서로 꿰어요. 축 끝이 원판 앞면보다 나오지 않게 해요.",
        "4칸 축(검정)을 빔 7번 구멍에 꽂고 앞에 부시(연회색)를 끼워요.",
        "고리 홈 팔을 홈이 뒤(원판 쪽)를 보게 들고, 받침 구멍을 7번 축에 끼우면서 원판의 핀을 고리 홈에 넣어요. 앞에 반 부시(노랑)로 막아요.",
        "뒤의 손잡이를 한쪽으로 고르게 돌리며 팔 끝이 내려가는 동안과 올라오는 동안 원판이 몇 도씩 도는지 견주어 봐요.",
    ],
    ask=["핀이 받침에서 멀어질 때와 가까워질 때 고리의 같은 길을 지나나요, 다른 길을 지나나요?",
         "팔이 내려가는 동안과 올라오는 동안 원판은 각각 몇 도쯤 돌까요? 왜 다를까요?"],
    note="원판은 바닥에 눕혀, 팔은 바닥판이 프린터 바닥에 오고 홈이 위로 열리게 눕혀 뽑아요. 지지대가 필요 없어요. 끼울 때는 팔을 뒤집어 홈이 원판 쪽을 보게 해요.",
    simplify=["책 그림의 원판 축받이·팔 받침대 대신 7칸 빔 하나에 두 축을 꽂았어요. 받침 사이는 원판 핀 반지름의 2배(책은 2.08배)예요.",
              "책의 크랭크 핀 대신 레고 핀이 홈 속을 미끄러져요(핀이 원판 구멍에서 돌 수 있어 조금은 굴러요).",
              "팔은 책처럼 뒷면(원판 쪽)에 판 막힌 홈이에요. 가운데 섬은 바닥판으로 이어져 한 조각이에요.",
              "흔들림이 잘 보이게 받침 뒤로 짧은 꼬리를 더했어요(책 그림의 잘린 꼬리 자리)."],
)


def check():
    rows = []
    th_list = list(range(0, 360, 2))
    betas = [arm_angle(t) for t in th_list]
    bmax, bmin = max(betas), min(betas)
    tmax = th_list[betas.index(bmax)]
    tmin = th_list[betas.index(bmin)]
    down = (tmax - tmin) % 360   # 팔 각이 줄어드는(먼 끝이 올라가는) 구간 — 아래 글에서 방향 정함
    up = 360 - down
    flip = [arm_angle(t, True) for t in th_list]
    worst_out, gap_lo, gap_hi = 0.0, 9e9, 0.0
    for t in range(0, 360, 3):
        g, out = _clearance(t)
        worst_out = max(worst_out, out)
        gap_lo, gap_hi = min(gap_lo, g), max(gap_hi, g)
    sim = simulate()
    wrap = lambda x: (x + 180) % 360 - 180  # noqa: E731
    dev = max(abs(wrap(b - s)) for _, b, s in sim)
    tip = lambda t: min(abs(wrap(t)), abs(wrap(t - 180)))  # noqa: E731   끝(0°·180°)에서 떨어진 원판 각
    dev_mid = max(abs(wrap(b - s)) for t, b, s in sim if tip(t) > 25)
    near_ok = all(abs(wrap(b - s)) < abs(wrap(arm_angle(t, True) - s)) for t, b, s in sim if tip(t) > 15)
    flip = [wrap(x) for x in flip]
    pres = [(t, _pressure(t)) for t in range(0, 360, 2)]
    big = [t for t, a in pres if a > 60]
    big_far = max([tip(t) for t in big] or [0])
    # 끝을 지날 때 빠르기 비(팔/원판)
    r_near = (arm_angle(1) - arm_angle(-1)) / 2
    r_far = (arm_angle(181) - arm_angle(179)) / 2
    gl = arm_groove_layer()
    island = min(polys(gl), key=lambda p: p.distance(Point(-D, 0)))
    island_w = 2 * (LOOP_R - GW)
    outer_wall = WALL
    dw = disc_plan()
    clr_disc_p = D - DISC_R - 3.6
    rows += [
        ("닫힘 조건 a + r = c", abs(LOOP_A + LOOP_R - C_R) < 1e-9, f"곧은 구간 반길이 {LOOP_A} + 끝 반지름 {LOOP_R} = 핀 반지름 {C_R:.0f}"),
        ("핀이 늘 홈 안(한 바퀴, 3° 마다)", worst_out < 1e-4, f"홈 밖 넓이 최대 {worst_out:.5f} mm²"),
        ("핀과 홈 벽 틈", 0.2 <= gap_lo and gap_hi <= 0.3, f"{gap_lo:.3f}~{gap_hi:.3f} mm"),
        ("팔이 흔들리는 각", 25 <= bmax - bmin <= 40, f"{bmin:+.1f}° ~ {bmax:+.1f}° (폭 {bmax - bmin:.1f}°)"),
        ("불규칙: 한쪽으로 가는 데와 돌아오는 데 걸리는 원판 각", abs(down - up) > 40,
         f"{down:.0f}° 와 {up:.0f}° (비 {max(down, up) / min(down, up):.2f} : 1)"),
        ("끝을 지날 때 빠르기 비(팔 각/원판 각)", True, f"가까운 끝 {r_near:+.3f}, 먼 끝 {r_far:+.3f}"),
        ("옳은 길: 게으른 팔(밀릴 때만 돎)로 두 바퀴 흉내 — 늘 옳은 길 쪽에 가까움", near_ok and dev_mid < 1.5,
         f"끝(0°·180°)에서 25° 넘게 떨어진 곳 차이 최대 {dev_mid:.2f}°, 끝을 지날 때 잠깐 늦음 최대 {dev:.2f}°"),
        ("반대 길로 갔다면(비교)", True, f"팔이 {min(flip):+.1f}° ~ {max(flip):+.1f}° 로 흔들려야 함 — 흉내는 이 길로 가지 않음"),
        ("밀리는 각(홈 법선 ↔ 팔이 움직이는 방향) 60° 넘는 곳은 끝 가까이뿐", big_far <= 25,
         f"원판 각 {len(big) * 2}° 동안(끝에서 {big_far:.0f}° 안, 끝에서 최대 {max(a for _, a in pres):.0f}° — 그때 팔은 원판의 0.14~0.22 배로 느림), "
         f"나머지 최대 {max([a for t, a in pres if a <= 60] or [0]):.0f}°"),
        ("살 두께: 가운데 섬 폭 / 바깥 벽", island_w >= 2.0 and outer_wall >= 2.0 and thin_area(island) < 1.0,
         f"{island_w:.2f} / {outer_wall:.2f} mm"),
        ("살 두께: 원판 핀 구멍 둘레 / 십자 구멍 둘레", min_wall(dw) >= 2.0, f"{min_wall(dw):.2f} mm"),
        ("살 두께: 팔 받침 구멍 둘레", min_wall(arm_floor()) >= 2.0, f"{min_wall(arm_floor()):.2f} mm"),
        ("원판 ~ 받침 축의 부시", clr_disc_p >= 0.5, f"{clr_disc_p:.2f} mm"),
        ("홈 바닥 두께 / 핀 끝~홈 바닥", FLOOR >= 2.0 and DEPTH - 8.0 >= 0.4, f"{FLOOR} / {DEPTH - 8.0:.1f} mm"),
    ]
    return rows


# ── 그림 ──
def _scene(f, th, title):
    b = arm_angle(th)
    g, pts = beam(7, -2 * STUD, 0)
    f.lego(g, "beam7", 0.5, 0.9, dash="4 2")
    hole_numbers(f, pts, dy=-6.2)
    f.printed(rot(disc_plan(), th, 0, 0), 0.55, "hp2")
    f.pin(*pin_world(th))
    f.path(arm_at(b, arm_outline()), LC.PRINT_FILL, "none", 0, 0.25)
    f.printed(arm_at(b), 0.45)
    cl = mv(rot(LinearRing(centerline()), b, 0, 0), D, 0)
    f.polyline(list(cl.coords), C["red"], 0.8, dash="3 2")
    f.axle(0, 0, th, key="axle3")
    f.axle(D, 0, 0, key="axle4")
    X, _ = f.xy(D / 2 - 4, 0)
    f.text(X, f.oy + f.s * 34, title, "t", px=True)


def draw():
    out = []
    f = Fig(800, 470)
    f.text(20, 32, "098 고리 홈 팔 1개 + 크랭크 원판 1개 뽑기", "h", "start", px=True)
    f.at(300, 200, 4.4)
    f.printed(mv(arm_floor(), 0, 0), 0.3)
    f.printed(arm_groove_layer())
    f.polyline(centerline(), C["red"], 0.9, dash="4 3", close=True)
    round_mark(f, 0, 0)
    f.label(0, 0, 10, 26, "받침 구멍 Ø5.1", "start")
    f.label(-D, 0, -D + 4, -26, f"가운데 섬(폭 {2 * (LOOP_R - GW):.1f})", "start")
    f.label(-D - LOOP_A - LOOP_R - GW, 0, -D - 30, 22, f"고리 홈 폭 {2 * GW:.1f}", "start")
    f.line(-D + LOOP_A + LOOP_R, -15, -D - LOOP_A - LOOP_R, -15, "dim", True, True)
    f.text(-D, -20, f"가운데 선 끝~끝 {2 * C_R:.0f}: 받침에서 {D - C_R:.0f}~{D + C_R:.0f}", "s")
    f.at(660, 180, 3.6)
    f.printed(disc_plan())
    cross_mark(f, 0, 0)
    round_mark(f, C_R, 0)
    f.text(0, -DISC_R - 5, f"크랭크 원판 지름 {2 * DISC_R:.0f}, 핀 구멍 반지름 {C_R:.0f}", "s")
    notes(f, 370, [f"팔 두께 {TH}(바닥 {FLOOR} + 홈 깊이 {DEPTH}). 고리 홈 가운데 선: 곧은 구간 {2 * LOOP_A:.0f} + 양끝 반원 반지름 {LOOP_R:.0f} (a + r = c = 16).",
                   "핀이 받침에서 가장 가까울 때(32 − 16 = 16)와 멀 때(32 + 16 = 48)에 꼭 고리의 두 끝에 닿는다 — 그래서 핀이 고리를 한 바퀴 돈다.",
                   "뽑기: 바닥판이 프린터 바닥, 홈이 위. 끼울 때는 뒤집어 홈이 원판 쪽을 보게 한다."], x=20)
    out.append(f.save("098-parts.svg", "098 고리 홈 팔과 크랭크 원판 부품 그림"))

    f = Fig(860, 620)
    f.text(20, 32, "098 조립 — 앞에서 본 모습(팔은 비쳐 보이게, 빨간 점선 = 홈 가운데 선)", "h", "start", px=True)
    th_list = list(range(0, 360, 2))
    betas = [arm_angle(t) for t in th_list]
    tmin = th_list[betas.index(min(betas))]
    tmax = th_list[betas.index(max(betas))]
    f.at(200, 230, 3.4)
    _scene(f, tmin, f"원판 {tmin}°: 팔 {min(betas):+.1f}°(위쪽 길)")
    f.label(D, 0, D + 14, 24, "P: 7번 구멍(팔 받침)", "start")
    f.label(0, 0, -8, -26, "O: 3번 구멍(원판 축)", "end")
    f.at(590, 230, 3.4)
    _scene(f, tmax, f"원판 {tmax}°: 팔 {max(betas):+.1f}°(아래쪽 길)")
    f.label(*pin_world(tmax), -20, -26, "원판의 핀(검정)", "end")
    f.arc_arrow(0, 0, 24, 100, 150)
    y = notes(f, 420, [
        "층(뒤 → 앞): 12이 기어 손잡이 → 7칸 빔 → 크랭크 원판(핀이 앞으로) → 고리 홈 팔(홈이 뒤) → 반 부시.",
        "3번 구멍: 3칸 축(손잡이·빔·원판). 7번 구멍: 4칸 축(빔·부시·팔·반 부시). 원판 축 끝이 원판 앞면에서 나오면 팔의 섬에 닿는다.",
        f"원판이 반시계로 돌면 팔은 {min(betas):+.1f}° ~ {max(betas):+.1f}° 사이를 오간다. 핀이 위쪽 반 바퀴일 때 위쪽 길, 아래쪽 반 바퀴일 때 아래쪽 길.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "고리 홈 팔", "1개", arm_groove_layer()), ("print", "크랭크 원판", "1개", disc_plan())])
    out.append(f.save("098-assembly.svg", "098 불규칙 진동 운동 조립 그림"))
    return out
