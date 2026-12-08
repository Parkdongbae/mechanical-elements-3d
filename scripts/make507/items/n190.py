# 190 나사 클램프 — 손잡이(20이 기어)로 세운 나사(공용 904 나사 막대 + 레고 축)를 돌리면, 기둥에 고정한 너트(공용 904) 속에서 나사가 올라가
# 끝의 부시가 지레(5칸 빔) 꼬리를 밀어 올린다. 지레는 받침점(264번 웜 받침의 귀에 꿴 축) 둘레로 돌아, 반대쪽 끝이 작업대 위 나무 조각(5칸 빔)을 눌러 잡는다.
# 설계표: docs/mm507-sheets/190.md (책: 나사가 지레 꼬리의 구멍을 지나 끝이 모루를 눌러 꼬리를 밀어 올림 — 여기서는 너트가 고정, 나사가 올라가 꼬리를 민다. 상대 운동은 같다)
# 새로 뽑는 부품 없음: 나사 막대·너트 = 공용 904, 지레 받침점 = 264번의 웜 받침(264-worm-bracket.stl)을 빌려 씀(귀 두 개가 가로 축을 받친다).
# 틀: 5×7 틀 두 개를 눕힌다 — 아래 틀 B(탁자 위, z 0~7.8)와 위 틀 W(작업대, 기둥에 부시로 받침, z 72.2~80).
#     두 틀 모두 틀 좌표 x 0~32, y 0~48. 기둥 = 아랫변 1·5번 (0,0)·(32,0), 나사 = 아랫변 3번 (16,0). 받침 핀 = W 의 왼변·오른변 3번 (0,16)·(32,16).
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 190
NAME = "나사 클램프"

COLS = [(0.0, 0.0), (32.0, 0.0)]
SCREW = (16.0, 0.0)
BUSH, HB = 8.0, 4.0
B_PADS = [(0.0, 16.0), (32.0, 16.0)]   # 264 웜 받침(치수는 items/n264.py 와 같다)
B_ZMID = 12.0
B_EAR_X = (8.4, 12.4)
B_EAR_Y = (10.0, 22.0)
B_EAR_TOP = B_ZMID + P.PIN_D / 2 * math.sqrt(2) + 2.2
AXLE_LEN = 11 * STUD - 0.2             # 나사 축 = 11칸 축
W_TOP = AXLE_LEN - BUSH                # 위 틀 윗면 79.8: 가장 내렸을 때 끝 부시가 위 틀에 얹힘
W_Z = (W_TOP - T, W_TOP)               # 위 틀 72.0 ~ 79.8
PIVOT = (16.0, W_TOP + B_ZMID)         # 받침점(y, z) = (16, 91.8)
LEVER_BOT = PIVOT[1] - 3.6             # 지레 아랫면 88.2
TIP_TOP0 = AXLE_LEN                    # 가장 내렸을 때 끝 부시 윗면 = 축 꼭대기 87.8
WOOD_Y = 32.0                          # 나무 조각(5칸 빔) = 위 틀 왼변·오른변 5번 위
WOOD_TOP = W_TOP + T                   # 87.6
TRAVEL = 2 * CM.SC_P                   # 나사를 올릴 수 있는 높이 8(2바퀴)
ROD_Z0 = (W_Z[0] - TRAVEL - CM.SC_LEN, W_Z[0] - TRAVEL)   # 가장 내렸을 때 막대 16.0 ~ 64.0
NUT_Z = (40.0, 40.0 + T)
GEAR_Z0 = (ROD_Z0[0] - T - 0.2, ROD_Z0[0] - 0.2)          # 손잡이(20이 기어) 8.0 ~ 15.8
GEAR_R = 10.5
MU = 0.3


def clamp_numbers():
    rm = CM.SC_R - CM.SC_H / 2
    lam = math.atan(CM.SC_P / (2 * math.pi * rm))
    phi = math.atan(MU / math.cos(math.radians(45)))
    r_collar = (2.4 + 3.6) / 2                 # 끝 부시가 지레 아랫면에 비비는 가운데 반지름
    k = rm * math.tan(lam + phi) + MU * r_collar
    tail, jaw = PIVOT[0] - SCREW[1], WOOD_Y - PIVOT[0]
    ideal = 2 * math.pi * GEAR_R / CM.SC_P * tail / jaw
    real = GEAR_R / k * tail / jaw
    return dict(ideal=ideal, real=real, lead=math.degrees(lam), phi=math.degrees(phi), tail=tail, jaw=jaw)


