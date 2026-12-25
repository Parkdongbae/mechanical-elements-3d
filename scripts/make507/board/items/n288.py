# 288 되튐 탈진기(시계) — 출력만으로 만들기
# 닻을 진자처럼 흔들면 추가 돌리려는 바퀴가 이 하나씩 놓여난다. 두 팔레트의 잠금면이 닻 축을 가운데로 한 원이 아니라 34도 비스듬한 평면이라, 이가 잡힌 뒤 닻이 더 가면 바퀴가 살짝 뒤로 돈다(되튐).
# 원본(src/mm507/models/m288.ts, kit/k288.ts, docs/mm507-sheets/288.md)과 다르게 한 것(까닭은 GUIDE.simplify): 진자가 제힘으로 가지 않고 손으로 흔듦, 태엽통 대신 추와 실, 팔레트와 이끝의 두께(뽑기 오차를 견디게 떨어지는 틈을 넓힘),
#   잠그는 자리를 1.35도 깊게, 닻이 흔들리는 각 4 → 4.9도, 축 사이를 이끝 반지름의 1.414 → 1.425배, 짧은 진자, 살창 덮개.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각과 닻 각은 반시계가 +.
import inspect
import itertools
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

NO = 288
NAME = "되튐 탈진기"
MODEL = "m288"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k289.ts·k288.ts) ═════════════════
NT, PIT = 30, 12.0                                    # 이 수, 이 하나의 각
OR_ANG, OR_LIFT, OR_SLOPE, OR_AMP = 45.5, 2.0, 34.0, 4.0      # 팔레트의 자리(닻 축에서, 충격면의 가운데), 충격면이 걸친 각, 잠금면의 기울기, 흔들리는 각
OR_RATIO = math.sqrt(2)                               # 축 사이 / 이끝 반지름
OR_RECOIL = (1.56, 1.91)                              # 되튐(왼쪽, 오른쪽 팔레트)

# ═════════════════ 바퀴와 닻 ═════════════════
R, TW, TIN = 66.0, 1.6, 11.0                          # 이끝 반지름, 이끝의 두께(끝은 반지름 0.8 로 둥긂), 이 높이
T_F, T_B = 2.0, 8.0                                   # 이 앞면과 등면의 뿌리가 이끝보다 뒤처진 각
W = (0.0, 74.83) 
DC = 0.7                                              # 축 사이를 원본 비보다 늘린 양
CEN = R * OR_RATIO + DC
A = (0.0, W[1] + CEN)
LOCK = 1.35                                           # 잠금 자리를 원본보다 깊게 한 각
PW = 1.8                                              # 팔레트 끝의 두께(닻 축에서 잰 반지름 폭)
AMP = 4.9                                             # 멈춤까지 흔들리는 각(한쪽)
RIM = R - 10.5                                        # 바퀴 테의 바깥 반지름(이뿌리)
WIN0, WIN1 = 27.0, 45.0                               # 바퀴 창의 반지름 둘
RD, RF = 20.6, 23.0                                   # 실이 감기는 홈 바닥, 감개 턱의 반지름
BACK = (1.8, 2.5)                                     # 되튐(왼쪽, 오른쪽 팔레트). 학생 글에 쓰고 검사에서 셈한 값과 맞대 봄

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB, ZDIG = 5.5, 1.7                                   # 받침판 두께, 바퀴와 닻 뒤에서 파낸 깊이
ZW0, ZW1 = 6.3, 17.5                                  # 바퀴와 닻
ZS, ZD = 20.0, 23.2                                   # 실의 앞뒤 자리, 감개의 앞면
ZC0, ZC1 = 23.6, 31.6                                 # 덮개
ZR0, ZR1, ZH1, ZK = 32.4, 43.2, 43.2, 60.0            # 진자: 뒷면, 막대 앞면, 허브 앞면, 손잡이 추 앞면
ZT = 43.0                                             # 닻 통의 앞 끝
ZP, ZF = 16.7, 23.1                                   # 기둥의 앞 끝, 닻 턱의 앞면(덮개 뒤에 걸려 앞으로 못 빠짐)
ZQ = 37.1                                             # 닻 꼬치의 앞뒤 자리

# ═════════════════ 닻 기둥과 통 ═════════════════
PR, CL = 12.0, 0.62                                   # 기둥 반지름, 닻 구멍과의 틈(한쪽: 둘이 0.3 씩 크게 뽑혀도 돎)
TR, TF_, HUB = 20.4, 12.9, 23.6                                  # 닻 통의 바깥 반지름, 양옆 납작한 면까지
HC = TR + 0.55                                        # 덮개 구멍의 반지름(닻 통의 앞쪽을 받침. 틈 0.63)
PIN_Y, SK_PIN = 10.6, 40                   # 닻 꼬치가 축에서 비켜난 거리, 기둥 홈의 바닥 반지름, 길이
HR, HX = 25.5, 20.3                                             # 진자 허브의 바깥 반지름
ROD_W, LB, BR = 18.0, 40.0, 10.0                      # 진자 막대의 폭, 손잡이 추까지의 길이, 손잡이 추의 반지름
LEND = LB + BR                                        # 닻 축에서 진자 끝까지

# ═════════════════ 받침과 덮개 ═════════════════
XI, XO, YB = 67.6, 75.0, 8.3                          # 벽 안쪽, 바깥쪽, 아래 끝
WALL_T = 3.0
H_B = [*(f"D{j}" for j in (1, 4, 9, 10, 14)), *(f"R{j}" for j in (1, 3, 4, 10, 14)), "E15", "F15", "P15", "Q15"]      # 오른쪽 9번 줄은 되감는 실이 지나가 비움
SK_B, SK_W = 35, 30                                   # 받침 꼬치, 바퀴 축 꼬치
LUG_X, LUG_R, LUG_Y = -95.0, 6.0, 139.0               # 실이 넘어가는 팔: 실이 내려오는 자리, 둥근 끝, 팔 윗면의 높이
LUG_B = 122.0                                         # 팔의 밑면
BAR, GAP, TIE, GX, WR = 2.6, 6.2, 2.6, 15.6, 1.5               # 덮개의 가로 살 폭과 틈, 세로 살 폭과 틈, 창 모서리의 둥글림

EYE = X.model_eye((0.0, 1.8, 5.2), (0.0, 1.8, 0.0), (0.0, W[1] + 0.08 * R / 0.85, (ZW0 + ZW1) / 2), R / 0.85)      # 원본을 처음 볼 때의 눈(바퀴 크기에 맞춘 배율)

# ═════════════════ 추 ═════════════════
COINS, COIN_G = 10, 5.42                              # 100원 동전 수, 하나의 g
CUP_RI, CUP_RO, CUP_F, CUP_H = 12.6, 14.8, 2.4, 27.0  # 추 통의 안 반지름, 바깥 반지름, 바닥, 높이
LOOP = 8.0                                            # 추 통 위로 실이 모이는 높이


# ═════════════════ 도우미 ═════════════════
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


def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


# ═════════════════ 바퀴 윤곽(바퀴 축이 원점) ═════════════════
def tooth():
    """이 하나: 앞면의 맨 끝이 90도 자리"""
    rt, rr = TW / 2, R - TIN
    f, b = pol(rr, 90 - T_F), pol(rr, 90 - T_B)
    return unary_union([circ(rt, (rt, R - rt)), circ(1.9, (f[0] + 1.6, f[1])), circ(1.9, (b[0] - 1.6, b[1]))]).convex_hull


@lru_cache(None)
def teeth(e=0.0):
    t = tooth().buffer(e, 24) if e else tooth()
    return [rot(t, PIT * k) for k in range(NT)]


@lru_cache(None)
def wheel_plan():
    g = unary_union([circ(RIM, n=360), *teeth()])
    g = X.fillet(g, 1.5).difference(circ(K.TURN_D / 2, n=64))
    for j in range(4):
        a = np.radians(np.linspace(90 * j + 12, 90 * j + 78, 40))
        s = Polygon([(WIN1 * math.cos(t), WIN1 * math.sin(t)) for t in a] + [(WIN0 * math.cos(t), WIN0 * math.sin(t)) for t in a[::-1]])
        g = g.difference(s.buffer(-3.0).buffer(3.0, 16))
    return g.simplify(0.004)


# ═════════════════ 닻 윤곽(닻 축이 원점, 닻이 가운데 있을 때) ═════════════════
def _face(p, th, slope, side, L):
    """점 p(각 th)에서 닻 축을 가운데로 한 원의 접선을 따라 위로, 바깥(side 1)이나 안쪽(빼기 1)으로 slope 도 벌어지며 L 간 점"""
    o = 1.0 if th > -90 else -1.0
    t, n = o * np.array([-math.sin(th * DEG), math.cos(th * DEG)]), np.array(pol(1.0, th))
    return tuple(np.array(p) + (t * math.cos(slope * DEG) + side * n * math.sin(slope * DEG)) * L)


@lru_cache(None)
def pallet(which, e=0.0):
    """팔레트 하나. K(오른쪽): 바깥면이 잠금면, H(왼쪽): 안쪽 면이 잠금면. 끝의 비탈이 충격면. 돌려줌 (윤곽, 탈출 모서리, 잠금 모서리, 잠금면의 위 끝)"""
    s, ri, ro, L = (1.0 if which == "K" else -1.0), R - PW / 2, R + PW / 2, 10.0
    ae = -OR_ANG - OR_LIFT / 2 - LOCK
    ang = (lambda a: a if s > 0 else -180.0 - a)
    rl, re_ = (ro, ri) if s > 0 else (ri, ro)
    E, Lk = pol(re_, ang(ae)), pol(rl, ang(ae + OR_LIFT))
    F = _face(Lk, ang(ae + OR_LIFT), OR_SLOPE, s, L)
    back = [pol(re_, ang(a)) for a in np.linspace(ae + OR_LIFT + 14.0, ae, 30)]
    g = Polygon([*back, Lk, F]).buffer(0)
    g = g.buffer(-0.5).buffer(0.5, 16)
    return (g.buffer(e, 16) if e else g), E, Lk, F


FIL = 5.0                                             # 닻의 오목한 모서리(팔과 팔레트 사이)의 둥글림
ARM_A, ARM_R, ARM_W = -29.0, 63.0, 15.0               # 닻 팔의 각, 길이, 폭


@lru_cache(None)
def anchor_plan():
    """닻(팔 둘과 팔레트 둘과 허브가 한 몸), 기둥 구멍은 안 뺌"""
    arms = [LineString([(0, 0), pol(ARM_R, a)]).buffer(ARM_W / 2, 32) for a in (ARM_A, -180 - ARM_A)]
    raw = unary_union([circ(HUB), *arms, pallet("K")[0], pallet("H")[0]])
    root = unary_union([circ(HUB), *arms]).buffer(6.0, 24).buffer(-6.0, 24).intersection(circ(34.0))      # 팔 뿌리는 더 크게
    raw = unary_union([raw, root])
    g = raw.buffer(3.0, 16).buffer(-3.0, 16).union(raw.buffer(FIL, 24).buffer(-FIL, 24).difference(circ(50.0)))      # 오목한 모서리를 둥글게 메움(팔레트 쪽은 더 크게)
    keep = unary_union([circ(R + PW, n=360).difference(circ(R - PW, n=360)).intersection(box(-99, -99, 99, pol(R, -OR_ANG + 5.5)[1]))])
    return big(unary_union([raw, g.difference(keep.buffer(0.3))]).buffer(0.01).buffer(-0.01)).simplify(0.004)


