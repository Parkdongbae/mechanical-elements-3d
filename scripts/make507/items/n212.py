# 212 제네바 스톱 — 손가락 바퀴 A 가 한 바퀴 돌 때마다 핀이 별 바퀴 B 의 홈 하나에 들어가 B 를 한 칸(72°) 민다.
# 사이에는 A 의 둥근 잠금 원판이 B 의 오목한 옆면을 받쳐 B 가 서 있다. B 의 옆면 다섯 중 하나(a~b)는 볼록해서
# 그 옆면이 A 쪽으로 오려 하면 A 의 원판에 걸려 A 가 더 못 돈다 → 감을 수 있는 바퀴 수가 정해진다(시계 태엽).
# 설계표: docs/mm507-sheets/212.md. 여기서는 핀이 홈에 비스듬하지 않게(접선으로) 들어가는 보통 제네바 비율로 만들었다.
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 212
NAME = "제네바 스톱"

D = 5 * STUD                      # 두 축 사이 40 (9칸 빔 2번·7번 구멍)
NSL = 5                           # 홈 5개(72°)
HALF = 180.0 / NSL                # 36°
RF = D * math.sin(math.radians(HALF))   # 핀이 도는 반지름 23.51(핀이 홈에 접선으로 들어감)
SR = 2.4                          # 핀(레고 핀) 반지름
SLOT_W = 2 * SR + 0.5             # 홈 폭
RE = D * math.cos(math.radians(HALF))   # 핀이 홈에 들어가는 자리(B 중심에서) 32.36
RBO = math.hypot(RE, SLOT_W / 2) + 0.3  # 별 바퀴 바깥 반지름
SLOT_BOT = D - RF - SR - 0.6      # 홈 바닥(B 중심에서)
RL = 15.5                         # A 잠금 원판 반지름
CLR = 0.3
CONVEX = 4                        # 볼록한 옆면(a~b)의 번호
BOSS_H = 1.5                      # 빔과 띄우는 허브 높이(핀 끝이 빔에 닿지 않게)
AXLE_R = 2.56


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


@lru_cache(None)
def star_body():
    """별 바퀴 B(로컬). 옆면 k 의 가운데가 180°+72°k, 홈은 옆면 사이(180°±36°+72°k). β = 0 이면 옆면 0 이 A(왼쪽)를 본다"""
    g = Point(0, 0).buffer(RBO, 240)
    cuts = []
    for k in range(NSL):
        sa = 180.0 + HALF + 72.0 * k
        slot = unary_union([LineString([_pol(SLOT_BOT, sa), _pol(RBO + 2, sa)]).buffer(SLOT_W / 2, 24, cap_style=2),
                            Point(*_pol(SLOT_BOT, sa)).buffer(SLOT_W / 2, 32)])
        cuts.append(slot)
        fa = 180.0 + 72.0 * k
        if k != CONVEX:
            cuts.append(Point(*_pol(D, fa)).buffer(RL + CLR, 180))
    return g.difference(unary_union(cuts))


def star_plan():
    return star_body().difference(P.cross_hole())


def ab_points():
    """볼록한 옆면 a~b 의 두 끝(로컬)"""
    fa = 180.0 + 72.0 * CONVEX
    w = math.degrees(math.asin((SLOT_W / 2) / RBO))
    return _pol(RBO, fa - HALF + w), _pol(RBO, fa + HALF - w)


@lru_cache(None)
def lock_body():
    """A 잠금 원판(로컬, 핀 쪽 = 0°): 원 − 핀 쪽 파냄(B 의 끝이 지나가는 자리)"""
    relief = Point(D, 0).buffer(RBO + 1.5, 180)   # B 의 끝이 핀을 따라 돌며 지나가는 자리 + 틈
    return Point(0, 0).buffer(RL, 180).difference(relief)


def finger_body():
    """손가락 판(앞 층): 허브 원 + 핀까지 팔"""
    arm = Polygon([(0, -5.0), (RF, -4.6), (RF, 4.6), (0, 5.0)])
    return unary_union([Point(0, 0).buffer(RL, 180), arm, Point(RF, 0).buffer(4.6, 48)])


def pin_local():
    return Point(RF, 0).buffer(SR, 32)


def _A_make():
    fp = finger_body().difference(unary_union([P.cross_hole(), P.round_hole(RF, 0)]))
    lk = lock_body().difference(P.cross_hole())
    boss = Point(0, 0).buffer(6.0, 48).difference(P.cross_hole())
    return CM.layers([(fp, 0, T), (lk, T - 0.01, 2 * T), (boss, 2 * T - 0.01, 2 * T + BOSS_H)])


