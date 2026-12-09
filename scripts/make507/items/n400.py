# 400 네 동작 이송 장치(재봉틀) — 캠 C 가 돌면 ① 돌기가 막대 B 를 들어 이송 이가 솟고(올림) ② 둘째 캠이 막대 A 를 밀어
# A·B 가 함께 앞(왼쪽)으로 가고(앞으로) ③ 돌기가 지나가면 B 가 제 무게로 내려앉고(내림) ④ 고무줄이 A 를 되돌린다(뒤로).
# 설계표: docs/mm507-sheets/400.md (네 동작 차례 τ: 0~0.20 올림, 0.20~0.45 앞으로, 0.45~0.65 내림, 0.65~0.90 뒤로, 나머지 쉼)
# 책은 A 를 캠의 옆면(면 캠)으로 밀지만, 레고 축 방향에 맞춰 A 를 미는 일을 같은 축의 둘째 원판 캠이 한다(simplify 에 적음).
#
# 틀 구멍(Studio 자료 64179): 세운 5×7 틀(막대 A)은 왼변·오른변 1·3·5·7번만 앞뒤로 뚫려 있고 2·4·6번은 옆 구멍이다.
# 그래서 막대 A 를 8 mm 올려(구멍 높이 −16~32) 미는 핀 = 왼변 3번(높이 0 = 캠 축 높이), B 돌쩌귀 = 왼쪽 위 모서리(7번, 높이 32),
# 고무줄 핀 = 오른쪽 위 모서리. B 의 발 자리(세계 좌표)는 그대로 두려고 발을 돌쩌귀 아래 14 로 늘렸다.
# 받침: 11칸 빔 P(x 0)·Q(x 48)를 세우고(구멍 높이 −40~40), 아래 끝 1번 구멍을 바닥에 눕힌 7×11 틀 뒤 긴 변의 2번·8번
# (앞뒤로 뚫린 옆 구멍)에 핀으로 꽂는다. 바닥 틀이 장치 앞으로 56 mm 나와 앞으로 넘어지지 않는다.
# 3D 좌표: x 오른쪽, y 뒤(앞 = −y), z 위(그림의 위 = z). 층(y): P·Q [0, 8] → 안내 빔·A·부시 [−8, 0] → 미는 캠 [−16, −8]
#   → 드는 캠·B [−24, −16] → 12이 기어 [−32, −24]. 바닥 틀 [z −44, −36], 뒤 긴 변 y [−8, 0].
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 400
NAME = "네 동작 이송 장치"

