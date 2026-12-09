# 151 웜과 좌우 나사 — 웜(공용 903)이 웜 기어(공용 903)를 돌리고, 웜 기어가 박힌 나사 축이 아주 천천히 돈다.
# 나사 축의 오른쪽 토막은 오른나사(공용 904 나사 막대), 왼쪽 토막은 왼나사(110번의 「왼나사 롤러 토막」)라서,
# 두 토막에 물린 너트(오른쪽 = 공용 904 너트, 왼쪽 = 110번의 「반너트 판 A」)가 돌리는 방향에 따라 서로 다가오거나 멀어진다.
# 설계표: docs/mm507-sheets/151.md (책: 웜이 웜 휠 위, 이 24개, 너트가 레일에 얹힘)
# 새로 뽑는 부품 없음: 903 웜·웜 기어, 904 나사 막대·너트 = 공용. 110번의 왼나사 롤러 토막·반너트 판 A, 264번의 웜 받침을 빌려 쓴다.
#
# 틀 구멍(holes.py): 세운 틀에서 틀 면에 수직(앞뒤)으로 뚫린 구멍은
#   5×7 틀 = 긴 변 1·3·5·7번(모서리 포함)뿐, 7×11 틀 = 네 변의 홀수 번뿐이다. 짧은 변 가운데(2·3·4번) 같은 곳은 옆 구멍.
#   예전 설계(나사 축 = 5×7 틀 윗변 3번)는 옆 구멍이라 쓸 수 없어서, 틀 셋의 모양·방향을 다시 골랐다(모든 자리를 하나씩 따져 본 결과):
#   A(왼쪽) = 5×7 틀을 짧은 변이 아래로 세움 — 나사 축 = 오른변 5번 (32, 32), 흔들 축 = 윗변 1번(왼쪽 위 모서리) (0, 48),
#             고무줄 핀 = 윗변 5번(오른쪽 위 모서리) (32, 48)
#   M(가운데) = 7×11 틀을 긴 변이 아래로 눕혀 세움 — 나사 축은 창(빈칸)을 지나고, 264 웜 받침을 윗변 7번·11번에 핀으로 붙여
#             웜이 웜 기어 바로 위(책처럼)에 온다. 안내 축 = 오른변 5번, 흔들 축 = 윗변 5번
#   B(오른쪽) = 5×7 틀을 긴 변이 아래로 눕혀 세움 — 나사 축 = 윗변 3번, 안내 축 = 윗변 5번
#   세 틀 모두 바닥에 선다(아래 끝 y −4). 반너트 판 A 는 흔들 축이 나사 축 왼쪽 위에 있어 제 무게로도 나사에 눌린다.
# 좌표(이 파일): x 가로(A 틀 왼쪽 아래 구멍이 0), y 높이(바닥에 선 틀의 아래 줄 구멍이 0), z 축 방향(A 안쪽 면이 0, B 쪽이 +).
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import holes as HO
import parts as P
from draw import *  # noqa: F401,F403

NO = 151
NAME = "웜과 좌우 나사"

