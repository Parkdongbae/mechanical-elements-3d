# 031 웜과 웜기어 — 공용 903 웜이 공용 903 웜 기어(이 20개)를 돌린다. 웜 한 바퀴에 웜 기어는 이 하나(18°)만 돈다.
# 새로 뽑는 부품 없음: 웜·웜 기어는 공용 903, 웜 축은 상자 속 T 빔(검정) 두 개가 받친다.
# 설계표: docs/mm507-sheets/031.md (책: 웜 기어 이 30개, 속도비 1:30, 두 축이 직각)
#
# 틀 구멍(Studio 부품 자료 64179 로 확인): 눕힌 5×7 틀에서 위아래로 뚫린(세로) 구멍은
#   긴 변(왼변·오른변) 1·3·5·7번과 네 모서리뿐이다. 긴 변 2·4·6번은 x 방향, 짧은 변(아랫변·윗변) 2·3·4번은 y 방향 옆 구멍.
# 그래서
#   웜 기어 축(세로) = 오른변 3번 (32, 16) — 세로 구멍
#   웜 축(y 방향, 높이 12) = x 16. 앞·뒤 T 빔의 기둥 맨 위 구멍이 받친다.
#   T 빔은 가로대 양끝 구멍을 아랫변(윗변) 2·4번 옆 구멍에 핀으로 꽂는다. 옆 구멍은 틀 두께 가운데(z −4)라
#   T 빔 기둥의 두 칸 위 구멍이 꼭 z 12(= 웜 축 높이)에 온다.
# 틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48, 틀 윗면 z = 0(LDraw 틀 두께 8 → 밑면 z −8). 앞 = 아랫변 쪽(−y).
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 31
NAME = "웜과 웜기어"

FR_T = 8.0                     # 틀 두께(LDraw 20 LDU)
WHEEL_C = (32.0, 16.0)         # 웜 기어 축 = 오른변 3번(세로 구멍)
WORM_C = (16.0, 16.0)          # 웜 가운데(웜 축은 y 방향, x 16)
ZW = 12.0                      # 웜 축 높이(틀 윗면에서)
BUSH = 8.0                     # 부시 길이
HB = 4.0                       # 반 부시 길이
GW = 8.0                       # 12이 기어 두께
WZ0 = BUSH                     # 웜 기어 아랫면(틀 윗면 위 부시 하나)
DZ = ZW - (WZ0 + T / 2)        # 웜 축이 웜 기어 가운데 면보다 높은 만큼(0.1)
FEET = 8.0                     # 핀 발이 틀 밑으로 나온 길이(핀 16 의 반)
FLOOR = -FR_T - FEET           # 바닥 z −16
MU = 0.3                       # 출력 플라스틱끼리 마찰 계수(어림)
CORNERS = [(0.0, 0.0), (32.0, 0.0), (0.0, 48.0), (32.0, 48.0)]
TB_Y = {"앞": (-12.0, -4.0), "뒤": (52.0, 60.0)}   # T 빔이 차지하는 y(틀 바깥, 짧은 변에 붙음)
TB_PIN_X = (8.0, 24.0)         # T 빔 가로대 양끝 구멍 = 짧은 변 2·4번
TB_ZBAR = -FR_T / 2            # 옆 구멍 높이 = 가로대 높이(−4)
# 웜 축(11칸 축) 위 차례(앞 → 뒤, y 구간)
WORM_Y = (WORM_C[1] - CM.WM_LEN / 2, WORM_C[1] + CM.WM_LEN / 2)   # 8.2 ~ 23.8
STACK = [("gear12", -24.0, -16.0), ("half_bush", -16.0, -12.0), ("tbeam", -12.0, -4.0), ("bush", -4.0, 4.0),
         ("half_bush", 4.0, 8.0), ("worm", *WORM_Y), ("bush", WORM_Y[1], WORM_Y[1] + BUSH),
         ("tbeam", 52.0, 60.0), ("half_bush", 60.0, 64.0)]
