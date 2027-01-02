# 388 우드워스 대패 기계의 이송 롤러 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m388.ts, 설계표 docs/mm507-sheets/388.md.
# 요점: 위의 이 달린 롤러를 돌리면 이가 판재 윗면에 물려 판재를 밀어 보내고, 판재 밑의 매끈한 롤러는 판재에 닿아 반대로 따라 돌며 받친다.
#
# 설계표와 다른 것은 GUIDE["simplify"]. 이가 미끄러지지 않게 판재 윗면 가운데에 이 골(랙)을 미리 파 두었다.
# 두 롤러와 물리는 자리는 좁은 창(폭 6) 덮개 안에 있고, 판재의 두 끝은 덮개 밖에 나와 있어 움직임이 바로 보인다.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 각은 반시계 +. 롤러 자기 원점 = 제 축.
import math
import os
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

NO = 388
NAME = "우드워스 대패 기계의 이송 롤러"
MODEL = "m388"
DEG = math.pi / 180

# ═════════════════ 자리와 치수 ═════════════════
H_U, H_L = "K13", "K4"
U, L = K.hole(H_U), K.hole(H_L)                          # (0, 140), (0, 50)
MOD, TEETH = 2.5, 28
RP = MOD * TEETH / 2                                     # 위 롤러의 구르는 반지름 35
RA = RP + MOD                                            # 이 끝 37.5
RF = RP - 1.25 * MOD                                     # 이뿌리
RL = 35.0                                                # 아래 매끈한 롤러(구르는 반지름과 같게 해서 두 롤러가 같은 빠르기)
BL = 1.4                                                 # 이 골을 넓힌 양(틈)
BY0, BY1 = L[1] + RL, U[1] - RP + 0.7                     # 판재 밑, 윗면 85, 105.7(골 사이 살이 2 mm 남게 낮춤)
Y_P = U[1] - RP                                          # 이가 구르는 높이 105
LB = 176.0                                               # 판재 길이
TRAVEL = 30.0                                            # 판재가 가운데에서 가는 거리(양쪽)
TH_END = TRAVEL / RP / DEG                               # 68.75도
PITCH = math.pi * MOD
RACK_K = 5                                               # 가운데에서 양쪽으로 골 수
Z_B0, Z_B1 = 0.6, 16.6                                   # 판재 앞뒤
Z_G0, Z_G1 = 1.8, 16.6                                   # 위 롤러(뒤를 1.8 띄움: 뒤판 위 5 mm 틈으로 손가락 끝이 1.1 까지 들어옴)
Z_LR1 = 16.4                                             # 아래 롤러 앞면
Z_C0, Z_C1 = 17.2, 23.2                                  # 덮개 앞판 뒷면, 앞면
# 판재 앞면의 안내 홈과 덮개 안쪽의 안내 턱
Y_G = 95.0
G_W, G_D = 5.6, 3.0                                      # 홈 폭, 깊이
RIB_W, RIB_D, RIB_HALF = 4.4, 2.7, 30.0                  # 턱 두께, 나온 길이, 반 길이
G_HALF = RIB_HALF + TRAVEL                               # 홈 반 길이(이 끝이 턱 끝에 닿으면 멈춤)
NECK_R, HOLE_GAP, KEY_GAP, FLAT = 10.0, 0.3, 0.15, 8.2
Z_J, Z_STUB = 23.9, 36.0                                 # 둥근 목 끝(D 모양 시작), D 끝
Z_PIN = 30.5
Z_BORE = 24.5
Z_KN0, Z_KN1, Z_TIP = 24.0, 39.0, 53.0                   # 손잡이 뒷면, 굵은 곳 시작, 앞 끝
NECK_K, KNOB_R = 12.5, 16.0
HALF_W, Y_TOP, Y_BOT = 41.5, 181.0, 10.0                 # 덮개 몸의 반 폭, 위, 아래
ROOM_X = 38.5
NOTCH = (84.0, 107.0)                                    # 옆벽에서 판재가 지나는 틈의 아래, 위
LEDGE = (81.0, 84.0)                                     # 받침대 윗판(윗면 84: 판재와 1 mm)
LEDGE_X = 80.0
LEG = (70.0, 74.0)
H_PEG = ("F14", "P14", "F11", "P11", "C14", "S14", "C6", "S6", "C3", "S3", "B6", "T6", "B3", "T3")
POST_R = 6.0
SLOT_W, RIB, TIE = 6.0, 2.4, 3.0
SK_AXU, SK_AXL, SK_PEG, SK_PIN = 30, 25, 25, 20
PLAY_XY = 0.4
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def move(g, x, y, a=0.0):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)) if a else g, x, y)


def d_plan(e=0.0):
    return circ(NECK_R + e, n=192).intersection(box(-30.0, -30.0, FLAT + e, 30.0))


def teardrop_x(z, r, up, x0, x1):
    """x 축 방향 가로 구멍(눕히지 않고 뽑게 up 쪽에 45도 지붕)"""
    t = r / math.sqrt(2.0)
    sec = unary_union([circ(r, (0.0, z), 48), Polygon([(-t, z + up * t), (t, z + up * t), (0.0, z + up * 2 * t)])])
    return K.prism(sec, x0, x1).transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def groove(p, q, z_top, w=2.4):
    """z_top 면에 파는 45도 V 홈"""
    d = np.subtract(q, p) / math.dist(p, q)
    n = np.array((-d[1], d[0]))
    pts = []
    for c in (np.array(p), np.array(q)):
        pts += [(*(c + n * w / 2), z_top), (*(c - n * w / 2), z_top), (*c, z_top - w / 2), (*(c + n * w / 2), z_top + 0.5), (*(c - n * w / 2), z_top + 0.5)]
    return mf.Manifold.hull_points(np.array(pts, float))