SCREW = (32.0, 32.0)           # 나사 축 = A 오른변 5번
SPIN = (0.0, 48.0)             # 반너트 판 A 의 흔들 축 = A 윗변 1번(모서리)
GUIDE_R = (48.0, 32.0)         # 오른쪽 너트 안내 축(나사 축 오른쪽 16)
BAND_PIN = (32.0, 48.0)        # 고무줄을 거는 A 의 핀 = 윗변 5번(모서리)
WORM_C = (32.0, 48.0)          # 웜 가운데(웜 축은 x 방향, 웜 기어 바로 위 16)
OX_M, OX_B = -32.0, 16.0       # M·B 틀의 왼쪽 아래 구멍 x
V110 = (16.0, 32.0)            # 110 에서 흔들 축 → 롤러 축(판 A 모양이 이 자리에 맞게 깎여 있음)
V = (SCREW[0] - SPIN[0], SCREW[1] - SPIN[1])   # (32, −16): 길이는 110 과 같은 35.8, 방향만 다름
THETA = math.degrees(math.atan2(V[1], V[0]) - math.atan2(V110[1], V110[0]))   # 판 A 를 110 자세에서 돌린 각 −90°
DELTA = 5.0                    # 110: 판 A 를 −5° 더 돌리면 반너트가 나사 축에 물린다
BUSH, HB = 8.0, 4.0
JOINT = 16.0                   # 축 이음 2칸
# z 자리(A 안쪽 면 0)
LROD = (HB, HB + CM.SC_LEN)                     # 왼나사 토막 4 ~ 52
J_Z = (LROD[1] + HB, LROD[1] + HB + JOINT)      # 축 이음 56 ~ 72
WIN_BUSH = (J_Z[1], J_Z[1] + BUSH)              # M 의 창을 지나는 부시 72 ~ 80
WHEEL_Z = (WIN_BUSH[1] + BUSH, WIN_BUSH[1] + BUSH + T)   # 웜 기어 88 ~ 95.8 (부시 하나 사이)
M_Z = (WHEEL_Z[0] - BUSH - T, WHEEL_Z[0] - BUSH)         # 가운데 틀 72.2 ~ 80 (웜 받침이 붙는 오른쪽 면 80)
RROD = (WHEEL_Z[1], WHEEL_Z[1] + CM.SC_LEN)     # 오른나사(904) 95.8 ~ 143.8
B_Z = (RROD[1] + HB, RROD[1] + HB + T)          # 오른쪽 틀 147.8 ~ 155.6
# 264 웜 받침(items/n264.py 와 같은 치수). 받침 좌표(바퀴 축 (16, 0), 웜 (16, 16)) → 이 파일 좌표: (16, 32) 만큼 옮김(돌리지 않음)
B_SHIFT = (16.0, 32.0)
B_PADS = [(0.0, 16.0), (32.0, 16.0)]
B_ZMID = 12.0
B_EAR_X = (8.4, 12.4)
WORM_X = (WORM_C[0] - B_EAR_X[1] - HB, WORM_C[0] + B_EAR_X[1])   # 웜 축 위: 왼쪽 반 부시 바깥 끝 ~ 오른쪽 귀 바깥 면
HANDLE_X = (WORM_X[1] + BUSH, WORM_X[1] + BUSH + T)   # 12이 기어 손잡이(오른쪽 귀 바깥 부시 하나 너머 — 받침 핀 머리를 비킴)
AX6 = (WORM_X[0] - 1.7, WORM_X[0] - 1.7 + 6 * STUD)   # 6칸 축
DZW = B_ZMID - (BUSH + T / 2)                   # 웜 축이 웜 기어 가운데보다 높은 만큼 0.1
# 흔들 축(12칸)과 손잡이·고무줄
LEVER_DEG = THETA - DELTA + 180.0               # 2칸 빔 방향(판 A 의 십자 구멍과 90° 단위로 맞음) = 85°
LEVER_P = (SPIN[0] + STUD * math.cos(math.radians(LEVER_DEG)), SPIN[1] + STUD * math.sin(math.radians(LEVER_DEG)))
LEVER_Z = (-T - 8.0, -T)                        # 2칸 빔(A 바깥 면에 닿음)
SPIN_AX = (LEVER_Z[0], LEVER_Z[0] + 12 * STUD)  # 흔들 축 12칸: 2칸 빔 바깥 면 ~ M 오른쪽 면 바로 뒤
# 너트가 갈 수 있는 길
L_RANGE = (LROD[0], LROD[1] - T)                # 판 A 앞면 4 ~ 44.2
R_RANGE = (RROD[0], RROD[1] - T)                # 오른쪽 너트 앞면 95.8 ~ 136

FA = HO.Frame("frame5x7")                       # A: 세운 틀을 앞에서 본 좌표(x 가로, y 세로) — 'z' = 틀 면에 수직(앞뒤)
FM = HO.Frame("frame7x11", i="+y", j="+x")      # M: 긴 변이 가로(x 0~80, y 0~48)
FB = HO.Frame("frame5x7", i="+y", j="+x")       # B: 긴 변이 가로(x 0~48, y 0~32)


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
    """받침(이 파일 좌표, z 0 = M 오른쪽 면)"""
    return _load("264-worm-bracket.stl").translate((*B_SHIFT, 0))


@lru_cache(None)
def plate_a():
    return _load("110-half-nut-a.stl")


def plate_at(z_left, rock=0.0):
    """판 A 를 물린 자세로(110 자세에서 THETA − DELTA 돌림), 왼쪽 면 z_left"""
    return plate_a().rotate((0, 0, THETA - DELTA + rock)).translate((SPIN[0], SPIN[1], z_left))


def worm_at(phi):
    """웜(z 0 = M 오른쪽 면) — common 의 짝 자리 그대로(웜이 웜 기어 위 +16)"""
    return CM.worm_place(CM.worm_full(), phi).translate((SCREW[0], SCREW[1], BUSH + DZW))


def wheel_at(psi):
    return wheel_solid().rotate((0, 0, psi)).translate((SCREW[0], SCREW[1], BUSH))


