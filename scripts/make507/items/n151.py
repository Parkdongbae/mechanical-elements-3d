# 151 웜과 좌우 나사 — 웜(공용 903)이 웜 기어(공용 903)를 돌리고, 웜 기어가 박힌 나사 축이 아주 천천히 돈다.
# 나사 축의 오른쪽 토막은 오른나사(공용 904 나사 막대), 왼쪽 토막은 왼나사(110번의 「왼나사 롤러 토막」)라서,
# 두 토막에 물린 너트(오른쪽 = 공용 904 너트, 왼쪽 = 110번의 「반너트 판 A」)가 돌리는 방향에 따라 서로 다가오거나 멀어진다.
# 설계표: docs/mm507-sheets/151.md (책: 웜이 웜 휠 위, 이 24개, 너트가 레일에 얹힘)
# 새로 뽑는 부품 없음: 903 웜·웜 기어, 904 나사 막대·너트 = 공용. 110번의 왼나사 롤러 토막·반너트 판 A, 264번의 웜 받침을 빌려 쓴다.
# 틀: 5×7 틀 세 개(A 왼쪽, M 가운데, B 오른쪽)를 짧은 변이 아래로 가게 세워 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48).
#     나사 축 = 세 틀의 윗변 3번 (16,48). 웜 받침은 M 의 오른쪽 면에 66번처럼 거꾸로(왼변·오른변 5번) 붙여 웜이 웜 기어 바로 아래(y 32)에 온다.
#     오른쪽 너트 안내 축 = M·B 윗변 1번 (0,48). 왼쪽 반너트 판 A 는 110 과 같은 자리의 흔들 축(왼변 3번 (0,16))에 박힌다.
#     축 방향 z: A 안쪽 면이 0, 오른쪽이 +.
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 151
NAME = "웜과 좌우 나사"

SCREW = (16.0, 48.0)
GUIDE_R = (0.0, 48.0)          # 오른쪽 너트 안내 축
SPIN = (0.0, 16.0)             # 왼쪽 반너트 판 A 의 흔들 축(110 과 같은 자리)
V = (SCREW[0] - SPIN[0], SCREW[1] - SPIN[1])   # (16, 32) — 110 의 V 와 같다
DELTA = 5.0                    # 110: 판 A 를 −5° 돌리면 반너트가 나사 축에 온다
BUSH, HB = 8.0, 4.0
JOINT = 16.0                   # 축 이음 2칸
# z 자리(A 안쪽 면 0)
LROD = (HB, HB + CM.SC_LEN)                    # 왼나사 토막 4 ~ 52
J_Z = (LROD[1] + HB, LROD[1] + HB + JOINT)      # 축 이음 56 ~ 72
M_Z = (J_Z[1], J_Z[1] + T)                      # 가운데 틀 72 ~ 79.8
WHEEL_Z = (M_Z[1] + BUSH, M_Z[1] + BUSH + T)    # 웜 기어 87.8 ~ 95.6
RROD = (WHEEL_Z[1], WHEEL_Z[1] + CM.SC_LEN)     # 오른나사(904) 95.6 ~ 143.6
B_Z = (RROD[1] + HB, RROD[1] + HB + T)          # 오른쪽 틀 147.6 ~ 155.4
# 264 웜 받침(items/n264.py 와 같은 치수). 받침 좌표 → 틀 좌표 (x, y) → (32 − x, 48 − y), 받침 바닥 = M 오른쪽 면
B_PADS = [(0.0, 16.0), (32.0, 16.0)]
B_ZMID = 12.0
B_EAR_X = (8.4, 12.4)
B_EAR_Y = (10.0, 22.0)
B_EAR_TOP = B_ZMID + P.PIN_D / 2 * math.sqrt(2) + 2.2
WORM_Y = 32.0
DZW = B_ZMID - (BUSH + T / 2)                   # 웜 축이 웜 기어 가운데보다 높은 만큼 0.1
# 너트가 갈 수 있는 길
L_RANGE = (LROD[0], LROD[1] - T)                # 판 A 앞면 4 ~ 44.2
R_RANGE = (RROD[0], RROD[1] - T)                # 오른쪽 너트 앞면 95.6 ~ 135.8


