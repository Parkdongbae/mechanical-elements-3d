"""252 비스듬한 홈으로 롤러 이동: 비스듬한 홈 두 줄이 난 판을 올리면, 가로 홈과 비스듬한 홈에 함께 끼인 두 롤러가 똑같이 벌어짐(원본 models/m252.ts, kit/k252.ts)"""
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
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 252
NAME = "비스듬한 홈으로 롤러 이동"
MODEL = "m252"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k252.ts K252 와 state252, 1 단위 = 50 mm) ═════════════════
SC = 60.0                                             # 여기서는 1 단위 = 60 mm(모델의 1.2배)
X0R, TAN = 0.3375 * SC, 0.4                           # 판이 가장 낮을 때 롤러의 가로 자리, 홈의 기울기(판이 1 오르면 롤러가 0.4 옆으로)
STROKE = 0.40 * SC                                    # 판이 오르내리는 거리
ROLL0 = TAN * STROKE                                  # 롤러 하나가 옮겨 가는 거리
RIM = 0.28 * SC                                       # 롤러 원판 반지름
CB, SB = 1 / math.hypot(1, TAN), TAN / math.hypot(1, TAN)      # 비스듬한 홈 벽에 곧은 쪽(오른쪽 홈)

# ═════════════════ 자리(앞에서 본 가로 x, 세로 y) ═════════════════
YC = 126.0                                            # 가로 홈의 가운데
GC = 0.62                                             # 롤러와 홈의 옆 틈(한쪽)
RC0 = K.SKEWER_REF / 2                                # 뒤 홈에 끼는 꼬치(기준 지름의 반지름)
RN, RD, RS = 5.95, 14.5, 3.0                          # 롤러: 앞 막대 홈 속의 축, 판의 비스듬한 홈 속의 통(축에 끼움), 뒤 홈 속의 가는 끝
RB, FITG = 2.75, 0.15                                 # 축의 속 구멍(벽 4겹이 속까지 차게), 축과 통의 틈
LAG = (GC + SB * GC) / CB                             # 틈 때문에 롤러가 홈의 가운데보다 뒤처지는 거리
DEAD = LAG / TAN                                      # 그만큼 판을 더 움직여야 하는 거리(한쪽)
D0, D1 = -DEAD, STROKE + DEAD                         # 판의 높이(가운데 자리에서)
XF, XR = 67.0, 65.0                                   # 판 옆 날개의 반폭, 레일 턱 사이의 반폭
GAP, DZ = 0.65, 0.0                                   # 레일의 옆 틈, 비탈의 앞뒤 틈을 더한 양
YB, YT, YBM = 13.0, 146.7, 29.0                       # 판의 아래 끝(두 다리)과 위 끝, 가운데의 아래 끝(높이 0 일 때)
SLOT_Y = (58.5, 129.15)                               # 비스듬한 홈의 두 끝 가운데(높이 0 일 때)
YK = 44.6                                             # 손잡이
YLEDGE = YB + D0                                      # 아래 멈춤 턱의 윗면
H1 = 20.8                                             # 앞 막대의 반높이
YSTOP = YC - H1 - D1                                  # 판의 앞 턱이 앞 막대의 아랫면에 닿아 멈춤(높이 0 일 때)
RIB = 17.7                                            # 앞 막대의 위아래 살이 시작하는 높이(가운데에서)
FOOT, FX = 24.5, (71.0, 91.0)                         # 앞 막대 네 귀퉁이의 발: 반높이, 가로 자리
SHIFT = 22.6                                          # 앞 막대를 끼울 때 오른쪽으로 비켜 놓는 거리
XS = 64.0                                             # 앞 막대 홈의 두 끝 가운데
XB, Y0B, Y1B = 91.0, 8.0, 172.0                      # 받침판
WIN = (33.5, 106.0)                                   # 받침판 아래쪽을 비운 곳의 반폭과 위 끝: 손잡이를 쥔 손가락 끝이 뒤의 받침판에 안 가깝게
KN, H_BORE, GRIP = 5.0, 1.8, 15.0
RIBW = 6.0                                            # 비스듬한 홈 둘레 살의 폭

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE = 7.0
ZR = (13.5, 15.5, 18.1)                               # 레일의 비탈이 시작하고 끝나는 곳, 앞면
ZP0, ZP1, ZFL, ZBOSS, ZSTOP = 7.35, 17.4, 9.8, 14.5, 23.0      # 판의 뒷면, 앞면(살), 살 사이 얇은 바닥의 앞면, 손잡이 둘레의 앞면, 멈춤 턱의 앞면
ZT0, ZT1 = 7.6, 17.6                                  # 롤러의 통
Z_X = (ZT0 + ZT1) / 2                                 # 통을 축에 붙드는 꼬치의 앞뒤 자리(가운데라 통을 뒤집어 끼워도 같음)
ZG, ZGL = 2.0, 6.3                                    # 뒤 가로 홈의 바닥, 입술의 뒤
ZC0, ZCL, ZC1, ZRIB = 18.1, 18.9, 22.1, 44.5          # 앞 막대: 뒷면, 입술의 앞, 앞면, 위아래 살의 앞면
SLOT_C = RN + GC                                      # 앞 막대 홈의 반폭(뒤 입술)
CHAM = SLOT_C + 0.4                                   # 입술 앞쪽의 반폭: 축은 입술에만 닿음
SLOT_B = RS + GC                                      # 뒤 가로 홈의 반폭
ZW0, ZW1 = 22.65, 28.55                               # 롤러 원판의 뒷면, 앞면(롤러의 맨 앞)
Y_X = RN                                              # 그 꼬치가 축의 가운데를 비켜 옆구리의 홈을 지나는 높이(축이 덜 깎임)
Z_ST = 3.1                                            # 롤러 축의 뒤 끝
HTOP = ZBOSS + GRIP
SK_AN, SK_BAR, SK_CR, SK_BACK = 20, 30, 20, -8.0
SKR, SKR0 = K.SKEWER_D / 2, K.SKEWER_REF / 2
H_B = ("C2", "C4", "C6", "C8", "C10", "C14", "S2", "S4", "S6", "S8", "S10", "S14")
H_BAR = ("C12", "S12")
H_MID, SK_MID = ("G2", "O2", "K14"), 15                     # 판 뒤에 숨는 짧은 받침 꼬치

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
RHO, G_ACC = 1.24e-3, 9.81e-3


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


def _x(a, b):
    return a[0] * b[1] - a[1] * b[0]


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게). 어느 쪽을 바닥에 놓아도 안 새는 첫 값(n220 과 같음)"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if _watertight(_flat(q)):
            break
    return q


def along(g, v0, v1):
    """(x, z) 단면 g 를 세로로 v0 에서 v1 까지 늘인 입체"""
    return K.prism(g, 0.0, v1 - v0).rotate((90.0, 0.0, 0.0)).translate((0.0, v1, 0.0))


def both(g):
    """좌우로 하나씩"""
    return unary_union([g, affinity.scale(g, -1.0, 1.0, origin=(0, 0))])


def along_x(g, x0, x1):
    """(y, z) 단면 g 를 가로로 x0 에서 x1 까지 늘인 입체"""
    return K.prism(g, 0.0, x1 - x0).transform([[0.0, 0.0, 1.0, x0], [1.0, 0.0, 0.0, 0.0], [0.0, 1.0, 0.0, 0.0]])


def upd(g):
    """가로 홈 가운데의 위와 아래에 하나씩(y 는 가운데에서 잰 것)"""
    return [affinity.translate(affinity.scale(g, q, 1.0, origin=(0, 0)), YC, 0.0) for q in (1.0, -1.0)]


def cross_hole(z):
    """가로로 뚫는 꼬치 구멍(롤러의 가운데가 원점, 뒤쪽에 45도 지붕: 앞쪽을 바닥에 놓고 뽑음)"""
    r = K.FIT_D / 2
    t = r / math.sqrt(2.0)
    return along_x(affinity.translate(circ(r, n=32).union(Polygon([(-t, -t), (0.0, -2 * t), (t, -t)])), Y_X, z), -30.0, 30.0)


# ═════════════════ 평면 윤곽 ═════════════════
def slot_x(y):
    """오른쪽 비스듬한 홈의 가운데 줄(판이 가장 낮은 자리일 때)"""
    return X0R + TAN * (YC - y)


@lru_cache(None)
def oblique():
    """판의 비스듬한 홈 둘"""
    a, b = ((slot_x(y), y) for y in SLOT_Y)
    return both(K.stadium(a, b, 2 * (RD + GC)))


@lru_cache(None)
def plate_plan():
    """움직이는 판(높이 0)"""
    return box(-XF, YB, XF, YT).difference(oblique()).difference(box(-44.0, YB - 1.0, 44.0, YBM))


@lru_cache(None)
def boss_plan():
    """손잡이 둘레: 손가락이 들어가게 살보다 낮음"""
    return box(-22.0, YBM, 22.0, 60.0).union(box(-8.0, 59.0, 8.0, YSTOP))


@lru_cache(None)
def rib_plan():
    """판의 두꺼운 살: 비스듬한 홈의 둘레, 레일에 끼는 두 옆, 홈의 아래, 다리"""
    ribs = unary_union([oblique().buffer(RIBW), both(box(XF - 5.0, YB, XF, YT)), both(box(18.0, YBM, XF, YBM + 10.0)), both(box(44.0, YB, 48.0, 45.0)), both(box(44.0, YB, XF, YB + 3.2))])
    g = ribs.intersection(plate_plan()).difference(boss_plan())
    g = g.buffer(1.2).buffer(-1.2).intersection(plate_plan())      # 노즐도 손가락도 못 들어갈 좁은 골은 메움
    g = unary_union([Polygon(p.exterior, [q for q in p.interiors if Polygon(q).area > 60.0]) for p in getattr(g, "geoms", [g])])
    return g.buffer(-1.1).buffer(1.1).difference(boss_plan())                                         # 2.2 보다 얇은 살은 없앰


def stop_plan():
    """앞 막대의 아랫면에 닿는 멈춤 턱"""
    return box(-8.0, YSTOP - 8.0, 8.0, YSTOP)


@lru_cache(None)
def bar_slot():
    """앞 막대의 가로 홈 C"""
    return K.stadium((-XS, YC), (XS, YC), 2 * SLOT_C)


@lru_cache(None)
def base_plan():
    return box(-XB, Y0B, XB, Y1B).difference(box(-WIN[0], 0.0, WIN[0], WIN[1]))


