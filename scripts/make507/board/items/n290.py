# 290 또 다른 추 탈진기 — 출력만으로 만들기
# 진자에 달린 둥근 고리 안에서 이 7개 바퀴가 돈다. 진자를 좌우로 흔들면 고리 안쪽의 두 팔레트(A 오른쪽, B 왼쪽)가 번갈아 이를 놓고 잡아, 한 번 오갈 때 바퀴가 시계 방향으로 이 하나씩 간다.
# 원본(src/mm507/models/m290.ts, kit/k290.ts, docs/mm507-sheets/290.md)과 다르게 한 것(까닭은 GUIDE.simplify): 진자가 제힘으로 가지 않고 손으로 흔듦, 태엽통 대신 추와 실, 이끝과 팔레트 모서리의 둥글림,
#   진자 막대를 굵게, 고리의 바깥쪽을 2 mm 두껍게, 손잡이는 덮개 앞의 짧은 막대, 벽과 살창 덮개. 고리 안쪽·바퀴·팔레트·진자 축의 자리와 크기는 1 단위 = 56 mm 로 원본 그대로.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각과 진자 각은 반시계가 +.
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
from shapely.ops import nearest_points, unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402

NO = 290
NAME = "또 다른 추 탈진기"
MODEL = "m290"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k290.ts K290) ═════════════════
U = 56.0                                              # 원본 1 단위의 mm
NT, PIT = 7, 360.0 / 7                                # 이 수, 이 하나의 각
OR_RT, OR_RR, OR_LEAD, OR_BACK, OR_BULGE = 0.585, 0.335, 6.0, 34.0, 0.2      # 이끝·이뿌리 반지름, 갈고리의 앞선 각, 등면의 각과 볼록함
OR_RIN, OR_ROUT, OR_CD = 0.755, 0.885, 1.74           # 고리 안·바깥 반지름, 진자 축에서 바퀴 축까지
OR_A = [(0.775, -0.045), (0.540, -0.045), (0.540, 0.010), (0.575, 0.045), (0.775, 0.045)]      # 팔레트 A(바퀴 축에서). B 는 이것을 바퀴 축 둘레로 반 바퀴 돌린 것
OR_AMP, OR_REL, OR_DROP = 4.5, 1.482, (21.25, 21.36)  # 흔들리는 각, 이를 놓는 각, 툭 떨어지는 각
OR_BOB = (1.03, 0.11)                                 # 추: 바퀴 축 아래로, 반지름

# ═════════════════ 바퀴와 진자 ═════════════════
R, RR = OR_RT * U, OR_RR * U                          # 이끝, 이뿌리 반지름
RT = 1.05                                             # 이끝의 둥글림 반지름
RIN, ROUT = OR_RIN * U, OR_ROUT * U + 2.0          # 고리 바깥쪽만 2 mm 두껍게
CEN = OR_CD * U                                       # 진자 축에서 바퀴 축까지
W = (0.0, 77.0)
A = (0.0, W[1] + CEN)
AMP = OR_AMP                                          # 멈춤까지 흔들리는 각(한쪽)
RD, RF = 13.0, 15.4                                   # 실이 감기는 홈 바닥, 감개 턱의 반지름
ROD_U = 20.0                                          # 고리 위 막대의 폭

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB = 6.0                                              # 받침판 두께
ZW0, ZW1 = 6.8, 18.8                                  # 바퀴와 고리
ZS1, ZS2, ZD = 21.4, 26.4, 29.8                       # 되감는 실, 추의 실의 앞뒤 자리, 감개의 앞면
ZC0, ZC1 = 30.4, 39.2                                 # 덮개
ZR0, ZR1, ZH1, ZK = 40.0, 50.6, 50.6, 58.8            # 앞 막대: 뒷면, 앞면, 허브 앞면, 손잡이 앞면
ZT = 50.4                                             # 진자 통의 앞 끝
ZP = 53.6                                             # 기둥의 앞 끝
ZQ = 44.5                                             # 진자 꼬치의 앞뒤 자리


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def rot(g, a):
    return affinity.rotate(g, a, origin=(0, 0))


def shift(g, c):
    return affinity.translate(g, *c)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


# ═════════════════ 바퀴 윤곽(바퀴 축이 원점) ═════════════════
@lru_cache(None)
def tooth():
    """이 하나(원본의 갈고리 꼴): 이끝을 반지름 RT 로 둥글리고, 그 둥근 끝의 앞(시계 방향) 가장자리가 90도 자리에 오게 함. 이끝 반지름은 원본 그대로"""
    ext = 2.6                                         # 둥글리면 줄어드는 만큼 미리 길게
    for _ in range(30):
        T, B, F = np.array(pol(R + ext, 90.0)), np.array(pol(RR, 90.0 + OR_BACK)), np.array(pol(RR, 90.0 + OR_LEAD))
        m = (B + T) / np.hypot(*(B + T))
        s = np.linspace(0, 1, 40)[:, None]
        back = (1 - s) * B + s * T + OR_BULGE * U * s * (1 - s) * m
        g = Polygon([*map(tuple, back), tuple(F), pol(RR - 6, 90 + OR_LEAD), pol(RR - 6, 90 + OR_BACK)]).buffer(-RT, 32).buffer(RT, 48)
        top = max(math.hypot(*p) for p in g.exterior.coords)
        if abs(top - R) < 1e-4:
            break
        ext += R - top
    p = np.array(g.exterior.coords)
    a = np.degrees(np.arctan2(p[:, 1], p[:, 0]))[np.hypot(*p.T) > RR + 6]
    return rot(g, 90.0 - float(a.min()))


@lru_cache(None)
def teeth(e=0.0):
    t = tooth().buffer(e, 24) if e else tooth()
    return [rot(t, -PIT * k) for k in range(NT)]


@lru_cache(None)
def wheel_plan():
    g = unary_union([circ(RR, n=240), *teeth()])
    g = unary_union([g, X.fillet(g, 4.0)])
    return big(g.difference(circ(K.TURN_D / 2, n=64))).simplify(0.004)


# ═════════════════ 진자 윤곽(진자 축이 원점, 가운데 있을 때) ═════════════════
@lru_cache(None)
def pallet(which, e=0.0):
    """팔레트 하나(원본 꼴, 모서리만 0.5 로 둥글림)"""
    s = 1.0 if which == "A" else -1.0
    g = Polygon([(s * x * U, s * y * U) for x, y in OR_A]).buffer(-0.5).buffer(0.5, 16)
    return affinity.translate(g.buffer(e, 16) if e else g, 0, -CEN)


POST_R, CL = 15.5, 0.62                               # 기둥 반지름, 진자 구멍과의 틈(한쪽)
TR, TF_ = 25.9, 18.4                                  # 진자 통의 바깥 반지름, 양옆 납작한 면까지


@lru_cache(None)
def frame_plan():
    """고리 틀(허브, 위 막대, 고리, 두 팔레트, 아래 막대와 추가 한 몸). 기둥 구멍은 안 뺌"""
    d = (0.0, -CEN)
    ring = circ(ROUT, d, 360).difference(circ(RIN, d, 360))
    rod = box(-ROD_U / 2, -CEN + (RIN + ROUT) / 2, ROD_U / 2, 0)
    low = box(-4.0, -CEN - OR_BOB[0] * U, 4.0, -CEN - (RIN + ROUT) / 2)
    raw = unary_union([circ(TR), rod, ring, low, circ(OR_BOB[1] * U, (0, -CEN - OR_BOB[0] * U)), pallet("A"), pallet("B")])
    up = X.fillet(unary_union([circ(TR), rod, circ(ROUT, d, 360)]), 12.0).difference(circ(RIN, d, 360))      # 막대와 고리가 만나는 바깥 모서리는 반지름 12 로
    return big(unary_union([raw, raw.buffer(4.0, 24).buffer(-4.0, 24), up])).buffer(0.005).buffer(-0.005).simplify(0.004)      # 오목한 모서리(팔레트 뿌리)를 반지름 4 로 메움


# ═════════════════ 물려 가는 길(닿는 윤곽끼리 실제로 밀어 풂) ═════════════════
class Mesh2:
    """이와 고리 틀의 윤곽이 저마다 둘레로 e 통통하고 진자 축이 바퀴 축에서 d 만큼 어긋났을 때의 물림. 바퀴는 이 7개 전체, 진자는 팔레트와 고리 전체"""

    def __init__(self, e=0.0, d=(0.0, 0.0), ea=None):
        self.w = wheel_plan().buffer(e) if e else wheel_plan()
        g = frame_plan().intersection(circ(ROUT - 1.0, (0, -CEN), 360))
        self.g, self.d = g.buffer(e if ea is None else ea), d
        shapely.prepare(self.w)

    def at(self, psi):
        return shift(rot(self.g, psi), (self.d[0], CEN + self.d[1]))

    def hit(self, phi, at):
        h = rot(at, -phi)
        return self.w.intersects(h) and self.w.intersection(h).area > 1e-7

    def drive(self, psis, phi=None, way=-1):
        """진자 각이 psis 를 차례로 지나는 동안의 바퀴 각들. 바퀴는 way 쪽으로 늘 밀리다가 팔레트에 닿으면 멈추고, 팔레트가 밀면 물러남. 끼거나 풀려 달아나면 (까닭, 그때까지)"""
        out = []
        if phi is None:
            a = self.at(psis[0])
            phi = next((float(u) for u in np.arange(0.0, PIT, 0.2) if not self.hit(u, a)), None)
            if phi is None:
                return "들어갈 틈이 없음", out
        for psi in psis:
            a = self.at(psi)
            if self.hit(phi, a):
                s, step = -way, 0.1
                hi = next((k * step for k in range(1, 100) if not self.hit(phi + s * k * step, a)), None)
                if hi is None:
                    return f"진자 {psi:.1f}도에서 낌", out
                lo = hi - step
                for _ in range(11):
                    m = (lo + hi) / 2
                    lo, hi = (m, hi) if self.hit(phi + s * m, a) else (lo, m)
                phi += s * hi
            else:
                k = 1
                while not self.hit(phi + way * 0.4 * k, a):
                    k += 1
                    if k > 1.05 * PIT / 0.4:
                        return f"진자 {psi:.1f}도에서 풀려 달아남", out
                lo, hi = 0.4 * (k - 1), 0.4 * k
                for _ in range(13):
                    m = (lo + hi) / 2
                    lo, hi = (lo, m) if self.hit(phi + way * m, a) else (m, hi)
                phi += way * lo
            out.append(phi)
        return "", out


def sway(lo, hi, n=2, step=0.2):
    """진자를 lo 에서 hi 까지 n 번 왕복"""
    up = np.linspace(lo, hi, int(round((hi - lo) / step)) + 1)
    return np.concatenate([np.concatenate([up[:-1], up[:0:-1]]) for _ in range(n)] + [[lo]])


def lap(e=0.0, d=(0.0, 0.0), amp=(AMP, AMP), way=-1, step=0.2, ea=None):
    """왕복 두 번 가운데 뒤 한 번: dict(나아간 각, 뒤로 간 각 둘, 툭 떨어지는 (각, 그때의 진자 각) 둘(오른쪽으로 갈 때, 왼쪽으로 갈 때), 진자 각과 바퀴 각). 안 되면 까닭 글"""
    ps = sway(-amp[0], amp[1], 2, step)
    why, f = Mesh2(e, d, ea).drive(ps, way=way)
    if why:
        return why
    n = (len(ps) - 1) // 2
    p, q = ps[n:], np.array(f[n:]) * way
    s, h = np.diff(q), n // 2
    drop = [(float(s[i].max()), float(p[i][s[i].argmax()])) for i in (slice(0, h), slice(h, n))]
    return dict(go=float(q[-1] - q[0]), back=tuple(float(-np.minimum(v, 0).sum()) for v in (s[:h], s[h:])), drop=drop, psi=p, phi=np.array(f[n:]))


# ═════════════════ 받침과 덮개의 치수 ═════════════════
CHF = 4.6                                             # 진자 구멍 뒤쪽의 45도 모따기(기둥 뿌리의 둥글림을 비켜감)
PIN_Y, NECK, SK_PIN = 16.1, 12.8, 45                   # 진자 꼬치가 축에서 비켜난 거리, 기둥 홈의 바닥 반지름, 길이
HR, HX = 31.0, 25.8                                   # 앞 막대 허브의 바깥 반지름, 양옆 납작한 면까지
ROD_W, LB, BR = 18.0, 40.0, 10.0                      # 앞 막대의 폭, 손잡이까지의 길이, 손잡이의 반지름
LEND = LB + BR                                        # 진자 축에서 손잡이 끝까지
XO, YB = 75.0, 8.3                                    # 상자의 바깥쪽 반폭, 아래 끝
YTOP = A[1] + 31.0
XSTOP = CEN * math.sin(AMP * DEG) + ROUT + 0.02       # 고리가 AMP 에서 닿는 벽(멈춤)
WALL_T, ZDIG = 3.0, 3.4                               # 가장 얇은 벽, 고리 뒤에서 파낸 깊이(바닥 2.6 이 남고 뒤판이 받침)
H_B = [*(f"D{j}" for j in (1, 4, 6, 9, 14)), *(f"R{j}" for j in (1, 4, 6, 10, 14)), "E15", "F15", "P15", "Q15"]
SK_B, SK_W = 45, 35                                   # 받침 꼬치, 바퀴 축 꼬치
LUG_X, LUG_R, LUG_Y = 95.0, 6.0, 163.0                # 실이 넘어가는 팔: 실이 내려오는 자리, 둥근 끝, 팔 윗면의 높이
BAR, GAP, SPOKE = 2.4, 6.2, 2.4                       # 덮개의 둥근 살 폭과 틈, 방사 살 폭
FOOT = 1.6                                            # 덮개의 두 발과 고리 앞면 사이의 틈
OUTLINE = Polygon([(-XO, YB), (XO, YB), (XO, 156.0), (42.0, YTOP), (-42.0, YTOP), (-XO, 156.0)])
EYE = X.model_eye((0.0, 1.75, 5.6), (0.0, 1.75, 0.0), (0.0, W[1] + (1.75 - 1.36) * U, (ZW0 + ZW1) / 2), U)      # 원본을 처음 볼 때의 눈

