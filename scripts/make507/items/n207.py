# 207 웜 두 개로 구동 — 축 하나에 웜 둘(왼쪽 = 오른나사 공용 903 웜, 오른쪽 = 거울로 뒤집은 왼나사 웜)을 끼우고, 웜마다 웜 기어를 하나씩 물린다.
# 축을 돌리면 두 웜 기어가 같은 빠르기(웜 20바퀴에 한 바퀴)로 서로 반대로 돈다(거울처럼). 나사 방향이 반대이기 때문이다.
# 설계표: docs/mm507-sheets/207.md (책: 195 의 변형, 웜 휠 28개 둘이 축 위에 나란히, 왼쪽 웜 오른나사·오른쪽 웜 왼나사, 두 휠이 반대로 돎)
# 새로 뽑는 부품: 왼나사 웜(903 웜 반쪽을 거울로 뒤집은 것) 한 벌, 왼나사 웜 기어(903 웜 기어를 거울로) 1개, 두 웜 받침(귀 넷) 1개.
#   오른나사 웜·웜 기어는 공용 903. (같은 나사 방향 둘로는 두 기어가 같은 쪽으로 돌아 책의 움직임이 안 나온다.)
# 틀: 5×7 틀을 긴 변이 가로로 가게 바닥에 눕히고 핀을 아래로 꽂아 발로 쓴다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~48, y 0~32, 틀 윗면 z = 0).
# 틀 구멍(Studio 자료 64179, holes.py): 긴 변(아랫변·윗변)은 1·3·5·7번만 위아래로 뚫렸고 2·4·6번은 앞뒤로 뚫린 옆 구멍이다.
#   그래서 (예전 설계의) 아랫변 2번·6번에는 웜 기어 축을 세로로 꽂을 수 없다.
#   → 왼쪽 웜 기어 축 = 아랫변 1번 (0,0), 오른쪽 = 아랫변 5번 (32,0) — 둘 다 위아래 구멍, 사이는 그대로 32 mm.
#     아랫변 1번 모서리는 축이 쓰므로 그쪽 발은 아랫변 3번 (16,0) 에 꽂는다. 웜 축 = y 16(x 방향, 높이 12).
#     받침 핀 = 윗변 3번·5번 (16,32)·(32,32) 그대로, 받침의 귀 줄(바닥 띠)만 왼쪽으로 8 mm 옮겨 틀 왼쪽 밖으로 8.4 mm 나온다.
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import holes as H
import parts as P
from draw import *  # noqa: F401,F403

NO = 207
NAME = "웜 두 개로 구동"

WR = (0.0, 0.0)                 # 오른나사 웜 기어(공용 903) 축 = 아랫변 1번(위아래 구멍)
WL = (32.0, 0.0)                # 왼나사 웜 기어(거울) 축 = 아랫변 5번(위아래 구멍)
WORM_Y, ZMID = 16.0, 12.0
PADS = [(16.0, 32.0), (32.0, 32.0)]
EAR_X = (8.4, 12.4)             # 귀(웜 가운데에서 x 로) — 264 와 같다
EAR_Y = (10.0, 22.0)
BASE_T = 3.5
EAR_TOP = ZMID + P.PIN_D / 2 * math.sqrt(2) + 2.2
BUSH, HB = 8.0, 4.0
WZ0 = BUSH                      # 웜 기어 아랫면(틀 위 부시 하나 위)
FEET = 8.0
FR_T = 8.0
FLOOR = -FR_T - FEET
MU = 0.3
FEET_AT = [(16.0, 0.0), (48.0, 0.0), (0.0, 32.0), (48.0, 32.0)]   # 발 핀(아랫변 1번은 축이 써서 아랫변 3번으로)
FRAME = H.Frame("frame5x7", at=(48.0, 0.0, -4.0), i="+y", j="-x")   # 긴 변이 x 로 가게 눕힘: 구멍 (x 48 − 8j, y 8i)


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


