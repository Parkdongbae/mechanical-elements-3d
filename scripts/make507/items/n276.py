# 276 세 갈래 정폭 캠 — 세 갈래로 둥글게 퍼진 캠이 돌면, 캠 양쪽에 닿은 롤러 두 개가 달린 틀(막대)이 좌우로 오간다.
# 두 롤러 중심 사이가 늘 캠의 「지름」(롤러 중심이 지나는 길에서 잰 것)과 같아 스프링 없이 늘 닿는다. 캠 한 바퀴에 3번 왕복.
# 설계표: docs/mm507-sheets/276.md (롤러 중심 길 ρ(ψ) = a + b·cos 3ψ, ρ(ψ) + ρ(ψ+180°) = 2a)
# 짜임은 117(지름 일정 캠과 요크)과 같은 생각을 옆으로 눕힌 것이다.
#
# 틀 구멍(Studio 부품 자료 64179, holes.py): 5×7 틀의 짧은 변(5구멍) 가운데 3번은 틀 면을 따라 뚫린 옆 구멍이라
#   롤러 핀(앞뒤 방향)을 꽂을 수 없다. 짧은 변에서 앞뒤로 꿰뚫는 구멍은 양 끝(모서리) 둘뿐이다.
#   → 오가는 틀의 왼변·오른변 앞에 5칸 빔을 하나씩 세로로 대고 양 끝을 모서리 구멍(1번·5번)에 핀으로 꽂는다.
#     빔의 3번 구멍이 꼭 짧은 변 가운데 높이라, 롤러(마찰 없는 핀)를 거기에 단다. 롤러 사이 48 은 그대로라 캠·롤러 모양은 바뀌지 않는다.
#     롤러·캠 층이 한 칸(8 mm) 앞으로 나와 캠 축은 5칸 → 6칸 축, 부시는 하나 더.
# 서 있기: 전에는 9칸 빔(뒤 받침) 한 개가 끝으로 서 있어 넘어졌다. → 7×11 틀(뒤 틀)을 짧은 변이 아래로 가게 세워 맨 뒤에 두고,
#   아랫변 2번·6번 옆 구멍(위아래로 뚫림)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 쓴다(119 와 같음).
#   뒤 받침 9칸 빔은 뒤 틀 앞에 가로로 댄 7칸 빔 둘(가로대: 뒤 틀 왼변·오른변 5번·9번에 핀)에 3번·7번 구멍을 핀으로 단다.
#   (뒤 틀 구멍은 16 mm 마다 꿰뚫리고 캠 축 ~ 안내 빔은 24 mm 라 뒤 틀에 바로 달 수 없어, 뒤 받침 빔을 사이에 둔다.)
# 조립 좌표(mm): x 오른쪽, y 뒤(앞 = −y), z 위. 캠 축 = (0, ·, 48). 층(뒤 → 앞) 8 mm 씩.
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 276
NAME = "세 갈래 정폭 캠"

D = 6 * STUD        # 두 롤러 중심 사이 48 = 5×7 틀 왼변·오른변 가운데 구멍 사이
A0 = D / 2          # 24
B3 = 6.0            # 세 갈래 깊이(막대가 ±6, 오감 12)
RR = 5.0            # 롤러 반지름(지름 10)
BUSH_R = 3.6

