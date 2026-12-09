# 120 집게형 기어 장치 — 두 턱이 한 피벗에서 가위처럼 돈다. 왼쪽 턱은 바깥 이 부채꼴(앞 층)에, 오른쪽 턱은 안쪽 이 활 틀(뒤 층)에 붙어 있다.
# 한 축에 끼운 두 피니언(앞 12이, 뒤 20이)을 돌리면 부채꼴은 축과 반대로, 활 틀은 축과 같은 쪽으로 돌아 두 턱이 함께 오므라든다.
# 설계표: docs/mm507-sheets/120.md (12·20 피니언, 부채꼴 32 꼴·활 틀 64 꼴, 축 거리 22 모듈). 여기서는 피니언을 상자 12이·20이 기어(모듈 1)로 하고
# 축 거리를 레고 구멍 3칸(24 mm)에 맞추려고 부채꼴 36 꼴, 활 틀 64 → 68 꼴로 했다: (36 + 12)/2 = (68 − 20)/2 = 24.
#
# 뒤판 구멍(Studio 부품 자료 39794 로 확인): 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이고,
#   아랫변·윗변 가운데(4번)는 위아래로 뚫린 옆 구멍이다. 그래서 세로 빔은 아랫변·윗변 5번(x 0)에 핀으로 단다
#   (뒤판 가운데는 x −8, 빔·장치는 뒤판 가운데에서 오른쪽으로 한 칸).
# 좌표(입체): x 오른쪽, y 뒤(앞 = −y), z 위. 세로 빔 구멍 z = −40 + 8(n − 1).
#   층(y): 뒤판 [0, 8] → 세로 빔 [−8, 0] → 활 틀·20이 기어 [−16, −8] → 부채꼴·12이 기어 [−24, −16] → 앞 부시·28이 기어 [−32, −24]
#   부채꼴은 판이 앞, 턱 끝 덩어리가 뒤(활 틀 층)로 가게 끼우므로 뒤집혀 있다 — 그래서 부채꼴 STL 은 앞에서 본 모양의 거울 모양으로 뽑는다.
import math
from functools import lru_cache

from shapely import affinity

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 120
NAME = "집게형 기어 장치"

M = 1.0
ZS_P, ZB_P = 12, 20          # 앞 피니언(작은), 뒤 피니언(큰) — 상자 기어
ZSEC, ZRING = 36, 68         # 부채꼴(바깥 이), 활 틀(안쪽 이) 온 둘레 이 수
D = 3 * STUD                 # 피벗 ~ 피니언 축 24
PIV = (0.0, 2 * STUD)        # 피벗: 11칸 빔 8번 구멍
SHAFT = (0.0, -STUD)         # 피니언 축: 11칸 빔 5번 구멍
PHI_MAX = 72.0               # 벌림 → 다묾 축 각
RS = ZS_P / ZSEC             # 부채꼴 / 축 = 1/3 (반대 방향)
RR = ZB_P / ZRING            # 활 틀 / 축 = 0.294 (같은 방향)
BL = 0.25                    # 부채꼴 이 두께에서 뺀 틈
RG_BL = 0.30                 # 활 틀 이 틈(905 와 같음)
RJ1, RJ2 = 30.0, 38.0        # 턱 띠 반지름(피벗에서)
GAP = 0.6                    # 다문 자세 턱 끝 사이 틈
HUB = 6.0
ARM_W = 3.6                  # 팔 반폭
R_SMOOTH = D + ZB_P / 2 + M + 1.0   # 활 틀 이 없는 곳 안쪽 반지름 36
R_BAND = ZRING / 2 + 1.25 * M + 3.0 # 활 틀 바깥 38.25

