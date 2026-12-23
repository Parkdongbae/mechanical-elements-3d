# 206 두 폴 래칫 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m206.ts, 키트 kit/k206.ts(K206·state206), 설계표 docs/mm507-sheets/206.md.
# 원문: 두 폴을 단 레버가 흔들리면 한 폴은 올라갈 때, 다른 폴은 내려갈 때 이를 걸어 래칫 바퀴가 계속 한 방향으로 돈다.
#
# 원본과 같은 것: 이 40개와 이 모양(20도 갈고리꼴), 두 폴의 길이와 코, 레버 두 팔의 비, 받침점 자리, 흔들리는 각 37.6도. 모두 같은 배율(1 단위 = 61.25 mm)로 키우고,
#   받침점이 뒤판 구멍에 오게 장치 전체를 0.93도 돌림(두 축 사이가 가로 20, 세로 70). 폴이 제 무게로만 내려앉는 것도 원본과 같음.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 크랭크와 연결봉(판화에 없는 보충)을 빼고 손으로 레버를 흔듦, 멈춤 기둥, 바퀴를 붙잡는 누름 판, 폴 등을 두껍게, 빗장.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 바퀴 좌표는 바퀴 축이 원점.
# 레버 각 g(도): 0 = 가운데, + = 손잡이가 올라간 쪽(폴 핀은 내려감). 바퀴 각 rho 는 반시계 +. 폴 각 lam = 핀에서 코 쪽으로 가는 방향.
# 앞뒤(z) 쌓기: 받침판 0~5 · 미는 폴 5.3~10.3 · 갈고리 폴 10.6~18.3 · 바퀴 5.4~17.4 · 레버 판 18.6~27.2 · 빗장 · 손잡이 꼬치 끝 60.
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

NO = 206
NAME = "두 폴 래칫"
MODEL = "m206"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k206.ts K206) ═════════════════
M_FUL = (0.345, 1.1375)                           # 바퀴 축에서 본 레버 받침점
HOOK_PTS = [
    (0.9461, -0.0551), (0.8636, 0.011), (0.8564, 0.0139), (0.85, 0.0131), (0.8454, 0.0102), (0.8422, 0.0057), (0.841, -0.0004), (0.843, -0.0071), (0.8681, -0.0471), (0.8704, -0.0526), (0.871, -0.0595), (0.8692, -0.0662),
    (0.8652, -0.0718), (0.8596, -0.0758), (0.8446, -0.0793), (0.8035, -0.0865), (0.7343, -0.0955), (0.664, -0.101), (0.6071, -0.1026), (0.5639, -0.1022), (0.5201, -0.1003), (0.4763, -0.097), (0.4319, -0.092), (0.3872, -0.0854),
    (0.342, -0.0771), (0.266, -0.0593), (0.2199, -0.046), (0.1734, -0.0307), (0.1271, -0.0134), (0.0805, 0.0061), (0.054, 0.0188), (0.0505, 0.0226), (0.0416, 0.036), (0.0306, 0.0457), (0.0199, 0.0513), (0.0092, 0.0542),
    (-0.0015, 0.055), (-0.0132, 0.0534), (-0.0234, 0.0498), (-0.0328, 0.0441), (-0.0409, 0.0368), (-0.0478, 0.0272), (-0.0522, 0.0173), (-0.0546, 0.0066), (-0.0549, -0.0026), (-0.0537, -0.0119), (-0.0509, -0.0209),
    (-0.0471, -0.0284), (-0.0416, -0.036), (-0.0348, -0.0426), (-0.0272, -0.0478), (-0.0187, -0.0517), (-0.004, -0.0549), (0.0143, -0.0536), (0.0201, -0.0545), (0.0809, -0.0811), (0.1309, -0.1004), (0.1802, -0.1174),
    (0.2455, -0.1366), (0.2936, -0.1485), (0.3419, -0.1586), (0.3897, -0.1668), (0.4372, -0.1733), (0.5153, -0.1802), (0.5922, -0.1826), (0.6678, -0.1809), (0.7423, -0.1751), (0.7865, -0.1698), (0.8303, -0.1632), (0.8738, -0.1552),
    (0.9156, -0.1461), (0.9238, -0.1422), (0.9839, -0.1269), (0.9875, -0.1231), (0.9869, -0.118),]
PUSH_PTS = [
    (0.1153, 0.0035), (0.1847, 0.0265), (0.2397, 0.0419), (0.3073, 0.0577), (0.3737, 0.0699), (0.4392, 0.079), (0.5036, 0.085), (0.5794, 0.0887), (0.6668, 0.0884), (0.716, 0.0861), (0.7468, 0.0833), (0.7527, 0.0801),
    (0.7568, 0.0756), (0.8103, -0.0101), (0.8142, -0.0127), (0.8177, -0.0138), (0.8256, -0.0128), (0.8287, -0.0109), (0.8319, -0.0074), (0.834, 0.0003), (0.8329, 0.0053), (0.8036, 0.0888), (0.8034, 0.0946), (0.8098, 0.1528),
    (0.8091, 0.1556), (0.8072, 0.1578), (0.8044, 0.1588), (0.7595, 0.1632), (0.6951, 0.1673), (0.6302, 0.1691), (0.5774, 0.1686), (0.4975, 0.1648), (0.416, 0.1568), (0.3329, 0.1442), (0.291, 0.136), (0.248, 0.1264), (0.1904, 0.1115),
    (0.1324, 0.0939), (0.0734, 0.0734), (0.0234, 0.0538), (0.0166, 0.0529), (0.0059, 0.0547), (-0.0024, 0.0549), (-0.0104, 0.054), (-0.0183, 0.0519), (-0.0292, 0.0466), (-0.0394, 0.0383), (-0.0469, 0.0287), (-0.0521, 0.0176),
    (-0.0545, 0.0071), (-0.0549, -0.0037), (-0.0531, -0.0144), (-0.0493, -0.0244), (-0.0436, -0.0336), (-0.0362, -0.0414), (-0.0274, -0.0477), (-0.0176, -0.0521), (-0.0073, -0.0545), (0.0024, -0.0549), (0.0128, -0.0535),
    (0.0221, -0.0504), (0.0301, -0.046), (0.0366, -0.0411), (0.0431, -0.0342), (0.0507, -0.0234), (0.0574, -0.0188),]
H_W, H_P = "H5", "J12"
OW, OP = K.hole(H_W), K.hole(H_P)                 # 바퀴 축, 레버 받침점
F_ = (OP[0] - OW[0], OP[1] - OW[1])               # (20, 70)
SC = math.hypot(*F_) / math.hypot(*M_FUL)         # 61.25 mm / 단위
TURN = (math.atan2(F_[1], F_[0]) - math.atan2(M_FUL[1], M_FUL[0])) / DEG     # 장치 전체를 돌린 각
NT, PIT = 40, 9.0
RT, RR, D_TIP = 0.775 * SC, 0.705 * SC, 1.872778
HDIR = 19.916406 + TURN                           # 레버가 가운데일 때 손잡이 쪽 방향
AQ, AH = 0.366947 * SC, 0.75 * SC                 # 폴 핀 팔, 손잡이 팔
L_NOSE = {"hook": 0.855 * SC, "push": 0.82 * SC}  # 폴 핀에서 코 원 가운데까지
RN = 0.014 * SC                                   # 코 원 반지름
RC = 0.729457 * SC                                # 이골 구석에 앉은 코 가운데의 반지름
HOOK_BACK = 9.0
POCKET = (50.79, -3.65, 2.4)                      # 갈고리 폴 부리 안쪽을 크게 둥글린 자리(가운데, 반지름): 모서리에 힘이 덜 몰림
SWING = 18.8                                      # 레버가 가운데에서 한쪽으로 흔들리는 각
OUT = {"hook": -1, "push": 1}                     # 폴이 바퀴에서 들리는 쪽
KO = {"hook": "갈고리 폴", "push": "미는 폴"}

# ═════════════════ 앞뒤(z)·치수 ═════════════════
Z_BASE = 5.0
PZ = {"push": (5.3, 10.3), "hook": (10.6, 18.3)}  # 폴 두께
WZ0, WZ1 = 5.4, 17.4                              # 바퀴
WH0 = 5.2                                         # 바퀴 통 뒷면
NECK_Z = 4.0                                      # 바퀴 테가 지나는 자리의 받침판 두께
WEB_T = 2.6
LP0, LP1 = 18.6, 27.2                             # 레버 판
LHF = 38.1                                        # 레버 통 앞면
HB0, HB1 = 20.0, 31.6                             # 손잡이 구멍 바닥, 손잡이 턱 앞면
SK_BACK = -8.0
SK_W, SK_P, SK_HAN, SK_PIN, SK_B = 30, 50, 40, 20, (15, 30)
TIP = 60.0
CLR = 0.15                                        # 굴대 통 틈(한쪽)
TUBE_R = 9.6
TUBE_LOW = 7.5                                    # 미는 폴이 지나는 높이에서 레버 받침 기둥
HUB_R = {"wheel": 24.0, "lever": 14.0}
CAP_T, CAP_UP = 2.6, 0.2
CAP_R = 11.4
CAP_HW = K.FIT_D / 2 + 2.15
SLOT_HW = CAP_HW + 0.25
SLOT_H = 2.65                                     # 빗장 홈의 곧은 옆면 높이
CONE = 50.0
HOOK_TOE = (60.6, -2.8)                           # 갈고리 폴 코 뒤 모서리
HOOK_CUT = ((61.4, -9.0), (53.0, -18.2), (53.0, -23.0))
PUSH_NOSE = ((49.48, -0.4), (48.55, 0.6), (47.85, 1.3), (47.15, 2.0), (46.1, 3.0), (45.0, 4.0), (43.6, 5.0), (41.0, 5.6), (47.0, 6.5), (50.1, 1.0))       # 미는 폴 부리의 등(이의 비탈에 0.15 까지 다가감)
BOSS_K = 6.9                                      # 갈고리 폴 통 반지름(멈춤 벽 끝에 안 닿게 레버보다 작음)
BOSS_P = 7.2                                      # 폴 통 반지름
BOSS_H = 6.5                                      # 손잡이 턱 반지름
ARM_W = 13.0                                      # 레버 폭
RIM_IN = 38.4                                     # 바퀴 테 안쪽 반지름
SWEEP = {"hook": HOOK_BACK, "push": 5.0}                # 폴 등을 두껍게 한 양
MARK = (30.0, 3.0)                                # 바퀴 표시 구멍(축에서, 반지름)
# 멈춤 벽(레버 받침점 둘레 위쪽, 손잡이를 올릴 때)과 멈춤 턱(손잡이 팔 아래, 내릴 때): 안팎 반지름, 앞면 높이, 받침점에서 본 방향
POST_H = 8.0                                      # 멈춤 턱의 폭
WALL_R, WALL_Z, WALL_A = (15.0, 23.0), 24.0, (50.0, 120.0)
POST_R, POST_A = (33.0, 42.0), (-45.0, 10.0)     # 멈춤 턱(손잡이 쪽 팔 아래): 안팎 반지름, 받침점에서 본 방향
STOP = SWING
# 누름 판(바퀴 테 안쪽을 미는 휘는 판)
LEAF_R, LEAF_T, LEAF_H = 32.2, 3.6, 14.0
LEAF_A = (300.0, 190.0)                           # 뿌리, 끝(바퀴 축에서 본 방향)
LEAF_D = 1.05                                     # 끼웠을 때 휘는 양
PAD_W = 5.0
LEAF_TOL = (0.1, 0.35)                            # 두께가 얇거나 두껍게 뽑히는 양, 바퀴가 굴대 틈만큼 밀리고 테가 크거나 작게 뽑혀 휨이 달라지는 양

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK, LIM_R = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1, 10.0 / 1.1       # 층 사이, 눕힌 판, 꼬치, 늘 휜 채 두는 판(n186 과 같음)
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
FING_L, FING_NEED = 15.0, 12.0 * 1.1
TOL_V = 0.01
Z_TIP = HB0 + SK_HAN
RHO = 1.24e-3                                     # g / 세제곱 mm
G_ACC = 9.81e-3                                   # 뉴턴 / g
E_LO, E_HI, CREEP = 2000.0, 3500.0, 0.3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=48):
    return Point(*c).buffer(r, n)


def pol(r, deg, c=(0.0, 0.0)):
    return c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _place(m, deg, c):
    return m.rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


def _at(g, deg, c):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), *c)


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _x(a, b):
    return a[0] * b[1] - a[1] * b[0]


# ═════════════════ 평면 윤곽 ═════════════════
@lru_cache(None)
def teeth_outline():
    """이 40개 둘레(원본 wheelOutline206 과 같은 식): 이뿌리 → 비탈 → 이끝 → 20도 기운 곧은 면"""
    pts = []
    for k in range(NT):
        pts += [pol(RR, k * PIT), pol(RT, (k + 1) * PIT + D_TIP)]
    return Polygon(pts)


@lru_cache(None)
def made_teeth():
    """실제로 만드는 이: 이끝은 0.25, 이골 구석은 0.8 둥글림(폴 코 원 0.86 보다 작아 코가 앉는 자리는 그대로)"""
    return teeth_outline().buffer(-0.25, 8).buffer(0.25, 8).buffer(0.8, 16).buffer(-0.8, 16)


def root_fill():
    """이골을 둥글린 살이 폴 코(반지름 RN)가 닿을 수 있는 자리로 들어간 넓이. 0 이면 움직임이 원본 이와 같음"""
    t = teeth_outline()
    reach = circ(RT + 6.0, n=256).difference(t).buffer(-RN, 32).buffer(RN, 32)
    return made_teeth().intersection(reach).area


def pin_at(g, off=(0.0, 0.0)):
    """폴 핀(바퀴 축이 원점)"""
    q = pol(AQ, HDIR + 180 + g, F_)
    return q[0] + off[0], q[1] + off[1]


def _swept(g, dy, n=24):
    return unary_union([affinity.translate(g, 0.0, dy * i / n) for i in range(n + 1)]).buffer(0.05).buffer(-0.05)


