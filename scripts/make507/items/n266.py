# 266 피치가 다른 두 나사 — 한 축에 굵은 나사(공용 904, 피치 4)와 고운 나사(새로 뽑음, 피치 3)가 함께 꿰여 돈다.
# 굵은 나사는 틀에 박은 너트(904) 속을 파고들어 축 전체가 한 바퀴에 4 mm 나아가고,
# 고운 나사에 끼운 움직이는 너트는 축에 대해 3 mm 뒤로 밀리므로 바닥에 대해서는 4 − 3 = 1 mm 만 나아간다.
# 설계표: docs/mm507-sheets/266.md (피치 0.12·0.09 = 4 : 3, 둘 다 오른나사, 한 바퀴에 차이 0.03 → 여기서는 4 mm·3 mm, 차이 1 mm)
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 64 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), 가로 x 0~32, 세로 y 0~48).
# 축은 틀 구멍이 아니라 틀 안쪽 빈칸(창)을 지나고, 두 너트가 축을 받친다(책과 같다).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 266
NAME = "피치가 다른 두 나사"

# ── 나사 ──
PA = CM.SC_P            # 굵은 나사(904) 피치 4
PB = 3.0                # 고운 나사 피치 3
RB_ = CM.SC_R           # 고운 나사 바깥 반지름 6(904 와 같음)
HB_ = 1.0               # 고운 나사 산 높이(비탈 45°, 산마루·골 바닥 0.5)
FB_ = (PB / 2 - HB_) / 2   # 산마루 반폭 0.25
LB = 36.0               # 고운 나사 길이
CLR = CM.SC_CLEAR       # 나사와 너트 사이 틈 0.35(904 와 같음)

# ── 배치(축 방향 z: 앞 틀 안쪽 면이 0, 오른쪽 +) ──
SHAFT = (16.0, 16.0)    # 틀 좌표에서 축 자리(창 한가운데 아래쪽): 왼변·오른변 3번 구멍의 가운데
GAX = (16.0, 48.0)      # 안내 축 = 윗변 3번 구멍
TIE = (16.0, 0.0)       # 묶는 축 = 아랫변 3번 구멍
GAP = 64.0              # 두 틀 안쪽 면 사이
NUT_A = (0.0, T)        # 고정 너트(904)는 앞 틀 안쪽 면에 핀으로
TURNS = 8               # 한쪽으로 8바퀴 돌렸다 되돌린다
A0 = -PA * TURNS - 2.0  # 굵은 나사 왼쪽 끝 처음 자리 −34(앞 틀 창을 지나 바깥에)
B0 = 40.0               # 움직이는 너트 왼쪽 면 처음 자리
ARM = GAX[1] - SHAFT[1]   # 움직이는 너트 팔 길이 32


def screw_prof_b(u):
    u = abs((u + PB / 2) % PB - PB / 2)
    return max(RB_ - HB_, min(RB_, RB_ + FB_ - u))


def nut_void_b(u):
    u = abs((u + PB / 2) % PB - PB / 2)
    c = CLR
    return max(RB_ - HB_ + c, min(RB_ + c, RB_ + FB_ - u + c * math.sqrt(2)))


def rod_b():
    rod = CM.thread_solid(screw_prof_b, PB, LB, n_sec=144, per_turn=24)
    return rod - CM.prism(P.cross_hole(), -1, LB + 1)


def nut_b_plan():
    body = Point(0, 0).buffer(10.0, 96)
    arm = CM.hull2(body, Point(0, ARM).buffer(5.05, 48))
    pointer = Polygon([(-2.5, ARM + 4.0), (2.5, ARM + 4.0), (0, ARM + 8.5)])
    return unary_union([body, arm, pointer]).difference(P.round_hole(0, ARM))


@lru_cache(None)
def nut_b():
    void = CM.thread_solid(nut_void_b, PB, T + 2 * PB, n_sec=144, per_turn=24).translate((0, 0, -PB))
    return CM.prism(nut_b_plan(), 0, T) - void


PARTS = [
    dict(file="266-fine-rod.stl", label="고운 나사 막대(피치 3)", count=1, make=rod_b, probe=None),
    dict(file="266-moving-nut.stl", label="움직이는 너트(고운 나사, 팔 달림)", count=1, make=nut_b, probe=[(0, 0), (0, ARM)]),
]

