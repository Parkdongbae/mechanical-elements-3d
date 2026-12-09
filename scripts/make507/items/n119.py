# 119 미끄럼 홈의 이중 랙 피니언 — 긴 고리(스타디움) 꼴 랙의 바깥 둘레 전체에 이가 나 있고,
# 같은 쪽으로만 도는 피니언이 랙의 위 변·끝 반원·아래 변·끝 반원을 차례로 물며 돈다.
# 피니언 축은 세로 홈(홈 막대) 안에서만 오르내리고, 랙은 뒤의 받침판(한 조각)이 핀 두 개에 걸려 좌우로만 움직인다.
# 설계표: docs/mm507-sheets/119.md (피니언 8이, 곧은 변 9이, 끝 반원 8이). 여기서는 피니언을 상자 12이 기어(모듈 1)로,
# 곧은 변 7이·끝 반원 6이(피치 반지름 6)로 줄였다. 랙 이는 피니언을 피치선 바깥으로 굴려 깎아 낸 모양(창성).
#
# 뒤판 구멍(Studio 부품 자료 39794 로 확인): 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이고,
#   아랫변·윗변 가운데(4번)는 위아래로 뚫린 옆 구멍이다. 그래서 세로 빔은 아랫변·윗변 5번(x 0)에 핀으로 단다
#   (뒤판 가운데는 x −8, 빔·장치는 뒤판 가운데에서 오른쪽으로 한 칸).
# 좌표(입체): x 오른쪽, y 뒤(앞 = −y), z 위. 세로 빔 구멍 z = −40 + 8(n − 1).
#   층(y): 뒤판 [0, 8] → 세로 빔 [−8, 0] → 받침판 [−16.4, −8] → 랙 층 [−24.2, −16.4](피니언 12이 기어 [−24.6, −16.6])
#          → 홈 막대 [−32.6, −24.8](다리는 [−24.8, −8]) → 20이 기어 손잡이 [−40.6, −32.6]
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 119
NAME = "미끄럼 홈의 이중 랙 피니언"

M = 1.0
ZP = 12
RP = ZP * M / 2                  # 피니언 피치 반지름 6
NS, NE = 7, 6                    # 곧은 변 하나의 이 수, 끝 반원 하나의 이 수
B = NE * M                       # 끝 반원 피치 반지름 6
L = NS * math.pi * M             # 곧은 변 길이 21.99
NR = 2 * NS + 2 * NE             # 랙 이 26개
PER = NR * math.pi * M           # 피치선 둘레
CLR = 0.15                       # 깎을 때 피니언을 이만큼 키움(틈)
YS = B + RP                      # 피니언 축이 오르내리는 폭(±12)
SX = L / 2 + YS                  # 랙 좌우 행정(±23.0)
PIN_Y = STUD                     # 받침판을 거는 핀(11칸 빔 5번·7번) y ±8
SLOT_W = 5.2
TC = 8.4                         # 받침판 두께(핀 끝 8 이 들어가게 조금 두껍게)
CX = SX + 0.5 + SLOT_W / 2 + 2.5   # 받침판 반길이 28.6
CY = PIN_Y + SLOT_W / 2 + 2.5      # 받침판 반높이 13.1
GW = P.PIN_D                     # 홈 폭 5.1(십자 축이 미끄러짐)
BW = GW + 2 * 2.5                # 홈 막대 폭 10.1
LEG_Y = 4 * STUD                 # 홈 막대 다리(11칸 빔 2번·10번) y ±32
LEG_H = P.PIN_D / 2 + 2.5        # 다리 반크기 5.05
BAR_L = LEG_Y + LEG_H            # 홈 막대 반길이 37.05
GAP_P = 0.2                      # 피니언(12이 기어) ↔ 받침판 앞면 틈
LEG_L = TC + STUD + 2 * GAP_P    # 홈 막대 다리 길이 16.8 = 받침판 8.4 + 12이 기어 두께 8 + 앞뒤 틈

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
Y_CAR = (-FR_T - TC, -FR_T)                  # 받침판
Y_RACK = (Y_CAR[0] - T, Y_CAR[0])            # 랙 층
Y_GEAR = (Y_CAR[0] - GAP_P - STUD, Y_CAR[0] - GAP_P)   # 피니언(12이 기어)
Y_BAR = (-FR_T - LEG_L - T, -FR_T - LEG_L)   # 홈 막대 판(다리는 그 뒤 ~ 빔 앞면)
Y_KNOB = (Y_BAR[0] - STUD, Y_BAR[0])         # 20이 기어 손잡이
AX3 = (Y_GEAR[1], Y_GEAR[1] - 3 * STUD)      # 3칸 축 뒤 끝(12이 기어 뒷면과 맞춤) ~ 앞 끝


