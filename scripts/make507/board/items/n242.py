import cmath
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

NO = 242
NAME = "띠 브레이크"
MODEL = "m242"
DEG = math.pi / 180

# ═════════════════ 원본 값(src/mm507/models/m242.ts, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
R0, RIM0, HUB0 = 1.0 * SC, 0.9 * SC, 0.3 * SC          # 바퀴 바깥 반지름, 테 안쪽, 통
DB0, AB0 = 1.10 * SC, -14.9                            # 바퀴 축에서 레버 축까지, 그 방향
LP0, HAND0, LAP0 = 0.34 * SC, 1.13 * SC, 0.363 * SC    # 레버 축에서 이음 핀까지, 손잡이까지, 고리와 이음 핀 사이
EPS0 = (10.8, 35.8)                                    # 원본의 레버 각(눌렀을 때, 놓았을 때)
WRAP0, GAP0, BT0, BH0 = 286.7, 0.0286 * SC, 0.025 * SC, 0.12 * SC      # 감긴 각, 놓았을 때 틈, 띠 두께와 폭
O = (-35.0, 84.0)                                      # 바퀴 축(받침판의 기둥이라 뒤판 구멍과 상관없음)

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE, AX = 5.0, 0.2
BZ0, BZ1 = 5.2, 21.2                                   # 띠·바퀴 테·이음 막대의 뒷면과 앞면
WZR = 17.6                                             # 바퀴 앞면의 움푹한 바닥
WZH = 27.9                                             # 바퀴 통의 앞면(꼬치에 닿는 입술)
WZP, HTOP_W = 45.0, 60.0                               # 바퀴 손잡이의 굵은 받침, 손잡이 끝
EZ1, VZ0 = 10.0, 10.7                                 # 띠의 아래 고리 앞면, 레버의 뒷면
VZ1, VZR, VZH, VZP, HTOP_V = 21.4, 26.0, 27.4, 34.9, 49.9         # 레버: 팔의 앞면, 두껍게 돋운 곳, 통의 앞면, 손잡이의 굵은 받침, 손잡이 끝
SKR = K.SKEWER_D / 2
SKG = 2.65                                             # 꼬치 자리를 정하는 반지름(가장 굵은 꼬치. 재는 꼬치가 달라도 모양은 그대로)
SK_BACK = -8.0
WALL_Z = BZ1                                           # 띠 바깥 울의 앞면

# ═════════════════ 치수 ═════════════════
CLR = 0.2
RW, RC = 50.0, 48.6                                    # 바퀴 반지름, 띠가 레버 17.5도에서 이루려는 안쪽 반지름(뽑기 오차가 있어도 꼭 조이게 1.4 작음)
DB, AB = 77.5, -23.0                                    # 레버 축: 굵은 플라스틱 기둥과 통이 바퀴 옆에 들어가게 22.5 mm 바깥으로. 레버 통과 바퀴 사이에 손가락이 안 말려 들어가게. 이음 막대가 덜 기울게 8도 아래로
LP, RH = 44.0, 56.5                                    # 레버 축에서 이음 핀, 손잡이까지
EPS = (17.5, 35.8)                                     # 띠를 바퀴에 꼭 맞게 그린 각, 놓았을 때(멈춤 기둥에 닿음)
BT, BH = 4.9, BZ1 - BZ0                                # 띠의 두께와 폭(앞뒤)
LAP, LW, LWM = 48.0, 5.0, 6.8                                    # 이음 막대의 두 마디 사이, 허리의 폭
KA, KP = 3.8, 4.1                                      # 마디(둥근 머리)의 반지름: 띠와 이음 막대, 이음 막대와 레버
FL = 1.5                                               # 마디가 앞뒤로 안 빠지게 한 비탈 테의 깊이
EYE_R, EYE_CUT, EYE_H = 15.4, 17.8, EZ1 - BZ0          # 띠의 아래 고리: 바깥 반지름(이음의 틈만큼 어긋나도 늘 레버 통보다 밖이라, 통과 목 사이에 손가락이 말려들 틈이 없음), 여기 안쪽은 낮은 띠, 높이
PRE_F, PRE_A = 2.6, 75.0                               # 놓았을 때 띠가 레버를 미는 힘(뉴턴)과 울이 받치는 방향
WALL_GAP = 0.6                                         # 놓았을 때 띠 바깥과 울 사이
PA_R, PB_R = 10.8, 8.5                       # 레버 기둥의 굵은 뿌리(레버 기둥은 띠의 고리 자리), 기둥
HUB_V, HUB_W = 14.6, 14.0                              # 레버 통, 바퀴 통
RK, KN, KNR = 40.0, 5.5, 8.7                           # 바퀴 손잡이 자리와 손잡이 반지름, 뿌리 반지름. 손잡이가 지나는 테두리(48.7)와 꼬치 기둥 앞면·첫 꼬치 끝(57.5 안팎) 사이가 9 mm 안팎이라 손가락이 12 mm 언저리에서 스치지 않음
SK_X, SK_G, SK_AN = 20, 25, 15                         # 가로 꼬치(두 기둥), 띠를 덮는 꼬치, 받침판 꼬치
R_FR = PB_R + CLR + 2.05                               # 통의 앞 입술(꼬치에 닿는 곳)
XW = 3.74                                     # 나란한 두 꼬치가 축에서 비켜난 거리
XA_W, XA_V = 145.0, 67.0                                # 바퀴 기둥과 레버 기둥의 꼬치 방향
ZX_W, ZX_V, ZG = WZH + AX + SKG, VZH + AX + SKG, BZ1 + 0.3 + SKG      # 가로 꼬치의 높이
POST_UP = SKG + 3.1

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01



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


def _place(m, a, c):
    return m.rotate((0.0, 0.0, float(a))).translate((c[0], c[1], 0.0))


def rot(g, a, o=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=o)


def put(g, a, c):
    return affinity.translate(rot(g, a), *c)


def flip(g):
    """왼쪽과 오른쪽을 바꿈"""
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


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
        if all(_watertight(_flat(q.rotate((a, 0.0, 0.0)))) for a in (0.0, 180.0)):
            break
    return q


def teardrop(r):
    """둥근 구멍에 +y 쪽 45도 지붕(눕혀 뚫은 구멍의 천장이 처지지 않게)"""
    t = r / math.sqrt(2.0)
    return circ(r, n=32).union(Polygon([(-t, t), (t, t), (0.0, 2 * t)]))


def cross_hole(z, a, c=(0.0, 0.0), L=60.0):
    """높이 z 에서 a 도 쪽으로 가로지르는 꼭 맞는 구멍"""
    return K.prism(teardrop(K.FIT_D / 2), -L / 2, L / 2).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def cross_sk(z, a, c, L):
    return _cyl(SKR, -L / 2, L / 2, n=32).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


B_PT = pol(DB, AB)
# ═════════════════ 띠의 움직임(크게 휘는 것까지, 틈만큼 뒤처진 자리에서) ═════════════════
E_LO, E_HI, CREEP = 2000.0, 3500.0, 0.3
RHO, G_ACC = 1.24e-3, 9.81e-3
SLACK = 2 * CLR                                       # 이음 막대의 두 마디에서 당겨질 때 한쪽으로 몰리는 틈(두 구멍의 틈은 자리를 옮겨서 셈)


@lru_cache(None)
def chain(eps, length=None):
    """레버가 eps 도일 때 띠의 가운데 줄이 바퀴와 같은 가운데의 원이라고 본 꼴: dict(r 원의 반지름, tA·tB 떨어지는 방향, L 길이, P, u 위 가닥 방향, arm 레버를 당기는 팔). length 를 주면 그 길이가 되는 반지름을 찾음"""
    P = np.array(B_PT) + LP * np.array(pol(1.0, eps))
    dp, ap, ab = math.hypot(*P), math.atan2(P[1], P[0]), math.atan2(B_PT[1], B_PT[0])

    def at(r):
        ta, tb = ap + math.acos(r / dp), ab - math.acos(r / DB)
        w = (tb - ta) % (2 * math.pi)
        return ta, tb, w, math.sqrt(dp ** 2 - r * r) + r * w + math.sqrt(DB ** 2 - r * r)
    r = RC + BT / 2
    if length is not None:
        lo, hi = 0.8 * r, 1.12 * r
        for _ in range(60):
            r = (lo + hi) / 2
            lo, hi = (lo, r) if at(r)[3] > length else (r, hi)
    ta, tb, w, L = at(r)
    u = r * np.array([math.cos(ta), math.sin(ta)]) - P
    u = u / np.hypot(*u)
    return dict(r=r, tA=ta / DEG, tB=tb / DEG % 360, wrap=w / DEG, L=L, P=P, u=u, arm=abs(_x(P - np.array(B_PT), u)))


DOWN = chain(EPS[0])
UP = chain(EPS[1], DOWN["L"])


def _lemke(M, q, itmax=3000):
    """닿는 힘 z >= 0, 틈 w = M z + q >= 0, 둘 가운데 하나는 0 인 풀이(렘케)"""
    n = len(q)
    if q.min() >= -1e-12:
        return np.zeros(n)
    T = np.hstack([np.eye(n), -M, -np.ones((n, 1)), q[:, None]])
    T[:, :n] += 0.0
    basis = np.arange(n)
    r, enter = int(np.argmin(q)), 2 * n
    for _ in range(itmax):
        T[r] /= T[r, enter]
        o = np.arange(n) != r
        T[o] -= np.outer(T[o, enter], T[r])
        leave, basis[r] = basis[r], enter
        if leave == 2 * n:
            z = np.zeros(2 * n + 1)
            z[basis] = T[:, -1]
            return np.maximum(z[n:2 * n], 0.0)
        enter = leave + n if leave < n else leave - n
        col = T[:, enter]
        ok = col > 1e-11
        if not ok.any():
            raise RuntimeError("닿는 힘을 못 풂")
        rt = np.where(ok, T[:, -1] / np.where(ok, col, 1.0), np.inf)
        ties = np.nonzero(rt <= rt.min() + 1e-12)[0]
        hot = [i for i in ties if basis[i] == 2 * n]
        r = hot[0] if hot else int(ties[np.argmax(col[ties])])
    raise RuntimeError("닿는 힘을 못 풂")


def _touch(M, q, on):
    """닿은 점의 모임을 어림해(on) 닿은 점의 힘만 풀고, 틀린 점을 바꿔 가며 맞는 모임을 찾음. 못 찾으면 렘케로(답은 같은 조건의 풀이)"""
    for _ in range(25):
        z, i = np.zeros(len(q)), np.nonzero(on)[0]
        if len(i):
            z[i] = np.linalg.solve(M[np.ix_(i, i)], -q[i])
        w = M @ z + q
        bad = np.where(on, z < -1e-10, w < -1e-12)
        if not bad.any():
            return np.maximum(z, 0.0)
        on = on ^ bad
    return _lemke(M, q)


NF, N1, N2 = 60, 10, 8                                # 띠를 나눈 토막 수: 감긴 곳, 아래 가닥, 위 가닥


class Band:
    """띠와 이음 막대를 함께 도는 막대 토막들로 봄. 처음 꼴은 풀린 자세(동그란 원). E 무른 정도, dt 두께 오차, cl 늘어지고 남은 버티는 힘, slack 이음의 틈"""

    def __init__(s, E=E_HI, dt=0.0, cl=1.0, slack=0.0):
        r, B, P, u = UP["r"], np.array(B_PT), UP["P"], UP["u"]
        s.arc = np.linspace(UP["tB"], UP["tA"], NF + 1)
        TB, TA, A = np.array(pol(r, UP["tB"])), np.array(pol(r, UP["tA"])), P + u * LAP
        pts = [B + (TB - B) * k / N1 for k in range(N1)] + [np.array(pol(r, a)) for a in s.arc] + [TA + (A - TA) * k / N2 for k in range(1, N2 + 1)] + [P]
        s.X0 = np.array(pts)
        s.n, s.ia = len(pts), np.arange(N1, N1 + NF + 1)
        d = np.diff(s.X0, axis=0)
        s.L0, s.a0 = np.hypot(*d.T), np.arctan2(d[:, 1], d[:, 0])
        s.t = np.full(s.n - 1, BT)
        s.h = np.full(s.n - 1, BH)
        rad = np.hypot(*((s.X0[1:] + s.X0[:-1]) / 2 - B).T)
        s.h[rad < EYE_CUT] = EYE_H
        s.t = s.t + dt
        s.EA, s.EI = E * s.t * s.h, E * s.h * s.t ** 3 / 12
        s.dk = bend_free() * cl
        s.mi = s.EI * s.dk
        s.EA[-1], s.EI[-1], s.mi[-1] = E * LW * BH / 2, 1e-6, 0.0
        s.slack, s.now = slack, dict(rw=RW, wall=0.0, slack=0.0)
        s.FP, s.FB, s.dB, s.dV = np.zeros(2), np.zeros(2), np.zeros(2), np.zeros(2)
        s.eye, s.push = None, 0.0                                             # 아래 고리가 마찰로 붙들린 각(None 이면 마찰 없이 돎), 고리에 걸리는 마찰 돌림힘
        s.W = s.t * s.h * s.L0 * RHO * G_ACC
        s.E, s.dt, s.eps = E, dt, EPS[1]
        s.X, s.th, s.was = s.X0.copy(), np.zeros(s.n), []                     # was: 눌러 온 길의 (레버 각, 두 마디의 각)
        s.on = np.zeros(2 * len(s.ia), bool)                                  # 지난번에 닿아 있던 점(바퀴 쪽, 울 쪽)

    def inner(s):
        """지금 꼴에서 마디 힘과 굳기(토막을 한꺼번에)"""
        n, d = s.n, np.diff(s.X, axis=0)
        k, a, o = np.hypot(*d.T), np.arctan2(d[:, 1], d[:, 0]), np.zeros(s.n - 1)
        turn = (a - s.a0 + math.pi) % (2 * math.pi) - math.pi
        t1, t2, ei, ea = s.th[:-1] - turn, s.th[1:] - turn, s.EI / s.L0, s.EA / s.L0
        N, m1, m2 = ea * (k - s.L0), 4 * ei * t1 + 2 * ei * t2 - s.mi, 2 * ei * t1 + 4 * ei * t2 + s.mi
        c, q = (d / k[:, None]).T
        r, z = np.stack([-c, -q, o, c, q, o], 1), np.stack([q, -c, o, -q, c, o], 1)
        b1, b2 = -z / k[:, None], -z / k[:, None]
        b1[:, 2] += 1.0
        b2[:, 5] += 1.0
        x = lambda v, p, w: np.einsum("e,ei,ej->eij", v, p, w)                # noqa: E731
        ke = x(ea, r, r) + 4 * (x(ei, b1, b1) + x(ei, b2, b2)) + 2 * (x(ei, b1, b2) + x(ei, b2, b1)) + x(np.maximum(N, 0.0) / k, z, z) + x((m1 + m2) / k ** 2, r, z) + x((m1 + m2) / k ** 2, z, r)
        fe = N[:, None] * r + m1[:, None] * b1 + m2[:, None] * b2
        ix = 3 * np.arange(n - 1)[:, None] + np.arange(6)
        K_ = np.bincount((ix[:, :, None] * 3 * n + ix[:, None, :]).ravel(), ke.ravel(), 9 * n * n).reshape(3 * n, 3 * n)
        f = np.bincount(ix.ravel(), fe.ravel(), 3 * n)
        s.sg, s.ax = 6 * np.maximum(np.abs(m1), np.abs(m2)) / (s.h * s.t ** 2) + np.abs(N) / (s.t * s.h), N
        return K_, f

    def solve(s, eps, rw=RW, wall=0.0, wo=(0.0, 0.0), mu=0.0, sense=0, it=60):
        """레버 eps 도에서 평형. rw 바퀴 반지름, wall 바깥 울이 더 넓은 양, wo 바퀴 가운데가 밀린 자리, sense 바퀴가 띠를 끄는 쪽(반시계 1)"""
        n, m, wo = s.n, len(s.ia), np.array(wo, float)
        if np.hypot(*s.FP) > 0.05:                                            # 고리와 레버는 앞 자세의 힘에 밀려 틈만큼 옮겨 앉아 있음(자세 하나를 푸는 동안은 그대로)
            k = CLR * s.now["slack"] / SLACK
            s.dB, s.dV = -k * s.FB / max(np.hypot(*s.FB), 0.05), -k * s.FP / np.hypot(*s.FP)
        P = np.array(B_PT) + s.dV + LP * np.array(pol(1.0, eps))
        fix = np.array([0, 1, 3 * n - 3, 3 * n - 2, 3 * n - 1] + ([2] if s.eye is not None else []))
        fr = np.setdiff1d(np.arange(3 * n), fix)
        g = np.zeros(3 * n)
        g[1::3][:-1] -= s.W / 2
        g[1::3][1:] -= s.W / 2
        g[2] += s.push
        tt = BT + s.dt
        for _ in range(it):
            K_, f = s.inner()
            val = np.zeros(len(fix))
            if s.eye is not None:
                val[5] = s.eye - s.th[0]
            val[:2], val[2:4] = np.array(B_PT) + s.dB - s.X[0], P - s.X[-1]
            Y, V, j = s.X[s.ia], np.zeros((3 * n, 2 * m)), np.arange(m)
            d = Y - wo
            r1, r2 = np.hypot(*d.T), np.hypot(*Y.T)
            n1, n2 = d / r1[:, None], Y / r2[:, None]
            for c in (0, 1):
                V[3 * s.ia + c, j] = n1[:, c] + mu * sense * (-n1[:, 1], n1[:, 0])[c]
                V[3 * s.ia + c, m + j] = -n2[:, c]
            gap = np.concatenate([r1 - rw - tt / 2, WALL_R + wall - tt / 2 - r2])
            W_ = np.linalg.solve(K_[np.ix_(fr, fr)], np.column_stack([V[fr], (g - f)[fr] - K_[np.ix_(fr, fix)] @ val]))
            u = np.zeros((3 * n, 2 * m + 1))
            u[fr] = W_
            ux, uy = u[3 * s.ia], u[3 * s.ia + 1]                             # 닿을 수 있는 마디는 모두 자유 마디라 그 줄만 곱하면 됨
            UW = np.concatenate([n1[:, :1] * ux + n1[:, 1:] * uy, -n2[:, :1] * ux - n2[:, 1:] * uy])
            W_, u0 = W_[:, :-1], W_[:, -1]
            z = _touch(UW[:, :-1], gap + UW[:, -1], s.on)
            s.on = z > 0
            u = np.zeros(3 * n)
            u[fix], u[fr] = val, u0 + W_ @ z
            u *= (1.0 if _ < 15 else 0.5) * min(1.0, 1.5 / max(np.abs(u.reshape(-1, 3)[:, :2]).max(), 1e-9))
            s.X, s.th = s.X + u.reshape(-1, 3)[:, :2], s.th + u[2::3]
            if np.abs(u).max() < 1e-6:
                break
        else:
            raise RuntimeError("띠의 평형을 못 풂")
        _, f = s.inner()
        R = f - g - V @ z
        s.N, s.NW, s.eps = z[:m], z[m:], eps
        s.FP, s.FB, s.ME = R[3 * n - 3:3 * n - 1], R[:2], float(R[2])                            # 핀이 띠를 당기는 힘
        x = P - np.array(B_PT) - s.dV
        s.lift = -_x(x, s.FP)                                                 # 띠가 레버를 들어 올리는(반시계) 돌림힘
        s.gap = np.hypot(*(s.X[s.ia] - wo).T) - tt / 2 - rw
        s.drag = mu * s.N.sum() * rw
        s.top = float(s.sg[:-1].max())
        return s

    def go(s, eps, h=1.0, rw=RW, wall=0.0, **k):
        """지금 자세에서 h 도씩 옮겨 감. 바퀴·울의 크기와 이음의 틈은 0.1 mm 씩 바꿔 감"""
        want = dict(rw=rw, wall=wall, slack=s.slack)
        while True:
            for q, v in want.items():
                d = max(-0.1, min(0.1, v - s.now[q]))
                s.now[q] += d
                if q == "slack":
                    s.L0[-1] += d
            still = all(abs(v - s.now[q]) < 1e-9 for q, v in want.items())
            e = s.eps + max(-h, min(h, eps - s.eps)) if still else s.eps
            s.solve(e, rw=s.now["rw"], wall=s.now["wall"], **k)
            if still and abs(e - eps) < 1e-9:
                return s

    def slip(s, eps, mu, **k):
        """아래 고리의 마찰까지 셈: 붙들려 있다고 보고 풀어, 마찰이 버틸 수 있는 돌림힘을 넘으면 그만큼만 버티며 미끄러지게"""
        s.push = 0.0
        s.eye = float(s.th[0])
        s.solve(eps, mu=mu, **k)
        top = mu * (PA_R + CLR) * float(np.hypot(*s.FB))
        if abs(s.ME) > top:
            s.push, s.eye = math.copysign(top, s.ME), None
            s.solve(eps, mu=mu, **k)
        s.push, s.eye = 0.0, None
        return s


