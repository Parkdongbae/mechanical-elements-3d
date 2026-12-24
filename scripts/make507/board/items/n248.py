"""248 유니언 이음: 너트를 돌려 내리면 턱이 위 관의 플랜지를 아래 관 끝에 눌러 붙임. 풀면 관을 안 돌리고 곧게 뗌(원본 models/m248.ts, 설계표 docs/mm507-sheets/248.md)"""
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 248
NAME = "유니언 이음"
MODEL = "m248"
DEG = math.pi / 180

# 자리(mm): 뒤판을 책상에 눕혀 놓고 씀. x 오른쪽 +, y 책상 뒤쪽 +, z 는 뒤판 앞면에서 위로 +. 중력은 -z.
# 위 관과 너트의 높이는 두 관이 맞닿는 면(아래 관의 끝)이 0
# ═════════════════ 원본 값(kit/k248.ts, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
RA0, BORE0, RF0, RC0 = 0.318 * SC, 0.234 * SC, 0.432 * SC, 0.448 * SC      # 위 관 바깥, 안, 플랜지, 아래 관의 나사 골
HEX0, SKIRT0, TOP0, BOT0 = 0.60 * SC, 0.70 * SC, 0.248 * SC, 0.38 * SC      # 너트의 6각 맞변 절반, 아래 턱, 맞닿는 면에서 너트 위와 아래까지
LA0, LS0, LC0 = 1.20 * SC, 0.232 * SC, 1.32 * SC       # 위 관이 맞닿는 면 위로 나온 길이, 꽂이 길이, 아래 관의 높이
PITCH0, TURNS0 = 0.04 * SC, 4                          # 나사 피치, 푸는 바퀴 수

# ═════════════════ 치수 ═════════════════
O = (0.0, 90.0)                                       # 관의 축(뒤판 구멍 K8)
CLR = 0.7                                             # 꽂이와 넓은 구멍의 틈(한쪽). 0.3 씩 통통해도 0.1 남음
ZF = 51.0                                             # 아래 관의 끝(두 관이 맞닿는 면)의 높이
Z_B, Z_BOSS = 5.5, 9.0                                # 받침판 윗면, 꼬치를 감싼 혹의 끝
RA, BORE = 16.0, BORE0                                # 위 관 바깥, 두 관의 좁은 구멍
RS, LS, RW = 17.2, 28.0, 17.9                         # 꽂이 반지름과 길이, 아래 관의 넓은 구멍
Z_W = ZF - LS - 17.6                                  # 넓은 구멍의 바닥: 꽂이 끝과 늘 16 mm 넘게 떨어짐
RF, RIM = 22.3, 2.5                                   # 플랜지 반지름, 곧은 테의 높이(그 위는 45도 비탈)
LA = 42.0                                             # 위 관이 맞닿는 면 위로 나온 길이
R_I, R_O, PITCH = 23.4, 25.3, 4.5                     # 나사의 골과 산 반지름, 한 바퀴에 오르내리는 높이
FLANK, CREST, THR = 0.98, 0.20, 0.68                  # 나사 옆면의 기울기, 산 끝의 폭, 나사 옆면의 틈(두 나사가 0.3 씩 크게 뽑혀도 위아래로 0.11 씩 남음)
C_THR, R_T = -13.2, 25.4                              # 아래 관의 나사가 시작하는 높이, 그 아래 굵은 곳의 반지름(너트의 코가 닿는 손가락을 바깥으로 밀게)
RCH, RL, R_NI, R_SK = 26.35, 16.7, 24.2, 26.03         # 너트 속 빈 곳, 턱의 구멍, 암나사의 안쪽 반지름, 치마 속 반지름(관 옆의 손가락에 너트 끝이 덜 걸치게 관에 바짝)
N_LOW = -12.0                                         # 암나사가 시작하는 높이. 그 아래는 매끈한 치마(나사가 물린 동안 아래 관의 나사가 밖에 안 드러나게)
N_BOT, N_TH, N_HEX, N_CAP, N_TOP = -22.0, -4.0, -5.2, 12.3, 13.2      # 너트의 바닥, 암나사가 끝나는 높이, 6각 위, 뚜껑 위, 꼭대기
R_LIP, R_SLP, Z_DOME = 17.6, 19.83, 1.63                           # 꼭대기: 얇은 입술(22도 비탈)과 그 밖의 45도 원뿔(위에 놓인 손가락을 바깥으로 밈)
R_NOSE, GRV = 27.8, 44.1                              # 바닥의 코 바깥 반지름(그 밖은 45도로 올라감), 손잡이 팔 밑 홈의 바깥 끝
HEX, R_CAGE = 31.0, 30.5                              # 6각 맞변 절반, 살창 둘레
BAR_W, N_SLOT, SL_Z = 2.2, 24, (-4.0, 4.5)            # 살창: 살의 폭, 창의 수, 창의 높이(그 위는 뾰족). 창은 바깥에서도 가는 손가락보다 좁음
RK, KN, ARM_TOP, ARM_W, ARM_C = 74.0, 7.0, -4.2, 24.0, 5.0        # 손잡이: 축에서 가운데까지, 끝의 반지름, 윗면, 뿌리의 폭, 아래 모서리를 깎은 양
RIB_W, RIB_R, KEY_CLR = 6.0, 15.7, 0.7                # 안 돌게 하는 줄: 폭, 안쪽 반지름, 틈
GR_R = RIB_R - KEY_CLR                                # 꽂이에 판 홈의 바닥 반지름
BAR_T, BAR_G, BAR_H = 3.0, 5.6, 8.0                   # 위 관 끝의 살: 두께, 사이, 깊이
TOUCH = 0.02                                          # 서로 닿아 있는 짝을 입체로 볼 때 떼어 놓는 양
SK_AN, SK_BACK = 15, -K.BOARD_T                       # 받침 꼬치는 뒤판 뒷면과 나란히(눕혀 놓으므로)
SKR = K.SKEWER_D / 2
OUT = 60.0                                            # 위 관과 너트를 들어 올려 보는 높이
H_B = ("F6", "F10", "G4", "G12", "I3", "I13", "M3", "M13", "O4", "O12", "P6", "P10")

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P = 10.0 / 1.1, 15.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
RHO, G_ACC, FILL = 1.24e-3, 9.81e-3, 0.15
MU = (0.2, 0.3, 0.5, 0.77)


# ═════════════════ 도우미 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(SKR, z0, z1, x, y, 32)


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - gap <= q[i + 3] and q[i] - gap <= p[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게). 어느 쪽을 바닥에 놓아도 안 새는 첫 값(n220 과 같음)"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if all(_watertight(_flat(q.rotate((a, 0.0, 0.0)))) for a in (0.0, 180.0)):
            break
    return q


def turn_of(pts, n=192):
    """(반지름, 높이) 닫힌 윤곽을 축 둘레로 돌린 입체"""
    return mf.Manifold.revolve(mf.CrossSection([np.array(pts, float)], mf.FillRule.NonZero), n)


def hexagon(a):
    return Polygon([pol(a / math.cos(30 * DEG), 60.0 * k + 30.0) for k in range(6)])


# ═════════════════ 입체(e: 모든 윤곽이 한쪽으로 통통한 양) ═════════════════
def screw_body(y0, y1, grow=0.0, n=96):
    """+z 축 오른나사(z = y0 ~ y1, 옆면은 n244 와 같은 꼴). 나사가 도는 쪽을 따라 면을 나눔(비스듬한 면이 고르게). grow 는 면에 곧은 쪽으로 키운 양"""
    q = PITCH / n
    L = int(math.ceil((y1 - y0) / q))
    k, i = np.meshgrid(np.arange(L + 1), np.arange(n), indexing="ij")
    i = i + 0.31                                         # 다른 둥근 면의 점과 겹치지 않게
    z, a = y0 + k * q, 2 * math.pi * i / n
    u = (z - PITCH * i / n + PITCH / 2) % PITCH - PITCH / 2
    r = np.clip(R_O - FLANK * (np.abs(u) - CREST / 2) + grow * math.sqrt(1 + FLANK ** 2), R_I + grow, R_O + grow)
    V = np.concatenate([np.stack([r * np.cos(a), r * np.sin(a), z], -1).reshape(-1, 3), [[0.0, 0.0, y0], [0.0, 0.0, y0 + L * q]]])
    at = lambda k_, i_: k_ * n + i_ % n                                       # noqa: E731
    k, i = (g.ravel() for g in np.meshgrid(np.arange(L), np.arange(n), indexing="ij"))
    side = [np.stack([at(k, i), at(k, i + 1), at(k + 1, i + 1)], 1), np.stack([at(k, i), at(k + 1, i + 1), at(k + 1, i)], 1)]
    c, lo, hi = np.arange(n), len(V) - 2, len(V) - 1
    ends = [np.stack([np.full(n, lo), at(0, c + 1), at(0, c)], 1), np.stack([np.full(n, hi), at(L, c), at(L, c + 1)], 1)]
    m = mf.Manifold(mf.Mesh(V.astype(np.float32), np.concatenate(side + ends).astype(np.uint32)))
    if m.status() != mf.Error.NoError or m.volume() <= 0:
        raise RuntimeError("나사 입체가 잘못 만들어짐")
    return m.trim_by_plane((0.0, 0.0, -1.0), -y1)


def pegs_xy():
    return [(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]) for h in H_B]


@lru_cache(None)
def base_plan():
    return unary_union([circ(6.5, q) for q in pegs_xy()]).convex_hull


@lru_cache(None)
def base_local(e=0.0):
    """받침판과 아래 관(뒤판 앞면이 0)"""
    m = K.prism(base_plan(), 0.0, Z_B)
    for x, y in pegs_xy():
        m = m + _cyl(6.0, Z_B - 0.01, Z_BOSS, x, y)
    r = R_I + e
    m = m + _cyl(r, Z_B - 0.01, ZF - 0.02, n=192) + _cyl(R_T + e, Z_B - 0.01, ZF + C_THR, n=192) + _cone(R_T + e + 3.5, R_T + e - 0.01, Z_B - 0.01, Z_B + 3.5, n=192)
    d = R_O - R_I
    th = screw_body(C_THR - 0.5, 0.0, e) ^ turn_of([(0.0, C_THR - 0.4), (r + d + 0.05, C_THR - 0.4), (r + d + 0.05, -d - 0.6), (r - 0.55, 0.0), (0.0, 0.0)])
    m = m + th.translate((0.0, 0.0, ZF))
    m = m - _cyl(BORE - e, -1.0, Z_W + 1.0, n=192) - _cyl(RW - e, Z_W, ZF + 1.0, n=192) - _cone(RW - e, RW - e + 1.01, ZF - 1.0, ZF + 0.01, n=192)
    for s in (0.0, 180.0):                              # 넓은 구멍 속의 줄 둘: 위 관이 안 돌게
        g = box(RIB_R - e, -RIB_W / 2 - e, RW + 1.0, RIB_W / 2 + e)
        m = m + (K.prism(g, Z_W - 0.5, ZF - 1.5) - _cone(RIB_R - e - 0.01, RW, ZF - 1.5 - (RW - RIB_R + e), ZF - 1.49)).rotate((0.0, 0.0, s))
    for x, y in pegs_xy():
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BOSS + 1.0, x, y, 32)
    return tidy(m)


@lru_cache(None)
def pipe_local(e=0.0):
    """위 관(맞닿는 면이 0): 꽂이, 플랜지, 관. 끝에는 손가락이 못 들어가게 살 둘"""
    rf, ra, rs, c = RF + e, RA + e, RS + e, 0.8
    k = RIM + 0.414 * e                                  # 45도 비탈도 면에 곧은 쪽으로 e 만큼 나옴
    m = turn_of([(0.0, -LS), (rs - c, -LS), (rs, -LS + c), (rs, 0.0), (rf, 0.0), (rf, k), (ra, k + rf - ra), (ra, LA), (0.0, LA)])
    m = m - _cyl(BORE - e, -LS - 1.0, LA + 1.0, n=192)
    bars = unary_union([box(-BORE - 1.0, s * (BAR_G + BAR_T) / 2 - BAR_T / 2 - e, BORE + 1.0, s * (BAR_G + BAR_T) / 2 + BAR_T / 2 + e) for s in (1, -1)])
    m = m + K.prism(bars.intersection(circ(BORE + 0.5)), LA - BAR_H, LA)
    for s in (0.0, 180.0):
        w = RIB_W / 2 + KEY_CLR - e
        m = m - K.prism(box(GR_R + e, -w, RS + 2.0, w), -LS - 1.0, 0.0).rotate((0.0, 0.0, s))
    return tidy(m)


def slot_w(x, e=0.0):
    """축에서 x 떨어진 곳의 창 폭의 절반(살의 폭이 어디나 같음)"""
    t = math.pi / N_SLOT
    return x * math.tan(t) - (BAR_W / 2 + e) / math.cos(t)


def slot_solid(e=0.0):
    """살창 하나(+x 쪽): 옆에서 본 모양은 위가 뾰족한 창이고 바깥으로 갈수록 넓어짐"""
    P = []
    for x in (13.0, 31.0):
        w = slot_w(x, e)
        P += [(x, -w, SL_Z[0]), (x, w, SL_Z[0]), (x, w, SL_Z[1]), (x, 0.0, SL_Z[1] + slot_w(31.0, e)), (x, -w, SL_Z[1])]
    return mf.Manifold.hull_points(np.array(P))