# ── 피치선(랙 로컬, 가운데 원점, 반시계) ─────────────────────────
def path(s):
    """둘레 위치 s → (점, 바깥 법선, 접선 각)"""
    s = s % PER
    a = math.pi * B
    if s < L:                                   # 아랫변(왼 → 오)
        return (-L / 2 + s, -B), (0.0, -1.0), 0.0
    s -= L
    if s < a:                                   # 오른쪽 반원
        t = -math.pi / 2 + s / B
        return (L / 2 + B * math.cos(t), B * math.sin(t)), (math.cos(t), math.sin(t)), t + math.pi / 2
    s -= a
    if s < L:                                   # 윗변(오 → 왼)
        return (L / 2 - s, B), (0.0, 1.0), math.pi
    s -= L
    t = math.pi / 2 + s / B                     # 왼쪽 반원
    return (-L / 2 + B * math.cos(t), B * math.sin(t)), (math.cos(t), math.sin(t)), t + math.pi / 2


def unwrap_psi(s):
    k = math.floor(s / PER)
    return path(s)[2] + 2 * math.pi * k


def pose(s):
    """피니언 중심(랙 로컬)과 피니언 각(도) — 피치선 바깥을 미끄러짐 없이 구른다(바깥 구름: 자전 = s/r + 접선 각)"""
    (px, py), (nx, ny), _ = path(s)
    th = s / RP + unwrap_psi(s)
    return (px + nx * RP, py + ny * RP), math.degrees(th)


@lru_cache(None)
def _pin_g(buf=0.0):
    g = CM.pinion(ZP)
    return g.buffer(buf, 16) if buf else g


def pinion_at(s, buf=0.0):
    (cx, cy), th = pose(s)
    return mv(rot(_pin_g(buf), th, 0, 0), cx, cy)


@lru_cache(None)
def sweep():
    n = int(PER / 0.2)
    return unary_union([pinion_at(PER * i / n, CLR) for i in range(n)])


CORE = LineString([(-L / 2, 0), (L / 2, 0)])


@lru_cache(None)
def rack_body():
    """랙 층: 피치선에서 이끝(+1 모듈)까지 부푼 스타디움에서 피니언이 지나간 자리를 깎음"""
    return CORE.buffer(B + M, 128).difference(sweep()).buffer(0)


@lru_cache(None)
def carrier_plan():
    """받침판(랙 뒤 층): 핀 두 개에 걸리는 긴 구멍 두 개(랙 로컬 x ±SX)"""
    g = box(-CX, -CY, CX, CY).buffer(2.0, 16).buffer(-2.0, 16)
    slots = [LineString([(-SX - 0.5, y), (SX + 0.5, y)]).buffer(SLOT_W / 2, 24) for y in (PIN_Y, -PIN_Y)]
    return g.difference(unary_union(slots))


def rack_make():
    """받침판을 바닥에, 그 위에 랙 층(랙은 받침판 안에 들어가 처짐이 거의 없음)"""
    return CM.layers([(carrier_plan(), 0, TC), (rack_body(), TC - 0.01, TC + T)])


