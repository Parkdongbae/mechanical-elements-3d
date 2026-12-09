# 384 나선 그리는 기구(헬리코그래프) — 바늘(레고 축)을 종이 위에 세워 누르고, 그 둘레로 팔(공용 904 나사 막대 + 레고 축)을 돌린다.
# 팔에 끼운 작은 바퀴(새로 뽑음: 904 와 같은 암나사 + 얇은 테)가 종이 위를 구르면서 돌고, 바퀴 구멍이 나사라서 돌 때마다 팔을 따라 바깥으로 나간다.
# 그래서 바퀴가 닿는 자리가 한 바퀴마다 바늘에서 멀어지며 소용돌이(나선)를 그린다. 테에 사인펜을 칠해 두면 종이에 선이 남는다.
# 설계표: docs/mm507-sheets/384.md (책: 피치 0.076, 바퀴 반지름 0.20 → 한 바퀴마다 반지름 ×1.46 인 등각 나선)
# 새로 뽑는 부품: 그리는 바퀴 1개, 바늘 받이 1개(바늘이 지나는 세로 구멍 + 팔 축이 꽂히는 가로 십자 구멍). 나사 막대는 공용 904.
# 좌표: 종이 = z 0, 바늘 축 = (0,0) 세로, 팔 = +x 방향(바늘 축을 지남), 팔 높이 = 바퀴 반지름.
import math
from functools import lru_cache

import numpy as np

import common as CM
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 384
NAME = "나선 그리는 기구(헬리코그래프)"

BUSH, HB = 8.0, 4.0
RHO = 12.5                          # 바퀴 테 반지름 = 팔 높이
PV_Z0 = BUSH                        # 바늘 받이 아랫면(바늘의 부시 위) 8
PV_AX = RHO - PV_Z0                 # 받이 속 팔 축 높이 4.5
PV_H = 9.0                          # 받이 높이
PV_R = 6.0                          # 받이 바늘 둘레 반지름
PV_W = 5.0                          # 받이 반폭(y)
PV_X1 = 16.0                        # 받이 앞 끝(x)
CX0 = P.PIN_D / 2 + 2.0             # 가로 십자 구멍이 시작하는 x(바늘 구멍 벽 2 mm) 4.55
ROD_X = (PV_X1 + 0.4, PV_X1 + 0.4 + CM.SC_LEN)   # 나사 막대 16.4 ~ 64.4
ARM_X = (CX0, CX0 + 7 * STUD - 0.2)                # 팔 축(7칸) 4.55 ~ 60.35
NEEDLE = 3 * STUD - 0.2             # 바늘(3칸 축) 23.8
WH_T = T                            # 바퀴 두께(암나사 길이)
WH_HUB = CM.SC_R + CM.SC_CLEAR + 2.2   # 허브 반지름 8.55
WH_RIM = 1.5                        # 테 끝 두께
WC = (ROD_X[0] + WH_T / 2, ROD_X[1] - WH_T / 2)  # 바퀴 가운데가 갈 수 있는 x
K = CM.SC_P / (2 * math.pi * RHO)   # 나선 지수(반지름이 늘어나는 빠르기)
MU = 0.3


def r_of(psi_turns, r0=None):
    r0 = WC[0] if r0 is None else r0
    return r0 * math.exp(K * 2 * math.pi * psi_turns)


def wheel_profile():
    """반지름-높이 단면: 바닥은 평평(뽑는 면), 윗면이 허브에서 테로 내려간다(테 끝 = 종이에 닿는 곳, 두께 1.5)"""
    r_in = CM.SC_R - CM.SC_H + CM.SC_CLEAR - 0.3
    return Polygon([(r_in, 0), (RHO, 0), (RHO, WH_RIM), (WH_HUB, WH_T), (r_in, WH_T)])


def wheel():
    void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, WH_T + 2 * CM.SC_P, n_sec=144, per_turn=24).translate((0, 0, -CM.SC_P))
    body = CM.cross_section(wheel_profile()).revolve(160)
    return body - void