@lru_cache(None)
def pawl_plan(kind):
    """폴(핀이 원점, +x 가 코 쪽). 코와 이에 거는 앞면은 원본 점열 그대로, 등과 부리 뒤쪽을 두껍게(이가 지나는 자리에서 0.15 이상 띄움). 미는 폴은 레버 받침 기둥이 지나는 곳을 비움"""
    g = Polygon([(x * SC, y * SC) for x, y in (HOOK_PTS if kind == "hook" else PUSH_PTS)]).buffer(0)
    raw = g
    if kind == "hook":
        b = _swept(g.intersection(box(0, -30, 62, 30)).difference(box(50.0, -4.6, 62, 30)), -SWEEP["hook"])
        g = unary_union([g, b, circ(BOSS_K), Polygon([(53.05, 0.62), HOOK_TOE, (61.4, -9.0), (53.0, -18.2), (46.0, -18.2), (50.0, -9.0)])]).buffer(1.5).buffer(-1.5).difference(unary_union([Polygon([HOOK_TOE, *HOOK_CUT, (80.0, -23.0), (80.0, HOOK_TOE[1])]), circ(POCKET[2], POCKET[:2]), Polygon([(-2.0, -7.1), (24.0, -19.6), (24.0, -30.0), (-9.0, -30.0), (-9.0, -7.1)])])).union(circ(BOSS_K))
    else:
        b = _swept(g.intersection(box(8, -30, 50.0, 30)).difference(box(45.8, -30, 60, 5.5)), SWEEP["push"])
        g = unary_union([g, b, circ(BOSS_P), box(4.0, 3.0, 21.0, 8.4), Polygon([(11.0, 3.0), (11.0, -1.3), (15.1, 1.25), (16.2, 1.0), (20.4, 1.4), (21.0, 3.6), (22.0, 5.0)]), Polygon([(50.0, 3.6), (51.9, 4.9), (51.9, 10.0), (48.0, 10.0), (48.0, 3.6)])]).buffer(1.5).buffer(-1.5)
        keep = unary_union([circ(TUBE_LOW + 0.9, p) for p in _ful_path()])
        rim = unary_union([_at(circ(RT + 0.9, n=96), -s[3], pol(math.hypot(*pin_at(s[0])), math.degrees(math.atan2(-pin_at(s[0])[1], -pin_at(s[0])[0])) - s[3])) for s in cycle()[::6]])
        g = g.union(_swept(raw.intersection(box(0, -30, 38, 30)), -3.0).difference(rim)).union(raw)
        g = g.difference(keep.buffer(0.5)).buffer(-1.7).buffer(1.7).union(raw).union(Polygon(PUSH_NOSE)).buffer(0.4).buffer(-0.4)
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area).difference(K.turn_hole()).simplify(0.004)


@lru_cache(None)
def _ful_path():
    """미는 폴에서 본 레버 받침점이 지나는 자리들(한 왕복 흉내에서)"""
    out = []
    for s in cycle()[::6]:
        q = pin_at(s[0])
        out.append(tuple(np.array(shapely.get_coordinates(affinity.rotate(Point(F_[0] - q[0], F_[1] - q[1]), -s[3], origin=(0, 0)))[0])))
    return tuple(out)


# ═════════════════ 움직임 흉내(바퀴 윤곽과 코 원의 닿음을 풂) ═════════════════
@lru_cache(None)
def _fat():
    b = teeth_outline().buffer(RN - 0.002, 32)
    shapely.prepare(b)
    return b


class Sim:
    """레버 각 g 를 조금씩 옮기며 두 폴(제 무게로 내려앉음)과 바퀴를 풂. 오르는 폴 핀은 갈고리 폴이, 내리는 폴 핀은 미는 폴이 이의 곧은 면을 밂.
    drag: 헛도는 폴이 바퀴를 거꾸로 끌고 갈 만큼 바퀴가 가볍게 돌 때. off: 폴 핀이 틈 때문에 밀린 양, wo: 바퀴 축이 밀린 양"""

    def __init__(self, drag=False, rho=0.0, off=None, wo=(0.0, 0.0), g=SWING):
        self.drag, self.rho, self.g, self.wo = drag, rho, g, wo
        self.off = off or {"hook": (0.0, 0.0), "push": (0.0, 0.0)}
        self.lam, self.bad = {}, 0
        for k in OUT:
            q = pin_at(g)
            lam = math.atan2(-q[1], -q[0]) / DEG + OUT[k] * 60
            while not self.hit(k, lam - OUT[k] * 0.02):
                lam -= OUT[k] * 0.02
            self.lam[k] = lam

    def nose(self, k, lam=None, g=None):
        q = pin_at(self.g if g is None else g, self.off[k])
        x, y = pol(L_NOSE[k], self.lam[k] if lam is None else lam, q)
        return x - self.wo[0], y - self.wo[1]

    def hit(self, k, lam=None, rho=None):
        x, y = self.nose(k, lam)
        r = -(self.rho if rho is None else rho) * DEG
        return bool(shapely.contains_xy(_fat(), x * math.cos(r) - y * math.sin(r), x * math.sin(r) + y * math.cos(r)))

    def settle(self, k):
        o, lam, n = OUT[k], self.lam[k], 0
        up = self.hit(k)
        while (self.hit(k, lam) if up else not self.hit(k, lam - o * 0.02)) and n < 3000:
            lam += o * 0.02 if up else -o * 0.02
            n += 1
        self.bad += n >= 3000
        lo, hi = lam - o * 0.02, lam
        for _ in range(8):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if self.hit(k, m) else (lo, m)
        self.lam[k] = hi

    def step(self, g):
        dr, idle = ("hook", "push") if g < self.g else ("push", "hook")
        self.g = g
        if self.hit(dr) and self.hit(dr, self.lam[dr] + OUT[dr] * 0.5):      # 살짝 들어도 안 풀리면 이의 곧은 면을 민 것
            r = 9.0
            for e in (0.0, 0.03, 0.06, 0.1, 0.15, 0.2):                      # 비탈에 얹힌 몫만큼만 들림
                r = next((0.01 * i for i in range(1, 60) if not self.hit(dr, self.lam[dr] + OUT[dr] * e, self.rho - 0.01 * i)), 9.0)
                if r < 9.0:
                    self.lam[dr] += OUT[dr] * e
                    break
            self.bad += r == 9.0
            r = 0.0 if r == 9.0 else r
            self.rho -= r
        self.settle(idle)
        self.settle(dr)
        for _ in range(60 if self.drag else 0):
            r = self.rho + 0.02
            if any(self.hit(k, rho=r) and self.hit(k, self.lam[k] + OUT[k] * 0.05, rho=r) for k in OUT):
                break
            self.rho = r
            self.settle("hook")
            self.settle("push")

    def stroke(self, a, b, n):
        out = []
        for i in range(1, n + 1):
            self.step(a + (b - a) * i / n)
            out.append((self.g, self.rho, self.lam["hook"], self.lam["push"], b < a))
        return out


@lru_cache(None)
def cycle(n=188):
    """되풀이되는 한 왕복(둘째 왕복): [(레버 각, 바퀴 각, 갈고리 폴 각, 미는 폴 각, 폴 핀이 오르는가)]"""
    s = Sim()
    s.stroke(SWING, -SWING, n)
    s.stroke(-SWING, SWING, n)
    return tuple(s.stroke(SWING, -SWING, n) + s.stroke(-SWING, SWING, n))


@lru_cache(None)
def sim_table():
    """여러 놀음에서 세 왕복: [(이름, 왕복마다 돈 각, 오를 때, 내릴 때, 가장 많이 되돌아간 각, 못 푼 걸음)]"""
    out, cases = [], [("제자리", (0.0, 0.0), (0.0, 0.0), SWING, SWING)]
    r1, r2 = CLR + (K.TURN_D - K.SKEWER_D) / 2, CLR
    for i in range(8):
        a = 45.0 * i
        cases.append((f"{a:.0f}도 쪽으로 밀림", pol(r1, a), pol(r2, a + 180), SWING + (0.5 if i % 2 else -0.5), SWING + (-0.5 if i % 4 < 2 else 0.5)))
    for nm, o, w, hi, lo in cases:
        for drag in (False, True):
            s = Sim(drag, 0.0, {"hook": o, "push": o}, w, hi)
            s.stroke(hi, -lo, 94)
            s.stroke(-lo, hi, 94)
            for _ in range(2):
                r0 = s.rho
                a = s.stroke(hi, -lo, 94)
                r1_ = s.rho
                b = s.stroke(-lo, hi, 94)
                rr = [r0] + [q[1] for q in a + b]
                back = max(max(rr[i:]) - rr[i] for i in range(0, len(rr), 2))
                out.append((nm, drag, r0 - s.rho, r0 - r1_, r1_ - s.rho, back, s.bad))
    return out


# ═════════════════ 누름 판(휘는 판) ═════════════════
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


@lru_cache(4)
def leaf_solid(bent=True):
    """뿌리 덩이까지(바퀴 축이 원점). 머리 위쪽은 45도로 깎아 바퀴가 위에서 밀어 넣어지게"""
    m = K.prism(leaf_plan(bent), 0.0, LEAF_H - 4.4)
    for i in range(11):
        m = m + K.prism(leaf_plan(bent, 0.4 * (i + 1)), LEAF_H - 4.41 + 0.4 * i, LEAF_H - 4.4 + 0.4 * (i + 1))
    a0 = LEAF_A[0]
    root = Polygon([pol(r, a0 + d) for r, d in ((25.0, 0.0), (LEAF_R + 3.0, 0.0), (LEAF_R + 3.6, 6.0), (LEAF_R + 3.0, 14.0), (25.0, 14.0))])
    return m + K.prism(root, 0.0, LEAF_H)


# ═════════════════ 입체 ═════════════════
def slot_plan(top):
    """굴대 통 끝 빗장 홈의 단면: 바닥은 곧게, 그 위는 50도 비탈로 좁아져 빗장이 앞으로 못 나옴"""
    s0, s1, h = top + 0.1, top + SLOT_H, top + 5.6
    dy = (h - s1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, s0), (SLOT_HW, s0), (SLOT_HW, s1), (SLOT_HW - dy, h), (-SLOT_HW + dy, h), (-SLOT_HW, s1)])


TOP = {"wheel": WZ1, "lever": LHF}
HEAD = 4.6                                                                    # 굴대 통이 부품 앞면보다 나온 높이
BAR_UP = SLOT_H + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (CAP_UP + CAP_T)   # 빗장이 앞으로 밀려 비탈에 걸릴 때까지
FWD = CAP_UP + BAR_UP                                                         # 바퀴·레버가 앞으로 노는 양


@lru_cache(None)
def cap_local():
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, 0.0, CAP_T) - _cyl(K.FIT_D / 2, -1.0, CAP_T + 1, 0, 0, 48)


@lru_cache(None)
def wall_plan():
    """멈춤 벽 둘(레버 받침점이 원점): 손잡이 쪽 팔의 윗변은 위쪽 벽에, 아랫변은 아래쪽 턱에 닿음. 폴 핀 쪽에는 벽이 없어 폴 통과 벽 사이에 손가락이 끼지 않음"""
    out = []
    for (r0, r1), (a0, a1), s in ((WALL_R, WALL_A, 1), (POST_R, POST_A, -1)):
        a = [a0 + (a1 - a0) * i / 40 for i in range(41)]
        g = Polygon([pol(r1, q) for q in a] + [pol(r0, q) for q in a[::-1]]).difference(affinity.rotate(lever_plan(), HDIR + s * STOP, origin=(0, 0)))
        g = max(getattr(g, "geoms", [g]), key=lambda q: q.area)
        if s < 0:
            g = g.intersection(affinity.rotate(box(0.0, -ARM_W / 2 - POST_H, 60.0, 0.0), HDIR - STOP, origin=(0, 0)))
        out.append(g)
    return unary_union(out)


@lru_cache(None)
def push_room():
    """레버 받침점에서 본, 미는 폴이 한 왕복 동안 지나는 자리(틈까지)"""
    out = []
    for s in cycle()[::4]:
        q = pin_at(s[0])
        out.append(_at(pawl_plan("push"), s[3], (q[0] - F_[0], q[1] - F_[1])))
    return unary_union([Polygon(g.exterior) for g in out]).buffer(0.9)


@lru_cache(None)
def low_plan():
    """레버 통 뒤를 받치는 기둥(레버 받침점이 원점): 미는 폴이 지나는 쪽만 깎음"""
    g = circ(HUB_R["lever"]).difference(push_room()).buffer(-1.5).buffer(1.5)
    return next(q for q in getattr(g, "geoms", [g]) if q.contains(Point(0.0, 6.5)))


def seat_min(nm):
    """바퀴·레버 뒤를 받치는 면의 가장자리가 축에서 가장 가까운 거리(가장 나쁜 쪽으로 기울 때의 받침)"""
    return HUB_R["wheel"] if nm == "wheel" else low_plan().convex_hull.exterior.distance(Point(0.0, 0.0))


PEGS = ((-30.0, 70.0), (40.0, -40.0))             # E12, L1. 받침판을 뒤판에 더 붙드는 꼬치 자리
STANCE = ((-58.0, -8.0, 58.0, 8.0), (-26.0, -9.0, 26.0, 21.0))


GUARD_R, GUARD_A, GUARD_Z = (RT + 1.5, RT + 10.0), 180.0, 18.0     # 울타리: 안팎 반지름, 아래 끝 방향, 앞면 높이


@lru_cache(None)
def guard_plan():
    """갈고리 폴 코 바로 아래의 울타리(바퀴 축이 원점): 폴이 가장 내려왔을 때 1 mm 아래에 있어 폴과의 틈에 손가락이 들어갈 만큼 벌어지지 않음"""
    room = unary_union([Polygon(_at(pawl_plan("hook"), s[2], pin_at(s[0])).exterior) for s in cycle()[::4]]).buffer(1.0)
    a = [GUARD_A - 32.0 + i for i in range(74)]
    g = Polygon([pol(GUARD_R[1], q) for q in a] + [pol(GUARD_R[0], q) for q in a[::-1]]).difference(room)
    p, d = pol(GUARD_R[0], GUARD_A), pol(1.0, GUARD_A - GUARD_CUT)
    g = g.difference(Polygon([pol(30.0, GUARD_A), p, (p[0] + 40 * d[0], p[1] + 40 * d[1]), pol(90.0, GUARD_A + 70), pol(60.0, GUARD_A + 90)]))
    g = max(getattr(g, "geoms", [g]), key=lambda q: -q.centroid.y).buffer(-1.0).buffer(1.0)
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


CRADLE = ((236.0, 341.0), -51.5, 43.0)             # 바퀴 아래 울타리: 두 끝 방향, 아래 변(바닥판 바로 위), 받침판 쪽 안쪽 반지름


@lru_cache(None)
def cradle_plan():
    """바퀴 아래와 바닥판 사이를 메운 울타리(바퀴 축이 원점): 바퀴와 바닥판 사이로 손가락이 끌려 들어가지 않음. 두 끝은 곧게 내려와 손가락이 바깥으로 밀려남"""
    (a, b), y, _ = CRADLE
    g = box(pol(GUARD_R[0], a)[0], y, pol(GUARD_R[0], b)[0], -20.0).difference(circ(GUARD_R[0], n=128)).buffer(-0.6).buffer(0.6)
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


GUARD_CUT = 40.0                                  # 울타리 아래 끝을 바깥으로 들어 올린 각


