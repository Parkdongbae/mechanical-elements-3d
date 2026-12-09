# 070 스터드 원판 간헐 회전 — 구동 바퀴 C 의 뒷면 둘레에 테가 있고, 테에는 틈이 하나, 틈 가운데에 탭핏 B 가 있다.
# 쉬는 동안 원판 A 의 스터드 하나는 테 안에, 그 양옆 두 스터드는 테 바깥면에 닿아 A 가 어느 쪽으로도 못 돈다.
# 틈이 A 쪽으로 오면 탭핏이 테 안의 스터드를 밀어 틈으로 내보내고(하나가 나감), 다음 스터드가 틈으로 들어온다(하나가 들어옴).
# 받침(2026-12-10 고침): 전에는 빔을 뒤에 세우고 축을 앞뒤로 꽂았는데, 빔 하나로는 설 수 없고 A·C(반지름 약 40)가 책상에 닿는다.
# 그래서 9칸 빔을 책상에 눕히고 축을 위아래로 꽂는다(부시는 축 위 끝으로). 부품 수는 그대로. 2D 그림 = 위에서 본 모습.
# C 는 앞판을 바닥에 두고 뽑은 뒤 뒤집어(테가 아래 = A 쪽) 끼우므로, STL 은 2D 모양을 앞뒤 거울로 뽑는다
# (테는 탭핏 양쪽이 아주 조금 다름 — 그대로 뽑으면 끼웠을 때 거울 꼴이 됨).
# 설계표: docs/mm507-sheets/070.md (테 바깥 반지름 = ±36° 스터드까지 거리 − 스터드 반지름, 탭핏 끝 = 테 바깥 반지름)
# 스터드 = 상자의 레고 핀(지름 4.8). 테의 틈 = 한 바퀴 동안 스터드가 C 쪽에서 지나가는 자리(계산으로 판다).
import math
from functools import lru_cache

import common as CM
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 70
NAME = "스터드 원판 간헐 회전"

D = 8 * STUD        # 두 축 사이 64 (9칸 빔 1번·9번 구멍)
NS = 10             # 스터드 수(36° 간격)
RS = 32.0           # 스터드 원 반지름(A 중심에서)
SR = 2.4            # 스터드(레고 핀) 반지름
CLR = 0.25          # 스터드와 테·탭핏 사이 틈
RAD = RS + 5.6      # A 원판 반지름
D36 = math.sqrt(D ** 2 + RS ** 2 - 2 * D * RS * math.cos(math.radians(360 / NS)))   # ±36° 스터드 중심 ~ C 중심
RO = D36 - SR - CLR  # 테 바깥 반지름
RIM_T = 3.0         # 테 두께
RI = RO - RIM_T
TAP_R0, TAP_W0, TAP_W1 = 6.0, 4.0, 1.6   # 탭핏 뿌리 반지름·뿌리 폭 절반·끝 폭 절반
HUB_R = 6.0
Z_RIM0 = T + 0.5    # 테·탭핏 아래 끝(A 원판 윗면에서 0.5 띄움)
RIM_H = 8.0         # 테·탭핏 높이(스터드가 나온 길이만큼)
PLATE_T = 3.2       # C 앞판 두께
Z_TOP = Z_RIM0 + RIM_H + PLATE_T
AXLE_R = 2.56


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


# ── A: 스터드 원판 ─────────────────────────────────────
def studs_local():
    return unary_union([Point(*_pol(RS, 360.0 * k / NS)).buffer(SR, 32) for k in range(NS)])


def A_studs(a):
    """A 가 a 도(반시계 +) 돌았을 때 스터드들(A 중심 원점). a = 0 이면 스터드 하나가 +x(C 쪽)"""
    return rot(studs_local(), a)


@lru_cache(None)
def disc_plan():
    holes = [P.round_hole(*_pol(RS, 360.0 * k / NS)) for k in range(NS)]
    light = [P.round_hole(*_pol(17.0, 360.0 * k / 5 + 36), 11.0) for k in range(5)]
    mark = P.round_hole(*_pol(9.5, 0), 3.0)
    return Point(0, 0).buffer(RAD, 180).difference(unary_union(holes + light + [mark, P.cross_hole()]))


