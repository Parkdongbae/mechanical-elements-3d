# 215 멈추개 변형 2 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m215.ts, 키트 src/mm507/kit/k215.ts(K215·state215), 설계표 docs/mm507-sheets/215.md.
# 원문: 멈추개의 다른 변형. 작동은 212 와 견주면 쉽게 알 수 있다(태엽을 감는 바퀴 수를 막는 장치).
#
# 원본 비율 그대로(1 단위 = 61.54 mm, 축 사이 1.30 -> 80 mm): 홈 6개, 핀 길 반지름 0.7249, 핀 0.06, 오목한 면 0.698, 큰 원판 0.82, 잠금 원판 0.69(여기 0.683). 동력은 왼쪽 원판(손잡이).
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 별 바퀴를 두 겹으로 나눔. 뒤 겹에는 핀이 드나드는 넓은 홈 여섯, 앞 겹에는 잠금 원판과 맞는 오목한 면 다섯과 볼록한 면 하나(앞 겹에는 핀이 보이는 창만).
#   한 겹이면 홈 어귀와 오목한 면이 같은 뾰족한 끝을 나눠 써서, 뽑기 오차가 한쪽 0.1 mm 만 돼도 핀이 끝에 걸림(검토 때 셈). 두 겹이면 0.3 mm 도 됨.
#   홈을 넓힘, 잠금 원판의 파낸 곳을 앞 겹 끝이 실제로 지나는 자리만 파서 좁힘, 볼록한 면을 낮춤(멈춤 사이를 5.0 바퀴로 맞춤), 손잡이를 더하고 표시등을 뺌.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 바닥 0~3.6(둘레 ~7.6) · 큰 원판 4.5~7.6 · 별 뒤 겹(홈)과 핀 8.8~12.5 · 잠금 원판의 목(45도로 넓어짐) 10.7~17.6 · 별 앞 겹과 잠금 원판 17.6~22.8 · 별의 빗장 22.9~25.4 · 원판 가운데 통 ~33.3 · 원판의 빗장 33.4~35.9 · 손잡이 끝 51.3.
# 안 빠지게: 굴대 통 둘 다 끝의 비탈진 홈에 밀어 넣은 빗장이 막고, 빗장은 가운데 꼬치가 막음. 핀이 별 쪽을 보는 자세(al = 360)에서는 잠금 원판의 파낸 자리가 별을 봐서, 원판을 먼저 끼운 뒤 별을 앞에서 곧게 끼울 수 있음.
# 각: al = 손잡이 원판이 돈 각(도, 반시계 +, 0 이면 핀이 별 바퀴 쪽), be = 별 바퀴 각(도, 0 이면 홈 하나가 왼쪽). al = 540 이 감기 한가운데.
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union

if __name__ == "__main__":                        # 나눠 맡긴 셈(--job)으로 불렸을 때
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import core as K

NO = 215
NAME = "멈추개 변형 2"
MODEL = "m215"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k215.ts K215) ═════════════════
M_D, M_RE, M_PIN, M_HW, M_BOT, M_RB, M_FL, M_RD, M_RL, M_CUT = 1.30, 0.805, 0.06, 0.066, 0.569, 0.7465, 0.698, 0.82, 0.69, 0.77
M_RF = math.sqrt(M_D ** 2 + M_RE ** 2 - 2 * M_D * M_RE * math.cos(30 * DEG))      # 0.7249
SHEET_TURNS, SHEET_AW = 1804.4 / 360, 33.730
H_A, H_B = "G8", "O8"
A, B = K.hole(H_A), K.hole(H_B)                   # 왼쪽 축(손잡이 원판), 오른쪽 축(별 바퀴)
D = B[0] - A[0]                                   # 80
SC = D / M_D                                      # 61.54 mm / 단위
AW = math.degrees(math.acos((M_D ** 2 + M_RF ** 2 - M_RE ** 2) / (2 * M_D * M_RF)))
RF, PR, RB, R_FL, R_DISC = M_RF * SC, M_PIN * SC, M_RB * SC, M_FL * SC, M_RD * SC

# ═════════════════ 앞뒤(z) ═════════════════
Z_FLOOR, Z_THICK, Z_PADA, Z_BASE, Z_PADB = 3.6, 4.0, 4.4, 7.6, 8.7      # 우물 바닥, 굴대 둘레의 두꺼운 바닥, 왼쪽 턱, 받침판 앞면, 오른쪽 턱
DW0, SW0 = 4.5, 8.8                               # 손잡이 원판 뒷면, 별 바퀴 뒷면
PIN_TOP, ZC0 = 12.5, 10.7                         # 핀 끝, 잠금 원판의 목이 넓어지기 시작하는 높이
SK_BACK = -8.0
SK_A, SK_B, SK_AN = 45, 35, 15
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.15                                        # 도는 자리의 틈(한쪽)
GAP_L = 0.9                                       # 잠금 원판 테와 오목한 면 사이(원본 0.008 단위 = 0.49). 두 윤곽이 0.3 mm 씩 통통하게 나와도 돌게
RL = R_FL - GAP_L                                 # 잠금 원판 42.1 (원본 0.69 단위 = 42.5)
HW = PR + 0.7                                     # 홈 반폭(원본 0.066 단위 = 4.06)
R_ARM, FLARE, FLARE_A, R_ARM_TIP = 43.5, 5.5, 35.0, 1.2      # 별 뒤 겹: 끝 반지름, 홈 어귀를 벌린 깊이와 한쪽 각, 모서리 둥글림
R_CUSP, R_CVX, R_TIP = 47.5, 42.5, 1.0            # 별 앞 겹: 뾰족한 끝 반지름, 볼록한 면 반지름, 모서리 둥글림
R_HORN, CUT_GAP, CUT_MORE = 1.6, 0.89, 1.0        # 잠금 원판의 파낸 곳: 모서리 둥글림, 별이 지나는 자리에서 뜬 거리, 별이 앞서거나 뒤처지는 몫(도)
R_SCOOP = 40.7                                    # 별 뒤 겹의 바깥 가장자리를 오목하게 덜어 낸 원(중심은 오목한 면과 같음): 앞에서 끼울 때 잠금 원판의 뿔에 안 걸리게
DROP = 1.0                                        # 별을 앞에서 끼울 때 별의 뒤 겹과 잠금 원판 사이
NECK_GAP = 1.3                                    # 잠금 원판의 목과 별 뒤 겹 끝 사이
R_NECK = D - R_ARM - NECK_GAP                     # 35.2
ZC1 = ZC0 + RL - R_NECK                           # 목이 45도로 다 넓어진 높이 = 별 앞 겹과 잠금 원판의 뒷면
Z_TOP = 22.8                                      # 둘의 앞면
TT_A, TT_B = 33.3, Z_TOP                          # 손잡이 원판의 통 끝, 별의 앞면(여기에 빗장이 얹힘)
CAP_T, HEAD = 2.5, 4.6                            # 빗장 두께, 굴대 통이 그 위로 더 나온 높이
KNOB_TOP = 51.3
SPOKE = 3.8                                       # 별의 살을 덜어 낸 구멍 둘레에 남긴 벽
WIN = 3.0                                         # 앞 겹의 창 둘레에 남긴 살
RH, KNOB_R = 35.4, 6.6                            # 축에서 손잡이까지, 손잡이 반지름
POST_RA, POST_RB, CAP_R, HUB_RA = 9.1, 8.5, 11.2, 13.4
CAP_HW = K.FIT_D / 2 + 2.02
SLOT_HW = CAP_HW + 0.15
CONE = 45.0
PAD_RA, PAD_RB, THICK_R, ROOT = 14.0, 28.0, 22.0, 1.5      # 턱 둘의 반지름, 두꺼운 바닥의 반지름, 오른쪽 굴대 뿌리를 넓힌 양
RECESS = 51.5                                     # 큰 원판이 들어앉는 자리
H_ANCH = ("L12", "L4")

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
MUS = (0.0, 0.2, 0.3, 0.5)                        # 응력을 볼 때의 마찰
FAT = ((0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3), (0.2, -0.2), (-0.2, 0.2))      # 뽑기 오차: (모든 윤곽이 한쪽으로 통통한 양, 두 축 사이가 멀어진 양)
TOL_V = 0.01
WALL, SKIN = 1.6, 1.2                             # 벽 4겹, 위아래 면: 속 채움은 힘을 받는다고 치지 않음
Z_HAND = KNOB_TOP - FING_L / 2
Z_PIN, Z_LOCK = (SW0 + PIN_TOP) / 2, (ZC1 + Z_TOP) / 2      # 핀이 미는 높이, 잠금 원판이 미는 높이
zc = lambda q: Z_PIN if q["who"] == "핀" else Z_LOCK      # noqa: E731


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def up(m, z):
    return m.translate((0.0, 0.0, float(z)))


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - gap <= q[i + 3] and q[i] - gap <= p[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게). 앞뒤 어느 쪽을 바닥에 놓아도 안 새는 첫 값을 씀"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01):
        q = m.as_original().simplify(tol)
        if all(_watertight(_flat(q.rotate((a, 0.0, 0.0)))) for a in (0.0, 180.0)):
            break
    return q


def rot(p, a):
    """점들 p 를 a 도 돌림"""
    c, s = np.cos(np.asarray(a) * DEG), np.sin(np.asarray(a) * DEG)
    return np.stack([p[..., 0] * c - p[..., 1] * s, p[..., 0] * s + p[..., 1] * c], -1)


def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def put(g, a, c):
    """윤곽을 a 도 돌려 c 로 옮김"""
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def _round(g, r):
    return g.buffer(-r, 24).buffer(r, 24).simplify(0.003)


# ═════════════════ 앞모습 윤곽 ═════════════════
@lru_cache(None)
def slot_void():
    """홈 하나(+x 쪽): 곧은 두 벽, 둥근 바닥, 벌어진 어귀"""
    x0, t, bot = R_ARM - FLARE, math.tan(FLARE_A * DEG), min(M_BOT * SC - M_HW * SC, D - RF - PR - 1.0)
    return unary_union([box(bot + HW, -HW, 2 * RB, HW), circ(HW, (bot + HW, 0.0), 48), Polygon([(x0, -HW), (R_ARM + 6, -HW - (FLARE + 6) * t), (R_ARM + 6, HW + (FLARE + 6) * t), (x0, HW)])])


@lru_cache(None)
def arm_plan():
    """별 뒤 겹(별 각 0): 둥근 판에 홈 여섯(-60+60k 도)"""
    g = circ(R_ARM, n=256)
    for k in range(6):
        g = g.difference(affinity.rotate(slot_void(), 60 * k - 60, origin=(0, 0)))
        if k != 3:
            g = g.difference(circ(R_SCOOP, (D * math.cos((60 * k - 90) * DEG), D * math.sin((60 * k - 90) * DEG)), 512))
    return _round(g, R_ARM_TIP)


@lru_cache(None)
def star_outline(convex=True):
    """별 앞 겹(별 각 0): 오목한 면은 -90+60k 도(중심이 축 사이 거리만큼 떨어진 원호), k = 3(90도)만 볼록. convex=False 면 여섯 면 모두 오목(가운데 칸들의 셈에만 씀)"""
    g = circ(R_CUSP, n=256)
    for k in range(6):
        g = g.difference(circ(R_FL, (D * math.cos((60 * k - 90) * DEG), D * math.sin((60 * k - 90) * DEG)), 512))
    if convex:
        g = g.union(circ(R_CVX, n=256).intersection(Polygon([(0, 0), (60, 60 * math.tan(60 * DEG)), (-60, 60 * math.tan(60 * DEG))])))
    return _round(g, R_TIP)


@lru_cache(None)
def star_plan():
    return star_outline()


@lru_cache(None)
def window():
    """앞 겹의 창 하나(+x 쪽): 홈 속의 핀이 보이게. 둘레에 살을 남김"""
    s = affinity.rotate(star_outline(False), 60.0, origin=(0, 0))
    g = slot_void().intersection(s.buffer(-WIN, 24)).intersection(box(32.0, -20, 39.3, 20))
    return g.buffer(-2.0, 16).buffer(2.0, 16)


@lru_cache(None)
def star_tip():
    """별 앞 겹의 끝이 별 축에서 가장 먼 거리"""
    return float(np.hypot(*shapely.get_coordinates(star_outline(False).exterior).T).max())


@lru_cache(None)
def lock_plan():
    """잠금 원판(핀 쪽이 0도): 둥근 원판에서, 별 앞 겹이 도는 동안 실제로 지나는 자리만 파냄"""
    s, way = star_outline(False), []
    for a in range(-34, 35, 2):
        w = CUT_MORE * min(1.0, max(0.0, (30 - abs(a)) / 6))
        for d in (-w, w) if w else (0.0,):
            way.append(affinity.rotate(put(s, slot_line(a) + d, (D, 0.0)), -a, origin=(0, 0)).intersection(box(20, -30, 60, 30)))
    drop = put(arm_plan(), slot_line(0.0), (D, 0.0)).buffer(DROP, 12)          # 핀이 별을 볼 때는 별을 앞에서 곧게 끼울 수 있게
    g = circ(RL, n=512).difference(unary_union(way).simplify(0.003).buffer(CUT_GAP, 12)).difference(drop)
    return _round(max(getattr(g, "geoms", [g]), key=lambda q: q.area), R_HORN)


# ═════════════════ 물림(평면): 원판 각마다 별 바퀴가 놓일 수 있는 범위 ═════════════════
def slot_line(a):
    """핀이 홈 가운데 있을 때의 별 각(원본 state215 의 식). a 는 -180~180(여럿도 됨)"""
    a = np.asarray(a, float)
    r = np.where(np.abs(a) > AW, np.where(a < 0, 30.0, -30.0), -np.degrees(np.arctan2(RF * np.sin(a * DEG), D - RF * np.cos(a * DEG))))
    return float(r) if r.ndim == 0 else r


def _ring(g, h):
    """둘레를 h 마다 나눈 점과 바깥쪽 방향"""
    r = orient(g if g.geom_type == "Polygon" else max(g.geoms, key=lambda q: q.area)).exterior
    c, n = shapely.get_coordinates(r), int(r.length / h)
    u, s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]), (np.arange(n) + 0.5) * r.length / n
    at = lambda x: np.stack([np.interp(x % r.length, u, c[:, 0]), np.interp(x % r.length, u, c[:, 1])], 1)      # noqa: E731
    t = at(s + 0.03) - at(s - 0.03)
    t /= np.linalg.norm(t, axis=1)[:, None]
    return at(s), np.stack([t[:, 1], -t[:, 0]], 1)


RR, NA, FAR = np.arange(35.0, 53.0, 0.03, dtype=np.float32), 18000, 30000          # 별 축에서 잰 반지름 칸, 한 바퀴를 나눈 칸(0.02도), 안 막힘


