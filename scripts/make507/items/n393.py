# 393 렌즈 연마 장치 — 세로 축을 돌리면 굽은 팔이 컵을 렌즈 둘레로 끌고 돈다. 컵은 렌즈와 같은 중심의 구면이라 늘 렌즈에 붙어 있고,
# 공 이음으로 달려 있어 자기 축으로는 마음대로 돈다. 렌즈와의 마찰이 컵이 자기 축으로 도는 것을 막으면, 컵은 팔에 대해 한 바퀴마다
# −360°·cos β 돌아 공전 한 바퀴마다 360°·(1 − cos β) 씩 비켜 간다 → 컵의 한 점이 렌즈 위에 꽃잎 무늬를 그리며 같은 곳을 되풀이해 닦지 않는다.
# 설계표: docs/mm507-sheets/393.md (cos β = 17/18, β = 19.19°, 공전 18 바퀴에 무늬가 닫힘, 표시점 극각 40°)
# 여기서는: 공 이음 = 공용 907 유니버설 조인트 + 컵의 막힌 둥근 구멍(아래 갈래 축이 컵 안에서 마음대로 돎),
#   굽은 팔 = 출력한 「팔」(십자 구멍 둘, 21.0 mm), 렌즈 = 출력한 「렌즈 받침」(반지름 36 구면 덮개, 안내 축 두 개에 끼움), 컵 = 출력.
# 틀: 7×11 틀 두 개를 짧은 변이 아래로 가게 세워 기둥으로(x = 0, 72). 틀 좌표: 가로 y 0~48(구멍 1~7번), 세로 z 0~80(1~11번).
#   위 안내 축 = 윗변 3·5번(y 16·32, z 80) — 「축 받침」이 세로 축(y 24)을 받침, 아래 안내 축 = 왼변·오른변 1번(맨 아래 모서리, y 0·48, z 0) — 렌즈 받침.
#   (2026-12-10 고침: 전에는 아래 안내 축이 왼변·오른변 2번(z 8)이었는데, 7×11 틀의 긴 변 짝수 번은 변을 따라 뚫린 옆 구멍이라 틀 면을 가로지르는 축을 꽂을 수 없다
#    — holes.py. 맨 아래 모서리 구멍(틀 면에 수직)으로 내리고, 렌즈 받침 바탕을 탁자(z −4)까지 늘려 두 축이 아래가 트인 홈에 들어가게 했다.
#    렌즈 덮개 높이(HOLD_Z1)는 그대로라 컵·907·팔·축 받침은 바뀌지 않는다.)
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 393
NAME = "렌즈 연마 장치"

COSB = 17.0 / 18.0
BETA = math.degrees(math.acos(COSB))          # 19.19°
SB = math.sin(math.radians(BETA))
LX = 72.0                                      # 오른쪽 기둥 x
XC, YC = LX / 2, 24.0                          # 세로 축(위에서 본 자리)
RL = 36.0                                      # 렌즈 구면 반지름
GAP = 0.3                                      # 컵 ~ 렌즈 틈(연마재)
RAILS_T = [(16.0, 80.0), (32.0, 80.0)]         # 위 안내 축(y, z)
RAILS_B = [(0.0, 0.0), (48.0, 0.0)]            # 아래 안내 축 = 왼변·오른변 1번(맨 아래 모서리 구멍, 틀 면에 수직)
FLOOR_Z = -4.0                                 # 탁자 = 세운 틀 아랫변 바깥면
HOLD_Z1 = 13.8                                 # 렌즈 받침 바탕 윗면
LENS_A = 22.0                                  # 렌즈 덮개 밑 반지름
ZO = HOLD_Z1 - math.sqrt(RL ** 2 - LENS_A ** 2)   # 구 중심 높이 −14.7
CUP_R = 11.0                                   # 컵 반지름(컵 축에서)
CUP_T = 9.5                                    # 컵 가운데 두께
CUP_TOP = RL + GAP + CUP_T                     # 구 중심 ~ 컵 윗면 45.8
HOLE_D = 7.5                                   # 컵 막힌 구멍 깊이(2칸 축은 바닥에서 0.5 띄움)
ZC = CM.UJ_HUB + CM.UJ_UP                      # 갈래 허브 바깥면 ~ 십자 중심 17.8
DJ = CUP_TOP + 0.2 + ZC                        # 구 중심 ~ 십자 중심 63.8
E = DJ * SB                                    # 팔 길이(세로 축 ~ 비킨 축) 21.0
ZB = ZO + DJ * COSB                            # 십자 중심 높이 46.5
ARM_Z0 = ZB + ZC + 0.2                         # 팔 아랫면(위 갈래 허브 위)
BLK_Z = (RAILS_T[0][1] - 4.6, RAILS_T[0][1] + P.PIN_D / 2 * math.sqrt(2) + 2.1)   # 축 받침 높이
BLK_L = 24.0
HOLD_L = 48.0
HB_ = 4.0
MARK_POLAR = 14.0                              # 표시점(컵 테 가까이, 컵 축에서 14°)


