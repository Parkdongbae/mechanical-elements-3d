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

NO = 241
NAME = "한 이빨 바퀴"
MODEL = "m241"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k241.ts K241, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
NT, PIT = 18, 20.0
RT, RR0, LAND = 1.115 * SC, 0.975 * SC, 7.0           # 톱니바퀴의 이끝, 이뿌리, 이뿌리의 평평한 폭(도)
C0, S0, P0 = (0.45 * SC, 1.80 * SC), (-0.8602 * SC, 1.1835 * SC), (-0.899 * SC, 2.432 * SC)      # 톱니바퀴, 이 하나 바퀴, 멈춤쇠의 축
O = (C0[0], C0[1] + 1.78)                               # 톱니바퀴 축의 자리(손잡이를 쥔 손가락이 바닥판에 안 닿게 원본에서 셋을 함께 1.8 올림)
S, P = (S0[0] - C0[0], S0[1] - C0[1]), (P0[0] - C0[0], P0[1] - C0[1])      # 톱니바퀴 축에서 잰 두 축
DIST = math.hypot(*S)
AS = math.degrees(math.atan2(S[1], S[0])) % 360.0     # 톱니바퀴에서 이 하나 바퀴를 본 방향(205.2도)
DISC_R, RF0, SPAN0, LIFT0 = 0.43 * SC, (0.418 + 0.045) * SC, 57.67, 21.58 - 15.63      # 작은 원판, 이 끝이 도는 반지름, 미는 동안 도는 각, 멈춤쇠가 들리는 각

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE, AX = 5.0, 0.2
Z0 = Z_BASE + AX                                      # 도는 세 부품의 뒷면
DZ1 = 8.9                                             # 작은 원판의 앞면
WZT, WZ1, WEB_T, WEB_A = 11.0, 19.5, 3.0, 9.6         # 톱니의 뒷면, 톱니바퀴의 앞면, 앞판 두께(바깥쪽, 넓은 단을 덮는 안쪽)
FZ1 = 28.0                                            # 한 이의 앞면(손잡이 아래 비탈이 끝나는 높이)
CZN, CZ1, CZT = 20.5, 25.7, 47.0                      # 멈춤쇠: 코의 앞면, 몸통의 앞면, 끝에 달린 무거운 덩이의 앞면
BEAR, HTOP = 40.1, 48.0                               # 손잡이 속 구멍이 기둥을 감싸는 앞 끝, 손잡이 앞 끝
Z_THR, PT_R = 4.4, 10.5                               # 이 하나 바퀴 둘레의 받침판을 낮춘 높이, 낮추지 않고 바퀴 뒷면을 받치는 가운데의 반지름(마찰이 드는 팔을 줄임)
Z_NAR = 29.5                                          # 이 하나 바퀴의 기둥이 가늘어지는 높이
SKR = K.SKEWER_D / 2
UP = 2.0                                              # 기둥이 꼬치 구멍보다 앞으로 더 솟은 길이
SKN = K.SKEWER_REF / 2                                # 부품의 높이를 정할 때 쓰는 기준 꼬치(꼬치가 달라져도 부품 모양은 그대로)
SK_BACK = -8.0

# ═════════════════ 치수 ═════════════════
CLR = 0.15                                            # 굴대 틈(한쪽)
RR = 47.9                                             # 만든 이뿌리(원본 48.75 보다 0.85 깊게: 한 이의 끝이 바닥에 안 닿게)
PB_R = 22.0                                           # 톱니바퀴를 받치는 넓은 단의 반지름(넓을수록 마찰이 커서 바퀴가 넘쳐 돌지 않음)
PA_R, PS_R, PS_N, PP_R = 11.0, 9.1, 7.5, 7.75          # 기둥: 톱니바퀴, 이 하나 바퀴(뒤쪽, 앞쪽), 멈춤쇠
HUB_A, HB, KN, CUP = 24.5, 13.0, 23.6, 10.8           # 톱니바퀴 가운데 통, 이 하나 바퀴의 통, 손잡이, 손잡이 앞쪽 움푹한 곳의 반지름
NOTCH = (-2.0, 29.0)                                  # 손잡이에 낸 홈: 한 이의 앞 모서리에서 잰 두 끝의 방향(이가 톱니를 미는 자리가 보임)
HUB_P = 10.7                                          # 멈춤쇠의 받침 둘레
TIP = 0.7                                             # 이끝의 뭉툭한 폭(도)
RF = 23.0                                            # 한 이의 끝(원본 23.15)
RIM_IN = 44.5                                         # 톱니바퀴 테의 안쪽
BACK = 4.53                                           # 멈춘 바퀴가 멈춤쇠에 걸릴 때까지 되돌아갈 수 있는 각(목표)
NOSE_R, NOSE_T, NOSE_C = 52.0, 3.0, 0.3              # 코 바닥이 있는 거리(톱니바퀴 축에서), 곧은 면의 아래가 바퀴 앞쪽으로 더 나온 각, 바닥 쪽 모서리를 깎은 폭
NOSE_L = ((68.0, 12.0), (61.0, 9.0), (NOSE_R + 2.2, 4.4), (NOSE_R, 2.8))      # 코의 왼쪽 옆면
SHOE_O = 73.0                                         # 신의 바깥 반지름
REACH = 61.5                                          # 멈춤쇠의 끝이 제 축에서 뻗은 길이(길수록 손이 끝을 눌러 손가락을 세게 끼움)
SHOE_K = 0.03                                         # 신이 코에서 멀어지는 1도마다 벌어지는 양(손가락이 신과 이끝 사이에 물리지 않고 밀려나게)
LIFT_F = 1.0                                          # 멈춤쇠의 앞쪽 두꺼운 데의 밑면이 신보다 물러난 양
SHOE_R, SHOE_A = 55.95, 18.0                         # 코 오른쪽에서 이끝에 얹히는 굽은 신의 안쪽 반지름, 신이 감싸는 각
ARM = ((6.15, 86.0, 139.0), (7.5, 68.5, 112.0), (8.0, 65.5, 104.0))      # 멈춤쇠의 팔을 이루는 둥근 마디: 반지름, 자리(톱니바퀴 축에서 거리와 방향)
NECK = 2.6                                            # 다리의 오른쪽이 받침 통보다 들어간 양(손가락이 다리와 이끝 사이에 물리지 않게)
TAIL_P = (9.5, 2.0, 205.0)                            # 멈춤쇠 받침의 꼬리(끝을 앞으로 당길 때 받침판에 기대는 데): 반지름, 축에서의 거리와 방향
CZL = 22.5                                            # 멈춤쇠 다리와 팔의 앞면(톱니 앞은 CZN 까지만)
UP_LIM, UP_R, UP_Z = 7.7, (52.0, 60.0), 10.5         # 멈춤쇠가 위쪽 턱에 닿을 때까지 들리는 각, 턱이 있는 자리(멈춤쇠의 축에서), 턱의 앞면
UP_T = 5.5                                            # 턱의 두께의 반
SK_A, SK_S, SK_AN = 30, 20, 15                         # 톱니바퀴 기둥의 꼬치, 다른 두 기둥의 꼬치, 받침 꼬치
XW = 4.2                                              # 톱니바퀴 기둥의 나란한 두 꼬치가 축에서 비켜난 거리
XA, XS, XC = 45.0, 12.2, 43.0                         # 꼬치가 놓인 방향(톱니바퀴, 이 하나 바퀴, 멈춤쇠)

HOLE_A = 180.0                                        # 손잡이 옆벽에서 꼬치를 넣는 구멍의 방향(한 이의 앞 모서리에서)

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


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def teeth_outline(rr=RR):
    """톱날 모양 이 18개(원본 sawWheelOutline241 과 같은 식). 곧은 면이 0, 20, 40 ... 도에 옴"""
    p = []
    for k in range(NT):
        a = k * PIT
        p += [pol(rr, a + LAND * i / 3) for i in range(4)]
        p += [pol(rr + (RT - rr) * u / 10, a + LAND + (PIT - LAND - TIP) * u / 10) for u in range(1, 11)] + [pol(RT, a + PIT - 0.01)]
    return Polygon(p)


@lru_cache(None)
def made_teeth():
    """실제로 만드는 이: 이끝 0.3, 구석 0.3 둥글림"""
    return teeth_outline().buffer(-0.3, 8).buffer(0.6, 8).buffer(-0.3, 8)


@lru_cache(None)
def finger_plan():
    """이 하나 바퀴의 통과 쉼표처럼 굽은 한 이(축이 원점, 이의 앞 모서리가 0도)"""
    g = Polygon([(0.0, 0.0), pol(HB - 1.0, -58.0), *(pol(RF, a) for a in np.linspace(-15.0, 0.0, 12)), pol(HB - 1.0, -22.0)])
    return g.union(circ(HB, n=128)).buffer(1.5, 16).buffer(-1.5, 16).buffer(-0.45, 16).buffer(0.45, 16)


REST = 11.02                                         # 이가 빠져나간 뒤 톱니바퀴가 선 자리(곧은 면이 0도에서 돌아간 각)
NOSE_A = 100.0 + REST + BACK                          # 멈춤쇠의 코가 걸리는 곧은 면의 방향(원본은 92도: 한 칸 왼쪽)


def _at_nose(r, s):
    """코의 곧은 면에서 잰 자리: 톱니바퀴 축에서의 거리, 왼쪽으로 비킨 거리"""
    c, q = math.cos(NOSE_A * DEG), math.sin(NOSE_A * DEG)
    return r * c - s * q, r * q + s * c


def _face(r):
    return (r - NOSE_R) * math.tan(NOSE_T * DEG)


@lru_cache(None)
def click_nose():
    """멈춤쇠의 코(톱니바퀴 축이 원점, 되돌이를 막고 있는 자세)와, 그 오른쪽에서 이끝에 얹혀 코가 이뿌리까지 안 내려가게 받치는 굽은 신"""
    nose = Polygon([_at_nose(NOSE_R, NOSE_C), _at_nose(NOSE_R + 1.5 * NOSE_C, _face(NOSE_R + 1.5 * NOSE_C)), _at_nose(68.0, _face(68.0)), *(_at_nose(*q) for q in NOSE_L)])
    a = np.linspace(NOSE_A + 2.0, NOSE_A - SHOE_A, 40)
    return nose.union(Polygon([pol(SHOE_R + SHOE_K * max(NOSE_A - q, 0.0), q) for q in a] + [pol(SHOE_O, q) for q in a[::-1]]))


def _hull(*q):
    return unary_union([circ(r, c) for r, c in q]).convex_hull


@lru_cache(None)
def click_plan():
    """멈춤쇠의 앞에서 본 윤곽(톱니바퀴 축이 원점, 걸린 자세): 받침에서 위로 솟아 톱니와 넉넉히 떨어졌다가 코 위에서 내려옴"""
    c = [(q[0], pol(*q[1:])) for q in ARM]
    g = unary_union([circ(HUB_P, P), _hull((HUB_P - NECK, (P[0] - NECK, P[1])), c[0]), _hull((HUB_P, P), (TAIL_P[0], pol(*TAIL_P[1:], P))), *(_hull(p, q) for p, q in zip(c, c[1:])), click_nose()])
    a = np.linspace(NOSE_A + 10.0, NOSE_A - SHOE_A - 20.0, 60)
    void = Polygon([_at_nose(30.0, _face(30.0)), _at_nose(60.0, _face(60.0)), pol(60.0, NOSE_A - SHOE_A - 20.0), pol(30.0, NOSE_A - SHOE_A - 20.0)]).intersection(Polygon([(0.0, 0.0)] + [pol(SHOE_R + SHOE_K * max(NOSE_A - q, 0.0), q) for q in a]))
    return big(g.buffer(2.5, 16).buffer(-2.5, 16).difference(void).intersection(circ(REACH, P, 256)).buffer(-0.6, 16).buffer(0.6, 16))


# ═════════════════ 움직임(윤곽끼리의 닿음) ═════════════════
@lru_cache(None)
def _fat(e):
    g = made_teeth().buffer(2 * e - 0.001, 16)
    shapely.prepare(g)
    return g


@lru_cache(None)
def _pts(nm):
    g = finger_plan() if nm == "F" else affinity.translate(click_plan(), -P[0], -P[1])
    return shapely.get_coordinates(g.simplify(0.002)) @ np.array([1.0, 1j])


def _on(nm, a, c, rho, e):
    """윤곽 nm 을 a 도 돌려 c 에 놓았을 때 rho 만큼 돈 톱니와 겹치는가"""
    q = (_pts(nm) * cmath.exp(1j * a * DEG) + complex(*c)) * cmath.exp(-1j * rho * DEG)
    return bool(shapely.intersects(_fat(e), shapely.linearrings(np.column_stack((q.real, q.imag)))))      # 톱니바퀴가 훨씬 커서 윤곽 안에 통째로 들 일이 없으니 둘레만 봐도 같음


def f_hit(th, rho, e=0.0, off=(0.0, 0.0)):
    if abs((th - AS) % 360.0 - 180.0) > 80.0:                                 # 이가 톱니바퀴에서 먼 쪽에 있음
        return False
    return _on("F", th, (S[0] + off[0], S[1] + off[1]), rho, e)


def c_hit(g, rho, e=0.0, off=(0.0, 0.0)):
    return _on("C", g, (P[0] + off[0], P[1] + off[1]), rho, e)


@lru_cache(None)
def click_table(e=0.0, off=(0.0, 0.0), n=400):
    """톱니바퀴 한 칸(20도)을 n 으로 나눈 자리마다 제 무게로 얹힌 멈춤쇠의 각(걸린 자세 0, 들리면 +)"""
    out = []
    for i in range(n):
        rho, lo, hi = PIT * i / n, -3.0, 14.0
        g = hi
        while g > lo and not c_hit(g, rho, e, off):                           # 위에서 내려오다 처음 닿는 데
            g -= 0.25
        a, b = g, g + 0.25
        for _ in range(9):
            m = (a + b) / 2
            a, b = (m, b) if c_hit(m, rho, e, off) else (a, m)
        out.append(b)
    return np.array(out)


def gam(rho, e=0.0, off=(0.0, 0.0)):
    t = click_table(e, off)
    return float(t[int(round(rho / PIT * len(t))) % len(t)])


@lru_cache(None)
def latch(e=0.0, off=(0.0, 0.0)):
    """멈춤쇠가 막 떨어지는 톱니바퀴의 각(0~20도): 떨어진 뒤에는 이 각까지만 되돌아감"""
    t = click_table(e, off)
    d = np.roll(t, -1) - t                                                    # 각이 커지는(되돌아가는) 쪽으로 갑자기 높아지는 곳
    return PIT * (int(np.argmax(d)) + 0.0) / len(t)


@lru_cache(None)
def back_path(e=0.0, off=(0.0, 0.0)):
    """멈춤쇠가 내려앉은 뒤 톱니바퀴가 거꾸로 가다 막힐 때까지: [(톱니바퀴의 각, 멈춤쇠의 각)]. 한 걸음(0.02도)마다 멈춤쇠는 0.6도까지 저절로 비켜 오를 수 있고, 그래도 겹치면 막힌 것"""
    r = latch(e, off) - 1.0
    g, out = gam(r, e, off) + 0.03, []
    while r < latch(e, off) + 12.0:
        q = next((g + k for k in np.arange(0.0, 0.61, 0.03) if not c_hit(g + k, r, e, off)), None)
        if q is None:
            break
        while q > -3.0 and not c_hit(q - 0.03, r, e, off):
            q -= 0.03
        g = q
        out.append((r, float(g)))
        r += 0.02
    return tuple(out)


