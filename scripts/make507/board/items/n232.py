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

NO = 232
NAME = "끌어 당기는 폴"
MODEL = "m232"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k232.ts K232, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
NT, PIT = 20, 18.0
RT, RR, HALF_R, HALF_T = 0.95 * SC, 0.83 * SC, 4.75, 3.75
O = (-0.35 * SC, 1.25 * SC)                           # 바퀴·받침 팔·흔드는 팔이 함께 쓰는 축
CP = (0.017173 * SC, 1.024856 * SC)                   # 폴 핀(받침 팔 좌표)
D_LO, D_HI = -2.1601, 12.5636                         # 흔드는 팔이 받침 팔에 대해 헛도는 두 끝
RB0, TAIL0 = 0.2917 * SC, 0.275 * SC                  # 원본의 연결 막대 핀 자리(흔드는 팔, 폴)
SWING0, LIFT0 = 18.0, 15.7060                         # 원본: 받침 팔이 흔들리는 각, 폴이 들리는 각
RH = 1.2 * SC + 1.5                                   # 흔드는 팔을 잡는 자리(원본의 연결봉 핀 자리에서 1.5 mm 바깥: 손잡이와 톱니 끝 사이에서 가는 손가락도 안 눌리게)

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE = 5.0
AX = 0.2
WZ0, WZR, TZ0, WZ1, WEB_T = 5.2, 6.2, 13.0, 17.6, 3.0      # 바퀴: 뒷면, 테의 뒷면, 톱니의 뒷면, 앞면, 앞판 두께
AZ0, AZB, AZC, AZH, AZT = 18.0, 25.0, 26.2, 26.4, 33.7     # 받침 팔: 뒷면, 흔드는 팔 아래의 바닥, 폴 아래의 바닥, 축 둘레 고리, 두꺼운 테
AZN = 31.7                                           # 멈춤 턱 앞면(손잡이를 쥔 손가락과 13.2 mm 넘게 떨어지게)
LZ0, LZ1, LZP = 21.0, 26.2, 33.2                      # 연결 막대: 막대, 핀 끝
BZ0, BZ1, BZF, BZH = 27.0, 41.4, 43.8, 44.2           # 흔드는 팔: 뒷면, 앞면, 축 둘레 통의 앞면, 구멍 둘레의 낮은 입술(꼬치에 닿는 곳)
Z_SH = BZ0 - AX                                       # 기둥이 가늘어지는 턱
CZ0, CZ1, CZB, AZP = 26.5, 34.2, 22.6, 22.2           # 폴 몸통, 폴 꼬리의 뒷면, 받침 팔이 꼬리를 받는 움푹한 바닥
FZ0, APZ0 = 12.6, 19.8                                # 폴의 코와 지붕의 뒷면, 앞 가리개의 뒷면
FEN_T = 18.6                                          # 울의 앞면
BLK_T = 27.4                                          # 받침 팔을 막는 두 턱의 높이
PAD_Z = 10.6                                           # 톱니 뒤를 받치는 높은 바닥
SKR = K.SKEWER_D / 2
SK_BACK = -8.0
HTOP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.2
PW_R, PB_R, PC_R = 10.4, 9.5, 6.5                     # 기둥(바퀴·받침 팔 자리), 기둥(흔드는 팔 자리), 폴 핀
TAIL = 18.5
RB = TAIL * RB0 / TAIL0                               # 원본의 비를 지켜 두 핀을 똑같이 바깥으로
LW = 10.0                                             # 연결 막대의 폭
PL_R = 5.3                                            # 연결 막대의 핀
SWING = 20.6                                          # 받침 팔이 흔들리는 각(원본 18. 바퀴가 조금 거꾸로 굴러도 코가 다음 골 가운데쯤에 내려앉게 2.6도 더 감)
AL = (-SWING / 2, SWING / 2)
BE = (AL[0] + D_LO, AL[1] + D_HI)                     # 흔드는 팔이 흔들리는 두 끝
HB, HUB_B, HUB_T, ARM_L, TAPER = 8.6, 14.0, 13.0, 69.0, 33.0      # 흔드는 팔: 반폭, 축 둘레, 앞쪽 통, 길이, 축에서 여기까지는 점점 좁아짐
R_BLK = 56.0                                          # 받침 팔이 두 끝에서 받침판의 턱에 닿는 자리의 반지름
RAB = (45.0, 57.0)                                    # 두 팔이 서로 닿는 자리
TOOTH = 37.7                                          # 폴이 미는 톱니의 가운데(받침 팔이 0도이고 폴이 앉았을 때)
NOSE_W, NOSE_R = 7.6, 43.5                            # 폴 코: 폭, 끝의 반지름
FOOT_A, FOOT_X, FOOT_R = 32.0, 27.2, (50.0, 57.5)     # 폴의 지붕: 오른쪽 끝(각), 왼쪽 끝(가로), 안팎 반지름
APR_R = 33.5                                          # 앞 가리개의 안쪽 반지름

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


# ═════════════════ 움직임(원본의 식과, 윤곽끼리의 닿음) ═════════════════
def b_pin(d):
    """흔드는 팔의 연결 막대 핀(받침 팔 좌표). d: 흔드는 팔이 받침 팔보다 앞선 각"""
    return pol(RB, d)


LINK = math.dist(b_pin(D_LO), (CP[0] + TAIL, CP[1]))  # 폴이 앉았을 때 꼬리 핀이 폴 핀의 바로 오른쪽(원본과 같음)


def sigma(d, dl=0.0):
    """폴이 들린 각(원본 state232 의 넷째 식). dl: 연결 막대가 길게 뽑힌 양"""
    b = b_pin(d)
    v = (b[0] - CP[0], b[1] - CP[1])
    D = math.hypot(*v)
    c = (TAIL ** 2 + D * D - (LINK + dl) ** 2) / (2 * TAIL * D)
    return (math.degrees(math.atan2(v[1], v[0]) + math.acos(max(-1.0, min(1.0, c)))) + 180.0) % 360.0 - 180.0


@lru_cache(None)
def teeth_outline():
    """네모 이 20개 둘레(원본 wheelOutline232 와 같은 식)"""
    p = []
    for k in range(NT):
        a = k * PIT
        p += [pol(RR, a - HALF_R), pol(RT, a - HALF_T), pol(RT, a + HALF_T), pol(RR, a + HALF_R), pol(RR, a + 7.5833), pol(RR, a + 10.4167)]
    return Polygon(p)


@lru_cache(None)
def made_teeth():
    """실제로 만드는 이: 이끝 0.4, 이골 구석 0.3 둥글림"""
    return teeth_outline().buffer(-0.4, 8).buffer(0.4, 8).buffer(0.3, 8).buffer(-0.3, 8)


def to_c(g):
    """받침 팔 좌표(폴이 앉은 자세) → 폴 좌표"""
    return affinity.translate(g, -CP[0], -CP[1])


@lru_cache(None)
def nose_plan():
    """폴의 코(폴 좌표). 시계 쪽 면은 톱니 옆면과 나란하고, 끝은 양쪽이 비스듬해 이골을 찾아 들어감"""
    a, b = pol(RR, TOOTH + HALF_R), pol(RT, TOOTH + HALF_T)
    n = math.dist(a, b)
    u = ((b[0] - a[0]) / n, (b[1] - a[1]) / n)
    at = lambda r, s: (a[0] + u[0] * (r - RR) - u[1] * s, a[1] + u[1] * (r - RR) + u[0] * s)      # noqa: E731
    return to_c(Polygon([at(51.0, 0), at(45.0, 0), at(NOSE_R + 0.2, 1.8), at(NOSE_R, 2.0), at(NOSE_R, 2.4), at(NOSE_R + 0.2, 2.6), at(47.5, NOSE_W), at(51.0, NOSE_W + 0.9)]))


def _foot_zone(r0, r1):
    return circ(r1, n=256).difference(circ(r0, n=256)).intersection(Polygon([(0, 0), pol(90, FOOT_A), pol(90, 70.0)])).intersection(box(FOOT_X, 0, 99, 99))


@lru_cache(None)
def foot_plan():
    """톱니와 같은 높이에 있는 폴의 발: 코와 지붕(폴 좌표)"""
    return to_c(_foot_zone(*FOOT_R)).union(nose_plan())


@lru_cache(None)
def _fat(e):
    g = made_teeth().buffer(2 * e - 0.001, 16)
    shapely.prepare(g)
    return g


_FOOT = None


def c_hit(al, sg, rho, e=0.0, off=(0.0, 0.0)):
    """폴의 발이 바퀴와 겹치는가. off: 두 팔의 축이 바퀴 축에서 비켜난 양"""
    global _FOOT
    if _FOOT is None:
        _FOOT = shapely.get_coordinates(foot_plan()) @ np.array([1.0, 1j])
    q = ((_FOOT * cmath.exp(1j * sg * DEG) + complex(*CP)) * cmath.exp(1j * al * DEG) + complex(*off)) * cmath.exp(-1j * rho * DEG)
    return bool(shapely.intersects(_fat(e), shapely.Polygon(np.stack([q.real, q.imag], 1))))


NS = 350                                              # 한쪽으로 가는 걸음 수(0.1도쯤마다)


def ends(e):
    """윤곽이 한쪽으로 e 통통할 때 흔드는 팔이 받침 팔에 대해 헛도는 두 끝과, 받침 팔이 받침판의 두 턱에 닿는 두 끝(각). 흔드는 팔은 받침 팔을 거쳐 그 턱에서 멈춤"""
    q, t = 2 * e / (sum(RAB) / 2) / DEG, 2 * e / R_BLK / DEG
    return D_LO + q, D_HI - q, AL[0] + t, AL[1] - t


@lru_cache(None)
def cycle(e=0.0, off=(0.0, 0.0), dl=0.0, roll=0.0, n=NS, laps=1, drift=False):
    """되풀이되는 왕복: [(흔드는 팔, 받침 팔, 폴이 들린 각, 바퀴 각)]. 앞 n 개는 내릴 때(떨굼, 끎), 뒤 n 개는 올릴 때(들어올림, 되돌아감).
    e: 모든 윤곽이 한쪽으로 통통한 양, off: 축이 비켜난 양, dl: 연결 막대 길이 차이, roll: 폴이 빠진 뒤 바퀴가 거꾸로(반시계) 구를 수 있는 데까지 구른 각, drift: 빠르게 흔들 때처럼 바퀴가 코의 뒷면에 닿을 때까지 더 돎"""
    d0, d1, lo, hi = ends(e)
    b0, b1 = lo + d0, hi + d1
    al, rho, out = b1 - d1, TOOTH + b1 - d1 - 2.0, []

    def clear(b):
        """코가 톱니와 겹치면 쉬운 쪽으로 비킴: 코의 앞면이면 바퀴가 시계 쪽으로 밀리고, 뒷면이면(바퀴는 멈춤 폴이 막음) 받침 팔이 시계 쪽으로 물러남. 한 걸음에 0.6도 넘게 비켜야 하면 이끝에 얹힌 것"""
        nonlocal al, rho
        if not c_hit(al, sigma(b - al, dl), rho, e, off):
            return
        for k in range(1, 61):
            q = 0.01 * k
            if not c_hit(al, sigma(b - al, dl), rho - q, e, off):
                rho -= q
                return
            if b - al + q <= d1 and not c_hit(al - q, sigma(b - al + q, dl), rho, e, off):
                al -= q
                return
        raise RuntimeError("폴이 톱니 위에 얹힘")
    for lap in range(laps + 1):
        out = out if lap > 1 else []
        for i in range(1, n + 1):
            b = b1 + (b0 - b1) * i / n
            al = min(al, b - d0)
            clear(b)
            out.append((b, al, sigma(b - al, dl), rho))
        end = rho + roll
        for i in range(1, n + 1):
            b = b0 + (b1 - b0) * i / n
            al = max(al, b - d1)
            if drift and i == 1:                                              # 바퀴는 제 힘으로 코의 뒷면에 닿을 때까지 더 돎
                for _ in range(400):
                    if c_hit(al, sigma(b - al, dl), rho - 0.04, e, off):
                        break
                    rho -= 0.02
                end = rho + roll
            sg = sigma(b - al, dl)
            while rho < end - 1e-9 and not c_hit(al, sg, min(rho + 0.05, end), e, off):
                rho = min(rho + 0.05, end)
            if c_hit(al, sg, rho, e, off):                                    # 빠지는 코의 앞면이 바퀴를 시계 쪽으로 조금 밀거나, 뒷면이 닿으면 받침 팔이 조금 비킴
                clear(b)
                sg = sigma(b - al, dl)
            out.append((b, al, sg, rho))
    return tuple(out)


# ═════════════════ 자리 ═════════════════
def rel_link(d):
    """연결 막대(받침 팔 좌표): (아래 핀 자리, 기운 각)"""
    b, s = b_pin(d), sigma(d)
    t = pol(TAIL, s, CP)
    return b, math.degrees(math.atan2(t[1] - b[1], t[0] - b[0]))


def pose(s):
    """자세 (흔드는 팔, 받침 팔, 들린 각, 바퀴) → 부품마다 (각, 원점의 자리). 축이 원점"""
    b, al, sg, rho = s
    p, t = pol(RB, b), pol(TAIL, al + sg, put(Point(CP), al, (0, 0)).coords[0])
    return {"W": (rho, (0.0, 0.0)), "A": (al, (0.0, 0.0)), "B": (b, (0.0, 0.0)), "C": (al + sg, put(Point(CP), al, (0, 0)).coords[0]), "L": (math.degrees(math.atan2(t[1] - p[1], t[0] - p[0])), p)}


# ═════════════════ 평면 윤곽 ═════════════════
DS = tuple(D_LO + (D_HI - D_LO) * i / 24 for i in range(25))
SLOT_W = 6.0                                          # 앞 가리개의 보는 창 폭


@lru_cache(None)
def link_plan():
    """연결 막대(아래 핀이 원점, +x 가 위 핀 쪽)"""
    return unary_union([box(0, -LW / 2, LINK, LW / 2), circ(PL_R), circ(PL_R, (LINK, 0))])


@lru_cache(None)
def arm_plan():
    """흔드는 팔(축이 원점, +x 가 손잡이 쪽)"""
    return unary_union([circ(HUB_B, n=256), Polygon([(0, -HUB_B), (TAPER, -HB), (TAPER, HB), (0, HUB_B)]), box(0, -HB, ARM_L, HB).buffer(-3.0).buffer(3.0, 16)]).buffer(5.0, 32).buffer(-5.0, 32)


FOOT_CH = 3.5                                         # 폴의 발 앞쪽 아래 모서리를 비스듬히 깎은 깊이


@lru_cache(None)
def window_plan():
    """앞 가리개의 보는 창: 코가 미는 톱니 자리(폴 좌표)"""
    z = _foot_zone(APR_R + 4.5, FOOT_R[0] - 0.2).buffer(-2.2)
    z = z.difference(Polygon([pol(20.0, FOOT_A), pol(80.0, FOOT_A), pol(80.0, FOOT_A + 0.01)]).buffer(FOOT_CH + 2.1))      # 아래 모서리를 비스듬히 깎고도 테가 2 mm 넘게 남게
    g = to_c(z).difference(nose_plan().buffer(0.6)).buffer(-0.9).buffer(0.9)
    return unary_union([q for q in getattr(g, "geoms", [g]) if q.area > 12.0])


WAIST = (20.0, 9.6)                                   # 꼬리 핀 구멍이 지나는 허리를 위쪽으로 넓힌 원의 가운데
COUNTER = (29.0, 104.0, 250.0)                        # 폴의 둥근 꼬리(균형추): 반지름, 두 끝의 방향


@lru_cache(None)
def counter_plan():
    """폴의 둥근 꼬리 가운데 뒤로 더 두꺼운 곳(폴 좌표)"""
    a, b = COUNTER[1:]
    return circ(COUNTER[0], n=256).difference(circ(12.5, n=128)).intersection(Polygon([(0, 0)] + [pol(60, a + (b - a) * i / 30) for i in range(31)])).buffer(-1.0).buffer(1.0)


@lru_cache(None)
def counter_sweep():
    return unary_union([put(counter_plan(), sigma(d), CP) for d in DS]).buffer(1.0)


@lru_cache(None)
def pawl_front():
    """폴을 앞에서 본 윤곽(폴 좌표, 보는 창은 안 뺌)"""
    t, w = (TAIL, 0.0), COUNTER
    g = [circ(w[0], n=256).intersection(Polygon([(0, 0)] + [pol(60, w[1] + (w[2] - w[1]) * i / 30) for i in range(31)])), circ(11.1, n=256), circ(8.4, t), unary_union([circ(11.1), circ(8.4, t), circ(10.0, WAIST)]).convex_hull, unary_union([circ(8.4, t), circ(10.0, WAIST), circ(6.0, to_c(Point(pol(53.0, 45.0))).coords[0])]).convex_hull]
    return unary_union([*g, to_c(_foot_zone(APR_R, FOOT_R[1]))]).buffer(2.0).buffer(-2.0).buffer(-1.0).buffer(1.0)