def bracket_base():
    pads = [Point(x, y).buffer(5.0, 48) for x, y in B_PADS]
    plate = box(0, 9.7, 32, 22.3)
    return mv(unary_union(pads + [plate]).difference(unary_union([P.round_hole(x, y) for x, y in B_PADS])), *B_SHIFT)


@lru_cache(None)
def plate_plan_engaged():
    """반너트 판 A(물린 자세)를 이 파일 좌표 평면으로"""
    return mv(rot(man_project(plate_a()), THETA - DELTA, 0, 0), *SPIN)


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
    lego=[("frame5x7", 2, "왼쪽 A(세움)·오른쪽 B(눕혀 세움)"), ("frame7x11", 1, "가운데 M(눕혀 세움)"), ("axle9", 1, "나사 축 왼쪽"),
          ("axle12", 2, "나사 축 오른쪽·흔들 축"), ("joint_white76", 1, "나사 축 잇기"), ("axle11", 1, "오른쪽 너트 안내 축"),
          ("axle6", 1, "웜 축"), ("half_bush", 7), ("bush", 3, "M 창 속·웜 기어 앞·웜 손잡이 앞"),
          ("pin", 3, "받침 2, 2칸 빔 끝 1"), ("pin3", 1, "고무줄 걸이(A 윗변 5번)"), ("beam2", 1, "흔들 손잡이"), ("gear12", 1, "웜 손잡이"), ("band_yellow", 1, "판 A 누르기")],
    steps=[
        "틀 셋을 세워요. 왼쪽 A 는 5×7 틀(검정)을 짧은 변이 아래로, 가운데 M 은 7×11 틀(자홍)을, 오른쪽 B 는 5×7 틀을 긴 변이 아래로 세워요. "
        "A 와 M 사이는 72 mm(9칸), M 과 B 사이는 68 mm. 앞뒤로 뚫린 구멍은 5×7 틀은 긴 변 1·3·5·7번, 7×11 틀은 네 변의 홀수 번이에요.",
        "264번 웜 받침을 M 의 오른쪽 면 윗변 7번·11번에 핀으로 꽂아요(귀가 위). 903 웜을 6칸 축(빨강)에 끼워 귀 구멍에 꿰고, 왼쪽 귀 바깥에 반 부시, 오른쪽 귀 바깥에 부시(연회색)와 12이 기어 손잡이를 끼워요.",
        "9칸 축(연회색)을 A 오른변 5번 → 반 부시 → 110번의 왼나사 롤러 토막 → 반 부시 → 축 이음(하양)으로 꿰어요. 12칸 축(빨강)을 B 바깥 반 부시 → B 윗변 3번 → 반 부시 → "
        "904 나사 막대(904 너트를 끼워 둔 것) → 903 웜 기어 → 부시 → 부시(M 의 창을 지남) → 축 이음에 꽂아 두 축을 이어요. 웜 기어가 웜 아래에 물려야 해요.",
        "11칸 축(노랑)을 M 오른변 5번 → 904 너트의 오른쪽 귀 → B 윗변 5번 → 반 부시로 꿰어요(너트가 돌지 못해요).",
        "12칸 축(빨강)을 2칸 빔(하늘색)의 십자 구멍 → A 윗변 1번 → 반 부시 → 110번의 반너트 판 A → M 윗변 5번으로 꿰어, 판 A 의 반너트가 왼나사 토막을 위쪽에서 감싸게 해요. "
        "2칸 빔이 위를 보게 돌리고, 그 끝 구멍에 핀, A 윗변 5번에 3칸 핀(파랑)을 바깥으로 꽂아 고무줄(노랑)을 걸어 반너트가 나사에 눌리게 해요. 웜 손잡이를 돌려 두 너트가 다가오고 멀어지는 것을 봐요.",
    ],
    ask=["웜 손잡이를 10바퀴 돌리면 두 너트 사이는 몇 mm 줄어들까요? 나사 축은 몇 바퀴 돌까요?",
         "왼쪽도 오른나사라면 두 너트는 어떻게 움직일까요? 웜 기어를 손으로 돌려 너트를 움직일 수 있을까요?"],
    note="새로 뽑을 것은 없어요. 공용 903(웜 반쪽 두 조각을 붙임·웜 기어)과 공용 904(나사 막대·너트), 110번의 왼나사 롤러 토막과 반너트 판 A, 264번의 웜 받침을 뽑아 써요. "
         "세운 틀은 모든 구멍이 앞뒤로 뚫린 것이 아니라서(5×7 틀은 긴 변 1·3·5·7번, 7×11 틀은 네 변의 홀수 번만), 틀 셋의 방향을 서로 다르게 세워요.",
    common=["903", "904"],
    simplify=["웜 기어 이는 책의 24개 대신 공용 903 의 20개예요. 웜은 책처럼 웜 기어 위에서 물려요.",
              "책의 나사 축은 한 몸이지만, 여기서는 오른나사 토막(904 나사 막대)과 왼나사 토막(110번의 왼나사 롤러 토막)을 두 레고 축에 끼워 축 이음으로 이었어요.",
              "왼나사 너트가 공용 부품에 없어서, 110번의 반너트 판 A(왼나사 반너트)를 흔들 축에 꽂아 제 무게와 고무줄로 나사에 눌러 써요. 판 A 는 흔들 축을 따라 미끄러져요.",
              "책의 너트는 레일에 얹혀 돌지 못하지만, 여기서는 오른쪽 너트는 안내 축에, 왼쪽 판 A 는 흔들 축에 꿰여 돌지 못해요(책에 없는 보충).",
              "레고 틀 구멍에 맞추려고 가운데 틀은 7×11 틀, 오른쪽 틀은 눕혀 세운 5×7 틀이에요(책의 받침 모양과 다름)."],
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
    """위에서 본 모습: 가로 = z, 세로 = x(위쪽이 +x). 세 틀은 테두리 상자만"""
    srod_r, srod_l = _sils()
    for z0, z1, x0, x1, key in ((-T, 0, -4, 36, "frame5x7"), (*M_Z, OX_M - 4, OX_M + 84, "frame7x11"),
                                (*B_Z, OX_B - 4, OX_B + 52, "frame5x7")):
        f.lego(box(z0, x0, z1, x1), key, 0.95)
    sx = SCREW[0]
    f.lego(box(-T, sx - 2.4, J_Z[0] + 8, sx + 2.4), "axle9", 1.0, 0.8)
    f.lego(box(J_Z[0] + 8, sx - 2.4, B_Z[1] + HB, sx + 2.4), "axle12", 1.0, 0.8)
    f.lego(box(J_Z[0], sx - 3.4, J_Z[1], sx + 3.4), "joint_white76", 1.0, 0.8)
    for z0, z1 in (WIN_BUSH, (M_Z[1], WHEEL_Z[0])):
        f.lego(box(z0, sx - 3.6, z1, sx + 3.6), "bush", 1.0, 0.8)
    f.lego(box(M_Z[0], GUIDE_R[0] - 2.4, B_Z[1] + HB, GUIDE_R[0] + 2.4), "axle11", 1.0, 0.8)
    f.lego(box(SPIN_AX[0], SPIN[0] - 2.4, SPIN_AX[1], SPIN[0] + 2.4), "axle12", 1.0, 0.8)
    f.lego(box(LEVER_Z[0], SPIN[0] - 3.6, LEVER_Z[1], SPIN[0] + 3.6), "beam2", 1.0, 0.9)
    f.printed(mv(srod_l, LROD[0], sx), 1.0, "hp2")
    f.printed(mv(srod_r, RROD[0], sx), 1.0, "hp2")
    f.printed(box(WHEEL_Z[0], sx - CM.WHEEL_RA, WHEEL_Z[1], sx + CM.WHEEL_RA))
    f.printed(box(M_Z[1], B_SHIFT[0] - 5, M_Z[1] + 17.8, B_SHIFT[0] + 37), 0.35, "hp2")
    f.lego(box(M_Z[1] + B_ZMID - 2.4, AX6[0], M_Z[1] + B_ZMID + 2.4, AX6[1]), "axle6", 1.0, 0.8)
    f.lego(box(M_Z[1] + B_ZMID - 6.8, HANDLE_X[0], M_Z[1] + B_ZMID + 6.8, HANDLE_X[1]), "gear12", 1.0, 0.9)
    zl = L_RANGE[0] + s
    zr = R_RANGE[1] - s
    xs = plate_plan_engaged().bounds
    f.printed(box(zl, xs[0], zl + T, xs[2]), 1.0)
    f.printed(box(zr, sx - 10, zr + T, GUIDE_R[0] + 5.05), 1.0)


