# 139 내부 랙 틀과 피니언 — 긴 고리(스타디움) 꼴 랙의 안둘레 전체에 이가 나 있고, 고정 축의 피니언이 그 안에서 돈다.
# 랙은 틀에 실려 위아래로 미끄러질 수 있고(피니언이 윗변·아랫변 어느 쪽과도 물리게), 틀은 좌우로만 움직인다.
# 피니언이 계속 같은 쪽으로 돌면 틀이 좌우로 왕복한다.
# 설계표: docs/mm507-sheets/139.md (b 0.42, 피니언 0.192, 랙 이 41개, 둘레 = 이 수 × π × 모듈)
# 여기서는 피니언을 상자 12이 기어(모듈 1, 피치 반지름 6)로, 랙 이는 피니언을 굴려 깎아 낸 모양(창성)으로 만든다.
#
# 뒤판 구멍(Studio 부품 자료 39794 로 확인): 긴 변이 아래로 가게 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이고,
#   아랫변·윗변(11구멍 변) 가운데(6번)는 위아래로 뚫린 옆 구멍이다. 그래서 세로 7칸 빔은 아랫변·윗변 7번(x 0)에 핀으로 단다
#   (뒤판 가운데는 x −8, 빔·장치는 뒤판 가운데에서 오른쪽으로 한 칸).
# 좌표(입체): x 오른쪽, y 뒤(앞 = −y), z 위. 세로 빔 구멍 z = −24 + 8(n − 1), 피니언 축 = 빔 4번 (0, ·, 0).
#   층(y): 뒤판 [0, 8] → 세로 빔 [−8, 0] → 직사각형 틀 [−15.8, −8] → 랙·피니언 [−24, −16] → 손잡이·랙 핀 부시 [−32, −24]
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 139
NAME = "내부 랙 틀과 피니언"

M = 1.0
ZP = 12
RP = ZP * M / 2                  # 피니언 피치 반지름 6
DY = 8.0                         # 랙이 틀 안에서 위아래로 미끄러지는 폭(±)
B = RP + DY                      # 끝 반원 피치 반지름 14
NR = 44                          # 랙 이 수
L = (NR * math.pi * M - 2 * math.pi * B) / 2   # 곧은 변 길이 25.13
PER = NR * math.pi * M           # 피치선 둘레
CLR = 0.15                       # 깎을 때 피니언을 이만큼 키움(틈)
RIM = 3.0
R_OUT = B + 1.25 * M + RIM       # 랙 바깥(가운데 선분에서) 18.25
XT = 5 * STUD                    # 랙 귀 긴 구멍 / 틀 핀 구멍 x 40
SLOT_W = 5.2
SX = L / 2 + DY                  # 틀 좌우 행정(±) 20.57
GY = STUD                        # 틀 안내 긴 구멍 y(±8)
AX_SLOT_W = 5.6
TAB_H = DY + SLOT_W / 2 + 0.5 + 2.5
FR_X = XT + SLOT_W / 2 + 2.5
FR_Y = GY + SLOT_W / 2 + 2.5

FR_T = 8.0                       # 뒤판·빔 두께
FX = -8.0                        # 뒤판 가운데 x (세로 빔 = 뒤판 아랫변·윗변 7번 = x 0)
FRAME = H.Frame("frame7x11", at=(FX - 40.0, FR_T / 2, -24.0), i="+z", j="+x")   # 긴 변이 아래로 가게 세운 7×11 틀(구멍 축 = y)
FRAME_BOT = -28.0                # 뒤판 아랫면
# ── 발: 세운 틀이 두께 8 mm 모서리로만 서면 넘어지므로(394 와 같은 방법) 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고
#    7칸 빔 두 개를 앞뒤로 눕혀 끼운다. 핀 = 발 빔의 앞에서 6번째 구멍 → 앞으로 다섯 칸, 뒤로 한 칸 나온다.
#    랙이 가장 내려가면 뒤판 아랫면 위 1.75 mm 까지 오고 발 빔은 랙 밑을 지나므로, 3칸 핀으로 뒤판 밑에 3칸 빔(받침, 뒤판 밑에만)을
#    한 층 끼우고 그 밑에 발 빔을 단다 — 랙 ~ 발 빔 틈이 한 칸(8 mm) 늘어난다.
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2                                  # 핀 자리 y 4(뒤판 두께 가운데)
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)      # 7칸 빔 끝 구멍 y −36 ~ 12
SPACER = True
SP_Y = (FOOT_YC - STUD, FOOT_YC + STUD)            # 받침 3칸 빔 끝 구멍 y −4 ~ 12(뒤판 밑에만, 랙보다 뒤)
SP_Z = (FRAME_BOT - STUD, FRAME_BOT)               # 받침 3칸 빔 −36 ~ −28
FOOT_TOP = SP_Z[0]                                  # 발 빔 윗면 −36
FOOT_Z = FOOT_TOP - 4.0                             # 발 빔 가운데 −40
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)      # 발 3칸 핀: 발 빔 8 + 받침 빔 8 + 뒤판 아랫변 8
FLOOR = FOOT_TOP - STUD                             # 바닥(발 빔 아랫면) −44
Y_FR = (-FR_T - T, -FR_T)        # 직사각형 틀(출력)
Y_RACK = (-2 * FR_T - T, -2 * FR_T)   # 랙(출력)
AX5 = (FR_T, FR_T - 5 * STUD)    # 5칸 축 뒤 끝 y 8 ~ 앞 끝 −32
ASTACK = [("bush", 0.0, FR_T), ("beam7", -FR_T, 0.0), ("frame", -2 * FR_T, -FR_T), ("gear12", -3 * FR_T, -2 * FR_T),
          ("gear12", -4 * FR_T, -3 * FR_T)]