def back_stop(e=0.0, off=(0.0, 0.0)):
    """멈춤쇠가 내려앉은 뒤 톱니바퀴가 거꾸로 가다 막히는 각"""
    return back_path(e, off)[-1][0]


H = 0.5                                               # 손잡이를 돌리는 걸음(도)


@lru_cache(None)
def turn_once(e=0.0, off_s=(0.0, 0.0), off_p=(0.0, 0.0), start=None, way=1, h=H):
    """이 하나 바퀴를 반대쪽(이가 톱니에서 먼 곳)에서 한 바퀴 돌림: [(이의 각, 톱니바퀴의 각, 멈춤쇠의 각)]. start: 처음 톱니바퀴의 각(안 주면 이가 지난번에 빠져나간 자리). way -1: 거꾸로.
    겹치면 톱니바퀴를 가장 조금 비키는 쪽으로 돌림. 거꾸로는 멈춤쇠에 막히는 데까지만. 못 비키면 막힌 것(None 으로 끝남)"""
    rho, out, la = REST if start is None else start, [], latch(e, off_p)
    bp = back_path(e, off_p)

    @lru_cache(None)
    def sit(r):
        """멈춤쇠의 각(처음 앉은 골에서 되돌아가 기댄 동안은 코가 바닥에 앉아 있음). 표의 눈금 사이에서 살짝 겹치면 안 겹칠 때까지 듦"""
        g = min(bp, key=lambda q: abs(q[0] - r))[1] if r > la else gam(r, e, off_p)
        while c_hit(g, r, e, off_p) and g < 14.0:
            g += 0.01
        return g
    stop = lambda r: back_stop(e, off_p) + PIT * math.floor((r - back_stop(e, off_p) - 0.05) / PIT + 1.0)      # noqa: E731  지금 앉은 골에서 되돌아갈 수 있는 끝
    for i in range(int(round(360 / h)) + 1):
        th = AS + way * h * i
        if f_hit(th, rho, e, off_s):
            for k in range(1, 400):
                q = 0.01 * k
                if not f_hit(th, rho - q, e, off_s):
                    rho -= q
                    break
                if rho + q <= stop(rho) and not f_hit(th, rho + q, e, off_s):
                    rho += q
                    break
            else:
                out.append((th, None, None))
                break
        out.append((th, rho, sit(rho)))
    return tuple(out)


# ═════════════════ 받침판의 윤곽(톱니바퀴 축이 원점) ═════════════════
H_B = ("C1", "C7", "B11", "C13", "J1", "P13", "T1", "T7", "T13", "T15")


def _h(h):
    x, y = K.hole(h)
    return x - O[0], y - O[1]


def _w(x0, x1, y0, y1):
    return box(x0 - O[0], y0 - O[1], x1 - O[0], y1 - O[1])


@lru_cache(None)
def stop_ends():
    """위쪽 턱의 두 둥근 끝의 자리(멈춤쇠의 축이 원점): 멈춤쇠가 UP_LIM 도 들리면 팔의 등이 두 군데에서 함께 닿음"""
    arm = put(affinity.translate(click_plan(), -P[0], -P[1]), UP_LIM, (0.0, 0.0))
    return tuple(next(pol(r, a) for a in np.arange(46.0, 140.0, 0.05) if arm.distance(Point(pol(r, a))) >= UP_T) for r in UP_R)


@lru_cache(None)
def stop_plan():
    """멈춤쇠가 너무 젖혀지지 않게 받침판에서 솟은 턱(톱니바퀴 축이 원점)"""
    return affinity.translate(_hull(*((UP_T, q) for q in stop_ends())), *P).union(_hull((3.0, (-60.0, 90.5)), *((UP_T, (q[0] + P[0], q[1] + P[1])) for q in stop_ends()))).intersection(_w(-110, 110, 0.0, K.BOARD_Y[1] - 0.5)).difference(put(affinity.translate(click_plan(), -P[0], -P[1]), UP_LIM, P).buffer(0.02))


@lru_cache(None)
def base_plan():
    return unary_union([circ(PA_R + 14.0), circ(DISC_R + 2.0, S), circ(HUB_P + 3.0, P), stop_plan().buffer(2.0), _hull((3.0, (-60.0, 89.5)), (3.0, (8.0, 89.5))), *(circ(6.5, _h(h)) for h in H_B)]).convex_hull.intersection(_w(-110, 110, K.BASE_TOP + 0.5, K.BOARD_Y[1] - 0.5))


# ═════════════════ 입체 ═════════════════
ZXA, ZXS, ZXC = WZ1 + AX + SKN, BEAR + AX + SKN, CZ1 + AX + SKN      # 가로 꼬치의 높이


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


def cross_hole(z, a, c=(0.0, 0.0), L=60.0, r=None, x0=None):
    """높이 z 에서 a 도 쪽으로 가로지르는 구멍(r 을 안 주면 꼬치에 꼭 맞음, x0 을 주면 거기서 바깥쪽으로만)"""
    return K.prism(teardrop(r or K.FIT_D / 2), -L / 2 if x0 is None else x0, L / 2).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def cross_sk(z, a, c, L):
    return _cyl(SKR, -L / 2, L / 2, n=32).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def rods(nm):
    """기둥마다 가로 꼬치: [(높이, 방향, 가운데, 길이)]"""
    if nm == "A":
        return [(ZXA, XA, pol(XW, XA + 90.0 * s), SK_A) for s in (1, -1)]
    return [(ZXS, XS, S, SK_S) if nm == "S" else (ZXC, XC, P, SK_S)]


BORES = {"A": (PA_R - 2 * WALL, 5.0), "S": (PS_R - 2 * WALL, 2.0), "P": (PP_R - 2 * WALL, 2.4)}      # 기둥 속 구멍: 뒤쪽, 앞쪽(가로 꼬치 구멍 둘레를 두껍게)


def post(nm):
    """기둥(속 구멍과 가로 꼬치 구멍까지): (더할 것, 뺄 것)"""
    c, r, z = {"A": ((0.0, 0.0), PA_R, ZXA), "S": (S, PS_R, ZXS), "P": (P, PP_R, ZXC)}[nm]
    b, b2 = BORES[nm]
    top, zb = z + SKN + UP, (Z_NAR if nm == "S" else z - 6.0) - (b - b2) - 1.0
    if nm == "S":
        add = _cyl(r, Z_BASE - 0.01, Z_NAR, *c) + _cone(r, PS_N, Z_NAR - 0.01, Z_NAR + r - PS_N, *c) + _cyl(PS_N, Z_NAR + r - PS_N - 0.01, top, *c)
    else:
        add = _cyl(r, Z_BASE - 0.01, top, *c)
        if nm == "A":
            add = add + _cyl(PB_R, Z_BASE - 0.01, WZ1 - WEB_A - 0.4, n=128)
    sub = _cyl(b, 1.6, zb - 0.01, *c) + _cone(b, b2, zb - 0.01, zb + b - b2, *c) + _cyl(b2, zb, 90.0, *c)
    for q in rods(nm):
        sub = sub + cross_hole(q[0], q[1], q[2])
    return add, sub


@lru_cache(None)
def base_local():
    """받침판(톱니바퀴 축이 원점)"""
    m, cut = K.prism(base_plan(), 0.0, Z_BASE) - K.prism(circ(DISC_R + 1.5, S).difference(circ(PT_R, S)), Z_THR, 9.0) + K.prism(stop_plan(), Z_BASE - 0.01, UP_Z), []
    for nm in "ASP":
        a, b = post(nm)
        m = m + a
        cut.append(b)
    for h in H_B:                                                             # 꼬치 둘레는 꼬치 끝과 같은 높이로 돋워 튀어나온 것이 없게
        p = _h(h)
        if math.hypot(*p) > RT + 7.0:                                         # 바퀴 뒤에 숨는 꼬치는 그대로 둠
            m = m + K.prism(circ(6.0, p).intersection(base_plan()), Z_BASE - 0.01, SK_BACK + SK_AN)
        cut.append(_cyl(K.FIT_D / 2, -1.0, 90.0, *p, 32))
    for q in cut:
        m = m - q
    return tidy(m)


@lru_cache(None)
def base_asm():
    return base_local().translate((*O, 0.0))


@lru_cache(None)
def wheel_local():
    m = K.prism(made_teeth().difference(circ(RIM_IN, n=128)), WZT, WZ1) + _cyl(RIM_IN + 0.5, WZ1 - WEB_T, WZ1, n=128) + _cyl(HUB_A, Z0, WZ1)
    return tidy(m - _cyl(PA_R + 0.6, 0.0, 40.0) - _cyl(PB_R + CLR, 0.0, WZ1 - WEB_A, n=128) - _cyl(2.0, 0.0, 40.0, *pol(MARK_R, 0.0), 32))


MARK_R = 38.0                                         # 몇 칸 돌았는지 세는 표시 구멍의 자리


@lru_cache(None)
def small_local():
    """이 하나 바퀴(원판, 한 이, 손잡이가 한 몸. 축이 원점, 이가 0도)"""
    r, n = PS_R + CLR, PS_N + CLR
    grip = _cone(HB, KN, FZ1 - (KN - HB) - 0.01, FZ1 - 0.01, n=128) + _cyl(KN, FZ1 - 0.01, HTOP, n=128)
    m = _cyl(DISC_R, Z0, DZ1) + _cyl(HB, DZ1 - 0.01, HTOP) + (grip ^ K.prism(grip_plan(), 0.0, 90.0)) + K.prism(finger_plan(), DZ1 - 0.01, FZ1)
    m = m + (K.prism(finger_plan(), Z0, DZ1) ^ _cone(DISC_R - 0.02, RF + 0.3, DZ1 - (RF + 0.3 - DISC_R) - 0.03, DZ1, n=256))      # 원판 밖으로 나온 이 끝의 밑을 45도로 받침
    m = m - _cyl(r, 0.0, Z_NAR + 0.4) - _cone(r, n, Z_NAR + 0.4, Z_NAR + 0.4 + r - n) - _cyl(n, Z_NAR, 90.0) - _cyl(CUP, BEAR, 90.0)
    return tidy(m - cross_hole(ZXS, HOLE_A, r=SKN + 0.6, x0=2.0))


@lru_cache(None)
def grip_plan():
    """손잡이 둘레(한 이가 톱니를 미는 자리가 보이게 이의 바로 앞을 파냄)"""
    gap = Polygon([(0.0, 0.0)] + [pol(40.0, a) for a in np.linspace(*NOTCH, 20)]).difference(circ(HB + 0.3, n=128))
    return big(circ(KN, n=128).difference(gap).buffer(-1.5, 16).buffer(3.0, 16).buffer(-1.5, 16))


@lru_cache(None)
def shoe_disc():
    """멈춤쇠의 앞쪽(코보다 앞)을 비우는 데: 신의 굽은 밑면 안쪽, 코의 왼쪽은 더 넓게(톱니바퀴 축이 원점)"""
    return Polygon([pol(SHOE_R + LIFT_F + SHOE_K * (NOSE_A - a) if a <= NOSE_A else RT + 8.4, a) for a in np.linspace(NOSE_A - 180.0, NOSE_A + 180.0, 721)[1:]]).buffer(0)


@lru_cache(None)
def click_front():
    """멈춤쇠의 앞쪽 두꺼운 데(받침점이 원점): 받침 통과 끝의 덩이. 톱니 앞은 비워 이가 보이게"""
    g = lump_plan().union(circ(HUB_P)).union(_hull((HUB_P, (0.0, 0.0)), (TAIL_P[0], pol(*TAIL_P[1:]))))
    return g.difference(affinity.translate(shoe_disc(), -P[0], -P[1])).buffer(-0.6, 16).buffer(0.6, 16)


@lru_cache(None)
def click_arm():
    """멈춤쇠의 다리와 팔에서 톱니 앞을 뺀 데(받침점이 원점)"""
    g = affinity.translate(click_plan().difference(shoe_disc()), -P[0], -P[1])
    return big(g.buffer(-0.6, 16).buffer(0.6, 16))


@lru_cache(None)
def click_local():
    """멈춤쇠(받침점이 원점, 걸린 자세)"""
    g = affinity.translate(click_plan(), -P[0], -P[1])
    return tidy(K.prism(g, Z0, CZN) + K.prism(click_arm(), CZN - 0.01, CZL) + K.prism(click_front(), CZN - 0.01, CZ1) + K.prism(lump_plan(), CZ1 - 0.01, CZT) - _cyl(PP_R + CLR, 0.0, 90.0))


@lru_cache(None)
def lump_plan():
    """멈춤쇠 끝의 무거운 덩이(받침점이 원점): 제 무게로 잘 내려앉게"""
    shoe = Polygon([(0.0, 0.0)] + [pol(90.0, a) for a in np.linspace(NOSE_A - 40.0, NOSE_A + 2.0, 30)])      # 신 위쪽도 함께(신과 덩이의 밑면이 나란해 손가락이 사이에 안 들어감)
    g = _hull(*((q[0], pol(*q[1:])) for q in ARM[1:])).union(shoe).difference(shoe_disc())
    return affinity.translate(big(g.intersection(click_plan()).buffer(-0.6, 16).buffer(0.6, 16)), -P[0], -P[1])


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


