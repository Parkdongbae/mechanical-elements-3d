# 283 손잡이로 구동하는 두 개의 랙 — 출력만으로 만들기
# 손잡이를 앞뒤로 흔들면 손잡이에 끼운 톱니바퀴(피니언)가 이쪽저쪽으로 돌고, 왼쪽과 오른쪽에 물린 두 랙이 서로 반대로 같은 거리만큼 오르내려요.
# 원본: src/mm507/models/m283.ts, kit/k283.ts, 설계표 docs/mm507-sheets/283.md. 원본과 다른 것은 GUIDE["simplify"].
# 랙 안내: 고정 벽 없이, 랙 몸의 좁은 긴 홈을 고정 꼬치 둘에 걸어 곧게 미끄러지게 함(n276 방식).
# 맞물린 자리는 앞의 살창 덮개가 덮음(덮개와 본 사이가 8.8 mm 라 손가락이 못 듦).
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 피니언 각 th(도, 반시계가 +) 하나로 정해짐.
# 앞뒤(z): 본 0~3 · 랙과 톱니 3.3~11.3 · 덮개 11.8~16.8 · 손잡이 20~25.5 · 손잡이 알 36.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 283
NAME = "손잡이로 구동하는 두 개의 랙"
MODEL = "m283"
DEG = math.pi / 180
SIDE = {-1: "왼", 1: "오른"}

# ═════════════════ 톱니 ═════════════════
MOD, ZP = 2.5, 18
RP = MOD * ZP / 2                                         # 22.5 (설계표 0.45)
PIT = math.pi * MOD
BL = 0.15                                                 # 피니언 이 두께에서 뺀 틈
BLR = 0.5                                                 # 랙 이 두께에서 뺀 틈
TA = math.tan(20 * DEG)
H_A, H_D = MOD, 1.25 * MOD                                # 랙 이끝, 이뿌리

# ═════════════════ 자리 ═════════════════
CY = 110.0                                                # 피니언 가운데 높이(구멍 K10 자리, 꼬치는 안 씀)
C = (0.0, CY)
GX = 40.0                                                 # 랙 긴 홈의 가로 자리
H_G = ["G8", "G12", "O8", "O12"]                          # 랙이 걸리는 고정 꼬치
H_E = ["D3", "D8", "D12", "D14", "D15", "R3", "R8", "R12", "R14", "R15", "K3", "K15"]   # 본의 받침 돋움 속 꼬치
HOLES = [*H_G, *H_E]
TH_M = 28.65                                              # 손잡이를 흔드는 폭(설계표 0.5 rad)
TH_S = 30.0                                               # 멈춤 기둥에 닿는 각
TRAVEL = RP * TH_S * DEG                                  # 11.78
SLOT_A = 33.0                                             # 긴 홈: 두 끝 둥근 자리 가운데까지
Y_BOT, Y_TOP = -46.0, 50.0                                # 랙 몸(피니언 가운데 기준)
X_ROOT, X_OUT = RP + H_D, 47.0                            # 랙 몸 안쪽(이뿌리)과 바깥
ROD_X, ROD_W = 36.0, 12.5
PST = (37.0, 43.0)                                        # 피스톤(쉬는 자리의 세계 높이)
PST_W = 18.0

# ═════════════════ 앞뒤 ═════════════════
PAN_T = 3.0
GZ = (3.3, 11.3)                                          # 랙과 톱니
CZ = (11.8, 16.8)                                         # 살창 덮개
HZ = (20.0, 25.5)                                         # 손잡이
BOSS_R = 8.0
BOSS_Z = (GZ[1] - 0.01, 19.3)
D_R, D_F = 7.5, 3.5                                       # 손잡이를 끼우는 D 모양(원 반지름, 깎은 면까지)
D_Z = (BOSS_Z[1] - 0.01, HZ[1])
POST_R = 5.6                                              # 본의 톱니 굴대
BORE_R = POST_R + 0.2
POST_Z = 11.0
CONE_Z = POST_Z + 0.2                                     # 굴대 구멍: 여기까지 원통, 그 위는 45도 뿔
KNOB_R, KNOB_H = 42.5, 36.0
ARM_W, ARM_A = 11.0, 135.0
KNOB_PR = 5.5                                             # 손잡이 알 반지름
COL_Z = SK_COL = 19.0                                     # 덮개의 꼬치 둘레 돋움 앞면(꼬치를 7.2 mm 물게)
HUB_R = 10.5
COV_BOT, LEG_Y = 18.0, 167.0                               # 덮개 아래 끝, 위 다리 끝
STOP_R, STOP_PR, STOP_Z = 36.0, 5.0, 25.0
TICK_ANG = 4.0 / RP / DEG                                 # 랙 눈금 한 칸(4 mm)에 해당하는 손잡이 각
SK = 25
SK_END = -K.BOARD_T + SK                                  # 19
ENG = 0.8


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def pol(r, a):
    return (r * math.cos(a * DEG), r * math.sin(a * DEG))


def rot(g, a, c=(0, 0)):
    return affinity.rotate(g, a, origin=c)


def dy_of(th):
    """피니언 각 th(도)에서 오른쪽 랙이 오른 높이(왼쪽은 반대)"""
    return RP * th * DEG


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def gear_plan():
    """피니언(가운데가 원점). 이 사이 빈자리가 0도와 180도(두 랙 쪽)"""
    return K.gear(ZP, MOD, deg=180.0 / ZP, bl=BL)


