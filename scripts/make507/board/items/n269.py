# 269 결손 랙 틀 — 출력만으로 만들기
# 틀의 손잡이를 잡고 한쪽으로 밀면, 틀 안쪽 위와 아래에 엇갈려 있는 이가 번갈아 가운데 톱니바퀴에 닿아 톱니바퀴가 이쪽저쪽으로 번갈아 돌아요.
# 원본: src/mm507/models/m269.ts, kit/k269.ts, 설계표 docs/mm507-sheets/269.md(「변경」 절: 위 3, 아래 3, 위 4). 원본과 다른 것은 GUIDE["simplify"].
# 틀 안내: 고정 벽 없이, 틀의 좁은 긴 홈 둘을 고정 꼬치 둘에 걸어 곧게 미끄러지게 함(n283 방식). 긴 홈 끝이 꼬치에 닿는 것이 멈춤.
# 틀 전체를 살창 덮개가 덮고, 덮개 밖으로는 손잡이 기둥(틀과 한 몸)과 바늘 원판만 나옴.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 틀이 왼쪽으로 간 거리 u(0 에서 87.34) 하나로 정해짐.
# 앞뒤(z): 틀과 톱니바퀴 0.3~10.3 · 덮개 10.8~17.3 · 바늘 원판 17.8~21.3 · 손잡이 기둥 30.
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

NO = 269
NAME = "결손 랙 틀"
MODEL = "m269"
DEG = math.pi / 180

# ═════════════════ 톱니(설계표 원치수 1 단위 = 100 mm) ═════════════════
MOD, ZP = 1.5, 20
RP = MOD * ZP / 2                                         # 15
PIT = math.pi * MOD
BL = 0.15                                                 # 톱니바퀴 이 두께에서 뺀 틈
TA = math.tan(20 * DEG)
Y_TIP, Y_ROOT = 13.5, 16.875                              # 랙 이끝·이뿌리(설계표 그대로)
TIP_H, ROOT_H = 0.585, 1.813                              # 랙 이의 끝·뿌리 반 폭(설계표 윤곽)
TEETH = {"top": [0.0, PIT, 2 * PIT, 63.530, 68.242, 72.954, 77.667], "bot": [31.765, 36.477, 41.190]}
SEGS = [(-9.67, 19.095, 1), (22.095, 50.86, -1), (53.86, 87.337, 1)]      # u 구간, 도는 쪽(+1 반시계)
U = SEGS[-1][1]
U_STOPS = [0.0, (SEGS[0][1] + SEGS[1][0]) / 2, (SEGS[1][1] + SEGS[2][0]) / 2, U]      # 눈금 네 자리

# ═════════════════ 자리 ═════════════════
G = (-20.0, 90.0)                                         # 톱니바퀴 가운데(구멍 I8)
GX, GY = G
FX0, WALL0, FX1, FH = -6.0, 107.0, 133.0, 42.0            # 틀: 왼쪽 끝, 오른쪽 벽 안쪽·바깥, 반높이
SY, SXB = 30.0, 40.0                                      # 긴 홈 높이(위 +30, 아래 −30), 아래 홈이 시작하는 자리
POST_X, POST_Y = (93.1, 111.1), 29.0                     # 손잡이 기둥(틀 좌표)
POST_W, POST_TOP = 8.4, 28.0
POST_C = ((POST_X[0] + POST_X[1]) / 2, POST_Y)
SLOT_X0, SLOT_Y = 4.75, (24.2, 33.8)                      # 덮개의 손잡이 길(톱니바퀴 가운데 기준), 폭 9.6
CV = (-115.0, 115.0, 35.0, 145.0)                         # 덮개 x0, x1, y0, y1
H_SL = ["I11", "M5"]                                      # 틀이 걸리는 꼬치
H_SP = [c + r for r in ("3", "13") for c in "AFKPSU"]      # 덮개 받침 통 꼬치
H_G = "I8"                                                # 톱니바퀴 꼬치
HOLES = [H_G, *H_SL, *H_SP]

# ═════════════════ 앞뒤 ═════════════════
GZ = (0.3, 10.3)
CZ = (10.8, 17.3)
BOSS_R, BOSS_Z = 7.0, (GZ[1] - 0.01, 17.8)
D_R, D_F = 6.5, 3.2
D_Z = (BOSS_Z[1] - 0.01, 21.3)
DIAL_R, DIAL_Z = 11.5, (BOSS_Z[1], 21.3)
BORE_R = K.TURN_D / 2
CONE_Z = 14.2
SP_R = 4.8
SK, SKG = 25, 20
SK_END, SKG_END = -K.BOARD_T + SK, -K.BOARD_T + SKG        # 19, 14
ENG = 0.8
LAT_ROWS = (-14.6, -5.05, 5.05, 14.6)                       # 살창 가로 틈의 가운데 높이(톱니바퀴 가운데 기준, 틈 7.5)
LAT_SPAN, LAT_STRUT = 24.0, 2.5                           # 살창 세로 버팀 간격과 폭


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def rot(g, a, c=(0, 0)):
    return affinity.rotate(g, a, origin=c)


def theta(u):
    """틀이 u 만큼 왼쪽으로 갔을 때 톱니바퀴 각(도, 빈자리가 위일 때 90)"""
    cl = lambda v, a, b: min(b, max(a, v))                                      # noqa: E731
    return 90.0 + sum(s * (cl(u, a, b) - cl(0.0, a, b)) for a, b, s in SEGS) / RP / DEG


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def gear_plan():
    """톱니바퀴(가운데가 원점). 0도 쪽이 이 사이 빈자리"""
    return K.gear(ZP, MOD, deg=180.0 / ZP, bl=BL)