def _teardrop(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s), (cy, cz)])])


def bracket_base():
    pads = [Point(x, y).buffer(5.0, 48) for x, y in B_PADS]
    plate = box(0, B_EAR_Y[0] - 0.3, 32, B_EAR_Y[1] + 0.3)
    return unary_union(pads + [plate]).difference(unary_union([P.round_hole(x, y) for x, y in B_PADS]))


def ear_boxes():
    return [box(16 + B_EAR_X[0], B_EAR_Y[0], 16 + B_EAR_X[1], B_EAR_Y[1]), box(16 - B_EAR_X[1], B_EAR_Y[0], 16 - B_EAR_X[0], B_EAR_Y[1])]


def ear_profile():
    return box(B_EAR_Y[0], 0, B_EAR_Y[1], B_EAR_TOP).difference(_teardrop(16.0, B_ZMID, P.PIN_D / 2))


def lever_side(tilt=0.0):
    """옆에서 본 지레(5칸 빔, 가로 = y, 세로 = z): 받침점(3번 구멍) 둘레로 tilt(°, 반시계 = 꼬리가 올라감) 돌린 것"""
    g, _ = beam(5, -2 * STUD, 0)
    return mv(rot(g, -tilt, 0, 0), *PIVOT)


PARTS = []   # 새로 뽑는 부품 없음(공용 904 + 264 웜 받침)

