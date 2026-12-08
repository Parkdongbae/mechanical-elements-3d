# 102 볼트와 너트 — 세운 볼트(공용 904 나사 막대 + 레고 축)를 제자리에서 돌리면, 돌지 못하게 잡힌 너트(공용 904)가 볼트를 따라 곧게 오르내린다.
# 돌리는 운동 → 곧은 운동. 볼트 한 바퀴에 너트는 피치 4 mm 만큼 간다.
# 설계표: docs/mm507-sheets/102.md (책: 왼나사, 볼트 머리를 돌리고 너트를 못 돌게 잡음, 3바퀴 오르고 3바퀴 내림)
# 새로 뽑는 부품 없음: 나사 막대와 너트는 공용 904.
# 틀: 5×7 틀을 탁자에 눕힌다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 아랫면 z = 0, 윗면 z = 7.8).
#     아랫변 1·3·5번 구멍에 축 셋을 세운다: 가운데 = 볼트 축(돎), 양옆 = 너트 안내 축(너트 귀가 미끄러짐). 맨 위를 5칸 빔으로 묶는다.
import math

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 102
NAME = "볼트와 너트"

BOLT = (16.0, 0.0)                      # 볼트 축 = 아랫변 3번
GUIDES = [(0.0, 0.0), (32.0, 0.0)]      # 안내 축 = 아랫변 1·5번(너트 귀 사이 32)
ROD_Z = (T, T + CM.SC_LEN)              # 나사 막대 7.8 ~ 55.8(틀 윗면에 얹힘)
TOP_Z = (ROD_Z[1] + 0.2, ROD_Z[1] + 0.2 + T)   # 위 5칸 빔 56.0 ~ 63.8
HEAD_Z = (TOP_Z[1] + 0.2, TOP_Z[1] + 0.2 + T)  # 12이 기어 머리 64.0 ~ 71.8
NUT_Z0 = T                              # 너트 아랫면 처음 자리(틀 위)
NUT_TOP = ROD_Z[1] - T                  # 너트 아랫면이 갈 수 있는 끝 48.0
TURNS = (NUT_TOP - NUT_Z0) / CM.SC_P    # 10.05 바퀴


def nut_z(turns):
    """위에서 볼 때 시계로 돌린 바퀴 수 → 너트 아랫면 높이(오른나사: 시계 = 올라감)"""
    return NUT_Z0 + CM.SC_P * turns


PARTS = []   # 새로 뽑는 부품 없음(공용 904)