@lru_cache(None)
def bend_free():
    """풀린 자세에서 띠 토막마다 미리 준 굽음(곡률 차): 위 끝을 PRE_F 뉴턴으로 레버 쪽으로 밀고 바깥 울이 PRE_A 도에서 받칠 때 꼭 원이 되게"""
    B, P, u, r = np.array(B_PT), UP["P"], UP["u"], UP["r"]
    arc = np.linspace(UP["tB"], UP["tA"], NF + 1)
    TB, TA, A = np.array(pol(r, UP["tB"])), np.array(pol(r, UP["tA"])), P + u * LAP
    pts = np.array([B + (TB - B) * k / N1 for k in range(N1)] + [np.array(pol(r, a)) for a in arc] + [TA + (A - TA) * k / N2 for k in range(1, N2 + 1)] + [P])
    e, nn, mid = -u * PRE_F, np.array(pol(1.0, PRE_A)), (pts[1:] + pts[:-1]) / 2
    X0 = r * nn
    nw = -_x(P - B, e) / _x(X0 - B, -nn)
    j = N1 + int(np.argmin(np.abs(arc - PRE_A)))
    M = np.array([_x(P - x, e) + (_x(X0 - x, -nn) * nw if i < j else 0.0) for i, x in enumerate(mid)])
    M[-1] = 0.0
    h = np.where(np.hypot(*(mid - B).T) < EYE_CUT, EYE_H, BH)
    return M / (E_HI * h * BT ** 3 / 12)


@lru_cache(None)
def printed_line():
    """뽑는 꼴(힘이 없을 때)의 가운데 줄: 풀린 꼴에서 미리 준 굽음을 뺀 것. A 마디(이음 막대를 뺀 끝)까지, 가운데 줄 점들"""
    s = Band()
    ang = s.a0[:-1].copy()
    dk = s.dk[:-1]
    ang -= np.cumsum(dk * s.L0[:-1]) - dk * s.L0[:-1] / 2
    ang += (np.cumsum(dk * s.L0[:-1]) - dk * s.L0[:-1] / 2)[N1]              # 아래 가닥 끝 언저리를 그대로 둠
    p = [s.X0[0]]
    for a, L in zip(ang, s.L0[:-1]):
        p.append(p[-1] + L * np.array([math.cos(a), math.sin(a)]))
    return np.array(p)


WALL_R = UP["r"] + BT / 2 + WALL_GAP                  # 띠 바깥 울의 안쪽 반지름
G1_Y = 22.5                                            # 첫 꼬치: 띠가 바퀴에서 떨어지는 점에서 곧은 띠를 따라 이만큼 간 곳
GUARD_A = ((round(UP["tA"] - math.degrees(math.atan2(G1_Y, UP["r"])), 1), -0.15, 53.5), (112.0, 0.0, 52.0), (176.0, 0.0, 52.0), (200.0, -25.4, 46.2))      # 띠를 덮는 꼬치의 방향, 옆으로 옮긴 거리, 안쪽 끝. 넷째는 바깥쪽에 바닥판이 있어 눕혀서 옆으로 꽂음
TOW_W = ((-4.7, 11.1, 62.0), *[(-8.0, 8.0, WALL_R + 0.7)] * 3)     # 기둥의 양 옆(꼬치에서)과 안쪽 면의 반지름. 첫 기둥은 띠 갓 쪽을 좁게
TOW_UP, Z_STOP = 7.0, 19.6                              # 꼬치 기둥이 꼬치 가운데보다 높은 양, 멈춤 기둥의 앞면(손잡이를 쥔 손가락에서 멀게)
TOW_OUT = 3.2                                          # 꼬치가 기둥 바깥으로 나오는 길이
WALL_A = (round(UP["tA"], 1) - 2.0, 293.0)            # 울의 두 끝
H_B = ("A6", "A9", "A12", "C1", "J1", "J15", "R1", "S13", "S15", "T4")


# ═════════════════ 자세 ═════════════════
HARD = dict(mu=0.0)
RUN = [EPS[1] - 0.5 * i for i in range(52)]             # 놓은 자리에서 끝까지 누르는 길


@lru_cache(None)
def road(rw=0.0, slack=SLACK):
    """레버를 천천히 누르는 길: [(레버 각, 띠의 마디 자리, 띠가 레버를 들어 올리는 돌림힘, 가장 좁은 틈)] 손 50 뉴턴으로 눌리는 데까지"""
    s, out = Band(slack=slack), []
    for e in RUN:
        s.go(e, rw=RW + rw)
        out.append((e, s.X.copy(), s.lift, float(s.gap.min()), float(s.gap.max()), s.top, tuple(s.dV), tuple(s.dB), s.th.copy()))
        if s.lift > HOLD * RH:
            break
    return tuple(out)


def link_at(X):
    """이음 막대의 자세: 레버 쪽 마디가 원점, 띠 쪽 마디가 +x. 두 마디의 틈을 반씩 나눠 가짐. (각 도, 자리)"""
    d = X[-2] - X[-1]
    L = np.hypot(*d)
    return math.degrees(math.atan2(d[1], d[0])), tuple(X[-1] + d / L * (L - LAP) / 2)


@lru_cache(None)
def link_swing():
    """레버에서 본 이음 막대의 각(가장 작은 것, 가장 큰 것)과 이음 막대에서 본 띠 끝의 각"""
    a, b = [], []
    for e, X, *_ in road() + road(-0.6):
        g = link_at(X)[0]
        d = X[-3] - X[-2]
        a.append((g - e) % 360)
        b.append((math.degrees(math.atan2(d[1], d[0])) - g + 180) % 360 - 180)
    return min(a), max(a), min(b), max(b)


# ═════════════════ 윤곽 ═════════════════
def sector(a, b, r=200.0, c=(0.0, 0.0), n=24):
    """c 에서 a 도부터 b 도까지 벌어진 부채꼴"""
    return Polygon([c] + [pol(r, a + (b - a) * i / n, c) for i in range(n + 1)])


def ring(r0, r1, a, b):
    return circ(r1, n=256).difference(circ(r0, n=256)).intersection(sector(a, b, n=60))


def band_line(X):
    """마디 사이를 부드러운 곡선으로 이은 띠의 가운데 줄"""
    P = np.array(X[:-1])
    T = np.gradient(P, axis=0)
    T[0], T[-1] = P[1] - P[0], P[-1] - P[-2]
    T[N1 - 1], T[N1 + NF + 1] = P[N1 - 1] - P[N1 - 2], P[N1 + NF + 2] - P[N1 + NF + 1]
    u = np.linspace(0.0, 1.0, 6)[:-1][:, None]
    out = []
    for a, b, s, t in zip(P, P[1:], T, T[1:]):
        k = np.hypot(*(b - a))
        s, t = s / np.hypot(*s) * k, t / np.hypot(*t) * k
        out.append((2 * u ** 3 - 3 * u ** 2 + 1) * a + (u ** 3 - 2 * u ** 2 + u) * s + (3 * u ** 2 - 2 * u ** 3) * b + (u ** 3 - u ** 2) * t)
    return LineString(np.concatenate([*out, P[-1:]]))


def band_plan(X, grow=0.0):
    """띠(두 고리 뺀 띠만)의 윤곽"""
    return band_line(X).buffer(BT / 2 + grow, cap_style=2, join_style=1)


BELL = (1.0, 2.6, 53.0)                                # 띠 끝의 갓: 갈고리와의 틈, 두께, 양쪽으로 벌어진 각


def bell_plan(X, thin=0.0):
    """띠의 위 끝에 두른 갓: 이음 막대 갈고리의 입과 띠 사이에 손가락이 못 들어가게 갈고리와 같은 가운데로 감쌈"""
    d, r = np.array(X[-3]) - np.array(X[-2]), KA + CLR + JAW + BELL[0]
    a = math.degrees(math.atan2(d[1], d[0]))
    return affinity.translate(ring(r, r + BELL[1], a - BELL[2], a + BELL[2]).buffer(-0.3).buffer(0.3), *X[-2]).buffer(-thin)


def neck_plan(X, thin=0.0):
    """띠와 아래 고리 사이의 낮고 넓은 목"""
    d = np.array(X[3]) - np.array(X[0])
    a = math.degrees(math.atan2(d[1], d[0]))
    return put(Polygon([(0.0, -9.0), (9.0, -9.0), (24.0, -BT / 2 + thin), (30.0, BT / 2 - thin), (2.0, EYE_R - thin), (0.0, EYE_R - thin)]), a, X[0])


ARM_R = 15.2                                           # 레버 팔의 뿌리 쪽 반폭: 띠 고리의 둘레(EYE_R)와 거의 나란히 이어져, 팔과 고리 사이에 손가락을 무는 쐐기가 없음
JAW = 6.6                                              # 이음 막대 갈고리의 굵기


def waist():
    """이음 막대의 허리: 마디 쪽은 가늘고 가운데는 굵게"""
    return Polygon([(0.0, -LW / 2), (5.0, -LW / 2), (15.0, -LWM / 2), (60.0, -LWM / 2), (60.0, LWM / 2), (15.0, LWM / 2), (5.0, LW / 2), (0.0, LW / 2)])


def mouth(r, neck, a, b):
    """마디를 문 홈: 둥근 구멍과, 허리(윤곽 neck)가 a 도에서 b 도까지 흔들리는 자리"""
    g = [circ(r)] + [rot(neck.buffer(0.7, join_style=2), a + (b - a) * i / 16) for i in range(17)]
    return unary_union(g)


@lru_cache(None)
def link_plan():
    """이음 막대(레버 쪽 마디가 원점, 띠 쪽 마디가 (LAP, 0))"""
    _, _, a, b = link_swing()
    head = circ(KP)
    neck = waist().intersection(box(0.0, -9.0, LAP - 7.0, 9.0))
    jaw = circ(KA + CLR + JAW, (LAP, 0.0))
    r, h = KA + CLR + JAW + BELL[0] + BELL[1], BELL[2] + 2.2                  # 갓이 안 덮는 쪽은 갓의 바깥과 같은 굵기로 이어 줌(턱에 손가락이 안 걸리게)
    jaw = jaw.union(affinity.translate(ring(1.0, r, b + h, a + 360.0 - h), LAP, 0.0).buffer(-0.3).buffer(0.3))
    g = unary_union([jaw, neck])
    cut = affinity.translate(mouth(KA + CLR, box(0.0, -BT / 2, 30.0, BT / 2), a - 2.0, b + 2.0), LAP, 0.0)
    g = big(g.difference(cut).buffer(-0.8).buffer(0.8))
    return big(g.union(head).union(neck.difference(circ(KA + CLR + JAW - 1.0, (LAP, 0.0)))))


