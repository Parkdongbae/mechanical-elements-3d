# 223 부채꼴 기어 배열 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m223.ts, 키트 src/mm507/kit/k223.ts, 설계표 docs/mm507-sheets/223.md.
# 원문: 부채꼴 기어를 서로 다른 평면에 놓아, 맞물리는 부채꼴의 지름에 따라 상대 속도가 달라진다.
# 요점: 위 손잡이를 고르게 돌려도, 지금 물린 한 쌍의 반지름 비에 따라 아래 손잡이는 0.25, 0.875, 2, 0.875 배로 빠르기가 확 바뀌고 한 바퀴에 꼭 한 바퀴 돈다.
#
# 원본과 같은 것: 부채꼴 여덟(짝 넷)의 이 수와 자리, 끝 이 깎기, 층 순서, 두 축이 한 세로선. 1 단위 = 66.7 mm(두 축 사이 80 mm = 구멍 8칸, 모듈 2.667).
# 원본과 다르게 한 것: GUIDE.simplify. 부채꼴은 모두 덮개(좁은 창) 안에 있어 손가락이 닿지 않고, 손잡이 통 두 개만 밖에 있다.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 각은 반시계 +. 부채꼴 자기 원점 = 제 축.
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

NO = 223
NAME = "부채꼴 기어 배열"
MODEL = "m223"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k223.ts) ═════════════════
H_U, H_L = "K15", "K7"
U, L = K.hole(H_U), K.hole(H_L)
D = U[1] - L[1]                                        # 두 축 사이 80
SC = D / 1.2                                           # mm / 모델 단위
MOD = 0.04 * SC                                        # 모듈 2.667
BL = 1.6                                               # 짝의 이 사이(두 이를 0.8 씩 얇게)
ROOT = 1.45                                            # 이뿌리 깊이(모듈의 배)
TX = 0.6                                               # 설계표의 끝 이 이끝 상한에서 더 깎은 양
# 이름: (이 수 z, 남기는 이 수, 첫 이의 각, [(이 번호, 이끝 상한 모델 단위)], 짝 번호)
SEC = {"U1": (40, 9, 10.278, ((8, .8321),), 1), "L4": (20, 11, 197.695, ((0, .4328),), 1),
       "U2": (28, 7, 92.462, ((0, .5997), (6, .5689)), 2), "L2": (32, 7, 115.971, ((0, .6758), (6, .6486)), 2),
       "U3": (28, 7, 286.872, ((0, .5954), (5, .597)), 3), "L3": (32, 8, 24.612, ((0, .6753), (7, .6754)), 3),
       "U4": (12, 4, 177.544, ((0, .2735), (3, .272)), 4), "L1": (48, 3, 94.364, ((0, .9806), (2, .9649)), 4)}
PAIRS = (("U4", "L1"), ("U2", "L2"), ("U1", "L4"), ("U3", "L3"))      # 위 각 0~90, 90~180, 180~270, 270~360 에서 물리는 짝
PAIR_NO = (4, 2, 1, 3)
RATIO = (0.25, 0.875, 2.0, 0.875)
BASE_V = (0.0, -22.5, -101.25, -281.25, -360.0)
COLOR_KO = {1: "빨강", 2: "파랑", 3: "초록", 4: "주황"}
UP = ("U1", "U2", "U3", "U4")
LOW = ("L4", "L2", "L3", "L1")

# ═════════════════ 앞뒤(z) ═════════════════
ZS = {4: (1.4, 6.4), 3: (8.0, 13.0), 2: (14.6, 19.6), 1: (21.2, 26.2)}        # 짝마다 부채꼴의 뒷면, 앞면
BOSS_H = {4: 1.0, 3: 1.6, 2: 1.6, 1: 1.6}              # 부채꼴 뒷면의 띄움 턱
BOSS_R = 8.5
Z_KEY0 = 0.3                                           # 굴대 뒤 끝
Z_FL0, Z_FL1 = 26.4, 27.0                              # 둥근 걸림 턱(덮개 안쪽). 목 쪽은 45도로 이어 서포트 없이 뽑음
Z_C0, Z_C1 = 27.4, 30.6                                # 덮개 뒷면, 앞면
Z_J1, Z_STUB = 31.1, 40.0                              # 둥근 목 끝(손잡이 시작), 손잡이에 끼우는 D 모양 끝
Z_PIN = 36.0                                           # 손잡이를 잠그는 가로 꼬치의 높이
Z_BORE = 30.5                                          # 축 꼬치 구멍의 끝
Z_N1, Z_TIP = 45.0, 60.0                               # 가는 목 끝, 손잡이 앞 끝
Z_LID = -3.2                                           # 뒤 뚜껑의 뒷면

# ═════════════════ 굴대, 덮개 치수 ═════════════════
OCT_W, KEY_CUT, KEY_GAP = 11.4, 0.6, 0.15              # 팔각 굴대(마주 보는 면), 한 면을 더 깎은 양, 구멍 틈
JR, J_GAP = 10.0, 0.3                                  # 굴대의 둥근 목, 덮개 구멍 틈
FL_R, FLAT = 11.4, 8.5                                 # 걸림 턱, D 모양 끝의 납작한 면까지
CH = round((FL_R - JR) * 1.15, 2)                        # 45도보다 조금 가파른 턱 빗면의 높이
SEAT = FL_R + 0.05                                     # 덮개 뒷면의 접시 자리 반지름
SEAT_H = round((SEAT - JR - 0.3) * 1.15, 2)              # 접시 자리 깊이
NECK_R, KNOB_R = 13.0, 18.0
R_IN = {"U": 58.0, "L": 68.4}                          # 덮개 안 방의 반지름
WALL_T = 3.0
Y_IN, Y_OUT = 11.6, 8.2                                # 방의 바닥, 덮개의 밑
POST_R = 6.0
H_PEG = ("B2", "D2", "F1", "P1", "R2", "T2", "B15", "D14", "D15", "R14", "R15", "T15")
LID_POSTS = ((-55.0, 195.0), (55.0, 195.0))
Y_LID = 173.5
SLOT_W, RIB, TIE = 6.0, 2.4, 3.0
SK_AX, SK_PEG, SK_LID, SK_PIN = 35, 35, 15, 20
TIP = Z_TIP
PLAY_XY = 0.5                                          # 손잡이가 옆으로 노는 양(꼬치 구멍 0.2 와 덮개 구멍 0.3)
SIM_LIM = 9.0                                          # 아래 축이 설계 각에서 벗어나도 되는 각(가장 성긴 아래 기어 L4 의 이 하나 18도의 절반)
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def octo(w):
    r = w / 2 / math.cos(math.pi / 8)
    return Polygon([(r * math.cos((22.5 + 45 * k) * DEG), r * math.sin((22.5 + 45 * k) * DEG)) for k in range(8)])


def key_plan(e=0.0):
    """팔각 굴대. +x 쪽 한 면을 더 깎아 한 방향으로만 끼워짐"""
    return octo(OCT_W + 2 * e).intersection(box(-20.0, -20.0, OCT_W / 2 - KEY_CUT + e, 20.0))


def wedge(a0, a1, r):
    return Polygon([(0.0, 0.0)] + [pol(r, u) for u in np.linspace(a0, a1, max(3, int((a1 - a0) / 3) + 2))])


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def teeth_plan(nm):
    """부채꼴의 이 윤곽(제 축이 원점, 위 각 0 일 때의 자리). 원본 sector223 과 같은 범위, 끝 이는 이끝을 깎음"""
    z, n, a0, trims, _ = SEC[nm]
    step, rp = 360.0 / z, z * MOD / 2
    rf = rp - ROOT * MOD
    g = affinity.rotate(K.CM.involute_gear(z, MOD, s=math.pi * MOD / 2 - BL / 2, ra=rp + MOD, rf=rf), a0, origin=(0, 0))
    st = a0 - step / 2
    g = g.intersection(wedge(st, st + n * step, rp + 2 * MOD))
    for j, r in trims:
        cap = min(r * SC - TX, rp + MOD)
        g = g.difference(wedge(st + j * step, st + (j + 1) * step, rp + 3 * MOD).difference(circ(cap, n=512)))
    g = g.union(circ(min(9.0, rf), n=64)).buffer(0)
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def sector_plan(nm):
    return teeth_plan(nm).difference(key_plan(KEY_GAP))


