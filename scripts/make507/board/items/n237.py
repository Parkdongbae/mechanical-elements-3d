# 237 왕관 래칫 — 출력 부품 네 가지(다섯 개)와 대나무 꼬치만으로 만들기.
# 원본: src/mm507/models/m237.ts, 치수 kit/k237.ts(K237), 설계표 docs/mm507-sheets/237.md.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 1.6배 크기, 뒤판을 눕혀 씀, 팔의 흔들림 28도, 폴의 길이와 코, 톱니 폭, 멈춤 폴, 코 앞 가리개와 낮은 울, 손으로 흔듦.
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

NO = 237
NAME = "왕관 래칫"
MODEL = "m237"
DEG = math.pi / 180

# 자리(mm): 뒤판을 책상에 눕혀 놓고 씀. x 오른쪽 +, y 위(책상 뒤쪽) +, z 는 뒤판 앞면에서 위로 +. 중력은 -z.
# ═════════════════ 원본 값(kit/k237.ts K237). 여기서는 1 단위 = 80 mm(무대의 50 보다 1.6배 크게) ═════════════════
SC = 80.0
NT, PIT = 24, 15.0
RM, R_OUT, R_IN0 = 0.46 * SC, 0.49 * SC, 0.43 * SC    # 테 가운데·바깥·안쪽 반지름
R_IN = 27.9                                       # 여기서 테 안쪽 반지름(이를 넓혀 덜 눌리게)
SP = RM * PIT * DEG                               # 이 하나의 호 길이
HT, LEAN = 0.075 * SC, 0.027298 * SC               # 이 높이, 이끝이 폴 쪽으로 기운 양(곧은 면 20도)
RN0, RN = 0.014 * SC, 1.75                        # 코 원 반지름: 원본, 여기
_A = (90.0 * DEG + math.atan2(LEAN, HT), math.pi - math.atan2(HT, SP + LEAN))      # 이골의 두 면이 뻗은 방향
_D = RN / math.sin((_A[1] - _A[0]) / 2)
SEAT = (_D * math.cos(sum(_A) / 2), _D * math.sin(sum(_A) / 2))      # 이골 구석에 앉은 코 가운데(이뿌리에서: 시계 쪽, 위)
SEAT_Z = SEAT[1]
ROOT_R = 1.3                                      # 이골 구석 둥글림(코보다 작아 코가 앉는 자리는 그대로)
R_H = 0.82 * SC                                   # 손잡이(팔 끝) 반지름
A0, A_HI = -20.0, 10.125                           # 팔 가운데 방위, 시계 쪽 끝
SWING0 = 20.25                                    # 원본에서 팔이 흔들리는 각

# ═════════════════ 높이(z) ═════════════════
Z_B, Z_SEAT = 7.2, 7.8                             # 받침판 윗면, 바퀴를 받치는 둥근 턱 윗면
Z_R, Z_FL = 17.4, 13.4                             # 이뿌리, 그릇 바닥
Z_T = Z_R + HT
AZ0, AZ1, AZ2 = 24.4, 36.0, 36.6                 # 팔은 바퀴 가운데 통 위에 얹힘(팔 무게가 바퀴를 눌러 제 힘으로 더 도는 것을 막음)
Z_H1, Z_S1 = AZ0 - 0.02, AZ0 - 0.6                # 바퀴 가운데 통 윗면, 기둥의 턱(안 닿음)
# 위 셋: 팔 아랫면, 윗면, 가운데 턱 윗면
ZP = 30.5                                         # 폴 핀
AX = 0.3                                          # 팔이 위아래로 노는 양
SKR, SKR0 = K.SKEWER_D / 2, K.SKEWER_REF / 2       # 지금 재는 꼬치의 반지름, 형상을 정한 꼬치의 반지름(꼬치가 달라져도 구멍 지름 말고는 형상이 같게)
ZX = AZ2 + AX + SKR0                              # 가로 꼬치 둘의 가운데
AX_ = AX + SKR0 - SKR                             # 지금 재는 꼬치로 팔이 위아래로 노는 양
Z_TOP = ZX + SKR0 + 3.4
HTOP = 60.0
SK_BACK = -K.BOARD_T                              # 받침 꼬치는 뒤판 뒷면과 나란히(눕혀 놓으므로)

# ═════════════════ 치수 ═════════════════
CLR = 0.2                                         # 도는 자리의 틈(한쪽)
O = (-10.0, 100.0)                                # 바퀴 축
A_LO = -18.0                                      # 여기서 팔이 흔들리는 반시계 쪽 끝(+ 는 시계 쪽). 더 멀리 가면(20도) 통통하게 뽑힌 폴이 이 둘을 넘어 한 왕복에 두 칸을 갈 수 있음
SW = A_HI - A_LO
CM, PW = 35.5, 14.2                                 # 폴 판의 가운데 면(축에서), 두께
TP = 34.0                                         # 코에서 폴 핀까지(접평면에서)
OFF = 97.0                                        # 팔과 폴 코의 방위 차
MARGIN = 6.0                                      # 팔이 시계 쪽 끝에 왔을 때 멈춤 폴의 코가 곧은 면에서 떨어진 각
BD = A0 - A_HI - OFF                              # 시계 쪽 끝에서 폴 코의 방위
BS = BD + MARGIN + 240.0                          # 멈춤 폴 코의 방위
LP = math.hypot(TP, ZP - Z_R - SEAT_Z)            # 폴 핀에서 코 가운데까지
LAM0 = -math.degrees(math.asin((ZP - Z_R - SEAT_Z) / LP))
R1, R2 = 16.0, 13.0                               # 기둥: 바퀴 자리, 팔 자리
HUB_W = 19.0                                      # 바퀴 가운데 통
HUB_A, RING_A = 26.0, 15.6                        # 팔 가운데 판, 위 턱
NECK_A, NECK_W = 127.8, 15.2                      # 폴 코의 목이 뻗은 방향, 쐐기 반각
R_END = 78.0                                      # 팔 끝(축에서)
WAIST = 11.0                                      # 팔 반폭
STOP = (69.5, 77.0)                               # 팔이 벽에 닿아 멈추는 자리
STOP_Z = 30.5
KN = (9.5, 8.6)                                   # 손잡이: 아래, 끝 반지름
H_BORE = 5.6
SG = 0.35                                         # 폴 판과 볼따구니 사이 틈(한쪽)
CHK = (22.0, 49.0)                                # 폴을 끼운 두 볼의 안쪽·바깥 끝(축에서)
T_ROOF, Z_RF, Z_WT = -26.6, 37.7, 48.2                            # 두 볼을 잇는 지붕: 처마(여기부터 45도 박공), 윗면
T_CUT = -30.6                                     # 멈춤 폴 집의 안쪽 볼이 시작하는 자리(바퀴에 깎여 얇아진 끝은 잘라 냄)
FENCE = (R_OUT + 0.9, R_OUT + 5.4, 20.0, -148.0, -72.0)      # 바퀴 바깥을 두른 낮은 울(안팎 반지름, 윗면, 방위): 옆에서 톱니 사이로 손가락이 못 들어오게
T_WALL = 6.0                                      # 홈 뒷벽 두께
CHK_A = 25.0                                      # 팔의 폴 집이 팔 위로 솟은 곳의 안쪽 끝(가운데 기둥과 손가락 자리를 둠)
CHAM_C = 6.0                                      # 팔의 폴 집에서 손잡이 쪽 안쪽 모서리를 비스듬히 깎은 양(손잡이를 쥔 손가락 자리)
HOOD_Z = (31.0, 35.5)                             # 코 앞을 막는 가리개의 윗면: 폴 쪽이 낮고 앞으로 갈수록 높은 비탈(아랫면은 팔 아랫면과 같음). 내려오는 폴이 손가락을 비탈 위로 밀어내게
FIN = (35.1, 39.4)                                # 가리개의 살(축에서): 살과 안쪽 볼 사이는 가는 손가락 끝보다 좁은 틈
HOOD_T = (2.0, 6.1, 13.2)                         # 가리개: 살이 시작하는 자리, 앞 막대의 앞뒤(접평면에서 코부터)
HORN, HORN_C = 9.2, 1.0                           # 폴 등에 솟은 뿔의 높이(핀에서), 뿔의 축 쪽 위 모서리를 깎은 양(가운데 기둥 옆의 손가락 자리)
FACE = -1.6                                       # 목의 곧은 앞면이 코 앞 끝에서 물러난 양
BACK_CH = (4.5, 3.0)                              # 폴 등의 두 모서리를 깎기 시작하는 자리(핀에서), 깎은 양
CHAM = 2.0                                        # 팔의 폴 집 뒤 아래 모서리를 깎은 양
SK_Y, SK_X, SK_P, SK_AN = 6.5, 30, 25, 15         # 가로 꼬치 자리, 길이, 폴 꼬치, 받침 꼬치
HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
RHO, G_ACC = 1.24e-3, 9.81e-3
E_HI = 3500.0
H_B = ("C8", "E14", "E5", "E8", "F3", "I14", "M14", "O10", "P3", "P5", "Q6")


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


def crown_teeth(profile, n, rm, r1, r2, z_low):
    """원통에 감은 이 n 개. profile: 이 하나의 (시계 쪽 호 길이, z) 윤곽(반지름 rm 에서)"""
    ring = [(float(s), float(z)) for s, z in orient(shapely.segmentize(profile, 0.6), 1.0).exterior.coords[:-1]]
    H, top = r2 - r1 + 2.0, profile.bounds[3]

    def wrap(p, flip):
        r, a = r1 - 1.0 + (H - p[:, 2] if flip else p[:, 2]), -p[:, 0] / rm
        return np.stack([r * np.cos(a), r * np.sin(a), p[:, 1]], 1)
    flat = mf.CrossSection([ring], mf.FillRule.Positive).extrude(H)
    m = flat.warp_batch(lambda p: wrap(p, False))
    m = m if m.volume() > 0 else flat.warp_batch(lambda p: wrap(p, True))
    m = m ^ (_cyl(r2, z_low - 1.0, top + 1.0, n=256) - _cyl(r1, z_low - 2.0, top + 2.0, n=256))
    return mf.Manifold.batch_boolean([m.rotate((0.0, 0.0, -360.0 * k / n)) for k in range(n)], mf.OpType.Add)


# ═════════════════ 움직임(바퀴 윤곽과 코 원의 닿음을 풂) ═════════════════
NOSE_C = 39.0                                     # 코의 바깥쪽 끝(축에서). 그보다 바깥의 폴 아래쪽은 바퀴 울에 안 닿게 깎음
BITE = (max(R_IN, CM - PW / 2), min(R_OUT, NOSE_C))      # 폴과 이가 맞닿는 폭(축에서)
R_BT = sum(BITE) / 2                               # 폴이 이를 미는 힘의 자리(맞닿는 폭의 가운데)
CS = (BITE[0] + 0.05, RM, BITE[1] - 0.05)              # 폴 판과 나란히 자른 세 면(축에서): 테 안쪽, 가운데, 바깥쪽


@lru_cache(None)
def band():
    """펼친 이(띠): (시계 쪽 호 길이, z). 이끝 0.2, 이골 ROOT_R 둥글림"""
    p = [q for j in range(-4, 6) for q in ((j * SP, Z_R), (j * SP - LEAN, Z_R + HT))]
    return Polygon(p + [(6 * SP, Z_R), (6 * SP, Z_R - 5), (-4 * SP, Z_R - 5)]).buffer(-0.2, 8).buffer(0.2 + ROOT_R, 16).buffer(-ROOT_R, 16)


@lru_cache(None)
def _fat(e):
    out = []
    for c in CS:
        g = affinity.scale(band(), c / RM, 1.0, origin=(0, 0)).buffer(RN + 2 * e - 0.002, 24)
        shapely.prepare(g)
        out.append((c, g))
    return tuple(out)


class Nose:
    """폴 하나. az: 코 접평면의 시계 방위(도), dt: 접평면에서 밀린 양, lam: 핀에서 코로 가는 방향"""

    def __init__(self, az, e, dt):
        self.az, self.fat, self.dt, self.lam = az, _fat(e), dt, LAM0

    def hit(self, w, lam):
        t, z = T_PIN + self.dt + LP * math.cos(lam * DEG), ZP + LP * math.sin(lam * DEG)
        for c, g in self.fat:
            x = c * (((self.az - w) * DEG + math.atan2(t, c) + PIT * DEG / 2) % (PIT * DEG) - PIT * DEG / 2)
            if shapely.contains_xy(g, x, z):
                return True
        return False

    def floor(self, w):
        """지금 자리에서 아래로 이어서 내려갈 수 있는(막혀 있으면 위로 벗어나는) 각"""
        a, up = self.lam, self.hit(w, self.lam)
        if up:
            while self.hit(w, a):
                a += 0.03
        else:
            while not self.hit(w, a - 0.03):
                a -= 0.03
        lo, hi = a - 0.03, a
        for _ in range(8):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if self.hit(w, m) else (lo, m)
        return hi

    def settle(self, w):
        self.lam = self.floor(w)

    def jam(self, w):
        """살짝 들어도 안 풀림 = 이의 곧은 면에 걸림"""
        return self.hit(w, self.lam) and self.hit(w, self.lam + 0.5)


class Sim:
    """팔 각 a(시계 +)를 조금씩 옮기며 두 폴(제 무게로 내려앉음)과 바퀴를 풂. off: 바퀴 축이 밀린 양. roll: 되돌아오는 폴에 바퀴가 끌려 멈춤 폴에 걸릴 때까지 뒤로 돎"""

    def __init__(self, e=0.0, off=(0.0, 0.0), a=A_LO):
        d = lambda b: -(off[0] * cw(b)[1][0] + off[1] * cw(b)[1][1])          # noqa: E731
        self.a, self.w = a, 0.0
        self.d, self.s = Nose(a - ARM_B, e, d(BD)), Nose(-BS, e, d(BS))
        self.d.settle(0.0)
        self.s.settle(0.0)

    def state(self):
        return self.a, self.w, self.d.lam, self.s.lam

    def push(self):
        """폴이 이의 곧은 면을 민 만큼 바퀴를 돌림"""
        if self.d.jam(self.w):
            for e in (0.0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3):
                r = next((0.01 * i for i in range(1, 100) if not self.d.hit(self.w + 0.01 * i, self.d.lam + e)), None)
                if r:
                    self.d.lam += e
                    self.w += r
                    return
            raise RuntimeError("못 풂")

    def step(self, a, roll=0):
        da, self.a = a - self.a, a
        self.d.az = a - ARM_B
        if da > 0:
            self.push()
        elif roll:
            for q in (-da, -da / 4):
                while not self.s.jam(self.w - q) and self.w - q > self.w0 + da * 1.001 - 1e-9:
                    self.w -= q
                    self.s.settle(self.w)
                    if q == -da:
                        break
                else:
                    continue
                break
        self.d.settle(self.w)
        self.s.settle(self.w)
        self.w0 = self.w

    def stroke(self, a, b, n, roll=0):
        out = []
        self.w0 = self.w
        for i in range(1, n + 1):
            self.step(a + (b - a) * i / n, roll)
            out.append(self.state())
        return out


