# 284 톱기계 이송 장치 — 출력만으로 만들기
# 아래 돌림판(크랭크)이 긴 연결 막대로 벨 크랭크의 긴 가로 팔을 들었다 내리면, 짧은 세로 팔에 건 굽은 걸쇠가 톱니 바퀴(이 24)를
# 한 바퀴에 한 톱니씩 시계로 밀고, 왼쪽 멈춤쇠가 거꾸로 못 돌게 해요. 바퀴 뒤의 피니언이 수레의 랙을 밀어 수레가 조금씩 나아가요.
# 원본: src/mm507/models/m284.ts, 설계표 docs/mm507-sheets/284.md. 원본과 다른 것은 GUIDE["simplify"].
# 되돌리기: 설계표의 「걸쇠와 멈춤쇠를 들고」 대신, 바퀴 손잡이를 앞으로 당겨 바퀴와 피니언을 떼고(맞물림 돌기 넷) 수레를 밀어 되돌림.
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 도, 반시계가 +. th = 돌림판이 처음 자리에서 돈 각, psi = 톱니 바퀴 각.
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

NO = 284
NAME = "톱기계 이송 장치"
MODEL = "m284"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_W, H_A, H_D = "F6", "D12", "A7"                       # 바퀴 축, 벨 크랭크 받침점 a, 멈춤쇠 핀
H_CR = "O4"                                             # 돌림판 축(덮개가 받침. 뒤판에는 꼬치가 없음)
H_G = ["J9", "Q9"]                                      # 수레를 거는 꼬치
H_PEG = ["B2", "B14", "H2", "H15", "K2", "K15", "R2", "R6", "R12", "R15"]         # 덮개를 붙드는 꼬치
W, A, HD, CR = K.hole(H_W), K.hole(H_A), K.hole(H_D), K.hole(H_CR)
LH, LV, RC = 110.0, 26.5, 22.5                          # 벨 크랭크 가로 팔, 세로 팔, 돌림 반지름
LR = A[1] - CR[1]                                       # 연결 막대(핀 사이) 80
NT, PIT = 24, 15.0                                      # 톱니 수와 한 칸
RO, RR, RN = 27.5, 23.0, 1.0                            # 이끝, 골, 걸쇠 코 반지름
A0 = 70.0                                               # 걸쇠가 다 민 자리의 골 각(설계표 45도는 이 힘이 걸쇠를 들어 올리는 쪽이라 바꿈)
J_D = 4                                                 # 멈춤쇠가 앉는 골: A0 + 4칸 = 130도
W_CAT = 9.0                                             # 걸쇠 팔 폭
D_PLAY = 0.8                                            # 멈춤쇠 코와 골 사이의 놀음(도)
MOD, ZP = 2.0, 16                                       # 피니언 모듈과 이 수
RP = MOD * ZP / 2                                       # 16
Y_PITCH = W[1] + RP                                     # 랙 피치선 86
BL = 0.2                                                # 피니언 이 두께에서 뺀 틈

# ═════════════════ 앞뒤 ═════════════════
Z_C = (0.6, 10.6)                                       # 수레와 랙, 피니언
Z_RG = (10.8, 12.8)                                     # 피니언을 붙드는 고리
Z_DOG = 17.2                                            # 맞물림 돌기 끝
Z_R = (13.0, 18.0)                                      # 톱니 바퀴
PULL = 6.0                                              # 손잡이를 당기는 거리(돌기가 빠짐)
Z_P = (12.2, 23.8)                                      # 걸쇠, 멈춤쇠
Z_ROD = (18.0, 23.0)                                    # 연결 막대
Z_BC = (25.0, 31.0)                                     # 벨 크랭크, 돌림판
Z0, Z1 = 33.0, 39.0                                     # 덮개 앞판
Z_HEX = 25.2                                            # 톱니 바퀴 육각 돌기 끝
Z_KN = (39.6, 52.0)                                     # 손잡이
R_KW, R_KC = 13.0, 15.0                                 # 바퀴 손잡이, 돌림 손잡이 반지름
TUBE_R, HOLE_W = 8.6, 9.0                               # 바퀴 손잡이 통, 덮개 구멍
AX_R, AX_FLAT, AX_HOLE = 7.5, 6.0, 7.75                 # 돌림 축(D 모양), 덮개 구멍
DOG_R, DOG_D, DOGH_D = 9.0, 4.4, 5.0

SK_BIG, SK_W, SK_G, SK_CT, SK_PIN = 45, 35, 20, 20, 15
CAT_Z = (Z_BC[1] - SK_CT, Z_BC[1])                      # 11 에서 31
PIN_Z = (Z_BC[1] - SK_PIN, Z_BC[1])                     # 16 에서 31

# ═════════════════ 덮개, 수레 ═════════════════
CX0, CX1, CY0, CY1, WT = -110.0, 76.4, 12.0, 170.0, 2.4
POST_R = 5.0
SLOT_W, RIB, TIE, TIE_L = 6.0, 2.1, 2.1, 48.0
CAR_X0, CAR_X1, CAR_Y0, CAR_Y1 = -94.0, 134.0, Y_PITCH + 1.25 * MOD, 110.0
TAB = (134.0, 146.0, CAR_Y0, 118.0, 16.0)                # 수레 손잡이: x0, x1, y0, y1, 앞 끝 z
X_MAX = 46.0                                            # 긴 홈 끝(수레가 멈추는 곳)
RACK_X = (W[0] - 42.0, W[0] + 7.0)                      # 랙 이가 있는 구간(제 좌표)
REVS = 8


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def ring_solid(p, z0, z1):
    return cyl(K.RING_OD / 2, z0, z1, p) - cyl(K.RING_D / 2, z0 - 1, z1 + 1, p)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def ang(a, b):
    return math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))


def xsec_rot(m, deg, c):
    return m.rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


# ═════════════════ 운동 ═════════════════
def crank_pin(chi):
    return pol(RC, chi, CR)


def lam_of(chi):
    """벨 크랭크 각(가로 팔이 수평일 때 0): 두 원의 교점 가운데 x 가 큰 쪽"""
    p = crank_pin(chi)
    dx, dy = p[0] - A[0], p[1] - A[1]
    d = math.hypot(dx, dy)
    x = (LH * LH - LR * LR + d * d) / (2 * d)
    h = math.sqrt(LH * LH - x * x)
    m = (A[0] + x * dx / d, A[1] + x * dy / d)
    s = [(m[0] - h * dy / d, m[1] + h * dx / d), (m[0] + h * dy / d, m[1] - h * dx / d)]
    e = max(s, key=lambda q: q[0])
    return ang(A, e)


def _extreme(f, lo, hi):
    for _ in range(80):
        a, b = lo + (hi - lo) / 3, hi - (hi - lo) / 3
        lo, hi = (a, hi) if f(a) < f(b) else (lo, b)
    return (lo + hi) / 2


_G = np.arange(0.0, 360.0, 2.0)
_c1 = float(max(_G, key=lam_of))
CHI0 = _extreme(lam_of, _c1 - 3.0, _c1 + 3.0) % 360.0                       # 벨 크랭크가 가장 올라간 때(다 민 때)
_c2 = float(min(_G, key=lam_of))
F_MIN = (_extreme(lambda c: -lam_of(c), _c2 - 3.0, _c2 + 3.0) - CHI0) % 360.0   # 그로부터 가장 내려간 때까지 돈 각


def e_pin(lam):
    return pol(LH, lam, A)


def k_pin(lam):
    """세로 팔 끝(걸쇠 핀)"""
    return (A[0] + LV * math.sin(lam * DEG), A[1] - LV * math.cos(lam * DEG))


def seat():
    """코 원이 곧은 면(골 각 0)과 비탈에 함께 닿는 가운데(골 각에서 잰 반지름, 각)"""
    n_, e = (0.0, 1.0), RN + 0.02
    a, b = (RR, 0.0), pol(RO, PIT)
    d = (b[0] - a[0], b[1] - a[1])
    L = math.hypot(*d)
    lo, hi = RR - 1.0, RO + 3.0
    for _ in range(48):
        t = (lo + hi) / 2
        c = (t, e * n_[1])
        out = ((c[0] - a[0]) * d[1] - (c[1] - a[1]) * d[0]) / L      # 비탈의 바깥쪽 거리
        lo, hi = (t, hi) if out < e else (lo, t)
    return math.hypot(lo, e), math.degrees(math.atan2(e, lo))


RS, DS = seat()


def nose_at(corner):
    return pol(RS, corner + DS, W)


LAM1 = lam_of(CHI0)
LAM0 = lam_of(CHI0 + F_MIN)
LC = math.dist(k_pin(LAM1), nose_at(A0))                # 걸쇠 핀에서 코까지


def corner_of(Kp):
    """코가 걸쇠 핀에서 LC 인 골 각"""
    lo, hi = A0 - 12.0, A0 + 60.0
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if math.dist(Kp, nose_at(m)) > LC else (lo, m)
    return (lo + hi) / 2


