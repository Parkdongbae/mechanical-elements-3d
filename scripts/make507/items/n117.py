# 117 요크 안의 캠과 롤러 — 지름이 일정한 캠이 위·아래 롤러를 함께 밀어, 롤러를 단 틀(요크)이 스프링 없이 오르내린다.
# 설계표: docs/mm507-sheets/117.md (롤러 중심 곡선 ρ(α) + ρ(α+180°) = 두 롤러 중심 사이, 최대·최소에서 40.5° 머문 뒤 코사인으로 넘어감)
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 117
NAME = "요크 안의 캠과 롤러"

D = 6 * STUD        # 두 롤러 중심 사이 48 = 5×7 틀 위·아래 변 구멍 사이
RR = 6.0            # 롤러 반지름(지름 12)
RHO_MIN, RHO_MAX = 17.5, 30.5   # 롤러 중심 곡선(합 48)
DWELL = 40.5        # 가장 낮은·높은 곳에서 머무는 각
BUSH_R = 3.6


def rho(a):
    """롤러 중심 곡선(캠 로컬 각 a 도)"""
    a = a % 360.0
    if a >= 180.0:
        return D - rho(a - 180.0)
    if a <= DWELL:
        return RHO_MIN
    return RHO_MIN + (RHO_MAX - RHO_MIN) * smooth((a - DWELL) / (180.0 - DWELL))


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
    dict(file="117-constant-cam.stl", label="지름 일정 캠", count=1, make=lambda: CM.layers([(cam_plan(), 0, T)]), probe=None),
    dict(file="117-roller.stl", label="롤러(지름 12)", count=2, make=lambda: CM.layers([(roller_plan(), 0, T)]), probe=[(0, 0)]),
]

GUIDE = dict(
    principle="이 캠은 축을 지나 어느 방향으로 재도 「위 롤러 중심~아래 롤러 중심」이 같아서(지름 일정), 위·아래 롤러에 늘 함께 닿아요. 캠이 돌면 한쪽 롤러를 밀고 다른 쪽은 따라와서, 틀(요크)이 스프링 없이 오르내려요. 가장 높은 곳과 낮은 곳에서는 잠깐 멈춰요.",
    lego=[("beam9", 3, "뒤 받침 1, 안내 빔 2"), ("frame5x7", 1, "요크"), ("pin", 4), ("axle5", 1), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "9칸 빔(검정) 하나를 가로로 놓아 뒤 받침으로 써요. 5번 구멍(가운데)이 캠 축 자리예요.",
        "9칸 빔 두 개를 세로로 세워, 가운데 5번 구멍을 뒤 받침의 2번·8번 구멍 앞에 핀(검정)으로 달아요. 이 두 빔이 안내 빔이에요.",
        "5×7 틀(검정)을 세로로 세워(긴 변이 위아래) 두 안내 빔 사이에 끼워요. 위 변 가운데(3번) 구멍과 아래 변 가운데(3번) 구멍에 핀(검정)을 앞으로 나오게 꽂고, 롤러를 하나씩 끼워요.",
        "5칸 축(연회색)을 뒤 받침 5번 구멍에 뒤에서 꽂고, 부시(연회색)를 끼운 뒤(틀 안 빈칸에 들어가요) 캠을 두 롤러 사이에 끼워요.",
        "앞에 부시와 12이 기어(검정)를 끼워 손잡이로 써요. 돌리면서 두 롤러가 늘 캠에 닿아 있는지, 틀이 위·아래에서 잠깐 멈추는지 봐요.",
    ],
    ask=["캠을 한 바퀴 돌리는 동안 틀은 몇 번 올라갔다 내려올까요? 위·아래에서 멈추는 동안 캠은 몇 도쯤 돌까요?",
         "아래 롤러를 떼어 내면 틀은 어떻게 될까요? 두 롤러가 함께 있어야 하는 까닭은 무엇일까요?"],
    note="캠 1개와 롤러 2개 모두 바닥에 눕혀 지지대 없이 뽑아요. 롤러 구멍(지름 5.1)은 핀 위에서 잘 돌아요.",
    simplify=["책 그림의 위·아래 막대와 막대 안내 대신, 틀 양옆의 빔이 틀을 위아래로만 움직이게 잡아요.",
              "판화의 손으로 그린 울퉁불퉁한 캠 대신, 위 최소·아래 최대 비율(약 1:2)을 지킨 매끈한 지름 일정 곡선으로 만들었어요(설계표와 같음)."],
)