@lru_cache(None)
def pawl_sweep():
    """받침 팔에서 본, 폴의 발과 앞 가리개가 지나는 자리"""
    g = to_c(_foot_zone(APR_R, FOOT_R[1])).union(foot_plan())
    return unary_union([put(g, sigma(d), CP) for d in DS])


@lru_cache(None)
def link_sweep():
    return unary_union([put(link_plan(), rel_link(d)[1], rel_link(d)[0]) for d in DS])


@lru_cache(None)
def arm_sweep():
    """받침 팔에서 본, 흔드는 팔이 지나는 자리"""
    return unary_union([rot(arm_plan(), d) for d in DS])


@lru_cache(None)
def horn_plans():
    """받침 팔의 두 멈춤 턱(위, 아래). RAB 자리에서만 흔드는 팔 옆면에 닿음"""
    out = []
    for s, d in ((1, D_HI), (-1, D_LO)):
        g = rot(box(35.0, HB, RAB[1] + 1.0, HB + 10.8) if s > 0 else box(36.0, -HB - 9.0, RAB[1] + 1.0, -HB), d)
        rel = rot(box(0.0, 0.0, RAB[0], HB + 0.4).union(box(0.0, 0.0, 90.0, HB + 0.02)) if s > 0 else box(0.0, -HB - 0.4, RAB[0], 0.0).union(box(0.0, -HB - 0.02, 90.0, 0.0)), d)
        g = g.difference(rel).difference(pawl_sweep().buffer(1.0))
        out.append(big(g.buffer(-2.5).buffer(2.5)))
    return tuple(out)


DISC, FAN = 32.3, 34.4                                # 받침 팔: 둥근 판, 폴 핀 둘레의 둥근 머리


@lru_cache(None)
def carrier_plan():
    """받침 팔(축이 원점, 폴 핀이 위)"""
    up = circ(FAN, CP, 256)
    arms = [unary_union([h, circ(4.0, pol(24.0, a))]).convex_hull for h, a in zip(horn_plans(), (33.0, -30.0))]
    g = unary_union([circ(DISC, n=256), box(-20.0, 0, 26.0, CP[1]), up, *arms])
    g = g.buffer(4.0, 16).buffer(-4.0, 16).difference(pawl_sweep().buffer(1.0)).buffer(-1.5, 16).buffer(1.5, 16)
    return big(g)


@lru_cache(None)
def crown_plan():
    """받침 팔 머리의 둥근 테(받침 팔 좌표): 폴의 둥근 꼬리와 중심이 같아 틈이 안 변하고, 움푹 팬 머리를 단단하게 함"""
    a, b = CROWN
    return circ(FAN, CP, 256).difference(circ(COUNTER[0] + 1.3, CP, 256)).intersection(Polygon([CP] + [pol(60, a + (b - a) * i / 30, CP) for i in range(31)])).intersection(carrier_plan()).buffer(-0.8).buffer(0.8)


CROWN = (60.0, 243.0)
BALLAST = (27.0, 41.0, 148.0, 203.0)            # 받침 팔 왼쪽의 두꺼운 테: 안팎 반지름, 두 끝의 방향


@lru_cache(None)
def ballast_plan():
    a, b, p, q = BALLAST
    return circ(b, n=256).difference(circ(a, n=256)).intersection(Polygon([(0, 0)] + [pol(90, p + (q - p) * i / 40) for i in range(41)])).difference(arm_sweep().buffer(1.2)).buffer(-1.0).buffer(1.0)


# ═════════════════ 받침판의 윤곽(축이 원점) ═════════════════
BO = (-O[0], -O[1])
H_B = ("C2", "C13", "E13", "E14", "F2", "H1", "P1", "Q2", "Q13", "R12")


def _w(x0, x1, y0, y1):
    return box(x0 - O[0], y0 - O[1], x1 - O[0], y1 - O[1])


@lru_cache(None)
def pad_plan():
    """톱니 뒤를 받치는 높은 바닥(폴이 지나는 쪽)"""
    return circ(63.0, n=256).difference(circ(RR + 0.9, n=256)).intersection(Polygon([(0, 0)] + [pol(120, a) for a in range(12, 77, 4)]))


@lru_cache(None)
def base_plan():
    pts = [Point(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]).buffer(6.5) for h in H_B]
    return unary_union([circ(44.0), fence_plan(), pad_plan(), *block_plans(), *pts]).convex_hull.intersection(_w(-110, 110, K.BASE_TOP + 0.5, K.BOARD_Y[1]))


@lru_cache(None)
def fence_plan():
    """바퀴 아래쪽과 바닥판 사이를 메우는 울"""
    return circ(56.0, n=256).difference(circ(RT + 0.9, n=256)).intersection(Polygon([(0, 0)] + [pol(120, a) for a in range(222, 317, 4)])).intersection(_w(-110, 110, K.BASE_TOP + 0.5, 60.0))


@lru_cache(None)
def carrier_free():
    """받침 팔이 지나는 자리(두 끝에서 턱에 닿음)"""
    a, b = AL
    g = carrier_plan().buffer(0.02)
    return unary_union([rot(g, a + (b - a) * i / 60) for i in range(61)])


@lru_cache(None)
def block_plans():
    """받침 팔(과 그것을 미는 흔드는 팔)이 두 끝에서 닿아 멈추는 두 턱(왼쪽 위, 오른쪽 아래)"""
    ring = lambda r0, r1, p, q: circ(r1, n=256).difference(circ(r0, n=256)).intersection(Polygon([(0, 0)] + [pol(110, p + (q - p) * i / 20) for i in range(21)]))      # noqa: E731
    left = ring(53.6, 67.0, 130.0, 142.0).union(ring(54.5, 67.0, 138.0, 153.0))      # 왼쪽 턱의 뒤쪽은 두꺼운 테에서 멀리 두어 손가락이 안 물리게
    out = [big(z.difference(carrier_free()).buffer(-1.5).buffer(1.5)) for z in (left, ring(RT + 0.9, 59.5, 312.0, 335.0))]
    return tuple(out)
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
KN = 5.5                                              # 손잡이 반지름
SK_X, SK_P, SK_AN = 25, 20, 15                        # 가로 꼬치(기둥), 폴 핀의 가로 꼬치, 받침판 꼬치
R_FR = PB_R + CLR + 0.8                               # 팔의 통에서 꼬치에 닿는 입술의 바깥 반지름: 팔이 기울어도 꼬치는 기둥 가까이에서만 눌림
ZX_B, ZX_P = BZH + AX + SKR, CZ1 + 0.15 + SKR         # 가로 꼬치의 높이
POST_UP = SKR + 3.4
Z_PB = ZX_B - 9.0                                     # 기둥 속 구멍이 좁아지기 시작하는 높이
XA, XW = 30.0, 4.2                                    # 나란한 두 기둥 꼬치가 놓인 방향, 축에서 옆으로 비켜난 거리(끝 네 곳이 넓게 벌어져 어느 쪽으로 비틀려도 버팀)


@lru_cache(None)
def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽, 앞면 높이). e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    bar = lambda L: box(-L / 2, -SKR, L / 2, SKR)                             # noqa: E731
    return {"바퀴": ("W", fat(made_teeth()), WZ1), "받침 팔": ("A", fat(carrier_plan().union(ballast_plan())), AZC), "위 멈춤 턱": ("A", fat(horn_plans()[0]), AZN), "아래 멈춤 턱": ("A", fat(horn_plans()[1]), AZN),
            "두꺼운 테": ("A", fat(ballast_plan()), AZT), "머리의 둥근 테": ("A", fat(crown_plan()), AZT), "폴 핀": ("A", fat(circ(PC_R, CP)).union(affinity.translate(rot(bar(SK_P), 90.0), *CP)), ZX_P + POST_UP),
            "연결 막대": ("L", fat(link_plan()), LZ1), "흔드는 팔": ("B", fat(arm_plan()), BZ1), "팔의 통": ("B", fat(circ(HUB_T)), BZH), "손잡이": ("B", fat(circ(KN, (RH, 0.0))), HTOP),
            "폴": ("C", fat(pawl_front()), CZ1), "폴의 둥근 꼬리": ("C", fat(counter_plan()), CZ1), "기둥": ("fix", fat(circ(PB_R)).union(rot(unary_union([affinity.translate(bar(SK_X), 0.0, s) for s in (-XW, XW)]), XA)), ZX_B + POST_UP),
            "왼쪽 턱": ("fix", fat(block_plans()[0]), BLK_T), "오른쪽 턱": ("fix", fat(block_plans()[1]), BLK_T), "울": ("fix", fat(fence_plan()), FEN_T), "받침판의 높은 곳": ("fix", fat(pad_plan()), PAD_Z), "받침판": ("fix", fat(base_plan()), Z_BASE), "바닥판": ("fix", _w(K.BOARD_X[0], K.BOARD_X[1], -20.0, K.BASE_TOP), 70.0)}


@lru_cache(None)
def pinch_paths():
    """손으로 움직일 수 있는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 볼 방향)]"""
    c, out = cycle(), []
    far = lambda p: [max(RH * abs(b[0] - a[0]), RT * abs(b[3] - a[3])) * DEG for a, b in zip(p, p[1:])] + [0.0]      # noqa: E731
    up = [(b, a, s, r + PIT) for b, a, s, r in c[NS - 1:]]
    out.append(("손잡이로 한 왕복", up + list(c[:NS]), far(up + list(c[:NS])), (1,)))
    for i, nm in ((0, "위에서"), (NS - 1, "아래에서")):
        al, rho = c[i][1], c[i][3]
        for mid in (0.0,) if i else (0.0, 1.0):                               # 폴만 들었다 내림: 두 끝과 가운데에서(폴이나 흔드는 팔을 손으로)
            a = al if not mid else 0.0
            r = rho if not mid else TOOTH
            p = [(a + d, a, sigma(d), r) for d in np.linspace(D_LO, D_HI, 180)]
            out.append((("가운데에서" if mid else nm) + " 폴을 들었다 내림", p, far(p), (1, -1)))
    for d in (D_HI, D_HI - 5.0):                                              # 폴이 들린 채 받침 팔을 손으로 흔듦
        p = [(a + d, a, sigma(d), TOOTH) for a in np.linspace(AL[0], AL[1], 200)]
        out.append((f"폴이 {sigma(d):.0f}도 들린 채 받침 팔을 흔듦", p, far(p), (1, -1)))
    for a in (AL[0], 0.0, AL[1]):                                             # 폴이 들린 채 바퀴를 손으로 돌림(거꾸로는 멈춤 폴이 막지만 더 엄하게 두 쪽 다 봄)
        p = [(a + D_HI, a, sigma(D_HI), TOOTH - 0.1 * i) for i in range(190)]
        out.append((f"받침 팔이 {a:.0f}도일 때 바퀴를 손으로 돌림", p, far(p), (1, -1)))
    return out


def pinch(e=0.0, step=0.5):
    """공통 셈. 예외 없음: 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌. 지름 16(12 까지)과 가는 손가락 지름 10(7.5 까지)을 함께. 돌려줌 둘씩 {길: {짝: (힘, 벌어진 각, 점, 흔드는 팔 각)}}"""
    out, B = ({}, {}), nip_bodies(e)
    for nm, ps, tr, dirs in pinch_paths():
        P_, t, memo = [{**{k: (v[0] * DEG, v[1]) for k, v in pose(s).items()}, "fix": (0.0, (0.0, 0.0))} for s in ps], np.array(tr), {}
        for o, kw in zip(out, ({}, dict(fing=10.0, squeeze=7.5))):
            q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=step, cyclic=False, dirs=dirs, first=False, open_max=180.0, memo=memo, **kw)      # noqa: B023
            o[nm] = {k: (v["F"], v["ang"], v["pt"], ps[v["at"][0]][0]) for k, v in q.items()}
    return out


def seat(s, c, r, z0, z1, e=0.0, tol=1.5):
    """실제 입체에서 지름 2r 공(눌린 손가락)이 평면의 그 자리(축이 원점) tol 안 어디엔가, z0~z1 높이의 살에 닿는 높이로 들어앉을 수 있는가. 바깥에서 거기까지 길이 있는지는 안 봄(더 엄함). e: 모든 입체가 둘레로 통통한 양"""
    p, near, win, lay = pose(s), Point(c).buffer(tol), Point(c).buffer(tol + r + 0.5), {}
    zc = sorted({*np.arange(0.01, z1 + 2 * r + 0.75, 0.75).tolist()} | {round(z + d, 3) for z in (Z_BASE, PAD_Z, WZR, FZ0, TZ0, WZ1, AZ0, FEN_T, APZ0, AZB, AZC, CZ0, CZ1) for d in (-0.01, 0.01)})

    def slab_at(z):
        if z not in lay:
            g = [put(_solid_cut(k, i, z, e), *(p[k] if k != "fix" else (0.0, (0.0, 0.0)))) for k in ("fix", "W", "A", "L", "B", "C") for i in range(len(_solids_of(k)))]
            lay[z] = unary_union([q.intersection(win) for q in g if not q.is_empty])
        return lay[z]
    for z in np.arange(max(z0 - r, r) + 0.1, z1 + r, 0.5):                     # 공은 뒤판 앞에
        fat = unary_union([slab_at(q).buffer(math.sqrt(max((r - 0.03) ** 2 - (q - z) ** 2, 0.0)), 8) for q in zc if abs(q - z) < r - 0.03 and not slab_at(q).is_empty])
        if near.difference(fat).area > 1e-3:
            return True
    return False


@lru_cache(None)
def _solids_of(k):
    return {"fix": lambda: [base_asm().translate((-O[0], -O[1], 0.0))], "W": lambda: [wheel_local()], "A": lambda: [carrier_local()], "L": lambda: [link_local()], "B": lambda: [arm_local()], "C": lambda: [pawl_local()]}[k]()


@lru_cache(None)
def _solid_cut(k, i, z, e):
    m = _solids_of(k)[i]
    b = m.bounding_box()
    g = K.D.man_slice(m, float(z)).buffer(0).simplify(0.02) if b[2] <= z <= b[5] else Polygon()
    return g.buffer(e) if e and not g.is_empty else g


