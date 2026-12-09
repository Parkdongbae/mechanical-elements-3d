# 413 하울렛의 조절식 마찰 바퀴 — 바퀴 A 는 고무 원판(상자의 작은 바퀴 타이어)을 두 판 사이에 끼운 것이다. 너트 B(공용 904 너트)를 조이면
# 두 판이 고무를 옆에서 눌러 고무가 바깥으로 부풀고, 아래 바퀴(새로 뽑음)의 V 홈을 더 세게 눌러 미끄러지지 않고 더 큰 힘을 전한다.
# 아래 바퀴를 손잡이로 돌리면 A 가 마찰로 따라 돈다(톱니 없음). 45번(V 홈 마찰 바퀴)을 고친 것.
# 설계표: docs/mm507-sheets/413.md (책: A = V 가장자리 고무 원판 + 금속판 둘 + 너트 B, 아래 = V 홈 바퀴, 구름 반지름 비 1.86)
# 새로 뽑는 부품: 앞 판(904 암나사 + 고무를 끼우는 허브) 1개, 뒤 판(둥근 구멍) 1개, 아래 V 홈 바퀴 1개. 나사 막대·너트는 공용 904. 고무 = 상자 작은 바퀴의 검은 타이어.
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 56 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
#     아래 바퀴 축(손잡이) = 윗변 1번 (0,48), A 축 = 윗변 5번 (32,48) — 축 사이 32. 축 방향 z: 앞 틀 안쪽 면이 0.
import math

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 413
NAME = "하울렛의 조절식 마찰 바퀴"

LOW = (0.0, 48.0)                # 아래 바퀴(V 홈) 축 — 손잡이로 돌림
UP = (32.0, 48.0)                # A 축
C = UP[0] - LOW[0]               # 축 사이 32
BUSH, HB = 8.0, 4.0
GAP = CM.SC_LEN + 2 * HB         # 두 틀 안쪽 면 사이 56
# 고무(상자 작은 바퀴 타이어, 어림 치수)
TI_RO, TI_RI, TI_W = 12.0, 9.0, 7.0
# A 의 판
PL_R = 11.0                      # 두 판 반지름(고무가 1 mm 밖으로 나옴)
PL_T = 3.0
HUB_R = TI_RI                    # 고무를 끼우는 허브 반지름 9
HUB_W = 5.5                      # 허브 폭 = 가장 세게 눌렀을 때 고무 폭
ZC = 27.0                        # 고무 가운데 면(z)
F_Z = (ZC - TI_W / 2 - PL_T, ZC - TI_W / 2)          # 앞 판 20.5 ~ 23.5 (허브는 23.5 ~ 29.0)
# 아래 V 홈 바퀴
LW_R = C - PL_R - 0.5            # 테 반지름 20.5 (판과 틈 0.5)
LW_W = 6.0
LW_Z = (ZC - LW_W / 2, ZC + LW_W / 2)
GR_D = 1.0                       # V 홈 깊이(90°)
MU = 0.6                         # 고무 ↔ 플라스틱 마찰(어림)


def r_out(squeeze):
    """고무를 옆에서 squeeze mm 눌렀을 때 바깥 반지름(부피가 그대로라고 보고 모두 바깥으로 부푼다고 어림)"""
    w = TI_W - squeeze
    return math.sqrt(TI_RI ** 2 + (TI_RO ** 2 - TI_RI ** 2) * TI_W / w)


def back_z(squeeze):
    """뒤 판 앞면 z"""
    return ZC + TI_W / 2 - squeeze


def front_plate():
    """앞 판: 바닥(판) + 허브(고무 안쪽), 904 암나사가 꿰뚫음. 뽑는 자세 = 판이 바닥"""
    body = CM.prism(Point(0, 0).buffer(PL_R, 96), 0, PL_T) + CM.prism(Point(0, 0).buffer(HUB_R, 96), PL_T - 0.01, PL_T + HUB_W)
    L = PL_T + HUB_W
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, L + 2 * CM.SC_P, n_sec=144, per_turn=24).translate((0, 0, -CM.SC_P))
    return body - void


