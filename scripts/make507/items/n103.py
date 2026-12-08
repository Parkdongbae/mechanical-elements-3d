# 103 나사로 미는 슬라이드 — 두 틀 사이에 가로로 누운 이송 나사(공용 904 나사 막대 + 레고 축)를 손잡이로 돌리면,
# 나사에 물린 슬라이드(공용 904 너트, 너트를 겸함)가 두 안내 축(레일)을 따라 곧게 밀려 간다. 나사 한 바퀴에 슬라이드는 4 mm.
# 설계표: docs/mm507-sheets/103.md (책: 오른나사, 슬라이드 발이 레일을 걸터타 돌지 못함, 4바퀴 갔다 4바퀴 돌아옴)
# 새로 뽑는 부품 없음: 나사 막대와 너트는 공용 904.
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 56 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
#     나사 축 = 윗변 3번 (16,48), 안내 축 = 윗변 1·5번 (0,48)·(32,48). 축 방향 z: 앞 틀(손잡이 쪽) 안쪽 면이 0.
import math

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 103
NAME = "나사로 미는 슬라이드"

SCREW = (16.0, 48.0)
GUIDES = [(0.0, 48.0), (32.0, 48.0)]
HB = 4.0
GAP = CM.SC_LEN + 2 * HB                 # 두 틀 안쪽 면 사이 56
ROD_Z = (HB, HB + CM.SC_LEN)             # 나사 막대 4 ~ 52
S0 = ROD_Z[0]                            # 슬라이드(너트) 앞면 처음 자리
S_END = ROD_Z[1] - T                     # 슬라이드가 갈 수 있는 끝 44.2
TURNS = (S_END - S0) / CM.SC_P           # 10.05 바퀴


def slide_z(turns):
    """손잡이 쪽(앞 틀 바깥)에서 볼 때 반시계로 돌린 바퀴 수 → 슬라이드 앞면 z(오른나사: 반시계 = 멀어짐)"""
    return S0 + CM.SC_P * turns


PARTS = []   # 새로 뽑는 부품 없음(공용 904)

