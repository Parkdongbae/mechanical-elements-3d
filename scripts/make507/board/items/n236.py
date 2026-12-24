# 236 두 폴 래칫 2 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m236.ts, 키트 kit/k236.ts(K236·state236), 설계표 docs/mm507-sheets/236.md.
# 원문: 레버 a 를 흔들면 거기 달린 두 폴 b·c 가 래칫 바퀴에 거의 끊이지 않는 원운동을 준다.
# 원본과 같은 것: 이 16개와 곧은 면(20도 갈고리꼴), 왼쪽 폴의 길이, 레버의 두 팔과 두 축의 자리(모두 같은 배율 1 단위 = 60 mm), 레버의 흔들림 40도, 폴이 제 무게로만 내려앉는 것.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 이끝을 1 mm 낮추고 오른쪽 폴을 1 mm 길게(뽑기 오차에도 폴이 이를 꼭 넘게), 폴의 코를 굵게, 크랭크와 연결봉(판화에 없는 보충)을 빼고 손으로 레버를 흔듦, 손잡이 팔이 덮개 밖의 딴 부품이고 짧음, 폴과 레버를 굵게, 살창 덮개, 멈춤 턱, 바퀴 속 멈춤 폴과 누름 판.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0). 바퀴 좌표는 바퀴 축이 원점. 레버 각 g(도): 0 = 판화 자세, + = 손잡이가 내려간 쪽.
# 앞뒤(z) 쌓기: 받침판 0~5 · 레버 판 5.8~10.3(두 폴 핀과 가운데 통이 앞으로 솟음) · 두 폴과 바퀴 이 10.5~23.7 · 덮개 앞판 25.0~31.7 · 손잡이 팔 32.1~41.1 · 가로 꼬치 44 · 손잡이 끝 60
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

NO = 236
NAME = "두 폴 래칫 2"
MODEL = "m236"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k236.ts K236, 1 단위 = 60 mm) ═════════════════
SC = 60.0
NT, PIT = 16, 22.5
RT0, RR, D_TIP0 = 0.75 * SC, 0.64 * SC, 3.030824     # 원본의 이끝, 이뿌리 반지름, 이끝이 이뿌리보다 시계 쪽으로 앞선 각
RT = 44.0                                         # 만드는 이끝: 곧은 면은 원본의 선 그대로 두고 끝을 1 mm 낮춤(부품이 크거나 작게 뽑혀도 흔들림 40도로 폴이 이를 꼭 넘게)


def _tip():
    """원본의 곧은 면 위에서 반지름이 RT 인 점이 앞선 각"""
    bx, by = RT0 * math.cos(D_TIP0 * DEG), -RT0 * math.sin(D_TIP0 * DEG)
    dx, dy = bx - RR, by
    q = (-RR * dx + math.sqrt((RR * dx) ** 2 - (dx * dx + dy * dy) * (RR * RR - RT * RT))) / (dx * dx + dy * dy)
    return -math.atan2(q * dy, RR + q * dx) / DEG


D_TIP = _tip()
F_ = ((0.3315 - 0.051) * SC, (2.309 - 1.0) * SC)      # 바퀴 축에서 본 레버 받침점
PIN_L = {"b": (-0.61203 * SC, 0.068 * SC), "c": (0.34851 * SC, -0.272 * SC)}      # 레버 좌표의 두 폴 핀
AH0, LH0 = 174.74, 1.8 * SC                       # 원본의 손잡이: 레버 좌표에서 본 방향, 길이
L0_NOSE = {"b": 1.117170 * SC, "c": 0.910460 * SC}  # 원본의 폴 핀에서 코 원 가운데까지
L_NOSE = {"b": L0_NOSE["b"], "c": L0_NOSE["c"] + 1.0}      # 오른쪽 폴만 1 mm 길게: 두 폴이 이를 넘는 때의 여유가 고르게 나뉨
RN0, RN = 0.014 * SC, 1.1                         # 코 원 반지름: 원본의 비율, 만드는 것(코가 2.2 mm 로 2 mm 살보다 굵게)
RHO0 = 143.5623
SWING = (-20.0, 20.0)                             # 레버가 흔들리는 두 끝(원본과 같음)
GO = (29.7856, 15.2144)                           # 원본에서 손잡이를 내릴 때, 올릴 때 바퀴가 도는 각
MID = (SWING[0] + SWING[1]) / 2
KO = {"b": "왼쪽 폴", "c": "오른쪽 폴"}
PTS = {
    "b": [(1.0544, -0.0210), (1.0479, -0.0226), (1.0321, -0.0223), (1.0196, -0.0262), (1.0110, -0.0320), (1.0034, -0.0410), (0.9996, -0.0493), (0.9979, -0.0570), (0.9977, -0.0650), (0.9991, -0.0727), (1.0019, -0.0801), (1.0287, -0.1323),
          (1.0304, -0.1391), (1.0291, -0.1477), (1.0249, -0.1544), (1.0184, -0.1589), (1.0106, -0.1606), (0.7428, -0.1625), (0.3851, -0.0994), (0.0552, 0.0223), (0.0493, 0.0261), (0.0400, 0.0377), (0.0309, 0.0455), (0.0202, 0.0512),
          (0.0083, 0.0544), (-0.0036, 0.0549), (-0.0155, 0.0528), (-0.0267, 0.0481), (-0.0358, 0.0418), (-0.0440, 0.0330), (-0.0502, 0.0225), (-0.0539, 0.0111), (-0.0550, -0.0009), (-0.0524, -0.0168), (-0.0453, -0.0313), (-0.0350, -0.0424),
          (-0.0213, -0.0507), (-0.0123, -0.0536), (-0.0029, -0.0549), (0.0076, -0.0545), (0.0197, -0.0519), (0.0275, -0.0528), (0.3653, -0.1771), (0.7360, -0.2425), (1.1084, -0.2398), (1.1181, -0.2386), (1.1261, -0.2356), (1.1343, -0.2302),
          (1.1407, -0.2232), (1.1454, -0.2146), (1.1477, -0.2063), (1.1482, -0.1969), (1.1463, -0.1873), (1.1012, -0.0986), (1.0988, -0.0968), (1.0846, -0.0928), (1.0719, -0.0873), (1.0581, -0.0786), (1.0565, -0.0754), (1.0577, -0.0727),
          (1.1118, -0.0194), (1.1155, -0.0197), (1.1182, -0.0187), (1.1290, -0.0076), (1.1306, -0.0038), (1.1312, 0.0004), (1.1304, 0.0046), (1.1285, 0.0083), (1.1256, 0.0112), (1.1220, 0.0132), (1.1179, 0.0140), (1.1137, 0.0136)],
    "c": [(0.8535, -0.0318), (0.8471, -0.0349), (0.8318, -0.0374), (0.8233, -0.0412), (0.8138, -0.0490), (0.8073, -0.0589), (0.8048, -0.0662), (0.8038, -0.0735), (0.8040, -0.0800), (0.8055, -0.0875), (0.8085, -0.0945), (0.8318, -0.1377),
          (0.8335, -0.1432), (0.8337, -0.1482), (0.8323, -0.1539), (0.8293, -0.1589), (0.8250, -0.1629), (0.8199, -0.1654), (0.8151, -0.1663), (0.6152, -0.1796), (0.3228, -0.1172), (0.0574, 0.0160), (0.0519, 0.0204), (0.0441, 0.0328),
          (0.0360, 0.0415), (0.0259, 0.0485), (0.0146, 0.0530), (0.0016, 0.0550), (-0.0107, 0.0539), (-0.0233, 0.0498), (-0.0339, 0.0433), (-0.0426, 0.0348), (-0.0497, 0.0237), (-0.0537, 0.0120), (-0.0550, -0.0011), (-0.0527, -0.0157),
          (-0.0471, -0.0284), (-0.0380, -0.0397), (-0.0261, -0.0484), (-0.0174, -0.0522), (-0.0082, -0.0544), (0.0014, -0.0550), (0.0137, -0.0538), (0.0214, -0.0555), (0.2955, -0.1929), (0.6020, -0.2592), (0.6112, -0.2601), (0.9152, -0.2398),
          (0.9271, -0.2366), (0.9383, -0.2292), (0.9463, -0.2187), (0.9503, -0.2073), (0.9505, -0.1942), (0.9469, -0.1826), (0.9017, -0.0997), (0.8989, -0.0978), (0.8865, -0.0954), (0.8754, -0.0919), (0.8707, -0.0899), (0.8691, -0.0873),
          (0.8696, -0.0846), (0.9097, -0.0201), (0.9130, -0.0195), (0.9153, -0.0178), (0.9237, -0.0044), (0.9245, 0.0001), (0.9236, 0.0047), (0.9215, 0.0086), (0.9181, 0.0117), (0.9139, 0.0136), (0.9094, 0.0140), (0.9048, 0.0128),
          (0.9011, 0.0104)]}

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE = 5.0
AX, AXP = 0.2, 0.2                                # 바퀴·레버, 폴이 앞뒤로 노는 양
COLLAR = 5.6                                      # 레버 기둥 둘레의 낮은 턱(레버는 여기에만 얹힘)
AZ0, AZ1 = COLLAR + AX, 10.3                      # 레버 판
PZ0, PZ1 = AZ1 + AXP, 23.7                        # 두 폴의 몸통
LZ0, LZ1 = 25.0, 31.7                             # 덮개 앞판
PZD = LZ0 - AXP                                   # 폴 통의 앞면(덮개가 막아 앞으로 못 빠짐)
WZ0, WZR, TZ0, WZ1 = Z_BASE + AX, 6.2, 10.4, 23.7      # 바퀴: 통 뒷면, 테 뒷면, 톱니 뒷면, 앞면
HZ0, HZ1 = LZ1 + 0.4, 41.1                        # 손잡이 팔
WEB_T = 2.8                                       # 바퀴 앞판
SKR = K.SKEWER_D / 2
SK_BACK = -8.0
HTOP = 60.0                                       # 손잡이 끝

# ═════════════════ 치수 ═════════════════
CLR = 0.2                                         # 도는 자리의 틈(한쪽)
OW = (5.0, 56.9)                                  # 바퀴 축
OB = (OW[0] + F_[0], OW[1] + F_[1])               # 레버 받침점
LH, AH = 57.0, AH0                                # 받침점에서 손잡이까지, 레버 좌표에서 본 방향(원본과 같음)
PW_R, PB_R, PIN_R = 9.0, 10.0, 5.5                # 바퀴 기둥, 레버 기둥, 폴 핀(레버와 한 몸)
HUB_W, HUB_B = 20.5, 20.5                         # 바퀴 뒤 받침 고리, 레버 기둥 둘레의 턱
TOW_R, HEX = 13.2, 12.9                           # 레버 가운데 통, 그 앞 끝의 육각(가운데에서 평평한 면까지)
BOSS_R, DRUM = 10.4, 9.0                           # 폴 핀 둘레의 레버 둥근 끝, 폴의 통
RIM_IN = 34.0                                     # 바퀴 테 안쪽
KN, ARM_W = 8.0, 9.0                              # 손잡이 반지름, 손잡이 팔의 반폭
SK_X, SK_LID, SK_AN = 35, 35, 15                 # 레버 기둥의 가로 꼬치, 덮개 꼬치, 받침판 꼬치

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


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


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


# ═════════════════ 움직임(바퀴 윤곽과 두 코 원의 닿음을 풂) ═════════════════
@lru_cache(None)
def teeth_outline():
    """이 16개 둘레(원본 wheelOutline236 과 같은 식)"""
    p = []
    for k in range(NT):
        p += [pol(RR, k * PIT), pol(RT, k * PIT - D_TIP)]
    return Polygon(p)


@lru_cache(None)
def made_teeth():
    """실제로 만드는 이: 이끝 0.25, 이골 구석 0.2 둥글림(코 원 0.8 보다 작아 코가 앉는 자리는 그대로)"""
    return teeth_outline().buffer(-0.25, 8).buffer(0.25, 8).buffer(0.2, 16).buffer(-0.2, 16)


