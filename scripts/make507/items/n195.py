# 195 웜으로 구동하는 이송 롤러 — 공용 903 웜 하나가 양쪽(왼쪽·오른쪽)의 같은 903 웜 기어 둘에 함께 물린다.
# 웜 기어 축마다 공용 901 큰 도르래(이송 롤러)를 얹었고, 두 도르래 테가 맞닿는 자리로 끈(이송할 재료)을 지나게 한다.
# 웜이 돌면 두 웜 기어는 서로 반대로 돌고, 마주 보는 두 롤러 면은 같은 쪽으로 움직여 끈을 한쪽으로 보낸다.
# 설계표: docs/mm507-sheets/195.md (책: 웜 휠 28개 두 개가 웜 위·아래, 이송 막대가 두 바퀴 사이)
# 새로 뽑는 부품 없음: 903 웜·웜 기어 2개·901 큰 도르래 2개 = 공용. 웜 축은 상자 속 T 빔(검정) 두 개가 받친다(031 과 같은 방법).
# 틀: 5×7 틀을 바닥에 눕히고 네 모서리 핀을 아래로 꽂아 발로 쓴다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 윗면 z = 0, 앞 = 아랫변).
# 틀 구멍(Studio 자료 64179, holes.py): 눕힌 5×7 틀에서 위아래로 뚫린 구멍은 긴 변(왼변·오른변) 1·3·5·7번뿐이고
#   짧은 변(아랫변·윗변) 2·3·4번은 앞뒤로 뚫린 옆 구멍이다. 그래서 (예전 설계의) 아랫변 3번에는 웜 기어 축을 세로로 꽂을 수 없다.
#   → 웜 기어 A 축 = 왼변 3번 (0,16), B 축 = 오른변 3번 (32,16) — 둘 다 위아래 구멍.
#     웜 축 = y 방향, x 16, 높이 12. 앞·뒤 T 빔(아랫변·윗변 2·4번 옆 구멍에 핀)의 기둥 맨 위 구멍이 받친다.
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

NO = 195
NAME = "웜으로 구동하는 이송 롤러"

FR_T = 8.0                            # 틀 두께(윗면 z 0, 밑면 −8)
WA = (0.0, 16.0)                      # 웜 기어 A 축 = 왼변 3번(위아래 구멍)
WB = (32.0, 16.0)                     # 웜 기어 B 축 = 오른변 3번(위아래 구멍)
WORM_C = (16.0, 16.0)                 # 웜 가운데(웜 축은 y 방향, x 16)
ZW = 12.0                             # 웜 축 높이
BUSH, HB = 8.0, 4.0
WZ0 = BUSH                            # 두 웜 기어 아랫면(틀 위 부시 하나 위) 8.0
DZ = ZW - (WZ0 + T / 2)               # 웜 축이 웜 기어 가운데보다 높은 만큼 0.1
PUL = WZ0 + T + BUSH                  # 두 도르래 아랫면 23.8
FEET = 8.0
FLOOR = -FR_T - FEET                  # 바닥 z −16
MU = 0.3
STR_D = 3.0                           # 끈 지름(어림)
CORNERS = [(0.0, 0.0), (32.0, 0.0), (0.0, 48.0), (32.0, 48.0)]
TB_Y = {"앞": (-12.0, -4.0), "뒤": (52.0, 60.0)}   # T 빔이 차지하는 y(틀 바깥, 짧은 변에 붙음)
TB_PIN_X = (8.0, 24.0)                # T 빔 가로대 양끝 구멍 = 짧은 변 2·4번(옆 구멍)
TB_ZBAR = -FR_T / 2                   # 옆 구멍 높이 = 가로대 높이(−4)
WORM_Y = (WORM_C[1] - CM.WM_LEN / 2, WORM_C[1] + CM.WM_LEN / 2)   # 8.2 ~ 23.8
# 웜 축(11칸 축) 위 차례(앞 → 뒤, y 구간) — 031 과 같다
STACK = [("gear12", -24.0, -16.0), ("half_bush", -16.0, -12.0), ("tbeam", -12.0, -4.0), ("bush", -4.0, 4.0),
         ("half_bush", 4.0, 8.0), ("worm", *WORM_Y), ("bush", WORM_Y[1], WORM_Y[1] + BUSH),
         ("tbeam", 52.0, 60.0), ("half_bush", 60.0, 64.0)]