NS = 302                                          # 한쪽으로 가는 걸음 수(0.1도마다)


@lru_cache(None)
def cycle(roll=0, sw=(A_LO, A_HI), n=NS):
    """되풀이되는 한 왕복(둘째 왕복). 앞 n 개는 시계 쪽으로(미는 쪽), 뒤 n 개는 되돌아옴"""
    s = Sim(a=sw[0])
    s.stroke(*sw, n)
    s.stroke(*sw[::-1], n, roll)
    return tuple(s.stroke(*sw, n) + s.stroke(*sw[::-1], n, roll))


# ═════════════════ 평면 윤곽 ═════════════════
def cw(b):
    """방위 b 에서 바깥쪽, 시계 쪽"""
    return (math.cos(b * DEG), math.sin(b * DEG)), (math.sin(b * DEG), -math.cos(b * DEG))


def ct(b, c, t):
    """방위 b 의 접평면 자리: 축에서 c, 시계 쪽 t"""
    n, q = cw(b)
    return n[0] * c + q[0] * t, n[1] * c + q[1] * t


def quad(b, c0, c1, t0, t1):
    return Polygon([ct(b, c0, t0), ct(b, c1, t0), ct(b, c1, t1), ct(b, c0, t1)])


NOSE_T = -RN * HT / math.hypot(HT, LEAN)          # 코 가운데의 접평면 자리: 이의 곧은 면에 닿는 점이 0 에 와서 톱니 폭 전체에 고르게 닿음
T_PIN = NOSE_T - TP
T_FRONT, T_BACK = NOSE_T - 14.0, T_PIN - 5.2 - 0.8                       # 볼의 앞 끝, 홈 뒷벽


def wing_plan(b, c0=CHK[0]):
    """폴을 끼우는 두 볼과 뒷벽(코의 방위 b)"""
    e = T_BACK - T_WALL
    k = T_PIN - 4.65
    return Polygon([ct(b, *p) for p in ((c0, T_FRONT), (CHK[1], T_FRONT), (CHK[1], k), (CM + PW / 2 + SG + 1.0, e), (c0 + CHAM_C, e), (c0, e + CHAM_C))])


@lru_cache(None)
def arm_house():
    """팔 위로 솟은 폴 집(가운데 자세). 안쪽 볼은 앞을 짧게 해서 가운데 기둥의 가로 꼬치와 손가락 자리를 둠(그 아래는 팔의 판이 받침)"""
    return wing_plan(ARM_B, CHK_A).difference(quad(ARM_B, 0.0, CM - PW / 2 - SG, T_FRONT - 5.4, 0.0))


def hood_boxes():
    """팔에 달린 코 앞 가리개의 네모들 (c0, c1, t0, t1): 안쪽 볼, 앞 막대, 살 하나. 팔에 붙어 있어서 폴이 들려도 톱니와의 틈이 그대로임"""
    i = CM - PW / 2 - SG
    return (12.0, i, T_FRONT - 1.0, HOOD_T[2]), (i - 7.0, FIN[1], HOOD_T[1], HOOD_T[2]), (*FIN, HOOD_T[0], HOOD_T[2])


@lru_cache(None)
def hood_plan():
    g = unary_union([quad(ARM_B, *q) for q in hood_boxes()])
    return g.buffer(1.0, 16).buffer(-1.0, 16)


def hood_over():
    """가리개 비탈 위의 빈 곳"""
    z0, z1 = HOOD_Z
    up = Polygon([(HOOD_T[0], z0), (HOOD_T[2], z1), (HOOD_T[2] + 3.0, z1), (HOOD_T[2] + 3.0, z1 + 3.0), (T_FRONT + 0.3, z1 + 3.0), (T_FRONT + 0.3, z0)])
    n, q = cw(ARM_B)
    return K.prism(up, 12.0, FIN[1] + 1.0).transform(np.array([[q[0], 0.0, n[0], 0.0], [q[1], 0.0, n[1], 0.0], [0.0, 1.0, 0.0, 0.0]]))


def frame_t(b, m):
    """(c, z, t) 로 그린 입체를 방위 b 의 접평면 자리로"""
    n, q = cw(b)                                                              # n × 위 = q
    return m.transform(np.array([[n[0], 0.0, q[0], 0.0], [n[1], 0.0, q[1], 0.0], [0.0, 1.0, 0.0, 0.0]]))


def tunnel(b, z0, back):
    """폴이 드는 굴(앞으로 트임): 천장은 45도 박공이라 받침 없이 뽑힘. T_ROOF 앞은 지붕이 없음"""
    w = PW / 2 + SG
    m = K.prism(Polygon([(CM - w, z0), (CM + w, z0), (CM + w, Z_RF), (CM, Z_RF + w), (CM - w, Z_RF)]), back, 9.0)
    return frame_t(b, m + K.prism(box(CM - w, z0, CM + w, 60.0), T_ROOF, 9.0))


@lru_cache(None)
def pawl_plan():
    """폴 옆모습(핀이 원점, 앉은 자세에서 +x 가 시계 쪽, +y 가 위)"""
    n = (TP, Z_R + SEAT_Z - ZP)
    q, rq = (n[0] + 9.5 * math.cos(NECK_A * DEG), n[1] + 9.5 * math.sin(NECK_A * DEG)), RN + 9.5 * math.sin(NECK_W * DEG)
    nose = unary_union([circ(RN, n, 48), circ(rq, q)]).convex_hull
    leg = lambda a, b: unary_union([circ(a[2], a[:2]), circ(b[2], b[:2])]).convex_hull      # noqa: E731
    spine = [(0.0, 0.0, 5.2), (11.0, -0.1, 5.6), (15.0, -0.8, 5.4), (19.0, -0.6, 4.6), (*q, rq)]
    body = unary_union([leg(a, b) for a, b in zip(spine, spine[1:])] + [nose])
    f = NOSE_T + RN + FACE - T_PIN                                            # 목의 앞면: 이끝 위부터 뿔 끝까지 거의 곧게 섬. 폴이 내려올 때 손가락이 뿔 앞면과 가리개 비탈 사이에서 앞으로 밀려남
    face = Polygon([(f, Z_T + 0.9 - ZP), (f, 0.5), (f - 1.2, HORN), (f - 5.2, HORN), (f - 7.7, 5.5), (13.8, 5.0), (20.0, -3.0)])
    return body.union(face).buffer(2.5, 24).buffer(-2.5, 24).buffer(-0.3, 16).buffer(0.3, 16).union(nose)


def pawl_prof(lam):
    """폴 옆모습: (접평면의 t, z). lam: 핀에서 코로 가는 방향(도)"""
    return affinity.translate(affinity.rotate(pawl_plan(), lam - LAM0, origin=(0, 0)), T_PIN, ZP)


ARM_B = A0 - OFF                                  # 팔이 가운데(0도)일 때 코의 방위


@lru_cache(None)
def arm_plan():
    """팔(가운데 자세, 축이 원점). 홈은 안 뺌"""
    bar = affinity.rotate(box(0.0, -WAIST, R_END, WAIST), A0, origin=(0, 0))
    g = unary_union([circ(HUB_A, n=256), bar, wing_plan(ARM_B)])
    in_ = Polygon([(0, 0), ct(ARM_B, CHK[0], T_FRONT), ct(ARM_B, CHK[0], T_BACK - T_WALL), pol(40.0, A0)])
    return g.union(in_).buffer(4.0, 32).buffer(-4.0, 32).buffer(-1.0, 16).buffer(1.0, 16)


@lru_cache(None)
def arm_sweep():
    return unary_union([affinity.rotate(arm_plan(), -(A_LO + SW * i / 60), origin=(0, 0)) for i in range(61)])


@lru_cache(None)
def stop_posts():
    """팔 양옆의 벽 둘(시계 쪽, 반시계 쪽). 팔 옆면이 STOP 자리에서 닿음"""
    out = []
    for s, a in ((-1, A0 - A_HI), (1, A0 - A_LO)):
        g = affinity.rotate(box(STOP[0], WAIST + 0.005, STOP[1], WAIST + 15.0) if s > 0 else box(STOP[0], -WAIST - 15.0, STOP[1], -WAIST - 0.005), a, origin=(0, 0))
        out.append(g)
    return tuple(out)


@lru_cache(None)
def stop_wing():
    return big(wing_plan(BS).difference(circ(R_OUT + 0.9, n=256)))


@lru_cache(None)
def fence_plan():
    a = [FENCE[3] + (FENCE[4] - FENCE[3]) * i / 80 for i in range(81)]
    return Polygon([pol(FENCE[1], x) for x in a] + [pol(FENCE[0], x) for x in a[::-1]])


@lru_cache(None)
def base_plan():
    parts = [circ(R_OUT + 3.0), stop_wing().buffer(5.0), stop_posts()[0].buffer(5.0), stop_posts()[1].buffer(5.0)]
    parts += [circ(6.0, (K.hole(h)[0] - O[0], K.hole(h)[1] - O[1])) for h in H_B]
    return unary_union(parts).convex_hull


# ═════════════════ 입체(바퀴 축이 원점) ═════════════════
def cross_hole(z, a, c=(0.0, 0.0), L=60.0):
    """높이 z 에서 a 도 쪽으로 가로지르는 꼭 맞는 구멍"""
    return K.prism(teardrop(K.FIT_D / 2), -L / 2, L / 2).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def cross_sk(z, a, c, L):
    return _cyl(SKR, -L / 2, L / 2, n=32).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


XA = A0 + 90.0 - (A_HI + A_LO) / 2                 # 가로 꼬치가 놓인 방향(팔이 흔들리는 가운데와 직각)
SKC_ = (SK_Y * math.cos((XA + 90) * DEG), SK_Y * math.sin((XA + 90) * DEG))


def pin_hole(b):
    """폴 꼬치 구멍: 바깥에서 꽂고 안쪽은 막힘"""
    return cross_hole(ZP, b, ct(b, CHK[1] + 1.0 - SK_P + 20.0, T_PIN), 40.0)


def pin_sk(b):
    return cross_sk(ZP, b, ct(b, CHK[1] + 1.0 - SK_P / 2, T_PIN), SK_P)


@lru_cache(None)
def base_local():
    m = K.prism(base_plan(), 0.0, Z_B) + (_cyl(R_OUT - 1.0, Z_B - 0.01, Z_SEAT, n=256) - _cyl(R_OUT - 9.0, 0.0, 20.0, n=128))
    m = m + _cyl(R1, Z_B - 0.01, Z_S1) + _cyl(R2, Z_S1 - 0.01, Z_TOP)
    w = K.prism(stop_wing(), Z_B - 0.01, Z_WT) - tunnel(BS, AZ0 - 2.6, T_BACK)
    e = CM - PW / 2 - SG + 0.01                                               # 안쪽 볼의 얇은 끝을 잘라 냄(위는 45도로 닫혀 받침 없이 뽑힘)
    thin = K.prism(Polygon([(T_CUT, AZ0 - 2.6), (T_CUT, 36.5), (T_CUT + 5.0, 41.5), (T_CUT + 5.0, AZ0 - 2.6)]), 0.0, e)
    thin = thin.transform(np.array([[0.0, 0.0, 1.0, 0.0], [0.0, 1.0, 0.0, 0.0], [1.0, 0.0, 0.0, 0.0]]))      # (t, z, c) → (c, z, t)
    m = m + (w - frame_t(BS, thin)) - pin_hole(BS)
    m = m + K.prism(fence_plan(), Z_B - 0.01, FENCE[2])
    for g in stop_posts():
        m = m + K.prism(g, Z_B - 0.01, STOP_Z)
    for s in (-1, 1):
        m = m - cross_hole(ZX, XA, (s * SKC_[0], s * SKC_[1]))
    for h in H_B:
        x, y = K.hole(h)
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_B + 1.0, x - O[0], y - O[1], 32)
    return tidy(m)


MARK_A = 40.0                                     # 바퀴 표지 막대의 방위(rho 0 일 때)


@lru_cache(None)
def one_tooth():
    """이 하나(띠에서 (s, z)). 옆 이와 0.02 겹침"""
    return band().intersection(box(-SP / 2 - 0.02, Z_R - 2.0, SP / 2 + 0.02, 60.0))


@lru_cache(None)
def wheel_local():
    """바퀴(이 0 의 이뿌리가 방위 0, 시계 쪽으로 이가 이어짐)"""
    m = _cyl(R_OUT, Z_SEAT, Z_R - 0.5, n=256) - _cyl(R_IN, Z_FL, 60.0, n=256) + _cyl(HUB_W, Z_FL - 0.01, Z_H1, n=128)
    m = m + crown_teeth(one_tooth(), NT, RM, R_IN, R_OUT, Z_R - 1.0)
    bar = affinity.rotate(box(HUB_W - 0.5, -1.6, R_IN + 0.5, 1.6), MARK_A, origin=(0, 0))
    return tidy(m + K.prism(bar, Z_FL - 0.01, Z_FL + 2.0) - _cyl(R1 + CLR, 0.0, 60.0))


@lru_cache(None)
def arm_local():
    """팔(가운데 자세)"""
    h = pol(R_H, A0)
    m = K.prism(arm_plan(), AZ0, AZ1) + _cyl(RING_A, AZ1 - 0.01, AZ2)
    m = m + _cyl(KN[0], AZ1 - 0.01, AZ1 + 8.0, *h) + _cone(KN[0], KN[1], AZ1 + 7.99, AZ1 + 13.0, *h) + _cyl(KN[1], AZ1 + 12.99, HTOP, *h)
    m = m - _cyl(H_BORE, AZ0 + 2.4, 70.0, *h) - _cyl(R2 + CLR, 0.0, 70.0)
    m = m + K.prism(arm_house(), AZ1 - 0.01, Z_WT) - tunnel(ARM_B, 0.0, T_BACK) + K.prism(hood_plan().difference(circ(R2 + CLR)), AZ0, HOOD_Z[1]) - hood_over()
    e = T_BACK - T_WALL
    cut = K.prism(Polygon([(e - 9.0, AZ0 - 1.0), (e + CHAM + 1.0, AZ0 - 1.0), (e - 9.0, AZ0 + CHAM + 9.0)]), CHK_A, 60.0)      # (t, z, c)
    n, q = cw(ARM_B)
    cut = cut.transform(np.array([[q[0], 0.0, n[0], 0.0], [q[1], 0.0, n[1], 0.0], [0.0, 1.0, 0.0, 0.0]]))
    return tidy(m - pin_hole(ARM_B) - cut)