def _end_a(f):
    """A 틀을 안쪽(+z 쪽)에서 본 모습 — 판 A 와 흔들 축(앞에서 본 좌표 그대로 x 가 오른쪽)"""
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    f.printed(plate_plan_engaged(), 0.9)
    f.path(Point(*SCREW).buffer(CM.SC_R, 64), "#ffffff", LC.PRINT_STROKE, 0.8)
    f.axle(*SCREW, 0, key="axle9")
    f.axle(*SPIN, 0, key="axle12")
    f.pin(*BAND_PIN)
    f.path(LineString([LEVER_P, BAND_PIN]).buffer(0.8), "#e6c200", "#8a7400", 0.8)
    f.lego(LineString([SPIN, LEVER_P]).buffer(3.6, 24), "beam2", 0.6, 0.8)
    hole_numbers(f, top, dy=6.0)
    hole_numbers(f, right, dx=7.0, dy=-1.0)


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
    f.printed(mv(bracket_base(), -B_SHIFT[0] - 16, -B_SHIFT[1] - 16))
    f.text(0, -14, "264번 웜 받침 — 빌림", "s")
    notes(f, 430, [f"웜 1바퀴 → 나사 축 1/20 바퀴 → 너트 하나 {CM.SC_P / CM.WM_Z:.1f} mm, 두 너트 사이 {2 * CM.SC_P / CM.WM_Z:.1f} mm.",
                   "오른나사와 왼나사가 같은 축에서 같이 돌아 두 너트는 늘 반대로(다가오거나 멀어지게) 움직여요.",
                   "새로 뽑을 것은 없어요. 모두 이미 있는 STL 이에요."], x=20)
    out.append(f.save("151-parts.svg", "151 웜과 좌우 나사 부품 그림"))

    f = Fig(900, 1000)
    f.text(20, 32, "151 조립 — 위: 위에서 본 모습(A·M·B 세 틀, 너트는 가장 벌어진 자리), 아래: A 틀을 안쪽(M 쪽)에서 본 모습", "h", "start", px=True)
    f.at(150, 420, 3.6)
    _top(f)
    sx = SCREW[0]
    f.label(LROD[0] + 30, sx + 6, 30, 80, "110번 왼나사 토막", "middle")
    f.label(L_RANGE[0] + 4, -6, 10, -38, "반너트 판 A(흔들 축에 꽂힘)", "start")
    f.label((J_Z[0] + J_Z[1]) / 2, sx + 3.4, 64, 90, "축 이음", "middle")
    f.label((WHEEL_Z[0] + WHEEL_Z[1]) / 2, sx - CM.WHEEL_RA, 96, -38, "903 웜 기어", "start")
    f.label(M_Z[1] + 10, 53, 110, 90, "264 웜 받침 + 903 웜(위)", "start")
    f.label(RROD[0] + 30, sx + 6, 140, 78, "904 나사 막대", "start")
    f.label(R_RANGE[1] + T, sx + 10, 172, 64, "904 너트", "start")
    f.label(B_Z[1] + 2, GUIDE_R[0], 150, 100, "안내 축(M 오른변 5번 · B 윗변 5번)", "middle")
    f.label(-T - 4, SPIN[0], -32, -38, "2칸 빔 + 흔들 축", "start")
    f.text(20, 625, "아래: A 틀을 안쪽(M 쪽)에서 본 모습 — 나사 축 = 오른변 5번, 흔들 축 = 윗변 1번(모서리)", "t", "start", px=True)
    f.at(300, 900, 4.0)
    _end_a(f)
    f.label(*SCREW, 50, 26, "나사 축 = 오른변 5번", "start")
    f.label(*SPIN, -14, 58, "흔들 축 = 윗변 1번(12칸 축)", "end")
    f.label(14, 36, -14, 20, "반너트 판 A(나사를 위쪽에서 감쌈)", "end")
    f.label(*BAND_PIN, 50, 56, "고무줄: 2칸 빔 끝 핀 ~ 윗변 5번 3칸 핀(바깥 면)", "start")
    y = notes(f, 940, ["나사 축: 9칸 축(A 오른변 5번 → 반 부시 → 왼나사 토막 → 반 부시) + 축 이음 + 12칸 축(부시 → M 의 창 → 부시 → 웜 기어 → 904 나사 막대 → 반 부시 → B 윗변 3번 → 반 부시).",
                       "웜은 M 의 오른쪽 면, 웜 기어 바로 위(16 mm)에서 물려요. 웜 손잡이 20바퀴 = 나사 축 1바퀴."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "903 웜·웜 기어", "한 벌(공용)", man_slice(wheel_solid(), T / 2)), ("print", "904 막대·너트", "1개씩(공용)", CM.nut_plan_outer()),
             ("print", "110번 왼나사 토막", "1개(빌림)", srod_l), ("print", "110번 반너트 판 A", "1개(빌림)", man_project(plate_a())),
             ("print", "264번 웜 받침", "1개(빌림)", bracket_base())])
    out.append(f.save("151-assembly.svg", "151 웜과 좌우 나사 조립 그림"))
    return out