def pinch_nose(e=0.0):
    """폴의 발(코와 지붕)과 톱니·받침 팔 사이: 다른 몸이 앞을 덮었다고 봐주지 않고(cover=False) 같은 공통 셈으로 봄. 한도를 넘는 자리는 실제 입체에서 눌린 손가락 굵기의 공이 들어앉을 데가 아예 없을 때만 뺌.
    돌려줌 둘씩(지름 16, 가는 손가락) {길: {짝: (힘, 벌어진 각, 점, 흔드는 팔 각)}}, 그리고 그렇게 뺀 자리의 가장 센 힘 둘"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    B, out, gone = {"폴의 코와 지붕": ("C", fat(foot_plan()), CZ1), "톱니": ("W", fat(made_teeth()), WZ1), "받침 팔의 판": ("A", fat(carrier_plan()), AZC)}, ({}, {}), [0.0, 0.0]
    for nm, ps, tr, dirs in pinch_paths():
        P_, t, memo = [{k: (v[0] * DEG, v[1]) for k, v in pose(s).items()} for s in ps], np.array(tr), {}
        for w, kw in enumerate(({}, dict(fing=10.0, squeeze=7.5))):
            def room(pair, F, back, cen, w=w, ps=ps, r=kw.get("squeeze", SQUEEZE) / 2):
                z = (TZ0, WZ1) if "톱니" in pair else (AZ0, AZC)
                if any(seat(ps[back[i]], cen[i], r, *z, e) for i in sorted(set(np.linspace(0, len(back) - 1, 5).round().astype(int).tolist()))):
                    return True
                gone[w] = max(gone[w], F)
                return False
            q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=0.5, cyclic=False, dirs=dirs, first=False, open_max=180.0, cover=False, memo=memo, room=room, **kw)      # noqa: B023
            out[w][nm] = {k: (v["F"], v["ang"], v["pt"], ps[v["at"][0]][0]) for k, v in q.items()}
    return (*out, gone)


# ═════════════════ 바퀴 속 멈춤 폴(제 무게로 바퀴 테 안쪽의 작은 톱니에 걸려 되돌이를 막음) ═════════════════
# 이 아래 바퀴 속 부품(멈춤 폴, 누름 판)은 거울에 비춘 자리로 셈함: 거울 속에서는 바퀴가 반시계로 돎. 입체로 만들 때 왼쪽과 오른쪽을 바꿈
RIM_IN, HUB_W = 38.0, 20.5                         # 바퀴 테 안쪽, 바퀴 뒤 받침 고리
NN, ND, NLEAN, NZ0 = 120, 0.7, 28.0, 7.7           # 바퀴 테 안쪽의 작은 톱니: 수, 깊이, 가파른 면이 누운 각, 톱니 띠의 뒷면
SP_A = (259.0, 300.0)                             # 멈춤 폴의 굴대, 코가 있는 쪽(바퀴 축에서 본 방향)
SP_R, SP_H, SP_C = 30.2, 3.6, 0.5                 # 멈춤 폴의 둥근 뿌리: 자리, 반지름, 받침 홈과의 틈
SP_Z = (Z_BASE + 0.2, 14.1)                       # 멈춤 폴의 앞뒤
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
    slot = Polygon([o, pol(30, a - 7.0, o), pol(30, a + 9.0, o)]).buffer(2.4 + 0.65).union(unary_union([rot(stop_plan(), q, SP_O) for q in (-1.0, 0.0, 1.5, 3.0, 4.5, 6.0)]).buffer(0.4))
    lip = ring.intersection(Polygon([(0, 0), pol(60, 250.0), pol(60, 265.0), pol(60, 280.0)])).difference(circ(24.0))       # 아래 입술: 바퀴를 씌우기 전에 멈춤 폴의 코가 3도쯤만 처지게 받침
    swept = unary_union([affinity.rotate(stop_plan(), q, origin=SP_O) for q in (-2.2, -1.5, -0.7, 0.0, 3.0, 6.0)]).buffer(0.25)
    lip = lip.difference(swept).difference(Polygon([SP_O, pol(60, a - 3.0, SP_O), pol(60, 80.0, SP_O), pol(60, 170.0, SP_O)]))
    return big(g.difference(slot).union(lip).difference(circ(SP_H + SP_C, o, 64)).buffer(-0.5, 16).buffer(0.5, 16))

# ═════════════════ 누름 판(휘는 판) ═════════════════
LEAF_R, LEAF_T, LEAF_H, LEAF_F = 34.8, 2.4, 10.2, 7.3      # 자리, 두께, 높이, 머리가 테에 닿는 높이
LEAF_A = (60.0, 185.0)                            # 뿌리, 끝(바퀴 축에서 본 방향)
LEAF_D = 1.95                                     # 끼웠을 때 휘는 양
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

# ═════════════════ 입체 ═════════════════
P_BORE, P_BORE2, H_BORE, C_BORE = PB_R - 2 * WALL, 5.0, 1.8, 3.3     # 기둥, 기둥의 앞쪽(가로 꼬치 구멍 둘레를 두껍게), 손잡이, 폴 핀의 속 구멍
L_BORE = 2.1                                          # 연결 막대 핀의 속 구멍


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


def post_sk(s):
    """나란한 두 기둥 꼬치 가운데 하나(s: 위 왼쪽 1, 아래 오른쪽 -1)"""
    return cross_sk(ZX_B, XA, pol(XW, XA + 90.0 * s, O), SK_X)


def mirror(m):
    return m.mirror((1.0, 0.0, 0.0))


@lru_cache(None)
def base_core():
    """받침판(축이 원점, 누름 판은 뺌)"""
    m = K.prism(big(base_plan().difference(flip(leaf_cut())).buffer(-1.5).buffer(1.5)), 0.0, Z_BASE) + K.prism(pad_plan().intersection(base_plan()).difference(circ(RR + 1.0).difference(circ(RIM_IN - ND - 1.0))).difference(circ(HUB_W + 1.0)).difference(flip(leaf_cut())), Z_BASE - 0.01, PAD_Z) + K.prism(fence_plan(), Z_BASE - 0.01, FEN_T)
    for g in block_plans():
        m = m + K.prism(g, Z_BASE - 0.01, BLK_T)
    m = m + _cyl(PW_R, Z_BASE - 0.01, Z_SH) + _cone(PW_R + 0.15, PW_R, Z_BASE - 0.01, Z_BASE + 0.15) + _cyl(PB_R, Z_SH - 0.01, ZX_B + POST_UP) + K.prism(flip(cup_plan()), Z_BASE - 0.01, SP_Z[1] - 0.3)
    m = m - _cyl(P_BORE, 1.6, Z_PB) - _cone(P_BORE, P_BORE2, Z_PB - 0.01, Z_PB + P_BORE - P_BORE2) - _cyl(P_BORE2, Z_PB, 90.0) - cross_hole(ZX_B, XA, pol(XW, XA + 90.0)) - cross_hole(ZX_B, XA, pol(XW, XA - 90.0))
    for h in H_B:                                                             # 꼬치 둘레는 꼬치 끝과 같은 높이로 돋워 튀어나온 것이 없게
        x, y = K.hole(h)
        if math.hypot(x - O[0], y - O[1]) > RT + 6.5:                         # 바퀴 뒤에 숨는 꼬치는 그대로 둠
            m = m + K.prism(circ(6.0, (x - O[0], y - O[1])).intersection(base_plan()), Z_BASE - 0.01, SK_BACK + SK_AN)
        m = m - _cyl(K.FIT_D / 2, -1.0, 90.0, x - O[0], y - O[1], 32)
    return m


@lru_cache(None)
def base_asm(bent=True):
    return tidy((base_core() + mirror(leaf_solid(bent))).translate((*O, 0.0)))


@lru_cache(None)
def wheel_local():
    m = K.prism(made_teeth().difference(circ(RIM_IN)), TZ0, WZ1) + K.prism(circ(RR, n=256).difference(circ(RIM_IN)), WZR, TZ0 + 0.01) + _cyl(RIM_IN + 0.5, WZ1 - WEB_T, WZ1) + _cyl(HUB_W, WZ0, WZ1)
    m = m + mirror(K.prism(circ(RIM_IN + 0.5, n=256).difference(notch_void()), NZ0, WZ1 - WEB_T + 0.01))
    return tidy(m - _cyl(PW_R + CLR, 0.0, 40.0))


@lru_cache(None)
def link_slot():
    """연결 막대가 눕는 홈. 오른쪽에 2 mm 보다 얇게 남는 살은 함께 틈"""
    g = link_sweep().buffer(0.5)
    rest = carrier_plan().difference(g)
    thin = rest.difference(rest.buffer(-1.1).buffer(1.12)).intersection(box(15.0, 5.0, 30.0, 60.0))
    g = unary_union([g, *(q.buffer(0.1) for q in getattr(thin, "geoms", [thin]) if q.area > 2.0)]).buffer(-0.3).buffer(0.3)
    left = carrier_plan().difference(g)                                       # 홈 옆에 따로 떨어져 남는 자잘한 기둥도 틈
    return unary_union([g, *(q.buffer(0.1) for q in getattr(left, "geoms", [left]) if q.area < 25.0)])


@lru_cache(None)
def carrier_local():
    g, sw = carrier_plan(), arm_sweep().buffer(1.2)
    m = K.prism(g, AZ0, AZC) + K.prism(ballast_plan(), AZ0, AZT)
    m = m - K.prism(sw, AZB, 60.0) - K.prism(counter_sweep(), AZP, 60.0) - K.prism(link_slot(), LZ0 - 0.2, 60.0)
    m = m + K.prism(crown_plan(), AZ0, AZT)
    for h in horn_plans():
        m = m + K.prism(h, AZ0, AZN)
    m = m + _cyl(13.5, AZ0, AZH) + _cyl(PC_R, AZC - 0.01, ZX_P + POST_UP, *CP) - _cyl(C_BORE, AZ0 + 2.4, 90.0, *CP)
    return tidy(m - _cyl(PW_R + CLR, 0.0, 90.0) - cross_hole(ZX_P, 90.0, CP, 30.0))


@lru_cache(None)
def arm_local():
    m = K.prism(arm_plan(), BZ0, BZ1) + _cyl(HUB_T, BZ1 - 0.01, BZF - 1.2) + _cone(HUB_T, HUB_T - 1.2, BZF - 1.21, BZF) + _cyl(R_FR, BZF - 0.01, BZH) + _cyl(KN, BZ1 - 0.01, HTOP, RH)
    return tidy(m - _cyl(PB_R + CLR, 0.0, 90.0) - _cyl(H_BORE, BZ0 + 2.4, 90.0, RH) - _cyl(PL_R + CLR, 0.0, 90.0, RB))


@lru_cache(None)
def pawl_local():
    ap = to_c(_foot_zone(APR_R, FOOT_R[1])).buffer(-1.0).buffer(1.0)
    m = K.prism(pawl_front(), CZ0, CZ1) + K.prism(ap, APZ0, CZ0 + 0.01) - K.prism(window_plan(), 0.0, 90.0) + K.prism(foot_plan(), FZ0, CZ0 + 0.01) + K.prism(counter_plan(), CZB, CZ1)
    a, b = [to_c(Point(pol(r, FOOT_A))).coords[0] for r in (40.0, 55.0)]     # 발의 아래 모서리: 손잡이를 쥔 손가락에서 멀어지게 앞면을 45도로 깎음
    n = math.dist(a, b)
    u = (-(b[1] - a[1]) / n, (b[0] - a[0]) / n)
    if u[0] * -a[0] + u[1] * -a[1] < 0:
        u = (-u[0], -u[1])
    m = m.trim_by_plane((u[0], u[1], -1.0), (u[0] * a[0] + u[1] * a[1] - (CZ1 - FOOT_CH)) / math.sqrt(2))
    return tidy(m - _cyl(PC_R + CLR, 0.0, 90.0) - _cyl(PL_R + CLR, 0.0, 90.0, TAIL))


@lru_cache(None)
def link_local():
    m = K.prism(link_plan(), LZ0, LZ1)
    for x in (0.0, LINK):
        m = m + _cyl(PL_R - 0.02, LZ1 - 0.01, LZP, x) - _cyl(L_BORE, LZ0 + 1.6, 90.0, x, 0.0, 24)
    return tidy(m)


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T)), "기둥 꼬치": post_sk(1) + post_sk(-1)}
    st.update({f"받침판 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


def stop_at(rho):
    """멈춤 폴(조립 좌표): 제 무게로 바퀴 테 안쪽에 얹힌 자세"""
    return mirror(stop_local().translate((-SP_O[0], -SP_O[1], 0.0)).rotate((0.0, 0.0, stop_ang(round(-rho, 4)))).translate((*SP_O, 0.0))).translate((*O, 0.0))


def movers(s):
    p = {k: (a, (c[0] + O[0], c[1] + O[1])) for k, (a, c) in pose(s).items()}
    return {"바퀴": _place(wheel_local(), *p["W"]), "멈춤 폴": stop_at(s[3]), "받침 팔": _place(carrier_local(), *p["A"]), "연결 막대": _place(link_local(), *p["L"]), "흔드는 팔": _place(arm_local(), *p["B"]),
            "폴": _place(pawl_local(), *p["C"]), "폴 핀 꼬치": _place(cross_sk(ZX_P, 90.0, CP, SK_P), *p["A"])}


def all_solids(s):
    return {**statics(), **movers(s)}


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
R_J, R_B, R_P, R_L = PW_R + CLR, PB_R + CLR, PC_R + CLR, PL_R + CLR   # 구멍 반지름: 바퀴·받침 팔, 흔드는 팔, 폴, 연결 막대 핀
RHO, G_ACC = 1.24e-3, 9.81e-3
FILL = 0.15


@lru_cache(None)
def masses(solid=False):
    """부품마다 (무게 g, 무게 중심). solid: 속이 꽉 찬 것으로, 아니면 벽 4겹과 위아래 껍데기에 속 15퍼센트로(0.4 mm 마다 잘라 셈)"""
    out = {}
    for nm, f in (("바퀴", wheel_local), ("받침 팔", carrier_local), ("흔드는 팔", arm_local), ("폴", pawl_local), ("연결 막대", link_local)):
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


def _wt(nm, key, s, solid):
    """그 자세에서 부품 무게(뉴턴)와 무게 중심의 자리"""
    w, c = masses(solid)[nm]
    a, o = pose(s)[key]
    return w * G_ACC, put(Point(c[0], c[1]), a, o).coords[0]


def hold_rows(solid=False):
    """헛도는 동안(받침 팔은 두 끝에 서 있음) 받침 팔을 가운데 쪽으로 끄는 것과 그 자리에 붙드는 것: [(끝, 무게가 멈춤 쪽으로 미는 돌림힘, 마찰 1 일 때 끄는 돌림힘, 마찰 1 일 때 붙드는 돌림힘)]"""
    out, h = [], 0.05
    for al, end in ((AL[1], 1.0), (AL[0], -1.0)):                             # 위 끝에서는 반시계, 아래 끝에서는 시계 쪽이 멈춤 쪽
        for d in DS[1:-1]:
            s, s2 = (al + d, al, sigma(d), 0.0), (al + d + h, al, sigma(d + h), 0.0)
            (wa, ca), (wc, cc), (wl, cl) = _wt("받침 팔", "A", s, solid), _wt("폴", "C", s, solid), _wt("연결 막대", "L", s, solid)
            up = (wc * (_wt("폴", "C", s2, solid)[1][1] - cc[1]) + wl * (_wt("연결 막대", "L", s2, solid)[1][1] - cl[1])) / (h * DEG)      # 흔드는 팔이 폴을 드는 돌림힘
            net = up - wa * ca[0] - wc * cc[0] - wl * cl[0]                   # 받침 팔·폴·연결 막대가 함께 축 둘레로 받는 돌림힘(반시계 +)
            p, q = pose(s), pose(s2)
            sg, li = (sigma(d + h) - sigma(d)) / h, (q["L"][0] - p["L"][0]) / h
            u, tail, cp = pol(1.0, p["L"][0]), pol(TAIL, p["C"][0], p["C"][1]), p["C"][1]
            F = wc * (cc[0] - cp[0]) / _x((tail[0] - cp[0], tail[1] - cp[1]), u)
            Np = math.hypot(F * u[0], F * u[1] - wc)
            drag = Np * R_P * abs(sg) + R_L * (F * abs(sg - li) + (F + wl) * abs(1 - li))
            tip = (wa * (masses(solid)["받침 팔"][1][2] - (AZ0 + AZH) / 2) + wc * (masses(solid)["폴"][1][2] - (AZ0 + AZH) / 2)) / (DISC + 13.5)      # 앞으로 숙으며 아래쪽은 바퀴 앞면, 위쪽은 흔드는 팔의 통 뒷면에 기대는 힘
            out.append((al, net * end, drag + max(tip, 0.0) * 13.5, (wa + Np) * R_J))
    return out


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


def leaf_n(mu, weak, cw):
    """누름 판이 바퀴 테를 미는 힘. weak: 무른 플라스틱, 얇게 뽑힘, 자리가 어긋나 덜 휨, 30퍼센트 늘어짐이 모두 겹친 때. cw: 바퀴가 거꾸로 돌려 할 때(거울 속에서는 시계 방향)"""
    t, d = LEAF_TOL
    s = mu if cw else -mu
    return float(leaf_state(E_LO, s, LEAF_T - t, LEAF_D * (1 - CREEP) - d)[0] if weak else leaf_state(E_HI, s, LEAF_T + t, LEAF_D + d)[0])


def brake(mu, weak, cw):
    """누름 판이 바퀴를 붙잡는 돌림힘: 테 마찰, 그 힘이 굴대에서 만드는 마찰(n206 과 같음), 바퀴 무게가 누르는 축 마찰(약하게 볼 때는 속을 덜 채우므로 절반만)"""
    return mu * (leaf_n(mu, weak, cw) * (RIM_IN + R_J) + (0.5 if weak else 1.0) * masses(True)["바퀴"][0] * G_ACC * R_J)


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


def web_plate(F, t):
    """바퀴 앞판: 안쪽은 통에, 바깥쪽은 두꺼운 테에 붙은 고리판. 테의 한 곳을 앞으로 F 로 당길 때(테가 통에 대해 기울며 밀림) 안쪽 가장자리의 응력"""
    a, b = RIM_IN, HUB_W
    L = a - b
    m, v = 6 * a / L ** 2 - 2 / L, 12 * a / L ** 3 - 6 / L ** 2               # 기운 각 1 에 안쪽 가장자리의 굽힘과 전단(너비 1 의 띠)
    top = F * RT / (math.pi * b * (v * b + m)) * m + F / (2 * math.pi * b) * L / 2
    return 6 * top / t ** 2


# ── 손잡이로 팔을 흔들기 ──
FING_L, FING_NEED = 15.0, 13.2                        # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
Z_H = HTOP - FING_L / 2                               # 손가락이 미는 높이
SLANT = {"곧게": (0.0, 0.0), "위로 15도": (15.0, 0.0), "아래로 15도": (-15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}
SPREAD = math.asin(XW / R_FR) / DEG                   # 두 기둥 꼬치가 팔의 통에 닿는 자리가 가운데에서 벌어진 각
F_NOSE = (43.8, 47.0)                                 # 코의 미는 면이 톱니 옆면에 닿는 두 끝(바퀴 축에서)


def arm_fric(z, side, fwd, e=0.0):
    """손 힘 1 이 흔드는 팔의 축에서 만드는 마찰 팔의 합(마찰 1 에)과 돌리는 팔. 손잡이가 앞으로 나와 팔이 비틀려 기우는 것(멈춤 턱의 앞 모서리를 받침으로)과 앞뒤로 비스듬한 힘은 통 뒷면(기둥의 턱, 반지름 PW_R)과 앞 꼬치가 짝으로 버팀. 흔드는 동안 꼬치와 팔이 이루는 각이 바뀌므로 가장 나쁜 각으로"""
    c, s, best = math.cos(fwd * DEG), abs(math.sin(fwd * DEG)), 0.0
    for b in np.linspace(*BE, 15):
        q = [(XA - b + s * SPREAD) * DEG for s in (1, -1)]
        dy, dx = PW_R + R_FR * max(abs(math.sin(v)) for v in q), PW_R + R_FR * max(abs(math.cos(v)) for v in q)
        best = max(best, c * (R_B + e) + c * (z - AZN) / dy * (PW_R + R_FR) + s * ((RH + PW_R) / dx * R_FR + abs((RH + PW_R) / dx - 1) * PW_R))
    return best, RH * c * math.cos(side * DEG)


@lru_cache(None)
def push_rows():
    """폴이 톱니를 미는 자세(세 동작이 한 덩이로 돎)에서 닿는 자리마다: (톱니를 1 로 밀 때 바퀴를 돌리는 팔, 코를 들어 올리려는 팔(폴 핀 둘레), 코를 따라 바깥쪽 마찰이 드는 팔, 연결 막대의 팔(폴 핀 둘레), 연결 막대의 팔(축 둘레))"""
    a, b = np.array(pol(RR, TOOTH + HALF_R)), np.array(pol(RT, TOOTH + HALF_T))
    u = (b - a) / np.hypot(*(b - a))
    n = np.array([u[1], -u[0]])                                               # 톱니를 시계 쪽으로 미는 방향
    (p, _), t, out = rel_link(D_LO), pol(TAIL, 0.0, CP), []
    q = np.array(t) - np.array(p)
    q = q / np.hypot(*q)
    for r in F_NOSE:
        c = a + u * (r - RR)
        w = c - np.array(CP)
        out.append((-_x(c, n), -_x(w, n), _x(w, u), _x((TAIL, 0.0), q), _x(p, q)))
    return tuple(out)


def horn_share(mu):
    """미는 동안 팔이 받침 팔의 아래 턱을 누르는 몫(0 보다 크면 폴이 스스로 안 들림). mu: 톱니가 코를 바깥으로 끌 때의 마찰"""
    return min(1.0 - (l + mu * f) / lc * lo / w for w, l, f, lc, lo in push_rows())


def pawl_force(hand=HOLD, hold=HOLD, brake_=0.0):
    """폴이 톱니를 미는 가장 큰 힘: 손잡이를 hand 로 밀고 바퀴 이끝을 hold 로 붙잡음"""
    return min(hand * RH, hold * RT + brake_) / min(r[0] for r in push_rows())


@lru_cache(None)
def hand_need(mu, z, side=0.0, fwd=0.0, load=1.0, e=0.0):
    """바퀴 이끝에 load 뉴턴 짐(되돌리는 쪽)을 단 채 천천히 흔드는 손 힘의 가장 큰 값: (끄는 동안, 폴을 들고 되돌아가는 동안)"""
    f, arm = arm_fric(z, side, fwd, e)
    if arm <= mu * f:
        return float("inf"), float("inf")
    w = {k: v[0] * G_ACC for k, v in masses(True).items()}
    tw = brake(mu, False, False) + stop_drag(mu) + load * (RT + mu * R_J)
    rn = min(r[0] for r in push_rows())
    N = tw / rn
    own = mu * (R_B * w["흔드는 팔"] + R_J * (w["받침 팔"] + w["폴"] + w["연결 막대"]))
    tilt = mu * N * ((AZT + AZ0) / 2 - (TZ0 + WZ1) / 2) / (DISC + 13.5) * (DISC + 13.5)      # 코가 받침 팔보다 뒤에서 미는 만큼 받침 팔이 기울며 두 면에 기댐
    turn = 0.0
    for s0, s1 in zip(cycle()[::5], cycle()[5::5]):
        db = (s1[0] - s0[0]) * DEG
        if abs(db) < 1e-9:
            continue
        rise = sum(m * G_ACC * (put(Point(cc[:2]), *pose(s1)[k]).y - put(Point(cc[:2]), *pose(s0)[k]).y) for (m, cc), k in ((masses(True)["받침 팔"], "A"), (masses(True)["흔드는 팔"], "B"), (masses(True)["폴"], "C"), (masses(True)["연결 막대"], "L")))
        turn = max(turn, rise / abs(db))
    lift = (load * RT + brake(mu, False, True)) / rn * mu * 48.0 / TAIL * RB  # 짐이 걸린 톱니와 코 사이의 마찰을 이기고 코를 뺌
    pins = mu * (R_P + 2 * R_L + R_L) * (N + w["폴"] + w["연결 막대"])
    go = tw + mu * (2 * R_J * N + R_J * N) + tilt + own + turn
    back = lift + pins + own + turn
    return go / (arm - mu * f), back / (arm - mu * f)


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰: 손잡이(쥔 높이와 비스듬한 쪽마다)"""
    out = {}
    for e in (-0.3, 0.0, 0.3):
        for zn, z in (("손잡이 가운데", Z_H), ("손잡이 끝", HTOP)):
            for sn, (a, b) in SLANT.items():
                f, arm = arm_fric(z, a, b, e)
                out[zn + " " + sn] = min(out.get(zn + " " + sn, 99.0), arm / f)
    return out