# ═════════════════ 추 ═════════════════
COINS, COIN_G = 6, 5.42                              # 100원 동전 수(글에서 하나 더까지 넣게 함), 하나의 g
CUP_RI, CUP_RO, CUP_F, CUP_H = 12.6, 14.8, 2.4, 27.0  # 추 통의 안 반지름, 바깥 반지름, 바닥, 높이
LOOP = 8.0                                            # 추 통 위로 실이 모이는 높이
CUP_TOP = LUG_Y - 2 * LUG_R - 18.5 - CUP_H            # 다 감았을 때 추 통의 밑면 높이
CUP_LOW = K.BASE_TOP                                  # 추가 바닥에 닿음
THR_D = 0.5                                           # 실의 굵기
R_EFF = RD + THR_D                                    # 실이 두 겹까지 감길 때의 감개 반지름(평균)
KNOT_R, KNOT_ASM = 8.2, -20.0                         # 매듭 자리의 반지름, 처음 자세에서의 각


# ═════════════════ 50 뉴턴: 바퀴를 어느 자리에서든 꼼짝 못 하게 붙들고 손잡이 끝을 밀면 ═════════════════
def contact(phi, psi, way, mu, F):
    """바퀴 각 phi, 진자 각 psi(닿기 직전), 진자가 way 쪽으로 밀림: (닿는 자리(바퀴 축에서), 이가 받는 힘)"""
    g, w = shift(rot(frame_plan(), psi), (0.0, CEN)), rot(wheel_plan(), phi)
    a, b = (np.array(q.coords[0]) for q in nearest_points(g, w))
    n = (b - a) / np.hypot(*(b - a))
    c = (a + b) / 2
    r = c - np.array([0.0, CEN])
    v = way * np.array([-r[1], r[0]]) / np.hypot(*r)
    s = v - (v @ n) * n
    s = s / max(np.hypot(*s), 1e-9)
    N = F * LEND / np.hypot(*r) / max(v @ n + mu * (v @ s), 1e-3)
    return c, N * (n + mu * s)


@lru_cache(None)
def bites():
    """바퀴 각 1도마다, 진자가 갈 수 있는 모든 자리에서 양쪽으로 밀어 처음 닿는 데: [(바퀴 각, 진자 각, 쪽, 자리, 힘)]. 마찰은 힘이 가장 큰 0.2"""
    out, ps = [], np.linspace(-AMP, AMP, 37)
    M = Mesh2()
    for phi in np.arange(-40.0, -40.0 + PIT, 1.0):
        free = [not M.hit(phi, M.at(p)) for p in ps]
        for i in range(len(ps) - 1):
            if free[i] == free[i + 1]:
                continue
            lo, hi, way = (ps[i], ps[i + 1], 1) if free[i] else (ps[i + 1], ps[i], -1)
            w = rot(wheel_plan(), phi)
            for _ in range(18):
                m = (lo + hi) / 2
                d = shift(rot(frame_plan(), m), (0.0, CEN)).distance(w)
                lo, hi = (m, hi) if d > 0.001 else (lo, m)
            lo -= 0.01 * way                          # 0.02 mm 쯤 떨어진 자리에서 닿는 쪽을 읽음
            c, f = contact(phi, lo, way, 0.2, X.HOLD)
            out.append((float(phi), float(lo), way, c, f))
    return out


def worst_bites():
    """이를 가장 세게 젖히는 것 둘과 팔레트를 가장 세게 젖히는 것 둘(왼쪽, 오른쪽)"""
    out = {}
    for s, nm in ((1, "A"), (-1, "B")):
        q = [b for b in bites() if b[3][0] * s > 0]

        def tooth_m(b):
            c, f = b[3], b[4]
            root = c * (RR + 2.0) / np.hypot(*c)
            return abs((c - root)[0] * f[1] - (c - root)[1] * f[0])

        def pal_m(b):
            p = np.array(rot(Point(b[3][0], b[3][1] - CEN), -b[1]).coords[0]) + [0, CEN]
            f = np.array(rot(Point(*b[4]), -b[1]).coords[0])
            d = p - np.array([s * (RIN - 2.0), 0.0])
            return abs(d[0] * f[1] - d[1] * f[0])
        out["이 " + nm], out["팔레트 " + nm] = max(q, key=tooth_m), max(q, key=pal_m)
    return out


def fe_tooth(nm):
    phi, psi, way, c, f = worst_bites()["이 " + nm]
    a = -phi
    p, q = rot(Point(*c), a).coords[0], rot(Point(*f), a).coords[0]
    g = wheel_plan().difference(unary_union([rot(mark_plan(), -PIT * k) for k in range(NT)]))      # 구멍 난 이가 물릴 때를 나쁜 쪽으로(모든 이에 구멍)
    return X.plane_fe(g, [("edge", p, q, 0.8)], [(circ(4.5), 1, 1)], ZW1 - ZW0, near=1.0, cells=2500)


def frame_fe(p, f, r):
    """고리 틀의 평면 유한 요소. 진자 축이 원점인 자리 p 에 힘 f. 기둥 구멍 둘레를 붙듦. 풀이가 빠르게 옆으로 눕혀 풂"""
    t = lambda q: rot(Point(*q), 90).coords[0]                                # noqa: E731
    g = X.plane_fe(rot(frame_plan().difference(circ(POST_R + CL)), 90), [("edge", t(p), t(f), r)], [(circ(POST_R + CL + 1.0), 1, 1)], ZW1 - ZW0, near=1.0, cells=2000)
    a = rot(Point(*g["at"]), -90).coords[0]
    return {**g, "text": g["text"].replace(f"자리 {g['at'][0]:.1f}, {g['at'][1]:.1f}", f"진자 축에서 {a[0]:.1f}, {a[1]:.1f}")}


def fe_frame(nm):
    """고리 틀: 팔레트가 이를 누르는 힘의 되받음"""
    phi, psi, way, c, f = worst_bites()["팔레트 " + nm]
    return frame_fe(rot(Point(c[0], c[1] - CEN), -psi).coords[0], rot(Point(*(-f)), -psi).coords[0], 0.8)


def fe_stop():
    """고리 틀: 벽에 닿은 채 손잡이 끝을 50 뉴턴으로 밀 때"""
    p = rot(Point(CEN * math.sin(AMP * DEG) + ROUT, -CEN * math.cos(AMP * DEG)), -AMP).coords[0]
    return frame_fe(p, rot(Point(-X.HOLD * LEND / (CEN * math.cos(AMP * DEG)), 0), -AMP).coords[0], 1.0)


def fe_out():
    """고리 틀을 앞뒤로 휘게 할 때: 손잡이 끝을 50 뉴턴으로 당겨 생긴 돌림힘을 고리의 맨 아래가 모두 받는다고 봄(실제로는 기둥이 나눠 받음)"""
    g = frame_plan()
    low = -g.bounds[1] - 12.0
    return XP.plate_fe(Polygon(g.exterior), [Polygon(q) for q in g.difference(circ(POST_R + CL)).interiors], ZW1 - ZW0, [("고정", circ(TR - 0.5).difference(circ(POST_R + CL)))], [((0.0, -low), X.HOLD * LEND / low, 7.0)])


# ═════════════════ 입체(조립 좌표) ═════════════════
def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def tear(r):
    """위(+세로)가 45도로 뾰족한 구멍"""
    q = r / math.sqrt(2)
    return unary_union([circ(r, n=64), Polygon([(-q, q), (0, 2 * q), (q, q), (0, 0)])])


def along_x(shape_yz, x0, x1, o=(0.0, 0.0, 0.0)):
    """(세로, 앞뒤) 평면 모양을 가로로 민 것"""
    return tf(K.prism(shape_yz, x0, x1), (0, 1, 0), (0, 0, 1), (1, 0, 0), o)


def lathe(pts, c=(0.0, 0.0), n=180):
    """[(반지름, 높이)] 를 돌린 것"""
    return mf.Manifold.revolve(mf.CrossSection([[(float(a), float(b)) for a, b in pts]], mf.FillRule.NonZero), n).translate((c[0], c[1], 0.0))


@lru_cache(None)
def path0():
    return lap()


def knot_a():
    return KNOT_ASM - float(path0()["phi"][0])


@lru_cache(None)
def wheel_local():
    """바퀴 축이 원점, 앞뒤는 조립한 그대로. 이 하나에 눈금으로 쓰는 둥근 구멍"""
    h = RF - RD
    m = K.prism(wheel_plan(), ZW0, ZW1)
    m = m + lathe([(1.0, ZW1 - 1.0), (RF, ZW1 - 1.0), (RF, ZS1 - h), (RD, ZS1), (RF, ZS1 + h), (RF, ZS2 - h), (RD, ZS2), (RF, ZS2 + h), (RF, ZD), (1.0, ZD)])
    m = m - K.prism(circ(K.TURN_D / 2, n=64), 0, 60) - K.prism(circ(2.8, pol(KNOT_R, knot_a())), ZS1 - 2.0, 60)
    m = m - lathe([(6.2, ZW0 - 1), (6.2, ZW0), (10.0, ZW0 + 3.8), (13.8, ZW0), (13.8, ZW0 - 1)])      # 받침의 둥근 턱이 드는 홈(뒤집으면 턱에 걸려 덮개가 안 닫힘)
    d = Polygon([(-1.4, -0.2), (0, -1.6), (1.4, -0.2), (1.4, 0.3), (0, 1.7), (-1.4, 0.3)])      # 실 구멍(옆 꼭짓점이 홈의 골과 같은 높이면 STL 에서 면 넷이 한 모서리에 모임)
    for z in (ZS1, ZS2):
        m = m - along_x(d, KNOT_R, RF + 1, (0, 0, z)).rotate((0, 0, knot_a()))
    return m - K.prism(mark_plan(), 0, 60)


@lru_cache(None)
def mark_plan():
    """이 하나(번호 0)를 앞뒤로 뚫은 둥근 구멍(색칠하지 않아도 어느 이인지 보임)"""
    return circ(2.2, pol(19.0, 104.0), 48)


def wheel_asm(phi):
    return wheel_local().rotate((0, 0, phi)).translate((W[0], W[1], 0))


def tube_sec(e=0.0):
    """진자 통의 앞쪽 단면: 양옆이 납작함"""
    return circ(TR - 0.08 + e).intersection(box(-TF_ - e, -99, TF_ + e, 99))


@lru_cache(None)
def frame_local():
    m = K.prism(frame_plan(), ZW0, ZW1) + K.prism(circ(TR - 0.03), ZW1 - 0.1, ZR0 - 0.3) + K.prism(tube_sec(), ZR0 - 0.4, ZT)
    b = POST_R + CL
    m = m - K.prism(circ(b), 0, 60) - lathe([(0, ZW0 - 1), (b + CHF + 1, ZW0 - 1), (b + CHF, ZW0), (b, ZW0 + CHF), (0, ZW0 + CHF)])
    return m - along_x(tear(K.FIT_D / 2), -40, 40, (0, PIN_Y, ZQ)) - pin_trim()


def pin_trim():
    """진자 꼬치 구멍이 통의 안쪽 구멍·바깥 납작한 면과 비스듬히 만나 2 mm 보다 얇아지는 뾰족한 살을 따냄(위는 45도로 좁아져 뜬 면이 없음)"""
    h, b = K.FIT_D / 2 + 0.1, POST_R + CL
    y0 = PIN_Y - h                                    # 꼬치 구멍의 아래 가장자리
    x1 = math.sqrt(b * b - (y0 - 2.2) ** 2)           # 그 아래 살이 2.2 mm 가 되는 자리
    g = box(-x1, y0 - 2.2, x1, PIN_Y + 0.21)
    d, t = 3.0, ZQ + h + 1.0
    m = K.prism(g, ZQ - h, t) + mf.Manifold.batch_hull([K.prism(g, t - 0.01, t), K.prism(box(-x1 + d, y0 - 2.2, x1 - d, PIN_Y + 0.21 - d), t + d - 0.01, t + d)])
    r = TR - 0.08
    x2 = math.sqrt(r * r - (PIN_Y + h + 2.2) ** 2)    # 구멍 위의 살이 2.2 mm 가 되는 자리
    for s in (1, -1):
        m = m + K.prism(box(min(s * x2, s * 40.0), PIN_Y + 0.37, max(s * x2, s * 40.0), 40.0), ZQ - h, 60)
    return m