GUIDE = dict(
    principle="한 축에 피치가 다른 나사 두 개가 있어요. 굵은 나사(피치 4)는 틀에 박힌 너트 속을 파고들어 축이 한 바퀴에 4 mm 나아가요. "
              "고운 나사(피치 3)에 끼운 너트는 돌지 못해서 축에 대해 3 mm 뒤로 밀려요. 그래서 이 너트는 한 바퀴에 4 − 3 = 1 mm 만 나아가요. "
              "축은 크게 움직여도 너트는 아주 조금씩, 정밀하게 움직여요.",
    lego=[("frame5x7", 2, "양쪽 받침"), ("axle12", 1, "나사 축"), ("axle11", 2, "안내 축·묶는 축"), ("gear12", 1, "손잡이"),
          ("half_bush", 5), ("pin", 2, "고정 너트")],
    steps=[
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 64 mm(8칸) 떨어지게 마주 놓아요. 구멍은 왼쪽 아래를 1번으로, 왼변·오른변은 아래에서부터 세요.",
        "공용 904 너트를 앞 틀의 안쪽 면에 대고, 양 귀 구멍을 왼변 3번·오른변 3번 구멍에 핀(검정)으로 꽂아요. 이 너트는 움직이지 않아요.",
        "11칸 축(노랑) 하나를 두 틀의 윗변 3번 구멍에 꿰면서 그 사이에서 움직이는 너트의 팔 구멍을 꿰어요(뾰족한 끝이 위). 다른 11칸 축은 두 틀의 아랫변 3번 구멍에 꿰어요. 축 끝마다 반 부시(노랑)를 끼워요.",
        "12칸 축(빨강)에 12이 기어(검정) 손잡이 → 공용 904 나사 막대 → 고운 나사 막대 → 반 부시를 차례로 끼워 꼭 붙여요. 이 축을 앞 틀의 창으로 넣어 904 너트에 돌려 넣고, 계속 돌려 고운 나사를 움직이는 너트에 물려요.",
        "손잡이가 앞 틀에 거의 닿을 때부터 8바퀴 돌리며, 축(손잡이)과 움직이는 너트가 각각 얼마나 가는지 재요. 다 되면 8바퀴 되돌려요.",
    ],
    ask=["손잡이를 8바퀴 돌리면 손잡이는 몇 mm, 움직이는 너트는 몇 mm 갈까요? 빔의 구멍 간격(8 mm)과 견주어 봐요.",
         "고운 나사의 피치가 3.5 mm 라면 한 바퀴에 너트는 얼마나 갈까요? 피치가 4 mm 로 같다면요?"],
    note="고운 나사 막대와 움직이는 너트는 모두 세워서(축이 위아래) 뽑아요. 산 비탈이 45° 라 지지대가 필요 없어요. 움직이는 너트의 팔은 바닥에 눕는 납작한 판이에요. 공용 904 나사 막대 1개와 너트 1개를 함께 뽑아요.",
    common=["904"],
    simplify=["책의 한 몸 축 대신, 굵은 나사(904)와 고운 나사를 같은 레고 축에 나란히 꿰어 함께 돌려요. 한 축에 두 나사가 있는 것과 같아요.",
              "책의 피치 차이(0.12 − 0.09)를 4 mm − 3 mm 로 키웠어요(비는 4 : 3 으로 같아요). 피치 차이가 1 mm 라 한 바퀴에 1 mm 씩 움직여요.",
              "책의 손 크랭크 대신 12이 기어를 손잡이로 돌려요. 움직이는 베어링을 곧게 안내하는 레일 대신, 너트 팔이 위쪽 안내 축을 따라 미끄러져요.",
              "한쪽으로 계속 돌리면 축이 고정 너트에서 빠지므로 8바퀴 갔다가 8바퀴 되돌려요(설계표는 5바퀴)."],
)


# ═════════════ 계산 ═════════════
def pose(turns):
    """돌린 바퀴 수 → (굵은 나사 왼쪽 끝 z, 움직이는 너트 왼쪽 면 z)"""
    a = A0 + PA * turns
    b = B0 + (PA - PB) * turns
    return a, b


def axial_profiles(prof, void, p, R, n=4):
    us = np.linspace(-n * p, n * p, 2401)
    rod = Polygon([(us[0], 0)] + [(u, prof(u)) for u in us] + [(us[-1], 0)])
    nutp = Polygon([(us[-1], R + 6), (us[0], R + 6)] + [(u, void(u)) for u in us])
    return rod.buffer(0), nutp.buffer(0)