STROKE = corner_of(k_pin(LAM0)) - A0


def psi_of(th):
    k = math.floor(th / 360.0 + 1e-12)
    f = th - 360.0 * k
    if f <= F_MIN:
        return -PIT * k
    a = corner_of(k_pin(lam_of(CHI0 + f)))
    return -PIT * k - max(0.0, A0 + PIT - a)


def pushing(th):
    f = th % 360.0
    return f > F_MIN and corner_of(k_pin(lam_of(CHI0 + f))) < A0 + PIT


def car_x(psi):
    return -RP * psi * DEG


# ═════════════════ 걸쇠, 멈춤쇠 ═════════════════
K_REF = k_pin(LAM1)
NOSE_C = nose_at(A0)
KNEE_C = pol(36.0, 80.0, W)
REF_C = math.degrees(math.atan2(NOSE_C[1] - K_REF[1], NOSE_C[0] - K_REF[0]))
NOSE_D = nose_at(A0 + J_D * PIT + D_PLAY)
KNEE_D = pol(36.0, 146.0, W)


def hook(h, knee, nose, w=7.0, lump=None):
    """핀 둘레 고리, 팔, 코: 핀이 원점"""
    k, n = (knee[0] - h[0], knee[1] - h[1]), (nose[0] - h[0], nose[1] - h[1])
    extra = [circ(lump[1], (lump[0][0] - h[0], lump[0][1] - h[1]), 64)] if lump else []
    g = unary_union([*extra, circ(5.2), LineString([(0, 0), k]).buffer(w / 2, 16), unary_union([circ(3.5, k, 48), circ(RN, n, 48)]).convex_hull])
    return g.buffer(0.6, 16).buffer(-0.6, 16)


@lru_cache(None)
def catch_plan():
    return hook(K_REF, KNEE_C, NOSE_C, w=W_CAT).difference(K.turn_hole())


@lru_cache(None)
def detent_plan():
    return hook(HD, KNEE_D, NOSE_D).difference(K.turn_hole())


@lru_cache(None)
def ratchet_teeth():
    """톱니 바깥 윤곽(축이 원점, psi 0)"""
    pts = []
    for j in range(NT):
        a = A0 + PIT * j
        pts += [pol(RO, a), pol(RR, a)]
    return Polygon(pts)


def teeth_at(psi, e=0.0):
    g = ratchet_teeth()
    if e:
        g = g.buffer(e, 8)
    return put(g, psi, W)


def drop(plan, hinge, wheel, start):
    """start 자리에서 제 무게(시계 방향)로 내려가 처음 닿는 자리까지 돈 각(그린 자세 0, + 는 들림). 겹쳐 있으면 먼저 밀려 올라감"""
    shapely.prepare(wheel)

    def bad(d):
        return put(plan, d, hinge).intersection(wheel).area > 1e-3
    d = start
    if bad(d):
        for k in range(1, 33):                            # 곧은 면에 닿으면 코가 면을 타고 먼저 아래로 미끄러짐
            if not bad(start - 0.25 * k):
                d = start - 0.25 * k
                break
    while bad(d):
        d += 0.5
        if d > 45.0:
            raise RuntimeError("걸쇠가 밀려날 데가 없음")
    while d > -30.0 and not bad(d - 0.25):
        d -= 0.25
    lo, hi = d - 0.25, d                                  # lo 겹침, hi 안 겹침
    for _ in range(7):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if bad(m) else (lo, m)
    return hi


F_STEP, R_STEP = 1.0, 0.1


def _hi(xs, ys, x):
    """표의 두 칸 사이는 더 들린 쪽(겹치지 않는 쪽)"""
    i = int(np.clip(np.searchsorted(xs, x + 1e-9) - 1, 0, len(xs) - 1))
    if abs(xs[i] - x) < 1e-6:
        return float(ys[i])
    return float(max(ys[i], ys[min(i + 1, len(ys) - 1)]))


@lru_cache(None)
def catch_table():
    """돌림판 한 바퀴(1도마다)의 걸쇠 각. 다 민 자리(코가 골에 앉음)에서 이어서 풂"""
    fs = np.arange(0.0, 360.0 + F_STEP / 2, F_STEP)
    out, d = [], 0.0
    for f in fs:
        Kp = k_pin(lam_of(CHI0 + f))
        if pushing(f % 360.0):                                   # 미는 동안 코는 골 구석에 앉아 있음(골 각으로 바로 셈)
            t = nose_at(corner_of(Kp))
            d = math.degrees(math.atan2(t[1] - Kp[1], t[0] - Kp[0])) - REF_C
        else:
            d = drop(catch_plan(), Kp, teeth_at(psi_of(f % 360.0)), d)
        out.append(d)
    return fs, np.array(out)


def catch_rot(th):
    fs, ds = catch_table()
    return _hi(fs, ds, th % 360.0)


@lru_cache(None)
def detent_table():
    """바퀴가 한 칸(15도) 도는 동안의 멈춤쇠 각. 앉은 자리에서 이어서 풂"""
    rs = np.arange(0.0, PIT + R_STEP / 2, R_STEP)
    out, d = [], 0.0
    for r in rs:
        d = drop(detent_plan(), HD, teeth_at(-float(r)), d)
        out.append(d)
    return rs, np.array(out)


def detent_rot(psi):
    rs, ds = detent_table()
    r = round((-psi) % PIT, 6)
    return _hi(rs, ds, 0.0 if r > PIT - 1e-5 else r)


# ═════════════════ 평면 윤곽 ═════════════════
def carriage_plan():
    body = box(CAR_X0, CAR_Y0, CAR_X1, CAR_Y1)
    tab = box(TAB[0] - 0.5, TAB[2], TAB[1], TAB[3]).buffer(-3, 8).buffer(3, 8)
    return unary_union([body, tab, rack_teeth()])


def rack_teeth():
    p = math.pi * MOD
    tip, root = Y_PITCH - 0.75 * MOD, CAR_Y0
    half = p / 4 - 0.35                                       # 피치선에서의 이 반폭
    t = math.tan(20 * DEG)
    out, k = [], -12
    while k < 12:
        c = W[0] + p * (k + 0.5)
        k += 1
        if RACK_X[0] <= c <= RACK_X[1]:
            out.append(Polygon([(c - half - t * (root - Y_PITCH), root + 0.01), (c - half + t * (Y_PITCH - tip), tip),
                                (c + half - t * (Y_PITCH - tip), tip), (c + half + t * (root - Y_PITCH), root + 0.01)]))
    return unary_union(out)


def slot_plan():
    out = []
    for h in H_G:
        x, y = K.hole(h)
        out.append(LineString([(x - X_MAX, y), (x, y)]).buffer(K.TURN_D / 2, 32))
    return unary_union(out)


def pinion_plan():
    """피니언(축이 원점, psi 0 에서 위에 이)"""
    return K.gear(ZP, MOD, bl=BL)


def window_keep():
    keep = box(CX0 + WT + 1.6, CY0 + WT + 1.6, CX1 - WT - 1.6, CY1 - WT - 1.6)
    stop = [circ(HOLE_W + 5.6, W), circ(AX_HOLE + 5.0, CR), circ(8.0, A), circ(8.0, HD), *[circ(POST_R + 2.0, K.hole(h)) for h in H_PEG], *[t.buffer(1.5, 4) for t in post_ties()]]
    return keep.difference(unary_union(stop))


@lru_cache(None)
def windows():
    """앞판의 가로 좁은 창(폭 6), 48 mm 마다 살을 남김"""
    keep = window_keep()
    out, i, y = [], 0, CY0 + WT + 4.6
    while y < CY1 - WT - 4.0:
        g = box(CX0, y - SLOT_W / 2, CX1, y + SLOT_W / 2).intersection(keep)
        ties = [box(x - TIE / 2, y - 5, x + TIE / 2, y + 5) for x in np.arange(CX0 + (TIE_L / 2 if i % 2 else TIE_L), CX1, TIE_L)]
        g = g.difference(unary_union(ties)).buffer(-1.5, 8).buffer(1.5, 8)
        out += [q for q in getattr(g, "geoms", [g]) if q.area > 30.0]
        y += SLOT_W + RIB
        i += 1
    return tuple(out)


def foot_plan():
    return box(CX0, CY0, CX1, CY1)


def plate_plan():
    holes = [circ(HOLE_W, W), circ(AX_HOLE, CR), K.fit_hole(*A), K.fit_hole(*HD), *[K.fit_hole(*K.hole(h)) for h in H_PEG]]
    return foot_plan().buffer(-2.0, 8).buffer(2.0, 8).difference(unary_union([*windows(), *holes]))


# ═════════════════ 입체 ═════════════════
def post_ties():
    """꼬치 기둥과 가까운 벽을 잇는 혀"""
    out = []
    for h in H_PEG:
        x, y = K.hole(h)
        if x < CX0 + 20:
            out.append(box(CX0 + 0.5, y - 3, x, y + 3))
        elif x > CX1 - 20:
            out.append(box(x, y - 3, CX1 - 0.5, y + 3))
        elif y < 60:
            out.append(box(x - 3, CY0 + 0.5, x + 3, y))
        else:
            out.append(box(x - 3, y, x + 3, CY1 - 0.5))
    return out