def pivot_plan():
    return unary_union([Point(0, 0).buffer(PV_R, 64), box(0, -PV_W, PV_X1, PV_W)])


def pivot():
    """바늘 받이: 바닥 z 0 에서 PV_H. 세로 둥근 구멍(바늘) + 가로 45° 십자 구멍(팔 축, 바늘 구멍 벽 2 mm 앞에서 시작)"""
    body = CM.prism(pivot_plan().difference(P.round_hole(0, 0)), 0, PV_H)
    hole = CM.prism(CM.cross_45(0, 0), 0, PV_X1 + 1 - CX0).transform(CM.mat([[0, 0, 1], [0, 1, 0], [1, 0, 0]], (CX0, 0, PV_AX)))
    return body - hole


def roll_numbers():
    """바퀴가 미끄러지지 않고 구르는지: 종이가 테에 줄 수 있는 돌림 힘 vs 나사를 돌리는 데 드는 돌림 힘(옆으로 비비는 마찰을 나사가 밀어야 함)"""
    rm = CM.SC_R - CM.SC_H / 2
    lam = math.atan(CM.SC_P / (2 * math.pi * rm))
    phi = math.atan(MU / math.cos(math.radians(45)))
    need = MU * rm * math.tan(lam + phi)     # 축 방향 힘 = μN 일 때 나사가 먹는 돌림 힘 ÷ N
    have = MU * RHO                           # 테가 미끄러지기 전까지 받을 수 있는 돌림 힘 ÷ N
    return need, have


PARTS = [dict(file="384-drawing-wheel.stl", label="그리는 바퀴(904 암나사 + 얇은 테)", count=1, make=wheel, probe=[]),
         dict(file="384-needle-block.stl", label="바늘 받이(세로 둥근 구멍 + 가로 십자 구멍)", count=1, make=pivot, probe=[(0, 0)])]

GUIDE = dict(
    principle="팔을 바늘 둘레로 돌리면 종이에 닿은 바퀴가 굴러서 돌아요. 바퀴 구멍은 나사라서, 바퀴가 한 바퀴 돌 때마다 팔을 따라 4 mm 씩 바깥으로 나가요. "
              "바깥으로 갈수록 한 바퀴에 구르는 길이 길어져 더 많이 돌고 더 많이 나가므로, 그려지는 선은 한 바퀴마다 반지름이 같은 비율로 커지는 소용돌이가 돼요.",
    lego=[("axle3", 1, "바늘"), ("bush", 1, "바늘 받침"), ("axle7", 1, "팔 축")],
    buy=[("종이·사인펜", "테에 칠함")],
    steps=[
        "3칸 축(노랑, 바늘) 아래 끝에 부시(연회색)를 끝까지 끼우고, 종이 가운데에 세워요.",
        "바늘 받이의 세로 구멍을 바늘에 위에서 꿰어 부시 위에 얹어요. 받이는 바늘 둘레로 돌 수 있어요.",
        "7칸 축(노랑, 팔)을 받이의 가로 십자 구멍에 끝까지 꽂고, 그 위로 904 나사 막대를 끼워 받이 앞면에 붙여요.",
        "그리는 바퀴를 막대 바깥 끝에서 돌려 넣어 받이 쪽 끝까지 가져와요. 바퀴의 평평한 면이 받이 쪽, 얇은 테가 종이에 닿아요. 테에 사인펜을 칠해요.",
        "한 손가락으로 바늘 꼭대기를 누르고, 다른 손으로 막대 바깥 끝을 가볍게 잡아 팔을 위에서 볼 때 시계 방향으로 돌려요. 바퀴가 구르며 바깥으로 나가 소용돌이가 그려져요. 반시계로 돌리면 안으로 들어와요.",
    ],
    ask=["팔을 한 바퀴 돌릴 때마다 선은 바늘에서 몇 mm 씩 멀어지나요? 처음과 나중이 같은가요?",
         "바퀴 반지름이 더 크면 소용돌이는 더 촘촘해질까요, 성겨질까요? 나사 피치가 더 크면요?"],
    note="그리는 바퀴는 평평한 면을 바닥에 눕혀 뽑아요(904 너트처럼 암나사가 세로). 바늘 받이도 바닥을 아래로 눕혀 뽑아요(가로 십자 구멍은 45° 돌려 있어 지지대가 필요 없어요). 공용 904 나사 막대 1개를 세워서 뽑아요.",
    common=["904"],
    simplify=["책의 바퀴는 톱니 테로 먹지를 눌러 선을 옮기지만, 여기서는 매끈한 테에 사인펜을 칠해 종이에 바로 선을 남겨요.",
              "책의 바늘은 종이를 뚫고 판에 꽂히지만, 여기서는 레고 축을 종이 위에 세우고 손가락으로 눌러요.",
              "바퀴가 바깥으로 나갈 때 종이 위에서 옆으로 조금 미끄러지는 것은 책과 같아요(원리상 피할 수 없어요). 테 끝이 바퀴 가운데보다 받이 쪽으로 3 mm 치우쳐 있어 선이 그만큼 안쪽에 그려져요."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def wheel_side():
    prof = wheel_profile()
    return unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))])     # 가로 = 반지름 방향, 세로 = 축 방향