@lru_cache(None)
def base_plan():
    """받침판(바퀴 축이 원점)"""
    qs = [circ(BOSS_P + 1.0, pin_at(g)) for g in (SWING, 0.0, -SWING)]
    g = [circ(28.0), unary_union([circ(22.0), circ(22.0, F_)]).convex_hull, unary_union(qs + [circ(9.0, F_)]).convex_hull]
    g += [affinity.translate(wall_plan().buffer(1.5), *F_), Polygon([PEGS[0], F_, (10.0, 36.0), (-30.0, 30.0), (-46.0, 24.0)]).difference(circ(CRADLE[2], n=96))]       # 갈고리 폴 뒤는 받침판으로 다 막아 폴과 판 모서리 사이에 손가락이 끼지 않음
    boss = [circ(BOSS_H + 1.5, pol(AH, HDIR + STOP * i / 6, F_)) for i in range(-6, 7)]
    g += [unary_union([unary_union([boss[i], boss[i + 1], circ(20.0, F_)]).convex_hull for i in range(12)])]       # 손잡이 턱이 지나는 자리 뒤를 다 막음: 받침판 모서리와 손잡이 사이에 손가락이 끼지 않음
    g += [box(F_[0] + x0, F_[1] + y0, F_[0] + x1, F_[1] + y1).buffer(-3).buffer(3) for x0, y0, x1, y1 in STANCE]
    g += [unary_union([guard_plan().buffer(1.0), circ(8.0, PEGS[0])]).convex_hull.difference(circ(RT + 1.0, n=96))]
    a, r, y = LEAF_A[0], CRADLE[2], CRADLE[1]
    low = unary_union([cradle_plan().buffer(1.0), cradle_plan().convex_hull.difference(circ(r, n=96)), Polygon([(0.0, 0.0), pol(60.0, a - 1.0), pol(60.0, a + 26.0)]).intersection(cradle_plan().convex_hull.union(circ(GUARD_R[0])))]).intersection(box(-90, y, 90, 0))
    return unary_union([unary_union(g).buffer(3.0).buffer(-3.0), low]).buffer(-0.5).buffer(0.5)


def _tube(top, z0):
    return _cyl(TUBE_R, z0, top + HEAD, 0, 0, 96) - K.prism(slot_plan(top), -15.0, 15.0).rotate((90.0, 0.0, 90.0))


CONE_H = TUBE_R - TUBE_LOW + 0.21                 # 허리에서 굴대 통으로 넓어지는 비탈(45도 안쪽)


@lru_cache(None)
def base_core():
    """받침판(조립 좌표, 누름 판은 뺌)"""
    m = K.prism(base_plan(), 0.0, Z_BASE) - K.prism(circ(RT + 1.5, n=96).difference(circ(RIM_IN - 2.0, n=96)), NECK_Z, Z_BASE + 1.0)
    u = K.prism(low_plan(), Z_BASE - 0.01, LP0 - 0.2) + _tube(TOP["lever"], LP0 - 0.21) + K.prism(wall_plan(), Z_BASE - 0.01, WALL_Z) + mf.Manifold.cylinder(CONE_H, TUBE_LOW - 0.2, TUBE_R, 96).translate((0.0, 0.0, LP0 - 0.2 - CONE_H))
    m = m + _tube(TOP["wheel"], Z_BASE - 0.01) + u.translate((*F_, 0.0)) + K.prism(guard_plan(), Z_BASE - 0.01, GUARD_Z) + K.prism(cradle_plan(), Z_BASE - 0.01, GUARD_Z)
    for o in ((0.0, 0.0), F_, *PEGS):
        m = m - _cyl(K.FIT_D / 2, -1.0, 60.0, *o, 32)
    return m.translate((*OW, 0.0))


def base_asm(bent=True):
    return base_core() + leaf_solid(bent).translate((*OW, 0.0))


@lru_cache(None)
def wheel_local():
    m = K.prism(made_teeth().difference(circ(RIM_IN, n=96)), WZ0, WZ1) + _cyl(RIM_IN + 0.5, WZ1 - WEB_T, WZ1, n=128) + _cyl(HUB_R["wheel"], WH0, WZ1, n=96)
    return m - _cyl(TUBE_R + CLR, 0.0, 40.0, n=96) - _cyl(MARK[1], 0.0, 40.0, *pol(MARK[0], 90.0), 48)


@lru_cache(None)
def pawl_local(kind):
    z0, z1 = PZ[kind]
    m = K.prism(pawl_plan(kind), z0, z1)
    return m


@lru_cache(None)
def skirt_plan():
    """레버의 폴 쪽 팔에서 바퀴 앞으로 드리운 가리개(레버 좌표): 레버와 바퀴 사이에 손가락이 들어갈 틈을 없앰"""
    q = pin_at(0.0)
    a = math.degrees(math.atan2(-q[1], -q[0])) - HDIR
    e = pol(SKIRT[0], a, (-AQ, 0.0))
    q = affinity.rotate(Point(SKIRT_P[0] - F_[0], SKIRT_P[1] - F_[1]), -HDIR, origin=(0, 0))
    return unary_union([circ(BOSS_P, (-AQ, 0.0)), circ(SKIRT[1], e), circ(SKIRT[1], (q.x, q.y)), circ(HUB_R["lever"] - 0.5)]).convex_hull


SKIRT_P = (24.0, 45.0)                            # 레버가 가운데일 때 가리개가 미는 폴과 바퀴 사이 틈을 앞에서 덮는 끝(바퀴 축에서). 지름 10 손가락은 비스듬히 레버 뒤로 들어갈 수 있음(검사 글의 참고)
SKIRT = (21.0, 5.0)                               # 폴 핀에서 가리개 끝 원까지, 그 반지름


@lru_cache(None)
def lever_plan():
    """레버(받침점이 원점, +x 가 손잡이 쪽)"""
    return unary_union([K.stadium((-AQ, 0), (AH, 0), ARM_W), circ(HUB_R["lever"]), circ(BOSS_P, (-AQ, 0)), skirt_plan()]).buffer(2.0).buffer(-2.0)


@lru_cache(None)
def lever_local():
    m = K.prism(lever_plan(), LP0, LP1) + _cyl(HUB_R["lever"], LP0, LHF, n=96) + _cyl(BOSS_H, LP0, HB1, AH, 0)
    return m - _cyl(TUBE_R + CLR, 0.0, 60.0, n=96) - _cyl(K.FIT_D / 2, HB0, 60.0, AH, 0, 32) - _cyl(K.FIT_D / 2, 0.0, 60.0, -AQ, 0, 32)


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for o in (OW, OP, *map(K.hole, H_B)):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *o, 32)
    return b


# ═════════════════ 조립(자세마다) ═════════════════
H_B = ("E12", "L1")                               # 받침판을 더 붙드는 꼬치 구멍
STATIC = ("받침 꼬치 1", "받침 꼬치 2", "받침판", "바퀴 빗장", "레버 빗장", "바퀴 축 꼬치", "레버 축 꼬치", "뒤판", "바닥판")