def _v(a):
    return np.asarray(a, dtype=float)


def _unit(a):
    a = _v(a)
    return a / np.linalg.norm(a)


def OC():
    return _v((XC, YC, ZO))


# ═════════════ 움직임 ═════════════
def Rz(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def Ry(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def cup_rot(phi):
    """컵 자세: 팔과 함께 φ 돌고(R_z), β 기울고(R_y), 컵 축으로 −φ·cos β(렌즈 마찰로 컵 축 방향 빠르기 0)"""
    return Rz(phi) @ Ry(BETA) @ Rz(-phi * COSB)


def cup_axis(phi):
    return cup_rot(phi) @ _v((0, 0, 1))


def joint(phi):
    return OC() + DJ * cup_axis(phi)


def mark(phi, r=RL):
    v = _v((math.sin(math.radians(MARK_POLAR)), 0, math.cos(math.radians(MARK_POLAR))))
    return OC() + r * (cup_rot(phi) @ v)


def spin_along_axis(phi, h=0.01):
    """컵의 각속도를 컵 축에 내린 성분(0 이어야 함) — 수치 미분"""
    R0, R1 = cup_rot(phi - h), cup_rot(phi + h)
    W = (R1 - R0) / (2 * math.radians(h)) @ cup_rot(phi).T
    w = _v((W[2, 1], W[0, 2], W[1, 0]))
    return float(w @ cup_axis(phi))


# ═════════════ 3D 자리 ═════════════
def _R(ex, ey, ez):
    return [[ex[0], ey[0], ez[0]], [ex[1], ey[1], ez[1]], [ex[2], ey[2], ez[2]]]


@lru_cache(None)
def _yoke():
    return CM.yoke()


@lru_cache(None)
def _spider():
    return CM.spider()


def place_yoke(J, out, pin):
    ez = -_unit(out)
    ex = _unit(pin - (pin @ ez) * ez)
    ey = np.cross(ez, ex)
    return _yoke().translate((0, 0, -ZC)).transform(CM.mat(_R(ex, ey, ez), tuple(J)))


def place_spider(J, p, q):
    ex, ey = _unit(p), _unit(q)
    return _spider().translate((0, 0, -CM.SP_TH / 2)).transform(CM.mat(_R(ex, ey, np.cross(ex, ey)), tuple(J)))


@lru_cache(None)
def cup_local():
    """컵(제 좌표: 구 중심 원점, 컵 축 z): 반지름 11 원기둥에서 렌즈 구(30.3)를 파냄, 윗면 평평, 막힌 구멍"""
    z0 = math.sqrt((RL + GAP) ** 2 - CUP_R ** 2) - 0.5
    cyl = mf.Manifold.cylinder(CUP_TOP - z0, CUP_R, CUP_R, 96).translate((0, 0, z0))
    sph = mf.Manifold.sphere(RL + GAP, 160)
    hole = mf.Manifold.cylinder(HOLE_D + 1, P.PIN_D / 2, P.PIN_D / 2, 48).translate((0, 0, CUP_TOP - HOLE_D))
    return cyl - sph - hole


def solids(phi):
    a = cup_axis(phi)
    J = joint(phi)
    z = _v((0, 0, 1))
    p_up = _v((-math.sin(math.radians(phi)), math.cos(math.radians(phi)), 0))
    q = _unit(np.cross(p_up, a))
    cup = cup_local().transform(CM.mat(cup_rot(phi).tolist(), tuple(OC())))
    return dict(y_up=place_yoke(J, z, p_up), sp=place_spider(J, p_up, q), y_low=place_yoke(J, -a, q), cup=cup)


# ═════════════ 출력 부품 ═════════════
def _teardrop(r):
    s = r / math.sqrt(2)
    return unary_union([Point(0, 0).buffer(r, 48), Polygon([(-s, s), (0, r * math.sqrt(2)), (s, s), (0, 0)])])


def _rail_block(sec_yz, x0, x1):
    m = CM.cross_section(sec_yz).extrude(x1 - x0)
    return m.transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]], (x0, 0, 0)))


@lru_cache(None)
def block_section():
    g = box(RAILS_T[0][0] - 4.6, BLK_Z[0], RAILS_T[1][0] + 4.6, BLK_Z[1])
    return g.difference(unary_union([mv(_teardrop(P.PIN_D / 2), y, z) for y, z in RAILS_T]))


def top_block():
    m = _rail_block(block_section(), XC - BLK_L / 2, XC + BLK_L / 2)
    return m - CM.prism(P.round_hole(XC, YC), BLK_Z[0] - 1, BLK_Z[1] + 1)


