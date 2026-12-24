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

NO = 235
NAME = "태핏 팔 래칫"
MODEL = "m235"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k235.ts K235, 1 단위 = 50 mm). 모두 바퀴 축이 원점 ═════════════════
SC = K.UNIT
NT, PIT = 6, 60.0
RT, RR = 0.55 * SC, 0.35 * SC
A_ = ((1.292 + 0.882) * SC, (1.199 - 1.95) * SC)  # 바퀴 축에서 본 팔 받침점
PT = (1.0076 * SC, 0.1098 * SC)                   # 태핏 핀(팔에서 본 자리: +x 가 팔 방향)
LP = math.hypot(*PT)
L_NOSE, LT0 = 0.869421 * SC, -7.2553              # 태핏 핀에서 코 원 가운데까지, 멈춤 턱에 기댄 각
RN0 = 0.014 * SC                                  # 코 원 반지름
SWING0 = (181.0383, 148.8471)                     # 원본에서 팔이 흔들리는 두 끝(아래, 위)
RHO0 = 77.0878                                    # 태핏이 놓는 때의 바퀴 각(여기에 60도씩)
FOLD0, LIFT0 = 21.40, 17.89                       # 원본의 가장 큰 접힘, 멈춤 폴의 들림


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


def put(g, a, c=(0.0, 0.0)):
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


# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE = 5.0
WZ0, WZ1 = Z_BASE + 0.2, 11.8                     # 별 바퀴
TZ0, LZ1 = Z_BASE + 0.2, 11.7                     # 태핏과 멈춤 폴의 뒷면, 멈춤 폴의 앞면
TZ1 = 11.5                                        # 태핏 판과 발의 앞면(팔이 틈만큼 기울어도 앞판과 받침판 사이에서 안 눌림)
VZ0, VZ1 = 12.0, 17.0                             # 별 바퀴와 멈춤 폴 앞의 붙박이 앞판(살창)
HZ1 = 14.7                                        # 태핏 머리(둥근 테)의 앞면
AZ0, AZ1 = 13.2, 21.8                             # 팔(태핏 앞을 지나감)
PAD_Z = 13.0                                      # 팔 뒷면을 받치는 받침판의 솟은 자리
HUB_Z, AXA = 51.0, 0.2                            # 팔 통의 앞면, 팔이 앞뒤로 노는 양(한쪽)
HTOP = 43.1                                       # 손잡이 끝
SKR = K.SKEWER_D / 2
SK_X, SK_C, SK_AN = 25, 20, 15                    # 가로 꼬치(바퀴·팔 기둥, 나머지 기둥), 받침판 꼬치
SK_BACK = -8.0

# ═════════════════ 치수 ═════════════════
CLR = 0.2                                         # 도는 자리의 틈(한쪽)
OW = (-40.0, 103.0)                               # 바퀴 축
OA = (OW[0] + A_[0], OW[1] + A_[1])               # 팔 받침점
SWING = (187.0, 149.0)                            # 여기서 팔이 흔들리는 두 끝(아래, 위)
NOSE_ADD = 1.0                                    # 태핏 코를 팔 방향으로 더 내민 양
RN = 2.5                                          # 태핏 코의 반지름(원본 0.7. 뽑아서 안 부러지게 뭉툭하게)
_n = (PT[0] + L_NOSE * math.cos(LT0 * DEG) + NOSE_ADD, PT[1] + L_NOSE * math.sin(LT0 * DEG))
L_NOSE, LT0 = math.hypot(_n[0] - PT[0], _n[1] - PT[1]), math.degrees(math.atan2(_n[1] - PT[1], _n[0] - PT[0]))
NOT_M = (16.0, 16.5)                              # 비탈이 꺾이는 점: 가파른 면에서 시계 쪽으로 떨어진 각, 반지름. 턱 가까이는 가팔라 코가 마찰에 안 걸리고 바퀴를 늘 턱까지 데려옴
NOT_R, NOT_LEAN = (13.0, 26.0, 24.0), 0.0         # 이뿌리의 턱: 바닥, 가파른 면의 바깥 끝, 비탈의 바깥 끝(바퀴 축에서)
RC, LK, LEANC, BACK, CK = 2.3, 45.0, 21.0, 4.5, 0 # 멈춤 폴: 코 반지름, 굴대에서 코까지, 안쪽으로 향한 각, 태핏이 놓은 뒤 바퀴가 되돌아오는 양, 이골
PW_R, PA_R, PC_R, PK_R = 5.2, 8.2, 6.0, 4.6       # 받침판의 기둥: 바퀴, 팔, 앞판을 붙드는 두 곳, 멈춤 폴
TP_R, KN_R = 5.3, 10.6                            # 태핏의 핀(팔 끝의 통 속에서 돎), 손잡이(그 통을 앞으로 늘인 것)
RD, COV_M = 29.0, 3.0                             # 앞판이 별 바퀴를 덮는 반지름(이끝보다 큼), 멈춤 폴과 태핏의 발이 지나는 자리보다 더 나온 양
ARM_W, HUB_A, HUB_C, TIP_R = 11.0, 13.4, 8.4, 13.0       # 팔의 반폭, 팔 통, 멈춤 폴 통, 팔 끝 둥근 곳
STUB = (12.4, 19.6, 19.0, -14.0)                  # 태핏에 솟은 턱(팔 끝의 굽은 홈에 들어감): 태핏 핀에서 안쪽, 바깥쪽 끝, 반각, 방향
FMAX = 45.5                                       # 턱이 홈의 다른 끝에 닿는 접힘
SLOT_C, SLOT_W = 0.7, 3.0                        # 턱과 홈의 안팎 틈, 홈 둘레의 살
HEAD_R, HEAD_A = 33.0, (-25.0, 78.0)              # 태핏 머리: 태핏 핀을 가운데로 한 부채꼴(반지름, 두 끝의 방향). 앞판 가장자리가 이 둥근 끝을 HEAD_G 만큼 띄워 따라가므로 팔이 흔들려도 태핏이 접혀도 틈이 그대로임
HEAD_G, HEAD_C = 0.8, 4.0                         # 그 틈, 부채꼴 모서리의 둥글림
HUB_N, HUB_F = 10.6, 12.0                         # 팔 통의 앞쪽(손잡이를 쥔 손가락이 닿지 않게 가늘게 함), 가로 꼬치가 닿는 앞 끝의 테
RING = (17.0, 22.4, 11.9)                         # 태핏 판에 솟은 고리: 안쪽, 바깥쪽, 앞면. 태핏을 앞으로 당기면 팔 뒷면에 넓게 걸려 핀이 안 꺾임
SPINE = (7.0, 27.4)                               # 팔 앞면의 등줄기: 반폭, 앞면
FLOOR_P = (24.0, 8.0)                             # 팔 기둥 둘레에서 받침판을 두껍게 한 원판: 반지름, 앞면
STUB_Z = 14.7                                     # 그 턱의 앞면
THIN = 9.4                                        # 태핏 판에서 팔 뒤에 숨은 곳을 얇게 한 앞면(무게가 코 쪽으로 가서 더 잘 떨어짐)
RIB = (27.0, 1.5)                                 # 팔 뒷면을 받치는 자리에서 팔 끝 쪽으로 뻗은 갈비: 끝, 반폭
ARM_T = STUB[1] + SLOT_C + SLOT_W                 # 팔 끝 원판의 반지름
HEAD_LEAN = (19.0, 32.0)                          # 태핏 머리 위쪽 옆면이 눕기 시작하는 반지름, 멀리서 눕는 각
HEAD_I = ARM_T + 0.8                              # 태핏 머리의 두꺼운 테가 시작하는 자리
FOOT_OUT, FOOT_A = 46.0, (-9.0, 34.0)             # 태핏의 발(앞판 뒤): 끝, 두 끝의 방향
WIN = (6.2, 2.4, 18.0, 96.0)                       # 앞판의 긴 창: 폭(눌린 가는 손가락 7.5 도 못 들어감), 창 사이 살, 창 길이, 기운 방향
BEAK_G = (0.68, 0.68)                               # 코에 이어지는 부리가 별이 지나는 자리에서 물러난 양: 태핏, 멈춤 폴
GAP = 1.0                                         # 이끝이 지나는 자리와 태핏·멈춤 폴 사이
ASTUB = (19.4, 26.6, 13.0)                        # 팔이 멈추는 턱(받침판에서 솟아 팔 꼬리의 굽은 홈에 들어감): 팔 받침점에서 안쪽, 바깥쪽 끝, 반각
TAIL = (5.8, 19.0)                                # 팔 꼬리: 홈 바깥의 살, 홈 두 끝에서 더 나온 각
AST_Z = 21.4                                      # 그 턱의 앞면
POST_UP = 5.3 + 3.4                               # 가로 꼬치 뒷면에서 기둥 끝까지(꼬치 지름을 따라 안 바뀜: 가장 굵은 5.3 에 맞춤. n236 과 같음)
CSTOP = (37.0, 4.0, 20.0, 11.7)                   # 멈춤 폴이 너무 튀어 오르지 못하게 막는 기둥(앞판 뒤에 숨음): 굴대에서의 거리, 반지름, 막는 들림, 앞면
EARS = ("B8", "M13")                              # 받침 꼬치를 멀리 꽂으려고 받침판을 더 넓힌 자리
MARGIN = 12.8                                     # 도는 부품 둘레로 받침판이 더 나온 양(부품과 받침판 가장자리 사이에 손가락이 안 끼게)
H_B = ("B8", "D11", "F4", "H3", "H13", "J2", "L13", "N3", "N12", "O7", "P10")      # 받침판 꼬치를 꽂는 구멍


# ═════════════════ 움직임(별 바퀴 윤곽과 코 원의 닿음을 풂) ═════════════════
@lru_cache(None)
def star():
    """별 바퀴 둘레(원본 starOutline235 와 같은 식)에 이뿌리마다 멈춤 폴이 걸리는 작은 턱을 판 것"""
    g = Polygon([q for k in range(NT) for q in (pol(RT, 60 * k), pol(RR, 60 * k + 30))])
    for k in range(NT):
        g = g.difference(put(notch(), 60.0 * k))
    return big(g)


def flank(r):
    """이골(30도)에서 반시계 쪽 이의 옆면이 반지름 r 인 자리의 각"""
    a, b = np.array(pol(RR, 30)), np.array(pol(RT, 60))
    lo, hi = 0.0, 1.0
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if np.hypot(*(a + (b - a) * m)) < r else (lo, m)
    return math.degrees(math.atan2(*(a + (b - a) * lo)[::-1]))


@lru_cache(None)
def notch():
    """이골의 턱(이골이 30도인 자리): 반시계 쪽은 가파른 면, 시계 쪽은 비탈"""
    a = flank(NOT_R[1])
    p, q = pol(NOT_R[1], a), pol(NOT_R[0], a - NOT_LEAN)
    r = pol(NOT_R[2], 60.0 - flank(NOT_R[2]))
    return Polygon([p, q, pol(NOT_M[1], a - NOT_M[0]), r, pol(30.0, 60.0 - flank(NOT_R[2])), pol(30.0, a)])


@lru_cache(None)
def made_star():
    """실제로 만드는 별: 이끝 0.25, 구석 0.25 둥글림"""
    return star().buffer(-0.25, 8).buffer(0.25, 8).buffer(0.8, 16).buffer(-0.8, 16)


@lru_cache(None)
def _fat(r):
    """별을 r 만큼 부풀린 윤곽의 반지름을 방향마다 적은 표(별은 바퀴 축에서 어느 쪽으로 보아도 둘레를 한 번만 만나고 60도마다 되풀이됨). 돌려줌: 60도를 FN 칸으로 나눈 반지름"""
    c = shapely.get_coordinates(shapely.segmentize(orient(star().buffer(r - 0.002, 32)).exterior, 0.02))[:-1]
    a, d = np.degrees(np.unwrap(np.arctan2(c[:, 1], c[:, 0]))), np.hypot(*c.T)
    k = np.nonzero((a >= a[0] - 1e-9) & (a <= a[0] + 2 * PIT + 5))[0]
    back = np.diff(a).min()
    if back < -0.02:
        raise RuntimeError(f"별 둘레를 두 번 만남 {back}")
    o = np.argsort(a[k], kind="stable")
    g = math.ceil(a[0] / PIT) * PIT + PIT * np.arange(FN + 1) / FN
    return np.interp(g, a[k][o], d[k][o]).tolist()


FN = 12000


def pin_at(z, off=(0.0, 0.0)):
    """태핏 핀. z: 팔 각(도)"""
    c, s = math.cos(z * DEG), math.sin(z * DEG)
    return A_[0] + PT[0] * c - PT[1] * s + off[0], A_[1] + PT[0] * s + PT[1] * c + off[1]


@lru_cache(None)
def click_pin():
    """멈춤 폴의 굴대: 폴이 턱에 앉은 자리(바퀴가 놓이는 각에서 BACK 만큼 뒤로 온 때)에서 미는 줄이 면의 법선보다 LEANC 만큼 안쪽을 향하게 정함"""
    n = seat_nose()
    f = RHO0 - BACK + 60.0 * CK + flank(NOT_R[1])          # 가파른 면의 방향(바퀴 축에서)
    th = f - 90.0 + NOT_TILT() + LEANC
    return pol(LK, th, n), th - 180.0


def NOT_TILT():
    """가파른 면이 반지름 방향에서 기운 각"""
    a = flank(NOT_R[1])
    p, q = pol(NOT_R[1], a), pol(NOT_R[0], a - NOT_LEAN)
    return math.degrees(math.atan2(p[1] - q[1], p[0] - q[0])) - a


@lru_cache(None)
def seat_nose():
    """가파른 면과 비탈에 함께 닿은 멈춤 폴의 코 원 가운데(세계 방향)"""
    g = put(star().buffer(RC - 0.002, 32), RHO0 - BACK + 60.0 * CK)
    a = RHO0 - BACK + 60.0 * CK + 30.0
    c = [q for q in shapely.get_coordinates(g.exterior) if abs((math.degrees(math.atan2(q[1], q[0])) - a + 180) % 360 - 180) < 32]
    return tuple(min(c, key=lambda q: math.hypot(*q)))


class Sim:
    """팔 각 z 를 조금씩 옮기며 태핏(제 무게로 멈춤 턱까지 내려옴), 별 바퀴, 멈춤 폴(제 무게로 내려앉음)을 풂.
    e: 윤곽이 저마다 한쪽으로 통통한 양, off·offc: 태핏 핀과 멈춤 폴 굴대가 바퀴에 대해 밀린 양, drag: 내려오는 태핏이 바퀴를 멈춤 폴에 걸리는 데까지 뒤로 끎"""

    def __init__(self, e=0.0, z=None, off=(0.0, 0.0), offc=(0.0, 0.0), drag=False, rho=None):
        self.ft, self.fc, self.off, self.offc, self.drag = _fat(RN + 2 * e), _fat(RC + 2 * e), off, offc, drag
        self.z, self.rho, self.f = SWING[0] if z is None else z, RHO0 if rho is None else rho, 0.0
        c, a = click_pin()
        self.c, self.lam0 = (c[0] + offc[0], c[1] + offc[1]), a
        self.lam = a - 40.0
        self.sit()

    def _in(self, g, p, rho):
        """점 p 가 rho 만큼 돌아간 별(부풀린 윤곽 g) 안인가"""
        a = ((math.degrees(math.atan2(p[1], p[0])) - rho) % PIT) * FN / PIT
        k = min(int(a), FN - 1)
        return math.hypot(*p) < g[k] + (g[k + 1] - g[k]) * (a - k)

    def th(self, f=None, rho=None):
        """태핏 코가 바퀴에 파고드나"""
        return self._in(self.ft, pol(L_NOSE, self.z + LT0 - (self.f if f is None else f), pin_at(self.z, self.off)), self.rho if rho is None else rho)

    def ch(self, lam=None, rho=None):
        return self._in(self.fc, pol(LK, self.lam if lam is None else lam, self.c), self.rho if rho is None else rho)

    def sit(self):
        """멈춤 폴이 제 무게로 닿는 데까지(반시계가 바퀴 쪽)"""
        a = self.lam
        if self.ch(a):
            while self.ch(a):
                a -= 0.05
            lo, hi = a + 0.05, a
        else:
            while not self.ch(a + 0.05) and a < self.lam0 + 8:
                a += 0.05
            lo, hi = a + 0.05, a
        for _ in range(7):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if self.ch(m) else (lo, m)
        self.lam = hi

    def fall(self):
        """태핏이 제 무게로 닿는 데까지, 많아야 멈춤 턱까지"""
        f = self.f
        if self.th(f):
            while self.th(f):
                f += 0.05
                if f > 60:
                    raise RuntimeError("태핏이 못 접힘")
            lo, hi = f - 0.05, f
        else:
            while f > 0 and not self.th(max(f - 0.05, 0.0)):
                f = max(f - 0.05, 0.0)
            if f == 0:
                self.f = 0.0
                return
            lo, hi = max(f - 0.05, 0.0), f
        for _ in range(7):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if self.th(m) else (lo, m)
        self.f = hi

    def back(self, most=40.0):
        """바퀴를 시계 쪽으로 돌려 봄: 멈춤 폴이 걸려 못 갈 때까지"""
        go = 0.0
        while go < most:
            r = self.rho - 0.05
            if self.ch(rho=r):
                q = next((d for d in (-0.02, -0.05, -0.1, -0.2, -0.4, 0.02, 0.05, 0.1, 0.2) if not self.ch(self.lam + d, r)), None)
                if q is None:
                    return go
                self.lam += q
            self.rho = r
            self.sit()
            go += 0.05
        return go

    def step(self, z):
        up, self.z = z < self.z, z
        if up and self.th():
            f = next((f for f in np.arange(self.f, -0.01, -0.05) if not self.th(max(f, 0.0))), None)
            if f is not None:
                self.f = max(float(f), 0.0)
            else:                                                             # 멈춤 턱에 기댄 채 이를 밂
                self.f = 0.0
                r = next((0.01 * i for i in range(1, 400) if not self.th(0.0, self.rho + 0.01 * i)), None)
                if r is None:
                    raise RuntimeError("못 밂")
                self.rho += r
                self.sit()
        elif not up and self.th() and self.drag:
            self.back()
        self.fall()

    def stroke(self, a, b, n):
        out = []
        for i in range(1, n + 1):
            self.step(a + (b - a) * i / n)
            out.append((self.z, self.rho, self.f, self.lam))
        return out


NS = 320                                          # 한쪽으로 가는 걸음 수(약 0.1도마다)


@lru_cache(None)
def cycle(e=0.0, off=(0.0, 0.0), offc=(0.0, 0.0), drag=True, sw=None, n=NS):
    """되풀이되는 한 왕복(둘째 왕복): [(팔 각, 바퀴 각, 접힘, 멈춤 폴 각)]. 앞 n 개는 올라가는 쪽, 뒤 n 개는 내려오는 쪽"""
    sw = sw or SWING
    s = Sim(e, sw[0], off, offc, drag)
    s.stroke(*sw, n)
    s.stroke(*sw[::-1], n)
    return tuple(s.stroke(*sw, n) + s.stroke(*sw[::-1], n))


# ═════════════════ 평면 윤곽 ═════════════════
def to_tap(g, s):
    """바퀴 축이 원점인 그림을 태핏에서 본 것으로(핀이 원점, +x 가 코 쪽, +y 가 아래)"""
    q = pin_at(s[0])
    return affinity.rotate(affinity.translate(g, -q[0], -q[1]), -(s[0] + LT0 - s[2]), origin=(0, 0))


def to_click(g, s):
    c = click_pin()[0]
    return affinity.rotate(affinity.translate(g, -c[0], -c[1]), -s[3], origin=(0, 0))


