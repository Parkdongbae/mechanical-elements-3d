# 456 캐리의 회전 펌프 — 고정된 하트 모양 홈 캠을 따라, 도는 드럼의 피스톤 둘이 나왔다 들어간다(물 없이 움직임만).
# 설계표: docs/mm507-sheets/456.md (드럼 각 a 에서 피스톤 핀 중심 반지름 ρ(a) = R0 + e(a), e 는 E 앞에서 0, 나머지에서 h)
# 책상에 눕혀 위에서 본다(위에서 본 모습 = 책의 정면 단면). 드럼은 위에서 볼 때 시계 방향으로 돈다.
#
# 틀 구멍(Studio 부품 자료 39790 으로 확인): 눕힌 11×15 틀은 네 변 홀수 번만 위아래로 뚫린 구멍, 짝수 번은 옆 구멍이다.
# 그래서 15칸 빔은 틀 짧은 변(왼변·오른변, 앞쪽부터 1~11번)의 7번(홀수, 위아래 구멍)에 핀으로 꽂는다.
# 빔 줄(y 0)은 그대로 두고 틀을 앞으로 한 칸(8 mm) 옮겨 놓은 셈(틀 y −48 ~ 32) — 몸통·드럼 자리는 그대로.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL      # H 는 피스톤 드나드는 길이라 다른 이름으로
import parts as P
from draw import *  # noqa: F401,F403

NO = 456
NAME = "캐리의 회전 펌프(하트 모양 홈 캠)"

R_D = 30.0           # 드럼 반지름
H = 8.0              # 피스톤이 드나드는 길이
GAP = 0.4            # 피스톤 끝 ↔ 방 벽, 드럼 ↔ E 막이 틈
R_W = R_D + H + GAP  # 방 안벽 반지름 38.4
R_OUT = R_W + 4.0    # 몸통 바깥 42.4
R0 = 13.0            # 홈 가운데 선: 피스톤이 다 들어갔을 때 핀 중심 반지름
GW = 2.65            # 홈 반폭(핀 Ø4.8 + 틈 0.25)
PIN_R = 2.4
FLOOR, DEPTH = 2.0, 8.6     # 홈 바닥 두께, 홈 깊이(핀이 8 mm 나옴)
BASE = FLOOR + DEPTH        # 홈 판 두께 10.6 (= 피스톤·드럼이 미끄러지는 면)
WALL_H = BASE + 0.4 + T + 0.4   # 벽 높이 19.2
E_HALF = 8.0                # E 막이 반폭(각, −90° 둘레)
DWELL = (-110.0, -70.0)     # 피스톤이 다 들어가 있는 구간
RAMP = 40.0                 # 들고 나는 구간
PW, PIN_IN = 9.2, 4.8       # 피스톤 폭, 핀 중심~안쪽 끝
SLOT_W, SLOT_R0 = 9.6, 7.5  # 드럼 홈 폭, 홈 시작 반지름
EAR_X = 48.0                # 몸통 귀 핀 구멍(축에서 ±48 = 15칸 빔 2번·14번)
PORT_L, PORT_M = -112.0, -68.0   # 들어가는 구멍 L, 나가는 구멍 M(각)


def e_of(a):
    """피스톤이 나온 길이(드럼에 대한 각이 아니라 몸통에 고정된 각 a, 도)"""
    a = (a + 180.0) % 360.0 - 180.0
    lo, hi = DWELL
    if lo <= a <= hi:
        return 0.0
    if hi < a < hi + RAMP:
        return H * (1 - math.cos(math.pi * (a - hi) / RAMP)) / 2
    if lo - RAMP < a < lo:
        return H * (1 - math.cos(math.pi * (lo - a) / RAMP)) / 2
    return H


def rho(a):
    return R0 + e_of(a)


def centerline():
    return [(rho(a) * math.cos(math.radians(a)), rho(a) * math.sin(math.radians(a))) for a in np.linspace(-180, 180, 1441)[:-1]]


@lru_cache(None)
def groove():
    from shapely.geometry import LinearRing
    return LinearRing(centerline()).buffer(GW, 32)


