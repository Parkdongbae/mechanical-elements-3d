# 318 시계 속도 조절기 — 출력만으로 만들기
# 뽑은 소용돌이 스프링의 힘으로 균형 바퀴가 스스로 좌우로 흔들린다. 레버의 두 핀이 스프링의 바깥 원호 한 자리를 사이에 끼워, 핀에서 바퀴 쪽만 일한다. 레버를 옮기면 일하는 길이가 달라져 빠르기가 달라진다.
# 원본(src/mm507/models/m318.ts, kit/k318.ts, docs/mm507-sheets/318.md)과 다르게 한 것(까닭은 GUIDE.simplify): 앞뒤 차례(레버와 스프링이 바퀴 뒤), 레버가 도는 고리가 받침에 붙음, 스프링 감김 수와 두께(바깥 원호가 얇음), 흔들리는 각(멈춤 기둥),
#   레버가 다섯 구멍에 멈춤(꼬치), 두 핀을 넓고 낮게, 바퀴 테의 위쪽만 두껍게(손잡이와 무게를 맞춤), 바퀴를 앞에서 막는 앞틀.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 각은 반시계가 +, 오른쪽이 0도. 바퀴 축이 C.
import base64
import io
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
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402


def _one_thread():
    """일꾼으로 불렸을 때 입체 셈(manifold)이 실 하나로만 돌게(n311 과 같음): 처음 셈할 때 보이는 코어 수로 실의 수가 정해지므로, 잠깐 코어 하나만 보이게 하고 한 번 셈한 뒤 되돌림"""
    if sys.platform != "win32":
        return
    import ctypes
    k = ctypes.WinDLL("kernel32")
    k.GetCurrentProcess.restype = ctypes.c_void_p
    a, b = ctypes.c_size_t(), ctypes.c_size_t()
    h = ctypes.c_void_p(k.GetCurrentProcess())
    if k.GetProcessAffinityMask(h, ctypes.byref(a), ctypes.byref(b)) and k.SetProcessAffinityMask(h, ctypes.c_size_t(a.value & -a.value)):
        try:
            _ = (mf.Manifold.sphere(9.0, 256) - mf.Manifold.sphere(9.0, 256).translate((3.0, 1.0, 0.0))).volume()
        finally:
            k.SetProcessAffinityMask(h, a)


if sys.argv[1:2] == ["--job"]:
    _one_thread()

NO = 318
NAME = "시계 속도 조절기"
MODEL = "m318"
DEG = math.pi / 180
G9 = 9.81
H50 = X.HOLD

# ═════════════════ 원본 값(kit/k318.ts K318) ═════════════════
OR_RIM, OR_F, OR_TURN = 0.95, 1.02485 / 0.97687, 3.0  # 테의 반지름(모델 단위), 빠름과 느림의 빠르기 비, 나선의 감김 수
R = 64.0                                              # 바퀴 테의 바깥 반지름
U = R / OR_RIM                                        # 모델 1 단위의 mm

# ═════════════════ 스프링(바퀴 축이 원점) ═════════════════
RA, RI, TURN = 44.0, 13.6, 1.75                       # 바깥 원호의 반지름, 안쪽 끝의 반지름, 나선의 감김 수
A0, A1 = 188.5, 340.0                                 # 원호의 두 끝(스터드 쪽, 나선이 시작하는 쪽)
T_S, T_A = 1.8, 1.4                                   # 띠의 두께: 감긴 데, 바깥 원호(핀이 지나는 데가 얇아 잘 휘므로 느림과 빠름의 차이가 커짐)
R_COL = 9.5                                           # 안쪽 끝이 붙는 통의 반지름
LEV = (220.0, 245.0, 270.0, 298.0, 326.0)             # 레버가 멈추는 다섯 자리(왼쪽 끝이 느림, 오른쪽 끝이 빠름)
PIN_G, PIN_T, PIN_A = 0.72, (7.4, 6.6), 13.0                 # 핀과 띠의 틈(한쪽), 바깥 핀과 안쪽 핀의 두께(지름 쪽), 핀이 띠를 따라 뻗은 각의 반
HEX, NUB = 12.6, (8.4, 1.7)                           # 바퀴를 돌리는 육각의 마주 보는 변 사이, 방향을 정하는 턱의 끝과 반폭
HEX_G = 0.15                                          # 육각과 바퀴 구멍의 틈(한쪽)

# ═════════════════ 바퀴 ═════════════════
RIN, R_HUB, SP_W = 54.0, 16.0, (4.5, 3.5)             # 테의 안 반지름, 통의 반지름, 살의 반폭(안쪽, 바깥쪽)
SPOKE = (15.0, 165.0, 270.0)                          # 세 살의 자리(원본은 사이 각 110, 110, 140도)
R_H, RK, A_H = 33.5, 8.0, 270.0                       # 손잡이의 자리와 반지름
RIB = 1.5                                             # 바퀴 손잡이 둘레의 낮은 턱의 높이
STOP_R, STOP_A, STOP_B = (20.0, 34.0), 90.0, 50.5       # 멈춤 기둥: 안팎 반지름, 가운데 각, 바퀴가 멈추는 각. 옆면은 그 각까지 돈 살의 옆면과 나란해서 살이 넓은 면으로 닿음

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB, ZS = 4.0, 2.0                                     # 받침 바닥, 레버가 지나가는 얕은 자리의 바닥
ZL0, ZL1 = 2.6, 8.8                                   # 레버의 판
ZBO = 9.3                                             # 받침 가운데 통의 앞(레버가 그 둘레를 돎)
Z0, Z1 = 9.9, 28.9                                    # 스프링 띠
ZPI = 12.4                                            # 두 핀의 앞 끝
ZC, ZX = 30.1, 40.7                                   # 스프링 통의 턱(바퀴가 앉음), 육각의 앞 끝
ZW1 = 40.1                                            # 바퀴의 앞면
ZF0, ZF1 = 41.3, 52.8                                 # 앞틀
ZH, ZHW = 43.0, 57.5                                  # 레버 손잡이와 바퀴 손잡이의 앞 끝
Z_AX = 54.0                                           # 앞틀 꼬치의 앞 끝(뒤끝은 뒤판 뒷면과 나란함)

# ═════════════════ 레버와 받침 ═════════════════
RB, RL0, RL1 = 11.0, 11.65, 30.2                      # 받침 가운데 통, 레버 고리의 안과 밖
ARM_W = 8.5                                         # 레버 팔의 반폭
FT0, FT1, FT_A = 70.0, 89.3, 40.0                      # 레버 발의 안팎 반지름, 반쪽 각(넓어야 손잡이를 밀 때 안 끼임)
KN = (67.4, 84.9, 17.0)                               # 레버 손잡이 뿌리의 안팎 반지름, 반폭
KN_Z = (14.5, 34.0)                                   # 손잡이가 완만하게 휘어 턱 위를 넘어 바깥으로 나가는 높이
KN_IN, KN_IZ, KN_E, KN_O, KN_T = 62.2, 27.0, 5.7, 1.7, 1.0    # 손잡이 뿌리를 바퀴 뒤(바퀴의 뒷면은 30.1)에서 안쪽으로 굵게: 밑의 안쪽 반지름, KN[0] 보다 안쪽인 데가 끝나는 높이, 바깥 면이 나가는 몫(안쪽 면의 배). 뿌리 둥글림의 높이, 바깥쪽 폭(턱까지 자리가 좁아 타원)
R_LK = 80.0                                           # 멈춤 꼬치의 자리
LIP_R, LIP_W, LIP_O = 87.7, 90.0, 95.1                # 레버 발을 덮는 턱의 안쪽, 벽의 안쪽, 벽의 바깥
LIP_A = (169.5, 370.5)                                # 턱이 있는 각
RF0, RF1 = 60.6, 69.2                                 # 앞틀 고리의 안팎
C = K.hole("K11")
H_F = ["A11", "U11", "A12", "U12", "A13", "U13", "B14", "T14", "B15", "T15", "D15", "R15", "D13", "R13", "D14", "R14", "B13", "T13", "C13", "S13"]      # 앞틀과 받침을 함께 꿰는 꼬치
H_L = ["K1", "F2", "P2", "B4", "T4", "B7", "T7"]      # 받침만 꿰는 꼬치(턱 바깥)
H_R = ["E11", "F11"]                                  # 스터드 R 을 꿰는 꼬치
H_C = "K11"
SK_F, SK_G, SK_L, SK_K = 60, 25, 20, 60                         # 앞틀·축 꼬치, 스터드와 받침 꼬치, 멈춤 꼬치
PAD = 5.6                                             # 꼬치 둘레 통의 반지름


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def rot(g, a, o=(0, 0)):
    return affinity.rotate(g, a, origin=o)


def shift(g, c):
    return affinity.translate(g, *c)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def turned(pts, c=(0.0, 0.0), n=128):
    """[(반지름, 높이)] 옆모습을 세운 축으로 한 바퀴 돌린 입체"""
    return K.CM.cross_section(Polygon([(0.0, pts[0][1]), *pts, (0.0, pts[-1][1])])).revolve(n).translate((*c, 0.0))


def sk(c, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, c, 32), z0, z1)


def sector(r0, r1, a0, a1, n=48, c=(0.0, 0.0)):
    a = np.linspace(a0, a1, n)
    return Polygon([pol(r1, t, c) for t in a] + [pol(r0, t, c) for t in a[::-1]])


def bar(r0, r1, w0, w1, a):
    """a 도 쪽으로 뻗은 막대(반폭 w0 에서 w1)"""
    return rot(Polygon([(r0, -w0), (r1, -w1), (r1, w1), (r0, w0)]), a)


def clean(m):
    """한 평면의 자잘한 세모를 합쳐 STL 로 적어도 물샐틈없게"""
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def off(h):
    """뒤판 구멍의 자리(바퀴 축에서 잰)"""
    p = K.hole(h)
    return (p[0] - C[0], p[1] - C[1])


def home(m):
    return m.translate((C[0], C[1], 0.0))


# ═════════════════ 스프링 띠의 셈(늘어나지 않고 크게 휘는 띠) ═════════════════
EPS = 0.02


@lru_cache(None)
def spine(n):
    """쉬는 띠의 가운데 선을 고르게 n 칸으로 나눈 점들, 길이, 점마다의 각(도). 스터드에서 안쪽 끝으로"""
    a = np.linspace(A0, A1 + 360 * TURN, 20001)
    r = RA - (RA - RI) * np.clip((a - A1) / (360 * TURN), 0, 1)
    x, y = r * np.cos(a * DEG), r * np.sin(a * DEG)
    s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]
    t = np.linspace(0, s[-1], n + 1)
    return np.c_[np.interp(t, s, x), np.interp(t, s, y)], float(s[-1]), np.interp(t, s, a)


def thick(ang, t=T_S):
    """각 ang 자리의 띠 두께: 바깥 원호는 T_A, 소용돌이가 시작한 뒤 90도 동안 완만하게 T_S 로. t 는 감긴 데의 두께(뽑기 오차만큼 온 띠가 함께 달라짐)"""
    u = np.clip((np.asarray(ang, float) - A1) / 90.0, 0.0, 1.0)
    return T_A + (T_S - T_A) * u * u * (3 - 2 * u) + (t - T_S)


class Rod:
    """띠를 칸마다의 각으로 나타내 휨 에너지와 핀의 벌(매끈한 눌림)과 끝점 조건을 함께 푸는 뉴턴 셈. 바깥 끝은 스터드에, 안쪽 끝은 바퀴와 함께 도는 통에 붙박임"""

    def __init__(self, n=160, E=2800.0, t=T_S, b=Z1 - Z0):
        self.n, self.t = n, t
        self.X0, self.L, self.ang = spine(n)
        d = np.diff(self.X0, axis=0)
        self.h = np.hypot(d[:, 0], d[:, 1])
        self.phi0 = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
        self.tt = thick(self.ang, t)                  # 이음 자리마다의 두께
        self.EI = E * b * self.tt ** 3 / 12
        self.kb = self.EI / np.r_[self.h[0] / 2, (self.h[1:] + self.h[:-1]) / 2, self.h[-1] / 2]
        self.k0 = np.diff(self.phi0)
        self.reset()

    def reset(self):
        self.phi, self.lam = self.phi0.copy(), np.zeros(2)

    def solve(self, th, pins=(), kp=800.0, it=80):
        """바퀴를 th 도 돌렸을 때. pins [(각, 안쪽 틈, 바깥 틈)]: 그 자리의 띠가 원호에서 안팎으로 갈 수 있는 거리"""
        n, h, T = self.n, self.h, th * DEG
        phi, lam, i = self.phi.copy(), self.lam.copy(), np.arange(self.n)
        c, s, e0 = math.cos(T), math.sin(T), self.X0[-1]
        end = np.array([c * e0[0] - s * e0[1], s * e0[0] + c * e0[1]])
        idx = [(int(np.argmin(abs(self.ang - a))), gi, go) for a, gi, go in pins]
        for k in range(it):
            Gx, Gy = -h * np.sin(phi), h * np.cos(phi)
            px, py = self.X0[0, 0] + np.r_[0, np.cumsum(Gy)], self.X0[0, 1] + np.r_[0, np.cumsum(-Gx)]
            m = np.r_[phi[0] - self.phi0[0], np.diff(phi) - self.k0, self.phi0[-1] + T - phi[-1]] * self.kb
            g = m[:-1] - m[1:] + lam[0] * Gx + lam[1] * Gy
            H = np.zeros((n, n))
            H[i[:-1], i[1:]] = H[i[1:], i[:-1]] = -self.kb[1:-1]
            H[i, i] = self.kb[:-1] + self.kb[1:] - lam[0] * Gy + lam[1] * Gx
            self.pf = []
            for j, gi, go in idx:
                r = math.hypot(px[j], py[j])
                q1, q2 = r - RA - go, RA - r - gi
                w1, w2 = math.hypot(q1, EPS), math.hypot(q2, EPS)
                v = kp * ((q1 + w1) - (q2 + w2)) / 2
                self.pf.append(v)
                J = np.zeros(n)
                J[:j] = (Gx[:j] * px[j] + Gy[:j] * py[j]) / r
                g = g + v * J
                H += kp * ((1 + q1 / w1) + (1 + q2 / w2)) / 2 * np.outer(J, J)
            A = np.zeros((n + 2, n + 2))
            A[:n, :n], A[:n, n], A[n, :n], A[:n, n + 1], A[n + 1, :n] = H, Gx, Gx, Gy, Gy
            q = np.linalg.solve(A, -np.r_[g, px[-1] - end[0], py[-1] - end[1]])
            w = float(abs(q[:n]).max())
            f = min(1.0, 0.15 / w) if w > 0 else 1.0
            phi, lam = phi + f * q[:n], lam + f * q[n:]
            if w < 1e-8:
                break
        else:
            raise RuntimeError(f"띠 셈이 안 멈춤: {th}도 {pins}")
        self.phi, self.lam, self.xy, self.m = phi, lam, np.c_[px, py], m
        self.M = float(m[-1] - end[0] * lam[1] + end[1] * lam[0])      # 바퀴를 되돌리는 돌림힘 N mm
        self.F = float(np.hypot(*lam))                # 축을 옆으로 미는 힘 N
        self.eps = float((abs(m) / self.EI * self.tt / 2).max())      # 겉의 늘어난 몫
        return self


