# 400 네 동작 이송 장치(재봉틀) — 캠 C 가 돌면 ① 돌기가 막대 B 를 들어 이송 이가 솟고(올림) ② 둘째 캠이 막대 A 를 밀어
# A·B 가 함께 앞(왼쪽)으로 가고(앞으로) ③ 돌기가 지나가면 B 가 제 무게로 내려앉고(내림) ④ 고무줄이 A 를 되돌린다(뒤로).
# 설계표: docs/mm507-sheets/400.md (네 동작 차례 τ: 0~0.20 올림, 0.20~0.45 앞으로, 0.45~0.65 내림, 0.65~0.90 뒤로, 나머지 쉼)
# 책은 A 를 캠의 옆면(면 캠)으로 밀지만, 레고 축 방향에 맞춰 A 를 미는 일을 같은 축의 둘째 원판 캠이 한다(simplify 에 적음).
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 400
NAME = "네 동작 이송 장치"

PIN_R = 2.4
RP0, HF = 16.0, 6.0       # 미는 캠: 핀 중심 반지름(쉼) 16, 앞으로 6
RL0, HL = 16.5, 3.0       # 드는 캠: B 발 중심 반지름(쉼) 16.5, 들림 3 → B 가 −4.3°~+4.3° 로 기울어 이 끝이 거의 곧게 오르내림
RF = 4.0                  # B 발(둥근 바닥) 반지름
HY = 3 * STUD             # A 틀 위 왼쪽 구멍 높이 24 = B 의 돌쩌귀
B_LF, B_HF = 19.0, 6.0    # B 로컬: 돌쩌귀 → 발 중심 (19, −6) — 앞으로·뒤로 동안 발이 캠 꼭대기 양옆으로 3 mm 씩
B_LEN, B_HW = 66.0, 3.0   # B 막대 길이·반폭(막대 가운데 선은 돌쩌귀보다 3 아래 → 이 끝이 돌쩌귀 높이 근처)
B_YC, BOSS_R = -3.0, 4.6  # 막대 가운데 선 높이, 돌쩌귀 둘레 반지름
TEETH = [(54.0 + 3.0 * k) for k in range(4)]   # 이송 이 4개(로컬 x 시작), 높이 2
TIP = (66.0, B_YC + B_HW + 2.0)  # 자취를 그리는 점(마지막 이 끝)
LOCK = (7.5 * math.cos(math.radians(225)), 7.5 * math.sin(math.radians(225)))   # 두 캠을 잇는 핀 구멍
DOT = (11.0 * math.cos(math.radians(110)), 11.0 * math.sin(math.radians(110)))
BUSH_R = 3.75
XB = 5 * STUD             # 뒤 받침 둘째 빔 x = 40


def g_(x):
    return x - math.sin(2 * math.pi * x) / (2 * math.pi)


def Lp(u):
    u %= 1.0
    if u < 0.20:
        return g_(u / 0.20)
    if u < 0.45:
        return 1.0
    if u < 0.65:
        return 1 - g_((u - 0.45) / 0.20)
    return 0.0


def Fp(u):
    u %= 1.0
    if u < 0.20:
        return 0.0
    if u < 0.45:
        return g_((u - 0.20) / 0.25)
    if u < 0.65:
        return 1.0
    if u < 0.90:
        return 1 - g_((u - 0.65) / 0.25)
    return 0.0


def r_lift(a):
    """드는 캠 피치(B 발 중심이 지나는 곡선) — 로컬 각 a, 세계 위쪽(90°)에 오는 때 τ = (90 − a)/360"""
    return RL0 + HL * Lp((90.0 - a) / 360.0)


def r_push(a):
    """미는 캠 피치(A 핀 중심) — 세계 왼쪽(180°)에 오는 때 τ = (180 − a)/360"""
    return RP0 + HF * Fp((180.0 - a) / 360.0)


@lru_cache(None)
def lift_body():
    return polar_poly(r_lift, 2880).buffer(-RF, 64)