def tooth(x, s):
    """랙 이 하나(틀 좌표, y 는 톱니바퀴 가운데에서). s = 1 위(아래로 남), −1 아래"""
    return Polygon([(x - ROOT_H - 0.012, s * (Y_ROOT + 0.03)), (x - TIP_H, s * Y_TIP), (x + TIP_H, s * Y_TIP), (x + ROOT_H + 0.012, s * (Y_ROOT + 0.03))])


def slot_line(s):
    x0 = 0.0 if s > 0 else SXB
    return LineString([(x0, s * SY), (x0 + U, s * SY)])


def slot_plan(s):
    return slot_line(s).buffer(K.TURN_D / 2, 32)


@lru_cache(None)
def frame_plan():
    """틀(틀 좌표, y 는 톱니바퀴 가운데에서): 위아래 막대와 오른쪽 벽이 한 몸(왼쪽이 트임), 랙 이와 긴 홈"""
    body = box(FX0, -FH, FX1, FH).difference(box(FX0 - 5, -Y_ROOT, WALL0, Y_ROOT))
    g = unary_union([body, *(tooth(x, 1) for x in TEETH["top"]), *(tooth(x, -1) for x in TEETH["bot"])])
    return g.difference(unary_union([slot_plan(1), slot_plan(-1)])).buffer(0)


def post_plan():
    return box(POST_X[0], POST_Y - POST_W / 2, POST_X[1], POST_Y + POST_W / 2)


def post_mark():
    """손잡이 기둥 윗면 가운데 금"""
    return box(POST_C[0] - 0.6, POST_Y - POST_W / 2 - 1, POST_C[0] + 0.6, POST_Y + POST_W / 2 + 1)


def d_shape(e=0.0):
    """톱니바퀴 좌표의 D 모양(각 90도일 때 깎은 면이 아래)"""
    return circ(D_R + e).intersection(box(-D_F - e, -20, 20, 20))


def dial_arrow():
    """바늘(각 90도에서 아래를 가리키는 새긴 화살표) — 톱니바퀴 좌표"""
    a = unary_union([box(-0.7, -7.6, 0.7, -5.4), Polygon([(-2.0, -7.3), (2.0, -7.3), (0.0, -9.4)])])
    return rot(a, -90)


def stop_angles():
    """덮개 눈금 네 자리에서 바늘이 가리키는 각"""
    return [theta(u) + 180.0 for u in U_STOPS]


def dial_marks():
    """덮개의 바늘 눈금: 금과 점(차례 수). 톱니바퀴 가운데가 원점"""
    out = []
    for i, a in enumerate(stop_angles()):
        out.append(LineString([pol(21.0, a), pol(23.4, a)]).buffer(0.6, 4))
        out += [circ(0.8, pol(27.0 + 3.8 * k, a), 24) for k in range(i + 1)]
    return unary_union(out)


def post_ticks():
    """덮개의 틀 눈금: 손잡이 가운데가 오는 자리 네 금과 점"""
    out = []
    for i, u in enumerate(U_STOPS):
        x = POST_C[0] - u
        out.append(box(x - 0.6, 36.0, x + 0.6, 41.0))
        out += [circ(0.8, (x + (k - i / 2) * 3.8, 44.0), 24) for k in range(i + 1)]
    return unary_union(out)


@lru_cache(None)
def lattice():
    """살창(가로 틈 폭 7.5 mm, 손가락이 못 듦). 톱니바퀴 가운데가 원점"""
    keep = [circ(9.6), *(circ(K.FIT_D / 2 + 2.1, (K.hole(h)[0] - GX, K.hole(h)[1] - GY)) for h in HOLES),
            *(LineString([pol(21.0, a), pol(27.0 + 3.8 * i, a)]).buffer(2.9, 8) for i, a in enumerate(stop_angles()))]
    bars = [box(x + LAT_STRUT / 2, y - 3.75, x + LAT_SPAN - LAT_STRUT / 2, y + 3.75) for x in np.arange(-2 * LAT_SPAN, 2 * LAT_SPAN, LAT_SPAN) for y in LAT_ROWS]
    g = unary_union(bars).difference(unary_union(keep))
    return g.buffer(-1.4, join_style=2).buffer(1.4, 8)


def knob_way():
    return box(GX + SLOT_X0, GY + SLOT_Y[0], CV[1] + 5, GY + SLOT_Y[1])


@lru_cache(None)
def cover_plan():
    holes = [K.fit_hole(*K.hole(h)) for h in [*H_SL, *H_SP]]
    return box(CV[0], CV[2], CV[1], CV[3]).difference(unary_union([knob_way(), affinity.translate(lattice(), GX, GY), circ(BOSS_R + 0.4, G), *holes])).buffer(0)


def cover_eng():
    return affinity.translate(unary_union([dial_marks(), post_ticks()]), GX, GY)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def frame_local():
    m = K.prism(frame_plan(), *GZ) + K.prism(post_plan(), GZ[1] - 0.01, POST_TOP)
    return m - K.prism(post_mark(), POST_TOP - ENG, POST_TOP + 1.0)


@lru_cache(None)
def gear_local():
    m = K.prism(gear_plan(), *GZ) + cyl(BOSS_R, *BOSS_Z) + K.prism(d_shape(), *D_Z)
    m -= cyl(BORE_R, GZ[0] - 1.0, CONE_Z)
    m -= mf.Manifold.cylinder(BORE_R, BORE_R, 0.0, 64).translate((0, 0, CONE_Z - 0.001))
    return m


