# 114 결손 피니언과 이중 랙 — 이가 4개만 있는 피니언이 틀 안쪽 위 랙과 아래 랙을 번갈아 밀어,
# 한 방향으로 계속 도는 회전을 틀의 좌우 왕복으로 바꾼다.
# 설계표: docs/mm507-sheets/114.md (12개 자리 가운데 이 4개 = 120°, 5개면 두 랙에 동시에 걸려 끼임. 랙 이끝은 0.7 모듈로 낮춤)
# 틀은 084 처럼 긴 구멍 두 개로 3칸 핀에 걸려 좌우로만 미끄러진다. 피니언은 반시계로 돈다.
#
# 뒤판 구멍(Studio 부품 자료 39794 로 확인): 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이고, 짝수 번은 옆 구멍이다.
#   그래서 축 받침 7칸 빔은 왼변·오른변 7번(가운데보다 한 칸 위)에 핀으로 단다. 피니언 축 = 7칸 빔 4번 = 뒤판 가운데보다 8 mm 위.
#   틀 거는 3칸 핀도 홀수 번에만 꽂을 수 있어서, 피니언에서 위·아래로 4칸(32 mm) 떨어진 왼변 11번·오른변 3번에 꽂고
#   이중 랙 틀의 긴 구멍도 그 자리(틀 가운데에서 위·아래 32 mm)로 옮겼다(전에는 24 mm — 그러면 핀이 짝수 번 옆 구멍에 걸림).
# 좌표: 그림·계산은 피니언 축이 원점(틀 로컬). 입체는 x 오른쪽, y 뒤(앞 = −y), z 위, 뒤판 가운데 (0, ·, 0), 피니언 축 z = ZC.
#   층(y): 뒤판 [0, 8] → 7칸 빔 [−8, 0] → 이중 랙 틀·피니언 [−15.8, −8] → 부시 [−24, −16] → 12이 기어 손잡이 [−32, −24]
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 114
NAME = "결손 피니언과 이중 랙"

M = 2.0                  # 모듈
ZF = 12                  # 피니언 둘레에 이를 채우면 12개
NT = 4                   # 남긴 이 수(120°)
RP = M * ZF / 2          # 피치 반지름 12
RTIP = RP + M            # 이끝 14
RSM = RP - 1.25 * M      # 이 없는 둘레(이뿌리 원) 9.5
PITCH = math.pi * M      # 이 간격 6.28
R_ADD = 0.7 * M          # 랙 이끝 높이(피치선에서 피니언 쪽으로) 1.4
R_DED = 1.25 * M         # 랙 이뿌리 깊이 2.5
R_BL = 0.30              # 랙 이를 피치선에서 이만큼 가늘게(틈)
NR = 9                   # 랙 한 줄 이 수(가운데에 이 하나)
ROOT = RP + R_DED        # 창 안쪽 반높이 14.5
WX = 36.0                # 창 안쪽 반길이
PIN_X, PIN_Y = 3 * STUD, 4 * STUD   # 거는 핀: 틀 로컬 (−24, +32)·(+24, −32) = 뒤판 왼변 11번·오른변 3번
SLOT_H = 5.2
TRAVEL = 18.0            # 긴 구멍이 허락하는 좌우 거리(실제 왕복은 계산으로 ±16 쯤)
SLOT_HL = TRAVEL + 1.0
OUT_X = PIN_X + SLOT_HL + SLOT_H / 2 + 2.5
OUT_Y = PIN_Y + SLOT_H / 2 + 2.5

FR_T = 8.0                       # 뒤판·빔 두께
ZC = STUD                        # 피니언 축 높이(뒤판 가운데에서) = 7칸 빔이 왼변·오른변 7번
FRAME = H.Frame("frame7x11", at=(-24.0, FR_T / 2, -40.0), i="+x", j="+z")   # 세운 7×11 틀(구멍 축 = y), 가운데 (0, ·, 0)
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
Y_MECH = (-FR_T - T, -FR_T)      # 이중 랙 틀·피니언
AX5 = (FR_T, FR_T - 5 * STUD)    # 5칸 축 뒤 끝 y 8 ~ 앞 끝 −32
ASTACK = [("bush", 0.0, FR_T), ("beam7", -FR_T, 0.0), ("pinion", -2 * FR_T, -FR_T), ("bush", -3 * FR_T, -2 * FR_T),
          ("gear12", -4 * FR_T, -3 * FR_T)]