def back_plate():
    return CM.prism(Point(0, 0).buffer(PL_R, 96).difference(Point(0, 0).buffer(CM.SC_R + 0.4, 96)), 0, PL_T)


def lower_profile():
    """아래 바퀴 반지름-높이 단면(가로 r, 세로 z, 바닥 0): 가운데에 90° V 홈 깊이 1"""
    h = LW_W / 2
    return Polygon([(0, 0), (LW_R, 0), (LW_R, h - GR_D), (LW_R - GR_D, h), (LW_R, h + GR_D), (LW_R, LW_W), (0, LW_W)])


def lower_wheel():
    body = CM.cross_section(lower_profile()).revolve(192)
    return body - CM.prism(P.cross_hole(), -1, LW_W + 1)


def roll():
    """구름: 고무 끝이 V 홈 벽에 닿는 곳에서 두 겉면 빠르기가 같다 → A 가 아래 바퀴보다 빠르다"""
    rA = C - (LW_R - GR_D / 2)                 # 고무가 닿는 A 쪽 반지름(홈 깊이 반쯤)
    rL = LW_R - GR_D / 2
    return rL / rA, rA, rL


def press(squeeze):
    """고무 끝이 홈 바닥보다 얼마나 더 들어가려 하는가(+면 눌림)"""
    return r_out(squeeze) - (C - (LW_R - GR_D))


def traction(squeeze, k=2.0):
    """끄는 힘 어림(고무 눌림 1 mm 당 k N 라고 보고, V 홈 쐐기로 1/sin45° 배)"""
    n = max(0.0, press(squeeze) + 0.5) * k
    return MU * n / math.sin(math.radians(45))


PARTS = [dict(file="413-front-plate.stl", label="앞 판(904 암나사 + 고무 허브)", count=1, make=front_plate, probe=[]),
         dict(file="413-back-plate.stl", label="뒤 판(둥근 구멍)", count=1, make=back_plate, probe=[]),
         dict(file="413-v-wheel.stl", label="아래 V 홈 바퀴(십자 구멍)", count=1, make=lower_wheel, probe=None)]

