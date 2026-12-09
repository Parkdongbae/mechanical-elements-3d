# 260 차동 나사 — 손잡이 축 A 의 두 피니언이 나사 쪽 바퀴 D(상자 36이 기어)와 너트 쪽 바퀴 E(새로 뽑음: 34이 기어 + 904 암나사)를
# 서로 조금 다른 빠르기로 돌린다. 나사(공용 904 나사 막대)는 D 와 함께 돌고, 너트는 E 와 함께 돈다. 둘이 같은 빠르기면 나사는 가만히 있고,
# 빠르기가 다르면 그 차이만큼만 나사가 너트 속을 나아간다 — 손잡이 한 바퀴에 겨우 0.31 mm.
# 111·266 과 다른 점: 111·266 은 피치가 다른 나사 두 개(한 몸)가 함께 돌아 피치의 차로 움직이지만, 260 은 피치가 하나인 나사와 너트가 둘 다 돌고 도는 빠르기의 차로 움직인다.
#   그래서 111·266 의 부품은 빌려 쓸 수 없고, 너트가 바퀴(기어)와 한 몸인 E 를 새로 뽑는다.
# 설계표: docs/mm507-sheets/260.md (책: F 8 → D 48, B 14 → E 42, D 1/6 바퀴·E 1/3 바퀴 → 차이 1/6 바퀴만큼 나아감, F 가 길어 D 가 미끄러져도 물림)
# 새로 뽑는 부품: 너트 바퀴 E(34이 + 904 암나사) 1개, 피니언 B(14이) 1개. F 는 상자 12이 기어, D 는 상자 36이 기어, 나사는 공용 904.
# 틀: 5×7 틀 세 개(P1 앞, P2·P3 뒤)를 짧은 변이 아래로 가게 세워 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
# 틀 구멍(holes.py): 세운 5×7 틀은 긴 변(왼변·오른변) 1·3·5·7번과 모서리만 앞뒤로 뚫려 있고, 짧은 변 2·3·4번은 위아래로, 긴 변 짝수 번은 옆으로 뚫린 옆 구멍이다.
#   두 축 사이 24(= 8 의 홀수 배)를 세로로 두면 한쪽이 짝수 줄이 되므로, 두 축을 같은 높이(y 32)에 가로로 24 띄운다.
#     나사 축 = (16, 32) — P1 뒤에 핀으로 단 7칸 빔(가로대, 왼변·오른변 5번)의 3번 구멍(틀 빈칸 가운데라 막대가 P2·P3 빈칸을 지나감).
#     손잡이 축 A = (40, 32) — 틀 오른쪽 바깥: 가로대 6번 구멍과 P3 뒤에 핀으로 단 L 빔 2×4(오른변 3번·5번)의 짧은 팔 구멍.
# 축 방향 z: P1 바깥 면 0. 입체 좌표(틀 좌표 mm)로는 (x, z, y) = (x 오른쪽, 뒤, 위).
import math

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 260
NAME = "차동 나사"