@lru_cache(None)
def sweeps():
    """태핏과 멈춤 폴에서 본, 한 왕복 동안 별이 지나는 자리(바퀴가 멈춤 폴에 걸리는 데까지 끌려올 때와 안 끌려올 때)"""
    st = star().simplify(0.02)
    ss = cycle()[::2] + cycle(drag=False)[::2]
    return tuple(unary_union([f(put(st, s[1]), s) for s in ss]).buffer(0) for f in (to_tap, to_click))


def trim(g, i, c, r):
    """윤곽 g 에서 별이 지나는 자리를 0.1 띄워 깎고(코 원 둘레만 딱 맞게), 코 원을 다시 붙임"""
    sw, nose = sweeps()[i], circ(r, c, 64)
    return big(g.difference(sw.buffer(0.1, 8).difference(circ(r + 0.4, c))).difference(sw).union(nose))


def sector(r0, r1, a0, a1):
    a = np.linspace(a0, a1, 65)
    return Polygon([pol(r1, q) for q in a] + ([pol(r0, q) for q in a[::-1]] if r0 else [(0.0, 0.0)]))


def bent(g, a, b, n=78):
    """윤곽 g 가 원점 둘레로 a 도에서 b 도까지 도는 동안 지나는 자리"""
    return unary_union([put(g, t) for t in np.linspace(a, b, n)])


@lru_cache(None)
def stub_plan():
    """태핏에 솟은 턱(핀이 원점, 태핏에서 본 자리)"""
    a, b, h, m = STUB
    return sector(a, b, m - h, m + h).buffer(-1.0, 16).buffer(1.0, 16)


@lru_cache(None)
def slot_plan():
    """팔 끝을 꿰뚫은 굽은 홈(태핏 핀이 원점, 태핏이 쉴 때 태핏에서 본 자리): 한끝은 태핏이 쉴 때, 다른 끝은 FMAX 만큼 접혔을 때 턱에 닿음"""
    _, _, h, m = STUB
    return bent(stub_plan(), 0.0, -FMAX).buffer(SLOT_C, 16).intersection(sector(0, 60.0, m - h - FMAX, m + h))


@lru_cache(None)
def head_plan():
    """태핏의 판(핀이 원점, +x 가 코 쪽, +y 가 아래). 둥근 끝이 핀과 같은 중심이라 앞판과의 틈이 늘 같음"""
    lean = Polygon([pol(HEAD_LEAN[0], HEAD_A[0]), pol(60.0, HEAD_A[0] + HEAD_LEAN[1]), pol(80.0, HEAD_A[0] - 30.0), pol(HEAD_LEAN[0], HEAD_A[0] - 30.0)])      # 위쪽 옆면을 바깥으로 갈수록 뒤로 눕혀, 접힐 때 손가락이 밖으로 밀려나게 함
    return unary_union([circ(TIP_R - 0.6, n=256), stub_plan().buffer(0.4), sector(0, HEAD_R, *HEAD_A).difference(lean).buffer(-HEAD_C, 32).buffer(HEAD_C, 32)]).buffer(4.0, 32).buffer(-4.0, 32)


@lru_cache(None)
def rim_plan():
    """태핏 머리의 두꺼운 테"""
    return big(head_plan().difference(circ(HEAD_I, n=256))).buffer(-1.0, 16).buffer(1.0, 16)


@lru_cache(None)
def ring_plan():
    return big(head_plan().intersection(sector(RING[0], RING[1], HEAD_A[0] + 6.0, HEAD_A[1] + 4.0)).buffer(-1.0, 16).buffer(1.0, 16))


@lru_cache(None)
def foot_plan():
    """태핏의 발: 별 바퀴와 같은 높이, 늘 앞판 뒤에 숨음"""
    near = sweeps()[0].buffer(BEAK_G[0], 8).union(sweeps()[0].intersection(box(0, -60, 80, -0.5)).buffer(BEAK_G[0] + 0.12, 8))
    body = sector(HEAD_I - 3.0, FOOT_OUT, *FOOT_A).difference(sweeps()[0].buffer(1.5 * GAP, 16)).buffer(-1.2, 16).buffer(1.2, 16)
    beak = Polygon([(L_NOSE, RN), (L_NOSE - 1.6, 3.4), (L_NOSE - 6.0, 5.6), (L_NOSE - 14.0, 9.4), (L_NOSE - 14.0, -5.0), (L_NOSE - 6.0, -2.8), (L_NOSE, -RN)]).difference(near).buffer(-0.3).buffer(0.3)
    nose = unary_union([circ(RN, (L_NOSE, 0.0), 32), Point(L_NOSE - 2.2, 0.1).buffer(RN - 0.1)]).convex_hull.difference(sweeps()[0].buffer(BEAK_G[0] * 0.5, 8).difference(circ(RN + 0.6, (L_NOSE, 0.0))))
    return trim(big(unary_union([big(body), big(beak), nose]).buffer(0.4, 16).buffer(-0.4, 16)), 0, (L_NOSE, 0.0), RN)


@lru_cache(None)
def tap_plan():
    return head_plan().union(foot_plan())


CL = ((14.0, -12.0, 11.7), (26.0, -15.0, 11.7), (34.5, -12.0, 7.0))      # 멈춤 폴의 몸통을 이루는 원들(굴대가 원점, +x 가 코 쪽, -y 가 위)


@lru_cache(None)
def click_far():
    """멈춤 폴의 부리가 비켜야 할 자리: 둘레로 0.66, 가파른 면 쪽은 BEAK_G 만큼 물러남"""
    g = sweeps()[1]
    return g.buffer(0.66, 8).union(g.intersection(box(0, -60, 80, -0.5)).buffer(BEAK_G[1], 8))


@lru_cache(None)
def click_plan():
    """멈춤 폴(굴대가 원점, +x 가 코 쪽): 왼쪽으로 불룩한 갈고리. 불룩한 무게가 코를 이골로 떨어뜨림"""
    c = [circ(r, (x, y), 64) for x, y, r in CL]
    body = unary_union([unary_union([circ(HUB_C), c[0]]).convex_hull, unary_union(c[:2]).convex_hull, unary_union(c[1:]).convex_hull, unary_union([circ(HUB_C), c[1]]).convex_hull, unary_union([circ(HUB_C), c[2]]).convex_hull])
    body = body.difference(sweeps()[1].buffer(GAP, 16)).union(circ(HUB_C))
    beak = unary_union([circ(RC, (LK, 0.0), 32), circ(4.2, (37.8, -6.6))]).convex_hull.difference(click_far().difference(circ(RC + 0.6, (LK, 0.0))))
    return trim(big(unary_union([big(body), big(beak.buffer(-0.2).buffer(0.2)), circ(RC, (LK, 0.0), 32)]).buffer(3.0, 32).buffer(-3.0, 32).difference(click_far().difference(circ(RC + 0.6, (LK, 0.0))))), 1, (LK, 0.0), RC)


@lru_cache(None)
def click_stop():
    """멈춤 폴이 CSTOP 의 들림만큼 올라갔을 때 등이 닿는 기둥의 가운데(바퀴 축이 원점)"""
    g, (c, a) = click_plan(), click_pin()
    lo, hi = -90.0, -10.0                                                     # 폴에서 본 방향(빼기 쪽이 등)
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if g.distance(Point(pol(CSTOP[0], m))) > CSTOP[1] else (lo, m)
    return pol(CSTOP[0], lo + a - CSTOP[2], c)


CAPS = ((0.0, 0.0, PW_R, 80.0, SK_X), (35.0, 35.0, PC_R, 0.0, SK_C), (16.0, -82.0, PC_R, 135.0, SK_C), (-35.3, -6.0, PC_R, 130.0, SK_C))      # 앞판을 꿴 기둥(바퀴 축이 원점): 자리, 반지름, 가로 꼬치 방향, 길이. 첫째가 바퀴 기둥


@lru_cache(None)
def cover_plan():
    """앞판(바퀴 축이 원점): 별 바퀴, 멈춤 폴, 태핏의 발이 지나는 자리를 다 덮음. 오른쪽 가장자리는 태핏 머리의 둥근 끝을 따라감"""
    c = click_pin()[0]
    k = unary_union([put(click_plan(), s[3], c) for s in cycle()[::8]])
    t = unary_union([put(foot_plan(), s[0] + LT0 - s[2], pin_at(s[0])) for s in cycle()[::4]])
    road = LineString([pin_at(z) for z in np.linspace(SWING[0] + 12.0, SWING[1] - 12.0, 121)]).buffer(HEAD_R + HEAD_G, 128)
    g = unary_union([circ(RD - COV_M, n=256), circ(CSTOP[1], click_stop()), k, t, *(circ(r, (x, y)) for x, y, r, _, _ in CAPS)]).buffer(COV_M, 32).convex_hull.difference(road)
    return big(g.buffer(-2.0, 32).buffer(2.0, 32))


# 끼임 공통 셈(scratch/pinch/pinch_ref.py 를 옮김. 값이 같은 채로 두 군데만 빠르게 함: slack 의 far, look 의 묶음): 손 10 뉴턴이 천천히 손가락(지름 16)을 12 까지 누르는 힘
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
    bb = {k: shapely.bounds(v) for k, v in G.items()}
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

    def slack(a, b, J, cum):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히)"""
        f, kc = np.full((n, len(J)), 50.0), np.arange(0, n, S)
        most = max(cum[min(k + S, n)] - cum[k] for k in kc) + 0.01

        def far(k, old, moved):
            """틈. 이미 촘촘히 볼 까닭이 없게 먼 점은 거리의 아래쪽 한계(상대를 둘러싼 네모까지, 또는 앞서 잰 틈에서 그동안 움직인 만큼을 뺀 값)로 갈음(고르는 결과는 같음)"""
            q, w = at(a, k, J, np.full(len(J), half)), bb[b][k]
            v = np.hypot(np.maximum(np.maximum(w[0] - q[:, 0], q[:, 0] - w[2]), 0.0), np.maximum(np.maximum(w[1] - q[:, 1], q[:, 1] - w[3]), 0.0)) - half
            if old is not None:
                v = np.where(np.abs(old) - moved > most, np.sign(old) * (np.abs(old) - moved), v)
            m = np.abs(v) <= most
            m |= (v < 0) & (np.abs(old) - moved <= most if old is not None else True)
            if m.any():
                v[m] = dist(q[m], G[b][k]) - half
            return v
        co = []
        for i, k in enumerate(kc):
            co.append(far(k, co[-1] if i else None, cum[k] - cum[kc[i - 1]] if i else 0.0))
        for i, k in enumerate(kc):
            e = min(k + S, n)
            f[k:e] = co[i]
            c1 = co[(i + 1) % len(kc)] if e < n or cyclic else np.zeros(len(J))
            jj = np.nonzero(np.minimum(np.abs(co[i]), np.abs(c1)) < cum[e] - cum[k] + 1e-6)[0]
            if not len(jj):
                continue
            g0, g1 = co[i][jj], c1[jj]
            for q in range(k + 1, e):                             # 앞뒤 한 자세까지 부호가 안 바뀜이 뻔한 점은 부호만 맞춰 둠
                s0, s1 = np.abs(g0) > cum[q + 1] - cum[k] + 1e-6, np.abs(g1) > cum[e] - cum[q - 1] + 1e-6
                v, m = np.where(s0, g0, g1), ~(s0 | s1)
                if m.any():
                    v[m] = dist(at(a, q, J[jj[m]], np.full(int(m.sum()), half)), G[b][q]) - half
                f[q, jj] = v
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
            p16, seen_ = at(a, back, np.full(len(back), J[j]), np.full(len(back), fing / 2)), None
            for i0 in range(0, len(back), 12):                    # 가까운 자세부터 묶음으로 보다가 처음 들어가는 자세를 찾으면 그만
                bk, pk = back[i0:i0 + 12], p16[i0:i0 + 12]
                got = np.ones(len(bk), bool)
                for o in [b] + obs:
                    got[got] = dist(pk[got], G[o][bk[got]]) >= fing / 2 - (0.0 if o == b else 0.3)
                    if not got.any():
                        break
                if got.any():
                    seen_ = i0 + int(np.argmax(got))
                    break
            if seen_ is None:
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:seen_ + 1]                               # 마지막으로 들어갈 수 있던 자세부터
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
        if shapely.distance(G[a][::24], G[b][::24]).min() >= squeeze and shapely.distance(G[a], G[b]).min() >= squeeze:
            continue                                              # 드문드문 보아 가까운 때가 있으면 다 재지 않음
        cum, m, ring = np.concatenate([[0.0], np.cumsum(mv[a] + mv[b])]), len(E[a][0]), E[a][2]
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J, cum)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2, cum), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


def by_tap(g, f=0.0):
    """태핏에 붙은 그림을 f 만큼 접힌 자세로 팔에 옮김(팔 받침점이 원점, +x 가 팔 방향)"""
    return put(g, LT0 - f, PT)


@lru_cache(None)
def arm_plan():
    """팔(받침점이 원점, +x 가 팔 방향)"""
    tip = circ(ARM_T, PT, 256)                                                # 태핏 핀과 중심이 같은 원이라 태핏이 접혀도 머리의 테와 틈이 안 변함
    h = (SWING[0] - SWING[1]) / 2 + ASTUB[2] + TAIL[1]
    tail = sector(0, ASTUB[1] + SLOT_C + TAIL[0], TDIR - h, TDIR + h).buffer(-3.0, 32).buffer(3.0, 32)
    return unary_union([circ(HUB_A, n=256), LineString([(0, 0), PT]).buffer(ARM_W, 64), tip, tail]).buffer(4.0, 32).buffer(-4.0, 32)


ADIR = math.degrees(math.atan2(PT[1], PT[0]))     # 팔 방향에서 태핏 핀이 비켜난 각
TDIR = ADIR + 180.0                               # 팔 꼬리의 방향


def _asec(h, d=0.0):
    a, b, _ = ASTUB
    return sector(a, b, TDIR - h, TDIR + h).buffer(-1.0, 16).buffer(1.0 + d, 16)


@lru_cache(None)
def stop_plan():
    """받침판에서 솟은 팔의 멈춤 턱(팔 받침점이 원점, 세계 방향)"""
    return put(_asec(ASTUB[2]), sum(SWING) / 2)


@lru_cache(None)
def groove_plan():
    """팔을 꿰뚫은 굽은 홈(팔 받침점이 원점, 팔 방향): 두 끝이 SWING 의 두 끝에서 턱에 닿음"""
    h = (SWING[0] - SWING[1]) / 2
    ends = sector(0, 60.0, TDIR - h - ASTUB[2], TDIR + h + ASTUB[2])
    return bent(_asec(ASTUB[2]), -h, h).buffer(SLOT_C, 16).intersection(ends)


@lru_cache(None)
def arm_front():
    """두 홈을 뚫은 팔"""
    return arm_plan().difference(groove_plan()).difference(by_tap(slot_plan()))


@lru_cache(None)
def spine_plan():
    """팔 앞면의 등줄기(팔 받침점이 원점, 팔 방향)"""
    return LineString([(0.0, 0.0), PT]).buffer(SPINE[0], 32)


@lru_cache(None)
def pad_plan():
    """팔 뒷면을 받치는 받침판의 솟은 자리(팔 받침점이 원점, 세계 방향). 멈춤 턱의 뿌리도 함께 두껍게 함. 늘 팔 뒤에 숨음"""
    m, h = sum(SWING) / 2 + TDIR, ASTUB[2] + 4.0
    rib = LineString([(0.0, 0.0), pol(RIB[0] - RIB[1], sum(SWING) / 2 + ADIR)]).buffer(RIB[1], 32)
    return unary_union([circ(HUB_A - 0.4, n=256), rib]).union(sector(0, ASTUB[1] + 3.0, m - h, m + h).buffer(-1.5, 16).buffer(1.5, 16))


@lru_cache(None)
def base_plan():
    """받침판(바퀴 축이 원점)"""
    m = lambda g: g.buffer(MARGIN, 32)                                        # noqa: E731
    g = unary_union([cover_plan().buffer(1.0), m(unary_union([put(arm_plan(), z, A_) for z in np.linspace(*SWING, 9)])), m(unary_union([put(head_plan(), s[0] + LT0 - s[2], pin_at(s[0])) for s in cycle()[::8]])), *(circ(8.0, (K.hole(h)[0] - OW[0], K.hole(h)[1] - OW[1])) for h in EARS)])
    return g.convex_hull.intersection(box(K.BOARD_X[0] + 1.0 - OW[0], K.BASE_TOP + 1.0 - OW[1], 300, K.BOARD_Y[1] - 1.0 - OW[1]))


FLOOR = box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP)
ZX_V, ZX_A = VZ1 + 0.2 + SKR, HUB_Z + AXA + SKR    # 가로 꼬치 가운데의 높이: 앞판을 꿴 기둥들, 팔 기둥
TOP_V, TOP_A = VZ1 + 0.2 + POST_UP, HUB_Z + AXA + POST_UP      # 그 기둥들의 앞 끝
XA_A = 174.0                                      # 팔 기둥의 가로 꼬치가 놓인 방향


# ═════════════════ 손가락 끼임 ═════════════════
@lru_cache(None)
def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽, 앞면 높이). e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    ex = lambda c, a, L: put(box(-L / 2, -SKR, L / 2, SKR), a, c)             # noqa: E731
    w = lambda g: affinity.translate(g, *OW)                                  # noqa: E731
    caps = {f"앞판 기둥 {i + 1}": ("fix", fat(circ(r, (x + OW[0], y + OW[1]))).union(ex((x + OW[0], y + OW[1]), a, L)), TOP_V) for i, (x, y, r, a, L) in enumerate(CAPS)}
    return {"앞판": ("fix", fat(w(cover_plan())), VZ1), "팔": ("A", fat(arm_front()), AZ1), "팔 등줄기": ("A", fat(spine_plan()), SPINE[1]), "팔 통": ("A", fat(circ(HUB_A, n=256)), HUB_Z),
            "태핏": ("T", fat(tap_plan()), TZ1), "태핏 머리": ("T", fat(rim_plan()), HZ1), "태핏의 턱": ("T", fat(stub_plan()), STUB_Z), "손잡이": ("A", fat(circ(KN_R, PT)), HTOP),
            "팔 밑 원판": ("fix", fat(circ(FLOOR_P[0], OA, 256)), FLOOR_P[1]), "팔 밑 받침": ("fix", fat(affinity.translate(pad_plan(), *OA)), PAD_Z), "팔 멈춤 턱": ("fix", fat(affinity.translate(stop_plan(), *OA)), AST_Z), **caps, "팔 기둥": ("fix", fat(circ(PA_R, OA)).union(ex(OA, XA_A, SK_X)), TOP_A),
            "멈춤 폴 위의 턱": ("fix", fat(w(circ(CSTOP[1], click_stop()))), CSTOP[3]), "멈춤 폴 기둥": ("fix", fat(circ(PK_R, (click_pin()[0][0] + OW[0], click_pin()[0][1] + OW[1]))), VZ1), "받침판": ("fix", fat(w(base_plan())), Z_BASE), "바닥판": ("fix", FLOOR, 70.0)}


LEV_H = LP + KN_R                                                             # 팔을 바로 밀 수 있는 가장 먼 자리: 손잡이


@lru_cache(None)
def lever(z, f, of):
    """앞판 밖으로 나와 손이 닿는 태핏의 가장 먼 자리까지의 거리. of: 팔 받침점('A') 또는 태핏 핀('T')에서"""
    q = pin_at(z)
    g = put(tap_plan(), z + LT0 - f, q).difference(cover_plan())
    c = A_ if of == "A" else q
    return max(math.hypot(x - c[0], y - c[1]) for x, y in shapely.get_coordinates(g))


@lru_cache(None)
def pinch_paths():
    """손으로 움직일 수 있는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 볼 방향)]"""
    c, out = cycle()[::2], []
    n = len(c) // 2
    # 팔을 미는 손: 태핏이 턱에 닿아 팔과 한 몸이면 태핏까지, 접혀 따로 놀면 팔 끝까지(태핏을 바로 돌리는 손은 아래 길에서 따로)
    tr = lambda p: [(LEV_H if a[2] > 0.05 and b[2] > 0.05 else max(LEV_H, lever(a[0], 0.0, "A"))) * abs(b[0] - a[0]) * DEG for a, b in zip(p, p[1:])] + [0.0]      # noqa: E731
    lap = c[n - 1:] + tuple((a, b + 60.0 * round((c[-1][1] - c[0][1]) / 60.0 + 1e-9), f, m) for a, b, f, m in c[:n])
    out.append(("손잡이로 한 왕복", lap, tr(lap), (1,)))
    dn = c[n - 1:]
    cut = next((i for i in range(len(dn) - 1, 0, -1) if dn[i - 1][2] - dn[i][2] > 1.0), len(dn))
    out.append(("내려오다 말고 다시 올림", dn[:cut], tr(dn[:cut]), (-1,)))
    k = [i for i in range(1, n) if c[i][1] - c[i - 1][1] > 1e-4]
    for j in (k[len(k) // 3], k[2 * len(k) // 3], k[-1]):                     # 밀다 말고 내림
        q = [(a, c[j][1], 0.0, c[j][3]) for a, *_ in c[:j + 1]]
        out.append((f"올리다 {c[j][0]:.0f}도에서 도로 내림", q, tr(q), (-1,)))
    zs = tuple(SWING[0] + (SWING[1] - SWING[0]) * i / 8 for i in range(9))
    for z in zs:
        s = Sim(0.0)
        s.stroke(*SWING, NS)
        s.stroke(SWING[1], z, NS)
        p = [(z, s.rho, s.f, s.lam)]
        q = [(z, p[0][1], max(p[0][2], 0.0) + 0.4 * i, p[0][3]) for i in range(int((FMAX - max(p[0][2], 0.0)) / 0.4) + 1)]
        out.append((f"팔이 {z:.0f}도일 때 태핏을 손으로 들었다 내림", q, [max(lever(z, 0.0, 'T'), lever(z, s[2], 'T')) * 0.4 * DEG for s in q], (1, -1)))
    return out


def pinch(e=0.0, thin=False, step=0.5, only=None):
    """공통 셈. 예외 없음: 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌. 돌려줌 {길: {짝: (힘, 벌어진 각, 점, 팔 각)}}"""
    out, B = {}, nip_bodies(e)
    kw = dict(fing=10.0, squeeze=7.5) if thin else {}
    for nm, ps, tr, dirs in pinch_paths():
        if only and only not in nm:
            continue
        P_ = []
        for s in ps:
            q = pin_at(s[0])
            P_.append(dict(W=(s[1] * DEG, OW), A=(s[0] * DEG, OA), T=((s[0] + LT0 - s[2]) * DEG, (q[0] + OW[0], q[1] + OW[1])), fix=(0.0, (0.0, 0.0))))
        t = np.array(tr)
        q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=step, cyclic=False, dirs=dirs, first=False, open_max=180.0, **kw)      # noqa: B023
        out[nm] = {k: (v["F"], v["ang"], v["pt"], ps[v["at"][0]][0]) for k, v in q.items()}
    return out


# ═════════════════ 입체 ═════════════════
WALL = 1.6                                        # 벽 4겹(0.4 mm 노즐)
P_BORE = 5.0                                      # 팔 기둥 속 구멍: 벽 4겹이 안팎으로 맞닿아 기둥이 속까지 참
W_BORE = 2.0                                      # 바퀴 기둥 속 구멍
CAP_B = 7.6                                       # 앞판을 받치는 기둥 아래쪽의 반지름(위쪽 PC_R 과의 턱에 앞판이 얹힘)
BORE_Z = 30.6                                     # 팔 끝 통 속 구멍의 깊이(뒤판에서)
PIN_Z = 30.0                                      # 태핏 핀의 끝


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
def windows():
    """앞판의 창(바퀴 축이 원점): 폭이 좁아 눌린 가는 손가락(7.5)도 못 들어가는 긴 창을 나란히 뚫음"""
    a, b, L, d = WIN
    bars = unary_union([box(-L / 2 + i * (L + b), -a / 2 + j * (a + b), L / 2 + i * (L + b), a / 2 + j * (a + b)) for i in range(-6, 7) for j in range(-14, 15)])
    keep = unary_union([circ(r + 3.0, (x, y)) for x, y, r, _, _ in CAPS] + [circ(PK_R + 3.0, click_pin()[0])])
    g = affinity.rotate(bars, d, origin=(0, 0)).difference(keep).intersection(cover_plan().buffer(-2.8)).buffer(-1.0, 16).buffer(1.0, 16)
    return unary_union([q for q in getattr(g, "geoms", [g]) if q.area > 12.0])


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표)"""
    a = (OA[0] - OW[0], OA[1] - OW[1])
    m = K.prism(base_plan(), 0.0, Z_BASE) + _cyl(FLOOR_P[0], Z_BASE - 0.01, FLOOR_P[1], *a) + K.prism(affinity.translate(pad_plan(), *a), Z_BASE - 0.01, PAD_Z) + K.prism(affinity.translate(stop_plan(), *a), PAD_Z - 0.01, AST_Z)
    for i, (x, y, r, d, _) in enumerate(CAPS):
        m = m + _cyl(r, Z_BASE - 0.01, TOP_V, x, y)
        if i:
            m = m + _cyl(CAP_B, Z_BASE - 0.01, VZ0, x, y)
    m = m + _cyl(CSTOP[1], Z_BASE - 0.01, CSTOP[3], *click_stop()) + _cyl(PK_R, Z_BASE - 0.01, VZ1, *click_pin()[0]) + _cyl(PA_R, PAD_Z - 0.01, TOP_A, *a)
    m = m - _cyl(W_BORE, 1.6, 90.0) - _cyl(P_BORE, 1.6, 90.0, *a) - cross_hole(ZX_A, XA_A, a)
    for x, y, r, d, _ in CAPS:
        m = m - cross_hole(ZX_V, d, (x, y))
    m = m.translate((*OW, 0.0))
    for h in H_B:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BASE + 1.0, *K.hole(h), 32)
    return tidy(m)