@lru_cache(None)
def pawl_flat():
    """폴(뽑는 자세: 축 쪽 옆면이 바닥, x 는 시계 반대쪽). 지붕 밑으로 비스듬히 들어가게 등의 두 모서리를 45도로 깎음"""
    m = K.prism(affinity.scale(pawl_plan(), -1.0, 1.0, origin=(0, 0)).difference(circ(K.TURN_D / 2, n=48)), 0.0, PW)
    low = K.prism(box(-60.0, -40.0, 10.0, FENCE[2] + 0.7 - ZP), NOSE_C - CM + PW / 2, PW + 1.0)
    e = BACK_CH[1]
    top = 5.5                                                                 # 등의 가장 높은 자리(핀에서, 뿔 말고)
    for z0, z1 in ((0.0, e), (PW, PW - e)):
        c = K.prism(Polygon([(z0, top - e), (z0 + (z0 - z1), top - e), (z0 + (z0 - z1), top + 9.0), (z1 - (z0 - z1) * 9.0 / e, top + 9.0), (z1, top)]), BACK_CH[0], BACK_CH[0] + 15.0)      # (z', y, x)
        m = m - c.transform(np.array([[0.0, 0.0, -1.0, 0.0], [0.0, 1.0, 0.0, 0.0], [1.0, 0.0, 0.0, 0.0]]))
    b = pawl_plan().bounds[2]
    k = K.prism(Polygon([(-1.0, HORN - HORN_C - 1.0), (HORN_C + 1.0, HORN + 1.0), (-1.0, HORN + 1.0)]), -b, -5.0)      # 뿔의 축 쪽 위 모서리(z', y, x)
    return tidy(m - low - k.transform(np.array([[0.0, 0.0, 1.0, 0.0], [0.0, 1.0, 0.0, 0.0], [1.0, 0.0, 0.0, 0.0]])))


def pawl_at(lam, b):
    """폴을 방위 b 의 접평면에: 판의 x 가 시계 반대쪽, y 가 위, 두께가 안쪽에서 바깥쪽으로"""
    n, q = cw(b)
    m = pawl_flat().rotate((0.0, 0.0, LAM0 - lam))
    ox, oy = ct(b, CM - PW / 2, T_PIN)                                        # (-q) x 위 = n : 오른손 짝
    return m.transform(np.array([[-q[0], 0.0, n[0], ox], [-q[1], 0.0, n[1], oy], [0.0, 1.0, 0.0, ZP]]))


def at_o(m):
    return m.translate((*O, 0.0))


@lru_cache(None)
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"받침판": at_o(base_local()), "뒤판": board_solid(), "멈춤 폴 꼬치": at_o(pin_sk(BS))}
    for i, s in enumerate((-1, 1)):
        st[f"가로 꼬치 {i + 1}"] = at_o(cross_sk(ZX, XA, (s * SKC_[0], s * SKC_[1]), SK_X))
    st.update({f"받침 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


def movers(s):
    """자세 s = (팔 각 a(시계 +), 바퀴 시계 각 w, 폴 각, 멈춤 폴 각)"""
    a, w, ld, ls = s
    return {"바퀴": at_o(wheel_local().rotate((0.0, 0.0, -w))), "멈춤 폴": at_o(pawl_at(ls, BS)), "팔": at_o(arm_local().rotate((0.0, 0.0, -a))),
            "폴": at_o(pawl_at(ld, ARM_B - a)), "폴 꼬치": at_o(pin_sk(ARM_B - a))}


def all_solids(s):
    return {**statics(), **movers(s)}


# ═════════════════ 뽑기 오차 ═════════════════
ERR = ((0.3, 0.3), (-0.3, 0.3), (0.2, 0.3), (-0.2, 0.3), (0.0, 0.3), (0.3, 0.0), (-0.3, 0.0))


def _rob(part, of=2):
    """모든 윤곽이 한쪽으로 e 통통하고 축 사이가 d 어긋난 채(굴대 틈까지 여덟 쪽) 왕복: [(e, 축이 밀린 양, 한 왕복에 돈 각의 최소, 최대, 폴이 들린 각의 최대]. 팔이 벽에 먼저 닿는 만큼 흔들림도 줄임(통통하지 않으면 늘어남)"""
    out = []
    for e, d in ERR[part::of]:
        cut = 2 * e / ((STOP[0] + STOP[1]) / 2) / DEG
        sw, got, up = (A_LO + cut, A_HI - cut), [], -99.0
        for i in range(8):
            s = Sim(e, pol(d + 2 * CLR - 2 * min(e, 0.0), 45.0 * i), sw[0])
            s.stroke(*sw, NS)
            s.stroke(*sw[::-1], NS)
            top = s.w                                                         # 시계 쪽 끝에서 바퀴가 선 자리끼리 견줌
            for roll in (0, 1, 0, 1, 1):                                      # 되돌아올 때 바퀴가 가만히 있거나, 멈춤 폴에 걸릴 때까지 끝까지 끌려가거나
                c = s.stroke(*sw, NS)
                got.append(s.w - top)
                top = s.w
                c += s.stroke(*sw[::-1], NS, roll)
                up = max(up, max(max(q[2], q[3]) for q in c) - LAM0)
        out.append((e, d, min(got), max(got), up))
    return out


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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  fing: 들어가는 손가락 지름
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    G, E, mv = {}, {}, {}
    for nm, (gr, g, _) in bodies.items():
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), rim(g, fine)
        far = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 8.0
        mv[nm] = np.abs((np.roll(A[gr], -1) - A[gr] + math.pi) % (2 * math.pi) - math.pi) * far + np.linalg.norm(np.roll(C[gr], -1, axis=0) - C[gr], axis=1)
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
        co = [dist(at(a, k, J, np.full(len(J), half)), G[b][k]) - half for k in kc]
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
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
            continue
        near = shapely.distance(G[a], G[b])
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(mv[a] + mv[b])]), len(E[a][0]), E[a][2]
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

# ═════════════════ 손가락 끼임 ═════════════════
def pawl_strip(b):
    """폴을 위에서 본 띠"""
    return quad(b, CM - PW / 2, CM + PW / 2, T_PIN - 5.2, NOSE_T + RN)


def horn_strip(b):
    """폴 등에 솟은 뿔을 위에서 본 띠"""
    f = NOSE_T + RN + FACE
    return quad(b, CM - PW / 2 + HORN_C, CM + PW / 2, f - 9.2, f)


@lru_cache(None)
def nip_bodies(e=0.0):
    """위에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 위에서 본 윤곽, 윗면 높이). e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    ex = lambda c, a, L: put(box(-L / 2, -SKR, L / 2, SKR), a, c)             # noqa: E731
    pin = lambda b: ex(ct(b, CHK[1] + 1.0 - SK_P / 2, T_PIN), b, SK_P)        # noqa: E731
    post = unary_union([fat(circ(R2)), *(ex((s * SKC_[0], s * SKC_[1]), XA, SK_X) for s in (-1, 1))])
    pegs = unary_union([circ(SKR, (K.hole(h)[0] - O[0], K.hole(h)[1] - O[1])) for h in H_B])
    return {"바퀴": ("W", fat(circ(R_OUT, n=256)), Z_T), "팔": ("A", fat(arm_plan()), AZ1), "팔의 폴 집": ("A", fat(arm_house()), Z_WT), "코 앞 가리개": ("A", fat(hood_plan()), HOOD_Z[1]), "폴 꼬치": ("A", pin(ARM_B), ZP + SKR),
            "폴": ("A", fat(pawl_strip(ARM_B)), ZP + 5.5), "폴의 뿔": ("A", fat(horn_strip(ARM_B)), ZP + HORN), "손잡이": ("A", fat(circ(KN[0], pol(R_H, A0))), HTOP), "가운데 기둥": ("fix", post, Z_TOP),
            "멈춤 폴 집": ("fix", fat(stop_wing()), Z_WT), "멈춤 폴": ("fix", fat(pawl_strip(BS)), ZP + 5.5), "멈춤 폴의 뿔": ("fix", fat(horn_strip(BS)), ZP + HORN), "멈춤 폴 꼬치": ("fix", pin(BS), ZP + SKR),
            "앞 멈춤 벽": ("fix", fat(stop_posts()[0]), STOP_Z), "뒤 멈춤 벽": ("fix", fat(stop_posts()[1]), STOP_Z), "바퀴 울": ("fix", fat(fence_plan()), FENCE[2]), "받침 꼬치": ("fix", pegs, SK_BACK + SK_AN)}


def house_side(base=False):
    """폴 집을 폴 판의 가운데 면으로 자른 옆모습 (접평면의 t, z)"""
    g = box(T_BACK - T_WALL, Z_B if base else AZ0, T_ROOF, Z_WT).difference(box(T_BACK, AZ0 - 2.6 if base else 0.0, 9.0, Z_RF + PW / 2 + SG))
    if base:
        g = g.union(box(T_ROOF - 0.01, Z_B, -math.sqrt((R_OUT + 0.9) ** 2 - CM ** 2), AZ0 - 2.6))
    else:
        g = g.difference(Polygon([(T_BACK - T_WALL - 1.0, AZ0 - 1.0), (T_BACK - T_WALL + CHAM + 1.0, AZ0 - 1.0), (T_BACK - T_WALL - 1.0, AZ0 + CHAM + 1.0)]))
    return g


@lru_cache(None)
def side_bodies(stop, e=0.0):
    """옆에서(이를 펼친 띠에서) 본 몸들"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    teeth = Polygon([q for j in range(-7, 9) for q in ((j * SP, Z_R), (j * SP - LEAN, Z_R + HT))] + [(9 * SP, Z_R), (9 * SP, Z_SEAT), (-7 * SP, Z_SEAT)]).buffer(-0.2, 8).buffer(0.2 + ROOT_R, 16).buffer(-ROOT_R, 16)
    paw = affinity.translate(pawl_plan(), 0.0, 0.0)
    if stop:
        return {"이": ("W", fat(teeth), CM), "멈춤 폴": ("S", fat(paw), CM), "멈춤 폴 집": ("fix", fat(house_side(True)), CM)}
    return {"이": ("W", fat(teeth), CM), "폴": ("P", fat(paw), CM), "팔의 폴 집": ("A", fat(house_side()), CM), "코 앞 가리개": ("A", fat(Polygon([(HOOD_T[0], AZ0), (HOOD_T[2], AZ0), (HOOD_T[2], HOOD_Z[1]), (HOOD_T[0], HOOD_Z[0])])), CM)}


@lru_cache(None)
def pinch_paths():
    """손으로 움직일 수 있는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 볼 방향)]"""
    c, out = cycle(), []
    tr = lambda p, own: [max(R_H * abs(b[0] - a[0]), R_OUT * abs(b[1] - a[1]) if own else 0.0) * DEG for a, b in zip(p, p[1:])] + [0.0]   # noqa: E731
    fell = lambda a, b: a[2] - b[2] > 0.8 or a[3] - b[3] > 0.8                # noqa: E731
    out.append(("손잡이로 한 왕복", c[NS - 1:] + c[:NS], tr(c[NS - 1:] + c[:NS], True), (1,)))
    for nm, p in (("밀다 말고 되돌림", c[:NS]), ("되돌리다 말고 다시 당김", c[NS - 1:])):
        k = [0] + [i + 1 for i in range(len(p) - 1) if fell(p[i], p[i + 1])] + [len(p)]
        for a, b in zip(k, k[1:]):
            if b - a > 20:
                out.append((nm, p[a:b], tr(p[a:b], False), (-1,)))
    for g in (A_LO, (A_LO + A_HI) / 2, A_HI):                                 # 바퀴를 손으로 돌림(팔은 가만히)
        s = Sim()
        s.stroke(A_LO, A_HI, NS)
        s.stroke(A_HI, g, NS) if g < A_HI else None
        p, s.w = [s.state()], s.w
        for _ in range(320):
            s.w += 0.1
            s.d.settle(s.w)
            s.s.settle(s.w)
            p.append(s.state())
        k = [0] + [i + 1 for i in range(len(p) - 1) if fell(p[i], p[i + 1])] + [len(p)]
        out.append((f"팔이 {g:.1f}도일 때 바퀴를 손으로 돌림", p, [R_OUT * 0.1 * DEG] * len(p), (1,)))
        for a, b in zip(k, k[1:]):
            if b - a > 20:
                out.append((f"팔이 {g:.1f}도일 때 바퀴를 손으로 되돌림", p[a:b], [R_OUT * 0.1 * DEG] * (b - a), (-1,)))
        q = [(g, p[0][1], p[0][2] + 0.2 * i, p[0][3] + 0.2 * i) for i in range(115)]     # 두 폴을 손으로 들었다 내림(지붕에 닿을 때까지)
        out.append((f"팔이 {g:.1f}도일 때 폴을 손으로 들었다 내림", q, [LP * 0.2 * DEG] * len(q), (1, -1)))
    return out


def pinch(e=0.0, thin=False, step=0.5):
    """공통 셈. 예외 없음: 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌. 위에서 본 평면과, 두 폴이 있는 세로 평면(이를 펼친 띠)에서 저마다 셈. 돌려줌 {길: {짝: (힘, 벌어진 각, 점, 팔 각)}}"""
    out = {}
    kw = dict(fing=10.0, squeeze=7.5) if thin else {}
    go = lambda B, P_, t, dirs: pinch_ref(B, lambda gr, k: P_[k][gr], len(P_), lambda a, b: t, step=step, cyclic=False, dirs=dirs, first=False, open_max=180.0, **kw)      # noqa: E731
    for nm, ps, tr, dirs in pinch_paths():
        t, o0 = np.array(tr), (0.0, (0.0, 0.0))
        res = [go(nip_bodies(e), [dict(W=(-s[1] * DEG, (0.0, 0.0)), A=(-s[0] * DEG, (0.0, 0.0)), fix=o0) for s in ps], t, dirs)]
        w0 = round((-BS - ps[0][1]) / PIT) * PIT                              # 멈춤 폴 앞에 온 이를 띠의 가운데로
        res.append(go(side_bodies(True, e), [dict(W=(0.0, (RM * (s[1] + BS + w0) * DEG, 0.0)), S=((s[3] - LAM0) * DEG, (T_PIN, ZP)), fix=o0) for s in ps], t, dirs))
        az = lambda s: s[0] - ARM_B                                           # noqa: E731
        w0 = round((az(ps[0]) - ps[0][1]) / PIT) * PIT
        res.append(go(side_bodies(False, e), [dict(W=(0.0, (RM * (s[1] + w0 - az(ps[0])) * DEG, 0.0)), P=((s[2] - LAM0) * DEG, (T_PIN + RM * (s[0] - ps[0][0]) * DEG, ZP)),
                                                   A=(0.0, (RM * (s[0] - ps[0][0]) * DEG, 0.0))) for s in ps], t, dirs))
        for q in res:
            for k, v in q.items():
                if v["F"] > out.setdefault(nm, {}).get(k, (0.0,))[0]:
                    out[nm][k] = (v["F"], v["ang"], v["pt"], ps[v["at"][0]][0])
    return out


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
R_W, R_A, R_P = R1 + CLR, R2 + CLR, K.TURN_D / 2       # 바퀴·팔·폴 구멍 반지름
R_SEAT = R_OUT - 1.0                              # 바퀴를 받치는 둥근 턱의 바깥 반지름
FING_L, FING_NEED = 15.0, 13.2                    # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
Z_H = HTOP - FING_L / 2                           # 손가락이 미는 높이
SLANT = {"곧게": (0.0, 0.0), "바깥으로 15도": (15.0, 0.0), "안으로 15도": (-15.0, 0.0), "위로 15도": (0.0, 15.0), "아래로 15도": (0.0, -15.0)}