@lru_cache(None)
def nut_local(e=0.0):
    """너트(조였을 때 맞닿는 면이 0): 바닥이 아래"""
    rn, rc_ = R_NOSE + e, R_CAGE + e
    low = turn_of([(0.0, N_BOT), (rn, N_BOT), (rn + 12.0, N_BOT + 12.0), (rn + 12.0, N_HEX), (0.0, N_HEX)])
    m = K.prism(hexagon(HEX + e), N_BOT, N_HEX) ^ low
    flat = unary_union([box(-HEX, -ARM_W / 2, HEX, ARM_W / 2), circ(KN, (RK, 0.0)), circ(KN, (-RK, 0.0))]).convex_hull.buffer(e)
    arm = mf.Manifold.batch_hull([K.prism(flat.buffer(-ARM_C), N_BOT, N_BOT + 0.01), K.prism(flat, N_BOT + ARM_C, ARM_TOP)])
    g = (GRV - rn) / 2
    m = m + (arm - _cyl(rn + 0.01, N_BOT - 1.0, 0.0) - turn_of([(rn - 1.0, N_BOT - 1.0), (rn + g, N_BOT + g), (GRV + 1.0, N_BOT - 1.0)]))      # 팔 밑의 홈: 코 옆에 온 손가락이 팔에 먼저 안 닿게
    m = m + turn_of([(0.0, N_HEX - 0.01), (rc_, N_HEX - 0.01), (rc_, Z_DOME), (R_SLP + e, N_CAP), (R_LIP + e, N_TOP), (0.0, N_TOP)])
    k = RIM + 0.414 * e                                  # 턱의 비탈: 플랜지의 비탈과 나란함
    zc = lambda r: k + RF - r - 0.828 * e                # noqa: E731
    rc, rl = RCH - e, RL - e
    hole = turn_of([(0.0, N_TH - 1.0), (rc, N_TH - 1.0), (rc, zc(rc)), (rl, zc(rl)), (rl, N_TOP + 1.0), (0.0, N_TOP + 1.0)])
    rk = R_SK - e
    m = m - hole - screw_body(N_LOW - 0.5, N_TH - 0.6, THR - e) - _cyl(R_NI - e, N_BOT - 1.0, N_TH, n=192)
    m = m - turn_of([(0.0, N_BOT - 1.0), (rk, N_BOT - 1.0), (rk, N_LOW), (R_NI - e - 0.01, N_LOW + 1.4 * (rk - R_NI + e)), (0.0, N_LOW + 1.4 * (rk - R_NI + e))])
    s = slot_solid(e)
    for q in range(N_SLOT):
        m = m - s.rotate((0.0, 0.0, 360.0 / N_SLOT * (q + 0.5)))
    return tidy(m)


# ═════════════════ 자세: (너트를 푼 높이 h, 위 관을 들어 올린 높이 a) ═════════════════
TIGHT, LOOSE, APART = (0.0, 0.0), (4.5, 0.0), (40.5, 38.5)


def nut_at(h, m=None):
    """너트를 h 만큼 올린 자리(나사를 따라 돎: 위에서 보아 시계 반대 방향이 푸는 쪽)"""
    return (nut_local() if m is None else m).rotate((0.0, 0.0, 360.0 * h / PITCH)).translate((*O, ZF + h))


def movers(s):
    return {"위 관": pipe_local().translate((*O, ZF + TOUCH + s[1])), "너트": nut_at(s[0] + 2 * TOUCH)}


def screw_at(h, e=0.0):
    """관의 축이 원점, 맞닿는 면이 0 일 때 나사를 따라 h 만큼 올라간 너트"""
    return nut_local(e).rotate((0.0, 0.0, 360.0 * h / PITCH)).translate((0.0, 0.0, h))


def lower_at(e=0.0):
    return base_local(e).translate((0.0, 0.0, -ZF))


@lru_cache(None)
def upper_end(e=0.0):
    """아래 관의 윗부분만(너트의 속과 꽂이가 닿을 수 있는 곳. 셈을 빠르게)"""
    return lower_at(e).trim_by_plane((0.0, 0.0, 1.0), -45.0)


def lifts(nut, b):
    """이 자리의 너트를 돌리지 않고 곧게 들 수 있는가(한 피치 넘게 0.2 mm 마다)"""
    return all(hit(nut.translate((0.0, 0.0, t)), b) < 1e-3 for t in np.arange(0.2, PITCH + 0.1, 0.2))


@lru_cache(None)
def play(e=0.0):
    """실제 입체로 잰 것: (조인 너트의 자리, 나사가 다 풀려 너트를 돌리지 않고도 들 수 있는 높이, 물린 너트가 위아래로 노는 양의 절반, 옆으로 노는 양)"""
    b, p = upper_end(e), pipe_local(e)
    lo, hi = -3.0, 3.0
    for _ in range(14):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if hit(screw_at(m, e), p) > 1e-4 else (lo, m)
    off = next(h for h in np.arange(4.0, 20.0, 0.1) if lifts(screw_at(h, e), b))
    m = screw_at(4.0, e)
    go = lambda d: next(float(t) for t in np.arange(0.0, 4.0, 0.05) if hit(m.translate(tuple(t * x for x in d)), b) > 1e-3)      # noqa: E731
    return hi, float(off), max(go((0.0, 0.0, 1.0)), go((0.0, 0.0, -1.0))), go((1.0, 0.0, 0.0))


N_MID = -8.0                                          # 너트가 기울 때의 가운데(물린 나사의 가운데)


def leaned(m, th, h):
    """너트를 나사 가운데를 축으로 th 도 기울임(+x 쪽이 내려감)"""
    return m.translate((0.0, 0.0, -h - N_MID)).rotate((0.0, th, 0.0)).translate((0.0, 0.0, h + N_MID))


@lru_cache(None)
def lean(e=0.0):
    """물린 너트가 나사 틈만큼 기울 수 있는 가장 큰 각과, 그만큼 기울 수 있게 되는 가장 낮은 높이(더 낮으면 턱이 플랜지에 걸림). 실제 입체로 잼"""
    top, th = play(e)[0], math.degrees(math.atan(play(e)[2] / ((R_O + R_NI) / 2)))
    p = pipe_local(e).translate((aside(e, th), 0.0, 0.0))
    return th, next(float(h) for h in np.arange(top, top + 6.0, 0.1) if hit(leaned(screw_at(h, e), th, h), p) < 1e-3)