@lru_cache(None)
def room_plan():
    g = unary_union([circ(R_IN["U"], U, 256), circ(R_IN["L"], L, 256)]).convex_hull
    return g.intersection(box(-200.0, Y_IN, 200.0, 400.0))


@lru_cache(None)
def foot_plan():
    """덮개의 바깥 윤곽"""
    g = unary_union([circ(R_IN["U"] + WALL_T, U, 256), circ(R_IN["L"] + WALL_T, L, 256)]).convex_hull.intersection(box(-200.0, Y_OUT, 200.0, 400.0))
    ears = [unary_union([circ(POST_R, p), Point(0.0, p[1]).buffer(1.0)]).convex_hull for p in [*peg_xy(), *LID_POSTS]]
    return unary_union([g, *ears])


def peg_xy():
    return [K.hole(h) for h in H_PEG]


def posts_plan(r=POST_R):
    return unary_union([circ(r, p) for p in [*peg_xy(), *LID_POSTS]])


def arc_windows(c, radii, keep, tie_l=30.0):
    out = []
    for i, r in enumerate(radii):
        k = math.ceil(2 * math.pi * r / tie_l)
        ties = [LineString([pol(r - 6.0, a, c), pol(r + 6.0, a, c)]).buffer(TIE / 2, cap_style="flat") for a in (360.0 * (j + 0.5 * (i % 2)) / k for j in range(k))]
        g = circ(r + SLOT_W / 2, c, 256).difference(circ(r - SLOT_W / 2, c, 256)).difference(unary_union(ties)).intersection(keep)
        g = g.buffer(-1.5, 8).buffer(1.5, 8)
        out += [q for q in getattr(g, "geoms", [g]) if q.area > 40.0]
    return out


Y_SPLIT = 121.0
VY = tuple(101.0 + (SLOT_W + RIB) * i for i in range(5))      # 101 에서 134.6


@lru_cache(None)
def windows():
    """앞판의 창: 두 축을 도는 둥근 줄과, 두 축 사이 물리는 자리를 보는 세로 줄"""
    keep = room_plan().buffer(-3.0).difference(unary_union([posts_plan(POST_R + 1.5), circ(21.0, U), circ(21.0, L)]))
    mid = box(-17.0, 96.0, 17.0, 146.0)
    radii = [24.0 + i * (SLOT_W + RIB) for i in range(7)]
    out = arc_windows(U, radii, keep.difference(mid).intersection(box(-200, Y_SPLIT + RIB / 2, 200, 400)))
    out += arc_windows(L, radii, keep.difference(mid).intersection(box(-200, 0, 200, Y_SPLIT - RIB / 2)))
    for y in VY:                                                              # 눈이 위아래로는 덜 비스듬해 가로 창이 더 잘 보임
        out.append(LineString([(-14.0 + SLOT_W / 2, y), (14.0 - SLOT_W / 2, y)]).buffer(SLOT_W / 2, 24))
    return out


def holes_plan():
    return unary_union([K.fit_hole(*p) for p in [*peg_xy(), *LID_POSTS]])


@lru_cache(None)
def plate_plan():
    return foot_plan().difference(unary_union([*windows(), circ(JR + J_GAP, U), circ(JR + J_GAP, L), holes_plan()]))


def lid_plan():
    return foot_plan().intersection(box(-200.0, Y_LID, 200.0, 400.0)).difference(unary_union([K.fit_hole(*p) for p in LID_POSTS]))


def board_holes():
    return unary_union([K.fit_hole(*p) for p in [*peg_xy(), U, L]])


# ═════════════════ 입체 ═════════════════
def groove(p, q, z_top, w=2.4):
    """z_top 면에 파는 45도 V 홈(눕혀 뽑아도 뜬 면이 없음)"""
    d = np.subtract(q, p) / math.dist(p, q)
    n = np.array((-d[1], d[0]))
    pts = []
    for c in (np.array(p), np.array(q)):
        pts += [(*(c + n * w / 2), z_top), (*(c - n * w / 2), z_top), (*c, z_top - w / 2), (*(c + n * w / 2), z_top + 0.5), (*(c - n * w / 2), z_top + 0.5)]
    return mf.Manifold.hull_points(np.array(pts, float))