PIN_R = 2.4
RP0, HF = 16.0, 6.0       # 미는 캠: 핀 중심 반지름(쉼) 16, 앞으로 6
B_DOWN, B_UP = -5.0, 4.0  # 막대 B 기울기(도): 내려앉음 −5° ↔ 들림 +4° → 이 끝이 거의 곧게 10 mm 오르내림
RF = 4.0                  # B 발(둥근 바닥) 반지름
HY = 4 * STUD             # A 틀 위 왼쪽 구멍(왼변 7번) 높이 32 = B 의 돌쩌귀
B_LF, B_HF = 19.0, 14.0   # B 로컬: 돌쩌귀 → 발 중심 (19, −14) — 발 중심 세계 높이 18(앞으로·뒤로 동안 발이 캠 꼭대기 양옆으로 3 mm 씩)
B_LEN, B_HW = 66.0, 3.0   # B 막대 길이·반폭(막대 가운데 선은 돌쩌귀보다 3 아래 → 이 끝이 돌쩌귀 높이 근처)
B_YC, BOSS_R = -3.0, 4.6  # 막대 가운데 선 높이, 돌쩌귀 둘레 반지름
TEETH = [(54.0 + 3.0 * k) for k in range(4)]   # 이송 이 4개(로컬 x 시작), 높이 2
TIP = (66.0, B_YC + B_HW + 2.0)  # 자취를 그리는 점(마지막 이 끝)
LOCK = (7.5 * math.cos(math.radians(225)), 7.5 * math.sin(math.radians(225)))   # 두 캠을 잇는 핀 구멍
DOT = (11.0 * math.cos(math.radians(110)), 11.0 * math.sin(math.radians(110)))
BUSH_R = 3.75
XB = 6 * STUD             # 뒤 받침 둘째 빔 Q 의 x = 48 (바닥 틀 옆 구멍은 16 mm 마다라 40 이 안 됨)
AY0 = -2 * STUD           # 막대 A(세운 5×7 틀) 맨 아래 구멍 높이 −16
PQ_Z = (-5 * STUD, 5 * STUD)          # P·Q(11칸 빔) 구멍 높이 −40 ~ 40
GUIDE_Z = (-3 * STUD, 5 * STUD)       # 안내 11칸 빔 높이(P·Q 3번·11번)
GUIDE_X = (-4 * STUD, XB)             # 안내 빔 끝 구멍 x(5번 = P, 11번 = Q)
BAND_Z = HY                           # 고무줄 높이 = A 오른쪽 위 모서리 = Q 10번
# 층(y, 3D)
Y_PQ = (0.0, 8.0)
Y_L1 = (-8.0, 0.0)                    # 안내 빔·A·부시
Y_PUSH = (-8.1, -15.9)                # 미는 캠(뒷면, 앞면) — 점(오목)이 앞
Y_LIFT = (-16.1, -23.9)               # 드는 캠·막대 B
Y_GEAR = (-32.0, -24.0)
AXLE_Y = (12.0, -36.0)                # 6칸 축: 반 부시(P 뒤 y 8~12) ~ 12이 기어 앞 4 mm
FRAME_B = HOL.Frame("frame7x11", at=(-STUD, -4.0, PQ_Z[0]), i="-y", j="+x")   # 바닥에 눕힌 7×11 틀(긴 변 x −8~72)
FLOOR = PQ_Z[0] - 4.0                 # 바닥 z −44 = P·Q 아래 끝 = 바닥 틀 밑면


def frame_a(xa):
    """막대 A(세운 5×7 틀, 앞뒤 구멍 = y), 왼쪽 아래 구멍 (xa, AY0)"""
    return HOL.Frame("frame5x7", at=(xa, -4.0, AY0), i="+x", j="+z")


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


def beta_design(theta):
    """캠 각 θ 에서 막대 B 가 가질 기울기(도) — 드는 캠은 이것을 지키도록 발 자리를 깎아 낸 모양(아래 lift_body)"""
    return B_DOWN + (B_UP - B_DOWN) * Lp(theta / 360.0)


def foot_center(theta):
    """θ 에서 B 발 중심(세계): A 자리(미는 캠이 정함) + 돌쩌귀에서 기운 발"""
    xa = a_x(theta)
    b = math.radians(beta_design(theta))
    return (xa + B_LF * math.cos(b) + B_HF * math.sin(b), HY + B_LF * math.sin(b) - B_HF * math.cos(b))


@lru_cache(None)
def foot_path(n=1440):
    """캠에 붙은 좌표에서 본 발 중심 길(캠이 θ 반시계로 돌았으면 발을 −θ 돌려 봄)"""
    out = []
    for i in range(n):
        th = 360.0 * i / n
        x, y = foot_center(th)
        c, s_ = math.cos(math.radians(-th)), math.sin(math.radians(-th))
        out.append((x * c - y * s_, x * s_ + y * c))
    return out


def r_push(a):
    """미는 캠 피치(A 핀 중심) — 세계 왼쪽(180°)에 오는 때 τ = (180 − a)/360"""
    return RP0 + HF * Fp((180.0 - a) / 360.0)