@lru_cache(None)
def push_body():
    return polar_poly(r_push, 2880).buffer(-PIN_R, 64)


def _holes():
    return unary_union([P.cross_hole(), P.round_hole(*LOCK)])


def lift_plan():
    return lift_body().difference(_holes())


def push_plan():
    return push_body().difference(_holes())


def dot():
    return Point(*DOT).buffer(1.5, 24)


@lru_cache(None)
def bar_local():
    """막대 B(로컬: 돌쩌귀 구멍이 원점, 오른쪽으로 뻗음): 막대 + 발 + 이송 이"""
    top = B_YC + B_HW
    bar = LineString([(0, B_YC), (B_LEN - B_HW, B_YC)]).buffer(B_HW, 32)
    boss = Point(0, 0).buffer(BOSS_R, 48)
    foot = unary_union([box(B_LF - RF, -B_HF, B_LF + RF, B_YC), Point(B_LF, -B_HF).buffer(RF, 48)])
    teeth = [Polygon([(x, top - 0.5), (x, top + 2.0), (x + 3.0, top - 0.5)]) for x in TEETH]
    return unary_union([bar, boss, foot] + teeth)


def bar_plan():
    return bar_local().difference(P.round_hole())


def _mk(plan):
    return lambda: CM.layers([(plan(), 0, T - 0.6), (plan().difference(dot()), T - 0.6, T)])


PARTS = [
    dict(file="400-lift-cam.stl", label="드는 캠(돌기)", count=1, make=_mk(lift_plan), probe=None),
    dict(file="400-push-cam.stl", label="미는 캠", count=1, make=_mk(push_plan), probe=None),
    dict(file="400-bar-b.stl", label="막대 B(발·이송 이)", count=1, make=lambda: CM.layers([(bar_plan(), 0, T)]), probe=[(0, 0)]),
]

GUIDE = dict(
    principle="캠 C 가 한 바퀴 도는 동안 이송 이가 네 동작을 해요. ① 돌기가 막대 B 를 들어 이가 솟고 ② 둘째 캠이 A 를 밀어 A·B 가 함께 왼쪽(앞)으로 천을 보내고 ③ 돌기가 지나가면 B 가 제 무게로 내려앉고 ④ 고무줄이 A·B 를 오른쪽으로 되돌려요. 이 끝은 네모를 그려요.",
    lego=[("beam9", 2, "뒤 받침"), ("beam11", 2, "안내 빔"), ("frame5x7", 1, "막대 A"), ("pin", 5), ("pin_free", 1, "미는 핀"),
          ("pin3_free", 1, "B 돌쩌귀"), ("pin3", 1, "고무줄 고정"), ("axle5", 1), ("bush", 1), ("gear12", 1, "손잡이"),
          ("band_white", 1, "되돌림")],
    steps=[
        "9칸 빔(검정) 두 개를 세로로 세워 5칸(40 mm) 떨어지게 놓아요. 왼쪽이 P, 오른쪽이 Q 예요. P 의 5번 구멍(가운데)이 캠 축 자리예요.",
        "11칸 빔(자홍) 두 개를 가로로 대요. 위 빔은 6번 구멍을 P 의 9번, 11번 구멍을 Q 의 9번에, 아래 빔은 6번을 P 의 1번, 11번을 Q 의 1번에 핀(검정)으로 달아요.",
        "5×7 틀(검정)을 세로로(긴 변이 위아래) 두 빔 사이에 끼워요. 이것이 막대 A 예요(왼쪽·오른쪽으로만 미끄러져요). 왼변 가운데(4번) 구멍에 마찰 없는 핀(연회색)을 앞으로 나오게 꽂아요.",
        "5칸 축(연회색)을 P 의 5번에 뒤에서 꽂고 부시를 끼워요. 미는 캠, 드는 캠 순서로 점이 앞을 보게 끼우고, 두 캠의 작은 둥근 구멍을 핀(검정)으로 이어요. 미는 캠 둘레가 A 의 핀 오른쪽에 닿게 해요. 앞에 12이 기어 손잡이를 끼워요.",
        "막대 B 의 구멍을 A 의 왼쪽 위 모서리(1번) 구멍에 3칸 마찰 없는 핀(황갈색)으로 달아요. B 의 발이 드는 캠 위에 얹혀요. A 의 오른쪽 아래 구멍의 핀과 Q 의 2번 구멍에 꽂은 3칸 핀(파랑)에 흰 고무줄을 걸어요. 손잡이를 반시계로 돌려 봐요.",
    ],
    ask=["이송 이 끝이 그리는 네모의 네 변은 각각 무엇이 만드나요(올림·앞으로·내림·뒤로)?",
         "B 가 내려올 때와 A 가 돌아올 때 캠이 미는 것이 아니에요. 무엇이 그 일을 할까요? 그것을 빼면 어떻게 될까요?"],
    note="캠 2개는 점(오목)이 위로 오게, 막대 B 는 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요. 캠을 끼울 때 점이 모두 앞을 봐야 작은 구멍이 맞아요.",
    common=[],
    simplify=["책의 캠 C 는 둘레의 돌기로 B 를 들고, 옆면(비스듬한 면)으로 A 를 앞으로 밀어요. 레고 축 방향에 맞추려고 A 를 미는 일을 같은 축에 붙인 둘째 원판 캠이 해요. 네 동작의 차례와 되돌림 방법(B 는 제 무게, A 는 용수철)은 책과 같아요.",
              "책의 용수철 대신 상자의 흰 고무줄로 A 를 되돌려요.",
              "책 그림의 앞으로 가는 쪽(왼쪽)과 바늘판은 설계표대로예요. 바늘판은 만들지 않고 그림에 점선으로만 보여요."],
)