GUIDE = dict(
    principle="손잡이로 나사를 돌리면 고정된 너트 속에서 나사가 한 바퀴에 4 mm 올라가요. 나사 끝 부시가 지레의 꼬리를 밀어 올리면, "
              "지레는 받침점 둘레로 돌아 반대쪽 끝이 나무 조각을 꽉 눌러요. 손을 놓아도 나사가 거꾸로 돌지 않아 꽉 잡은 채로 있어요.",
    lego=[("frame5x7", 2, "아래 틀·작업대"), ("axle12", 2, "기둥"), ("axle11", 1, "나사 축"), ("axle5", 1, "받침점 축"),
          ("bush", 7, "너트 4, 작업대 2, 나사 끝 1"), ("half_bush", 4, "받침점"), ("gear20", 1, "손잡이"), ("beam5", 2, "지레·나무 조각"),
          ("pin", 2, "받침")],
    steps=[
        "5×7 틀(검정) 하나를 탁자에 눕히고(아래 틀), 12칸 축(빨강) 두 개를 아랫변 1번·5번 구멍에 끝까지 꽂아 세워요(기둥). 짧은 변 구멍은 왼쪽부터 1~5번, 긴 변은 아랫변 쪽부터 1~7번이에요.",
        "두 기둥에 부시(연회색)를 하나씩 끼워 높이 32~40 mm 에 두고, 공용 904 너트의 두 귀를 기둥에 꿰어 얹은 뒤 부시를 하나씩 더 끼워 너트를 고정해요.",
        "11칸 축(노랑)에 20이 기어(손잡이) → 904 나사 막대를 아래부터 끼우고, 위에서 너트에 돌려 넣어 축 아래 끝이 아래 틀 아랫변 3번 구멍에 들게 해요. 기둥에 부시를 하나씩 더 끼워 높이 64~72 mm 에 둬요.",
        "다른 5×7 틀(작업대)의 아랫변 1·3·5번 구멍을 두 기둥과 나사 축에 꿰어 부시 위에 얹고, 나사 축 꼭대기에 부시를 끼워요. 264번 웜 받침을 작업대 왼변 3번·오른변 3번 구멍에 핀(검정)으로 꽂아요.",
        "5칸 빔(지레)의 3번 구멍을 받침 귀 사이에 두고 5칸 축(연회색)으로 꿰어요(지레 양옆·귀 바깥에 반 부시). 지레 1번 쪽 끝이 나사 끝 부시 위, 5번 쪽 끝 아래 작업대 왼변·오른변 5번 위에 나무 조각(다른 5칸 빔)을 놓고, 손잡이를 위에서 볼 때 반시계로 돌려 조여요.",
    ],
    ask=["손잡이를 반 바퀴 돌리면 나사 끝은 몇 mm 올라가고, 나무 조각을 누르는 지레 끝은 몇 mm 내려갈까요?",
         "받침점을 나무 조각 쪽으로 더 옮기면 누르는 힘은 어떻게 될까요? 지레 끝이 움직이는 거리는요?"],
    note="새로 뽑을 것은 없어요. 공용 904 나사 막대·너트를 세워서 뽑고, 264번의 웜 받침을 받침점으로 빌려 써요. 기둥의 부시는 마찰로만 잡혀 있으니 너무 세게 조이지 말아요. 풀 때는 지레의 나무 쪽 끝을 손으로 들어 올려요.",
    common=["904"],
    simplify=["책은 나사가 지레 꼬리의 구멍을 지나 끝이 모루를 누르고, 그 힘으로 꼬리가 올라가요. 여기서는 너트를 기둥에 고정하고 나사가 올라가 끝의 부시로 꼬리를 밀어요. 나사와 지레가 서로 움직이는 모습은 같아요.",
              "책의 굽은 주철 지레와 삼각 눌림쇠 대신 곧은 5칸 빔을 써요. 받침점이 가운데라 나사 쪽 팔과 누르는 쪽 팔의 길이가 16 mm 로 같아요(책은 거의 같음).",
              "책의 받침점 뺨 대신 264번 웜 받침의 귀 두 개가 받침점 축을 받쳐요.",
              "책의 손잡이 막대 대신 20이 기어를 손잡이로 돌려요. 기둥 사이라 큰 손잡이를 달 수 없어서 힘이 커지는 배수가 책보다 작아요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _side(f, lift=0.0, tilt=0.0):
    """오른쪽 옆에서 본 모습: 가로 = 틀 긴 변 y, 세로 = 높이 z"""
    f.lego(box(-3.6, 0, 51.6, T), "frame5x7", 0.95)
    f.lego(box(-3.6, W_Z[0], 51.6, W_Z[1]), "frame5x7", 0.95)
    f.lego(box(-2.4, 0, 2.4, 12 * STUD - 0.2), "axle12", 0.6, 0.8)
    for z0 in (NUT_Z[0] - BUSH, NUT_Z[1], W_Z[0] - BUSH):
        f.lego(box(-3.6, z0, 3.6, z0 + BUSH), "bush", 0.7, 0.8)
    f.printed(box(-10, NUT_Z[0], 10, NUT_Z[1]))
    f.lego(box(-2.4, lift, 2.4, AXLE_LEN + lift), "axle11", 1.0, 0.8)
    f.lego(box(-GEAR_R, GEAR_Z0[0] + lift, GEAR_R, GEAR_Z0[1] + lift), "gear20", 1.0, 0.9)
    f.printed(mv(rot(_rod_side(), 90, 0, 0), 0, ROD_Z0[0] + lift), 1.0, "hp2")
    f.lego(box(-3.6, TIP_TOP0 - BUSH + lift, 3.6, TIP_TOP0 + lift), "bush", 1.0, 0.8)
    f.printed(mv(ear_profile(), 0, W_TOP), 0.8)
    f.lego(box(WOOD_Y - 3.6, W_TOP, WOOD_Y + 3.6, WOOD_TOP), "beam5", 0.95)
    f.lego(lever_side(tilt), "beam5", 0.95, 1.1)
    f.axle(*PIVOT, 45, key="axle5")


def draw():
    out = []
    cn = clamp_numbers()
    f = Fig(820, 500)
    f.text(20, 32, "190 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 904 나사 막대·너트 + 264번 웜 받침)", "h", "start", px=True)
    f.at(70, 150, 5.0)
    f.printed(_rod_side())
    f.dimension(0, -8.5, CM.SC_LEN, -8.5, f"길이 {CM.SC_LEN:.0f}", (0, 15))
    f.text(CM.SC_LEN / 2, 10, "공용 904 나사 막대 — 1개 (피치 4)", "s")
    f.at(470, 150, 3.6)
    f.printed(CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 96)))
    f.text(0, 14, "공용 904 너트 — 1개(기둥에 고정)", "s")
    f.at(690, 160, 3.0)
    f.printed(mv(bracket_base(), -16, -16))
    for e in ear_boxes():
        f.printed(mv(e, -16, -16), 1.0, "hp2")
    f.text(0, -16, "264번 웜 받침 = 지레 받침점", "s")
    f.text(0, -21, "빌려 쓰기 — 1개", "s")
    notes(f, 300, [f"손잡이 한 바퀴: 나사 끝 {CM.SC_P:.0f} mm ↑ → 지레가 받침점 둘레로 돌아 반대쪽 끝 {CM.SC_P * cn['jaw'] / cn['tail']:.0f} mm ↓ (두 팔 {cn['tail']:.0f} : {cn['jaw']:.0f}).",
                   f"마찰이 없다면 누르는 힘 = 손잡이(20이 기어 둘레) 힘 × {cn['ideal']:.0f}. 나사산·부시 마찰(계수 {MU} 어림)을 넣으면 약 {cn['real']:.1f}배.",
                   f"나사 리드각 {cn['lead']:.1f}° < 마찰각 {cn['phi']:.0f}° → 손을 놓아도 풀리지 않아요.",
                   "새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("190-parts.svg", "190 나사 클램프 부품 그림"))

    f = Fig(900, 800)
    f.text(20, 32, "190 조립 — 왼쪽: 오른쪽 옆에서 본 모습(조인 자세), 오른쪽: 작업대(위 틀)를 위에서 본 모습", "h", "start", px=True)
    lift = (LEVER_BOT - TIP_TOP0) + (LEVER_BOT - WOOD_TOP)
    tilt = math.degrees(math.atan((LEVER_BOT - WOOD_TOP) / cn["jaw"]))
    f.at(240, 560, 4.0)
    _side(f, lift, tilt)
    f.label(-3.6, PIVOT[1] - 2, -24, 104, "지레(5칸 빔)", "end")
    f.label(PIVOT[0], PIVOT[1], 26, 112, "받침점 = 264 웜 받침 귀 + 5칸 축", "start")
    f.label(WOOD_Y + 3.6, W_TOP + 4, 56, 96, "나무 조각(5칸 빔)", "start")
    f.label(51.6, W_Z[0] + 4, 56, 76, "작업대(위 틀)", "start")
    f.label(3.6, TIP_TOP0 - 4 + lift, -24, 92, "나사 끝 부시", "end")
    f.label(10, (NUT_Z[0] + NUT_Z[1]) / 2, 56, 46, "904 너트(기둥에 부시로 고정)", "start")
    f.label(3, 30, 56, 28, "904 나사 막대(11칸 축)", "start")
    f.label(GEAR_R, 12, 56, 10, "20이 기어 손잡이", "start")
    f.label(51.6, 4, 56, -4, "아래 틀", "start")
    f.label(-2.4, 60, -24, 60, "기둥(12칸 축)", "end")
    f.at(735, 380, 3.4)
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(bracket_base(), 0.6, "hp2")
    for e in ear_boxes():
        f.printed(e)
    f.lego(box(12.1, -3.6, 19.9, 35.6), "beam5", 0.9)
    f.lego(box(-3.6, WOOD_Y - 3.6, 35.6, WOOD_Y + 3.6), "beam5", 0.5)
    for x, y in COLS:
        f.axle(x, y, 0, key="axle12")
    f.axle(*SCREW, 0, key="axle11")
    for x, y in B_PADS:
        f.pin(x, y)
    hole_numbers(f, bot, dy=-7.0)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)
    f.text(16, -17, "작업대(위 틀) 위에서 본 모습", "s")
    y = notes(f, 640, [f"조이기: 손잡이를 위에서 볼 때 반시계로 1/4 바퀴쯤 돌리면 나사 끝이 꼬리에 닿고(틈 {LEVER_BOT - TIP_TOP0:.1f} mm), 지레 끝이 나무 조각에 닿아요(틈 {LEVER_BOT - WOOD_TOP:.1f} mm).",
                       f"누르는 힘: 손잡이 둘레 힘의 약 {cn['real']:.1f}배(마찰 없으면 {cn['ideal']:.0f}배). 손을 놓아도 나사는 거꾸로 돌지 않아요.",
                       "기둥(12칸 축) 차례(아래 → 위): 아래 틀 → 부시 → 너트 귀 → 부시 → … → 부시 → 작업대."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "904 나사 막대", "1개(공용)", _rod_side()), ("print", "904 너트", "1개(공용)", CM.nut_plan_outer()),
             ("print", "264번 웜 받침", "1개(빌림)", bracket_base())])
    out.append(f.save("190-assembly.svg", "190 나사 클램프 조립 그림"))
    return out