def _edges(rt, dt):
    """이 하나와 그 이웃의 변(시작점, 방향, 길이의 제곱, 걸친 각)"""
    q = [(pol(RR, k * PIT), pol(rt, k * PIT - dt), k * PIT - dt, k * PIT) for k in (0, 1)] + [(pol(rt, k * PIT - dt), pol(RR, (k + 1) * PIT), k * PIT - dt, (k + 1) * PIT) for k in (-1, 0, 1)]
    return [(*a, b[0] - a[0], b[1] - a[1], (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, lo, hi) for a, b, lo, hi in q]


EDGES, EDGES0 = _edges(RT, D_TIP), _edges(RT0, D_TIP0)


def in_teeth(x, y, t, edges=EDGES, rt=RT):
    """점이 톱니 윤곽(teeth_outline)에서 t 안쪽까지 들어갔나. 이 하나 폭만큼 되풀이되므로 이웃한 변 다섯만 봄(다각형을 t 부풀린 것과 같은 답)"""
    r = math.hypot(x, y)
    if r > rt + t or r < RR - 3.0:
        return r < RR
    a = math.degrees(math.atan2(y, x)) % PIT
    px, py = r * math.cos(a * DEG), r * math.sin(a * DEG)
    ux, uy, n = px / r, py / r, 0
    for x0, y0, dx, dy, q, lo, hi in edges:
        s = ((px - x0) * dx + (py - y0) * dy) / q
        s = 0.0 if s < 0.0 else 1.0 if s > 1.0 else s
        if (x0 + s * dx - px) ** 2 + (y0 + s * dy - py) ** 2 < t * t:
            return True
        if lo <= a < hi and (x0 * dy - y0 * dx) / (ux * dy - uy * dx) > r:    # 바깥으로 뻗은 살이 이 변을 지남
            n += 1
    return n % 2 == 1


def pin_at(k, g, off=(0.0, 0.0)):
    """폴 핀(바퀴 축이 원점). g: 레버 각"""
    c, s = math.cos(g * DEG), math.sin(g * DEG)
    x, y = PIN_L[k]
    return F_[0] + x * c - y * s + off[0], F_[1] + x * s + y * c + off[1]


NO_OFF = ((0.0, 0.0), (0.0, 0.0))


class Sim:
    """레버 각 g 를 조금씩 옮기며 두 폴(제 무게로 내려앉음)과 바퀴를 풂. 손잡이가 내려갈 때(g 가 늘 때) 왼쪽 폴이, 올라갈 때 오른쪽 폴이 이의 곧은 면을 밂.
    e: 폴과 바퀴의 윤곽이 저마다 한쪽으로 통통한 양, off: 두 폴 핀이 바퀴에 대해 밀린 양, book: 원본의 치수로 풂(풀이가 원본과 맞는지 볼 때)"""

    def __init__(self, e=0.0, g=SWING[0], off=NO_OFF, rho=RHO0, book=False):
        self.L, self.edges, self.rt = (L0_NOSE, EDGES0, RT0) if book else (L_NOSE, EDGES, RT)
        self.fat, self.g, self.rho, self.off = (RN0 if book else RN) + 2 * e - 0.002, g, rho, dict(zip("bc", off))
        self.lam = {}
        for k in "bc":
            q = pin_at(k, g, self.off[k])
            self.lam[k] = math.degrees(math.atan2(-q[1], -q[0])) - 60.0
            self.settle(k)

    def hit(self, k, lam=None, rho=None):
        q = pin_at(k, self.g, self.off[k])
        x, y = pol(self.L[k], self.lam[k] if lam is None else lam, q)
        r = -(self.rho if rho is None else rho) * DEG
        c, s = math.cos(r), math.sin(r)
        return in_teeth(x * c - y * s, x * s + y * c, self.fat, self.edges, self.rt)

    def settle(self, k):
        """폴이 제 무게로 닿는 데까지 내려옴(반시계가 바퀴 쪽)"""
        a = self.lam[k]
        if self.hit(k, a):
            while self.hit(k, a):
                a -= 0.02
        else:
            while not self.hit(k, a + 0.02):
                a += 0.02
        lo, hi = a + 0.02, a
        for _ in range(9):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if self.hit(k, m) else (lo, m)
        self.lam[k] = hi

    def step(self, g, seat="bc"):
        d, self.g = "b" if g > self.g else "c", g
        if self.hit(d) and self.hit(d, self.lam[d] - 0.5):                    # 살짝 들어도 안 풀리면 이의 곧은 면을 민 것
            for e in (0.0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3):
                r = next((0.01 * i for i in range(1, 120) if not self.hit(d, self.lam[d] - e, self.rho + 0.01 * i)), None)
                if r:
                    self.lam[d] -= e
                    self.rho += r
                    break
            else:
                raise RuntimeError("못 풂")
        for k in seat:
            self.settle(k)

    def state(self):
        return self.g, self.rho, self.lam["b"], self.lam["c"]

    def stroke(self, a, b, n):
        out = []
        for i in range(1, n + 1):
            self.step(a + (b - a) * i / n)
            out.append(self.state())
        return out


NS = 400                                          # 한쪽으로 가는 걸음 수(0.1도마다)


@lru_cache(None)
def cycle(e=0.0, off=NO_OFF, sw=SWING, n=NS, book=False):
    """되풀이되는 한 왕복(둘째 왕복): [(레버 각, 바퀴 각, 왼쪽 폴 각, 오른쪽 폴 각)]. 앞 n 개는 손잡이를 내림, 뒤 n 개는 올림"""
    s = Sim(e, sw[0], off, book=book)
    s.stroke(*sw, n)
    s.stroke(*sw[::-1], n)
    return tuple(s.stroke(*sw, n) + s.stroke(*sw[::-1], n))


def lam_of(s, k):
    return s[2] if k == "b" else s[3]


def in_pawl(g, k, s, off=(0.0, 0.0)):
    """바퀴 좌표의 윤곽 g 를 폴 k 의 좌표로"""
    p = pin_at(k, s[0], off)
    return affinity.rotate(affinity.translate(g, -p[0], -p[1]), -lam_of(s, k), origin=(0, 0))


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def tooth_sweep(k):
    """폴 k 에서 본, 톱니가 한 왕복 동안 지나는 자리"""
    return unary_union([in_pawl(affinity.rotate(teeth_outline(), s[1], origin=(0, 0)), k, s) for s in cycle()[::5]])


@lru_cache(None)
def nose_seat():
    """코 원이 이골 구석에 앉았을 때(곧은 면과 비탈에 함께 닿음) 이뿌리에서 곧은 면의 닿은 점까지"""
    _, _, fx, fy, *_ = EDGES[0]                                               # 이뿌리에서 곧은 면
    _, _, gx, gy, *_ = EDGES[2]                                               # 그 이뿌리로 내려오는 비탈
    return RN / math.tan(math.acos(-(fx * gx + fy * gy) / math.hypot(fx, fy) / math.hypot(gx, gy)) / 2)


@lru_cache(None)
def nose_plan(k):
    """이골로 내려가는 코: 원본 점열을 둘레로 RN - RN0 만큼 굵게(코 원의 가운데는 L_NOSE)"""
    g = Polygon([(x * SC, y * SC) for x, y in PTS[k]]).buffer(0).buffer(RN - RN0, 32)
    return big(affinity.translate(g, L_NOSE[k] - L0_NOSE[k], 0.0).intersection(box(L_NOSE[k] - 7.0, -9.0, 99.0, 5.0)))


# 폴 몸통의 등뼈(폴 핀이 원점, +x 가 코 쪽, -y 가 바퀴에서 먼 쪽): 자리와 반폭
SPINE = {"b": ((0.0, 0.0, DRUM), (20.0, -11.0, 6.0), (36.0, -17.5, 7.0), (50.0, -17.0, 7.0), (57.5, -8.5, 7.0)),
         "c": ((0.0, 0.0, DRUM), (14.0, -1.0, 5.5), (26.0, -5.0, 5.5), (40.0, -10.0, 6.5), (45.0, -8.5, 6.5))}
TOOTH_CLR = (0.3, 0.65, 1.5)                       # 폴과 톱니가 지나는 자리 사이: 코 바로 옆(코에서 0.8 mm 안, 이에 닿는 자리), 폴의 나머지, 코에서 먼 몸통


@lru_cache(None)
def tooth_void(k):
    s, L = tooth_sweep(k), L_NOSE[k]
    near = nose_plan(k).intersection(box(L - 5.0, -4.0, 99.0, 9.0)).buffer(0.75, 16)
    return unary_union([s.buffer(TOOTH_CLR[0], 16), s.buffer(TOOTH_CLR[1], 16).difference(near), s.intersection(box(-99.0, -99.0, L - 8.0, 99.0)).buffer(TOOTH_CLR[2], 16)])


@lru_cache(None)
def tower_sweep(k):
    """폴 k 에서 본, 레버 가운데 통이 한 왕복 동안 있는 자리"""
    return unary_union([in_pawl(circ(TOW_R + 1.0, F_), k, s) for s in cycle()[::5]])


@lru_cache(None)
def pawl_plan(k):
    """폴 윤곽: 코는 원본 점열을 RN - RN0 만큼 굵게, 몸통은 더 굵게. 톱니가 지나는 자리에서 TOOTH_CLR 만큼, 레버 가운데 통에서 1.0 넘게 떨어짐"""
    p = SPINE[k]
    g = unary_union([unary_union([circ(a[2], a[:2]), circ(b[2], b[:2])]).convex_hull for a, b in zip(p, p[1:])])
    root = unary_union([circ(p[-1][2], p[-1][:2]), nose_plan(k)]).convex_hull
    g = unary_union([g, root]).buffer(3.0, 32).buffer(-3.0, 32)
    g = g.difference(tooth_void(k)).difference(tower_sweep(k))
    g = big(g.buffer(-0.8, 16).buffer(0.8, 16))
    g = big(unary_union([g, nose_plan(k)]).buffer(0.3, 16).buffer(-0.3, 16))
    L = L_NOSE[k]                                                             # 코 뒤쪽을 톱니가 지나는 자리 바로 앞까지 메움(가는 코가 안 부러지게)
    g = unary_union([g, box(L - 9.0, -6.0, L + 0.2, 2.0).difference(tooth_void(k))]).buffer(-0.3, 16).buffer(0.6, 16).buffer(-0.3, 16)
    g = g.difference(tooth_void(k).difference(nose_plan(k).buffer(0.01))).buffer(-0.2, 16).buffer(0.2, 16)
    return big(g).union(circ(DRUM, n=256)).difference(circ(PIN_R + CLR)).simplify(0.002)


@lru_cache(None)
def lever_plan():
    """레버 판(받침점이 원점, 레버 각 0): 가운데와 두 폴 핀의 둥근 끝"""
    hull = lambda *q: unary_union(q).convex_hull                              # noqa: E731
    f, b, c = circ(TOW_R, n=256), circ(BOSS_R, PIN_L["b"], 256), circ(BOSS_R, PIN_L["c"], 256)
    return unary_union([hull(f, b), hull(f, c)]).buffer(4.0, 32).buffer(-4.0, 32)


@lru_cache(None)
def hand_plan():
    """손잡이 팔(받침점이 원점, 레버 각 0): 육각 구멍은 뺌"""
    a, b = circ(HEX + 5.0, n=256), circ(ARM_W, pol(LH, AH), 256)
    return unary_union([a, b]).convex_hull.difference(hexa(CLR / 2))


def hexa(d=0.0):
    """육각(가운데에서 평평한 면까지 HEX + d). 한 모서리가 손잡이 쪽을 봄"""
    return Polygon([pol((HEX + d) / math.cos(30 * DEG), AH + 60 * i) for i in range(6)])


@lru_cache(None)
def lever_sweep():
    return unary_union([put(lever_plan(), SWING[0] + (SWING[1] - SWING[0]) * i / 60, F_) for i in range(61)])


@lru_cache(None)
def pawl_sweep(k):
    """폴 k 가 한 왕복 동안 지나는 자리(바퀴 축이 원점)"""
    return unary_union([put(pawl_plan(k), lam_of(s, k), pin_at(k, s[0])) for s in cycle()[::8]])


STOP_D = 6.4                                      # 멈춤 턱의 깊이


@lru_cache(None)
def stop_pads():
    """레버를 멈추는 두 턱(바퀴 축이 원점): (위 = 손잡이를 다 올렸을 때, 아래 = 다 내렸을 때). 왼쪽 핀의 둥근 끝이 넓게 닿음"""
    out = []
    a0 = math.degrees(math.atan2(PIN_L["b"][1], PIN_L["b"][0]))
    for g, s in ((SWING[0], -1.0), (SWING[1], 1.0)):                          # s: 레버가 가는 쪽(+ 는 반시계)
        q = pin_at("b", g)
        t = pol(1.0, a0 + g + 90.0 * s)
        o = big(affinity.rotate(box(BOSS_R - 4.0, -10.0, BOSS_R + STOP_D, 10.0), a0 + g + 90.0 * s, origin=(0, 0)).difference(circ(BOSS_R, n=256)))
        out.append(affinity.translate(o, *q).intersection(box(-99.0, -99.0, 99.0, 170.0 - OW[1])).buffer(-0.6).buffer(0.6).difference(lever_sweep().buffer(0.01)))
    return tuple(big(p) for p in out)


# ═════════════════ 덮개와 받침판의 윤곽 ═════════════════
LID_G, LID_W, COL_R = 1.2, 2.6, 5.8               # 덮개 옆벽과 움직이는 부품 사이, 옆벽 두께, 꼬치 기둥 반지름
H_L = ("F1", "F2", "F4", "F13", "F15", "G15", "P15", "Q15", "Q13", "Q4", "Q2", "Q1")      # 덮개와 받침판을 함께 꿰는 꼬치
H_B = ("G8", "M15", "P8")                         # 받침판만 붙드는 짧은 꼬치(덮개 속)
PAD_T = 7.0                                       # 짧은 꼬치 끝(7 mm)과 같은 높이의 둥근 턱
PAD_R = 5.0
RING_R, WHOLE = 14.0, 0.25                        # 덮개 뒤의 고리(바퀴 앞판을 막음), 바퀴 기둥 끝이 들어가는 구멍의 틈
LHOLE = 15.6                                      # 레버 통이 지나는 덮개 구멍
SLOT_W, RIB, TIE, SLOT_L = 5.8, 2.8, 4.4, 18.0    # 보는 창의 폭(0.3 홀쭉하게 뽑혀 6.4 가 되어도 눌린 가는 손가락 7.5 mm 보다 1 mm 넘게 좁음), 창 사이의 살, 가로 살, 창의 길이
SLOT_0 = (-2.0, 59.0)                             # 창 하나의 가운데(바퀴 축에서)


def at_hole(h):
    x, y = K.hole(h)
    return x - OW[0], y - OW[1]


@lru_cache(None)
def keep_out():
    """덮개 옆벽과 꼬치 기둥이 피해야 하는 자리(바퀴 축이 원점)"""
    return unary_union([circ(RT, n=256), pawl_sweep("b"), pawl_sweep("c"), lever_sweep()]).buffer(LID_G, 32)


@lru_cache(None)
def hand_sweep():
    """손잡이 팔이 한 왕복 동안 지나는 자리. 덮개가 이보다 넓어 덮개 가장자리와 팔 사이에 손가락이 안 낌"""
    return unary_union([put(hand_plan().convex_hull, SWING[0] + (SWING[1] - SWING[0]) * i / 60, F_) for i in range(61)]).buffer(0.2)


@lru_cache(None)
def lid_plan():
    """덮개와 받침판의 바깥 윤곽(바퀴 축이 원점)"""
    return unary_union([keep_out(), *[p.buffer(0.3) for p in stop_pads()], *[circ(COL_R - LID_W, at_hole(h)) for h in H_L]]).convex_hull.buffer(LID_W, 32).union(hand_sweep()).convex_hull


@lru_cache(None)
def lid_wall():
    """덮개의 옆벽과 꼬치 기둥"""
    g = lid_plan()
    return unary_union([g.difference(g.buffer(-LID_W)), *[circ(COL_R, at_hole(h)) for h in H_L]]).buffer(1.0).buffer(-1.0).intersection(g)


@lru_cache(None)
def lid_holes():
    return unary_union([circ(PW_R + WHOLE, n=256), circ(LHOLE, F_, 256)])


@lru_cache(None)
def slots():
    """덮개 앞판의 보는 창: 폭 SLOT_W 의 세로 창을 어긋나게 늘어놓음(GLM 이 짠 것을 줄여 씀)"""
    reg = lid_plan().buffer(-LID_W - 1.0).difference(unary_union([circ(RING_R + 0.5), circ(LHOLE + 4.0, F_), *[circ(COL_R + 0.5, at_hole(h)) for h in H_L]]))
    p, q, (x0, y0), out = SLOT_W + RIB, SLOT_L + TIE, SLOT_0, []
    for k in range(-20, 21):
        for m in range(-12, 13):
            y = y0 + (q / 2 if k % 2 else 0.0) + m * q
            g = box(x0 + k * p - SLOT_W / 2, y - SLOT_L / 2, x0 + k * p + SLOT_W / 2, y + SLOT_L / 2).intersection(reg).buffer(-1.0, 8).buffer(1.0, 8)
            out += [v for v in getattr(g, "geoms", [g]) if v.area >= 20.0]
    return tuple(out)


@lru_cache(None)
def lid_face():
    return lid_plan().difference(lid_holes()).difference(unary_union(slots()))


# ═════════════════ 바퀴 속 멈춤 폴(제 무게로 바퀴 테 안쪽의 작은 톱니에 걸려 되돌이를 막음) ═════════════════
NN, ND, NLEAN, NZ0 = 100, 0.7, 28.0, 7.7           # 바퀴 테 안쪽의 작은 톱니: 수, 깊이, 가파른 면이 누운 각, 톱니 띠의 뒷면
SP_A = (256.4, 302.4)                             # 멈춤 폴의 굴대, 코가 있는 쪽(바퀴 축에서 본 방향)
SP_R, SP_H, SP_C = 26.2, 3.6, 0.5                 # 멈춤 폴의 둥근 뿌리: 자리, 반지름, 받침 홈과의 틈
SP_Z = (Z_BASE + 0.2, 20.2)                       # 멈춤 폴의 앞뒤
SP_CH = (2.9, 1.5)                                # 코 앞쪽 비탈(바퀴를 씌울 때 코가 들림): 깊이, 높이
SP_O = pol(SP_R, SP_A[0])


@lru_cache(None)
def notch_void():
    """바퀴 테 안쪽의 빈 곳: 골 바닥에서 반시계 쪽으로 가파른 면, 그다음 완만한 비탈"""
    p, a = [], math.degrees(ND * math.tan(NLEAN * DEG) / RIM_IN)
    for k in range(NN):
        p += [pol(RIM_IN, k * 360.0 / NN), pol(RIM_IN - ND, k * 360.0 / NN + a)]
    return Polygon(p).buffer(-0.12, 8).buffer(0.24, 8).buffer(-0.12, 8)


@lru_cache(None)
def stop_plan(cut=0.0):
    """멈춤 폴 윗모습(바퀴 축이 원점, 코가 골 바닥에 앉은 자세). cut: 코 바깥쪽을 깎은 양"""
    a = SP_A[1]
    at = lambda r, s: (r * math.cos(a * DEG) - s * math.sin(a * DEG), r * math.sin(a * DEG) + s * math.cos(a * DEG))      # noqa: E731
    k, low = math.tan(NLEAN * DEG), math.tan(26.0 * DEG)
    nose = [at(RIM_IN, -0.12), at(RIM_IN - 5.5, 5.5 * k - 0.12), at(RIM_IN - 11.0, 2.5), at(RIM_IN - 5.5 * low, -5.5)]
    g = unary_union([Polygon(nose), circ(2.4, SP_O)]).convex_hull.union(circ(SP_H, SP_O, 64))
    g = g.buffer(-0.3, 16).buffer(0.3, 16)
    return g.difference(affinity.translate(circ(99.0).difference(circ(RIM_IN - cut, n=256)), 0.0, 0.0)) if cut else g


@lru_cache(None)
def _rim_metal():
    g = circ(RIM_IN + 1.5, n=256).difference(notch_void())
    shapely.prepare(g)
    return g


@lru_cache(4096)
def stop_ang(rho):
    """바퀴 각이 rho 일 때 멈춤 폴이 코가 골 바닥에 앉은 자세에서 들린 각(도, + 는 코가 들림)"""
    r = rho % (360.0 / NN)
    f = lambda q: affinity.rotate(affinity.rotate(stop_plan(), q, origin=SP_O), -r, origin=(0, 0)).intersection(_rim_metal()).area > 1e-5      # noqa: E731
    lo, hi = -1.5, 6.0
    if f(hi):
        raise RuntimeError("멈춤 폴이 안 들림")
    while hi - lo > 0.002:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) else (lo, m)
    return hi + 0.01


@lru_cache(None)
def stop_local():
    """멈춤 폴 입체(바퀴 축이 원점)"""
    d, h = SP_CH
    m = K.prism(stop_plan(), SP_Z[0], SP_Z[1] - h)
    for i in range(8):
        m = m + K.prism(big(stop_plan(d * (i + 1) / 8 + 0.6)), SP_Z[1] - h - 0.01 + h * i / 8, SP_Z[1] - h + h * (i + 1) / 8)
    return tidy(m)


@lru_cache(None)
def cup_plan():
    """받침판에 솟은 홈: 멈춤 폴의 둥근 뿌리를 감싸고 바퀴가 되돌려 할 때 폴을 버팀(바퀴 축이 원점)"""
    o = (SP_O[0], SP_O[1] + SP_C - 0.05)
    n = pol(RIM_IN, SP_A[1])
    a = math.degrees(math.atan2(n[1] - SP_O[1], n[0] - SP_O[0]))
    ring = circ(RIM_IN - ND - 1.0, n=256).difference(circ(HUB_W + 0.7, n=256))
    g = unary_union([circ(SP_H + SP_C + 5.0, o), affinity.translate(circ(SP_H + SP_C + 5.0, o), -4.0, 0.0)]).intersection(ring).difference(circ(SP_H + SP_C, o, 64))
    slot = Polygon([o, pol(30, a - 7.0, o), pol(30, a + 9.0, o)]).buffer(2.4 + 0.65)
    lip = ring.intersection(Polygon([(0, 0), pol(60, 250.0), pol(60, 265.0), pol(60, 280.0)])).difference(circ(24.0))       # 아래 입술: 바퀴를 씌우기 전에 멈춤 폴의 코가 3도쯤만 처지게 받침
    swept = unary_union([affinity.rotate(stop_plan(), q, origin=SP_O) for q in (-2.2, -1.5, -0.7, 0.0, 3.0, 6.0)]).buffer(0.25)
    lip = lip.difference(swept).difference(Polygon([SP_O, pol(60, a - 3.0, SP_O), pol(60, 80.0, SP_O), pol(60, 170.0, SP_O)]))
    return big(g.difference(slot).union(lip).difference(circ(SP_H + SP_C, o, 64)).buffer(-0.5, 16).buffer(0.5, 16))


# ═════════════════ 입체 ═════════════════
ZX_B = HZ1 + AX + SKR                              # 레버 기둥을 가로지르는 꼬치의 높이
POST_UP = HZ1 + AX + 5.3 + 3.4 - ZX_B             # 가로 꼬치 가운데에서 기둥 끝까지(기둥 높이는 꼬치 지름을 따라 안 바뀜: 가장 굵은 5.3 에 맞춤)
XA_B = 90.0                                       # 가로 꼬치가 놓인 방향
P_BORE = {"바퀴": PW_R - 2 * WALL, "레버": PB_R - 2 * WALL, "핀": 2.3}      # 기둥 속 구멍: 벽 4겹 둘이 맞닿아 살이 꽉 참
PAD_Z = 9.0                                       # 멈춤 턱의 앞면(폴이 기울어도 안 닿게 레버 판보다 낮음)
HEXZ = HZ0 - 0.1                                  # 레버 통에서 육각이 시작하는 높이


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


@lru_cache(None)
def base_core():
    """받침판(조립 좌표, 누름 판은 뺌)"""
    m = K.prism(big(lid_plan().difference(leaf_cut()).buffer(-1.5).buffer(1.5)), 0.0, Z_BASE)
    m = m + _cyl(HUB_B, Z_BASE - 0.01, COLLAR, *F_) + K.prism(unary_union(stop_pads()), Z_BASE - 0.01, PAD_Z) + K.prism(unary_union([circ(PAD_R, at_hole(h)) for h in H_B]).intersection(lid_plan().buffer(-LID_W - 0.4)).difference(lid_wall().buffer(0.4)), Z_BASE - 0.01, PAD_T)
    for r, top, c, b in ((PW_R, LZ1 - 0.1, (0.0, 0.0), P_BORE["바퀴"]), (PB_R, ZX_B + POST_UP, F_, P_BORE["레버"])):
        m = m + _cyl(r, Z_BASE - 0.01, top, *c) + _cone(r + 0.15, r, Z_BASE - 0.01, Z_BASE + 0.15, *c) - _cyl(b, 1.6, 70.0, *c)
    m = m - cross_hole(ZX_B, XA_B, F_) + K.prism(cup_plan(), Z_BASE - 0.01, SP_Z[1] - 0.3)
    for h in H_L + H_B:
        m = m - _cyl(K.FIT_D / 2, -1.0, PAD_T + 1.0, *at_hole(h), 32)
    return m.translate((*OW, 0.0))