@lru_cache(None)
def lift_body():
    """드는 캠: 발(반지름 RF)이 캠에 붙은 좌표에서 지나간 자리를 모두 깎고, 가운데(축 쪽) 덩어리만 남김 —
    그래서 B 는 늘 정한 기울기(beta_design)대로 얹힌다(발이 캠 꼭대기 옆으로 비켜 얹혀도 이 끝 높이가 그대로)."""
    pts = foot_path()
    swept = unary_union([LineString([pts[i], pts[(i + 1) % len(pts)]]).buffer(RF, 32) for i in range(len(pts))])
    rmax = max(math.hypot(*p) for p in pts)
    g = Point(0, 0).buffer(rmax, 256).difference(swept)
    core = max(polys(g), key=lambda q: q.area if q.contains(Point(0, 0)) else 0.0)
    return core.buffer(-0.05, 16).buffer(0.05, 16).simplify(0.01).buffer(0)   # 아주 짧은 변을 없앰(STL 물 샐 틈 없게)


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
    lego=[("frame7x11", 1, "바닥 틀(눕힘)"), ("beam11", 4, "받침 P·Q · 안내 빔 2"), ("frame5x7", 1, "막대 A"),
          ("pin", 8, "바닥 2 · 안내 빔 4 · 두 캠 이음 1 · 고무줄 1"), ("pin_free", 1, "미는 핀"),
          ("pin3_free", 1, "B 돌쩌귀"), ("pin3", 1, "고무줄 고정"), ("axle6", 1, "캠 축"), ("half_bush", 1), ("bush", 1),
          ("gear12", 1, "손잡이"), ("band_white", 1, "되돌림")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 좌우로 가게 바닥에 눕혀요. 뒤 긴 변 구멍은 왼쪽부터 1~11번이고 짝수 번은 앞뒤로 뚫린 옆 구멍이에요. 2번·8번에 핀(검정)을 앞에서 꽂아 반이 뒤로 나오게 하고, "
        "11칸 빔(자홍) 두 개를 세워 맨 아래 1번 구멍을 두 핀에 끼워요. 왼쪽이 P, 오른쪽이 Q 예요(구멍은 아래부터 1~11번, 48 mm 떨어짐).",
        "11칸 빔(자홍) 두 개를 가로로 P·Q 앞에 대요(구멍은 왼쪽부터 1~11번). 아래 빔은 5번 구멍을 P 의 3번, 11번 구멍을 Q 의 3번에, 위 빔은 5번을 P 의 11번, 11번을 Q 의 11번에 핀(검정)으로 달아요.",
        "5×7 틀(검정)을 세로로(긴 변이 위아래) 두 안내 빔 사이에 끼워요. 이것이 막대 A 예요(왼쪽·오른쪽으로만 미끄러져요). 왼변·오른변 구멍은 아래부터 1~7번이고 홀수 번만 앞뒤로 뚫려 있어요. "
        "왼변 3번 구멍에 마찰 없는 핀(연회색)을, 오른변 7번(오른쪽 위 모서리)에 핀(검정)을 앞으로 반 나오게 꽂아요.",
        "6칸 축(빨강)에 반 부시(노랑)를 끼워 P 의 6번 구멍에 뒤에서 꽂고, 앞에서 부시를 끼워요. 미는 캠, 드는 캠 순서로 점이 앞을 보게 끼우고 두 캠의 작은 둥근 구멍을 핀(검정)으로 이어요. "
        "미는 캠 둘레가 A 의 핀 오른쪽에 닿게 해요. 앞에 12이 기어 손잡이를 끼워요.",
        "막대 B 의 구멍을 A 의 왼쪽 위 모서리(왼변 7번) 구멍에 3칸 마찰 없는 핀(황갈색)으로 달아요. B 의 발이 드는 캠 위에 얹혀요. Q 의 10번 구멍에 3칸 핀(파랑)을 꽂고, "
        "그 핀과 A 오른쪽 위 모서리 핀에 흰 고무줄을 걸어요. 손잡이를 반시계로 돌려 봐요.",
    ],
    ask=["이송 이 끝이 그리는 네모의 네 변은 각각 무엇이 만드나요(올림·앞으로·내림·뒤로)?",
         "B 가 내려올 때와 A 가 돌아올 때 캠이 미는 것이 아니에요. 무엇이 그 일을 할까요? 그것을 빼면 어떻게 될까요?"],
    note="캠 2개는 점(오목)이 위로 오게, 막대 B 는 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요. 캠을 끼울 때 점이 모두 앞을 봐야 작은 구멍이 맞아요.",
    common=[],
    simplify=["책의 캠 C 는 둘레의 돌기로 B 를 들고, 옆면(비스듬한 면)으로 A 를 앞으로 밀어요. 레고 축 방향에 맞추려고 A 를 미는 일을 같은 축에 붙인 둘째 원판 캠이 해요. 네 동작의 차례와 되돌림 방법(B 는 제 무게, A 는 용수철)은 책과 같아요.",
              "책의 용수철 대신 상자의 흰 고무줄로 A 를 되돌려요. 드는 캠의 둘레는 B 의 발이 지나가는 자리를 깎아 낸 모양이라, 발이 캠 꼭대기에서 조금 비켜 얹혀도 B 의 기울기(이 끝 높이)가 그대로예요.",
              "받침(바닥 틀·11칸 빔 P·Q·안내 빔)과 손잡이는 책에 없는 것을 더했어요.",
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
    f.lego(box(-12, FLOOR, 76, FLOOR + STUD), "frame7x11", 0.35, 0.9, dash="4 2")
    for xb in (0, XB):
        g, pts = beam(11, xb, PQ_Z[0], 90)
        f.lego(g, "beam11", 0.45, 0.9, dash="4 2")
    for yg in GUIDE_Z:
        g, pts = beam(11, GUIDE_X[0], yg)
        f.lego(g, "beam11", 0.95)
        if yg == GUIDE_Z[1] and big:
            hole_numbers(f, pts, dy=6.0, every=5)
    for xb in (0, XB):
        for z in (PQ_Z[0],) + GUIDE_Z:
            f.pin(xb, z)
    fr, bot, left, right, top = frame(5, 7, xa, AY0)
    f.lego(fr, "frame5x7", 0.95)
    f.lego(Point(0, 0).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.printed(rot(push_plan(), th), 0.45, sw=0.9)
    f.printed(rot(lift_plan(), th), 0.9, "hp2")
    f.pin(xa, 0, "pin_free")
    f.pin(xa + 32, BAND_Z)
    f.pin(XB, BAND_Z, "pin3")
    band = LineString([(xa + 32, BAND_Z), (XB, BAND_Z)]).buffer(1.0)
    f.path(band, LC.color_of("band_white")[0], LC.color_of("band_white")[1], 0.8)
    f.printed(place_bar(xa, be, bar_plan()), 1.0)
    f.pin(xa, HY, "pin3_free")
    f.axle(0, 0, th, key="axle6")
    f.arc_arrow(0, 0, 9, 200, 280)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 50, title, "t", px=True)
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
    f.polyline(foot_path()[::4], C["red"], 0.8, dash="3 3", close=True)
    rs = [math.hypot(*p) - RF for p in foot_path()]
    f.text(0, -27, f"드는 캠: 반지름 {min(rs):.1f} → {max(rs):.1f}(돌기)", "s")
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
    f.label(B_LF, -B_HF - RF, B_LF + 6, -26, f"발(둥근 바닥 반지름 {RF:.0f})", "start")
    f.label(TEETH[1], B_YC + B_HW + 1.5, TEETH[1] - 8, 16, "이송 이 4개", "end")
    f.label(0, BOSS_R, -2, 14, "돌쩌귀 구멍 Ø5.1", "middle")
    f.dimension(0, -14, B_LEN, -14, f"막대 B 길이 {B_LEN:.0f}", (0, 15))
    notes(f, 360, ["빨간 점선: 드는 캠은 B 발 중심이, 미는 캠은 A 핀 중심이 지나가는 곡선(캠 둘레를 발 반지름 4, 핀 반지름 2.4 만큼 밖으로 옮긴 것).",
                   f"드는 캠은 B 가 한 바퀴의 0~0.65 동안 {B_UP - B_DOWN:.0f}° 들려 있게(올림·앞으로 동안 머묾) 발 자리를 깎은 모양, 미는 캠은 0.20~0.90 동안 A 를 6 mm 민다.",
                   "두 캠은 십자 구멍과 작은 핀 구멍으로 한 몸이 된다. 점(오목)이 둘 다 앞을 봐야 핀 구멍이 맞는다.",
                   "뽑기: 캠은 점이 위, 막대 B 는 그대로 눕혀서. 지지대 없음."], x=20)
    out.append(f.save("400-parts.svg", "400 네 동작 이송 장치 부품 그림"))

    tr = track()
    f = Fig(840, 700)
    f.text(20, 32, "400 조립 — 앞에서 본 모습(뒤 받침 빔은 점선, 미는 캠은 연하게)", "h", "start", px=True)
    f.at(170, 250, 3.3)
    _scene(f, 0.0, "쉼(이가 숨음)")
    f.label(GUIDE_X[0], GUIDE_Z[1], -44, 54, "11칸 안내 빔 1번", "start")
    f.label(-22, -12, -50, -30, "막대 A(5×7 틀)", "start")
    f.at(560, 250, 3.3)
    xa, be = _scene(f, 120.0, "앞으로 가는 중(B 들림)")
    f.label(xa + 30, HY + 8, 26, 50, "막대 B(출력)", "start")
    f.label(XB - 8, BAND_Z, 40, 16, "흰 고무줄(되돌림)", "start")
    f.label(60, FLOOR + 4, 46, -52, "바닥 틀(7×11, 눕힘)", "start")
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
        "층(뒤 → 앞): 11칸 빔 P·Q → 11칸 안내 빔·막대 A(5×7 틀)·부시 → 미는 캠 → 드는 캠·막대 B → 12이 기어 손잡이. P·Q 아래 끝은 바닥 틀 뒤 긴 변 2·8번(옆 구멍)에 핀.",
        "안내 빔(왼쪽부터 1~11번): 5번 → P, 11번 → Q. 아래 빔은 P·Q 의 3번, 위 빔은 11번(P·Q 구멍은 아래부터 1~11번). 캠 축 = P 의 6번(6칸 축).",
        "A 왼변 3번 구멍의 핀이 미는 캠에, B 는 A 왼쪽 위 모서리 구멍에 3칸 핀으로. 고무줄은 A 오른쪽 위 모서리 핀 ↔ Q 10번 구멍 3칸 핀.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "드는 캠", "1개", lift_plan()), ("print", "미는 캠", "1개", push_plan()), ("print", "막대 B", "1개", bar_plan())])
    out.append(f.save("400-assembly.svg", "400 네 동작 이송 장치 조립 그림"))
    return out


# ═════════════ 3D: 틀 구멍 방향·겹침·핀·축 길이·서 있기 ═════════════
PIN_Y = dict(guide=(-8.0, 8.0), base=(-8.0, 8.0), push=(0.0, -16.0), hinge=(0.0, -24.0), aband=(0.0, -16.0), qband=(8.0, -16.0),
             lock=(-8.0, -24.0))
HALF_BUSH_Y = (12.0, 8.0)
BUSH_Y = (0.0, -8.0)
BAND_Y = -12.0                        # 고무줄이 걸리는 높이(y): 미는 캠 층 가운데


def inserts_a():
    """막대 A(세운 5×7 틀) 구멍에 꽂는 것: 모두 앞뒤(y)"""
    return [("미는 핀(마찰 없음)", ("왼변", 3), "y"), ("B 돌쩌귀 3칸 핀", ("왼변", 7), "y"), ("고무줄 핀", ("오른변", 7), "y")]


def inserts_b():
    """바닥 틀(눕힌 7×11) 뒤 긴 변 옆 구멍에 꽂는 핀(y)"""
    return [("P 아래 핀", ("윗변", 2), "y"), ("Q 아래 핀", ("윗변", 8), "y")]


def _xz(g, y_back, y_front):
    """앞에서 본 평면 모양(x, z) → y_back ~ y_front 두께 입체(평면의 윗면이 앞 = −y 를 봄)"""
    return CM.prism(g, 0.0, y_back - y_front).transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y_back, 0.0)))