def check():
    cn = clamp_numbers()
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    # 지레가 귀 사이에 들어감(반 부시 둘)
    lever_fit = 2 * B_EAR_X[0] - T - 2 * HB
    # 조임까지 나사가 올라가야 할 높이
    to_clamp = (LEVER_BOT - TIP_TOP0) + (LEVER_BOT - WOOD_TOP) * cn["tail"] / cn["jaw"]
    rod_top_hi = ROD_Z0[1] + TRAVEL
    gear_col = 16 - GEAR_R - 2.4
    gear_bush = 16 - GEAR_R - 3.6
    rod_in_nut = ROD_Z0[0] + TRAVEL <= NUT_Z[0] and ROD_Z0[1] >= NUT_Z[1]
    plate_wood = (WOOD_Y - 3.6) - (B_EAR_Y[1] + 0.3)
    return [
        ("손잡이 한 바퀴에 나사 끝이 올라가는 거리 = 피치", True, f"{CM.SC_P:.0f} mm → 지레 끝 {CM.SC_P * cn['jaw'] / cn['tail']:.0f} mm 내려감(팔 {cn['tail']:.0f} : {cn['jaw']:.0f})"),
        ("누르는 힘의 배수(마찰 없을 때)", True, f"2π × {GEAR_R} ÷ {CM.SC_P:.0f} × ({cn['tail']:.0f}/{cn['jaw']:.0f}) = {cn['ideal']:.1f}배"),
        ("누르는 힘의 배수(마찰 넣은 어림)", 1.5 <= cn["real"] <= 8, f"약 {cn['real']:.1f}배(나사산 마찰 + 끝 부시가 지레에 비비는 마찰, 계수 {MU})"),
        ("손을 놓아도 풀리지 않음", cn["lead"] < cn["phi"], f"리드각 {cn['lead']:.1f}° < 마찰각 {cn['phi']:.1f}°"),
        ("조이기 전 틈(끝 부시 ↔ 꼬리, 지레 끝 ↔ 나무)", 0 < LEVER_BOT - TIP_TOP0 < 1 and 0 < LEVER_BOT - WOOD_TOP < 1.5,
         f"{LEVER_BOT - TIP_TOP0:.1f} mm, {LEVER_BOT - WOOD_TOP:.1f} mm → 나사 {to_clamp:.1f} mm(약 {to_clamp / CM.SC_P:.2f}바퀴) 올리면 닿음"),
        ("나사를 올릴 수 있는 높이 안에서 조임", to_clamp < TRAVEL, f"{to_clamp:.1f} < {TRAVEL:.0f} mm(막대 꼭대기가 작업대에 닿기 전)"),
        ("막대가 늘 너트를 지남", rod_in_nut, f"막대 {ROD_Z0[0]:.0f}~{ROD_Z0[1]:.0f}(+{TRAVEL:.0f}), 너트 {NUT_Z[0]:.0f}~{NUT_Z[1]:.1f} mm"),
        ("막대 꼭대기 ↔ 작업대 아랫면", rod_top_hi <= W_Z[0] + 1e-9, f"가장 올렸을 때 {rod_top_hi:.1f} ≤ {W_Z[0]:.1f} mm"),
        ("나사산 틈(904 막대 ↔ 너트)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("너트 귀 = 기둥(아랫변 1·5번, 나사에서 ±16)", all(abs(abs(x - SCREW[0]) - CM.NUT_EAR) < 1e-9 for x, _ in COLS), "귀 사이 32 mm"),
        ("손잡이(20이 기어) ↔ 기둥", gear_col >= 1.0, f"{gear_col:.1f} mm (기둥 부시는 손잡이보다 위: {NUT_Z[0] - BUSH:.0f} > {GEAR_Z0[1] + TRAVEL:.0f} mm)"),
        ("지레가 받침 귀 사이에 들어감(반 부시 둘)", lever_fit >= 0.3, f"남는 틈 {lever_fit:.1f} mm"),
        ("나무 조각 ↔ 받침 바닥판", plate_wood >= 1.0, f"{plate_wood:.1f} mm"),
        ("지레가 귀 위로 넘지 않음(귀 꼭대기 > 받침점)", B_EAR_TOP > B_ZMID + P.PIN_D / 2, f"귀 꼭대기 {B_EAR_TOP:.1f}, 받침점 {B_ZMID:.0f} mm(작업대 위)"),
        ("11칸 축 길이(가장 내리면 축 끝이 아래 틀 구멍 바닥)", abs(AXLE_LEN - (TIP_TOP0 - 0)) < 1e-9, f"{AXLE_LEN:.1f} mm, 아래 0 ~ 위 {TIP_TOP0:.1f}"),
        ("12칸 축(기둥) 길이", W_TOP <= 12 * STUD, f"작업대 윗면 {W_TOP:.1f} ≤ 96 mm"),
    ]