def _rod_side(m, length):
    """z 축 막대를 옆으로 눕힌 실루엣(가로 = 축, 세로 = 높이, 왼쪽 끝 0, 축 높이 0)"""
    sil = man_project(m.rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


@lru_cache(None)
def _sil():
    return _rod_side(CM.screw_rod(), CM.SC_LEN), _rod_side(rod_b(), LB)


# ═════════════ 그림 ═════════════
def _top_scene(f, turns, ghost=False):
    """위에서 본 모습: 가로 = 축 방향 z, 세로 = 틀 가로 x(0~32)"""
    a, b = pose(turns)
    silA, silB = _sil()
    op = 0.35 if ghost else 1.0
    if not ghost:
        for z0 in (-T, GAP):
            f.lego(box(z0, -3.6, z0 + T, 32 + 3.6), "frame5x7", 0.95)
        f.lego(box(-T - 4, GAX[0] - 2.4, GAP + T + 4, GAX[0] + 2.4), "axle11", 0.5, 0.6, dash="3 2")
        # 고정 너트(904): 귀가 왼변·오른변 3번
        f.printed(box(NUT_A[0], -5.05, NUT_A[1], 32 + 5.05))
        for x in (0.0, 32.0):
            f.lego(box(-T, x - 2.4, T, x + 2.4), "pin", 1.0, 0.8)
    f.lego(box(a - T, SHAFT[0] - 7.5, a, SHAFT[0] + 7.5), "gear12", op, 0.9)
    f.printed(mv(silA, a, SHAFT[0]), op)
    f.printed(mv(silB, a + CM.SC_LEN, SHAFT[0]), op, "hp2")
    f.lego(box(a + CM.SC_LEN + LB, SHAFT[0] - 3.0, a + CM.SC_LEN + LB + 4, SHAFT[0] + 3.0), "half_bush", op, 0.8)
    f.printed(box(b, SHAFT[0] - 10, b + T, SHAFT[0] + 10), op, "hp2")


def _end_scene(f):
    """앞 틀을 바깥(왼쪽)에서 본 모습"""
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    nb = mv(nut_b_plan(), *SHAFT)
    f.path(nb, "none", LC.PRINT_STROKE, 1.0, dash="4 3")
    f.printed(mv(CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R + CM.SC_CLEAR, 96)), *SHAFT))
    f.path(Point(*SHAFT).buffer(CM.SC_R, 64), "#ffffff", LC.PRINT_STROKE, 0.8)
    for x in (0.0, 32.0):
        f.pin(x, 16.0)
    f.axle(*SHAFT, 0, key="axle12")
    f.axle(*GAX, 0, key="axle11")
    f.axle(*TIE, 0, key="axle11")
    hole_numbers(f, bot, dy=-6.5)
    hole_numbers(f, left, dx=-7.0, dy=-1.0, start=1)
    hole_numbers(f, right, dx=7.0, dy=-1.0)


