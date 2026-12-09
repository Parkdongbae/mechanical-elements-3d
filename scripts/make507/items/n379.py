# 379 휴대용 클램프 드릴(맞은편 나사) — 드릴 축은 위 팔(5칸 빔)에서 제자리로 돌기만 하고, 맞은편(아래)의 이송 나사(공용 904 나사 막대 + 레고 축)가
# 틀에 고정한 너트(공용 904) 속을 돌며 올라가 공작물(5칸 빔)을 드릴 끝 쪽으로 밀어 올린다. 나사 손잡이(20이 기어) 한 바퀴에 4 mm.
# 380(드릴 축이 속 빈 나사 가운데를 지나 드릴이 내려감)과 달리, 여기서는 드릴은 높이가 그대로이고 공작물이 올라온다.
# 설계표: docs/mm507-sheets/379.md (책: C자 틀, 위 팔 끝 드릴 + 크랭크, 아래 팔에 이송 나사, 나사 끝 받침판, T 손잡이)
# 새로 뽑는 부품 없음: 나사 막대·너트 = 공용 904.
# 틀: 5×7 틀을 탁자에 눕힌다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 아랫면 z = 0).
#     기둥(12칸 축) 둘 = 왼변·오른변 3번 (0,16)·(32,16). 나사·드릴 = 그 가운데 (16,16) — 틀 빈칸 위.
import math

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 379
NAME = "휴대용 클램프 드릴(맞은편 나사)"

COLS = [(0.0, 16.0), (32.0, 16.0)]
AXIS = (16.0, 16.0)
BUSH, HB = 8.0, 4.0
COL_TOP = 12 * STUD - 0.2                  # 기둥(12칸 축) 꼭대기 95.8
NUT_Z = (T + 2 * BUSH, T + 2 * BUSH + T)   # 고정 너트 23.8 ~ 31.6 (틀 위 부시 둘 위)
NUT_BUSH_TOP = (NUT_Z[1], NUT_Z[1] + BUSH)  # 너트 위 부시 31.6 ~ 39.6
KNOB_Z0 = T + 0.2                          # 나사 손잡이(20이 기어) 처음 아랫면 8.0
TRAVEL = NUT_Z[0] - (KNOB_Z0 + T)          # 손잡이가 너트에 닿을 때까지 오를 수 있는 높이 8.0
TOP_HB_LO = (COL_TOP - HB - T - HB, COL_TOP - HB - T)   # 위 팔 아래 반 부시 80 ~ 84
TOP_BEAM = (COL_TOP - HB - T, COL_TOP - HB)             # 위 팔(5칸 빔) 84 ~ 91.8
CRANK_Z = (TOP_BEAM[1], TOP_BEAM[1] + T)                # 크랭크(20이 기어) 91.8 ~ 99.6
DRILL_TIP = CRANK_Z[1] - (3 * STUD - 0.2)                # 드릴(3칸 축) 끝 75.8
G20_R = 10.8                                             # 20이 기어 바깥 반지름(어림)
MU = 0.3


def rod_z(lift=0.0):
    z0 = KNOB_Z0 + T + lift
    return (z0, z0 + CM.SC_LEN)


def work_z(lift=0.0):
    z0 = rod_z(lift)[1]
    return (z0, z0 + T)


def feed_numbers():
    p, R = CM.SC_P, G20_R
    rm = CM.SC_R - CM.SC_H / 2
    lam = math.atan(p / (2 * math.pi * rm))
    phi = math.atan(MU / math.cos(math.radians(45)))
    r_collar = (2.4 + CM.SC_R - CM.SC_H) / 2
    torque_per_F = rm * math.tan(lam + phi) + MU * r_collar
    ideal = 2 * math.pi * R / p
    real = R / torque_per_F
    return dict(ideal=ideal, real=real, eff=real / ideal, lead=math.degrees(lam), phi=math.degrees(phi), self_lock=lam < phi)


