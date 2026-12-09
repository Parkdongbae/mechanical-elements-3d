# 060 벨트 두 단 속도 — 위 축에 큰 통·작은 통, 아래 축에 같은 크기 풀리 넷(바깥 둘 헐거움, 안쪽 둘 고정), 벨트 두 줄.
# 느림: 왼 벨트(큰 통 → 헐거운 LL, 헛돎) + 오른 벨트(작은 통 → 고정 FR) → 아래 축은 작은 통 ÷ 큰 풀리 = 0.47 배.
# 빠름: 두 벨트를 함께 한 칸 옮김 → 왼 벨트(큰 통 → 고정 FL) + 오른 벨트(작은 통 → 헐거운 LR, 헛돎) → 1 배.
# 058(벨트 하나, 겹친 속 빈 축과 기어 세 쌍)·059(벨트 하나, 속 빈 축과 기어)와 다른 점: 기어가 없고 벨트가 둘,
# 두 벨트가 늘 함께 옮겨 가 한쪽은 헐거운 풀리, 한쪽은 고정 풀리에 걸린다. 빠르기는 위 통의 크기 차이로 바뀐다.
# 설계표: docs/mm507-sheets/060.md (위 큰 통 0.42·작은 통 0.24, 아래 넷 0.42, 바깥 둘 헐거움)
# 위 통은 901 도르래 두 개를 한 축에 나란히 끼워 「홈 둘 달린 통」으로 쓴다(큰 통 = 901 큰 것 2, 작은 통 = 901 작은 것 2).
# 아래 고정 풀리 둘 = 901 큰 것 2. 헐거운 풀리 둘은 901 과 같은 모양에 둥근 구멍(Ø5.1)만 다른 것을 새로 뽑는다(060-pulley-loose).
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 60
NAME = "벨트 두 단 속도"

# ═════════════ 글 도구 ═════════════
def tw(s, size=11):
    return sum(size * (1.0 if ord(c) > 0x2000 else 0.56) for c in s)


def wrap(s, px, size=11):
    lines, cur = [], ""
    for w in s.split(" "):
        t = (cur + " " + w) if cur else w
        if tw(t, size) > px and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    if cur:
        lines.append(cur)
    return lines


def para(f, x, y, items, px, gap=5):
    for s in items:
        for i, ln in enumerate(wrap(s, px)):
            f.text(x + (0 if i == 0 else 8), y, ln, "s", "start", px=True)
            y += 16
        y += gap
    return y


# ═════════════ 치수 ═════════════
GAP = 40.0                                   # 두 틀 안쪽 면 사이
BAND_R = 0.8                                 # 고무줄 굵기 반지름(어림)
R_OUT = {"b": CM.PUL_R["big"], "s": CM.PUL_R["small"]}
R_BELT = {k: R_OUT[k] - CM.PUL_DEPTH + BAND_R for k in R_OUT}   # 벨트 가운데 반지름 15.1 / 7.1
LOW = (0.0, 4 * STUD)                        # 아래 축: 틀 왼변 5번(y 32)
UP = (0.0, 10 * STUD)                        # 위 축: 틀 왼변 11번(y 80) — 11×15 틀은 홀수 번만 틀 면에 수직으로 뚫림(10번은 옆 구멍)
CC = UP[1] - LOW[1]                          # 축 사이 40
HB = 4.0                                     # 반 부시 두께
SLOT = [HB + T * (k + 0.5) for k in range(4)]   # 홈 가운데 z(앞 틀 안쪽 면 = 0): 7.9, 15.7, 23.5, 31.3
LOWER = [("LL", "헐거움"), ("FL", "고정"), ("FR", "고정"), ("LR", "헐거움")]
UPPER = ["b", "b", "s", "s"]                 # 위 통: 큰 통(홈 둘) + 작은 통(홈 둘)
STATES = {"느림": (0, 2), "빠름": (1, 3)}    # (왼 벨트 칸, 오른 벨트 칸)
BAND_LOOP = math.pi * 33.0                   # 노랑 고무줄 Ø33 둘레
AX9 = 9 * STUD
FT = H.THICK                                 # 레고 틀·빔 두께 8 (출력 부품 두께 T = 7.8 과 다름)