def wheel_left():
    """왼나사 웜 기어 = 903 웜 기어를 거울로(바닥 그대로, 십자 구멍 그대로)"""
    return wheel_solid().mirror((1, 0, 0))


def worm_left_halves():
    """왼나사 웜 반쪽 두 조각 = 903 웜 반쪽을 거울로(자른 면이 바닥 그대로)"""
    return CM.worm_halves().mirror((1, 0, 0))


def _teardrop(cy, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cy, cz).buffer(r, 48), Polygon([(cy - s, cz + s), (cy, cz + r * math.sqrt(2)), (cy + s, cz + s), (cy, cz)])])


def ear_profile():
    return box(EAR_Y[0], 0, EAR_Y[1], EAR_TOP).difference(_teardrop(WORM_Y, ZMID, P.PIN_D / 2))


def ear_spans():
    out = []
    for cx in (WR[0], WL[0]):
        out += [(cx - EAR_X[1], cx - EAR_X[0]), (cx + EAR_X[0], cx + EAR_X[1])]
    return out


def bracket_base():
    strip = box(ear_spans()[0][0], EAR_Y[0] - 0.3, ear_spans()[-1][1], EAR_Y[1] + 0.3)
    neck = box(PADS[0][0] - 4.0, EAR_Y[1], PADS[1][0] + 4.0, PADS[0][1])
    pads = [Point(x, y).buffer(5.0, 48) for x, y in PADS]
    return unary_union([strip, neck] + pads).difference(unary_union([P.round_hole(x, y) for x, y in PADS]))


def bracket():
    base = CM.prism(bracket_base(), 0, BASE_T)
    pr = CM.cross_section(ear_profile()).extrude(EAR_X[1] - EAR_X[0])
    M = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]
    for x0, _ in ear_spans():
        base = base + pr.transform(CM.mat(M, (x0, 0, 0)))
    return base


def worm_R_at(phi):
    return CM.worm_place(CM.worm_full(), phi).translate((WR[0], WR[1], ZMID - T / 2))


def worm_L_at(phi):
    return CM.worm_place(CM.worm_full(), phi).mirror((1, 0, 0)).translate((WL[0], WL[1], ZMID - T / 2))


def wheel_R_at(phi):
    return wheel_solid().rotate((0, 0, phi / CM.WM_Z)).translate((WR[0], WR[1], WZ0))


def wheel_L_at(phi):
    return wheel_solid().rotate((0, 0, phi / CM.WM_Z)).mirror((1, 0, 0)).translate((WL[0], WL[1], WZ0))


PARTS = [
    dict(file="207-worm-left-halves.stl", label="왼나사 웜 반쪽 두 조각(903 웜을 거울로)", count=1, make=worm_left_halves, probe=[]),
    dict(file="207-wheel-left.stl", label="왼나사 웜 기어(903 웜 기어를 거울로)", count=1, make=wheel_left, probe=[(0, 0)]),
    dict(file="207-worm-bracket.stl", label="두 웜 받침(귀 넷)", count=1, make=bracket, probe=PADS),
]