@lru_cache(None)
def cover():
    ring = foot_plan().buffer(-2.0, 8).buffer(2.0, 8).difference(foot_plan().buffer(-WT, 8))
    posts = unary_union([circ(POST_R, K.hole(h)) for h in H_PEG])
    ties = post_ties()
    walls = K.prism(unary_union([ring, posts, *ties]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in H_PEG])), 0.0, Z0 + 0.01)
    m = walls + K.prism(plate_plan(), Z0, Z1)
    # 안쪽 받침 통: 받침점, 멈춤쇠 핀, 바퀴 손잡이 통(당김 멈춤), 돌림 축
    m += cyl(5.5, Z_BC[1] + 0.4, Z0 + 0.01, A) - cyl(K.FIT_D / 2, 0.0, Z1, A)
    m += cyl(5.5, Z_P[1] + 0.6, Z0 + 0.01, HD) - cyl(K.FIT_D / 2, 0.0, Z1, HD)
    m += cyl(11.5, Z_R[1] + PULL, Z0 + 0.01, W, 96) - cyl(HOLE_W, 0.0, Z1 + 1, W, 96)
    m += cyl(10.5, Z_BC[1] + 0.4, Z0 + 0.01, CR) - cyl(AX_HOLE, 0.0, Z1 + 1, CR, 96)
    # 수레가 나가는 틈(벽의 뒤쪽 끝에서 열려 받침 없이 뽑힘)
    m -= K.prism(box(CX1 - WT - 1.0, CAR_Y0 - 0.4, CX1 + 1.0, CAR_Y1 + 0.4), -1.0, Z_C[1] + 0.4)
    return m


@lru_cache(None)
def carriage_local():
    x0, x1, y0, y1, zt = TAB
    m = K.prism(carriage_plan().difference(slot_plan()), *Z_C)
    m += K.prism(box(x0 - 0.01, y0, x1, y1).buffer(-3, 8).buffer(3, 8), Z_C[1] - 0.01, zt)
    # 눈금 홈 넷
    for x in (-40.0, -20.0, 20.0, 40.0):
        m -= K.prism(box(x - 0.8, 105.2, x + 0.8, CAR_Y1 + 1.0), Z_C[1] - 0.8, Z_C[1] + 1.0)
    return m


@lru_cache(None)
def pinion_local():
    m = K.prism(pinion_plan(), *Z_C)
    for a in (45, 135, 225, 315):
        m += cyl(DOG_D / 2, Z_C[1] - 0.01, Z_DOG, pol(DOG_R, a), 48)
    return m - cyl(K.TURN_D / 2, -1.0, Z_DOG + 1.0)


def ratchet_holes():
    return unary_union([circ(DOGH_D / 2, pol(DOG_R, a), 48) for a in (45, 135, 225, 315)])


def ratchet_windows():
    ring = circ(19.5, n=128).difference(circ(13.7, n=128))
    spk = unary_union([affinity.rotate(box(-2.0, -25.0, 2.0, 25.0), a, origin=(0, 0)) for a in (0.0, 90.0)])
    return ring.difference(spk).difference(box(0.0, -30.0, 30.0, 0.0))          # 오른쪽 아래 창 하나는 막음(돌아가는 표시)


@lru_cache(None)
def ratchet_local():
    face = ratchet_teeth().difference(unary_union([ratchet_windows(), ratchet_holes(), K.turn_hole()]))
    m = K.prism(face, *Z_R) + K.prism(K.hex_shape(0, 0, 11.0).difference(K.turn_hole()), Z_R[1] - 0.01, Z_HEX)
    return m


@lru_cache(None)
def catch_local():
    return K.prism(catch_plan(), *Z_P)


@lru_cache(None)
def detent_local():
    return K.prism(detent_plan(), *Z_P) + (cyl(5.0, Z_C[0], Z_P[0] + 0.01) - cyl(K.TURN_D / 2, -1.0, 40.0))


def bell_plan():
    """벨 크랭크(받침점이 원점, 가로 팔 +x, 세로 팔 아래)"""
    g = unary_union([LineString([(0, 0), (LH, 0)]).buffer(6.0, 32), LineString([(0, 8.0), (0, -LV)]).buffer(5.0, 32), circ(9.0), circ(9.0, (LH, 0.0))])
    return g.buffer(3.0, 16).buffer(-3.0, 16)


def bell_holes():
    return unary_union([K.turn_hole(), K.fit_hole(LH, 0.0), K.fit_hole(0.0, -LV)])


@lru_cache(None)
def bell_local():
    m = K.prism(bell_plan().difference(bell_holes()), *Z_BC)
    return m + (cyl(6.0, Z_C[0], Z_BC[0] + 0.01) - cyl(K.TURN_D / 2, -1.0, 40.0))


def rod_plan():
    g = unary_union([circ(8.0), circ(8.0, (LR, 0.0)), box(0.0, -5.0, LR, 5.0)])
    return g.difference(unary_union([K.turn_hole(), K.turn_hole(LR, 0.0)]))


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), *Z_ROD)


def d_shape(r, flat):
    return circ(r, n=96).intersection(box(-20.0, -20.0, flat, 20.0))


DISK_R = 28.0


@lru_cache(None)
def disk_local():
    """돌림판(축이 원점, 핀이 +x)"""
    m = cyl(DISK_R, *Z_BC, n=192) + K.prism(d_shape(AX_R, AX_FLAT), Z_BC[1] - 0.01, Z_KN[0] + 7.0)
    return m - cyl(K.FIT_D / 2, 0.0, Z_BC[1] + 1.0, (RC, 0.0))


@lru_cache(None)
def knob_crank_local():
    m = cyl(R_KC, Z_KN[0], Z_KN[1], n=160) - K.prism(d_shape(AX_R + 0.1, AX_FLAT + 0.1), 0.0, Z_KN[0] + 7.4)
    return m - cyl(1.4, Z_KN[0] - 1.0, Z_KN[1] + 1.0, (11.2, 0.0), 32)


@lru_cache(None)
def knob_wheel_local():
    """바퀴 손잡이: 통(육각 홈으로 톱니 바퀴에 끼움)과 둥근 손잡이"""
    m = cyl(TUBE_R, Z_R[1], Z_KN[0] + 0.01, n=96) + cyl(R_KW, Z_KN[0], Z_KN[1], n=160)
    m -= K.prism(K.hex_shape(0, 0, 11.15), 0.0, Z_HEX + 0.2)
    m -= cyl(K.TURN_D / 2, 0.0, 33.0)
    return m - cyl(1.1, Z_KN[0] - 1.0, Z_KN[1] + 1.0, (9.8, 0.0), 32)


# ── 자세 ──
def state(th, pull=False, x=None):
    """th: 돌림판이 돈 각. pull: 손잡이를 당겨 수레를 x 로 되돌리는 중"""
    psi = psi_of(th)
    xx = car_x(psi) if x is None else x
    pin = -x / (RP * DEG) if x is not None else psi
    return dict(th=th, psi=psi, X=xx, pin=pin, pull=PULL if pull else 0.0, chi=CHI0 + th % 360.0)


ASM = state(0.0)