@lru_cache(None)
def statics():
    return {"받침판": base_asm(), "바퀴 빗장": cap_local().translate((*OW, TOP["wheel"] + CAP_UP)), "레버 빗장": cap_local().translate((*OP, TOP["lever"] + CAP_UP)),
            "바퀴 축 꼬치": _sk(*OW, SK_BACK, SK_BACK + SK_W), "레버 축 꼬치": _sk(*OP, SK_BACK, SK_BACK + SK_P), "뒤판": board_solid(),
            **{f"받침 꼬치 {i + 1}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_B[i]) for i, h in enumerate(H_B)},
            "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}


def pin_xy(g):
    q = pin_at(g)
    return q[0] + OW[0], q[1] + OW[1]


def hand_xy(g):
    return pol(AH, HDIR + g, OP)


def movers(s):
    g, rho, lh, lp, _ = s
    d = {"바퀴": _place(wheel_local(), rho, OW), "레버": _place(lever_local(), HDIR + g, OP), "갈고리 폴": _place(pawl_local("hook"), lh, pin_xy(g)), "미는 폴": _place(pawl_local("push"), lp, pin_xy(g))}
    d["폴 꼬치"] = _sk(*pin_xy(g), LP1 - SK_PIN, LP1)
    d["손잡이 꼬치"] = _sk(*hand_xy(g), HB0, Z_TIP)
    return d


def all_solids(s):
    return {**movers(s), **statics()}


@lru_cache(None)
def overlaps(step=4):
    worst, who, sts = 0.0, "", cycle()[::step] + (cycle()[187],)
    for i, s in enumerate(sts):
        d = all_solids(s)
        for p, q in itertools.combinations(d, 2):
            if (p, q) == ("뒤판", "바닥판") or (p in STATIC and q in STATIC and i):
                continue
            v = hit(d[p], d[q])
            if v > worst:
                worst, who = v, f"{p}~{q} {s[0]:.1f}도"
    return worst, who, len(sts)


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
R_J = TUBE_R + CLR                                # 레버·바퀴 구멍 반지름
R_PIN = K.TURN_D / 2
G_ALL = [SWING - 2 * SWING * i / 376 for i in range(377)]                     # 0.1도 간격


@lru_cache(None)
def seat(kind, g):
    """폴 코가 이골 구석에 앉아 이를 미는 자리: (코 가운데, 미는 힘 방향, 레버 받침점까지 팔, 바퀴 축까지 팔). 폴은 두 점(핀, 코)에서만 힘을 받아 힘이 그 둘을 잇는 줄 위에 있음"""
    q = pin_at(g)
    d, L = math.hypot(*q), L_NOSE[kind]
    a = (d * d + RC * RC - L * L) / (2 * d)
    h = math.sqrt(RC * RC - a * a) * (1 if kind == "hook" else -1)
    c = ((q[0] * a - q[1] * h) / d, (q[1] * a + q[0] * h) / d)
    s = -1.0 if kind == "hook" else 1.0                                       # 갈고리 폴은 이를 핀 쪽으로 당기고 미는 폴은 밂
    u = (s * (c[0] - q[0]) / L, s * (c[1] - q[1]) / L)
    return c, u, abs(_x((q[0] - F_[0], q[1] - F_[1]), u)), abs(_x(c, u))


def leaf_force(mu, weak=False):
    """바퀴가 시계 방향으로 돌 때, 반대로 끌릴 때 누름 판이 미는 힘 가운데 작은 값과 큰 값. weak: 무른 플라스틱, 얇게 뽑힘, 자리가 어긋나 덜 휨, 30퍼센트 늘어짐이 모두 겹친 때. 아니면 단단하고 두껍고 더 휜 때"""
    t, d = LEAF_TOL
    v = [leaf_state(E_LO, s * mu, LEAF_T - t, LEAF_D * (1 - CREEP) - d)[0] if weak else leaf_state(E_HI, s * mu, LEAF_T + t, LEAF_D + d)[0] for s in (1, -1)]
    return min(v), max(v)


def brake(mu, weak=False):
    """누름 판이 바퀴를 붙잡는 돌림힘(테 마찰과, 그 힘이 굴대에서 만드는 마찰). 약할 때는 두 쪽 가운데 작은 값, 셀 때는 바퀴를 제 방향(시계)으로 돌릴 때 드는 값"""
    return mu * (leaf_force(mu, True)[0] if weak else leaf_state(E_HI, mu, LEAF_T + LEAF_TOL[0], LEAF_D + LEAF_TOL[1])[0]) * (RIM_IN + R_J)


@lru_cache(None)
def pawl_load(kind, mu):
    """이를 미는 힘의 가장 큰 값과 그 레버 각: 손 10 뉴턴이 손잡이를 밀 때. 바퀴를 붙잡는 손은 이끝에서 50 뉴턴까지(그보다 세면 바퀴가 돎)"""
    best = (0.0, 0.0)
    for g in G_ALL:
        _, _, al, aw = seat(kind, g)
        by_hand = HAND * AH / (al + mu * (R_J + R_PIN) + 1e-9)
        by_hold = (HOLD * RT + mu * R_J * HOLD + brake(mu)) / (aw - mu * (R_J + R_PIN))
        p = min(by_hand, by_hold)
        if p > best[0]:
            best = (p, g)
    return best


MASS_SK = 0.7e-3                                  # 대나무 g / 세제곱 mm


@lru_cache(None)
def masses():
    """속이 꽉 찬 무게(g)와 무게 중심(부품 좌표)"""
    out = {}
    for nm, m in (("바퀴", wheel_local()), ("레버", lever_local()), ("hook", pawl_local("hook")), ("push", pawl_local("push"))):
        t = K.to_mesh(m)
        out[nm] = (float(t.volume) * RHO, tuple(float(v) for v in t.center_mass))
    return out


def cg_arm(kind, lam):
    """폴 무게가 코를 바퀴 쪽으로 누르는 팔(mm, + 면 내려앉는 쪽)"""
    c = masses()[kind][1]
    x = c[0] * math.cos(lam * DEG) - c[1] * math.sin(lam * DEG)
    return -x * -OUT[kind] if kind == "hook" else x


def contact(kind, s):
    """그 자세에서 코가 바퀴에 닿은 점과 폴이 받는 쪽 법선, 핀(바퀴 축이 원점), 바퀴와의 틈"""
    q, lam = pin_at(s[0]), s[2 if kind == "hook" else 3]
    c = pol(L_NOSE[kind], lam, q)
    r = -s[1]
    a = pol(math.hypot(*c), math.degrees(math.atan2(c[1], c[0])) + r)
    e = teeth_outline().exterior
    p = e.interpolate(e.project(Point(a)))
    d = math.hypot(a[0] - p.x, a[1] - p.y)
    n = pol(1.0, math.degrees(math.atan2(a[1] - p.y, a[0] - p.x)) - r)
    return pol(math.hypot(p.x, p.y), math.degrees(math.atan2(p.y, p.x)) - r), n, q, d - RN


@lru_cache(None)
def slide_rows():
    """헛도는 폴이 이를 타고 가는 자세마다: (폴, 레버 각, 들리려는 팔, 마찰 팔(마찰 1 에), 이 힘 1 이 바퀴를 거꾸로 끄는 팔 둘, 무게 팔)"""
    out, c = [], cycle()
    for i in range(1, len(c)):
        s0, s1 = c[i - 1], c[i]
        kind = "push" if s1[4] else "hook"
        p, n, q, gap = contact(kind, s1)
        j = 2 if kind == "hook" else 3
        if gap > 0.03 or s0[4] != s1[4] or (s1[j] - s0[j]) * OUT[kind] < 0.004:      # 들리는 걸음만(내려앉는 걸음은 무게가 함)
            continue
        # 코의 미끄러지는 쪽: 갈고리 폴은 반시계, 미는 폴은 반시계로 이를 거슬러 감(바퀴에서 볼 때)
        t = (-n[1], n[0])
        sg = 1.0 if _x(p, t) > 0 else -1.0
        t = (-sg * t[0], -sg * t[1])                                          # 폴이 받는 마찰(시계 쪽)
        r = (p[0] - q[0], p[1] - q[1])
        o = OUT[kind]
        out.append((kind, s1[0], o * _x(r, n), o * _x(r, t), -_x(p, n), -_x(p, t), cg_arm(kind, s1[2 if kind == "hook" else 3])))
    return tuple(out)


@lru_cache(None)
def slide_lock():
    """헛도는 폴이 이를 타 넘지 못하고 버티기 시작하는 마찰 계수(폴마다)"""
    return {k: min(r[2] / (R_PIN - r[3]) if r[3] < R_PIN and r[2] > 0 else (99.0 if r[2] > 0 else 0.0) for r in slide_rows() if r[0] == k) for k in OUT}


@lru_cache(None)
def slide_lock_play():
    """핀과 굴대 틈이 여덟 방향으로 몰렸을 때와, 바퀴가 헛도는 폴에 끌려갈 때까지"""
    worst = {k: 99.0 for k in OUT}
    r1, r2 = CLR + (K.TURN_D - K.SKEWER_D) / 2, CLR
    for i in range(8):
        off = pol(r1 + r2, 45.0 * i)
        s = Sim(False, 0.0, {"hook": off, "push": off})
        c = s.stroke(SWING, -SWING, 188) + s.stroke(-SWING, SWING, 188)
        e = teeth_outline().exterior
        for s0, s1 in zip(c[60:], c[61:]):
            kind = "push" if s1[4] else "hook"
            q = pin_at(s1[0], off)
            a = pol(L_NOSE[kind], s1[2 if kind == "hook" else 3], q)
            w = pol(math.hypot(*a), math.degrees(math.atan2(a[1], a[0])) - s1[1])
            p = e.interpolate(e.project(Point(w)))
            d = math.hypot(w[0] - p.x, w[1] - p.y)
            j = 2 if kind == "hook" else 3
            if d - RN > 0.03 or s0[4] != s1[4] or (s1[j] - s0[j]) * OUT[kind] < 0.004:
                continue
            n = pol(1.0, math.degrees(math.atan2(w[1] - p.y, w[0] - p.x)) + s1[1])
            pp = (a[0] - n[0] * d, a[1] - n[1] * d)
            t = (-n[1], n[0])
            sg = 1.0 if _x(pp, t) > 0 else -1.0
            t = (-sg * t[0], -sg * t[1])
            r, o = (pp[0] - q[0], pp[1] - q[1]), OUT[kind]
            b, f = o * _x(r, n), o * _x(r, t)
            worst[kind] = min(worst[kind], 0.0 if b <= 0 else (b / (R_PIN - f) if f < R_PIN else 99.0))
    return worst


def drag(mu):
    """헛도는 폴이 바퀴를 거꾸로 끄는 돌림힘의 가장 큰 값(폴 속이 꽉 찬 무게)"""
    best = 0.0
    for kind, _, b, f, bn, bt, arm in slide_rows():
        den = b + mu * f - mu * R_PIN
        if den <= 0:
            return float("inf")
        best = max(best, masses()[kind][0] * G_ACC * arm / den * (bn + mu * bt))
    return best


# ── 손잡이로 레버를 돌리기 ──
Z_MIDL = (LP0 + LHF) / 2
HUB_L = LHF - LP0
GRIPS = {"손잡이 턱 가까이": HB1 + FING_L / 2, "손잡이 끝": Z_TIP}
SLANT = {"곧게": (0.0, 0.0), "안팎으로 15도": (15.0, 0.0), "앞뒤로 15도": (0.0, 15.0)}


def lever_fric(z, side, fwd):
    """손 힘 1 이 레버 구멍 두 끝과 빗장(또는 턱)에 만드는 마찰 팔의 합(마찰 1 에): 구멍 두 끝이 받는 힘은 손잡이 높이와 앞뒤로 미는 힘이 기울이는 몫까지"""
    f_in, f_ax = math.cos(fwd * DEG), math.sin(fwd * DEG)
    m = f_in * (z - LP0) + f_ax * AH                                          # 뒤 끝을 축으로 한 돌림
    front = m / HUB_L
    return (front + abs(front - f_in)) * R_J + f_ax * CAP_R, AH * f_in * math.cos(side * DEG)


@lru_cache(None)
def lever_locks():
    """손잡이를 밀어도 레버가 안 돌기 시작하는 마찰 계수"""
    out = {}
    for (gn, z), (sn, (a, b)) in itertools.product(GRIPS.items(), SLANT.items()):
        f, arm = lever_fric(z, a, b)
        out[f"{gn} {sn}"] = arm / f
    return out


def hand_need(mu, z, side=0.0, fwd=0.0, extra=0.0):
    """한 왕복에서 레버를 천천히 돌리는 데 드는 손 힘의 가장 큰 값: 누름 판 마찰, 헛도는 폴, 레버와 폴 핀 마찰, 부품 무게"""
    f, arm = lever_fric(z, side, fwd)
    w = {k: v[0] * G_ACC for k, v in masses().items()}
    wt = (w["레버"] * abs(masses()["레버"][1][0]) + (w["hook"] + w["push"]) * AQ)          # 무게가 레버를 돌리는 몫(둘 다 막는 쪽으로)
    best = 0.0
    for g in G_ALL[::4]:
        for kind in OUT:
            _, _, al, aw = seat(kind, g)
            tb = brake(mu) + drag(mu) + mu * R_J * w["바퀴"] + extra
            p = tb / (aw - mu * (R_J + R_PIN))
            need = p * (al + mu * (R_J + R_PIN)) + mu * R_J * (w["레버"] + w["hook"] + w["push"]) + wt
            best = max(best, need / (arm - mu * f) if arm > mu * f else float("inf"))
    return best


# ═════════════════ 빠르게 흔들 때(시간 흉내) ═════════════════
@lru_cache(None)
def spin_inertia():
    """바퀴와 두 폴의 관성(축 둘레, g·제곱 mm)"""
    def about(m, c):
        t = K.to_mesh(m)
        t.density = RHO
        i, cm, ms = t.moment_inertia[2, 2], t.center_mass, t.mass
        return float(i + ms * ((cm[0] - c[0]) ** 2 + (cm[1] - c[1]) ** 2))
    return {"바퀴": about(wheel_local(), (0, 0)), "hook": about(pawl_local("hook"), (0, 0)), "push": about(pawl_local("push"), (0, 0))}


def fast_sim(rps, mu, slam, n=3, dt=2.5e-4):
    """레버를 1초에 rps 번 왕복(slam: 고른 빠르기로 가다 끝에서 갑자기 되돌아옴): 폴은 무게로 떨어지고(핀 마찰을 뺌), 폴 핀이 휘두르는 관성과, 바퀴가 제 힘으로 더 도는 것을 누름 판 마찰이 멈추는 것을 dt 초마다 풂.
    돌려줌: 왕복마다 돈 각, 가장 많이 더 돈 각"""
    s = Sim()
    I = spin_inertia()
    ms = masses()
    tb = brake(mu, True)
    v, vw, over = {"hook": 0.0, "push": 0.0}, 0.0, 0.0
    N = int(round(1.0 / rps / dt))
    gg = lambda t: SWING * (1 - 2 * (1 - abs(1 - 2 * (t % 1.0)))) if slam else SWING * math.cos(2 * math.pi * (t % 1.0))   # noqa: E731
    marks, qs = [s.rho], [pin_at(gg(-2 / N)), pin_at(gg(-1 / N))]
    for i in range(1, n * N + 1):
        g = gg(i / N)
        dr = "hook" if g < s.g else "push"
        s.g = g
        qs = [qs[1], pin_at(g)] if i == 1 else [qs[-1], pin_at(g)]
        acc = (0.0, 0.0)
        if i > 2 and not slam:
            w0 = 2 * math.pi * rps
            th = SWING * DEG * math.cos(2 * math.pi * i / N)
            q = (qs[1][0] - F_[0], qs[1][1] - F_[1])
            al, om = -th * w0 * w0, -SWING * DEG * w0 * math.sin(2 * math.pi * i / N)
            acc = (-al * q[1] - om * om * q[0], al * q[0] - om * om * q[1])
        # 바퀴가 제 힘으로 더 돎
        r0 = s.rho
        if vw > 0.0:
            vw = max(0.0, vw - tb * 1e6 / I["바퀴"] * dt)                     # 라디안/초
            s.rho -= vw * dt / DEG
        r1 = s.rho
        for k in OUT:
            c, lam = ms[k][1], s.lam[k]
            r = pol(math.hypot(c[0], c[1]), math.degrees(math.atan2(c[1], c[0])) + lam)
            f = (-acc[0], -9810.0 - acc[1])
            tq = ms[k][0] * _x(r, f) * -OUT[k]                                # + 면 내려앉는 쪽
            fr = mu * R_PIN * ms[k][0] * math.hypot(*f)
            v[k] += (tq - (fr if v[k] >= 0 else -fr)) / I[k] * dt
            new = lam - OUT[k] * v[k] * dt / DEG
            if s.hit(k, new):                                                 # 바퀴에 닿음: 미는 폴이면 이를 밀고, 아니면 들림
                s.lam[k] = lam
                if k == dr and s.hit(k) and s.hit(k, lam + OUT[k] * 0.4):
                    r_ = next((0.01 * j for j in range(1, 60) if not s.hit(k, lam, s.rho - 0.01 * j)), None)
                    e = 0.0
                    if r_ is None:
                        e, r_ = next(((e, 0.01 * j) for e in (0.03, 0.06, 0.1, 0.2) for j in range(1, 60) if not s.hit(k, lam + OUT[k] * e, s.rho - 0.01 * j)), (0.0, 0.0))
                    s.rho -= r_
                    s.lam[k] = lam + OUT[k] * e
                    vw = max(vw, (r0 - s.rho) * DEG / dt if r1 == r0 else vw)
                old = s.lam[k]
                s.settle(k)
                v[k] = min(0.0, -(s.lam[k] - old) * OUT[k] * DEG / dt * 0.0)
            else:
                s.lam[k] = new
        if vw > 0.0:
            over = max(over, r0 - s.rho)
        if i % N == 0:
            marks.append(s.rho)
    return [a - b for a, b in zip(marks, marks[1:])], s.bad


@lru_cache(None)
def fast_table():
    return {(rps, mu, sl): fast_sim(rps, mu, sl) for rps in (2.0,) for mu in (0.2, 0.5, 0.77) for sl in (False, True)}


def float_ratio(rps):
    """폴 핀이 휘두르는 가장 큰 빨라짐이 떨어지는 빨라짐의 몇 배인가"""
    return AQ * SWING * DEG * (2 * math.pi * rps) ** 2 / 9810.0


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m, flip=False):
    m = m.rotate((180.0, 0.0, 0.0)) if flip else m
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm(False)))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local(), True))
lever_make = lru_cache(None)(lambda: _flat(lever_local()))
hook_make = lru_cache(None)(lambda: _flat(pawl_local("hook")))
push_make = lru_cache(None)(lambda: _flat(pawl_local("push")))
cap_make = lru_cache(None)(lambda: _flat(cap_local()))