def tooth(k):
    """왼쪽 랙의 이 하나(피니언 가운데 기준 세계 좌표, 랙이 가운데일 때)"""
    h = (PIT / 2 - BLR) / 2
    y, x0 = k * PIT, -RP
    tip, root = h - H_A * TA, h + H_D * TA
    return Polygon([(x0 - H_D - 0.02, y - root - 0.01), (x0 + H_A, y - tip), (x0 + H_A, y + tip), (x0 - H_D - 0.02, y + root + 0.01)])


def slot_plan(s):
    return LineString([(s * GX, -SLOT_A), (s * GX, SLOT_A)]).buffer(K.TURN_D / 2, 32)


@lru_cache(None)
def rack_plan(s):
    """랙(s = -1 왼쪽, 1 오른쪽). 좌표: x 는 세계, y 는 피니언 가운데에서(랙이 가운데일 때). 막대와 피스톤이 한 몸"""
    r = 1.5 if s < 0 else 3.0                              # 오른쪽 랙 위 끝은 둥글게(판화)
    body = box(-X_OUT, Y_BOT, -X_ROOT, Y_TOP - r).union(box(-X_OUT + r, Y_BOT, -X_ROOT - r, Y_TOP)).union(
        unary_union([circ(r, (-X_OUT + r, Y_TOP - r)), circ(r, (-X_ROOT - r, Y_TOP - r))]))
    g = unary_union([body, *(tooth(k) for k in range(-4, 5)),
                     box(-ROD_X - ROD_W / 2, PST[0] - CY + 1.0, -ROD_X + ROD_W / 2, Y_BOT + 1.0),
                     box(-ROD_X - PST_W / 2, PST[0] - CY, -ROD_X + PST_W / 2, PST[1] - CY)])
    if s > 0:
        g = affinity.scale(g, -1, 1, origin=(0, 0))
    return g.difference(slot_plan(s)).buffer(0)


def rack_marks(s):
    """눈금 금 6개: 덮개 위 끝에서 k 곱하기 4 mm (k = 0.5, 1.5, 2.5 의 위아래)"""
    return unary_union([box(28.0, 37.0 + k * 4 - 0.5, 35.0, 37.0 + k * 4 + 0.5) if s > 0 else box(-35.0, 37.0 + k * 4 - 0.5, -28.0, 37.0 + k * 4 + 0.5)
                        for k in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5)])


def d_shape(e=0.0):
    return circ(D_R + e).intersection(box(-20, -20, 20, D_F + e))


def stop_points():
    d = math.degrees(math.asin((ARM_W / 2 + STOP_PR) / STOP_R))
    return [pol(STOP_R, ARM_A + TH_S + d), pol(STOP_R, ARM_A - TH_S - d)]


def arm_plan():
    return unary_union([circ(HUB_R), LineString([(0, 0), pol(KNOB_R, ARM_A)]).buffer(ARM_W / 2, 32),
                        Polygon([(-2.0, -8.0), (2.0, -8.0), (2.0, -15.0), (0.0, -18.0), (-2.0, -15.0)])])


def handle_plan():
    return arm_plan().difference(d_shape(0.08))


@lru_cache(None)
def panel_outline():
    return unary_union([box(-76.0, 14.0, 76.0, CY + 37.0), box(-76.0, CY + 36.0, -62.0, LEG_Y), box(62.0, CY + 36.0, 76.0, LEG_Y), box(-22.0, CY + 36.0, 22.0, LEG_Y)]).buffer(0)


@lru_cache(None)
def cover_outline():
    """살창 덮개: 맞물린 자리와 랙 아래 끝, 피스톤까지 덮고, 랙 위 끝만 덮개 위로 나옴"""
    return unary_union([box(-76.0, COV_BOT, 76.0, CY + 37.0), box(-76.0, CY + 36.9, -62.0, LEG_Y), box(62.0, CY + 36.9, 76.0, LEG_Y),
                        box(-22.0, CY + 36.9, 22.0, LEG_Y)]).buffer(0)


def cover_marks():
    """손잡이 바늘이 가리키는 금 5개(랙 눈금 한 칸마다), 가운데 것이 길다"""
    return unary_union([LineString([pol(19.5, 270 + k * TICK_ANG), pol(25.0 if k == 0 else 22.5, 270 + k * TICK_ANG)]).buffer(0.5, 4) for k in (-2, -1, 0, 1, 2)])


@lru_cache(None)
def lattice():
    """맞물린 자리와 랙, 피스톤이 보이는 살창(폭 7.5 mm, 손가락이 못 듦)"""
    keep = [circ(11.5), *(circ(7.5, p) for p in stop_points()), Polygon([(0, 0), pol(27.0, 240), pol(27.0, 255), pol(27.0, 270), pol(27.0, 285), pol(27.0, 300)]),
            *(circ(8.0, (K.hole(h)[0], K.hole(h)[1] - CY)) for h in H_G)]
    bars = unary_union([box(x - 3.75, -45.0, x + 3.75, 33.0) for x in np.arange(-45.0, 46.0, 10.0)])
    g = affinity.translate(bars.difference(unary_union(keep)), 0, CY)
    low = unary_union([box(s * ROD_X + d - 3.75, 22.0, s * ROD_X + d + 3.75, 61.0) for s in (-1, 1) for d in (-5.0, 5.0)])      # 피스톤과 실린더가 보이는 살창
    return unary_union([g, low]).buffer(-1.4, join_style=2).buffer(1.4, 8)


def cover_plan():
    holes = [K.fit_hole(*K.hole(h)) for h in HOLES]
    return cover_outline().difference(unary_union([lattice(), circ(BOSS_R + 0.4, C), *holes]))