def board_solid():
    plate = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])
    return K.prism(plate.difference(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])), -K.BOARD_T, 0.0) \
        - K.prism(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), -K.BOARD_T - 1, 1.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": base_solid(), "덮개": cover(),
         "바퀴 축 꼬치": sk(W, -K.BOARD_T, -K.BOARD_T + SK_W), "받침점 꼬치": sk(A, -K.BOARD_T, -K.BOARD_T + SK_BIG), "멈춤쇠 꼬치": sk(HD, -K.BOARD_T, -K.BOARD_T + SK_BIG),
         "피니언 고리": ring_solid(W, *Z_RG)}
    for h in H_G:
        d[f"수레 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_G)
        d[f"수레 고리 {h}"] = ring_solid(K.hole(h), *Z_RG)
    for h in H_PEG:
        d[f"덮개 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_BIG)
    return d


def movers(s):
    th, chi, psi = s["th"], s["chi"], s["psi"]
    lam = lam_of(chi)
    Kp, E, Pc = k_pin(lam), e_pin(lam), crank_pin(chi)
    up = (0.0, 0.0, s["pull"])
    return {"수레": carriage_local().translate((s["X"], 0.0, 0.0)), "피니언": xsec_rot(pinion_local(), s["pin"], W),
            "톱니 바퀴": xsec_rot(ratchet_local(), psi, W).translate(up), "바퀴 손잡이": xsec_rot(knob_wheel_local(), psi, W).translate(up),
            "걸쇠": xsec_rot(catch_local(), catch_rot(th), Kp), "멈춤쇠": xsec_rot(detent_local(), detent_rot(psi), HD),
            "벨 크랭크": xsec_rot(bell_local(), lam, A), "걸쇠 핀": sk(Kp, *CAT_Z), "위 핀": sk(E, *PIN_Z), "위 고리": ring_solid(E, Z_ROD[0] - 2.0, Z_ROD[0]),
            "연결 막대": xsec_rot(rod_local(), ang(Pc, E), Pc), "돌림판": xsec_rot(disk_local(), chi, CR), "아래 핀": sk(Pc, *PIN_Z),
            "아래 고리": ring_solid(Pc, Z_ROD[0] - 2.0, Z_ROD[0]), "돌림 손잡이": xsec_rot(knob_crank_local(), chi, CR)}


def run_poses():
    ts = [float(v) for v in range(0, 360, 6)] + [360.0 * k + v for k in (1, 3, 5, 7) for v in range(0, 360, 30)] + [360.0 * REVS]
    return [state(t) for t in ts]


def back_poses():
    top = car_x(-PIT * REVS)
    return [state(360.0 * REVS, pull=True, x=float(x)) for x in np.linspace(0.0, top, 12)]


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """덮개 밖에서 손가락이 만나는 것. 덮개 안의 톱니 바퀴, 걸쇠, 멈춤쇠, 벨 크랭크, 막대, 돌림판, 피니언, 안쪽 꼬치는 좁은 창 검사로 대신함"""
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "덮개": ("fix", fat(foot_plan()), Z1),
            "수레": ("c", fat(carriage_plan().intersection(box(CX1 - X_MAX, 0.0, 300.0, 200.0))), TAB[4]),      # 덮개 밖으로 나올 수 있는 쪽만
            "바퀴 손잡이": ("w", fat(circ(R_KW, n=192)), Z_KN[1] + PULL),
            "돌림 손잡이": ("k", fat(circ(R_KC, n=192)), Z_KN[1])}


def path_turn(t, e):
    psi = psi_of(t)
    return {"c": (0.0, (car_x(psi), 0.0)), "w": (psi, W), "k": (CHI0 + t, CR)}


def path_push(t, e):
    return {"c": (0.0, (t, 0.0)), "w": (-PIT * REVS, W), "k": (CHI0, CR)}


SAME = "손잡이는 제 축에서 돌기만 하고 수레 자리는 톱니 수로 정해져 윤곽 오차에 안 바뀜"


def pinch_paths():
    hand = [("k", (R_KC, 0.0))]
    return [X.Path("돌림 손잡이 첫 바퀴", path_turn, 0.0, 360.0, "oneway", hand=hand, same=SAME),
            X.Path("돌림 손잡이 여덟째 바퀴", path_turn, 360.0 * (REVS - 1), 360.0 * REVS, "oneway", hand=hand, same=SAME),
            X.Path("수레 손잡이를 잡고 밀고 당김", path_push, 0.0, X_MAX, "swing", hand=[("c", (TAB[1], 104.0))], same=SAME)]


@lru_cache(None)
def nip():
    p = (K.TURN_D - K.SKEWER_D) / 2
    ends = [(0.0, p, 0.0), (0.0, -p, 0.0), (0.0, 0.0, p), (0.0, 0.0, -p)]
    return X.Pinch(pinch_bodies, pinch_paths(), plays={"c": ends, "w": ends, "k": ends}, rules=True, confirm=X.no_finger(finger_solids))


def finger_solids(path, t, e):
    s = state(t) if path.startswith("돌림") else state(360.0 * REVS, pull=True, x=float(t))
    return [*statics().values(), *movers(s).values()]


def window_probe():
    """창마다 손가락 끝(가는 손가락이 눌린 지름 7.5 에서 살 0.3 을 뺀 공)을 앞에서 밀어 넣어 가장 깊이 가는 z. 창은 0.3 mm 크게 뚫린 것으로 봄"""
    plate = K.prism(plate_plan().buffer(-0.3, 8), Z0, Z1)
    r = 7.5 / 2 - 0.3
    pts = []
    for w in windows():
        core = w.buffer(-2.6)
        for g in getattr(core, "geoms", [core]):
            if not g.is_empty:
                pts += [g.exterior.interpolate(s) for s in np.arange(0.0, g.exterior.length, 9.0)]
    ball = mf.Manifold.sphere(r, 24)
    deep = 99.0
    for p in pts:
        lo, hi = Z0 - r, Z1 + r + 0.1
        for _ in range(10):
            m = (lo + hi) / 2
            if (ball.translate((p.x, p.y, m)) ^ plate).volume() > 0.01:
                lo = m
            else:
                hi = m
        deep = min(deep, hi - r)
    rad = 0.0
    for w in windows():
        a, b = 0.0, 8.0
        for _ in range(12):
            m = (a + b) / 2
            a, b = (a, m) if w.buffer(-m).is_empty else (m, b)
        rad = max(rad, b)
    return deep, rad, r, len(pts)


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.002, 0.004, 0.008, 0.012, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flip(m):
    return m.rotate((180.0, 0.0, 0.0))


PARTS = [
    dict(file="284-carriage.stl", label="수레(랙, 긴 홈 둘, 손잡이와 한 몸)", count=1, make=lambda: flat_make(carriage_local()), pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이). 벽 4겹, 속까지 꽉 채움"),
    dict(file="284-pinion.stl", label="피니언(작은 톱니바퀴, 돌기 넷)", count=1, make=lambda: flat_make(pinion_local()), pose="돌기가 위로 서게 눕혀 뽑아요(서포트 없이). 벽 6겹, 속까지 꽉 채움, 노란색"),
    dict(file="284-ratchet.stl", label="톱니 바퀴(이 24개, 육각 돌기)", count=1, make=lambda: flat_make(ratchet_local()), pose="육각 돌기가 위로 서게 눕혀 뽑아요(서포트 없이). 벽 4겹, 속까지 꽉 채움, 밝은 색"),
    dict(file="284-catch.stl", label="걸쇠(미는 갈고리)", count=1, make=lambda: flat_make(catch_local()), pose="눕혀 뽑아요(서포트 없이). 속까지 꽉 채움, 빨간색"),
    dict(file="284-detent.stl", label="멈춤쇠(긴 통과 한 몸)", count=1, make=lambda: flat_make(flip(detent_local())), pose="갈고리 앞면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이). 속까지 꽉 채움, 빨간색"),
    dict(file="284-bell.stl", label="벨 크랭크(긴 가로 팔, 짧은 세로 팔, 받침 통)", count=1, make=lambda: flat_make(flip(bell_local())), pose="앞면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 50퍼센트"),
    dict(file="284-rod.stl", label="긴 연결 막대", count=1, make=lambda: flat_make(rod_local()), pose="눕혀 뽑아요(서포트 없이). 속까지 꽉 채움"),
    dict(file="284-disk.stl", label="돌림판(아래 크랭크, D 모양 축)", count=1, make=lambda: flat_make(disk_local()), pose="원판을 바닥에 놓고 축이 위로 서게 뽑아요(서포트 없이). 벽 6겹, 채움 40퍼센트"),
    dict(file="284-knob-crank.stl", label="돌림 손잡이", count=1, make=lambda: flat_make(flip(knob_crank_local())), pose="표시 구멍이 난 둥근 면을 바닥에 놓고 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="284-knob-wheel.stl", label="바퀴 손잡이(긴 통과 한 몸)", count=1, make=lambda: flat_make(flip(knob_wheel_local())), pose="표시 구멍이 난 둥근 면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이). 벽 6겹"),
    dict(file="284-cover.stl", label="덮개(좁은 창 앞판, 벽, 받침 통, 꼬치 기둥 한 몸)", count=1, make=lambda: flat_make(flip(cover())), pose="앞면을 바닥에 놓고 벽이 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
]
N45 = len(H_PEG) + 2
SKEWERS = [
    dict(len=SK_BIG, count=N45, use=f"덮개 {len(H_PEG)}개, 벨 크랭크 받침점 1개, 멈춤쇠 1개", at=[*H_PEG, H_A, H_D]),
    dict(len=SK_W, count=1, use="톱니 바퀴와 피니언의 축", at=[H_W]),
    dict(len=SK_G, count=3, use="수레를 거는 꼬치 2개, 걸쇠 핀 1개", at=[*H_G, "벨 크랭크 세로 팔"]),
    dict(len=SK_PIN, count=2, use="연결 막대의 위 핀과 아래 핀", at=["벨 크랭크 가로 팔", "돌림판"]),
]
RINGS = {2: 5}
BUY = []
CUT_TXT = f"{SK_BIG} mm 꼬치 {N45}개, {SK_W} mm 꼬치 1개, {SK_G} mm 꼬치 3개, {SK_PIN} mm 꼬치 2개"

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="아래 돌림판을 돌리면 긴 연결 막대가 벨 크랭크의 긴 가로 팔을 들었다 내려요. 그러면 짧은 세로 팔 끝이 좌우로 조금 움직여요. "
              "세로 팔에 건 굽은 걸쇠가 오른쪽으로 갈 때는 톱니의 곧은 면을 밀어 바퀴를 한 칸 돌리고, 왼쪽으로 돌아올 때는 비탈을 타고 넘어요. "
              "그동안 왼쪽 멈춤쇠가 바퀴가 거꾸로 도는 것을 막아요. 바퀴 뒤의 작은 톱니바퀴가 수레의 랙을 밀어서, 돌림판이 한 바퀴 돌 때마다 수레가 조금씩 오른쪽으로 나아가요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 2 mm 멈춤 고리 5개도 준비해요.",
        f"{SK_G} mm 꼬치 2개를 {', '.join(H_G)} 구멍에 뒤판 뒷면까지 꽂아요. 수레의 긴 홈 둘을 두 꼬치에 걸고, 꼬치마다 고리를 끼워요. 수레가 좌우로 술술 가야 해요.",
        f"{SK_W} mm 꼬치 1개를 {H_W} 구멍에 꽂아요. 피니언을 돌기가 앞으로 가게 끼워 랙에 맞물리고 고리를 끼워요. 그 앞에 톱니 바퀴를 끼워 돌기 넷이 구멍에 들어가게 해요.",
        f"{SK_BIG} mm 꼬치 2개를 {H_D}, {H_A} 구멍에 꽂아요. {H_D} 꼬치에는 멈춤쇠를, {H_A} 꼬치에는 벨 크랭크를 끼워요. 멈춤쇠의 코가 톱니에 얹혀야 해요.",
        f"벨 크랭크의 세로 팔 구멍에 {SK_G} mm 꼬치 1개를 앞 끝이 판과 나란하게 끼우고, 뒤로 나온 끝에 걸쇠를 걸어 톱니에 얹어요.",
        f"{SK_PIN} mm 꼬치 2개를 벨 크랭크의 가로 팔 끝과 돌림판에 앞 끝이 판과 나란하게 끼워요. 두 핀을 연결 막대의 두 구멍에 끼우고 뒤에서 고리를 하나씩 끼워요.",
        f"덮개를 씌우면서 돌림판의 D 모양 축을 아래 둥근 구멍에 넣어요. {SK_BIG} mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 끝까지 꽂아요. 받침점과 멈춤쇠 꼬치 끝은 덮개 구멍에 들어가요.",
        "앞에서 바퀴 손잡이의 긴 통을 위 구멍에 넣어 육각 돌기에 눌러 끼우고, 돌림 손잡이를 D 모양 축에 끼워요. 돌림 손잡이를 반시계로 천천히 돌리며 창으로 걸쇠가 톱니를 한 칸씩 미는지 봐요.",
        "여덟 바퀴를 돌린 뒤에는 바퀴 손잡이를 앞으로 당겨 잡은 채 수레 손잡이를 왼쪽 끝까지 밀어요. 손잡이를 반시계 말고 시계로 조금 돌리며 눌러 다시 맞물려요.",
    ],
    ask=["돌림판이 한 바퀴 도는 동안 톱니 바퀴는 몇 칸 돌까요? 걸쇠가 돌아올 때 바퀴는 왜 따라 돌지 않을까요?",
         "멈춤쇠를 빼면 수레는 어떻게 될까요?",
         "피니언이 더 크면 수레가 한 번에 가는 거리는 어떻게 될까요?"],
    simplify=[
        "원본의 걸쇠와 톱니는 손가락이 끼지 않게 좁은 창이 난 덮개 안에 넣었어요.",
        "원본의 이송량 조절 나사와 걸쇠 끝의 말린 꼬리는 만들지 않았어요. 한 번에 늘 한 칸씩 보내요.",
        "걸쇠가 이를 밀 때 저절로 깊이 물리도록 걸쇠가 미는 자리를 바퀴 위쪽으로 옮겼어요.",
        "원본에는 수레를 되돌리는 방법이 나오지 않아요. 여기서는 바퀴 손잡이를 당겨 바퀴와 피니언을 떼고 수레를 밀어 되돌려요.",
        "원본의 왼쪽 기둥과 작업대는 구멍판과 꼬치로 바꾸었어요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 덮개를 벗긴 채로는 돌림판을 돌리지 않아요. 수레를 손으로 왼쪽으로 억지로 밀지 말고 바퀴 손잡이를 먼저 당겨요. "
         "수레가 열 칸쯤 가면 랙이 끝나 더 가지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 부러짐, 받침 ═════════════════
def zbar(w, t):
    """평면 폭 w(굽는 쪽), 두께 t 의 껍데기 단면 계수"""
    return (t * w ** 3 - max(t - 2 * X.SKIN, 0) * max(w - 2 * X.WALL, 0) ** 3) / (6 * w)


def hold_torque():
    """수레 손잡이를 50 N 으로 붙잡을 때 바퀴 돌림힘(N mm)"""
    return X.HOLD * RP


def pawl_force(plan_nose, hinge, corner):
    """골 각 corner 에서 곧은 면이 코에 주는 힘(수직)과 핀에 대한 팔"""
    r = (plan_nose[0] - hinge[0], plan_nose[1] - hinge[1])
    f = (-math.sin(corner * DEG), math.cos(corner * DEG))
    F = hold_torque() / RS
    return F, r[0] * f[1] - r[1] * f[0]              # 힘, 핀 둘레 돌림 팔(음수 = 바퀴 쪽으로 눌림)


def knee_off(h, knee, nose):
    a, b = (nose[0] - h[0], nose[1] - h[1]), (knee[0] - h[0], knee[1] - h[1])
    return abs(a[0] * b[1] - a[1] * b[0]) / math.hypot(*a)


def wheel_moment(corner, F, z, way):
    """바퀴 축 뒤판 자리의 굽힘 돌림힘. way +1: 걸쇠(시계로 밂)와 수레를 붙든 랙, -1: 멈춤쇠(반시계를 버팀, 시계 방향 힘)와 왼쪽으로 미는 랙"""
    on_wheel = np.array((math.sin(corner * DEG), -math.cos(corner * DEG)))        # 골 각의 접선, 시계 방향
    on_pin = np.array((-1.0, 0.0))                                                # 피니언 위쪽에 랙이 주는 힘
    return float(np.linalg.norm(F * z * on_wheel + X.HOLD * sum(Z_C) / 2 * on_pin))


def root_thick():
    """피니언 이 하나의 뿌리(이뿌리 원 0.4 밖) 두께"""
    r = RP - 1.25 * MOD + 0.4
    arc = LineString([pol(r, a) for a in np.linspace(90 - 180 / ZP, 90 + 180 / ZP, 361)])
    return pinion_plan().intersection(arc).length


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    zsk = math.pi * d ** 3 / 32
    Fc = hold_torque() / RS
    tt = root_thick()
    width = Z_C[1] - Z_C[0]
    pz = Z_P[1] - Z_P[0]
    mid_p = (max(Z_P[0], Z_R[0]) + min(Z_P[1], Z_R[1])) / 2
    mid_rod = sum(Z_ROD) / 2
    ky = knee_off(K_REF, KNEE_C, NOSE_C)
    kd = knee_off(HD, KNEE_D, NOSE_D)
    return [(f"피니언 이 뿌리(수레를 50 뉴턴으로 밀거나 붙잡음, 이 하나, 뿌리 두께 {tt:.1f})", H * 2.0 * MOD / (width * tt ** 2 / 6), X.LIM_P),
            ("맞물림 돌기 넷(같은 힘의 전단)", hold_torque() / DOG_R / 4 / (math.pi * DOG_D ** 2 / 4) * 4 / 3, X.LIM_X),
            ("톱니 뿌리(걸쇠 힘)", Fc * (RO - RR) / 2 / ((Z_R[1] - Z_R[0]) * 6.0 ** 2 / 6), X.LIM_P),
            (f"걸쇠 팔(누르는 힘 {Fc:.0f} 뉴턴이 굽은 곳에서 {ky:.1f} mm 비껴 감)", Fc * ky / zbar(W_CAT, pz), X.LIM_P),
            (f"멈춤쇠 팔(같은 힘, {kd:.1f} mm)", Fc * kd / zbar(7.0, pz), X.LIM_P),
            (f"걸쇠 핀 꼬치(벨 크랭크 뒷면에서 {Z_BC[0] - mid_p:.1f} mm)", Fc * (Z_BC[0] - mid_p) / zsk, X.LIM_SK),
            ("멈춤쇠 꼬치(뒤판과 덮개 두 끝, 같은 힘)", Fc * mid_p * (Z0 - mid_p) / Z0 / zsk, X.LIM_SK),
            (f"바퀴 축 꼬치(뒤판에서 외팔. 걸쇠 힘(z {mid_p:.1f})과 그 힘을 만드는 랙 50 뉴턴(z {sum(Z_C) / 2:.1f})을 벡터로 더함, 걸쇠가 받칠 때)", wheel_moment(A0 + PIT, Fc, mid_p, +1) / zsk, X.LIM_SK),
            ("바퀴 축 꼬치(멈춤쇠가 받칠 때: 수레를 손으로 왼쪽으로 50 뉴턴으로 억지로 밂)", wheel_moment(A0 + J_D * PIT, Fc, mid_p, -1) / zsk, X.LIM_SK),
            ("벨 크랭크 세로 팔(걸쇠 힘)", Fc * LV / zbar(10.0, Z_BC[1] - Z_BC[0]), X.LIM_P),
            ("위 핀과 아래 핀 꼬치(돌림 손잡이 테를 50 뉴턴으로 밀 때, 막대 힘은 손 힘의 두 배로 크게 잡음)", 2 * H * (Z_BC[0] - mid_rod) / zsk / 2, X.LIM_SK),
            ("바퀴 손잡이 통(앞 끝을 50 뉴턴으로 옆으로 밂, 덮개 앞면에서)", X.post_stress(H * (Z_KN[1] - Z1), TUBE_R, K.TURN_D / 2), X.LIM_X),
            ("돌림 축(같은 힘, D 모양)", X.post_stress(H * (Z_KN[1] - Z1), AX_FLAT), X.LIM_X),
            ("돌림 축 비틀림(손잡이 테를 50 뉴턴)", H * R_KC / (math.pi * (2 * AX_FLAT) ** 3 / 16), X.LIM_X),
            ("수레 손잡이 뿌리(앞으로 50 뉴턴, 벽에서)", H * (TAB[1] - CX1) / (2 * zbar(Z_C[1] - Z_C[0], CAR_Y1 - CAR_Y0) / 2), X.LIM_P),
            ("수레 꼬치(손잡이를 위아래로 50 뉴턴, 벽 틈이 받고 남는 것을 두 꼬치가 나눔)", X.skewer(H / 2, sum(Z_C) / 2, d, "외팔"), X.LIM_SK),
            ("덮개 창 사이 살(48 mm 살을 10 뉴턴으로 누름)", 10.0 * TIE_L / 4 / (2 * RIB * (Z1 - Z0) ** 2 / 6), X.LIM_P),
            ("덮개 꼬치(옆으로 50 뉴턴을 둘이 나눔)", X.skewer(H / 2, 1.0, d, "외팔"), X.LIM_SK)]


def pull():
    pts = {"손잡이 앞 끝": [(c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG), Z_KN[1]) for c, r in ((W, R_KW), (CR, R_KC)) for a in range(0, 360, 45)],
           "덮개 모서리": [(x, y, Z1) for x in (CX0, CX1) for y in (CY0, CY1)]}
    return X.anchor_pull(foot_plan(), [K.hole(h) for h in (*H_PEG, H_A, H_D)], pts)


# ═════════════════ 검사 ═════════════════
def seen():
    def teeth_(s):
        return [np.array((*pol(25.0, A0 + PIT * j + s["psi"] + d, W), Z_R[1] + 0.05)) for j in range(NT) for d in (6.0, 10.0)]

    def pawl_(plan_fn, nose, hinge_ref, which):
        def f(s):
            lam = lam_of(s["chi"])
            h = k_pin(lam) if which == "c" else HD
            a = catch_rot(s["th"]) if which == "c" else detent_rot(s["psi"])
            g = put(plan_fn(), a, h)
            x0, y0, x1, y1 = g.bounds
            pts = [(x, y) for x in np.arange(x0, x1, 2.0) for y in np.arange(y0, y1, 2.0) if g.contains(Point(x, y))]
            return [np.array((*p, Z_P[1] + 0.05)) for p in pts]
        return f

    def car_(s):
        return [np.array((x + s["X"] + dx, y, Z_C[1] + 0.05)) for x in (-30.0, -10.0, 30.0, 110.0) for dx in (-3.0, 3.0) for y in (100.0 + 7.0, 100.0 - 6.0)]

    def bell_(s):
        lam = lam_of(s["chi"])
        return [np.array((*pol(r, lam, A), Z_BC[1] + 0.05)) for r in np.arange(15.0, 105.0, 6.0)]

    def solids(s):
        return [m for n, m in {**statics(), **movers(s)}.items() if n not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.8, 6.3), (-0.1, 1.75, 0.0), (-20.0, 90.0, 15.0), 50.0)
    return X.seen({"톱니 바퀴 이": teeth_, "걸쇠": pawl_(catch_plan, NOSE_C, K_REF, "c"), "멈춤쇠": pawl_(detent_plan, NOSE_D, HD, "d"), "수레": car_, "벨 크랭크 가로 팔": bell_},
                  solids, [state(float(v)) for v in range(0, 360, 45)], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_W, H_A, H_D, H_CR, *H_G, *H_PEG]
    rows.add("자리: 축과 꼬치가 뒤판 구멍, 덮개가 바닥판 위, 덮개 안 움직이는 것이 덮개 벽 안",
             all(K.name_of(*K.hole(h)) == h for h in holes) and CY0 > K.BASE_TOP and CR[1] - DISK_R > CY0 + WT + 3 and HD[0] - 6.0 > CX0 + WT and CAR_X0 > CX0 + WT and e_pin(LAM1)[1] + 9.0 < CY1 - WT,
             f"바퀴 축 {H_W}, 받침점 {H_A}, 멈춤쇠 {H_D}, 수레 {', '.join(H_G)}, 덮개 {', '.join(H_PEG)}. 돌림 축 자리 {H_CR}(뒤판에는 꼬치 없음, 덮개 구멍이 받침). 덮개 가로 {CX1 - CX0:.0f}, 높이 {CY0:.0f}에서 {CY1:.0f}")
    # 요점
    fine = np.arange(0.0, 360.0 * 2 + 0.1, 0.5)
    ps = np.array([psi_of(float(t)) for t in fine])
    one = all(abs(psi_of(360.0 * k) + PIT * k) < 1e-6 for k in range(REVS + 1))
    rows.add("요점 1: 돌림판 한 바퀴에 톱니 바퀴는 시계로 꼭 한 칸, 거꾸로 가는 자세 없음",
             one and np.all(np.diff(ps) <= 1e-9) and PIT < STROKE < 2 * PIT and np.abs(np.diff(ps)).max() < 0.5,
             f"걸쇠 행정 {STROKE:.1f}도(한 칸 {PIT:g}도의 {STROKE / PIT:.2f}배). 벨 크랭크 각 {LAM0:.1f}에서 {LAM1:.1f}도. 여덟 바퀴에 {PIT * REVS:g}도")
    gap, pen, push_n = 0.0, 0.0, 0
    for t in np.arange(0.0, 360.0, 3.0):
        t = float(t)
        s = state(t)
        g = put(catch_plan(), catch_rot(t), k_pin(lam_of(s["chi"])))
        wheel = teeth_at(s["psi"])
        pen = max(pen, g.intersection(wheel).area)
        gap = max(gap, g.distance(wheel))
        if pushing(t):
            push_n += 1
            nose = nose_at(corner_of(k_pin(lam_of(s["chi"]))))
            local = (NOSE_C[0] - K_REF[0], NOSE_C[1] - K_REF[1])
            got = put(Point(*local), catch_rot(t), k_pin(lam_of(s["chi"])))
            gap = max(gap, math.dist((got.x, got.y), nose) - 0.0)
    rows.add("요점 2: 걸쇠는 늘 톱니에 닿아 있고, 미는 동안 코가 골 모서리 안(곧은 면을 밀어 바퀴가 돎), 파고듦 없음",
             gap <= 0.25 and pen <= 0.002 and push_n > 10, f"한 바퀴 120자세(미는 자세 {push_n}개): 틈과 코 어긋남 최대 {gap:.3f} mm, 겹침 넓이 {pen:.4f}")
    back = []
    for psi in (0.0, -PIT, -PIT * REVS):
        d = put(detent_plan(), detent_rot(psi), HD)
        back.append((d.distance(teeth_at(psi)), d.intersection(teeth_at(psi + 2.0)).area))
    rows.add("요점 3: 멈춤쇠는 멈춘 자리마다 골에 앉아 거꾸로 2도를 못 돌게 함(놀음 0.8도)", all(a < 0.4 and b > 0.005 for a, b in back),
             ", ".join(f"틈 {a:.3f}, 거꾸로 2도 겹침 {b:.3f}" for a, b in back))
    mc = catch_plan().centroid
    md = detent_plan().centroid
    com_c = [math.cos((math.degrees(math.atan2(mc.y, mc.x)) + catch_rot(float(t))) * DEG) * math.hypot(mc.x, mc.y) for t in range(0, 360, 12)]
    com_d = [math.cos((math.degrees(math.atan2(md.y, md.x)) + detent_rot(-v)) * DEG) * math.hypot(md.x, md.y) for v in np.arange(0.0, PIT, 1.0)]
    rows.add("걸쇠와 멈춤쇠가 제 무게로 톱니에 내려앉음: 온 움직임에서 무게중심이 핀보다 오른쪽 5 mm 이상", min(com_c) >= 5.0 and min(com_d) >= 5.0,
             f"걸쇠 {min(com_c):.1f}에서 {max(com_c):.1f}, 멈춤쇠 {min(com_d):.1f}에서 {max(com_d):.1f} mm(시계로 도는 쪽이 톱니 쪽)")
    arms = [pawl_force(nose_at(a), k_pin(lam_of(CHI0 + f)), a)[1] for f in np.arange(F_MIN, 360.0, 4.0) for a in [corner_of(k_pin(lam_of(CHI0 + f)))] if a <= A0 + PIT]
    arm_d = pawl_force(NOSE_D, HD, A0 + J_D * PIT)[1]
    rows.add("톱니가 미는 힘이 걸쇠와 멈춤쇠를 들어 올리지 않고 더 물리게 함(마찰 없이 봄)", max(arms) < 0 and arm_d < 0,
             f"핀 둘레 돌림 팔(음수가 물리는 쪽): 걸쇠 {min(arms):.1f}에서 {max(arms):.1f}, 멈춤쇠 {arm_d:.1f} mm")
    top = car_x(-PIT * REVS)
    free = rack_teeth().bounds[0] + car_x(-PIT * 12)
    rows.add("요점 4: 수레는 한 바퀴에 4.2 mm 씩 오른쪽, 여덟 바퀴 동안 랙이 물려 있고 긴 홈 끝에 닿기 전에 랙이 끝남",
             abs(top - RP * PIT * REVS * DEG) < 1e-9 and RACK_X[0] + top <= W[0] - 3.0 and RACK_X[0] + X_MAX > W[0] and free > W[0] + 5.0,
             f"한 바퀴 {car_x(-PIT):.2f}, 여덟 바퀴 {top:.1f} mm. 랙 이 끝은 수레가 {W[0] - RACK_X[0]:.0f} mm 쯤 가면 피니언을 지남, 긴 홈 끝 {X_MAX:g} mm")
    # 덮개 창
    deep, rad, br, npt = window_probe()
    gap_wall = (CAR_Y1 + 0.4) - CAR_Y1
    rows.add("덮개 안으로 손가락이 못 듦: 창 어디에 밀어 넣어도 덮개 뒷면까지 못 가고, 벽은 뒤판까지, 수레 틈은 0.4 mm",
             deep > Z0 and rad <= 3.1 and gap_wall < 0.5,
             f"창 {len(windows())}개(폭 {SLOT_W:g}), 창에 드는 가장 큰 원의 반지름 {rad:.2f}. 가는 손가락 끝(반지름 {br:.2f}), 창이 0.3 mm 크게 뚫렸을 때 {npt}자리에서 가장 깊은 곳 z {deep:.1f}(덮개 뒷면 {Z0:g}). 수레 둘레 틈 {gap_wall:.1f} mm, 손잡이 구멍은 손잡이가 덮음")
    rows.add("손잡이를 쥔 손가락과 수레 손잡이: 벽과 20 mm 이상 떨어져 끼지 않음, 두 둥근 손잡이 사이 13.2 mm 이상",
             TAB[0] - CX1 >= 20.0 and math.dist(W, CR) - R_KW - R_KC >= X.FING_NEED,
             f"수레 손잡이와 벽 {TAB[0] - CX1:.1f} mm(수레가 가면 더 멀어짐), 두 손잡이 사이 {math.dist(W, CR) - R_KW - R_KC:.1f} mm")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 2))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(덮개 밖: 뒤판, 바닥판, 덮개, 수레, 손잡이 둘. 덮개 안은 앞의 창 검사)")
    rows.stress(stress_rows(), note=f"수레 손잡이를 50 뉴턴으로 붙잡을 때 걸쇠 힘 {hold_torque() / RS:.0f} 뉴턴. 랙이 끝까지 간 뒤에는 피니언이 헛돌아 돌림판이 막히지 않음")
    rows.pegs(pull(), len(H_PEG) + 2)
    # 겹침
    poses = run_poses()
    bp = back_poses()
    v, who, n = X.overlap(S0, lambda i: movers((poses + bp)[i]), list(range(len(poses) + len(bp))))
    rows.add("실제 입체끼리 겹침 0(돌리는 동안과 당겨 되돌리는 동안)", v <= X.TOL_V,
             f"돌림 {len(poses)}자세(여덟 바퀴), 되돌림 {len(bp)}자세: 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    mb = movers(bp[5])
    dog = X.hit(mb["피니언"], mb["톱니 바퀴"])
    ma = movers(ASM)
    turned = X.hit(ma["피니언"], xsec_rot(ratchet_local(), ma_psi_off(), W))
    rows.add("맞물림 돌기: 끼운 때에는 바퀴와 피니언이 함께 돌고, 6 mm 당기면 빠짐", dog <= X.TOL_V and turned > 1.0 and Z_R[0] + PULL > Z_DOG and Z_P[1] > Z_R[0] + PULL + 3.0,
             f"당긴 때 돌기 끝 {Z_DOG:g}, 바퀴 뒷면 {Z_R[0] + PULL:g}. 끼운 때 바퀴만 8도 돌리면 겹침 {turned:.1f} 세제곱 mm. 당겨도 걸쇠와 멈춤쇠는 바퀴에 {Z_P[1] - Z_R[0] - PULL:.1f} mm 겹쳐 얹힘")
    # 조립
    z, back_ = (0.0, 0.0, 1.0), None
    m = movers(ASM)
    order = [*((f"수레 꼬치 {h}", S0[f"수레 꼬치 {h}"], z, 30.0) for h in H_G), ("수레", m["수레"], z, 30.0), *((f"수레 고리 {h}", S0[f"수레 고리 {h}"], z, 20.0) for h in H_G),
             ("바퀴 축 꼬치", S0["바퀴 축 꼬치"], z, 45.0), ("피니언", m["피니언"], z, 35.0), ("피니언 고리", S0["피니언 고리"], z, 30.0), ("톱니 바퀴", m["톱니 바퀴"], z, 30.0),
             ("멈춤쇠 꼬치", S0["멈춤쇠 꼬치"], z, 50.0), ("받침점 꼬치", S0["받침점 꼬치"], z, 50.0), ("멈춤쇠", m["멈춤쇠"], z, 45.0),
             ("벨 크랭크와 핀과 막대와 돌림판", m["벨 크랭크"] + m["걸쇠 핀"] + m["위 핀"] + m["아래 핀"] + m["연결 막대"] + m["위 고리"] + m["아래 고리"] + m["돌림판"] + m["걸쇠"], z, 45.0),
             ("덮개", S0["덮개"], z, 55.0), *((f"덮개 꼬치 {h}", S0[f"덮개 꼬치 {h}"], z, 50.0) for h in H_PEG),
             ("바퀴 손잡이", m["바퀴 손잡이"], z, 40.0), ("돌림 손잡이", m["돌림 손잡이"], z, 20.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음(벨 크랭크 묶음은 걸쇠, 막대, 돌림판을 미리 건 채로)", bad_[1] <= X.TOL_V, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    stop = {"톱니 바퀴 손잡이 당김": X.first_stop(m["톱니 바퀴"], [S0["덮개"]], z, 8.0), "벨 크랭크 앞": X.first_stop(m["벨 크랭크"], [S0["덮개"]], z),
            "멈춤쇠 앞": X.first_stop(m["멈춤쇠"], [S0["덮개"]], z), "돌림판 앞": X.first_stop(m["돌림판"], [S0["덮개"]], z),
            "수레 앞": X.first_stop(m["수레"], [S0[f"수레 고리 {h}"] for h in H_G], z), "피니언 앞": X.first_stop(m["피니언"], [S0["피니언 고리"]], z)}
    rows.add("안 빠짐: 덮개와 고리가 막음, 바퀴는 6 mm 당긴 데서 멈춤", all(w > 1e-3 for _, w in stop.values()) and abs(stop["톱니 바퀴 손잡이 당김"][0] - PULL) < 0.1,
             ", ".join(f"{k} {t_:.2f} mm" for k, (t_, _) in stop.items()) + ". 손잡이 둘과 고리는 마찰로 붙음(바퀴 손잡이를 아주 세게 당기면 육각에서 빠질 수 있음)")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vols = [float(p["make"]().volume()) / 1000 for p in PARTS]
    rows.add("출력물 부피 300 세제곱 센티미터 아래", sum(vols) < 300, f"모두 {sum(vols):.0f}, " + ", ".join(f"{p['file']} {v_:.0f}" for p, v_ in zip(PARTS, vols)))
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and -K.BOARD_T + SK_BIG <= Z1 and Z_HEX < -K.BOARD_T + SK_W < 33.0 - 1.0
              and Z_RG[1] <= -K.BOARD_T + SK_G and CAT_Z[0] > Z_C[1] and CAT_Z[0] <= Z_P[0] and PIN_Z[0] <= Z_ROD[0] - 2.0)
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {s_["len"]: s_["count"] for s_ in SKEWERS}
    rows.add("꼬치 길이 5 mm 단위, 끝이 밖으로 안 나옴, 만드는 순서의 개수가 표와 같음", ok_len and used == want, f"{CUT_TXT}. 단계 글 {used}".replace("{", "").replace("}", ""))
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[p_["label"] + " " + p_["pose"] for p_ in PARTS], *[c_["use"] for c_ in SKEWERS]]
    bad = [c_ for c_ in (*X.Rows.BAD, "뉴턴", "파스칼") if any(c_ in t_ for t_ in texts)]
    rows.add("학생 글: 기호와 어려운 단위 없음, 단계 5에서 9개", not bad and 5 <= len(T) <= 9, "맞음" if not bad else f"틀림 {bad}")
    rows.build(cpu)
    return rows.rows