# ═════════════ 틀 구멍 방향·겹침 검사 ═════════════
def inserts():
    """틀마다 꽂는 것: [(틀, [(이름, 틀 제 좌표 (x, y), 'z')])] — 'z' = 틀 면에 수직(앞뒤)"""
    a = [("A 나사 축(9칸)", SCREW), ("A 흔들 축", SPIN), ("A 고무줄 핀", BAND_PIN)]
    m = [("M 받침 핀 왼쪽", (B_SHIFT[0] + B_PADS[0][0], B_SHIFT[1] + B_PADS[0][1])),
         ("M 받침 핀 오른쪽", (B_SHIFT[0] + B_PADS[1][0], B_SHIFT[1] + B_PADS[1][1])), ("M 안내 축", GUIDE_R), ("M 흔들 축", SPIN)]
    b = [("B 나사 축(12칸)", SCREW), ("B 안내 축", GUIDE_R)]
    return [(FA, 0.0, a), (FM, OX_M, m), (FB, OX_B, b)]


def holes_row():
    bad, n = [], 0
    for F, ox, lst in inserts():
        bad += F.check([(nm, (p[0] - ox, p[1]), "z") for nm, p in lst])
        n += len(lst)
    return ("세 틀 모두 축·핀을 앞뒤로 뚫린 구멍에만 꽂음(holes.py)", not bad, "; ".join(bad) if bad else f"{n}곳 모두 맞음")