def aside(e, th):
    """th 도 기운 너트의 꼭대기가 위 관을 옆으로 미는 양(위 관은 꽂이의 틈 안에서 비켜남)"""
    return max(0.0, (N_TOP - N_MID) * math.sin(th * DEG) - (RL - RA - 2 * e) + 0.1)


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"아래 관": base_local().translate((*O, 0.0)), "뒤판": board_solid()}
    st.update({f"받침 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


def all_solids(s):
    return {**statics(), **movers(s)}


# 끼임 공통 셈(scratch/pinch/pinch_ref.py 를 그대로 옮김): 손 10 뉴턴이 천천히 손가락(지름 16)을 12 까지 누르는 힘
FING_D, SQUEEZE, HAND, PINCH_LIM = 16.0, 12.0, 10.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                   # 좁은 자리를 다시 볼 때의 점 간격


def rim(g, h):
    """둘레 점, 바깥쪽 방향, 고리 번호. 간격 h 는 12 mm 손가락 가운데가 지나는 길로 잼(볼록한 모서리에서는 점은 그대로, 방향만 돎)"""
    P, N, R = [], [], []
    for r in [r for q in getattr(g, "geoms", [g]) if not q.is_empty for q in [orient(q)] for r in (q.exterior, *q.interiors)]:
        c = shapely.get_coordinates(r)
        c = c[:-1][np.linalg.norm(np.diff(c, axis=0), axis=1) > 1e-6]
        t = np.roll(c, -1, axis=0) - c
        ln, an = np.linalg.norm(t, axis=1), np.arctan2(t[:, 1], t[:, 0])
        turn = np.maximum((np.roll(an, -1) - an + math.pi) % (2 * math.pi) - math.pi, 0.0)      # 변 i 끝 꼭짓점에서 도는 각
        e = np.concatenate([[0.0], np.cumsum(np.stack([ln, SQUEEZE / 2 * turn], 1).ravel())])
        s = (np.arange(max(8, int(e[-1] / h))) + 0.5) * e[-1] / max(8, int(e[-1] / h))
        k = np.searchsorted(e, s, side="right") - 1
        i, on, u = k // 2, k % 2 == 0, s - e[k]
        a = an[i] + np.where(on, 0.0, u / (SQUEEZE / 2))
        P.append(np.where(on[:, None], c[i] + t[i] / ln[i][:, None] * u[:, None], np.roll(c, -1, axis=0)[i]))
        N.append(np.stack([np.sin(a), -np.cos(a)], 1))
        R.append(np.full(len(s), len(R)))
    return np.concatenate(P), np.concatenate(N), np.concatenate(R)


ROOM_FROM = 26.0                                        # 평면 셈이 이 힘을 넘으면 실제 입체에서도 손가락이 들어앉는지 잼(한도보다 낮게 잡아 참된 여유가 표에 나오게)


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D, memo=None, room=None, pre=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  fing: 들어가는 손가락 지름
    room: ROOM_FROM 을 넘는 자리마다 부르는 함수(짝, 힘, 자세들, 손가락 가운데들) → 실제 입체에서 눌린 손가락이 거기 들어앉을 수 있는가
    pre: 셈을 빠르게 하는 함수(가, 둘레 점, 방향) → 어느 자세에서든 room 이 받아들일 수 있는 점인가(아닌 점은 셈하지 않음)
    memo: 같은 자세·윤곽으로 다시 부를 때(가는 손가락) 놓인 윤곽과 두 몸 사이 거리를 다시 쓰는 사전
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    memo = {} if memo is None else memo
    G, E, far_ = memo.setdefault("G", {}), memo.setdefault("E", {}), memo.setdefault("far", {})
    for nm, (gr, g, _) in bodies.items():
        if nm in G:
            continue
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), rim(g, fine)
        far_[nm] = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 0.01

    def moved(a, b):
        """한 걸음에 가 에서 본 나 의 점들이 옮겨 가는 거리의 한도(손가락과 나 사이 거리는 이보다 많이 안 변함)"""
        ga, gb = bodies[a][0], bodies[b][0]
        d, w = C[gb] - C[ga], A[gb] - A[ga]
        co, si = np.cos(A[ga]), np.sin(A[ga])
        r = np.stack([co * d[:, 0] + si * d[:, 1], co * d[:, 1] - si * d[:, 0]], 1)
        return np.abs((np.roll(w, -1) - w + math.pi) % (2 * math.pi) - math.pi) * far_[b] + np.linalg.norm(np.roll(r, -1, axis=0) - r, axis=1)
    dist = lambda q, g: shapely.distance(shapely.points(q), g)   # noqa: E731

    def at(nm, k, j, d):
        """k 자세에서 둘레 점 j 의 바깥쪽 d 만큼 떨어진 자리"""
        a, c = A[bodies[nm][0]][k], C[bodies[nm][0]][k]
        q = E[nm][0][j] + np.asarray(d, float)[..., None] * E[nm][1][j]
        co, si = np.cos(a), np.sin(a)
        return np.stack([co * q[..., 0] - si * q[..., 1] + c[..., 0], si * q[..., 0] + co * q[..., 1] + c[..., 1]], -1)

    def carry(nm, k, k2, q):
        """몸 nm 에 붙은 점 q 가 k → k2 에서 가는 자리"""
        g = bodies[nm][0]
        co, si, r = np.cos(A[g][k2] - A[g][k]), np.sin(A[g][k2] - A[g][k]), q - C[g][k]
        return np.stack([co * r[:, 0] - si * r[:, 1], si * r[:, 0] + co * r[:, 1]], 1) + C[g][k2]

    def closing(a, b, k, k2, j, d):
        """지름 d 로 눌린 채 가 에 붙어 있는 손가락에 k → k2 에서 나 의 면이 (다가온 거리, 스친 거리), 두 면이 벌어진 각의 cos"""
        c = at(a, k, j, d / 2)
        q = shapely.get_coordinates(shapely.shortest_line(shapely.points(c), G[b][k]))[1::2]
        u = (q - c) / np.maximum(np.linalg.norm(q - c, axis=1), 1e-9)[:, None]
        rel = carry(b, k, k2, q) - carry(a, k, k2, q)
        cs = np.clip(((c - at(a, k, j, 0 * d)) * u).sum(1) / (d / 2), -1.0, 1.0)
        return d / 2 - dist(at(a, k2, j, d / 2), G[b][k2]), np.linalg.norm(rel - (rel * u).sum(1)[:, None] * u, axis=1), cs
    fric = lambda cs: np.maximum(mu, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731  tan(벌어진 각 / 2)
    half, S, stride, out = squeeze / 2, 6, max(1, round(step / fine)), {}

    def slack(a, b, J, near, cum):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히)"""
        f, kc = np.full((n, len(J)), 50.0), np.arange(0, n, S)
        step_ = np.array([cum[min(k + S, n)] - cum[k] for k in kc])
        co, low, seen_ = [], np.full(len(J), -1e9), 0.0                       # low: 마지막으로 잰 틈에서 그 뒤 옮겨 간 거리를 뺀 것(참 틈은 이보다 작지 않음)
        for i, k in enumerate(kc):
            low, seen_ = low - (cum[k] - seen_), cum[k]
            q = np.nonzero(low <= max(step_[i], step_[i - 1]) + 1e-3)[0]      # 이 걸음 묶음에서 0 을 지날 수 있는 점만 다시 잼
            if len(q):
                low[q] = dist(at(a, k, J[q], np.full(len(q), half)), G[b][k]) - half
            co.append(low.copy())
        for i, k in enumerate(kc):
            e = min(k + S, n)
            f[k:e] = co[i]
            c1 = co[(i + 1) % len(kc)] if e < n or cyclic else np.zeros(len(J))
            jj = np.nonzero(np.minimum(np.abs(co[i]), np.abs(c1)) < cum[e] - cum[k] + 1e-6)[0]
            for q in range(k, e) if len(jj) else ():
                f[q, jj] = dist(at(a, q, J[jj], np.full(len(jj), half)), G[b][q]) - half
        return f

    def look(a, b, J, f, rec):
        tip = min(bodies[a][2], bodies[b][2])
        obs = [a] + [o for o in bodies if cover and bodies[o][2] >= tip and o not in (a, b)]
        ds, cand = travel(bodies[a][0], bodies[b][0]), []
        for dr in dirs:
            nx = np.roll(f, -dr, axis=0)
            k, j = np.nonzero((f > 0) & (nx <= 0))
            if not cyclic:
                q = (k + dr >= 0) & (k + dr < n)
                k, j = k[q], j[q]
            if len(k):
                _, vt, cs = closing(a, b, k, (k + dr) % n, J[j], np.full(len(k), squeeze))
                w, vn = HAND * ds[k if dr == 1 else k - 1], np.maximum(f[k, j] - nx[k, j], 1e-9)
                cand += [c for c in zip((w / (vn + fric(cs) * vt)).tolist(), k.tolist(), j.tolist(), [dr] * len(k), (w / vn).tolist(), (w / np.hypot(vn, vt)).tolist(), np.degrees(np.arccos(cs)).tolist()) if c[-1] <= open_max]
        hits = []
        for v, k, j, dr, rate, arm, ang in sorted(cand, reverse=True):
            if v <= rec["F"]:
                break                                             # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
            c = at(a, np.array(k), J[j], half)
            cov = [o for o in obs if first and o != a and frozenset((a, o)) not in skip and G[o][k].distance(shapely.points(c)) < half - 0.3]
            if cov:                                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                if audit is not None:
                    audit.append((a, b, cov, k, J[j], dr, v, ang))
                continue
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            got = np.zeros(len(back), bool)
            for i0 in range(0, len(back), 32):                        # 32 자세씩 거슬러 가며, 들어갈 수 있던 자세를 처음 만나면 멈춤(답은 한꺼번에 재는 것과 같음)
                bk = back[i0:i0 + 32]
                p16, gt = at(a, bk, np.full(len(bk), J[j]), np.full(len(bk), fing / 2)), np.ones(len(bk), bool)
                for o in [b] + obs:
                    if gt.any():
                        gt[gt] = dist(p16[gt], G[o][bk[gt]]) >= fing / 2 - (0.0 if o == b else 0.3)
                got[i0:i0 + 32] = gt
                if gt.any():
                    break
            if not got.any():
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), fing)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
                lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
            x, nxt = (fing - hi) / (fing - squeeze), (back + dr) % n
            vn, vt, cs = closing(a, b, back, nxt, jj, lo)
            w = HAND * ds[back if dr == 1 else (back - 1) % n]
            q = (vn > 1e-6) & (x > 1e-3) & (back != k)
            F = min(v, float((w[q] / (x[q] ** stiff * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
            rec["rate"], rec["armmax"] = max(rec["rate"], rate), max(rec["armmax"], arm)
            if F > rec["F"] and room is not None and F > ROOM_FROM and not room(frozenset((a, b)), F, back, at(a, back, jj, lo / 2)):
                continue                                          # 실제 입체에서는 눌린 손가락이 들어앉을 데가 없는 자리
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip :
            continue
        go = moved(a, b)
        if go.max() < 1e-9:
            continue
        near = memo.get(("near", b, a))
        near = memo.setdefault(("near", a, b), shapely.distance(G[a], G[b])) if near is None else near
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(go)]), len(E[a][0]), E[a][2]
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        if ("pre", a, squeeze) not in memo:
            memo["pre", a, squeeze] = np.ones(m, bool) if pre is None else pre(a, *E[a][:2])
        may = memo["pre", a, squeeze]
        J = np.arange(0, m, stride)
        J = J[may[J]]
        if not len(J):
            continue
        f = slack(a, b, J, near, cum)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in {*edge, *(q + 1 for q in edge)} if i < len(J) for t in range(-stride, stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            J2 = J2[may[J2]]
            if len(J2):
                look(a, b, J2, slack(a, b, J2, near, cum), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


# ═════════════════ 손가락 끼임 ═════════════════
PLANES = (0.0, 30.0, 60.0)                            # 축을 지나는 세로 단면: 손잡이와 살, 6각 모서리와 창, 6각 면과 살
R_HAND = RK + KN                                      # 너트에서 손이 닿는 가장 먼 자리


@lru_cache(None)
def section(m_name, psi, e=0.0):
    """실제 입체를 축을 지나는 세로 면으로 자른 윤곽(가로 = 축에서 옆으로, 세로 = 높이. 관과 너트는 맞닿는 면이 0)"""
    m = {"위 관": pipe_local, "너트": nut_local, "아래 관": base_local}[m_name](e)
    g = K.D.man_slice(m.rotate((0.0, 0.0, -psi)).rotate((90.0, 0.0, 0.0)), 0.0137).buffer(0)
    g = affinity.scale(g, 1.0, -1.0, origin=(0, 0))
    if m_name != "아래 관":
        return g
    pegs = [box(s * r - 3.0, 0.0, s * r + 3.0, Z_BOSS) for r in {round(math.hypot(*q), 1) for q in pegs_xy()} for s in (1, -1)]      # 어느 단면에나 꼬치 혹이 있다고 봄
    return affinity.translate(unary_union([g, *pegs, box(-K.BOARD_X[1], -K.BOARD_T, K.BOARD_X[1], 0.0)]), 0.0, -ZF)


@lru_cache(None)
def pinch_paths(e=0.0):
    """손으로 움직이는 길: [(이름, [(너트 높이, 위 관 높이, 너트가 기운 각, 너트가 옆으로 간 양, 위 관이 옆으로 간 양)], 손이 1 걸음에 간 거리)]. 나사가 물린 동안은 너트를 한 바퀴 돌리는 손이 나사 한 칸만큼 누르므로 힘이 아주 커짐(기구 마찰은 0 으로 봄)"""
    st, (_, off, _, _), (th, h0) = 0.2, play(e), lean(e)
    screw = 2 * math.pi * R_HAND / PITCH * st
    up = lambda a, b: np.round(np.arange(a, b + st, st), 3).tolist()          # noqa: E731
    out = [("너트를 돌려 내리고 올림", [(h, 0.0, 0.0, 0.0, 0.0) for h in up(0.0, off)], screw), ("너트가 위 관을 밀며 내려옴", [(h, h, 0.0, 0.0, 0.0) for h in up(0.0, off)], screw),
           ("틈만큼 기운 너트를 돌려 내리고 올림", [(h, 0.0, th, 0.0, aside(e, th)) for h in up(h0, off)], screw)]
    out += [("풀린 너트를 손으로 오르내림", [(h, 0.0, 0.0, 0.0, 0.0) for h in up(off - 3.0, 38.0)], st), ("위 관을 너트와 함께 오르내림", [(h, h, 0.0, 0.0, 0.0) for h in up(off - 3.0, OUT)], st),
            ("너트를 끌어 올려 쥐고 위 관을 오르내림", [(a + 25.0, a, 0.0, 0.0, 0.0) for a in up(0.0, OUT)], st)]
    out += [(f"너트를 {h:.1f} mm 푼 채 위 관을 오르내림", [(h, a, 0.0, 0.0, 0.0) for a in up(0.0, h)], st) for h in (off / 2, off)]
    # 너트가 치마의 틈만큼 +x 쪽으로 끝까지 밀리고, 위 관은 반대쪽으로 너트의 구멍에 닿을 때까지 밀림
    nx = R_SK - R_T - 2 * e - 0.02
    out += [("옆으로 끝까지 밀린 너트를 돌려 내리고 올림", [(h, 0.0, 0.0, nx, nx - (RL - RA - 2 * e) + 0.02) for h in up(0.0, off)], screw)]
    return out


DZ = 0.5                                              # 공을 굴릴 때 높이의 칸
WIN = 45.0                                            # 축에서 이만큼 밖은 트인 곳으로 봄


@lru_cache(None)
def fat_layers(nm, d, e):
    """한 부품을 공 반지름만큼 부풀린 입체의 가로 단면(자기 좌표, DZ 칸마다): {칸 번호: 윤곽}"""
    m, r = {"위 관": pipe_local, "너트": nut_local, "아래 관": base_local}[nm](e), d / 2 - 0.03
    if nm == "아래 관":
        m = m.translate((0.0, 0.0, -ZF))
    b, win = m.bounding_box(), circ(WIN)
    lay = {k: K.D.man_slice(m, k * DZ + 0.007).buffer(0).simplify(0.02).intersection(win) for k in range(int(b[2] / DZ) - 1, int(b[5] / DZ) + 2) if b[2] < k * DZ + 0.007 < b[5]}
    n = int(r / DZ)
    out = {}
    for k in range(min(lay) - n, max(lay) + n + 1):
        out[k] = unary_union([lay[k + t].buffer(math.sqrt(r * r - (t * DZ) ** 2), 8) for t in range(-n, n + 1) if k + t in lay])
        shapely.prepare(out[k])
    return out


@lru_cache(None)
def cell(d, e, ks):
    """한 높이에서 공 가운데가 있을 수 있는 자리의 조각들: [(윤곽, 축까지 가장 가까운 거리, 가장 먼 거리, 트인 곳과 이어지는가)]. ks 는 세 부품의 층 번호(없으면 None)"""
    g = circ(WIN)
    for q, k in zip(("아래 관", "너트", "위 관"), ks):
        if k is not None:
            g = g.difference(fat_layers(q, d, e)[k])
    out = [q for q in getattr(g, "geoms", [g]) if not q.is_empty and q.area > 1e-4]
    shapely.prepare(out)
    return [(q, q.distance(Point(0.0, 0.0)), max(math.hypot(*c) for c in shapely.get_coordinates(q)), q.intersects(circ(WIN).boundary)) for q in out]


@lru_cache(None)
def linked(d, e, k0, k1):
    """이웃한 두 높이의 조각끼리 이어지는 짝"""
    return [(a, b) for a, p in enumerate(cell(d, e, k0)) for b, q in enumerate(cell(d, e, k1)) if p[0].intersects(q[0])]


@lru_cache(None)
def ball_free(h, a, d, e=0.0):
    """실제 입체(너트를 h, 위 관을 a 올린 자리. 둘 다 DZ 의 배수)의 바깥에서 지름 d 공을 굴려 넣을 때 공 가운데가 갈 수 있는 곳(n237 의 셈). 칸 사이에 있는 살은 못 보므로 실제보다 더 들어가는 쪽. 너트가 돈 각은 0 으로 봄(다른 부품의 겉은 둥긂)"""
    F = [(fat_layers(q, d, e), int(round(t / DZ))) for q, t in (("아래 관", 0.0), ("너트", h), ("위 관", a))]
    ks = range(int((Z_BOSS + 1.0 - ZF) / DZ), int((max(a + LA, h + N_TOP) + d) / DZ))
    zc = np.array([k * DZ + ZF for k in ks])
    key = [tuple(k - t if k - t in f else None for f, t in F) for k in ks]
    free = [cell(d, e, q) for q in key]
    go = [(i, b) for i, x in enumerate(free) for b, g in enumerate(x) if i == len(zc) - 1 or g[3]]
    got = set(go)
    nb = {}
    for i in range(len(zc) - 1):
        for b, c in linked(d, e, key[i], key[i + 1]):
            nb.setdefault((i, b), []).append((i + 1, c))
            nb.setdefault((i + 1, c), []).append((i, b))
    while go:
        for q in nb.get(go.pop(), ()):
            if q not in got:
                got.add(q)
                go.append(q)
    M = np.zeros((len(zc), 450), bool)                                        # 높이마다 축에서 0.1 mm 칸: 어느 쪽에서든 공 가운데가 갈 수 있는가
    for i, b in got:
        M[i, int(free[i][b][1] * 10):int(free[i][b][2] * 10) + 1] = True
    return zc, M


NEAR = 0.8                                            # 평면 셈의 자리에서 이만큼 안에 공 가운데가 올 수 있으면 닿는 것으로 침


@lru_cache(None)
def ball_map(h, a, d, e, q):
    """ball_free 를 사방으로 q 만큼 넓힌 것(칸은 0.5 와 0.1 mm)"""
    zc, M = ball_free(h, a, d, e)
    n, up = int(math.ceil(q * 10)) + 1, int(math.ceil(q / DZ))
    c = np.cumsum(np.pad(M, ((0, 0), (n + 1, n))), axis=1)
    M = (c[:, 2 * n + 1:] - c[:, :-2 * n - 1]) > 0
    return zc, np.any([np.roll(np.pad(M, ((up, up), (0, 0))), t, axis=0)[up:-up] for t in range(-up, up + 1)], axis=0)


def ball_there(h, a, d, e, cen, more=0.0):
    """평면 셈이 찾은 손가락 자리들(축에서 cen[:, 0], 맞닿는 면에서 cen[:, 1])에 공이 정말 갈 수 있는가(축 둘레 어느 쪽에서든)"""
    zc, M = ball_map(h, a, d, e, NEAR + abs(e) + more)
    x, z = np.abs(cen[:, 0]), cen[:, 1] + ZF
    i, j = np.clip(np.round((z - zc[0]) / DZ).astype(int), 0, len(zc) - 1), np.minimum((x * 10).astype(int), 449)
    return M[i, j] | (z > zc[-1]) | (z < zc[0]) | (x > 44.0)


def spread(pair, B, pose, cen):
    """그 자리 손가락에 두 몸이 닿는 두 면의 벌어진 각(도)"""
    u = []
    for q in pair:
        a, c = pose(q)
        g = affinity.translate(affinity.rotate(B[q][1], a, origin=(0, 0), use_radians=True), *c) if a else affinity.translate(B[q][1], *c)
        v = shapely.get_coordinates(shapely.shortest_line(Point(float(cen[0]), float(cen[1])), g))
        v = v[1] - v[0]
        u.append(v / max(np.linalg.norm(v), 1e-9))
    return math.degrees(math.acos(min(1.0, max(-1.0, -float(u[0] @ u[1])))))


def nut_pose(h, th, dx=0.0):
    """세로 단면에서 너트의 (돌린 각, 옮긴 양): 나사 가운데를 축으로 th 도 기울고 h 올라가고 옆으로 dx 감"""
    a = -th * DEG
    return a, (N_MID * math.sin(a) + dx, h + N_MID - N_MID * math.cos(a))


def pinch(k, e=0.0, step=0.5):
    """공통 셈을 앞면 높이가 막아 준다고 봐주지 않고(cover=False), 다른 몸이 먼저 누른 자리도 안 빼고 봄. ROOM_FROM 을 넘는 자리만, 눌린 손가락 굵기의 공(지름 12, 가는 손가락 7.5)을 실제 입체의 바깥에서 굴려 넣어 그 자리에 못 가면 뺌.
    들어갈 때부터 끝까지 내내 90도 넘게 벌어진 자리는 두 몸이 손가락을 같은 쪽으로 밀어내는 자리라 셈법의 규칙대로 빼고, 수와 값을 따로 적음(갈 곳이 있는지는 pushed_out 이 봄).
    돌려줌 (길 이름, 둘씩 {짝: (힘, 벌어진 각, 점)}, 둘씩 {짝: 밀려나서 뺀 자리의 [수, 가장 센 힘, 가장 작은 각, 자리]}, 공이 못 가서 뺀 자리의 (수, 가장 센 힘) 둘)"""
    nm, ps, ds = pinch_paths(e)[k]
    out, wide, gone, tr = [{}, {}], [{}, {}], [[0, 0.0], [0, 0.0]], np.full(len(ps), ds)
    grid = [(round(round(h * 2) / 2, 2), round(round(a * 2) / 2, 2)) for h, a, *_ in ps]      # 공은 0.5 mm 마다의 자세에서 굴려 봄
    slack_ = math.sin(abs(ps[0][2]) * DEG) * WIN + max(abs(ps[0][3]), abs(ps[0][4]))                              # 기운 너트의 자리는 곧은 너트의 공 자리를 이만큼 넓혀 봄(더 엄함)
    pose = lambda q, i: nut_pose(ps[i][0], ps[i][2], ps[i][3]) if q == "너트" else (0.0, (ps[i][4], ps[i][1]) if q == "위 관" else (0.0, 0.0))      # noqa: E731
    for psi in PLANES:
        B, memo = {q: (q, section(q, psi, e), 0.0) for q in ("위 관", "너트", "아래 관")}, {}
        for w, kw in enumerate(({}, dict(fing=10.0, squeeze=7.5))):
            d, D = kw.get("squeeze", SQUEEZE), kw.get("fing", FING_D)

            def room(pair, F, back, cen, w=w, d=d, B=B):
                if not any(ball_there(*grid[int(back[i])], d, e, cen[i:i + 1], slack_)[0] for i in range(0, min(len(back), 9), 2)):      # back[0] 이 가장 눌린 자세
                    gone[w][0] += 1
                    gone[w][1] = max(gone[w][1], F)
                    return False
                an = [spread(pair, B, lambda q, b=int(b): pose(q, b), c) for b, c in zip(back, cen)]
                if min(an) <= 90.0:
                    return True
                r = wide[w].setdefault(tuple(sorted(pair)), [0, 0.0, 180.0, ()])
                r[0], r[2] = r[0] + 1, min(r[2], min(an))
                if F > r[1]:
                    r[1], r[3] = F, (round(float(cen[0][0]), 1), round(float(cen[0][1]), 1), ps[int(back[0])])
                return False

            def pre(q, P, N, d=d, D=D):
                c, ok = P + N * (d + D) / 4, np.zeros(len(P), bool)
                for i in range(len(ps)):
                    if i == 0 or grid[i] != grid[i - 1]:
                        ok |= ball_there(*grid[i], d, e, c + np.array([0.0, pose(q, i)[1][1]]), round((D - d) / 4 + 0.6 + 2 * slack_, 2))
                return ok
            q = pinch_ref(B, pose, len(ps), lambda a, b: tr, step=step, cyclic=False, first=False, open_max=180.0, cover=False, memo=memo, room=room, pre=pre, **kw)      # noqa: B023
            for i, v in q.items():
                if v["F"] > out[w].get(i, (0.0,))[0]:
                    out[w][i] = (v["F"], v["ang"], v["pt"])
    return nm, out, wide, gone


N_PATH = 9


def pinch_part(ks, e=0.0):
    return [pinch(k, e) for k in ks]


def pinch_side(e=0.0):
    """너트가 한 바퀴 도는 동안 옆으로 닫히는 틈: 같은 높이의 가로 단면끼리 같은 셈(예외 없음). 돌려줌 {(높이, 가는 손가락인가): 짝마다 힘}, 멈춘 부품이 너트 높이에서 둥근 정도(축에서 가장 먼 점과 가까운 점의 차)"""
    out, round_ = {}, 0.0
    for z in (-17.0, -10.0, -6.0, 9.0):
        for h in (0.0, 10.0):
            B = {}
            for nm, m, grp in (("너트", nut_local(e).translate((0.0, 0.0, h)), "W"), ("위 관", pipe_local(e), "fix"), ("아래 관", base_local(e).translate((0.0, 0.0, -ZF)), "fix")):
                b = m.bounding_box()
                g = K.D.man_slice(m, z + h).buffer(0) if b[2] < z + h < b[5] else Polygon()
                if not g.is_empty:
                    B[nm] = (grp, unary_union([Polygon(q.exterior) for q in getattr(g, "geoms", [g])]), 0.0)
                    if grp == "fix":
                        d = [math.hypot(*c) for c in big(B[nm][1]).simplify(0.01).exterior.coords]
                        round_ = max(round_, max(d) - min(d))
            for w, kw in enumerate(({}, dict(fing=10.0, squeeze=7.5))):
                out[z + h, w] = {i: v["F"] for i, v in pinch_ref(B, lambda gr, i: (i * DEG if gr == "W" else 0.0, (0.0, 0.0)), 360, lambda a, b: np.full(360, R_HAND * DEG), cyclic=True, first=False, open_max=180.0, cover=False, **kw).items()}
    return out, round_


JOB_PIN = tuple(f"pinch_part({ks}, {e})" for ks in ((0, 1, 2, 3), (4, 5, 6, 7, 8)) for e in (0.0, 0.3, -0.3))


def pushed_out(e=0.0):
    """끼임 셈에서 밀려난다고 뺀 자리의 손가락이 정말 갈 곳이 있는가(실제 입체). 관 옆에 댄 손가락(지름 16·10, 길이 60, 관에 닿은 채 눕힘)을 너트의 코 밑에 붙여 너트가 끝까지 내려온 자리까지 따라 내리고, 너트 꼭대기 위에 붙여 다 풀린 자리까지 따라 올림. 기운 너트도 봄.
    돌려줌 (밑으로 밀린 손가락과 받침판·뒤판 사이의 가장 좁은 틈, 위로 밀린 손가락이 위 관·아래 관에 박힌 부피, 너트와 관 사이에 함께 눌린 부피의 최대)"""
    b, p, (th, h0), top = lower_at(e), pipe_local(e), lean(e), play(e)[0]
    floor = mf.Manifold.cube((230.0, 230.0, 6.0), True).translate((0.0, 0.0, -ZF - 3.0))
    low, up, both = 99.0, 0.0, 0.0
    for t, h in ((0.0, top), (th, h0), (0.0, play(e)[1])):
        nut = leaned(screw_at(h, e), t, h)
        near = {-1: nut.trim_by_plane((0.0, 0.0, -1.0), 8.0 - h), 1: nut.trim_by_plane((0.0, 0.0, 1.0), h + 2.0)}      # 손가락이 닿는 끝 쪽만(셈을 빠르게)
        for d in (FING_D, 10.0):
            rod = mf.Manifold.cylinder(60.0, d / 2, d / 2, 48, True).rotate((90.0, 0.0, 0.0))
            for a in range(0, 360, 15):
                for sg, r in ((-1, R_T + e), (1, RA + e)):
                    at = lambda z: rod.translate((r + d / 2 + 0.02, 0.0, z)).rotate((0.0, 0.0, float(a)))      # noqa: B023, E731
                    lo, hi = (h - 60.0, h - 8.0) if sg < 0 else (h + 60.0, h + 8.0)      # 떨어진 자리, 겹친 자리
                    for _ in range(12):
                        m = (lo + hi) / 2
                        lo, hi = (m, hi) if hit(at(m), near[sg]) < 1e-3 else (lo, m)
                    f = at(lo)
                    both = max(both, hit(f, nut))
                    if sg < 0:
                        low = min(low, float(f.min_gap(b.trim_by_plane((0.0, 0.0, -1.0), ZF - Z_BOSS - 0.01), 40.0)), float(f.min_gap(floor, 40.0)))
                    else:
                        up = max(up, hit(f, p), hit(f, b))
    return low, up, both


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
@lru_cache(None)
def masses():
    """부품마다 무게 g. 벽 4겹과 위아래 껍데기에 속 15퍼센트(0.4 mm 마다 잘라 셈, n244 와 같음)"""
    out = {}
    for nm, f in (("위 관", pipe_local), ("너트", nut_local), ("받침판", base_local)):
        m = f()
        b = m.bounding_box()
        S, M = [K.D.man_slice(m, float(z)).buffer(0) for z in np.arange(b[2] + 0.2, b[5], 0.4)], 0.0
        for i, g in enumerate(S):
            core = g.buffer(-WALL) if 3 <= i < len(S) - 3 else Polygon()
            core = core.intersection(S[i - 3]).intersection(S[i + 3]) if not core.is_empty else core
            M += (g.area - (1 - FILL) * core.area) * 0.4
        out[nm] = M * RHO
    return out


R_M = (R_O + R_NI) / 2                                 # 나사 옆면이 맞닿는 가운데 반지름
LEAD = PITCH / (2 * math.pi * R_M)                     # 나사의 비탈
K_AX, K_RAD = math.sqrt(1 + FLANK ** 2) / FLANK, math.sqrt(1 + FLANK ** 2)      # 비스듬한 나사 옆면이 위아래 힘, 옆 힘을 받을 때 눌리는 힘이 커지는 배수
R_CONE = (RL + RF) / 2                                 # 너트 턱과 플랜지가 맞닿는 비탈의 가운데 반지름
LOCK_NEED = 0.77 * 1.1
SLANT = {"곧게": (0.0, 0.0), "옆으로 15도": (15.0, 0.0), "위아래로 15도": (0.0, 15.0)}
FING_L, FING_NEED = 15.0, 13.2                         # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
SPOT = {"가운데": ARM_TOP - FING_L / 2, "위 끝": ARM_TOP, "아래 끝": N_BOT + ARM_C}


def cocked(zn, sn):
    """손잡이 한쪽만 1 로 밀 때 (너트를 돌리는 팔, 나사 마찰이 버티는 팔). 옆 힘, 기울이는 힘(지름 양쪽 나사를 위아래로 누름), 비스듬한 힘을 모두 더함(엄한 쪽)"""
    a, b = (math.radians(q) for q in SLANT[sn])
    c, s, d = math.cos(b), math.sin(b), abs(SPOT[zn] - N_MID)
    return RK * c * math.cos(a), R_M * (K_RAD * c + K_AX * (c * d / R_M + s * (1 + RK / R_M)))


def locks():
    return {f"{zn} {sn}": cocked(zn, sn)[0] / cocked(zn, sn)[1] for zn in SPOT for sn in SLANT}


def hand_force(mu, sn, where):
    """1 뉴턴 짐을 걸고 너트를 천천히 돌리는 손 힘. 짐: 위 관을 위로 당김(턱과 나사를 누름) / 반대쪽 손잡이 끝을 거꾸로 붙잡음"""
    a, f = cocked("가운데", sn)
    W = (masses()["너트"] + masses()["위 관"]) * G_ACC
    P = W + (1.0 if where == "위 관" else 0.0)
    T = P * (R_M * (LEAD + mu * K_AX) / (1 - mu * K_AX * LEAD) + mu * math.sqrt(2) * R_CONE) + (RK if where == "손잡이" else 0.0)
    return T / (a - mu * f)


def clamp(F, mu):
    """손잡이를 F 로 돌려 죌 때 턱이 플랜지를 누르는 힘"""
    return F * RK / (R_M * (LEAD + mu * K_AX) / (1 - mu * K_AX * LEAD) + mu * math.sqrt(2) * R_CONE)


def undo(mu):
    """죈 힘에 견준 푸는 힘의 비"""
    c = mu * math.sqrt(2) * R_CONE
    return (R_M * (mu * K_AX - LEAD) / (1 + mu * K_AX * LEAD) + c) / (R_M * (LEAD + mu * K_AX) / (1 - mu * K_AX * LEAD) + c)


# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
def tube(r, b):
    """반지름 r, 속 구멍 b 인 관의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return math.pi * (r ** 4 - b ** 4) / (4 * r)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


def slab(w, t, tw=WALL, ts=SKIN):
    wi, ti = max(w - 2 * tw, 0.0), max(t - 2 * ts, 0.0)
    return (w * t ** 3 - wi * ti ** 3) / (6 * t)


def zmod_axis(g, a):
    """윤곽 g 를 x 축 둘레로(a 도 돌린 뒤) 굽힐 때의 단면 계수(n244 와 같음)"""
    g, iy, ar, sy = affinity.rotate(g, a, origin=(0, 0)), 0.0, 0.0, 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for r in (p.exterior, *p.interiors):
            c = shapely.get_coordinates(r)
            x0, y0, x1, y1 = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
            k = x0 * y1 - x1 * y0
            ar, sy, iy = ar + k.sum() / 2, sy + ((y0 + y1) * k).sum() / 6, iy + ((y0 * y0 + y0 * y1 + y1 * y1) * k).sum() / 12
    cy = sy / ar
    return float((iy - ar * cy * cy) / max(g.bounds[3] - cy, cy - g.bounds[1]))


def shell_cut(m, x):
    """입체를 x 자리에서 자른 단면에서 벽 4겹(옆 1.6)과 위아래 1.2 mm 만 남긴 것(가로 = 높이의 반대, 세로 = y)"""
    q = K.D.man_slice(m.rotate((0.0, -90.0, 0.0)), float(x)).buffer(0)
    n = q.buffer(-SKIN)
    return q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))