AX11 = (-24.0, 64.0)           # 11칸 축(88)
# 웜 기어 축(5칸 축) 위 차례(아래 → 위, z 구간)
WSTACK = [("half_bush", -FR_T - HB, -FR_T), ("frame", -FR_T, 0.0), ("bush", 0.0, BUSH),
          ("wheel", WZ0, WZ0 + T), ("bush", WZ0 + T, WZ0 + T + BUSH)]
AX5 = (-FR_T - HB, -FR_T - HB + 5 * STUD)      # −12 ~ 28
R_RING = {"bush": 3.6, "half_bush": 3.6, "gear12": 6.8}   # Studio 부품 자료 바깥 반지름(18·18·34 LDU 지름)


def _load(name):
    m = trimesh.load(os.path.join(STL_DIR, name))
    return mf.Manifold(mf.Mesh(vert_properties=np.asarray(m.vertices, dtype=np.float32),
                               tri_verts=np.asarray(m.faces, dtype=np.uint32)))


@lru_cache(None)
def wheel_solid():
    """공용 903 웜 기어(가운데 원점, z 0~7.8). 뽑아 둔 STL 이 있으면 그것을 읽는다(새로 깎으면 30초)"""
    try:
        return _load("903-worm-wheel.stl")
    except Exception:
        return CM.worm_wheel()


def _turn(m):
    """common 의 웜·웜 기어 짝(웜 기어 축 원점, 웜이 +y 쪽, 웜 축 x 방향)을 z 축 둘레 90° 돌림
    → 웜이 웜 기어의 −x 쪽, 웜 축 y 방향(돌림이라 거울이 아님, 물림은 그대로)"""
    return m.rotate((0, 0, 90))


def worm_at(phi):
    """웜(φ 돌린 것)을 조립 자리에: 축 y 방향, (x 16, z 12), 가운데 y 16"""
    return _turn(CM.worm_place(CM.worm_full(), phi)).translate((WHEEL_C[0], WHEEL_C[1], WZ0 + DZ))


def wheel_at(psi):
    return _turn(wheel_solid().rotate((0, 0, psi))).translate((WHEEL_C[0], WHEEL_C[1], WZ0))


PARTS = []   # 새로 뽑는 부품 없음(공용 903 만 씀)

GUIDE = dict(
    principle="웜은 한 줄 나사예요. 웜이 한 바퀴 돌면 나사산이 웜 기어의 이를 꼭 하나만 밀어요. 그래서 이가 20개인 웜 기어는 웜 20바퀴에 겨우 한 바퀴 돌아요. "
              "느려지는 대신 힘은 세지고, 두 축은 서로 직각이에요. 거꾸로 웜 기어를 돌려서는 웜을 돌릴 수 없어요.",
    lego=[("frame5x7", 1, "바닥에 눕힘"), ("pin", 8, "발 4, T 빔 4"), ("tbeam_dark", 2, "웜 축 받침"),
          ("axle5", 1, "웜 기어 축"), ("axle11", 1, "웜 축"), ("bush", 4), ("half_bush", 4), ("gear12", 1, "웜 손잡이")],
    steps=[
        "5×7 틀(검정)을 바닥에 눕히고 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요. 짧은 변(앞쪽이 아랫변) 구멍은 왼쪽부터 1~5번, 긴 변(왼변·오른변) 구멍은 앞쪽부터 1~7번이에요.",
        "아랫변 2번·4번 옆 구멍에 핀을 앞에서 꽂고, T 빔(검정)의 가로대 양끝 구멍을 끼워 기둥이 위로 서게 해요. 윗변 2번·4번에도 똑같이 T 빔을 하나 더 달아요.",
        "5칸 축(연회색)에 반 부시(노랑)를 끼우고 틀 아래에서 오른변 3번 구멍에 꽂아요. 위로 부시(연회색) → 903 웜 기어 → 부시를 끼워요.",
        "11칸 축(노랑)을 앞 T 빔 기둥 맨 위 구멍에 앞에서 꽂고, 부시 → 반 부시 → 903 웜(반쪽 두 조각을 붙인 것) → 부시 차례로 꿰어 뒤 T 빔 맨 위 구멍까지 밀어요. 웜이 웜 기어 이에 물려요.",
        "11칸 축 뒤 끝에 반 부시를, 앞 끝에 반 부시와 12이 기어(검정) 손잡이를 끼워요.",
        "웜 기어의 이 하나에 펜으로 점을 찍고, 손잡이를 한 바퀴씩 돌리며 점이 몇 칸 가는지 세어 봐요. 20바퀴면 점이 제자리로 와요.",
    ],
    ask=["손잡이(웜)를 10바퀴 돌리면 웜 기어는 몇 도 돌까요? 웜 기어가 한 바퀴 돌려면 손잡이를 몇 바퀴 돌려야 할까요?",
         "손잡이를 놓고 웜 기어를 손가락으로 돌려 보세요. 웜이 돌아가나요? 왜 그럴까요?"],
    note="새로 뽑을 것은 없어요. 공용 903 웜(반쪽 두 조각을 붙임)과 웜 기어를 뽑아 써요. 틀 구멍은 모두 위아래로 뚫린 것이 아니에요. "
         "긴 변 1·3·5·7번과 모서리만 위아래로 뚫려 있고, 짧은 변 2·3·4번은 앞뒤로 뚫린 옆 구멍이에요.",
    common=["903"],
    simplify=["책의 웜 기어는 이가 30개(웜 30바퀴에 한 바퀴)지만 공용 903 웜 기어는 이가 20개예요. 웜 한 바퀴에 이 하나씩 도는 것은 같아요.",
              "책 그림의 웜은 왼나사이고 웜 기어 위에 얹혀 있지만, 공용 903 웜은 오른나사이고 틀 위에 웜과 웜 기어가 나란히 눕혀 있어요. 그래서 도는 방향이 책과 반대일 수 있어요.",
              "책에는 웜 축을 받치는 축받이가 그려져 있지 않아요. 여기서는 T 빔 두 개의 기둥 구멍이 웜 축을 받쳐요."],
)