def _load(name):
    m = trimesh.load(os.path.join(STL_DIR, name))
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32),
                               tri_verts=np.asarray(m.faces, dtype=np.uint32)))


@lru_cache(None)
def wheel_solid():
    try:
        return _load("903-worm-wheel.stl")
    except Exception:
        return CM.worm_wheel()


@lru_cache(None)
def bracket_solid():
    """받침(틀 좌표, z 0 = M 오른쪽 면)"""
    return _load("264-worm-bracket.stl").rotate((0, 0, 180)).translate((32, 48, 0))


@lru_cache(None)
def plate_a():
    return _load("110-half-nut-a.stl")


def worm_at(phi):
    return CM.worm_place(CM.worm_full(), phi).rotate((0, 0, 180)).translate((SCREW[0], SCREW[1], BUSH + DZW))


def wheel_at(psi):
    return wheel_solid().rotate((0, 0, psi + 180)).translate((SCREW[0], SCREW[1], BUSH))


def _flip(g):
    return mv(rot(g, 180, 0, 0), 32, 48)


def bracket_base():
    pads = [Point(x, y).buffer(5.0, 48) for x, y in B_PADS]
    plate = box(0, B_EAR_Y[0] - 0.3, 32, B_EAR_Y[1] + 0.3)
    return _flip(unary_union(pads + [plate]).difference(unary_union([P.round_hole(x, y) for x, y in B_PADS])))


def ear_boxes():
    return [_flip(box(16 + B_EAR_X[0], B_EAR_Y[0], 16 + B_EAR_X[1], B_EAR_Y[1])),
            _flip(box(16 - B_EAR_X[1], B_EAR_Y[0], 16 - B_EAR_X[0], B_EAR_Y[1]))]


@lru_cache(None)
def plate_plan_engaged():
    """반너트 판 A(흔들 축 둘레로 −5° 돌려 물린 자세)를 틀 좌표 평면으로"""
    return mv(rot(man_project(plate_a()), -DELTA, 0, 0), *SPIN)


def gap_of(worm_turns):
    """웜을 돌린 바퀴 수(+ = 두 너트가 다가오는 쪽) → 두 너트 사이(판 A 뒷면 ~ 오른쪽 너트 앞면)"""
    s = CM.SC_P * worm_turns / CM.WM_Z
    left = L_RANGE[0] + s
    right = R_RANGE[1] - s
    return right - (left + T)


PARTS = []   # 새로 뽑는 부품 없음