@lru_cache(None)
def arm_plan():
    """레버(축이 원점, 손잡이가 +x)"""
    a, b, _, _ = link_swing()
    g = unary_union([circ(ARM_R), circ(14.2, (LP + 3.0, 0.0)), circ(20.0, (LP + 1.0, 7.0))]).convex_hull
    g = g.union(unary_union([circ(12.0, (LP + 3.0, 0.0)), circ(8.6, (RH, 0.0))]).convex_hull).union(unary_union([circ(HUB_V).intersection(box(-30.0, 0.0, 30.0, 30.0)), Point(27.0, 14.5), Point(LP, 0.0)]).convex_hull)
    cut = affinity.translate(mouth(KP + CLR, waist(), a - 1.5, b + 2.0), LP, 0.0)
    for q in (*road()[::3], road()[-1], *road(-0.6)[::3], road(-0.6)[-1]):    # 이음 막대의 갈고리가 지나는 자리를 비움
        (c, p), v = link_at(q[1]), np.array(B_PT) + q[6]
        g = g.difference(rot(affinity.translate(put(circ(KA + CLR + JAW + BELL[0] + BELL[1] + 5.0, (LAP, 0.0)), c, p), -v[0], -v[1]), -q[0]))
    return big(g.difference(cut).buffer(-2.2).buffer(2.2).union(circ(HUB_V)).difference(cut))


@lru_cache(None)
def ridge_plan():
    """레버 팔에서 갈고리 둘레를 두껍게 돋운 곳(앞으로 당겨도 안 부러지게)"""
    g = arm_plan().intersection(unary_union([box(0.0, -30.0, 70.0, -KP - 0.6), box(LP + KP + 1.6, -30.0, 70.0, 30.0)]))
    return big(g.buffer(-1.0).buffer(1.0)).difference(circ(PB_R + CLR + 1.0))


@lru_cache(None)
def stop_xy():
    """놓은 레버가 닿는 멈춤 기둥의 자리(바퀴 축이 원점)"""
    g = put(arm_plan(), EPS[1], B_PT)
    n = pol(1.0, EPS[1] + 90.0)
    g = affinity.translate(g, *road()[0][6])
    p = pol(STOP_R, EPS[1], B_PT)
    t = np.arange(5.0, 40.0, 0.005)
    d = shapely.distance(shapely.points(p[0] + t * n[0], p[1] + t * n[1]), g)
    k = int(np.argmax(d >= STOP_D))
    return p[0] + t[k] * n[0], p[1] + t[k] * n[1]


STOP_R, STOP_D = 58.0, 7.5
Q_B = [(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]) for h in H_B]


@lru_cache(None)
def fence_plan():
    return ring(WALL_R + 0.02, WALL_R + 3.6, *WALL_A)     # 놓은 띠가 닿는 면(원을 다각형으로 깎은 만큼만 뒤로)


@lru_cache(None)
def tower_plan():
    """띠를 덮는 꼬치를 꽂는 세 기둥"""
    out = []
    for (a, d, t), (lo, hi, f) in zip(GUARD_A, TOW_W):                    # 안쪽 면은 바퀴 축을 가운데로 한 둥근 면(손잡이와의 사이가 어디서나 같음)
        out.append(rot(box(30.0, lo - d, t + SK_G - TOW_OUT, hi - d).difference(circ(f, n=256)), a))
    out[0] = out[0].difference(rot(box(-90.0, -90.0, WALL_R + 0.6, 90.0), UP["tA"]))      # 여기부터 띠가 곧게 펴져 바깥으로 나감
    return out


@lru_cache(None)
def base_plan():
    g = [fence_plan(), *tower_plan(), circ(15.0, B_PT), circ(11.0, stop_xy()), *(circ(6.5, q) for q in Q_B)]
    return unary_union(g).convex_hull


# ═════════════════ 입체 ═════════════════
PA_Z = 9.4                                             # 레버 기둥의 굵은 뿌리가 끝나는 높이(그 위 비탈이 레버를 받침)
P_BORE, H_BORE = PB_R - 2 * WALL, 1.8                  # 기둥, 손잡이의 속 구멍


def post(c, z_sh, zx, xa, r=PB_R, w=XW):
    """받침판에 선 굵은 기둥(z_sh 까지는 굵게)"""
    m = _cyl(r, Z_BASE - 0.01, zx + POST_UP, *c)
    m = m + _cyl(PA_R, Z_BASE - 0.01, z_sh, *c) + _cone(PA_R, r, z_sh - 0.01, z_sh + PA_R - r, *c)
    t = zx + POST_UP
    m = m - (_cyl(r + 9.0, t - 3.0, t + 0.01, *c) - _cone(r, r - 3.01, t - 3.0, t + 0.01, *c))      # 끝 모서리를 깎아 손잡이를 쥔 손가락에서 멀게
    m = m - _cyl(P_BORE, -1.0, z_sh, *c) - _cone(P_BORE, 0.0, z_sh - 0.01, z_sh + P_BORE, *c)      # 앞쪽 꼬치 구멍 둘레는 속을 안 비움
    return m - cross_hole(zx, xa, pol(w, xa + 90.0, c)) - cross_hole(zx, xa, pol(w, xa - 90.0, c))


@lru_cache(None)
def base_local():
    m = K.prism(base_plan(), 0.0, Z_BASE) + K.prism(fence_plan(), Z_BASE - 0.01, WALL_Z)
    m = m - K.prism(circ(RW + 0.5).difference(circ(18.0)), Z_BASE - 1.0, Z_BASE + 0.01)      # 바퀴가 기울어도 테의 뒷면이 바닥에 안 끌리게
    for g, (a, d, t) in zip(tower_plan(), GUARD_A):
        m = m + K.prism(g, Z_BASE - 0.01, ZG + TOW_UP)
        m = m - K.prism(teardrop(K.FIT_D / 2), t - 5.0, t + SK_G + 9.0).rotate((90.0, 0.0, 90.0)).translate((0.0, -d, ZG)).rotate((0.0, 0.0, a))
    m = m + _cyl(STOP_D, Z_BASE - 0.01, Z_STOP, *stop_xy())
    for x, y in Q_B:
        m = m + _cyl(6.0, Z_BASE - 0.01, SK_BACK + SK_AN, x, y)
    for c in ((0.0, 0.0), B_PT):                                        # 기둥 속을 받침판까지 비움(뒤가 트임)
        m = m - _cyl(P_BORE, -1.0, Z_BASE + 0.1, *c)
    m = m + post((0.0, 0.0), Z_BASE + 4.0, ZX_W, XA_W) + post(B_PT, PA_Z, ZX_V, XA_V)
    for x, y in Q_B:
        m = m - _cyl(K.FIT_D / 2, -1.0, 90.0, x, y, 32)
    return tidy(m)


def lip(h, z0, z1, r):
    """통의 앞쪽: 모서리를 깎고 꼬치에 닿는 낮은 입술"""
    return _cyl(h, z0, z1 - 1.8) + _cone(h, h - 1.4, z1 - 1.81, z1 - 0.4) + _cyl(R_FR, z1 - 0.41, z1)


def knob(x, z0, zp, top, r0):
    """굵은 받침 위에 선 손잡이"""
    return _cone(r0, KN + 0.8, z0, zp, x) + _cone(KN + 0.8, KN, zp - 0.01, zp + 0.8, x) + _cyl(KN, zp, top, x)


POCKET = 62.0                                          # 바퀴 앞면의 움푹한 곳이 손잡이 양쪽으로 벌어진 각(손잡이 무게와 균형)


@lru_cache(None)
def pocket_plan():
    """바퀴 앞면의 얕게 움푹한 곳: 손잡이 쪽을 파내 손잡이 무게와 균형을 맞춤"""
    return ring(HUB_W + 3.0, 44.0, -POCKET, POCKET).difference(circ(10.0, (RK, 0.0))).difference(box(10, -6, RK, 6)).buffer(-1.5).buffer(1.5)


@lru_cache(None)
def wheel_local():
    m = K.prism(circ(RW, n=360), BZ0, BZ1) - K.prism(pocket_plan(), WZR, 60.0) + lip(HUB_W, BZ1 - 0.01, WZH, PB_R)
    m = m + knob(RK, BZ1 - 0.01, WZP, HTOP_W, KNR) ^ _cyl(RW, 0.0, 90.0)
    z = Z_BASE + 4.0 + CLR
    return tidy(m - _cyl(PB_R + CLR, 0.0, 90.0) - _cyl(PA_R + CLR, 0.0, z) - _cone(PA_R + CLR, PB_R + CLR, z - 0.01, z + PA_R - PB_R) - _cyl(H_BORE, BZ0 + 2.4, 90.0, RK))


@lru_cache(None)
def lever_local():
    m = K.prism(arm_plan(), VZ0, VZ1) + K.prism(ridge_plan(), VZ1 - 0.01, VZR) + lip(HUB_V, VZ1 - 0.01, VZH, PB_R) + knob(RH, VZ1 - 0.01, VZP, HTOP_V, 8.0)
    m = m - _cone(KP + CLR + FL + 0.3, KP + CLR, VZ0 - 0.01, VZ0 + FL + 0.3, LP) ^ m
    z = PA_Z + CLR
    return tidy(m - _cyl(PB_R + CLR, 0.0, 90.0) - _cone(PA_R + CLR, PB_R + CLR, z, z + PA_R - PB_R) - _cyl(H_BORE, VZ0 + 2.4, 90.0, RH))


@lru_cache(None)
def link_local():
    lo = big(link_plan().difference(unary_union([put(circ(EYE_R + 0.8), 0.0, inv_link(X, B_PT)) for _, X, *_ in road()[::4] + road(-0.6)[::4]])).difference(circ(KP + 3.0)).buffer(-1.2).buffer(1.2))
    m = K.prism(link_plan(), VZ0, BZ1) + K.prism(lo.intersection(link_plan()), BZ0, VZ0 + 0.01)
    m = m + _cone(KP + FL, KP, VZ0, VZ0 + FL) - _cone(KA + CLR, KA + CLR + FL + 0.3, BZ1 - FL - 0.3, BZ1 + 0.01, LAP)
    return tidy(m)


def inv_link(X, p):
    a, c = link_at(X)
    q = affinity.rotate(Point(p[0] - c[0], p[1] - c[1]), -a, origin=(0, 0))
    return q.x, q.y


def band_solid(X, thin=0.0):
    """그 자세로 휜 띠(바퀴 축이 원점)"""
    g, c, b = band_plan(X, -thin).union(bell_plan(X, thin)), tuple(X[-2]), tuple(X[0])
    eye = circ(EYE_R, b)
    m = K.prism(g.difference(circ(EYE_CUT, b)), BZ0, BZ1) + K.prism(unary_union([g, eye, neck_plan(X, thin)]), BZ0, EZ1)
    m = m + _cyl(KA, BZ0, BZ1, *c) + _cone(KA, KA + FL, BZ1 - FL, BZ1, *c)
    return tidy(m - _cyl(PA_R + CLR, 0.0, 90.0, *b))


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
        return np.abs((np.roll(w, -1) - w + math.pi) % (2 * math.pi) - math.pi) * far_[b] + np.linalg.norm(np.roll(r, -1, axis=0) - r, axis=1)
    dist = lambda q, g: shapely.distance(shapely.points(q), g)   # noqa: E731
    far = lambda q, g, r: ~shapely.dwithin(shapely.points(q), g, r)   # noqa: E731  거리가 r 보다 먼가(거리를 다 재는 것과 답이 같고 빠름)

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
        hits, turn_ = [], [b] + obs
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
                for o in turn_[:]:                                    # 자주 막는 몸부터 봄(모두 비어야 들어가므로 차례를 바꿔도 답은 같음)
                    gt[gt] = far(p16[gt], G[o][bk[gt]], fing / 2 - (0.0 if o == b else 0.3))
                    if not gt.any():
                        turn_.remove(o)
                        turn_.insert(0, o)
                        break
                got[i0:i0 + 32] = gt
                if gt.any():
                    break
            if not got.any():
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), fing)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = far(at(a, back, jj, m / 2), G[b][back], m / 2 - 1e-7)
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

# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
def _fem(g, fixed, pt, F, b, h=0.1, near=1.0):
    """평면 응력 유한 요소(네모 칸 h mm)로 윤곽 g 를 풀어 가장 큰 폰 미제스 응력. 닿는 점에서 near mm 안(눌린 자국)은 빼고, 계단 가장자리가 튀지 않게 0.5 mm 네모 안에서 고르게 함"""
    x0, y0, x1, y1 = g.bounds
    nx, ny = int((x1 - x0) / h) + 1, int((y1 - y0) / h) + 1
    XX, YY = np.meshgrid(x0 + (np.arange(nx) + 0.5) * h, y0 + (np.arange(ny) + 0.5) * h)
    on, nu, gp = shapely.contains_xy(g, XX, YY), 0.35, 1 / math.sqrt(3)
    D = E_HI / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])

    def B(s, t):
        dN = np.array([[t - 1, 1 - t, 1 + t, -1 - t], [s - 1, -1 - s, 1 + s, 1 - s]]) / (2 * h)
        M = np.zeros((3, 8))
        M[0, ::2] = M[2, 1::2] = dN[0]
        M[1, 1::2] = M[2, ::2] = dN[1]
        return M
    Ke = sum(B(s, t).T @ D @ B(s, t) for s in (-gp, gp) for t in (-gp, gp)) * h * h / 4 * b
    jj, ii = np.nonzero(on)
    n0 = jj * (nx + 1) + ii
    nd = np.stack([n0, n0 + 1, n0 + nx + 2, n0 + nx + 1], 1)
    dof = np.stack([2 * nd, 2 * nd + 1], 2).reshape(len(nd), 8)
    N = 2 * (nx + 1) * (ny + 1)
    used = np.zeros(N, bool)
    used[dof.ravel()] = True
    PX, PY = (v.ravel() for v in np.meshgrid(x0 + np.arange(nx + 1) * h, y0 + np.arange(ny + 1) * h))
    fr = (used & ~np.repeat(fixed(PX, PY), 2)).astype(float)
    w = (np.hypot(PX - pt[0], PY - pt[1]) < 0.35) & used[::2]
    f = np.zeros(N)
    f[0::2][w], f[1::2][w] = F[0] / w.sum(), F[1] / w.sum()
    f *= fr
    dg = np.maximum(np.bincount(dof.ravel(), np.tile(np.diag(Ke), len(dof)), N), 1e-9)
    u, r = np.zeros(N), f.copy()
    p = r / dg
    rz, r0 = r @ p, math.sqrt(f @ f)
    while math.sqrt(r @ r) > 1e-6 * r0:                                       # 켤레 기울기법
        q = np.bincount(dof.ravel(), ((p * fr)[dof] @ Ke).ravel(), N) * fr
        a = rz / (p @ q)
        u, r = u + a * p, r - a * q
        z = r / dg
        rz, k = r @ z, rz
        p = z + rz / k * p
    S = np.zeros((3, ny, nx))
    S[:, jj, ii] = ((u[dof] @ B(0, 0).T) @ D.T).T
    k = int(round(0.2 / h))
    avg = lambda v: sum(np.pad(v, k)[k + i:k + i + ny, k + j:k + j + nx] for i in range(-k, k + 1) for j in range(-k, k + 1))   # noqa: E731
    sx, sy, t = (avg(v) / np.maximum(avg(on.astype(float)), 1e-9) for v in S)
    ok = on & (np.hypot(XX - pt[0], YY - pt[1]) > near) & ~fixed(XX, YY)
    return float(np.sqrt(sx * sx - sx * sy + sy * sy + 3 * t * t)[ok].max())


def _wmod(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return _wmod(2 * r, 2 * b)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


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


def drilled(r, b, w=0.0):
    """가로 꼬치 구멍(가운데 하나, w 가 있으면 옆으로 비켜난 둘)이 지나는 높이의 단면 계수(약한 쪽)"""
    q = circ(r).difference(circ(b)).difference(unary_union([box(-99, s - K.FIT_D / 2, 99, s + K.FIT_D / 2) for s in (-w, w)]))
    if r - b > 2 * WALL:
        q = q.difference(q.buffer(-WALL))
    c = [zmod_axis(q, a) for a in (0.0, 90.0)]
    return min(c), q.area


def shell_cut(m, x):
    """입체를 +x 쪽 x 자리에서 자른 단면(가로 = 앞뒤의 반대, 세로 = y)에서 벽 4겹(옆 1.6)과 위아래 1.2 mm 만 남긴 것"""
    q = K.D.man_slice(m.rotate((0.0, -90.0, 0.0)), float(x)).buffer(0)
    n = q.buffer(-SKIN)
    return q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))