@lru_cache(None)
def base_asm(bent=True):
    return tidy(base_core() + leaf_solid(bent).translate((*OW, 0.0)))


@lru_cache(None)
def wheel_local():
    m = K.prism(made_teeth().difference(circ(RIM_IN)), TZ0, WZ1) + K.prism(circ(RR, n=256).difference(circ(RIM_IN)), WZR, TZ0 + 0.01) + _cyl(RIM_IN + 0.5, WZ1 - WEB_T, WZ1) + _cyl(HUB_W, WZ0, WZ1)
    m = m + K.prism(circ(RIM_IN + 0.5, n=256).difference(notch_void()), NZ0, WZ1 - WEB_T + 0.01)
    return tidy(m - _cyl(PW_R + CLR, 0.0, 40.0) - _cyl(2.6, 0.0, 40.0, *pol(28.6, 90.0), 32))


@lru_cache(None)
def lever_local():
    """레버: 판, 두 폴 핀, 덮개 밖까지 나가는 가운데 통(앞 끝이 육각)"""
    wide = (HEX - 0.05) / math.cos(30 * DEG)
    m = K.prism(lever_plan(), AZ0, AZ1) + _cyl(TOW_R, AZ1 - 0.01, PZ1 + 0.2, n=256) + _cone(TOW_R, wide, PZ1 + 0.19, PZ1 + 0.2 + (wide - TOW_R) * 1.05, n=256) + _cyl(wide, PZ1 + 0.19 + (wide - TOW_R) * 1.05, HEXZ, n=256)
    m = m + K.prism(hexa(), HEXZ - 0.01, HZ1 - 0.2)
    for k in "bc":
        m = m + _cyl(PIN_R, AZ1 - 0.01, PZD - 0.8, *PIN_L[k]) - _cyl(P_BORE["핀"], AZ0 + 1.6, 60.0, *PIN_L[k], 48)
    return tidy(m - _cyl(PB_R + CLR, 0.0, 60.0))


@lru_cache(None)
def hand_local():
    """손잡이 팔(레버 좌표)"""
    c = pol(LH, AH)
    return tidy(K.prism(hand_plan(), HZ0, HZ1) + _cyl(KN, HZ1 - 0.01, HTOP, *c) - _cyl(KN - 2 * WALL, HZ0 + 2.4, 70.0, *c))


@lru_cache(None)
def pawl_local(k):
    return tidy(K.prism(pawl_plan(k), PZ0, PZ1) + _cyl(DRUM, PZ0, PZD, n=256) - _cyl(PIN_R + CLR, 0.0, 40.0))


@lru_cache(None)
def lid_asm():
    """덮개(조립 좌표)"""
    m = K.prism(lid_face(), LZ0, LZ1) + K.prism(lid_wall(), Z_BASE + 0.05, LZ0 + 0.01) + K.prism(circ(RING_R, n=256).difference(circ(PW_R + WHOLE, n=256)), WZ1 + AX, LZ0 + 0.01)
    for h in H_L:
        m = m - _cyl(K.FIT_D / 2, 0.0, 40.0, *at_hole(h), 32)
    return tidy(m.translate((*OW, 0.0)))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_L + H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def pin_xy(k, g):
    q = pin_at(k, g)
    return q[0] + OW[0], q[1] + OW[1]


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T)),
          "덮개": lid_asm(), "레버 기둥 꼬치": cross_sk(ZX_B, XA_B, OB, SK_X)}
    st.update({f"받침판 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    st.update({f"덮개 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_LID) for h in H_L})
    return st


def stop_at(rho):
    """멈춤 폴(조립 좌표): 제 무게로 바퀴 테 안쪽에 얹힌 자세"""
    return stop_local().translate((-SP_O[0], -SP_O[1], 0.0)).rotate((0.0, 0.0, stop_ang(round(rho, 4)))).translate((SP_O[0] + OW[0], SP_O[1] + OW[1], 0.0))


def movers(s):
    out = {"바퀴": _place(wheel_local(), s[1], OW), "멈춤 폴": stop_at(s[1]), "레버": _place(lever_local(), s[0], OB)}
    out.update({KO[k]: _place(pawl_local(k), lam_of(s, k), pin_xy(k, s[0])) for k in "bc"})
    out["손잡이 팔"] = _place(hand_local(), s[0], OB)
    return out


# ═════════════════ 누름 판(휘는 판) ═════════════════
LEAF_R, LEAF_T, LEAF_H, LEAF_F = 30.8, 2.4, 12.6, 7.3      # 자리, 두께, 높이, 머리가 테에 닿는 높이
LEAF_A = (60.0, 185.0)                            # 뿌리, 끝(바퀴 축에서 본 방향)
LEAF_D = 1.55                                     # 끼웠을 때 휘는 양
PAD_W = 5.0
LEAF_TOL = (0.1, 0.35)                            # 두께가 얇거나 두껍게 뽑히는 양, 자리가 어긋나 휨이 달라지는 양
E_LO, E_HI, CREEP = 2000.0, 3500.0, 0.3
RHO, G_ACC = 1.24e-3, 9.81e-3
LIM_R = 10.0 / 1.1


def curved_leaf(pts, t, h, E, f_tip, m_tip=0.0):
    """굽은 얇은 판(뿌리 고정)의 평면 뼈대 풀이: (마디마다 옮긴 양과 돈 각, 조각마다 가장 큰 응력)"""
    pts = np.asarray(pts, dtype=float)
    n, A, I = len(pts), t * h, h * t ** 3 / 12.0
    M, el = np.zeros((3 * n, 3 * n)), []
    for e in range(n - 1):
        dx, dy = pts[e + 1] - pts[e]
        L = math.hypot(dx, dy)
        c, s, ea, ei = dx / L, dy / L, E * A / L, E * I
        a, b = 12 * ei / L ** 3, 6 * ei / L ** 2
        kl = np.array([[ea, 0, 0, -ea, 0, 0], [0, a, b, 0, -a, b], [0, b, 4 * ei / L, 0, -b, 2 * ei / L],
                       [-ea, 0, 0, ea, 0, 0], [0, -a, -b, 0, a, -b], [0, b, 2 * ei / L, 0, -b, 4 * ei / L]])
        T = np.zeros((6, 6))
        T[:2, :2] = T[3:5, 3:5] = [[c, s], [-s, c]]
        T[2, 2] = T[5, 5] = 1.0
        ix = np.arange(3 * e, 3 * e + 6)
        M[np.ix_(ix, ix)] += T.T @ kl @ T
        el.append((kl, T, ix))
    F, u = np.zeros(3 * n), np.zeros(3 * n)
    F[-3:] = f_tip[0], f_tip[1], m_tip
    u[3:] = np.linalg.solve(M[3:, 3:], F[3:])
    sg = []
    for kl, T, ix in el:
        f = kl @ (T @ u[ix])
        sg.append(max(abs(m) * t / 2 / I + abs(q) / A for m, q in ((f[2], f[0]), (f[5], f[3]))))
    return u.reshape(n, 3), np.array(sg)


LEAF_PTS = [pol(LEAF_R, LEAF_A[0] + (LEAF_A[1] - LEAF_A[0]) * i / 60) for i in range(61)]


@lru_cache(None)
def leaf_state(E=E_LO, fr=0.0, t=LEAF_T, d=LEAF_D, h=LEAF_H):
    """누름 판을 d mm 눌러 넣었을 때: (바퀴 테를 미는 힘, 옮긴 모양, 뿌리 쪽 가장 큰 응력). fr: 테와의 마찰(+ 는 바퀴가 시계 방향으로 돌 때)"""
    a = LEAF_A[1] * DEG
    er, et = (math.cos(a), math.sin(a)), (math.sin(a), -math.cos(a))
    f = (-er[0] + fr * et[0], -er[1] + fr * et[1])
    arm = RIM_IN - LEAF_R
    u, sg = curved_leaf(LEAF_PTS, t, h, E, f, arm * _x(er, f))
    q = (u[-1, 0] - u[-1, 2] * arm * er[1], u[-1, 1] + u[-1, 2] * arm * er[0])
    N = d / -(q[0] * er[0] + q[1] * er[1])
    return N, u * N, float(sg.max()) * N


@lru_cache(None)
def _bend():
    """눌린 꼴에서 머리가 바퀴 테에 겹치지 않고 닿을 때까지의 배수"""
    lo, hi = 0.8, 1.3
    for _ in range(20):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if leaf_plan(m).within(circ(RIM_IN - 0.002, n=256)) else (m, hi)
    return hi


def leaf_plan(bent=True, cut=0.0):
    """누름 판 윗모습(바퀴 축이 원점). bent: 바퀴를 끼워 눌린 꼴, cut: 머리를 깎은 양(윗면 비탈)"""
    pts, a = np.array(LEAF_PTS), LEAF_A[1]
    u = leaf_state()[1] * (_bend() if bent is True else float(bent))
    line = LineString(pts + u[:, :2]).buffer(LEAF_T / 2, cap_style=2)
    top = RIM_IN + LEAF_D - cut
    pad = affinity.rotate(box(LEAF_R - LEAF_T / 2, -PAD_W / 2, top, PAD_W / 2).intersection(circ(PAD_W, (top - PAD_W, 0.0)).union(box(0, -9, top - PAD_W + 1.0, 9))), a, origin=(0, 0)) if top > LEAF_R + 1.2 else Point(pol(LEAF_R, a)).buffer(LEAF_T / 2)
    c = pts[-1]
    pad = affinity.translate(affinity.rotate(pad, u[-1, 2], origin=tuple(c), use_radians=True), u[-1, 0], u[-1, 1])
    return unary_union([line, pad])


@lru_cache(None)
def leaf_cut():
    """누름 판 둘레로 받침판을 도려낸 자리(바퀴 축이 원점)"""
    a0, a1 = LEAF_A[0] - 1.0, LEAF_A[1] + 11.0
    a = [a0 + (a1 - a0) * i / 60 for i in range(61)]
    g = Polygon([pol(RIM_IN + LEAF_D + 2.0, q) for q in a] + [pol(LEAF_R - LEAF_T / 2 - 2.4, q) for q in a[::-1]])
    return g


@lru_cache(None)
def leaf_root():
    a0, r0, r1 = LEAF_A[0], LEAF_R - LEAF_T / 2 - 3.0, RIM_IN - 2.0
    g = Polygon([pol(r, a0 + d) for r, d in ((r0, 0.6), (r1, 0.6), (r1 + 0.2, -6.0), (r1, -14.0), (r0, -14.0))])
    return g


@lru_cache(None)
def leaf_solid(bent=True):
    """누름 판과 뿌리 덩이(바퀴 축이 원점). 머리는 작은 톱니 띠보다 아래에서만 테에 닿고, 그 위쪽은 깎아 바퀴가 위에서 밀어 넣어지게"""
    m, n = K.prism(leaf_plan(bent), 0.0, LEAF_F), 10
    h = (LEAF_H - LEAF_F) / n
    for i in range(n):
        m = m + K.prism(leaf_plan(bent, ND + 0.8 + h * i), LEAF_F - 0.01 + h * i, LEAF_F + h * (i + 1))
    return m + K.prism(leaf_root(), 0.0, LEAF_H)


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
R_J, R_B, R_P = PW_R + CLR, PB_R + CLR, PIN_R + CLR   # 바퀴·레버·폴 구멍 반지름


@lru_cache(None)
def masses():
    """속이 꽉 찬 무게(g)와 무게 중심(부품 좌표)"""
    out = {}
    for nm, m in (("바퀴", wheel_local()), ("레버", lever_local()), ("b", pawl_local("b")), ("c", pawl_local("c")), ("손잡이 팔", hand_local())):
        t = K.to_mesh(m)
        out[nm] = (float(t.volume) * RHO, tuple(float(v) for v in t.center_mass))
    return out


def cg_arm(k, lam):
    """폴 무게가 코를 바퀴 쪽으로 누르는 팔(mm)"""
    c = masses()[k][1]
    return -(c[0] * math.cos(lam * DEG) - c[1] * math.sin(lam * DEG))


def contact(k, s, off=(0.0, 0.0), e=0.0):
    """그 자세에서 코가 바퀴에 닿은 점과 폴이 받는 쪽 법선, 폴 핀(바퀴 축이 원점), 남은 틈"""
    q = pin_at(k, s[0], off)
    c = pol(L_NOSE[k], lam_of(s, k), q)
    a = affinity.rotate(Point(c), -s[1], origin=(0, 0))
    b = teeth_outline().exterior
    p = b.interpolate(b.project(a))
    d = math.hypot(a.x - p.x, a.y - p.y)
    n = pol(1.0, math.degrees(math.atan2(a.y - p.y, a.x - p.x)) + s[1])
    return (c[0] - n[0] * d, c[1] - n[1] * d), n, q, d - RN - 2 * e


def slide_rows(k, c=None, off=(0.0, 0.0), e=0.0):
    """폴 k 가 쉬며 이를 타고 넘는 자세마다: (레버 각, 이 힘 1 이 폴을 드는 팔, 마찰 1 이 드는 팔, 이 힘이 바퀴를 거꾸로(시계) 끄는 팔, 마찰의 그 팔, 무게 팔)"""
    c, out = c or cycle(), []
    n_ = len(c) // 2
    half = (c[-1:] + c[:n_]) if k == "c" else c[n_ - 1:]
    for s0, s1 in zip(half, half[1:]):
        p, n, q, gap = contact(k, s1, off, e)
        if gap > 0.03 or lam_of(s0, k) - lam_of(s1, k) < 0.002:               # 들리는 걸음만(내려앉는 걸음은 무게가 함)
            continue
        t = (n[1], -n[0])                                                     # 폴이 받는 마찰: 코가 바퀴에 대해 시계 쪽으로 가므로 반시계 쪽
        if _x(p, t) < 0:
            t = (-t[0], -t[1])
        r = (p[0] - q[0], p[1] - q[1])
        out.append((s1[0], -_x(r, n), -_x(r, t), _x(p, n), _x(p, t), cg_arm(k, lam_of(s1, k))))
    return tuple(out)


ALL_OFF = [NO_OFF] + [(pol(2 * CLR, 45.0 * i), pol(2 * CLR, 45.0 * i + 180.0 * j)) for i in range(8) for j in (0, 1)]


def lock_of(rows):
    return min([99.0] + [b / (R_P - f) if f < R_P and b > 0 else (0.0 if b <= 0 else 99.0) for _, b, f, *_ in rows])


@lru_cache(None)
def slide_lock():
    """쉬는 폴이 이를 타 넘지 못하고 버티기 시작하는 마찰 계수(굴대 틈이 여덟 방향으로 몰렸을 때까지)"""
    return {KO[k]: min(lock_of(slide_rows(k, cycle(0.0, o), o[i])) for o in ALL_OFF) for i, k in enumerate("bc")}


@lru_cache(None)
def drag(mu):
    """이를 타고 넘는 폴이 바퀴를 거꾸로(시계) 끄는 돌림힘의 가장 큰 값과 이를 누르는 힘"""
    best, push = 0.0, 0.0
    for k in "bc":
        for _, b, f, bn, bt, arm in slide_rows(k):
            den = b + mu * f - mu * R_P
            if den <= 0:
                return float("inf"), float("inf")
            N = masses()[k][0] * G_ACC * arm / den
            best, push = max(best, N * abs(bn + mu * bt)), max(push, N * math.hypot(1.0, mu))
    return best, push


@lru_cache(None)
def drop_margin(mu):
    """폴이 제 무게로 내려오는 힘과 핀 마찰의 비(가장 나쁜 자세)"""
    return {KO[k]: min(cg_arm(k, lam_of(s, k)) / (mu * R_P) for s in cycle()) for k in "bc"}


# ── 바퀴 속 멈춤 폴 ──
def stop_roll(e=0.0):
    """되돌아오는 폴에 끌려 바퀴가 뒤로 밀릴 수 있는 가장 큰 각(도): 작은 톱니 한 칸과, 멈춤 폴의 뿌리가 받침 홈에서 노는 양(e: 윤곽이 한쪽으로 통통한 양)"""
    return 360.0 / NN + max(SP_C - 2 * e, 0.0) / (RIM_IN - ND) / DEG


@lru_cache(None)
def stop_mass():
    t = K.to_mesh(stop_local())
    return float(t.volume) * RHO, tuple(float(v) for v in t.center_mass)


def stop_line():
    """코 끝에서 본 뿌리의 방향이 바퀴 둘레 방향(접선)과 이루는 각(도), 코와 뿌리 사이"""
    n = pol(RIM_IN - ND / 2, SP_A[1])
    v, t = (SP_O[0] - n[0], SP_O[1] - n[1]), pol(1.0, SP_A[1] - 90.0)
    L = math.hypot(*v)
    return math.degrees(math.acos((v[0] * t[0] + v[1] * t[1]) / L)), L


def stop_drop(mu):
    """멈춤 폴이 제 무게로 내려앉는 힘과 뿌리 마찰의 비(코가 가장 높이 들렸을 때와 앉았을 때의 작은 값)"""
    c = stop_mass()[1]
    v = [c[0] - SP_O[0], c[1] - SP_O[1]]
    return min((v[0] * math.cos(a * DEG) - v[1] * math.sin(a * DEG)) / (mu * SP_H) for a in (-1.0, 0.0, 2.0))


def stop_drag(mu):
    """바퀴가 제 방향으로 돌 때 멈춤 폴이 붙잡는 돌림힘(가장 가파르게 볼 때)"""
    g, L = stop_line()
    f = math.atan(ND / (2 * math.pi * (RIM_IN - ND) / NN - ND * math.tan(NLEAN * DEG)))
    N = stop_mass()[0] * G_ACC * (stop_mass()[1][0] - SP_O[0] + mu * SP_H) / (L * math.cos(g * DEG - f))
    return N * (math.sin(f) + mu * math.cos(f)) * RIM_IN