@lru_cache(None)
def holder_section():
    """렌즈 받침 바탕 단면(안내 축 방향에서 본 y-z): 탁자(z −4)에 닿고, 두 안내 축은 아래가 트인 홈(위는 물방울 천장)에 들어간다"""
    g = box(RAILS_B[0][0] - 4.6, FLOOR_Z, RAILS_B[1][0] + 4.6, HOLD_Z1)
    slots = [mv(_teardrop(P.PIN_D / 2), y, z).union(box(y - P.PIN_D / 2, FLOOR_Z - 1, y + P.PIN_D / 2, z)) for y, z in RAILS_B]
    return g.difference(unary_union(slots))


def holder_wall():
    """렌즈 받침 바탕 살 두께: 아래가 트인 홈 ~ 옆면, 홈 천장(물방울 끝) ~ 윗면, 두 홈 사이 중 가장 얇은 곳"""
    x0, _, x1, _ = holder_section().bounds
    r = P.PIN_D / 2
    side = min(RAILS_B[0][0] - r - x0, x1 - (RAILS_B[1][0] + r))
    top = min(HOLD_Z1 - (z + r * math.sqrt(2)) for _, z in RAILS_B)
    between = RAILS_B[1][0] - RAILS_B[0][0] - 2 * r
    return min(side, top, between)


def lens_holder():
    base = _rail_block(holder_section(), XC - HOLD_L / 2, XC + HOLD_L / 2)
    dome = mf.Manifold.sphere(RL, 200).translate((XC, YC, ZO)) ^ mf.Manifold.cube((80, 80, 40)).translate((XC - 40, YC - 40, HOLD_Z1 - 0.5))
    return base + dome


@lru_cache(None)
def arm_plan():
    g = unary_union([Point(0, 0).buffer(5.6, 48), Point(E, 0).buffer(5.6, 48), box(0, -4.0, E, 4.0)])
    return g.difference(unary_union([P.cross_hole(0, 0), P.cross_hole(E, 0)]))


def _cup_make():
    m = cup_local().rotate((180, 0, 0))
    bb = m.bounding_box()
    return m.translate((0, 0, -bb[2]))


def _translate_to_floor(m, dx=0.0, dy=0.0):
    bb = m.bounding_box()
    return m.translate((dx, dy, -bb[2]))


PARTS = [
    dict(file="393-cup.stl", label="컵(구면 + 막힌 둥근 구멍)", count=1, make=_cup_make, probe=[]),
    dict(file="393-lens-holder.stl", label="렌즈 받침(구면 덮개 + 안내 축 구멍 2)", count=1,
         make=lambda: _translate_to_floor(lens_holder(), -XC, -YC), probe=[]),
    dict(file="393-top-block.stl", label="축 받침(세로 구멍 + 안내 축 구멍 2)", count=1,
         make=lambda: _translate_to_floor(top_block(), -XC, -YC), probe=[]),
    dict(file="393-arm.stl", label=f"굽은 팔(십자 구멍 둘, {E:.1f} mm)", count=1, make=lambda: CM.prism(arm_plan(), 0, T), probe=[(0.0, 0.0), (E, 0.0)]),
]