def pins_at(a, g=(PIN_G, PIN_G), w=PIN_A - 1.0):
    """레버가 a 도에 있을 때 두 핀이 띠를 막는 자리들"""
    return [(a + k * w, *g) for k in (-1.0, -0.5, 0.0, 0.5, 1.0)]


def curve(a, g=(PIN_G, PIN_G), E=2800.0, t=T_S, top=64.0, step=4.0, n=160, keep=()):
    """바퀴 각마다의 표: [(각, 돌림힘, 옆 힘, 겉 응력, 핀 바깥의 띠가 움직인 거리, 핀 힘)] 과 keep 각의 모양"""
    rod, out, shp = Rod(n, E, t), [], {}
    dead = rod.ang < a - PIN_A - 1.0
    for sg in (1, -1):
        rod.reset()
        for th in np.arange(0.0 if sg > 0 else step, top + 0.01, step):
            rod.solve(sg * th, pins_at(a, g))
            out.append((sg * th, rod.M, rod.F, rod.eps * E, float(np.hypot(*(rod.xy - rod.X0)[dead].T).max()) if dead.any() else 0.0, max(abs(v) for v in rod.pf)))
            if sg * th in keep:
                shp[sg * th] = rod.xy.copy()
    return np.array(sorted(out)), shp


# ═════════════════ 스프링(뽑는 자세 그대로: 뒷면이 바닥) ═════════════════
def hex_plan(e=0.0):
    g = unary_union([K.hex_shape(0, 0, HEX, 0.0), box(0, -NUB[1], NUB[0], NUB[1])])
    return g.buffer(e, join_style=2) if e else g


BLK = box(-65.6, -5.6, -39.8, 5.6).buffer(-1.0).buffer(1.0, 16)                    # 스터드 R(스프링 바깥 끝의 덩이)


def inner_block():
    """띠의 안쪽 끝을 통에 잇는 토막(띠가 곧게 들어감)"""
    a = A1 + 360 * TURN
    return sector(R_COL - 1.5, RI + 2.1, a, a + 42.0).buffer(-0.8).buffer(0.8, 16).union(sector(R_COL - 1.5, RI + 2.1, a, a + 20.0))


def strip(xy, t):
    """점마다의 두께가 t 인 띠"""
    d = np.gradient(xy, axis=0)
    nr = np.c_[-d[:, 1], d[:, 0]] / np.hypot(*d.T)[:, None] * (np.broadcast_to(t, len(xy)) / 2)[:, None]
    return unary_union([Polygon([xy[i] + nr[i], xy[i + 1] + nr[i + 1], xy[i + 1] - nr[i + 1], xy[i] - nr[i]]).buffer(0.002) for i in range(len(xy) - 1)])


@lru_cache(None)
def spring_plan(th=0.0, lev=270.0):
    """띠, 안쪽 통, 스터드 덩이가 이어진 윤곽(뿌리를 둥글림)"""
    if th:
        rod = Rod(320)
        for u in np.arange(8.0, abs(th) + 7.9, 8.0):
            rod.solve(math.copysign(min(u, abs(th)), th), pins_at(lev))
        xy = rod.xy
    else:
        xy = spine(700)[0]
    p, q = xy[0], xy[-1]
    a, b = (xy[0] - xy[1]) / np.hypot(*(xy[0] - xy[1])), (xy[-1] - xy[-2]) / np.hypot(*(xy[-1] - xy[-2]))
    line = np.r_[[p + 2.5 * a], xy, [q + 1.0 * b]]
    g = unary_union([strip(line, np.r_[T_A, thick(spine(len(xy) - 1)[2]), T_S]), rot(circ(R_COL).union(inner_block()), th), BLK])
    root = circ(RI + 2.1).union(box(-50.0, -12.0, -40.3, -3.0))
    return Polygon(big(unary_union([g, X.fillet(g, 1.5).intersection(root)])).exterior).buffer(0.3, 16).buffer(-0.3, 16).simplify(0.004)


def spring_local(th=0.0, lev=270.0):
    g = spring_plan(th, lev)
    m = K.prism(g, Z0, Z1) + K.prism(circ(R_COL), Z1 - 0.01, ZC) + K.prism(rot(hex_plan(), th), ZC - 0.01, ZX)
    m = m - K.prism(circ(K.TURN_D / 2, n=64), 0, 99)
    for h in H_R:
        m = m - K.prism(K.fit_hole(*off(h)), 0, 99)
    return m


# ═════════════════ 바퀴(뽑는 자세: 뒷면이 바닥) ═════════════════
@lru_cache(None)
def rim_top():
    """위쪽 두 살 사이의 테만 안으로 두껍게 해 손잡이와 무게를 맞춤: 그 안쪽 반지름(반씩 좁힘). 안쪽 가장자리도 축을 가운데로 도는 원이라 돌면서 다가오는 데가 없음"""
    lo, hi = 25.0, RIN
    for _ in range(18):
        d = (lo + hi) / 2
        lo, hi = (lo, d) if wheel_mass(d)[1][1] < 0 else (d, hi)
    return (lo + hi) / 2


@lru_cache(None)
def wheel_plan(d=None):
    d = rim_top() if d is None else d
    g = unary_union([circ(R, n=256).difference(circ(RIN, n=256)), sector(d, RIN + 1.0, SPOKE[0], SPOKE[1], 120), circ(R_HUB), *(bar(5.0, RIN + 3.0, *SP_W, a) for a in SPOKE), circ(RK + 5.0, pol(R_H, A_H)), bar(5.0, R_H + 15.0, 9.0, 9.0, A_H)])
    return X.fillet(g, 5.0).intersection(circ(R, n=256)).difference(hex_plan(HEX_G)).simplify(0.004)


def knob_plan_w(e=0.0):
    return circ(RK + e, pol(R_H, A_H), 64)


@lru_cache(None)
def rib_plan(e=0.0):
    """손잡이 둘레의 낮은 턱"""
    g = circ(RK + KR + 0.2, pol(R_H, A_H))
    return g.buffer(e) if e else g


RKB = 2.5                                             # 바퀴 손잡이의 속 구멍
KR = 2.9                                              # 손잡이 뿌리의 둥글림


@lru_cache(None)
def wheel_local():
    m = K.prism(wheel_plan(), ZC, ZW1) + K.prism(circ(12.0).difference(hex_plan(HEX_G)), ZW1 - 0.01, ZX)
    m = m + K.prism(rib_plan(), ZW1 - 0.01, ZW1 + RIB)
    u, z = np.linspace(0, math.pi / 2, 9), ZW1 + RIB
    m = m + turned([(RK + KR, z - 0.01), *[(RK + KR - KR * math.sin(t), z + KR - KR * math.cos(t)) for t in u[1:]], (RK, ZHW - 1.2), (RK - 1.2, ZHW)], pol(R_H, A_H), 64)
    return m - K.prism(circ(RKB, pol(R_H, A_H), 48), 0, 99)      # 손잡이 속의 긴 구멍: 둘레에 벽이 생겨 튼튼하고 가벼움


def weigh(g, h):
    """뽑은 판(윤곽 g, 높이 h)의 1 제곱 mm 마다의 무게로 본 (무게 g, 무게 중심, 축 둘레 관성 g mm2): 벽 네 겹과 위아래 껍데기, 속 15퍼센트"""
    M, S, J = 0.0, np.zeros(2), 0.0
    core = g.buffer(-1.7)
    for q, k in ((g, h * 1.24e-3), (core, -0.85 * max(h - 2 * X.SKIN, 0.0) * 1.24e-3)):
        for p in getattr(q, "geoms", [q]):
            for r, s in ((p.exterior, 1), *((v, -1) for v in p.interiors)):
                c = shapely.get_coordinates(r)
                x0, y0, x1, y1 = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
                w = x0 * y1 - x1 * y0
                s2 = s * math.copysign(1.0, w.sum())
                M += k * s2 * w.sum() / 2
                S += k * s2 * np.array([((x0 + x1) * w).sum(), ((y0 + y1) * w).sum()]) / 6
                J += k * s2 * (w * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1)).sum() / 12
    return M, S / M, J


def wheel_mass(d=None):
    """바퀴와 스프링 통이 함께 도는 무게 g, 무게 중심(축에서), 관성 g mm2(띠는 3분의 1만 함께 움직이는 것으로)"""
    ho, ax = circ(RKB, pol(R_H, A_H), 48), circ(K.SKEWER_REF / 2 + 0.2)
    parts = [(wheel_plan(d).difference(ho), ZW1 - ZC), (circ(12.0).difference(hex_plan(HEX_G)), ZX - ZW1), (rib_plan().difference(ho), RIB), (knob_plan_w().difference(ho), ZHW - ZW1 - RIB), (circ(R_COL).difference(ax), ZC - Z0), (hex_plan().difference(ax), ZX - ZC)]
    w = [weigh(*p) for p in parts]
    M = sum(q[0] for q in w)
    c = sum(q[0] * q[1] for q in w) / M
    xy, L, _a = spine(400)
    ms = L * float(thick(_a).mean()) * (Z1 - Z0) * 1.24e-3
    return M + ms / 2, c, sum(q[2] for q in w) + ms / 3 * float((xy ** 2).sum(1).mean())


# ═════════════════ 레버(뽑는 자세: 뒷면이 바닥, 270도 쪽) ═════════════════
def pin_plan(s, e=0.0):
    """두 핀. s 1: 바깥 핀, 빼기 1: 안쪽 핀(띠를 따라 넓은 핀)"""
    a, b = (RA + T_A / 2 + PIN_G, RA + T_A / 2 + PIN_G + PIN_T[0]) if s > 0 else (RA - T_A / 2 - PIN_G - PIN_T[1], RA - T_A / 2 - PIN_G)
    g = sector(a, b, 270 - PIN_A, 270 + PIN_A).buffer(-1.6).buffer(1.6, 16)
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def lever_plan(e=0.0):
    foot = sector(FT0, FT1, 270 - FT_A, 270 + FT_A, 120)
    g = unary_union([circ(RL1), box(-ARM_W, -FT0 - 3, ARM_W, -5), foot, sector(KN_IN - KN_E - 1.8, FT0 + 3, 249.0, 291.0), pin_plan(1).union(pin_plan(-1)).buffer(PF + 0.2, 16).convex_hull])      # 핀이 팔보다 넓어 그 밑까지 판을 넓힘(출력할 때 안 뜸)
    g = X.fillet(g, 4.0).buffer(-1.0).buffer(1.0, 16).difference(circ(RL0))
    return g.buffer(e, 16) if e else g.simplify(0.004)


def knob_plan(e=0.0, d=0.0, a=None):
    """레버 손잡이의 단면. d: 바깥으로 나간 만큼, a: 안쪽 면의 반지름"""
    a0, b, w = KN
    g = box(-w, -b - KN_T * d, w, -(a0 if a is None else a) - d).buffer(-4.5).buffer(4.5, 16)
    return g.buffer(e, 16) if e else g


def knob_curve(n=33):
    """손잡이의 (높이들, 안쪽 면, 바깥 면의 축에서의 거리): 뿌리는 안쪽으로 굵고, 위는 꺾인 데 없이 바깥으로 휘어 나감"""
    z = np.linspace(ZL1, KN_Z[1], n)
    s3 = lambda z0: (lambda t: t * t * (3 - 2 * t))(np.clip((z - z0) / (KN_Z[1] - z0), 0, 1))      # noqa: E731
    return z, KN_IN + (KN[0] + KD - KN_IN) * s3(ZL1), KN[1] + KN_T * KD * s3(KN_Z[0])


PF = 2.2                              # 두 핀의 바깥쪽 뿌리의 둥글림
R_SL = 1.4                            # 홈 쪽 뿌리의 둥글림(홈의 바닥은 띠보다 이만큼 뒤)
KD = 10.4                              # 손잡이가 바깥으로 나간 길이


@lru_cache(None)
def lever_local():
    foot = lever_plan()
    m = K.prism(foot, ZL0, ZL1)
    for k in range(4):                                # 발 바깥 가장자리를 45도로 깎음(받침의 턱 밑에 듦)
        r = FT1 - 0.5 * (k + 1)
        m = m - K.prism(circ(199).difference(circ(r + 0.25, n=360)), ZL1 - 0.5 * (4 - k), 99)
    n = [(1 - math.sin(t), KN_E * (1 - math.cos(t))) for t in np.linspace(0, math.pi / 2, 13)]
    cz, ca, _b = knob_curve(65)
    for (e0, z0), (e1, z1) in zip(n, n[1:]):          # 손잡이의 뿌리를 둥글림: 바깥쪽은 턱까지 자리가 좁아 눌린 타원으로 끝까지 매끈하게 이음
        lay = knob_plan(KN_E * e0, 0.0, float(np.interp(ZL1 + z0, cz, ca))).intersection(box(-99, -KN[1] - KN_O * e0, 99, 0)).intersection(circ(FT1 - 3.4 + e0, n=360))
        m = m + K.prism(lay.intersection(foot), ZL1 + z0 - 0.01, ZL1 + z1)
    slot = lambda q: sector(RA - T_A / 2 - PIN_G + q, RA + T_A / 2 + PIN_G - q, 200, 340, 200)      # noqa: E731
    pins = unary_union([pin_plan(1), pin_plan(-1)])
    a9, zg = np.linspace(0, math.pi / 2, 9), Z0 - R_SL
    both = sector(RA - 4.0, RA + 4.0, 270 - PIN_A + 1.6, 270 + PIN_A - 1.6)
    m = m - K.prism(slot(0.0).intersection(both), zg, 99)                      # 홈의 바닥을 조금 파서 둥근 뿌리를 크게
    g0, g1, o = RA - T_A / 2 - PIN_G, RA + T_A / 2 + PIN_G, 0.2
    arc = [(R_SL - R_SL * math.sin(t), R_SL - R_SL * math.cos(t)) for t in a9]
    for t0, t1 in zip(a9, a9[1:]):
        m = m + K.prism(pins.buffer(PF * (1 - math.sin(t0)), 8).difference(slot(-0.1)).simplify(0.01), ZL1 + PF * (1 - math.cos(t0)) - 0.02, ZL1 + PF * (1 - math.cos(t1)))      # 바깥쪽 뿌리
    fil = turned([(g0 - o, zg - o), (g0 + R_SL, zg - o), *[(g0 + e, zg + z) for e, z in arc], (g0 - o, zg + R_SL)], (0, 0), 240)
    fil = fil + turned([(g1 + o, zg - o), (g1 + o, zg + R_SL), *[(g1 - e, zg + z) for e, z in arc[::-1]], (g1 - R_SL, zg - o)], (0, 0), 240)
    m = m + (fil ^ K.prism(sector(RA - 5.0, RA + 5.0, 270 - PIN_A + 1.55, 270 + PIN_A - 1.55), zg - 9, zg + 9))      # 띠가 지나는 홈의 뿌리(띠의 뒤 가장자리까지만)
    q = [K.prism(knob_plan(0.0, float(b - KN[1]) / KN_T, float(a - (b - KN[1]) / KN_T)), float(z) - 0.005, float(z) + 0.005) for z, a, b in zip(*knob_curve(17))]
    m = m + K.prism(knob_plan(0.0, KD), KN_Z[1] - 0.01, ZH)
    for a, b in zip(q, q[1:]):
        m = m + mf.Manifold.batch_hull([a, b])
    for s in (1, -1):
        m = m + K.prism(pin_plan(s), ZL1 - 0.01, ZPI)
    m = m - K.prism(box(-K.TURN_D / 2, -R_LK, K.TURN_D / 2, 0), 19.0, 99)      # 구멍이 비스듬한 면을 뚫고 나오는 데는 안쪽으로 틈(얇은 날이 안 남음)
    return m - K.prism(circ(K.TURN_D / 2, (0, -R_LK), 64), 0, 99)