def flat_shell(m, z):
    """가로 단면에서 벽 4겹만"""
    g = K.D.man_slice(m, float(z)).buffer(0)
    return g.difference(g.buffer(-WALL))


def ring_t2(m, z0, z1, a, n=16):
    """z0 ~ z1 높이의 고리 벽을 a 도 쪽에서 잰 두께로 셈한 굽힘 단면 계수(두께 제곱의 합 / 6)"""
    out = 0.0
    for i in range(n):
        g = K.D.man_slice(m, z0 + (z1 - z0) * (i + 0.5) / n).buffer(0).intersection(LineString([(0, 0), pol(60.0, a)]))
        t = max([q.length for q in getattr(g, "geoms", [g])] or [0.0])
        out += t * t * (z1 - z0) / n / 6
    return out


@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 위로·옆으로·비스듬히(26 방향) 위 관 끝(조였을 때와 꽂이가 다 빠질 만큼 들렸을 때), 너트의 손잡이 끝과 6각·꼭대기, 아래 관 끝에 걸릴 때 받침 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array(pegs_xy())
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    ring_ = lambda r, z: [(*pol(r, 15.0 * k), z) for k in range(24)]           # noqa: E731
    off = play()[1]
    pts = {"위 관 끝(조임)": ring_(RA, ZF + LA), "위 관 끝(꽂이가 빠지기 직전)": ring_(RA, ZF + LA + LS), "손잡이 끝": ring_(R_HAND, ZF + ARM_TOP + off), "너트 꼭대기": ring_(R_SLP, ZF + N_TOP + off), "아래 관 끝": ring_(R_O, ZF)}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


