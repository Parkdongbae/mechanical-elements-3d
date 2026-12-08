# 071 안쪽 테 잠금 간헐 회전 — 구동 바퀴 B 의 뒷면 테의 「안쪽 면」이 잠금 구실을 한다(070 의 짝).
# 쉬는 동안 원판 C 의 스터드 셋이 테 안에 있다: 가운데 하나는 두 축을 잇는 선 위, 위·아래 둘(±36°)은 테 안쪽 면에 안에서 닿는다.
# 탭핏 A 가 가운데 스터드를 치면 아래 스터드는 아래쪽 틈으로 테 밖으로 나가고, 새 스터드가 위쪽 틈으로 테 안에 들어온다.
# 설계표: docs/mm507-sheets/071.md (테 안쪽 반지름 = ±36° 스터드까지 거리 + 스터드 반지름, 탭핏 길이 = 그 거리 − 스터드 반지름)
# 스터드 = 상자의 레고 핀. 두 틈과 그 사이 가드 조각은 한 바퀴 동안 스터드가 테를 지나가는 자리를 계산으로 판 결과다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 71
NAME = "안쪽 테 잠금 간헐 회전"

D = 7 * STUD        # 두 축 사이 56 (9칸 빔 1번·8번 구멍)
NS = 10
RS = 36.0           # 스터드 원 반지름(C 중심에서)
SR = 2.4            # 스터드(레고 핀) 반지름
CLR = 0.25
RAD = RS + 5.6      # C 원판 반지름
D36 = math.sqrt(D ** 2 + RS ** 2 - 2 * D * RS * math.cos(math.radians(360 / NS)))   # ±36° 스터드 중심 ~ B 중심
RI = D36 + SR + CLR  # 테 안쪽 반지름
RIM_T = 3.0
RO = RI + RIM_T
TAP_LEN = D36 - SR - 0.15   # 탭핏 끝 반지름: 쉬는 위 스터드 밑을 0.15 띄워 지나간다
TAP_R0, TAP_W0, TAP_W1 = 6.0, 4.0, 1.4
HUB_R = 6.0
Z_RIM0 = T + 0.5
RIM_H = 8.0
PLATE_T = 3.2
Z_TOP = Z_RIM0 + RIM_H + PLATE_T
AXLE_R = 2.56


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


def studs_local():
    return unary_union([Point(*_pol(RS, 360.0 * k / NS)).buffer(SR, 32) for k in range(NS)])


def C_studs(a):
    """C 가 a 도 돌았을 때 스터드(C 중심 원점). a = 0 이면 스터드 하나가 +x(B 쪽)"""
    return rot(studs_local(), a)


@lru_cache(None)
def disc_plan():
    holes = [P.round_hole(*_pol(RS, 360.0 * k / NS)) for k in range(NS)]
    light = [P.round_hole(*_pol(19.0, 360.0 * k / 5 + 36), 13.0) for k in range(5)]
    mark = P.round_hole(*_pol(9.5, 0), 3.0)
    return Point(0, 0).buffer(RAD, 180).difference(unary_union(holes + light + [mark, P.cross_hole()]))


def tappet():
    """탭핏 A(로컬 +x), 끝이 좁아지는 쐐기"""
    xt = math.sqrt(TAP_LEN ** 2 - TAP_W1 ** 2)
    poly = Polygon([(0, -TAP_W0), (TAP_R0, -TAP_W0), (xt, -TAP_W1), (TAP_LEN + 1, -TAP_W1), (TAP_LEN + 1, TAP_W1), (xt, TAP_W1), (TAP_R0, TAP_W0), (0, TAP_W0)])
    return unary_union([poly, Point(0, 0).buffer(HUB_R, 48)]).intersection(Point(0, 0).buffer(TAP_LEN, 180))