# ═════════════════ 받침(뽑는 자세 그대로) ═════════════════
LOW_F = [h for h in H_F if math.hypot(K.hole(h)[0] - C[0], K.hole(h)[1] - C[1]) > 90.5]      # 받침에 낮은 기둥이 있는 자리


def pad(h):
    """꼬치 둘레의 기둥. 맨 위 바깥 둘은 위로 길게 뻗어, 앞틀을 당길 때 디디는 자리가 꼬치에서 멀어짐"""
    x, y = off(h)
    g = circ(PAD, (x, y))
    return g.union(box(x - PAD, y, x + PAD, 51.6)) if h in ("B15", "T15") else g


@lru_cache(None)
def base_plan():
    g = unary_union([circ(LIP_O, n=360), *(pad(h).buffer(1.6, 32) for h in H_F + H_L)])
    g = g.buffer(9, 32).buffer(-9, 32)
    return big(g.intersection(box(-200, 8.4 - C[1], 200, 172.0 - C[1]))).simplify(0.01)


def way_plan():
    """레버가 지나는 얕은 자리(위쪽 트인 데로 넣어 아래로 돌림)"""
    return unary_union([circ(LIP_W, n=360), *(circ(PAD + 0.8, off(h)) for h in H_F if h not in LOW_F)]).buffer(1.5).buffer(-1.5)


LIP_Z = (6.9, 13.6)                                   # 처마 밑면이 벽과 만나는 높이, 턱의 앞면


def lip_solid():
    """레버 발을 덮는 턱: 벽과 45도로 내민 처마"""
    d = LIP_W - LIP_R
    prof = Polygon([(LIP_W, ZS), (LIP_O, ZS), (LIP_O, LIP_Z[1]), (LIP_R, LIP_Z[1]), (LIP_R, LIP_Z[0] + d), (LIP_W, LIP_Z[0])])
    return K.CM.cross_section(prof).revolve(720) ^ K.prism(sector(5.0, 130.0, *LIP_A, 60), -1, 99)


GLYPH = {"S": [(4, 6), (0, 6), (0, 3), (4, 3), (4, 0), (0, 0)], "L": [(0, 6), (0, 0), (4, 0)], "O": [(3.2, 6), (4, 6), (4, 0), (0, 0), (0, 6), (0.8, 6)], "W": [(0, 6), (1, 0), (2, 4), (3, 0), (4, 6)], "F": [[(4, 6), (0, 6), (0, 0)], [(0, 3), (3, 3)]], "A": [[(0, 0), (2, 6), (4, 0)]], "T": [[(0, 6), (4, 6)], [(2, 6), (2, 0)]]}


def word(t, h=3.6, w=0.9):
    """돋을새김 글자(속이 막힌 획이 없게 O 와 A 는 조금 트임)"""
    k, out = h / 6.0, []
    for i, ch in enumerate(t):
        q = GLYPH[ch]
        for line in (q if isinstance(q[0], list) else [q]):
            out.append(LineString([((i * 6.0 + x) * k, y * k) for x, y in line]).buffer(w / 2, cap_style=1, join_style=1))
    g = unary_union(out)
    return shift(g, (-(g.bounds[0] + g.bounds[2]) / 2, 0.0))


def marks():
    """받침의 턱 앞면에 돋은 다섯 눈금과 글자"""
    g = [bar(LIP_R + 0.3, LIP_O - 0.3, 0.8, 0.8, a) for a in LEV]
    for t, a in (("SLOW", 238.0), ("FAST", 307.5)):
        g.append(rot(shift(word(t), (0.0, -LIP_O + 1.7)), a - 270.0))
    return unary_union(g)


@lru_cache(None)
def base_local():
    m = K.prism(base_plan(), 0.0, ZB) - K.prism(way_plan(), ZS, 99)
    m = m + lip_solid() + K.prism(marks(), LIP_Z[1] - 0.01, LIP_Z[1] + 0.8) + turned([(RB + 0.35, ZS - 0.01), (RB, ZS + 0.35), (RB, ZBO - 0.5), (RB - 0.5, ZBO)])
    m = m + K.prism(BLK.buffer(1.0), ZS - 0.01, Z0)
    for h in H_L + LOW_F:
        m = m + K.prism(pad(h).difference(circ(LIP_W, n=360)), ZS - 0.01, LIP_Z[1])
    for h in H_F + H_L + H_R + [H_C]:
        m = m - K.prism(K.fit_hole(*off(h)), -1, 99)
    for a in LEV:
        m = m - K.prism(circ(K.TURN_D / 2, pol(R_LK, a), 64), -1, 99)
    return m


# ═════════════════ 앞틀(뽑는 자세: 앞면이 바닥) ═════════════════
ARM_F = 5.0                                           # 앞틀 세 팔의 반폭
ARMS = (45.0, 90.0, 135.0)
RING = (15.0, 165.0)                                # 앞틀 고리가 있는 각(아래쪽은 손잡이가 지나고 핀이 보이게 비움)


def stop_plan(e=0.0):
    """위쪽 두 살이 두 쪽으로 STOP_B 도 돌았을 때 그 사이에 남는 자리(바퀴 둘레로는 STOP_R 안팎)"""
    r = np.linspace(*STOP_R, 9)
    h = (180.0 - 2 * SPOKE[0]) / 2 - STOP_B - np.degrees(np.arcsin(spoke_w(r) / r))
    side = [pol(q, STOP_A + d) for q, d in zip(r, h)], [pol(q, STOP_A - d) for q, d in zip(r, h)]
    top = [pol(r[-1], STOP_A + d) for d in np.linspace(-h[-1], h[-1], 17)[1:-1]]
    return Polygon([*side[1], *top, *side[0][::-1]]).buffer(-1.5).buffer(1.5 + e, 16)


@lru_cache(None)
def frame_plan():
    q = [unary_union([pad(h) for h in H_F if u * off(h)[0] > 0]).convex_hull for u in (1, -1)]
    g = unary_union([*q, sector(RF0, RF1, RING[0], RING[1], 200)]).buffer(6, 32).buffer(-6, 32).difference(circ(RF0, n=256))
    g = unary_union([g, circ(8.3), stop_plan(0.5), *(bar(4.0, RF0 + 2.0, ARM_F, ARM_F, a) for a in ARMS)])
    return big(X.fillet(g, 8.0).buffer(-0.8).buffer(0.8, 16)).simplify(0.02)


@lru_cache(None)
def frame_local():
    m = K.prism(frame_plan(), ZF0, ZF1)
    for h in H_F:
        m = m + K.prism(pad(h).intersection(frame_plan()), LIP_Z[1] if h in LOW_F else ZS, ZF0 + 0.01)
    m = m + K.prism(stop_plan(), ZC + 0.5, ZF0 + 0.01)
    for h in H_F + [H_C]:
        m = m - K.prism(K.fit_hole(*off(h)), 0, 99)
    return m


# ═════════════════ 흔들림의 셈 ═════════════════
TOP = 56.0                                            # 표를 만든 가장 큰 각


def swing(tabs, inertia, weight, mu, tand, play, start, r=K.TURN_D / 2, dt=2e-4, tmax=9.0, low=4.0):
    """여러 경우의 바퀴를 한꺼번에 흔들어 봄. tabs [(각 rad 배열, 돌림힘 N mm, 옆 힘 N)], 관성 g mm2, 무게 N, 마찰, 재료가 잃는 몫(tan 델타), 바퀴와 스프링 사이의 헐거운 각 rad(통째), 놓는 각 rad.
    돌려줌 (놓은 쪽 꼭대기가 low 도를 넘은 왕복 수, 왕복마다의 때 [초], 꼭대기 각 [도])"""
    n = len(tabs)
    th = tabs[0][0]
    a, d, G = th[0], th[1] - th[0], len(th)
    M, F = np.array([t[1] for t in tabs]), np.array([t[2] for t in tabs])
    I, W, mu, tand, play = (np.asarray(v, float) * np.ones(n) for v in (inertia, weight, mu, tand, play))
    I = I * 1e-6                                      # g mm2 → N mm s2
    k0 = (M[:, -1] - M[:, 0]) / (th[-1] - th[0])
    c = np.sqrt(k0 * I) * tand
    q, v, row = np.asarray(start, float) * np.ones(n), np.zeros(n), np.arange(n)
    peaks, live = [[] for _ in range(n)], np.ones(n, bool)
    for step in range(int(tmax / dt)):
        x = q - np.clip(q, -play / 2, play / 2)
        u = np.clip((x - a) / d, 0, G - 1.001)
        j = u.astype(int)
        f = u - j
        m = M[row, j] * (1 - f) + M[row, j + 1] * f
        fr = mu * r * (W + F[row, j] * (1 - f) + F[row, j + 1] * f)
        w = v - dt * (m + c * v) / I
        s = dt * fr / I
        w = np.where(np.abs(w) <= s, 0.0, w - np.sign(w) * s)
        for i in np.flatnonzero((v > 0) & (w <= 0) & live):
            peaks[i].append((step * dt, q[i] / DEG))
        live &= ~((w == 0) & (np.abs(m) <= fr))
        v = w
        q = q + dt * v
        if step % 500 == 0 and not live.any():
            break
    out = []
    for p in peaks:
        good = [t for t in p if t[1] >= low]
        out.append((len(good), [t for t, _ in good], [a_ for _, a_ in good]))
    return out


def spoke_w(r):
    """축에서 r 떨어진 데의 살의 반폭"""
    return SP_W[0] + (SP_W[1] - SP_W[0]) * (r - 5.0) / (RIN + 3.0 - 5.0)


def stop_angle():
    """살의 옆면이 멈춤 기둥에 닿는 각(두 쪽)"""
    return STOP_B


MUS_S = (0.15, 0.3, 0.5)                              # 대나무와 플라스틱의 마찰
E_S = (2000.0, 2800.0, 3500.0)                        # 뽑은 플라스틱의 굳기
TAND = (0.015, 0.03)                                  # 재료가 한 번 휠 때 잃는 몫


@lru_cache(None)
def tables(a, g=(PIN_G, PIN_G), t=T_S):
    """굳기 1 일 때의 표(돌림힘과 옆 힘은 굳기에 곧게 비례)"""
    q, _s = curve(a, g, 1000.0, t, TOP)
    x = np.linspace(-TOP, TOP, 65) * DEG
    return x, np.interp(x, q[:, 0] * DEG, q[:, 1]) / 1000.0, np.interp(x, q[:, 0] * DEG, q[:, 2]) / 1000.0


GAPS = {"그린 대로": (PIN_G, PIN_G), "좁을 때": (PIN_G - 0.6, PIN_G - 0.6), "넓을 때": (PIN_G + 0.6, PIN_G + 0.6), "안쪽으로 치우칠 때": (PIN_G + 0.65, PIN_G - 0.65), "바깥으로 치우칠 때": (PIN_G - 0.65, PIN_G + 0.65)}


def beats():
    """재료와 오차의 모든 짝에서 다섯 자리의 흔들림. 돌려줌 {(굳기, 마찰, 잃는 몫, 틈 이름, 띠 두께, 헐거움): {자리: (왕복 수, 첫 다섯 왕복의 평균 주기, 열 왕복의 때)}}"""
    M, _c, I = wheel_mass()
    keys, tabs, mu, td, pl = [], [], [], [], []
    for nm, g in GAPS.items():
        for t in ((T_S,) if nm != "그린 대로" else (T_S - 0.1, T_S, T_S + 0.1)):
            for a in LEV:
                x, m, f = tables(a, g, t)
                for E in E_S:
                    for u in MUS_S:
                        for d in TAND:
                            for p in (0.0, 4.0):
                                keys.append(((E, u, d, nm, t, p), a))
                                tabs.append((x, m * E, f * E))
                                mu.append(u), td.append(d), pl.append(p * DEG)
    out = {}
    got = swing(tabs, I, M * G9 / 1000, mu, td, pl, (stop_angle() - 3.0) * DEG)
    for (k, a), (n, ts, pk) in zip(keys, got):
        m5 = min(n, 5)
        out.setdefault(k, {})[a] = (n, ts[m5 - 1] / m5 if m5 else math.nan, ts[9] if n >= 10 else math.nan, pk[:3])
    return out


# ═════════════════ 놓인 자리 ═════════════════
def lever_at(a):
    return home(lever_local().rotate((0, 0, a - 270.0)))


@lru_cache(None)
def spring_at(th=0.0, lev=270.0):
    return home(spring_local(th, lev))


def wheel_at(th):
    return home(wheel_local().rotate((0, 0, th)))


def lock_at(a, up=0.0):
    p = pol(R_LK, a, C)
    return K.prism(circ(K.SKEWER_D / 2, p, 32), up, SK_K + up)