# ═════════════════ 입체 ═════════════════
RAIL = Polygon([(XF + GAP, Z_BASE - 0.01), (XF + GAP, ZR[0]), (XR + GAP, ZR[1]), (XR + GAP, ZR[2]), (XB, ZR[2]), (XB, Z_BASE - 0.01)])
FOOTS = Polygon([(H1 - 3.0, ZC0), (FOOT, ZC0), (FOOT, ZC0 + 3.0), (H1, ZC0 + 3.0 + FOOT - H1), (H1 - 3.0, ZC0 + 3.0 + FOOT - H1)])
ZHK = ZC0 + 8.4                                       # 갈고리의 앞면
HOOKS = Polygon([(FOOT + GC, ZC0 - 0.01), (FOOT + GC, ZC0 + 3.0), (H1 + GC, ZC0 + 3.0 + FOOT - H1), (H1 + GC, ZHK), (30.0, ZHK), (30.0, ZC0 - 0.01)])


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 뒤 가로 홈, 두 레일, 아래 멈춤 턱, 앞 막대를 붙드는 갈고리 넷"""
    m = K.prism(orient(base_plan()), 0.0, Z_BASE) + along(both(RAIL), Y0B, Y1B) + K.prism(both(box(50.0, Y0B, XF + 1.0, YLEDGE)), Z_BASE - 0.01, ZP1)
    for g in upd(HOOKS):
        for a, b in ((FX[0] - 2.0, XB), (-XB, 2.0 - FX[0])):
            m = m + along_x(g, a, b)
    w = SLOT_B + 1.1
    m = m - along_x(affinity.translate(Polygon([(-w, ZG), (-w, ZGL - 1.1), (-SLOT_B, ZGL), (-SLOT_B, 9.0), (SLOT_B, 9.0), (SLOT_B, ZGL), (w, ZGL - 1.1), (w, ZG)]), YC, 0.0), -38.0, 38.0)
    for h in (*H_B, *H_MID, *H_BAR):
        m = m - _cyl(K.FIT_D / 2, -1.0, 45.0, *K.hole(h), 32)
    for h in ("C14", "S14"):                                                  # 갈고리의 아래 입술과 구멍 사이에 종잇장 같은 살이 안 남게 아래로 틔움(꼬치 지름과 상관없이)
        x, y = K.hole(h)
        m = m - mf.Manifold.cube((K.FIT_D, 10.0, 30.0)).translate((x - K.FIT_D / 2, y - 10.0, ZR[2] + 0.01))
    return tidy(m)


@lru_cache(None)
def bar_asm():
    """앞 막대(조립 좌표)"""
    m = K.prism(box(-XB, YC - H1, XB, YC + H1), ZC0, ZC1)
    for g in (box(-XB, YC + RIB, XB, YC + H1), box(-XB, YC - H1, XB, YC - RIB)):
        m = m + K.prism(g, ZC1 - 0.01, ZRIB)
    for g in upd(FOOTS):
        m = m + along_x(g, *FX) + along_x(g, -FX[1], -FX[0])
    s = lambda w: K.stadium((-XS, YC), (XS, YC), 2 * w)                       # noqa: E731
    q = ZCL + CHAM - SLOT_C
    m = m - K.prism(s(SLOT_C), 0.0, 45.0) - mf.Manifold.batch_hull([K.prism(s(SLOT_C), ZCL, ZCL + 0.001), K.prism(s(CHAM), q, q + 0.001)]) - K.prism(s(CHAM), q, 45.0)
    for h in H_BAR:
        m = m - _cyl(K.FIT_D / 2, -1.0, 45.0, *K.hole(h), 32)
    return tidy(m)


@lru_cache(None)
def plate_asm():
    """움직이는 판(높이 0)"""
    sec = Polygon([(-XF, ZP0), (-XF, ZR[0] - DZ), (-XR, ZR[1] - DZ), (-XR, 60.0), (XR, 60.0), (XR, ZR[1] - DZ), (XF, ZR[0] - DZ), (XF, ZP0)])
    m = K.prism(plate_plan(), ZP0, ZFL) + K.prism(rib_plan(), ZP0 + 0.5, ZP1) + K.prism(boss_plan().buffer(0.02), ZP0 + 0.5, ZBOSS) + K.prism(stop_plan(), ZP0 + 0.5, ZSTOP) + _cyl(KN, ZBOSS - 0.01, HTOP, 0.0, YK)
    return tidy((m ^ along(sec, 0.0, 200.0)) - _cyl(H_BORE, ZP0 + 2.0, 90.0, 0.0, YK, 32))


@lru_cache(None)
def roller_local():
    """롤러(가운데가 원점): 원판, 앞 막대 홈 속의 축, 뒤 홈 속의 가는 끝이 한 몸"""
    c, k = 0.8, 0.4
    m = _cone(RIM - k, RIM, ZW0, ZW0 + k) + _cyl(RIM, ZW0 + k - 0.001, ZW1 - c) + _cone(RIM, RIM - c, ZW1 - c - 0.001, ZW1)
    m = m + _cyl(RN, ZT0 + 0.6, ZW0 + 0.01) + _cone(RN - 0.6, RN, ZT0, ZT0 + 0.601) + _cyl(RS, Z_ST + 0.4, ZT0 + 0.01) + _cone(RS - 0.4, RS, Z_ST, Z_ST + 0.401)
    q = ZT1 + 0.4
    return tidy(m - _cyl(RB, q, 90.0, n=48) - _cone(0.0, RB, q - RB, q + 0.001, n=48) - cross_hole(Z_X))


@lru_cache(None)
def drum_local():
    """롤러의 통(가운데가 원점): 비스듬한 홈 속에 들어감"""
    return tidy(_cyl(RD, ZT0, ZT1) - _cyl(RN + FITG, 0.0, 90.0) - cross_hole(Z_X))


def at_play(d, u):
    """판의 높이 d 와 틈 속의 자리 u 에서 (판의 높이, 오른쪽 롤러의 가로 자리, 세로 자리). u 빼기 1: 판이 올라가며 밀 때(롤러가 위로 밀려 붙고 안쪽으로 뒤처짐), 1: 내려가며 밀 때"""
    return d, X0R + TAN * d + LAG * u, YC - GC * u


def loop_path(g, a, b, step):
    """판을 끝에서 끝까지 올렸다 내릴 때 (판, 롤러 가로, 롤러 세로). 되돌아설 때 판은 먼저 틈만큼 혼자 움직이고, 다음에 롤러가 가로 홈 속에서 위아래로 틈만큼 함께 움직인 뒤, 옆으로 밀림. g: 심과 홈의 틈"""
    lag = (g + SB * g) / CB
    free = 2 * g / SB
    xa, xb = X0R + TAN * a + lag, X0R + TAN * b - lag                         # 되돌아서는 곳에서 롤러가 서 있는 자리
    pts = [(a + free + 2 * g, xa, YC + g), (b, xb, YC + g), (b - free, xb, YC + g), (b - free - 2 * g, xb, YC - g), (a, xa, YC - g), (a + free, xa, YC - g)]
    out, idx = [], []
    for p, q in zip(pts, pts[1:] + pts[:1]):
        idx.append(len(out))
        n = max(int(math.ceil(abs(q[0] - p[0]) / step)), 1) if abs(q[0] - p[0]) > 1e-9 else 0
        out += [tuple(p[j] + (q[j] - p[j]) * i / n for j in range(3)) for i in range(n)]
    return out, idx


def movers(s, ox=0.0):
    """자세 (판의 높이, 오른쪽 롤러의 가로와 세로 자리) → 입체(조립 좌표)"""
    d, x, y = s
    out = {"판": plate_asm().translate((ox, d, 0.0))}
    for nm, q in (("오른쪽", 1.0), ("왼쪽", -1.0)):
        at = (q * x + ox, y, 0.0)
        out[f"{nm} 롤러"] = roller_local().translate(at)
        out[f"{nm} 통"] = drum_local().translate(at)
        out[f"{nm} 통 꼬치"] = along_x(affinity.translate(circ(SKR, n=32), Y_X, Z_X), -SK_CR / 2, SK_CR / 2).translate(at)
    return out


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (*H_B, *H_MID, *H_BAR):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "앞 막대": bar_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    st.update({f"받침 꼬치 {h}": _cyl(SKR, SK_BACK, SK_BACK + SK_AN, *K.hole(h), 32) for h in H_B})
    st.update({f"가운데 꼬치 {h}": _cyl(SKR, SK_BACK, SK_BACK + SK_MID, *K.hole(h), 32) for h in H_MID})
    st.update({f"막대 꼬치 {h}": _cyl(SKR, SK_BACK, SK_BACK + SK_BAR, *K.hole(h), 32) for h in H_BAR})
    return st


def all_solids(s):
    return {**statics(), **movers(s)}


@lru_cache(None)
def cycle():
    """한 주기 [(판의 높이, 롤러 가로, 롤러 세로)]와 고비의 번호: 올림, 위에서 되돌아섬(롤러는 가만히), 내림, 아래에서 되돌아섬"""
    out, i = loop_path(GC - 0.002, D0, D1, 0.45)                              # 0.002: 닿은 면끼리 셈의 끝자리에서 안 겹치게
    return tuple(out), {"벌어지기 시작": i[0], "중간": i[1] // 2, "가장 벌어짐": i[1], "오므라들기 시작": i[3], "가장 오므라듦": i[4]}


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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D, memo=None, room=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  fing: 들어가는 손가락 지름
    room: 한도를 넘는 자리마다 부르는 함수(짝, 힘, 자세들, 손가락 가운데들) → 실제 입체에서 눌린 손가락이 거기 들어앉을 수 있는가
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
        dw, r2 = (np.roll(w, -1) - w + math.pi) % (2 * math.pi) - math.pi, np.roll(r, -1, axis=0)
        wide = np.abs(dw) * far_[b] + np.linalg.norm(r2 - r, axis=1)
        if max(np.ptp(A[gb]), np.ptp(C[gb], axis=0).max(), np.ptp(C[ga], axis=0).max()) == 0:      # 나 는 가만히 있고 가 는 제자리에서 돌기만 함: 가 에서 보면 나 가 가 의 축 둘레로 도니, 축에서 가장 먼 점까지로 더 바짝 잡은 한도
            wide = np.minimum(wide, np.abs(dw) * (max(np.hypot(*(shapely.get_coordinates(G[b][0]) - C[ga][0]).T)) + 0.01))
        return wide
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
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히). 두 몸의 자세와 점이 모두 같으면(세 번째 몸만 다른 길) 앞서 잰 것을 그대로 씀"""
        who = memo.get("same")
        if who is not None:
            key = (a, b, half, J.tobytes(), *(q[bodies[o][0]].tobytes() for o in (a, b) for q in (A, C)))
            if key not in who:
                who[key] = slack_(a, b, J, near, cum)
            return who[key]
        return slack_(a, b, J, near, cum)

    def slack_(a, b, J, near, cum):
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
            if len(jj):                                       # 자세마다 부르던 것을 한 번에(값은 같음)
                ks, js = np.repeat(np.arange(k, e), len(jj)), np.tile(jj, e - k)
                f[ks, js] = dist(at(a, ks, J[js], np.full(len(js), half)), G[b][ks]) - half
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
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), fing / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                got[got] = dist(p16[got], G[o][back[got]]) >= fing / 2 - (0.0 if o == b else 0.3)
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
            if F > rec["F"] and room is not None and F > PINCH_LIM and not room(frozenset((a, b)), F, back, at(a, back, jj, lo / 2)):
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
        J = np.arange(0, m, stride)
        f = slack(a, b, J, near, cum)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2, near, cum), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


# ═════════════════ 손가락 끼임 ═════════════════
def lag_of(e):
    """윤곽이 한쪽으로 e 통통할 때 (롤러와 홈의 틈, 롤러가 뒤처지는 거리)"""
    g = max(GC - 2 * e, 0.0)
    return g, (g + SB * g) / CB


def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 제 좌표의 앞에서 본 윤곽, 앞면 높이). e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    bar = box(-XB, YC - H1, XB, YC + H1).difference(bar_slot())
    foot = both(unary_union([box(FX[0], YC + a, FX[1], YC + b) for a, b in ((H1 - 1, FOOT), (-FOOT, 1 - H1))]))
    hook = both(unary_union([box(FX[0] - 2.0, YC + a, XB, YC + b) for a, b in ((H1 + GC, 30.0), (-30.0, -H1 - GC))]))
    out = {"판의 바닥": ("D", fat(plate_plan()), ZFL), "판의 살": ("D", fat(rib_plan()), ZP1), "손잡이 둘레": ("D", fat(boss_plan()), ZBOSS), "멈춤 턱": ("D", fat(stop_plan()), ZSTOP), "손잡이": ("D", fat(circ(KN, (0.0, YK))), HTOP),
           "앞 막대": ("fix", fat(bar), ZC1), "막대의 위 살": ("fix", fat(box(-XB, YC + RIB, XB, YC + H1)), ZRIB), "막대의 아래 살": ("fix", fat(box(-XB, YC - H1, XB, YC - RIB)), ZRIB),
           "막대의 발": ("fix", fat(foot), ZC0 + 6.5), "갈고리": ("fix", fat(hook), ZHK), "레일": ("fix", fat(both(box(XR + GAP, Y0B, XB, Y1B))), ZR[2]),
           "아래 멈춤 턱": ("fix", fat(both(box(50.0, Y0B, XF + 1.0, YLEDGE))), ZP1), "받침판": ("fix", fat(base_plan()), Z_BASE), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0)}
    for nm, gr in (("오른쪽", "A"), ("왼쪽", "B")):
        out[f"{nm} 원판"] = (gr, fat(circ(RIM)), ZW1)
        out[f"{nm} 통"] = (gr, fat(circ(RD)), ZT1)
    return out


@lru_cache(None)
def pinch_paths(e=0.0, st=0.12):
    """손으로 움직이는 길: [(이름, 자세들 (판 높이, 롤러 가로, 롤러 세로), 손이 간 거리(걸음마다), 돌고 도는 길인가)]. 틈과 되돌아설 때 노는 거리는 e 에 맞춘 것"""
    g, lag = lag_of(e)
    a, b = D0 + 2 * e, D1 - 2 * e
    loop = loop_path(g, a, b, st)[0]
    out = [("판을 손잡이로 올리고 내림", loop, [abs(p[0] - r[0]) for p, r in zip(loop, loop[1:] + loop[:1])], True)]
    for d in np.linspace(a, b, 9) if lag > 0.05 else ():                      # 판을 세워 두고 롤러를 손으로 틈만큼 밂
        n = max(int(2 * lag / st * 2.4), 2)
        ps = [(float(d), X0R + TAN * d + lag * (2 * i / n - 1), YC + g * (1 - 2 * i / n)) for i in range(n + 1)]
        out.append((f"판 높이 {d:.0f} 에서 롤러를 손으로 밂", ps, [abs(r[1] - p[1]) for p, r in zip(ps, ps[1:])] + [0.0], False))
    return out


def pinch(e=0.0, side=0, st=0.12, step=0.5):
    """공통 셈. 예외 없음: 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌. 지름 16(12 까지)과 가는 손가락 지름 10(7.5 까지)을 함께. side: 판이 레일 틈만큼 오른쪽으로 밀린 자리(좌우가 같은 꼴이라 한쪽만). st: 길의 걸음(mm). 돌려줌 둘씩 {짝: (힘, 벌어진 각, 점, 자세, 길)}"""
    out, B = ({}, {}), nip_bodies(e)
    ox = side * max(GAP - 2 * e, 0.0)
    for nm, ps, tr, cyc in pinch_paths(e, st):
        P_ = []
        for d, x, y in ps:
            P_.append({"D": (0.0, (ox, d)), "A": (0.0, (ox + x, y)), "B": (0.0, (ox - x, y)), "fix": (0.0, (0.0, 0.0))})
        t, memo = np.array(tr), {}
        for o, kw in zip(out, ({}, dict(fing=10.0, squeeze=7.5))):
            q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=step, cyclic=cyc, first=False, open_max=180.0, memo=memo, **kw)      # noqa: B023
            for k, v in q.items():
                if v["F"] > o.get(k, (0.0,))[0]:
                    o[k] = (v["F"], v["ang"], v["pt"], tuple(round(float(x), 2) for x in ps[v["at"][0]]), nm)
    return out


# ═════════════════ 롤러가 두 홈에서 잠기는가(멈춘 채 버티는 힘의 평형이 있는지) ═════════════════
FING_L, FING_NEED = 15.0, 13.2                    # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
RT5 = math.sqrt(0.5)
COMB5 = np.array(list(itertools.combinations(range(20), 5)))
X_, Y_, Z_ = np.eye(3)
ND = np.array([CB, SB, 0.0])                          # 올라가는 판이 오른쪽 롤러를 미는 쪽