FR_T = 8.0                       # 뒤판·빔 두께
FX = -8.0                        # 뒤판 가운데 x (세로 빔 = 뒤판 아랫변·윗변 5번 = x 0)
FRAME = H.Frame("frame7x11", at=(FX - 24.0, FR_T / 2, -40.0), i="+x", j="+z")   # 세운 7×11 틀(구멍 축 = y)
FRAME_BOT = -44.0                # 뒤판 아랫면
# ── 발: 세운 틀이 두께 8 mm 모서리로만 서면 넘어지므로(394 와 같은 방법) 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고
#    7칸 빔 두 개를 앞뒤로 눕혀 끼운다. 핀 = 발 빔의 앞에서 6번째 구멍 → 앞으로 다섯 칸, 뒤로 한 칸 나온다.
FOOT_N = (2, 6)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2                                  # 핀 자리 y 4(뒤판 두께 가운데)
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)      # 7칸 빔 끝 구멍 y −36 ~ 12
FOOT_TOP = FRAME_BOT                                # 발 빔 윗면 = 뒤판 아랫면
FOOT_Z = FOOT_TOP - 4.0                             # 발 빔 가운데 −48
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)      # 발 핀(2칸): 발 빔 8 + 뒤판 아랫변 8
SPACER = False
FLOOR = FOOT_TOP - STUD                             # 바닥(발 빔 아랫면) −52
Y_RING = (-FR_T - T, -FR_T)      # 활 틀 판(뒤 조각) y −15.8 ~ −8, 턱 끝은 그 앞 한 층
Y_SEC = (-3 * FR_T, -3 * FR_T + T)   # 부채꼴 판(앞 조각) y −24 ~ −16.2, 턱 끝은 그 뒤 한 층
AX_Y = (FR_T, FR_T - 5 * STUD)   # 5칸 축 두 개: 뒤 끝 y 8 ~ 앞 끝 −32
# 축 위 차례(뒤 → 앞, y 구간)
SHAFT_STACK = [("bush", 0.0, FR_T), ("beam11", -FR_T, 0.0), ("gear20", -2 * FR_T, -FR_T), ("gear12", -3 * FR_T, -2 * FR_T),
               ("gear28", -4 * FR_T, -3 * FR_T)]
PIV_STACK = [("bush", 0.0, FR_T), ("beam11", -FR_T, 0.0), ("ring", -2 * FR_T, -FR_T), ("sector", -3 * FR_T, -2 * FR_T),
             ("bush", -4 * FR_T, -3 * FR_T)]


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


def _wedge(a0, a1, r=80.0):
    n = max(8, int(abs(a1 - a0)))
    return Polygon([(0, 0)] + [_pol(r, a) for a in np.linspace(a0, a1, n)])


def _ann(r0, r1, a0, a1):
    n = max(8, int(abs(a1 - a0) * 2))
    return Polygon([_pol(r1, a) for a in np.linspace(a0, a1, n)] + [_pol(r0, a) for a in np.linspace(a1, a0, n)])


def _arm(a, r):
    return LineString([(0, 0), _pol(r, a)]).buffer(ARM_W, 16)


GD = math.degrees(GAP / 2 / ((RJ1 + RJ2) / 2))   # 틈의 반을 각으로


# ── 조각(다문 자세 = 로컬, 피벗이 원점) ───────────────────────
SEC_TEETH = (-129.0, -75.0)    # 부채꼴 이가 있는 로컬 각(물림 자리 −114 ~ −90 + 앞뒤 여유)
RING_TEETH = (-105.0, -54.0)   # 활 틀 이(물림 자리 −90 ~ −68.8 + 여유)


@lru_cache(None)
def tipL():
    return _ann(RJ1, RJ2, 90 + GD, 90 + GD + 12)


@lru_cache(None)
def tipR():
    return _ann(RJ1, RJ2, 90 - GD - 12, 90 - GD)


@lru_cache(None)
def sector_body():
    """앞 층: 허브 + 바깥 이 부채꼴(36 꼴, 이 0 이 로컬 −90 에서 빈 골이 되게 5° 돌림) + 왼쪽 턱"""
    g = rot(CM.involute_gear(ZSEC, M, s=math.pi * M / 2 - BL), 5.0, 0, 0)
    rf = ZSEC / 2 - 1.25 * M
    fan = _wedge(*SEC_TEETH).intersection(g).union(_wedge(SEC_TEETH[0] - 4, SEC_TEETH[1] + 4, rf))
    jaw = unary_union([_ann(RJ1, RJ2, 90 + GD, 140), _arm(140, (RJ1 + RJ2) / 2)])
    return unary_union([Point(0, 0).buffer(HUB, 64), fan, jaw]).buffer(0)