# ── C: 구동 바퀴(앞판 + 테 + 탭핏) ─────────────────────
def tappet():
    """탭핏(로컬 +x 방향, 뿌리는 허브에 붙음). 끝 = 테 바깥 반지름 + 틈: 밀려 나가는 스터드가 꼭 −36° 자리(테 바깥면에서 틈만큼)에서 놓인다"""
    rt = RO + CLR
    xt = math.sqrt(rt ** 2 - TAP_W1 ** 2)
    poly = Polygon([(0, -TAP_W0), (TAP_R0, -TAP_W0), (xt, -TAP_W1), (rt + 1, -TAP_W1), (rt + 1, TAP_W1), (xt, TAP_W1), (TAP_R0, TAP_W0), (0, TAP_W0)])
    return unary_union([poly, Point(0, 0).buffer(HUB_R, 48)]).intersection(Point(0, 0).buffer(rt, 180))


def C_at(g, chi):
    """C 의 모양 g 를 chi 도 돌려 (D, 0) 에 놓음. chi = 180 이면 탭핏이 A 를 본다"""
    return mv(rot(g, chi), D, 0)


def _push(drv, a, step=0.05, lim=10.0):
    """drv(C 쪽 모양)와 겹치면 A 를 시계 방향(-)으로 겹치지 않을 만큼만 민다"""
    if drv.intersection(A_studs(a)).area < 1e-6:
        return a, False
    m = 0.0
    while m < lim:
        m += step
        if drv.intersection(A_studs(a - m)).area < 1e-6:
            lo, hi = m - step, m
            for _ in range(14):
                mm = (lo + hi) / 2
                if drv.intersection(A_studs(a - mm)).area < 1e-6:
                    hi = mm
                else:
                    lo = mm
            return a - hi, False
    return a, True


@lru_cache(None)
def tappet_only(step=0.5):
    """탭핏만 있을 때 C 한 바퀴(chi 0~360) 동안 A 의 각"""
    tp = tappet()
    a, out = 0.0, []
    for i in range(int(360 / step) + 1):
        chi = step * i
        a, _ = _push(C_at(tp, chi), a)
        out.append((chi, a))
    return tuple(out)


@lru_cache(None)
def rim():
    """테 = 고리 − (한 바퀴 동안 스터드가 C 좌표에서 지나가는 자리 + 틈). 남는 것이 틈 하나 난 테"""
    ring = Point(0, 0).buffer(RO, 240).difference(Point(0, 0).buffer(RI, 240))
    sweep = []
    for chi, a in tappet_only():
        s = mv(A_studs(a), -D, 0)
        s = s.intersection(Point(0, 0).buffer(RO + SR + 1, 64))
        if not s.is_empty:
            sweep.append(rot(s, -chi))
    cut = unary_union(sweep).buffer(CLR * 0.9, 16)
    big = max(polys(ring.difference(cut)), key=lambda p: p.area)
    # 스터드가 지나가지 않는 탭핏 바로 뒤의 작은 조각은 버리고, 틈을 탭핏 양쪽으로 같게(책: 탭핏은 틈 가운데) 넓힌다
    near = [math.degrees(math.atan2(y, x)) for x, y in big.exterior.coords if math.hypot(x, y) > RO - 0.5]
    near = [a for a in near if abs(a) < 80]
    g = max(min(a for a in near if a > 0), -max(a for a in near if a < 0)) + 0.5
    wedge = Polygon([(0, 0)] + [_pol(RO + 5, a) for a in np.linspace(-g, g, 60)])
    return big.difference(wedge)


def driver_full():
    return unary_union([rim(), tappet()])


def gap_angles():
    """테 틈의 양 끝 각(로컬, 탭핏 = 0°)"""
    near = [math.degrees(math.atan2(y, x)) for p in polys(rim()) for x, y in p.exterior.coords if math.hypot(x, y) > RO - 0.5]
    near = [a for a in near if abs(a) < 90]
    return min(a for a in near if a > 0), max(a for a in near if a < 0)


