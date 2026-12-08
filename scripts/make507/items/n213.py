# 213 다른 종류의 멈추개 — 212 와 같은 일(태엽을 감는 바퀴 수 제한)을 하는 다른 멈추개.
# 아래 감기 바퀴 A 의 핀이 한 바퀴마다 멈춤 원판 B 의 홈 하나에 들어가 B 를 한 칸(18°) 민다.
# 홈은 B 둘레의 한 곳에 6개만 있고, 홈 줄이 끝나면 핀이 홈 없는 테에 막혀 A 가 더 못 돈다.
# 설계표: docs/mm507-sheets/213.md. 핀은 상자의 레고 핀. 핀을 A 축 가까이(8 mm) 두어 홈에 깊이(4 mm 넘게) 들어가게 했다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 213
NAME = "다른 종류의 멈추개"

D = 6 * STUD          # 두 축 사이 48 (9칸 빔 2번·8번 구멍), B 가 위
NSL = 6               # 홈 6개
PITCH = 18.0          # 홈 간격
RF = 8.0              # 핀이 도는 반지름(A 중심에서)
SR = 2.4              # 핀(레고 핀) 반지름
SLOT_W = 2 * SR + 0.5
_h = math.radians(PITCH / 2)
RE = D * math.cos(_h) - math.sqrt(RF ** 2 - (D * math.sin(_h)) ** 2)   # 핀이 홈 줄 방향 ±9° 선을 지나는 자리(B 중심에서)
RT = RE - SR - 0.3    # 홈 있는 낮은 테 반지름(핀이 홈 밖에서 닿지 않게)
RH = 44.0             # 높은 테 반지름(A 축에 닿지 않게)
SLOT_BOT = D - RF - SR - 0.5
LOW = (270 - PITCH * NSL / 2, 270 + PITCH * NSL / 2)   # 낮은 테 각 범위(로컬) 216°~324°
RA_T, RA_R, NT = 34.0, 30.0, 24   # A 톱니(이끝·이뿌리·수)
BOSS_L = 8.3          # B 뒤 허브 길이(A 원판 층을 건너 빔까지)
AXLE_R = 2.56


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


def slot_angles():
    """홈 가운데 각(로컬, β = 0). 아래(270°)가 A 쪽"""
    return [279.0 + PITCH * k for k in range(-3, 3)]


@lru_cache(None)
def stop_body():
    pts = []
    for a in np.linspace(LOW[1], LOW[0] + 360, 300):   # 높은 테(324° → 576°)
        pts.append(_pol(RH, a))
    for a in np.linspace(LOW[0], LOW[1], 120):         # 낮은 테(216° → 324°)
        pts.append(_pol(RT, a))
    g = Polygon(pts).buffer(0)
    cuts = [unary_union([LineString([_pol(SLOT_BOT, s), _pol(RH + 3, s)]).buffer(SLOT_W / 2, 24, cap_style=2),
                         Point(*_pol(SLOT_BOT, s)).buffer(SLOT_W / 2, 32)]) for s in slot_angles()]
    return g.difference(unary_union(cuts))


def engrave():
    return box(-0.8, 14, 0.8, RT - 6)   # 판화의 좁은 홈 — 쓰임을 알 수 없어 앞면에 0.6 mm 새긴 줄로만


def stop_plan():
    return stop_body().difference(P.cross_hole())


@lru_cache(None)
def saw_body():
    pts = []
    for k in range(NT):
        a = 360.0 * k / NT
        pts += [_pol(RA_R, a), _pol(RA_T, a + 360.0 / NT * 0.85), _pol(RA_R, a + 360.0 / NT * 0.92)]
    return Polygon(pts).buffer(0)


def saw_plan():
    light = [P.round_hole(*_pol(19.0, 60 * k + 30), 10.0) for k in range(6)]
    return saw_body().difference(unary_union(light + [P.cross_hole(), P.round_hole(RF, 0)]))