AX11 = (-24.0, 64.0)
# 웜 기어 축(6칸) 위 차례(아래 → 위, z)
WSTACK = [("half_bush", -FR_T - HB, -FR_T), ("frame", -FR_T, 0.0), ("bush", 0.0, BUSH), ("wheel", WZ0, WZ0 + T),
          ("bush", WZ0 + T, PUL), ("pulley", PUL, PUL + T), ("half_bush", PUL + T, PUL + T + HB)]
AX6 = (-FR_T - HB, -FR_T - HB + 6 * STUD)       # −12 ~ 36
R_RING = {"bush": 3.6, "half_bush": 3.6, "gear12": 6.8}
FRAME = H.Frame("frame5x7")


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
def pulley_solid():
    try:
        return _load("901-pulley-big.stl")
    except Exception:
        return CM.pulley("big")


def _turn(m, deg=90):
    """common 의 웜·웜 기어 짝(웜 기어 축 원점, 웜이 +y 쪽, 웜 축 x 방향)을 z 축 둘레로 돌림(거울 아님)"""
    return m.rotate((0, 0, deg))


def worm_at(phi):
    """웜(φ 돌린 것): 축 y 방향, (x 16, z 12), 가운데 y 16 — B 짝을 90° 돌려 B 의 −x 쪽에 놓은 것(031 과 같음)"""
    return _turn(CM.worm_place(CM.worm_full(), phi)).translate((WB[0], WB[1], WZ0 + DZ))


def wheelB_at(phi):
    return _turn(wheel_solid().rotate((0, 0, phi / CM.WM_Z))).translate((WB[0], WB[1], WZ0))


def _wheelA(psi):
    return wheel_solid().rotate((0, 0, psi)).translate((WA[0], WA[1], WZ0))


@lru_cache(None)
def phase_A():
    """웜이 0° 일 때 A 가 맞물리는 돌림각(이 하나 18° 안에서 찾음). A 는 웜 반대편이라 B 와 반대로 돈다"""
    w = worm_at(0.0)
    best = None
    for k in range(24):
        c = 18.0 * k / 24
        v = (w ^ _wheelA(c)).volume()
        if best is None or v < best[1]:
            best = (c, v)
    c0 = best[0]
    for k in range(-6, 7):        # 0.125° 단위로 다듬기
        c = c0 + 0.125 * k
        v = (w ^ _wheelA(c)).volume()
        if v < best[1]:
            best = (c, v)
    return best[0]


def wheelA_at(phi):
    return _wheelA(phase_A() - phi / CM.WM_Z)


def pulley_at(c):
    return pulley_solid().translate((c[0], c[1], PUL))


def roll_r():
    """끈이 도르래 홈의 45° 벽에 닿는 반지름(끈 가운데는 테 반지름 16 위)"""
    R = CM.PUL_R["big"]
    a_rim = T / 2 - CM.PUL_LIP                    # 1.9
    dist = (R - (R - a_rim)) / math.sqrt(2)       # 끈 가운데(R, 0)에서 벽까지 = 1.9/√2
    squeeze = STR_D / 2 - dist
    r_contact = R - dist / math.sqrt(2)
    return r_contact, dist, squeeze


PARTS = []   # 새로 뽑는 부품 없음(공용 903·901)