class Mesh:
    """맞물림 한 벌: 별 앞 겹 윤곽(별 각 0 에서 홈 하나가 180도), 별 뒤 겹 윤곽, 잠금 원판 윤곽(핀이 0도), 핀 반지름. 별을 돌려 가며 겹치는지 보지 않고, 점마다 처음 막힐 때까지 돌 수 있는 각을 표로 찾음"""

    def __init__(self, star, arms, lock, pr):
        q, _ = _ring(star, 0.01)
        r, a = np.hypot(*q.T), np.degrees(np.arctan2(q[:, 1], q[:, 0])) % 360.0
        env = np.zeros(NA)                                                    # 별의 바깥 테두리: 각마다 가장 먼 반지름
        np.maximum.at(env, (a * 50).astype(int) % NA, r)
        while (env == 0).any():
            env = np.where(env == 0, np.maximum(np.roll(env, 1), np.roll(env, -1)), env)
        self.env, self.dn, self.up, idx = env, np.empty((len(RR), NA), np.int16), np.empty((len(RR), NA), np.int16), np.arange(2 * NA, dtype=np.int32)
        for i in range(0, len(RR), 40):
            bad = np.tile(env[None] > RR[i:i + 40, None], (1, 2))
            self.dn[i:i + 40] = np.minimum(idx[NA:] - np.maximum.accumulate(np.where(bad, idx, np.int32(-10 ** 6)), 1)[:, NA:], FAR)
            self.up[i:i + 40] = np.minimum(np.minimum.accumulate(np.where(bad, idx, np.int32(10 ** 6))[:, ::-1], 1)[:, ::-1][:, :NA] - idx[:NA], FAR)
        q, _ = _ring(arms, 0.01)
        r, a = np.hypot(*q.T), np.degrees(np.arctan2(q[:, 1], q[:, 0])) % 360.0
        self.pr, self.rho, self.wall = pr, np.arange(D - RF - 1.0, 58.0, 0.02), {}
        for sg in (1, -1):                                                    # 홈의 두 벽: 핀 가운데의 반지름마다 홈 가운데 줄에서 벽까지 갈 수 있는 각과 닿는 점
            da = sg * (180.0 - a)                                             # sg 1: 별 각이 커질 때 핀에 닿는 벽(180도보다 작은 쪽)
            k = np.nonzero((da > 0) & (da < 30) & (r > D - RF - PR - 0.9))[0][::2]
            qr, qa, w, j = r[k], da[k] * DEG, np.empty(len(self.rho)), np.empty(len(self.rho), int)
            for i in range(0, len(self.rho), 100):
                R = self.rho[i:i + 100, None]
                c = (R ** 2 + qr ** 2 - pr ** 2) / (2 * R * qr)
                h = np.where(c < 1, qa - np.arccos(np.clip(c, -1, 1)), 9.0)
                j[i:i + 100], w[i:i + 100] = h.argmin(1), h.min(1)
            self.wall[sg] = (np.degrees(w), qr[j], qa[j])
        self.lp, self.ln = _ring(lock, 0.1)
        rl = np.hypot(*self.lp.T)
        c = rl > rl.max() - 0.012                                             # 둥근 테 위의 점은 방향이 곧은 반지름 쪽
        self.ln[c] = self.lp[c] / rl[c][:, None]

    def ends(self, a, off, side, dp=0.0, near=None):
        """원판 각들 a, 별 축이 비킨 양 off, 축 사이가 달라진 양 dp: 별이 side 쪽(1 각이 커지는 쪽)으로 갈 수 있는 끝. 돌려줌 (별 각(자리가 없으면 nan), 막는 몸 0 핀·1 잠금 원판·-1 없음, 닿는 점, 원판에서 별로 향하는 방향, 별 축)"""
        o, n, i = np.stack([D + dp + off[:, 0], off[:, 1]], 1), len(a), np.arange(len(a))
        pc = rot(np.tile([[RF, 0.0]], (n, 1)), a)
        rp, fp = np.hypot(*(pc - o).T), np.degrees(np.arctan2(*(pc - o).T[::-1])) % 360.0
        jr = np.clip(((rp - self.rho[0]) / 0.02).round().astype(int), 0, len(self.rho) - 1)
        hi, lo = (np.where(rp < 57.9, self.wall[sg][0][jr], 500.0) for sg in (1, -1))
        b0 = slot_line(a) if near is None else near
        mid = (fp - 180.0 - b0 + 180.0) % 360.0 - 180.0 + b0                  # 핀이 홈 가운데일 때 별 각
        P = rot(self.lp[None], a[:, None]) - o[:, None]
        r = np.hypot(P[..., 0], P[..., 1])
        k = min(int((r < RR[-1]).sum(1).max()) + 1, r.shape[1] - 1)
        ix = np.argpartition(r, k, axis=1)[:, :k]
        P, r = np.take_along_axis(P, ix[..., None], 1), np.take_along_axis(r, ix, 1).astype(np.float32)
        f, close = np.degrees(np.arctan2(P[..., 1], P[..., 0])), r < RR[-1]
        cell = lambda b, q: ((f[q] - b[:, None]) % 360.0 * 50).astype(int) % NA      # noqa: E731
        start, left = np.full(n, np.nan), i
        tries = np.arange(-7.0, 7.01, 0.05)
        for d in tries[np.argsort(np.abs(tries))]:                            # 놓일 수 있는 가장 가까운 각
            if not len(left):
                break
            b = b0[left] + d
            ok = (b < mid[left] + hi[left]) & (b > mid[left] - lo[left]) & ~((self.env[cell(b, left)] > r[left]) & close[left]).any(1)
            start[left[ok]], left = b[ok], left[~ok]
        good = ~np.isnan(start)
        b = np.where(good, start, b0)
        nn = rot(self.ln[ix], a[:, None])
        ir = np.clip(((r - RR[0]) / 0.03).round().astype(int), 0, len(RR) - 1)
        T = np.where(close & (side * (P[..., 0] * nn[..., 1] - P[..., 1] * nn[..., 0]) < 0), (self.dn if side > 0 else self.up)[ir, cell(b, i)], FAR)
        sw = np.abs(P[..., 0] * nn[..., 1] - P[..., 1] * nn[..., 0])            # 표의 두 칸(0.04도, 표의 눈금 오차) 안에서 비긴 점들 가운데 별 팔이 가장 긴 점이 실제로 먼저 닿음(막힐 때까지 도는 각 = 틈 나누기 별 팔)
        jl = np.where(T <= T.min(1)[:, None] + 2, sw, -1.0).argmax(1)
        dl, dn = T[i, jl] / 50.0, (mid + hi - b) if side > 0 else (b - mid + lo)
        who, be = np.where(np.minimum(dl, dn) > 25.0, -1, np.where(dn < dl, 0, 1)), b + side * np.minimum(dl, dn)
        qr, qa = self.wall[side][1][jr], self.wall[side][2][jr]
        an = (be + 180.0) * DEG - side * qa
        pp = np.stack([qr * np.cos(an), qr * np.sin(an)], 1) + o
        pn = (pp - pc) / np.linalg.norm(pp - pc, axis=1)[:, None]
        pin = (who == 0)[:, None]
        return np.where(good, be, np.nan), who, np.where(pin, pp, P[i, jl] + o), np.where(pin, pn, nn[i, jl]), o


@lru_cache(None)
def mesh(end=False, e=0.0):
    """end: 볼록한 면이 다가오는 끝 칸(별을 미리 -240도 돌려 놓음). e: 모든 윤곽이 저마다 한쪽 e mm 통통하게(음수는 홀쭉하게) 뽑힌 것"""
    s, lk = affinity.rotate(star_plan(), -240.0, origin=(0, 0)) if end else star_outline(False), lock_plan()
    return Mesh(*(g.buffer(e, 24) if e else g for g in (s, arm_plan(), lk)), PR + e)


def both(m, a, off=(0.0, 0.0), dp=0.0, near=None):
    """원판 각들에서 별이 놓일 수 있는 (아래, 위) 끝. 자리가 없으면 nan"""
    a = np.atleast_1d(np.asarray(a, float))
    o, out = np.tile(np.array(off, float), (len(a), 1)), []
    for side in (-1, 1):
        out.append(np.concatenate([m.ends(a[i:i + 400], o[i:i + 400], side, dp, None if near is None else np.full(len(a[i:i + 400]), float(near)))[0] for i in range(0, len(a), 400)]))
    return np.stack(out, 1)


DA = 0.25                                         # 물림을 재는 원판 각 간격(도)
A_IN = 62.0                                       # 이보다 멀면 핀도 파낸 곳도 별에서 떨어져 범위가 늘 같음


def stop_angle(m, dp=0.0):
    """끝 칸에서 별이 놓일 자리가 있는 마지막 원판 각(0.002도까지)과 거기까지의 (각들, 범위)"""
    te = np.arange(-A_IN, 30.0, DA)
    q = both(m, te, dp=dp)
    n = int(np.argmax(np.isnan(q[:, 0])))
    te, q, x0, x1 = te[:n], q[:n], te[n - 1], te[n - 1] + DA
    while x1 - x0 > 0.002:
        g = np.linspace(x0, x1, 12)
        v = both(m, g, dp=dp, near=q[-1].mean())
        k = int(np.argmax(np.isnan(v[:, 0]))) if np.isnan(v[:, 0]).any() else 12
        if k > 1:
            te, q = np.append(te, g[k - 1]), np.append(q, v[k - 1:k], 0)
        x0, x1 = g[max(k - 1, 0)], g[min(k, 11)]
        if k == 12:
            break
    return te, q


@lru_cache(None)
def tables():
    """(각, 가운데 칸들의 범위, 각, 끝 칸의 범위): 원판 각마다 별 각의 (아래, 위) 끝. 끝 칸은 멈추는 각까지만"""
    path = os.environ.get("MM215_TAB")
    if path and os.path.exists(path):
        with open(path, "rb") as fh:
            return pickle.load(fh)
    al = np.arange(-A_IN, DA / 2, DA)
    mid = both(mesh(), al)
    al2 = np.concatenate([al, -al[-2::-1]])                                   # 가운데 칸들은 좌우가 같음(거울)
    return (al2, np.concatenate([mid, -mid[-2::-1, ::-1]]), *stop_angle(mesh(True)))


def limits(al):
    """원판이 돈 각 al(감기 전체) -> 별 각의 (아래, 위) 끝. 처음 칸은 끝 칸의 거울"""
    t, mid, te, end = tables()
    al = np.atleast_1d(np.asarray(al, float))
    j = np.floor((al + 180.0) / 360.0)
    a = al - 360.0 * j
    x = np.clip(a, -A_IN, A_IN)
    lo, hi = np.interp(x, t, mid[:, 0]), np.interp(x, t, mid[:, 1])
    e = j == 4
    lo[e], hi[e] = np.interp(x[e], te, end[:, 0]), np.interp(x[e], te, end[:, 1])
    s = j == -1
    lo[s], hi[s] = -np.interp(-x[s], te, end[:, 1]), -np.interp(-x[s], te, end[:, 0])
    return lo - 60.0 * j, hi - 60.0 * j


@lru_cache(None)
def stops():
    """틈을 안 쓴 별·원판이 처음 닿아 멈추는 두 각(풀린 끝, 감긴 끝)"""
    x0 = float(tables()[2][-1])
    return 0.0 - 360.0 - x0, 1440.0 + x0


@lru_cache(None)
def path(sgn=1, da=0.25):
    """손잡이를 한쪽 끝에서 다른 끝까지 천천히 돌릴 때(sgn 1 감기, -1 풀기) 별이 밀릴 때만 움직이는 길: (원판 각들, 별 각들). 별은 마찰로 제자리에 서 있다가 핀이나 잠금 원판이 밀면 그만큼만 감"""
    s0, s1 = stops()
    al = np.concatenate([[s0], np.arange(math.ceil(s0 / da + 0.01) * da, s1 - 0.01, da), [s1]])[::sgn]
    lo, hi = limits(al)
    be = np.empty(len(al))
    b = (lo[0] + hi[0]) / 2
    for i in range(len(al)):
        b = min(max(b, lo[i] + 0.04), hi[i] - 0.04) if hi[i] - lo[i] > 0.08 else (lo[i] + hi[i]) / 2
        be[i] = b
    return al, be


def rest(al):
    """그 원판 각에서 놓일 수 있는 범위의 가운데"""
    lo, hi = limits(al)
    return float((lo + hi)[0] / 2)


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
AL_ASM = 360.0                                    # 조립하는 자세: 핀이 오른쪽(별 쪽), 손잡이가 왼쪽. 잠금 원판의 파낸 자리가 별을 봐서 별을 앞에서 곧게 끼울 수 있음
BE_ASM = -60.0                                    # 그때 볼록한 면이 오른쪽 위


def knob_xy(al):
    return A[0] - RH * math.cos(al * DEG), A[1] - RH * math.sin(al * DEG)


@lru_cache(None)
def neck_local():
    """잠금 원판의 목(ZC0~ZC1): 위로 갈수록 45도로 넓어져 잠금 원판과 이어짐. 파낸 자리의 옆면도 45도로 물러남"""
    c = shapely.get_coordinates(orient(lock_plan()).exterior)[:-1]
    k = int(np.argmax(np.hypot(*c.T)))
    c = np.roll(c, -k, 0)
    c = c[np.hypot(*c.T) < RL - 0.01]
    ln = shapely.get_coordinates(LineString(c).simplify(0.02))
    h = ZC1 - ZC0 + 1.0
    tips = [mf.Manifold.cylinder(h, 0.98 * h, 0.0, 40).translate((x, y, ZC1 - h + 0.004)) for x, y in ln]
    dig = mf.Manifold.batch_boolean([mf.Manifold.batch_hull([a, b]) for a, b in zip(tips, tips[1:])], mf.OpType.Add)
    return (_cone(R_NECK, RL + 0.001, ZC0, ZC1 + 0.001, n=256) ^ K.prism(lock_plan(), ZC0 - 1, ZC1 + 0.01)) - dig


@lru_cache(None)
def driver_local():
    """손잡이 원판(핀이 +x): 큰 원판(앞뒤 모서리를 깎음) + 목 + 잠금 원판 + 핀(뿌리를 넓힘) + 가운데 통 + 손잡이. 한 몸"""
    c = 0.7
    m = _cone(R_DISC - c, R_DISC, DW0, DW0 + c, n=192) + _cyl(R_DISC, DW0 + c - 0.001, Z_BASE - c + 0.001, n=192) + _cone(R_DISC, R_DISC - c, Z_BASE - c, Z_BASE, n=192)
    m = m + _cyl(R_NECK, Z_BASE - 0.5, ZC0 + 0.001, n=256) + neck_local() + K.prism(lock_plan(), ZC1 - 0.001, Z_TOP) + _cyl(PR, Z_BASE - 0.5, PIN_TOP, RF, 0.0, 128) + _cone(PR + 0.8, PR, Z_BASE - 0.01, Z_BASE + 0.79, RF, 0.0, 128)
    m = m + _cyl(HUB_RA, Z_TOP - 0.5, TT_A) + _cyl(KNOB_R, Z_TOP - 0.5, KNOB_TOP - 0.8, -RH, 0.0) + _cone(KNOB_R, KNOB_R - 0.8, KNOB_TOP - 0.801, KNOB_TOP, -RH, 0.0)
    return tidy(m - _cyl(POST_RA + CLR, DW0 - 1, TT_A + 1))


@lru_cache(None)
def holes_plan():
    """별을 가볍게 하는 구멍 여섯(홈과 홈 사이, 앞뒤로 뚫림). 볼록한 면 쪽만 가운데에 칸막이를 남겨 알아보게 함"""
    g = arm_plan()
    for k in range(6):
        if k == 3:                                                            # 볼록한 면 쪽은 바깥까지 살이 있어 더 깊이 파냄(무게가 한쪽으로 안 쏠리게)
            g = g.difference(circ(60.0).difference(circ(R_CVX - 1.0, n=256)).intersection(Polygon([(0, 0), (80, 120), (-80, 120)])))
            continue
        g = g.difference(circ(RL + NECK_GAP, (D * math.cos((60 * k - 90) * DEG), D * math.sin((60 * k - 90) * DEG)), 256))
    g = g.buffer(-SPOKE).difference(unary_union([circ(POST_RB + CLR + 5.0)] + six(box(0.0, -5.0, 40.0, 5.0)))).buffer(-1.5, 16).buffer(1.5, 16)
    return g.difference(box(-2.0, 0.0, 2.0, 60.0))


def mark_plan():
    """볼록한 면 쪽의 구멍 둘"""
    return unary_union([q for q in holes_plan().geoms if q.centroid.y > 0 and abs(q.centroid.x) < 10])


def skirt(p, z0, z1, inset=0.25):
    """윤곽의 아래 모서리를 비탈로 깎은 얇은 판(첫 층이 퍼져 옆면에 턱이 지지 않게): 아래 면의 점들을 안쪽으로 inset 만큼 옮김"""
    c = shapely.get_coordinates(orient(p).exterior)[:-1]
    e = np.roll(c, -1, 0) - c
    e /= np.linalg.norm(e, axis=1)[:, None]
    n = np.column_stack([-e[:, 1], e[:, 0]])                                   # 반시계 윤곽의 안쪽
    h = n + np.roll(n, 1, 0)
    q = c + inset * 2 * h / np.maximum((h ** 2).sum(1), 1.0)[:, None]
    tree = shapely.STRtree(shapely.points(c))

    def bend(v):
        v = np.array(v)
        low = np.nonzero(v[:, 2] < (z0 + z1) / 2)[0]
        v[low, :2] = q[tree.nearest(shapely.points(v[low, :2]))]
        return v
    return K.prism(Polygon(c), z0, z1).warp_batch(bend)


def six(g):
    return [affinity.rotate(g, 60 * k - 60, origin=(0, 0)) for k in range(6)]


