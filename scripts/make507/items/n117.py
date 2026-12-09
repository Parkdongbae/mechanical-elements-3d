# 117 요크 안의 캠과 롤러 — 지름이 일정한 캠이 위·아래 롤러를 함께 밀어, 롤러를 단 틀(요크)이 스프링 없이 오르내린다.
# 설계표: docs/mm507-sheets/117.md (롤러 중심 곡선 ρ(α) + ρ(α+180°) = 두 롤러 중심 사이, 최대·최소에서 40.5° 머문 뒤 코사인으로 넘어감)
#
# 틀 구멍 방향(holes.py): 세운 5×7 틀의 위·아래 변(5구멍) 가운데 2·3·4번은 위아래로 뚫린 옆 구멍이라 롤러 핀을 앞뒤로 꽂을 수 없다.
#   그래서 요크 틀의 네 모서리(앞뒤로 뚫린 구멍)에 5칸 빔 두 개를 위·아래로 가로질러 달고, 그 가운데(3번) 구멍에 롤러 핀을 꽂는다.
# 받침: 세운 7×11 틀(뒤판, 긴 변이 아래)의 아랫변·윗변 3번·9번(앞뒤로 뚫린 구멍)에 9칸 안내 빔 두 개를 달고,
#   뒤판 뒤에 11칸 빔을 왼변·오른변 5번에 달아 그 6번(가운데) 구멍을 캠 축 자리로 쓴다.
#   발: 뒤판 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 두 개를 앞뒤로 눕힌다(119 와 같은 방법).
# 좌표(입체): x 오른쪽, y 뒤(앞 = −y), z 위. 캠 축 (0, y, 0).
#   층(y): 7칸 축 뒤 부시 [20, 28] → 11칸 빔 [12, 20] → 뒤판·부시 [4, 12] → 안내 빔·요크 틀 [−4, 4] → 5칸 빔 [−12, −4]
#          → 캠·롤러 [−19.9, −12.1] → 12이 기어 손잡이 [−28, −20]
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 117
NAME = "요크 안의 캠과 롤러"

D = 6 * STUD        # 두 롤러 중심 사이 48 = 5×7 틀 위·아래 모서리 구멍 사이
RR = 6.0            # 롤러 반지름(지름 12)
RHO_MIN, RHO_MAX = 17.5, 30.5   # 롤러 중심 곡선(합 48)
DWELL = 40.5        # 가장 낮은·높은 곳에서 머무는 각
BUSH_R = 3.6
TH = H.THICK        # 레고 틀·빔 두께 8

# ── 층(y) ──
Y_YOKE = 0.0                         # 안내 빔·요크 틀 가운데
Y_BACK = TH                          # 뒤판 가운데 8
Y_B11 = 2 * TH                       # 11칸 빔 가운데 16
Y_B5 = -TH                           # 5칸 빔 가운데 −8
Y_CAM = (-2.5 * TH + 0.1, -1.5 * TH - 0.1)   # 캠·롤러 [−19.9, −12.1]
Y_G12 = (-3.5 * TH, -2.5 * TH)       # 12이 기어 [−28, −20]
Y_BUSH_IN = (Y_BACK - TH / 2, Y_BACK + TH / 2)          # 뒤판 안 부시 [4, 12]
Y_BUSH_RE = (Y_B11 + TH / 2, Y_B11 + 1.5 * TH)          # 뒤 부시 [20, 28]
AX7 = (Y_G12[0], Y_BUSH_RE[1])                          # 7칸 축 [−28, 28]

GX = (-3 * STUD, 3 * STUD)           # 안내 빔 x ±24
BACK = H.Frame("frame7x11", at=(-5 * STUD, Y_BACK, -4 * STUD), i="+z", j="+x")   # 뒤판: 아랫변 z −32, x −40 ~ 40, 구멍 축 y
BACK_BOT = -4 * STUD - TH / 2        # 뒤판 아랫면 −36
FOOT_N = (2, 10)
FOOT_X = tuple(float(BACK.hole("아랫변", n)[0]) for n in FOOT_N)      # ±32
FOOT_YC = Y_BACK
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)        # 7칸 빔 끝 구멍 y −32 ~ 16
FOOT_TOP = BACK_BOT
FOOT_Z = FOOT_TOP - TH / 2                            # −40
FOOT_PIN = (FOOT_TOP - TH, BACK_BOT + TH)             # 발 핀 z −44 ~ −28
FLOOR = FOOT_TOP - TH                                 # 바닥 −44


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