PARTS = [
    dict(file="206-base.stl", label="받침판(굴대 통 둘, 멈춤 벽과 턱, 울타리 둘, 누름 판이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 굴대 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="206-wheel.stl", label="래칫 바퀴(톱니 40개)", count=1, make=wheel_make, pose="막힌 앞면을 바닥에 놓고 움푹한 뒤쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="206-lever.stl", label="레버(흔드는 막대)", count=1, make=lever_make, pose="평평한 뒷면을 바닥에 놓고 둥근 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="206-hook.stl", label="갈고리 폴(긴 것)", count=1, make=hook_make, pose="납작하게 눕혀 뽑아요(서포트 없이)"),
    dict(file="206-push.stl", label="미는 폴(짧은 것)", count=1, make=push_make, pose="납작하게 눕혀 뽑아요(서포트 없이)"),
    dict(file="206-bar.stl", label="빗장(문빗장처럼 가로질러 막는 작은 막대)", count=2, make=cap_make, pose="납작하게 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(레버의 손잡이 구멍 끝까지)", at=[]),
    dict(len=SK_P, count=1, use="레버 축 꼬치(빗장과 굴대 통 속을 지나 뒤판에)", at=[H_P]),
    dict(len=SK_W, count=2, use="바퀴 축 꼬치(빗장과 굴대 통 속을 지나 뒤판에), 받침 꼬치(아래 울타리를 뒤판에 붙들어요)", at=[H_W, H_B[1]]),
    dict(len=SK_PIN, count=1, use="폴 꼬치(레버 구멍을 지나 두 폴을 달아요)", at=[]),
    dict(len=SK_B[0], count=1, use="받침 꼬치(받침판 왼쪽 팔을 뒤판에 붙들어요)", at=[H_B[0]]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수) — n157 과 같음"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y = c[:-1, 0], c[:-1, 1]
    xn, yn = c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


def vm_peak(m, v, n_ax, inertia, area, c, kt):
    """굽힘·전단·축 힘을 한꺼번에 받는 단면의 가장 큰 폰 미제스 응력(단면 높이를 따라 9곳) — n155 와 같음"""
    best = 0.0
    for k in range(9):
        y = c * k / 8.0
        sg = kt * abs(m) * y / inertia + abs(n_ax) / area
        tau = 1.5 * abs(v) / area * (1.0 - (y / c) ** 2)
        best = max(best, math.sqrt(sg * sg + 3.0 * tau * tau))
    return best


def _rect(m, v, n, b, h, kt=1.0):
    return vm_peak(m, v, n, b * h ** 3 / 12.0, b * h, h / 2.0, kt)


KT, KA = 1.5, 1.3                                 # 굽힘이 몰리는 몫: 이·부리·폴 몸통·굴대 뿌리, 레버 팔(둘 다 n155 와 같음)


def _segs(g, a, b):
    s = g.intersection(LineString([a, b]))
    return [q for q in getattr(s, "geoms", [s]) if q.length > 0.3]


def pawl_stress(kind, P, mu):
    """이를 미는 힘 P(핀과 코를 잇는 줄, 핀 마찰만큼 비켜 섬)를 받는 폴: (몸통, 코 쪽 부리)의 가장 큰 응력. 실제 윤곽을 0.5 mm 마다 자름"""
    g, L, b = pawl_plan(kind), L_NOSE[kind], PZ[kind][1] - PZ[kind][0]
    off, body, beak = mu * R_PIN, 0.0, 0.0
    x_n = (0.862 if kind == "hook" else 0.75) * SC                            # 부리가 몸에서 갈라지는 곳
    for x in np.arange(BOSS_P + 1.0, x_n, 0.5):
        for q in _segs(g, (x, -40.0), (x, 40.0)):
            w, e = q.length, abs(q.centroid.y)
            if w > 3.0:
                body = max(body, KT * P * (e + off) / (b * w * w / 6) + P / (b * w))
    s = 1.0 if kind == "push" else -1.0
    for y in np.arange(0.2, 0.09 * SC, 0.25):
        q = [q for q in _segs(g, (0.0, s * y), (80.0, s * y)) if q.bounds[2] > (0.86 if kind == "hook" else 0.79) * SC]
        if q:
            w = q[-1].length
            beak = max(beak, _rect(P * (y + mu * RN), P, 0.0, b, w, KT))
    return body, beak


def tooth_stress(P, b):
    """이 하나가 다 받을 때: 코가 앉은 높이에서 밀 때, 이의 곧은 면과 등 사이를 실제 윤곽으로 0.1 mm 마다 자름. 코가 이의 가운데 높이에 걸친 때까지"""
    g = made_teeth()
    best = 0.0
    for top in (RC, (RT + RR) / 2):
        for r in np.arange(RR + 0.1, top, 0.1):
            ring = g.intersection(LineString([pol(r, a / 20.0) for a in range(-100, 281)]))
            q = [q for q in getattr(ring, "geoms", [ring]) if 1.0 < math.degrees(math.atan2(q.centroid.y, q.centroid.x)) < 9.0]
            if q:
                w = min(s.length for s in q)
                best = max(best, _rect(P * (top - r + 0.05), P, 0.0, b, w, KT))
    return best


def bar_force(nm, r_front):
    """손 10 뉴턴이 바퀴(테를 앞으로 당김)·레버(손잡이 끝을 옆으로 밀거나 앞으로 당김)를 가장 나쁘게 기울일 때 빗장이 받는 힘"""
    rb = seat_min(nm)
    if nm == "wheel":
        return HAND * (RT + rb) / (rb + r_front)
    return math.hypot(HAND * (AH + rb) / (rb + r_front), HAND * (Z_TIP - Z_MIDL) / (rb + r_front))


@lru_cache(None)
def bar_stress():
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨) — n157·n191 과 같은 셈"""
    ar, cy, _, wl, _ = section_props(circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0)))
    n1 = max(bar_force(k, CAP_HW) for k in TOP)
    horn = n1 / ar + n1 * (math.tan(CONE * DEG) * (CAP_UP + CAP_T + BAR_UP - 0.1) + cy - CAP_HW) / wl
    n2, xe = max(bar_force(k, CAP_R) for k in TOP), math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)
    m = n2 * (CAP_R - xe)
    return horn, max(m / (2 * CAP_HW * CAP_T ** 2 / 6), m * TUBE_R / (xe + TUBE_R) / ((2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6)), n1


@lru_cache(None)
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


def fem_rows(kind, mu):
    """폴 부리와 그 폴이 미는 이를 실제 윤곽으로 다시 풂(모서리 몰림 배수를 어림하지 않음)"""
    P, L, s, x0 = pawl_load(kind, mu)[0], L_NOSE[kind], -1 if kind == "push" else 1, 40.0 if kind == "hook" else 38.0
    v = _fem(pawl_plan(kind).intersection(box(x0, -40, 80, 40)), lambda x, y: x < x0 + 1, (L - s * RN * 0.8, s * mu * RN), (s * P, 0.0), PZ[kind][1] - PZ[kind][0])
    a, q = np.array(pol(RR, 0.0)), np.array(pol(RT, D_TIP))
    d = (q - a) / np.hypot(*(q - a))
    n = np.array([d[1], -d[0]])
    w = _fem(made_teeth().intersection(box(RR - 6, -6, 60, 12)), lambda x, y: x < RR - 5, tuple(a + d * (RC - RR) / d[0] + n * 0.2), tuple(n * P), min(WZ1, PZ[kind][1]) - max(WZ0, PZ[kind][0]))
    return [(f"{KO[kind]} 부리(유한 요소)", v, LIM_P), (f"{KO[kind]}이 미는 바퀴 이(유한 요소)", w, LIM_P)]


def stress_rows():
    """(이름, 응력, 한계): 마찰 0·0.2·0.3·0.5 가운데 가장 나쁜 값"""
    out = {}

    def put(nm, v, lim):
        if nm not in out or v > out[nm][0]:
            out[nm] = (float(v), lim)
    bl = LP1 - LP0
    w_low, w_up = _w(2 * TUBE_LOW, K.FIT_D), _w(2 * TUBE_R, K.FIT_D)      # 낮은 기둥은 가장 가는 원통으로 셈
    lev = HAND * (Z_TIP - Z_BASE)
    for mu in (0.0, 0.2, 0.3, 0.5):
        for kind in OUT:
            P, _ = pawl_load(kind, mu)
            zm, nm = (min(WZ1, PZ[kind][1]) + max(WZ0, PZ[kind][0])) / 2, KO[kind]        # 이와 맞물린 폭의 가운데
            b, k_ = pawl_stress(kind, P, mu)
            put(nm + " 몸통", b, LIM_P)
            put(nm + " 부리", k_, LIM_P)
            put("폴 꼬치 휨", P * (LP0 - zm) / _w(K.SKEWER_D), LIM_SK)
            put("레버의 폴 꼬치 구멍 벽 누름", P / (K.SKEWER_D * bl) * (1 + 6 * ((LP0 + LP1) / 2 - zm) / bl), LIM_P)
            h, off = 2 * BOSS_P, (LP0 + LP1) / 2 - zm
            ip = P * max(AQ - HUB_R["lever"], 0.0) / (bl * (ARM_W ** 2) / 6)
            put("레버 폴 쪽 팔(굽힘과 비틀림)", math.sqrt((KA * ip + P / (bl * ARM_W)) ** 2 + 3 * (P * off / (0.21 * ARM_W * bl ** 2)) ** 2), LIM_P)
            put("레버 폴 쪽 팔(앞뒤로 굽힘)", P * off / (ARM_W * bl ** 2 / 6), LIM_P)
            put("바퀴 이", tooth_stress(P, min(WZ1, PZ[kind][1]) - max(WZ0, PZ[kind][0])), LIM_P)
            put("바퀴 앞판(테가 비틀 때)", P * abs(WZ1 - WEB_T / 2 - zm) / (2 * math.pi * HUB_R["wheel"] * WEB_T ** 2 / 6) + P / (2 * math.pi * HUB_R["wheel"] * WEB_T) * math.sqrt(3), LIM_P)
            put("바퀴 굴대 통 뿌리(층 사이)", KT * (P * (zm - Z_BASE) + HOLD * (WZ1 - Z_BASE)) / w_up, LIM_X)
            put("레버 굴대 통 뿌리(층 사이)", KT * (P * (zm - Z_BASE) + lev) / w_low, LIM_X)
            put("레버 굴대 통 턱 위(층 사이)", KT * (P * (LP0 - zm) + HAND * (Z_TIP - LP0)) / w_up, LIM_X)
            put("받침판(두 굴대 통 사이)", max(P * (zm - Z_BASE / 2) + HOLD * (WZ1 - Z_BASE), P * (zm - Z_BASE / 2) + lev) / (44.0 * NECK_Z ** 2 / 6), LIM_P)
        put("누름 판이 늘 휘어 있을 때", max(leaf_state(E_HI, s * mu, LEAF_T + LEAF_TOL[0], LEAF_D + LEAF_TOL[1])[2] for s in (1, -1)), LIM_R)
    stop = HAND * AH / WALL_R[0]
    put("멈춤 벽 뿌리(층 사이)", KT * stop * (WALL_Z - Z_BASE) / (12.0 * (WALL_R[1] - WALL_R[0]) ** 2 / 6), LIM_X)
    put("아래 멈춤 턱 뿌리(층 사이)", KT * HAND * AH / POST_R[0] * (WALL_Z - Z_BASE) / ((POST_R[1] - POST_R[0]) * POST_H ** 2 / 6), LIM_X)
    put("굴대 통 끝 빗장 홈 뿔(층 사이)", bar_stress()[0], LIM_X)
    put("빗장 휨", bar_stress()[1], LIM_P)
    put("레버 손잡이 쪽 팔", KA * HAND * (AH - HUB_R["lever"]) / (bl * ARM_W ** 2 / 6) + HAND * (Z_TIP - (LP0 + LP1) / 2) / (ARM_W * bl ** 2 / 6), LIM_P)
    lh = HB1 - HB0
    put("손잡이 구멍 벽 누름", HAND / (K.SKEWER_D * lh) * (1 + 6 * (Z_TIP - (HB0 + HB1) / 2) / lh), LIM_P)
    put("손잡이 꼬치 휨", HAND * (Z_TIP - HB1) / _w(K.SKEWER_D), LIM_SK)
    pry = HAND * (max(L_NOSE.values()) + BOSS_P) / (2 * BOSS_P)
    put("폴 코를 앞으로 당길 때 레버 판", (pry + HAND) * AQ / (ARM_W * bl ** 2 / 6), LIM_P)
    for kind in OUT:                                                          # 실제 폭을 0.5 mm 마다
        g, b = Polygon(pawl_plan(kind).exterior), PZ[kind][1] - PZ[kind][0]
        for x in np.arange(BOSS_K, L_NOSE[kind], 0.5):
            put(KO[kind] + " 코를 앞으로 당길 때", HAND * (L_NOSE[kind] - x) / (sum(q.length for q in _segs(g, (x, -40.0), (x, 40.0))) * b * b / 6), LIM_P)
    return [(k, *v) for k, v in out.items()]


def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(n134·n157 의 셈 그대로)"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = Fz / len(pegs) if Fz > 0 else 0.0
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(F, float)))) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        best = max(best, M * max(ds) / den if den > 0 else float("inf"))
    return best


@lru_cache(None)
def anchor_pull():
    """손 10 뉴턴(26 방향)을 손잡이 끝에(레버 각 5) / 바퀴 테 어디든(12곳, 앞면) / 바퀴를 50 뉴턴까지 붙잡은 채 손잡이를. 바퀴 축이 원점"""
    plan = unary_union([base_plan(), leaf_plan(False)]).simplify(0.2)
    pegs = [(0.0, 0.0), F_, *PEGS]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이": 0.0, "바퀴 테": 0.0, "바퀴를 붙잡고 손잡이": 0.0}
    for k in range(12):
        c, s = math.cos(30 * k * DEG), math.sin(30 * k * DEG)
        for dv in dirs:
            out["바퀴 테"] = max(out["바퀴 테"], peg_pull_multi(plan, pegs, [((RT * c, RT * s, WZ1), tuple(HAND * x for x in dv))]))
    for g in (SWING, SWING / 2, 0.0, -SWING / 2, -SWING):
        h = (*pol(AH, HDIR + g, F_), Z_TIP)
        for dv in dirs:
            F = tuple(HAND * x for x in dv)
            out["손잡이"] = max(out["손잡이"], peg_pull_multi(plan, pegs, [(h, F)]))
            for k in range(12):
                c, s = math.cos(30 * k * DEG), math.sin(30 * k * DEG)
                for q in (HOLD, HOLD / 2):                                    # 붙잡은 손은 바퀴가 돌려는 쪽(시계)의 반대로 버팀
                    out["바퀴를 붙잡고 손잡이"] = max(out["바퀴를 붙잡고 손잡이"], peg_pull_multi(plan, pegs, [(h, F), ((RT * c, RT * s, (WZ0 + WZ1) / 2), (-q * s, q * c, 0.0))]))
    return out


# ═════════════════ 안 빠짐·기울기·놀음 ═════════════════
def _up(m, z):
    return m.translate((0.0, 0.0, float(z)))


def _first(m, others, zmax=4.0):
    """앞으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.3 mm 더 갔을 때 겹친 부피"""
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(_up(m, z), o) for o in others) > 1e-3:
            return float(z), sum(hit(_up(m, z + 0.3), o) for o in others)
    return zmax, 0.0


@lru_cache(None)
def keep_report():
    """손으로 앞으로 당길 때: 부품마다 (처음 닿는 거리, 0.3 더 갔을 때 겹친 부피)의 가장 나쁜 값(레버 각 다섯)"""
    st, out = statics(), {}
    for s in cycle()[::75]:
        d = movers(s)
        for nm, oth in (("바퀴", [_up(st["바퀴 빗장"], BAR_UP)]), ("레버", [_up(st["레버 빗장"], BAR_UP)]), ("갈고리 폴", [d["레버"]]), ("미는 폴", [d["갈고리 폴"], d["레버"]])):
            z, v = _first(d[nm], oth)
            a, b = out.get(nm, (0.0, 1e9))
            out[nm] = (max(a, z), min(b, v))
    for w in ("바퀴", "레버"):
        bar, sk = st[w + " 빗장"], st[w + " 축 꼬치"]
        out[w + " 빗장"] = _first(bar, [st["받침판"]])
        out[w + " 빗장을 옆으로"] = (0.3, min(hit(bar.translate((sg * x, 0.0, 0.0)), sk) for sg in (1, -1) for x in (0.4, 1.0, 2.0, 3.0)))
    return out


def pawl_face_tilt(kind):
    """폴이 핀에서 기울 수 있는 각: 핀 구멍 틈과, 앞뒤 이웃 면(레버 판·다른 폴·받침판)에 통 가장자리가 닿는 것 가운데 먼저"""
    z0 = PZ[kind][0]
    free = {"hook": LP0 - PZ["hook"][1] + PZ["hook"][0] - PZ["push"][1], "push": PZ["hook"][0] - PZ["push"][1] + PZ["push"][0] - Z_BASE}[kind]
    return math.degrees((K.TURN_D - K.SKEWER_D) / (PZ[kind][1] - z0)), math.degrees(free / (2 * BOSS_P))


def tilts():
    fw = lambda nm, z0, rb, back: min(math.degrees(2 * CLR / (TOP[nm] - z0)), math.degrees((back + FWD) / (rb + CAP_HW)))   # noqa: E731
    return {"바퀴": fw("wheel", WH0, seat_min("wheel"), WH0 - Z_BASE), "레버": fw("lever", LP0, seat_min("lever"), 0.2), "갈고리 폴": min(pawl_face_tilt("hook")), "미는 폴": min(pawl_face_tilt("push"))}


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def tilt_gaps():
    """바퀴와 레버(꼬치와 함께)를 틈만큼 여덟 방향으로 실제로 기울였을 때 이웃과 가장 가까운 거리. 폴이 가장 기울 때 이와 겹친 두께"""
    st, th, best = statics(), tilts(), (9e9, "", 0.0)
    for s in cycle()[::47]:
        d = movers(s)
        for az in range(0, 360, 45):
            grp = [("바퀴", ["바퀴"], (*OW, (WH0 + WZ1) / 2), ("받침판", "레버", "레버 빗장", "레버 축 꼬치", "뒤판", "바닥판", "폴 꼬치", "손잡이 꼬치")),
                   ("레버", ["레버", "폴 꼬치", "손잡이 꼬치"], (*OP, Z_MIDL), ("바퀴", "바퀴 빗장", "바퀴 축 꼬치", "뒤판", "바닥판", "기둥"))]
            for nm, ps, c, oth in grp:
                for p in ps:
                    t = tilt_solid(d[p], th[nm], az, c)
                    for o in oth:
                        if o == "기둥":
                            q = K.prism(wall_plan(), Z_BASE, WALL_Z).translate((*OP, 0.0))
                            v = float(t.min_gap(q, 6.0)) if p != "레버" else 9.0          # 레버와 벽은 옆으로 일부러 닿음
                        elif o == "받침판":
                            v = min(float(t.min_gap(q, 6.0)) for q in (K.prism(base_plan(), 0.0, Z_BASE).translate((*OW, 0.0)),)) if nm != "바퀴" else 9.0
                        else:
                            v = float(t.min_gap(d.get(o) or st[o], 6.0))
                        if v < best[0]:
                            best = (v, f"{p}~{o}", s[0])
    lean = {k: math.tan(th[KO[k]] * DEG) * (L_NOSE[k]) + math.tan(th["바퀴"] * DEG) * RT for k in OUT}
    grip = {k: min(WZ1, PZ[k][1] + s_ * lean[k] + 0.4 * (s_ > 0)) - max(WZ0, PZ[k][0] + s_ * lean[k]) for k in OUT for s_ in (1,)}
    grip = {k: min(grip[k], min(WZ1, PZ[k][1] - lean[k]) - max(WZ0, PZ[k][0] - lean[k] - 0.4)) for k in OUT}
    rim = WZ0 - NECK_Z - math.tan(th["바퀴"] * DEG) * RT
    return best, grip, rim


@lru_cache(None)
def play_report():
    """핀과 굴대 틈이 여덟 방향으로 몰린 채 한 왕복할 때: 폴 몸(코를 뺀 곳)과 바퀴가 겹친 넓이, 미는 폴과 레버 받침 기둥, 갈고리 폴과 울타리 사이의 가장 가까운 거리"""
    r1, r2 = CLR + (K.TURN_D - K.SKEWER_D) / 2, CLR
    ov, near, wh, gd = 0.0, 9e9, teeth_outline(), unary_union([guard_plan(), affinity.translate(wall_plan(), *F_)])
    low = affinity.translate(low_plan(), *F_)
    for i in range(8):
        o, w = pol(r1, 45.0 * i), pol(r2, 45.0 * i + 180)
        s = Sim(False, 0.0, {"hook": o, "push": o}, w)
        for q in (s.stroke(SWING, -SWING, 188) + s.stroke(-SWING, SWING, 188))[::6]:
            W_ = _at(wh, q[1], w)
            for k, j in (("hook", 2), ("push", 3)):
                g = _at(pawl_plan(k), q[j], pin_at(q[0], o))
                ov = max(ov, g.intersection(W_).area)
                near = min(near, g.distance(low if k == "push" else gd))
    return ov, near


@lru_cache(None)
def lost_motion():
    """헛가는 양: 끝에서 되돌기 시작해 바퀴가 돌기 시작할 때까지 레버 각(오를 때·내릴 때), 그 자리에서 입체로 확인(조금 덜 가면 안 겹치고 더 가면 폴과 바퀴가 겹침), 틈만큼 더해질 수 있는 손잡이 mm"""
    c, out = cycle(), []
    for a, kind in ((c[:188], "hook"), (c[188:], "push")):
        r0 = a[0][1]
        k = next(i for i, s in enumerate(a) if r0 - s[1] > 0.05)
        s = a[k - 1]
        chk = []
        for dg in (0.0, -1.0 if kind == "hook" else 1.0):                     # 바퀴를 붙잡은 채 1도 더
            t = (s[0] + dg, s[1], s[2], s[3], s[4])
            q = seat(kind, t[0])
            lam = math.degrees(math.atan2(q[0][1] - pin_at(t[0])[1], q[0][0] - pin_at(t[0])[0]))
            m = _place(pawl_local(kind), s[2 if kind == "hook" else 3] if dg == 0.0 else lam, pin_xy(t[0]))
            chk.append(hit(m, _place(wheel_local(), s[1], OW)))
        out.append((abs(s[0] - (SWING if kind == "hook" else -SWING)), chk[0], chk[1]))
    return out


def seat_pull():
    """폴이 힘을 받을 때 이의 20도 기운 면이 코를 이골 안으로 끌어들이는 각(도, 모든 레버 각의 최솟값)과, 그 각이 버티는 마찰"""
    a = (RR, 0.0)
    b = pol(RT, D_TIP)
    out = {}
    for k in OUT:
        v = 99.0
        for g in G_ALL[::8]:
            c, u, _, _ = seat(k, g)
            e = 1.858741                                                      # 코 가운데가 이골 구석에서 반시계로 앞선 각(설계표 eps)
            rot = math.degrees(math.atan2(c[1], c[0])) - e
            f = pol(math.hypot(b[0] - a[0], b[1] - a[1]), math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) + rot)
            # 폴이 이를 미는 힘 u 를 곧은 면을 따라 나눈 몫(이골 쪽이 +)
            v = min(v, math.degrees(math.asin(-(u[0] * f[0] + u[1] * f[1]) / math.hypot(*f))))
        out[k] = v
    return out


# ═════════════════ 손가락·끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 1e9, ""
    for s in cycle()[::12]:
        fz = _cyl(FING_D / 2, Z_TIP - FING_L, Z_TIP, *hand_xy(s[0]), 48)
        for k, m in all_solids(s).items():
            if k != "손잡이 꼬치":
                g = float(fz.min_gap(m, 20.0))
                if g < best:
                    best, who = g, k
    return best, who


def nip_bodies(grow=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이). 바퀴는 이 사이 홈까지 실제 윤곽"""
    skr, up = K.SKEWER_D / 2, lambda g: g.buffer(grow) if grow else g         # noqa: E731
    full = lambda g: Polygon(g.exterior)                                      # noqa: E731
    d = {"바퀴": ("W", up(made_teeth()), WZ1), "레버": ("L", up(full(lever_plan())), LP1), "손잡이 꼬치": ("L", circ(skr + grow, (AH, 0.0), 16), Z_TIP),
         "갈고리 폴": ("H", up(full(pawl_plan("hook"))), PZ["hook"][1]), "미는 폴": ("P", up(full(pawl_plan("push"))), PZ["push"][1])}
    d["레버 통"], d["손잡이 턱"] = ("L", circ(HUB_R["lever"] + grow), LHF), ("L", circ(BOSS_H + grow, (AH, 0.0)), HB1)
    at = lambda g, o: affinity.translate(g, *o)                               # noqa: E731
    cap = circ(CAP_R, n=24).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW)).union(circ(TUBE_R, n=24))
    d["바퀴 굴대 통과 빗장"], d["레버 굴대 통과 빗장"] = ("fix", up(at(cap, OW)), TOP["wheel"] + HEAD), ("fix", up(at(cap, OP)), TOP["lever"] + HEAD)
    d["바퀴 축 꼬치"], d["레버 축 꼬치"] = ("fix", circ(skr + grow, OW, 16), SK_BACK + SK_W), ("fix", circ(skr + grow, OP, 16), SK_BACK + SK_P)
    d["멈춤 벽"] = ("fix", up(at(wall_plan(), OP)), WALL_Z)
    d["울타리"], d["아래 울타리"] = ("fix", up(at(guard_plan(), OW)), GUARD_Z), ("fix", up(at(cradle_plan(), OW)), GUARD_Z)
    d["받침 꼬치"] = ("fix", circ(skr + grow, K.hole(H_B[1]), 16), SK_BACK + SK_B[1])
    d["받침판"] = ("fix", up(at(base_plan(), OW)), Z_BASE)
    d["바닥판"] = ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0)
    return d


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