def nnls(A, b, it=300):
    """음이 아닌 수로 A x = b 를 가장 가깝게 푸는 셈(로슨과 핸슨의 방법). (x, 남은 차이)"""
    n = A.shape[1]
    P, x, w = np.zeros(n, bool), np.zeros(n), A.T @ b
    for _ in range(it):
        if P.all() or w[~P].max(initial=-1) <= 1e-9:
            break
        P[np.argmax(np.where(P, -np.inf, w))] = True
        while True:
            s = np.zeros(n)
            s[P] = np.linalg.lstsq(A[:, P], b, rcond=None)[0]
            if s[P].min() > 1e-12:
                break
            q = P & (s <= 1e-12)
            a = (x[q] / (x[q] - s[q] + 1e-300)).min()
            x = x + a * (s - x)
            P &= x > 1e-11
            if not P.any():
                break
        x = np.where(P, s, 0) if P.any() else x * 0
        w = A.T @ (b - A @ x)
    return x, float(np.linalg.norm(A @ x - b))


@lru_cache(None)
def touch(e=0.0, f=0.0, back=0.0):
    """롤러가 받침판·앞 막대에 닿을 수 있는 점 [(자리, 롤러를 미는 쪽, 틈, 이름)]과, 판의 홈 벽이 통에 닿는 앞뒤 두 끝. 롤러 가운데가 원점, 앞뒤는 뒤판에서.
    e: 뽑은 윤곽이 한쪽으로 통통한 양, f: 앞 막대가 갈고리 틈만큼 앞으로 놀아 나온 양, back: 판이 뒤로 놀아 간 양"""
    c, rn, g, rs = [], RN + e, GC - 2 * e, RS + e
    for z in (ZGL, Z_BASE):
        c += [(rs * Y_ + z * Z_, -Y_, g, "뒤 홈"), (-rs * Y_ + z * Z_, Y_, g, "뒤 홈")]
    for z in (ZC0 + f, ZCL + f):
        c += [(rn * Y_ + z * Z_, -Y_, g, "앞 홈"), (-rn * Y_ + z * Z_, Y_, g, "앞 홈")]

    def face(R, r, z, n, gap, nm):
        a = math.asin(min(r / R, 1.0))
        for q in (1, -1):
            for t in (a, (a + math.pi / 2) / 2, math.pi / 2, math.pi - (a + math.pi / 2) / 2, math.pi - a):
                c.append((np.array([R * math.cos(t), q * R * math.sin(t), z]), n * Z_, gap, nm))
    face(RD + e, SLOT_C - e, ZT1, -1.0, ZC0 + f - ZT1, "턱")
    face(RIM - 0.4 + e, CHAM - e, ZW0, 1.0, ZW0 - ZC1 - f, "원판")
    face(RD + e, SLOT_B - e, ZT0, 1.0, ZT0 - Z_BASE, "통 뒷면")
    return c, (max(ZP0 - back, ZT0), min(ZP1 - back, ZT1))


@lru_cache(None)
def poses(e=0.0, f=0.0):
    """롤러가 틈 안에서 놀 수 있는 자세(위아래, 앞뒤, 두 기울기)의 꼭짓점: {닿은 점들: 자세}"""
    c = touch(e, f)[0]
    J = np.array([[n[1], n[2], *(np.cross(p, n)[:2])] for p, n, _, _ in c])
    g = np.array([k[2] for k in c])
    q = np.array(list(itertools.combinations(range(len(c)), 4)))
    M = J[q]
    q, M = q[np.abs(np.linalg.det(M)) > 1e-6], M[np.abs(np.linalg.det(M)) > 1e-6]
    d = np.linalg.solve(M, -g[q][:, :, None])[:, :, 0]
    r = d @ J.T + g
    ok = r.min(1) > -1e-7
    return {tuple(np.nonzero(a < 1e-6)[0]): b for a, b in zip(r[ok], d[ok])}


def cone(p, n, mu, k=16):
    """닿는 점이 롤러에 줄 수 있는 힘(누름과 마찰)의 모서리. 롤러는 판과 나란히만 움직이므로 마찰도 그 면 안. 넷째부터는 돌림힘의 10분의 1"""
    if abs(n[2]) > 0.99:
        m = mu / math.cos(math.pi / k)
        F = [n + m * np.array([math.cos(t), math.sin(t), 0.0]) for t in 2 * math.pi * np.arange(k) / k]
    else:
        t = np.cross(Z_, n)
        F = [n + mu * t, n - mu * t]
    return np.array([np.concatenate([q, np.cross(p, q) * 0.1]) for q in F]).T


def stuck(mu, V, L=None, e=0.0, f=0.0, back=0.0, out=None):
    """판이 롤러를 위로 V 만큼 밀어도(짐 L: 힘과 자리) 안 움직이고 버티는 평형이 틈 안의 어느 자세에서든 있는가. out: 버티는 평형마다 판이 롤러를 옆으로 미는 힘을 담을 목록"""
    c, Zd = touch(e, f, back)
    b = np.zeros(7)
    b[6] = V
    if L is not None:
        b[:6] = -np.concatenate([L[0], np.cross(L[1], L[0]) * 0.1])
    C = {i: cone(k[0], k[1], mu) for i, k in enumerate(c)}
    for act, d in poses(e, f).items():
        tl = CB * d[3] - SB * d[2]
        for zs in ((Zd[0],),) if tl > 1e-9 else (((Zd[1],),) if tl < -1e-9 else (Zd,)):
            A = [cone(-ND * (RD + e) + z * Z_, ND, mu) for z in zs]
            k = sum(a.shape[1] for a in A)
            A = np.concatenate(A + [C[i] for i in act], 1)
            A = np.vstack([A, np.r_[A[1, :k], np.zeros(A.shape[1] - k)]])
            x, res = nnls(A, b)
            if res < 1e-6 * max(1.0, V):
                if out is None:
                    return True
                out.append(float(A[0, :k] @ x[:k]))
    return bool(out)


def _bis(good, lo, hi, n=10):
    for _ in range(n):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if good(m) else (lo, m)
    return lo


FW = GC                                               # 앞 막대가 갈고리 틈만큼 앞으로 놀 수 있는 양


@lru_cache(None)
def roller_locks():
    """롤러가 두 홈에서 잠기기 시작하는 마찰 계수: (윤곽 오차, 앞 막대가 앞으로 논 양, 판이 뒤로 논 양)마다"""
    return {(e, f, b): _bis(lambda m: not stuck(m, 1.0, None, e, f, b), 0.0, 2.0) for e in (0.0, 0.15, 0.3, -0.15, -0.3) for f, b in ((0.0, 0.0), (0.0, ZP0 - Z_BASE), (FW, ZP0 - Z_BASE), (round(GC - 2 * e, 3), ZP0 - Z_BASE))}      # noqa: B023


def end_load():
    """롤러의 맨 앞 끝에 걸린 1 뉴턴의 짐(판이 미는 쪽과 거꾸로)"""
    return np.array([-1.0, 0.0, 0.0]), np.array([0.0, 0.0, ZW1])


@lru_cache(None)
def side_push(mu):
    """그 짐을 옮길 때 롤러가 판을 옆으로 되미는 힘의 가장 큰 값(짐과 두 가로 홈의 마찰)"""
    out = []
    stuck(mu, slow_push(mu) * 0.998, end_load(), out=out)
    return max([1.0, *out])


@lru_cache(None)
def slow_push(mu):
    """롤러 하나에 1 뉴턴의 짐(롤러의 맨 앞 끝에, 판이 미는 쪽과 거꾸로)이 걸릴 때, 판이 그 롤러를 위로 미는 힘이 가장 많이 드는 경우의 값"""
    L = end_load()
    hi = TAN * 1.01
    while stuck(mu, hi, L) and hi < 1e3:
        hi *= 1.5
    return _bis(lambda v: stuck(mu, v, L), hi / 1.5 if hi > TAN * 1.02 else 0.0, hi, 12)


# ═════════════════ 판이 레일에서 잠기는가 ═════════════════
def slots_of(at, e=0.0):
    """판의 날개가 레일에 닿을 수 있는 점 16개(좌우, 위아래 끝, 네 면)와 판의 앞면이 앞 막대의 뒷면에 닿을 수 있는 점 4개: 자리, 판을 미는 방향, 틈. at: 판의 높이, e: 윤곽이 한쪽으로 통통한 양"""
    P_, N_, G_ = [], [], []
    y = (max(at + YB, Y0B), min(at + YT, Y1B))
    rows = [((XF, (ZP0 + ZR[0] - DZ) / 2), (-1, 0), GAP - 2 * e), ((XR, (ZR[1] + ZP1) / 2), (-1, 0), GAP - 2 * e), ((XR, ZR[1]), (-RT5, -RT5), (GAP + DZ - 2 * e) * RT5), ((XF - 1, ZP0), (0, 1), ZP0 - Z_BASE)]
    for q in (1.0, -1.0):
        for yy in y:
            for (x, z), (nx, nz), g in rows:
                P_.append((q * x, yy, z))
                N_.append((q * nx, 0.0, nz))
                G_.append(g)
    for q, yy in itertools.product((1.0, -1.0), (YC - H1, YC + H1)):
        P_.append((q * XR, min(yy, at + YT), ZP1))
        N_.append((0.0, 0.0, -1.0))
        G_.append(ZC0 - ZP1)
    return np.array(P_, float), np.array(N_, float), np.array(G_, float)


def slide_load(con, mu, v, loads, ref):
    """부품이 세로로 v(+1 위, -1 아래) 쪽으로 미끄러질 때 loads [(힘, 자리)] 를 홈이 받는 힘의 합(n180 의 셈). 틈이 있는 홈에서 부품은 힘이 미는 쪽으로 틈만큼 가서 멈춤:
    닿는 점은 (틈 곱하기 누르는 힘)의 합이 가장 작은 묶음(선형 계획의 쌍대). ref (x, z): 마찰로 남는 세로 힘을 맞받는 힘(짐, 미는 힘, 관성)이 지나는 세로줄"""
    P_, N_, G_ = con
    o = np.array([ref[0], 0.0, ref[1]])
    P_ = P_ - o
    F = N_ + np.array([0.0, -v * mu, 0.0])
    M = np.cross(P_, F)
    A = np.stack([F[:, 0], F[:, 2], M[:, 0], M[:, 1], M[:, 2]])
    f = sum(np.array(a, float) for a, _ in loads)
    m = sum(np.cross(np.array(p, float) - o, a) for a, p in loads)
    b = -np.array([f[0], f[2], m[0], m[1], m[2]])
    sc = np.array([1, 1, 0.02, 0.05, 0.02])
    A, b = A * sc[:, None], b * sc
    B = A[:, COMB5].transpose(1, 0, 2)
    ok = np.abs(np.linalg.det(B)) > 1e-7
    x = np.linalg.solve(B[ok], np.broadcast_to(b[None, :, None], (int(ok.sum()), 5, 1)))[:, :, 0]
    good = (x >= -1e-9).all(axis=1)
    if not good.any():
        return None
    i = int(np.argmin((x[good] * G_[COMB5[ok][good]]).sum(axis=1)))
    return float(x[good][i].sum())


def hand_dirs(v, th):
    if th == 0:
        return [(0.0, float(v), 0.0)]
    a = th * DEG
    return [(math.sin(a) * math.cos(q), v * math.cos(a), math.sin(a) * math.sin(q)) for q in np.arange(8) * math.pi / 4]


D_AT = (D0, 0.0, STROKE / 2, STROKE, D1)


def grip_loss(at, z, v, d, mu, e=0.0):
    """손잡이를 힘 1 로 d 쪽으로 밀 때 레일 마찰이 먹는 힘(손가락이 손잡이 왼쪽이나 오른쪽 가장자리를 미는 것까지, 가장 나쁜 쪽)"""
    out = 0.0
    for dx in (-KN, 0.0, KN):
        n = slide_load(slots_of(at, e), mu, v, [(d, (dx, at + YK, z))], (0.0, 10.0))
        out = max(out, float("inf") if n is None else mu * n)
    return out


@lru_cache(None)
def slide_locks():
    """판의 손잡이를 밀 때 잠기기 시작하는 마찰 계수: (미는 자리, 비스듬한 각)마다. 판의 높이 다섯, 올릴 때와 내릴 때, 여덟 쪽, 윤곽이 0.3 크거나 작을 때까지"""
    out = {}
    for zn, z in (("가운데", HTOP - FING_L / 2), ("끝", HTOP)):
        for th in (0.0, 15.0):
            best = 4.0
            for at in D_AT:
                for v, e in itertools.product((1, -1), (0.0, 0.3, -0.3)):
                    for d in hand_dirs(v, th):
                        if abs(d[1]) - grip_loss(at, z, v, d, best, e) > 0:
                            continue
                        best = _bis(lambda q: abs(d[1]) - grip_loss(at, z, v, d, q, e) > 0, 0.0, best)      # noqa: B023
            out[zn, th] = best
    return out