# ═════════════════ 물려 가는 길(닿는 윤곽끼리 실제로 밀어 풂) ═════════════════
class Mesh2:
    """이와 팔레트의 윤곽이 저마다 둘레로 e 통통하고 닻 축이 바퀴 축에서 d 만큼 어긋났을 때의 물림. 바퀴 각 0 은 이 하나의 앞면이 곧게 위를 보는 자리"""

    def __init__(self, e=0.0, d=(0.0, 0.0), ea=None):
        self.t, self.d = teeth(e), d
        g = anchor_plan().buffer(e if ea is None else ea)
        self.p = [big(g.intersection(b)) for b in (box(30, -99, 99, -22), box(-99, -99, -30, -22))]      # 팔레트와 팔의 끝(실제 윤곽)

    def at(self, psi):
        out = []
        for g in self.p:
            q = shift(rot(g, psi), (self.d[0], CEN + self.d[1]))
            out.append((q, math.degrees(math.atan2(q.centroid.y, q.centroid.x)) - 90))
        return out

    def hit(self, phi, at):
        for q, a in at:
            h, k0 = rot(q, -phi), round((a - phi) / PIT)
            for k in range(k0 - 2, k0 + 4):
                if self.t[k % NT].intersects(h) and self.t[k % NT].intersection(h).area > 1e-7:
                    return True
        return False

    def drive(self, psis, phi=None, way=1):
        """닻 각이 psis 를 차례로 지나는 동안의 바퀴 각들. 바퀴는 way 쪽으로 늘 밀리다가 팔레트에 닿으면 멈추고, 팔레트가 밀면 물러남. 끼거나 풀려 달아나면 (까닭, 그때까지)"""
        out = []
        if phi is None:
            a = self.at(psis[0])
            phi = next((float(u) for u in np.arange(0.0, PIT, 0.05) if not self.hit(u, a)), None)
            if phi is None:
                return "들어갈 틈이 없음", out
        for psi in psis:
            a = self.at(psi)
            if self.hit(phi, a):
                s, step = -way, 0.05
                hi = next((k * step for k in range(1, 100) if not self.hit(phi + s * k * step, a)), None)
                if hi is None:
                    return f"닻 {psi:.1f}도에서 낌", out
                lo = hi - step
                for _ in range(11):
                    m = (lo + hi) / 2
                    lo, hi = (m, hi) if self.hit(phi + s * m, a) else (lo, m)
                phi += s * hi
            else:
                k = 1
                while not self.hit(phi + way * 0.1 * k, a):
                    k += 1
                    if k > 130:
                        return f"닻 {psi:.1f}도에서 풀려 달아남", out
                lo, hi = 0.1 * (k - 1), 0.1 * k
                for _ in range(11):
                    m = (lo + hi) / 2
                    lo, hi = (lo, m) if self.hit(phi + way * m, a) else (m, hi)
                phi += way * lo
            out.append(phi)
        return "", out


def sway(lo, hi, n=2, step=0.2):
    """닻을 lo 에서 hi 까지 n 번 왕복"""
    up = np.linspace(lo, hi, int(round((hi - lo) / step)) + 1)
    return np.concatenate([np.concatenate([up[:-1], up[:0:-1]]) for _ in range(n)] + [[lo]])


def lap(e=0.0, d=(0.0, 0.0), amp=(AMP, AMP), way=1, step=0.2, ea=None):
    """왕복 두 번 가운데 뒤 한 번: dict(나아간 각, 되튐 둘(오른쪽으로 갈 때 왼쪽 팔레트, 왼쪽으로 갈 때 오른쪽 팔레트), 떨어지는 각 둘, 닻 각과 바퀴 각). 안 되면 까닭 글"""
    ps = sway(-amp[0], amp[1], 2, step)
    why, f = Mesh2(e, d, ea).drive(ps, way=way)
    if why:
        return why
    n = (len(ps) - 1) // 2
    p, q = ps[n:], np.array(f[n:]) * way
    s, h = np.diff(q), n // 2
    drop = [(float(s[i].max()), float(p[i][s[i].argmax()])) for i in (slice(0, h), slice(h, n))]
    return dict(go=float(q[-1] - q[0]), back=tuple(float(-np.minimum(v, 0).sum()) for v in (s[:h], s[h:])), drop=drop, psi=p, phi=np.array(f[n:]))


# ═════════════════ 50 뉴턴: 바퀴가 꼼짝 않을 때 진자 끝을 밀면 ═════════════════
def bite(which, psi, phi, way, mu=0.2, F=X.HOLD):
    """바퀴가 꼼짝 않고 이가 팔레트에 닿은 채 진자 끝을 F 로 way 쪽(닻이 도는 쪽)으로 밀 때: (닿는 자리(바퀴 축에서), 이가 받는 힘, 이의 번호). 마찰은 팔레트가 미끄러지는 것을 막는 쪽(작을수록 힘이 큼)"""
    g = shift(rot(pallet(which)[0], psi), (0.0, CEN))
    k, t = min(((k, rot(teeth()[k], phi)) for k in range(NT)), key=lambda q: q[1].distance(g))
    a, b = (np.array(q.coords[0]) for q in nearest_points(g, t))
    c = (a + b) / 2
    r = c - np.array([0.0, CEN])
    v = way * np.array([-r[1], r[0]]) / np.hypot(*r)      # 팔레트가 가는 쪽
    tip = np.array(rot(Point(TW / 2, R - TW / 2), PIT * k + phi).coords[0])
    n = (tip - c) / np.hypot(*(tip - c))              # 팔레트가 이를 미는 쪽(둥근 이끝의 가운데로)
    s = v - (v @ n) * n
    s = s / max(np.hypot(*s), 1e-9)
    if v @ n <= 0:
        return c, np.zeros(2), k
    N = F * LEND / np.hypot(*r) / (v @ n + mu * (v @ s))
    return c, N * (n + mu * s), k


@lru_cache(None)
def bites():
    """한 왕복에서 닿은 팔레트가 이를 되미는 자세들 가운데 이의 뿌리를 가장 세게 젖히는 것: {팔레트: (닻 각, 바퀴 각, 자리, 힘, 이)}"""
    q, out = lap(), {}
    for i, (psi, phi) in enumerate(zip(q["psi"], q["phi"])):
        for w in "KH":
            way = -1 if w == "K" else 1
            c, f, k = bite(w, psi, phi, way)
            if shift(rot(pallet(w)[0], psi), (0.0, CEN)).distance(rot(teeth()[k], phi)) > 0.02:
                continue
            root = np.array(pol(R - 7.0, 90 + PIT * k + phi - 5.0 * 0.7))
            m = abs((c - root)[0] * f[1] - (c - root)[1] * f[0])
            if w not in out or m > out[w][0]:
                out[w] = (m, psi, phi, c, f, k)
    return {w: v[1:] for w, v in out.items()}


def fe_tooth(w):
    psi, phi, c, f, k = bites()[w]
    a = -(PIT * k + phi)
    g = wheel_plan().intersection(Polygon([(0, 0), pol(120, 90 - 21), pol(120, 90 + 16)])).difference(circ(WIN1 + 0.5))      # 이 셋쯤(더 넓게 잘라도 값이 같음)
    p, q = rot(Point(*c), a).coords[0], rot(Point(*f), a).coords[0]
    return X.plane_fe(big(g), [("edge", p, q, 0.8)], [(circ(WIN1 + 1.5), 1, 1)], ZW1 - ZW0, near=1.0, h=0.533)


def fe_anchor(w):
    """닻: 팔레트가 이를 누르는 힘의 되받음. 기둥 구멍 둘레를 붙듦"""
    psi, phi, c, f, k = bites()[w]
    p, q = rot(Point(c[0], c[1] - CEN), -psi).coords[0], rot(Point(*(-f)), -psi).coords[0]
    g = anchor_plan().difference(circ(PR + CL)).intersection(box(-19, -99, 99, 99) if w == "K" else box(-99, -99, 19, 99))      # 힘을 안 받는 반대쪽 팔은 뺌(값이 같음)
    return X.plane_fe(big(g), [("edge", p, q, 0.8)], [(circ(PR + CL + 1.0), 1, 1)], ZW1 - ZW0, near=1.0, h=1.18)


# ═════════════════ 입체(조립 좌표) ═════════════════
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


KNOT_A, KNOT_R = 216.0, 11.5                            # 실을 묶는 구멍의 각(바퀴에서), 매듭 자리의 반지름


@lru_cache(None)
def wheel_local():
    """바퀴 축이 원점, 앞뒤는 조립한 그대로"""
    h = RF - RD
    m = K.prism(wheel_plan(), ZW0, ZW1)
    m = m + lathe([(1.0, ZW1 - 1.0), (RF, ZW1 - 1.0), (RF, ZS - h), (RD, ZS), (RF, ZS + h), (RF, ZD), (1.0, ZD)])
    m = m - K.prism(circ(K.TURN_D / 2, n=64), 0, 60) - K.prism(circ(3.6, pol(KNOT_R, KNOT_A)), ZS - 3.0, 60)
    m = m - lathe([(14.0, ZW0 - 1), (14.0, ZW0), (18.0, ZW0 + 4.0), (22.0, ZW0), (22.0, ZW0 - 1)])      # 받침의 둥근 턱이 드는 홈(뒤집으면 턱에 걸려 덮개가 안 닫힘)
    d = Polygon([(-1.5, 0), (0, -1.5), (1.5, 0), (0, 1.5)])
    return m - along_x(d, KNOT_R, RF + 1, (0, 0, ZS + 0.13)).rotate((0, 0, KNOT_A))


def wheel_asm(phi):
    return wheel_local().rotate((0, 0, phi)).translate((W[0], W[1], 0))


def tube_sec(e=0.0):
    """닻 통의 앞쪽 단면: 양옆이 납작함"""
    return circ(TR - 0.11 + e).intersection(box(-TF_ - e, -99, TF_ + e, 99))


@lru_cache(None)
def anchor_local():
    m = K.prism(anchor_plan(), ZW0, ZW1) + K.prism(circ(HUB - 0.03), ZW1 - 0.1, ZF) + K.prism(circ(TR - 0.08), ZF - 0.1, ZR0 - 0.3) + K.prism(tube_sec(), ZR0 - 0.4, ZT)
    b = PR + CL
    m = m - lathe([(0, ZW0 - 1), (b + 5.0, ZW0 - 1), (b + 4.0, ZW0), (b, ZW0 + 4.0), (b, ZP + 0.8), (0.0, ZP + 0.8 + b)])      # 구멍의 천장은 45도 고깔
    return m - along_x(tear(K.FIT_D / 2), -40, 40, (0, PIN_Y, ZQ))


@lru_cache(None)
def rod_local():
    g = unary_union([circ(HR).intersection(box(-HX, -99, HX, 99)), LineString([(0, 0), (0, -LB)]).buffer(ROD_W / 2, cap_style=2)])
    g = X.fillet(g, 5.0)
    m = K.prism(g, ZR0, ZR1) + K.prism(circ(BR, (0, -LB)), ZR0, ZK)
    m = m - K.prism(tube_sec(0.15), 0, 60)
    return m - along_x(tear(K.FIT_D / 2), -40, 40, (0, PIN_Y, ZQ))


def pin_local():
    return along_x(circ(K.SKEWER_D / 2, n=32), -SK_PIN / 2, SK_PIN / 2, (0, PIN_Y, ZQ))


def swing(m, psi, d=(0.0, 0.0, 0.0)):
    return m.rotate((0, 0, psi)).translate((A[0] + d[0], A[1] + d[1], d[2]))


POST = [*((PR + 4.0 - 4.0 * math.sin(t * DEG), ZB + 4.0 - 4.0 * math.cos(t * DEG)) for t in range(0, 91, 6)), (PR, ZP - 1.0), (PR - 1.0, ZP)]      # 뿌리는 반지름 4 로 둥긂
YTOP = A[1] + 28.8                                    # 받침의 위 끝(뒤판보다 25 mm 높음)
OUTLINE = Polygon([(-XO, YB), (XO, YB), (XO, 166.0), (42.0, YTOP), (-42.0, YTOP), (-XO, 166.0)])


@lru_cache(None)
def thread_line():
    """실이 감개 홈의 위쪽에서 왼쪽 팔의 둥근 끝까지 곧게 가는 길: (감개에서 떠나는 점, 팔에 닿는 점, 그 길의 법선 각)"""
    c = np.array([LUG_X + LUG_R, LUG_Y - LUG_R])
    d = c - np.array(W)
    a = math.degrees(math.atan2(d[1], d[0]) - math.acos((RD - LUG_R) / np.hypot(*d)))
    return pol(RD, a, W), pol(LUG_R, a, tuple(c)), a