def B_at(g, chi):
    """B 의 모양 g 를 chi 도 돌려 (D, 0) 에 놓음. chi = 180 이면 탭핏이 C 중심을 본다"""
    return mv(rot(g, chi), D, 0)


def _push(drv, a, step=0.05, lim=10.0):
    if drv.intersection(C_studs(a)).area < 1e-6:
        return a, False
    m = 0.0
    while m < lim:
        m += step
        if drv.intersection(C_studs(a - m)).area < 1e-6:
            lo, hi = m - step, m
            for _ in range(14):
                mm = (lo + hi) / 2
                if drv.intersection(C_studs(a - mm)).area < 1e-6:
                    hi = mm
                else:
                    lo = mm
            return a - hi, False
    return a, True


@lru_cache(None)
def tappet_only(step=0.5):
    tp = tappet()
    a, out = 0.0, []
    for i in range(int(360 * 2 / step) + 1):
        chi = step * i
        a, _ = _push(B_at(tp, chi), a)
        out.append((chi, a))
    return tuple(out)


@lru_cache(None)
def rim():
    """테 = 고리 − (둘째 바퀴 동안 스터드가 B 좌표에서 지나가는 자리 + 틈) → 위·아래 틈 둘과 가드 조각"""
    ring = Point(0, 0).buffer(RO, 240).difference(Point(0, 0).buffer(RI, 240))
    sweep = []
    for chi, a in tappet_only():
        if chi < 360:
            continue
        s = mv(C_studs(a), -D, 0).intersection(Point(0, 0).buffer(RO + SR + 1, 64))
        if not s.is_empty:
            sweep.append(rot(s, -chi))
    cut = unary_union(sweep).buffer(CLR * 0.9, 16)
    left = ring.difference(cut).buffer(-1.0, 16, join_style=2, mitre_limit=10).buffer(1.0, 16, join_style=2, mitre_limit=10)   # 뾰족한 끝(2 mm 보다 얇은 곳)을 덜어 냄
    return unary_union([p.simplify(0.02) for p in polys(left.intersection(ring)) if p.area > 8.0]).buffer(0)


def driver_full():
    return unary_union([rim(), tappet()])


def rim_pieces():
    """테 조각마다 (시작 각, 끝 각) — 로컬, 탭핏 = 0°"""
    out = []
    for p in polys(rim()):
        angs = sorted(math.degrees(math.atan2(y, x)) for x, y in p.exterior.coords)
        if angs[-1] - angs[0] > 300:   # 180° 를 넘어 이어진 큰 조각
            pos = [a for a in angs if a > 0]
            neg = [a for a in angs if a < 0]
            gaps = [(b - a, a, b) for a, b in zip(angs, angs[1:])]
            g = max(gaps)
            out.append((g[2], g[1] + 360))
        else:
            out.append((angs[0], angs[-1]))
    return sorted(out)


def plate_plan():
    disc = Point(0, 0).buffer(RO, 240)
    wins = []
    for c in (60, 180, 300):
        w = Polygon([(0, 0)] + [_pol(RO - 5.0, a) for a in np.linspace(c - 44, c + 44, 30)])
        wins.append(w.difference(Point(0, 0).buffer(HUB_R + 4.0, 64)))
    return disc.difference(unary_union(wins)).difference(P.cross_hole())


def _B_make():
    under = unary_union([rim(), tappet()]).difference(P.cross_hole()).intersection(Point(0, 0).buffer(RO - 0.05, 240))
    hub = Point(0, 0).buffer(HUB_R, 48).difference(P.cross_hole())
    return CM.layers([(plate_plan(), 0, PLATE_T), (under, PLATE_T - 0.01, PLATE_T + RIM_H), (hub, PLATE_T + RIM_H - 0.01, Z_TOP)])


PARTS = [
    dict(file="071-stud-disc.stl", label="스터드 원판 C(핀 구멍 10개)", count=1, make=lambda: CM.layers([(disc_plan(), 0, T)]), probe=None),
    dict(file="071-rim-wheel.stl", label="안쪽 테·탭핏 구동 바퀴 B", count=1, make=_B_make, probe=None),
]

