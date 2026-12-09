# 083 톱니 부채꼴 두 개로 돌리기 — 같은 흔들 축 B 에 달린 톱니 부채꼴 C 두 개가 윗면 톱니 바퀴 D(면 래칫)의 양쪽에서 번갈아 민다.
# 흔들 축을 한쪽으로 흔들면 한 부채꼴이 바퀴 톱니 위를 굴러 밀고, 다른 부채꼴은 거꾸로 가며 톱니 비탈을 타고 들려 넘어간다.
# 어느 쪽으로 흔들어도 바퀴는 한 방향(위에서 보아 반시계)으로 돈다.  설계표: docs/mm507-sheets/083.md
# 크기(설계표 비 그대로): 바퀴 톱니 30(12°), 톱니 고리 피치 반지름 ZR = 28, 부채꼴 피치 반지름 RP = 1.55·ZR = 43.4, 흔들기 ±15.48° → 한 번에 4칸(48°).
# 부채꼴 이 모양은 바퀴 톱니가 굴러 지나가며 깎아 낸 모양(창성)을 계산으로 만든다. 부채꼴의 축 구멍은 위아래로 긴 홈이라
# 십자 축이 돌림을 전하면서도 부채꼴이 들릴 수 있다(책의 네모 키와 긴 구멍). 제 무게 + 흰 고무줄이 부채꼴을 바퀴 쪽으로 누른다(책의 스프링).
# 레고: 7×11 틀을 눕힘(긴 변 구멍 x = 0 … 80 이 y = 0 줄, 짧은 변 구멍 y = 0 … 48). 흔들 축(12칸)은 x 방향, 틀 양 끝 짧은 변(왼변·오른변)
# 1·3번에 핀으로 세운 출력 받침 두 개의 구멍에 걸친다.
# 틀 구멍(holes.py, Studio 자료 39794): 7×11 틀은 네 변 홀수 번만 위아래로 뚫려 있고 짝수 번은 옆 구멍이다. 전에는 바퀴 축을 긴 변 6번,
# 받침 핀을 짧은 변 2번(모두 옆 구멍)에 세로로 꽂았다. 그래서 긴 변 5·7번에 핀으로 3칸 빔(노랑)을 틀 위에 얹고 그 가운데 구멍(x 40)에
# 바퀴 축을 세웠다(바퀴 자리는 그대로, 빔 두께 8 만큼 모든 것이 올라감). 받침 핀은 짧은 변 1·3번(받침 발이 8 mm 길어짐).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 83
NAME = "톱니 부채꼴 두 개로 돌리기"

NZ = 30
PT = 360.0 / NZ           # 12°
ZR = 28.0                 # 톱니 고리 피치 반지름
RP = 1.55 * ZR            # 부채꼴 피치 반지름 43.4
PHI = 15.484              # 흔드는 폭(설계표)
GAIN = RP / ZR
HT = 3.0
RIN, ROUT = 24.0, 32.0
RD, TD, TF = 33.5, 3.8, 4.0
BOSS_R, BOSS_H = 7.0, 8.0
WC = (5 * STUD, 0.0)      # 바퀴 축(틀 좌표 x, y) = 3칸 빔 가운데 구멍
# 눕힌 7×11 틀(긴 변이 x, 앞 긴 변 = 아랫변 y 0). 이 파일은 틀 밑면 z 0, 윗면 T(7.8) — 레고 틀 8 mm 는 −0.2 ~ 7.8 로 본다.
FRAME = HOL.Frame("frame7x11", at=(0.0, 0.0, T - HOL.THICK / 2), i="+y", j="+x")
BEAM_X = (4 * STUD, 6 * STUD)       # 3칸 빔 양 끝 구멍 = 아랫변 5·7번(핀)
Z_BEAM = T                          # 3칸 빔 밑면(틀 위)
HB = 4.0                            # 반 부시 두께
Z_WHEEL = Z_BEAM + STUD + HB
Z_FLOOR = Z_WHEEL + TF
ZB = Z_FLOOR + HT / 2 + RP          # 흔들 축 높이(피치선 = 톱니 가운데 높이)
TS = 5.0                  # 부채꼴 두께
XS = (WC[0] + ZR, WC[0] - ZR)       # 오른쪽·왼쪽 부채꼴 가운데 면 x
HALF = 34.8               # 부채꼴 반각(설계표)
GEN = 33.0                # 이를 깎는 흔들기 범위(±) — 많이 흔들어도 이가 남게
CLR = 0.15
R_TIP = RP + HT / 2 + 0.8
R_IN = RP - HT / 2 - 5.0  # 이 밑 띠 안쪽
HUB_R = 8.0
SLOT_W = 4.9
HORN = 24.0               # 고무줄 거는 뿔 높이
BR_T = 10.0               # 받침 두께(x)
BR_X = (0.0, 10 * STUD)
BR_PINS_Y = (0.0, 2 * STUD)         # 받침 핀 = 왼변·오른변 1·3번(위아래로 뚫린 구멍)
LEVER = (2 * STUD, 3 * STUD)