@lru_cache(None)
def bar_plan():
    """홈 막대(앞 층): 세로 홈 ±YS, 위아래 끝에 핀 구멍"""
    g = box(-BW / 2, -BAR_L, BW / 2, BAR_L).buffer(2.0, 16).buffer(-2.0, 16)
    slot = LineString([(0, -YS), (0, YS)]).buffer(GW / 2, 32)
    return g.difference(slot).difference(unary_union([P.round_hole(0, LEG_Y), P.round_hole(0, -LEG_Y)]))


@lru_cache(None)
def leg_plan():
    g = unary_union([box(-BW / 2, y - LEG_H, BW / 2, y + LEG_H) for y in (LEG_Y, -LEG_Y)])
    return g.difference(unary_union([P.round_hole(0, LEG_Y), P.round_hole(0, -LEG_Y)]))


def bar_make():
    """홈 막대를 바닥에, 다리 둘이 위로(받침판 + 12이 기어 두께 + 틈만큼)"""
    return CM.layers([(bar_plan(), 0, T), (leg_plan(), T - 0.01, T + LEG_L)])


PARTS = [
    dict(file="119-oblong-rack.stl", label="바깥 이 스타디움 랙 + 받침판", count=1, make=rack_make, probe=[(0, PIN_Y), (0, -PIN_Y)]),
    dict(file="119-slotted-bar.stl", label="홈 막대(다리 둘)", count=1, make=bar_make, probe=[(0, LEG_Y), (0, -LEG_Y), (0, 0)]),
]


def world(s):
    """피니언 축 x = 0 일 때: 랙 자리 X, 피니언 y, 피니언 각(랙은 돌지 않는다)"""
    (cx, cy), th = pose(s)
    return -cx, cy, th