def cyl_marks():
    """본에 새긴 실린더(밑 막힌 ㄷ 자 통)와 아래로 나가는 공기 관"""
    out = []
    for s in (-1, 1):
        x0, x1 = s * ROD_X - 10.8, s * ROD_X + 10.8
        out.append(LineString([(x0, 57.0), (x0, 22.5), (x1, 22.5), (x1, 57.0)]).buffer(0.6, 4, join_style=2))
        out.append(LineString([(s * ROD_X, 22.5), (s * ROD_X, 17.5), (s * 14.0, 17.5)]).buffer(0.6, 4, join_style=2))
    return unary_union(out)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def panel_local():
    m = K.prism(panel_outline(), 0.0, PAN_T)
    m += cyl(POST_R, PAN_T - 0.01, POST_Z, C)
    for h in H_E:
        m += cyl(4.8, PAN_T - 0.01, CZ[0], K.hole(h))
    for h in HOLES:
        m -= cyl(K.FIT_D / 2, -1.0, 40.0, K.hole(h), 64)
    return m - K.prism(cyl_marks(), PAN_T - ENG, PAN_T + 0.001)


@lru_cache(None)
def gear_local():
    m = K.prism(gear_plan(), *GZ) + cyl(BOSS_R, *BOSS_Z) + K.prism(d_shape(), *D_Z)
    m -= cyl(BORE_R, GZ[0] - 1.0, CONE_Z)
    m -= mf.Manifold.cylinder(BORE_R, BORE_R, 0.0, 64).translate((0, 0, CONE_Z - 0.001))
    return m


@lru_cache(None)
def rack_local(s):
    return K.prism(rack_plan(s), *GZ) - K.prism(rack_marks(s), GZ[1] - ENG, GZ[1] + 1.0)


@lru_cache(None)
def cover_local():
    m = K.prism(cover_plan(), *CZ) - K.prism(affinity.translate(cover_marks(), 0, CY), CZ[1] - ENG, CZ[1] + 1.0)
    for p in stop_points():
        m += cyl(STOP_PR, CZ[1] - 0.01, STOP_Z, (p[0], p[1] + CY))
    for h in HOLES:
        m += cyl(5.5, CZ[1] - 0.01, COL_Z, K.hole(h)) - cyl(K.FIT_D / 2, CZ[0], COL_Z + 1.0, K.hole(h), 64)
    return m


@lru_cache(None)
def handle_local():
    m = K.prism(handle_plan(), *HZ)
    return m + cyl(KNOB_PR, HZ[1] - 0.01, KNOB_H, pol(KNOB_R, ARM_A))


def gear_at(th):
    return gear_local().rotate((0, 0, th)).translate((0, CY, 0))


def handle_at(th):
    return handle_local().rotate((0, 0, th)).translate((0, CY, 0))


def rack_at(s, th):
    return rack_local(s).translate((0, CY + s * dy_of(th), 0))


@lru_cache(None)
def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "본": panel_local(), "살창 덮개": cover_local()}
    for h in HOLES:
        d[f"꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, SK_END)
    return d


def movers(th):
    return {"톱니바퀴": gear_at(th), "손잡이": handle_at(th), "왼쪽 랙": rack_at(-1, th), "오른쪽 랙": rack_at(1, th)}


ASM = 0.0
POSES = [float(v) for v in np.arange(-30.0, 30.01, 5.0)] + [-TH_M, TH_M, 16.84, -11.3]


# ═════════════════ 끼임 ═════════════════
SAME = "랙 자리는 톱니바퀴 피치 반지름 곱하기 각이라 윤곽 오차에 안 바뀌고, 톱니바퀴와 손잡이는 굴대 둘레를 돎"


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    at = lambda g: affinity.translate(g, 0, CY)                                  # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "본": ("fix", fat(panel_outline()), PAN_T),
            "톱니 굴대": ("fix", fat(circ(POST_R, C)), POST_Z),
            "받침 돋움": ("fix", unary_union([fat(circ(4.8, K.hole(h))) for h in H_E]), CZ[0]),
            "살창 덮개": ("fix", fat(cover_plan()), CZ[1]),
            "꼬치 돋움": ("fix", unary_union([fat(circ(5.5, K.hole(h))) for h in HOLES]), COL_Z),       # 그 속의 꼬치 끝(둥근 반지름 2.6)도 이 윤곽 안
            "멈춤 기둥": ("fix", unary_union([fat(at(circ(STOP_PR, p))) for p in stop_points()]), STOP_Z),
            "톱니바퀴": ("P", fat(gear_plan().difference(circ(BORE_R))), GZ[1]),                       # 손잡이 통(반지름 8)은 이 윤곽 안이고 함께 돎
            "손잡이": ("P", fat(handle_plan()), KNOB_H),                                                  # 알(반지름 5.5)은 팔의 둥근 끝과 같은 윤곽
            "왼쪽 랙": ("L", fat(rack_plan(-1)), GZ[1]),
            "오른쪽 랙": ("R", fat(rack_plan(1)), GZ[1])}


def fn_path(th, e):
    return {"P": (th, C), "L": (0.0, (0.0, CY - dy_of(th))), "R": (0.0, (0.0, CY + dy_of(th)))}


def paths():
    """손잡이를 흔들기(손은 손잡이 알), 랙 끝을 손으로 밀기(왼쪽 위 끝, 오른쪽 피스톤) — 모두 멈춤 기둥 사이"""
    return [X.Path("손잡이를 두 멈춤 사이에서 흔들기", fn_path, -TH_S, TH_S, "swing", hand=[("P", pol(KNOB_R, ARM_A))], same=SAME),
            X.Path("랙을 손으로 밀기", fn_path, -TH_S, TH_S, "swing", hand=[("L", (-36.0, Y_TOP))], same=SAME)]