ROD_NM = {"A": "톱니바퀴 꼬치", "S": "손잡이 꼬치", "P": "멈춤쇠 꼬치"}


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    for nm, t in ROD_NM.items():
        q = [cross_sk(*r).translate((*O, 0.0)) for r in rods(nm)]
        st[t] = q[0] + q[1] if len(q) > 1 else q[0]
    st.update({f"받침 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


def movers(s):
    """자세 (한 이의 각, 톱니바퀴의 각, 멈춤쇠의 각)"""
    return {"톱니바퀴": _place(wheel_local(), s[1], O), "이 하나 바퀴": _place(small_local(), s[0], (S[0] + O[0], S[1] + O[1])), "멈춤쇠": _place(click_local(), s[2], (P[0] + O[0], P[1] + O[1]))}


def all_solids(s):
    return {**statics(), **movers(s)}


# ═════════════════ 무게 ═════════════════
RHO, G_ACC, FILL = 1.24e-3, 9.81e-3, 0.15


@lru_cache(None)
def masses(solid=False):
    """부품마다 (무게 g, 무게 중심, 제 축 둘레의 관성 g 제곱 mm). solid: 속이 꽉 찬 것으로, 아니면 벽 4겹과 위아래 껍데기에 속 15퍼센트로(0.4 mm 마다 잘라 셈)"""
    out = {}
    for nm, f in (("톱니바퀴", wheel_local), ("이 하나 바퀴", small_local), ("멈춤쇠", click_local)):
        m, M, c, I = f(), 0.0, np.zeros(3), 0.0
        b = m.bounding_box()
        zs = np.arange(b[2] + 0.2, b[5], 0.4)
        cut = [K.D.man_slice(m, float(z)).buffer(0) for z in zs]
        for i, z in enumerate(zs):
            core = cut[i].buffer(-WALL) if 3 <= i < len(cut) - 3 and not solid else Polygon()
            core = core.intersection(cut[i - 3]).intersection(cut[i + 3]) if not core.is_empty else core
            for g, k in ((cut[i], 1.0), (core, -(1 - FILL))):
                for p in getattr(g, "geoms", [g]):
                    if p.geom_type == "Polygon" and not p.is_empty:
                        a, j = _polar(p)
                        M, I, c = M + k * a * 0.4, I + k * j * 0.4, c + k * a * 0.4 * np.array([p.centroid.x, p.centroid.y, z])
        out[nm] = (M * RHO, tuple(float(v) for v in c / M), I * RHO)
    return out


def _polar(p):
    """넓이와 원점 둘레의 극관성"""
    A = J = 0.0
    p = orient(p)
    for r in (p.exterior, *p.interiors):
        q = shapely.get_coordinates(r)
        x0, y0, x1, y1 = q[:-1, 0], q[:-1, 1], q[1:, 0], q[1:, 1]
        k = x0 * y1 - x1 * y0
        A += k.sum() / 2
        J += (k * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1)).sum() / 12
    return float(A), float(J)


# ═════════════════ 빠르게 돌릴 때(시간 흉내) ═════════════════
@lru_cache(None)
def room_table(n=200):
    """한 이가 톱니 근처를 지나는 각(1도마다)마다, 톱니바퀴 한 칸(n 으로 나눔)에서 어느 자리로 얼마나 비켜야 안 겹치는가: (첫 각, 표[각][자리] = 가장 가까운 빈 자리까지의 각(도), 0 이면 안 겹침)"""
    out, a0 = [], 125
    for d in range(a0, 236):
        f = np.array([not f_hit(AS + d, PIT * i / n) for i in range(n)])
        i, best = np.arange(n), np.full(n, 99.0)
        for k in np.nonzero(f)[0]:
            v = (k - i + n / 2) % n - n / 2
            best = np.where(np.abs(v) < np.abs(best), v, best)
        out.append(best * PIT / n)
    return a0, np.array(out)


def fast_sim(rps, mu, solid, tb=0.0, n=6, dt=2e-5, bounce=0.4, stop_at=None, log=None):
    """손잡이를 1초에 rps 바퀴로 고르게 돌림(stop_at: 마지막 바퀴에서 이가 그 각에 왔을 때 갑자기 멈춤). 톱니바퀴와 멈춤쇠는 저마다 제 관성으로 움직이고, 한 이와 톱니, 멈춤쇠와 톱니의 닿음을 되튀는 용수철로 풂.
    돌려줌: (한 바퀴가 끝날 때마다 멈춤쇠가 앉은 골의 번호, 그때 톱니바퀴의 각, 멈춤쇠가 들려 있는가)"""
    a0, T = room_table()
    T = T.tolist()
    G = click_table()
    m, q = len(G), len(T[0])
    dG = ((np.roll(G, -1) - np.roll(G, 1)) / (2 * PIT / m))
    lat, bk, low = latch(), back_stop(), back_path()[-1][1]
    dG = [0.0 if abs(v) > 3.0 else float(v) for v in dG]
    G = G.tolist()
    mA, mC = masses(solid)["톱니바퀴"], masses(solid)["멈춤쇠"]
    IA, IC = mA[2] * 1e-6, mC[2] * 1e-6                                       # 뉴턴밀리미터 초 제곱
    wC, cx, cy = mC[0] * G_ACC, mC[1][0], mC[1][1]
    fA, fC = tb + mu * mA[0] * G_ACC * (PB_R + CLR), mu * wC * (PP_R + CLR)
    kA, kC = 9e4, 3e4
    rho, vA, g, vC, seat = REST, 0.0, 0.0, 0.0, 0                             # seat: 멈춤쇠가 지키는 골(되돌아갈 수 있는 끝 = bk + 20*seat)
    N, marks = int(round(1.0 / rps / dt)), []
    ha, hold = math.cos(3 * DEG), None
    for i in range(1, n * N + 1):
        d = i / N * 360.0 % 360.0
        if stop_at is not None and i > (n - 1) * N and d >= stop_at:
            d = stop_at
        t = c = 0.0
        x = d - a0
        if 0 <= x < len(T) - 1:                                               # 한 이가 톱니를 밂
            j = int(x)
            i0 = int(rho / PIT * q) % q
            p = T[j][i0] + (T[j + 1][i0] - T[j][i0]) * (x - j)
            if p:
                vt = 360.0 * rps * DEG * 0.4
                v = -(vA + vt) if p < 0 else vA + vt                          # 다가가는 빠르기(어림: 미는 동안 톱니바퀴는 손잡이의 0.4배로 돎)
                f = kA * abs(p) * DEG * (1.0 if -v * (1 if p < 0 else -1) >= 0 else bounce * bounce)
                t += f if p > 0 else -f
        k = int(math.floor(rho / PIT * m)) % m
        top = G[k]
        rel = rho - PIT * seat
        if rel > lat and g < top - 0.3:                                       # 코가 이미 이끝보다 낮음: 곧은 면이 코에 걸림
            top = low
            if rel > bk:
                t -= kA * (rel - bk) * DEG * (1.0 if vA > 0 else bounce * bounce)
        if g < top:                                                           # 코가 비탈이나 바닥에 얹힘
            f = kC * (top - g) * DEG * (1.0 if vC < vA * dG[k] else bounce * bounce)
            c += f
            t -= f * dG[k] + mu * f / 45.0 * 52.0 * (1 if vA > 0 else -1 if vA < 0 else 0)
        a = g * DEG
        c -= wC * (cx * math.cos(a) - cy * math.sin(a))
        w = vA + t / IA * dt
        fr = fA / IA * dt
        vA = w - fr if w > fr else (w + fr if w < -fr else 0.0)
        w = vC + c / IC * dt
        fr = fC / IC * dt
        vC = w - fr if w > fr else (w + fr if w < -fr else 0.0)
        rho += vA * dt / DEG
        g += vC * dt / DEG
        if g > UP_LIM:                                                        # 위쪽 턱에 부딪혀 되튐
            g, vC = UP_LIM, -bounce * abs(vC)
        s = math.floor((rho - lat) / PIT) + 1
        if s < seat or s > seat and g > G[int(math.floor(rho / PIT * m)) % m] - 0.3:
            seat = s
        if log is not None and i % (N // 60) == 0:
            log.append((round(i / N, 3), round(d, 1), round(rho, 2), round(g, 2), seat))
        if i % N == 0:
            marks.append((seat, round(rho, 2), g > 3.0))
    return marks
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
    half, stride, out = squeeze / 2, max(1, round(step / fine)), {}

    def field(b, reach):
        """몸 b 의 제 자리에서 1 mm 눈금마다 잰 거리(눈금 사이에서는 참값과 0.708 넘게 다르지 않음): 거리, 왼쪽 아래 구석"""
        key = ("field", b)
        if key not in memo or memo[key][2] < reach:
            g = bodies[b][1].simplify(0.01)
            x0, y0, x1, y1 = g.bounds
            xs, ys = np.arange(math.floor(x0 - reach), x1 + reach + 1.0), np.arange(math.floor(y0 - reach), y1 + reach + 1.0)
            memo[key] = shapely.distance(shapely.points(*np.meshgrid(xs, ys, indexing="ij")), g), np.array([xs[0], ys[0]]), reach
        return memo[key]

    def slack(a, b, J):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈. 눈금 거리로 훑되 부호가 눈금으로 안 갈리는 곳과 0 을 지나는 걸음의 앞뒤는 모두 참 거리(그 밖은 부호만 쓰임)"""
        D, o, reach = field(b, half + 1.0)
        f, sure, gb = np.empty((n, len(J))), np.zeros((n, len(J)), bool), bodies[b][0]
        pts = np.full(len(J), half)

        def exact(k, j):
            f[k, j] = dist(at(a, k, J[j], pts[j]), G[b][k]) - half
            sure[k, j] = True
        for s in range(0, n, 32):
            k = np.arange(s, min(s + 32, n))[:, None]
            r = at(a, k, J, pts) - C[gb][k]
            co, si = np.cos(A[gb][k]), np.sin(A[gb][k])
            i = np.rint(co * r[..., 0] + si * r[..., 1] - o[0]).astype(int), np.rint(co * r[..., 1] - si * r[..., 0] - o[1]).astype(int)
            on = (i[0] >= 0) & (i[1] >= 0) & (i[0] < D.shape[0]) & (i[1] < D.shape[1])
            v = np.full(on.shape, reach)
            v[on] = D[i[0][on], i[1][on]]
            f[s:s + 32] = v - half
        exact(*np.nonzero(np.abs(f) <= 0.71))
        flip = (f > 0) != (np.roll(f, -1, axis=0) > 0)            # 이 걸음에 0 을 지남(마지막에서 처음으로 가는 걸음도)
        exact(*np.nonzero((flip | np.roll(flip, 1, axis=0)) & ~sure))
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
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip:
            continue
        go = moved(a, b)
        if go.max() < 1e-9:
            continue
        near = memo.setdefault(("near", squeeze, *sorted((a, b))), None)
        if near is None:
            near = memo["near", squeeze, *sorted((a, b))] = bool(shapely.dwithin(G[a], G[b], squeeze).any())
        if not near:                                              # 어느 자세에서도 눌린 손가락 굵기보다 가까워지지 않는 짝
            continue
        m = len(E[a][0])
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}



def pose(s):
    """자세 → 무리마다 (돌린 각 도, 돌리는 점). 톱니바퀴 축이 원점"""
    return {"F": (s[0], S), "W": (s[1], (0.0, 0.0)), "C": (s[2], P)}


@lru_cache(None)
def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 제 자리의 윤곽, 앞면 높이). e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    bar = lambda q: affinity.translate(rot(box(-q[3] / 2, -SKR, q[3] / 2, SKR), q[1]), *q[2])      # noqa: E731
    pin = lambda nm, r, c: fat(circ(r, c)).union(unary_union([bar(q) for q in rods(nm)]))      # noqa: E731
    cl = affinity.translate(click_plan(), -P[0], -P[1])
    return {"톱니바퀴": ("W", fat(made_teeth()), WZ1), "한 이": ("F", fat(finger_plan()), FZ1), "작은 원판": ("F", fat(circ(DISC_R)), DZ1), "손잡이": ("F", fat(grip_plan()), HTOP),
            "멈춤쇠": ("C", fat(cl), CZN), "멈춤쇠의 팔": ("C", fat(click_arm()), CZL), "멈춤쇠 몸통": ("C", fat(click_front()), CZ1), "멈춤쇠의 덩이": ("C", fat(lump_plan()), CZT),
            "톱니바퀴 기둥": ("fix", pin("A", PA_R, (0.0, 0.0)), ZXA + SKN + UP), "멈춤쇠 기둥": ("fix", pin("P", PP_R, P), ZXC + SKN + UP), "위쪽 턱": ("fix", fat(stop_plan()), UP_Z), "받침판": ("fix", fat(base_plan()), Z_BASE),
            "바닥판": ("fix", _w(K.BOARD_X[0], K.BOARD_X[1], -20.0, K.BASE_TOP), 70.0)}


@lru_cache(None)
def pinch_paths():
    """손으로 움직일 수 있는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 볼 방향)]"""
    rc = max(math.hypot(*q) for q in shapely.get_coordinates(affinity.translate(click_plan(), -P[0], -P[1])))
    far = lambda p: [max(RF * abs(b[0] - a[0]), RT * abs(b[1] - a[1]), rc * abs(b[2] - a[2]) * (abs(b[2] - a[2]) < 3.0 and a[1] == b[1])) * DEG for a, b in zip(p, p[1:])] + [0.0]      # noqa: E731
    out = []
    for nm, st in (("손잡이를 돌림", REST), ("바퀴가 멈춤쇠에 기댄 채 손잡이를 돌림", back_stop())):
        c = list(turn_once(start=st))
        out.append((nm, c, far(c), (1,)))
    c = [q for q in turn_once(way=-1, start=REST) if q[1] is not None]
    k = next((i for i in range(len(c) - 1, 0, -1) if c[i][1] != c[i - 1][1]), len(c) - 1)
    out.append(("손잡이를 거꾸로 돌림", c[:k + 1], far(c[:k + 1]), (1,)))
    for th in (AS, AS + 140.0, AS + 240.0):                                   # 이가 멀리 있을 때, 톱니에 닿기 전, 막 지나간 뒤: 바퀴를 손으로 한 칸 돌림(멈춤쇠가 이를 타고 넘음)
        p = [(th, REST + 5.0 - 0.1 * i, gam(REST + 5.0 - 0.1 * i)) for i in range(420)]
        out.append((f"바퀴를 손으로 돌림(이가 {th - AS:.0f}도)", p, far(p), (1,)))
    for r in (REST, back_stop(), latch() - 1.0, 5.0, 0.5):                             # 멈춤쇠를 손으로 젖혔다 내림
        g = next(q[1] for q in back_path() if q[0] >= r - 0.02) + 0.03 if r > latch() - 0.9 else gam(r)
        p = [(AS, r, a) for a in np.linspace(g, UP_LIM, max(int((UP_LIM - g) / 0.05), 30))]
        out.append((f"멈춤쇠를 젖힘(바퀴 {r:.1f}도)", p, far(p), (1, -1)))
    for g in (4.0, 4.5, 6.5, UP_LIM):                                         # 멈춤쇠를 든 채 바퀴를 손으로 돌림(두 쪽)
        p = [(AS, REST - 0.1 * i, g) for i in range(400)]
        out.append((f"멈춤쇠를 {g:g}도 든 채 바퀴를 돌림", p, far(p), (1, -1)))
    p = [(a, b, UP_LIM) for a, b, _ in turn_once()]                           # 멈춤쇠를 끝까지 든 채 손잡이를 돌림
    out.append(("멈춤쇠를 끝까지 든 채 손잡이를 돌림", p, far(p), (1,)))
    return out


def _runs(q, ok):
    """이어진 자세들로 나눔(빈 자리만, 셋 넘게 이어진 것)"""
    return [r for r in ([a for _, a in g] for k, g in itertools.groupby(zip(ok, q), lambda t: t[0]) if k) if len(r) > 3]


@lru_cache(None)
def click_sweeps(e=0.0):
    """멈춤쇠와 톱니바퀴만 서로 움직이는 길을 촘촘히: 멈춤쇠를 0.25도씩 달리 든 채 바퀴를 한 칸 돌림(두 쪽), 바퀴를 0.25도씩(코가 이끝 바로 옆을 스치는 6.5~8.5도에서는 0.05도씩) 달리 둔 채 멈춤쇠를 젖혔다 내림. 서로 겹치는 자세(있을 수 없음)에서 길을 끊음"""
    rc, out = max(math.hypot(*q) for q in shapely.get_coordinates(affinity.translate(click_plan(), -P[0], -P[1]))), []
    for g in np.arange(0.25, UP_LIM + 0.01, 0.25).tolist() + [UP_LIM]:
        q = [(AS, REST - 0.1 * i, g) for i in range(300)]
        for p in _runs(q, [not c_hit(g, s[1] % PIT, e) for s in q]):
            out.append((f"멈춤쇠를 {g:g}도 든 채 바퀴를 돌림", p, [RT * 0.1 * DEG] * len(p), (1, -1)))
    for r in sorted({*np.arange(0.0, PIT, 0.25).round(2).tolist(), *np.arange(6.5, 8.51, 0.05).round(2).tolist()}):
        q = [(AS, r, a) for a in np.arange(-1.5, UP_LIM + 0.01, 0.05)]
        for p in _runs(q, [not c_hit(s[2], r, e) for s in q]):
            out.append((f"멈춤쇠를 젖힘(바퀴 {r:.2f}도)", p, [rc * 0.05 * DEG] * len(p), (1, -1)))
    return out


@lru_cache(None)
def _solids_of(k):
    return {"fix": lambda: [base_local()], "W": lambda: [wheel_local()], "F": lambda: [small_local()], "C": lambda: [click_local()]}[k]()


@lru_cache(None)
def _solid_cut(k, i, z, e):
    m = _solids_of(k)[i]
    b = m.bounding_box()
    g = K.D.man_slice(m, float(z)).buffer(0).simplify(0.02) if b[2] <= z <= b[5] else Polygon()
    return g.buffer(e) if e and not g.is_empty else g


def seat(s, c, r, z0, z1, e=0.0, tol=1.5):
    """실제 입체에서 지름 2r 공(눌린 손가락)이 평면의 그 자리(축이 원점) tol 안 어디엔가, z0~z1 높이의 살에 닿는 높이로 들어앉을 수 있는가. 바깥에서 거기까지 길이 있는지는 안 봄(더 엄함). e: 모든 입체가 둘레로 통통한 양"""
    p, near, win, lay = pose(s), Point(c).buffer(tol), Point(c).buffer(tol + r + 0.5), {}
    zc = sorted({*np.arange(0.01, z1 + 2 * r + 0.75, 0.75).tolist()} | {round(z + d, 3) for z in (Z_BASE, Z0, DZ1, WZT, WZ1, CZN, UP_Z, CZL, FZ1, CZ1) for d in (-0.01, 0.01)})

    def slab_at(z):
        if z not in lay:
            g = [put(_solid_cut(k, i, z, e), *(p[k] if k != "fix" else (0.0, (0.0, 0.0)))) for k in ("fix", "W", "F", "C") for i in range(len(_solids_of(k)))]
            lay[z] = unary_union([q.intersection(win) for q in g if not q.is_empty])
        return lay[z]
    for z in np.arange(max(z0 - r, r) + 0.1, z1 + r, 0.5):                     # 공은 뒤판 앞에
        fat = unary_union([slab_at(q).buffer(math.sqrt(max((r - 0.03) ** 2 - (q - z) ** 2, 0.0)), 8) for q in zc if abs(q - z) < r - 0.03 and not slab_at(q).is_empty])
        if near.difference(fat).area > 1e-3:
            return True
    return False


ZS = {"톱니바퀴": (WZT, WZ1), "한 이": (DZ1, FZ1), "작은 원판": (Z0, DZ1), "멈춤쇠": (Z0, CZN)}


def pinch_one(i, e=0.0, step=0.5):
    """공통 셈. 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌. 지름 16(12 까지)과 가는 손가락 지름 10(7.5 까지)을 함께. i 번째 길만.
    한도를 넘는 자리는 실제 입체에서 눌린 손가락 굵기의 공이 두 몸 가운데 낮은 쪽의 살 높이에 들어앉을 데가 아예 없을 때만 뺌(뺀 것은 짝과 힘을 남김)"""
    nm, ps, tr, dirs = pinch_paths()[i] if i < 100 else click_sweeps(e)[i - 100]
    P_, t, memo, out, B, gone = [{**{k: (v[0] * DEG, v[1]) for k, v in pose(s).items()}, "fix": (0.0, (0.0, 0.0))} for s in ps], np.array(tr), {}, [], nip_bodies(e), ({}, {})
    skip = {frozenset(q) for q in itertools.combinations(B, 2) if i >= 100 and set(q) != {"톱니바퀴", "멈춤쇠"}}      # 촘촘한 길에서는 서로 움직이는 짝만(다른 짝은 위의 길들에서 봄)
    for w, kw in enumerate(({}, dict(fing=10.0, squeeze=7.5))):
        def room(pair, F, back, cen, w=w, r=kw.get("squeeze", SQUEEZE) / 2):
            low = min(pair, key=lambda k: B[k][2])
            z = ZS.get(low, (Z_BASE, B[low][2]))
            if any(seat(ps[back[q]], cen[q], r, *z, e) for q in sorted(set(np.linspace(0, len(back) - 1, 5).round().astype(int).tolist()))):
                return True
            k = tuple(sorted(pair))
            gone[w][k] = max(gone[w].get(k, 0.0), F)
            return False
        q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=step, cyclic=False, dirs=dirs, first=False, open_max=180.0, memo=memo, room=room, skip=skip, **kw)
        out.append({k: (v["F"], v["ang"], v["pt"], tuple(round(float(x), 1) for x in ps[v["at"][0]])) for k, v in q.items()})
    return nm, out, gone


FAST = tuple((m, so, at) for m in (0.2, 0.3, 0.5, 0.77) for so in (False, True) for at in (None, 180.0, 215.0))


def fast_rows(part, of=2):
    """1초에 두 바퀴: 고르게 다섯 바퀴 돌리거나, 마지막 바퀴에서 이가 톱니를 미는 한가운데(180도)와 막 빠지기 전(215도)에 갑자기 멈춤"""
    return [(k, fast_sim(2.0, *k[:2], n=5, stop_at=k[2])) for k in FAST[part::of]]


# ═════════════════ 뽑기 오차 ═════════════════
ERR = ((0.3, 0.3), (-0.3, 0.3), (0.2, 0.3), (-0.2, 0.3), (0.0, 0.3), (0.3, 0.0), (-0.3, 0.0))      # (모든 윤곽이 한쪽으로 통통한 양, 축 사이가 어긋난 양)


def offs(e, d):
    """축이 어긋날 수 있는 여덟 방향: 축 사이 오차 + 두 굴대의 틈(가늘게 뽑히면 더 큼)"""
    return [pol(d + 2 * CLR - 2 * min(e, 0.0), 45.0 * i) for i in range(8)]


def rob_one(i):
    """그 오차에서: (이가 빠져나간 자리의 가장 뒤처진 각, 멈춤쇠가 막 떨어지는 각의 최소, 되돌아가 기댄 각의 최대, 한 바퀴에 돈 각의 최소·최대, 처음 자리의 가장 앞선 각과 뒤처진 각, 멈춤쇠가 들리는 각의 최대)"""
    e, d = ERR[i]
    o = offs(e, d)
    la, bk = [latch(e, q) for q in o], [back_stop(e, q) for q in o]
    rs, go = [], []
    far = o[int(np.argmax(bk))]                                               # 멈춤쇠의 축은 바퀴가 가장 멀리 되돌아가는 쪽으로 어긋난 것으로
    for q in o:
        r = turn_once(e, q, far, REST, 1, 1.0)[-1][1]
        r = None if r is None else r + PIT
        rs.append(99.0 if r is None else r)
        for s in (max(bk), (max(bk) + rs[-1]) / 2, REST - OVER, REST - OVER / 2):      # 멈춤쇠에 기댄 데, 그 사이, 제 힘으로 더 돌아간 데
            f = turn_once(e, q, far, s, 1, 1.0)[-1][1]
            go.append(-99.0 if f is None else rs[-1] - f)                     # 지난번에 빠져나간 자리에서 이번에 빠져나간 자리까지
    return e, d, max(rs), min(la), max(bk), min(go), max(go), REST - OVER, max(bk), max(float(max(click_table(e, q))) for q in o)


OVER = 10.0                                           # 바퀴가 제 힘으로 더 돌 수 있는 각(빠르게 돌리는 흉내에서 나온 것보다 크게)


# ═════════════════ 힘 ═════════════════
def pen_normal(A, B):
    """살짝 겹친 두 윤곽에서 B 를 가장 조금 옮겨 떼는 방향과 닿는 자리"""
    g = A.intersection(B)
    g = max(getattr(g, "geoms", [g]), key=lambda q: q.area)
    q, best = g.buffer(3.0), (9.0, 0.0)
    A, B = A.intersection(q), B.intersection(q)
    for a in np.arange(0.0, 360.0, 2.0):
        lo, hi = 0.0, 3.0
        if A.intersection(affinity.translate(B, *pol(min(best[0], 3.0), a))).area > 1e-7:      # 지금까지의 가장 짧은 길로도 안 떨어지는 쪽은 더 볼 필요 없음
            continue
        for _ in range(12):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if A.intersection(affinity.translate(B, *pol(m, a))).area > 1e-7 else (lo, m)
        best = min(best, (hi, a))
    a0 = best[1]
    for a in np.arange(a0 - 2.0, a0 + 2.01, 0.25):
        lo, hi = 0.0, 3.0
        if A.intersection(affinity.translate(B, *pol(min(best[0], 3.0), a))).area > 1e-7:      # 지금까지의 가장 짧은 길로도 안 떨어지는 쪽은 더 볼 필요 없음
            continue
        for _ in range(16):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if A.intersection(affinity.translate(B, *pol(m, a))).area > 1e-7 else (lo, m)
        best = min(best, (hi, a))
    return np.array(pol(1.0, best[1])), np.array(g.centroid.coords[0])


@lru_cache(None)
def push_rows():
    """한 이가 톱니를 미는 동안 닿는 자리마다: (이의 각, 톱니를 1 로 누를 때 톱니바퀴를 돌리는 팔, 그때 마찰이 드는 팔, 손잡이 쪽의 팔, 마찰이 드는 팔, 닿는 자리, 미끄러지는 빠르기, 톱니를 미는 쪽, 이의 각, 톱니바퀴의 각)"""
    c, out = turn_once(), []
    for a, b in zip(c, c[1:]):
        if abs(b[1] - a[1]) < 1e-6 or math.cos((a[0] - AS) * DEG) > 0:
            continue
        A, B = put(finger_plan(), b[0] + 0.3, S), rot(made_teeth(), b[1])
        if A.intersection(B).area < 1e-7:
            continue
        n, p = pen_normal(A, B)
        k, s = (a[1] - b[1]) / (b[0] - a[0]), p - np.array(S)                 # 톱니바퀴는 시계 쪽, 손잡이는 반시계 쪽
        v, t = np.array([-s[1], s[0]]) - k * np.array([p[1], -p[0]]), np.array([-n[1], n[0]])
        t = t if t @ v >= 0 else -t                                           # 이가 톱니 위를 미끄러지며 끄는 쪽
        if _x(s, n) <= 0:                                                     # 모서리끼리 스쳐 이미 빠져나가는 자세: 톱니가 이를 앞으로 보내는 쪽이라 손 힘이 톱니에 안 실림
            continue
        out.append((b[0], -_x(p, n), -_x(p, t), _x(s, n), _x(s, t), tuple(p), abs(float(t @ v)), tuple(n), b[0] + 0.3, b[1]))
    return tuple(out)


Z_P = (WZT + WZ1) / 2                                 # 톱니와 한 이, 멈춤쇠가 닿는 높이의 가운데
FING_L, FING_NEED = 15.0, 13.2                        # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
Z_H = HTOP - FING_L / 2                               # 손가락이 미는 높이
SLANT = {"곧게": (0.0, 0.0), "안팎으로 15도": (15.0, 0.0), "앞뒤로 15도": (0.0, 15.0)}


def arm_fric(z, side, fwd, e=0.0):
    """손잡이 옆을 한쪽에서만 힘 1 로 밀 때 축에서 생기는 마찰 팔의 합(마찰 1 에)과 돌리는 팔. 손이 구멍보다 앞에 있어 구멍의 앞뒤 끝이 서로 반대로 기둥에 기대고, 앞뒤로 비스듬한 힘은 원판 뒷면이나 꼬치가 받으며 기울이는 몫도 더함"""
    c, s, L = math.cos(fwd * DEG), abs(math.sin(fwd * DEG)), BEAR - Z0
    a = c * (z - Z0) / L + s * KN / L
    return a * (PS_N + CLR + abs(e)) + max(a - c, 0.0) * (PS_R + CLR + abs(e)) + s * PT_R, KN * c * math.cos(side * DEG)


@lru_cache(None)
def locks():
    out = {}
    for e in (-0.3, 0.0, 0.3):
        for zn, z in (("손잡이 가운데", Z_H), ("손잡이 끝", HTOP)):
            for sn, v in SLANT.items():
                f, arm = arm_fric(z, *v, e)
                out[zn + " " + sn] = min(out.get(zn + " " + sn, 99.0), arm / f)
    return out


@lru_cache(None)
def hand_need(mu, z, side=0.0, fwd=0.0, load=1.0):
    """톱니바퀴 이끝에 load 뉴턴 짐(되돌리는 쪽)을 단 채 천천히 돌리는 손 힘의 가장 큰 값"""
    f, arm = arm_fric(z, side, fwd)
    if arm <= mu * f:
        return float("inf")
    M = {k: v[0] * G_ACC for k, v in masses(True).items()}
    T, m = click_table(), len(click_table())
    d = (np.roll(T, -1) - np.roll(T, 1)) / (2 * PIT / m)
    x = masses(True)["멈춤쇠"][1][0]
    lift = max(M["멈춤쇠"] * x * float(abs(v)) for v in d if abs(v) < 3.0) + mu * M["멈춤쇠"] * x / 45.0 * 52.0      # 멈춤쇠를 밀어 올리는 것과 코가 비비는 것
    best = 0.0
    for _, a, at, b, bt, _, v, *_ in push_rows():
        for q in (mu, -mu) if v < 4.0 else (mu,):                             # 거의 안 미끄러질 때는 어느 쪽으로 끌지 몰라 두 쪽 다 봄
            w = a + q * at - mu * (PB_R + CLR) * math.hypot(1.0, mu)          # 톱니를 1 로 누를 때 짐에 쓸 수 있는 돌림힘(제 축 마찰을 뺌)
            if w <= 0:
                return float("inf")
            N = (load * (RT + mu * (PB_R + CLR)) + lift + mu * M["톱니바퀴"] * (PB_R + CLR)) / w
            best = max(best, N * (b + q * bt) + mu * (N * math.hypot(1.0, mu) + M["이 하나 바퀴"]) * (PS_R + CLR))
    return best / (arm - mu * f)


@lru_cache(None)
def catch():
    """멈춤쇠가 톱니에 걸린 자세: (닿는 자리, 톱니가 코를 미는 방향, 마찰이 없을 때 코가 끌려드는 각(도), 미는 힘 1 에 톱니바퀴를 막는 팔)"""
    r = back_stop()
    n, p = pen_normal(rot(made_teeth(), r + 0.2), put(affinity.translate(click_plan(), -P[0], -P[1]), back_path()[-1][1], P))
    u = np.array(P) - p
    return tuple(p), tuple(n), math.degrees(math.atan2(_x(u, n), float(u @ n))), abs(_x(p, n))      # 0 보다 크면 힘 줄이 축의 아래로 지나가 코를 골 안으로 눌러 넣음


@lru_cache(None)
def jam():
    """손잡이를 거꾸로 돌려 막힌 자세: (자세, 닿는 자리, 이가 톱니를 미는 방향, 미는 힘 1 의 손잡이 쪽 팔, 톱니바퀴 쪽 팔)"""
    c = [q for q in turn_once(start=back_stop(), way=-1) if q[1] is not None][-1]
    n, p = pen_normal(put(finger_plan(), c[0] - 0.5, S), rot(made_teeth(), c[1]))
    return c, tuple(p), tuple(n), abs(_x(p - np.array(S), n)), _x(p, n)

# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
E_HI = 3500.0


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


def web_plate(F, t):
    """바퀴 앞판: 안쪽은 두꺼운 가운데 통에, 바깥쪽은 두꺼운 테에 붙은 고리판. 테의 한 곳을 앞으로 F 로 당길 때 안쪽 가장자리의 응력(n232 와 같음)"""
    a, b = RIM_IN, HUB_A
    L = a - b
    m, v = 6 * a / L ** 2 - 2 / L, 12 * a / L ** 3 - 6 / L ** 2
    top = F * RT / (math.pi * b * (v * b + m)) * m + F / (2 * math.pi * b) * L / 2
    return 6 * top / t ** 2


def shell_cut(m, x):
    """입체를 +x 쪽 x 자리에서 자른 단면(가로 = 앞뒤의 반대, 세로 = y)에서 벽 4겹(옆 1.6)과 위아래 1.2 mm 만 남긴 것"""
    q = K.D.man_slice(m.rotate((0.0, -90.0, 0.0)), float(x)).buffer(0)
    n = q.buffer(-SKIN)
    return q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))


def plate_rows(m, a, x0, x1, tip, F=HOLD):
    """판 m 을 a 도 쪽으로 자르며, 그 쪽 tip mm 자리를 앞으로 F 로 당길 때 가장 큰 굽힘 응력과 그 자리(제 축이 원점)"""
    m, best = m.rotate((0.0, 0.0, -a)), (0.0, 0.0)
    for x in np.arange(x0, x1, 1.0):
        sh = shell_cut(m, x)
        best = max(best, (F * (tip - x) / zmod_axis(sh, 90.0), float(x)))
    return best


def _cross_v(p, f):
    return p[0] * f[1] - p[1] * f[0]


@lru_cache(None)
def click_stop_load():
    """멈춤쇠를 위쪽 턱에 닿은 채 끝을 한 손으로 밀 때(어느 쪽으로든): (턱이 받는 힘의 최대, 기둥 뿌리의 굽힘 모멘트의 최대). 손은 덩이의 손가락 높이, 턱은 제 앞면 높이에서 미는 것으로"""
    arm = put(affinity.translate(click_plan(), -P[0], -P[1]), UP_LIM, (0.0, 0.0))
    st = affinity.translate(stop_plan(), -P[0], -P[1])
    tip = np.array(put(Point(pol(*ARM[2][1:])[0] - P[0], pol(*ARM[2][1:])[1] - P[1]), UP_LIM, (0.0, 0.0)).coords[0])
    tip = tip * (1 + ARM[2][0] / np.linalg.norm(tip))
    zh, zs, best, big_s = CZT - FING_L / 2 - Z_BASE, min(UP_Z, CZN) - Z_BASE, 0.0, 0.0
    ends = [np.array(shapely.get_coordinates(shapely.shortest_line(circ(UP_T, c), arm))[1]) for c in stop_ends()]
    for q in ends:
        c = min(stop_ends(), key=lambda v: math.hypot(v[0] - q[0], v[1] - q[1]))
        n = (q - np.array(c)) / np.linalg.norm(q - np.array(c))               # 턱이 멈춤쇠를 미는 쪽
        for a in range(0, 360, 5):
            f = HOLD * np.array(pol(1.0, a))
            t = _cross_v(tip, f)
            if t <= 0:
                continue
            s = t / -_cross_v(q, n)
            big_s = max(big_s, s)
            best = max(best, float(np.linalg.norm(f * zh + n * s * zs)))
    return big_s, best


@lru_cache(None)
def push_worst():
    """한 이가 톱니를 미는 힘이 큰 자세들: [(힘, 닿는 자리, 톱니를 미는 쪽, 이의 각, 톱니바퀴의 각, 톱니바퀴 쪽 팔)]. 손잡이를 50 뉴턴으로 돌리고 다른 손이 바퀴 테를 50 뉴턴으로 붙잡을 때(둘 가운데 먼저 못 버티는 쪽까지) 미는 동안 고르게 여섯 자세와 힘이 가장 큰 자세, 그리고 거꾸로 돌려 멈춤쇠에 막힌 자세"""
    q = [(min(HOLD * KN / max(b, 0.1), HOLD * RT / max(a, 0.1)), p, n, th, rho, a) for _, a, _, b, _, p, _, n, th, rho in push_rows()]
    out = [q[i] for i in sorted({*np.linspace(0, len(q) - 1, 6).round().astype(int).tolist(), max(range(len(q)), key=lambda i: q[i][0])})]
    c, p, n, s, w = jam()
    return out, (HOLD * KN / s, p, n, c[0] - 0.5, c[1], w)


def _snug(g, p, u):
    """윤곽 g 의 둘레에서 p 에 가장 가까운 자리를 힘의 쪽(u)으로 조금 안에"""
    q = np.array(shapely.get_coordinates(shapely.shortest_line(Point(p), g.exterior))[1])
    for k in np.arange(0.2, 1.0, 0.05):
        if g.contains(Point(q + k * u)):
            return tuple(q + k * u)
    return tuple(q - 0.2 * np.array(pol(1.0, math.degrees(math.atan2(q[1], q[0])))))


def tooth_fem(F, p, n, rho, h=0.1):
    """톱니바퀴(rho 도 돈 자세)의 톱니를 p 에서 n 쪽으로 F 로 밀 때의 응력"""
    a = math.degrees(math.atan2(p[1], p[0]))
    g = big(rot(made_teeth(), rho - a).intersection(box(RR - 4.0, -10.0, 60.0, 10.0)))
    u = np.array(put(Point(n), -a, (0.0, 0.0)).coords[0])
    return _fem(g, lambda x, y: np.hypot(x, y) < RR - 2.0, _snug(g, (math.hypot(*p), 0.0), u), tuple(F * u), WZ1 - WZT, h)


def finger_fem(F, p, n, th, h=0.1):
    """한 이(th 도)를 p 에서 n 의 반대쪽으로 F 로 밀 때의 응력. 이는 원판 위로 FZ1 까지 이어진 한 덩이"""
    g = big(finger_plan().intersection(box(HB - 5.0, -20.0, 40.0, 12.0)))
    q = put(Point(p[0] - S[0], p[1] - S[1]), -th, (0.0, 0.0)).coords[0]
    u = -np.array(put(Point(n), -th, (0.0, 0.0)).coords[0])
    return _fem(g, lambda x, y: np.hypot(x, y) < HB - 1.5, _snug(g, q, u), tuple(F * u), FZ1 - DZ1, h)


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    fw, bw = push_worst()
    f1, f2 = max(q[0] for q in fw), bw[0]
    p, n, _, arm = catch()
    fc = max(HOLD * RT / arm, f2 * bw[5] / arm)                               # 멈춤쇠의 코가 막는 힘
    nz = WZ1 - WZT
    # 가장 센 자세는 칸을 반(0.05 mm)으로 줄여서도 풀어 큰 쪽을 씀
    tooth_f = max((tooth_fem(q[0], q[1], q[2], q[4]), i, q) for i, q in enumerate((*fw, bw)))
    tooth_f = max(tooth_f[0], tooth_fem(*tooth_f[2][:3], tooth_f[2][4], h=0.05))
    fing = max((finger_fem(*q[:4]), i, q) for i, q in enumerate((*fw, bw)))
    fing = max(fing[0], finger_fem(*fing[2][:4], h=0.05))
    tooth_c = tooth_fem(fc, p, (-n[0], -n[1]), back_stop())
    ns = big(rot(put(affinity.translate(click_plan(), -P[0], -P[1]), 0.0, P), -NOSE_A).intersection(box(RR - 1.0, -6.0, RR + 15.0, 22.0)))
    q = put(Point(p), -NOSE_A, (0.0, 0.0)).coords[0]
    u = np.array(put(Point(n), -NOSE_A, (0.0, 0.0)).coords[0])
    nose = _fem(ns, lambda X, Y: X > RR + 14.0, _snug(ns, q, u), tuple(fc * u), nz)
    da, dp = drilled(PA_R, BORES["A"][1], XW), drilled(PP_R, BORES["P"][1])
    rl = lambda b, w: math.sqrt((b + 0.15) ** 2 - w ** 2)                     # noqa: E731
    sa = HOLD * (RT + HUB_A) / (HUB_A + XW)                                   # 테를 앞으로 당기면 반대쪽 통이 받침판에 기대고 꼬치 하나가 버팀
    ba = rl(PA_R + 0.6, XW) - math.sqrt((PA_R - 0.15) ** 2 - XW ** 2)
    tipc = max(math.hypot(*v) for v in shapely.get_coordinates(affinity.translate(click_plan(), -P[0], -P[1])))
    at = math.degrees(math.atan2(pol(*ARM[2][1:])[1] - P[1], pol(*ARM[2][1:])[0] - P[0]))
    tail = TAIL_P[0] + TAIL_P[1]
    sp = max(HOLD * (tipc + tail) / (tail + (PP_R + CLR) * abs(math.cos((at + g - XC) * DEG))) for g in np.linspace(0.0, UP_LIM, 15))
    bp = CLR + 0.3
    ss = HOLD * (1 + KN / (PS_N + CLR))      # 손잡이 테를 앞으로: 꼬치의 한쪽 끝에 몰리는 것으로
    Sst, Mst = click_stop_load()
    st = stop_plan()
    wall = lambda g: g.difference(g.buffer(-WALL))                            # noqa: E731
    zst = min(zmod_axis(wall(st), a) for a in range(0, 180, 10))
    ms = max(HOLD * (Z_H - Z_BASE) + f * (Z_P - Z_BASE) for f in (f1, f2))    # 손 힘과 톱니가 되미는 힘이 같은 쪽일 때
    leg = max((plate_rows(click_local(), a, 32.0, tipc - 6.0, tipc) for a in (at,)), key=lambda t: t[0])[0]
    A0 = (pol(*ARM[0][1:])[0] - P[0], pol(*ARM[0][1:])[1] - P[1])
    far = np.array(pol(*ARM[2][1:])) - np.array(P)
    legs = 0.0
    a0 = math.degrees(math.atan2(A0[1], A0[0]))
    for x in np.arange(HUB_P + 0.5, math.hypot(*A0), 1.0):                    # 곧게 선 다리: 끝을 앞으로 당기면 굽힘과 비틀림이 함께
        c = np.array(pol(x, a0))
        d = far * (1 + ARM[2][0] / np.linalg.norm(far)) - c
        e = np.array(pol(1.0, a0))
        mb, mt = HOLD * abs(float(d @ e)), HOLD * abs(_cross_v(e, d))
        sh = shell_cut(click_local().rotate((0.0, 0.0, -a0)), x)
        w = 2 * ARM[0][0]
        t = CZL - Z0
        tau = mt / (2 * (w - WALL) * (t - SKIN) * SKIN)
        legs = max(legs, math.sqrt((mb / zmod_axis(sh, 90.0)) ** 2 + 3 * tau ** 2))
    side = HOLD * (tipc - 0.0) / slab(CZL - Z0, 2 * ARM[1][0], SKIN, WALL)   # 멈춤에 닿은 채 끝을 옆으로(다리와 팔의 굽힘, 팔 길이를 끝까지로)
    return [
        ("손잡이 기둥 뿌리(손잡이를 옆으로, 톱니가 되미는 힘이 같은 쪽일 때)", kt * ms / tube(PS_R, BORES["S"][0]), LIM_X),
        ("손잡이 기둥의 가는 곳", kt * HOLD * (Z_H - Z_NAR) / tube(PS_N, BORES["S"][1]), LIM_X),
        ("손잡이 뿌리(원판에서 옆으로)", kt * HOLD * (Z_H - DZ1) / tube(HB, PS_R + CLR), LIM_X),
        ("손잡이 꼬치(손잡이 테를 앞으로)", ss * bp * 1.5 / skw, LIM_SK),
        ("손잡이 기둥의 꼬치 구멍 자리", ss / drilled(PS_N, BORES["S"][1])[1] + ss * PS_N / 2 / drilled(PS_N, BORES["S"][1])[0], LIM_X),
        ("한 이(유한 요소)", fing, LIM_P),
        ("톱니를 한 이가 밂(유한 요소)", tooth_f, LIM_P),
        ("톱니를 멈춤쇠가 막음(유한 요소)", tooth_c, LIM_P),
        ("멈춤쇠의 코(유한 요소)", nose, LIM_P),
        ("바퀴 앞판(테를 앞이나 뒤로)", web_plate(HOLD, WEB_T), LIM_P),
        ("톱니바퀴 꼬치(테를 앞으로)", sa * ba / skw, LIM_SK),
        ("톱니바퀴 기둥의 꼬치 구멍 자리(테를 앞으로)", sa / da[1] + sa * PA_R / 2 / da[0], LIM_X),
        ("톱니바퀴 기둥 뿌리(테를 옆으로, 멈춤쇠에 걸린 채)", kt * (HOLD + max(fc, f1, f2)) * (WZ1 - Z_BASE) / tube(PB_R, BORES["A"][0]), LIM_X),
        ("멈춤쇠 기둥 뿌리(끝을 옆으로)", kt * HOLD * (CZT - FING_L / 2 - Z_BASE) / tube(PP_R, BORES["P"][0]), LIM_X),
        ("멈춤쇠 기둥 뿌리(위쪽 턱에 닿은 채 끝을 밂)", kt * Mst / tube(PP_R, BORES["P"][0]), LIM_X),
        ("멈춤쇠 기둥 뿌리(바퀴를 거꾸로)", kt * fc * (Z_P - Z_BASE) / tube(PP_R, BORES["P"][0]), LIM_X),
        ("위쪽 턱 뿌리", kt * Sst * (min(UP_Z, CZN) - Z_BASE) / zst, LIM_X),
        ("멈춤쇠 꼬치(끝을 앞으로)", sp * bp / skw * 1.5, LIM_SK),
        ("멈춤쇠 기둥의 꼬치 구멍 자리(끝을 앞으로)", sp / dp[1] + sp * PP_R / 2 / dp[0], LIM_X),
        ("멈춤쇠의 팔(끝을 앞으로 당김)", leg, LIM_P),
        ("멈춤쇠의 곧은 다리(끝을 앞으로 당김, 비틀림까지)", legs, LIM_P),
        ("멈춤쇠의 팔(위쪽 턱에 닿은 채 끝을 옆으로)", side, LIM_P),
    ]


# ═════════════════ 입체로 확인 ═════════════════
HOLE_TH = XS + 180.0 - HOLE_A                         # 손잡이 꼬치를 끼울 때 이의 방향: 손잡이의 옆 구멍이 기둥의 구멍과 나란해지고 홈이 톱니바퀴를 봄


@lru_cache(None)
def asm_pose():
    """조립할 때의 자세: 이의 방향은 HOLE_TH, 톱니바퀴는 이와 안 겹치는 구간의 가운데, 멈춤쇠는 톱니에 얹힘"""
    rs = [0.1 * i for i in range(200) if not f_hit(HOLE_TH, 0.1 * i, 0.15)]
    run = max((list(g) for _, g in itertools.groupby(enumerate(rs), lambda t: round(t[1] * 10) - t[0])), key=len)
    r = run[len(run) // 2][1]
    return HOLE_TH, r, gam(r)


def cycle():
    return turn_once()


def drive_span():
    """손잡이 한 바퀴 가운데 톱니바퀴가 도는 첫 각과 끝 각(이가 톱니바퀴에서 가장 먼 데가 0)"""
    c = cycle()
    k = [i for i in range(1, len(c)) if abs(c[i][1] - c[i - 1][1]) > 0.015]    # 한 눈금(0.01도)의 떨림은 셈의 끝자리
    return c[k[0] - 1][0] - AS, c[k[-1]][0] - AS


def pick(d):
    """이가 톱니바퀴에서 가장 먼 데서 d 도 더 돈 자세"""
    return min(cycle(), key=lambda q: abs(q[0] - AS - d))


@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in (*cycle()[::40], (AS, REST, UP_LIM)) for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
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
    g = big(K.D.man_slice(wheel_local(), (WZT + WZ1) / 2))
    r = np.hypot(*np.array(g.exterior.coords).T)
    seg = [s.length for s in getattr(circ((RT + RR) / 2, n=256).exterior.intersection(Polygon(g.exterior)), "geoms", [])]
    mid = [v for v in seg if v > 0.2]
    return len(mid) - (len(mid) > NT), float(r.max()), float(r.min()), float(np.median(mid))


@lru_cache(None)
def over():
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수, 미는 동안 톱니바퀴만 1도 되돌렸을 때 한 이와 겹치는 부피의 최소, 멈춤쇠에 막힌 데서 0.6도 더 되돌렸을 때 멈춤쇠와 겹치는 부피)"""
    c, st = cycle(), statics()
    a, b = drive_span()
    idx = sorted({*range(0, len(c), 48), *(i for i, q in enumerate(c) if a - 4 < q[0] - AS < b + 4 and i % 6 == 0)})
    ps = [c[i] for i in idx] + [(AS, *q) for q in back_path()[::25]] + [(AS, back_path()[-1][0], back_path()[-1][1]), (AS, REST, UP_LIM)]
    worst, who, bite = 0.0, "", 1e9
    for x, y in itertools.combinations(st, 2):
        v = hit(st[x], st[y]) if {x, y} != {"뒤판", "바닥판"} else 0.0
        if v > worst:
            worst, who = v, f"{x}~{y}"
    for s in ps:
        m = movers(s)
        for x, y in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[x], st[y] if y in st else m[y])
            if v > worst:
                worst, who = v, f"{x}~{y}(손잡이 {s[0] - AS:.1f}도)"
        if a + 3 < s[0] - AS < b - 3:
            bite = min(bite, hit(m["이 하나 바퀴"], _place(wheel_local(), s[1] + 1.0, O)))
    r, g = back_path()[-1]
    return worst, who, len(ps), bite, hit(_place(click_local(), g, (P[0] + O[0], P[1] + O[1])), _place(wheel_local(), r + 0.6, O))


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
    for q in (0.0, 180.0, 200.0, 270.0):
        d = movers(pick(q))
        for nm, k in (("톱니바퀴", "A"), ("이 하나 바퀴", "S"), ("멈춤쇠", "P")):
            z, v = _first(d[nm], [st[ROD_NM[k]]])
            a, b = out.get(nm, (0.0, 1e9))
            out[nm] = (max(a, z), min(b, v))
    for k in ROD_NM.values():
        out[k] = _first(st[k], [st["받침판"]])
    return out