@lru_cache(None)
def hand_need(mu, tip=False, th=0.0, both_=False):
    """1 뉴턴의 짐을 옮기며 판을 올리는 손 힘(판은 속까지 꽉 찬 무게로). 짐이 한 롤러에만, 또는 both_ 이면 두 롤러에 1 뉴턴씩"""
    w = (plate_asm().volume() + 2 * roller_local().volume() + 2 * drum_local().volume()) * RHO * G_ACC
    V, H, out = slow_push(mu) if mu else TAN, side_push(mu) if mu else 1.0, 0.0
    for at, zl in itertools.product(D_AT, (ZT0, ZP1)):                        # zl: 통이 판의 홈 벽에 닿는 앞뒤 자리
        x = at_play(at, -1.0)[1]
        loads = [((-H, -V, 0.0), (x, YC, zl))] + ([((H, -V, 0.0), (-x, YC, zl))] if both_ else [])
        n = slide_load(slots_of(at), mu, 1, [*loads, ((0.0, V * len(loads), 0.0), (0.0, at + YK, zl))], (0.0, zl))
        need = V * len(loads) + w + mu * n
        for d in hand_dirs(1, th):
            q = abs(d[1]) - grip_loss(at, HTOP if tip else HTOP - FING_L / 2, 1, d, mu)
            out = max(out, need / q if q > 0 else float("inf"))
    return out


def force_rows():
    """잠김과 손 힘을 한꺼번에"""
    return dict(slide=slide_locks(), push={m: slow_push(m) for m in (0.2, 0.3, 0.5, 0.77)}, hand={m: (hand_need(m), max(hand_need(m, z, t) for z in (False, True) for t in (0.0, 15.0)), max(hand_need(m, z, t, True) for z in (False, True) for t in (0.0, 15.0))) for m in (0.0, 0.2, 0.3, 0.5, 0.77)})


# ═════════════════ 세기(한 손 50 뉴턴, 벽 4겹과 위아래 껍데기만) ═════════════════
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
E_HI = 3500.0


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return math.pi * (r ** 4 - b ** 4) / (4 * r)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


def _fem(g, fixed, pt, F, thick, h=0.4, near=1.5):
    """평면 응력 유한 요소(네모 칸 h mm)로 윤곽 g 를 풀어 가장 큰 폰 미제스 응력과 그 자리. thick(xx, yy): 칸마다의 실제 살 두께(속을 빈 것으로). fixed(px, py): 점마다 (가로, 세로)가 묶였는지. 닿는 점에서 near mm 안(눌린 자국)은 빼고, 계단 가장자리가 튀지 않게 이웃 칸과 고르게 함"""
    x0, y0, x1, y1 = g.bounds
    nx, ny = int(math.ceil((x1 - x0) / h - 1e-6)), int(math.ceil((y1 - y0) / h - 1e-6))
    XX, YY = np.meshgrid(x0 + (np.arange(nx) + 0.5) * h, y0 + (np.arange(ny) + 0.5) * h)
    on, nu, gp = shapely.contains_xy(g, XX, YY), 0.35, 1 / math.sqrt(3)
    D = E_HI / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])

    def B(s, t):
        dN = np.array([[t - 1, 1 - t, 1 + t, -1 - t], [s - 1, -1 - s, 1 + s, 1 - s]]) / (2 * h)
        M = np.zeros((3, 8))
        M[0, ::2] = M[2, 1::2] = dN[0]
        M[1, 1::2] = M[2, ::2] = dN[1]
        return M
    Ke = sum(B(s, t).T @ D @ B(s, t) for s in (-gp, gp) for t in (-gp, gp)) * h * h / 4
    jj, ii = np.nonzero(on)
    tk = thick(XX[jj, ii], YY[jj, ii])[:, None]
    n0 = jj * (nx + 1) + ii
    nd = np.stack([n0, n0 + 1, n0 + nx + 2, n0 + nx + 1], 1)
    dof = np.stack([2 * nd, 2 * nd + 1], 2).reshape(len(nd), 8)
    N = 2 * (nx + 1) * (ny + 1)
    used = np.zeros(N, bool)
    used[dof.ravel()] = True
    PX, PY = (v.ravel() for v in np.meshgrid(x0 + np.arange(nx + 1) * h, y0 + np.arange(ny + 1) * h))
    fr = (used & ~np.stack(fixed(PX, PY), 1).ravel()).astype(float)
    r_ = np.hypot(PX - pt[0], PY - pt[1])
    w = (r_ < max(0.8, r_[used[::2]].min() + 0.6 * h)) & used[::2]
    f = np.zeros(N)
    f[0::2][w], f[1::2][w] = F[0] / w.sum(), F[1] / w.sum()
    f *= fr
    dg = np.maximum(np.bincount(dof.ravel(), (np.diag(Ke)[None] * tk).ravel(), N), 1e-9)
    # 성긴 격자(여덟 칸을 하나로)에서 먼저 푼 답으로 고쳐 가며 빨리 풀기: 답은 그대로이고 걸음 수만 줄어듦
    R = 8
    mx, my = nx // R + 2, ny // R + 2
    cn = (jj // R) * mx + ii // R
    cd = np.stack([cn, cn + 1, cn + mx + 1, cn + mx], 1)
    cdof = np.stack([2 * cd, 2 * cd + 1], 2).reshape(len(cd), 8)
    Q = np.zeros((R * R, 8, 8))
    for a, b in itertools.product(range(R), range(R)):
        for k, (di, dj) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            s, t = (a + di) / R, (b + dj) / R
            for m, v in enumerate(((1 - s) * (1 - t), s * (1 - t), s * t, (1 - s) * t)):
                Q[b * R + a, 2 * k, 2 * m] = Q[b * R + a, 2 * k + 1, 2 * m + 1] = v
    Qe = Q[(jj % R) * R + ii % R] * fr[dof][:, :, None]
    Kc = np.einsum("nki,kl,nlj->nij", Qe, Ke, Qe, optimize=True) * tk[:, :, None]
    Nc = 2 * mx * my
    Ac = np.bincount((cdof[:, :, None] * Nc + cdof[:, None, :]).ravel(), Kc.ravel(), Nc * Nc).reshape(Nc, Nc)
    dc = np.diag(Ac).copy()
    Ac[np.diag_indices(Nc)] += np.where(dc > 0, dc * 1e-9, 1.0) + 1e-9
    Ai = np.linalg.inv(Ac)
    own = np.bincount(dof.ravel(), minlength=N).clip(1)

    def prec(r):
        rc = np.bincount(cdof.ravel(), np.einsum("nki,nk->ni", Qe, (r / own)[dof]).ravel(), Nc)
        zc = Ai @ rc
        return r / dg + np.bincount(dof.ravel(), np.einsum("nki,ni->nk", Qe, zc[cdof]).ravel(), N) / own
    u, r = np.zeros(N), f.copy()
    p = prec(r)
    rz, r0 = r @ p, math.sqrt(f @ f)
    while math.sqrt(r @ r) > 1e-5 * r0:                                       # 켤레 기울기법
        q = np.bincount(dof.ravel(), (((p * fr)[dof] @ Ke) * tk).ravel(), N) * fr
        a = rz / (p @ q)
        u, r = u + a * p, r - a * q
        z = prec(r)
        rz, k = r @ z, rz
        p = z + rz / k * p
    S = np.zeros((3, ny, nx))
    S[:, jj, ii] = ((u[dof] @ B(0, 0).T) @ D.T).T
    avg = lambda v: sum(np.pad(v, 1)[1 + i:1 + i + ny, 1 + j:1 + j + nx] for i in (-1, 0, 1) for j in (-1, 0, 1))   # noqa: E731
    sx, sy, t = (avg(v) / np.maximum(avg(on.astype(float)), 1e-9) for v in S)
    ok = on & (np.hypot(XX - pt[0], YY - pt[1]) > near)
    vm = np.where(ok, np.sqrt(sx * sx - sx * sy + sy * sy + 3 * t * t), 0.0)
    i = np.unravel_index(np.argmax(vm), vm.shape)
    return float(vm[i]), (float(XX[i]), float(YY[i]))


@lru_cache(None)
def plate_fem():
    """판의 홈 벽: 롤러를 한 손 50 뉴턴으로 안이나 바깥으로 밀 때(판은 손잡이를 잡아 세워 둠) 통이 벽을 미는 힘. 판이 낮을 때·가운데·높을 때, 옆 기둥의 위 끝을 안쪽으로 밀 때. [(무엇, 응력, 자리)]"""
    g, rb = plate_plan(), rib_plan()
    inn, edge = rb.buffer(-WALL), g.buffer(-WALL)
    thick = lambda x, y: np.where(shapely.contains_xy(rb, x, y) & ~shapely.contains_xy(inn, x, y), ZP1 - ZP0, np.where(shapely.contains_xy(edge, x, y), 2 * SKIN, ZFL - ZP0))      # noqa: E731
    hold = lambda s: (lambda x, y: ((s * x > XF - 1.0) | (np.hypot(x, y - YK) < 7.0), np.hypot(x, y - YK) < 7.0))      # noqa: E731
    out = []
    for nm, d in (("판이 낮을 때", D0), ("판이 가운데일 때", STROKE / 2), ("판이 높을 때", D1)):
        for t, q in (("바깥으로", 1.0), ("안으로", -1.0)):
            y = YC - d
            c = (slot_x(y) + q * CB * (RD + GC), y + q * SB * (RD + GC))
            out.append((f"{nm} 롤러를 {t}", *_fem(g, hold(q), c, (q * HOLD, q * HOLD * TAN), thick)))
    out.append(("옆 기둥의 위 끝을 안쪽으로", *_fem(g, hold(-1.0), (XR + 1.0, YT - 2.0), (-HOLD, 0.0), thick)))
    side = lambda x, y: np.abs(x) > XF - 0.3                                  # noqa: E731
    out.append(("손잡이를 아래 멈춤에 닿은 채 더 누를 때", *_fem(g, lambda x, y: (side(x, y), (y < YB + 0.3) & (np.abs(x) > 50.0)), (0.0, YK), (0.0, -HOLD), thick)))
    out.append(("손잡이를 위 멈춤에 닿은 채 더 올릴 때", *_fem(g, lambda x, y: (side(x, y), (np.abs(y - YSTOP) < 0.3) & (np.abs(x) < 8.0)), (0.0, YK), (0.0, HOLD), thick)))
    return out


def slab(w, t, tw=WALL, ts=SKIN):
    wi, ti = max(w - 2 * tw, 0.0), max(t - 2 * ts, 0.0)
    return (w * t ** 3 - wi * ti ** 3) / (6 * t)


def zmod_axis(g, a):
    """윤곽 g 를 x 축 둘레로(a 도 돌린 뒤) 굽힐 때의 단면 계수"""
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
    """입체를 +x 쪽 x 자리에서 자른 단면(가로 = 앞뒤의 반대, 세로 = y)에서 벽 4겹(옆 1.6)과 위아래 1.2 mm 만 남긴 것"""
    q = K.D.man_slice(m.rotate((0.0, -90.0, 0.0)), float(x)).buffer(0)
    n = q.buffer(-SKIN)
    return q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))


def shell_y(m, y):
    """입체를 세로 y 자리에서 자른 단면(가로 x, 세로 z)에서 벽 4겹(좌우 1.6)과 앞뒤 1.2 mm 만 남긴 것"""
    q = K.D.man_slice(m.rotate((90.0, 0.0, 0.0)), float(y)).buffer(0)
    n = q.buffer(-SKIN)
    return q.difference(n.intersection(affinity.translate(n, WALL - SKIN, 0.0)).intersection(affinity.translate(n, SKIN - WALL, 0.0)))


def pin_bend(F, arm):
    """앞으로 arm mm 나온 자리에 옆으로 F 가 걸릴 때 꼬치의 굽힘 응력"""
    return F * arm / (math.pi * K.SKEWER_D ** 3 / 32)


@lru_cache(None)
def held():
    """판을 세워 둘 때 롤러에 닿을 수 있는 점 모두 [(자리, 롤러를 미는 쪽, 틈, 이름)]와, 롤러가 틈 안에서 놀 수 있는 자세(가로, 세로, 앞뒤, 두 기울기)의 꼭짓점"""
    c, Zd = touch()
    c = [*c, *[(-q * ND * RD + z * Z_, q * ND, GC, "판의 홈 벽") for q in (1.0, -1.0) for z in Zd]]
    J = np.array([[*n, *(np.cross(p, n)[:2] * 0.1)] for p, n, _, _ in c])
    g = np.array([k[2] for k in c])
    out = []
    for i0 in range(len(c)):                                                  # 메모리를 아끼려고 첫 점마다 나눠서
        q = np.array([(i0, *t) for t in itertools.combinations(range(i0 + 1, len(c)), 4)])
        if not len(q):
            continue
        M = J[q]
        ok = np.abs(np.linalg.det(M)) > 1e-7
        q, M = q[ok], M[ok]
        if not len(q):
            continue
        d = np.linalg.solve(M, -g[q][:, :, None])[:, :, 0]
        out.append(d[(d @ J.T + g).min(1) > -1e-7])
    V = np.unique(np.round(np.concatenate(out), 7), axis=0)
    return c, J, g, V


def hold_roller(F, p):
    """롤러의 점 p 를 F 로 밀거나 당길 때(판은 멈춰 있음) 닿는 점들이 롤러에 주는 힘 [(자리, 힘, 이름)]. 틈 안에서 그 힘이 가장 멀리 데려가는 자세에서 멈춤(마찰 없이)"""
    c, J, g, V = held()
    F, p = np.array(F, float), np.array(p, float)
    w = np.array([*F, *(np.cross(p, F)[:2] * 0.1)])
    val = V @ w
    act = np.nonzero((V[val > val.max() - 1e-5 * HOLD] @ J.T + g).min(0) < 1e-5)[0]
    x, res = nnls(J[act].T, -w)
    if res > 1e-5 * HOLD:
        raise RuntimeError(f"롤러를 못 붙듦 {res}")
    return [(c[i][0], v * c[i][1], c[i][3]) for i, v in zip(act, x) if v > 1e-9]