@lru_cache(None)
def star_local():
    """별 바퀴: 뒤 겹(홈 여섯, 오목한 쪽은 앞으로 갈수록 45도로 물러남) + 앞 겹(오목한 면 다섯, 볼록한 면, 핀이 보이는 창 여섯). 앞면을 바닥에 놓고 뽑음"""
    m = K.prism(arm_plan(), SW0, ZC1 + 0.001)
    for k in range(6):
        m = m - _cone(R_NECK + NECK_GAP - 1.0, RL + NECK_GAP + 1.0, ZC0 - 1.0, ZC1 + 1.0, D * math.cos((60 * k - 90) * DEG), D * math.sin((60 * k - 90) * DEG), 256)
    wedge = Polygon([(0, 0), (60, 60 * math.tan(68 * DEG)), (-60, 60 * math.tan(68 * DEG))]).intersection(arm_plan())      # 볼록한 면 뒤: 앞 겹보다 0.5 mm 안쪽
    m = m + (K.prism(wedge, ZC0 - 0.5, ZC1 + 0.001) ^ (_cyl(R_CVX - 0.5, ZC0 + 0.5, ZC1 + 1, n=256) + _cone(R_CVX + 0.5, R_CVX - 0.5, ZC0 - 0.5, ZC0 + 0.501, n=256)))
    m = m + K.prism(star_plan(), ZC1, Z_TOP - 0.4) + skirt(star_plan(), -Z_TOP, -Z_TOP + 0.4).mirror((0.0, 0.0, 1.0))
    for g in six(window()) + list(holes_plan().geoms):
        m = m - K.prism(g, SW0 - 1, Z_TOP + 1)
    return tidy(m - _cyl(POST_RB + CLR, SW0 - 1, Z_TOP + 1) - _cone(POST_RB + ROOT + CLR + 1.15, POST_RB + CLR, SW0 - 1, SW0 + ROOT + 0.15))


@lru_cache(None)
def cap_local():
    """굴대 빗장(뒷면이 z = 0): 가운데에 꼬치 구멍. 둘 다 같은 것"""
    return K.prism(circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW)), 0.0, CAP_T) - _cyl(K.FIT_D / 2, -1, CAP_T + 1, n=48)


def slot_plan(tt):
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤): 바닥 tt 에서 곧게, 그 위는 45도 비탈로 좁아짐"""
    top, s1 = tt + HEAD + 1.0, tt + CAP_T
    dy = (top - s1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, tt), (SLOT_HW, tt), (SLOT_HW, s1), (SLOT_HW - dy, top), (-SLOT_HW + dy, top), (-SLOT_HW, s1)])


CAP_GAP = 0.1                                                                    # 빗장 홈 바닥과 빗장, 통 끝과 빗장 사이
BAR_UP = (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - CAP_GAP                      # 빗장이 앞으로 노는 양
FWD = CAP_GAP + BAR_UP                                                           # 두 바퀴가 앞으로 노는 양


@lru_cache(None)
def base_plan():
    """받침판 앞모습: 두 바퀴가 쓸고 가는 자리를 모두 감쌈(별이 판 밖으로 안 나가 손가락이 낄 가장자리가 없음)"""
    return unary_union([circ(RECESS + 3.0, A), circ(star_tip() + 3.0, B)]).convex_hull.simplify(0.01)


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 큰 원판이 앞면까지 들어앉는 얕은 우물, 굴대 통 둘(끝에 빗장 홈)"""
    m = K.prism(base_plan(), 0.0, Z_BASE) - _cyl(RECESS, Z_FLOOR, Z_BASE + 1, *A, 192) + _cyl(THICK_R, Z_FLOOR - 0.01, Z_THICK, *A) + _cone(POST_RB + ROOT, POST_RB, Z_PADB - 0.001, Z_PADB + ROOT, *B)
    for c, pad, z0, z1, r, tt in ((A, PAD_RA, Z_FLOOR, Z_PADA, POST_RA, TT_A), (B, PAD_RB, Z_BASE, Z_PADB, POST_RB, TT_B)):
        m = m + _cyl(pad, z0 - 0.01, z1, *c) + (_cyl(r, z1 - 0.01, tt + HEAD) - K.prism(slot_plan(tt), -15.0, 15.0).rotate((90.0, 0.0, 90.0))).translate((*c, 0.0))
    for h in (H_A, H_B) + H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, 60.0, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_A, H_B) + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
