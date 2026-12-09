# 426 두 칸막이 회전 기관 — 허브 홈 속 피스톤 둘이 고정된 칸막이 D, D 를 넘을 때 쏙 들어갔다 다시 나온다(증기 없이 움직임만).
# 설계표: docs/mm507-sheets/426.md (방 벽 ρ(φ) = 칸막이에서 허브+틈, 50° 동안 코사인 비탈로 바깥 반지름까지, 180° 돌림 대칭)
# 책은 증기(사용자 지적으로 보충한 용수철)가 피스톤을 벽으로 밀지만, 여기서는 몸통 바닥의 「칸막이 넘는 캠 홈」이
# 피스톤 핀을 잡아 끝이 늘 벽을 따라가게 한다. 책상에 눕혀 위에서 본다. 허브는 위에서 볼 때 반시계로 돈다.
#
# 틀 구멍(Studio 부품 자료 39790 으로 확인): 눕힌 11×15 틀은 네 변 홀수 번만 위아래로 뚫린 구멍, 짝수 번은 옆 구멍이다.
# 그래서 15칸 빔은 틀 짧은 변(왼변·오른변, 앞쪽부터 1~11번)의 7번(홀수, 위아래 구멍)에 핀으로 꽂는다.
# 빔 줄(y 0)은 그대로 두고 틀을 앞으로 한 칸(8 mm) 옮겨 놓은 셈(틀 y −48 ~ 32) — 몸통·허브 자리는 그대로.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 426
NAME = "두 칸막이 회전 기관(칸막이 넘는 캠 홈)"

R_H = 30.0            # 허브 C 반지름
GAP = 0.4             # 칸막이 입술 ↔ 허브, 피스톤 끝 ↔ 벽 틈
R_A = R_H + GAP       # 칸막이 D 입술 반지름 30.4
R_O = 40.8            # 방 바깥 반지름(가장 넓은 곳)
RAMP = 50.0           # 칸막이에서 넓어지는 각
R_OUT = R_O + 4.0     # 몸통 바깥 44.8
TIP = 4.6             # 피스톤 끝 반원 반지름(= 폭의 반)
PW = 2 * TIP          # 피스톤 폭 9.2
D_PIN = 13.0          # 핀 중심 ~ 끝 반원 중심
PIN_IN = 4.8          # 핀 중심 ~ 안쪽 끝
GW, PIN_R = 2.65, 2.4
FLOOR, DEPTH = 2.0, 8.6
BASE = FLOOR + DEPTH
WALL_H = BASE + 0.4 + T + 0.4
SLOT_W, SLOT_R0 = 9.6, 7.0
EAR_X = 48.0
PORTS = (12.0, 168.0, 192.0, 348.0)   # 증기 통로 넷(칸막이 양옆): 위 방 들어옴·배기, 아래 방 들어옴·배기


def g_of(u):
    if u <= RAMP:
        return (1 - math.cos(math.pi * u / RAMP)) / 2
    if u >= 180 - RAMP:
        return (1 - math.cos(math.pi * (180 - u) / RAMP)) / 2
    return 1.0


def rho_w(phi):
    """방 안쪽 벽 반지름(φ 도, +x 에서 반시계). 칸막이 D 는 0°·180°"""
    return R_A + (R_O - R_A) * g_of(phi % 180.0)


@lru_cache(None)
def chamber():
    return polar_poly(rho_w, 2880)


@lru_cache(None)
def reach_table():
    """피스톤 끝 반원 중심이 갈 수 있는 가장 먼 반지름 s_c(φ) — 끝 원이 벽에서 GAP 떨어지게(0~180°, 0.5° 간격)"""
    ch = chamber().buffer(-(TIP + GAP), 64)
    out = []
    for i in range(361):
        a = math.radians(i * 0.5)
        lo, hi = 0.0, R_O
        for _ in range(28):
            m = (lo + hi) / 2
            if ch.contains(Point(m * math.cos(a), m * math.sin(a))):
                lo = m
            else:
                hi = m
        out.append(lo)
    return np.array(out)


def s_c(phi):
    t = reach_table()
    u = (phi % 180.0) / 0.5
    return float(np.interp(u, np.arange(len(t)), t))


def rho(phi):
    """홈 가운데 선 = 피스톤 핀 중심 반지름"""
    return s_c(phi) - D_PIN