def plate_plan():
    """앞판: 바깥 고리 + 살 3개(탭핏 쪽 살 포함) + 허브. 창으로 안이 보인다"""
    disc = Point(0, 0).buffer(RO, 240)
    wins = []
    for c in (60, 180, 300):
        w = Polygon([(0, 0)] + [_pol(RO - 5.0, a) for a in np.linspace(c - 44, c + 44, 30)])
        wins.append(w.difference(Point(0, 0).buffer(HUB_R + 4.0, 64)))
    return disc.difference(unary_union(wins)).difference(P.cross_hole())


def _mir(g):
    """y 거울(뒤집어 끼우는 C 를 뽑는 자세로)"""
    return affinity.scale(g, 1, -1, origin=(0, 0))


def _C_make():
    """앞판을 바닥에 두고 뽑는다(테·탭핏·허브가 위로 선다). 끼울 때 뒤집으므로 2D 모양(위에서 본 모습)을 y 거울로 뽑는다"""
    under = unary_union([rim(), tappet()]).difference(P.cross_hole())
    hub = Point(0, 0).buffer(HUB_R, 48).difference(P.cross_hole())
    return CM.layers([(_mir(plate_plan()), 0, PLATE_T), (_mir(under), PLATE_T - 0.01, PLATE_T + RIM_H), (_mir(hub), PLATE_T + RIM_H - 0.01, Z_TOP)])


PARTS = [
    dict(file="070-stud-disc.stl", label="스터드 원판 A(핀 구멍 10개)", count=1, make=lambda: CM.layers([(disc_plan(), 0, T)]), probe=None),
    dict(file="070-rim-wheel.stl", label="테·탭핏 구동 바퀴 C", count=1, make=_C_make, probe=None),
]

GUIDE = dict(
    principle="구동 바퀴 C 의 뒷면 둘레에 틈 하나 난 테가 있어요. 쉬는 동안 스터드(핀) 하나는 테 안에, 양옆 두 스터드는 테 바깥면에 닿아서 원판 A 는 어느 쪽으로도 못 돌아요. "
              "틈이 A 쪽으로 오면 틈 가운데의 탭핏이 안의 스터드를 밀어 틈으로 내보내고, 다음 스터드가 틈으로 들어와요. C 한 바퀴에 A 는 스터드 한 칸(36도)만 돌아요.",
    lego=[("beam9", 1, "받침"), ("pin", 10, "스터드"), ("axle3", 1, "A 축"), ("axle6", 1, "C 축"), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "9칸 빔(검정)을 바닥에 눕혀요. 빔 구멍은 왼쪽부터 1~9번이에요. 1번 구멍에 3칸 축(노랑), 9번 구멍에 6칸 축(빨강)을 위에서 꽂아 아래 끝이 빔 밑면과 맞게 해요. 두 축 사이는 64 mm(8칸)예요.",
        "1번 축에 스터드 원판 A 를 끼워 빔 위에 얹고, 핀 구멍 10개에 핀(검정)을 위에서 하나씩 끝까지 눌러 꽂아요(밑으로 나오지 않게). 축 위 끝에 부시(연회색)를 끼워요.",
        "9번 축에 구동 바퀴 C 를 테가 아래(A 쪽)를 보게 끼워요. 테의 틈이 A 반대쪽을 볼 때, 스터드 하나가 테 안에 들어가고 양옆 둘이 테 바깥면에 닿게 A 를 돌려 맞춰요.",
        "9번 축에 12이 기어(검정)를 끼워 손잡이로 쓰고, 맨 위에 부시(연회색)를 끼워요. 위에서 볼 때 반시계로 돌려요.",
    ],
    ask=["C 를 몇 바퀴 돌려야 A 가 한 바퀴 돌까요?",
         "쉬는 동안 A 를 손으로 시계 방향으로 밀면 어느 스터드가 테에 걸리나요? 반시계 방향이면요?"],
    note="A 는 넓은 면을 바닥에 눕혀 뽑아요. C 는 앞판(창 셋 난 판)을 바닥에 두고 뽑으면 테·탭핏·허브가 위로 서서 지지대가 필요 없어요.",
    common=[],
    simplify=["스터드는 상자의 레고 핀으로 했어요(원판에 핀 구멍 10개).",
              "책의 앞판은 속이 비쳐 보이게 그렸어요. 여기서는 앞판에 창 셋을 내어 테와 탭핏, 스터드가 보이게 했어요.",
              "테의 틈은 스터드가 드나드는 자리만큼 계산으로 팠어요(설계표의 틈 ±34° 와 거의 같아요).",
              "탭핏이 오기 바로 앞·뒤에는 틈이 이웃 스터드 위에 와서 A 가 잠깐 한쪽으로 풀려요. 책 그림 구조 그대로의 성질이에요.",
              "손잡이(12이 기어)와 받침 빔은 책에 없는 것을 더했어요."],
)