@lru_cache(None)
def masses():
    """속이 꽉 찬 무게(g), 무게 중심(부품 좌표), 세로 축 둘레 관성(폴은 핀 둘레)"""
    out = {}
    for nm, m in (("바퀴", wheel_local()), ("팔", arm_local()), ("폴", pawl_flat().mirror((1.0, 0.0, 0.0)))):
        t = K.to_mesh(m)
        t.density = RHO
        out[nm] = (round(float(t.volume) * RHO, 3), tuple(round(float(v), 3) for v in t.center_mass), round(float(t.moment_inertia[2, 2] + t.mass * (t.center_mass[0] ** 2 + t.center_mass[1] ** 2)), 1))      # 끝자리를 끊어 돌릴 때마다 같은 값이 나오게
    return out


def cg_arm(lam):
    """폴 무게가 코를 이 쪽으로 내리는 팔(mm)"""
    c = masses()["폴"][1]                                                     # 앉은 자세의 좌표(+x 가 시계 쪽)
    return c[0] * math.cos((lam - LAM0) * DEG) - c[1] * math.sin((lam - LAM0) * DEG)


def contact(rel, lam, dt=0.0, e=0.0):
    """코(접평면 가운데 면)와 이의 닿음: (핀에서 닿은 점까지, 폴이 받는 쪽 법선, 남은 틈). rel: 코가 있는 방위에서 바퀴 각을 뺀 것"""
    t, z = T_PIN + dt + LP * math.cos(lam * DEG), ZP + LP * math.sin(lam * DEG)
    x = RM * ((rel * DEG + math.atan2(t, RM) + PIT * DEG / 2) % (PIT * DEG) - PIT * DEG / 2)
    b = band().exterior
    p = b.interpolate(b.project(Point(x, z)))
    d = math.hypot(x - p.x, z - p.y)
    n = ((x - p.x) / d, (z - p.y) / d)
    return (LP * math.cos(lam * DEG) - n[0] * d, LP * math.sin(lam * DEG) - n[1] * d), n, d - RN - 2 * e


@lru_cache(None)
def slide_rows(dt=0.0):
    """폴이 이의 비탈을 타고 오르는 자세마다: (이 힘 1 이 폴을 드는 팔, 마찰 1 이 드는 팔, 이 힘이 바퀴를 끄는 양, 마찰의 그 양, 무게 팔)"""
    s, out = Nose(0.0, 0.0, dt), []
    s.settle(0.0)
    for i in range(1, 320):                                                   # 바퀴를 0.1도씩 밑으로 지나게 함(폴이 뒤로 가는 것과 같음)
        lam = s.lam
        s.settle(0.1 * i)
        if s.lam - lam < 0.002:
            continue
        r, n, gap = contact(-0.1 * i, s.lam, dt)
        if gap > 0.03:
            continue
        t = (n[1], -n[0]) if n[1] > 0 else (-n[1], n[0])                      # 바퀴가 +t 로 지나가므로 폴이 받는 마찰은 +t 쪽
        out.append((_x(r, n), _x(r, t), n[0], t[0], cg_arm(s.lam)))
    return tuple(out)


@lru_cache(None)
def slide_lock():
    """폴이 이를 타 넘지 못하고 버티기 시작하는 마찰 계수(축이 밀린 때까지)"""
    v = 99.0
    for dt in (0.0, 0.4, -0.4, 0.7, -0.7):
        for b, f, *_ in slide_rows(dt):
            v = min(v, 0.0 if b <= 0 else b / (R_P - f) if f < R_P else 99.0)
    return v


@lru_cache(None)
def drag(mu):
    """이를 타고 넘는 폴 하나가 바퀴를 끄는 돌림힘의 가장 큰 값"""
    best = 0.0
    for b, f, bn, bt, arm in slide_rows():
        den = b + mu * f - mu * R_P
        if den <= 0:
            return float("inf")
        best = max(best, masses()["폴"][0] * G_ACC * arm / den * abs(bn + mu * bt) * RM)
    return best


@lru_cache(None)
def drop_margin(mu):
    """폴이 제 무게로 내려오는 힘과 핀 마찰의 비(가장 나쁜 자세)"""
    return min(cg_arm(v) / (mu * R_P) for s in cycle()[::4] for v in s[2:])


def lean(mu):
    """미는 힘 1 에 폴이 바퀴를 아래로(팔을 위로) 미는 힘: 폴의 두 끝을 잇는 줄의 기울기에 핀 마찰을 더함"""
    return math.tan(-LAM0 * DEG + math.asin(min(mu * R_P / LP, 0.9)))


def wheel_f(mu, e=0.0):
    """폴이 바퀴를 미는 힘 1 에 바퀴가 받는 마찰 팔(마찰 1 에)"""
    return R_W + e + lean(mu) * R_SEAT


def arm_f(mu, e=0.0):
    """폴이 미는 힘 1 에 팔이 받는 마찰 팔(들어 올리는 힘은 가로 꼬치와 턱이 짝으로 받음)"""
    return R_A + e + lean(mu) * ((RM + HUB_W) * RING_A + (RM - RING_A) * HUB_W) / (RING_A + HUB_W)


def arm_fric(z, side, up, e=0.0):
    """손 힘 1 이 만드는 마찰 팔의 합(마찰 1 에)과 돌리는 팔. 손잡이가 위로 나와 있어 비틀려 기우는 것은 팔 아래 바퀴 가운데 통(반지름 HUB_W)과 위 가로 꼬치(RING_A)가 짝으로 버팀(구멍보다 먼저 닿음). 아래로 누르는 몫은 바퀴를 거쳐 받침 턱(R_SEAT)까지 가므로 더 먼 턱에서 미끄러진다고 봄"""
    c, s = math.cos(up * DEG), abs(math.sin(up * DEG))
    twist = math.hypot(c * (z - (AZ0 + AZ1) / 2), s * (R_H + HUB_W)) / (HUB_W + RING_A)
    return c * (R_A + e) + twist * (R_SEAT + RING_A), R_H * c * math.cos(side * DEG)


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰: 손잡이(쥔 높이와 비스듬한 쪽마다), 폴이 바퀴를 미는 동안"""
    out = {}
    for zn, z in (("손잡이 가운데", Z_H), ("손잡이 끝", HTOP)):
        for sn, (a, b) in SLANT.items():
            f, arm = arm_fric(z, a, b, 0.3)
            out[zn + " " + sn] = arm / f
    out["폴이 바퀴를 밀 때"] = next(m for m in np.arange(0.01, 9.0, 0.01) if m * wheel_f(m, 0.3) >= RM)
    return out


def on_seat():
    """받침 턱을 누르는 무게(바퀴와 그 위에 얹힌 팔, 두 폴)"""
    m = masses()
    return (m["바퀴"][0] + m["팔"][0] + 2 * m["폴"][0]) * G_ACC


def pawl_force(mu, hand=HOLD, hold=HOLD):
    """폴이 이를 미는 가장 큰 힘(바퀴 둘레 쪽): 손잡이를 hand 로 밀고 바퀴 테를 hold 까지 붙잡음(두 쪽 가운데 작은 값. 팔의 마찰은 힘을 줄이는 쪽이라 뺌: 자리마다 마찰이 다를 수 있음)"""
    return min(hand * R_H / R_BT, (hold * (R_OUT + mu * R_W) + mu * on_seat() * R_SEAT) / max(R_BT - mu * wheel_f(mu), 1.0))


@lru_cache(None)
def hand_need(mu, z, side=0.0, up=0.0, load=1.0):
    """바퀴 테에 load 뉴턴 짐을 단 채 천천히 당기는 손 힘(멈춤 폴을 넘기는 힘, 모든 마찰, 무게까지)"""
    f, arm = arm_fric(z, side, up)
    w = {k: v[0] * G_ACC for k, v in masses().items()}
    p = (load * (R_OUT + mu * R_W) + mu * on_seat() * R_SEAT + drag(mu)) / (RM - mu * wheel_f(mu))
    return (p * (RM + mu * arm_f(mu)) + mu * (w["팔"] + w["폴"]) * 2 * RING_A) / (arm - mu * f) if arm > mu * f else float("inf")


def drawn_in():
    """이의 곧은 면이 미는 힘이 폴을 이골 쪽으로 끌어들이는 각(도)"""
    return math.degrees(math.atan2(LEAN, HT)) - LAM0


# ═════════════════ 빠르게 흔들 때(시간 흉내) ═════════════════
def fast_sim(rps, mu, slam, n=4, dt=5e-4, roll=0):
    """팔을 1초에 rps 번 왕복(slam: 고른 빠르기로 가다 끝에서 갑자기 되돌아옴): 두 폴은 무게로 떨어지고(핀 마찰과 핀이 휘두르는 관성을 뺌), 바퀴는 제 힘으로 더 돌다 받침 턱의 마찰로 멈춤. roll: 되돌아오는 폴에 바퀴가 멈춤 폴까지 끌려감. 돌려줌: 왕복마다 돈 각(시계 쪽 끝을 지난 뒤 바퀴가 가장 앞선 자리끼리)"""
    Ip, (mp, cp, _), (mw, _, Iw) = masses()["폴"][2], masses()["폴"], masses()["바퀴"]
    s = Sim()
    s.stroke(A_LO, A_HI, NS)
    s.stroke(A_HI, A_LO, NS, roll)
    A, N, w0 = SW / 2, int(round(1.0 / rps / dt)), 2 * math.pi * rps
    gg = lambda t: A_LO + 2 * A * (1 - abs(1 - 2 * (t % 1.0))) if slam else (A_LO + A_HI) / 2 - A * math.cos(2 * math.pi * t)      # noqa: E731
    ma = masses()["팔"][0] + mp                                               # 바퀴 위에 얹힌 팔의 무게: 받침 턱을 더 누르고, 팔이 멈추거나 되돌아가면 바퀴 윗면도 붙잡음
    tb, vw, v, tops, top, past = mu * 9810.0 * ((mw + ma) * (R_SEAT - 4.0) + ma * (HUB_W + R_W) / 2) / Iw, 0.0, [0.0, 0.0], [], s.w, [s.w] * 10
    for i in range(1, n * N + 1):
        a, r0 = gg(i / N), s.w
        if vw > 0:                                                            # 바퀴가 제 힘으로 더 돎
            vw = max(0.0, vw - tb * dt)
            s.w += vw * dt / DEG
        want = []
        for j, q in enumerate((s.d, s.s)):
            al = 0.0 if slam or j else A * DEG * w0 * w0 * math.cos(2 * math.pi * i / N) * RM      # 폴 핀의 빨라짐(+t 쪽)
            tq = mp * (9810.0 * cg_arm(q.lam) - al * (cp[1] * math.cos((q.lam - LAM0) * DEG) + cp[0] * math.sin((q.lam - LAM0) * DEG)))
            fr = mu * R_P * mp * math.hypot(9810.0, al)
            v[j] += (tq - (fr if v[j] >= 0 else -fr)) / Ip * dt
            want.append((q.lam, q.lam - v[j] * dt / DEG))
        s.w0 = s.w
        s.step(a, roll if vw <= 0 else 0)                                     # step 은 닿는 데까지 내려앉힘
        for j, q in enumerate((s.d, s.s)):
            lam, w_ = want[j]
            if q.lam < min(w_, lam) and not q.hit(s.w, min(w_, lam)):         # 아직 떨어지는 중
                q.lam = min(w_, lam)
            else:
                v[j] = 0.0
        if s.w > r0 + vw * dt / DEG + 1e-9:
            vw = max(vw, (s.w - past[-10]) * DEG / (10 * dt))                # 0.005초 동안의 고른 빠르기
        past.append(s.w)
        top = max(top, s.w)
        if i % N == 0:
            tops.append(top)
    return [b - a for a, b in zip(tops, tops[1:])]


def fast_table():
    return {(mu, sl, roll): fast_sim(2.0, mu, sl, roll=roll) for mu in (0.2, 0.5, 0.77) for sl in (False, True) for roll in (0, 1)}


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


def drilled(r, b):
    """가로 꼬치 구멍이 지나는 높이의 단면 계수(약한 쪽)"""
    q = circ(r).difference(circ(b)).difference(box(-99, -K.FIT_D / 2, 99, K.FIT_D / 2))
    if r - b > 2 * WALL:
        q = q.difference(q.buffer(-WALL))
    c = [zmod_axis(q, a) for a in (0.0, 90.0)]
    return min(c), q.area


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

def sect(x):
    """폴 옆모습을 x 에서 세로로 자른 높이와 가운데(핀이 원점)"""
    g = pawl_plan().intersection(LineString([(x, -30.0), (x, 30.0)]))
    return g.length, g.centroid.y


@lru_cache(None)
def pawl_rows(fp):
    """폴 몸통: 코를 옆으로(두 볼의 앞 끝, 안쪽 볼은 바퀴 자리 때문에 더 뒤에서 받침), 위로 들어 지붕에 걸릴 때, 이를 미는 힘"""
    xn, yn = TP, Z_R + SEAT_Z - ZP
    xs = np.arange(5.0, 27.0, 0.5)
    h = {x: sect(x) for x in xs}
    side = max(HOLD * (xn - x) / slab(h[x][0], PW, WALL, SKIN) for x in xs if x >= TP - 28.0)
    up = max(HOLD * (xn - x) / slab(PW, h[x][0], SKIN, WALL) for x in xs if x >= T_ROOF - T_PIN)
    p, ln = fp / math.cos(LAM0 * DEG), math.hypot(xn, yn)
    push = max(p * abs(h[x][1] * xn - x * yn) / ln / slab(PW, h[x][0], SKIN, WALL) + p / (2 * SKIN * h[x][0] + 2 * WALL * (PW - 2 * SKIN)) for x in xs if x >= T_ROOF - T_PIN)
    return side, up, push


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    fp = max(pawl_force(m) for m in (0.0, 0.2, 0.3, 0.5))
    a = math.atan2(LEAN, HT)
    fd = (fp, fp * math.tan(a))                                               # 이의 곧은 면을 미는 힘
    n0 = np.array([SEAT[0], Z_R + SEAT_Z])
    pt = n0 + RN * np.array([math.cos(a), math.sin(a)])
    tooth = _fem(band().intersection(box(-1.5 * SP, Z_R - 5.0, 2.0 * SP, 30.0)), lambda x, y: y < Z_R - 4.5, tuple(pt + 0.25 * np.array([math.cos(a), math.sin(a)])), fd, BITE[1] - BITE[0])
    pn = (TP + RN * math.cos(a) - 0.25, Z_R + SEAT_Z - ZP + RN * math.sin(a))
    nose = _fem(pawl_plan().intersection(box(20.0, -14.0, 40.0, 10.0)), lambda x, y: x < 21.0, pn, (-fd[0], -fd[1]), BITE[1] - BITE[0])
    side, up, push = pawl_rows(fp)
    q2 = circ(R2).difference(unary_union([put(box(-99, -K.FIT_D / 2, 99, K.FIT_D / 2), 0.0, (0.0, s * SK_Y)) for s in (-1, 1)]))
    q2 = q2.difference(q2.buffer(-WALL))
    nu = HOLD * (R_H + HUB_W) / (SK_Y + HUB_W)                                # 손잡이를 위로: 가까운 가로 꼬치 하나가 받는 힘(바퀴 가운데 통의 먼 끝을 축으로)
    nd = HOLD * (R_H - HUB_W) / (SK_Y + HUB_W)                                # 아래로: 반대쪽 꼬치
    ns = HOLD * (HTOP - (AZ0 + AZ1) / 2) / (HUB_W + RING_A)                   # 손잡이 끝을 옆으로: 꼬치 끝
    m0 = HOLD * (R_H + 5.0)                                                   # 기둥이 받는 비트는 힘
    fo, wt = HOLD * (-T_FRONT - T_PIN + 5.2) / (T_FRONT - T_PIN + 5.2), CHK[1] - CM - PW / 2 - SG
    fi, ti = HOLD * (5.2 + TP) / (5.2 + T_CUT - T_PIN), CM - PW / 2 - SG - math.sqrt((R_OUT + 0.9) ** 2 - (T_CUT - 2.0) ** 2)
    stop = HOLD * R_H / STOP[0]
    lift = HOLD * TP / (T_ROOF - T_PIN)                                                    # 폴 코를 위로 들어 지붕에 걸릴 때 지붕이 받는 힘. 꼬치는 이것에서 드는 힘을 뺀 만큼을 받음(지렛대의 두 받침)
    plate = 1 - ((Z_B - 2 * SKIN) / Z_B) ** 3
    return [
        ("손잡이 뿌리(옆으로)", kt * HOLD * (Z_H - AZ1) / tube(KN[0], H_BORE), LIM_X),
        ("손잡이 가는 곳", kt * HOLD * (Z_H - AZ1 - 13.0) / tube(KN[1], H_BORE), LIM_X),
        ("팔(손잡이를 위나 아래로)", HOLD * (R_H - RING_A) / slab(2 * WAIST, AZ1 - AZ0), LIM_P),
        ("팔(멈춤 벽에 닿은 채 옆으로)", kt * stop * (STOP[0] - HUB_W) / slab(AZ1 - AZ0, 2 * WAIST, SKIN, WALL), LIM_P),
        ("팔의 비틀림(전단을 당김으로 고침)", math.sqrt(3) * HOLD * (Z_H - (AZ0 + AZ1) / 2) / (2 * (2 * WAIST - WALL) * (AZ1 - AZ0 - SKIN) * SKIN), LIM_P),
        ("멈춤 벽 뿌리", kt * stop * ((AZ0 + STOP_Z) / 2 - Z_B) / slab(STOP[1] - STOP[0], 15.0, WALL, WALL), LIM_X),
        ("가운데 기둥 뿌리(손잡이를 위로)", kt * (m0 + HOLD * (Z_H - Z_B)) / tube(R1, 0.0), LIM_X),
        ("가운데 기둥 위쪽의 턱", kt * (nu * SK_Y + HOLD * (Z_H - AZ0)) / tube(R2, 0.0), LIM_X),
        ("가운데 기둥의 가로 꼬치 구멍 자리(손잡이를 위로)", nu / q2.area + nu * SK_Y / min(zmod_axis(q2, 0.0), zmod_axis(q2, 90.0)), LIM_X),
        ("가로 꼬치(손잡이를 위로, 아래로, 끝을 옆으로)", max(nu / 2, nd / 2, ns) * (R2 + CLR - math.sqrt(R2 ** 2 - SK_Y ** 2) + 0.75) / skw, LIM_SK),
        ("받침판(손잡이를 위로, 가운데 기둥 둘레)", 6 * m0 / (math.pi * R1) / Z_B ** 2 / plate, LIM_P),
        ("폴 몸통(코를 옆으로)", side, LIM_P),
        ("폴 몸통(코를 위로 들어 지붕에 걸림)", up, LIM_P),
        ("폴 몸통(이를 미는 힘)", push, LIM_P),
        ("폴 코(유한 요소)", nose, LIM_P),
        ("바퀴 이(유한 요소)", tooth, LIM_P),
        ("폴 꼬치(이를 미는 힘)", fp / 2 * (SG + PW / 4) / skw, LIM_SK),
        ("폴 꼬치(코를 위로)", (lift - HOLD) / 2 * (SG + PW / 4) / skw, LIM_SK),
        ("폴 집 지붕(코를 위로)", lift / 2 * 2.5 * 6 / ((T_ROOF - T_BACK + T_WALL) * (Z_WT - Z_RF - PW / 2 - SG) ** 2), LIM_P),
        ("폴 집 바깥 볼(코를 바깥으로)", fo * (T_FRONT - T_ROOF) / slab(Z_WT - AZ0, wt, SKIN, WALL), LIM_P),
        ("멈춤 폴 집 안쪽 볼(코를 안으로)", 6 * fi * 2.0 / (15.0 * ti ** 2), LIM_P),
        ("멈춤 폴 집 뿌리(바퀴를 거꾸로)", kt * HOLD * R_OUT / RM * (ZP - Z_B) / slab(T_FRONT - T_BACK, CHK[1] - CM - PW / 2 - SG + 4.0, WALL, WALL), LIM_X),
        ("코 앞 가리개의 살(끝을 옆으로)", HOLD * (HOOD_T[1] - HOOD_T[0]) / slab(HOOD_Z[0] - AZ0, FIN[1] - FIN[0]), LIM_P),
        ("코 앞 가리개의 앞 막대(끝을 앞뒤로)", HOLD * (FIN[1] - CM + PW / 2 + SG) / slab(HOOD_Z[0] - AZ0, HOOD_T[2] - HOOD_T[1]), LIM_P),
        ("코 앞 가리개의 앞 막대(끝을 위아래로)", HOLD * (FIN[1] - CM + PW / 2 + SG) / slab(HOOD_T[2] - HOOD_T[1], HOOD_Z[0] - AZ0, SKIN, WALL), LIM_P),
        ("폴의 뿔(끝을 앞뒤로)", HOLD * (HORN - 4.5) / slab(PW - HORN_C, 4.0, WALL, WALL), LIM_P),
        ("바퀴 울 뿌리(윗면을 옆으로, 높이의 두 배와 손가락 폭 10 만큼이 버팀)", kt * HOLD * (FENCE[2] - Z_B) / slab(2 * (FENCE[2] - Z_B) + 10.0, FENCE[1] - FENCE[0], WALL, WALL), LIM_X),
        ("바퀴 바닥(테를 옆으로)", kt * HOLD * (Z_T - Z_FL) * (R_OUT - R_IN) / (R_OUT - R_IN) / (math.pi * R_IN / 2 * (Z_FL - Z_SEAT) ** 2 / 6) , LIM_P),
    ]


# ═════════════════ 입체로 확인 ═════════════════
ASM, DRAW = 2 * NS - 1, NS + 75                    # 조립할 때(팔이 뒤쪽 벽에 닿음)와 그림의 자세(되돌아오는 길, 폴이 이의 비탈을 타고 오름)


def _over(part, of=2):
    """모든 부품·꼬치·뒤판 쌍의 겹침: (최대, 어디, 자세 수, 바퀴를 1.5도 되돌렸을 때 폴이 파고드는 부피의 최솟값(미는 자세만), 멈춤 폴에 걸릴 때까지 끌려간 바퀴를 1도 더 되돌렸을 때의 부피)"""
    c, r, st = cycle(), cycle(1), statics()
    idx = sorted({*range(0, 2 * NS, 9), 0, NS - 1, NS, 2 * NS - 1})[part::of]
    worst, who, bite = 0.0, "", 1e9
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b])
            if v > worst:
                worst, who = v, f"{a}~{b}"
    for i, cy in [(i, c) for i in idx] + [(i, r) for i in idx[::3]]:
        m = movers(cy[i])
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(팔 {cy[i][0]:.1f}도)"
        if i < NS and cy is c and cy[i][1] > c[0][1] + 0.1:                   # 폴이 바퀴를 밀고 있는 자세
            bite = min(bite, hit(m["폴"], at_o(wheel_local().rotate((0.0, 0.0, -(cy[i][1] - 1.5))))))
    s = min(r[NS:], key=lambda q: q[1])
    return worst, who, len(idx) + len(idx[::3]), bite, hit(movers(s)["멈춤 폴"], at_o(wheel_local().rotate((0.0, 0.0, -(s[1] - 1.0)))))


def over_0():
    return _over(0)


def over_1():
    return _over(1)


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


@lru_cache(None)
def keep_report():
    """위로 들 때 부품마다 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, out = statics(), {}
    for i in (0, NS // 2, NS - 1, NS + 90):
        d = movers(cycle()[i])
        for nm, oth in (("바퀴", [d["팔"]]), ("팔", [st["가로 꼬치 1"], st["가로 꼬치 2"]]), ("폴", [d["폴 꼬치"]]), ("멈춤 폴", [st["멈춤 폴 꼬치"]]), ("폴 꼬치", [d["팔"]])):
            z, v = _first(d[nm], oth)
            a, b = out.get(nm, (0.0, 1e9))
            out[nm] = (max(a, z), min(b, v))
    for nm in ("멈춤 폴 꼬치", "가로 꼬치 1", "가로 꼬치 2"):
        out[nm] = _first(st[nm], [st["받침판"]])
    return out


def tilt_solid(m, th, az, z):
    return m.translate((0.0, 0.0, -z)).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az)).translate((0.0, 0.0, z))


