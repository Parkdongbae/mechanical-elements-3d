# 213 다른 종류의 멈추개 — 212 와 같은 일(태엽을 감는 바퀴 수 제한)을 하는 다른 멈추개.
# 아래 감기 바퀴 A 의 핀이 한 바퀴마다 멈춤 원판 B 의 홈 하나에 들어가 B 를 한 칸(18°) 민다.
# 홈은 B 둘레의 한 곳에 6개만 있고, 홈 줄이 끝나면 핀이 홈 없는 테에 막혀 A 가 더 못 돈다.
# 설계표: docs/mm507-sheets/213.md. 핀은 상자의 레고 핀. 핀을 A 축 가까이(8 mm) 두어 홈에 깊이(4 mm 넘게) 들어가게 했다.
# 세움: 처음 설계(세운 9칸 빔 하나, A = 2번)는 서지 못하고 A(이끝 반지름 34)가 빔 아래 바닥에 닿았다.
#   → 15칸 빔을 세운 11×15 틀(뒤판)에 달고 A = 빔 5번, B = 빔 11번(사이 48 그대로), 뒤판 밑에 7칸 빔 발 둘(아래 「세움(3D)」).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 213
NAME = "다른 종류의 멈추개"

D = 6 * STUD          # 두 축 사이 48 (15칸 빔 5번·11번 구멍), B 가 위
HA, HB = 5, 11        # A 축·B 축 = 15칸 빔 구멍 번호(아래부터)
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
    lego=[("frame11x15", 1, "뒤판(세움)"), ("beam7", 2, "발(뒤판 밑에 앞뒤로)"), ("beam15", 1, "세로 받침"), ("pin", 5, "A 의 핀 1 · 빔 2 · 발 2"),
          ("axle6", 1, "A 축"), ("axle5", 1, "B 축"), ("bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "11×15 틀(하늘색)을 짧은 변이 아래로 가게 세워 뒤판으로 써요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요(앞쪽으로 길게).",
        f"15칸 빔(검정)을 세로로 대고 1번·15번 구멍을 뒤판 아랫변 5번·윗변 5번(앞뒤로 뚫린 구멍)에 핀(검정)으로 달아요. 빔 구멍은 아래부터 1번~15번이에요. "
        f"{HA}번 구멍에 6칸 축(빨강), {HB}번 구멍에 5칸 축(연회색)을 부시(연회색)를 끼워 뒤에서 꽂아요. 두 축 사이는 48 mm(6칸)예요.",
        f"감기 바퀴 A 의 가운데 가까운 둥근 구멍에 핀(검정)을 꽂아 반이 앞으로 나오게 하고, A 를 핀이 앞을 보게 {HA}번 축에 끼워요.",
        f"{HB}번 축에 멈춤 원판 B 를 긴 허브가 빔 쪽을 보게 끼우고 앞에 부시를 끼워요. B 의 홈 6개가 아래(A 쪽)를 보게 해요.",
        f"{HA}번 축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 한쪽 끝까지 감고, 거꾸로 반대쪽 끝까지 몇 바퀴인지 세어 봐요.",
    ],
    ask=["A 를 몇 바퀴 돌리면 멈추나요? 홈 수와 비교해 보세요.",
         "B 의 홈을 8개로 늘리면 몇 바퀴까지 감을 수 있을까요?"],
    note="두 부품 모두 넓은 면을 바닥에 두고 뽑아요(B 는 허브가 위로 섬, 새긴 줄이 있는 바닥면이 앞). 지지대는 필요 없어요. A 의 톱니는 장식이라 어느 면이 앞이어도 돼요.",
    common=[],
    simplify=["책의 핀은 A 의 가장자리 가까이 있지만, 여기서는 A 축에서 8 mm 자리에 두었어요. 책 비율대로면 핀이 홈에 아주 얕게(1 mm 쯤) 들어가 출력한 부품으로는 미끄러져 빠져요. "
              "가까이 두면 핀이 홈 방향으로 거의 곧게 4 mm 넘게 들어가요.",
              "그래서 홈 밖의 낮은 테도 핀을 막아요. 책처럼 「높은 테」가 막는 것과 하는 일은 같아요(홈이 끝난 곳에서 멈춤).",
              "A 의 톱니는 책의 태엽 걸쇠용 톱니 모양을 따랐어요. 걸쇠는 만들지 않았으니 이 톱니는 멈추는 일에 쓰이지 않아요.",
              "B 의 가운데에서 위로 난 좁은 홈은 책 그림으로는 쓰임을 알 수 없어(설계표) 얇게 판 줄로만 두었어요.",
              "핀이 홈에 없을 때 B 를 잡아 두는 것은 없어요(책과 같음 — 마찰로 서 있어요). 손잡이·받침 빔은 책에 없는 것을 더했어요.",
              "세로 빔 하나로는 서지 못하고 A 가 바닥에 닿아요. 그래서 15칸 빔을 세운 11×15 틀(뒤판)에 달고 A 를 빔 5번 높이로 올렸으며, 뒤판 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 썼어요."],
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
    ] + rows3d()