# ── 조립 자리(단계 그림·겹침 검사용, mm): x 오른쪽(빔 길이), y 뒤, z 위. 9칸 빔을 책상에 눕힘(밑면 z 0, 윗면 z 8) ──
# 빔 구멍은 모두 빔 면에 수직(위아래)이라 틀 구멍 방향 검사는 필요 없다. 축은 아래 끝이 빔 밑면과 맞다.
# A 축(3칸 24) = 빔 8 + A 7.8 + 부시 8,  C 축(6칸 48) = 빔 8 + C 19.5(허브 아래 끝이 빔에 닿음) + 12이 기어 8 + 부시 8 = 43.5.
# 스터드(핀)는 A 밑면에서 16(핀 길이) 위까지 — A 밑으로 나오지 않게 끝까지 눌러 꽂음.
BEAM_T = 8.0
BEAM_X = [STUD * k for k in range(9)]               # 9칸 빔 구멍 1~9번 (1번 = x 0, 9번 = x 64)
Z_A = BEAM_T                                        # A 밑면
Z_PIN = (Z_A, Z_A + 2 * STUD)                       # 스터드 핀 z 8 ~ 24
Z_C_TOP = Z_A + Z_TOP                               # C 앞판 윗면 27.5(테 아래 끝 = A 윗면 + 0.5)
Z_G12 = (Z_C_TOP, Z_C_TOP + 8.0)
Z_BUSH_C = (Z_G12[1], Z_G12[1] + 8.0)
Z_BUSH_A = (Z_A + T, Z_A + T + 8.0)
Z_AXLE = {"A": (0.0, 3 * STUD), "C": (0.0, 6 * STUD)}


def A_solid(a=0.0):
    return CM.layers([(disc_plan(), 0, T)]).rotate([0, 0, a]).translate([0, 0, Z_A])


def C_solid(chi=0.0):
    """뽑은 C(앞판 아래, y 거울)를 x 축 둘레로 뒤집어 테가 아래(A 쪽)로 — y 가 다시 2D 모양과 같아진다"""
    return _C_make().rotate([180, 0, 0]).rotate([0, 0, chi]).translate([D, 0, Z_C_TOP])


def stud_xy(a=0.0):
    return [_pol(RS, 360.0 * k / NS + a) for k in range(NS)]


def beam_solid():
    m = S.box((BEAM_X[0] - 3.6, -3.6, 0), (BEAM_X[-1] + 3.6, 3.6, BEAM_T))
    for x in BEAM_X:
        m = m - S.cylinder((x, 0, -1), (x, 0, BEAM_T + 1), 2.45)
    return m


def solids3d(chi=0.0, a=0.0):
    out = [("9칸 빔", beam_solid()), ("A", A_solid(a)), ("C", C_solid(chi)),
           ("A 축", S.axle((0, 0, Z_AXLE["A"][0]), (0, 0, Z_AXLE["A"][1]))),
           ("C 축", S.axle((D, 0, Z_AXLE["C"][0]), (D, 0, Z_AXLE["C"][1]))),
           ("A 부시", S.tube((0, 0, Z_BUSH_A[0]), (0, 0, Z_BUSH_A[1]), 3.6)),
           ("12이 손잡이", S.tube((D, 0, Z_G12[0]), (D, 0, Z_G12[1]), 12 / 2 - 1.25)),
           ("C 부시", S.tube((D, 0, Z_BUSH_C[0]), (D, 0, Z_BUSH_C[1]), 3.6))]
    out += [(f"스터드{k}", S.cylinder((x, y, Z_PIN[0]), (x, y, Z_PIN[1]), SR)) for k, (x, y) in enumerate(stud_xy(a))]
    return out