# ── 조립 자리 ──
FT = H.THICK                     # 레고 틀·빔 두께 8
CAM_Z = 48.0                     # 캠 축 높이(뒤 틀 아랫변 구멍 z 0 에서)
Y_REAR = (0.0, FT)               # 뒤 틀(7×11, 세움)
Y_CROSS = (-FT, 0.0)             # 가로대(7칸 빔) 둘
Y_SUP = (-2 * FT, -FT)           # 뒤 받침(9칸 빔, 세로)
Y_GUIDE = (-3 * FT, -2 * FT)     # 안내 빔 둘 · 오가는 5×7 틀 · 부시
Y_RB = (-4 * FT, -3 * FT)        # 롤러 빔(5칸) 둘 · 부시
Y_CAM = (-4 * FT - T, -4 * FT)   # 캠 · 롤러
Y_BUSH = [Y_GUIDE, Y_RB, (-6 * FT, -5 * FT)]     # 캠 축 부시 셋
Y_GEAR = (-6 * FT - T, -6 * FT)  # 손잡이 12이 기어
AX6 = (Y_SUP[1], Y_SUP[1] - 6 * STUD)            # 6칸 축: 뒤 받침 뒷면 −8 ~ −56
REAR = H.Frame("frame7x11", at=(-24.0, FT / 2, 0.0), i="+x", j="+z")   # 뒤 틀: 구멍 x −24~24, z 0~80, 구멍 축 y
CROSS_N = (5, 9)                 # 가로대 = 뒤 틀 왼변·오른변 5번·9번 (z 32·64)
CROSS_Z = tuple(float(REAR.hole("왼변", n)[2]) for n in CROSS_N)
SUP_Z = [CAM_Z - 4 * STUD + STUD * k for k in range(9)]   # 뒤 받침 구멍 1~9 (z 16~80), 5번 = 캠 축
GUIDE_Z = (SUP_Z[1], SUP_Z[7])   # 안내 빔 = 뒤 받침 2번·8번 (z 24·72)
FOOT_N = (2, 6)                  # 발 핀 = 뒤 틀 아랫변 2번·6번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(REAR.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_Y = (FT / 2 - 6 * STUD, FT / 2)           # 발 7칸 빔 구멍 y −44 ~ 4 (맨 뒤 구멍에 핀)
FOOT_Z = -FT / 2 - FT / 2        # 발 빔 가운데 −8
TABLE = -3 * FT / 2              # 탁자 −12