GUIDE = dict(
    principle="구동 바퀴 B 의 뒷면에 테가 있고, 쉬는 동안 원판 C 의 스터드(핀) 셋이 테 안에 들어 있어요. 위·아래 두 스터드가 테의 안쪽 면에 닿아서 C 는 어느 쪽으로도 못 돌아요. "
              "탭핏 A 가 가운데 스터드를 치면 아래 스터드는 아래쪽 틈으로 나가고, 새 스터드가 위쪽 틈으로 들어와요. B 한 바퀴에 C 는 한 칸(36도)만 돌아요.",
    lego=[("beam9", 1, "받침"), ("pin", 10, "스터드"), ("axle3", 1, "C 축"), ("axle6", 1, "B 축"), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "스터드 원판 C 의 핀 구멍 10개에 핀(검정)을 끝까지 눌러 꽂아요. 모두 앞으로 나오게 해요.",
        "9칸 빔(검정)의 1번 구멍에 3칸 축(노랑), 8번 구멍에 6칸 축(빨강)을 뒤에서 꽂고, 뒤 끝에 부시(연회색)를 하나씩 끼워요. 두 축 사이는 56 mm(7칸)예요.",
        "1번 축에 C 를 핀이 앞을 보게 끼워요.",
        "8번 축에 구동 바퀴 B 를 테가 뒤(C 쪽)를 보게 끼워요. 탭핏이 C 반대쪽을 볼 때, 스터드 셋이 테 안에 들어가게(가운데 하나 + 위·아래 둘) C 를 돌려 맞춰요.",
        "8번 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 앞에서 볼 때 반시계로 돌려요.",
    ],
    ask=["070 번(테 바깥면에 기댐)과 비교해 보세요. 이번에는 스터드가 테의 어느 면에 기대나요? 틈은 몇 개인가요?",
         "탭핏이 가운데 스터드를 칠 때, 테 밖으로 나가는 스터드와 들어오는 스터드는 각각 어느 틈을 지나나요?"],
    note="C 는 넓은 면을 바닥에 눕혀 뽑아요. B 는 앞판(창 셋 난 판)을 바닥에 두면 테·탭핏·허브가 위로 서서 지지대가 필요 없어요.",
    common=[],
    simplify=["스터드는 상자의 레고 핀으로 했어요(원판에 핀 구멍 10개).",
              "책의 앞판은 속이 비쳐 보이게 그렸어요. 여기서는 앞판에 창 셋을 내어 안이 보이게 했어요.",
              "두 틈의 자리와 넓이는 스터드가 테를 지나가는 자리만큼 계산으로 팠어요. 책 그림의 틈보다 넓고, 위쪽 틈은 조금 뒤에 있어요(책 그림대로면 들어오는 스터드가 걸려요 — 설계표와 같은 결론).",
              "틈이 쉬는 스터드 자리를 지나는 동안에는 한쪽 잠금이 잠깐 풀려요. 책 그림 구조 그대로의 성질이에요.",
              "손잡이(12이 기어)와 받침 빔은 책에 없는 것을 더했어요."],
)


@lru_cache(None)
def simulate(turns=3, step=0.5):
    g = driver_full()
    a, out, jam = 0.0, [], False
    for i in range(int(360 * turns / step) + 1):
        chi = step * i
        a, j = _push(B_at(g, chi), a)
        jam = jam or j
        out.append((chi, a))
    return tuple(out), jam