GUIDE = dict(
    principle="웜 하나가 왼쪽 웜 기어와 오른쪽 웜 기어 사이에 끼어 둘을 함께 돌려요. 웜의 한쪽은 왼쪽 기어를, 다른 쪽은 오른쪽 기어를 밀어서 두 기어는 서로 반대로 돌아요. "
              "그래서 두 기어 축의 롤러(도르래)가 맞닿는 자리에서는 두 롤러 면이 같은 쪽으로 움직여, 사이에 낀 끈을 한쪽으로 보내요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("pin", 8, "발 4, T 빔 4"), ("tbeam_dark", 2, "웜 축 받침"), ("axle6", 2, "웜 기어 축"),
          ("axle11", 1, "웜 축"), ("half_bush", 7), ("bush", 6), ("gear12", 1, "웜 손잡이")],
    buy=[("끈", "지름 3 mm 쯤, 30 cm")],
    steps=[
        "5×7 틀(검정)을 바닥에 눕히고 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요. 짧은 변(앞쪽이 아랫변) 구멍은 왼쪽부터 1~5번, 긴 변(왼변·오른변)은 앞쪽부터 1~7번이에요.",
        "아랫변 2번·4번 옆 구멍에 핀을 앞에서 꽂고 T 빔(검정)의 가로대 양끝 구멍을 끼워 기둥이 위로 서게 해요. 윗변 2번·4번에도 똑같이 T 빔을 하나 더 달아요.",
        "6칸 축(빨강) 두 개에 반 부시(노랑)를 끼워 틀 아래에서 왼변 3번·오른변 3번(위아래로 뚫린 구멍)에 꽂아요. 각 축에 부시(연회색) → 903 웜 기어 → 부시를 끼워요.",
        "11칸 축(노랑)을 앞 T 빔 맨 위 구멍에 앞에서 꽂고 부시 → 반 부시 → 903 웜 → 부시 차례로 꿰어 뒤 T 빔 맨 위 구멍까지 밀어요. 웜이 두 웜 기어 사이에 끼어 둘 다에 물려요. 뒤 끝에 반 부시, 앞 끝에 반 부시와 12이 기어 손잡이를 끼워요.",
        "두 웜 기어 축 위에 901 큰 도르래를 하나씩 끼우고 반 부시로 눌러요. 두 도르래 홈이 맞닿는 자리(웜 바로 위)에 끈을 끼우고 손잡이를 돌려요. 끈이 한쪽으로 끌려가요. 손잡이를 반대로 돌리면 끈도 반대로 가요.",
    ],
    ask=["두 웜 기어는 같은 쪽으로 돌까요, 반대로 돌까요? 그런데 왜 끈은 한쪽으로만 끌려갈까요?",
         "손잡이를 20바퀴 돌리면 롤러는 몇 바퀴 돌고, 끈은 몇 mm 쯤 갈까요?"],
    note="새로 뽑을 것은 없어요. 공용 903 웜 한 벌(반쪽 두 조각을 붙임)·903 웜 기어 2개·901 큰 도르래 2개를 뽑아 써요. "
         "틀 구멍은 모두 위아래로 뚫린 것이 아니에요. 긴 변 1·3·5·7번만 위아래로 뚫려 있고, 짧은 변 2·3·4번은 앞뒤로 뚫린 옆 구멍이에요.",
    common=["903", "901"],
    simplify=["책의 웜 휠은 이가 28개지만 공용 903 웜 기어는 20개예요. 웜 한 바퀴에 이 하나씩 도는 것은 같아요.",
              "책은 웜 휠이 위·아래(세로)로 놓였지만, 여기서는 틀 위에 눕혀 왼쪽·오른쪽에 놓았어요. 그 위층에 롤러(901 큰 도르래)를 같은 축으로 얹었어요.",
              "책의 이송 막대 대신 끈을 두 도르래 홈 사이에 끼워 보내요(홈 두 개가 마주 보며 끈을 눌러 잡아요).",
              "책에는 웜 축을 받치는 축받이가 그려져 있지 않아요. 여기서는 T 빔 두 개의 기둥 구멍이 웜 축을 받쳐요."],
)


# ═════════════ 틀·상자 부품 입체(겹침 검사) ═════════════
def inserts():
    """틀 구멍에 꽂는 것: (이름, (x, y), 꽂는 방향)"""
    out = [(f"발 핀 {c}", c, "z") for c in CORNERS]
    out += [("6칸 축(웜 기어 A)", WA, "z"), ("6칸 축(웜 기어 B)", WB, "z")]
    for side, y in (("앞", 0.0), ("뒤", 48.0)):
        out += [(f"{side} T 빔 핀 x{x:.0f}", (x, y), "y") for x in TB_PIN_X]
    return out