def _scene(f, alpha, title, note, stop=False):
    fr, *_ = frame(11, 15, -4 * STUD, HZ(1))
    f.lego(fr, "frame11x15", 0.25, 0.9, dash="4 2")
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 뒤판 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
    bm, pts = beam(15, 0, HZ(1), 90)
    f.lego(bm, "beam15", 0.45, 0.9, dash="4 2")
    f.printed(rot(saw_plan(), alpha), 0.55, "hp", 0.9)
    b = beta_of(alpha)
    f.printed(mv(rot(stop_plan(), b), 0, D), 0.95, "hp2", 1.2)
    f.lego(pin_at(alpha), "pin", 1.0, 0.9)
    f.axle(0, 0, alpha, key="axle6")
    f.axle(0, D, b, key="axle5")
    hole_numbers(f, pts, dx=-7.0, dy=-1.2)
    f.arc_arrow(0, 0, 14, alpha + 30, alpha + 90)
    f.text(0, FLOOR - 9, title, "t")
    f.text(0, FLOOR - 15, note, "s", color=C["red"] if stop else None)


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
    f = Fig(860, 820)
    f.text(20, 32, f"213 조립 — 15칸 빔 {HA}번에 A, {HB}번에 B(축 사이 48 mm). B 가 앞, A 는 뒤(흐리게), 뒤판·발은 점선", "h", "start", px=True)
    f.at(225, 300, 2.25)
    _scene(f, 360.0 + 90.0, "핀이 홈을 미는 자세", "A 한 바퀴에 B 한 칸(18°)")
    hole_tag(f, 0, 0, f"{HA}번", dx=-15, dy=-3.5)
    hole_tag(f, 0, D, f"{HB}번", dx=-15, dy=-3.5)
    f.at(625, 300, 2.25)
    _scene(f, fwd - 0.5, "끝까지 감은 자세", f"홈 줄이 끝나 핀이 막힘({(fwd - back) / 360:.1f} 바퀴)", stop=True)
    y = notes(f, 470, [
        "1) 세운 11×15 틀(뒤판) 아랫변 2번·10번에 핀을 아래로 꽂고 7칸 빔 둘을 앞뒤로 눕혀 발로.  2) 15칸 빔 1번·15번을 뒤판 아랫변·윗변 5번에 핀으로.",
        f"3) 빔 {HA}번에 6칸 축(빨강), {HB}번에 5칸 축(연회색)을 뒤 부시와 함께 뒤에서 꽂음.  4) A 의 구멍에 핀(검정)을 앞으로 나오게, {HA}번 축에 A(핀이 앞).",
        f"5) {HB}번에 B(긴 허브가 빔 쪽, 홈이 아래) + 앞 부시.  6) {HA}번 축 앞에 12이 기어 손잡이.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "멈춤 원판 B", "1개", stop_plan()), ("print", "감기 바퀴 A", "1개", saw_plan())])
    out.append(f.save("213-assembly.svg", "213 다른 종류의 멈추개 조립 그림"))
    return out


# ═════════════ 세움(3D): 뒤판·발·축 차례 — 단계 그림(steps/m213.py)과 겹침 검사가 함께 쓰는 자리 ═════════════
# 좌표(mm): x 오른쪽, y 뒤(앞 = −y), z 위. 앞에서 본 그림의 (x, y) = (x, z). A 축(빔 5번 구멍) = (0, 0, 0), B 축 = 빔 11번 (0, 0, 48).
# 15칸 빔 y −8~0, 그 뒤에 세운 11×15 틀 y 0~8(빔 1번·15번 = 틀 아랫변 5번·윗변 5번), A·B 는 빔 앞.
import holes as HL      # noqa: E402

FT = HL.THICK


def HZ(k):
    """15칸 빔 k번 구멍 높이"""
    return (k - HA) * STUD


FRAME = HL.Frame("frame11x15", at=(-4 * STUD, FT / 2, HZ(1)), i="+x", j="+z")   # 세운 틀(구멍 축 y), 아랫변 5번 = x 0
FRAME_BOT = HZ(1) - FT / 2
FOOT_N = (2, 10)                                     # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FT / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)       # 7칸 빔 끝 구멍 y −36 ~ 12 (핀 = 앞에서 6째 구멍)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - FT / 2
FLOOR = FOOT_TOP - FT


def _stack(items):
    """[(이름, 두께)] 뒤 → 앞(뒤 끝 y = 8) → [(이름, y 앞면, y 뒷면)]"""
    y, out = FT, []
    for n, t in items:
        out.append((n, y - t, y))
        y -= t
    return out


A_STACK = _stack([("부시", FT), ("15칸 빔", FT), ("A", T), ("B 층(빈칸)", BOSS_L), ("12이 기어", FT)])
B_STACK = _stack([("부시", FT), ("15칸 빔", FT), ("B 허브", BOSS_L), ("B", T), ("부시", FT)])
AX_A = (FT, FT - 6 * STUD)          # 6칸 축 y 8 ~ −40
AX_B = (FT, FT - 5 * STUD)          # 5칸 축 y 8 ~ −32
PIN_Y = (-FT, -FT - 2 * STUD)       # A 의 핀: A 뒷면(빔 앞면)에서 앞으로 16 — 반이 B 층으로 나옴
ALPHA_SHOW = 90.0                   # 그림 자세: 핀이 위(B 쪽)를 보고 홈 가운데를 미는 중


def _y(stack, name):
    return next((a, b) for n, a, b in stack if n == name)


MF = [[1, 0, 0], [0, 0, -1], [0, 1, 0]]     # 윗면이 앞(−y): 앞에서 보면 평면 그림 그대로
MB = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]     # 윗면이 뒤: 앞에서 보면 위아래가 뒤집힌 꼴


def _place(man, deg, M, y_w0, z):
    """뽑은 자세(바닥 z 0) 입체를 평면에서 deg 돌린 뒤 세워 놓음. y_w0 = 바닥면(w 0)이 오는 y"""
    return man.rotate((0, 0, deg)).transform(CM.mat(M, (0.0, y_w0, z)))


@lru_cache(None)
def _a_m():
    return CM.layers([(saw_plan(), 0, T)])


@lru_cache(None)
def _b_m():
    return _B_make()


def a_at(alpha=ALPHA_SHOW):
    """A: 한 층, 윗면이 앞(톱니는 장식이라 어느 면이든 됨) — 앞에서 보면 saw_plan 을 alpha 돌린 꼴(핀 구멍이 alpha 쪽)"""
    return _place(_a_m(), alpha, MF, _y(A_STACK, "A")[1], 0.0)


def b_at(alpha=ALPHA_SHOW):
    """B: 허브(윗면)가 뒤(빔 쪽) → 앞에서 보면 위아래 뒤집힌 꼴. stop_body 는 세로선(270°)에 대해 대칭이라
    위아래 뒤집힘 = 180° 돌림 → 평면에서 180 − β 돌려 놓으면 앞에서 본 모양이 설계(β 돈 stop_body)와 같다"""
    beta = beta_of(alpha)
    return _place(_b_m(), 180.0 - beta, MB, _y(B_STACK, "B")[0], D)


def pin_xyz(alpha=ALPHA_SHOW):
    x, z = _pol(RF, alpha)
    return x, z


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("빔 1번 핀", ("아랫변", 5), "y"), ("빔 15번 핀", ("윗변", 5), "y")] + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def solids3d(alpha=ALPHA_SHOW):
    """[(이름, 입체)] — 자세 alpha 의 레고·출력 부품"""
    import solids as SD
    out = [("뒤판", SD.frame(FRAME))]
    bm = SD.box((-3.6, -FT, HZ(1) - 3.6), (3.6, 0.0, HZ(15) + 3.6))
    bm = bm - mf.Manifold.batch_boolean([SD.cylinder((0, -FT - 1, HZ(k)), (0, 1, HZ(k)), 2.45, 24) for k in range(1, 16)], mf.OpType.Add)
    out.append(("15칸 빔", bm))
    for k in (1, 15):
        out.append((f"빔 {k}번 핀", SD.cylinder((0, -FT, HZ(k)), (0, FT, HZ(k)), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_TOP - FT), (x, FOOT_YC, FRAME_BOT + FT), 2.4)))
        fb = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FLOOR), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        fb = fb - mf.Manifold.batch_boolean([SD.cylinder((x, FOOT_Y[0] + STUD * k, FLOOR - 1), (x, FOOT_Y[0] + STUD * k, FOOT_TOP + 1), 2.45, 24)
                                             for k in range(7)], mf.OpType.Add)
        out.append((f"발 7칸 빔 x{x:.0f}", fb))
    out.append(("6칸 축", SD.axle((0, AX_A[0], 0), (0, AX_A[1], 0))))
    out.append(("5칸 축", SD.axle((0, AX_B[0], D), (0, AX_B[1], D))))
    for stack, z, tag in ((A_STACK, 0.0, "A 축"), (B_STACK, D, "B 축")):
        for n, a, b in stack:
            if n == "부시":
                out.append((f"{tag} 부시 y{b:.0f}", SD.tube((0, a, z), (0, b, z), 3.6)))
            elif n == "12이 기어":
                out.append(("12이 기어", SD.tube((0, a, z), (0, b, z), 12 / 2 - 1.25)))
    px, pz = pin_xyz(alpha)
    out.append(("A 의 핀", SD.cylinder((px, PIN_Y[0], pz), (px, PIN_Y[1], pz), 2.4)))
    out += [("감기 바퀴 A", a_at(alpha)), ("멈춤 원판 B", b_at(alpha))]
    return out