@lru_cache(None)
def pinch(step=0.5, grow=0.0, fing=FING_D, squeeze=SQUEEZE):
    """한 왕복 반을 차례로(레버 0.2도마다). 손이 간 거리는 손잡이 꼬치가 간 거리. 돌려줌 (짝 → 값, 다른 몸에 이미 덮여 뺀 자리 목록)"""
    c, cov = cycle() + tuple((s[0], s[1] - 2 * PIT, *s[2:]) for s in cycle()[:188]), []
    P_ = [dict(W=(s[1] * DEG, OW), L=((HDIR + s[0]) * DEG, OP), H=(s[2] * DEG, pin_xy(s[0])), P=(s[3] * DEG, pin_xy(s[0]))) for s in c]
    tr = np.append(np.abs(np.diff([s[0] for s in c])), 0.0) * DEG * AH
    out = pinch_ref(nip_bodies(grow), lambda gr, k: (0.0, (0.0, 0.0)) if gr == "fix" else P_[k][gr], len(c), lambda a, b: tr, step=step, cyclic=False, dirs=(1,), audit=cov, fing=fing, squeeze=squeeze)
    return {k: {q: v[q] for q in ("F", "ang", "pt", "at")} for k, v in out.items()}, [(v, a, b, tuple(o), k, dr, ang, entry_angles(a, b, k, j, dr, P_, grow, fing, squeeze) if v > PINCH_LIM else ()) for a, b, o, k, j, dr, v, ang in cov]


_BODY = lru_cache(None)(lambda grow: {nm: (gr, g.simplify(0.01), rim(g.simplify(0.01), FINE)) for nm, (gr, g, _) in nip_bodies(grow).items()})


def entry_angles(a, b, k, j, dr, poses, grow, fing, squeeze):
    """뺀 자리에서 손가락이 들어갈 때, 반쯤 눌릴 때, 다 눌릴 때의 벌어진 각(도). 둘레 점 j 에서 그 지름이 마지막으로 들어가던 자세에서 잼"""
    A, B = _BODY(grow)[a], _BODY(grow)[b]
    place = lambda gr, i: (0.0, (0.0, 0.0)) if gr == "fix" else poses[i][gr]   # noqa: E731
    out = []
    for d in (fing, (fing + squeeze) / 2, squeeze):
        i = k
        while 0 <= i < len(poses):
            (t, c), (t2, c2) = place(A[0], i), place(B[0], i)
            turn = lambda v, w: np.array([math.cos(w) * v[0] - math.sin(w) * v[1], math.sin(w) * v[0] + math.cos(w) * v[1]])   # noqa: E731
            n = turn(A[2][1][j], t)
            q = turn(turn(A[2][0][j], t) + c + n * d / 2 - c2, -t2)            # 손가락 가운데를 나 의 좌표로
            if Point(q).distance(B[1]) >= d / 2 - 1e-6:
                e = np.array(shapely.get_coordinates(shapely.shortest_line(Point(q), B[1]))[1]) - q
                out.append(math.degrees(math.acos(max(-1.0, min(1.0, float(turn(e, t2) @ n) / np.hypot(*e))))))
                break
            i -= dr
    return tuple(out)


# ═════════════════ 조립 ═════════════════
ASM = cycle()[94]                                 # 조립할 때 자세(레버 가운데)


def _hits(m, others):
    return max([hit(m, o) for o in others] or [0.0])