HOME = {"U": 90.0, "L": 270.0}                         # 처음 자리에서 손잡이 홈이 가리키는 쪽


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 새지 않게). 앞뒤 어느 쪽을 바닥에 놓아도 안 새는 첫 값"""
    q = m
    for tol in (0.003, 0.005, 0.01, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(flip(q)) and X.watertight(q.translate((0, 0, -q.bounding_box()[2]))):
            break
    return q


def teardrop_x(z, r, up, x0, x1):
    """x 축 방향 가로 구멍(눕히지 않고 뽑게 up(+1, -1) 쪽에 45도 지붕)"""
    t = r / math.sqrt(2.0)
    sec = unary_union([circ(r, (0.0, z), 48), Polygon([(-t, z + up * t), (t, z + up * t), (0.0, z + up * 2 * t)])])       # (y, z) 윤곽
    return K.prism(sec, x0, x1).transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def d_plan(e=0.0):
    return circ(JR + e, n=192).intersection(box(-30.0, -30.0, FLAT + e, 30.0))


def turned(pts):
    """(반지름, z) 윤곽을 z 축 둘레로 돌린 몸"""
    return mf.CrossSection([pts]).revolve(192)


@lru_cache(None)
def sleeve():
    """굴대(제 축이 원점): 팔각(부채꼴), 걸림 턱(덮개 안쪽), 둥근 목(덮개 구멍), D 모양 끝(손잡이)"""
    neck = turned([(0.0, Z_FL0), (FL_R, Z_FL0), (FL_R, Z_FL1), (JR, Z_FL1 + CH), (JR, Z_J1), (0.0, Z_J1)])
    m = K.prism(key_plan(), Z_KEY0, Z_FL0 + 0.01) + neck + K.prism(d_plan(), Z_J1 - 0.01, Z_STUB)
    w = JR + 0.1 - FLAT                                      # D 모양의 납작한 쪽도 45도로 이어 줌
    wedge = Polygon([(FLAT, Z_J1), (FLAT + w, Z_J1 - w), (JR + 2.0, Z_J1 - w), (JR + 2.0, Z_J1 + 0.01), (FLAT, Z_J1 + 0.01)])
    m = m - K.prism(wedge, -20.0, 20.0).transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])
    return tidy(m - cyl(K.TURN_D / 2, Z_KEY0 - 1.0, Z_BORE, n=64) - teardrop_x(Z_PIN, K.FIT_D / 2, -1, -20.0, 20.0))


@lru_cache(None)
def knob(g):
    """손잡이(제 축이 원점): D 모양 구멍, 가로 꼬치 구멍, 화살 홈"""
    m = cyl(NECK_R, Z_J1, Z_N1 + 0.01, n=192) + cyl(KNOB_R, Z_N1, Z_TIP, n=192)
    a = HOME[g]
    m = m - groove(pol(5.5, a), pol(KNOB_R - 3.0, a), Z_TIP) - groove(pol(KNOB_R - 6.5, a + 14.0), pol(KNOB_R - 3.0, a), Z_TIP) - groove(pol(KNOB_R - 6.5, a - 14.0), pol(KNOB_R - 3.0, a), Z_TIP)
    return m - K.prism(d_plan(KEY_GAP), Z_J1 - 1.0, Z_STUB + 0.3) - teardrop_x(Z_PIN, K.FIT_D / 2, -1, -20.0, 20.0)


def pin_solid():
    return cyl(K.SKEWER_D / 2, -SK_PIN / 2, SK_PIN / 2, n=32).rotate((0, 90, 0)).translate((0, 0, Z_PIN))


@lru_cache(None)
def sector(nm):
    k = SEC[nm][4]
    z0, z1 = ZS[k]
    m = K.prism(sector_plan(nm), z0, z1) + K.prism(circ(BOSS_R).difference(key_plan(KEY_GAP)), z0 - BOSS_H[k], z0 + 0.01)
    return m


@lru_cache(None)
def cover():
    walls = K.prism(foot_plan().difference(room_plan()).difference(posts_plan()).difference(holes_plan()), 0.0, Z_C0 + 0.01)
    posts = K.prism(posts_plan().difference(holes_plan()), 0.0, Z_C0 + 0.01)
    m = walls + posts + K.prism(plate_plan(), Z_C0, Z_C1)
    for c in (U, L):                                                           # 걸림 턱이 앉는 45도 자리
        r1 = JR + J_GAP + 0.03                                                 # 둥근 구멍까지 한 몸으로 파냄(면이 겹치지 않게)
        cut = [(0.0, Z_C0 - 0.05), (SEAT, Z_C0 - 0.05), (SEAT, Z_C0), (r1, Z_C0 + (SEAT - r1) * 1.15), (r1, Z_C1 + 1.0), (0.0, Z_C1 + 1.0)]
        m = m - turned(cut).translate((c[0], c[1], 0))
    m = m.as_original().simplify(0.02)                                         # 아주 가까운 점을 합침(STL 이 새지 않게)
    for g, c in (("U", U), ("L", L)):                                          # 처음 자리 표시 홈
        a = HOME[g]
        m = m - groove(pol(KNOB_R + 0.8, a, c), pol(KNOB_R + 5.0, a, c), Z_C1, 2.0)
    return m


@lru_cache(None)
def lid():
    return K.prism(lid_plan(), Z_LID, 0.0)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


@lru_cache(None)
def statics():
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(board_holes()), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "덮개": cover(), "뒤 뚜껑": lid(),
         "위 축 꼬치": sk(U, -K.BOARD_T, -K.BOARD_T + SK_AX), "아래 축 꼬치": sk(L, -K.BOARD_T, -K.BOARD_T + SK_AX)}
    for h, c in zip(H_PEG, peg_xy()):
        d[f"받침 꼬치 {h}"] = sk(c, -K.BOARD_T, -K.BOARD_T + SK_PEG)
    for i, c in enumerate(LID_POSTS):
        d[f"뚜껑 꼬치 {i + 1}"] = sk(c, Z_LID, Z_LID + SK_LID)
    return d


def th_low(t):
    """설계 각: 위 각(도) → 아래 각(도)"""
    n = math.floor(t / 360.0)
    x = t - 360.0 * n
    k = min(3, int(x // 90))
    return -360.0 * n + BASE_V[k] - RATIO[k] * (x - 90.0 * k)


def movers(t, phi=None):
    """위 각 t 일 때 움직이는 것. phi: 아래 각(없으면 설계 각)"""
    phi = th_low(t) if phi is None else phi
    out = {}
    for g, c, a, names in (("U", U, t, UP), ("L", L, phi, LOW)):
        ko = "위" if g == "U" else "아래"
        put = lambda m, a=a, c=c: m.rotate((0, 0, a)).translate((c[0], c[1], 0))      # noqa: E731
        out[f"{ko} 손잡이"], out[f"{ko} 굴대"], out[f"{ko} 잠금 꼬치"] = put(knob(g)), put(sleeve()), put(pin_solid())
        for nm in names:
            out[f"부채꼴 {nm}"] = put(sector(nm))
    return out


# ═════════════════ 맞물림: 실제로 닿는 자리로 아래 축을 밀어 봄 ═════════════════
def sim(e, dist, sense, lead, turns=1.25, dt=0.5):
    """위 축을 돌릴 때 아래 축이 실제로 밀려 간 각. e: 두 윤곽이 통통한 양, dist: 두 축 사이, sense: 위 축 방향, lead: 아래 축이 늘 앞쪽 놀음 끝까지 앞서 감(무게가 미는 쪽).
    돌려줌 (결과 글, 설계 각에서 가장 벗어난 각, 한 걸음에 가장 많이 밀린 각, [(위 각, 아래 각)])"""
    G = {k: (teeth_plan(k).buffer(e, 4) if e else teeth_plan(k)) for k in SEC}
    up = [G[u] for u, _ in PAIRS]
    lo = [G[v] for _, v in PAIRS]

    def bad(Us, f):
        for i in range(4):
            q = affinity.rotate(lo[i], f, origin=(0, 0))
            if Us[i].intersects(q) and Us[i].intersection(q).area > 0.002:
                return True
        return False

    def at(t):
        return [affinity.translate(affinity.rotate(g, t, origin=(0, 0)), 0.0, dist) for g in up]
    phi, worst, big, table = 0.0, 0.0, 0.0, []
    Us = at(0.0)
    if bad(Us, phi):
        d = next((s * d for d in np.arange(0.1, 8.0, 0.1) for s in (1, -1) if not bad(Us, s * d)), None)
        if d is None:
            return "처음부터 낌", 99.0, 99.0, []
        phi = float(d)
    for i in range(0, int(360 * turns / dt) + 1):
        t = sense * i * dt
        Us = at(t)
        for g in Us:
            shapely.prepare(g)
        if bad(Us, phi):
            d = next((d for d in np.arange(0.1, 5.0, 0.1) if not bad(Us, phi - sense * d)), None)
            if d is None:                                   # 남은 틈이 0.1도보다 좁을 때는 촘촘히 다시 찾음(틈이 아예 없어야 「낌」)
                d = next((d for d in np.arange(0.02, 5.0, 0.02) if not bad(Us, phi - sense * d)), None)
            if d is None:
                return f"위 {t:.0f}도에서 낌", 99.0, 99.0, table
            phi -= sense * float(d)
            big = max(big, float(d))
        if lead:
            m = 0.0
            while m < 12.0 and not bad(Us, phi - sense * (m + 0.25)):
                m += 0.25
            phi -= sense * m
        table.append((t, phi))
        v = phi - th_low(t)
        worst = max(worst, abs(v))
        if abs(v) > SIM_LIM:
            return f"위 {t:.0f}도에서 이를 건너뜀", worst, big, table
    return "이어짐", worst, big, table


# 판정에 넣는 경우: (윤곽 오차, 두 축 사이, 방향, 무게가 미는 쪽)
SIM_IN = tuple([(e, d, s, 0) for e in (0.3, 0.0, -0.3) for d in (79.7, 80.0, 80.3) for s in (1, -1) if not (e == -0.3 and d == 80.3)]
               + [(-0.2, 80.2, 1, 0), (-0.2, 80.2, -1, 0), (0.0, 80.0, 1, 1), (0.0, 80.0, -1, 1), (0.3, 80.0, 1, 1), (0.3, 80.0, -1, 1), (-0.3, 80.0, 1, 1)])
# 판정에서 뺀 경우(결과는 검사 글에 그대로 적음)
SIM_OUT = ((-0.3, 80.3, 1, 0), (-0.3, 80.3, -1, 0), (-0.3, 80.0, -1, 1))


def sim_brief(c):
    r = sim(c[0], c[1], c[2], c[3])
    return r[0], r[1], r[2]


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def flip(m):
    return flat_make(m.rotate((180, 0, 0)))


def _sector_part(nm):
    k = SEC[nm][4]
    return dict(file=f"223-sector-{nm.lower()}.stl", label=f"부채꼴 {nm}({COLOR_KO[k]} 짝, 이 {SEC[nm][0]}개짜리 기어의 한 조각)", count=1, make=lambda: flip(sector(nm)),
                pose=f"띄움 턱이 위로 가게 눕혀 뽑아요(서포트 없이). {COLOR_KO[k]} 색으로 뽑고, 뒷면에 {nm} 이라고 펜으로 적어요")


PARTS = [
    dict(file="223-knob-up.stl", label="위 손잡이(화살 홈이 위를 봄)", count=1, make=lambda: flip(knob("U")), pose="화살 홈 면을 바닥에 놓고 구멍이 위로 가게 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="223-knob-low.stl", label="아래 손잡이(화살 홈이 아래를 봄)", count=1, make=lambda: flip(knob("L")), pose="화살 홈 면을 바닥에 놓고 구멍이 위로 가게 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="223-axle.stl", label="굴대(부채꼴을 끼우는 팔각 막대, 두 개)", count=2, make=lambda: flip(sleeve()), pose="D 모양 끝을 바닥에 놓고 세워 뽑아요(서포트 없이). 벽 6겹, 채움 50퍼센트 넘게. 잘 붙게 챙(브림)을 둘러요"),
    *[_sector_part(nm) for nm in ("U1", "L4", "U2", "L2", "U3", "L3", "U4", "L1")],
    dict(file="223-cover.stl", label="덮개(창 있는 앞판과 벽, 꼬치 기둥 한 몸)", count=1, make=lambda: flip(cover()), pose="앞면을 바닥에 놓고 벽이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="223-lid.stl", label="뒤 뚜껑(뒤판 위로 나온 곳을 막음)", count=1, make=lambda: flat_make(lid()), pose="눕혀서 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AX, count=2, use="위 축과 아래 축", at=[H_U, H_L]),
    dict(len=SK_PEG, count=len(H_PEG), use="덮개를 뒤판에", at=list(H_PEG)),
    dict(len=SK_PIN, count=2, use="손잡이를 굴대에 잠금", at=["위 손잡이", "아래 손잡이"]),
    dict(len=SK_LID, count=2, use="뒤 뚜껑을 덮개에", at=["덮개 위 기둥"]),
]
RINGS = {}
BUY = []
CUT_TXT = f"{SK_AX} mm {2 + len(H_PEG)}개, {SK_PIN} mm 2개, {SK_LID} mm 2개"
N_PEG = len(H_PEG)

GUIDE = dict(
    principle="위 손잡이를 돌리면 위 축의 부채꼴 기어가 돌아요. 부채꼴 네 조각은 서로 다른 층에 있고, 같은 층에 있는 아래 부채꼴하고만 물려요. "
              "한 짝이 끝나면 다음 층의 짝이 이어받는데, 짝마다 반지름의 비가 달라요. 그래서 위 손잡이를 고르게 돌려도 아래 손잡이는 "
              "느리게(0.25배), 조금 느리게(0.875배), 두 배로, 다시 조금 느리게 돌아요. 위가 한 바퀴 돌면 아래도 꼭 한 바퀴 돌아요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 부채꼴 뒷면에 이름(U1, L4 등)을 적고 이의 거스러미를 깨끗이 떼어요.",
        "덮개를 앞면이 아래로 가게 책 두 권 사이에 걸쳐 놓아요. 굴대 두 개의 D 모양 끝을 위에서 두 큰 구멍에 끼워요. 둥근 턱이 덮개 안쪽에 걸려요.",
        f"덮개 밑에서 손잡이를 D 모양 끝에 끼우고, {SK_PIN} mm 꼬치 2개를 하나씩 옆에서 밀어 넣어 잠가요. 화살 홈을 덮개의 표시 홈에 맞춰요(위 손잡이는 위, 아래 손잡이는 아래).",
        "빨강 짝 U1 과 L4 를 띄움 턱이 위로 가게 굴대에 끼워요. 굴대의 납작한 면에 구멍을 맞추면 한 가지로만 들어가요. 그 위에 파랑 U2, L2 와 초록 U3, L3 을 차례로 끼워요.",
        "주황 짝 U4 와 L1 을 끼워요. 두 손잡이를 잡고 천천히 돌려 걸리는 데가 없는지 보고, 화살 홈을 처음 자리로 돌려놔요.",
        f"뒤판을 덮개 위에 앞면이 닿게 덮고, {H_U}, {H_L} 구멍을 두 굴대에 맞춰요. 둘을 함께 잡고 세워 바닥판 홈에 끼운 뒤, {SK_AX} mm 꼬치 2개를 뒤판 뒤에서 끝까지 꽂아요.",
        f"덮개 앞에서 {SK_PEG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아 덮개를 뒤판에 걸어요. 하나도 빼먹지 않아요.",
        f"뒤 뚜껑을 뒤판 위로 나온 덮개의 뒤에 대고 {SK_LID} mm 꼬치 2개를 뒤에서 꽂아요.",
        "위 손잡이를 고르게 천천히 돌리면서 아래 손잡이의 화살 홈을 봐요. 어느 색 짝이 물릴 때 빨라지는지 창으로 살펴봐요.",
    ],
    ask=["위 손잡이를 한 바퀴 돌리는 동안 아래 손잡이가 가장 빠른 때와 가장 느린 때는 언제인가요? 그때 물린 두 부채꼴의 반지름을 비교해 봐요.",
         "네 짝의 반지름을 모두 더하면 두 축 사이의 네 배가 돼요. 왜 짝마다 두 반지름의 합이 같아야 할까요?"],
    simplify=[
        "부채꼴은 끼임을 막는 덮개 안에 있어요. 좁은 창으로 들여다보고, 빠르기는 두 손잡이의 화살 홈으로 봐요.",
        "책의 그림에는 손잡이가 없어요. 두 축 앞에 둥근 손잡이를 달았고, 아래 손잡이를 돌려도 위가 따라 돌아요.",
        "두 축 사이를 80 mm 로 하고, 이 사이를 1.6 mm 띄우고, 이뿌리를 더 깊게, 짝이 바뀌는 끝 이를 설계표보다 0.6 mm 더 낮췄어요.",
        "색 띠 대신 짝마다 다른 색 필라멘트(빨강, 파랑, 초록, 주황)로 뽑아요.",
    ],
    note="모든 부품이 서포트 없이 뽑혀요. 벽 4겹, 채움 15퍼센트로 하고 손잡이와 굴대는 벽 6겹으로 해요. 이에 첫 층이 옆으로 퍼진 자국이 있으면 꼭 깎아요. "
         "손을 놓으면 부채꼴의 무게로 조금 저절로 움직일 수 있어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 무게와 힘 ═════════════════
def mass_g(m):
    """속을 꽉 채웠다고 본 무게 g(무겁게 잡음)"""
    return m.volume() * RHO


@lru_cache(None)
def assemblies():
    """(위, 아래) 움직이는 묶음의 (질량 g, 축에서 무게중심 x, y)"""
    out = []
    for g, names in (("U", UP), ("L", LOW)):
        parts = [sleeve(), knob(g), *(sector(nm) for nm in names)]
        tot = parts[0]
        for p in parts[1:]:
            tot = tot + p
        import trimesh
        tm = trimesh.Trimesh(**{"vertices": np.asarray(tot.to_mesh().vert_properties)[:, :3], "faces": np.asarray(tot.to_mesh().tri_verts)}, process=False)
        c = tm.center_mass
        out.append((mass_g(tot), float(c[0]), float(c[1])))
    return tuple(out)


def hand_need(mu, slant):
    """위 손잡이 테를 돌리는 힘 N(가장 센 자리). 아래 테에 1 N 짐, 두 묶음의 치우친 무게, 축과 이의 마찰"""
    (mu_, xu, yu), (ml, xl, yl) = assemblies()
    worst = 0.0
    for t in np.arange(0.0, 360.0, 2.0):
        phi = th_low(float(t))
        k = RATIO[int(t % 360 // 90)]
        Tu = abs(mu_ * G9 * (xu * math.cos(t * DEG) - yu * math.sin(t * DEG)))
        Tl = abs(ml * G9 * (xl * math.cos(phi * DEG) - yl * math.sin(phi * DEG)))
        Fg = (Tl + 1.0 * KNOB_R) / min(SEC[v][0] * MOD / 2 for _, v in PAIRS)            # 이에 걸리는 힘(가장 작은 반지름으로 크게 잡음)
        fr = lambda m: mu * (m * G9 + Fg) * K.TURN_D / 2 + mu * (m * G9 + Fg) * JR       # noqa: E731
        T = Tu + fr(mu_) + k * (Tl + 1.0 * KNOB_R + fr(ml)) * (1.0 + mu * 0.4)
        worst = max(worst, T / KNOB_R / math.cos(slant * DEG))
    return worst


def root_thick(nm):
    """가운데 이의 뿌리(이뿌리 원에서 0.5 mm 밖) 두께"""
    z, n, a0, _, _ = SEC[nm]
    rp = z * MOD / 2
    r = rp - ROOT * MOD + 0.5
    arc = LineString([pol(r, a0 + 360.0 / z * 1 + u) for u in np.linspace(-180.0 / z, 180.0 / z, 721)])
    return teeth_plan(nm).intersection(arc).length


def tooth_rows():
    """두 손잡이를 거꾸로 50 N 씩 비틀 때 이 하나의 뿌리 굽힘(힘은 이끝에 걸린다고 봄): (힘, 높이, 두께, 응력, 이름)"""
    T, worst = X.HOLD * KNOB_R, (0.0, 0.0, 0.0, 0.0, "")
    h = (1.0 + ROOT) * MOD - 0.5
    for u, v in PAIRS:
        F = min(T / (SEC[u][0] * MOD / 2), T / (SEC[v][0] * MOD / 2))
        for nm in (u, v):
            t = root_thick(nm)
            q = 6 * F * h / ((ZS[1][1] - ZS[1][0]) * t ** 2)
            if q > worst[3]:
                worst = (F, h, t, q, nm)
    return worst


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    arm = Z_TIP - (Z_C0 + Z_C1) / 2
    back = (Z_C0 + Z_C1) / 2 - 3.4
    F, h, t_root, s, who = tooth_rows()
    return [(f"굴대의 D 모양 끝이 둥근 목과 만나는 곳(손잡이 앞 끝을 {H:g} 뉴턴으로 옆으로 밀 때)", X.post_stress(H * (Z_TIP - Z_J1), FLAT), X.LIM_X),
            ("굴대 둥근 목(같은 힘, 덮개 앞면에서)", X.post_stress(H * (Z_TIP - Z_C1), JR, K.TURN_D / 2), X.LIM_X),
            ("손잡이 가는 목(구멍 둘레, 같은 힘)", X.post_stress(H * (Z_TIP - Z_STUB), NECK_R, JR), X.LIM_X),
            ("손잡이 잠금 꼬치(앞으로 50 뉴턴 당길 때, 두 곳에서 잘리는 힘)", H / (2 * math.pi * d * d / 4) * 4 / 3, X.LIM_SK),
            ("축 꼬치(굴대 뒤 끝이 받는 되밀림, 덮개 구멍이 앞을 받침)", X.skewer(H * arm / back, 3.4, d, "외팔"), X.LIM_SK),
            ("걸림 턱(앞으로 50 뉴턴 당길 때 덮개에 눌리는 응력)", H / (math.pi * (FL_R ** 2 - (JR + J_GAP) ** 2)), X.LIM_P),
            (f"이 뿌리(가장 센 것 {who}: 이 하나가 {F:.0f} 뉴턴, 높이 {h:.1f}, 뿌리 두께 {t_root:.1f})", s, X.LIM_P),
            ("덮개 구멍 벽(누르는 응력)", H * (1 + arm / back) / (2 * JR * (Z_C1 - Z_C0 - SEAT_H)), X.LIM_P),
            ("덮개 창 사이 살(가로 살 사이 30 mm 를 지름 16 손가락이 두 살에 걸쳐 10 뉴턴으로 누를 때)", 10.0 * 30.0 / 4 / (2 * RIB * (Z_C1 - Z_C0) ** 2 / 6), X.LIM_P),
            ("받침 꼬치(덮개가 옆으로 밀릴 때 50 뉴턴을 둘이 나눔)", X.skewer(H / 2, 1.0, d, "외팔"), X.LIM_SK)]


def pull():
    pts = {"손잡이 앞 끝": [(c[0] + KNOB_R * math.cos(a * DEG), c[1] + KNOB_R * math.sin(a * DEG), Z_TIP) for c in (U, L) for a in range(0, 360, 45)],
           "덮개 가장자리": [(x, y, Z_C1) for x, y in shapely.get_coordinates(foot_plan().simplify(3.0).exterior)]}
    return X.anchor_pull(foot_plan().intersection(box(-200.0, 0.0, 200.0, K.BOARD_Y[1])), peg_xy(), pts)      # 뒤판에 닿는 발만(위로 나온 곳은 뺌)


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것. 덮개 안의 부채꼴과 팔각 굴대는 손가락이 못 들어가(창 검사) 넣지 않음. 덮개는 창이 뚫린 실제 앞판 모양"""
    fat = lambda g: g.buffer(e, 8) if e else g                                 # noqa: E731
    return {"위 손잡이": ("U", fat(circ(KNOB_R)), Z_TIP),                          # 가는 목(반지름 9)은 같은 축의 손잡이 원 안이라 한 몸
            "아래 손잡이": ("W", fat(circ(KNOB_R)), Z_TIP),
            "덮개": ("fix", fat(plate_plan()), Z_C1),
            "뒤 뚜껑": ("fix", fat(lid_plan()), 0.0),
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0)}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