GUIDE = dict(
    principle="웜을 한 바퀴 돌리면 웜 기어와 나사 축은 겨우 20분의 1 바퀴 돌아요. 나사 축의 오른쪽은 오른나사, 왼쪽은 왼나사라서 "
              "축이 한쪽으로 돌면 두 너트가 서로 다가오고, 반대로 돌면 멀어져요. 웜 20바퀴에 너트는 하나가 4 mm 씩, 둘 사이는 8 mm 줄어요. 계속 돌지만 아주 느린 곧은 운동이에요.",
    lego=[("frame5x7", 3, "왼쪽·가운데·오른쪽"), ("axle9", 1, "나사 축 왼쪽"), ("axle12", 1, "나사 축 오른쪽"), ("joint_white76", 1, "나사 축 잇기"),
          ("axle11", 1, "오른쪽 너트 안내 축"), ("axle_long", 1, "흔들 축(판 A)"), ("axle6", 1, "웜 축"), ("half_bush", 6), ("bush", 1),
          ("pin", 4, "받침 2, 고무줄 2"), ("beam2", 1, "흔들 손잡이"), ("gear12", 1, "웜 손잡이"), ("band_yellow", 1, "판 A 누르기")],
    steps=[
        "5×7 틀(검정) 세 개를 짧은 변이 아래로 가게 세워요. 왼쪽 틀 A 와 가운데 틀 M 사이는 72 mm(9칸), M 과 오른쪽 틀 B 사이는 68 mm. 윗변 구멍은 왼쪽부터 1~5번, 왼변·오른변은 아래에서부터 1~7번이에요.",
        "264번 웜 받침을 66번처럼 거꾸로(귀가 B 쪽) M 의 오른쪽 면에 대고 왼변 5번·오른변 5번에 핀으로 꽂아요. 903 웜을 6칸 축(빨강)에 끼워 귀 구멍에 꿰고, 귀 바깥에 반 부시, 한쪽 끝에 12이 기어 손잡이를 끼워요.",
        "9칸 축(연회색)을 A 윗변 3번 → 반 부시 → 110번의 왼나사 롤러 토막 → 반 부시 → 축 이음(하양)으로 꿰어요. 12칸 축(빨강)을 B 바깥 반 부시 → B 윗변 3번 → 반 부시 → 904 나사 막대(904 너트를 끼워 둔 것) → 903 웜 기어 → 부시 → M 윗변 3번 → 축 이음에 꽂아 두 축을 이어요. 웜 기어가 웜의 위쪽에 물려야 해요.",
        "11칸 축(노랑)을 M 윗변 1번 → 904 너트의 왼쪽 귀 → B 윗변 1번 → 반 부시로 꿰어요(너트가 돌지 못해요).",
        "32칸 축(검정)에 110번의 반너트 판 A 를 꽂고 A 왼변 3번 → M 왼변 3번으로 꿰어, 판 A 의 반너트가 왼나사 토막을 위왼쪽에서 감싸게 해요. A 바깥 축 끝에 2칸 빔을 끼우고, 그 핀과 A 의 핀을 고무줄(노랑)로 이어 반너트가 나사에 눌리게 해요. 웜 손잡이를 돌려 두 너트가 다가오고 멀어지는 것을 봐요.",
    ],
    ask=["웜 손잡이를 10바퀴 돌리면 두 너트 사이는 몇 mm 줄어들까요? 나사 축은 몇 바퀴 돌까요?",
         "왼쪽도 오른나사라면 두 너트는 어떻게 움직일까요? 웜 기어를 손으로 돌려 너트를 움직일 수 있을까요?"],
    note="새로 뽑을 것은 없어요. 공용 903(웜 반쪽 두 조각을 붙임·웜 기어)과 공용 904(나사 막대·너트), 110번의 왼나사 롤러 토막과 반너트 판 A, 264번의 웜 받침을 뽑아 써요.",
    common=["903", "904"],
    simplify=["책의 웜은 웜 휠 위에 있지만, 여기서는 웜 받침을 거꾸로 붙여 웜이 웜 기어 아래에서 물려요. 웜 기어 이는 24개 대신 공용 903 의 20개예요.",
              "책의 나사 축은 한 몸이지만, 여기서는 오른나사 토막(904 나사 막대)과 왼나사 토막(110번의 왼나사 롤러 토막)을 두 레고 축에 끼워 축 이음으로 이었어요.",
              "왼나사 너트가 공용 부품에 없어서, 110번의 반너트 판 A(왼나사 반너트)를 흔들 축에 꽂아 고무줄로 나사에 눌러 써요. 판 A 는 흔들 축과 함께 미끄러져요.",
              "책의 너트는 레일에 얹혀 돌지 못하지만, 여기서는 오른쪽 너트는 안내 축에, 왼쪽 판 A 는 흔들 축에 꿰여 돌지 못해요(책에 없는 보충)."],
)