def plate_rows(m, a, x0, x1, tip, F=HOLD):
    """판 m 을 a 도 쪽으로 자르며, 그 쪽 tip mm 자리를 앞으로 F 로 당길 때 가장 큰 굽힘 응력과 그 자리"""
    m, best = m.rotate((0.0, 0.0, -a)), (0.0, 0.0)
    for x in np.arange(x0, x1, 1.0):
        sh = shell_cut(m, x)
        best = max(best, (F * (tip - x) / zmod_axis(sh, 90.0), float(x)))
    return best



def lift_beam(P, t, h, E, load_i, F, back, front):
    """띠를 앞(+w)으로 당길 때: 휜 막대를 굽힘과 비틂을 받는 토막들로 봄. back 은 뒤에서, front 는 앞에서 한쪽으로만 받치는 자리(점 번호 → 틈)"""
    P = np.asarray(P, float)
    t = np.asarray(t, float)
    h = np.asarray(h, float)
    n = len(P)
    m = n - 1
    nd = 3 * n
    K = np.zeros((nd, nd))
    rhs = np.zeros(nd)
    rhs[3 * load_i] = F
    for i in range(n):
        K[3*i, 3*i] += 1e-3
        K[3*i+1, 3*i+1] += 1e-1
        K[3*i+2, 3*i+2] += 1e-1
    seg = []
    for e in range(m):
        d = P[e+1] - P[e]
        L = np.hypot(d[0], d[1])
        c, s = d[0]/L, d[1]/L
        EI = E*t[e]*h[e]**3/12.0
        b, a = min(t[e], h[e]), max(t[e], h[e])
        GJ = E / 2.7 * a * b ** 3 / 3.0 * (1.0 - 0.63 * b / a)
        seg.append((L, c, s, EI, GJ))
        kl = np.zeros((6, 6))
        kl[np.ix_([0, 1, 3, 4], [0, 1, 3, 4])] = np.array(
            [[12, 6*L, -12, 6*L], [6*L, 4*L*L, -6*L, 2*L*L],
             [-12, -6*L, 12, -6*L], [6*L, 2*L*L, -6*L, 4*L*L]]) * EI/L**3
        kl[2, 2] += GJ/L
        kl[5, 5] += GJ/L
        kl[2, 5] -= GJ/L
        kl[5, 2] -= GJ/L
        T = np.eye(6)
        T[1, 1] = s
        T[1, 2] = -c
        T[2, 1] = c
        T[2, 2] = s
        T[4, 4] = s
        T[4, 5] = -c
        T[5, 4] = c
        T[5, 5] = s
        dof = [3*e, 3*e+1, 3*e+2, 3*e+3, 3*e+4, 3*e+5]
        K[np.ix_(dof, dof)] += T.T @ kl @ T
    U, g = np.zeros((nd, len(back) + len(front))), np.array([*back.values(), *front.values()])
    for k, i in enumerate(back):
        U[3 * i, k] = 1.0
    for k, i in enumerate(front):
        U[3 * i, len(back) + k] = -1.0
    Ki = np.linalg.inv(K)
    z = _lemke(U.T @ Ki @ U, g + U.T @ Ki @ rhs)
    u = Ki @ (rhs + U @ z)
    w = u[0::3]
    xi = np.linspace(0.0, 1.0, 11)
    Mx = np.zeros(m)
    Tx = np.zeros(m)
    frc = {}
    for e in range(m):
        L, c, s, EI, GJ = seg[e]
        w1, r1, q1 = u[3*e:3*e+3]
        w2, r2, q2 = u[3*e+3:3*e+6]
        p1 = s*r1 - c*q1
        p2 = s*r2 - c*q2
        Mx[e] = np.abs(EI/L**2*((-6+12*xi)*(w1-w2) + L*(-4+6*xi)*p1 + L*(-2+6*xi)*p2)).max()
        Tx[e] = abs(GJ*((c*r2 + s*q2) - (c*r1 + s*q1))/L)
    for v, i, q in zip(z, [*back, *front], [1.0] * len(back) + [-1.0] * len(front)):
        frc[i] = frc.get(i, 0.0) + q * float(v)
    return w, Mx, Tx, frc


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
R_B, R_W, R_E = PB_R + CLR, PB_R + CLR, PA_R + CLR    # 구멍 반지름: 레버 통, 바퀴 통, 띠의 아래 고리
FILL = 0.15
MU = (0.2, 0.3, 0.5, 0.77)


@lru_cache(None)
def masses(solid=False):
    """부품마다 (무게 g, 무게 중심). solid: 속이 꽉 찬 것으로, 아니면 벽 4겹과 위아래 껍데기에 속 15퍼센트로(0.4 mm 마다 잘라 셈)"""
    out = {}
    for nm, f in (("바퀴", wheel_local), ("레버", lever_local), ("이음 막대", link_local)):
        m = f()
        if solid:
            t = K.to_mesh(m)
            out[nm] = (float(t.volume) * RHO, tuple(float(v) for v in t.center_mass))
            continue
        b = m.bounding_box()
        zs = np.arange(b[2] + 0.2, b[5], 0.4)
        S, M, c = [K.D.man_slice(m, float(z)).buffer(0) for z in zs], 0.0, np.zeros(3)
        for i, z in enumerate(zs):
            core = S[i].buffer(-WALL) if 3 <= i < len(S) - 3 else Polygon()
            core = core.intersection(S[i - 3]).intersection(S[i + 3]) if not core.is_empty else core
            p, q = S[i].area, (1 - FILL) * core.area
            a, cc = S[i].centroid, core.centroid if q > 1e-6 else Point(0, 0)
            M += (p - q) * 0.4
            c += np.array([a.x * p - cc.x * q, a.y * p - cc.y * q, z * (p - q)]) * 0.4
        out[nm] = (M * RHO, tuple(float(v) for v in c / M))
    return out


CASES = {"보통": {}, "무르고 얇고 30퍼센트 늘어짐": dict(E=E_LO, dt=-0.1, cl=1 - CREEP), "단단하고 두꺼움": dict(E=E_HI, dt=0.1)}
SIZES = {"치수 그대로": {}, "바퀴와 띠가 0.3 씩 커서 빡빡": dict(rw=RW + 0.6), "바퀴와 띠가 0.3 씩 작아 헐거움": dict(rw=RW - 0.6, wall=0.6)}


def drop_line(e, dv=(0.0, 0.0)):
    """레버와 이음 막대의 무게가 레버를 내리누르는 돌림힘의 가장 큰 값(속을 꽉 채운 것으로)"""
    (w, c), (wl, _) = masses(True)["레버"], masses(True)["이음 막대"]
    return w * G_ACC * (c[0] * math.cos(e * DEG) - c[1] * math.sin(e * DEG)) + wl * G_ACC * LP * math.cos(e * DEG)


def rub(s, W, ds):
    """마찰 1 일 때 레버가 도는 것을 막는 돌림힘: 레버 통, 레버와 이음 막대의 마디, 이음 막대와 띠의 마디. 두 마디는 레버가 1도 돌 때 저마다 도는 각 ds 만큼만(아래 고리의 마찰은 띠를 풀 때 따로 셈)"""
    F = float(np.hypot(*s.FP))
    return R_B * (F + W) + ds[0] * (KP + CLR) * F + ds[1] * (KA + CLR) * F


def turns(s):
    """(이음 막대의 각, 띠의 A 끝이 돈 각)"""
    return np.array([link_at(s.X)[0], s.th[-2] / DEG])


def spin(a, b, de):
    """레버가 de 도 도는 동안 (이음 막대의 각, 띠 끝의 각)이 a 에서 b 로 갔을 때, 레버 1도마다 두 마디(레버와 이음 막대, 이음 막대와 띠)가 도는 각"""
    d = (b - a) / de
    return abs(1 - d[0]), abs(d[0] - d[1])


def press(s, lift, mu=0.0, rough=False, **kw):
    """손이 레버에 주는 돌림힘이 lift 가 될 때까지 누름. rough 면 레버의 마찰도 손이 이김: 마디가 도는 몫은 지금 자세와 바로 앞 걸음(1도 넘게 앞)의 실제 자세에서 셈"""
    was = s.was

    def hand():
        if not rough:
            return s.lift
        e, q = next(v for v in reversed(was) if v[0] - s.eps > 0.499)
        return s.lift + mu * rub(s, lift / RH, spin(q, turns(s), s.eps - e))
    step = s.slip if mu else s.go                                             # 마찰이 있으면 아래 고리의 마찰까지
    step(s.eps, mu=mu, **kw)
    was.append((s.eps, turns(s)))
    keep = ("X", "th", "FP", "FB", "dB", "dV", "on")
    while True:
        old = {k: getattr(s, k).copy() for k in keep}
        step(s.eps - 1.0, mu=mu, **kw)
        if hand() >= lift:
            break
        was.append((s.eps, turns(s)))
        if s.eps < -12.0:
            raise RuntimeError("끝까지 눌러도 안 조임")
    s.__dict__.update(old)                                                    # 한 걸음 앞으로 돌아가 0.1도씩 앞으로만 눌러 감(마찰이 있는 셈은 온 길을 거꾸로 되짚으면 다른 자세에 앉음)
    e = s.eps + 1.0
    while True:
        e -= 0.1
        step(e, mu=mu, **kw)
        if hand() >= lift:
            return s


def brake_row(case, size, mu):
    """레버를 6.67 뉴턴으로 누를 때(레버의 마찰은 손 힘에서 뺌) 띠가 바퀴를 붙잡는 돌림힘 둘(바퀴가 반시계, 시계로 돌려고 할 때)과 멎은 자리의 레버 각 둘,
    그다음 10 뉴턴까지 눌렀다가 손을 놓으면 끝까지 저절로 되돌아가는가: 길 위에서 (띠가 들어 올리는 힘 - 무게) / 마찰 의 최솟값과 그 각, 놓은 자리의 틈"""
    best, gap, grip, at = (9e9, 0.0), 9e9, [], []
    W = (masses(True)["레버"][0] + masses(True)["이음 막대"][0]) * G_ACC
    for sense in (1, -1):
        kw = dict(sense=sense, rw=RW, wall=0.0)
        kw.update(SIZES[size])
        s = Band(slack=SLACK, **CASES[case]).go(EPS[1], **{k: v for k, v in kw.items() if k != "sense"})      # 먼저 이음의 틈만큼 뒤처져 앉힘(slip 은 틈을 새로 들이지 않음)
        press(s, HAND / 1.5 * RH, mu, True, **kw)
        grip.append(float(s.drag))
        at.append(float(s.eps))
        press(s, HAND * RH, mu, True, **kw)
        old, e = turns(s), s.eps
        n = math.ceil((EPS[1] - e) / 0.5)                                     # 같은 크기의 걸음으로(자투리 걸음에서는 도는 몫이 부정확함)
        de = (EPS[1] - e) / n
        for _ in range(n):
            e += de
            s.slip(e, mu, **kw)
            now = turns(s)
            best = min(best, ((s.lift - drop_line(e)) / (mu * rub(s, W, spin(old, now, de))), e))
            old = now
        gap = min(gap, float(s.gap.min()))
    return (*grip, *at, float(best[0]), float(best[1]), gap)


def brake_table(part=0, of=1):
    """{(무르기, 치수, 마찰): brake_row}"""
    return {k: brake_row(*k) for k in list(itertools.product(CASES, SIZES, MU))[part::of]}


