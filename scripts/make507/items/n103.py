# 103 나사로 미는 슬라이드 — 두 틀 사이에 가로로 누운 이송 나사(공용 904 나사 막대 + 레고 축)를 손잡이로 돌리면,
# 나사에 물린 슬라이드(공용 904 너트, 너트를 겸함)가 두 안내 축(레일)을 따라 곧게 밀려 간다. 나사 한 바퀴에 슬라이드는 4 mm.
# 설계표: docs/mm507-sheets/103.md (책: 오른나사, 슬라이드 발이 레일을 걸터타 돌지 못함, 4바퀴 갔다 4바퀴 돌아옴)
# 새로 뽑는 부품 없음: 나사 막대와 너트는 공용 904.
# 틀 구멍(Studio 부품 자료 64179, holes.py): 5×7 틀에서 틀 면을 곧게 꿰뚫는 구멍은 긴 변 1·3·5·7번(모서리 포함)뿐이고,
#   짧은 변 2·3·4번은 틀 면을 따라 뚫린 옆 구멍이다. 그래서 짧은 변 3번에는 나사 축을 꿸 수 없다.
#   → 틀 두 개를 「긴 변이 아래로」 세워, 위쪽 긴 변(윗변) 1·3·5번에 안내 축·나사 축·안내 축을 꿴다.
# 좌표(mm): x = 나사 축 방향(왼쪽 틀 → 오른쪽 틀), y = 앞 → 뒤, z = 위. 왼쪽 틀(손잡이 쪽) 안쪽 면 x = 0, 탁자 z = 0.
#   틀 구멍: 윗변 n번 = (y = 8(n−1), z = 36). 나사 축 = 윗변 3번 (y 16), 안내 축 = 윗변 1·5번 (y 0·32).
import math

import manifold3d as mf
import numpy as np

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 103
NAME = "나사로 미는 슬라이드"

FT = 8.0                                 # 틀 두께(LDraw 20 LDU)
HB = 4.0                                 # 반 부시 길이
GW = 8.0                                 # 12이 기어 두께
GAP = CM.SC_LEN + 2 * HB                 # 두 틀 안쪽 면 사이 56
FRAMES = {"왼쪽": H.Frame("frame5x7", at=(-FT / 2, 0.0, 4.0), i="+z", j="+y"),          # 긴 변이 아래로 세움(구멍 축 x)
          "오른쪽": H.Frame("frame5x7", at=(GAP + FT / 2, 0.0, 4.0), i="+z", j="+y")}
FRAME = FRAMES["왼쪽"]
ZA = float(FRAME.hole("윗변", 3)[2])     # 나사 축 높이 36
SCREW = (16.0, ZA)                       # (y, z) = 윗변 3번
GUIDES = [(0.0, ZA), (32.0, ZA)]         # 윗변 1·5번
ROD_X = (HB, HB + CM.SC_LEN)             # 나사 막대 4 ~ 52
S0 = ROD_X[0]                            # 슬라이드(너트) 왼쪽 면 처음 자리
S_END = ROD_X[1] - T                     # 슬라이드가 갈 수 있는 끝 44.2
TURNS = (S_END - S0) / CM.SC_P           # 10.05 바퀴
GEAR_X = (-FT - 0.2 - GW, -FT - 0.2)     # 손잡이 12이 기어 −16.2 ~ −8.2
AX12 = (GEAR_X[0], GEAR_X[0] + 12 * STUD)            # 12칸 축 −16.2 ~ 79.8
HB_SCREW = [(0.0, HB), (ROD_X[1], ROD_X[1] + HB), (GAP + FT, GAP + FT + HB)]   # 나사 축의 반 부시 셋
HB_GUIDE = [(-FT - HB, -FT), (GAP + FT, GAP + FT + HB)]                         # 안내 축마다 반 부시 둘(틀 바깥)
AX11 = (-FT - HB - 4.0, -FT - HB - 4.0 + 11 * STUD)  # 11칸 축 −16 ~ 72(양 끝 4 mm 씩 남음)