def centerline():
    return [(rho(a) * math.cos(math.radians(a)), rho(a) * math.sin(math.radians(a))) for a in np.linspace(0, 360, 1441)[:-1]]


@lru_cache(None)
def groove():
    from shapely.geometry import LinearRing
    return LinearRing(centerline()).buffer(GW, 32)


def outline():
    ears = unary_union([unary_union([Point(sx * EAR_X, 0).buffer(5.0, 48), Point(sx * (R_OUT - 3), 0).buffer(5.0, 48)]).convex_hull
                        for sx in (1, -1)])
    return unary_union([Point(0, 0).buffer(R_OUT, 180), ears])


def floor_plan():
    return outline().difference(P.round_hole()).difference(unary_union([P.round_hole(sx * EAR_X, 0) for sx in (1, -1)]))


@lru_cache(None)
def groove_plan():
    return floor_plan().difference(groove())


def port(a):
    return rot(box(R_A - 1, -2.5, R_OUT + 1, 2.5), a)


@lru_cache(None)
def wall_plan():
    w = Point(0, 0).buffer(R_OUT - 0.2, 360).difference(chamber())
    return w.difference(unary_union([port(a) for a in PORTS]))


def abutments():
    """칸막이 D 두 덩이(그림에서 색을 달리하려고): 벽 가운데 0°·180° 둘레"""
    out = []
    for c in (0.0, 180.0):
        wedge = Polygon([(0, 0)] + [(60 * math.cos(math.radians(a)), 60 * math.sin(math.radians(a))) for a in np.linspace(c - 9, c + 9, 13)])
        out.append(wall_plan().intersection(wedge))
    return unary_union(out)


def _housing_make():
    return CM.layers([(floor_plan(), 0, FLOOR), (groove_plan(), FLOOR, BASE), (wall_plan(), BASE, WALL_H)])


@lru_cache(None)
def hub_plan():
    slot = box(SLOT_R0, -SLOT_W / 2, R_H + 1, SLOT_W / 2)
    return Point(0, 0).buffer(R_H, 180).difference(unary_union([slot, rot(slot, 180)])).difference(P.cross_hole())


@lru_cache(None)
def piston_body():
    """핀 구멍 중심이 원점, +x 바깥. 끝은 반원(반지름 4.6)"""
    return unary_union([box(-PIN_IN, -TIP, D_PIN, TIP), Point(D_PIN, 0).buffer(TIP, 64)])


def piston_plan():
    return piston_body().difference(P.round_hole())


def piston_at(a):
    return rot(mv(piston_body(), rho(a), 0), a)


PARTS = [
    dict(file="426-housing.stl", label="몸통(칸막이 D 둘 + 칸막이 넘는 캠 홈)", count=1, make=_housing_make,
         probe=[(0, 0), (EAR_X, 0), (-EAR_X, 0)]),
    dict(file="426-hub.stl", label="허브 C(피스톤 홈)", count=1, make=lambda: CM.layers([(hub_plan(), 0, T)]), probe=None),
    dict(file="426-piston.stl", label="피스톤 A", count=2, make=lambda: CM.layers([(piston_plan(), 0, T)]), probe=[(0, 0)]),
]


# ── 조립 자리(단계 그림·겹침 검사용): 레고 실제 두께로, 틀 윗면 z 0(밑면 −8 = 책상), 빔 z 0~8 ──
FRAME = H.Frame("frame11x15", at=(56.0, -48.0, -4.0), i="+y", j="-x")   # 눕힌 11×15 틀, 긴 변이 x, 왼변 7번 = (−56, 0)
FR_T = 8.0
BEAM_X = [-56.0 + STUD * k for k in range(15)]   # 15칸 빔 구멍 1~15번 (y 0, z 0~8)
HZ = 8.0                       # 몸통 바닥(빔 윗면)
RZ = HZ + BASE                 # hub·피스톤 바닥(홈 판 윗면에 얹힘) 18.6
Z_BUSH = (RZ + T, RZ + T + 8.0)
Z_G12 = (Z_BUSH[1], Z_BUSH[1] + 8.0)
AX6 = (0.0, 6 * STUD)          # 6칸 축: 아래 끝 = 빔 밑면(틀 안쪽 빈 곳 위), 위 끝 48 — 12이 기어 위로 조금 나옴
PH = T                         # 핀 반 길이(실제 핀은 한 칸 두께만큼 들어감)