# ── 잠김 ──
FING_L, FING_NEED = 15.0, 13.2                        # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
SLANT = {"곧게": (0.0, 0.0), "옆으로 15도": (15.0, 0.0), "앞뒤로 15도": (0.0, 15.0)}


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰. 손잡이가 앞으로 나와 있어 통이 기울면 구멍의 두 끝 모서리가 기둥을 짝으로 누름(손 힘보다 큰 두 힘), 앞뒤로 비스듬한 힘은 그 짝을 더 키우고 꼬치나 턱도 누름"""
    out = {}
    for nm, R, top, z0, z1, rb in (("레버", RH, HTOP_V, VZ0, VZH, R_B), ("바퀴", RK, HTOP_W, BZ0, WZH, R_W)):
        for zn, z in (("가운데", top - FING_L / 2), ("끝", top)):
            for sn, (a, b) in SLANT.items():
                for e in (-0.3, 0.0, 0.3):
                    c, q, H, d = math.cos(b * DEG), math.sin(b * DEG), z1 - z0, z - (z0 + z1) / 2
                    M = c * d + q * R                                         # 두 짝이 같은 평면에 있다고 보고 그대로 더함(더 엄함)
                    f = (rb + e) * max(c, 2 * M / H) + q * PA_R
                    k = f"{nm} 손잡이 {zn} {sn}"
                    out[k] = min(out.get(k, 99.0), R * c * math.cos(a * DEG) / f)
    return out


# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
@lru_cache(None)
def hard_press():
    """손잡이를 50 뉴턴으로 끝까지 누를 때: [(이름, 띠의 가장 큰 응력, 당기는 힘 위, 아래, 멎은 각)]. 바퀴도 손으로 붙들어 돌리려 함(바퀴 손잡이 50 뉴턴까지)"""
    out = []
    for size in SIZES:
        for mu, sense in ((0.0, 1), (0.02, 1), (0.02, -1), (0.05, 1), (0.05, -1), (0.1, 1), (0.1, -1), (0.2, 1), (0.2, -1)):
            s, kw = Band(slack=SLACK), {**SIZES[size], "mu": mu, "sense": sense}
            press(s, HOLD * RH, **kw)
            if s.drag > HOLD * RK * 1.25:                                     # 손으로 돌리려는 힘보다 크면 바퀴는 멎어 있고 그만큼의 마찰은 안 생김
                continue
            t = s.t - 2 * WALL
            k = 1 - (t / s.t) ** 3
            out.append((f"{size}, 띠 마찰 {mu * sense:g}", float((s.sg / k)[:-1].max()), float(np.hypot(*s.FP)), float(np.hypot(*s.FB)), s.eps, s.drag))
    return out


def guard_at(i):
    """놓은 띠의 가운데 줄이 덮는 꼬치 i 밑을 지나는 점"""
    a, d, _ = GUARD_A[i]
    p, u = np.array(pol(d, a - 90.0)), np.array(pol(1.0, a))
    return p + u * (math.hypot(UP["r"], G1_Y) if i == 0 else math.sqrt(UP["r"] ** 2 - d * d))


@lru_cache(None)
def guard_arm():
    """덮는 꼬치마다 띠의 가운데 줄에서 기둥 앞면까지의 거리 가운데 가장 큰 것(띠가 꼬치를 미는 팔)"""
    out = []
    for i, (g, (a, d, _)) in enumerate(zip(tower_plan(), GUARD_A)):
        p, u = np.array(pol(d, a - 90.0)), np.array(pol(1.0, a))
        ln = LineString([p + u * 30.0, p + u * 90.0]).intersection(g)
        out.append(Point(guard_at(i)).distance(ln))
    return max(out)


@lru_cache(None)
def pull_band():
    """띠의 어느 점이든 50 뉴턴으로 앞으로 당길 때: (띠의 응력, 꼬치 하나의 힘, 아래 고리의 힘, 이음 막대 마디의 힘)"""
    X = np.array(road()[0][1][:-1])
    n = len(X)
    t = np.full(n - 1, BT)
    h = np.where(np.hypot(*((X[1:] + X[:-1]) / 2 - np.array(B_PT)).T) < EYE_CUT, EYE_H, BH)
    fr = {int(np.argmin(np.hypot(*(X - guard_at(k)).T))): 0.3 for k in range(len(GUARD_A))}
    fr[0] = 0.2
    wd = np.where(h < BH, np.interp(np.hypot(*((X[1:] + X[:-1]) / 2 - np.array(B_PT)).T), [9.0, 14.0, 18.0, 24.0, 28.0], [15.3, 16.5, 13.5, 7.4, BT]), BT)
    bk = {i: 0.2 for i in range(n)}
    sg, sk, eye, end = 0.0, 0.0, 0.0, 0.0
    J = lambda b, a: a * b ** 3 / 3 * (1 - 0.63 * b / a)                       # noqa: E731
    for i in range(1, n):
        _, M, T, f = lift_beam(X, wd, h, E_HI, i, HOLD, bk, fr)
        z = np.array([(BT_ * BH_ ** 3 - (BT_ - 2 * WALL) * (BH_ - 2 * SKIN) ** 3) / (6 * BH_) for BH_, BT_ in zip(h, wd)])
        tau = T * np.minimum(wd, h) / np.array([J(min(a, b), max(a, b)) for b, a in zip(wd, h)])
        sg = max(sg, float(np.sqrt((M / z) ** 2 + 3 * tau ** 2).max()))
        sk = max(sk, *(-f[k] for k in fr if k))
        eye = max(eye, -min(f[0], 0.0))
    return sg, sk, eye


def jaw(g, c, r, T, b, a, wrap, w):
    """마디를 문 갈고리: 마디(반지름 r)가 a 도 쪽으로 T 로 당겨져 입의 두 모서리(가운데에서 wrap 도)에 걸릴 때 한쪽 갈고리의 응력(유한 요소). 두 모서리에 나눠 실은 힘을 둘 다 봄"""
    best = 0.0
    for sgn in (1, -1):
        v = pol(1.0, a + sgn * wrap)
        p = (c[0] + (r + 0.3) * v[0], c[1] + (r + 0.3) * v[1])
        N = T / (2 * math.cos(wrap * DEG))
        q = rot(affinity.translate(g, -c[0], -c[1]), 90.0 - a).intersection(box(-30, -9.0, 30, 30))
        pt = rot(Point(p[0] - c[0], p[1] - c[1]), 90.0 - a)
        n = pol(1.0, 90.0 + sgn * wrap)
        half = big(q.intersection(box(-30, -9.0, 0, 30) if pt.x < 0 else box(0, -9.0, 30, 30)))
        best = max(best, _fem(half, lambda x, y: (y < -8.4) | (np.abs(x) < 0.25), (pt.x, pt.y), (N * n[0], N * n[1]), b, 0.2, 1.5))
    return best / (1 - (1 - 2 * WALL / w) ** 3)                               # 갈고리의 굵기 w 가운데 벽 4겹만 셈


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    hp = hard_press()
    TA, TB = max(q[2] for q in hp), max(q[3] for q in hp)
    zv, zw = HTOP_V - FING_L / 2, HTOP_W - FING_L / 2
    a, b, ba, bb = link_swing()
    pb = pull_band()
    # 레버 기둥 뿌리: 손 힘(옆)과 두 가닥의 당김을 가장 나쁜 쪽으로
    X = road()[-1][1]
    ua, ub = (X[-2] - X[-1]) / np.hypot(*(X[-2] - X[-1])), (X[3] - X[0]) / np.hypot(*(X[3] - X[0]))
    pull = float(np.hypot(*(TA * ua - TB * -ub)))                             # 두 가닥이 바퀴를 당기는 힘을 모은 것
    zm, ze = (VZ0 + BZ1) / 2, (BZ0 + EZ1) / 2

    def foot(z0):
        best = 0.0
        for v in range(0, 360, 10):
            m = HOLD * (zv - z0) * np.array(pol(1.0, v)) + TA * max(zm - z0, 0.0) * ua + TB * max(ze - z0, 0.0) * ub
            best = max(best, float(np.hypot(*m)))
        return best
    # 손잡이를 앞으로 당길 때: 통이 기울어 기둥의 꼬치가 버팀(지렛대 받침은 통 뒷면의 가장자리)
    pv, pw = HOLD * (RH + HUB_V) / (HUB_V + R_FR * 0.7), HOLD * (RW + HUB_W) / (HUB_W + R_FR * 0.7)
    lever = math.sqrt(R_FR ** 2 - XW ** 2) - math.sqrt(PB_R ** 2 - XW ** 2) + 1.6
    db = drilled(PB_R, 0.0, XW)
    wl = ring(WALL_R, WALL_R + 3.6, -20.0, 20.0)
    wz = zmod_axis(affinity.translate(wl.difference(wl.buffer(-WALL)), -WALL_R, 0.0), 90.0)
    tz = [g.difference(g.buffer(-WALL)) for g in (box(0.0, -8.0, min(t + SK_G - TOW_OUT - f for (_, _, t), (_, _, f) in zip(GUARD_A[:3], TOW_W)), 8.0),)]
    st = HOLD * RH / STOP_R + 0.0
    s_ = [
        ("레버 손잡이의 가는 곳(옆으로)", kt * HOLD * (zv - VZP) / tube(KN, H_BORE), LIM_X),
        ("레버 손잡이의 굵은 뿌리(옆으로)", kt * HOLD * (zv - VZ1) / tube(8.0, H_BORE), LIM_X),
        ("레버의 팔(옆으로)", kt * HOLD * RH / slab(VZ1 - VZ0, 2 * 12.0, SKIN, WALL), LIM_P),
        ("레버의 팔을 앞으로 당김", plate_rows(lever_local(), 0.0, HUB_V, RH - 8.0, RH + 8.0)[0], LIM_P),
        ("레버 팔의 비틀림(전단을 당김으로 고침)", math.sqrt(3) * HOLD * (zv - (VZ0 + VZ1) / 2) / (2 * (18.0 - WALL) * (VZ1 - VZ0 - SKIN) * SKIN), LIM_P),
        ("레버의 갈고리(이음 막대가 당김, 유한 요소)", jaw(arm_plan(), (LP, 0.0), KP, TA, BZ1 - VZ0, (a + b) / 2, (b - a) / 2 + 3.0 + math.degrees(math.asin((LW / 2 + 0.7) / KP)), 14.2 - 3.0 - KP - CLR), LIM_P),
        ("이음 막대의 갈고리(띠가 당김, 유한 요소)", jaw(link_plan(), (LAP, 0.0), KA, TA, BZ1 - BZ0, (ba + bb) / 2, (bb - ba) / 2 + 2.0 + math.degrees(math.asin((BT / 2 + 0.7) / KA)), JAW), LIM_P),
        ("이음 막대의 허리(당김과 옆으로 50 뉴턴)", max(TA / (w * (BZ1 - VZ0)) + HOLD * x * (LAP - x) / LAP / slab(BZ1 - VZ0, w, SKIN, WALL) for x, w in ((KP - 1.0, LW), (8.0, LW + 0.3 * (LWM - LW)), (12.0, LW + 0.7 * (LWM - LW)), (LAP / 2, LWM))), LIM_P),
        ("이음 막대의 허리를 앞으로", HOLD * LAP / 4 / slab(LWM, BZ1 - VZ0), LIM_P),
        ("이음 막대가 앞뒤로 어긋나게 당겨짐", TA * ((VZ0 + BZ1) / 2 - (BZ0 + BZ1) / 2) / slab(LW, BZ1 - VZ0) + TA / (LW * (BZ1 - VZ0)), LIM_P),
        ("띠(손잡이를 50 뉴턴으로 누름)", max(q[1] for q in hp), LIM_P),
        ("띠(놓은 채 늘 휘어 있음)", max(float((Band(slack=SLACK, dt=0.1).go(EPS[1], **k).sg / (1 - (1 - 2 * WALL / (BT + 0.1)) ** 3))[:-1].max()) for k in SIZES.values()), LIM_X),
        ("띠를 앞으로 당김", pb[0], LIM_P),
        ("띠의 곧은 가닥을 옆으로", HOLD * (LAP + 9.0) / 4 / slab(BH, BT, SKIN, WALL), LIM_P),
        ("띠의 아래 고리(당김)", TB / (2 * 2 * WALL * EYE_H / 2) / 2 + 0.0, LIM_P),
        ("띠와 아래 고리 사이의 낮은 곳", TB / (BT * EYE_H) + TB * ((BZ0 + BZ1) / 2 - (BZ0 + EZ1) / 2) * (EYE_CUT - 9.0) / 40.0 / slab(12.0, EYE_H), LIM_P),
        ("띠를 덮는 꼬치", pb[1] * guard_arm() / skw, LIM_SK),
        ("띠를 덮는 꼬치의 기둥 뿌리", kt * (pb[1] * max(8.5 + 5.0, guard_arm() + 8.2) + HOLD * (ZG - Z_BASE)) / zmod_axis(tz[0], 0.0), LIM_X),
        ("띠 바깥 울의 뿌리(띠를 밖으로 당김)", kt * HOLD * (13.0 - Z_BASE) / wz, LIM_X),
        ("멈춤 기둥 뿌리(손잡이를 위로 50 뉴턴)", kt * st * ((VZ0 + Z_STOP) / 2 - Z_BASE) / tube(STOP_D, 0.0), LIM_X),
        ("레버 기둥 뿌리", kt * foot(Z_BASE) / tube(PA_R, P_BORE), LIM_X),
        ("레버 기둥의 가는 곳", kt * foot(EZ1 + 1.9) / tube(PB_R, P_BORE), LIM_X),
        ("레버 기둥의 꼬치 구멍 자리(손잡이를 앞으로)", pv / db[1] + pv * PB_R / 2 / db[0], LIM_X),
        ("레버 기둥의 꼬치(손잡이를 앞으로)", pv / 2 * lever / 2 / skw, LIM_SK),
        ("바퀴 손잡이의 가는 곳(옆으로)", kt * HOLD * (zw - WZP) / tube(KN, H_BORE), LIM_X),
        ("바퀴 손잡이의 굵은 뿌리(옆으로)", kt * HOLD * (zw - BZ1) / tube(KNR, H_BORE), LIM_X),
        ("바퀴 기둥 뿌리(손잡이를 옆으로, 또는 띠가 당김)", kt * max(HOLD * (zw - Z_BASE), pull * ((BZ0 + BZ1) / 2 - Z_BASE)) / tube(PA_R, P_BORE), LIM_X),
        ("바퀴 기둥의 가는 곳(손잡이를 옆으로)", kt * HOLD * (zw - Z_BASE - 5.0) / tube(PB_R, P_BORE), LIM_X),
        ("바퀴 기둥의 꼬치 구멍 자리(테를 앞으로)", pw / db[1] + pw * PB_R / 2 / db[0], LIM_X),
        ("바퀴 기둥의 꼬치(테를 앞으로)", pw / 2 * lever / 2 / skw, LIM_SK),
    ]
    return s_

def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))




# ═════════════════ 자세와 입체 모으기 ═════════════════
NP = 10                                               # 끼임을 볼 때 띠를 나눈 조각 수
WANG = -150.0                                         # 그림과 조립에서 바퀴 손잡이가 놓인 각


@lru_cache(None)
def light():
    """손 10 뉴턴으로 천천히 누르는 길(놓은 자리 → 멎는 자리): [(레버 각, 마디 자리, 띠가 드는 돌림힘, 레버가 옮겨 앉은 양, 고리가 옮겨 앉은 양, 마디가 돈 각)] 0.1도마다 사이를 이음"""
    s, r = Band(slack=SLACK), []
    for e in RUN:
        s.go(e)
        r.append((e, s.X.copy(), s.lift, s.dV.copy(), s.dB.copy(), s.th.copy()))
        if s.lift > HAND * RH:
            break
    out = []
    for a, b in zip(r, r[1:]):
        out += [tuple(p + (q - p) * i / 5 for p, q in zip(a, b)) for i in range(5)]
    return tuple(out) + (r[-1],)


SK_POST = {"바퀴 기둥 꼬치": (0.0, 0.0, ZX_W, XA_W, XW), "레버 기둥 꼬치": (*B_PT, ZX_V, XA_V, XW)}


def post_sk(nm, s):
    """나란한 두 기둥 꼬치 가운데 하나"""
    x, y, z, a, w = SK_POST[nm]
    return cross_sk(z, a, pol(w, a + 90.0 * s, (x, y)), SK_X)


def guard_sk(i):
    a, d, t = GUARD_A[i]
    return _cyl(SKR, t, t + SK_G, n=32).rotate((90.0, 0.0, 90.0)).translate((0.0, -d, ZG)).rotate((0.0, 0.0, a))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def on_o(m):
    return m.translate((*O, 0.0)) if isinstance(m, mf.Manifold) else affinity.translate(m, *O)


@lru_cache(None)
def statics():
    st = {"받침판": on_o(base_local()), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    st.update({k: on_o(post_sk(k, 1) + post_sk(k, -1)) for k in SK_POST})
    st.update({f"띠 덮는 꼬치 {i + 1}": on_o(guard_sk(i)) for i in range(len(GUARD_A))})
    st.update({f"받침판 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


TOUCH = 0.02                                          # 서로 닿아 있는 짝을 입체로 볼 때 떼어 놓는 양


def lever_at(p):
    e, dv = p[0], np.array(p[3])
    e = e - 0.05 if e > EPS[1] - 0.04 else e
    return _place(lever_local(), e, tuple(np.array(B_PT) + dv * (1 - TOUCH / CLR)))


def movers(p, wa=WANG):
    X = np.array(p[1])
    X[0] -= np.array(p[4]) * TOUCH / CLR
    a, c = link_at(X)
    return {"바퀴": on_o(_place(wheel_local(), wa, (0.0, 0.0))), "띠": on_o(band_solid(X, TOUCH)), "이음 막대": on_o(_place(link_local(), a, c)), "레버": on_o(lever_at(p))}


def all_solids(p, wa=WANG):
    return {**statics(), **movers(p, wa)}


# ═════════════════ 손가락 끼임 ═════════════════
def piece(i, grow=0.0):
    """띠 조각 i 의 윤곽과 그 가운데 마디 번호(풀린 자세, 가운데 마디가 원점)"""
    X = np.array(light()[0][1])
    n = len(X) - 2
    a, b = i * n // NP, (i + 1) * n // NP
    m = 0 if i == 0 else n if i == NP - 1 else (a + b) // 2                 # 고리·갓이 붙은 두 끝 조각은 마디에 맞춰 놓음(가운데에 맞추면 띠가 휜 만큼 고리와 갓이 마디에서 어긋남)
    g = LineString(X[a:b + 1]).buffer(BT / 2 + grow, cap_style=2, join_style=1)
    if i == 0:
        g = unary_union([g, circ(EYE_R + grow, X[0]), neck_plan(X, -grow)])
    if i == NP - 1:
        g = unary_union([g, circ(KA + FL + grow, X[-2]), bell_plan(X, -grow)])
    return affinity.translate(g, -X[m][0], -X[m][1]), m


@lru_cache(None)
def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽, 앞면 높이). e: 윤곽이 둘레로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    bar = lambda nm: unary_union([affinity.translate(rot(box(-SK_X / 2, -SKR, SK_X / 2, SKR), SK_POST[nm][3]), *pol(SK_POST[nm][4], SK_POST[nm][3] + 90.0 * s, SK_POST[nm][:2])) for s in (1, -1)])      # noqa: E731
    B = {"바퀴": ("W", fat(circ(RW, n=180)), BZ1), "바퀴 통": ("W", fat(circ(HUB_W)), WZH), "바퀴 손잡이": ("W", fat(circ(KNR, (RK, 0.0))), HTOP_W),
         "레버": ("V", fat(arm_plan()), VZR), "레버 통": ("V", fat(circ(HUB_V)), VZH), "레버 손잡이": ("V", fat(circ(8.0, (RH, 0.0))), HTOP_V), "이음 막대": ("L", fat(link_plan()), BZ1)}
    B.update({f"띠 {i + 1}": (f"S{i}", piece(i, e)[0], BZ1 if i else EZ1) for i in range(NP)})
    B.update({"울": ("fix", fat(fence_plan()), WALL_Z), "멈춤 기둥": ("fix", fat(circ(STOP_D, stop_xy())), Z_STOP), "받침판": ("fix", fat(base_plan()), Z_BASE), "바닥판": ("fix", box(-80.0, -120.0, 160.0, K.BASE_TOP - O[1]), 70.0),
              "바퀴 기둥": ("fix", fat(circ(PB_R)).union(fat(bar("바퀴 기둥 꼬치"))), ZX_W + POST_UP), "레버 기둥": ("fix", fat(circ(PB_R, B_PT)).union(fat(bar("레버 기둥 꼬치"))), ZX_V + POST_UP)})
    for i, (t, (a, d, s)) in enumerate(zip(tower_plan(), GUARD_A)):
        B[f"꼬치 기둥 {i + 1}"] = ("fix", fat(t.union(rot(box(s, -d - SKR, s + SK_G, -d + SKR), a))), ZG + TOW_UP)
    return B


SKIP = frozenset(frozenset((f"띠 {i + 1}", f"띠 {j + 1}")) for i in range(NP) for j in range(i))


def where(p, wa):
    """무리마다 (돌린 각 라디안, 자리)"""
    X, X0, th = np.array(p[1]), np.array(light()[0][1]), np.array(p[5]) - np.array(light()[0][5])
    a, c = link_at(X)
    out = {"W": (wa * DEG, (0.0, 0.0)), "V": (p[0] * DEG, tuple(np.array(B_PT) + p[3])), "L": (a * DEG, c), "fix": (0.0, (0.0, 0.0))}
    for i in range(NP):
        m = piece(i)[1]
        out[f"S{i}"] = (float(th[m]), tuple(X[m]))
    return out


def _wheel_alone(names):
    """바퀴 손잡이가 낀 짝만 볼 때 건너뛸 짝(나머지 짝은 다른 길에서 봄)"""
    return SKIP | {frozenset(q) for q in itertools.combinations(names, 2) if "바퀴 손잡이" not in q}


@lru_cache(None)
def pinch_paths():
    """손으로 움직이는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 되풀이해 도는가, 바퀴 손잡이를 어떻게 보는가)]. 레버는 되돌리는 띠의 힘도 손 힘에 더함.
    손잡이 "뺌": 바퀴 손잡이가 없다고 치고(가리는 것이 줄어 더 엄함) 나머지 모든 짝. "만": 바퀴 손잡이가 낀 짝만"""
    c = light()
    tr = [RH * abs(b[0] - a[0]) * DEG * (1 + max(a[2], b[2]) / (HAND * RH)) for a, b in zip(c, c[1:])] + [0.0]
    out = [("레버를 누르고 놓음", [where(p, 0.0) for p in c], tr, False, "뺌")]
    for wa in (0.0, 90.0, 180.0, 270.0):
        out.append((f"바퀴 손잡이가 {wa:.0f}도에 있을 때 레버를 누르고 놓음", [where(p, wa) for p in c], tr, False, "만"))
    for nm, p in (("놓은", c[0]), ("반쯤 누른", c[len(c) // 2])):
        w = where(p, 0.0)
        out.append((f"레버를 {nm} 채 바퀴를 한 바퀴", [{**w, "W": (0.5 * k * DEG, (0.0, 0.0))} for k in range(720)], [RW * 0.5 * DEG] * 720, True, "만"))
        out.append((f"레버를 {nm} 채 둥근 바퀴를 120도(둥글어서 어느 120도나 같음)", [{**w, "W": (0.5 * k * DEG, (0.0, 0.0))} for k in range(241)], [RW * 0.5 * DEG] * 241, False, "뺌"))
    return out


def pinch(k, e=0.0, step=0.5):
    """공통 셈. 예외 없음(다른 몸이 먼저 누른 자리도, 벌어진 각이 큰 자리도 안 뺌). 지름 16(12 까지)과 가는 손가락 지름 10(7.5 까지)을 함께. k 번째 길. 돌려줌 (길 이름, 둘씩 {짝: (힘, 벌어진 각, 점)})"""
    nm, ps, tr, cyc, how = pinch_paths()[k]
    B, out, memo, t = dict(nip_bodies(e)), [], {}, np.array(tr)
    if how == "뺌":
        del B["바퀴 손잡이"]
    if "바퀴를" in nm:                                                        # 바퀴만 도는 길에서는 나머지가 서로 안 움직임
        B = {n: ((g if g == "W" else "fix"), q if g in ("W", "fix") else put(q, ps[0][g][0] / DEG, ps[0][g][1]), z) for n, (g, q, z) in B.items()}
        B["띠"] = ("fix", unary_union([B.pop(f"띠 {i + 1}")[1] for i in range(1, NP)]), BZ1)
    for kw in ({}, dict(fing=10.0, squeeze=7.5)):
        q = pinch_ref(B, lambda gr, i: ps[i][gr], len(ps), lambda a, b: t, step=step, cyclic=cyc, skip=_wheel_alone(B) if how == "만" else SKIP, first=False, open_max=180.0, memo=memo, **kw)
        out.append({i: (v["F"], v["ang"], v["pt"]) for i, v in q.items()})
    return nm, out


def pinch_part(ks, e=0.0):
    return [pinch(k, e) for k in ks]


# ═════════════════ 입체로 보는 검사 ═════════════════
def _over(part, of=2):
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수)"""
    c, st, worst, who = light(), statics(), 0.0, ""
    idx = sorted({*range(0, len(c), 5), len(c) - 1})[part::of]
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b]) if {a, b} != {"뒤판", "바닥판"} else 0.0
            if v > worst:
                worst, who = v, f"{a}~{b}"
    for n, i in enumerate(idx):
        m = movers(c[i], 360.0 / len(idx) * n)
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(레버 {c[i][0]:.1f}도)"
    return worst, who, len(idx)