@lru_cache(None)
def room():
    """바퀴와 닻이 움직이는 방(벽 안쪽)의 평면"""
    pegs = unary_union([circ(4.8, K.hole(h)) for h in H_B])
    arm = LineString([(0, 0), pol(ARM_R, ARM_A)]).buffer(ARM_W / 2, 32)
    q = unary_union([rot(arm, float(t)) for t in np.linspace(-AMP, AMP, 24)] + [rot(arm.difference(circ(59.0)), AMP).buffer(1.0)])
    sec = Polygon([(0, 0), *[pol(58.0, a) for a in np.linspace(-34, 16, 30)]]).difference(circ(36.0)).difference(q)
    sec = sec.buffer(-0.8).buffer(0.8, 16)
    stop = unary_union([shift(s, A) for s in (sec, affinity.scale(sec, -1, 1, origin=(0, 0)))])
    m = lap()
    sweep = unary_union([shift(rot(anchor_plan(), float(t)), A) for t in np.linspace(-AMP, AMP, 9)]).buffer(1.6)
    free = unary_union([circ(R + 1.6, W, 360), sweep.difference(stop.buffer(1.7))])
    g = OUTLINE.buffer(-WALL_T).difference(unary_union([pegs, stop]))
    assert m
    q = big(unary_union([g, free.intersection(OUTLINE.buffer(5))]).difference(stop).buffer(-0.6).buffer(0.6))
    wall = OUTLINE.difference(q)
    q = OUTLINE.buffer(5).difference(wall.buffer(-1.05).buffer(1.05)).intersection(unary_union([q.buffer(3.0), circ(R + 3, W)]))
    return big(q.buffer(-0.02).buffer(0.02)).simplify(0.004)      # 2.1 mm 보다 얇은 벽은 없앰


def dial():
    """이끝이 바늘이 되는 눈금: 왼쪽 아래 귀퉁이의 턱에 3도마다 홈"""
    g = OUTLINE.buffer(-0.5).intersection(Polygon([W, pol(140, 211, W), pol(140, 243, W)])).difference(circ(R + 2.1, W, 360)).buffer(-1.0).buffer(1.0)
    m = K.prism(g, ZB - 0.1, ZW1 - 1.0)
    for k in range(9):
        a = 214.0 + 3.0 * k
        m = m - K.prism(LineString([pol(R - 2, a, W), pol(R + (9.0 if k % 4 == 0 else 5.5), a, W)]).buffer(0.55), ZW1 - 1.8, 60)
    return m


def slot_l():
    """왼쪽 벽을 실이 지나는 틈(앞이 트여 있어 실을 앞에서 넣음)"""
    p, q, _ = thread_line()
    return LineString([p, q]).buffer(1.6).intersection(box(-XO - 0.1, 0, -40, 200))


@lru_cache(None)
def lug_asm():
    """왼쪽 벽 밖으로 나온 팔: 실이 45도 홈에 앉아 둥근 끝을 넘어 곧게 내려감"""
    c, h = (LUG_X + LUG_R, LUG_Y - LUG_R), 2.4
    p, q, a = thread_line()

    def body(r):                                      # 실의 길에서 r 만큼 바깥까지
        n = np.array(pol(1.0, a))
        t = np.array(q) + (np.array(p) - np.array(q)) * ((-XO + 4.0 - q[0]) / (p[0] - q[0])) + r * n
        return unary_union([circ(LUG_R + r, c), Point(*t).buffer(0.01), Point(-XO + 4.0, 100.0).buffer(0.01)]).convex_hull
    s = [(0.0, h), (ZS - h, h), (ZS, 0.0), (ZS + h, h), (ZC0, h)]
    parts = [mf.Manifold.batch_hull([K.prism(body(r0), z0, z0 + 0.01), K.prism(body(r1), z1 - 0.01, z1)]) for (z0, r0), (z1, r1) in zip(s, s[1:])]
    return mf.Manifold.batch_boolean([q_.translate((0, 0, 0)) for q_ in parts] + [K.prism(body(-0.02), 1.0, ZC0 - 0.5)], mf.OpType.Add)


@lru_cache(None)
def base_asm():
    m = K.prism(OUTLINE, 0.0, ZB) + K.prism(OUTLINE.difference(room()), ZB - 0.1, ZC0)
    m = m + lathe([(0, ZB - 0.1), (POST[0][0], ZB - 0.1), *POST, (0, ZP)], A)
    m = m + (lug_asm() - K.prism(room(), ZB, 99)) + K.prism(circ(9.0, W), ZB - 0.1, ZB + 0.4) + lathe([(14.2, ZB - 0.1), (14.3, ZB), (17.0, ZB + 2.7), (19.0, ZB + 2.7), (21.7, ZB), (21.8, ZB - 0.1)], W)
    m = m + dial()
    low = room().buffer(-0.05).difference(unary_union([circ(22.9, W), circ(24.5, A), Polygon([W, pol(140, 208, W), pol(140, 246, W)]).difference(circ(R + 1.5, W))]))
    m = m - K.prism(low.buffer(-0.3).buffer(0.3), ZB - ZDIG, ZB + 0.05)       # 바퀴와 닻이 틈만큼 기울어도 안 닿게 바닥을 파냄
    m = m - K.prism(slot_l(), ZS - 2.6, 60) - K.prism(box(40, W[1] + RD - 1.6, XO + 1, W[1] + RD + 1.6), ZS - 2.6, 60)
    for h in H_B:
        m = m - K.prism(circ(K.FIT_D / 2, K.hole(h), 64), -1, 60)
    return m - K.prism(circ(K.FIT_D / 2, W, 64), -1, 60)


@lru_cache(None)
def windows():
    """덮개 살창의 창들"""
    fix = unary_union([circ(HC + 5.4, A), circ(6.5, W), *(circ(6.8, K.hole(h)) for h in H_B)])
    g, out = room().buffer(-1.0).intersection(OUTLINE.buffer(-WALL_T - 0.4)).difference(fix), []
    nx, ny = GX + TIE, GAP + BAR
    for j in range(-12, 24):
        for i in range(-6, 7):
            x, y = i * nx, W[1] + (j + 0.5) * ny
            q = box(x - GX / 2, y - GAP / 2, x + GX / 2, y + GAP / 2).intersection(g)
            for p in getattr(q, "geoms", [q]):
                p = p.buffer(-WR).buffer(WR, 12)
                if not p.is_empty and p.area > 14.0 and p.bounds[1] < 131:      # 닻 통 옆은 힘을 받으므로 창을 안 냄
                    out += list(getattr(p, "geoms", [p]))
    return out


@lru_cache(None)
def cover_plan():
    g = OUTLINE.difference(unary_union(windows())).difference(circ(HC, A))
    return g.difference(unary_union([circ(K.FIT_D / 2, K.hole(h), 64) for h in H_B] + [circ(K.FIT_D / 2, W, 64)]))


@lru_cache(None)
def cover_asm():
    m = K.prism(OUTLINE.difference(circ(HC, A)).difference(unary_union([circ(K.FIT_D / 2, K.hole(h), 64) for h in H_B] + [circ(K.FIT_D / 2, W, 64)])), ZC0, ZC1)
    k = (EYE[2] - ZC1) / (EYE[2] - ZC0)               # 창의 벽이 원본의 눈 자리를 향함(창이 앞에서 k 배)
    cut = [mf.Manifold.extrude(mf.CrossSection([[(x - EYE[0], y - EYE[1]) for x, y in p.exterior.coords[:-1]]], mf.FillRule.NonZero), ZC1 - ZC0, 0, 0.0, (k, k)).translate((EYE[0], EYE[1], ZC0)) for p in windows()]
    return m - mf.Manifold.batch_boolean(cut, mf.OpType.Add)


@lru_cache(None)
def cup_local():
    """추 통: 바닥 가운데가 원점, 위가 +z"""
    m = K.prism(circ(CUP_RO), 0, CUP_H) - K.prism(circ(CUP_RI), CUP_F, 99)
    d = Polygon([(-1.6, 0), (0, -1.6), (1.6, 0), (0, 1.6)])
    return m - along_x(d, -40, 40, (0, 0, CUP_H - 4.0))


def cup_asm(y):
    """추 통의 밑면 높이가 y 일 때"""
    return cup_local().rotate((-90, 0, 0)).translate((LUG_X, y, ZS))


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 덮개를 손끝으로 누를 때(공통 판 셈) ═════════════════
def cover_sup():
    wall = OUTLINE.difference(room())
    return [("얹힘", p) for p in getattr(wall, "geoms", [wall]) if p.area > 3.0] + [("받침", Point(*K.hole(h)), 1.5) for h in H_B]


def cover_poke():
    """덮개를 손끝 50 뉴턴으로 뒤로 누를 때 살의 가장 나쁜 자리. 받침의 벽에는 얹히기만 하고 꼬치 자리만 앞뒤로 붙듦. 바퀴 감개가 가운데를 받치는 것은 안 믿음"""
    return XP.worst_poke(OUTLINE, [*windows(), circ(HC, A)], ZC1 - ZC0, cover_sup())      # 받침 꼬치의 자리(D9 와 R3)가 좌우로 달라 온 판을 눌러 봄


# ═════════════════ 놓인 입체 ═════════════════
def sk(x, y, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, (x, y), 32), z0, z1)


@lru_cache(None)
def statics():
    b, t = -K.BOARD_T, K.BOARD_T
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, K.hole(h), 32) for h in H_B])), b, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0, 0)), "받침": base_asm(), "덮개": cover_asm(), "바퀴 축 꼬치": sk(*W, 0.0, SK_W)}
    return {**d, **{f"꼬치 {h}": sk(*K.hole(h), -t, SK_B - t) for h in H_B}}


@lru_cache(None)
def path0():
    return lap()


CUP_TOP = 66.0                                        # 다 감았을 때 추 통의 밑면 높이
CUP_LOW = K.BASE_TOP                                  # 추가 바닥에 닿음


def movers(i):
    """i: 한 왕복의 걸음(0~183). 추는 바퀴가 돈 만큼 내려옴"""
    q = path0()
    psi, phi = float(q["psi"][i]), float(q["phi"][i])
    y = CUP_TOP - (phi - float(q["phi"][0])) * DEG * RD
    return {"바퀴": wheel_asm(phi), "닻": swing(anchor_local(), psi), "진자": swing(rod_local(), psi), "닻 꼬치": swing(pin_local(), psi), "추 통": cup_asm(y)}


NSTEP = len(sway(-AMP, AMP, 1)) - 1
TOOTH_MM = PIT * DEG * RD                             # 이 하나에 추가 내려오는 길이
FALL = int((CUP_TOP - CUP_LOW) / TOOTH_MM)            # 추가 바닥에 닿기까지 넘어가는 이의 수

RHO, G9 = 1.24e-3, 9.81e-3                            # 플라스틱 1 mm3 의 g, 1 g 의 무게 N