# ── 손잡이로 레버를 흔들기 ──
FING_D, SQUEEZE, FING_L, FING_NEED = 16.0, 12.0, 15.0, 13.2      # 손가락 굵기, 눌린 굵기, 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
Z_H = HTOP - FING_L / 2                           # 손가락이 미는 높이
SLANT = {"곧게": (0.0, 0.0), "위로 15도": (15.0, 0.0), "아래로 15도": (-15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}
BORE_Z = (AZ0, HZ1 - 0.2)                         # 레버 구멍이 기둥을 무는 앞뒤


def arm_fric(z, side, fwd, e=0.0):
    """손 힘 1 이 만드는 마찰 팔의 합(마찰 1 에)과 돌리는 팔. 손잡이가 앞으로 나와 있어 레버가 비틀려 기우는 것은 긴 구멍의 두 끝이 기둥 옆면에 짝으로 닿아 버티고, 앞뒤로 미는 힘은 가로 꼬치나 받침판의 턱이 받음"""
    c, s = math.cos(fwd * DEG), abs(math.sin(fwd * DEG))
    L = BORE_Z[1] - BORE_Z[0]
    front, back, tip = c * (z - BORE_Z[0]) / L, c * (z - BORE_Z[1]) / L, s * LH / L
    return (R_B + e) * (math.hypot(front, tip) + math.hypot(back, tip)) + s * max(SK_X / 2, HUB_B), LH * c * math.cos(side * DEG)


@lru_cache(None)
def push_rows(k):
    """폴 k 가 이를 미는 자세마다: (레버 각, 미는 힘 줄에서 레버 받침점까지, 바퀴 축까지, 이의 곧은 면이 코를 이골 안으로 끌어들이는 각)"""
    out, c = [], cycle()
    half = c[:NS] if k == "b" else c[NS:]
    a, b = np.array([RR, 0.0]), np.array(pol(RT, -D_TIP))
    f = (b - a) / np.hypot(*(b - a))
    for s0, s1 in zip(half, half[1:]):
        if s1[1] - s0[1] < 0.01:
            continue
        q = pin_at(k, s1[0])
        n = pol(L_NOSE[k], lam_of(s1, k), q)
        u = ((n[0] - q[0]) / L_NOSE[k], (n[1] - q[1]) / L_NOSE[k])
        j = round((math.degrees(math.atan2(n[1], n[0])) - s1[1]) / PIT)
        g = pol(1.0, math.degrees(math.atan2(f[1], f[0])) + s1[1] + j * PIT)
        t = u[0] * g[0] + u[1] * g[1]
        out.append((s1[0], abs(_x((F_[0] - q[0], F_[1] - q[1]), u)), abs(_x(n, u)), math.degrees(math.asin(-t))))
    return tuple(out)


def pawl_force(mu, hand=HOLD, hold=HOLD, brake_=0.0):
    """폴이 이를 미는 가장 큰 힘: 손잡이를 hand 로 밀고 바퀴 이끝을 hold 까지 붙잡음"""
    best = 0.0
    for _, al, aw, _ in push_rows("b") + push_rows("c"):
        a = min(hand * LH / max(al - mu * (R_P + R_B), 1.0), (hold * (RT + mu * R_J) + brake_) / max(aw - mu * (R_P + R_J), 1.0))
        best = max(best, a)
    return best


def leaf_n(mu, weak, cw):
    """누름 판이 바퀴 테를 미는 힘. weak: 무른 플라스틱, 얇게 뽑힘, 자리가 어긋나 덜 휨, 30퍼센트 늘어짐이 모두 겹친 때. cw: 바퀴가 거꾸로(시계 방향) 돌려 할 때"""
    t, d = LEAF_TOL
    s = mu if cw else -mu
    return float(leaf_state(E_LO, s, LEAF_T - t, LEAF_D * (1 - CREEP) - d)[0] if weak else leaf_state(E_HI, s, LEAF_T + t, LEAF_D + d)[0])


def brake(mu, weak, cw):
    """누름 판이 바퀴를 붙잡는 돌림힘: 테 마찰, 그 힘이 굴대에서 만드는 마찰(n206 과 같음), 바퀴 무게가 누르는 축 마찰(약하게 볼 때는 속을 덜 채우므로 절반만)"""
    return mu * (leaf_n(mu, weak, cw) * (RIM_IN + R_J) + (0.5 if weak else 1.0) * masses()["바퀴"][0] * G_ACC * R_J)


@lru_cache(None)
def weigh(g):
    """레버와 두 폴, 손잡이 팔의 무게가 레버를 반시계로(손잡이가 내려가는 쪽) 돌리는 돌림힘"""
    c, s, t = math.cos(g * DEG), math.sin(g * DEG), 0.0
    for nm, (w, q) in masses().items():
        if nm != "바퀴":
            x, y = PIN_L[nm] if nm in PIN_L else q[:2]
            t -= w * G_ACC * (x * c - y * s)
    return t


@lru_cache(None)
def hand_need(mu, z, side=0.0, fwd=0.0, load=1.0, e=0.0):
    """바퀴 이끝에 load 뉴턴 짐을 단 채 천천히 미는 손 힘의 가장 큰 값(내릴 때와 올릴 때 모두. 누름 판, 쉬는 폴, 핀, 두 굴대 마찰, 무게까지)"""
    f, arm = arm_fric(z, side, fwd, e)
    w = sum(v[0] for nm, v in masses().items() if nm != "바퀴") * G_ACC
    dr, dn = drag(mu)
    tb = brake(mu, False, False) + stop_drag(mu) + load * (RT + mu * R_J) + dr
    best = 0.0
    for k in "bc":
        far = max(math.hypot(*PIN_L[q]) for q in "bc")
        for g, al, aw, _ in push_rows(k):
            p = tb / max(aw - mu * (R_P + R_J + 2 * e), 1e-3)
            best = max(best, p * (al + mu * (R_P + R_B)) + mu * R_B * w + dn * far + max(0.0, weigh(g) * (-1 if k == "b" else 1)))
    return best / (arm - mu * f) if arm > mu * f else float("inf")


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰: 손잡이(쥔 높이와 비스듬한 쪽마다), 폴이 바퀴를 미는 동안"""
    out = {}
    for e in (-0.3, 0.0, 0.3):
        for zn, z in (("손잡이 가운데", Z_H), ("손잡이 끝", HTOP)):
            for sn, (a, b) in SLANT.items():
                f, arm = arm_fric(z, a, b, e)
                out[zn + " " + sn] = min(out.get(zn + " " + sn, 99.0), arm / f)
        for k in "bc":
            nm = KO[k] + "이 바퀴를 밀 때"
            out[nm] = min(out.get(nm, 99.0), min(r[2] for r in push_rows(k)) / (R_P + R_J + 2 * e))
    return out


# ═════════════════ 뽑기 오차 ═════════════════
def roll_back(s, a, h=0.1):
    """바퀴를 a 도까지 뒤로 끎. 어느 폴이든 이의 곧은 면에 걸리면 거기서 멈춤"""
    for _ in range(int(round(a / h))):
        s.rho -= h
        if any(s.hit(k) and s.hit(k, s.lam[k] - 0.5) for k in "bc"):
            s.rho += h
            break
        for k in "bc":
            s.settle(k)


def _rob(part, of=2):
    """모든 윤곽이 한쪽으로 e 통통하고 축 사이가 d 어긋난 채(굴대 틈까지 여덟 쪽, 두 폴이 같은 쪽·반대쪽으로) 왕복: [(e, 축이 밀린 양, 한 왕복에 돈 각의 최소, 최대, 타 넘을 때 버티기 시작하는 마찰의 최소)]. 레버가 턱에 먼저 닿는 만큼 흔들림도 줄임"""
    out = []
    for e, d in ((0.3, 0.3), (-0.3, 0.3), (0.2, 0.3), (-0.2, 0.3), (0.0, 0.3), (0.3, 0.0), (-0.3, 0.0))[part::of]:
        cut = 2 * e / math.hypot(*PIN_L["b"]) / DEG
        over, sw, got, lk, n = 0.0, (SWING[0] + cut, SWING[1] - cut), [], 99.0, NS // 2
        r = d + 2 * CLR - 2 * min(e, 0.0)
        for i in range(16):
            o = (pol(r, 45.0 * i), pol(r, 45.0 * i + 180.0 * (i // 8)))
            s = Sim(e, sw[0], o)
            s.stroke(*sw, n)
            top = s.rho
            for j in range(5):                                                # 방향을 바꿀 때 바퀴가 가만히 있거나, 멈춤 폴에 걸릴 때까지 뒤로 밀리거나(내린 뒤·올린 뒤를 섞음)
                roll_back(s, stop_roll(e) if j in (1, 3) else 0.0)
                c = s.stroke(*sw[::-1], n)
                roll_back(s, stop_roll(e) if j in (2, 3) else 0.0)
                c = s.stroke(*sw, n) + c
                got.append(s.rho - top)
                top = s.rho
            fat = teeth_outline().buffer(e)
            for s_ in c[::16]:                                                # 코 말고 몸통이 먼저 톱니에 닿지 않는지
                for q, k in enumerate("bc"):
                    g = in_pawl(affinity.rotate(fat, s_[1], origin=(0, 0)), k, s_, o[q])
                    over = max(over, g.intersection(pawl_plan(k).buffer(e - 0.02)).area)
            for q, k in enumerate("bc"):
                lk = min(lk, lock_of(slide_rows(k, tuple(c), o[q], e)))
        out.append((e, d, min(got), max(got), lk, over))
    return out


def rob_0():
    return _rob(0)


def rob_1():
    return _rob(1)


# ═════════════════ 빠르게 흔들 때(시간 흉내) ═════════════════
def fast_sim(rps, mu, slam, n=4, dt=5e-4, e=0.0, off=NO_OFF, roll=0.0):
    """레버를 1초에 rps 번 왕복(slam: 고른 빠르기로 가다 끝에서 갑자기 되돌아옴): 두 폴은 무게로 떨어지고(핀 마찰과 폴 핀이 휘두르는 관성을 뺌), 바퀴는 제 힘으로 더 돌다 누름 판에 멈춤(n225 의 셈). roll: 방향을 바꿀 때 바퀴를 멈춤 폴에 걸리는 데까지 그만큼 뒤로 끎. 돌려줌: 왕복마다 돈 각"""
    def about(m):
        t = K.to_mesh(m)
        t.density = RHO
        return float(t.moment_inertia[2, 2] + t.mass * (t.center_mass[0] ** 2 + t.center_mass[1] ** 2))
    Iw, Ip = about(wheel_local()), {k: about(pawl_local(k)) for k in "bc"}
    s = Sim(e, SWING[0], off)
    s.stroke(*SWING, NS)
    s.stroke(*SWING[::-1], NS)
    top = s.rho
    A, N = (SWING[1] - SWING[0]) / 2, int(round(1.0 / rps / dt))
    gg = lambda t: MID + A * (1 - 2 * abs(1 - 2 * (t % 1.0))) if slam else MID - A * math.cos(2 * math.pi * t)      # noqa: E731
    tb, v, vw, marks, w0, past = brake(mu, True, False), {"b": 0.0, "c": 0.0}, 0.0, [s.rho], 2 * math.pi * rps, [s.rho] * 10      # tb: 누름 판이 가장 약할 때
    for i in range(1, n * N + 1):
        lam, g = dict(s.lam), gg(i / N)
        if vw > 0:
            vw = max(0.0, vw - tb * 1e6 / Iw * dt)
            s.rho += vw * dt / DEG
        top = max(top, s.rho)
        want = {}
        for k in "bc":
            acc = (0.0, 0.0)
            if not slam:
                ph = 2 * math.pi * i / N
                al, om = A * DEG * w0 * w0 * math.cos(ph), A * DEG * w0 * math.sin(ph)
                x, y = PIN_L[k]
                q = (x * math.cos(g * DEG) - y * math.sin(g * DEG), x * math.sin(g * DEG) + y * math.cos(g * DEG))
                acc = (-al * q[1] - om * om * q[0], al * q[0] - om * om * q[1])
            f, (mp, cp) = (-acc[0], -9810.0 - acc[1]), masses()[k]
            r = pol(math.hypot(cp[0], cp[1]), math.degrees(math.atan2(cp[1], cp[0])) + lam[k])
            tq, fr = mp * _x(r, f), mu * R_P * mp * math.hypot(*f)            # + 면 반시계(내려앉는 쪽)
            v[k] += (tq - (fr if v[k] >= 0 else -fr)) / Ip[k] * dt
            want[k] = lam[k] + v[k] * dt / DEG
        if roll and vw <= 0 and s.rho > top - roll:                           # 폴에 끌려 바퀴가 뒤로(멈춤 폴에 걸리는 데까지)
            roll_back(s, 0.1)
        r1 = s.rho
        s.lam = {k: min(s.lam[k], lam[k]) for k in "bc"}
        s.step(g)                                                             # step 은 닿는 데까지 내려앉힘
        for k in "bc":
            if s.lam[k] > want[k]:                                            # 아직 떨어지는 중
                a = max(want[k], lam[k])
                s.lam[k] = a if not s.hit(k, a) else s.lam[k]
            else:
                v[k] = 0.0
        if s.rho > r1 + 1e-9:
            vw = max(vw, (s.rho - past[-10]) * DEG / (10 * dt))              # 0.005초 동안의 고른 빠르기
        past.append(s.rho)
        if i % N == 0:
            marks.append(top)
        top = max(top, s.rho)
    return [b - a for a, b in zip(marks, marks[1:])]


def _fast(part, of=2):
    q = [(mu, sl, roll) for mu in (0.2, 0.5, 0.77) for sl in (False, True) for roll in (0.0, stop_roll())]
    return {(mu, sl, roll): fast_sim(2.0, mu, sl, roll=roll) for mu, sl, roll in q[part::of]}


def fast_0():
    return _fast(0)


def fast_1():
    return _fast(1)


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


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return _w(2 * r, 2 * b)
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


@lru_cache(None)
def pawl_rows(k, fp):
    """폴의 실제 입체를 1 mm 마다 잘라(겉만 세고 속은 빈 것으로) 이를 fp 로 밀 때의 가장 큰 응력과 자리"""
    m, b = pawl_local(k).rotate((0.0, -90.0, 0.0)), (0.0, 0.0)
    for x in np.arange(PIN_R + CLR + 1.0, L_NOSE[k] - 4.0, 1.0):
        q = K.D.man_slice(m, float(x)).buffer(0)
        n = q.buffer(-SKIN)
        sh = q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))      # 앞뒤 1.2, 옆 1.6 만 셈
        ps = [p for p in getattr(q, "geoms", [q])]
        y = sum(p.centroid.y * p.area for p in ps) / q.area
        b = max(b, (fp * (abs(y) + 0.5 * R_P) / min(zmod_axis(sh, 0.0), zmod_axis(sh, 90.0)) + fp / sh.area, float(x)))
    return b


def web_plate(F, t):
    """바퀴 앞판: 안쪽은 통에, 바깥쪽은 두꺼운 테에 붙은 고리판. 테의 한 곳을 앞으로 F 로 당길 때 안쪽 가장자리의 응력(n225 의 셈)"""
    a, b = RIM_IN, HUB_W
    L = a - b
    m, v = 6 * a / L ** 2 - 2 / L, 12 * a / L ** 3 - 6 / L ** 2
    top = F * RT / (math.pi * b * (v * b + m)) * m + F / (2 * math.pi * b) * L / 2
    return 6 * top / t ** 2


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    fp = max(pawl_force(m, brake_=brake(m, False, False)) for m in (0.0, 0.2, 0.3, 0.5))
    zb, nz = (PZ0 + PZ1) / 2, PZ1 - PZ0
    a, b = np.array([RR, 0.0]), np.array(pol(RT, -D_TIP))
    d = (b - a) / np.hypot(*(b - a))
    n = np.array([-d[1], d[0]])
    n = n if n[1] > 0 else -n                                                 # 이의 곧은 면을 미는 쪽(반시계)
    pt = a + d * nose_seat()
    tooth = _fem(made_teeth().intersection(box(RR - 3.0, -8.0, 60.0, 12.0)), lambda x, y: x < RR - 2.2, tuple(pt + n * 0.2), tuple(n * fp), nz)
    nose = {k: _fem(big(pawl_plan(k).intersection(box(L_NOSE[k] - 13.0, -30.0, L_NOSE[k] + 9.0, 6.0))), lambda x, y, k=k: x < L_NOSE[k] - 12.0, (L_NOSE[k] + RN * 0.7, 0.0), (-fp, 0.0), nz) for k in "bc"}
    rb = math.hypot(*PIN_L["b"])                                              # 레버가 턱에 닿는 곳
    fs = HOLD * LH / rb                                                       # 멈춤에 닿은 채 손잡이를 50 으로 밀 때 턱이 받는 힘
    L = BORE_Z[1] - BORE_Z[0]
    q = hexa()
    hexw = min(zmod_axis(q.difference(circ(PB_R + CLR)), t) for t in (0.0, 30.0))
    tq = HOLD * LH
    wall_ = HEX - PB_R - CLR
    area = math.pi * (PB_R + CLR + wall_ / 2) ** 2
    # 바퀴를 거꾸로 50 뉴턴으로 비틀 때: 작은 톱니가 멈춤 폴의 코를 미는 힘
    fb, sb = HOLD * RT / (RIM_IN - ND), SP_Z[1] - SP_CH[1] - max(NZ0, SP_Z[0])
    rim_ = circ(RR, n=256).difference(notch_void()).intersection(box(28, -7, 40, 7))
    fd = (math.sin(NLEAN * DEG) * fb, math.cos(NLEAN * DEG) * fb)
    notch = _fem(rim_, lambda x, y: x > RR - 0.3, (RIM_IN - ND * 0.5, ND * 0.5 * math.tan(NLEAN * DEG) + 0.1), fd, sb, 0.05)
    sp = affinity.rotate(stop_plan(), -SP_A[1], origin=(0, 0))
    tip = _fem(sp.intersection(box(20, -9.0, 40, 9)), lambda x, y: y < -8.6, (RIM_IN - ND * 0.6, ND * 0.6 * math.tan(NLEAN * DEG) - 0.1), (-fd[0], -fd[1]), sb)
    ga, Ls = stop_line()
    cw = zmod_axis(cup_plan(), 90.0)
    up = min(zmod_axis(p, t) for p in stop_pads() for t in range(0, 180, 15))
    t8 = LZ1 - LZ0
    return [
        ("손잡이 뿌리(옆으로)", kt * HOLD * (Z_H - HZ1) / tube(KN, KN - 2 * WALL), LIM_X),
        ("손잡이 팔을 앞이나 뒤로", HOLD * (LH - HEX - 5.0) / slab(2 * ARM_W, HZ1 - HZ0), LIM_P),
        ("손잡이 팔의 비틀림(전단을 당김으로 고침)", math.sqrt(3) * HOLD * (Z_H - (HZ0 + HZ1) / 2) / (2 * (2 * ARM_W - WALL) * (HZ1 - HZ0 - SKIN) * SKIN), LIM_P),
        ("손잡이 팔의 육각 구멍 둘레", tq / (6 * 0.6 * HEX / math.sqrt(3)) * (HEX / math.sqrt(3)) / 4 / slab(HZ1 - HZ0, 5.0, SKIN, WALL), LIM_P),
        ("레버의 육각 뿌리(손잡이를 앞으로)", kt * HOLD * LH / hexw, LIM_X),
        ("레버의 육각 뿌리(비틀림, 전단을 당김으로 고침)", math.sqrt(3) * tq / (2 * area * wall_), LIM_X),
        ("레버 통 뿌리(손잡이를 앞으로)", kt * HOLD * LH / tube(TOW_R, PB_R + CLR), LIM_X),
        ("레버 판(턱에 닿은 채 손잡이를 옆으로)", kt * fs * (rb - TOW_R) / slab(AZ1 - AZ0, 2 * BOSS_R, SKIN, WALL), LIM_P),
        ("레버 판(폴이 미는 힘에 비틀림)", fp * (zb - (AZ0 + AZ1) / 2) / slab(2 * BOSS_R, AZ1 - AZ0), LIM_P),
        ("폴 핀 뿌리", kt * fp * (zb - AZ1) / tube(PIN_R, P_BORE["핀"]), LIM_X),
        ("멈춤 턱의 뿌리", kt * fs * (PAD_Z - Z_BASE) / up, LIM_X),
        ("레버 기둥 뿌리(손잡이를 옆으로, 폴이 미는 힘까지)", kt * (HOLD * (Z_H - Z_BASE) + fp * (zb - Z_BASE)) / tube(PB_R, P_BORE["레버"]), LIM_X),
        ("레버 기둥 뿌리(턱에 닿은 채)", kt * (HOLD * (Z_H - Z_BASE) + fs * ((AZ0 + PAD_Z) / 2 - Z_BASE)) / tube(PB_R, P_BORE["레버"]), LIM_X),
        ("레버 기둥 뿌리(손잡이를 앞으로)", kt * HOLD * LH / tube(PB_R, P_BORE["레버"]) + HOLD / (math.pi * (PB_R ** 2 - P_BORE["레버"] ** 2)), LIM_X),
        ("레버 기둥 밑 받침판(손잡이를 앞으로)", HOLD * LH / (math.pi * HUB_B) / slab(1.0, Z_BASE, 0.0), LIM_P),
        ("레버 기둥 꼬치(손잡이를 앞으로, 한쪽 끝이 혼자 받음)", HOLD * (((HEX + CLR / 2) / math.cos(30 * DEG) + SK_X / 2) / 2 - PB_R) / skw, LIM_SK),      # 팔이 닿는 띠(육각 구멍의 모서리부터 꼬치 끝까지)의 가운데에서 기둥 겉까지
        ("바퀴 기둥 뿌리(폴이 미는 힘과 바퀴를 옆으로 미는 손)", kt * ((fp + HOLD) * (zb - Z_BASE) + HOLD * 5.0) / tube(PW_R, P_BORE["바퀴"]), LIM_X),
        ("왼쪽 폴 몸통", pawl_rows("b", fp)[0], LIM_P),
        ("오른쪽 폴 몸통", pawl_rows("c", fp)[0], LIM_P),
        ("왼쪽 폴 코(유한 요소)", nose["b"], LIM_P),
        ("오른쪽 폴 코(유한 요소)", nose["c"], LIM_P),
        ("바퀴 이(유한 요소)", tooth, LIM_P),
        ("바퀴 앞판(테를 앞이나 뒤로)", web_plate(HOLD, WEB_T), LIM_P),
        ("덮개 창 사이의 살(살 하나를 50 뉴턴으로 누름)", HOLD * (SLOT_L + 2.0) / 8 / slab(RIB, t8), LIM_P),
        ("덮개 앞판(가운데를 누르거나 옆벽을 당김)", lid_plate(HOLD), LIM_P),
        ("바퀴 속 작은 톱니(바퀴를 거꾸로, 유한 요소)", notch, LIM_P),
        ("멈춤 폴의 코(바퀴를 거꾸로, 유한 요소)", tip, LIM_P),
        ("멈춤 폴 몸통(바퀴를 거꾸로)", fb * math.sin(max(ga - NLEAN, 0.0) * DEG) * Ls / slab(SP_Z[1] - SP_Z[0], 2 * SP_H - 1.6, SKIN, WALL) + fb / (2 * WALL * (SP_Z[1] - SP_Z[0])), LIM_P),
        ("멈춤 폴 받침 홈의 뿌리(바퀴를 거꾸로)", kt * fb * (sum(SP_Z) / 2 - Z_BASE + 1.5) / cw, LIM_X),
        ("바퀴 기둥 뿌리(바퀴를 거꾸로)", kt * (HOLD + fb) * (WZ1 - Z_BASE) / tube(PW_R, P_BORE["바퀴"]), LIM_X),
        ("누름 판이 늘 휘어 있을 때", max(float(leaf_state(E_HI, s * m, LEAF_T + LEAF_TOL[0], LEAF_D + LEAF_TOL[1])[2]) for s in (1, -1) for m in (0.0, 0.2, 0.3, 0.5)), LIM_R),
    ]


@lru_cache(None)
def lid_plate(F):
    """창이 뚫린 앞판을 가장자리가 옆벽에 얹힌 판으로 봄(손가락이 닿는 지름 16 원에 F): 뚫리고 남은 몫(가장 나쁜 가로줄·세로줄)만큼 살이 더 받음"""
    g, (x0, y0, x1, y1) = lid_face(), lid_plan().bounds
    left = min([shapely.intersection(g, box(x0, y, x1, y + 0.2)).area / shapely.intersection(lid_plan(), box(x0, y, x1, y + 0.2)).area for y in np.arange(y0 + 8, y1 - 8, 1.0)]
               + [shapely.intersection(g, box(x, y0, x + 0.2, y1)).area / shapely.intersection(lid_plan(), box(x, y0, x + 0.2, y1)).area for x in np.arange(x0 + 8, x1 - 8, 1.0)])
    m = F / (4 * math.pi) * (1.35 * math.log(min(x1 - x0, y1 - y0) / (2 * FING_D / 2)) + 1.0)      # 너비 1 mm 가 받는 굽힘(둘레가 얹힌 판, 가운데 작은 원에 누르는 힘)
    return m / left / slab(1.0, LZ1 - LZ0, 0.0)


# ═════════════════ 입체로 확인 ═════════════════
ASM = NS + 90                                     # 조립할 때의 자세(손잡이가 올라가는 길)
DRAW = NS + 60


def all_solids(s):
    return {**statics(), **movers(s)}


def _over(part, of=2):
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수, 미는 폴마다 바퀴를 1.5도 되돌렸을 때 폴이 파고드는 부피의 최솟값)"""
    c, st = cycle(), statics()
    idx = sorted({*range(0, 2 * NS, 16), 0, NS - 1, NS, 2 * NS - 1})[part::of]
    worst, who, bite = 0.0, "", 1e9
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b]) if {a, b} != {"뒤판", "바닥판"} else 0.0
            if v > worst:
                worst, who = v, f"{a}~{b}"
    for i in idx:
        m = movers(c[i])
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(레버 {c[i][0]:.1f}도)"
        if 0 < i and c[i][1] > c[i - 1][1] + 0.01:                            # 폴이 바퀴를 밀고 있는 자세
            bite = min(bite, hit(m[KO["b" if i < NS else "c"]], _place(wheel_local(), c[i][1] - 1.5, OW)))
    return worst, who, len(idx), bite