DENT = (10.4, 1.6, 0.8)                           # 앞면을 알려 주는 동그란 홈: 바퀴 축에서의 거리, 반지름, 깊이
DENT_A = 24.0                                     # 바퀴의 홈을 이뿌리의 턱에서 돌려놓은 각(사이 살을 두껍게)


def dents(at, z):
    return sum((_cyl(DENT[1], z - DENT[2], z + 1.0, *p, 32) for p in at), mf.Manifold())


@lru_cache(None)
def star_local():
    return tidy(K.prism(made_star(), WZ0, WZ1) - _cyl(PW_R + CLR, 0.0, 40.0) - dents([pol(DENT[0], DENT_A + 120.0 * i) for i in range(3)], WZ1))


@lru_cache(None)
def click_local():
    return tidy(K.prism(click_plan(), TZ0, LZ1) - _cyl(PK_R + CLR, 0.0, 40.0) - dents([(CL[1][0], CL[1][1])], LZ1))


@lru_cache(None)
def cover_asm():
    g = cover_plan().difference(windows()).difference(unary_union([circ(r + CLR, (x, y)) for x, y, r, _, _ in CAPS])).difference(circ(PK_R + CLR, click_pin()[0]))
    return tidy(K.prism(g, VZ0, VZ1).translate((*OW, 0.0)))


@lru_cache(None)
def arm_local():
    m = K.prism(arm_front(), AZ0, AZ1) + K.prism(spine_plan(), AZ1 - 0.01, SPINE[1]) + _cyl(HUB_A, AZ0, AZ1) + _cyl(HUB_N, AZ0, HUB_Z) + _cone(HUB_N, HUB_F, HUB_Z - 1.2 - HUB_F + HUB_N, HUB_Z - 1.2) + _cyl(HUB_F, HUB_Z - 1.201, HUB_Z) + _cyl(KN_R, AZ0, HTOP - 1.0, *PT) + _cone(KN_R, KN_R - 1.0, HTOP - 1.001, HTOP, *PT)
    r = TP_R + CLR
    return tidy(m - _cyl(PA_R + CLR, 0.0, 60.0) - _cyl(r, 0.0, BORE_Z, *PT) - _cone(r, 0.3, BORE_Z - 0.001, BORE_Z + r - 0.3, *PT))


@lru_cache(None)
def tap_local():
    m = K.prism(tap_plan(), TZ0, TZ1) + K.prism(ring_plan(), TZ1 - 0.01, RING[2]) + K.prism(rim_plan(), TZ1 - 0.01, HZ1) + K.prism(stub_plan(), TZ1 - 0.01, STUB_Z) + _cyl(TP_R, TZ1 - 0.01, PIN_Z - 1.0) + _cone(TP_R, TP_R - 1.0, PIN_Z - 1.001, PIN_Z)
    dent = circ(RING[0] + 0.5, n=256).difference(circ(TP_R + 1.5)).difference(stub_plan().buffer(2.0)).buffer(-0.8).buffer(0.8)
    return tidy(m - K.prism(dent, THIN, RING[2] + 0.01) - _cyl(TP_R - 2 * WALL, TZ0 + 1.2, 60.0))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def pin_xy(z):
    q = pin_at(z)
    return q[0] + OW[0], q[1] + OW[1]


def cap_xy(i):
    return CAPS[i][0] + OW[0], CAPS[i][1] + OW[1]


def click_xy():
    return click_pin()[0][0] + OW[0], click_pin()[0][1] + OW[1]