@lru_cache(None)
def clamp_solid():
    """입체로 본 띠와 바퀴: (놓았을 때 띠를 뺀 바퀴와의 가장 좁은 틈, 눌렀을 때 띠를 0.1 mm 두껍게 하면 바퀴와 겹치는 부피)"""
    c, w = light(), wheel_local()
    return float(band_solid(c[0][1]).min_gap(w, 5.0)), hit(band_solid(c[-1][1], -0.1), w)


@lru_cache(None)
def keep_report():
    """앞으로 당길 때 부품마다 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, out, c = statics(), {}, light()
    gs = [st[f"띠 덮는 꼬치 {i + 1}"] for i in range(len(GUARD_A))]
    for i in (0, len(c) // 2, len(c) - 1):
        d = movers(c[i])
        for nm, oth in (("바퀴", [st["바퀴 기둥 꼬치"]]), ("레버", [st["레버 기둥 꼬치"]]), ("띠", gs), ("이음 막대", [d["레버"]])):
            z, v = _first(d[nm], oth)
            a, b = out.get(nm, (0.0, 1e9))
            out[nm] = (max(a, z), min(b, v))
    for k in (*SK_POST, *(f"띠 덮는 꼬치 {i + 1}" for i in range(len(GUARD_A)))):
        out[k + "를 앞으로"] = _first(st[k], [st["받침판"]])
    return out


TILT = {"바퀴": min(2 * CLR / (WZH - BZ0), 0.4 / (18.0 + R_FR * 0.45)) / DEG, "레버": min(2 * CLR / (VZH - VZ0), 0.6 / (PA_R + R_FR * 0.45)) / DEG}


@lru_cache(None)
def tilt_gaps():
    """바퀴와 레버를 틈만큼 여덟 방향으로 기울였을 때 이웃과의 가장 가까운 거리와 짝. 늘 닿아 있는 짝(제 기둥과 꼬치, 바퀴 뒤의 받침 턱, 레버와 이음 막대, 놓았을 때 멈춤 기둥, 눌렀을 때 띠와 바퀴)은 뺌"""
    st, best, c = dict(statics()), (9e9, ""), light()
    bare = st["받침판"] - on_o(_cyl(STOP_D + 0.01, Z_BASE + 0.01, 90.0, *stop_xy()))
    for i in (0, len(c) // 3, len(c) - 1):
        for wa in (0.0, 90.0, 180.0, 270.0) if i == 0 else (0.0,):
            d = movers(c[i], wa)
            for nm, ctr, z, oth in (("바퀴", (0.0, 0.0), (BZ0 + WZH) / 2, ("받침판", "뒤판", "바닥판", "레버", "이음 막대", "레버 기둥 꼬치", *(("띠",) if i == 0 else ()), *(f"띠 덮는 꼬치 {j + 1}" for j in range(4)))),
                                    ("레버", B_PT, (VZ0 + VZH) / 2, ("받침판", "뒤판", "바닥판", "바퀴", "띠", "바퀴 기둥 꼬치", *(f"띠 덮는 꼬치 {j + 1}" for j in range(4))))):
                p = (ctr[0] + O[0], ctr[1] + O[1])
                for az in range(0, 360, 45):
                    t = tilt_solid(d[nm], TILT[nm], az, (*p, z)) - _cyl(18.3 if nm == "바퀴" else PA_R + CLR + 2.0, 0.0, 90.0, *p)
                    for o in oth:
                        v = float(t.min_gap(bare if o == "받침판" and i == 0 and nm == "레버" else d.get(o) or st[o], 6.0))
                        if v < best[0]:
                            best = (v, f"{nm}~{o}")
    return best


@lru_cache(None)
def room():
    """같은 높이에서 서로 스치는 짝의 옆 틈(길 전체의 최소): 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    out, tw = {}, tower_plan()
    put_ = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), float(v)))   # noqa: E731
    stop, hub = circ(STOP_D, stop_xy()), None
    for p in light()[::3]:
        X, v = p[1], np.array(B_PT) + p[3]
        a, c = link_at(X)
        lv, ln, bd = put(arm_plan(), p[0], v), put(link_plan(), a, c), unary_union([band_plan(X), bell_plan(X)])
        hub = circ(HUB_V, v)
        put_("바퀴와 레버", lv.distance(circ(RW)))
        put_("바퀴와 이음 막대", ln.distance(circ(RW)))
        put_("이음 막대의 갈고리와 레버", ln.difference(circ(20.0, X[-1])).distance(lv))
        put_("이음 막대의 허리와 레버의 입", ln.difference(circ(KP + 1.5, X[-1])).distance(lv))
        put_("띠의 목과 이음 막대의 입", band_plan(X).difference(circ(KA + 1.5, X[-2])).distance(ln))
        put_("띠의 갓과 이음 막대", bell_plan(X).distance(ln))
        put_("띠의 갓과 레버", bell_plan(X).distance(lv))
        put_("이음 막대와 멈춤 기둥", ln.distance(stop))
        put_("띠와 레버 통", bd.difference(circ(EYE_CUT, X[0])).distance(hub))
        put_("띠의 갓과 첫 꼬치 기둥", bell_plan(X).distance(tw[0]))
        put_("레버와 꼬치 기둥", min(lv.distance(t) for t in tw))
    return out


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 안 가린 몫의 최소: (띠, 이음 막대, 띠와 바퀴가 맞닿는 줄)"""
    out = [1.0, 1.0, 1.0]
    st = statics()
    fix = unary_union([K.D.man_plan(st[k]) for k in (*SK_POST, *(f"띠 덮는 꼬치 {i + 1}" for i in range(len(GUARD_A))))] + [on_o(t) for t in tower_plan()])
    for p in (light()[0], light()[-1]):
        X = p[1]
        a, c = link_at(X)
        for wa in range(0, 360, 45):
            top = unary_union([fix, on_o(put(arm_plan(), p[0], np.array(B_PT) + p[3])), on_o(circ(9.0, pol(RK, wa)))])
            for i, g in enumerate((band_plan(X), link_plan(), circ(RW + 1.5).difference(circ(RW - 1.5)))):
                g = on_o(put(g, a, c) if i == 1 else g)
                out[i] = min(out[i], 1 - top.intersection(g).area / g.area)
    return tuple(out)


@lru_cache(None)
def finger_gap():
    """두 손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리, 그리고 손잡이와 한 몸인 판의 앞면까지의 거리(함께 움직임). 손가락보다 20 mm 넘게 뒤에 있는 살은 답에 못 들어가서 미리 잘라 냄"""
    out = {}
    for nm, top, zp in (("레버", HTOP_V, VZR), ("바퀴", HTOP_W, WZH)):
        best, who, own = 99.0, "", top - FING_L - zp
        cut = lambda m: m.trim_by_plane((0.0, 0.0, 1.0), top - FING_L - 20.0)      # noqa: E731
        st = {k: q for k, q in ((k, cut(m)) for k, m in statics().items()) if not q.is_empty()}
        for p, was in ((light()[0], range(0, 360, 15)), (light()[-1], range(0, 360, 45))):
            mv = {a: cut(b) for a, b in movers(p, 0.0).items() if a not in (nm, "바퀴")}
            for wa in was:
                q = pol(RK, wa, O) if nm == "바퀴" else pol(RH, p[0], (B_PT[0] + p[3][0] + O[0], B_PT[1] + p[3][1] + O[1]))
                fz = unary_union([circ(FING_D / 2, pol(KN + FING_D / 2, a, q), 16) for a in range(0, 360, 15)])
                fz = K.prism(big(fz).difference(circ(KN + 0.05, q)), top - FING_L, top)
                for k, m in {**(st if nm == "바퀴" or wa == 0 else {}), **(mv if nm == "바퀴" or wa == 0 else {}), **({} if nm == "바퀴" else {"바퀴": cut(on_o(_place(wheel_local(), wa, (0.0, 0.0))))})}.items():      # 레버를 쥔 손가락은 바퀴가 돌아도 그대로라 안 움직이는 것과는 한 번만
                    g = 99.0 if m.is_empty() else float(fz.min_gap(m, 20.0))
                    if g < best and g < 19.9:
                        best, who = g, k
        out[nm] = (best, who, own)
    return out


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(light()[0]), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur, fw = [st["뒤판"], st["바닥판"]], (0.0, 0.0, 1.0)
    out.append(("이음 막대를 띠에 뒤에서", slide(mv["이음 막대"], [mv["띠"]], (0.0, 0.0, -1.0), 25.0, 1.0)))
    todo = [("받침판", st["받침판"], fw, 30.0)] + [(f"받침판 꼬치 {h}", st[f"받침판 꼬치 {h}"], fw, 20.0) for h in H_B]
    todo += [("바퀴", mv["바퀴"], fw, 45.0), ("바퀴 기둥 꼬치", st["바퀴 기둥 꼬치"], (*pol(1.0, XA_W), 0.0), 60.0), ("띠와 이음 막대", mv["띠"] + mv["이음 막대"], fw, 45.0), ("레버", mv["레버"], fw, 45.0),
             ("레버 기둥 꼬치", st["레버 기둥 꼬치"], (*pol(1.0, XA_V), 0.0), 60.0)]
    todo += [(f"띠 덮는 꼬치 {i + 1}", st[f"띠 덮는 꼬치 {i + 1}"], (*pol(1.0, a), 0.0), 60.0) for i, (a, *_) in enumerate(GUARD_A)]
    for nm, m, d, L_ in todo:
        out.append((nm, slide(m, cur, d, L_, 1.0)))
        cur.append(m)
    return out


@lru_cache(None)
def extent():
    """움직이는 부품과 받침판이 차지하는 자리(가로 둘, 세로 둘)"""
    b = [m.bounding_box() for p in (light()[0], light()[-1]) for m in (statics()["받침판"], *movers(p).values(), *(statics()[k] for k in statics() if "꼬치" in k))]
    return min(q[0] for q in b), max(q[3] for q in b), min(q[1] for q in b), max(q[4] for q in b)


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 두 손잡이 끝, 바퀴 테, 띠와 꼬치 기둥에 걸릴 때 받침판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array(Q_B)
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    pts = {"레버 손잡이 끝": [(*pol(RH, b, B_PT), HTOP_V) for b in (light()[0][0], light()[-1][0])], "레버 끝": [(*pol(RH + 8.6, b, B_PT), VZ1) for b in (light()[0][0], light()[-1][0])], "바퀴 손잡이 끝": [(*pol(RK, 15.0 * k), HTOP_W) for k in range(24)],
           "바퀴 테": [(*pol(RW, 15.0 * k), BZ1) for k in range(24)], "띠와 이음 막대": [(x, y, BZ1) for x, y in light()[0][1]], "꼬치 기둥": [(x, y, ZG + TOW_UP) for t in tower_plan() for x, y in t.exterior.coords]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([(p[0], p[1], p[2])]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


# ═════════════════ 출력 부품 ═════════════════
def band_free():
    """아무 힘도 안 받은 띠: 뽑는 꼴"""
    p = printed_line()
    return band_solid(np.vstack([p, p[-1:]]))


base_make = lru_cache(None)(lambda: _flat(base_local()))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
band_make = lru_cache(None)(lambda: _flat(band_free()))
link_make = lru_cache(None)(lambda: _flat(link_local().rotate((180.0, 0.0, 0.0))))
lever_make = lru_cache(None)(lambda: _flat(lever_local()))

PARTS = [
    dict(file="242-base.stl", label="받침판(두 기둥과 울, 꼬치 기둥이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="242-wheel.stl", label="브레이크 바퀴(손잡이가 한 몸)", count=1, make=wheel_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="242-band.stl", label="띠(스스로 벌어지는 용수철이기도 해요)", count=1, make=band_make, pose="평평한 뒷면을 바닥에 놓고 뽑아요. 위 끝의 둥근 머리는 앞쪽이 넓어서 위로 와요(서포트 없이)"),
    dict(file="242-link.stl", label="이음 막대", count=1, make=link_make, pose="넓고 평평한 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="242-lever.stl", label="레버(손잡이가 한 몸)", count=1, make=lever_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_G, count=len(GUARD_A), use="띠 꼬치(꼬치 기둥에서 띠 앞을 가로질러 띠가 앞으로 못 나오게 막아요)", at=["꼬치 기둥"] * len(GUARD_A)),
    dict(len=SK_X, count=4, use="기둥 꼬치(기둥 끝을 둘씩 나란히 가로질러 바퀴와 레버가 못 나오게 막아요)", at=["바퀴 기둥", "바퀴 기둥", "레버 기둥", "레버 기둥"]),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


@lru_cache(None)
def thin(g, step=0.4):
    """단면에서 가장 얇은 살: 둘레의 점마다 안쪽으로 곧게 들어가 맞은편 둘레(마주 보는 면만. 5도 넘게 벌어지는 뾰족한 모서리는 뺌)까지의 거리. 구멍이 없는 부품도 잼"""
    best = 99.0
    for p in getattr(g, "geoms", [g]):
        P, D_, A, B_ = [], [], [], []
        for i, ln in enumerate((p.exterior, *p.interiors)):
            c = np.array(ln.coords)
            c = c if ln.is_ccw == (i == 0) else c[::-1]             # 살이 늘 왼쪽
            d = np.diff(c, axis=0)
            L = np.hypot(*d.T)
            c, d, L = c[:-1][L > 1e-4], d[L > 1e-4], L[L > 1e-4]
            A.append(c)
            B_.append(c + d)
            for a, q, n in zip(c, d, np.maximum(1, np.ceil(L / step)).astype(int)):
                t = (np.arange(n) + 0.5) / n
                P.append(a + t[:, None] * q)
                D_.append(np.tile(np.array([-q[1], q[0]]) / np.hypot(*q), (n, 1)))
        P, D_, A, B_ = map(np.concatenate, (P, D_, A, B_))
        q = B_ - A
        e = np.stack([-q[:, 1], q[:, 0]], 1) / np.hypot(*q.T)[:, None]          # 변마다 안쪽 방향
        for i in range(0, len(P), 400):
            a, d = P[i:i + 400, None], D_[i:i + 400, None]
            w = A[None] - a
            den = d[..., 0] * q[None, :, 1] - d[..., 1] * q[None, :, 0]
            den = np.where(np.abs(den) < 1e-12, 1e-12, den)
            t, u = (w[..., 0] * q[None, :, 1] - w[..., 1] * q[None, :, 0]) / den, (w[..., 0] * d[..., 1] - w[..., 1] * d[..., 0]) / den
            t = np.where((t > 1e-3) & (u >= 0) & (u <= 1), t, 99.0)
            j = t.argmin(1)
            k = np.arange(len(t))
            best = min(best, float(np.where((d[:, 0] * e[j]).sum(1) < -0.996, t[k, j], 99.0).min()))
    return best


def walls():
    """부품마다 가장 얇은 살(mm, 높이). '가로 구멍': 받침판 기둥에서 옆으로 뚫은 꼬치 구멍을 가로지르는 높이의 살(벽 4겹이 필요한 곳)"""
    out, side = {}, (99.0, 0.0)
    for p in PARTS:
        m = p["make"]()
        top, w, z, old = m.bounding_box()[5], (99.0, 0.0), 0.25, None
        while z < top:
            sl = K.D.man_slice(m, z)
            now = (round(sl.area, 6), round(sl.length, 6), *np.round(sl.bounds, 6))      # 바로 아래 단면과 똑같으면 다시 안 잼
            if not sl.is_empty and now != old:
                old = now
                t = thin(sl)
                if p["file"] == "242-base.stl" and any(abs(z - q) < K.FIT_D / 2 + 1.5 for q in (ZX_W, ZX_V, ZG)):
                    side, t = min(side, (t, z)), 99.0
                w = min(w, (min(K.min_wall(sl) or 99.0, t), z))
            z += 0.5
        out[p["file"]] = w
    out["가로 구멍"] = side
    return out


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
SWING_D, DROP_MM = 10, 10                               # 놓은 자리에서 멎을 때까지 레버가 도는 각, 손잡이가 내려가는 거리(검사에서 셈과 견줌)

GUIDE = dict(
    principle="브레이크는 도는 바퀴를 느리게 하거나 멈추는 장치예요. 띠 브레이크는 띠로 바퀴를 둘러싸요. 띠의 아래 끝은 레버가 도는 기둥에 걸려 있어서 움직이지 않아요. 위 끝은 이음 막대로 레버에 이어져 있어요. "
              "레버 손잡이를 내리면 이음 막대가 띠의 위 끝을 아래로 당겨요. 띠의 두 끝이 가까워지고 띠가 바퀴를 꽉 죄어요. 그러면 띠와 바퀴가 서로 비벼지며 마찰이 생겨요. 마찰은 두 면이 미끄러지지 않게 붙잡는 힘이에요. 이 힘이 바퀴를 멈춰요. "
              "바퀴를 넓게 감싸고 있어서 손잡이를 가볍게 눌러도 바퀴가 멎어요. 손을 떼면 휘어 있던 띠가 스스로 벌어져요. 띠가 레버를 다시 올리고 바퀴에서 떨어져서 바퀴가 다시 돌아요. 옛날 기중기는 이 브레이크로 매단 짐이 저절로 내려가지 않게 붙잡았어요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 두 기둥이 앞을 보고, 둥근 울이 왼쪽에 와야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"뒤판을 책상에 눕혀요. 바퀴를 손잡이가 앞을 보게 들고 왼쪽 기둥에 끼워요. {SK_X} mm 꼬치 2개를 기둥 끝의 나란한 두 구멍에 하나씩 밀어 넣어요. 양쪽으로 똑같이 나오게 해요. 바퀴가 술술 도는지 봐요.",
        "띠와 이음 막대를 이어요. 띠의 위 끝에는 둥근 머리와 굽은 갓이 있어요. 이음 막대의 넓고 평평한 면이 앞을 보게 들어요. 입처럼 벌어진 고리를 띠의 둥근 머리에 뒤에서 끼워요. 머리의 넓은 쪽이 앞에 와야 해요.",
        "이은 띠를 바퀴 둘레에 끼워요. 띠는 바퀴와 울 사이로 들어가요. 띠의 아래 고리는 오른쪽 기둥에 끼워요. 이음 막대는 오른쪽에 와요. 띠가 조금 벌어져 있으면 두 손으로 살짝 오므려요.",
        f"레버를 손잡이가 앞을 보게 들어요. 큰 구멍을 오른쪽 기둥에, 뒤쪽의 둥근 홈을 이음 막대의 둥근 머리에 맞춰 끼워요. 레버는 둥근 멈춤 기둥 아래에 와야 해요. 이음 막대를 손으로 살짝 당기면 잘 맞아요. {SK_X} mm 꼬치 2개를 기둥 끝의 두 구멍에 밀어 넣어요.",
        f"{SK_G} mm 꼬치 {len(GUARD_A)}개를 네 꼬치 기둥의 구멍에 바깥쪽에서 하나씩 밀어 넣어요. 끝이 띠 앞을 지나 바퀴 가까이까지 가요. 바깥쪽 끝은 기둥 밖으로 조금 나와요. 뒤판을 다시 세워요.",
        f"한 손으로 바퀴 손잡이를 쥐고 바퀴를 돌려요. 술술 돌아야 해요. 다른 손으로 레버 손잡이를 천천히 내려요. {DROP_MM} mm쯤 내려가면 띠가 바퀴를 죄어서 바퀴가 멎어요. 레버를 놓으면 띠가 벌어지고 바퀴가 다시 돌아요. 레버가 끝까지 안 올라오면 손으로 살짝 올려 줘요. 바퀴와 띠 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["레버를 살짝 누를 때와 조금 더 누를 때, 바퀴를 돌리는 데 드는 힘은 어떻게 달라지나요?",
         "레버를 누른 채 바퀴를 시계 방향과 반시계 방향으로 돌려 보세요. 어느 쪽이 더 단단히 붙잡히나요? 띠가 어느 쪽으로 끌려가는지 보며 까닭을 생각해 보세요."],
    simplify=[],
    note="다섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "띠와 레버에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "바퀴 둘레와 띠 안쪽에는 기름이나 풀을 바르지 않아요. 미끄러우면 브레이크가 잘 안 잡혀요. "
         "띠가 오래 휘어 있었거나 바퀴 면이 거칠면, 손을 떼도 레버가 끝까지 안 올라와서 바퀴가 뻑뻑할 수 있어요. 그때는 레버를 손으로 살짝 올려 줘요. 다 쓰면 레버를 놓아 둬요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


def _simplify():
    return [
        f"바퀴 반지름 {RW:g} mm, 띠의 아래 끝과 레버가 한 기둥에 걸린 것, 위 끝이 이음 막대로 레버에 이어진 것, 레버를 놓았을 때의 각 {EPS[1]:g}도는 3D 설계 그대로예요.",
        f"레버는 3D 설계에서 25도 내려가요. 여기서는 {SWING_D}도쯤 내려가면 벌써 띠가 바퀴를 꽉 죄어요. 놓았을 때 바퀴와 띠 사이 틈은 1 mm 남짓이에요. 3D 설계에서는 {GAP0:.1f} mm예요.",
        f"띠는 쇠 대신 플라스틱이라 더 두꺼워요. 두께는 {BT0:g} mm에서 {BT:g} mm로, 폭은 {BH0:g} mm에서 {BH:g} mm로 키웠어요. 띠가 바퀴를 감싸는 각은 {WRAP0:.0f}도에서 {DOWN['wrap']:.0f}도로 줄었어요.",
        f"레버가 도는 축은 바퀴에서 더 멀어요. 바퀴 축에서 {DB0:g} mm이던 것을 {DB:g} mm로 옮기고, 방향은 {abs(AB - AB0):.0f}도쯤 더 아래로 내렸어요. 굵은 플라스틱 기둥이 들어갈 자리를 만들고, 바퀴와 레버 사이에 손가락이 끼지 않게 하려는 것이에요.",
        f"레버에서 이음 막대를 거는 자리는 축에서 {LP0:g} mm이던 것을 {LP:g} mm로, 이음 막대의 길이는 {LAP0:.0f} mm이던 것을 {LAP:g} mm로 늘렸어요. 손을 떼면 띠의 힘만으로 레버가 잘 되돌아가게 하려는 것이에요. 손잡이는 축에서 {RH:g} mm로 같아요.",
        "3D 설계에는 레버를 올려 주는 용수철이 따로 있어요. 여기서는 띠가 용수철 일도 해요. 띠를 조금 벌어진 꼴로 뽑아서, 손을 떼면 스스로 벌어지며 레버를 올려요.",
        "쇠 핀 대신 둥근 머리와 고리로 부품을 이었어요. 띠의 위 끝에 두른 굽은 갓은 고리 사이에 손가락이 끼지 않게 막아요.",
        "3D 설계의 바퀴는 가운데가 얇은 판이에요. 여기서는 통째로 두껍게 뽑고, 손으로 돌려 볼 수 있게 손잡이를 달았어요. 앞면의 얕은 홈은 손잡이 쪽 무게를 덜어 줘요. 기중기의 짐이 바퀴를 돌리는 일은 손이 대신해요.",
        "띠 바깥의 둥근 울과 네 꼬치 기둥은 책에 없어요. 띠가 처지거나 앞으로 빠지지 않게 받쳐요. 레버를 멈추는 기둥은 3D 설계에도 있어요.",
    ]


GUIDE["simplify"] = _simplify()


# ═════════════════ 검사 ═════════════════
LEV_KS, HAN_KS, ROT_KS, ROT_K2 = (0,), (1, 2, 3, 4), (5, 6), (7, 8)
JOBS = tuple(f"pinch_part({ks}, {e})" for ks in (ROT_KS, ROT_K2, HAN_KS, LEV_KS) for e in (0.0, 0.3, -0.3)) + tuple(f"brake_table({i}, 4)" for i in range(4)) + ("stress_rows()", "tilt_gaps()", "finger_gap()", "_over(0)", "_over(1)", "walls()", "(room(), clamp_solid(), keep_report(), assembly_path())")
GRIP_NEED = 1.0 * RW                                   # 바퀴 테에 걸린 1 뉴턴 짐의 돌림힘


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n206 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:      # 한 번에 둘씩(컴퓨터를 다른 일에도 쓸 수 있게. 환경 변수로만 늘림)
        procs = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env), JOBS))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: pickle.loads(q.stdout) for j, q in zip(JOBS, procs)}


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t.replace("-", "빼기 ")))      # noqa: E731
    c, d0 = light(), lambda p: float(np.hypot(*(np.array(p[1][-2]) - np.array(p[1][0]))))      # noqa: E731
    x0, x1, y0, y1 = extent()
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        f"받침판 꼬치 {'·'.join(H_B)}. 바퀴 축은 가로 {O[0]:g}, 세로 {O[1]:g} mm(받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨). 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    room_, clamp, keep, path = J[JOBS[-1]]
    swing = c[0][0] - c[-1][0]
    drop = swing * DEG * RH
    add("원본과 같은 움직임: 놓은 자리의 레버 각이 같고, 손잡이를 내리면 띠의 두 끝이 가까워지며 띠가 바퀴에 닿음(실제 입체로 확인)", abs(c[0][0] - EPS0[1]) < 1e-9 and d0(c[-1]) < d0(c[0]) - 1.0 and clamp[0] > 0.3 and clamp[1] > 1.0 and abs(RW - R0) < 1e-9,
        f"레버 {c[0][0]:.1f}도에서 {c[-1][0]:.1f}도로(원본 {EPS0[1]:g}도에서 {EPS0[0]:g}도로). 띠의 두 끝 사이 {d0(c[0]):.1f} mm 에서 {d0(c[-1]):.1f} mm 로. 놓았을 때 바퀴와 띠 입체의 가장 좁은 틈 {clamp[0]:.2f} mm, 눌렀을 때는 띠를 0.1 mm 만 두껍게 해도 {clamp[1]:.0f} 세제곱 mm 겹침(붙어 있다는 뜻). 틈만큼 뒤처진 실제 자리에서 띠가 휘는 것까지 풀어 얻은 자세")
    add("학생 글에 적은 거리와 각이 셈과 같음", abs(drop - DROP_MM) < 1.0 and abs(swing - SWING_D) < 1.0, f"레버가 {swing:.1f}도, 손잡이가 {drop:.1f} mm 내려가면 멎음(손 힘 10 뉴턴)")
    bt = {k: v for i in range(4) for k, v in J[f"brake_table({i}, 4)"].items()}
    by = lambda m: [(k, v) for k, v in bt.items() if k[2] == m]                # noqa: E731
    low = {m: min((min(v[0], v[1]), k, v) for k, v in by(m)) for m in MU}
    add("레버를 누르면 바퀴가 멎음: 레버를 6.67 뉴턴으로 눌러 바퀴 테의 1 뉴턴 짐을 두 방향 모두 붙잡음(마찰 0.2~0.77, 띠가 무르거나 단단하거나 0.3 mm 크거나 작아도)", len(bt) == 36 and all(q[0] >= GRIP_NEED for q in low.values()),
        "가장 약할 때 붙잡는 돌림힘(필요한 것은 {:.0f} 뉴턴밀리미터): ".format(GRIP_NEED) + ", ".join(f"마찰 {m} 에서 {q[0]:.0f}({q[0] / GRIP_NEED:.1f}배, {q[1][0]}·{q[1][1]})" for m, q in low.items()) + f". 띠가 무른 것 셋, 크기 셋, 마찰 넷, 방향 둘을 모두 섞은 {2 * len(bt)}가지. 레버와 마디, 아래 고리의 마찰은 손 힘에서 뺌. 멎은 자리의 레버 각 {min(min(v[2:4]) for v in bt.values()):.1f}~{max(max(v[2:4]) for v in bt.values()):.1f}도")
    need = {0.77: 1.1}
    bk = {m: min((v[4], v[5], k) for k, v in by(m)) for m in MU}
    gap = min(v[6] for v in bt.values())
    ww = masses(True)["바퀴"][0] * G_ACC
    free = GRIP_NEED / (0.77 * R_W * (ww + 1.0))
    add("놓으면 바퀴가 다시 돎: 10 뉴턴으로 눌렀다 놓은 레버를 띠의 힘이 끝까지 되돌림(무게를 뺀 힘이 마찰의 1.5배, 마찰 0.77 에서는 1.1배 이상), 띠가 바퀴에서 떨어짐", all(q[0] >= need.get(m, 1.5) for m, q in bk.items()) and gap > 0.1 and free >= 1.1,
        ", ".join(f"마찰 {m} 에서 {q[0]:.2f}배({q[2][0]}·{q[2][1]}, 레버 {q[1]:.0f}도)" for m, q in bk.items()) + f". 놓은 자리의 틈은 가장 나쁠 때 {gap:.2f} mm. 바퀴가 어느 쪽으로 돌며 띠를 끌어도, 띠가 바퀴에 스치는 마찰과 네 마디의 마찰을 모두 셈. 마찰이 0.77 이어도 1 뉴턴 짐이 풀린 바퀴를 돌리는 힘은 축 마찰의 {free:.1f}배. 마디가 도는 몫은 걸음마다 그때의 자세에서 셈")
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(room_.values()) > 0.6, "길 전체에서 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in room_.items()) + " mm")
    a, b = J["_over(0)"], J["_over(1)"]
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(누르고 놓는 길)", vo <= TOL_V, f"{a[2] + b[2]}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 서로 닿아 있는 짝은 {TOUCH:g} mm 떼어 놓고 봄")
    tg, who = J["tilt_gaps()"]
    add("바퀴와 레버가 틈만큼 기울어도 이웃에 안 닿음", tg > 0.2, f"여덟 방향으로 바퀴 {TILT['바퀴']:.2f}도, 레버 {TILT['레버']:.2f}도 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm. 늘 닿아 있는 짝(제 기둥, 레버와 이음 막대, 놓았을 때의 멈춤 기둥, 눌렀을 때의 띠와 바퀴)은 뺌")
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in keep.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{q:.1f} 세제곱 mm" for k, (p, q) in keep.items()))
    lk = locks()
    add(f"레버와 바퀴가 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 크거나 작을 때까지의 최솟값")
    sr = J["stress_rows()"]
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        "두 손잡이와 바퀴 테, 띠, 이음 막대를 50 뉴턴으로 옆으로·앞으로, 멈춤 기둥에 닿은 채 위로, 그리고 레버를 50 뉴턴으로 끝까지 누를 때. 늘 휘어 있는 띠는 층 사이 한계로 봄. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fg = J["finger_gap()"]
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", min(RH, RK) >= 18 and max(HTOP_V, HTOP_W) <= 60.0 and all(v[0] >= FING_NEED for v in fg.values()) and HTOP_V - VZR >= FING_L and HTOP_W - WZH >= FING_L,
        f"레버 손잡이는 축에서 {RH:g}, 앞 끝 {HTOP_V:g}, 바퀴 손잡이는 축에서 {RK:g}, 앞 끝 {HTOP_W:g}, 굵기 {2 * KN:g} mm. " + "; ".join(f"{k} 손잡이에서 가장 가까운 것 {v[1]} {v[0]:.1f} mm(한 몸으로 도는 제 판까지 {v[2]:.1f})" for k, v in fg.items()))
    pj = [[r for ks in (LEV_KS, HAN_KS, ROT_KS, ROT_K2) for r in J[f"pinch_part({ks}, {e})"]] for e in (0.0, 0.3, -0.3)]
    top = lambda q, i: max(((v, k, nm) for nm, o in q for k, v in o[i].items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(len(q) == 9 for q in pj) and all(v[0] < PINCH_LIM for q in pj for _, o in q for w in o for v in w.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(q, 0)) for n, q in zip(nms, pj)) + ". 가는 손가락: " + "; ".join(n + say(top(q, 1)) for n, q in zip(nms, pj)) + f". 레버를 누르고 놓을 때(바퀴 손잡이가 네 자리에 있을 때), 바퀴를 손으로 돌릴 때를 봄. 띠는 {NP}조각으로 나눠 휘는 대로 움직이고, 되돌리는 띠의 힘도 손 힘에 더함. 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음")
    sn = seen()
    add("요점이 앞에서 보임: 띠, 이음 막대, 띠와 바퀴가 맞닿는 줄 50퍼센트 이상", min(sn) >= 0.5, "가장 가려질 때 " + ", ".join(f"{k} {100 * v:.0f}퍼센트" for k, v in zip(("띠", "이음 막대", "맞닿는 줄"), sn)))
    w = max(v for _, v in path)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(path)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    wl = J["walls()"]
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(v[0] for k, v in wl.items() if k != "가로 구멍") >= K.MIN_WALL and wl["가로 구멍"][0] >= WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']][0]:.2f}" for p in PARTS) + f". 구멍이 없는 부품도 마주 보는 두 면 사이를 잼. 기둥에서 가로 꼬치 구멍 옆의 살은 {wl['가로 구멍'][0]:.2f}(벽 4겹 {WALL:g} 이상)")
    ends = {"기둥 꼬치": SK_X / 2 - math.sqrt((PB_R + CLR) ** 2 - XW ** 2), "띠 꼬치(기둥 바깥쪽)": TOW_OUT}
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒤로 2 mm, 가로 꼬치가 구멍 밖으로 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and min(ends.values()) >= 2.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. " + ", ".join(f"{k} {v:.1f}" for k, v in ends.items()) + " mm. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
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
    cut = sorted((int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = {int(x) for t_ in T[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)}
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "바퀴": ("#93c5fd", "#1e40af"), "띠": ("#fca5a5", "#b91c1c"), "이음 막대": ("#86efac", "#15803d"), "레버": ("#fbbf24", "#92400e")}
GS = tuple(f"띠 덮는 꼬치 {i + 1}" for i in range(len(GUARD_A)))
ORDER = ("받침판", *(f"받침판 꼬치 {h}" for h in H_B), "바퀴", "띠", "이음 막대", "레버", *SK_POST, *GS)


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def base_lines():
    """앞에서 본 받침판의 울과 꼬치 기둥, 멈춤 기둥"""
    return [on_o(g) for g in (fence_plan(), *tower_plan(), circ(STOP_D, stop_xy()))]


def details(p, wa):
    """앞면에서 보이는 통·기둥·손잡이의 윤곽: 부품 이름 → 윤곽들"""
    v = np.array(B_PT) + p[3]
    a, c = link_at(p[1])
    return {"바퀴": [on_o(rot(pocket_plan(), wa)), on_o(circ(HUB_W)), on_o(circ(KN, pol(RK, wa)))], "이음 막대": [on_o(put(circ(KP), a, c))], "레버": [on_o(put(ridge_plan(), p[0], v)), on_o(circ(HUB_V, v)), on_o(circ(KN, pol(RH, p[0], v)))]}


def _paint(f, d, p, wa, front, op=0.95):
    q = details(p, wa)
    for k in ORDER:
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, op)
        if front:
            for g in q.get(k, ()):
                f.path(g, *COL[k], 0.9, op)
            if k == "받침판":
                for g in base_lines():
                    f.path(g, "#fdba74", "#b45309", 0.9, op)
            if k in ("바퀴", "레버"):
                f.path(on_o(circ(PB_R, (0.0, 0.0) if k == "바퀴" else B_PT)), *COL["받침판"], 0.9, op)


def small(p, wa):
    """작은 그림 하나에 그릴 윤곽(바퀴 축이 원점)"""
    X, v = p[1], np.array(B_PT) + p[3]
    a, c = link_at(X)
    return {"울": unary_union([fence_plan(), *tower_plan(), circ(STOP_D, stop_xy())]), "바퀴": circ(RW), "손잡이": circ(KN, pol(RK, wa)), "띠": unary_union([band_plan(X), circ(EYE_R, X[0]), neck_plan(X), bell_plan(X), circ(KA, X[-2])]), "이음 막대": put(link_plan(), a, c), "레버": put(arm_plan(), p[0], v), "레버 손잡이": circ(KN, pol(RH, p[0], v)), "축": unary_union([circ(PB_R), circ(PB_R, B_PT)])}


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 레버를 놓아서 바퀴가 도는 모습이에요", "s", "start", px=True)
    f.at(470, 598, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    p, wa = light()[0], WANG
    d, v = all_solids(p, wa), np.array(B_PT) + p[3]
    _paint(f, d, p, wa, True)
    at = lambda q: (q[0] + O[0], q[1] + O[1])                                 # noqa: E731
    f.label(*at(pol(RH, p[0], v)), 118, 128, "레버 손잡이", "start")
    f.label(*at(pol(26.0, p[0] - 12.0, v)), 118, 40, "레버", "start")
    f.label(*at(p[1][-2]), 48, 164, "이음 막대", "start")
    f.label(*at(stop_xy()), 118, 150, "멈춤 기둥", "start")
    f.label(*at(pol(UP["r"], 80.0)), -20, 162, "띠", "start")
    f.label(*at(pol(RK, wa)), -118, 40, "바퀴 손잡이", "end")
    f.label(*at(pol(30.0, 135.0)), -118, 128, "브레이크 바퀴", "end")
    f.label(*at(pol(WALL_R + 2.0, 215.0)), -118, 24, "울", "end")
    f.label(*at(pol(WALL_R + 10.0, 176.0)), -118, 84, "꼬치 기둥", "end")
    f.label(*at((Q_B[-1][0], Q_B[-1][1] - 3.0)), 118, 24, "받침판", "start")
    f.text(960, 66, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(1000, 598, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, p, wa, False, 0.8)
    f.label(HTOP_V - 3, at(pol(RH, p[0], v))[1], 68, 118, "레버 손잡이", "start")
    f.label(HTOP_W - 3, at(pol(RK, wa))[1], 68, 50, "바퀴 손잡이", "start")
    f.label(BZ1 - 1, O[1] + 52, 68, 150, "띠와 바퀴", "start")
    cols = {"울": COL["받침판"], "바퀴": COL["바퀴"], "손잡이": ("#3b82f6", "#1e3a8a"), "띠": COL["띠"], "이음 막대": COL["이음 막대"], "레버": COL["레버"], "레버 손잡이": ("#f59e0b", "#78350f"), "축": COL["받침판"]}
    c = light()
    shut = {**cols, "띠": ("#dc2626", "#7f1d1d")}
    for i, (q, w_, cl, cap) in enumerate(((c[0], 150.0, cols, ["놓았을 때: 띠가 바퀴에서 떨어져 있어요", "바퀴가 술술 돌아요"]), (c[-1], 215.0, shut, ["손잡이를 내렸을 때: 띠의 두 끝이 가까워지고", "띠가 바퀴를 죄어서 바퀴가 멎어요"]))):
        f.at(380 + 520 * i, 738, 1.4)
        for k, g in small(q, w_).items():
            f.path(g, *cl[k], 0.8, 0.95)
        for j, line in enumerate(cap):
            f.text(380 + 520 * i + 30, 852 + 16 * j, line, "s", "middle", px=True)
    K.notes(f, 888, ["● 뒤에서 앞으로: 받침판, 바퀴와 띠와 이음 막대(같은 높이), 레버. 띠의 아래 고리는 레버 뒤에 숨어 있어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 820)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.2

    def show(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 270, 270, "받침판", [f"기둥 지름 {2 * PB_R:g}, 두 기둥 사이 {DB:g}"])
    show(band_make(), 730, 270, "띠", [f"두께 {BT:g}, 폭 {BH:g}. 조금 벌어진 꼴로 뽑아요"])
    show(wheel_make(), 1120, 230, "브레이크 바퀴", [f"반지름 {RW:g}, 축에서 손잡이까지 {RK:g}"])
    show(lever_make(), 300, 620, "레버", [f"기둥 구멍에서 손잡이까지 {RH:g}", f"이음 막대를 거는 홈까지 {LP:g}"])
    show(link_make(), 730, 620, "이음 막대", [f"머리에서 고리 가운데까지 {LAP:g}", "넓은 앞면이 바닥에 가게 뽑아요"])
    K.notes(g, 770, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    p, T = light()[0], GUIDE["steps"]
    d = {k: front_proj(m) for k, m in all_solids(p, WANG).items()}
    q, hs = details(p, WANG), list(H_B)
    posts = [on_o(circ(PB_R)), on_o(circ(PB_R, B_PT))]
    base = [d["받침판"], *base_lines()]
    wheel = [d["바퀴"], *q["바퀴"], posts[0], d["바퀴 기둥 꼬치"]]
    strap = [d["띠"], d["이음 막대"]]
    lever = [d["레버"], *q["레버"], posts[1], d["레버 기둥 꼬치"]]
    h = on_o(Point(pol(RH, p[0], B_PT))).coords[0]
    way = lambda a, r0, r1, c=(0.0, 0.0): (*pol(r0, a, (c[0] + O[0], c[1] + O[1])), *pol(r1, a, (c[0] + O[0], c[1] + O[1])))      # noqa: E731
    outs = [(*(np.array(pol(WALL_R + 48.0, a, O)) - np.array(pol(s, a + 90.0))), *(np.array(pol(WALL_R + 28.0, a, O)) - np.array(pol(s, a + 90.0)))) for a, s, _ in GUARD_A]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base + posts, sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", SK_BACK + SK_AN, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=wheel, old=base + posts[1:], sk_old=hs, arrows=[way(XA_W, 44.0, 20.0)]),
        dict(cap=T[3], new=strap),
        dict(cap=T[4], new=strap, old=base + wheel + posts[1:], sk_old=hs),
        dict(cap=T[5], new=lever, old=base + wheel + strap, sk_old=hs, arrows=[way(XA_V + 180.0, 40.0, 18.0, B_PT)]),
        dict(cap=T[6], new=[d[k] for k in GS], old=base + wheel + strap + lever, sk_old=hs, arrows=outs),
        dict(cap=T[7], old=base + wheel + strap + lever + [d[k] for k in GS], sk_old=hs, spin=[(O[0], O[1], 27, 60, 150)], arrows=[(h[0] + 14, h[1] + 34, h[0] + 14, h[1] + 8)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(light()[0], WANG), statics()
    pr = lambda f_, m: dict(kind="print", file=f"242-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    two = lambda k, at: [sk(SK_X, at, on_o(post_sk(k, s))) for s in (1, -1)]  # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침판 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("wheel", mv["바퀴"]), *two("바퀴 기둥 꼬치", "바퀴 기둥")]),
        dict(text=T[3] + " " + T[4], add=[pr("band", mv["띠"]), pr("link", mv["이음 막대"])]),
        dict(text=T[5], add=[pr("lever", mv["레버"]), *two("레버 기둥 꼬치", "레버 기둥")]),
        dict(text=T[6], add=[sk(SK_G, "꼬치 기둥", st[k]) for k in GS]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