def stress_rows():
    """(이름, 응력, 한계). 한 손 50 뉴턴"""
    kt, nut, pipe, base = 1.5, nut_local(), pipe_local(), base_local()
    P = max(clamp(HOLD, u) for u in MU)
    arm = max((HOLD * (R_HAND - x) / zmod_axis(shell_cut(nut, x), 90.0), x) for x in np.arange(33.0, R_HAND - 3.0, 1.0))
    arms = max(HOLD * (R_HAND - x) / zmod_axis(shell_cut(nut, x), 0.0) for x in np.arange(33.0, R_HAND - 3.0, 1.0))
    # 살창: 살 하나의 폭 BAR_W(둘레 쪽), 두께 wt(반지름 쪽). 창이 뾰족해지는 데까지를 휘는 길이로 봄
    wt, L = R_CAGE - RCH, SL_Z[1] - SL_Z[0] + slot_w(31.0)
    kt_, kr_ = wt * BAR_W ** 3, BAR_W * wt ** 3
    wz_t, wz_r, area = wt * BAR_W ** 2 / 6, BAR_W * wt ** 2 / 6, N_SLOT * BAR_W * wt
    tw = max(clamp(HOLD, u) * u * math.sqrt(2) * R_CONE for u in MU) / RCH / N_SLOT      # 턱의 마찰이 살 하나를 둘레로 미는 힘
    rib = lambda q, w, n: kt * (q * L / 2 / w + n)                             # noqa: E731
    bend = HOLD * (N_TOP - SL_Z[0]) / (N_SLOT / 2 * RCH * BAR_W * wt)          # 너트 꼭대기를 옆으로 밀 때 살이 세로로 받는 응력
    # 관
    cut_lo = min(zmod_axis(flat_shell(pipe, -10.0), a) for a in (0.0, 90.0))
    lever = HOLD * (LA + LS / 2) / (LS / 2)                                    # 꽂이가 반쯤 빠졌을 때 관 끝을 옆으로 밀면 넓은 구멍의 두 끝이 받는 힘(끝 쪽)
    foot = min(zmod_axis(flat_shell(base ^ _cyl(R_T + 3.5, 0.0, ZF), Z_B + 3.6), a) for a in (0.0, 90.0))
    neck = min(zmod_axis(flat_shell(base, z), a) for z in (Z_W + 1.0, 30.0, ZF - 10.0) for a in (0.0, 90.0))
    ring_ = ring_t2(base, ZF - 16.0, ZF - 1.0, 45.0)
    pile = 2 * HOLD * R_HAND / (2 * R_M) + HOLD                                # 손잡이 끝을 위아래로 밀 때 나사가 한쪽에서 받는 힘(크게 잡음)
    root = (R_O - R_I) / FLANK * 2 + CREST
    arc = math.pi / 3 * R_I
    turns = max((min(N_TH, 0.0) - max(N_LOW, C_THR)) / PITCH, 0.5)
    bar = 2 * math.sqrt(BORE ** 2 - (BAR_G / 2 + BAR_T / 2) ** 2)
    pegr = max(math.hypot(*q) for q in pegs_xy())
    return [
        ("손잡이를 위나 아래로", arm[0], LIM_P), ("손잡이를 옆으로", arms, LIM_P),
        ("너트를 50 뉴턴으로 죌 때 살창의 살", rib(tw, wz_t, P / area), LIM_X),
        ("너트 꼭대기를 옆으로 밀 때 살창의 살", max(rib(HOLD * kt_ / (N_SLOT / 2 * (kt_ + kr_)), wz_t, bend), rib(HOLD * kr_ / (N_SLOT / 2 * (kt_ + kr_)), wz_r, bend)), LIM_X),
        ("너트의 턱(죌 때)", P / (2 * math.pi * RL) * (RCH - RL) / slab(1.0, N_CAP + R_SLP - RIM - RF, 0.0), LIM_P),
        ("너트의 치마 끝을 옆으로 누름", 0.239 * HOLD * R_NOSE / ring_t2(nut, N_BOT + 0.1, N_BOT + 8.0, 45.0), LIM_P),
        ("나사산(죌 때 밀림을 당김으로 고침)", math.sqrt(3) * P / (2 * math.pi * R_I * root * turns), LIM_X),
        ("나사산(손잡이를 위아래로 밀어 한쪽만 걸림)", math.sqrt(3) * pile / (arc * root), LIM_X),
        ("나사산의 뿌리 굽힘(한쪽만 걸림)", kt * pile * (R_O - R_I) / 2 / (arc * root ** 2 / 6), LIM_X),
        ("위 관을 옆으로(플랜지 위)", kt * HOLD * (LA - RIM - RF + RA) / tube(RA, BORE), LIM_X),
        ("꽂이의 홈 자리(들린 위 관을 옆으로)", kt * HOLD * (LA + LS / 2) / cut_lo, LIM_X),
        ("플랜지(죌 때 비탈이 받는 힘이 테를 밀어 올림)", kt * P / (2 * math.pi * RA) * (RF - RA) / (RIM + RF - RA) ** 2 * 6, LIM_X),
        ("아래 관의 끝 고리(들린 위 관이 벌림)", 0.239 * lever * (R_I + RW) / 2 / ring_, LIM_P),
        ("위 관을 옆에서 쥐어 누름", 0.239 * HOLD * (RA + BORE) / 2 / (FING_D * (RA - BORE) ** 2 / 6), LIM_P),
        ("아래 관의 몸통(들린 위 관 끝을 옆으로)", kt * HOLD * (LA + LS + ZF - Z_W) / neck, LIM_X),
        ("아래 관의 뿌리(들린 위 관 끝을 옆으로)", kt * HOLD * (LA + LS + ZF - Z_B) / foot, LIM_X),
        ("위 관 끝의 살을 아래로 누름", HOLD * bar / 4 / (BAR_T * BAR_H ** 2 / 6), LIM_P),
        ("위 관 끝의 살을 옆으로 밂", HOLD * bar / 8 / (BAR_H * BAR_T ** 2 / 6), LIM_P),
        ("안 돌게 하는 줄(위 관을 비틀 때, 줄 하나가 5 mm 만 걸림)", kt * HOLD * RA / RIB_R * (RW - RIB_R) / (5.0 * RIB_W ** 2 / 6), LIM_P),
        ("받침판(뿌리 바깥의 꼬치가 당김)", len(H_B) / 2 * max(anchor_pull().values()) * (pegr - R_T) / slab(2 * R_T, Z_B), LIM_P),
    ]


# ═════════════════ 입체로 보는 검사 ═════════════════
def _over():
    """모든 부품·꼬치·뒤판 쌍의 겹침: (최대, 어디, 자세 수). 너트를 30도마다 돌려 올리고(위 관은 놓인 채, 함께 들린 채), 풀린 뒤 둘을 곧게 들어 올림"""
    st, worst, who = statics(), 0.0, ""
    off = play()[1]
    hs = np.append(np.arange(0.0, off, PITCH / 12), off)
    ps = [(float(h), 0.0) for h in hs] + [(float(h), float(h)) for h in hs[1::2]] + [(off + t, a) for t, a in ((3.0, 0.0), (12.0, 0.0), (20.0, 5.0), (30.0, 20.0), (62.0, 60.0))]
    for a, b in itertools.combinations(st, 2):
        v = hit(st[a], st[b])
        if v > worst:
            worst, who = v, f"{a}~{b}"
    for h, a in ps:
        m = {"위 관": pipe_local().translate((*O, ZF + TOUCH + a)), "너트": nut_at(min(h, off) + 2 * TOUCH).translate((0.0, 0.0, max(h - off, 0.0)))}
        for x, y in [*itertools.product(m, st), ("위 관", "너트")]:
            v = hit(m[x], st[y] if y in st else m[y])
            if v > worst:
                worst, who = v, f"{x}~{y}(너트 {h:.1f}, 위 관 {a:.1f} mm)"
    return worst, who, len(ps)


ROB = ((0.0, 0.0, 0.0), (0.3, 0.3, 0.3), (-0.3, -0.3, -0.3), (0.2, -0.2, 0.2), (-0.2, 0.2, -0.2), (0.3, 0.3, -0.3), (-0.3, 0.3, 0.3))