def tau_of(theta):
    return (theta / 360.0) % 1.0


def a_x(theta):
    """A 틀 왼변 x(= 미는 핀 중심): 캠이 θ 반시계로 돌았을 때 핀을 캠 몸에 닿을 때까지 오른쪽에서 민 자리"""
    body = rot(push_body(), theta)
    lo, hi = 10.0, 30.0
    for _ in range(36):
        m = (lo + hi) / 2
        if Point(-m, 0).buffer(PIN_R, 48).intersection(body).area > 1e-7:
            lo = m
        else:
            hi = m
    return -hi


def b_angle(theta, xa):
    """B 가 제 무게로 내려앉아 발이 드는 캠에 닿는 각(도, 반시계 +)"""
    body = rot(lift_body(), theta)
    foot = Point(B_LF, -B_HF).buffer(RF, 48)
    lo, hi = -10.0, 30.0
    for _ in range(36):
        m = (lo + hi) / 2
        if mv(rot(foot, m, 0, 0), xa, HY).intersection(body).area > 1e-7:
            lo = m
        else:
            hi = m
    return hi


def place_bar(xa, beta, g=None):
    return mv(rot(bar_local() if g is None else g, beta, 0, 0), xa, HY)


def tip_world(xa, beta):
    c, s = math.cos(math.radians(beta)), math.sin(math.radians(beta))
    return xa + TIP[0] * c - TIP[1] * s, HY + TIP[0] * s + TIP[1] * c


@lru_cache(None)
def track(step=2.0):
    out = []
    th = 0.0
    while th < 360.0 - 1e-9:
        xa = a_x(th)
        be = b_angle(th, xa)
        out.append((th, xa, be, tip_world(xa, be)))
        th += step
    return out


PH = [("올림", 0.0, 0.20, "#d03020"), ("앞으로", 0.20, 0.45, "#3a9a3a"), ("내림", 0.45, 0.65, "#3060c0"), ("뒤로", 0.65, 0.90, "#e08020"), ("쉼", 0.90, 1.0, "#94a3b8")]