def plays():
    p, r = BORE_R - POST_R, (K.TURN_D - K.SKEWER_D) / 2
    return {"P": [(0.0, p, 0.0), (0.0, -p, 0.0), (0.0, 0.0, p), (0.0, 0.0, -p)],
            "L": [(0.0, r, 0.0), (0.0, -r, 0.0)], "R": [(0.0, r, 0.0), (0.0, -r, 0.0)]}


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(), rules=True, confirm=X.no_finger(pinch_solids))


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="283-panel.stl", label="본(실린더를 새긴 뒤쪽 판, 톱니 굴대와 받침 돋움 한 몸)", count=1, make=lambda: flat_make(panel_local()),
         pose="평평한 뒷면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="283-pinion.stl", label="톱니바퀴(이 18개, 손잡이를 끼우는 통 한 몸)", count=1, make=lambda: flat_make(gear_local()),
         pose="톱니를 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 40퍼센트"),
    dict(file="283-rack-left.stl", label="왼쪽 랙(막대와 피스톤 한 몸)", count=1, make=lambda: flat_make(rack_local(-1)),
         pose="눕힌 채 눈금이 위를 보게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="283-rack-right.stl", label="오른쪽 랙(막대와 피스톤 한 몸)", count=1, make=lambda: flat_make(rack_local(1)),
         pose="눕힌 채 눈금이 위를 보게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="283-cover.stl", label="살창 덮개(멈춤 기둥 둘과 꼬치 돋움 한 몸)", count=1, make=lambda: flat_make(cover_local()),
         pose="평평한 뒷면을 바닥에 놓고 멈춤 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="283-handle.stl", label="손잡이(바늘과 알 한 몸)", count=1, make=lambda: flat_make(handle_local()),
         pose="평평한 뒷면을 바닥에 놓고 알이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 40퍼센트"),
]
SKEWERS = [dict(len=SK, count=len(HOLES), use="본, 랙, 살창 덮개를 거는 꼬치", at=list(HOLES))]
RINGS = {}
BUY = []
CUT_TXT = f"{SK} mm {len(HOLES)}개"

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="손잡이를 흔들면 톱니바퀴가 함께 조금씩 돌아요. 톱니바퀴의 왼쪽 가장자리가 내려갈 때 오른쪽 가장자리는 올라가요. 그래서 양쪽에 맞물린 두 랙은 늘 서로 반대로, "
              "똑같은 거리만큼 움직여요. 손잡이를 많이 돌릴수록 랙도 많이 가요(톱니바퀴가 돈 둘레만큼). 실제 기계에서는 랙 아래의 피스톤이 두 실린더에서 번갈아 공기를 빨고 밀어요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 본을 뒤판에 대고 꼬치 {len(HOLES)}개를 {', '.join(HOLES)} 구멍의 돋움과 판을 지나 뒤판 뒷면까지 꽂아요.",
        "톱니바퀴를 본 가운데의 굵은 기둥에 끼워요. 통의 깎은 면이 위를 보게 해요.",
        "왼쪽 랙과 오른쪽 랙을 톱니바퀴 양옆에 앞에서 끼워요. 긴 홈 하나를 꼬치 두 개에 걸어요. 두 랙의 아래 끝 높이가 같게, 톱니가 물리게 맞춰요.",
        "살창 덮개를 꼬치 16개에 맞추어 돋움에 닿을 때까지 고르게 눌러요. 덮개 가운데 구멍으로 톱니바퀴의 통이 나와요.",
        "손잡이의 D 모양 구멍을 통의 깎은 면에 맞추어 끼워요. 알이 왼쪽 위를 보고, 바늘이 가운데 긴 금을 가리키면 두 랙의 눈금이 덮개 위로 3개씩 보여요.",
        "손잡이 알을 잡고 앞뒤(좌우)로 흔들어요. 덮개 위로 보이는 눈금 수를 왼쪽과 오른쪽에서 세어 더해 보고, 아래 피스톤이 어떻게 움직이는지 살펴봐요.",
    ],
    ask=["덮개 위로 보이는 왼쪽 눈금과 오른쪽 눈금의 수를 더하면 얼마인가요? 손잡이를 어디에 두어도 같을까요? 왜 그럴까요?",
         "바늘이 금 한 칸을 옮겨 갈 때 랙은 4 mm 움직여요. 톱니바퀴가 더 크면 같은 만큼 흔들 때 랙은 더 많이 갈까요, 덜 갈까요?",
         "왼쪽 피스톤이 내려갈 때 오른쪽 피스톤은 어떻게 되나요? 펌프에서는 이것이 왜 쓸모 있을까요?"],
    simplify=[
        "원래 기계의 실린더는 속이 빈 통이고 밸브와 공기 관이 있어요. 여기서는 실린더를 본에 금으로만 새겼고, 밸브와 공기는 없어요. 그래서 공기를 실제로 빨거나 밀지는 않아요.",
        "원래 그림의 안내 덩어리와 기둥 대신, 랙 몸의 긴 홈을 고정 꼬치 둘에 걸어 곧게 움직이게 했어요. 받침판도 뺐어요.",
        "손가락이 톱니 사이에 끼지 않게 앞에 살창 덮개를 더했어요. 원래 그림에는 없어요. 살창 틈으로 맞물림을 볼 수 있어요.",
        "휜 손잡이를 곧게 하고, 너무 많이 돌아가지 않게 멈춤 기둥 둘을 더했어요. 손잡이에 바늘을, 랙에 눈금을 더했어요.",
        "톱니바퀴는 꼬치 대신 본에 붙은 굵은 기둥에서 돌아요. 피스톤과 막대는 랙과 한 몸인 납작한 모양이에요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 손잡이를 앞으로 세게 당기면 통에서 빠질 수 있어요(부러지지는 않아요). 빠지면 다시 끼워요. "
         "랙이 뻑뻑하면 긴 홈 속과 뒷면을 사포로 조금 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 셈 ═════════════════
@lru_cache(None)
def mesh_table():
    """(겹친 넓이 최대(놀음 없음), 겹친 넓이 최대(두 가운데가 0.4 가까울 때), 이 사이 거리 최소, 최대)"""
    g0, a0, a1, lo, hi = gear_plan(), 0.0, 0.0, 99.0, 0.0
    for th in np.arange(-TH_S, TH_S + 0.01, 0.5):
        g = rot(g0, float(th))
        for s in (-1, 1):
            r = affinity.translate(rack_plan(s), 0.0, s * dy_of(th))
            a0 = max(a0, g.intersection(r).area)
            a1 = max(a1, g.intersection(affinity.translate(r, -s * 0.4, 0)).area)
            d = g.distance(r)
            lo, hi = min(lo, d), max(hi, d)
    return a0, a1, lo, hi


def seen_ticks(s, th):
    """덮개 위 끝보다 위에 있는 눈금 수"""
    return sum(1 for k in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5) if k * 4 + s * dy_of(th) > 0)