GUIDE = dict(
    principle="아래 바퀴를 돌리면 위 바퀴 A 가 톱니 없이 마찰로 따라 돌아요. A 의 고무가 아래 바퀴의 V 홈에 끼어 두 비탈을 눌러요. "
              "너트 B 를 조이면 두 판이 고무를 옆에서 눌러 고무가 바깥으로 부풀고, 홈을 더 세게 눌러 미끄러지지 않고 더 큰 힘을 전해요. 풀면 쉽게 미끄러져요.",
    lego=[("frame5x7", 2, "앞·뒤 틀"), ("axle11", 2, "두 바퀴 축"), ("bush", 6), ("half_bush", 4), ("gear36", 1, "손잡이"),
          ("gear12", 1, "A 표시"), ("tire_small", 1, "검은 타이어만")],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 윗변 구멍은 왼쪽부터 1~5번이에요.",
        "A 만들기: 공용 904 나사 막대에 앞 판을 판이 앞(손잡이 쪽)으로 오게 돌려 넣어 막대 앞 끝에서 16.5 mm 에 두어요. 작은 바퀴의 검은 타이어(흰 테는 빼요)를 허브에 끼우고, 뒤 판 → 공용 904 너트(B)를 끼워 손으로 살짝 조여요.",
        "11칸 축(노랑)에 12이 기어(검정, A 표시)를 끼우고 앞 틀 윗변 5번 → 반 부시 → A(막대) → 반 부시 → 뒤 틀 윗변 5번 → 반 부시 순으로 꿰어요.",
        "다른 11칸 축에 36이 기어(검정, 손잡이)를 끼우고 앞 틀 윗변 1번 → 부시 셋 → 아래 V 홈 바퀴 → 부시 셋 → 뒤 틀 윗변 1번 → 반 부시로 꿰어요. 고무가 V 홈에 들어가요.",
        "손잡이를 돌려 A 가 따라 도는지 봐요. 12이 기어를 손가락으로 살짝 잡아 멈춰 보고, 너트 B 를 더 조인 뒤 다시 해 봐요. 조일수록 잘 미끄러지지 않아요.",
    ],
    ask=["아래 바퀴를 한 바퀴 돌리면 A 는 몇 바퀴 돌까요? 두 바퀴의 닿는 곳 반지름으로 어림해 봐요.",
         "너트를 조이면 왜 고무가 바깥으로 부풀까요? 고무 대신 딱딱한 플라스틱 원판이면 어떻게 될까요?"],
    note="앞 판은 판을 바닥에(허브와 암나사가 위로), 뒤 판과 아래 V 홈 바퀴는 바닥을 아래로 눕혀 뽑아요(V 홈 아래 비탈은 45° 라 지지대가 필요 없어요). 공용 904 나사 막대 1개와 너트 1개도 뽑아 써요. "
         "타이어 크기는 어림이라 실제로 끼워 보고, 헐렁하면 너트를 더 조여요.",
    common=["904"],
    simplify=["책은 V 가장자리 고무 원판이지만, 여기서는 상자 작은 바퀴의 둥근 타이어를 고무 원판으로 써요. 아래 바퀴의 V 홈은 고무 끝만 들어가게 얕게(1 mm) 했어요.",
              "책의 금속판 둘 대신 뽑은 판 둘, 너트 B 는 공용 904 너트예요. 앞 판은 막대에 나사로 물려 있어 너트와 함께 고무를 조여요(허브가 너무 세게 누르지 못하게 막아요).",
              "책은 두 바퀴가 위·아래지만, 여기서는 세운 틀 윗변에 두 축을 나란히(축 사이 32) 놓았어요. 구름 반지름 비는 약 1.7(책 1.86)이에요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _sym(g):
    return unary_union([g, affinity.scale(g, -1, 1, origin=(0, 0))])


def _top(f, squeeze):
    """위에서 본 단면(가로 = 축 방향 z, 세로 = 틀 x): 두 축을 지나는 면"""
    for z0 in (-T, GAP):
        f.lego(box(z0, -3.6, z0 + T, 32 + 3.6), "frame5x7", 0.95)
    # A 축
    f.lego(box(-2 * T - 0.2, UP[0] - 2.4, GAP + T + HB, UP[0] + 2.4), "axle11", 1.0, 0.8)
    f.lego(box(-2 * T - 0.2, UP[0] - 7.5, -T - 0.2, UP[0] + 7.5), "gear12", 1.0, 0.9)
    for z0 in (0, GAP - HB, GAP + T):
        f.lego(box(z0, UP[0] - 3.6, z0 + HB, UP[0] + 3.6), "half_bush", 1.0, 0.8)
    f.printed(mv(_rod_side(), HB, UP[0]), 0.5, "hp2")
    f.printed(box(F_Z[0], UP[0] - PL_R, F_Z[1], UP[0] + PL_R))
    f.printed(box(F_Z[1], UP[0] - HUB_R, F_Z[1] + HUB_W, UP[0] + HUB_R), 0.8, "hp2")
    ro = r_out(squeeze)
    w = TI_W - squeeze
    tire = box(F_Z[1], UP[0] - ro + 1.2, F_Z[1] + w, UP[0] - HUB_R).buffer(1.2, 16).union(
        box(F_Z[1], UP[0] + HUB_R, F_Z[1] + w, UP[0] + ro - 1.2).buffer(1.2, 16))
    f.path(tire, "#27272a", "#000000", 0.8)
    bz = back_z(squeeze)
    f.printed(box(bz, UP[0] - PL_R, bz + PL_T, UP[0] + PL_R))
    f.printed(box(bz + PL_T, UP[0] - 10, bz + PL_T + T, UP[0] + 10), 0.9, "hp2")
    # 아래 바퀴 축
    f.lego(box(-2 * T - 0.2, LOW[0] - 2.4, GAP + T + HB, LOW[0] + 2.4), "axle11", 1.0, 0.8)
    f.lego(box(-2 * T - 0.2, LOW[0] - 19, -T - 0.2, LOW[0] + 19), "gear36", 1.0, 0.9)
    for z0 in (0, BUSH, 2 * BUSH, LW_Z[1], LW_Z[1] + BUSH, LW_Z[1] + 2 * BUSH):
        f.lego(box(z0, LOW[0] - 3.6, z0 + BUSH, LOW[0] + 3.6), "bush", 1.0, 0.8)
    f.lego(box(GAP + T, LOW[0] - 3.6, GAP + T + HB, LOW[0] + 3.6), "half_bush", 1.0, 0.8)
    prof = rot(_sym(lower_profile()), -90, 0, 0)             # (r, z) → (z, −r)
    f.printed(mv(rot(prof, 180, 0, 0), LW_Z[0] + LW_W, LOW[0]).intersection(box(-50, LOW[0], 80, LOW[0] + 30)))


def draw():
    out = []
    ratio, rA, rL = roll()
    f = Fig(860, 560)
    f.text(20, 32, "413 뽑을 부품 — 앞 판·뒤 판·아래 V 홈 바퀴 각 1개 (공용 904 나사 막대 + 너트, 상자 타이어와 함께)", "h", "start", px=True)
    f.at(120, 220, 4.6)
    fp = _sym(Polygon([(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 0), (PL_R, 0), (PL_R, PL_T), (HUB_R, PL_T), (HUB_R, PL_T + HUB_W),
                       (CM.SC_R - CM.SC_H + CM.SC_CLEAR, PL_T + HUB_W)]))
    f.printed(fp)
    f.dimension(-PL_R, -4, PL_R, -4, f"Ø{2 * PL_R:.0f}", (0, 15))
    f.text(0, PL_T + HUB_W + 4, "앞 판 단면(허브 Ø18, 폭 5.5, 904 암나사)", "s")
    f.at(320, 220, 4.6)
    f.printed(_sym(Polygon([(CM.SC_R + 0.4, 0), (PL_R, 0), (PL_R, PL_T), (CM.SC_R + 0.4, PL_T)])))
    f.text(0, PL_T + 4, "뒤 판 단면(둥근 구멍 Ø12.8)", "s")
    f.at(560, 220, 3.6)
    f.printed(_sym(lower_profile()))
    f.dimension(-LW_R, -4, LW_R, -4, f"Ø{2 * LW_R:.0f}", (0, 15))
    f.text(0, LW_W + 4, "아래 V 홈 바퀴 단면(90° 홈 깊이 1)", "s")
    notes(f, 360, [f"고무(타이어, 어림 바깥 Ø{2 * TI_RO:.0f}·안 Ø{2 * TI_RI:.0f}·폭 {TI_W:.0f})를 판 둘이 옆에서 누르면 부피가 그대로라 바깥으로 부풀어요.",
                   f"너트 1바퀴 = 뒤 판 {CM.SC_P:.0f} mm. 허브 폭 {HUB_W} 까지(1.5 mm) 누르면 바깥 반지름 {TI_RO:.1f} → {r_out(1.5):.2f} mm(어림).",
                   f"판 반지름 {PL_R:.0f} + 아래 바퀴 테 {LW_R:.1f} = {PL_R + LW_R:.1f}, 축 사이 {C:.0f}보다 작아서 판은 닿지 않고 고무만 홈에 들어가요.",
                   f"구름 반지름 A {rA:.1f} : 아래 {rL:.1f} → A 가 {ratio:.2f}배 빨리 돌아요."], x=20)
    out.append(f.save("413-parts.svg", "413 하울렛의 조절식 마찰 바퀴 부품 그림"))

    f = Fig(900, 900)
    f.text(20, 32, "413 조립 — 위에서 본 단면(두 축을 지나는 면). 위: 너트를 살짝 조인 모습, 아래: 허브까지 조인 모습", "h", "start", px=True)
    for row, (sq, title) in enumerate(((0.0, "살짝 조임 — 고무가 홈에 겨우 닿음(잘 미끄러짐)"), (1.5, "허브까지 조임 — 고무가 부풀어 홈을 세게 누름"))):
        oy = 330 + row * 340
        f.at(240, oy, 3.6)
        _top(f, sq)
        f.text(28, 60, title, "t")
        if row == 0:
            f.label(-2 * T, UP[0] + 6, -24, 46, "12이 기어(A 표시)", "end")
            f.label(-2 * T, LOW[0] - 16, -24, -14, "36이 기어 손잡이", "end")
            f.label(F_Z[0], UP[0] + PL_R, 8, 50, "앞 판", "end")
            f.label(back_z(sq) + PL_T + 3, UP[0] + 10, 60, 50, "공용 904 너트 B", "start")
            f.label(F_Z[1] + 2, UP[0] - TI_RO + 1, 70, 22, "고무(타이어)", "start")
            f.label(back_z(sq) + 1, UP[0] - PL_R, 70, 12, "뒤 판", "start")
            f.label(ZC, LOW[0] + LW_R - 1, 70, 2, "아래 V 홈 바퀴", "start")
        f.text(ZC, -26, f"고무 바깥 반지름 {r_out(sq):.2f} mm, 홈 바닥보다 {press(sq):+.2f} mm", "s")
    y = notes(f, 790, ["A 축(11칸): 12이 기어 → 앞 틀 5번 → 반 부시 → 904 나사 막대(앞 판·타이어·뒤 판·너트 B) → 반 부시 → 뒤 틀 5번 → 반 부시.",
                       "아래 축(11칸): 36이 기어 → 앞 틀 1번 → 부시 셋 → V 홈 바퀴 → 부시 셋 → 뒤 틀 1번 → 반 부시."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "앞 판", "1개(새로 뽑음)", Point(0, 0).buffer(PL_R, 32)), ("print", "뒤 판", "1개(새로 뽑음)", Point(0, 0).buffer(PL_R, 32).difference(Point(0, 0).buffer(6.4, 32))),
             ("print", "V 홈 바퀴", "1개(새로 뽑음)", Point(0, 0).buffer(LW_R, 32).difference(P.cross_hole())),
             ("print", "904 나사 막대", "1개(공용)", _rod_side()), ("print", "904 너트", "1개(공용)", CM.nut_plan_outer())])
    out.append(f.save("413-assembly.svg", "413 하울렛의 조절식 마찰 바퀴 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 위 계산의 좌표(가로 x, 세로 y, 축 방향 z)를 단계 그림 좌표로 옮겨 쓴다: x 그대로(오른쪽), 축 방향 z → 뒤(+y), 세로 y → 위(+z).
# 앞 틀(손잡이 쪽)이 앞(−y)이고, 앞에서 보면 윗변 1번(아래 V 홈 바퀴 축)이 왼쪽, 5번(A 축)이 오른쪽이다.
# 출력 부품은 제 좌표(축 = 제 z)에서 만들어 돌림(거울 아님)으로만 옮긴다 — 나사산 감김 방향이 바뀌지 않는다.
LT = H.THICK                                        # 레고 틀 두께 8
FRAME_F = H.Frame("frame5x7", at=(0.0, -LT / 2, 0.0), i="+x", j="+z")          # 앞 틀: y −8 ~ 0, 아랫변 구멍 높이 0
FRAME_B = H.Frame("frame5x7", at=(0.0, GAP + LT / 2, 0.0), i="+x", j="+z")     # 뒤 틀: y 56 ~ 64
AXIS_TURN = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]       # 제 (x, y, z) → (x, z, −y): 제 z → +y
AXLE_Y = (-2 * LT, -2 * LT + 11 * STUD)               # 두 11칸 축 y −16 ~ 72 (앞 기어 ~ 뒤 반 부시 + 4)
GEAR_Y = (-2 * LT, -LT)                               # 앞 기어(12이·36이) y −16 ~ −8


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 두 축 모두 윗변 모서리 구멍(틀 면에 수직, 앞뒤로 뚫림)"""
    return [("A 축", ("윗변", 5), "y"), ("아래 바퀴 축", ("윗변", 1), "y")]


def _on_axis(m, ax, y0, turn=0.0):
    """제 좌표(축 = 제 z, 아랫면 z 0)의 입체를 축 ax=(x, 높이) 위 y0 부터 놓기. turn = 제 z 둘레 돌림(나사산 자리 맞춤)"""
    return m.rotate((0, 0, turn)).transform(CM.mat(AXIS_TURN, (ax[0], y0, ax[1])))


def thread_turn(y0):
    """막대 앞 끝(y = HB)에서 y0 만큼 떨어진 암나사 부품을 막대 나사산에 맞추는 제 z 둘레 각(도)"""
    return (360.0 * (y0 - HB) / CM.SC_P) % 360.0


def rod_at(rod=None):
    return _on_axis(rod or CM.screw_rod(), UP, HB)


def front_plate_at(fp=None):
    return _on_axis(fp or front_plate(), UP, F_Z[0], thread_turn(F_Z[0]))


def back_plate_at(squeeze=0.0):
    return _on_axis(back_plate(), UP, back_z(squeeze))


def nut_at(squeeze=0.0, nut=None):
    y0 = back_z(squeeze) + PL_T
    return _on_axis(nut or CM.nut(), UP, y0, thread_turn(y0))


def vwheel_at():
    return _on_axis(lower_wheel(), LOW, LW_Z[0])


def bush_list():
    """(축, 키, y0, y1) — 두 축 위 부시·반 부시"""
    out = [(UP, "half_bush", 0.0, HB), (UP, "half_bush", GAP - HB, GAP), (UP, "half_bush", GAP + LT, GAP + LT + HB)]
    out += [(LOW, "bush", z0, z0 + BUSH) for z0 in (0.0, BUSH, 2 * BUSH, LW_Z[1], LW_Z[1] + BUSH, LW_Z[1] + 2 * BUSH)]
    out.append((LOW, "half_bush", GAP + LT, GAP + LT + HB))
    return out


def overlaps_3d(squeeze=0.0):
    """틀·축·기어·부시·출력 부품 입체끼리 겹친 부피(solids.py). 축 ↔ 제 십자 구멍(막대·V 홈 바퀴)은 뺀다. 고무 타이어는 눌려 닿는 것이 원리라 넣지 않음"""
    def at(ax, y):
        return (ax[0], y, ax[1])
    sol = [("앞 틀", S.frame(FRAME_F)), ("뒤 틀", S.frame(FRAME_B))]
    for nm, ax in (("A 축", UP), ("아래 축", LOW)):
        sol.append((nm, S.axle(at(ax, AXLE_Y[0]), at(ax, AXLE_Y[1]))))
    sol.append(("12이 기어", S.tube(at(UP, GEAR_Y[0]), at(UP, GEAR_Y[1]), 6.8)))
    sol.append(("36이 기어", S.tube(at(LOW, GEAR_Y[0]), at(LOW, GEAR_Y[1]), 18.8)))
    for k, (ax, key, y0, y1) in enumerate(bush_list()):
        sol.append((f"{key} {k}", S.tube(at(ax, y0), at(ax, y1), 3.6)))
    sol += [("904 막대", rod_at()), ("앞 판", front_plate_at()), ("뒤 판", back_plate_at(squeeze)), ("904 너트", nut_at(squeeze)),
            ("V 홈 바퀴", vwheel_at())]
    allowed = {("A 축", "904 막대"), ("아래 축", "V 홈 바퀴")}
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
    bad3 = [(sq, overlaps_3d(sq)) for sq in (0.0, 1.5)]
    ratio, rA, rL = roll()
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    fp, bp, lw = front_plate(), back_plate(), lower_wheel()
    plate_clear = C - PL_R - LW_R
    nut_z0 = back_z(1.5) + PL_T
    nut_axial = nut_z0 - LW_Z[1]
    ear_r = CM.NUT_EAR + 5.05
    front_on_rod = F_Z[0] - HB
    walls = dict(허브=HUB_R - CM.SC_R - CM.SC_CLEAR, 판=PL_R - CM.SC_R - CM.SC_CLEAR, 뒤판=PL_R - CM.SC_R - 0.4)
    t0, t1 = traction(0.0), traction(1.5)
    return [
        ("고무를 누르면 바깥으로 부풂(부피 그대로 어림)", r_out(1.5) > r_out(0.0), f"폭 {TI_W:.0f} → {TI_W - 1.5:.1f} mm: 반지름 {r_out(0):.2f} → {r_out(1.5):.2f} mm"),
        ("너트 1바퀴에 판이 다가오는 거리 = 피치(허브가 1.5 mm 에서 막음)", HUB_W == TI_W - 1.5, f"{CM.SC_P:.0f} mm/바퀴, 허브까지 {1.5 / CM.SC_P:.2f}바퀴"),
        ("살짝 조임: 고무가 홈에 겨우 닿음 / 허브까지: 홈 바닥을 누름", press(0.0) > -1.0 and press(1.5) > 0,
         f"홈 바닥 대비 {press(0.0):+.2f} → {press(1.5):+.2f} mm"),
        ("끄는 힘이 커짐(어림, 마찰 0.6, V 홈 쐐기 1/sin45°)", t1 > t0 * 1.5, f"{t0:.1f} → {t1:.1f} N(고무 눌림 1 mm 에 2 N 로 어림)"),
        ("구름 반지름 비(A 가 빨리 돎)", 1.4 < ratio < 2.0, f"아래 {rL:.1f} ÷ A {rA:.1f} = {ratio:.2f} (책 1.86)"),
        ("두 판이 아래 바퀴에 닿지 않음(고무만 닿음)", plate_clear >= 0.4, f"{C:.0f} − {PL_R:.0f} − {LW_R:.1f} = {plate_clear:.1f} mm"),
        ("너트 B 귀(반지름 21)가 아래 바퀴와 앞뒤로 떨어짐", nut_axial >= 2 and ear_r + LW_R > C, f"너트 앞면 {nut_z0:.1f} − 바퀴 뒷면 {LW_Z[1]:.1f} = {nut_axial:.1f} mm(가장 조였을 때)"),
        ("나사산 틈(904 막대 ↔ 앞 판 암나사)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("앞 판이 막대 위에 있음", front_on_rod >= 4, f"막대 앞 끝에서 {front_on_rod:.1f} mm"),
        ("살 두께 2 mm 이상", min(walls.values()) >= 2, ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + " mm"),
        ("뽑을 것 셋 한 덩어리·물 샐 틈 없음", all(len(m.decompose()) == 1 for m in (fp, bp, lw)), f"{fp.volume():.0f} / {bp.volume():.0f} / {lw.volume():.0f} mm³"),
        ("축 자리 = 윗변 1번·5번(축 사이 4칸)", C == 4 * STUD, "32 mm"),
        FRAME_F.check_row(inserts(), "앞 틀: 앞뒤로 꽂는 축은 틀 면에 수직인 구멍에만"),
        FRAME_B.check_row(inserts(), "뒤 틀: 앞뒤로 꽂는 축은 틀 면에 수직인 구멍에만"),
        ("틀·축·기어·부시·출력 부품 입체끼리 겹치지 않음(solids, 살짝·허브까지 조임)", not any(b for _, (b, _, _) in bad3),
         "; ".join(f"조임 {sq}: " + (", ".join(b[:4]) if b else f"입체 {n}개, 최대 {w:.2f} mm³") for sq, (b, w, n) in bad3)),
        ("11칸 축 길이(앞 기어 ~ 뒤 반 부시)", GAP + LT + HB - GEAR_Y[0] <= 11 * STUD, f"{GAP + LT + HB - GEAR_Y[0]:.0f} ≤ 88 mm"),
        ("세운 두 틀이 축 둘로 이어져 섬(발 필요 없음)", GAP + 2 * LT >= 40, f"앞 틀 앞면 ~ 뒤 틀 뒷면 {GAP + 2 * LT:.0f} mm, 두 축이 위 모서리에서 묶음"),
        ("36이 기어 손잡이가 바닥에 안 닿음", LOW[1] - 18.8 - (-LT / 2) >= 5, f"기어 아래 끝 ~ 바닥 {LOW[1] - 18.8 + LT / 2:.1f} mm"),
    ]