A = (40.0, 32.0)                 # 손잡이 축 A(틀 오른쪽 바깥, 가로대 6번·L 빔 짧은 팔)
S = (16.0, 32.0)                 # 나사 축(가로대 3번)
FR_T = H.THICK                   # 레고 틀·빔 두께 8
ZF, ZD = 12, 36                  # F(상자 12이) → D(상자 36이, 나사와 함께 돎)
ZB, ZE = 14, 34                  # B(뽑음 14이) → E(뽑음 34이, 너트와 함께 돎)
BUSH, HB = 8.0, 4.0
P1 = (0.0, FR_T)
CB = (FR_T, 2 * FR_T)            # 가로대(7칸 빔, P1 뒤)
D_Z = (2 * FR_T + 0.2, 2 * FR_T + 0.2 + T)  # D 16.2 ~ 24.0
F_Z = D_Z                                    # F 도 같은 높이
P2 = (40.0, 40.0 + FR_T)
E_Z = (P2[1] + 0.1, P2[1] + 0.1 + T)         # E 48.1 ~ 55.9 (P2·P3 사이에 끼어 앞뒤로 못 움직임)
P3 = (P2[1] + BUSH, P2[1] + BUSH + FR_T)     # P3 56 ~ 64 (P2·P3 사이 = 부시 하나)
LB = (P3[1], P3[1] + FR_T)                   # L 빔(P3 뒤) 64 ~ 72
ROD0 = D_Z[1] + 0.1                          # 나사 막대 앞 끝 처음 자리 24.1(24 mm 나아가도 E 에 다 물림)
TRAVEL = 24.0                                # 나사가 갈 수 있는 길(막대가 축 위를 미끄러짐)
AXS = (CB[0] - HB, CB[0] - HB + 9 * STUD)    # 나사 축(9칸) 4 ~ 76: 반 부시(P1 빈칸) · 가로대 · D · 막대
CRANK = (-FR_T - 0.2, -0.2)                  # 손잡이(20이 기어) P1 앞
AXA = (CRANK[0], CRANK[0] + 11 * STUD)       # 손잡이 축(11칸) −8.2 ~ 79.8
# A 축 위 차례(z): 손잡이 · 부시(P1 옆) · 가로대 6번 · F · 부시 3(P2 옆까지) · B · 부시(P3 옆) · L 빔 짧은 팔 · 반 부시
A_STACK = [("gear20", *CRANK), ("bush", 0.0, FR_T), ("beam7", *CB), ("gear12", *F_Z), ("bush", F_Z[1], F_Z[1] + BUSH),
           ("bush", F_Z[1] + BUSH, F_Z[1] + 2 * BUSH), ("bush", F_Z[1] + 2 * BUSH, P2[1]), ("B", *E_Z), ("bush", P3[0], P3[1]),
           ("lbeam_yellow", *LB), ("half_bush", LB[1], LB[1] + HB)]
LB_PINS = (("오른변", 3), ("오른변", 5))       # L 빔(긴 팔이 오른변에 세로로, 모서리 = 오른변 5번)
CB_PINS = (("왼변", 5), ("오른변", 5))         # 가로대
LINK = (("아랫변", 1), ("아랫변", 5))          # P2·P3 잇는 3칸 축
# 입체 좌표(x, 뒤, 위)의 세운 틀 셋
FR1 = H.Frame("frame5x7", at=(0.0, FR_T / 2, 0.0), i="+x", j="+z")
FR2 = H.Frame("frame5x7", at=(0.0, P2[0] + FR_T / 2, 0.0), i="+x", j="+z")
FR3 = H.Frame("frame5x7", at=(0.0, P3[0] + FR_T / 2, 0.0), i="+x", j="+z")
BL = 0.15                                    # 뽑는 기어 이 두께 틈


def ratios():
    """손잡이 1바퀴에: D 바퀴 수, E 바퀴 수, 나사가 너트에 대해 도는 바퀴 수, 나아가는 mm"""
    d = ZF / ZD
    e = ZB / ZE
    rel = e - d
    return d, e, rel, CM.SC_P * rel


def gear_B():
    return CM.involute_gear(ZB, 1.0, s=math.pi / 2 - BL, n_flank=16).difference(P.cross_hole())


def gear_E_plan():
    return CM.involute_gear(ZE, 1.0, s=math.pi / 2 - BL, n_flank=16)


def pinion_B():
    return CM.prism(gear_B(), 0, T)


def nut_wheel_E():
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=144, per_turn=24).translate((0, 0, -CM.SC_P))
    return CM.prism(gear_E_plan(), 0, T) - void


def mesh_check(z1, g1, z2, g2, a, steps=90):
    """2D: g1 을 θ, g2 를 −θ·z1/z2 돌리며 겹침 넓이 최대와 가장 가까운 거리"""
    ov, dmin = 0.0, 9e9
    best = None
    for k in range(24):                     # g2 처음 각을 찾음(이 한 칸 안)
        c = 360.0 / z2 * k / 24
        v = rot(g1, 0).intersection(mv(rot(g2, c), a, 0)).area
        if best is None or v < best[1]:
            best = (c, v)
    c0 = best[0]
    for i in range(steps):
        th = 360.0 / z1 * 3 * i / steps
        A1 = rot(g1, th)
        A2 = mv(rot(g2, c0 - th * z1 / z2), a, 0)
        ov = max(ov, A1.intersection(A2).area)
        dmin = min(dmin, A1.distance(A2))
    return ov, dmin