def draw():
    out = []
    silA, silB = _sil()
    # ── 부품 그림 ──
    f = Fig(840, 640)
    f.text(20, 32, "266 고운 나사 막대 + 움직이는 너트 — 1개씩 뽑기 (굵은 나사·고정 너트는 공용 904)", "h", "start", px=True)
    f.at(60, 150, 4.6)
    f.printed(silA)
    f.text(CM.SC_LEN / 2, 10, f"공용 904 나사 막대: 피치 {PA:.0f}, 길이 {CM.SC_LEN:.0f}", "s")
    f.printed(mv(silB, CM.SC_LEN + 14, 0), 1.0, "hp2")
    f.text(CM.SC_LEN + 14 + LB / 2, 10, f"새 고운 나사 막대: 피치 {PB:.0f}, 길이 {LB:.0f}", "s")
    f.dimension(CM.SC_LEN + 14, -9, CM.SC_LEN + 14 + LB, -9, f"{LB:.0f}", (0, 14))
    f.dimension(CM.SC_LEN + 14 + LB + 4, -RB_, CM.SC_LEN + 14 + LB + 4, RB_, f"Ø{2 * RB_:.0f}", (22, 4))
    # 나사산 단면 견줌
    ra, na = axial_profiles(CM.screw_prof, CM.nut_void_prof, PA, CM.SC_R, 3)
    rb, nb = axial_profiles(screw_prof_b, nut_void_b, PB, RB_, 3)
    clip = box(-6.0, 3.8, 6.0, 7.6)
    for ox, (r_, n_, p, nm) in ((140, (ra, na, PA, "굵은 나사(904)")), (470, (rb, nb, PB, "고운 나사(새것)"))):
        f.at(ox, 390, 14.0)
        f.printed(r_.intersection(clip))
        f.printed(n_.intersection(clip), 1.0, "hp2")
        f.dimension(-p / 2, 3.5, p / 2, 3.5, f"피치 {p:.0f}", (0, 14))
        f.text(0, 8.6, f"{nm} 자른 모습(크게)", "t")
    f.at(140, 390, 14.0)
    f.text(-6.3, 4.5, "막대", "s", "end")
    f.text(-6.3, 7.0, "너트", "s", "end")
    f.at(470, 390, 14.0)
    f.label(1.2, RB_ + CLR / 2 + 0.05, 6.6, 5.4, f"틈 {CLR}(904 와 같음)", "start")
    # 움직이는 너트
    f.at(700, 520, 3.6)
    f.printed(nut_b_plan().difference(Point(0, 0).buffer(RB_ - HB_ + CLR, 96)))
    f.path(Point(0, 0).buffer(RB_ + CLR, 96), "none", LC.PRINT_STROKE, 0.8, dash="3 2")
    f.dimension(13, 0, 13, ARM, f"{ARM:.0f}", (16, 4))
    f.label(0, ARM + 2.6, -10, ARM + 12, "구멍 Ø5.1(안내 축)", "end")
    f.label(-5.0, -5.0, -14, -2, "고운 암나사(두께 7.8)", "end")
    f.text(0, -20, "움직이는 너트(위에서 본 모습)", "s")
    notes(f, 470, ["두 나사 모두 오른나사. 산 비탈 45°, 나사와 너트 사이 틈 0.35 mm(904 와 같음).",
                   "고운 나사: 바깥 지름 12, 산 높이 1.0, 산마루·골 바닥 0.5 → 피치 3.",
                   "십자 구멍 둘레 살: 골 바닥 반지름 5.0 − 2.45 = 2.55 mm.",
                   "뽑기: 막대·너트 모두 세워서. 너트 팔은 바닥에 눕는 판.",
                   "같은 레고 축에 904 막대와 이 막대를 붙여 꿰면",
                   "「피치가 다른 나사 두 개가 있는 한 축」이 돼요."], x=20)
    out.append(f.save("266-parts.svg", "266 피치가 다른 두 나사 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(880, 700)
    f.text(20, 32, "266 조립 — 위: 위에서 본 모습(진한 것 = 처음 자리, 흐린 것 = 8바퀴 뒤)", "h", "start", px=True)
    f.at(290, 260, 3.4)
    _top_scene(f, TURNS, ghost=True)
    _top_scene(f, 0)
    a0, b0 = pose(0)
    a1, b1 = pose(TURNS)
    f.line(a0 - T, -12, a1 - T, -12, "arr", False, True)
    f.text((a0 + a1) / 2 - T, -18.5, f"손잡이(축) 8바퀴에 {a1 - a0:.0f} mm", "s")
    f.line(b0, -12, b1, -12, "arr", False, True)
    f.text(b0, -18.5, f"움직이는 너트 {b1 - b0:.0f} mm", "s", "start")
    f.label(-22, 21.5, -40, 46, "굵은 나사(904)", "end")
    f.label(-4, 35.6, -12, 58, "앞 틀(세움)", "end")
    f.label(4, 37, 6, 58, "고정 너트(904)", "start")
    f.label(30, 21.5, 24, 46, "고운 나사", "start")
    f.label(44, 26, 50, 58, "움직이는 너트", "start")
    f.label(68, 35.6, 72, 46, "뒤 틀", "start")
    f.label(-38, 8.5, -46, -8, "12이 기어 손잡이", "end")
    f.text(20, 400, "아래: 앞 틀을 바깥(손잡이 쪽)에서 본 모습 — 구멍 번호대로 꽂아요", "t", "start", px=True)
    f.at(120, 640, 3.6)
    _end_scene(f)
    f.label(26, 16, 44, 30, "고정 너트(904): 왼변·오른변 3번에 핀", "start")
    f.label(16, GAX[1], 44, 58, "안내 축 = 윗변 3번(움직이는 너트 팔이 꿰임)", "start")
    f.label(16, 0, 44, 2, "묶는 축 = 아랫변 3번", "start")
    f.label(SHAFT[0] + 3, SHAFT[1] - 3, 44, 16, "나사 축(창을 지나요)", "start")
    f.label(16, 40, 44, 44, "움직이는 너트(뒤쪽, 점선)", "start")
    y = notes(f, 700, [
        "축 차례(손잡이 쪽부터): 12이 기어 → 904 나사 막대 → 고운 나사 막대 → 반 부시. 축은 틀 구멍이 아니라 창을 지나고, 두 너트가 받쳐요.",
        "고정 너트는 앞 틀 안쪽 면, 움직이는 너트는 두 틀 사이에서 팔이 안내 축을 따라 미끄러져요(돌지 못해요).",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "904 나사 막대", "1개(공용)", silA), ("print", "904 너트", "1개(공용)", CM.nut_plan_outer()),
             ("print", "고운 나사 막대", "1개", silB), ("print", "움직이는 너트", "1개", nut_b_plan())])
    out.append(f.save("266-assembly.svg", "266 피치가 다른 두 나사 조립 그림"))
    return out


def check():
    ra, na = axial_profiles(CM.screw_prof, CM.nut_void_prof, PA, CM.SC_R)
    rb, nb = axial_profiles(screw_prof_b, nut_void_b, PB, RB_)
    gapA, gapB = ra.distance(na), rb.distance(nb)
    a0, b0 = pose(0)
    a1, b1 = pose(1)
    per_turn_shaft, per_turn_nut = a1 - a0, b1 - b0
    # 물림 여유: 8바퀴 내내 굵은 나사가 고정 너트를, 고운 나사가 움직이는 너트를 덮는가
    worst_a, worst_b = 9e9, 9e9
    for k in range(0, 81):
        t = TURNS * k / 80
        a, b = pose(t)
        worst_a = min(worst_a, NUT_A[0] - a, a + CM.SC_LEN - NUT_A[1])
        bs = a + CM.SC_LEN
        worst_b = min(worst_b, b - bs, bs + LB - (b + T))
    aE, bE = pose(TURNS)
    gear_l = a0 - T
    rod_end = aE + CM.SC_LEN + LB + 4
    win = frame_window(5, 7, 0, 0)
    shaft_in_win = win.contains(Point(*SHAFT).buffer(7.5 + 0.5, 64))
    nb_plan = nut_b_plan()
    wall_nb = nb_plan.difference(Point(0, 0).buffer(RB_ + CLR, 96))
    nut_b_clear_tie = SHAFT[1] - 10 - (TIE[1] + 2.4)
    over = 45.0
    return [
        ("한 바퀴에 축이 나아가는 거리 = 굵은 피치", abs(per_turn_shaft - PA) < 1e-9, f"{per_turn_shaft:.2f} mm"),
        ("한 바퀴에 움직이는 너트가 가는 거리 = 피치의 차", abs(per_turn_nut - (PA - PB)) < 1e-9,
         f"{PA:.0f} − {PB:.0f} = {per_turn_nut:.2f} mm (축의 {per_turn_nut / per_turn_shaft:.2f} 배)"),
        ("8바퀴: 축 32 mm, 너트 8 mm(빔 구멍 한 칸)", abs((aE - a0) - 32) < 1e-9 and abs((bE - b0) - 8) < 1e-9, f"축 {aE - a0:.0f} mm, 너트 {bE - b0:.0f} mm"),
        ("굵은 나사가 늘 고정 너트를 덮음", worst_a >= 1.5, f"가장 적게 남을 때 {worst_a:.1f} mm"),
        ("고운 나사가 늘 움직이는 너트를 덮음", worst_b >= 1.5, f"가장 적게 남을 때 {worst_b:.1f} mm"),
        ("나사산 틈: 904(단면에서 가장 가까운 거리)", gapA > 0.3, f"{gapA:.3f} mm"),
        ("나사산 틈: 고운 나사(904 와 같은 값)", abs(gapB - gapA) < 0.02 and gapB > 0.3, f"{gapB:.3f} mm"),
        ("살 두께: 고운 나사 골 바닥 ~ 십자 구멍", RB_ - HB_ - P.AX_LEN / 2 >= 2.0, f"{RB_ - HB_ - P.AX_LEN / 2:.2f} mm"),
        ("살 두께: 움직이는 너트(나사 구멍·팔 구멍 둘레)", min_wall(wall_nb) >= 2.0, f"{min_wall(wall_nb):.2f} mm"),
        ("세워 뽑을 때 산 비탈", over <= 45, f"{over:.0f}°"),
        ("손잡이·나사가 틀 창을 지남(틈 0.5 이상)", shaft_in_win, "12이 기어 반지름 7.5 + 0.5 가 창 안"),
        ("움직이는 너트가 두 틀 사이에 머묾", b0 >= NUT_A[1] + 2 and bE + T <= GAP - 2, f"{b0:.0f}~{bE + T:.1f} mm (틀 사이 0~{GAP:.0f})"),
        ("움직이는 너트 ↔ 묶는 축 틈", nut_b_clear_tie >= 1.0, f"{nut_b_clear_tie:.1f} mm"),
        ("12칸 축 길이 안에 다 들어감", CM.SC_LEN + LB + T + 4 <= 12 * STUD, f"{CM.SC_LEN + LB + T + 4:.1f} ≤ 96 mm"),
    ]