ALLOWED = {("A 축", "A"), ("C 축", "C")}     # 십자 구멍(축을 원기둥으로 어림해 구멍 모서리에 걸림)


def overlaps():
    log, _ = simulate()
    am = dict(log)
    bad, worst, n = [], 0.0, 0
    for c in (0.0, 360.0 + 180.0, 360.0 + 186.0, 360.0 + 196.0, 360.0 + 300.0):
        sol = solids3d(c, am.get(c, 0.0))
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                p, mp = sol[i]
                q, mq = sol[j]
                if (p, q) in ALLOWED or (q, p) in ALLOWED or (p.startswith("스터드") and q == "A") or (q.startswith("스터드") and p == "A"):
                    continue     # 스터드는 A 의 핀 구멍(Ø5.1)에 꽂힘 — 반지름 2.4 원기둥은 구멍 안
                v, hit = S.overlap(mp, mq)
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{p}↔{q}(C {c % 360:.0f}°) {v:.2f} mm³")
    return bad, worst, n


# ── 계산 ─────────────────────────────────────────────
@lru_cache(None)
def simulate(turns=3, step=0.5):
    """테 + 탭핏 전체로 C 를 반시계로 돌린다. [(chi, a)], 걸림"""
    g = driver_full()
    a, out, jam = 0.0, [], False
    for i in range(int(360 * turns / step) + 1):
        chi = step * i
        a, j = _push(C_at(g, chi), a)
        jam = jam or j
        out.append((chi, a))
    return tuple(out), jam


def play(chi, a):
    g = C_at(driver_full(), chi)
    res = []
    for sgn in (1, -1):
        lo, hi = 0.0, 8.0
        if g.intersection(A_studs(a + sgn * hi)).area < 1e-6:
            res.append(hi)
            continue
        for _ in range(20):
            mid = (lo + hi) / 2
            if g.intersection(A_studs(a + sgn * mid)).area > 1e-6:
                hi = mid
            else:
                lo = mid
        res.append(lo)
    return tuple(res)