@lru_cache(None)
def statics():
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0), "바닥판": K.prism(box(-120, 0.0, 120, K.BASE_TOP), 0.0, 63.0)}
    for h in H_F + H_L + H_R + [H_C]:
        d["뒤판"] = d["뒤판"] - K.prism(K.fit_hole(*K.hole(h)), -9, 9)
    d["받침"] = home(base_local())
    d["앞틀"] = home(frame_local())
    for h in H_F + [H_C]:
        d[f"꼬치 {h}"] = sk(K.hole(h), Z_AX - SK_F, Z_AX)
    for h in H_L + H_R:
        d[f"꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, (SK_L if h in H_L else SK_G) - K.BOARD_T)
    return d


def movers(q):
    """q (바퀴 각, 레버 자리)"""
    th, a = q
    return {"레버": lever_at(a), "스프링": spring_at(th, a), "바퀴": wheel_at(th), "멈춤 꼬치": lock_at(a)}


# ═════════════════ 끼임 ═════════════════
TH_S = 52.0                                           # 끼임을 보는 바퀴 각(멈춤에 닿는 각보다 큼)


def nip_bodies(e):
    # 손잡이 굵은 뿌리: 「손잡이 뿌리」보다 안쪽으로 나온 몫(6 mm 겹침). 둘을 합치면 손잡이 밑동의 겉면을 빠짐없이 봄
    fat = lambda g: (g.buffer(e) if e else g).simplify(0.1)                  # noqa: E731
    return {"받침": ("fix", fat(base_plan()), ZB), "턱": ("fix", fat(sector(LIP_R, LIP_O, *LIP_A, 60)), LIP_Z[1] + 0.8), "바닥판": ("fix", box(-120, -C[1], 120, K.BASE_TOP - C[1]), 63.0), "스터드 덩이": ("fix", fat(BLK), Z1), "앞틀": ("fix", fat(frame_plan()), ZF1), "멈춤 기둥": ("fix", fat(stop_plan()), ZF1), "틀 기둥": ("fix", fat(unary_union([pad(h) for h in H_F])), ZF1),
            "받침 꼬치": ("fix", unary_union([circ(PAD, off(h)) for h in H_L]), LIP_Z[1] + 0.4),
            "레버": ("L", fat(lever_plan()), ZL1), "바깥 띠": ("fix", fat(hard_strip()), Z1), "스프링 안쪽 끝": ("W", fat(circ(R_COL).union(inner_block())), Z1), "두 핀": ("L", fat(unary_union([pin_plan(1), pin_plan(-1)])), ZPI), "레버 손잡이": ("L", fat(knob_plan(0.0, KD)), ZH), "손잡이 뿌리": ("L", fat(knob_plan()), KN_Z[1]), "손잡이 굵은 뿌리": ("L", fat(knob_plan(0.0, 0.0, KN_IN).intersection(box(-99, -KN[0] - 6.0, 99, 0))), KN_IZ), "멈춤 꼬치": ("L", circ(K.SKEWER_D / 2, (0.0, -R_LK), 32), SK_K), "바퀴": ("W", fat(wheel_plan()), ZW1), "손잡이 턱": ("W", fat(rib_plan()), ZW1 + RIB), "바퀴 손잡이": ("W", fat(knob_plan_w()), ZHW)}


A_HARD = 425.0                                        # 이 각보다 바깥의 띠(스터드와 핀 곁이라 버팀)는 끼임 셈에 굳은 몸으로 넣음


def hard_strip():
    xy, _l, a = spine(400)
    return strip(xy[a < A_HARD], thick(a[a < A_HARD])).union(BLK)


def spring_give():
    """끼임 셈에 굳은 몸으로 안 넣은 띠(A_HARD 보다 안쪽)가 손가락에 밀려 물러나는 힘: 가장 굳은 재료(3500)와 두꺼운 띠(0.1 큼)에서, 두 끝과 핀이 붙든 띠의 한 점을 지름 쪽으로 미는 굳기에
    밀릴 수 있는 거리(바퀴를 끝에서 끝까지 돌릴 때 그 점과 바퀴가 어긋나는 거리에서 손가락이 눌리는 2.5 mm 를 뺀 것, 또는 가운데 통까지 남은 자리 가운데 작은 것)를 곱함.
    돌려줌 (가장 큰 힘 N, 레버 자리, 띠의 각, 굳기 N/mm)"""
    best = (0.0,)
    for lev in LEV[::2]:
        r = Rod(160, max(E_S), T_S + 0.1).solve(0.0, pins_at(lev))
        n, P = r.n, r.xy
        Gx, Gy = -r.h * np.sin(r.phi), r.h * np.cos(r.phi)
        row = lambda j, u: np.r_[(Gx[:j] * u[0] + Gy[:j] * u[1]), np.zeros(n - j)]      # noqa: E731,B023
        unit = P / np.hypot(*P.T)[:, None]
        A = np.zeros((n + 2, n + 2))
        A[:n, :n] = np.diag(r.kb[:-1] + r.kb[1:]) - np.diag(r.kb[1:-1], 1) - np.diag(r.kb[1:-1], -1)
        for a, _i, _o in pins_at(lev):
            j = int(np.argmin(abs(r.ang - a)))
            A[:n, :n] += 1e4 * np.outer(row(j, unit[j]), row(j, unit[j]))
        A[:n, n], A[n, :n], A[:n, n + 1], A[n + 1, :n] = Gx, Gx, Gy, Gy
        B, s_ = np.linalg.inv(A)[:n, :n], np.r_[0, np.cumsum(r.h)]
        s0 = s_[np.argmin(abs(r.ang - lev))]
        for j in np.flatnonzero((r.ang >= A_HARD) & (s_ < s_[-1] - 1.0)):
            q, rad = row(j, unit[j]), float(np.hypot(*P[j]))
            k = 1 / float(q @ B @ q)
            go = min(rad * 2 * TH_S * DEG * (s_[-1] - s_[j]) / (s_[-1] - s0) - 2.5, rad - R_COL - 7.5)
            best = max(best, (k * max(go, 0.0), lev, float(r.ang[j]), k))
    return best


class Nip(X.Pinch):
    def units(self):
        """바퀴와 안 움직이는 것의 짝은 레버가 어느 끝에 있어도 똑같은 셈이라 첫 길에서만 셈. 그 길에서 서로 안 움직이는 짝(바퀴를 돌릴 때의 레버와 틀, 레버를 옮길 때의 바퀴와 틀)은 닫힐 일이 없어 뺌"""
        B = self.body(0.0)
        kind = lambda u: {B[u[3]][0], B[u[4]][0]}                             # noqa: E731
        far = {}

        def apart(u):
            """모든 몸이 한 축을 도니, 축에서 잰 거리의 폭이 손가락 지름보다 멀리 떨어진 짝은 어느 각에서도 손가락에 함께 안 닿음(놀음 0.35 둘과 윤곽 오차 0.3 둘을 더함)"""
            k = u[3], u[4]
            if k not in far:
                q = [(Point(0, 0).distance(B[n][1]), float(np.hypot(*shapely.get_coordinates(B[n][1]).T).max())) for n in k]
                far[k] = max(q[1][0] - q[0][1], q[0][0] - q[1][1])
            return far[k] > float(u[2]) + 1.3
        return [u for u in super().units() if not apart(u) and kind(u) != ({"W", "fix"} if u[0] else {"L", "fix"}) and not (u[0] == 1 and kind(u) == {"L", "fix"})]

    def say(self, r):
        return super().say(r) + ". 처음부터 뺀 짝: 그 길에서 서로 안 움직이는 짝, 바퀴를 돌리는 두 길에서 똑같은 짝(한 번만 셈), 축에서 잰 거리가 손가락 지름보다 1.3 mm 넘게 더 떨어진 짝(모두 한 축을 도니 어느 각에서도 손가락이 둘에 함께 안 닿음)"


@lru_cache(None)
def nip():
    turn = "바퀴와 레버와 앞틀이 모두 한 축을 가운데로 도는 원이라, 뽑기 오차가 있어도 각의 길이 같음"
    # 바퀴와 레버가 한 축을 도니 둘 사이의 각만 값을 바꿈: 레버를 두 끝에 두고 바퀴를 끝에서 끝까지 돌리면 둘 사이의 모든 각을 다 봄
    paths = [*(X.Path(f"바퀴를 돌림(레버 {a:g}도)", lambda t, e, a=a: {"W": (t, (0, 0)), "L": (a - 270.0, (0, 0))}, 0.0 - TH_S, TH_S, "swing", hand=[("W", pol(R_H, A_H)), ("W", (0.0, 4.0 - R))], same=turn) for a in (LEV[0], LEV[-1])),
             X.Path("레버를 옮김", lambda a, e: {"W": (0.0, (0, 0)), "L": (a - 270.0, (0, 0))}, LEV[0] - 1.0, LEV[-1] + 1.0, "swing", hand=[("L", (0.0, 0.0 - (KN[0] + KN[1] + (1 + KN_T) * KD) / 2))], same=turn)]
    why = "바퀴 앞에 선 것과 바퀴 뒤에 있는 것이라 그 사이를 더 넓은 바퀴 판이 가림(바퀴 판과의 짝은 셈)"
    skip = {frozenset((a, b)): why for a in ("손잡이 턱", "바퀴 손잡이") for b in ("레버", "두 핀", "바깥 띠", "손잡이 뿌리", "스터드 덩이", "받침", "턱", "받침 꼬치")}
    skip[frozenset(("앞틀", "스프링 안쪽 끝"))] = skip[frozenset(("멈춤 기둥", "스프링 안쪽 끝"))] = "사이에 더 넓은 바퀴의 가운데 판이 있고 그 판이 안쪽 끝과 함께 돎(바퀴와 앞틀의 짝은 셈)"
    return Nip(nip_bodies, paths, plays={("W",): [(0, 0.3, 0), (0, -0.3, 0)], ("L",): [(0, 0.35, 0), (0, -0.35, 0)]}, skip=skip)


# ═════════════════ 부러지지 않음: 유한 요소 ═════════════════
@lru_cache(None)
def knob_chords():
    """레버 입체를 0.25 mm 높이마다 잘라 잰 살의 두께 표: 돌려줌 (높이, 옆 자리 x, x 마다 지름 쪽 두께, 축에서의 거리 r, r 마다 옆 두께). 손잡이와 그 뿌리의 둥글림까지만(x 는 두 쪽 23 mm 안, 손잡이 구멍의 살은 빠짐)"""
    m, z = lever_local(), np.arange(ZL0 + 0.125, ZH, 0.25)
    x, r = np.arange(-23.0, 23.01, 0.25), np.arange(KN_IN - KN_E - 2.0, KN[1] + KN_T * KD + 1.0, 0.25)
    cut = [K.D.man_slice(m, float(v)).intersection(box(-23, -120, 23, -KN_IN + KN_E + 2.0)) for v in z]
    line = lambda a, b: shapely.linestrings(np.stack([a, b], 1))              # noqa: E731
    lx, lr = line(np.c_[x, 0 * x - 120], np.c_[x, 0 * x]), line(np.c_[0 * r - 23, -r], np.c_[0 * r + 23, -r])

    def tab(lines, q):
        """줄마다 살의 두께. 살의 끝 바로 밖의 칸은 가장 가까운 살의 두께로 채움(표의 칸 0.25 mm 때문에 겉면의 칸이 0 으로 읽히지 않게)"""
        T = np.array([shapely.length(shapely.intersection(lines, g)) for g in cut])
        for row in T:
            on = np.flatnonzero(row > 6.0)
            row[:] = row[on[np.argmin(abs(np.arange(len(q))[:, None] - on[None]), axis=1)]]
        return T
    return z, x, tab(lx, x), r, tab(lr, r)


def knob_side():
    """손잡이의 두 옆모습: (지름 쪽: 가로는 축에서의 거리), (옆쪽: 가로는 x). 세로는 높이. 뿌리는 매끈한 원과 타원"""
    t, e = np.linspace(0, math.pi / 2, 33), KN_E
    zs, ri, ro = knob_curve(65)
    f, zt = 1 - np.sin(t), ZL1 + e * (1 - np.cos(t))
    up = lambda k, p: [(k + p * a, b) for a, b in zip(f, zt)]                 # noqa: E731
    k = zs > ZL1 + e
    g = Polygon([(KN_IN - e - 1.8, ZL0), (FT1 - 2.0, ZL0), (FT1 - 2.0, ZL1), *zip(np.maximum(np.interp(zt, zs, ro), KN[1] + KN_O * f), zt), *zip(ro[k], zs[k]), (KN[1] + KN_T * KD, ZH), (KN[0] + KD, ZH), *zip(ri[k][::-1], zs[k][::-1]), *zip((np.interp(zt, zs, ri) - e * f)[::-1], zt[::-1]), (KN_IN - e - 1.8, ZL1)])
    w = KN[2]
    return g.buffer(0), Polygon([(-w - 6.0, ZL0), (w + 6.0, ZL0), (w + 6.0, ZL1), *up(w, e), (w, ZH), (-w, ZH), *up(-w, -e)[::-1], (-w - 6.0, ZL1)]).buffer(0)


def fe_lever():
    """레버 손잡이의 뿌리: 손잡이의 끝을 50 뉴턴으로 아무 쪽으로 밀 때. 손잡이는 옆으로도 지름 쪽으로도 단면이 고른 기둥이고 구멍도 기둥과 나란하므로, 두 옆모습(plane_fe, 매끈한 둥글림)을
    자리마다의 실제 두께(입체를 잘라 잼)로 세어 제곱으로 더함(두 쪽의 가장 큰 자리가 겹친다고 봄). 앞으로 당길 때는 손잡이가 바깥으로 나간 만큼의 굽힘, 옆으로 밀 때는 그만큼의 비틀림까지 더함"""
    z, x, tx, r, tr = knob_chords()
    at = lambda tab, q: lambda a, b: np.maximum(tab[np.clip(np.rint((b - z[0]) / 0.25).astype(int), 0, len(z) - 1), np.clip(np.rint((a - q[0]) / 0.25).astype(int), 0, len(q) - 1)], 5.0)      # noqa: E731
    (ga, gb), c = knob_side(), (KN[0] + KN[1] + (1 + KN_T) * KD) / 2
    hold = lambda g: [(box(g.bounds[0] - 1, ZL0 - 1, g.bounds[2] + 1, ZL0 + 0.6), 1, 1)]      # noqa: E731
    a = X.plane_fe(ga, [("edge", (c, ZH), (H50, 0.0), 5.0)], hold(ga), at(tr, r), skin=False, lim=X.LIM_X, h=0.64)
    p = X.plane_fe(ga, [("edge", (c, ZH), (0.0, H50), 5.0)], hold(ga), at(tr, r), skin=False, lim=X.LIM_X, h=0.64)
    b = X.plane_fe(gb, [("edge", (0.0, ZH), (H50, 0.0), 9.0)], hold(gb), at(tx, x), skin=False, lim=X.LIM_X, h=0.64)
    k = int(np.argmin(abs(z - ZL1 - 6.0)))
    sec = K.D.man_slice(lever_local(), float(z[k])).intersection(box(-23, -KN[1] - 1, 23, -KN_IN + 0.5))
    sec = max(getattr(sec, "geoms", [sec]), key=lambda q: q.area)
    core = sec.buffer(-X.WALL / 2)
    tw = H50 * KD / (2 * Polygon(core.exterior).area * X.WALL) * 1.5 if core.geom_type == "Polygon" else math.inf      # 옆으로 밀 때의 비틀림: 벽만 있는 관으로 봄(뿌리의 몰림 1.5배)
    q = math.sqrt(a["s"] ** 2 + p["s"] ** 2 + b["s"] ** 2 + 3 * tw ** 2)
    ok = a["conv"] and b["conv"] and p["conv"]
    return dict(s=q, conv=ok, ok=ok and q <= X.LIM_X, lim=X.LIM_X, text=f"{q:.2f}(안팎으로 밀 때 {a['text']}; 옆으로 밀 때 {b['text']}; 앞으로 당길 때 {p['text']}; 비틀림 {tw:.2f}. 제곱으로 더함)")


def pin_side(s):
    """핀 하나(s 1 바깥, 빼기 1 안쪽)와 레버 판을 지름 쪽으로 자른 옆모습(가로는 축에서의 거리, 세로는 높이). 뿌리는 바깥쪽 PF, 홈 쪽 R_SL 로 매끈하게 둥글림"""
    a, b = (RA + T_A / 2 + PIN_G, RA + T_A / 2 + PIN_G + PIN_T[0]) if s > 0 else (RA - T_A / 2 - PIN_G - PIN_T[1], RA - T_A / 2 - PIN_G)
    (ra, za), (rb, zb) = ((R_SL, Z0 - R_SL), (PF, ZL1)) if s > 0 else ((PF, ZL1), (R_SL, Z0 - R_SL))
    t = np.linspace(0, math.pi / 2, 25)
    left = [(a - ra + ra * math.sin(v), za + ra - ra * math.cos(v)) for v in t]
    right = [(b + rb - rb * math.sin(v), zb + rb - rb * math.cos(v)) for v in t]
    lo = [(a - 9, ZL0), (b + 9, ZL0)]
    if s > 0:
        return Polygon([*lo, (b + 9, ZL1), *right, (b, ZPI), (a, ZPI), *left[::-1], (a - 2 * PIN_G - T_A, za), (a - 2 * PIN_G - T_A, ZL1), (a - 9, ZL1)]), a, b
    return Polygon([*lo, (b + 9, ZL1), (b + 2 * PIN_G + T_A, ZL1), (b + 2 * PIN_G + T_A, zb), *right, (b, ZPI), (a, ZPI), *left[::-1], (a - 9, ZL1)]), a, b


def fe_pin(s):
    """두 핀의 뿌리: 바퀴를 끼우기 전에 손이 닿을 수 있어 앞 끝을 50 뉴턴으로. 핀이 띠를 따라 고르게 긴 벽이라 옆모습(plane_fe, 매끈한 둥글림)으로 세고, 비스듬한 쪽의 굽힘(두 쪽 단면 계수의 비)과
    앞으로 당기는 몫을 더함. s 1: 바깥 핀, 빼기 1: 안쪽 핀(어느 쪽으로 밀어도 응력의 크기는 같음)"""
    g, a, b = pin_side(s)
    w = 2 * a * math.sin(PIN_A * DEG) - 1.6             # 핀의 폭(좁은 안쪽 변에서 둥글린 모서리를 뺌)
    d = b - a
    r = X.plane_fe(g, [("edge", ((a + b) / 2, ZPI), (H50, 0.0), d / 2 - 0.5)], [(box(a - 99, ZL0 - 1, b + 99, ZL0 + 0.6), 1, 1)], w, skin=False, lim=X.LIM_X)
    side, up = math.hypot(1.0, d / w), 3.0 * H50 / (d * w - (d - 2 * X.WALL) * (w - 2 * X.WALL))      # 비스듬히 밀 때(긴 쪽의 단면 계수가 w / d 배), 똑바로 당길 때(벽만, 뿌리의 몰림 3배)
    q = math.hypot(r["s"] * side, up)                   # 50 뉴턴 하나가 가장 나쁜 쪽으로
    return dict(s=q, conv=r["conv"], ok=r["conv"] and q <= X.LIM_X, lim=X.LIM_X, text=f"{q:.2f}(옆모습 {r['text']}; 비스듬한 쪽 {side:.2f}배, 앞으로 당길 때 {up:.2f} 를 제곱으로 더함)")


def fe_handle():
    """바퀴 손잡이의 뿌리"""
    z = ZW1 + RIB
    pr = [(RK + KR * (1 - math.sin(t)), z + KR * (1 - math.cos(t))) for t in np.linspace(0, math.pi / 2, 9)] + [(RK, ZHW - 1.2)]
    return X.post_fe(pr, [(0.0, RKB), (99.0, RKB)], z, ZC, lambda h: H50 * (ZHW - h), {"뿌리": (z, z + 12)}, pull=H50, r_out=RK + KR + 0.2, h=0.25)["뿌리"]


def fe_wheel():
    """바퀴 판: 손잡이 끝을 50 뉴턴으로 밀 때의 굽힘을 손잡이 둘레의 짝힘으로. 가운데는 스프링 통이, 테는 앞틀의 고리가 받침"""
    M, c = H50 * (ZHW - (ZC + ZW1 + RIB) / 2), pol(R_H, A_H)
    out = []
    for a in (0.0, 90.0):
        d = 2 * 4 * (RK + 1) / (3 * math.pi)
        half = [circ(RK + 1, c, 64).intersection(shift(rot(box(0.05 if s > 0 else -99, -99, 99 if s > 0 else -0.05, 99), a + A_H), c)) for s in (1, -1)]
        out.append(XP.plate_fe(wheel_plan().union(hex_plan(HEX_G)).buffer(0), [circ(6.0), circ(RKB, c, 48)], [(None, ZW1 - ZC), (rib_plan().buffer(-0.05), ZW1 - ZC + RIB), (circ(12.0), ZX - ZC)], [("받침", LineString([pol(RF0 + 2, t) for t in np.linspace(17, 163, 52)])), ("받침", circ(9.0).difference(circ(7.0)))], [(half[0], M / d), (half[1], 0.0 - M / d)]))
    return max(out, key=lambda r: (not r["conv"], r["s"]))


def pull():
    """꼬치 하나가 뽑히는 힘: 받침 전체와, 앞틀만 따로(앞틀은 꼬치 구멍의 끼임으로만 붙듦). 바퀴 손잡이를 당기면 바퀴가 꼬치 위에서 기울며 앞틀의 가운데를 옆으로도 밂"""
    O = lambda r, a, z: (*pol(r, a), z)                                       # noqa: E731
    legs = [off(h) for h in H_F]
    b = X.anchor_pull(base_plan(), [*legs, *(off(h) for h in H_L + H_R + [H_C])], {"레버 손잡이": [O(r, a, ZH) for r in (KN[0] + KD, KN[1] + KN_T * KD) for a in range(200, 341, 10)], "바퀴 손잡이": [O(R_H + RK, a, ZHW) for a in range(208, 333, 6)], "받침의 가장자리": [(x, y, LIP_Z[1]) for x in (-100, 100) for y in (-75, 50)] + [(0.0, -105.0, LIP_Z[1])]})
    more, za, zb, zs = [], Z0 + 1.0, ZX - 1.0, ZBO - 0.5
    rim = []
    for a, r, z, to in [(a, r, ZHW, more) for a in range(208, 333, 12) for r in (R_H - RK, R_H + RK)] + [(a, R - 1.0, ZW1, rim) for a in range(180, 361, 12)]:
            for D_ in X.DIRS:
                F, p = H50 * np.array(D_), np.array([*pol(r, a), z])
                w = max(F[2], 0.0) * np.array([*pol(8.0, a), 0.0]) + np.array([0, 0, zb if F[2] > 0 else za])      # 앞뒤 힘은 통의 끝이 받음
                M = np.cross(p - np.array([0, 0, za]), F) - np.cross(w * np.array([1 / max(F[2], 1e-9)] * 2 + [1]) - np.array([0, 0, za]) if F[2] > 0 else np.array([0, 0, 0.0]), [0, 0, F[2]])
                f = np.array([M[1], 0.0 - M[0]]) / (zb - za)      # 통의 앞 끝이 꼬치를 미는 옆 힘
                g = F[:2] - f
                top = (f * (zb - zs) + g * (za - zs)) / (ZF0 - zs)      # 꼬치가 앞틀에 넘기는 몫
                to.append([((0.0, 0.0, ZF0 + 1.7), (top[0], top[1], 0.0)), ((*pol(8.0, a), ZF0), (0.0, 0.0, max(F[2], 0.0)))])
    t = X.anchor_pull(unary_union([pad(h) for h in H_F]), [*legs, (0.0, 0.0)], {"앞틀의 고리": [O(RF1 - 0.6, a, ZF1) for a in range(17, 168, 10)], "앞틀의 판": [(s * x, y, ZF1) for s in (1, -1) for x, y in ((105, 0), (105, 20), (95, 45), (60, 45))]}, more={"앞틀, 바퀴 손잡이를 당길 때": more, "앞틀, 바퀴 테를 당길 때": rim}, z0=LIP_Z[1])
    return {**b, **t}


def frame_args():
    return frame_plan(), [], ZF1 - ZF0, [("받침", Point(*off(h)), 3.5) for h in H_F]


def fe_frame():
    """앞틀을 앞으로 당기거나(고리, 가운데) 손끝으로 누를 때"""
    ld = [(circ(8.0), H50), *((pol((RF0 + RF1) / 2, a), H50) for a in (18, 30, 60, 90, 120, 150, 162))]
    return XP.plate_fe(*frame_args(), ld, each=True), XP.worst_poke(*frame_args())


def fe_hub(k):
    """앞틀의 가운데가 옆으로 밀릴 때: 손잡이 끝을 옆으로 밀면 바퀴 통의 앞 끝이 꼬치를 미는 힘"""
    F = side_force()[1]
    a = (0.0, 90.0)[k]
    g = big(frame_plan().intersection(circ(36.0))).difference(circ(K.FIT_D / 2, n=128))      # 세 팔을 축에서 30 mm 에서 붙듦
    return X.plane_fe(g, [("bore", (0.0, 0.0), (F * math.cos(a * DEG), F * math.sin(a * DEG)), K.FIT_D / 2)], [(circ(40.0).difference(circ(30.0)), 1, 1)], ZF1 - ZF0, h=0.9)


def side_force():
    """바퀴 손잡이 끝을 옆으로 50 뉴턴으로 밀 때 바퀴 통의 두 끝이 가운데 꼬치를 미는 힘(뒤, 앞)"""
    a, b = Z0 + 1.0, ZX - 1.0
    return H50 * (ZHW - b) / (b - a), H50 * (ZHW - a) / (b - a)


def fe_root(k):
    """스프링 띠의 두 뿌리: 띠의 끝에서 9 mm 떨어진 데를 1 뉴턴으로 옆으로 밀 때의 응력 / 굽힘 식(둥글림 1.5 mm 의 몰림)"""
    xy = spine(700)[0]
    n = int(round(9.0 / spine(700)[1] * 700))
    i, j = (n, 0) if k == 0 else (len(xy) - 1 - n, len(xy) - 1)
    t = (xy[1] - xy[0]) if k == 0 else (xy[-1] - xy[-2])
    zone = Point(*xy[j]).buffer(12.0)
    far = xy[n + 1:] if k == 0 else xy[:len(xy) - n - 1]
    g = big(spring_plan().difference(circ(3.0)).intersection(zone).difference(strip(far, T_S + 0.4)))
    d = (xy[i + 1] - xy[i - 1]) / np.hypot(*(xy[i + 1] - xy[i - 1]))
    f = np.array([-d[1], d[0]])
    if k == 0:
        hold = [(box(-70, -9, -49, 9), 1, 1)]
    else:
        hold = [(circ(7.0), 1, 1)]
    r = X.plane_fe(g, [("edge", tuple(xy[i]), tuple(f), 0.8)], hold, Z1 - Z0, skin=False, near=0.4, h=0.5)
    arm = abs(float(np.dot(xy[i] - xy[j], t / np.hypot(*t))))
    return r, r["s"] / (6 * arm / ((Z1 - Z0) * float(thick(spine(700)[2])[j]) ** 2)), arm


# ═════════════════ 스프링의 모든 경우 ═════════════════
def seg_gap(p, a, b):
    """점들 p 와 토막들 a-b 의 거리(점마다 토막마다)"""
    d = b - a
    t = np.clip(((p[:, None] - a) * d).sum(2) / (d ** 2).sum(1), 0, 1)
    return np.linalg.norm(p[:, None] - a - t[..., None] * d, axis=2)


def springs():
    """레버 다섯 자리, 핀 틈의 다섯 경우, 띠 두께의 세 경우마다 바퀴를 왼쪽과 오른쪽 끝까지 돌리며:
    돌려줌 dict(n 본 모양의 수, stress (굳기 3500 의 가장 큰 응력, 어느 경우), root 두 뿌리의 굽힘 응력(바깥, 안쪽), coil 감김끼리의 틈, block 스터드 덩이와 둘째 감김의 틈, pin 띠의 다른 데와 핀의 틈, tube 통과의 틈, out 바깥으로 나간 반지름, dead 핀 바깥이 움직인 최대, live 핀 안쪽이 움직인 최대, F 축을 미는 힘, pf 핀을 미는 힘, used 응력 표)"""
    out = dict(n=0, stress=(0.0, ""), root=[0.0, 0.0], coil=9.0, block=9.0, pin=9.0, tube=9.0, out=0.0, dead={}, live=0.0, F=0.0, pf=0.0)
    E = max(E_S)
    for nm, g in GAPS.items():
        for t in ((T_S,) if nm != "그린 대로" else (T_S - 0.1, T_S, T_S + 0.1)):
            for a in LEV:
                rod = Rod(160, E, t)
                s_ = np.r_[0, np.cumsum(rod.h)]
                far = np.abs(s_[:, None] - (s_[1:] + s_[:-1])[None] / 2) > 40.0
                shoe = [rot(pin_plan(s), a - 270.0) for s in (1, -1)]
                off_ = np.abs(rod.ang - a) > PIN_A + 12.0
                dead, mid = rod.ang < a - PIN_A - 1.0, (rod.ang > a + PIN_A) & (rod.ang < 660)
                for sg in (1, -1):
                    rod.reset()
                    for th in np.linspace(0.0, TH_S, 12):
                        rod.solve(sg * th, pins_at(a, g))
                        p, m = rod.xy, np.abs(rod.m) / rod.EI * rod.tt / 2 * E
                        out["n"] += 1
                        if m.max() > out["stress"][0]:
                            out["stress"] = (float(m.max()), f"레버 {a:g}도, 바퀴 {sg * th:g}도, 띠 두께 {t:.1f}, 핀 틈 {nm}")
                        out["root"] = [max(out["root"][0], float(m[0])), max(out["root"][1], float(m[-1]))]
                        q = seg_gap(p, p[:-1], p[1:])
                        out["coil"] = min(out["coil"], float(q[far].min()) - t)
                        out["block"] = min(out["block"], float(shapely.distance(shapely.points(p[s_ > 40.0]), BLK).min()) - t / 2)
                        pts = shapely.points(p[off_])
                        out["pin"] = min(out["pin"], min(float(shapely.distance(pts, h).min()) for h in shoe) - t / 2)
                        r = np.hypot(*p.T)
                        out["tube"] = min(out["tube"], float(shapely.distance(shapely.points(p[s_ < s_[-1] - 25.0]), rot(inner_block(), sg * th)).min()) - t / 2, float(r[s_ < s_[-1] - 14.0].min()) - t / 2 - R_COL)
                        out["out"] = max(out["out"], float(r.max()) + t / 2)
                        mv = np.hypot(*(p - rod.X0).T)
                        if dead.any() and nm == "그린 대로" and t == T_S:
                            out["dead"][a] = max(out["dead"].get(a, 0.0), float(mv[dead].max()))
                        out["live"] = max(out["live"], float(mv[mid].max()))
                        out["F"], out["pf"] = max(out["F"], rod.F), max(out["pf"], max(abs(v) for v in rod.pf))
    return out


def rod_known():
    """띠 셈의 확인: (칸을 320 으로 늘렸을 때 돌림힘과 응력의 비, 핀이 없을 때 작은 각에서 굳기 / 자리마다의 무름을 이은 식 1 / 합(ds / E I))"""
    a, _ = curve(330.0, top=60.0, step=10.0)
    b, _ = curve(330.0, top=60.0, step=10.0, n=320)
    r = Rod(320).solve(1.0)
    return float(b[-1, 1] / a[-1, 1]), float(b[:, 3].max() / a[:, 3].max()), r.M / DEG * float((1 / r.kb).sum())


# ═════════════════ 손 힘과 잠김 ═════════════════
def lever_touch():
    """레버가 닿을 수 있는 자리(레버 손잡이가 0도 쪽에 있을 때): 발의 뒷면과 턱 밑의 45도 면, 바깥 벽, 가운데 통, 고리의 뒷면"""
    q = []
    for a in np.linspace(-FT_A, FT_A, 5):
        n = pol(1.0, a)
        for r in (FT0 + 0.5, FT1 - 0.5):
            q.append(((*pol(r, a), ZL0), (0, 0, 1), ZL0 - ZS))
        q.append(((*pol(FT1 - 1.0, a), ZL1 - 1.0), (0.0 - n[0], 0.0 - n[1], -1), 0.6))
        q.append(((*pol(FT1, a), ZL0 + 2), (0.0 - n[0], 0.0 - n[1], 0), LIP_W - FT1))
    for a in range(0, 360, 45):
        n = pol(1.0, a)
        for z in (ZL0 + 0.3, ZL1 - 0.3):
            q.append(((*pol(RB, a), z), (n[0], n[1], 0), RL0 - RB))
        q.append(((*pol(RL1 - 0.5, a), ZL0), (0, 0, 1), ZL0 - ZS))
    return X.Contacts(q, ((0, -1, 0), (RA, 0, ZPI)), turn=(0, 0, 1))


def hands():
    """(잠기기 시작하는 마찰, 마찰마다 드는 손 힘). 레버의 무게와 띠가 핀을 미는 힘, 바퀴의 스프링 힘까지"""
    lk, nd = {}, {}
    c = lever_touch()
    r = (KN[0] + KN[1] + (1 + KN_T) * KD) / 2
    h = X.pushes((r, 0, ZH - 7.5), (r, 0, ZH), (0, 1, 0))
    lk["레버"] = c.lock(h, step=0.1)
    nd["레버"] = {m: c.need(m, h, [((0, -1.0, 0), (RA, 0, ZPI)), ((0, -0.35, 0), (62.0, 0, ZL1))]) for m in (0.2, 0.5)}
    J = X.Journal((Z0, Z0 + 1.0), (ZX - 1.0, ZX), (K.TURN_D / 2, K.TURN_D / 2), front=9.0, back=9.0)
    h = X.pushes((R_H, 0, ZHW - 7.5), (R_H, 0, ZHW), (0, 1, 0))
    top = max(E_S) * max(float(np.abs(tables(a, t=T_S + 0.1)[1]).max()) for a in LEV)      # 끝까지 감았을 때 스프링이 되돌리는 힘 N mm
    lk["바퀴"] = X.turn_lock(J, h)
    nd["바퀴"] = {m: X.turn_need(J, m, h, [((0, 0.0 - wheel_mass()[0] * G9 / 1000, 0), (0, 0, (ZC + ZW1) / 2)), ((0, -1.0, 0), (R_H, 0, ZHW))], torque=top) for m in (0.2, 0.5)}
    return lk, nd, top


def loads():
    """[(이름, 응력, 한계)]: 꼬치와 멈춤 기둥"""
    d = K.SKEWER_D
    f1, f2 = side_force()
    a, b = ZBO - 1.0, ZF0 + 1.0                        # 가운데 꼬치를 붙드는 두 자리(구멍 입구에서 1 mm 속)
    z1, z2 = Z0 + 1.0, ZX - 1.0
    L = b - a
    rb = (f2 * (z2 - a) - f1 * (z1 - a)) / L
    ra = f2 - f1 - rb
    M = max(abs(ra * (z1 - a)), abs(rb * (b - z2)))
    F = H50 * R_H / STOP_R[0]
    g = stop_plan()                                    # 멈춤 기둥: 옆으로 휠 때의 단면 계수를 벽(X.WALL)만으로 셈(뿌리의 몰림 3배, 힘은 가장 안쪽에 걸릴 때)
    i2 = lambda q: abs(sum((a[0] * b[1] - b[0] * a[1]) * (a[0] ** 2 + a[0] * b[0] + b[0] ** 2) for a, b in itertools.pairwise(q.exterior.coords))) / 12      # noqa: E731
    z_bar = (i2(g) - i2(g.buffer(-X.WALL))) / g.bounds[2]
    z = (ZC + ZF0) / 2
    r = KN[0] + KD + 6.0
    P = H50 * r / R_LK
    return [(f"가운데 꼬치(바퀴 손잡이 끝을 50 뉴턴으로 밀면 통의 앞 끝에 {f2:.0f} 뉴턴)", M / (math.pi * d ** 3 / 32), X.LIM_SK), (f"멈춤 기둥의 뿌리({F:.0f} 뉴턴)", 3.0 * F * (ZF0 - z) / z_bar, X.LIM_X),
            (f"멈춤 꼬치(레버 손잡이를 밀면 {P:.0f} 뉴턴)", P * (ZS / 2 + ZL0 - ZS + 1.5) / (math.pi * d ** 3 / 32), X.LIM_SK)]


# ═════════════════ 입체로 보는 것 ═════════════════
def over():
    S0 = statics()
    a = X.overlap(S0, movers, [(0.0, 270.0)])
    b = X.overlap({k: m for k, m in S0.items() if k in ("받침", "앞틀", "바닥판", f"꼬치 {H_C}", *(f"꼬치 {h}" for h in H_R))}, movers, [(t, l) for l in LEV for t in (-50.0, -30.0, 30.0, 50.0)])
    return a, b


def stop_at():
    """바퀴가 멈춤 기둥에 닿는 각과 1도 더 갔을 때 막힌 부피, 두 쪽"""
    F, out = home(frame_local()), []
    for s in (1, -1):
        t = next((float(a) for a in np.arange(45.0, 66.0, 0.25) if X.hit(wheel_at(s * a), F) > 1e-3), 66.0)
        out.append((t, X.hit(wheel_at(s * (t + 1.0)), F)))
    return out


def keep():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S0, f, up, dn = statics(), X.first_stop, (0, 0, 1), (0, 0, -1)
    out = {"바퀴 앞으로": f(wheel_at(0), [S0["앞틀"]], up), "바퀴 뒤로": f(wheel_at(0), [spring_at()], dn), "스프링 앞으로": f(spring_at(), [wheel_at(0)], up), "스프링 뒤로": f(spring_at(), [S0["받침"]], dn)}
    for a in LEV:
        out[f"레버 앞으로({a:g}도)"] = f(lever_at(a), [S0["받침"]], up)
    out["멈춤 꼬치를 꽂은 레버를 왼쪽으로"] = f(lever_at(270.0), [lock_at(270.0)], (-1, 0, 0))
    out["멈춤 꼬치가 받침에서 옆으로"] = f(lock_at(270.0), [S0["받침"]], (-1, 0, 0))
    return out


def wrong():
    """틀리게 넣었을 때 막힌 부피"""
    sp, S0 = spring_at(), statics()
    out = {f"바퀴를 {k * 60}도 돌려": X.hit(home(wheel_local().rotate((0, 0, 60.0 * k))), sp) for k in range(1, 6)}
    out["앞틀을 위아래 거꾸로(받침에 구멍이 없어 꼬치가 안 들어감)"] = min(X.hit(sk((C[0] - off(h)[0], C[1] - off(h)[1]), Z_AX - SK_F, Z_AX), S0["받침"]) for h in H_F if h[1:] in ("13", "14") and h[0] in "DR")
    b = spring_local().bounding_box()                 # 스프링만 앞뒤로 뒤집음: 스터드의 두 구멍은 두 꼬치에 그대로 맞지만 띠가 위로 가고 육각 통이 얕아짐
    flip = home(spring_local().rotate((180, 0, 0)).translate((0, 0, b[2] + b[5])))
    out["앞뒤로 뒤집은 스프링 위에 바퀴를(여섯 방향 가운데 가장 덜 막히는 것)"] = min(X.hit(flip, home(wheel_local().rotate((0, 0, 60.0 * k)))) for k in range(6))
    return out


def unary_sk(hs):
    S0 = statics()
    return mf.Manifold.compose([S0[f"꼬치 {h}"] for h in hs])


def order():
    """조립 순서대로 끼울 때 겹치는 부피"""
    S0, up = statics(), (0, 0, 1)
    low, legs = unary_sk(H_L + H_R + [H_C]), unary_sk(H_F)
    got = X.assembly([S0["뒤판"]], [("받침", S0["받침"], up, 20.0), ("받침 꼬치", low, up, 30.0), ("레버", lever_at(90.0), up, 45.0)])
    got.append(("레버를 오른쪽으로 돌려 아래로", max(X.hit(lever_at(90.0 - t), o) for t in range(0, 181, 4) for o in (S0["받침"], low))))
    return got + X.assembly([S0["받침"], low, lever_at(270.0)], [("멈춤 꼬치", lock_at(270.0), up, 45.0), ("스프링", spring_at(), up, 30.0), ("바퀴", wheel_at(0), up, 30.0), ("앞틀", S0["앞틀"], up, 45.0), ("앞틀 꼬치", legs, up, 45.0)])


def finger():
    """두 손잡이를 양옆에서 쥔 손가락(지름 16, 앞 끝에서 15 mm)과 다른 것의 거리: {손잡이: (거리, 이름)}"""
    S0, out = {k: m for k, m in statics().items() if k != "뒤판"}, {}
    for nm, r, w, top, cases in (("레버 손잡이", (KN[0] + KN[1] + (1 + KN_T) * KD) / 2, KN[2], ZH, [(0.0, a) for a in LEV] + [(TH_S, LEV[4]), (-TH_S, LEV[0]), (30.0, LEV[3]), (-30.0, LEV[1])]), ("바퀴 손잡이", R_H, RK, ZHW, [(t, l) for t in (-57.0, -30.0, 0.0, 30.0, 57.0) for l in (LEV[0], 270.0, LEV[-1])])):
        best = (40.0, "")
        for th, lv in cases:
            a = lv if nm[0] == "레" else A_H + th
            M = {**S0, **{k: m for k, m in movers((th, lv)).items() if k not in (("레버", "멈춤 꼬치") if nm[0] == "레" else ("바퀴", "스프링"))}}
            for k in (1, -1):
                q = np.array(pol(r, a, C)) + k * (w + X.FING_D / 2) * np.array(pol(1.0, a + 90.0))
                f = X.cyl(X.FING_D / 2, top - X.FING_L, top, *q)
                for n_, m in M.items():
                    g = X.gap_of(f, m, best[0])
                    best = (g, n_) if g < best[0] - 1e-6 else best
        out[nm] = best
    return out


EYE_C = (0.0, C[1] - 0.17 * U, ZW1)


def sights():
    """일하는 스프링, 두 핀, 스터드, 레버 손잡이와 눈금이 원본 눈 자리에서 보이는 몫"""
    eye = X.model_eye((0.0, 1.78, 4.5), (0.0, 1.78, 0.0), EYE_C, U)
    at = lambda q, z: [(x + C[0], y + C[1], z) for x, y in q]                 # noqa: E731

    def live(q):
        rod = Rod(160)
        for t in np.arange(0.0, abs(q[0]) + 0.1, 9.5):
            rod.solve(math.copysign(t, q[0]), pins_at(q[1]))
        return at(rod.xy[(rod.ang > q[1] + PIN_A) & (rod.ang < 800)][::4], Z1 + 0.05)
    pins = lambda q: at([pol(RA + s * (T_A / 2 + PIN_G + PIN_T[s < 0] / 2) + d, q[1] + a) for s in (1, -1) for d in (-2.5, 0, 2.5) for a in (-6, -3, 0, 3, 6)], ZPI + 0.05)      # noqa: E731
    stud = lambda q: at([(x, y) for x in (-54, -50, -46, -42, -38) for y in (-4, 0, 4)], Z1 + 0.05)      # noqa: E731
    mark = lambda q: at([pol((LIP_R + LIP_O) / 2 + d, a) for a in LEV if abs(a - q[1]) > 15 for d in (-2, 0, 2)], LIP_Z[1] + 0.85)      # noqa: E731
    top = lambda q: at([pol((KN[0] + KN[1] + (1 + KN_T) * KD) / 2 + d, q[1] + a) for d in (-4, 0, 4) for a in (-6, 0, 6)], ZH + 0.05)      # noqa: E731
    S0 = statics()
    return X.seen({"일하는 스프링": live, "두 핀": pins, "스터드": stud, "눈금": mark, "레버 손잡이": top}, lambda q: [*movers(q).values(), S0["받침"], S0["앞틀"]], [(t, l) for l in (LEV[0], 270.0, LEV[-1]) for t in (-38.0, 0.0, 38.0)], eye)


# ═════════════════ 부품, 꼬치 ═════════════════
PARTS = [
    dict(file="318-base.stl", label="받침(눈금 부채와 레버가 도는 가운데 통이 한 몸)", count=1, make=lambda: clean(flat_make(base_local())), pose="넓은 뒷면을 바닥에 놓고 눈금과 글자가 위를 보게 뽑아요(서포트 없이)"),
    dict(file="318-lever.stl", label="레버(두 핀 P와 손잡이가 한 몸)", count=1, make=lambda: clean(flat_make(lever_local())), pose="넓은 뒷면을 바닥에 놓고 손잡이와 두 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="318-spring.stl", label="소용돌이 스프링(스터드 R과 육각 통이 한 몸)", count=1, make=lambda: clean(flat_make(spring_local())), pose="육각 통이 위로 서게 놓고 뽑아요(서포트 없이). 얇은 띠는 끊기지 않고 이어서 나와야 잘 휘어요"),
    dict(file="318-wheel.stl", label="균형 바퀴(손잡이가 한 몸)", count=1, make=lambda: clean(flat_make(wheel_local())), pose="납작한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이). 손잡이 속의 가는 구멍은 손잡이를 튼튼하게 하려고 일부러 낸 것이에요"),
    dict(file="318-frame.stl", label="앞틀(바퀴를 앞에서 막고 멈춤 기둥이 한 몸)", count=1, make=lambda: clean(flat_make(frame_local().rotate((180, 0, 0)))), pose="납작한 앞면을 바닥에 놓고 기둥들이 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_F, count=len(H_F), use="앞틀 꼬치(앞틀과 받침을 뒤판에 붙들어요)", at=list(H_F)),
    dict(len=SK_F, count=1, use="가운데 꼬치(바퀴가 도는 축이에요)", at=[H_C]),
    dict(len=SK_K, count=1, use="멈춤 꼬치(레버를 다섯 자리에 멈춰요)", at=["레버 손잡이 구멍"]),
    dict(len=SK_G, count=len(H_R), use="스터드 꼬치(스프링의 바깥 끝을 붙들어요)", at=list(H_R)),
    dict(len=SK_L, count=len(H_L), use="받침 꼬치(받침을 뒤판에 붙들어요)", at=list(H_L)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()

GUIDE = dict(
    principle="태엽 시계 속에는 좌우로 흔들리는 바퀴가 있어요. 이 바퀴를 균형 바퀴라고 해요. 균형 바퀴에는 가는 소용돌이 스프링이 달려 있어요. 바퀴를 돌리면 스프링이 감기거나 풀리고, 놓으면 스프링이 바퀴를 제자리로 되돌려요. 바퀴는 제자리를 지나쳐 반대쪽으로 가고, 이렇게 여러 번 왔다 갔다 해요. "
              "스프링의 바깥 끝은 스터드 R에 붙어 꼼짝하지 않아요. 안쪽 끝은 바퀴에 붙어 있어요. 레버의 두 핀 P는 스프링의 바깥쪽 한 자리를 사이에 끼워요. 핀에서 스터드까지는 거의 안 움직이고, 핀에서 바퀴까지만 감겼다 풀려요. "
              "레버를 빠름(FAST) 쪽으로 옮기면 움직이는 부분이 짧아져요. 짧은 스프링은 더 세게 되돌려서 바퀴가 빨리 흔들려요. 느림(SLOW) 쪽으로 옮기면 움직이는 부분이 길어져 천천히 흔들려요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞면에 대요. 눈금과 글자가 아래쪽 앞에 보이게 해요. {SK_L} mm 꼬치 {len(H_L)}개를 {', '.join(H_L)} 구멍에 꽂아요. {SK_G} mm 꼬치 {len(H_R)}개를 {', '.join(H_R)} 구멍에 꽂아요. {SK_F} mm 꼬치 1개를 {H_C} 구멍에 꽂아요. 모두 뒤 끝이 뒤판 뒷면과 나란해질 때까지 밀어요. 세게 치지 않아요.",
        f"레버의 손잡이가 위로 가게 들고, 레버의 둥근 고리를 받침 가운데 통에 끼워 바닥까지 넣어요. 레버를 오른쪽으로 돌려 아래로 내려요. 레버의 넓은 발이 눈금 부채의 턱 밑으로 들어가요. 손잡이 구멍을 가운데 눈금에 맞추고 {SK_K} mm 꼬치 1개를 끝까지 꽂아요. 이것이 멈춤 꼬치예요.",
        f"스프링을 끼워요. 네모난 스터드 R의 두 구멍을 {H_R[0]}과 {H_R[1]} 꼬치에, 가운데 통을 가운데 꼬치에 함께 끼워요. 그러면서 스프링의 바깥 띠가 레버의 두 핀 사이로 들어가게 해요. 얇은 띠를 잡아당기지 않아요.",
        "균형 바퀴를 가운데 꼬치에 끼워요. 손잡이가 아래로 가게 하면 바퀴의 육각 구멍이 스프링의 육각 통에 쏙 들어가요. 안 들어가면 육각 통의 작은 턱과 구멍의 홈을 맞춰요.",
        f"앞틀을 덮어요. 앞틀의 멈춤 기둥이 바퀴의 위쪽 두 살 사이로 들어가요. 앞틀의 가운데 구멍을 가운데 꼬치에 끼우고, {SK_F} mm 꼬치 {len(H_F)}개를 {', '.join(H_F)} 구멍에 꽂아요. 뒤 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        "바퀴 손잡이를 옆으로 천천히 돌려 멈춤 기둥 가까이까지 갔다가 놓아요. 바퀴가 스스로 여러 번 흔들리면 잘된 거예요. 핀 바깥의 띠와 핀 안쪽의 띠 가운데 어느 쪽이 움직이는지 봐요.",
        "멈춤 꼬치를 앞으로 빼고 레버를 느림(SLOW) 끝 눈금으로 옮겨 다시 꽂아요. 바퀴를 끝까지 돌렸다 놓고, 흔들릴 때마다 손뼉을 쳐요. 빠름(FAST) 끝 눈금에서도 똑같이 해요. 빠름 쪽의 손뼉이 더 빠르면 잘된 거예요.",
    ],
    ask=["레버를 빠름 쪽으로 옮기면 스프링에서 움직이는 부분은 길어질까요, 짧아질까요?",
         "바퀴가 흔들릴 때 스터드와 핀 사이의 띠는 얼마나 움직이나요? 핀과 바퀴 사이의 띠와 견주어 보세요.",
         "느림 끝에서 여섯 번 흔들릴 시간에 빠름 끝에서는 몇 번 흔들릴까요?"],
    simplify=[
        f"진짜 스프링은 머리카락처럼 가늘고 여러 번 감겨 있어요. 여기서는 {T_S:g} mm 두께의 띠를 뽑아 둥근 바깥 띠와 {TURN:g}번 감긴 소용돌이로 만들었어요. 모델(책의 기계를 본뜬 3D 설계)은 소용돌이가 {OR_TURN:g}번 감겨 있어요. 뽑은 띠는 두꺼워서 감은 수를 줄여야 서로 안 닿아요.",
        "진짜 시계는 태엽이 바퀴를 자꾸 밀어 주어 멈추지 않아요. 여기에는 태엽이 없어서 몇 번 흔들리고 멈춰요. 그러면 손으로 다시 돌려 놓아요.",
        f"진짜 시계에서 레버를 옮기면 하루에 몇 분쯤만 달라져요. 모델은 느림과 빠름의 빠르기가 1.05배 차이예요. 여기서는 레버를 더 넓게 움직이게 하고, 핀이 지나는 바깥 띠를 {T_A:g} mm 로 얇게 해서 1.17배쯤 차이 나게 했어요. 그래야 눈으로 견줄 수 있어요.",
        f"모델에서는 바퀴가 한쪽으로 90도까지 돌아요. 여기서는 멈춤 기둥이 {stop_angle():.0f}도에서 막아요. 뽑은 스프링이 너무 휘면 부러지기 때문이에요.",
        "모델에서는 레버와 스프링이 바퀴 앞에 있어요. 여기서는 손잡이를 돌리기 쉽게 바퀴를 앞에 두고, 바퀴 살 사이로 스프링이 보이게 했어요. 바퀴 위쪽 테가 두꺼운 것은 손잡이와 무게를 맞추기 위해서예요.",
        "모델의 레버는 어디에나 멈춰요. 여기서는 멈춤 꼬치를 다섯 구멍에 꽂아 멈춰요. 그래서 바퀴가 흔들려도 레버가 끌려가지 않아요.",
    ],
    note="바퀴가 네 번도 흔들리지 않고 멈추면 가운데 꼬치를 사포로 매끈하게 다듬고 연필심을 문질러 발라요. 바퀴가 앞틀에 닿아 쓸리지 않는지도 봐요. 스프링은 플라스틱이라 돌린 채로 오래 두면 모양이 굳어요. 쓰지 않을 때는 바퀴를 놓아두어요. 이웃한 두 눈금은 차이가 작아서, 느림 끝과 빠름 끝을 견주는 것이 가장 잘 보여요. 휴대전화가 있으면 동영상으로 찍어 여섯 번 흔들리는 시간을 견주어도 좋아요.",
)

JOBS = ["fe_lever()", "([fe_pin(s) for s in (1, -1)], fe_handle(), fe_frame())", "(fe_wheel(), [fe_hub(k) for k in range(2)], fe_root(0), fe_root(1))", "(over(), order())", "(springs(), rod_known(), spring_give(), beats_sum(), hands(), stop_at(), keep(), wrong(), finger(), sights())"]


def beats_sum():
    """beats 의 간추림: 경우의 수, 보통 재료의 (왕복 수, 주기), 왕복 수의 폭, 주기의 폭, 느림/빠름 주기 비의 폭, 다섯 자리의 차례가 맞은 수, 다섯 왕복 시간의 차이의 폭"""
    b = beats()
    std = b[next(k for k in b if k[0] == 2800.0 and k[1] == 0.3 and k[2] == 0.03 and k[3] == "그린 대로" and abs(k[4] - T_S) < 1e-6 and k[5] == 0.0)]
    a, z = LEV[0], LEV[-1]
    per = [v[q][1] for v in b.values() for q in LEV]
    return dict(n=len(b), std={q: std[q][:2] for q in LEV}, count=(min(v[q][0] for v in b.values() for q in LEV), max(v[q][0] for v in b.values() for q in LEV)), per=(min(per), max(per)), ratio=(min(v[a][1] / v[z][1] for v in b.values()), max(v[a][1] / v[z][1] for v in b.values())),
                order=sum(all(v[p][1] > v[q][1] for p, q in zip(LEV, LEV[1:])) for v in b.values()), five=(min(5 * (v[a][1] - v[z][1]) for v in b.values()), 5 * (std[a][1] - std[z][1])))


def check():
    rows = X.Rows()
    J, cpu = X.run_jobs(__file__, [*JOBS, *X.pinch_jobs("nip()", 4)])
    lev, (pin, han, frm), (whl, hub, r0, r1), (ov, ordr), (sp, known, give, bt, (lk, nd, top), sta, kp, wr, fing, see) = (J[j] for j in JOBS)
    s_, p_ = bt["std"], bt["per"]
    rows.add("요점: 바퀴를 돌렸다 놓으면 스프링 힘으로 스스로 여러 번 흔들림(보통 재료에서 8번 이상, 가장 나빠도 4번)", min(v[0] for v in s_.values()) >= 8 and bt["count"][0] >= 4,
             f"끝까지 거의 다 돌려({stop_angle() - 3.0:.0f}도) 놓고 꼭대기가 4도 넘는 왕복만 셈. 보통(굳기 2800, 마찰 계수 0.3, 재료가 잃는 몫 0.03): " + ", ".join(f"{a:g}도 자리 {v[0]}번·주기 {v[1]:.3f}초" for a, v in s_.items()) + f". 굳기 2000~3500, 마찰 0.15~0.5, 잃는 몫 0.015~0.03, 띠 두께 {T_S - 0.1:.1f}~{T_S + 0.1:.1f}(바깥 원호 {T_A - 0.1:.1f}~{T_A + 0.1:.1f}), 핀 틈 다섯 가지, 헐거움 0과 4도를 짝지은 {bt['n']}경우에서 {bt['count'][0]}~{bt['count'][1]}번, 주기 {p_[0]:.2f}~{p_[1]:.2f}초. 함께 도는 무게 {wheel_mass()[0]:.0f} g. 공기의 저항은 안 셈")
    rows.add("요점: 레버를 느림 끝에서 빠름 끝으로 옮기면 주기가 짧아짐(모든 경우에서 12퍼센트 넘게)", bt["ratio"][0] >= 1.12,
             f"같은 물건에서 느림의 주기가 빠름의 {bt['ratio'][0]:.3f}~{bt['ratio'][1]:.3f}배(원본 {OR_F:.3f}배). 다섯 번 흔들리는 시간의 차이는 보통 {bt['five'][1]:.2f}초, 가장 작을 때 {bt['five'][0]:.2f}초라 보통 동영상(1초에 30장)에서도 {bt['five'][0] * 30:.0f}장 넘게 다름. 눈과 귀로는 빠르기의 비로 견줌. 이웃한 자리까지 차례가 다 맞은 것은 {bt['n']}경우에서 {bt['order']}경우")
    d_ = sp["dead"]
    rows.add("요점: 핀 바깥의 띠는 거의 안 움직이고 안쪽만 감겼다 풀림(10분의 1 아래)", max(d_.values()) <= 0.1 * sp["live"], f"{TH_S:g}도까지 돌릴 때 핀 바깥 띠가 움직인 최대: " + ", ".join(f"{a:g}도 자리 {v:.2f}" for a, v in d_.items()) + f" mm. 안쪽 띠는 {sp['live']:.1f} mm 까지")
    k0, k1 = max(1.0, r0[1]), max(1.0, r1[1])
    top_s = max(sp["stress"][0], sp["root"][0] * k0, sp["root"][1] * k1)
    life = (50.0 / top_s) ** (1 / 0.12)
    use = 500 * bt["count"][1]
    rows.add(f"스프링이 안 부러짐: 멈춤 각보다 큰 {TH_S:g}도까지 감고 풀 때 {X.LIM_P:.1f} 메가파스칼 아래, 500번 놓아도 피로의 3분의 1 아래", top_s <= X.LIM_P and use / life <= 1 / 3 and r0[0]["conv"] and r1[0]["conv"],
             f"굳기 3500, 띠 두께 {T_S - 0.1:.1f}~{T_S + 0.1:.1f}(바깥 원호 {T_A - 0.1:.1f}~{T_A + 0.1:.1f}), 레버 다섯 자리, 핀 틈 다섯 가지의 {sp['n']}모양: 띠 {sp['stress'][0]:.2f}({sp['stress'][1]}), 스터드 쪽 뿌리 {sp['root'][0]:.2f}의 {k0:.2f}배, 안쪽 뿌리 {sp['root'][1]:.2f}의 {k1:.2f}배(뿌리의 배는 유한 요소: {r0[0]['text']}; {r1[0]['text']}). 가장 큰 값이 500번 놓을 때의 모든 왕복({use}번)마다 걸린다고 쳐도 버티는 {life:.0f}번의 {use / life:.2f}배(S-N 50 곱하기 횟수의 -0.12 제곱). 띠의 칸을 두 배로 늘리면 돌림힘 {known[0]:.3f}배, 응력 {known[1]:.3f}배")
    rows.add("끼임 셈에 굳은 몸으로 안 넣은 띠는 손가락에 밀려 물러남(31.8 뉴턴 아래)", give[0] < X.PINCH_LIM, f"스터드와 핀 곁의 바깥 띠(각 {A_HARD:g}도까지)와 바퀴와 함께 도는 안쪽 끝은 굳은 몸으로 끼임 셈에 넣었음. 나머지는 가장 굳고 두꺼울 때 밀릴 수 있는 거리를 다 밀어도 {give[0]:.1f} 뉴턴(레버 {give[1]:g}도, 띠의 각 {give[2]:.0f}도, 굳기 1 mm 에 {give[3]:.1f} 뉴턴)")
    rows.add("스프링이 스스로나 다른 것에 안 닿음: 감김끼리, 스터드 덩이, 핀, 가운데 통과 0.6 mm 넘게 떨어짐", min(sp["coil"], sp["block"], sp["pin"], sp["tube"]) >= 0.6 and sp["out"] < RIN, f"위의 모든 모양에서 감김끼리 {sp['coil']:.2f}, 스터드 덩이 {sp['block']:.2f}, 핀과 이웃 감김 {sp['pin']:.2f}, 통 {sp['tube']:.2f} mm")
    lo, hi = PIN_G - 0.6, PIN_G + 0.6
    rows.add("두 핀과 띠의 틈: 핀과 띠가 둘레로 0.3 씩 크게 뽑혀도 안 끼임", lo >= 0.1, f"한쪽 틈 {PIN_G:g} mm, 뽑기 오차로 {lo:.2f}~{hi:.2f} mm. 이 폭의 양 끝을 위의 흔들림 셈에 넣었음(틈이 넓어도 느림과 빠름이 갈림). 핀 끝은 띠의 뒤 가장자리보다 {ZPI - Z0:.1f} mm 앞이라 바퀴의 앞뒤 놀음에도 안 벗어남")
    P = sp["pf"] * (RA + 5)
    rows.add("레버가 손을 떼도 머물고 바퀴가 흔들려도 안 끌려감: 멈춤 꼬치가 모양으로 막음", kp["멈춤 꼬치가 받침에서 옆으로"][1] > 0.3 and kp["멈춤 꼬치를 꽂은 레버를 왼쪽으로"][1] > 0.3, f"스프링이 핀을 미는 힘은 많아야 {sp['pf']:.2f} 뉴턴이라 꼬치에 걸리는 힘은 {P / R_LK:.2f} 뉴턴 아래. 꼬치 둘레의 틈으로 레버가 노는 각은 한쪽 {math.degrees((K.TURN_D - K.SKEWER_D) / R_LK):.2f}도")
    rows.add(*X.lock_row(lk))
    rows.add(*X.hand_row(nd))
    rows.add(f"바퀴가 멈춤 기둥에서 멈춤: 끼임과 스프링을 본 {TH_S:g}도보다 앞", all(48 < a < TH_S and v > 1.0 for a, v in sta), "두 쪽 " + ", ".join(f"{a:.2f}도(1도 더 가면 {v:.0f} 세제곱 mm 막힘)" for a, v in sta) + ". 원본은 90도")
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]))
    fe = [("레버 손잡이의 뿌리", lev), *zip(("바깥 핀의 뿌리", "안쪽 핀의 뿌리"), pin), ("바퀴 손잡이의 뿌리", han), ("앞틀을 당길 때", frm[0]), ("앞틀을 손끝으로 누를 때", frm[1]), ("바퀴 판", whl), *((f"앞틀의 가운데 구멍을 {a}도 쪽으로 밀 때", q) for a, q in zip((0, 90), hub))]
    rows.stress([*loads(), *fe], note=f"바퀴 손잡이 끝을 밀면 통이 가운데 꼬치를 {side_force()[1]:.0f} 뉴턴까지 밂")
    rows.pegs(pull(), len(H_F) + len(H_L) + len(H_R) + 1)
    (v1, _w1, n1), (v2, _w2, n2) = ov
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V, f"바퀴 각과 레버 자리를 바꾼 {n2}자세와 바닥판까지 모두 넣은 {n1}자세에서 겹침 최대 {max(v1, v2):.4f} 세제곱 mm(스프링은 그 각까지 감긴 모양)")
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] < 3.5 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {a:.2f} mm·{b:.1f} 세제곱 mm" for k, (a, b) in kp.items()))
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm")
    rows.add("손잡이: 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상", min(v[0] for v in fing.values()) >= X.FING_NEED and max(ZH, ZHW, SK_K, Z_AX) <= 60, ", ".join(f"{k} 옆의 손가락에서 {v[1]}까지 {v[0]:.1f} mm" for k, v in fing.items()) + f". 앞 끝은 레버 {ZH:g}, 바퀴 {ZHW:g}, 멈춤 꼬치 {SK_K} mm. 멈춤 꼬치는 손잡이 앞으로 {SK_K - ZH:g} mm 나와 손끝으로 집어 뺌")
    X.seen_row(rows, see)
    w = max(v for _, v in ordr)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(ordr)}가지를 1 mm 씩 옮겨 넣고 레버는 위에서 끼워 아래로 돌려 봄: 겹침 최대 {w:.4f} 세제곱 mm")
    gaps = {"레버 고리와 가운데 통": RL0 - RB, "레버 발과 턱의 벽": LIP_W - FT1, "레버 손잡이와 턱": LIP_R - KN[1], "두 핀과 띠": PIN_G}
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(gaps.values()) > 0.6, ", ".join(f"{k} {v:.2f}" for k, v in gaps.items()) + " mm")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 길이 세 가지 아래", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and len({q["len"] for q in SKEWERS}) <= 3 and Z_AX >= ZF1 and SK_L - K.BOARD_T >= LIP_Z[1] - 0.01 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. 앞틀 꼬치는 앞틀 앞으로 {Z_AX - ZF1:.1f} mm 나옴. 멈춤 고리는 쓰지 않음")
    T = GUIDE["steps"]
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = [(int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p, c_ in used if p == n_)) for n_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS]
    wrong_ = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes, want = [h_ for t_ in T[1:] for h_ in re.findall(r"\b([A-U]\d+)", t_)], {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not wrong_ and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == [*H_L, *H_R, H_C, *H_R, *H_F]
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {wrong_} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침": ("#fde3c4", "#b45309"), "레버": ("#bfdbfe", "#1d4ed8"), "스프링": ("#ef4444", "#991b1b"), "바퀴": ("#fde68a", "#a16207"), "앞틀": ("#dcfce7", "#15803d")}
RGB = {"뒤판": (232, 211, 176), "받침": (240, 190, 130), "레버": (130, 175, 250), "스프링": (235, 80, 80), "바퀴": (245, 205, 90), "앞틀": (150, 215, 170)}


def front(q=(0.0, 270.0)):
    d = {**statics(), **movers(q)}
    return {k: (flat(m), PAL.get(k, SKC)) for k, m in d.items() if k not in ("뒤판", "바닥판")}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)