def _scene(f, th, title, big=True):
    xa = a_x(th)
    be = b_angle(th, xa)
    for xb in (0, XB):
        g, pts = beam(9, xb, -32, 90)
        f.lego(g, "beam9", 0.45, 0.9, dash="4 2")
    for yg in (-32, 32):
        g, pts = beam(11, -40, yg)
        f.lego(g, "beam11", 0.95)
        if yg == 32 and big:
            hole_numbers(f, pts, dy=6.0, every=5)
    fr, bot, left, right, top = frame(5, 7, xa, -24)
    f.lego(fr, "frame5x7", 0.95)
    f.lego(Point(0, 0).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.printed(rot(push_plan(), th), 0.45, sw=0.9)
    f.printed(rot(lift_plan(), th), 0.9, "hp2")
    f.pin(xa, 0, "pin_free")
    f.pin(xa + 32, -24)
    f.pin(XB, -24, "pin3")
    band = LineString([(xa + 32, -24), (XB, -24)]).buffer(1.0)
    f.path(band, LC.color_of("band_white")[0], LC.color_of("band_white")[1], 0.8)
    f.printed(place_bar(xa, be, bar_plan()), 1.0)
    f.pin(xa, HY, "pin3_free")
    f.axle(0, 0, th, key="axle5")
    f.arc_arrow(0, 0, 9, 200, 280)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 46, title, "t", px=True)
    return xa, be