@lru_cache(None)
def dial_local():
    m = cyl(DIAL_R, *DIAL_Z) - K.prism(d_shape(0.08), DIAL_Z[0] - 1.0, DIAL_Z[1] + 1.0)
    return m - K.prism(dial_arrow(), DIAL_Z[1] - ENG, DIAL_Z[1] + 1.0)


@lru_cache(None)
def cover_local():
    return K.prism(cover_plan(), *CZ) - K.prism(cover_eng(), CZ[1] - ENG, CZ[1] + 1.0)


@lru_cache(None)
def spacer_local():
    return cyl(SP_R, 0.0, CZ[0]) - cyl(K.FIT_D / 2, -1.0, CZ[0] + 1.0, n=64)


def gear_at(u):
    return gear_local().rotate((0, 0, theta(u))).translate((GX, GY, 0))


def dial_at(u):
    return dial_local().rotate((0, 0, theta(u))).translate((GX, GY, 0))


def frame_at(u):
    return frame_local().translate((GX - u, GY, 0))


@lru_cache(None)
def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


def peg_end(h):
    return SKG_END if h == H_G else SK_END


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "살창 덮개": cover_local()}
    for h in H_SP:
        d[f"받침 통 {h}"] = spacer_local().translate((*K.hole(h), 0))
    for h in HOLES:
        d[f"꼬치 {h}"] = cyl(K.SKEWER_D / 2, -K.BOARD_T, peg_end(h), K.hole(h), 32)
    return d


def movers(u):
    return {"틀": frame_at(u), "톱니바퀴": gear_at(u), "바늘 원판": dial_at(u)}


ASM = 0.0
POSES = sorted({float(v) for v in np.linspace(0.0, U, 25)} | {float(v) for s in SEGS for v in s[:2] if 0 <= v <= U} | set(U_STOPS))


# ═════════════════ 끼임 ═════════════════
SAME = "틀은 긴 홈 속 꼬치를 따라 곧게 가고 톱니바퀴는 꼬치 둘레를 돌아서 윤곽 오차에 자리가 안 바뀜"


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "받침 통": ("fix", unary_union([fat(circ(SP_R, K.hole(h), 48)) for h in H_SP]), CZ[0]),
            "살창 덮개": ("fix", fat(cover_plan()), CZ[1]),
            "꼬치": ("fix", unary_union([fat(circ(K.SKEWER_D / 2, K.hole(h), 24)) for h in [*H_SL, *H_SP]]), SK_END),
            "톱니바퀴 꼬치": ("fix", fat(circ(K.SKEWER_D / 2, G, 24)), SKG_END),
            "톱니바퀴": ("P", fat(gear_plan().difference(circ(BORE_R))), GZ[1]),
            "바늘 원판": ("P", fat(circ(DIAL_R, n=64)), DIAL_Z[1]),
            "틀": ("F", fat(frame_plan()), GZ[1]),
            "손잡이 기둥": ("F", fat(post_plan()), POST_TOP)}


def fn_path(u, e):
    return {"P": (theta(u), G), "F": (0.0, (GX - u, GY))}


def paths():
    """손잡이 기둥을 잡고 밀기, 바늘 원판을 잡고 돌리기(물린 동안 틀이 따라감) — 긴 홈 끝에서 끝까지"""
    return [X.Path("손잡이를 밀어 틀을 끝에서 끝까지", fn_path, 0.0, U, "swing", hand=[("F", POST_C)], same=SAME),
            X.Path("바늘 원판을 잡고 돌리기", fn_path, 0.0, U, "swing", hand=[("P", (DIAL_R, 0.0))], same=SAME)]


def plays():
    p, r = BORE_R - K.SKEWER_D / 2, (K.TURN_D - K.SKEWER_D) / 2
    return {"P": [(0.0, p, 0.0), (0.0, -p, 0.0), (0.0, 0.0, p), (0.0, 0.0, -p)],
            "F": [(0.0, 0.0, r), (0.0, 0.0, -r)]}


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, paths(), plays=plays(), skip={frozenset(("톱니바퀴", "톱니바퀴 꼬치")): "제 축에 끼운 꼬치"},
                   rules=True, confirm=X.no_finger(pinch_solids))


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
    dict(file="269-frame.stl", label="랙 틀(위아래 이, 긴 홈, 손잡이 기둥 한 몸)", count=1, make=lambda: flat_make(frame_local()),
         pose="평평한 뒷면을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 25퍼센트"),
    dict(file="269-gear.stl", label="톱니바퀴(이 20개, 바늘 원판을 끼우는 통 한 몸)", count=1, make=lambda: flat_make(gear_local()),
         pose="톱니를 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 40퍼센트"),
    dict(file="269-cover.stl", label="살창 덮개(눈금을 새긴 앞판)", count=1, make=lambda: flat_make(cover_local()),
         pose="새긴 눈금이 위를 보게 눕혀 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="269-spacer.stl", label="덮개 받침 통", count=len(H_SP), make=lambda: flat_make(spacer_local()),
         pose="세워서 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="269-dial.stl", label="바늘 원판(화살표를 새긴 것)", count=1, make=lambda: flat_make(dial_local()),
         pose="새긴 화살표가 위를 보게 눕혀 뽑아요(서포트 없이). 벽 4겹, 채움 40퍼센트"),
]
SKEWERS = [dict(len=SK, count=len(H_SL) + len(H_SP), use="틀이 걸리고 덮개를 받치는 꼬치", at=[*H_SL, *H_SP]),
           dict(len=SKG, count=1, use="톱니바퀴 꼬치", at=[H_G])]