def play(chi, a):
    g = B_at(driver_full(), chi)
    res = []
    for sgn in (1, -1):
        lo, hi = 0.0, 8.0
        if g.intersection(C_studs(a + sgn * hi)).area < 1e-6:
            res.append(hi)
            continue
        for _ in range(20):
            mid = (lo + hi) / 2
            if g.intersection(C_studs(a + sgn * mid)).area > 1e-6:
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
    both_c = [c for c in range(0, 360, 2) if max(play(c + 720, am[c + 720])) < 1.0]
    one = [c for c in range(0, 360, 2) if not (span[0] - 1 <= c <= span[1] + 1) and c not in both_c]
    pcs = rim_pieces()
    mid_out = (D - RS) + SR
    th = thin_area(rim())
    return [
        ("B 한 바퀴에 C 한 칸(36°) — 세 바퀴", all(abs(x - 36.0) < 0.5 for x in adv[1:]), " / ".join(f"{x:.2f}°" for x in adv)),
        ("걸림 없음(테·탭핏 모두 있을 때)", not jam, "걸림 없음" if not jam else "걸림"),
        ("C 가 움직이는 구간(B 의 각, 탭핏이 C 를 볼 때 180°)", span[1] - span[0] < 80, f"{span[0]:.1f}° ~ {span[1]:.1f}° ({span[1] - span[0]:.1f}° 동안)"),
        ("양쪽 잠금(헐거움 1° 안)인 B 각이 한 바퀴의 절반 넘음", len(both_c) > 90, f"{2 * len(both_c)}°, 한쪽만 잠기는 곳 {2 * len(one)}°(책 구조 그대로)"),
        ("테 조각 = 가드 + 큰 테(틈 둘)", len(pcs) == 2, " / ".join(f"{a:.0f}°~{b:.0f}°" for a, b in pcs)),
        ("가운데 스터드 ~ 탭핏 뿌리 쪽(가운데 스터드는 탭핏에 닿아야 함)", TAP_LEN > mid_out, f"탭핏 끝 {TAP_LEN:.2f} > 가운데 스터드 바깥 끝 {mid_out:.1f} mm"),
        ("테 안쪽 반지름 / 바깥 반지름", True, f"{RI:.2f} / {RO:.2f} mm (±36° 스터드까지 {D36:.2f})"),
        ("C 원판 ~ B 축", D - RAD - AXLE_R >= 2.0, f"{D - RAD - AXLE_R:.2f} mm"),
        ("살 두께: 테 / 탭핏 끝 폭 / 테의 2 mm 보다 얇은 곳", RIM_T >= 2.0 and 2 * TAP_W1 >= 2.0 and th < 1.0, f"{RIM_T:.1f} / {2 * TAP_W1:.1f} mm / {th:.2f} mm²"),
        ("살 두께: C 구멍 사이", min_wall(disc_plan()) >= 2.0, f"{min_wall(disc_plan()):.2f} mm"),
    ]


def _scene(f, chi, a, title, note):
    bm, pts = beam(9, 0, 0)
    f.lego(bm, "beam9", 0.45, 0.9, dash="4 2")
    f.printed(rot(disc_plan(), a), 0.9)
    f.lego(C_studs(a), "pin", 1.0, 0.8)
    f.printed(B_at(rim(), chi), 1.0, "hp2", 1.3)
    f.printed(B_at(tappet().difference(P.cross_hole()), chi), 1.0, "hp2", 1.3)
    f.path(B_at(Point(0, 0).buffer(RO, 120), chi), "none", LC.PRINT_STROKE, 0.9, dash="4 3")
    f.axle(0, 0, a, key="axle3")
    f.axle(D, 0, chi, key="axle6")
    hole_numbers(f, pts, dy=-5.6)
    f.arc_arrow(D, 0, 45, 60, 110)
    f.text(D / 2, -52, title, "t")
    f.text(D / 2, -59, note, "s")