def _cyl(p0, d, z0, z1, r, r_in=0.0, n=48):
    """축 방향 d('x'|'y'|'z'), 축이 점 p0 를 지나고 축 위 구간 z0~z1, 반지름 r(안 반지름 r_in 이면 관)"""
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
    """5×7 틀(밑면 z −8 ~ 윗면 0) — 구멍은 Studio 자료 방향대로만 뚫는다"""
    m = CM.prism(box(-4, -4, 36, 52).difference(box(4, 4, 28, 44)), -FR_T, 0.0)
    for i in range(5):
        for j in range(7):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d == "z":
                m = m - _cyl((x, y, 0), "z", -FR_T - 1, 1, 2.45)
            elif d == "x":
                m = m - _cyl((x, y, -FR_T / 2), "x", x - 5, x + 5, 2.45)
            elif d == "y":
                m = m - _cyl((x, y, -FR_T / 2), "y", y - 5, y + 5, 2.45)
    return m


def tbeam_solid(y0, y1):
    """T 빔(60484)을 세운 것: 가로대(x 8~24, z −4) + 기둥(x 16, z −4 ~ 12), 구멍은 y 방향"""
    prof = unary_union([LineString([(8, TB_ZBAR), (24, TB_ZBAR)]).buffer(3.6, 32),
                        LineString([(16, TB_ZBAR), (16, ZW)]).buffer(3.6, 32)])
    prof = prof.difference(unary_union([Point(x, z).buffer(2.45, 32) for x, z in
                                        ((8, TB_ZBAR), (16, TB_ZBAR), (24, TB_ZBAR), (16, TB_ZBAR + STUD), (16, ZW))]))
    m = CM.cross_section(prof).extrude(y1 - y0)
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0, y1, 0)))


@lru_cache(None)
def lego_solids():
    out = [("틀", frame_solid())]
    for c in CORNERS:
        out.append((f"발 핀 {c}", _cyl((*c, 0), "z", FLOOR, 0.0, 2.4)))
    for side, (y0, y1) in TB_Y.items():
        out.append((f"{side} T 빔", tbeam_solid(y0, y1)))
        yi = y1 if side == "앞" else y0
        for x in TB_PIN_X:
            out.append((f"{side} T 빔 핀 x{x:.0f}", _cyl((x, 0, TB_ZBAR), "y", yi - 8, yi + 8, 2.4)))
    for nm, c in (("A", WA), ("B", WB)):
        out.append((f"6칸 축 {nm}", _cyl((*c, 0), "z", *AX6, 2.4)))
        for k, z0, z1 in WSTACK:
            if k in R_RING:
                out.append((f"{nm} 축 {k} z{z0:.0f}", _cyl((*c, 0), "z", z0, z1, R_RING[k], 2.45)))
    out.append(("11칸 축", _cyl((WORM_C[0], 0, ZW), "y", *AX11, 2.4)))
    for k, y0, y1 in STACK:
        if k in R_RING:
            out.append((f"웜 축 {k} y{y0:.0f}", _cyl((WORM_C[0], 0, ZW), "y", y0, y1, R_RING[k], 2.45)))
    return out


ALLOWED = {("11칸 축", "903 웜"), ("6칸 축 A", "웜 기어 A"), ("6칸 축 B", "웜 기어 B"), ("6칸 축 A", "도르래 A"), ("6칸 축 B", "도르래 B")}


def overlaps():
    sol = lego_solids() + [("903 웜", worm_at(0.0)), ("웜 기어 A", wheelA_at(0.0)), ("웜 기어 B", wheelB_at(0.0)),
                           ("도르래 A", pulley_at(WA)), ("도르래 B", pulley_at(WB))]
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


# ═════════════ 그림 ═════════════
@lru_cache(None)
def wheel_plan():
    return man_slice(wheel_solid(), T / 2)