# ═════════════ 조립 자리(단계 그림·겹침 검사, 틀 좌표 mm) ═════════════
# x 오른쪽(= 위 그림의 x), y 뒤(= 위 그림의 깊이 z, 앞 틀 안쪽 면 0), z 위(= 위 그림의 높이 y, 아랫변 구멍 줄 0).
# 두 틀은 짧은 변이 아래로 서고(구멍 축 y), 왼변 구멍은 아래부터 1~15번(홀수 번만 앞뒤로 뚫림).
FRAME = H.Frame("frame11x15", at=(0.0, -FT / 2, 0.0), i="+x", j="+z")          # 앞 틀(y −8~0)
FRAME_B = H.Frame("frame11x15", at=(0.0, GAP + FT / 2, 0.0), i="+x", j="+z")   # 뒤 틀(y 40~48)
Y_HBO_F = (-2 * FT - HB, -2 * FT)            # 앞 끝 반 부시 −20~−16
Y_ARM = (-2 * FT, -FT)                       # 2칸 빔(손잡이·표시) −16~−8
Y_HBI_F = (0.0, HB)                          # 앞 틀 안쪽 반 부시 0~4
Y_SLOT = [(HB + T * k, HB + T * (k + 1)) for k in range(4)]   # 풀리 넷 4~35.2
Y_HBI_B = (GAP - HB, GAP)                    # 뒤 틀 안쪽 반 부시 36~40
Y_HBO_B = (GAP + FT, GAP + FT + HB)          # 뒤 끝 반 부시 48~52
Y_AX = (Y_HBO_F[0], Y_HBO_B[1])              # 9칸 축 −20~52
Y_FOOT_AX = (-2 * FT, GAP + 2 * FT)          # 아래 잇는 9칸 축 −16~56(바깥에 부시)
FOOT_X = (0.0, 10 * STUD)                    # 아랫변 1번·11번
DESK = -FT / 2                               # 틀 아랫변 바깥 모서리 = 책상


def belt_len(r1, r2, d):
    """열린 벨트 길이(벨트 가운데 반지름 r1·r2, 축 사이 d)"""
    a = math.asin((r1 - r2) / d)
    return 2 * math.sqrt(d * d - (r1 - r2) ** 2) + math.pi * (r1 + r2) + 2 * (r1 - r2) * a


def lower_speed(state):
    """위 축 한 바퀴에 아래 축이 도는 바퀴 수: 고정 풀리에 걸린 벨트 하나만 아래 축을 돌린다"""
    out = []
    for slot in STATES[state]:
        if LOWER[slot][1] == "고정":
            out.append(R_BELT[UPPER[slot]] / R_BELT["b"])
    return out


def loose_pulley():
    body = CM.cross_section(CM.pulley_profile(CM.PUL_R["big"])).revolve(160)
    return body - CM.prism(P.round_hole(), -1, T + 1)


def loose_plan():
    return Point(0, 0).buffer(CM.PUL_R["big"] - CM.PUL_DEPTH, 128).difference(P.round_hole())


PARTS = [dict(file="060-pulley-loose.stl", label="헐거운 큰 풀리(둥근 구멍, 901 큰 것과 같은 크기)", count=2,
              make=loose_pulley, probe=[(0, 0), (2.0, 0), (0, 2.0)])]