@lru_cache(None)
def assembly_path():
    st, mv = statics(), movers(ASM)
    out = []
    down = lambda m, oth, z0, step=1.0: max(_hits(_up(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["받침판"]]
    out.append(("바퀴", down(mv["바퀴"], cur, 26.0)))
    cur.append(mv["바퀴"])
    side = lambda k: max(_hits(st[k].translate((x, 0.0, 0.0)), cur) for x in np.arange(0.0, 80.1, 0.5))   # noqa: E731
    for k in ("미는 폴", "갈고리 폴", "레버", "폴 꼬치"):
        out.append((k, down(mv[k], cur, 34.0, 0.5)))
        cur.append(mv[k])
    for k in ("바퀴 빗장", "레버 빗장"):
        out.append((k + "을 오른쪽에서", side(k)))
        cur.append(st[k])
    unit = [st["뒤판"], st["바닥판"]]
    out.append(("묶음을 뒤판에", max(down(m, unit, 30.0, 2.0) for m in cur)))
    cur += unit
    for k in ("바퀴 축 꼬치", "레버 축 꼬치", "받침 꼬치 1", "받침 꼬치 2"):
        out.append((k, down(st[k], cur, 40.0, 2.0)))
        cur.append(st[k])
    out.append(("손잡이 꼬치", down(mv["손잡이 꼬치"], cur, 30.0, 2.0)))
    return out


def lead_in():
    """바퀴를 누름 판 위로 내릴 때: 판 머리 맨 위의 반지름이 바퀴 테 안쪽보다 작은 만큼(비탈이 받아 안으로 밀림)"""
    b = leaf_plan(False, 4.4)
    return RIM_IN - max(math.hypot(x, y) for x, y in b.exterior.coords)


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
LOST_TXT = (20, 7)                                # 손잡이가 헛가는 거리 mm(내릴 때, 올릴 때), 검사에서 입체로 잼

GUIDE = dict(
    principle="레버(흔드는 막대)에 폴 두 개가 달려 있어요. 폴은 톱니를 한쪽으로만 미는 갈고리예요. 폴이 톱니를 한쪽으로만 돌리는 이런 장치를 래칫이라고 해요. "
              "손잡이를 내리면 폴이 달린 쪽이 올라가요. 이때 긴 갈고리 폴이 톱니를 걸어 끌어 올려요. 손잡이를 올리면 폴이 달린 쪽이 내려가요. 이때는 짧은 폴이 톱니를 밀어 내려요. "
              "두 폴은 바퀴의 왼쪽과 오른쪽에 있어요. 그래서 끌어 올려도 밀어 내려도 바퀴는 똑같이 시계 방향으로 돌아요. "
              "쉬는 폴은 톱니의 비탈을 타고 넘어가 제 무게로 다음 톱니에 내려앉아요. 한 번 왕복하면 바퀴는 톱니 두 개만큼 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "책상에서 해요. 받침판을 굴대 통(부품이 끼워져 도는 굵은 기둥)이 위로 서게 눕혀요. 톱니바퀴를 막힌 면이 위로 오게 들고 아래쪽 굴대 통에 끼워요. 바퀴 속에 누름 판(얇고 휘어지는 판)이 들어가요. 바퀴를 살살 돌리며 끝까지 눌러요.",
        "짧은 미는 폴을 바퀴 오른쪽 위에 눕혀요. 뾰족한 코가 톱니 사이에 들어가야 해요. 그 위에 긴 갈고리 폴을 얹고 코를 바퀴 왼쪽 톱니에 걸어요. 두 폴의 구멍을 겹쳐 맞춰요.",
        "레버를 위쪽 굴대 통에 끼워요. 손잡이 턱(구멍이 있는 동그란 돋을)이 오른쪽에 오고 위를 봐야 해요. 레버의 작은 구멍을 두 폴의 구멍에 맞춰요.",
        f"{SK_PIN} mm 꼬치를 레버의 작은 구멍에 넣어요. 두 폴의 구멍까지 지나게 밀어요. 꼬치 끝이 레버 앞면과 나란해지면 멈춰요.",
        "빗장(문빗장처럼 가로질러 막는 작은 막대) 두 개를 굴대 통 끝의 홈에 오른쪽에서 하나씩 밀어 넣어요. 빗장 구멍이 굴대 통 가운데에 오게 해요.",
        f"묶음을 들어 뒤판 앞에 대요. {SK_W} mm 꼬치는 {H_W} 구멍에, {SK_P} mm 꼬치는 {H_P} 구멍에 꽂아요. 둘 다 빗장과 굴대 통 속을 지나요. 또 하나의 {SK_B[1]} mm 꼬치는 아래 울타리를 지나 {H_B[1]} 구멍에, {SK_B[0]} mm 꼬치는 받침판 왼쪽 팔을 지나 {H_B[0]} 구멍에 꽂아요. 네 꼬치 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"{SK_HAN} mm 꼬치를 손잡이 턱 구멍에 끝까지 밀어 넣어요. 이 꼬치가 손잡이예요.",
        "손잡이를 두 손가락으로 쥐고 멈출 때까지 천천히 내렸다가 다시 올려요. 레버는 위쪽 멈춤 벽이나 아래쪽 멈춤 턱에 닿으면 멈춰요. 바퀴는 어느 쪽으로 흔들어도 시계 방향으로 돌아요. "
        f"끝에서 되돌릴 때는 폴이 다음 톱니에 닿을 때까지 손잡이가 헛가요. 내릴 때는 {LOST_TXT[0]} mm쯤, 올릴 때는 {LOST_TXT[1]} mm쯤이에요. 1초에 두 번보다 빠르게 흔들지 않아요. 톱니와 폴 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["손잡이를 내릴 때와 올릴 때 바퀴가 도는 양이 달라요. 어느 쪽이 더 많이 도나요? 바퀴의 동그란 표시 구멍을 보며 재어 보세요.",
         "폴이 하나만 있다면 바퀴는 어떻게 돌까요? 갈고리 폴을 손으로 살짝 들고 흔들어 보세요."],
    simplify=[
        f"톱니 40개와 톱니 모양, 두 폴의 길이, 레버의 비율, 흔들리는 각은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 두 축이 뒤판 구멍에 오도록 크기를 이 사이트의 보통 크기의 {SC / 50:.2f}배로 하고, 장치를 통째로 1도쯤 돌렸어요.",
        "손잡이를 내릴 때 바퀴는 4도쯤, 올릴 때는 14도쯤 돌아요. 두 양이 다른 것도, 되돌릴 때 손잡이가 헛가는 것도 모델과 같아요.",
        "3D 설계에는 레버를 흔들어 주는 크랭크(돌리는 원판)와 연결봉이 있어요. 책의 그림에는 없는 부품이라 뺐어요. 책은 레버가 흔들린다고만 해요. 그래서 여기서는 손으로 레버를 바로 흔들어요.",
        "책에 없는 멈춤 벽과 멈춤 턱을 더했어요. 레버가 모델과 같은 38도쯤만 흔들리게 막아요.",
        "책에 없는 누름 판을 바퀴 속에 숨겨 두었어요. 플라스틱 바퀴는 가벼워서 쉬는 폴에 끌려 거꾸로 4도까지 돌아갈 수 있어요. 누름 판이 바퀴 안쪽을 가볍게 눌러 이것을 막아요. 빠르게 흔들 때 바퀴가 제 힘으로 더 도는 것도 막아요.",
        f"두 폴의 등을 {SWEEP['hook']:.0f} mm와 {SWEEP['push']:.0f} mm쯤 두껍게 하고, 폴의 구멍 둘레도 굵게 했어요. 플라스틱이라 모델 굵기로는 부러질 수 있어요. 갈고리 안쪽은 크게 둥글리고 뾰족한 부리도 뒤쪽을 두껍게 했어요. 톱니에 닿는 코와 톱니에 거는 앞면은 모델 그대로예요.",
        "갈고리 폴 바로 아래와 바퀴 바로 아래에 울타리를 세우고, 레버에는 바퀴 앞으로 드리운 가리개를 붙였어요. 손잡이 뒤도 받침판으로 막았어요. 모두 손가락이 끼지 않게 하려는 것이에요. 바퀴 앞면은 막고 뒤쪽을 비웠어요.",
        "바퀴와 레버가 앞으로 빠지지 않게 빗장을 더했어요. 모델의 쇠 축은 대나무 꼬치로 바꿨어요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "톱니와 폴에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def extent():
    """(가로 최소, 최대, 세로 최소, 레버 말고 가장 높은 곳, 레버의 가장 높은 곳)"""
    bs = [(k, m.bounding_box()) for s in cycle()[::11] + (cycle()[-1],) for k, m in movers(s).items()] + [("받침판", base_asm().bounding_box())]
    lev = ("레버", "손잡이 꼬치")
    return min(b[0] for _, b in bs), max(b[3] for _, b in bs), min(b[1] for _, b in bs), max(b[4] for k, b in bs if k not in lev), max(b[4] for k, b in bs if k in lev)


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
    """만든 바퀴 입체를 잘라 이를 세고, 이끝과 이뿌리 반지름, 이의 허리(이 높이 가운데)와 이끝에서 0.5 아래의 두께를 잼"""
    g = K.D.man_slice(wheel_local(), (WZ0 + WZ1) / 2)
    g = max(getattr(g, "geoms", [g]), key=lambda q: q.area)
    c = np.array(g.exterior.coords)
    r = np.hypot(c[:, 0], c[:, 1])
    seg = lambda q: [s.length for s in getattr(circ(q, n=256).exterior.intersection(Polygon(g.exterior)), "geoms", [])]   # noqa: E731
    mid = [v for v in seg((RT + RR) / 2) if v > 0.2]
    return len(mid) - (len(mid) > NT), float(r.max()), float(r.min()), float(np.median(mid))


JOBS = ("pinch()", "pinch(1.0, 0.3)", "pinch(1.0, -0.3)", "pinch(1.0, 0.0, 10.0, 7.5)", "fast_table()", "sim_table()", "anchor_pull()", "fem_rows('hook', 0.5)", "fem_rows('push', 0.0)")


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n168·n171 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    with ThreadPoolExecutor(5) as ex:                                         # 한 번에 다섯씩(메모리를 덜 씀)
        procs = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env), JOBS))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: pickle.loads(q.stdout) for j, q in zip(JOBS, procs)}


def check():
    rows, J = [], run_jobs()
    lo_x, hi_x, lo_y, hi_y, top_l = extent()
    holes = (H_W, H_P, *H_B)
    ok = all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and max(hi_y, top_l) <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP and OW[1] - RT - K.BASE_TOP >= 3.0 and all(math.dist((K.hole(h)[0] - OW[0], K.hole(h)[1] - OW[1]), p) < 1e-9 for h, p in zip(H_B, PEGS))
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", ok,
                      f"바퀴 축 {H_W}, 레버 받침점 {H_P}, 받침 꼬치 {'·'.join(H_B)}. 배율 {SC / 50:.3f}, 돌린 각 {TURN:.2f}도. 한 왕복 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{max(hi_y, top_l):.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g}). 레버 손잡이 끝은 가장 올렸을 때 {top_l:.1f} mm. 바퀴와 바닥판 사이는 늘 {OW[1] - RT - K.BASE_TOP:.1f} mm"))
    nt, rt, rr, tw = solid_teeth()
    c = cycle()
    dn, up = c[0][1] - c[187][1], c[187][1] - c[-1][1]
    ok = nt == NT and abs(rt - RT) < 0.4 and abs(rr - min(math.hypot(*p) for p in made_teeth().exterior.coords)) < 0.05 and root_fill() < 0.05 and abs(dn - 4.26) < 0.1 and abs(up - 13.74) < 0.1 and Sim().bad == 0
    rows.append(K.row("원본과 같은 모양과 움직임: 이 40개, 한 왕복에 이 두 개, 폴 핀이 오를 때 4.26도, 내릴 때 13.74도", ok,
                      f"만든 바퀴를 잘라 센 이 {nt}개, 이끝 반지름 {rt:.2f}(설계 {RT:.2f}, 끝을 0.25 둥글림), 이뿌리 {rr:.2f}(원본 {RR:.2f}, 이골 구석을 0.8 둥글린 만큼 얕음. 둥글린 살이 폴 코가 닿는 자리로 들어간 넓이는 이 40개를 합쳐 {root_fill():.3f} 제곱 mm). 윤곽끼리 닿음을 0.2도마다 풀어 오를 때 {dn:.2f}, 내릴 때 {up:.2f}도, 모두 시계 방향. 레버는 가운데에서 {SWING:g}도씩"))
    st = J["sim_table()"]
    ok = all(abs(v[2] - 18.0) < 0.05 and v[6] == 0 for v in st)
    rows.append(K.row("핀과 굴대의 틈이 여덟 방향 어디로 몰려도, 바퀴가 헛도는 폴에 끌려와도 한 왕복에 이 두 개", ok,
                      f"{len(st)}번 흉내에서 왕복마다 {min(v[2] for v in st):.2f}~{max(v[2] for v in st):.2f}도. 오를 때 {min(v[3] for v in st):.1f}~{max(v[3] for v in st):.1f}, 내릴 때 {min(v[4] for v in st):.1f}~{max(v[4] for v in st):.1f}도. 바퀴를 아무것도 안 붙잡으면 되돌아가는 각이 {max(v[5] for v in st):.1f}도까지라 누름 판을 둠"))
    vo, wo, no = overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(한 왕복)", vo <= TOL_V, f"{no}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm {('(' + wo + ')') if vo > 1e-6 else ''}"))
    ov, near = play_report()
    (tg, tw_, ta), grip, rim_ = tilt_gaps()
    rows.append(K.row("틈이 몰리거나 부품이 기울어도 이웃에 안 닿고 폴이 이에서 앞뒤로 안 벗어남", ov < 0.01 and near > 0.1 and tg > 0.2 and min(grip.values()) > 1.0 and rim_ > 0,
                      f"틈이 여덟 방향으로 몰린 왕복에서 폴과 바퀴 겹친 넓이 {ov:.4f} 제곱 mm, 폴과 기둥·울타리 사이 {near:.2f} mm 이상. 여덟 방향으로 기울였을 때 가장 가까운 짝 {tw_} {tg:.2f} mm. 바퀴와 폴이 서로 반대로 기울어도 겹쳐 무는 두께 갈고리 폴 {grip['hook']:.1f}, 미는 폴 {grip['push']:.1f} mm, 바퀴 테와 받침판 사이 {rim_:.2f} mm"))
    kp = keep_report()
    rows.append(K.row("앞으로 안 빠짐: 모양이 막음(입체를 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in kp.values()),
                      "처음 닿는 거리와 0.3 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {a:.2f} mm·{b:.1f} 세제곱 mm" for k, (a, b) in kp.items()) + ". 빗장은 축 꼬치가 지나가 옆으로 못 빠짐"))
    lk, sl = lever_locks(), slide_lock_play()
    rows.append(K.row(f"레버가 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 구멍 두 끝과 빗장에 같은 마찰"))
    s0 = slide_lock()
    rows.append(K.row(f"헛도는 폴이 이를 타 넘음: 버티기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min([*sl.values(), *s0.values()]) >= LOCK_NEED,
                      ", ".join(f"{KO[k]} {s0[k]:.2f}(틈이 몰렸을 때 {sl[k]:.2f})" for k in OUT) + ". 이와 핀에 같은 마찰, 들리는 걸음마다 셈"))
    sp = seat_pull()
    need = {k: max(0.0, math.tan(-v * DEG)) for k, v in sp.items()}
    rows.append(K.row("힘을 받는 폴이 이에서 안 미끄러짐", max(need.values()) < 0.05, ", ".join(f"{KO[k]}: 이의 기운 면이 이골 안으로 끌어들이는 각 {sp[k]:.1f}도, 버티는 데 드는 마찰 {need[k]:.3f}" for k in OUT) + ". 폴 무게도 이골 쪽으로 누름"))
    wt = {(k, mu): min(cg_arm(k, s[2 if k == "hook" else 3]) for s in cycle()) / (mu * R_PIN) for k in OUT for mu in (0.5, 0.77)}
    rows.append(K.row("폴이 제 무게로 내려앉음: 마찰 0.5에서 5배, 0.77에서 1.1배 이상, 1초에 두 왕복에도 안 뜸", all(v >= (5.0 if k[1] == 0.5 else 1.1) for k, v in wt.items()) and float_ratio(2.0) < 0.5,
                      ", ".join(f"{KO[k]} 마찰 {mu} {v:.1f}배" for (k, mu), v in wt.items()) + f". 무게와 핀 마찰의 비라 속을 얼마나 채우든 같음. 폴 핀이 휘두르는 빨라짐은 떨어지는 빨라짐의 {float_ratio(2.0):.2f}배"))
    br = {mu: (brake(mu, True), drag(mu)) for mu in (0.2, 0.3, 0.5, 0.77)}
    n_lo, n_hi = leaf_force(0.5, True)[0], leaf_state(E_HI, 0.5, LEAF_T + LEAF_TOL[0], LEAF_D + LEAF_TOL[1])[0]
    rows.append(K.row("누름 판이 바퀴를 붙잡음: 헛도는 폴이 끄는 힘의 5배(마찰 0.77에서 1.1배) 이상. 무르고 얇게 뽑히고 자리가 어긋나고 30퍼센트 늘어진 것이 모두 겹쳐도", all(a >= b * (5.0 if mu < 0.7 else 1.1) for mu, (a, b) in br.items()) and lead_in() > 1.0,
                      ", ".join(f"마찰 {mu} 에서 {a:.0f} 대 {b:.1f} 뉴턴밀리미터" for mu, (a, b) in br.items()) + f". 바퀴를 {n_lo:.1f}~{n_hi:.1f} 뉴턴으로 누름(가장 약할 때와 가장 셀 때, {LEAF_D:g} mm 휨). 폴 무게는 속이 꽉 찬 것으로 봄. 바퀴를 씌울 때 머리 비탈이 {lead_in():.1f} mm 안쪽에서 받아 줌"))
    dn_ = {mu: (hand_need(mu, GRIPS["손잡이 턱 가까이"], extra=RT), max(hand_need(mu, Z_TIP, a, b, RT) for a, b in SLANT.values())) for mu in (0.2, 0.3, 0.5)}
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감(바퀴 이끝에 1 뉴턴 짐)", all(a * 1.5 <= HAND and b < HAND for a, b in dn_.values()),
                      "손잡이 턱 가까이 쥘 때(1.5배 넘게 남음)와 꼬치 끝을 15도 비스듬히 밀 때: " + ", ".join(f"마찰 {mu} 에서 {a:.1f}·{b:.1f} 뉴턴" for mu, (a, b) in dn_.items()) + ". 누름 판, 폴, 핀, 레버 마찰과 부품 무게까지"))
    ft = J["fast_table()"]
    ok = all(b == 0 and abs(sum(v[1:]) / len(v[1:]) - 18.0) < 1.0 for v, b in ft.values())
    rows.append(K.row("1초에 두 왕복해도 이를 건너뛰거나 더 돌지 않음(시간 흉내 0.00025초마다)", ok,
                      "; ".join(f"마찰 {mu}{' 끝에서 갑자기 되돌림' if sl_ else ''} 왕복마다 {'·'.join(f'{x:.1f}' for x in v)}도" for (_, mu, sl_), (v, _) in ft.items()) + ". 누름 판이 30퍼센트 늘어진 것으로 봄"))
    lm = lost_motion()
    mm = [v[0] * DEG * AH for v in lm]
    rows.append(K.row("헛가는 양을 입체로 재서 학생 글에 적음", all(abs(a - b) < 1.0 for a, b in zip(mm, LOST_TXT)) and all(v[1] <= TOL_V and v[2] > 0.3 for v in lm) and f"{LOST_TXT[0]} mm쯤, 올릴 때는 {LOST_TXT[1]} mm쯤" in GUIDE["steps"][8],
                      f"손잡이를 내릴 때 {lm[0][0]:.1f}도({mm[0]:.1f} mm), 올릴 때 {lm[1][0]:.1f}도({mm[1]:.1f} mm) 뒤에 바퀴가 돎. 그 자리에서 폴과 바퀴 입체가 겹침 {lm[0][1]:.3f}·{lm[1][1]:.3f}, 바퀴를 붙잡고 1도 더 가면 {lm[0][2]:.1f}·{lm[1][2]:.1f} 세제곱 mm. 원본의 이 수와 레버 비에서 나온 값"))
    sr = stress_rows() + J[JOBS[-2]] + J[JOBS[-1]]
    ph, pp = max(pawl_load("hook", m)[0] for m in (0.0, 0.2, 0.3, 0.5)), max(pawl_load("push", m)[0] for m in (0.0, 0.2, 0.3, 0.5))
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
                      f"경우: 바퀴를 50 뉴턴까지 붙잡고 손잡이를 10 뉴턴으로 밂(폴이 미는 힘 갈고리 폴 {ph:.0f}, 미는 폴 {pp:.0f} 뉴턴), 멈춤 벽에 대고 밂, 앞으로 당김. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr)))
    ap_ = J["anchor_pull()"]
    rows.append(K.row(f"꼬치 넷({'·'.join(holes)})이 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향, 붙잡는 손 50 뉴턴은 바퀴 둘레 12곳, 손잡이 높이 {Z_TIP:.1f} mm"))
    fd, fw = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상",
                      AH >= 18 and HB1 - HB0 >= 8 and Z_TIP <= TIP and fd >= FING_NEED, f"축에서 {AH:.1f}, 물림 {HB1 - HB0:.1f}, 꼬치 끝 {Z_TIP:.1f}, 한 왕복 가장 가까운 것 {fw} {fd:.1f} mm"))
    (pn, cv), (pg, _), (ps, _), (th, _) = (J[k] for k in JOBS[:4])
    top = lambda q: max(q.items(), key=lambda v: v[1]["F"])                   # noqa: E731
    say = lambda k, v: f"{k[0]}~{k[1]} {v['F']:.1f} 뉴턴(벌어진 각 {v['ang']:.0f}도)"   # noqa: E731
    cm = max(cv)
    big = [v for v in cv if v[0] > PINCH_LIM]
    flat = sum(max(v[7]) <= OPEN_MAX for v in big)
    rows.append(K.row(f"손가락 끼임(공통 셈, 점마다): 손가락(지름 16)이 들어갔다가 닫히는 틈은 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v["F"] < PINCH_LIM for q in (pn, pg, ps) for v in q.values()),
                      "닫히는 쌍: " + "; ".join(say(k, v) for k, v in sorted(pn.items(), key=lambda q: -q[1]["F"])) + f". 0.3 mm 클 때 가장 센 것 {say(*top(pg))}, 작을 때 {say(*top(ps))}. 벌어진 각이 90도를 넘으면 밀려나는 것으로 봄. "
                      f"다른 몸에 이미 덮여 뺀 자리 {len(cv)}곳(덮은 몸과의 짝을 같은 셈으로 셈), 그 가운데 한도를 넘을 수 있는 곳 {len(big)}(들어갈 때부터 12 mm 까지 벌어진 각이 내내 90도 이하인 곳 {flat}, 들어갈 때나 중간에 90도를 넘은 곳 {len(big) - flat}), 가장 큰 값 {cm[0]:.0f} 뉴턴({cm[1]}~{cm[2]}, 덮은 몸 {'·'.join(cm[3])}). 그 밖에 뺀 것 없음. "
                      f"참고(판정에 안 넣음): 가는 손가락(지름 10 이 들어가 7.5 까지)은 가장 센 것 {say(*top(th))}. 이 값은 레버에 덮인 자리를 뺀 것이고, 입체로 따로 재면(1 mm 칸, 5 mm 꼬치) 가는 손가락은 레버 뒤로 비스듬히 들어가 미는 폴~바퀴 39, 미는 폴~레버 통 38 뉴턴까지 눌릴 수 있음(지름 16 은 덮인 자리에 닿는 길이 없음). 레버 0.2도, 0.5 mm 간격(참고와 크기를 바꾼 것은 1 mm), 센 자리는 0.1 mm"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm(누름 판은 바퀴에 눌려 휜 꼴로 봄)"))
    wl = walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 톱니 허리 2 mm 이상", min(wl.values()) >= K.MIN_WALL and tw >= K.MIN_WALL,
                      ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90) + f", 톱니 높이 가운데 두께 {tw:.2f}"))
    ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and all(SK_BACK + L - (TOP[k] + CAP_UP + CAP_T) >= 1.0 for k, L in (("wheel", SK_W), ("lever", SK_P))) and RINGS == {2: 0, 4: 0}
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 축 꼬치가 빗장 앞으로 1 mm 넘게 나옴", ok, f"{CUT_TXT}. 바퀴 축 꼬치 끝 {SK_BACK + SK_W:.1f}(빗장 앞면 {TOP['wheel'] + CAP_UP + CAP_T:.1f}), 레버 축 꼬치 끝 {SK_BACK + SK_P:.1f}(빗장 앞면 {TOP['lever'] + CAP_UP + CAP_T:.1f}). 멈춤 고리는 쓰지 않음"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt_ = _watertight(m)
        ok = ok and wt_ and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt_ else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = {int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)}
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q['count'] == len(q['at']) for q in SKEWERS if q['at']) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][6] for h in holes)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
SKC, RGC, HORN = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b"), ("#fdba74", "#b45309")
COL = {"받침판": ("#fde3c4", "#b45309"), "바퀴": ("#93c5fd", "#1e40af"), "레버": ("#fbbf24", "#92400e"), "갈고리 폴": ("#fca5a5", "#b91c1c"), "미는 폴": ("#86efac", "#15803d"), "바퀴 빗장": RGC, "레버 빗장": RGC}
ORDER = ("받침판", "받침 꼬치 1", "받침 꼬치 2", "바퀴", "미는 폴", "갈고리 폴", "바퀴 빗장", "바퀴 축 꼬치", "레버", "폴 꼬치", "레버 빗장", "레버 축 꼬치", "손잡이 꼬치")
DRAW = cycle()[285]