def _beam_xz(p0, p1, y0=Y_L1[1], y1=Y_L1[0]):
    n = int(round(math.dist(p0, p1) / STUD)) + 1
    g = LineString([p0, p1]).buffer(3.6, 24)
    holes_ = unary_union([Point(p0[0] + (p1[0] - p0[0]) * k / (n - 1), p0[1] + (p1[1] - p0[1]) * k / (n - 1)).buffer(2.45, 24) for k in range(n)])
    return _xz(g.difference(holes_), y0, y1)


def _pin(x, z, ys, r=2.4):
    import solids as SD
    return SD.cylinder((x, ys[0], z), (x, ys[1], z), r)


@lru_cache(None)
def static_solids():
    import solids as SD
    out = [("바닥 틀", SD.frame(FRAME_B))]
    out += [(f"받침 {nm}", _beam_xz((x, PQ_Z[0]), (x, PQ_Z[1]), *Y_PQ[::-1])) for nm, x in (("P", 0.0), ("Q", XB))]
    out += [(f"안내 빔 z{z:.0f}", _beam_xz((GUIDE_X[0], z), (GUIDE_X[1], z))) for z in GUIDE_Z]
    out += [(f"안내 핀 x{x:.0f} z{z:.0f}", _pin(x, z, PIN_Y["guide"])) for x in (0.0, XB) for z in GUIDE_Z]
    out += [(f"바닥 핀 x{x:.0f}", _pin(x, PQ_Z[0], PIN_Y["base"])) for x in (0.0, XB)]
    out += [("Q 고무줄 3칸 핀", _pin(XB, BAND_Z, PIN_Y["qband"])),
            ("6칸 축", SD.axle((0, AXLE_Y[0], 0), (0, AXLE_Y[1], 0))),
            ("반 부시", SD.tube((0, HALF_BUSH_Y[0], 0), (0, HALF_BUSH_Y[1], 0), 3.6)),
            ("부시", SD.tube((0, BUSH_Y[0], 0), (0, BUSH_Y[1], 0), BUSH_R)),
            ("12이 기어", SD.tube((0, Y_GEAR[1], 0), (0, Y_GEAR[0], 0), 7.0))]
    return out