GUIDE = dict(
    principle="피니언은 같은 쪽으로만 돌아요. 랙의 바깥 둘레 전체에 이가 있어서, 피니언이 위 변을 물면 랙이 오른쪽으로, 끝 반원을 돌아 아래 변을 물면 "
              "왼쪽으로 가요. 끝을 돌 때 피니언 축은 세로 홈을 따라 내려가거나 올라가요. 그래서 고른 회전이 랙의 곧은 왕복이 돼요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam11", 1, "세로 빔"), ("pin", 6, "빔 2개·받침판 2개·발 2개"), ("pin3", 2, "홈 막대 다리"),
          ("axle3", 1, "피니언 축"), ("gear12", 1, "피니언"), ("gear20", 1, "손잡이"), ("beam7", 2, "발(뒤판 밑에 앞뒤로)")],
    steps=[
        "7×11 틀(자홍)을 세로로 세워 뒤판으로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. "
        "11칸 빔(자홍)을 뒤판 앞에 세로로 대고, 빔 1번·11번 구멍을 뒤판 아랫변 5번·윗변 5번 구멍에 핀(검정)으로 달아요. 빔 구멍은 아래부터 1~11번이에요.",
        "뒤판 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 하고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 뒤판이 앞으로 넘어지지 않아요.",
        "핀(검정) 두 개를 빔 5번·7번 구멍에 앞에서 꽂아 반이 앞으로 나오게 하고, 랙의 받침판(뒤 층) 긴 구멍 둘을 걸어요. 랙 이가 앞을 봐요.",
        "3칸 축(노랑)에 12이 기어(검정, 피니언)를 끼워 축 뒤 끝과 맞추고, 피니언을 랙 위 변에 물린 채 축 앞을 홈 막대의 세로 홈에 넣어요.",
        "홈 막대 다리 두 개를 빔 2번·10번 구멍에 맞추고, 3칸 핀(파랑)을 뒤판 빈칸으로 손을 넣어 빔 뒤에서 꽂아 다리에 박아요. 축 앞 끝에 20이 기어(황갈색)를 손잡이로 끼워요.",
        "손잡이를 앞에서 볼 때 반시계로 고르게 돌려요. 피니언이 위에 있을 때와 아래에 있을 때 랙이 가는 쪽을 봐요.",
    ],
    ask=["피니언이 랙의 끝 반원을 돌 때 랙은 어떻게 움직이나요? 그때 피니언 축은 홈 안 어디에 있나요?",
         "홈이 없어서 피니언 축이 위아래로 못 움직이면 어떻게 될까요?"],
    note="랙 + 받침판은 받침판을 바닥에 두고 지지대 없이 뽑아요(랙 층이 받침판 위에 쌓임). 홈 막대는 막대를 바닥에, 다리 둘이 위로 서게 뽑아요. "
         "랙 이는 작아서(모듈 1) 0.2 mm 층으로 뽑으면 좋아요. 뒤판 아랫변·윗변 가운데(4번)는 위아래로 뚫린 옆 구멍이라 세로 빔은 5번 구멍에 달아요.",
    common=[],
    simplify=["세운 뒤판은 두께 8 mm 모서리로만 서면 넘어지므로, 뒤판 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요(394 와 같은 방법).",
              "피니언은 상자의 12이 기어예요. 그래서 랙은 곧은 변 이 7개씩, 끝 반원 이 6개씩(모두 26개)으로 책(9개·8개)보다 줄였어요.",
              "책에는 랙을 싣는 둥근 막대가 양쪽으로 나와 있고 안내가 그려져 있지 않아요. 여기서는 랙 뒤에 붙은 받침판의 긴 구멍 둘이 핀 두 개에 걸려 랙이 좌우로만 미끄러져요.",
              "랙 이는 피니언을 피치선 바깥으로 굴려 깎은 모양이에요(곧은 변과 반원이 이어지는 곳까지 맞물림이 맞아요).",
              "피니언이 아래 변을 물 때는 피니언 축이 홈의 아래 끝에 얹혀 떨어지지 않아요(홈 끝 = 물림 자리).",
              "책에는 손잡이가 없어요. 피니언 축 앞에 20이 기어 손잡이를 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, s, title):
    X, Yp, th = world(s)
    fr, bot, left, right, top = frame(7, 11, FX - 24, -40)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 뒤판 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
        if SPACER:
            f.lego(box(x - 3.6, FOOT_TOP, x + 3.6, FRAME_BOT), "beam3_yellow", 0.35, 0.9, dash="4 2")
    f.lego(fr, "frame7x11", 0.35, 0.9, dash="4 2")
    hole_numbers(f, bot, dy=-7.5)
    g, pts = beam(11, 0, -40, 90)
    f.lego(g, "beam11", 0.45, 0.9, dash="4 2")
    f.printed(mv(carrier_plan(), X, 0), 0.5, "hp2")
    f.pin(0, PIN_Y)
    f.pin(0, -PIN_Y)
    f.printed(mv(rack_body(), X, 0), 0.95)
    f.lego(mv(rot(CM.pinion(ZP).difference(P.cross_hole(0, 0, 4.8, 1.8)), th, 0, 0), 0, Yp), "gear12", 1.0, 0.8)
    f.printed(bar_plan(), 0.55, "hp2", 1.0, dash="3 2")
    f.axle(0, Yp, th, key="axle3")
    f.arc_arrow(0, Yp, 9, 200, 280)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy + f.s * 62, title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 560)
    f.text(20, 32, "119 바깥 이 스타디움 랙 + 받침판, 홈 막대 — 1개씩 뽑기", "h", "start", px=True)
    f.at(300, 220, 4.2)
    f.printed(carrier_plan(), 0.5, "hp2")
    f.printed(rack_body())
    f.polyline([path(PER * i / 400)[0] for i in range(400)], C["red"], 0.8, dash="3 3", close=True)
    f.dimension(-L / 2, -CY - 4, L / 2, -CY - 4, f"곧은 변 {L:.1f}", (0, 14))
    f.label(L / 2 + B * 0.75, B * 0.75, 26, 24, f"끝 반원(피치 반지름 {B:.0f})", "start")
    f.label(-SX + 4, PIN_Y, -30, 24, "받침판 긴 구멍(핀에 걸림)", "end")
    f.text(0, -CY - 13, f"랙: 이 {NR}개(모듈 1), 빨간 점선 = 피치선. 뒤 층 = 받침판 {2 * CX:.0f} × {2 * CY:.0f}", "s")
    f.at(720, 250, 4.0)
    f.printed(leg_plan(), 0.6, "hp2")
    f.printed(bar_plan())
    f.label(0, YS - 2, -12, 22, f"세로 홈(폭 {GW}, ±{YS:.0f})", "end")
    f.label(0, LEG_Y + 3, -12, 40, "다리 + 핀 구멍", "end")
    f.text(0, -BAR_L - 8, f"홈 막대 {BW:.1f} × {2 * BAR_L:.0f}", "s")
    notes(f, 470, [
        f"랙 층(앞)의 이는 12이 기어를 피치선 바깥으로 굴려 깎은 모양이에요. 받침판(뒤, 두께 {TC})의 긴 구멍이 핀에 걸려 랙이 좌우 ±{SX:.1f} mm 를 움직여요.",
        f"홈 막대의 다리는 받침판 + 12이 기어 두께 + 틈({LEG_L:.1f} mm)만큼 뒤로 나와 빔에 핀으로 박혀요. 홈 끝 = 피니언이 위·아래 변을 물 때의 축 자리.",
        "뽑기: 랙은 받침판을 바닥에, 홈 막대는 막대를 바닥에(다리가 위로). 지지대 없음.",
    ])
    out.append(f.save("119-parts.svg", "119 미끄럼 홈의 이중 랙 피니언 부품 그림"))

    f = Fig(860, 760)
    f.text(20, 32, "119 조립 — 앞에서 본 모습(뒤판·세로 빔·받침판은 흐리게, 홈 막대는 점선)", "h", "start", px=True)
    f.at(215, 250, 2.6)
    _scene(f, L + math.pi * B + L / 2, "위 변을 묾: 랙이 오른쪽으로")
    hole_numbers(f, beam(11, 0, -40, 90)[1], dx=-7.5, dy=-1.2, every=1)
    f.label(0, LEG_Y, -40, 52, "다리: 빔 2번·10번(3칸 핀)", "middle")
    f.label(0, PIN_Y, 38, 30, "받침판 핀: 빔 5번·7번", "start")
    f.at(645, 250, 2.6)
    _scene(f, L / 2, "아래 변을 묾: 랙이 왼쪽으로")
    y = notes(f, 470, [
        "층(뒤 → 앞): 7×11 뒤판 → 11칸 세로 빔(1번·11번을 뒤판 아랫변·윗변 5번에 핀) → 랙 받침판 → 랙 층·12이 기어(피니언) → 홈 막대 → 20이 기어 손잡이.",
        "피니언은 앞에서 볼 때 반시계로. 피니언이 랙을 한 바퀴 돌 때(피니언 3.17바퀴) 랙이 한 번 왕복해요(행정 46 mm).",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "랙 + 받침판", "1개", carrier_plan()), ("print", "홈 막대", "1개", bar_plan())])
    out.append(f.save("119-assembly.svg", "119 미끄럼 홈의 이중 랙 피니언 조립 그림"))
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