TILT = {"바퀴": (AX_ + 0.02) / (R_SEAT + HUB_W) / DEG, "팔": AX_ / (HUB_W + RING_A) / DEG}


@lru_cache(None)
def tilt_gaps():
    """바퀴와 팔을 위아래 틈만큼 여덟 방향으로 저마다 기울였을 때 서로 맞닿는 자리(가운데 통, 받침 턱, 멈춤 벽) 말고 가장 가까운 거리와 짝, 폴과 이가 맞닿는 폭의 최소(두 구멍과 폴 옆 틈, 기운 양을 뺌)"""
    best = (9e9, "")
    top = base_local().trim_by_plane((0.0, 0.0, 1.0), Z_SEAT + 0.05) - _cyl(R1 + 0.5, 0.0, 70.0)
    for i in (0, 60, NS // 2, NS - 1):
        a, w = cycle()[i][:2]
        wh, ar = wheel_local().rotate((0.0, 0.0, -w)) - _cyl(HUB_W + 0.6, 0.0, 70.0), arm_local().rotate((0.0, 0.0, -a)) - _cyl(HUB_W + 0.6, 0.0, 70.0)
        rest = top if 0 < i < NS - 1 else top.trim_by_plane((0.0, 0.0, 1.0), 0.0) - at_c(unary_union(stop_posts()))
        W = [tilt_solid(wh, TILT["바퀴"], az, Z_SEAT) for az in range(0, 360, 45)]
        A = [tilt_solid(ar, TILT["팔"], az, AZ0) for az in range(0, 360, 45)]
        for nm, v in [("바퀴~받침판", min(float(q.min_gap(rest, 6.0)) for q in W)), ("팔~받침판", min(float(q.min_gap(rest, 6.0)) for q in A)), ("팔~바퀴", min(float(p.min_gap(q, 6.0)) for p in W for q in A))]:
            if v < best[0]:
                best = (v, nm)
    play = 2 * CLR + SG + (ZP - Z_R) * math.sin((TILT["바퀴"] + TILT["팔"]) * DEG)
    return best, BITE[1] - BITE[0] - play


def at_c(g):
    return K.prism(g.buffer(0.3), Z_SEAT, 40.0)


@lru_cache(None)
def room():
    """같은 높이에서 서로 스치는 짝의 틈(한 왕복의 최소): 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    out, c = {}, cycle() + cycle(1)
    put_ = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), float(v)))   # noqa: E731
    put_("바퀴와 멈춤 폴 집", circ(R_OUT, n=256).distance(stop_wing()))
    put_("바퀴와 울", circ(R_OUT, n=256).distance(fence_plan()))
    arm = unary_union([arm_plan(), arm_house(), pawl_strip(ARM_B)])
    fix = unary_union([stop_wing(), pawl_strip(BS)])
    body = pawl_plan().difference(circ(5.0, (TP, Z_R + SEAT_Z - ZP)))         # 이에 닿는 코 끝은 뺌
    paw = lambda lam: affinity.translate(affinity.rotate(body, lam - LAM0, origin=(0, 0)), T_PIN, ZP)      # noqa: E731
    for s in c[::6]:
        put_("팔과 멈춤 폴 집", affinity.rotate(arm, -s[0], origin=(0, 0)).distance(fix))
        for nm, az, lam, h in (("폴", s[0] - ARM_B, s[2], house_side()), ("멈춤 폴", -BS, s[3], house_side(True))):
            x = ((az - s[1] + PIT / 2) % PIT - PIT / 2) * DEG * RM
            put_(nm + "의 몸통과 이끝", paw(lam).distance(affinity.translate(band(), -x, 0.0)))
            put_(nm + "과 그 집", paw(lam).distance(h))
    return out


@lru_cache(None)
def reach():
    """실제 입체에 지름 7.5 공(눌린 가는 손가락 끝. 더 굵은 손가락은 이 공이 간 데까지만 감)을 바깥에서 굴려 넣어 봄(n225 의 셈): 팔의 폴이 이를 무는 자리(코 가운데 둘레 4 mm, 코와 이가 겹치는 폭만큼)에 공이 다가간 가장 가까운 거리와 자세 수. 축에서 먼 쪽(c)으로 켜켜이 잘라 봄"""
    r, near, n = 3.75, 99.0, 0
    ends = [CM - PW / 2, CM + PW / 2, R_IN, R_OUT, *CHK, *FIN, FENCE[0], FENCE[1], CM - PW / 2 - SG, CM + PW / 2 + SG]
    zc = np.array(sorted({*np.arange(12.0, 60.0, 0.75)} | {v + q for v in ends for q in (0.01, -0.01)}))
    for i in (0, 30, 60, 90, 120, 200, NS - 1, NS + 70, NS + 100, NS + 130, NS + 150, NS + 200):
        s = cycle()[i]
        (n0, n1), (q0, q1) = cw(ARM_B - s[0])
        T = np.array([[q0, q1, 0.0, 0.0], [0.0, 0.0, 1.0, 0.0], [n0, n1, 0.0, 0.0]])      # (접평면의 t, 위, 축에서 c)
        d = [m.translate((-O[0], -O[1], 0.0)).transform(T) for m in all_solids(s).values()]
        nose = Point(T_PIN + LP * math.cos(s[2] * DEG), ZP + LP * math.sin(s[2] * DEG))
        win = nose.buffer(45.0)
        lay = [unary_union([K.D.man_slice(m, float(z)).intersection(win) for m in d if m.bounding_box()[2] <= z <= m.bounding_box()[5]]).buffer(0).simplify(0.02) for z in zc]
        free = []
        for a, z in enumerate(zc):
            fat = unary_union([lay[b].buffer(math.sqrt(max((r - 0.03) ** 2 - (zc[b] - z) ** 2, 0.0)), 8) for b in range(len(zc)) if abs(zc[b] - z) < r - 0.03 and not lay[b].is_empty])
            g = win.difference(fat)
            free.append([q for q in getattr(g, "geoms", [g]) if not q.is_empty and q.area > 1e-4])
        go = [(a, b) for a, x in enumerate(free) for b, g in enumerate(x) if a == len(zc) - 1 or g.intersects(win.boundary)]
        got = set(go)
        while go:
            a, b = go.pop()
            for a2 in (a - 1, a + 1):
                for b2, g in enumerate(free[a2]) if 0 <= a2 < len(zc) else ():
                    if (a2, b2) not in got and g.intersects(free[a][b]):
                        got.add((a2, b2))
                        go.append((a2, b2))
        for a, b in got:
            h = max(BITE[0] - zc[a], zc[a] - BITE[1], 0.0)
            near = min(near, math.hypot(max(free[a][b].distance(nose) - 4.0, 0.0), h) - r)
        n += 1
    return near, n


@lru_cache(None)
def seen():
    """폴이 이를 무는 자리(코가 이의 곧은 면에 닿는 점 둘레 6 mm 원)가 다른 것에 안 가린 몫: (위에서 곧게 볼 때, 앞쪽에서 35도 비스듬히 내려다볼 때, 위에서 볼 때 폴 자신의 등까지 가린 것으로 친 참고 값) 한 왕복의 최소. 앞의 둘은 n225·n232 처럼 폴 자신은 가리는 것으로 안 침. 비스듬히 볼 때는 폴의 바깥 옆면을 봄"""
    out = [1.0, 1.0, 1.0]
    for i in range(0, 2 * NS, 50):
        s = cycle()[i]
        b, t = ARM_B - s[0], T_PIN + LP * math.cos(s[2] * DEG) + RN * HT / math.hypot(HT, LEAN)
        d = {k: m.translate((-O[0], -O[1], 0.0)) for k, m in all_solids(s).items()}
        p = ct(b, CM, t)
        cyl = _cyl(6.0, Z_T + 0.05, 80.0, *p, 64)
        for j, skip in ((0, ("바퀴", "폴")), (2, ("바퀴",))):
            out[j] = min(out[j], 1 - unary_union([K.D.man_plan(cyl ^ m) for k, m in d.items() if k not in skip]).area / (36 * math.pi))
        p = ct(b, CM + PW / 2 + 0.05, t)
        cyl = _cyl(6.0, 0.0, 150.0, n=64)
        to = (-p[0], -p[1], -(ZP + LP * math.sin(s[2] * DEG)))
        out[1] = min(out[1], 1 - unary_union([K.D.man_plan(cyl ^ m.translate(to).rotate((-55.0, 0.0, 0.0))) for k, m in d.items() if k not in ("바퀴", "폴")]).area / (36 * math.pi))
    return tuple(out)


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리"""
    best, who = 99.0, ""
    for i in range(0, 2 * NS, 40):
        s = cycle()[i]
        q = pol(R_H, A0 - s[0], O)
        for a in range(0, 360, 45):
            fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN[1] + FING_D / 2, a, q), 32)
            for k, m in all_solids(s).items():
                if k == "팔":                                                 # 팔 판 위로 솟은 폴 집까지 봄
                    m = m.trim_by_plane((0.0, 0.0, 1.0), AZ2 + 0.01) - _cyl(KN[0] + 0.1, AZ1, 70.0, *q, 64)
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who