def slide_x(turns):
    """손잡이 쪽(왼쪽 틀 바깥)에서 볼 때 반시계로 돌린 바퀴 수 → 슬라이드 왼쪽 면 x(오른나사: 반시계 = 멀어짐)"""
    return S0 + CM.SC_P * turns


PARTS = []   # 새로 뽑는 부품 없음(공용 904)

GUIDE = dict(
    principle="이송 나사는 제자리에서 돌기만 해요. 나사에 물린 슬라이드(너트)는 양 귀가 안내 축(레일)에 꿰여 있어 같이 돌지 못하고, "
              "나사산에 밀려 레일을 따라 곧게 가요. 나사 한 바퀴에 슬라이드는 4 mm. 손잡이를 반대로 돌리면 되돌아와요.",
    lego=[("frame5x7", 2, "양쪽 기둥"), ("axle12", 1, "나사 축"), ("axle11", 2, "안내 축(레일)"), ("half_bush", 7), ("gear12", 1, "손잡이")],
    steps=[
        "5×7 틀(검정) 두 개를 긴 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 위쪽 긴 변(윗변) 구멍은 앞쪽부터 1~7번이에요. 1·3·5·7번은 틀 면을 곧게 꿰뚫는 구멍이에요.",
        "공용 904 너트(슬라이드)를 공용 904 나사 막대에 한쪽 끝까지 돌려 끼워 두어요.",
        "11칸 축(노랑) 두 개를 왼쪽 틀 윗변 1번·5번 → 너트의 두 귀 구멍 → 오른쪽 틀 윗변 1번·5번으로 꿰고, 축마다 두 틀 바깥에 반 부시(노랑)를 끼워요(레일).",
        "12칸 축(빨강)에 12이 기어(검정) 손잡이를 끼우고, 왼쪽 틀 윗변 3번 → 반 부시 → 904 나사 막대(너트가 끼워진 것) → 반 부시 → 오른쪽 틀 윗변 3번 → 반 부시 순으로 꿰어요.",
        "손잡이를 왼쪽에서 볼 때 반시계로 돌리면 슬라이드가 오른쪽 틀 쪽으로, 시계로 돌리면 손잡이 쪽으로 와요. 몇 바퀴에 몇 mm 가는지 재어 봐요.",
    ],
    ask=["손잡이를 10바퀴 돌리면 슬라이드는 몇 mm 갈까요? 레일이 없다면 슬라이드는 어떻게 움직일까요?",
         "나사의 피치가 2 mm 라면 같은 거리를 가는 데 손잡이를 몇 바퀴 돌려야 할까요? 그때 미는 힘은 어떻게 될까요?"],
    note="새로 뽑을 것은 없어요. 공용 904 나사 막대 1개와 너트 1개를 세워서(축이 위아래) 뽑아 써요. "
         "틀의 짧은 변 가운데 구멍(2·3·4번)은 틀 면을 따라 뚫린 옆 구멍이라 축을 꿸 수 없어요. 그래서 틀을 긴 변이 아래로 가게 세워요.",
    common=["904"],
    simplify=["책의 T자 슬라이드는 발이 아래 레일을 걸터타서 돌지 못해요. 여기서는 904 너트가 슬라이드를 겸하고, 너트의 두 귀가 나사 양옆의 안내 축(레일) 두 개에 꿰여 돌지 못해요.",
              "책은 ㄴ자 틀의 기둥 하나가 나사를 받치고 오른쪽 끝은 그냥 두었지만, 여기서는 틀 두 개가 나사 양 끝을 받쳐요.",
              "책은 4바퀴 갔다 4바퀴 돌아오지만 여기서는 슬라이드가 막대 끝까지 약 10바퀴(40 mm) 갈 수 있어요."],
)


def inserts():
    """틀 구멍에 꿰는 것: 틀마다 (이름, 자리, 꿰는 방향)"""
    return [("나사 축", ("윗변", 3), "x"), ("안내 축 앞", ("윗변", 1), "x"), ("안내 축 뒤", ("윗변", 5), "x")]