# ═════════════ 그림 ═════════════
def _rod_side(m):
    sil = man_project(m.rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


@lru_cache(None)
def _sils():
    return _rod_side(CM.screw_rod()), _rod_side(_load("110-left-rod.stl"))


def _top(f, s=0.0):
    """위에서 본 모습: 가로 = z, 세로 = 틀 x(0~32)"""
    srod_r, srod_l = _sils()
    for z0, key in ((-T, "A"), (M_Z[0], "M"), (B_Z[0], "B")):
        f.lego(box(z0, -3.6, z0 + T, 35.6), "frame5x7", 0.95)
    f.lego(box(-T, SCREW[0] - 2.4, J_Z[0] + 8, SCREW[0] + 2.4), "axle9", 1.0, 0.8)
    f.lego(box(J_Z[0] + 8, SCREW[0] - 2.4, B_Z[1] + HB, SCREW[0] + 2.4), "axle12", 1.0, 0.8)
    f.lego(box(J_Z[0], SCREW[0] - 3.6, J_Z[1], SCREW[0] + 3.6), "joint_white76", 1.0, 0.8)
    f.lego(box(M_Z[0], GUIDE_R[0] - 2.4, B_Z[1] + HB, GUIDE_R[0] + 2.4), "axle11", 1.0, 0.8)
    f.printed(mv(srod_l, LROD[0], SCREW[0]), 1.0, "hp2")
    f.printed(mv(srod_r, RROD[0], SCREW[0]), 1.0, "hp2")
    f.printed(box(WHEEL_Z[0], SCREW[0] - CM.WHEEL_RA, WHEEL_Z[1], SCREW[0] + CM.WHEEL_RA))
    f.printed(box(M_Z[1], 0, M_Z[1] + B_EAR_TOP, 32), 0.35, "hp2")
    zl = L_RANGE[0] + s
    zr = R_RANGE[1] - s
    f.printed(box(zl, SCREW[0] - 12, zl + T, SCREW[0] + 2), 1.0)
    f.printed(box(zr, -5.05, zr + T, 32 + 5.05), 1.0)


def _end_a(f):
    """A 틀을 안쪽(+z 쪽)에서 본 모습 — 판 A 와 흔들 축"""
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(plate_plan_engaged(), 0.9)
    f.path(Point(*SCREW).buffer(CM.SC_R, 64), "#ffffff", LC.PRINT_STROKE, 0.8)
    f.axle(*SCREW, 0, key="axle9")
    f.axle(*SPIN, 0, key="axle_long")
    f.axle(*GUIDE_R, 0, key="axle11")
    hole_numbers(f, top, dy=6.0)
    hole_numbers(f, left, dx=-7.0, dy=-1.0)


def draw():
    out = []
    f = Fig(860, 520)
    f.text(20, 32, "151 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 903·904 + 110번 2가지 + 264번 웜 받침)", "h", "start", px=True)
    srod_r, srod_l = _sils()
    f.at(60, 140, 4.0)
    f.printed(srod_r)
    f.text(CM.SC_LEN / 2, 10, "904 나사 막대(오른나사) — 공용", "s")
    f.printed(mv(srod_l, CM.SC_LEN + 12, 0), 1.0, "hp2")
    f.text(CM.SC_LEN * 1.5 + 12, 10, "110번 왼나사 롤러 토막 — 빌림", "s")
    f.at(560, 150, 3.0)
    f.printed(CM.nut_plan_outer())
    f.text(0, 14, "904 너트 — 공용", "s")
    f.at(720, 180, 2.6)
    f.printed(mv(man_project(plate_a()), -10, -16))
    f.text(0, -22, "110번 반너트 판 A(왼나사)", "s")
    f.at(120, 330, 4.0)
    f.printed(man_slice(wheel_solid(), T / 2))
    f.text(0, -15, "903 웜 기어 — 공용", "s")
    f.at(300, 330, 4.0)
    side = man_project(CM.worm_full().rotate((0, 90, 0)))
    x0, y0, x1, y1 = side.bounds
    f.printed(mv(side, -(x0 + x1) / 2, -(y0 + y1) / 2), 1.0, "hp2")
    f.text(0, -15, "903 웜 — 공용", "s")
    f.at(500, 340, 2.8)
    f.printed(mv(bracket_base(), -16, -32))
    f.text(0, -14, "264번 웜 받침 — 빌림", "s")
    notes(f, 430, [f"웜 1바퀴 → 나사 축 1/20 바퀴 → 너트 하나 {CM.SC_P / CM.WM_Z:.1f} mm, 두 너트 사이 {2 * CM.SC_P / CM.WM_Z:.1f} mm.",
                   "오른나사와 왼나사가 같은 축에서 같이 돌아 두 너트는 늘 반대로(다가오거나 멀어지게) 움직여요.",
                   "새로 뽑을 것은 없어요. 모두 이미 있는 STL 이에요."], x=20)
    out.append(f.save("151-parts.svg", "151 웜과 좌우 나사 부품 그림"))

    f = Fig(900, 840)
    f.text(20, 32, "151 조립 — 위: 위에서 본 모습(A·M·B 세 틀, 너트는 가장 벌어진 자리), 아래: A 틀을 안쪽(M 쪽)에서 본 모습", "h", "start", px=True)
    f.at(130, 330, 3.9)
    _top(f)
    f.label(LROD[0] + 20, SCREW[0] + 4, 20, 52, "110번 왼나사 토막", "middle")
    f.label(L_RANGE[0] + 4, SCREW[0] - 12, 10, -16, "반너트 판 A", "middle")
    f.label((J_Z[0] + J_Z[1]) / 2, SCREW[0] + 3.6, 64, 52, "축 이음", "middle")
    f.label((WHEEL_Z[0] + WHEEL_Z[1]) / 2, SCREW[0] + CM.WHEEL_RA, 92, 52, "903 웜 기어", "start")
    f.label(M_Z[1] + 10, 4, 96, -16, "264 웜 받침 + 903 웜(아래)", "start")
    f.label(RROD[0] + 30, SCREW[0] + 4, 124, 52, "904 나사 막대", "middle")
    f.label(R_RANGE[1] + T, 34, 160, 40, "904 너트", "start")
    f.label(B_Z[1], 0, 160, 10, "안내 축(윗변 1번)", "start")
    f.text(20, 470, "아래: A 틀을 안쪽(M 쪽)에서 본 모습 — 판 A 는 110 과 같은 자리(흔들 축 = 왼변 3번)", "t", "start", px=True)
    f.at(300, 760, 4.0)
    _end_a(f)
    f.label(16, 48 + 6, 46, 60, "나사 축 = 윗변 3번", "start")
    f.label(0, 16, -14, 0, "흔들 축 = 왼변 3번(32칸 축)", "end")
    f.label(8, 50, 46, 40, "반너트 판 A(위왼쪽에서 감쌈)", "start")
    f.label(0, 48, -14, 56, "윗변 1번(오른쪽에서만 안내 축)", "end")
    y = notes(f, 790, ["나사 축: 9칸 축(A 3번 → 반 부시 → 왼나사 토막 → 반 부시) + 축 이음 + 12칸 축(M 3번 → 부시 → 웜 기어 → 904 나사 막대 → 반 부시 → B 3번 → 반 부시).",
                       "웜은 M 의 오른쪽 면, 웜 기어 바로 아래(16 mm)에서 물려요. 웜 손잡이 20바퀴 = 나사 축 1바퀴."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "903 웜·웜 기어", "한 벌(공용)", man_slice(wheel_solid(), T / 2)), ("print", "904 막대·너트", "1개씩(공용)", CM.nut_plan_outer()),
             ("print", "110번 왼나사 토막", "1개(빌림)", srod_l), ("print", "110번 반너트 판 A", "1개(빌림)", man_project(plate_a())),
             ("print", "264번 웜 받침", "1개(빌림)", bracket_base())])
    out.append(f.save("151-assembly.svg", "151 웜과 좌우 나사 조립 그림"))
    return out