@lru_cache(None)
def rod_local():
    g = unary_union([circ(HR).intersection(box(-HX, -99, HX, 99)), box(-HX, 0, HX, PIN_Y + 5.0), LineString([(0, 0), (0, -LB)]).buffer(ROD_W / 2, cap_style=2)])
    g = X.fillet(g, 5.0)
    m = K.prism(g, ZR0, ZR1) + K.prism(circ(BR, (0, -LB)), ZR0, ZK)
    m = m - K.prism(tube_sec(0.15), 0, 60)
    return m - along_x(tear(K.FIT_D / 2), -40, 40, (0, PIN_Y, ZQ))


def pin_local():
    return along_x(circ(K.SKEWER_D / 2, n=32), -SK_PIN / 2, SK_PIN / 2, (0, PIN_Y, ZQ))


def swing(m, psi, d=(0.0, 0.0, 0.0)):
    return m.rotate((0, 0, psi)).translate((A[0] + d[0], A[1] + d[1], d[2]))


PR = POST_R
Z_LO, Z_HI = ZW0 + CHF, ZT                            # 진자 구멍이 기울어 기둥에 닿는 두 끝의 높이


def _post():
    """기둥의 옆모습 [(반지름, 높이)]: 뿌리와 꼬치 홈의 오목한 모서리를 둥글림. 속은 대롱(뿌리에서 넓고 홈 앞에서 45도로 좁아짐)이라 살이 벽만으로 꽉 참"""
    raw = [(PR + 5.5, ZB), (PR, ZB + 3.6), (PR, ZQ - 5.2), (NECK, ZQ - 2.5), (NECK, ZQ + 2.5), (PR, ZQ + 5.2), (PR, ZP)]
    g = Polygon([(0, -20), (60, -20), (60, ZB), *raw, (0, ZP)])
    g = unary_union([g, X.fillet(g, 4.0).intersection(box(0, 0, 60, 20)), X.fillet(g, 2.5).intersection(box(0, 20, 60, 60))])
    c = np.array(g.exterior.coords)
    c = c[(c[:, 1] >= ZB - 1e-6) & (c[:, 0] <= PR + 7.0) & (c[:, 0] > 5.0)]
    c = c[np.lexsort((-c[:, 0], np.round(c[:, 1], 4)))]
    out = []
    for r, z in c:
        while out and z - out[-1][1] > 3.0:
            out.append((float(r), out[-1][1] + 2.0))
        if not out or z - out[-1][1] > 1e-3:
            out.append((float(r), float(z)))
    return [p for p in out if p[1] <= ZP - 1.0] + [out[-1]]


BORE = [(-1.0, PR), (ZB, PR), (ZB + 5.0, PR - 3.2), (ZQ - 11.0, PR - 3.2), (ZQ - 11.0 + PR - NECK, NECK - 3.2), (ZP + 1.0, NECK - 3.2)]      # 기둥 속 구멍 [(높이, 반지름)]
POST = _post()


@lru_cache(None)
def thread_line():
    """추의 실이 감개 홈의 왼쪽 위에서 오른쪽 팔의 둥근 끝까지 곧게 가는 길: (감개에서 떠나는 점, 팔에 닿는 점, 그 길의 법선 각)"""
    c = np.array([LUG_X - LUG_R, LUG_Y - LUG_R])
    d = c - np.array(W)
    a = math.degrees(math.atan2(d[1], d[0]) + math.acos((RD - LUG_R) / np.hypot(*d)))
    return pol(RD, a, W), pol(LUG_R, a, tuple(c)), a


@lru_cache(None)
def room():
    """바퀴와 고리 틀이 움직이는 방(벽 안쪽)의 평면"""
    pegs = unary_union([circ(4.8, K.hole(h)) for h in H_B])
    sweep = unary_union([shift(rot(frame_plan(), float(t)), A) for t in np.linspace(-AMP, AMP, 19)])
    pads = box(-200, W[1] - 13, 200, W[1] + 13).difference(box(-XSTOP, 0, XSTOP, 200))
    free = unary_union([circ(R + 1.6, W, 360), sweep.buffer(1.8), sweep.buffer(12.0).intersection(box(-70, 0, 70, W[1] + 62))]).difference(pads)
    g = free.intersection(OUTLINE.buffer(-WALL_T)).difference(pegs)
    q = big(g.buffer(-1.5).buffer(1.5))
    q = big(unary_union([q, sweep.buffer(1.8).difference(pads)]))
    wall = OUTLINE.difference(q)
    q = big(OUTLINE.buffer(5).difference(wall.buffer(-1.45).buffer(1.45)).intersection(q.buffer(3.0)))      # 2.9 mm 보다 얇은 벽은 없앰
    return big(q.buffer(-0.02).buffer(0.02)).simplify(0.004)


def slots():
    """실이 벽을 지나는 틈(앞이 트여 있어 실을 앞에서 넣음): (추의 실, 되감는 실)"""
    p, q, _ = thread_line()
    y = W[1] + RD
    return LineString([p, q]).buffer(1.6).intersection(box(40, 0, XO + 0.1, 200)), box(-XO - 1, y - 1.6, -40, y + 1.6)


@lru_cache(None)
def lug_asm():
    """오른쪽 벽 밖으로 나온 팔: 실이 45도 홈에 앉아 둥근 끝을 넘어 곧게 내려감"""
    c, h = (LUG_X - LUG_R, LUG_Y - LUG_R), 2.4
    p, q, a = thread_line()

    def body(r):                                      # 실의 길에서 r 만큼 바깥까지
        n = np.array(pol(1.0, a))
        t = np.array(q) + (np.array(p) - np.array(q)) * ((XO - 4.0 - q[0]) / (p[0] - q[0])) + r * n
        return unary_union([circ(LUG_R + r, c), Point(*t).buffer(0.01), Point(XO - 4.0, 134.0).buffer(0.01)]).convex_hull
    s = [(0.0, h), (ZS2 - h, h), (ZS2, 0.0), (ZS2 + h, h), (ZC0, h)]
    parts = [mf.Manifold.batch_hull([K.prism(body(r0), z0, z0 + 0.01), K.prism(body(r1), z1 - 0.01, z1)]) for (z0, r0), (z1, r1) in zip(s, s[1:])]
    return mf.Manifold.batch_boolean([*parts, K.prism(body(-0.02), 1.0, ZC0 - 0.5)], mf.OpType.Add)


@lru_cache(None)
def base_asm():
    m = K.prism(OUTLINE, 0.0, ZB) + K.prism(OUTLINE.difference(room()), ZB - 0.1, ZC0)
    m = m + lathe([(0, ZB - 0.1), (POST[0][0], ZB - 0.1), *POST, (0, ZP)], A)
    m = m + (lug_asm() - K.prism(room(), ZB, 99)) + K.prism(circ(5.6, W), ZB - 0.1, ZB + 0.4) + lathe([(6.6, ZB - 0.1), (6.7, ZB), (9.2, ZB + 2.5), (10.8, ZB + 2.5), (13.3, ZB), (13.4, ZB - 0.1)], W)
    low = room().buffer(-0.05).difference(unary_union([circ(13.7, W), circ(27.0, A)]))
    m = m - K.prism(low.buffer(-0.3).buffer(0.3), ZB - ZDIG, ZB + 0.05)       # 고리 틀이 틈만큼 기울어도 안 닿게 바닥을 파냄
    s1, s2 = slots()
    m = m - K.prism(s1, ZS2 - 2.6, 60) - K.prism(s2, ZS1 - 2.6, 60)
    for h in H_B:
        m = m - K.prism(circ(K.FIT_D / 2, K.hole(h), 64), -1, 60)
    return m - K.prism(circ(K.FIT_D / 2, W, 64), -1, 60) - lathe([(0.0, BORE[0][0]), *((r, z) for z, r in BORE), (0.0, BORE[-1][0])], A)


@lru_cache(None)
def windows():
    """덮개 살창의 창들: 바퀴 축을 가운데로 한 둥근 살과 방사 살. 방사 살은 위에서부터 이 반 칸(25.7도)마다 하나라 눈금이 됨(이뿌리 쪽은 이 한 칸마다, 먼 데는 4분의 1 칸마다). glm 이 쓴 것을 줄임"""
    fix = unary_union([circ(TR + 0.9 + 5.0, A), circ(17.0, W), *(circ(7.0, K.hole(h)) for h in H_B), *(g.buffer(1.6) for g in feet())])
    g, out = room().buffer(-1.0).intersection(OUTLINE.buffer(-WALL_T - 0.4)).difference(fix), []
    for k in range(13):
        r = 18.4 + k * (BAR + GAP)
        n = NT if r < 26 else 2 * NT if r < 48 else 4 * NT
        q = circ(r + GAP, W, 360).difference(circ(r, W, 360)).intersection(g)
        q = q.difference(unary_union([LineString([W, pol(r + GAP + 1, 90 + 360 / n * i, W)]).buffer(SPOKE / 2) for i in range(n)]))
        for p in getattr(q, "geoms", [q]):
            p = p.buffer(-1.6).buffer(1.6, 16)
            out += [v for v in getattr(p, "geoms", [p]) if v.area > 16.0]
    return out


def bores():
    return unary_union([circ(K.FIT_D / 2, K.hole(h), 64) for h in H_B] + [circ(K.FIT_D / 2, W, 64)])


def feet():
    """덮개 뒤의 두 발: 고리의 맨 아래가 앞으로 기울지 못하게 함"""
    r = (RIN + ROUT) / 2
    return [LineString([pol(r, 270 + s * t, W) for t in np.linspace(9, 23, 12)]).buffer(2.0) for s in (-1, 1)]


@lru_cache(None)
def cover_asm():
    m = K.prism(OUTLINE.difference(circ(TR + 0.9, A)).difference(bores()), ZC0, ZC1)
    k = (EYE[2] - ZC1) / (EYE[2] - ZC0)               # 창의 벽이 원본의 눈 자리를 향함(창이 앞에서 k 배)
    cut = [mf.Manifold.extrude(mf.CrossSection([[(x - EYE[0], y - EYE[1]) for x, y in p.exterior.coords[:-1]]], mf.FillRule.NonZero), ZC1 - ZC0, 0, 0.0, (k, k)).translate((EYE[0], EYE[1], ZC0)) for p in windows()]
    m = m - mf.Manifold.batch_boolean(cut, mf.OpType.Add)
    for g in feet():
        m = m + K.prism(g, ZW1 + FOOT, ZC0 + 3.0)
    return m


def cover_fe():
    """덮개의 살을 손끝 50 뉴턴으로 뒤로 누를 때(공통 판 셈). 벽에는 얹히기만 하고 꼬치가 붙듦. 두 발·감개가 받쳐 주는 것은 안 침"""
    wall = OUTLINE.difference(room())
    holes = [*windows(), Polygon(circ(K.FIT_D / 2, W, 64).exterior)]
    pins = [("받침", Point(*K.hole(h)), 1.5) for h in H_B]
    return XP.worst_poke(OUTLINE, [*holes, circ(TR + 0.9, A)], ZC1 - ZC0, [("얹힘", wall.buffer(0.0)), *pins])


@lru_cache(None)
def cup_local():
    """추 통: 바닥 가운데가 원점, 위가 +z"""
    m = K.prism(circ(CUP_RO), 0, CUP_H) - K.prism(circ(CUP_RI), CUP_F, 99)
    d = Polygon([(-1.6, 0), (0, -1.6), (1.6, 0), (0, 1.6)])
    return m - along_x(d, -40, 40, (0, 0, CUP_H - 4.0))


def cup_asm(y):
    """추 통의 밑면 높이가 y 일 때"""
    return cup_local().rotate((-90, 0, 0)).translate((LUG_X, y, ZS2))


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 놓인 입체 ═════════════════
def sk(x, y, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, (x, y), 32), z0, z1)


@lru_cache(None)
def statics():
    b, t = -K.BOARD_T, K.BOARD_T
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, K.hole(h), 32) for h in H_B])), b, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0, 0)), "받침": base_asm(), "덮개": cover_asm(), "바퀴 축 꼬치": sk(*W, 0.0, SK_W)}
    return {**d, **{f"꼬치 {h}": sk(*K.hole(h), -t, SK_B - t) for h in H_B}}


def cup_y(i):
    q = path0()["phi"]
    return CUP_TOP - (float(q[0]) - float(q[i])) * DEG * R_EFF


def movers(i):
    """i: 한 왕복의 걸음. 추는 바퀴가 돈 만큼 내려옴"""
    psi, phi = float(path0()["psi"][i]), float(path0()["phi"][i])
    return {"바퀴": wheel_asm(phi), "고리 틀": swing(frame_local(), psi), "앞 막대": swing(rod_local(), psi), "진자 꼬치": swing(pin_local(), psi), "추 통": cup_asm(cup_y(i))}


NSTEP = len(sway(-AMP, AMP, 1)) - 1
TOOTH_MM = PIT * DEG * R_EFF                          # 이 하나에 추가 내려오는 길이
FALL = int((CUP_TOP - CUP_LOW) / (PIT * DEG * (RD + 2 * THR_D)))      # 추가 바닥에 닿기까지 넘어가는 이의 수(실이 두 겹인 나쁜 쪽)

RHO, G9 = 1.24e-3, 9.81e-3                            # 플라스틱 1 mm3 의 g, 1 g 의 무게 N