# ═════════════ 바퀴 ═════════════
def tooth_h(c):
    """반시계 각 c(°): 한 칸 안에서 반시계로 갈수록 낮아지고 칸 끝에서 곧게 솟음(미는 쪽이 곧은 면을 만남)"""
    return HT * (1.0 - (c / PT) % 1.0)


def _ring(phis, r_in, r_out, ztop, zbot):
    n = len(phis)
    V = []
    for i, ph in enumerate(phis):
        c, s = math.cos(math.radians(ph)), math.sin(math.radians(ph))
        V += [(r_in * c, r_in * s, ztop[i]), (r_out * c, r_out * s, ztop[i]), (r_in * c, r_in * s, zbot), (r_out * c, r_out * s, zbot)]
    F = []
    for i in range(n):
        j = (i + 1) % n
        ti, to, bi, bo = 4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3
        tj, toj, bj, boj = 4 * j, 4 * j + 1, 4 * j + 2, 4 * j + 3
        F += [(ti, to, toj), (ti, toj, tj), (bi, boj, bo), (bi, bj, boj), (to, bo, boj), (to, boj, toj), (ti, tj, bj), (ti, bj, bi)]
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(V, np.float32), tri_verts=np.asarray(F, np.uint32)))


@lru_cache(None)
def wheel():
    eps = 0.02
    phis, zt = [], []
    for k in range(NZ):
        for c in (k * PT, k * PT + PT - eps):
            phis.append(c)
            zt.append(TF + tooth_h(c))
    ring = _ring(phis, RIN, ROUT, zt, 2.0)
    disc = CM.prism(Point(0, 0).buffer(RD, 160), 0, TD)
    boss = CM.prism(Point(0, 0).buffer(BOSS_R, 64), 0, BOSS_H)
    holes = unary_union([P.cross_hole()] + [Point(15 * math.cos(math.radians(60 * k)), 15 * math.sin(math.radians(60 * k))).buffer(4.5, 32) for k in range(6)]
                        + [P.round_hole(RIN - 3.5, 0, 2.5)])
    return disc + ring + boss - CM.prism(holes, -1, BOSS_H + 1)


def wheel_top(x, y, psi):
    """틀 좌표 (x, y) 에서 바퀴(반시계로 psi 돈) 윗면 높이. 바퀴 밖이면 −1e9"""
    dx, dy = x - WC[0], y - WC[1]
    r = math.hypot(dx, dy)
    if RIN <= r <= ROUT:
        a = math.degrees(math.atan2(dy, dx)) - psi
        return Z_WHEEL + TF + tooth_h(a)
    if r <= RD:
        return Z_WHEEL + TD
    return -1e9


def obstacle(xc, psi, y0=-34.0, y1=34.0, dy=0.05):
    """부채꼴 판(가운데 x = xc, 두께 TS) 안에서 본 바퀴의 높이 윤곽 → (y, z) 평면 다각형(아래로 채움)"""
    xs = np.linspace(xc - TS / 2, xc + TS / 2, 9)[:, None] - WC[0]
    ys = np.arange(y0, y1 + dy / 2, dy)
    yy = ys[None, :] - WC[1]
    r = np.hypot(xs, yy)
    a = np.degrees(np.arctan2(yy, xs)) - psi
    h = HT * (1.0 - np.mod(a / PT, 1.0))
    z = np.where((r >= RIN) & (r <= ROUT), Z_WHEEL + TF + h, np.where(r <= RD, Z_WHEEL + TD, Z_WHEEL))
    zs = z.max(axis=0)
    pts = [(ys[0], 0.0)] + list(zip(ys.tolist(), zs.tolist())) + [(ys[-1], 0.0)]
    return Polygon(pts).buffer(0)


def _psi_push(side, phi):
    """민 쪽이 side 일 때 바퀴 각: 오른쪽은 흔들기 +, 왼쪽은 흔들기 − 일 때 바퀴가 반시계"""
    return GAIN * phi if side == 0 else -GAIN * phi


def _to_sector(g, phi):
    """(y, z) 평면 모양 g 를 흔들기 phi 인 부채꼴의 제 좌표(B 가 원점, 위가 +)로"""
    return rot(mv(g, 0, -ZB), -phi)


@lru_cache(None)
def sector_teeth_cut(side):
    cuts = []
    for phi in np.arange(-GEN, GEN + 1e-9, 0.25):
        ob = obstacle(XS[side], _psi_push(side, phi))
        cuts.append(_to_sector(ob, phi))
    return unary_union(cuts)


def _slot(lift):
    h = SLOT_W / 2
    return box(-h, -h - lift - 0.6, h, h + 0.3)


LIFT_MAX = 3.9            # 긴 홈이 허락하는 들림(계산한 최대 들림 + 여유보다 커야 — check)