def turn_path(who):
    def fn(t, e):
        return {"U": (t, U), "W": (th_low(t), L)}
    return X.Path("위 손잡이를 돌림" if who == "U" else "아래 손잡이를 직접 돌림", fn, 0.0, 360.0, "loop", hand=[(who, (KNOB_R, 0.0))], same="둥근 손잡이는 제 축에서 돌기만 해 윤곽 오차에 길이 안 바뀜")


@lru_cache(None)
def nip():
    side = lambda e: [(0.0, PLAY_XY, 0.0), (0.0, -PLAY_XY, 0.0), (0.0, 0.0, PLAY_XY), (0.0, 0.0, -PLAY_XY)]      # noqa: E731
    return X.Pinch(pinch_bodies, [turn_path("U"), turn_path("W")], plays={"U": side, "W": side}, rules=True, confirm=X.no_finger(finger_solids))


def window_probe():
    """창마다 손가락 끝(눌린 지름에서 살 0.3 을 뺀 공)을 앞에서 밀어 넣어 가장 깊이 가는 z. 창은 0.3 mm 크게 뚫린 것으로 봄.
    (가장 깊은 z, 창 속에 드는 가장 큰 원의 반지름, 공 반지름, 잰 자리 수)"""
    big = plate_plan().buffer(-0.3, 8)
    plate = K.prism(big, Z_C0, Z_C1)
    r = 7.5 / 2 - 0.3
    pts = []
    for w in windows():
        core = w.buffer(-2.6)
        for g in getattr(core, "geoms", [core]):
            if g.is_empty:
                continue
            line = g.exterior
            pts += [line.interpolate(s) for s in np.arange(0.0, line.length, 9.0)]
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