def draw():
    out = []
    f = Fig(820, 560)
    f.text(20, 32, "071 안쪽 테 잠금 간헐 회전 — 스터드 원판 C 1개, 구동 바퀴 B 1개 + 레고 핀 10개", "h", "start", px=True)
    f.at(200, 250, 3.3)
    f.printed(disc_plan())
    cross_mark(f, 0, 0)
    for k in range(NS):
        round_mark(f, *_pol(RS, 36 * k))
    f.label(*_pol(RS, 36), 30, 50, f"핀 구멍 10개(반지름 {RS:.0f} 원 위)", "start")
    f.dimension(-RAD, -RAD - 5, RAD, -RAD - 5, f"지름 {2 * RAD:.0f}, 두께 7.8", (0, 14))
    f.at(610, 235, 3.2)
    f.printed(plate_plan(), 0.5)
    f.printed(rim(), 1.0, "hp2", 1.3)
    f.printed(tappet().difference(P.cross_hole()), 1.0, "hp2", 1.3)
    cross_mark(f, 0, 0)
    pcs = rim_pieces()
    small = min(pcs, key=lambda p: p[1] - p[0])
    f.label(*_pol(RO - 1.5, 180), -42, -22, f"테(안쪽 반지름 {RI:.1f})", "end")
    f.label(TAP_LEN * 0.6, 0, 22, 52, "탭핏 A", "start")
    f.label(*_pol(RO - 1.5, (small[0] + small[1]) / 2), 24, -48, "가드 조각", "start")
    f.label(*_pol(RO - 2.5, 240), -42, -44, "앞판(창 3개)", "end")
    f.text(0, -RO - 16, "뒷면(C 쪽)에서 본 B — 앞판에서 테·탭핏이 8 mm 솟음", "s")
    notes(f, 470, [
        f"테 안쪽 반지름 {RI:.1f} = C 의 ±36° 스터드 중심까지 거리 {D36:.1f} + 스터드 반지름 {SR} + 틈 {CLR}. 쉬는 동안 그 두 스터드가 테 안쪽 면에 닿는다.",
        f"탭핏 끝 {TAP_LEN:.1f} = {D36:.1f} − {SR} − 0.15: 밀린 스터드를 아래 자리에 놓고, 쉬는 위 스터드 밑을 스치듯 지난다.",
        "틈 둘(아래: 나가는 스터드, 위: 들어오는 스터드)은 한 바퀴 동안 스터드가 테를 지나는 자리만큼 계산으로 팠다.",
    ])
    out.append(f.save("071-parts.svg", "071 안쪽 테 잠금 간헐 회전 부품 그림"))

    log, _ = simulate()
    am = dict(log)
    f = Fig(860, 600)
    f.text(20, 32, "071 조립 — 앞에서 본 모습(B 의 앞판은 점선 원으로만). 9칸 빔 1번에 C, 8번에 B", "h", "start", px=True)
    f.at(150, 240, 2.5)
    _scene(f, 720.0, am[720.0], "쉬는 자세", "스터드 셋이 테 안, 위·아래 둘이 안쪽 면에 닿음")
    hole_tag(f, 0, 0, "1번", dx=0, dy=-13)
    hole_tag(f, D, 0, "8번", dx=0, dy=-13)
    cpush = 720.0 + 190.0
    f.at(540, 240, 2.5)
    _scene(f, cpush, am[cpush], "미는 자세", "아래 스터드가 아래 틈으로 나간다")
    y = notes(f, 410, [
        "1) C 의 구멍 10개에 핀(검정).  2) 9칸 빔(검정) 1번에 3칸 축(노랑), 8번에 6칸 축(빨강)을 뒤에서 꽂고 뒤 끝에 부시.",
        "3) 1번에 C(핀이 앞), 8번에 B(테가 뒤 = C 쪽).  4) 8번 축 앞에 12이 기어 손잡이. B 를 반시계로 돌리면 C 는 시계로 한 칸씩.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "스터드 원판 C", "1개", disc_plan()), ("print", "구동 바퀴 B", "1개", plate_plan())])
    out.append(f.save("071-assembly.svg", "071 안쪽 테 잠금 간헐 회전 조립 그림"))
    return out