@lru_cache(None)
def mass(name):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 (무게 N, 무게 중심). 0.5 mm 마다 자른 단면에서"""
    m, out = {"바퀴": wheel_local, "추 통": cup_local, "닻": anchor_local, "진자": rod_local}[name](), np.zeros(4)
    b = m.bounding_box()
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            a = g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)
            out += np.array([a, a * g.centroid.x, a * g.centroid.y, a * z]) * 0.5
    return float(out[0] * RHO * G9), out[1:] / out[0]


WEIGHT = lambda: mass("추 통")[0] + COINS * COIN_G * G9      # noqa: E731


def drive(mu, w=1.0):
    """추가 바퀴를 돌리는 돌림힘과 바퀴 축의 마찰이 막는 돌림힘의 비. 실이 팔의 둥근 끝에서도 같은 마찰로 끌림. w: 바퀴 무게의 배"""
    a = thread_line()[2]
    T = WEIGHT() * math.exp(-mu * (180 - a) * DEG)
    L = math.hypot(-T * math.sin(a * DEG), T * math.cos(a * DEG) - w * mass("바퀴")[0])
    return T * RD / (L * K.TURN_D / 2 * math.sin(math.atan(mu))), T


# ═════════════════ 물림의 확인 ═════════════════
STATES = [("그린 대로", 0.0, (0.0, 0.0))]
STATES += [(f"0.3 크게, 축 사이 {y:+.1f}".replace("-", "빼기 ").replace("+", "더하기 "), 0.3, (x, y)) for x, y in ((0.0, -0.32), (0.2, -0.32), (-0.2, -0.32), (0.0, 0.52), (0.2, 0.5), (-0.2, 0.5))]
STATES += [("0.3 작게, 닻이 " + f"{a}도 쪽으로 밀림, 축 사이 {ax:+.1f}".replace("-", "빼기 ").replace("+", "더하기 "), -0.3, (1.42 * math.cos(a * DEG), 1.42 * math.sin(a * DEG) + ax)) for a in range(0, 360, 45) for ax in (-0.3, 0.3)]
MIXED = [("바퀴만 0.3 크게", 0.3, -0.3, (0.0, 0.0)), ("닻만 0.3 크게", -0.3, 0.3, (0.0, 0.0))]


def limit(e, d, sgn):
    """닻이 멈추개(받침의 벽)에 닿거나, 그보다 먼저 팔레트가 바퀴의 이 사이에 꽉 차기 전까지 흔들리는 각"""
    arm, wall, m = anchor_plan().buffer(e), OUTLINE.buffer(1).difference(room()).buffer(e), Mesh2(e, d)
    def free(t):
        at = m.at(sgn * t)
        return not all(m.hit(u, at) for u in np.arange(0, PIT, 0.1))
    for t in np.arange(2.0, 9.0, 0.1):
        if shift(rot(arm, sgn * t), (A[0] + d[0], A[1] + d[1])).intersection(wall).area > 1e-4:
            return float(t - 0.1), "멈추개"
        if not free(t):                               # 팔레트가 이 사이에 꽉 차 멈추는 데의 0.1도 앞까지
            return float(t - 0.1), "이뿌리"
    return 9.0, "없음"


def mesh_job(k, of):
    out = []
    for nm, e, d in STATES[k::of]:
        amp = tuple(limit(e, d, s)[0] for s in (-1, 1))
        for way in (1, -1):
            low = lap(e, d, tuple(min(3.2, a) for a in amp), way)
            r = lap(e, d, amp, way)
            out.append((nm, way, amp, r if isinstance(r, str) else (r["go"], r["back"], [q[0] for q in r["drop"]]), low if isinstance(low, str) else low["go"], None if isinstance(r, str) else push_lock(r, e, d)))
    return out


def wide_states():
    """바퀴와 닻이 저마다 0.3 크거나 그대로거나 작고(9가지), 축 사이가 0.3 어긋나고, 닻이 틈의 끝까지 여덟 쪽으로 밀린 것. 틈은 닻 구멍과 기둥(닻의 오차만큼, 셋이 다 작으면 둘 다)에 바퀴 축의 0.2 를 더함"""
    out = []
    for ew, ea in itertools.product((-0.3, 0.0, 0.3), repeat=2):
        r = max(CL - ea * (2 if ew == ea or ea > 0 else 1), 0.02) + 0.2
        out += [(ew, ea, (r * math.cos(a * DEG), r * math.sin(a * DEG) + ax)) for a in range(0, 360, 45) for ax in (-0.3, 0.3)]
    return out


def wide_job(k, of):
    """닿는 윤곽을 푸는 대신 (닻 각, 바퀴 각)의 모든 짝에서 닿는지를 0.1도와 0.05도 칸의 지도로 만들고, 그 위에서 닻을 흔들며 바퀴를 밂(앞의 셈과 따로 짠 것).
    돌려줌 [(어긋남, 까닭 또는 "", 되튐의 최소)]. 닻은 벽에 닿거나, 바퀴가 어디 있어도 팔레트가 이에 닿는 데까지, 그리고 3.2도까지"""
    st, out = 0.05, []
    n, c, s = int(round(PIT / st)), np.cos(np.arange(0, PIT, st) * DEG), np.sin(np.arange(0, PIT, st) * DEG)
    for ew, ea, d in wide_states()[k::of]:
        ring = unary_union([*teeth(ew), circ(RIM + ew, n=360)]).difference(circ(R - 16)).simplify(0.002)
        arm, wall = anchor_plan().buffer(ea), OUTLINE.buffer(1).difference(room()).buffer(ea)
        tips = [np.array(big(arm.intersection(b)).simplify(0.003).exterior.coords) for b in (box(30, -99, 99, -24), box(-99, -99, -30, -24))]
        shapely.prepare(ring)

        def row(psi):
            hit = np.zeros(n, bool)
            for q in tips:
                x, y = q[:, 0] * math.cos(psi * DEG) - q[:, 1] * math.sin(psi * DEG) + d[0], q[:, 0] * math.sin(psi * DEG) + q[:, 1] * math.cos(psi * DEG) + CEN + d[1]      # noqa: B023
                hit |= shapely.intersects(ring, shapely.polygons(np.stack([np.outer(c, x) + np.outer(s, y), np.outer(c, y) - np.outer(s, x)], -1)))      # noqa: B023
            return hit
        rows_ = {0: row(0.0)}
        for g in (-1, 1):
            for j in range(1, 100):
                h = row(g * j / 10)
                if h.all() or shift(rot(arm, g * j / 10), (A[0] + d[0], A[1] + d[1])).intersection(wall).area > 1e-4:
                    break
                rows_[g * j] = h
        why, back = "", 9.0
        for way in (1, -1):
            for amp in (32, 99):
                lo, hi = max(min(rows_), -amp), min(max(rows_), amp)
                go = [*range(lo, hi), *range(hi, lo, -1)]
                p, mark, rev = int(np.flatnonzero(~rows_[lo])[0]), [], [0, 0]
                for lap_ in range(3):
                    mark.append(p)
                    rev = [0, 0]
                    for i, j in enumerate([*go, lo]):
                        q = rows_[j]
                        if q[p % n]:
                            u = next((u for u in range(1, 100) if not q[(p - way * u) % n]), None)
                            if u is None:
                                why = why or f"닻 {j / 10:.1f}도에서 낌"
                                break
                            p -= way * u
                            rev[i > hi - lo] += u * st
                        else:
                            u = next((u for u in range(1, n + 9) if q[(p + way * u) % n]), None)
                            if u is None:
                                why = why or f"닻 {j / 10:.1f}도에서 풀려 달아남"
                                break
                            p += way * (u - 1)
                if not why and abs((p - mark[-1]) * way * st - PIT) > 0.11:
                    why = f"한 왕복에 {(p - mark[-1]) * way * st:.2f}도"
                back = min(back, *rev) if amp == 99 else back
        out.append(((ew, ea, d), why, back))
    return out


def cup_push():
    """매달린 추 통과 받침의 벽 사이에 손가락(지름 16)이 비집고 들어 통을 옆으로 밀어낼 때 통이 되미는 힘: (추의 무게만일 때, 다른 손이 실을 50 뉴턴으로 당길 때, 매달린 길이). 실이 가장 짧은 맨 위에서"""
    x, L = 16.0 - (-XO - LUG_X - CUP_RO), LUG_Y - LUG_R - CUP_TOP - CUP_H / 2
    f = x / math.hypot(x, L)
    return WEIGHT() * f, X.HOLD * f, L


def push_lock(r, e, d):
    """팔레트가 이를 밀어 바퀴를 되돌릴 때(되튐) 잠기기 시작하는 마찰 계수의 최소. 바퀴 축에도 같은 마찰"""
    P, F, best = r["psi"], r["phi"], 4.0
    s0 = 1.0 if F[-1] > F[0] else -1.0
    c = np.array([d[0], CEN + d[1]])
    T = teeth(e)
    for i in range(1, len(P)):
        df = (F[i] - F[i - 1]) * s0
        if df > -0.002:
            continue
        for w in "KH":
            g = shift(rot(pallet(w, e)[0], P[i]), tuple(c))
            th = math.degrees(math.atan2(g.centroid.y, g.centroid.x)) - 90
            k0 = round((th - F[i]) / PIT)
            for k in range(k0 - 2, k0 + 3):
                t = rot(T[k % NT], F[i])
                if t.distance(g) > 0.03:
                    continue
                a, b = (np.array(q.coords[0]) for q in nearest_points(g, t))
                p = (a + b) / 2
                tip = np.array(rot(Point(TW / 2, R - TW / 2), PIT * k + F[i]).coords[0])
                n = (tip - p) / np.hypot(*(tip - p))
                q = p - c
                v = np.sign(P[i] - P[i - 1]) * np.array([-q[1], q[0]]) - (F[i] - F[i - 1]) / abs(P[i] - P[i - 1]) * np.array([-p[1], p[0]])
                v = v - (v @ n) * n
                v = v / max(np.hypot(*v), 1e-9)

                def stuck(m):
                    f = n + m * v                     # noqa: B023
                    return -s0 * (p[0] * f[1] - p[1] * f[0]) <= np.hypot(*f) * K.TURN_D / 2 * math.sin(math.atan(m))      # noqa: B023
                best = min(best, next((float(m) for m in np.arange(0.0, 4.0, 0.02) if stuck(m)), 4.0))
    return best


def hand_need(mu):
    """진자 끝을 밀어 바퀴를 되돌리며 흔들 때의 손 힘(추의 당김에 1 뉴턴을 더해 버틸 때). 되튐이 가장 센 자세에서"""
    T = (WEIGHT() + 1.0) * RD
    q, best = path0(), 0.0
    for i, (psi, phi) in enumerate(zip(q["psi"], q["phi"])):
        if i == 0 or q["phi"][i] - q["phi"][i - 1] > -0.002:
            continue
        for w, way in (("K", -1), ("H", 1)):
            c, f, k = bite(w, float(psi), float(phi), way, mu, 1.0)
            if shift(rot(pallet(w)[0], psi), (0.0, CEN)).distance(rot(teeth()[k], phi)) > 0.02:
                continue
            turn = -(c[0] * f[1] - c[1] * f[0]) - np.hypot(*f) * K.TURN_D / 2 * math.sin(math.atan(mu))
            if turn <= 0:
                return 99.0
            best = max(best, T / turn)
    fr = (mass("닻")[0] + mass("진자")[0] + 1.0) * TR * math.sin(math.atan(mu)) / LEND
    g = mass("진자")[0] * 20.0 * math.sin(AMP * DEG) / LEND
    return best + (fr + g) * 1.2


def swing_rate():
    """흔들리는 빠르기: 닻이 놓은 바퀴가 추의 힘으로 다음 팔레트까지 가는 시간(초). 이보다 느리게 흔들면 원본처럼 되튐까지 보임"""
    I = sum(0.5 * m * 1e-3 * r * r for m, r in ((mass("바퀴")[0] / G9, 50.0),)) * 1e-6 + WEIGHT() / 9.81 * (RD * 1e-3) ** 2
    ratio, T = drive(0.5)
    return math.sqrt(2 * 4.0 * DEG * I / (T * RD * 1e-3 * (1 - 1 / ratio)))


# ═════════════════ 끼임 ═════════════════
CAGE_H = 0.5


def cage(r=3.75):
    """통 안에 손가락이 닿는가: 안 움직이는 입체들을 0.5 mm 칸으로 나누고, 지름 10 손가락 끝(살이 0.3 눌리고 뽑기 오차로 틈이 0.6 넓어질 것까지 쳐서 반지름 4.4 인 공. 3.75 는 다 눌린 가는 손가락)의 가운데가 밖에서부터 이어져 갈 수 있는 자리를 모두 찾음(n272 와 같은 셈). 덮개의 창은 둘레로 0.3 씩 넓게 뽑힌 것으로 봄.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴와 닻의 칸 수, 통 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수)"""
    lo, n = np.array([-88.0, -4.0, -8.0]), np.array([352, 412, 130])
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
    fix = vox([S[k] for k in ("뒤판", "바닥판", "받침")] + [swing(K.prism(circ(TR), ZC0 - 0.5, ZC1 + 5), 0.0)])     # 닻 통은 덮개 구멍을 늘 채움
    mv = vox([m for i in range(0, NSTEP, NSTEP // 6) for m in (lambda v: (v["바퀴"], swing(anchor_local() ^ K.prism(box(-99, -99, 99, 99), 0, ZW1 + 0.5), float(path0()["psi"][i]))))(movers(i))])      # noqa: B023
    zone = shapely.contains_xy(room().buffer(-1.0).intersection(OUTLINE.buffer(-2.0)).difference(circ(TR + 1.0, A)), XX, YY)
    out = {}
    for name, V in (("닫음", fix | vox([S["덮개"] - mf.Manifold.batch_boolean([K.prism(p.buffer(0.3), ZC0 - 1, ZC1 + 1) for p in windows()], mf.OpType.Add)])), ("덮개 없음", fix)):
        free = ~fat(V, r)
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
        ins = A_[:, :, (zs > ZB + 0.5) & (zs < ZC0 - 0.5)][zone].sum()
        out[name] = (int((mv & fat(A_, 5.0)).sum()), int(ins), int(A_.sum()))
    return out


def cup_bodies(e):
    """앞에서 본 것: 추 통, 받침의 왼쪽 벽과 팔, 바닥판"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    lug = K.D.man_plan(lug_asm())
    return {"추 통": ("C", fat(box(LUG_X - CUP_RO, 0, LUG_X + CUP_RO, CUP_H)), ZS + CUP_RO), "받침의 벽과 팔": ("fix", fat(unary_union([OUTLINE, lug])), ZC1), "바닥판": ("fix", fat(box(-115, 0, 115, K.BASE_TOP)), 70.0)}