ALLOWED3D = {("6칸 축", "감기 바퀴 A"), ("5칸 축", "멈춤 원판 B")}   # 십자 구멍에 꿴 축


def overlaps3d(poses=(ALPHA_SHOW, ALPHA_SHOW - 40.0, ALPHA_SHOW + 200.0)):
    import solids as SD
    bad, worst, n = [], 0.0, 0
    for k, al in enumerate(poses):
        sol = solids3d(al)
        n = len(sol)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOWED3D or (b, a) in ALLOWED3D:
                    continue
                if k and not any(m in (a, b) for m in ("감기 바퀴 A", "멈춤 원판 B", "A 의 핀")):
                    continue        # 둘째 자세부터는 움직이는 것만
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f}(A {al:.0f}°)")
    return bad, worst, n


def _b_front_ok(alpha=ALPHA_SHOW):
    """끼운 B 를 앞에서 본 모양이 설계와 같은지: 홈 가운데는 비고, 홈 사이 이는 차 있어야(거울·돌림 잘못이면 어긋남)"""
    m = b_at(alpha)
    beta = beta_of(alpha)
    yc = sum(_y(B_STACK, "B")) / 2
    r = (SLOT_BOT + RT) / 2
    def filled(a):
        x, z = _pol(r, a + beta)
        c = mf.Manifold.cube((1.0, 1.0, 1.0)).translate((x - 0.5, yc - 0.5, D + z - 0.5))
        return (m ^ c).volume() > 0.5
    slots = [not filled(s) for s in slot_angles()]
    teeth = [filled(s + PITCH / 2) for s in slot_angles()[:-1]]
    return all(slots) and all(teeth), sum(slots), sum(teeth)


