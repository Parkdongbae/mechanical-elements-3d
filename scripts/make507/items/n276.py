# 276 세 갈래 정폭 캠 — 세 갈래로 둥글게 퍼진 캠이 돌면, 캠 양쪽에 닿은 롤러 두 개가 달린 틀(막대)이 좌우로 오간다.
# 두 롤러 중심 사이가 늘 캠의 「지름」(롤러 중심이 지나는 길에서 잰 것)과 같아 스프링 없이 늘 닿는다. 캠 한 바퀴에 3번 왕복.
# 설계표: docs/mm507-sheets/276.md (롤러 중심 길 ρ(ψ) = a + b·cos 3ψ, ρ(ψ) + ρ(ψ+180°) = 2a)
# 짜임은 117(지름 일정 캠과 요크)과 같은 생각을 옆으로 눕힌 것이다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 276
NAME = "세 갈래 정폭 캠"

D = 6 * STUD        # 두 롤러 중심 사이 48 = 5×7 틀 왼변·오른변 가운데 구멍 사이
A0 = D / 2          # 24
B3 = 6.0            # 세 갈래 깊이(막대가 ±6, 오감 12)
RR = 5.0            # 롤러 반지름(지름 10)
BUSH_R = 3.6


def rho(a):
    """롤러 중심 길(캠 로컬 각 a 도)"""
    return A0 + B3 * math.cos(math.radians(3 * a))


@lru_cache(None)
def pitch():
    return polar_poly(rho, 2880)


@lru_cache(None)
def cam_body():
    return pitch().buffer(-RR, 64)


def cam_plan():
    return cam_body().difference(P.cross_hole())


def roller_plan():
    return Point(0, 0).buffer(RR, 96).difference(P.round_hole())


PARTS = [
    dict(file="276-three-lobe-cam.stl", label="세 갈래 정폭 캠", count=1, make=lambda: CM.layers([(cam_plan(), 0, T)]), probe=None),
    dict(file="276-roller.stl", label="롤러(지름 10)", count=2, make=lambda: CM.layers([(roller_plan(), 0, T)]), probe=[(0, 0)]),
]

GUIDE = dict(
    principle="세 갈래 캠은 축을 지나 어느 방향으로 재도 「왼쪽 롤러 중심~오른쪽 롤러 중심」이 48 mm 로 같아요. 그래서 두 롤러가 늘 함께 닿아, 한쪽 롤러가 갈래 끝에 밀려 나가면 반대쪽 롤러는 골로 따라 들어가요. 캠이 한 바퀴 돌면 틀이 스프링 없이 좌우로 3번 오가요.",
    lego=[("beam9", 3, "뒤 받침 1, 안내 빔 2"), ("frame5x7", 1, "오가는 틀(막대)"), ("pin", 4), ("pin_free", 2, "롤러 축"),
          ("axle5", 1), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "9칸 빔(검정) 하나를 세로로 세워 뒤 받침으로 써요. 5번 구멍(가운데)이 캠 축 자리예요.",
        "9칸 빔 두 개를 가로로 놓아, 가운데 5번 구멍을 뒤 받침의 2번·8번 구멍 앞에 핀(검정)으로 달아요. 이 두 빔이 안내 빔이에요.",
        "5×7 틀(검정)을 가로로 눕혀(긴 변이 위아래) 두 안내 빔 사이에 끼워요. 왼변 가운데(3번)와 오른변 가운데(3번) 구멍에 마찰 없는 핀(연회색)을 앞으로 나오게 꽂고 롤러를 하나씩 끼워요.",
        "5칸 축(연회색)을 뒤 받침 5번 구멍에 뒤에서 꽂고 부시(연회색)를 끼운 뒤(틀 안 빈칸에 들어가요), 캠을 두 롤러 사이에 끼워요.",
        "앞에 부시와 12이 기어(검정) 손잡이를 달아요. 앞에서 보아 반시계로 고르게 돌리며 틀이 몇 번 오가는지, 두 롤러가 늘 캠에 닿는지 봐요.",
    ],
    ask=["한쪽 롤러가 갈래 끝에 닿을 때 반대쪽 롤러는 캠의 어디에 닿아 있을까요?",
         "갈래가 3개라 한 바퀴에 3번 오가요. 갈래 수를 짝수(4개)로 하면 두 롤러가 늘 함께 닿을 수 있을까요?"],
    note="캠 1개와 롤러 2개 모두 바닥에 눕혀 지지대 없이 뽑아요.",
    simplify=["책 그림의 막대와 막대 안내 대신, 레고 5×7 틀이 두 안내 빔 사이에서 좌우로만 미끄러져요. 두 롤러는 틀 왼변·오른변 가운데 구멍에 달렸어요.",
              "책 그림은 갈래가 깊어(오감 = 롤러 사이의 1/3) 롤러가 작아야 골에 들어가요. 출력 롤러는 지름 10 mm 보다 작게 만들 수 없어서(핀 구멍 둘레 살 2 mm), 갈래를 조금 얕게(오감 12 mm = 1/4) 해 롤러가 골까지 닿게 했어요.",
              "책 원문은 「캠 지름이 어느 방향이나 같다」고 하지만, 롤러가 있으면 같은 것은 롤러 중심이 지나는 길의 지름(48 mm)이에요. 캠 자체의 지름은 롤러 반지름만큼 줄인 것이라 방향마다 조금 달라요."],
)