def mframe(c=0.0):
    """오가는 5×7 틀(긴 변이 가로) — 캠이 c 도 돌았을 때. 왼변·오른변(5구멍) 가운데 = 캠 축 높이"""
    X = bar_x(c)
    return H.Frame("frame5x7", at=(X - D / 2, sum(Y_GUIDE) / 2, CAM_Z - 2 * STUD), i="+z", j="+x")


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
    lego=[("frame7x11", 1, "뒤 틀(세움)"), ("beam7", 4, "가로대 2, 발 2"), ("beam9", 3, "뒤 받침 1, 안내 빔 2"), ("frame5x7", 1, "오가는 틀(막대)"),
          ("beam5", 2, "롤러 빔"), ("pin", 14), ("pin_free", 2, "롤러 축"), ("axle6", 1), ("bush", 3), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 짧은 변이 아래로 가게 세워 뒤 틀로 써요. 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요(앞쪽으로 길게). "
        "뒤 틀 앞에 7칸 빔 두 개(가로대)를 가로로 대고 양 끝을 왼변·오른변 5번·9번 구멍(앞뒤로 꿰뚫는 구멍)에 핀으로 꽂아요.",
        "9칸 빔(검정, 뒤 받침)을 세로로 세워 3번·7번 구멍을 두 가로대 가운데(4번) 구멍에 핀으로 달아요. 뒤 받침 5번 구멍이 캠 축 자리예요. "
        "9칸 빔 두 개(안내 빔)를 가로로 놓아 가운데 5번 구멍을 뒤 받침의 2번·8번 구멍 앞에 핀으로 달아요.",
        "5×7 틀(검정)을 가로로 세워(긴 변이 위아래) 두 안내 빔 사이에 끼워요. 왼변·오른변(5구멍) 앞에 5칸 빔(자홍)을 하나씩 세로로 대고 양 끝을 모서리 구멍에 핀으로 꽂아요. "
        "두 5칸 빔의 3번 구멍에 마찰 없는 핀(연회색)을 앞으로 나오게 꽂고 롤러를 하나씩 끼워요.",
        "6칸 축(빨강)을 뒤 받침 5번 구멍에 앞에서 꽂아 넣으며 부시(연회색) 2개(틀 안 빈칸·두 5칸 빔 사이) → 캠(두 롤러 사이) → 부시 → 12이 기어(검정) 손잡이 차례로 끼워요.",
        "앞에서 보아 반시계로 고르게 돌리며 틀이 몇 번 오가는지, 두 롤러가 늘 캠에 닿는지 봐요.",
    ],
    ask=["한쪽 롤러가 갈래 끝에 닿을 때 반대쪽 롤러는 캠의 어디에 닿아 있을까요?",
         "갈래가 3개라 한 바퀴에 3번 오가요. 갈래 수를 짝수(4개)로 하면 두 롤러가 늘 함께 닿을 수 있을까요?"],
    note="캠 1개와 롤러 2개 모두 바닥에 눕혀 지지대 없이 뽑아요.",
    simplify=["책 그림의 막대와 막대 안내 대신, 레고 5×7 틀이 두 안내 빔 사이에서 좌우로만 미끄러져요. 틀의 짧은 변 가운데 구멍은 옆 구멍이라, "
              "두 롤러는 틀 왼변·오른변 앞에 댄 5칸 빔의 가운데 구멍에 달았어요.",
              "책 그림의 받침대 대신 7×11 틀을 세우고 7칸 빔 발을 달아 서 있게 했어요.",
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
    """앞에서 본 모습(세로 = 높이, 캠 축 높이를 0 으로)"""
    X = bar_x(c)
    z0 = CAM_Z
    fr, bot, left, right, top = frame(7, 11, -24, -z0)
    f.lego(fr, "frame7x11", 0.25, 0.9, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - 3.6, TABLE - z0, x + 3.6, -FT / 2 - z0), "beam7", 0.35, 0.9, dash="4 2")
    for zc in CROSS_Z:
        g, _ = beam(7, -24, zc - z0)
        f.lego(g, "beam7", 0.35, 0.9, dash="4 2")
    g, pts = beam(9, 0, SUP_Z[0] - z0, 90)
    f.lego(g, "beam9", 0.45, 0.9, dash="4 2")
    for zg in GUIDE_Z:
        gb, gp = beam(9, -32, zg - z0)
        f.lego(gb, "beam9", 0.95)
        if zg == GUIDE_Z[1]:
            hole_numbers(f, gp, dy=6.2)
    fr, bot, left, right, top = frame(7, 5, X - D / 2, -16)
    f.lego(fr, "frame5x7", 0.95)
    for x in (X - D / 2, X + D / 2):
        g, pts = beam(5, x, -16, 90)
        f.lego(g, "beam5", 0.95)
        f.pin(x, -16)
        f.pin(x, 16)
    hole_numbers(f, pts, dx=7.0, dy=-1.0)
    f.lego(Point(0, 0).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.printed(rot(cam_plan(), c), 0.9)
    for x in (X + D / 2, X - D / 2):
        f.printed(mv(roller_plan(), x, 0), 1.0, "hp2")
        f.pin(x, 0, "pin_free")
    f.axle(0, 0, c, key="axle6")
    f.arc_arrow(0, 0, 9, c + 30, c + 100)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy + f.s * 70, title, "t", px=True)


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

    f = Fig(860, 680)
    f.text(20, 32, "276 조립 — 앞에서 본 모습(뒤 틀·발·가로대·뒤 받침 빔은 점선)", "h", "start", px=True)
    f.at(220, 270, 3.3)
    _scene(f, 0, "오른쪽 롤러가 갈래 끝: 틀이 가장 오른쪽")
    f.label(-28, 24, -40, 44, "9칸 안내 빔(검정)", "start")
    f.label(0, -32, 12, -44, "뒤 받침 9칸 빔(5번 = 캠 축)", "start")
    f.label(FOOT_X[1], TABLE - CAM_Z + 4, 34, -54, "발: 7칸 빔 둘(뒤 틀 아랫변 2·6번)", "start")
    f.at(630, 270, 3.3)
    _scene(f, 60, "60° 더 돌면: 틀이 가장 왼쪽")
    f.label(bar_x(60) - D / 2, 0, -50, 40, "롤러(5칸 빔 3번 핀)", "start")
    f.line(bar_x(60), -44, bar_x(0), -44, "arr", True, True)
    f.text(-24, -45, "틀 12 mm", "s", "end")
    y = notes(f, 530, [
        "층(뒤 → 앞): 뒤 틀(7×11, 발) → 가로대 7칸 빔 2개(뒤 틀 왼변·오른변 5·9번) → 뒤 받침 9칸 빔(가로대 4번에 3·7번) → 안내 빔 2개·5×7 틀·부시 "
        "→ 롤러 빔 5칸 2개(틀 모서리 구멍에 핀)·부시 → 캠·롤러 2개 → 부시 → 12이 기어 손잡이. 축은 6칸 축(빨강).",
        "뒤 받침 9칸 빔: 5번 구멍 = 캠 축, 2번·8번 구멍 = 안내 빔의 5번 구멍(핀). 롤러는 5칸 빔 3번(틀 짧은 변 가운데 높이)에 마찰 없는 핀으로.",
    ])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "세 갈래 정폭 캠", "1개", cam_plan()), ("print", "롤러", "2개", roller_plan())])
    out.append(f.save("276-assembly.svg", "276 세 갈래 정폭 캠 조립 그림"))
    return out