@lru_cache(None)
def bar_mods():
    """앞 막대의 가로 자리마다 한쪽 살의 단면 계수(앞뒤로 굽을 때, 위아래로 굽을 때). 위와 아래가 같은 꼴"""
    xs, out, m = np.arange(-69.0, 70.0, 2.0), [], bar_asm()
    for x in xs:
        s = shell_cut(m, float(x)).intersection(box(-90.0, YC, 90.0, 300.0))
        out.append((zmod_axis(s, 90.0), zmod_axis(s, 0.0)))
    return xs, np.array(out)


SPAN = FX[0]                                          # 앞 막대를 붙드는 발의 안쪽 끝


@lru_cache(None)
def roller_stress():
    """롤러의 원판 둘레의 뒤와 앞을 26방향으로 50 뉴턴으로 밀거나 당길 때의 가장 큰 값들"""
    zs = (ZT1 - 0.01, (ZT1 + ZC0) / 2, (ZC0 + ZCL) / 2, ZC1 - 1.0, ZW0 - 0.1)
    b = K.FIT_D / 2
    wn, sec = tube(RN, RB), circ(RN).difference(box(-20.0, Y_X - b, 20.0, 20.0))
    wh, ws = min(zmod_axis(sec, a) for a in (0.0, 45.0, 90.0)), tube(RS, 0.0)
    xs, W = bar_mods()
    out = dict(neck=0.0, head=0.0, stub=0.0, bar=0.0, foot=0.0, wall=0.0)
    pts = [(RIM * math.cos(a), RIM * math.sin(a), z) for z in (ZW0, ZW1) for a in np.arange(8) * math.pi / 4]
    for p, d in itertools.product(pts, DIRS):
        F, p = HOLD * np.array(d), np.array(p)
        T = hold_roller(F, p)
        for k, z in enumerate(zs):                                            # 자른 자리보다 앞에 걸린 힘들의 돌림힘
            o = np.array([0.0, 0.0, z])
            M = np.cross(p - o, F) + sum((np.cross(q - o, f) for q, f, _ in T if q[2] > z), np.zeros(3))
            out["neck"] = max(out["neck"], 1.5 * math.hypot(M[0], M[1]) / wn)
            if k == 0:                                                        # 통 속에서는 통의 두 끝에 기대어 뒤끝까지 고르게 줄어든다고 봄
                out["head"] = max(out["head"], 1.5 * math.hypot(M[0], M[1]) * (Z_X - ZT0) / (ZT1 - ZT0) / wh)
        sb = [f for q, f, nm in T if nm == "뒤 홈"]
        out["stub"] = max(out["stub"], 1.5 * (float(np.hypot(*sum(sb)[:2])) if sb else 0.0) * (ZT0 - ZGL) / ws)
        out["wall"] = max(out["wall"], sum(float(np.linalg.norm(f)) for _, f, nm in T if nm == "판의 홈 벽"))
        for xr, s in itertools.product((X0R - 2 * LAG, X0R + ROLL0 + 2 * LAG), (1.0, -1.0)):
            for up_ in (1.0, -1.0):
                mz, my, R = np.zeros(len(xs)), np.zeros(len(xs)), np.zeros(2)
                for q, f, nm in T:
                    if nm not in ("앞 홈", "턱", "원판") or q[1] * up_ < 0:
                        continue
                    a = s * xr + q[0] + SPAN
                    m = np.where(xs + SPAN < a, (xs + SPAN) * (2 * SPAN - a), a * (2 * SPAN - xs - SPAN)) / (2 * SPAN)
                    mz, my = mz - f[2] * m, my - f[1] * m
                    R += -f[2] * np.array([(2 * SPAN - a), a]) / (2 * SPAN)
                out["bar"] = max(out["bar"], float((np.abs(mz) / W[:, 0] + np.abs(my) / W[:, 1]).max()))
                out["foot"] = max(out["foot"], float(R.max()))
    return out


def corner_force(con, loads):
    """마찰 없이 버틸 때 한 귀퉁이(같은 쪽 같은 끝)가 받는 힘의 합 가운데 가장 큰 것. 세로로 미는 힘은 멈춤이나 롤러가 손이 미는 자리의 바로 뒤에서 받는다고 봄"""
    P_, N_, G_ = con
    f, p = np.array(loads[0][0], float), np.array(loads[0][1], float)
    M = np.cross(P_, N_)
    A = np.stack([N_[:, 0], N_[:, 2], M[:, 0], M[:, 1], M[:, 2]])
    m = np.cross(p, f) - np.cross(np.array([p[0], 0.0, 12.0]), np.array([0.0, f[1], 0.0]))
    b = -np.array([f[0], f[2], *m])
    sc = np.array([1, 1, 0.02, 0.05, 0.02])
    A, b = A * sc[:, None], b * sc
    B = A[:, COMB5].transpose(1, 0, 2)
    ok = np.abs(np.linalg.det(B)) > 1e-7
    x = np.linalg.solve(B[ok], np.broadcast_to(b[None, :, None], (int(ok.sum()), 5, 1)))[:, :, 0]
    good = (x >= -1e-6).all(axis=1)
    if not good.any():
        return float("inf")
    i = int(np.argmin((x[good] * G_[COMB5[ok][good]]).sum(axis=1)))
    F = np.zeros(20)
    F[COMB5[ok][good][i]] = x[good][i]
    return float(np.abs(F.reshape(5, 4)).sum(1).max())


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    kt, rows, m = 1.5, [], plate_asm()
    zk = HTOP - FING_L / 2
    rows.append(("손잡이 뿌리(옆으로)", kt * HOLD * (zk - ZBOSS) / tube(KN, H_BORE), LIM_X))
    low = box(-90.0, 0.0, 90.0, 60.0)
    v = max(kt * HOLD / 2 * (XF - x) / zmod_axis(shell_cut(m, float(x)).intersection(low), 90.0) for x in np.arange(6.0, 61.0, 1.0))
    rows.append(("판의 아래쪽(손잡이를 앞뒤로, 두 날개가 레일에 걸림, 높이 60 아래의 살만 셈)", v, LIM_P))
    q = shell_y(m, YC + H1 - D1)
    web = min(getattr(q, "geoms", [q]), key=lambda t: abs(t.centroid.x))
    rows.append(("두 홈 사이의 살(판이 가장 높을 때 위 끝 가운데를 앞으로, 앞 막대의 윗모서리에 걸침)", HOLD * (YT + D1 - YC - H1) / zmod_axis(web, 0.0), LIM_P))
    side = max(getattr(q, "geoms", [q]), key=lambda t: t.centroid.x)
    rows.append(("옆 기둥(판의 위 귀퉁이를 앞으로)", HOLD * (YT + D1 - YC - H1) / zmod_axis(side, 0.0), LIM_P))
    for nm, s, at in plate_fem():
        rows.append((f"판, {nm}(유한 요소)", s, LIM_P))
    worst = 0.0
    for at in (D0, STROKE / 2, D1):
        for p in ((0.0, at + YK, zk), (0.0, at + YT, ZP1), (XR, at + YT, ZP1), (XR, at + YB, ZP1)):
            for d in DIRS:
                worst = max(worst, corner_force(slots_of(at), [(tuple(HOLD * t for t in d), p)]))
    lip = XF - XR
    rows.append((f"판의 날개(한 귀퉁이가 받는 가장 큰 힘 {worst:.0f} 뉴턴)", kt * worst * lip / (10.0 * (ZR[0] - DZ - ZP0 + lip / 2) ** 2 / 6), LIM_X))
    rows.append((f"레일의 턱({worst:.0f} 뉴턴)", kt * worst * lip / (10.0 * (ZR[2] - ZR[0]) ** 2 / 6), LIM_P))
    r = roller_stress()
    rows.append(("롤러의 축", r["neck"], LIM_X))
    rows.append(("롤러의 축(꼬치 홈 단면)", r["head"], LIM_X))
    rows.append(("롤러의 가는 끝(뒤 홈에 걸림)", r["stub"], LIM_X))
    rows.append((f"비스듬한 홈의 살(통이 앞 끝을 {r['wall']:.0f} 뉴턴으로 밂)", kt * r["wall"] * (ZP1 - ZFL) / slab(2 * (ZP1 - ZFL), RIBW, WALL, WALL), LIM_X))
    rows.append(("앞 막대(롤러를 밀거나 당길 때, 두 끝의 발에 걸친 막대로 봄)", r["bar"], LIM_P))
    rows.append(("원판(둘레를 앞으로)", kt * HOLD * RIM / (math.pi * RN) / slab(1.0, ZW1 - ZW0, 0.5, SKIN), LIM_P))
    rows.append(("통을 붙드는 꼬치", pin_bend(HOLD, (RD - RN) / 2), LIM_SK))
    sp = min(bar_mods()[1][:, 1])
    rows.append(("앞 막대(판을 멈춤까지 올려 더 밂)", HOLD * 2 * SPAN / 4 / sp, LIM_P))
    h = 30.0 - FOOT - GC
    rows.append((f"앞 막대를 붙드는 갈고리({r['foot']:.0f} 뉴턴)", kt * r["foot"] * (3.0 + (FOOT - H1) / 2) / slab(XB - FX[0] - K.FIT_D, h, WALL, WALL) + r["foot"] / (2 * WALL * (XB - FX[0] - K.FIT_D)), LIM_X))
    rows.append((f"앞 막대의 발({r['foot']:.0f} 뉴턴)", kt * r["foot"] * (FOOT - H1) / slab(FX[1] - FX[0], 3.0 + (FOOT - H1) / 2, WALL, SKIN), LIM_P))
    rows.append(("막대 꼬치(앞 막대를 옆으로 밂)", pin_bend(HOLD / 2, (ZC1 - ZC0) / 2), LIM_SK))
    return rows


@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 손잡이의 끝, 두 롤러, 판의 귀퉁이, 앞 막대에 걸릴 때 받침 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([K.hole(h) for h in (*H_B, *H_MID)])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    xr = X0R + ROLL0 + LAG
    pts = {"손잡이": [(0.0, d + YK, HTOP) for d in (D0, STROKE / 2, D1)], "롤러": [(q * xr + RIM * math.cos(a), YC + RIM * math.sin(a), ZW1) for q in (1, -1) for a in np.arange(8) * math.pi / 4],
           "판의 귀퉁이": [(x, d + y, ZP1) for x in (-XR, 0.0, XR) for d in (D0, D1) for y in (YB, YT)], "앞 막대": [(x, YC + q * H1, ZRIB) for x in (-XB, 0.0, XB) for q in (1, -1)]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, DIRS):
            r = np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(pegs))
    return out


# ═════════════════ 겹침·빠짐·보임·조립 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in cycle()[0][::10] + tuple(cycle()[0][i] for i in cycle()[1].values()) for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def _over(part, of=2):
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수). 한 주기와, 판의 높이마다 롤러를 손으로 틈의 두 끝까지 민 자세"""
    c, st = cycle(), statics()
    ps = [c[0][i] for i in sorted({*range(0, len(c[0]), 3), *c[1].values()})]
    ps += [(d, X0R + TAN * d + (LAG - 0.004) * u, YC - (GC - 0.002) * u) for d in np.linspace(D0, D1, 9) for u in (-1.0, 0.0, 1.0)]
    worst, who = 0.0, ""
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b]) if {a, b} != {"뒤판", "바닥판"} else 0.0
            if v > worst:
                worst, who = v, f"{a}~{b}"
    ps = ps[part::of]
    for s in ps:
        m = movers(s)
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(판 {s[0]:.1f})"
    return worst, who, len(ps)


@lru_cache(None)
def travel():
    """실제 입체로 잰 롤러의 자리: 판의 높이마다 롤러를 판의 홈 벽에 처음 닿을 때까지 옮겨 봄. {"올릴 때"/"내릴 때": [(판의 높이, 왼쪽 롤러, 오른쪽 롤러가 가운데에서 떨어진 거리)]}"""
    out, free = {}, 2 * DEAD
    for nm, u, ds in (("올릴 때", -1.0, np.linspace(D0 + free, D1, 7)), ("내릴 때", 1.0, np.linspace(D1 - free, D0, 7))):
        rows = []
        for d in ds:
            p, r = plate_asm().translate((0.0, float(d), 0.0)), [float(d)]
            for q in (-1.0, 1.0):
                x = X0R + TAN * d
                far = lambda t: hit(drum_local().translate((q * (x + u * t), YC - GC * u, 0.0)), p) > 1e-4      # noqa: B023,E731
                r.append(x + u * _bis(lambda t: not far(t), 0.0, 2.5, 16))      # noqa: B023
            rows.append(tuple(r))
        out[nm] = rows
    return out


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


@lru_cache(None)
def keep_report():
    """부품이 빠져나가려는 쪽으로 옮길 때 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, out = statics(), {}
    fw, up, rt = (0.0, 0.0, 1.0), (0.0, 1.0, 0.0), (1.0, 0.0, 0.0)
    c, k = cycle()
    for i in k.values():
        d = movers(c[i])
        for nm, m, o in (("판을 앞으로", d["판"], st["받침판"]), *((f"{q} 통을 앞으로", d[f"{q} 통"], st["앞 막대"]) for q in ("왼쪽", "오른쪽")), *((f"{q} 롤러를 앞으로", d[f"{q} 롤러"], d[f"{q} 통 꼬치"]) for q in ("왼쪽", "오른쪽")), *((f"{q} 통 꼬치를 앞으로", d[f"{q} 통 꼬치"], d[f"{q} 통"]) for q in ("왼쪽", "오른쪽"))):
            z, q = _first(m, [o], fw)
            p = out.get(nm, (0.0, 1e9))
            out[nm] = (max(p[0], z), min(p[1], q))
    out["앞 막대를 앞으로"] = _first(st["앞 막대"], [st["받침판"]], fw)
    pins = [st[f"막대 꼬치 {h}"] for h in H_BAR]
    out["앞 막대를 옆으로"] = min((_first(st["앞 막대"], pins, tuple(q * t for t in rt)) for q in (1.0, -1.0)), key=lambda t: t[1])
    out["판을 멈춤 위로"] = _first(movers(c[k["가장 벌어짐"]])["판"], [st["앞 막대"]], up)
    out["판을 멈춤 아래로"] = _first(movers(c[k["가장 오므라듦"]])["판"], [st["받침판"]], tuple(-t for t in up))
    return out