def over_0():
    return _over(0)


def over_1():
    return _over(1)


@lru_cache(None)
def stop_fall():
    """바퀴가 없을 때 멈춤 폴의 코가 받침 입술에 얹힐 때까지 처지는 각(도)"""
    return next(q * 0.1 for q in range(150) if affinity.rotate(stop_plan(), -q * 0.1, origin=SP_O).intersection(cup_plan()).area > 0.02)


@lru_cache(None)
def stop_solid():
    """멈춤 폴을 입체로: (바퀴가 도는 여러 자세에서 바퀴·받침판과 겹친 부피의 최대, 골에 앉은 채 바퀴만 뒤로 0.6도 돌렸을 때 겹치는 부피의 최소, 바퀴를 씌울 때 코 앞쪽 비탈의 맨 앞이 톱니 이마보다 안쪽에 있는 양)"""
    a, b = 0.0, 1e9
    w, base = wheel_local(), base_asm()
    for k in range(0, 17):
        rho = 0.25 * k
        p, wh = stop_at(rho), _place(w, rho, OW)
        a = max(a, hit(p, wh), hit(p, base))
    for rho in (0.0, 360.0 / NN, 180.0):
        b = min(b, hit(stop_at(rho), _place(w, rho - 0.6, OW)))
    c = np.array(K.to_mesh(stop_local().trim_by_plane((0.0, 0.0, 1.0), SP_Z[1] - 0.05)).vertices)
    lim = affinity.rotate(big(stop_plan(SP_CH[0])), -stop_fall(), origin=SP_O)
    return a, b, RIM_IN - ND - max(math.hypot(*q) for q in shapely.get_coordinates(lim)), len(c)


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


@lru_cache(None)
def keep_report():
    """앞으로 당길 때 부품마다 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, out = statics(), {}
    for i in (0, NS // 2, NS - 1, NS + 90):
        d = movers(cycle()[i])
        for nm, oth in (("바퀴", [st["덮개"]]), ("레버", [d["손잡이 팔"], st["덮개"]]), ("손잡이 팔", [st["레버 기둥 꼬치"]]), (KO["b"], [st["덮개"]]), (KO["c"], [st["덮개"]]), ("멈춤 폴", [d["바퀴"]])):
            z, v = _first(d[nm], oth)
            a, b = out.get(nm, (0.0, 1e9))
            out[nm] = (max(a, z), min(b, v))
    out["레버 기둥 꼬치를 앞으로"] = _first(st["레버 기둥 꼬치"], [st["받침판"]])
    return out


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


TILT = {"바퀴": min(2 * CLR / (WZ1 - WZ0), 2 * AX / (HUB_W + RING_R)) / DEG, "레버": 2 * CLR / (BORE_Z[1] - BORE_Z[0]) / DEG, "폴": min(2 * CLR / (PZD - PZ0), 2 * AXP / (2 * DRUM)) / DEG}


@lru_cache(None)
def tilt_gaps():
    """바퀴·레버·두 폴을 틈만큼 여덟 방향으로 기울였을 때: (이웃과의 가장 가까운 거리와 짝, 이와 폴이 겹쳐 무는 두께의 최소)"""
    st, best = statics(), (9e9, "")
    for i in (0, NS // 2, NS - 1, NS + 150):
        s = cycle()[i]
        d = movers(s)
        jobs = [("바퀴", (*OW, (WZ0 + WZ1) / 2), TILT["바퀴"], ("레버", "뒤판", "바닥판", "덮개 앞판", "받침판 밑")), ("레버", (*OB, sum(BORE_Z) / 2), TILT["레버"], ("바퀴", "뒤판", "바닥판", "덮개", "받침판 밑"))]
        jobs += [(KO[k], (*pin_xy(k, s[0]), (PZ0 + PZD) / 2), TILT["폴"], ("뒤판", "바닥판", "멈춤 턱", KO["c" if k == "b" else "b"])) for k in "bc"]
        extra = {"덮개 앞판": st["덮개"].trim_by_plane((0.0, 0.0, 1.0), LZ0 - 0.3), "받침판 밑": st["받침판"].trim_by_plane((0.0, 0.0, -1.0), -Z_BASE - 0.01) - _cyl(HUB_W + 2.0, 0.0, 9.0, *OW) - _cyl(HUB_B + 0.5, 0.0, 9.0, *OB), "멈춤 턱": K.prism(unary_union(stop_pads()), 0.0, PAD_Z).translate((*OW, 0.0))}
        for nm, c, th, oth in jobs:
            for az in range(0, 360, 45):
                t = tilt_solid(d[nm], th, az, c)
                for o in oth:
                    v = float(t.min_gap(d.get(o) or st.get(o) or extra[o], 6.0))
                    if v < best[0]:
                        best = (v, f"{nm}~{o}")
    move = max(L_NOSE.values()) * math.sin(TILT["폴"] * DEG) + RT * math.sin(TILT["바퀴"] * DEG) + AXP + AX      # 코 자리에서 폴과 바퀴가 서로 반대로 가는 양
    return best, (PZ1 - PZ0) - move


@lru_cache(None)
def room():
    """같은 높이에서 서로 스치는 짝의 옆 틈(한 왕복의 최소): 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함. 폴에서는 이에 닿는 코와 그 둘레 0.8 mm 만 뺌(n225 처럼)"""
    out, c = {}, cycle()
    put_ = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), float(v)))   # noqa: E731
    wall, tube_, pads = lid_wall(), circ(TOW_R, F_, 256), unary_union(stop_pads())
    roof = {k: pawl_plan(k).difference(nose_plan(k).buffer(0.8)) for k in "bc"}
    for s in c[::4]:
        w = affinity.rotate(made_teeth(), s[1], origin=(0, 0))
        p = {k: put(pawl_plan(k), lam_of(s, k), pin_at(k, s[0])) for k in "bc"}
        v = put(lever_plan(), s[0], F_)
        put_("바퀴와 덮개 옆벽", w.distance(wall))
        put_("바퀴와 레버", w.distance(v))
        put_("레버와 덮개 옆벽", v.distance(wall))
        put_("두 폴 사이", p["b"].distance(p["c"]))
        for k in "bc":
            put_(f"{KO[k]}과 덮개 옆벽", p[k].distance(wall))
            put_(f"{KO[k]}과 레버 통", p[k].distance(tube_))
            put_(f"{KO[k]}의 코 말고 몸통과 톱니", put(roof[k], lam_of(s, k), pin_at(k, s[0])).distance(w))
    put_("바퀴와 멈춤 턱", circ(RT).distance(pads))
    put_("레버 통과 덮개 구멍", LHOLE - (HEX - 0.05) / math.cos(30 * DEG))
    return out


@lru_cache(None)
def closed_box():
    """손가락이 덮개 속에 못 들어감을 실제 입체로 확인. 받침판과 덮개를 0.5 mm 높이마다 잘라: (옆벽이 끊기지 않은 고리일 때 그 바깥 윤곽이 덮개 윤곽에서 벗어난 양, 받침판과 덮개 사이의 앞뒤 틈, 앞판에서 보이는 창과 레버 통 둘레 틈에 앞에서 들어가는 가장 굵은 지름)"""
    a, b = lid_asm(), base_asm()
    side = 0.0
    for z in np.arange(Z_BASE + 0.1, LZ0, 0.5):
        g = K.D.man_slice(a, float(z)).buffer(0)
        hull = Polygon(big(g).exterior)
        side = max(side, hull.exterior.hausdorff_distance(affinity.translate(lid_plan(), *OW).exterior) if len(big(g).interiors) else 999.0)      # 옆벽이 끊기지 않은 닫힌 고리이고 바깥 윤곽이 덮개 윤곽과 같음
    gap = a.bounding_box()[2] - Z_BASE
    wide = 0.0
    for z in (LZ0 + 0.3, (LZ0 + LZ1) / 2, LZ1 - 0.3):
        g = K.D.man_slice(a, float(z)).buffer(0)
        hole = affinity.translate(lid_plan(), *OW).difference(unary_union([g, *[Polygon(q.exterior) for g_ in [K.D.man_slice(b, float(z)).buffer(0)] for q in getattr(g_, "geoms", [g_])], circ((HEX - 0.05) / math.cos(30 * DEG) - 0.4, OB)]))
        lo, hi = 0.0, 20.0
        for _ in range(20):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if hole.buffer(-m / 2).is_empty else (m, hi)
        wide = max(wide, hi)
    return side, gap, wide


def ball_deep(e=0.0):
    """(지름 12 공, 지름 7.5 공): 바깥에서 굴린 공의 가장 깊은 끝이 덮개 앞면에서 들어간 깊이. e: 윤곽이 통통한 양. 바퀴 기둥 속의 빈 구멍(움직이는 것이 없음)은 뺌"""
    ins = affinity.translate(lid_plan(), *OW).buffer(-LID_W - 1.0).difference(circ(P_BORE["바퀴"] + 1.0, OW))
    return tuple(LZ1 - min(z for z, g in ball_way(r, e) if g.intersects(ins)) + r for r in (SQUEEZE / 2, 3.75))


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 두 폴이 이를 무는 자리(코 끝 둘레 6 mm 원)가 덮개 살과 손잡이 팔, 레버 기둥 꼬치에 안 가린 몫: 폴마다 한 왕복의 (평균, 최소)"""
    lid = K.D.man_slice(lid_asm(), (LZ0 + LZ1) / 2).buffer(0)
    out = {}
    for k in "bc":
        v = []
        for s in cycle()[::16]:
            p = circ(6.0, pol(L_NOSE[k] - 1.0, lam_of(s, k), pin_xy(k, s[0])))
            v.append(1 - unary_union([lid.intersection(p), put(hand_plan().convex_hull, s[0], OB).intersection(p)]).area / p.area)
        out[KO[k]] = (sum(v) / len(v), min(v))
    return out


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리, 그리고 손잡이와 한 몸으로 도는 팔의 판까지의 거리(따로, n227·n232 처럼)"""
    best, who, own = 99.0, "", 99.0
    for i in range(0, 2 * NS, 50):
        s = cycle()[i]
        q = tuple(np.array(OB) + np.array(pol(LH, AH + s[0])))
        for a in range(0, 360, 45):
            fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN + FING_D / 2, a, q), 32)
            for k, m in all_solids(s).items():
                if k == "손잡이 팔":                                          # 손잡이가 선 팔의 판만 따로 잼. 레버의 통, 덮개와 꼬치, 레버 기둥은 모두 넣음
                    own = min(own, float(fz.min_gap(m.trim_by_plane((0.0, 0.0, -1.0), -HZ1 - 0.01), 40.0)))
                    continue
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who, own


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(cycle()[ASM]), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    fw, dn = (0.0, 0.0, 1.0), (0.0, 1.0, 0.0)
    todo = [("받침판", st["받침판"], fw, 30.0)] + [(f"받침판 꼬치 {h}", st[f"받침판 꼬치 {h}"], fw, 20.0) for h in H_B]
    todo += [(k, mv[k], fw, L_) for k, L_ in (("멈춤 폴", 30.0), ("바퀴", 30.0), ("레버", 60.0), (KO["b"], 40.0), (KO["c"], 40.0))]
    todo += [("덮개", st["덮개"], fw, 60.0)] + [(f"덮개 꼬치 {h}", st[f"덮개 꼬치 {h}"], fw, 45.0) for h in H_L] + [("손잡이 팔", mv["손잡이 팔"], fw, 40.0), ("레버 기둥 꼬치", st["레버 기둥 꼬치"], dn, 60.0)]
    for nm, m, d, L_ in todo:
        out.append((nm, slide(m, cur, d, L_, 1.0)))
        cur.append(m)
    return out


def lead_in():
    """바퀴를 누름 판 위로 내릴 때 판 머리 맨 위가 바퀴 테 안쪽보다 안에 있는 양(비탈이 받아 안으로 밀림)"""
    return RIM_IN - ND - max(math.hypot(x, y) for x, y in leaf_plan(False, ND + 0.8 + (LEAF_H - LEAF_F) * 0.9).exterior.coords)


@lru_cache(None)
def lost_motion():
    """방향을 바꾼 뒤 바퀴가 다시 돌기 시작할 때까지 레버가 헛가는 각: (내리기 시작할 때, 올리기 시작할 때), 거기서 입체 확인(그 자리의 겹침, 바퀴를 붙잡고 1도 더 갔을 때의 최소), 손잡이 팔의 육각 구멍이 노는 각"""
    c, n_, lost, a, b = cycle(), NS, [], 0.0, 1e9
    for k, half, sg in (("b", c[:n_], 1.0), ("c", c[n_ - 1:], -1.0)):
        i = next(i for i in range(1, len(half)) if half[i][1] - half[0][1] > 0.03)
        s = half[i - 1]
        lost.append(abs(s[0] - SWING[0 if k == "b" else 1]))
        w = _place(wheel_local(), s[1], OW)
        a = max(a, hit(_place(pawl_local(k), lam_of(s, k), pin_xy(k, s[0])), w))
        b = min(b, hit(_place(pawl_local(k), lam_of(s, k), pin_xy(k, s[0] + sg)), w))
    play = next(0.05 * i for i in range(200) if not affinity.rotate(hexa(-0.05), 0.05 * i, origin=(0, 0)).within(hexa(CLR / 2 + 1e-4)))
    return (*lost, a, b, 2 * play)


# ═════════════════ 꼬치 뽑힘 ═════════════════
def _pull(hull, pegs, pts):
    """n134 의 셈: 한 손 50 뉴턴을 26 방향으로. 바깥 윤곽 hull 의 변마다 넘어질 때 꼬치 하나가 받는 가장 큰 힘"""
    hull = np.array(list(orient(hull.convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([at_hole(h) for h in pegs])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    best = 0.0
    for p, d in itertools.product(pts, dirs):
        r = np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
        M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
        best = max(best, float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(pegs))
    return best


@lru_cache(None)
def anchor_pull():
    """손잡이 끝(받침판이 받음: 짧은 꼬치와 덮개 꼬치 모두), 덮개 앞면 가장자리 둘레와 가운데(덮개 꼬치만)"""
    edge = [(*p, LZ1) for p in np.array(lid_plan().simplify(0.5).exterior.coords)[:-1]]
    hand = [tuple(np.array(F_) + np.array(pol(LH, AH + g))) + (HTOP,) for g in (SWING[0], 0.0, SWING[1])]
    return {"손잡이 끝": _pull(lid_plan(), H_L + H_B, hand), "덮개 가장자리": _pull(lid_plan(), H_L, edge), "바퀴 테": _pull(lid_plan(), H_L + H_B, [(*pol(RT, 30.0 * k), WZ1) for k in range(12)])}


# ═════════════════ 손가락 끼임 ═════════════════
# 공통 셈(scratch/pinch/pinch_ref.py 를 그대로 옮김): 손 10 뉴턴이 천천히 손가락(지름 16)을 12 까지 누르는 힘
PINCH_LIM = 140.0 / 4 / 1.1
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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D, memo=None, room=None, ask=PINCH_LIM, pick=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  fing: 들어가는 손가락 지름
    ask: room 을 부르기 시작하는 힘.  pick: 둘레 점 가운데 볼 것을 미리 고르는 함수(짝, 자세마다 점마다 눌린 손가락 가운데) → 참거짓. room 이 언제나 뺄 점을 안 재려는 것(시간만 줄임)
    room: 그 힘을 넘는 자리마다 부르는 함수(짝, 힘, 자세들, 손가락 가운데들) → 실제 입체에서 눌린 손가락이 거기 들어앉을 수 있는가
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
            if F > rec["F"] and room is not None and F > ask and not room(frozenset((a, b)), F, back, at(a, back, jj, lo / 2)):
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
        sift = lambda J: J if pick is None else J[pick(frozenset((a, b)), at(a, np.repeat(np.arange(n), len(J)), np.tile(J, n), np.full(n * len(J), half)).reshape(n, len(J), 2))]      # noqa: E731,B023
        J = sift(np.arange(0, m, stride))
        if not len(J):
            continue
        f = slack(a, b, J, near, cum)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = sift(np.array(sorted(J2)))
            if len(J2):
                look(a, b, J2, slack(a, b, J2, near, cum), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


@lru_cache(None)
def nip_bodies(e=0.0):
    """손가락이 만날 수 있는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽, 앞면 높이, 뒷면 높이). 덮개 앞판의 창도 실제대로 뚫어 둠. e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    w = lambda g: affinity.translate(g, *OW)                                  # noqa: E731
    wide = (HEX - 0.05) / math.cos(30 * DEG)
    out = {"바퀴": ("W", fat(made_teeth()), WZ1, WZR), "레버": ("A", fat(lever_plan()), AZ1, AZ0), "레버 통": ("A", fat(circ(TOW_R)), PZ1 + 0.2, AZ1), "레버 통의 앞쪽": ("A", fat(circ(wide)), HZ1 - 0.2, PZ1), "손잡이 팔": ("A", fat(hand_plan().convex_hull), HZ1, HZ0), "손잡이": ("A", fat(circ(KN, pol(LH, AH))), HTOP, HZ1)}
    out.update({KO[k]: (k, fat(pawl_plan(k)), PZD, PZ0) for k in "bc"})
    return {**out, "레버 기둥": ("fix", fat(circ(PB_R, OB)).union(put(box(-SK_X / 2, -SKR, SK_X / 2, SKR), XA_B, OB)), ZX_B + POST_UP, Z_BASE), "바퀴 기둥": ("fix", fat(circ(PW_R, OW)), LZ1 - 0.1, Z_BASE), "멈춤 턱": ("fix", fat(w(unary_union(stop_pads()))), PAD_Z, Z_BASE),
            "덮개 앞판": ("fix", fat(w(lid_face())), LZ1, LZ0), "덮개 옆벽": ("fix", fat(w(lid_wall())), LZ0, Z_BASE), "받침판": ("fix", fat(w(lid_plan())), Z_BASE, 0.0), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0, 0.0)}