def inserts_rear():
    return ([(f"가로대 핀 {e} {n}번", (e, n), "y") for e in ("왼변", "오른변") for n in CROSS_N] +
            [(f"발 핀 아랫변 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def inserts_moving(F):
    """오가는 틀: 롤러 빔 핀 = 왼변·오른변 1번·5번(모서리). 짧은 변 가운데 3번(옆 구멍)에는 아무것도 꽂지 않음"""
    return [(f"롤러 빔 핀 {e} {n}번", (e, n), "y") for e in ("왼변", "오른변") for n in (1, 5)]


def _beam_solid(p0, p1, axis):
    """곧은 빔 입체(구멍 축 axis = 'x'|'y'|'z', 끝 구멍 p0~p1)"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    n = int(round(np.linalg.norm(p1 - p0) / STUD)) + 1
    u = (p1 - p0) / np.linalg.norm(p1 - p0)
    a = H.vec(axis)
    w = np.cross(a, u)
    lo = np.minimum(p0, p1) - 3.6 * np.abs(u) - 4.0 * np.abs(a) - 3.6 * np.abs(w)
    hi = np.maximum(p0, p1) + 3.6 * np.abs(u) + 4.0 * np.abs(a) + 3.6 * np.abs(w)
    m = S.box(lo, hi)
    cut = [S.cylinder(p0 + u * STUD * k - a * 5, p0 + u * STUD * k + a * 5, 2.45) for k in range(n)]
    return m - mf.Manifold.batch_boolean(cut, mf.OpType.Add)


def _pin_y(x, z, yc, n=2):
    return S.cylinder((x, yc - n * STUD / 2, z), (x, yc + n * STUD / 2, z), 2.4)


def cam_at(c=0.0):
    """캠 입체(조립 좌표): 앞면 y = Y_CAM[0], 캠 각 c(앞에서 보아 반시계)"""
    m = CM.layers([(cam_plan(), 0, T)]).rotate((0, 0, c))
    # 판(x, y) → 조립 (x, z), 두께 → −y 쪽으로 앞: (x, y, t) → (x, Y_CAM[1] − t, CAM_Z + y)
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, Y_CAM[1], CAM_Z)))


def roller_at(x):
    m = CM.layers([(roller_plan(), 0, T)])
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (x, Y_CAM[1], CAM_Z)))


def solids(c=0.0):
    """[(이름, 입체)] 조립 좌표"""
    out = [("뒤 틀", S.frame(REAR))]
    for x in FOOT_X:
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
        out.append((f"발 핀 x{x:.0f}", S.cylinder((x, FT / 2, TABLE), (x, FT / 2, TABLE + 2 * STUD), 2.4)))
    yc = sum(Y_CROSS) / 2
    for zc in CROSS_Z:
        out.append((f"가로대 z{zc:.0f}", _beam_solid((-24, yc, zc), (24, yc, zc), "y")))
        out += [(f"가로대 핀 x{x:.0f} z{zc:.0f}", _pin_y(x, zc, Y_CROSS[1])) for x in (-24.0, 24.0)]
        out.append((f"뒤 받침 핀 z{zc:.0f}", _pin_y(0.0, zc, Y_SUP[1])))
    out.append(("뒤 받침 9칸 빔", _beam_solid((0, sum(Y_SUP) / 2, SUP_Z[0]), (0, sum(Y_SUP) / 2, SUP_Z[-1]), "y")))
    for zg in GUIDE_Z:
        out.append((f"안내 빔 z{zg:.0f}", _beam_solid((-32, sum(Y_GUIDE) / 2, zg), (32, sum(Y_GUIDE) / 2, zg), "y")))
        out.append((f"안내 빔 핀 z{zg:.0f}", _pin_y(0.0, zg, Y_GUIDE[1])))
    F = mframe(c)
    X = bar_x(c)
    out.append(("오가는 5×7 틀", S.frame(F)))
    for x in (X - D / 2, X + D / 2):
        out.append((f"롤러 빔 x{x - X:+.0f}", _beam_solid((x, sum(Y_RB) / 2, CAM_Z - 16), (x, sum(Y_RB) / 2, CAM_Z + 16), "y")))
        out += [(f"롤러 빔 핀 x{x - X:+.0f} z{dz:+.0f}", _pin_y(x, CAM_Z + dz, Y_RB[1])) for dz in (-16.0, 16.0)]
        out.append((f"마찰 없는 핀 x{x - X:+.0f}", _pin_y(x, CAM_Z, Y_CAM[1])))
        out.append((f"롤러 x{x - X:+.0f}", roller_at(x)))
    out.append(("6칸 축", S.cylinder((0, AX6[0], CAM_Z), (0, AX6[1], CAM_Z), 2.4)))
    out += [(f"부시 y{a:.0f}", S.tube((0, a + 0.1, CAM_Z), (0, b - 0.1, CAM_Z), BUSH_R)) for a, b in Y_BUSH]
    out.append(("12이 기어", S.tube((0, Y_GEAR[0], CAM_Z), (0, Y_GEAR[1], CAM_Z), 6.8)))
    out.append(("캠", cam_at(c)))
    return out


ALLOWED_PREFIX = (("캠", "롤러"), ("6칸 축", "캠"))     # 캠 ↔ 롤러는 닿아 구름(2D 닿음 계산으로 따로 봄), 축 ↔ 캠 십자 구멍(축을 원기둥으로 봄)


def overlaps():
    bad, worst, n = [], 0.0, 0
    for c in (0.0, 30.0, 60.0):
        sol = solids(c)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if any((a.startswith(p) and b.startswith(q)) or (b.startswith(p) and a.startswith(q)) for p, q in ALLOWED_PREFIX):
                    continue
                v, hit = S.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f}(캠 {c:.0f}°)")
    return bad, worst, n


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
    win_x = (6 * STUD - 8.0) / 2
    bad_ov, worst, nov = overlaps()
    F0 = mframe(0.0)
    roller_h = all(abs(F0.hole(e, 3)[2] - CAM_Z) < 1e-9 for e in ("왼변", "오른변")) and abs(SUP_Z[4] - CAM_Z) < 1e-9
    ax6 = abs(AX6[0] - AX6[1]) - (Y_SUP[1] - Y_GEAR[0])
    return [
        REAR.check_row(inserts_rear(), "뒤 틀: 가로대 핀은 앞뒤로 꿰뚫는 구멍, 발 핀은 위아래로 뚫린 옆 구멍에"),
        F0.check_row(inserts_moving(F0), "오가는 틀: 롤러 빔 핀은 앞뒤로 꿰뚫는 모서리 구멍에만"),
        ("레고·출력 부품끼리 겹치지 않음(캠 0°·30°·60°)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 캠 ↔ 롤러는 닿음 계산)"),
        ("롤러 높이 = 틀 짧은 변 가운데 = 캠 축(뒤 받침 5번)", roller_h, f"캠 축 높이 {CAM_Z:.0f} mm, 롤러 빔 3번 구멍"),
        ("6칸 축: 뒤 받침 + 부시 셋 + 캠 + 12이 기어", ax6 >= -0.01, f"축 {abs(AX6[0] - AX6[1]):.0f} mm, 쓰는 길이 {Y_SUP[1] - Y_GEAR[0]:.1f} mm"),
        ("서 있기: 발 7칸 빔 둘이 앞뒤로 받침(가장 앞 부품 ~ 발 앞 끝)", FOOT_Y[0] - 3.6 <= Y_GEAR[0] + 12 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {FOOT_Y[0] - 3.6:.1f} ~ {FOOT_Y[1] + 3.6:.1f}(손잡이 앞면 {Y_GEAR[0]:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 탁자 z {TABLE:.0f}"),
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
        ("틀이 안내 빔 사이에서 위아래 틈(한쪽)", 24 - 3.6 - (16 + 4.0) >= 0.3, f"{24 - 3.6 - (16 + 4.0):.1f} mm"),
    ]