GUIDE = dict(
    principle="손잡이로 세로 축을 돌리면 굽은 팔이 컵을 렌즈 둘레로 끌고 돌아요. 컵 안쪽은 렌즈와 같은 중심의 구면이라 기울어진 채로 늘 렌즈에 붙어 있어요. "
              "컵은 공 이음(907 + 컵 안에서 도는 축)에 달려 있어서 자기 축으로는 마음대로 돌 수 있는데, 렌즈와의 마찰 때문에 그렇게 돌지 않으려 해요. "
              "그래서 팔이 한 바퀴 돌 때 컵은 팔에 대해 조금 덜 돌아(약 340°), 바퀴마다 20° 씩 비켜 가며 렌즈의 모든 곳을 고르게 닦아요.",
    lego=[("frame7x11", 2, "기둥(세움)"), ("axle11", 2, "위 안내 축"), ("axle12", 2, "아래 안내 축"), ("axle4", 1, "세로 축"),
          ("axle2", 2, "비킨 축·컵 축"), ("half_bush", 8), ("beam2", 1, "손잡이"), ("pin", 1, "손잡이 핀")],
    steps=[
        "7×11 틀(자홍) 두 개를 짧은 변이 아래로 가게 세워 마주 보게 놓아요(안쪽 면 사이 약 64 mm). 윗변 구멍은 1~7번, 왼변·오른변은 아래부터 1~11번이에요.",
        "12칸 축(빨강) 두 개를 왼변 1번·오른변 1번(맨 아래 모서리 구멍)에 꿰고, 렌즈 받침을 위에서 얹어 바닥의 두 홈에 축이 들어가게 해요. 11칸 축(노랑) 두 개는 윗변 3번·5번에 꿰면서 축 받침의 두 구멍을 지나게 해요. 축 양 끝(기둥 바깥)에 반 부시를 끼워요.",
        "907 조인트를 조립해요. 위 갈래에 2칸 축(비킨 축)을 꽂고 굽은 팔의 한쪽 십자 구멍에 끼워요. 아래 갈래에 다른 2칸 축을 꽂아요.",
        "4칸 축(검정)을 위에서 2칸 빔(손잡이, 핀 꽂음) → 축 받침 → 굽은 팔의 다른 십자 구멍 차례로 꽂아요(팔은 축 받침 밑).",
        "컵을 렌즈 위에 얹고 아래 갈래의 2칸 축을 컵 윗면 구멍에 넣어요(컵은 축 위에서 마음대로 돌아요). 컵 테에 펜으로 점을 찍고, 손잡이를 한 바퀴씩 돌리며 점이 어디를 가리키는지 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌리면 컵의 점은 처음보다 몇 도 비켜 있을까요? 몇 바퀴를 돌려야 점이 처음 자리로 돌아올까요?",
         "컵이 팔에 꽉 붙어 함께 돈다면(공 이음이 아니라면) 컵의 한 점은 렌즈 위의 어디를 닦을까요? 왜 이렇게 만들었을까요?"],
    note="컵은 평평한 윗면을 바닥에(오목한 면이 위로), 렌즈 받침·축 받침은 바닥면을 아래로, 팔은 눕혀 뽑아요. 가로 구멍은 위가 뾰족한 물방울 모양이라 지지대가 필요 없어요. 렌즈 받침 바닥의 두 홈은 아래가 트여 있어 안내 축 위에 얹기만 하면 돼요. 공용 907 한 벌을 써요.",
    common=["907"],
    simplify=["책의 공 이음 대신 공용 907 유니버설 조인트를 쓰고, 아래 갈래 축이 컵 구멍 안에서 마음대로 돌게 해 공 이음처럼 했어요.",
              f"책은 굽은 쇠붙이가 컵 꼭대기의 공에 닿아요. 여기서는 출력한 곧은 팔({E:.1f} mm) 끝의 비킨 축이 907 을 지나 컵을 끌어요. 컵 축이 늘 구 중심을 지나고 19.2° 기우는 것은 같아요.",
              "책의 손바퀴 대신 2칸 빔 손잡이, 판화에 없는 기둥·안내 축·축 받침을 더했어요. 렌즈는 출력한 구면 덮개예요.",
              "책의 컵은 렌즈를 거의 다 덮는 큰 컵(반각 48°)이지만, 여기서는 지름 22 mm 의 작은 컵이라 표시점도 컵 테 가까이(컵 축에서 14°)에 찍어요.",
              "컵이 자기 축으로 돌지 않는다(빠르기 0)는 것은 설계표의 가정이에요. 실제로는 마찰에 따라 비켜 가는 각이 조금 달라질 수 있어요."],
)


# ═════════════ 그림 ═════════════
FRONT = (-90.0, 0.0, 0.0)


def _fp(m):
    return man_project(m.rotate(FRONT))


def _front(f, phi):
    s = solids(phi)
    J = joint(phi)
    for x0 in (0.0, LX):
        f.lego(box(x0 - 3.9, -3.6, x0 + 3.9, 83.6), "frame7x11", 0.85, 0.9)
    for (y, z), key in ((RAILS_B[0], "axle12"), (RAILS_T[0], "axle11")):
        f.lego(box(-7.9, z - 2.4, LX + 7.9, z + 2.4), key, 1.0, 0.8)
    f.printed(_fp(lens_holder()), 0.9)
    f.printed(_fp(top_block()), 0.9)
    f.printed(_fp(s["cup"]), 1.0, "hp2")
    for k in ("y_low", "y_up"):
        f.printed(_fp(s[k]), 0.95, "hp2")
    f.printed(_fp(s["sp"]), 1.0)
    ox = XC + E * math.cos(math.radians(phi))
    f.lego(box(ox - 2.4, ZB + 10.0, ox + 2.4, ARM_Z0 + T), "axle2", 1.0, 0.8)
    f.printed(box(min(XC, ox) - 5.6, ARM_Z0, max(XC, ox) + 5.6, ARM_Z0 + T), 1.0)
    f.lego(box(XC - 2.4, ARM_Z0, XC + 2.4, BLK_Z[1] + 0.2 + T), "axle4", 1.0, 0.8)
    f.lego(box(XC - 3.6, BLK_Z[1] + 0.2, XC + 3.6 + STUD, BLK_Z[1] + 0.2 + T), "beam2", 1.0, 0.9)
    f.pin(XC + STUD, BLK_Z[1] + 0.2 + T / 2)
    m = mark(phi, RL + GAP + 0.1)
    f.path(Point(m[0], m[2]).buffer(1.3, 16), C["red"], C["red"], 0.5)