def spiral_pts(r0, turns, n=900):
    pts = []
    for i in range(n + 1):
        t = turns * i / n
        r = r_of(t, r0)
        a = -2 * math.pi * t          # 위에서 볼 때 시계 방향
        pts.append((r * math.cos(a), r * math.sin(a)))
    return pts


def _side(f, xw):
    """옆에서 본 모습: 가로 = 팔 방향 x, 세로 = 높이 z(종이 0)"""
    f.path(box(-14, -2.5, 78, 0), "#f8fafc", "#94a3b8", 0.8)
    f.lego(box(-2.4, 0, 2.4, NEEDLE), "axle3", 1.0, 0.8)
    f.lego(box(-3.6, 0, 3.6, BUSH), "bush", 1.0, 0.8)
    f.printed(box(-PV_R, PV_Z0, PV_X1, PV_Z0 + PV_H).difference(box(-2.55, PV_Z0 - 1, 2.55, PV_Z0 + PV_H + 1)))
    f.lego(box(ARM_X[0], RHO - 2.4, ARM_X[1], RHO + 2.4), "axle7", 1.0, 0.8)
    f.printed(mv(_rod_side(), ROD_X[0], RHO), 1.0, "hp2")
    f.printed(mv(rot(wheel_side(), -90, 0, 0), xw - WH_T / 2, RHO))