# ═════════════ 계산 ═════════════
def lock_numbers():
    lead = math.radians(CM.WM_LEAD_DEG)
    phi_f = math.atan(MU / math.cos(math.radians(20)))    # 이 비탈(20°)이 있어 마찰각이 조금 커진다
    eff_fwd = math.tan(lead) / math.tan(lead + phi_f)
    return math.degrees(lead), math.degrees(phi_f), eff_fwd


def frame_hole(x, y):
    """눕힌 5×7 틀(64179)의 구멍 방향: 'z'(세로) / 'x' / 'y'(옆 구멍) / None(구멍 없음)"""
    i, j = x / STUD, y / STUD
    if abs(i - round(i)) > 1e-6 or abs(j - round(j)) > 1e-6:
        return None
    i, j = int(round(i)), int(round(j))
    if not (0 <= i <= 4 and 0 <= j <= 6):
        return None
    if i in (0, 4):                       # 긴 변(모서리 포함): 홀수 번(j 짝수)이 세로
        return "z" if j % 2 == 0 else "x"
    if j in (0, 6):                       # 짧은 변 2·3·4번
        return "y"
    return None


def inserts():
    """틀 구멍에 꽂는 것: (이름, (x, y), 꽂는 방향)"""
    out = [(f"발 핀 {c}", c, "z") for c in CORNERS]
    out.append(("5칸 축(웜 기어)", WHEEL_C, "z"))
    for side, y in (("앞", 0.0), ("뒤", 48.0)):
        out += [(f"{side} T 빔 핀 x{x:.0f}", (x, y), "y") for x in TB_PIN_X]
    return out


# ── 상자 부품을 단순한 입체로(겹침 검사용) ──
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
            d = frame_hole(x, y)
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
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0, y1, 0)))   # (u, v, w) → (u, y1 − w, v)