def housing_at():
    return _housing_make().translate((0.0, 0.0, HZ))


def hub_at(d):
    return CM.layers([(hub_plan(), 0, T)]).rotate((0, 0, d)).translate((0.0, 0.0, RZ))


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
    out = [("허브", hub_at(d))]
    for k, a in enumerate((d, d + 180.0)):
        out.append((f"피스톤 {k + 1}", piston_solid_at(a)))
        out.append((f"피스톤 핀 {k + 1}", _cyl(piston_pin_at(a), "z", RZ - PH, RZ + PH, 2.4)))
    return out


ALLOWED = {("6칸 축", "허브")}   # 축이 제 십자 구멍에 들어간 것


def overlaps(angles=range(0, 360, 45)):
    """멈춘 부품끼리 한 번, 도는 부품(허브·피스톤·피스톤 핀)은 45° 마다 모든 부품과"""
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
    principle="허브 C 가 돌면 홈에 꽂힌 피스톤 A 두 개가 칸막이 D 앞에서는 홈 속으로 쏙 들어가 지나가고, 지나면 다시 벽까지 나와요. "
              "진짜 기관에서는 증기가 칸막이와 피스톤 사이 방에 들어가 피스톤 뒤를 밀어 허브를 돌려요. 이 모형은 몸통 바닥의 홈이 피스톤을 벽 모양대로 움직여요.",
    lego=[("frame11x15", 1, "바닥"), ("beam15", 1, "가로 받침"), ("pin", 6), ("axle6", 1), ("bush", 1), ("gear12", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 책상에 눕혀요(긴 변이 가로). 15칸 빔(검정)을 틀 위에 가로로 얹고, 빔의 1번 구멍을 틀 왼변 7번 구멍에, 15번 구멍을 오른변 7번 구멍에 핀(검정)으로 꽂아요. 짧은 변(왼변·오른변) 구멍은 앞쪽부터 1~11번이고, 홀수 번만 위아래로 뚫려 있어요(짝수 번은 옆으로 뚫린 구멍).",
        "몸통을 홈과 벽이 위로 오게 빔 위에 얹고, 양옆 귀 구멍을 빔 2번·14번 구멍에 핀(검정)으로 꽂아요. 칸막이 D(벽이 허브까지 들어온 곳)가 왼쪽·오른쪽에 와요.",
        "피스톤 두 개의 구멍에 핀(검정)을 반만 꽂아 아래로 8 mm 나오게 해요. 6칸 축(빨강)을 몸통 가운데 구멍으로 빔 8번 구멍까지 꽂아 아래 끝을 빔 밑면에 맞추고, 허브를 축에 끼워 몸통 안 홈 판 위에 얹어요.",
        "허브 홈을 위아래로 돌려 놓고, 피스톤을 둥근 끝이 바깥을 보게 넣으면서 아래로 나온 핀을 홈에 넣어요. 두 피스톤 모두 벽 가까이까지 나와 있어요.",
        "축 위에 부시(연회색)와 12이 기어(검정)를 끼워 손잡이로 써요. 위에서 볼 때 반시계 방향으로 돌리며 피스톤이 칸막이 앞에서 들어갔다 나오는 것을 봐요.",
    ],
    ask=["두 피스톤이 동시에 칸막이 D 앞에 오는 순간이 한 바퀴에 몇 번 있을까요? 그때 증기는 허브를 돌릴 수 있을까요?",
         "피스톤이 들어가지 않고 길이가 늘 같다면 칸막이 D 를 지날 수 있을까요?"],
    note="몸통은 바닥판이 프린터 바닥에, 홈과 벽이 위로 오게 뽑아요. 허브·피스톤도 눕혀서. 지지대가 필요 없어요. 피스톤 2개를 뽑아요.",
    common=[],
    simplify=["증기 없이 움직임만 보여요. 앞 덮개·통로 관이 없고, 칸막이 양옆 벽의 홈 넷이 증기가 들어오고 나가는 통로 자리예요.",
              "책에서는 증기(설계표에서는 보충한 용수철)가 피스톤을 벽 쪽으로 밀어요. 이 모형은 몸통 바닥의 「칸막이 넘는 캠 홈」이 피스톤 핀을 잡아 끌어내고 밀어 넣어요. "
              "그래서 피스톤 끝은 벽에 닿지 않고 0.4 mm 떨어져 벽 모양을 따라가요(진짜 기관은 끝이 벽에 붙어야 증기가 새지 않아요).",
              "레고 핀을 품도록 피스톤을 넓게(9.2 mm) 하고 끝을 그 폭의 반원으로 했어요. 허브에 비해 피스톤이 드나드는 길이를 설계표보다 조금 줄였어요(허브 반지름의 0.35 배, 설계표 0.6 배) — 허브 홈 속에 피스톤이 늘 12 mm 이상 걸려 있게."],
)