@lru_cache(None)
def ball_way(r, e=0.0):
    """지름 2r 공(눌린 손가락)을 바깥에서 굴려 실제 입체(받침판과 덮개, 레버 통)에 넣어 봄(n220·n227 의 셈). 돌려줌 [(공 가운데의 높이, 공 가운데가 갈 수 있는 자리)].
    어느 자세에서나 맞도록 움직이는 것은 레버 통에 늘 들어 있는 원기둥만 넣음(통이 축에서 0.3 어긋나고 틈만큼 더 밀린 것까지. 바퀴·폴·레버 판·손잡이 팔을 뺐으니 더 엄함). e: 모든 입체가 둘레로 통통한 양"""
    a, b, dz = lid_asm(), base_asm(), 0.75
    win = affinity.translate(lid_plan(), *OW).buffer(3 * r)
    hub = circ(HEX - 0.05 + min(e, 0.0) - 0.3 - 2 * CLR, OB)
    zc = sorted({*np.arange(0.01, LZ1 + 2 * r + dz, dz).tolist()} | {round(z + d, 3) for z in (Z_BASE, LZ0, LZ1, WZ1 + AX, AZ0) for d in (-0.02, 0.02)})
    lay = []
    for z in zc:
        g = [K.D.man_slice(m, float(z)).buffer(e) for m in (a, b) if m.bounding_box()[2] <= z <= m.bounding_box()[5]] + ([hub] if AZ0 <= z <= HZ1 - 0.2 else [])
        lay.append(unary_union(g).buffer(0).simplify(0.02))
    key = [() if g.is_empty else tuple(np.round([g.area, g.length, *g.bounds, *g.centroid.coords[0]], 2).tolist()) for g in lay]
    zs, free = np.arange(r, LZ1 + r + dz, dz / 2), []                         # 공은 뒤판 앞에
    for z in zs:
        big_ = {}                                                             # 같은 단면이 이어진 높이에서는 가장 가까운(가장 크게 부푸는) 것 하나면 됨
        for q, g, w in zip(zc, lay, key):
            if abs(q - z) < r - 0.03 and not g.is_empty and abs(q - z) < big_.get(w, (99.0,))[0]:
                big_[w] = (abs(q - z), g)
        g = win.difference(unary_union([g.buffer(math.sqrt((r - 0.03) ** 2 - d * d), 8) for d, g in big_.values()]))
        free.append([q for q in getattr(g, "geoms", [g]) if not q.is_empty and q.area > 1e-4])
    go = [(i, j) for i, x in enumerate(free) for j, g in enumerate(x) if i == len(zs) - 1 or g.intersects(win.boundary)]
    got = set(go)
    while go:
        i, j = go.pop()
        for i2 in (i - 1, i + 1):
            for j2, g in enumerate(free[i2]) if 0 <= i2 < len(zs) else ():
                if (i2, j2) not in got and g.intersects(free[i][j]):
                    got.add((i2, j2))
                    go.append((i2, j2))
    return tuple((float(z), unary_union([free[i][j] for j in range(len(free[i])) if (i, j) in got])) for i, z in enumerate(zs))


@lru_cache(None)
def ball_spots(r, e, z0, z1, more=0.0):
    """공이 앞뒤 z0~z1 사이의 살에 닿으면서 갈 수 있는 자리를 앞에서 본 모양. 그 둘레 1.5 mm 까지 갈 수 있는 것으로 봄(n232 와 같음). 앞쪽 끝보다 앞은 막는 것이 없어 어디든 감"""
    top = LZ1 + r
    if z1 + r > top:
        return None
    g = unary_union([q for z, q in ball_way(r, e) if z0 - r - 0.4 <= z <= z1 + r + 0.4]).buffer(1.5 + more)
    shapely.prepare(g)
    return g


@lru_cache(None)
def pinch_paths():
    """손으로 움직일 수 있는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 볼 방향)]. 바퀴와 폴은 덮개 속이라 손이 닿는 곳이 손잡이뿐이지만, 덮개를 믿지 않고 바퀴를 손으로 돌리는 길과 폴을 드는 길도 봄"""
    c, out = cycle(), []
    tr = lambda p: [max(LH * abs(b[0] - a[0]), RT * abs(b[1] - a[1])) * DEG for a, b in zip(p, p[1:])] + [0.0]      # noqa: E731
    p = c[::2] + c[:40:2]
    out.append(("손잡이로 한 왕복", p, tr(p), (1,)))
    for nm, i in (("내리다", 0), ("올리다", NS)):                              # 가다 말고 되돌림
        s = Sim(0.0, SWING[0])
        s.g, s.rho, s.lam = c[i + NS // 2][0], c[i + NS // 2][1], dict(b=c[i + NS // 2][2], c=c[i + NS // 2][3])
        p = [s.state()] + s.stroke(s.g, SWING[0] if i == 0 else SWING[1], NS // 2)
        out.append((nm + " 말고 가운데에서 되돌림", p, tr(p), (1,)))
    for g in SWING:
        s = Sim(0.0, g)
        p = [s.state()]
        for _ in range(230):
            s.rho += 0.1
            s.settle("b")
            s.settle("c")
            p.append(s.state())
        out.append((f"레버가 {g:g}도일 때 바퀴를 손으로 돌림", p, [RT * 0.1 * DEG] * len(p), (1,)))
        for q, k in ((2, "b"), (3, "c")):
            st = list(p[0])
            r = [tuple(st[:q] + [st[q] - 0.5 * i] + st[q + 1:]) for i in range(121)]
            out.append((f"레버가 {g:g}도일 때 {KO[k]}을 손으로 들었다 내림", r, [(L_NOSE[k] + 2.0) * 0.5 * DEG] * len(r), (1, -1)))
    return out


def pinch(e=0.0, step=1.0):
    """공통 셈을 덮개가 앞을 막아 준다고 봐주지 않고(cover=False) 봄. 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌. 눌린 손가락 굵기의 공(지름 12, 가는 손가락 7.5)이 실제 입체에서 그 길 어디에도 들어앉지 못하는 자리만 뺌(ball_spots). 한도를 넘는데 그렇게 뺀 자리는 따로 셈.
    지름 16(12 까지)과 가는 손가락 지름 10(7.5 까지)을 함께. 돌려줌 둘씩 {길: {짝: (힘, 벌어진 각, 점, 레버 각)}}, 그렇게 뺀 자리의 (수, 가장 센 힘) 둘, 공이 덮개 속으로 들어간 깊이 둘"""
    out, gone, Z = ({}, {}), [[0, 0.0], [0, 0.0]], nip_bodies(e)
    B = {k: v[:3] for k, v in Z.items()}
    for nm, ps, tr, dirs in pinch_paths():
        P_ = [dict(W=(s[1] * DEG, OW), A=(s[0] * DEG, OB), b=(s[2] * DEG, pin_xy("b", s[0])), c=(s[3] * DEG, pin_xy("c", s[0])), fix=(0.0, (0.0, 0.0))) for s in ps]
        t, memo = np.array(tr), {}
        for w, kw in enumerate(({}, dict(fing=10.0, squeeze=7.5))):
            def room(pair, F, back, cen, w=w, r=kw.get("squeeze", SQUEEZE) / 2):
                q = [Z[k] for k in pair]
                g = ball_spots(r, e, max(v[3] for v in q), min(v[2] for v in q))
                if g is None or shapely.contains_xy(g, cen[:, 0], cen[:, 1]).any():
                    return True
                if F >= PINCH_LIM:
                    gone[w] = [gone[w][0] + 1, max(gone[w][1], F)]
                return False
            def pick(pair, cen, r=kw.get("squeeze", SQUEEZE) / 2, far=(kw.get("fing", FING_D) - kw.get("squeeze", SQUEEZE)) / 2):
                q = [Z[k] for k in pair]
                g = ball_spots(r, e, max(v[3] for v in q), min(v[2] for v in q), far + 1.05)      # 점 사이 1 mm 까지 넉넉히
                return np.ones(cen.shape[1], bool) if g is None else shapely.contains_xy(g, cen[..., 0], cen[..., 1]).any(axis=0)
            q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=step, cyclic=False, dirs=dirs, first=False, open_max=180.0, cover=False, memo=memo, room=room, ask=3.0, pick=pick if e else None, **kw)      # noqa: B023
            out[w][nm] = {k: (v["F"], v["ang"], v["pt"], ps[v["at"][0]][0]) for k, v in q.items()}
    return (*out, gone, ball_deep(e))


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm(False)))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local().rotate((180.0, 0.0, 0.0))))
stop_make = lru_cache(None)(lambda: _flat(stop_local()))
lever_make = lru_cache(None)(lambda: _flat(lever_local()))
left_make = lru_cache(None)(lambda: _flat(pawl_local("b")))
right_make = lru_cache(None)(lambda: _flat(pawl_local("c")))
lid_make = lru_cache(None)(lambda: _flat(lid_asm().rotate((180.0, 0.0, 0.0))))
hand_make = lru_cache(None)(lambda: _flat(hand_local()))