@lru_cache(None)
def room():
    """서로 스치는 짝의 옆 틈: 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    s = cycle()[0]
    rib = min(RIB - RIM - abs(y - YC) for _, _, y in s)                        # 원판과 막대의 살: 롤러가 가로 홈 벽에 붙은 때
    out = {"판과 레일": GAP, "롤러와 세 홈": GC, "앞 막대의 발과 갈고리": GC, "원판과 막대의 살(롤러가 홈 가운데일 때)": RIB - RIM,
           "두 원판 사이": 2 * (X0R + TAN * D0 - LAG - RIM)}
    return out, rib


def _top(m, z):
    return K.D.man_plan(m.trim_by_plane((0.0, 0.0, 1.0), z))


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 안 가린 몫(한 주기를 고르게 나눈 평균, 최소): 롤러 원판, 판의 비스듬한 홈, 앞 막대의 가로 홈. 저보다 앞에 있는 것은 모두 가린다고 봄(롤러가 제 홈을 가리는 것까지)"""
    bar, out = _top(bar_asm(), ZC0 + 0.05), {}
    pl, co, di = _top(plate_asm(), ZP1 + 0.05), _top(roller_local(), ZT1 + 0.05), _top(roller_local(), ZW0)
    c = cycle()[0]
    for d, x, y in c[::2]:
        rol = unary_union([affinity.translate(g, q * x, y) for q in (1.0, -1.0) for g in (co, di)])
        top = unary_union([bar, affinity.translate(pl, 0.0, d), rol])
        disc = both(affinity.translate(circ(RIM), x, y))
        front = unary_union([box(-XB, YC + RIB, XB, YC + H1), box(-XB, YC - H1, XB, YC - RIB), affinity.translate(circ(KN), 0.0, YK + d)])
        sl = affinity.translate(oblique(), 0.0, d)
        for nm, v in (("롤러 둘", 1 - front.intersection(disc).area / disc.area), ("비스듬한 홈 둘", 1 - top.intersection(sl).area / sl.area), ("가로 홈", 1 - rol.intersection(bar_slot()).area / bar_slot().area)):
            out.setdefault(nm, []).append(v)
    return {k: (float(np.mean(v)), min(v)) for k, v in out.items()}


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 부품·꼬치 사이의 가장 가까운 거리, 그리고 제 몸(판)의 앞면까지 손가락 끝에서의 앞뒤 거리"""
    out = (99.0, "")
    c, k = cycle()
    for i in sorted({*range(0, len(c), 8), *k.values()}):
        s = c[i]
        for nm, m in all_solids(s).items():
            for a in range(0, 360, 45) if nm != "판" else ():
                fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN + FING_D / 2, a, (0.0, YK + s[0])), 32)
                lim = min(out[0], 40.0)
                if _bb_hit(fz, m, lim):
                    g = float(fz.min_gap(m, lim))
                    out = (g, nm) if g < out[0] else out
    return out, HTOP - FING_L - ZBOSS


ASM = (D0, X0R + TAN * D0, YC)                         # 앞 막대를 끼울 때: 판을 맨 아래에 두고 롤러를 틈의 가운데로


@lru_cache(None)
def assembly_path():
    """만드는 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, out = statics(), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h=1.0: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    fw, up = (0.0, 0.0, 1.0), (0.0, 1.0, 0.0)
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", slide(st["받침판"], cur, fw, 40.0)))
    cur.append(st["받침판"])
    for h in (*H_B, *H_MID):
        n = f"받침 꼬치 {h}" if h in H_B else f"가운데 꼬치 {h}"
        out.append((n, slide(st[n], cur, fw, 30.0)))
        cur.append(st[n])
    d = movers(ASM)
    out.append(("판", slide(d["판"], cur, up, 150.0)))
    cur.append(d["판"])
    b = st["앞 막대"].translate((SHIFT, 0.0, 0.0))
    unit = [b]                                                                # 앞 막대에 두 롤러를 먼저 끼워 한 덩어리로 만듦
    for q, v in (("왼쪽", -1.0), ("오른쪽", 1.0)):
        out.append((f"{q} 롤러를 막대에", slide(d[f"{q} 롤러"], unit, fw, 40.0)))
        unit.append(d[f"{q} 롤러"])
        out.append((f"{q} 통을 뒤에서", slide(d[f"{q} 통"], unit, (0.0, 0.0, -1.0), 30.0)))
        unit.append(d[f"{q} 통"])
        out.append((f"{q} 통 꼬치", slide(d[f"{q} 통 꼬치"], unit, (v, 0.0, 0.0), 40.0)))
        unit.append(d[f"{q} 통 꼬치"])
    out.append(("롤러를 끼운 앞 막대(오른쪽으로 비켜 앞에서)", max(slide(m, cur, fw, 45.0) for m in unit)))
    cur += unit[1:]
    b = st["앞 막대"]
    out.append(("앞 막대를 왼쪽으로 밀기", slide(b, cur, (1.0, 0.0, 0.0), SHIFT, 0.4)))
    cur.append(b)
    for h in H_BAR:
        out.append((f"막대 꼬치 {h}", slide(st[f"막대 꼬치 {h}"], cur, fw, 32.0)))
        cur.append(st[f"막대 꼬치 {h}"])
    return out


@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
plate_make = lru_cache(None)(lambda: _flat(plate_asm()))
bar_make = lru_cache(None)(lambda: _flat(bar_asm()))
roller_make = lru_cache(None)(lambda: _flat(roller_local().rotate((180.0, 0.0, 0.0))))
drum_make = lru_cache(None)(lambda: _flat(drum_local().rotate((180.0, 0.0, 0.0))))