def shade_png(items, rt, up, eye, sun, mid, sc, w, h):
    """입체들을 멀리서 비스듬히 본 그림(w x h 화소, 1 mm 가 sc 화소)을 깊이 버퍼로 그려 PNG 의 글자로. items [(세모 꼭짓점, 면 방향, 색)]"""
    from PIL import Image
    W, H = 2 * w, 2 * h
    dep, col = np.full((H, W), -np.inf), np.zeros((H, W, 4), np.uint8)
    for P, N, rgb in items:
        q = P - mid
        px, py, dz = W / 2 + 2 * sc * (q @ rt), H / 2 - 2 * sc * (q @ up), q @ eye
        lit = np.clip(np.outer(0.45 + 0.55 * np.maximum(0.0, N @ sun), rgb), 0, 255).astype(np.uint8)
        for k in np.flatnonzero(N @ eye > 0.01):
            x, y = px[k], py[k]
            ar = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
            x0, x1, y0, y1 = max(0, int(x.min() - 0.5)), min(W, int(x.max() + 1.5)), max(0, int(y.min() - 0.5)), min(H, int(y.max() + 1.5))
            if abs(ar) < 1e-6 or x0 >= x1 or y0 >= y1:
                continue
            cx, cy = np.arange(x0, x1)[None] + 0.5, np.arange(y0, y1)[:, None] + 0.5
            a = ((y[1] - y[2]) * (cx - x[2]) + (x[2] - x[1]) * (cy - y[2])) / ar
            b = ((y[2] - y[0]) * (cx - x[2]) + (x[0] - x[2]) * (cy - y[2])) / ar
            z = a * dz[k][0] + b * dz[k][1] + (1 - a - b) * dz[k][2]
            on = (a >= -1e-7) & (b >= -1e-7) & (a + b <= 1 + 1e-7) & (z > dep[y0:y1, x0:x1])
            dep[y0:y1, x0:x1][on] = z[on]
            col[y0:y1, x0:x1][on] = (*lit[k], 255)
    big_ = np.where(np.isfinite(dep), dep, -999.0)     # 깊이가 갑자기 달라지는 데는 어두운 테두리
    line = np.zeros((H, W), bool)
    line[:, 1:] |= np.abs(np.diff(big_, axis=1)) > 1.5
    line[1:] |= np.abs(np.diff(big_, axis=0)) > 1.5
    col[line] = (55, 65, 81, 255)
    out = io.BytesIO()
    Image.fromarray(col, "RGBA").resize((w, h), Image.Resampling.LANCZOS).quantize(256, method=Image.Quantize.FASTOCTREE).save(out, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(out.getvalue()).decode()


def iso(f, d, names, x0, y0, sc, az, el, mid=(0.0, 95.0, 20.0), size=(420, 380)):
    """입체를 비스듬히 본 그림(가운데가 x0, y0)"""
    a, e = az * DEG, el * DEG
    eye, rt = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)]), np.array([math.cos(a), 0.0, -math.sin(a)])
    sun = np.array([0.35, 0.6, 0.75]) / np.linalg.norm([0.35, 0.6, 0.75])
    its = [(np.asarray(t.triangles), np.asarray(t.face_normals), RGB.get(nm, (170, 120, 70))) for nm in names for t in [K.to_mesh(d[nm])]]
    w, h = size
    f.raw(f'<image x="{x0 - w / 2:.0f}" y="{y0 - h / 2:.0f}" width="{w}" height="{h}" href="{shade_png(its, rt, np.cross(eye, rt), eye, sun, np.array(mid), 2 * sc, 2 * w, 2 * h)}"/>')