def check():
    wall = wall_plan()
    gr = groove()
    dmin_wall, dmin_hub, worst_pin, worst_ov, pp_min = 9e9, 9e9, 0.0, 0.0, 9e9
    tip_gap = []
    rim = chamber().exterior   # 통로 홈을 빼고 잰 벽
    for a10 in range(0, 3600, 5):
        d = a10 / 10.0
        p1, p2 = piston_at(d), piston_at(d + 180)
        hub = rot(hub_plan(), d)
        for a, p in ((d, p1), (d + 180, p2)):
            worst_ov = max(worst_ov, p.intersection(wall).area, p.intersection(hub).area)
            dist = p.distance(wall)
            dmin_wall = min(dmin_wall, dist)
            tip_gap.append(p.distance(rim))
            dmin_hub = min(dmin_hub, p.distance(hub))
            pin = Point(rho(a) * math.cos(math.radians(a)), rho(a) * math.sin(math.radians(a))).buffer(PIN_R, 32)
            worst_pin = max(worst_pin, pin.difference(gr).area)
        pp_min = min(pp_min, p1.distance(p2))
    rs = [rho(a) for a in np.arange(0, 180, 0.25)]
    stroke = max(rs) - min(rs)
    pa = max(math.degrees(math.atan(abs(rho(a + 0.05) - rho(a - 0.05)) / (rho(a) * math.radians(0.1)))) for a in np.arange(0, 180, 0.25))
    lip = Point(0, 0).buffer(R_H, 180).distance(wall)
    in_hub = R_H - (max(rs) - PIN_IN)
    inner_min = min(rs) - PIN_IN
    island = min(polys(groove_plan()), key=lambda q: q.distance(Point(0, 0)))
    tip_out = max(s_c(a) for a in range(0, 180)) + TIP
    tip_in = min(s_c(a) for a in range(0, 180)) + TIP
    bad_ov, worst_ov3, nov = overlaps()
    return [
        FRAME.check_row(inserts()),     # 세로로 꽂는 핀은 위아래 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(허브 45° 마다)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("6칸 축: 빔 밑면 ~ 12이 기어 위", AX6[0] >= 0.0 and AX6[1] >= Z_G12[1],
         f"축 z {AX6[0]:.0f} ~ {AX6[1]:.0f}: 빔 → 몸통 {HZ:.0f}~{HZ + BASE:.1f} → 허브 {RZ:.1f}~{RZ + T:.1f} → 부시 → 12이 기어 {Z_G12[0]:.1f}~{Z_G12[1]:.1f}"),
        ("피스톤 핀 아래 끝 ~ 홈 바닥 / 핀 위 끝 ~ 피스톤 윗면", RZ - PH - (HZ + FLOOR) >= 0.4 and PH <= T + 0.2,
         f"{RZ - PH - (HZ + FLOOR):.1f} mm / 핀 반 길이 {PH} = 피스톤 두께 {T}"),
        ("피스톤 ↔ 벽·칸막이 겹침 0(0.5° 마다 한 바퀴)", worst_ov < 1e-6, f"겹친 넓이 최대 {worst_ov:.5f} mm²"),
        ("피스톤 끝이 벽을 따라감(끝 ↔ 벽 틈)", 0.3 <= min(tip_gap) and max(tip_gap) <= 0.5, f"{min(tip_gap):.2f}~{max(tip_gap):.2f} mm"),
        ("칸막이 앞에서 끝이 허브 둘레까지 들어감", abs(tip_in - R_H) < 0.05, f"끝 반지름 {tip_in:.2f} mm(허브 {R_H:.0f}), 가장 나왔을 때 {tip_out:.2f} mm"),
        ("칸막이 D 입술 ↔ 허브 틈", 0.3 <= lip <= 0.5, f"{lip:.2f} mm"),
        ("피스톤 ↔ 허브 홈 옆 틈(겹침 0)", dmin_hub >= 0.15, f"{dmin_hub:.2f} mm"),
        ("핀이 늘 캠 홈 안에 있음", worst_pin < 1e-4, f"홈 밖 넓이 최대 {worst_pin:.5f} mm²"),
        ("피스톤 드나드는 길이", stroke >= 9.0, f"{stroke:.1f} mm"),
        ("가장 나왔을 때 허브 홈에 걸친 길이 / 가장 들어갔을 때 안쪽 끝 ↔ 홈 시작", in_hub >= 10 and inner_min - SLOT_R0 >= 0.3,
         f"{in_hub:.1f} mm / {inner_min - SLOT_R0:.2f} mm"),
        ("두 피스톤 사이", pp_min >= 1.0, f"가장 가까울 때 {pp_min:.1f} mm"),
        ("홈 기울기(압력각) 60° 미만", pa < 60, f"최대 {pa:.1f}°"),
        ("살 두께: 홈 안쪽 섬 / 몸통 벽(가장 얇은 곳)", min_wall(island) >= 2.0 and R_OUT - 0.2 - R_O >= 2.0, f"{min_wall(island):.2f} / {R_OUT - 0.2 - R_O:.1f} mm"),
        ("살 두께: 귀 구멍·허브 십자 구멍·피스톤 핀 구멍 둘레", min_wall(floor_plan()) >= 2.0 and SLOT_R0 - 2.45 >= 2.0 and min_wall(piston_plan()) >= 2.0,
         f"{min_wall(floor_plan()):.2f} / {SLOT_R0 - 2.45:.2f} / {min_wall(piston_plan()):.2f} mm"),
        ("홈 바닥 두께 / 핀 끝~홈 바닥", FLOOR >= 2.0 and DEPTH - 8.0 >= 0.4, f"{FLOOR} / {DEPTH - 8.0:.1f} mm"),
    ]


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


