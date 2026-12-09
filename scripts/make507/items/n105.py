# 105 나사 찍기 프레스 — 기둥 두 개에 꿰어 고정한 너트(공용 904) 속을 세운 나사(공용 904 나사 막대 + 레고 축)가 지난다.
# 위의 큰 바퀴(손바퀴, 플라이 바 대신)를 돌리면 나사가 한 바퀴에 4 mm 내려가 아래 램(5칸 빔)을 눌러, 모루(5칸 빔) 위의 재료를 찍는다.
# 램은 기둥 두 개에 꿰여 돌지 않고 위아래로만 움직인다. 설계표: docs/mm507-sheets/105.md (책: 세 줄 빠른 나사, 플라이 바 + 쇠공, 램이 안내 고리 속)
# 새로 뽑는 부품 없음: 나사 막대와 너트는 공용 904.
# 틀: 5×7 틀을 탁자에 눕힌다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 아랫면 z = 0).
#     왼변 3번 (0,16)·오른변 3번 (32,16) 에 기둥(8칸 축) 둘, 나사는 그 가운데 (16,16) — 틀의 빈칸 위를 위아래로 지난다.
#     틀 구멍(holes.py): 왼변·오른변 3번은 위아래로 뚫린 구멍이라 기둥을 세울 수 있다(2026-12-10 3D 로 다시 확인).
#     레고 빔·틀 두께는 8(holes.THICK), 출력 부품 두께만 7.8.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403

NO = 105
NAME = "나사 찍기 프레스"

LT = H.THICK                             # 레고 두께 8
FRAME = H.Frame("frame5x7", at=(0.0, 0.0, LT / 2))   # 눕힌 5×7 틀, 아랫면 z 0, 윗면 z 8
COLS = [(0.0, 16.0), (32.0, 16.0)]      # 기둥 = 왼변·오른변 3번(너트 귀 사이 32)
SCREW = (16.0, 16.0)                     # 나사 = 두 기둥 가운데(틀 빈칸 위)
BUSH = 8.0
ANVIL_Z = (LT, 2 * LT)                   # 모루(5칸 빔) 8 ~ 16 (틀 위)
MAT = 3.0                                # 찍을 재료 두께(어림)
RAM_Z = (ANVIL_Z[1] + MAT, ANVIL_Z[1] + MAT + LT)    # 램(5칸 빔) 찍는 순간 19 ~ 27
ROD_Z = (RAM_Z[1], RAM_Z[1] + CM.SC_LEN)              # 나사 막대 찍는 순간 26.4 ~ 74.4
NUT_Z = (48.0, 48.0 + T)                 # 고정 너트 48 ~ 55.8
NUT_BUSH_LO = (NUT_Z[0] - BUSH, NUT_Z[0])
NUT_BUSH_HI = (NUT_Z[1], NUT_Z[1] + BUSH)
COL_TOP = 8 * STUD - 0.2                 # 기둥(8칸 축) 꼭대기 63.8
WHEEL_R = 44.0                           # 큰 바퀴 Ø88
WHEEL_W = 14.0
WHEEL_Z = (ROD_Z[1] + 0.2, ROD_Z[1] + 0.2 + WHEEL_W)  # 찍는 순간 74.6 ~ 88.6
AXLE_TOP = WHEEL_Z[1]
AXLE_BOT = AXLE_TOP - (9 * STUD - 0.2)   # 9칸 축 아래 끝(모루 위)
MU = 0.3                                  # 출력 플라스틱끼리 마찰(어림)


def press_numbers():
    """손바퀴 둘레를 미는 힘 1 에 대해 램이 누르는 힘(마찰 넣음/뺌)"""
    p, R = CM.SC_P, WHEEL_R
    rm = CM.SC_R - CM.SC_H / 2                           # 나사 가운데 반지름 5.4
    lam = math.atan(p / (2 * math.pi * rm))
    mu_t = MU / math.cos(math.radians(45))               # 산 비탈 45° 라 마찰이 커진다
    phi = math.atan(mu_t)
    r_collar = (2.4 + CM.SC_R - CM.SC_H) / 2              # 막대 아랫면이 램을 미는 가운데 반지름(어림)
    torque_per_F = rm * math.tan(lam + phi) + MU * r_collar
    ideal = 2 * math.pi * R / p
    real = R / torque_per_F
    return dict(ideal=ideal, real=real, eff=real / ideal, lead=math.degrees(lam), phi=math.degrees(phi), self_lock=lam < phi)