@lru_cache(None)
def sector_plan(side):
    """부채꼴(제 좌표: B 원점, 아래가 이). 피치원 RP"""
    wedge = Polygon([(0, 0)] + [(R_TIP * math.sin(math.radians(a)), -R_TIP * math.cos(math.radians(a))) for a in np.linspace(-HALF, HALF, 80)])
    inner = Point(0, 0).buffer(R_IN, 180)
    band = wedge.difference(inner)
    web = unary_union([LineString([(0, 0), (R_IN * math.sin(math.radians(a)), -R_IN * math.cos(math.radians(a)))]).buffer(3.5, 16) for a in (-HALF + 3, 0, HALF - 3)])
    hub = Point(0, 0).buffer(HUB_R, 64)
    horn = unary_union([box(-3.5, 0, 3.5, HORN), Point(0, HORN).buffer(3.5, 32)]).difference(box(-4, HORN - 1.4, 4, HORN - 0.2).difference(box(-1.6, -10, 1.6, 40)))
    body = unary_union([band, web, hub, horn])
    teeth = body.difference(sector_teeth_cut(side).buffer(CLR, 16))
    teeth = max(polys(teeth), key=lambda p: p.area)
    return teeth.difference(_slot(LIFT_MAX))


def sector_world(side, phi, lift):
    g = sector_plan(side)
    return mv(rot(mv(g, 0, lift), phi), 0, ZB)


def min_lift(side, phi, psi):
    ob = obstacle(XS[side], psi)
    g = sector_plan(side)
    f = lambda L: mv(rot(mv(g, 0, L), phi), 0, ZB)   # noqa: E731
    if f(0.0).intersection(ob).area < 1e-6:
        return 0.0
    lo, hi = 0.0, 6.0
    for _ in range(22):
        m = (lo + hi) / 2
        if f(m).intersection(ob).area > 1e-6:
            lo = m
        else:
            hi = m
    return hi


# ═════════════ 받침 · 지레 ═════════════
def _teardrop(cx, cy, r):
    """구멍 단면(가로 x = 뽑을 때 위)"""
    s = r / math.sqrt(2)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx + s, cy - s), (cx + r * math.sqrt(2), cy), (cx + s, cy + s), (cx, cy)])])


@lru_cache(None)
def bracket_plan():
    """받침 옆모습(y, 높이 z)"""
    foot = box(-5.5, T, BR_PINS_Y[1] + 5.5, T + 12.0)        # 발: 핀 구멍 둘(1·3번)을 덮음
    top = Point(0, ZB).buffer(7.0, 64)
    return unary_union([foot, top]).convex_hull.difference(P.round_hole(0, ZB))


@lru_cache(None)
def bracket_use():
    """쓰는 자세(x = 받침 가운데 면 0, 두께 −5 ~ 5). 아래에서 핀 구멍 2개(핀 반쪽 8 mm)"""
    m = CM.cross_section(bracket_plan()).extrude(BR_T).translate((0, 0, -BR_T / 2))
    m = m.transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]]))           # (y, z, x) → (x, y, z)
    for py in BR_PINS_Y:
        h = CM.cross_section(_teardrop(0, py, P.PIN_D / 2)).extrude(8.3).translate((0, 0, T - 0.01))
        m = m - h
    return m


@lru_cache(None)
def lever_plan():
    g = unary_union([LineString([(0, 0), (0, LEVER[1])]).buffer(5.6, 48), Point(0, 0).buffer(6.5, 48)])
    return g.difference(unary_union([P.cross_hole(), P.round_hole(0, LEVER[0]), P.round_hole(0, LEVER[1])]))


PARTS = [
    dict(file="083-wheel.stl", label="윗면 톱니 바퀴 D(톱니 30)", count=1, make=wheel, probe=None),
    dict(file="083-sector-right.stl", label="톱니 부채꼴 C(오른쪽, 흔들기 + 쪽으로 밂)", count=1,
         make=lambda: CM.prism(sector_plan(0), 0, TS), probe=[(0, -1.5)]),
    dict(file="083-sector-left.stl", label="톱니 부채꼴 C(왼쪽, 흔들기 − 쪽으로 밂)", count=1,
         make=lambda: CM.prism(sector_plan(1), 0, TS), probe=[(0, -1.5)]),
    dict(file="083-bracket.stl", label="흔들 축 받침 — 2개 뽑기", count=2,
         make=lambda: bracket_use().translate((BR_T / 2, 0, -T)).rotate((0, -90, 0)).translate((0, 0, 0)), probe=[]),
    dict(file="083-lever.stl", label="흔들 지레", count=1, make=lambda: CM.prism(lever_plan(), 0, T), probe=[(0, 0), (0, LEVER[0]), (0, LEVER[1])]),
]