@lru_cache(None)
def lego_solids():
    """[(이름, 입체)] — 축은 반지름 2.4 원기둥, 부시·반 부시·기어는 축 구멍(2.45)이 뚫린 관"""
    out = [("틀", frame_solid())]
    for c in CORNERS:
        out.append((f"발 핀 {c}", _cyl((*c, 0), "z", -FR_T - FEET, 0.0, 2.4)))
    for side, (y0, y1) in TB_Y.items():
        out.append((f"{side} T 빔", tbeam_solid(y0, y1)))
        yi = y1 if side == "앞" else y0            # 틀과 맞닿는 면
        for x in TB_PIN_X:
            out.append((f"{side} T 빔 핀 x{x:.0f}", _cyl((x, 0, TB_ZBAR), "y", yi - 8, yi + 8, 2.4)))
    out.append(("5칸 축", _cyl((*WHEEL_C, 0), "z", *AX5, 2.4)))
    for k, z0, z1 in WSTACK:
        if k in R_RING:
            out.append((f"웜 기어 축 {k} z{z0:.0f}", _cyl((*WHEEL_C, 0), "z", z0, z1, R_RING[k], 2.45)))
    out.append(("11칸 축", _cyl((WORM_C[0], 0, ZW), "y", *AX11, 2.4)))
    for k, y0, y1 in STACK:
        if k in R_RING:
            out.append((f"웜 축 {k} y{y0:.0f}", _cyl((WORM_C[0], 0, ZW), "y", y0, y1, R_RING[k], 2.45)))
    return out


ALLOWED = {("11칸 축", "903 웜"), ("5칸 축", "903 웜 기어")}   # 축이 제 십자 구멍에 들어간 것


def overlaps():
    sol = lego_solids() + [("903 웜", worm_at(0.0)), ("903 웜 기어", wheel_at(0.0))]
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
            d = frame_hole(x, y)
            if d in ("x", "y"):
                f.lego(Point(x, y).buffer(2.45, 24), "frame5x7", 1.0, 0.6)
                if d == "x":
                    f.line(x - 3.4, y, x + 3.4, y, "dim")
                else:
                    f.line(x, y - 3.4, x, y + 3.4, "dim")


def _top_scene(f, phi=0.0):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.lego(fr, "frame5x7", 0.95)
    _side_hole_marks(f)
    for y0, y1 in TB_Y.values():
        f.lego(box(4.4, y0, 27.6, y1), "tbeam_dark", 1.0, 0.9)
    for x in TB_PIN_X:
        for yy in (-4.0, 52.0):
            f.lego(box(x - 2.4, yy - 1.2, x + 2.4, yy + 1.2), "pin", 1.0, 0.6)
    f.printed(mv(rot(wheel_plan(), 90 + phi / CM.WM_Z), *WHEEL_C))
    f.lego(box(WORM_C[0] - 2.4, AX11[0], WORM_C[0] + 2.4, AX11[1]), "axle11", 1.0, 0.8)
    for k, y0, y1 in STACK:
        if k in ("bush", "half_bush"):
            f.lego(box(WORM_C[0] - 3.6, y0, WORM_C[0] + 3.6, y1), k, 1.0, 0.8)
        elif k == "gear12":
            f.lego(box(WORM_C[0] - 6.8, y0, WORM_C[0] + 6.8, y1), k, 1.0, 0.9)
    sil = man_project(worm_at(phi))
    f.printed(sil, 1.0, "hp2")
    for x, y in CORNERS:
        f.pin(x, y)
    f.lego(Point(*WHEEL_C).buffer(3.6, 32), "bush", 1.0, 0.8)
    f.axle(*WHEEL_C, 0, key="axle5")
    hole_numbers(f, bot, dy=-14.0)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)
    hole_numbers(f, right, dx=15.0, dy=-1.0)


def _side_scene(f):
    """오른쪽 옆에서 본 모습: 가로 = y(앞이 왼쪽), 세로 z(틀 윗면 0). 웜 기어(가장 가까움)는 점선 윤곽만"""
    f.lego(box(-4, -FR_T, 52, 0), "frame5x7", 0.95)
    for y in (0.0, 48.0):
        f.lego(box(y - 2.4, FLOOR, y + 2.4, -FR_T), "pin", 1.0, 0.8)
    for y0, y1 in TB_Y.values():
        f.lego(box(y0, TB_ZBAR - 3.6, y1, ZW + 3.6), "tbeam_dark", 1.0, 0.9)
    f.lego(box(AX11[0], ZW - 2.4, AX11[1], ZW + 2.4), "axle11", 1.0, 0.8)
    for k, y0, y1 in STACK:
        if k in ("bush", "half_bush", "gear12"):
            r = R_RING[k]
            f.lego(box(y0, ZW - r, y1, ZW + r), k, 1.0, 0.8)
    f.printed(box(WORM_Y[0], ZW - CM.WM_RP - CM.WM_M, WORM_Y[1], ZW + CM.WM_RP + CM.WM_M), 1.0, "hp2")
    wy = WHEEL_C[1]
    f.path(box(wy - 2.4, AX5[0], wy + 2.4, AX5[1]), "none", "#5b6064", 0.9, dash="3 2")
    f.path(box(wy - CM.WHEEL_RA, WZ0, wy + CM.WHEEL_RA, WZ0 + T), "none", LC.PRINT_STROKE, 1.0, dash="3 2")