OVER = ((0.0, 0.0, 19.0), (1.0, 0.25, 21.0), (1.5, 0.25, 22.0), (2.0, 0.0, 23.0), (7.0, 0.0, 23.0), (9.5, 1.25, 23.0), (10.0, 1.75, 23.0), (13.0, 3.25, 23.0), (13.5, 4.25, 23.0), (14.0, 5.25, 23.0), (14.5, 8.0, 23.0))      # 팔의 폴을 뺄 때 지나는 자리(앞으로, 위로, 코를 든 각). 끼울 때는 거꾸로


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    s = cycle()[ASM]
    st, mv, out = statics(), movers(s), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    up, cur = (0.0, 0.0, 1.0), [st["뒤판"]]

    def pawl_over(nm, b, lam, pin, oth):
        """코를 든 폴을 가리개 위로 비스듬히 내려, 구멍 쪽부터 지붕 밑으로 밀어 넣고, 코를 내리고, 바깥에서 꼬치를 꽂음"""
        n, q = cw(b)
        keys = [(0.0, 0.0, lam - LAM0), *OVER, (OVER[-1][0] + 35.0, OVER[-1][1] + 35.0, OVER[-1][2])]
        v = 0.0
        for p0, p1 in zip(keys, keys[1:]):
            k = max(1, math.ceil(max(abs(y - x) for x, y in zip(p0, p1))))
            for j in range(k + 1):
                x, z, a = (u + (w - u) * j / k for u, w in zip(p0, p1))
                v = max(v, most(at_o(pawl_at(LAM0 + a, b)).translate((q[0] * x, q[1] * x, z)), oth))
        out.append((nm, v))
        out.append((nm + " 꼬치", slide(pin, oth + [at_o(pawl_at(lam, b))], (*n, 0.0), 30.0, 1.0)))

    def pawl_in(nm, b, lam, pin, oth):
        """코를 든 폴을 집 앞쪽 바퀴 위로 내리고, 굴로 30 mm 밀어 넣고(이때 앞 끝은 굴 밖에서 출발), 코를 내리고, 바깥에서 꼬치를 꽂음"""
        n, q = cw(b)
        hi = at_o(pawl_at(LAM0 + 9.0, b))
        out_ = hi.translate((q[0] * 30.0, q[1] * 30.0, 0.0))
        v = max(slide(out_, oth, (0.0, 0.0, 1.0), 40.0, 1.0), slide(hi, oth, (*q, 0.0), 30.0, 1.0), max(most(at_o(pawl_at(x, b)), oth) for x in np.linspace(lam, LAM0 + 9.0, 10)))
        out.append((nm, v))
        out.append((nm + " 꼬치", slide(pin, oth + [at_o(pawl_at(lam, b))], (*n, 0.0), 30.0, 1.0)))
    for nm, m, L_ in [("받침판", st["받침판"], 30.0), *((f"받침 꼬치 {h}", st[f"받침 꼬치 {h}"], 20.0) for h in H_B), ("바퀴", mv["바퀴"], 50.0)]:
        out.append((nm, slide(m, cur, up, L_, 1.0)))
        cur.append(m)
    pawl_in("멈춤 폴", BS, s[3], st["멈춤 폴 꼬치"], cur)
    cur += [mv["멈춤 폴"], st["멈춤 폴 꼬치"]]
    out.append(("팔", slide(mv["팔"], cur, up, 40.0, 1.0)))
    cur.append(mv["팔"])
    d = (math.cos(XA * DEG), math.sin(XA * DEG), 0.0)
    for k in ("가로 꼬치 1", "가로 꼬치 2"):
        out.append((k, slide(st[k], cur, d, 50.0, 1.0)))
        cur.append(st[k])
    pawl_over("폴", ARM_B - s[0], s[2], mv["폴 꼬치"], cur)
    return out


@lru_cache(None)
def lost_motion():
    """되돌리기 끝에서 다시 당길 때 바퀴가 돌기 시작할 때까지의 팔 각, 폴이 다음 이에 내려앉는 팔 각, 거기서 입체 확인(그 자리의 겹침, 바퀴를 붙잡고 1도 더 갔을 때)"""
    c = cycle()
    k = next(i for i in range(1, NS) if c[i][1] - c[0][1] > 0.05)
    s = c[k - 1]
    drop = next(b[0] for a, b in zip(c[NS:], c[NS + 1:]) if a[2] - b[2] > 0.8)
    w = movers(s)["바퀴"]
    return s[0] - A_LO, drop, hit(movers(s)["폴"], w), hit(at_o(pawl_at(s[2], ARM_B - s[0] - 1.0)), w)


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 위로·옆으로·비스듬히(26 방향) 손잡이 끝, 바퀴 테(24곳), 두 폴의 코, 두 폴 집 꼭대기에 걸릴 때 받침 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    g3 = (A_LO, (A_LO + A_HI) / 2, A_HI)
    pts = {"손잡이 끝": [(*pol(R_H, A0 - g), HTOP) for g in g3], "바퀴 테": [(*pol(R_OUT, 15.0 * k), Z_T) for k in range(24)],
           "폴의 코": [(*ct(b, CM, 0.0), Z_T) for b in [ARM_B - g for g in g3] + [BS]], "폴 집": [(*ct(b, CHK[1], T_PIN), Z_WT) for b in [ARM_B - g for g in g3] + [BS]]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([(p[0], p[1], p[2])]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_local()))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))
pawl_make = lru_cache(None)(lambda: _flat(pawl_flat()))