GUIDE = dict(
    principle="흔들 축에 톱니 부채꼴 두 개가 바퀴의 오른쪽과 왼쪽 위에 달려 있어요. 두 부채꼴의 톱니는 서로 반대 방향이에요. "
              "지레를 한쪽으로 흔들면 한 부채꼴이 바퀴 톱니 위를 굴러 바퀴를 밀고, 다른 부채꼴은 바퀴와 거꾸로 가면서 톱니 비탈을 타고 들렸다 떨어져요. "
              "반대로 흔들면 둘이 구실을 바꿔요. 그래서 어느 쪽으로 흔들어도 바퀴는 같은 방향으로만 돌아요.",
    lego=[("frame7x11", 1, "받침(눕힘)"), ("beam3_yellow", 1, "바퀴 축 받침"), ("axle3", 1, "바퀴 축"), ("half_bush", 3), ("axle12", 1, "흔들 축"),
          ("pin", 6, "받침 4 · 3칸 빔 2"), ("pin_free", 1, "막대 A"), ("beam9", 1, "막대 A"), ("band_white", 2, "부채꼴 누름")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 앞으로 오게 눕혀 놓아요. 앞 긴 변 구멍을 왼쪽부터 1~11번, 양 끝 짧은 변 구멍을 앞쪽부터 1~7번이라고 해요. 홀수 번만 위아래로 뚫린 구멍이에요.",
        "3칸 빔(노랑)을 앞 긴 변 5~7번 위에 얹고 양 끝 구멍을 검정 핀으로 5번·7번에 꽂아요. 3칸 축(노랑)을 3칸 빔 가운데 구멍에 위에서 꽂고 반 부시 → 바퀴(톱니가 위)를 끼워요.",
        "받침 두 개를 왼쪽·오른쪽 짧은 변 1·3번에 아래에서 검정 핀 2개씩으로 세워요. 두 받침의 위 구멍이 바퀴 위 한 줄에 와요.",
        "12칸 축(빨강)을 왼쪽 받침 밖에서 지레 → 왼쪽 받침 → 반 부시 → 왼쪽 부채꼴 … 오른쪽 부채꼴 → 반 부시 → 오른쪽 받침 순으로 꿰어요. "
        "부채꼴의 긴 홈이 축 위에서 위아래로 미끄러져, 부채꼴이 바퀴 톱니 위에 얹혀요. 흰 고무줄을 뿔 홈과 축(부채꼴 안쪽 옆)에 걸어요.",
        "지레 위 구멍에 9칸 빔(막대 A)을 회색 핀으로 달고, 막대를 앞뒤로 밀고 당겨 봐요.",
    ],
    ask=["지레를 한쪽으로 끝까지 한 번 흔들면 바퀴는 톱니 몇 칸 돌까요? 앞뒤로 한 번씩이면요?",
         "부채꼴 하나를 빼면 바퀴는 어떻게 돌까요? 고무줄을 빼면 무엇이 달라질까요?"],
    note="바퀴는 톱니가 위로, 부채꼴·지레는 넓은 면을 바닥에, 받침은 넓은 면을 바닥에 눕혀 뽑아요(핀 구멍은 물방울 꼴). 모두 지지대가 필요 없어요.",
    common=[],
    simplify=["책의 부채꼴은 앞·뒤에 있지만 여기서는 흔들 축을 틀 긴 변과 나란히 두어 바퀴의 오른쪽·왼쪽 위에 있어요(구실은 같아요).",
              "책의 네모 키와 스프링 대신, 부채꼴 축 구멍을 위아래로 긴 홈(폭 = 십자 축 폭)으로 해 십자 축이 돌림을 전하고, 제 무게와 흰 고무줄이 부채꼴을 눌러요.",
              "바퀴 축은 틀 위에 얹은 3칸 빔이 받쳐요. 흔들 축을 걸 받침 두 개를 뽑아 틀에 세웠고, 책의 크로스헤드·안내 기둥 대신 막대 A(9칸 빔)를 손으로 밀고 당겨요.",
              "부채꼴 이 모양은 바퀴 톱니가 굴러 지나가며 깎은 모양을 계산해 만들었어요(책의 이 수 9개 범위보다 조금 넓게 깎아 많이 흔들어도 물려요)."],
)