# ── 겹침 검사(상자 부품을 단순한 입체로) ──
def _cyl(p, d, a0, a1, r, r_in=0.0, n=40):
    """축 방향 d('x'|'y'|'z'), 축이 점 p 를 지나고 축 위 구간 a0~a1, 반지름 r(안 반지름 r_in 이면 관)"""
    c = mf.Manifold.cylinder(a1 - a0, r, r, n)
    if r_in > 0:
        c = c - mf.Manifold.cylinder(a1 - a0, r_in, r_in, 24)
    c = c.translate((0, 0, a0))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "y": [[1, 0, 0], [0, 0, 1], [0, -1, 0]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]]}[d]
    q = list(p)
    q["xyz".index(d)] = 0.0
    return c.transform(CM.mat(M)).translate(tuple(q))


def frame_solid(F, r=2.45):
    """holes.Frame 으로 놓인 틀 — 구멍은 Studio 자료 방향대로만 뚫는다"""
    W, L = (F.nx - 1) * STUD, (F.ny - 1) * STUD
    m = CM.prism(box(-4, -4, W + 4, L + 4).difference(box(4, 4, W - 4, L - 4)), -4, 4)
    for i in range(F.nx):
        for j in range(F.ny):
            d = H.own_dir(F.key, i, j)
            x, y = i * STUD, j * STUD
            if d == "n":
                m = m - _cyl((x, y, 0), "z", -5, 5, r)
            elif d == "i":
                m = m - _cyl((x, y, 0), "x", x - 5, x + 5, r)
            elif d == "j":
                m = m - _cyl((x, y, 0), "y", y - 5, y + 5, r)
    R = np.column_stack([F.u, F.v, F.n])
    return m.transform(CM.mat(R.tolist(), tuple(F.at)))


RV = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]   # 904 너트·막대: 제 축(z) → x, 귀 방향(제 x) → y


def solids(turns=0.0):
    """[(이름, 입체)] — 축 반지름 2.4, 나사 막대는 골 지름(4.8)까지, 너트 구멍은 산 지름 + 틈(6.35)까지(나사산 틈은 따로 잼)"""
    sy, sz = SCREW
    out = [(f"{k} 틀", frame_solid(F)) for k, F in FRAMES.items()]
    out.append(("12칸 축", _cyl((0, sy, sz), "x", *AX12, 2.4)))
    out.append(("12이 기어", _cyl((0, sy, sz), "x", *GEAR_X, 6.8, 2.45)))
    out += [(f"나사 축 반 부시 x{a:.0f}", _cyl((0, sy, sz), "x", a, b, 3.6, 2.45)) for a, b in HB_SCREW]
    for gy, gz in GUIDES:
        out.append((f"11칸 축 y{gy:.0f}", _cyl((0, gy, gz), "x", *AX11, 2.4)))
        out += [(f"안내 축 y{gy:.0f} 반 부시 x{a:.0f}", _cyl((0, gy, gz), "x", a, b, 3.6, 2.45)) for a, b in HB_GUIDE]
    out.append(("904 나사 막대", _cyl((0, sy, sz), "x", *ROD_X, CM.SC_R - CM.SC_H, 2.45)))
    x = slide_x(turns)
    nut = CM.prism(CM.nut_plan_outer(), 0, T) - _cyl((0, 0, 0), "z", -1, T + 1, CM.SC_R + CM.SC_CLEAR)
    out.append(("904 너트", nut.transform(CM.mat(RV, (x, sy, sz)))))
    return out