# ── 피치선(랙 로컬, 가운데 원점, 반시계) ─────────────────────────
def path(s):
    """둘레 위치 s → (점, 바깥 법선, 접선 각)"""
    s = s % PER
    a = math.pi * B
    if s < L:                                   # 아랫변
        return (-L / 2 + s, -B), (0.0, -1.0), 0.0
    s -= L
    if s < a:                                   # 오른쪽 반원
        t = -math.pi / 2 + s / B
        return (L / 2 + B * math.cos(t), B * math.sin(t)), (math.cos(t), math.sin(t)), t + math.pi / 2
    s -= a
    if s < L:                                   # 윗변
        return (L / 2 - s, B), (0.0, 1.0), math.pi
    s -= L
    t = math.pi / 2 + s / B                     # 왼쪽 반원
    return (-L / 2 + B * math.cos(t), B * math.sin(t)), (math.cos(t), math.sin(t)), t + math.pi / 2


def unwrap_psi(s):
    """접선 각을 둘레를 돌며 이어지게(한 바퀴 2π)"""
    k = math.floor(s / PER)
    return path(s)[2] + 2 * math.pi * k


def pose(s):
    """피니언 중심(랙 로컬)과 피니언 각(도) — 피치선을 미끄러짐 없이 구른다"""
    (px, py), (nx, ny), _ = path(s)
    th = -s / RP + unwrap_psi(s)
    return (px - nx * RP, py - ny * RP), math.degrees(th)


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


@lru_cache(None)
def rack_body():
    core = LineString([(-L / 2, 0), (L / 2, 0)])
    ring = core.buffer(R_OUT, 128).difference(core.buffer(B - M, 128))
    tabs = unary_union([box(L / 2 + B, -TAB_H, XT + SLOT_W / 2 + 2.5, TAB_H), box(-XT - SLOT_W / 2 - 2.5, -TAB_H, -L / 2 - B, TAB_H)])
    tabs = tabs.buffer(1.5, 16).buffer(-1.5, 16)
    slots = unary_union([LineString([(x, -DY - 0.5), (x, DY + 0.5)]).buffer(SLOT_W / 2, 24) for x in (XT, -XT)])
    return ring.union(tabs).difference(slots).difference(sweep()).buffer(0)


def frame_plan():
    """틀(랙을 싣고 좌우로 움직임): 가운데 축 긴 구멍, 안내 긴 구멍 둘, 랙 핀 구멍 둘"""
    g = box(-FR_X, -FR_Y, FR_X, FR_Y).buffer(2.0, 16).buffer(-2.0, 16)
    cut = [LineString([(-SX, 0), (SX, 0)]).buffer(AX_SLOT_W / 2, 24)]
    cut += [LineString([(-SX - 0.5, y), (SX + 0.5, y)]).buffer(SLOT_W / 2, 24) for y in (GY, -GY)]
    cut += [P.round_hole(XT, 0), P.round_hole(-XT, 0)]
    return g.difference(unary_union(cut))


