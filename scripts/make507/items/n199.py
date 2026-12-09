# 199 등롱 피니언 맹글 랙 — 둘레의 반쪽에만 핀(둥근 이) 5개가 있는 피니언이 한 방향으로 돌며,
# 네모 틀 안쪽 위 줄·아래 줄을 번갈아 물어 틀을 좌우로 왕복시킨다. 핀이 한쪽 줄을 물 때 이 없는 반쪽은 맞은편 줄을 향한다.
# 설계표: docs/mm507-sheets/199.md (핀 5개 36° 간격 = 반원, 행정 = π × 핀 원 반지름, 쉬는 구간 없음)
# 틀 줄의 이(이골)는 핀이 실제로 지나는 자리를 모두 깎아 낸 모양(창성)이다. 틀은 114 처럼 긴 구멍 두 개로 핀에 걸려 좌우로만 미끄러진다.
#
# 뒤판 구멍(Studio 부품 자료 39794 로 확인): 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이고,
#   아랫변·윗변 가운데(4번)는 위아래로 뚫린 옆 구멍이다. 그래서 세로 빔은 아랫변·윗변 5번(x 0)에 핀으로 단다
#   (뒤판 가운데는 x −8, 빔·장치는 뒤판 가운데에서 오른쪽으로 한 칸).
# 좌표(입체): x 오른쪽, y 뒤(앞 = −y), z 위. 세로 빔 6번 구멍(피니언 축) = (0, ·, 0).
#   층(y): 뒤판 [0, 8] → 세로 빔 [−8, 0] → 맹글 랙 틀·피니언 [−15.8, −8] → 부시 [−24, −16] → 20이 기어 [−32, −24]
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 199
NAME = "등롱 피니언 맹글 랙"

RPIN = 16.0              # 핀 원 반지름
NPIN = 5                 # 핀 수
DPIN = 36.0              # 핀 사이 각(°) — 5개 × 36° = 반 바퀴
PIN_R = 2.6              # 핀(둥근 이) 반지름
DISC = RPIN - PIN_R + 1.2   # 이 없는 반쪽 원판 반지름 14.6
PITCH = RPIN * math.radians(DPIN)   # 줄의 이 간격 10.05
STROKE = math.pi * RPIN             # 행정 50.27
CLR = 0.2                # 핀을 이만큼 키워 깎음(틈)
TIP = DISC + 0.6         # 줄 이끝(가운데에서) 15.2
ROOT = RPIN + PIN_R + 1.0   # 창 안쪽 반높이(이골 바닥) 19.6
WX = STROKE / 2 + RPIN + PIN_R + 2.0   # 창 안쪽 반길이 45.7
PIN_Y = 4 * STUD         # 틀 거는 핀(가운데 세로 빔 2번·10번 구멍) y ±32
SLOT_W = 5.2
SLOT_HL = STROKE / 2 + 1.0
OUT_X = WX + 3.0
OUT_Y = PIN_Y + SLOT_W / 2 + 2.5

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
Y_BEAM = (-FR_T, 0.0)            # 세로 빔
Y_MECH = (-FR_T - T, -FR_T)      # 맹글 랙 틀·피니언
AX5 = (FR_T, FR_T - 5 * STUD)    # 5칸 축 뒤 끝 y 8 ~ 앞 끝 −32
# 5칸 축 위 차례(뒤 → 앞, y 구간)
ASTACK = [("bush", 0.0, FR_T), ("beam11", -FR_T, 0.0), ("pinion", -2 * FR_T, -FR_T), ("bush", -3 * FR_T, -2 * FR_T),
          ("gear20", -4 * FR_T, -3 * FR_T)]


def frame_x(theta_deg):
    """피니언 각(°, 반시계) → 틀 자리 x. 핀 무리가 위(−90°~90°)면 왼쪽, 아래(90°~270°)면 오른쪽으로 R·dθ 씩"""
    t = (theta_deg + 90.0) % 360.0
    u = math.radians(t)
    if t <= 180.0:
        return STROKE / 2 - RPIN * u          # 위 줄 물림: 오른쪽 끝 → 왼쪽 끝
    return -STROKE / 2 + RPIN * (u - math.pi)  # 아래 줄 물림: 왼쪽 끝 → 오른쪽 끝