TILT = {"톱니바퀴": min(2 * CLR / (WZ1 - WEB_A - Z0), 2 * AX / (HUB_A + XW)) / DEG, "이 하나 바퀴": min(2 * CLR / (BEAR - Z0), 2 * AX / (PT_R + PS_N)) / DEG, "멈춤쇠": min(2 * CLR / (CZ1 - Z0), 2 * AX / (HUB_P + PP_R)) / DEG}


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def tilt_gaps():
    """세 부품을 저마다 틈만큼 여덟 방향으로 기울였을 때 이웃과의 가장 가까운 거리와 짝(늘 닿아 도는 데, 곧 제 기둥과 뒷면이 기대는 받침판의 턱, 멈춤쇠의 코·신과 톱니, 한 이가 톱니를 밀고 있는 자세의 그 둘은 뺌), 톱니바퀴가 앞으로 끝까지 나오고 멈춤쇠 끝이 뒤로 끝까지 처졌을 때 코와 톱니가 겹쳐 무는 두께, 한 이와 톱니가 겹쳐 무는 두께"""
    st, best = statics(), (9e9, "")
    far = lambda q, r: _cyl(r, -1.0, 90.0, q[0] + O[0], q[1] + O[1])          # noqa: E731
    base = st["받침판"]
    bare = {"톱니바퀴": base - far((0.0, 0.0), HUB_A + 1.0), "이 하나 바퀴": base - far(S, PT_R + 0.6), "멈춤쇠": base.trim_by_plane((0.0, 0.0, 1.0), Z_BASE + 0.01) - far(P, HUB_P)}
    for d in (0.0, 90.0, 180.0, 200.0, 270.0):
        s = pick(d)
        m = movers(s)
        one = m["이 하나 바퀴"]
        disc = _place(small_local() - K.prism(finger_plan().buffer(0.03).difference(circ(HB + 0.1)), DZ1 + 0.01, FZ1 + 0.01), s[0], (S[0] + O[0], S[1] + O[1])) if d in (180.0, 200.0) else one      # 톱니를 밀고 있을 때만 한 이를 뺀 몸(톱니바퀴와의 짝에만 씀)
        arm = m["멈춤쇠"] - _cyl(RT + 3.0, 0.0, CZN + 0.01, *O)                # 톱니 높이에서 톱니에 얹히는 코와 신만 뺌(톱니 앞의 두꺼운 데는 봄)
        for nm, c, z, t, oth in (("톱니바퀴", (0.0, 0.0), (Z0 + WZ1) / 2, m["톱니바퀴"], {"이 하나 바퀴": disc, "멈춤쇠": arm}), ("이 하나 바퀴", S, (Z0 + BEAR) / 2, one, {"멈춤쇠": m["멈춤쇠"]}), ("이 하나 바퀴", S, (Z0 + BEAR) / 2, disc, {"톱니바퀴": m["톱니바퀴"]}), ("멈춤쇠", P, (Z0 + CZ1) / 2, arm, {"톱니바퀴": m["톱니바퀴"]}), ("멈춤쇠", P, (Z0 + CZ1) / 2, m["멈춤쇠"], {"이 하나 바퀴": one})):
            oth = {**oth, "받침판": bare[nm], "뒤판": st["뒤판"], "바닥판": st["바닥판"]}
            for az in range(0, 360, 45):
                q = tilt_solid(t, TILT[nm], az, (c[0] + O[0], c[1] + O[1], z))
                for k, g in oth.items():
                    v = float(q.min_gap(g, 6.0))
                    if v < best[0]:
                        best = (v, f"{nm}~{k}")
    fore = WZ1 + 2 * AX + math.tan(TILT["톱니바퀴"] * DEG) * RT
    return best, min(CZN - AX, fore) - max(Z0 + 2 * AX, WZT + 2 * AX + math.tan(TILT["톱니바퀴"] * DEG) * RT), min(FZ1 - AX, WZ1 - AX) - max(DZ1 + 2 * AX, WZT + 2 * AX + math.tan(TILT["톱니바퀴"] * DEG) * RT)