GUIDE = dict(
    principle="위 축에는 큰 통과 작은 통, 아래 축에는 같은 크기 풀리 넷이 있어요. 바깥 두 풀리는 축 위에서 헛돌고 안쪽 두 풀리만 축을 돌려요. "
              "벨트 두 줄 가운데 늘 하나만 고정 풀리에 걸려 아래 축을 돌려요. 작은 통 벨트가 고정 풀리에 걸리면 느리게(약 0.47 배), 큰 통 벨트가 걸리면 같은 빠르기(1 배)로 돌아요.",
    lego=[("frame11x15", 2, "받침(세움)"), ("axle9", 4, "위 축·아래 축·두 틀 아래 잇기 2"), ("half_bush", 8, "풀리 묶음 양 끝 4 + 축 앞·뒤 끝 4"),
          ("bush", 4, "아래 잇는 축 바깥"), ("beam2", 2, "손잡이 팔·아래 축 표시 팔"), ("pin3", 2, "손잡이·표시"),
          ("band_yellow", 2, "벨트 두 줄")],
    steps=[
        "11×15 틀(하늘색) 두 개를 짧은 변이 아래로 가게 세워 40 mm(5칸) 떨어지게 마주 놓고, 아랫변 1번·11번 구멍을 9칸 축(연회색)으로 이어요(바깥에 부시). 두 틀이 이어져 바닥이 넓어지니 넘어지지 않아요. 왼변 구멍은 아래부터 1~15번이고, 홀수 번만 앞뒤로 뚫려 있어요.",
        "아래 축(틀 왼변 5번): 9칸 축을 반 부시 → 뒤 틀 → 반 부시 → 헐거운 풀리 LR(출력) → 901 큰 FR → 901 큰 FL → 헐거운 풀리 LL(출력) → 반 부시 → 앞 틀 → 2칸 빔(십자 구멍) → 반 부시 차례로(뒤 끝도 반 부시) 꿰어요. 2칸 빔 둥근 구멍에 3칸 핀(파랑) = 표시.",
        "위 축(틀 왼변 11번, 아래 축보다 6칸 위): 같은 차례로 901 작은 것 2개(오른쪽 = 뒤) → 901 큰 것 2개(앞)를 꿰고, 앞 끝 2칸 빔 둥근 구멍에 3칸 핀 = 손잡이. 큰 둘이 「큰 통」, 작은 둘이 「작은 통」이에요.",
        "느림: 노랑 고무줄 하나를 큰 통 앞 홈 ↔ LL(헐거움)에, 다른 하나를 작은 통 앞 홈 ↔ FR(고정)에 걸어요. 손잡이를 10 바퀴 돌리며 표시가 몇 바퀴 도는지 세요.",
        "빠름: 두 고무줄을 손으로 함께 뒤쪽 홈으로 한 칸 옮겨요(큰 통 ↔ FL 고정, 작은 통 ↔ LR 헐거움). 다시 10 바퀴 돌려 세어 봐요.",
    ],
    ask=["느릴 때 큰 통에 걸린 벨트는 무엇을 돌리고 있나요? 왜 그 벨트를 떼지 않고 헐거운 풀리에 걸어 둘까요?",
         "작은 통을 더 작게 하면 느린 빠르기는 어떻게 될까요? 위 통 둘을 같은 크기로 하면 어떻게 될까요?"],
    note="헐거운 큰 풀리 2개를 눕혀 뽑아요(지지대 없이, 홈 벽 45°). 축에 끼워 손가락으로 튕겨 잘 헛도는지 봐요. 901 큰 도르래 4개·작은 도르래 2개는 공용 부품.",
    common=["901"],
    simplify=["판화의 위 통은 한 덩어리 긴 통이지만, 901 도르래 두 개를 한 축에 나란히 끼워 홈 둘 달린 통으로 썼어요. 벨트는 이 홈에서 옆 홈으로 손으로 옮겨 걸어요.",
              "판화의 평벨트 대신 상자 노랑 고무줄(Ø33)을 늘여 벨트로 썼어요. 빠르기 비는 홈 바닥 + 고무줄 굵기로 셈해요(작은 통 7.1 ÷ 큰 풀리 15.1).",
              "판화에서 작은 통 : 큰 통 지름 비는 약 0.57 인데 901 도르래로는 0.47 이에요. 느림·빠름의 차례는 그대로예요.",
              "책의 벨트 옮기개(포크)는 판화에 없어 넣지 않았어요. 손으로 두 벨트를 함께 옮겨요."],
)


# ═════════════ 그림 ═════════════
BELT_COL = "#7c2d12"


def front(f, ox, oy, s, title):
    f.at(ox, oy, s)
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, left, dx=-7.0, dy=-1.2, every=1)
    for x in (0, 80):
        f.lego(Point(x, 0).buffer(3.6, 32), "bush", 0.9, 0.8)
        f.axle(x, 0, 0, key="axle9")
    for (cx, cy), kind in ((UP, "b"), (LOW, "b")):
        g = Point(cx, cy).buffer(R_OUT[kind], 96).difference(P.cross_hole(cx, cy))
        f.printed(g, 0.95)
        f.path(Point(cx, cy).buffer(R_OUT[kind] - CM.PUL_DEPTH, 96), "none", LC.PRINT_STROKE, 0.7, dash="3 2")
    f.path(Point(UP[0], UP[1]).buffer(R_OUT["s"], 64), "none", LC.PRINT_STROKE, 0.9, dash="2 2")
    f.axle(UP[0], UP[1], 0, key="axle9")
    f.axle(LOW[0], LOW[1], 0, key="axle9")
    # 손잡이 팔(2칸 빔)과 표시 팔
    for (cx, cy), nm in ((UP, "손잡이"), (LOW, "표시")):
        g, pts = beam(2, cx, cy, 0)
        f.lego(g, "beam2", 0.85)
        f.pin(pts[1][0], pts[1][1], "pin3")
        f.label(pts[1][0], pts[1][1], pts[1][0] + 24, cy + 6, nm, "start")
    f.label(UP[0] + R_OUT["b"] * 0.7, UP[1] + R_OUT["b"] * 0.7, 30, UP[1] + 30, "위 축(11번): 큰 통·작은 통", "start")
    f.label(LOW[0] + R_OUT["b"] * 0.7, LOW[1] - R_OUT["b"] * 0.7, 30, LOW[1] - 22, "아래 축(5번): 풀리 넷", "start")
    f.arc_arrow(UP[0], UP[1], R_OUT["b"] + 5, 150, 60)
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + s * 12, title, "t", px=True)