def solids(s):
    """[(이름, 앞에서 본 평면 모양(x, z), y0, y1)] — 둘레 위치 s 의 자세"""
    X, Yp, th = world(s)
    out = [("뒤판", frame_xz(), 0.0, FR_T), ("11칸 빔", _beam_xz(-40.0, 40.0), -FR_T, 0.0)]
    for z in (-40.0, 40.0):
        out.append((f"빔 핀 z{z:.0f}", Point(0, z).buffer(2.4, 24), -FR_T, FR_T))
    for z in (-PIN_Y, PIN_Y):
        out.append((f"받침판 핀 z{z:.0f}", Point(0, z).buffer(2.4, 24), -2 * FR_T, 0.0))
    for z in (-LEG_Y, LEG_Y):
        out.append((f"3칸 핀 z{z:.0f}", Point(0, z).buffer(2.4, 24), -3 * FR_T, 0.0))
    out.append(("받침판", mv(carrier_plan(), X, 0), *Y_CAR))
    out.append(("랙 층", mv(rack_body(), X, 0), *Y_RACK))
    out.append(("홈 막대", bar_plan(), *Y_BAR))
    out.append(("홈 막대 다리", leg_plan(), Y_BAR[1], -FR_T))
    out.append(("3칸 축", _axle(0, Yp, th), AX3[1], AX3[0]))
    out.append(("12이 기어(피니언)", mv(rot(CM.pinion(ZP), th, 0, 0), 0, Yp).difference(Point(0, Yp).buffer(2.45, 24)), *Y_GEAR))
    out.append(("20이 기어", _ring(0, Yp, 10.8), *Y_KNOB))
    return out