def roller_tops(c):
    """캠이 c 도(반시계) 돌았을 때 위·아래 롤러 중심 높이(롤러가 캠에 닿는 자리, 계산)"""
    cam = rot(cam_body(), c)

    def touch(sign):
        lo, hi = 0.0, 40.0
        for _ in range(30):
            mid = (lo + hi) / 2
            if Point(0, sign * mid).buffer(RR, 48).intersection(cam).area > 1e-6:
                lo = mid
            else:
                hi = mid
        return sign * hi
    return touch(1), touch(-1)


def _scene(f, c, title):
    yt = rho(90.0 - c)
    yc = yt - D / 2
    g, pts = beam(9, -32, 0)
    f.lego(g, "beam9", 0.45, 0.9, dash="4 2")
    for xg in (-24, 24):
        gb, gp = beam(9, xg, -32, 90)
        f.lego(gb, "beam9", 0.95)
    fr, bot, left, right, top = frame(5, 7, -16, yc - D / 2)
    f.lego(fr, "frame5x7", 0.95)
    f.lego(Point(0, 0).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.printed(rot(cam_plan(), c), 0.9)
    for y in (yc + D / 2, yc - D / 2):
        f.printed(mv(roller_plan(), 0, y), 1.0, "hp2")
        f.pin(0, y)
    f.axle(0, 0, c, key="axle5")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 44, title, "t", px=True)
    return yc