COVER_SK = tuple(f"앞판 꼬치 {i + 1}" for i in range(len(CAPS)))


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T)), "앞판": cover_asm(), "팔 축 꼬치": cross_sk(ZX_A, XA_A, OA, SK_X)}
    st.update({k: cross_sk(ZX_V, CAPS[i][3], cap_xy(i), CAPS[i][4]) for i, k in enumerate(COVER_SK)})
    st.update({f"받침판 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


def movers(s):
    z, rho, f, lam = s
    return {"별 바퀴": _place(star_local(), rho, OW), "멈춤 폴": _place(click_local(), lam, click_xy()), "태핏": _place(tap_local(), z + LT0 - f, pin_xy(z)), "팔": _place(arm_local(), z, OA)}


def all_solids(s):
    return {**statics(), **movers(s)}


def _over(part, of=2):
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침(바퀴가 멈춤 폴까지 끌려오는 왕복과 안 끌려오는 왕복): (최대, 어디, 자세 수, 바퀴를 1.5도 되돌렸을 때 태핏이 파고드는 부피의 최솟값(미는 자세만))"""
    st = statics()
    ps = [(c, i) for c in (cycle(), cycle(drag=False)) for i in sorted({*range(0, 2 * NS, 9), 0, NS - 1, NS, 2 * NS - 1})][part::of]
    worst, who, bite = 0.0, "", 1e9
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b]) if {a, b} != {"뒤판", "바닥판"} else 0.0
            if v > worst:
                worst, who = v, f"{a}~{b}"
    for c, i in ps:
        m = movers(c[i])
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(팔 {c[i][0]:.1f}도)"
        if 0 < i < NS and c[i][1] > c[i - 1][1] + 1e-3:                       # 태핏이 바퀴를 밀고 있는 자세
            bite = min(bite, hit(m["태핏"], _place(star_local(), c[i][1] - 1.5, OW)))
    return worst, who, len(ps), bite


def over_0():
    return _over(0)


def over_1():
    return _over(1)


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
RHO, G_ACC, HOLD = 1.24e-3, 9.81e-3, 50.0         # 플라스틱 밀도(g/세제곱 mm), 1 g 이 누르는 힘(뉴턴), 한 손으로 붙잡는 힘(n139)
LIM_X, LIM_P, LIM_SK = 20.0 / 2 / 1.1, 30.0 / 2 / 1.1, 70.0 / 2 / 1.1      # 층 사이, 층과 나란한 굽힘, 꼬치
SKIN, E_HI, PEG_PULL, TOL_V = 1.2, 3500.0, 15.0, 0.01
R_J, R_A, R_T, R_C = PW_R + CLR, PA_R + CLR, TP_R + CLR, PK_R + CLR   # 바퀴·팔·태핏·멈춤 폴 구멍 반지름
MID = sum(SWING) / 2
FING_L, FING_NEED = 15.0, 13.2                    # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
Z_H = HTOP - FING_L / 2                           # 손가락이 미는 높이
SLANT = {"곧게": (0.0, 0.0), "위로 15도": (15.0, 0.0), "아래로 15도": (-15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}


@lru_cache(None)
def masses():
    """속이 꽉 찬 무게(g)와 무게 중심(부품 좌표)"""
    out = {}
    for nm, m in (("별 바퀴", star_local()), ("멈춤 폴", click_local()), ("태핏", tap_local()), ("팔", arm_local())):
        t = K.to_mesh(m)
        out[nm] = (float(t.volume) * RHO, tuple(float(v) for v in t.center_mass))
    return out


def tap_ang(s):
    return s[0] + LT0 - s[2]


def cg_arm(nm, a):
    """무게가 태핏(멈춤 폴)의 코를 바퀴 쪽으로 돌리는 팔(mm)"""
    c = masses()[nm][1]
    return -(c[0] * math.cos(a * DEG) - c[1] * math.sin(a * DEG))


def drop_margin(nm, mu):
    """제 무게로 내려오는 힘과 핀 마찰의 비(두 가지 왕복의 가장 나쁜 자세)"""
    r = {"태핏": R_T, "멈춤 폴": R_C}[nm]
    f = {"태핏": tap_ang, "멈춤 폴": lambda s: s[3]}[nm]
    return min(cg_arm(nm, f(s)) for c in (cycle(), cycle(drag=False)) for s in c) / (mu * r)


def contact(nm, s, off=(0.0, 0.0), offc=(0.0, 0.0), e=0.0):
    """그 자세에서 코가 별에 닿은 점, 코가 받는 쪽 법선, 굴대(바퀴 축이 원점), 남은 틈"""
    if nm == "태핏":
        q = pin_at(s[0], off)
        c, r = pol(L_NOSE, tap_ang(s), q), RN
    else:
        q = click_pin()[0][0] + offc[0], click_pin()[0][1] + offc[1]
        c, r = pol(LK, s[3], q), RC
    a = affinity.rotate(Point(c), -s[1], origin=(0, 0))
    b = star().exterior
    p = b.interpolate(b.project(a))
    d = math.hypot(a.x - p.x, a.y - p.y)
    n = pol(1.0, math.degrees(math.atan2(a.y - p.y, a.x - p.x)) + s[1])
    return (c[0] - n[0] * d, c[1] - n[1] * d), n, q, d - r - 2 * e


def ride(nm, c, off=(0.0, 0.0), offc=(0.0, 0.0), e=0.0, every=1):
    """코가 이를 타고 들리는 걸음마다: (팔 각, 이 힘 1 이 드는 팔, 마찰 1 이 막는 팔(나쁜 쪽), 이 힘이 바퀴를 돌리는 팔, 마찰의 그 팔, 무게 팔)"""
    k, out = {"태핏": 2, "멈춤 폴": 3}[nm], []
    for s0, s1 in list(zip(c, c[1:]))[::every]:
        up = s1[2] - s0[2] if nm == "태핏" else s0[3] - s1[3]
        if up < 0.002:                                                        # 들리는 걸음만(내려앉는 걸음은 무게가 함)
            continue
        p, n, q, gap = contact(nm, s1, off, offc, e)
        if gap > 0.03:
            continue
        r, t = (p[0] - q[0], p[1] - q[1]), (n[1], -n[0])
        ang = tap_ang if nm == "태핏" else (lambda v: v[3])                    # 코가 별의 겉을 스쳐 가는 쪽: 마찰은 그 반대로 코를 끎
        L = L_NOSE if nm == "태핏" else LK
        c0, c1 = pol(L, ang(s0), pin_at(s0[0], off) if nm == "태핏" else q), pol(L, ang(s1), q)
        w, a, k_ = (s1[1] - s0[1]) * DEG, (ang(s1) - ang(s0)) * DEG, (p[0] - pol(L, ang(s1), q)[0], p[1] - pol(L, ang(s1), q)[1])
        sl = (c1[0] - c0[0] - a * k_[1] + w * p[1], c1[1] - c0[1] + a * k_[0] - w * p[0])
        if sl[0] * t[0] + sl[1] * t[1] > 0:
            t = (-t[0], -t[1])
        a = tap_ang(s1) if nm == "태핏" else s1[3]
        u = pol(1.0, s1[0] + ADIR + (90.0 if s1[0] > s0[0] else -90.0))       # 태핏 핀이 가는 쪽
        out.append((s1[0], -_x(r, n), _x(r, t), _x(p, n), _x(p, t), cg_arm(nm, a), n[0] * u[0] + n[1] * u[1], t[0] * u[0] + t[1] * u[1]))
    return tuple(out)


def ride_lock(nm, rows):
    """타 넘지 못하고 버티기 시작하는 마찰 계수: 마찰과 핀 마찰이 드는 힘을 이기는 때. 태핏은 그때 이가 태핏 핀을 팔이 가는 쪽으로 끌어 주면(이끝을 넘어 떨어지기 직전) 팔이 막히지 않으므로 핀을 거슬러 미는 때만 셈"""
    R, v = {"태핏": R_T, "멈춤 폴": R_C}[nm], 99.0
    for _, b, f, _, _, _, nu, tu in rows:
        m = 0.0 if b <= 0 else (b / (R + f) if R + f > 0 else 99.0)
        if nm == "태핏" and nu + m * tu >= 0:
            m = max(m, -nu / tu) if tu < 0 else 99.0                          # 마찰이 더 커져 핀을 거슬러 밀기 시작하는 때
        v = min(v, m)
    return v


ALL_OFF = [(0.0, 0.0)] + [pol(2 * CLR, 45.0 * i) for i in range(8)]


@lru_cache(None)
def slide_lock(nm):
    """굴대 틈이 여덟 방향으로 몰렸을 때까지, 바퀴가 끌려오는 왕복과 안 끌려오는 왕복"""
    v = 99.0
    for o in ALL_OFF:
        for dr in (True, False):
            kw = dict(off=o) if nm == "태핏" else dict(offc=o)
            v = min(v, ride_lock(nm, ride(nm, cycle(drag=dr, **kw), **kw)))
    return v


@lru_cache(None)
def drag(nm, mu):
    """이를 타고 넘는 태핏(멈춤 폴)이 바퀴를 거꾸로 끄는 돌림힘의 가장 큰 값"""
    best = 0.0
    R = {"태핏": R_T, "멈춤 폴": R_C}[nm]
    for dr in (True, False):
        for _, b, f, bn, bt, arm, *_ in ride(nm, cycle(drag=dr)):
            den = b - mu * f - mu * R
            if den <= 0:
                return float("inf")
            best = max(best, masses()[nm][0] * G_ACC * (arm + mu * R) / den * abs(bn + mu * bt))
    return best


# ── 손잡이로 팔을 밀기 ──
TAP_K = 1 + 2 * (AZ0 - (TZ0 + TZ1) / 2) / (HUB_Z - AZ0 - 1.0)        # 이가 태핏을 미는 자리는 팔 통보다 뒤라서 통의 두 끝이 짝으로 버틸 때 두 힘의 합의 배수
HUB_M = (AZ0 + HUB_Z) / 2                         # 팔 통의 앞뒤 가운데


def arm_fric(z, side, fwd, e=0.0):
    """손 힘 1 이 만드는 마찰 팔의 합(마찰 1 에)과 돌리는 팔. 손잡이가 앞으로 나와 있어 팔이 옆으로 기우는 것은 팔 통의 앞뒤 두 끝이 짝으로 버팀. 앞뒤로 미는 힘은 앞쪽 가로 꼬치와 뒤쪽 받침 두 곳이 나눠 받는데, 그 두 힘과 축에서의 거리를 곱해 더하면 어디에 닿든 늘 팔 길이와 같음(통의 두 끝이 버틸 때와 견주어 큰 쪽)"""
    c, s, h = math.cos(fwd * DEG), abs(math.sin(fwd * DEG)), HUB_Z - AZ0 - 1.0
    f = (c + 2 * c * abs(z - HUB_M) / h) * (R_A + e)
    return f + s * max(LP, 2 * LP / h * (R_A + e) + HUB_A), LP * c * math.cos(side * DEG)


@lru_cache(None)
def push_rows():
    """올라가며 태핏이 이를 미는 걸음마다: (팔 각, 미는 힘 1 이 팔을 거스르는 팔, 마찰의 그 팔, 바퀴를 돌리는 팔, 마찰의 그 팔, 태핏을 턱 쪽으로 누르는 팔, 마찰의 그 팔, 닿는 점의 바퀴 축에서의 거리, 멈춤 폴이 아직 안 떨어졌나). 마찰은 코가 이를 스치는 쪽의 반대로"""
    out = []
    for c in (cycle(), cycle(drag=False)):
        drop = next(i for i in range(1, NS) if c[i][3] - c[i - 1][3] > 1.0 or i == NS - 1)
        for i in range(1, NS):
            s0, s1 = c[i - 1], c[i]
            if s1[1] - s0[1] < 0.01:
                continue
            (p0, *_), (p, n, q, _) = contact("태핏", s0), contact("태핏", s1)
            c0, c1 = (pol(L_NOSE, tap_ang(s), pin_at(s[0])) for s in (s0, s1))      # 코의 그 자리가 간 양에서 별의 겉이 간 양을 뺌
            w, a = (s1[1] - s0[1]) * DEG, (tap_ang(s1) - tap_ang(s0)) * DEG
            k = (p[0] - c1[0], p[1] - c1[1])
            sl = (c1[0] - c0[0] - a * k[1] + w * p[1], c1[1] - c0[1] + a * k[0] - w * p[0])
            t = (n[1], -n[0])
            if sl[0] * t[0] + sl[1] * t[1] > 0:
                t = (-t[0], -t[1])
            ra, r = (p[0] - A_[0], p[1] - A_[1]), (p[0] - q[0], p[1] - q[1])
            out.append((s1[0], _x(ra, n), _x(ra, t), -_x(p, n), -_x(p, t), _x(r, n), _x(r, t), math.hypot(*p), i <= drop))
    return tuple(out)


@lru_cache(None)
def click_drag(mu):
    """앞으로 도는 바퀴를 멈춤 폴이 붙잡는 돌림힘(멈춤 폴의 무게와 마찰)"""
    return drag("멈춤 폴", mu)


def tap_force(mu, hand=HOLD):
    """손잡이를 hand 로 밀 때 태핏이 이를 미는 가장 큰 힘(바퀴가 꼼짝 않는다고 봄)"""
    return max(hand * LP / max(al + mu * at - mu * TAP_K * R_A, 10.0) for _, al, at, *r in push_rows() if r[-1])


@lru_cache(None)
def hand_need(mu, z, side=0.0, fwd=0.0, load=1.0, e=0.0):
    """바퀴 이끝에 load 뉴턴 짐을 단 채 천천히 미는 손 힘의 가장 큰 값(멈춤 폴, 두 굴대 마찰, 무게까지). 태핏이 미는 힘은 팔 통의 뒤 끝보다 더 뒤에 걸려 통의 두 끝이 짝으로 버팀(TAP_K 배)"""
    f, arm = arm_fric(z, side, fwd, e)
    w = {k: v[0] * G_ACC for k, v in masses().items()}
    ca = masses()["팔"][1]
    wt = max((w["팔"] * -(ca[0] * math.cos(g * DEG) - ca[1] * math.sin(g * DEG)) + w["태핏"] * -(pin_at(g)[0] - A_[0] - 20.0)) for g in np.linspace(*SWING, 9))
    tb = click_drag(mu) + mu * R_J * w["별 바퀴"] + load * (RT + mu * R_J)
    best = 0.0
    for _, al, at, aw, awt, *_ in push_rows():
        p = tb / max(aw + mu * (awt - R_J - e), 1e-3)
        best = max(best, p * (al + mu * (at + TAP_K * (R_A + e))) + 2 * mu * R_A * (w["팔"] + w["태핏"]) + wt)
    return best / (arm - mu * f) if arm > mu * f else float("inf")


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰: 손잡이(쥔 높이와 비스듬한 쪽마다), 태핏이 바퀴를 미는 동안 바퀴 축과 팔 축"""
    out = {}
    for e in (-0.3, 0.0, 0.3):
        for zn, z in (("손잡이 가운데", Z_H), ("손잡이 끝", HTOP)):
            for sn, (a, b) in SLANT.items():
                f, arm = arm_fric(z, a, b, e)
                out[zn + " " + sn] = min(out.get(zn + " " + sn, 99.0), arm / f)
        out["태핏이 바퀴를 밀 때"] = min(out.get("태핏이 바퀴를 밀 때", 99.0), min(aw / max(R_J + e - awt, 0.01) for _, _, _, aw, awt, *_ in push_rows()))
    return out


def seat_line():
    """바퀴가 거꾸로 밀 때 멈춤 폴의 코를 이골 안으로 끌어들이는 각(도): 가파른 면의 법선과, 코에서 굴대로 가는 줄 사이. 0 보다 크면 마찰이 없어도 안 튕겨 나옴"""
    c = cycle()[0]
    p, n, q, gap = contact("멈춤 폴", c)
    st = affinity.rotate(LineString([pol(NOT_R[0], flank(NOT_R[1]) - NOT_LEAN), pol(NOT_R[1], flank(NOT_R[1]))]), RHO0 - BACK + 60.0 * CK, origin=(0, 0))
    a, b = np.array(st.coords)
    d = (b - a) / np.hypot(*(b - a))
    m = np.array([-d[1], d[0]])                                               # 가파른 면에서 코 쪽(바퀴가 시계로 밀 때 코가 받는 힘의 쪽)
    s = seat_nose()
    m = m if (np.array(s) - a) @ m > 0 else -m
    r = np.array([s[0] - q[0], s[1] - q[1]])
    return math.degrees(math.asin(_x(r, m) / LK))                             # + 면 코를 바퀴 쪽(반시계)으로 돌림


# ═════════════════ 뽑기 오차 ═════════════════
ROB = ((0.3, 0.3), (-0.3, 0.3), (0.2, 0.3), (-0.2, 0.3), (0.0, 0.3), (0.3, 0.0), (-0.3, 0.0))
ROB_N = 200                                       # 한쪽으로 가는 걸음 수(약 0.2도마다. 닿음은 0.05도마다 훑고 반씩 좁혀 풂)


def stop_cut(e):
    """윤곽이 e 만큼 통통할 때 팔이 멈춤 턱에 먼저 닿아 한쪽 끝에서 줄어드는 각"""
    return 2 * e / ASTUB[0] / DEG


def stop_room(e, low, oc):
    """멈춤 폴이 가장 높이 들렸을 때(각 low) 그 위의 턱까지 남은 각. 폴과 턱이 저마다 e 통통하고 굴대가 oc 만큼 어긋남"""
    c, a = click_pin()
    g, p, lo, hi = click_plan().buffer(e), Point(click_stop()), 0.0, 40.0
    for _ in range(20):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if put(g, a - m, (c[0] + oc[0], c[1] + oc[1])).distance(p) > CSTOP[1] + e else (lo, m)
    return low - (a - lo)


def _rob(i):
    """모든 윤곽이 한쪽으로 e 통통하고 축 사이가 d 어긋난 채(굴대 틈까지 태핏 핀 여덟 쪽, 멈춤 폴 굴대 네 쪽) 되풀이되는 왕복: (e, d, 한 왕복에 돈 각의 최소, 최대, 가장 큰 접힘, 턱이 홈 끝에 닿는 접힘, 태핏이 타 넘을 때 버티기 시작하는 마찰의 최소, 멈춤 폴이 가장 들렸을 때 그 위의 턱까지 남은 각의 최소, 코 말고 다른 데까지 모두 넣어 태핏과 멈춤 폴이 별 바퀴를 파고드는 넓이의 최대 제곱 mm)"""
    e, d = ROB[i]
    cut, r = stop_cut(e), d + 2 * CLR - 2 * min(e, 0.0)
    sw, got, lk, fo, up = (SWING[0] - cut, SWING[1] + cut), [], 99.0, 0.0, 99.0
    c0, w = click_pin()[0], [0.0, 0.0]
    st, tp, ck = (g.buffer(e).simplify(0.005) for g in (made_star(), foot_plan(), click_plan()))
    for a, b, dr in itertools.product(range(8), range(4), (True, False)):
        o, oc = pol(r, 45.0 * a), pol(r, 90.0 * b + 45.0 * (a % 2))
        s = Sim(e, sw[0], o, oc, dr)
        s.stroke(*sw, ROB_N)
        s.stroke(*sw[::-1], ROB_N)
        r0, c = s.rho, s.stroke(*sw, ROB_N) + s.stroke(*sw[::-1], ROB_N)
        got.append(s.rho - r0)
        fo = max(fo, max(q[2] for q in c))
        lk = min(lk, ride_lock("태핏", ride("태핏", c, o, oc, e, 3)))
        up = min(up, stop_room(e, min(q[3] for q in c), oc))
        for q in c[::4]:
            g = put(st, q[1])
            w[0] = max(w[0], g.intersection(put(tp, tap_ang(q), pin_at(q[0], o))).area)
            w[1] = max(w[1], g.intersection(put(ck, q[3], (c0[0] + oc[0], c0[1] + oc[1]))).area)
    return e, d, min(got), max(got), fo, FMAX - 2 * e / STUB[0] / DEG, lk, up, *w


# ═════════════════ 빠르게 흔들 때(시간 흉내) ═════════════════
def about(m):
    t = K.to_mesh(m)
    t.density = RHO
    return float(t.moment_inertia[2, 2] + t.mass * (t.center_mass[0] ** 2 + t.center_mass[1] ** 2))


@lru_cache(None)
def star_field(e=0.0, h=0.1, R=33.0):
    """별 둘레를 이루는 줄 토막들(줄마다 시작 x, y, 벡터 x, y, 길이의 제곱)과, h mm 네모 칸의 점마다 가장 가까운 토막의 번호. 어느 자리든 칸 네 귀의 토막 넷만 정확히 재면 가장 가까운 점이 나옴"""
    p = np.array(made_star().buffer(e).simplify(0.004).exterior.coords)
    d, m = np.diff(p, axis=0), int(round(2 * R / h)) + 1
    g = -R + h * np.arange(m)
    X, Y = (v.ravel() for v in np.meshgrid(g, g))
    on = np.nonzero(X * X + Y * Y > 81.0)[0]
    at = np.zeros(m * m, np.int64)
    at[on] = shapely.STRtree(shapely.linestrings(np.stack([p[:-1], p[1:]], 1))).nearest(shapely.points(X[on], Y[on]))
    return np.column_stack([p[:-1], d, (d * d).sum(1)]), at, m, h, R


def fast_sim(cases, sec=3.0, dt=2e-5):
    """sec 초 동안 왕복. cases 의 (1초에 왕복 수, 마찰, 꼴, 되튐, 둘레 오차 e, 팔 기둥이 어긋난 (x, y), 멈춤 폴 굴대가 어긋난 (x, y))를 한꺼번에 풂. 꼴: 물결, 갑자기 되돌림, 휙 올림(4분의 1 동안 올리고 천천히 내림). 별 바퀴·태핏·멈춤 폴을 저마다 가로·세로·도는 각이 자유로운 단단한 몸으로 보고, 굴대 틈 CLR 안에서 놀게 하고, 닿은 자리마다 되튀는 힘과 마찰을 주어 풂. 바퀴가 뒤로 끌리는지, 제 힘으로 더 도는지, 멈춤 폴이 튀어 오르는지를 가정하지 않고 힘으로 정함. 처음 자세는 조립 글이 시키는 대로 바퀴가 멈춤 턱에 앉은 자세. 돌려줌: 경우마다 (왕복마다 바퀴가 돈 각들, 새 골을 지나 더 간 가장 큰 각)"""
    KS, G0, TA = 6e7, 9810.0, 2 * math.pi
    rps, mu, shape, bo, er, off, offc = (np.array(v) for v in zip(*cases))
    es = sorted(set(er.tolist()))
    tabs = [star_field(e) for e in es]
    M, h, R = tabs[0][2:]
    seg = np.concatenate([t[0] for t in tabs]).T
    near = np.concatenate([t[1] + sum(len(q[0]) for q in tabs[:k]) for k, t in enumerate(tabs)])
    base = np.array([es.index(e) for e in er]) * M * M + np.array([0, 1, M, M + 1])[:, None, None]
    B = []
    for m in (star_local(), tap_local(), click_local()):
        t = K.to_mesh(m)
        t.density = RHO
        B.append([float(t.mass), float(t.center_mass[0]), float(t.center_mass[1]), float(t.moment_inertia[2, 2])])
    m_, cx, cy, I_ = np.array(B).T[:, :, None]                                # 몸 (바퀴, 태핏, 폴)마다 한 줄
    A = (SWING[0] - SWING[1]) / 2 * DEG - np.array([stop_cut(e) for e in er]) * DEG
    N, mid, (cp, lam0), seat = np.round(1.0 / rps / dt).astype(np.int64), MID * DEG, click_pin(), cycle()[0][1]
    lift = np.array([stop_room(e, lam0, o) for e, o in zip(er.tolist(), offc)]) * DEG
    ZW, st = [], np.concatenate([[0], np.cumsum(N)[:-1]])                     # 경우마다 한 왕복의 팔 각과 빠르기를 이어 붙임
    for r_, k_, a_, n_ in zip(rps.tolist(), shape, A, N):
        ph = np.arange(n_) / n_
        if k_ == "물결":
            v = np.cos(TA * ph), -TA * np.sin(TA * ph)
        elif k_ == "갑자기 되돌림":
            v = 1 - 2 * (1 - abs(1 - 2 * ph)), np.where(ph < 0.5, -4.0, 4.0)
        else:
            v = (np.where(ph < 0.25, np.cos(2 * TA * ph), -np.cos(math.pi * (ph - 0.25) / 0.75)),
                 np.where(ph < 0.25, -2 * TA * np.sin(2 * TA * ph), math.pi / 0.75 * np.sin(math.pi * (ph - 0.25) / 0.75)))
        ZW.append(np.stack([mid + a_ * v[0], a_ * r_ * v[1]]))
    ZW = np.concatenate(ZW, 1)
    C = len(er)
    ax, ay = float(A_[0]) + off[:, 0], float(A_[1]) + off[:, 1]
    q0, r0 = np.zeros((2, 3, C)), np.array([PW_R, TP_R + CLR, PK_R])[:, None]
    q0[0, 2], q0[1, 2] = cp[0] + offc[:, 0], cp[1] + offc[:, 1]
    mb = np.minimum(m_, I_ / r0 ** 2)
    Ln, rn = np.array([[L_NOSE], [LK]]), np.array([[RN], [RC]]) + er
    rs = (STUB[0] + STUB[1]) / 2
    ed, f0, sg = (np.array(v)[:, None] for v in zip((STUB[3] + STUB[2], 0.0, 1.0), (STUB[3] - STUB[2], FMAX, -1.0)))
    b2 = bo * bo

    def pin(z):
        c, s = np.cos(z), np.sin(z)
        return ax + PT[0] * c - PT[1] * s, ay + PT[0] * s + PT[1] * c
    z0 = mid + A
    p0 = pin(z0)
    q0[0, 1], q0[1, 1] = p0
    a = np.stack([np.full(C, seat * DEG), z0 + LT0 * DEG, np.full(C, lam0 * DEG)])
    x, y = q0[0] + np.cos(a) * cx - np.sin(a) * cy, q0[1] + np.sin(a) * cx + np.cos(a) * cy
    vx, vy, w = np.zeros((3, C)), np.zeros((3, C)), np.zeros((3, C))

    def touch(i, px, py, nx, ny, pen, m, ux, uy):
        """몸 i 가 점 (px, py)에서 (nx, ny) 쪽으로 밀리는 힘(파고듦 pen, 0 아래면 힘 없음). (ux, uy)는 맞은쪽의 빠르기"""
        ux, uy = vx[i] - w[i] * (py - y[i]) - ux, vy[i] + w[i] * (px - x[i]) - uy
        vt = uy * nx - ux * ny
        p = KS * np.maximum(pen, 0.0) * np.where(ux * nx + uy * ny < 0, 1.0, b2)
        q = np.copysign(np.minimum(mu * p, abs(vt) * m / dt * 0.3), -vt)
        return nx * p - ny * q, ny * p + nx * q
    marks, far, r1 = [[] for _ in range(C)], np.full(C, -99.0), None
    rest = int(round(0.3 / dt))                                               # 먼저 0.3초 가만히 두어 앉힘(앞쪽 0.15초는 바퀴를 거꾸로 살짝 밀어 멈춤 턱에 앉힘)
    vq = np.zeros((2, 3, C))
    ts, ns = slice(1, 2), slice(1, 3)
    for i in range(-rest, int(round(sec / dt)) + 1):
        ph = i % N
        z, wz = (z0, 0.0 * z0) if i < 0 else ZW[:, st + ph]
        px, py = pin(z)
        q0[0, 1], q0[1, 1], vq[0, 1], vq[1, 1] = px, py, -wz * (py - ay), wz * (px - ax)
        co, si = np.cos(a), np.sin(a)
        hx, hy = x - co * cx + si * cy, y - si * cx - co * cy                 # 몸마다 굴대 구멍의 가운데
        ox, oy = hx - q0[0], hy - q0[1]
        d = np.sqrt(ox * ox + oy * oy) + 1e-12
        ox, oy = ox / d, oy / d
        gx, gy = q0[0] - ox * r0, q0[1] - oy * r0
        fx, fy = touch(slice(0, 3), gx, gy, -ox, -oy, d - CLR, mb, *vq)       # 굴대
        t = (gx - x) * fy - (gy - y) * fx
        fold = z + LT0 * DEG - a[1]
        a0, a1 = z + (LT0 + ed - f0) * DEG, a[1] + ed * DEG
        gx, gy = hx[1] + rs * np.cos(a1), hy[1] + rs * np.sin(a1)
        nx, ny = np.cos(a0), np.sin(a0)
        pen = -((gx - px - rs * nx) * ny - (gy - py - rs * ny) * nx) * sg
        ex, ey = touch(ts, gx, gy, sg * ny, -sg * nx, np.where(abs(fold / DEG - f0) < 20, pen, 0.0), 3.0, -wz * (gy - ay), wz * (gx - ax))      # 태핏의 턱과 팔의 홈 끝
        fx[1] += ex.sum(0)
        fy[1] += ey.sum(0)
        t[1] += ((gx - x[1]) * ey - (gy - y[1]) * ex).sum(0)
        up = np.maximum(lam0 * DEG - a[2] - lift, 0.0)                        # 멈춤 폴 위의 기둥
        t[2] += KS * up * 400.0 * np.where(w[2] < 0, 1.0, b2)
        gx, gy = hx[1:] + Ln * co[1:] - hx[0], hy[1:] + Ln * si[1:] - hy[0]   # 코와 별
        on = gx * gx + gy * gy < 1000.0
        u = np.where(on, co[0] * gx + si[0] * gy, 0.0)
        v = np.where(on, co[0] * gy - si[0] * gx, 0.0)
        g = seg[:, near[((v + R) / h).astype(np.int64) * M + ((u + R) / h).astype(np.int64) + base]]      # 칸 네 귀의 토막
        nx, ny = u - g[0], v - g[1]
        e = np.clip((nx * g[2] + ny * g[3]) / g[4], 0.0, 1.0)
        nx, ny = nx - e * g[2], ny - e * g[3]
        e = nx * nx + ny * ny
        k = e.argmin(0)[None]
        q, nx, ny = (np.take_along_axis(c, k, 0)[0] for c in (e, nx, ny))
        q = np.sqrt(q) + 1e-12
        nx, ny = (co[0] * nx - si[0] * ny) / q, (si[0] * nx + co[0] * ny) / q
        gx, gy = hx[0] + gx - nx * q, hy[0] + gy - ny * q
        ex, ey = touch(ns, gx, gy, nx, ny, np.where(on, rn - q, 0.0), 1.5, vx[0] - w[0] * (gy - y[0]), vy[0] + w[0] * (gx - x[0]))
        fx[1:] += ex
        fy[1:] += ey
        t[1:] += (gx - x[1:]) * ey - (gy - y[1:]) * ex
        fx[0] -= ex.sum(0)
        fy[0] -= ey.sum(0)
        t[0] -= ((gx - x[0]) * ey - (gy - y[0]) * ex).sum(0)
        if i < -0.15 / dt:
            t[0] -= 3e6
        vx += fx / m_ * dt
        vy += (fy / m_ - G0) * dt
        w += t / I_ * dt
        x += vx * dt
        y += vy * dt
        a += w * dt
        if i >= 0:
            rho = a[0] / DEG
            r1 = rho.copy() if r1 is None else r1
            for k in np.nonzero(ph == 0)[0]:
                marks[k].append(float(rho[k]))
            far = np.maximum(far, rho - r1 - PIT * (i // N + 1))
    return [([q - p for p, q in zip(m, m[1:])], float(f)) for m, f in zip(marks, far)]


FAST_K = ("물결", "갑자기 되돌림", "휙 올림")
FAST_MU, ALL_DIR = (0.2, 0.35, 0.5, 0.77), bool(os.environ.get("MM507_ALL"))      # MM507_ALL 을 주면 여덟 쪽을 다 풂


@lru_cache(None)
def fast_table():
    """(뽑은 그대로 1초에 1·1.5·2번, 되튐 세 가지: {(1초에 왕복 수, 마찰, 꼴, 되튐): (왕복마다 바퀴가 돈 각, 새 골을 지나 더 간 각)}, 둘레가 0.3 통통·홀쭉하거나 그대로이고 두 축이 0.3 씩 여덟 쪽(경우마다 돌아가며 서너 쪽)으로 어긋난 채 1초에 1·2번: 같은 꼴)"""
    o = (0.0, 0.0)
    a = [(q, mu, s, b, 0.0, o, o) for q in (1.0, 1.5, 2.0) for mu in FAST_MU for s in FAST_K for b in (0.15, 0.4, 0.65)]
    b = [(q, mu, k, 0.4, e, tuple(pol(0.3, 45.0 * i)), tuple(pol(0.3, 45.0 * ((3 * i + 1) % 8)))) for q in (1.0, 2.0) for mu in FAST_MU for k in FAST_K for e in (0.3, -0.3, 0.0) for i in range(8) if ALL_DIR or (i + round(20 * mu)) % 3 == 0]
    v = fast_sim(a + b)
    return {c[:4]: r for c, r in zip(a, v)}, {c: r for c, r in zip(b, v[len(a):])}


# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
def _fem(g, fixed, pt, F, b, h=0.1, near=1.0, where=False):
    """평면 응력 유한 요소(네모 칸 h mm)로 윤곽 g 를 풀어 가장 큰 폰 미제스 응력. 닿는 점에서 near mm 안(눌린 자국)은 빼고, 계단 가장자리가 튀지 않게 0.5 mm 네모 안에서 고르게 함. pt 와 F 는 여러 개를 튜플로 줄 수 있음"""
    pts, Fs = ((pt,), (F,)) if np.ndim(pt[0]) == 0 else (pt, F)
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
    f = np.zeros(N)
    for p_, F_ in zip(pts, Fs):
        w = (np.hypot(PX - p_[0], PY - p_[1]) < 0.35) & used[::2]
        f[0::2][w] += F_[0] / w.sum()
        f[1::2][w] += F_[1] / w.sum()
    f *= fr
    live = np.nonzero(fr)[0]                                                  # 움직이는 마디. 마디의 가로줄은 바로 위아래 줄과만 이어져 줄째로 지워 나감(곧바로 풂)
    num = np.full(N, -1)
    num[live] = np.arange(len(live))
    st, e0 = np.searchsorted(live, 2 * (nx + 1) * np.arange(ny + 3)), np.searchsorted(jj, np.arange(ny + 1))
    Kt, D_, E_ = Ke.ravel(), [0.0] * (ny + 2), []
    for j in range(ny):
        el, a, n = num[dof[e0[j]:e0[j + 1]]] - st[j], st[j + 1] - st[j], st[j + 2] - st[j]
        ro, co = np.repeat(el, 8, 1).ravel(), np.tile(el, (1, 8)).ravel()
        w = (ro >= 0) & (co >= 0)
        M = np.bincount(ro[w] * n + co[w], np.tile(Kt, len(el))[w], n * n).reshape(n, n)
        D_[j], D_[j + 1] = D_[j] + M[:a, :a], M[a:, a:]
        E_.append(M[:a, a:])
    W, g = [], f[live]
    for j in range(ny + 1):
        a, b_ = slice(st[j], st[j + 1]), slice(st[j + 1], st[j + 2])
        up = E_[j] if j < ny else np.zeros((st[j + 1] - st[j], 0))
        X = np.linalg.solve(D_[j] + 1e-12 * np.diag(np.diag(D_[j])), np.column_stack([up, g[a]])) if a.stop > a.start else np.zeros((0, up.shape[1] + 1))
        W.append(X)
        if j < ny:
            D_[j + 1] = D_[j + 1] - up.T @ X[:, :-1]
            g[b_] -= up.T @ X[:, -1]
    u = np.zeros(N)
    for j in range(ny, -1, -1):
        g[st[j]:st[j + 1]] = W[j][:, -1] - (W[j][:, :-1] @ g[st[j + 1]:st[j + 2]] if j < ny else 0.0)
    u[live] = g
    S = np.zeros((3, ny, nx))
    S[:, jj, ii] = ((u[dof] @ B(0, 0).T) @ D.T).T
    k = int(round(0.2 / h))
    avg = lambda v: sum(np.pad(v, k)[k + i:k + i + ny, k + j:k + j + nx] for i in range(-k, k + 1) for j in range(-k, k + 1))   # noqa: E731
    sx, sy, t = (avg(v) / np.maximum(avg(on.astype(float)), 1e-9) for v in S)
    ok = on & ~fixed(XX, YY)
    for p_ in pts:
        ok &= np.hypot(XX - p_[0], YY - p_[1]) > near
    V = np.where(ok, np.sqrt(sx * sx - sx * sy + sy * sy + 3 * t * t), 0.0)
    if where:
        k = np.unravel_index(V.argmax(), V.shape)
        return float(V.max()), round(float(XX[k]), 1), round(float(YY[k]), 1)
    return float(V.max())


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


def star_frame(p, s):
    a = -s[1] * DEG
    return p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a)


@lru_cache(None)
def seat_forces():
    """바퀴를 이끝에서 50 뉴턴으로 거꾸로 비틀 때(마찰 0): (가파른 면이 코를 미는 힘, 비탈이 코를 미는 힘, 멈춤 폴이 굴대 쪽으로 받는 힘, 그 두 닿는 점과 법선(바퀴 축이 원점))"""
    q, s, r0 = np.array(click_pin()[0]), np.array(seat_nose()), RHO0 - BACK + 60.0 * CK
    a = flank(NOT_R[1])
    wall = np.array([pol(NOT_R[0], a - NOT_LEAN + r0), pol(NOT_R[1], a + r0)])
    slope = np.array([pol(NOT_R[0], a - NOT_LEAN + r0), pol(NOT_M[1], a - NOT_M[0] + r0)])
    n = []
    for u, v in (wall, slope):
        d = (v - u) / np.hypot(*(v - u))
        m = np.array([-d[1], d[0]])
        n.append(m if (s - u) @ m > 0 else -m)
    p = [s - m * RC for m in n]
    # 멈춤 폴은 굴대 둘레로 비김, 바퀴는 50 뉴턴 돌림힘과 비김
    M = np.array([[_x(p[i] - q, n[i]) for i in (0, 1)], [_x(p[i], n[i]) for i in (0, 1)]])
    N = np.linalg.solve(M, [0.0, HOLD * RT])
    return float(N[0]), float(N[1]), float(np.hypot(*(n[0] * N[0] + n[1] * N[1]))), p, n


@lru_cache(None)
def click_body(F):
    """멈춤 폴을 1 mm 마다 잘라, 코와 굴대를 잇는 줄로 F 를 받을 때 가장 큰 응력(그 줄에서 몸통이 비켜난 만큼 굽음)"""
    out = 0.0
    for x in np.arange(PK_R + CLR + 1.0, LK - RC - 1.0, 1.0):
        g = click_plan().intersection(LineString([(x, -60), (x, 60)]))
        g = max(getattr(g, "geoms", [g]), key=lambda v: v.length)
        w = g.length
        out = max(out, F * abs(g.centroid.y) / slab(LZ1 - TZ0, w, SKIN, WALL) + F / (w * (LZ1 - TZ0) - max(w - 2 * WALL, 0) * (LZ1 - TZ0 - 2 * SKIN)))
    return out


@lru_cache(None)
def tap_hits():
    """손잡이를 50 뉴턴으로 밀 때 태핏이 이를 미는 자리마다: (힘, 바퀴 축에서의 거리, 태핏 좌표의 닿는 점과 힘, 별 좌표의 닿는 점과 힘, 태핏 핀 둘레 돌림힘)"""
    c, out = cycle(), []
    for i in range(1, NS):
        if c[i][1] - c[i - 1][1] < 0.01:
            continue
        p, n, q, _ = contact("태핏", c[i])
        ra = p[0] - A_[0], p[1] - A_[1]
        f = max(HOLD * LP / max(_x(ra, n) - 0.0, 10.0), 0.0)
        f = min(f, HOLD)                                                      # 바퀴를 붙잡는 손도 50 뉴턴까지
        t = -tap_ang(c[i]) * DEG
        rt = lambda v: (v[0] * math.cos(t) - v[1] * math.sin(t), v[0] * math.sin(t) + v[1] * math.cos(t))      # noqa: E731,B023
        out.append((f, math.hypot(*p), rt((p[0] - q[0], p[1] - q[1])), rt((n[0] * f, n[1] * f)), star_frame(p, c[i]), star_frame((-n[0] * f, -n[1] * f), c[i]), f * _x((p[0] - q[0], p[1] - q[1]), n)))
    return tuple(out)


def beak_fem(**kw):
    """멈춤 폴의 코: 가파른 면과 비탈이 함께 미는 힘"""
    a, b, F, p, n = seat_forces()
    q, th = click_pin()
    t = -math.degrees(math.atan2(seat_nose()[1] - q[1], seat_nose()[0] - q[0])) * DEG
    rt = lambda v: (v[0] * math.cos(t) - v[1] * math.sin(t), v[0] * math.sin(t) + v[1] * math.cos(t))      # noqa: E731
    k = 1.0 if rt(n[0] * a + n[1] * b)[0] < 0 else -1.0                       # 두 힘의 합이 굴대 쪽을 향함
    at = [rt((p[i] + n[i] * 0.2) - np.array(q)) for i in (0, 1)]
    return _fem(big(click_plan().intersection(box(22.0, -30.0, 60.0, 30.0))), lambda x, y: x < 24.0, at, [rt(n[0] * a * k), rt(n[1] * b * k)], LZ1 - TZ0, **kw)


@lru_cache(None)
def fem_rows():
    """유한 요소: (별의 이(태핏이 밀 때 뿌리에서 가장 먼 셋), 태핏의 코(옆힘이 가장 큰 셋), 별 이의 턱과 멈춤 폴의 코(바퀴를 거꾸로), 팔 꼬리의 홈 끝)"""
    H, nz = tap_hits(), LZ1 - TZ0
    near_ = lambda p: big(made_star().intersection(sector(9.0, 40.0, *(math.degrees(math.atan2(p[1], p[0])) + d for d in (-45.0, 45.0)))))      # noqa: E731
    tooth = 0.0
    for h in sorted(H, key=lambda h: -h[0] * (h[1] - NOT_R[0]))[:9:4]:
        tooth = max(tooth, _fem(near_(h[4]), lambda x, y: np.hypot(x, y) < 11.0, (h[4][0] + h[5][0] / h[0] * 0.2, h[4][1] + h[5][1] / h[0] * 0.2), h[5], TZ1 - TZ0))
    g, tap = foot_plan().union(head_plan()), 0.0
    g = g.intersection(box(20.0, -30.0, 60.0, 30.0))
    for h in sorted(H, key=lambda h: -abs(h[3][1]))[:9:4]:
        tap = max(tap, _fem(big(g), lambda x, y: x < HEAD_R - 6.0, (h[2][0] + h[3][0] / h[0] * 0.2, h[2][1] + h[3][1] / h[0] * 0.2), h[3], TZ1 - TZ0, 0.2))
    a, b, F, p, n = seat_forces()
    r0 = (0, RHO0 - BACK + 60.0 * CK, 0, 0)
    f1, q1 = star_frame(-n[0] * a, r0), star_frame(p[0] - n[0] * 0.2, r0)
    notch = _fem(near_(q1), lambda x, y: np.hypot(x, y) < 11.0, q1, f1, nz)
    beak = beak_fem()
    h = (SWING[0] - SWING[1]) / 2 + ASTUB[2]
    r, ft = sum(ASTUB[:2]) / 2, HOLD * LP / (sum(ASTUB[:2]) / 2)
    e = TDIR + h
    tail = _fem(big(arm_front().intersection(box(-60.0, -40.0, 12.0, 40.0))), lambda x, y: np.hypot(x, y) < HUB_N, pol(r, e + 0.6), (ft * -math.sin(e * DEG), ft * math.cos(e * DEG)), AZ1 - AZ0, 0.14)      # 팔 통이 기둥에 붙들림
    return tooth, tap, notch, beak, tail


@lru_cache(None)
def shank():
    """팔의 허리 단면(판과 등줄기, 겉 1.6·1.2 mm 만): 가장 약한 자리의 (앞뒤로 굽힘, 옆으로 굽힘) 단면 계수와 자리"""
    out, m = [], arm_local().rotate((0.0, 0.0, -ADIR)).rotate((0.0, -90.0, 0.0))
    for x in np.arange(HUB_A + 0.5, LP - KN_R, 1.0):
        q = big(K.D.man_slice(m, float(x)).buffer(0))
        n = q.buffer(-SKIN)
        sh = q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))
        out.append((float(x), zmod_axis(sh, 90.0), zmod_axis(sh, 0.0)))
    return tuple(out)


FAR = LP + HEAD_R                                 # 팔 받침점에서 손이 앞뒤로 당길 수 있는 가장 먼 자리(태핏 머리의 끝)
TAIL_R, FRONT_R = 28.0, 10.0                      # 팔을 앞으로 당길 때 걸리는 두 자리: 꼬리 뒤의 받침, 통 앞의 가로 꼬치(기둥 밖으로 나온 곳)


@lru_cache(None)
def stress_rows(fem=None):
    """(이름, 응력, 한계). fem: 나눠 맡긴 fem_rows() 의 값"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    H = tap_hits()
    fp, fm = max(h[0] for h in H), max(abs(h[6]) for h in H)
    fa = HOLD * LP / (sum(ASTUB[:2]) / 2)                                     # 멈춤 턱이 받는 힘
    a, b, F, _, _ = seat_forces()
    tooth, tap, notch, beak, tail = fem or fem_rows()
    up = HOLD * (FAR + TAIL_R) / (TAIL_R + FRONT_R)                           # 태핏 머리 끝을 앞으로 당길 때 팔 기둥의 가로 꼬치가 받는 힘
    dn = HOLD * (FAR - RIB[0]) / (RIB[0] + FRONT_R)                           # 뒤로 밀 때
    dz, da = drilled(PA_R, P_BORE)
    sh = shank()
    fs = max(HOLD * HEAD_R, fm) / (sum(STUB[:2]) / 2)                         # 태핏의 턱이 받는 힘: 머리 끝을 손으로 돌리거나 이가 밀 때
    chord = lambda t: 2 * sum(t[:2]) / 2 * math.sin(t[2] * DEG)               # noqa: E731
    c = np.array(cover_plan().exterior.coords)
    caps = [np.array(q[:2]) for q in CAPS]
    pull, need = 0.0, 0.0
    for p in c[::4]:                                                          # 앞판 가장자리를 앞으로 당길 때: 두 기둥을 잇는 줄 밖으로 나온 만큼 판이 굽고, 그 줄의 꼬치가 받음
        for i, j in itertools.combinations(range(4), 2):
            d = (caps[j] - caps[i]) / np.hypot(*(caps[j] - caps[i]))
            m = np.array([-d[1], d[0]])
            v, oth = (p - caps[i]) @ m, [(q - caps[i]) @ m for q in caps]
            if v > 0 and max(oth) < 1e-6:
                L = LineString([caps[i] - 200 * d, caps[i] + 200 * d]).intersection(cover_plan().difference(windows()))
                wd = sum(g.length for g in getattr(L, "geoms", [L]))
                need = max(need, HOLD * v / slab(wd, VZ1 - VZ0, 0.0))
                pull = max(pull, HOLD * (1 + v / max(-min(oth), 1.0)))
    rib_ = HOLD * WIN[2] / 8 / slab(WIN[1], VZ1 - VZ0)
    zt = (TZ0 + WZ1) / 2
    return [
        ("손잡이 뿌리(끝을 옆으로)", kt * HOLD * (HTOP - AZ1) / tube(KN_R, R_T), LIM_X),
        ("팔 허리(태핏 머리 끝을 앞으로)", max(HOLD * (FAR - x) / z for x, z, _ in sh), LIM_P),
        ("팔 허리(손잡이를 옆으로, 멈춤에 닿은 채)", max(kt * HOLD * (LP - x) / z for x, _, z in sh), LIM_P),
        ("팔의 비틀림(손잡이 끝을 옆으로, 전단을 당김으로 고침)", math.sqrt(3) * HOLD * max(HTOP - (AZ0 + AZ1) / 2, HEAD_R) / (2 * (2 * ARM_W - WALL) * (AZ1 - AZ0 - SKIN) * SKIN), LIM_P),
        ("팔 꼬리의 홈 끝(멈춤에 닿은 채, 유한 요소)", tail, LIM_P),
        ("받침판의 멈춤 턱 뿌리", kt * fa * ((AZ0 + AST_Z) / 2 - PAD_Z) / slab(ASTUB[1] - ASTUB[0], chord(ASTUB), WALL, WALL), LIM_X),
        ("팔 기둥 뿌리(손잡이를 옆으로, 멈춤에 닿은 채)", kt * (HOLD * (HTOP - PAD_Z) + fa * ((AZ0 + AST_Z) / 2 - PAD_Z)) / tube(PA_R, P_BORE), LIM_X),
        ("팔 기둥 뿌리(태핏이 이를 밀 때)", kt * (HOLD * (HTOP - PAD_Z) + fp * abs(PAD_Z - zt)) / tube(PA_R, P_BORE), LIM_X),
        ("팔 기둥의 가로 꼬치 구멍 자리(태핏 머리 끝을 앞으로)", max(up, dn) / da + max(up, dn) * (FRONT_R - PA_R) / dz, LIM_X),
        ("팔 축 꼬치(태핏 머리 끝을 앞이나 뒤로)", max(up, dn) * (FRONT_R - PA_R + 0.5) / skw, LIM_SK),
        ("태핏 핀 뿌리(머리 끝을 앞으로)", kt * HOLD * (HEAD_R - RING[1] + 1.0) / tube(TP_R, TP_R - 2 * WALL), LIM_X),
        ("태핏 핀 뿌리(이를 밀 때)", kt * fp * (AZ0 - zt) / tube(TP_R, TP_R - 2 * WALL), LIM_X),
        ("태핏의 턱 뿌리(머리 끝을 손으로 돌리거나 이를 밀 때)", kt * fs * ((AZ0 + STUB_Z) / 2 - TZ1) / slab(STUB[1] - STUB[0], chord(STUB), WALL, WALL), LIM_X),
        ("태핏의 판(머리 끝을 앞으로)", HOLD * (HEAD_R - RING[1] + 1.0) / slab(2 * RING[1] * math.sin(40 * DEG), TZ1 - TZ0), LIM_P),
        ("태핏의 코(유한 요소)", tap, LIM_P),
        ("별 바퀴의 이(유한 요소)", tooth, LIM_P),
        ("별 바퀴의 턱(바퀴를 거꾸로, 유한 요소)", notch, LIM_P),
        ("멈춤 폴의 코(바퀴를 거꾸로, 유한 요소)", beak, LIM_P),
        ("멈춤 폴의 몸통(바퀴를 거꾸로)", click_body(F), LIM_P),
        ("멈춤 폴 기둥 뿌리(바퀴를 거꾸로)", kt * F * (zt - Z_BASE) / tube(PK_R, 0.0), LIM_X),
        ("멈춤 폴 위의 턱 뿌리(튀어 오른 멈춤 폴이 50 뉴턴으로 밀 때)", kt * HOLD * ((TZ0 + LZ1) / 2 - Z_BASE) / tube(CSTOP[1], 0.0), LIM_X),
        ("바퀴 기둥 뿌리(바퀴를 거꾸로)", kt * max(F + HOLD, fp + HOLD) * (zt - Z_BASE) / tube(PW_R, W_BORE), LIM_X),
        ("앞판(가장자리를 앞으로)", need, LIM_P),
        ("앞판의 창 사이 살(앞으로)", rib_, LIM_P),
        ("앞판 꼬치(가장자리를 앞으로)", pull / 2 * 1.5 / skw, LIM_SK),
        ("앞판 기둥의 가로 꼬치 구멍 자리(가장자리를 앞으로)", pull / drilled(PC_R, 0.0)[1] + pull / 2 * PC_R / drilled(PC_R, 0.0)[0], LIM_X),
        ("앞판 기둥 뿌리(앞판을 옆으로 밀 때 넷 가운데 하나가 다 받음)", kt * HOLD * (VZ1 - Z_BASE) / tube(CAP_B, 0.0), LIM_X),
        ("받침판(태핏 머리 끝을 앞으로 당길 때 팔 기둥 둘레)", HOLD * FAR / 2 / slab(2 * FLOOR_P[0], Z_BASE, 0.0), LIM_P),
    ]


# ═════════════════ 입체로 확인 ═════════════════
ASM = NS // 2                                     # 조립할 때의 자세(올라가는 길 가운데)


@lru_cache(None)
def keep_report():
    """앞으로 당길 때 부품마다 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, out = statics(), {}
    for i in (0, NS // 2, NS - 1, NS + 90, NS + 200):
        d = movers(cycle()[i])
        for nm, oth in (("별 바퀴", [st["앞판"]]), ("멈춤 폴", [st["앞판"]]), ("태핏", [d["팔"], st["앞판"]]), ("팔", [st["팔 축 꼬치"]])):
            z, v = _first(d[nm], oth)
            a, b = out.get(nm, (0.0, 1e9))
            out[nm] = (max(a, z), min(b, v))
    out["앞판"] = _first(st["앞판"], [st[k] for k in COVER_SK])
    for nm in ("팔 축 꼬치", *COVER_SK):
        out[nm] = _first(st[nm], [st["받침판"]])
    return out


@lru_cache(None)
def click_solid():
    """멈춤 폴이 턱에 앉은 채 바퀴만 뒤로 0.6도 돌렸을 때 겹치는 부피(이 여섯 개의 최소)"""
    c = cycle()
    s = min(c[NS:], key=lambda q: q[1])
    k = _place(click_local(), s[3], click_xy())
    return min(hit(k, _place(star_local(), s[1] - 0.6 + PIT * i, OW)) for i in range(NT)), max(hit(k, _place(star_local(), s[1] + PIT * i, OW)) for i in range(NT))


@lru_cache(None)
def arm_tilt():
    """팔이 틈만큼 가장 많이 기울 때(손잡이 쪽이 앞으로, 뒤로, 옆 두 쪽): {쪽: (각, 기둥 구멍을 넓혀도 그 각인가(앞뒤 자리가 먼저 닿아 기둥이 안 꺾인다는 뜻), 그때 태핏이 팔과 받침판 사이에서 앞뒤로 놀 수 있는 양)}"""
    st, out = statics(), {}
    near = _cyl(45.0, Z_BASE + 0.5, 80.0, *OA, 48)
    base = st["받침판"] ^ near                                                # 팔이 닿을 수 있는 데만 남겨 빨리 셈
    reach_ = lambda s: _cyl(HEAD_R + 20.0, 0.0, 80.0, *pin_xy(s[0]), 48)      # noqa: E731  태핏이 닿을 수 있는 데

    def clear(m, *others):
        """겹친 부피의 합이 0.001 세제곱 mm 아래인가(넘는 순간 그만 셈)"""
        v = 0.0
        for o in others:
            v += hit(m, o)
            if v >= 1e-3:
                return False
        return True
    for nm, az in (("앞으로", 90.0), ("뒤로", -90.0), ("왼쪽으로", 0.0), ("오른쪽으로", 180.0)):
        got = []
        for s in (cycle()[NS // 2], cycle()[NS + NS // 3]):
            m, c = movers(s), (*OA, (AZ0 + HUB_Z) / 2)
            body = m["팔"]
            cut = body ^ near
            ax = s[0] + ADIR + az                                             # 기울이는 축의 방향

            def top(b):
                best = (0.0, 0.0)
                for th in np.arange(0.05, 1.5, 0.05):
                    t = tilt_solid(b, th, ax, c)
                    z = next((z for z in sorted(np.arange(-0.4, 0.41, 0.05), key=lambda v: abs(v - best[1])) if clear(t.translate((0, 0, float(z))), base, st["팔 축 꼬치"])), None)
                    if z is None:
                        break
                    best = (float(th), float(z))
                return best
            th, z = top(cut)
            tw = top(cut - _cyl(PA_R + 0.9, 0.0, 60.0, *OA))[0]
            a, free = tilt_solid(body, th, ax, c).translate((0, 0, z)), -1.0
            floor, cover = st["받침판"] ^ reach_(s), st["앞판"] ^ reach_(s)
            for k in (0.0, 0.5, 1.0):                                         # 태핏은 핀 틈만큼 팔과 따로 기울 수 있음
                t = tilt_solid(m["태핏"], th * k, ax, c).translate((0, 0, z * k))
                f = [d for d in np.arange(-1.2, 1.21, 0.05) if clear(t.translate((0, 0, float(d))), a, floor, cover)]
                free = max(free, float(max(f) - min(f)) if f else -1.0)
            got.append((th, tw, free))
        out[nm] = max(g[0] for g in got), max(g[1] - g[0] for g in got), min(g[2] for g in got)
    return out


@lru_cache(None)
def tilt_gaps():
    """부품을 틈만큼 여덟 방향으로 기울였을 때 이웃과의 가장 가까운 거리와 짝"""
    st, best = statics(), (9e9, "")
    T_ = {"별 바퀴": min(2 * CLR / (WZ1 - WZ0), (VZ0 - Z_BASE - WZ1 + WZ0) / (2 * RT)) / DEG, "멈춤 폴": min(2 * CLR / (LZ1 - TZ0), (VZ0 - Z_BASE - LZ1 + TZ0) / (LK + HUB_C)) / DEG}
    for i in (0, NS - 1, NS + 60, NS + 150):
        s = cycle()[i]
        d = movers(s)
        for nm, c, oth in (("별 바퀴", (*OW, (WZ0 + WZ1) / 2), ("팔", "뒤판", "바닥판", *COVER_SK)), ("멈춤 폴", (*click_xy(), (TZ0 + LZ1) / 2), ("태핏", "팔", "뒤판", "바닥판", *COVER_SK))):
            for az in range(0, 360, 45):
                t = tilt_solid(d[nm], T_[nm], az, c)
                for o in oth:
                    v = float(t.min_gap(d.get(o) or st[o], 6.0))
                    if v < best[0]:
                        best = (v, f"{nm}~{o}")
    return best


@lru_cache(None)
def room():
    """같은 높이에서 서로 스치는 짝의 옆 틈(두 왕복의 최소): 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    out = {}
    put_ = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), float(v)))   # noqa: E731
    tf, ck = foot_plan().difference(circ(RN + 2.5, (L_NOSE, 0.0))), click_plan().difference(circ(RC + 2.5, (LK, 0.0)))
    c = click_pin()[0]
    posts_ = {f"앞판 기둥 {i + 1}": circ(r if i == 0 else CAP_B, (x, y)) for i, (x, y, r, _, _) in enumerate(CAPS)}
    armp = arm_plan().union(circ(HUB_A))
    for s in cycle()[::6] + cycle(drag=False)[::6]:
        q = pin_at(s[0])
        w, t, k, a = put(made_star(), s[1]), put(tap_plan(), tap_ang(s), q), put(click_plan(), s[3], c), put(armp, s[0], A_)
        put_("태핏(코 말고)과 별 바퀴", put(tf, tap_ang(s), q).distance(w))
        put_("멈춤 폴(코 말고)과 별 바퀴", put(ck, s[3], c).distance(w))
        put_("태핏과 멈춤 폴", t.distance(k))
        put_("태핏 머리와 앞판", put(rim_plan(), tap_ang(s), q).distance(cover_plan()))
        put_("팔과 앞판", a.distance(cover_plan()))
        put_("태핏과 멈춤 폴 기둥", t.distance(circ(PK_R, c)))
        for nm, p in posts_.items():
            put_("앞판 기둥과 움직이는 부품", min(t.distance(p), k.distance(p), 99.0 if nm.endswith(" 1") else w.distance(p)))
    put_("태핏 머리의 테와 팔 끝 원판", HEAD_I - ARM_T)
    put_("태핏의 턱과 팔의 홈(안팎)", SLOT_C)
    put_("멈춤 턱과 팔 꼬리의 홈(안팎)", SLOT_C)
    return out


@lru_cache(None)
def _reach(which):
    """실제 입체에 지름 7.5 공(눌린 가는 손가락 끝. 더 굵은 손가락은 이 공이 간 데까지만 감)을 바깥에서 굴려 넣어 봄(n220 의 셈): 태핏(멈춤 폴)의 코 둘레 4 mm, 이 두께만큼의 자리에 공이 다가간 가장 가까운 거리와 자세 수"""
    r, dz, near, n = 3.75, 0.75, 99.0, 0
    for i in (0, 60, 120, NS - 1, NS + 70, NS + 150, NS + 230):
        s = cycle()[i]
        nose = pol(L_NOSE, tap_ang(s), pin_xy(s[0])) if which == "태핏" else pol(LK, s[3], click_xy())
        win = Point(nose).buffer(40.0)
        d = all_solids(s)
        zc = np.array(sorted({*np.arange(-0.75, HZ1 + 5.0, dz)} | {0.01, -0.01, Z_BASE - 0.01, Z_BASE + 0.01, TZ0 + 0.01, LZ1 - 0.01, WZ1 - 0.01, VZ0 - 0.01, VZ0 + 0.01, VZ1 - 0.01, VZ1 + 0.01}))
        lay = [unary_union([K.D.man_slice(m, float(z)).intersection(win) for m in d.values() if m.bounding_box()[2] <= z <= m.bounding_box()[5]]).buffer(0).simplify(0.02) for z in zc]
        lay = [Point(nose).buffer(200.0) if z < 0 else g for z, g in zip(zc, lay)]
        free = []
        for a, z in enumerate(zc):
            fat = unary_union([lay[b].buffer(math.sqrt(max((r - 0.03) ** 2 - (zc[b] - z) ** 2, 0.0)), 8) for b in range(len(zc)) if abs(zc[b] - z) < r - 0.03 and not lay[b].is_empty])
            g = win.difference(fat)
            free.append([q for q in getattr(g, "geoms", [g]) if not q.is_empty and q.area > 1e-4])
        edge = win.boundary
        go = [(a, b) for a, x in enumerate(free) for b, g in enumerate(x) if a == len(zc) - 1 or g.intersects(edge)]
        got = set(go)
        while go:
            a, b = go.pop()
            for a2 in (a - 1, a + 1):
                for b2, g in enumerate(free[a2]) if 0 <= a2 < len(zc) else ():
                    if (a2, b2) not in got and g.intersects(free[a][b]):
                        got.add((a2, b2))
                        go.append((a2, b2))
        for a, b in got:
            h = max(TZ0 - zc[a], zc[a] - WZ1, 0.0)
            near = min(near, math.hypot(max(free[a][b].distance(Point(nose)) - 4.0, 0.0), h) - r)
        n += 1
    return near, n


def reach_0():
    return _reach("태핏")


def reach_1():
    return _reach("멈춤 폴")


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 앞에 놓인 것에 안 가린 몫(한 왕복의 고른 값과 가장 작은 값): 태핏의 코 둘레 6 mm 원, 멈춤 폴의 코 둘레 6 mm 원, 별 바퀴"""
    f, out = K.D.man_slice(cover_asm(), (VZ0 + VZ1) / 2).buffer(0), {}
    sk = unary_union([K.D.man_plan(statics()[k]) for k in COVER_SK] + [circ(r, cap_xy(i)) for i, (_, _, r, _, _) in enumerate(CAPS)])
    for s in cycle()[::16]:
        m = movers(s)
        front = unary_union([f, sk, K.D.man_plan(m["팔"]), put(rim_plan(), tap_ang(s), pin_xy(s[0]))])
        for nm, g in (("태핏의 코", Point(pol(L_NOSE, tap_ang(s), pin_xy(s[0]))).buffer(6.0)), ("멈춤 폴의 코", Point(pol(LK, s[3], click_xy())).buffer(6.0)), ("별 바퀴", put(made_star(), s[1], OW).difference(circ(PW_R, OW)))):
            out.setdefault(nm, []).append(1 - g.intersection(front).area / g.area)
    return {k: (float(np.mean(v)), float(min(v))) for k, v in out.items()}


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리"""
    best, who = 99.0, ""
    for i in range(0, 2 * NS, 25):
        s = cycle()[i]
        q = pin_xy(s[0])
        for a in range(0, 360, 45):
            fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN_R + FING_D / 2, a, q), 32)
            for k, m in all_solids(s).items():
                if k in ("팔", "태핏"):                                       # 쥔 손잡이(속의 태핏 핀까지)와 그 바로 뒤의 팔은 뺌
                    m = (m.trim_by_plane((0.0, 0.0, 1.0), SPINE[1] + 0.01) if k == "팔" else m) - _cyl(KN_R + 0.1, 0.0, 70.0, *q, 64)
                g = float(fz.min_gap(m, min(best + 0.1, 40.0)))              # 지금까지의 가장 가까운 거리보다 먼 것은 안 재도 됨
                if g < best:
                    best, who = g, k
    return best, who


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(cycle()[ASM]), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur, fw = [st["뒤판"], st["바닥판"]], (0.0, 0.0, 1.0)
    side = lambda a: (math.cos(a * DEG), math.sin(a * DEG), 0.0)              # noqa: E731
    todo = [("받침판", st["받침판"], fw, 30.0)] + [(f"받침판 꼬치 {h}", st[f"받침판 꼬치 {h}"], fw, 20.0) for h in H_B]
    todo += [("멈춤 폴", mv["멈춤 폴"], fw, 30.0), ("별 바퀴", mv["별 바퀴"], fw, 30.0), ("태핏", mv["태핏"], fw, 30.0), ("앞판", st["앞판"], fw, 30.0)]
    todo += [(k, st[k], side(CAPS[i][3]), 60.0) for i, k in enumerate(COVER_SK)] + [("팔", mv["팔"], fw, 40.0), ("팔 축 꼬치", st["팔 축 꼬치"], side(XA_A + 180.0), 60.0)]
    for nm, m, d, L_ in todo:
        out.append((nm, slide(m, cur, d, L_, 1.0)))
        cur.append(m)
    return out


@lru_cache(None)
def lost_motion():
    """올리기 시작해서 바퀴가 돌기 시작할 때까지의 팔 각(바퀴가 끌려온 왕복, 안 끌려온 왕복), 태핏이 다음 이 아래로 떨어지는 팔 각, 거기서 입체 확인(그 자리의 겹침, 바퀴를 붙잡고 1도 더 갔을 때)"""
    go = []
    for c in (cycle(), cycle(drag=False)):
        k = next(i for i in range(1, NS) if c[i][1] - c[0][1] > 0.05)
        go.append(SWING[0] - c[k - 1][0])
    c = cycle()
    k = next(i for i in range(1, NS) if c[i][1] - c[0][1] > 0.05)
    s = c[k - 1]
    drop = next(b[0] for a, b in zip(c[NS:], c[NS + 1:]) if a[2] - b[2] > 1.0)
    w = _place(star_local(), s[1], OW)
    a = hit(_place(tap_local(), tap_ang(s), pin_xy(s[0])), w)
    b = hit(_place(tap_local(), tap_ang(s) - 1.0, pin_xy(s[0] - 1.0)), w)
    return go[0], go[1], drop, a, b


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 손잡이 끝, 앞판 둘레(40곳), 두 기둥 끝, 태핏 머리 끝에 걸릴 때 받침판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([(K.hole(h)[0] - OW[0], K.hole(h)[1] - OW[1]) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    rim_ = [orient(cover_plan()).exterior.interpolate(t, normalized=True) for t in np.linspace(0, 1, 40)]
    pts = {"손잡이 끝": [(*pin_at(g), HTOP) for g in (SWING[0], MID, SWING[1])], "앞판 둘레": [(q.x, q.y, VZ1) for q in rim_],
           "기둥 끝": [(*A_, TOP_A)] + [(x, y, TOP_V) for x, y, *_ in CAPS],
           "태핏 머리 끝": [(*pol(HEAD_R, z + LT0 + t, pin_at(z)), HZ1) for z in SWING for t in (-30, 30, 70)]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in cycle()[::9] + (cycle()[NS - 1], cycle()[-1]) for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
star_make = lru_cache(None)(lambda: _flat(star_local()))
click_make = lru_cache(None)(lambda: _flat(click_local()))
tap_make = lru_cache(None)(lambda: _flat(tap_local()))
cover_make = lru_cache(None)(lambda: _flat(cover_asm()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))

PARTS = [
    dict(file="235-base.stl", label="받침판(기둥 일곱과 팔 멈춤 턱이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="235-star.stl", label="별 바퀴(이 6개)", count=1, make=star_make, pose="동그란 홈 세 개가 있는 면이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="235-click.stl", label="멈춤 폴", count=1, make=click_make, pose="동그란 홈이 있는 면이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="235-tappet.stl", label="태핏(굵은 핀이 한 몸)", count=1, make=tap_make, pose="평평한 뒷면을 바닥에 놓고 굵은 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="235-cover.stl", label="앞판(긴 창이 뚫린 덮개)", count=1, make=cover_make, pose="넓은 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="235-arm.stl", label="태핏 팔(손잡이가 한 몸)", count=1, make=arm_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_X, count=2, use="축 꼬치(별 바퀴 기둥과 팔 기둥을 가로질러 앞판과 팔이 못 빠지게 해요)", at=["별 바퀴 기둥", "팔 기둥"]),
    dict(len=SK_C, count=len(CAPS) - 1, use="앞판 꼬치(앞판을 꿴 기둥들을 가로질러요)", at=["앞판 기둥"] * (len(CAPS) - 1)),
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
LOST_MM = (14, 18)                                # 올리기 시작해 바퀴가 돌 때까지 손잡이가 헛가는 거리(검사에서 입체로 잼)

FOLD_TXT, BACK_TXT = 36, 12                        # 태핏이 가장 많이 접히는 각, 바퀴가 가장 많이 되돌아가는 각(검사에서 견줌)

GUIDE = dict(
    principle="태핏은 톱니를 밀어 주는 작은 돌기예요. 이 기계에서는 흔드는 팔 끝에 태핏이 달려 있어요. "
              "손잡이를 위로 올리면 태핏이 팔에 걸려 안 접혀요. 그래서 태핏의 코가 별 바퀴의 이를 아래에서 밀어 올려요. 바퀴는 시계 반대 방향으로 돌아요. "
              "손잡이를 아래로 내리면 태핏이 위로 접히면서 다음 이를 타고 넘어요. 이때 바퀴는 거의 멈춰 있어요. 이를 다 넘으면 태핏은 제 무게로 툭 떨어져 펴져요. "
              "바퀴 왼쪽 위에는 멈춤 폴이 있어요. 멈춤 폴은 톱니에 걸려 바퀴가 거꾸로 못 돌게 하는 갈고리예요. 이렇게 한쪽으로만 도는 바퀴를 래칫 바퀴라고 해요. "
              "한 번 왕복할 때마다 바퀴는 이 하나만큼 돌아요. 이가 6개라서 여섯 번 왕복하면 한 바퀴예요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 기둥들이 앞을 봐야 해요. 가장 굵은 기둥이 오른쪽에 와요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        "뒤판을 책상에 눕혀요. 멈춤 폴을 별 바퀴 기둥 바로 위의 가는 기둥에 끼워요. 동그란 홈이 앞을 봐야 해요. 그 왼쪽의 짧은 기둥에는 아무것도 안 끼워요. 불룩한 몸은 왼쪽에, 좁은 코는 아래에 와요. 별 바퀴는 왼쪽 가운데 기둥에 끼워요. 동그란 홈 세 개가 앞을 봐야 해요. 멈춤 폴의 코를 두 이 사이에 넣어요. 바퀴를 시계 방향으로 멈출 때까지 살살 돌려요. 코가 이뿌리의 턱에 걸리면 맞아요.",
        "태핏을 별 바퀴 오른쪽에 눕혀요. 굵은 핀이 앞을 보고, 좁은 코가 바퀴의 이 사이로 가게 놓아요. 아직 기둥에 끼우지 않아요.",
        f"앞판을 기둥들에 끼워 끝까지 눌러요. 태핏의 코가 앞판 뒤로 들어가요. {SK_X} mm 꼬치 하나를 별 바퀴 기둥의 옆 구멍에 밀어 넣어요. {SK_C} mm 꼬치 {len(CAPS) - 1}개를 나머지 세 기둥의 옆 구멍에 하나씩 밀어 넣어요. 모두 양쪽으로 똑같이 나오게 해요.",
        "팔을 손잡이가 앞으로 오게 들어요. 큰 구멍은 오른쪽 굵은 기둥에, 손잡이 뒤쪽 구멍은 태핏의 굵은 핀에 맞춰요. 받침판의 턱은 팔 오른쪽 끝의 굽은 홈에, 태핏의 턱은 손잡이 둘레의 굽은 홈에 들어가요. 맞으면 끝까지 내려가요.",
        f"남은 {SK_X} mm 꼬치를 굵은 기둥의 옆 구멍에 오른쪽에서 밀어 넣어요. 양쪽으로 똑같이 나오게 해요. 팔과 태핏이 못 빠져요. 뒤판을 다시 세워요. 태핏을 위로 살짝 접었다 놓아 보세요. 제 무게로 펴지면 잘 된 거예요.",
        "손잡이를 두 손가락으로 쥐고 맨 아래까지 내려요. 이제 멈출 때까지 천천히 올려요. 바퀴가 이 하나만큼 돌아요. 다시 맨 아래까지 내리면 태핏만 접히며 이를 타고 넘어요. 바퀴는 태핏에 끌려 조금 되돌아가다가 멈춤 폴에 걸려 멈춰요. "
        f"올리기 시작하면 처음 {LOST_MM[0]}~{LOST_MM[1]} mm쯤은 손잡이가 헛가요. 태핏의 코가 이에 닿으러 가는 거리예요. 1초에 두 번보다 빠르게 흔들지 않아요. 바퀴와 태핏 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["앞판의 창으로 태핏을 보며 손잡이를 천천히 내려 보세요. 태핏은 언제 가장 많이 접히고, 언제 툭 펴지나요?",
         "바퀴가 돌 때 멈춤 폴은 어떻게 움직이나요? 멈춤 폴이 없다면 태핏이 내려올 때 바퀴는 어떻게 될까요?",
         "이의 뿌리에는 모델에 없는 가파른 턱이 있어요. 턱이 없고 이가 비스듬하기만 하면, 바퀴가 거꾸로 밀 때 멈춤 폴의 코는 어떻게 될까요?"],
    simplify=[
        "별 바퀴의 크기와 이 6개, 팔의 길이, 두 축의 자리, 태핏의 길이는 모델(책의 기계를 본뜬 3D 설계)을 따랐어요. 한 번 왕복에 이 하나, 곧 60도만큼 도는 것도 같아요. 태핏의 길이만 2 mm쯤 늘였어요.",
        "책에는 태핏을 제자리로 되돌리는 작은 스프링(용수철)이 있어요. 여기서는 스프링 대신 태핏의 무게를 써요. 이를 넘은 태핏은 제 무게로 떨어져 펴져요. 그래서 뒤판을 세워 놓고 움직여야 해요.",
        "3D 설계에는 팔을 흔들어 주는 크랭크(돌리는 원판)와 연결봉이 있어요. 책의 그림에는 없는 부품이라 뺐어요. 여기서는 손으로 팔을 바로 흔들어요.",
        f"팔이 흔들리는 각은 모델이 32.2도이고 여기서는 {SWING[0] - SWING[1]:.1f}도예요. 부품이 조금 크거나 작게 뽑혀도 태핏이 다음 이를 꼭 넘게 하려고 더 흔들어요. 태핏이 접히는 각도 커요. 모델은 21도쯤, 여기서는 {FOLD_TXT}도쯤이에요.",
        "이의 뿌리마다 가파른 턱을 팠어요. 모델의 이 모양으로는 멈춤 폴이 미끄러져 나올 수 있어요. 턱이 있으면 바퀴가 거꾸로 밀 때 멈춤 폴의 코가 더 깊이 걸려요. 멈춤 폴의 모양과 축 자리도 여기에 맞춰 바꿨어요.",
        f"바퀴가 내려오는 태핏에 끌려 되돌아가는 각이 모델보다 커요. 많으면 {BACK_TXT}도쯤이에요. 멈춤 폴이 턱에 걸리면 멈춰요.",
        "멈춤 폴의 왼쪽 위에 짧은 기둥을 세웠어요. 팔을 빨리 흔들면 멈춤 폴이 이에 튕겨 튀어 올라요. 너무 높이 튀면 바퀴가 이 두 개만큼 돌아 버려요. 짧은 기둥이 이것을 막아요. 책에는 없는 부분이에요.",
        "별 바퀴와 멈춤 폴 앞에 앞판을 덮었어요. 이 사이에 손가락이 끼지 않게 하려는 것이에요. 안이 보이도록 좁고 긴 창을 냈어요. 책에는 없는 부품이에요.",
        "태핏과 팔, 코를 굵고 뭉툭하게 했어요. 플라스틱이라 모델 굵기로는 부러질 수 있어요. 태핏의 머리는 둥근 부채꼴로 만들어 접혀도 앞판과의 틈이 안 변해요. 손가락이 끼지 않게 하려는 것이에요.",
        "팔 오른쪽 끝의 굽은 홈에 받침판의 턱이 들어가 있어요. 팔은 이 턱에 닿으면 멈춰요. 손잡이는 태핏이 도는 구멍을 감싼 통을 앞으로 길게 늘인 것이에요. 모델의 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "이와 태핏에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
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
    """만든 별 바퀴 입체를 잘라 이를 세고, 이끝과 이뿌리(턱까지) 반지름, 이 높이 가운데의 두께를 잼"""
    g = big(K.D.man_slice(star_local(), (WZ0 + WZ1) / 2 - 1.0))
    r = np.hypot(*np.array(g.exterior.coords).T)
    seg = [s.length for s in getattr(circ((RT + RR) / 2, n=256).exterior.intersection(Polygon(g.exterior)), "geoms", [])]
    mid = [v for v in seg if v > 0.2]
    return len(mid) - (len(mid) > NT), float(r.max()), float(r.min()), float(np.median(mid))


def before(dr):
    """첫 왕복이 끝났을 때의 바퀴 각(둘째 왕복이 끝난 각과 견줌)"""
    s = Sim(drag=dr)
    s.stroke(*SWING, NS)
    s.stroke(*SWING[::-1], NS)
    return s.rho


PINCH_J = ("pinch()", "pinch(0.3)", "pinch(-0.3)", "pinch(0.0, True)", "pinch(0.3, True)", "pinch(-0.3, True)")
# 두 파이썬이 하나씩 번갈아 가져감(시간이 비슷하게 짝지음)
JOBS = ("fast_table()", PINCH_J[1], PINCH_J[0], PINCH_J[2], PINCH_J[3], PINCH_J[4], "tilt_gaps()", PINCH_J[5], "over_0()", "fem_rows()", "over_1()", "finger_gap()", "walls()", "reach_0()", "seen()", "reach_1()", "keep_report()", "arm_tilt()",
        "_rob(0)", "room()", *(f"_rob({i})" for i in range(1, len(ROB))))


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬 둘에 나눠 맡김(셈과 범위는 그대로). 한 파이썬이 여러 셈을 이어서 하며 한 왕복·윤곽을 한 번만 풂"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    n = int(os.environ.get("MM507_JOBS", "2"))
    with ThreadPoolExecutor(n) as ex:
        procs = list(ex.map(lambda i: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", *JOBS[i::n]], stdout=subprocess.PIPE, env=env), range(n)))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {k: v for q in procs for k, v in pickle.loads(q.stdout).items()}


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, ok, t))                       # noqa: E731
    neg = lambda t: t.replace("-", "빼기 ").replace("+", "더하기 ")           # noqa: E731
    x0, x1, y0, y1 = extent()
    nt, rt, rr, tw = solid_teeth()
    c, cf = cycle(), cycle(drag=False)
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        neg(f"받침판 꼬치 {'·'.join(H_B)}. 바퀴 축은 가로 {OW[0]:g}, 세로 {OW[1]:g}, 팔 받침점은 가로 {OA[0]:.2f}, 세로 {OA[1]:.2f} mm(둘 다 받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨). 두 축 사이는 원본 그대로 {math.hypot(*A_):.1f} mm. 한 왕복 동안 가로 {x0:.1f} 부터 {x1:.1f}, 세로 {y0:.1f} 부터 {y1:.1f} mm(뒤판 {K.BOARD_X[0]:g} 부터 {K.BOARD_X[1]:g}, {K.BASE_TOP:g} 부터 {K.BOARD_Y[1]:g})"))
    go = c[NS - 1][1] - c[0][1]
    dn0 = max(q[1] for q in cf[NS - 1:]) - min(q[1] for q in cf[NS - 1:])
    fo, li = max(q[2] for q in c + cf), max(max(q[3] for q in z) - min(q[3] for q in z) for z in (c, cf))
    per = [q[-1][1] - before(dr) for q, dr in ((c, True), (cf, False))]
    add("원본과 같은 모양과 움직임: 이 6개, 올릴 때 반시계로 이 하나, 내릴 때 태핏이 접혀 넘음", nt == NT and abs(rt - RT) < 0.8 and all(abs(p - PIT) < 0.05 for p in per) and dn0 < 1e-6 and fo > 15.0 and abs(fo - FOLD_TXT) < 1.0 and abs(go - PIT - BACK_TXT) < 1.0,
        f"만든 바퀴를 잘라 센 이 {nt}개, 이끝 반지름 {rt:.2f}(원본 {RT:.2f}, 끝을 둥글림), 이뿌리 {rr:.2f}(원본 {RR:.2f} 에서 멈춤 폴이 걸리는 턱을 더 팜). 윤곽끼리 닿음을 풀어 왕복마다 정확히 {per[0]:.2f}도(바퀴가 멈춤 폴까지 끌려올 때)와 {per[1]:.2f}도(안 끌려올 때, 내리는 동안 {dn0:.2f}도). 끌려올 때 되돌이는 {go - PIT:.1f}도. 태핏은 많아야 {fo:.1f}도 접힘(원본 {FOLD0:g}, 코를 뭉툭하게 하고 되돌이가 있어 더 큼), 멈춤 폴은 {li:.1f}도 들림(원본 {LIFT0:g}). 팔은 {SWING[0]:g}도에서 {SWING[1]:g}도(원본 {SWING0[0]:.1f}도에서 {SWING0[1]:.1f}도)")
    rb = [J[f"_rob({i})"] for i in range(len(ROB))]
    ft_ = [max(q[k] for q in rb) for k in (8, 9)]
    add("뽑기 오차: 모든 윤곽이 한쪽으로 0.3 크거나 작고 축 사이가 0.3 어긋나도(0.2 와 겹친 것도) 한 왕복에 이 하나, 태핏이 다 접힐 수 있고 안 버팀, 코 말고 다른 데가 먼저 안 닿고, 멈춤 폴이 그 위의 턱에 안 걸림", all(abs(a - PIT) < 0.05 and abs(b - PIT) < 0.05 and f + 0.5 < mx and k >= LOCK_NEED and u > 0.0 for _, _, a, b, f, mx, k, u, *_ in rb) and max(ft_) < 0.1,
        neg("; ".join(f"윤곽 {e:+.1f}·축 {d:.1f}: 왕복마다 {a:.2f}·{b:.2f}도, 접힘 {f:.1f}(접힐 수 있는 데까지 {mx:.1f}), 타 넘을 때 버티기 시작하는 마찰 {'없음' if k > 90 else f'{k:.2f}'}, 멈춤 폴이 그 위의 턱까지 {u:.1f}도 남음" for e, d, a, b, f, mx, k, u, *_ in rb)) + f". 바퀴가 가만히 있는 왕복과 멈춤 폴에 걸릴 때까지 뒤로 끌리는 왕복을 모두 봄. 태핏 핀은 여덟 쪽, 멈춤 폴 굴대는 네 쪽으로 굴대 틈까지 몰고, 팔이 멈춤 턱에 먼저 닿아 줄어드는 흔들림까지 셈. 0.3 통통할 때, 홀쭉할 때, 축만 어긋날 때까지 일곱 경우 모두에서 코 말고 다른 데가 파고드는 넓이는 많아야 태핏 {ft_[0]:.3f}, 멈춤 폴 {ft_[1]:.3f} 제곱 mm")
    rm = J["room()"]
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, "두 왕복에서 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    a, b = J["over_0()"], J["over_1()"]
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(두 왕복), 흉내 계산과 입체가 맞음", vo <= TOL_V and min(a[3], b[3]) > 0.3, f"{a[2] + b[2]}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 미는 동안 바퀴만 1.5도 되돌려 보면 태핏과 바퀴 입체가 {min(a[3], b[3]):.1f} 세제곱 mm 넘게 겹침(코가 이에 닿아 있다는 뜻)")
    (tg, who), at = J["tilt_gaps()"], J["arm_tilt()"]
    add("부품이 틈만큼 기울어도 이웃에 안 닿고, 팔이 기울어도 태핏이 안 눌림", tg > 0.5 and all(v[2] >= 0.0 for v in at.values()) and all(at[k][1] < 1e-6 for k in ("앞으로", "뒤로")), f"별 바퀴와 멈춤 폴을 여덟 방향으로 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm. 팔을 입체로 기울여 봄: " + ", ".join(f"손잡이 쪽이 {k} {v[0]:.2f}도까지, 그때 태핏이 앞뒤로 놀 자리 {v[2]:.2f} mm 넘게" for k, v in at.items()) + ". 앞이나 뒤로 기울 때는 기둥 구멍을 넓혀도 같은 각이라 가로 꼬치와 받침이 먼저 받음(기둥이 안 꺾임)")
    kp = J["keep_report()"]
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {a:.2f} mm·{b:.1f} 세제곱 mm" for k, (a, b) in kp.items()))
    lk = locks()
    add(f"팔이 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 크거나 작을 때까지의 최솟값")
    sl = slide_lock("태핏"), slide_lock("멈춤 폴")
    add(f"내려오는 태핏과 멈춤 폴이 이를 타 넘음: 버티기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(sl) >= LOCK_NEED, f"태핏 {'없음(이가 태핏을 접는 쪽으로만 밂)' if sl[0] > 90 else f'{sl[0]:.2f}'}, 멈춤 폴 {sl[1]:.2f}(약 0.1도마다, 굴대 틈이 여덟 방향으로 몰렸을 때까지). 태핏은 이끝을 막 넘기 직전 이가 핀을 팔이 가는 쪽으로 끌어 주는 자리는 안 막히는 것으로 봄")
    pr = push_rows()
    st = min(q[5] + m * q[6] for q in pr if q[-1] for m in (0.0, 0.2, 0.3, 0.5))
    add("미는 동안 태핏이 안 접힘: 이가 태핏을 멈춤 턱 쪽으로 누름(멈춤 폴이 다음 골에 떨어질 때까지)", st > 0.0, f"미는 힘 1 이 태핏을 턱에 누르는 팔이 가장 작을 때 {st:.1f} mm(마찰 0·0.2·0.3·0.5). 0 보다 크면 안 접힘")
    dm = {(n, m): drop_margin(n, m) for n in ("태핏", "멈춤 폴") for m in (0.5, 0.77)}
    fl = (SWING[0] - SWING[1]) / 2 * DEG * LP * (4 * math.pi) ** 2 / 9810.0
    add("태핏과 멈춤 폴이 제 무게로 내려앉음: 마찰 0.5에서 5배, 0.77에서 1.1배 이상", all(v >= (5.0 if m == 0.5 else 1.1) for (n, m), v in dm.items()), "무게가 내리는 힘과 굴대 마찰의 비: " + ", ".join(f"{n} 마찰 {m} 에서 {v:.2f}배" for (n, m), v in dm.items()) + f"(두 왕복의 가장 나쁜 자세). 속을 얼마나 채우든 거의 같음. 1초에 두 번 흔들 때 태핏 핀의 빨라짐은 떨어지는 빨라짐의 {fl:.2f}배(시간 흉내에 넣음)")
    sr = stress_rows(J["fem_rows()"])
    cap = HOLD * RT * min([1.0] + [l_ / s_ for n_, s_, l_ in sr if "바퀴를 거꾸로" in n_])
    dg, sg, so = {m: drag("태핏", m) for m in (0.2, 0.3, 0.5, 0.77)}, seat_line(), click_solid()
    add("바퀴가 거꾸로 안 돎: 멈춤 폴이 이뿌리의 턱에 걸림(마찰이 아니라 모양으로 막음). 버티는 힘이 태핏이 거꾸로 끄는 힘보다 마찰 0.2·0.3·0.5에서 5배, 0.77에서 1.1배 이상", all(cap >= v * (1.1 if m == 0.77 else 5.0) for m, v in dg.items()) and sg >= 5.0 and so[0] > 0.3 and so[1] <= TOL_V,
        f"거꾸로 {cap:.0f} 뉴턴밀리미터까지 버팀(이끝에서 한 손 50 뉴턴), 태핏이 끄는 힘은 " + ", ".join(f"마찰 {m} 에서 {v:.1f}({cap / v:.0f}배)" for m, v in dg.items()) + f". 바퀴가 거꾸로 밀면 코가 골 안으로 끌려드는 각 {sg:.1f}도(마찰이 없어도 안 튕겨 나옴). 앉은 자리에서 겹침 {so[1]:.4f}, 바퀴만 0.6도 되돌리면 {so[0]:.2f} 세제곱 mm")
    hn = {m: (hand_need(m, Z_H), max(hand_need(m, z, *v) for z in (Z_H, HTOP) for v in SLANT.values())) for m in (0.0, 0.2, 0.3, 0.5)}
    add("손 힘: 바퀴 이끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(v) for v in hn.values()) <= 6.67,
        "손잡이 가운데를 곧게, 가장 나쁘게 밀 때: " + ", ".join(f"마찰 {m:g} 에서 {a:.2f}·{b:.2f} 뉴턴" for m, (a, b) in hn.items()) + ". 멈춤 폴, 두 굴대 마찰, 팔과 태핏의 무게까지")
    fa, fb = J["fast_table()"]
    one = lambda q: max(abs(v[0][0] - PIT) for v in q)                        # noqa: E731
    rest_ = lambda q: max(abs(x - PIT) for v in q for x in v[0][1:])          # noqa: E731
    far_ = lambda q: max(v[1] for v in q)                                     # noqa: E731
    at_ = lambda t, q: [v for c, v in t.items() if c[0] == q]                 # noqa: E731
    fv, fw_ = list(fa.values()), list(fb.values())
    add("빠르게 흔들 때(1초에 두 왕복까지): 첫 왕복부터 60도와 1도 안, 두 칸 가거나 건너뛰는 일 0. 둘레가 0.3 통통하거나 홀쭉하고 두 축이 0.3 씩 어긋나도 두 칸 가기 0, 첫 왕복 뒤 1도 안", one(fv) < 1.0 and rest_(fv) < 1.0 and rest_(fw_) < 1.0 and one(fw_) < PIT / 2 and all(v[1] < PIT for v in fv + fw_),
        f"힘으로 푼 시간 흉내 {len(fv)}가지(0.00002초마다, 마찰 {'·'.join(f'{m:g}' for m in FAST_MU)}, {'·'.join(FAST_K)}, 되튐 0.15·0.4·0.65). 처음 자세는 조립 글대로 바퀴가 멈춤 턱에 앉은 자세. 60도에서 벗어난 가장 큰 각(첫 왕복·그 뒤): " + "; ".join(f"1초에 {q:g}번 {one(at_(fa, q)):.2f}·{rest_(at_(fa, q)):.2f}도" for q in (1.0, 1.5, 2.0))
        + f". 오차를 섞은 {len(fw_)}가지: " + "; ".join(f"1초에 {q:g}번 {one(at_(fb, q)):.2f}·{rest_(at_(fb, q)):.2f}도" for q in (1.0, 2.0)) + f". 휙 올리면 바퀴가 제 힘으로 새 골에서 많아야 {far_(fv + fw_):.0f}도 더 갔다가(다음 골은 60도) 멈춤 폴의 무게에 밀려 되돌아와 턱에 앉음. 참고: 1초에 세 번은 두 칸을 갈 수 있어 학생 글에서 두 번까지로 정함. 멈춤 폴 위의 턱이 {CSTOP[2]:g}도 넘게 튀어 오르는 것을 막음")
    lm = lost_motion()
    mm = [q * DEG * LP for q in lm[:2]]
    add("헛가는 양을 입체로 재서 학생 글에 적음", abs(mm[0] - LOST_MM[0]) < 1.0 and abs(mm[1] - LOST_MM[1]) < 1.0 and lm[3] <= TOL_V and lm[4] > 0.3 and f"처음 {LOST_MM[0]}~{LOST_MM[1]} mm쯤" in GUIDE["steps"][7], neg(f"올리기 시작해 {lm[0]:.1f}도({mm[0]:.1f} mm, 바퀴가 멈춤 폴까지 끌려왔을 때)나 {lm[1]:.1f}도({mm[1]:.1f} mm, 안 끌려왔을 때) 뒤에 바퀴가 돎. 그 자리에서 태핏과 바퀴 입체 겹침 {lm[3]:.4f}, 바퀴를 붙잡고 1도 더 올리면 {lm[4]:.1f} 세제곱 mm. 내려올 때 태핏은 팔이 {lm[2]:.1f}도일 때 펴짐(맨 아래에서 {SWING[0] - lm[2]:.1f}도 앞)"))
    fp = max(h[0] for h in tap_hits())
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        f"손잡이·태핏 머리 끝·앞판을 50 뉴턴으로 옆으로·앞으로·뒤로, 멈춤에 닿은 채, 바퀴를 붙잡고 손잡이를 50 뉴턴으로(태핏이 이를 {fp:.0f} 뉴턴으로 밂. 마찰은 이 힘을 줄이므로 0 이 가장 나쁨), 바퀴를 거꾸로 50 뉴턴으로 비틀 때(멈춤 폴이 {seat_forces()[2]:.0f} 뉴턴을 받음). 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr) + ". 유한 요소는 0.1 mm 칸. 칸을 0.05, 0.033 mm 로 줄이면 별 바퀴의 이는 12.0, 12.2 로 모임")
    ap = anchor_pull()
    add(f"받침판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fd, fw = J["finger_gap()"]
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", LP >= 18 and HTOP <= 60.0 and fd >= FING_NEED, f"축에서 {LP:.1f}, 앞 끝 {HTOP:g}, 굵기 {2 * KN_R:.1f}(태핏 핀을 감싼 통까지 한 몸), 한 왕복 가장 가까운 것 {fw} {fd:.1f} mm. 팔 기둥은 {TOP_A:.1f} mm 까지 나옴")
    pj = [J[k] for k in PINCH_J]
    top = lambda q: max(((v, k, p) for p, d in q.items() for k, v in d.items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}·{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for q in pj for d in q.values() for v in d.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[:3])) + ". 가는 손가락: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[3:])) + ". 손잡이로 흔들 때, 올리거나 내리다 말고 되돌릴 때, 아홉 자세에서 태핏을 손으로 끝까지 접었다 펼 때를 모두 봄. 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음. 참고: 실제 입체를 높이마다 잘라 따로 푼 셈(0.3 크고 작을 때까지)으로는 지름 16 은 많아야 30.7 뉴턴, 가는 손가락은 팔과 팔 밑 원판에서 33.7~34.5 뉴턴(벌어진 각 96~99도). 두 면이 90도 넘게 벌어져 손가락이 눌리지 않고 밀려나는 자리이고, 90도 안쪽은 모두 한도 아래")
    r0, r1 = J["reach_0()"], J["reach_1()"]
    add("태핏과 멈춤 폴이 이를 무는 자리에 손가락이 못 닿음(실제 입체에 지름 7.5 공을 앞·옆·뒤에서 굴려 넣어 봄)", min(r0[0], r1[0]) > 0.0, f"코 끝 둘레 4 mm 까지 공이 가장 가까이 간 거리: 태핏 {r0[0]:.2f}, 멈춤 폴 {r1[0]:.2f} mm({r0[1] + r1[1]}자세). 지름 7.5 는 가는 손가락이 눌린 굵기")
    se = J["seen()"]
    add("요점이 앞에서 보임: 한 왕복의 고른 값 50퍼센트 이상", min(v[0] for v in se.values()) >= 0.5, f"앞판의 창(폭 {WIN[0]:g} mm)으로 " + ", ".join(f"{k} {100 * a:.0f}퍼센트(가장 가릴 때 {100 * b:.0f})" for k, (a, b) in se.items()) + "가 보임(코는 둘레 6 mm 원)")
    pt = assembly_path()
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    wl = J["walls()"]
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 이 높이 가운데 두께 2 mm 이상", min(wl.values()) >= K.MIN_WALL and tw >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90) + f", 이 {tw:.2f}")
    ends = {"별 바퀴 기둥": SK_X - 2 * PW_R, "팔 기둥": SK_X - 2 * PA_R, "나머지 앞판 기둥": SK_C - 2 * PC_R}
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒤로 2 mm, 가로 꼬치가 기둥 밖으로 양쪽 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and min(ends.values()) / 2 >= 2.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. " + ", ".join(f"{k} 양쪽으로 {v / 2:.1f}" for k, v in ends.items()) + " mm. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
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
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "별 바퀴": ("#93c5fd", "#1e40af"), "팔": ("#fbbf24", "#92400e"), "태핏": ("#fca5a5", "#b91c1c"), "멈춤 폴": ("#86efac", "#15803d"), "앞판": ("#e2e8f0", "#475569")}
ORDER = ("받침판", *(f"받침판 꼬치 {h}" for h in H_B), "멈춤 폴", "별 바퀴", "태핏", "앞판", *COVER_SK, "팔", "팔 축 꼬치")
DRAW_S, ASM_S = cycle()[NS // 2 + 10], cycle()[ASM]


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def knob(s):
    return circ(KN_R, pin_xy(s[0]))


def caps_():
    return [circ(r, cap_xy(i)) for i, (_, _, r, _, _) in enumerate(CAPS)]


def base_lines():
    """앞에서 본 받침판의 기둥과 턱"""
    return [circ(PK_R, click_xy()), affinity.translate(circ(CSTOP[1], click_stop()), *OW), circ(CAP_B, cap_xy(1)), circ(CAP_B, cap_xy(2)), circ(CAP_B, cap_xy(3)), circ(PW_R, OW), affinity.translate(pad_plan(), *OA), affinity.translate(stop_plan(), *OA), circ(PA_R, OA)]


def tap_lines(s):
    """앞에서 본 태핏의 핀, 턱, 머리의 테"""
    q, a = pin_xy(s[0]), tap_ang(s)
    return [put(rim_plan(), a, q), put(stub_plan(), a, q), circ(TP_R, q)]


def arm_lines(s):
    return [put(spine_plan(), s[0], OA), circ(HUB_A, OA), knob(s)]


def dots(s):
    """별 바퀴와 멈춤 폴의 앞면에 있는 동그란 홈"""
    return {"별 바퀴": [circ(DENT[1], pol(DENT[0], s[1] + DENT_A + 120.0 * i, OW)) for i in range(3)], "멈춤 폴": [circ(DENT[1], put(Point(CL[1][0], CL[1][1]), s[3], click_xy()).coords[0])]}


def _paint(f, d, s, front, op=0.95):
    for k in ORDER:
        if front and k in COVER_SK:
            continue
        if front and k == "팔 축 꼬치":
            f.path(circ(PA_R, OA), *COL["받침판"], 0.9, op)
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, 0.6 if front and k == "앞판" else op)
        if not front:
            continue
        for g in {"받침판": base_lines(), "태핏": tap_lines(s), "팔": arm_lines(s), **dots(s)}.get(k, []):
            f.path(g, {"받침판": "#fdba74", "태핏": "#f87171", "팔": "#fde68a"}.get(k, "#f8fafc"), COL[k][1], 0.9, op)
        if k == "앞판":
            for i, g in enumerate(caps_()):
                f.path(g, *COL["받침판"], 0.9, op)
                f.path(front_proj(d[COVER_SK[i]]), *SKC, 0.9, op)
            f.path(circ(PK_R, click_xy()), *COL["받침판"], 0.9, op)


def stroke_graph(f, x0, y0, w, h, up, down):
    """Draw a small arm-angle (z) vs wheel-angle (v) line graph into SVG writer f.

    Args:
        f: SVG figure exposing f.raw(svg_string) and f.text(x, y, s, "s", anchor, px=True)
        x0, y0, w, h: pixel position and size of the plot area
        up, down: lists of (z, v) pairs; z in [150, 188] deg, v in [-18, 62] deg
    """
    def px(z):
        # Left edge = low arm (z=188), right edge = high arm (z=146)
        return x0 + (188 - z) / 42 * w

    def py(v):
        # Bottom = v=-18, top = v=62
        return y0 + h * (1 - (v + 18) / 80)

    # Vertical grid lines at arm ticks (no labels)
    for z in (186, 176, 166, 156, 146):
        x = px(z)
        f.raw(
            f'<line x1="{x:.1f}" y1="{y0:.1f}" x2="{x:.1f}" y2="{y0 + h:.1f}" '
            f'stroke="#cbd5e1" stroke-width="1"/>'
        )

    # Horizontal grid lines at wheel ticks, labeled on the left
    for v in (0, 20, 40, 60):
        y = py(v)
        f.raw(
            f'<line x1="{x0:.1f}" y1="{y:.1f}" x2="{x0 + w:.1f}" y2="{y:.1f}" '
            f'stroke="#cbd5e1" stroke-width="1"/>'
        )
        f.text(x0 - 4, y + 3, str(v), "s", "end", px=True)

    # Axis captions
    f.text(x0, y0 + h + 16, "팔이 아래", "s", "start", px=True)
    f.text(x0 + w, y0 + h + 16, "팔이 위", "s", "end", px=True)
    f.text(x0 - 16, y0 - 10, "바퀴가 돈 각(도)", "s", "start", px=True)

    # Data polylines: solid red for up, dashed blue for down
    for pts, color, dash in (
        (up, "#b91c1c", ""),
        (down, "#1e40af", ' stroke-dasharray="6,4"'),
    ):
        if not pts:
            continue
        coords = " ".join(f"{px(z):.1f},{py(v):.1f}" for z, v in pts)
        f.raw(
            f'<polyline points="{coords}" fill="none" stroke="{color}" '
            f'stroke-width="2.4"{dash}/>'
        )


def draw_assembly():
    f = K.Fig(1440, 780)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 손잡이를 올리며 태핏이 별 바퀴의 이를 미는 모습이에요", "s", "start", px=True)
    f.at(430, 660, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d, s = all_solids(DRAW_S), DRAW_S
    _paint(f, d, s, True)
    q = pin_xy(s[0])
    n = pol(L_NOSE - 1.0, tap_ang(s), q)
    f.label(q[0] + 4, q[1] + 6, 60, 158, "손잡이(위아래로 흔들어요)", "start")
    f.label((q[0] + OA[0]) / 2, (q[1] + OA[1]) / 2, 74, 128, "태핏 팔", "start")
    f.label(OA[0] + 4, OA[1], 84, 104, "팔 기둥", "start")
    f.label(*pol(28, tap_ang(s) + 45, q), 30, 18, "태핏의 머리", "start")
    f.label(n[0], n[1], 20, 144, "태핏의 코", "start")
    f.label(*pol(23, s[1] + 60, OW), -88, 66, "별 바퀴", "end")
    f.label(*pol(22, s[3] - 16, click_xy()), -86, 146, "멈춤 폴", "end")
    f.label(cap_xy(2)[0], cap_xy(2)[1] + 16, -80, 23, "앞판(긴 창이 있어요)", "end")
    f.label(80, 24, 88, 16, "받침판", "start")
    f.arc_arrow(OW[0], OW[1], 33, 200, 290)
    f.text(850, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(880, 660, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, s, False, 0.8)
    f.label(HTOP - 3, q[1] + 6, 60, q[1] + 26, "손잡이", "start")
    f.label(VZ1 - 1, 146, 40, 152, "앞판", "start")
    f.label(HUB_Z - 6, OA[1], 74, OA[1] - 26, "태핏 팔", "start")
    f.label(TZ0 + 3, q[1] - 26, 52, 24, "태핏", "start")
    c = cycle()
    r0 = c[NS - 1][1] - PIT
    f.text(1150, 330, "한 왕복 동안 바퀴가 도는 양", "t", "start", px=True)
    stroke_graph(f, 1180, 370, 220, 180, [(v[0], v[1] - r0) for v in c[:NS:3]], [(v[0], v[1] - r0) for v in c[NS - 1::3]])
    f.text(1150, 606, "빨간 줄: 올릴 때(이 하나만큼 돌아요)", "s", "start", px=True)
    f.text(1150, 624, "파란 점선: 내릴 때(끌려서 조금 되돌아가다", "s", "start", px=True)
    f.text(1150, 640, "멈춤 폴에 걸려 멈춰요)", "s", "start", px=True)
    K.notes(f, 720, ["● 손잡이를 올리면 태핏의 코가 이를 밀어 별 바퀴가 시계 반대 방향으로 돌아요. 내리면 태핏만 접히며 다음 이를 타고 넘어요.",
                     "● 뒤에서 앞으로: 받침판, 별 바퀴와 멈춤 폴과 태핏, 앞판, 팔. 태핏은 팔 뒤에 있고 굵은 핀이 손잡이 속에서 돌아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1120)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.7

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

    show(base_make(), 320, 300, "받침판", [f"팔 기둥 지름 {2 * PA_R:g}, 별 바퀴 기둥 지름 {2 * PW_R:g}, 둘 사이 {math.hypot(*A_):.1f}", "별 바퀴 기둥 바로 위의 가는 기둥에 멈춤 폴을 끼워요"])
    show(cover_make(), 830, 300, "앞판", [f"긴 창의 폭 {WIN[0]:g}"])
    show(star_make(), 1140, 200, "별 바퀴", [f"이끝 반지름 {RT:.1f}, 이 {NT}개", "동그란 홈 세 개가 있는 면이 앞이에요"])
    show(click_make(), 1140, 510, "멈춤 폴", ["동그란 홈이 있는 면이 앞이에요"])
    show(arm_make(), 300, 850, "태핏 팔", [f"기둥 구멍에서 손잡이까지 {LP:.1f}", "손잡이 뒤쪽에 태핏 핀이 들어갈 구멍이 있어요"])
    show(tap_make(), 830, 850, "태핏", [f"핀에서 코 끝까지 {L_NOSE + RN:.1f}, 핀 지름 {2 * TP_R:g}"])
    K.notes(g, 1060, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    da, dz = ({k: front_proj(m) for k, m in all_solids(s).items()} for s in (ASM_S, cycle()[NS - 1]))
    T, hs = GUIDE["steps"], list(H_B)
    base = [da["받침판"], *base_lines()]
    tl, al = tap_lines(ASM_S), arm_lines(ASM_S)
    cov = [da["앞판"], *caps_(), *(da[k] for k in COVER_SK)]
    o3 = base + [da["멈춤 폴"], da["별 바퀴"], circ(PK_R, click_xy()), circ(PW_R, OW)]
    o4 = o3 + [da["태핏"], *tl]
    o5 = o4 + cov
    side = lambda i, L: pol(L, CAPS[i][3], cap_xy(i))                         # noqa: E731
    z = base + [dz["멈춤 폴"], dz["별 바퀴"], dz["태핏"], *tap_lines(cycle()[NS - 1]), dz["앞판"], *caps_(), *(dz[k] for k in COVER_SK), dz["팔"], *arm_lines(cycle()[NS - 1]), circ(PA_R, OA), dz["팔 축 꼬치"]]
    ax = pol(1.0, XA_A + 180.0)
    q = pin_xy(cycle()[NS - 1][0])
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_BASE, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=[da["멈춤 폴"], da["별 바퀴"], *(g for v in dots(ASM_S).values() for g in v)], old=base, sk_old=hs),
        dict(cap=T[3], new=[da["태핏"], *tl], old=o3, sk_old=hs),
        dict(cap=T[4], new=cov, old=o4, sk_old=hs, arrows=[(*side(i, 34), *side(i, 16)) for i in range(len(CAPS))]),
        dict(cap=T[5], new=[da["팔"], *al], old=o5 + [circ(PA_R, OA)], sk_old=hs),
        dict(cap=T[6], new=[da["팔 축 꼬치"]], old=o5 + [da["팔"], *al, circ(PA_R, OA)], sk_old=hs, arrows=[(OA[0] + 40 * ax[0], OA[1] + 40 * ax[1], OA[0] + 17 * ax[0], OA[1] + 17 * ax[1])]),
        dict(cap=T[7], old=z, sk_old=hs, spin=[(OW[0], OW[1], 33, 190, 290)], arrows=[(q[0], q[1] + 16, q[0], q[1] + 44), (q[0] + 8, q[1] + 44, q[0] + 8, q[1] + 16)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, per_row=3, pw=450,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(ASM_S), statics()
    pr = lambda f_, m: dict(kind="print", file=f"235-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침판 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("click", mv["멈춤 폴"]), pr("star", mv["별 바퀴"])]),
        dict(text=T[3], add=[pr("tappet", mv["태핏"])]),
        dict(text=T[4], add=[pr("cover", st["앞판"]), *(sk(CAPS[i][4], "별 바퀴 기둥" if i == 0 else "앞판 기둥", st[k]) for i, k in enumerate(COVER_SK))]),
        dict(text=T[5], add=[pr("arm", mv["팔"])]),
        dict(text=T[6], add=[sk(SK_X, "팔 기둥", st["팔 축 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps({j: eval(j) for j in sys.argv[2:]}))