@lru_cache(None)
def nip():
    paths = [X.Path("되감는 실을 당겨 추를 올리고 놓아 내림", lambda t, e: {"C": (0.0, (0, t)), "손": (0.0, (500, 0))}, CUP_LOW + 0.4, CUP_TOP, "swing", same="실에 매달려 곧게 오르내림")]
    return X.Pinch(cup_bodies, paths, no_play={"C": "실에 매달려 옆으로는 그냥 밀려남", "손": "모양이 없음"})


# ═════════════════ 응력 ═════════════════
def bear():
    """진자 끝을 옆으로 50 뉴턴으로 밀 때 닻이 받쳐지는 두 곳의 힘: (덮개 구멍, 기둥). 통이 틈만큼 기울어 기둥에는 뒤 끝에서 닿음. 이가 되받는 힘도 같은 쪽으로 더함"""
    n, zc, zp, zt = max(float(np.hypot(*b[3])) for b in bites().values()), (ZC0 + ZC1) / 2, ZW0 + 4.0, (ZW0 + ZW1) / 2
    return X.HOLD * (ZK - zp) / (zc - zp) + n * (zt - zp) / (zc - zp), X.HOLD * (ZK - zc) / (zc - zp) + n * (zc - zt) / (zc - zp)


def post_job():
    """닻 기둥(짧은 도막): 닻이 미는 힘이 닿는 길이의 가운데보다 위(3분의 2 높이)에 걸린 것으로"""
    zf = ZW0 + (ZP - ZW0) * 2 / 3
    f = bear()[1]
    return X.post_fe([(20.0, ZB), *POST[:-2], (PR, ZP)], [], ZB, 0.0, lambda z: f * np.maximum(zf - z, 0), {"뿌리": (ZB + 0.3, 14.0)}, h=0.25)


def cover_bore():
    """덮개 구멍을 닻 통이 옆으로 밀 때: 창이 없는 위쪽만(아래는 잘라 없는 셈 침, 나쁜 쪽) 그 안의 받침 꼬치 6개가 붙듦"""
    g = big(OUTLINE.intersection(box(-120, 137.0, 120, 220))).difference(circ(HC, A, 256))
    return X.plane_fe(g, [("bore", A, (bear()[0], 0.0), HC)], [(circ(3.0, K.hole(h)), 1, 1) for h in H_B if K.hole(h)[1] > 140], ZC1 - ZC0, near=2.0, cells=1500)


def cover_pull():
    """진자 끝을 앞으로 당길 때: 닻의 턱이 덮개의 뒤에서 앞으로 밀고(아래쪽) 진자의 허브가 앞에서 뒤로 누름(위쪽). 앞으로는 꼬치만 붙듦"""
    H, a, b = X.HOLD, (HC + HUB) / 2, (HC + HR) / 2
    f1 = H * (LEND + b) / (a + b)
    top = big(OUTLINE.intersection(box(-120, 118.6, 120, 220)))                # 아래쪽 살창은 잘라 없는 셈 침(나쁜 쪽)
    sup = [("얹힘", big(q[1].intersection(top))) for q in cover_sup() if q[0] == "얹힘"] + [q for q in cover_sup() if q[0] == "받침" and q[1].y > 122]
    return XP.plate_fe(top, [*(w for w in windows() if w.bounds[1] > 119), circ(HC, A)], ZC1 - ZC0, sup, [((A[0], A[1] - a - 1.5), -f1, 5.0), ((A[0], A[1] + b + 1.5), f1 - H, 5.0)])


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    n = max(float(np.hypot(*b[3])) for b in bites().values())
    turn = H * LEND
    out = [("진자 막대 뿌리(옆으로 밀 때)", 1.5 * H * (LEND - HR + 5) / X.zmod_axis(X.shell(box(-ROD_W / 2, 0, ROD_W / 2, ZR1 - ZR0)), 90.0), X.LIM_P),
           ("진자 막대 뿌리(앞뒤로 밀 때)", 1.5 * H * (LEND - HR + 5) / X.slab(ROD_W, ZR1 - ZR0), X.LIM_P)]
    ring = X.shell(tube_sec())
    out.append(("닻 통(앞뒤로 밀 때의 굽힘과 비틀림)", 1.5 * math.hypot(turn / X.zmod_worst(ring), math.sqrt(3) * turn / (2 * math.pi * 11.7 ** 2 * X.SKIN)), X.LIM_X))
    out.append(("닻 통의 꼬치 구멍", X.hole_stress(turn * 0.5, TR, 0.0, K.FIT_D, PIN_Y, H), X.LIM_X))
    out.append(("닻 꼬치(진자를 앞으로 당길 때)", X.skewer(H, 2 * TF_, d, "두 끝"), X.LIM_SK))
    out.append(("닻의 턱(덮개 뒤에 걸려 진자를 당기는 힘을 받을 때)", 1.5 * 2 * H * (HUB - HC + 1.0) / X.slab(25.0, ZF - ZW1), X.LIM_X))
    out.append(("받침판(닻 기둥 둘레)", X.beta_post(bear()[1] * (ZP - ZB), POST[0][0], ZB), X.LIM_P))
    out.append(("바퀴 축 꼬치(바퀴에 걸린 채 진자를 밀 때)", X.skewer(n, ZC0 - ZB, d, "고르게"), X.LIM_SK))
    out.append(("바퀴 축 꼬치가 덮개 구멍을 누름", n / 2 / ((ZC1 - ZC0) * d), X.LIM_P))
    lug = X.shell(box(0, 0, ZC0, 28.0))
    out.append(("실이 넘어가는 팔의 뿌리", 1.5 * H * (-XO - LUG_X + LUG_R) / min(X.zmod_axis(lug, 0.0), X.zmod_axis(lug, 90.0)), X.LIM_X))
    box_ = X.shell(OUTLINE.difference(room()))
    out.append(("받침의 벽 전체(덮개를 옆이나 위아래로 밀 때)", 1.5 * H * (ZC1 - ZB) / min(X.zmod_axis(box_, 0.0), X.zmod_axis(box_, 90.0)), X.LIM_X))
    out.append(("받침의 얇은 벽(밖에서 가운데를 누를 때. 받침판과 덮개가 두 끝을 붙듦, 버티는 폭은 높이만큼)", 1.5 * H * (ZC0 - ZB) / 8 / X.slab(ZC0 - ZB, WALL_T), X.LIM_X))
    out.append(("멈추개(닻 팔이 닿는 턱의 뿌리)", 1.5 * turn / 45.0 * (ZW1 - ZB) / X.zmod_axis(X.shell(box(0, 0, 20, 20)), 0.0), X.LIM_X))
    out.append(("추 통의 실 구멍 위 살", H / 2 / (2 * (CUP_RO - CUP_RI) * 2.0), X.LIM_X))
    out.append(("감개의 턱(실을 당길 때)", 1.5 * H * (RF - RD) / X.slab(12.0, ZD - ZS), X.LIM_X))
    return out


# ═════════════════ 그 밖의 셈 ═════════════════
def pull():
    """받침 꼬치가 뽑히는 힘"""
    tip = [(A[0] + LEND * math.sin(t * DEG), A[1] - LEND * math.cos(t * DEG), ZK) for t in (-AMP, 0, AMP)]
    cov = [(x, y, ZC1) for x, y in OUTLINE.exterior.coords]
    return X.anchor_pull(OUTLINE.intersection(box(-115, 0, 115, K.BOARD_Y[1])), [K.hole(h) for h in H_B], {"진자 끝": tip, "진자 허브": [(A[0], A[1] + HR, ZH1)], "덮개 가장자리": cov, "실이 넘어가는 팔": [(LUG_X - 2.4, LUG_Y, ZC0)]})


def finger():
    S = {k: (m - K.prism(circ(PR + 0.1, A), ZB, 99) if k == "받침" else m) for k, m in statics().items() if not k.startswith("꼬치")}      # 기둥은 진자의 허브 속이라 뺌
    return min(X.finger_gap((A[0] + LB * math.sin(t * DEG), A[1] - LB * math.cos(t * DEG)), BR, ZK, S) for t in (-AMP, 0.0, AMP))


def over():
    return X.overlap(statics(), movers, sorted({*range(0, NSTEP, 4), *(int(i) for i in np.argsort(np.abs(np.diff(path0()["phi"])))[-4:])}))


def loose():
    """놀음: 바퀴가 축 꼬치에서, 닻이 기둥에서 기울고 앞뒤로 밀릴 때 다른 것까지의 틈"""
    S, m = statics(), movers(0)
    axle = sk(*W, 0.0, SK_W)
    zf, zb = ZC0 - ZD, ZW0 - ZB - 0.4
    w = X.tilt_gap(m["바퀴"], (W[0], W[1], (ZW0 + ZD) / 2), [axle], {"받침": S["받침"] - K.prism(circ(23.0, W), 0, 30), "덮개": S["덮개"] - K.prism(circ(24.0, W), 0, 60)}, dz=(-zb + 0.05, zf - 0.05))
    own = [S["받침"] ^ K.prism(circ(17.5, A), ZB + 0.02, 99), S["덮개"]]
    a = X.tilt_gap(m["닻"] + m["진자"] + m["닻 꼬치"], (*A, 25.0), own, {"받침": S["받침"] - K.prism(circ(HUB + 1.0, A), 0, 60) - K.prism(OUTLINE.difference(room().buffer(-0.1)), 0, 60)}, dz=(-0.7, 0.0, 0.4))
    return w, a


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S, m = statics(), movers(0)
    unit = m["닻"] + m["진자"] + m["닻 꼬치"]
    return {"진자와 닻을 앞으로": X.first_stop(unit, [S["덮개"]], (0, 0, 1)), "진자만 앞으로": X.first_stop(m["진자"], [m["닻 꼬치"]], (0, 0, 1)), "진자를 뒤로": X.first_stop(unit, [S["덮개"], S["받침"]], (0, 0, -1)),
            "바퀴를 앞으로": X.first_stop(m["바퀴"], [S["덮개"]], (0, 0, 1)), "바퀴 축 꼬치를 뒤로": X.first_stop(S["바퀴 축 꼬치"], [S["뒤판"]], (0, 0, -1))}


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    S, m = statics(), movers(0)
    flip = wheel_local().translate((0, 0, -ZW0)).rotate((0, 180, 0)).translate((W[0], W[1], ZB + 2.7 + ZD - ZW0 + 0.02))
    c = m["닻"].bounding_box()
    rod = rod_local().rotate((0, 0, 180)).translate((A[0], A[1], 0))
    turn = S["덮개"].translate((0, -(YB + YTOP) / 2, 0)).rotate((0, 0, 180)).translate((0, (YB + YTOP) / 2, 0))
    back = swing(anchor_local().translate((0, 0, -(ZW0 + ZT) / 2)).rotate((0, 180, 0)).translate((0, 0, (ZW0 + ZT) / 2)), 0.0)
    assert c
    return {"바퀴를 뒤집어 끼우고 덮개를 닫음": X.hit(flip, S["덮개"]), "진자를 거꾸로 끼우고 꼬치를 꽂음": X.hit(rod, swing(pin_local(), 0.0)), "덮개를 위아래로 돌려 끼움": X.hit(turn, sum((S[f"꼬치 {h}"] for h in H_B), mf.Manifold())), "닻을 뒤집어 끼우고 덮개를 닫음": X.hit(back, S["덮개"])}


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S, m = statics(), movers(0)
    up = (0, 0, 1)
    todo = [("바퀴 축 꼬치", S["바퀴 축 꼬치"], up, 50.0), ("바퀴", m["바퀴"], up, 45.0), ("닻", m["닻"], up, 50.0), ("덮개", S["덮개"], up, 40.0), *((f"꼬치 {h}", S[f"꼬치 {h}"], up, 45.0) for h in H_B), ("진자", m["진자"], up, 30.0), ("닻 꼬치", m["닻 꼬치"], pol(1.0, float(path0()["psi"][0])) + (0,), 45.0), ("추 통", m["추 통"], (0, 0, 1), 60.0)]
    return X.assembly([S["뒤판"], S["받침"]], todo)