def draw():
    out = []
    f = Fig(860, 560)
    f.text(20, 32, "031 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 903 웜·웜 기어)", "h", "start", px=True)
    f.at(170, 210, 5.4)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.dimension(-CM.WHEEL_RA, 13.5, CM.WHEEL_RA, 13.5, f"Ø{2 * CM.WHEEL_RA:.0f}", (0, -6))
    f.text(0, -15.5, "903 웜 기어: 이 20개, 십자 구멍", "t")
    f.text(0, -19.8, "공용 903 — 1개", "s")
    f.at(470, 210, 5.4)
    side = man_project(CM.worm_full().rotate((0, 90, 0)))
    x0, y0, x1, y1 = side.bounds
    f.printed(mv(side, -(x0 + x1) / 2, -(y0 + y1) / 2), 1.0, "hp2")
    f.dimension(-CM.WM_LEN / 2, 9.5, CM.WM_LEN / 2, 9.5, f"{CM.WM_LEN:.1f}", (0, -6))
    f.text(0, -15.5, f"903 웜: 한 줄 오른나사, 피치 {CM.WM_P:.2f}", "t")
    f.text(0, -19.8, "공용 903 — 반쪽 두 조각을 붙여 한 벌", "s")
    f.at(740, 210, 4.2)
    f.lego(box(-11.6, -3.6, 11.6, 3.6), "tbeam_dark", 1.0)
    f.lego(box(-3.6, -3.6, 3.6, 19.6), "tbeam_dark", 1.0)
    for x, z in ((-8, 0), (0, 0), (8, 0), (0, 8), (0, 16)):
        f.path(Point(x, z).buffer(2.4, 24), "#ffffff", "#000000", 0.8)
    f.text(0, -11, "T 빔(검정)을 세운 모습", "s")
    f.text(0, -15.5, "가로대 → 틀 옆 구멍, 맨 위 구멍 → 웜 축", "s")
    notes(f, 360, ["축 사이 16 mm(= 2칸): 웜 피치 반지름 6 + 웜 기어 피치 반지름 10.",
                   "웜 한 바퀴 = 나사산이 한 피치(3.14 mm) 밀림 = 웜 기어 이 하나 = 18°.",
                   "틀 옆 구멍은 틀 두께 가운데(윗면에서 4 mm 아래)라, 거기 꽂은 T 빔의 맨 위 구멍이",
                   "두 칸(16 mm) 위 = 틀 윗면에서 12 mm 높이에 와요. 웜 축이 이 높이를 지나요.",
                   "웜 기어는 틀 위 부시(8 mm) 위에 얹혀 가운데 높이가 11.9 mm 예요(웜 축과 0.1 mm 차이).",
                   "모두 이미 있는 STL 이에요. 이 번호만을 위해 새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("031-parts.svg", "031 웜과 웜기어 부품 그림"))

    f = Fig(900, 1210)
    f.text(20, 32, "031 조립 — 위: 위에서 본 모습(틀은 바닥에 눕힘, 앞 = 아랫변), 아래: 오른쪽 옆에서 본 모습", "h", "start", px=True)
    f.at(300, 440, 5.2)
    _top_scene(f)
    f.label(WHEEL_C[0] + 8, WHEEL_C[1] + 6, 56, 34, "903 웜 기어(이 20개)", "start")
    f.label(WHEEL_C[0], WHEEL_C[1], 56, 20, "웜 기어 축 = 오른변 3번(세로 구멍)", "start")
    f.label(WORM_C[0] - 5, WORM_C[1] + 4, -14, 26, "903 웜", "end")
    f.label(8, 56, -14, 62, "뒤 T 빔: 윗변 2·4번 옆 구멍", "end")
    f.label(8, -8, -14, -6, "앞 T 빔: 아랫변 2·4번 옆 구멍", "end")
    f.label(WORM_C[0] + 6.8, -20, 56, -20, "12이 기어 손잡이", "start")
    f.label(WORM_C[0] + 2.4, 40, 56, 46, "11칸 축(웜 축)", "start")
    f.label(32, 48, 56, 58, "발: 네 모서리 핀(아래로)", "start")
    f.at(330, 790, 4.4)
    _side_scene(f)
    f.label(WORM_C[1], ZW + 7, 10, 36, "903 웜", "start")
    f.label(-8, ZW + 3.6, -18, 30, "앞 T 빔", "end")
    f.label(56, ZW + 3.6, 66, 30, "뒤 T 빔", "start")
    f.label(-20, ZW - 6.8, -30, -6, "12이 기어 손잡이", "end")
    f.label(WHEEL_C[1] + CM.WHEEL_RA, WZ0 + T / 2, 40, 24, "웜 기어(점선, 가장 앞)", "start")
    f.label(0, ZW - 3.6, 0, -24, "부시 + 반 부시", "middle")
    f.label(27.8, ZW - 3.6, 30, -24, "부시", "middle")
    y = notes(f, 935, ["웜 기어 축(5칸 축) 차례(아래 → 위): 반 부시 → 틀 오른변 3번 → 부시 → 903 웜 기어 → 부시.",
                       "웜 축(11칸 축) 차례(앞 → 뒤): 12이 기어 → 반 부시 → 앞 T 빔 → 부시 → 반 부시 → 903 웜 → 부시 → (빈 곳) → 뒤 T 빔 → 반 부시.",
                       "틀의 ○ 는 위아래로 뚫린 구멍, 선이 그어진 것은 옆으로 뚫린 구멍이에요. 손잡이 1바퀴에 웜 기어는 18°."])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "903 웜 반쪽", "한 벌(공용)", man_project(CM.worm_halves())), ("print", "903 웜 기어", "1개(공용)", wheel_plan())])
    out.append(f.save("031-assembly.svg", "031 웜과 웜기어 조립 그림"))
    return out