def overlaps():
    bad, worst = [], 0.0
    for t in (0.0, TURNS):
        sol = solids(t)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v = (sol[i][1] ^ sol[j][1]).volume()
                worst = max(worst, v)
                if v > 0.05:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}")
    return bad, worst, len(sol)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _top(f, turns, ghost=False):
    """위에서 본 모습: 가로 = 축 방향 x, 세로 = 앞뒤 y(위쪽이 뒤)"""
    op = 0.35 if ghost else 1.0
    sy = SCREW[0]
    if not ghost:
        for x0 in (-FT, GAP):
            f.lego(box(x0, -4, x0 + FT, 52), "frame5x7", 0.95)
        for gy, _ in GUIDES:
            f.lego(box(AX11[0], gy - 2.4, AX11[1], gy + 2.4), "axle11", 1.0, 0.8)
            for a, b in HB_GUIDE:
                f.lego(box(a, gy - 3.6, b, gy + 3.6), "half_bush", 1.0, 0.8)
        f.lego(box(AX12[0], sy - 2.4, AX12[1], sy + 2.4), "axle12", 1.0, 0.8)
        f.lego(box(GEAR_X[0], sy - 7.5, GEAR_X[1], sy + 7.5), "gear12", 1.0, 0.9)
        for a, b in HB_SCREW:
            f.lego(box(a, sy - 3.6, b, sy + 3.6), "half_bush", 1.0, 0.8)
        f.printed(mv(_rod_side(), ROD_X[0], sy), 1.0, "hp2")
    x = slide_x(turns)
    f.printed(box(x, sy - CM.NUT_EAR - 5.05, x + T, sy + CM.NUT_EAR + 5.05), op)