PARTS = [
    dict(file="252-base.stl", label="받침판(레일과 갈고리가 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 레일과 갈고리가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="252-plate.stl", label="움직이는 판(손잡이가 한 몸)", count=1, make=plate_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="252-bar.stl", label="앞 막대", count=1, make=bar_make, pose="평평한 뒷면을 바닥에 놓고 두 줄로 솟은 살이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="252-roller.stl", label="롤러(축이 한 몸)", count=2, make=roller_make, pose="원판의 넓은 앞면을 바닥에 놓고 축이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="252-drum.stl", label="롤러 통", count=2, make=drum_make, pose="납작한 면을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_MID, count=len(H_MID), use="가운데 받침 꼬치(움직이는 판 뒤에 숨어요)", at=list(H_MID)),
    dict(len=SK_BAR, count=len(H_BAR), use="막대 꼬치(앞 막대가 옆으로 못 가게 막아요)", at=list(H_BAR)),
    dict(len=SK_CR, count=2, use="통 꼬치(롤러 통을 축에 붙들어요)", at=["왼쪽 통", "오른쪽 통"]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생 글 ═════════════════
_n = {}
for _q in SKEWERS:
    _n[_q["len"]] = _n.get(_q["len"], 0) + _q["count"]
CUT_TXT = ", ".join(f"{a} mm {b}개" for a, b in sorted(_n.items()))
GO_MM, LOST_MM, SHIFT_MM = 28.6, 4.6, 23              # 판이 오르내리는 온 거리, 방향을 바꿀 때 노는 거리, 앞 막대를 비켜 끼우는 거리(검사에서 맞는지 봄)

GUIDE = dict(
    principle="두 롤러를 늘 똑같은 거리만큼 벌리고 오므리는 장치예요. 롤러마다 홈 두 개에 함께 끼어 있어요. 하나는 가로로 난 홈이에요. 이 홈은 안 움직여요. "
              "다른 하나는 움직이는 판에 비스듬히 난 홈이에요. 롤러는 두 홈이 겹치는 자리에만 있을 수 있어요. 판을 올리면 두 홈이 겹치는 자리가 바깥으로 옮겨 가요. "
              "그래서 두 롤러가 양옆으로 벌어져요. 판을 내리면 다시 오므라들어요. 두 홈의 기울기가 똑같아서 두 롤러는 늘 같은 거리만큼 움직여요. 판이 10 mm 움직일 때 롤러는 4 mm씩 움직여요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 레일이 앞을 보게 뒤판에 대요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 꽂아요. {SK_MID} mm 꼬치 {len(H_MID)}개는 {', '.join(H_MID)} 구멍에 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요. {SK_MID} mm 꼬치는 받침판 앞으로 튀어나오면 안 돼요.",
        "움직이는 판을 손잡이가 앞을 보게 들고, 두 레일의 위 끝에 끼워 끝까지 내려요. 위아래로 가볍게 움직여야 해요. 뻑뻑하면 레일을 사포로 문질러요.",
        f"롤러 2개의 축을 앞 막대의 긴 홈에 앞에서 넣어요. 막대의 살이 솟은 쪽이 앞이에요. 막대 뒤로 나온 축에 롤러 통을 하나씩 끼워요. 뻑뻑하면 통의 가운데 구멍을 사포로 문질러요. 통의 옆 구멍을 축의 옆 홈과 맞춰요. {SK_CR} mm 꼬치 2개를 옆 구멍에 하나씩 끝까지 넣어요. 꼬치가 통 밖으로 나오면 안 돼요.",
        f"판을 맨 아래에 두어요. 막대를 오른쪽으로 {SHIFT_MM} mm쯤 비켜 들어요. 두 롤러 통을 비스듬한 홈에 하나씩 넣어요. 축의 가는 끝은 뒤쪽 가로 홈에 넣어요. 막대가 받침판에 닿으면 왼쪽으로 {SHIFT_MM} mm쯤 밀어요. 막대의 네 발이 갈고리 밑으로 들어가요.",
        f"앞 막대의 양 끝 구멍이 {', '.join(H_BAR)} 구멍과 겹치면 {SK_BAR} mm 꼬치 2개를 뒤판 뒤로 2 mm 나올 때까지 꽂아요. 막대를 옆으로 밀어도 안 움직이면 잘된 것이에요.",
        "손잡이를 잡고 판을 천천히 올렸다 내려요. 두 롤러가 똑같이 벌어졌다 오므라들어요. 움직일 때 롤러와 막대 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["판을 올리다가 방향을 바꿔 내려 보세요. 처음 얼마 동안 롤러가 가만히 있나요? 왜 그럴까요?",
         "비스듬한 홈을 더 눕히면 롤러가 움직이는 거리는 어떻게 될까요? 판을 미는 데 드는 힘은 어떻게 될까요?"],
    simplify=[
        "모델(책의 그림을 본뜬 3D 설계)보다 1.2배 크게 만들었어요. 홈과 롤러에 여유를 넉넉히 두어 손가락이 덜 끼게 하려는 것이에요. 롤러 하나가 움직이는 거리는 9.6 mm예요. 모델에서는 8 mm예요. 비율은 똑같아요.",
        f"롤러와 홈 사이에 틈이 있어요. 그래서 방향을 바꾸면 판이 {LOST_MM} mm쯤 움직인 뒤에야 롤러가 따라와요. 이만큼을 채우려고 판이 {GO_MM} mm 오르내려요. 모델의 24 mm(1.2배로 키운 값)보다 길어요.",
        "모델에는 판을 오르내리는 크랭크가 있어요. 책의 그림에는 없던 것이에요. 여기서는 크랭크를 빼고 손잡이로 직접 움직여요.",
        "모델의 가로 홈은 판 뒤에만 있어요. 여기서는 판 뒤와 앞에 하나씩 있어요. 롤러가 앞으로 기울지 않아서 홈에 안 끼어요.",
        "모델의 롤러 축은 두 홈에서 굵기가 같아요. 여기서는 비스듬한 홈 속이 지름 29 mm로 굵고 가로 홈 속은 더 가늘어요. 굵은 통이 벽에 닿으면 비탈에서 잘 안 잠겨요.",
        "모델의 부품 D는 두 팔이 벌어진 꼴이에요. 여기서는 홈 두 줄이 난 네모난 판이에요. 두 옆이 레일에 끼어서 곧게 오르내려요.",
        "모델의 막대 C는 왼쪽 받침에 붙어 있어요. 여기서는 양 끝을 받침판에 붙들었어요.",
    ],
    note="다섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "손잡이와 롤러에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
CASES = tuple((e, s) for e in (0.0, 0.3, -0.3) for s in (0, 1))
STS = (0.24, 0.12)                                     # 끼임 길의 걸음과, 반으로 줄인 걸음
JOBS = (*(f"pinch({e}, {s}, {st})" for st in STS[::-1] for e, s in CASES), "roller_locks()", "force_rows()", "plate_fem()", "stress_rows()", "anchor_pull()", "_over(0)", "_over(1)", "assembly_path()", "keep_report()", "finger_gap()", "travel()", "seen()")
SAME = (("roller_locks()", "force_rows()"), ("plate_fem()", "stress_rows()", "anchor_pull()"), ("_over(0)", "assembly_path()", "travel()"), ("_over(1)", "keep_report()", "finger_gap()", "seen()"))      # 같은 입체를 쓰는 셈은 한 파이썬이 이어서


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n206 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    one = [(j,) for j in JOBS if not any(j in g for g in SAME)]
    todo = one[:len(one) // 2] + list(SAME) + one[len(one) // 2:]
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:      # 한 번에 둘씩(컴퓨터를 다른 일에도 쓸 수 있게. 환경 변수로만 늘림)
        procs = list(ex.map(lambda g: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", f"[{', '.join(g)}]"], stdout=subprocess.PIPE, env=env), todo))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: v for g, q in zip(todo, procs) for j, v in zip(g, pickle.loads(q.stdout))}


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t.replace("-", "빼기 ")))      # noqa: E731
    x0, x1, y0, y1 = extent()
    c, key = cycle()
    hs = (*H_B, *H_MID, *H_BAR)
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in hs) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] + 1e-6 and y0 >= K.BASE_TOP - 1e-6,
        f"받침 꼬치 {'·'.join((*H_B, *H_MID))}, 막대 꼬치 {'·'.join(H_BAR)}. 한 주기 동안 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g}). 판을 레일 위로 끼우고 뺄 때만 위로 넘어감")
    tv = J["travel()"]
    a, b = tv["올릴 때"], tv["내릴 때"]
    go = [abs(a[-1][i] - b[-1][i]) for i in (1, 2)]
    slope = [(r[-1][i] - r[0][i]) / (r[-1][0] - r[0][0]) for r in (a, b) for i in (1, 2)]
    dev = max(abs(q[i] - (r[0][i] + TAN * (q[0] - r[0][0]))) for r in (a, b) for q in r for i in (1, 2))
    same = max(abs(q[1] - q[2]) for r in (a, b) for q in r)
    add("원본과 같은 움직임: 두 롤러가 실제 입체에서 원본 비율(판이 1 움직이면 0.4)과 거리대로, 서로 같게 벌어지고 오므라듦(0.3 안)", max(abs(g - ROLL0) for g in go) <= 0.3 and max(abs(s - TAN) for s in slope) < 0.01 and dev <= 0.3 and same <= 0.3,
        f"판의 홈 벽에 닿을 때까지 롤러를 옮겨 잼. 왼쪽·오른쪽이 오간 거리 {go[0]:.2f}·{go[1]:.2f}(원본 {ROLL0:.2f}, 원본의 1.2배 크기), 비율 {', '.join(f'{s:.3f}' for s in slope)}(원본 {TAN:g}), 곧은 비율에서 벗어남 {dev:.3f}, 두 롤러의 차이 {same:.3f} mm. 가운데에서 {b[-1][2]:.2f}~{a[-1][2]:.2f}(원본 {X0R:.2f}~{X0R + ROLL0:.2f}). "
        f"판은 온 거리 {D1 - D0:.1f}, 되돌아설 때마다 {2 * DEAD:.1f} 은 롤러가 가만히 있음(원본 행정 {STROKE:g})")
    lk = J["roller_locks()"]
    f = J["force_rows()"]
    lo = min(lk, key=lk.get)
    add(f"롤러가 두 홈의 비탈에서 안 잠김: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(모든 닿는 자리에 같은 마찰)", lk[lo] >= LOCK_NEED,
        f"멈춘 채 버티는 힘의 평형이 틈 안의 어느 자세에서든 있는지로 봄. 가장 작은 것 {lk[lo]:.3f}(윤곽 {lo[0]:g}, 앞 막대가 앞으로 {lo[1]:g}, 판이 뒤로 {lo[2]:.2f} mm 논 때). " + ", ".join(f"({k[0]:g}, {k[1]:g}, {k[2]:.2f}) {v:.2f}" for k, v in lk.items()) + ". 올릴 때와 내릴 때는 위아래가 같은 꼴이라 값이 같음")
    add(f"판이 레일에서 안 잠김: 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이의 가운데와 끝, 곧게와 15도 비스듬히)", min(f["slide"].values()) >= LOCK_NEED, ", ".join(f"손잡이 {z} {t:.0f}도 {v:.2f}" for (z, t), v in f["slide"].items()) + ". 판의 높이 다섯, 올릴 때와 내릴 때, 윤곽이 0.3 크거나 작을 때")
    hn = f["hand"]
    add("손 힘: 한 롤러의 맨 앞 끝에 1 뉴턴의 짐이 걸려도 마찰 0.5 에서 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", hn[0.5][1] <= 6.67,
        "판의 무게(속까지 꽉 찬 것으로)를 이기며 올릴 때. 가운데를 곧게, 가장 나쁘게, 두 롤러에 1 뉴턴씩 걸리고 가장 나쁘게: " + "; ".join(f"마찰 {m:g} 에서 {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for m, v in hn.items()) + f" 뉴턴. 짐이 롤러를 기울이는 것과, 롤러가 판을 옆으로 되미는 힘(마찰 0.5 에서 {side_push(0.5):.1f} 뉴턴)까지 넣음. 두 롤러에 함께 거는 것은 참고로만 적음")
    a, b = J["_over(0)"], J["_over(1)"]
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(한 주기, 롤러를 손으로 틈의 두 끝까지 민 자세까지)", vo <= TOL_V, f"{a[2] + b[2]}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}")
    rm, rib = room()
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6 and rib > 0.2, ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + f" mm. 롤러가 가로 홈의 벽에 붙어도 원판과 막대의 살 사이 {rib:.2f} mm(크게 뽑히면 홈의 틈도 함께 줄어 그대로 남음)")
    kp = J["keep_report()"]
    add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v > 0.3 and z <= 1.5 for z, v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {z:.2f} mm·{v:.1f} 세제곱 mm" for k, (z, v) in kp.items()))
    sr = J["stress_rows()"]
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        "손잡이·판의 귀퉁이·원판의 둘레를 26방향으로 밀고 당길 때, 판을 두 멈춤에 닿은 채 더 밀 때, 홈의 끝에서 롤러를 옆으로 밀 때. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = J["anchor_pull()"]
    add(f"받침 꼬치 {len(H_B) + len(H_MID)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    (fg, who), own = J["finger_gap()"]
    add(f"손잡이: 앞 끝 60 mm 이내, 굵기 {2 * KN:g} mm, 손가락(지름 16, 끝 15 mm)이 다른 부품과 {FING_NEED:.1f} mm 이상", HTOP <= 60.0 and fg >= FING_NEED and own >= -1e-9,
        f"앞 끝 {HTOP:g}, 가장 가까운 것 {who or '없음'} {fg:.1f} mm, 판의 앞면은 손가락 끝에서 {own:.1f} mm 뒤. 판은 손잡이와 한 몸이라 끼일 일이 없음")
    pq, rise = [], 0.0
    for e in (0.0, 0.3, -0.3):
        two = ({}, {})
        for a, s in CASES:
            for o, d1, d2 in zip(two, J[f"pinch({a}, {s}, {STS[0]})"], J[f"pinch({a}, {s}, {STS[1]})"]) if a == e else ():
                rise = max(rise, max(v[0] for v in d2.values()) - max(v[0] for v in d1.values()))
                for k, v in (*d1.items(), *d2.items()):
                    if v[0] > o.get(k, (0.0,))[0]:
                        o[k] = v
        pq.append(two)
    top = lambda d: max(d.items(), key=lambda t: t[1][0])                     # noqa: E731
    say = lambda t: f"{t[0][0]}~{t[0][1]} {t[1][0]:.1f} 뉴턴(벌어진 각 {t[1][1]:.0f}도, {t[1][4]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for t in pq for d in t for v in d.values()) and rise < 0.5,
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(t[0])) for n, t in zip(nms, pq)) + ". 가는 손가락: " + "; ".join(n + say(top(t[1])) for n, t in zip(nms, pq)) + f". 판을 손잡이로 올리고 내리는 길(되돌아서는 자리를 걸쳐 두 바퀴)과, 판의 높이 아홉에서 롤러를 손으로 틈만큼 미는 길을 모두 봄. 판이 레일 틈만큼 옆으로 밀린 자리도 봄. 걸음을 {STS[0]:g} 에서 {STS[1]:g} mm 로 반으로 줄이면 가장 센 값이 {rise:.2f} 뉴턴 오름. 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음")
    sn = J["seen()"]
    add("요점이 앞에서 보임: 롤러, 비스듬한 홈, 가로 홈이 저마다 한 주기 평균 50퍼센트 이상", min(v[0] for v in sn.values()) >= 0.5, ", ".join(f"{k} 평균 {100 * v[0]:.0f}(가장 적을 때 {100 * v[1]:.0f})퍼센트" for k, v in sn.items()) + ". 롤러가 제 홈을 가리는 것까지 가린 것으로 셈")
    pt = J["assembly_path()"]
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩(앞 막대를 옆으로 밀 때는 0.4 mm 씩) 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm" + "".join(f", {k} {v:.3f}" for k, v in pt if v > TOL_V))
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90))
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치와 막대 꼬치는 뒤판 뒤로 2 mm, 가운데 받침 꼬치는 판에 안 닿음", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and SK_BACK + SK_MID <= Z_BASE and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    txt = " ".join(GUIDE["simplify"])
    add("학생 글의 거리가 셈과 같음", abs(D1 - D0 - GO_MM) < 0.1 and abs(2 * DEAD - LOST_MM) < 0.1 and abs(SHIFT - SHIFT_MM) < 0.6 and abs(ROLL0 - 9.6) < 1e-6 and abs(ROLL0 / SC * 50 - 8) < 1e-6 and "9.6 mm예요" in txt and "8 mm예요" in txt and abs(TAN - 0.4) < 1e-9 and RD == 14.5 and STROKE == 24.0,
        f"판이 오르내리는 거리 {D1 - D0:.1f}, 되돌아설 때 노는 거리 {2 * DEAD:.1f}, 롤러가 옮겨 가는 거리 {ROLL0:.1f}(모델 {ROLL0 / SC * 50:.1f}), 앞 막대를 비켜 끼우는 거리 {SHIFT:.1f}, 굵은 통의 지름 {2 * RD:g} mm")
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt_ = _watertight(m)
        ok = ok and wt_ and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt_ else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    T = GUIDE["steps"]
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", T[0]))
    by = {}
    for t_ in T[1:]:
        for a, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            by[int(a)] = by.get(int(a), 0) + int(b)
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted(_n.items()) == sorted(by.items()) and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == [*H_B, *H_MID] and re.findall(r"\b[A-U]\d+\b", T[5]) == list(H_BAR)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {by}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "레일": ("#fdba74", "#b45309"), "판": ("#93c5fd", "#1e40af"), "판의 두꺼운 곳": ("#60a5fa", "#1e40af"), "손잡이": ("#3b82f6", "#1e3a8a"), "앞 막대": ("#d1d5db", "#374151"), "막대의 살": ("#9ca3af", "#374151"), "통": ("#86efac", "#15803d"), "롤러": ("#fde047", "#a16207"), "롤러의 테": ("#facc15", "#a16207")}


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


@lru_cache(None)
def flat_of(k):
    """앞에서 본 윤곽(제 좌표)"""
    return front_proj({"받침판": base_asm, "판": plate_asm, "앞 막대": bar_asm, "통": drum_local, "롤러": roller_local}[k]())


def base_lines():
    """앞에서 본 레일과 갈고리"""
    return [both(box(XR + GAP, Y0B, XB, Y1B)), *[both(box(FX[0] - 2.0, YC + a, XB, YC + b)) for a, b in ((H1 + GC, 30.0), (-30.0, -H1 - GC))]]


def bar_ribs():
    return [box(-XB, YC + RIB, XB, YC + H1), box(-XB, YC - H1, XB, YC - RIB)]


def plate_marks(d):
    return [affinity.translate(g, 0.0, d) for g in (rib_plan(), boss_plan(), stop_plan(), circ(KN, (0.0, YK)))]


def rollers(s, g):
    """두 롤러의 자리에 놓은 윤곽"""
    d, x, y = s
    return [affinity.translate(g, q * x, y) for q in (-1.0, 1.0)]


def _paint(f, s, front, op=0.95):
    d = all_solids(s)
    if not front:
        for k, c, o in (("받침판", "받침판", op), ("판", "판", op), ("오른쪽 통", "통", op), ("앞 막대", "앞 막대", 0.45), ("오른쪽 롤러", "롤러", 0.7), ("오른쪽 통 꼬치", None, op), (f"막대 꼬치 {H_BAR[1]}", None, op)):
            f.path(side_proj(d[k]), *(COL[c] if c else SKC), 0.9, o)
        return
    f.path(flat_of("받침판"), *COL["받침판"], 0.9, op)
    for g in base_lines():
        f.path(g, *COL["레일"], 0.9, op)
    for h in (*H_B, *H_MID):
        f.path(circ(SKR, K.hole(h)), *SKC, 0.9, op)
    f.path(affinity.translate(flat_of("판"), 0.0, s[0]), *COL["판"], 0.9, op)
    for g, c in zip(plate_marks(s[0]), ("판의 두꺼운 곳", "판의 두꺼운 곳", "판의 두꺼운 곳", "손잡이")):
        f.path(g, *COL[c], 0.9, op)
    for g in rollers(s, flat_of("통")):
        f.path(g, *COL["통"], 0.9, op)
    f.path(flat_of("앞 막대"), *COL["앞 막대"], 0.9, op)
    for g in bar_ribs():
        f.path(g, *COL["막대의 살"], 0.9, op)
    for h in H_BAR:
        f.path(circ(SKR, K.hole(h)), *SKC, 0.9, op)
    for g in rollers(s, circ(RIM)):
        f.path(g, *COL["롤러의 테"], 0.9, op)
    for g in rollers(s, circ(RIM - 0.8).difference(circ(RB))):
        f.path(g, *COL["롤러"], 0.9, op)