def draw():
    out = []
    f = Fig(820, 470)
    f.text(20, 32, "400 드는 캠 · 미는 캠 · 막대 B — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(120, 200, 4.4)
    f.printed(lift_plan())
    f.path(dot(), "#ffffff", LC.PRINT_STROKE, 1.0)
    cross_mark(f, 0, 0)
    round_mark(f, *LOCK)
    f.polyline(list(polar_poly(r_lift, 720).exterior.coords), C["red"], 0.8, dash="3 3", close=True)
    f.text(0, -27, f"드는 캠: 반지름 {RL0 - RF:.0f} → {RL0 + HL - RF:.0f}(돌기)", "s")
    f.label(LOCK[0], LOCK[1], -26, -18, "핀 구멍(두 캠을 이음)", "start")
    f.at(330, 200, 4.4)
    f.printed(push_plan())
    f.path(dot(), "#ffffff", LC.PRINT_STROKE, 1.0)
    cross_mark(f, 0, 0)
    round_mark(f, *LOCK)
    f.polyline(list(polar_poly(r_push, 720).exterior.coords), C["red"], 0.8, dash="3 3", close=True)
    f.text(0, -27, f"미는 캠: 반지름 {RP0 - PIN_R:.1f} → {RP0 + HF - PIN_R:.1f}", "s")
    f.label(DOT[0], DOT[1], 10, 26, "점(윗면, 앞을 보게)", "start")
    f.at(470, 170, 4.4)
    f.printed(bar_plan())
    round_mark(f, 0, 0)
    f.label(B_LF, -B_HF - RF, B_LF + 6, -20, f"발(둥근 바닥 반지름 {RF:.0f})", "start")
    f.label(TEETH[1], B_YC + B_HW + 1.5, TEETH[1] - 8, 16, "이송 이 4개", "end")
    f.label(0, BOSS_R, -2, 14, "돌쩌귀 구멍 Ø5.1", "middle")
    f.dimension(0, -14, B_LEN, -14, f"막대 B 길이 {B_LEN:.0f}", (0, 15))
    notes(f, 360, ["빨간 점선: 드는 캠은 B 발 중심이, 미는 캠은 A 핀 중심이 지나가는 곡선(캠 둘레를 발 반지름 4, 핀 반지름 2.4 만큼 밖으로 옮긴 것).",
                   "드는 캠의 돌기는 한 바퀴의 0~0.65 동안 B 를 3 mm 들고(올림·앞으로 동안 머묾), 미는 캠은 0.20~0.90 동안 A 를 6 mm 민다.",
                   "두 캠은 십자 구멍과 작은 핀 구멍으로 한 몸이 된다. 점(오목)이 둘 다 앞을 봐야 핀 구멍이 맞는다.",
                   "뽑기: 캠은 점이 위, 막대 B 는 그대로 눕혀서. 지지대 없음."], x=20)
    out.append(f.save("400-parts.svg", "400 네 동작 이송 장치 부품 그림"))

    tr = track()
    f = Fig(840, 700)
    f.text(20, 32, "400 조립 — 앞에서 본 모습(뒤 받침 빔은 점선, 미는 캠은 연하게)", "h", "start", px=True)
    f.at(170, 250, 3.3)
    _scene(f, 0.0, "쉼(이가 숨음)")
    f.label(-40, 32, -44, 50, "11칸 안내 빔 1번", "start")
    f.label(-22, -20, -50, -36, "막대 A(5×7 틀)", "start")
    f.at(560, 250, 3.3)
    xa, be = _scene(f, 120.0, "앞으로 가는 중(B 들림)")
    f.label(xa + 30, HY + 8, 26, 50, "막대 B(출력)", "start")
    f.label(XB - 8, -24, 30, -42, "흰 고무줄(되돌림)", "start")
    # 자취
    f.at(330, 482, 7.0)
    f.text(330, 428, "이송 이 끝의 자취(캠 한 바퀴, 7배 크게)", "t", px=True)
    x0 = min(r[3][0] for r in tr)
    y0 = min(r[3][1] for r in tr)
    cx = (x0 + max(r[3][0] for r in tr)) / 2
    cy = (y0 + max(r[3][1] for r in tr)) / 2
    for nm, a, b, col in PH:
        pts = [(r[3][0] - cx, r[3][1] - cy) for r in tr if a <= tau_of(r[0]) <= b + 1e-9]
        if len(pts) > 1:
            f.polyline(pts, col, 2.4)
            mid = pts[len(pts) // 2]
            f.text(mid[0] + (6 if nm in ("뒤로", "올림") else -6), mid[1] - 1, nm, "s", "start" if nm in ("뒤로", "올림") else "end", color=col)
    y = notes(f, 560, [
        "층(뒤 → 앞): 9칸 빔 P·Q → 11칸 안내 빔·막대 A(5×7 틀)·부시 → 미는 캠 → 드는 캠·막대 B → 12이 기어 손잡이.",
        "위 안내 빔: 6번 → P 의 9번, 11번 → Q 의 9번.  아래: 6번 → P 의 1번, 11번 → Q 의 1번.  캠 축 = P 의 5번(5칸 축).",
        "A 왼변 4번 구멍의 핀이 미는 캠에, B 는 A 왼쪽 위 모서리 구멍에 3칸 핀으로. 고무줄은 A 오른쪽 아래 구멍 핀 ↔ Q 2번 구멍 3칸 핀.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "드는 캠", "1개", lift_plan()), ("print", "미는 캠", "1개", push_plan()), ("print", "막대 B", "1개", bar_plan())])
    out.append(f.save("400-assembly.svg", "400 네 동작 이송 장치 조립 그림"))
    return out


def check():
    tr = track()

    def seg(a, b):
        return [r for r in tr if a + 0.01 <= tau_of(r[0]) <= b - 0.01]

    lift, fwd, drop, back = seg(0.0, 0.20), seg(0.20, 0.45), seg(0.45, 0.65), seg(0.65, 0.90)
    span = lambda rows, i: max(r[3][i] for r in rows) - min(r[3][i] for r in rows)
    W = span(tr, 0)
    H = span(tr, 1)
    # 핀이 피치 곡선을 따름(A 위치 = −피치)
    err_a = max(abs(r[1] + r_push(180.0 - r[0])) for r in tr)
    # B 의 다른 곳이 캠에 닿지 않음
    worst_b = 0.0
    for r in tr[::3]:
        b = place_bar(r[1], r[2], bar_plan()).difference(mv(rot(Point(B_LF, -B_HF).buffer(RF + 0.05), r[2], 0, 0), r[1], HY))
        worst_b = max(worst_b, b.intersection(rot(lift_body(), r[0])).area)
    # 압력각(미는 캠)
    pa = 0.0
    for a in np.linspace(0, 360, 1441):
        d = (r_push(a + 0.05) - r_push(a - 0.05)) / math.radians(0.1)
        pa = max(pa, math.degrees(math.atan2(abs(d), r_push(a))))
    w_lift = min_wall(lift_plan())
    w_push = min_wall(push_plan())
    w_bar = min_wall(bar_plan())
    xa_max = max(r[1] for r in tr)
    xa_min = min(r[1] for r in tr)
    win = (xa_min + 28.4) - BUSH_R        # A 틀 오른변 안쪽 ~ 부시(A 가 가장 왼쪽일 때)
    pivot_clear = min(math.hypot(r[1], HY) - 3.6 for r in tr) - (RP0 + HF - PIN_R)   # 돌쩌귀 3칸 핀 ~ 미는 캠
    band_clear = 24.0 - 1.0 - (RP0 + HF - PIN_R)
    hidden = min(r[3][1] for r in tr)
    return [
        ("A 핀이 미는 캠 피치 곡선을 따름", err_a < 0.05, f"벗어남 최대 {err_a:.3f} mm"),
        ("B 는 발로만 캠에 얹힘(다른 곳 겹침 0)", worst_b < 1e-4, f"겹친 넓이 최대 {worst_b:.5f} mm²"),
        ("올림 동안 이 끝이 옆으로 거의 안 감", span(lift, 0) < 0.6, f"{span(lift, 0):.2f} mm (위로 {span(lift, 1):.1f})"),
        ("앞으로 동안 이 끝 높이가 거의 같음", span(fwd, 1) < 1.0, f"{span(fwd, 1):.2f} mm (옆으로 {span(fwd, 0):.1f})"),
        ("내림 동안 이 끝이 옆으로 거의 안 감", span(drop, 0) < 0.6, f"{span(drop, 0):.2f} mm (아래로 {span(drop, 1):.1f})"),
        ("뒤로 동안 이 끝 높이가 거의 같음(이가 숨은 동안)", span(back, 1) < 1.5, f"{span(back, 1):.2f} mm (옆으로 {span(back, 0):.1f})"),
        ("네모 크기(가로 = A 행정 6, 세로 7 이상)", abs(W - HF) < 0.8 and H >= 7.0, f"{W:.1f} × {H:.1f} mm"),
        ("앞으로 가는 쪽 = 왼쪽(A 가 왼쪽으로 6)", abs((xa_max - xa_min) - HF) < 0.05, f"A {xa_max:.1f} → {xa_min:.1f}"),
        ("미는 캠 압력각 40° 아래", pa < 40, f"최대 {pa:.1f}°"),
        ("살 두께: 드는 캠(십자·핀 구멍 둘레)", w_lift >= 2.0, f"{w_lift:.2f} mm"),
        ("살 두께: 미는 캠", w_push >= 2.0, f"{w_push:.2f} mm"),
        ("살 두께: 막대 B 돌쩌귀 구멍 둘레", w_bar >= 2.0, f"{w_bar:.2f} mm"),
        ("A 틀 오른변 안쪽 ~ 축 부시", win >= 0.5, f"{win:.2f} mm"),
        ("B 돌쩌귀 3칸 핀 ~ 미는 캠", pivot_clear >= 1.0, f"{pivot_clear:.2f} mm"),
        ("고무줄 ~ 미는 캠", band_clear >= 1.0, f"{band_clear:.2f} mm"),
        ("이 끝 가장 낮은 곳 / 가장 높은 곳", True, f"{hidden:.1f} / {max(r[3][1] for r in tr):.1f} mm"),
    ]