@lru_cache(None)
def ring_body():
    """뒤 층: 허브 + 두 다리 + 안쪽 이 활 틀 띠(68 꼴) + 오른쪽 턱"""
    hole = CM.involute_gear(ZRING, M, s=math.pi * M / 2 + RG_BL, ra=ZRING / 2 + 1.25 * M, rf=ZRING / 2 - 1.2 * M, n_flank=16)
    a0, a1 = -135.0, -18.0
    band = _ann(R_SMOOTH, R_BAND, a0, a1)
    teeth_zone = _ann(ZRING / 2 - 1.2 * M - 0.5, R_BAND, *RING_TEETH)
    band = band.union(teeth_zone).difference(hole.intersection(_wedge(*RING_TEETH)))
    legs = unary_union([_arm(a0 + 4, R_SMOOTH + 1.5), _arm(a1 - 4, R_SMOOTH + 1.5)])
    jaw = unary_union([_ann(RJ1, RJ2, 40, 90 - GD), _arm(40, (RJ1 + RJ2) / 2)])
    return unary_union([Point(0, 0).buffer(HUB, 64), band, legs, jaw]).buffer(0)


def sector_plan():
    return sector_body().difference(P.round_hole())


def ring_plan():
    return ring_body().difference(P.round_hole())


def mirror(g):
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def sector_make():
    """부채꼴 층을 바닥에, 그 위(뒤 쪽)로 오른쪽 턱 끝을 받는 왼쪽 턱 끝 덩어리.
    뽑은 뒤 판을 앞으로 뒤집어 끼우므로(턱 끝 덩어리가 뒤) 앞에서 본 모양의 거울 모양으로 뽑는다."""
    return CM.layers([(mirror(sector_plan()), 0, T), (mirror(tipL()), T - 0.01, 2 * T)])


def ring_make():
    return CM.layers([(ring_plan(), 0, T), (tipR(), T - 0.01, 2 * T)])


PARTS = [
    dict(file="120-sector-jaw.stl", label="바깥 이 부채꼴 + 왼쪽 턱", count=1, make=sector_make, probe=[(0, 0)]),
    dict(file="120-ring-jaw.stl", label="안쪽 이 활 틀 + 오른쪽 턱", count=1, make=ring_make, probe=[(0, 0)]),
]


# ── 움직임(c: 0 = 벌림, 1 = 다묾) ──────────────────────────
def angles(c):
    """(축 각, 부채꼴 돌림, 활 틀 돌림) — 모두 다문 자세에서 잰 도, 반시계 +"""
    phi = -PHI_MAX * (1 - c)
    return phi, -phi * RS, phi * RR


def at_piv(g, a):
    return mv(rot(g, a, 0, 0), *PIV)


def gear_at(z, phi):
    return mv(rot(CM.pinion(z), phi, 0, 0), *SHAFT)