@lru_cache(None)
def mass(name):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 (무게 N, 무게 중심). 1 mm 마다 자른 단면에서"""
    m, out = {"바퀴": wheel_local, "추 통": cup_local, "고리 틀": frame_local, "앞 막대": rod_local, "받침": base_asm, "덮개": cover_asm}[name](), np.zeros(4)
    b = m.bounding_box()
    for z in np.arange(b[2] + 0.5, b[5], 1.0):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            a = g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)
            out += np.array([a, a * g.centroid.x, a * g.centroid.y, a * z])
    return float(out[0] * RHO * G9), out[1:] / out[0]


def weight():
    return mass("추 통")[0] + COINS * COIN_G * G9


def drive(mu, w=1.0):
    """추가 바퀴를 돌리는 돌림힘과 바퀴 축의 마찰이 막는 돌림힘의 비. 실이 팔의 둥근 끝에서도 같은 마찰로 끌림. w: 바퀴 무게의 배"""
    a = thread_line()[2]
    T = weight() * math.exp(-mu * a * DEG)
    L = math.hypot(T * math.sin(a * DEG), -T * math.cos(a * DEG) - w * mass("바퀴")[0])
    return T * RD / (L * K.TURN_D / 2 * math.sin(math.atan(mu))), T


# ═════════════════ 물림의 확인 ═════════════════
STATES = [("그린 대로", 0.0, (0.0, 0.0), None)]
STATES += [(f"0.3 크게, {a}도 쪽으로 0.5 밀림", 0.3, pol(0.5, a), None) for a in (0, 90, 180, 270)]
STATES += [(f"0.3 작게, {a}도 쪽으로 1.75 밀림", -0.3, pol(1.75, a), None) for a in range(0, 360, 45)]
STATES += [(f"바퀴만 0.3 크게, {a}도 쪽으로 1.2 밀림", 0.3, pol(1.2, a), -0.3) for a in (0, 90, 180, 270)] + [(f"고리 틀만 0.3 크게, {a}도 쪽으로 0.8 밀림", -0.3, pol(0.8, a), 0.3) for a in (0, 90, 180, 270)]


def limit(ew, ef, d, sgn):
    """고리가 벽(멈춤)에 닿기까지 흔들리는 각"""
    arm, wall = frame_plan().buffer(ef), OUTLINE.buffer(1).difference(room()).buffer(ew)
    shapely.prepare(wall)
    for t in np.arange(2.0, 9.0, 0.1):
        if shift(rot(arm, sgn * t), (A[0] + d[0], A[1] + d[1])).intersection(wall).area > 1e-4:
            return float(t - 0.1)
    return 9.0


def mesh_job(k, of):
    out = []
    for nm, e, d, ea in STATES[k::of]:
        ef = e if ea is None else ea
        amp = tuple(limit(min(e, ef) if ea is not None else e, ef, d, s) for s in (-1, 1))
        for way in (-1, 1):
            low = lap(e, d, tuple(min(3.2, a) for a in amp), way, 0.4, ea)
            r = lap(e, d, amp, way, 0.2, ea)
            out.append((nm, way, amp, r if isinstance(r, str) else (r["go"], r["back"], [q[0] for q in r["drop"]]), low if isinstance(low, str) else low["go"], None if isinstance(r, str) else push_lock(r, e, d, ea)))
    return out


def grip():
    """두 팔레트가 이끝의 원에 든 깊이의 합(최악): 한쪽이 이를 막 놓는 자리에서 다른 쪽이 들어와 있는 깊이 mm. 0.3 작게 뽑히고 틈의 끝까지 밀렸을 때"""
    out = {}
    for nm, e, dm in (("그린 대로", 0.0, 0.0), ("0.3 작게, 1.75 밀림", -0.3, 1.75)):
        q = []
        for a in (range(0, 360, 45) if dm else (0,)):
            for p in np.arange(-AMP, AMP + 0.01, 0.1):
                c = np.array([0.0, CEN]) + pol(dm, a)
                q.append(max(R + e - shift(rot(pallet(k, e), float(p)), tuple(c)).distance(Point(0, 0)) for k in "AB"))
        out[nm] = min(q)
    return out


def pushes_(r, e, d, ea=None):
    """팔레트가 이를 밀어 바퀴를 되돌리는 걸음마다 (닿는 자리, 이를 미는 쪽 n, 팔레트가 이 위로 미끄러지는 쪽 v, 바퀴가 가려는 쪽 부호)"""
    P, F = r["psi"], r["phi"]
    s0 = 1.0 if F[-1] > F[0] else -1.0
    M = Mesh2(e, d, ea)
    c = np.array([d[0], CEN + d[1]])
    for i in range(1, len(P)):
        df = (F[i] - F[i - 1]) * s0
        if df > -0.002:
            continue
        g, w = M.at(P[i]), rot(M.w, F[i] - s0 * 0.04)
        a, b = (np.array(q.coords[0]) for q in nearest_points(g, w))
        L = np.hypot(*(b - a))
        if L < 1e-6:
            continue
        n, p = (b - a) / L, (a + b) / 2
        q = p - c
        k = P[i] - P[i - 1]
        v = np.sign(k) * np.array([-q[1], q[0]]) - (F[i] - F[i - 1]) / abs(k) * np.array([-p[1], p[0]])
        v = v - (v @ n) * n
        yield p, n, v / max(np.hypot(*v), 1e-9), s0, float(P[i]), float(np.sign(k)), c


def push_lock(r, e, d, ea=None):
    """팔레트가 이를 밀어 바퀴를 되돌릴 때(되튐) 잠기기 시작하는 마찰 계수의 최소. 바퀴 축에도 같은 마찰"""
    best = 4.0
    for p, n, v, s0, *_ in pushes_(r, e, d, ea):
        def stuck(m):
            f = n + m * v                             # noqa: B023
            return -s0 * (p[0] * f[1] - p[1] * f[0]) <= np.hypot(*f) * K.TURN_D / 2 * math.sin(math.atan(m))      # noqa: B023
        best = min(best, next((float(m) for m in np.arange(0.0, 4.0, 0.02) if stuck(m)), 4.0))
    return best


def hand_need(mu):
    """손잡이 끝을 밀어 바퀴를 되돌리며 흔들 때의 손 힘(추의 당김에 1 뉴턴을 더해 버틸 때). 되튐이 가장 센 자세에서"""
    T, best = (weight() + 1.0) * (RD + 2 * THR_D), 0.0
    for p, n, v, s0, psi, k, c in pushes_(path0(), 0.0, (0.0, 0.0)):
        f = n + mu * v
        turn = -s0 * (p[0] * f[1] - p[1] * f[0]) - np.hypot(*f) * K.TURN_D / 2 * math.sin(math.atan(mu))
        if turn <= 0:
            return 99.0
        q = p - c
        best = max(best, T / turn * k * (q[0] * f[1] - q[1] * f[0]) / LEND)
    m, m2 = mass("고리 틀"), mass("앞 막대")
    fr = (m[0] + m2[0] + 1.0) * (PR + CL) * math.sin(math.atan(mu)) / LEND
    g = (m[0] * abs(m[1][1]) + m2[0] * abs(m2[1][1])) * math.sin(AMP * DEG) / LEND
    return best + (fr + g) * 1.2


def rewind(mu):
    """되감는 실을 당겨 추(와 1 뉴턴)를 올리는 힘"""
    a = thread_line()[2]
    T = (weight() + 1.0) * math.exp(mu * a * DEG)
    P = T
    for _ in range(20):
        L = math.hypot(T * math.sin(a * DEG) - P, -T * math.cos(a * DEG) - mass("바퀴")[0])
        P = T * (RD + 2 * THR_D) / RD + L * K.TURN_D / 2 * math.sin(math.atan(mu)) / RD
    return P


def swing_rate():
    """이를 놓은 바퀴가 추의 힘으로 다음 팔레트까지 가는 시간(초)"""
    I = 0.5 * mass("바퀴")[0] / 9.81 * (26e-3) ** 2 + weight() / 9.81 * (RD * 1e-3) ** 2
    ratio, T = drive(0.5)
    return math.sqrt(2 * max(q[0] for q in path0()["drop"]) * DEG * I / (T * RD * 1e-3 * (1 - 1 / ratio)))


def self_run(mu):
    """원본처럼 추만으로 진자가 스스로 가는가: 한 왕복에 바퀴가 진자에 주는 일(팔레트마다 추의 힘으로 누름, 닿는 데와 바퀴 축과 진자 축의 마찰을 뺌) mJ. 0 보다 작으면 멈춤"""
    q, T, tot = path0(), drive(mu)[1] * RD, 0.0
    M, c = Mesh2(), np.array([0.0, CEN])
    P, F = q["psi"], q["phi"]
    for i in range(1, len(P)):
        if F[i - 1] - F[i] > 5.0:                     # 툭 떨어지는 걸음은 진자를 밀지 않음
            continue
        g, w = M.at(P[i]), rot(M.w, F[i] + 0.04)
        a, b = (np.array(k.coords[0]) for k in nearest_points(g, w))
        n, p = (b - a) / max(np.hypot(*(b - a)), 1e-9), (a + b) / 2
        r, k = p - c, P[i] - P[i - 1]
        v = np.sign(k) * np.array([-r[1], r[0]]) - (F[i] - F[i - 1]) / abs(k) * np.array([-p[1], p[0]])
        v = v - (v @ n) * n
        f = n + mu * v / max(np.hypot(*v), 1e-9)      # 이가 받는 힘(크기 1 에)
        N = T / max(p[0] * f[1] - p[1] * f[0], 1e-6)
        tot += -N * (r[0] * f[1] - r[1] * f[0]) * k * DEG
    W_ = mass("고리 틀")[0] + mass("앞 막대")[0]
    return tot, W_ * (PR + CL) * math.sin(math.atan(mu)) * 4 * AMP * DEG


# ═════════════════ 끼임 ═════════════════
CAGE_H = 0.5


def cage(cover=True, r=4.4):
    """통 안에 손가락이 닿는가: 안 움직이는 입체들을 0.5 mm 칸으로 나누고, 지름 10 손가락 끝(살이 0.3 눌리고 뽑기 오차로 틈이 0.6 넓어질 것까지 쳐서 반지름 4.4 인 공. 3.75 는 다 눌린 가는 손가락)의 가운데가 밖에서부터 이어져 갈 수 있는 자리를 모두 찾음(n272 와 같은 셈).
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴와 고리 틀의 칸 수, 통 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수)"""
    lo, n = np.array([-84.0, -4.0, -8.0]), np.array([376, 420, 130])
    xs, ys, zs = (lo[i] + CAGE_H * (np.arange(n[i]) + 0.5) for i in range(3))
    XX, YY = np.meshgrid(xs, ys, indexing="ij")

    def vox(ms):
        V = np.zeros(n, bool)
        for m in ms:
            b = m.bounding_box()
            for k in np.nonzero((zs > b[2]) & (zs < b[5]))[0]:
                g = K.D.man_slice(m, float(zs[k]))
                if not g.is_empty:
                    shapely.prepare(g)
                    V[:, :, k] |= shapely.contains_xy(g, XX, YY)
        return V

    def fat(V, r):
        q = int(math.ceil(r / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        B = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r * r
        sh, ax_ = [int(a + 2 * q + (a % 2)) for a in n], (0, 1, 2)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * np.fft.rfftn(B.astype(np.float32), sh, ax_), sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    S = statics()
    fix = [S[k] for k in ("뒤판", "바닥판", "받침") + (("덮개",) if cover else ())] + [swing(K.prism(circ(TR), ZC0 - 0.5, ZC1 + 5), 0.0)]      # 진자 통은 덮개 구멍을 늘 채움
    free = ~fat(vox(fix), r)
    A_ = np.zeros(n, bool)
    A_[0], A_[-1], A_[:, -1], A_[:, :, -1] = True, True, True, True
    A_ &= free
    was = -1
    while A_.sum() != was:
        was = A_.sum()
        for i in range(3):
            for d in (1, -1):
                P, Q = np.moveaxis(A_, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                for k in range(1, len(P)):
                    P[k] |= P[k - 1] & Q[k]
    mv = vox([m for i in range(0, NSTEP, NSTEP // 6) for m in (lambda v: (v["바퀴"], swing(frame_local() ^ K.prism(box(-200, -200, 200, 200), 0, ZW1 + 0.5), float(path0()["psi"][i]))))(movers(i))])      # noqa: B023
    zone = shapely.contains_xy(room().buffer(-1.0).intersection(OUTLINE.buffer(-2.0)).difference(circ(TR + 1.0, A)), XX, YY)
    ins = A_[:, :, (zs > ZB + 0.5) & (zs < ZC0 - 0.5)][zone].sum()
    return int((mv & fat(A_, 5.0)).sum()), int(ins), int(A_.sum())


def cup_bodies(e):
    """앞에서 본 것: 추 통, 받침의 오른쪽 벽과 팔, 바닥판"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    lug = K.D.man_plan(lug_asm())
    return {"추 통": ("C", fat(box(LUG_X - CUP_RO, 0, LUG_X + CUP_RO, CUP_H)), ZS2 + CUP_RO), "받침의 벽과 팔": ("fix", fat(unary_union([OUTLINE, lug])), ZC1), "바닥판": ("fix", fat(box(-115, 0, 115, K.BASE_TOP)), 70.0)}