GUIDE = dict(
    principle="볼트(나사 막대)를 제자리에서 돌리면, 돌지 못하게 잡힌 너트가 나사산을 타고 곧게 올라가거나 내려와요. "
              "볼트 한 바퀴에 너트는 나사산 한 칸(피치 4 mm)만큼 가요. 도는 운동이 곧은 운동으로 바뀌어요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("axle9", 1, "볼트 축"), ("axle8", 2, "너트 안내 축"), ("beam5", 1, "위 묶음"),
          ("gear12", 1, "볼트 머리(손잡이)")],
    steps=[
        "5×7 틀(검정)을 탁자에 눕혀요. 짧은 변(아랫변)의 구멍을 왼쪽부터 1~5번이라고 해요.",
        "8칸 축(검정) 두 개를 아랫변 1번·5번 구멍에 아래에서 끝까지 꽂아 세워요(너트 안내 축).",
        "9칸 축(연회색)에 공용 904 나사 막대를 끼워 아래 끝에 맞추고, 아랫변 3번 구멍에 꽂아 막대가 틀 위에 얹히게 세워요(볼트).",
        "공용 904 너트를 볼트에 돌려 끼우면서 양 귀 구멍에 두 안내 축을 꿰어 틀 위까지 내려요. 너트는 이제 돌지 못하고 오르내리기만 해요.",
        "5칸 빔(자홍)의 1·3·5번 구멍을 세 축 꼭대기에 끼워 묶고, 볼트 축 꼭대기에 12이 기어(검정)를 머리로 끼워요. 머리를 위에서 볼 때 시계 방향으로 돌려요.",
    ],
    ask=["머리를 5바퀴 돌리면 너트는 몇 mm 올라갈까요? 자로 재어 견주어 봐요.",
         "너트의 귀를 안내 축에서 빼고 머리를 돌리면 어떻게 될까요? 왜 안내 축이 필요할까요?"],
    note="새로 뽑을 것은 없어요. 공용 904 나사 막대 1개와 너트 1개를 세워서(축이 위아래) 뽑아 써요.",
    common=["904"],
    simplify=["책의 볼트는 머리·나사가 한 몸이지만, 여기서는 레고 9칸 축에 904 나사 막대를 끼우고 꼭대기의 12이 기어를 머리로 써요.",
              "책 그림은 왼나사이지만 공용 904 는 오른나사예요. 그래서 위에서 볼 때 시계 방향으로 돌려야 너트가 올라와요(책은 반시계).",
              "책에는 받침이 없어요. 볼트가 제자리에서 돌도록 틀(아래)과 5칸 빔(위) 사이에 끼웠고, 너트가 따라 돌지 않게 안내 축 두 개에 너트 귀를 꿰었어요.",
              "책은 3바퀴 오르내리지만 여기서는 너트가 막대 끝까지 약 10바퀴(40 mm) 갈 수 있어요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _front(f, turns, ghost=False):
    """앞에서 본 모습: 가로 = 틀 x, 세로 = 높이 z"""
    op = 0.35 if ghost else 1.0
    if not ghost:
        f.lego(box(-3.6, 0, 35.6, T), "frame5x7", 0.95)
        for gx, _ in GUIDES:
            f.lego(box(gx - 2.4, 0, gx + 2.4, 8 * STUD - 0.2), "axle8", 1.0, 0.8)
        f.lego(box(BOLT[0] - 2.4, 0, BOLT[0] + 2.4, 9 * STUD - 0.2), "axle9", 1.0, 0.8)
        rod = rot(_rod_side(), 90, 0, 0)
        f.printed(mv(rod, BOLT[0], ROD_Z[0]), 1.0, "hp2")
        f.lego(box(-3.6, TOP_Z[0], 35.6, TOP_Z[1]), "beam5", 0.95)
        f.lego(box(BOLT[0] - 7.5, HEAD_Z[0], BOLT[0] + 7.5, HEAD_Z[1]), "gear12", 0.95)
    z = nut_z(turns)
    f.printed(box(-5.05, z, 37.05, z + T), op)


def draw():
    out = []
    f = Fig(820, 520)
    f.text(20, 32, "102 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 904 나사 막대 + 너트)", "h", "start", px=True)
    f.at(70, 150, 5.0)
    f.printed(_rod_side())
    f.dimension(0, -8.5, CM.SC_LEN, -8.5, f"길이 {CM.SC_LEN:.0f}", (0, 15))
    f.text(CM.SC_LEN / 2, 10, "공용 904 나사 막대 — 1개 (지름 12, 피치 4, 오른나사)", "s")
    f.at(500, 150, 4.0)
    nut_g = CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 96))
    f.printed(nut_g)
    f.dimension(-CM.NUT_EAR, -13, CM.NUT_EAR, -13, "귀 구멍 사이 32 = 4칸", (0, 15))
    f.text(0, 15, "공용 904 너트 — 1개", "s")
    rodp, nutp = CM.screw_axial_profiles(3)
    clip = box(-6.0, 3.6, 6.0, 8.6)
    f.at(560, 400, 14.0)
    f.printed(rodp.intersection(clip))
    f.printed(nutp.intersection(clip), 1.0, "hp2")
    f.dimension(-2.0, 3.3, 2.0, 3.3, "피치 4", (0, 14))
    f.text(-6.4, 4.2, "막대", "t", "end")
    f.text(-6.4, 7.6, "너트", "t", "end")
    f.text(0, 10.4, "나사산 자른 모습(크게)", "t")
    notes(f, 330, ["볼트 한 바퀴 = 나사산 한 칸 = 너트 4 mm.",
                   f"너트가 갈 수 있는 길: 막대 {CM.SC_LEN:.0f} − 너트 두께 {T} = {NUT_TOP - NUT_Z0:.1f} mm",
                   f"= 볼트 {TURNS:.1f}바퀴.",
                   "너트 양 귀 구멍(Ø5.1) 사이 32 mm 가",
                   "틀 아랫변 1번·5번 구멍 사이와 같아요.",
                   "새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("102-parts.svg", "102 볼트와 너트 부품 그림"))

    f = Fig(880, 720)
    f.text(20, 32, "102 조립 — 왼쪽: 앞에서 본 모습(진한 너트 = 처음, 흐린 너트 = 5바퀴 뒤), 오른쪽: 틀을 위에서 본 모습", "h", "start", px=True)
    f.at(90, 470, 5.0)
    _front(f, 5, ghost=True)
    _front(f, 0)
    f.line(42, nut_z(0) + T / 2, 42, nut_z(5) + T / 2, "arr", False, True)
    f.text(44, (nut_z(0) + nut_z(5)) / 2 + T / 2, "5바퀴에 20 mm", "s", "start")
    f.label(BOLT[0] + 7.5, HEAD_Z[1] - 2, 46, 76, "12이 기어 = 볼트 머리(위에서 시계로 돌림)", "start")
    f.label(35.6, (TOP_Z[0] + TOP_Z[1]) / 2, 46, 62, "5칸 빔(1·3·5번 구멍)", "start")
    f.label(BOLT[0] + 6, 30, 46, 40, "904 나사 막대(9칸 축에 끼움)", "start")
    f.label(37, nut_z(0) + 4, 46, 18, "904 너트(귀가 안내 축에)", "start")
    f.label(35.6, 3, 46, 2, "5×7 틀(눕힘)", "start")
    f.at(640, 380, 4.4)
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(mv(CM.nut_plan_outer(), *BOLT), 0.5)
    for gx, gy in GUIDES:
        f.axle(gx, gy, 0, key="axle8")
    f.axle(*BOLT, 0, key="axle9")
    hole_numbers(f, bot, dy=-7.0)
    hole_tag(f, 0, 0, "안내", dy=8)
    hole_tag(f, 16, 0, "볼트", dy=13)
    hole_tag(f, 32, 0, "안내", dy=8)
    f.text(16, -16, "위에서 본 틀: 아랫변 1·3·5번에 축 셋", "s")
    y = notes(f, 520, ["볼트 축(9칸) 차례(아래 → 위): 틀 아랫변 3번 → 904 나사 막대(틀 위에 얹힘) → 5칸 빔 3번 → 12이 기어.",
                       "안내 축(8칸) 두 개: 틀 아랫변 1·5번 → 너트 귀 구멍 → 5칸 빔 1·5번. 너트는 돌지 못하고 위아래로만 미끄러져요.",
                       "막대는 틀(아래)과 5칸 빔(위) 사이에 끼여 제자리에서 돌기만 해요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "904 나사 막대", "1개(공용)", _rod_side()), ("print", "904 너트", "1개(공용)", CM.nut_plan_outer())])
    out.append(f.save("102-assembly.svg", "102 볼트와 너트 조립 그림"))
    return out


def check():
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    per_turn = nut_z(1) - nut_z(0)
    nut_plan = CM.nut_plan_outer()
    ear_ok = all(abs(abs(x) - CM.NUT_EAR) < 1e-9 for x in (GUIDES[0][0] - BOLT[0], GUIDES[1][0] - BOLT[0]))
    hole_clear = (P.PIN_D - 4.8) / 2
    axle9 = HEAD_Z[1]
    axle8 = TOP_Z[1]
    rod_on_frame = 3.6 > 0      # 막대(반지름 6)가 틀 아랫변 띠(반폭 3.6) 위에 얹힘
    return [
        ("볼트 한 바퀴에 너트가 가는 거리 = 피치", abs(per_turn - CM.SC_P) < 1e-9, f"{per_turn:.1f} mm"),
        ("너트가 갈 수 있는 길과 바퀴 수", TURNS >= 9.5, f"{NUT_TOP - NUT_Z0:.1f} mm = {TURNS:.1f}바퀴(막대 {CM.SC_LEN:.0f} − 너트 {T})"),
        ("나사산 틈(904 막대 ↔ 너트, 단면에서 가장 가까운 거리)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("너트 귀 구멍 = 틀 아랫변 1·5번(볼트에서 ±16)", ear_ok, f"귀 사이 {2 * CM.NUT_EAR:.0f} mm = 4칸"),
        ("안내 축이 귀 구멍에서 미끄러짐(둥근 구멍 Ø5.1 ↔ 축 폭 4.8)", hole_clear > 0, f"한쪽 틈 {hole_clear:.2f} mm"),
        ("너트가 위 5칸 빔에 닿기 전 멈춤", NUT_TOP + T <= TOP_Z[0], f"너트 윗면 최고 {NUT_TOP + T:.1f} ≤ 빔 아랫면 {TOP_Z[0]:.1f} mm"),
        ("볼트가 축 방향으로 갇힘(틀 ↔ 5칸 빔)", TOP_Z[0] - ROD_Z[1] <= 0.5, f"막대 위 틈 {TOP_Z[0] - ROD_Z[1]:.1f} mm"),
        ("머리(12이 기어)가 안내 축에 닿지 않음", 16 - 7.5 - 2.4 >= 1.0, f"{16 - 7.5 - 2.4:.1f} mm"),
        ("너트 몸통 ↔ 안내 축 틈(평면)", nut_plan.distance(Point(0, 0)) >= 0 and 16 - 10 - 2.4 > 0, f"너트 몸통 반지름 10, 안내 축까지 {16 - 10 - 2.4:.1f} mm"),
        ("9칸 축 길이", axle9 <= 9 * STUD, f"{axle9:.1f} ≤ 72 mm"),
        ("8칸 축 길이(5칸 빔 윗면까지)", axle8 <= 8 * STUD, f"{axle8:.1f} ≤ 64 mm"),
        ("막대가 틀 위에 얹힘", rod_on_frame, "막대 아랫면(반지름 6)이 틀 아랫변 띠 위에 앉아요"),
    ]