def draw():
    out = []
    need, have = roll_numbers()
    f = Fig(860, 520)
    f.text(20, 32, "384 뽑을 부품 — 그리는 바퀴 1개, 바늘 받이 1개 (공용 904 나사 막대 1개와 함께)", "h", "start", px=True)
    f.at(130, 170, 5.0)
    w = wheel()
    f.printed(man_slice(w, 0.5))
    f.dimension(-RHO, -16, RHO, -16, f"테 Ø{2 * RHO:.0f}", (0, 15))
    f.text(0, 16, "그리는 바퀴(위에서) — 904 암나사", "s")
    f.at(330, 190, 5.0)
    f.printed(rot(wheel_side(), -90, 0, 0))
    f.dimension(0, -RHO - 3, WH_T, -RHO - 3, f"{WH_T}", (0, 14))
    f.text(WH_T / 2, RHO + 4, "옆 단면(평평한 면 = 바닥)", "s")
    f.text(-2, -RHO + 1, f"테 끝 {WH_RIM}", "n", "end")
    f.at(560, 180, 4.6)
    f.printed(pivot_plan().difference(P.round_hole(0, 0)))
    f.path(box(CX0, -2.4, PV_X1, 2.4), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    f.text(8, 10, "바늘 받이(위에서) — 점선 = 가로 십자 구멍", "s")
    f.dimension(0, -9, CX0, -9, f"벽 {CX0 - P.PIN_D / 2:.0f}", (0, 14))
    f.at(560, 300, 4.6)
    f.printed(box(-PV_R, 0, PV_X1, PV_H).difference(box(-2.55, -1, 2.55, PV_H + 1)).difference(box(CX0, PV_AX - 2.4, PV_X1 + 1, PV_AX + 2.4)))
    f.text(5, -5, f"옆모습: 팔 축 높이 {PV_AX}, 받이 높이 {PV_H}", "s")
    notes(f, 390, [f"팔 높이 = 바닥 부시 {BUSH:.0f} + 받이 속 {PV_AX} = {RHO} mm = 바퀴 테 반지름 → 테가 종이에 꼭 닿아요.",
                   f"바퀴가 한 바퀴 구르면 4 mm 나가요. 팔 한 바퀴에 반지름이 e^(4 ÷ {RHO}) = ×{math.exp(CM.SC_P / RHO):.3f} 씩 커져요.",
                   f"옆으로 비비는 마찰을 이기고 나사를 돌리는 데 드는 힘은 테가 미끄러지기 전 힘의 {need / have * 100:.0f}% 라 바퀴가 굴러요.",
                   "뽑는 자세: 바퀴는 평평한 면을 바닥에, 받이는 바닥을 아래로(가로 십자 구멍 45°)."], x=20)
    out.append(f.save("384-parts.svg", "384 나선 그리는 기구 부품 그림"))

    f = Fig(900, 960)
    f.text(20, 32, "384 조립 — 위: 위에서 본 모습과 그려지는 소용돌이(팔을 시계 방향으로 3바퀴), 아래: 옆에서 본 모습", "h", "start", px=True)
    f.at(400, 330, 3.6)
    r0 = WC[0] - WH_T / 2 + WH_RIM / 2
    turns = math.log((WC[1] - WH_T / 2) / r0) / (2 * math.pi * K)
    f.polyline(spiral_pts(r0, min(turns, 3.4)), "#7c3aed", 1.6)
    f.lego(Point(0, 0).buffer(3.6, 32), "bush", 1.0, 0.8)
    f.printed(pivot_plan().difference(P.round_hole(0, 0)))
    f.axle(0, 0, 0, key="axle3")
    f.lego(box(ARM_X[0], -2.4, ARM_X[1], 2.4), "axle7", 0.9, 0.8)
    f.printed(mv(rot(_rod_side(), 0, 0, 0), ROD_X[0], 0), 1.0, "hp2")
    xw = WC[0]
    f.printed(box(xw - WH_T / 2, -RHO, xw + WH_T / 2, RHO))
    f.label(xw, RHO, 40, 52, "그리는 바퀴(처음 자리)", "start")
    f.label(40, 0, 60, 30, "904 나사 막대(팔)", "start")
    f.label(-PV_R, 0, -40, 30, "바늘 받이(바늘 둘레로 돎)", "end")
    f.label(r_of(3, r0), 0, 74, -40, "팔 3바퀴 뒤 바퀴 자리", "start")
    f.arc_arrow(0, 0, 70, 60, 20)
    f.text(56, 56, "팔을 시계 방향으로", "s")
    f.text(20, 610, "아래: 옆에서 본 모습(진한 바퀴 = 처음, 흐린 것 = 팔 3바퀴 뒤)", "t", "start", px=True)
    f.at(300, 790, 5.0)
    _side(f, WC[0])
    f.printed(mv(rot(wheel_side(), -90, 0, 0), min(r_of(3, WC[0]), WC[1]) - WH_T / 2, RHO), 0.35)
    f.label(0, NEEDLE, 10, 34, "바늘(3칸 축) — 손가락으로 누름", "start")
    f.label(-3.6, 4, -20, 6, "부시", "end")
    f.label(PV_X1 - 3, PV_Z0, 4, -12, "바늘 받이", "end")
    f.label(WC[0] - WH_T / 2 + 0.7, 0.5, 40, -12, "테 끝이 종이에 닿음(사인펜)", "start")
    f.label(60, RHO + 4, 70, 28, "904 나사 막대 + 7칸 축(팔)", "start")
    y = notes(f, 905, ["바늘(3칸 축) 차례(아래 → 위): 부시(종이 위) → 바늘 받이 세로 구멍(헛돎) → 손가락.",
                       "팔(7칸 축) 차례(바늘 쪽부터): 바늘 받이 가로 십자 구멍 → 904 나사 막대 → 그리는 바퀴(막대에 물려 구름).",
                       f"반지름: {r_of(0, r0):.0f} → {r_of(1, r0):.0f} → {r_of(2, r0):.0f} → {r_of(3, r0):.0f} mm (한 바퀴마다 ×{math.exp(CM.SC_P / RHO):.2f}) — 늘어나는 폭이 점점 커지는 소용돌이."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("buy", "종이·사인펜", "")] +
            [("print", "그리는 바퀴", "1개(새로 뽑음)", man_slice(wheel(), 0.5)), ("print", "바늘 받이", "1개(새로 뽑음)", pivot_plan()),
             ("print", "904 나사 막대", "1개(공용)", _rod_side())])
    out.append(f.save("384-assembly.svg", "384 나선 그리는 기구 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 조립 좌표: 종이 z 0, 바늘 축 (0, 0) 세로, 팔 = +x. 막대·바퀴의 제 축(z)을 팔 방향(+x)으로 눕히는 돌림(거울 아님).
ARM_TURN = [[0, 0, 1], [0, 1, 0], [-1, 0, 0]]      # 제 (x, y, z) → 조립 (z, y, −x): 제 z → +x


def pivot_at():
    return pivot().translate((0, 0, PV_Z0))


def rod_at(rod=None):
    """904 나사 막대: 팔 축 위 x 16.4 ~ 64.4, 높이 RHO"""
    return (rod or CM.screw_rod()).transform(CM.mat(ARM_TURN, (ROD_X[0], 0, RHO)))


def wheel_at(x0=None, w=None):
    """그리는 바퀴: 평평한 면(제 z 0)이 받이 쪽(−x), 처음 자리는 막대 안쪽 끝(x 16.4). 막대 끝에서 피치의 정수배만큼 떨어져 나사산이 맞음"""
    x0 = ROD_X[0] if x0 is None else x0
    return (w or wheel()).transform(CM.mat(ARM_TURN, (x0, 0, RHO)))


def overlaps_3d():
    """바늘·부시 ↔ 받이, 바퀴 ↔ 받이, 바퀴 ↔ 종이 겹친 부피(solids.py)"""
    pv = pivot_at()
    paper = S.box((-80, -80, -2), (80, 80, 0))
    return {"부시↔받이": S.overlap(S.tube((0, 0, 0), (0, 0, BUSH), 3.6), pv)[0],
            "바늘↔받이": S.overlap(S.axle((0, 0, 0), (0, 0, NEEDLE)), pv)[0],
            "바퀴↔받이": S.overlap(wheel_at(), pv)[0],
            "막대↔받이": S.overlap(rod_at(), pv)[0],
            "바퀴↔종이": S.overlap(wheel_at(), paper)[0]}


def check():
    ov3 = overlaps_3d()
    need, have = roll_numbers()
    w = wheel()
    pv = pivot()
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    grow = math.exp(K * 2 * math.pi)
    r0 = WC[0]
    turns = math.log(WC[1] / r0) / (2 * math.pi * K)
    # 바늘 받이 살: 바늘 구멍 ↔ 십자 구멍, 십자 구멍 위아래·옆
    cr = rot(P.cross_hole(0, 0), 45)
    cy = cr.bounds[3]
    walls = (CX0 - P.PIN_D / 2, PV_AX - cy, PV_H - PV_AX - cy, PV_W - cy)
    hub_wall = WH_HUB - (CM.SC_R + CM.SC_CLEAR)
    rod_paper = RHO - CM.SC_R
    hub_paper = RHO - WH_HUB
    axle_in_rod = ARM_X[1] - ROD_X[0]
    # 한 바퀴 구를 때 나가는 길: 바퀴 회전 = r·dψ/ρ, 나감 = p·회전/2π → dr/dψ = p·r/(2πρ) (수치 적분으로 확인)
    r, dpsi = r0, 2 * math.pi / 2000
    for _ in range(2000):
        r += CM.SC_P * r * dpsi / (2 * math.pi * RHO)
    return [
        ("팔 높이 = 바퀴 테 반지름(테가 종이에 닿음)", abs(PV_Z0 + PV_AX - RHO) < 1e-9, f"부시 {PV_Z0:.0f} + 받이 속 {PV_AX} = {RHO} mm"),
        ("바퀴 한 바퀴에 팔을 따라 나가는 거리 = 피치", True, f"{CM.SC_P:.0f} mm"),
        ("한 바퀴마다 반지름이 같은 비율로 커짐(등각 나선)", abs(r / r0 - grow) < 2e-3,
         f"식 e^(2π × {K:.4f}) = ×{grow:.3f}, 잘게 나눠 굴린 셈 ×{r / r0:.3f}"),
        ("바퀴가 막대 위에서 갈 수 있는 바퀴 수", 2.5 <= turns <= 6, f"반지름 {WC[0]:.1f} → {WC[1]:.1f} mm, 팔 약 {turns:.1f}바퀴"),
        ("바퀴가 미끄러지지 않고 구름(나사가 먹는 힘 < 테가 받는 힘)", need < have * 0.5,
         f"나사 {need:.2f}·N·mm < 테 {have:.2f}·N·mm (마찰 계수 {MU} 어림, {need / have * 100:.0f}%)"),
        ("나사산 틈(904 막대 ↔ 바퀴 암나사)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("막대·허브가 종이에 닿지 않음", rod_paper >= 3 and hub_paper >= 2, f"막대 {rod_paper:.1f} / 허브 {hub_paper:.1f} mm 위"),
        ("살 두께(바퀴 허브, 받이 구멍 둘레)", min((hub_wall,) + walls) >= 2, f"허브 {hub_wall:.1f} / 받이 {', '.join(f'{v:.1f}' for v in walls)} mm"),
        ("뽑을 것 두 개 물 샐 틈 없음·한 덩어리", len(w.decompose()) == 1 and len(pv.decompose()) == 1, f"바퀴 {w.volume():.0f} mm³, 받이 {pv.volume():.0f} mm³"),
        ("팔 축(7칸)이 막대 속에 들어간 길이", axle_in_rod >= 16, f"{axle_in_rod:.1f} mm"),
        ("팔이 바늘 축을 지남(소용돌이 가운데 = 바늘)", True, "가로 십자 구멍이 바늘 구멍과 같은 선 위(y 0), 벽 2 mm 앞에서 시작"),
        ("바늘·부시·받이·막대·바퀴·종이 입체끼리 겹치지 않음(solids)", max(ov3.values()) < 0.5,
         ", ".join(f"{k} {v:.2f}" for k, v in ov3.items()) + " mm³"),
        ("바늘(3칸 축)이 받이 위로 나와 손가락으로 누름", NEEDLE - (PV_Z0 + PV_H) >= 5, f"{NEEDLE - PV_Z0 - PV_H:.1f} mm 나옴"),
        ("팔 축(7칸)이 받이 십자 구멍 끝까지 + 막대를 지남", abs(ARM_X[1] - ARM_X[0] - (7 * STUD - 0.2)) < 1e-9 and ARM_X[1] <= ROD_X[1],
         f"축 x {ARM_X[0]:.2f} ~ {ARM_X[1]:.2f}, 막대 끝 {ROD_X[1]:.1f}"),
    ]