GUIDE = dict(
    principle="한 축에 웜 둘이 끼워져 함께 돌아요. 왼쪽 웜은 오른나사, 오른쪽 웜은 왼나사라서 축이 돌 때 두 웜의 나사산은 서로 반대쪽으로 흘러가요. "
              "그래서 왼쪽 웜 기어와 오른쪽 웜 기어는 같은 빠르기로(축 20바퀴에 한 바퀴) 서로 반대로, 거울처럼 돌아요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("pin", 6, "발 4, 받침 2"), ("axle5", 2, "웜 기어 축"), ("axle9", 1, "웜 축"),
          ("half_bush", 3), ("bush", 4), ("gear12", 1, "손잡이")],
    steps=[
        "5×7 틀(검정)을 긴 변이 가로로 가게 바닥에 눕혀요. 긴 변(아랫변·윗변) 구멍은 왼쪽부터 1~7번이고, 1·3·5·7번만 위아래로 뚫렸어요. 아랫변 3번·7번, 윗변 1번·7번에 핀(검정)을 아래에서 꽂아 발로 써요.",
        "두 웜 받침을 귀가 위로 오게 얹고, 핀 구멍 두 개를 윗변 3번·5번 구멍에 핀으로 꽂아요. 받침의 왼쪽 끝은 틀 밖으로 조금 나와요.",
        "5칸 축(연회색) 두 개를 아래에서 아랫변 1번·5번에 꽂고(틀 아래에 반 부시) 위로 부시 → 웜 기어 → 부시를 끼워요. 1번 = 공용 903 웜 기어, 5번 = 거울로 뒤집은 왼나사 웜 기어예요.",
        "9칸 축(연회색)을 왼쪽 끝 귀부터 꿰면서 반 부시 → 귀 → 903 웜(오른나사, 1번 기어 뒤) → 귀 → 귀 → 왼나사 웜(5번 기어 뒤) → 귀 → 12이 기어 손잡이 순으로 끼워요.",
        "두 웜 기어 맨 위 이에 펜으로 점을 찍고 손잡이를 돌려요. 왼쪽 점과 오른쪽 점이 같은 각만큼 서로 반대로 벌어져요.",
    ],
    ask=["두 웜이 모두 오른나사라면 두 웜 기어는 어느 쪽으로 돌까요?",
         "손잡이를 10바퀴 돌리면 두 웜 기어는 각각 몇 도 돌까요?"],
    note="왼나사 웜 반쪽 두 조각은 공용 903 웜처럼 자른 면을 바닥에 눕혀 뽑아 붙여요(한쪽 끝 홈이 맞게). 왼나사 웜 기어와 두 웜 받침은 바닥을 아래로 뽑아요(받침 귀 구멍은 물방울 모양이라 지지대가 필요 없어요). "
         "오른나사 웜 한 벌과 웜 기어 1개는 공용 903 이에요.",
    common=["903"],
    simplify=["책의 웜 휠은 이가 28개지만 여기서는 20개(공용 903 과 그 거울)예요.",
              "책은 웜 휠이 축 위에 세워져 있지만, 여기서는 틀 위에 눕혀 웜 축 옆(앞)에 나란히 놓았어요. 두 기어가 반대로 도는 것은 같아요.",
              "책의 축받이 셋 대신 귀 넷 달린 받침 하나가 웜 축을 받쳐요(웜마다 양옆에 귀).",
              "틀 아랫변에서 위아래로 뚫린 구멍(1·3·5·7번)에 두 웜 기어 축을 꽂느라 기계가 틀 가운데보다 왼쪽으로 치우쳤어요."],
)


# ═════════════ 그림 ═════════════
@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def ear_boxes():
    return [box(x0, EAR_Y[0], x1, EAR_Y[1]) for x0, x1 in ear_spans()]