def tidy(m):
    q = m
    for tol in (0.003, 0.005, 0.01, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(flip(q)) and X.watertight(q.translate((0, 0, -q.bounding_box()[2]))):
            break
    return q


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def gear_plan():
    """위 롤러(제 축이 원점). 처음 자리에서 이 하나가 바로 아래(270도)를 봄"""
    g = K.CM.involute_gear(TEETH, MOD, s=PITCH / 2, ra=RA, rf=RF)
    return g.buffer(0)


def gear_face_plan():
    """위 롤러를 앞에서 본 모습: 이, 두꺼운 테, 가운데 통, 살 다섯(창으로 도는 것이 보이고 재료를 아낌)"""
    holes = circ(RF - 4.5, n=192).difference(circ(13.0, n=96)).difference(unary_union([LineString([(0, 0), pol(RF, 270 + 36 + 72 * k)]).buffer(2.5) for k in range(5)]))
    return gear_plan().difference(holes)


def rack_cut(k, e=0.0):
    """판재 자기 좌표(x 가운데 0, y 는 세계 높이)의 k 번째 이 골: 압력각 20도 사다리꼴"""
    t = math.tan(20 * DEG)
    half = lambda y: PITCH / 4 + BL / 2 + (y - Y_P) * t      # noqa: E731
    y0, y1 = Y_P - 1.25 * MOD, BY1 + 1.0
    x = k * PITCH
    return Polygon([(x - half(y0), y0), (x + half(y0), y0), (x + half(y1), y1), (x - half(y1), y1)])


@lru_cache(None)
def board_plan():
    """판재의 앞에서 본 모습(자기 좌표: x 가운데 0, y 세계 높이)"""
    g = box(-LB / 2, BY0, LB / 2, BY1).difference(unary_union([rack_cut(k) for k in range(-RACK_K, RACK_K + 1)]))
    return g


def guide_plan():
    return LineString([(-G_HALF + G_W / 2, Y_G), (G_HALF - G_W / 2, Y_G)]).buffer(G_W / 2, 24)


def rib_plan():
    return LineString([(-RIB_HALF + RIB_W / 2, Y_G), (RIB_HALF - RIB_W / 2, Y_G)]).buffer(RIB_W / 2, 24)


def peg_xy():
    return [K.hole(h) for h in H_PEG]


def posts_plan(r=POST_R):
    """받침 꼬치 기둥(옆벽·받침대 다리에 붙음)"""
    out = []
    for x, y in peg_xy():
        inner = (math.copysign(LEG[1] - 1.0 if abs(x) > 60 and y < LEDGE[0] else HALF_W - 2.0, x), y)
        out.append(unary_union([circ(r, (x, y)), circ(r, inner)]).convex_hull)
    return unary_union(out)


def holes_plan():
    return unary_union([K.fit_hole(*p) for p in peg_xy()])


@lru_cache(None)
def body_outline():
    return box(-HALF_W, Y_BOT, HALF_W, Y_TOP).buffer(-6.0).buffer(6.0, 16)


def room_plan():
    return box(-ROOM_X, Y_BOT + 3.0, ROOM_X, Y_TOP - 3.0)


def notch_plan():
    return unary_union([box(s * (ROOM_X - 0.5), NOTCH[0], s * 120.0, NOTCH[1]) if s > 0 else box(-120.0, NOTCH[0], -(ROOM_X - 0.5), NOTCH[1]) for s in (-1, 1)])


def ledge_plan():
    out = []
    for s in (-1, 1):
        out.append(box(min(s * (ROOM_X), s * LEDGE_X), LEDGE[0], max(s * ROOM_X, s * LEDGE_X), LEDGE[1]))
        out.append(box(min(s * LEG[0], s * LEG[1]), K.BASE_TOP, max(s * LEG[0], s * LEG[1]), LEDGE[0] + 0.1))
    return unary_union(out)


@lru_cache(None)
def wall_plan():
    """덮개에서 뒤판까지 닿는 것(옆벽·위아래 벽·받침대·다리·꼬치 기둥)"""
    walls = body_outline().difference(room_plan()).difference(notch_plan())
    posts = posts_plan().difference(box(-ROOM_X, 0.0, ROOM_X, 300.0)).difference(box(-120.0, LEDGE[1] - 0.01, 120.0, NOTCH[1]))
    return unary_union([walls, ledge_plan(), posts]).difference(holes_plan())


def window_keep():
    keep = box(-ROOM_X + 2.5, Y_BOT + 6.0, ROOM_X - 2.5, Y_TOP - 6.0)
    ban = [circ(NECK_R + HOLE_GAP + 3.0, U), circ(6.5, L), box(-40.0, Y_G - 5.0, 40.0, Y_G + 5.0), posts_plan(POST_R + 1.5)]
    return keep.difference(unary_union(ban))


@lru_cache(None)
def windows():
    """앞판의 세로 창(폭 6)과 그 사이 가로 살"""
    keep = window_keep()
    out = []
    for i, x in enumerate(np.arange(-3, 4) * (SLOT_W + RIB)):
        ties = unary_union([box(x - 5, y - TIE / 2, x + 5, y + TIE / 2) for y in np.arange(Y_BOT + 6.0 + (i % 2) * 14.0, Y_TOP, 28.0)])
        g = box(x - SLOT_W / 2, 0.0, x + SLOT_W / 2, 200.0).intersection(keep).difference(ties)
        g = g.buffer(-2.2, 8).buffer(2.2, 8)
        out += [q for q in getattr(g, "geoms", [g]) if not q.is_empty and q.area > 30.0]
    return out


@lru_cache(None)
def plate_plan():
    return body_outline().difference(unary_union([*windows(), circ(NECK_R + HOLE_GAP, U), K.fit_hole(*L), holes_plan()]))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def upper():
    """위 롤러(제 축이 원점): 이 달린 바퀴, 둥근 목(덮개 구멍), D 모양 끝(손잡이)"""
    m = K.prism(gear_face_plan(), Z_G0, Z_G1)
    m += cyl(NECK_R, Z_G1 - 0.01, Z_J, n=192) + K.prism(d_plan(), Z_J - 0.01, Z_STUB)
    roof = mf.Manifold.cylinder(K.TURN_D / 2 * 1.15, K.TURN_D / 2, 0.02, 64).translate((0, 0, Z_BORE - 0.01))        # 구멍 끝을 원뿔로(뜬 천장이 없게)
    return tidy(m - cyl(K.TURN_D / 2, Z_G0 - 1.0, Z_BORE, n=64) - roof - teardrop_x(Z_PIN, K.FIT_D / 2, 1, -20.0, 20.0))


@lru_cache(None)
def knob():
    m = cyl(NECK_K, Z_KN0, Z_KN1 + 0.01, n=192) + cyl(KNOB_R, Z_KN1, Z_TIP, n=192)
    m -= groove(pol(3.0, 90), pol(KNOB_R - 4.5, 90), Z_TIP)
    m -= mf.Manifold.cylinder(3.1, 0.05, 3.0, 48).translate((*pol(KNOB_R - 4.5, 90), Z_TIP - 2.5))          # 줄 끝의 원뿔 점(가리키는 쪽, 뜬 천장 없음)
    return tidy(m - K.prism(d_plan(KEY_GAP), Z_KN0 - 1.0, Z_STUB + 0.3) - teardrop_x(Z_PIN, K.FIT_D / 2, -1, -20.0, 20.0))


def lower_face_plan():
    """아래 롤러: 테, 가운데 통, 살 다섯"""
    rim = circ(RL, n=256).difference(circ(RL - 3.0, n=192))
    spokes = unary_union([LineString([(0, 0), pol(RL - 3.0, 90 + 72 * k)]).buffer(2.4 if k == 0 else 1.6) for k in range(5)])
    return unary_union([rim, circ(6.5), spokes]).buffer(0)


@lru_cache(None)
def lower():
    m = K.prism(lower_face_plan(), Z_G0, Z_LR1)
    return tidy(m - cyl(K.TURN_D / 2, -1.0, 40.0, n=64))


@lru_cache(None)
def board():
    """판재(자기 좌표). 앞면 위 가운데에 안내 홈, 아래쪽에 비스듬한 줄 홈"""
    m = K.prism(board_plan(), Z_B0, Z_B1) - K.prism(guide_plan(), Z_B1 - G_D, Z_B1 + 1.0)
    for x in np.arange(-75.0, 76.0, 10.0):
        m -= groove((x - 3.0, BY0 - 2.0), (x + 2.0, BY0 + 3.0), Z_B1, 1.6)       # 밑 모서리까지 트여 얇은 살이 안 남음
    return tidy(m)


@lru_cache(None)
def cover():
    m = K.prism(wall_plan(), 0.0, Z_C0 + 0.01) + K.prism(unary_union([plate_plan(), wall_plan()]).difference(unary_union([circ(NECK_R + HOLE_GAP, U), K.fit_hole(*L), holes_plan()])), Z_C0, Z_C1)
    m += K.prism(rib_plan(), Z_C0 - RIB_D, Z_C0 + 0.01)
    m = m.as_original().simplify(0.02)
    return m - groove(pol(KNOB_R + 1.0, 90, U), pol(KNOB_R + 6.0, 90, U), Z_C1, 2.0)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def pin_solid():
    return cyl(K.SKEWER_D / 2, -SK_PIN / 2, SK_PIN / 2, n=32).rotate((0, 90, 0)).translate((0, 0, Z_PIN))


def board_holes():
    return unary_union([K.fit_hole(*p) for p in [*peg_xy(), U, L]])


@lru_cache(None)
def statics():
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(board_holes()), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "덮개": cover(),
         "위 축 꼬치": sk(U, -K.BOARD_T, -K.BOARD_T + SK_AXU), "아래 축 꼬치": sk(L, -K.BOARD_T, -K.BOARD_T + SK_AXL)}
    for h, c in zip(H_PEG, peg_xy()):
        d[f"받침 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def xc_of(th):
    """위 롤러 각(도) → 판재 가운데 x"""
    return RP * th * DEG


def movers(th, xc=None):
    xc = xc_of(th) if xc is None else xc
    up = lambda m: m.rotate((0, 0, th)).translate((U[0], U[1], 0))          # noqa: E731
    return {"위 롤러": up(upper()), "손잡이": up(knob()), "잠금 꼬치": up(pin_solid()),
            "아래 롤러": lower().rotate((0, 0, -xc / RL / DEG)).translate((L[0], L[1], 0)),
            "판재": board().translate((xc, 0, 0))}


# ═════════════════ 맞물림: 이를 고정해 두고 판재가 놀 수 있는 거리 ═════════════════
def rack_free(th, e):
    """위 롤러를 th 에 두고 윤곽이 e 통통할 때 판재가 겹치지 않고 있을 수 있는 가운데 x 의 (가장 작은 것, 가장 큰 것) - 설계 자리. 없으면 None"""
    g = move(gear_plan().buffer(e, 4) if e else gear_plan(), U[0], U[1], th)
    b = board_plan().buffer(e, 4) if e else board_plan()
    shapely.prepare(g)
    ok = lambda d: g.intersection(move(b, xc_of(th) + d, 0.0)).area < 0.002      # noqa: E731
    d0 = next((d for d in sorted(np.arange(-150, 151) * 0.01, key=abs) if ok(d)), None)
    if d0 is None:
        return None
    ends = []
    for s in (1, -1):
        d = d0
        while abs(d) < 4.0 and ok(d + s * 0.02):
            d += s * 0.02
        ends.append(float(d))
    return ends[1], ends[0]


def mesh_rows():
    out = {}
    for e in (0.0, 0.3, -0.3):
        got = [rack_free(float(t), e) for t in np.linspace(-TH_END, TH_END, 56)]
        out[e] = None if any(q is None for q in got) else (min(b - a for a, b in got), max(b - a for a, b in got), max(max(abs(a), abs(b)) for a, b in got))
    return out


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def flip(m):
    return flat_make(m.rotate((180, 0, 0)))


PARTS = [
    dict(file="388-top-roller.stl", label="위 롤러(이 20개, 둥근 목과 D 모양 끝이 한 몸)", count=1, make=lambda: flat_make(upper()),
         pose="이 달린 바퀴의 뒷면을 바닥에 놓고 D 모양 끝이 위로 서게 뽑아요(서포트 없이). 벽 6겹, 채움 30퍼센트, 노란색"),
    dict(file="388-knob.stl", label="손잡이(표시 홈)", count=1, make=lambda: flip(knob()), pose="표시 홈 면을 바닥에 놓고 구멍이 위로 가게 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="388-low-roller.stl", label="아래 매끈한 롤러(살 다섯, 굵은 살이 표시)", count=1, make=lambda: flat_make(lower()), pose="눕혀서 뽑아요(서포트 없이). 벽 4겹, 회색"),
    dict(file="388-plank.stl", label="판재(윗면에 이 골, 앞면에 안내 홈)", count=1, make=lambda: flat_make(board()),
         pose="뒷면을 바닥에 놓고 안내 홈이 위로 가게 눕혀 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트, 나무색"),
    dict(file="388-cover.stl", label="덮개(창 있는 앞판, 벽, 받침대와 다리, 꼬치 기둥 한 몸)", count=1, make=lambda: flip(cover()),
         pose="앞면을 바닥에 놓고 벽이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 15퍼센트"),
]
SKEWERS = [
    dict(len=SK_AXU, count=1, use="위 롤러의 축", at=[H_U]),
    dict(len=SK_AXL, count=1, use="아래 롤러의 축", at=[H_L]),
    dict(len=SK_PEG, count=len(H_PEG), use="덮개를 뒤판에", at=list(H_PEG)),
    dict(len=SK_PIN, count=1, use="손잡이를 위 롤러에 잠금", at=["손잡이"]),
]
RINGS = {}
BUY = []
CUT_TXT = f"{SK_AXU} mm 1개, {SK_AXL} mm {1 + len(H_PEG)}개, {SK_PIN} mm 1개"

GUIDE = dict(
    principle="위 롤러의 이가 판재 윗면의 골에 물려 있어요. 손잡이를 시계 반대 방향으로 돌리면 이가 아래에서 오른쪽으로 지나가며 판재를 오른쪽으로 밀어 보내요. "
              "판재 밑의 매끈한 롤러는 판재를 받치고, 판재가 지나가면 닿아서 시계 방향으로 따라 돌아요. 반대로 돌리면 판재도 되돌아와요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬고, 이와 골의 거스러미를 깨끗이 떼어요.",
        "덮개를 앞면이 아래로 가게 책 두 권 사이에 걸쳐 놓아요(밑에서 손잡이를 끼울 자리가 남게). 판재의 안내 홈을 덮개 안쪽의 긴 턱에 맞춰 옆 틈으로 내려놓고, 판재를 가운데에 둬요(양 끝이 같은 길이).",
        "위 롤러의 D 모양 끝을 덮개의 큰 구멍에 끼워요. 이 하나가 판재 가운데 골에 들어가게 해요.",
        "아래 롤러를 아래 구멍 자리에 놓아요. 테가 판재의 매끈한 밑면에 닿아요.",
        f"덮개 밑에서 손잡이를 D 모양 끝에 끼워요. 표시 홈이 위를 보게 하고, {SK_PIN} mm 꼬치를 옆에서 밀어 넣어 잠가요.",
        f"뒤판을 덮개 위에 덮고 {H_U}, {H_L} 구멍을 두 롤러에 맞춰요. 함께 잡고 세워 바닥판 홈에 끼운 뒤, {SK_AXU} mm 꼬치를 {H_U}, {SK_AXL} mm 꼬치를 {H_L} 뒤에서 끝까지 꽂아요.",
        f"덮개 앞에서 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요. 하나도 빼먹지 않아요.",
        "손잡이를 천천히 돌려 봐요. 판재는 오른쪽 끝과 왼쪽 끝에서 멈춰요. 멈추면 더 힘주지 말고 반대로 돌려 되돌려요.",
    ],
    ask=["손잡이를 시계 반대 방향으로 돌릴 때 위 롤러의 맨 아래 이는 어느 쪽으로 움직이나요? 판재가 가는 쪽과 비교해 봐요.",
         "위 롤러와 아래 롤러는 왜 서로 반대 방향으로 돌까요? 위 롤러에 이가 없다면 판재를 잘 보낼 수 있을까요?"],
    simplify=[
        "실제 대패 기계는 이가 나무를 눌러 파고들며 물어요. 여기서는 미끄러지지 않게 판재 윗면에 이 골을 미리 파 두었어요.",
        "판재는 끝없이 지나가지 않고 가운데에서 양쪽으로 30 mm 씩 오가요. 끝에서 멈추면 반대로 돌려요. 대패 날은 그림에 없어 넣지 않았어요.",
        "두 롤러와 물리는 자리는 좁은 창이 있는 덮개 안에 있어요. 손잡이는 위 롤러 앞에 달았어요.",
        "위 롤러와 아래 롤러를 같은 빠르기로 돌게 아래 롤러를 지름 70 mm, 이가 구르는 지름 70 mm 로 했어요.",
    ],
    note="모든 부품이 서포트 없이 뽑혀요. 벽 4겹, 채움 15퍼센트로 하고 위 롤러와 손잡이는 벽 6겹으로 해요. 이와 골에 첫 층이 옆으로 퍼진 자국이 있으면 꼭 깎아요. "
         "판재 밑면과 아래 롤러가 잘 닿는지 보고, 아래 롤러가 안 돌면 밑면의 거스러미를 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 힘과 응력 ═════════════════
def mass_g(m):
    return m.volume() * RHO


def hand_need(mu, slant):
    """손잡이 테를 돌리는 힘 N: 판재 끝에 1 N 짐, 판재 무게의 마찰(턱, 받침대), 두 롤러 축의 마찰, 이의 밀어내는 힘"""
    wb, wl, wu = (mass_g(m) * G9 for m in (board(), lower(), upper() + knob()))
    F = 1.0 + mu * wb                                          # 판재를 미는 힘(짐과 안내 턱·받침대 마찰)
    for _ in range(20):
        N = wb + F * math.tan(20 * DEG)                        # 아래 롤러가 받는 힘
        F = 1.0 + mu * wb + mu * (N + wl) * (K.TURN_D / 2) / RL
    T = F * RP + mu * (wu + F / math.cos(20 * DEG)) * (K.TURN_D / 2 + NECK_R)
    return T / KNOB_R / math.cos(slant * DEG)


def grip_row():
    """아래 롤러가 판재에 닿아 따라 도는가: 판재 무게가 주는 마찰력 대 축 마찰이 막는 힘"""
    wb, wl = mass_g(board()) * G9, mass_g(lower()) * G9
    out = []
    for mu in (0.2, 0.3, 0.5):
        push = mu * wb                                          # 판재가 테를 끌 수 있는 힘(눌림은 판재 무게만)
        drag = 0.3 * (wb + wl) * (K.TURN_D / 2) / RL            # 축 마찰(마찰 0.3)
        out.append((mu, push, drag))
    return wb, wl, out


def root_thick():
    arc = LineString([pol(RF + 0.5, 270 + u) for u in np.linspace(-9, 9, 361)])
    return gear_plan().intersection(arc).length


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    t = root_thick()
    Ft = H * KNOB_R / RP
    h = RA - RF - 0.5
    arm = Z_TIP - (Z_C0 + Z_C1) / 2
    # 판재 끝(x = LB/2 + TRAVEL)을 앞으로 당길 때 앞판 가장자리(x = HALF_W)가 받는 힘
    end = LB / 2 + TRAVEL
    Rf = H * (end + HALF_W) / (2 * HALF_W)
    span = NOTCH[1] - LEDGE[1]
    plate_s = Rf * span / 4 / (12.0 * (Z_C1 - Z_C0) ** 2 / 6)
    down = H * end / LEDGE_X                                    # 판재 끝을 아래로 누를 때 받침대 끝이 받는 힘
    ledge_s = down * (LEDGE_X - LEG[1]) / ((Z_C1 - 0.0) * (LEDGE[1] - LEDGE[0]) ** 2 / 6)
    return [(f"위 롤러의 D 모양 끝(손잡이 앞 끝을 {H:g} 뉴턴으로 옆으로 밀 때)", X.post_stress(H * (Z_TIP - Z_J), FLAT), X.LIM_X),
            ("위 롤러 둥근 목(같은 힘, 덮개 앞면에서)", X.post_stress(H * (Z_TIP - Z_C1), NECK_R, K.TURN_D / 2), X.LIM_X),
            ("손잡이 가는 목(같은 힘)", X.post_stress(H * (Z_TIP - Z_STUB), NECK_K, NECK_R), X.LIM_X),
            ("손잡이 잠금 꼬치(앞으로 50 뉴턴 당길 때, 두 곳에서 잘리는 힘)", H / (2 * math.pi * d * d / 4) * 4 / 3, X.LIM_SK),
            (f"위 축 꼬치(앞 끝을 밀 때 위 롤러 뒤가 받는 되밀림, 덮개 구멍이 앞을 받침)", X.skewer(H * arm / ((Z_C0 + Z_C1) / 2 - 2.0), 2.0, d, "외팔"), X.LIM_SK),
            (f"이 뿌리(이 하나가 {Ft:.0f} 뉴턴, 높이 {h:.1f}, 뿌리 두께 {t:.1f})", 6 * Ft * h / ((Z_G1 - Z_G0) * t ** 2), X.LIM_P),
            ("안내 턱(판재가 끝에 닿아 손잡이를 세게 비틀 때 턱 끝이 눌림)", Ft / (RIB_W * RIB_D), X.LIM_P),
            ("앞판(판재 끝을 앞으로 당길 때 틈 위아래 벽 사이에서 휨)", plate_s, X.LIM_P),
            ("받침대 윗판(판재 끝을 아래로 누를 때 다리 밖 부분이 휨)", ledge_s, X.LIM_P),
            ("덮개 창 사이 살(세로 살 2.4 를 30 사이 손가락으로 10 뉴턴 누를 때)", 10.0 * 30.0 / 4 / (2 * RIB * (Z_C1 - Z_C0) ** 2 / 6), X.LIM_P),
            ("받침 꼬치(덮개가 옆으로 밀릴 때 50 뉴턴을 둘이 나눔)", X.skewer(H / 2, 1.0, d, "외팔"), X.LIM_SK)]


def pull():
    pts = {"손잡이 앞 끝": [(U[0] + KNOB_R * math.cos(a * DEG), U[1] + KNOB_R * math.sin(a * DEG), Z_TIP) for a in range(0, 360, 45)],
           "덮개와 받침대 가장자리": [(x, y, Z_C1) for x in (-LEDGE_X, -HALF_W, HALF_W, LEDGE_X) for y in (Y_BOT, LEDGE[1], Y_TOP) if not (abs(x) > HALF_W and y != LEDGE[1])]}
    end = LB / 2 + TRAVEL
    more = {}
    for s in (-1, 1):
        # 판재 끝을 앞으로 당김: 덮개 앞판이 가까운 가장자리에서 판재를 누르고 있음(뒤판이 반대쪽을 받침)
        Rf = X.HOLD * (end + HALF_W) / (2 * HALF_W)
        more[f"{'오른' if s > 0 else '왼'}쪽 판재 끝을 앞으로 당김"] = [[((s * HALF_W, Y_G, Z_C0), np.array((0.0, 0.0, Rf)))]]
    return X.anchor_pull(wall_plan().intersection(box(-200.0, 0.0, 200.0, K.BOARD_Y[1])), peg_xy(), pts, more)


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것. 덮개 안의 두 롤러는 손가락이 못 들어가(창 검사) 넣지 않음. 판재는 덮개 밖에 나오므로 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    return {"손잡이": ("U", fat(circ(KNOB_R)), Z_TIP),
            "판재": ("b", fat(board_plan().difference(guide_plan())), Z_B1),
            "덮개(앞판, 벽, 받침대)": ("fix", fat(unary_union([body_outline(), wall_plan()])), Z_C1),     # 좁은 창은 메워 셈(손가락이 못 듦: 창 검사)
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def finger_solids(path, t, e):
    th = t if path.startswith("손잡이") else t / RP / DEG
    return [*statics().values(), *movers(th).values()]


def turn_path():
    def fn(t, e):
        return {"U": (t, U), "b": (0.0, (xc_of(t), 0.0))}
    return X.Path("손잡이를 돌림", fn, -TH_END, TH_END, "swing", hand=[("U", (KNOB_R, 0.0))], same="손잡이는 제 축에서 돌기만 하고 판재는 구르는 반지름만큼 곧게 감")


def push_path():
    def fn(t, e):
        return {"U": (t / RP / DEG, U), "b": (0.0, (t, 0.0))}
    return X.Path("판재를 손으로 밀고 당김(위 롤러가 따라 돎)", fn, -TRAVEL, TRAVEL, "swing", hand=[("b", (0.0, BY0))], same="판재는 곧게 밀리고 위 롤러는 구르는 반지름만큼 돎")


@lru_cache(None)
def nip():
    plays = {"U": lambda e: [(0.0, PLAY_XY, 0.0), (0.0, -PLAY_XY, 0.0), (0.0, 0.0, PLAY_XY), (0.0, 0.0, -PLAY_XY)],
             "b": lambda e: [(0.0, BL, 0.0), (0.0, -BL, 0.0), (0.0, 0.0, 0.6), (0.0, 0.0, -0.6)]}
    return X.Pinch(pinch_bodies, [turn_path(), push_path()], plays=plays, rules=True, confirm=X.no_finger(finger_solids))


def window_probe():
    """창마다 가는 손가락 끝(눌린 지름에서 살 0.3 을 뺀 공)을 앞에서 밀어 넣어 가장 깊이 가는 z. 창은 0.3 mm 크게 뚫린 것으로 봄"""
    plate = K.prism(plate_plan().buffer(-0.3, 8), Z_C0, Z_C1)
    r = 7.5 / 2 - 0.3
    pts = []
    for w in windows():
        core = w.buffer(-2.6)
        for g in getattr(core, "geoms", [core]):
            if not g.is_empty:
                pts += [g.exterior.interpolate(s) for s in np.arange(0.0, g.exterior.length, 9.0)]
    deep = 99.0
    ball = mf.Manifold.sphere(r, 24)
    for p in pts:
        lo, hi = Z_C0 - r, Z_C1 + r + 0.1
        for _ in range(12):
            m = (lo + hi) / 2
            if (ball.translate((p.x, p.y, m)) ^ plate).volume() > 0.01:
                lo = m
            else:
                hi = m
        deep = min(deep, hi - r)
    rad = 0.0
    for w in windows():
        a, b = 0.0, 8.0
        for _ in range(14):
            m = (a + b) / 2
            a, b = (a, m) if w.buffer(-m).is_empty else (m, b)
        rad = max(rad, b)
    return deep, rad, r, len(pts)


def back_probe():
    """덮개는 뒤판(위 끝 173)보다 위로 올라가 뒤쪽에 좁은 틈이 남음. 가는 손가락 끝을 뒤에서 밀어 넣어 가장 깊이 가는 z"""
    solid = [statics()["뒤판"], cover()]
    ball = mf.Manifold.sphere(7.5 / 2 - 0.3, 48)
    r, deep = 7.5 / 2 - 0.3, -99.0
    for x in np.arange(-30.0, 30.1, 6.0):
        for y in np.arange(K.BOARD_Y[1] + 0.5, Y_TOP - 3.0, 0.5):
            lo, hi = -20.0, 6.0                                  # 공 가운데의 z
            for _ in range(14):
                m = (lo + hi) / 2
                q = ball.translate((float(x), float(y), m))
                lo, hi = (lo, m) if sum(X.hit(q, o) for o in solid) > 0.01 else (m, hi)
            deep = max(deep, lo + r)
    return float(deep)


# ═════════════════ 검사 ═════════════════
def seen():
    def teeth(th):
        return [np.array((x, y, Z_G1 + 0.05)) for x in np.arange(-12.0, 12.1, 2.0) for y in np.arange(102.8, 112.0, 1.5)
                if move(gear_plan(), U[0], U[1], th).contains(Point(x, y))]

    def plank(th):
        return [np.array((x + xc_of(th), y, Z_B1 + 0.05)) for x in np.arange(-82.0, 82.1, 4.0) for y in (86.5, 90.0, 101.0)
                if abs(y - 101.0) > 0.1 or abs(x) > 45.0]

    def low(th):
        a = -xc_of(th) / RL / DEG
        return [np.array((*pol(r, a + 90 + 72 * k, L), Z_LR1 + 0.05)) for k in range(5) for r in np.arange(8.0, 34.0, 3.0)]

    def solids(th):
        return [cover(), *movers(th).values()]
    eye = X.model_eye((0.0, 2.0, 6.4), (0.0, 1.75, 0.0), (0.0, 97.5, 20.0), 60.0)
    return X.seen({"위 롤러의 아래쪽 이": teeth, "판재": plank, "아래 롤러": low}, solids, [float(t) for t in np.linspace(-TH_END, TH_END, 12)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    rows.add("자리: 두 축과 받침 꼬치가 뒤판 구멍, 덮개가 바닥판 위, 두 롤러가 덮개 방 안",
             all(K.name_of(*K.hole(h)) == h for h in (H_U, H_L, *H_PEG)) and wall_plan().bounds[1] >= K.BASE_TOP - 1e-6
             and room_plan().contains(circ(RA + 0.5, U)) and room_plan().contains(circ(RL + 0.5, L)),
             f"위 축 {H_U}, 아래 축 {H_L}(두 축 사이 {U[1] - L[1]:g}), 받침 {len(H_PEG)}개. 덮개 앞판 폭 {2 * HALF_W:g}, 받침대까지 폭 {2 * LEDGE_X:g}, 가장 위 {Y_TOP:g}. 판재 두 끝은 가장 멀리 x {LB / 2 + TRAVEL:g}")
    rows.add("요점: 위 롤러를 반시계로 돌리면 판재가 오른쪽으로, 아래 롤러는 시계로. 두 롤러의 닿는 점 빠르기가 판재와 같음",
             xc_of(10.0) > 0 and abs(RP - RL) < 1e-9 and abs(BY0 - (L[1] + RL)) < 1e-9,
             f"위 롤러 구르는 반지름 {RP:g}, 아래 롤러 반지름 {RL:g}: 위가 {2 * TH_END:.0f}도 돌면 판재는 {2 * TRAVEL:g} 가고 아래 롤러도 반대로 {2 * TH_END:.0f}도 돎. 판재 밑면은 아래 롤러 꼭대기 높이 {BY0:g}")
    cases = ["mesh_rows()", "window_probe()"]
    J, cpu = X.run_jobs(__file__, cases + X.pinch_jobs("nip()", 2))
    m = J["mesh_rows()"]
    ok_mesh = all(v is not None and v[1] < PITCH / 2 and v[2] < PITCH / 2 for v in m.values()) and m[0.0][0] > 0.15
    rows.add("이가 골에 물려 판재가 미끄러지지 않음: 위 롤러를 56자세에 세워 두고 판재가 놀 수 있는 거리를 잼(이 하나 간격 7.85 의 절반보다 훨씬 작아야 건너뛰지 못함)", ok_mesh,
             "; ".join(f"윤곽 {e:+g}: 끼어서 못 있는 자세 있음" if v is None else f"윤곽 {e:+g}: 놀음 {v[0]:.2f}에서 {v[1]:.2f}, 설계 자리에서 가장 벗어남 {v[2]:.2f}" for e, v in m.items()))
    wb, wl, gr = grip_row()
    rows.add("아래 롤러가 헛돌지 않고 따라 돎: 판재 무게만 실려도 마찰 0.2 부터 테를 끄는 힘이 축 마찰(0.3)보다 큼", all(p > d for _, p, d in gr),
             f"판재 {wb:.2f} 뉴턴, 아래 롤러 {wl:.2f} 뉴턴(속을 꽉 채운 무게). " + ", ".join(f"마찰 {mu:g}: 끄는 힘 {p:.3f} 대 막는 힘 {d:.3f}" for mu, p, d in gr))
    # 겹침
    poses = [float(t) for t in np.linspace(-TH_END, TH_END, 47)]
    v1, who1, n1 = X.overlap(S0, movers, poses)
    rows.add("실제 입체끼리 겹침 0", v1 <= X.TOL_V, f"{n1}자세: 겹침 최대 {v1:.4f} 세제곱 mm{'(' + who1 + ')' if v1 > 1e-6 else ''}")
    # 끝에서 멈춤
    stops = {s: X.first_stop(movers(s * TH_END, s * TRAVEL)["판재"], [S0["덮개"]], (s, 0, 0)) for s in (1, -1)}
    rows.add("판재가 롤러에서 빠지지 않음: 가운데에서 양쪽 30 갔을 때 덮개의 긴 턱이 홈 끝을 막음", all(t < 0.6 and v > 1e-6 for t, v in stops.values()),
             ", ".join(f"{'오른' if s > 0 else '왼'}쪽 끝에서 {t:.2f} mm 더 가면 막힘" for s, (t, v) in stops.items()))
    drop = {k: X.first_stop(movers(0.0)["판재"], [S0["덮개"], movers(0.0)["아래 롤러"], movers(0.0)["위 롤러"], S0["뒤판"]], d) for k, d in
            (("위로", (0, 1, 0)), ("앞으로", (0, 0, 1)), ("뒤로", (0, 0, -1)))}
    rows.add("판재가 안 빠짐: 위, 앞, 뒤 어느 쪽으로도 조금 가면 막힘", all(t < 1.5 and v > 1e-6 for t, v in drop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, _) in drop.items()))
    deep, rad, br, npt = J["window_probe()"]
    gap_notch = (NOTCH[1] - BY1, BY0 - LEDGE[1])
    end_gap = LB / 2 - TRAVEL - HALF_W
    rows.add("덮개 안으로 손가락이 못 듦: 창 어디에 밀어 넣어도 덮개 뒷면까지 못 가고, 옆 틈은 1.5 mm 아래", deep > Z_C0 and rad <= 3.1 and max(gap_notch) <= 1.5 and end_gap >= 16.0,
             f"창 {len(windows())}개(폭 {SLOT_W:g}), 창에 드는 가장 큰 원의 반지름 {rad:.2f}. 가는 손가락 끝(반지름 {br:.2f}), 창이 0.3 mm 크게 뚫렸을 때 {npt}자리에서 가장 깊은 곳 z {deep:.1f}(덮개 뒷면 {Z_C0:g}). "
             f"판재가 드나드는 옆 틈: 위 {gap_notch[0]:.1f}, 아래 {gap_notch[1]:.1f}. 판재 끝이 덮개에서 가장 가까울 때 {end_gap:.0f}")
    back = back_probe()
    rows.add("덮개 뒤의 틈(뒤판 위로 올라온 곳)으로 손가락 끝이 위 롤러에 안 닿음", back < Z_G0 - 0.3 and Y_TOP - 3.0 - K.BOARD_Y[1] <= 5.0,
             f"틈 높이 {Y_TOP - 3.0 - K.BOARD_Y[1]:.1f}, 가는 손가락 끝(반지름 3.45)을 뒤에서 밀면 z {back:.2f} 까지, 위 롤러 뒷면은 z {Z_G0:g}")
    worst = (99.0, "")
    for t in np.linspace(-TH_END, TH_END, 9):
        mm = {**S0, **movers(float(t))}
        worst = min(worst, X.finger_gap(U, KNOB_R, Z_TIP, {k: v for k, v in mm.items() if k not in ("손잡이", "위 롤러", "잠금 꼬치")}))
    rows.add("손잡이를 쥔 손가락이 다른 것과 떨어짐", worst[0] >= X.FING_NEED,
             f"손잡이 지름 {2 * KNOB_R:g}, 길이 {Z_TIP - Z_KN1:g}, 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    need = {mu: {"바로": float(hand_need(mu, 0.0)), "15도 비스듬히": float(hand_need(mu, 15.0))} for mu in X.MUS}
    rows.add(*X.hand_row({"손잡이 돌리기": need}))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임: 손잡이를 돌림, 판재를 직접 밀고 당김, 판재, 덮개, 받침대, 뒤판, 바닥판(덮개 안 두 롤러는 앞의 창 검사)")
    rows.stress(stress_rows(), note="돌리는 힘은 10 뉴턴, 잡고 누르고 비트는 힘은 50 뉴턴. 손잡이는 앞 끝에서 밀었음")
    rows.pegs(pull(), len(H_PEG))
    # 조립
    mv = movers(0.0)
    F, B = (0, 0, 1), (0, 0, -1)
    od = X.assembly([S0["덮개"]], [("판재", mv["판재"], B, 30), ("위 롤러", mv["위 롤러"], B, 45), ("아래 롤러", mv["아래 롤러"], B, 30),
                                  ("손잡이", mv["손잡이"], F, 30), ("잠금 꼬치", mv["잠금 꼬치"], (1, 0, 0), 30)])
    unit = [S0["덮개"], *mv.values()]
    tot = unit[0]
    for q in unit[1:]:
        tot = tot + q
    od += [("뒤판을 덮개에", max(X.hit(S0["뒤판"].translate((0, 0, -float(t))), tot) for t in range(0, 21)))]
    todo = [("위 축 꼬치", S0["위 축 꼬치"], B, 40), ("아래 축 꼬치", S0["아래 축 꼬치"], B, 40), *((f"받침 꼬치 {h}", S0[f"받침 꼬치 {h}"], F, 40) for h in H_PEG)]
    od += X.assembly([S0["뒤판"], S0["바닥판"], tot], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = sum(p["make"]().volume() * p.get("count", 1) for p in PARTS) / 1000.0
    rows.add("출력물 부피 300 세제곱 cm 아래", vol < 300.0, f"{vol:.0f} 세제곱 cm(속을 꽉 채운 부피), 부품 {sum(p.get('count', 1) for p in PARTS)}개")
    ok_len = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_AXU < Z_TIP and -K.BOARD_T + SK_PEG <= Z_C1 and -K.BOARD_T + SK_AXL <= Z_C1
    rows.add("꼬치 길이 5 mm 단위, 끝이 밖으로 안 나옴", ok_len, f"{CUT_TXT}. 위 축 끝 z {-K.BOARD_T + SK_AXU:g}(손잡이 속), 아래 축과 받침 꼬치 끝 {-K.BOARD_T + SK_PEG:g}(덮개 앞면 {Z_C1:g})")
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    rows.add("학생 글: 기호와 어려운 말 없음, 단계 5에서 9개", not bad and 5 <= len(T) <= 9, "맞음" if not bad else f"틀림 {bad}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
C_COVER, C_KNOB = ("#cbd5e1", "#475569"), ("#fde047", "#854d0e")
C_WOOD, C_GEAR, C_LOW = ("#e0bd85", "#8a6a3a"), ("#fbbf24", "#92400e"), ("#d1d5db", "#4b5563")


def gear_2d(th):
    return move(gear_face_plan().difference(circ(K.TURN_D / 2)), U[0], U[1], th)


def low_2d(th):
    return move(lower_face_plan().difference(circ(K.TURN_D / 2)), L[0], L[1], -xc_of(th) / RL / DEG)


def plank_2d(th):
    return move(board_plan(), xc_of(th), 0.0)


def stripes_2d(f, th):
    for x in np.arange(-75.0, 76.0, 10.0):
        f.path(LineString([(x - 1.0 + xc_of(th), BY0), (x + 2.0 + xc_of(th), BY0 + 3.0)]).buffer(0.8), "#8a6a3a", "none", 0)
    f.path(move(guide_plan(), xc_of(th), 0.0), "#b8925a", "#8a6a3a", 0.8)


def knob_2d(th):
    mark = unary_union([LineString([pol(3.0, 90 + th, U), pol(KNOB_R - 2.5, 90 + th, U)]).buffer(1.0), circ(2.4, pol(KNOB_R - 4.5, 90 + th, U))])
    return circ(KNOB_R, U), mark


def peg_name(f, h, c):
    """꼬치 끝과 구멍 이름: 이웃 꼬치가 가까워 이름은 구멍 바로 아래에"""
    f.skewer_end(*c, name="")
    f.text(c[0], c[1] - 9.5, h, "hn")


def draw_assembly():
    f = K.Fig(2000, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 50, "위 롤러를 반시계로 돌리면 이가 판재를 물어 오른쪽으로 보내고, 아래 롤러는 시계로 따라 돌아요", "s", "start", px=True)
    s = 3.8
    for ox, openit, title in ((520, False, "덮개를 씌운 모습"), (1480, True, "덮개를 연 모습(두 롤러와 판재)")):
        f.at(ox, 780, s)
        f.board(labels=True)
        f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
        f.text(0, -18, title, "t")
        if openit:
            f.path(wall_plan(), *C_COVER, 1.0, 0.9)
        f.path(plank_2d(0.0), *C_WOOD, 1.2)
        stripes_2d(f, 0.0)
        if openit:
            f.path(gear_2d(0.0), *C_GEAR, 1.2)
            f.path(low_2d(0.0), *C_LOW, 1.2)
            f.path(rib_plan(), "#94a3b8", "#475569", 1.0, 0.8)
            f.arc_arrow(U[0], U[1], RA + 4, 40, 110)
            f.arc_arrow(L[0], L[1], RL + 4, -30, -110)
        else:
            f.path(gear_2d(0.0), *C_GEAR, 1.2)                                   # 창으로 비쳐 보이는 두 롤러
            f.path(low_2d(0.0), *C_LOW, 1.2)
            f.path(unary_union([plate_plan(), wall_plan()]), *C_COVER, 1.0, 0.93)
            disc, mark = knob_2d(0.0)
            f.path(disc, *C_KNOB, 1.2)
            f.path(mark, "#854d0e", "none", 0)
            for h in H_PEG:
                c = K.hole(h)
                peg_name(f, h, c)
        for h, c in ((H_U, U), (H_L, L)):
            f.skewer_end(*c, name="")
            f.text(c[0], c[1] + 5.0, h, "hn")
        f.arrow_x = None
        if not openit:
            f.label(U[0] + 12, U[1] + 10, 60, 190, "손잡이(위 롤러를 돌림)", "start", "s")
            f.label(-20, 55, -110, 22, "덮개(좁은 창)", "start", "s")
            f.label(-75, BY0 + 10, -122, 130, "판재", "start", "s")
            f.label(LEDGE_X - 8, LEDGE[0], 66, 22, "받침대", "start", "s")
        else:
            f.label(-22, U[1] + 14, -112, 168, "이 달린 위 롤러", "start", "s")
            f.label(-18, L[1] - 10, -112, 22, "매끈한 아래 롤러", "start", "s")
            f.label(-72, BY0 + 10, -122, 130, "판재(윗면에 이 골)", "start", "s")
            f.label(22, Y_G, 60, 130, "안내 턱(홈 속)", "start", "s")
    f.text(1000, 855, "앞뒤 차례(앞에서부터): 손잡이, 덮개 앞판과 안내 턱, 판재와 두 롤러, 뒤판", "t", "middle", px=True)
    f.text(1000, 879, f"꼬치: {CUT_TXT}. 멈춤 고리 없음.", "s", "middle", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1500, 1150)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 3.0
    at = {"top-roller": (170, 190), "knob": (420, 190), "low-roller": (680, 190), "plank": (1150, 190), "cover": (750, 720)}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 22, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        g.path(K.D.man_slice(m, float(b[5] - 0.2)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.text(cx, cy + hh * s + 20, f"가로 {2 * hw:.0f}, 세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 1090, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}. 더 살 것은 없어요.", "판재는 나무색, 위 롤러는 노란색, 아래 롤러는 회색으로 뽑으면 잘 보여요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    pw, per, s = 440, 4, 1.65
    ph_pic = 330
    caps = [K._wrap(t, int((pw - 20) / 11.8)) for t in T]
    hs = [ph_pic + 20 + 15 * max(len(c) for c in caps[r * per:(r + 1) * per]) + 16 for r in range((len(T) + per - 1) // per)]
    f = K.Fig(per * (pw + 12) + 12, 50 + sum(h + 12 for h in hs))
    f.text(16, 28, f"{NO:03d} {NAME} — 만드는 순서", "h", "start", px=True)
    shell = unary_union([plate_plan(), wall_plan()])
    disc, mark = knob_2d(0.0)
    new, old = K.STEP_OLD_FILL, K.STEP_OLD_LINE
    for i, text in enumerate(T):
        r = i // per
        px, py = 12 + (i % per) * (pw + 12), 50 + sum(h + 12 for h in hs[:r])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{hs[r]}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/><text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{i + 1}</text>')
        f.at(px + pw / 2, py + ph_pic - 12, s)
        if i >= 5:
            f.board(labels=False)
            f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.0)
        if i == 0:
            for j, n in enumerate([SK_AXU, SK_AXL] + [SK_PEG] * len(H_PEG) + [SK_PIN]):
                x = -105 + 12.6 * j
                f.path(box(x, 40, x + K.SKEWER_D, 40 + n * 2), "#d9b47a", "#6b4f2a", 0.9)
                f.text(x + 2.5, 30, str(n), "n")
        elif i in (1, 2, 3, 4):
            f.path(shell, new, old, 0.9)
            f.path(plank_2d(0.0), *(C_WOOD if i == 1 else ("#e2e8f0", "#94a3b8")), 1.0)
            if i >= 2:
                f.path(gear_2d(0.0), *(C_GEAR if i == 2 else ("#e2e8f0", "#94a3b8")), 1.0)
            if i >= 3:
                f.path(low_2d(0.0), *(C_LOW if i == 3 else ("#e2e8f0", "#94a3b8")), 1.0)
            if i == 1:
                f.path(rib_plan(), "#f59e0b", "#b45309", 1.0, 0.7)
            if i == 4:
                f.path(disc, *C_KNOB, 1.0, 0.9)
                f.path(mark, "#854d0e", "none", 0)
                f.path(box(-SK_PIN / 2, U[1] - 2.6, SK_PIN / 2, U[1] + 2.6), "#d9b47a", "#6b4f2a", 1.0)
                f.text(0, U[1] + 24, "손잡이와 잠금 꼬치", "s")
        else:
            f.path(plank_2d(0.0), *C_WOOD, 0.9)
            f.path(shell, new, old, 0.9, 0.92)
            f.path(disc, *C_KNOB, 1.0)
            f.path(mark, "#854d0e", "none", 0)
            if i == 5:
                for h, c in ((H_U, U), (H_L, L)):
                    f.skewer_end(*c, name=h, dy=22.0 if h == H_U else 8.0)
            if i == 6:
                for h in H_PEG:
                    peg_name(f, h, K.hole(h))
            if i == 7:
                f.arc_arrow(U[0], U[1], KNOB_R + 5, 30, 150)
                f.arc_arrow(U[0], U[1], KNOB_R + 5, -30, -150)
        for n, line in enumerate(caps[i]):
            f.raw(f'<text x="{px + 10}" y="{py + ph_pic + 22 + 15 * n}" font-size="12.5" fill="#16202e">{line}</text>')
    return f.save(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} 만드는 순서")


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(0.0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("cover", S["덮개"]), pr("plank", m["판재"])]),
        dict(text=T[2], add=[pr("top-roller", m["위 롤러"])]),
        dict(text=T[3], add=[pr("low-roller", m["아래 롤러"])]),
        dict(text=T[4], add=[pr("knob", m["손잡이"]), sk_(SK_PIN, "손잡이", m["잠금 꼬치"])]),
        dict(text=T[5], add=[sk_(SK_AXU, H_U, S["위 축 꼬치"]), sk_(SK_AXL, H_L, S["아래 축 꼬치"])]),
        dict(text=T[6], add=[sk_(SK_PEG, h, S[f"받침 꼬치 {h}"]) for h in H_PEG]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