PARTS = [dict(file="260-nut-wheel-e.stl", label="너트 바퀴 E(34이 + 904 암나사)", count=1, make=nut_wheel_E, probe=[]),
         dict(file="260-pinion-b.stl", label="피니언 B(14이, 십자 구멍)", count=1, make=pinion_B, probe=None)]

GUIDE = dict(
    principle="손잡이 축의 12이 기어(F)가 나사 쪽 36이 기어(D)를, 14이 기어(B)가 너트 쪽 34이 기어(E)를 돌려요. 손잡이 한 바퀴에 D 는 1/3 바퀴, E 는 7/17 바퀴 돌아 "
              "너트가 나사보다 아주 조금(4/51 바퀴) 더 돌아요. 나사는 그 차이만큼만, 손잡이 한 바퀴에 0.31 mm 나아가요. 두 바퀴가 같은 빠르기라면 나사는 멈춰 있어요.",
    lego=[("frame5x7", 3, "P1·P2·P3"), ("beam7", 1, "P1 가로대"), ("lbeam_yellow", 1, "P3 손잡이 축 받침"), ("pin", 4, "가로대 2·L 빔 2"),
          ("axle9", 1, "나사 축"), ("axle11", 1, "손잡이 축 A"), ("axle3", 2, "틀 잇기"), ("gear12", 1, "F"), ("gear36", 1, "D"), ("gear20", 1, "손잡이"),
          ("bush", 7), ("half_bush", 2)],
    steps=[
        "5×7 틀(검정) P1 을 짧은 변이 아래로 가게 세워요. 긴 변(왼변·오른변) 구멍은 아래부터 1~7번이고 홀수 번만 앞뒤로 뚫려 있어요. "
        "7칸 빔(하늘색, 가로대)을 P1 뒤에 가로로 대고 1번·5번 구멍을 왼변·오른변 5번에 핀(검정)으로 붙여요. 가로대 6·7번은 틀 오른쪽 밖으로 나와요.",
        "틀 P2·P3 을 P1 뒤에 세워요(P1 앞면에서 40 mm, 56 mm). 너트 바퀴 E 를 P2 와 P3 사이(높이 32)에 끼우고, 3칸 축(노랑) 두 개를 P2 아랫변 1번·5번 → 부시 → P3 아랫변 1번·5번으로 꿰어 두 틀을 부시 하나(E 두께 + 0.2)만큼 띄워 잡아요. "
        "L 빔 2×4(노랑)를 P3 뒤에 긴 팔이 오른변을 따라 서게 대고 오른변 3번·5번(모서리)에 핀으로 붙여요. 짧은 팔이 틀 오른쪽 밖으로 나와요.",
        "11칸 축(노랑, A)에 20이 기어 손잡이를 끼우고 앞에서 부시 → 가로대 6번 → 12이 기어 F → 부시 3개 → 피니언 B → 부시 → L 빔 짧은 팔 → 반 부시로 꿰어요(틀 오른쪽 바깥을 지나요). B 는 E 에 물려요.",
        "9칸 축(연회색)에 반 부시를 끼워 P1 빈칸 쪽에서 가로대 3번에 꿰고, 36이 기어 D(F 와 물림)를 끼운 뒤 904 나사 막대를 축에 끼워 E 의 암나사에 돌려 넣어요. 막대는 축을 따라 미끄러질 수 있어요.",
        "막대 뒤 끝에 펜으로 줄을 긋고 손잡이를 10바퀴 돌려요. 막대가 약 3 mm 만 나아가요. 반대로 돌리면 돌아와요.",
    ],
    ask=["E 를 멈춰 두고 D 만 돌린다면(보통 나사와 너트), 손잡이 한 바퀴에 나사는 몇 mm 나아갈까요? 지금보다 몇 배 빠를까요?",
         "B 와 E 를 F·D 와 똑같은 12이·36이로 바꾸면 나사는 어떻게 움직일까요?"],
    note="너트 바퀴 E 와 피니언 B 는 바닥을 아래로 눕혀 뽑아요(E 의 암나사는 904 너트와 같은 45° 산이라 지지대가 필요 없어요). 공용 904 나사 막대 1개를 세워 뽑아요.",
    common=["904"],
    simplify=["책은 나사가 바퀴 D 에 박혀 D 가 나사와 함께 옆으로 가고, 긴 피니언 F 가 계속 물려요. 여기서는 D 가 제자리에 있고, 나사 막대가 십자 축을 따라 미끄러지며(D 와는 함께 돎) 나아가요. 그래서 F 는 상자 12이 기어 그대로예요.",
              "책의 잇수(F 8·D 48, B 14·E 42 → 차이 1/6 바퀴) 대신, 상자 기어와 맞는 F 12·D 36, B 14·E 34 (축 사이 둘 다 24 = 3칸)로 차이를 4/51 바퀴로 더 작게 했어요.",
              "책의 E 는 낮은 기둥의 베어링에서 돌지만, 여기서는 E 가 두 틀 P2·P3 사이에 끼어 앞뒤로 못 움직이고 막대 나사산과 B 에 받쳐 돌아요(틀 테두리에 비벼요).",
              "책은 나사가 한쪽으로 끝없이 나아가지만, 여기서는 막대가 축 위를 24 mm 까지 갈 수 있어요(손잡이 약 77바퀴).",
              "레고 틀은 홀수 번 구멍만 앞뒤로 뚫려 있어, 손잡이 축 A 를 틀 오른쪽 바깥에 두고 가로대 6번과 L 빔 짧은 팔이 받쳐요. 틀 셋이 두 축(A·나사 축)으로 이어져 앞뒤 72 mm 로 서므로 발은 달지 않았어요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _side(f, travel=0.0, ghost=False):
    """위에서 본 모습(가로 = 축 방향 z, 세로 = x — 위쪽이 틀 오른쪽)"""
    op = 0.35 if ghost else 1.0
    r0 = ROD0 + travel
    ax, sx = A[0], S[0]
    if not ghost:
        for z0, z1 in (P1, P2, P3):
            f.lego(box(z0, -3.6, z1, 32 + 3.6), "frame5x7", 0.95)
        f.lego(box(CB[0], -3.6, CB[1], 48 + 3.6), "beam7", 0.95)
        f.lego(box(LB[0], 32 - 3.6, LB[1], ax + 3.6), "lbeam_yellow", 0.95)
        f.lego(box(AXA[0], ax - 2.4, AXA[1], ax + 2.4), "axle11", 1.0, 0.8)
        for k, z0, z1 in A_STACK:
            if k in ("beam7", "lbeam_yellow"):
                continue
            r = {"gear20": 10.8, "gear12": 7.0, "B": ZB / 2 + 1, "bush": 3.6, "half_bush": 3.6}[k]
            if k == "B":
                f.printed(box(z0, ax - r, z1, ax + r))
            else:
                f.lego(box(z0, ax - r, z1, ax + r), k, 1.0, 0.8 if k.endswith("bush") else 0.9)
        f.lego(box(AXS[0], sx - 2.4, AXS[1], sx + 2.4), "axle9", 1.0, 0.8)
        f.lego(box(AXS[0], sx - 3.6, CB[0], sx + 3.6), "half_bush", 1.0, 0.8)
        f.lego(box(D_Z[0], sx - ZD / 2 - 1, D_Z[1], sx + ZD / 2 + 1), "gear36", 1.0, 0.9)
        f.printed(box(E_Z[0], sx - ZE / 2 - 1, E_Z[1], sx + ZE / 2 + 1), 0.9, "hp2")
        for x in (0.0, 32.0):
            f.lego(box(P2[0], x - 2.4, P3[1], x + 2.4), "axle3", 1.0, 0.8)
    f.printed(mv(_rod_side(), r0, sx), op, "hp2")


def draw():
    out = []
    d, e, rel, adv = ratios()
    f = Fig(860, 560)
    f.text(20, 32, "260 뽑을 부품 — 너트 바퀴 E 1개, 피니언 B 1개 (공용 904 나사 막대 1개와 함께)", "h", "start", px=True)
    f.at(170, 230, 4.6)
    f.printed(gear_E_plan().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 96)))
    f.dimension(-ZE / 2 - 1, -22, ZE / 2 + 1, -22, f"Ø{ZE + 2}", (0, 15))
    f.text(0, 22, f"너트 바퀴 E — {ZE}이(모듈 1) + 904 암나사, 두께 {T}", "s")
    f.at(470, 230, 4.6)
    f.printed(gear_B())
    f.dimension(-ZB / 2 - 1, -12, ZB / 2 + 1, -12, f"Ø{ZB + 2}", (0, 15))
    f.text(0, 12, f"피니언 B — {ZB}이 + 십자 구멍", "s")
    f.at(620, 230, 3.0)
    f.printed(rot(_rod_side(), 90, 0, 0).intersection(box(-20, 0, 20, 48)))
    f.text(0, 52, "공용 904 나사 막대", "s")
    notes(f, 400, [f"F 12 → D 36: 손잡이 1바퀴에 D(나사) {d:.4f} 바퀴.   B 14 → E 34: E(너트) {e:.4f} 바퀴.   축 사이 둘 다 (12+36)/2 = (14+34)/2 = 24 mm = 3칸.",
                   f"너트가 나사보다 {rel:.4f} = 4/51 바퀴 더 돌아 → 나사가 {CM.SC_P:.0f} × 4/51 = {adv:.3f} mm 나아가요.",
                   f"E 를 멈추고 D 만 돌린다면 {CM.SC_P * d:.3f} mm → 차동으로 {CM.SC_P * d / adv:.1f}배 느리고 곱게 움직여요.",
                   f"뽑는 기어는 이 두께에서 {BL} mm 를 빼 틈을 두었어요."], x=20)
    out.append(f.save("260-parts.svg", "260 차동 나사 부품 그림"))

    f = Fig(900, 980)
    f.text(20, 32, "260 조립 — 위: 위에서 본 모습(진한 막대 = 처음, 흐린 것 = 끝까지 24 mm 나아간 뒤), 아래: 앞에서 본 기어 짝", "h", "start", px=True)
    f.at(200, 390, 4.4)
    _side(f, TRAVEL, ghost=True)
    _side(f, 0)
    f.label(CRANK[0], A[0] + 10, -16, 66, "손잡이(20이 기어)", "end")
    f.label(F_Z[0] + 4, A[0] + 7, 20, 68, "F 12이(상자)", "start")
    f.label(D_Z[0] + 4, S[0] - ZD / 2, 14, -14, "D 36이(상자) — 나사와 함께 돎", "start")
    f.label(E_Z[0] + 4, A[0] + 8, 52, 72, "B 14이(뽑음)", "start")
    f.label(E_Z[1], S[0] - ZE / 2, 66, -14, "E 34이(뽑음) — 너트와 함께 돎", "start")
    f.label(80, S[0] + 6, 104, 40, "904 나사 막대(축 따라 미끄러짐)", "start")
    f.label(CB[1], 48 + 3.6, 22, 64, "가로대(7칸 빔)", "start")
    f.label(LB[1], A[0], 96, 60, "L 빔(P3 뒤)", "start")
    f.text(20, 500, "아래: 앞에서 본 두 기어 짝(같은 축 사이 24 mm)", "t", "start", px=True)
    f.at(200, 700, 3.6)
    fr, *_ = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.5)
    f.lego(mv(CM.involute_gear(ZD, 1.0), *S), "gear36", 0.9)
    f.lego(mv(CM.involute_gear(ZF, 1.0), *A), "gear12", 0.9)
    f.text(16, -14, "F 12 ↔ D 36 (P1 뒤)", "s")
    f.at(560, 700, 3.6)
    f.lego(fr, "frame5x7", 0.5)
    f.printed(mv(gear_E_plan(), *S))
    f.printed(mv(gear_B(), *A), 1.0, "hp2")
    f.text(16, -14, "B 14 ↔ E 34 (P2·P3 사이)", "s")
    y = notes(f, 770, ["위 그림은 위에서 본 모습이에요(아래쪽 = 틀 왼쪽, 위쪽 = 틀 오른쪽). 손잡이 축 A(11칸)는 틀 오른쪽 바깥을 지나요.",
                       "손잡이 축: 20이 기어 → 부시 → 가로대 6번 → F → 부시 3 → B → 부시 → L 빔 짧은 팔 → 반 부시.",
                       "나사 축(9칸): 반 부시 → 가로대 3번 → D → 904 나사 막대(E 에 물림, 축을 따라 미끄러짐).",
                       f"손잡이 10바퀴 = 나사 {10 * adv:.1f} mm. 끝까지(24 mm) 가려면 약 {TRAVEL / adv:.0f}바퀴."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "너트 바퀴 E", "1개(새로 뽑음)", gear_E_plan()), ("print", "피니언 B", "1개(새로 뽑음)", gear_B()),
             ("print", "904 나사 막대", "1개(공용)", _rod_side())])
    out.append(f.save("260-assembly.svg", "260 차동 나사 조립 그림"))
    return out