def peg_share(F, x, y):
    """덮개를 앞으로 F 로 (x, y) 에서 당길 때, 곧은 판으로 보고 꼬치 하나가 받는 가장 큰 당김"""
    P = np.array([K.hole(h) for h in HOLES], float)
    c = P.mean(0)
    A = np.stack([np.ones(len(P)), P[:, 0] - c[0], P[:, 1] - c[1]], 1)
    w = np.linalg.solve(A.T @ A, np.array([F, F * (x - c[0]), F * (y - c[1])]))
    return float((A @ w).max())


def cover_pull():
    """랙 끝을 앞으로 50 뉴턴 당길 때: 랙이 덮개 끝을 받침 삼아 젖혀지며 덮개를 미는 힘과 꼬치 몫"""
    H, top = X.HOLD, CY + 37.0
    out = {}
    for nm, y_end, edge, far in (("랙 위 끝", CY + Y_TOP + TRAVEL, top, CY + Y_BOT + TRAVEL),):
        a, b = abs(y_end - edge), abs(far - edge)
        F = H * (a + b) / b
        out[nm] = (F, max(peg_share(F, s * 36.0, edge) for s in (-1, 1)))
    return out


def stress_rows():
    H = X.HOLD
    zin = lambda w, t: X.slab(w, t)                                                  # noqa: E731
    zr = (GZ[0] + GZ[1]) / 2
    zc = (CZ[0] + CZ[1]) / 2
    znob = KNOB_H
    zrear = (PAN_T + POST_Z) / 2                                                     # 굴대 가운데 높이
    F_cov = H * (znob - zrear) / (zc - zrear)
    F_post = F_cov - H
    zb = lambda r, b=0.0: math.pi * (r ** 4 - b ** 4) / (4 * r)                       # noqa: E731
    root = (PIT / 2 - BL) + 2 * 1.25 * MOD * TA * 0.4                                 # 피니언 이뿌리 두께(어림, 적게 잡음)
    tooth_s = 6 * H * (2.25 * MOD) / ((GZ[1] - GZ[0]) * root ** 2)
    f_stop = H * KNOB_R / STOP_R
    L = 2 * math.sqrt(D_R ** 2 - D_F ** 2)
    p_d = 6 * H * KNOB_R / ((HZ[1] - HZ[0]) * L ** 2)
    return [("손잡이 알 기둥 뿌리(앞 끝을 50 뉴턴으로 옆으로)", X.post_stress(H * (KNOB_H - HZ[1]), KNOB_PR), X.LIM_X),
            ("손잡이 팔(멈춤 기둥에 닿은 채 알을 50 뉴턴으로)", H * (KNOB_R - STOP_R) / zin(ARM_W, HZ[1] - HZ[0]), X.LIM_P),
            ("멈춤 기둥 뿌리(그때 기둥에 " + f"{f_stop:.0f}" + " 뉴턴)", X.post_stress(f_stop * ((HZ[0] + HZ[1]) / 2 - CZ[1]), STOP_PR), X.LIM_X),
            ("D 모양 깎은 면 눌림(알을 50 뉴턴으로 돌림)", p_d, X.LIM_P),
            ("톱니바퀴 통 뿌리(알 앞 끝을 50 뉴턴으로, 덮개 구멍이 받침)", H * (KNOB_H - CZ[1]) / zb(BOSS_R, BORE_R), X.LIM_X),
            ("본의 톱니 굴대 뿌리(그때 뒤쪽 굴대에 " + f"{F_post:.0f}" + " 뉴턴)", X.post_stress(F_post * (zrear - PAN_T), POST_R), X.LIM_X),
            ("톱니 이 뿌리(손잡이가 멈춤에 닿은 채 랙을 50 뉴턴으로)", tooth_s, X.LIM_P),
            ("랙 꼬치(랙을 옆으로 50 뉴턴, 뒤판과 덮개에 두 끝이 걸림)", X.skewer(H, CZ[0], K.SKEWER_D, "두 끝"), X.LIM_SK),
            ("덮개와 본 사이를 잇는 꼬치(알 앞 끝 50 뉴턴이 덮개 구멍에 " + f"{F_cov:.0f}" + f" 뉴턴, 꼬치 {len(HOLES)}개가 나눔, 본 앞면에서 덮개 가운데까지)", X.skewer(F_cov / len(HOLES), zc - PAN_T, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("뒤판 꼬치(알 앞 끝을 50 뉴턴으로 옆으로, 알 끝 높이, 꼬치가 나눔)", X.skewer(H / len(HOLES), znob, K.SKEWER_D, "외팔"), X.LIM_SK),
            ("랙 위 끝(덮개 위로 나온 곳을 앞으로 50 뉴턴)", H * (Y_TOP + TRAVEL - 37.0) / zin(X_OUT - X_ROOT, GZ[1] - GZ[0]), X.LIM_P),
            ("피스톤 막대(피스톤을 옆으로 50 뉴턴)", H * (Y_BOT - (PST[0] - CY)) / zin(ROD_W, GZ[1] - GZ[0]), X.LIM_P),
            ("피스톤 막대(피스톤을 앞으로 50 뉴턴)", H * (Y_BOT - (PST[0] - CY)) / zin(GZ[1] - GZ[0], ROD_W), X.LIM_P),
            ("긴 홈 벽 눌림(50 뉴턴)", H / (K.SKEWER_D * (GZ[1] - GZ[0])), X.LIM_P)]


def anchors():
    ends = [(s * 36.0, y, 7.0) for s in (-1, 1) for y in (CY + Y_TOP + TRAVEL, CY + Y_TOP - TRAVEL)]
    knob = [(*(np.array(pol(KNOB_R, ARM_A + t)) + C), KNOB_H) for t in (-TH_S, 0.0, TH_S)]
    return X.anchor_pull(panel_outline(), [K.hole(h) for h in HOLES], {"랙 끝": ends, "손잡이 알": knob})


def seen():
    def gear_(th):
        return [np.array((*(np.array(pol(r, a + th)) + C), GZ[1] + 0.05)) for r in (15.0, 20.0) for a in np.linspace(10, 370, 37)[:-1]]

    def racks_(th):
        return [np.array((s * x, CY + y + s * dy_of(th), GZ[1] + 0.05)) for s in (-1, 1) for x in (23.0, 30.0, 44.0) for y in np.arange(-44.0, 47.0, 6.0)]

    def pist_(th):
        return [np.array((s * ROD_X + dx, (PST[0] + PST[1]) / 2 + s * dy_of(th), GZ[1] + 0.05)) for s in (-1, 1) for dx in (-6.0, 0.0, 6.0)]

    def solids(th):
        return [m for n, m in {**statics(), **movers(th)}.items() if n != "뒤판"]
    eye = X.model_eye((0.0, 1.95, 5.6), (0.0, 1.85, 0.0), (0.0, 92.5, CZ[1]), 50.0)
    return X.seen({"톱니바퀴": gear_, "랙": racks_, "피스톤": pist_}, solids, [-TH_M, -15.0, 0.0, 15.0, TH_M], eye)


# ═════════════════ 검사 ═════════════════
def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    ys = [CY + Y_TOP + TRAVEL, CY + Y_TOP - TRAVEL, PST[0] - TRAVEL]
    rows.add("자리: 꼬치가 뒤판 구멍에, 움직이는 것이 뒤판 안이고 바닥판 윗면 위",
             all(K.name_of(*K.hole(h)) == h for h in HOLES) and ys[0] <= K.BOARD_Y[1] and ys[2] > K.BASE_TOP and LEG_Y <= K.BOARD_Y[1],
             f"꼬치 {', '.join(HOLES)}. 랙 위 끝 {ys[1]:.1f}에서 {ys[0]:.1f}, 피스톤 아래 끝 가장 낮을 때 {ys[2]:.1f}(바닥판 윗면 {K.BASE_TOP:g}) mm")
    th = np.linspace(-TH_S, TH_S, 121)
    rel = max(abs(dy_of(t) - RP * math.radians(t)) for t in th)
    rows.add("요점: 두 랙은 늘 서로 반대로 같은 거리(피치 반지름 22.5 곱하기 손잡이 각), 원본의 0.45 곱하기 각과 같음",
             abs(RP - 0.45 * K.UNIT) < 1e-9 and rel < 1e-9,
             f"손잡이 {TH_M:g}도에서 왼쪽 {-dy_of(TH_M):.2f}, 오른쪽 {dy_of(TH_M):+.2f} mm, 설계표의 0.225(11.25 mm)와 같음. 멈춤 {TH_S:g}도에서 {TRAVEL:.2f} mm")
    sums = {(seen_ticks(-1, t), seen_ticks(1, t)) for t in th}
    rows.add("눈금: 덮개 위로 보이는 왼쪽과 오른쪽 금의 수를 더하면 늘 6, 손잡이 바늘 금 한 칸이 랙 4 mm",
             all(a + b == 6 for a, b in sums) and abs(dy_of(TICK_ANG) - 4.0) < 1e-9 and min(a for a, _ in sums) <= 1 and max(a for a, _ in sums) >= 5,
             f"나온 짝 {sorted(sums)}. 바늘 금 간격 {TICK_ANG:.2f}도. 금 수는 덮개 위 끝에 걸친 금 하나를 어느 쪽으로 보느냐에 따라 눈으로는 헷갈릴 수 있음")
    a0, a1, lo, hi = mesh_table()
    rows.add("맞물림: 모든 각에서 겹치지 않고(두 가운데가 0.4 mm 가까워져도) 이가 떨어지지 않음", a0 < 1e-6 and a1 < 0.01 and hi < 0.6,
             f"겹친 넓이 {a0:.4f}, 0.4 가까울 때 {a1:.4f} 제곱 mm, 가장 가까운 거리 {lo:.3f}에서 {hi:.3f} mm")
    stop = [X.hit(handle_at(s * (TH_S + 0.8)), S0["살창 덮개"]) for s in (-1, 1)]
    free = [X.hit(handle_at(s * (TH_S - 0.4)), S0["살창 덮개"]) for s in (-1, 1)]
    rows.add("멈춤: 손잡이가 30도까지는 자유롭고 30.8도에서는 멈춤 기둥에 막힘, 랙 긴 홈 끝에는 그 전에 안 닿음",
             max(free) <= X.TOL_V and min(stop) > 0.2 and SLOT_A - 20.0 - TRAVEL >= 0.8,
             f"30.8도에서 겹침 {stop[0]:.1f}, {stop[1]:.1f} 세제곱 mm. 홈 끝 여유 {SLOT_A - 20.0 - TRAVEL:.2f} mm")
    top_min, low_min = CY + Y_TOP - TRAVEL, PST[0] - TRAVEL
    rows.add("드러나는 랙 끝은 위 끝뿐이고 덮개 밑으로 들어가지 않음, 랙 아래 끝과 피스톤은 늘 덮개 뒤(손이 안 닿음)",
             top_min >= CY + 37.0 + 0.9 and low_min >= COV_BOT + 5.0,
             f"위 끝 가장 낮을 때 {top_min:.1f}(덮개 위 끝 {CY + 37:g}), 피스톤 아래 끝 가장 낮을 때 {low_min:.1f}(덮개 아래 끝 {COV_BOT:g})")
    glen = 2 * SLOT_A + K.TURN_D
    wall = min(rack_plan(s).exterior.distance(slot_plan(s)) for s in (-1, 1))
    rows.add("곧은 안내: 랙마다 두 꼬치가 긴 홈에 늘 들어 있음, 홈 폭은 가는 손가락(10 mm)이 못 드는 폭", K.TURN_D < 10.0 and wall >= 2.0,
             f"홈 길이 {glen:.1f}, 폭 {K.TURN_D:.2f} mm, 꼬치 사이 40 mm, 홈 둘레 살 {wall:.1f} mm. 옆 놀음 {K.TURN_D - K.SKEWER_D:.2f} mm")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2))
    r = nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)])
    rows.pinch(r, "손가락 끼임(손잡이 흔들기와 랙 밀기): 뒤판, 바닥판, 본, 굴대, 돋움, 살창 덮개, 멈춤 기둥, 꼬치, 톱니바퀴, 손잡이, 두 랙")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 손잡이 알을 앞으로 당기면 손잡이가 통에서 빠짐(부러지지 않음)")
    rows.pegs(anchors(), len(HOLES))
    cp = cover_pull()
    lim_c = X.PEG_LIM * min(COL_Z - CZ[0], K.BOARD_T) / K.BOARD_T
    rows.add(f"랙 끝을 앞으로 50 뉴턴 당겨도 덮개가 꼬치에서 안 빠짐: 꼬치 하나 {lim_c:.1f} 뉴턴 아래(덮개가 꼬치를 {COL_Z - CZ[0]:.1f} mm 물어 뒤판 한도를 그대로 씀, 곧은 판으로 셈)",
             max(v[1] for v in cp.values()) <= lim_c, ", ".join(f"{k}: 덮개를 미는 힘 {v[0]:.0f}, 꼬치 하나 {v[1]:.1f} 뉴턴" for k, v in cp.items()))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add(f"실제 입체끼리 겹침 0({len(POSES)}자세)", v <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    rows.add("스치는 틈: 본과 랙 0.3, 랙과 덮개 0.5, 덮개와 손잡이 3, 꼬치 끝과 손잡이 1",
             GZ[0] - PAN_T >= 0.29 and CZ[0] - GZ[1] >= 0.49 and HZ[0] - CZ[1] >= 2.9 and HZ[0] - SK_END >= 0.9,
             f"본 {GZ[0] - PAN_T:.1f}, 덮개 {CZ[0] - GZ[1]:.1f}, 손잡이 {HZ[0] - CZ[1]:.1f}, 꼬치 끝 {HZ[0] - SK_END:.1f} mm")
    m = movers(ASM)
    z = (0, 0, 1)
    order = [("본", S0["본"], z, 40.0), *((f"꼬치 {h}", S0[f"꼬치 {h}"], z, 40.0) for h in HOLES), ("톱니바퀴", m["톱니바퀴"], z, 30.0),
             ("왼쪽 랙", m["왼쪽 랙"], z, 30.0), ("오른쪽 랙", m["오른쪽 랙"], z, 30.0), ("살창 덮개", S0["살창 덮개"], z, 30.0), ("손잡이", m["손잡이"], z, 20.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위, 덮개를 끝까지 지남, 손잡이에 안 닿음", SK % 5 == 0 and SK_END >= COL_Z and SK_END < HZ[0], f"{CUT_TXT}. 앞 끝 {SK_END:g}, 덮개 돋움 앞면 {COL_Z:g}")
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and 4 <= len(T) <= 9 and named == set(HOLES)
    rows.add("학생 글: 기호와 어려운 단위 없음, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def front(th):
    at = lambda g: affinity.translate(g, 0, CY)                                  # noqa: E731
    d = dict(gear=at(rot(gear_plan().difference(circ(BORE_R)), th)), boss=at(circ(BOSS_R)),
             rl=affinity.translate(rack_plan(-1), 0, CY - dy_of(th)), rr=affinity.translate(rack_plan(1), 0, CY + dy_of(th)),
             ml=affinity.translate(rack_marks(-1), 0, CY - dy_of(th)), mr=affinity.translate(rack_marks(1), 0, CY + dy_of(th)),
             cover=cover_plan(), handle=at(rot(handle_plan(), th)), knob=at(circ(KNOB_PR, pol(KNOB_R, ARM_A + th))),
             dee=at(rot(d_shape(), th)), stops=unary_union([at(circ(STOP_PR, p)) for p in stop_points()]), ticks=at(cover_marks()))
    return d


def draw_panel(f):
    f.path(panel_outline().difference(unary_union([K.fit_hole(*K.hole(h)) for h in HOLES])), "#f1f5f9", "#64748b", 1.0)
    f.path(cyl_marks(), "#334155", "none", 0)
    f.path(circ(POST_R, C), "#cbd5e1", "#475569", 1.0)


def draw_racks(f, g):
    for k in ("rl", "rr"):
        f.path(g[k], "#fcd34d", "#a16207", 1.1, 0.95)
    for k in ("ml", "mr"):
        f.path(g[k], "#1f2937", "none", 0)


def draw_assembly():
    f = K.Fig(1500, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "흐린 선은 손잡이를 시계 방향 끝으로 돌렸을 때예요. 왼쪽 랙은 올라가고 오른쪽 랙은 내려가요.", "s", "start", px=True)
    f.at(750, 940, 4.4)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    draw_panel(f)
    g, q = front(ASM), front(-TH_M)
    f.path(g["gear"], "#fca5a5", "#b91c1c", 1.0)
    draw_racks(f, g)
    f.path(g["cover"], "#93c5fd", "#1d4ed8", 1.0, 0.5)
    f.path(g["ticks"], "#1f2937", "none", 0)
    for h in HOLES:
        f.skewer_end(*K.hole(h), name="")
    f.path(g["stops"], "#93c5fd", "#1d4ed8", 1.2)
    f.path(g["handle"], "#cbd5e1", "#334155", 1.2, 0.95)
    f.path(g["dee"], "#fca5a5", "#b91c1c", 1.0)
    f.path(g["knob"], "#ef4444", "#7f1d1d", 1.2)
    for k in ("rl", "rr", "handle", "knob"):
        f.path(q[k], "none", "#334155", 0.8)
    f.arc_arrow(0, CY, 60.0, 112, 150)
    f.label(-44, CY + 52, -130, 172, "왼쪽 랙(눈금)", "end", "s")
    f.label(44, CY + 52, 130, 172, "오른쪽 랙(눈금)", "start", "s")
    f.label(*(np.array(pol(KNOB_R, ARM_A)) + C), -130, 150, "손잡이 알", "end", "s")
    f.label(stop_points()[0][0], stop_points()[0][1] + CY, -130, 118, "멈춤 기둥", "end", "s")
    f.label(0.0, CY - 17.0, -130, 92, "바늘과 금", "end", "s")
    f.label(-66, 60, -130, 60, "살창 덮개", "end", "s")
    f.label(-ROD_X, 40, -130, 36, "피스톤", "end", "s")
    f.label(9.0, CY + 22, 130, 150, "톱니바퀴(살창 속)", "start", "s")
    f.label(*K.hole("O12"), 130, 126, "랙이 걸린 꼬치(긴 홈 속)", "start", "s")
    f.label(*K.hole("R8"), 130, 92, "덮개와 본을 거는 꼬치", "start", "s")
    f.label(ROD_X + 10.8, 30, 130, 40, "새긴 실린더", "start", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1700, 1700)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"panel": (480, 430, 4.4), "cover": (1240, 430, 4.4), "rack-left": (260, 1190, 5.4), "rack-right": (620, 1190, 5.4), "pinion": (1050, 1090, 7.0), "handle": (1440, 1190, 6.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 30, p["label"].split("(")[0], "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 46, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1650, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}. 멈춤 고리는 쓰지 않아요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    g = front(ASM)
    pan = panel_outline().difference(unary_union([K.fit_hole(*K.hole(h)) for h in HOLES])).difference(cyl_marks())
    post = circ(POST_R, C)
    gear = unary_union([g["gear"], g["boss"]])
    racks = unary_union([g["rl"], g["rr"]])
    cover = unary_union([g["cover"]])
    hand = unary_union([g["handle"], g["knob"]])
    steps = [
        dict(cap=Tx[0], new=[pan, post], sk=HOLES),
        dict(cap=Tx[1], old=[pan], sk_old=HOLES, new=[g["gear"]]),
        dict(cap=Tx[2], old=[pan, gear], sk_old=HOLES, new=[racks]),
        dict(cap=Tx[3], old=[pan, gear, racks], sk_old=HOLES, new=[cover]),
        dict(cap=Tx[4], old=[pan, racks, cover], new=[hand]),
        dict(cap=Tx[5], old=[pan, racks, cover, hand], spin=[(0.0, CY, 48.0, 110, 160)], arrows=[(-55, 150, -55, 130), (55, 130, 55, 150)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=560,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda h: dict(kind="skewer", len=SK, at=h, solid=S_[f"꼬치 {h}"])          # noqa: E731
    return dict(turn=0, view=dict(az=22, el=12), steps=[
        dict(text=T[0], add=[pr("panel", S_["본"]), *(sk_(h) for h in HOLES)]),
        dict(text=T[1], add=[pr("pinion", m["톱니바퀴"])]),
        dict(text=T[2], add=[pr("rack-left", m["왼쪽 랙"]), pr("rack-right", m["오른쪽 랙"])]),
        dict(text=T[3], add=[pr("cover", S_["살창 덮개"])]),
        dict(text=T[4], add=[pr("handle", m["손잡이"])]),
        dict(text=T[5], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