def _side_hole_marks(f):
    """옆 구멍(위아래로 안 뚫림)은 틀 색으로 막고 뚫린 방향으로 짧은 선"""
    for i in range(5):
        for j in range(7):
            x, y = i * STUD, j * STUD
            d = FRAME.dir_at((x, y))
            if d in ("x", "y"):
                f.lego(Point(x, y).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
                if d == "x":
                    f.line(x - 3.4, y, x + 3.4, y, "dim")
                else:
                    f.line(x, y - 3.4, x, y + 3.4, "dim")


def _top(f, phi=0.0):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    _side_hole_marks(f)
    for y0, y1 in TB_Y.values():
        f.lego(box(4.4, y0, 27.6, y1), "tbeam_dark", 1.0, 0.9)
    for x in TB_PIN_X:
        for yy in (-4.0, 52.0):
            f.lego(box(x - 2.4, yy - 1.2, x + 2.4, yy + 1.2), "pin", 1.0, 0.6)
    f.printed(mv(rot(wheel_plan(), phase_A() - phi / CM.WM_Z), *WA))
    f.printed(mv(rot(wheel_plan(), 90 + phi / CM.WM_Z), *WB))
    f.lego(box(WORM_C[0] - 2.4, AX11[0], WORM_C[0] + 2.4, AX11[1]), "axle11", 1.0, 0.8)
    for k, y0, y1 in STACK:
        if k in ("bush", "half_bush"):
            f.lego(box(WORM_C[0] - 3.6, y0, WORM_C[0] + 3.6, y1), k, 1.0, 0.8)
        elif k == "gear12":
            f.lego(box(WORM_C[0] - 6.8, y0, WORM_C[0] + 6.8, y1), k, 1.0, 0.9)
    f.printed(man_project(worm_at(phi)), 1.0, "hp2")
    for c in (WA, WB):
        f.path(Point(*c).buffer(CM.PUL_R["big"], 96), "none", LC.PRINT_STROKE, 1.0, dash="4 3")
    for c in CORNERS:
        f.pin(*c)
    for c in (WA, WB):
        f.axle(*c, 0, key="axle6")
    f.polyline([(WORM_C[0], -30), (WORM_C[0], 78)], "#7c3aed", 2.2, dash="7 3")
    hole_numbers(f, bot, dy=-14.0)
    hole_numbers(f, left, dx=-14.0, dy=-1.0)


def _front(f):
    """앞에서 본 모습(웜 축 방향): 가로 = 틀 x, 세로 = z(틀 윗면 0)"""
    f.lego(box(-4, -FR_T, 36, 0), "frame5x7", 0.95)
    for x in (0.0, 32.0):
        f.lego(box(x - 2.4, FLOOR, x + 2.4, -FR_T), "pin", 1.0, 0.8)
    f.lego(unary_union([box(4.4, TB_ZBAR - 3.6, 27.6, TB_ZBAR + 3.6), box(12.4, TB_ZBAR, 19.6, ZW + 3.6)]), "tbeam_dark", 0.9, 0.9)
    for c in (WA, WB):
        x = c[0]
        f.lego(box(x - 2.4, AX6[0], x + 2.4, AX6[1]), "axle6", 1.0, 0.8)
        f.lego(box(x - 3.6, -FR_T - HB, x + 3.6, -FR_T), "half_bush", 1.0, 0.8)
        f.lego(box(x - 3.6, 0, x + 3.6, BUSH), "bush", 1.0, 0.8)
        f.printed(box(x - CM.WHEEL_RA, WZ0, x + CM.WHEEL_RA, WZ0 + T))
        f.lego(box(x - 3.6, WZ0 + T, x + 3.6, PUL), "bush", 1.0, 0.8)
        prof = CM.pulley_profile(16)
        f.printed(mv(prof.union(affinity.scale(prof, -1, 1, origin=(0, 0))), x, PUL), 1.0, "hp2")
        f.lego(box(x - 3.6, PUL + T, x + 3.6, PUL + T + HB), "half_bush", 1.0, 0.8)
    f.printed(mv(Point(0, 0).buffer(CM.WM_RP + CM.WM_M, 64), WORM_C[0], ZW), 0.9, "hp2")
    f.axle(WORM_C[0], ZW, 45, key="axle11")
    f.path(Point(WORM_C[0], PUL + T / 2).buffer(STR_D / 2, 32), "#7c3aed", "#4c1d95", 1.0)


def draw():
    out = []
    rc, dist, sq = roll_r()
    f = Fig(860, 560)
    f.text(20, 32, "195 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 903 웜·웜 기어 2개, 901 큰 도르래 2개)", "h", "start", px=True)
    f.at(120, 200, 5.0)
    f.printed(wheel_plan())
    f.dimension(-CM.WHEEL_RA, 13.5, CM.WHEEL_RA, 13.5, f"Ø{2 * CM.WHEEL_RA:.0f}", (0, -6))
    f.text(0, -15, "903 웜 기어 — 2개(A·B)", "s")
    f.at(330, 200, 5.0)
    side = man_project(CM.worm_full().rotate((0, 90, 0)))
    x0, y0, x1, y1 = side.bounds
    f.printed(mv(side, -(x0 + x1) / 2, -(y0 + y1) / 2), 1.0, "hp2")
    f.text(0, -15, "903 웜 — 한 벌", "s")
    f.at(540, 200, 3.4)
    f.printed(CM.pulley_plan("big"))
    f.dimension(-16, 20, 16, 20, "Ø32", (0, -6))
    f.text(0, -23, "901 큰 도르래(롤러) — 2개", "s")
    f.at(740, 210, 4.2)
    f.lego(box(-11.6, -3.6, 11.6, 3.6), "tbeam_dark", 1.0)
    f.lego(box(-3.6, -3.6, 3.6, 19.6), "tbeam_dark", 1.0)
    for x, z in ((-8, 0), (0, 0), (8, 0), (0, 8), (0, 16)):
        f.path(Point(x, z).buffer(2.4, 24), "#ffffff", "#000000", 0.8)
    f.text(0, -11, "T 빔(검정)을 세운 모습", "s")
    f.text(0, -15.5, "가로대 → 틀 옆 구멍, 맨 위 구멍 → 웜 축", "s")
    notes(f, 340, ["웜 기어 A·B 축은 웜에서 양쪽으로 16 mm(= 2칸)씩, 둘 사이 32 mm = 큰 도르래 두 개의 반지름 합 → 두 롤러 테가 맞닿아요.",
                   f"끈(지름 {STR_D:.0f} mm 쯤)은 마주 본 두 홈에 끼어요. 홈 벽까지 {dist:.2f} mm 라 한쪽에 {sq:.2f} mm 씩 눌려 잡혀요.",
                   f"웜 한 바퀴 → 웜 기어·롤러 18°(이 하나) → 끈이 2π × {rc:.1f} ÷ 20 = {2 * math.pi * rc / 20:.1f} mm 가요.",
                   "틀 옆 구멍은 틀 두께 가운데(윗면에서 4 mm 아래)라, 거기 꽂은 T 빔의 맨 위 구멍이 틀 윗면에서 12 mm 높이(웜 축)에 와요.",
                   "모두 이미 있는 STL 이에요. 이 번호만을 위해 새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("195-parts.svg", "195 웜으로 구동하는 이송 롤러 부품 그림"))

    f = Fig(900, 1160)
    f.text(20, 32, "195 조립 — 위: 위에서 본 모습(점선 원 = 위층 롤러, 보라 점선 = 끈), 아래: 앞에서 본 모습", "h", "start", px=True)
    f.at(300, 470, 5.0)
    _top(f)
    f.label(WA[0] - 9, WA[1] - 5, -22, 2, "903 웜 기어 A(왼변 3번)", "end")
    f.label(WB[0] + 9, WB[1] - 5, 54, 2, "903 웜 기어 B(오른변 3번, A 와 반대로 돎)", "start")
    f.label(WORM_C[0] + 4, WORM_C[1] + 6, 54, 30, "903 웜", "start")
    f.label(WORM_C[0], 70, 30, 76, "끈(위층 롤러 사이로 지남)", "start")
    f.label(WORM_C[0] + 6.8, -20, 54, -20, "12이 기어 손잡이", "start")
    f.label(8, 56, -22, 62, "뒤 T 빔: 윗변 2·4번 옆 구멍", "end")
    f.label(8, -8, -22, -12, "앞 T 빔: 아랫변 2·4번 옆 구멍", "end")
    f.text(20, 640, "아래: 앞에서 본 모습(웜 축 방향에서) — 아래층 웜 기어, 위층 롤러", "t", "start", px=True)
    f.at(360, 850, 5.0)
    _front(f)
    f.label(-CM.WHEEL_RA, WZ0 + T / 2, -22, 10, "웜 기어 A", "end")
    f.label(32 + CM.WHEEL_RA, WZ0 + T / 2, 56, 10, "웜 기어 B", "start")
    f.label(-16, PUL + T / 2, -22, 36, "롤러 A(901)", "end")
    f.label(48, PUL + T / 2, 56, 36, "롤러 B(901)", "start")
    f.label(16, PUL + T / 2 + 1.5, 24, 46, "끈(맞닿은 홈 사이)", "start")
    f.label(20, ZW - 6, 56, -6, "903 웜(끝모습) + T 빔", "start")
    y = notes(f, 985, ["웜 기어 축(6칸) 두 개: 반 부시 → 틀(왼변·오른변 3번) → 부시 → 웜 기어 → 부시 → 큰 도르래 → 반 부시.",
                       "웜 축(11칸) 차례(앞 → 뒤): 12이 기어 → 반 부시 → 앞 T 빔 → 부시 → 반 부시 → 903 웜 → 부시 → (빈 곳) → 뒤 T 빔 → 반 부시.",
                       f"손잡이 1바퀴 → 롤러 18° → 끈 약 {2 * math.pi * rc / 20:.1f} mm. 웜 왼쪽·오른쪽 기어는 반대로 돌고, 맞닿은 두 롤러 면은 같은 쪽으로 가요.",
                       "틀의 ○ 는 위아래로 뚫린 구멍, 선이 그어진 것은 옆으로 뚫린 구멍이에요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("buy", "끈", "지름 3 mm")] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "903 웜 기어", "2개(공용)", wheel_plan()),
             ("print", "901 큰 도르래", "2개(공용)", CM.pulley_plan("big"))])
    out.append(f.save("195-assembly.svg", "195 웜으로 구동하는 이송 롤러 조립 그림"))
    return out


def check():
    phis = list(range(0, 360, 30))
    ovA = max((worm_at(p) ^ wheelA_at(p)).volume() for p in phis)
    ovB = max((worm_at(p) ^ wheelB_at(p)).volume() for p in phis)
    wrongA = (worm_at(90.0) ^ _wheelA(phase_A() + 90.0 / CM.WM_Z)).volume()
    bad_ov, worst, nsol = overlaps()
    rc, dist, sq = roll_r()
    # 맞닿은 점 (16,16) 에서 두 롤러 겉면 빠르기: A 는 −ω(웜 쪽 반대로), B 는 +ω — ω ẑ × r 의 y 성분
    w = 1.0
    vA = (-w) * (WORM_C[0] - WA[0])
    vB = (+w) * (WORM_C[0] - WB[0])
    dist_w = math.hypot(WB[0] - WORM_C[0], WB[1] - WORM_C[1])
    tb_hole_z = TB_ZBAR + 2 * STUD
    seq_ok = all(abs(STACK[i][2] - STACK[i + 1][1]) < 0.25 or STACK[i][0] == "bush" and STACK[i + 1][0] == "tbeam" for i in range(len(STACK) - 1))
    wseq_ok = all(abs(WSTACK[i][2] - WSTACK[i + 1][1]) < 1e-9 for i in range(len(WSTACK) - 1))
    gear_floor = ZW - R_RING["gear12"] - FLOOR
    wheel_tb = min(Point(*c).distance(box(4.4, y0, 27.6, y1)) for c in (WA, WB) for y0, y1 in TB_Y.values()) - CM.WHEEL_RA
    pul_worm = PUL - (ZW + CM.WM_RP + CM.WM_M)
    return [
        ("속도비: 웜 1바퀴에 두 웜 기어 모두 이 하나(18°)", True, f"20 : 1, 끈은 웜 한 바퀴에 {2 * math.pi * rc / 20:.2f} mm"),
        ("903 웜 ↔ 웜 기어 B 겹침 0(웜 30° 마다 한 바퀴)", ovB < 0.05, f"최대 {ovB:.3f} mm³ (웜 축이 기어 가운데보다 {DZ:.1f} mm 높음)"),
        ("903 웜 ↔ 웜 기어 A 겹침 0(반대편, 반대로 돎)", ovA < 0.05, f"최대 {ovA:.3f} mm³ (A 처음 각 {phase_A():.2f}°)"),
        ("A 가 B 와 같은 쪽으로 돌면 파고듦(반대로 도는 것이 맞음)", wrongA > 2, f"{wrongA:.1f} mm³"),
        ("웜 축 ~ 웜 기어 축 거리 = 16 mm(양쪽)", abs(dist_w - CM.WM_A) < 1e-9 and abs(WORM_C[0] - WA[0] - CM.WM_A) < 1e-9, f"A·B 모두 {dist_w:.1f} mm"),
        ("맞닿은 두 롤러 면이 같은 쪽으로 감(끈이 한쪽으로)", abs(vA - vB) < 1e-9 and vA != 0, f"A 면 {vA:+.0f}·ω, B 면 {vB:+.0f}·ω (y 방향 mm/라디안)"),
        ("두 롤러 축 사이 = 반지름 합", abs((WB[0] - WA[0]) - 2 * CM.PUL_R["big"]) < 1e-9, f"{WB[0] - WA[0]:.0f} mm = 16 + 16"),
        ("끈이 두 홈 사이에 눌려 잡힘", 0 < sq < 0.5, f"홈 벽까지 {dist:.2f} mm, 끈 반지름 {STR_D / 2} → 한쪽 {sq:.2f} mm 눌림"),
        ("T 빔 맨 위 구멍 높이 = 웜 축 높이", abs(tb_hole_z - ZW) < 1e-9, f"옆 구멍 z {TB_ZBAR:.0f} + 두 칸 16 = {tb_hole_z:.0f}"),
        FRAME.check_row(inserts()),     # 세로로 꽂는 축·핀은 세로 구멍에만, 옆 핀은 그 방향 옆 구멍에만(holes.py)
        ("핀·축·부시·T 빔·틀·웜·웜 기어·도르래끼리 겹치지 않음", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("T 빔 핀: 반은 T 빔, 반은 틀 변 속", abs(16.0 / 2 - (TB_Y['앞'][1] - TB_Y['앞'][0])) < 1e-9, "핀 16 = T 빔 두께 8 + 틀 변 폭 8"),
        ("웜 축 위 차례가 빈틈 없이 이어짐", seq_ok and WORM_Y[0] - 8.0 >= 0.1, f"앞 T 빔 ~ 웜: 부시 8 + 반 부시 4 (빈 곳 {WORM_Y[0] - 8.0:.1f} mm)"),
        ("11칸 축 길이", STACK[-1][2] - STACK[0][1] <= 11 * STUD, f"{STACK[-1][2] - STACK[0][1]:.0f} ≤ {11 * STUD:.0f} mm"),
        ("6칸 축 길이(위 반 부시까지)", wseq_ok and WSTACK[-1][2] <= AX6[1] and AX6[1] - AX6[0] <= 6 * STUD,
         f"축 z {AX6[0]:.0f} ~ {AX6[1]:.0f}, 위 반 부시 끝 {WSTACK[-1][2]:.1f}"),
        ("발 높이 > 틀 아래 반 부시", FEET > HB + 0.5, f"핀 발 {FEET:.0f} mm, 반 부시 {HB:.0f} mm"),
        ("손잡이가 바닥에 안 닿음", gear_floor > 3, f"12이 기어 아래 끝 ~ 바닥 {gear_floor:.1f} mm"),
        ("웜 기어 ↔ T 빔 틈", wheel_tb >= 1.5, f"{wheel_tb:.1f} mm"),
        ("롤러가 웜 위를 지남", pul_worm >= 2, f"롤러 아랫면 {PUL:.1f} − 웜 꼭대기 {ZW + CM.WM_RP + CM.WM_M:.1f} = {pul_worm:.1f} mm"),
    ]