def side(f, ox, oy, s, state, title):
    """옆에서 본 모습(왼쪽 = 앞 틀, 오른쪽 = 뒤 틀). 가로 = 깊이 z, 세로 = 높이 y"""
    f.at(ox, oy, s)
    for z0 in (-FT, GAP):
        f.lego(box(z0, -3.6, z0 + FT, 14 * STUD + 3.6), "frame11x15", 0.35, 0.8, dash="4 2")
    f.text(-FT / 2, -10, "앞 틀", "s")
    f.text(GAP + FT / 2, -10, "뒤 틀", "s")
    for cy in (UP[1], LOW[1]):
        f.lego(box(-2 * FT - HB, cy - 1.2, -2 * FT - HB + AX9, cy + 1.2), "axle9", 0.6, 0.6)
        for z0 in (-2 * FT - HB, GAP + FT):
            f.lego(box(z0, cy - 3.6, z0 + HB, cy + 3.6), "half_bush", 0.9, 0.8)
        f.lego(box(-2 * FT, cy - 3.6, -FT, cy + 3.6), "beam2", 0.85, 0.8)
        for z0 in (0, GAP - HB):
            f.lego(box(z0, cy - 3.6, z0 + HB, cy + 3.6), "half_bush", 0.9, 0.8)
    for k in range(4):
        z0 = HB + T * k
        ru = R_OUT[UPPER[k]]
        f.printed(box(z0, UP[1] - ru, z0 + T, UP[1] + ru), 0.95)
        loose = LOWER[k][1] == "헐거움"
        f.printed(box(z0, LOW[1] - R_OUT["b"], z0 + T, LOW[1] + R_OUT["b"]), 0.95, "hp2" if loose else "hp")
        f.text(z0 + T / 2, LOW[1] - R_OUT["b"] - 6, LOWER[k][0], "s")
        f.text(z0 + T / 2, LOW[1] - R_OUT["b"] - 12, "헛돎" if loose else "고정", "s", color="#6b7280" if loose else "#b91c1c")
    sp = []
    for side_i, slot in enumerate(STATES[state]):
        z = SLOT[slot]
        ru = R_BELT[UPPER[slot]]
        f.path(box(z - 2.2, LOW[1] - R_BELT["b"], z + 2.2, UP[1] + ru), BELT_COL, "#431407", 0.8, 0.55)
        live = LOWER[slot][1] == "고정"
        f.text(z + 3.5, (UP[1] + LOW[1]) / 2 + (5 if side_i else -5), "돌림" if live else "헛돎", "s", "start", color="#b91c1c" if live else "#6b7280")
    f.text(HB + T, UP[1] + R_OUT["b"] + 5, "큰 통", "s")
    f.text(HB + 3 * T, UP[1] + R_OUT["b"] + 5, "작은 통", "s")
    X, _ = f.xy(GAP / 2, 0)
    f.text(X, f.oy + s * 22, title, "t", px=True)
    v = lower_speed(state)[0]
    f.text(X, f.oy - s * (14 * STUD + 10), f"아래 축 = 위 축 × {v:.2f}", "s", px=True)