def overlaps(n=8):
    bad, worst, cnt = [], 0.0, 0
    for k in range(n):
        s = PER * (k + 0.37) / n
        sol = solids(s)
        cnt = len(sol)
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
                    bad.append(f"{a}↔{b} {v:.2f} mm³ (자세 {k})")
    return bad, worst, cnt


def check():
    bad_ov, worst, nsol = overlaps()
    ax_ok = abs((AX3[0] - AX3[1]) - 3 * STUD) < 1e-9 and AX3[1] <= Y_KNOB[0] + 0.5 and Y_KNOB[1] - Y_KNOB[0] - (AX3[1] - Y_KNOB[0]) >= 7.0
    pin3_in = 3 * STUD - FR_T                    # 3칸 핀이 다리에 들어간 길이
    low = -BAR_L - FOOT_TOP
    rows3d = [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만(holes.py)
        ("뒤판·빔·핀·축·기어·받침판·랙·홈 막대끼리 겹치지 않음(8 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (뒤판은 앞뒤 구멍만 뚫어서 잼)"),
        ("3칸 축 길이: 12이 기어 + 홈 막대 + 20이 기어", ax_ok,
         f"축 y {AX3[0]:.1f} ~ {AX3[1]:.1f}, 12이 기어 ↔ 받침판 틈 {GAP_P} mm, 20이 기어에 {Y_KNOB[1] - AX3[1]:.1f} mm 꽂힘"),
        ("핀 길이: 받침판 핀 16 = 빔 8 + 받침판 8(받침판 두께 8.4), 3칸 핀 24 = 빔 8 + 다리 16", TC >= FR_T and pin3_in <= LEG_L,
         f"3칸 핀이 다리에 {pin3_in:.0f} mm 들어감(다리 {LEG_L:.1f} mm)"),
        ("홈 막대·손잡이가 바닥에 안 닿음", low > 3, f"홈 막대 아래 끝 ~ 발 빔 윗면(발은 장치 밑으로 지나감) {low:.1f} mm"),
    ]
    return rows3d + feet_rows(Y_KNOB[0]) + _check2d()