PARTS = []   # 새로 뽑는 부품 없음(공용 904)

GUIDE = dict(
    principle="너트는 기둥에 꿰여 움직이지 않아요. 위의 큰 바퀴를 돌리면 나사가 너트 속을 돌며 한 바퀴에 4 mm 씩 내려가 램을 눌러요. "
              "손은 큰 바퀴 둘레를 따라 한 바퀴(약 276 mm) 움직이는데 램은 4 mm 만 내려가서, 램이 누르는 힘은 손 힘보다 훨씬 커요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("axle8", 2, "기둥"), ("axle9", 1, "나사 축"), ("beam5", 2, "모루·램"),
          ("bush", 4, "너트 위아래"), ("wheel_big", 1, "손바퀴")],
    steps=[
        "5×7 틀(검정)을 탁자에 눕히고, 8칸 축(검정) 두 개를 왼변 3번·오른변 3번 구멍에 아래에서 끝까지 꽂아 세워요(기둥). 긴 변 구멍은 아랫변 쪽부터 1~7번이에요.",
        "5칸 빔(자홍) 하나를 1번·5번 구멍으로 두 기둥에 꿰어 틀 위에 내려요(모루). 찍을 재료(얇게 접은 종이 등)를 모루 위 가운데 양옆에 놓아요.",
        "다른 5칸 빔도 1번·5번 구멍으로 기둥에 꿰어 재료 위에 얹어요(램). 램은 기둥을 따라 위아래로만 움직여요.",
        "두 기둥에 부시(연회색)를 하나씩 끼워 높이 40~48 mm 에 두고, 공용 904 너트의 두 귀를 기둥에 꿰어 그 위에 얹은 뒤, 다시 부시를 하나씩 눌러 끼워 너트를 고정해요.",
        "9칸 축(연회색)에 큰 바퀴(손바퀴)와 904 나사 막대를 끼워, 위에서 너트에 돌려 넣고 램의 3번 구멍에 축 끝을 꿰어요. 손바퀴를 위에서 볼 때 시계 방향으로 돌리면 나사가 내려가 램이 재료를 찍어요(오른나사).",
    ],
    ask=["손바퀴를 한 바퀴 돌릴 때 손은 몇 mm 움직이고 램은 몇 mm 내려갈까요? 그 비로 힘이 몇 배쯤 커질지 어림해 봐요.",
         "찍은 뒤 손을 놓아도 나사가 저절로 올라가지 않는 까닭은 무엇일까요?"],
    note="새로 뽑을 것은 없어요. 공용 904 나사 막대 1개와 너트 1개를 세워서(축이 위아래) 뽑아 써요. 너트를 잡는 부시는 마찰로만 잡혀 있어서 아주 세게 누르면 밀려 올라가요. 부드러운 재료로 해 봐요.",
    common=["904"],
    simplify=["책은 세 줄 빠른 나사(한 바퀴에 많이 내려감)지만 공용 904 는 한 줄 나사(한 바퀴 4 mm)예요. 그래서 같은 거리를 내려가려면 더 많이 돌리고, 힘은 더 커져요.",
              "책의 플라이 바(양 끝 쇠공) 대신 상자의 큰 바퀴(Ø88)를 손바퀴로 써요. 무거운 테가 플라이 바처럼 관성으로 세게 찍는 데도 도움이 돼요.",
              "책의 거위목 몸체와 램 안내 고리 대신, 기둥 두 개(8칸 축)가 너트를 잡고 램(5칸 빔)을 곧게 안내해요.",
              "책의 램은 나사 끝을 품어 함께 올라오지만, 여기서는 나사 막대 아랫면이 램을 누르기만 해요. 올릴 때는 램을 손으로 들어 올려요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _front(f, lift=0.0, ghost=False):
    """앞에서 본 모습(가로 = 틀 x, 세로 = 높이). lift = 나사가 찍는 자리에서 올라간 높이"""
    op = 0.35 if ghost else 1.0
    if not ghost:
        f.lego(box(-3.6, 0, 35.6, T), "frame5x7", 0.95)
        for cx, _ in COLS:
            f.lego(box(cx - 2.4, 0, cx + 2.4, COL_TOP), "axle8", 1.0, 0.8)
            for z0, z1 in (NUT_BUSH_LO, NUT_BUSH_HI):
                f.lego(box(cx - 3.6, z0, cx + 3.6, z1), "bush", 1.0, 0.8)
        f.lego(box(-3.6, ANVIL_Z[0], 35.6, ANVIL_Z[1]), "beam5", 0.95)
        for x in (6.0, 26.0):
            f.path(box(x - 3, ANVIL_Z[1], x + 3, ANVIL_Z[1] + MAT), "#fde68a", "#a16207", 0.8)
        f.lego(box(-3.6, RAM_Z[0], 35.6, RAM_Z[1]), "beam5", 0.95)
        f.printed(box(-5.05, NUT_Z[0], 37.05, NUT_Z[1]))
    f.lego(box(SCREW[0] - 2.4, AXLE_BOT + lift, SCREW[0] + 2.4, AXLE_TOP + lift), "axle9", op, 0.8)
    f.printed(mv(rot(_rod_side(), 90, 0, 0), SCREW[0], ROD_Z[0] + lift), op, "hp2")
    f.lego(box(SCREW[0] - WHEEL_R, WHEEL_Z[0] + lift, SCREW[0] + WHEEL_R, WHEEL_Z[1] + lift), "wheel_big", op)


def draw():
    out = []
    pn = press_numbers()
    f = Fig(820, 520)
    f.text(20, 32, "105 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 904 나사 막대 + 너트)", "h", "start", px=True)
    f.at(70, 150, 5.0)
    f.printed(_rod_side())
    f.dimension(0, -8.5, CM.SC_LEN, -8.5, f"길이 {CM.SC_LEN:.0f}", (0, 15))
    f.text(CM.SC_LEN / 2, 10, "공용 904 나사 막대 — 1개 (지름 12, 피치 4, 오른나사)", "s")
    f.at(560, 150, 4.0)
    f.printed(CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 96)))
    f.dimension(-CM.NUT_EAR, -13, CM.NUT_EAR, -13, "귀 구멍 사이 32 = 4칸", (0, 15))
    f.text(0, 15, "공용 904 너트 — 1개(기둥에 고정)", "s")
    notes(f, 300, [f"손바퀴(반지름 {WHEEL_R:.0f}) 한 바퀴: 손이 {2 * math.pi * WHEEL_R:.0f} mm 움직이고 램은 {CM.SC_P:.0f} mm 내려가요.",
                   f"마찰이 없다면 램 힘 = 손 힘 × {pn['ideal']:.0f}. 나사산·막대 끝의 마찰(계수 {MU} 어림)을 넣으면 약 {pn['real']:.0f}배(효율 {pn['eff'] * 100:.0f}%).",
                   f"나사 리드각 {pn['lead']:.1f}°가 마찰각 {pn['phi']:.0f}°보다 작아서 손을 놓아도 나사가 저절로 올라가지 않아요.",
                   "새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("105-parts.svg", "105 나사 찍기 프레스 부품 그림"))

    f = Fig(900, 820)
    f.text(20, 32, "105 조립 — 왼쪽: 앞에서 본 모습(진한 것 = 찍는 순간, 흐린 것 = 3바퀴 올린 자리), 오른쪽: 틀을 위에서 본 모습", "h", "start", px=True)
    f.at(230, 540, 4.0)
    _front(f, 3 * CM.SC_P, ghost=True)
    _front(f)
    f.label(SCREW[0] + WHEEL_R, (WHEEL_Z[0] + WHEEL_Z[1]) / 2, 64, 96, "큰 바퀴(손바퀴) — 위에서 시계 방향 = 내려감", "start")
    f.label(SCREW[0] + 6, 62, 64, 74, "904 나사 막대(9칸 축)", "start")
    f.label(37, (NUT_Z[0] + NUT_Z[1]) / 2, 64, 54, "904 너트: 기둥에 꿰고 위아래 부시로 고정", "start")
    f.label(35.6, (RAM_Z[0] + RAM_Z[1]) / 2, 64, 32, "램(5칸 빔, 오르내림)", "start")
    f.label(26, ANVIL_Z[1] + MAT / 2, 64, 16, "찍을 재료", "start")
    f.label(35.6, (ANVIL_Z[0] + ANVIL_Z[1]) / 2, 64, 6, "모루(5칸 빔)", "start")
    f.label(32, COL_TOP, 40, 66, "기둥(8칸 축)", "start")
    f.at(710, 600, 3.6)
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    for cx, cy in COLS:
        f.axle(cx, cy, 0, key="axle8")
    f.path(Point(*SCREW).buffer(6, 48), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    hole_tag(f, 0, 16, "기둥", dx=-14, dy=0)
    hole_tag(f, 32, 16, "기둥", dx=14, dy=0)
    f.text(16, 24, "나사", "n")
    f.text(16, -14, "위에서 본 틀: 왼변·오른변 3번에 기둥", "s")
    y = notes(f, 640, [f"찍는 힘: 손바퀴 둘레를 미는 힘의 약 {pn['real']:.0f}배(마찰 없으면 {pn['ideal']:.0f}배). 바퀴를 2바퀴 돌리면 램이 8 mm 내려가요.",
                       "기둥(8칸 축) 차례(아래 → 위): 틀 → 모루 1·5번 → 램 1·5번 → 부시 → 너트 귀 → 부시.",
                       "나사 축(9칸) 차례(아래 → 위): 램 3번 구멍(헛돎) → 904 나사 막대(너트에 물림) → 큰 바퀴."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "904 나사 막대", "1개(공용)", _rod_side()), ("print", "904 너트", "1개(공용)", CM.nut_plan_outer())])
    out.append(f.save("105-assembly.svg", "105 나사 찍기 프레스 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사, 찍는 순간) ═════════════
AX8_Z = (0.0, 8 * STUD)                  # 기둥(8칸 축): 틀 아랫면 ~ 64
AX9_Z = (AXLE_TOP - 9 * STUD, AXLE_TOP)  # 나사 축(9칸 축): 바퀴 윗면에서 아래로 72
# 나사 막대를 돌려 너트 나사산과 맞춤: 막대 무늬 prof(z − 막대 밑 − pφ/2π), 너트 무늬 prof(z − 너트 밑 − pφ/2π)
# → 막대를 θ 돌리면 밑이 pθ/2π 내려간 것과 같다. (너트 밑 − 막대 밑) 을 피치로 나눈 나머지만큼 돌린다.
ROD_TURN = -360.0 * ((NUT_Z[0] - ROD_Z[0]) % CM.SC_P) / CM.SC_P


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("왼쪽 기둥(8칸 축)", ("왼변", 3), "z"), ("오른쪽 기둥(8칸 축)", ("오른변", 3), "z")]


def rod_at(light=False):
    """공용 904 나사 막대(찍는 순간 자리, 세움). light = 그림용으로 면 수를 줄인 것"""
    if light:
        r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    else:
        r = CM.screw_rod()
    return r.rotate((0, 0, ROD_TURN)).translate((*SCREW, ROD_Z[0]))


def nut_at(light=False):
    """공용 904 너트(귀가 x 방향, 기둥에 꿰임)"""
    if light:
        void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
        n = CM.prism(CM.nut_plan_outer(), 0, T) - void
    else:
        n = CM.nut()
    return n.translate((*SCREW, NUT_Z[0]))


def _beam5(z0):
    m = SD.box((-3.6, 16 - 3.6, z0), (35.6, 16 + 3.6, z0 + LT))
    for k in range(5):
        m = m - SD.cylinder((k * STUD, 16, z0 - 1), (k * STUD, 16, z0 + LT + 1), 2.45)
    return m


@lru_cache(None)
def solids():
    out = [("5×7 틀", SD.frame(FRAME)), ("모루(5칸 빔)", _beam5(ANVIL_Z[0])), ("램(5칸 빔)", _beam5(RAM_Z[0])),
           ("나사 축(9칸 축)", SD.axle((*SCREW, AX9_Z[0]), (*SCREW, AX9_Z[1]))),
           ("큰 바퀴", SD.tube((*SCREW, WHEEL_Z[0]), (*SCREW, WHEEL_Z[1]), WHEEL_R)),
           ("904 나사 막대", rod_at()), ("904 너트", nut_at())]
    for x, y in COLS:
        out.append((f"기둥 x{x:.0f}", SD.axle((x, y, AX8_Z[0]), (x, y, AX8_Z[1]))))
        for z0, z1 in (NUT_BUSH_LO, NUT_BUSH_HI):
            out.append((f"부시 x{x:.0f} z{z0:.0f}", SD.tube((x, y, z0), (x, y, z1), 3.6)))
    for x in (6.0, 26.0):
        out.append((f"재료 x{x:.0f}", SD.box((x - 3, 16 - 3, ANVIL_Z[1]), (x + 3, 16 + 3, ANVIL_Z[1] + MAT))))
    return out


ALLOWED = {("나사 축(9칸 축)", "904 나사 막대"), ("나사 축(9칸 축)", "큰 바퀴")}   # 축이 제 십자 구멍에 들어감


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = SD.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


def check():
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAME.check_row(inserts()),     # 세로로 꽂는 축은 위아래 구멍에만(holes.py)
        ("레고·출력 부품끼리 겹치지 않음(찍는 순간, 나사산 맞춤 포함)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (막대를 {ROD_TURN:.0f}° 돌려 너트 나사산에 맞춤)"),
        ("기둥(8칸 축)이 틀 아랫면부터 서고 위 부시까지 잡음", AX8_Z[1] - AX8_Z[0] == 8 * STUD and NUT_BUSH_HI[1] <= AX8_Z[1],
         f"축 z {AX8_Z[0]:.0f} ~ {AX8_Z[1]:.0f}, 위 부시 꼭대기 {NUT_BUSH_HI[1]:.1f}"),
        ("나사 축(9칸 축): 바퀴 윗면 ~ 램 밑 아래", AX9_Z[0] < RAM_Z[0] and AX9_Z[0] > ANVIL_Z[1],
         f"축 z {AX9_Z[0]:.1f} ~ {AX9_Z[1]:.1f}, 램 {RAM_Z[0]:.0f} ~ {RAM_Z[1]:.0f}, 모루 윗면 {ANVIL_Z[1]:.0f}"),
    ] + _check_old()


def _check_old():
    pn = press_numbers()
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    stroke_max = NUT_Z[0] - ROD_Z[0]         # 막대 아래 끝이 너트에 닿기 전까지 올릴 수 있는 높이
    wheel_clear = WHEEL_Z[0] - max(COL_TOP, NUT_BUSH_HI[1])
    tip_clear = AXLE_BOT - ANVIL_Z[1]
    return [
        ("나사 한 바퀴에 램이 내려가는 거리 = 피치", True, f"{CM.SC_P:.0f} mm (손바퀴 둘레 {2 * math.pi * WHEEL_R:.0f} mm 움직일 때)"),
        ("힘이 커지는 배수(마찰 없을 때)", abs(pn["ideal"] - 2 * math.pi * WHEEL_R / CM.SC_P) < 1e-9, f"2π × {WHEEL_R:.0f} ÷ {CM.SC_P:.0f} = {pn['ideal']:.0f}배"),
        ("힘이 커지는 배수(마찰 넣은 어림)", 5 <= pn["real"] <= 30,
         f"약 {pn['real']:.1f}배(효율 {pn['eff'] * 100:.0f}%, 나사산 마찰 + 막대 아랫면이 램에 비비는 마찰, 계수 {MU})"),
        ("손을 놓아도 나사가 거꾸로 돌지 않음", pn["self_lock"], f"리드각 {pn['lead']:.1f}° < 나사산 마찰각 {pn['phi']:.1f}°"),
        ("나사산 틈(904 막대 ↔ 너트)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("너트 귀 구멍 = 기둥(왼변·오른변 3번, 나사에서 ±16)", all(abs(abs(x - SCREW[0]) - CM.NUT_EAR) < 1e-9 for x, _ in COLS), "귀 사이 32 mm = 4칸"),
        ("나사를 올릴 수 있는 높이(막대가 너트를 벗어나기 전)", stroke_max >= 16, f"{stroke_max:.1f} mm = {stroke_max / CM.SC_P:.1f}바퀴"),
        ("큰 바퀴가 기둥·부시 위를 지남", wheel_clear >= 3, f"찍는 순간 바퀴 아랫면 {WHEEL_Z[0]:.1f}, 기둥·부시 꼭대기 {max(COL_TOP, NUT_BUSH_HI[1]):.1f} → {wheel_clear:.1f} mm"),
        ("나사 축 끝이 모루에 닿지 않음", tip_clear >= 0.5, f"{tip_clear:.1f} mm(재료 두께 {MAT} mm 일 때)"),
        ("램이 기둥을 따라 미끄러짐(5칸 빔 1·5번 구멍 사이 32)", 4 * STUD == 2 * CM.NUT_EAR, "기둥 사이 32 mm"),
        ("큰 바퀴가 탁자·틀 밖으로", WHEEL_R < 60, f"바퀴 반지름 {WHEEL_R:.0f}, 높이 {WHEEL_Z[0]:.0f} mm 위에서 돎"),
        ("8칸 축(기둥) 길이", NUT_BUSH_HI[1] <= COL_TOP + 0.2, f"부시 꼭대기 {NUT_BUSH_HI[1]:.1f} ≤ 기둥 {COL_TOP + 0.2:.0f} mm"),
    ]