def _scene(f, d, title):
    fr, bot, left, right, top = frame(15, 11, -56, -48)
    f.lego(fr, "frame11x15", 0.9)
    _side_hole_marks(f)
    g, pts = beam(15, -56, 0)
    f.lego(g, "beam15", 0.95)
    for x in (-56, 56, -EAR_X, EAR_X):
        f.pin(x, 0)
    f.printed(floor_plan(), 0.35)
    f.printed(wall_plan(), 1.0)
    f.path(abutments(), "#94a3b8", LC.PRINT_STROKE, 1.0, 0.9)
    f.printed(rot(hub_plan(), d), 0.8, "hp2")
    f.polyline(centerline(), C["red"], 1.0, dash="4 3", close=True)
    for a in (d, d + 180):
        f.path(rot(mv(piston_plan(), rho(a), 0), a), "#dc2626", "#1f2937", 1.0, 0.85)
        f.pin(rho(a) * math.cos(math.radians(a)), rho(a) * math.sin(math.radians(a)))
    f.axle(0, 0, d, key="axle6")
    f.arc_arrow(0, 0, 10, 30, 120)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 55, title, "t", px=True)


def draw():
    out = []
    f = Fig(820, 600)
    f.text(20, 32, "426 두 칸막이 회전 기관 — 몸통 1개, 허브 1개, 피스톤 2개 뽑기", "h", "start", px=True)
    f.at(220, 270, 3.1)
    f.printed(floor_plan(), 0.4)
    f.printed(groove_plan())
    f.printed(wall_plan(), 1.0, "hp2")
    f.path(abutments(), "#94a3b8", LC.PRINT_STROKE, 1.0, 0.85)
    f.polyline(centerline(), C["red"], 0.9, dash="4 3", close=True)
    round_mark(f, 0, 0)
    for x in (EAR_X, -EAR_X):
        round_mark(f, x, 0)
    f.label(R_A + 3, 0.5, 20, 58, f"칸막이 D(허브와 틈 {GAP})", "start")
    f.label(-R_A - 3, 0.5, -66, 58, "칸막이 D", "start")
    f.label(0, R_O + 2, -10, 66, f"방 벽(가장 넓은 곳 반지름 {R_O})", "start")
    f.label(0, -rho(270) - GW, -66, -58, "칸막이 넘는 캠 홈(빨간 점선 = 핀이 지나는 길)", "start")
    pa = PORTS[0]
    f.label(R_OUT * math.cos(math.radians(pa)), R_OUT * math.sin(math.radians(pa)), 30, 40, "증기 통로 자리(홈 넷)", "start")
    f.text(220, 515, "몸통(위에서 본 모습): 바닥 2 + 홈 판 8.6 + 벽 8.6 = 높이 19.2", "s", px=True)
    f.at(620, 145, 2.5)
    f.printed(hub_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R_H, -R_H - 4, R_H, -R_H - 4, f"허브 지름 {2 * R_H:.0f}, 두께 7.8", (0, 15))
    f.label(R_H - 4, SLOT_W / 2, 10, 38, f"피스톤 홈 폭 {SLOT_W}", "start")
    f.at(590, 380, 4.0)
    f.printed(piston_plan())
    round_mark(f, 0, 0)
    f.dimension(-PIN_IN, -TIP - 3, D_PIN + TIP, -TIP - 3, f"{PIN_IN + D_PIN + TIP:.1f}", (0, 15))
    f.label(D_PIN + TIP, 0, 10, 16, "반원 끝(반지름 4.6)", "start")
    f.label(-1.8, 1.8, -20, 14, "핀 구멍 Ø5.1", "start")
    f.text(6, -17, f"피스톤 A(폭 {PW}, 두께 7.8) — 2개", "s")
    notes(f, 540, ["벽: 칸막이 D(0°·180°)에서 반지름 30.4, 50° 동안 고르게 넓어져 40.8. 홈 가운데 선은 피스톤 끝이 벽에서 0.4 떨어지게 계산했다.",
                   "홈은 180° 돌려도 같은 모양이라 두 피스톤이 한 홈을 함께 쓴다(두 피스톤은 늘 같은 길이만큼 나온다).",
                   "모두 넓은 면을 프린터 바닥에 대고 지지대 없이 뽑는다. 몸통은 홈과 벽이 위로 오게."], x=20)
    out.append(f.save("426-parts.svg", "426 두 칸막이 회전 기관 부품 그림"))

    f = Fig(860, 660)
    f.text(20, 32, "426 조립 — 위에서 본 모습(책상에 눕힘). 빨강 = 피스톤 A 둘, 회색 = 칸막이 D, 빨간 점선 = 허브 밑 홈", "h", "start", px=True)
    f.at(230, 250, 3.0)
    _scene(f, 90.0, "허브 홈 세로: 두 피스톤 다 나옴")
    fr, bot, left, right, top = frame(15, 11, -56, -48)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    g, pts = beam(15, -56, 0)
    f.label(-56, 1.5, -62, 62, "15칸 빔 1번 → 틀 왼변 7번(핀)", "start")
    f.label(-EAR_X, 1.5, -26, 54, "몸통 귀 → 빔 2번(핀)", "start")
    f.at(610, 250, 3.0)
    _scene(f, 10.0, "허브 10°: 피스톤이 칸막이 앞에서 들어감")
    for i in (0, 1, 7, 13, 14):
        X, Y = f.xy(pts[i][0], pts[i][1] + 5.6)
        f.text(X, Y - 2, str(i + 1), "hn", px=True)
    f.label(R_A + 6, -6, 40, -46, "칸막이 D", "start")
    f.label(0, -R_O + 6, -62, -46, "아래 방", "start")
    f.label(0.5, 0.5, 34, 58, "6칸 축: 빔 8번 구멍", "end")
    y = notes(f, 450, [
        "층(아래 → 위): 11×15 틀 → 15칸 빔(1번·15번 구멍이 틀 왼변·오른변 7번(위아래 구멍)에 핀) → 몸통(귀가 빔 2번·14번에 핀) → 허브·피스톤 둘 → 부시 → 12이 기어.",
        "피스톤 구멍의 핀(검정)은 아래로 8 mm 나와 몸통 홈에 들어간다. 축은 빔 8번 구멍과 몸통 가운데 구멍에서 헛돌고 허브만 돌린다.",
        "위에서 볼 때 반시계로 돌린다. 진짜 기관이라면 위 방·아래 방 모두 피스톤 뒤(지나온 칸막이 쪽)에 증기가 들어와 민다.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "몸통", "1개", outline()), ("print", "허브", "1개", hub_plan()), ("print", "피스톤", "2개", piston_plan())])
    out.append(f.save("426-assembly.svg", "426 두 칸막이 회전 기관 조립 그림"))
    return out