def draw():
    out = []
    rows = {r[0]: r for r in check()}
    f = Fig(900, 590)
    f.text(20, 32, "060 벨트 두 단 속도 — 헐거운 큰 풀리(출력 2개)와 두 상태", "h", "start", px=True)
    f.at(120, 220, 3.0)
    g = loose_plan()
    f.printed(g)
    f.dimension(-16, -22, 16, -22, "Ø32", (0, 14))
    f.text(0, 24, "헐거운 큰 풀리(둥근 구멍 Ø5.1)", "s")
    f.at(120, 360, 3.0)
    f.printed(box(-16, 0, 16, T))
    f.path(CM.pulley_profile(16), "none", LC.PRINT_STROKE, 0.8, dash="2 2")
    f.dimension(-20, 0, -20, T, "7.8", (-18, 4))
    f.text(0, -8, "옆 단면(901 큰 것과 같은 홈)", "s")
    side(f, 330, 470, 2.8, "느림", "느림(판화의 순간)")
    side(f, 620, 470, 2.8, "빠름", "빠름(두 벨트를 한 칸 옮김)")
    para(f, 20, 420, [
        "느림: " + rows["느림 빠르기 비"][2] + ".",
        "빠름: " + rows["빠름 빠르기 비"][2] + ".",
        "058·059 와 다른 점: 기어가 없고 벨트가 두 줄이에요. 두 벨트가 함께 옮겨 가서 늘 한 줄은 헛돌고 한 줄만 아래 축을 돌려요.",
    ], 270)
    out.append(f.save("060-parts.svg", "060 벨트 두 단 속도 부품과 두 상태"))

    f = Fig(900, 890)
    f.text(20, 32, "060 조립 — 앞에서 본 모습(왼쪽)과 옆에서 본 꿰는 차례(오른쪽)", "h", "start", px=True)
    front(f, 190, 450, 3.2, "앞에서 본 모습(틀 왼변 구멍 번호)")
    side(f, 600, 450, 3.0, "느림", "옆에서: 축에 꿰는 차례(왼쪽이 앞)")
    y = para(f, 20, 548, [
        "두 축 모두: 9칸 축 = 반 부시 · 앞 틀 · 2칸 빔(손잡이/표시) 앞쪽, 그 안쪽에 반 부시 · 풀리 넷 · 반 부시, 뒤 틀 · 반 부시 차례예요.",
        "아래 축 풀리 차례(앞에서): LL 헐거움(출력) · FL 고정(901 큰) · FR 고정(901 큰) · LR 헐거움(출력). 위 축: 901 큰 · 901 큰 · 901 작은 · 901 작은.",
        "벨트(노랑 고무줄) 길이: " + rows["벨트 길이와 늘어남"][2] + ".",
    ], 860)
    f.table(20, max(y, 640) + 6, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "헐거운 큰 풀리", "2개", loose_plan()), ("print", "901 큰 도르래", "4개", CM.pulley_plan("big")),
             ("print", "901 작은 도르래", "2개", CM.pulley_plan("small"))])
    out.append(f.save("060-assembly.svg", "060 벨트 두 단 속도 조립 그림"))
    return out


# ═════════════ 조립 자리의 입체(단계 그림·겹침 검사) ═════════════
_TO_Y = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]       # 도르래 제 축(z) → 틀 y (돌림, 거울 아님)


def pulley_at(kind, k, z):
    """도르래 하나를 칸 k(0~3, 앞에서부터)·높이 z(아래 축 32, 위 축 80) 자리에.
    kind: "big"·"small"(901 공용) / "loose"(060 헐거운 큰 풀리)"""
    m = loose_pulley() if kind == "loose" else CM.pulley(kind)
    return m.transform(CM.mat(_TO_Y, (0.0, Y_SLOT[k][0], z)))


def lower_kinds():
    return ["loose" if h == "헐거움" else "big" for _, h in LOWER]


def upper_kinds():
    return ["big" if u == "b" else "small" for u in UPPER]


def inserts():
    """틀 구멍에 꽂는 것 — 두 틀 모두 (이름, 자리, 꽂는 방향)"""
    one = [("아래 잇는 축 왼쪽", ("아랫변", 1), "y"), ("아래 잇는 축 오른쪽", ("아랫변", 11), "y"),
           ("아래 축", ("왼변", 5), "y"), ("위 축", ("왼변", 11), "y")]
    return [(FRAME, "앞 틀 ", one), (FRAME_B, "뒤 틀 ", one)]