@lru_cache(None)
def cup_max(e):
    """추 통을 끝까지 올려 팔에 닿기 직전의 밑면 높이"""
    b = cup_bodies(e)
    lo, hi = 60.0, 160.0
    for _ in range(20):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if shift(b["추 통"][1], (0, m)).distance(b["받침의 벽과 팔"][1].intersection(box(76, 100, 200, 200))) > 0.05 else (lo, m)
    return lo


@lru_cache(None)
def nip():
    paths = [X.Path("되감는 실을 당겨 추를 팔에 닿을 때까지 올리고 놓아 바닥까지 내림", lambda t, e: {"C": (0.0, (0, t))}, lambda e: CUP_LOW + abs(e) * 2 + 0.05, cup_max, "swing")]
    return X.Pinch(cup_bodies, paths, no_play={"C": "실에 매달려 옆으로는 그냥 밀려남"})


# ═════════════════ 응력 ═════════════════
def wheel_force():
    return max(float(np.hypot(*b[4])) for b in worst_bites().values())


def post_moment(z):
    """기둥의 굽힘(높이마다). 진자의 구멍이 기둥과 닿는 두 끝(Z_LO, Z_HI)의 힘으로 균형을 잡음. 손잡이 끝을 50 뉴턴으로 어느 쪽으로든(앞뒤와 위아래가 섞인 비스듬한 쪽까지) 밀고 당길 때의 가장 큰 값: 앞뒤 힘의 팔은 손잡이 끝에서 맞은편 뒤쪽 모따기까지, 위아래·옆 힘의 팔은 손잡이 앞 끝에서 그 높이까지. 이의 되받는 힘은 나쁜 쪽으로 더함"""
    H, n, zw, L = X.HOLD, wheel_force(), (ZW0 + ZW1) / 2, Z_HI - Z_LO
    low = lambda h: H * np.hypot(LEND + PR + CL + CHF, ZK - h) + n * np.maximum(zw - h, 0)      # noqa: E731
    return np.where(z > Z_LO, np.maximum(low(Z_LO) / L * np.maximum(Z_HI - z, 0), H * PR * (z < ZQ + 5.2)), low(z))


def post_job():
    return X.post_fe(POST, BORE, ZB, 0.0, post_moment, {"뿌리": (ZB + 0.3, 14.0), "가운데": (14.0, ZQ - 6.0), "꼬치 홈": (ZQ - 6.0, ZQ + 5.0)}, pull=X.HOLD, r_out=POST[0][0] + 6.0)


def stress_rows():
    H, d, n = X.HOLD, K.SKEWER_D, wheel_force()
    turn = H * LEND
    out = [("앞 막대 뿌리(옆으로 밀 때)", 1.5 * H * (LEND - HR + 5) / X.zmod_axis(X.shell(box(-ROD_W / 2, 0, ROD_W / 2, ZR1 - ZR0)), 90.0), X.LIM_P),
           ("앞 막대 뿌리(앞뒤로 밀 때)", 1.5 * H * (LEND - HR + 5) / X.slab(ROD_W, ZR1 - ZR0), X.LIM_P)]
    ring = X.shell(tube_sec().difference(circ(PR + CL)))
    out.append(("진자 통(앞뒤로 밀 때의 굽힘과 비틀림)", 1.5 * math.hypot(turn / X.zmod_worst(ring), math.sqrt(3) * turn / (2 * math.pi * 14.7 ** 2 * X.SKIN)), X.LIM_X))
    out.append(("진자 통의 꼬치 구멍", X.hole_stress(turn * 0.5, TR, PR + CL, K.FIT_D, PIN_Y, H), X.LIM_X))
    out.append(("진자 꼬치(진자를 앞으로 당길 때 기둥 홈의 턱이 받침)", X.skewer(H, 2 * (PR + CL) * 0.6, d, "두 끝"), X.LIM_SK))
    neck = 2 * math.sqrt(PR ** 2 - (PIN_Y - d / 2) ** 2)
    out.append(("기둥 홈의 턱(당길 때)", 1.5 * H * (PR - NECK) / 2 / X.slab(neck, ZP - ZQ - 4.2), X.LIM_X))
    out.append(("받침판(진자 기둥 둘레)", X.beta_post(float(post_moment(np.array([ZB]))[0]), POST[0][0], ZB), X.LIM_P))
    out.append(("바퀴 축 꼬치(바퀴에 걸린 채 진자를 밀 때)", X.skewer(n, ZC0 - ZB, d, "고르게"), X.LIM_SK))
    out.append(("바퀴 축 꼬치(두 실을 50 뉴턴으로 당길 때)", X.skewer(H, ZC0 - ZB, d, "두 끝"), X.LIM_SK))
    out.append(("바퀴 축 꼬치가 덮개 구멍을 누름", max(n, H) / ((SK_W - ZC0) * d), X.LIM_P))
    lug = X.shell(box(0, 0, ZC0, 15.0))
    out.append(("실이 넘어가는 팔의 뿌리(앞뒤와 위아래)", 1.5 * H * (LUG_X + LUG_R - XO) / min(X.zmod_axis(lug, 0.0), X.zmod_axis(lug, 90.0)), X.LIM_X))
    box_ = X.shell(OUTLINE.difference(room()))
    out.append(("받침의 벽 전체(덮개를 옆이나 위아래로 밀 때)", 1.5 * H * (ZC1 - ZB) / min(X.zmod_axis(box_, 0.0), X.zmod_axis(box_, 90.0)), X.LIM_X))
    out.append(("받침의 얇은 벽(밖에서 가운데를 누를 때. 받침판과 덮개가 두 끝을 붙듦, 버티는 폭은 높이만큼)", 1.5 * H * (ZC0 - ZB) / 8 / X.slab(ZC0 - ZB, 2.9), X.LIM_X))
    out.append(("멈춤(고리가 닿는 벽)", 1.5 * turn / CEN * ((ZW0 + ZW1) / 2 - ZB) / X.zmod_axis(X.shell(box(0, 0, 14, 26)), 0.0), X.LIM_X))
    low = CEN + (RIN + ROUT) / 2
    out.append(("덮개의 발(진자를 앞으로 당길 때, 돌림힘을 발이 다 받고 닿는 면의 마찰 0.5 로 옆으로 끌림)", 1.5 * 0.5 * turn / low * (ZC0 - ZW1 - FOOT) / X.zmod_axis(X.shell(box(-7, -2, 7, 2)), 90.0 if X.zmod_axis(X.shell(box(-7, -2, 7, 2)), 90.0) < X.zmod_axis(X.shell(box(-7, -2, 7, 2)), 0.0) else 0.0), X.LIM_X))
    out.append(("추 통의 실 구멍 위 살", H / 2 / (2 * (CUP_RO - CUP_RI) * 2.0), X.LIM_X))
    out.append(("감개의 턱(실을 당길 때)", 1.5 * H * (RF - RD) / X.slab(12.0, ZD - ZS2), X.LIM_X))
    return out


# ═════════════════ 그 밖의 셈 ═════════════════
def pull():
    """받침 꼬치가 뽑히는 힘"""
    tip = [(A[0] + LEND * math.sin(t * DEG), A[1] - LEND * math.cos(t * DEG), ZK) for t in (-AMP, 0, AMP)]
    cov = [(x, y, ZC1) for x, y in OUTLINE.exterior.coords]
    return X.anchor_pull(OUTLINE.intersection(box(-115, 0, 115, K.BOARD_Y[1])), [K.hole(h) for h in H_B], {"손잡이 끝": tip, "앞 막대의 허브": [(A[0], A[1] + HR, ZH1)], "덮개 가장자리": cov, "실이 넘어가는 팔": [(LUG_X + 2.4, LUG_Y, ZC0)]})


def finger():
    S = {k: (m - K.prism(circ(PR + 0.1, A), ZB, 99) if k == "받침" else m) for k, m in statics().items() if not k.startswith("꼬치") and k != "덮개"}      # 기둥은 앞 막대의 허브 속이라 뺌
    return min(X.finger_gap((A[0] + LB * math.sin(t * DEG), A[1] - LB * math.cos(t * DEG)), BR, ZK, S) for t in (-AMP, 0.0, AMP))


def over():
    return X.overlap(statics(), movers, sorted({*range(0, NSTEP, 4), *(int(i) for i in np.argsort(np.abs(np.diff(path0()["phi"])))[-4:])}))


def loose():
    """놀음: 바퀴가 축 꼬치에서 기울 때 다른 것까지의 틈, 고리 틀과 앞 막대가 기둥에서 기울 때(앞으로는 두 발에, 뒤로는 앞 막대가 덮개에 닿아 멈춤) 바퀴·받침·덮개의 창 쪽까지의 틈과 이와 팔레트가 앞뒤로 겹친 폭"""
    S, m = statics(), movers(24)
    zf, zb = ZC0 - ZD, ZW0 - ZB - 0.4
    w = X.tilt_gap(m["바퀴"], (W[0], W[1], (ZW0 + ZD) / 2), [sk(*W, 0.0, SK_W)], {"받침": S["받침"] - K.prism(circ(14.0, W), 0, 30), "덮개": S["덮개"] - K.prism(circ(17.0, W), 0, 60)}, dz=(-zb + 0.05, zf - 0.05))
    pads = S["받침"] ^ K.prism(OUTLINE.difference(room().buffer(-0.1)), 0, 60)
    free = {"받침의 바닥": S["받침"] - K.prism(circ(27.5, A), 0, 60) - pads, "덮개의 살": S["덮개"] - K.prism(unary_union(feet()).buffer(0.2), 0, ZC0 - 0.01)}
    unit, c, out = m["고리 틀"] + m["앞 막대"] + m["진자 꼬치"], (*A, 28.0), []
    own = [S["받침"] ^ K.prism(circ(POST[0][0] + 1.3, A), ZB + 0.02, 99)]                 # 기둥과 그 뿌리
    stop = [*own, S["덮개"]]
    lim = [X.first_stop(unit, stop, (0, 0, k))[0] - 0.05 for k in (-1, 1)]      # 앞뒤 틈의 양 끝을 입체에서 잼(뒤로는 모따기가 기둥 뿌리에, 앞으로는 고리가 발에)
    for z in (-lim[0], 0.0, lim[1] / 2, lim[1]):
        for az in range(0, 360, 45):
            f = lambda t: X.tilt_solid(unit, t, az, c).translate((0.0, 0.0, z))      # noqa: E731,B023
            if sum(X.hit(f(0.0), o) for o in stop) > 0.02:
                continue
            lo, hi = 0.0, 4.0
            for _ in range(9):
                t = (lo + hi) / 2
                lo, hi = (t, hi) if sum(X.hit(f(t), o) for o in stop) < 0.02 else (lo, t)
            q = X.tilt_solid(m["고리 틀"], lo, az, c).translate((0.0, 0.0, z))
            pal = (q ^ K.prism(circ(RIN - 3.0, W), 0, 60)).bounding_box()
            out.append((lo, z, az, X.gap_of(q, free["받침의 바닥"]), X.gap_of(q, free["덮개의 살"]), min(pal[5], ZW1 - zb) - max(pal[2], ZW0 + zf)))
    return w, max(v[0] for v in out), min(v[3] for v in out), min(v[4] for v in out), min(v[5] for v in out), len(out), lim


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S, m = statics(), movers(0)
    unit = m["고리 틀"] + m["앞 막대"] + m["진자 꼬치"]
    return {"진자를 앞으로": X.first_stop(unit, [S["받침"], S["덮개"]], (0, 0, 1)), "앞 막대만 앞으로": X.first_stop(m["앞 막대"], [m["진자 꼬치"]], (0, 0, 1)), "진자를 뒤로": X.first_stop(unit, [S["덮개"], S["받침"]], (0, 0, -1)),
            "바퀴를 앞으로": X.first_stop(m["바퀴"], [S["덮개"]], (0, 0, 1)), "바퀴 축 꼬치를 뒤로": X.first_stop(S["바퀴 축 꼬치"], [S["뒤판"]], (0, 0, -1))}


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    S, m = statics(), movers(0)
    lift = 2.5 - 0.4                                  # 뒤집힌 바퀴의 평평한 감개 앞면이 턱 위에 얹힘
    flip = wheel_local().translate((0, 0, -ZW0)).rotate((0, 180, 0)).translate((W[0], W[1], ZB + 0.4 + lift + ZD - ZW0 + 0.02))
    rod = rod_local().rotate((0, 0, 180)).translate((A[0], A[1], 0))
    turn = S["덮개"].translate((0, -(YB + YTOP) / 2, 0)).rotate((0, 0, 180)).translate((0, (YB + YTOP) / 2, 0))
    back = swing(frame_local().translate((0, 0, -(ZW0 + ZT) / 2)).rotate((0, 180, 0)).translate((0, 0, (ZW0 + ZT) / 2)), 0.0)
    over_ = S["덮개"].translate((0, 0, -ZC0)).rotate((0, 180, 0)).translate((0, 0, ZC1))
    return {"바퀴를 뒤집어 끼우고 덮개를 닫음": X.hit(flip, S["덮개"]), "앞 막대를 거꾸로 끼우고 꼬치를 꽂음": X.hit(rod, swing(pin_local(), 0.0)), "덮개를 위아래로 돌려 끼움": X.hit(turn, sum((S[f"꼬치 {h}"] for h in H_B), mf.Manifold())), "덮개를 뒤집어(발이 앞으로) 끼움": X.hit(over_, sum((S[f"꼬치 {h}"] for h in H_B), mf.Manifold())), "고리 틀을 뒤집어 끼우고 덮개를 닫음": X.hit(back, S["덮개"])}


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S, m = statics(), movers(0)
    up = (0, 0, 1)
    todo = [("바퀴 축 꼬치", S["바퀴 축 꼬치"], up, 50.0), ("고리 틀", m["고리 틀"], up, 50.0), ("바퀴", m["바퀴"], up, 45.0), ("덮개", S["덮개"], up, 40.0), *((f"꼬치 {h}", S[f"꼬치 {h}"], up, 45.0) for h in H_B), ("앞 막대", m["앞 막대"], up, 30.0), ("진자 꼬치", m["진자 꼬치"], pol(1.0, float(path0()["psi"][0])) + (0,), 45.0), ("추 통", m["추 통"], (0, 0, 1), 60.0)]
    return X.assembly([S["뒤판"], S["받침"]], todo)