PARTS = [
    dict(file="139-internal-rack.stl", label="안쪽 이 스타디움 랙", count=1, make=lambda: CM.layers([(rack_body(), 0, T)]), probe=[]),
    dict(file="139-sliding-frame.stl", label="직사각형 틀(좌우로 움직임)", count=1, make=lambda: CM.layers([(frame_plan(), 0, T)]),
         probe=[(XT, 0), (-XT, 0), (0, 0), (0, GY), (0, -GY)]),
]


def world(s):
    """피니언 축이 원점일 때 랙(=틀) 자리 X, 랙 Y, 피니언 각"""
    (cx, cy), th = pose(s)
    return -cx, -cy, th


GUIDE = dict(
    principle="피니언은 고정된 축에서 같은 쪽으로만 돌아요. 랙의 안둘레 전체에 이가 있어서, 피니언이 아랫변과 물리면 틀이 한쪽으로, 끝 반원을 돌아 "
              "윗변과 물리면 반대쪽으로 가요. 그때 랙은 틀 안에서 위아래로 미끄러져 피니언이 반대쪽 변에 닿게 해요. 그래서 고른 회전이 틀의 좌우 왕복이 돼요.",
    lego=[("frame7x11", 1, "뒤판(가로로 세움)"), ("beam7", 3, "세로 축 받침 1·발 2"), ("pin", 2), ("pin3", 2, "발"), ("beam3_yellow", 2, "발 받침"), ("pin3_bush", 4, "틀·랙 거는 핀"), ("axle5", 1, "피니언 축"),
          ("bush", 1), ("gear12", 2, "피니언 1 · 손잡이 1")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번만 앞뒤로 뚫려 있어요. "
        "7칸 빔(하늘색)을 세로로 대고 1번·7번 구멍을 틀 아랫변 7번·윗변 7번 구멍에 핀(검정)으로 달아요. 빔 구멍은 아래부터 1~7번이에요.",
        "뒤판 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 3칸 핀(파랑)을 아래에서 꽂아 두 칸이 밑으로 나오게 해요. 3칸 빔(노랑) 두 개를 앞뒤로 눕혀 가운데 구멍을 핀에 끼워 받침으로 대고, 그 밑에 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 핀 끝에 끼워 발로 써요. 받침 한 칸만큼 발이 내려가 랙이 가장 내려가도 발에 닿지 않아요.",
        "부시 달린 3칸 핀(연회색) 두 개를 뒤판 빈칸으로 손을 넣어 7칸 빔 3번·5번 구멍에 뒤에서 꽂아(부시가 뒤) 앞으로 나오게 하고, 직사각형 틀의 위·아래 긴 구멍을 걸어요.",
        "5칸 축(연회색)을 뒤에서 부시 → 7칸 빔 4번 → 틀 가운데 긴 구멍 → 12이 기어(피니언) 순으로 꽂아요.",
        "랙을 피니언에 끼우면서 랙 양 끝 긴 구멍을 틀의 둥근 구멍에 맞추고, 부시 달린 3칸 핀을 앞에서 꽂아(부시가 앞) 랙을 틀에 걸어요. 축 앞에 12이 기어 손잡이를 끼워요.",
        "손잡이를 시계로 고르게 돌리며 틀이 좌우로, 랙이 틀 안에서 위아래로 움직이는 것을 봐요.",
    ],
    ask=["피니언이 랙의 끝 반원을 지날 때 틀은 어떻게 움직이나요? 왜 그 동안은 피니언이 곧은 변에서보다 천천히 나아갈까요?",
         "랙이 틀 안에서 위아래로 움직이지 못하게 막으면 어떻게 될까요?"],
    note="랙과 틀 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요. 랙의 이는 작아서(모듈 1) 0.2 mm 층으로 뽑으면 좋아요. "
         "뒤판 아랫변·윗변 가운데(6번)는 위아래로 뚫린 옆 구멍이라 세로 빔은 7번 구멍에 달아요.",
    common=[],
    simplify=["세운 뒤판은 두께 8 mm 모서리로만 서면 넘어지므로, 뒤판 밑에 3칸 빔 받침과 7칸 빔 발을 앞뒤로 눕혀 달았어요(394 와 같은 방법, 받침은 랙 밑 틈을 넉넉히 하려고).",
              "책에는 틀 밑의 바퀴 두 개와 위쪽의 크랭크·막대(랙을 매다는 것)가 있어요. 여기서는 틀이 긴 구멍으로 핀 위를 미끄러져 좌우로만 움직이고, "
              "랙은 양 끝 긴 구멍으로 틀의 핀에 걸려 위아래로만 미끄러져요. 하는 일(틀은 좌우, 랙은 틀 안에서 위아래)은 같아요.",
              "피니언은 상자의 12이 기어예요. 그래서 랙 이 수는 책의 41개 대신 44개이고, 끝 반원도 그에 맞췄어요.",
              "랙의 이는 피니언을 피치선을 따라 굴려 깎은 모양이에요(곧은 변과 반원이 이어지는 곳까지 맞물림이 맞아요).",
              "책에는 손잡이가 없어요. 피니언 축 앞에 12이 기어 손잡이를 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, s, title):
    X, Y, th = world(s)
    fr, bot, left, right, top = frame(11, 7, FX - 40, -24)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 뒤판 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
        if SPACER:
            f.lego(box(x - 3.6, FOOT_TOP, x + 3.6, FRAME_BOT), "beam3_yellow", 0.35, 0.9, dash="4 2")
    f.lego(fr, "frame7x11", 0.4, 0.9, dash="4 2")
    hole_numbers(f, bot, dy=-7.5)
    g, pts = beam(7, 0, -24, 90)
    f.lego(g, "beam7", 0.45, 0.9, dash="4 2")
    f.printed(mv(frame_plan(), X, 0), 0.55, "hp2")
    f.pin(0, GY, "pin3_bush")
    f.pin(0, -GY, "pin3_bush")
    f.printed(mv(rack_body(), X, Y), 0.95)
    f.lego(rot(CM.pinion(ZP).difference(P.cross_hole(0, 0, 4.8, 1.8)), th, 0, 0), "gear12", 1.0, 0.8)
    f.axle(0, 0, th, key="axle5")
    for x in (XT, -XT):
        f.lego(Point(X + x, 0).buffer(3.6, 32), "pin3_bush", 1.0, 0.8)
    f.arc_arrow(0, 0, 9, 120, 40)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy + f.s * 50, title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 520)
    f.text(20, 32, "139 안쪽 이 스타디움 랙 + 직사각형 틀 — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(230, 170, 4.0)
    f.printed(rack_body())
    f.polyline([path(PER * i / 400)[0] for i in range(400)], C["red"], 0.8, dash="3 3", close=True)
    f.dimension(-L / 2, -R_OUT - 4, L / 2, -R_OUT - 4, f"곧은 변 {L:.1f}", (0, 14))
    f.label(L / 2 + B * 0.7, B * 0.7, 18, 31, f"끝 반원(피치 반지름 {B:.0f})", "start")
    f.label(XT, -DY, XT + 4, -26, "긴 구멍(랙이 위아래 ±8)", "start")
    f.text(-20, R_OUT + 8, f"랙: 이 {NR}개(모듈 1), 빨간 점선 = 피치선", "s")
    f.at(230, 380, 3.0)
    f.printed(frame_plan())
    f.label(SX, 0, 30, -22, "축 긴 구멍(틀이 좌우 ±20.6)", "start")
    f.label(XT, 0, XT + 4, 22, "랙 핀 구멍", "start")
    f.label(-SX, GY, -62, 24, "안내 긴 구멍(핀에 걸림)", "start")
    f.text(0, -FR_Y - 9, f"직사각형 틀 {2 * FR_X:.0f} × {2 * FR_Y:.0f}", "s")
    f.at(690, 200, 7.0)
    f.printed(rack_body().intersection(box(-4, -R_OUT - 1, 16, -B + 6)))
    f.lego(mv(rot(CM.pinion(ZP), pose(L / 2 + 3)[1], 0, 0), *pose(L / 2 + 3)[0]).intersection(box(-4, -R_OUT - 1, 16, -B + 6)), "gear12", 0.85, 0.8)
    f.text(6, -B + 9, "가까이: 아랫변 끝에서 반원으로", "s")
    f.text(6, -B + 7.2, "넘어가는 곳의 이(피니언으로 깎은 모양)", "s")
    out.append(f.save("139-parts.svg", "139 내부 랙 틀과 피니언 부품 그림"))

    f = Fig(860, 740)
    f.text(20, 32, "139 조립 — 앞에서 본 모습(뒤판·세로 빔·틀은 흐리게)", "h", "start", px=True)
    f.at(210, 200, 2.6)
    _scene(f, L / 2, "아랫변과 물림: 틀이 왼쪽으로")
    f.label(0, 0, -30, 44, "피니언 축: 7칸 빔 4번", "middle")
    f.label(0, GY, 30, 44, "핀: 빔 3번·5번", "middle")
    f.at(640, 200, 2.6)
    _scene(f, L + math.pi * B + L / 2, "윗변과 물림: 틀이 오른쪽으로")
    y = notes(f, 355, [
        "층(뒤 → 앞): 7×11 틀 → 세로 7칸 빔(아랫변·윗변 7번에 핀) → 직사각형 틀 → 랙 · 12이 기어(피니언) → 12이 기어 손잡이, 랙 핀의 부시.",
        "뒤판 아랫변·윗변은 홀수 번만 앞뒤로 뚫려 있어요. 가운데 6번은 위아래로 뚫린 옆 구멍이라 빔이 한 칸 오른쪽(7번)에 있어요.",
        "부시 달린 3칸 핀: 빔 3번·5번(뒤에서, 틀을 거는 핀), 랙 양 끝(앞에서, 틀의 둥근 구멍에 꽂혀 랙을 거는 핀).",
        "피니언은 앞에서 볼 때 시계로. 피니언이 랙 안둘레를 한 바퀴 돌 때(피니언 2.67바퀴) 틀이 한 번 왕복해요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "안쪽 이 랙", "1개", rack_body()), ("print", "직사각형 틀", "1개", frame_plan())])
    out.append(f.save("139-assembly.svg", "139 내부 랙 틀과 피니언 조립 그림"))
    return out


# ═════════════ 입체 어림(앞에서 본 평면 모양 × y 두께) — 뒤판 구멍 방향·겹침 검사 ═════════════
def inserts():
    """뒤판 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("빔 1번 핀", ("아랫변", 7), "y"), ("빔 7번 핀", ("윗변", 7), "y")]


def frame_xz():
    """긴 변이 아래로 가게 세운 7×11 뒤판을 앞에서 본 모양 — 앞뒤(y)로 뚫린 구멍만 뚫음(옆 구멍 자리는 막힌 살)"""
    g = box(FX - 44, -28, FX + 44, 28).difference(box(FX - 36, -20, FX + 36, 20))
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
    X, Y, th = world(s)
    out = [("뒤판", frame_xz(), 0.0, FR_T), ("7칸 빔", _beam_xz(-24.0, 24.0), -FR_T, 0.0)]
    for z in (-24.0, 24.0):
        out.append((f"빔 핀 z{z:.0f}", Point(0, z).buffer(2.4, 24), -FR_T, FR_T))
    for z in (-GY, GY):
        out.append((f"틀 거는 핀 z{z:.0f}", Point(0, z).buffer(2.4, 24), -2 * FR_T, 0.0))
        out.append((f"틀 거는 핀 부시 z{z:.0f}", _ring(0, z, 3.6), 0.0, FR_T))
    out.append(("직사각형 틀", mv(frame_plan(), X, 0), *Y_FR))
    out.append(("랙", mv(rack_body(), X, Y), *Y_RACK))
    for x in (XT, -XT):
        out.append((f"랙 핀 x{x:.0f}", Point(X + x, 0).buffer(2.4, 24), -3 * FR_T, -FR_T))
        out.append((f"랙 핀 부시 x{x:.0f}", _ring(X + x, 0, 3.6), -4 * FR_T, -3 * FR_T))
    out.append(("5칸 축", _axle(0, 0, th), AX5[1], AX5[0]))
    for k, y0, y1 in ASTACK:
        if k == "bush":
            out.append(("축 부시", _ring(0, 0, 3.6), y0, y1))
    out.append(("12이 기어(피니언)", rot(CM.pinion(ZP), th, 0, 0).difference(Point(0, 0).buffer(2.45, 24)), *ASTACK[3][1:]))
    out.append(("12이 기어(손잡이)", _ring(0, 0, 6.8), *ASTACK[4][1:]))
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
    seq_ok = all(abs(ASTACK[i][1] - ASTACK[i + 1][2]) < 1e-9 for i in range(len(ASTACK) - 1)) and \
        abs(ASTACK[0][2] - ASTACK[-1][1] - 5 * STUD) < 1e-9
    low = min(-DY - R_OUT, -FR_Y) - FOOT_TOP
    rows3d = [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만(holes.py)
        ("뒤판·빔·핀·축·기어·직사각형 틀·랙끼리 겹치지 않음(8 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (뒤판은 앞뒤 구멍만 뚫어서 잼)"),
        ("5칸 축 차례(부시 → 빔 4번 → 틀 긴 구멍 → 피니언 → 손잡이)가 축 길이 40 에 꼭 맞음", seq_ok, f"축 y {AX5[0]:.0f} ~ {AX5[1]:.0f}"),
        ("부시 달린 3칸 핀: 부시 8 + 핀 16(빔 8 + 틀 7.8 / 랙 7.8 + 틀 7.8)", T <= FR_T, "틀 거는 핀은 부시가 뒤판 빈칸 안, 랙 핀은 부시가 앞"),
        ("랙이 가장 내려가도 발 빔·바닥에 넉넉히 안 닿음(발 빔은 랙 밑을 지나감)", low >= 8.0,
         f"랙 아래 끝 ~ 발 빔 윗면 {low:.2f} mm, 바닥까지 {low + STUD:.2f} mm (받침 빔이 없으면 {low - STUD:.2f} mm)"),
        ("받침 3칸 빔은 뒤판 밑에만 — 랙 밑으로 안 나옴", SP_Y[0] - 3.6 > Y_RACK[1] + 0.5,
         f"받침 빔 앞 끝 y {SP_Y[0] - 3.6:.1f}, 랙 뒷면 y {Y_RACK[1]:.1f}"),
    ]
    return rows3d + feet_rows(ASTACK[-1][1]) + _check2d()


def _check2d():
    rk = rack_body()
    n = 1100
    ov, gmin = 0.0, 9e9
    for i in range(n):
        s = PER * (i + 0.37) / n
        pg = pinion_at(s)
        ov = max(ov, pg.intersection(rk).area)
        gmin = min(gmin, pg.distance(rk))
    # 피니언이 랙 이에 늘 걸려 있음: 피니언을 제자리에서 ±2° 돌리면 닿는다(헐거움)
    loose = []
    for i in range(0, 60):
        s = PER * (i + 0.5) / 60
        (cx, cy), th = pose(s)
        free = [d for d in np.arange(-6, 6.01, 0.25) if mv(rot(_pin_g(), th + d, 0, 0), cx, cy).intersection(rk).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    teeth = len(polys(rk.intersection(LineString([(-L / 2, 0), (L / 2, 0)]).buffer(B - 0.2, 128))))
    Xs = [world(PER * i / 400)[0] for i in range(400)]
    Ys = [world(PER * i / 400)[1] for i in range(400)]
    turns = (pose(0)[1] - pose(PER - 1e-9)[1]) / 360
    w_frame = min_wall(frame_plan())
    thin_f = thin_area(frame_plan())
    core = LineString([(-L / 2, 0), (L / 2, 0)])
    thin_r = thin_area(rk.difference(core.buffer(B + 1.25 * M + 0.3, 128)))
    pin_room = (DY + 0.5) - max(abs(v) for v in Ys)
    slot_room = SX - max(abs(v) for v in Xs)
    tab_gap = XT - SLOT_W / 2 - 2.5 - (L / 2 + B)
    return [
        ("한 바퀴(1100 자세) 피니언 ↔ 랙 겹침 없음", ov < 1e-4, f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gmin:.2f} mm"),
        ("늘 물려 있음(헐거움)", min(loose) >= 0 and max(loose) < 8, f"피니언 헐거움 {min(loose):.1f}~{max(loose):.1f}°"),
        ("랙 이 수", teeth == NR, f"{teeth}개 (둘레 {PER:.1f} = {NR} × π)"),
        ("틀 좌우 행정 / 랙 위아래 미끄럼", abs(max(Xs) - SX) < 0.05 and abs(max(Ys) - DY) < 0.05,
         f"틀 x ±{max(Xs):.2f} mm(왕복 {max(Xs) - min(Xs):.1f}), 랙 y ±{max(Ys):.2f} mm"),
        ("한 번 왕복에 피니언 바퀴 수", abs(turns - (NR - ZP) / ZP) < 0.01, f"{turns:.3f} 바퀴 = ({NR} − {ZP}) / {ZP}"),
        ("랙 핀이 긴 구멍 안 / 축이 틀 긴 구멍 안", pin_room >= 0.4 and slot_room >= -1e-6, f"남는 길이 {pin_room:.1f} / {slot_room:.2f} mm"),
        ("살 두께: 틀 구멍 둘레 / 얇은 곳", w_frame >= 2.0 and thin_f < 0.5, f"{w_frame:.2f} mm / {thin_f:.2f} mm²"),
        ("살 두께: 랙 테·귀(이 빼고)", RIM >= 2.0 and thin_r < 0.5 and tab_gap >= 0, f"테 {RIM:.1f} mm, 얇은 곳 {thin_r:.2f} mm²"),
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