def moving_solids(th):
    import solids as SD
    xa = a_x(th)
    be = b_angle(th, xa)
    lk = rot(Point(*LOCK), th, 0, 0)
    return [("막대 A(5×7 틀)", SD.frame(frame_a(xa))),
            ("미는 핀", _pin(xa, 0.0, PIN_Y["push"])), ("B 돌쩌귀 3칸 핀", _pin(xa, HY, PIN_Y["hinge"])),
            ("A 고무줄 핀", _pin(xa + 4 * STUD, BAND_Z, PIN_Y["aband"])), ("두 캠 이음 핀", _pin(lk.x, lk.y, PIN_Y["lock"])),
            ("미는 캠", _xz(rot(push_plan(), th), *Y_PUSH)), ("드는 캠", _xz(rot(lift_plan(), th), *Y_LIFT)),
            ("막대 B", _xz(place_bar(xa, be, bar_plan()), *Y_LIFT))]


ALLOWED = {("6칸 축", "미는 캠"), ("6칸 축", "드는 캠")}     # 십자 구멍에 꽂힌 축(축을 둥근 기둥으로 봐서 생기는 겹침)


def overlaps3d(n=12):
    import solids as SD
    st = static_solids()
    bad, worst, cnt = [], 0.0, 0

    def test(a, b, tag):
        nonlocal worst, cnt
        if (a[0], b[0]) in ALLOWED or (b[0], a[0]) in ALLOWED:
            return
        v, hit = SD.overlap(a[1], b[1])
        cnt += 1
        worst = max(worst, v)
        if hit:
            bad.append(f"{a[0]}↔{b[0]} {v:.2f} mm³{tag}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            test(st[i], st[j], "")
    for k in range(n):
        th = 360.0 * k / n + 7.0
        mv_ = moving_solids(th)
        for i in range(len(mv_)):
            for j in range(i + 1, len(mv_)):
                test(mv_[i], mv_[j], f" (θ {th:.0f}°)")
            for b in st:
                test(mv_[i], b, f" (θ {th:.0f}°)")
    return bad, worst, cnt


def stand_rows():
    bad, worst, cnt = overlaps3d()
    fb = FRAME_B
    x0, x1 = fb.hole("윗변", 1)[0] - 4, fb.hole("윗변", 11)[0] + 4
    y_front = fb.hole("아랫변", 1)[1] - 4
    front_part = min(AXLE_Y[1], Y_GEAR[0])
    low = min(GUIDE_Z[0] - 3.6, AY0 - 4, -(RP0 + HF - PIN_R)) - (FLOOR + STUD)
    ax_ok = abs((AXLE_Y[0] - AXLE_Y[1]) - 6 * STUD) < 1e-9 and AXLE_Y[0] >= HALF_BUSH_Y[0] and AXLE_Y[1] <= Y_GEAR[0]
    pins_ok = (abs(PIN_Y["hinge"][0] - PIN_Y["hinge"][1]) == 3 * STUD and PIN_Y["hinge"][1] <= Y_LIFT[1]
               and abs(PIN_Y["push"][1]) == 2 * STUD and PIN_Y["push"][1] <= Y_PUSH[1]
               and PIN_Y["lock"] == (Y_PUSH[0] + 0.1, Y_LIFT[1] - 0.1)
               and PIN_Y["qband"][1] < BAND_Y < PIN_Y["qband"][1] + STUD and PIN_Y["aband"][1] < BAND_Y)
    return [
        frame_a(-16.0).check_row(inserts_a(), "막대 A(5×7 틀): 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍(왼변·오른변 홀수 번)에만"),
        FRAME_B.check_row(inserts_b(), "바닥 틀: P·Q 아래 핀은 뒤 긴 변의 앞뒤로 뚫린 옆 구멍에"),
        ("레고·출력 부품끼리 겹치지 않음(입체, 캠 12 자세)", not bad,
         ("; ".join(bad[:6])) if bad else f"짝 {cnt}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 축 ↔ 캠 십자 구멍은 뺌)"),
        ("6칸 축: 반 부시(P 뒤) + P + 부시 + 미는 캠 + 드는 캠 + 12이 기어 — 양쪽에서 멈춤", ax_ok,
         f"축 y {AXLE_Y[0]:.0f} ~ {AXLE_Y[1]:.0f}, 반 부시 y {HALF_BUSH_Y[1]:.0f}~{HALF_BUSH_Y[0]:.0f}·부시가 P 앞뒤를 잡음, 12이 기어 앞으로 {Y_GEAR[0] - AXLE_Y[1]:.0f} mm 나옴"),
        ("핀 길이: 돌쩌귀 3칸 = A + 미는 캠 층 + B, 미는 핀 2칸 = A + 미는 캠 층, 이음 핀 = 두 캠, 고무줄 핀이 미는 캠 층까지", pins_ok,
         f"돌쩌귀 y {PIN_Y['hinge'][0]:.0f}~{PIN_Y['hinge'][1]:.0f}(B 앞면 {Y_LIFT[1]}), 고무줄 높이 y {BAND_Y}"),
        ("서 있기: 바닥 틀이 P·Q 아래·장치 앞까지 받침", x0 <= -STUD and x1 >= XB + STUD and y_front <= front_part - 15 and low > 3,
         f"바닥 틀 x {x0:.0f}~{x1:.0f}, y {y_front:.0f}~0 (가장 앞 부품 y {front_part:.0f}), 맨 아래 움직이는 부품 ~ 바닥 틀 윗면 {low:.1f} mm"),
    ]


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
    band_clear = BAND_Z - 1.0 - (RP0 + HF - PIN_R)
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
    ] + stand_rows()