def seen():
    """원본에서 보이는 것: 두 팔레트와 거기 드는 이끝, 바퀴의 이, 고리"""
    q, z = path0(), ZW1 + 0.05

    def grid(g, n=1.0):
        b = g.bounds
        return [(x, y) for x in np.arange(b[0] + n / 2, b[2], n) for y in np.arange(b[1] + n / 2, b[3], n) if g.contains(Point(x, y))]

    def pts(g, n=1.0):
        return [np.array([x, y, z]) for p in getattr(g, "geoms", [g]) if not p.is_empty for x, y in grid(p, n)]

    def bite_(i):
        psi, phi = float(q["psi"][i]), float(q["phi"][i])
        pal = unary_union([shift(rot(pallet(k), psi), A) for k in "AB"]).buffer(-0.2)
        near = pal.buffer(7.0)
        return pts(pal) + pts(unary_union([shift(rot(t, phi), W) for t in teeth()]).buffer(-0.2).intersection(near))

    def tips(i):
        return pts(unary_union([shift(rot(t, float(q["phi"][i])), W) for t in teeth()]).difference(circ(RR, W)).buffer(-0.2), 1.3)

    def ring(i):
        return pts(shift(rot(circ(ROUT - 0.2, (0, -CEN), 180).difference(circ(RIN + 0.2, (0, -CEN), 180)), float(q["psi"][i])), A), 1.7)
    al = lambda i: [m for k, m in {**statics(), **movers(i)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"두 팔레트와 거기 드는 이": bite_, "바퀴의 이": tips, "고리": ring}, al, list(range(0, NSTEP, NSTEP // 12)), EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="290-base.stl", label="받침(판과 벽과 진자 기둥이 한 몸)", count=1, make=lambda: flat_make(base_asm()), pose="뒤판에 닿는 넓은 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="290-cover.stl", label="덮개(둥근 살창)", count=1, make=lambda: flat_make(cover_asm().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 작은 발 두 개가 위로 가게 뽑아요(서포트 없이)"),
    dict(file="290-wheel.stl", label="탈진 바퀴(실 감개와 한 몸)", count=1, make=lambda: flat_make(wheel_local()), pose="이가 있는 넓은 면을 바닥에 놓고 감개가 위로 가게 뽑아요(서포트 없이)"),
    dict(file="290-frame.stl", label="고리 틀(고리와 두 팔레트와 긴 통이 한 몸)", count=1, make=lambda: flat_make(frame_local()), pose="고리를 바닥에 눕히고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="290-rod.stl", label="앞 막대(손잡이가 달림)", count=1, make=lambda: flat_make(rod_local()), pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="290-cup.stl", label="추 통(동전을 담아요)", count=1, make=lambda: flat_make(cup_local()), pose="바닥을 아래로 놓고 세워서 뽑아요(서포트 없이)"),
]
SK_H = 20                                             # 되감는 실 끝에 묶는 꼬치
SKEWERS = [
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(덮개와 받침을 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_W, count=1, use="바퀴 축 꼬치(바퀴가 이 둘레로 돌아요)", at=["받침 가운데"]),
    dict(len=SK_PIN, count=1, use="진자 꼬치(앞 막대와 고리 틀을 묶고 기둥에서 못 빠지게 막아요)", at=["앞 막대 허브"]),
    dict(len=SK_H, count=1, use="되감기 손잡이(되감는 실 끝에 묶어요)", at=["되감는 실 끝"]),
]
RINGS = {2: 0, 4: 0}
L_DRIVE, L_REW = 50, 50                               # 실 두 가닥의 길이 cm
BUY = [("면실(굵기 0.5 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{L_DRIVE} cm 2줄"), ("100원 동전", f"{COINS}개")]
WRAP = 211.0 + 360.0                                  # 처음에 추의 실이 감개에 감긴 각(매듭에서 떠나는 점까지)


def thread_need():
    """두 실에 드는 길이 cm(매듭과 묶는 몫 8 cm 를 더함): 추의 실, 되감는 실(다 풀렸을 때)"""
    p, q, a = thread_line()
    one = WRAP * DEG * R_EFF + math.dist(p, q) + a * DEG * LUG_R + (LUG_Y - LUG_R) - CUP_TOP - CUP_H + 2 * CUP_RI
    two = 110.0 * DEG * R_EFF + XO + 14.0 + FALL * TOOTH_MM
    return one / 10 + 8.0, two / 10 + 8.0


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
H1, H2 = [h for h in H_B if h[0] in "DEF"], [h for h in H_B if h[0] in "RQP"]
H_B = H1 + H2
SKEWERS[0]["at"] = list(H_B)

GUIDE = dict(
    principle="추가 실을 당겨 바퀴를 시계 방향으로 돌리려고 해요. 그런데 바퀴를 둘러싼 고리의 안쪽에 작은 턱이 두 개 있어요. 이 턱을 팔레트라고 해요. 오른쪽 팔레트와 왼쪽 팔레트가 바퀴의 이를 번갈아 막아요. "
              "고리는 진자에 달려 있어요. 진자를 오른쪽으로 밀면 고리도 오른쪽으로 가요. 그러면 오른쪽 팔레트가 이에서 빠지고, 왼쪽 팔레트가 이 사이로 들어가요. 풀려난 바퀴는 반 칸쯤 툭 돌아 왼쪽 팔레트에 걸려요. "
              "진자를 왼쪽으로 밀면 반대로 돼요. 그래서 진자가 한 번 갔다 올 때마다 바퀴가 꼭 이 하나만큼 돌아요. 이렇게 바퀴를 하나씩 놓아 주는 장치를 탈진기라고 해요. 추시계의 똑딱 소리는 탈진기가 이를 잡을 때 나요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {L_DRIVE} cm로 2줄 잘라요.",
        "바퀴의 감개 앞에 작은 웅덩이가 있어요. 웅덩이에서 감개의 앞쪽 홈과 뒤쪽 홈으로 구멍이 하나씩 나 있어요. 구멍마다 실을 1줄씩 꿰어요. 웅덩이 쪽 끝을 함께 묶고, 매듭을 두 번 더 지어 크게 만들어요. 당겨서 안 빠지면 잘된 거예요. 바퀴의 이 하나에는 둥근 구멍이 뚫려 있어요. 이 구멍 난 이를 눈금으로 써요.",
        f"받침을 책상에 눕혀요. 받침 가운데 구멍에 {SK_W} mm 꼬치 1개를 꽂아요. 고리 틀은 긴 통이 앞을 보게 위쪽 굵은 기둥에 끼워요. 바퀴는 감개가 앞을 보게 꼬치에 끼워요. 두 팔레트가 바퀴의 이 사이로 들어가야 해요.",
        "바퀴의 웅덩이가 오른쪽에 오게 해요. 앞쪽 홈의 실은 추를 다는 실이에요. 이 실을 홈의 아래, 왼쪽, 위로 돌려 한 바퀴 반쯤 감아요. 그다음 오른쪽 벽의 틈으로 빼서, 벽 밖으로 나온 팔의 홈에 걸쳐요. 뒤쪽 홈의 실은 되감는 실이에요. 이 실은 홈의 위로 돌려 왼쪽 벽의 틈으로 빼요.",
        f"덮개를 닫아요. 작은 발 두 개가 안쪽을 봐야 해요. 덮개와 받침을 함께 뒤판 앞면에 대요. {SK_B} mm 꼬치 {len(H1)}개를 덮개와 받침을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"{SK_B} mm 꼬치 {len(H2)}개를 {', '.join(H2)} 구멍에 똑같이 꽂아요. 덮개를 살짝 당겨 봐요. 흔들리지 않으면 잘된 거예요.",
        f"앞 막대를 고리 틀의 통에 끼워요. 손잡이가 아래로 가요. 앞 막대 위쪽 옆의 구멍에 {SK_PIN} mm 꼬치 1개를 끝까지 밀어 넣어요. 앞 막대를 당겨도 안 빠지고 좌우로 가볍게 흔들리면 잘된 거예요.",
        f"추 통에 100원 동전 {COINS}개를 넣어요. 오른쪽 실을 추 통의 두 구멍에 꿰어 묶어요. 추 통의 바닥이 뒤판의 9번 줄과 10번 줄 사이에 오게 해요. 왼쪽 실 끝에는 {SK_H} mm 꼬치 1개를 묶어요.",
        f"앞 막대의 손잡이를 잡고 좌우로 천천히 흔들어요. 멈출 때까지 갔다가 돌아와요. 조금만 흔들면 이가 안 넘어가요. 손잡이가 진자예요. 한 번 갔다 올 때마다 구멍 난 이가 한 칸씩 가요. 추가 바닥에 닿을 때까지 {FALL}번쯤 할 수 있어요. 다 내려오면 왼쪽 실을 살살 당긴 채로 손잡이를 흔들어요. 그러면 이가 하나씩 되감겨요.",
    ],
    ask=["진자를 한쪽으로만 밀면 바퀴는 이 한 칸을 다 가나요, 반 칸쯤만 가나요? 덮개의 곧은 살을 눈금으로 써 보세요. 바퀴 가까이에서는 곧은 살 2개가 이 한 칸이에요.",
         f"바퀴의 이는 {NT}개예요. 바퀴가 꼭 한 바퀴 돌려면 진자가 몇 번 갔다 와야 할까요?",
         "이 수가 8개였다면 어떻게 될까요? 두 팔레트는 바퀴의 양쪽에 마주 보고 있어요."],
    simplify=[
        "진자가 스스로 가지는 않아요. 손으로 흔들어요. 진짜 시계에서는 바퀴의 이가 팔레트를 살짝 밀어서 진자가 멈추지 않아요. 그러려면 닿는 면이 아주 매끄러워야 해요. 뽑은 플라스틱은 거칠어서, 이가 밀어 주는 힘보다 비벼져 잃는 힘이 더 커요.",
        "모델(책의 기계를 본뜬 3D 설계)에서는 바퀴 뒤의 태엽통이 바퀴를 돌려요. 여기서는 태엽 대신 동전을 담은 추와 실을 써요. 되감는 실도 하나 더 달았어요.",
        f"이 {NT}개, 고리와 두 팔레트와 진자 축의 자리는 모델과 같은 비예요. 흔들리는 각도 한쪽 {AMP:g}도로 같아요. 안 부러지게 이끝을 둥글리고, 고리의 바깥쪽을 2 mm 두껍게, 고리 위의 막대를 굵게 했어요.",
        "모델에서는 고리 아래의 추가 진자의 끝이에요. 여기서는 그 추가 덮개 속에 있어요. 그래서 덮개 앞에 짧은 손잡이 막대를 더 달았어요. 막대와 고리는 한 몸처럼 함께 움직여요.",
        "바퀴와 고리를 벽과 살창으로 둘러쌌어요. 이와 팔레트 사이에 손가락이 끼이지 않게 하려는 거예요. 살창 틈으로 꼬치 같은 것을 넣지 않아요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "바퀴의 이끝과 팔레트에 실오라기나 덩어리가 있으면 사포로 살짝 문질러요. 많이 깎지는 않아요. "
         "바퀴가 저절로 안 돌면 바퀴 구멍과 실이 지나는 홈을 봐요. 실이 벽에 비벼지지 않아야 해요. 그래도 안 돌면 동전을 1개만 더 넣어요. 더 많이 넣으면 추가 떨어질 때 손가락이 아파요. "
         "이가 걸려 있는 동안에도 바퀴가 앞뒤로 조금 움직여요. 고리가 비스듬히 흔들리면서 팔레트가 조금 오르내리기 때문이에요. 모델도 그래요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def small():
    return dict(need={m: hand_need(m) for m in X.MUS}, rew={m: rewind(m) for m in X.MUS}, drive=[(m, *drive(m)) for m in (0.3, 0.5, 0.77)], heavy=[drive(m, 1.3)[0] for m in (0.5, 0.77)], rate=swing_rate(),
                stress=stress_rows(), pull=pull(), nom=[limit(0.0, 0.0, (0.0, 0.0), s_) for s_ in (-1, 1)], run=[(m, *self_run(m)) for m in (0.2, 0.3, 0.5, 0.77)], grip=grip(), force=wheel_force(),
                least=min(float(np.hypot(*b[4])) for b in bites()), n=len(bites()), mass={k: mass(k)[0] / G9 for k in ("받침", "덮개", "바퀴", "고리 틀", "앞 막대", "추 통")})


def solid_():
    return dict(stops=stops(), wrong=wrong(), fing=finger(), loose=loose())


NMESH = 3
JOBS = ["fe_tooth('A')", "fe_tooth('B')", "fe_frame('A')", "fe_frame('B')", "fe_stop()", "fe_out()", "cover_fe()", "post_job()", *(f"mesh_job({k}, {NMESH})" for k in range(NMESH)), "cage()", "cage(False)", "cage(True, 3.75)", "small()", "solid_()", "over()", "order()", "seen()", *X.pinch_jobs("nip()", 1)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS)
    s, d, q = J["small()"], J["solid_()"], path0()
    b = [m.bounding_box() for k, m in statics().items() if k in ("받침", "덮개")] + [movers(i)[k].bounding_box() for i in (0, NSTEP // 2) for k in ("앞 막대", "추 통")]
    rows.add("자리: 꼬치가 뒤판 구멍에, 모든 것이 뒤판의 가로 폭 안과 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in H_B) and min(v[0] for v in b) >= K.BOARD_X[0] and max(v[3] for v in b) <= K.BOARD_X[1] and min(v[1] for v in b) >= K.BASE_TOP,
             f"바퀴 가운데 {W[0]:g}, {W[1]:g}, 진자 축 {A[0]:g}, {A[1]:.1f}. 받침 꼬치 {'·'.join(H_B)}. 가로 {min(v[0] for v in b):.1f}~{max(v[3] for v in b):.1f}, 받침의 위 끝은 뒤판보다 {YTOP - K.BOARD_Y[1]:.0f} mm 높음(뒤판 위 끝 {K.BOARD_Y[1]:g}). 뽑은 것의 무게 합 {sum(s['mass'].values()):.0f} g")
    go, bk, dr = q["go"], q["back"], q["drop"]
    rows.add(f"요점: 진자가 한 번 오갈 때 바퀴가 꼭 이 하나({PIT:.2f}도)를 시계 방향으로, 반 번마다 반 칸쯤 툭", abs(go - PIT) < 0.05 and q["phi"][-1] < q["phi"][0] and all(abs(v[0] - o) < 2.0 for v, o in zip(dr, OR_DROP)) and all(abs(abs(v[1]) - OR_REL) < 0.4 for v in dr),
             f"닿는 윤곽끼리 밀어 푼 것: 한 왕복에 {go:.2f}도, 툭 떨어짐 {dr[0][0]:.1f}·{dr[1][0]:.1f}도(이끝에서 {dr[0][0] * DEG * R:.0f} mm. 원본 {OR_DROP[0]:g}·{OR_DROP[1]:g}도), 놓는 때의 진자 각 {dr[0][1]:.1f}·{dr[1][1]:.1f}도(원본 {OR_REL:g}). 걸린 채 뒤로 간 각의 합 {sum(bk):.1f}도(원본 8.8). 이 {NT}개, 고리 안 반지름과 이끝 반지름의 비 {RIN / R:.3f}(원본 {OR_RIN / OR_RT:.3f}), 축 사이와 이끝 반지름의 비 {CEN / R:.3f}(원본 {OR_CD / OR_RT:.3f}). 흔들리는 각은 한쪽 {s['nom'][0]:.1f}도에서 벽에 닿아 멈춤")
    gr = s["grip"]
    rows.add("진자를 어느 자리에 두어도 바퀴가 풀려 달아나지 않음(두 팔레트 가운데 하나는 늘 이끝의 원 속에 0.9 mm 넘게, 곧 뽑기 오차 0.3 의 3배 넘게 들어 있음)", min(gr.values()) > 0.9, ", ".join(f"{k} 가장 얕을 때 {v:.2f} mm" for k, v in gr.items()))
    ms = [m for k in range(NMESH) for m in J[f"mesh_job({k}, {NMESH})"]]
    bad = [f"{m[0]}({'감기는 쪽' if m[1] > 0 else '풀리는 쪽'}) {m[3] if isinstance(m[3], str) else m[3][0]} {m[4]}" for m in ms if isinstance(m[3], str) or abs(m[3][0] - PIT) > 0.1 or isinstance(m[4], str) or abs(m[4] - PIT) > 0.1]
    good = [m for m in ms if not isinstance(m[3], str)]
    rows.add("윤곽이 둘레로 0.3 mm 크거나 작고(바퀴나 고리 틀만인 때도), 축 사이가 어긋나고, 축의 틈 끝까지 밀려도 안 끼고 안 달아나고 꼭 이 하나씩(추가 돌릴 때와 되감을 때)", not bad and len(good) == 2 * len(STATES),
             f"{len(STATES)}가지 어긋남을 저마다 두 쪽으로, 멈출 때까지 흔들 때와 3.2도까지만 흔들 때. 툭 떨어지는 각 {min(min(m[3][2]) for m in good):.0f}~{max(max(m[3][2]) for m in good):.0f}도, 흔들리는 각 {min(min(m[2]) for m in ms):.1f}~{max(max(m[2]) for m in ms):.1f}도" + ("" if not bad else ". 틀림: " + "; ".join(bad)))
    lk = [min(m[5] for m in good if m[1] == w) for w in (-1, 1)]
    rows.add(f"팔레트가 바퀴를 밀어 되돌리다 마찰로 잠기지 않음(잠기기 시작하는 마찰 계수 {X.LOCK_NEED:.2f} 이상)", min(lk) >= X.LOCK_NEED, f"모든 어긋남, 되돌리는 모든 자세에서 가장 작은 것: 추가 돌릴 때 {lk[0]:.2f}, 되감을 때 {lk[1]:.2f}(바퀴 축에도 같은 마찰)")
    dv = s["drive"]
    rows.add("추가 바퀴를 돌리는 힘이 막는 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", dv[1][1] >= 5.0 and dv[2][1] >= 1.1, f"추 {weight() / G9:.0f} g(동전 {COINS}개와 통), 바퀴 {s['mass']['바퀴']:.0f} g. 실이 팔의 둥근 끝에서 끌리는 것까지 쳐서 " + ", ".join(f"마찰 {m:g} 에서 {v:.1f}배" for m, v, _ in dv) + f". 바퀴가 1.3배 무거워도 {s['heavy'][0]:.1f}배·{s['heavy'][1]:.1f}배. 이를 놓은 뒤 다음 팔레트까지 {s['rate']:.2f}초. 걸린 이는 팔레트가 물러나는 대로 따라감(팔레트의 마찰은 이를 반지름 쪽으로만 끎)")
    rows.add("진자는 손으로 흔듦(추만으로는 스스로 가지 못함을 확인)", all(v[1] < 0 for v in s["run"]), "한 왕복에 이가 진자에 주는 일에서 팔레트의 마찰로 잃는 일을 뺀 것: " + ", ".join(f"마찰 {m:g} 에서 {v:.2f}" for m, v, _ in s["run"]) + " 밀리줄. 0 보다 작아 진자를 오히려 멈추므로 학생 글에 스스로 가지 않는다고 적음")
    rows.add("추가 바닥에 닿기까지 바퀴가 한 바퀴 돎, 두 실이 저마다 제 홈에 감김", FALL >= NT and ZS2 - ZS1 >= 2 * (RF - RD), f"이 하나에 추가 {TOOTH_MM:.1f} mm 내려옴, 내려올 길이 {CUP_TOP - CUP_LOW:.0f} mm 에 이 {FALL}개(바퀴 {FALL / NT:.0f}바퀴). 홈 깊이 {RF - RD:g} mm 에 실 두 겹")
    tn = thread_need()
    rows.add("실의 길이가 모자라지 않음", tn[0] <= L_DRIVE and tn[1] <= L_REW, f"매듭까지 쳐서 추의 실 {tn[0]:.0f} cm, 되감는 실 {tn[1]:.0f} cm 가 들고 {L_DRIVE} cm 씩 자름")
    rows.add(*X.hand_row({"손잡이(추의 당김과 1 뉴턴을 이기며 되튈 때)": {m: {"가장 센 자세": float(v)} for m, v in s["need"].items()}, "되감는 실(추와 1 뉴턴을 끌어 올릴 때)": {m: {"곧게": float(v)} for m, v in s["rew"].items()}}))
    top = max(cup_max(e_) for e_ in (0.0, 0.3, -0.3))
    e = (weight() + COIN_G * G9) * (top - CUP_LOW)    # 동전을 하나 더 넣고, 되감는 실로 팔에 닿을 때까지 올린 데서 떨어짐
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", math.sqrt(20.0 * e) < X.PINCH_LIM, f"동전을 하나 더 넣은 추({weight() / G9 + COIN_G:.0f} g)를 되감는 실로 팔에 닿을 때까지 올렸다가(밑면 높이 {top:.0f}) 실이 끊어져 바닥까지 떨어질 때의 에너지 {e:.0f} 밀리줄, 손가락 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e):.1f} 뉴턴. 돌아갈 때는 반 칸에 {TOOTH_MM / 2:.0f} mm 씩만 내려옴")
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 1)]), "손가락 끼임: 추 통과 받침의 벽·팔·바닥판(실을 10 뉴턴으로 당겨 팔에 닿을 때까지)")
    c, c0, c7 = J["cage()"], J["cage(False)"], J["cage(True, 3.75)"]
    rows.add("바퀴와 고리 틀에는 손가락이 아예 안 닿음(벽과 살창). 앞 막대는 평평한 덮개 앞에서만 움직이고 앞으로 나온 것이 없음", c[0] == 0 and c[1] == 0 and c7[0] == 0 and c7[1] == 0 and c0[0] > 0 and SK_B - K.BOARD_T <= ZC1 and SK_W <= ZC1,
             f"0.5 mm 칸으로 지름 10 손가락(살이 0.3 눌리고 틈이 0.6 넓게 뽑힌 것까지 쳐 지름 8.8)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 통 안 {c[1]}칸, 닿는 바퀴·고리 틀 {c[0]}칸. 다 눌린 가는 손가락(지름 7.5)도 통 안 {c7[1]}칸, 닿는 것 {c7[0]}칸. 덮개를 빼면 {c0[0]}칸이 닿으므로 셈이 살아 있음. 앞 막대와 덮개 사이는 늘 {ZR0 - ZC1:.1f} mm 로 좁아지지 않고, 꼬치 끝은 덮개 앞면보다 {ZC1 - SK_B + K.BOARD_T:.1f} mm 안")
    st = [*s["stress"], *((f"바퀴의 이({n_})", J[f"fe_tooth('{k}')"]) for k, n_ in (("A", "오른쪽"), ("B", "왼쪽"))), *((f"고리 틀과 팔레트({n_})", J[f"fe_frame('{k}')"]) for k, n_ in (("A", "오른쪽"), ("B", "왼쪽"))), ("고리 틀(벽에 닿은 채)", J["fe_stop()"]), ("고리 틀(손잡이를 당길 때 앞뒤로 휨)", J["fe_out()"]), *((f"진자 기둥의 {k}", v) for k, v in J["post_job()"].items())]
    rows.stress(st, note=f"바퀴를 1도마다 꼼짝 못 하게 붙들고 진자가 갈 수 있는 모든 자리에서 손잡이 끝(축에서 {LEND:g} mm)을 두 쪽으로 50 뉴턴으로 밀 때 닿는 {s['n']}자리의 이가 받는 힘 {s['least']:.0f}~{s['force']:.0f} 뉴턴(마찰 0.2) 가운데 가장 나쁜 것. 실·팔·벽도 50 뉴턴으로 밀고 당김")
    r = J["cover_fe()"]
    rows.stress([("덮개의 살", r)], name="덮개를 손끝으로 눌러도 안 부러짐", note=f"공통 판 셈으로 살 위의 나쁜 자리를 다 찾음. 벽에는 얹히기만 하고 꼬치가 붙듦. 휨 {r['defl']:.2f} mm")
    rows.pegs(s["pull"], len(H_B))
    v, who, n = J["over()"]
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"한 왕복의 {n}자세(이가 떨어지는 때를 넣음), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    lw, th, g1, g2, wz, nn, lm = d["loose"]
    rows.add("바퀴와 고리 틀이 틈만큼 앞뒤로 밀리고 기울어도 다른 것에 안 닿고 이와 팔레트가 앞뒤로 6 mm 넘게 겹침", lw[0] > 0.2 and min(g1, g2) > 0.2 and wz > 6.0, f"바퀴는 {lw[2]:.1f}도까지 기울고 가장 가까운 것 {lw[1]} {lw[0]:.2f} mm. 고리 틀은 {th:.1f}도까지 기울고(앞으로는 덮개의 두 발에, 뒤로는 앞 막대가 덮개에 닿아 멈춤) 받침의 바닥까지 {g1:.2f}, 덮개의 살까지 {g2:.1f} mm({nn}가지 기울기, 뒤로 {lm[0]:.2f}·앞으로 {lm[1]:.2f} mm 까지 밀린 자리). 이와 팔레트가 겹친 폭 {wz:.1f} mm(두께 {ZW1 - ZW0:g})")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v_[1] > 0.3 and v_[0] < 2.0 for v_ in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w:.1f} 세제곱 mm" for k, (p, w) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {v_:.0f}" for k, v_ in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 도는 반지름 18 mm 이상, 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상(평평한 덮개는 빼고)", LB >= 18 and fd >= 13.2 and ZK <= 60, f"진자 축에서 {LB:g} mm, 지름 {2 * BR:g}, 앞 끝 {ZK:g}. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm. 손가락 끝과 덮개 앞면 사이는 {ZK - X.FING_L - ZC1:.1f} mm 이지만 손잡이가 덮개를 따라 나란히 움직여 좁아지지 않음")
    X.seen_row(rows, J["seen()"])
    od = J["order()"]
    w = max(v_ for _, v_ in od)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    ring = OR_CD * U * math.sin(AMP * DEG)
    side = RIN - R - ring
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", CL > 0.6 and side > 0.6, f"진자 구멍과 기둥 반지름 틈 {CL:g}, 진자 통과 덮개 구멍 0.9, 고리 안쪽과 이끝 {side:.1f}, 바퀴와 받침·덮개의 앞뒤 틈 {ZW0 - ZB - 0.4:.1f}·{ZC0 - ZD:.1f} mm")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 뒤판 앞 60 mm 이내, 받침과 덮개를 모두 꿰뚫음", all(v_["len"] % 5 == 0 and v_["len"] >= 15 for v_ in SKEWERS) and SK_B - K.BOARD_T >= ZC0 + 4.5 and SK_W >= ZC0 + 4.5 and SK_PIN / 2 < HX and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 덮개 속으로 {SK_B - K.BOARD_T - ZC0:.1f} mm, 바퀴 축 꼬치는 {SK_W - ZC0:.1f} mm 들어감. 진자 꼬치는 앞 막대 허브 속에 다 들어감. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [v_ for u in BUY for v_ in u]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not bad and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == list(H_B) and 100.0 < CUP_TOP < 110.0
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC, THR = ("#c8a165", "#6b4f2a"), "#be123c"
PAL = {"받침": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "바퀴": ("#fb923c", "#9a3412"), "고리 틀": ("#93c5fd", "#1e40af"), "앞 막대": ("#86efac", "#15803d"), "추 통": ("#fde047", "#854d0e")}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def threads(i):
    """추의 실과 되감는 실(앞에서 본 줄)"""
    p, q, a = thread_line()
    c, y = (LUG_X - LUG_R, LUG_Y - LUG_R), cup_y(i) + CUP_H
    one = LineString([*[pol(RD, t, W) for t in range(340, int(a), -5)], p, q, *[pol(LUG_R, t, c) for t in range(int(a) - 5, -1, -5)], (LUG_X, y + LOOP), (LUG_X - CUP_RI, y - 4.0), (LUG_X + CUP_RI, y - 4.0), (LUG_X, y + LOOP)])
    two = LineString([*[pol(RD, t, W) for t in range(-20, 91, 5)], (-XO - 14.0, W[1] + RD), (-XO - 14.0, W[1] + RD - 8.0)])
    return [g.buffer(0.45) for g in (one, two)]