PARTS = [
    dict(file="236-base.stl", label="받침판(두 기둥과 멈춤 턱, 누름 판, 멈춤 폴 홈이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="236-wheel.stl", label="래칫 바퀴(톱니 16개)", count=1, make=wheel_make, pose="막힌 앞면을 바닥에 놓고 움푹한 뒤쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="236-stop.stl", label="멈춤 폴(바퀴 속에 들어가요)", count=1, make=stop_make, pose="코 끝이 비스듬히 깎인 쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="236-lever.stl", label="레버(폴을 거는 핀 두 개와 가운데 통이 한 몸)", count=1, make=lever_make, pose="평평한 뒷면을 바닥에 놓고 핀과 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="236-left.stl", label="왼쪽 폴(긴 것)", count=1, make=left_make, pose="평평한 뒷면을 바닥에 놓고 둥근 통이 조금 솟은 쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="236-right.stl", label="오른쪽 폴(짧은 것)", count=1, make=right_make, pose="평평한 뒷면을 바닥에 놓고 둥근 통이 조금 솟은 쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="236-lid.stl", label="덮개(보는 창이 많이 뚫린 앞판)", count=1, make=lid_make, pose="매끈한 앞면을 바닥에 놓고 옆벽이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="236-hand.stl", label="손잡이 팔", count=1, make=hand_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_LID, count=len(H_L), use="덮개 꼬치(덮개와 받침판을 함께 꿰어 뒤판에 붙들어요)", at=list(H_L)),
    dict(len=SK_X, count=1, use="가로 꼬치(레버 기둥 끝을 가로질러 손잡이 팔이 못 빠지게 막아요)", at=["레버 기둥"]),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
LOST_MM = (11, 15)                                # 손잡이를 내리기 시작할 때, 올리기 시작할 때 바퀴가 돌기까지 손잡이가 헛가는 거리(검사에서 입체로 잼)

GUIDE = dict(
    principle="레버(가운데를 받쳐 흔드는 막대)에 폴이 두 개 달려 있어요. 폴은 톱니를 한쪽으로만 미는 갈고리예요. 폴과 톱니바퀴로 한쪽으로만 돌게 한 장치를 래칫이라고 해요. "
              "두 폴은 레버를 받치는 기둥의 양쪽에 하나씩 달려 있어요. 그래서 왼쪽 폴이 내려가면 오른쪽 폴은 올라가요. "
              "손잡이를 내리면 왼쪽 폴이 바퀴의 왼쪽 톱니를 아래로 밀어요. 손잡이를 올리면 오른쪽 폴이 바퀴의 위쪽 톱니를 왼쪽으로 밀어요. 두 번 다 바퀴는 시계 반대 방향으로 돌아요. "
              "한 폴이 미는 동안 다른 폴은 톱니의 비스듬한 면을 타고 넘어가 다음 톱니 사이에 제 무게로 떨어져요. "
              "그래서 바퀴는 손잡이를 내릴 때도 올릴 때도 돌아요. 한 번 왕복하면 톱니 두 개만큼 돌고, 여덟 번 왕복하면 한 바퀴예요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 두 기둥이 앞을 보고, 긴 기둥이 위에 와야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        "뒤판을 책상에 눕혀요. 아래쪽 짧은 기둥 밑에 옆으로 트인 둥근 홈이 있어요. 멈춤 폴의 둥근 머리를 이 홈에 앞에서 넣어요. 코 끝은 오른쪽에 오고, 비스듬히 깎인 쪽이 앞을 봐야 해요.",
        "톱니바퀴를 막힌 면이 앞으로 오게 들고 짧은 기둥에 끼워요. 멈춤 폴과 누름 판(얇고 휘어지는 판)이 바퀴 속으로 들어가요. 바퀴를 시계 반대 방향으로 살살 돌리며 끝까지 눌러요.",
        "레버의 가운데 구멍을 위쪽 긴 기둥에 끼워요. 핀 두 개가 앞을 봐야 해요. 긴 팔이 왼쪽으로 가고, 그 끝이 받침판의 두 멈춤 턱 사이에 놓이게 해요. 레버가 턱에서 턱까지 잘 도는지 살펴봐요.",
        "폴 두 개를 레버의 핀에 끼워요. 긴 폴은 왼쪽 핀에, 짧은 폴은 오른쪽 핀에 끼워요. 둥근 통이 조금 솟은 쪽이 앞을 봐야 해요. 두 폴의 뾰족한 코를 톱니 사이에 내려놓아요.",
        f"덮개를 씌워요. 큰 구멍으로 레버의 통이 나오고, 작은 구멍에 바퀴 기둥 끝이 들어가요. {SK_LID} mm 꼬치 {len(H_L)}개를 {', '.join(H_L)} 자리의 덮개 구멍에 앞에서 하나씩 꽂아요. 남은 꼬치 토막으로 책상에 닿을 때까지 밀어 넣으면 뒤판 뒤로 2 mm 나와요. 다 꽂았으면 뒤판을 다시 세워요.",
        f"손잡이 팔의 육각 구멍을 레버 통 끝에 끼워요. 손잡이가 앞을 보고, 팔이 레버의 긴 팔과 나란히 왼쪽으로 뻗어야 해요. {SK_X} mm 꼬치를 긴 기둥 끝의 구멍에 위에서 밀어 넣어요. 위아래로 똑같이 나오게 해요. 이제 레버와 팔이 앞으로 못 빠져요.",
        "손잡이를 두 손가락으로 쥐고 멈출 때까지 천천히 내려요. 왼쪽 폴이 바퀴를 밀어요. 이제 멈출 때까지 천천히 올려요. 오른쪽 폴이 바퀴를 같은 쪽으로 또 밀어요. "
        f"내리기 시작하면 처음 {LOST_MM[0]} mm쯤, 올리기 시작하면 처음 {LOST_MM[1]} mm쯤은 손잡이가 헛가요. 폴의 코가 톱니에 닿으러 가는 거리예요. 끝까지 흔들어야 폴이 다음 톱니를 넘어요. 1초에 두 번보다 빠르게 흔들지 않아요.",
    ],
    ask=["덮개의 창으로 두 폴의 코를 보며 천천히 흔들어 보세요. 한 폴이 미는 동안 다른 폴은 무엇을 하나요?",
         "내릴 때와 올릴 때 가운데 어느 쪽에서 바퀴가 더 많이 도나요? 두 폴이 받침 기둥에서 떨어진 거리를 견주어 보세요."],
    simplify=[
        "톱니 16개, 왼쪽 폴의 길이, 레버의 두 팔 길이, 두 축의 자리는 모델(책의 기계를 본뜬 3D 설계)과 같은 비율이에요. 레버가 40도 흔들리는 것과, 한 번 왕복에 톱니 두 개, 곧 45도만큼 도는 것도 같아요.",
        f"톱니 끝을 {RT0 - RT:g} mm 낮추고, 오른쪽 폴을 {L_NOSE['c'] - L0_NOSE['c']:g} mm 길게 했어요. 부품이 조금 크거나 작게 뽑히거나 바퀴가 조금 되돌아가도 폴이 다음 톱니를 꼭 넘게 하려는 것이에요. 그래서 내릴 때 도는 각이 모델은 약 30도, 여기서는 약 28도예요. 올릴 때는 모델이 약 15도, 여기서는 약 17도예요.",
        "3D 설계에는 레버를 흔들어 주는 크랭크(돌리는 원판)와 연결봉이 있어요. 책의 그림에는 없는 부품이라 뺐어요. 여기서는 손으로 레버를 바로 흔들어요.",
        f"레버의 손잡이 쪽을 딴 부품으로 나누어 덮개 바깥에 두었어요. 레버와 육각으로 물려 함께 움직여요. 받침 기둥에서 손잡이까지는 {LH:.0f} mm예요. 모델과 같은 비율이면 {LH0:.0f} mm인데, 뒤판 밖으로 나가서 줄였어요.",
        f"앞을 덮개로 덮었어요. 폴과 톱니가 무는 자리가 여러 곳이라 손가락이 끼지 않게 하려는 것이에요. 폭 {SLOT_W:g} mm의 창을 많이 뚫어 속이 보이게 했어요.",
        f"책에 없는 멈춤 폴을 바퀴 속에 숨겨 두었어요. 플라스틱 바퀴는 가벼워서 되돌아가는 폴에 끌려 거꾸로 돌 수 있어요. 멈춤 폴은 제 무게로 바퀴 안쪽의 작은 톱니 {NN}개에 걸려 이것을 막아요.",
        "바퀴 속에는 누름 판도 있어요. 바퀴 안쪽을 가볍게 눌러서, 빠르게 흔들 때 바퀴가 제 힘으로 더 도는 것을 막아요. 책에는 없는 부품이에요.",
        "레버와 폴을 굵게 했어요. 플라스틱이라 모델 굵기로는 부러질 수 있어요. 폴의 코도 굵게 하고 끝을 더 둥글게 했어요.",
        "받침판에 턱 두 개를 세웠어요. 레버가 턱에 닿으면 멈춰요. 바퀴 앞면은 막고 뒤쪽을 비웠어요. 모델의 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요.",
    ],
    note="여덟 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "톱니와 폴에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in cycle()[::16] + (cycle()[NS - 1], cycle()[-1]) for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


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


def solid_teeth():
    """만든 바퀴 입체를 잘라 이를 세고, 이끝과 이뿌리 반지름, 이 높이 가운데의 두께를 잼"""
    g = big(K.D.man_slice(wheel_local(), (TZ0 + WZ1) / 2))
    r = np.hypot(*np.array(g.exterior.coords).T)
    seg = [s.length for s in getattr(circ((RT + RR) / 2, n=256).exterior.intersection(Polygon(g.exterior)), "geoms", [])]
    mid = [v for v in seg if v > 0.2]
    return len(mid) - (len(mid) > NT), float(r.max()), float(r.min()), float(np.median(mid))


JOBS = ("pinch()", "pinch(0.3)", "pinch(-0.3)", "rob_0()", "rob_1()", "fast_0()", "fast_1()", "slide_lock()", "tilt_gaps()", "room()", "finger_gap()", "over_0()", "over_1()", "assembly_path()", "closed_box()", "keep_report()")


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n206 처럼). 한 번에 둘씩(컴퓨터를 비워 둔 때는 환경 변수 MM507_JOBS 로 늘림)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS") or 2)) as ex:
        procs = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env), JOBS))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: pickle.loads(q.stdout) for j, q in zip(JOBS, procs)}


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, ok, t.replace("-", "빼기 ")))      # noqa: E731
    x0, x1, y0, y1 = extent()
    nt, rt, rr, tw = solid_teeth()
    c = cycle()
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판, 덮개가 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_L + H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        f"덮개 꼬치 {'·'.join(H_L)}, 받침 꼬치 {'·'.join(H_B)}. 바퀴 축은 가로 {OW[0]:g}, 세로 {OW[1]:g}, 레버 받침점은 가로 {OB[0]:.2f}, 세로 {OB[1]:.2f} mm(둘 다 받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨). 한 왕복 동안 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    go = lambda q: (q[NS - 1][1] - q[0][1], q[-1][1] - q[NS - 1][1])          # noqa: E731
    g1, g0, bk = go(c), go(cycle(book=True)), min(b[1] - a[1] for a, b in zip(c, c[1:]))
    add("원본과 같은 모양과 움직임: 이 16개, 내릴 때도 올릴 때도 반시계로, 한 왕복에 45도", nt == NT and abs(rt - RT) < 0.5 and abs(rr - RR) < 0.1 and abs(sum(g1) - 2 * PIT) < 0.05 and min(g1) > 10.0 and bk > -1e-9 and all(abs(a - b) < 0.06 for a, b in zip(g0, GO)),
        f"만든 바퀴를 잘라 센 이 {nt}개, 이끝 반지름 {rt:.2f}(만들 값 {RT:.2f}, 원본 비율 {RT0:.2f}, 끝을 0.25 둥글림), 이뿌리 {rr:.2f}(원본 비율 {RR:.2f}). 윤곽끼리 닿음을 0.1도마다 풀어 내릴 때 {g1[0]:.2f}도, 올릴 때 {g1[1]:.2f}도, 합 {sum(g1):.2f}도, 거꾸로 가는 걸음 없음. 원본의 치수(이끝 45, 코 0.84, 폴 길이)로 풀면 {g0[0]:.2f}도와 {g0[1]:.2f}도(원본 {GO[0]:.2f}도와 {GO[1]:.2f}도)")
    rb = sorted(J["rob_0()"] + J["rob_1()"])
    pm = lambda e: "그대로" if e == 0 else f"{abs(e):.1f} {'클' if e > 0 else '작을'} 때"      # noqa: E731
    add("뽑기 오차: 모든 윤곽이 한쪽으로 0.3 크거나 작고 축 사이가 0.3 어긋나도(0.2 와 겹친 것도) 한 왕복에 이 둘, 안 버팀, 폴 몸통이 톱니에 먼저 안 닿음", all(abs(a - 2 * PIT) < 0.05 and abs(b - 2 * PIT) < 0.05 and k >= LOCK_NEED and v < 0.03 for _, _, a, b, k, v in rb),
        "; ".join(f"윤곽 {pm(e)}·축 {d:.1f}: 왕복마다 {a:.2f}~{b:.2f}도, 타 넘을 때 버티기 시작하는 마찰 {k:.2f}, 몸통과 톱니의 겹침 {v:.3f} 제곱 mm" for e, d, a, b, k, v in rb)
        + f". 방향을 바꿀 때마다 바퀴가 가만히 있거나 멈춤 폴에 걸리는 데까지 {stop_roll():.1f}도(0.3 크면 {stop_roll(0.3):.1f}, 작으면 {stop_roll(-0.3):.1f}도) 뒤로 끌려가는 왕복을 네 가지로 섞음. 굴대 틈까지 여덟 방향, 두 폴이 같은 쪽·반대쪽으로 몰고, 턱에 먼저 닿아 줄어드는 흔들림까지 셈")
    rm = J["room()"]
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, "한 왕복에서 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    a, b = J["over_0()"], J["over_1()"]
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(한 왕복), 흉내 계산과 입체가 맞음", vo <= TOL_V and min(a[3], b[3]) > 0.3, f"{a[2] + b[2]}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 미는 동안 바퀴만 1.5도 되돌려 보면 미는 폴과 바퀴 입체가 {min(a[3], b[3]):.1f} 세제곱 mm 넘게 겹침(코가 이에 닿아 있다는 뜻)")
    (tg, who), grip = J["tilt_gaps()"]
    add("부품이 틈만큼 기울어도 이웃에 안 닿고 폴이 이에서 앞뒤로 안 벗어남", tg > 0.2 and grip > 2.0, f"바퀴·레버·두 폴을 여덟 방향으로 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm. 바퀴와 폴이 서로 나쁜 쪽으로 함께 기울고 앞뒤로 끝까지 밀려도 겹쳐 무는 두께 {grip:.1f} mm")
    kp = J["keep_report()"]
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {a:.2f} mm·{b:.1f} 세제곱 mm" for k, (a, b) in kp.items()))
    lk = locks()
    add(f"레버가 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 크거나 작을 때까지의 최솟값")
    sl = J["slide_lock()"]
    add(f"쉬는 폴이 이를 타 넘음: 버티기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(sl.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in sl.items()) + "(0.1도마다, 굴대 틈이 여덟 방향으로 몰렸을 때까지)")
    st = {KO[k]: min(r[3] for r in push_rows(k)) for k in "bc"}
    add("힘을 받는 폴이 이에서 안 미끄러짐", min(st.values()) > 0.0, "이의 곧은 면이 코를 이골 안으로 끌어들이는 각 " + ", ".join(f"{k} {v:.1f}도" for k, v in st.items()) + " 이상(0 보다 크면 마찰이 없어도 안 빠짐). 폴 무게도 이골 쪽으로 누름")
    dm = {m: drop_margin(m) for m in (0.5, 0.77)}
    fl = (SWING[1] - SWING[0]) / 2 * DEG * max(math.hypot(*PIN_L[k]) for k in "bc") * (4 * math.pi) ** 2 / 9810.0
    add("두 폴이 제 무게로 내려앉음(원본도 무게로만 내려앉음): 마찰 0.5에서 5배, 0.77에서 1.1배 이상, 1초에 두 왕복에도 안 뜸", min(dm[0.5].values()) >= 5.0 and min(dm[0.77].values()) >= 1.1 and fl < 1.0,
        "무게가 내리는 힘과 핀 마찰의 비(가장 나쁜 자세): " + "; ".join(f"마찰 {m} 에서 " + ", ".join(f"{k} {v:.1f}배" for k, v in q.items()) for m, q in dm.items()) + f". 폴 핀이 휘두르는 빨라짐은 떨어지는 빨라짐의 {fl:.2f}배. 이것과 핀 마찰을 넣은 시간 흉내는 아래에")
    sr = stress_rows()
    br = {m: (brake(m, True, True), drag(m)[0]) for m in (0.2, 0.3, 0.5, 0.77)}
    cap = HOLD * RT * min([1.0] + [l_ / s_ for n_, s_, l_ in sr if "바퀴를 거꾸로" in n_])      # 부품이 안 부러지는 데까지 거꾸로 버티는 돌림힘(한 손 50 뉴턴까지만 셈)
    so, sg, sd = stop_solid(), stop_line()[0] - NLEAN, {m: stop_drop(m) for m in (0.5, 0.77)}
    add("바퀴가 거꾸로 안 돎: 바퀴 속 멈춤 폴이 작은 톱니에 걸림(마찰이 아니라 모양으로 막음). 버티는 힘이 폴이 거꾸로 끄는 힘보다 마찰 0.2·0.3·0.5에서 5배, 0.77에서 1.1배 이상",
        all(cap >= b * {0.77: 1.1}.get(m, 5.0) for m, (a, b) in br.items()) and sd[0.5] >= 5.0 and sd[0.77] >= 1.1 and sg >= 5.0 and so[0] <= TOL_V and so[1] > 0.3 and so[2] > 0.3,
        f"거꾸로 {cap:.0f} 뉴턴밀리미터까지 버팀(이끝에서 한 손 50 뉴턴), 폴이 끄는 힘은 " + ", ".join(f"마찰 {m} 에서 {b:.1f}({cap / b:.0f}배)" for m, (a, b) in br.items())
        + f". 되돌이는 많아야 {stop_roll():.1f}도. 멈춤 폴이 제 무게로 내려앉는 힘과 뿌리 마찰의 비는 0.5 에서 {sd[0.5]:.1f}배, 0.77 에서 {sd[0.77]:.1f}배. 바퀴가 거꾸로 밀면 코가 골 안으로 끌려드는 각 {sg:.1f}도(마찰이 없어도 안 튕겨 나옴). 한 칸을 0.25도마다 돌려 본 겹침 {so[0]:.4f}, 0.6도 되돌리면 {so[1]:.2f} 세제곱 mm. 바퀴를 씌울 때 코의 비탈이 {so[2]:.1f} mm 안쪽에서 받아 줌(처지는 각 {stop_fall():.1f}도)")
    add("누름 판은 바퀴가 제 힘으로 더 도는 것만 막음: 늘 가볍게 닿아 있음(무르고 얇게 뽑히고 어긋나고 30퍼센트 늘어져도)", all(brake(m, True, False) > 0 for m in br) and leaf_state(E_LO, -0.2, LEAF_T - 0.1, LEAF_D * (1 - CREEP) - 0.35)[0] > 0 and lead_in() > 1.0,
        "가장 약할 때 붙잡는 힘 " + ", ".join(f"마찰 {m} 에서 앞으로 돌 때 {brake(m, True, False):.1f}, 거꾸로 돌 때 {a:.1f}" for m, (a, b) in br.items()) + f" 뉴턴밀리미터(되돌이는 멈춤 폴이 막으므로 거꾸로 쪽은 참고). 바퀴를 씌울 때 머리 비탈이 {lead_in():.1f} mm 안쪽에서 받아 줌")
    hn = {m: (hand_need(m, Z_H), max(hand_need(m, z, *v) for z in (Z_H, HTOP) for v in SLANT.values())) for m in (0.0, 0.2, 0.3, 0.5)}
    add("손 힘: 바퀴 이끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(v) for v in hn.values()) <= 6.67,
        "내릴 때와 올릴 때 가운데 큰 값. 손잡이 가운데를 곧게, 가장 나쁘게 밀 때: " + ", ".join(f"마찰 {m:g} 에서 {a:.1f}·{b:.1f} 뉴턴" for m, (a, b) in hn.items()) + ". 단단하고 두껍게 뽑힌 누름 판, 쉬는 폴, 핀, 두 굴대 마찰과 부품 무게까지")
    ft = {**J["fast_0()"], **J["fast_1()"]}
    add("1초에 두 왕복해도 이를 건너뛰거나 더 돌지 않음(시간 흉내 0.0005초마다)", all(abs(x - 2 * PIT) < 1.0 for v in ft.values() for x in v), "; ".join(f"마찰 {m}{' 끝에서 갑자기 되돌림' if sl_ else ''}{' 바퀴가 멈춤 폴까지 뒤로 끌림' if rl_ else ''} 왕복마다 {'·'.join(f'{x:.1f}' for x in v)}도" for (m, sl_, rl_), v in sorted(ft.items())) + ". 누름 판은 가장 약할 때로 봄")
    lm = lost_motion()
    mm = [(q + lm[4]) * DEG * LH for q in lm[:2]]
    add("헛가는 양을 입체로 재서 학생 글에 적음", all(abs(p - q) < 1.0 for p, q in zip(mm, LOST_MM)) and lm[2] <= TOL_V and lm[3] > 0.3 and f"처음 {LOST_MM[0]} mm쯤" in GUIDE["steps"][8] and f"처음 {LOST_MM[1]} mm쯤" in GUIDE["steps"][8],
        f"내리기 시작해 {lm[0]:.1f}도, 올리기 시작해 {lm[1]:.1f}도 뒤에 바퀴가 돎. 손잡이 팔의 육각 구멍이 노는 {lm[4]:.1f}도까지 더해 손잡이로 {mm[0]:.1f} mm와 {mm[1]:.1f} mm. 그 자리에서 폴과 바퀴 입체 겹침 {lm[2]:.4f}, 바퀴를 붙잡고 1도 더 밀면 {lm[3]:.1f} 세제곱 mm")
    fp = max(pawl_force(m, brake_=brake(m, False, False)) for m in (0.0, 0.2, 0.3, 0.5))
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        f"손잡이를 50 뉴턴으로 옆으로·앞으로·뒤로, 멈춤에 닿은 채, 바퀴를 50 뉴턴까지 붙잡고 손잡이를 50 뉴턴으로(폴이 이를 {fp:.0f} 뉴턴으로 밂), 덮개를 50 뉴턴으로 누를 때, 바퀴를 거꾸로 50 뉴턴으로 비틀 때(작은 톱니가 멈춤 폴을 {HOLD * RT / (RIM_IN - ND):.0f} 뉴턴으로 밂). 바퀴는 덮개 속이라 손이 안 닿지만 그래도 셈. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침 꼬치와 덮개 꼬치가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fd, fw, own = J["finger_gap()"]
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", LH >= 18 and HTOP <= 60.0 and fd >= FING_NEED and HZ0 - LZ1 < 3.0 and HZ1 - LZ1 > FING_D / 2, f"축에서 {LH:.1f}, 앞 끝 {HTOP:g}, 굵기 {2 * KN:.1f}(팔과 한 몸). 한 왕복에서 가장 가까운 것 {fw} {fd:.1f} mm. 레버 통과 덮개, 꼬치, 기둥을 모두 넣고 잼. 손잡이가 선 팔의 판만 따로(함께 돌아 사이가 안 닫힘): 손가락 끝에서 {own:.1f} mm. 덮개 앞에 누운 손가락은 팔 옆면(덮개 앞 {HZ0 - LZ1:.1f}~{HZ1 - LZ1:.1f} mm)이 옆으로 밀 뿐 위에서 안 누름")
    pj = [J[k][w] for w in (0, 1) for k in JOBS[:3]]
    gn = J[JOBS[0]][2]
    top = lambda q: max(((v, k, p) for p, d in q.items() for k, v in d.items()), key=lambda t: t[0][0], default=None)      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})" if t else "끼는 자리 없음"      # noqa: E731
    hand = lambda q: {p: d for p, d in q.items() if "들었다" not in p and "바퀴를 손" not in p}      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 덮개가 막아 준다고 안 봄): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for q in pj for d in q.values() for v in d.values()) and all(len(q) == 9 for q in pj),
        "손잡이로 흔들 때(가다 말고 되돌릴 때도) 가장 센 것, 지름 16: " + "; ".join(n + say(top(hand(q))) for n, q in zip(nms, pj[:3])) + ". 가는 손가락: " + "; ".join(n + say(top(hand(q))) for n, q in zip(nms, pj[3:]))
        + ". 손이 안 닿지만 덮개 속의 바퀴를 돌리거나 폴을 60도 들었다 내리는 것까지 넣으면, 지름 16: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[:3])) + ". 가는 손가락: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[3:])) + ". 다른 몸이 먼저 누른다고, 벌어진 각이 크다고, 덮개가 앞에 있다고 뺀 자리 없음. 눌린 손가락 굵기의 공(지름 12, 가는 손가락 7.5)을 바깥에서 실제 입체에 굴려 넣어, 그 길 어디에도 1.5 mm 안까지 못 가는 자리만 뺌. 그렇게 뺀 자리 가운데 한도를 넘는 것: 지름 16 은 " + "{}곳(가장 센 것 {:.0f} 뉴턴)".format(*gn[0]) + ", 가는 손가락은 " + "{}곳({:.0f} 뉴턴)".format(*gn[1]) + ". 0.3 크거나 작을 때는 그런 점을 미리 덜어 안 잼(시간만 줄임)")
    cb, bd = J["closed_box()"], {(d, e): J[k][3][w] for w, d in enumerate((SQUEEZE, 7.5)) for k, e in zip(JOBS[:3], (0.0, 0.3, -0.3))}
    add("폴과 톱니 자리에 손가락이 못 들어감(실제 입체를 잘라 봄): 창과 틈의 폭이 가는 손가락이 눌린 굵기 7.5 mm 보다, 0.3 mm 홀쭉하게 뽑혀도 1 mm 넘게 좁고 옆벽이 끊기지 않음", cb[0] < 0.1 and cb[1] < 1.0 and cb[2] + 0.6 < 6.5 and max(bd.values()) < LZ1 - LZ0 - 1.0, f"덮개 옆벽은 0.5 mm 높이마다 모두 한 바퀴 이어진 고리(윤곽 어긋남 {cb[0]:.3f} mm), 받침판과 덮개 사이 {cb[1]:.2f} mm, 앞면의 창과 레버 통 둘레 틈에 들어가는 가장 굵은 지름 {cb[2]:.2f} mm(모두 0.3 홀쭉하면 {cb[2] + 0.6:.2f}). 두 기둥 속의 빈 구멍(지름 {2 * P_BORE['바퀴']:.1f}과 {2 * P_BORE['레버']:.1f})은 속에 움직이는 것이 없어 뺌. 공을 앞에서도 옆에서도 굴려 넣으면(레버 통이 0.3 어긋나고 틈만큼 밀린 것까지) 덮개 앞면에서 들어가는 깊이: " + ", ".join(f"지름 {d:g} {pm(e)} {v:.1f}" for (d, e), v in bd.items()) + f" mm(앞판 두께 {LZ1 - LZ0:.1f}, 폴은 앞판보다 {LZ0 - PZD:.1f} mm 더 뒤)")
    se = seen()
    add("요점이 앞에서 보임: 두 폴이 이를 무는 자리(코 끝 둘레 6 mm 원)가 한 왕복 평균 50퍼센트 이상", min(v[0] for v in se.values()) >= 0.5, ", ".join(f"{k} 평균 {100 * a:.0f}퍼센트(가장 가릴 때 {100 * b:.0f})" for k, (a, b) in se.items()) + f". 폭 {SLOT_W:g} mm 창 {len(slots())}개. 덮개 살과 손잡이 팔이 가리는 것을 모두 뺌")
    pt = J["assembly_path()"]
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm(누름 판은 바퀴에 눌려 휜 꼴로 봄)")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 이 높이 가운데 두께 2 mm 이상", min(wl.values()) >= K.MIN_WALL and tw >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90) + f", 이 {tw:.2f}, 누름 판 {LEAF_T:g}")
    out_ = SK_X / 2 - PB_R
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치와 덮개 꼬치는 뒤판 뒤로 2 mm, 덮개 꼬치 앞 끝은 덮개 앞면보다 1 mm 넘게 속에, 가로 꼬치가 기둥 밖으로 양쪽 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and out_ >= 2.0 and SK_BACK + SK_LID <= LZ1 - 1.0 and SK_BACK + SK_LID - Z_BASE >= 15.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. 가로 꼬치 양쪽으로 {out_:.1f} mm, 덮개 꼬치 앞 끝은 덮개 앞면에서 {LZ1 - SK_BACK - SK_LID:.1f} mm 속이고 덮개에 {SK_BACK + SK_LID - Z_BASE:.0f} mm 물림. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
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
    used = {int(x) for t_ in T[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)}
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((n_, sum(q["count"] for q in SKEWERS if q["len"] == n_)) for n_ in {q["len"] for q in SKEWERS}) and used == {q["len"] for q in SKEWERS} and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B) and re.findall(r"\b[A-U]\d+\b", T[6]) == list(H_L)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
COL = {"받침판": ("#e2e8f0", "#475569"), "멈춤 폴": ("#bbf7d0", "#15803d"), "바퀴": ("#dbeafe", "#1d4ed8"), "레버": ("#fef3c7", "#b45309"), KO["b"]: ("#fecaca", "#b91c1c"), KO["c"]: ("#ddd6fe", "#6d28d9"), "덮개": ("#f1f5f9", "#64748b"), "손잡이 팔": ("#fde68a", "#92400e")}
SKC = ("#d6b98c", "#7c5a2b")
ORDER = ("받침판", *(f"받침판 꼬치 {h}" for h in H_B), "멈춤 폴", "바퀴", "레버", KO["b"], KO["c"], "덮개", *(f"덮개 꼬치 {h}" for h in H_L), "손잡이 팔", "레버 기둥 꼬치")


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def _posts():
    return circ(PW_R, OW), circ(PB_R, OB)