def seen():
    """원본에서 보이는 것: 두 팔레트의 끝과 거기 드는 이끝, 바퀴의 이, 눈금"""
    q, z = path0(), ZW1 + 0.05

    def grid(g, n=1.0):
        b = g.bounds
        return [(x, y) for x in np.arange(b[0] + n / 2, b[2], n) for y in np.arange(b[1] + n / 2, b[3], n) if g.contains(Point(x, y))]

    def bite_(i):
        psi, phi = float(q["psi"][i]), float(q["phi"][i])
        near = unary_union([circ(9.0, pol(R - 1.0, a, W)) for a in (45.0, 135.0)])
        pal = unary_union([shift(rot(pallet(k)[0], psi), A) for k in "KH"]).buffer(-0.2).intersection(near)
        th = unary_union([shift(rot(t, phi), W) for t in teeth()]).buffer(-0.2).intersection(near)
        return [np.array([x, y, z]) for g in (pal, th) for p in getattr(g, "geoms", [g]) for x, y in grid(p)]

    def tips(i):
        return [np.array([*pol(R - k, 90 - 0.9 + PIT * j + float(q["phi"][i]), W), z]) for j in range(NT) for k in (0.8, 2.5, 4.5)]

    def mark(i):
        return [np.array([*pol(R + k, 214.0 + 3.0 * j + 1.5, W), ZW1 - 0.95]) for j in range(8) for k in (2.5, 4.0, 5.5)]
    al = lambda i: [m for k, m in {**statics(), **movers(i)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"팔레트가 이를 잡고 놓는 두 자리": bite_, "바퀴의 이끝": tips, "눈금": mark}, al, list(range(0, NSTEP, NSTEP // 12)), EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
def cover_make():
    return flat_make(cover_asm().rotate((180, 0, 0)))


PARTS = [
    dict(file="288-base.stl", label="받침(판과 벽과 닻 기둥이 한 몸)", count=1, make=lambda: flat_make(base_asm()), pose="뒤판에 닿는 넓은 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="288-cover.stl", label="덮개(살창)", count=1, make=cover_make, pose="앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="288-wheel.stl", label="탈진 바퀴(실 감개와 한 몸)", count=1, make=lambda: flat_make(wheel_local()), pose="이가 있는 넓은 면을 바닥에 놓고 감개가 위로 가게 뽑아요(서포트 없이)"),
    dict(file="288-anchor.stl", label="닻(두 팔과 긴 통이 한 몸)", count=1, make=lambda: flat_make(anchor_local()), pose="두 팔을 바닥에 눕히고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="288-rod.stl", label="진자(막대와 손잡이 추가 한 몸)", count=1, make=lambda: flat_make(rod_local()), pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="288-cup.stl", label="추 통(동전을 담아요)", count=1, make=lambda: flat_make(cup_local()), pose="바닥을 아래로 놓고 세워서 뽑아요(서포트 없이)"),
]
SK_H = 20                                             # 되감는 실 끝에 묶는 꼬치
SKEWERS = [
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(덮개와 받침을 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_W, count=1, use="바퀴 축 꼬치(바퀴가 이 둘레로 돌아요)", at=["받침 가운데"]),
    dict(len=SK_PIN, count=1, use="닻 꼬치(진자와 닻을 묶어요)", at=["진자 허브"]),
    dict(len=SK_H, count=1, use="되감기 손잡이(되감는 실 끝에 묶어요)", at=["되감는 실 끝"]),
]
RINGS = {2: 0, 4: 0}
L_DRIVE, L_REW = 45, 45                               # 실 두 가닥의 길이 cm
BUY = [("면실(굵기 0.5 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{L_DRIVE} cm 2줄"), ("100원 동전", f"{COINS}개")]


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
    principle="추가 실을 당겨 바퀴를 돌리려고 해요. 그런데 닻(배의 닻처럼 두 팔이 벌어진 부품)의 두 끝이 바퀴의 이를 번갈아 붙잡아요. "
              "진자를 한쪽으로 흔들면 닻의 한 끝이 이를 놓고, 다른 끝이 곧 다음 이를 잡아요. 그래서 진자가 한 번 갔다 올 때마다 바퀴가 꼭 이 하나만큼 돌아요. "
              "이를 잡는 면은 비스듬해요. 이를 잡은 뒤에도 진자가 더 가면 이 면이 이를 밀어서 바퀴가 뒤로 조금 돌아요. 이것을 되튐이라고 해요. "
              "이렇게 바퀴를 하나씩 놓아 주는 장치를 탈진기라고 해요. 벽시계의 똑딱 소리는 탈진기가 이를 잡을 때 나요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {L_DRIVE} cm로 2줄 잘라요.",
        "바퀴의 감개 앞에 작은 웅덩이가 있어요. 웅덩이에서 감개 홈으로 난 구멍에 실 2줄을 함께 꿰어요. 웅덩이 쪽 끝을 함께 묶고, 매듭을 두 번 더 지어 크게 만들어요. 당겨서 안 빠지면 잘된 거예요.",
        f"받침을 책상에 눕혀요. 받침 가운데 구멍에 {SK_W} mm 꼬치 1개를 꽂아요. 바퀴의 감개가 앞을 보게 꼬치에 끼워요. 닻은 굵은 통이 앞을 보게 위쪽 기둥에 끼워요. 닻의 두 끝이 바퀴의 이 사이로 들어가야 해요. 그림은 알아보기 쉽게 세운 모습이에요.",
        "바퀴의 웅덩이가 왼쪽 아래로 오게 해요. 실 한 줄을 감개 홈의 아래, 오른쪽, 위로 돌려서 왼쪽 벽의 틈으로 빼요. 끝을 벽 밖으로 나온 팔의 홈에 걸쳐요. 이 실은 추를 다는 실이에요. 다른 한 줄은 홈의 왼쪽, 위로 돌려서 오른쪽 벽의 틈으로 빼요. 이 실은 되감는 실이에요.",
        f"덮개의 큰 구멍을 닻의 통에 끼우며 닫아요. 받침과 함께 뒤판 앞면에 대요. {SK_B} mm 꼬치 {len(H1)}개를 덮개와 받침을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"{SK_B} mm 꼬치 {len(H2)}개를 {', '.join(H2)} 구멍에 똑같이 꽂아요. 덮개를 살짝 당겨 봐요. 흔들리지 않으면 잘된 거예요.",
        f"진자를 닻의 통에 끼워요. 손잡이가 아래로 가요. 진자 위쪽 옆의 구멍에 {SK_PIN} mm 꼬치 1개를 끝까지 밀어 넣어요. 진자를 당겨도 안 빠지고 좌우로 가볍게 흔들리면 잘된 거예요.",
        f"추 통에 100원 동전 {COINS}개를 넣어요. 왼쪽 실을 추 통의 두 구멍에 꿰어 묶어요. 추 통의 바닥이 뒤판의 5번 줄과 6번 줄 사이에 오게 해요. 오른쪽 실 끝에는 {SK_H} mm 꼬치 1개를 묶어요.",
        f"진자의 손잡이를 잡고 좌우로 천천히 흔들어요. 더 안 갈 때까지 밀었다가 반대쪽도 끝까지 밀어요. 끝까지 흔들어야 바퀴가 뒤로 조금 도는 되튐이 보여요. 한 번 갔다 올 때마다 바퀴가 이 하나씩 돌아요. 추가 바닥에 닿을 때까지 {FALL}번쯤 할 수 있어요. 다 내려오면 오른쪽 실을 당긴 채로 진자를 흔들어요. 그러면 이가 하나씩 되감겨요.",
    ],
    ask=["바퀴의 이 하나에 색칠하고 왼쪽 아래 눈금 앞에 오게 해 보세요. 진자를 끝까지 밀 때 이가 뒤로 가는 것이 보이나요? 눈금 한 칸은 3도예요. 한 칸보다 많이 가나요, 적게 가나요?",
         "바퀴의 이는 30개예요. 진자가 1초에 한 번 갔다 온다면 바퀴가 한 바퀴 도는 데 몇 초가 걸릴까요?"],
    simplify=[
        "진자가 스스로 가지는 않아요. 손으로 흔들어요. 진짜 시계에서는 바퀴의 이가 닻을 살짝 밀어서 진자가 멈추지 않아요. 그러려면 닿는 면이 아주 매끄러워야 해요. 뽑은 플라스틱은 거칠어서, 이가 밀어 주는 힘보다 비벼져 잃는 힘이 더 커요.",
        "모델(책의 기계를 본뜬 3D 설계)에서는 바퀴 뒤의 태엽통이 바퀴를 돌려요. 여기서는 태엽 대신 동전을 담은 추와 실을 써요. 되감는 실도 하나 더 달았어요.",
        f"이 수 {NT}개, 이를 잡는 면의 기울기 {OR_SLOPE:g}도, 두 끝이 이를 잡는 자리는 모델과 거의 같아요. 뽑을 때 생기는 오차 때문에 이가 끼거나 그냥 지나가지 않게 세 가지를 조금 바꿨어요. 이를 {LOCK:g}도 더 깊게 잡게 했어요. 바퀴 축에서 닻 축까지는 {CEN - R * OR_RATIO:.1f} mm 멀게 해서 {CEN:.1f} mm예요. 그리고 두 끝을 얇게 했어요. 그래서 되튐은 {BACK[0]:g}도와 {BACK[1]:g}도예요. 모델은 {OR_RECOIL[0]:g}도와 {OR_RECOIL[1]:g}도예요.",
        f"모델의 진자는 좌우로 4도씩 흔들려요. 여기서는 {AMP:g}도쯤에서 닻이 벽에 닿아 멈춰요. 진자의 길이는 짧게 줄였어요.",
        "바퀴와 닻을 벽과 살창으로 둘러쌌어요. 이와 닻 사이에 손가락이 끼이지 않게 하려는 거예요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "바퀴의 이끝과 닻의 두 끝에 실오라기나 덩어리가 있으면 사포로 살짝 문질러요. 많이 깎지는 않아요. "
         "바퀴가 저절로 안 돌면 바퀴 구멍과 실이 지나는 홈을 봐요. 실이 벽에 비벼지지 않아야 해요. 그래도 안 돌면 동전을 2개 더 넣어요. "
         "진자를 너무 빨리 흔들면 이가 다 넘어가기 전에 닻이 돌아와요. 1초에 한 번쯤 갔다 오게 흔들어요. "
         "살창 사이로 꼬치나 연필을 넣지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def small():
    n = {m: hand_need(m) for m in X.MUS}
    tx = [(m, *drive(m)) for m in (0.3, 0.5, 0.77)]
    return dict(need=n, drive=tx, heavy=[drive(m, 1.3)[0] for m in (0.5, 0.77)], rate=swing_rate(), stress=stress_rows(), pull=pull(), nom=[limit(0.0, (0.0, 0.0), s_)[0] for s_ in (-1, 1)])


def solid_():
    return dict(stops=stops(), wrong=wrong(), fing=finger(), loose=loose())


JOBS = ["fe_tooth('K')", "fe_tooth('H')", "fe_anchor('K')", "fe_anchor('H')", "post_job()", "cover_bore()", "cover_pull()", "cover_poke()", *(f"mesh_job({k}, 6)" for k in range(6)), *(f"wide_job({k}, 4)" for k in range(4)), "cage()", "small()", "solid_()", "over()", "order()", "seen()", *X.pinch_jobs("nip()", 1)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=[])
    s, d, q = J["small()"], J["solid_()"], path0()
    b = [m.bounding_box() for k, m in statics().items() if k in ("받침", "덮개")] + [movers(i)[k].bounding_box() for i in (0, NSTEP // 2) for k in ("진자", "추 통")]
    rows.add("자리: 꼬치가 뒤판 구멍에, 모든 것이 뒤판의 가로 폭 안과 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in H_B) and min(v[0] for v in b) >= K.BOARD_X[0] and max(v[3] for v in b) <= K.BOARD_X[1] and min(v[1] for v in b) >= K.BASE_TOP,
             f"바퀴 가운데 {W[0]:g}, {W[1]:g}, 닻 축 {A[0]:g}, {A[1]:.1f}. 받침 꼬치 {'·'.join(H_B)}. 가로 {min(v[0] for v in b):.1f}~{max(v[3] for v in b):.1f}, 받침의 위 끝은 뒤판보다 {YTOP - K.BOARD_Y[1]:.0f} mm 높음(뒤판 위 끝 {K.BOARD_Y[1]:g})")
    go, bk, dr = q["go"], q["back"], q["drop"]
    rows.add(f"요점: 진자가 한 번 오갈 때 바퀴가 꼭 이 하나({PIT:g}도) 나아가고, 잡힐 때마다 되튐", abs(go - PIT) < 0.02 and min(bk) > 1.2 and tuple(round(v_, 1) for v_ in bk) == BACK,
             f"닿는 윤곽끼리 밀어 푼 것: 한 왕복에 {go:.3f}도, 되튐 왼쪽 팔레트 {bk[0]:.2f}도·오른쪽 {bk[1]:.2f}도(이끝에서 {bk[0] * DEG * R:.1f}·{bk[1] * DEG * R:.1f} mm, 원본 {OR_RECOIL[0]:g}·{OR_RECOIL[1]:g}도), 툭 떨어짐 {dr[0][0]:.1f}·{dr[1][0]:.1f}도, 놓는 때의 닻 각 {dr[0][1]:.1f}·{dr[1][1]:.1f}도. 이 {NT}개, 잠금면 {OR_SLOPE:g}도, 축 사이는 이끝 반지름의 {CEN / R:.3f}배(원본 {OR_RATIO:.3f}). 흔들리는 각은 한쪽 {s['nom'][0]:.1f}도에서 멈춤")
    ms = [m for k in range(6) for m in J[f"mesh_job({k}, 6)"]]
    bad = [f"{m[0]}({'감기는 쪽' if m[1] < 0 else '풀리는 쪽'}) {m[3] if isinstance(m[3], str) else m[3][0]} {m[4]}" for m in ms if isinstance(m[3], str) or abs(m[3][0] - PIT) > 0.05 or isinstance(m[4], str) or abs(m[4] - PIT) > 0.05]
    good = [m for m in ms if not isinstance(m[3], str)]
    wd = [w for k in range(4) for w in J[f"wide_job({k}, 4)"]]
    wb = [f"바퀴 {w[0][0]:+.1f}, 닻 {w[0][1]:+.1f}, 밀림 {w[0][2][0]:.2f}, {w[0][2][1]:.2f}: {w[1]}" for w in wd if w[1]]
    rows.add("윤곽이 모두 둘레로 0.3 mm 크거나 작고, 축 사이가 0.3 mm 어긋나고, 닻과 바퀴가 틈의 끝까지 밀려도 안 끼고 안 달아나고 꼭 이 하나씩(추가 돌릴 때와 되감을 때)", not bad and not wb,
             f"{len(STATES)}가지 어긋남을 저마다 두 쪽으로, 멈출 때까지 흔들 때와 3.2도까지만 흔들 때. 따로 짠 자세 지도로도 바퀴와 닻이 저마다 0.3 크거나 그대로거나 작은 아홉 짝에 축 사이 0.3 과 여덟 쪽 밀림을 섞은 {len(wd)}가지(되튐 {min(w[2] for w in wd):.1f}도 이상). 홀쭉하고 닻이 바퀴 쪽으로 처지면 멈추개보다 먼저 팔레트가 이 사이에 닿아 멈춤(그 앞 0.1도까지 봄). 그때의 되튐 {min(min(m[3][1]) for m in good):.1f}~{max(max(m[3][1]) for m in good):.1f}도, 흔들리는 각 {min(min(m[2]) for m in ms):.1f}~{max(max(m[2]) for m in ms):.1f}도" + ("" if not bad + wb else ". 틀림: " + "; ".join(bad + wb)))
    lk = min(m[5] for m in good)
    rows.add("되튈 때 닻이 바퀴를 밀어 되돌리다 마찰로 잠기지 않음(잠기기 시작하는 마찰 계수 0.85 이상)", lk >= X.LOCK_NEED, f"모든 어긋남, 두 쪽, 되튀는 모든 자세에서 가장 작은 것 {lk:.2f}(바퀴 축에도 같은 마찰)")
    dv = s["drive"]
    rows.add("추가 바퀴를 돌리는 힘이 막는 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", dv[1][1] >= 5.0 and dv[2][1] >= 1.1, f"추 {WEIGHT() / G9:.0f} g(동전 {COINS}개와 통), 바퀴 {mass('바퀴')[0] / G9:.0f} g. 실이 팔의 둥근 끝에서 끌리는 것까지 쳐서 " + ", ".join(f"마찰 {m:g} 에서 {v:.1f}배" for m, v, _ in dv) + f". 바퀴가 1.3배 무거워도 {s['heavy'][0]:.1f}배·{s['heavy'][1]:.1f}배. 이를 놓은 뒤 다음 팔레트까지 {s['rate']:.2f}초")
    rows.add("추가 바닥에 닿기까지 이가 10개 넘게 넘어감, 실이 감개에서 안 겹침", FALL >= 10 and FALL * PIT < 180, f"이 하나에 추가 {TOOTH_MM:.2f} mm 내려옴, 내려올 길이 {CUP_TOP - CUP_LOW:.0f} mm 에 이 {FALL}개. 바퀴가 {FALL * PIT:.0f}도만 돌므로 추의 실과 되감는 실이 한 바퀴 안에서 자리를 나눔")
    rows.add(*X.hand_row({"진자의 손잡이(추의 당김과 1 뉴턴을 이기며 되튈 때)": {m: {"가장 센 자세": float(v)} for m, v in s["need"].items()}}))
    e = WEIGHT() * (CUP_TOP - CUP_LOW)
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", math.sqrt(20.0 * e) < X.PINCH_LIM, f"실이 끊어져 가장 높은 데서 바닥까지 떨어질 때의 에너지 {e:.0f} 밀리줄, 손가락 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e):.1f} 뉴턴. 돌아갈 때는 이 하나에 {TOOTH_MM:.1f} mm 씩만 내려옴")
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 1)]), "손가락 끼임: 추 통과 받침의 벽·팔·바닥판(실을 10 뉴턴으로 당길 때)")
    cp = cup_push()
    rows.add(f"매달린 추 통이 옆으로 밀렸다 돌아오며 손가락을 받침의 벽에 누르는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", max(cp[:2]) < X.PINCH_LIM, f"실이 가장 짧을 때(통 가운데까지 {cp[2]:.0f} mm) 지름 16 손가락이 통과 벽 사이에 들면 통이 옆으로 비켜나고, 추의 무게만으로는 {cp[0]:.1f} 뉴턴, 다른 손이 실을 50 뉴턴으로 당겨도 {cp[1]:.1f} 뉴턴")
    c0, c7 = J["cage()"]["덮개 없음"], J["cage()"]["닫음"]
    gap = ZR0 - ZC1
    rows.add("바퀴와 닻에는 손가락이 아예 안 닿음(벽과 살창). 진자는 평평한 덮개 앞에서만 움직이고 앞으로 나온 것이 없음", c7[0] == 0 and c7[1] == 0 and c0[0] > 0 and SK_B - K.BOARD_T <= ZC1 and SK_W <= ZC1,
             f"0.5 mm 칸으로 다 눌린 가는 손가락 끝(지름 7.5)이 창이 0.6 넓게 뽑혔을 때에도 밖에서 이어져 갈 수 있는 자리 {c7[2]}칸 가운데 통 안 {c7[1]}칸, 닿는 바퀴·닻 {c7[0]}칸(이보다 굵은 손가락도 마찬가지). 덮개를 빼면 {c0[0]}칸이 닿으므로 셈이 살아 있음. 진자와 덮개 사이는 늘 {gap:.1f} mm 로 좁아지지 않고, 꼬치 끝은 덮개 앞면보다 {ZC1 - SK_B + K.BOARD_T:.1f} mm 안")
    st = [*s["stress"], (f"덮개의 살(온 판을 손끝으로 {J['cover_poke()']['tried']}자리 눌러 봄)", J["cover_poke()"]), ("바퀴의 이(오른쪽 팔레트가 밀 때)", J["fe_tooth('K')"]), ("바퀴의 이(왼쪽 팔레트가 밀 때)", J["fe_tooth('H')"]), ("닻의 팔과 팔레트(오른쪽)", J["fe_anchor('K')"]), ("닻의 팔과 팔레트(왼쪽)", J["fe_anchor('H')"]), *((f"닻 기둥의 {k}", v) for k, v in J["post_job()"].items()), (f"덮개의 닻 구멍 둘레(닻 통이 {bear()[0]:.0f} 뉴턴으로 옆으로 밀 때)", J["cover_bore()"]), ("덮개의 살(진자를 앞으로 당길 때)", J["cover_pull()"])]
    rows.stress(st, note=f"바퀴가 꼼짝 않을 때 진자 끝(축에서 {LEND:g} mm)을 50 뉴턴으로 밀면 이가 " + "·".join(f"{np.hypot(*v[3]):.0f}" for v in bites().values()) + " 뉴턴을 받음. 덮개 속 부품도 힘을 줄여 잡지 않고 이 힘 그대로 셈함. 덮개·실·팔도 50 뉴턴으로 밀고 당김")
    rows.pegs(s["pull"], len(H_B))
    v, who, n = J["over()"]
    rows.add("실제 입체끼리 겹침 0", v <= X.TOL_V, f"한 왕복의 {n}자세(이가 떨어지는 때를 넣음), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    lw, la = d["loose"]
    rows.add("바퀴와 닻이 틈만큼 앞뒤로 밀리고 기울어도 벽과 덮개에 안 닿음", min(lw[0], la[0]) > 0.2, f"바퀴는 {lw[2]:.1f}도까지 기울고 가장 가까운 것 {lw[1]} {lw[0]:.2f} mm, 닻과 진자는 {la[2]:.1f}도까지 기울고 {la[1]} {la[0]:.2f} mm(앞뒤로 멈추는 면과 멈추개는 뺌. 닻은 기둥과 덮개 구멍이 받치고 턱과 진자 허브가 덮개의 두 면에 닿아 기울기가 멈춤)")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v_[1] > 0.3 and v_[0] < 2.0 for v_ in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w:.1f} 세제곱 mm" for k, (p, w) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {v_:.0f}" for k, v_ in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 도는 반지름 18 mm 이상, 앞 끝 60 mm 이내, 쥔 손가락이 다른 것(덮개도)과 13.2 mm 이상", LB >= 18 and fd >= 13.2 and ZK <= 60, f"닻 축에서 {LB:g} mm, 지름 {2 * BR:g}, 앞 끝 {ZK:g}. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm")
    X.seen_row(rows, J["seen()"])
    od = J["order()"]
    w = max(v_ for _, v_ in od)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(CL, HC - TR + 0.08) > 0.6 and XI - R > 1.0, f"닻 구멍과 기둥 반지름 틈 {CL:g}, 닻 통과 덮개 구멍 {HC - TR + 0.08:.2f}, 바퀴 이끝과 벽 {XI - R:.1f} mm, 바퀴와 받침·덮개의 앞뒤 틈 {ZW0 - ZB - 0.4:.1f}·{ZC0 - ZD:.1f} mm")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 뒤판 앞 60 mm 이내, 받침과 덮개를 모두 꿰뚫음", all(v_["len"] % 5 == 0 and v_["len"] >= 15 for v_ in SKEWERS) and SK_B - K.BOARD_T >= ZC0 + 5 and SK_W >= ZC0 + 5 and SK_PIN / 2 < HX and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 덮개 속으로 {SK_B - K.BOARD_T - ZC0:.1f} mm, 바퀴 축 꼬치는 {SK_W - ZC0:.1f} mm 들어감. 닻 꼬치는 진자 허브 속에 다 들어감. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [v_ for u in BUY for v_ in u]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not bad and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == list(H_B)
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC, THR = ("#c8a165", "#6b4f2a"), "#be123c"
PAL = {"받침": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "바퀴": ("#fb923c", "#9a3412"), "닻": ("#93c5fd", "#1e40af"), "진자": ("#86efac", "#15803d"), "추 통": ("#fde047", "#854d0e")}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def threads(i):
    """추의 실과 되감는 실(앞에서 본 줄)"""
    p, q, a = thread_line()
    c, y = (LUG_X + LUG_R, LUG_Y - LUG_R), cup_y(i) + CUP_H
    one = LineString([*[pol(RD, t, W) for t in range(int(a) - 200, int(a) + 1, 5)], p, q, *[pol(LUG_R, t, c) for t in range(int(a) + 5, 181, 5)], (LUG_X, y + LOOP), (LUG_X - CUP_RI, y - 4.0), (LUG_X + CUP_RI, y - 4.0), (LUG_X, y + LOOP)])
    two = LineString([*[pol(RD, t, W) for t in range(225, 89, -5)], (XO + 14.0, W[1] + RD), (XO + 14.0, W[1] + RD - 8.0)])
    return [g.buffer(0.45) for g in (one, two)]