def holes_row():
    bad, n = [], 0
    for F, tag, lst in inserts():
        bad += [tag + b for b in F.check(lst)]
        n += len(lst)
    return ("두 틀 모두 축을 앞뒤로 뚫린 구멍에만 꽂음(holes.py)", not bad, "; ".join(bad) if bad else f"{n}곳 모두 맞음(왼변 5·11번, 아랫변 1·11번)")


def _yax(x, z, y0, y1, r=None, r_in=None):
    p0, p1 = (x, y0, z), (x, y1, z)
    if r is None:
        return S.axle(p0, p1)
    return S.tube(p0, p1, r, r_in) if r_in else S.cylinder(p0, p1, r)


def _beam2(z):
    """2칸 빔(십자 구멍이 축, 둥근 구멍이 +x 쪽 8 mm) — 그림·검사 자세"""
    b = S.box((-4.0, Y_ARM[0], z - 3.6), (STUD + 4.0, Y_ARM[1], z + 3.6))
    return b - _yax(0.0, z, Y_ARM[0] - 1, Y_ARM[1] + 1, 2.4) - _yax(STUD, z, Y_ARM[0] - 1, Y_ARM[1] + 1, 2.45)


@lru_cache(None)
def solids():
    out = [("앞 틀", S.frame(FRAME)), ("뒤 틀", S.frame(FRAME_B))]
    for x in FOOT_X:
        out += [(f"아래 잇는 축 x{x:.0f}", _yax(x, 0.0, *Y_FOOT_AX)),
                (f"부시 앞 x{x:.0f}", _yax(x, 0.0, -2 * FT, -FT, 3.6, 2.45)), (f"부시 뒤 x{x:.0f}", _yax(x, 0.0, GAP + FT, GAP + 2 * FT, 3.6, 2.45))]
    for nm, z, kinds in (("아래", LOW[1], lower_kinds()), ("위", UP[1], upper_kinds())):
        out.append((f"{nm} 9칸 축", _yax(0.0, z, *Y_AX)))
        for k, yy in enumerate((Y_HBO_F, Y_HBI_F, Y_HBI_B, Y_HBO_B)):
            out.append((f"{nm} 반 부시 {k + 1}", _yax(0.0, z, *yy, 3.6, 2.45)))
        out.append((f"{nm} 2칸 빔", _beam2(z)))
        out.append((f"{nm} 3칸 핀", _yax(STUD, z, Y_ARM[0] - 2 * STUD, Y_ARM[1], 2.4)))
        for k, kd in enumerate(kinds):
            out.append((f"{nm} 풀리 {k + 1}({kd})", pulley_at(kd, k, z)))
    return out


def overlaps():
    """모든 짝의 겹친 부피. 십자 구멍 도르래·2칸 빔은 축과 겹쳐 보이므로(십자 구멍) 뺀다"""
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if "9칸 축" in a + b and a.split()[0] == b.split()[0] and ("(big)" in a + b or "(small)" in a + b):
                continue
            v, hit = S.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.1f}")
    return bad, worst, n