# ═════════════════ 뽑기 오차 ═════════════════
def _rob(part, of=2):
    """모든 윤곽이 한쪽으로 e 통통하고 축 사이가 d 어긋난 채(굴대 틈까지 여덟 쪽), 연결 막대가 0.3 길거나 짧고, 되돌아갈 때 바퀴가 가만히 있거나 멈춤 폴까지 거꾸로 구르고, 아래 끝에서 바퀴가 제 힘으로 더 돌아도: [(e, 축이 밀린 양, 한 왕복에 돈 각의 최소, 최대)]"""
    out = []
    for e, d in ((0.3, 0.3), (-0.3, 0.3), (0.2, 0.3), (-0.2, 0.3), (0.0, 0.3), (0.3, 0.0), (-0.3, 0.0))[part::of]:
        r, got = d + 2 * CLR - 2 * min(e, 0.0), []
        for i, dl, roll, dr in itertools.product(range(8), (-0.3, 0.3), (0.0, stop_roll(e)), (False, True)):
            try:
                c = cycle.__wrapped__(e, pol(r, 45.0 * i), dl, roll, NS, 2, dr)
                got.append(c[NS - 1][3] - c[3 * NS - 1][3])                      # 맨 아래에서 다음 맨 아래까지
            except RuntimeError:
                got.append(0.0)
        out.append((e, d, min(got), max(got)))
    return out


def rob_0():
    return _rob(0)


def rob_1():
    return _rob(1)


# ═════════════════ 빠르게 흔들 때(시간 흉내) ═════════════════
@lru_cache(None)
def gullet(e=0.0):
    """폴이 앉은 각마다, 받침 팔에서 본 바퀴가 코에 안 겹치고 놓일 수 있는 범위(이골 한 칸): ([헛돎 각], [시계 쪽 끝], [반시계 쪽 끝], 코가 이끝 위로 다 빠지는 헛돎 각)"""
    ds, lo, hi, free = np.linspace(D_LO, D_HI, 160), [], [], D_HI
    for d in ds:
        sg, x = sigma(d), TOOTH
        if c_hit(0.0, sg, x, e):
            x -= 0.35
        a, b = x, x
        while a > x - PIT and not c_hit(0.0, sg, a - 0.02, e):
            a -= 0.02
        while b < x + PIT and not c_hit(0.0, sg, b + 0.02, e):
            b += 0.02
        lo.append(a)
        hi.append(b)
        if b - a > PIT and free == D_HI:
            free = float(d)
    return ds, np.array(lo), np.array(hi), free


def inertia(nm):
    """축 둘레로 도는 관성(g 제곱 mm)"""
    t = K.to_mesh({"바퀴": wheel_local, "받침 팔": carrier_local, "폴": pawl_local}[nm]())
    t.density = RHO
    c = (t.center_mass[0] + (CP[0] if nm == "폴" else 0.0), t.center_mass[1] + (CP[1] if nm == "폴" else 0.0))
    return float(t.moment_inertia[2, 2] + t.mass * (c[0] ** 2 + c[1] ** 2))