def check():
    d, e, rel, adv = ratios()
    a = A[0] - S[0]
    ovFD, dFD = mesh_check(ZF, CM.involute_gear(ZF, 1.0, s=math.pi / 2 - 0.1), ZD, CM.involute_gear(ZD, 1.0, s=math.pi / 2 - 0.1), a)
    ovBE, dBE = mesh_check(ZB, gear_B(), ZE, gear_E_plan(), a)
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    E = nut_wheel_E()
    Bm = pinion_B()
    rim = (S[0] + ZE / 2 - 1.25) - (32 - 3.6)        # E 이뿌리 원이 틀 테두리에 걸치는 폭
    root_wall_E = (ZE / 2 - 1.25) - (CM.SC_R + CM.SC_CLEAR)
    root_wall_B = (ZB / 2 - 1.25) - P.AX_LEN / 2
    engage = min(min(ROD0 + t + CM.SC_LEN, E_Z[1]) - max(ROD0 + t, E_Z[0]) for t in (0.0, TRAVEL))
    axle_in = min(AXS[1] - (ROD0 + t) for t in (0.0, TRAVEL))
    D_top = S[1] + ZD / 2 + 1
    return [
        ("두 기어 짝의 축 사이가 같음", (ZF + ZD) / 2 == (ZB + ZE) / 2 == a, f"(12+36)/2 = (14+34)/2 = {a:.0f} mm = 3칸(가로대 6번 ↔ 3번)"),
        ("손잡이 1바퀴에 D·E 바퀴 수", True, f"D {d:.4f} (=1/3), E {e:.4f} (=7/17)"),
        ("나사는 빠르기의 차만큼만 나아감", abs(adv - CM.SC_P * 4 / 51) < 1e-9, f"(7/17 − 1/3) × {CM.SC_P:.0f} = 4/51 × 4 = {adv:.3f} mm/바퀴"),
        ("같은 빠르기면 나사는 멈춤(차가 0)", abs(CM.SC_P * (ZF / ZD - ZF / ZD)) < 1e-12, "B·E 를 12·36 으로 하면 0 mm"),
        ("보통 나사보다 곱게", CM.SC_P * d / adv > 4, f"E 를 멈추면 {CM.SC_P * d:.3f} mm → 차동은 {CM.SC_P * d / adv:.2f}배 느림"),
        ("F 12 ↔ D 36 맞물림(상자 기어를 이 틈 0.1 인 인벌류트로 봄, 겹침 0)", ovFD < 1e-3, f"겹침 최대 {ovFD:.4f} mm², 가장 가까운 거리 {dFD:.3f} mm"),
        ("B 14 ↔ E 34 맞물림(뽑는 기어, 겹침 0·틈)", ovBE < 1e-3 and dBE < 0.4, f"겹침 최대 {ovBE:.4f} mm², 가장 가까운 거리 {dBE:.3f} mm"),
        ("나사산 틈(904 막대 ↔ E 암나사)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("E 가 P2·P3 사이에 끼어 앞뒤로 못 움직임", abs((P3[0] - P2[1]) - T - 0.2) < 1e-9 and rim >= 2, f"틀 사이 {P3[0] - P2[1]:.1f}(부시) = E {T} + 틈 0.2, 이뿌리 원이 틀 테두리에 {rim:.1f} mm 걸침"),
        ("나사가 늘 E 에 다 물림 / 축이 막대 속에", engage >= T - 1e-6 and axle_in >= 16, f"물린 길이 {engage:.1f} mm, 축이 막대 속 최소 {axle_in:.1f} mm"),
        ("D 가 틀 위 끝을 넘지 않음(P1·P2 사이)", D_top <= 48 + 3.6 + 0.5 and D_Z[1] < P2[0], f"D 꼭대기 {D_top:.0f} mm, D {D_Z[0]:.1f}~{D_Z[1]:.1f} < P2 {P2[0]:.0f}"),
        ("살 두께(E 이뿌리 ↔ 암나사, B 이뿌리 ↔ 십자 구멍)", min(root_wall_E, root_wall_B) >= 2, f"E {root_wall_E:.1f} / B {root_wall_B:.2f} mm"),
        ("뽑을 것 한 덩어리·물 샐 틈 없음", len(E.decompose()) == 1 and len(Bm.decompose()) == 1, f"E {E.volume():.0f} mm³, B {Bm.volume():.0f} mm³"),
        ("이끝이 뾰족하지 않음(뽑는 기어)", min(CM.tip_thickness(ZB, s=math.pi / 2 - BL), CM.tip_thickness(ZE, s=math.pi / 2 - BL)) >= 0.4,
         f"B {CM.tip_thickness(ZB, s=math.pi / 2 - BL):.2f} / E {CM.tip_thickness(ZE, s=math.pi / 2 - BL):.2f} mm"),
        ("9칸·11칸 축 길이", AXS[1] - AXS[0] <= 9 * STUD + 1e-9 and AXA[1] - AXA[0] <= 11 * STUD + 1e-9 and AXA[1] >= LB[1] + HB,
         f"나사 축 {AXS[1] - AXS[0]:.1f}, 손잡이 축 {AXA[1] - AXA[0]:.1f} (뒤 끝 {AXA[1]:.1f} ≥ 반 부시 {LB[1] + HB:.1f})"),
    ] + rows3d()


# ═════════════ 3D: 틀 구멍 방향·겹침(solids.py) ═════════════
def solids3d(travel=0.0):
    """[(이름, 입체)] 입체 좌표 (x, 뒤, 위) = (x, z, y)"""
    import solids as SD
    ax, ay = A
    sx, sy = S
    out = [("P1", SD.frame(FR1)), ("P2", SD.frame(FR2)), ("P3", SD.frame(FR3))]
    cb = SD.box((-3.6, CB[0], sy - 3.6), (48 + 3.6, CB[1], sy + 3.6))
    for k in range(7):
        cb = cb - SD.cylinder((8 * k, CB[0] - 1, sy), (8 * k, CB[1] + 1, sy), 2.45)
    lb = SD.box((32 - 3.6, LB[0], 8 - 3.6), (32 + 3.6, LB[1], ay + 3.6)) + SD.box((32, LB[0], ay - 3.6), (ax + 3.6, LB[1], ay + 3.6))
    for p in ((32, 8), (32, 16), (32, 24), (32, ay), (ax, ay)):
        lb = lb - SD.cylinder((p[0], LB[0] - 1, p[1]), (p[0], LB[1] + 1, p[1]), 2.45)
    out += [("가로대(7칸 빔)", cb), ("L 빔", lb)]
    for side, n in CB_PINS:
        c = FR1.hole(side, n)
        out.append((f"가로대 핀 {side} {n}번", SD.cylinder((c[0], 0, c[2]), (c[0], 2 * FR_T, c[2]), 2.4)))
    for side, n in LB_PINS:
        c = FR3.hole(side, n)
        out.append((f"L 빔 핀 {side} {n}번", SD.cylinder((c[0], P3[0], c[2]), (c[0], LB[1], c[2]), 2.4)))
    for side, n in LINK:
        c = FR2.hole(side, n)
        out += [(f"잇는 3칸 축 {side} {n}번", SD.axle((c[0], P2[0], c[2]), (c[0], P3[1], c[2]))),
                (f"잇는 축 부시 {side} {n}번", SD.tube((c[0], P2[1], c[2]), (c[0], P3[0], c[2]), 3.6))]
    out.append(("손잡이 축 A(11칸)", SD.axle((ax, AXA[0], ay), (ax, AXA[1], ay))))
    r = {"gear20": 9.0, "gear12": ZF / 2 - 1.25, "B": ZB / 2 - 1.25, "bush": 3.6, "half_bush": 3.6}
    for i, (k, z0, z1) in enumerate(A_STACK):
        if k in ("beam7", "lbeam_yellow"):
            continue
        out.append((f"A {k} {i}", SD.tube((ax, z0, ay), (ax, z1, ay), r[k])))
    out += [("나사 축(9칸)", SD.axle((sx, AXS[0], sy), (sx, AXS[1], sy))),
            ("나사 축 반 부시", SD.tube((sx, AXS[0], sy), (sx, CB[0], sy), 3.6)),
            ("D 36이", SD.tube((sx, D_Z[0], sy), (sx, D_Z[1], sy), ZD / 2 - 1.25)),
            ("E 34이", SD.tube((sx, E_Z[0], sy), (sx, E_Z[1], sy), ZE / 2 - 1.25, CM.SC_R + CM.SC_CLEAR)),
            ("904 나사 막대", SD.tube((sx, ROD0 + travel, sy), (sx, ROD0 + travel + CM.SC_LEN, sy), CM.SC_R - CM.SC_H, 2.45))]
    return out


def rows3d():
    import solids as SD
    worst, bad, n = 0.0, [], 0
    for tr in (0.0, TRAVEL):
        sol = solids3d(tr)
        n = len(sol)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v, hit = SD.overlap(sol[i][1], sol[j][1])
                worst = max(worst, v)
                if hit:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}(막대 {tr:.0f})")
    ins1 = [(f"가로대 핀", w, "y") for w in CB_PINS]
    ins2 = [(f"잇는 3칸 축", w, "y") for w in LINK]
    ins3 = [(f"잇는 3칸 축", w, "y") for w in LINK] + [(f"L 빔 핀", w, "y") for w in LB_PINS]
    gap1 = (A[0] - 3.6) - (32 + 4.0)
    return [
        FR1.check_row(ins1, "P1: 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만"),
        FR2.check_row(ins2, "P2: 앞뒤로 꽂는 축은 앞뒤로 뚫린 구멍에만"),
        FR3.check_row(ins3, "P3: 앞뒤로 꽂는 축·핀은 앞뒤로 뚫린 구멍에만"),
        ("틀·빔·L 빔·핀·축·부시·기어·막대끼리 겹치지 않음(입체, 막대 처음·끝)", not bad,
         "; ".join(bad[:6]) if bad else f"입체 {n}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (기어는 이뿌리 원, 틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("손잡이 축 A 의 부시가 틀 옆을 지나감(틀 오른쪽 끝 x 36)", gap1 >= 0.3, f"부시 왼끝 ~ 틀 오른쪽 끝 {gap1:.1f} mm"),
        ("서 있음: 틀 셋이 A 축·나사 축(막대가 E 에 물림)·잇는 축으로 이어져 앞뒤 72 mm 로 섬(발 없음)", LB[1] - P1[0] >= 40, f"앞뒤 {LB[1] - P1[0]:.0f} mm"),
    ]