GUIDE = dict(
    principle="한 축에 작은 기어(12이)와 큰 기어(20이)가 함께 있어요. 작은 기어는 바깥 이 부채꼴을 바깥에서 물어 축과 반대로, 큰 기어는 활 틀의 안쪽 이를 "
              "안에서 물어 축과 같은 쪽으로 돌려요. 그래서 축을 한쪽으로 돌리면 두 조각이 서로 반대로 돌아 두 턱이 함께 오므라들어요. "
              "축은 많이 도는데 턱은 조금만 움직여서 턱 끝 힘이 커져요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam11", 1, "세로 빔"), ("pin", 4, "빔 2개·발 2개"), ("axle5", 2, "피벗 축·피니언 축"), ("bush", 3),
          ("gear20", 1, "큰 피니언(뒤)"), ("gear12", 1, "작은 피니언(앞)"), ("gear28", 1, "손잡이"), ("beam7", 2, "발(뒤판 밑에 앞뒤로)")],
    steps=[
        "7×11 틀(자홍)을 세로로 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. "
        "11칸 빔(자홍)을 세로로 대어 빔 1번·11번 구멍을 틀 아랫변 5번·윗변 5번 구멍에 핀(검정)으로 달아요. 빔 구멍은 아래부터 1~11번이에요.",
        "뒤판 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 하고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 뒤판이 앞으로 넘어지지 않아요.",
        "5칸 축(연회색)을 뒤에서 부시 → 빔 5번 구멍 → 20이 기어(황갈색) → 12이 기어(검정)로 꽂아요(피니언 축).",
        "다른 5칸 축을 뒤에서 부시 → 빔 8번 구멍으로 꽂아요(피벗 축). 두 턱 끝을 맞댄 채로, 「활 틀」을 20이 기어에, 「부채꼴」을 12이 기어에 물리며 피벗 축에 차례로 끼워요(활 틀이 뒤, 부채꼴이 앞).",
        "피벗 축 앞에 부시, 피니언 축 앞에 28이 기어(연회색) 손잡이를 끼워요.",
        "손잡이를 앞에서 볼 때 시계로 돌리면 턱이 벌어지고, 반시계로 돌리면 두 턱이 함께 다물어요.",
    ],
    ask=["손잡이를 72° 돌릴 때 왼쪽 턱과 오른쪽 턱은 각각 몇 도쯤 돌까요? 왜 둘이 반대로 돌까요?",
         "턱 사이에 지우개를 물리고 손잡이를 돌려 보세요. 손으로 턱을 직접 누를 때와 무엇이 다른가요?"],
    note="두 조각 모두 넓은 판을 바닥에 두고 뽑아요(턱 끝 덩어리만 한 층 더 위로). 지지대는 필요 없어요. 이는 모듈 1 이라 0.2 mm 층이 좋아요. "
         "부채꼴은 판이 앞, 턱 끝 덩어리가 뒤로 가게 뒤집어 끼우므로 STL 은 그림(앞에서 본 모양)과 좌우가 바뀐 모양이에요. "
         "뒤판 아랫변·윗변 가운데(4번)는 위아래로 뚫린 옆 구멍이라 세로 빔은 5번 구멍에 달아요.",
    common=[],
    simplify=["세운 뒤판은 두께 8 mm 모서리로만 서면 넘어지므로, 뒤판 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요(394 와 같은 방법).",
              "두 피니언은 상자의 12이·20이 기어예요. 축 거리를 레고 구멍 3칸(24 mm)에 맞추려고 부채꼴을 36 꼴, 활 틀을 68 꼴로 했어요(책 설계는 32·64 꼴).",
              "책은 손에 드는 공구라 받침이 없어요. 여기서는 피벗과 피니언 축을 세로 빔에 꽂았어요.",
              "책의 두 턱은 같은 두께로 맞닿아요. 여기서는 두 조각이 서로 다른 층이라, 턱 끝에만 한 층 더 두꺼운 덩어리를 붙여 끝끼리 맞닿게 했어요.",
              "부채꼴·활 틀의 이는 쓰는 범위(턱이 벌림~다묾을 오가는 동안 + 앞뒤 여유)에만 있어요. 손잡이(28이 기어)는 책에 없는 것을 더했어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, c, title, lab=False):
    phi, a_s, a_r = angles(c)
    fr, bot, left, right, top = frame(7, 11, FX - 24, -40)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 뒤판 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
        if SPACER:
            f.lego(box(x - 3.6, FOOT_TOP, x + 3.6, FRAME_BOT), "beam3_yellow", 0.35, 0.9, dash="4 2")
    f.lego(fr, "frame7x11", 0.3, 0.9, dash="4 2")
    if lab:
        hole_numbers(f, bot, dy=-7.5)
    g, pts = beam(11, 0, -40, 90)
    f.lego(g, "beam11", 0.4, 0.9, dash="4 2")
    f.lego(gear_at(ZB_P, phi).difference(P.cross_hole(*SHAFT, 4.8, 1.8)), "gear20", 0.8, 0.8)
    f.printed(at_piv(ring_plan(), a_r), 0.75, "hp2")
    f.printed(at_piv(tipR(), a_r), 0.9, "hp2")
    f.lego(gear_at(ZS_P, phi).difference(P.cross_hole(*SHAFT, 4.8, 1.8)), "gear12", 1.0, 0.9)
    f.printed(at_piv(sector_plan(), a_s), 0.95)
    f.printed(at_piv(tipL(), a_s), 1.0)
    f.axle(*SHAFT, phi, key="axle5")
    f.axle(*PIV, 0, key="axle5")
    if lab:
        hole_numbers(f, pts, dx=-7.5, dy=-1.2, every=1)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy + f.s * 63, title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 560)
    f.text(20, 32, "120 부채꼴 + 왼쪽 턱(앞 층), 활 틀 + 오른쪽 턱(뒤 층) — 1개씩 뽑기", "h", "start", px=True)
    f.at(250, 270, 4.0)
    f.printed(sector_plan())
    f.printed(tipL(), 1.0, "hp2")
    round_mark(f, 0, 0)
    f.label(*_pol(18, -110), 6, -40, "바깥 이(36 꼴, 모듈 1)", "start")
    f.label(*_pol(34, 100), 12, 50, "왼쪽 턱 끝(두 층 두께)", "start")
    f.text(-20, -30, "부채꼴 + 왼쪽 턱", "t")
    f.at(640, 270, 4.0)
    f.printed(ring_plan())
    f.printed(tipR(), 1.0, "hp2")
    round_mark(f, 0, 0)
    f.label(*_pol(34, -80), 10, -50, "안쪽 이(68 꼴)", "start")
    f.label(*_pol(34, 80), -10, 50, "오른쪽 턱 끝(두 층 두께)", "end")
    f.text(-26, 20, "활 틀 + 오른쪽 턱", "t")
    notes(f, 470, [
        f"둘 다 다문 자세로 그렸어요. 둥근 구멍 = 피벗(5칸 축). 부채꼴 피치 반지름 {ZSEC / 2:.0f}, 활 틀 {ZRING / 2:.0f}: 피니언 축까지 {D:.0f} mm 에서 둘 다 물려요.",
        f"턱 끝 덩어리는 다른 조각의 층까지 한 층 더 나와 두 턱 끝이 맞닿아요(다문 자세 틈 {GAP} mm).",
        "뽑기: 판을 바닥에, 턱 끝 덩어리가 위로. 지지대 없음. 부채꼴은 판이 앞으로 오게 뒤집어 끼우므로 STL 은 이 그림과 좌우가 바뀐 모양이에요.",
    ])
    out.append(f.save("120-parts.svg", "120 집게형 기어 장치 부품 그림"))

    f = Fig(860, 830)
    f.text(20, 32, "120 조립 — 앞에서 본 모습(뒤판·세로 빔은 흐리게, 활 틀은 뒤 층)", "h", "start", px=True)
    f.at(215, 300, 2.9)
    _scene(f, 0.0, "벌린 자세", lab=True)
    f.label(*PIV, 34, 64, "피벗 축: 빔 8번", "start")
    f.label(*SHAFT, 34, -34, "피니언 축: 빔 5번", "start")
    f.at(640, 300, 2.9)
    _scene(f, 1.0, "다문 자세(손잡이 반시계 72°)")
    y = notes(f, 500, [
        "층(뒤 → 앞): 7×11 뒤판(뒤에 부시 둘) → 11칸 세로 빔(1번·11번을 뒤판 아랫변·윗변 5번에 핀) → 활 틀·20이 기어 → 부채꼴·12이 기어 → 28이 기어 손잡이·피벗 축 앞 부시.",
        f"손잡이(축)를 반시계로 72° 돌리면 부채꼴(왼쪽 턱)은 시계로 {PHI_MAX * RS:.0f}°, 활 틀(오른쪽 턱)은 반시계로 {PHI_MAX * RR:.1f}° 돌아 턱이 다물어요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "부채꼴 + 왼쪽 턱", "1개", sector_plan()), ("print", "활 틀 + 오른쪽 턱", "1개", ring_plan())])
    out.append(f.save("120-assembly.svg", "120 집게형 기어 장치 조립 그림"))
    return out


# ═════════════ 입체 어림(앞에서 본 평면 모양 × y 두께) — 뒤판 구멍 방향·겹침 검사 ═════════════
def inserts():
    """뒤판 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("빔 1번 핀", ("아랫변", 5), "y"), ("빔 11번 핀", ("윗변", 5), "y")]


def frame_xz():
    """세운 7×11 뒤판을 앞에서 본 모양 — 앞뒤(y)로 뚫린 구멍만 뚫음(옆 구멍 자리는 막힌 살)"""
    g = box(FX - 28, -44, FX + 28, 44).difference(box(FX - 20, -36, FX + 20, 36))
    for i in range(FRAME.nx):
        for j in range(FRAME.ny):
            if FRAME.dir(i, j) == "y":
                p = FRAME.xyz(i, j)
                g = g.difference(Point(p[0], p[2]).buffer(2.45, 24))
    return g


def _beam_xz(z0, z1):
    n = int(round((z1 - z0) / STUD))
    g = LineString([(0, z0), (0, z1)]).buffer(3.6, 24)
    return g.difference(unary_union([Point(0, z0 + STUD * k).buffer(2.45, 24) for k in range(n + 1)]))


def _axle(x, z, th=0.0):
    """십자 축 단면(모서리가 둥글어 반지름 2.4 안)"""
    return rot(P.cross_hole(x, z, 4.8, 1.8), th, x, z).intersection(Point(x, z).buffer(2.4, 32))


def _ring(x, z, ro, ri=2.45):
    return Point(x, z).buffer(ro, 48).difference(Point(x, z).buffer(ri, 24))


def solids(c):
    """[(이름, 앞에서 본 평면 모양(x, z), y0, y1)] — 다묾 정도 c 의 자세"""
    phi, a_s, a_r = angles(c)
    out = [("뒤판", frame_xz(), 0.0, FR_T), ("11칸 빔", _beam_xz(-40.0, 40.0), -FR_T, 0.0)]
    for z in (-40.0, 40.0):
        out.append((f"빔 핀 z{z:.0f}", Point(0, z).buffer(2.4, 24), -FR_T, FR_T))
    out.append(("피니언 축", _axle(*SHAFT, phi), AX_Y[1], AX_Y[0]))
    out.append(("피벗 축", _axle(*PIV, 0.0), AX_Y[1], AX_Y[0]))
    out.append(("활 틀 판", at_piv(ring_plan(), a_r), *Y_RING))
    out.append(("오른쪽 턱 끝", at_piv(tipR(), a_r), Y_RING[0] - T, Y_RING[0]))
    out.append(("부채꼴 판", at_piv(sector_plan(), a_s), *Y_SEC))
    out.append(("왼쪽 턱 끝", at_piv(tipL(), a_s), Y_SEC[1], Y_SEC[1] + T))
    for k, y0, y1 in SHAFT_STACK:
        if k == "bush":
            out.append((f"피니언 축 부시 y{y0:.0f}", _ring(*SHAFT, 3.6), y0, y1))
        elif k == "gear28":
            out.append(("28이 기어", _ring(*SHAFT, 14.7), y0, y1))
        elif k.startswith("gear"):
            z = int(k[4:])
            out.append((f"{z}이 기어", gear_at(z, phi).difference(Point(*SHAFT).buffer(2.45, 24)), y0, y1))
    for k, y0, y1 in PIV_STACK:
        if k == "bush":
            out.append((f"피벗 축 부시 y{y0:.0f}", _ring(*PIV, 3.6), y0, y1))
    return out


def overlaps(poses=(0.0, 0.25, 0.5, 0.75, 1.0)):
    bad, worst, n = [], 0.0, 0
    for c in poses:
        sol = solids(c)
        n = len(sol)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, ga, a0, a1 = sol[i]
                b, gb, b0, b1 = sol[j]
                dy = min(a1, b1) - max(a0, b0)
                if dy <= 0.05:
                    continue
                v = ga.intersection(gb).area * dy
                worst = max(worst, v)
                if v > 0.05:
                    bad.append(f"{a}↔{b} {v:.2f} mm³ (다묾 {c:.2f})")
    return bad, worst, n


def check():
    bad_ov, worst, nsol = overlaps()
    st_ok = all(abs(S[i][1] - S[i + 1][2]) < 1e-9 for S in (SHAFT_STACK, PIV_STACK) for i in range(len(S) - 1)) and \
        all(abs(S[0][2] - S[-1][1] - 5 * STUD) < 1e-9 for S in (SHAFT_STACK, PIV_STACK))
    lows = [PIV[1] - R_BAND, SHAFT[1] - 14.7]
    for c in np.linspace(0, 1, 11):
        phi, a_s, a_r = angles(c)
        lows += [at_piv(sector_body(), a_s).bounds[1], at_piv(ring_body(), a_r).bounds[1]]
    low = min(lows) - FOOT_TOP
    rows3d = [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만(holes.py)
        ("뒤판·빔·핀·축·부시·기어·두 조각(턱 끝 덩어리 포함)끼리 겹치지 않음(5 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (뒤판은 앞뒤 구멍만 뚫어서 잼)"),
        ("두 5칸 축 차례가 축 길이 40 에 꼭 맞음", st_ok,
         "피니언 축: 부시 → 빔 5번 → 20이 → 12이 → 28이 / 피벗 축: 부시 → 빔 8번 → 활 틀 → 부채꼴 → 부시"),
        ("턱·손잡이가 바닥에 안 닿음", low > 3, f"가장 낮은 곳 ~ 발 빔 윗면(발은 장치 밑으로 지나감) {low:.1f} mm"),
    ]
    return rows3d + feet_rows(-4 * FR_T) + _check2d()


def _check2d():
    sec, rng = sector_body(), ring_body()
    tl, tr = tipL(), tipR()
    shaft_c = Point(*SHAFT).buffer(2.56, 32)
    cs = np.linspace(0, 1, 181)
    ov_s = ov_r = ov_body = ov_tip = 0.0
    g_s = g_r = 9e9
    tipgap = []
    for c in cs:
        phi, a_s, a_r = angles(c)
        S = at_piv(sec, a_s)
        R = at_piv(rng, a_r)
        g12, g20 = gear_at(ZS_P, phi), gear_at(ZB_P, phi)
        ov_s = max(ov_s, S.intersection(g12).area)
        ov_r = max(ov_r, R.intersection(g20).area)
        g_s, g_r = min(g_s, S.distance(g12)), min(g_r, R.distance(g20))
        ov_body = max(ov_body, S.intersection(shaft_c).area, R.intersection(shaft_c).area)
        TL, TR = at_piv(tl, a_s), at_piv(tr, a_r)
        ov_tip = max(ov_tip, R.intersection(TL).area, S.intersection(TR).area, TL.intersection(TR).area)
        tipgap.append(min(R.distance(TL), S.distance(TR)))
    # 헐거움: 다문 자세·벌린 자세·가운데에서 조각을 제자리에서 돌려 본 폭
    def play(body, gear, a, z, phi):
        free = [d for d in np.arange(-4, 4.001, 0.1) if at_piv(body, a + d).intersection(gear_at(z, phi)).area <= 1e-6]
        return max(free) - min(free) if free else -1
    pl = []
    for c in (0.0, 0.5, 1.0):
        phi, a_s, a_r = angles(c)
        pl.append((play(sec, None, a_s, ZS_P, phi), play(rng, None, a_r, ZB_P, phi)))
    open_gap = tipgap[0]
    phi0, s0, r0 = angles(0.0)
    tipL_open = at_piv(Point(_pol(34, 90 + GD)), s0)
    tipR_open = at_piv(Point(_pol(34, 90 - GD)), r0)
    opening = tipL_open.distance(tipR_open)
    w_s = Point(0, 0).buffer(HUB).exterior.distance(P.round_hole().exterior)
    thin_s = thin_area(sector_body().difference(_wedge(*SEC_TEETH).difference(Point(0, 0).buffer(ZSEC / 2 - 1.3 * M))))
    thin_r = thin_area(ring_body().difference(_ann(ZRING / 2 - 1.5, ZRING / 2 + 1.5, *RING_TEETH)))
    mech = (ZS_P / 2 * 0 + 1) * (1 / RS)   # 축 1 바퀴 → 부채꼴 1/3 바퀴: 턱 끝(반지름 34) 힘은 손잡이 힘 × (손잡이 반지름 / 34) × 3
    return [
        ("작은 피니언 ↔ 부채꼴 겹침 없음(벌림~다묾 181 자세)", ov_s < 1e-4, f"겹친 넓이 최대 {ov_s:.5f} mm², 가장 가까운 거리 {g_s:.2f} mm"),
        ("큰 피니언 ↔ 활 틀(이·다리) 겹침 없음", ov_r < 1e-4, f"겹친 넓이 최대 {ov_r:.5f} mm², 가장 가까운 거리 {g_r:.2f} mm"),
        ("늘 물려 있음(조각 헐거움: 벌림 / 가운데 / 다묾)", all(0 <= a < 4 and 0 <= b < 4 for a, b in pl),
         " / ".join(f"부채꼴 {a:.1f}°·활 틀 {b:.1f}°" for a, b in pl)),
        ("조각이 피니언 축을 피함", ov_body < 1e-6, f"겹침 {ov_body:.5f} mm²"),
        ("턱 끝 덩어리가 다른 조각과 부딪치지 않음", ov_tip < 1e-6, f"겹침 최대 {ov_tip:.5f} mm²"),
        ("다문 자세 턱 끝 틈 / 벌린 자세 턱 끝 사이", abs(tipgap[-1] - GAP) < 0.1 and opening > 15,
         f"{tipgap[-1]:.2f} mm / {opening:.1f} mm"),
        ("빠르기 비(부채꼴 반대로 1/3, 활 틀 같은 쪽 20/68)", abs(RS - 1 / 3) < 1e-9 and abs(RR - 20 / 68) < 1e-9,
         f"축 {PHI_MAX:.0f}° → 부채꼴 −{PHI_MAX * RS:.1f}°, 활 틀 +{PHI_MAX * RR:.2f}° (축 거리 {(ZSEC + ZS_P) / 2:.0f} = {(ZRING - ZB_P) / 2:.0f} mm)"),
        ("이가 쓰는 범위를 덮음", SEC_TEETH[0] <= -114 - 10 and SEC_TEETH[1] >= -90 + 10 and RING_TEETH[0] <= -90 - 10 and RING_TEETH[1] >= -90 + PHI_MAX * RR + 10,
         f"부채꼴 이 {SEC_TEETH[0]:.0f}~{SEC_TEETH[1]:.0f}° (물림 −114~−90°), 활 틀 이 {RING_TEETH[0]:.0f}~{RING_TEETH[1]:.0f}° (물림 −90~{-90 + PHI_MAX * RR:.1f}°)"),
        ("살 두께: 허브 / 부채꼴·활 틀(이 빼고)", w_s >= 2.0 and thin_s < 1.0 and thin_r < 1.0, f"{w_s:.2f} mm / {thin_s:.2f}·{thin_r:.2f} mm²"),
    ]


# ═════════════ 발(세운 틀이 넘어지지 않게) — 3D 겹침(solids.py)·길이 ═════════════
def feet_inserts():
    return [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def feet_rows(front):
    """front = 가장 앞 부품의 앞면 y"""
    import solids as SD
    fr = SD.frame(FRAME)
    sol = []
    for x in FOOT_X:
        sol.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FOOT_TOP - STUD - 1), (x, y, FOOT_TOP + 1), 2.45)
        sol.append((f"발 7칸 빔 x{x:.0f}", bm))
        if SPACER:
            sp = SD.box((x - 3.6, SP_Y[0] - 3.6, SP_Z[0]), (x + 3.6, SP_Y[1] + 3.6, SP_Z[1]))
            for k in range(3):
                y = SP_Y[0] + STUD * k
                sp = sp - SD.cylinder((x, y, SP_Z[0] - 1), (x, y, SP_Z[1] + 1), 2.45)
            sol.append((f"받침 3칸 빔 x{x:.0f}", sp))
    sol = [("뒤판", fr)] + sol
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}")
    pin_len = FOOT_PIN[1] - FOOT_PIN[0]
    need = (FRAME_BOT + STUD) - (FOOT_TOP - STUD)
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return [
        FRAME.check_row(feet_inserts(), "발 핀은 뒤판 아랫변의 위아래로 뚫린 옆 구멍에"),
        ("발: 뒤판·발 핀·발 빔끼리 겹치지 않음(입체)", not bad,
         "; ".join(bad) if bad else f"입체 {len(sol)}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (뒤판은 실제 방향 구멍만 뚫어서 잼)"),
        ("발 핀 길이 = 발 빔" + (" + 받침 빔" if SPACER else "") + " + 뒤판 아랫변", abs(pin_len - need) < 1e-9 and pin_len in (2 * STUD, 3 * STUD),
         f"{'3칸' if pin_len > 2 * STUD else '2칸'} 핀 {pin_len:.0f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음(앞 끝 ~ 가장 앞 부품)", f0 <= front + 4.0 and f1 >= FR_T + 4.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(뒤판 y 0 ~ {FR_T:.0f}, 가장 앞 부품 {front:.1f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
    ]