def draw():
    out = []
    f = Fig(780, 470)
    f.text(20, 32, "117 지름 일정 캠 1개 + 롤러 2개", "h", "start", px=True)
    f.at(250, 230, 5.0)
    f.printed(cam_plan())
    f.polyline(list(pitch().exterior.coords), C["red"], 0.9, dash="4 3", close=True)
    cross_mark(f, 0, 0)
    for a in (90, 30, -30):
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        r1, r2 = rho(a), rho(a + 180)
        f.line(-r2 * ca, -r2 * sa, r1 * ca, r1 * sa, "dim", True, True)
    f.label(0, RHO_MAX, 18, 36, f"축을 지나 재면 어느 방향이든 {D:.0f}(점선 위 두 점)", "start")
    f.label((RHO_MIN - RR) * math.cos(math.radians(20)), (RHO_MIN - RR) * math.sin(math.radians(20)), 30, 14,
            f"가장 짧은 반지름 {RHO_MIN - RR:.1f}", "start")
    f.label(-(RHO_MAX - RR) * math.cos(math.radians(20)), -(RHO_MAX - RR) * math.sin(math.radians(20)), -40, -30,
            f"가장 긴 반지름 {RHO_MAX - RR:.1f}", "start")
    f.text(0, -RHO_MAX - 2, "빨간 점선: 롤러 중심이 지나는 곡선(서로 마주 보는 두 점 사이가 늘 48)", "s")
    f.at(640, 200, 5.0)
    f.printed(roller_plan())
    round_mark(f, 0, 0)
    f.text(0, -RR - 4, "롤러 지름 12, 구멍 Ø5.1", "s")
    f.text(0, -RR - 7, "같은 것 2개", "s")
    notes(f, 420, ["캠 두께 7.8, 반지름 11.5~24.5 mm. 지름 일정: 축을 지나는 한 줄 위에서 위 롤러 중심~아래 롤러 중심이 늘 48(틀 위·아래 구멍 사이).",
                   "캠이 반 바퀴에 13 mm 올리고 반 바퀴에 13 mm 내린다. 가장 높은 곳·낮은 곳에서 40° 남짓 머문다."], x=20)
    out.append(f.save("117-parts.svg", "117 지름 일정 캠과 롤러 부품 그림"))

    f = Fig(820, 600)
    f.text(20, 32, "117 조립 — 앞에서 본 모습(뒤 받침 빔은 점선)", "h", "start", px=True)
    f.at(210, 230, 3.6)
    _scene(f, 0, "틀이 가장 낮을 때")
    f.label(-27, -20, -34, -38, "9칸 안내 빔(검정)", "end")
    f.label(-16, 14, -34, 30, "5×7 틀(검정, 세움)", "end")
    f.at(600, 230, 3.6)
    yc = _scene(f, 180, "틀이 가장 높을 때")
    f.label(0, yc + D / 2 + RR, 14, 44, "위 롤러(위 변 3번 핀)", "start")
    f.label(0, yc - D / 2 - RR, 14, -40, "아래 롤러(아래 변 3번 핀)", "start")
    f.line(-42, -6.5, -42, 6.5, "arr", True, True)
    f.text(-45, -1, "13 mm", "s", "end")
    y = notes(f, 420, [
        "층(뒤 → 앞): 뒤 받침 9칸 빔 → 안내 빔 2개·5×7 틀·부시 → 캠·롤러 2개 → 부시 → 12이 기어 손잡이. 축은 5칸 축(연회색).",
        "뒤 받침 9칸 빔: 5번 구멍 = 캠 축, 2번·8번 구멍 = 안내 빔의 5번 구멍(핀). 틀은 안내 빔 사이 틈 0.8 mm 로 위아래로만.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "지름 일정 캠", "1개", cam_plan()), ("print", "롤러", "2개", roller_plan())])
    out.append(f.save("117-assembly.svg", "117 요크 안의 캠과 롤러 조립 그림"))
    return out


def check():
    widths, lifts, gaps = [], [], []
    for c in range(0, 360, 3):
        yt, yb = roller_tops(c)
        widths.append(yt - yb)
        lifts.append(yt - D / 2)
        gaps.append(abs(yt - rho(90.0 - c)))
    body = cam_body()
    bx = []
    for d in range(0, 180, 3):
        x0, y0, x1, y1 = rot(body, d).bounds
        bx.append(y1 - y0)
    ch = P.cross_hole()
    stroke = max(lifts) - min(lifts)
    dw = sum(1 for v in lifts if abs(v - max(lifts)) < 0.005) * 3
    return [
        ("두 롤러 사이가 늘 48(닿음 계산)", max(abs(w - D) for w in widths) < 0.05, f"{min(widths):.3f}~{max(widths):.3f} mm"),
        ("롤러 중심 곡선: 축을 지나는 지름이 늘 48", max(abs(rho(a) + rho(a + 180) - D) for a in range(0, 180)) < 1e-9, "ρ(α)+ρ(α+180°) = 48"),
        ("롤러 중심이 설계 곡선과 같음", max(gaps) < 0.05, f"벗어남 최대 {max(gaps):.3f} mm"),
        ("요크 오르내림", abs(stroke - (RHO_MAX - RHO_MIN)) < 0.1, f"{stroke:.2f} mm"),
        ("꼭대기에서 머묾(약 40°)", 30 <= dw <= 50, f"약 {dw}°"),
        ("살 두께: 캠 십자 구멍 둘레", body.exterior.distance(ch) >= 2.0, f"{body.exterior.distance(ch):.2f} mm"),
        ("살 두께: 롤러", RR - P.PIN_D / 2 >= 2.0, f"{RR - P.PIN_D / 2:.2f} mm"),
        ("부시~틀 안쪽 변(가장 가까울 때)", (D / 2 - 3.6) - (RHO_MAX - RHO_MIN) / 2 - BUSH_R >= 0.5,
         f"{(D / 2 - 3.6) - (RHO_MAX - RHO_MIN) / 2 - BUSH_R:.2f} mm"),
    ]