def _rosette(f, cx, cy, sc, turns=18):
    pts = []
    for i in range(int(turns * 360 / 2) + 1):
        m = mark(2.0 * i)
        pts.append((cx + (m[0] - XC) * sc, cy - (m[1] - YC) * sc))
    f.raw(f'<circle cx="{cx}" cy="{cy}" r="{LENS_A * sc:.1f}" fill="#f8fafc" stroke="#94a3b8"/>')
    f.raw(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="0.8"/>')
    first = [(cx + (mark(2.0 * i)[0] - XC) * sc, cy - (mark(2.0 * i)[1] - YC) * sc) for i in range(181)]
    f.raw(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in first)}" fill="none" stroke="{C["blue"]}" stroke-width="2"/>')
    for k in range(4):
        m = mark(360.0 * k)
        f.raw(f'<circle cx="{cx + (m[0] - XC) * sc:.1f}" cy="{cy - (m[1] - YC) * sc:.1f}" r="3" fill="{C["red"]}"/>')


def draw():
    out = []
    f = Fig(860, 600)
    f.text(20, 32, "393 뽑는 부품 — 컵, 렌즈 받침, 축 받침, 굽은 팔 (+ 공용 907 한 벌)", "h", "start", px=True)
    f.at(130, 230, 4.0)
    sec = man_slice(cup_local().rotate((-90, 0, 0)), 0.0)
    f.printed(mv(sec, 0, -(RL + GAP)), 1.0, "hp2")
    f.text(0, -6, "컵(컵 축을 지나 자른 면)", "s")
    f.text(0, -11, f"안쪽 구면 반지름 {RL + GAP:.1f}, 지름 {2 * CUP_R:.0f}", "s")
    f.text(0, -16, "윗면을 바닥에 뽑기", "s")
    f.at(380, 250, 3.2)
    f.printed(holder_section(), 1.0)
    f.printed(mv(rot(box(-LENS_A, HOLD_Z1, LENS_A, HOLD_Z1 + 0.01), 0), YC, 0).union(Point(YC, ZO).buffer(RL, 128).intersection(box(YC - LENS_A, HOLD_Z1, YC + LENS_A, 40))), 1.0, "hp2")
    f.dimension(YC - LENS_A, HOLD_Z1 - 14, YC + LENS_A, HOLD_Z1 - 14, f"렌즈 덮개 지름 {2 * LENS_A:.0f}", (0, 14))
    f.text(YC, 40, f"렌즈 받침(안내 축 방향): 구면 반지름 {RL:.0f}, 길이 {HOLD_L:.0f}", "s")
    f.at(640, 230, 3.2)
    f.printed(mv(block_section(), -YC, -RAILS_T[0][1]), 1.0)
    f.path(box(-P.PIN_D / 2, BLK_Z[0] - RAILS_T[0][1], P.PIN_D / 2, BLK_Z[1] - RAILS_T[0][1]), "#ffffff", LC.PRINT_STROKE, 1.0, dash="2 1.5")
    f.text(0, 14, "축 받침(안내 축 방향): 가운데 세로 구멍", "s")
    f.at(600, 400, 4.0)
    f.printed(arm_plan())
    cross_mark(f, 0, 0)
    cross_mark(f, E, 0)
    f.dimension(0, -9, E, -9, f"{E:.1f}", (0, 14))
    f.text(E / 2, 10, "굽은 팔: 십자 구멍 둘", "s")
    notes(f, 470, [f"컵 축은 늘 렌즈 구 중심을 지나고 세로에서 β = {BETA:.2f}°(cos β = 17/18) 기울어요. 907 십자 중심은 구 중심에서 {DJ:.1f} mm.",
                   f"팔 길이 = {DJ:.1f} × sin β = {E:.1f} mm. 907 이 꺾이는 각 = β = {BETA:.1f}° (한계 약 35°).",
                   f"컵 ~ 렌즈 틈 {GAP} mm(연마재 자리). 컵의 막힌 구멍(깊이 {HOLE_D:.1f})에서 2칸 축이 마음대로 돌아요."], x=20)
    out.append(f.save("393-parts.svg", "393 렌즈 연마 장치 부품 그림"))

    f = Fig(900, 1000)
    f.text(20, 32, "393 조립 — 앞에서 본 모습(팔이 오른쪽 φ = 0°, 왼쪽 φ = 180°)", "h", "start", px=True)
    for i, ph in enumerate((0.0, 180.0)):
        f.at(90 + 430 * i, 450, 4.0)
        _front(f, ph)
        f.text(XC, -22, f"φ = {ph:.0f}°", "t")
    f.at(90, 450, 4.0)
    J = joint(0.0)
    f.label(XC + 10, RAILS_T[0][1] + 2, 60, 96, "축 받침(위 안내 축 둘)", "middle")
    f.label(XC + E, ARM_Z0 + 4, 74, 86, "굽은 팔", "start")
    f.label(J[0] + 6, J[2], 74, 58, "907 조인트", "start")
    f.label(XC + 14, ZO + RL + 6, 74, 30, "컵", "start")
    f.label(XC - 18, HOLD_Z1 + 2, 4, -9, "렌즈 받침(아래 안내 축 둘)", "start")
    f.label(XC + STUD, BLK_Z[1] + 4, 12, 98, "손잡이", "end")
    _rosette(f, 450, 640, 6.0)
    f.text(450, 790, "위에서 본 표시점의 길(파랑 = 첫 바퀴, 주황 = 18바퀴, 빨강 점 = 바퀴마다 같은 팔 자리)", "s", px=True)
    y = notes(f, 815, [f"팔 한 바퀴에 컵은 팔에 대해 −{360 * COSB:.0f}°, 그래서 바퀴마다 {360 * (1 - COSB):.0f}° 씩 비켜 가요. 18바퀴에 무늬가 닫혀요.",
                       "세로 축(4칸): 2칸 빔 손잡이 → 축 받침 → 굽은 팔. 비킨 축(2칸): 굽은 팔 → 907 위 갈래. 컵 축(2칸): 907 아래 갈래 → 컵 구멍(헛돎)."])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "컵", "1개", Point(0, 0).buffer(CUP_R, 48)), ("print", "렌즈 받침", "1개", box(-24, -26, 24, 26)),
             ("print", "축 받침", "1개", box(-12, -13, 12, 13)), ("print", "굽은 팔", "1개", arm_plan()),
             ("print", "907 유니버설 조인트", "1벌(공용)", man_project(CM.ujoint_parts()).buffer(0))])
    out.append(f.save("393-assembly.svg", "393 렌즈 연마 장치 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 이 파일 좌표 그대로(x 두 기둥 사이, y 틀 가로, z 위, 아래 모서리 구멍 높이 0, 탁자 z −4). 레고 두께는 실제 8 mm.
LT = H.THICK
FRAMES = [H.Frame("frame7x11", at=(x0, 0.0, 0.0), i="+y", j="+z") for x0 in (0.0, LX)]   # 세운 7×11 틀 둘(구멍 축 x)
RAIL_X = {"axle11": (LX / 2 - 11 * STUD / 2, LX / 2 + 11 * STUD / 2), "axle12": (LX / 2 - 12 * STUD / 2, LX / 2 + 12 * STUD / 2)}
HB_X = (-LT / 2 - HB_ / 2, LX + LT / 2 + HB_ / 2)     # 안내 축 양 끝 반 부시 가운데 x
AX4_Z = (ARM_Z0, ARM_Z0 + 4 * STUD)                   # 세로 축(4칸): 팔 아랫면 ~ 손잡이 위
HANDLE_Z = (BLK_Z[1] + 0.2, BLK_Z[1] + 0.2 + LT)      # 2칸 빔 손잡이(축 받침 위)
OFF_Z = (ZB + CM.UJ_UP, ZB + CM.UJ_UP + 2 * STUD)     # 비킨 축(2칸): 위 갈래 허브 ~ 팔
CUP_AX = (CUP_TOP - HOLE_D + 0.5, CUP_TOP - HOLE_D + 0.5 + 2 * STUD)   # 컵 축(2칸): 구 중심에서 컵 축 따라


def inserts():
    """틀 구멍에 꽂는 것 — 네 안내 축 모두 x 방향(틀 면에 수직)"""
    return [("위 안내 축 y16", ("윗변", 3), "x"), ("위 안내 축 y32", ("윗변", 5), "x"),
            ("아래 안내 축 y0", ("왼변", 1), "x"), ("아래 안내 축 y48", ("오른변", 1), "x")]


def rails():
    """[(키, (y, z))] 안내 축 넷"""
    return [("axle11", r) for r in RAILS_T] + [("axle12", r) for r in RAILS_B]


def arm_at(phi=0.0):
    return CM.prism(arm_plan(), 0, T).rotate((0, 0, phi)).translate((XC, YC, ARM_Z0))


def cup_axle_ends(phi=0.0):
    a = cup_axis(phi)
    return OC() + CUP_AX[0] * a, OC() + CUP_AX[1] * a


def overlaps_3d(phi=0.0):
    """틀·안내 축·반 부시·받침·팔·907·컵·축·손잡이 입체끼리 겹친 부피(solids.py).
    축 ↔ 제 십자 구멍(팔·907 허브·2칸 빔)은 원기둥으로 어림해 모서리가 겹쳐 보이므로 뺀다. 907 끼리(갈래 ↔ 가운데 토막)는 공용 부품 검사 몫이라 뺀다."""
    s = solids(phi)
    sol = [(f"틀 x{F.at[0]:.0f}", S.frame(F)) for F in FRAMES]
    for k, (key, (y, z)) in enumerate(rails()):
        x0, x1 = RAIL_X[key]
        sol.append((f"안내 축 {k}", S.axle((x0, y, z), (x1, y, z))))
        for hx in HB_X:
            sol.append((f"반 부시 {k} x{hx:.0f}", S.tube((hx - HB_ / 2, y, z), (hx + HB_ / 2, y, z), 3.6)))
    ox = XC + E * math.cos(math.radians(phi))
    oy = YC + E * math.sin(math.radians(phi))
    hb = S.box((XC - 3.6, YC - 3.6, HANDLE_Z[0]), (XC + 3.6 + STUD, YC + 3.6, HANDLE_Z[1])) \
        - S.cylinder((XC, YC, 0), (XC, YC, 120), 2.55) - S.cylinder((XC + STUD, YC, 0), (XC + STUD, YC, 120), 2.55)
    c0, c1 = cup_axle_ends(phi)
    sol += [("렌즈 받침", lens_holder()), ("축 받침", top_block()), ("팔", arm_at(phi)), ("컵", s["cup"]),
            ("907 위 갈래", s["y_up"]), ("907 아래 갈래", s["y_low"]), ("907 가운데", s["sp"]),
            ("세로 축", S.axle((XC, YC, AX4_Z[0]), (XC, YC, AX4_Z[1]))), ("손잡이 빔", hb),
            ("손잡이 핀", S.axle((XC + STUD, YC, HANDLE_Z[0]), (XC + STUD, YC, HANDLE_Z[1] + LT))),
            ("비킨 축", S.axle((ox, oy, OFF_Z[0]), (ox, oy, OFF_Z[1]))), ("컵 축", S.axle(c0, c1))]
    allowed = {("세로 축", "팔"), ("세로 축", "손잡이 빔"), ("비킨 축", "팔"), ("비킨 축", "907 위 갈래"), ("컵 축", "907 아래 갈래"),
               ("907 위 갈래", "907 가운데"), ("907 아래 갈래", "907 가운데"), ("907 위 갈래", "907 아래 갈래")}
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


# ═════════════ 검사 ═════════════
def check():
    bad3 = [(p, overlaps_3d(float(p))) for p in (0, 90, 180, 270)]
    phis = list(range(0, 360, 15))
    dist = max(abs(np.linalg.norm(joint(p) - OC()) - DJ) for p in phis)
    tilt = max(abs(math.degrees(math.acos(cup_axis(p)[2])) - BETA) for p in phis)
    off = max(abs(math.hypot(joint(p)[0] - XC, joint(p)[1] - YC) - E) for p in phis)
    spin = max(abs(spin_along_axis(float(p))) for p in phis)
    # 한 바퀴마다 표시점이 비켜 가는 각(위에서 본 방위각)
    a0 = cup_axis(0.0)
    v0, v1 = mark(0.0) - OC(), mark(360.0) - OC()
    v0, v1 = v0 - (v0 @ a0) * a0, v1 - (v1 @ a0) * a0
    shift = math.degrees(math.atan2(float(np.cross(v0, v1) @ a0), float(v0 @ v1)))
    closes = np.linalg.norm(mark(18 * 360.0) - mark(0.0))
    not_before = min(np.linalg.norm(mark(k * 360.0) - mark(0.0)) for k in range(1, 18))
    # 표시점이 렌즈 위에서 닿는 범위(구 중심에서 극각)
    pol = [math.degrees(math.acos((mark(p)[2] - ZO) / RL)) for p in range(0, 360, 10)]
    lens_pol = math.degrees(math.asin(LENS_A / RL))
    cup_edge = BETA + math.degrees(math.asin(CUP_R / (RL + GAP)))
    ov, g_lens, g_blk = 0.0, 9.0, 9.0
    lh, tb = lens_holder(), top_block()
    for p in range(0, 360, 45):
        s = solids(float(p))
        ov = max(ov, (s["y_up"] ^ s["y_low"]).volume(), (s["cup"] ^ lh).volume())
        g_lens = min(g_lens, s["y_low"].min_gap(lh, 5.0))
        g_blk = min(g_blk, s["y_up"].min_gap(tb, 5.0))
    reach = 0.0
    for p in range(0, 360, 30):
        s = solids(float(p))
        for k in ("y_up", "y_low", "sp", "cup"):
            bb = s[k].bounding_box()
            reach = max(reach, abs(bb[0] - XC), abs(bb[3] - XC))
    reach = max(reach, E + 5.6)
    post_gap = (LX / 2 - 3.9) - reach
    arm_blk = BLK_Z[0] - (ARM_Z0 + T)
    blk_wall = min_wall(block_section())
    hold_wall = holder_wall()
    ax4 = (BLK_Z[1] + 0.2 + T) - ARM_Z0
    ax_low = (DJ - CM.UJ_UP) - (CUP_TOP - HOLE_D + 0.5)
    poke = 2 * STUD - ax_low
    return [
        ("컵 축이 늘 구 중심을 지나고 β 기움, 십자 중심까지 거리 일정", dist < 1e-9 and tilt < 1e-6, f"β = {BETA:.3f}°(cos β = 17/18), 거리 {DJ:.1f} mm"),
        ("굽은 팔 길이 = 십자 중심이 세로 축에서 비킨 거리", off < 1e-9, f"{E:.2f} mm"),
        ("컵은 자기 축 방향으로 돌지 않음(설계표 가정)", spin < 1e-6, f"컵 축 방향 각속도 {spin:.1e}"),
        ("공전 한 바퀴마다 컵이 자기 축 둘레로 비켜 가는 각", abs(abs(shift) - 360 * (1 - COSB)) < 0.5, f"{shift:+.2f}° (360·(1 − cos β) = {360 * (1 - COSB):.1f}°)"),
        ("18바퀴에 무늬가 닫히고, 그 전에는 같은 자리로 오지 않음", closes < 1e-6 and not_before > 2.0, f"18바퀴 뒤 어긋남 {closes:.1e} mm, 그 전 가장 가까이 온 때 {not_before:.1f} mm"),
        ("표시점(컵 축에서 14°)이 렌즈 위에서 닿는 범위", max(pol) < lens_pol, f"구 중심에서 극각 {min(pol):.1f}° ~ {max(pol):.1f}° (렌즈 덮개 끝 {lens_pol:.1f}°)"),
        ("컵 테가 렌즈 덮개 안에", cup_edge < lens_pol, f"컵 테 극각 최대 {cup_edge:.1f}° < {lens_pol:.1f}°"),
        ("907 꺾임 각 < 한계", BETA < 30, f"{BETA:.1f}° (907 은 약 35° 에서 갈래끼리 닿음)"),
        ("907 갈래끼리·컵 ~ 렌즈 겹침 0(45° 마다)", ov < 1e-3, f"최대 {ov:.4f} mm³"),
        ("아래 갈래 ~ 렌즈, 위 갈래 ~ 축 받침 틈", g_lens >= 1.0 and g_blk >= 1.0, f"{g_lens:.1f} / {g_blk:.1f} mm"),
        ("굽은 팔·컵이 돌며 기둥에 닿지 않음 / 팔 ~ 축 받침", post_gap >= 1.0 and arm_blk >= 1.0, f"기둥까지 {post_gap:.1f} mm, 팔 위 ~ 축 받침 {arm_blk:.1f} mm"),
        ("살 두께: 축 받침 / 렌즈 받침", blk_wall >= 2.0 and hold_wall >= 2.0, f"{blk_wall:.2f} / {hold_wall:.2f} mm"),
        ("축 길이: 4칸(세로 축) / 2칸(컵 축)", ax4 <= 4 * STUD and poke <= 1.5, f"{ax4:.1f} ≤ 32 mm, 2칸 축은 컵 구멍 바닥에서 0.5 mm 떠 있고 아래 갈래 허브 안쪽 면 밖으로 {poke:.1f} mm(가운데 토막까지 5 mm 넘게 남음)"),
        ("안내 축 길이(기둥 바깥 반 부시까지): 11칸 / 12칸", LX + 7.8 + 2 * HB_ <= 11 * STUD, f"{LX + 7.8 + 2 * HB_:.1f} ≤ 88 mm"),
        ("축 자리가 틀 구멍", RAILS_T == [(16.0, 80.0), (32.0, 80.0)] and RAILS_B == [(0.0, 0.0), (48.0, 0.0)], "위 안내 축 윗변 3·5번, 아래 안내 축 왼변·오른변 1번"),
        FRAMES[0].check_row(inserts(), "왼쪽 기둥 틀: 틀 면을 가로지르는 안내 축은 틀 면에 수직인 구멍에만"),
        FRAMES[1].check_row(inserts(), "오른쪽 기둥 틀: 틀 면을 가로지르는 안내 축은 틀 면에 수직인 구멍에만"),
        ("레고 실제 치수로 센 입체끼리 겹치지 않음(solids, 팔 0·90·180·270°)", not any(b for _, (b, _, _) in bad3),
         "; ".join(f"{p}°: " + (", ".join(b[:4]) if b else f"입체 {n}개, 최대 {w:.2f} mm³") for p, (b, w, n) in bad3)),
        ("렌즈 받침이 탁자에 닿고 아래 안내 축은 바닥 홈 속", abs(holder_section().bounds[1] - FLOOR_Z) < 1e-9 and holder_wall() >= 2.0,
         f"받침 바닥 z {holder_section().bounds[1]:.1f} = 틀 아랫면, 홈 둘레 살 {holder_wall():.2f} mm"),
        ("반 부시가 탁자 위(아래 안내 축)", RAILS_B[0][1] - 3.6 >= FLOOR_Z, f"반 부시 아래 끝 z {RAILS_B[0][1] - 3.6:.1f} ≥ 탁자 {FLOOR_Z:.0f}"),
        ("세운 두 틀이 안내 축 넷으로 이어져 섬(발 필요 없음)", LX + LT >= 40, f"두 틀 바깥 사이 {LX + LT:.0f} mm, 틀 폭 {6 * STUD + LT:.0f} mm"),
        ("세로 축(4칸)이 2칸 빔 손잡이 위로 나오지 않게 다 꽂힘", AX4_Z[1] >= HANDLE_Z[1] - 0.5 and AX4_Z[1] - HANDLE_Z[1] <= 4,
         f"축 위 끝 {AX4_Z[1]:.1f}, 손잡이 윗면 {HANDLE_Z[1]:.1f}"),
    ]