def front_proj(m):
    return K.D.man_plan(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def horn_fronts(o):
    """앞에서 본 굴대 통 끝의 두 뿔"""
    y = SLOT_HW - (HEAD - SLOT_H) / math.tan(CONE * DEG)
    return [circ(TUBE_R, o).intersection(box(o[0] - 20, o[1] + a, o[0] + 20, o[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


def fence_plans():
    """앞에서 본 멈춤 벽과 울타리"""
    return [affinity.translate(wall_plan(), *OP), affinity.translate(guard_plan(), *OW), affinity.translate(cradle_plan(), *OW)]


def _paint(f, d, proj, op=0.95):
    for k in ORDER:
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, op)
        if proj is front_proj and k == "받침판":
            for g in fence_plans():
                f.path(g, *HORN, 0.9, op)
        if proj is front_proj and k == "레버":
            f.path(circ(HUB_R["lever"], OP), "none", COL[k][1], 0.8, 0.9)
        if proj is front_proj and "빗장" in k:
            for g in horn_fronts(OW if k[0] == "바" else OP):
                f.path(g, *HORN, 0.9, op)


def draw_assembly():
    f = K.Fig(1200, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 손잡이를 올리는 가운데쯤의 모습이에요", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d = all_solids(DRAW)
    _paint(f, d, front_proj)
    hx, hy = hand_xy(DRAW[0])
    q = pin_xy(DRAW[0])
    f.label(hx, hy, 62, 170, "손잡이 꼬치", "start")
    f.label(OP[0] + 8, OP[1], 62, 124, f"빗장과 축 꼬치({H_P})", "start")
    f.label(OP[0] + 26, OP[1] + 11, 62, 152, "레버(손으로 흔들어요)", "start")
    m1 = pol(40.0, DRAW[3] + 6, q)
    f.label(*m1, 62, 108, "미는 폴", "start")
    f.label(OW[0] + 38, OW[1] - 10, 62, 62, "래칫 바퀴", "start")
    f.label(OW[0] + 8, OW[1], 62, 80, f"빗장과 축 꼬치({H_W})", "start")
    m2 = pol(30.0, DRAW[2] - 14, q)
    f.label(*m2, -82, 158, "갈고리 폴", "end")
    f.label(OW[0] - 57, OW[1] + 6, -66, 22, "울타리(손가락 막이)", "end")
    f.label(OW[0] + 41, OW[1] - 45, 62, 40, "아래 울타리(손가락 막이)", "start")
    f.label(OP[0] - 6, OP[1] + 19, -46, 169, "멈춤 벽", "end")
    f.label(OP[0] + 34, OP[1] - 9, 62, 94, "멈춤 턱", "start")
    f.arc_arrow(OW[0], OW[1], 33, 250, 200)
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, side_proj, 0.8)
    f.label(52, hy, 66, hy + 12, "손잡이", "start")
    f.label(30, OP[1] - 10, 66, 128, "레버", "start")
    f.label(14, OP[1] - 36, 66, 104, "두 폴", "start")
    f.label(13, OW[1] - 24, 66, 50, "래칫 바퀴", "start")
    f.label(3, OW[1] + 26, 66, 80, "받침판", "start")
    K.notes(f, 690, ["● 손잡이를 내리면 갈고리 폴이 톱니를 끌어 올리고, 올리면 미는 폴이 톱니를 밀어 내려요. 바퀴는 늘 시계 방향으로 돌아요.",
                     "● 뒤에서 앞으로: 받침판, 미는 폴, 갈고리 폴, 레버, 빗장, 손잡이. 바퀴 속에는 누름 판이 숨어 있어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 980)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.9

    def put(m, cx, cy, title, lines=()):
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

    put(base_make(), 290, 290, "받침판", [f"굴대 통 지름 {2 * TUBE_R:.1f}, 두 통 사이 {math.hypot(*F_):.1f}", "아래쪽의 얇은 판이 누름 판이에요. 건드려 꺾지 않아요"])
    put(wheel_make(), 720, 230, "래칫 바퀴", [f"이끝 반지름 {RT:.1f}, 톱니 {NT}개", "움푹한 뒤쪽이 위로 오게 뽑아요"])
    put(cap_make(), 1060, 160, "빗장 2개", [f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}"])
    put(lever_make(), 1040, 420, "레버", [f"축에서 손잡이까지 {AH:.1f}, 폴 구멍까지 {AQ:.1f}"])
    put(hook_make(), 250, 750, "갈고리 폴", [f"구멍에서 코까지 {L_NOSE['hook']:.1f}, 두께 {PZ['hook'][1] - PZ['hook'][0]:.1f}"])
    put(push_make(), 720, 750, "미는 폴", [f"구멍에서 코까지 {L_NOSE['push']:.1f}, 두께 {PZ['push'][1] - PZ['push'][0]:.1f}"])
    K.notes(g, 930, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    da, dz = ({k: front_proj(m) for k, m in all_solids(t).items()} for t in (ASM, DRAW))
    T = GUIDE["steps"]
    tb = [circ(TUBE_R, OW), circ(TUBE_R, OP)]
    base = [da["받침판"], *fence_plans()]
    b1, b2 = [da["바퀴 빗장"]] + horn_fronts(OW), [da["레버 빗장"]] + horn_fronts(OP)
    o2 = base + [da["바퀴"], tb[0]]
    o3 = o2 + [da["미는 폴"], da["갈고리 폴"]]
    o4 = o3 + [da["레버"], circ(HUB_R["lever"], OP), tb[1]]
    o5 = o4 + [da["폴 꼬치"]]
    o6 = o5 + b1 + b2
    z = [dz["받침판"], *fence_plans(), dz["바퀴"], dz["미는 폴"], dz["갈고리 폴"], dz["레버"], circ(HUB_R["lever"], OP), dz["폴 꼬치"]] + b1 + b2
    desk = [(-50, 162, "책상에서")]
    allh = [H_W, H_P, *H_B]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[da["바퀴"], tb[0]], old=base + [tb[1]], text=desk),
        dict(cap=T[2], new=[da["미는 폴"], da["갈고리 폴"]], old=o2 + [tb[1]], text=desk),
        dict(cap=T[3], new=[da["레버"], circ(HUB_R["lever"], OP), tb[1]], old=o3, text=desk),
        dict(cap=T[4], new=[da["폴 꼬치"]], old=o4, text=desk,
             stack=[("미는 폴", PZ["push"][1] - PZ["push"][0], "old"), ("갈고리 폴", PZ["hook"][1] - PZ["hook"][0], "old"), ("레버", LP1 - LP0, "old")], stack_title="폴 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[5], new=b1 + b2, old=o5, arrows=[(o[0] + 34, o[1], o[0] + 13, o[1]) for o in (OW, OP)], text=desk),
        dict(cap=T[6], old=o6, sk=allh,
             stack=[("뒤판", 6.0, "board"), ("받침판과 굴대 통", LHF + CAP_UP, "old"), ("빗장", CAP_T, "new")], stack_title="레버 축 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[7], new=[da["손잡이 꼬치"]], old=o6, sk_old=allh,
             stack=[("레버 속", HB1 - HB0, "old"), ("손잡이", Z_TIP - HB1, "gap")], stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[8], old=z + [dz["손잡이 꼬치"]], sk_old=allh, spin=[(OW[0], OW[1], 40, 330, 280)], arrows=[(54, 148, 54, 162), (54, 148, 54, 134)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("B", "P"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "2~6단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(ASM), statics()
    pr = lambda f_, m: dict(kind="print", file=f"206-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), pr("wheel", mv["바퀴"])]),
        dict(text=T[2], add=[pr("push", mv["미는 폴"]), pr("hook", mv["갈고리 폴"])]),
        dict(text=T[3], add=[pr("lever", mv["레버"])]),
        dict(text=T[4], add=[sk(SK_PIN, "폴 구멍", mv["폴 꼬치"])]),
        dict(text=T[5], add=[pr("bar", st["바퀴 빗장"]), pr("bar", st["레버 빗장"])]),
        dict(text=T[6], add=[sk(SK_W, H_W, st["바퀴 축 꼬치"]), sk(SK_P, H_P, st["레버 축 꼬치"]), *(sk(SK_B[i], h, st[f"받침 꼬치 {i + 1}"]) for i, h in enumerate(H_B))]),
        dict(text=T[7], add=[sk(SK_HAN, "손잡이", mv["손잡이 꼬치"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