def fast_sim(rps, mu, slam, solid, n=5, dt=2e-5, e=0.0, bounce=0.4, log=None):
    """흔드는 팔을 1초에 rps 번 왕복(slam: 고른 빠르기로 가다 끝에서 갑자기 되돌아옴). 받침 팔과 바퀴는 저마다 제 관성으로 움직이고, 두 팔의 턱·받침 팔의 턱·코와 톱니·멈춤 폴의 닿음을 되튀는 용수철로 풂. 돌려줌: 왕복마다 바퀴가 돈 각"""
    d0, d1, a0, a1 = ends(e)
    b0, b1 = a0 + d0, a1 + d1
    ds, lo, hi, free = gullet(e)
    lo, hi = lo.tolist(), hi.tolist()
    ns, sc = len(ds) - 1, (len(ds) - 1) / (D_HI - D_LO)
    k = 1.0 if solid else 0.55                                                # 속을 덜 채우면 관성도 줄어듦
    Ia, Iw = (inertia("받침 팔") + inertia("폴")) * k * 1e-6, inertia("바퀴") * k * 1e-6      # 1 g 제곱 mm = 1e-6 뉴턴밀리미터 초 제곱
    rows = hold_rows(solid)
    lean = {en: min(r[1] for r in rows if r[0] == en) for en in AL}
    fa = mu * min(r[3] for r in rows)
    drag_ = mu * max(r[2] for r in rows)
    tb = brake(mu, True, False)                                               # 누름 판이 가장 약할 때
    N, step_ = int(round(1.0 / rps / dt)), 360.0 / NN
    mid, amp = (b0 + b1) / 2, (b1 - b0) / 2
    al, rho, va, vw, marks, top = b1 - d1, TOOTH + b1 - d1 - 2.0, 0.0, 0.0, [], None
    kp = 9e4                                                                  # 닿은 곳의 단단함(뉴턴밀리미터 / 라디안)
    play = max(SP_C - 2 * e, 0.0) / (RIM_IN - ND) / DEG
    low = rho                                                                 # 바퀴가 가장 멀리 간 자리
    for i in range(1, n * N + 1):
        ph = i / N % 1.0
        b = b1 - 2 * amp * (1 - abs(1 - 2 * ph)) if slam else mid + amp * math.cos(2 * math.pi * ph)
        vb = (-1.0 if ph < 0.5 else 1.0) * 4 * amp * rps * DEG if slam else -amp * DEG * 2 * math.pi * rps * math.sin(2 * math.pi * ph)
        d = b - al
        ta = tw = 0.0

        def spring(pen, v):                                                   # 파고든 각(도)과 파고드는 빠르기: 되튈 때는 약하게
            return kp * pen * DEG * (1.0 if v > 0 else bounce * bounce)
        if d < d0:                                                            # 팔이 아래 턱을 시계 쪽으로 밂
            ta -= spring(d0 - d, va - vb)
        elif d > d1:
            ta += spring(d - d1, vb - va)
        if al > a1:
            ta -= spring(al - a1, va)
        elif al < a0:
            ta += spring(a0 - al, -va)
        if d < free:                                                          # 코가 이골 안에 있음
            f = min(max((d - D_LO) * sc, 0.0), ns - 1e-6)
            j = int(f)
            f -= j
            x = rho - al
            m = round((x - TOOTH) / PIT) * PIT
            a_, b_ = lo[j] + (lo[j + 1] - lo[j]) * f + m, hi[j] + (hi[j + 1] - hi[j]) * f + m
            if x > b_:
                g = spring(x - b_, vw - va)
                s = (hi[j + 1] - hi[j]) * sc                                  # 코의 비탈: 바퀴가 미는 힘이 폴을 통해 받침 팔에도 걸림
                tw -= g
                ta += g * (1.0 - s)
            elif x < a_:
                g = spring(a_ - x, va - vw)
                s = (lo[j + 1] - lo[j]) * sc
                tw += g
                ta -= g * (1.0 - s)
        stop = math.ceil((low - 1e-9) / step_) * step_ + play if top is None else top      # 멈춤 폴이 걸린 톱니
        if rho < low:
            low, top = rho, None
        elif top is None:
            top = stop
        if top is not None and rho > top:
            tw -= spring(rho - top, vw)
        ta += lean[AL[1]] if al > 0 else -lean[AL[0]]                         # 무게가 가까운 끝 쪽으로 밂
        ta += drag_ * (1 if vb > va else -1)
        w = va + ta / Ia * dt
        fr = fa / Ia * dt
        va = w - fr if w > fr else (w + fr if w < -fr else 0.0)
        w = vw + tw / Iw * dt
        fr = tb / Iw * dt
        vw = w - fr if w > fr else (w + fr if w < -fr else 0.0)
        al += va * dt / DEG
        rho += vw * dt / DEG
        if log is not None and i % (N // 40) == 0:
            log.append((i / N, b, al, d, rho))
        if i % N == N // 2:
            marks.append(rho - al)                                            # 아래 끝에서 받침 팔에 대해 잰 자리(코가 앉은 이골)
    return [a - b_ for a, b_ in zip(marks, marks[1:])], [round((a - TOOTH) / PIT, 2) for a in marks]


def fast_table():
    return {(mu, sl, so): fast_sim(2.0, mu, sl, so)[0] for mu in (0.2, 0.5, 0.77) for sl in (False, True) for so in (False, True)}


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


@lru_cache(None)
def link_lift(F=HOLD):
    """손톱이 연결 막대의 옆 모서리 뒤에 걸려 F 로 앞으로 당길 때: 막대는 앞을 덮은 흔드는 팔과 폴의 뒷면 가장자리에 걸려 버팀. 드러난 구간의 가운데를 당기고(가장 나쁜 자리), 폭의 반만큼 비트는 것도 더함. 돌려줌 (응력, 두 가장자리 사이)"""
    span = 0.0
    for d in DS:
        c, a = rel_link(d)
        q = put(link_plan(), a, c).difference(put(arm_plan(), d, (0.0, 0.0))).difference(put(pawl_front(), sigma(d), CP))
        q = max(getattr(q, "geoms", [q]), key=lambda v: v.area)
        x = rot(affinity.translate(q, -c[0], -c[1]), -a).bounds
        span = max(span, x[2] - x[0])
    t = LZ1 - LZ0
    tau = F * LW / 2 / (2 * (LW - WALL) * (t - SKIN) * SKIN)
    return math.sqrt((F * span / 4 / slab(LW, t)) ** 2 + 3 * tau ** 2), span


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    fp = pawl_force(brake_=max(brake(m, False, False) for m in (0.2, 0.3, 0.5)))
    a, b, c0 = np.array(pol(RR, HALF_R)), np.array(pol(RT, HALF_T)), 0.35 * RR + 0.65 * RT      # 톱니의 반시계 쪽 옆면(폴이 미는 면)과 닿는 자리(바깥쪽으로 치우쳐)
    u = (b - a) / np.hypot(*(b - a))
    n, pt = np.array([u[1], -u[0]]), a + u * (c0 - RR)
    n = n if n[1] < 0 else -n
    nz = WZ1 - TZ0
    tooth = _fem(made_teeth().intersection(box(RR - 3.0, -8.0, 60.0, 8.0)), lambda x, y: x < RR - 2.2, tuple(pt + n * 0.2), tuple(n * fp), nz)
    ns = rot(affinity.translate(foot_plan(), *CP), -TOOTH).intersection(box(40.0, -4.0, 54.0, 16.0))
    nose = _fem(ns, lambda x, y: x > 53.2, tuple(pt - n * 0.2), tuple(-n * fp), nz)
    dp, db = drilled(PC_R, C_BORE), drilled(PB_R, P_BORE2, XW)
    # 앞으로 당기기: 손잡이(축에서 RH), 폴의 발 끝, 바퀴 테, 받침 팔의 머리와 턱
    q = [min(abs(XA - g + s * SPREAD) for s in (1, -1)) * DEG for g in np.linspace(*BE, 15)]      # 두 꼬치 가운데 가까운 하나가 다 받는 것으로 셈
    arm_ = math.sqrt((R_FR + 0.15) ** 2 - XW ** 2) - math.sqrt((PB_R - 0.15) ** 2 - XW ** 2)      # 기둥 밖으로 나온 꼬치의 굽힘 팔(입술의 맨 바깥 가장자리에 닿고, 입술은 0.15 크고 기둥은 0.15 가늘게 뽑힌 것으로)
    sf = max(HOLD * (ARM_L + PW_R) / (PW_R + R_FR * abs(math.cos(v))) for v in q)      # 기둥 꼬치가 받는 힘
    tail, tipc = COUNTER[0], max(math.hypot(*p) for p in shapely.get_coordinates(pawl_front()) if p[0] > 0)
    pn = HOLD * (tipc + tail) / tail                                          # 폴 발을 앞으로 당기면 둥근 꼬리가 받침 팔에 기대고 핀 꼬치가 버팀
    hp, ph = horn_plans(), HOLD * RH / RAB[0]
    root = lambda g, d: zmod_axis(rot(g.difference(g.buffer(-WALL)), -d), 0.0)      # noqa: E731
    bl = block_plans()
    # 폴을 50 뉴턴으로 비틀어 들고 흔드는 팔을 붙들 때: 연결 막대
    fl = HOLD * tipc / (min(abs(_x(pol(TAIL, sigma(d)), pol(1.0, rel_link(d)[1]))) for d in DS))
    pl = tube(PL_R, L_BORE) if PL_R - L_BORE > 2 * WALL + 1e-6 else _wmod(2 * PL_R, 2 * L_BORE)
    la, lb = (max(BZ0, LZ1) + LZP) / 2 - LZ1, (CZ0 + LZP) / 2 - LZ1
    # 바퀴를 거꾸로 50 뉴턴으로 비틀 때: 작은 톱니가 멈춤 폴의 코를 미는 힘
    fb, sb = HOLD * RT / (RIM_IN - ND), SP_Z[1] - SP_CH[1] - max(NZ0, SP_Z[0])
    rim_ = circ(RR, n=256).difference(notch_void()).intersection(box(28, -7, 43, 7))
    fd = (math.sin(NLEAN * DEG) * fb, math.cos(NLEAN * DEG) * fb)
    notch = _fem(rim_, lambda x, y: x > RR - 0.3, (RIM_IN - ND * 0.5, ND * 0.5 * math.tan(NLEAN * DEG) + 0.1), fd, sb, 0.05)
    sp = rot(stop_plan(), -SP_A[1])
    tip = _fem(sp.intersection(box(20, -9.0, 40, 9)), lambda x, y: y < -8.6, (RIM_IN - ND * 0.6, ND * 0.6 * math.tan(NLEAN * DEG) - 0.1), (-fd[0], -fd[1]), sb)
    ga, Ls = stop_line()
    cw = zmod_axis(cup_plan(), 90.0)
    hold_z = (TZ0 + WZ1) / 2
    # 멈춤에 닿은 채 손잡이를 50 뉴턴으로: 기둥은 손 힘과 턱이 되미는 힘을 함께 받음(두 끝, 턱의 둘레를 따라 가장 나쁜 자리)
    mst = max(math.hypot(HOLD * (Z_H - Z_BASE) + ps * math.cos(v * DEG), ps * math.sin(v * DEG)) for ps in [HOLD * RH / R_BLK * (BLK_T - Z_BASE)] for v in [*(BE[1] - a + 180.0 for a in range(130, 154)), *(BE[0] - a + 180.0 for a in range(-48, -24))])
    return [
        ("손잡이 뿌리(옆으로)", kt * HOLD * (Z_H - BZ1) / tube(KN, H_BORE), LIM_X),
        ("흔드는 팔 끝을 앞으로 당김", plate_rows(arm_local(), 0.0, HUB_B, RH - KN - 1.0, ARM_L)[0], LIM_P),
        ("흔드는 팔의 비틀림(전단을 당김으로 고침)", math.sqrt(3) * HOLD * (Z_H - (BZ0 + BZ1) / 2) / (2 * (2 * HB - WALL) * (BZ1 - BZ0 - SKIN) * SKIN), LIM_P),
        ("흔드는 팔이 받침 팔의 턱에 닿은 채 옆으로", kt * HOLD * (RH - RAB[0]) / slab(BZ1 - BZ0, 2 * HB, SKIN, WALL), LIM_P),
        ("받침 팔의 위 턱 뿌리", kt * ph * (AZN - AZB) / root(hp[0], D_HI), LIM_X),
        ("받침 팔의 아래 턱 뿌리", kt * ph * (AZN - AZB) / root(hp[1], D_LO), LIM_X),
        ("왼쪽 턱 뿌리(멈춤에 닿은 채 손잡이를 옆으로)", kt * HOLD * RH / R_BLK * (AZC - Z_BASE) / root(bl[0], 136.0), LIM_X),
        ("오른쪽 턱 뿌리(멈춤에 닿은 채 손잡이를 옆으로)", kt * HOLD * RH / R_BLK * (AZC - Z_BASE) / root(bl[1], -36.5), LIM_X),
        ("받침 팔의 머리를 앞으로 당김", plate_rows(carrier_local(), 90.0, 14.0, CP[1] - PC_R, CP[1] + FAN)[0], LIM_P),
        ("받침 팔의 위 턱을 앞으로 당김", plate_rows(carrier_local(), 33.0, 14.0, 40.0, RAB[1])[0], LIM_P),
        ("받침 팔의 아래 턱을 앞으로 당김", plate_rows(carrier_local(), -22.0, 14.0, 40.0, RAB[1])[0], LIM_P),
        ("폴 핀 뿌리(폴이 뒤쪽에서 톱니를 미는 힘)", kt * (fp * 1.4) * (AZC - hold_z) / tube(PC_R, C_BORE), LIM_X),
        ("폴 핀의 가로 꼬치 구멍 자리(폴 발을 앞으로)", pn / dp[1] + pn * PC_R / 2 / dp[0], LIM_X),
        ("폴 핀 꼬치(폴 발을 앞으로)", pn * 1.5 / skw, LIM_SK),
        ("폴의 발을 앞으로 당김", plate_rows(pawl_local(), -22.0, 11.5, tipc - 3.0, tipc)[0], LIM_P),
        ("폴이 톱니를 미는 힘으로 굽음", max(fp * 17.0 / zmod_axis(shell_cut(pawl_local().rotate((0.0, 0.0, 22.0)), x), 0.0) + fp / shell_cut(pawl_local().rotate((0.0, 0.0, 22.0)), x).area for x in np.arange(11.5, 30.0, 2.0)), LIM_P),
        ("폴 코(유한 요소)", nose, LIM_P),
        ("바퀴 톱니(유한 요소)", tooth, LIM_P),
        ("연결 막대의 핀 뿌리(폴을 손으로 비틀어 들 때)", kt * fl * max(la, lb) / pl, LIM_X),
        ("연결 막대(당김)", fl / (2 * WALL * (LZ1 - LZ0)), LIM_P),
        ("연결 막대 가운데를 옆으로", HOLD * LINK / 4 / slab(LZ1 - LZ0, LW, SKIN, WALL), LIM_P),
        ("연결 막대 가운데를 뒤로 누름(0.2 mm 뒤의 홈 바닥이 받침)", 6 * E_HI * 0.2 * (LZ1 - LZ0) / LINK ** 2, LIM_P),
        ("연결 막대 가운데를 앞으로(손톱이 옆 모서리에 걸림)", link_lift()[0], LIM_P),
        ("폴 핀 뿌리(폴을 옆으로)", kt * HOLD * (CZ1 - AZC) / tube(PC_R, C_BORE), LIM_X),
        ("축 기둥 뿌리(손잡이를 옆으로, 바퀴를 붙잡고)", kt * (HOLD * (Z_H - Z_BASE) + HOLD * (hold_z - Z_BASE)) / tube(PW_R, P_BORE), LIM_X),
        ("축 기둥 뿌리(멈춤에 닿은 채 손잡이를 옆으로)", kt * mst / tube(PW_R, P_BORE), LIM_X),
        ("축 기둥의 가는 곳(손잡이를 옆으로)", kt * HOLD * (Z_H - Z_SH) / tube(PB_R, P_BORE), LIM_X),
        ("축 기둥의 가로 꼬치 구멍 자리(손잡이를 앞으로)", sf / db[1] + sf * PB_R / 2 / db[0], LIM_X),
        ("기둥 꼬치(손잡이를 앞으로)", sf * arm_ / skw, LIM_SK),
        ("바퀴 앞판(테를 앞이나 뒤로)", web_plate(HOLD, WEB_T), LIM_P),
        ("바퀴 속 작은 톱니(바퀴를 거꾸로, 유한 요소)", notch, LIM_P),
        ("멈춤 폴의 코(바퀴를 거꾸로, 유한 요소)", tip, LIM_P),
        ("멈춤 폴 몸통(바퀴를 거꾸로)", fb * math.sin(max(ga - NLEAN, 0.0) * DEG) * Ls / slab(SP_Z[1] - SP_Z[0], 2 * SP_H - 1.6, SKIN, WALL) + fb / (2 * WALL * (SP_Z[1] - SP_Z[0])), LIM_P),
        ("멈춤 폴 받침 홈의 뿌리(바퀴를 거꾸로)", kt * fb * (sum(SP_Z) / 2 - Z_BASE + 1.5) / cw, LIM_X),
        ("축 기둥 뿌리(바퀴를 거꾸로)", kt * (HOLD + fb) * (WZ1 - Z_BASE) / tube(PW_R, P_BORE), LIM_X),
        ("누름 판이 늘 휘어 있을 때", max(float(leaf_state(E_HI, s * m, LEAF_T + LEAF_TOL[0], LEAF_D + LEAF_TOL[1])[2]) for s in (1, -1) for m in (0.0, 0.2, 0.3, 0.5)), LIM_R),
    ]


# ═════════════════ 입체로 확인 ═════════════════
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
        p, wh = stop_at(rho), _place(w, rho, O)
        a = max(a, hit(p, wh), hit(p, base))
    for rho in (0.0, 360.0 / NN, 180.0):
        b = min(b, hit(stop_at(rho), _place(w, rho + 0.6, O)))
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


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


def lead_in():
    """바퀴를 누름 판 위로 내릴 때 판 머리 맨 위가 바퀴 테 안쪽보다 안에 있는 양(비탈이 받아 안으로 밀림)"""
    return RIM_IN - ND - max(math.hypot(x, y) for x, y in leaf_plan(False, ND + 0.8 + (LEAF_H - LEAF_F) * 0.9).exterior.coords)


@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in cycle()[::9] + (cycle()[NS - 1], cycle()[-1]) for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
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


ASM = NS + 60                                        # 조립할 때의 자세(폴이 들린 채 되돌아가는 길)
DRAW = 230                                            # 그림의 자세(폴이 톱니를 미는 길)


def _over(part, of=2):
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수, 바퀴를 1.5도 되돌렸을 때 폴이 파고드는 부피의 최솟값(미는 자세만))"""
    c, st = cycle(), statics()
    idx = sorted({*range(0, 2 * NS, 18), 0, NS - 1, NS, 2 * NS - 1})[part::of]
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
                worst, who = v, f"{a}~{b}(손잡이 {c[i][0]:.1f}도)"
        if 0 < i < NS and c[i][3] < c[0][3] - 1.0:                            # 폴이 바퀴를 밀고 있는 자세
            bite = min(bite, hit(m["폴"], _place(wheel_local(), c[i][3] + 1.5, O)))
    return worst, who, len(idx), bite


def over_0():
    return _over(0)


def over_1():
    return _over(1)


@lru_cache(None)
def keep_report():
    """앞으로 당길 때 부품마다 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, out = statics(), {}
    for i in (0, NS // 2, NS - 1, NS + 200):
        d = movers(cycle()[i])
        for nm, oth in (("바퀴", [d["받침 팔"]]), ("받침 팔", [d["흔드는 팔"]]), ("흔드는 팔", [st["기둥 꼬치"]]), ("폴", [d["폴 핀 꼬치"]]), ("연결 막대", [d["폴"], d["흔드는 팔"]]), ("멈춤 폴", [d["바퀴"]])):
            z, v = _first(d[nm], oth)
            a, b = out.get(nm, (0.0, 1e9))
            out[nm] = (max(a, z), min(b, v))
    out["폴 핀 꼬치를 앞으로"] = _first(d["폴 핀 꼬치"], [d["받침 팔"]])
    out["기둥 꼬치를 앞으로"] = _first(st["기둥 꼬치"], [st["받침판"]])
    return out


TILT = {"바퀴": min(2 * CLR / (WZ1 - WZ0), 0.6 / (DISC + PW_R)) / DEG, "받침 팔": min(2 * CLR / (AZH - AZ0), 1.0 / (DISC + PW_R)) / DEG, "흔드는 팔": min(2 * CLR / (BZH - BZ0), 0.4 / (PW_R + R_FR * 0.45)) / DEG}


@lru_cache(None)
def tilt_gaps():
    """바퀴와 두 팔을 틈만큼 여덟 방향으로 기울였을 때 이웃과의 가장 가까운 거리와 짝, 폴이 앞뒤로 노는 끝까지 기울어 뒤로 처지고 바퀴는 앞으로 나올 때 앞 가리개와 바퀴 사이, 코와 톱니가 겹쳐 무는 두께의 최소"""
    st, best, c = dict(statics()), (9e9, ""), cycle()
    bare = st["받침판"] - K.prism(affinity.translate(unary_union(block_plans()).buffer(0.02), *O), Z_BASE + 0.01, 90.0)
    mid = [(a + d, a, sigma(d), TOOTH + a + PIT * (a < 0)) for a in (-6.0, 0.0, 6.0) for d in (0.0, 5.0, 10.0)]      # 어느 멈춤에도 안 닿은 자세(손으로 폴을 들었다 내리는 길)
    for s in (c[0], c[NS - 1], c[NS + 75], c[NS + 200], *mid):
        d, at_block, at_horn = movers(s), min(abs(s[1] - a) for a in AL) < 0.5, min(abs(s[0] - s[1] - a) for a in (D_LO, D_HI)) < 0.5
        d["받침 팔의 통 밖"] = d["받침 팔"] - _cyl(HUB_B + 1.0, 0.0, 90.0, *O)
        for nm, z, oth in (("바퀴", (WZ0 + WZ1) / 2, ("뒤판", "바닥판", "흔드는 팔", "기둥 꼬치")), ("받침 팔", (AZ0 + AZH) / 2, ("받침판", "뒤판", "바닥판", "기둥 꼬치", "흔드는 팔")), ("흔드는 팔", (BZ0 + BZH) / 2, ("바퀴", "뒤판", "바닥판", "폴 핀 꼬치", "폴", "받침 팔의 통 밖"))):
            for az in range(0, 360, 45):
                t = tilt_solid(d[nm], TILT[nm], az, (*O, z))
                if nm == "받침 팔":                                           # 축 기둥과는 늘 닿아 있으므로 기둥 둘레는 뺌
                    t = t - _cyl(PW_R + 3.0, 0.0, 90.0, *O)
                for o in oth:
                    if at_horn and "팔" in o and "팔" in nm:                  # 흔드는 팔이 받침 팔의 멈춤 턱에 닿아 있는 자세에서만 그 짝을 뺌
                        continue
                    g = bare if o == "받침판" and at_block else d.get(o) or st[o]      # 받침 팔이 받침판의 턱에 닿아 있는 자세에서만 그 턱을 뺌
                    v = float(t.min_gap(g, 6.0))
                    if v < best[0]:
                        best = (v, f"{nm}~{o.replace('의 통 밖', '')}")
    slope = (CZ0 - AZC + ZX_P - SKR - CZ1) / 20.0                             # 폴: 받침 팔 판의 오른쪽 끝(핀에서 20)과 핀 꼬치 사이에서 기움
    drop = CZ0 - AZC + slope * (57.0 - 20.0)
    fore = AZ0 - WZ1 + 0.4 * (RT - DISC) / (DISC + PW_R)                      # 바퀴가 받침 팔까지 앞으로 나오고 기움
    apart = (CZ0 - AZC) + slope * 37.0 + Z_SH - Z_BASE - (WZ1 - WZ0) - (AZH - AZ0) + 0.6
    return best, APZ0 - drop - (WZ1 + fore), WZ1 - max(FZ0, TZ0) - max(0.0, apart - (TZ0 - FZ0))


@lru_cache(None)
def room():
    """같은 높이에서 서로 스치는 짝의 옆 틈(한 왕복의 최소): 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    out, c = {}, cycle()
    put_ = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), float(v)))   # noqa: E731
    roof = foot_plan().difference(nose_plan().buffer(1.5))
    bl, hn = block_plans(), horn_plans()
    for s in c[::6]:
        p = pose(s)
        at = lambda g, k: put(g, *p[k])                                       # noqa: B023,E731
        w = at(made_teeth(), "W")
        car, paw = at(carrier_plan(), "A"), at(pawl_front(), "C")
        put_("폴의 지붕과 톱니 끝", at(roof, "C").distance(w))
        put_("바퀴와 울", w.distance(fence_plan()))
        put_("바퀴와 높은 바닥", circ(RR).distance(pad_plan()))
        put_("폴과 두 턱", min(paw.distance(b) for b in bl))
        put_("폴의 발과 받침 팔", at(foot_plan(), "C").distance(car))
        put_("폴의 발과 받침 팔의 턱", min(at(pawl_front(), "C").distance(at(h, "A")) for h in hn))
        put_("폴의 꼬리와 머리의 둥근 테", at(counter_plan(), "C").distance(at(crown_plan(), "A")))
        put_("흔드는 팔과 폴", at(arm_plan(), "B").distance(paw))
        put_("흔드는 팔과 두꺼운 테", at(arm_plan(), "B").distance(at(ballast_plan(), "A")))
    return out


@lru_cache(None)
def nose_tip(s):
    """축에서 코 끝까지의 거리(톱니 끝은 RT)"""
    return put(nose_plan(), *pose(s)["C"]).distance(Point(0, 0))


def reach(up=False):
    """실제 입체에 지름 7.5 공(눌린 가는 손가락 끝. 더 굵은 손가락은 이 공이 간 데까지만 감. up: 코가 톱니 밖으로 들려 있는 자세들에서는 아직 안 눌린 가는 손가락 지름 10)을 바깥에서 굴려 넣어 봄(n220 의 셈): 폴의 코가 톱니를 무는 자리(코의 미는 면 가운데 둘레 4 mm, 코의 두께만큼)에 공이 다가간 가장 가까운 거리와 자세 수"""
    r, dz, near, n = 5.0 if up else 3.75, 0.75, 99.0, 0
    c = cycle()
    bite = [i for i in range(2 * NS) if nose_tip(c[i]) < RT]                     # 코 끝이 톱니 사이에 들어가 있는 동안
    for i in (0, bite[0] // 2, bite[0] - 1, bite[-1] + 1, NS + 150, NS + 250) if up else (bite[0], 180, NS - 1, (NS + bite[-1]) // 2, bite[-1]):
        s = c[i]
        nose = put(put(Point(pol(45.5, TOOTH + 4.2)), 0.0, (-CP[0], -CP[1])), *pose(s)["C"]).coords[0]
        nose = (nose[0] + O[0], nose[1] + O[1])
        win = Point(nose).buffer(45.0)
        d = all_solids(s)
        zc = np.array(sorted({*np.arange(-0.75, BZH + 6.0, dz)} | {0.01, -0.01, FZ0 + 0.01, FZ0 - 0.01, WZ1 - 0.01, TZ0 + 0.01, WZR + 0.01, APZ0 + 0.01, CZ1 - 0.01, Z_BASE - 0.01, PAD_Z - 0.01, AZ0 + 0.01, AZC - 0.01}))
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


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 안 가린 몫의 한 왕복 최소: (코가 톱니를 미는 자리 둘레 5 mm 원, 연결 막대, 코 자체). 코 앞은 메워져 그 꼴이 앞면에 그대로 드러나므로 코는 보이는 것으로 셈"""
    a = b = c = 1.0
    nose = nose_plan().difference(to_c(circ(FOOT_R[0], n=256).exterior.buffer(0.01))).intersection(to_c(circ(FOOT_R[0], n=256)))
    spot = Point(to_c(Point(pol(44.8, TOOTH + 2.0)))).buffer(5.0)
    ribs = K.D.man_slice(pawl_local(), CZ1 - 0.3).difference(nose.buffer(0.1))
    for s in cycle()[::10]:
        p = pose(s)
        top = unary_union([put(arm_plan(), *p["B"]), *(put(h, *p["A"]) for h in horn_plans())])
        z, k, ln = put(spot, *p["C"]), put(nose, *p["C"]), put(link_plan(), *p["L"])
        front = unary_union([top, put(ribs, *p["C"])])
        a = min(a, 1 - front.intersection(z).area / z.area)
        c = min(c, 1 - top.intersection(k).area / k.area)
        b = min(b, 1 - front.intersection(ln).area / ln.area)
    return a, b, c


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리, 그리고 손잡이와 한 몸으로 도는 팔의 판까지의 거리(따로, n220 처럼)"""
    best, who, own = 99.0, "", 99.0
    for i in range(0, 2 * NS, 50):
        s = cycle()[i]
        q = pol(RH, s[0], O)
        for a in range(0, 360, 45):
            fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN + FING_D / 2, a, q), 32)
            for k, m in all_solids(s).items():
                if k == "흔드는 팔":
                    own = min(own, float(fz.min_gap(m.trim_by_plane((0.0, 0.0, -1.0), -BZ1 + 0.01), 25.0)))
                    m = m.trim_by_plane((0.0, 0.0, 1.0), BZ1 + 0.01) - _cyl(KN + 0.1, BZ1 - 1.0, 70.0, *q, 64)      # 가운데 통
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who, own


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, s = statics(), cycle()[ASM]
    mv, out = movers(s), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur, fw = [st["뒤판"], st["바닥판"]], (0.0, 0.0, 1.0)
    todo = [("받침판", st["받침판"], fw, 30.0)] + [(f"받침판 꼬치 {h}", st[f"받침판 꼬치 {h}"], fw, 20.0) for h in H_B]
    todo += [(k, mv[k], fw, 45.0) for k in ("멈춤 폴", "바퀴", "받침 팔", "연결 막대", "흔드는 팔")]
    todo += [("기둥 꼬치", st["기둥 꼬치"], (*pol(1.0, XA), 0.0), 60.0), ("폴", mv["폴"], fw, 45.0), ("폴 핀 꼬치", mv["폴 핀 꼬치"], (*pol(1.0, 90.0 + s[1]), 0.0), 60.0)]
    for nm, m, d, L_ in todo:
        out.append((nm, slide(m, cur, d, L_, 1.0)))
        cur.append(m)
    return out


@lru_cache(None)
def lost_motion():
    """위 끝에서 내리기 시작해 바퀴가 돌기 시작할 때까지 손잡이가 헛간 각과, 거기서 입체 확인: (각, 폴이 그동안 내려온 각, 그 자리의 폴과 바퀴의 겹침, 바퀴를 붙잡고 1도 더 내렸을 때의 겹침)"""
    c = cycle()
    k = next(i for i in range(1, NS) if c[0][3] - c[i][3] > 0.05)
    s, w = c[k - 1], _place(wheel_local(), c[k - 1][3], O)
    a = hit(movers(s)["폴"], w)
    al = min(s[1], s[0] - 1.0 - D_LO)
    b = hit(movers((s[0] - 1.0, al, sigma(s[0] - 1.0 - al), s[3]))["폴"], w)
    return BE[1] - s[0], c[0][2] - s[2], a, b


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 손잡이 끝, 바퀴 테(24곳), 폴의 발, 받침 팔의 머리에 걸릴 때 받침판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    pts = {"손잡이 끝": [(*pol(RH, b), HTOP) for b in (BE[0], sum(BE) / 2, BE[1])], "흔드는 팔 끝": [(*pol(ARM_L, b), BZ1) for b in (BE[0], sum(BE) / 2, BE[1])], "바퀴 테": [(*pol(RT, 15.0 * k), WZ1) for k in range(24)],
           "폴의 발": [(*put(Point(pol(57.0, -22.0)), *pose(cycle()[i])["C"]).coords[0], CZ1) for i in (0, NS - 1)], "받침 팔의 머리": [(*pol(CP[1] + FAN, 90.0 + a), AZT) for a in AL]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([(p[0], p[1], p[2])]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


def back_pull(mu):
    """되돌아가는 동안 폴이 바퀴를 거꾸로(반시계) 끌 수 있는 가장 큰 돌림힘: 받침 팔이 무게와 마찰로 끌려 폴의 코로 바퀴를 미는 것 모두"""
    return max(abs(r[1]) + mu * r[2] for so in (False, True) for r in hold_rows(so))


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm(False)))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local().rotate((180.0, 0.0, 0.0))))
stop_make = lru_cache(None)(lambda: _flat(mirror(stop_local())))
carrier_make = lru_cache(None)(lambda: _flat(carrier_local()))
link_make = lru_cache(None)(lambda: _flat(link_local()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))
pawl_make = lru_cache(None)(lambda: _flat(pawl_local().rotate((180.0, 0.0, 0.0))))

PARTS = [
    dict(file="232-base.stl", label="받침판(기둥과 두 턱, 누름 판, 멈춤 폴 홈이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="232-wheel.stl", label="톱니바퀴(네모난 톱니 20개)", count=1, make=wheel_make, pose="막힌 앞면을 바닥에 놓고 움푹한 뒤쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="232-stop.stl", label="멈춤 폴(바퀴 속에 들어가요)", count=1, make=stop_make, pose="코 끝이 비스듬히 깎인 쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="232-carrier.stl", label="받침 팔(폴이 매달려요)", count=1, make=carrier_make, pose="평평한 뒷면을 바닥에 놓고 턱과 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="232-link.stl", label="연결 막대(두 핀이 한 몸)", count=1, make=link_make, pose="평평한 뒷면을 바닥에 놓고 두 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="232-arm.stl", label="흔드는 팔(손잡이가 한 몸)", count=1, make=arm_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="232-pawl.stl", label="폴(앞 가리개가 한 몸)", count=1, make=pawl_make, pose="창이 뚫린 평평한 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_X, count=2, use="기둥 꼬치(기둥 끝을 나란히 가로질러 팔과 바퀴가 못 나오게 막아요)", at=["기둥", "기둥"]),
    dict(len=SK_P, count=1, use="폴 꼬치(폴이 도는 굵은 핀을 가로질러 폴이 못 나오게 막아요)", at=["폴 핀"]),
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
LOST_MM = 19                                          # 내리기 시작해 바퀴가 돌 때까지 손잡이가 헛가는 거리(검사에서 입체로 잼)

GUIDE = dict(
    principle="폴은 톱니를 한쪽으로만 미는 갈고리예요. 폴과 톱니바퀴로 한쪽으로만 돌게 한 장치를 래칫이라고 해요. 보통 래칫의 폴은 돌아올 때 톱니를 긁으며 넘어가요. 이 장치는 긁지 않게 폴을 들어 올려요. "
              "비밀은 헛도는 거리예요. 손으로 흔드는 팔과 폴이 매달린 받침 팔은 따로 돌아요. 흔드는 팔은 받침 팔의 두 턱 사이에서 15도쯤 혼자 움직일 수 있어요. "
              "손잡이를 내리면 흔드는 팔이 먼저 혼자 움직이며 연결 막대로 폴을 끌어 내려요. 폴의 코가 톱니 사이 골에 박혀요. 그다음 흔드는 팔이 아래 턱에 닿아요. 이제 두 팔과 폴이 한 덩이로 돌며 바퀴를 톱니 하나만큼 돌려요. "
              "손잡이를 올리면 거꾸로예요. 흔드는 팔이 먼저 폴을 골에서 들어 올리고, 위 턱에 닿은 뒤에 받침 팔을 데리고 톱니 하나보다 조금 더 돌아가요. 폴이 떠 있어서 바퀴는 그대로 멈춰 있어요. 톱니가 20개라서 20번 되풀이하면 한 바퀴예요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 굵은 기둥이 앞을 보고, 솟은 두 턱이 왼쪽 위와 오른쪽 아래에 와야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        "뒤판을 책상에 눕혀요. 기둥 아래에 옆으로 트인 둥근 홈이 있어요. 멈춤 폴의 둥근 머리를 이 홈에 앞에서 넣어요. 비스듬히 깎인 코 끝은 왼쪽에 오고, 깎인 쪽이 앞을 봐야 해요.",
        "톱니바퀴를 막힌 면이 앞으로 오게 들고 기둥에 끼워요. 멈춤 폴과 누름 판(얇고 휘어지는 판)이 바퀴 속으로 들어가요. 바퀴를 시계 방향으로 살살 돌리며 끝까지 눌러요.",
        "받침 팔을 굵은 핀이 위에 오게 들고 기둥에 끼워요. 솟은 두 턱은 오른쪽에 와요. 손을 떼면 어느 한쪽으로 살짝 기울어 서요.",
        "연결 막대를 받침 팔의 길쭉한 홈에 눕혀요. 두 핀이 앞을 봐야 해요. 폴 핀은 손으로 살짝 붙들어요.",
        f"흔드는 팔의 큰 구멍을 기둥에, 작은 구멍을 연결 막대의 아래 핀에 맞춰 끼워요. 팔은 받침 팔의 두 턱 사이에 와요. {SK_X} mm 꼬치 2개를 기둥의 나란한 두 구멍에 오른쪽 위에서 비스듬히 하나씩 밀어 넣어요. 양쪽으로 똑같이 나오게 해요.",
        f"폴의 큰 구멍을 받침 팔의 굵은 핀에, 작은 구멍을 연결 막대의 위 핀에 맞춰 끼워요. 창이 뚫린 면이 앞을 봐야 해요. {SK_P} mm 꼬치를 굵은 핀의 구멍에 위에서 밀어 넣어요. 위아래로 똑같이 나오게 해요. 뒤판을 다시 세워요.",
        "손잡이를 두 손가락으로 쥐고 더 안 내려갈 때까지 천천히 내렸다가, 더 안 올라갈 때까지 올려요. "
        f"내리기 시작하면 처음 {LOST_MM} mm쯤은 바퀴가 안 돌아요. 그동안 폴이 내려와 골에 박혀요. 그다음 바퀴가 톱니 하나만큼 돌아요. 올릴 때는 폴이 먼저 들리고 바퀴는 멈춰 있어요. 1초에 두 번보다 빠르게 흔들지 않아요. 톱니와 폴 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["손잡이를 아주 천천히 내려 보세요. 두 팔 가운데 어느 쪽이 먼저 움직이나요? 받침 팔은 언제부터 함께 움직이나요?",
         "두 턱 사이가 더 좁아서 흔드는 팔이 혼자 움직일 틈이 없다면 폴은 어떻게 될까요? 돌아올 때 바퀴는 멈춰 있을까요?"],
    simplify=[
        "톱니 20개와 네모난 톱니 모양, 흔드는 팔이 혼자 움직이는 15도쯤, 폴이 들리는 16도쯤은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 폴이 매달린 자리도 같아요. 받침 팔은 모델에서 18도 흔들리는데 여기서는 21도쯤 흔들려요. 조금 더 돌아가야 폴이 다음 골에 잘 들어가요.",
        "이름은 끌어 당기는 폴이지만, 폴이 매달린 핀이 코보다 뒤에 있어서 폴은 톱니를 앞으로 밀어요. 모델도 그래요.",
        "3D 설계에는 팔을 흔들어 주는 크랭크(돌리는 원판)와 연결봉이 있어요. 여기서는 손으로 흔드는 팔을 바로 움직여요. 손잡이는 연결봉이 붙던 자리보다 1.5 mm 바깥에 있어요. 손가락이 톱니와 손잡이 사이에 끼지 않게 하려는 것이에요.",
        f"연결 막대의 두 핀은 비를 그대로 지키며 바깥으로 옮겼어요. 플라스틱 핀을 굵게 하려면 자리가 더 필요해요. 폴이 들리는 각은 그대로예요.",
        "폴 뒤쪽에 둥글고 무거운 꼬리를 달았어요. 폴이 가볍게 들려야 받침 팔이 따라 움직이지 않아요. 받침 팔에도 두꺼운 테를 달아서 무게가 위쪽에 오게 했어요. 그래서 받침 팔은 두 끝에서 제 무게로 가만히 서 있어요.",
        f"책에 없는 멈춤 폴을 바퀴 속에 숨겨 두었어요. 제 무게로 바퀴 안쪽의 작은 톱니 {NN}개에 걸려 바퀴가 거꾸로 돌지 않게 막아요. 바퀴를 손으로 거꾸로 돌려도 작은 톱니 하나쯤만 가고 멈춰요.",
        "바퀴 속에는 누름 판도 있어요. 바퀴 안쪽을 가볍게 눌러서, 빠르게 흔들 때 바퀴가 제 힘으로 너무 멀리 도는 것을 막아요. 책에는 없는 부품이에요.",
        "폴의 코 둘레에 지붕과 앞 가리개를 붙이고, 바퀴 아래에는 낮은 울을 세웠어요. 손가락이 끼지 않게 하려는 것이에요. 코가 톱니에 박히는 것이 보이도록 가리개에 창을 냈어요.",
        "받침판에는 턱을 두 개 세웠어요. 받침 팔이 두 끝에서 이 턱에 닿으면 받침 팔을 밀던 흔드는 팔도 함께 멈춰요. 모델의 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요.",
    ],
    note="일곱 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "톱니와 폴, 두 팔에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
JOBS = ("pinch()", "pinch(0.3)", "pinch(-0.3)", "rob_0()", "rob_1()", "pinch_nose()", "pinch_nose(0.3)", "pinch_nose(-0.3)", "fast_table()", "reach()", "reach(True)", "tilt_gaps()", "room()", "finger_gap()", "over_0()", "over_1()", "stress_rows()")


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
    need = {0.77: 1.1}
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        f"받침판 꼬치 {'·'.join(H_B)}. 축은 가로 {O[0]:g}, 세로 {O[1]:g} mm(받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨). 한 왕복 동안 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    go, stay = c[0][3] - c[NS - 1][3], max(s[3] for s in c[NS:]) - min(s[3] for s in c[NS - 1:])
    lift = max(s[2] for s in c) - min(s[2] for s in c)
    al = max(s[1] for s in c) - min(s[1] for s in c)
    add("원본과 같은 모양과 움직임: 이 20개, 한 왕복에 시계 쪽 18도, 되돌아갈 때 멈춤, 폴이 들리는 각. 받침 팔은 3도 안쪽으로 더 감", nt == NT and abs(rt - RT) < 0.5 and abs(rr - RR) < 0.1 and abs(go - PIT) < 0.05 and stay < 0.05 and 0.0 <= al - SWING0 < 3.0 and abs(lift - LIFT0) < 0.05 and abs(RB / TAIL - RB0 / TAIL0) < 1e-9,
        f"만든 바퀴를 잘라 센 이 {nt}개, 이끝 반지름 {rt:.2f}(원본 {RT:.2f}), 이뿌리 {rr:.2f}(원본 {RR:.2f}). 윤곽끼리 닿음을 풀어 내릴 때 {go:.2f}도, 올릴 때 {stay:.2f}도. 받침 팔은 {al:.2f}도(원본 {SWING0:g}도. 바퀴가 거꾸로 조금 굴러도 다음 골에 들어가게 더 감), 흔드는 팔이 혼자 가는 각 {D_HI - D_LO:.2f}도(원본과 같음), 폴이 들리는 각 {lift:.2f}도(원본 {LIFT0:.2f}도)")
    rb = sorted(J["rob_0()"] + J["rob_1()"])
    add("뽑기 오차: 모든 윤곽이 한쪽으로 0.3 크거나 작고 축이 0.3 어긋나도(0.2 와 겹친 것도), 연결 막대가 0.3 길거나 짧아도 한 왕복에 이 하나", all(abs(a - PIT) < 0.06 and abs(b - PIT) < 0.06 for _, _, a, b in rb),
        "; ".join(f"윤곽 {e:+.1f}·축 {d:.1f}: 왕복마다 {a:.2f}~{b:.2f}도" for e, d, a, b in rb).replace("-", "빼기 ").replace("+", "더하기 ") + f". 되돌아갈 때 바퀴가 가만히 있거나 멈춤 폴에 걸리는 데까지 {stop_roll():.1f}도 거꾸로 구르거나, 아래 끝에서 바퀴가 제 힘으로 코의 뒷면에 닿을 때까지 더 도는 경우를 모두 섞음. 굴대 틈은 여덟 방향으로 몲")
    rm = J["room()"]
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, "한 왕복에서 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    a, b = J["over_0()"], J["over_1()"]
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(한 왕복), 흉내 계산과 입체가 맞음", vo <= TOL_V and min(a[3], b[3]) > 0.3, f"{a[2] + b[2]}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 끄는 동안 바퀴만 1.5도 되돌려 보면 폴과 바퀴 입체가 {min(a[3], b[3]):.1f} 세제곱 mm 넘게 겹침(코가 톱니에 닿아 있다는 뜻)".replace("-", "빼기 "))
    (tg, who), face, grip = J["tilt_gaps()"]
    add("부품이 틈만큼 기울어도 이웃에 안 닿고 코가 톱니에서 앞뒤로 안 벗어남", tg > 0.2 and grip > 2.0 and face > 0.3, f"여덟 방향으로 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm(멈춤 턱은 거기에 닿아 있는 자세에서만 뺌. 어느 턱에도 안 닿은 아홉 자세에서는 뺀 것 없음). 폴이 뒤로 끝까지 처지고 바퀴가 앞으로 끝까지 나와도 앞 가리개와 바퀴 사이 {face:.2f} mm, 겹쳐 무는 두께 {grip:.1f} mm")
    kp = keep_report()
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {a:.2f} mm·{b:.1f} 세제곱 mm" for k, (a, b) in kp.items()))
    lk = locks()
    add(f"흔드는 팔이 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 크거나 작을 때와 꼬치가 가장 나쁜 쪽으로 놓일 때까지의 최솟값")
    hs = {m: horn_share(m) for m in (0.0, 0.2, 0.3, 0.5)}
    add("끄는 동안 폴이 스스로 안 빠짐: 손 힘이 폴을 골에 눌러 둠", min(hs.values()) > 0.0, "톱니가 코를 들어 올리려는 힘을 연결 막대가 붙들고도 흔드는 팔이 아래 턱을 누르는 몫: " + ", ".join(f"마찰 {m:g} 이 코를 바깥으로 끌 때 {100 * v:.0f}퍼센트" for m, v in hs.items()) + "(0 보다 크면 안 빠짐)")
    hd = {m: min((r[1] + m * r[3]) / (m * r[2]) for so in (False, True) for r in hold_rows(so)) for m in MU}
    add("헛도는 동안 받침 팔이 안 따라감: 제자리에 붙드는 힘이 끄는 힘보다 마찰 0.2·0.3·0.5에서 5배, 0.77에서 1.1배 이상", all(v >= need.get(m, 5.0) for m, v in hd.items()),
        ", ".join(f"마찰 {m:g} 에서 {v:.1f}배" for m, v in hd.items()) + ". 두 끝에서 무게가 턱 쪽으로 미는 힘과 축 마찰이 붙들고, 연결 막대·폴 핀 마찰과 앞으로 숙은 몸이 끎. 속을 15퍼센트 채울 때와 꽉 채울 때 가운데 나쁜 쪽")
    ft = J["fast_table()"]
    add("1초에 두 왕복해도 이를 건너뛰거나 더 돌지 않음(시간 흉내 0.00002초마다)", all(abs(x - PIT) < 4.0 for v in ft.values() for x in v) and all(abs(sum(v) - PIT * len(v)) < 4.0 for v in ft.values()),
        "; ".join(f"마찰 {m}{' 끝에서 갑자기 되돌림' if sl_ else ''}{' 속을 꽉 채움' if so_ else ''} 왕복마다 {'·'.join(f'{x:.1f}' for x in v)}도" for (m, sl_, so_), v in ft.items()) + ". 받침 팔과 바퀴를 저마다 제 관성으로 움직이게 하고 턱에서 되튀게 함. 아래 끝에서 잰 값이라 바퀴가 골의 빈틈 안에서 몇 도 앞서거나 뒤처지는 것이 섞임(다음 왕복에 바로잡힘). 누름 판은 가장 약할 때로 봄")
    sr = J["stress_rows()"]
    br = {m: (brake(m, True, True), back_pull(m)) for m in MU}
    cap = HOLD * RT * min([1.0] + [l_ / s_ for n_, s_, l_ in sr if "바퀴를 거꾸로" in n_])      # 부품이 안 부러지는 데까지 거꾸로 버티는 돌림힘(한 손 50 뉴턴까지만 셈)
    so, sg, sd = stop_solid(), stop_line()[0] - NLEAN, {m: stop_drop(m) for m in (0.5, 0.77)}
    add("바퀴가 거꾸로 안 돎: 바퀴 속 멈춤 폴이 작은 톱니에 걸림(마찰이 아니라 모양으로 막음). 버티는 힘이 폴이 거꾸로 끄는 힘보다 마찰 0.2·0.3·0.5에서 5배, 0.77에서 1.1배 이상",
        all(cap >= b * need.get(m, 5.0) for m, (a, b) in br.items()) and sd[0.5] >= 5.0 and sd[0.77] >= 1.1 and sg >= 5.0 and so[0] <= TOL_V and so[1] > 0.3 and so[2] > 0.3,
        f"거꾸로 {cap:.0f} 뉴턴밀리미터까지 버팀(이끝에서 한 손 50 뉴턴), 되돌아가는 폴이 끌 수 있는 가장 큰 힘은 " + ", ".join(f"마찰 {m} 에서 {b:.1f}({cap / b:.0f}배)" for m, (a, b) in br.items())
        + f". 되돌이는 많아야 {stop_roll():.1f}도. 멈춤 폴이 제 무게로 내려앉는 힘과 뿌리 마찰의 비는 0.5 에서 {sd[0.5]:.1f}배, 0.77 에서 {sd[0.77]:.1f}배. 바퀴가 거꾸로 밀면 코가 골 안으로 끌려드는 각 {sg:.1f}도(마찰이 없어도 안 튕겨 나옴). 한 칸을 0.25도마다 돌려 본 겹침 {so[0]:.4f}, 0.6도 되돌리면 {so[1]:.2f} 세제곱 mm. 바퀴를 씌울 때 코의 비탈이 {so[2]:.1f} mm 안쪽에서 받아 줌(처지는 각 {stop_fall():.1f}도)")
    add("누름 판은 바퀴가 제 힘으로 더 도는 것만 막음: 늘 가볍게 닿아 있음(무르고 얇게 뽑히고 어긋나고 30퍼센트 늘어져도)", all(brake(m, True, False) > 0 for m in br) and leaf_state(E_LO, -0.2, LEAF_T - 0.1, LEAF_D * (1 - CREEP) - 0.35)[0] > 0 and lead_in() > 1.0,
        "가장 약할 때 붙잡는 힘 " + ", ".join(f"마찰 {m} 에서 {brake(m, True, False):.1f}" for m in br) + f" 뉴턴밀리미터(되돌이는 멈춤 폴이 막음). 바퀴를 씌울 때 머리 비탈이 {lead_in():.1f} mm 안쪽에서 받아 줌")
    hn = {m: (max(hand_need(m, Z_H)), max(max(hand_need(m, z, *v)) for z in (Z_H, HTOP) for v in SLANT.values())) for m in (0.0, 0.2, 0.3, 0.5)}
    add("손 힘: 바퀴 이끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(v) for v in hn.values()) <= 6.67,
        "손잡이 가운데를 곧게, 가장 나쁘게 밀 때: " + ", ".join(f"마찰 {m:g} 에서 {a:.1f}·{b:.1f} 뉴턴" for m, (a, b) in hn.items()) + ". 내릴 때와 올릴 때(짐이 걸린 골에서 코를 빼는 힘까지) 가운데 큰 쪽. 단단하고 두껍게 뽑힌 누름 판, 핀과 축 마찰, 부품 무게까지")
    lm = lost_motion()
    mm = lm[0] * DEG * RH
    add("헛도는 거리를 입체로 재서 학생 글에 적음", abs(mm - LOST_MM) < 1.0 and lm[2] <= TOL_V and lm[3] > 0.3 and f"처음 {LOST_MM} mm쯤" in GUIDE["steps"][8], f"위 끝에서 내리기 시작해 {lm[0]:.2f}도({mm:.1f} mm) 뒤에 바퀴가 돎. 그동안 폴이 {lm[1]:.1f}도 내려와 골에 앉음. 그 자리에서 폴과 바퀴 입체 겹침 {lm[2]:.4f}, 바퀴를 붙잡고 1도 더 내리면 {lm[3]:.1f} 세제곱 mm")
    fp = pawl_force(brake_=max(brake(m, False, False) for m in (0.2, 0.3, 0.5)))
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        f"손잡이·팔 끝·받침 팔·바퀴 테·폴의 발을 50 뉴턴으로 옆으로·앞으로·뒤로, 연결 막대는 옆으로·뒤로, 또 손톱이 옆 모서리에 걸린 것으로 보고 앞으로(팔과 폴의 뒷면 사이 {link_lift()[1]:.0f} mm 의 가운데), 멈춤에 닿은 채, 바퀴를 50 뉴턴으로 붙잡고 손잡이를 50 뉴턴으로(폴이 톱니를 {fp:.0f} 뉴턴으로 밂), 폴을 손으로 비틀어 들 때, 바퀴를 거꾸로 50 뉴턴으로 비틀 때(작은 톱니가 멈춤 폴을 {HOLD * RT / (RIM_IN - ND):.0f} 뉴턴으로 밂). 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fd, fw, own = J["finger_gap()"]
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RH >= 18 and HTOP <= 60.0 and fd >= FING_NEED and HTOP - BZ1 >= FING_L, f"축에서 {RH:.1f}, 앞 끝 {HTOP:g}, 굵기 {2 * KN:.1f}, 팔 앞으로 {HTOP - BZ1:.1f} mm 나옴. 한 왕복 가장 가까운 것 {fw} {fd:.1f} mm. 손잡이와 함께 도는 제 팔의 앞면까지는 손가락 끝에서 {own:.1f} mm(함께 움직여 끼일 일이 없음)")
    pj = [J[k][i] for i in (0, 1) for k in JOBS[:3]]
    top = lambda q: max(((v, k, p) for p, d in q.items() for k, v in d.items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for q in pj for d in q.values() for v in d.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[:3])) + ". 가는 손가락: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[3:])) + ". 손잡이로 흔들 때, 폴을 손으로 들었다 내릴 때, 폴이 들린 채 받침 팔을 흔들 때, 바퀴를 손으로 돌릴 때를 모두 봄. 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음")
    nr, nn = J["reach()"]
    ur, un = J["reach(True)"]
    pn = [J[f"pinch_nose({a})"][i] for i in (0, 1) for a in ("", "0.3", "-0.3")]
    gn = [max(J[f"pinch_nose({a})"][2][i] for a in ("", "0.3", "-0.3")) for i in (0, 1)]
    add(f"폴이 톱니를 무는 자리에 손가락이 못 닿음(실제 입체에 공을 앞·옆·뒤에서 굴려 넣어 봄). 폴이 들렸다가 내려앉을 때 코·지붕과 톱니 사이도 같은 공통 셈으로 {PINCH_LIM:.1f} 뉴턴 아래", nr > 0.0 and ur > 0.0 and all(v[0] < PINCH_LIM for q in pn for d in q.values() for v in d.values()),
        f"코 끝이 이끝보다 안쪽에 있는 동안 코의 미는 면 둘레 4 mm 까지 지름 7.5 공(눌린 가는 손가락)이 가장 가까이 간 거리 {nr:.2f} mm({nn}자세). 코가 톱니 밖으로 들려 있는 자세에서는 지름 10 공(들어가기 전의 가는 손가락)이 {ur:.2f} mm({un}자세). 앞 가리개가 없다고 치고 평면에서 공통 셈으로 본 코·지붕과 톱니·받침 팔 사이: 지름 16: "
        + "; ".join(n + say(top(q)) for n, q in zip(nms, pn[:3])) + ". 가는 손가락: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pn[3:])) + ". 덮개가 막아 준다고 봐준 자리 없음. "
        + (f"평면 셈이 한도를 넘은 자리(지름 16 에서 {gn[0]:.1f}, 가는 손가락에서 {gn[1]:.1f} 뉴턴까지, 0 은 없음)는 실제 입체에서 눌린 손가락 굵기의 공(지름 12, 7.5)이 그 둘레 1.5 mm 안 어디에도 들어앉지 못하는 것을 다섯 자세씩 재서 뺌" if max(gn) else "평면 셈이 한도를 넘은 자리 없음"))
    sa, sl, sn = seen()
    add("요점이 앞에서 보임: 폴이 톱니를 무는 자리와 연결 막대 50퍼센트 이상", min(sa, sl, sn) >= 0.5, f"한 왕복에서 가장 가려질 때 무는 자리 둘레 5 mm 원의 {100 * sa:.0f}퍼센트, 연결 막대의 {100 * sl:.0f}퍼센트, 코의 {100 * sn:.0f}퍼센트")
    pt = assembly_path()
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm(누름 판은 바퀴에 눌려 휜 꼴로 봄)")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 이 높이 가운데 두께 2 mm 이상", min(wl.values()) >= K.MIN_WALL and tw >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90) + f", 이 {tw:.2f}, 누름 판 {LEAF_T:g}")
    ends = {"폴 꼬치": SK_P - 2 * (PC_R + CLR), "기둥 꼬치": SK_X - 2 * math.sqrt((PB_R + CLR) ** 2 - XW ** 2)}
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
COL = {"받침판": ("#fde3c4", "#b45309"), "바퀴": ("#93c5fd", "#1e40af"), "받침 팔": ("#d8b4fe", "#6b21a8"), "연결 막대": ("#86efac", "#15803d"), "흔드는 팔": ("#fbbf24", "#92400e"), "폴": ("#fca5a5", "#b91c1c"), "멈춤 폴": ("#a7f3d0", "#047857")}
ORDER = ("받침판", *(f"받침판 꼬치 {h}" for h in H_B), "멈춤 폴", "바퀴", "받침 팔", "연결 막대", "흔드는 팔", "폴", "폴 핀 꼬치", "기둥 꼬치")
DRAW_S, ASM_S = cycle()[DRAW], cycle()[ASM]


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def on_o(g):
    return affinity.translate(g, *O)


def base_lines():
    """앞에서 본 받침판의 턱과 울"""
    return [on_o(g) for g in (fence_plan(), pad_plan(), *block_plans())]


def details(s):
    """앞면에서 보이는 턱·핀·손잡이의 윤곽: 부품 이름 → 윤곽들"""
    p = pose(s)
    at = lambda g, k: on_o(put(g, *p[k]))                                     # noqa: E731
    return {"받침 팔": [at(g, "A") for g in (*horn_plans(), ballast_plan(), crown_plan())], "연결 막대": [at(circ(PL_R), "L"), at(circ(PL_R, (LINK, 0.0)), "L")], "흔드는 팔": [at(circ(HUB_T), "B"), on_o(circ(PB_R)), at(circ(KN, (RH, 0.0)), "B")], "폴": [at(circ(PC_R, CP), "A")]}


def _paint(f, d, s, front, op=0.95):
    q = details(s)
    for k in ORDER:
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, op)
        if front and k == "받침판":
            for g in base_lines():
                f.path(g, "#fdba74", "#b45309", 0.9, op)
        if front:
            own = {"폴": "받침 팔"}.get(k, k)
            for g in q.get(k, ()):
                f.path(g, *(COL["받침판"] if k == "흔드는 팔" and g.equals(q[k][1]) else COL.get(own, SKC)), 0.9, op)
            if k == "폴":
                f.path(on_o(put(nose_plan().intersection(to_c(circ(FOOT_R[0]))), *pose(s)["C"])), "#dc2626", "#7f1d1d", 0.9, op)
            if k == "폴":                                                     # 연결 막대의 위 핀은 폴의 구멍으로 보임
                f.path(q["연결 막대"][1], *COL["연결 막대"], 0.9, op)
            if k == "흔드는 팔":
                f.path(q["연결 막대"][0], *COL["연결 막대"], 0.9, op)
    if front:                                                                 # 바퀴 속에 숨은 멈춤 폴은 점선으로
        f.path(front_proj(d["멈춤 폴"]), "none", COL["멈춤 폴"][1], 1.6, 1.0, "4,3")


def lift_graph(f, x0, y0, w, h, down, up):
    """손잡이가 기운 각에 따라 바퀴가 돈 각과 폴이 들린 각"""
    def px(a):
        return x0 + (a + 14.0) / 38.0 * w

    def py(v):
        return y0 + h - v / 20.0 * h

    parts = [f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#cbd5e1"/>']
    for v in (-10, 0, 10, 20):
        gx = px(v)
        parts.append(f'<line x1="{gx:.1f}" y1="{y0}" x2="{gx:.1f}" y2="{y0 + h}" stroke="#cbd5e1"/>')
        f.text(gx, y0 + h + 16, str(abs(v)), 's', 'middle', px=True)
    for v in (0, 6, 12, 18):
        gy = py(v)
        parts.append(f'<line x1="{x0}" y1="{gy:.1f}" x2="{x0 + w}" y2="{gy:.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 8, gy + 4, str(v), 's', 'end', px=True)
    f.raw(''.join(parts))

    def pts(rows, idx):
        return ' '.join(f'{px(r[0]):.1f},{py(r[idx]):.1f}' for r in rows)

    if down:
        f.raw(f'<polyline points="{pts(down, 1)}" fill="none" stroke="#b91c1c" stroke-width="2.4"/>')
    if up:
        f.raw(f'<polyline points="{pts(up, 1)}" fill="none" stroke="#1e40af" stroke-width="2.4" stroke-dasharray="6,4"/>')
    both = [*down, *up]
    if both:
        f.raw(f'<polyline points="{pts(both, 2)}" fill="none" stroke="#15803d" stroke-width="1.6"/>')

    f.text(x0 + w / 2.0, y0 + h + 46, '흔드는 팔이 기운 각(도)', 's', 'middle', px=True)
    f.text(x0, y0 + h + 30, '아래로', 's', 'start', px=True)
    f.text(x0 + w, y0 + h + 30, '위로', 's', 'end', px=True)
    f.text(x0, y0 - 8, '도', 's', 'start', px=True)


def phase_panels(f, x0, y0, w, gap, s, frames, cols, caps):
    """네 순간을 작은 그림 넷으로 나란히"""
    h = w
    for i in range(4):
        x = x0 + i * (w + gap)
        rx = 0.055 * w
        f.raw(f"<clipPath id='ph{i}'><rect x='{x}' y='{y0}' width='{w}' height='{h}' rx='{rx}'/></clipPath>")
        f.raw(f"<rect x='{x}' y='{y0}' width='{w}' height='{h}' rx='{rx}' fill='#f8fafc' stroke='#cbd5e1'/>")
        f.raw(f"<g clip-path='url(#ph{i})'>")
        f.at(x + 0.42 * w, y0 + 0.62 * h, s)
        for name, geom in frames[i].items():
            fill, stroke = cols[name]
            f.path(geom, fill, stroke, 0.8, 0.95)
        f.raw('</g>')
        f.raw(f"<rect x='{x}' y='{y0}' width='{w}' height='{h}' rx='{rx}' fill='none' stroke='#cbd5e1'/>")
        for j, line in enumerate(caps[i]):
            f.text(x + w / 2, y0 + h + 18 + 16 * j, line, 's', 'middle', px=True)


def small(s):
    """작은 그림 하나에 그릴 윤곽(축이 원점)"""
    p = pose(s)
    at = lambda g, k: put(g, *p[k])                                           # noqa: E731
    return {"바퀴": at(made_teeth(), "W"), "받침 팔": at(carrier_plan(), "A"), "턱": unary_union([at(h, "A") for h in horn_plans()]), "연결 막대": at(link_plan(), "L"), "흔드는 팔": at(arm_plan(), "B"), "폴": at(pawl_front().difference(window_plan()), "C"), "코": at(nose_plan(), "C"), "축": circ(PB_R)}


def draw_assembly():
    f = K.Fig(1400, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 손잡이를 내려서 폴이 톱니를 돌리는 모습이에요", "s", "start", px=True)
    f.at(400, 590, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d, s = all_solids(DRAW_S), DRAW_S
    _paint(f, d, s, True)
    p = pose(s)
    at = lambda q, k: tuple(a + b for a, b in zip(put(Point(q), *p[k]).coords[0], O))      # noqa: E731
    f.label(*at((RH, 0.0), "B"), 92, 72, "손잡이(흔드는 팔)", "start")
    f.label(*at(nose_plan().intersection(to_c(circ(49.0))).centroid.coords[0], "C"), 92, 128, "폴의 코", "start")
    f.label(*at(pol(18.0, 170.0), "C"), -82, 140, "폴의 둥근 꼬리", "end")
    f.label(*at((TAIL, 0.0), "C"), 92, 145, "연결 막대", "start")
    f.label(*at(pol(28.0, 200.0), "A"), -82, 60, "받침 팔", "end")
    f.label(*at(pol(52.0, -20.0), "A"), 92, 45, "받침 팔의 아래 턱", "start")
    f.label(O[0] - 44, O[1] + 10, -82, 84, "톱니바퀴", "end")
    f.label(O[0] - SP_O[0] - 6, O[1] + SP_O[1], -82, 34, "멈춤 폴(바퀴 속)", "end")
    for g, x, y, side in zip(block_plans(), (-82, 92), (112, 20), ("end", "start")):
        f.label(g.centroid.x + O[0], g.centroid.y + O[1], x, y, "받침판의 턱", side)
    f.label(O[0] - 55, O[1] - 30, -82, 14, "받침판", "end")
    f.text(790, 66, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 590, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, s, False, 0.8)
    f.label(54, at((RH, 0.0), "B")[1], 62, 50, "손잡이", "start")
    f.label(CZ1 - 1, 128, 62, 136, "폴", "start")
    f.label(AZC - 1, 140, 62, 150, "받침 팔", "start")
    f.label(WZ1 - 2, 22, 62, 24, "톱니바퀴", "start")
    c = cycle()
    r0 = c[0][3]
    f.text(1130, 250, "한 왕복 동안의 움직임", "t", "start", px=True)
    lift_graph(f, 1160, 290, 210, 170, [(q[0], r0 - q[3], q[2]) for q in c[:NS:5]], [(q[0], r0 - q[3], q[2]) for q in (c[NS - 1], *c[NS::5])])
    f.text(1130, 542, "빨간 줄: 내릴 때 바퀴가 돈 각", "s", "start", px=True)
    f.text(1130, 560, "파란 점선: 올릴 때(바퀴가 멈춰요)", "s", "start", px=True)
    f.text(1130, 578, "초록 줄: 폴이 들린 각", "s", "start", px=True)
    k = next(i for i in range(1, NS) if r0 - c[i][3] > 0.05)
    cols = {"바퀴": COL["바퀴"], "받침 팔": COL["받침 팔"], "턱": ("#a855f7", "#6b21a8"), "연결 막대": COL["연결 막대"], "흔드는 팔": COL["흔드는 팔"], "폴": COL["폴"], "코": ("#dc2626", "#7f1d1d"), "축": COL["받침판"]}
    phase_panels(f, 50, 640, 280, 50, 1.75, [small(q) for q in (c[0], c[k - 1], c[NS - 1], c[NS + int(NS * (D_HI - D_LO) / (BE[1] - BE[0]))])], cols,
                 [["맨 위: 폴이 들려 있어요"], ["내리면 흔드는 팔만 움직여", "폴이 골에 박혀요(바퀴는 멈춤)"], ["아래 턱에 닿은 뒤 한 덩이로 돌아", "바퀴가 톱니 하나만큼 돌았어요"], ["올리면 폴이 먼저 들려요", "(바퀴와 받침 팔은 그대로)"]])
    K.notes(f, 975, ["● 뒤에서 앞으로: 받침판, 톱니바퀴, 받침 팔, 연결 막대, 흔드는 팔과 폴. 바퀴 속에는 멈춤 폴(초록 점선)과 누름 판이 숨어 있어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1120)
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

    show(base_make(), 240, 270, "받침판", [f"기둥 지름 {2 * PW_R:g}, 앞쪽은 {2 * PB_R:g}", "안쪽의 얇고 굽은 판이 누름 판이에요. 건드려 꺾지 않아요"])
    show(wheel_make(), 640, 230, "톱니바퀴", [f"이끝 반지름 {RT:.1f}, 톱니 {NT}개", "움푹한 뒤쪽이 위로 오게 뽑아요"])
    show(carrier_make(), 1030, 250, "받침 팔", [f"기둥 구멍에서 폴 핀까지 {CP[1]:.1f}", "두 턱과 핀이 위로 서게 뽑아요"])
    show(pawl_make(), 200, 740, "폴", ["창이 뚫린 앞면이 바닥에 가게 뽑아요", f"두 구멍 사이 {TAIL:g}"])
    show(arm_make(), 560, 740, "흔드는 팔", [f"기둥 구멍에서 손잡이까지 {RH:g}", f"작은 구멍까지 {RB:.1f}"])
    show(link_make(), 860, 740, "연결 막대", [f"두 핀 사이 {LINK:.1f}, 핀 지름 {2 * PL_R:g}"])
    show(stop_make(), 1110, 740, "멈춤 폴", ["비스듬히 깎인 코 끝이 위로 오게 뽑아요"])
    K.notes(g, 1060, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    da, dz = ({k: front_proj(m) for k, m in all_solids(s).items()} for s in (ASM_S, cycle()[NS - 1]))
    T, qa, qz = GUIDE["steps"], details(ASM_S), details(cycle()[NS - 1])
    base, post = [da["받침판"], *base_lines()], on_o(circ(PW_R))
    parts = lambda d, q, *ks: [g for k in ks for g in (d[k], *q.get(k, ()))]      # noqa: E731
    o4 = base + [da["바퀴"], post]
    o5 = base + [da["바퀴"], *parts(da, qa, "받침 팔"), on_o(circ(PB_R))]
    o6 = o5 + parts(da, qa, "연결 막대")
    o7 = o6 + parts(da, qa, "흔드는 팔") + [da["기둥 꼬치"]]
    z = base + [dz["바퀴"], *parts(dz, qz, "받침 팔", "연결 막대", "흔드는 팔", "폴"), dz["폴 핀 꼬치"], dz["기둥 꼬치"]]
    hs, pin = list(H_B), on_o(put(Point(CP), ASM_S[1], (0.0, 0.0))).coords[0]
    h = on_o(Point(pol(RH, cycle()[NS - 1][0]))).coords[0]
    e = pol(1.0, XA)
    en = [pol(XW, XA + 90.0 * s, O) for s in (1, -1)]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base + [post, on_o(flip(cup_plan()))], sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", SK_BACK + SK_AN, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=[da["멈춤 폴"]], old=base + [post, on_o(flip(cup_plan()))], sk_old=hs),
        dict(cap=T[3], new=[da["바퀴"], post], old=base, sk_old=hs, spin=[(O[0], O[1], 27, 60, -20)]),
        dict(cap=T[4], new=parts(da, qa, "받침 팔") + [on_o(circ(PB_R)), on_o(put(circ(PC_R, CP), ASM_S[1], (0.0, 0.0)))], old=o4, sk_old=hs),
        dict(cap=T[5], new=parts(da, qa, "연결 막대"), old=o5, sk_old=hs),
        dict(cap=T[6], new=parts(da, qa, "흔드는 팔") + [da["기둥 꼬치"]], old=o6, sk_old=hs, arrows=[(p_[0] + 36 * e[0], p_[1] + 36 * e[1], p_[0] + 16 * e[0], p_[1] + 16 * e[1]) for p_ in en]),
        dict(cap=T[7], new=parts(da, qa, "폴") + [da["폴 핀 꼬치"]], old=o7, sk_old=hs, arrows=[(pin[0], pin[1] + 32, pin[0], pin[1] + 13)],
             stack=[("받침 팔", AZC - AZ0, "old"), ("폴", CZ1 - CZ0, "new"), ("꼬치", K.SKEWER_D, "new"), ("핀 끝", POST_UP - SKR, "gap")], stack_title="폴 핀 옆모습(왼쪽 뒤, 오른쪽 앞)", rod=False),
        dict(cap=T[8], old=z, sk_old=hs, spin=[(O[0], O[1], 27, 60, -20)], arrows=[(h[0] + 14, h[1] + 34, h[0] + 14, h[1] + 4)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("C", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(ASM_S), statics()
    pr = lambda f_, m: dict(kind="print", file=f"232-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침판 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("stop", mv["멈춤 폴"])]),
        dict(text=T[3], add=[pr("wheel", mv["바퀴"])]),
        dict(text=T[4], add=[pr("carrier", mv["받침 팔"])]),
        dict(text=T[5], add=[pr("link", mv["연결 막대"])]),
        dict(text=T[6], add=[pr("arm", mv["흔드는 팔"]), sk(SK_X, "기둥", post_sk(1)), sk(SK_X, "기둥", post_sk(-1))]),
        dict(text=T[7], add=[pr("pawl", mv["폴"]), sk(SK_P, "폴 핀", mv["폴 핀 꼬치"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