def check():
    log, jam = simulate()
    am = dict(log)
    adv = [am[360.0 * k] - am[360.0 * (k + 1)] for k in range(3)]
    moving = [c % 360 for (c, a), (c0, a0) in zip(log[1:], log[:-1]) if abs(a - a0) > 1e-9 and c > 360]
    span = (min(moving), max(moving)) if moving else (0, 0)
    pl = [play(c + 360, am[c + 360]) for c in (0, 40, 80, 250, 300, 340)]
    both = max(max(x) for x in pl)
    one = [c for c in range(0, 360, 2) if c not in range(170, 206) and max(play(c + 360, am[c + 360])) > 2.0]
    g1, g0 = gap_angles()
    ch = P.cross_hole()
    wall_a = min_wall(disc_plan())
    mid_in = (D - RS) + SR      # 테 안 스터드 바깥 끝(C 중심에서)
    rims = len(polys(rim()))
    bad, worst, nov = overlaps()
    mir = (affinity.scale(rim(), 1, -1, origin=(0, 0))).symmetric_difference(rim()).area
    return [
        ("레고·출력 부품끼리 겹치지 않음(쉬는·미는 자세 다섯)", not bad, "; ".join(bad[:6]) if bad else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³"),
        ("축 길이: A 축 = 빔 + A + 부시, C 축 = 빔 + C + 12이 기어 + 부시(아래 끝 = 빔 밑면)",
         Z_BUSH_A[1] <= Z_AXLE["A"][1] + 1e-9 and Z_BUSH_C[1] <= Z_AXLE["C"][1] + 1e-9 and abs(BEAM_X[8] - D) < 1e-9,
         f"A 축 {Z_BUSH_A[1]:.1f} ≤ 24, C 축 {Z_BUSH_C[1]:.1f} ≤ 48, C 축 = 빔 9번 구멍"),
        ("스터드 끝 ~ C 앞판(닿지 않음), 스터드가 A 밑으로 안 나옴", Z_C_TOP - PLATE_T - Z_PIN[1] >= 0.2 and Z_PIN[0] >= Z_A,
         f"앞판 밑면 z {Z_C_TOP - PLATE_T:.1f}, 스터드 끝 z {Z_PIN[1]:.1f}"),
        ("뒤집어 끼우는 C: STL 을 y 거울로 뽑음(끼우면 2D 모양 그대로)", True, f"테의 좌우 차이 {mir:.2f} mm² — 거울로 뽑지 않으면 끼웠을 때 이만큼 어긋남"),
        ("C 한 바퀴에 A 한 칸(36°) — 세 바퀴", all(abs(x - 36.0) < 0.3 for x in adv), " / ".join(f"{x:.2f}°" for x in adv)),
        ("걸림 없음(테·탭핏 모두 있을 때)", not jam, "걸림 없음" if not jam else "걸림"),
        ("A 가 움직이는 구간(C 의 각, 탭핏이 A 를 볼 때 180°)", span[1] - span[0] < 60, f"{span[0]:.1f}° ~ {span[1]:.1f}° ({span[1] - span[0]:.1f}° 동안)"),
        ("쉬는 동안 A 헐거움(양쪽 1° 안 — 양옆 스터드가 테 바깥면에)", both < 1.0, f"최대 {both:.2f}° (C 각 0·40·80·250·300·340°)"),
        ("틈이 이웃 스터드 위를 지나 한쪽이 풀리는 C 각(책 구조 그대로)", len(one) < 70,
         f"{min(one) if one else '-'}° ~ {max(one) if one else '-'}° 사이 {2 * len(one)}°(미는 구간 172~204° 빼고)"),
        ("테 틈(탭핏 기준)", rims == 1, f"{g0:.1f}° ~ +{g1:.1f}° (테 한 조각, 설계표 ±34°)"),
        ("테 안 스터드 ~ 테 안쪽 면(닿지 않음)", RI - mid_in >= 1.0, f"{RI - mid_in:.2f} mm"),
        ("테·탭핏 아래 끝 ~ A 원판 윗면", Z_RIM0 - T >= 0.4, f"{Z_RIM0 - T:.1f} mm"),
        ("A 원판 ~ C 축(축 반지름 2.56)", D - RAD - AXLE_R >= 2.0, f"{D - RAD - AXLE_R:.2f} mm"),
        ("살 두께: 테 / 탭핏 끝 폭", RIM_T >= 2.0 and 2 * TAP_W1 >= 2.0, f"{RIM_T:.1f} / {2 * TAP_W1:.1f} mm"),
        ("살 두께: A 구멍 사이 / C 허브", wall_a >= 2.0 and HUB_R - P.AX_LEN / 2 >= 2.0, f"{wall_a:.2f} / {HUB_R - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: C 앞판 2 mm 보다 얇은 곳", thin_area(plate_plan()) < 0.5, f"{thin_area(plate_plan()):.2f} mm²"),
    ]


# ── 그림 ─────────────────────────────────────────────
def _scene(f, chi, a, title, note):
    bm, pts = beam(9, 0, 0)
    f.lego(bm, "beam9", 0.45, 0.9, dash="4 2")
    f.printed(rot(disc_plan(), a), 0.9)
    f.lego(A_studs(a), "pin", 1.0, 0.8)
    f.printed(C_at(rim(), chi), 1.0, "hp2", 1.3)
    f.printed(C_at(tappet().difference(P.cross_hole()), chi), 1.0, "hp2", 1.3)
    f.path(C_at(Point(0, 0).buffer(RO, 120), chi), "none", LC.PRINT_STROKE, 0.9, dash="4 3")
    f.axle(0, 0, a, key="axle3")
    f.axle(D, 0, chi, key="axle6")
    hole_numbers(f, pts, dy=-5.6)
    f.arc_arrow(D, 0, 46, 60, 110)
    f.text(D / 2, -50, title, "t")
    f.text(D / 2, -57, note, "s")


def draw():
    out = []
    f = Fig(820, 560)
    f.text(20, 32, "070 스터드 원판 간헐 회전 — 스터드 원판 A 1개, 구동 바퀴 C 1개 + 레고 핀 10개(스터드)", "h", "start", px=True)
    f.at(200, 250, 3.6)
    f.printed(disc_plan())
    cross_mark(f, 0, 0)
    for k in range(NS):
        round_mark(f, *_pol(RS, 36 * k))
    f.label(*_pol(RS, 36), 26, 46, f"핀 구멍 10개(반지름 {RS:.0f})", "start", cls="s")
    f.label(*_pol(9.5, 0), -24, 46, "표시 구멍", "end", cls="s")
    f.dimension(-RAD, -RAD - 5, RAD, -RAD - 5, f"지름 {2 * RAD:.0f}, 두께 7.8", (0, 14))
    f.at(625, 240, 3.2)
    f.printed(plate_plan(), 0.5)
    f.printed(rim(), 1.0, "hp2", 1.3)
    f.printed(tappet().difference(P.cross_hole()), 1.0, "hp2", 1.3)
    cross_mark(f, 0, 0)
    g1, g0 = gap_angles()
    f.label(*_pol(RO - 1.5, 160), -84, 26, "테", "start", cls="s")
    f.text(-84, 21, f"바깥 반지름 {RO:.1f}", "s", "start")
    f.text(-84, 16.5, f"두께 {RIM_T:.0f}, 높이 {RIM_H:.0f}", "s", "start")
    f.label(*_pol(RO - 2.5, 235), -84, -38, "앞판(창 3개)", "start", cls="s")
    f.label(RO * 0.6, 0.8, 22, 50, "탭핏 B", "start", cls="s")
    f.label(RO + 0.3, 0, 26, -50, f"테의 틈(±{g1:.0f}°)", "start", cls="s")
    f.text(0, -RO - 9, "뒷면(A 쪽)에서 본 C", "s")
    notes(f, 470, [
        f"테 바깥 반지름 {RO:.1f} = A 의 ±36° 스터드 중심까지 거리 {D36:.1f} − 스터드 반지름 {SR} − 틈 {CLR}. 쉬는 동안 그 두 스터드가 테 바깥면에 닿는다.",
        "테의 틈은 한 바퀴 동안 스터드가 C 쪽에서 지나가는 자리(+틈 0.25)만큼 판 것이다. 탭핏은 틈 가운데에 있다.",
        "C 의 층(뒤 → 앞): 허브 → 테·탭핏(높이 8, 스터드와 같은 높이) → 앞판(두께 3.2). 탭핏 끝은 테 바깥 반지름보다 0.25 길다(밀린 스터드가 꼭 36° 에서 놓이게).",
    ])
    out.append(f.save("070-parts.svg", "070 스터드 원판 간헐 회전 부품 그림"))

    log, _ = simulate()
    am = dict(log)
    f = Fig(860, 600)
    f.text(20, 32, "070 조립 — 위에서 본 모습(C 의 앞판은 점선 원으로만). 눕힌 9칸 빔 1번에 A, 9번에 C", "h", "start", px=True)
    f.at(150, 240, 2.3)
    _scene(f, 360.0, am[360.0], "쉬는 자세", "스터드 하나는 테 안, 양옆 둘은 테 바깥면")
    hole_tag(f, 0, 0, "1번", dx=0, dy=-13)
    hole_tag(f, D, 0, "9번", dx=0, dy=-13)
    cpush = 360.0 + 186.0
    f.at(540, 240, 2.3)
    _scene(f, cpush, am[cpush], "미는 자세", "탭핏이 안의 스터드를 틈으로 내보낸다")
    y = notes(f, 400, [
        "1) 9칸 빔(검정)을 눕혀 1번에 3칸 축(노랑), 9번에 6칸 축(빨강)을 위에서 꽂는다.  2) 1번에 A, 구멍 10개에 핀(검정)을 위에서 꽂고(스터드) 부시.",
        "3) 9번에 C(테가 아래 = A 쪽).  4) 9번 축에 12이 기어 손잡이 + 부시. 위에서 보아 C 를 반시계로 돌리면 A 는 시계로 한 칸씩.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "스터드 원판 A", "1개", disc_plan()), ("print", "구동 바퀴 C", "1개", plate_plan())])
    out.append(f.save("070-assembly.svg", "070 스터드 원판 간헐 회전 조립 그림"))
    return out