def ears():
    return unary_union([unary_union([Point(sx * EAR_X, 0).buffer(5.0, 48), Point(sx * (R_OUT - 3), 0).buffer(5.0, 48)]).convex_hull
                        for sx in (1, -1)])


def ear_holes():
    return unary_union([P.round_hole(sx * EAR_X, 0) for sx in (1, -1)])


def outline():
    return unary_union([Point(0, 0).buffer(R_OUT, 180), ears()])


def e_block():
    """E 막이: 벽에서 드럼 가까이까지 들어온 덩이"""
    ring = Point(0, 0).buffer(R_OUT - 0.5, 180).difference(Point(0, 0).buffer(R_D + GAP, 180))
    wedge = Polygon([(0, 0)] + [(60 * math.cos(math.radians(a)), 60 * math.sin(math.radians(a)))
                                for a in np.linspace(-90 - E_HALF, -90 + E_HALF, 17)])
    return ring.intersection(wedge)


def port(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return rot(box(R_W - 1, -2.5, R_OUT + 1, 2.5), a)


@lru_cache(None)
def wall_plan():
    w = Point(0, 0).buffer(R_OUT, 180).difference(Point(0, 0).buffer(R_W, 180))
    w = unary_union([w, e_block()]).difference(unary_union([port(PORT_L), port(PORT_M)]))
    # 바깥을 0.2 줄여 아래층 둘레와 꼭짓점이 겹치지 않게(그대로 두면 STL 이 물 샐 틈 없는 겉면이 안 됐다)
    return w.intersection(Point(0, 0).buffer(R_OUT - 0.2, 360))


def floor_plan():
    return outline().difference(P.round_hole()).difference(ear_holes())


@lru_cache(None)
def groove_plan():
    return floor_plan().difference(groove())


def _housing_make():
    return CM.layers([(floor_plan(), 0, FLOOR), (groove_plan(), FLOOR, BASE), (wall_plan(), BASE, WALL_H)])


@lru_cache(None)
def drum_plan():
    slot = box(SLOT_R0, -SLOT_W / 2, R_D + 1, SLOT_W / 2)
    return Point(0, 0).buffer(R_D, 180).difference(unary_union([slot, rot(slot, 180)])).difference(P.cross_hole())


@lru_cache(None)
def piston_body():
    """피스톤(핀 구멍 중심이 원점, +x 가 바깥). 바깥 끝은 다 나왔을 때 방 벽과 같은 둥근 면"""
    L = R_D - R0          # 핀 중심~바깥 끝 17
    rect = box(-PIN_IN, -PW / 2, L + 2, PW / 2)
    end = Point(L - (R_W - GAP), 0).buffer(R_W - GAP, 360)
    return rect.intersection(end)


def piston_plan():
    return piston_body().difference(P.round_hole())


def piston_at(a):
    """몸통 각 a 에 놓인 피스톤(구멍 없는 겉모양)"""
    return rot(mv(piston_body(), rho(a), 0), a)


PARTS = [
    dict(file="456-housing.stl", label="몸통(하트 홈 캠 + 방 벽 + E 막이)", count=1, make=_housing_make,
         probe=[(0, 0), (EAR_X, 0), (-EAR_X, 0)]),
    dict(file="456-drum.stl", label="드럼(피스톤 홈 둘)", count=1, make=lambda: CM.layers([(drum_plan(), 0, T)]), probe=None),
    dict(file="456-piston.stl", label="피스톤", count=2, make=lambda: CM.layers([(piston_plan(), 0, T)]), probe=[(0, 0)]),
]


# ── 조립 자리(단계 그림·겹침 검사용): 레고 실제 두께로, 틀 윗면 z 0(밑면 −8 = 책상), 빔 z 0~8 ──
FRAME = HOL.Frame("frame11x15", at=(56.0, -48.0, -4.0), i="+y", j="-x")   # 눕힌 11×15 틀, 긴 변이 x, 왼변 7번 = (−56, 0)
FR_T = 8.0
BEAM_X = [-56.0 + STUD * k for k in range(15)]   # 15칸 빔 구멍 1~15번 (y 0, z 0~8)
HZ = 8.0                       # 몸통 바닥(빔 윗면)
RZ = HZ + BASE                 # drum·피스톤 바닥(홈 판 윗면에 얹힘) 18.6
Z_BUSH = (RZ + T, RZ + T + 8.0)
Z_G12 = (Z_BUSH[1], Z_BUSH[1] + 8.0)
AX6 = (0.0, 6 * STUD)          # 6칸 축: 아래 끝 = 빔 밑면(틀 안쪽 빈 곳 위), 위 끝 48 — 12이 기어 위로 조금 나옴
PH = T                         # 핀 반 길이(실제 핀은 한 칸 두께만큼 들어감)


def housing_at():
    return _housing_make().translate((0.0, 0.0, HZ))


def drum_at(d):
    return CM.layers([(drum_plan(), 0, T)]).rotate((0, 0, d)).translate((0.0, 0.0, RZ))


def piston_solid_at(a):
    """몸통 각 a 에 놓인 피스톤(핀 구멍 있음), 바닥 z 18.6"""
    return CM.layers([(rot(mv(piston_plan(), rho(a), 0), a), RZ, RZ + T)])


def piston_pin_at(a):
    """피스톤 핀 가운데(틀 좌표): 반은 피스톤, 반은 아래 홈 속"""
    return (rho(a) * math.cos(math.radians(a)), rho(a) * math.sin(math.radians(a)), RZ)


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("15칸 빔 1번 핀", (BEAM_X[0], 0.0), "z"), ("15칸 빔 15번 핀", (BEAM_X[14], 0.0), "z")]