def roller_x(c):
    """캠이 c 도(반시계) 돌았을 때 오른쪽·왼쪽 롤러 중심 x(닿음 계산)"""
    cam = rot(cam_body(), c)

    def touch(sign):
        lo, hi = 0.0, 40.0
        for _ in range(30):
            mid = (lo + hi) / 2
            if Point(sign * mid, 0).buffer(RR, 48).intersection(cam).area > 1e-6:
                lo = mid
            else:
                hi = mid
        return sign * hi
    return touch(1), touch(-1)


def bar_x(c):
    """틀(막대) 가로 자리: 오른쪽 롤러 중심 − 24 = 6·cos 3c"""
    return rho(-c) - A0


def _scene(f, c, title):
    X = bar_x(c)
    g, pts = beam(9, 0, -32, 90)
    f.lego(g, "beam9", 0.45, 0.9, dash="4 2")
    for yg in (-24, 24):
        gb, gp = beam(9, -32, yg)
        f.lego(gb, "beam9", 0.95)
        if yg == 24:
            hole_numbers(f, gp, dy=6.2)
    fr, bot, left, right, top = frame(7, 5, X - D / 2, -16)
    f.lego(fr, "frame5x7", 0.95)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    f.lego(Point(0, 0).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.printed(rot(cam_plan(), c), 0.9)
    for x in (X + D / 2, X - D / 2):
        f.printed(mv(roller_plan(), x, 0), 1.0, "hp2")
        f.pin(x, 0, "pin_free")
    f.axle(0, 0, c, key="axle5")
    f.arc_arrow(0, 0, 9, c + 30, c + 100)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy + f.s * 51, title, "t", px=True)