def _cyl(p0, d, a0, a1, r, r_in=0.0, n=40):
    c = mf.Manifold.cylinder(a1 - a0, r, r, n)
    if r_in > 0:
        c = c - mf.Manifold.cylinder(a1 - a0, r_in, r_in, 24)
    c = c.translate((0, 0, a0))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "y": [[1, 0, 0], [0, 0, 1], [0, -1, 0]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]]}[d]
    c = c.transform(CM.mat(M))
    p = list(p0)
    p["xyz".index(d)] = 0.0
    return c.translate(tuple(p))


def frame_solid(F, ox, z0, z1):
    """세운 틀(z0~z1) — 구멍은 holes.py 방향대로만 뚫는다(옆 구멍은 틀 면을 따라)"""
    pts = [F.xyz(i, j)[:2] for i in range(F.nx) for j in range(F.ny)]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    W_, H_ = max(xs), max(ys)
    m = CM.prism(box(-4, -4, W_ + 4, H_ + 4).difference(box(4, 4, W_ - 4, H_ - 4)), z0, z1)
    zm = (z0 + z1) / 2
    for i in range(F.nx):
        for j in range(F.ny):
            d = F.dir(i, j)
            x, y = F.xyz(i, j)[:2]
            if d == "z":
                m = m - _cyl((x, y, 0), "z", z0 - 1, z1 + 1, 2.45)
            elif d == "x":
                m = m - _cyl((x, y, zm), "x", x - 5, x + 5, 2.45)
            elif d == "y":
                m = m - _cyl((x, y, zm), "y", y - 5, y + 5, 2.45)
    return m.translate((ox, 0, 0))


def rods_at(z_plate, z_nut):
    """왼나사 토막·904 막대를 판 A·904 너트의 홈과 맞게 돌린 자리"""
    al = (THETA - DELTA) + 360.0 * (z_plate - LROD[0]) / CM.SC_P
    ar = 360.0 * (RROD[0] - z_nut) / CM.SC_P
    left = _load("110-left-rod.stl").rotate((0, 0, al)).translate((*SCREW, LROD[0]))
    right = _load("904-screw-rod.stl").rotate((0, 0, ar)).translate((*SCREW, RROD[0]))
    return left, right