def pin_angles(theta_deg):
    return [theta_deg + 90.0 - 2 * DPIN + DPIN * k for k in range(NPIN)]   # 18°·54°·90°·126°·162° (θ=0)


@lru_cache(None)
def pinion_body():
    g = [Point(0, 0).buffer(DISC, 128)]
    for a in pin_angles(0.0):
        g.append(Point(RPIN * math.cos(math.radians(a)), RPIN * math.sin(math.radians(a))).buffer(PIN_R, 48))
    return unary_union(g).buffer(0)


def pinion_plan():
    return pinion_body().difference(P.cross_hole())


@lru_cache(None)
def pin_sweep():
    """틀 좌표에서 핀(틈만큼 키움)이 한 바퀴 동안 지나는 자리"""
    n = 1440
    out = []
    for i in range(n):
        th = 360.0 * i / n
        X = frame_x(th)
        for a in pin_angles(th):
            r = math.radians(a)
            out.append(Point(RPIN * math.cos(r) - X, RPIN * math.sin(r)).buffer(PIN_R + CLR, 24))
    return unary_union(out)


@lru_cache(None)
def frame_shell():
    outer = box(-OUT_X, -OUT_Y, OUT_X, OUT_Y).buffer(2.0, 16).buffer(-2.0, 16)
    win = box(-WX, -TIP, WX, TIP)
    slots = [LineString([(-SLOT_HL, y), (SLOT_HL, y)]).buffer(SLOT_W / 2, 24) for y in (PIN_Y, -PIN_Y)]
    return outer.difference(win).difference(unary_union(slots))


@lru_cache(None)
def frame_body():
    return frame_shell().difference(pin_sweep()).buffer(0)


PARTS = [
    dict(file="199-mangle-rack-frame.stl", label="맹글 랙 틀(위·아래 줄)", count=1, make=lambda: CM.layers([(frame_body(), 0, T)]),
         probe=[(0, PIN_Y), (0, -PIN_Y), (0, 0)]),
    dict(file="199-lantern-pinion.stl", label="반쪽 핀 피니언(핀 5개)", count=1, make=lambda: CM.layers([(pinion_plan(), 0, T)]), probe=None),
]


def pinion_at(th):
    return rot(pinion_body(), th)