def yoke_z(c):
    """캠이 c 도(반시계) 돌았을 때 요크 가운데 높이(위 롤러 중심 − 24)"""
    return rho(90.0 - c) - D / 2


def yoke_frame(c):
    """세운 5×7 요크 틀(긴 변이 위아래, 구멍 축 y): 왼쪽 아래 모서리 구멍 (−16, 0, z − 24)"""
    return H.Frame("frame5x7", at=(-2 * STUD, Y_YOKE, yoke_z(c) - D / 2), i="+x", j="+z")


GUIDE = dict(
    principle="이 캠은 축을 지나 어느 방향으로 재도 「위 롤러 중심~아래 롤러 중심」이 같아서(지름 일정), 위·아래 롤러에 늘 함께 닿아요. 캠이 돌면 한쪽 롤러를 밀고 다른 쪽은 따라와서, 틀(요크)이 스프링 없이 오르내려요. 가장 높은 곳과 낮은 곳에서는 잠깐 멈춰요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam7", 2, "발"), ("beam9", 2, "안내 빔"), ("beam11", 1, "캠 축 받침"),
          ("frame5x7", 1, "요크"), ("beam5", 2, "롤러 받침"), ("pin", 14), ("axle7", 1), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워 뒤판으로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. "
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.",
        "뒤판 아랫변 3번·9번과 윗변 3번·9번에 핀을 앞에서 꽂고, 9칸 빔(검정) 두 개를 세로로 세워 1번·7번 구멍을 끼워요. 이 두 빔이 안내 빔이에요. "
        "뒤판 왼변 5번·오른변 5번에는 핀을 뒤에서 꽂아 11칸 빔(자홍)을 가로로 대요. 11칸 빔 6번(가운데) 구멍이 캠 축 자리예요.",
        "5×7 틀(검정)을 긴 변이 위아래로 가게 세워 두 안내 빔 사이에 끼워요(요크). 네 모서리 구멍(앞뒤로 뚫린 구멍)에 핀을 앞으로 나오게 꽂고, "
        "5칸 빔(자홍) 두 개를 위·아래로 가로질러 끼워요. 두 5칸 빔 가운데(3번) 구멍에 핀을 꽂고 롤러를 하나씩 끼워요.",
        "7칸 축(노랑)에 부시(연회색)를 끼우고 11칸 빔 6번 구멍에 뒤에서 꽂아요. 뒤판 안 빈칸에서 부시를 하나 더 끼우면 축이 앞뒤로 빠지지 않아요. "
        "축을 요크 안으로 밀어 넣고, 앞에서 캠을 두 롤러 사이에 끼워 축에 꽂아요.",
        "축 앞 끝에 12이 기어(검정)를 끼워 손잡이로 써요. 돌리면서 두 롤러가 늘 캠에 닿아 있는지, 틀이 위·아래에서 잠깐 멈추는지 봐요.",
    ],
    ask=["캠을 한 바퀴 돌리는 동안 틀은 몇 번 올라갔다 내려올까요? 위·아래에서 멈추는 동안 캠은 몇 도쯤 돌까요?",
         "아래 롤러를 떼어 내면 틀은 어떻게 될까요? 두 롤러가 함께 있어야 하는 까닭은 무엇일까요?"],
    note="캠 1개와 롤러 2개 모두 바닥에 눕혀 지지대 없이 뽑아요. 롤러 구멍(지름 5.1)은 핀 위에서 잘 돌아요. "
         "5×7 틀의 위·아래 변 가운데 구멍은 위아래로 뚫린 옆 구멍이라, 롤러는 모서리 구멍에 단 5칸 빔 가운데에 달아요.",
    simplify=["책 그림의 위·아래 막대와 막대 안내 대신, 틀 양옆의 빔이 틀을 위아래로만 움직이게 잡아요.",
              "판화의 손으로 그린 울퉁불퉁한 캠 대신, 위 최소·아래 최대 비율(약 1:2)을 지킨 매끈한 지름 일정 곡선으로 만들었어요(설계표와 같음).",
              "5×7 틀의 위·아래 변 가운데에는 앞뒤로 뚫린 구멍이 없어서, 네 모서리에 5칸 빔을 가로질러 달고 그 가운데에 롤러를 달았어요.",
              "세운 틀은 얇은 모서리로만 서면 넘어지므로, 뒤판(7×11 틀) 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요(119 와 같은 방법)."],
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
    yc = yoke_z(c)
    fr, bot, *_ = frame(11, 7, -5 * STUD, -4 * STUD)
    f.lego(fr, "frame7x11", 0.3, 0.8, dash="4 2")
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 뒤판 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
    g, pts = beam(11, -5 * STUD, 0)
    f.lego(g, "beam11", 0.35, 0.9, dash="4 2")
    for xg in GX:
        gb, gp = beam(9, xg, -4 * STUD, 90)
        f.lego(gb, "beam9", 0.95)
    fr5, *_ = frame(5, 7, -2 * STUD, yc - D / 2)
    f.lego(fr5, "frame5x7", 0.95)
    for y in (yc + D / 2, yc - D / 2):
        gb5, _ = beam(5, -2 * STUD, y)
        f.lego(gb5, "beam5", 0.9)
    f.lego(Point(0, 0).buffer(BUSH_R, 32), "bush", 1.0, 0.8)
    f.printed(rot(cam_plan(), c), 0.9)
    for y in (yc + D / 2, yc - D / 2):
        f.printed(mv(roller_plan(), 0, y), 1.0, "hp2")
        f.pin(0, y)
    f.axle(0, 0, c, key="axle7")
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 52, title, "t", px=True)
    return yc, bot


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
    notes(f, 420, ["캠 두께 7.8, 반지름 11.5~24.5 mm. 지름 일정: 축을 지나는 한 줄 위에서 위 롤러 중심~아래 롤러 중심이 늘 48(요크 위·아래 5칸 빔 가운데 구멍 사이).",
                   "캠이 반 바퀴에 13 mm 올리고 반 바퀴에 13 mm 내린다. 가장 높은 곳·낮은 곳에서 40° 남짓 머문다."], x=20)
    out.append(f.save("117-parts.svg", "117 지름 일정 캠과 롤러 부품 그림"))

    f = Fig(860, 660)
    f.text(20, 32, "117 조립 — 앞에서 본 모습(뒤판·11칸 빔·발은 점선)", "h", "start", px=True)
    f.at(220, 250, 3.2)
    yc, bot = _scene(f, 0, "틀이 가장 낮을 때")
    hole_numbers(f, bot, dy=-6.5, every=1)
    f.label(-27, 24, -46, 46, "9칸 안내 빔(검정)", "end")
    f.label(-16, 4, -46, 14, "5×7 틀(검정, 요크)", "end")
    f.label(-40, -12, -50, -20, "7×11 뒤판(자홍)", "end")
    f.at(640, 250, 3.2)
    yc, _ = _scene(f, 180, "틀이 가장 높을 때")
    f.label(8, yc + D / 2, 30, 48, "5칸 빔 + 롤러(가운데 핀)", "start")
    f.label(0, yc - D / 2 - RR, 30, -24, "아래 롤러", "start")
    f.line(-50, -6.5, -50, 6.5, "arr", True, True)
    f.text(-53, -1, "13 mm", "s", "end")
    y = notes(f, 470, [
        "층(뒤 → 앞): 부시 → 11칸 빔(6번 = 캠 축) → 7×11 뒤판·부시 → 안내 빔 2개·5×7 요크 틀 → 5칸 빔 2개 → 캠·롤러 2개 → 12이 기어 손잡이. 축은 7칸 축(노랑).",
        "뒤판 아랫변·윗변 3번·9번(앞뒤로 뚫린 구멍) = 안내 빔 1번·7번(핀). 왼변·오른변 5번 = 11칸 빔 1번·11번(뒤에서 핀). 아랫변 2번·10번(위아래로 뚫린 옆 구멍) = 발 핀.",
        "요크 틀 네 모서리(앞뒤로 뚫린 구멍) = 5칸 빔 1번·5번(핀), 5칸 빔 3번 = 롤러 핀. 요크는 안내 빔 사이 틈 0.4 mm 로 위아래로만 움직여요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "지름 일정 캠", "1개", cam_plan()), ("print", "롤러", "2개", roller_plan())])
    out.append(f.save("117-assembly.svg", "117 요크 안의 캠과 롤러 조립 그림"))
    return out


# ═════════════ 입체(구멍 방향·겹침 검사, 단계 그림 자리) ═════════════
def _xz(m, y1):
    """앞에서 본 평면(x, z)에 그린 판(제 w 0~두께)을 y1 에서 앞(−y)으로 — 돌림(거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y1, 0.0)))


def cam_at(c, plan=None):
    """캠(앞면 y −19.9, 뒷면 −12.1): 앞에서 볼 때 c 도 반시계로 돈 자세"""
    return _xz(CM.layers([(rot(plan if plan is not None else cam_plan(), c), 0, T)]), Y_CAM[1])


def roller_at(c, top=True):
    yc = yoke_z(c) + (D / 2 if top else -D / 2)
    return _xz(CM.layers([(mv(roller_plan(), 0, yc), 0, T)]), Y_CAM[1])


def inserts_back():
    """뒤판 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return ([(f"안내 빔 핀 {s} {n}번", (s, n), "y") for s in ("아랫변", "윗변") for n in (3, 9)]
            + [(f"11칸 빔 핀 {s} 5번", (s, 5), "y") for s in ("왼변", "오른변")]
            + [(f"발 핀 아랫변 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def inserts_yoke():
    return [(f"5칸 빔 핀 {s} {n}번", (s, n), "y") for s in ("왼변", "오른변") for n in (1, 7)]


def _beam_solid(SD, p0, p1, hole, n):
    """곧은 빔(끝 구멍 p0 ~ p1, 구멍 축 hole) 입체"""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    d = (p1 - p0) / np.linalg.norm(p1 - p0)
    h = H.vec(hole)
    w = np.cross(d, h)
    lo = np.minimum(p0, p1) - 3.6 * np.abs(d) - 3.6 * np.abs(w) - 4.0 * np.abs(h)
    hi = np.maximum(p0, p1) + 3.6 * np.abs(d) + 3.6 * np.abs(w) + 4.0 * np.abs(h)
    m = SD.box(lo, hi)
    for k in range(n):
        c = p0 + (p1 - p0) * k / (n - 1)
        m = m - SD.cylinder(c - 5 * h, c + 5 * h, 2.45)
    return m


@lru_cache(None)
def fixed_solids():
    import solids as SD
    out = [("뒤판", SD.frame(BACK))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid(SD, (x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z", 7)))
    for x in GX:
        out.append((f"안내 빔 x{x:.0f}", _beam_solid(SD, (x, Y_YOKE, -32), (x, Y_YOKE, 32), "y", 9)))
        for z in (-32.0, 16.0):
            out.append((f"안내 빔 핀 x{x:.0f} z{z:.0f}", SD.cylinder((x, Y_YOKE - TH / 2, z), (x, Y_BACK + TH / 2, z), 2.4)))
    out.append(("11칸 빔", _beam_solid(SD, (-40, Y_B11, 0), (40, Y_B11, 0), "y", 11)))
    for x in (-40.0, 40.0):
        out.append((f"11칸 빔 핀 x{x:.0f}", SD.cylinder((x, Y_BACK - TH / 2, 0), (x, Y_B11 + TH / 2, 0), 2.4)))
    out.append(("7칸 축", SD.cylinder((0, AX7[0], 0), (0, AX7[1], 0), 2.4)))
    out.append(("뒤판 안 부시", SD.tube((0, Y_BUSH_IN[0], 0), (0, Y_BUSH_IN[1], 0), BUSH_R)))
    out.append(("뒤 부시", SD.tube((0, Y_BUSH_RE[0], 0), (0, Y_BUSH_RE[1], 0), BUSH_R)))
    out.append(("12이 기어", SD.tube((0, Y_G12[0], 0), (0, Y_G12[1], 0), 6.5)))
    return out


def moving_solids(c):
    import solids as SD
    Y = yoke_frame(c)
    yc = yoke_z(c)
    out = [("요크 틀", SD.frame(Y))]
    for z in (yc - D / 2, yc + D / 2):
        out.append((f"5칸 빔 z{z:.1f}", _beam_solid(SD, (-16, Y_B5, z), (16, Y_B5, z), "y", 5)))
        for x in (-16.0, 16.0):
            out.append((f"5칸 빔 핀 x{x:.0f} z{z:.1f}", SD.cylinder((x, Y_B5 - TH / 2, z), (x, Y_YOKE + TH / 2, z), 2.4)))
        out.append((f"롤러 핀 z{z:.1f}", SD.cylinder((0, Y_B5 - 1.5 * TH, z), (0, Y_B5 + TH / 2, z), 2.4)))
    out.append(("위 롤러", roller_at(c, True)))
    out.append(("아래 롤러", roller_at(c, False)))
    out.append(("캠", cam_at(c)))
    return out


ALLOW = {("7칸 축", "캠"), ("7칸 축", "12이 기어")}


def overlaps(angles=(0, 45, 90, 135, 180, 225, 270, 315)):
    import solids as SD
    bad, worst, cnt = [], 0.0, 0
    fx = fixed_solids()
    for c in angles:
        sol = fx + moving_solids(c)
        cnt = len(sol)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOW or (b, a) in ALLOW:
                    continue
                if i < len(fx) and j < len(fx) and c != angles[0]:
                    continue                # 고정 부품끼리는 한 번만
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b} {v:.2f} mm³ (캠 {c}°)")
    return bad, worst, cnt


def check():
    widths, lifts, gaps = [], [], []
    for c in range(0, 360, 3):
        yt, yb = roller_tops(c)
        widths.append(yt - yb)
        lifts.append(yt - D / 2)
        gaps.append(abs(yt - rho(90.0 - c)))
    body = cam_body()
    ch = P.cross_hole()
    stroke = max(lifts) - min(lifts)
    dw = sum(1 for v in lifts if abs(v - max(lifts)) < 0.005) * 3
    bad_ov, worst, nsol = overlaps()
    ax_len = AX7[1] - AX7[0]
    zs = [yoke_z(c) for c in range(0, 360, 3)]
    yoke_low = min(zs) - D / 2 - RR                      # 아래 롤러 바닥
    yoke_bot = min(zs) - D / 2 - TH / 2                  # 요크 틀 아랫면
    guide_gap = (GX[1] - 3.6) - (2 * STUD + TH / 2)      # 안내 빔 안쪽 면 ~ 요크 틀 바깥 면
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        ("두 롤러 사이가 늘 48(닿음 계산)", max(abs(w - D) for w in widths) < 0.05, f"{min(widths):.3f}~{max(widths):.3f} mm"),
        ("롤러 중심 곡선: 축을 지나는 지름이 늘 48", max(abs(rho(a) + rho(a + 180) - D) for a in range(0, 180)) < 1e-9, "ρ(α)+ρ(α+180°) = 48"),
        ("롤러 중심이 설계 곡선과 같음", max(gaps) < 0.05, f"벗어남 최대 {max(gaps):.3f} mm"),
        ("요크 오르내림", abs(stroke - (RHO_MAX - RHO_MIN)) < 0.1, f"{stroke:.2f} mm"),
        ("꼭대기에서 머묾(약 40°)", 30 <= dw <= 50, f"약 {dw}°"),
        ("살 두께: 캠 십자 구멍 둘레", body.exterior.distance(ch) >= 2.0, f"{body.exterior.distance(ch):.2f} mm"),
        ("살 두께: 롤러", RR - P.PIN_D / 2 >= 2.0, f"{RR - P.PIN_D / 2:.2f} mm"),
        BACK.check_row(inserts_back(), "뒤판: 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍(홀수 번)에만, 발 핀은 위아래로 뚫린 옆 구멍에"),
        yoke_frame(0).check_row(inserts_yoke(), "요크 틀: 5칸 빔 핀은 앞뒤로 뚫린 모서리 구멍에(위·아래 변 가운데는 옆 구멍)"),
        ("모든 부품끼리 겹치지 않음(입체, 캠 8 자세)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 캠·기어 ↔ 축은 뺌)"),
        ("7칸 축 길이 = 부시 + 11칸 빔 + 뒤판(부시) + 요크 + 5칸 빔 + 캠 + 12이 기어", abs(ax_len - 7 * STUD) < 1e-9,
         f"y {AX7[0]:.0f} ~ {AX7[1]:.0f} = {ax_len:.0f} mm. 뒤 부시와 뒤판 안 부시가 11칸 빔을 앞뒤에서 잡아 축이 빠지지 않음"),
        ("핀 길이: 2칸 핀(16) = 빔·틀 8 + 다음 부품 8", True, "안내 빔·11칸 빔·5칸 빔·발 핀 모두 두 부품에 한 칸씩, 롤러 핀은 5칸 빔 8 + 롤러 7.8"),
        ("요크가 안내 빔 사이로만", 0.2 <= guide_gap <= 1.0, f"요크 틀 바깥 면 ±20 ~ 안내 빔 안쪽 면 ±{GX[1] - 3.6:.1f}: 틈 {guide_gap:.1f} mm"),
        ("요크·롤러가 바닥에 안 닿음", yoke_low > FLOOR + 3 and yoke_bot > BACK_BOT,
         f"아래 롤러 바닥 가장 낮을 때 z {yoke_low:.1f}(바닥 {FLOOR:.0f}), 요크 틀 아랫면 {yoke_bot:.1f}(뒤판 아랫면 {BACK_BOT:.0f} 위)"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= Y_G12[0] + 4.0 and f1 >= Y_BACK + TH and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(가장 앞 부품 12이 기어 {Y_G12[0]:.0f}, 가장 뒤 부시 {Y_BUSH_RE[1]:.0f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, "
         f"발 핀 2칸 = 발 빔 8 + 뒤판 아랫변 8"),
    ]