# ═════════════════ 검사 ═════════════════
def seen():
    def arrow(c, g):
        def f(t):
            a = HOME[g] + (t if g == "U" else th_low(t))
            return [np.array((*pol(r, a, c), Z_TIP - 1.25)) + (0, 0, 1.35) for r in np.linspace(6.0, KNOB_R - 3.5, 9)]
        return f

    def mesh(t):
        k = int(t % 360 // 90)
        u = PAIRS[k][0]
        y = U[1] - SEC[u][0] * MOD / 2
        z = ZS[PAIR_NO[k]][1] + 0.05
        return [np.array((x, y + v, z)) for x in np.arange(-9.0, 9.1, 1.5) for v in np.arange(-6.0, 6.1, 1.5)]

    def solids(t):
        return [m for m in [cover(), *movers(t).values()]]
    eye = X.model_eye((0.9, 2.1, 6.6), (0.0, 1.75, 0.1), (0.0, 120.0, 15.0), SC)
    return X.seen({"위 손잡이 화살": arrow(U, "U"), "아래 손잡이 화살": arrow(L, "L"), "물리는 자리": mesh}, solids, [float(t) for t in range(15, 360, 30)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    names = ("U1", "L4", "U2", "L2", "U3", "L3", "U4", "L1")
    rows.add("자리: 두 축과 받침 꼬치가 뒤판 구멍, 덮개가 바닥판 위, 부채꼴이 덮개 방 안",
             all(K.name_of(*K.hole(h)) == h for h in (H_U, H_L, *H_PEG)) and foot_plan().bounds[1] >= K.BASE_TOP
             and all(room_plan().buffer(-0.7).contains(circ(max(math.hypot(*p) for p in teeth_plan(n).exterior.coords), U if n[0] == "U" else L)) for n in names),
             f"위 축 {H_U}, 아래 축 {H_L}(두 축 사이 {D:g}), 받침 {', '.join(H_PEG)}. 덮개 가로 {foot_plan().bounds[2] - foot_plan().bounds[0]:.0f}, 높이 {foot_plan().bounds[1]:.1f}에서 {foot_plan().bounds[3]:.0f}. 부채꼴이 쓸고 가는 원과 방 벽 사이 0.7 mm 넘음")
    fine = np.linspace(0.0, 720.0, 2881)
    low = [th_low(float(t)) for t in fine]
    rows.add("요점: 짝마다 반지름 합은 두 축 사이, 아래 축은 구간마다 0.25, 0.875, 2, 0.875 배이고 한 바퀴에 꼭 한 바퀴",
             all(abs((SEC[u][0] + SEC[v][0]) * MOD / 2 - D) < 1e-9 and abs(SEC[u][0] / SEC[v][0] - r) < 1e-9 for (u, v), r in zip(PAIRS, RATIO)) and abs(th_low(360.0) + 360.0) < 1e-9 and max(abs(a - b) for a, b in zip(low, low[1:])) < 0.51,
             "이 수 " + ", ".join(f"{u} {SEC[u][0]}과 {v} {SEC[v][0]}" for u, v in PAIRS) + f". 모듈 {MOD:.3f}")
    # 맞물림
    cases = [*SIM_IN, *SIM_OUT]
    jobs = [f"sim_brief({c!r})" for c in cases]
    J, cpu = X.run_jobs(__file__, jobs + X.pinch_jobs("nip()", 2), groups=[tuple(jobs[i::2]) for i in range(2)])
    got = [J[j] for j in jobs]
    inside = got[:len(SIM_IN)]
    say = lambda c: f"윤곽 {c[0]:+g}, 사이 {c[1]:g}, {'반시계' if c[2] > 0 else '시계'}{', 무게가 앞섬' if c[3] else ''}"      # noqa: E731
    out_txt = "; ".join(f"{say(c)}: {g[0]}" for c, g in zip(SIM_OUT, got[len(SIM_IN):]))
    rows.add(f"물림이 이어짐: 실제 윤곽으로 아래 축을 밀어 450도를 돌려 끼지 않고 설계 각에서 {SIM_LIM:g}도 안",
             all(g[0] == "이어짐" and g[1] <= SIM_LIM for g in inside),
             f"판정에 넣은 {len(SIM_IN)}가지(윤곽 0.3 통통과 홀쭉, 두 축 사이 79.7에서 80.3, 두 방향, 무게가 앞서 미는 것): " + ("모두 이어짐" if all(g[0] == "이어짐" for g in inside) else "; ".join(f"{say(c)}: {g[0]}" for c, g in zip(SIM_IN, inside) if g[0] != "이어짐"))
             + f". 가장 벗어난 각 {max(g[1] for g in inside):.1f}도, 반 걸음에 가장 많이 밀린 각 {max(g[2] for g in inside):.1f}도. 판정에서 뺀 {len(SIM_OUT)}가지(홀쭉하면서 축이 벌어진 것 따위)의 결과: {out_txt}")
    # 입체 겹침과 이어받는 자리
    nom = dict((round(t, 1), p) for t, p in sim(0.0, D, 1, 0)[3])
    poses = sorted(set([float(t) for t in range(0, 361, 6)] + [float(90 * k + d) for k in range(1, 5) for d in (-4, -2, -0.5, 0.5, 2, 4) if 0 <= 90 * k + d <= 450]))
    v1, who1, n1 = X.overlap(S0, lambda t: movers(t), poses)
    v2, who2, _ = X.overlap({}, lambda t: movers(t, nom[round(t, 1)]), poses)
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V,
             f"{n1}자세(6도마다와 짝이 바뀌는 자리 앞뒤), 아래 각을 설계 각과 실제로 밀린 각 두 가지로: 겹침 최대 {max(v1, v2):.4f} 세제곱 mm{('(' + (who1 if v1 >= v2 else who2) + ')') if max(v1, v2) > 1e-6 else ''}")
    near = []
    for k in range(1, 5):
        for d in (-4.0, 0.0, 4.0):
            t = 90.0 * k + d
            m = movers(t, nom[round(t, 1)])
            near.append(min(X.gap_of(m[f"부채꼴 {u}"], m[f"부채꼴 {v}"], 3.0) for u, v in PAIRS))
    rows.add("이어받는 자리에서 이가 닿아 있음(입체): 위 90, 180, 270, 360도의 4도 앞, 그 자리, 4도 뒤", max(near) <= 0.25,
             f"12자세에서 가장 가까운 짝의 입체 틈 최대 {max(near):.2f} mm. 두 짝이 함께 물려 걸리는지는 위 두 줄(겹침 0, 끼지 않음)로 봄")
    # 덮개 창
    deep, rad, br, npt = window_probe()
    rows.add("덮개 안으로 손가락이 못 듦: 창 어디에 밀어 넣어도 덮개 뒷면까지 못 가고, 덮개와 뒤판 사이에 옆 틈이 없음",
             deep > Z_C0 and rad <= 3.1 and J_GAP < 1.0,
             f"창 {len(windows())}개(폭 {SLOT_W:g}), 창에 드는 가장 큰 원의 반지름 {rad:.2f}. 가는 손가락 끝(반지름 {br:.2f}), 창이 0.3 mm 크게 뚫렸을 때 {npt}자리에서 가장 깊은 곳 z {deep:.1f}(덮개 뒷면 {Z_C0:g}, 맨 앞 부채꼴 {ZS[1][1]:g}). 굵은 손가락은 더 얕음. 벽은 뒤판까지, 뒤판 위(y 173 넘는 곳)는 뒤 뚜껑이 막음")
    worst = (99.0, "")
    for t in range(0, 360, 45):
        m = {**S0, **movers(float(t))}
        for nm, c in (("위 손잡이", U), ("아래 손잡이", L)):
            own = (nm, f"{nm.split()[0]} 굴대", f"{nm.split()[0]} 잠금 꼬치")      # 손잡이와 한 몸으로 도는 것
            worst = min(worst, X.finger_gap(c, KNOB_R, Z_TIP, {k: v for k, v in m.items() if k not in own}))
    rows.add("손잡이를 쥔 손가락이 다른 것과 떨어짐", worst[0] >= X.FING_NEED,
             f"손잡이 지름 {2 * KNOB_R:g}, 길이 {Z_TIP - Z_N1:g}, 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    need = {m: {"바로": float(hand_need(m, 0.0)), "15도 비스듬히": float(hand_need(m, 15.0))} for m in X.MUS}
    rows.add(*X.hand_row({"위 손잡이 돌리기": need}))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임: 두 손잡이(위에서, 아래에서 직접 돌림), 덮개, 뒤 뚜껑, 뒤판, 바닥판(덮개 안은 앞의 창 검사)")
    rows.stress(stress_rows(), note="돌리는 힘은 10 뉴턴, 잡고 누르고 비트는 힘은 50 뉴턴. 손잡이는 앞 끝에서 밀었음")
    rows.pegs(pull(), len(H_PEG))
    # 안 빠짐
    m = movers(0.0)
    ups = m["부채꼴 U1"] + m["부채꼴 U2"] + m["부채꼴 U3"] + m["부채꼴 U4"]
    uw = m["위 손잡이"] + m["위 굴대"] + m["위 잠금 꼬치"]
    lw = m["아래 손잡이"] + m["아래 굴대"] + m["아래 잠금 꼬치"]
    stop = {"위 손잡이와 굴대 앞으로": X.first_stop(uw, [S0["덮개"]], (0, 0, 1)),
            "아래 손잡이와 굴대 앞으로": X.first_stop(lw, [S0["덮개"]], (0, 0, 1)),
            "위 손잡이와 굴대 뒤로": X.first_stop(uw, [S0["덮개"]], (0, 0, -1)),
            "아래 손잡이와 굴대 뒤로": X.first_stop(lw, [S0["덮개"]], (0, 0, -1)),
            "위 손잡이만 앞으로": X.first_stop(m["위 손잡이"], [m["위 굴대"], m["위 잠금 꼬치"]], (0, 0, 1)),
            "부채꼴 앞으로": X.first_stop(ups, [S0["덮개"], m["위 굴대"]], (0, 0, 1)),
            "부채꼴 뒤로": X.first_stop(ups, [S0["뒤판"]], (0, 0, -1))}
    rows.add("안 빠지고 층이 안 섞임: 덮개, 걸림 턱, 잠금 꼬치, 뒤판이 막음(0.05 mm 씩 옮겨 봄)", all(v > 1e-6 and t < 1.0 for t, v in stop.values()) and stop["부채꼴 앞으로"][0] + stop["부채꼴 뒤로"][0] + stop["위 손잡이와 굴대 앞으로"][0] < ZS[3][0] - ZS[4][1],
             ", ".join(f"{k} {t:.2f} mm" for k, (t, _) in stop.items()) + f". 층 사이 {ZS[3][0] - ZS[4][1]:g} mm. 덮개는 받침 꼬치 {len(H_PEG)}개의 마찰로 붙음")
    # 조립
    F, B = (0, 0, 1), (0, 0, -1)
    od = X.assembly([S0["덮개"]], [("위 굴대", m["위 굴대"], B, 45), ("아래 굴대", m["아래 굴대"], B, 45), ("위 손잡이", m["위 손잡이"], F, 30), ("아래 손잡이", m["아래 손잡이"], F, 30),
                                  ("위 잠금 꼬치", m["위 잠금 꼬치"], (1, 0, 0), 30), ("아래 잠금 꼬치", m["아래 잠금 꼬치"], (1, 0, 0), 30),
                                  *[(f"부채꼴 {n}", m[f"부채꼴 {n}"], B, 30) for n in names]])
    unit = [S0["덮개"], *m.values()]
    tot = unit[0]
    for q in unit[1:]:
        tot = tot + q
    od += X.assembly([S0["바닥판"]], [("뒤판을 덮개에", S0["뒤판"], B, 20)]) + [("뒤판과 덮개 묶음", X.hit(S0["뒤판"], tot))]
    todo = [*((f"축 꼬치 {h}", S0[f"{h} 축 꼬치"], B, 40) for h in ("위", "아래")), *((f"받침 꼬치 {h}", S0[f"받침 꼬치 {h}"], F, 40) for h in H_PEG),
            ("뒤 뚜껑", S0["뒤 뚜껑"], B, 20), *((f"뚜껑 꼬치 {i}", S0[f"뚜껑 꼬치 {i}"], B, 20) for i in (1, 2))]
    od += X.assembly([S0["뒤판"], S0["바닥판"], tot], todo)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = sum(p["make"]().volume() * p.get("count", 1) for p in PARTS) / 1000.0
    rows.add("출력물 부피 300 세제곱 cm 아래", vol < 300.0, f"{vol:.0f} 세제곱 cm(속을 꽉 채운 부피), 부품 {sum(p.get('count', 1) for p in PARTS)}개")
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_AX < Z_TIP and -K.BOARD_T + SK_PEG <= Z_C1 and Z_LID + SK_LID < 20)
    rows.add("꼬치 길이 5 mm 단위, 끝이 밖으로 안 나옴", ok_len, f"{CUT_TXT}. 축 꼬치 끝 z {-K.BOARD_T + SK_AX:g}(손잡이 속), 받침 꼬치 끝 {-K.BOARD_T + SK_PEG:g}(덮개 앞면 {Z_C1:g})")
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    rows.add("학생 글: 기호와 어려운 말 없음, 단계 5에서 9개", not bad and 5 <= len(T) <= 9, "맞음" if not bad else f"틀림 {bad}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {1: ("#f87171", "#991b1b"), 2: ("#60a5fa", "#1e40af"), 3: ("#4ade80", "#166534"), 4: ("#fdba74", "#c2410c")}
C_COVER, C_KNOB = ("#cbd5e1", "#475569"), ("#fde047", "#854d0e")


def plan_at(nm, t):
    c, a = (U, t) if nm[0] == "U" else (L, th_low(t))
    return affinity.translate(affinity.rotate(sector_plan(nm), a, origin=(0, 0)), *c)


def knob_2d(g, t):
    c = U if g == "U" else L
    a = HOME[g] + (t if g == "U" else th_low(t))
    head = [pol(KNOB_R - 6.5, a + 14.0, c), pol(KNOB_R - 3.0, a, c), pol(KNOB_R - 6.5, a - 14.0, c)]
    mark = unary_union([LineString([pol(5.5, a, c), pol(KNOB_R - 3.0, a, c)]).buffer(1.0), LineString(head).buffer(1.0)])
    return circ(KNOB_R, c), mark


def open_view(f, t, upto=1):
    """덮개를 연 모습(뒤 층부터 그림). upto: 이 짝 번호까지(4 가 뒤)"""
    for k in (4, 3, 2, 1):
        if k < upto:
            continue
        for nm, s in SEC.items():
            if s[4] == k:
                f.path(plan_at(nm, t), *COL[k], 0.9, 0.93)


def draw_assembly():
    f = K.Fig(2160, 1120)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 50, "위 손잡이를 고르게 돌려도, 지금 물린 색 짝의 반지름 비에 따라 아래 손잡이의 빠르기가 바뀌어요", "s", "start", px=True)
    s = 3.9
    for ox, openit, title in ((620, False, "덮개를 씌운 모습"), (1640, True, "덮개를 연 모습(부채꼴과 층)")):
        f.at(ox, 940, s)
        f.board(labels=True)
        f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
        f.text(0, -16, title, "t")
        if openit:
            f.path(foot_plan().difference(room_plan()), *C_COVER, 1.0, 0.8)
            open_view(f, 0.0)
            for g, c in (("U", U), ("L", L)):
                f.path(affinity.translate(key_plan(), *c), "#fde047", "#854d0e", 1.0)
        else:
            f.path(plate_plan(), *C_COVER, 1.0, 0.92)
            for g in "UL":
                disc, mark = knob_2d(g, 0.0)
                f.path(disc, *C_KNOB, 1.2, 0.97)
                f.path(mark, "#854d0e", "none", 0, 1.0)
        for h in (H_PEG if not openit else ()):
            c = K.hole(h)
            f.skewer_end(*c, name="")
            f.text(c[0] + (-7.5 if c[0] < 0 else 7.5), c[1] - 1.2, h, "hn", "end" if c[0] < 0 else "start")
        for h, c in ((H_U, U), (H_L, L)):
            f.skewer_end(*c, name="")
            f.text(c[0], c[1] + 5.0, h, "hn")
        if not openit:
            f.label(U[0] + 14, U[1] + 10, 88, 205, "위 손잡이(돌리는 곳)", "start", "s")
            f.label(L[0] + 14, L[1] - 10, 88, 56, "아래 손잡이(따라 돎)", "start", "s")
            f.label(-48, 120, -118, 190, "덮개(좁은 창)", "start", "s")
            f.label(3, 108, 95, 120, "물리는 자리를 보는 창", "start", "s")
        else:
            lab = (("U1", 32, 92, 205, "U1(빨강)"), ("U2", 24, -130, 205, "U2(파랑)"), ("U3", 22, 92, 176, "U3(초록)"), ("U4", 11, -130, 145, "U4(주황)"),
                   ("L1", 52, -130, 176, "L1(주황)"), ("L2", 30, -130, 56, "L2(파랑)"), ("L3", 30, 92, 96, "L3(초록)"), ("L4", 18, 92, 40, "L4(빨강)"))
            for nm, r, tx, ty, txt in lab:
                z, n, a0, _, _ = SEC[nm]
                mid = a0 - 180.0 / z + n * 180.0 / z
                c = U if nm[0] == "U" else L
                p = pol(r, mid, c)
                f.label(p[0], p[1], tx, ty, txt, "start", "s")
    f.text(1080, 1060, "앞뒤 차례(앞에서부터): 덮개, 빨강 U1 L4, 파랑 U2 L2, 초록 U3 L3, 주황 U4 L1, 뒤판", "t", "middle", px=True)
    f.text(1080, 1084, f"꼬치: {CUT_TXT}. 멈춤 고리 없음. 같은 색(같은 층)끼리만 물려요.", "s", "middle", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1600, 1460)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 2.5
    at = {"knob-up": (130, 170), "knob-low": (250, 170), "axle": (370, 170), "sector-u1": (590, 200), "sector-l4": (890, 200), "sector-u2": (1170, 200), "sector-l2": (1430, 200),
          "sector-u3": (180, 520), "sector-l3": (500, 520), "sector-u4": (790, 520), "sector-l1": (1150, 520), "cover": (330, 1040), "lid": (940, 920)}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        col = COL[SEC[k[7:].upper()][4]] if k.startswith("sector") else None
        g.text(cx, cy - hh * s - 22, p["label"].split("(")[0], "t", "middle", px=True)
        if col:
            g.path(K.D.man_plan(m), *col, 1.0)
        else:
            g.printed(K.D.man_plan(m), 1.0)
        g.path(K.D.man_slice(m, float(b[5] - 0.2)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.text(cx, cy + hh * s + 20, f"가로 {2 * hw:.0f}, 세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(g, 1390, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}. 더 살 것은 없어요.",
                      "부채꼴은 짝마다 같은 색으로 뽑아요: U1 L4 빨강, U2 L2 파랑, U3 L3 초록, U4 L1 주황."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    """뒤판 위로 덮개가 올라가므로 공통 단계 그림 대신 직접 그림"""
    T = GUIDE["steps"]
    pw, per, s = 400, 3, 1.35
    ph_pic = 320
    caps = [K._wrap(t, int((pw - 20) / 11.8)) for t in T]
    hs = [ph_pic + 20 + 15 * max(len(c) for c in caps[r * per:(r + 1) * per]) + 16 for r in range((len(T) + per - 1) // per)]
    f = K.Fig(per * (pw + 12) + 12, 50 + sum(h + 12 for h in hs))
    f.text(16, 28, f"{NO:03d} {NAME} — 만드는 순서", "h", "start", px=True)
    body = foot_plan().difference(room_plan())
    front = plate_plan()
    knobs = [knob_2d(g, 0.0)[0] for g in "UL"]
    for i, text in enumerate(T):
        r = i // per
        px, py = 12 + (i % per) * (pw + 12), 50 + sum(h + 12 for h in hs[:r])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{hs[r]}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/><text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{i + 1}</text>')
        f.at(px + pw / 2, py + ph_pic - 8, s)
        if i >= 5:
            f.board(labels=False)
            f.path(box(-112, 0, 112, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.0)
        new, old = K.STEP_OLD_FILL, K.STEP_OLD_LINE
        axles = lambda col=("#fde047", "#854d0e"): [f.path(affinity.translate(key_plan().difference(circ(K.TURN_D / 2)), *c), *col, 1.0) for c in (U, L)]      # noqa: E731
        if i == 0:
            for j, n in enumerate([SK_AX] * (2 + len(H_PEG)) + [SK_PIN] * 2 + [SK_LID] * 2):
                x = -108 + 12.4 * j
                f.path(box(x, 80, x + K.SKEWER_D, 80 + n), "#d9b47a", "#6b4f2a", 0.9)
                f.text(x + 2.5, 70, str(n), "n")
        elif i in (1, 2):
            f.path(body.union(front), new, old, 0.9)
            if i == 1:
                for c in (U, L):
                    f.path(circ(FL_R, c).difference(circ(K.TURN_D / 2, c)), "#f59e0b", "#b45309", 1.2)
                axles()
            else:
                for d_ in knobs:
                    f.path(d_, "none", "#b45309", 1.8)
                axles(("#e2e8f0", "#475569"))
                for c in (U, L):
                    f.path(box(c[0] - SK_PIN / 2, c[1] - 2.6, c[0] + SK_PIN / 2, c[1] + 2.6), "#d9b47a", "#6b4f2a", 1.0)
                    f.text(c[0], c[1] + 22, "손잡이는 밑에", "s")
        elif i in (3, 4):
            f.path(body.union(front), new, old, 0.9)
            fresh = (1, 2, 3) if i == 3 else (4,)
            for k in (1, 2, 3, 4):
                if k <= max(fresh):
                    for nm, sec in SEC.items():
                        if sec[4] == k:
                            f.path(plan_at(nm, 0.0), *(COL[k] if k in fresh else ("#e2e8f0", "#94a3b8")), 0.9, 0.85)
            axles()
        else:
            f.path(front, new, old, 0.9, 0.9)
            for d_ in knobs:
                f.path(d_, *C_KNOB, 1.0)
            if i == 5:
                for h, c in ((H_U, U), (H_L, L)):
                    f.skewer_end(*c, name=h, dy=24.0)
            if i == 6:
                for h in H_PEG:
                    f.skewer_end(*K.hole(h), name="")
                    x, y = K.hole(h)
                    f.text(x + (-9.0 if x < 0 else 9.0), y - 1.2, h, "hn", "end" if x < 0 else "start")
            if i == 7:
                f.path(lid_plan(), "#f59e0b", "#b45309", 1.2, 0.85)
                for c in LID_POSTS:
                    f.skewer_end(*c, name="")
                f.text(0, 195, "뒤에서 붙임", "s")
            if i == 8:
                for c in (U, L):
                    f.arc_arrow(c[0], c[1], KNOB_R + 5, 200 if c == U else -20, 340 if c == U else 160)
        for n, line in enumerate(caps[i]):
            f.raw(f'<text x="{px + 10}" y="{py + ph_pic + 26 + 15 * n}" font-size="12.5" fill="#16202e">{line}</text>')
    return f.save(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} 만드는 순서")


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(0.0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    sec = lambda n: pr(f"sector-{n.lower()}", m[f"부채꼴 {n}"])                          # noqa: E731
    pins = lambda h: sk_(SK_PIN, h, m[f"{h} 잠금 꼬치"])                                # noqa: E731
    return dict(turn=0, view=dict(az=34, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("cover", S["덮개"]), pr("axle", m["위 굴대"]), pr("axle", m["아래 굴대"])]),
        dict(text=T[2], add=[pr("knob-up", m["위 손잡이"]), pr("knob-low", m["아래 손잡이"]), pins("위"), pins("아래")]),
        dict(text=T[3], add=[sec("U1"), sec("L4"), sec("U2"), sec("L2"), sec("U3"), sec("L3")]),
        dict(text=T[4], add=[sec("U4"), sec("L1")]),
        dict(text=T[5], add=[sk_(SK_AX, H_U, S["위 축 꼬치"]), sk_(SK_AX, H_L, S["아래 축 꼬치"])]),
        dict(text=T[6], add=[sk_(SK_PEG, h, S[f"받침 꼬치 {h}"]) for h in H_PEG]),
        dict(text=T[7], add=[pr("lid", S["뒤 뚜껑"]), *[sk_(SK_LID, "덮개 위 기둥", S[f"뚜껑 꼬치 {i}"]) for i in (1, 2)]]),
        dict(text=T[8], add=[]),
    ])

if __name__ == "__main__":
    X.job_main(globals())