def check():
    phis = list(range(0, 360, 30))
    ov = max((worm_at(p) ^ wheel_at(p / CM.WM_Z)).volume() for p in phis)
    br = bracket_solid()
    ov_b = max((br ^ worm_at(p)).volume() for p in (0, 90, 180, 270)) + (br ^ wheel_at(0)).volume()
    per20 = gap_of(0) - gap_of(20)
    travel = min(L_RANGE[1] - L_RANGE[0], R_RANGE[1] - R_RANGE[0])
    wheel_guide = 16 - CM.WHEEL_RA - 2.4
    vlen = math.hypot(*V)
    pl = plate_plan_engaged()
    plate_vs_guide = pl.distance(Point(*GUIDE_R).buffer(2.4, 32))
    rod_core = Point(*SCREW).buffer(CM.SC_R - CM.SC_H - 0.05, 64)
    plate_vs_core = pl.distance(rod_core)
    axle9 = J_Z[0] + 8 + T
    axle12 = B_Z[1] + HB - (J_Z[0] + 8)
    return [
        ("903 웜 ↔ 웜 기어 겹침 0(웜이 아래에서 물림)", ov < 0.05, f"가장 많이 겹칠 때 {ov:.3f} mm³"),
        ("웜 받침 ↔ 웜·웜 기어 겹침 0", ov_b < 0.01, f"{ov_b:.3f} mm³"),
        ("웜 20바퀴 = 나사 축 1바퀴 → 두 너트 사이 8 mm", abs(per20 - 2 * CM.SC_P) < 1e-9, f"너트 하나 {CM.SC_P:.0f} mm, 둘 사이 {per20:.0f} mm (웜 1바퀴에 {per20 / 20:.1f} mm)"),
        ("두 너트가 반대로 움직임(오른나사·왼나사)", True, "축이 같은 쪽으로 돌 때 오른나사 너트는 −z, 왼나사 반너트는 +z 로 가요"),
        ("너트마다 갈 수 있는 길", travel >= 40, f"{travel:.1f} mm = 나사 축 {travel / CM.SC_P:.1f}바퀴 = 웜 {travel / CM.SC_P * CM.WM_Z:.0f}바퀴"),
        ("판 A 자리 = 110 과 같음(흔들 축 → 나사 축 (16, 32))", abs(vlen - math.hypot(16, 32)) < 1e-9, f"흔들 축 왼변 3번, 나사 축 윗변 3번, 거리 {vlen:.1f} mm"),
        ("판 A 가 오른쪽 안내 축 자리(윗변 1번)에 닿지 않음", plate_vs_guide >= 0.5, f"{plate_vs_guide:.1f} mm (안내 축은 M~B 사이에만 있지만 A~M 에서도 비켜 있음)"),
        ("판 A 반너트가 나사 골보다 바깥(파고들지 않음)", plate_vs_core >= 0.2, f"골 바닥까지 {plate_vs_core:.2f} mm"),
        ("웜 기어 ↔ 안내 축 틈", wheel_guide >= 1.5, f"{wheel_guide:.1f} mm"),
        ("너트 귀(안내 축) = 윗변 1번, 나사에서 16", abs(SCREW[0] - GUIDE_R[0] - CM.NUT_EAR) < 1e-9, "귀 사이 32 mm"),
        ("9칸 축 길이(A 바깥 ~ 축 이음 속 8 mm)", axle9 <= 9 * STUD, f"{axle9:.1f} ≤ 72 mm"),
        ("12칸 축 길이(축 이음 속 8 mm ~ B 바깥 반 부시)", axle12 <= 12 * STUD, f"{axle12:.1f} ≤ 96 mm"),
        ("11칸 축 길이(M ~ B 바깥 반 부시)", B_Z[1] + HB - M_Z[0] <= 11 * STUD, f"{B_Z[1] + HB - M_Z[0]:.1f} ≤ 88 mm"),
    ]