def ma_psi_off():
    """돌기가 걸리는지 보려고 바퀴만 8도 돌림"""
    return 8.0


# ═════════════════ 그림 ═════════════════
C_COVER, C_KNOB = ("#cbd5e1", "#475569"), ("#fde047", "#854d0e")
COL = dict(car=("#b7a48a", "#6b5836"), pin=("#eab308", "#854d0e"), rat=("#e2e8f0", "#475569"), pawl=("#dc4a3a", "#7f1d1d"),
           bell=("#93c5fd", "#1e40af"), rod=("#a7f3d0", "#047857"), disk=("#c7d2fe", "#3730a3"))


def front(th=0.0):
    s = state(th)
    lam, psi, chi = lam_of(s["chi"]), s["psi"], s["chi"]
    Kp, E, Pc = k_pin(lam), e_pin(lam), crank_pin(chi)
    return dict(car=affinity.translate(carriage_plan().difference(slot_plan()), s["X"], 0.0), pin=put(pinion_plan().difference(circ(K.TURN_D / 2)), psi, W),
                rat=put(ratchet_teeth().difference(unary_union([ratchet_windows(), ratchet_holes(), circ(K.TURN_D / 2)])), psi, W),
                catch=put(catch_plan(), catch_rot(th), Kp), detent=put(detent_plan(), detent_rot(psi), HD),
                bell=put(bell_plan().difference(bell_holes()), lam, A), rod=put(rod_plan(), ang(Pc, E), Pc),
                disk=circ(DISK_R, CR).difference(circ(K.TURN_D / 2, Pc)), Kp=Kp, E=E, Pc=Pc, chi=chi, psi=psi)