def _cyl(p, d, a, b, r, r_in=0.0):
    """축 방향 d('x'|'y'|'z'), 축이 점 p 를 지나고 축 위 구간 a~b, 반지름 r(r_in 이면 관)"""
    c = mf.Manifold.cylinder(b - a, r, r, 48).translate((0, 0, a))
    if r_in > 0:
        c = c - mf.Manifold.cylinder(b - a + 2, r_in, r_in, 32).translate((0, 0, a - 1))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]], "y": [[0, 1, 0], [0, 0, 1], [1, 0, 0]]}[d]
    q = list(p)
    q["xyz".index(d)] = 0.0
    return c.transform(CM.mat(M, q))


def _box(x0, y0, z0, x1, y1, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def frame_solid():
    """눕힌 11×15 틀(z −8 ~ 0) — 구멍은 Studio 자료 방향대로만 뚫는다"""
    a, b = FRAME.xyz(0, 0), FRAME.xyz(FRAME.nx - 1, FRAME.ny - 1)
    x0, x1 = sorted((a[0], b[0]))
    y0, y1 = sorted((a[1], b[1]))
    m = _box(x0 - 4, y0 - 4, -FR_T, x1 + 4, y1 + 4, 0.0) - _box(x0 + 4, y0 + 4, -FR_T - 1, x1 - 4, y1 - 4, 1.0)
    for i in range(FRAME.nx):
        for j in range(FRAME.ny):
            d = FRAME.dir(i, j)
            if d:
                c = FRAME.xyz(i, j)
                k = "xyz".index(d)
                m = m - _cyl(c, d, c[k] - 5, c[k] + 5, 2.45)
    return m


def beam_solid():
    m = _box(-59.6, -3.6, 0.0, 59.6, 3.6, 8.0)
    for x in BEAM_X:
        m = m - _cyl((x, 0, 0), "z", -1, 9, 2.45)
    return m


@lru_cache(None)
def static_solids():
    return [("틀", frame_solid()), ("15칸 빔", beam_solid()),
            ("빔 1번 핀", _cyl((BEAM_X[0], 0, 0), "z", -PH, PH, 2.4)), ("빔 15번 핀", _cyl((BEAM_X[14], 0, 0), "z", -PH, PH, 2.4)),
            ("귀 핀 왼쪽", _cyl((-EAR_X, 0, 0), "z", HZ - PH, HZ + PH, 2.4)), ("귀 핀 오른쪽", _cyl((EAR_X, 0, 0), "z", HZ - PH, HZ + PH, 2.4)),
            ("6칸 축", _cyl((0, 0, 0), "z", *AX6, 2.4)), ("몸통", housing_at()),
            ("부시", _cyl((0, 0, 0), "z", *Z_BUSH, 3.6, 2.45)), ("12이 기어", _cyl((0, 0, 0), "z", *Z_G12, 6.8, 2.45))]


def moving_solids(d):
    out = [("드럼", drum_at(d))]
    for k, a in enumerate((d, d + 180.0)):
        out.append((f"피스톤 {k + 1}", piston_solid_at(a)))
        out.append((f"피스톤 핀 {k + 1}", _cyl(piston_pin_at(a), "z", RZ - PH, RZ + PH, 2.4)))
    return out


ALLOWED = {("6칸 축", "드럼")}   # 축이 제 십자 구멍에 들어간 것


def overlaps(angles=range(0, 360, 45)):
    """멈춘 부품끼리 한 번, 도는 부품(드럼·피스톤·피스톤 핀)은 45° 마다 모든 부품과"""
    st = static_solids()
    bad, worst, n = [], 0.0, 0

    def one(a, ma, b, mb, tag=""):
        nonlocal worst, n
        if (a, b) in ALLOWED or (b, a) in ALLOWED:
            return
        v = (ma ^ mb).volume()
        n += 1
        worst = max(worst, v)
        if v > 0.05:
            bad.append(f"{a}↔{b}{tag} {v:.2f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for d in angles:
        mv_ = moving_solids(float(d))
        for i in range(len(mv_)):
            for j in range(i + 1, len(mv_)):
                one(*mv_[i], *mv_[j], f"({d}°)")
            for s in st:
                one(*mv_[i], *s, f"({d}°)")
    return bad, worst, n


GUIDE = dict(
    principle="몸통 바닥에 하트 모양 홈이 파여 있고, 드럼의 홈 속 피스톤 두 개는 핀으로 이 홈을 따라가요. 드럼을 돌리면 피스톤이 홈 모양대로 나왔다 들어가요. "
              "E 막이 앞에서는 쏙 들어가 지나가고, 나머지 자리에서는 방 벽까지 나와서 앞에 있는 물을 M 으로 밀고 뒤로는 L 에서 물을 끌어와요.",
    lego=[("frame11x15", 1, "바닥"), ("beam15", 1, "가로 받침"), ("pin", 6), ("axle6", 1), ("bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 책상에 눕혀요(긴 변이 가로). 15칸 빔(검정)을 틀 위에 가로로 얹고, 빔의 1번 구멍을 틀 왼변 7번 구멍에, 15번 구멍을 오른변 7번 구멍에 핀(검정)으로 꽂아요. 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~11번이고, 홀수 번만 위아래로 뚫려 있어요(짝수 번은 옆으로 뚫린 구멍).",
        "몸통을 홈과 벽이 위로 오게 빔 위에 얹고, 양옆 귀의 구멍을 빔 2번·14번 구멍에 핀(검정)으로 꽂아요. E 막이(벽이 안으로 두툼하게 들어온 곳)가 앞(내 쪽)에 오게 해요.",
        "피스톤 두 개의 구멍에 핀(검정)을 반만 꽂아 아래로 8 mm 나오게 해요. 6칸 축(빨강)을 몸통 가운데 구멍으로 빔 8번 구멍까지 꽂아 아래 끝을 빔 밑면에 맞추고, 드럼을 축에 끼워 몸통 안 홈 판 위에 얹어요.",
        "드럼의 두 홈에 피스톤을 둥근 끝이 바깥을 보게 넣으면서, 아래로 나온 핀을 하트 홈에 넣어요. E 앞에 오는 피스톤은 쏙 들어간 자리, 반대쪽은 다 나온 자리예요.",
        "축 위에 부시(연회색)와 12이 기어(검정)를 끼워 손잡이로 써요. 위에서 볼 때 시계 방향으로 고르게 돌리며 피스톤이 E 앞에서 들어갔다 다시 나오는 것을 봐요.",
    ],
    ask=["피스톤 하나가 E 막이 앞을 지나며 쏙 들어가 있을 때, 다른 피스톤은 어디에 있고 얼마나 나와 있을까요?",
         "드럼이 시계 방향으로 돌 때, 피스톤 앞에 있던 물은 L 과 M 가운데 어느 구멍으로 나가야 할까요? 거꾸로 돌리면 어떻게 될까요?"],
    note="몸통은 바닥판이 프린터 바닥에, 홈과 벽이 위로 오게 뽑아요. 드럼·피스톤도 눕혀서. 모두 지지대가 필요 없어요. 피스톤 2개를 뽑아요.",
    common=[],
    simplify=["물 없이 움직임만 보여요. 앞 유리 덮개와 흡입관 F·배출관 H 는 없고, 몸통 벽에 낸 홈 두 개(L·M)로 물이 들어가고 나가는 자리만 보여요.",
              "책 그림의 캠은 몸통 앞에 붙어 있지만, 여기서는 몸통 바닥에 홈으로 팠어요. 피스톤 핀이 홈을 따라가는 원리는 같아요.",
              "피스톤이 레고 핀을 품을 만큼 넓어서(폭 9.2 mm), E 앞에서 다 들어가 있는 구간을 책의 30° 보다 넓은 40° 로 잡았어요. 들고 나는 구간은 설계표대로 40° 씩이에요.",
              "책상에 눕혀 위에서 봐요. 세우면 피스톤이 홈에서 빠질 수 있어서예요(빠지지 않게 하는 덮개가 없음)."],
)


# ── 계산 ─────────────────────────────────────────────
def check():
    wall = wall_plan()
    gr = groove()
    dmin_wall, dmin_drum, worst_pin, worst_ov, pp_min = 9e9, 9e9, 0.0, 0.0, 9e9
    out_gap = []
    always_one = True
    for a10 in range(0, 3600, 5):
        d = a10 / 10.0
        p1, p2 = piston_at(d), piston_at(d + 180)
        drum = rot(drum_plan(), d)
        for a, p in ((d, p1), (d + 180, p2)):
            worst_ov = max(worst_ov, p.intersection(wall).area)
            dmin_wall = min(dmin_wall, p.distance(wall))
            dmin_drum = min(dmin_drum, p.distance(drum))
            worst_ov = max(worst_ov, p.intersection(drum).area)
            pin = Point(rho(a) * math.cos(math.radians(a)), rho(a) * math.sin(math.radians(a))).buffer(PIN_R, 32)
            worst_pin = max(worst_pin, pin.difference(gr).area)
            if e_of(a) >= H - 1e-9:
                out_gap.append(p.distance(wall))
        pp_min = min(pp_min, p1.distance(p2))
        always_one &= (e_of(d) >= H - 1e-9) or (e_of(d + 180) >= H - 1e-9)
    # 압력각(홈이 핀을 미는 방향과 반지름 방향 사이의 기울기): tan = dρ/(ρ·dθ)
    pa = max(math.degrees(math.atan(abs(rho(a + 0.05) - rho(a - 0.05)) / (rho(a) * math.radians(0.1)))) for a in np.arange(-180, 180, 0.25))
    island = min(polys(groove_plan()), key=lambda q: q.distance(Point(0, 0)))
    w_island = min_wall(island)
    ch = P.cross_hole()
    drum_hub = SLOT_R0 - 2.45
    pw = min_wall(piston_plan())
    e_drum = Point(0, 0).buffer(R_D, 180).distance(e_block())
    stroke = max(e_of(a) for a in range(-180, 180)) - min(e_of(a) for a in range(-180, 180))
    in_slot = min(R_D - (rho(a) + -PIN_IN) for a in range(-180, 180))
    bad_ov, worst_ov3, nov = overlaps()
    return [
        FRAME.check_row(inserts()),     # 세로로 꽂는 핀은 위아래 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(드럼 45° 마다)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("6칸 축: 빔 밑면 ~ 12이 기어 위", AX6[0] >= 0.0 and AX6[1] >= Z_G12[1],
         f"축 z {AX6[0]:.0f} ~ {AX6[1]:.0f}: 빔 → 몸통 {HZ:.0f}~{HZ + BASE:.1f} → 드럼 {RZ:.1f}~{RZ + T:.1f} → 부시 → 12이 기어 {Z_G12[0]:.1f}~{Z_G12[1]:.1f}"),
        ("피스톤 핀 아래 끝 ~ 홈 바닥 / 핀 위 끝 ~ 피스톤 윗면", RZ - PH - (HZ + FLOOR) >= 0.4 and PH <= T + 0.2,
         f"{RZ - PH - (HZ + FLOOR):.1f} mm / 핀 반 길이 {PH} = 피스톤 두께 {T}"),
        ("피스톤 ↔ 방 벽·E 막이 겹침 0(0.5° 마다 한 바퀴)", worst_ov < 1e-6, f"겹친 넓이 최대 {worst_ov:.5f} mm², 가장 가까울 때 {dmin_wall:.2f} mm"),
        ("다 나온 피스톤 끝 ↔ 방 벽 틈", 0.2 <= min(out_gap) and max(out_gap) <= 0.6, f"{min(out_gap):.2f}~{max(out_gap):.2f} mm"),
        ("피스톤 ↔ 드럼 홈 옆 틈(겹침 0)", dmin_drum >= 0.15, f"{dmin_drum:.2f} mm"),
        ("핀이 늘 하트 홈 안에 있음", worst_pin < 1e-4, f"홈 밖 넓이 최대 {worst_pin:.5f} mm²"),
        ("피스톤 둘 가운데 하나는 늘 벽까지 나와 있음", always_one, "드럼 한 바퀴 0.5° 마다"),
        ("피스톤 드나드는 길이", abs(stroke - H) < 1e-9, f"{stroke:.1f} mm (E 앞 0 ↔ 벽까지 {H:.0f})"),
        ("두 피스톤 사이", pp_min >= 1.0, f"가장 가까울 때 {pp_min:.1f} mm"),
        ("드럼 ↔ E 막이 틈", 0.3 <= e_drum <= 0.6, f"{e_drum:.2f} mm"),
        ("가장 나왔을 때도 피스톤이 드럼 홈에 걸친 길이", R_D - (R0 + H - PIN_IN) >= 10, f"{R_D - (R0 + H - PIN_IN):.1f} mm"),
        ("홈 기울기(압력각) 60° 미만 — 핀이 걸리지 않음", pa < 60, f"최대 {pa:.1f}°"),
        ("살 두께: 홈 안쪽 섬(축 구멍 둘레)", w_island >= 2.0, f"{w_island:.2f} mm"),
        ("살 두께: 몸통 벽·귀 구멍 둘레", R_OUT - 0.2 - R_W >= 2.0 and min_wall(floor_plan()) >= 2.0, f"벽 {R_OUT - 0.2 - R_W:.1f} mm, 구멍 둘레 {min_wall(floor_plan()):.2f} mm"),
        ("살 두께: 드럼 십자 구멍 둘레 / 피스톤 핀 구멍 둘레", drum_hub >= 2.0 and pw >= 2.0, f"{drum_hub:.2f} / {pw:.2f} mm"),
        ("홈 바닥 두께 / 핀 끝~홈 바닥", FLOOR >= 2.0 and DEPTH - 8.0 >= 0.4, f"{FLOOR} / {DEPTH - 8.0:.1f} mm"),
        ("드럼 윗면 ↔ 벽 윗면", WALL_H - (BASE + T) >= 0.4, f"벽이 {WALL_H - (BASE + T):.1f} mm 더 높음(피스톤이 벽 위로 넘지 않음)"),
    ]


# ── 그림 ─────────────────────────────────────────────
def _side_hole_marks(f):
    """옆 구멍(위아래로 안 뚫림)은 틀 색으로 막고 뚫린 방향으로 짧은 선"""
    for i in range(FRAME.nx):
        for j in range(FRAME.ny):
            d = FRAME.dir(i, j)
            if d in ("x", "y"):
                x, y, _ = FRAME.xyz(i, j)
                f.lego(Point(x, y).buffer(2.45, 24), "frame11x15", 1.0, 0.6)
                if d == "x":
                    f.line(x - 3.4, y, x + 3.4, y, "dim")
                else:
                    f.line(x, y - 3.4, x, y + 3.4, "dim")


def _scene(f, d, title, show_frame=True):
    if show_frame:
        fr, bot, left, right, top = frame(15, 11, -56, -48)
        f.lego(fr, "frame11x15", 0.9)
        _side_hole_marks(f)
        g, pts = beam(15, -56, 0)
        f.lego(g, "beam15", 0.95)
        for x in (-56, 56, -EAR_X, EAR_X):
            f.pin(x, 0)
    f.printed(floor_plan(), 0.35)
    f.printed(wall_plan(), 1.0)
    f.path(e_block(), "#fde68a", LC.PRINT_STROKE, 1.0, 0.9)
    f.printed(rot(drum_plan(), d), 0.8, "hp2")
    f.polyline(centerline(), C["red"], 1.0, dash="4 3", close=True)
    for a, col in ((d, "#dc2626"), (d + 180, "#15803d")):
        f.path(rot(mv(piston_plan(), rho(a), 0), a), col, "#1f2937", 1.0, 0.85)
        f.pin(rho(a) * math.cos(math.radians(a)), rho(a) * math.sin(math.radians(a)))
    f.axle(0, 0, d, key="axle6")
    f.arc_arrow(0, 0, 9.5, 150, 60)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 55, title, "t", px=True)


def draw():
    out = []
    # ── 부품 그림 ──
    f = Fig(820, 600)
    f.text(20, 32, "456 캐리의 회전 펌프 — 몸통 1개, 드럼 1개, 피스톤 2개 뽑기", "h", "start", px=True)
    f.at(220, 270, 3.3)
    f.printed(floor_plan(), 0.4)
    f.printed(groove_plan())
    f.printed(wall_plan(), 1.0, "hp2")
    f.path(e_block(), "#fde68a", LC.PRINT_STROKE, 1.0, 0.85)
    f.polyline(centerline(), C["red"], 0.9, dash="4 3", close=True)
    round_mark(f, 0, 0)
    for x in (EAR_X, -EAR_X):
        round_mark(f, x, 0)
    c45 = math.cos(math.radians(135))
    f.label((R_W + 2) * c45, -(R_W + 2) * c45, -62, 50, f"방 벽(안 반지름 {R_W})", "start")
    f.label(0, R0 + H + GW, 12, 50, f"하트 홈(폭 {2 * GW:.1f}, 깊이 {DEPTH})", "start")
    f.label(0, -(R_D + 4), 22, -52, f"E 막이(드럼과 틈 {GAP})", "start")
    f.label(0, -R0 + GW, -62, -52, f"홈이 가장 안쪽(반지름 {R0:.0f})", "start")
    pl = (R_OUT * math.cos(math.radians(PORT_L)), R_OUT * math.sin(math.radians(PORT_L)))
    pm = (R_OUT * math.cos(math.radians(PORT_M)), R_OUT * math.sin(math.radians(PORT_M)))
    f.label(*pl, -62, -62, "L 들어가는 구멍(홈)", "start")
    f.label(*pm, 22, -62, "M 나가는 구멍(홈)", "start")
    f.text(220, 515, "몸통(위에서 본 모습): 바닥 2 + 홈 판 8.6 + 벽 8.6 = 높이 19.2", "s", px=True)
    f.at(620, 145, 2.6)
    f.printed(drum_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R_D, -R_D - 4, R_D, -R_D - 4, f"드럼 지름 {2 * R_D:.0f}, 두께 7.8", (0, 15))
    f.label(R_D - 4, SLOT_W / 2, 12, 38, f"피스톤 홈 폭 {SLOT_W}", "start")
    f.at(590, 380, 4.2)
    f.printed(piston_plan())
    round_mark(f, 0, 0)
    f.dimension(-PIN_IN, -PW / 2 - 3, R_D - R0, -PW / 2 - 3, f"{PIN_IN + R_D - R0:.1f}", (0, 15))
    f.label(R_D - R0, 1, 9, 16, "둥근 끝(방 벽과 같은 둥글기)", "start")
    f.label(-1.8, 1.8, -20, 14, "핀 구멍 Ø5.1", "start")
    f.text(4, -17, f"피스톤(폭 {PW}, 두께 7.8) — 2개", "s")
    notes(f, 540, ["빨간 점선: 피스톤 핀 중심이 지나는 홈 가운데 선. E 막이 앞(아래쪽) 40° 동안은 반지름 13(다 들어감),",
                   "양옆 40° 씩 고르게 바뀌고, 나머지 240° 동안은 반지름 21(다 나옴 — 피스톤 끝이 방 벽에서 0.4).",
                   "모두 넓은 면을 프린터 바닥에 대고 지지대 없이 뽑는다. 몸통은 홈과 벽이 위로 오게."], x=20)
    out.append(f.save("456-parts.svg", "456 캐리의 회전 펌프 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(860, 660)
    f.text(20, 32, "456 조립 — 위에서 본 모습(책상에 눕힘). 빨강·초록 = 두 피스톤, 빨간 점선 = 드럼 밑 하트 홈", "h", "start", px=True)
    f.at(230, 250, 3.0)
    _scene(f, 60.0, "드럼 60°: 빨강 다 나옴, 초록은 나오는 중")
    fr, bot, left, right, top = frame(15, 11, -56, -48)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    g, pts = beam(15, -56, 0)
    f.label(-56, 1.5, -62, 62, "15칸 빔 1번 → 틀 왼변 7번(핀)", "start")
    f.label(-EAR_X, 1.5, -26, 54, "몸통 귀 → 빔 2번(핀)", "start")
    f.at(610, 250, 3.0)
    _scene(f, -90.0, "드럼 −90°: 빨강이 E 앞에서 다 들어감")
    for i in (0, 1, 7, 13, 14):
        X, Y = f.xy(pts[i][0], pts[i][1] + 5.6)
        f.text(X, Y - 2, str(i + 1), "hn", px=True)
    f.label(0, -(R_D + 5), 36, -46, "E 막이", "start")
    pl = (R_OUT * math.cos(math.radians(PORT_L)), R_OUT * math.sin(math.radians(PORT_L)))
    pm = (R_OUT * math.cos(math.radians(PORT_M)), R_OUT * math.sin(math.radians(PORT_M)))
    f.label(*pl, -62, -30, "L 들어감", "end")
    f.label(*pm, 60, -30, "M 나감", "start")
    f.label(0.5, 0.5, 34, 58, "6칸 축: 빔 8번 구멍", "end")
    y = notes(f, 450, [
        "층(아래 → 위): 11×15 틀 → 15칸 빔(1번·15번 구멍이 틀 왼변·오른변 7번(위아래 구멍)에 핀) → 몸통(귀가 빔 2번·14번에 핀) → 드럼·피스톤 둘 → 부시 → 12이 기어.",
        "피스톤 구멍의 핀(검정)은 아래로 8 mm 나와 몸통의 하트 홈에 들어간다. 축은 빔 8번 구멍과 몸통 가운데 구멍에서 헛돌고 드럼만 돌린다.",
        "위에서 볼 때 시계 방향으로 돌린다. 물은 없지만, L 쪽 피스톤 뒤가 물을 빨아들이는 방, M 쪽 피스톤 앞이 물을 밀어내는 방이다.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "몸통", "1개", outline()), ("print", "드럼", "1개", drum_plan()), ("print", "피스톤", "2개", piston_plan())])
    out.append(f.save("456-assembly.svg", "456 캐리의 회전 펌프 조립 그림"))
    return out