STATIC = ("받침판", "왼쪽 굴대 꼬치", "오른쪽 굴대 꼬치", "받침 꼬치 1", "받침 꼬치 2", "왼쪽 빗장", "오른쪽 빗장", "뒤판", "바닥판")


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "왼쪽 굴대 꼬치": _sk(*A, SK_BACK, SK_BACK + SK_A), "오른쪽 굴대 꼬치": _sk(*B, SK_BACK, SK_BACK + SK_B)}
    for i, h in enumerate(H_ANCH):
        d[f"받침 꼬치 {i + 1}"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["왼쪽 빗장"], d["오른쪽 빗장"], d["뒤판"], d["바닥판"] = cap_local().translate((*A, TT_A + CAP_GAP)), cap_local().translate((*B, TT_B + CAP_GAP)), board_solid(), base_floor()
    return d


def movers(al, be=None, da=(0.0, 0.0, 0.0), db=(0.0, 0.0, 0.0)):
    be = rest(al) if be is None else be
    return {"손잡이 원판": driver_local().rotate((0.0, 0.0, al % 360.0)).translate((A[0] + da[0], A[1] + da[1], da[2])), "별 바퀴": star_local().rotate((0.0, 0.0, be % 360.0)).translate((B[0] + db[0], B[1] + db[1], db[2]))}


def all_solids(al, be=None):
    return {**movers(al, be), **statics()}


# ═════════════════ 닿는 자리(평면): 원판 각마다 별이 가장 앞서거나 뒤진 자리에서 미는 점과 방향 ═════════════════
EA = 2 * CLR                                      # 두 굴대의 틈을 다 써서 두 축이 서로 비키는 거리


FINE_A = np.unique(np.round(np.concatenate([np.arange(-60.0, -32.0, 1.0), np.arange(-32.0, -22.0, 0.05), np.arange(-22.0, 20.0, 1.0), np.arange(20.0, 40.0, 0.25), np.arange(40.0, 61.0, 1.0)]), 3))


def touches(m, a, end=False, dp=0.0):
    """원판이 + 로 돌 때(되돌릴 때는 좌우가 뒤집힌 같은 셈) 별과 닿는 모든 자리: 두 축의 틈을 미는 쪽으로 다 쓴 채와 안 쓴 채, 별이 앞서거나 뒤진 끝에서.
    닿는 자리마다 da 원판이 1 라디안 돌 때 점이 n 쪽으로 가는 거리(원판 팔), sa 별 팔, t 별이 물러나는 빠르기까지 넣어 미끄러지는 쪽"""
    out = []
    for side, play in itertools.product((1, -1), (0.0, EA)):
        off = np.zeros((len(a), 2))
        for i in range(3 if play else 1):
            be, who, p, n, o = m.ends(a, off, side, dp)
            ok = (who >= 0) & ~np.isnan(be)
            off = np.where(ok[:, None], play * n, 0.0)
        r, t = p - o, np.stack([-n[:, 1], n[:, 0]], 1)
        da, sa = p[:, 0] * n[:, 1] - p[:, 1] * n[:, 0], r[:, 0] * n[:, 1] - r[:, 1] * n[:, 0]
        w = np.where(np.abs(sa) > 1e-6, da / np.where(sa == 0, 1.0, sa), 0.0)
        sl = ((np.stack([-p[:, 1], p[:, 0]], 1) - w[:, None] * np.stack([-r[:, 1], r[:, 0]], 1)) * t).sum(1)
        t = t * np.where(sl >= 0, 1.0, -1.0)[:, None]
        out += [dict(a=float(a[i]), side=side, end=end, who=("핀", "잠금 원판")[who[i]], p=p[i], n=n[i], t=t[i], da=float(da[i]), sa=float(sa[i]), r=r[i], b=float(be[i]), play=play) for i in np.nonzero(ok)[0]]
    return out


@lru_cache(None)
def contacts():
    """가운데 칸들과 끝 칸(멈추는 각 가까이는 0.1도마다)"""
    te = float(tables()[2][-1])
    a = np.unique(np.round(np.concatenate([FINE_A[FINE_A < te - 3.0], np.arange(te - 3.0, te - 0.02, 0.1)]), 3))
    return touches(mesh(), FINE_A) + touches(mesh(True), a, True)


def pushes():
    """그 가운데 원판이 별 쪽으로 다가가며 미는 접촉"""
    return [q for q in contacts() if q["da"] > -0.05 and not at_stop(q)]


def at_stop(q):
    """끝 칸에서 잠금 원판의 뿔이 볼록한 면을 눌러 멈추는 접촉(이 기구가 하는 일)"""
    a = (math.degrees(math.atan2(q["r"][1], q["r"][0])) - q["b"] + 240.0) % 360.0
    return q["end"] and q["who"] == "잠금 원판" and 60.0 < a < 120.0 and np.hypot(*q["r"]) > R_CVX - 1.0


BORE0, BORE1 = DW0, TT_A                          # 손잡이 원판 구멍이 굴대에 닿는 두 끝
FACE_A = PAD_RA                                   # 앞뒤로 밀릴 때 턱이나 빗장에 스치는 가장 먼 반지름


def bore_sum(f, z):
    """높이 z 에 옆 힘 f 가 걸릴 때 굴대 두 끝이 받는 힘의 합"""
    u = (z - BORE0) / (BORE1 - BORE0)
    return f * (abs(u) + abs(1 - u))


def star_net(q, mu):
    """닿는 힘(누르는 몫 1)이 별을 돌리는 돌림힘에서 굴대 마찰을 뺀 것. 0 아래면 아무리 밀어도 안 돌아감(잠김)."""
    F = q["n"] + mu * q["t"]
    return -q["side"] * float(cross(q["r"], F)) - mu * (POST_RB + CLR) * math.hypot(1.0, mu)


def drive_arm(q, mu):
    """누르는 몫 1 을 내려고 원판에 드는 돌림힘(핀·잠금 원판의 접촉과 굴대 마찰)"""
    F = q["n"] + mu * q["t"]
    return float(cross(q["p"], F)) + mu * (POST_RA + CLR) * bore_sum(math.hypot(1.0, mu), zc(q))


def hand_arm(mu, z=Z_HAND, deg=0.0, fz=0.0):
    """손 힘 1 이 원판을 돌리는 돌림힘에서 그 힘이 만드는 마찰을 뺀 것. deg 안팎으로 비스듬한 각, fz 앞뒤로 비스듬한 몫(힘의 크기는 1)"""
    side = math.sqrt(1.0 - fz * fz)
    turn = side * math.cos(deg * DEG) * RH
    lean = abs(fz) * (RH + FACE_A) / (BORE1 - BORE0)                           # 앞뒤 몫이 원판을 젖혀 굴대 두 끝이 짝으로 받음
    return turn - mu * ((POST_RA + CLR) * (bore_sum(side, z) + 2 * lean) + abs(fz) * FACE_A)


PUSH_WAYS = {"곧게": (0.0, 0.0), "안팎으로 15도": (15.0, 0.0), "앞뒤로 15도": (0.0, math.sin(15 * DEG)), "안팎과 앞뒤로 함께 15도": (10.6, math.sin(10.6 * DEG))}


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰 계수: (별이 돌아 나가는 쪽 값과 그 자리, {손 미는 쪽: 원판이 도는 값})"""
    best, at = min(((lock_mu(q), q) for q in pushes()), key=lambda t: t[0])
    hand_ = {}
    for nm, (deg, fz) in PUSH_WAYS.items():
        lo, hi = 0.0, 5.0
        while hi - lo > 0.002:
            m = (lo + hi) / 2
            lo, hi = (m, hi) if hand_arm(m, deg=deg, fz=fz) > 0 else (lo, m)
        hand_[nm] = lo
    return best, (at["a"], at["side"], at["who"], at["play"], float(cross(at["r"], at["n"]))), hand_


def need(mu, load, deg=0.0, fz=0.0):
    """별 끝에 load 짐이 도는 쪽을 거슬러 걸릴 때 손잡이 끝에 드는 손 힘의 최댓값과 그 원판 각. 짐이 굴대를 누르는 몫도 마찰에 넣음"""
    out, at = 0.0, None
    for q in pushes():
        s = star_net(q, mu)
        if s <= 0:
            return 1e9, q["a"]
        N_ = load * (star_tip() + mu * (POST_RB + CLR)) / s
        X = N_ * drive_arm(q, mu) / max(hand_arm(mu, deg=deg, fz=fz), 1e-9)
        if X > out:
            out, at = X, q["a"]
    return out, at


@lru_cache(None)
def stop_touch():
    """멈춘 자리: 잠금 원판의 뿔이 볼록한 면(별 축이 가운데인 원호)을 별 축 쪽으로 곧게 누름. (닿는 점, 원판에서 별로 향하는 방향, 원판 각). 멈추는 각에서 0.1도 더 돌려 겹치는 자리로 찾음"""
    te, end = tables()[2:]
    a = float(te[-1]) + 0.1
    g = put(lock_plan(), a, (0.0, 0.0)).intersection(put(star_plan(), float(end[-1].mean()) - 240.0, (D, 0.0)))
    p = np.array(max(getattr(g, "geoms", [g]), key=lambda q: q.area).centroid.coords[0])
    n = np.array([D, 0.0]) - p
    return p, n / np.linalg.norm(n), a


@lru_cache(None)
def stop_forces(mu=0.0):
    """멈춘 자리에서 손잡이 원판에 돌림힘 1 을 더 줄 때: (핀 힘, 뿔 힘, 굴대가 받는 힘). 뿔이 별을 돌리는 몫은 마찰뿐이고 그것은 핀이 받음"""
    p, n, _ = stop_touch()
    t = np.array([-n[1], n[0]])
    t = t if float(cross(p, t)) > 0 else -t
    F = n + mu * t
    N2 = 1.0 / float(cross(p, F))
    N1 = mu * N2 * star_tip() / (D - RF)
    return N1, N2, N2 * math.hypot(1.0, mu) + N1


def twist(q, f=HOLD):
    """별 끝을 옆으로 f 로 비틀 때 이 접촉이 받는 힘(마찰이 안 도와준다고 봄). 접촉이 원판을 돌리려는 만큼은 손잡이를 붙잡아야 버티므로 손잡이를 붙잡는 힘 HOLD 까지만"""
    n = f * star_tip() / abs(q["sa"])
    return min(n, HOLD * RH / max(abs(q["da"]), 1e-6))


@lru_cache(None)
def peaks():
    """가장 큰 닿는 힘: {무엇: (힘, 마찰, 원판 각)}. 손잡이를 10 N 으로 돌리는데 별 끝을 HOLD 까지 붙잡는 모든 경우, 별 끝을 HOLD 로 비트는데 손잡이를 HOLD 까지 붙잡는 경우, 멈춘 자리에서 손잡이를 HOLD 로 더 미는 경우"""
    out = {"핀": (0.0, 0.0, 0.0), "잠금 원판": (0.0, 0.0, 0.0), "별 굴대": (0.0, 0.0, 0.0)}

    def see(k, v):
        if v[0] > out[k][0]:
            out[k] = v
    tip = star_tip()
    for mu in MUS:
        k = math.hypot(1.0, mu)
        for q in pushes():
            n1 = HAND * RH / max(drive_arm(q, mu), 1e-6)
            s = star_net(q, mu)
            f = min(n1, (HOLD * (tip + mu * POST_RB)) / s if s > 0 else 1e9) * k
            see(q["who"], (f, mu, q["a"]))
            see("별 굴대", (f + min(HOLD, f * abs(q["sa"]) / tip), mu, q["a"]))
        N1, N2, R = stop_forces(mu)
        for w, v in (("핀", N1), ("잠금 원판", N2)):
            see(w, (abs(v) * HOLD * RH * k, mu, stops()[1]))
        see("별 굴대", (R * HOLD * RH, mu, stops()[1]))
    for q in contacts():
        see(q["who"], (twist(q), 0.0, q["a"]))
        see("별 굴대", (twist(q) + HOLD, 0.0, q["a"]))
    return out


@lru_cache(None)
def left_moment():
    """왼쪽 굴대 통 뿌리의 굽힘 모멘트 최댓값(손 힘과 닿는 힘의 방향을 살려 더함): 멈춘 자리에서 손잡이를 HOLD 로 밀 때 / 손잡이를 HOLD 로 아무 쪽으로나 밀 때 / 별을 HOLD 로 비틀 때 손잡이를 붙잡음"""
    out, zh = 0.0, Z_HAND - Z_PADA
    p, n, a = stop_touch()
    for mu in MUS:
        _, N2, _ = stop_forces(mu)
        t = np.array([-n[1], n[0]])
        t = t if float(cross(p, t)) > 0 else -t
        hand_ = HOLD * np.array([math.sin(a * DEG), -math.cos(a * DEG)])          # 손잡이는 핀 맞은쪽: + 로 도는 쪽
        out = max(out, float(np.linalg.norm(hand_ * zh - N2 * HOLD * RH * (n + mu * t) * (Z_LOCK - Z_PADA))))
    out = max(out, HOLD * zh)
    for q in contacts():
        f = twist(q)
        h = f * q["da"] / RH * np.array([math.sin(q["a"] * DEG), -math.cos(q["a"] * DEG)])      # 별이 원판을 되미는 돌림힘을 손이 버팀
        out = max(out, float(np.linalg.norm(h * zh - f * q["n"] * (zc(q) - Z_PADA))))
    return out


# ═════════════════ 받침판 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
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
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


@lru_cache(None)
def anchor_pull():
    """손 10 N(비스듬한 쪽까지 26 방향)이 손잡이 끝이나 별 끝에 / 별 끝을 HOLD 로 붙잡고 손잡이를 10 N 으로 돌림(두 힘의 방향은 그 자리의 도는 쪽, 두 쪽 모두). 12 자세"""
    plan, pegs = base_plan().simplify(0.3), [K.hole(h) for h in (H_A, H_B) + H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이": 0.0, "별 끝": 0.0, "한 손은 붙잡고 한 손은 돌림": 0.0}
    for k in range(12):
        c, s = math.cos(30 * k * DEG), math.sin(30 * k * DEG)
        h, t = (A[0] + RH * c, A[1] + RH * s, Z_HAND), (B[0] + star_tip() * c, B[1] + star_tip() * s, Z_TOP)
        for dv in dirs:
            F = tuple(HAND * x for x in dv)
            out["손잡이"] = max(out["손잡이"], peg_pull_multi(plan, pegs, [(h, F)])[0])
            out["별 끝"] = max(out["별 끝"], peg_pull_multi(plan, pegs, [(t, F)])[0])
        for j in range(12):
            c2, s2 = math.cos(30 * j * DEG), math.sin(30 * j * DEG)
            h2 = (A[0] + RH * c2, A[1] + RH * s2, Z_HAND)
            for g1, g2 in itertools.product((1, -1), repeat=2):
                out["한 손은 붙잡고 한 손은 돌림"] = max(out["한 손은 붙잡고 한 손은 돌림"], peg_pull_multi(plan, pegs, [(h2, (-g1 * HAND * s2, g1 * HAND * c2, 0.0)), (t, (-g2 * HOLD * s, g2 * HOLD * c, 0.0))])[0])
    return out


# ═════════════════ 응력(속 채움은 안 치고 벽 4겹과 위아래 껍데기만) ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def hollow(r):
    """반지름 r 인 둥근 막대가 벽 4겹뿐일 때의 단면 계수"""
    return _w(2 * r, 2 * (r - WALL))


def tube(r, bore):
    """구멍(지름 bore)이 뚫린 둥근 기둥에서 바깥 벽 4겹과 구멍 둘레 벽 4겹만 남긴 단면 계수"""
    i0, i1 = r - WALL, bore / 2 + WALL
    if i0 <= i1:
        return _w(2 * r, bore)
    return math.pi / 4 * (r ** 4 - i0 ** 4 + i1 ** 4 - (bore / 2) ** 4) / r


def slab(t):
    """두께 t 인 판의 폭 1 마다 단면 계수: 위아래 껍데기만"""
    c = max(t - 2 * SKIN, 0.0)
    return (t ** 3 - c ** 3) / (6 * t)


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수) — n157 과 같은 셈"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


def plate_moment(a, b, nu=0.35):
    """둘레 a 가 붙잡힌 둥근 판의 가운데 단단한 기둥(반지름 b)에 굽힘 모멘트 1 이 걸릴 때 판의 가장 큰 굽힘 모멘트(길이 1 마다). 처짐 (A r + B r^3 + C/r + r ln r) cos 의 닫힌 식"""
    L = math.log
    M = [[a, a ** 3, 1 / a], [1, 3 * a * a, -1 / a ** 2], [0, 2 * b * b, -2 / b ** 2]]
    A_, B_, C_ = np.linalg.solve(M, [-a * L(a), -(L(a) + 1), -1.0])

    def mr(r):
        f, d1, d2 = A_ * r + B_ * r ** 3 + C_ / r + r * L(r), A_ + 3 * B_ * r * r - C_ / r ** 2 + L(r) + 1, 6 * B_ * r + 2 * C_ / r ** 3 + 1 / r
        return abs(d2 + nu * (d1 / r - f / r ** 2)) / (4 * math.pi)
    return max(mr(r) for r in np.linspace(b, a, 40))


def wedge_stress(poly, tip, force, thick, wide=0.0, n=40):
    """뾰족한 모서리 끝에 평면 힘이 걸릴 때 안쪽으로 1~12 mm 들어간 단면들의 가장 큰 응력(GLM 이 짠 것을 줄여 씀). wide: 끝에서부터 이 길이에 고르게 퍼진 힘(손가락)"""
    tip, force = np.asarray(tip, float), np.asarray(force, float)
    inner = np.array(nearest_points(Point(*tip), poly.buffer(-3))[1].coords[0])
    u = (inner - tip) / np.linalg.norm(inner - tip)
    v, best = np.array([-u[1], u[0]]), 0.0
    for s in np.linspace(1.0, 12.0, n):
        p = tip + u * s
        cut = LineString([p - 30 * v, p + 30 * v]).intersection(poly)
        parts = [g for g in getattr(cut, "geoms", [cut]) if g.geom_type == "LineString" and not g.is_empty]
        if parts:
            g = min(parts, key=lambda q: q.distance(Point(*p)))
            c = np.array(g.interpolate(0.5, normalized=True).coords[0])
            part, at = (min(s / wide, 1.0), tip + u * min(s, wide) / 2) if wide else (1.0, tip)
            best = max(best, part * (6 * abs(cross(at - c, force)) / (thick * g.length ** 2) + abs(force @ u) / (thick * g.length)))
    return best


TILT = (SW0 - Z_PADB + FWD) / (PAD_RB + CAP_HW)                                  # 별이 젖혀질 때 받침 턱과 빗장에 걸리는 각(빗장이 좁은 쪽, 가장 큼)
BORE_TILT = 2 * CLR / (TT_B - SW0)                                               # 별 구멍 두 끝이 굴대에 걸리는 각
TILT_D = min(2 * CLR / (BORE1 - BORE0), (DW0 - Z_PADA + FWD) / (PAD_RA + CAP_HW))      # 손잡이 원판이 기우는 각


def bar_stress(n1, n2, r):
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨): n157·n172 의 셈. n1 빗장 옆쪽, n2 빗장 끝쪽에 걸리는 힘, r 굴대 통 반지름"""
    ar, cy, _, wl, _ = section_props(circ(r).intersection(box(-20.0, SLOT_HW, 20.0, 20.0)))
    horn = n1 / ar + n1 * (math.tan(CONE * DEG) * (CAP_GAP + CAP_T + BAR_UP) + cy - CAP_HW) / wl
    xe = math.sqrt(r ** 2 - SLOT_HW ** 2)
    m = n2 * (CAP_R - xe)
    return horn, max(m / (2 * CAP_HW * CAP_T ** 2 / 6), m * r / (xe + r) / ((2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6))


def right_root(f):
    """오른쪽 굴대 통의 뿌리(넓힌 뿌리의 바닥과 그 위 끝 가운데 큰 쪽)"""
    return max(f * (Z_LOCK - Z_PADB) / tube(POST_RB + ROOT, K.FIT_D), f * (Z_LOCK - Z_PADB - ROOT) / tube(POST_RB, K.FIT_D))


def tip_of(g, a, w=9.0):
    """윤곽에서 a 도 쪽(앞뒤 w 도) 가장 먼 점"""
    c = shapely.get_coordinates(g.exterior)
    d = np.abs((np.degrees(np.arctan2(c[:, 1], c[:, 0])) - a + 180.0) % 360.0 - 180.0)
    return c[int(np.argmax(np.where(d < w, np.hypot(*c.T), 0.0)))]


def ways(tip):
    """그 끝에서 양옆과 축 쪽, 그 사이까지 다섯 방향"""
    r = tip / np.hypot(*tip)
    return [rot(r, x) for x in (90.0, 135.0, 180.0, 225.0, 270.0)]


def pull_stress(g, tip, t):
    """별의 가장 먼 끝을 HAND 로 앞으로 당길 때: 앞 겹만 버틴다고 보고, 끝에서 안쪽으로 1 mm 마다 자른 줄의 남은 폭으로 셈(15도마다 돌려 봄)"""
    out = 0.0
    for a in range(0, 360, 15):
        q = affinity.rotate(g, a, origin=(0, 0))
        x1 = q.bounds[2]
        for x in np.arange(8.0, x1 - 1.0, 1.0):
            out = max(out, HAND * (x1 - x) / (LineString([(x, -60), (x, 60)]).intersection(q).length * slab(t)))
    return out


def arm_mid():
    """별 뒤 겹의 핀 끝 높이 단면: 오목한 쪽이 비탈로 물러난 만큼 뺌"""
    g = arm_plan()
    for k in range(6):
        g = g.difference(circ(R_NECK + NECK_GAP + PIN_TOP - ZC0, (D * math.cos((60 * k - 90) * DEG), D * math.sin((60 * k - 90) * DEG)), 256))
    return g


def fem(g, loads, t, fix, h=0.6, nu=0.35):
    """두께 t 인 판(윤곽 g)을 한 변 h 인 네모 칸으로 나눠, 축에서 fix 안쪽을 붙잡고 loads = [(점, 힘)] 를 하나씩 걸 때의 가장 큰 주응력. 평면 응력, 켤레 기울기법(n213 의 fem 과 같은 방식). 힘이 바로 닿는 1.5 mm 는 뺌"""
    x0, y0, x1, y1 = g.bounds
    X, Y = np.arange(x0, x1 + h, h) + h / 2, np.arange(y0, y1 + h, h) + h / 2
    sol = shapely.contains_xy(g, *np.meshgrid(X, Y, indexing="ij"))
    idx, ny, P = np.argwhere(sol), len(Y), np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]])
    C = np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]]) / (1 - nu ** 2)

    def B_(p):
        b = np.zeros((3, 8))
        for a in range(4):
            dx, dy = P[a, 0] * (1 + P[a, 1] * p[1]) / 2 / h, P[a, 1] * (1 + P[a, 0] * p[0]) / 2 / h
            b[:, 2 * a:2 * a + 2] = [[dx, 0], [0, dy], [dy, dx]]
        return b
    Ke, S = sum(B_(q).T @ C @ B_(q) for q in P / math.sqrt(3)) * (h / 2) ** 2 * t, C @ B_((0, 0))
    con = np.stack([(idx[:, 0] + o[0]) * (ny + 1) + idx[:, 1] + o[1] for o in (P + 1) // 2], 1)
    dof = (con[:, :, None] * 2 + np.arange(2)).reshape(len(con), 8)
    N, fl, c = 2 * (len(X) + 1) * (ny + 1), dof.ravel(), np.stack([X[idx[:, 0]], Y[idx[:, 1]]], 1)
    r, free = np.hypot(*c.T), np.zeros(N)
    free[fl] = 1.0
    free[dof[r < fix].ravel()] = 0.0
    di = np.maximum(np.bincount(fl, weights=np.tile(np.diag(Ke), len(dof)), minlength=N), 1e-9)
    near = lambda q: sum(np.roll(np.roll(q, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1))      # noqa: E731
    out = []
    for p, f in loads:
        d = np.hypot(*(c - p).T)
        k, F = np.nonzero(d < max(1.0, d.min() + h))[0], np.zeros(N)
        for a, j in itertools.product(range(4), range(2)):
            np.add.at(F, dof[k, 2 * a + j], f[j] / len(k) / 4)
        u, q = np.zeros(N), free * F
        v = q / di
        rz, q0 = q @ v, np.linalg.norm(q)
        for _ in range(6000):
            Av = free * np.bincount(fl, weights=(v[dof] @ Ke).ravel(), minlength=N)
            a = rz / (v @ Av)
            u, q = u + a * v, q - a * Av
            if np.linalg.norm(q) < 2e-3 * q0:
                break
            w = q / di
            rz, old = q @ w, rz
            v = w + rz / old * v
        G = np.zeros(sol.shape + (3,))
        G[tuple(idx.T)] = u[dof] @ S.T
        sx, sy, xy = (near(G) / np.maximum(near(sol.astype(float)), 1e-9)[..., None])[tuple(idx.T)].T
        pr = np.abs((sx + sy) / 2) + np.hypot((sx - sy) / 2, xy)
        out.append(float(pr[(d > 1.5) & (r > fix + 1)].max()))
    return out


def _lock_on_star(part):
    """잠금 원판이 별 앞 겹을 누를 때(유한 요소). 닿는 자리를 별 축에서 먼 정도로 네 무리로 나눠 무리마다 가장 큰 힘을, 면에 곧은 방향과 마찰 0.5 만큼 양쪽으로 기운 방향으로. 뒤에 붙은 살은 돕지 않는다고 봄. 돌려줌 (응력, 힘, 원판 각)"""
    g = star_plan().difference(unary_union(six(window()) + [holes_plan(), circ(POST_RB + CLR)]))
    todo, best = [], (0.0, 0.0, 0.0)
    for q in contacts():
        if q["who"] == "잠금 원판" and not q["end"]:
            f = twist(q)
            for mu in MUS:
                s = star_net(q, mu)
                if q["da"] > -0.05 and s > 0:
                    f = max(f, min(HAND * RH / max(drive_arm(q, mu), 1e-6), HOLD * (star_tip() + mu * POST_RB) / s))
            todo.append((f, q))
    for lo, hi in ((36.0, 40.5), (40.5, 43.0), (43.0, 45.0), (45.0, 50.0))[part::2]:
        f, q = max((t for t in todo if lo < np.hypot(*t[1]["r"]) <= hi), key=lambda t: t[0])
        n = q["n"]
        ld = [(rot(q["r"], -q["b"]), rot(f * (n + m * np.array([-n[1], n[0]])), -q["b"])) for m in (-0.5, 0.0, 0.5)]
        best = max(best, (max(fem(g, ld, Z_TOP - ZC1, POST_RB + CLR + 5.0)), float(f), q["a"]))
    return best


def lock_fem_0():
    return _lock_on_star(0)


def lock_fem_1():
    return _lock_on_star(1)


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계). 뾰족한 끝은 모두 가장 큰 힘이 가장 나쁜 방향으로 맨 끝에 걸린다고 봄"""
    pk = {k: v[0] for k, v in peaks().items()}
    fit, tip = K.FIT_D, star_tip()
    m_b = pk["별 굴대"] * (Z_LOCK - Z_PADB)
    front, arm, lock = Z_TOP - ZC1, PIN_TOP - SW0, lock_plan()
    solid = star_plan().difference(unary_union(six(window()) + [holes_plan()]))
    t, u, h = tip_of(star_plan(), 0.0), tip_of(arm_mid(), 17.0, 6.0), tip_of(lock, HORN, 3.0)
    edge = lambda f, r, pad, front_: f * (r + pad) / (pad + front_)            # noqa: E731  끝을 앞으로 당길 때 빗장이 받는 힘
    a1, a2 = (edge(HAND, RH + KNOB_R, PAD_RA, x) for x in (CAP_HW, CAP_R))
    b1, b2 = (edge(HAND, tip, PAD_RB, x) for x in (CAP_HW, CAP_R))
    return [
        ("왼쪽 굴대 통 뿌리", left_moment() / tube(POST_RA, fit), LIM_X),
        ("오른쪽 굴대 통 뿌리", right_root(pk["별 굴대"]), LIM_X),
        ("핀 뿌리", max(pk["핀"] * (PIN_TOP - Z_BASE) / hollow(PR + 0.8), pk["핀"] * (PIN_TOP - Z_BASE - 0.8) / hollow(PR)), LIM_X),
        ("손잡이 뿌리", HOLD * (Z_HAND - Z_TOP) / hollow(KNOB_R), LIM_X),
        ("잠금 원판의 뿔", max(wedge_stress(lock, h, pk["잠금 원판"] * f, front) for f in ways(h)), LIM_P),
        ("별 앞 겹(잠금 원판이 누르는 자리)", max(lock_fem_0(), lock_fem_1())[0], LIM_P),
        ("별 앞 겹의 끝(손가락 폭 10 mm 로 50 뉴턴)", max(wedge_stress(solid, t, HOLD * f, front, 10.0) for f in ways(t)), LIM_P),
        ("별 뒤 겹의 끝(핀이 밀 때)", max(wedge_stress(arm_mid(), u, pk["핀"] * f, arm) for f in ways(u)), LIM_P),
        ("별 끝을 앞으로 당길 때", pull_stress(solid.difference(circ(POST_RB + CLR)), tip, front), LIM_P),
        ("왼쪽 굴대 통 끝 뿔", bar_stress(a1, a2, POST_RA)[0], LIM_X),
        ("오른쪽 굴대 통 끝 뿔", bar_stress(b1, b2, POST_RB)[0], LIM_X),
        ("빗장 휨", max(bar_stress(a1, a2, POST_RA)[1], bar_stress(b1, b2, POST_RB)[1]), LIM_P),
        ("받침판 우물 바닥(왼쪽 굴대 둘레)", max(left_moment() * plate_moment(RECESS, PAD_RA) / slab(Z_THICK), left_moment() * plate_moment(RECESS, THICK_R) / slab(Z_FLOOR)), LIM_P),
        ("받침판(오른쪽 굴대 둘레)", m_b * plate_moment(40.0, PAD_RB) / slab(Z_BASE), LIM_P),
    ]


@lru_cache(None)
def _horn():
    """잠금 원판의 둥근 테가 끝나는 각(핀에서 잰 것)"""
    c = shapely.get_coordinates(lock_plan().exterior)
    a = np.degrees(np.arctan2(c[:, 1], c[:, 0]))
    return float(a[(np.hypot(*c.T) > RL - 0.02) & (a > 0)].min())


HORN = _horn()


# ═════════════════ 빨리 돌리기 ═════════════════
@lru_cache(None)
def inertia():
    """(무게 g, 무게중심이 축에서 벗어난 거리 mm, 축 둘레 관성 g·mm²). 꽉 찬 무게(1.24)"""
    out = {}
    for k, m in (("손잡이 원판", driver_local()), ("별 바퀴", star_local())):
        q = K.to_mesh(m)
        w, c = q.volume * 1.24e-3, float(np.hypot(*q.center_mass[:2]))
        out[k] = (w, c, float(q.moment_inertia[2][2]) * 1.24e-3 + w * c * c)
    return out


@lru_cache(None)
def fast(rps, mu):
    """1초에 rps 바퀴로 고르게 돌릴 때 손잡이 끝에 드는 가장 큰 힘(N): 별이 빨라지고 느려지는 힘(원본 식의 두 번 미분), 두 부품의 무게와 치우친 무게, 모든 접촉의 마찰"""
    om, e = 2 * math.pi * rps, 1e-3
    (wd, cd, _), (ws, cs, js) = inertia()["손잡이 원판"], inertia()["별 바퀴"]
    gd, gs = wd * 9.81e-3, ws * 9.81e-3
    base, worst = gd * cd + mu * (POST_RA + CLR) * gd, 0.0
    for q in pushes():
        acc = 0.0
        if abs(q["a"]) < AW - 0.1:
            r = q["a"] * DEG
            f = lambda x: -math.atan2(RF * math.sin(x), D - RF * math.cos(x))   # noqa: E731
            acc = abs(f(r + e) - 2 * f(r) + f(r - e)) / e ** 2 * om ** 2
        s = star_net(q, mu)
        if s <= 0:
            return 1e9
        N_ = (js * 1e-6 * acc + gs * cs + mu * (POST_RB + CLR) * gs) / s
        worst = max(worst, (base + N_ * drive_arm(q, mu)) / hand_arm(mu))
    return worst


@lru_cache(None)
def slam():
    """1초 두 바퀴로 돌리다가 멈춤에 부딪칠 때: 손잡이 원판의 도는 기운(손 10 N 이 계속 미는 것 포함)이 접점과 부품의 탄성으로 바뀜. 접점이 1 mm 눌리는 데 드는 힘을 3000 N(어림, 단단한 쪽)으로 봄.
    돌려줌 (기운 N·mm, 잠금 원판 접점의 힘, 오른쪽 굴대 뿌리·핀 뿌리·별 살의 응력)"""
    J = inertia()["손잡이 원판"][2]
    E_ = 0.5 * J * 1e-6 * (4 * math.pi) ** 2
    N1, N2, R = stop_forces(0.0)
    k = 3000.0
    # 돌림힘 T 가 걸릴 때 두 접점의 탄성 에너지 (N1^2 + N2^2) T^2 / 2k = E + 손이 민 일(작은 각이라 T 의 1차)
    c = (N1 ** 2 + N2 ** 2) / (2 * k)
    h = HAND * RH * 2 * c
    T = (h + math.sqrt(h * h + 4 * c * E_)) / (2 * c)
    return E_, N2 * T, right_root(R * T), abs(N1) * T * (PIN_TOP - Z_BASE) / hollow(PR)


def back_off(mu):
    """멈춘 자리에서 손잡이를 T 로 눌러 끼운 뒤 거꾸로 풀 때 드는 돌림힘이 T 의 몇 배인가(접점에 눌린 힘이 그대로 남아 있다고 봄. 0 아래면 저절로 풀림)"""
    p, n, _ = stop_touch()
    _, N2, R = stop_forces(mu)
    t = np.array([-n[1], n[0]])
    t = t if float(cross(p, t)) > 0 else -t
    return -N2 * float(cross(p, n - mu * t)) + mu * (POST_RA + CLR) * bore_sum(R, Z_LOCK)


# ═════════════════ 놀음 ═════════════════
EIGHT = [(0.0, 0.0)] + [(EA * math.cos(k * math.pi / 4), EA * math.sin(k * math.pi / 4)) for k in range(8)]


@lru_cache(None)
def looseness():
    """두 굴대의 틈을 여덟 쪽으로 다 쓸 때: (멈춰 서 있을 때 별이 흔들리는 각(가운데에서 한쪽), 넘겨받는 때의 가장 큰 각, 그 원판 각, 홈 한가운데에서 별을 붙잡고 손잡이가 헛도는 각, 늘 놓일 자리가 있나)"""
    al = np.arange(-60.0, 0.1, 1.0)
    r = np.stack([both(mesh(), al, off) for off in EIGHT])
    lo, hi, c = np.nanmin(r[..., 0], 0), np.nanmax(r[..., 1], 0), slot_line(al)
    w = np.maximum(hi - c, c - lo)
    k = int(w.argmax())
    m, e = al >= -8, 1e-3
    lash = ((hi - lo)[m] / np.abs((slot_line(al[m] + e) - slot_line(al[m] - e)) / (2 * e))).max()
    return float(w[al < -45].max()), float(w[k]), float(al[k]), float(lash), not np.isnan(r).any()


def _past(e, dp):
    """멈추는 각을 지나 40도까지 원판을 더 돌린 자리에서 별이 놓일 곳(두 굴대의 틈을 여덟 쪽으로 다 써도, 별을 앞뒤 7도까지 돌려 봐도): (틈 때문에 더 가는 각, 그 뒤로 다시 놓이는 자리 수)"""
    m = mesh(True, e)
    te, q = stop_angle(m, dp)
    d = np.concatenate([np.arange(0.5, 8.0, 0.5), np.arange(8.0, 40.0, 1.0)])
    got = np.any([~np.isnan(both(m, te[-1] + d, off, dp, near=float(q[-1].mean()))[:, 0]) for off in EIGHT], axis=0)
    k = int(np.argmin(got))
    return float(d[k - 1]) if k else 0.0, int(got[k:].sum())


@lru_cache(None)
def no_pass():
    return _past(0.0, 0.0)


# ═════════════════ 통통하게·홀쭉하게 뽑혀도(n205·n213 과 같은 뜻의 검사) ═════════════════
def lock_mu(q):
    """이 접촉에서 별이 안 돌아가기 시작하는 마찰 계수(3 까지)"""
    if star_net(q, 3.0) > 0:
        return 3.0
    lo, hi = 0.0, 3.0
    while hi - lo > 0.002:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if star_net(q, m) > 0 else (lo, m)
    return lo


def _fat(k):
    """FAT 의 k 번째 오차에서: dict(ok 한 칸을 다 지나도록 별이 놓일 자리가 늘 있고 이웃한 각의 범위가 이어짐, lock 잠기기 시작하는 마찰, at, turns 멈춤에서 멈춤까지 바퀴, rest 서 있을 때 흔들림, past 멈춤을 지나 더 가는 각, again, room 핀이 별을 1도 안쪽으로 보게 놓고 별을 앞에서 끼울 때 별의 뒤 겹과 잠금 원판 사이)"""
    e, dp = FAT[k]
    m, al = mesh(False, e), np.arange(-A_IN, DA / 2, DA)
    r = both(m, al, dp=dp)
    ok = not np.isnan(r).any() and bool(np.all((r[1:, 0] < r[:-1, 1]) & (r[:-1, 0] < r[1:, 1]))) and float((r[:, 1] - r[:, 0]).max()) < 30.0
    te, q = stop_angle(mesh(True, e), dp)
    a = np.unique(np.round(np.concatenate([FINE_A[FINE_A < te[-1] - 3.0], np.arange(te[-1] - 3.0, te[-1] - 0.02, 0.1)]), 3))
    push = [c for c in touches(m, FINE_A, False, dp) + touches(mesh(True, e), a, True, dp) if c["da"] > -0.05 and not at_stop(c)]
    mu, at = min(((lock_mu(c), (c["a"], c["who"])) for c in push), key=lambda t: t[0])
    far, again = _past(e, dp)
    grow = lambda g: g.buffer(e, 24) if e else g                                # noqa: E731
    x = np.array([-1.0, 0.0])
    room = min(max(put(grow(lock_plan()), float(a_), (0.0, 0.0)).distance(put(grow(arm_plan()), float(b), (D + dp, 0.0))) for b in np.linspace(h[0] + 0.05, h[1] - 0.05, 9)) for a_, h in zip(x, both(m, x, dp=dp)))
    return dict(ok=ok, room=room, lock=mu, at=at, turns=(1800.0 + 2 * float(te[-1])) / 360, rest=float(np.abs(r[al < -45] - 30.0).max()), past=far, again=again)


for _k in range(len(FAT)):
    globals()[f"fat_{_k}"] = lambda k=_k: _fat(k)


# ═════════════════ 실제 입체로 확인 ═════════════════
def _run_solid(part):
    """길을 따라 두 부품의 입체를 돌려 (겹침 최대, 어디, 끝에서 0.6도 더 돌린 별(멈춘 자리는 0.6도 더 돌린 원판)이 파고드는 부피의 최솟값, 살펴본 자세 수). 물리는 때는 4도, 그 밖은 20도마다 감기와 풀기"""
    worst, who, bite, n = 0.0, "", 1e9, 0
    todo = []
    for sg in (1, -1):
        al, be = path(sg)
        a = (al + 180) % 360 - 180
        keep = np.zeros(len(al), bool)
        keep[::80] = True
        keep[::16] |= np.abs(a[::16]) < 42
        keep[[0, -1]] = True
        todo += [(float(al[i]), float(be[i])) for i in np.nonzero(keep)[0]]
    for a, b in todo[part::3]:
        m = movers(a, b)
        v = hit(m["손잡이 원판"], m["별 바퀴"])
        n += 1
        if v > worst:
            worst, who = v, f"손잡이 {a:.0f}도"
        past = 0.6 if a > stops()[1] - 1e-3 else (-0.6 if a < stops()[0] + 1e-3 else 0.0)
        if past:                                                               # 멈춘 자리는 별이 아니라 원판이 끝나는 곳: 볼록한 면이 별 축이 가운데인 원호라 별만 돌려서는 안 파고듦. 원판을 멈춤 너머로 0.6도 더 돌려, 별이 앞뒤 8도 어디에 있어도 파고드는지 봄(0.5도마다)
            d = movers(a + past, b)["손잡이 원판"]
            bite = min(bite, *(hit(movers(a, b + float(x))["별 바퀴"], d) for x in np.linspace(-8.0, 8.0, 33)))
            continue
        lo, hi = limits(a)
        for x in (lo[0] - 0.6, hi[0] + 0.6):
            bite = min(bite, hit(movers(a, float(x))["별 바퀴"], m["손잡이 원판"]))
    return worst, who, bite, n


def run_0():
    return _run_solid(0)


def run_1():
    return _run_solid(1)


def run_2():
    return _run_solid(2)


@lru_cache(None)
def nominal_overlaps():
    """움직이는 두 부품과 서 있는 모든 것(15도마다 한 바퀴씩), 서 있는 것끼리"""
    st, worst, who, n = statics(), 0.0, "", 0
    for p, q in itertools.combinations(st, 2):
        if {p, q} != {"뒤판", "바닥판"}:
            v = hit(st[p], st[q])
            if v > worst:
                worst, who = v, f"{p}~{q}"
    for k in range(24):
        m = movers(15.0 * k, 15.0 * k + 7.0)
        n += 1
        for a, b in itertools.product(m, st):
            v = hit(m[a], st[b])
            if v > worst:
                worst, who = v, f"{a}~{b}"
    return worst, who, n


def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def tilt_hits():
    """두 부품이 틈만큼 가장 나쁘게 기울고 옆으로 비켜도(여덟 방향씩) 스쳐도 되는 자리 밖에서 닿지 않는가: (손잡이 원판~받침판과 빗장, 별 바퀴~받침판과 빗장, 서로) 겹침 최대. 별이 놓일 수 있는 범위의 가운데에서, 원판 네 자세"""
    st = statics()
    pads = _cyl(PAD_RA + 0.01, Z_FLOOR, Z_PADA + 0.01, *A) + _cyl(PAD_RB + 0.01, Z_BASE, Z_PADB + 0.01, *B)
    posts = _cyl(POST_RA + 0.01, 0.0, 60.0, *A) + _cyl(POST_RB + 0.01, 0.0, 60.0, *B)
    rest_, out = st["받침판"] - pads - posts, [0.0, 0.0, 0.0]
    bar = (up(st["오른쪽 빗장"], BAR_UP + 0.6), up(st["왼쪽 빗장"], BAR_UP + 0.6))      # 제 빗장에는 닿는 것이 맞으므로 남의 빗장만 봄(0.6 은 기운 만큼)
    for al in (AL_ASM, AL_ASM + 26.0, AL_ASM + 180.0):
        mv = movers(al)
        D_, S_ = [], []
        for az in range(0, 360, 45):
            d, s_ = tilt_solid(mv["손잡이 원판"], TILT_D, az, (*A, DW0)), tilt_solid(mv["별 바퀴"], TILT, az, (*B, SW0))
            for z in (0.0, 1.0):                                                # 뒤로 붙었을 때와 앞으로 떴을 때
                D_.append(up(d, -(DW0 - Z_PADA) + TILT_D * PAD_RA if z == 0 else FWD))
                S_.append(up(s_, -(SW0 - Z_PADB) + TILT * PAD_RB if z == 0 else FWD))
        out[0], out[1] = max([out[0]] + [hit(d, rest_) + hit(d, bar[0]) for d in D_]), max([out[1]] + [hit(x, rest_) + hit(x, bar[1]) for x in S_])
        for d, x in itertools.product(D_, S_[::1]):
            out[2] = max(out[2], hit(d, x))
    return tuple(out)


@lru_cache(None)
def hold_parts():
    """앞으로 안 빠짐: {무엇: 겹치는 부피의 최솟값}과, 노는 만큼 갔을 때의 겹침 최대"""
    st, base = statics(), statics()["받침판"]
    free, out = 0.0, {}
    m = {"손잡이 원판": movers(0.0)["손잡이 원판"], "별 바퀴": movers(0.0)["별 바퀴"]}
    for nm, bar_, sk_ in (("손잡이 원판", "왼쪽 빗장", "왼쪽 굴대 꼬치"), ("별 바퀴", "오른쪽 빗장", "오른쪽 굴대 꼬치")):
        bar = up(st[bar_], BAR_UP)
        free = max(free, hit(up(st[bar_], BAR_UP - 0.02), base), hit(up(m[nm], FWD - 0.02), bar), hit(up(m[nm], FWD - 0.02), base))
        out[f"{nm}~빗장"] = min(hit(up(m[nm], FWD + z), bar) for z in (0.3, 1.0, 2.0))
        out[f"{bar_}~통의 홈"] = min(hit(up(st[bar_], BAR_UP + z), base) for z in (0.2, 0.6, 1.2, 1.6))
        out[f"{bar_}~굴대 꼬치"] = min(hit(bar.translate((sg * x, 0.0, 0.0)), st[sk_]) for sg in (1, -1) for x in (0.4, 1.0, 2.0, 3.0))
    return free, out


@lru_cache(None)
def finger_scan():
    """손가락(지름 16, 끝 15 mm)이 손잡이를 감쌀 자리와 다른 것 사이의 가장 가까운 거리"""
    best, who = 99.0, ""
    for a in range(0, 360, 15):
        fz = _cyl(FING_D / 2, KNOB_TOP - FING_L, KNOB_TOP, *knob_xy(float(a)), 48)
        d = all_solids(float(a))
        d["손잡이 원판"] = d["손잡이 원판"] - _cyl(KNOB_R + 0.01, Z_TOP + 0.01, 60.0, *knob_xy(float(a)), 96)
        for k, m in d.items():
            if _bb_hit(fz, m, 20.0):
                g = float(fz.min_gap(m, 20.0))
                if g < best:
                    best, who = g, k
    return best, who


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(AL_ASM, BE_ASM), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=1.0: max(most(up(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    for nm, z0, step in (("받침판", 30.0, 2.0), ("받침 꼬치 1", 30.0, 2.0), ("받침 꼬치 2", 30.0, 2.0)):
        out.append((nm, down(st[nm], cur, z0, step)))
        cur.append(st[nm])
    for nm in ("손잡이 원판", "별 바퀴"):
        out.append((nm, down(mv[nm], cur, 36.0)))
        cur.append(mv[nm])
    for nm, sk_ in (("오른쪽 빗장", "오른쪽 굴대 꼬치"), ("왼쪽 빗장", "왼쪽 굴대 꼬치")):
        out.append((nm, max(most(st[nm].translate((x, 0.0, 0.0)), cur) for x in np.arange(0.0, 40.1, 0.5))))
        cur.append(st[nm])
        out.append((sk_, down(st[sk_], cur, 60.0, 2.0)))
        cur.append(st[sk_])
    return out


# 아래 상수와 rim·pinch_ref 는 공통 셈법의 참조 함수를 그대로 옮긴 것(한도와 셈을 여기서 바꾸지 말 것).
# 손가락 끼임: 간격에 흔들리지 않는 셈(참조 함수). 정의·근거·쓰는 법은 PINCH-METHOD.txt.
#
# 손가락을 지름 16 에서 12 까지 눌러 넣는 동안의 정역학(가상 일):
#     P * (dn + m*dt) = 손 10 N * ds         dn = 닫힌 거리, dt = 옆으로 스친 거리, ds = 손이 간 거리
#     m = max(0.2, tan(벌어진 각 / 2))       손가락이 그 자리에 머무는 데 꼭 필요한 마찰(가장 작은 = 가장 센 쪽)
# 손가락은 눌릴수록 굳음  P = F * x**2,  x = (16 - 눌린 지름) / 4.   16 → 12 의 모든 걸음에서 손이 이길 수 있는 가장 큰 F 가 누르는 힘:
#     F = min_{16 → 12} 손 10 N * ds / (x**2 * (dn + m*dt))
# 두 면이 90도 넘게 벌어지면(둘 다 손가락을 같은 쪽으로 밂) 뺌. 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈. 그 밖의 예외 없음.
SQUEEZE, MU_MIN, STIFF, OPEN_MAX = 12.0, 0.2, 2.0, 90.0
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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록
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
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), FING_D / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                got[got] = dist(p16[got], G[o][back[got]]) >= FING_D / 2 - (0.0 if o == b else 0.3)
            if not got.any():
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), FING_D)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
                lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
            x, nxt = (FING_D - hi) / (FING_D - squeeze), (back + dr) % n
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
def nip_way():
    """끼임을 볼 자세: 감기 한가운데(540도)에서 감긴 끝까지 0.25도마다. 나머지 절반은 좌우가 뒤집힌 같은 모양이고, 두 방향을 모두 봄"""
    n = int(round((stops()[1] - 540.0) / 0.25))
    al = np.linspace(540.0, stops()[1], n + 1)
    lo, hi = limits(al)
    return al, (lo + hi) / 2


def nip_bodies():
    """이름 → (함께 도는 무리, 자기 좌표의 윤곽, 앞면 높이). 큰 원판은 받침판 앞면과 나란하고 별 바퀴 뒤에 있어 손가락을 밀 옆면이 없음. 받침판은 두 부품이 그 밖으로 안 나가 닫히는 틈이 없음. 빗장 둘은 서 있고 손잡이가 멀리 지나감"""
    return {"잠금 원판": ("d", lock_plan(), Z_TOP), "핀": ("d", circ(PR, (RF, 0.0), 32), PIN_TOP), "원판 가운데 통": ("d", circ(HUB_RA, n=48), TT_A), "손잡이": ("d", circ(KNOB_R, (-RH, 0.0), 48), KNOB_TOP),
            "별 바퀴": ("s", star_plan().difference(holes_plan()), Z_TOP), "별 뒤 겹": ("s", arm_plan().difference(holes_plan()), ZC1), "왼쪽 빗장": ("f", circ(CAP_R, n=48), TT_A + HEAD), "오른쪽 빗장": ("g", circ(CAP_R, (D, 0.0), 48), TT_B + HEAD)}


def pinch(grow=0.0, cover=True, thin=False):
    """손가락 끼임(공통 셈법). grow: 모든 윤곽이 이만큼 크거나 작게 뽑혔을 때. cover False: 덮인 자리와 90도 넘게 벌어진 자리도 빼지 않고 셈. thin: 가는 손가락(지름 10 을 7.5 까지, 참고).
    손은 손잡이나 별 끝 어느 쪽이든 10 N 으로 밂(움직인 거리가 큰 쪽). 돌려줌 ({짝: 값}, 덮여서 뺀 자리 수와 그 최댓값)"""
    al, be = nip_way()
    n, cov = len(al), []
    ds = np.maximum(RH * np.abs(np.gradient(al)), star_tip() * np.abs(np.gradient(be))) * DEG
    bod = {nm: (g_, p.buffer(grow) if grow else p, z) for nm, (g_, p, z) in nip_bodies().items()}
    place = lambda g_, k: {"d": (al[k] * DEG, (0.0, 0.0)), "s": (be[k] * DEG, (D, 0.0))}.get(g_, (0.0, (0.0, 0.0)))   # noqa: E731
    global FING_D
    keep = FING_D
    try:
        if thin:
            FING_D = 10.0
        r = pinch_ref(bod, place, n, lambda a, b: ds, step=1.0, cyclic=False, first=cover, open_max=OPEN_MAX if cover else 180.0, squeeze=7.5 if thin else SQUEEZE, audit=cov)
    finally:
        FING_D = keep
    return {k: dict(F=v["F"], al=float(al[v["at"][0]]), pt=v["pt"], ang=v["ang"]) for k, v in r.items()}, (len(cov), max((c[6] for c in cov), default=0.0), finger_reach([c for c in cov if c[6] > PINCH_LIM], *((10.0, 7.5) if thin else (16.0, SQUEEZE)), grow) if cover and not grow else None)


TILTS = [(0.0, 0.0, 1.0)] + [(math.sin(t * DEG) * math.cos(a * DEG), math.sin(t * DEG) * math.sin(a * DEG), math.cos(t * DEG)) for t in (10, 20, 30, 45, 60, 75, 90) for a in range(0, 360, 20)]      # 손가락이 뻗는 쪽: 앞으로 곧게부터 판과 나란히까지


def finger_reach(over, big, small, grow=0.0, flesh=0.3):
    """덮여서 뺐지만 한도를 넘는 자리(over)에 손가락이 정말 닿나: 두 몸이 손가락(지름 big)을 누르기 시작하는 자세부터 small 까지 눌린 자세까지 열 자세에서, 그때 지름의 손가락(살이 flesh 씩 눌림, 길이 70)을 그 점에 대고
    깊이 1 mm 마다, 127방향으로 기울여 입체 부품 모두와 겹치는지 봄. 돌려줌 (자리 수, 닿는 자리 수, 그 가운데 가장 큰 힘)"""
    al, be = nip_way()
    n, bod = len(al), {nm: (g_, p.buffer(grow) if grow else p, z) for nm, (g_, p, z) in nip_bodies().items()}
    at_ = {"d": lambda k: (al[k], A), "s": lambda k: (be[k], B)}
    where = lambda nm, k: at_[bod[nm][0]](k) if bod[nm][0] in at_ else (0.0, A)      # noqa: E731
    rims, sol, hits = {}, {}, []
    U, T = np.array(TILTS), np.arange(2.0, 60.0, 4.0)
    face = star_plan().difference(unary_union(six(window()) + [holes_plan()]))
    spots = {(q[0], q[1], q[3], int(q[4]), q[5]): q[6] for q in over}
    for (a, b, k, j, dr), v in spots.items():
        if a not in rims:
            rims[a] = rim(bod[a][1].simplify(0.01), FINE)
        P, N = rims[a][0][j], rims[a][1][j]
        tip = lambda q, d: rot(P + d / 2 * N, where(a, q)[0]) + np.array(where(a, q)[1])      # noqa: E731
        way = []
        for q in range(k, n if dr < 0 else -1, -dr):                          # 거꾸로 되짚어, 손가락이 눌리기 시작하는 자세까지
            g, lo, hi = put(bod[b][1], *where(b, q)), 1.0, big + 1.0
            for _ in range(12):
                m = (lo + hi) / 2
                lo, hi = (m, hi) if shapely.distance(shapely.points(tip(q, m)), g) >= m / 2 else (lo, m)
            if lo < small - 0.05:                                             # 그 앞은 이미 더 좁음: 공통 셈처럼 거기까지만 되짚음
                break
            way.append((q, min(lo, big)))
            if lo >= big:
                break
        zl, got = min(bod[a][2], bod[b][2]), False
        for q, d in [way[0]] + way[:0:-max(1, len(way) // 8)]:
            if q not in sol:
                w = movers(float(al[q]), float(be[q]))
                sol[q] = [w["별 바퀴"], w["손잡이 원판"], *statics().values()], put(face, float(be[q]), B).union(put(lock_plan(), float(al[q]), A))
            ball, c = mf.Manifold.sphere(d / 2 - flesh, 24), tip(q, d)
            gap_ = shapely.distance(shapely.points(c), sol[q][1])
            for z in np.arange(Z_BASE + d / 2 - flesh, zl + d / 2 - flesh, 1.0):
                if gap_ + 0.1 < math.sqrt(max(0.0, (d / 2 - flesh) ** 2 - max(0.0, ZC1 - z, z - Z_TOP + 0.4) ** 2)):
                    continue                                                  # 앞 겹이나 잠금 원판에 막힌 것이 뻔한 깊이(빨리 거름)
                s = ball.translate((*c, float(z)))
                if not all((s ^ m).volume() < 2e-3 for m in sol[q][0]):
                    continue
                X, h = c + T[:, None, None] * U[None, :, :2], z + T[:, None] * U[:, 2]
                shut = (shapely.distance(shapely.points(X), sol[q][1]) < d / 2 - flesh - 0.1) & (h > ZC1) & (h < Z_TOP - 0.4)      # 뻗는 길이 앞 겹이나 잠금 원판을 뚫는 것이 뻔한 방향(빨리 거름)
                if any(all((mf.Manifold.batch_hull([s, s.translate(tuple(70.0 * t for t in u))]) ^ m).volume() < 2e-3 for m in sol[q][0]) for u in U[~shut.any(0)]):
                    got = True
                    break
            if got:
                break
        if got:
            hits.append(v)
    return len(spots), len(hits), max(hits, default=0.0)


def pinch_n():
    return pinch()


def pinch_m():
    return pinch(-0.3)


def pinch_p():
    return pinch(0.3)


def pinch_o():
    return pinch(cover=False)


def pinch_t():
    return pinch(thin=True)


def pinch_u():
    return pinch(cover=False, thin=True)


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
driver_make = lru_cache(None)(lambda: _flat(driver_local()))
star_make = lru_cache(None)(lambda: _flat(star_local().rotate((180.0, 0.0, 0.0))))      # 앞면을 바닥에
bar_make = lru_cache(None)(lambda: _flat(cap_local()))

PARTS = [
    dict(file="215-base.stl", label="받침판(굴대 통 둘과 둥근 우물이 있는 판)", count=1, make=base_make,
         pose="뒤판에 닿는 면을 바닥에 놓고 통이 위로 서게 뽑아요. 통 끝의 홈은 비탈이라 서포트 없이 뽑혀요"),
    dict(file="215-driver.stl", label="손잡이 원판(큰 원판에 잠금 원판, 핀, 손잡이가 한 몸)", count=1, make=driver_make, pose="큰 원판을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
    dict(file="215-star.stl", label="별 바퀴(뒤에 홈이 여섯, 앞에 오목한 옆면이 다섯인 바퀴)", count=1, make=star_make, pose="뾰족한 끝이 있는 앞면을 바닥에 놓고, 넓은 홈 여섯이 위로 열리게 뽑아요"),
    dict(file="215-bar.stl", label="빗장(문빗장처럼 가로질러 막는 작은 막대)", count=2, make=bar_make, pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_A, count=1, use="왼쪽 굴대 꼬치(빗장과 왼쪽 통을 지나 뒤판에)", at=[H_A]),
    dict(len=SK_B, count=1, use="오른쪽 굴대 꼬치(빗장과 오른쪽 통을 지나 뒤판에)", at=[H_B]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 0, 4: 0}
BUY = []
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)
REST_TXT, TURN_TXT, LASH_TXT = 3, 6, 3            # 글에 적은 각(도): 서 있을 때 흔들림, 넘겨받을 때, 되돌릴 때 손잡이가 헛도는 각. 잰 값을 올림한 것과 맞는지 검사

GUIDE = dict(
    principle="태엽 시계의 태엽을 너무 많이 감으면 끊어져요. 이 장치는 정해진 바퀴 수만큼만 감기게 막아 주는 멈추개예요. "
              "손잡이 원판에는 핀(짧은 기둥)이 하나 있어요. 한 바퀴 돌 때마다 핀이 별 바퀴의 홈에 들어가 별 바퀴를 한 칸, 60도 돌려요. 핀이 빠져나가 있는 동안에는 둥근 잠금 원판이 별 바퀴의 오목한 옆면을 막고 있어서 별 바퀴가 못 돌아요. "
              "별 바퀴의 옆면 여섯 개 가운데 하나만 볼록해요. 볼록한 옆면이 잠금 원판 쪽으로 오면 둘이 부딪쳐서 손잡이도 멈춰요. 그래서 한쪽 끝에서 다른 쪽 끝까지 다섯 바퀴만 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 굵은 통 둘이 앞을 보고, 둥근 우물(얕게 파인 곳)이 왼쪽에 오게 해요. 통은 굴대(부품이 끼워져 도는 기둥)예요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. "
        "뒤판 뒤로 2 mm 나오게 밀면 앞 끝이 받침판 속에 살짝 숨어요.",
        "손잡이 원판을 왼쪽 통에 끼워요. 핀은 오른쪽에, 손잡이는 왼쪽에 오게 해요. 큰 원판이 우물 속에 쏙 들어가 받침판과 나란해져요.",
        "별 바퀴를 오른쪽 통에 끼워요. 넓은 홈이 열린 쪽이 뒤판을 보게 해요. 구멍이 칸막이로 나뉜 쪽이 볼록한 옆면이에요. 그쪽이 오른쪽 위를 보게 하고, 왼쪽 홈에 핀이 들어가게 맞춰 앞에서 곧게 밀어요. 잘 안 들어가면 손잡이를 조금씩 움직여 핀이 바로 오른쪽을 보게 해요.",
        f"빗장(문빗장처럼 가로질러 막는 막대) 하나를 오른쪽에서 오른쪽 통 끝의 홈에 밀어 넣어요. {SK_B} mm 꼬치를 빗장 구멍과 {H_B} 구멍에 꽂아요. 남은 꼬치로 눌러서 뒤판 뒤로 2 mm 나오게 해요. 이제 별 바퀴가 안 빠져요.",
        f"나머지 빗장을 오른쪽에서 왼쪽 통 끝의 홈에 밀어 넣어요. {SK_A} mm 꼬치를 빗장 구멍과 {H_A} 구멍에 꽂고, 똑같이 뒤판 뒤로 2 mm 나오게 눌러요.",
        "손잡이를 쥐고 천천히 돌려요. 한 바퀴에 별 바퀴가 한 칸씩 움직여요. 시계 반대 방향으로 세 바퀴쯤 돌면 볼록한 옆면이 걸려서 멈춰요. 억지로 더 밀지 말고 반대로 돌려요. 반대쪽 끝까지 다섯 바퀴예요. "
        f"부품 사이에 틈이 넉넉해서 돌리는 쪽을 바꾸면 손잡이가 {LASH_TXT}도쯤 헛돌아요. 별 바퀴는 서 있을 때도 {REST_TXT}도쯤 흔들리고, 핀이 드나들 때는 {TURN_TXT}도까지 흔들려요.",
    ],
    ask=["핀이 홈에서 빠져나와 있는 동안 별 바퀴를 손으로 돌려 보세요. 왜 안 돌아갈까요?",
         "별 바퀴의 홈을 여섯 개에서 다섯 개로 줄이면 몇 바퀴 만에 멈출까요? 볼록한 옆면을 다른 옆면처럼 오목하게 깎으면 어떻게 될까요?"],
    simplify=[
        f"두 축 사이, 핀이 도는 길, 오목한 옆면은 모델(책의 기계를 본뜬 3D 설계)과 같은 비율이에요. 크기만 이 사이트의 다른 번호보다 {SC / 50:.2f}배로 키웠어요.",
        "모델의 별 바퀴는 판 하나인데, 여기서는 앞뒤 두 겹이에요. 뒤 겹에는 핀이 드나드는 홈이 있고, 앞 겹에는 잠금 원판과 맞는 옆면이 있어요. 한 겹으로 만들면 뾰족한 끝이 아주 얇아서, 프린터가 조금만 굵게 뽑아도 핀이 끝에 걸렸어요. 앞 겹의 창으로 핀이 움직이는 것을 볼 수 있어요.",
        f"부품이 조금 굵거나 가늘게 뽑혀도 돌아가게 틈을 키웠어요. 홈은 폭 {2 * M_HW * SC:.1f} mm에서 {2 * HW:.1f} mm로, 잠금 원판과 오목한 옆면 사이는 {(M_FL - M_RL) * SC:.1f} mm에서 {GAP_L:g} mm로 넓혔어요. 그래서 별 바퀴가 모델보다 더 흔들리고, 돌리는 쪽을 바꿀 때 조금 헛돌아요.",
        f"홈의 어귀는 {FLARE:g} mm 깊이까지 나팔처럼 벌렸어요. 핀이 끝에 걸리지 않고 들어가게 하려고요. 잠금 원판에서 파낸 자리는 별 바퀴가 지나는 만큼만 파서 모델보다 좁아요. 핀이 홈에 들어갈 때까지 잠금 원판이 별 바퀴를 더 오래 붙들어요.",
        f"멈출 때까지 도는 바퀴 수는 모델이 {SHEET_TURNS:.2f}바퀴, 이것은 {(stops()[1] - stops()[0]) / 360:.2f}바퀴로 거의 같아요. 볼록한 옆면은 모델보다 {M_RB * SC - R_CVX:.1f} mm 낮아요.",
        f"책의 그림에는 손잡이가 없어요. 여기서는 잠금 원판 위에 굵은 손잡이를 세웠어요. 축에서 {RH:g} mm 떨어져 있어요.",
        "부품은 모두 모델보다 두꺼워요. 손으로 돌려도 안 부러지게 하려고요. 네모난 축 대신 둥근 통에 끼웠고, 앞은 빗장으로 막았어요. 별 바퀴에는 구멍을 뚫어 가볍게 했어요.",
        "큰 원판은 받침판의 우물 속에 넣었어요. 원판 가장자리에 손가락이 끼지 않게 하려고요. 큰 원판이 별 바퀴 뒤를 지나가는 것은 책의 그림과 같아요.",
        "모델에 있는 바퀴 수 표시등 다섯 개와 빨간 띠는 뺐어요. 대신 볼록한 옆면 쪽의 구멍에만 칸막이를 두어 알아보게 했어요.",
    ],
    note="네 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "굴대와 핀에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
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


# 오래 걸리는 셈을 따로 도는 파이썬에 나눠 맡김(셈 자체는 같음). 꼬치 굵기는 환경 변수로 그대로 넘어감
JOBS = (("pinch_o",), ("pinch_u",), ("pinch_p",), ("pinch_n",), ("pinch_t",), ("pinch_m",), ("run_0",), ("run_1",), ("run_2",), ("lock_fem_0",), ("lock_fem_1", "walls"), ("tilt_hits", "finger_scan"), ("fat_0", "fat_1", "fat_2"), ("fat_3", "fat_4", "fat_5", "fat_6"),
        ("no_pass", "nominal_overlaps", "hold_parts"), ("assembly_path", "anchor_pull", "looseness"))
AT_ONCE = 7                                       # 한꺼번에 도는 파이썬 수


def run_jobs():
    """나눠 맡긴 셈의 결과를 같은 이름의 함수가 바로 돌려주게 함"""
    fd, path_ = tempfile.mkstemp(prefix="mm215_", suffix=".pkl")
    try:
        with os.fdopen(fd, "wb") as fh:
            pickle.dump(tables(), fh)
        env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM215_TAB": path_}
        with ThreadPoolExecutor(AT_ONCE) as ex:
            done = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env), JOBS))
    finally:
        os.remove(path_)
    for j, q in zip(JOBS, done):
        if q.returncode:
            raise RuntimeError(f"셈이 멈춤: {j}")
        for k, v in pickle.loads(q.stdout).items():
            globals()[k] = lambda v=v: v


def check():
    run_jobs()
    rows = []
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t))   # noqa: E731
    st = statics()
    holes = (H_A, H_B) + H_ANCH
    x0, y0, x1, y1 = base_plan().bounds
    out_ = max(circ(R_DISC, A).difference(base_plan()).area, circ(star_tip(), B).difference(base_plan()).area)
    add("자리: 꼬치가 뒤판 구멍에, 모든 부품이 뒤판 안, 도는 두 부품은 늘 받침판 안", all(K.name_of(*K.hole(h)) == h for h in holes) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y0 >= K.BASE_TOP and y1 <= K.BOARD_Y[1] and out_ < 1e-6,
        f"왼쪽 축 {H_A}, 오른쪽 축 {H_B}, 받침판 꼬치 {'·'.join(H_ANCH)}. 배율 {SC / 50:.3f}. 받침판 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm")
    s0, s1 = stops()
    al, be = path(1)
    al2, be2 = path(-1)
    runs = [run_0(), run_1(), run_2()]
    v, w = max((r[0], r[1]) for r in runs)
    bite, n = min(r[2] for r in runs), sum(r[3] for r in runs)
    mid = [float(np.interp(360.0 * k - 180.0, al, be)) for k in range(5)]
    stepd = [a - b for a, b in zip(mid, mid[1:])]
    add("원본과 같은 움직임: 손잡이 한 바퀴에 별 바퀴가 한 칸(60도)씩, 다섯 바퀴 뒤에 멈추고 거꾸로도 같음(실제 입체를 돌려 봄)", all(abs(q - 60.0) < 2.5 for q in stepd) and abs((s1 - s0) / 360 - SHEET_TURNS) < 0.05 and v <= TOL_V and bite > TOL_V,
        f"멈춤에서 멈춤까지 {s1 - s0:.1f}도, {(s1 - s0) / 360:.3f}바퀴(설계표 1804.4도, {SHEET_TURNS:.2f}바퀴). 별 바퀴가 간 각 한 칸씩 {', '.join(f'{q:.1f}' for q in stepd)}도. 별을 밀릴 때만 움직이게 하며 끝에서 끝까지 감고 푼 {n}자세(물리는 때 4도, 그 밖 20도마다)에서 "
        f"두 입체의 겹침 최대 {v:.4f} 세제곱 mm {w if v > 1e-6 else ''}, 별을 놓일 수 있는 끝에서 0.6도 더 돌리면(멈춘 자리는 원판을 0.6도 더 돌리고 별을 앞뒤 8도 어디에 두어도) 늘 {bite:.2f} 세제곱 mm 넘게 파고듦. 핀이 물리는 원판 각은 앞뒤로 {AW:.2f}도(설계표 {SHEET_AW:.2f}), 홈 여섯·오목한 면 다섯·볼록한 면 하나")
    far, again = no_pass()
    add("멈춤을 못 지나감: 굴대의 틈을 다 써도 별이 놓일 자리가 없음", far <= 3.0 and again == 0, f"멈추는 각을 지나 40도까지, 두 굴대의 틈을 여덟 쪽으로 다 쓴 채 별을 앞뒤 7도까지 돌려 봄. 틈 때문에 더 가는 각 {far:.1f}도, 그 뒤로 다시 놓이는 자리 {again}곳")
    ft = [globals()[f"fat_{k}"]() for k in range(len(FAT))]
    add("통통하게도 홀쭉하게도 뽑혀도 돎(모든 윤곽이 한쪽으로 0.3 mm 통통·홀쭉, 두 축 사이 0.3 mm 멀고 가까움, 0.2 mm 씩 겹침): 한 칸을 다 지나도록 별이 놓일 자리가 이어지고, 안 잠기고, 다섯 바퀴에서 멈추고, 멈춤을 못 지나가고, 별을 앞에서 끼울 수 있음",
        all(q["ok"] and q["lock"] >= LOCK_NEED and abs(q["turns"] - SHEET_TURNS) < 0.05 and q["past"] <= 3.0 and q["again"] == 0 and q["room"] > 0.1 for q in ft),
        "; ".join(f"윤곽 {e:+g}, 축 사이 {d:+g}: 잠기는 마찰 {q['lock']:.2f}({q['at'][1]}, {q['at'][0]:.0f}도), {q['turns']:.3f}바퀴, 서서 흔들림 {q['rest']:.1f}도, 끼울 때 틈 {q['room']:.2f} mm" for (e, d), q in zip(FAT, ft)) + ". 원판 각 0.25도마다(잠김은 핀이 들어가는 둘레 0.05도, 멈추는 둘레 0.1도), 굴대의 틈을 쓴 채와 안 쓴 채")
    v1, w1, n1 = nominal_overlaps()
    th = tilt_hits()
    add("겹침 0: 서 있는 것끼리, 움직이는 둘과 서 있는 모든 것", v1 <= TOL_V, f"{n1}자세(15도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1 if v1 > 1e-6 else ''}")
    add("놀음: 두 부품이 틈만큼 가장 나쁘게 기울고 비켜도 닿으면 안 되는 자리에 안 닿음(입체를 여덟 방향으로 기울여 봄)", max(th) <= TOL_V and TILT < BORE_TILT,
        f"손잡이 원판이 기우는 각 {TILT_D / DEG:.2f}도, 별 바퀴 {TILT / DEG:.2f}도(받침 턱과 빗장이 먼저 받음. 구멍이 통에 걸리는 각은 {BORE_TILT / DEG:.2f}도). 겹침: 손잡이 원판과 받침판·별의 빗장 {th[0]:.4f}, 별과 받침판·원판의 빗장 {th[1]:.4f}, 두 부품끼리(원판 세 자세) {th[2]:.4f} 세제곱 mm")
    rest_, top_, at_, lash, fit_ = looseness()
    s6 = GUIDE["steps"][6]
    add("흔들리고 헛도는 양을 재고 학생 글에 적음", fit_ and math.ceil(rest_ - 0.25) == REST_TXT and math.ceil(top_ - 0.25) == TURN_TXT and math.ceil(lash - 0.25) == LASH_TXT and f"{LASH_TXT}도쯤 헛돌" in s6 and f"{REST_TXT}도쯤 흔들" in s6 and f"{TURN_TXT}도까지" in s6,
        f"두 굴대의 틈(한쪽 {CLR:g} mm)까지 다 쓸 때 별 바퀴가 서 있을 때 한쪽으로 {rest_:.2f}도, 핀이 드나들 때 {top_:.2f}도(원판 {at_:.0f}도), 홈 한가운데에서 별을 붙잡고 손잡이가 헛도는 각 {lash:.2f}도. 어느 쪽으로 비켜도 별이 놓일 자리가 늘 있음")
    f, hp = hold_parts()
    add("앞으로 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", f <= TOL_V and min(hp.values()) > 0.3,
        f"두 부품은 앞으로 {FWD:.2f} mm 만 놀고(그때 겹침 {f:.4f}) 더 가면 걸림(겹치는 부피의 최솟값, 세제곱 mm): " + ", ".join(f"{k} {q:.1f}" for k, q in hp.items())
        + f". 굴대 꼬치를 앞으로 당기는 부품은 없고 앞 끝이 통 속 {TT_A + HEAD - SK_BACK - SK_A:.1f}·{TT_B + HEAD - SK_BACK - SK_B:.1f} mm 에 숨어 손에 안 잡힘")
    lk, la, lh = locks()
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상, 손잡이 끝만 비스듬히 밀어도", min(lk, *lh.values()) >= LOCK_NEED,
        f"별이 앞서거나 뒤처진 두 끝에서, 두 굴대의 틈을 다 쓴 채와 안 쓴 채, 핀이나 잠금 원판이 별을 미는 {len(pushes())}자리(핀이 들어가는 둘레는 0.05도마다). 별 쪽에서 가장 먼저 잠기는 값 {lk:.3f}(원판 {la[0]:.1f}도, {la[2]}). 되돌릴 때는 좌우가 뒤집힌 같은 셈. "
        "손잡이 끝을 미는 쪽마다 원판이 굴대에서 잠기는 값: " + ", ".join(f"{k} {q:.2f}" for k, q in lh.items()) + ". 앞뒤로 비스듬히 밀 때는 원판이 젖혀져 굴대 두 끝을 짝으로 누르는 몫과 턱을 스치는 몫까지 넣음")
    nd = {mu: need(mu, 1.0)[0] for mu in (0.2, 0.3, 0.5)}
    n15 = max(need(0.5, 1.0, *q)[0] for q in PUSH_WAYS.values())
    add("손 10 뉴턴으로 넉넉히 돌아감(마찰 0.5 에서 1.5배 이상, 15도 비스듬히 밀어도)", HAND / max(nd[0.5], n15) >= 1.5, "별 바퀴 끝에 1 뉴턴 짐이 거슬러 걸릴 때 손잡이 끝에 드는 힘의 최댓값: " + ", ".join(f"마찰 {mu:g} 에서 {q:.2f}" for mu, q in nd.items()) + f" 뉴턴. 마찰 0.5 에서 비스듬히 밀면 {n15:.2f}")
    ff = {(r, mu): fast(r, mu) for r in (1.0, 2.0) for mu in (0.3, 0.5, LOCK_NEED)}
    add("1초에 두 바퀴로 돌려도 돌아감(부품 무게와 빨라짐을 걸고, 여유는 마찰 0.5 에서 5배·0.77 에서 1.1배 이상)", HAND / ff[(2.0, 0.5)] >= 5.0 and HAND / ff[(2.0, LOCK_NEED)] >= 1.1,
        ", ".join(f"1초 {r:g}바퀴·마찰 {mu:g} 에서 손 {q:.2f}" for (r, mu), q in ff.items()) + f" 뉴턴. 무게 손잡이 원판 {inertia()['손잡이 원판'][0]:.0f}, 별 바퀴 {inertia()['별 바퀴'][0]:.0f} 그램. 무게에 맡겨 움직이는 부품은 없음")
    pk, sr = peaks(), stress_rows()
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f} 메가파스칼 아래. 속 채움은 안 치고 벽 4겹과 위아래 껍데기만 셈", all(a <= b for _, a, b in sr),
        f"경우: 손잡이 끝을 10 뉴턴으로 돌리는데 별 끝을 {HOLD:g} 뉴턴까지 붙잡음 / 별 끝을 {HOLD:g} 뉴턴으로 비트는데 손잡이를 {HOLD:g} 뉴턴까지 붙잡음 / 멈춘 채 손잡이를 {HOLD:g} 뉴턴으로 더 밂 / 부품 끝을 앞으로 10 뉴턴 당김. 멈추는 각 둘레 0.1도마다. 닿는 힘 최대: " + ", ".join(f"{k} {q[0]:.0f}" for k, q in pk.items()) + " 뉴턴. "
        + "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in sr) + ". 뾰족한 끝은 가장 큰 힘이 가장 나쁜 방향으로 맨 끝에 걸린다고 봄. 잠금 원판이 별을 누르는 자리만 0.6 mm 칸으로 나눈 유한 요소 셈이고, 뒤에 붙은 살은 돕지 않는다고 봄")
    E_, fs_, sb, sp_ = slam()
    add("1초에 두 바퀴로 돌리다 멈춤에 부딪쳐도 굴대와 핀이 안 부러짐", max(sb, sp_) <= LIM_X, f"손잡이 원판이 도는 기운 {E_:.1f} 뉴턴밀리미터가 접점의 탄성으로 바뀐다고 보면(접점이 1 mm 눌리는 데 3000 뉴턴이라는 어림) 접점 힘 {fs_:.0f} 뉴턴, 오른쪽 굴대 뿌리 {sb:.1f}, 핀 뿌리 {sp_:.1f} 메가파스칼. 학생 글에는 천천히 돌리라고 적음")
    bk = {mu: back_off(mu) for mu in (0.2, 0.3, 0.5)}
    add("멈춘 뒤 거꾸로 돌리면 풀림", max(bk.values()) < 1.0, "멈춘 자리를 누른 힘이 접점에 그대로 남았다고 볼 때 거꾸로 푸는 데 드는 힘이 누른 힘의 몇 배인가(0 아래면 저절로 풀림): " + ", ".join(f"마찰 {mu:g} 에서 {q:.2f}" for mu, q in bk.items()))
    ap_ = anchor_pull()
    add(f"받침판 꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, "받침판 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {q:.1f} 뉴턴" for k, q in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향, 손잡이 높이 {Z_HAND:.1f} mm")
    fd, fw = finger_scan()
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RH >= 18 and KNOB_TOP <= TIP and fd >= FING_NEED and RH + KNOB_R <= RL, f"축에서 {RH:g}, 지름 {2 * KNOB_R:g}(원판과 한 몸), 끝 {KNOB_TOP:g}, 한 바퀴(15도마다) 가장 가까운 것 {fw} {fd:.1f} mm")
    top = lambda r: max((q["F"] for q in r[0].values()), default=0.0)   # noqa: E731
    say = lambda r: "; ".join(f"{a}~{b} {q['F']:.1f}(손잡이 {q['al']:.1f}도, 자리 {q['pt'][0]:g}, {q['pt'][1]:g}, 벌어진 각 {q['ang']:.0f}도)" for (a, b), q in sorted(r[0].items(), key=lambda t: -t[1]["F"]))   # noqa: E731
    pn, pm, pp, po, pt, pu = pinch_n(), pinch_m(), pinch_p(), pinch_o(), pinch_t(), pinch_u()
    add(f"손가락 끼임(공통 셈법): 손 10 뉴턴으로 돌릴 때 지름 16 손가락을 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 모든 부품이 0.3 mm 작거나 크게 뽑혀도, 지름 16 은 아무 자리도 안 빼고 세도", max(map(top, (pn, pm, pp, po, pt))) < PINCH_LIM,
        "윤곽의 1 mm 마다(닫히는 경계와 가장 센 자리는 0.1 mm 마다 다시), 0.25도마다, 두 방향. 닫히는 짝: " + say(pn) + f". 0.3 mm 작으면 {top(pm):.1f}, 크면 {top(pp):.1f}. 이미 다른 부품에 덮여서 뺀 자리 {pn[1][0]}곳(닫히는 순간만 본 값 최대 {pn[1][1]:.1f}). 덮인 자리도 90도 넘게 벌어진 자리도 안 빼고 세면 "
        + say(po) + f". 가는 손가락(지름 10 을 7.5 까지, 참고) {top(pt):.1f}. 가는 손가락을 덮인 자리까지 안 빼고 세면(판정에 안 넣음) " + say(pu))
    fr_, tr_ = pn[1][2], pt[1][2]
    add("덮여서 뺀 자리에 손가락이 안 닿음(입체에 넣어 봄)", fr_[1] == 0 and tr_[1] == 0, f"덮여서 뺀 자리 가운데 한도를 넘는 곳(12 나 7.5 까지 눌린 순간의 값): 지름 16 은 {fr_[0]}곳 가운데 닿는 곳 {fr_[1]}(최대 {fr_[2]:.1f}), 지름 10 은 {tr_[0]}곳 가운데 닿는 곳 {tr_[1]}(최대 {tr_[2]:.1f}). "
        "자리마다 눌리기 시작하는 자세부터 다 눌린 자세까지 아홉 자세쯤에서, 그때 지름의 손가락(살이 0.3 mm 씩 눌림)을 깊이 1 mm 마다, 앞으로 곧게부터 판과 나란히까지 127방향으로 넣어 모든 부품과 겹치는지 봄. 별의 앞 겹이 먼저 막아 뒤 겹까지 못 들어감")
    ap = assembly_path()
    w = max(q for _, q in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90))
    ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and len([k for k in st if "꼬치" in k]) == sum(q["count"] for q in SKEWERS) and not any(RINGS.values()) and SK_BACK + SK_AN <= Z_BASE \
        and all(TT + CAP_GAP + CAP_T + BAR_UP <= SK_BACK + L_ <= TT + HEAD for TT, L_ in ((TT_A, SK_A), (TT_B, SK_B)))
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 꼬치 수가 표와 같음, 고리 없음", ok, f"{CUT_TXT}. 받침판 꼬치 앞 끝은 받침판 앞면보다 {Z_BASE - SK_BACK - SK_AN:.1f} mm 안쪽. 굴대 꼬치 둘은 빗장 두께 {CAP_T:g} mm 를 다 지나고 통 끝보다 안쪽에서 끝남")
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    cut_ = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    T = GUIDE["steps"]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in T[1] and cut_ == sorted((q["len"], q["count"]) for q in SKEWERS) and sorted(used) == sorted([SK_AN, SK_A, SK_B]) \
        and 5 <= len(T) <= 9 and all(h in T[1] for h in H_ANCH) and H_A in T[5] and H_B in T[4]
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut_} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양"""
    return K.D.man_project(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "큰 원판": ("#fef3c7", "#a16207"), "잠금 원판": ("#fbbf24", "#92400e"), "핀": ("#ef4444", "#7f1d1d"), "손잡이": ("#86efac", "#166534"), "별 바퀴": ("#93c5fd", "#1e40af"), "빗장": ("#dbe3ec", "#64748b"), "별 뒤 겹": ("#cfe3fb", "#1e40af")}


def horn_fronts(c=B, r=POST_RB):
    """앞에서 본 굴대 통 끝의 두 뿔(빗장 옆을 앞에서 덮음)"""
    y = SLOT_HW - (HEAD - CAP_T) / math.tan(CONE * DEG)
    return [circ(r, c).intersection(box(c[0] - 20, c[1] + a, c[0] + 20, c[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


def driver_fronts(al):
    """[(이름, 앞에서 본 모양)] 손잡이 원판을 색을 나눠 그릴 조각들(뒤에서 앞으로)"""
    return [("큰 원판", circ(R_DISC, A)), ("핀", put(circ(PR, (RF, 0.0)), al, A)), ("잠금 원판", put(lock_plan(), al, A)), ("원판 가운데 통", circ(HUB_RA, A).difference(circ(POST_RA + CLR, A))), ("손잡이", put(circ(KNOB_R, (-RH, 0.0)), al, A))]


def star_fronts(be):
    hole = unary_union([holes_plan(), circ(POST_RB + CLR)])
    return [("별 뒤 겹", put(arm_plan().difference(hole), be, B)), ("별 바퀴", put(star_plan().difference(unary_union(six(window()) + [hole])), be, B))]


def bar_front(c=B):
    return affinity.translate(circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW)), *c)


def convex_arc(be):
    pt = [(B[0] + (R_CVX - 0.7) * math.cos((a + be) * DEG), B[1] + (R_CVX - 0.7) * math.sin((a + be) * DEG)) for a in np.linspace(68.0, 112.0, 40)]
    return LineString(pt).buffer(0.9, 8)


def _front(f, al, be, sk=True):
    f.path(base_plan(), *COL["받침판"], 1.0)
    f.path(circ(RECESS, A), "#f5c99b", "#b45309", 0.8)
    dr = driver_fronts(al)
    for k, g in dr[:2]:
        f.path(g, *COL[k], 1.0)
    for k, g in star_fronts(be):
        f.path(g, *COL[k], 1.1)
    f.path(convex_arc(be), "#dc2626", "none", 0)
    f.path(circ(R_DISC, A).buffer(-0.1).boundary.intersection(put(star_plan(), be, B)).buffer(0.05), "none", "#a16207", 1.0, 1.0, dash="4 3")
    for k, g in dr[2:]:
        f.path(g, *COL.get(k, COL["잠금 원판"]), 1.1)
    for c, r in ((A, POST_RA), (B, POST_RB)):
        f.path(circ(r, c), *COL["받침판"], 0.9)
        f.path(bar_front(c), *COL["빗장"], 0.9)
        for g in horn_fronts(c, r):
            f.path(g, "#fdba74", "#b45309", 0.9)
        if sk:
            f.path(circ(K.SKEWER_D / 2, c), *SKC, 0.9)


AL_SHOW = 720.0 - 14.0                            # 다 만든 모습: 핀이 홈 속에서 별을 밀고 있을 때


def draw_assembly():
    f = K.Fig(1240, 940)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 빨간 줄 = 볼록한 옆면. 연한 파랑 = 별 바퀴의 뒤 겹. 별 바퀴 위의 점선 = 뒤로 지나가는 큰 원판의 가장자리", "s", "start", px=True)
    f.at(400, 595, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    al = AL_SHOW
    be = rest(al)
    _front(f, al, be)
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    P_ = (A[0] + RF * math.cos(al * DEG), A[1] + RF * math.sin(al * DEG))
    cv = (B[0] + R_CVX * math.cos((90 + be) * DEG), B[1] + R_CVX * math.sin((90 + be) * DEG))
    for (px_, py_), tx, ty, s_ in ((knob_xy(al), -112, 160, "손잡이"), ((A[0] - 5, A[1] + 24), -72, 160, "잠금 원판"), (P_, -22, 160, "핀"), ((B[0] - 4, B[1] + 30), 14, 160, "별 바퀴"), (cv, 62, 160, "볼록한 옆면"),
                                   ((A[0] - 22, A[1] - 42), -108, 28, "큰 원판"), ((A[0] + 30, A[1] - 49.5), -20, 28, "받침판"), ((B[0] + 7, B[1]), 72, 28, f"빗장과 굴대 꼬치({H_B})")):
        f.label(px_, py_, tx, ty, s_, "start")
    f.arc_arrow(A[0], A[1], 24, 100, 160)
    f.text(935, 90, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(920, 595, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(al, be)
    for k in ("받침판", "손잡이 원판", "별 바퀴", "왼쪽 빗장", "오른쪽 빗장", "왼쪽 굴대 꼬치", "오른쪽 굴대 꼬치"):
        f.path(side_proj(d[k]), *COL.get(k[-2:] if "빗장" in k else k, COL["잠금 원판"] if k == "손잡이 원판" else SKC), 0.9, 0.8)
    ky = knob_xy(al)[1]
    for px_, py_, tx, ty, s_ in ((42, ky, 56, ky + 16, "손잡이"), (11, B[1] + 36, 40, 150, "별 바퀴"), (23, A[1] - 6, 44, A[1] - 24, "원판 가운데 통"), (3, 44, 40, 30, "받침판")):
        f.label(px_, py_, tx, ty, s_, "start")
    a_, b_ = path(1)
    k = np.linspace(0, len(a_) - 1, 700).astype(int)
    turn_graph(f, 110, 675, 640, 170, [(float((a_[i] - a_[0]) / 360.0), float(b_[0] - b_[i])) for i in k])
    K.notes(f, 910, [f"● 손잡이 한 바퀴에 별 바퀴가 한 칸(60도)씩 돌고, 나머지 동안은 서 있어요. {(stops()[1] - stops()[0]) / 360:.1f}바퀴 돌면 볼록한 옆면이 잠금 원판에 걸려 멈춰요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def turn_graph(f, x0, y0, w, h, pts):
    """손잡이 바퀴 수와 별 바퀴가 돈 각의 꺾은선(GLM 이 짠 것을 줄여 씀)"""
    top = 300.0
    px, py = (lambda v: x0 + w * v / 5.1), (lambda a: y0 + h * (1.0 - a / top))
    for i in range(6):
        f.raw(f'<line x1="{px(i):.1f}" y1="{y0}" x2="{px(i):.1f}" y2="{y0 + h}" stroke="#cbd5e1" stroke-width="1"/>')
        f.text(px(i), y0 + h + 15, str(i), "s", "middle", px=True)
    for a in range(0, 301, 60):
        f.raw(f'<line x1="{x0}" y1="{py(a):.1f}" x2="{x0 + w}" y2="{py(a):.1f}" stroke="#cbd5e1" stroke-width="1"/>')
        f.text(x0 - 8, py(a) + 4, str(a), "s", "end", px=True)
    f.raw('<polyline points="' + " ".join(f"{px(t):.1f},{py(max(d, 0.0)):.1f}" for t, d in pts) + '" fill="none" stroke="#b45309" stroke-width="2.4"/>')
    f.text(x0 + w / 2, y0 + h + 32, "손잡이를 돌린 바퀴 수", "s", "middle", px=True)
    f.text(x0 - 40, y0 - 10, "별 바퀴가 돈 각(도)", "s", "start", px=True)


def draw_parts():
    g = K.Fig(1180, 830)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S_ = 2.6

    def one(m, cx, cy, title, lines=(), more=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S_)
        g.text(cx, cy - hh * S_ - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        for q in more:
            g.path(affinity.translate(q, -(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2), "#7c2d12", "none", 0, 0.7)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S_ + 42 + 15 * i, tx, "s", "middle", px=True)

    one(base_make(), 290, 225, "받침판", (f"굴대 통 지름 {2 * POST_RA:g} 과 {2 * POST_RB:g}, 통 사이 {D:g}", f"우물 지름 {2 * RECESS:g}, 깊이 {Z_BASE - Z_FLOOR:g}. 꼬치 구멍 넷"))
    one(driver_make(), 840, 225, "손잡이 원판", (f"축에서 핀까지 {RF:.1f}, 핀 지름 {2 * PR:.1f}", f"축에서 손잡이까지 {RH:g}, 손잡이 지름 {2 * KNOB_R:g}, 전체 높이 {KNOB_TOP - DW0:.1f}"))
    one(star_make(), 290, 595, "별 바퀴", (f"홈 폭 {2 * HW:.1f}, 두께 {Z_TOP - SW0:.1f}, 구멍 지름 {2 * (POST_RB + CLR):.1f}", "칸막이로 나뉜 구멍 = 볼록한 옆면 쪽"))
    one(bar_make(), 840, 595, "빗장(2개)", (f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}",))
    K.notes(g, 790, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 안 써요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, pegs = GUIDE["steps"], list(H_ANCH)
    o1 = [base_plan(), circ(RECESS, A), circ(POST_RA, A), circ(POST_RB, B)]
    n3 = [g for _, g in driver_fronts(AL_ASM)]
    n4 = [g for _, g in star_fronts(BE_ASM)]
    n5, n6 = [bar_front()] + horn_fronts(), [bar_front(A)] + horn_fronts(A, POST_RA)
    side = lambda t: [("뒤판", K.BOARD_T, "board"), ("받침판과 통", t, "old"), ("빗장", CAP_T, "new")]      # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o1, sk=pegs),
        dict(cap=T[2], new=n3, old=o1, sk_old=pegs),
        dict(cap=T[3], new=n4, old=o1 + n3, sk_old=pegs),
        dict(cap=T[4], new=n5, old=o1 + n3 + n4, sk=[H_B], sk_old=pegs, arrows=[(B[0] + 40, B[1], B[0] + 14, B[1])], stack=side(TT_B), stack_title="오른쪽 굴대 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[5], new=n6, old=o1 + n3 + n4 + n5, sk=[H_A], sk_old=pegs + [H_B], arrows=[(A[0] + 40, A[1], A[0] + 14, A[1])], stack=side(TT_A), stack_title="왼쪽 굴대 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[6], old=o1 + n3 + n4 + n5 + n6, sk_old=pegs + [H_A, H_B], spin=[(A[0], A[1], 25, 60, 150)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=350,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(AL_ASM, BE_ASM)
    pr = lambda f_, m: dict(kind="print", file=f"215-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda L_, at, m: dict(kind="skewer", len=L_, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-26, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_AN, h, st[f"받침 꼬치 {i + 1}"]) for i, h in enumerate(H_ANCH)]),
        dict(text=T[2], add=[pr("driver", mv["손잡이 원판"])]),
        dict(text=T[3], add=[pr("star", mv["별 바퀴"])]),
        dict(text=T[4], add=[pr("bar", st["오른쪽 빗장"]), sk(SK_B, H_B, st["오른쪽 굴대 꼬치"])]),
        dict(text=T[5], add=[pr("bar", st["왼쪽 빗장"]), sk(SK_A, H_A, st["왼쪽 굴대 꼬치"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    data = pickle.dumps({k: globals()[k]() for k in sys.argv[2:]})
    sys.stdout.buffer.write(data)
    sys.stdout.flush()