def draw_assembly():
    f = K.Fig(2960, 1040)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "돌림판 한 바퀴에 걸쇠가 톱니를 한 칸 밀고, 바퀴 뒤 피니언이 수레를 4.2 mm 보내요.", "s", "start", px=True)
    for ox, openit, title in ((740, False, "덮개를 씌운 모습"), (2040, True, "덮개를 벗긴 속(돌리지 않아요)")):
        f.at(ox, 950, 4.2)
        f.board()
        f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
        f.text(0, -14, title, "t")
        g = front(0.0)
        f.path(g["car"], *COL["car"], 1.0, 1.0)
        if openit:
            f.path(g["pin"], *COL["pin"], 1.0, 1.0)
            for k, col in (("disk", COL["disk"]), ("rat", COL["rat"]), ("detent", COL["pawl"]), ("catch", COL["pawl"]), ("rod", COL["rod"]), ("bell", COL["bell"])):
                f.path(g[k], *col, 1.0, 0.9)
            for h in (H_W, H_A, H_D, *H_G):
                f.skewer_end(*K.hole(h), name="")
            for p in (g["Kp"], g["E"], g["Pc"]):
                f.skewer_end(*p, name="")
        else:
            f.path(plate_plan(), *C_COVER, 1.0, 0.88)
            for c, r, a in ((W, R_KW, g["psi"]), (CR, R_KC, g["chi"])):
                f.path(circ(r, c), *C_KNOB, 1.2, 1.0)
                f.path(LineString([pol(4.5, a, c), pol(r - 2.0, a, c)]).buffer(1.0), "#854d0e", "none", 0, 1.0)
            for h in H_PEG:
                f.skewer_end(*K.hole(h), name="")
    L, R = -128.0, 126.0
    for ox, items in ((740, ((W, (L, 66.0), f"바퀴 손잡이({H_W})", "end"), (CR, (R, 40.0), "크랭크(돌림 손잡이)", "start"), ((141.0, 112.0), (150.0, 140.0), "수레 손잡이", "start"),
                             ((-60.0, 150.0), (L, 172.0), "덮개(좁은 창)", "end"))),
                      (2040, (((-60.0, 52.0), (L, 52.0), "래칫 바퀴", "end"), ((-48.0, 104.0), (L, 126.0), "걸쇠", "end"), ((-90.0, 82.5), (L, 72.0), "멈춤쇠", "end"),
                              ((0.0, A[1]), (-20.0, 182.0), "벨 크랭크", "start"), ((A[0], A[1]), (L, 168.0), f"받침점 a({H_A})", "end"), ((40.0, 80.0), (160.0, 66.0), "연결 막대", "start"),
                              ((58.0, 36.0), (160.0, 30.0), "크랭크(돌림판)", "start"), ((-91.5, 87.8), (L, 104.0), "랙", "end"), ((120.0, 104.0), (160.0, 132.0), "수레", "start"),
                              ((-45.0, 68.0), (-6.0, 34.0), "피니언(바퀴 뒤)", "start")))):
        f.at(ox, 950, 4.2)
        for (px, py), (tx, ty), s_, side in items:
            f.label(px, py, tx, ty, s_, side, "s")
    f.text(1480, 1022, f"꼬치: {CUT_TXT}. 멈춤 고리 2 mm 5개.", "s", "middle", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1900, 1360)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 3.0
    at = {"carriage": (500, 180), "pinion": (1110, 180), "ratchet": (1330, 180), "catch": (1560, 180), "detent": (1760, 180),
          "bell": (260, 420), "rod": (720, 420), "disk": (1090, 420), "knob-crank": (1350, 420), "knob-wheel": (1550, 420), "cover": (420, 960)}
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 22, p["label"].split("(")[0], "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.text(cx, cy + hh * s + 22, f"가로 {2 * hw:.0f}, 세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1300, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.", "멈춤 고리(2 mm) 5개. 더 살 것은 없어요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front(0.0)
    knobs = [circ(R_KW, W), circ(R_KC, CR)]
    car = g["car"].intersection(box(-200.0, 0.0, 114.0, 200.0))       # 만드는 순서 칸 밖으로 안 나가게 손잡이 쪽을 자름
    a1 = [car]
    a2 = [*a1, g["pin"], g["rat"]]
    a3 = [*a2, g["detent"], g["bell"]]
    a4 = [*a3, g["catch"]]
    a5 = [*a4, g["rod"], g["disk"]]
    frame = plate_plan()
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=a1, sk=H_G),
        dict(cap=T[2], old=a1, new=[g["pin"], g["rat"]], sk=[H_W], sk_old=H_G),
        dict(cap=T[3], old=a2, new=[g["detent"], g["bell"]], sk=[H_D, H_A]),
        dict(cap=T[4], old=a3, new=[g["catch"]], sk_old=[H_D, H_A, H_W]),
        dict(cap=T[5], old=a4, new=[g["rod"], g["disk"]], sk_old=[H_D, H_A]),
        dict(cap=T[6], old=a5, new=[frame], sk=H_PEG),
        dict(cap=T[7], old=[frame, car], new=knobs, sk_old=H_PEG, spin=[(CR[0], CR[1], R_KC + 6, 200.0, 320.0)]),
        dict(cap=T[8], old=[frame, car], new=knobs, arrows=[(112.0, 125.0, 84.0, 125.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                            # noqa: E731
    return dict(turn=0, view=dict(az=32, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[*(sk_(SK_G, h, S_[f"수레 꼬치 {h}"]) for h in H_G), pr("carriage", m["수레"]), *(rg(S_[f"수레 고리 {h}"]) for h in H_G)]),
        dict(text=T[2], add=[sk_(SK_W, H_W, S_["바퀴 축 꼬치"]), pr("pinion", m["피니언"]), rg(S_["피니언 고리"]), pr("ratchet", m["톱니 바퀴"])]),
        dict(text=T[3], add=[sk_(SK_BIG, H_D, S_["멈춤쇠 꼬치"]), sk_(SK_BIG, H_A, S_["받침점 꼬치"]), pr("detent", m["멈춤쇠"]), pr("bell", m["벨 크랭크"])]),
        dict(text=T[4], add=[sk_(SK_CT, "세로 팔", m["걸쇠 핀"]), pr("catch", m["걸쇠"])]),
        dict(text=T[5], add=[sk_(SK_PIN, "가로 팔", m["위 핀"]), sk_(SK_PIN, "돌림판", m["아래 핀"]), pr("disk", m["돌림판"]), pr("rod", m["연결 막대"]), rg(m["위 고리"]), rg(m["아래 고리"])]),
        dict(text=T[6], add=[pr("cover", S_["덮개"]), *(sk_(SK_BIG, h, S_[f"덮개 꼬치 {h}"]) for h in H_PEG)]),
        dict(text=T[7], add=[pr("knob-wheel", m["바퀴 손잡이"]), pr("knob-crank", m["돌림 손잡이"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