def rob(i):
    """받침판·너트·위 관이 저마다 e 만큼 통통할 때, 실제 입체로: dict(조인 자리, 0.1 더 내릴 때 턱이 플랜지에 박힘, 조인 너트를 곧게 들 때 나사가 막음, 돌리지 않고 들리기 시작하는 바퀴 수, 돌려 푸는 동안의 겹침, 풀린 뒤 두 부품을 곧게 들 때의 겹침, 위 관이 도는 각의 한도, 위 관 옆 0.1 비켜난 때의 겹침)"""
    eb, en, ep = ROB[i]
    b = upper_end(eb)
    p = pipe_local(ep).translate((0.0, 0.0, TOUCH))
    scr = lambda h: screw_at(h, en)                                           # noqa: E731
    lo, hi = -3.0, 3.0
    for _ in range(14):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if hit(scr(m), p) > 1e-4 else (lo, m)
    top = hi
    off = next(h for h in np.arange(top + 0.5, 20.0, 0.1) if lifts(scr(h), b))
    way = max(max(hit(scr(h), b), hit(scr(h), p)) for h in np.arange(top + 0.01, off + 0.01, PITCH / 24))
    lift = max(max(hit(scr(off).translate((0.0, 0.0, t)), b), hit(p.translate((0.0, 0.0, t)), b)) for t in np.arange(0.0, 45.0, 0.5))
    key = next((a for a in np.arange(0.25, 20.0, 0.25) if min(hit(p.rotate((0.0, 0.0, s * a)), b) for s in (1, -1)) > 0.3), 99.0)
    return dict(top=float(top), bite=hit(scr(top - 0.1), p), hold=max(hit(scr(top).translate((0.0, 0.0, t)), b) for t in np.arange(0.2, PITCH, 0.4)), turns=float((off - top) / PITCH), way=way, lift=lift, key=float(key), seat=hit(p.translate((0.0, 0.0, -0.1 - TOUCH)), b), gap=float(p.min_gap(b, 5.0)))


def rob_part(ks):
    return [rob(i) for i in ks]


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


def keep_report():
    """조였을 때 위로 당기면 (처음 닿는 거리, 0.4 더 갔을 때 막힌 부피)"""
    b, n, p = lower_at(), screw_at(TOUCH), pipe_local().translate((0.0, 0.0, TOUCH))
    return {"위 관을 너트의 턱이": _first(p, [n]), "너트를 아래 관의 나사가": _first(n, [b])}


def tilt_gaps():
    """물린 너트가 틈만큼(lean) 여덟 방향으로 기울었을 때 가장 낮은 점과 받침판에서 가장 높은 꼬치 혹 꼭대기 사이(참 거리는 이보다 작을 수 없음). 관과 늘 닿아 있는 나사·턱은 뺌"""
    return min(leaned(screw_at(lean(e)[1], e).rotate((0.0, 0.0, float(a))), *lean(e)).bounding_box()[2] + ZF - Z_BOSS for e in (0.0, 0.3, -0.3) for a in range(0, 360, 45))


def room():
    """스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    return {"꽂이와 넓은 구멍": RW - RS, "위 관과 너트의 구멍": RL - RA, "플랜지와 너트의 나사": R_NI - RF, "나사 옆면(면에 곧게)": THR, "아래 관의 나사와 너트의 빈 곳": RCH - R_O, "너트의 치마와 아래 관": R_SK - R_T, "줄과 홈": KEY_CLR, "줄 끝과 홈 바닥": RIB_R - GR_R}


def seen():
    """몸 쪽에서 볼 때(높이 0도, 20도) 조인 플랜지와 아래 관이 맞닿는 줄 둘레 6 mm 원이 너트에 안 가리는 몫(너트가 한 바퀴 도는 동안의 평균, 최소)"""
    out = {}
    for el in (0.0, 20.0):
        v = []
        for a in np.arange(0.0, 360.0 / N_SLOT, 360.0 / N_SLOT / 12):
            n = nut_local().rotate((0.0, 0.0, float(a))).trim_by_plane((0.0, -1.0, 0.0), 0.0)
            v.append(1 - K.D.man_plan(_cyl(6.0, 0.05, 200.0, n=48) ^ n.translate((0.0, RF, 0.0)).rotate((-(90.0 - el), 0.0, 0.0))).area / (36 * math.pi))
        out[el] = (float(np.mean(v)), min(v))
    return out


def finger_gap():
    """손잡이 끝을 쥔 손가락(지름 16, 끝 15 mm)과 다른 부품 사이의 가장 가까운 거리와 그 부품(조였을 때부터 풀릴 때까지)"""
    best, off = (99.0, ""), play()[1]
    fz = unary_union([circ(FING_D / 2, pol(KN + FING_D / 2, a, (RK, 0.0)), 16) for a in range(-90, 91, 15)]).difference(circ(KN + 0.05, (RK, 0.0)))
    f = K.prism(big(fz).simplify(0.01), ARM_TOP - FING_L, ARM_TOP)
    oth = {k: q.simplify(0.005) for k, q in {**statics(), "위 관": movers(TIGHT)["위 관"]}.items()}
    for h in np.linspace(0.0, off, 9):
        for w in range(0, 360, 30):
            q = f.rotate((0.0, 0.0, float(w))).translate((*O, ZF + float(h)))
            for k, m in oth.items():
                if not _bb_hit(q, m, best[0]):
                    continue                                  # 이미 잰 것보다 멂
                best = min(best, (float(q.min_gap(m, 25.0)), k))
    return best


def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값(너트는 곧게 내린 뒤 나사를 따라 돌림)"""
    st, out, off = statics(), [], play()[1]
    most = lambda m, oth: max(hit(m, o) for o in oth)                         # noqa: E731
    slide = lambda m, oth, L_: max(most(m.translate((0.0, 0.0, float(t))), oth) for t in np.arange(0.0, L_ + 0.01, 1.0))      # noqa: E731
    cur = [st["뒤판"]]
    for nm, L_ in [("아래 관", 30.0)] + [(f"받침 꼬치 {h}", 20.0) for h in H_B]:
        out.append((nm, slide(st[nm], cur, L_)))
        cur.append(st[nm])
    p = movers(TIGHT)["위 관"]
    out.append(("위 관", slide(p, cur, 30.0)))
    cur.append(p)
    out.append(("너트를 위에서 내림", slide(nut_at(off), cur, 70.0)))
    out.append(("너트를 돌려 죔", max(most(nut_at(2 * TOUCH + h), cur) for h in np.arange(0.0, off, PITCH / 24))))
    return out


def extent():
    r = max(math.hypot(*q) for q in K.D.man_plan(nut_local()).exterior.coords)
    b = base_local().bounding_box()
    return O[0] - max(r, -b[0]), O[0] + max(r, b[3]), O[1] - max(r, -b[1]), O[1] + max(r, b[4])


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_local()))
pipe_make = lru_cache(None)(lambda: _flat(pipe_local().rotate((180.0, 0.0, 0.0))))
nut_make = lru_cache(None)(lambda: _flat(nut_local()))