GUIDE = dict(
    principle="이송 나사는 제자리에서 돌기만 해요. 나사에 물린 슬라이드(너트)는 양 귀가 안내 축(레일)에 꿰여 있어 같이 돌지 못하고, "
              "나사산에 밀려 레일을 따라 곧게 가요. 나사 한 바퀴에 슬라이드는 4 mm. 손잡이를 반대로 돌리면 되돌아와요.",
    lego=[("frame5x7", 2, "양쪽 기둥"), ("axle12", 1, "나사 축"), ("axle11", 2, "안내 축(레일)"), ("half_bush", 6), ("gear12", 1, "손잡이")],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 윗변 구멍은 왼쪽부터 1~5번이에요.",
        "공용 904 너트(슬라이드)를 공용 904 나사 막대에 한쪽 끝까지 돌려 끼워 두어요.",
        "11칸 축(노랑) 두 개를 앞 틀 윗변 1번·5번 → 너트의 두 귀 구멍 → 뒤 틀 윗변 1번·5번으로 꿰고, 축 끝마다 틀 바깥에 반 부시(노랑)를 끼워요(레일).",
        "12칸 축(빨강)에 12이 기어(검정) 손잡이를 끼우고, 앞 틀 윗변 3번 → 반 부시 → 904 나사 막대(너트가 끼워진 것) → 반 부시 → 뒤 틀 윗변 3번 → 반 부시 순으로 꿰어요.",
        "손잡이를 앞에서 볼 때 반시계로 돌리면 슬라이드가 뒤 틀 쪽으로, 시계로 돌리면 앞으로 와요. 몇 바퀴에 몇 mm 가는지 재어 봐요.",
    ],
    ask=["손잡이를 10바퀴 돌리면 슬라이드는 몇 mm 갈까요? 레일이 없다면 슬라이드는 어떻게 움직일까요?",
         "나사의 피치가 2 mm 라면 같은 거리를 가는 데 손잡이를 몇 바퀴 돌려야 할까요? 그때 미는 힘은 어떻게 될까요?"],
    note="새로 뽑을 것은 없어요. 공용 904 나사 막대 1개와 너트 1개를 세워서(축이 위아래) 뽑아 써요.",
    common=["904"],
    simplify=["책의 T자 슬라이드는 발이 아래 레일을 걸터타서 돌지 못해요. 여기서는 904 너트가 슬라이드를 겸하고, 너트의 두 귀가 나사 양옆의 안내 축(레일) 두 개에 꿰여 돌지 못해요.",
              "책은 ㄴ자 틀의 기둥 하나가 나사를 받치고 오른쪽 끝은 그냥 두었지만, 여기서는 틀 두 개가 나사 양 끝을 받쳐요.",
              "책은 4바퀴 갔다 4바퀴 돌아오지만 여기서는 슬라이드가 막대 끝까지 약 10바퀴(40 mm) 갈 수 있어요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _top(f, turns, ghost=False):
    """위에서 본 모습: 가로 = 축 방향 z, 세로 = 틀 가로 x(0~32)"""
    op = 0.35 if ghost else 1.0
    if not ghost:
        for z0 in (-T, GAP):
            f.lego(box(z0, -3.6, z0 + T, 32 + 3.6), "frame5x7", 0.95)
        for gx, _ in GUIDES:
            f.lego(box(-T - HB, gx - 2.4, GAP + T + HB, gx + 2.4), "axle11", 1.0, 0.8)
            for zz in (-T - HB, GAP + T):
                f.lego(box(zz, gx - 3.6, zz + HB, gx + 3.6), "half_bush", 1.0, 0.8)
        f.lego(box(-T - 2 * T, SCREW[0] - 2.4, GAP + T + HB, SCREW[0] + 2.4), "axle12", 1.0, 0.8)
        f.lego(box(-T - T - 0.2, SCREW[0] - 7.5, -T - 0.2, SCREW[0] + 7.5), "gear12", 1.0, 0.9)
        for zz in (0, ROD_Z[1], GAP + T):
            f.lego(box(zz, SCREW[0] - 3.6, zz + HB, SCREW[0] + 3.6), "half_bush", 1.0, 0.8)
        f.printed(mv(_rod_side(), ROD_Z[0], SCREW[0]), 1.0, "hp2")
    z = slide_z(turns)
    f.printed(box(z, -5.05, z + T, 32 + 5.05), op)


def _end(f):
    """앞 틀을 바깥(손잡이 쪽)에서 본 모습"""
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(mv(CM.nut_plan_outer(), *SCREW), 0.55)
    f.lego(Point(*SCREW).buffer(7.5, 32), "gear12", 0.9)
    for gx, gy in GUIDES:
        f.axle(gx, gy, 0, key="axle11")
    f.axle(*SCREW, 0, key="axle12")
    hole_numbers(f, top, dy=6.0)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)