# ═════════════ 검사 ═════════════
@lru_cache(None)
def check():
    slow, fast = lower_speed("느림"), lower_speed("빠름")
    lb = belt_len(R_BELT["b"], R_BELT["b"], CC)
    ls = belt_len(R_BELT["b"], R_BELT["s"], CC)
    stack_in = 2 * HB + 4 * T
    ax_front = HB + FT + FT        # 앞 끝 반 부시 + 2칸 빔 + 앞 틀(레고 두께 8)
    ax_total = ax_front + GAP + FT + HB    # + 뒤 틀 + 반 부시
    zgap = (GAP - stack_in)
    gap_pp = CC - 2 * R_OUT["b"]
    bottom_clear = LOW[1] - R_OUT["b"] - 3.6
    top_clear = 14 * STUD - 3.6 - (UP[1] + R_OUT["b"])
    on_grid = all(c[0] == 0 and c[1] % STUD == 0 and 0 < c[1] < 14 * STUD for c in (UP, LOW))
    wall = (CM.PUL_R["big"] - CM.PUL_DEPTH) - P.PIN_D / 2
    used = dict(frame11x15=2, axle9=4, half_bush=8, bush=4, beam2=2, pin3=2, band_yellow=2)
    over = [k for k, n in used.items() if n > LC.LEGO[k][2]]
    bad_ov, worst_ov, nov = overlaps()
    lows = [m.bounding_box()[2] for nm, m in solids() if "틀" not in nm]
    foot_d = (GAP + 2 * FT) - 0.0
    return [
        holes_row(),
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.2f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("서 있음: 두 틀이 아래 잇는 축 둘로 묶여 바닥이 넓음, 다른 부품은 책상에 안 닿음", min(lows) > DESK and foot_d >= 50,
         f"바닥(두 틀 아랫변) 앞뒤 {foot_d:.0f} mm × 좌우 {FOOT_X[1] + FT:.0f} mm, 가장 낮은 부품 z {min(lows):.1f} > 책상 {DESK:.0f}"),
        ("느림 빠르기 비", len(slow) == 1 and abs(slow[0] - R_BELT["s"] / R_BELT["b"]) < 1e-9,
         f"왼 벨트는 헐거운 LL 에서 헛돌고, 오른 벨트(작은 통 {R_BELT['s']:.1f} → 고정 FR {R_BELT['b']:.1f})만 돌림 → 위 축 1 바퀴에 아래 축 {slow[0]:.3f} 바퀴(10 바퀴에 {10 * slow[0]:.1f})"),
        ("빠름 빠르기 비", len(fast) == 1 and abs(fast[0] - 1) < 1e-9,
         f"오른 벨트는 헐거운 LR 에서 헛돌고, 왼 벨트(큰 통 {R_BELT['b']:.1f} → 고정 FL {R_BELT['b']:.1f})만 돌림 → {fast[0]:.3f} 바퀴. 빠름 ÷ 느림 = {fast[0] / slow[0]:.2f}"),
        ("두 벨트가 함께 한 칸씩", all(b - a == 1 for a, b in zip(STATES["느림"], STATES["빠름"])), "느림 (LL, FR) → 빠름 (FL, LR): 두 벨트 모두 뒤쪽으로 7.8 mm(한 홈)"),
        ("벨트가 홈 면에서 벗어나는 각", True, "위·아래 홈 가운데 z 가 같음(" + ", ".join(f"{z:.1f}" for z in SLOT) + ") → 벨트가 홈에 곧게 들어감, 벗어난 각 0°"),
        ("벨트 길이와 늘어남", lb / BAND_LOOP < 2.2 and ls / BAND_LOOP < 2.2,
         f"큰 통–큰 풀리 {lb:.0f} mm(고무줄 둘레 {BAND_LOOP:.0f} 의 {lb / BAND_LOOP:.2f}배), 작은 통–큰 풀리 {ls:.0f} mm({ls / BAND_LOOP:.2f}배) — 늘 팽팽함"),
        ("풀리끼리 겹치지 않음(앞에서)", gap_pp >= 4, f"위·아래 큰 풀리 테 사이 {gap_pp:.0f} mm(축 사이 {CC:.0f} = 5칸)"),
        ("풀리가 틀·아래 잇는 축에 닿지 않음", bottom_clear >= 4 and top_clear >= 4, f"아래 풀리 ~ 아랫변 {bottom_clear:.1f} mm, 위 풀리 ~ 윗변 {top_clear:.1f} mm"),
        ("풀리 묶음이 두 틀 사이에 들어감", 0 < zgap <= 1.2, f"반 부시 4 + 풀리 7.8 × 4 + 반 부시 4 = {stack_in:.1f} ≤ {GAP:.0f}, 남는 틈 {zgap:.1f} mm(헐거운 풀리가 옆 풀리에 꽉 끼지 않음)"),
        ("9칸 축 길이", ax_total <= AX9, f"반 부시 4 + 2칸 빔 8 + 앞 틀 8 + 사이 40 + 뒤 틀 8 + 반 부시 4 = {ax_total:.1f} ≤ {AX9:.0f}"),
        ("축 자리가 레고 구멍 위", on_grid, f"아래 축 (0, {LOW[1]:.0f}) = 틀 왼변 5번, 위 축 (0, {UP[1]:.0f}) = 11번(둘 다 앞뒤로 뚫린 홀수 번)"),
        ("헐거운 풀리 살 두께", wall >= 2.0, f"홈 바닥 반지름 {CM.PUL_R['big'] - CM.PUL_DEPTH:.1f} − 구멍 반지름 {P.PIN_D / 2:.2f} = {wall:.1f} mm, 홈 양옆 테 {CM.PUL_LIP:.1f} mm"),
        ("상자 수량 안", not over, ", ".join(f"{k} {n}/{LC.LEGO[k][2]}" for k, n in used.items())),
    ]