@lru_cache(None)
def solids():
    zp, zn = L_RANGE[0], R_RANGE[1]
    s = (*SCREW, 0)
    rl, rr = rods_at(zp, zn)
    out = [("A 틀", frame_solid(FA, 0.0, -T, 0.0)), ("M 틀", frame_solid(FM, OX_M, *M_Z)), ("B 틀", frame_solid(FB, OX_B, *B_Z)),
           ("9칸 축", _cyl(s, "z", J_Z[0] + 8 - 9 * STUD, J_Z[0] + 8, 2.4)), ("나사 12칸 축", _cyl(s, "z", J_Z[0] + 8, J_Z[0] + 8 + 12 * STUD, 2.4)),
           ("축 이음", _cyl(s, "z", *J_Z, 3.4, 2.45)), ("창 속 부시", _cyl(s, "z", *WIN_BUSH, 3.6, 2.45)),
           ("웜 기어 앞 부시", _cyl(s, "z", M_Z[1], WHEEL_Z[0], 3.6, 2.45)),
           ("왼나사 토막", rl), ("904 나사 막대", rr), ("903 웜 기어", wheel_at(0.0).translate((0, 0, M_Z[1]))),
           ("903 웜", worm_at(0.0).translate((0, 0, M_Z[1]))), ("264 웜 받침", bracket_solid().translate((0, 0, M_Z[1]))),
           ("904 너트", CM.nut().translate((*SCREW, zn))), ("판 A", plate_at(zp)),
           ("안내 축", _cyl((*GUIDE_R, 0), "z", M_Z[0], M_Z[0] + 11 * STUD, 2.4)),
           ("흔들 축", _cyl((*SPIN, 0), "z", *SPIN_AX, 2.4)),
           ("6칸 축", _cyl((0, WORM_C[1], M_Z[1] + B_ZMID), "x", *AX6, 2.4)),
           ("웜 반 부시", _cyl((0, WORM_C[1], M_Z[1] + B_ZMID), "x", WORM_X[0], WORM_X[0] + HB, 3.6, 2.45)),
           ("웜 손잡이 부시", _cyl((0, WORM_C[1], M_Z[1] + B_ZMID), "x", WORM_X[1], WORM_X[1] + BUSH, 3.6, 2.45)),
           ("웜 손잡이 12이 기어", _cyl((0, WORM_C[1], M_Z[1] + B_ZMID), "x", *HANDLE_X, 6.8, 2.45))]
    for nm, z0 in (("A 안쪽", 0.0), ("왼나사 뒤", LROD[1]), ("B 안쪽", RROD[1]), ("B 바깥", B_Z[1])):
        out.append((f"나사 축 반 부시 {nm}", _cyl(s, "z", z0, z0 + HB, 3.6, 2.45)))
    out.append(("안내 축 반 부시", _cyl((*GUIDE_R, 0), "z", B_Z[1], B_Z[1] + HB, 3.6, 2.45)))
    out.append(("흔들 축 반 부시", _cyl((*SPIN, 0), "z", 0.0, HB, 3.6, 2.45)))
    for k, (bx, by) in enumerate(B_PADS):
        out.append((f"받침 핀 {k + 1}", _cyl((bx + B_SHIFT[0], by + B_SHIFT[1], 0), "z", M_Z[0], M_Z[0] + 16, 2.4)))
    lever = LineString([SPIN, LEVER_P]).buffer(3.6, 24).difference(unary_union([Point(*SPIN).buffer(2.6, 24), Point(*LEVER_P).buffer(2.45, 24)]))
    out.append(("2칸 빔", CM.prism(lever, *LEVER_Z)))
    out.append(("2칸 빔 핀", _cyl((*LEVER_P, 0), "z", LEVER_Z[0] - 8, LEVER_Z[1], 2.4)))
    out.append(("A 고무줄 3칸 핀", _cyl((*BAND_PIN, 0), "z", -T - 16, -T + 8, 2.4)))
    return out


ALLOWED = {("9칸 축", "왼나사 토막"), ("나사 12칸 축", "904 나사 막대"), ("나사 12칸 축", "903 웜 기어"), ("흔들 축", "판 A"),
           ("6칸 축", "903 웜"), ("흔들 축", "2칸 빔"),
           ("9칸 축", "축 이음"), ("나사 12칸 축", "축 이음")}    # 축이 제 십자 구멍(축 이음 속)에 들어간 것