def draw():
    out = []
    f = Fig(820, 470)
    f.text(20, 32, "103 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 904 나사 막대 + 너트 = 슬라이드)", "h", "start", px=True)
    f.at(70, 150, 5.0)
    f.printed(_rod_side())
    f.dimension(0, -8.5, CM.SC_LEN, -8.5, f"길이 {CM.SC_LEN:.0f}", (0, 15))
    f.text(CM.SC_LEN / 2, 10, "공용 904 나사 막대 — 1개 (지름 12, 피치 4, 오른나사)", "s")
    f.at(560, 150, 4.0)
    f.printed(CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 96)))
    f.dimension(-CM.NUT_EAR, -13, CM.NUT_EAR, -13, "귀 구멍 사이 32 = 4칸", (0, 15))
    f.text(0, 15, "공용 904 너트 = 슬라이드 — 1개", "s")
    notes(f, 300, ["나사 한 바퀴 = 나사산 한 칸 = 슬라이드 4 mm.",
                   f"슬라이드가 갈 수 있는 길: 막대 {CM.SC_LEN:.0f} − 너트 두께 {T} = {S_END - S0:.1f} mm = {TURNS:.1f}바퀴.",
                   "너트 양 귀 구멍(Ø5.1) 사이 32 mm = 틀 윗변 1번·5번 구멍 사이 → 안내 축(레일) 두 개가 지나요.",
                   "새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("103-parts.svg", "103 나사로 미는 슬라이드 부품 그림"))

    f = Fig(880, 800)
    f.text(20, 32, "103 조립 — 위: 위에서 본 모습(진한 슬라이드 = 처음, 흐린 것 = 5바퀴 뒤)", "h", "start", px=True)
    f.at(250, 300, 4.0)
    _top(f, 5, ghost=True)
    _top(f, 0)
    f.line(slide_z(0) + T / 2, -12, slide_z(5) + T / 2, -12, "arr", False, True)
    f.text((slide_z(0) + slide_z(5)) / 2 + T / 2, -17.5, "5바퀴에 20 mm", "s")
    f.label(-T - T / 2, SCREW[0] + 7.5, -30, 44, "12이 기어 손잡이", "end")
    f.label(-T / 2, 36, -12, 50, "앞 틀(세움)", "end")
    f.label(GAP + T / 2, 36, GAP + 16, 50, "뒤 틀", "start")
    f.label(30, SCREW[0] + 4, 30, 50, "904 나사 막대", "middle")
    f.label(slide_z(0) + T, 34, 14, -26, "슬라이드 = 904 너트", "end")
    f.label(GAP - 8, 0, GAP + 18, -16, "안내 축(레일) = 윗변 1·5번", "start")
    f.text(20, 430, "아래: 앞 틀을 바깥(손잡이 쪽)에서 본 모습 — 구멍 번호대로 꽂아요", "t", "start", px=True)
    f.at(130, 700, 4.0)
    _end(f)
    f.label(16, 48 + 7.5, 46, 64, "나사 축 = 윗변 3번(12칸 축)", "start")
    f.label(32, 48, 46, 48, "안내 축 = 윗변 1·5번(11칸 축)", "start")
    f.label(26, 40, 46, 32, "슬라이드(너트, 뒤쪽)", "start")
    y = notes(f, 740, ["나사 축 차례(손잡이부터): 12이 기어 → 앞 틀 → 반 부시 → 904 나사 막대 → 반 부시 → 뒤 틀 → 반 부시.",
                       "안내 축 두 개: 반 부시 → 앞 틀 → 너트 귀 → 뒤 틀 → 반 부시."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "904 나사 막대", "1개(공용)", _rod_side()), ("print", "904 너트(슬라이드)", "1개(공용)", CM.nut_plan_outer())])
    out.append(f.save("103-assembly.svg", "103 나사로 미는 슬라이드 조립 그림"))
    return out


def check():
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    per_turn = slide_z(1) - slide_z(0)
    ear_ok = all(abs(abs(x - SCREW[0]) - CM.NUT_EAR) < 1e-9 and y == SCREW[1] for x, y in GUIDES)
    axle12 = T + T + GAP + T + HB + 0.2
    axle11 = HB + T + GAP + T + HB
    nut_ground = SCREW[1] + 3.6 - 10.0      # 너트 몸통 아래 끝 높이(틀이 탁자에 섬)
    return [
        ("나사 한 바퀴에 슬라이드가 가는 거리 = 피치", abs(per_turn - CM.SC_P) < 1e-9, f"{per_turn:.1f} mm"),
        ("슬라이드가 갈 수 있는 길과 바퀴 수", TURNS >= 9.5, f"{S_END - S0:.1f} mm = {TURNS:.1f}바퀴"),
        ("나사산 틈(904 막대 ↔ 너트)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("너트 귀 구멍 = 윗변 1·5번(나사에서 ±16)", ear_ok, f"귀 사이 {2 * CM.NUT_EAR:.0f} mm = 4칸"),
        ("안내 축이 귀 구멍에서 미끄러짐", (P.PIN_D - 4.8) / 2 > 0, f"한쪽 틈 {(P.PIN_D - 4.8) / 2:.2f} mm"),
        ("나사 막대가 두 틀 사이에 갇힘(반 부시)", abs(GAP - (CM.SC_LEN + 2 * HB)) < 1e-9, f"틀 사이 {GAP:.0f} = 막대 {CM.SC_LEN:.0f} + 반 부시 둘"),
        ("슬라이드가 탁자에 닿지 않음", nut_ground > 3, f"나사 축 높이 {SCREW[1] + 3.6:.1f} − 너트 반지름 10 = {nut_ground:.1f} mm"),
        ("손잡이가 안내 축에 닿지 않음", 16 - 7.5 - 2.4 >= 1, f"{16 - 7.5 - 2.4:.1f} mm"),
        ("12칸 축 길이", axle12 <= 12 * STUD, f"{axle12:.1f} ≤ 96 mm"),
        ("11칸 축 길이", axle11 <= 11 * STUD, f"{axle11:.1f} ≤ 88 mm"),
    ]