PARTS = [
    dict(file="237-base.stl", label="받침판(가운데 기둥, 멈춤 벽 둘, 폴 집이 한 몸)", count=1, make=base_make, pose="평평한 밑면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="237-wheel.stl", label="왕관 바퀴(톱니 24개가 위로 솟아 있어요)", count=1, make=wheel_make, pose="평평한 밑면을 바닥에 놓고 톱니가 위로 오게 뽑아요(서포트 없이)"),
    dict(file="237-arm.stl", label="팔(손잡이와 폴 집이 한 몸)", count=1, make=arm_make, pose="평평한 밑면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="237-pawl.stl", label="폴(똑같은 것 두 개)", count=2, make=pawl_make, pose="넓은 옆면을 바닥에 놓고 눕혀 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_X, count=2, use="가로 꼬치(가운데 기둥을 가로질러 팔과 바퀴가 위로 못 나오게 막아요)", at=["가운데 기둥"] * 2),
    dict(len=SK_P, count=2, use="폴 꼬치(폴이 이 꼬치에 매달려 오르내려요)", at=["받침판의 폴 집", "팔의 폴 집"]),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = ", ".join(f"{s_['len']} mm {s_['count']}개" for s_ in SKEWERS)
LOST_MM = 15                                      # 당기기 시작해 바퀴가 돌 때까지 손잡이가 헛가는 거리(검사에서 입체로 잼)

GUIDE = dict(
    principle="톱니가 바퀴의 위쪽 가장자리에 왕관처럼 솟아 있어요. 그래서 왕관 래칫이라고 해요. 래칫은 한쪽으로만 돌게 하는 장치예요. "
              "팔(흔드는 막대) 밑에는 폴이 달려 있어요. 폴은 톱니를 한쪽으로만 미는 갈고리예요. "
              "손잡이를 몸 쪽으로 당기면 폴의 코가 톱니의 가파른 면을 밀어요. 그래서 바퀴가 위에서 볼 때 시계 방향으로 돌아요. "
              "손잡이를 반대로 밀면 폴은 톱니의 비스듬한 면을 타고 넘어가요. 이때 바퀴는 멈춰 있어요. 톱니 하나를 넘으면 폴은 제 무게로 다음 톱니 사이에 툭 떨어져요. "
              "한 번 왕복할 때마다 바퀴는 톱니 하나만큼 돌아요. 톱니가 24개라서 24번 왕복하면 한 바퀴예요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"뒤판을 바닥판에서 위로 빼요. 구멍판 앞면이 위를 보게 평평한 책상에 눕혀요. 이번에는 바닥판을 쓰지 않아요. 폴이 제 무게로 내려앉아야 하기 때문이에요. 입체 그림에는 뒤판이 서 있지만 실제로는 눕혀 놓고 해요. 받침판을 뒤판 위에 놓아요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 꼬치 끝이 책상에 닿을 때까지 눌러요.",
        "왕관 바퀴를 톱니가 위로 오게 들고 가운데 기둥에 끼워요. 끝까지 내리고 손으로 돌려 보세요. 부드럽게 돌아야 해요.",
        f"받침판에 솟은 작은 집이 폴 집이에요. 폴 하나를 코가 아래로 가게 들고 바퀴 위에서 이 집의 트인 쪽으로 밀어 넣어요. 폴의 구멍이 집의 옆 구멍과 맞으면 {SK_P} mm 꼬치를 바깥에서 끝까지 밀어 넣어요. 코를 톱니 사이에 내려놓아요. 이것이 멈춤 폴이에요. 바퀴가 거꾸로 못 돌게 막아요.",
        f"팔을 손잡이가 위로 오게 들고 가운데 기둥에 끼워요. 팔은 두 멈춤 벽 사이에 와요. {SK_X} mm 꼬치 두 개를 기둥 위쪽의 두 구멍에 나란히 밀어 넣어요. 양쪽으로 똑같이 나오게 해요. 이제 팔과 바퀴가 위로 못 빠져요.",
        f"팔을 뒤쪽 벽에 닿을 때까지 밀어 놓아요. 팔의 폴 집 앞에는 코를 둘러싼 가리개가 있어요. 남은 폴의 코를 위로 들어 비스듬히 기울여요. 그대로 가리개 위로 넘겨 구멍 쪽부터 폴 집에 밀어 넣고 코를 내려요. 남은 {SK_P} mm 꼬치를 바깥에서 끝까지 밀어 넣어요. 두 폴의 코를 손으로 살짝 들었다 놓아 보세요. 제 무게로 툭 떨어지면 잘 된 거예요.",
        "손잡이를 두 손가락으로 쥐고 팔이 벽에 닿을 때까지 몸 쪽으로 천천히 당겨요. 바퀴가 톱니 하나만큼 돌아요. 이제 뒤쪽 벽에 닿을 때까지 밀어요. 폴만 톱니를 타고 넘고 바퀴는 멈춰 있어요. "
        f"다시 당기기 시작하면 처음 {LOST_MM} mm쯤은 손잡이가 헛가요. 폴의 코가 톱니에 닿으러 가는 거리예요. 1초에 두 번보다 빠르게 흔들지 않아요. 톱니와 폴 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["눈을 책상 가까이 낮추고 앞쪽에서 폴의 코를 보며 천천히 밀어 보세요. 코는 언제 가장 높이 올라가고, 언제 툭 떨어지나요?",
         "손잡이를 절반만 흔들면 바퀴는 어떻게 될까요? 톱니 하나를 다 넘지 못하면 바퀴가 도는지 살펴보세요.",
         "책의 그림에서는 팔이 뒤쪽으로 뻗어 있어요. 여기서는 왜 앞쪽에 두었을까요? 폴이 어디에서 잘 보이는지 생각해 보세요."],
    simplify=[
        f"바퀴의 크기와 톱니의 모양은 모델(책의 기계를 본뜬 3D 설계)을 1.6배로 키운 것이에요. 톱니 24개, 가파른 면이 20도 기운 것도 그대로예요. 톱니의 폭은 {R_OUT - R_IN0:.1f} mm에서 {R_OUT - R_IN:.1f} mm로 넓혔어요. 플라스틱 톱니가 부러지지 않게 하려는 것이에요.",
        f"폴의 코는 반지름을 {RN0:.1f} mm에서 {RN:.1f} mm로 굵게 했어요. 폴의 길이는 {0.323562 * SC:.0f} mm에서 {LP:.0f} mm로 늘렸어요. 폴이 더 눕게 되어 코가 톱니를 넘을 때 덜 밀려나요.",
        f"팔이 흔들리는 각은 모델이 20도쯤이고 여기서는 28도쯤이에요. 부품이 조금 크거나 작게 뽑히거나 바퀴가 조금 되돌아가도 폴이 다음 톱니를 꼭 넘게 하려는 것이에요. 그래서 손잡이가 헛가는 거리도 늘었어요.",
        "모델에는 팔을 흔들어 주는 크랭크(돌리는 원판)와 연결봉이 있어요. 책의 그림에는 없는 부품이라 뺐어요. 그래서 여기서는 손으로 팔을 바로 흔들어요.",
        "책에 없는 멈춤 폴을 하나 더 두었어요. 폴이 되돌아갈 때 가벼운 바퀴가 끌려서 거꾸로 돌 수 있어요. 멈춤 폴이 이것을 막아요. 팔에 단 폴과 똑같은 부품이에요.",
        "바퀴 축이 위아래로 서 있어서 뒤판을 책상에 눕혀 써요. 폴에는 용수철이 없어요. 뒤판을 세우면 폴이 톱니 쪽으로 내려앉지 못해요.",
        "팔은 바퀴 가운데에 얹혀 있어요. 팔의 무게가 바퀴를 살짝 눌러서, 빠르게 흔들 때 바퀴가 제 힘으로 더 도는 것을 막아요.",
        "폴을 집 속에 넣고 팔을 굵게 했어요. 폴을 옆으로 밀거나 위로 들어도 부러지지 않게 하려는 것이에요. 앞뒤의 멈춤 벽은 팔이 너무 멀리 가지 않게 막아요.",
        "팔에는 폴의 코 앞을 막는 가리개를 붙이고, 바퀴 옆에는 낮은 울을 세웠어요. 폴이 톱니를 미는 자리에 손가락이 끼지 않게 하려는 것이에요. 코가 보이도록 가리개의 가운데와 바깥쪽은 틔웠어요. 폴 등에 솟은 뿔과 가리개 윗면의 비탈은 폴이 내려올 때 손가락을 앞으로 밀어내요.",
        "모델의 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요. 손잡이는 책에 없어요. 손으로 흔들려고 팔 끝에 세웠어요.",
    ],
    note="네 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "톱니와 폴에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in cycle()[::9] + (cycle()[NS - 1], cycle()[-1]) for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k != "뒤판"]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


@lru_cache(None)
def walls():
    """0.5 mm 높이마다 자른 단면의 가장 얇은 살(왕관 바퀴는 톱니 아래까지. 톱니는 따로 잼)"""
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = min(m.bounding_box()[5], Z_R - Z_SEAT if "wheel" in p["file"] else 99.0), 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


@lru_cache(None)
def solid_teeth():
    """만든 바퀴 입체를 이 높이 가운데에서 잘라 이를 세고, 테 가운데에서 잰 두께의 최소, 이끝 높이, 안팎 반지름"""
    w = wheel_local()
    g = K.D.man_slice(w, Z_R + HT / 2).difference(circ(HUB_W + 1.0))
    arc = circ(RM, n=512).exterior.intersection(g)
    seg = [s_.length for s_ in getattr(shapely.line_merge(arc), "geoms", [arc]) if s_.length > 0.05]
    r = [math.hypot(*q) for p in getattr(g, "geoms", [g]) for q in p.exterior.coords]
    return len(seg), min(seg), w.bounding_box()[5], float((w - _cyl(HUB_W + 1.0, 0.0, 90.0)).bounding_box()[5]), min(r), max(r)


JOBS = ("pinch()", "pinch(0.3)", "pinch(-0.3)", "pinch(0.0, True)", "pinch(0.3, True)", "pinch(-0.3, True)", "fast_table()", "rob_0()", "rob_1()", "reach()", "tilt_gaps()", "room()", "finger_gap()", "seen()", "over_0()", "over_1()", "assembly_path()", "stress_rows()")


def rob_0():
    return _rob(0)


def rob_1():
    return _rob(1)


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n206 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:     # 한 번에 둘씩(컴퓨터를 다른 일에도 쓸 수 있게)
        procs = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env), JOBS))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: pickle.loads(q.stdout) for j, q in zip(JOBS, procs)}


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, ok, t))                       # noqa: E731
    neg = lambda t: t.replace("-", "빼기 ")                                    # noqa: E731
    x0, x1, y0, y1 = extent()
    c, r = cycle(), cycle(1)
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안(뒤판만 눕혀 씀)", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BOARD_Y[0],
        f"받침 꼬치 {'·'.join(H_B)}. 바퀴 축은 가로 {O[0]:g}, 세로 {O[1]:g} mm(받침판의 기둥). 한 왕복 동안 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BOARD_Y[0]:g}~{K.BOARD_Y[1]:g})")
    nt, tw, _, zt, ri, ro = solid_teeth()
    go, stay = c[NS - 1][1] - c[0][1], max(s[1] for s in c[NS:]) - min(s[1] for s in c[NS - 1:])
    add("원본과 같은 모양과 움직임: 이 24개, 당길 때 위에서 보아 시계 15도, 되돌릴 때 멈춤", nt == NT and abs(zt - Z_R - HT) < 0.35 and abs(ro - R_OUT) < 0.05 and abs(go - PIT) < 0.05 and stay < 1e-6,
        f"만든 바퀴를 잘라 센 이 {nt}개, 이 높이 {zt - Z_R:.2f}(원본을 1.6배 한 {HT:.2f}, 끝을 0.2 둥글림), 바깥 반지름 {ro:.2f}(원본의 1.6배 {R_OUT:.2f}). 닿음을 0.1도마다 풀어 당길 때 {go:.2f}도, 되돌릴 때 {stay:.2f}도. 팔은 시계 쪽으로 {A_HI:g}도, 반대로 {-A_LO:g}도까지(원본은 두 쪽 다 {A_HI:g}도)")
    rb = sorted(J["rob_0()"] + J["rob_1()"])
    lim = next(0.5 * a for a in range(80) if hit(pawl_at(LAM0 + 0.5 * a, ARM_B), arm_local()) > 0.02 or hit(pawl_at(LAM0 + 0.5 * a, BS), base_local()) > 0.02)
    add("뽑기 오차: 모든 윤곽이 한쪽으로 0.3 크거나 작고 축 사이가 0.3 어긋나도(0.2 와 겹친 것도) 한 왕복에 이 하나", all(abs(a - PIT) < 0.05 and abs(b - PIT) < 0.05 and u + 2.0 < lim for _, _, a, b, u in rb),
        neg("; ".join(f"윤곽 {e:+.1f}·축 {d:.1f}: 왕복마다 {a:.2f}~{b:.2f}도, 폴은 {u:.1f}도까지 들림" for e, d, a, b, u in rb)).replace("+", "더하기 ") + f"(지붕에 닿는 각은 {lim:.1f}도). 되돌아올 때 바퀴가 가만히 있는 왕복과 멈춤 폴에 걸리는 데까지 끌려가는 왕복을 섞음. 굴대 틈까지 여덟 방향으로 몰고, 벽에 먼저 닿아 줄어드는 흔들림까지 셈")
    back = max(s[1] for s in r) - r[-1][1]
    pull = {m: (m * (on_seat() * (R_SEAT - 9.0)), drag(m) + m * (on_seat() - masses()["바퀴"][0] * G_ACC) * HUB_W) for m in (0.2, 0.5, 0.77)}
    sr = J["stress_rows()"]
    add("바퀴가 끌려가는 경우: 멈춤 폴이 모양으로 막아(마찰이 아님) 되돌이가 이 하나보다 작고, 다음에 당기면 그 자리부터 이 하나를 채움", back < PIT - 5.0 and abs(r[NS - 1][1] - r[0][1] - back - PIT) < 0.05 and drawn_in() > 5.0 and min(J["over_0()"][4], J["over_1()"][4]) > 0.3,
        f"폴이 끝까지 끌고 가도 {back:.1f}도에서 멈춤. 거기서 1도 더 되돌리면 멈춤 폴과 바퀴 입체가 {min(J['over_0()'][4], J['over_1()'][4]):.1f} 세제곱 mm 겹침. 이의 가파른 면이 코를 이골 안으로 끌어들이는 각 {drawn_in():.0f}도(마찰이 없어도 안 튕겨 나옴). 손이 팔을 누르지 않으면 바퀴는 아예 안 끌려감: 받침 턱이 붙잡는 힘과 폴·팔이 끄는 힘 " + ", ".join(f"마찰 {m} 에서 {a:.1f}·{b:.1f}" for m, (a, b) in pull.items()) + " 뉴턴밀리미터")
    rm = J["room()"]
    add("스치는 짝의 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, "한 왕복에서 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    a, b = J["over_0()"], J["over_1()"]
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(한 왕복), 흉내 계산과 입체가 맞음", vo <= TOL_V and min(a[3], b[3]) > 0.3, neg(f"{a[2] + b[2]}자세 모든 부품·꼬치·뒤판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-4 else ''}. 미는 동안 바퀴만 1.5도 되돌려 보면 폴과 바퀴 입체가 {min(a[3], b[3]):.1f} 세제곱 mm 넘게 겹침(코가 이에 닿아 있다는 뜻)"))
    (tg, who), grip = J["tilt_gaps()"]
    add("부품이 틈만큼 기울어도 이웃에 안 닿고 폴이 이에서 옆으로 안 벗어남", tg > 0.2 and grip > 2.0, f"바퀴 {TILT['바퀴']:.2f}도, 팔 {TILT['팔']:.2f}도를 저마다 여덟 방향으로 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm(서로 얹힌 가운데 통은 뺌). 폴과 이가 맞닿는 폭은 옆으로 밀리고 기울어도 {grip:.1f} mm")
    kp = keep_report()
    add("위로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{q:.1f} 세제곱 mm" for k, (p, q) in kp.items()))
    lk = locks()
    add(f"팔이 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 구멍이 0.3 클 때")
    sl = slide_lock()
    add(f"폴이 이를 타 넘음: 버티기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", sl >= LOCK_NEED, f"{sl:.2f}(0.1도마다, 축이 0.7 까지 밀렸을 때도)")
    dm = {m: drop_margin(m) for m in (0.5, 0.77)}
    add("두 폴이 제 무게로 내려앉음(원본도 무게로만 내려앉음): 마찰 0.5에서 5배, 0.77에서 1.1배 이상", dm[0.5] >= 5.0 and dm[0.77] >= 1.1, f"무게가 내리는 힘과 꼬치 마찰의 비가 마찰 0.5 에서 {dm[0.5]:.1f}배, 0.77 에서 {dm[0.77]:.1f}배(가장 나쁜 자세). 속을 얼마나 채우든 거의 같음")
    hn = {m: (hand_need(m, Z_H), max(hand_need(m, z, *v) for z in (Z_H, HTOP) for v in SLANT.values())) for m in (0.0, 0.2, 0.3, 0.5)}
    add("손 힘: 바퀴 테에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(v) for v in hn.values()) <= 6.67,
        "손잡이 가운데를 곧게, 가장 나쁘게 밀 때: " + ", ".join(f"마찰 {m:g} 에서 {p:.1f}·{q:.1f} 뉴턴" for m, (p, q) in hn.items()) + ". 두 폴, 바퀴 받침, 기둥 마찰과 부품 무게까지")
    ft = J["fast_table()"]
    add("1초에 두 왕복해도 이를 건너뛰거나 더 돌지 않음(시간 흉내 0.0005초마다)", all(abs(x - PIT) < 1.0 for v in ft.values() for x in v), "; ".join(f"마찰 {m}{' 끝에서 갑자기 되돌림' if sl_ else ''}{' 바퀴가 멈춤 폴까지 끌림' if rl_ else ''} 왕복마다 {'·'.join(f'{x:.1f}' for x in v)}도" for (m, sl_, rl_), v in ft.items()))
    lm = lost_motion()
    mm = lm[0] * DEG * R_H
    add("헛가는 양을 입체로 재서 학생 글에 적음", abs(mm - LOST_MM) < 1.0 and lm[2] <= TOL_V and lm[3] > 0.3 and f"처음 {LOST_MM} mm쯤" in GUIDE["steps"][6], f"당기기 시작해 {lm[0]:.2f}도({mm:.1f} mm) 뒤에 바퀴가 돎. 그 자리에서 폴과 바퀴 입체 겹침 {lm[2]:.4f}, 바퀴를 붙잡고 1도 더 당기면 {lm[3]:.1f} 세제곱 mm. 되돌릴 때 폴은 뒤쪽 끝에 닿기 {lm[1] - A_LO:.1f}도 앞에서 떨어짐")
    fp = max(pawl_force(m) for m in (0.0, 0.2, 0.3, 0.5))
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(p <= l_ for _, p, l_ in sr),
        f"손잡이·바퀴 테·폴 코를 50 뉴턴으로 옆으로·위로·아래로, 멈춤에 닿은 채, 바퀴를 50 뉴턴까지 붙잡고 손잡이를 50 뉴턴으로(폴이 이를 {fp:.0f} 뉴턴으로 밂), 바퀴를 거꾸로 50 뉴턴으로 비틀 때. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {p:.1f}(한계 {l_:.1f})" for nm, p, l_ in sr))
    ap = anchor_pull()
    add(f"받침 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fd, fw = J["finger_gap()"]
    add(f"손잡이: 축에서 18 mm 이상, 끝 높이 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", R_H >= 18 and HTOP <= 60.0 and fd >= FING_NEED, f"축에서 {R_H:.1f}, 끝 높이 {HTOP:g}, 굵기 {2 * KN[1]:.1f}(팔과 한 몸), 한 왕복 가장 가까운 것 {fw} {fd:.1f} mm")
    pj = [J[k] for k in JOBS[:6]]
    top = lambda q: max(((v, k, p) for p, d in q.items() for k, v in d.items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for q in pj for d in q.values() for v in d.values()),
        neg("가장 센 것, 지름 16: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[:3])) + ". 가는 손가락: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[3:]))) + ". 위에서 본 평면과, 폴과 이가 만나는 두 세로 평면을 모두 셈. 손잡이로 흔들 때, 밀거나 당기다 말고 되돌릴 때, 바퀴를 손으로 앞뒤로 돌릴 때, 폴을 손으로 들었다 내릴 때를 봄. 뺀 자리 0곳(다른 몸에 덮였다고도, 벌어진 각이 크다고도 안 뺌). 폴과 이 사이에는 가는 손가락이 들어갈 수 있으므로 그 자리도 셈에 넣음")
    nr, nn = J["reach()"]
    add("팔의 폴이 이를 무는 자리에 손가락이 못 닿음(실제 입체에 지름 7.5 공을 위·앞·옆·뒤에서 굴려 넣어 봄)", nr > 0.0, f"코 가운데 둘레 4 mm 까지 공이 가장 가까이 간 거리 {nr:.2f} mm({nn}자세). 지름 7.5 는 가는 손가락이 눌린 굵기. 팔에 달린 코 앞 가리개와 바퀴 바깥의 낮은 울이 막음. 멈춤 폴에는 가리개가 없어 손가락이 닿을 수 있음(그 자리의 누르는 힘은 앞의 끼임 셈에 들어 있음)")
    sa, sn, sp = J["seen()"]
    add("요점이 보임: 폴의 코가 이를 미는 자리 50퍼센트 이상(뒤판을 눕혀 쓰므로 위에서와, 앉은 눈높이에서)", min(sa, sn) >= 0.5, f"닿는 점 둘레 6 mm 원이 위에서 곧게 볼 때 {100 * sa:.0f}퍼센트, 앞쪽에서 35도로 내려다볼 때 {100 * sn:.0f}퍼센트 보임(한 왕복의 최소, 폴 자신은 가리는 것으로 안 침). 위에서 볼 때 폴 자신의 등까지 가린 것으로 치면 {100 * sp:.0f}퍼센트(참고)")
    pt = J["assembly_path()"]
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm(멈춤 폴은 코를 9도 들고 바퀴 위에서 집으로 밀어 넣은 뒤 내려놓고, 팔의 폴은 코를 23도까지 들고 가리개를 넘겨 집에 넣은 뒤 내려놓음)")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 이 높이 가운데 두께 2 mm 이상", min(wl.values()) >= K.MIN_WALL and tw >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90) + f", 이 {tw:.2f}")
    chord = 2 * math.sqrt(R2 ** 2 - SK_Y ** 2)
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒷면과 나란히(눕혀 놓게), 가로 꼬치가 기둥 밖으로 양쪽 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T and (SK_X - chord) / 2 >= 2.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. 가로 꼬치 양쪽으로 {(SK_X - chord) / 2:.1f} mm, 폴 꼬치는 폴 집 바깥으로 1 mm. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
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
    bad = [q for q in sym if any(q in t_ for t_ in texts + [q_[0] + q_[2] for q_ in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "바퀴": ("#93c5fd", "#1e40af"), "팔": ("#fbbf24", "#92400e"), "폴": ("#fca5a5", "#b91c1c"), "멈춤 폴": ("#86efac", "#15803d")}
SK_ALL = ("가로 꼬치 1", "가로 꼬치 2")
DRAW_S, ASM_S = cycle()[DRAW], cycle()[ASM]


def top_proj(m):
    """위에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    """앞쪽(몸 쪽)에서 본 윤곽"""
    return K.D.man_project(m.rotate((-90.0, 0.0, 0.0)))


def tops():
    """받침판에서 솟은 것(멈춤 폴 집, 멈춤 벽 둘, 바퀴 울), 가운데 기둥"""
    return [affinity.translate(g, *O) for g in (stop_wing(), *stop_posts(), fence_plan())], circ(R2, O)


def teeth_lines(w):
    """위에서 본 톱니의 이끝과 이뿌리 선"""
    return [LineString([pol(R_IN, -(w + k * PIT - q), O), pol(R_OUT, -(w + k * PIT - q), O)]).buffer(0.12) for k in range(NT) for q in (LEAN / RM / DEG, 0.0)]


def arm_top(s):
    """팔 위로 솟은 폴 집, 손잡이"""
    return affinity.translate(affinity.rotate(arm_house(), -s[0], origin=(0, 0)), *O), circ(KN[1], pol(R_H, A0 - s[0], O))


def stroke_graph(f, x0, y0, w, h, push, back):
    """팔이 기운 각과 바퀴가 돈 각"""
    px, py = lambda a: x0 + (a - A_LO) / SW * w, lambda v: y0 + h * (1.0 - v / 18.0)      # noqa: E731
    for t in (-15, -10, -5, 0, 5, 10):
        f.raw(f'<line x1="{px(t):.1f}" y1="{y0:.1f}" x2="{px(t):.1f}" y2="{y0 + h:.1f}" stroke="#cbd5e1"/>')
        f.text(px(t), y0 + h + 14, str(abs(t)), "s", "middle", px=True)
    for v in (0, 5, 10, 15):
        f.raw(f'<line x1="{x0:.1f}" y1="{py(v):.1f}" x2="{x0 + w:.1f}" y2="{py(v):.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 4, py(v) + 3, str(v), "s", "end", px=True)
    f.text(x0, y0 + h + 30, "뒤쪽 끝", "s", "start", px=True)
    f.text(x0 + w, y0 + h + 30, "몸 쪽 끝", "s", "end", px=True)
    f.text(x0 + w / 2.0, y0 + h + 30, "팔이 기운 각(도)", "s", "middle", px=True)
    f.text(x0 - 16, y0 - 10, "바퀴가 돈 각(도)", "s", "start", px=True)
    for pts, color, dash in ((push, "#b91c1c", ""), (back, "#1e40af", ' stroke-dasharray="6,4"')):
        s = " ".join(f"{px(a):.1f},{py(v):.1f}" for a, v in pts)
        f.raw(f'<polyline points="{s}" fill="none" stroke="{color}" stroke-width="2.4"{dash}/>')


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 책상에 눕힌 뒤판을 위에서 내려다본 모습(왼쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 폴이 되돌아가며 톱니의 비탈을 타고 오르는 모습이에요. 그림 아래쪽이 몸 쪽이에요", "s", "start", px=True)
    f.at(446, 610, 3.0)
    f.board()
    s, d = DRAW_S, all_solids(DRAW_S)
    ups, post = tops()
    f.path(top_proj(d["받침판"]), *COL["받침판"], 0.9, 0.95)
    for h in H_B:
        f.path(top_proj(d[f"받침 꼬치 {h}"]), *SKC, 0.9)
    f.path(top_proj(d["바퀴"]).difference(circ(R2, O)), *COL["바퀴"], 0.9, 0.95)
    for g in teeth_lines(s[1]):
        f.path(g, COL["바퀴"][1], "none", 0, 0.7)
    for g in ups:
        f.path(g, "#fdba74", "#b45309", 0.9)
    f.path(top_proj(d["멈춤 폴 꼬치"]), *SKC, 0.9)
    f.path(top_proj(d["멈춤 폴"]), *COL["멈춤 폴"], 0.9, 0.9)
    f.path(top_proj(d["팔"]), *COL["팔"], 0.9, 0.95)
    f.path(arm_top(s)[0], "#f59e0b", "#92400e", 0.9)
    f.path(arm_top(s)[1], "#fde68a", "#92400e", 0.9)
    f.path(top_proj(d["폴 꼬치"]), *SKC, 0.9)
    f.path(top_proj(d["폴"]), *COL["폴"], 0.9, 0.9)
    f.path(post, *COL["받침판"], 0.9)
    for k in SK_ALL:
        f.path(top_proj(d[k]), *SKC, 0.9)
    b = ARM_B - s[0]
    at = lambda p: (p[0] + O[0], p[1] + O[1])                                 # noqa: E731
    f.label(*pol(R_H, A0 - s[0], O), 122, 40, "손잡이", "start")
    f.label(*at(ct(b, CM, -4.0)), -62, 14, "폴(팔에 달림)", "end")
    f.label(*at(ct(b, 45.0, -22.0)), 60, 14, "팔의 폴 집", "start")
    f.label(*at(ct(b, 30.0, HOOD_T[1] + 3.5)), -122, 46, "코 앞 가리개", "end")
    f.label(*at(ct(BS, CM, -8.0)), -122, 124, "멈춤 폴", "end")
    f.label(*pol(R_OUT - 4.0, 70.0, O), 122, 164, "왕관 바퀴", "start")
    f.label(O[0] - 3, O[1] + 3, -122, 150, "가운데 기둥", "end")
    f.label(*at(stop_posts()[1].centroid.coords[0]), 122, 128, "뒤쪽 멈춤 벽", "start")
    f.label(*at(stop_posts()[0].centroid.coords[0]), 122, 62, "몸 쪽 멈춤 벽", "start")
    f.label(-52, 50, -122, 14, "받침판", "end")
    f.arc_arrow(O[0], O[1], 28, 130, 60)
    f.text(20, 668, "몸 쪽에서 본 모습", "t", "start", px=True)
    f.at(446, 850, 2.6)
    f.path(box(K.BOARD_X[0], -K.BOARD_T, K.BOARD_X[1], 0), "#e8d3b0", "#9a7b4f", 1.0)
    for k in ("받침판", "바퀴", "멈춤 폴", "멈춤 폴 꼬치", "팔", *SK_ALL, "폴 꼬치", "폴"):
        f.path(side_proj(d[k]), *COL.get(k, SKC), 0.9, 0.85)
    f.text(900, 96, "앞에서 본 폴과 톱니(둘레를 곧게 편 그림)", "t", "start", px=True)
    f.at(1190, 362, 5.2)
    x = ((s[0] - ARM_B - s[1] + PIT / 2) % PIT - PIT / 2) * DEG * RM
    win = box(-49.0, Z_SEAT, 21.0, 60.0)
    f.path(affinity.translate(band(), -x, 0.0).union(affinity.translate(band(), -x - 5 * SP, 0.0)).union(affinity.translate(band(), -x + 5 * SP, 0.0)).intersection(win), *COL["바퀴"], 1.0)
    f.path(house_side(), "#f59e0b", "#92400e", 1.0, 0.9)
    hood = Polygon([(HOOD_T[0], AZ0), (HOOD_T[2], AZ0), (HOOD_T[2], HOOD_Z[1]), (HOOD_T[0], HOOD_Z[0])])
    f.path(hood, *COL["팔"], 1.0, 0.6)
    f.label(HOOD_T[2] - 5.0, HOOD_Z[1] - 4.0, 3, 45, "코 앞 가리개", "start")
    f.path(pawl_prof(s[2]).difference(circ(SKR, (T_PIN, ZP))), *COL["폴"], 1.0)
    f.path(circ(SKR, (T_PIN, ZP)), *SKC, 1.0)
    f.text(900, 346, "당기면 폴이 오른쪽으로 가며 톱니의 가파른 면을 밀어요", "s", "start", px=True)
    f.text(900, 362, "밀면 폴이 왼쪽으로 가며 비탈을 타고 올라요", "s", "start", px=True)
    c = cycle()
    r0 = c[NS - 1][1] - PIT
    f.text(900, 420, "한 왕복 동안 바퀴가 도는 양", "t", "start", px=True)
    stroke_graph(f, 940, 462, 380, 190, [(q[0], q[1] - r0) for q in c[:NS:3]], [(q[0], q[1] - r0) for q in c[NS - 1::6]])
    f.text(900, 712, "빨간 줄: 몸 쪽으로 당길 때(바퀴가 돌아요)", "s", "start", px=True)
    f.text(900, 730, "파란 점선: 뒤로 밀 때(바퀴가 멈춰요)", "s", "start", px=True)
    f.text(900, 770, "● 손잡이를 몸 쪽으로 당기면 바퀴가 시계 방향으로 돌아요.", "s", "start", px=True)
    f.text(900, 788, "● 뒤로 밀면 폴만 톱니를 타고 넘어요. 멈춤 폴이 바퀴를 붙잡아요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 960)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.9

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

    show(base_make(), 290, 270, "받침판", [f"가운데 기둥 지름 {2 * R1:g}, 위쪽은 {2 * R2:g}"])
    show(wheel_make(), 720, 220, "왕관 바퀴", [f"톱니 {NT}개, 바깥 반지름 {R_OUT:.1f}", "톱니가 위로 오게 뽑아요"])
    show(arm_make(), 1080, 250, "팔", [f"기둥 구멍에서 손잡이까지 {R_H:.1f}"])
    show(pawl_make(), 290, 680, "폴(두 개 뽑아요)", [f"구멍에서 코 가운데까지 {LP:.1f}, 구멍 지름 {K.TURN_D:.1f}", f"두께 {PW:g}, 눕혀 뽑아요"])
    K.notes(g, 910, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    d, z = ({k: top_proj(m) for k, m in all_solids(s).items()} for s in (ASM_S, cycle()[NS - 1]))
    T, (ups, post) = GUIDE["steps"], tops()
    base = [d["받침판"], *ups]
    wheel = [d["바퀴"].difference(post)]
    arm = lambda q, s: [q["팔"].difference(post), *arm_top(s)]                 # noqa: E731
    stop = [d["멈춤 폴"], d["멈춤 폴 꼬치"]]
    cross = [d[k] for k in SK_ALL]
    hs, b = list(H_B), ARM_B - ASM_S[0]
    at = lambda p: (p[0] + O[0], p[1] + O[1])                                 # noqa: E731
    go = lambda b_: [(*at(ct(b_, CHK[1] + 24.0, T_PIN)), *at(ct(b_, CHK[1] + 4.0, T_PIN))), (*at(ct(b_, CM, 30.0)), *at(ct(b_, CM, 8.0)))]      # noqa: E731
    e = lambda t: (O[0] + t * math.cos(XA * DEG), O[1] + t * math.sin(XA * DEG))      # noqa: E731
    ze = cycle()[NS - 1]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, old=[post], sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_B, "new")], stack_title="받침 꼬치 옆모습(왼쪽이 책상, 오른쪽이 위)"),
        dict(cap=T[2], new=wheel, old=base + [post], sk_old=hs),
        dict(cap=T[3], new=stop, old=base + [post] + wheel, sk_old=hs, arrows=go(BS)),
        dict(cap=T[4], new=arm(d, ASM_S) + cross, old=base + [post] + wheel + stop, sk_old=hs, arrows=[(*e(44.0), *e(20.0))]),
        dict(cap=T[5], new=[d["폴"], d["폴 꼬치"]], old=base + wheel + stop + arm(d, ASM_S) + [post] + cross, sk_old=hs, arrows=go(b)),
        dict(cap=T[6], old=base + [z["바퀴"].difference(post), z["멈춤 폴"], z["멈춤 폴 꼬치"]] + arm(z, ze) + [post, z["폴"], z["폴 꼬치"]] + cross, sk_old=hs,
             spin=[(O[0], O[1], 27, 150, 70)], arrows=[(*pol(R_H + 16.0, A0 - A_LO - 4.0, O), *pol(R_H + 16.0, A0 - A_HI, O))]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름).",
                              "모두 책상에 눕힌 뒤판을 위에서 내려다본 모습이에요. 그림 아래쪽이 몸 쪽이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(ASM_S), statics()
    pr = lambda f_, m: dict(kind="print", file=f"237-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("wheel", mv["바퀴"])]),
        dict(text=T[3], add=[pr("pawl", mv["멈춤 폴"]), sk(SK_P, "받침판의 폴 집", st["멈춤 폴 꼬치"])]),
        dict(text=T[4], add=[pr("arm", mv["팔"]), *(sk(SK_X, at, st[k]) for at, k in zip(("가운데 기둥", ""), SK_ALL))]),
        dict(text=T[5], add=[pr("pawl", mv["폴"]), sk(SK_P, "팔의 폴 집", mv["폴 꼬치"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