@lru_cache(None)
def room():
    """같은 높이에서 서로 스치는 짝의 옆 틈(한 바퀴의 최소): 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    out = {}
    put_ = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), float(v)))   # noqa: E731
    lump, stop = click_front(), stop_plan()
    for s in cycle()[::12]:
        p = pose(s)
        w, c, f = put(made_teeth(), *p["W"]), put(affinity.translate(click_plan(), -P[0], -P[1]), *p["C"]), put(finger_plan(), *p["F"])
        put_("이 하나 바퀴의 통과 이끝", circ(HB + WZ1 - FZ1 + KN - HB if WZ1 > FZ1 - KN + HB else HB, S).distance(w))
        put_("한 이의 끝과 톱니바퀴의 이뿌리", f.distance(circ(RR)))
        put_("멈춤쇠의 앞쪽 두꺼운 데와 이끝", put(lump, *p["C"]).distance(w))
        put_("멈춤쇠와 위쪽 턱", c.distance(stop))
        put_("멈춤쇠와 한 이", c.distance(f))
        put_("멈춤쇠와 손잡이", c.distance(put(grip_plan(), *p["F"])))
    put_("원판과 톱니바퀴의 가운데 통", circ(DISC_R, S).distance(circ(HUB_A)))
    return out


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 안 가린 몫의 최소: (한 이가 톱니를 미는 자리 둘레 5 mm 원, 멈춤쇠의 코가 톱니를 막는 자리 둘레 5 mm 원)"""
    a = 1.0
    for r in push_rows()[::4]:
        z = Point(r[5]).buffer(5.0)
        top = unary_union([put(grip_plan(), r[8], S), put(click_front(), gam(r[9]), P), circ(PA_R)])
        a = min(a, 1 - top.intersection(z).area / z.area)
    z = Point(catch()[0]).buffer(5.0)
    b = min(1 - unary_union([put(grip_plan(), s[0], S), put(click_arm(), 0.0, P), put(click_front(), 0.0, P)]).intersection(z).area / z.area for s in cycle()[::40])
    return a, b


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리(손잡이 속에 든 꼬치와 기둥도 넣어서)"""
    best, who = 99.0, ""
    for s in (*cycle()[::90], (AS, REST, UP_LIM)):
        d = {k: m for k, m in all_solids(s).items() if k != "이 하나 바퀴"}
        for a in range(0, 360, 30):
            fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN + FING_D / 2, a, (S[0] + O[0], S[1] + O[1])), 32)
            for k, m in d.items():
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(asm_pose()), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur, fw = [st["뒤판"], st["바닥판"]], (0.0, 0.0, 1.0)
    way = lambda a: (*pol(1.0, a), 0.0)                                       # noqa: E731
    todo = [("받침판", st["받침판"], fw, 50.0)] + [(f"받침 꼬치 {h}", st[f"받침 꼬치 {h}"], fw, 20.0) for h in H_B]
    todo += [("이 하나 바퀴", mv["이 하나 바퀴"], fw, 50.0), (ROD_NM["S"], st[ROD_NM["S"]], way(HOLE_TH + HOLE_A), 60.0), ("톱니바퀴", mv["톱니바퀴"], fw, 50.0), (ROD_NM["A"], st[ROD_NM["A"]], way(XA), 60.0)]
    todo += [("멈춤쇠", mv["멈춤쇠"], fw, 50.0), (ROD_NM["P"], st[ROD_NM["P"]], way(XC + 180.0), 60.0)]
    for nm, m, d, L_ in todo:
        out.append((nm, slide(m, cur, d, L_, 1.0)))
        cur.append(m)
    return out


def drop_ratio(mu):
    """멈춤쇠가 제 무게로 내려앉는 힘과 기둥 마찰의 비(앉았을 때부터 위쪽 턱에 닿을 때까지, 속을 15퍼센트 채울 때와 꽉 채울 때 가운데 작은 쪽)"""
    return min((c[0] * math.cos(a * DEG) - c[1] * math.sin(a * DEG)) / (mu * (PP_R + CLR)) for c in (masses(s)["멈춤쇠"][1] for s in (False, True)) for a in (-1.0, 0.0, UP_LIM / 2, UP_LIM))


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 손잡이 끝, 바퀴 테, 멈춤쇠 끝, 위쪽 턱에 걸릴 때 받침판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([_h(h) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    end = pol(*ARM[2][1:])
    pts = {"손잡이 끝": [(*pol(KN, 30.0 * k, S), HTOP) for k in range(12)], "바퀴 테": [(*pol(RT, 15.0 * k), WZ1) for k in range(24)], "멈춤쇠 끝": [(*put(Point(end[0] - P[0], end[1] - P[1]), g, P).coords[0], CZT) for g in (0.0, UP_LIM)], "위쪽 턱": [(stop_plan().centroid.x, stop_plan().centroid.y, UP_Z)]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_local()))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local().rotate((180.0, 0.0, 0.0))))
small_make = lru_cache(None)(lambda: _flat(small_local()))
click_make = lru_cache(None)(lambda: _flat(click_local()))

PARTS = [
    dict(file="241-base.stl", label="받침판(기둥 셋과 위쪽 턱이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="241-wheel.stl", label="톱니바퀴(이 18개)", count=1, make=wheel_make, pose="막힌 앞면을 바닥에 놓고 움푹한 뒤쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="241-one.stl", label="이 하나 바퀴(손잡이가 한 몸)", count=1, make=small_make, pose="얇은 원판을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="241-click.stl", label="멈춤쇠(되돌이를 막아요)", count=1, make=click_make, pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_A, count=2, use="톱니바퀴 꼬치(기둥 끝을 나란히 가로질러 톱니바퀴가 못 나오게 막아요)", at=["톱니바퀴 기둥", "톱니바퀴 기둥"]),
    dict(len=SK_S, count=2, use="손잡이 꼬치와 멈춤쇠 꼬치(기둥 끝을 가로질러 부품이 못 나오게 막아요)", at=["손잡이 기둥", "멈춤쇠 기둥"]),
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
BACK_DEG = 5                                          # 멈춘 톱니바퀴를 거꾸로 돌리면 멈춤쇠에 걸릴 때까지 되돌아가는 각(검사에서 잼)
DRIVE_DEG = 51                                        # 손잡이 한 바퀴 가운데 톱니바퀴가 도는 동안의 각(검사에서 입체로 잼)

GUIDE = dict(
    principle="작은 바퀴에 이가 하나뿐이에요. 이런 짝을 간헐 기어라고 해요. 간헐은 쉬었다 움직였다 한다는 뜻이에요. "
              f"손잡이를 한 바퀴 돌리면 한 이가 톱니바퀴 옆을 한 번 지나가요. 한 이가 톱니에 닿아 있는 {DRIVE_DEG}도쯤 동안만 톱니바퀴가 돌아요. 나머지 동안에는 손잡이를 돌려도 톱니바퀴가 멈춰 있어요. "
              "톱니바퀴에는 톱니가 18개 있어요. 손잡이를 18번 돌리면 톱니바퀴가 한 바퀴 돌아요. 바퀴 수를 세는 계수기에 이런 장치를 쓸 수 있어요. "
              "위에는 멈춤쇠가 얹혀 있어요. 톱니의 한쪽 면은 비스듬하고 다른 쪽 면은 곧아요. 톱니바퀴가 앞으로 돌면 비스듬한 면이 멈춤쇠를 들어 올려서 지나가요. 거꾸로 돌리면 곧은 면이 멈춤쇠의 코에 걸려서 멈춰요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 가장 굵은 기둥이 오른쪽에, 가는 두 기둥이 왼쪽에 와야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"뒤판을 책상에 눕혀요. 이 하나 바퀴를 왼쪽 아래 기둥에 끼워요. 한 이가 오른쪽을 보게 돌려요. 손잡이의 왼쪽 옆에 구멍이 있어요. 이 구멍과 기둥 속 구멍을 맞춰요. {SK_S} mm 꼬치 1개를 왼쪽에서 넣고, 다른 꼬치로 끝까지 밀어요. 꼬치가 손잡이 속으로 다 들어가야 해요.",
        f"톱니바퀴를 막힌 면이 앞으로 오게 들고 오른쪽 굵은 기둥에 끼워요. 한 이에 걸리면 톱니바퀴를 조금 돌려요. {SK_A} mm 꼬치 2개를 기둥의 나란한 두 구멍에 오른쪽 위에서 비스듬히 하나씩 밀어 넣어요. 양쪽으로 똑같이 나오게 해요.",
        f"멈춤쇠를 왼쪽 위 기둥에 끼워요. 두꺼운 끝이 오른쪽에 오고 코가 톱니에 얹혀야 해요. {SK_S} mm 꼬치 1개를 기둥의 구멍에 왼쪽 아래에서 밀어 넣어요. 양쪽으로 똑같이 나오게 해요. 뒤판을 다시 세워요.",
        f"손잡이를 두 손가락으로 쥐고 시계 반대 방향으로 천천히 돌려요. 한 바퀴에 톱니바퀴가 톱니 하나만큼 시계 방향으로 돌아요. 한 바퀴 가운데 톱니바퀴가 도는 것은 {DRIVE_DEG}도쯤뿐이에요. 톱니바퀴를 손으로 살짝 거꾸로 돌려 보세요. {BACK_DEG}도쯤 되돌아가다가 멈춤쇠에 걸려요. "
        "톱니바퀴의 작은 구멍을 보면서 몇 칸 돌았는지 세어 보세요. 1초에 두 바퀴보다 빠르게 돌리지 않아요. 톱니와 멈춤쇠, 톱니와 한 이 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["손잡이를 아주 천천히 돌려 보세요. 톱니바퀴는 한 이가 어디에 있을 때 움직이기 시작하고, 어디에 있을 때 멈추나요?",
         "작은 바퀴에 이가 두 개라면 손잡이를 한 바퀴 돌릴 때 톱니바퀴는 톱니 몇 개만큼 돌까요?"],
    simplify=[
        "톱니 18개, 톱니바퀴의 크기와 세 축이 놓인 모양은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 톱니도 모델처럼 한쪽은 비스듬하고 다른 쪽은 곧아요. 손가락이 바닥판에 안 닿게 세 축을 함께 2 mm쯤 올렸어요.",
        "3D 설계에서는 작은 바퀴가 저절로 돌아요. 여기서는 손으로 돌리게 손잡이를 붙였어요. 손잡이의 한쪽을 파내서 한 이가 톱니를 미는 곳이 앞에서 보여요.",
        f"톱니 사이의 골을 {RR0 - RR:.1f} mm쯤 더 깊게 팠어요. 한 이의 끝은 {RF0 - RF:.1f} mm쯤 짧게 했어요. 조금 크거나 작게 뽑혀도 한 이가 골 바닥에 안 닿고 톱니 하나를 끝까지 밀어요. 뾰족한 톱니 끝은 {RT * TIP * DEG:.1f} mm쯤 뭉툭하게 해서 잘 안 부러져요.",
        f"모델에서는 손잡이 쪽 바퀴가 {SPAN0:.0f}도쯤 도는 동안 톱니바퀴가 돌아요. 여기서는 {DRIVE_DEG}도쯤으로 조금 짧아요. 한 이와 톱니 끝의 모양을 바꿨고, 톱니바퀴가 멈춘 자리에서 조금 떨어져 있다가 닿기 때문이에요.",
        "멈춤쇠의 코는 모델보다 톱니 하나쯤 왼쪽에 걸려요. 모델의 멈춤쇠는 얇고 가벼워요. 플라스틱으로 만들면 너무 가벼워서 잘 안 내려와요. 그래서 끝을 두껍고 무겁게 하고 코에서 더 멀리 뻗게 했어요.",
        "멈춤쇠의 코 옆에는 톱니 끝에 얹히는 굽은 면을 붙였어요. 그래서 코가 골 바닥까지 깊이 떨어지지 않아요. 손가락이 끼는 것도 줄여 줘요.",
        "멈춤쇠 위에는 책에 없는 턱을 세웠어요. 멈춤쇠가 너무 젖혀져서 안 돌아오는 것을 막아요.",
        "톱니바퀴 뒤에는 넓은 단이 있어요. 단이 톱니바퀴를 살짝 붙잡아서, 빨리 돌려도 톱니바퀴가 제 힘으로 멀리 돌지 않아요. 모델의 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요.",
        "톱니바퀴에는 몇 칸 돌았는지 세기 쉽게 작은 구멍을 하나 뚫었어요. 책에는 없는 구멍이에요.",
    ],
    note="네 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "톱니와 한 이, 멈춤쇠의 코에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


@lru_cache(None)
def drive_solid():
    """입체로 잰 것: (톱니바퀴를 멈춘 자리에 두고 이 하나 바퀴만 0.25도씩 돌릴 때 처음 닿기 바로 앞의 각, 거기서 겹치는 부피, 톱니바퀴를 그대로 두고 1도 더 돌렸을 때 겹치는 부피, 톱니바퀴가 다 간 각, 거기서 겹치는 부피, 거기서 톱니바퀴만 1도 되돌렸을 때 겹치는 부피)"""
    c, end = (S[0] + O[0], S[1] + O[1]), cycle()[-1][1]
    at = lambda d: _place(small_local(), AS + d, c)                           # noqa: E731
    w, b = _place(wheel_local(), REST, O), drive_span()[1]
    a = next(d for d in np.arange(120.0, 230.0, 0.25) if hit(at(d), w) > 1e-3) - 0.25
    return float(a), hit(at(a), w), hit(at(a + 1.25), w), float(b), hit(at(b), _place(wheel_local(), end, O)), hit(at(b), _place(wheel_local(), end + 1.0, O))


# ═════════════════ 검사 ═════════════════
GROUPS = ((0, 1), (3, 4, 5), (2, 6, 7, 15), (8, 9, 10), (11, 12, 13, 14))


def pinch_some(g, e):
    return [pinch_one(i, e) for i in GROUPS[g]]


def pinch_click(part, e, of=3):
    """촘촘한 길(멈춤쇠와 톱니바퀴의 짝)"""
    return [pinch_one(100 + i, e) for i in range(part, len(click_sweeps(e)), of)]


def hand_all():
    """(마찰마다 손 힘: 손잡이 가운데를 곧게, 가장 나쁘게), 걸린 자세, 거꾸로 막힌 자세"""
    return {m: (hand_need(m, Z_H), max(hand_need(m, z, *v) for z in (Z_H, HTOP) for v in SLANT.values())) for m in (0.0, 0.2, 0.3, 0.5)}, catch(), jam()


JOBS = ("stress_rows()", *(f"pinch_click({g}, {e})" for g in range(3) for e in (0.0, 0.3, -0.3)), *(f"pinch_some({g}, {e})" for g in range(len(GROUPS)) for e in (0.0, 0.3, -0.3)), "finger_gap()", "tilt_gaps()", "hand_all()", *(f"rob_one({i})" for i in range(len(ERR))), "fast_rows(0)", "fast_rows(1)", "seen()", "over()", "assembly_path()", "keep_report()", "room()")      # 오래 걸리는 것부터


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
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t))                 # noqa: E731
    x0, x1, y0, y1 = extent()
    nt, rt, rr, tw = solid_teeth()
    c = cycle()
    MU = (0.2, 0.3, 0.5, 0.77)
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        f"받침판 꼬치 {'·'.join(H_B)}. 세 축은 받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨(톱니바퀴 축 가로 {O[0]:g}, 세로 {O[1]:g} mm). 움직이는 동안 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})".replace("~-", "~빼기 "))
    go, (a, b) = c[0][1] - c[-1][1], drive_span()
    lift = max(q[2] for q in c) - min(q[2] for q in c)
    add("원본과 같은 모양과 움직임: 이 18개, 손잡이 한 바퀴에 톱니 하나(20도), 나머지 동안 멈춤, 도는 쪽이 서로 반대", nt == NT and abs(rt - RT) < 0.5 and abs(rr - RR) < 0.1 and abs(go - PIT) < 0.05 and abs(math.hypot(*S) - DIST) < 1e-9 and b - a < 70.0,
        f"만든 바퀴를 잘라 센 이 {nt}개, 이끝 반지름 {rt:.2f}(원본 {RT:.2f}), 이뿌리 {rr:.2f}(원본 {RR0:.2f}, 일부러 깊게). 축 사이 {DIST:.2f}(원본과 같음). 윤곽끼리 닿음을 {H:g}도마다 풀어 손잡이 한 바퀴에 {go:.2f}도, 도는 동안은 손잡이 {b - a:.1f}도(원본 {SPAN0:g}도), 멈춤쇠가 오르내리는 각 {lift:.2f}도(원본 {LIFT0:.2f}도)")
    ra, a0, av, rb, r0, rv = drive_solid()
    add("톱니바퀴가 도는 동안의 각을 입체로 재서 학생 글에 적음", abs(rb - ra - DRIVE_DEG) < 1.0 and max(a0, r0) <= TOL_V and min(av, rv) > 0.3 and f"{DRIVE_DEG}도쯤" in GUIDE["steps"][5] and f"{DRIVE_DEG}도쯤" in GUIDE["principle"],
        f"한 이가 톱니바퀴에서 가장 먼 데서 {ra:.2f}도 돌면 닿고 {rb:.1f}도에서 다 밂: {rb - ra:.1f}도. 닿는 자리의 겹침 {a0:.4f}, 톱니바퀴를 붙잡고 이만 1도 더 돌리면 {av:.1f} 세제곱 mm 겹침. 다 민 자리의 겹침 {r0:.4f}, 거기서 톱니바퀴만 1도 되돌리면 {rv:.1f} 세제곱 mm 겹침")
    rob = [J[f"rob_one({i})"] for i in range(len(ERR))]
    add(f"뽑기 오차: 모든 윤곽이 한쪽으로 0.3 크거나 작고 축이 0.3 어긋나도(0.2 와 겹친 것도) 한 바퀴에 톱니 하나, 멈춤쇠가 이가 빠져나가기 1도 넘게 전에 떨어짐, 제 힘으로 {OVER:g}도까지 더 돌아가 있어도", all(abs(q[5] - PIT) < 0.06 and abs(q[6] - PIT) < 0.06 and q[3] - q[2] >= 1.0 and q[9] < UP_LIM for q in rob),
        "; ".join(f"윤곽 {q[0]:+.1f}·축 {q[1]:.1f}: 한 바퀴 {q[5]:.2f}~{q[6]:.2f}도, 이가 빠져나간 자리 {q[2]:.2f} 과 멈춤쇠가 떨어지는 자리 {q[3]:.2f}, 들림 {q[9]:.1f}도" for q in rob).replace("-", "빼기 ").replace("+", "더하기 ") + f". 처음 자리는 멈춤쇠에 기댄 데, 그 사이, 제 힘으로 더 돈 데를 모두 봄. 굴대 틈은 여덟 방향으로 몲. 멈춤쇠는 {UP_LIM:g}도에서 위쪽 턱에 닿음")
    rm = J["room()"]
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, "한 바퀴에서 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    vo, wo, no, bite, bite2 = J["over()"]
    add("실제 입체끼리 겹침 0(한 바퀴), 흉내 계산과 입체가 맞음", vo <= TOL_V and bite > 0.3 and bite2 > 0.3, f"{no}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 미는 동안 톱니바퀴만 1도 되돌려 보면 한 이와 {bite:.1f}, 멈춤쇠에 걸린 데서 0.6도 더 되돌려 보면 멈춤쇠와 {bite2:.1f} 세제곱 mm 겹침(닿아 있다는 뜻)".replace("-", "빼기 "))
    (tg, who), gc, gf = J["tilt_gaps()"]
    add("부품이 틈만큼 기울어도 이웃에 안 닿고 코와 한 이가 톱니에서 앞뒤로 안 벗어남", tg > 0.2 and min(gc, gf) > 2.0, f"세 부품을 여덟 방향으로 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm(제 기둥과 뒷면이 기대는 턱은 뺌). 겹쳐 무는 두께: 코 {gc:.1f}, 한 이 {gf:.1f} mm")
    kp = J["keep_report()"]
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{q:.1f} 세제곱 mm" for k, (p, q) in kp.items()))
    lk = locks()
    add(f"손잡이가 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 크거나 작을 때까지의 최솟값")
    fr = [q for g in (0, 1) for q in J[f"fast_rows({g})"]]
    add("1초에 두 바퀴 돌려도 톱니를 건너뛰거나 더 돌지 않음(시간 흉내 0.00002초마다)", all([m[0] for m in v] == [-1, -2, -3, -4, m_last] and not any(m[2] for m in v) for k, v in fr for m_last in (-5 if k[2] in (None, 215.0) else -4,)) and max(over_run(fr)) < OVER,
        f"마찰 0.2·0.3·0.5·0.77, 속을 15퍼센트 채울 때와 꽉 채울 때, 고르게 돌릴 때와 이가 톱니를 미는 가운데(180도)나 빠지기 전(215도)에 갑자기 멈출 때, 모두 {len(fr)}가지. 바퀴마다 멈춤쇠가 다음 골에 앉아 있음. 톱니바퀴가 이가 빠져나간 자리에서 제 힘으로 더 돈 각은 많아야 {max(over_run(fr)):.1f}도(위의 뽑기 오차 검사는 {OVER:g}도로 봄). 톱니바퀴와 멈춤쇠를 저마다 제 관성으로 움직이고 닿으면 되튀게 함")
    sr, back = J["stress_rows()"], back_stop()
    dr = {m: drop_ratio(m) for m in (0.5, 0.77)}
    hn, (cp, cn, ca, carm), jq = J["hand_all()"]
    add("바퀴가 거꾸로 안 돎: 곧은 면이 멈춤쇠의 코에 걸림(마찰이 아니라 모양으로 막음). 멈춤쇠가 제 무게로 내려앉는 힘은 기둥 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상",
        dr[0.5] >= 5.0 and dr[0.77] >= 1.1 and ca > 0.5 and latch() - 0.01 <= back < latch() + 6.0 and jq[0][1] <= back + 0.02 and abs(back - REST - BACK_DEG) < 0.5 and f"{BACK_DEG}도쯤 되돌아가다가" in GUIDE["steps"][5],
        f"멈춘 자리 {REST:g}도에서 {back - REST:.1f}도 되돌아가면 걸림. 내려앉는 힘과 마찰의 비는 0.5 에서 {dr[0.5]:.2f}배, 0.77 에서 {dr[0.77]:.2f}배(앉았을 때부터 위쪽 턱에 닿을 때까지의 최솟값). 바퀴가 거꾸로 밀면 코가 골 안으로 끌려드는 각 {ca:.1f}도(마찰이 없어도 안 튕겨 나옴). 손잡이를 거꾸로 돌려도 한 이가 톱니에 걸려 멈춤(이가 {(jq[0][0] - AS) % 360 - 360:.0f}도에서)".replace("-", "빼기 "))
    add("손 힘: 바퀴 이끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(v) for v in hn.values()) <= 6.67,
        "손잡이 가운데를 곧게, 가장 나쁘게 밀 때: " + ", ".join(f"마찰 {m:g} 에서 {p:.1f}·{q:.1f} 뉴턴" for m, (p, q) in hn.items()) + ". 멈춤쇠를 밀어 올리는 힘, 세 축의 마찰, 부품 무게(속을 꽉 채운 것으로)까지")
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        "손잡이와 바퀴 테와 멈춤쇠 끝을 50 뉴턴으로 옆으로·앞으로, 톱니바퀴를 50 뉴턴으로 붙잡고 손잡이를 50 뉴턴으로, 거꾸로도, 멈춤쇠를 위쪽 턱에 닿은 채 밀 때. 벽 4겹과 위아래 1.2 mm 만 셈. 유한 요소는 0.1 mm 칸, 이와 톱니의 가장 센 자세는 0.05 mm 칸으로도. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fd, fw = J["finger_gap()"]
    add(f"손잡이: 반지름 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", KN >= 18 and HTOP <= 60.0 and fd >= FING_NEED and HTOP - FZ1 >= FING_L, f"반지름 {KN:g}, 앞 끝 {HTOP:g}, 이보다 앞으로 {HTOP - FZ1:.1f} mm 나옴. 한 바퀴 가장 가까운 것 {fw} {fd:.1f} mm(손잡이 속에 든 꼬치와 기둥까지 넣어서)")
    pn = {e: [q for g in range(len(GROUPS)) for q in J[f"pinch_some({g}, {e})"]] for e in (0.0, 0.3, -0.3)}
    pc = {e: [q for g in range(3) for q in J[f"pinch_click({g}, {e})"]] for e in pn}
    far, ways = {e: max((v[0], q[0]) for q in pc[e] for d in q[1] for v in d.values()) for e in pc}, len(pn[0.0])
    pn = {e: pn[e] + pc[e] for e in pn}
    top = lambda e, w: max(((v, k, q[0]) for q in pn[e] for k, v in q[1][w].items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴({t[2]}, 벌어진 각 {t[0][1]:.0f}도)"      # noqa: E731
    gone = max([v for e in pn for q in pn[e] for d in q[2] for v in d.values()] or [0.0])
    nms = {0.0: "", 0.3: "0.3 mm 클 때 ", -0.3: "0.3 mm 작을 때 "}
    add(f"손가락 끼임(공통 셈, 점마다): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for e in pn for q in pn[e] for d in q[1] for v in d.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(e, 0)) for e, n in nms.items()) + ". 가는 손가락: " + "; ".join(n + say(top(e, 1)) for e, n in nms.items()) + f". 손으로 움직일 수 있는 {ways}가지 길(손잡이를 바로·거꾸로, 바퀴를 손으로, 멈춤쇠를 젖혔다 내림, 멈춤쇠를 든 채 바퀴나 손잡이를 돌림)을 모두 봄. 멈춤쇠와 톱니바퀴는 멈춤쇠를 0.25도씩 달리 든 채 바퀴를 한 칸 돌리는 길과 바퀴를 0.25도씩(코가 이끝 옆을 스치는 데서는 0.05도씩) 달리 둔 채 멈춤쇠를 젖히는 길도 저마다 {len(pc[0.0])}가지쯤 훑어, 그 가운데 가장 센 것 {max(far.values())[0]:.1f} 뉴턴({max(far.values())[1]}). 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음. "
        + (f"평면 셈이 한도를 넘었지만 실제 입체에서 눌린 손가락이 들어앉을 데가 없어 뺀 자리 {gone:.1f} 뉴턴까지" if gone else "입체를 보고 뺀 자리도 없음"))
    sa, sl = J["seen()"]
    add("요점이 앞에서 보임: 한 이가 톱니를 미는 자리와 멈춤쇠의 코가 걸리는 자리 50퍼센트 이상", min(sa, sl) >= 0.5, f"가장 가려질 때 한 이가 미는 자리 둘레 5 mm 원의 {100 * sa:.0f}퍼센트, 코가 걸리는 자리 둘레의 {100 * sl:.0f}퍼센트")
    pt = J["assembly_path()"]
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 이 높이 가운데 두께 2 mm 이상", min(wl.values()) >= K.MIN_WALL and tw >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90) + f", 이 {tw:.2f}")
    ends = {"톱니바퀴 꼬치": SK_A - 2 * math.sqrt((PA_R + 0.6) ** 2 - (XW - SKR) ** 2), "손잡이 꼬치": SK_S - 2 * (PS_N + CLR), "멈춤쇠 꼬치": SK_S - 2 * (PP_R + CLR)}
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒤로 2 mm, 가로 꼬치가 구멍 밖으로 양쪽 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and min(ends.values()) / 2 >= 2.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. " + ", ".join(f"{k} 양쪽으로 {v / 2:.1f}" for k, v in ends.items()) + " mm. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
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
    used = sorted((int(p), int(q)) for t_ in T[1:] for p, q in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((L, sum(q for p, q in used if p == L)) for L in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == tally == sorted((q["len"], q["count"]) for q in SKEWERS) and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally}")
    return rows


def over_run(fr):
    """빠르게 돌릴 때 한 바퀴가 끝난 자리가 이가 빠져나간 자리에서 제 힘으로 더 간 각들"""
    return [REST + PIT * m[0] - m[1] for _, v in fr for m in v]


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "톱니바퀴": ("#93c5fd", "#1e40af"), "이 하나 바퀴": ("#fbbf24", "#92400e"), "멈춤쇠": ("#86efac", "#15803d")}
ORDER = ("받침판", *(f"받침 꼬치 {h}" for h in H_B), "톱니바퀴", "톱니바퀴 꼬치", "멈춤쇠", "멈춤쇠 꼬치", "이 하나 바퀴", "손잡이 꼬치")


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def on_o(g):
    return affinity.translate(g, *O)


def base_lines():
    """앞에서 본 받침판의 기둥과 위쪽 턱"""
    return [on_o(g) for g in (circ(PB_R), circ(PA_R), circ(PS_R, S), circ(PP_R, P), stop_plan())]


def details(s):
    """앞면에서 보이는 기둥 끝·손잡이·덩이의 윤곽: 부품 이름 → (윤곽, 색 이름)들"""
    p = pose(s)
    at = lambda g, k: on_o(put(g, *p[k]))                                     # noqa: E731
    return {"톱니바퀴": [(on_o(circ(PA_R)), "받침판")], "멈춤쇠": [(at(lump_plan(), "C"), "멈춤쇠"), (on_o(circ(PP_R, P)), "받침판")],
            "이 하나 바퀴": [(at(finger_plan().union(circ(HB)), "F"), "이 하나 바퀴"), (at(grip_plan(), "F"), "이 하나 바퀴"), (at(circ(CUP), "F"), "이 하나 바퀴"), (on_o(circ(PS_N, S)), "받침판")]}


def _paint(f, d, s, front, op=0.95):
    q = details(s)
    for k in ORDER:
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, op)
        if front:
            for g in base_lines() if k == "받침판" else ():
                f.path(g, "#fdba74", "#b45309", 0.9, op)
            for g, c in q.get(k, ()):
                f.path(g, *COL[c], 0.9, op)


def step_graph(f, x0, y0, w, h, rows):
    """손잡이를 두 바퀴 돌리는 동안 톱니바퀴가 돈 각(파란 줄)과 멈춤쇠가 들린 각(초록 줄)"""
    px, py = (lambda v: x0 + v / 720.0 * w), (lambda v: y0 + h - v / 45.0 * h)      # noqa: E731
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#cbd5e1"/>')
    for v in (0, 180, 360, 540, 720):
        f.raw(f'<line x1="{px(v):.1f}" y1="{y0}" x2="{px(v):.1f}" y2="{y0 + h}" stroke="#cbd5e1"/>')
        f.text(px(v), y0 + h + 16, str(v), "s", "middle", px=True)
    for v in (0, 20, 40):
        f.raw(f'<line x1="{x0}" y1="{py(v):.1f}" x2="{x0 + w}" y2="{py(v):.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 8, py(v) + 4, str(v), "s", "end", px=True)
    for i, c, t in ((1, "#1e40af", 2.4), (2, "#15803d", 1.6)):
        f.raw(f'<polyline fill="none" stroke="{c}" stroke-width="{t}" points="{" ".join(f"{px(r[0]):.1f},{py(r[i]):.1f}" for r in rows)}"/>')
    f.text(x0 + w / 2, y0 + h + 34, "손잡이를 돌린 각(도)", "s", "middle", px=True)
    f.text(x0, y0 - 8, "도", "s", "start", px=True)


def phase_panels(f, x0, y0, w, gap, s, frames, cols, caps):
    """네 순간을 작은 그림 넷으로 나란히"""
    for i in range(4):
        x, rx = x0 + i * (w + gap), 0.055 * w
        f.raw(f"<clipPath id='ph{i}'><rect x='{x}' y='{y0}' width='{w}' height='{w}' rx='{rx}'/></clipPath><rect x='{x}' y='{y0}' width='{w}' height='{w}' rx='{rx}' fill='#f8fafc' stroke='#cbd5e1'/><g clip-path='url(#ph{i})'>")
        f.at(x + 0.68 * w, y0 + 0.56 * w, s)
        for name, geom in frames[i].items():
            f.path(geom, *cols[name], 0.8, 0.95)
        f.raw(f"</g><rect x='{x}' y='{y0}' width='{w}' height='{w}' rx='{rx}' fill='none' stroke='#cbd5e1'/>")
        for j, line in enumerate(caps[i]):
            f.text(x + w / 2, y0 + w + 18 + 16 * j, line, "s", "middle", px=True)


def small(s):
    """작은 그림 하나에 그릴 윤곽(톱니바퀴 축이 원점)"""
    p = pose(s)
    return {"톱니바퀴": rot(wheel_mark(), p["W"][0]), "축": circ(PA_R), "멈춤쇠": put(affinity.translate(click_plan(), -P[0], -P[1]), *p["C"]), "축2": circ(PP_R, P), "원판": circ(DISC_R, S), "한 이": put(finger_plan(), *p["F"]), "축3": circ(PS_R, S)}


def wheel_mark():
    return made_teeth().difference(circ(2.4, pol(MARK_R, 0.0)))


def draw_assembly():
    f = K.Fig(1400, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 한 이가 톱니를 밀고 있는 모습이에요", "s", "start", px=True)
    f.at(400, 590, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    s = pick((drive_span()[0] + drive_span()[1]) / 2)
    d = all_solids(s)
    _paint(f, d, s, True)
    q = lambda c, dx=0.0, dy=0.0: (c[0] + O[0] + dx, c[1] + O[1] + dy)        # noqa: E731
    th = s[0]
    f.label(*q(pol(RF - 3.0, th, S)), -86, 74, "한 이", "end")
    f.label(*q(S, -14.0, -8.0), -86, 22, "손잡이", "end")
    f.label(*q(pol(NOSE_R + 2.0, NOSE_A)), 92, 150, "멈춤쇠의 코", "start")
    f.label(*q(P, -4.0, 20.0), -86, 128, "멈춤쇠", "end")
    f.label(*q(stop_plan().centroid.coords[0]), -86, 160, "위쪽 턱", "end")
    f.label(*q((38.0, -8.0)), 92, 60, "톱니바퀴", "start")
    f.label(*q(pol(MARK_R, s[1])), 92, 100, "세는 구멍", "start")
    f.label(*q((25.0, -61.0)), 92, 14, "받침판", "start")
    f.text(790, 66, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 590, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, s, False, 0.8)
    f.label(HTOP - 3, S[1] + O[1] - 12, 58, 26, "손잡이", "start")
    f.label(CZT - 2, 147, 58, 160, "멈춤쇠", "start")
    f.label(WZ1 - 2, 100, 58, 104, "톱니바퀴", "start")
    f.text(1130, 250, "손잡이를 두 바퀴 돌리는 동안", "t", "start", px=True)
    c = cycle()
    one = [(t[0] - AS, c[0][1] - t[1], t[2] - c[0][2]) for t in c[::4]]
    step_graph(f, 1160, 290, 210, 170, [(x + 360 * k, y + PIT * k, max(z, 0.0)) for k in (0, 1) for x, y, z in one])
    f.text(1130, 532, "파란 줄: 톱니바퀴가 돈 각", "s", "start", px=True)
    f.text(1130, 550, "초록 줄: 멈춤쇠가 들린 각", "s", "start", px=True)
    a, b = drive_span()
    hi = max(c, key=lambda t: t[2])
    cols = {"톱니바퀴": COL["톱니바퀴"], "축": COL["받침판"], "축2": COL["받침판"], "축3": COL["받침판"], "멈춤쇠": COL["멈춤쇠"], "원판": ("#fde68a", "#92400e"), "한 이": COL["이 하나 바퀴"]}
    phase_panels(f, 50, 640, 280, 50, 1.6, [small(t) for t in (pick(60.0), pick(a), hi, pick(b + 6.0))], cols,
                 [["한 이가 멀리 있어요", "(톱니바퀴는 멈춤)"], ["한 이가 톱니에 닿았어요", "이제부터 톱니바퀴가 돌아요"], ["비스듬한 면이 멈춤쇠를", "들어 올리며 지나가요"], ["한 이가 빠져나갔어요", "멈춤쇠가 다음 골에 내려앉았어요"]])
    K.notes(f, 985, ["● 뒤에서 앞으로: 받침판, 톱니바퀴와 한 이, 멈춤쇠의 두꺼운 끝, 손잡이. 작은 그림에서는 손잡이를 빼고 한 이가 보이게 했어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1120)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 2.5

    def show(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 330, 330, "받침판", [f"기둥 지름: 톱니바퀴 {2 * PA_R:g}, 손잡이 {2 * PS_R:g}(앞쪽 {2 * PS_N:g}), 멈춤쇠 {2 * PP_R:g}", f"톱니바퀴와 손잡이의 축 사이 {DIST:.1f}"])
    show(wheel_make(), 930, 290, "톱니바퀴", [f"이끝 반지름 {RT:.1f}, 톱니 {NT}개", "움푹한 뒤쪽이 위로 오게 뽑아요"])
    show(small_make(), 330, 830, "이 하나 바퀴", [f"한 이의 끝 반지름 {RF:.1f}, 손잡이 지름 {2 * KN:g}", "얇은 원판이 바닥에 가게 뽑아요"])
    show(click_make(), 900, 830, "멈춤쇠", ["평평한 뒷면이 바닥에 가게 뽑아요", f"기둥 구멍 지름 {2 * (PP_R + CLR):.1f}"])
    K.notes(g, 1060, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    A = asm_pose()
    d, q, T, hs = {k: front_proj(m) for k, m in all_solids(A).items()}, details(A), GUIDE["steps"], list(H_B)
    parts = lambda *ks: [g for k in ks for g in (d[k], *(x[0] for x in q.get(k, ())))]      # noqa: E731
    base = [d["받침판"], *base_lines()]
    o4 = base + parts("이 하나 바퀴") + [d["손잡이 꼬치"]]
    o5 = base + parts("톱니바퀴") + [d["톱니바퀴 꼬치"]] + parts("이 하나 바퀴") + [d["손잡이 꼬치"]]
    o6 = base + parts("톱니바퀴") + [d["톱니바퀴 꼬치"]] + parts("멈춤쇠") + [d["멈춤쇠 꼬치"]] + parts("이 하나 바퀴") + [d["손잡이 꼬치"]]
    ax = lambda c, a, r0, r1: (*pol(r0, a, (c[0] + O[0], c[1] + O[1])), *pol(r1, a, (c[0] + O[0], c[1] + O[1])))      # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", SK_BACK + SK_AN, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=parts("이 하나 바퀴") + [d["손잡이 꼬치"]], old=base, sk_old=hs, arrows=[ax(S, HOLE_TH + HOLE_A, 44, 25)]),
        dict(cap=T[3], new=parts("톱니바퀴") + [d["톱니바퀴 꼬치"]], old=o4, sk_old=hs, arrows=[ax(pol(XW, XA + 90.0 * k), XA, 38, 17) for k in (1, -1)]),
        dict(cap=T[4], new=parts("멈춤쇠") + [d["멈춤쇠 꼬치"]], old=o5, sk_old=hs, arrows=[ax(P, XC + 180.0, 34, 13)],
             stack=[("멈춤쇠", CZ1 - Z0, "new"), ("꼬치", K.SKEWER_D, "new"), ("기둥 끝", UP, "gap")], stack_title="멈춤쇠 기둥 옆모습(왼쪽 뒤, 오른쪽 앞)", rod=False),
        dict(cap=T[5], old=o6, sk_old=hs, spin=[(S[0] + O[0], S[1] + O[1], 28, 200, 290), (O[0], O[1], 30, 60, -20)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("B", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(asm_pose()), statics()
    pr = lambda f_, m: dict(kind="print", file=f"241-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("one", mv["이 하나 바퀴"]), sk(SK_S, "손잡이 기둥", st["손잡이 꼬치"])]),
        dict(text=T[3], add=[pr("wheel", mv["톱니바퀴"]), *(sk(SK_A, "톱니바퀴 기둥", cross_sk(*r).translate((*O, 0.0))) for r in rods("A"))]),
        dict(text=T[4], add=[pr("click", mv["멈춤쇠"]), sk(SK_S, "멈춤쇠 기둥", st["멈춤쇠 꼬치"])]),
        dict(text=T[5], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