def rows3d():
    bad, worst, n = overlaps3d()
    seq = lambda s: all(abs(s[i][1] - s[i + 1][2]) < 1e-9 for i in range(len(s) - 1))   # noqa: E731
    a_need, b_need = A_STACK[0][2] - A_STACK[-1][1], B_STACK[0][2] - B_STACK[-1][1]
    a_low = -RA_T - FLOOR
    a_foot = min(-math.sqrt(max(RA_T ** 2 - (abs(x) - 3.6) ** 2, 0.0)) for x in FOOT_X) - FOOT_TOP
    front = min(A_STACK[-1][1], B_STACK[-1][1])
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    bok, ns, nt = _b_front_ok()
    pin_in = PIN_Y[0] - PIN_Y[1] == 2 * STUD and PIN_Y[1] <= _y(B_STACK, "B")[1] - 4 and PIN_Y[1] >= _y(B_STACK, "B")[0]
    return [
        FRAME.check_row(inserts(), "빔 핀은 앞뒤로 뚫린 구멍, 발 핀은 위아래로 뚫린 옆 구멍에"),
        ("뒤판·빔·발·핀·축·부시·기어·A·B 끼리 겹치지 않음(입체, A 세 자세)", not bad,
         "; ".join(bad[:6]) if bad else f"입체 {n}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (뒤판은 실제 방향 구멍만 뚫어서 잼)"),
        ("A 축 차례(부시 → 빔 → A → B 층 빈칸 → 12이 기어) ≤ 6칸 축", seq(A_STACK) and a_need <= 6 * STUD,
         f"{a_need:.1f} / 48 mm, 뒤 부시와 A(빔 앞면에 닿음)가 축을 앞뒤로 잡음"),
        ("B 축 차례(부시 → 빔 → B 허브·B → 부시) ≈ 5칸 축", seq(B_STACK) and b_need <= 5 * STUD + 0.2,
         f"{b_need:.1f} / 40 mm (앞 부시가 0.1 mm 나옴)"),
        ("A 의 핀: A 7.8 + B 층으로 나온 8 mm(B 홈에 걸림)", pin_in, f"핀 y {PIN_Y[0]:.0f} ~ {PIN_Y[1]:.0f}, B 층 y {_y(B_STACK, 'B')[0]:.1f} ~ {_y(B_STACK, 'B')[1]:.1f}"),
        ("B 를 허브가 뒤로 끼워도 앞에서 본 모양 = 설계(세로선 대칭)", bok, f"홈 가운데 빈 곳 {ns}/6, 홈 사이 이 {nt}/5"),
        ("A 가 바닥·발에 안 닿음", a_low >= 5.0 and a_foot >= 3.0, f"A 이끝 아래 ~ 바닥 {a_low:.1f} mm, A ~ 발 빔 윗면(발 자리에서) {a_foot:.1f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= front + 1.0 and f1 >= FT + 4.0 and FOOT_X[1] - FOOT_X[0] >= 6 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 부품 {front:.1f}, 뒤판 y 0 ~ {FT:.0f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
        ("발 핀 길이 = 발 빔 + 뒤판 아랫변", (FRAME_BOT + FT) - (FOOT_TOP - FT) == 2 * STUD, "2칸 핀 16 mm"),
    ]