def _side_hole_marks(f):
    """옆 구멍(위아래로 안 뚫림)은 틀 색으로 막고 뚫린 방향으로 짧은 선"""
    for i in range(7):
        for j in range(5):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d in ("x", "y"):
                f.lego(Point(x, y).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
                if d == "x":
                    f.line(x - 3.4, y, x + 3.4, y, "dim")
                else:
                    f.line(x, y - 3.4, x, y + 3.4, "dim")


def _top(f, phi=0.0):
    fr, bot, left, right, top = frame(7, 5, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    _side_hole_marks(f)
    f.printed(bracket_base(), 0.6, "hp2")
    for e in ear_boxes():
        f.printed(e)
    f.printed(mv(rot(wheel_plan(), phi / CM.WM_Z), *WR))
    f.printed(mv(affinity.scale(rot(wheel_plan(), phi / CM.WM_Z), -1, 1, origin=(0, 0)), *WL))
    f.printed(man_project(worm_R_at(phi)), 1.0, "hp2")
    f.printed(man_project(worm_L_at(phi)), 1.0, "hp2")
    xl = ear_spans()[0][0]
    xr = ear_spans()[-1][1]
    f.lego(box(xl - HB, WORM_Y - 3, xl, WORM_Y + 3), "half_bush", 1.0, 0.8)
    f.lego(box(xr, WORM_Y - 7.5, xr + T, WORM_Y + 7.5), "gear12", 1.0, 0.9)
    for x, y in PADS + FEET_AT:
        f.pin(x, y)
    f.axle(*WR, 0, key="axle5")
    f.axle(*WL, 0, key="axle5")
    hole_numbers(f, bot, dy=-7.5)
    hole_numbers(f, top, dy=7.0)
    for c, s in ((WR, -1), (WL, 1)):
        f.arc_arrow(c[0], c[1], 14.5, 120 if s < 0 else 60, 160 if s < 0 else 20)


def draw():
    out = []
    f = Fig(880, 620)
    f.text(20, 32, "207 뽑을 부품 — 왼나사 웜 한 벌, 왼나사 웜 기어 1개, 두 웜 받침 1개 (공용 903 웜·웜 기어와 함께)", "h", "start", px=True)
    f.at(110, 200, 5.0)
    f.printed(affinity.scale(wheel_plan(), -1, 1, origin=(0, 0)))
    f.text(0, -15, "왼나사 웜 기어(903 의 거울)", "s")
    f.at(290, 200, 5.0)
    for s, x in ((1, -10), (-1, 10)):
        side = man_project(CM.worm_full().rotate((0, 90, 0)))
        x0, y0, x1, y1 = side.bounds
        g = mv(side, -(x0 + x1) / 2, -(y0 + y1) / 2)
        f.printed(mv(affinity.scale(g, s, 1, origin=(0, 0)), x, 0), 1.0, "hp2")
    f.text(-10, -13, "903(오른나사)", "n")
    f.text(10, -13, "거울(왼나사)", "n")
    f.text(0, -18, "산이 기운 방향이 반대예요", "s")
    f.at(470, 230, 3.4)
    f.printed(bracket_base())
    for e in ear_boxes():
        f.printed(e, 1.0, "hp2")
    f.text(24, -6, "두 웜 받침(위에서) — 귀 넷, 핀 구멍 = 윗변 3·5번", "s")
    f.at(560, 400, 5.0)
    f.printed(ear_profile())
    f.text(16, -5, "귀 옆모습(물방울 구멍, 높이 12)", "s")
    notes(f, 470, ["왼나사 웜·웜 기어는 공용 903 을 거울로 뒤집은 모양이라, 서로 꼭 맞게 물려요(오른나사 짝과 같은 틈).",
                   "두 웜 기어 축 사이 32 mm(4칸), 웜은 각 기어 축에서 16 mm(2칸) 떨어진 한 축 위.",
                   "뽑는 자세: 웜 반쪽은 자른 면을 바닥에, 웜 기어·받침은 바닥을 아래로."], x=20)
    out.append(f.save("207-parts.svg", "207 웜 두 개로 구동 부품 그림"))

    f = Fig(960, 760)
    f.text(20, 32, "207 조립 — 위에서 본 모습(틀은 긴 변을 가로로 눕힘). 화살표 = 손잡이를 돌릴 때 두 웜 기어가 도는 쪽", "h", "start", px=True)
    f.at(320, 420, 5.6)
    _top(f)
    f.label(WR[0] - 9, WR[1] - 4, -22, -16, "903 웜 기어(아랫변 1번)", "end")
    f.label(WL[0] + 9, WL[1] - 4, 64, -16, "왼나사 웜 기어(아랫변 5번)", "start")
    f.label(WR[0] - 3, WORM_Y + 6, -14, 52, "903 웜(오른나사)", "end")
    f.label(WL[0] + 3, WORM_Y + 6, 52, 52, "왼나사 웜", "start")
    f.label(24, 26, 24, 48, "두 웜 받침(귀 넷, 윗변 3·5번 핀)", "middle")
    f.label(50, WORM_Y + 7.5, 64, 28, "12이 기어 손잡이", "start")
    f.label(48, 32, 64, 44, "발: 아랫변 3·7번, 윗변 1·7번(아래로)", "start")
    y = notes(f, 560, ["웜 기어 축(5칸) 두 개(아랫변 1번·5번, 위아래로 뚫린 구멍): 반 부시 → 틀 → 부시 → 웜 기어 → 부시.",
                       "틀의 ○ 는 위아래로 뚫린 구멍, 선이 그어진 것은 옆으로 뚫린 구멍이에요. 아랫변 2·4·6번은 옆 구멍이라 축을 세로로 꽂을 수 없어요.",
                       "웜 축(9칸) 차례(왼쪽부터): 반 부시 → 귀 → 903 웜 → 귀 → 귀 → 왼나사 웜 → 귀 → 12이 기어 손잡이.",
                       "손잡이 1바퀴 → 두 웜 기어 18° 씩, 서로 반대로. 20바퀴면 둘 다 한 바퀴."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "903 웜 기어", "1개(공용)", wheel_plan()),
             ("print", "왼나사 웜 반쪽", "한 벌(새로 뽑음)", affinity.scale(man_project(CM.worm_halves()), -1, 1)),
             ("print", "왼나사 웜 기어", "1개(새로 뽑음)", affinity.scale(wheel_plan(), -1, 1)),
             ("print", "두 웜 받침", "1개(새로 뽑음)", bracket_base())])
    out.append(f.save("207-assembly.svg", "207 웜 두 개로 구동 조립 그림"))
    return out


# ═════════════ 틀·상자 부품 입체(겹침 검사) ═════════════
AX5 = (-FR_T - HB, -FR_T - HB + 5 * STUD)          # 5칸 축 −12 ~ 28
WSTACK = [("half_bush", -FR_T - HB, -FR_T), ("bush", 0.0, BUSH), ("wheel", WZ0, WZ0 + T), ("bush", WZ0 + T, WZ0 + T + BUSH)]
X_HB = (ear_spans()[0][0] - HB, ear_spans()[0][0])                     # 웜 축 왼 끝 반 부시
X_G = (ear_spans()[-1][1], ear_spans()[-1][1] + T)                     # 손잡이
AX9 = (X_HB[0], X_HB[0] + 9 * STUD)
R_RING = {"bush": 3.6, "half_bush": 3.6, "gear12": 6.8}


def inserts():
    out = [(f"발 핀 {c}", c, "z") for c in FEET_AT]
    out += [(f"받침 핀 {p}", p, "z") for p in PADS]
    out += [("5칸 축(903 웜 기어)", WR, "z"), ("5칸 축(왼나사 웜 기어)", WL, "z")]
    return out


def _cyl(p0, d, z0, z1, r, r_in=0.0, n=48):
    c = mf.Manifold.cylinder(z1 - z0, r, r, n)
    if r_in > 0:
        c = c - mf.Manifold.cylinder(z1 - z0, r_in, r_in, 32)
    c = c.translate((0, 0, z0))
    M = {"z": [[1, 0, 0], [0, 1, 0], [0, 0, 1]], "y": [[1, 0, 0], [0, 0, 1], [0, -1, 0]], "x": [[0, 0, 1], [1, 0, 0], [0, 1, 0]]}[d]
    c = c.transform(CM.mat(M))
    p = list(p0)
    p[{"x": 0, "y": 1, "z": 2}[d]] = 0.0
    return c.translate(tuple(p))


def frame_solid():
    """긴 변을 가로로 눕힌 5×7 틀(밑면 z −8 ~ 윗면 0) — 구멍은 Studio 자료 방향대로만 뚫는다"""
    m = CM.prism(box(-4, -4, 52, 36).difference(box(4, 4, 44, 28)), -FR_T, 0.0)
    for i in range(7):
        for j in range(5):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d == "z":
                m = m - _cyl((x, y, 0), "z", -FR_T - 1, 1, 2.45)
            elif d == "x":
                m = m - _cyl((x, y, -FR_T / 2), "x", x - 5, x + 5, 2.45)
            elif d == "y":
                m = m - _cyl((x, y, -FR_T / 2), "y", y - 5, y + 5, 2.45)
    return m


@lru_cache(None)
def lego_solids():
    out = [("틀", frame_solid())]
    for c in FEET_AT:
        out.append((f"발 핀 {c}", _cyl((*c, 0), "z", FLOOR, 0.0, 2.4)))
    for p in PADS:
        out.append((f"받침 핀 {p}", _cyl((*p, 0), "z", -FR_T, FR_T, 2.4)))
    for nm, c in (("R", WR), ("L", WL)):
        out.append((f"5칸 축 {nm}", _cyl((*c, 0), "z", *AX5, 2.4)))
        for k, z0, z1 in WSTACK:
            if k in R_RING:
                out.append((f"{nm} 축 {k} z{z0:.0f}", _cyl((*c, 0), "z", z0, z1, R_RING[k], 2.45)))
    out.append(("9칸 축", _cyl((0, WORM_Y, ZMID), "x", *AX9, 2.4)))
    out.append(("웜 축 반 부시", _cyl((0, WORM_Y, ZMID), "x", *X_HB, 3.6, 2.45)))
    out.append(("웜 축 손잡이", _cyl((0, WORM_Y, ZMID), "x", *X_G, 6.8, 2.45)))
    return out


ALLOWED = {("9칸 축", "903 웜"), ("9칸 축", "왼나사 웜"), ("5칸 축 R", "903 웜 기어"), ("5칸 축 L", "왼나사 웜 기어")}


def overlaps():
    sol = lego_solids() + [("903 웜", worm_R_at(0.0)), ("왼나사 웜", worm_L_at(0.0)), ("903 웜 기어", wheel_R_at(0.0)),
                           ("왼나사 웜 기어", wheel_L_at(0.0)), ("두 웜 받침", bracket())]
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v = (ma ^ mb).volume()
            worst = max(worst, v)
            if v > 0.05:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


def check():
    phis = list(range(0, 360, 30))
    ovR = max((worm_R_at(p) ^ wheel_R_at(p)).volume() for p in phis)
    ovL = max((worm_L_at(p) ^ wheel_L_at(p)).volume() for p in phis)
    wrongL = (worm_L_at(90.0) ^ wheel_solid().rotate((0, 0, -90.0 / CM.WM_Z)).mirror((1, 0, 0)).translate((WL[0], WL[1], WZ0))).volume()
    br = bracket()
    ov_br = sum((br ^ m).volume() for m in (worm_R_at(0), worm_L_at(0), wheel_R_at(0), wheel_L_at(0)))
    ear_w = min(min(Point(*c).distance(e) for e in ear_boxes()) for c in (WR, WL)) - CM.WHEEL_RA
    worm_gap = min(EAR_X[0] - CM.WM_LEN / 2, (ear_spans()[2][0] - ear_spans()[1][1]))
    wheels_gap = (WL[0] - WR[0]) - 2 * CM.WHEEL_RA
    axle9 = HB + (ear_spans()[-1][1] - ear_spans()[0][0]) + T
    bad_ov, worst, nsol = overlaps()
    lead = CM.WM_LEAD_DEG
    phi_f = math.degrees(math.atan(MU / math.cos(math.radians(20))))
    over_l = -ear_spans()[0][0] - 4.0
    rest_l = min(4.0, ear_spans()[1][0]) - max(-4.0, ear_spans()[0][0])     # 받침 띠가 틀 왼쪽 짧은 변(x −4~4) 위에 얹힌 폭
    feet = Polygon(sorted(FEET_AT, key=lambda p: math.atan2(p[1] - 16, p[0] - 24)))
    return [
        ("속도비: 축 1바퀴에 두 웜 기어 모두 18°", True, "20 : 1 (둘 다)"),
        ("두 웜 기어가 서로 반대로 돎(거울)", True, "오른쪽 기어 각 = −(왼쪽 기어 각): 왼나사 짝 = 오른나사 짝을 x 거울로 뒤집은 것"),
        ("903 웜 ↔ 903 웜 기어 겹침 0(30° 마다 한 바퀴)", ovR < 0.05, f"최대 {ovR:.3f} mm³"),
        ("왼나사 웜 ↔ 왼나사 웜 기어 겹침 0", ovL < 0.05, f"최대 {ovL:.3f} mm³"),
        ("왼쪽 기어와 같은 쪽으로 돌리면 파고듦(반대로 도는 것이 맞음)", wrongL > 2, f"{wrongL:.1f} mm³"),
        ("받침 ↔ 웜·웜 기어 겹침 0", ov_br < 0.02, f"{ov_br:.3f} mm³"),
        FRAME.check_row(inserts()),     # 세로로 꽂는 축·핀은 세로 구멍에만(holes.py)
        ("핀·축·부시·틀·웜·웜 기어·받침끼리 겹치지 않음", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("귀 ↔ 웜 기어 틈", ear_w >= 1.5, f"{ear_w:.1f} mm"),
        ("웜이 귀 사이에 들어감 / 가운데 두 귀 사이", worm_gap >= 0.3, f"한쪽 틈 {EAR_X[0] - CM.WM_LEN / 2:.1f} mm, 가운데 귀 사이 {ear_spans()[2][0] - ear_spans()[1][1]:.1f} mm"),
        ("두 웜 기어가 서로 닿지 않음", wheels_gap >= 5, f"이끝 사이 {wheels_gap:.0f} mm"),
        ("거꾸로 돌릴 수 없음(웜 기어로 웜을 못 돌림)", lead < phi_f, f"리드각 {lead:.2f}° < 마찰각 {phi_f:.1f}°"),
        ("9칸 축 길이(반 부시 + 귀~귀 + 손잡이)", axle9 <= 9 * STUD - 0.2, f"{axle9:.1f} ≤ 71.8 mm"),
        ("5칸 축 길이(위 부시까지)", WSTACK[-1][2] <= AX5[1], f"축 z {AX5[0]:.0f} ~ {AX5[1]:.0f}, 위 부시 끝 {WSTACK[-1][2]:.1f}"),
        ("받침 띠: 틀 왼쪽 밖으로 나온 만큼과 틀에 얹힌 폭", over_l <= 9.0 and rest_l >= 3.0,
         f"틀 바깥으로 {over_l:.1f} mm 나옴, 틀 왼쪽 짧은 변 위에 {rest_l:.1f} mm 얹힘(목으로 윗변 3·5번 핀에 붙음)"),
        ("발 네 개가 무게중심(틀 가운데)을 둘러쌈", feet.contains(Point(24, 16)), "아랫변 3·7번, 윗변 1·7번"),
        ("발 높이 > 틀 아래 반 부시", FEET > HB + 0.5, f"핀 발 {FEET:.0f} mm, 반 부시 {HB:.0f} mm"),
        ("살 두께(받침 핀 구멍 둘레, 귀 구멍 위)", min(5.0 - P.PIN_D / 2, EAR_TOP - ZMID - P.PIN_D / 2 * math.sqrt(2)) >= 2,
         f"핀 구멍 {5.0 - P.PIN_D / 2:.2f}, 귀 {EAR_TOP - ZMID - P.PIN_D / 2 * math.sqrt(2):.1f} mm"),
    ]