def handle():
    return sk(0, 0, 0, SK_H).rotate((0, 90, 0)).translate((-XO - 14.0 - SK_H / 2, W[1] + RD - 9.0, ZS1))


@lru_cache(None)
def front(i):
    """앞에서 본 윤곽들(뒤에 있는 것부터)"""
    d = {**statics(), **movers(i), "되감기 꼬치": handle()}
    ks = ["받침", "추 통", "바퀴 축 꼬치", "고리 틀", "바퀴", *(f"꼬치 {h}" for h in H_B), "되감기 꼬치", "덮개", "진자 꼬치", "앞 막대"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def swing_graph(f, x0, y0, w, h, psi, phi):
    """왕복 두 번 동안의 진자 각(위)과 바퀴가 시계 방향으로 돈 각(아래)"""
    gap, ch = 24, (h - 24) / 2
    for top, v, lo, hi, marks, col in ((y0, np.asarray(psi), -6.0, 6.0, ((-4, "왼쪽 4도"), (0, "0도"), (4, "오른쪽 4도")), "#1e40af"), (y0 + ch + gap, phi[0] - np.asarray(phi), -10.0, 110.0, ((0, "0"), (PIT, "이 1칸"), (2 * PIT, "이 2칸")), "#b45309")):
        y = lambda t: top + ch * (1 - (t - lo) / (hi - lo))                   # noqa: E731,B023
        f.raw(f'<rect x="{x0}" y="{top:.1f}" width="{w}" height="{ch:.1f}" fill="#ffffff"/>')
        for i in range(5):
            f.raw(f'<line x1="{x0 + i * w / 4:.1f}" y1="{top:.1f}" x2="{x0 + i * w / 4:.1f}" y2="{top + ch:.1f}" stroke="#cbd5e1"/>')
        for t, tx in marks:
            f.raw(f'<line x1="{x0}" y1="{y(t):.1f}" x2="{x0 + w}" y2="{y(t):.1f}" stroke="#cbd5e1"/>')
            f.text(x0 - 6, y(t) + 4, tx, "s", "end", px=True)
        f.raw('<polyline points="' + " ".join(f"{x0 + i * w / (len(v) - 1):.1f},{y(float(t)):.1f}" for i, t in enumerate(v)) + f'" fill="none" stroke="{col}" stroke-width="2.5"/>')


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)
        f.text(K.hole(f"{c}1")[0], K.BOARD_Y[0] - 4.0, c, "n")
    for j in range(1, K.ROWS + 1):
        f.text(K.BOARD_X[0] - 3.0, K.hole(f"A{j}")[1] - 1.2, str(j), "n", anchor="end")


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이(초록)를 흔들면 고리(파랑)의 두 팔레트가 바퀴(주황)의 이를 번갈아 놓고 잡아요", "s", "start", px=True)
    f.at(450, 800, 3.45)
    board(f)
    v = front(26)
    for k, (g, c) in v.items():
        f.path(g, *c, 0.9, 0.35 if k == "덮개" else 0.95)
        if k == "바퀴":
            for t in threads(26):
                f.path(t, THR, THR, 0.5)
    f.label(6.0, A[1] - LB, 128, 190, "진자의 손잡이", "start")
    f.label(47.0, 88.0, 128, 88, "고리 틀", "start")
    f.label(22.0, 62.0, 128, 60, "탈진 바퀴", "start")
    f.label(60.0, 14.0, 128, 24, "살창 덮개", "start")
    f.label(-XO - 14.0, W[1] + RD - 8.0, -100, 60, "되감는 실", "middle")
    f.label(LUG_X + 6.0, cup_y(26) + 10.0, 128, 122, "추 통", "start")
    f.text(960, 90, "덮개를 떼고 크게 본 모습", "t", "start", px=True)
    q = path0()
    for i, x, cap in ((0, 1070, "왼쪽 끝: 오른쪽 팔레트가 잡음"), (NSTEP // 2, 1290, "오른쪽 끝: 왼쪽 팔레트가 잡음")):
        f.at(x, 230 + W[1] * 1.75, 1.75)
        win = box(-62, 12, 62, 142)
        for g, c in ((frame_plan(), PAL["고리 틀"]), (wheel_plan(), PAL["바퀴"])):
            c0, a = (W, float(q["phi"][i])) if c is PAL["바퀴"] else (A, float(q["psi"][i]))
            f.path(shift(rot(g, a), c0).intersection(win), *c, 1.0, 0.95)
        f.text(x, 364, cap, "s", "middle", px=True)
    f.text(960, 410, "위는 진자의 각, 아래는 바퀴가 시계 방향으로 돈 각이에요", "t", "start", px=True)
    swing_graph(f, 1050, 430, 320, 330, np.concatenate([q["psi"], q["psi"][1:]]), np.concatenate([q["phi"], q["phi"][1:] - PIT]))
    f.text(1210, 782, "왕복 두 번", "s", "middle", px=True)
    K.notes(f, 816, ["● 진자가 한 번 오갈 때 바퀴는 꼭 이 하나만큼 가요.", "● 갈색 선이 곧게 선 데가 바퀴가 반 칸쯤 툭 도는 때예요.", "● 걸린 동안에는 바퀴가 앞뒤로 조금 움직여요."], x=960)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 960)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 6.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.0f}", *lines]):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    at = {"base": (250, 310, 2.3), "cover": (690, 310, 2.3), "frame": (1040, 320, 2.3), "wheel": (1280, 180, 2.4), "rod": (1280, 480, 2.4), "cup": (560, 720, 2.6)}
    more = {"base": ["굵은 기둥에 고리 틀을 끼워요"], "cover": ["살 사이 6 mm쯤이라 손가락이 안 들어가요"], "wheel": [f"이 {NT}개, 이끝 지름 {2 * R:.1f}, 감개 지름 {2 * RD:g}"], "frame": [f"고리 안지름 {2 * RIN:.1f}, 통 구멍 지름 {2 * (PR + CL):.1f}"], "rod": [f"축에서 손잡이까지 {LB:g}"], "cup": [f"100원 동전 {COINS}개가 들어가요"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 870, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "준비물: " + ", ".join(f"{a.split('(')[0]} {b}" for a, b in BUY) + ".",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T, th = front(0), GUIDE["steps"], threads(0)
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, whl, cov, rod, cup = only("받침"), only("고리 틀", "바퀴", "바퀴 축 꼬치"), only("덮개"), only("앞 막대", "진자 꼬치"), only("추 통", "되감기 꼬치")
    all_ = base + whl + th + rod
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=only("바퀴") + th),
        dict(cap=T[2], new=whl, old=base),
        dict(cap=T[3], new=th, old=base + whl, arrows=[(20, 122, 52, 148), (-40, W[1] + RD + 6, -68, W[1] + RD + 6)]),
        dict(cap=T[4], new=cov, old=base + whl, sk=H1, stack=[("뒤판", K.BOARD_T, "board"), ("받침", ZB, "new"), ("받침의 벽", ZC0 - ZB, "new"), ("덮개", ZC1 - ZC0, "new")], stack_title="받침 꼬치 옆모습"),
        dict(cap=T[5], old=base + whl + cov, sk=H2, sk_old=H1),
        dict(cap=T[6], new=rod, old=base + whl + cov, sk_old=list(H_B)),
        dict(cap=T[7], new=cup, old=all_, sk_old=list(H_B)),
        dict(cap=T[8], old=all_ + cup, sk_old=list(H_B), arrows=[(14, 134, 32, 136), (-14, 134, -32, 136), (LUG_X, 95, LUG_X, 72)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=460,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 받침의 위 끝은 뒤판보다 높아서 그림에서 잘려 보여요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def cord(pts, r=0.6):
    """점들을 잇는 실"""
    out = [mf.Manifold.batch_hull([mf.Manifold.sphere(r, 10).translate(tuple(map(float, p))) for p in (a, b)]) for a, b in zip(pts, pts[1:])]
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


def cords(cup=True):
    p, q, a = thread_line()
    c, y = (LUG_X - LUG_R, LUG_Y - LUG_R), cup_y(0) + CUP_H
    z = lambda g, h: [(*v, h) for v in g]                                     # noqa: E731
    r = RD + 0.7
    one = z([pol(r, t, W) for t in range(340, int(a), -10)] + [pol(r, a, W), q] + [pol(LUG_R + 0.7, t, c) for t in range(int(a) - 10, -1, -10)] + [(LUG_X + 0.7, y + LOOP)], ZS2)
    two = z([pol(r, t, W) for t in range(-20, 91, 10)] + [(-XO - 14.0, W[1] + r)] + ([(-XO - 14.0, W[1] + RD - 6.0)] if cup else []), ZS1)
    ring = z([(LUG_X, y + LOOP), (LUG_X - CUP_RO - 0.8, y - 4.0), (LUG_X, y + LOOP), (LUG_X + CUP_RO + 0.8, y - 4.0)], ZS2)
    return cord(one), cord(two), cord(ring)


def coins():
    return K.prism(circ(12.0), CUP_F, CUP_F + 1.8 * COINS).rotate((-90, 0, 0)).translate((LUG_X, cup_y(0), ZS2))


def steps3d():
    T, mv, st = GUIDE["steps"], movers(0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    one, two, ring = cords()
    return dict(turn=0, view=dict(az=-24, el=16), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("wheel", mv["바퀴"]), dict(kind="buy", label=f"면실 {L_DRIVE} cm(추의 실)", solid=one), dict(kind="buy", label=f"면실 {L_REW} cm(되감는 실)", solid=two)]),
        dict(text=T[2], add=[pr("base", st["받침"]), s_(SK_W, "받침 가운데", st["바퀴 축 꼬치"]), pr("frame", mv["고리 틀"])]),
        dict(text=T[3], add=[]),
        dict(text=T[4], add=[pr("cover", st["덮개"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1)]),
        dict(text=T[5], add=[s_(SK_B, h, st[f"꼬치 {h}"]) for h in H2]),
        dict(text=T[6], add=[pr("rod", mv["앞 막대"]), s_(SK_PIN, "앞 막대 허브", mv["진자 꼬치"])]),
        dict(text=T[7], add=[pr("cup", mv["추 통"]), dict(kind="buy", label=f"100원 동전 {COINS}개", solid=coins()), dict(kind="buy", label="추 통에 묶은 실", solid=ring), s_(SK_H, "되감는 실 끝", handle())]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