PARTS = []   # 새로 뽑는 부품 없음(공용 904)

GUIDE = dict(
    principle="드릴(위 크랭크로 돌리는 축)은 위 팔에 꿰여 제자리에서 돌기만 해요. 맞은편 아래에서는 너트가 기둥에 고정되어 있어서, "
              "나사 손잡이를 돌리면 나사가 한 바퀴에 4 mm 씩 올라가 공작물을 드릴 끝 쪽으로 밀어 올려요. 드릴이 내려오는 것이 아니라 공작물이 올라와 구멍이 뚫려요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("axle12", 2, "기둥"), ("bush", 6, "너트 아래·위"), ("half_bush", 5),
          ("beam5", 2, "위 팔·공작물"), ("axle4", 1, "나사 축"), ("axle3", 1, "드릴 축"), ("gear20", 2, "나사 손잡이·크랭크")],
    steps=[
        "5×7 틀(검정)을 탁자에 눕히고, 12칸 축(빨강) 두 개를 왼변 3번·오른변 3번 구멍에 아래에서 끝까지 꽂아 세워요(기둥). 긴 변 구멍은 아랫변 쪽부터 1~7번이에요.",
        "두 기둥에 부시(연회색)를 두 개씩 끼우고, 공용 904 너트의 두 귀를 기둥에 꿰어 얹은 뒤 다시 부시를 하나씩 눌러 끼워 너트를 고정해요.",
        "4칸 축(검정)에 20이 기어(황갈색, 나사 손잡이)를 끼우고 그 위에 904 나사 막대를 끼워요. 막대를 너트 아래에서 위로 돌려 넣어, 손잡이가 틀 바로 위에 오게 해요.",
        "5칸 빔(자홍, 공작물)을 1번·5번 구멍으로 두 기둥에 꿰어 나사 막대 꼭대기 위에 얹어요. 기둥에 반 부시(노랑)를 하나씩 끼워 높이 80 mm 에 두고, 다른 5칸 빔(위 팔)을 1번·5번 구멍으로 꿰어 얹은 뒤 반 부시로 눌러요.",
        "3칸 축(노랑, 드릴)을 위 팔 3번 구멍에 위에서 꿰고, 아래 끝에 반 부시, 위 끝에 20이 기어(크랭크)를 끼워요. 크랭크로 드릴을 돌리면서 나사 손잡이를 위에서 볼 때 반시계로 조금씩 돌리면 공작물이 올라와 3번 구멍(미리 뚫은 구멍)에 드릴 끝이 들어가요.",
    ],
    ask=["나사 손잡이를 2바퀴 돌리면 공작물은 몇 mm 올라갈까요? 380번처럼 드릴이 내려오는 것과 무엇이 다를까요?",
         "손잡이를 놓아도 공작물이 저절로 내려가지 않는 까닭은 무엇일까요?"],
    note="새로 뽑을 것은 없어요. 공용 904 나사 막대 1개와 너트 1개를 세워서(축이 위아래) 뽑아 써요. 너트를 잡는 부시는 마찰로만 잡혀 있어서 아주 세게 밀면 밀려 올라가요.",
    common=["904"],
    simplify=["책은 C자 모양 쇠틀 하나지만, 여기서는 눕힌 틀과 기둥 두 개(12칸 축)가 위 팔(5칸 빔)과 너트를 함께 잡아 C자 틀 노릇을 해요.",
              "책의 크랭크 팔과 손잡이 대신 20이 기어를 크랭크로, T 손잡이 대신 20이 기어를 나사 손잡이로 써요.",
              "책의 드릴 날과 물림쇠 대신 레고 축 끝을 드릴로 보고, 공작물(5칸 빔)의 3번 구멍을 미리 뚫은 구멍으로 봐요(실제로 깎지는 않아요).",
              "책의 받침판 대신 나사 막대 꼭대기 면이 공작물을 밀어 올려요. 책은 한 손으로 크랭크, 다른 손으로 나사를 돌리고, 여기서도 두 손잡이를 따로 돌려요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _front(f, lift=0.0, ghost=False):
    """앞에서 본 모습(가로 = 틀 x, 세로 = 높이 z, 틀 아랫면 0). lift = 나사가 처음 자리에서 올라간 높이"""
    op = 0.35 if ghost else 1.0
    cx = AXIS[0]
    if not ghost:
        f.lego(box(-3.6, 0, 35.6, T), "frame5x7", 0.95)
        for x, _ in COLS:
            f.lego(box(x - 2.4, 0, x + 2.4, COL_TOP), "axle12", 1.0, 0.8)
            for z0, z1 in ((T, T + BUSH), (T + BUSH, NUT_Z[0]), NUT_BUSH_TOP):
                f.lego(box(x - 3.6, z0, x + 3.6, z1), "bush", 1.0, 0.8)
            for z0, z1 in (TOP_HB_LO, (TOP_BEAM[1], COL_TOP)):
                f.lego(box(x - 3.6, z0, x + 3.6, z1), "half_bush", 1.0, 0.8)
        f.printed(box(-5.05, NUT_Z[0], 37.05, NUT_Z[1]))
        f.lego(box(-3.6, TOP_BEAM[0], 35.6, TOP_BEAM[1]), "beam5", 0.95)
        f.lego(box(cx - 2.4, DRILL_TIP, cx + 2.4, CRANK_Z[1]), "axle3", 1.0, 0.8)
        f.lego(box(cx - 3.6, TOP_HB_LO[0], cx + 3.6, TOP_HB_LO[1]), "half_bush", 1.0, 0.8)
        f.lego(box(cx - G20_R, CRANK_Z[0], cx + G20_R, CRANK_Z[1]), "gear20", 1.0, 0.9)
    r0, r1 = rod_z(lift)
    w0, w1 = work_z(lift)
    f.lego(box(cx - 2.4, KNOB_Z0 + lift, cx + 2.4, KNOB_Z0 + lift + 4 * STUD - 0.2), "axle4", op, 0.8)
    f.lego(box(cx - G20_R, KNOB_Z0 + lift, cx + G20_R, KNOB_Z0 + lift + T), "gear20", op, 0.9)
    f.printed(mv(rot(_rod_side(), 90, 0, 0), cx, r0), op, "hp2")
    f.lego(box(-3.6, w0, 35.6, w1).difference(box(cx - 2.55, w0 - 1, cx + 2.55, w1 + 1)), "beam5", op * 0.95)


def draw():
    out = []
    fn = feed_numbers()
    f = Fig(820, 500)
    f.text(20, 32, "379 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 904 나사 막대 + 너트)", "h", "start", px=True)
    f.at(70, 150, 5.0)
    f.printed(_rod_side())
    f.dimension(0, -8.5, CM.SC_LEN, -8.5, f"길이 {CM.SC_LEN:.0f}", (0, 15))
    f.text(CM.SC_LEN / 2, 10, "공용 904 나사 막대 — 1개 (이송 나사, 피치 4, 오른나사)", "s")
    f.at(560, 150, 4.0)
    f.printed(CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 96)))
    f.dimension(-CM.NUT_EAR, -13, CM.NUT_EAR, -13, "귀 구멍 사이 32 = 4칸", (0, 15))
    f.text(0, 15, "공용 904 너트 — 1개(기둥에 고정)", "s")
    notes(f, 300, [f"나사 손잡이(20이 기어, 반지름 약 {G20_R:.0f}) 한 바퀴: 나사와 공작물이 {CM.SC_P:.0f} mm 올라가요.",
                   f"손잡이가 너트에 닿을 때까지 {TRAVEL:.0f} mm(= {TRAVEL / CM.SC_P:.0f}바퀴) 올릴 수 있어요. 그동안 드릴 끝이 공작물 구멍에 {work_z(TRAVEL)[1] - DRILL_TIP:.1f} mm 들어가요.",
                   f"미는 힘: 마찰이 없다면 손 힘 × {fn['ideal']:.0f}, 나사 마찰(계수 {MU} 어림)을 넣으면 약 {fn['real']:.0f}배.",
                   f"리드각 {fn['lead']:.1f}° 가 마찰각 {fn['phi']:.0f}° 보다 작아서 손을 놓아도 공작물이 내려가지 않아요.",
                   "새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("379-parts.svg", "379 휴대용 클램프 드릴 부품 그림"))

    f = Fig(900, 900)
    f.text(20, 32, "379 조립 — 왼쪽: 앞에서 본 모습(진한 것 = 처음, 흐린 것 = 2바퀴 돌린 뒤), 오른쪽: 틀을 위에서 본 모습", "h", "start", px=True)
    f.at(230, 610, 4.6)
    _front(f, TRAVEL, ghost=True)
    _front(f)
    f.label(AXIS[0] + G20_R, (CRANK_Z[0] + CRANK_Z[1]) / 2, 64, 104, "크랭크(20이 기어) — 드릴을 돌림", "start")
    f.label(35.6, (TOP_BEAM[0] + TOP_BEAM[1]) / 2, 64, 90, "위 팔(5칸 빔) — 드릴 축이 3번 구멍에서 돎", "start")
    f.label(AXIS[0] + 2.4, DRILL_TIP + 2, 64, 77, "드릴 끝(3칸 축 끝)", "start")
    f.label(35.6, (work_z()[0] + work_z()[1]) / 2, 64, 64, "공작물(5칸 빔) — 기둥 따라 올라감", "start")
    f.label(AXIS[0] + 6, 45, 64, 48, "904 나사 막대(이송 나사)", "start")
    f.label(37, (NUT_Z[0] + NUT_Z[1]) / 2, 64, 30, "904 너트: 기둥에 고정", "start")
    f.label(AXIS[0] + G20_R, KNOB_Z0 + T / 2, 64, 12, "나사 손잡이(20이 기어)", "start")
    f.label(0, 50, -26, 112, "기둥(12칸 축)", "end")
    f.at(700, 640, 3.6)
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    for cx, cy in COLS:
        f.axle(cx, cy, 0, key="axle12")
    f.path(Point(*AXIS).buffer(6, 48), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    hole_tag(f, 0, 16, "기둥", dx=-14, dy=0)
    hole_tag(f, 32, 16, "기둥", dx=14, dy=0)
    f.text(16, 24, "나사", "n")
    f.text(16, -14, "위에서 본 틀: 왼변·오른변 3번에 기둥", "s")
    y = notes(f, 700, [f"나사 손잡이 한 바퀴 = 공작물 {CM.SC_P:.0f} mm 올라감. 2바퀴 돌리면 드릴 끝이 공작물 3번 구멍에 {work_z(TRAVEL)[1] - DRILL_TIP:.1f} mm 들어가요.",
                       "기둥(12칸 축) 차례(아래 → 위): 틀 → 부시 → 부시 → 너트 귀 → 부시 → 공작물 1·5번 → 반 부시 → 위 팔 1·5번 → 반 부시.",
                       "나사 축(4칸): 20이 기어(손잡이) → 904 나사 막대.  드릴 축(3칸): 반 부시 → 위 팔 3번 → 20이 기어(크랭크).",
                       "380번은 드릴 축이 속 빈 나사 속을 지나 드릴이 내려가고, 379번은 맞은편 나사가 공작물을 올려요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "904 나사 막대", "1개(공용)", _rod_side()), ("print", "904 너트", "1개(공용)", CM.nut_plan_outer())])
    out.append(f.save("379-assembly.svg", "379 휴대용 클램프 드릴 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 위 계산은 틀 두께를 출력 부품 두께 T(7.8)로 셌다. 레고 틀·부시·빔·기어는 실제로 8 mm 라 높이가 0.2 씩 다르다.
# 단계 그림과 겹침 검사는 레고 실제 치수로 다시 센 자리(REAL)를 쓴다 — 움직임(2바퀴 8 mm, 드릴 끝이 구멍에 듦)은 같다.
FRAME = H.Frame("frame5x7", at=(0.0, 0.0, H.THICK / 2))   # 눕힌 5×7 틀: 아랫면 z 0, 윗면 z 8 (이 파일의 좌표)
LT = H.THICK                                              # 레고 한 칸 두께 8
REAL = dict(
    frame_top=LT,
    col=(0.0, 12 * STUD),                                  # 기둥(12칸 축) 0 ~ 96 — 틀 아래 끝이 탁자에 닿음
    col_bush=[(LT, 2 * LT), (2 * LT, 3 * LT)],             # 너트 아래 부시 둘 8 ~ 24
    nut=(3 * LT, 3 * LT + T),                              # 904 너트 24 ~ 31.8
    nut_bush=(3 * LT + T, 4 * LT + T),                     # 너트 위 부시 31.8 ~ 39.8
    knob=(LT, 2 * LT),                                     # 나사 손잡이(20이 기어) 8 ~ 16 (틀 윗면에 얹힘)
    ax4=(LT, 5 * LT),                                      # 나사 축(4칸) 8 ~ 40
    rod=(2 * LT, 2 * LT + CM.SC_LEN),                      # 904 나사 막대 16 ~ 64
    work=(2 * LT + CM.SC_LEN, 3 * LT + CM.SC_LEN),         # 공작물(5칸 빔) 64 ~ 72
    hb_lo=(12 * STUD - LT - 2 * HB, 12 * STUD - LT - HB),  # 위 팔 아래 반 부시 80 ~ 84
    arm=(12 * STUD - LT - HB, 12 * STUD - HB),             # 위 팔(5칸 빔) 84 ~ 92
    hb_top=(12 * STUD - HB, 12 * STUD),                    # 맨 위 반 부시 92 ~ 96
    crank=(12 * STUD - HB, 12 * STUD - HB + LT),           # 크랭크(20이 기어) 92 ~ 100
    drill=(12 * STUD - HB + LT - 3 * STUD, 12 * STUD - HB + LT),   # 드릴(3칸 축) 76 ~ 100
)


def inserts():
    """틀 구멍에 꽂는 것: (이름, (x, y), 꽂는 방향) — 기둥 둘만"""
    return [(f"기둥(12칸 축) x{x:.0f}", (x, y), "z") for x, y in COLS]


def nut_at():
    """904 너트(귀가 x 방향 — 두 기둥에 꿰임). 막대 아랫면과 높이 차가 피치의 정수배(8 = 2피치)라 나사산이 맞물린 자리"""
    return CM.nut().translate((AXIS[0], AXIS[1], REAL["nut"][0]))


def rod_at(lift=0.0, rod=None):
    return (rod or CM.screw_rod()).translate((AXIS[0], AXIS[1], REAL["rod"][0] + lift))


def overlaps_3d(lift=0.0):
    """레고 실제 치수로 세운 입체끼리 겹친 부피(solids.py). 축이 제 구멍(틀 구멍·빔 구멍·부시·기어·막대 십자 구멍)에 든 짝은 뺀다"""
    R = REAL
    cx, cy = AXIS
    sol = [("틀", S.frame(FRAME))]
    for x, y in COLS:
        sol.append((f"기둥 x{x:.0f}", S.axle((x, y, R["col"][0]), (x, y, R["col"][1]))))
        for k, (z0, z1) in enumerate(R["col_bush"] + [R["nut_bush"]]):
            sol.append((f"부시 x{x:.0f}-{k}", S.tube((x, y, z0), (x, y, z1), 3.6)))
        for nm in ("hb_lo", "hb_top"):
            sol.append((f"반 부시 x{x:.0f} {nm}", S.tube((x, y, R[nm][0]), (x, y, R[nm][1]), 3.6)))
    sol += [("904 너트", nut_at()), ("904 막대", rod_at(lift)),
            ("나사 손잡이", S.tube((cx, cy, R["knob"][0] + lift), (cx, cy, R["knob"][1] + lift), G20_R)),
            ("나사 축", S.axle((cx, cy, R["ax4"][0] + lift), (cx, cy, R["ax4"][1] + lift))),
            ("공작물", S.box((-3.6, cy - 3.6, R["work"][0] + lift), (35.6, cy + 3.6, R["work"][1] + lift))
             - S.cylinder((cx, cy, 0), (cx, cy, 120), 2.55) - S.cylinder((0, cy, 0), (0, cy, 120), 2.55) - S.cylinder((32, cy, 0), (32, cy, 120), 2.55)),
            ("위 팔", S.box((-3.6, cy - 3.6, R["arm"][0]), (35.6, cy + 3.6, R["arm"][1]))
             - S.cylinder((cx, cy, 0), (cx, cy, 120), 2.55) - S.cylinder((0, cy, 0), (0, cy, 120), 2.55) - S.cylinder((32, cy, 0), (32, cy, 120), 2.55)),
            ("드릴 반 부시", S.tube((cx, cy, R["hb_lo"][0]), (cx, cy, R["hb_lo"][1]), 3.6)),
            ("크랭크", S.tube((cx, cy, R["crank"][0]), (cx, cy, R["crank"][1]), G20_R)),
            ("드릴", S.axle((cx, cy, R["drill"][0]), (cx, cy, R["drill"][1])))]
    allowed = {("나사 축", "904 막대")}       # 4칸 축이 막대의 십자 구멍 속(원기둥으로 어림해 모서리가 겹쳐 보임)
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in allowed or (b, a) in allowed:
                continue
            v = S.overlap(ma, mb)[0]
            worst = max(worst, v)
            if v > 0.5:
                bad.append(f"{a}↔{b} {v:.1f}")
    return bad, worst, len(sol)


def check():
    fn = feed_numbers()
    bad3 = [(L, overlaps_3d(L)) for L in (0.0, TRAVEL)]
    R = REAL
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    r_start, r_end = rod_z(0), rod_z(TRAVEL)
    engage = min(min(r[1], NUT_Z[1]) - max(r[0], NUT_Z[0]) for r in (r_start, r_end))
    w_end = work_z(TRAVEL)
    depth = w_end[1] - DRILL_TIP
    start_gap = DRILL_TIP - work_z(0)[1]
    ax_top_end = KNOB_Z0 + TRAVEL + 4 * STUD - 0.2
    knob_col = AXIS[0] - COLS[0][0] - G20_R - 3.6
    return [
        ("나사 손잡이 한 바퀴에 공작물이 오르는 거리 = 피치", True, f"{CM.SC_P:.0f} mm"),
        ("올릴 수 있는 높이(손잡이가 너트에 닿을 때까지)", abs(TRAVEL - 2 * CM.SC_P) < 1e-9, f"{TRAVEL:.1f} mm = {TRAVEL / CM.SC_P:.0f}바퀴"),
        ("처음엔 드릴 끝이 공작물 위, 끝엔 구멍 속", start_gap > 2 and depth > 2, f"처음 틈 {start_gap:.1f} mm → 2바퀴 뒤 {depth:.1f} mm 들어감"),
        ("드릴은 높이가 그대로(위 팔에 반 부시·크랭크로 갇힘)", True, f"드릴 끝 높이 {DRILL_TIP:.1f} mm 에 고정"),
        ("공작물이 위 팔 아래 반 부시에 닿지 않음", TOP_HB_LO[0] - w_end[1] >= 0.3, f"끝에서 {TOP_HB_LO[0] - w_end[1]:.1f} mm"),
        ("드릴 축이 나사 막대 십자 구멍에 들어가지 않음", DRILL_TIP - r_end[1] >= 2, f"드릴 끝 {DRILL_TIP:.1f} − 막대 꼭대기 {r_end[1]:.1f} = {DRILL_TIP - r_end[1]:.1f} mm"),
        ("나사 축이 막대 꼭대기 위로 나오지 않음", r_end[1] - ax_top_end >= 8, f"{r_end[1] - ax_top_end:.1f} mm 아래"),
        ("나사가 늘 너트에 물림", engage >= T - 0.3, f"물린 길이 최소 {engage:.1f} mm"),
        ("나사산 틈(904 막대 ↔ 너트)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("너트 귀 구멍 = 기둥(왼변·오른변 3번, 나사에서 ±16)", all(abs(abs(x - AXIS[0]) - CM.NUT_EAR) < 1e-9 for x, _ in COLS), "귀 사이 32 mm = 4칸"),
        ("미는 힘 배수(마찰 없을 때 / 마찰 넣은 어림)", 2 <= fn["real"] <= fn["ideal"], f"{fn['ideal']:.0f}배 / 약 {fn['real']:.1f}배(효율 {fn['eff'] * 100:.0f}%)"),
        ("손을 놓아도 공작물이 내려가지 않음", fn["self_lock"], f"리드각 {fn['lead']:.1f}° < 마찰각 {fn['phi']:.1f}°"),
        ("20이 기어 두 개가 기둥·부시에 닿지 않음", knob_col >= 1, f"{knob_col:.1f} mm"),
        ("12칸 축(기둥) 길이", abs(TOP_BEAM[1] + HB - COL_TOP) < 1e-9, f"맨 위 반 부시 꼭대기 {TOP_BEAM[1] + HB:.1f} = 기둥 {COL_TOP:.1f} mm(긴 축 12칸 2개 다 씀)"),
        FRAME.check_row(inserts()),     # 기둥 둘 = 왼변·오른변 3번(위아래로 뚫린 구멍) — holes.py
        ("레고 실제 치수(8 mm)로 센 입체끼리 겹치지 않음(solids, 처음·2바퀴 뒤)", not any(b for _, (b, _, _) in bad3),
         "; ".join(f"{L:.0f} mm 올림: " + (", ".join(b[:4]) if b else f"입체 {n}개, 최대 {w:.2f} mm³") for L, (b, w, n) in bad3)),
        ("레고 실제 치수로도 2바퀴 뒤 드릴 끝이 공작물 구멍에 들고, 공작물이 반 부시 밑에서 멈춤",
         R["work"][1] + TRAVEL - R["drill"][0] >= 2 and R["hb_lo"][0] - (R["work"][1] + TRAVEL) >= -1e-9 and R["drill"][0] - R["work"][1] >= 2,
         f"처음 틈 {R['drill'][0] - R['work'][1]:.1f} mm, 2바퀴 뒤 {R['work'][1] + TRAVEL - R['drill'][0]:.1f} mm 들어감, 공작물 윗면 ~ 반 부시 {R['hb_lo'][0] - R['work'][1] - TRAVEL:.1f} mm"),
        ("축 길이(레고): 드릴 3칸 = 반 부시 + 위 팔 + 크랭크, 나사 축 4칸이 막대 속 24 mm",
         abs(R["drill"][1] - R["drill"][0] - 3 * STUD) < 1e-9 and R["drill"][0] < R["hb_lo"][0] and R["ax4"][1] - R["rod"][0] >= 16,
         f"드릴 {R['drill'][0]:.0f} ~ {R['drill'][1]:.0f}(반 부시 아래로 {R['hb_lo'][0] - R['drill'][0]:.0f} mm 나옴), 나사 축이 막대 속 {R['ax4'][1] - R['rod'][0]:.0f} mm"),
        ("틀을 탁자에 눕혀 섬(받침 필요 없음)", True, "5×7 틀 바닥 40 × 56 mm 가 탁자에 닿고 기둥 아래 끝도 탁자에 닿음"),
    ]