def check():
    phis = list(range(0, 360, 30))
    ov = max((worm_at(p) ^ wheel_at(p / CM.WM_Z)).volume() for p in phis)
    wrong = (worm_at(90.0) ^ wheel_at(-90.0 / CM.WM_Z)).volume()
    lead, phif, eff = lock_numbers()
    ins = inserts()
    bad_hole = [f"{n} {c}: 틀 구멍 {frame_hole(*c)} ≠ {d}" for n, c, d in ins if frame_hole(*c) != d]
    bad_ov, worst, nsol = overlaps()
    dist = math.hypot(WHEEL_C[0] - WORM_C[0], WHEEL_C[1] - WORM_C[1])
    tb_hole_z = TB_ZBAR + 2 * STUD
    ax11_need = STACK[-1][2] - STACK[0][1]
    ax5_top = WSTACK[-1][2]
    gear_floor = ZW - R_RING["gear12"] - FLOOR
    gear_frame = -4.0 - STACK[0][2]           # 손잡이 뒷면 ~ 틀 앞면(y −4)
    ear = [(k, a, b) for k, a, b in STACK]
    seq_ok = all(abs(ear[i][2] - ear[i + 1][1]) < 0.25 or ear[i][0] == "bush" and ear[i + 1][0] == "tbeam" for i in range(len(ear) - 1))
    wseq_ok = all(abs(WSTACK[i][2] - WSTACK[i + 1][1]) < 1e-9 for i in range(len(WSTACK) - 1))
    wheel_tb = min(Point(*WHEEL_C).distance(box(4.4, y0, 27.6, y1)) for y0, y1 in TB_Y.values()) - CM.WHEEL_RA
    return [
        ("속도비: 웜 1바퀴에 웜 기어 이 하나", abs(360 / CM.WM_Z - 18) < 1e-9, f"웜 1바퀴 → {360 / CM.WM_Z:.0f}°, 웜 20바퀴 → 1바퀴 (20 : 1)"),
        ("903 웜 ↔ 웜 기어 겹침 0(웜 30° 마다 한 바퀴)", ov < 0.05, f"가장 많이 겹칠 때 {ov:.3f} mm³ (웜 축이 기어 가운데보다 {DZ:.1f} mm 높음)"),
        ("실제로 맞물림(반대로 돌리면 파고듦)", wrong > 2, f"{wrong:.1f} mm³"),
        ("웜 축 ~ 웜 기어 축 거리 = 16 mm", abs(dist - CM.WM_A) < 1e-9, f"{dist:.1f} mm (웜 x {WORM_C[0]:.0f}, 웜 기어 축 x {WHEEL_C[0]:.0f})"),
        ("T 빔 맨 위 구멍 높이 = 웜 축 높이", abs(tb_hole_z - ZW) < 1e-9,
         f"옆 구멍 z {TB_ZBAR:.0f} + 두 칸 16 = {tb_hole_z:.0f} = 웜 축 {ZW:.0f}"),
        ("세로로 꽂는 축·핀은 세로 구멍에만, 옆 핀은 그 방향 옆 구멍에만", not bad_hole,
         "; ".join(bad_hole) if bad_hole else f"{len(ins)}곳 모두 맞음(발 핀 4·5칸 축 → 세로, T 빔 핀 4 → 짧은 변 y 방향 옆 구멍)"),
        ("핀·축·부시·T 빔·틀·웜·웜 기어끼리 겹치지 않음", not bad_ov,
         ("; ".join(bad_ov[:6])) if bad_ov else f"입체 {nsol}개 짝마다 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("T 빔 핀: 반은 T 빔, 반은 틀 변 속", abs(16.0 / 2 - (TB_Y['앞'][1] - TB_Y['앞'][0])) < 1e-9 and abs(16.0 / 2 - FR_T) < 1e-9,
         "핀 16 = T 빔 두께 8 + 틀 변 폭 8"),
        ("웜 축 위 차례가 빈틈 없이 이어짐", seq_ok and WORM_Y[0] - 8.0 >= 0.1,
         f"앞 T 빔 ~ 웜: 부시 8 + 반 부시 4 = 12 (빈 곳 {WORM_Y[0] - 8.0:.1f} mm)"),
        ("11칸 축 길이", ax11_need <= 11 * STUD, f"손잡이 앞면 ~ 뒤 반 부시 끝 {ax11_need:.0f} ≤ {11 * STUD:.0f} mm"),
        ("5칸 축 길이(위 부시까지)", wseq_ok and ax5_top <= AX5[1] and AX5[1] - AX5[0] <= 5 * STUD,
         f"축 z {AX5[0]:.0f} ~ {AX5[1]:.0f}, 위 부시 끝 {ax5_top:.1f}"),
        ("발 높이 > 틀 아래 반 부시", FEET > HB + 0.5, f"핀 발 {FEET:.0f} mm, 반 부시 {HB:.0f} mm"),
        ("손잡이가 바닥·틀에 안 닿음", gear_floor > 3 and gear_frame > 3,
         f"12이 기어 아래 끝 ~ 바닥 {gear_floor:.1f} mm, 손잡이 ~ 틀 앞면 {gear_frame:.0f} mm"),
        ("웜 기어 ↔ T 빔 틈", wheel_tb >= 1.5, f"{wheel_tb:.1f} mm"),
        ("거꾸로 돌릴 수 없음(웜 기어로 웜을 못 돌림)", lead < phif,
         f"웜 리드각 {lead:.2f}° < 마찰각 {phif:.1f}°(마찰 계수 {MU} 어림) → 웜 기어 쪽에서 밀면 미끄러지지 않고 걸려요"),
        ("웜으로 돌릴 때 힘 전달 효율(어림)", 0.1 < eff < 0.5, f"약 {eff * 100:.0f}% — 20배 느려지고 힘은 약 {20 * eff:.0f}배"),
    ]