def cup_y(i):
    return CUP_TOP - (float(path0()["phi"][i]) - float(path0()["phi"][0])) * DEG * RD


def handle():
    return sk(0, 0, 0, SK_H).rotate((0, 90, 0)).translate((XO + 14.0 - SK_H / 2, W[1] + RD - 9.0, ZS))


@lru_cache(None)
def front(i):
    """앞에서 본 윤곽들(뒤에 있는 것부터)"""
    d = {**statics(), **movers(i), "되감기 꼬치": handle()}
    ks = ["받침", "추 통", "바퀴 축 꼬치", "바퀴", "닻", *(f"꼬치 {h}" for h in H_B), "되감기 꼬치", "덮개", "닻 꼬치", "진자"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def swing_graph(f, x0, y0, w, h, psi, phi):
    """왕복 두 번 동안의 진자 각(위)과 바퀴 각(아래). glm 이 쓴 것을 줄임"""
    gap, ch = 24, (h - 24) / 2
    for top, v, lo, hi, marks, col in ((y0, np.asarray(psi), -6.0, 6.0, ((-4, "왼쪽 4도"), (0, "0도"), (4, "오른쪽 4도")), "#1e40af"), (y0 + ch + gap, np.asarray(phi) - phi[0], -1.0, 26.0, ((0, "0도"), (12, "12도"), (24, "24도")), "#b45309")):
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
    f.text(20, 48, "진자(초록)를 흔들면 닻(파랑)의 두 끝이 바퀴(주황)의 이를 하나씩 놓아 줘요", "s", "start", px=True)
    f.at(440, 800, 3.45)
    board(f)
    v = front(20)
    for k, (g, c) in v.items():
        f.path(g, *c, 0.9, 0.35 if k == "덮개" else 0.95)
        if k == "바퀴":
            for t in threads(20):
                f.path(t, THR, THR, 0.5)
    f.label(52.0, 139.0, 122, 176, "닻", "start")
    f.label(6.0, A[1] - LB, 128, 150, "진자의 손잡이", "start")
    f.label(50.0, 60.0, 128, 60, "탈진 바퀴", "start")
    f.label(60.0, 14.0, 128, 24, "살창 덮개", "start")
    f.label(XO + 14.0, W[1] + RD - 8.0, 128, 104, "되감는 실", "start")
    f.label(LUG_X - 8.0, cup_y(20) + 10.0, -100, 34, "추 통", "middle")
    f.text(960, 90, "덮개와 진자를 떼고 크게 본 모습", "t", "start", px=True)
    q = path0()
    for i, x, cap in ((int(np.argmax(np.diff(q["phi"][:NSTEP // 2]))) + 2, 1040, "이를 막 잡은 때"), (NSTEP // 2, 1270, "끝까지 더 민 때")):
        f.at(x + 45 * 5.6, 220 + 125 * 5.6, 5.6)
        win = box(-64, 106, -26, 144)
        for g, c in ((wheel_plan(), PAL["바퀴"]), (anchor_plan(), PAL["닻"])):
            c0, a = (W, float(q["phi"][i])) if c is PAL["바퀴"] else (A, float(q["psi"][i]))
            f.path(shift(rot(g, a), c0).intersection(win), *c, 1.0, 0.95)
        f.text(x, 345, cap, "s", "middle", px=True)
    f.text(960, 368, f"끝까지 밀면 바퀴가 {q['back'][0]:.1f}도 뒤로 가요(되튐)", "s", "start", px=True)
    f.text(960, 420, "위는 진자의 각, 아래는 바퀴가 돈 각이에요", "t", "start", px=True)
    swing_graph(f, 1040, 440, 330, 330, np.concatenate([q["psi"], q["psi"][1:]]), np.concatenate([q["phi"], q["phi"][1:] + PIT]))
    f.text(1205, 792, "왕복 두 번", "s", "middle", px=True)
    K.notes(f, 826, ["● 진자가 한 번 오갈 때 바퀴는 이 하나(12도)만큼 가요.", "● 갈색 선이 잠깐 내려가는 데가 되튐이에요."], x=960)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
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
    at = {"base": (240, 300, 2.3), "cover": (670, 300, 2.3), "wheel": (1130, 230, 2.4), "anchor": (980, 580, 2.4), "rod": (1280, 580, 2.4), "cup": (520, 660, 2.6)}
    more = {"base": ["굵은 기둥에 닻을 끼워요"], "cover": ["살 사이 6 mm쯤이라 손가락이 안 들어가요"], "wheel": [f"이 {NT}개, 이끝 지름 {2 * R:g}, 감개 지름 {2 * RD:g}"], "anchor": [f"구멍 지름 {2 * (PR + CL):.1f}"], "rod": [f"축에서 손잡이까지 {LB:g}"], "cup": [f"100원 동전 {COINS}개가 들어가요"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "준비물: " + ", ".join(f"{a.split('(')[0]} {b}" for a, b in BUY) + ".",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def tall_sheet(more):
    """K.step_sheet 를 그대로 쓰되 칸의 위쪽을 more mm 늘려 뒤판보다 높은 받침이 안 잘리게 함"""
    src, at = inspect.getsource(K.step_sheet), "bx0, by0, bx1, by1 = R(box(xa, ya, xb, yb)).bounds\n"
    assert src.count(at) == 1
    space = dict(vars(K))
    col = "        for i in range(i0, i1 + 1):\n            f.text(*RP("
    assert src.count(col) == 1
    src = src.replace(col, col.replace("            f.text", f"            if st.get('old') and abs(X0 + PITCH * i) < {XO + 3:g}:\n                continue\n            f.text"))      # 받침에 반쯤 가려지는 줄 이름은 안 씀
    exec(src.replace(at, at + f"    by1 += {more!r}\n"), space)
    return space["step_sheet"]


def draw_steps():
    q, T, th = front(0), GUIDE["steps"], threads(0)
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, whl, cov, rod, cup = only("받침"), only("바퀴", "닻", "바퀴 축 꼬치"), only("덮개"), only("진자", "닻 꼬치"), only("추 통", "되감기 꼬치")
    all_ = base + whl + th + rod
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=only("바퀴") + th),
        dict(cap=T[2], new=whl, old=base),
        dict(cap=T[3], new=th, old=base + whl, arrows=[(-30, 112, -62, 126), (40, 101, 72, 101)]),
        dict(cap=T[4], new=cov, old=base + whl, sk=H1, stack=[("뒤판", K.BOARD_T, "board"), ("받침", ZB, "new"), ("받침의 벽", ZC0 - ZB, "new"), ("덮개", ZC1 - ZC0, "new")], stack_title="받침 꼬치 옆모습"),
        dict(cap=T[5], old=base + whl + cov, sk=H2, sk_old=H1),
        dict(cap=T[6], new=rod, old=base + whl + cov, sk_old=list(H_B)),
        dict(cap=T[7], new=cup, old=all_, sk_old=list(H_B)),
        dict(cap=T[8], old=all_ + cup, sk_old=list(H_B), arrows=[(14, 128, 30, 130), (-14, 128, -30, 130), (LUG_X, 60, LUG_X, 40)]),
    ]
    return tall_sheet(YTOP - K.hole("A15")[1] - 7 + 3)(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=460,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 받침의 위 끝은 뒤판보다 높아요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def cord(pts, r=0.6):
    """점들을 잇는 실"""
    out = []
    for a, b in zip(pts, pts[1:]):
        out.append(mf.Manifold.batch_hull([mf.Manifold.sphere(r, 10).translate(tuple(map(float, p))) for p in (a, b)]))
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


def cords(cup=True):
    p, q, a = thread_line()
    c, y = (LUG_X + LUG_R, LUG_Y - LUG_R), cup_y(0) + CUP_H
    z = lambda g: [(*v, ZS) for v in g]                                       # noqa: E731
    r = RD + 0.7
    one = z([pol(r, t, W) for t in range(int(a) - 200, int(a) + 1, 10)] + [q] + [pol(LUG_R + 0.7, t, c) for t in range(int(a) + 10, 181, 10)] + [(LUG_X - 0.7, y + LOOP)])
    two = z([pol(r, t, W) for t in range(225, 89, -9)] + [(XO + 14.0, W[1] + r)] + ([(XO + 14.0, W[1] + RD - 6.0)] if cup else []))
    ring = z([(LUG_X, y + LOOP), (LUG_X - CUP_RO - 0.8, y - 4.0), (LUG_X, y + LOOP), (LUG_X + CUP_RO + 0.8, y - 4.0)])
    return cord(one), cord(two), cord(ring)


def coins():
    return K.prism(circ(12.0), CUP_F, CUP_F + 1.8 * COINS).rotate((-90, 0, 0)).translate((LUG_X, cup_y(0), ZS))


def steps3d():
    T, mv, st = GUIDE["steps"], movers(0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    one, two, ring = cords()
    return dict(turn=0, view=dict(az=-24, el=16), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("wheel", mv["바퀴"]), dict(kind="buy", label=f"면실 {L_DRIVE} cm(추의 실)", solid=one), dict(kind="buy", label=f"면실 {L_REW} cm(되감는 실)", solid=two)]),
        dict(text=T[2], add=[pr("base", st["받침"]), s_(SK_W, "받침 가운데", st["바퀴 축 꼬치"]), pr("anchor", mv["닻"])]),
        dict(text=T[3], add=[]),
        dict(text=T[4], add=[pr("cover", st["덮개"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1)]),
        dict(text=T[5], add=[s_(SK_B, h, st[f"꼬치 {h}"]) for h in H2]),
        dict(text=T[6], add=[pr("rod", mv["진자"]), s_(SK_PIN, "진자 허브", mv["닻 꼬치"])]),
        dict(text=T[7], add=[pr("cup", mv["추 통"]), dict(kind="buy", label=f"100원 동전 {COINS}개", solid=coins()), dict(kind="buy", label="추 통에 묶은 실", solid=ring), s_(SK_H, "되감는 실 끝", handle())]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