# ── 결손 피니언 ─────────────────────────────────────────
@lru_cache(None)
def pinion_body():
    """이 4개(중심 15°·45°·75°·105°)만 남긴 피니언(로컬)"""
    full = rot(CM.involute_gear(ZF, M), 15.0)
    wedge = Polygon([(0, 0)] + [(30 * math.cos(math.radians(a)), 30 * math.sin(math.radians(a))) for a in np.linspace(-1.0, 121.0, 40)])
    return unary_union([Point(0, 0).buffer(RSM, 128), full.intersection(wedge)]).buffer(0)


def pinion_plan():
    return pinion_body().difference(P.cross_hole())


# ── 이중 랙 틀 ─────────────────────────────────────────
def _rack_teeth(sign):
    """sign=+1: 위 랙(이가 아래로), -1: 아래 랙. 사다리꼴 이(빗면 20°), 가운데 x=0 에 이 하나"""
    ta = math.tan(math.radians(20))
    s = PITCH / 2 - R_BL           # 피치선 위 이 두께
    out = []
    for k in range(-(NR // 2), NR // 2 + 1):
        x = k * PITCH
        hw_tip = s / 2 - R_ADD * ta
        hw_root = s / 2 + (R_DED + 0.6) * ta
        yt, yr = RP - R_ADD, ROOT + 0.6
        out.append(Polygon([(x - hw_root, yr), (x - hw_tip, yt), (x + hw_tip, yt), (x + hw_root, yr)]))
    g = unary_union(out)
    return g if sign > 0 else rot(g, 180, 0, 0)


@lru_cache(None)
def frame_shell():
    outer = box(-OUT_X, -OUT_Y, OUT_X, OUT_Y).buffer(2.0, 16).buffer(-2.0, 16)
    win = box(-WX, -ROOT, WX, ROOT).buffer(0)
    slots = []
    for x, y in ((-PIN_X, PIN_Y), (PIN_X, -PIN_Y)):
        slots.append(LineString([(x - SLOT_HL, y), (x + SLOT_HL, y)]).buffer(SLOT_H / 2, 24))
    return outer.difference(win).difference(unary_union(slots))


@lru_cache(None)
def frame_body():
    return frame_shell().union(_rack_teeth(1)).union(_rack_teeth(-1)).buffer(0)


PARTS = [
    dict(file="114-double-rack-frame.stl", label="이중 랙 틀", count=1, make=lambda: CM.layers([(frame_body(), 0, T)]),
         probe=[(-PIN_X, PIN_Y), (PIN_X, -PIN_Y), (0, 0)]),
    dict(file="114-mutilated-pinion.stl", label="결손 피니언(이 4개)", count=1, make=lambda: CM.layers([(pinion_plan(), 0, T)]), probe=None),
]


# ── 움직임 계산 ─────────────────────────────────────────
X0 = 6.25   # 처음 틀 자리: 왕복이 가운데(±16)에 오게

@lru_cache(None)
def _near():
    """창 둘레만(계산을 빠르게)"""
    return frame_body().intersection(box(-WX - 1, -ROOT - 1, WX + 1, ROOT + 1))


def _over(pin, x):
    return pin.intersection(mv(_near(), x, 0)).area


@lru_cache(None)
def simulate(turns=3.0, step=1.0, x0=X0):
    """피니언을 반시계로 step 씩 돌리고, 틀과 겹치면 겹침이 풀리는 쪽(왼쪽·오른쪽 가운데 덜 미는 쪽)으로 틀을 민다.
    [(ψ, 틀 x, 민 쪽)], 걸림 각 목록"""
    x, psi, log, jams = x0, 0.0, [], []
    while psi <= 360.0 * turns + 1e-9:
        pg = rot(pinion_body(), psi)
        side = 0
        if _over(pg, x) > 1e-6:
            best = None
            for sgn in (-1.0, 1.0):
                m = 0.0
                while m < 4.0:
                    m += 0.05
                    if _over(pg, x + sgn * m) <= 1e-6:
                        lo, hi = m - 0.05, m
                        for _ in range(12):
                            mm = (lo + hi) / 2
                            if _over(pg, x + sgn * mm) > 1e-6:
                                lo = mm
                            else:
                                hi = mm
                        if best is None or hi < best[0]:
                            best = (hi, sgn)
                        break
            if best is None:
                jams.append(psi)
            else:
                x += best[1] * best[0]
                side = int(best[1])
        log.append((psi, x, side))
        psi += step
    return tuple(log), tuple(jams)



GUIDE = dict(
    principle="피니언은 늘 같은 쪽(반시계)으로 돌지만 이가 한쪽(120°)에만 4개 있어요. 이가 위로 올라가면 위 랙을 밀어 틀이 왼쪽으로, "
              "아래로 내려가면 아래 랙을 밀어 틀이 오른쪽으로 가요. 그래서 한 바퀴에 틀이 한 번 왔다 갔다 해요. 이가 위·아래 랙에 "
              "한꺼번에 닿지 않도록 이를 4개만 남겼어요.",
    lego=[("frame7x11", 1, "뒤판(세움)"), ("beam7", 3, "축 받침 1·발 2"), ("pin", 4, "빔 2개·발 2개"), ("pin3", 2, "틀 거는 핀"), ("axle5", 1), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 세로로 세워 뒤판으로 써요. 왼변 구멍을 아래부터 1~11번, 오른변 구멍도 아래부터 1~11번이라고 해요.",
        "뒤판 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 하고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요. 발이 앞쪽으로 길게 나와 뒤판이 앞으로 넘어지지 않아요.",
        "7칸 빔(하늘색)을 뒤판 앞에 가로로 대고, 1번·7번 구멍을 왼변·오른변 7번 구멍에 핀(검정)으로 달아요. 7칸 빔 4번 구멍이 피니언 축이에요. "
        "왼변·오른변은 홀수 번만 앞뒤로 뚫려 있어요.",
        "3칸 핀(파랑) 두 개를 왼변 11번(맨 위), 오른변 3번 구멍에 뒤에서 꽂아 앞으로 두 칸 나오게 해요.",
        "이중 랙 틀의 위 긴 구멍을 왼쪽 핀에, 아래 긴 구멍을 오른쪽 핀에 걸어요. 5칸 축(연회색)을 뒤에서 부시 → 7칸 빔 4번 → 결손 피니언 순으로 꽂고, "
        "앞에 부시와 12이 기어 손잡이를 끼워요.",
        "손잡이를 앞에서 볼 때 반시계로 고르게 돌려요. 이가 위에 있을 때와 아래에 있을 때 틀이 어느 쪽으로 가는지 봐요.",
    ],
    ask=["틀이 한 번 왕복하는 동안 피니언은 몇 바퀴 도나요? 틀이 잠깐 멈추는 때는 언제인가요?",
         "이를 5개로 늘리면 왜 돌지 않을까요? 이가 위·아래 랙에 함께 닿는 때를 생각해 봐요."],
    note=f"틀과 피니언 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요. 틀은 {2 * OUT_X:.0f} × {2 * OUT_Y:.0f} mm 예요. "
         "뒤판(7×11 틀)은 홀수 번 구멍만 앞뒤로 뚫려 있어서, 빔은 7번에, 3칸 핀은 11번·3번에 꽂아요.",
    common=[],
    simplify=["세운 뒤판은 두께 8 mm 모서리로만 서면 넘어지므로, 뒤판 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요(394 와 같은 방법).",
              "책 그림은 피니언에 이가 7개쯤 그려져 있는데, 그러면 이가 위·아래 랙에 한꺼번에 닿아 끼어요. 설계표처럼 12개 자리 가운데 4개만 남겼어요.",
              "랙의 이끝을 보통보다 낮게(0.7 모듈) 해서, 피니언 이가 들어오고 나갈 때 랙 이끝에 걸리지 않게 했어요.",
              "책 그림의 양 끝 납작 막대와 안내 대신, 틀의 긴 구멍이 3칸 핀 위를 미끄러져 좌우로만 움직여요.",
              "책에는 손잡이가 없어요. 피니언 축 앞에 12이 기어를 손잡이로 달았어요."],
)


# ── 그림 ─────────────────────────────────────────────
def _scene(f, x, psi, title):
    fr, bot, left, right, top = frame(7, 11, -24, -40 - ZC)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 뒤판 밑)
        f.lego(box(x - 3.6, FLOOR - ZC, x + 3.6, FOOT_TOP - ZC), "beam7", 0.35, 0.9, dash="4 2")
        if SPACER:
            f.lego(box(x - 3.6, FOOT_TOP - ZC, x + 3.6, FRAME_BOT - ZC), "beam3_yellow", 0.35, 0.9, dash="4 2")
    f.lego(fr, "frame7x11", 0.4, 0.9, dash="4 2")
    hole_numbers(f, left, dx=-7.0, dy=-1.2)
    hole_numbers(f, right, dx=7.0, dy=-1.2)
    g, _ = beam(7, -24, 0)
    f.lego(g, "beam7", 0.5, 0.9, dash="4 2")
    f.printed(mv(frame_body(), x, 0), 0.9)
    f.pin(-PIN_X, PIN_Y, "pin3")
    f.pin(PIN_X, -PIN_Y, "pin3")
    f.printed(rot(pinion_plan(), psi), 1.0, "hp2")
    f.lego(Point(0, 0).buffer(3.75, 32), "bush", 1.0, 0.6)
    f.axle(0, 0, psi, key="axle5")
    f.arc_arrow(0, 0, 6.5, psi + 200, psi + 280)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 67, title, "t", px=True)