def _pads():
    return [affinity.translate(p, *OW) for p in stop_pads()]


def _paint(f, d, front, op=0.95):
    for k in ORDER:
        if front and k == "덮개":                                              # 앞에서 볼 때 덮개는 속이 보이게 테두리와 창만
            f.path(affinity.translate(lid_plan(), *OW), "none", COL[k][1], 1.8, 1.0)
            f.path(affinity.translate(lid_face(), *OW), "none", COL[k][1], 0.5, 0.55)
            continue
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, 0.55 if front and k == "손잡이 팔" else op)
        if front and k == "받침판":
            for g in _pads():
                f.path(g, "#fdba74", "#b45309", 0.9, op)
        if front and k == "바퀴":
            f.path(_posts()[0], *COL["받침판"], 0.9, op)
    if front:                                                                # 바퀴 속에 숨은 멈춤 폴은 점선으로
        f.path(front_proj(d["멈춤 폴"]), "none", COL["멈춤 폴"][1], 1.6, 1.0, "4,3")


def stroke_graph(f, x0, y0, w, h, down, up):
    """레버가 기운 각과 바퀴가 돈 각"""
    px, py = lambda a: x0 + (a + 24.0) / 46.0 * w, lambda v: y0 + h * (1.0 - v / 48.0)      # noqa: E731
    for t in (-20, -10, 0, 10, 20):
        f.raw(f'<line x1="{px(t):.1f}" y1="{y0:.1f}" x2="{px(t):.1f}" y2="{y0 + h:.1f}" stroke="#cbd5e1"/>')
        f.text(px(t), y0 + h + 14, str(abs(t)), "s", "middle", px=True)
    for v in (0, 15, 30, 45):
        f.raw(f'<line x1="{x0:.1f}" y1="{py(v):.1f}" x2="{x0 + w:.1f}" y2="{py(v):.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 4, py(v) + 4, str(v), "s", "end", px=True)
    f.text(x0, y0 + h + 30, "손잡이가 위", "s", "start", px=True)
    f.text(x0 + w, y0 + h + 30, "손잡이가 아래", "s", "end", px=True)
    f.text(x0 + w / 2, y0 + h + 48, "레버가 기운 각(도)", "s", "middle", px=True)
    f.text(x0 - 16, y0 - 10, "바퀴가 돈 각(도)", "s", "start", px=True)
    for pts, color, dash in ((down, "#b91c1c", ""), (up, "#6d28d9", ' stroke-dasharray="6,4"')):
        s = " ".join(f"{px(a):.1f},{py(v):.1f}" for a, v in pts)
        f.raw(f'<polyline points="{s}" fill="none" stroke="{color}" stroke-width="2.4"{dash}/>')


def draw_assembly():
    f, s = K.Fig(1400, 760), cycle()[DRAW]
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 앞에서 본 모습에서 덮개는 속이 보이게 테두리와 창의 선만 그렸어요", "s", "start", px=True)
    f.at(400, 650, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d = all_solids(s)
    _paint(f, d, True)
    kn, qb, qc = tuple(np.array(OB) + np.array(pol(LH, AH + s[0]))), pin_xy("b", s[0]), pin_xy("c", s[0])
    f.path(circ(KN, kn), "#f59e0b", "#92400e", 0.9)
    f.label(*kn, -80, 163, "손잡이", "end")
    f.label(*pol(30, AH + s[0], OB), 78, 166, "손잡이 팔", "start")
    f.label(*pol(40, s[2] - 12, qb), -80, 118, KO["b"], "end")
    f.label(*pol(22, s[3] - 8, qc), 78, 104, KO["c"], "start")
    f.label(*qc, 78, 128, "레버(핀에 폴을 걸어요)", "start")
    f.label(*OB, 78, 147, "긴 기둥(레버 받침)", "start")
    f.label(OW[0] - 20, OW[1] + 12, -80, 78, "래칫 바퀴", "end")
    f.label(OW[0] + SP_O[0] + 6, OW[1] + SP_O[1] + 2, 78, 34, "멈춤 폴(바퀴 속)", "start")
    f.label(-54, 22, -80, 26, "덮개", "end")
    f.arc_arrow(OW[0], OW[1], 28, 110, 200)
    f.text(790, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 650, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, False, 0.6)
    f.label(HTOP - 5, kn[1], 66, kn[1] + 16, "손잡이", "start")
    f.label(HZ1 - 2, OB[1] - 6, 66, 118, "손잡이 팔", "start")
    f.label(LZ1 - 1, 80, 66, 90, "덮개", "start")
    f.label((PZ0 + PZ1) / 2, OW[1] - 10, 66, 60, "바퀴와 두 폴", "start")
    f.label(2.5, 12, 66, 24, "받침판", "start")
    c = cycle()
    r0 = c[0][1]
    f.text(1130, 330, "한 왕복 동안 바퀴가 도는 양", "t", "start", px=True)
    stroke_graph(f, 1160, 370, 210, 170, [(q[0], q[1] - r0) for q in c[:NS:3]], [(q[0], q[1] - r0) for q in c[NS - 1::3]])
    f.text(1130, 620, "빨간 줄: 내릴 때(왼쪽 폴이 밀어요)", "s", "start", px=True)
    f.text(1130, 638, "보라 점선: 올릴 때(오른쪽 폴이 밀어요)", "s", "start", px=True)
    K.notes(f, 700, ["● 손잡이를 내리면 왼쪽 폴이, 올리면 오른쪽 폴이 톱니를 밀어요. 바퀴는 두 번 다 시계 반대 방향으로 돌아요.",
                     "● 뒤에서 앞으로: 받침판, 레버, 바퀴와 두 폴, 덮개, 손잡이 팔. 바퀴 속에는 멈춤 폴(초록 점선)과 누름 판이 숨어 있어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.5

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

    show(base_make(), 190, 290, "받침판", [f"두 기둥 지름 {2 * PW_R:g}과 {2 * PB_R:g}, 사이 {math.hypot(*F_):.1f}", "짧은 기둥 둘레의 얇고 굽은 판이 누름 판이에요. 건드려 꺾지 않아요"])
    show(lid_make(), 590, 290, "덮개", [f"보는 창의 폭 {SLOT_W:g}", "앞면이 바닥에 가서 왼쪽과 오른쪽이 바뀌어 보여요"])
    show(wheel_make(), 950, 220, "래칫 바퀴", [f"이끝 반지름 {RT:.1f}, 톱니 {NT}개", "움푹한 뒤쪽이 위로 오게 뽑아요"])
    show(hand_make(), 1240, 200, "손잡이 팔", [f"육각 구멍에서 손잡이까지 {LH:.1f}"])
    show(stop_make(), 1240, 440, "멈춤 폴", ["비스듬히 깎인 코 끝이 위로 오게 뽑아요"])
    show(lever_make(), 220, 685, "레버", [f"핀 두 개의 지름 {2 * PIN_R:g}", "긴 팔의 핀에 왼쪽 폴을 걸어요"])
    show(left_make(), 610, 685, "왼쪽 폴(긴 것)", [f"구멍에서 코 끝까지 {L_NOSE['b'] + RN:.1f}, 구멍 지름 {2 * (PIN_R + CLR):.1f}"])
    show(right_make(), 1010, 685, "오른쪽 폴(짧은 것)", [f"구멍에서 코 끝까지 {L_NOSE['c'] + RN:.1f}, 구멍 지름 {2 * (PIN_R + CLR):.1f}"])
    K.notes(g, 850, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, s = GUIDE["steps"], cycle()[ASM]
    da = {k: front_proj(m) for k, m in all_solids(s).items()}
    dz = {k: front_proj(m) for k, m in movers(cycle()[NS - 1]).items()}
    p1, p2 = _posts()
    pin = lambda g: [circ(PIN_R, pin_xy(k, g)) for k in "bc"]                  # noqa: E731
    base = [da["받침판"], *_pads()]
    o3 = base + [p1, p2]
    o4 = o3 + [da["바퀴"], p1]
    o5 = o4 + [da["레버"], p2, *pin(s[0])]
    lid = affinity.translate(lid_face(), *OW)
    o7 = [da["받침판"], da["바퀴"], da["레버"], da[KO["b"]], da[KO["c"]], lid]
    oz = [da["받침판"], dz["바퀴"], dz["레버"], dz[KO["b"]], dz[KO["c"]], lid, dz["손잡이 팔"], da["레버 기둥 꼬치"], circ(KN, tuple(np.array(OB) + np.array(pol(LH, AH + SWING[1]))))]
    ka, kn = (tuple(np.array(OB) + np.array(pol(LH, AH + g))) for g in (s[0], SWING[1]))
    hb, hl = list(H_B), list(H_L)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, old=[p1, p2], sk=hb, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", PAD_T, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=[da["멈춤 폴"]], old=o3 + [affinity.translate(cup_plan(), *OW)], sk_old=hb),
        dict(cap=T[3], new=[da["바퀴"]], old=o3, sk_old=hb, spin=[(OW[0], OW[1], 26, 120, 200)]),
        dict(cap=T[4], new=[da["레버"], *pin(s[0])], old=o4 + [p2], sk_old=hb),
        dict(cap=T[5], new=[da[KO["b"]], da[KO["c"]]], old=o5, sk_old=hb),
        dict(cap=T[6], new=[lid], old=o7[:-1], sk=hl, sk_old=hb,
             stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_BASE, "old"), ("덮개", LZ1 - Z_BASE, "new")], stack_title="덮개 꼬치가 꿰는 것(왼쪽 뒤판, 오른쪽 앞)", rod=False),
        dict(cap=T[7], new=[da["손잡이 팔"], circ(KN, ka), da["레버 기둥 꼬치"]], old=o7, sk_old=hb + hl, arrows=[(OB[0], OB[1] + 34, OB[0], OB[1] + 22)]),
        dict(cap=T[8], old=oz, sk_old=hb + hl, spin=[(OW[0], OW[1], 26, 120, 200)], arrows=[(kn[0], kn[1] + 34, kn[0], kn[1] + 13)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("D", "S"), rows=(1, 16), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(cycle()[ASM]), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침판 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("stop", mv["멈춤 폴"])]),
        dict(text=T[3], add=[pr("wheel", mv["바퀴"])]),
        dict(text=T[4], add=[pr("lever", mv["레버"])]),
        dict(text=T[5], add=[pr("left", mv[KO["b"]]), pr("right", mv[KO["c"]])]),
        dict(text=T[6], add=[pr("lid", st["덮개"]), *(sk(SK_LID, h, st[f"덮개 꼬치 {h}"]) for h in H_L)]),
        dict(text=T[7], add=[pr("hand", mv["손잡이 팔"]), sk(SK_X, "레버 기둥", st["레버 기둥 꼬치"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