def _end(f):
    """오른쪽 틀을 바깥에서 본 모습: 가로 = y(왼쪽이 앞), 세로 = 높이 z"""
    fr, bot, left, right, top = frame(7, 5, 0, 4)
    f.lego(fr, "frame5x7", 0.95)
    for i in range(7):
        if i % 2:     # 틀 면을 곧게 꿰뚫지 않는 옆 구멍(짝수 번): 틀 색으로 막아 그림
            for zz in (4.0, ZA):
                f.lego(Point(i * STUD, zz).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
    for zz in (12.0, 20.0, 28.0):
        for yy in (0.0, 48.0):
            f.lego(Point(yy, zz).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
    sy, sz = SCREW
    f.printed(mv(rot(CM.nut_plan_outer(), 0), sy, sz), 0.55)
    for gy, gz in GUIDES:
        f.lego(Point(gy, gz).buffer(3.6, 32), "half_bush", 1.0, 0.8)
        f.axle(gy, gz, 0, key="axle11")
    f.lego(Point(sy, sz).buffer(3.6, 32), "half_bush", 1.0, 0.8)
    f.axle(sy, sz, 0, key="axle12")
    hole_numbers(f, top, dy=7.0)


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

    f = Fig(880, 860)
    f.text(20, 32, "103 조립 — 위: 위에서 본 모습(진한 슬라이드 = 처음, 흐린 것 = 5바퀴 뒤, 아래쪽이 앞)", "h", "start", px=True)
    f.at(250, 345, 4.0)
    _top(f, 5, ghost=True)
    _top(f, 0)
    f.line(slide_x(0) + T / 2, 60, slide_x(5) + T / 2, 60, "arr", False, True)
    f.text((slide_x(0) + slide_x(5)) / 2 + T / 2, 63, "5바퀴에 20 mm", "s")
    f.label(GEAR_X[0], SCREW[0] + 7.5, -30, 44, "12이 기어 손잡이", "end")
    f.label(-FT / 2, 48, -16, 66, "왼쪽 틀(긴 변이 아래로 세움)", "end")
    f.label(GAP + FT / 2, 48, GAP + 20, 66, "오른쪽 틀", "start")
    f.label(30, SCREW[0] + 4, 36, 46, "904 나사 막대", "start")
    f.label(slide_x(0) + T, -10, 14, -19, "슬라이드 = 904 너트", "end")
    f.label(GAP - 8, 0, GAP + 22, -14, "안내 축(레일) = 윗변 1·5번", "start")
    f.text(20, 460, "아래: 오른쪽 틀을 바깥에서 본 모습 — 윗변 구멍은 앞쪽(왼쪽)부터 1~7번, 흰 구멍 = 틀 면을 곧게 꿰뚫는 구멍", "t", "start", px=True)
    f.at(150, 720, 4.0)
    _end(f)
    f.label(16, ZA + 7.5, 56, 52, "나사 축 = 윗변 3번(12칸 축)", "start")
    f.label(32, ZA, 56, 40, "안내 축 = 윗변 1·5번(11칸 축)", "start")
    f.label(26, ZA - 8, 56, 26, "슬라이드(너트, 틀 안쪽)", "start")
    y = notes(f, 790, ["나사 축 차례(손잡이부터): 12이 기어 → 왼쪽 틀 → 반 부시 → 904 나사 막대 → 반 부시 → 오른쪽 틀 → 반 부시.",
                       "안내 축 두 개: 반 부시 → 왼쪽 틀 → 너트 귀 → 오른쪽 틀 → 반 부시."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "904 나사 막대", "1개(공용)", _rod_side()), ("print", "904 너트(슬라이드)", "1개(공용)", CM.nut_plan_outer())])
    out.append(f.save("103-assembly.svg", "103 나사로 미는 슬라이드 조립 그림"))
    return out


def check():
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    per_turn = slide_x(1) - slide_x(0)
    ear_ok = all(abs(abs(y - SCREW[0]) - CM.NUT_EAR) < 1e-9 and z == SCREW[1] for y, z in GUIDES)
    holes_ok = all(tuple(F.hole(*w)[1:]) == p for F in FRAMES.values()
                   for w, p in ((("윗변", 3), SCREW), (("윗변", 1), GUIDES[0]), (("윗변", 5), GUIDES[1])))
    bad_ov, worst, nsol = overlaps()
    nut_ground = SCREW[1] - 10.0             # 너트 몸통 아래 끝 높이(틀이 탁자에 섬)
    ax12_need = (HB_SCREW[-1][1] - GEAR_X[0])
    ax11_need = HB_GUIDE[-1][1] - HB_GUIDE[0][0]
    return [
        ("나사 한 바퀴에 슬라이드가 가는 거리 = 피치", abs(per_turn - CM.SC_P) < 1e-9, f"{per_turn:.1f} mm"),
        ("슬라이드가 갈 수 있는 길과 바퀴 수", TURNS >= 9.5, f"{S_END - S0:.1f} mm = {TURNS:.1f}바퀴"),
        ("나사산 틈(904 막대 ↔ 너트)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("너트 귀 구멍 = 윗변 1·5번(나사에서 ±16)", ear_ok and holes_ok, f"귀 사이 {2 * CM.NUT_EAR:.0f} mm = 4칸, 나사 축 높이 {SCREW[1]:.0f} mm"),
        FRAMES["왼쪽"].check_row(inserts(), "왼쪽 틀: 축은 틀 면을 꿰뚫는 구멍에만"),
        FRAMES["오른쪽"].check_row(inserts(), "오른쪽 틀: 축은 틀 면을 꿰뚫는 구멍에만"),
        ("틀·축·반 부시·기어·막대·너트끼리 겹치지 않음(슬라이드 처음·끝)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("안내 축이 귀 구멍에서 미끄러짐", (P.PIN_D - 4.8) / 2 > 0, f"한쪽 틈 {(P.PIN_D - 4.8) / 2:.2f} mm"),
        ("나사 막대가 두 틀 사이에 갇힘(반 부시)", abs(GAP - (CM.SC_LEN + 2 * HB)) < 1e-9, f"틀 사이 {GAP:.0f} = 막대 {CM.SC_LEN:.0f} + 반 부시 둘"),
        ("슬라이드가 탁자에 닿지 않음", nut_ground > 3, f"나사 축 높이 {SCREW[1]:.0f} − 너트 반지름 10 = {nut_ground:.0f} mm"),
        ("손잡이가 안내 축·반 부시에 닿지 않음", CM.NUT_EAR - 7.5 - 3.6 >= 1, f"{CM.NUT_EAR - 7.5 - 3.6:.1f} mm"),
        ("손잡이가 탁자에 닿지 않음", SCREW[1] - 7.5 > 3, f"{SCREW[1] - 7.5:.1f} mm"),
        ("12칸 축 길이", ax12_need <= 12 * STUD and AX12[1] >= HB_SCREW[-1][1], f"손잡이 바깥 면 ~ 끝 반 부시 {ax12_need:.1f} ≤ 96 mm"),
        ("11칸 축 길이", ax11_need <= 11 * STUD and AX11[0] <= HB_GUIDE[0][0] and AX11[1] >= HB_GUIDE[-1][1], f"{ax11_need:.1f} ≤ 88 mm"),
    ]