def draw():
    out = []
    log, _ = simulate()
    f = Fig(860, 520)
    f.text(20, 32, "114 이중 랙 틀 + 결손 피니언 — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(250, 230, 3.0)
    f.printed(frame_body())
    f.dimension(-OUT_X, -OUT_Y - 5, OUT_X, -OUT_Y - 5, f"{2 * OUT_X:.0f}", (0, 15))
    f.dimension(OUT_X + 4, -OUT_Y, OUT_X + 4, OUT_Y, f"{2 * OUT_Y:.0f}", (16, 4))
    f.label(-PIN_X + 10, PIN_Y + SLOT_H / 2, -30, 44, "핀을 거는 긴 구멍(위)", "end")
    f.label(PIN_X + 10, -PIN_Y - SLOT_H / 2, 30, -44, "긴 구멍(아래)", "start")
    f.label(PITCH * 2, RP - R_ADD, 22, 22, "위 랙(이 9개, 이가 아래로)", "start")
    f.label(-PITCH * 2, -RP + R_ADD, -22, -22, "아래 랙(이 9개, 이가 위로)", "end")
    f.dimension(0, -RP + R_ADD + 1.5, PITCH, -RP + R_ADD + 1.5, f"{PITCH:.2f}", (0, -8))
    f.at(700, 200, 6.0)
    f.printed(pinion_plan())
    cross_mark(f, 0, 0)
    f.path(Point(0, 0).buffer(RP, 96), "none", C["dim"], 0.8, dash="3 3")
    f.text(0, RTIP + 6, "결손 피니언", "t")
    f.label(-RSM * 0.7, -RSM * 0.7, -16, -18, f"이 없는 둘레(반지름 {RSM})", "middle")
    f.label(RTIP * math.cos(math.radians(105)), RTIP * math.sin(math.radians(105)), -12, 19, "이 4개(120°)", "end")
    pmin, pmax = min(r[1] for r in log[361:]), max(r[1] for r in log[361:])
    notes(f, 420, [f"모듈 {M:.0f}: 피니언 피치 반지름 {RP:.0f}(12개 자리), 이끝 {RTIP:.0f}. 랙 피치선은 틀 가운데에서 위·아래 {RP:.0f} mm.",
                   f"랙 이끝은 피치선에서 {R_ADD} mm 만 나와요(보통 {M:.0f}). 창 안쪽 {2 * WX:.0f} × {2 * ROOT:.0f}.",
                   f"계산: 한 바퀴에 틀이 {pmin:.1f} ~ {pmax:.1f} mm 사이를 한 번 왕복(폭 {pmax - pmin:.1f} mm).",
                   "뽑기: 둘 다 그대로 눕혀서, 지지대 없음."], x=20)
    out.append(f.save("114-parts.svg", "114 결손 피니언과 이중 랙 부품 그림"))

    f = Fig(860, 790)
    f.text(20, 32, "114 조립 — 앞에서 본 모습(뒤판·축 받침 빔은 흐리게)", "h", "start", px=True)
    a = min(log[360:720], key=lambda r: abs(r[0] % 360 - 75))
    b = min(log[360:720], key=lambda r: abs(r[0] % 360 - 255))
    f.at(215, 245, 2.6)
    _scene(f, a[1], a[0] % 360, "이가 위: 위 랙을 밀어 왼쪽으로")
    f.label(-PIN_X, PIN_Y, -44, 62, "3칸 핀(왼변 11번)", "middle")
    f.at(630, 245, 2.6)
    _scene(f, b[1], b[0] % 360, "이가 아래: 아래 랙을 밀어 오른쪽으로")
    f.label(PIN_X, -PIN_Y, 40, -40, "3칸 핀(오른변 3번)", "start")
    y = notes(f, 445, [
        "층(뒤 → 앞): 7×11 뒤판(뒤 빈칸에 부시) → 7칸 빔(왼변·오른변 7번에 핀) → 이중 랙 틀·결손 피니언 → 부시 → 12이 기어 손잡이.",
        "3칸 핀: 왼변 11번·오른변 3번(뒤에서 꽂아 앞으로 두 칸). 피니언 축: 5칸 축, 7칸 빔 4번 구멍(뒤판 가운데보다 한 칸 위).",
        "뒤판은 홀수 번 구멍만 앞뒤로 뚫려 있어요(짝수 번은 옆 구멍). 그래서 빔과 핀이 모두 홀수 번에 있어요.",
        "손잡이는 앞에서 볼 때 반시계로 돌려요. 한 바퀴에 틀이 한 번 왕복해요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "이중 랙 틀", "1개", frame_body()), ("print", "결손 피니언", "1개", pinion_plan())])
    out.append(f.save("114-assembly.svg", "114 결손 피니언과 이중 랙 조립 그림"))
    return out


# ═════════════ 입체 어림(앞에서 본 평면 모양 × y 두께) — 뒤판 구멍 방향·겹침 검사 ═════════════
def inserts():
    """뒤판 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("7칸 빔 1번 핀", ("왼변", 7), "y"), ("7칸 빔 7번 핀", ("오른변", 7), "y"),
            ("3칸 핀(위 긴 구멍)", ("왼변", 11), "y"), ("3칸 핀(아래 긴 구멍)", ("오른변", 3), "y")]


def frame_xz():
    """세운 7×11 뒤판을 앞에서 본 모양 — 앞뒤(y)로 뚫린 구멍만 뚫음(옆 구멍 자리는 막힌 살)"""
    g = box(-28, -44, 28, 44).difference(box(-20, -36, 20, 36))
    for i in range(FRAME.nx):
        for j in range(FRAME.ny):
            if FRAME.dir(i, j) == "y":
                p = FRAME.xyz(i, j)
                g = g.difference(Point(p[0], p[2]).buffer(2.45, 24))
    return g


def _axle(x, z, th=0.0):
    """십자 축 단면(모서리가 둥글어 반지름 2.4 안)"""
    return rot(P.cross_hole(x, z, 4.8, 1.8), th, x, z).intersection(Point(x, z).buffer(2.4, 32))


def _ring(x, z, ro, ri=2.45):
    return Point(x, z).buffer(ro, 48).difference(Point(x, z).buffer(ri, 24))


def solids(x, psi):
    """[(이름, 앞에서 본 평면 모양(x, z), y0, y1)] — 틀 자리 x, 피니언 각 psi"""
    bm = LineString([(-24, ZC), (24, ZC)]).buffer(3.6, 24).difference(
        unary_union([Point(-24 + STUD * k, ZC).buffer(2.45, 24) for k in range(7)]))
    out = [("뒤판", frame_xz(), 0.0, FR_T), ("7칸 빔", bm, -FR_T, 0.0)]
    for xx in (-24.0, 24.0):
        out.append((f"빔 핀 x{xx:.0f}", Point(xx, ZC).buffer(2.4, 24), -FR_T, FR_T))
    for xx, zz in ((-PIN_X, PIN_Y), (PIN_X, -PIN_Y)):
        out.append((f"3칸 핀 ({xx:.0f}, {zz + ZC:.0f})", Point(xx, zz + ZC).buffer(2.4, 24), -2 * FR_T, FR_T))
    out.append(("이중 랙 틀", mv(frame_body(), x, ZC), *Y_MECH))
    out.append(("결손 피니언", mv(rot(pinion_plan(), psi), 0, ZC), *Y_MECH))
    out.append(("5칸 축", _axle(0, ZC, psi), AX5[1], AX5[0]))
    for k, y0, y1 in ASTACK:
        if k == "bush":
            out.append((f"부시 y{y0:.0f}", _ring(0, ZC, 3.6), y0, y1))
        elif k == "gear12":
            out.append(("12이 기어", _ring(0, ZC, 6.8), y0, y1))
    return out


def overlaps():
    log, _ = simulate()
    bad, worst, n = [], 0.0, 0
    for psi, x, _s in log[360:720:45]:
        sol = solids(x, psi)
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
                    bad.append(f"{a}↔{b} {v:.2f} mm³ (피니언 {psi % 360:.0f}°)")
    return bad, worst, n


def check():
    bad_ov, worst, nsol = overlaps()
    seq_ok = all(abs(ASTACK[i][1] - ASTACK[i + 1][2]) < 1e-9 for i in range(len(ASTACK) - 1)) and \
        abs(ASTACK[0][2] - ASTACK[-1][1] - 5 * STUD) < 1e-9
    low = ZC - OUT_Y - FOOT_TOP
    rows3d = [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만(holes.py)
        ("뒤판·빔·핀·축·부시·기어·틀·피니언끼리 겹치지 않음(피니언 8 자세)", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (뒤판은 앞뒤 구멍만 뚫어서 잼)"),
        ("5칸 축 차례(부시 → 빔 4번 → 피니언 → 부시 → 12이 기어)가 축 길이 40 에 꼭 맞음", seq_ok, f"축 y {AX5[0]:.0f} ~ {AX5[1]:.0f}"),
        ("3칸 핀 24 = 뒤판 8 + 빔 층 8(빈칸) + 이중 랙 틀 7.8", 3 * STUD >= 2 * FR_T + T, "핀이 빔 층을 지나는 곳에는 빔이 없음(빔은 z 8 줄에만)"),
        ("이중 랙 틀이 바닥에 안 닿음", low > 3, f"틀 아래 끝 ~ 발 빔 윗면(발은 장치 밑으로 지나감) {low:.1f} mm"),
    ]
    return rows3d + feet_rows(ASTACK[-1][1]) + _check2d()


def _check2d():
    log, jams = simulate()

    def at(p):
        return min(log, key=lambda r: abs(r[0] - p))[1]

    xs2 = [r[1] for r in log if 360 <= r[0] <= 720]
    xs3 = [r[1] for r in log if 720 <= r[0] <= 1080]
    stroke2, stroke3 = max(xs2) - min(xs2), max(xs3) - min(xs3)
    rep = abs(at(720) - at(360)) + abs(at(1080) - at(720))
    # 위 랙을 밀 때 왼쪽, 아래 랙을 밀 때 오른쪽인지: 민 쪽(side)과 피니언 이 방향
    wrong = 0
    left_ang, right_ang = [], []
    for psi, x, side in log:
        if psi < 360 or psi >= 720 or side == 0:
            continue
        a = (psi + 60.0) % 360.0          # 이 구간 가운데 방향
        up = math.sin(math.radians(a)) > 0
        if (side < 0) != up:
            wrong += 1
        (left_ang if side < 0 else right_ang).append(psi % 360)
    # 두 랙에 한꺼번에 닿는 자세가 없는지: 틀을 위·아래로 0.3 mm 씩 움직여 봐도(위 랙 ↔ 아래 랙 쪽) 둘 다 닿는 일 없음
    both = 0
    for psi, x, side in log[360:720:2]:
        pg = rot(pinion_body(), psi)
        fr = mv(frame_body(), x, 0)
        top = pg.distance(fr.intersection(box(-60, 0, 60, ROOT + 1)))
        bot = pg.distance(fr.intersection(box(-60, -ROOT - 1, 60, 0)))
        if top < 0.05 and bot < 0.05:
            both += 1
    # 이 없는 둘레 ↔ 랙 이끝 틈, 피니언 이끝 ↔ 창 끝
    smooth_gap = (RP - R_ADD) - RSM
    end_gap = WX - max(abs(v) for v in xs2 + xs3) - RTIP
    slot_ok = max(abs(v) for v in xs2 + xs3) <= TRAVEL
    w_pin = Point(0, 0).buffer(RSM, 128).exterior.distance(P.cross_hole())
    thin = thin_area(frame_shell())
    rows = [
        ("한 바퀴 내내 걸림 없음", not jams, f"걸린 자세 {len(jams)}곳" if jams else "걸림 없음"),
        ("한 바퀴에 틀이 한 번 왕복(둘째·셋째 바퀴 같은 폭)", abs(stroke2 - stroke3) < 0.3 and stroke2 > 20, f"왕복 폭 {stroke2:.2f} / {stroke3:.2f} mm"),
        ("바퀴마다 같은 자리로 돌아옴", rep < 0.3, f"어긋남 {rep:.2f} mm"),
        ("이가 위면 왼쪽, 아래면 오른쪽으로 밂", wrong == 0, f"다른 쪽으로 민 자세 {wrong}곳"),
        ("미는 구간(피니언 각)", bool(left_ang and right_ang),
         f"왼쪽으로 {len(left_ang)}°, 오른쪽으로 {len(right_ang)}° 동안 밂(나머지는 쉼)"),
        ("위·아래 랙에 한꺼번에 닿는 자세 없음", both == 0, f"{both}곳"),
        ("이 없는 둘레 ↔ 랙 이끝 틈", smooth_gap >= 0.8, f"{smooth_gap:.2f} mm"),
        ("틀 끝까지 가도 창 끝 ↔ 피니언 이끝", end_gap >= 2.0, f"{end_gap:.1f} mm"),
        ("틀이 긴 구멍 안에서만 움직임", slot_ok, f"틀 x {min(xs2 + xs3):.1f} ~ {max(xs2 + xs3):.1f} (긴 구멍 ±{TRAVEL:.0f})"),
        ("살 두께: 피니언 십자 구멍 둘레", w_pin >= 2.0, f"{w_pin:.2f} mm"),
        ("살 두께: 틀(이 빼고)", thin < 0.5, f"2 mm 보다 얇은 곳 {thin:.2f} mm²"),
        ("이끝 두께(피니언)", CM.tip_thickness(ZF, M) >= 0.8, f"{CM.tip_thickness(ZF, M):.2f} mm"),
    ]
    return rows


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