def scene(f, lev, frame=0.35):
    """앞에서 본 모습. 앞틀은 속이 비치게"""
    q = front((0.0, lev))
    f.path(q["받침"][0], *PAL["받침"], 1.0)
    f.path(q["레버"][0], *PAL["레버"], 0.9)
    f.path(shift(sector(LIP_R, LIP_O, *LIP_A, 120), C), *PAL["받침"], 0.8)
    f.path(shift(marks(), C), "#7c2d12", "#7c2d12", 0.4)
    f.path(shift(rot(knob_plan(0.0, KD), lev - 270.0), C), *PAL["레버"], 0.9)
    f.path(q["바퀴"][0], *PAL["바퀴"], 0.9)
    f.path(q["레버"][0].intersection(shift(circ(63.0), C)), *PAL["레버"], 0.7, 0.55)
    f.path(q["스프링"][0], *PAL["스프링"], 0.9)
    f.path(shift(rot(unary_union([pin_plan(1), pin_plan(-1)]), lev - 270.0), C), "#1e3a8a", "#1e3a8a", 0.6)
    f.path(shift(knob_plan_w().difference(circ(RKB, pol(R_H, A_H))), C), "#f59e0b", PAL["바퀴"][1], 0.8, 0.45)
    f.path(q["앞틀"][0], *PAL["앞틀"], 0.9, frame)
    for k, (g, c) in q.items():
        if "꼬치" in k:
            f.path(g, *c, 0.6)


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(스프링과 핀이 보이게 바퀴와 앞틀을 비쳐 그림)", "h", "start", px=True)
    f.text(20, 48, "레버의 두 핀이 스프링의 한 자리를 끼워요. 핀에서 바퀴 쪽의 스프링만 일해서, 레버를 옮기면 흔들리는 빠르기가 달라져요", "s", "start", px=True)
    for x0, a, nm in ((235, LEV[0], "느림(SLOW) 끝"), (690, LEV[-1], "빠름(FAST) 끝")):
        f.at(x0, 610, 1.85)
        board(f)
        scene(f, a)
        f.text(x0, 690, nm, "t", "middle", px=True)
        if a == LEV[0]:
            f.label(C[0] - 58, C[1], -112, 205, "스터드 R(스프링의 바깥 끝)", "start")
            f.label(*pol(RA, a, C), -112, -2, "두 핀 P", "start")
            f.label(*pol(80, a, C), -40, -2, "레버 손잡이와 멈춤 꼬치", "start")
        else:
            f.label(*pol(sum(STOP_R) / 2, STOP_A, C), -30, 205, "멈춤 기둥", "start")
            f.label(*pol(62.0, 120.0, C), -112, 195, "균형 바퀴", "start")
            f.label(*pol(R_H, A_H, C), -40, -2, "바퀴 손잡이", "start")
    d = {**statics(), **movers((0.0, 270.0))}
    pins = [k for k in d if "꼬치" in k]
    f.text(1150, 80, "바퀴와 앞틀을 떼고 본 속", "t", "middle", px=True)
    iso(f, d, ["받침", "레버", "스프링", "멈춤 꼬치", *(f"꼬치 {h}" for h in H_L + H_R + [H_C])], 1150, 270, 1.6, 24, 18, (0.0, 95.0, 15.0))
    f.text(1150, 480, "다 만든 모습", "t", "middle", px=True)
    iso(f, d, ["받침", "레버", "스프링", "바퀴", "앞틀", *pins], 1150, 670, 1.6, 24, 18, (0.0, 95.0, 15.0))
    K.notes(f, 840, ["● 바퀴를 돌렸다 놓으면 스프링이 되돌려서 스스로 여러 번 흔들려요.", "● 핀에서 스터드까지의 스프링은 거의 안 움직여요."], x=40)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"base": (240, 250, 1.75), "frame": (700, 250, 1.75), "wheel": (1160, 230, 1.75), "lever": (380, 590, 1.75), "spring": (850, 590, 1.9)}
    more = {"base": [f"판 두께 {ZB:g}, 가운데 통 지름 {2 * RB:g}"], "frame": [f"판 두께 {ZF1 - ZF0:g}, 멈춤 기둥 높이 {ZF0 - ZC - 0.5:.1f}"], "wheel": [f"테 지름 {2 * R:g}, 판 두께 {ZW1 - ZC:g}"], "lever": [f"판 두께 {ZL1 - ZL0:g}, 두 핀 사이 {2 * PIN_G + T_A:.1f}"], "spring": [f"띠 두께 {T_S:g}(둥근 바깥 띠 {T_A:g}), 띠 높이 {Z1 - Z0:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        cx, cy, s = at[k]
        m = p["make"]()
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0))
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.0f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ". 사 올 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(), GUIDE["steps"]
    base, lever, spring, wheel, frame, lock = ([q[k][0]] for k in ("받침", "레버", "스프링", "바퀴", "앞틀", "멈춤 꼬치"))
    low = H_L + H_R + [H_C]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=low, stack=[("뒤판", K.BOARD_T, "board"), ("받침", ZB, "new")], stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], new=lever + lock, old=base, sk_old=low, spin=[(*C, 60.0, 80.0, -80.0)]),
        dict(cap=T[3], new=spring, old=base + lever, sk_old=low),
        dict(cap=T[4], new=wheel, old=base + lever + spring, sk_old=low),
        dict(cap=T[5], new=frame, old=base + lever + wheel, sk=H_F, sk_old=low),
        dict(cap=T[6], new=wheel, old=base + lever, sk_old=low, spin=[(*C, 50.0, 225.0, 315.0)]),
        dict(cap=T[7], new=lever + lock, old=base + wheel, sk_old=low, spin=[(*C, 78.0, 215.0, 325.0)]),
    ]
    at = K.Fig.at
    K.Fig.at = lambda f, x, y, k: at(f, x, y, 0.84 * k)       # 뒤판 위로 나온 바퀴와 앞틀이 칸 끝에 안 잘리게 이 그림만 조금 작게(n316 과 같음)
    try:
        return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                            note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])
    finally:
        K.Fig.at = at


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers((0.0, 270.0)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    pin = lambda n, hs: [s_(n, h, st[f"꼬치 {h}"]) for h in hs]                # noqa: E731
    return dict(turn=0, view=dict(az=24, el=18), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"]), *pin(SK_L, H_L), *pin(SK_G, H_R), *pin(SK_F, [H_C])]),
        dict(text=T[2], add=[pr("lever", mv["레버"]), s_(SK_K, "레버 손잡이 구멍", mv["멈춤 꼬치"])]),
        dict(text=T[3], add=[pr("spring", mv["스프링"])]),
        dict(text=T[4], add=[pr("wheel", mv["바퀴"])]),
        dict(text=T[5], add=[pr("frame", st["앞틀"]), *pin(SK_F, H_F)]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