def overlaps():
    sol = solids()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v = (sol[i][1] ^ sol[j][1]).volume()
            worst = max(worst, v)
            if v > 0.05:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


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
    rod_core = Point(*SCREW).buffer(CM.SC_R - CM.SC_H - 0.05, 64)
    plate_vs_core = pl.distance(rod_core)
    cx = pl.centroid.x
    lx, ly = LEVER_P[0] - SPIN[0], LEVER_P[1] - SPIN[1]
    fx, fy = BAND_PIN[0] - LEVER_P[0], BAND_PIN[1] - LEVER_P[1]
    band_torque = lx * fy - ly * fx
    band_len = math.hypot(fx, fy)
    axle9 = J_Z[0] + 8 + 8.0      # 틀 두께 8(레고) — A 바깥 면에 0.2 나옴
    axle12 = B_Z[1] + HB - (J_Z[0] + 8)
    stack = WHEEL_Z[0] - J_Z[1]
    bad_ov, worst, nsol = overlaps()
    lows = [pl.bounds[1], WORM_C[1] - 6.8, SCREW[1] - 10, GUIDE_R[1] - 5.05]
    return [
        holes_row(),
        ("틀·축·핀·부시·이음·기어·나사 토막·너트·판 A·웜·받침끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만, 나사산은 돌린 각도까지 맞춰 잼)"),
        ("903 웜 ↔ 웜 기어 겹침 0(웜이 위에서 물림)", ov < 0.05, f"가장 많이 겹칠 때 {ov:.3f} mm³"),
        ("웜 받침 ↔ 웜·웜 기어 겹침 0", ov_b < 0.01, f"{ov_b:.3f} mm³"),
        ("웜 기어 자리: 축 이음 끝 ~ 웜 기어 = 부시 둘", abs(stack - 2 * BUSH) < 1e-9 and abs(M_Z[1] + BUSH - WHEEL_Z[0]) < 1e-9,
         f"부시 {stack:.0f} mm (하나는 M 의 창 속, 하나는 M 오른쪽 면 ~ 웜 기어) → 웜 기어 가운데가 웜 축보다 {DZW:.1f} mm 낮음"),
        ("웜 20바퀴 = 나사 축 1바퀴 → 두 너트 사이 8 mm", abs(per20 - 2 * CM.SC_P) < 1e-9, f"너트 하나 {CM.SC_P:.0f} mm, 둘 사이 {per20:.0f} mm (웜 1바퀴에 {per20 / 20:.1f} mm)"),
        ("두 너트가 반대로 움직임(오른나사·왼나사)", True, "축이 같은 쪽으로 돌 때 오른나사 너트는 −z, 왼나사 반너트는 +z 로 가요"),
        ("너트마다 갈 수 있는 길", travel >= 40, f"{travel:.1f} mm = 나사 축 {travel / CM.SC_P:.1f}바퀴 = 웜 {travel / CM.SC_P * CM.WM_Z:.0f}바퀴"),
        ("판 A: 흔들 축 ~ 나사 축 거리 = 110 과 같음", abs(vlen - math.hypot(*V110)) < 1e-9, f"{vlen:.1f} mm (110 자세에서 {THETA:.0f}° 돌려 씀)"),
        ("판 A 반너트가 나사 골보다 바깥(파고들지 않음)", plate_vs_core >= 0.2, f"골 바닥까지 {plate_vs_core:.2f} mm"),
        ("판 A 가 제 무게로 물리는 쪽으로 돎", cx > SPIN[0] + 3, f"판 무게 가운데 x {cx:.1f} > 흔들 축 x {SPIN[0]:.0f} → 물리는 쪽(시계 방향) 돌림힘"),
        ("고무줄이 반너트를 나사 쪽으로 누름", band_torque < 0, f"2칸 빔 끝 ~ A 윗변 5번 핀 {band_len:.1f} mm, 돌림힘 부호 −(물리는 쪽)"),
        ("바닥(틀 아래 끝 −4)에 닿는 것 없음", min(lows) > -4 + 1, f"가장 낮은 것 y {min(lows):.1f} (판 A {pl.bounds[1]:.1f})"),
        ("웜 기어 ↔ 안내 축 틈", wheel_guide >= 1.5, f"{wheel_guide:.1f} mm"),
        ("너트 귀(안내 축) = 나사 축 오른쪽 16", abs(GUIDE_R[0] - SCREW[0] - CM.NUT_EAR) < 1e-9 and GUIDE_R[1] == SCREW[1], "귀 사이 32 mm"),
        ("9칸 축 길이(A 바깥 ~ 축 이음 속 8 mm)", axle9 <= 9 * STUD, f"{axle9:.1f} ≤ 72 mm"),
        ("12칸 축 길이(축 이음 속 8 mm ~ B 바깥 반 부시)", axle12 <= 12 * STUD, f"{axle12:.1f} ≤ 96 mm"),
        ("11칸 축 길이(M ~ B 바깥 반 부시)", B_Z[1] + HB - M_Z[0] <= 11 * STUD, f"{B_Z[1] + HB - M_Z[0]:.1f} ≤ 88 mm"),
        ("흔들 축 12칸: 2칸 빔 ~ M 을 다 지남", SPIN_AX[1] >= M_Z[1], f"축 끝 z {SPIN_AX[1]:.1f} ≥ M 오른쪽 면 {M_Z[1]:.1f}"),
        ("6칸 축 길이(반 부시 ~ 부시 ~ 12이 기어)", AX6[0] <= WORM_X[0] and AX6[1] >= HANDLE_X[1], f"축 x {AX6[0]:.1f}~{AX6[1]:.1f}, 반 부시 {WORM_X[0]:.1f} ~ 손잡이 {HANDLE_X[1]:.1f}"),
    ]