PARTS = [
    dict(file="248-base.stl", label="받침판(아래 관이 한 몸)", count=1, make=base_make, pose="평평한 밑면을 바닥에 놓고 관이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="248-pipe.stl", label="위 관(플랜지가 한 몸)", count=1, make=pipe_make, pose="거꾸로 세워 뽑아요. 살 두 줄이 있는 끝을 바닥에 놓아요(서포트 없이)"),
    dict(file="248-nut.stl", label="너트(손잡이 둘이 한 몸)", count=1, make=nut_make, pose="나사가 있는 넓은 쪽을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B))]
RINGS = {2: 0, 4: 0}
BUY = []


@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], (99.0, 0.0), 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, (K.min_wall(sl) or 99.0, z))
            z += 0.5
        out[p["file"]] = w
    return out


def rib_wall():
    """살창의 살을 만든 입체에서 잰 가장 얇은 폭(살을 그 높이 벽의 가운데 반지름에서 둘레로 자름)"""
    w = []
    for z in np.arange(SL_Z[0] + 0.25, SL_Z[1], 0.5):
        mid = (min(RCH, RIM + RF - z) + min(R_CAGE, R_SLP + N_CAP - z)) / 2
        g = circ(mid, n=512).exterior.intersection(K.D.man_slice(nut_local(), float(z)).buffer(0))
        w += [q.length for q in getattr(shapely.line_merge(g), "geoms", [g])]
    return min(w), len(w) // len(np.arange(SL_Z[0] + 0.25, SL_Z[1], 0.5))


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = ", ".join(f"{s_['len']} mm {s_['count']}개" for s_ in SKEWERS)

GUIDE = dict(
    principle="유니언 이음은 두 관을 떼었다 붙였다 할 수 있게 잇는 방법이에요. 위 관의 아래쪽에는 플랜지가 있어요. 플랜지는 관 둘레로 튀어나온 둥근 테예요. 아래 관의 끝 바깥에는 나사가 있어요. "
              "너트를 돌리면 너트가 나사를 타고 내려와요. 너트 안쪽의 턱이 플랜지를 아래로 눌러요. 그러면 위 관이 아래 관 끝에 꽉 눌려 붙어요. "
              "관은 하나도 돌지 않고 너트만 돌아요. 그래서 긴 관이나 벽에 붙은 관도 돌리지 않고 이을 수 있어요. 너트를 풀면 위 관을 곧게 들어 뗄 수 있어요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"뒤판을 바닥판에서 위로 빼요. 구멍판 앞면이 위를 보게 평평한 책상에 눕혀요. 이번에는 바닥판을 쓰지 않아요. 받침판을 아래 관이 위로 서게 뒤판 위에 놓아요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 꼬치 끝이 책상에 닿을 때까지 눌러요. 입체 그림에는 뒤판이 서 있지만 실제로는 눕혀 놓고 해요.",
        "위 관을 플랜지가 아래로 가게 들어요. 플랜지 밑으로 나온 부분을 꽂이라고 해요. 꽂이에 파인 홈 두 줄을 아래 관 속의 튀어나온 줄 두 개에 맞춰요. 플랜지가 아래 관 끝에 앉을 때까지 곧게 내려요. 위 관을 손으로 돌려 보세요. 줄이 막아서 조금만 흔들리고 돌지 않아요.",
        "너트를 나사가 있는 넓은 쪽이 아래로 가게 들어요. 위 관의 꼭대기에서 끼워 내려요. 너트가 나사에 닿으면 손잡이 끝을 잡고 위에서 볼 때 시계 방향으로 돌려요. 한 바퀴 돌 때마다 "
        f"{PITCH:g} mm씩 내려가요. 비스듬히 걸려 뻑뻑하면 반대로 조금 돌렸다가 다시 돌려요.",
        "더 안 돌아갈 때까지 돌려요. 살창 틈으로 플랜지를 보세요. 살창은 너트 옆에 난 길쭉한 창들이에요. 플랜지가 아래 관 끝에 꼭 붙어 있어요. 위 관을 잡고 위로 당기고 옆으로 흔들어 보세요. 이제 빠지지 않아요. 너트를 돌리는 동안에는 너트의 위나 아래에 손가락을 대지 않아요.",
        "너트를 시계 반대 방향으로 두 바퀴쯤 돌려요. 나사가 다 풀리면 너트가 위로 쑥 들려요. 너트를 들어 올린 채 위 관을 곧게 들어 올려요. 관은 하나도 돌리지 않았는데 떨어져요. 위 관이 비스듬해져 뻑뻑하면 곧게 세워 다시 들어요.",
    ],
    ask=["너트를 돌리는 동안 위 관도 따라 도나요? 위 관이 돌지 않으면 어떤 점이 좋을까요?",
         "너트를 한 바퀴 돌리면 몇 mm 내려가나요? 나사산(나사에서 튀어나온 줄)의 간격을 자로 재어 견주어 보세요."],
    simplify=[
        "너트가 나사를 타고 내려와 턱으로 플랜지를 누르는 움직임은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 위에서 볼 때 시계 방향으로 돌리면 죄어지는 것도 같아요.",
        f"나사가 한 바퀴에 오르내리는 높이는 {PITCH0:g} mm에서 {PITCH:g} mm로 키웠어요. 가는 나사는 플라스틱으로 깨끗하게 뽑기 어렵기 때문이에요.",
        f"모델은 너트를 {TURNS0}바퀴 풀어 {TURNS0 * PITCH0:g} mm 올리고, 그때도 나사가 물려 있어요. 여기서는 두 바퀴쯤 풀면 나사가 다 풀려서 두 관을 정말로 뗄 수 있어요.",
        f"위 관의 굵기는 {2 * RA0:.1f} mm에서 {2 * RA:g} mm로, 플랜지의 지름은 {2 * RF0:.1f} mm에서 {2 * RF:.1f} mm로 했어요. 관 구멍의 지름 {2 * BORE:.1f} mm는 그대로예요.",
        f"아래 관은 높이를 {LC0:.0f} mm에서 {ZF:.0f} mm로, 위 관은 플랜지 위쪽을 {LA0:.0f} mm에서 {LA:.0f} mm로 줄였어요. 옆으로 밀 때 받침 꼬치가 뽑히지 않게 하려는 것이에요.",
        f"꽂이의 길이는 {LS0:.1f} mm에서 {LS:g} mm로 늘렸어요. 위 관이 덜 기울고, 한쪽을 잡고 들기 시작해도 잘 안 걸려요.",
        "꽂이의 홈과 아래 관 속의 줄은 모델에 없어요. 너트를 돌릴 때 위 관이 따라 돌지 않게 붙잡으려고 넣었어요.",
        "모델은 플랜지 윗면이 평평해요. 여기서는 플랜지 윗면과 너트의 턱을 비스듬하게 했어요. 받치는 기둥 없이 뽑으려는 것이에요. 죄면 위 관이 저절로 가운데에 와요.",
        "책의 그림은 너트를 반으로 잘라 속을 보여 줘요. 여기서는 자르지 않고 너트 옆에 살창을 냈어요. 틈으로 플랜지가 붙고 떨어지는 것이 보여요.",
        f"너트에는 손잡이 두 개를 달았어요. 책에서는 렌치(너트를 돌리는 공구)로 돌려요. 너트 몸의 마주 보는 면 사이는 {2 * HEX0:.0f} mm에서 {2 * HEX:.0f} mm로 키웠어요.",
        "위 관의 윗구멍에 살 두 줄을 넣었어요. 손가락이 관 속으로 들어가지 않게 하려는 것이에요.",
        "관을 세워 놓으려고 뒤판을 책상에 눕혀 써요. 물이 새지 않게 막는 고무는 없어요. 진짜 물을 흘리지는 않아요.",
    ],
    note="너트를 돌릴 때는 손잡이 끝만 잡아요. 너트 바로 위나 아래의 관 옆에는 손가락을 대지 않아요. 너트가 나사를 타고 세게 움직이면서 손가락을 관을 따라 밀어내요. 가는 손가락은 덜 매끄럽게 밀려나서 아플 수 있어요. "
         "세 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "너트와 관에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "나사에 실밥처럼 남은 플라스틱은 칼 대신 사포로 문질러 없애요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
JOBS = JOB_PIN + tuple(f"pushed_out({e})" for e in (0.0, 0.3, -0.3)) + ("rob_part((0, 1, 2, 3))", "rob_part((4, 5, 6))", "(_over(), tilt_gaps(), assembly_path())", "finger_gap()", "(anchor_pull(), stress_rows(), keep_report(), seen(), masses())")


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:      # 한 번에 둘씩(환경 변수로만 늘림)
        procs = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env), JOBS))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: pickle.loads(q.stdout) for j, q in zip(JOBS, procs)}


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t.replace("-", "빼기 ")))      # noqa: E731
    (ap, sr, keep, sn, m), R = J[JOBS[-1]], J["rob_part((0, 1, 2, 3))"] + J["rob_part((4, 5, 6))"]
    x0, x1, y0, y1 = extent()
    add("자리: 꼬치가 뒤판 구멍에, 한 바퀴 도는 너트와 받침판이 모두 뒤판 안(뒤판만 눕혀 씀)", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BOARD_Y[0],
        f"받침 꼬치 {'·'.join(H_B)}. 관의 축은 가로 {O[0]:g}, 세로 {O[1]:g} mm(구멍 {K.name_of(*O)} 자리). 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BOARD_Y[0]:g}~{K.BOARD_Y[1]:g})")
    r = R[0]
    add("원본과 같은 움직임: 너트를 죄면 턱이 플랜지에, 플랜지가 아래 관 끝에 닿고, 풀면 관을 안 돌리고 곧게 떨어짐(실제 입체로 확인)", abs(r["top"]) < 0.05 and r["bite"] > 0.3 and r["seat"] > 0.3 and r["hold"] > 0.3 and r["way"] <= TOL_V and r["lift"] <= TOL_V,
        f"죈 자리는 설계 높이에서 {r['top']:.2f} mm. 거기서 0.1 mm 더 내리면 턱이 플랜지에 {r['bite']:.1f}, 위 관을 0.1 mm 내리면 아래 관에 {r['seat']:.1f} 세제곱 mm 겹침(붙어 있다는 뜻). 죈 너트를 안 돌리고 들면 나사에 {r['hold']:.0f} 세제곱 mm 걸림. 한 바퀴에 {PITCH:g} mm(원본 {PITCH0:g}), {r['turns']:.2f}바퀴 풀면 돌리지 않고도 들림(원본은 {TURNS0}바퀴 풀어도 물려 있음). 푸는 동안 겹침 {r['way']:.4f}, 곧게 들어 떼는 동안 {r['lift']:.4f} 세제곱 mm")
    add("뽑기 오차: 받침판·너트·위 관이 저마다 0.3 크거나 작아도(0.2 씩 엇갈린 것까지) 죄어지고 풀림", all(q["bite"] > 0.3 and q["seat"] > 0.3 and q["hold"] > 0.3 and q["way"] <= TOL_V and q["lift"] <= TOL_V and 1.2 < q["turns"] < 2.5 and q["key"] < 10.0 for q in R),
        "; ".join(f"받침판 {a:+.1f}·너트 {b:+.1f}·위 관 {c:+.1f}: 죈 자리 {q['top']:+.2f} mm, {q['turns']:.2f}바퀴에 풀림, 겹침 {max(q['way'], q['lift']):.4f}" for (a, b, c), q in zip(ROB, R)).replace("+", "더하기 ") + ". 세 부품이 한 축에 겹쳐 끼워져 축 사이 치수는 없음")
    add("너트를 돌려도 위 관은 안 돎: 꽂이의 홈과 아래 관의 줄이 막음", all(q["key"] < 10.0 for q in R), "막히는 각(실제 입체) " + ", ".join(f"{q['key']:.2f}" for q in R) + "도. 차례는 위와 같음")
    rm = room()
    add("스치는 짝의 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    (vo, wo, nn), tg, path = J["(_over(), tilt_gaps(), assembly_path())"]
    add("실제 입체끼리 겹침 0(너트를 돌려 풀고 둘을 들어 뗄 때까지)", vo <= TOL_V, f"{nn}자세 모든 부품·꼬치·뒤판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 너트는 나사를 따라 돌린 자리로 봄. 서로 닿아 있는 짝은 {TOUCH:g} mm 떼어 놓고 봄")
    add("너트가 나사 틈만큼 기울어도 받침판과 뒤판에 안 닿음", tg > 0.2, f"여덟 방향, 0.3 크거나 작을 때까지 가장 가까울 때 {tg:.1f} mm(가장 많이 기울 때 {max(lean(e)[0] for e in (0.0, 0.3, -0.3)):.1f}도)")
    add("죈 뒤에는 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 위로 옮겨 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in keep.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{q:.1f} 세제곱 mm" for k, (p, q) in keep.items()) + ". 다 풀면 손으로 빼는 것이 이 기구의 일이라 막지 않음")
    add("너트가 저절로 안 풀림: 나사의 비탈보다 마찰이 큼(마찰 0.2 에서도)", 0.2 * K_AX > LEAD, f"비탈 {LEAD:.3f}, 마찰 0.2 를 비스듬한 옆면에서 본 값 {0.2 * K_AX:.3f}. 턱의 마찰은 안 셈")
    lk = locks()
    add(f"너트가 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(한쪽 손잡이의 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 옆 힘, 기울이는 힘, 비스듬한 힘이 나사를 누르는 것을 모두 더함")
    hf = {(u, w): max(hand_force(u, s, w) for s in SLANT) for u in MU for w in ("위 관", "손잡이")}
    add("너트를 돌리는 손 힘: 1 뉴턴 짐을 걸고 마찰 0.5 일 때 6.67 뉴턴 아래(비스듬히 밀어도), 마찰 0.77 에서도 9.09 뉴턴 아래", max(v for (u, _), v in hf.items() if u == 0.5) <= HAND / 1.5 and max(hf.values()) <= HAND / 1.1,
        "짐을 위 관에 위로 걸 때·반대쪽 손잡이 끝에 걸 때 " + ", ".join(f"마찰 {u} {hf[u, '위 관']:.2f}·{hf[u, '손잡이']:.2f}" for u in MU) + " 뉴턴. 너트와 위 관의 무게까지")
    c10, un = [clamp(HAND, u) for u in MU], max(undo(u) for u in MU)
    add("손으로 죄고 풀 수 있음: 손 10 뉴턴으로 죄면 위 관 무게의 10배 넘게 눌러 붙이고, 푸는 힘은 죈 힘보다 작음", min(c10) > 10 * m["위 관"] * G_ACC and un < 1.0, "10 뉴턴으로 죌 때 턱이 플랜지를 누르는 힘 " + ", ".join(f"마찰 {u} {v:.0f}" for u, v in zip(MU, c10)) + f" 뉴턴(위 관 {m['위 관']:.0f} g, 너트 {m['너트']:.0f} g, 받침판 {m['받침판']:.0f} g). 푸는 힘은 죈 힘의 {un:.2f}배까지")
    mu_t = LS / (2 * RA)
    add(f"위 관을 한쪽 모서리만 잡고 들기 시작해도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", mu_t >= LOCK_NEED, f"기울어 끼이기 시작하는 마찰 {mu_t:.2f}(꽂이가 {LS:g} mm 들어가 있을 때). 참고: 많이 들려 꽂이가 {2 * 0.77 * RA:.0f} mm(마찰 0.77), {2 * 0.5 * RA:.0f} mm(마찰 0.5) 보다 적게 남으면 한쪽만 당길 때 뻑뻑할 수 있어 학생 글에 곧게 들라고 적음")
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        f"손잡이 끝을 옆으로·위아래로, 너트를 50 뉴턴으로 죌 때(턱이 {clamp(HOLD, 0.2):.0f} 뉴턴으로 누름), 위 관 끝을 옆으로 밀거나 비틀거나 쥐어 누를 때. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    add(f"받침 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fd, fw = J["finger_gap()"]
    top_h = ZF + ARM_TOP + play()[1]
    add(f"손잡이: 축에서 18 mm 이상, 끝 높이 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RK >= 18 and top_h <= 60.0 and fd >= FING_NEED, f"축에서 {RK:g}, 다 풀렸을 때 윗면 높이 {top_h:.1f}, 끝의 굵기 {2 * KN:g} mm(너트와 한 몸). 죈 때부터 풀릴 때까지 가장 가까운 것 {fw} {fd:.1f} mm")
    pj = [[q for ks in ((0, 1, 2, 3), (4, 5, 6, 7, 8)) for q in J[f"pinch_part({ks}, {e})"]] for e in (0.0, 0.3, -0.3)]
    top = lambda q, i: max(((v, k, nm) for nm, o, _, _ in q for k, v in o[i].items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    gn = [(sum(g[i][0] for q in pj for *_, g in q), max(g[i][1] for q in pj for *_, g in q)) for i in (0, 1)]
    wd = [[v for q in pj for _, _, w, _ in q for v in w[i].values()] for i in (0, 1)]
    an = [[min(v[2] for _, _, w, _ in q for v in w[i].values()) for q in pj] for i in (0, 1)]
    add(f"손가락 끼임(공통 셈, 점마다, 앞면 높이가 막아 준다고 안 봄): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(len(q) == N_PATH for q in pj) and all(v[0] < PINCH_LIM for q in pj for _, o, _, _ in q for w in o for v in w.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(q, 0)) for n, q in zip(nms, pj)) + ". 가는 손가락: " + "; ".join(n + say(top(q, 1)) for n, q in zip(nms, pj)) + ". 축을 지나는 세 세로 단면에서 너트를 돌려 오르내릴 때(나사 틈만큼 기운 채, 옆으로 끝까지 밀린 채까지), 풀린 너트와 위 관을 손으로 오르내릴 때를 봄. "
        "예외로 뺀 자리 두 가지를 그대로 적음. (1) 밀려나는 자리: 너트가 관 옆의 손가락을 관을 따라 밀고 가는 자리로, 들어갈 때부터 끝까지 두 면이 90도 넘게 벌어짐. " + " / ".join(f"{n} {sum(v[0] for v in w)}곳, 빼지 않았다면 {max(v[1] for v in w):.0f} 뉴턴까지, 가장 작은 각 " + ", ".join(f"{x:.1f}" for x in a) + "도(설계 치수, 0.3 클 때, 0.3 작을 때)" for n, w, a in zip(("지름 16", "가는 손가락"), wd, an)) + ". 가는 손가락의 가장 작은 각은 세 부품이 모두 0.3 작고 너트가 옆으로 끝까지 밀렸을 때 너트 아래 끝에서 나옴"
        + ". (2) 눌린 손가락 굵기의 공을 실제 입체의 바깥에서 굴려 넣어도 못 가는 자리: " + " / ".join(f"{n} {a}곳, {b:.0f} 뉴턴까지" for n, (a, b) in zip(("지름 16", "가는 손가락"), gn)))
    po = [J[f"pushed_out({e})"] for e in (0.0, 0.3, -0.3)]
    add("밀려나는 손가락에게 갈 곳이 있음: 너트가 끝까지 내려와도 밑의 손가락(지름 16·10)이 받침판에 안 눌리고, 올라갈 때도 다른 것에 안 눌림", min(q[0] for q in po) > 0.0 and max(q[1] for q in po) <= TOL_V and max(q[2] for q in po) <= TOL_V, "관에 닿은 손가락을 너트에 붙여 24방향에서 실제 입체로 재면 받침판까지 " + ", ".join(f"{q[0]:.1f}" for q in po) + f" mm 남음(설계 치수, 0.3 클 때, 0.3 작을 때. 너트가 기운 때까지. 손가락은 안 눌린 지름 그대로이니 끝에 막혀 눌리는 힘은 0). 위로 밀린 손가락이 관에 박힌 부피 {max(q[1] for q in po):.4f}")
    ps = [pinch_side(e) for e in (0.0, 0.3, -0.3)]
    sf = max([v for q, _ in ps for o in q.values() for v in o.values()] or [0.0])
    add("너트가 도는 동안 옆으로 닫히는 틈의 끼임도 한도 아래(가로 단면 여덟 높이, 한 바퀴, 예외 없음)", sf < PINCH_LIM, f"가장 센 힘 {sf:.1f} 뉴턴. 마주 보는 관의 겉이 둥글어(가장 큰 들쭉날쭉 {max(q[1] for q in ps):.1f} mm) 도는 동안 틈이 거의 안 변함")
    add("요점이 보임: 플랜지와 아래 관이 맞닿는 줄이 살창 틈으로 50퍼센트 이상(너트가 도는 동안의 평균)", min(v[0] for v in sn.values()) >= 0.5, ", ".join(f"몸 쪽에서 {k:.0f}도 내려다볼 때 {100 * a:.0f}퍼센트(가장 가릴 때 {100 * b:.0f})" for k, (a, b) in sn.items()))
    w = max(v for _, v in path)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(path)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm. 너트는 위에서 곧게 내린 뒤 나사를 따라 돌려 끼움")
    wl, (rw, rn) = walls(), rib_wall()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 살창의 살도 2 mm 이상", min(v[0] for v in wl.values()) >= K.MIN_WALL and rw >= K.MIN_WALL and rn == N_SLOT, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']][0]:.2f}" for p in PARTS) + f", 살창의 살 {rn}개 {rw:.2f}")
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒷면과 나란히(눕혀 놓게)", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T and SK_BACK + SK_AN <= Z_BOSS + 1e-6 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    msgs, ok = [], True
    for p in PARTS:
        q = p["make"]()
        b, tm = q.bounding_box(), K.to_mesh(q)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt_ = _watertight(q)
        ok = ok and wt_ and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(q.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt_ else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    T = GUIDE["steps"]
    cut = sorted((int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = {int(x) for t_ in T[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)}
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r_[0] + r_[2] for r_ in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"아래 관": ("#fde3c4", "#b45309"), "위 관": ("#93c5fd", "#1e40af"), "너트": ("#fbbf24", "#92400e")}


def top_proj(m):
    """위에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def side_proj(m):
    """앞쪽(몸 쪽)에서 본 윤곽"""
    return K.D.man_plan(m.rotate((-90.0, 0.0, 0.0))).buffer(0.02).buffer(-0.02).simplify(0.03)


def top_edges(m, z):
    """위에서 볼 때 보이는 안쪽 선: z 높이에서 자른 윤곽"""
    return K.D.man_slice(m, float(z)).buffer(0).simplify(0.03)


def cut_view(f, s, op=1.0):
    """축을 지나 자른 단면(가로 = 축에서 옆으로, 세로 = 책상 위 뒤판 앞면에서 높이)"""
    h, a = s
    q = K.D.man_slice(base_local().rotate((90.0, 0.0, 0.0)), 0.0137).buffer(0)
    f.path(affinity.scale(q, 1.0, -1.0, origin=(0, 0)), *COL["아래 관"], 1.0, op)
    f.path(affinity.translate(section("위 관", 0.0), 0.0, ZF + a), *COL["위 관"], 1.0, op)
    g = K.D.man_slice(screw_at(h).rotate((90.0, 0.0, 0.0)), 0.0137).buffer(0)
    f.path(affinity.translate(affinity.scale(g, 1.0, -1.0, origin=(0, 0)), 0.0, ZF), *COL["너트"], 1.0, op)


def turn_graph(f, x0, y0, w, h, rise, free):
    """너트를 푼 바퀴 수(가로)와 너트가 올라간 높이 mm(세로). 나사가 다 풀린 뒤에는 돌려도 안 올라감"""
    X, Y = lambda t: x0 + t * w / 3.0, lambda m: y0 + h - m * h / 10.0        # noqa: E731
    for t in range(4):
        f.raw(f'<line x1="{X(t):.1f}" y1="{y0:.1f}" x2="{X(t):.1f}" y2="{y0 + h:.1f}" stroke="#cbd5e1"/>')
        f.text(X(t), y0 + h + 14, str(t), "s", "middle", px=True)
    for m in range(0, 11, 2):
        f.raw(f'<line x1="{x0:.1f}" y1="{Y(m):.1f}" x2="{x0 + w:.1f}" y2="{Y(m):.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 4, Y(m) + 3, str(m), "s", "end", px=True)
    cx, cy = X(free / rise), Y(free)
    f.raw(f'<line x1="{X(0):.1f}" y1="{Y(0):.1f}" x2="{cx:.1f}" y2="{cy:.1f}" stroke="#b91c1c" stroke-width="2.4"/>')
    f.raw(f'<line x1="{cx:.1f}" y1="{cy:.1f}" x2="{X(3):.1f}" y2="{cy:.1f}" stroke="#1e40af" stroke-width="2.4" stroke-dasharray="6,4"/>')
    f.raw(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="4" fill="#1e40af"/>')
    f.text(x0 + w / 2, y0 + h + 32, "너트를 푼 바퀴 수", "s", "middle", px=True)
    f.text(x0 - 16, y0 - 10, "너트가 올라간 높이(mm)", "s", "start", px=True)
    f.text(cx - 8, cy - 10, "여기서 나사가 다 풀려요", "s", "middle", px=True)


def _top(f, d, op=0.95):
    """위에서 내려다본 조립 모습"""
    f.path(top_proj(d["아래 관"]), *COL["아래 관"], 0.9, op)
    for h in H_B:
        f.path(top_proj(d[f"받침 꼬치 {h}"]), *SKC, 0.9)
    f.path(top_proj(d["너트"]), *COL["너트"], 0.9, op)
    for r in (R_CAGE, R_SLP):
        f.path(circ(r, O).difference(circ(r - 0.25, O)), COL["너트"][1], "none", 0, 0.7)
    f.path(top_edges(d["위 관"], ZF + LA - 1.0), *COL["위 관"], 0.9)


def draw_assembly():
    f = K.Fig(1400, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 책상에 눕힌 뒤판을 위에서 내려다본 모습(왼쪽)과 가운데를 자른 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 너트를 끝까지 죈 모습이에요. 왼쪽 그림의 아래쪽이 몸 쪽이에요", "s", "start", px=True)
    f.at(446, 610, 3.0)
    f.board()
    d = all_solids(TIGHT)
    _top(f, d)
    f.label(O[0] + RK, O[1] + 2.0, 122, 118, "손잡이", "start")
    f.label(O[0] - RK, O[1] + 2.0, -122, 118, "손잡이", "end")
    f.label(O[0] + 9.0, O[1] + 10.5, 122, 160, "위 관", "start")
    f.label(O[0] - 24.0, O[1] + 14.0, -122, 150, "너트", "end")
    f.label(O[0] - 45.0, O[1] - 30.0, -122, 36, "받침판", "end")
    f.arc_arrow(O[0], O[1], 45, 60, 20)
    f.text(20, 668, "몸 쪽에서 본 모습(살창 틈으로 플랜지가 보여요)", "t", "start", px=True)
    f.at(446, 970, 2.6)
    f.path(box(K.BOARD_X[0], -K.BOARD_T, K.BOARD_X[1], 0), "#e8d3b0", "#9a7b4f", 1.0)
    for k in ("아래 관", "위 관", "너트"):
        g = side_proj(d[k])
        if k == "위 관":                                  # 꽂이는 아래 관 속이라 안 보임
            g = side_proj(d[k].trim_by_plane((0.0, 0.0, 1.0), ZF))
        if k == "너트":                                   # 살창은 앞쪽 절반만 그려야 틈으로 속이 보임
            g = side_proj(d[k].trim_by_plane((0.0, -1.0, 0.0), -O[1]))
        f.path(g, *COL[k], 0.9)
    for i, (s, cap, tx) in enumerate(((TIGHT, "죄었을 때", "턱이 플랜지를 아래 관 끝에 눌러요"), (LOOSE, "한 바퀴 풀었을 때", "턱이 플랜지에서 떨어져요"), (APART, "다 풀고 들어 올렸을 때", "관을 돌리지 않고 떼어요"))):
        x, y = (1000, 1270, 1140)[i], (330, 330, 760)[i]
        f.at(x, y, (1.45, 1.45, 1.9)[i])
        f.path(box(-58, -K.BOARD_T, 58, 0), "#e8d3b0", "#9a7b4f", 0.8)
        cut_view(f, s)
        f.text(x, y + 28, cap, "t", "middle", px=True)
        f.text(x, y + 45, tx, "s", "middle", px=True)
        if i == 0:
            f.label(19.5, ZF + 1.2, -58, 84, "플랜지", "end")
            f.label(21.0, ZF + 6.0, 40, 100, "너트의 턱", "middle")
    f.at(1140, 760, 1.9)
    f.label(16.6, ZF + APART[1] - 20.5, 44, ZF + 9.0, "꽂이", "start")
    f.label(R_O - 0.5, ZF - 5.0, 52, 34, "아래 관의 나사", "start")
    turn_graph(f, 1000, 846, 280, 100, PITCH, play()[1])
    f.text(1000, 996, "● 너트를 돌리면 나사를 타고 오르내려요. 두 관은 돌지 않아요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.9

    def show(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(top_proj(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)).simplify(0.03), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 230, 260, "받침판(아래 관이 한 몸)", [f"아래 관의 높이 {ZF:g}, 넓은 구멍 지름 {2 * RW:g}", f"나사의 바깥 지름 {2 * R_O:g}, 한 바퀴에 {PITCH:g}"])
    show(pipe_make(), 560, 260, "위 관", [f"플랜지 지름 {2 * RF:g}, 꽂이 지름 {2 * RS:g}", f"전체 길이 {LA + LS:g}, 거꾸로 세워 뽑아요"])
    show(nut_make(), 980, 260, "너트", [f"높이 {N_TOP - N_BOT:g}, 살창의 틈 {N_SLOT}개", "나사가 있는 쪽이 바닥으로 가요"])
    g.text(20, 530, "가운데를 자른 모습(왼쪽부터 받침판, 위 관, 너트)", "t", "start", px=True)
    for x, nm, dy in ((230, "아래 관", ZF), (560, "위 관", LS), (980, "너트", -N_BOT)):
        g.at(x, 690, 1.8)
        q = section(nm, 0.0)
        if nm == "아래 관":
            q = K.D.man_slice(base_local().rotate((90.0, 0.0, 0.0)), 0.0137).buffer(0)
            q, dy = affinity.scale(q, 1.0, -1.0, origin=(0, 0)), 0.0
        g.path(affinity.translate(q, 0.0, dy), *COL[nm], 1.0)
    K.notes(g, 722, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, d, hs = GUIDE["steps"], all_solids(TIGHT), list(H_B)
    base = [top_proj(d["아래 관"]), circ(R_O, O).difference(circ(RW, O))]
    pipe = [top_proj(d["위 관"]), top_edges(d["위 관"], ZF + LA - 1.0)]
    nut = [top_proj(d["너트"]), circ(R_CAGE, O).difference(circ(RL, O))]
    side = lambda a, b: dict(stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_BOSS, a)], stack_title=b)      # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=hs, **side("new", "받침 꼬치 옆모습(왼쪽이 책상, 오른쪽이 위)")),
        dict(cap=T[2], new=pipe, old=base, sk_old=hs),
        dict(cap=T[3], new=nut, old=base + pipe[1:], sk_old=hs, spin=[(O[0], O[1], 45, 65, 25)]),
        dict(cap=T[4], old=base + nut + pipe[1:], sk_old=hs, spin=[(O[0], O[1], 45, 65, 25)]),
        dict(cap=T[5], old=base + nut + pipe[1:], sk_old=hs, spin=[(O[0], O[1], 45, 25, 65)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름).",
                              "모두 책상에 눕힌 뒤판을 위에서 내려다본 모습이에요. 그림 아래쪽이 몸 쪽이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, up, st = GUIDE["steps"], movers(TIGHT), movers(APART), statics()      # up: 마지막 단계에서 다 풀고 들어 올린 자리
    pr = lambda f_, m: dict(kind="print", file=f"248-{f_}.stl", solid=m)      # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["아래 관"]), *(dict(kind="skewer", len=SK_AN, at=h, solid=st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("pipe", mv["위 관"])]),
        dict(text=T[3], add=[pr("nut", mv["너트"])]),
        dict(text=T[4], add=[]),
        dict(text=T[5] + " 옅은 그림은 들어 올리기 전의 자리예요.", add=[pr("pipe", up["위 관"]), pr("nut", up["너트"])]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