# ═════════════ 조립 자리(틀 좌표 입체) · 겹침 검사 ═════════════
LEVER_X = (BR_X[0] - BR_T / 2 - 1.0 - T, BR_X[0] - BR_T / 2 - 1.0)   # 지레 두께 구간 x(왼쪽 받침 바깥)
AX12_X = (LEVER_X[0] - 0.2, LEVER_X[0] - 0.2 + 12 * STUD)            # 12칸 흔들 축
HB_X = ((BR_X[0] + BR_T / 2, BR_X[0] + BR_T / 2 + HB), (BR_X[1] - BR_T / 2 - HB, BR_X[1] - BR_T / 2))   # 흔들 축 반 부시 둘
BEAM9_X = LEVER_X[0] - T / 2 - 0.2     # 9칸 빔(막대 A) 가운데 x
ROD_LEN = 8 * STUD                     # 막대 A 끝 구멍 사이


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 눕힌 틀이라 세로 = z"""
    out = [(f"3칸 빔 핀 {k}번", ("아랫변", k), "z") for k in (5, 7)]
    for side in ("왼변", "오른변"):
        out += [(f"받침 핀 {side} {k}번", (side, k), "z") for k in (1, 3)]
    return out


def to_xyz(m, x0=0.0):
    """(y, z, x) 로 만든 입체(제 x = 두께 0 ~ …) → 틀 좌표 (x0 + 두께, y, z)"""
    return m.transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]], (x0, 0, 0)))


def wheel_world():
    return wheel().translate((WC[0], WC[1], Z_WHEEL))


def rest_lift(side):
    """쉬는 자세(흔들기 0, 바퀴 0)에서 부채꼴이 바퀴 톱니에 얹혀 들린 높이"""
    return min_lift(side, 0.0, 0.0)


def sector_world3(side, phi=0.0, lift=None):
    lift = rest_lift(side) if lift is None else lift
    return to_xyz(CM.cross_section(sector_world(side, phi, lift)).extrude(TS), XS[side] - TS / 2)


def bracket_world(bx):
    return bracket_use().translate((bx, 0, 0))


def lever_world():
    return to_xyz(CM.prism(lever_plan(), 0, T), LEVER_X[0]).translate((0, 0, ZB))


def horn_notch(side, phi=0.0, lift=None):
    """뿔 홈(고무줄을 거는 곳)의 틀 좌표 (y, z)"""
    lift = rest_lift(side) if lift is None else lift
    a = math.radians(phi)
    v = HORN - 0.8 + lift
    return (-v * math.sin(a), ZB + v * math.cos(a))


def _xc(x0, x1, y, z, r, r_in=0.0):
    return SO.tube((x0, y, z), (x1, y, z), r, r_in) if r_in else SO.cylinder((x0, y, z), (x1, y, z), r)


def _zc(xy, z0, z1, r, r_in=0.0):
    return SO.tube((*xy, z0), (*xy, z1), r, r_in) if r_in else SO.cylinder((*xy, z0), (*xy, z1), r)


def beam3_solid():
    m = SO.box((BEAM_X[0] - 4, -4, Z_BEAM), (BEAM_X[1] + 4, 4, Z_BEAM + HOL.THICK))
    for k in range(3):
        m = m - _zc((BEAM_X[0] + STUD * k, 0.0), Z_BEAM - 1, Z_BEAM + HOL.THICK + 1, 2.45)
    return m


def beam9_solid():
    m = SO.box((BEAM9_X - 4, -ROD_LEN - 4, ZB + LEVER[1] - 4), (BEAM9_X + 4, 4, ZB + LEVER[1] + 4))
    for k in range(9):
        m = m - _xc(BEAM9_X - 5, BEAM9_X + 5, -STUD * k, ZB + LEVER[1], 2.45)
    return m


@lru_cache(None)
def solids():
    out = [("틀", SO.frame(FRAME)), ("3칸 빔", beam3_solid())]
    out += [(f"3칸 빔 핀 x{x:.0f}", _zc((x, 0.0), Z_BEAM - STUD, Z_BEAM + STUD, 2.4)) for x in BEAM_X]
    out += [("바퀴 축", _zc(WC, Z_BEAM, Z_BEAM + 3 * STUD, 2.4)), ("바퀴 반 부시", _zc(WC, Z_BEAM + STUD, Z_WHEEL, 3.0, 2.45)),
            ("바퀴", wheel_world())]
    for bx in BR_X:
        out += [(f"받침 x{bx:.0f}", bracket_world(bx))]
        out += [(f"받침 핀 x{bx:.0f} y{py:.0f}", _zc((bx, py), T - STUD, T + STUD, 2.4)) for py in BR_PINS_Y]
    out += [("흔들 축", _xc(*AX12_X, 0.0, ZB, 2.4))]
    out += [(f"흔들 축 반 부시 {k + 1}", _xc(x0, x1, 0.0, ZB, 3.0, 2.45)) for k, (x0, x1) in enumerate(HB_X)]
    out += [("오른쪽 부채꼴", sector_world3(0)), ("왼쪽 부채꼴", sector_world3(1)), ("지레", lever_world())]
    out += [("막대 핀", _xc(LEVER_X[0] - STUD, LEVER_X[0] + STUD, 0.0, ZB + LEVER[1], 2.4)), ("막대 A", beam9_solid())]
    return out


ALLOWED = {("바퀴 축", "바퀴"), ("흔들 축", "지레"), ("막대 핀", "지레")}   # 축이 제 십자 구멍에, 핀이 지레 구멍에


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            (a, ma), (b, mb) = sol[i], sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = SO.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


# ═════════════ 계산 ═════════════
@lru_cache(None)
def simulate(n=96):
    """한 왕복: 흔들기 phi = −PHI·cos θ. 미는 쪽, 바퀴 각, 쉬는 쪽 들림"""
    out = []
    for i in range(n + 1):
        th = 2 * math.pi * i / n
        phi = -PHI * math.cos(th)
        k = 0 if th < math.pi - 1e-9 else 1
        w = th - k * math.pi
        psi = GAIN * PHI * (2 * k - math.cos(w))          # 설계표: 끝에서 빠르기 0 으로 이어짐
        drv = 0 if k == 0 else 1
        idle = 1 - drv
        out.append((th, phi, psi, drv, min_lift(idle, phi, psi)))
    return tuple(out)


def push_clearance(side, n=13):
    """미는 부채꼴과 바퀴 사이 가장 가까운 거리(물림 안), 겹침 넓이"""
    gaps, ovs = [], []
    for phi in np.linspace(-PHI, PHI, n):
        ob = obstacle(XS[side], _psi_push(side, phi))
        sw = sector_world(side, phi, 0.0)
        ovs.append(sw.intersection(ob).area)
        gaps.append(sw.distance(ob))
    return min(gaps), max(ovs)


def check():
    sim = simulate()
    psi0, psih, psi1 = sim[0][2], sim[len(sim) // 2][2], sim[-1][2]
    adv1, adv2 = psih - psi0, psi1 - psih
    mono = min(b[2] - a[2] for a, b in zip(sim[:-1], sim[1:]))
    lifts = [e[4] for e in sim]
    lmax = max(lifts)
    gR, oR = push_clearance(0)
    gL, oL = push_clearance(1)
    # 지레를 붙잡고 바퀴를 손으로 돌려 보기: 거꾸로(시계)는 앉은 부채꼴의 곧은 면에 곧 걸리고, 앞으로(반시계)는 부채꼴이 들려 넘어감
    sw = sector_world(0, 0.0, 0.0)
    back = 0.0
    for d in np.arange(0.0, 12.0, 0.05):
        if sw.intersection(obstacle(XS[0], -d)).area > 1e-4:
            back = d
            break
    fwd_lift = max(min_lift(0, 0.0, d) for d in np.arange(0.0, PT, 1.0))
    sp = sector_plan(0)
    slot_wall = sp.exterior.distance(_slot(LIFT_MAX))
    ring_cover = min(abs(x - WC[0]) for x in XS) - TS / 2 >= RIN and max(abs(x - WC[0]) for x in XS) + TS / 2 <= ROUT
    br_gap = (WC[0] - RD) - (BR_X[0] + BR_T / 2)
    wall_br = min(BR_T / 2 - P.PIN_D / 2, min_wall(bracket_plan()))
    wall_lv = min_wall(lever_plan())
    th = thin_area(sp.intersection(Point(0, 0).buffer(RP - HT / 2 - 0.3, 180)), 2.0)
    bad_ov, worst_ov, nov = overlaps()
    ax3_top = Z_BEAM + 3 * STUD
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(쉬는 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("바퀴 축(3칸): 3칸 빔 → 반 부시 → 바퀴 허브를 꿰뚫음(위로 조금 나옴)", Z_WHEEL + BOSS_H - 6 <= ax3_top <= Z_WHEEL + BOSS_H + 6,
         f"축 끝 z {ax3_top:.1f}, 바퀴 허브 z {Z_WHEEL:.1f}~{Z_WHEEL + BOSS_H:.1f}"),
        ("흔들 축(12칸): 지레 바깥 면 ~ 오른쪽 받침 속", AX12_X[0] <= LEVER_X[0] and BR_X[1] - BR_T / 2 + 2 <= AX12_X[1] <= BR_X[1] + BR_T / 2,
         f"x {AX12_X[0]:.1f} ~ {AX12_X[1]:.1f} (오른쪽 받침 {BR_X[1] - BR_T / 2:.0f}~{BR_X[1] + BR_T / 2:.0f})"),
        ("한 번 흔들 때 바퀴가 도는 각(오른쪽으로 / 왼쪽으로)", abs(adv1 - 4 * PT) < 0.01 and abs(adv2 - 4 * PT) < 0.01,
         f"{adv1:.1f}° / {adv2:.1f}° = 톱니 {adv1 / PT:.0f}칸 + {adv2 / PT:.0f}칸, 한 왕복 {psi1 - psi0:.0f}°(톱니 {(psi1 - psi0) / PT:.0f}칸)"),
        ("어느 쪽으로 흔들어도 바퀴는 반시계로만(줄지 않음)", mono >= -1e-9, f"가장 작은 변화 {mono:+.3f}°, 흔들기 끝에서만 잠깐 멈춤"),
        ("빠르기 비: 미는 동안 바퀴 각 = 1.55 × 흔들기 각(피치원 굴림)", abs(GAIN - 1.55) < 1e-9, f"RP {RP:.1f} : ZR {ZR:.0f} = {GAIN:.2f}"),
        ("미는 부채꼴 ~ 바퀴 톱니: 겹침 없음, 틈", max(oR, oL) < 1e-4 and min(gR, gL) >= 0.1, f"오른쪽 틈 {gR:.2f}, 왼쪽 틈 {gL:.2f} mm, 겹침 {max(oR, oL):.5f} mm²"),
        ("쉬는 부채꼴은 들려 넘어감(긴 홈이 허락하는 들림 안)", lmax <= LIFT_MAX - 0.3, f"들림 0 ~ {lmax:.2f} mm (톱니 {HT}, 홈 여유 {LIFT_MAX}) — 한 번 흔들 때 4번 딸깍"),
        ("멈춤쇠 구실: 지레를 붙잡고 바퀴를 거꾸로 돌리면 곧 걸림, 앞으로는 들려 넘어감", 0.0 < back < 2.0 and 0.5 < fwd_lift <= LIFT_MAX,
         f"거꾸로 {back:.2f}° 에서 걸림 / 앞으로 돌리면 부채꼴이 {fwd_lift:.2f} mm 들림"),
        ("부채꼴이 톱니 고리 위에 놓임(두께 전체)", ring_cover, f"부채꼴 면 x = 바퀴 축 ± {ZR:.0f} ± {TS / 2}, 고리 {RIN:.0f}~{ROUT:.0f}"),
        ("바퀴 ~ 받침", br_gap >= 1.0, f"{br_gap:.1f} mm"),
        ("살 두께: 부채꼴 축 홈 둘레 / 받침 핀 구멍 / 지레", min(slot_wall, wall_br, wall_lv) >= 2.0, f"{slot_wall:.2f} / {wall_br:.2f} / {wall_lv:.2f} mm"),
        ("부채꼴 이 밑 띠·뿔·살에 2 mm 보다 얇은 곳(이 빼고)", th < 0.5, f"{th:.2f} mm²"),
    ]


# ═════════════ 그림 ═════════════
def _side(f, side, phi, psi, lift, title):
    """부채꼴 판을 정면(x 방향)에서 본 모습(y, z)"""
    f.lego(box(-3.6 - 40, 0, 3.6 + 40, T), "frame7x11", 0.5, 0.8, dash="4 2")
    ob = obstacle(XS[side], psi, -36, 36, 0.1)
    f.printed(ob.intersection(box(-36, Z_WHEEL, 36, 40)), 0.9)
    f.printed(sector_world(side, phi, lift), 1.0, "hp2")
    f.axle(0, ZB, phi, key="axle12")
    f.text(f.xy(0, 0)[0], f.oy + 24, title, "s", px=True)


def draw():
    out = []
    f = Fig(900, 620)
    f.text(20, 32, "083 톱니 부채꼴 두 개로 돌리기 — 바퀴 1, 부채꼴 2(오른쪽·왼쪽), 받침 2, 지레 1", "h", "start", px=True)
    f.at(130, 220, 2.4)
    wp = Point(0, 0).buffer(RD, 128).difference(P.cross_hole())
    f.printed(wp)
    for k in range(NZ):
        a = k * PT
        f.line(RIN * math.cos(math.radians(a)), RIN * math.sin(math.radians(a)), ROUT * math.cos(math.radians(a)), ROUT * math.sin(math.radians(a)), "lead")
    f.text(0, -RD - 10, f"바퀴 D(위에서): 윗면 톱니 {NZ}, 지름 {2 * RD:.0f}", "s")
    f.arc_arrow(0, 0, RD + 4, 200, 250)
    for side, ox, nm in ((0, 360, "오른쪽 부채꼴"), (1, 560, "왼쪽 부채꼴")):
        f.at(ox, 175, 2.4)
        f.printed(sector_plan(side), 1.0, "hp2")
        f.path(Point(0, 0).buffer(RP, 180).intersection(box(-40, -50, 40, -20)).boundary.buffer(0.25), C["red"], C["red"], 0.3)
        f.text(0, -RP - 12, nm, "t")
    f.at(360, 175, 2.4)
    f.label(0, HORN - 1, 14, HORN + 4, "고무줄 거는 뿔", "start", cls="s")
    f.label(1.5, -2.5, 14, 6, "위아래로 긴 홈(십자 축)", "start", cls="s")
    f.at(770, 320, 2.2)
    f.printed(bracket_plan())
    for py in BR_PINS_Y:
        f.path(box(py - 2.55, T, py + 2.55, T + 8.3), "#ffffff", C["red"], 1.0, dash="3 2")
    f.text(4, T - 7, "받침(옆) — 2개", "s")
    f.at(830, 200, 2.2)
    f.printed(lever_plan(), 1.0, "hp2")
    f.text(0, -10, "지레", "s")
    notes(f, 470, [
        f"부채꼴 피치원 {RP:.1f} = 톱니 고리 피치원 {ZR:.0f} × 1.55 → 미는 동안 바퀴는 흔들기 각의 1.55배.",
        "빨간 호 = 피치원(바퀴 톱니 위를 미끄럼 없이 구르는 원). 두 부채꼴은 서로 거울 모양(톱니 방향이 반대). 축 구멍이 위아래로 긴 홈이라 쉬는 쪽이 들려 넘어가요.",
        "부채꼴 이 모양은 바퀴 톱니가 굴러 지나가며 깎아 낸 자리(계산)예요.",
    ])
    out.append(f.save("083-parts.svg", "083 톱니 부채꼴 두 개로 돌리기 부품 그림"))

    sim = simulate()
    f = Fig(900, 1080)
    f.text(20, 32, "083 조립 — 7×11 틀(눕힘) 긴 변 5·7번 = 3칸 빔(가운데 = 바퀴 축), 짧은 변 1·3번 = 받침 두 개, 12칸 흔들 축", "h", "start", px=True)
    # 위에서
    f.at(70, 330, 3.2)
    fr, bot, left, right, top = frame(11, 7, 0, 0)
    f.lego(fr, "frame7x11", 0.5, 0.9, dash="4 2")
    f.lego(box(BEAM_X[0] - 3.6, -3.6, BEAM_X[1] + 3.6, 3.6), "beam3_yellow", 0.9, 0.9)
    f.printed(mv(Point(0, 0).buffer(RD, 128), *WC), 0.6)
    for k in range(NZ):
        a = k * PT
        f.line(WC[0] + RIN * math.cos(math.radians(a)), RIN * math.sin(math.radians(a)), WC[0] + ROUT * math.cos(math.radians(a)), ROUT * math.sin(math.radians(a)), "lead")
    for bx in BR_X:
        f.printed(box(bx - BR_T / 2, -5.5, bx + BR_T / 2, BR_PINS_Y[1] + 5.5), 0.9)
    for xs in XS:
        f.printed(box(xs - TS / 2, -RP * 0.6, xs + TS / 2, RP * 0.6), 0.95, "hp2")
    f.lego(box(AX12_X[0], -2.4, AX12_X[1], 2.4), "axle12", 0.9, 0.8)
    f.printed(box(LEVER_X[0], -6.5, LEVER_X[1], 6.5), 0.95)
    f.axle(*WC, 0, key="axle3")
    hole_numbers(f, bot, dy=-6.5)
    hole_numbers(f, left[:3], dx=-7.0, dy=-1.5)
    f.arc_arrow(WC[0], 0, RD + 3, 200, 250)
    f.label(XS[0], RP * 0.6, 70, 52, "오른쪽 부채꼴", "start", cls="s")
    f.label(XS[1], RP * 0.6, 4, 52, "왼쪽 부채꼴", "middle", cls="s")
    f.label(-10, 6.5, -6, 30, "지레", "middle", cls="s")
    f.text(f.xy(40, 0)[0], 120, f"위에서 본 모습(흔들 축 = 틀 긴 변 위, 높이 {ZB:.0f})", "t", px=True)
    # 옆에서: 흔들기 + 끝 쪽으로 가는 중
    e = max(sim[: len(sim) // 2], key=lambda q: q[4])
    f.at(170, 740, 2.6)
    _side(f, 0, e[1], e[2], 0.0, f"오른쪽 부채꼴: 바퀴를 밀며 굴러감(흔들기 {e[1]:+.0f}°)")
    f.at(560, 740, 2.6)
    _side(f, 1, e[1], e[2], e[4], f"왼쪽 부채꼴: 거꾸로 가며 {e[4]:.1f} mm 들려 넘어감")
    y = notes(f, 815, [
        "흔들 축 차례(왼쪽부터): 지레 → 왼쪽 받침 → 반 부시 → 왼쪽 부채꼴 → (빈 곳) → 오른쪽 부채꼴 → 반 부시 → 오른쪽 받침(축 끝이 받침 구멍 속).",
        "부채꼴의 긴 홈이 십자 축에 끼워져 함께 흔들리면서도 위아래로 미끄러져요. 흰 고무줄: 뿔 홈 ↔ 축(부채꼴 안쪽 옆).",
        "옆모습은 부채꼴 판 자리에서 본 것(틀 짧은 변 쪽에서). 오른쪽으로 흔들면 오른쪽 부채꼴이, 왼쪽으로 흔들면 왼쪽 부채꼴이 밀어요.",
    ])
    f.table(20, y + 8, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "바퀴 D", "1개", wp), ("print", "부채꼴(오른쪽)", "1개", sector_plan(0)), ("print", "부채꼴(왼쪽)", "1개", sector_plan(1)),
             ("print", "받침", "2개", bracket_plan()), ("print", "지레", "1개", lever_plan())])
    out.append(f.save("083-assembly.svg", "083 톱니 부채꼴 두 개로 돌리기 조립 그림"))
    return out