def _check2d():
    rk = rack_body()
    n = 1100
    ov, gmin = 0.0, 9e9
    for i in range(n):
        s = PER * (i + 0.37) / n
        pg = pinion_at(s)
        ov = max(ov, pg.intersection(rk).area)
        gmin = min(gmin, pg.distance(rk))
    # 피니언을 제자리에서 돌려 본 헐거움(작으면 늘 물려 있음) — 특히 곧은 변 → 반원으로 넘어가는 곳
    loose = []
    for i in range(0, 80):
        s = PER * (i + 0.5) / 80
        (cx, cy), th = pose(s)
        free = [d for d in np.arange(-8, 8.01, 0.25) if mv(rot(_pin_g(), th + d, 0, 0), cx, cy).intersection(rk).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    joints = []
    for sj in (L, L + math.pi * B, 2 * L + math.pi * B, PER):
        for ds in (-1.5, -0.5, 0.5, 1.5):
            (cx, cy), th = pose(sj + ds)
            free = [d for d in np.arange(-8, 8.01, 0.25) if mv(rot(_pin_g(), th + d, 0, 0), cx, cy).intersection(rk).area <= 1e-6]
            joints.append(max(free) - min(free) if free else -1)
    teeth = len(polys(rk.difference(CORE.buffer(B + 0.2, 128))))
    Xs = [world(PER * i / 800)[0] for i in range(800)]
    Ys = [world(PER * i / 800)[1] for i in range(800)]
    Th = [math.radians(world(PER * i / 800)[2]) for i in range(800)]
    vs = [abs(Xs[i + 1] - Xs[i]) / abs(Th[i + 1] - Th[i]) for i in range(799)]
    jump = max(abs(vs[i + 1] - vs[i]) for i in range(798))
    turns = (pose(PER - 1e-9)[1] - pose(0)[1]) / 360
    pin_room = (SX + 0.5) - max(abs(v) for v in Xs)
    leg_gap = (LEG_Y - LEG_H) - (YS + RP + M)
    tip = CM.pinion(ZP).buffer(0)
    w_c = min_wall(carrier_plan())
    w_b = min_wall(bar_plan())
    thin_r = thin_area(rk.intersection(CORE.buffer(B - 1.5, 128)))
    return [
        ("한 바퀴(1100 자세) 피니언 ↔ 랙 겹침 없음", ov < 1e-4, f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gmin:.2f} mm"),
        ("늘 물려 있음(헐거움)", min(loose) >= 0 and max(loose) < 8, f"피니언 헐거움 {min(loose):.1f}~{max(loose):.1f}°"),
        ("끝 반원으로 넘어가는 곳 걸림 없음", min(joints) >= 0 and max(joints) < 8, f"이음 네 곳 ±1.5 mm 에서 헐거움 {min(joints):.1f}~{max(joints):.1f}° (0 보다 크면 안 걸림)"),
        ("랙 이 수", teeth == NR, f"{teeth}개 (둘레 {PER:.1f} = {NR} × π)"),
        ("랙 좌우 행정 / 피니언 오르내림", abs(max(Xs) - SX) < 0.05 and abs(max(Ys) - YS) < 0.05,
         f"랙 x ±{max(Xs):.2f} mm(왕복 {max(Xs) - min(Xs):.1f}), 피니언 y ±{max(Ys):.2f} mm = 홈 끝"),
        ("랙 빠르기 / 피니언 각속도(곧은 변 = 피치 반지름 6, 끝에서 줄어 0, 끊김 없음)", abs(max(vs) - RP) < 0.02 and jump < 0.3,
         f"{min(vs):.2f}~{max(vs):.2f} mm/rad, 이웃 자세 사이 바뀜 최대 {jump:.3f}"),
        ("한 번 왕복에 피니언 바퀴 수", abs(turns - (NR + ZP) / ZP) < 0.01, f"{turns:.3f} 바퀴 = ({NR} + {ZP}) / {ZP}"),
        ("받침판 핀이 긴 구멍 안", pin_room >= 0.4, f"남는 길이 {pin_room:.2f} mm"),
        ("홈 막대 다리 ~ 피니언 이끝", leg_gap >= 0.8, f"{leg_gap:.2f} mm"),
        ("살 두께: 받침판 / 홈 막대 구멍 둘레", w_c >= 2.0 and w_b >= 2.0, f"{w_c:.2f} / {w_b:.2f} mm"),
        ("살 두께: 랙 속(이 빼고)", thin_r < 0.5, f"2 mm 보다 얇은 곳 {thin_r:.2f} mm²"),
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