def _B_make():
    boss = Point(0, 0).buffer(6.0, 48).difference(P.cross_hole())
    return CM.layers([(star_plan(), 0, T), (boss, T - 0.01, T + BOSS_H)])


PARTS = [
    dict(file="212-finger-wheel.stl", label="손가락 바퀴 A(잠금 원판 + 손가락 판)", count=1, make=_A_make, probe=None),
    dict(file="212-star.stl", label="별 바퀴 B(홈 5개, 볼록 옆면 a~b)", count=1, make=_B_make, probe=None),
]

GUIDE = dict(
    principle="손가락 바퀴 A 가 한 바퀴 돌 때마다 핀이 별 바퀴 B 의 홈에 들어가 B 를 한 칸(72도) 밀어요. 그 사이에는 A 의 둥근 원판이 B 의 오목한 옆면을 받쳐 B 가 서 있어요. "
              "B 의 옆면 하나(a~b)는 볼록해서, 그 면이 A 쪽으로 오면 A 의 원판에 걸려 A 를 더 돌릴 수 없어요. 그래서 시계 태엽을 너무 많이 감지 않게 막아요.",
    lego=[("beam9", 1, "받침"), ("pin", 1, "손가락 핀"), ("axle6", 1, "A 축"), ("axle5", 1, "B 축"), ("bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "손가락 바퀴 A 의 손가락 끝 구멍에 핀(검정)을 꽂아요. 핀이 잠금 원판 쪽(뒤)으로 나오게 해요.",
        "9칸 빔(검정)의 2번 구멍에 6칸 축(빨강), 7번 구멍에 5칸 축(연회색)을 뒤에서 꽂고, 뒤 끝에 부시(연회색)를 하나씩 끼워요. 두 축 사이는 40 mm(5칸)예요.",
        "7번 축에 별 바퀴 B 를 작은 허브가 빔 쪽을 보게 끼우고, 앞에 부시를 끼워요.",
        "2번 축에 A 를 작은 허브가 빔 쪽(잠금 원판이 B 와 같은 높이, 손가락 판이 앞)을 보게 끼워요. 오목한 옆면 하나가 A 의 원판에 기대게 B 를 맞춰요. 볼록한 a~b 옆면은 A 반대쪽에서 시작하게 해요.",
        "2번 축 앞에 12이 기어(검정)를 끼워 손잡이로 써요. 한쪽으로 끝까지 돌려 멈추면, 거꾸로 돌려 반대쪽 끝까지 몇 바퀴인지 세어 봐요.",
    ],
    ask=["A 를 몇 바퀴 돌리면 멈추나요? 오목한 옆면 수와 어떤 관계가 있을까요?",
         "볼록한 옆면 a~b 를 오목하게 깎으면 어떻게 될까요?"],
    note="A 는 손가락 판(넓은 쪽)을 바닥에 두고 뽑아요(잠금 원판과 허브가 위로 쌓임). B 는 별 판을 바닥에 두고 뽑아요. 지지대는 필요 없어요.",
    common=[],
    simplify=["책의 손가락은 B 와 같은 판에 있지만, 손가락 판은 앞 층에 두고 끝의 핀(레고 핀)만 B 의 층으로 내렸어요(같은 판이면 손가락 목이 홈 모서리에 걸려요 — 설계표와 같음).",
              "핀이 홈에 비스듬히 부딪치지 않고 부드럽게 들어가도록 보통 제네바 비율(핀 반지름 = 축 사이 × sin 36°)로 했어요. 그래서 책보다 A 의 원판이 작고 B 가 커요.",
              "손잡이·받침 빔, 빔과 띄우는 작은 허브는 책에 없는 것을 더했어요. 바퀴 수 표시등(설계표의 화면 모델)은 만들지 않았어요."],
)


def beta_of(alpha):
    """A 각 alpha(핀 방향, 반시계 +) → B 각(시계로 72°씩). 접선 제네바 식(멈춤은 따로 찾는다)"""
    j = math.floor((alpha + 180.0) / 360.0)
    ar = alpha - 360.0 * j
    lim = 90.0 - HALF
    if ar <= -lim:
        return -72.0 * j
    if ar >= lim:
        return -72.0 * (j + 1)
    px, py = RF * math.cos(math.radians(ar)), RF * math.sin(math.radians(ar))
    phi = math.degrees(math.atan2(py, px - D)) % 360.0
    return -72.0 * j + (phi - (180.0 + HALF))


def A_parts(alpha):
    return rot(unary_union([lock_body(), pin_local()]), alpha)


def B_at(beta):
    return mv(rot(star_body(), beta), D, 0)


@lru_cache(None)
def stops(step=0.5):
    """앞으로(반시계)·뒤로 돌려 처음 닿는 A 각. 시작은 alpha = 180(핀이 B 반대쪽), 옆면 0 이 A 를 봄"""
    out = []
    for sgn in (1, -1):
        a = 180.0
        while abs(a - 180.0) < 360 * 6:
            if A_parts(a).intersection(B_at(beta_of(a))).area > 1e-4:
                break
            a += sgn * step
        out.append(a)
    return tuple(out)


def check():
    fwd, back = stops()
    turns = (fwd - back) / 360.0
    gmin = 9e9
    for a in np.arange(back + 2, fwd - 2, 2.0):
        gmin = min(gmin, A_parts(a).distance(B_at(beta_of(a))))
    # 잠긴 동안 B 를 흔들어 본다
    pl = []
    for a in (180.0, 540.0):
        b0 = beta_of(a)
        for s in (1, -1):
            lo, hi = 0.0, 5.0
            for _ in range(18):
                m = (lo + hi) / 2
                if A_parts(a).intersection(B_at(b0 + s * m)).area > 1e-6:
                    hi = m
                else:
                    lo = m
            pl.append(lo)
    st = star_body()
    tips = thin_area(st)
    ch = P.cross_hole()
    return [
        ("A 한 바퀴에 B 한 칸(72°)", abs(beta_of(540) - beta_of(180) + 72) < 1e-6, f"{beta_of(180) - beta_of(540):.1f}°"),
        ("양 끝 멈춤 사이 A 바퀴 수(오목 옆면 4곳 → 약 4바퀴)", 3.5 < turns < 4.6, f"{turns:.2f} 바퀴 (앞 끝 {fwd:.1f}°, 뒤 끝 {back:.1f}°)"),
        ("멈춤 사이 A·핀과 B 가 겹치지 않음(가장 가까운 거리)", gmin > 0.05, f"{gmin:.2f} mm"),
        ("잠긴 동안 B 헐거움(양쪽 1° 안)", max(pl) < 1.0, f"최대 {max(pl):.2f}°"),
        ("핀 ~ 홈 바닥(가장 깊이 들어갈 때)", D - RF - SR - SLOT_BOT >= 0.5, f"{D - RF - SR - SLOT_BOT:.2f} mm"),
        ("살 두께: B 끝(2 mm 보다 얇은 곳 넓이) / 홈 바닥 ~ 십자 구멍", tips < 1.5 and SLOT_BOT - SLOT_W / 2 - P.AX_LEN / 2 >= 2.0,
         f"{tips:.2f} mm² / {SLOT_BOT - SLOT_W / 2 - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: A 잠금 원판(파냄 바닥 ~ 십자 구멍)", lock_body().exterior.distance(ch) >= 2.0, f"{lock_body().exterior.distance(ch):.2f} mm"),
        ("살 두께: 핀 구멍 둘레", 4.6 - P.PIN_D / 2 >= 2.0, f"{4.6 - P.PIN_D / 2:.2f} mm"),
        ("B ~ A 축(축 반지름 2.56)", D - RBO > AXLE_R + 2.0, f"{D - RBO:.2f} mm"),
    ]


def _scene(f, alpha, title, note, stop=False):
    bm, pts = beam(9, -8, 0)
    f.lego(bm, "beam9", 0.45, 0.9, dash="4 2")
    b = beta_of(alpha)
    f.printed(mv(rot(star_plan(), b), D, 0), 0.9)
    pa, pb = ab_points()
    f.path(mv(rot(LineString([pa, _pol(RBO, 180 + 72 * CONVEX), pb]).buffer(1.0), b), D, 0), C["red"], C["red"], 0.5)
    f.printed(rot(lock_body().difference(P.cross_hole()), alpha), 1.0, "hp2", 1.3)
    f.printed(rot(finger_body(), alpha), 0.35, "hp", 0.9, dash="3 2")
    f.lego(rot(pin_local(), alpha), "pin", 1.0, 0.9)
    f.axle(0, 0, alpha, key="axle6")
    f.axle(D, 0, b, key="axle5")
    hole_numbers(f, pts, dy=-5.6)
    f.arc_arrow(0, 0, 30, alpha + 20, alpha + 70)
    f.text(D / 2, -42, title, "t")
    f.text(D / 2, -48, note, "s", color=C["red"] if stop else None)


def draw():
    out = []
    f = Fig(820, 520)
    f.text(20, 32, "212 제네바 스톱 — 손가락 바퀴 A 1개, 별 바퀴 B 1개 + 레고 핀 1개", "h", "start", px=True)
    f.at(250, 250, 4.2)
    f.printed(finger_body().difference(unary_union([P.cross_hole(), P.round_hole(RF, 0)])), 0.6)
    f.printed(lock_body().difference(P.cross_hole()), 1.0, "hp2", 1.3)
    cross_mark(f, 0, 0)
    round_mark(f, RF, 0)
    f.label(RF, 3, RF - 4, 22, f"핀 구멍(반지름 {RF:.1f} 자리)", "start")
    f.label(-RL * 0.7, RL * 0.7, -12, 28, f"잠금 원판 R{RL}(뒤 층)", "end")
    f.label(RL * 0.8, -6, 10, -26, "파냄(B 의 끝이 지나감)", "start")
    f.label(-6, -RL + 1, -18, -26, "손가락 판(앞 층)", "end")
    f.text(4, -36, "A: 손가락 판 7.8 + 잠금 원판 7.8 + 허브 1.5", "s")
    f.at(600, 235, 3.9)
    f.printed(star_plan())
    cross_mark(f, 0, 0)
    pa, pb = ab_points()
    f.path(LineString([pa, _pol(RBO, 180 + 72 * CONVEX), pb]).buffer(1.0), C["red"], C["red"], 0.5)
    f.text(pa[0] - 2, pa[1] + 3, "a", "t", color=C["red"])
    f.text(pb[0] + 3, pb[1] + 1, "b", "t", color=C["red"])
    f.label(*_pol(RBO - 6, 180 + HALF), -30, -40, "홈 5개", "end")
    f.label(*_pol(D - RL - CLR, 180), -40, 14, "오목한 옆면 4개", "end")
    f.label(*_pol(RBO, 180 + 72 * CONVEX), 12, 40, "볼록한 옆면 a~b(멈추개)", "start")
    f.text(0, -RBO - 8, f"B: 지름 {2 * RBO:.0f}, 두께 7.8 + 허브 1.5", "s")
    notes(f, 455, [
        f"핀이 도는 반지름 {RF:.1f} = 축 사이 40 × sin 36°: 핀이 홈 방향으로(접선으로) 들어가 부딪치지 않는다.",
        f"오목한 옆면 = A 의 잠금 원판(반지름 {RL})과 같은 원(틈 {CLR}). 볼록한 옆면은 B 의 바깥 원 그대로라 A 의 원판에 걸린다.",
    ])
    out.append(f.save("212-parts.svg", "212 제네바 스톱 부품 그림"))

    fwd, back = stops()
    f = Fig(860, 600)
    f.text(20, 32, "212 조립 — 9칸 빔 2번에 A, 7번에 B(축 사이 40 mm). 손가락 판은 점선, 볼록 옆면 a~b 는 빨강", "h", "start", px=True)
    f.at(170, 230, 3.1)
    _scene(f, 360.0 + 10.0, "핀이 홈을 미는 자세", "A 한 바퀴에 B 한 칸(72°)")
    hole_tag(f, 0, 0, "2번", dx=0, dy=-12)
    hole_tag(f, D, 0, "7번", dx=0, dy=-12)
    f.at(560, 230, 3.1)
    _scene(f, fwd - 0.5, "끝까지 감은 자세", f"볼록 옆면이 원판에 걸려 멈춤({(fwd - back) / 360:.1f} 바퀴)", stop=True)
    y = notes(f, 405, [
        "1) A 의 손가락 끝 구멍에 핀(검정)을 뒤로 나오게 꽂는다.  2) 9칸 빔(검정) 2번에 6칸 축(빨강), 7번에 5칸 축(연회색)을 뒤에서 꽂고 뒤 끝에 부시.",
        "3) 7번에 B(허브가 빔 쪽) + 앞 부시.  4) 2번에 A(허브가 빔 쪽) + 12이 기어 손잡이.  끝까지 감으면 멈추고, 거꾸로 돌리면 반대 끝에서 또 멈춘다.",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "손가락 바퀴 A", "1개", finger_body()), ("print", "별 바퀴 B", "1개", star_plan())])
    out.append(f.save("212-assembly.svg", "212 제네바 스톱 조립 그림"))
    return out