def _B_make():
    boss = Point(0, 0).buffer(6.0, 48).difference(P.cross_hole())
    return CM.layers([(stop_plan().difference(engrave()), 0, 0.6), (stop_plan(), 0.6 - 0.01, T), (boss, T - 0.01, T + BOSS_L)])


PARTS = [
    dict(file="213-stop-disc.stl", label="멈춤 원판 B(홈 6개)", count=1, make=_B_make, probe=None),
    dict(file="213-wind-wheel.stl", label="감기 바퀴 A(핀 구멍)", count=1, make=lambda: CM.layers([(saw_plan(), 0, T)]), probe=None),
]

GUIDE = dict(
    principle="감기 바퀴 A 가 한 바퀴 돌 때마다 핀이 멈춤 원판 B 의 홈 하나에 들어가 B 를 한 칸(18도) 밀어요. B 의 홈은 아래쪽에 6개뿐이라, "
              "홈 줄이 끝나면 핀이 홈 없는 테에 막혀 A 를 더 돌릴 수 없어요. 212 번은 볼록한 옆면이, 이것은 홈이 끝난 테가 핀을 막아요.",
    lego=[("beam9", 1, "받침"), ("pin", 1, "A 의 핀"), ("axle6", 1, "A 축"), ("axle5", 1, "B 축"), ("bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "감기 바퀴 A 의 가운데 가까운 둥근 구멍에 핀(검정)을 꽂아요(핀이 앞으로 나오게).",
        "9칸 빔(검정)을 세로로 세워 아래부터 1번~9번이라 해요. 2번 구멍에 6칸 축(빨강), 8번 구멍에 5칸 축(연회색)을 뒤에서 꽂고, 뒤 끝에 부시(연회색)를 하나씩 끼워요. 두 축 사이는 48 mm(6칸)예요.",
        "2번 축에 A 를 핀이 앞을 보게 끼워요.",
        "8번 축에 멈춤 원판 B 를 긴 허브가 빔 쪽을 보게 끼우고 앞에 부시를 끼워요. B 의 홈 6개가 아래(A 쪽)를 보게 해요.",
        "2번 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 한쪽 끝까지 감고, 거꾸로 반대쪽 끝까지 몇 바퀴인지 세어 봐요.",
    ],
    ask=["A 를 몇 바퀴 돌리면 멈추나요? 홈 수와 비교해 보세요.",
         "B 의 홈을 8개로 늘리면 몇 바퀴까지 감을 수 있을까요?"],
    note="두 부품 모두 넓은 면을 바닥에 두고 뽑아요(B 는 허브가 위로 섬). 지지대는 필요 없어요.",
    common=[],
    simplify=["책의 핀은 A 의 가장자리 가까이 있지만, 여기서는 A 축에서 8 mm 자리에 두었어요. 책 비율대로면 핀이 홈에 아주 얕게(1 mm 쯤) 들어가 출력한 부품으로는 미끄러져 빠져요. "
              "가까이 두면 핀이 홈 방향으로 거의 곧게 4 mm 넘게 들어가요.",
              "그래서 홈 밖의 낮은 테도 핀을 막아요. 책처럼 「높은 테」가 막는 것과 하는 일은 같아요(홈이 끝난 곳에서 멈춤).",
              "A 의 톱니는 책의 태엽 걸쇠용 톱니 모양을 따랐어요. 걸쇠는 만들지 않았으니 이 톱니는 멈추는 일에 쓰이지 않아요.",
              "B 의 가운데에서 위로 난 좁은 홈은 책 그림으로는 쓰임을 알 수 없어(설계표) 얇게 판 줄로만 두었어요.",
              "핀이 홈에 없을 때 B 를 잡아 두는 것은 없어요(책과 같음 — 마찰로 서 있어요). 손잡이·받침 빔은 책에 없는 것을 더했어요."],
)


@lru_cache(None)
def _aw():
    """핀이 홈에 들어 있는 A 각의 반폭(α = 90° 가운데)"""
    lo, hi = 0.0, 90.0
    for _ in range(40):
        m = (lo + hi) / 2
        px, py = RF * math.cos(math.radians(90 - m)), RF * math.sin(math.radians(90 - m))
        ang = math.degrees(math.atan2(py - D, px)) % 360
        if ang - 270 < PITCH / 2:
            lo = m
        else:
            hi = m
    return lo


def beta_of(alpha):
    """A 각 alpha(핀 방향, 반시계 +) → B 각(시계로 18°씩)"""
    j = math.floor((alpha + 90.0) / 360.0)
    ac = 90.0 + 360.0 * j
    w = _aw()
    if alpha <= ac - w:
        return -PITCH * j
    if alpha >= ac + w:
        return -PITCH * (j + 1)
    px, py = RF * math.cos(math.radians(alpha)), RF * math.sin(math.radians(alpha))
    ang = math.degrees(math.atan2(py - D, px)) % 360
    return -PITCH * j + (ang - (270 + PITCH / 2))


def pin_at(alpha):
    return Point(*_pol(RF, alpha)).buffer(SR, 32)


def B_at(beta):
    return mv(rot(stop_body(), beta), 0, D)


@lru_cache(None)
def stops(step=0.5):
    out = []
    for sgn in (1, -1):
        a = -90.0
        while abs(a + 90) < 360 * 10:
            if pin_at(a).intersection(B_at(beta_of(a))).area > 1e-4:
                break
            a += sgn * step
        out.append(a)
    return tuple(out)


def check():
    fwd, back = stops()
    turns = (fwd - back) / 360.0
    gmin = 9e9
    for a in np.arange(back + 1, fwd - 1, 1.0):
        gmin = min(gmin, pin_at(a).distance(B_at(beta_of(a))))
    depth = RT - (D - RF - SR)
    ax = min(B_at(beta_of(a)).distance(Point(0, 0)) for a in np.arange(back, fwd, 5.0))
    walls = thin_area(stop_body())
    return [
        ("A 한 바퀴에 B 한 칸(18°)", abs(beta_of(270) - beta_of(-90) + PITCH) < 1e-6, f"{beta_of(-90) - beta_of(270):.1f}°"),
        ("양 끝 멈춤 사이 A 바퀴 수(홈 6개 → 6바퀴 남짓)", 6.0 < turns < 7.5, f"{turns:.2f} 바퀴 (앞 끝 {fwd:.1f}°, 뒤 끝 {back:.1f}°)"),
        ("멈춤 사이 핀과 B 가 겹치지 않음(가장 가까운 거리)", gmin > 0.05, f"{gmin:.2f} mm"),
        ("핀이 홈에 들어가는 깊이(낮은 테 아래로)", depth >= 3.0, f"{depth:.2f} mm (책 비율이면 1 mm 쯤)"),
        ("핀 ~ 홈 바닥", D - RF - SR - SLOT_BOT >= 0.4, f"{D - RF - SR - SLOT_BOT:.2f} mm"),
        ("B(높은 테) ~ A 축 중심(축 반지름 2.56 보다 커야)", ax > AXLE_R + 1.0, f"{ax:.2f} mm"),
        ("살 두께: 홈 사이 이(2 mm 보다 얇은 곳 넓이) / 핀 구멍 ~ 십자 구멍", walls < 1.0 and RF - P.PIN_D / 2 - P.AX_LEN / 2 >= 2.0,
         f"{walls:.2f} mm² / {RF - P.PIN_D / 2 - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: A 구멍 사이", min_wall(saw_plan()) >= 2.0, f"{min_wall(saw_plan()):.2f} mm"),
    ]


def _scene(f, alpha, title, note, stop=False):
    bm, pts = beam(9, 0, -8, 90)
    f.lego(bm, "beam9", 0.45, 0.9, dash="4 2")
    f.printed(rot(saw_plan(), alpha), 0.55, "hp", 0.9)
    b = beta_of(alpha)
    f.printed(mv(rot(stop_plan(), b), 0, D), 0.95, "hp2", 1.2)
    f.lego(pin_at(alpha), "pin", 1.0, 0.9)
    f.axle(0, 0, alpha, key="axle6")
    f.axle(0, D, b, key="axle5")
    hole_numbers(f, pts, dx=-7.0, dy=-1.2)
    f.arc_arrow(0, 0, 14, alpha + 30, alpha + 90)
    f.text(0, -44, title, "t")
    f.text(0, -50, note, "s", color=C["red"] if stop else None)


def draw():
    out = []
    f = Fig(820, 520)
    f.text(20, 32, "213 다른 종류의 멈추개 — 멈춤 원판 B 1개, 감기 바퀴 A 1개 + 레고 핀 1개", "h", "start", px=True)
    f.at(250, 240, 3.0)
    f.printed(stop_plan())
    f.path(engrave(), "#ffffff", LC.PRINT_STROKE, 0.8, dash="2 1")
    cross_mark(f, 0, 0)
    f.label(*_pol(RT - 2, 270), 22, -52, f"홈 6개(18° 간격, 폭 {SLOT_W:.1f})", "start")
    f.label(*_pol(RH, 150), -40, 54, f"높은 테(반지름 {RH:.0f})", "start")
    f.label(*_pol(RT, 222), -52, -52, f"낮은 테(반지름 {RT:.1f})", "start")
    f.label(0, 25, 20, 54, "앞면에 새긴 줄(쓰임 모름)", "start")
    f.text(30, -RH - 20, "B: 두께 7.8 + 뒤 허브 8.3", "s")
    f.at(620, 250, 3.6)
    f.printed(saw_plan())
    cross_mark(f, 0, 0)
    round_mark(f, RF, 0)
    f.label(RF, 2.4, 12, 46, f"핀 구멍(축에서 {RF:.0f})", "start")
    f.label(*_pol(RA_T, 235), -12, -44, f"톱니 {NT}개(장식)", "start")
    f.text(20, -RA_T - 19, "A: 두께 7.8", "s")
    notes(f, 470, [
        f"핀이 홈에 드는 자리: B 중심에서 {RE:.1f}, 가장 깊이 {D - RF:.0f}(핀 가운데). 낮은 테 {RT:.1f} 보다 {RT - (D - RF - SR):.1f} mm 깊이 들어간다.",
        "홈이 없는 곳(낮은 테의 양 끝 + 높은 테)은 모두 핀이 지나갈 수 없어, 홈 줄이 끝나면 A 가 멈춘다.",
    ])
    out.append(f.save("213-parts.svg", "213 다른 종류의 멈추개 부품 그림"))

    fwd, back = stops()
    f = Fig(860, 700)
    f.text(20, 32, "213 조립 — 세운 9칸 빔 2번에 A, 8번에 B(축 사이 48 mm). B 가 앞, A 는 뒤(흐리게)", "h", "start", px=True)
    f.at(220, 360, 2.9)
    _scene(f, 360.0 + 90.0, "핀이 홈을 미는 자세", "A 한 바퀴에 B 한 칸(18°)")
    hole_tag(f, 0, 0, "2번", dx=-15, dy=-3.5)
    hole_tag(f, 0, D, "8번", dx=-15, dy=-3.5)
    f.at(620, 360, 2.9)
    _scene(f, fwd - 0.5, "끝까지 감은 자세", f"홈 줄이 끝나 핀이 막힘({(fwd - back) / 360:.1f} 바퀴)", stop=True)
    y = notes(f, 530, [
        "1) A 의 구멍에 핀(검정)을 앞으로 나오게.  2) 세운 9칸 빔 2번에 6칸 축(빨강), 8번에 5칸 축(연회색)을 뒤에서 꽂고 뒤 끝에 부시.",
        "3) 2번에 A(핀이 앞), 8번에 B(긴 허브가 빔 쪽, 홈이 아래) + 앞 부시.  4) 2번 축 앞에 12이 기어 손잡이.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "멈춤 원판 B", "1개", stop_plan()), ("print", "감기 바퀴 A", "1개", saw_plan())])
    out.append(f.save("213-assembly.svg", "213 다른 종류의 멈추개 조립 그림"))
    return out