def loop_graph(f, x0, y0, w, h, up, down, xmax, ymax, xlab, ylab):
    """오간 길(가로 xlab, 세로 ylab)을 올릴 때와 내릴 때로 나눠 그린 그래프"""
    if xmax <= 0 or ymax <= 0:
        raise ValueError(
            f"xmax and ymax must be positive, got xmax={xmax}, ymax={ymax}"
        )

    def px(x):
        # 가로 값을 그림 자리로
        return x0 + w * (x / xmax)

    def py(y):
        # 세로 값을 그림 자리로(위가 큰 값)
        return y0 + h - h * (y / ymax)

    def pts(seq):
        # 이은 줄의 점들
        return ' '.join(f'{px(p[0]):.2f},{py(p[1]):.2f}' for p in seq)

    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#cbd5e1"/>')

    # 세로 눈금 5 마다
    for t in range(0, int(xmax) + 1, 5):
        X = px(t)
        f.raw(f'<line x1="{X:.2f}" y1="{y0}" x2="{X:.2f}" y2="{y0 + h}" stroke="#e2e8f0"/>')
        f.text(X, y0 + h + 16, str(t), 's', 'middle', px=True)

    # 가로 눈금 2 마다
    for t in range(0, int(ymax) + 1, 2):
        Y = py(t)
        f.raw(f'<line x1="{x0}" y1="{Y:.2f}" x2="{x0 + w}" y2="{Y:.2f}" stroke="#e2e8f0"/>')
        f.text(x0 - 8, Y + 4, str(t), 's', 'end', px=True)

    # 올릴 때는 파란 이은 줄, 내릴 때는 빨간 끊은 줄
    f.raw(f'<polyline points="{pts(up)}" fill="none" stroke="#1e40af" stroke-width="2.4"/>')
    f.raw(f'<polyline points="{pts(down)}" fill="none" stroke="#b91c1c" stroke-width="2.4" stroke-dasharray="6,4"/>')

    # 축 이름
    f.text(x0 + w / 2, y0 + h + 34, xlab, 's', 'middle', px=True)
    f.text(x0, y0 - 10, ylab, 's', 'start', px=True)

    # 줄의 뜻
    legend = [('#1e40af', '', '올릴 때'), ('#b91c1c', '6,4', '내릴 때')]
    for i, (color, dash, label) in enumerate(legend):
        yy = y0 + h + 52 + i * 16
        dash_attr = f' stroke-dasharray="{dash}"' if dash else ''
        f.raw(f'<line x1="{x0}" y1="{yy}" x2="{x0 + 24}" y2="{yy}" stroke="{color}" stroke-width="2.4"{dash_attr}/>')
        f.text(x0 + 30, yy + 4, label, 's', 'start', px=True)


def phase_panels(f, x0, y0, w, gap, s, frames, cols, caps):
    """네 순간을 작은 그림 넷으로 나란히"""
    if len(caps) != len(frames):
        raise ValueError(
            f"caps length {len(caps)} does not match frames length {len(frames)}"
        )
    for i, frame in enumerate(frames):
        x = x0 + i * (w + gap)
        geom = f'x="{x}" y="{y0}" width="{w}" height="{w}" rx="14"'
        f.raw(f'<rect {geom} fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<clipPath id="ph{i}"><rect {geom}/></clipPath>')
        f.raw(f'<g clip-path="url(#ph{i})">')
        f.at(x + 0.47 * w, y0 + 0.66 * w, s)
        for name, shape in frame.items():
            if name not in cols:
                raise KeyError(
                    f"Frame key '{name}' (panel {i}) missing from cols"
                )
            fill, stroke = cols[name]
            f.path(shape, fill, stroke, 0.8, 0.95)
        f.raw('</g>')
        # Redraw border on top so the clipped geometry never covers the frame
        f.raw(f'<rect {geom} fill="none" stroke="#cbd5e1"/>')
        cx = x + w / 2
        for j, line in enumerate(caps[i]):
            f.text(cx, y0 + w + 18 + 16 * j, line, 's', 'middle', px=True)


def small(s):
    """작은 그림 하나에 그릴 윤곽(원판을 뺀 모습: 심이 두 홈이 겹친 자리에 있음)"""
    g = {"판": affinity.translate(plate_plan(), 0.0, s[0]), "손잡이": affinity.translate(circ(KN), 0.0, YK + s[0]), "통": unary_union(rollers(s, circ(RD))), "앞 막대": box(-XB, YC - H1, XB, YC + H1).difference(bar_slot()), "목": unary_union(rollers(s, circ(RN)))}
    return {k: affinity.translate(q, 6.0, -71.0) for k, q in g.items()}       # 작은 그림의 가운데로


def draw_assembly():
    f = K.Fig(1400, 1080)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 손잡이로 판을 올리는 모습이에요. 두 롤러가 똑같이 벌어지고 있어요", "s", "start", px=True)
    f.at(390, 630, 2.9)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    c, key = cycle()
    s = c[key["중간"]]
    _paint(f, s, True)
    d, x, y = s
    f.label(2.0, YK + d, 26, 14, "손잡이", "start")
    f.label(-x, y, -26, 185, "롤러", "end")
    f.label(x, y, 26, 185, "롤러", "start")
    f.label(-54.0, YC + 1.0, -70, 185, "가로 홈(앞 막대)", "end")
    f.label(slot_x(75.0), 75.0 + d, 70, 185, "비스듬한 홈(움직이는 판)", "start")
    f.label(-80.0, 50.0, -70, 14, "레일(받침판)", "end")
    f.text(780, 86, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 630, 2.9)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, s, False, 0.85)
    f.label(HTOP - 3, YK + d, 48, 42, "손잡이", "start")
    f.label(ZP1 - 1.0, 90.0 + d, 48, 84, "움직이는 판", "start")
    f.label(ZW1 - 1.5, YC + 4.0, 48, 136, "롤러", "start")
    f.label(ZC1 + 6.0, YC + H1 - 1.5, 48, 164, "앞 막대", "start")
    n = key["가장 벌어짐"]
    m = key["오므라들기 시작"]
    full = [(q[0] - D0, q[1] - X0R) for q in c]
    f.text(1090, 230, "판과 롤러의 움직임(mm)", "t", "start", px=True)
    loop_graph(f, 1120, 285, 240, 190, [(0.0, 0.0), *full[:n + 1]], [full[n], *full[m:key["가장 오므라듦"] + 1]], 30, 10, "판이 올라온 거리", "롤러 하나가 벌어진 거리")
    cols = {"판": COL["판"], "손잡이": COL["손잡이"], "통": COL["통"], "앞 막대": COL["앞 막대"], "목": ("#22c55e", "#15803d")}
    lo, hi = key["가장 오므라듦"], key["가장 벌어짐"]
    phase_panels(f, 50, 700, 280, 50, 1.45, [small(c[i]) for i in (lo, key["중간"], hi, (m + lo) // 2)], cols,
                 [["판이 맨 아래에 있어요.", "두 롤러가 가까이 있어요"], ["판을 올려요.", "두 홈이 겹친 자리가 바깥으로 가요"], ["판이 맨 위에 있어요.", "두 롤러가 가장 멀어요"], ["판을 내려요.", "두 롤러가 다시 가까워져요"]])
    K.notes(f, 1048, ["● 작은 그림은 롤러의 원판을 뺀 모습이에요. 초록 동그라미가 두 홈에 함께 끼인 롤러의 통과 축이에요. ● 뒤에서 앞으로: 받침판, 움직이는 판, 앞 막대, 롤러의 원판 차례예요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 930)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, S, cx, cy, title, lines=(), step=2.0):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, step):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 2.2, 240, 270, "받침판", [f"세로 {Y1B - Y0B:.0f}, 높이 {ZHK:.0f}", "가운데 위에 뒤쪽 가로 홈이 있어요"], 4.0)
    show(plate_make(), 2.2, 660, 270, "움직이는 판", [f"세로 {YT - YB:.0f}, 높이 {HTOP - ZP0:.0f}", f"비스듬한 홈의 너비 {2 * (RD + GC):.0f}"], 6.0)
    show(bar_make(), 2.2, 1120, 270, "앞 막대", [f"세로 {2 * FOOT:.0f}, 높이 {ZRIB - ZC0:.0f}", "긴 홈에 두 롤러의 축이 끼어요"], 6.0)
    show(roller_make(), 3.4, 170, 650, "롤러(2개)", [f"높이 {ZW1 - Z_ST:.0f}, 축의 지름 {2 * RN:.1f}"], 3.0)
    show(drum_make(), 3.4, 400, 650, "롤러 통(2개)", [f"높이 {ZT1 - ZT0:.0f}, 가운데 구멍 {2 * (RN + FITG):.1f}"], 3.0)
    # 롤러를 옆에서 자른 모습
    g.at(720, 650, 4.0)
    g.text(720, 650 - 22 * 4.0 - 12, "롤러를 세로로 자른 모습(왼쪽 뒤, 오른쪽 앞)", "t", "middle", px=True)
    cut = lambda m: K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), 0.0)            # noqa: E731
    sl = lambda m: affinity.translate(cut(m), -20.0, 0.0)      # noqa: E731
    mv = {k: m for k, m in movers((0.0, 0.0, 0.0)).items() if k.startswith("오른쪽")}
    win = mf.Manifold.cube((200.0, 44.0, 60.0)).translate((-100.0, YC - 22.0, 0.0))
    for m, k in ((base_asm(), "받침판"), (plate_asm().translate((-slot_x(YC), 0.0, 0.0)), "판"), (bar_asm(), "앞 막대")):
        g.path(sl((m ^ win).translate((0.0, -YC, 0.0))), *COL[k], 1.0, 0.95)
    for k, m in mv.items():
        g.path(sl(m), *(SKC if "꼬치" in k else COL["롤러" if "롤러" in k else "통"]), 1.0, 0.95)
    g.text(720, 650 + 22 * 4.0 + 20, "노란 롤러의 축이 뒤쪽 가로 홈, 비스듬한 홈, 앞 막대의 가로 홈을 차례로 지나가요", "s", "middle", px=True)
    # 위에서 본 단면
    g.at(1130, 690, 2.2)
    g.text(1130, 580, "위에서 본 단면(레일과 움직이는 판, 위가 앞)", "t", "middle", px=True)
    for m, k in ((base_asm(), "받침판"), (plate_asm(), "판")):
        q = K.D.man_slice(m.rotate((90.0, 0.0, 0.0)), 60.0)
        g.path(affinity.scale(q, 1.0, -1.0, origin=(0, 0)), *COL[k], 1.0, 0.95)
    K.notes(g, 880, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, hs = GUIDE["steps"], [*H_B, *H_MID]
    c, key = cycle()
    mid = c[key["중간"]]
    base = [flat_of("받침판"), *base_lines()]
    pl = lambda d: [affinity.translate(flat_of("판"), 0.0, d), *plate_marks(d)]      # noqa: E731
    co = lambda s: rollers(s, circ(RD)) + rollers(s, circ(RN))          # noqa: E731
    di = lambda s: rollers(s, circ(RIM)) + rollers(s, circ(RB))      # noqa: E731
    br = lambda dx: [affinity.translate(g, dx, 0.0) for g in (flat_of("앞 막대"), *bar_ribs())]      # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_BASE, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=pl(D0), old=base, sk_old=hs, arrows=[(-45.0, 172.0, -45.0, 150.0), (45.0, 172.0, 45.0, 150.0)]),
        dict(cap=T[3], new=[affinity.translate(q, -SHIFT, 0.0) for q in br(SHIFT) + di(ASM) + co(ASM)]),
        dict(cap=T[4], new=br(SHIFT) + di(ASM), old=base + pl(D0), arrows=[(80.0, 88.0, 55.0, 88.0)]),
        dict(cap=T[5], old=base + pl(D0) + br(0.0) + di(ASM), sk=list(H_BAR)),
        dict(cap=T[6], old=base + pl(mid[0]) + br(0.0) + di(mid), sk_old=list(H_BAR), arrows=[(16.0, YK + mid[0] - 10.0, 16.0, YK + mid[0] + 12.0), (mid[1] + 18.0, YC, mid[1] + 34.0, YC), (-mid[1] - 18.0, YC, -mid[1] - 34.0, YC)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st = GUIDE["steps"], statics()
    mv = movers(ASM)
    pr = lambda f_, m: dict(kind="print", file=f"252-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    lr = ("왼쪽", "오른쪽")
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B), *(sk(SK_MID, h, st[f"가운데 꼬치 {h}"]) for h in H_MID)]),
        dict(text=T[2], add=[pr("plate", mv["판"])]),
        dict(text=T[3], add=[pr("bar", st["앞 막대"]), *(q for k in lr for q in (pr("roller", mv[f"{k} 롤러"]), pr("drum", mv[f"{k} 통"]), sk(SK_CR, f"{k} 통", mv[f"{k} 통 꼬치"])))]),
        dict(text=T[4], add=[]),
        dict(text=T[5], add=[sk(SK_BAR, h, st[f"막대 꼬치 {h}"]) for h in H_BAR]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