def draw():
    out = []
    f = Fig(800, 470)
    f.text(20, 32, "276 세 갈래 정폭 캠 1개 + 롤러 2개", "h", "start", px=True)
    f.at(250, 230, 5.0)
    f.printed(cam_plan())
    f.polyline(list(pitch().exterior.coords), C["red"], 0.9, dash="4 3", close=True)
    cross_mark(f, 0, 0)
    for a in (0, 40, 100):
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        r1, r2 = rho(a), rho(a + 180)
        f.line(-r2 * ca, -r2 * sa, r1 * ca, r1 * sa, "dim", True, True)
    f.label(rho(0), 0, 34, 30, f"축을 지나 재면 어느 방향이든 {D:.0f}(점선 위 마주 보는 두 점)", "start")
    f.label((A0 - B3 - RR) * math.cos(math.radians(60)), (A0 - B3 - RR) * math.sin(math.radians(60)), 22, 36,
            f"골 반지름 {A0 - B3 - RR:.0f}", "end")
    f.label(A0 + B3 - RR, 0, 30, -14, f"갈래 끝 반지름 {A0 + B3 - RR:.0f}", "start")
    f.text(0, -A0 - B3 - 3, "빨간 점선: 롤러 중심이 지나는 길(마주 보는 두 점 사이가 늘 48)", "s")
    f.at(670, 200, 5.0)
    f.printed(roller_plan())
    round_mark(f, 0, 0)
    f.text(0, -RR - 4, f"롤러 지름 {2 * RR:.0f}, 구멍 Ø5.1", "s")
    f.text(0, -RR - 7.5, "같은 것 2개", "s")
    notes(f, 420, [f"캠 두께 7.8, 반지름 {A0 - B3 - RR:.0f}~{A0 + B3 - RR:.0f} mm. 롤러 중심 길 ρ = 24 + 6·cos 3ψ: 마주 보는 두 방향의 합이 늘 48.",
                   "캠이 1/3 바퀴 돌 때마다 틀이 12 mm 를 갔다 온다(한 바퀴에 3번)."], x=20)
    out.append(f.save("276-parts.svg", "276 세 갈래 정폭 캠과 롤러 부품 그림"))

    f = Fig(860, 600)
    f.text(20, 32, "276 조립 — 앞에서 본 모습(뒤 받침 빔은 점선)", "h", "start", px=True)
    f.at(220, 240, 3.5)
    _scene(f, 0, "오른쪽 롤러가 갈래 끝: 틀이 가장 오른쪽")
    f.label(-28, 24, -36, 40, "9칸 안내 빔(검정)", "start")
    f.label(0, -32, 12, -41, "뒤 받침 9칸 빔(5번 = 캠 축)", "start")
    f.at(630, 240, 3.5)
    _scene(f, 60, "60° 더 돌면: 틀이 가장 왼쪽")
    f.label(bar_x(60) - D / 2, 0, -50, 36, "롤러(왼변 3번 핀)", "start")
    f.line(bar_x(60), -40, bar_x(0), -40, "arr", True, True)
    f.text(-24, -41, "틀 12 mm", "s", "end")
    y = notes(f, 450, [
        "층(뒤 → 앞): 뒤 받침 9칸 빔 → 안내 빔 2개·5×7 틀·부시 → 캠·롤러 2개 → 부시 → 12이 기어 손잡이. 축은 5칸 축(연회색).",
        "뒤 받침 9칸 빔: 5번 구멍 = 캠 축, 2번·8번 구멍 = 안내 빔의 5번 구멍(핀). 틀은 안내 빔 사이 틈 0.8 mm 로 좌우로만.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "세 갈래 정폭 캠", "1개", cam_plan()), ("print", "롤러", "2개", roller_plan())])
    out.append(f.save("276-assembly.svg", "276 세 갈래 정폭 캠 조립 그림"))
    return out


def check():
    widths, gaps, xs = [], [], []
    for c in range(0, 360, 2):
        xr, xl = roller_x(c)
        widths.append(xr - xl)
        gaps.append(abs(xr - rho(-c)))
        xs.append(xr - A0)
    stroke = max(xs) - min(xs)
    mid = (max(xs) + min(xs)) / 2
    cycles = sum(1 for i in range(len(xs)) if xs[i - 1] < mid <= xs[i])
    body = cam_body()
    ch = P.cross_hole()
    # 롤러 중심 길의 오목한 곳 곡률 반지름(롤러가 골에 들어가려면 롤러 반지름보다 커야 함)
    t = np.linspace(0, 2 * np.pi, 20000, endpoint=False)
    r = A0 + B3 * np.cos(3 * t)
    r1, r2 = -3 * B3 * np.sin(3 * t), -9 * B3 * np.cos(3 * t)
    k = (r * r + 2 * r1 * r1 - r * r2) / (r * r + r1 * r1) ** 1.5
    conc = 1 / abs(k[k < 0]).max()
    pa = np.degrees(np.arctan(np.abs(r1) / r)).max()
    win_x = (6 * STUD - 7.2) / 2
    return [
        ("두 롤러 중심 사이가 늘 48(닿음 계산)", max(abs(w - D) for w in widths) < 0.05, f"{min(widths):.3f}~{max(widths):.3f} mm"),
        ("롤러 중심 길: 마주 보는 두 방향의 합이 늘 48", max(abs(rho(a) + rho(a + 180) - D) for a in range(0, 180)) < 1e-9, "ρ(ψ)+ρ(ψ+180°) = 48"),
        ("롤러 중심이 설계 길과 같음", max(gaps) < 0.05, f"벗어남 최대 {max(gaps):.3f} mm"),
        ("캠 한 바퀴에 3번 왕복", cycles == 3, f"{cycles}번"),
        ("틀 오감", abs(stroke - 2 * B3) < 0.1, f"{stroke:.2f} mm"),
        ("롤러가 골에 들어감(골 곡률 반지름 > 롤러)", conc > RR + 1.0, f"골 {conc:.1f} mm > 롤러 {RR:.0f} mm"),
        ("가장 큰 압력각", pa < 45, f"{pa:.1f}°"),
        ("살 두께: 캠 십자 구멍 둘레", body.exterior.distance(ch) >= 2.0, f"{body.exterior.distance(ch):.2f} mm"),
        ("살 두께: 롤러", RR - P.PIN_D / 2 >= 2.0, f"{RR - P.PIN_D / 2:.2f} mm"),
        ("부시 ~ 틀 안쪽 변(가장 가까울 때)", win_x - B3 - BUSH_R >= 0.5, f"{win_x - B3 - BUSH_R:.2f} mm"),
        ("틀이 안내 빔 사이에서 위아래 틈", 24 - 3.6 - (16 + 3.6) >= 0.5, f"{24 - 3.6 - (16 + 3.6):.1f} mm"),
    ]