GUIDE = dict(
    principle="피니언은 늘 같은 쪽(반시계)으로 돌아요. 핀(둥근 이) 5개가 둘레의 반쪽에만 있어서, 핀이 위로 오면 틀의 위 줄을 밀어 틀이 왼쪽으로, "
              "아래로 오면 아래 줄을 밀어 오른쪽으로 가요. 핀이 한쪽 줄을 물 때 이 없는 반쪽은 맞은편 줄을 향해 닿지 않아요. "
              "마지막 핀이 한 줄을 떠나는 순간 첫 핀이 다른 줄에 들어가서 틀은 쉬지 않고 왔다 갔다 해요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam11", 1, "가운데 세로 빔"), ("pin", 6, "빔 2개·틀 2개·발 2개"), ("axle5", 1, "피니언 축"), ("bush", 2), ("gear20", 1, "손잡이"), ("beam7", 2, "발(뒤판 밑에 앞뒤로)")],
    steps=[
        "7×11 틀(자홍)을 세로로 세워 뒤판으로 써요. 아랫변·윗변 구멍은 왼쪽부터 1~7번이고, 홀수 번만 앞뒤로 뚫려 있어요. "
        "11칸 빔(자홍)을 뒤판 앞에 세로로 대고, 빔 1번·11번 구멍을 뒤판 아랫변 5번·윗변 5번 구멍에 핀(검정)으로 달아요. 빔 구멍은 아래부터 1~11번이에요.",
        "뒤판 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 하고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 뒤판이 앞으로 넘어지지 않아요.",
        "5칸 축(연회색)을 뒤에서 부시 → 11칸 빔 6번 구멍 → 반쪽 핀 피니언 순으로 꽂아요.",
        "맹글 랙 틀을 피니언에 씌우듯 넣으면서, 틀의 위 긴 구멍을 빔 10번, 아래 긴 구멍을 빔 2번 구멍에 맞추고 앞에서 핀(검정)을 꽂아 빔에 걸어요.",
        "축 앞에 부시와 20이 기어 손잡이를 끼워요.",
        "손잡이를 앞에서 볼 때 반시계로 고르게 돌리며, 핀이 위에 있을 때와 아래에 있을 때 틀이 어느 쪽으로 가는지 봐요.",
    ],
    ask=["피니언이 한 바퀴 돌 때 틀은 몇 번 왕복하나요? 틀이 방향을 바꾸는 순간 핀은 어디에 있나요?",
         "핀을 6개(반 바퀴보다 많이)로 늘리면 어떤 일이 생길까요? 이 없는 반쪽이 하는 일을 생각해 봐요."],
    note="틀과 피니언 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요. 틀은 약 97 × 74 mm 예요. "
         "뒤판(7×11 틀)의 아랫변·윗변 가운데(4번) 구멍은 위아래로 뚫린 옆 구멍이라 빔을 달 수 없어요. 그래서 세로 빔은 5번 구멍에 달아요.",
    common=[],
    simplify=["세운 뒤판은 두께 8 mm 모서리로만 서면 넘어지므로, 뒤판 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요(394 와 같은 방법).",
              "책의 등롱 피니언은 두 원판 사이에 핀을 끼운 모양이에요. 여기서는 한 장짜리 원판 둘레에 둥근 핀 이 5개를 붙인 모양으로 뽑아요(핀 지름 5.2 mm). 맞물리는 일은 같아요.",
              "책에는 줄마다 처음에 큰 이(시작 이)가 있어 핀이 바르게 들어가게 해요. 여기서는 줄의 이골을 핀이 지나는 자리대로 깎아 처음 핀도 제자리로 들어가므로 큰 이는 뺐어요.",
              "책의 틀은 바퀴(롤러) 네 개가 안내해요. 여기서는 틀의 긴 구멍 두 개가 핀 위를 미끄러져 좌우로만 움직여요.",
              "책에는 손잡이가 없어요. 피니언 축 앞에 20이 기어를 손잡이로 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, th, title):
    fr, bot, left, right, top = frame(7, 11, FX - 24, -40)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 뒤판 밑)
        f.lego(box(x - 3.6, FLOOR, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
        if SPACER:
            f.lego(box(x - 3.6, FOOT_TOP, x + 3.6, FRAME_BOT), "beam3_yellow", 0.35, 0.9, dash="4 2")
    f.lego(fr, "frame7x11", 0.35, 0.9, dash="4 2")
    hole_numbers(f, bot, dy=-7.5)
    g, pts = beam(11, 0, -40, 90)
    f.lego(g, "beam11", 0.5, 0.9, dash="4 2")
    hole_numbers(f, pts, dx=-6.5, dy=-1.2, every=2)
    X = frame_x(th)
    f.printed(mv(frame_body(), X, 0), 0.9)
    f.pin(0, PIN_Y, "pin")
    f.pin(0, -PIN_Y, "pin")
    f.printed(rot(pinion_plan(), th), 1.0, "hp2")
    f.lego(Point(0, 0).buffer(3.75, 32), "bush", 1.0, 0.6)
    f.axle(0, 0, th, key="axle5")
    f.arc_arrow(0, 0, 7.5, th + 200, th + 280)
    Xp, _ = f.xy(0, 0)
    f.text(Xp, f.oy + f.s * 63, title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 540)
    f.text(20, 32, "199 맹글 랙 틀 + 반쪽 핀 피니언 — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(250, 230, 3.2)
    f.printed(frame_body())
    f.dimension(-OUT_X, -OUT_Y - 5, OUT_X, -OUT_Y - 5, f"{2 * OUT_X:.0f}", (0, 15))
    f.dimension(OUT_X + 4, -OUT_Y, OUT_X + 4, OUT_Y, f"{2 * OUT_Y:.0f}", (18, 4))
    f.label(SLOT_HL - 4, PIN_Y + SLOT_W / 2, 30, 46, "긴 구멍(핀에 걸림)", "start")
    f.label(PITCH, ROOT - 1, 6, 28, "위 줄(이골이 아래로)", "end")
    f.label(-PITCH, -ROOT + 1, -6, -28, "아래 줄(이골이 위로)", "start")
    f.dimension(-STROKE / 2, 0, STROKE / 2, 0, f"행정 {STROKE:.1f}", (0, -8))
    f.at(700, 210, 6.0)
    f.printed(pinion_plan())
    cross_mark(f, 0, 0)
    f.path(Point(0, 0).buffer(RPIN, 96), "none", C["dim"], 0.8, dash="3 3")
    f.text(0, RPIN + PIN_R + 6, "반쪽 핀 피니언", "t")
    f.label(0, -DISC * 0.8, 0, -24, f"이 없는 반쪽(반지름 {DISC:.1f})", "middle")
    f.label(RPIN * math.cos(math.radians(162)), RPIN * math.sin(math.radians(162)), -20, 12, "핀 5개(36° 간격)", "end")
    notes(f, 440, [f"핀 원 반지름 {RPIN:.0f} mm, 핀 지름 {2 * PIN_R:.1f} mm, 줄의 이 간격 {PITCH:.2f} mm(= {RPIN:.0f} × 36°).",
                   f"피니언 한 바퀴 = 틀 한 번 왕복(행정 {STROKE:.1f} mm = π × {RPIN:.0f}). 줄 이끝은 가운데에서 ±{TIP:.1f}, 원판보다 0.6 mm 밖.",
                   "줄의 이골은 핀이 지나는 자리를 깎아 낸 모양이에요. 뽑기: 둘 다 그대로 눕혀서, 지지대 없음."], x=20)
    out.append(f.save("199-parts.svg", "199 등롱 피니언 맹글 랙 부품 그림"))

    f = Fig(860, 790)
    f.text(20, 32, "199 조립 — 앞에서 본 모습(뒤판·세로 빔은 흐리게)", "h", "start", px=True)
    f.at(215, 250, 2.6)
    _scene(f, 0.0, "핀이 위: 위 줄을 밀어 왼쪽으로")
    f.label(0, PIN_Y, -50, 50, "핀: 빔 10번", "end")
    f.at(640, 250, 2.6)
    _scene(f, 180.0, "핀이 아래: 아래 줄을 밀어 오른쪽으로")
    f.label(0, -PIN_Y, 50, -50, "핀: 빔 2번", "start")
    y = notes(f, 460, [
        "층(뒤 → 앞): 7×11 뒤판(뒤에 부시) → 11칸 세로 빔(1번·11번을 뒤판 아랫변·윗변 5번에 핀) → 맹글 랙 틀·반쪽 핀 피니언 → 부시 → 20이 기어 손잡이.",
        "뒤판 아랫변·윗변은 홀수 번(1·3·5·7)만 앞뒤로 뚫려 있어요. 가운데 4번은 위아래로 뚫린 옆 구멍이라 빔이 한 칸 오른쪽(5번)에 있어요.",
        "틀 거는 핀: 세로 빔 2번·10번(앞에서 틀의 긴 구멍을 지나 꽂음). 피니언 축: 5칸 축, 세로 빔 6번 구멍.",
        "손잡이는 앞에서 볼 때 반시계로 돌려요. 한 바퀴에 틀이 한 번 왕복해요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "맹글 랙 틀", "1개", frame_body()), ("print", "반쪽 핀 피니언", "1개", pinion_plan())])
    out.append(f.save("199-assembly.svg", "199 등롱 피니언 맹글 랙 조립 그림"))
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


def solids(th):
    """[(이름, 앞에서 본 평면 모양(x, z), y0, y1)] — 피니언 각 th 의 자세"""
    X = frame_x(th)
    out = [("뒤판", frame_xz(), 0.0, FR_T), ("11칸 빔", _beam_xz(-40.0, 40.0), *Y_BEAM)]
    for z in (-40.0, 40.0):
        out.append((f"빔 핀 z{z:.0f}", Point(0, z).buffer(2.4, 24), -FR_T, FR_T))
    for z in (-PIN_Y, PIN_Y):
        out.append((f"틀 거는 핀 z{z:.0f}", Point(0, z).buffer(2.4, 24), -2 * FR_T, 0.0))
    out.append(("맹글 랙 틀", mv(frame_body(), X, 0), *Y_MECH))
    out.append(("반쪽 핀 피니언", rot(pinion_plan(), th), *Y_MECH))
    out.append(("5칸 축", _axle(0, 0, th), AX5[1], AX5[0]))
    for k, y0, y1 in ASTACK:
        if k == "bush":
            out.append((f"부시 y{y0:.0f}", _ring(0, 0, 3.6), y0, y1))
        elif k == "gear20":
            out.append(("20이 기어", _ring(0, 0, 10.8), y0, y1))
    return out


def overlaps(poses=(0.0, 45.0, 90.0, 135.0, 180.0, 225.0, 270.0, 315.0)):
    bad, worst, n = [], 0.0, 0
    for th in poses:
        sol = solids(th)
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
                    bad.append(f"{a}↔{b} {v:.2f} mm³ (피니언 {th:.0f}°)")
    return bad, worst, n


def check():
    bad_ov, worst, nsol = overlaps()
    seq_ok = all(abs(ASTACK[i][1] - ASTACK[i + 1][2]) < 1e-9 for i in range(len(ASTACK) - 1))
    ax_ok = abs(ASTACK[0][2] - ASTACK[-1][1] - 5 * STUD) < 1e-9 and ASTACK[0][2] == AX5[0]
    low = min(-OUT_Y, -10.8) - FOOT_TOP
    rows3d = [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만(holes.py)
        ("뒤판·빔·핀·축·부시·기어·틀·피니언끼리 겹치지 않음(피니언 8 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (뒤판은 앞뒤 구멍만 뚫어서 잼)"),
        ("5칸 축 차례(부시 → 빔 → 피니언 → 부시 → 20이 기어)가 축 길이 40 에 꼭 맞음", seq_ok and ax_ok,
         f"축 y {AX5[0]:.0f} ~ {AX5[1]:.0f}, 뒤 부시는 뒤판 빈칸 안"),
        ("핀 길이: 빔 ↔ 뒤판 16 = 8 + 8, 틀 거는 핀 16 = 틀 7.8 + 빔 8", 2 * FR_T == 16 and T <= FR_T, "2칸 핀 4개"),
        ("맹글 랙 틀·손잡이가 바닥에 안 닿음", low > 3, f"가장 낮은 곳 ~ 발 빔 윗면(발은 장치 밑으로 지나감) {low:.1f} mm"),
    ]
    return rows3d + feet_rows(ASTACK[-1][1]) + _check2d()


def _check2d():
    fb = frame_body()
    near = fb.intersection(box(-WX - 1, -ROOT - 2, WX + 1, ROOT + 2))
    n = 720
    ov, gmin = 0.0, 9e9
    for i in range(n):
        th = 360.0 * (i + 0.37) / n
        pg = pinion_at(th)
        fr = mv(near, frame_x(th), 0)
        ov = max(ov, pg.intersection(fr).area)
        gmin = min(gmin, pg.distance(fr))
    # 헐거움: 각 자세에서 틀을 좌우로 얼마나 움직일 수 있나(핀이 줄에 물려 있으면 작아야 함)
    loose, both = [], 0
    for i in range(72):
        th = 360.0 * (i + 0.5) / 72
        pg = pinion_at(th)
        X = frame_x(th)
        free = [d for d in np.arange(-3.0, 3.001, 0.05) if pg.intersection(mv(near, X + d, 0)).area <= 1e-6]
        loose.append(max(free) - min(free) if free else -1)
    both_far = 0
    for i in range(360):
        th = float(i)
        pg = pinion_at(th)
        fr = mv(near, frame_x(th), 0)
        top = pg.distance(fr.intersection(box(-80, 0, 80, 40)))
        bot = pg.distance(fr.intersection(box(-80, -40, 80, 0)))
        if top < 0.3 and bot < 0.3:
            both += 1
            d = min(abs((th - 90) % 360), abs((th - 270) % 360), 360 - abs((th - 90) % 360), 360 - abs((th - 270) % 360))
            both_far = max(both_far, d)
    Xs = [frame_x(360.0 * i / 720) for i in range(721)]
    rate = max(abs(Xs[i + 1] - Xs[i]) for i in range(720)) / math.radians(0.5)
    rate_min = min(abs(Xs[i + 1] - Xs[i]) for i in range(720) if i not in (179, 180, 539, 540)) / math.radians(0.5)
    # 이 없는 반쪽 ↔ 맞은편 줄 이끝
    gap_disc = TIP - DISC
    # 줄의 이 수(위 줄)
    row_top = fb.intersection(box(-WX, TIP - 0.1, WX, TIP + 0.4))
    teeth = len(polys(row_top))
    end_gap = WX - STROKE / 2 - (RPIN + PIN_R)
    slot_room = SLOT_HL - max(abs(v) for v in Xs)
    w_pin = Point(0, 0).buffer(DISC, 128).exterior.distance(P.cross_hole())
    thin_f = thin_area(frame_shell())
    return [
        ("한 바퀴(720 자세) 피니언 ↔ 틀 겹침 없음", ov < 1e-4, f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gmin:.2f} mm"),
        ("늘 물려 있음(틀 헐거움)", min(loose) >= 0 and max(loose) <= 1.3,
         f"틀이 놀 수 있는 폭 {min(loose):.2f}~{max(loose):.2f} mm (가장 헐거운 곳: 피니언 {360.0 * (loose.index(max(loose)) + 0.5) / 72:.0f}°)"),
        ("쉬는 구간 없음(틀 빠르기 = 핀 원 반지름 × 각속도)", abs(rate - RPIN) < 0.01 and abs(rate_min - RPIN) < 0.01, f"{rate_min:.2f}~{rate:.2f} mm/rad (핀 원 {RPIN:.0f})"),
        ("한 바퀴에 한 번 왕복(행정 π × 핀 원)", abs(max(Xs) - min(Xs) - STROKE) < 0.01, f"틀 x {min(Xs):.2f} ~ {max(Xs):.2f} mm (왕복 {max(Xs) - min(Xs):.2f})"),
        ("두 줄에 함께 닿는 자세는 방향이 바뀌는 둘레뿐", both_far <= 25,
         f"0.3 mm 안으로 두 줄에 가까운 자세 {both}° — 모두 방향이 바뀌는 피니언 90°·270° 에서 {both_far:.0f}° 안"),
        ("이 없는 반쪽 ↔ 맞은편 줄 이끝 틈", gap_disc >= 0.5, f"{gap_disc:.2f} mm"),
        ("위 줄 이골 수 = 핀 수", teeth + 1 == NPIN, f"이골 {teeth + 1}개, 그 사이 이 {teeth}개 (이 간격 {PITCH:.2f} mm)"),
        ("틀 끝까지 가도 창 끝 ↔ 핀 끝 / 긴 구멍 남는 길이", end_gap >= 1.5 and slot_room >= 0.5, f"{end_gap:.1f} / {slot_room:.1f} mm"),
        ("살 두께: 피니언 십자 구멍 둘레", w_pin >= 2.0, f"{w_pin:.2f} mm"),
        ("살 두께: 틀(이 빼고)", thin_f < 0.5, f"2 mm 보다 얇은 곳 {thin_f:.2f} mm²"),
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