RINGS = {}
BUY = []
CUT_TXT = f"{SK} mm {len(H_SL) + len(H_SP)}개와 {SKG} mm 1개"

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="틀 안쪽 위와 아래에는 이가 있는 곳과 없는 곳이 엇갈려 있어요. 틀을 한쪽으로 계속 밀어도, 위의 이가 톱니바퀴에 닿으면 톱니바퀴의 윗부분이 틀을 따라가고, "
              "아래의 이가 닿으면 아랫부분이 틀을 따라가요. 그래서 톱니바퀴가 번갈아 반대로 돌아요. 이가 없는 곳을 지나는 짧은 동안에는 톱니바퀴를 돌리는 것이 없어요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 긴 꼬치는 {', '.join([*H_SL, *H_SP])} 구멍에, 짧은 꼬치는 {H_G} 구멍에 앞에서 꽂아 뒤판 뒷면까지 밀어 넣어요.",
        f"덮개 받침 통 {len(H_SP)}개를 위아래 줄의 꼬치에 끼워 뒤판에 붙여요.",
        "톱니바퀴를 짧은 꼬치에 끼워요. 통의 깎은 면이 아래를 보게 해요.",
        "랙 틀의 긴 홈 두 개를 가운데 쪽 꼬치 두 개에 걸어요. 틀을 오른쪽 끝까지 둔 채, 위쪽 첫 이가 톱니바퀴 맨 위의 빈자리에 들어가게 맞춰요.",
        "살창 덮개의 손잡이 길에 손잡이 기둥을 넣으면서, 덮개를 꼬치에 맞추어 받침 통에 닿을 때까지 고르게 눌러요.",
        "바늘 원판의 D 모양 구멍을 통의 깎은 면에 맞추어 끼워요. 화살표가 아래의 점 하나 금을 가리켜요.",
        "손잡이 기둥을 잡고 왼쪽 끝까지 천천히 밀어요. 기둥의 가운데 금이 점 하나, 둘, 셋, 넷 눈금에 올 때 바늘이 같은 점 수의 금을 가리키는지 보고, 다시 오른쪽으로 밀어 봐요.",
    ],
    ask=["틀을 왼쪽으로만 미는데 톱니바퀴는 몇 번 방향을 바꾸나요? 살창 속에서 그때 어느 쪽 이가 닿아 있나요?",
         "톱니바퀴의 피치 반지름은 15 mm 예요. 틀이 31 mm 갈 때 톱니바퀴는 몇 도 돌까요? 눈금 사이 거리와 바늘이 돈 각을 견주어 봐요.",
         "이가 없는 곳이 없이 위아래 이가 겹쳐 있으면 어떻게 될까요?"],
    simplify=[
        "원래 그림은 틀의 이가 위 4, 아래 4, 위 8, 아래 2개지만 길이를 줄여 위 3, 아래 3, 위 4개로 했어요. 이가 번갈아 엇갈리는 차례는 같아요.",
        "원래 그림은 한 방향으로 계속 가는 모습이지만 틀은 길이가 있어서, 끝에서 되밀어 왕복해요. 되밀면 차례가 거꾸로예요.",
        "원래 그림은 위아래 이 자리가 바로 이어져 있어 그대로면 양쪽에 함께 물려 잠길 수 있어요. 그래서 사이에 아무 이에도 닿지 않는 짧은 구간(3 mm)을 두었어요.",
        "원래 그림의 자루와 안내 덩어리 대신, 틀의 긴 홈 두 개를 고정 꼬치에 걸어 곧게 움직이게 하고 손잡이를 틀 앞의 기둥으로 옮겼어요.",
        "손가락이 이 사이에 끼지 않게 앞에 살창 덮개를 더했어요. 바늘 원판과 눈금도 더한 것이에요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 이가 없는 구간에서는 톱니바퀴가 자유로워요. 손대지 않으면 그대로 멈춰 있지만, 그때 원판을 돌려 놓으면 다음 이가 걸릴 수 있어요. "
         "틀이 뻑뻑하면 억지로 밀지 말고 되돌린 뒤 화살표를 눈금에 맞춰요. 긴 홈 속과 이를 사포로 조금 다듬으면 부드러워져요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 셈 ═════════════════
@lru_cache(None)
def mesh_table():
    """(겹친 넓이 최대, 틀이 0.4 가까울 때, 물린 동안 틈 최대, 구간 사이(멈춤)의 틈 최소)"""
    g0, fr = gear_plan(), frame_plan()
    a0 = a1 = hi = 0.0
    lo = 99.0
    for u in np.arange(0.0, U + 0.01, 0.1):
        u = min(float(u), U)
        g = affinity.translate(rot(g0, theta(u)), u, 0.0)       # 틀 좌표에서 톱니바퀴 가운데는 (u, 0)
        near = fr.intersection(box(u - 20, -20, u + 20, 20))
        a0 = max(a0, g.intersection(near).area)
        for d in (0.4, -0.4):
            a1 = max(a1, g.intersection(affinity.translate(near, 0, d)).area)
        d = g.distance(near)
        if any(a <= u <= b for a, b, _ in SEGS):
            hi = max(hi, d)
        elif any(SEGS[i][1] + 0.5 <= u <= SEGS[i + 1][0] - 0.5 for i in range(len(SEGS) - 1)):
            lo = min(lo, d)
    return a0, a1, hi, lo


def entry(err, i, back=False):
    """구간 사이에서 톱니바퀴가 err 도 틀어진 채 다음(back 이면 앞) 이가 들어올 때: 이가 밀어 제자리를 찾아 주면 참"""
    mid = (SEGS[i][1] + SEGS[i + 1][0]) / 2
    end = (SEGS[i][0] if back else SEGS[i + 1][1])
    end = min(max(end, 0.0), U)
    g0, fr, off = gear_plan(), frame_plan(), err
    for u in np.linspace(mid, end, int(abs(end - mid) / 0.25) + 2):
        u = float(u)
        near = fr.intersection(box(u - 20, -20, u + 20, 20))
        bad = lambda o: affinity.translate(rot(g0, theta(u) + o), u, 0.0).intersection(near).area > 0.02      # noqa: E731,B023
        if bad(off):
            nxt = next((off + s * k * 0.25 for k in range(1, 13) for s in (-1 if off > 0 else 1, 1 if off > 0 else -1) if not bad(off + s * k * 0.25)), None)
            if nxt is None:
                return False
            off = nxt
    return True


def entry_window():
    """틀어져도 다음 이가 걸리지 않는 각(도)"""
    ok = 0.0
    for e in np.arange(1.0, 9.01, 1.0):
        if all(entry(s * float(e), i, b) for s in (-1, 1) for i in (0, 1) for b in (False, True)):
            ok = float(e)
        else:
            break
    return ok


def peg_share(F, x, y, holes):
    """덮개를 앞으로 F 로 (x, y) 에서 당길 때, 곧은 판으로 보고 꼬치 하나가 받는 가장 큰 당김"""
    P = np.array([K.hole(h) for h in holes], float)
    c = P.mean(0)
    A = np.stack([np.ones(len(P)), P[:, 0] - c[0], P[:, 1] - c[1]], 1)
    w = np.linalg.solve(A.T @ A, np.array([F, F * (x - c[0]), F * (y - c[1])]))
    return float((A @ w).max())


def cover_pull():
    H, hs = X.HOLD, [*H_SL, *H_SP]
    return {"손잡이 기둥": max(peg_share(H, GX + POST_C[0] - u, GY + POST_Y, hs) for u in np.linspace(0, U, 30)),
            "바늘 원판": peg_share(H, GX, GY, hs)}


def slot_loads():
    """손잡이를 위아래로 50 뉴턴 밀 때 두 꼬치가 받는 힘과 홈 바깥쪽 살(양 끝이 붙은 보)의 굽힘"""
    H, L = X.HOLD, U
    wall = FH - SY - K.TURN_D / 2
    z = (GZ[1] - GZ[0]) * wall ** 2 / 6
    peg = beam = 0.0
    for u in np.linspace(0, U, 200):
        x1, x2 = u, SXB + u                                  # 틀 좌표에서 위 꼬치, 아래 꼬치의 자리
        F2 = H * (POST_C[0] - x1) / (x2 - x1)
        F1 = F2 - H
        peg = max(peg, abs(F1), abs(F2))
        for F, x, x0 in ((abs(F1), x1, 0.0), (abs(F2), x2, SXB)):
            a = min(max(x - x0, 0.0), L)
            b = L - a
            M = F * max(a * b * b, a * a * b, 2 * a * a * b * b / L) / L ** 2
            beam = max(beam, M / z)
    return peg, beam


def stress_rows():
    H = X.HOLD
    peg, beam = slot_loads()
    zs = GZ[1] - GZ[0]
    Lp = POST_X[1] - POST_X[0]
    root = (PIT / 2 - BL) + 2 * 1.25 * MOD * TA * 0.4                              # 톱니바퀴 이뿌리 두께(어림, 적게 잡음)
    tooth_s = 6 * H * (2.25 * MOD) / (zs * root ** 2)
    zg = (GZ[0] + GZ[1]) / 2
    zc = (CZ[0] + CZ[1]) / 2
    F_cov = H * (DIAL_Z[1] - zg) / (zc - zg)
    F_peg = math.hypot(F_cov - H, H * math.tan(20 * DEG))
    L = 2 * math.sqrt(D_R ** 2 - D_F ** 2)
    p_d = 6 * H * DIAL_R / ((D_Z[1] - D_Z[0]) * L ** 2)
    M_post = H * (POST_TOP - GZ[1])
    return [("손잡이 기둥 뿌리(앞 끝을 50 뉴턴으로 위아래로)", 1.5 * M_post / X.slab(Lp, POST_W), X.LIM_X),
            ("손잡이 기둥 뿌리(앞 끝을 50 뉴턴으로 미는 쪽으로)", 1.5 * M_post / X.slab(POST_W, Lp), X.LIM_X),
            ("톱니 이 뿌리(원판이나 손잡이를 잡은 채 50 뉴턴)", tooth_s, X.LIM_P),
            ("바늘 원판 D 모양 깎은 면 눌림(가장자리를 50 뉴턴으로 돌림)", p_d, X.LIM_P),
            (f"톱니바퀴 꼬치(원판을 옆으로 50 뉴턴, 덮개 구멍이 {F_cov:.0f} 뉴턴을 받고 꼬치에 {F_peg:.0f} 뉴턴)", X.skewer(F_peg, zg, K.SKEWER_D, "외팔"), X.LIM_SK),
            (f"틀이 걸린 꼬치(손잡이를 위아래로 50 뉴턴이면 꼬치에 {peg:.0f} 뉴턴, 뒤판과 덮개에 두 끝이 걸림)", X.skewer(peg, CZ[0], K.SKEWER_D, "두 끝"), X.LIM_SK),
            ("살창 가로 살(가운데를 앞에서 50 뉴턴으로 누름, 가장 얇은 살 2 mm, 양 끝이 버팀에 붙음)", H * (LAT_SPAN - LAT_STRUT) / 8 / (2.0 * (CZ[1] - CZ[0]) ** 2 / 6), X.LIM_P),
            ("긴 홈 바깥쪽 살의 굽힘(위 꼬치 힘이 홈 어디에 있든)", beam, X.LIM_P),
            ("긴 홈 끝이 꼬치에 닿음(손잡이를 50 뉴턴으로 끝까지 밂, 눌림)", H / (K.SKEWER_D * zs), X.LIM_P),
            ("틀 왼쪽 막대(끝을 앞으로 50 뉴턴, 덮개가 10 mm 앞에서 받음)", H * 10.0 / X.slab(FH - Y_ROOT, zs), X.LIM_P)]


def anchors():
    pts = [(GX + POST_C[0] - u, GY + POST_Y, POST_TOP) for u in (0.0, U / 2, U)]
    dial = [(*pol(DIAL_R, a, G), DIAL_Z[1]) for a in range(0, 360, 90)]
    return X.anchor_pull(box(CV[0], CV[2], CV[1], CV[3]), [K.hole(h) for h in [*H_SL, *H_SP]], {"손잡이 기둥": pts, "바늘 원판": dial})


def seen():
    def gear_(u):
        return [np.array((*pol(r, a + theta(u), G), GZ[1] + 0.05)) for r in (13.8, 15.5) for a in np.linspace(0, 360, 61)[:-1]]

    def racks_(u):
        out = []
        for s, xs in ((1, TEETH["top"]), (-1, TEETH["bot"])):
            for x in xs:
                w = GX - u + x
                if abs(w - GX) <= 12.0:
                    out += [np.array((w + dx, GY + s * y, GZ[1] + 0.05)) for dx in (-0.6, 0.0, 0.6) for y in (14.6, 16.0, 18.0, 19.0)]
        return out

    def solids(u):
        return [m for n, m in {**statics(), **movers(u)}.items() if n != "뒤판"]
    eye = X.model_eye((0.0, 1.8, 5.0), (0.0, 1.6, 0.03), (GX + 43.0, GY, CZ[1]), 50.0)
    return X.seen({"톱니바퀴 이": gear_, "톱니바퀴에 닿는 랙 이": racks_}, solids, [float(v) for v in np.linspace(0, U, 13)], eye)


# ═════════════════ 검사 ═════════════════
def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    left, right = GX - U + FX0, GX + FX1
    rows.add("자리: 꼬치가 뒤판 구멍에, 움직이는 것이 뒤판 안이고 바닥판 윗면 위, 틀이 덮개 가로 밖으로 안 나감",
             all(K.name_of(*K.hole(h)) == h for h in HOLES) and K.BOARD_X[0] <= left and right <= CV[1] and CV[2] > K.BASE_TOP and CV[3] <= K.BOARD_Y[1]
             and K.hole(H_G) == G and K.hole("I11") == (GX, GY + SY) and K.hole("M5") == (GX + SXB, GY - SY),
             f"틀 가로 {left:.1f}에서 {right:.1f}(덮개 {CV[0]:g}에서 {CV[1]:g}), 틀 아래 끝 {GY - FH:g}, 덮개 아래 끝 {CV[2]:g}(바닥판 윗면 {K.BASE_TOP:g}) mm")
    turns = [theta(SEGS[0][1]) - theta(0), theta(SEGS[1][1]) - theta(SEGS[1][0]), theta(SEGS[2][1]) - theta(SEGS[2][0])]
    rows.add("요점: 틀이 왼쪽으로만 갈 때 톱니바퀴가 반시계, 시계, 반시계로 번갈아 돌고, 도는 각은 틀이 간 거리를 피치 반지름 15 로 나눈 값",
             turns[0] > 60 and turns[1] < -60 and turns[2] > 60 and abs(turns[2] * DEG * RP - (SEGS[2][1] - SEGS[2][0])) < 1e-6,
             f"위 이 구간 {turns[0]:.1f}도, 아래 {turns[1]:.1f}도, 위 {turns[2]:.1f}도. 눈금 자리 u {', '.join(f'{u:.1f}' for u in U_STOPS)} mm 에서 바늘 각 {', '.join(f'{(a % 360):.1f}' for a in stop_angles())}도")
    a0, a1, hi, lo = mesh_table()
    rows.add("맞물림: 모든 자리에서 겹치지 않고(놀음으로 0.4 mm 가까워져도 거의), 물린 동안 이가 닿아 있고, 구간 사이에서는 어느 이에도 안 닿음",
             a0 < 1e-3 and a1 < 0.35 and hi < 0.6 and lo > 0.3,
             f"겹친 넓이 {a0:.4f}, 0.4 가까울 때 {a1:.3f} 제곱 mm, 물린 동안 틈 최대 {hi:.3f}, 멈춘 동안 틈 최소 {lo:.3f} mm")
    w = entry_window()
    rows.add("구간 사이에서 톱니바퀴가 조금 틀어져도 다음 이가 밀어 제자리를 찾음(앞뒤로 밀기 모두, 평면 셈)", w >= 3.0,
             f"틀어진 각 {w:.0f}도까지 걸리지 않음(이 하나는 18도). 그보다 많이 돌려 놓으면 이 끝끼리 맞부딪혀 걸릴 수 있어 학생 글에 적음")
    stop = [X.hit(frame_at(u), S0[f"꼬치 {h}"]) for u in (-0.6, U + 0.6) for h in H_SL]
    free = [X.hit(frame_at(u), S0[f"꼬치 {h}"]) for u in (0.0, U) for h in H_SL]
    rows.add("멈춤: 긴 홈 끝에서 끝까지 자유롭고, 0.6 mm 더 밀면 꼬치가 홈 끝에 막힘", max(free) <= X.TOL_V and min(stop) > 0.5,
             f"지나치게 밀 때 겹침 {min(stop):.1f}에서 {max(stop):.1f} 세제곱 mm, 끝 자리에서 {max(free):.4f}")
    side = min(FH - SY, SY - Y_ROOT) - K.TURN_D / 2
    tail = FX1 - (SXB + U + K.TURN_D / 2)
    rows.add("곧은 안내: 긴 홈 둘이 가로로 40 mm 떨어진 두 꼬치에 걸림, 홈 폭은 손가락(10 mm)이 못 드는 폭", K.TURN_D < 10.0 and side >= 7.0 and tail >= 2.5 and SXB >= 30,
             f"홈 길이 {U + K.TURN_D:.1f}, 폭 {K.TURN_D:.2f} mm, 홈 옆 살 {side:.1f}, 아래 홈 끝과 틀 끝 사이 살 {tail:.1f} mm. 기울 수 있는 각 {math.degrees(math.atan((K.TURN_D - K.SKEWER_D) / SXB)):.2f}도")
    pw = SLOT_Y[1] - SLOT_Y[0]
    rows.add("손잡이 길: 폭이 10 mm 아래, 기둥이 길 안에서 여유 있고 바늘 원판과 12 mm 넘게 떨어짐",
             pw < 10.0 and pw - POST_W >= 1.0 and math.hypot(POST_X[0] - U, POST_Y - POST_W / 2) - DIAL_R >= 12.0 and POST_X[0] - U - SLOT_X0 >= 1.0,
             f"길 폭 {pw:.1f}, 기둥 {POST_W:g}, 기둥 왼쪽 끝이 가장 가까울 때 원판과 {math.hypot(POST_X[0] - U, POST_Y - POST_W / 2) - DIAL_R:.1f} mm")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2))
    r = nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)])
    rows.pinch(r, "손가락 끼임(손잡이 밀기와 바늘 원판 돌리기): 뒤판, 바닥판, 받침 통, 살창 덮개, 꼬치, 톱니바퀴, 바늘 원판, 틀, 손잡이 기둥")
    zg_ = (GZ[0] + GZ[1]) / 2
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 바늘 원판을 앞으로 당기면 통에서 빠짐(부러지지 않음). 참고(판정 밖): 덮개가 꼬치 앞 끝을 안 받쳐 주는 나쁜 경우 "
                f"틀이 걸린 꼬치 하나가 {X.skewer(slot_loads()[0], zg_, K.SKEWER_D, '외팔'):.0f} 메가파스칼, 손잡이를 끝으로 밀 때 한 꼬치가 50 뉴턴을 다 받으면 {X.skewer(X.HOLD, zg_, K.SKEWER_D, '외팔'):.0f} 메가파스칼")
    rows.pegs(anchors(), len(H_SL) + len(H_SP))
    cp = cover_pull()
    lim_c = X.PEG_LIM * min(CZ[1] - CZ[0], K.BOARD_T) / K.BOARD_T
    rows.add(f"손잡이나 원판을 앞으로 50 뉴턴 당겨도 덮개가 꼬치에서 안 빠짐: 꼬치 하나 {lim_c:.1f} 뉴턴 아래(곧은 판으로 셈)", max(cp.values()) <= lim_c,
             ", ".join(f"{k}: 꼬치 하나 {v:.1f} 뉴턴" for k, v in cp.items()))
    v, who, n = X.overlap(statics(), movers, POSES)
    rows.add(f"실제 입체끼리 겹침 0({len(POSES)}자세)", v <= X.TOL_V, f"겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    rows.add("스치는 틈: 뒤판과 틀 0.3, 틀과 덮개 0.5, 덮개와 바늘 원판 0.5",
             GZ[0] >= 0.29 and CZ[0] - GZ[1] >= 0.49 and DIAL_Z[0] - CZ[1] >= 0.49,
             f"뒤판 {GZ[0]:.1f}, 덮개 {CZ[0] - GZ[1]:.1f}, 원판 {DIAL_Z[0] - CZ[1]:.1f} mm")
    m = movers(ASM)
    z = (0, 0, 1)
    order = [*((f"꼬치 {h}", S0[f"꼬치 {h}"], z, 40.0) for h in HOLES), *((f"받침 통 {h}", S0[f"받침 통 {h}"], z, 40.0) for h in H_SP),
             ("톱니바퀴", m["톱니바퀴"], z, 40.0), ("틀", m["틀"], z, 40.0), ("살창 덮개", S0["살창 덮개"], z, 40.0), ("바늘 원판", m["바늘 원판"], z, 20.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위, 틀 꼬치는 덮개를 지나고 톱니바퀴 꼬치는 통 속에서 끝남",
             SK % 5 == 0 and SKG % 5 == 0 and SK_END >= CZ[1] and CZ[0] < SKG_END <= CONE_Z, f"{CUT_TXT}. 앞 끝 {SK_END:g}, {SKG_END:g}, 덮개 앞면 {CZ[1]:g}")
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in (*X.Rows.BAD, "뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and 4 <= len(T) <= 9 and named == set(HOLES)
    rows.add("학생 글: 기호와 어려운 단위 없음, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def front(u):
    at = lambda g: affinity.translate(g, GX, GY)                                 # noqa: E731
    th = theta(u)
    return dict(gear=at(rot(gear_plan().difference(circ(BORE_R)), th)), boss=at(circ(BOSS_R)),
                frame=affinity.translate(frame_plan(), GX - u, GY), post=affinity.translate(post_plan(), GX - u, GY),
                mark=affinity.translate(post_mark().intersection(post_plan()), GX - u, GY),
                cover=cover_plan(), dial=at(circ(DIAL_R)), dee=at(rot(d_shape(), th)), arrow=at(rot(dial_arrow(), th)),
                ticks=cover_eng(), spacers=unary_union([circ(SP_R, K.hole(h)) for h in H_SP]))


def draw_assembly():
    f = K.Fig(1500, 1040)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "흐린 선은 틀을 왼쪽 끝까지 민 모습이에요. 점 수가 같은 눈금끼리 짝이에요.", "s", "start", px=True)
    f.at(750, 920, 4.4)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g, q = front(ASM), front(U)
    f.path(g["spacers"], "#e2e8f0", "#64748b", 1.0)
    f.path(g["gear"], "#fca5a5", "#b91c1c", 1.0)
    f.path(g["frame"], "#fcd34d", "#a16207", 1.1, 0.95)
    f.path(g["cover"], "#93c5fd", "#1d4ed8", 1.0, 0.4)
    f.path(g["ticks"], "#1f2937", "none", 0)
    for h in HOLES:
        f.skewer_end(*K.hole(h), name="")
    f.path(g["dial"], "#cbd5e1", "#334155", 1.2, 0.95)
    f.path(g["dee"], "#fca5a5", "#b91c1c", 1.0)
    f.path(g["arrow"], "#111827", "none", 0)
    f.path(g["post"], "#ef4444", "#7f1d1d", 1.2)
    f.path(g["mark"], "#111827", "none", 0)
    for k in ("frame", "post"):
        f.path(q[k], "none", "#334155", 0.8)
    f.arc_arrow(GX, GY, 15.0, 120, 200)
    px = GX + POST_C[0]
    f.label(px, GY + POST_Y, 132, 160, "손잡이 기둥", "start", "s")
    f.label(GX + 118, GY - 30, 132, 62, "랙 틀(덮개 속)", "start", "s")
    f.label(GX + POST_C[0] - U_STOPS[1] + 0.6, GY + 38.5, 132, 172, "틀 눈금(점 수)", "start", "s")
    f.label(*pol(22.0, stop_angles()[3], G), 132, 82, "바늘 눈금(점 수)", "start", "s")
    f.label(100.0, 140.0, 132, 140, "받침 통 꼬치", "start", "s")
    f.label(*pol(8.0, 150, G), -132, 104, "바늘 원판", "end", "s")
    f.label(*pol(15.5, 200, G), -132, 82, "톱니바퀴(살창 속)", "end", "s")
    f.label(GX, GY + SY, -132, 130, "틀이 걸린 꼬치(긴 홈 속)", "end", "s")
    f.label(-80.0, 55.0, -132, 55, "살창 덮개", "end", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1700, 1680)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"cover": (850, 400, 5.6), "frame": (500, 1090, 5.6), "gear": (1180, 1090, 7.0), "dial": (1500, 1090, 7.0), "spacer": (850, 1470, 8.0)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 30, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 40, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1630, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}. 멈춤 고리는 쓰지 않아요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    g = front(ASM)
    gear = unary_union([g["gear"], g["boss"]])
    fr = unary_union([g["frame"], g["post"]])
    sp = g["spacers"].difference(unary_union([K.fit_hole(*K.hole(h)) for h in H_SP]))
    end = front(U)
    trim = lambda g_: g_.intersection(box(-140, 0, 112.5, 180))                      # noqa: E731  칸 밖으로 잘리지 않게(그림에서만)
    fr, cover = trim(fr), trim(g["cover"])
    steps = [
        dict(cap=Tx[0], new=[], sk=HOLES),
        dict(cap=Tx[1], sk_old=HOLES, new=[sp]),
        dict(cap=Tx[2], old=[sp], sk_old=HOLES, new=[g["gear"]]),
        dict(cap=Tx[3], old=[sp, gear], sk_old=HOLES, new=[fr]),
        dict(cap=Tx[4], old=[sp, fr], new=[cover]),
        dict(cap=Tx[5], old=[cover, g["post"]], new=[g["dial"].difference(unary_union([g["dee"], g["arrow"]]))]),
        dict(cap=Tx[6], old=[cover, end["post"], g["dial"].difference(g["arrow"])], arrows=[(GX + POST_C[0], GY + 38, GX + POST_C[0] - U, GY + 38)], spin=[(GX, GY, 20.0, 110, 170)]),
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
    sk_ = lambda h: dict(kind="skewer", len=SKG if h == H_G else SK, at=h, solid=S_[f"꼬치 {h}"])          # noqa: E731
    return dict(turn=0, view=dict(az=22, el=12), steps=[
        dict(text=T[0], add=[sk_(h) for h in HOLES]),
        dict(text=T[1], add=[pr("spacer", S_[f"받침 통 {h}"]) for h in H_SP]),
        dict(text=T[2], add=[pr("gear", m["톱니바퀴"])]),
        dict(text=T[3], add=[pr("frame", m["틀"])]),
        dict(text=T[4], add=[pr("cover", S_["살창 덮개"])]),
        dict(text=T[5], add=[pr("dial", m["바늘 원판"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
