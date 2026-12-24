# 191 소용돌이 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m191.ts, 키트 kit/k191.ts(K191), 설계표 docs/mm507-sheets/191.md.
# 원문: 속도가 점점 빨라지게 하는 스크롤(소용돌이) 기어. 같은 모양의 나선 기어 둘이 맞물려, 위 기어를 한 바퀴 돌리는 동안 아래 기어가 0.68배에서 1.48배로 점점 빨라져요.
#
# 피치 곡선(원본 그대로): 대수 나선 r = rmin·e^(φ/k), φ 0~2π, rmax/rmin = 1.48, 두 축 사이 = rmin + rmax. 이 35개, 끝은 반지름 방향 계단 벽(벽 쪽 반 개 이는 없앰).
#   배율: 두 축 사이가 꼭 60 mm(구멍 여섯 칸)가 되게 모델 1 단위 = 48.4 mm(이 사이트 보통 50 의 0.968배).
# 이 모양: 압력각 6도 곧은 이 랙을 피치 곡선 위로 굴려 깎음. 같은 랙으로 깎은 두 기어는 어디서든 맞물림(이 높이는 원본 값, 이뿌리 깊이는 원본의 0.87배, 작은 끝 이는 0.1 mm 두껍게·큰 끝 이는 0.1 mm 얇게).
#   벽 둘레의 이 네 개는 모양이 조금 다름: 벽 바로 옆 이(1·35번)는 키를 낮추고(안 그러면 다음 바퀴의 이끼리 부딪힘), 그 몫을 받는 34번은 왼쪽 옆면을 0.55, 2번은 0.1 mm 높임.
#   이끝 모서리는 반지름 0.95 로 둥글림(모서리끼리 닿아 버티는 자리를 없앰).
# 멈춤: 손잡이 꼬치가 위 기어를 뚫고 뒤로 조금 나와, 위 기어 뒤의 「멈춤 팔」을 밀고, 팔이 받침판의 두 기둥에 닿아 멈춤. 손잡이를 미는 힘이 이를 거치지 않고 바로 팔로 감.
#   꼬치와 기둥을 바로 부딪히게 하면 둘의 폭을 합쳐 5도(그 자리에서 2.4 mm) 안에 들어가야 해서 355도를 돌 수 없음. 그래서 흔들리는 팔을 사이에 둠.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~5 · 멈춤 팔 5.05~9.85(기어 테 뒤로 나간 막대는 ~8.6) · 아래 기어 뒤 받침과 기둥 ~9.9 · 기어 10.2~20.6 · 허브 ~22.2 · 빗장 22.35~25.05 · 축 꼬치 끝 27 · 손잡이 꼬치 6.2~51.2.
#   손잡이 둘레에 따로 솟은 턱을 두지 않고 기어를 통째로 두껍게 함: 두 기어의 앞면이 같은 높이라 턱과 옆 기어 사이에 손끝이 눌릴 데가 없음.
# 기어는 굴대 통 끝의 비탈진 홈에 옆으로 밀어 넣은 빗장이 막고, 빗장은 가운데를 지나는 축 꼬치가 막음(n157 과 같음).
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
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

NO = 191
NAME = "소용돌이 기어"
MODEL = "m191"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 원본 값(kit/k191.ts K191) ═════════════════
M_RMIN, M_RMAX, N_T, M_HA, M_HD, M_W, EPS, M_Y1 = 0.5, 0.74, 35, 0.032, 0.05, 0.1, 0.05, 2.3
C = 60.0                                          # 두 축 사이
SC = C / (M_RMIN + M_RMAX)                        # 48.39 mm / 단위
RMIN, RMAX, ADD, DED = M_RMIN * SC, M_RMAX * SC, M_HA * SC, M_HD * SC * 0.8143     # 이뿌리는 조금 얕게(이가 굵어짐)
KK = TAU / math.log(RMAX / RMIN)                  # 나선 상수
KAP = math.sqrt(KK * KK + 1)
S_ALL = KAP * (RMAX - RMIN)                       # 나선 길이
PITCH = S_ALL / (N_T + 0.5)
PA = 7 * DEG                                      # 이 옆면을 세워, 이가 서로 밀어내는 힘을 줄임
TH = 0.1                                           # 작은 끝의 이는 이만큼 두껍게, 큰 끝의 이는 이만큼 얇게(뿌리가 잘록한 작은 끝을 굵게)
BL = 0.32                                         # 이를 얇게 한 양(기어 하나, 피치 곡선 위)

H_U, H_L = "K12", "K6"
O1, O2 = K.hole(H_U), K.hole(H_L)                 # 위·아래 축
F0, F1 = EPS, TAU - EPS                           # 원본이 오가는 동안 위 기어 접점의 나선 각

# ═════════════════ 앞뒤(z)·치수 ═════════════════
Z_BASE = 5.0
W0, W1 = 10.2, 20.6                               # 기어 판
Z_PAD = W0 - 0.3                                  # 아래 기어 뒤 받침과 멈춤 기둥의 윗면
ARM_Z0, ARM_Z1 = Z_BASE + 0.05, Z_PAD - 0.05      # 멈춤 팔(위 기어 뒤)의 원판
BEAM_Z1 = W0 - 1.6                                # 멈춤 팔 막대의 윗면(기울어도 아래 기어에 안 닿게 낮춤)
TUBE_TOP = 22.2                                   # 허브 윗면
CAP_T = 2.7
CAP0 = TUBE_TOP + 0.15
SLOT0, SLOT1 = CAP0 - 0.1, CAP0 + CAP_T - 0.16
HEAD_TOP = CAP0 + CAP_T + 1.8
SK_BACK = -8.0
HB0 = 6.2                                         # 손잡이 꼬치 뒤끝(받침판에서 1.2 앞, 기울어도 안 닿음)
SK_HAN, SK_O, SK_P = 45, 35, 15
TIP = 60.0
CLR = 0.15
TUBE_R = 8.7
HUB_DR = 10.9
CAP_R = 12.4
CAP_HW = K.FIT_D / 2 + 2.15
SLOT_HW = CAP_HW + 0.25
CONE = 46.0
CR = 27.8                                         # 손잡이가 축에서
PHI_H = 333 * DEG                                 # 손잡이가 놓인 나선 각(큰 끝 쪽)
BEAM_HW = 22.0                                    # 기어 뒷면을 받치는 둥근 자리의 반지름(위는 멈춤 팔의 원판, 아래는 받침판 턱)
DISC_O1 = 32.0                                    # 위 축 둘레 받침판(손잡이 꼬치 뒤끝이 도는 자리보다 넓게)
ARM_X, ARM_HW, ARM_END = 36.0, 14.0, 37.0         # 받침판 좌우 팔(뒤판에 넓게 기대 꼬치가 덜 뽑힘)
WAIST = 12.0                                      # 받침판 가운데 반폭
RIM = 3.4                                         # 이뿌리에서 창까지
WIN_MAX = 8.3                                     # 창 폭(손가락이 못 들어감, 받침판 둥근 끝보다 안쪽)

# ═════════════════ 멈춤(손잡이 꼬치 뒤끝 → 멈춤 팔 → 받침판 기둥) ═════════════════
STOP_S = 2.70                                     # 두 벽이 마주 본 자리에서 위 기어가 이만큼(도) 못 미쳐 멈춤
PIN_H = math.degrees(math.asin(K.SKEWER_D / 2 / CR))      # 꼬치의 반각(도)
ARM_H, ARM_BEND, ARM_TIP = 10.0, 31.5, 41.5        # 팔: 옆면이 축을 지나는 반각(도), 거기서 반지름 ARM_BEND 까지, 그 밖은 폭이 같음
SWING = PIN_H + ARM_H - STOP_S                    # 팔이 가운데에서 양쪽으로 흔들리는 각
ARM_DIR = PHI_H / DEG - 90.0                      # 두 벽이 마주 볼 때 손잡이가 있는 쪽 = 팔의 가운데
POST_X0, POST_X1, POST_T = 33.0, 41.0, 8.0        # 기둥: 축에서, 두께
STOP_PUSH = 50.0                                  # 멈춤에 닿은 채 손잡이를 이만큼 밀어도 버팀

H_P = {"왼쪽 위": "H15", "오른쪽 위": "N15", "왼쪽 아래": "H4", "오른쪽 아래": "N4"}      # 받침판 네 귀퉁이를 더 붙잡는 짧은 꼬치
HOLD, PEG_PULL = 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
SIDE_NEED = 0.77
FING_L, FING_NEED = 15.0, 12.0 * 1.1
TOL_V = 0.01
Z_HAND = HB0 + SK_HAN - FING_L / 2                # 손가락이 미는 높이(꼬치 끝 15 mm 의 가운데)
Z_NEAR = W1 + FING_L / 2                          # 기어 바로 앞을 잡을 때
Z_MESH = (W0 + W1) / 2
RHO = 1.24e-3                                     # g / 세제곱 mm


# ═════════════════ 피치 곡선과 움직임(원본 pose191 과 같은 식) ═════════════════
def r_of(f):
    return RMIN * math.exp(f / KK)


def phi_of_s(s):
    return KK * math.log(1 + s / (KAP * RMIN))


def s_of(f):
    return KAP * RMIN * (math.exp(f / KK) - 1)


def pitch_pt(s, off=0.0):
    """나선 길이 s 의 점(법선으로 off 만큼 바깥)과 접선"""
    f = phi_of_s(s)
    r, c, si, d = r_of(f), math.cos(f), math.sin(f), math.hypot(1 / KK, 1)
    tx, ty = (c / KK - si) / d, (si / KK + c) / d
    return r * c + off * ty, r * si - off * tx, tx, ty


def kin(f1):
    """위 기어 접점 나선 각 f1 → 두 기어의 자세(라디안). f1 이 커지면 위 기어는 시계 방향, 아래는 반시계"""
    r1 = r_of(f1)
    f2 = KK * math.log((C - r1) / RMIN)
    return dict(f1=f1, f2=f2, a1=-math.pi / 2 - f1, a2=math.pi / 2 - f2, r1=r1, r2=C - r1, ratio=r1 / (C - r1))


F_LO, F_HI = STOP_S * DEG, TAU - STOP_S * DEG             # 멈춤 팔이 허락하는 두 끝(원본이 오가는 354도보다 양쪽으로 조금 넓음)


def poses(n):
    """멈춤에서 멈춤까지를 n 으로 나눈 자세"""
    return [kin(F_LO + (F_HI - F_LO) * i / (n - 1)) for i in range(n)]


def end_poses(step=0.5, span=24.0):
    """두 끝 둘레(도). 벽 옆 이가 다른 모양이라 촘촘히"""
    return [kin(F_LO + d * DEG) for d in np.arange(0.0, span, step)] + [kin(F_HI - d * DEG) for d in np.arange(0.0, span, step)]


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _place(m, a, c):
    return m.rotate((0.0, 0.0, a / DEG)).translate((c[0], c[1], 0.0))


def _at(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c)


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


# ═════════════════ 나선 기어 ═════════════════
def _spiral(f0, f1, off, n=360):
    return [pitch_pt(s_of(f0 + (f1 - f0) * i / n), off)[:2] for i in range(n + 1)]


SMOOTH = 0.001                                    # 윤곽을 다듬는 허용 차(mm)


def _rack_cut(s0, s1, ds=0.15):
    """랙(곧은 이, 압력각 6도)이 피치 곡선 위를 구르며 지나간 자리. 기어의 이 가운데 = 1, 2, … 35 피치(이 사이는 그 반 칸 옆). 이웃한 두 자리의 볼록 껍질을 이어 붙여 깎은 면이 매끈함"""
    tn, y1, out = math.tan(PA), ADD + 1.0, []
    ss = np.linspace(s0, s1, int((s1 - s0) / ds) + 1)
    at = [pitch_pt(float(x)) for x in ss]
    for q in range(math.floor(s0 / PITCH) - 1, math.ceil(s1 / PITCH) + 2):
        y0, dp = -DED, {1: DEEP, 33: UP2}.get(q, 0.0)     # 키를 높인 이가 들어갈 자리는 dp 만큼 깊게. 이 옆면 밑이 파이지 않게 바닥 쪽을 좁힘
        w0 = (PITCH / 2 + BL - TH * (1 - 2 * (q + 0.5) * PITCH / S_ALL)) / 2        # 맞물리는 두 자리는 나선에서 서로 거울이라 한쪽이 두꺼워진 만큼 다른 쪽이 얇아짐
        uv = [(-(w0 + y0 * tn) + TAPER * dp, y0 - dp), (w0 + y0 * tn - TAPER * dp, y0 - dp)] * (dp > 0) + [(w0 + y0 * tn, y0), (w0 + y1 * tn, y1), (-(w0 + y1 * tn), y1), (-(w0 + y0 * tn), y0)]
        pts = [[(x + ((q + 0.5) * PITCH - s + u) * tx + v * ty, y + ((q + 0.5) * PITCH - s + u) * ty - v * tx) for u, v in uv] for s, (x, y, tx, ty) in zip(ss, at) if abs((q + 0.5) * PITCH - s) < 2.5 * PITCH]
        if len(pts) > 1:
            out.append(shapely.union_all(shapely.convex_hull(shapely.multipoints([a + b for a, b in zip(pts, pts[1:])]))))
    return unary_union(out)


UP2, UP34 = 0.1, 0.55                              # 2번·34번 이의 왼쪽 옆면 쪽 키를 높인 양(벽 옆 이가 못 받는 몫을 받음)
DEEP, TAPER = 0.4, 1.0                                        # 34번이 들어갈 자리(1번과 2번 사이)를 더 판 깊이와, 그만큼 깊어질 때 한쪽이 좁아지는 비
CUT_35, TOP_1, TOP_1R = 2.0, 0.5, 0.7                                     # 큰 끝 벽 옆 이(35번)의 키를 낮춘 양, 작은 끝 벽 옆 이(1번) 꼭대기의 왼쪽·오른쪽 높이(피치 곡선에서)
SV2, SV34 = -0.1, 0.15                              # 그 이들의 오른쪽 모서리를 낮춘 양
LEFT_3, LEFT_33 = 0.95, 0.85
TIP_R, END_2, END_34 = 0.95, 0.4, 0.6                           # 이끝 모서리 둥글림 반지름: 보통 이, 끝의 2번·34번(1번·35번은 이미 낮춤)
WALL_IN = 0.1                                     # 계단 벽을 뒤로 물린 양


@lru_cache(None)
def _teeth_raw():
    """이 달린 바깥 윤곽. 큰 끝과 작은 끝이 같은 각에 있어서 반씩 나눠 깎아 합침"""
    parts = [Polygon([(0, 0)] + _spiral(0, TAU / 2, -DED - 0.6)), Polygon([(0, 0)] + _spiral(TAU / 2, TAU, -DED - 0.6))]
    for a, b in ((0.0, TAU / 2), (TAU / 2, TAU)):
        tops = [Polygon([(0, 0)] + _spiral(a, b, ADD, 700))]
        tops += [Polygon([(0, 0)] + _spiral(phi_of_s((k - 0.5) * PITCH), phi_of_s((k + 0.5) * PITCH), ADD + e, 60)) for k, e in ((2, UP2), (34, UP34)) if a <= phi_of_s(k * PITCH) <= b]
        parts.append(unary_union(tops).difference(_rack_cut(s_of(a) - 2 * PITCH, s_of(b) + 2 * PITCH)))
    g = unary_union([q.buffer(1e-3) for q in parts])
    f0 = phi_of_s(0.5 * PITCH)                            # 벽 쪽 반 개 이
    g = g.difference(Polygon(_spiral(0.0, f0, -DED, 20) + _spiral(0.0, f0, 5.0, 20)[::-1]))
    g = max(getattr(g, "geoms", [g]), key=lambda q: q.area)
    return Polygon(g.exterior).simplify(SMOOTH)


def _sector(k0, k1):
    """이 k0 번부터 k1 번까지의 부채꼴"""
    fs = np.linspace(phi_of_s((k0 - 0.5) * PITCH), min(phi_of_s((k1 + 0.5) * PITCH), TAU), 40)
    return Polygon([(0, 0)] + [(60 * math.cos(x), 60 * math.sin(x)) for x in fs])


def _tooth_poly(k, uv):
    """이 k 번의 자리(접선 쪽 u, 바깥쪽 v)에 그린 다각형"""
    x, y, tx, ty = pitch_pt(k * PITCH)
    return Polygon([(x + u * tx + v * ty, y + u * ty - v * tx) for u, v in uv])


@lru_cache(None)
def teeth_plan():
    """벽 옆 이의 모양을 고치고 이끝을 둥글리고 벽을 조금 물린 바깥 윤곽"""
    g, f = _teeth_raw(), phi_of_s(S_ALL - 1.1 * PITCH)
    g = g.difference(Polygon(_spiral(f, TAU, ADD - CUT_35, 40) + _spiral(f, TAU, 5.0, 40)[::-1]))
    g = g.difference(_tooth_poly(1, [(-2.6, TOP_1), (-0.9, TOP_1), (0.5, TOP_1R), (2.6, TOP_1R), (2.6, 9), (-2.6, 9)]))
    for k, e, d in ((2, UP2, SV2), (34, UP34, SV34)):     # 2·34번: 왼쪽은 높게 두고 오른쪽으로 비스듬히 낮춤
        g = g.difference(_tooth_poly(k, [(-3.0, ADD + e + 0.02), (-0.9, ADD + e + 0.02), (1.1, ADD - d), (1.9, ADD - d - 0.4), (1.9, 9), (-3.0, 9)]))
    g = g.difference(box(RMIN - DED + 0.01, -WALL_IN, 60.0, 0.3))
    rnd = lambda r: g.buffer(-r, 16).buffer(r, 16)        # noqa: E731
    mids = rnd(TIP_R)
    ps = [g.intersection(_sector(k, k)) for k in (1, 35)] + [rnd(r).intersection(_sector(k, k)) for k, r in ((2, END_2), (34, END_34))] + [mids.intersection(_sector(k, min(k + 7, 32))) for k in range(4, 33, 8)]
    ps += [q.intersection(_sector(k + a, k + b)) for k, r in ((3, LEFT_3), (33, LEFT_33)) for q, a, b in ((rnd(r), 0, -0.5), (mids, 0.5, 0))]      # 3·33번은 왼쪽 모서리만 다르게
    lo = unary_union([Polygon([(0, 0)] + _spiral(a, b, -DED)).buffer(1e-3) for a, b in ((0, TAU / 2), (TAU / 2, TAU))])
    g = unary_union([q.buffer(1e-3) for q in ps] + [g.intersection(lo)])
    return Polygon(max(getattr(g, "geoms", [g]), key=lambda q: q.area).exterior).simplify(SMOOTH)


H_LOC = (CR * math.cos(PHI_H), CR * math.sin(PHI_H))


@lru_cache(None)
def windows():
    """가볍게 하는 창. 폭은 손가락이 못 들어가게 WIN_MAX 까지"""
    out = []
    lo = HUB_DR + 2.6
    for a, b in ((22, 82), (93, 145), (156, 203), (212, 259), (283, 306)):
        a, b = a * DEG, b * DEG
        ro = lambda f: min(r_of(f) - DED - RIM, lo + WIN_MAX)   # noqa: E731
        fs = np.linspace(a, b, 30)
        p = Polygon([(lo * math.cos(f), lo * math.sin(f)) for f in fs] + [(ro(f) * math.cos(f), ro(f) * math.sin(f)) for f in fs[::-1]])
        out.append(p.buffer(-1.5).buffer(1.5))
    return unary_union(out)


@lru_cache(None)
def gear_local():
    """나선 기어(위·아래 같은 모양): 원점 = 축. 판, 허브, 뚫린 손잡이 꼬치 구멍"""
    m = K.prism(teeth_plan().difference(windows()), W0, W1) + _cyl(HUB_DR, W1 - 0.01, TUBE_TOP, n=96)
    return m - _cyl(TUBE_R + CLR, W0 - 1, TUBE_TOP + 1, n=96) - _cyl(K.FIT_D / 2, W0 - 1, W1 + 1, *H_LOC, 32)


@lru_cache(None)
def cap_local():
    """빗장: 양 끝이 둥근 납작한 막대, 가운데에 축 꼬치 구멍"""
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, CAP0, CAP0 + CAP_T) - _cyl(K.FIT_D / 2, CAP0 - 1, CAP0 + CAP_T + 1, 0, 0, 48)


@lru_cache(None)
def beam_plan():
    """멈춤 팔(+x 로 뻗은 모양): 기어 뒤를 받치는 원판과 막대. 막대의 옆면은 축을 지나는 곧은 면이라 꼬치와 줄로 닿고, 끝은 폭이 같아 기둥과 넓게 닿음"""
    y, x = ARM_BEND * math.sin(ARM_H * DEG), ARM_BEND * math.cos(ARM_H * DEG)
    g = Polygon([(0, 0), (x, -y), (ARM_TIP, -y), (ARM_TIP, y), (x, y)])
    g = g.buffer(-1.0).buffer(1.0).union(g.intersection(box(0, -20, 38, 20))).union(circ(BEAM_HW))
    return g.buffer(0.6).buffer(-0.6)                      # 뿌리를 둥글게


@lru_cache(None)
def arm_plan():
    return beam_plan().difference(circ(TUBE_R + 0.25))


@lru_cache(None)
def arm_local():
    return K.prism(arm_plan(), ARM_Z0, BEAM_Z1) + K.prism(arm_plan().intersection(circ(BEAM_HW)), BEAM_Z1 - 0.01, ARM_Z1)


@lru_cache(None)
def post_plans():
    """받침판의 두 기둥: 안쪽 면이 다 흔들린 팔의 옆면과 나란함"""
    y = ARM_BEND * math.sin(ARM_H * DEG)
    p = affinity.rotate(box(POST_X0, y, POST_X1, y + POST_T), SWING, origin=(0, 0)).buffer(-0.6).buffer(0.6)
    return [affinity.translate(affinity.rotate(q, ARM_DIR, origin=(0, 0)), *O1) for q in (p, affinity.scale(p, 1, -1, origin=(0, 0)))]


@lru_cache(None)
def pad_plan():
    """아래 기어 뒤를 받치는 턱: 둥근 판에서 멈춤 팔이 흔들리는 자리를 비움"""
    sweep = unary_union([_at(beam_plan(), (ARM_DIR + a) * DEG, O1) for a in np.linspace(-SWING, SWING, 15)]).buffer(0.7)
    g = circ(BEAM_HW, O2).difference(sweep).buffer(-1.0).buffer(1.0)
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


@lru_cache(None)
def base_plan():
    g = [circ(DISC_O1, O1), circ(BEAM_HW + 1.0, O2), box(O1[0] - WAIST, O2[1], O1[0] + WAIST, O1[1])] + [p.buffer(2.0) for p in post_plans()]
    g += [box(o[0] - ARM_X, o[1] - a, o[0] + ARM_X, o[1] + b).buffer(-3).buffer(3) for o, a, b in ((O1, ARM_HW, ARM_END), (O2, ARM_END, ARM_HW))]
    return unary_union(g).buffer(4.0).buffer(-4.0)


def slot_plan():
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤): 바닥에서 곧게, 그 위는 50도 비탈로 좁아져 빗장이 앞으로 못 나옴"""
    dy = (HEAD_TOP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_TOP + 1.0), (-SLOT_HW + dy, HEAD_TOP + 1.0), (-SLOT_HW, SLOT1)])


BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (CAP0 + CAP_T)   # 빗장이 앞으로 밀려 비탈에 걸릴 때까지
DISC_FWD = {"위": CAP0 + BAR_UP - TUBE_TOP, "아래": CAP0 + BAR_UP - TUBE_TOP}     # 기어가 앞으로 노는 양
BACK = {"위": W0 - (ARM_Z1 - (ARM_Z0 - Z_BASE)), "아래": W0 - Z_PAD}               # 기어가 뒤로 노는 양(위는 멈춤 팔까지 뒤로 밀렸을 때)


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판 + 굴대 통 둘(꼬치 구멍, 빗장 홈) + 멈춤 기둥 둘 + 아래 기어 뒤 받침"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    slot = K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0))
    m = m + K.prism(unary_union([*post_plans(), pad_plan()]), Z_BASE - 0.01, Z_PAD)
    for o in (O1, O2):
        m = m + (_cyl(TUBE_R, Z_BASE - 0.01, HEAD_TOP, 0, 0, 96) - slot).translate((*o, 0.0))
    for o in (O1, O2, *map(K.hole, H_P.values())):
        m = m - _cyl(K.FIT_D / 2, -1.0, HEAD_TOP + 3, *o, 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for o in (O1, O2, *map(K.hole, H_P.values())):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *o, 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
STATIC = ("받침판", "위 빗장", "아래 빗장", "위 축 꼬치", "아래 축 꼬치", *(f"{k} 짧은 꼬치" for k in H_P), "뒤판", "바닥판")


@lru_cache(None)
def statics():
    d = {"받침판": base_asm()}
    for nm, o in (("위", O1), ("아래", O2)):
        d[f"{nm} 빗장"] = cap_local().translate((*o, 0.0))
        d[f"{nm} 축 꼬치"] = _sk(*o, SK_BACK, SK_BACK + SK_O)
    for nm, h in H_P.items():
        d[f"{nm} 짧은 꼬치"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_P)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def handle_xy(t):
    return O1[0] + CR * math.cos(t["a1"] + PHI_H), O1[1] + CR * math.sin(t["a1"] + PHI_H)


def arm_angle(t):
    """멈춤 팔의 각(도, 가운데 ARM_DIR 에서): 아래로 늘어져 시계 반대쪽 기둥에 기대어 있다가, 한 바퀴 끝에 다다른 손잡이 꼬치가 밀면 다른 기둥까지 감"""
    a = STOP_S - t["f1"] / DEG + 360.0 - STOP_S            # 꼬치가 가운데에서 시계 반대쪽으로 얼마나 가 있나(한 바퀴 끝에서 STOP_S)
    return min(SWING, max(-SWING, a - PIN_H - ARM_H))


def arm_solid(deg):
    return _place(arm_local(), (ARM_DIR + deg) * DEG, O1)


def movers(t):
    """아래 기어는 두 이 사이 틈의 한가운데에"""
    a2 = t["a2"] + mid(round(t["f1"], 6))
    return {"위 기어": _place(gear_local(), t["a1"], O1), "손잡이 꼬치": _sk(*handle_xy(t), HB0, HB0 + SK_HAN), "아래 기어": _place(gear_local(), a2, O2), "멈춤 팔": arm_solid(arm_angle(t))}


def all_solids(t):
    return {**movers(t), **statics()}


@lru_cache(None)
def overlaps(n=72):
    worst, who = 0.0, ""
    ts = poses(n) + end_poses(1.0)
    for i, t in enumerate(ts):
        d = all_solids(t)
        for p, q in itertools.combinations(d, 2):
            if (p, q) == ("뒤판", "바닥판") or (p in STATIC and q in STATIC and i):
                continue
            v = hit(d[p], d[q])
            if v > worst:
                worst, who = v, f"{p}~{q}"
    return worst, who, len(ts)


# ═════════════════ 이 맞물림(실제 입체를 자른 윤곽으로) ═════════════════
@lru_cache(None)
def cut_plan():
    """만든 기어 입체를 이 높이 가운데에서 자른 바깥 윤곽"""
    g = K.D.man_slice(gear_local(), Z_MESH)
    return Polygon(max(getattr(g, "geoms", [g]), key=lambda q: q.area).exterior)


@lru_cache(None)
def _wedge(q):
    a = [q * 10 * DEG + x * DEG for x in (-34, -17, 0, 17, 34)]
    return cut_plan().intersection(Polygon([(0, 0)] + [(60 * math.cos(x), 60 * math.sin(x)) for x in a]))


def near_plan(f):
    """만든 윤곽에서 나선 각 f 둘레(앞뒤 29도)만 떼어 낸 조각: 맞물린 곳만 빨리 셈"""
    return _wedge(int(round(f / DEG / 10)) % 36)


def _inter(A, B):
    q = A.intersection(B)
    return q.area


def free_turn(t, dx=0.0, dy=0.0, hi=0.14, who=2):
    """한 기어를 붙잡고 다른 기어(who)가 이나 벽에 닿을 때까지 도는 각의 두 끝(반시계 +, 시계 -; 도, 제자리가 0). dx, dy = 아래 축이 위 축에 견주어 옮겨진 양.
    축이 옆으로 가면 제자리에서는 겹칠 수 있어서, 가장 가까운 안 겹치는 자리에서 양쪽으로 잼. 안 겹치는 자리가 없으면 None"""
    g1, g2 = near_plan(t["f1"]), near_plan(t["f2"])
    fx = _at(g1, t["a1"], (0, 0)) if who == 2 else _at(g2, t["a2"], (dx, -C + dy))
    mv = (lambda d: _at(g2, t["a2"] + d, (dx, -C + dy))) if who == 2 else (lambda d: _at(g1, t["a1"] + d, (0, 0)))
    shapely.prepare(fx)

    def free(d):
        m = mv(d)
        return not fx.intersects(m) or _inter(fx, m) < 1e-5
    d0 = next((x for x in sorted(np.linspace(-0.032, 0.032, 65), key=abs) if free(x)), None)
    if d0 is None:
        return None
    out = []
    for sg in (1, -1):
        lo = h = 0.0
        while h < hi:
            h += 0.004
            if not free(d0 + sg * h):
                break
            lo = h
        for _ in range(9):
            m = (lo + h) / 2
            lo, h = (m, h) if free(d0 + sg * m) else (lo, m)
        out.append((d0 + sg * lo) / DEG)
    return tuple(out)


@lru_cache(None)
def mid(f1):
    """제자리에서 아래 기어가 두 이 사이 한가운데에 오게 더 도는 각(라디안)"""
    a = free_turn(kin(f1))
    return (a[0] + a[1]) / 2 * DEG


PLAY = 2 * CLR + 0.1                                      # 두 축 사이가 바뀔 수 있는 양: 굴대 틈 둘(한쪽 0.15씩)과 굴대 통 자리 어긋남 0.1
SPOTS = [(0.0, 0.0)] + [(round(PLAY * math.cos(k * math.pi / 4), 4), round(PLAY * math.sin(k * math.pi / 4), 4)) for k in range(8)]


def mesh_at(i, thick=0.0, n=144):
    """아래 축이 SPOTS[i] 만큼 놀아 있을 때, 멈춤에서 멈춤까지 n 자세와 두 끝 둘레 0.5도마다 두 이 사이에 남는 각(도): (최소, 최대, 최소인 곳, 끼는 자세 수). thick = 이가 두껍게 뽑힌 양(이마다 양 옆면을 합쳐)"""
    global cut_plan
    keep = cut_plan
    if thick:
        g = cut_plan().buffer(thick / 2)
        cut_plan = lambda: g   # noqa: E731
    _wedge.cache_clear()
    try:
        v = [(free_turn(t, *SPOTS[i]), t["f1"] / DEG) for t in poses(n) + end_poses()]
    finally:
        cut_plan = keep
        _wedge.cache_clear()
    w = [(float(a[0] - a[1]) if a else -1.0, round(float(f), 1)) for a, f in v]
    return min(w)[0], max(w)[0], min(w)[1], sum(x < 0 for x, _ in w)


def wrong_tooth(shift):
    """아래 기어를 이 shift 개만큼 어긋나게 끼우고 돌리면: 144 자세 가운데 이가 겹쳐 못 가는 자세 수와, 처음부터 돌릴 때 처음 막히는 자리(도)"""
    bad = []
    for t in poses(144):
        q = free_turn(dict(t, a2=t["a2"] + shift * PITCH / t["r2"]))
        if q is None:
            bad.append(round(float(t["f1"]) / DEG))
    return len(bad), next((f for f in bad if f >= ASM["f1"] / DEG), None)


def _wrap(a):
    return (a + math.pi) % TAU - math.pi


@lru_cache(None)
def contacts(n=72, dy=0.0):
    """dy = 아래 축이 위로 놀아 있는 양(이가 밀면 두 축이 벌어지므로 음수). 자세마다 아래 기어와의 틈을 한쪽으로 다 쓴 뒤 닿는 점: [(자세, 쪽(+1 위가 시계로 밂), 점(위 축 기준), 아래를 미는 법선)].
    만든 윤곽 둘을 조금 겹쳐서, 겹친 조각의 긴 쪽을 접선으로 읽음"""
    out = []
    for t in poses(n) + end_poses():
        B = _at(near_plan(t["f2"]), t["a2"], (0, -C + dy))
        lash = free_turn(t, 0.0, dy, who=1)
        if lash is None:                                  # 이 자세에서 이미 끼면 나쁜 접점으로 침
            out.append((t, 1, np.array([0.0, -t["r1"]]), np.array([0.0, -1.0])))
            continue
        for sg, la in ((1, lash[1]), (-1, lash[0])):
            q = _at(near_plan(t["f1"]), t["a1"] + la * DEG - sg * 0.0004, (0, 0)).intersection(B)
            for z in getattr(q, "geoms", [q]):
                if z.area < 2e-5:
                    continue
                c = np.array(z.centroid.coords[0])
                r = np.array(z.minimum_rotated_rectangle.exterior.coords)
                e = max((r[1] - r[0], r[2] - r[1]), key=lambda v: float(np.hypot(*v)))
                nn = np.array([-e[1], e[0]]) / float(np.hypot(*e))
                if sg * _x(c + (0.0, C - dy), nn) < 0:         # 아래 기어를 제 쪽(sg +1 이면 반시계)으로 미는 방향
                    nn = -nn
                out.append((t, sg, c, nn))
    return out


def _x(a, b):
    return float(a[0] * b[1] - a[1] * b[0])


@lru_cache(None)
def rates():
    """접점마다 아래 기어 각속도를 위 기어 각속도로 나눈 값(접점 법선으로 셈)의 최소·최대, 벽 둘레가 아닌 곳에서 원본 식(r1/r2)과의 가장 큰 차, 아래 기어를 거꾸로 밀어야 하는 접점 수"""
    v, dif, bad = [], 0.0, 0
    for t, sg, p, n in contacts():
        up, lo = -sg * _x(p, n), sg * _x(p + (0.0, C), n)
        bad += up <= 0
        v.append(up / lo)
        if 6 * DEG < t["f1"] < TAU - 6 * DEG:
            dif = max(dif, abs(up / lo - t["ratio"]))
    return min(v), max(v), dif, bad


# ═════════════════ 기울기·놀음 ═════════════════
def disc_tilt(nm="위"):
    """기어가 굴대 통 위에서 가장 많이 기우는 각(라디안): 구멍 틈과, 뒤는 받침(위는 멈춤 팔 원판, 아래는 받침판 턱) 가장자리·앞은 빗장 옆 가장자리에 닿을 때까지 중 작은 값"""
    return min(2 * CLR / (TUBE_TOP - W0), (BACK[nm] + DISC_FWD[nm]) / (BEAM_HW + CAP_HW))


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


ARM_TILT = (Z_BASE - ARM_Z0 + W0 + DISC_FWD["위"] - Z_BASE - (ARM_Z1 - ARM_Z0)) / (2 * BEAM_HW)      # 멈춤 팔이 받침판과 기어 뒷면 사이에서 기우는 각


@lru_cache(None)
def tilt_gaps():
    """두 기어와 멈춤 팔을 저마다 여덟 방향으로 실제로 기울여: (맞닿는 짝이 아닌 것까지 가장 가까운 거리와 이름), 기운 채로도 이가 겹치지 않는 아래 기어 각의 폭"""
    st, zc = statics(), (W0 + TUBE_TOP) / 2
    th, tl = disc_tilt("위"), disc_tilt("아래")
    best, room = (1e9, "", 0.0), 1e9
    for t in poses(8):
        d = movers(t)
        for az in range(0, 360, 45):
            u = {k: tilt_solid(d[k], th, az, (*O1, zc)) for k in ("위 기어", "손잡이 꼬치")}
            lo = tilt_solid(d["아래 기어"], tl, az, (*O2, zc))
            arm = [tilt_solid(arm_solid(x), ARM_TILT, az, (*O1, (ARM_Z0 + ARM_Z1) / 2)) for x in (-SWING, 0.0, SWING)]
            for nm, m, oth in (("위 기어", u["위 기어"], ("아래 빗장", "아래 축 꼬치", "뒤판", "바닥판")), ("손잡이 꼬치", u["손잡이 꼬치"], ("위 빗장", "위 축 꼬치", "아래 빗장", "아래 축 꼬치", "뒤판", "바닥판", "받침판")),
                               ("아래 기어", lo, ("위 빗장", "위 축 꼬치", "뒤판", "바닥판")), ("아래 기어", lo, ("손잡이",)), ("아래 기어", lo, ("팔",))):
                for k in oth:
                    for q in ([u["손잡이 꼬치"]] if k == "손잡이" else arm if k == "팔" else [st[k]]):
                        v = float(m.min_gap(q, 6.0))
                        if v < best[0]:
                            best = (v, f"{nm}~{'멈춤 팔' if k == '팔' else k}", t["f1"] / DEG)
        for az, bz in itertools.product((0, 90, 180, 270), repeat=2):
            u = tilt_solid(d["위 기어"], th, az, (*O1, zc))
            ok = [x for x in np.linspace(-0.9, 0.9, 13) if hit(u, tilt_solid(_place(gear_local(), t["a2"] + x * DEG, O2), tl, bz, (*O2, zc))) <= TOL_V]
            room = min(room, 0.15 * len(ok))
    return best, room


@lru_cache(None)
def hold_front():
    """입체를 실제로 움직임(위·아래 굴대 저마다): 기어를 앞으로 당기면 빗장에, 빗장을 앞으로 밀면 비탈 홈에, 빗장을 옆으로 밀면 축 꼬치에 걸림.
    (놀음만큼 갔을 때 겹침, 0.3~2 더 갈 때 빗장과 겹침의 최솟값, 빗장과 받침판, 빗장과 꼬치, 기어가 앞으로 노는 거리 둘)"""
    st, up = statics(), lambda m, z: m.translate((0.0, 0.0, float(z)))
    free, d1, d2, d3 = 0.0, 1e9, 1e9, 1e9
    base = st["받침판"]
    for nm, o in (("위", O1), ("아래", O2)):
        bar, sk, fw = st[f"{nm} 빗장"], st[f"{nm} 축 꼬치"], DISC_FWD[nm]
        free = max(free, hit(up(bar, BAR_UP - 0.02), base))
        for a in range(0, 360, 30):
            w = _place(gear_local(), a * DEG, o)
            free = max(free, hit(up(w, fw - 0.02), base), hit(up(w, fw - 0.02), up(bar, BAR_UP)))
            d1 = min([d1] + [hit(up(w, fw + z), up(bar, BAR_UP)) for z in (0.3, 1.0, 2.0)])
        d2 = min([d2] + [hit(up(bar, BAR_UP + z), base) for z in (0.2, 0.6, 1.2, 1.8)])
        d3 = min([d3] + [hit(bar.translate((sg * x, 0.0, 0.0)), sk) for sg in (1, -1) for x in (0.4, 1.0, 2.0, 3.0)])
    return free, d1, d2, d3, DISC_FWD["위"], DISC_FWD["아래"]


# ═════════════════ 힘(모든 접촉 같은 마찰) ═════════════════
R_J = TUBE_R + CLR
# 손잡이가 기어를 기울이는 돌림힘 m 이 만드는 마찰 돌림힘은 mu*m*TILT_K: 앞뒤 면(받침판·빗장)이 먼저 닿으면 1, 구멍 두 끝이 먼저 닿으면 2*R_J/구멍 길이
TILT_K = 1.0 if (BACK["위"] + DISC_FWD["위"]) / (BEAM_HW + CAP_HW) <= 2 * CLR / (TUBE_TOP - W0) else max(1.0, 2 * R_J / (TUBE_TOP - W0))
SLANT = {"곧게": (0.0, 0.0), "안쪽으로 15도": (15.0, 0.0), "바깥쪽으로 15도": (-15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}


def tooth_forces(t, sg, c, mu):
    """접점 c = (점, 법선)에서 아래 기어를 미는 힘 1 뉴턴(누르는 힘)과 마찰. sg +1 = 위가 시계로 돎(아래는 반시계). 돌려줌 (아래가 받는 힘 벡터, 아래 축 둘레 돌림힘, 위 축 둘레 돌림힘(되미는 힘))"""
    p, n = c
    q = p + (0.0, C)
    ra = _x(p, n) / _x(q, n)                              # 아래 각속도 / 위 각속도(부호 포함)
    w1 = -sg
    v = w1 * np.array([-p[1], p[0]]) - w1 * ra * np.array([-q[1], q[0]])       # 위 이가 아래 이에 견주어 미끄러지는 빠르기
    tn = np.array([-n[1], n[0]])
    s = float(v @ tn)
    f = n + mu * (math.copysign(1.0, s) if abs(s) > 1e-9 else 0.0) * tn
    return f, _x(q, f), -_x(p, f)


def lower_net(t, sg, p, mu):
    """이가 1 뉴턴으로 누를 때 아래 기어에 남는 돌림힘(도는 쪽 +). 이는 굴대 구멍 길이(W0~TUBE_TOP)의 안쪽 높이에서 밀므로, 기어가 기울어 구멍 끝만 닿아도 누르는 힘의 합은 그대로"""
    f, m, _ = tooth_forces(t, sg, p, mu)
    return sg * m - mu * float(np.hypot(*f)) * R_J


def upper_need(t, sg, p, mu, F, z, slant):
    """아래 기어를 이로 F(누르는 힘)만큼 밀 때 손잡이를 높이 z 에서 밀어야 하는 힘. 잠기면 무한대(n175 의 hand_force 와 같은 셈)"""
    f, _, back = tooth_forces(t, sg, p, mu)
    h0 = t["a1"] + PHI_H
    er = np.array([math.cos(h0), math.sin(h0)])
    tg = -sg * np.array([-er[1], er[0]])
    a, b = slant[0] * DEG, slant[1] * DEG
    h = np.array([*((math.cos(a) * tg - math.sin(a) * er) * math.cos(b)), math.sin(b)])
    rod = np.array([*(-f * F), 0.0])

    def res(X):
        fh = h * X
        R = rod[:2] + fh[:2]
        m = np.cross(np.array([*p[0], Z_MESH - TUBE_TOP]), rod) + np.cross(np.array([*(er * CR), z - TUBE_TOP]), fh)
        return sg * back * F + mu * (R_J * np.hypot(*R) + max(TILT_K * np.hypot(m[0], m[1]), abs(fh[2]) * CAP_R)) - X * CR * math.cos(a) * math.cos(b)
    lo, hi = 0.0, 1e5
    if res(hi) > 0:
        return float("inf")
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if res(m) > 0 else (lo, m)
    return hi


def _cases(step=1):
    return [(t, sg, (p, n)) for t, sg, p, n in contacts()[::step]]


def _find(ok):
    lo, hi = 0.0, 3.0
    while hi - lo > 0.004:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if ok(m) else (lo, m)
    return lo


def lock_lower(dy):
    """멈춤에서 멈춤까지(72 자세와 두 끝 0.5도마다) 아래 기어가 잠기기 시작하는 마찰의 최솟값과 그 자리(도). dy = 아래 축이 위로 놀아 있는 양"""
    v = [(0.0 if abs(_x(c[2], c[3])) < 1e-6 else _find(lambda mu, c=c: lower_net(c[0], c[1], (c[2], c[3]), mu) > 0), round(float(c[0]["f1"]) / DEG, 1)) for c in contacts(72, dy)]
    return min(v)


def lock_upper():
    """손잡이를 기어 가까이·꼬치 끝에서, 곧게·네 쪽으로 15도 비스듬히 밀 때 잠기기 시작하는 마찰"""
    cs = _cases()
    return {f"손잡이 {nm} {k}": _find(lambda mu, z=z, v=v: all(math.isfinite(upper_need(t, sg, p, mu, 1.0, z, v)) for t, sg, p in cs[::2]))
            for nm, z in (("기어 가까이", Z_NEAR), ("꼬치 끝", Z_HAND)) for k, v in SLANT.items()}


def drive_need(load=1.0):
    """아래 기어 이끝에서 load 뉴턴이 막을 때 손잡이에 드는 힘(가장 나쁜 자리·쪽): {마찰: (기어 가까이, 꼬치 끝)}, 마찰 0 에서 일의 양과의 차"""
    cs = _cases()
    out = {mu: tuple(max(upper_need(t, sg, p, mu, load * (RMAX + ADD) / lower_net(t, sg, p, mu), z, SLANT["곧게"]) for t, sg, p in cs) for z in (Z_NEAR, Z_HAND)) for mu in (0.2, 0.3, 0.5)}
    e0 = max(abs(upper_need(t, sg, p, 0.0, 1.0 / lower_net(t, sg, p, 0.0), Z_HAND, SLANT["곧게"]) * CR + _x(p[0], p[1]) / _x(p[0] + (0.0, C), p[1])) for t, sg, p in cs)
    return out, float(e0)


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
gear_make = lru_cache(None)(lambda: _flat(gear_local()))
cap_make = lru_cache(None)(lambda: _flat(cap_local()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))

PARTS = [
    dict(file="191-gear.stl", label="소용돌이 기어(위아래가 같은 모양, 손잡이 구멍이 하나)", count=2, make=gear_make, pose="납작한 뒷면을 바닥에 놓고 뽑아요. 가운데의 짧은 통이 위로 와요"),
    dict(file="191-base.stl", label="받침판(굴대 통 둘 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 굴대 통이 위로 서게 뽑아요. 홈이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="191-arm.stl", label="멈춤 팔(둥근 판에 막대가 달린 부품)", count=1, make=arm_make, pose="판과 막대가 함께 바닥에 닿는 평평한 면을 아래로 놓고 뽑아요"),
    dict(file="191-bar.stl", label="빗장(문빗장처럼 가로질러 기어를 막는 작은 막대)", count=2, make=cap_make, pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(위 기어의 손잡이 구멍을 지나 뒤의 멈춤 팔까지)", at=[]),
    dict(len=SK_O, count=2, use="축 꼬치(빗장과 굴대 통 속을 지나 뒤판에)", at=[H_U, H_L]),
    dict(len=SK_P, count=len(H_P), use="받침판 귀퉁이 꼬치(받침판을 뒤판에 더 붙잡음)", at=list(H_P.values())),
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


DEPTHS = np.arange(-UP34 + 0.1, ADD + DED + 0.75, 0.1)


@lru_cache(None)
def tooth_widths():
    """이마다(1, 2, … 피치) 이끝에서 잰 깊이 DEPTHS 에서의 이 두께: 만든 기어 윤곽을 자름"""
    g, out = cut_plan(), []
    for q in range(N_T):
        x, y, tx, ty = pitch_pt((q + 1) * PITCH)
        row = []
        for h in DEPTHS:
            px, py = x + ty * (ADD - h), y - tx * (ADD - h)
            c = LineString([(px - tx * PITCH / 2, py - ty * PITCH / 2), (px + tx * PITCH / 2, py + ty * PITCH / 2)]).intersection(g)
            row.append(max([s.length for s in getattr(c, "geoms", [c])] or [0.0]))
        out.append(row)
    return np.array(out)


def tooth_coef(gear_xy, fdir):
    """기어 자리(그 기어 좌표)의 이 옆면 점 하나에 fdir(그 기어 좌표) 쪽으로 1 뉴턴이 걸릴 때 그 이의 응력(옆으로 휘는 것 + 키 방향으로 눌리는 것, 기어 두께 W1-W0, 이 하나가 다 받음)과 휨(굽힘+밀림, mm)"""
    x, y = gear_xy
    if x > 20 and abs(y) < 0.7:                           # 계단 벽: 이가 아니라 몸통이라 휘지 않음
        return 0.0, 0.0, -1
    ang = math.atan2(y, x) % TAU
    cand = []
    for f in (ang, ang + TAU if ang < 0.2 else ang):
        q = int(min(max(round(s_of(min(f, TAU)) / PITCH - 1), 0), N_T - 1))
        for k in (q - 1, q, q + 1):
            if 0 <= k < N_T:
                px, py, tx, ty = pitch_pt((k + 1) * PITCH)
                u, v = (x - px) * tx + (y - py) * ty, (x - px) * ty - (y - py) * tx
                cand.append((abs(u), k, v, u, abs(fdir[0] * tx + fdir[1] * ty), abs(fdir[0] * ty - fdir[1] * tx)))
    _, k, v, u, ft, fn = min(cand)
    h0, wd, b = ADD - v, tooth_widths()[k], W1 - W0
    best, df = 0.0, 0.0
    for h, tk in zip(DEPTHS, wd):
        if h > h0 and tk > 0.3:
            best = max(best, 6 * (ft * (h - h0) + fn * abs(u)) / (b * tk * tk) + fn / (b * tk))      # 키 방향 힘은 이 가운데에서 비껴난 만큼 더 휘게 함
            df += 0.1 * ((h - h0) ** 2 * 12 / (E_P * b * tk ** 3) + 1.2 / (E_P / 2.7 * b * tk)) * ft
    return best, df, k


E_P = 2000.0


def _loc(p, a, c):
    """세상 점 → 기어 좌표"""
    x, y = p[0] - c[0], p[1] - c[1]
    return x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)


def pair_coef(t, p, f):
    """접점 p(위 축 기준)에서 아래 기어가 f 만큼 밀릴 때 (위 이, 아래 이)의 응력 계수와 휨"""
    return tooth_coef(_loc(p, t["a1"], (0, 0)), _loc(f, t["a1"], (0, 0))), tooth_coef(_loc(p, t["a2"], (0, -C)), _loc(f, t["a2"], (0, 0)))


@lru_cache(None)
def tooth_cases():
    """접점마다 (나선 각, 쪽, 위 이 응력 계수, 아래 이 응력 계수, 휨 합, 위 축에서 힘 줄까지, 아래 축에서 힘 줄까지). 닿는 이가 둘이어도 하나가 다 받는다고 봄"""
    out = []
    for t, sg, p, n in contacts():
        (c1, d1, _), (c2, d2, _) = pair_coef(t, p, n)
        out.append((t["f1"], sg, c1, c2, d1 + d2, abs(_x(p, n)), abs(_x(p + (0.0, C), n))))
    return out


@lru_cache(None)
def inertias():
    """(위 기어와 손잡이, 아래 기어)의 축 둘레 관성(톤 제곱mm = 뉴턴 밀리미터 초제곱)과 무게(g). 속이 꽉 찬 무게"""
    q = K.to_mesh(gear_local())
    c = q.center_mass
    j = (float(q.moment_inertia[2][2]) + q.volume * (c[0] ** 2 + c[1] ** 2)) * RHO * 1e-6
    js = math.pi * K.SKEWER_D ** 2 / 4 * SK_HAN * 0.8e-3 * CR ** 2 * 1e-6
    return j + js, j, q.volume * RHO


RPS_HIT = 2.0


@lru_cache(None)
def stop_hit():
    """(1) 멈춤에 닿은 채 손잡이를 STOP_PUSH 로 밂 (2) 1초에 두 바퀴로 돌리다 갑자기 멈춤(두 기어의 운동 에너지를 팔과 기둥의 휨이 모두 받는다고 봄(센 쪽) + 손 10 뉴턴이 계속 밂).
    손 힘과 위 기어는 꼬치에서 바로 팔로 가고, 이는 아래 기어를 세우는 힘만 받음. 돌려줌 {경우: dict(팔을 미는 힘, 기둥이 받는 힘, 이가 받는 힘과 응력, 팔·원판·귀(꼬치 뒤끝)·기둥·받침판의 응력)}"""
    J1, J2, _ = inertias()
    w = TAU * RPS_HIT
    ra, rp = CR, (POST_X0 + POST_X1) / 2                  # 꼬치와 팔, 팔과 기둥이 닿는 자리(기둥은 가운데)
    h, wd = BEAM_Z1 - ARM_Z0, 2 * ra * math.sin(ARM_H * DEG)
    zc, zp = (HB0 + BEAM_Z1) / 2, (ARM_Z0 + BEAM_Z1) / 2
    ka = 3 * E_P * (h * wd ** 3 / 12) * rp / (ra ** 2 * (rp - ra) ** 2)            # 축과 기둥에 걸친 막대의 꼬치 자리 굳기
    pr = POST_X1 - POST_X0
    kp = 3 * E_P * (pr * POST_T ** 3 / 12) / (zp - Z_BASE) ** 3
    k = 1.0 / (1.0 / ka + (ra / rp) ** 2 / kp)
    ends = [c for c in tooth_cases() if (c[0] < F_LO + 3 * DEG or c[0] > F_HI - 3 * DEG) and c[4] > 0]
    es = E_P / (1 - 0.35 ** 2)
    hit_, tooth, tooth_s = 0.0, 0.0, 0.0
    for rt, end in ((kin(F_LO)["ratio"], 0), (kin(F_HI)["ratio"], 1)):
        hit_ = max(hit_, HAND + math.sqrt(2 * k * (0.5 * J1 * w * w + 0.5 * J2 * (w * rt) ** 2)))
        for c in ends:
            if (c[0] > math.pi) == bool(end):
                a = w * rt * math.sqrt(J2 / c[6] ** 2 / (c[4] + 1.0 / (math.pi / 4 * es / 2 * (W1 - W0))))
                tooth, tooth_s = max(tooth, a), max(tooth_s, a * max(c[2], c[3]))
    ring = BEAM_HW - TUBE_R

    def rows(F, th, ts):
        P, Q = F * ra / rp, F * (1 - ra / rp)             # 기둥, 굴대 통이 받는 몫
        return dict(lug=F, post=P, tooth=th, tooth_s=ts, arm=F * ra * (rp - ra) / rp / (h * wd ** 2 / 6), ring=Q / (2 * ring * h) + Q * (BEAM_HW + TUBE_R) / 2 / math.pi / (h * ring ** 2 / 6),
                    ear=F * (W0 - zc) / _w(K.SKEWER_D), pst=P * (zp - Z_BASE) / (pr * POST_T ** 2 / 6), plate=P * (zp - Z_BASE / 2) / ((POST_T + 2 * pr) * Z_BASE ** 2 / 6))
    return {"밂": rows(STOP_PUSH, 0.0, 0.0), "부딪힘": rows(hit_, tooth, tooth_s)}


@lru_cache(None)
def plate_w():
    """손잡이 구멍 양옆을 축에서 바깥으로 자른 두 금에 남은 살의 폭의 합(창과 허브 안은 뺌)"""
    g, w = teeth_plan().difference(windows()).difference(circ(TUBE_R + CLR)), 0.0
    for s in (1, -1):
        a = PHI_H + s * math.asin((K.FIT_D / 2 + 0.3) / CR)
        w += g.intersection(LineString([(0, 0), (2 * RMAX * math.cos(a), 2 * RMAX * math.sin(a))])).length
    return w


def stop_push():
    """멈춤에 닿은 채 손잡이를 기어 가까이에서 STOP_PUSH 로 밀 때, 미는 높이와 팔이 버티는 높이가 달라 위 기어를 기울이는 돌림힘과 빗장이 받는 힘.
    뒤는 멈춤 팔 원판 가장자리, 앞은 기우는 쪽(손이 미는 쪽)에서 빗장의 모서리가 받음"""
    m = STOP_PUSH * (Z_NEAR - (HB0 + BEAM_Z1) / 2)
    a = min(abs(((ARM_DIR + s * STOP_S + 90.0) + 90.0) % 180.0 - 90.0) for s in (1, -1))         # 미는 쪽과 빗장 긴 쪽(가로) 사이의 각
    a = max(a, 1.0) * DEG
    r = min(CAP_R, CAP_HW / math.sin(a)) if math.sin(a) > 0 else CAP_R
    return m, m / (BEAM_HW + r), r * math.cos(a)


def bar_force(r_front):
    """손 10 뉴턴이 기어를 가장 나쁘게 기울일 때 빗장이 받는 힘(뒤는 받침판 가장자리, 앞은 빗장의 r_front 자리)"""
    pull = HAND * (RMAX + ADD + BEAM_HW) / (BEAM_HW + r_front)
    push = HAND * (Z_HAND - (W0 + TUBE_TOP) / 2) / (BEAM_HW + r_front)
    return math.hypot(pull, push)


@lru_cache(None)
def bar_stress():
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨, 뿔에 걸리는 힘) — n157 과 같은 셈"""
    seg = circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0))
    ar, cy, _, wl, _ = section_props(seg)
    n1 = bar_force(CAP_HW)
    lever = (math.tan(CONE * DEG) * (CAP0 + CAP_T + BAR_UP - SLOT0) + cy - CAP_HW) / wl
    horn = n1 / ar + n1 * lever
    n2 = bar_force(CAP_R)
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)
    m = n2 * (CAP_R - xe)
    _, n3, x3 = stop_push()                               # 멈춤에 닿은 채 손잡이를 세게 밀 때
    n3s = n3 / ar + n3 * lever
    m3 = n3 * max(x3 - xe, 0.0)
    solid, holed = 2 * CAP_HW * CAP_T ** 2 / 6, (2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6
    return horn, max(m / solid, m * TUBE_R / (xe + TUBE_R) / holed), n1, n3s, max(m3 / solid, m3 * TUBE_R / (xe + TUBE_R) / holed)


@lru_cache(None)
def tooth_load():
    """(이가 받는 가장 큰 힘, 이 응력): 한 기어를 단단히 붙잡고 다른 기어의 테를 손 10 뉴턴으로 밀 때와 손잡이를 밀 때. 마찰 0·0.2·0.3·0.5"""
    T, out = HAND * (RMAX + ADD), (0.0, 0.0)
    for t, sg, p in _cases():
        for mu in (0.0, 0.2, 0.3, 0.5):
            # 위 기어를 밀 때(아래를 붙잡음)와 아래 기어를 되밀 때(위를 붙잡음): 미끄러지려는 쪽이 서로 반대라 이의 마찰도 반대로 걸림
            for f, m in ((lambda q: (q[0], q[2]))(tooth_forces(t, sg, p, mu)), (lambda q: (q[0], q[1]))(tooth_forces(t, sg, p, -mu))):
                a, b = pair_coef(t, p[0], f)
                F = T / max(abs(m) + float(np.hypot(*f)) * mu * R_J, 1e-6)
                out = max(out[0], F * float(np.hypot(*f))), max(out[1], F * max(a[0], b[0]))
    return out


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    f1, s1 = tooth_load()
    sh = stop_hit()
    push, crash = sh["밂"], sh["부딪힘"]
    fmax = max(f1, crash["tooth"])
    b = W1 - W0
    w_o = _w(2 * TUBE_R, K.FIT_D)
    mh, mt = max(HAND * (Z_HAND - Z_BASE), stop_push()[0]), fmax * (Z_MESH - Z_BASE)
    return [
        ("이 하나가 다 받을 때(한 기어를 붙잡고 다른 기어 테를 손으로 밂)", s1, LIM_P),
        ("1초에 두 바퀴로 돌리다 멈춤에 부딪힐 때 이", crash["tooth_s"], LIM_P),
        *[(f"{nm} {what}", q[key], lim) for nm, q in ((f"멈춤에 닿은 채 손잡이를 {STOP_PUSH:g} 뉴턴으로 밀 때", push), ("부딪힐 때", crash))
          for what, key, lim in (("멈춤 팔 막대", "arm", LIM_P), ("팔의 원판", "ring", LIM_P), ("귀(손잡이 꼬치 뒤끝)", "ear", LIM_SK), ("기둥 뿌리(층 사이)", "pst", LIM_X), ("기둥 둘레 받침판", "plate", LIM_P))],
        (f"{STOP_PUSH:g} 뉴턴으로 밀 때 굴대 통 끝 뿔(층 사이)", bar_stress()[3], LIM_X),
        (f"{STOP_PUSH:g} 뉴턴으로 밀 때 빗장 휨", bar_stress()[4], LIM_P),
        (f"{STOP_PUSH:g} 뉴턴으로 밀 때 손잡이 둘레 기어 판", stop_push()[0] / (plate_w() * b ** 2 / 6), LIM_P),
        ("굴대 통 뿌리(층 사이)", (mh + mt) / w_o, LIM_X),
        ("받침판 허리(두 굴대 통이 서로 벌어질 때)", fmax * (Z_MESH - Z_BASE / 2) / (2 * WAIST * Z_BASE ** 2 / 6) + fmax / (2 * WAIST * Z_BASE), LIM_P),
        ("받침판 판(굴대 통 둘레)", (mh + mt) / (2 * WAIST * Z_BASE ** 2 / 6), LIM_P),
        ("굴대 통 끝 빗장 홈 뿔(층 사이)", bar_stress()[0], LIM_X),
        ("빗장 휨", bar_stress()[1], LIM_P),
        ("손잡이 구멍 둘레 기어 판", HAND * (Z_HAND - Z_MESH) / (plate_w() * b ** 2 / 6), LIM_P),
        ("손잡이 구멍 벽 누름(꼬치 끝을 밀 때)", HAND / (K.SKEWER_D * b) * (1 + 6 * (Z_HAND - Z_MESH) / b), LIM_P),
        (f"{STOP_PUSH:g} 뉴턴으로 밀 때 손잡이 구멍 벽 누름", 6 * stop_push()[0] / (K.SKEWER_D * b ** 2), LIM_P),
        ("손잡이 꼬치 휨", HAND * (Z_HAND - W1) / _w(K.SKEWER_D), LIM_SK),
    ]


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
    """손 10 뉴턴(26 방향)을 손잡이 끝에(24 자세) / 두 기어의 테 어디든(12곳, 앞면) / 아래 기어를 HOLD 까지 붙잡은 채 손잡이를"""
    plan = base_plan().simplify(0.2)
    pegs = [O1, O2, *map(K.hole, H_P.values())]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이": 0.0, "기어 테": 0.0, "아래 기어를 붙잡고 손잡이": 0.0}
    rt = RMAX + ADD
    for k in range(24):
        a = k * 15 * DEG
        h = (O1[0] + CR * math.cos(a), O1[1] + CR * math.sin(a), Z_HAND)
        for dv in dirs:
            F = tuple(HAND * x for x in dv)
            out["손잡이"] = max(out["손잡이"], peg_pull_multi(plan, pegs, [(h, F)]))
            for o in (O1, O2):
                out["기어 테"] = max(out["기어 테"], peg_pull_multi(plan, pegs, [((o[0] + rt * math.cos(a), o[1] + rt * math.sin(a), W1), F)]))
            for b in (0.0, 90 * DEG, 180 * DEG, 270 * DEG):
                # 아래 기어 테를 접선으로 붙잡는 힘은 손잡이 돌림힘을 버티는 만큼(가장 큰 속도 비로)과 HOLD 가운데 작은 값
                q = min(HOLD, HAND * CR / rt * RMAX / RMIN)
                p = (O2[0] + rt * math.cos(b), O2[1] + rt * math.sin(b), W1)
                for s in (1, -1):
                    out["아래 기어를 붙잡고 손잡이"] = max(out["아래 기어를 붙잡고 손잡이"], peg_pull_multi(plan, pegs, [(h, F), (p, (-s * q * math.sin(b), s * q * math.cos(b), 0.0))]))
    key = f"멈춤에 닿은 채 손잡이를 {STOP_PUSH:g} 뉴턴으로"
    out[key] = 0.0
    for s in (1, -1):
        a = (ARM_DIR - s * STOP_S) * DEG
        out[key] = max(out[key], peg_pull_multi(plan, pegs, [((O1[0] + CR * math.cos(a), O1[1] + CR * math.sin(a), Z_NEAR), (-s * STOP_PUSH * math.sin(a), s * STOP_PUSH * math.cos(a), 0.0))]))
    return out


# ═════════════════ 손가락·끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who, tip = 1e9, "", HB0 + SK_HAN
    for t in poses(48):
        fz = _cyl(FING_D / 2, tip - FING_L, tip, *handle_xy(t), 48)
        for k, m in all_solids(t).items():
            if k == "손잡이 꼬치":
                continue
            g = float(fz.min_gap(m, 20.0))
            if g < best:
                best, who = g, k
    return best, who, tip


# ── 손가락 끼임: scratch/pinch/pinch_ref.py 를 그대로 옮김(PINCH-METHOD.txt) ──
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


def nip_bodies():
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이). 이와 벽은 만든 입체를 자른 진짜 윤곽"""
    skr, d = K.SKEWER_D / 2, {}
    for nm, kd in (("위", "u"), ("아래", "l")):
        d[f"{nm} 기어"] = (kd, cut_plan(), W1)
        d[f"{nm} 허브"] = (kd, circ(HUB_DR, n=24), TUBE_TOP)
    d["손잡이 꼬치"] = ("u", circ(skr, H_LOC, 24), HB0 + SK_HAN)
    for nm, o in (("위", O1), ("아래", O2)):
        d[f"{nm} 굴대 통 끝과 빗장"] = ("fix", unary_union([circ(TUBE_R, o, 24), affinity.translate(circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW)), *o)]), HEAD_TOP)
        d[f"{nm} 축 꼬치"] = ("fix", circ(skr, o, 24), SK_BACK + SK_O)
    d["멈춤 팔"], d["멈춤 팔 원판"] = ("arm", beam_plan(), BEAM_Z1), ("arm", beam_plan().intersection(circ(BEAM_HW)), ARM_Z1)
    d["왼쪽 기둥"], d["오른쪽 기둥"] = (("fix", p, Z_PAD) for p in post_plans())
    d["아래 기어 받침"] = ("fix", pad_plan(), Z_PAD)
    for nm, h in H_P.items():
        d[f"{nm} 짧은 꼬치"] = ("fix", circ(skr, K.hole(h), 24), SK_BACK + SK_P)
    d["받침판"] = ("fix", base_plan(), Z_BASE)
    d["바닥판"] = ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0)
    return d


def stay_shut(bod, where, n, au):
    """참고: 12 를 지날 때 한도를 넘는 뺀 자리마다, 손가락이 처음 눌릴 때(지름 16)부터 12 까지 두 면이 벌어진 각이 내내 90도 이하였나.
    돌려줌 (자리 수, 내내 90도 이하, 도중에만 넘음, 눌리기 시작할 때 이미 넘음)"""
    rims, cnt = {}, [0, 0, 0, 0]
    place = {kd: ([where(kd, k) for k in range(n)]) for kd in {v[0] for v in bod.values()}}
    A, C = {kd: np.array([v[0] for v in t], float) for kd, t in place.items()}, {kd: np.array([v[1] for v in t], float) for kd, t in place.items()}
    for a, b, _, k, j, dr, v, _ in au:
        if v <= PINCH_LIM:
            continue
        if a not in rims:
            rims[a] = rim(bod[a][1].simplify(0.01), FINE)
        (P, N, _), (ga, _, _), (gb, sb, _) = rims[a], bod[a], bod[b]
        q = k - dr * np.arange(n)
        q = q[(q >= 0) & (q < n)]
        turn = lambda xy, an: np.stack([np.cos(an) * xy[..., 0] - np.sin(an) * xy[..., 1], np.sin(an) * xy[..., 0] + np.cos(an) * xy[..., 1]], -1)   # noqa: E731
        p = turn(turn(P[j], A[ga][q]) + C[ga][q] - C[gb][q], -A[gb][q])       # 나의 좌표로 옮긴 닿은 점과 바깥쪽 방향
        m = turn(N[j], A[ga][q] - A[gb][q])
        gap = lambda d: shapely.distance(shapely.points(p + d[:, None] / 2 * m), sb) - d / 2   # noqa: E731
        free = np.nonzero(gap(np.full(len(q), FING_D)) >= 0)[0]
        e = int(free[0]) if len(free) else len(q)                             # 처음 눌리기 직전 자세까지
        if e == 0:
            continue
        p, m = p[:e], m[:e]
        lo, hi = np.full(e, 1.0), np.full(e, FING_D)
        for _ in range(14):
            d = (lo + hi) / 2
            ok = gap(d) >= 0
            lo, hi = np.where(ok, d, lo), np.where(ok, hi, d)
        c = p + lo[:, None] / 2 * m
        u = shapely.get_coordinates(shapely.shortest_line(shapely.points(c), sb))[1::2] - c
        cs = (u * m).sum(1) / np.maximum(np.linalg.norm(u, axis=1), 1e-9)
        cnt[0] += 1
        cnt[1 if cs.min() >= -1e-3 else 3 if cs[-1] < -1e-3 else 2] += 1
    return tuple(cnt)


def pinch(n=1440, step=1.0, grow=0.0, slim=False):
    """모든 짝의 끼임을 멈춤에서 멈춤까지 두 쪽으로. grow: 윤곽을 그만큼 부풀림(출력이 크거나 작게 나올 때). slim: 참고로 보는 가는 손가락(10 → 7.5 mm).
    돌려줌 (pinch_ref 의 답, 이미 덮여 뺀 자리 수, 그 가운데 12 를 지날 때 가장 큰 힘과 짝, stay_shut 의 참고 값)"""
    global FING_D
    ts, au = poses(n), []
    arm = [(ARM_DIR + arm_angle(t)) * DEG for t in ts]
    where = lambda kd, k: {"u": (ts[k]["a1"], O1), "l": (ts[k]["a2"], O2), "arm": (arm[k], O1), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
    bod = {k: (g, p.buffer(grow) if grow else p, z) for k, (g, p, z) in nip_bodies().items()}
    keep, FING_D = FING_D, 10.0 if slim else FING_D
    try:
        out = pinch_ref(bod, where, n, lambda a, b: np.full(n, CR * (F_HI - F_LO) / (n - 1)), step=step, cyclic=False, audit=au, squeeze=7.5 if slim else SQUEEZE)
    finally:
        FING_D = keep
    top = max(au, key=lambda q: q[6], default=None)
    return {k: {q: v[q] for q in ("F", "at", "pt", "ang")} | {"deg": round(ts[v["at"][0]]["f1"] / DEG, 1)} for k, v in out.items()}, len(au), (float(top[6]), f"{top[0]}~{top[1]}, 덮은 것 {'·'.join(top[2])}", round(top[7])) if top else (0.0, "", 0), stay_shut(bod, where, n, au) if not grow and not slim else None


def window_width():
    """창에 들어가는 가장 큰 동그라미의 지름"""
    from shapely.ops import polylabel
    best = 0.0
    for w in getattr(windows(), "geoms", [windows()]):
        p = polylabel(w, 0.05)
        best = max(best, 2 * p.distance(w.exterior))
    return best


# ═════════════════ 조립 길 ═════════════════
ASM = kin(6 * DEG)                                # 두 계단 벽이 거의 마주 본 자세(시작 멈춤 바로 앞)


def _hits(m, others):
    return max([hit(m, o) for o in others] or [0.0])


@lru_cache(None)
def assembly_path():
    st, mv = statics(), movers(ASM)
    out = []
    down = lambda m, oth, z0, step=1.0: max(_hits(m.translate((0.0, 0.0, z)), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["받침판"]]
    for k in ("멈춤 팔", "위 기어", "아래 기어"):
        out.append((k, down(mv[k], cur, 25.0)))
        cur.append(mv[k])
    for k in ("위 빗장", "아래 빗장"):
        out.append((f"{k}을 옆에서", max(_hits(st[k].translate((x, 0.0, 0.0)), cur) for x in np.arange(-60.0, 60.1, 0.5) if abs(x) < 59.9)))
        cur.append(st[k])
    unit = [st["뒤판"], st["바닥판"]]
    out.append(("묶음을 뒤판에", max(down(m, unit, 30.0, 2.0) for m in cur)))
    cur += unit
    for k in ("위 축 꼬치", "아래 축 꼬치", *(f"{k} 짧은 꼬치" for k in H_P)):
        out.append((k, down(st[k], cur, 40.0, 2.0)))
        cur.append(st[k])
    out.append(("손잡이 꼬치", down(mv["손잡이 꼬치"], cur, 30.0, 2.0)))
    return out


def wall_gap(shift=0):
    """조립 자세에서 아래 기어를 이 shift 개만큼 어긋나게 끼웠을 때: (이가 들어가는 자리가 있을 때 두 계단 벽 사이의 거리(mm), 없으면 None)"""
    g, w = cut_plan(), LineString([(RMIN + 1.0, -WALL_IN), (RMAX - 3.0, -WALL_IN)])
    A, a2 = _at(g, ASM["a1"], (0, 0)), ASM["a2"] + mid(round(ASM["f1"], 6)) + shift * PITCH / ASM["r2"]
    ok = [x for x in np.arange(-4.0, 4.01, 0.1) if A.intersection(_at(g, a2 + x * DEG, (0, -C))).area < 1e-4]
    if not ok:
        return None
    return min(_at(w, ASM["a1"], (0, 0)).distance(_at(w, a2 + x * DEG, (0, -C))) for x in ok), max(_at(w, ASM["a1"], (0, 0)).distance(_at(w, a2 + x * DEG, (0, -C))) for x in ok)


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


@lru_cache(None)
def hand_play():
    """아래 기어를 붙잡았을 때 손잡이가 헛도는 각(도)의 (최소, 최대)"""
    v = [free_turn(t, who=1) for t in poses(48)]
    w = [float(a - b) for a, b in v]
    return min(w), max(w)


CUT_TXT = _cut_text()
R_LO, R_HI = kin(F0)["ratio"], kin(F1)["ratio"]
PLAY_TXT = 1
UP_AXIS = O1[1] - M_Y1 * 50.0                       # 모델의 위 축 높이(2.3 단위, 이 사이트는 1 단위를 50 mm 자리에 놓음)보다 올린 양
PA_MODEL = math.degrees(math.atan((0.27 - 0.06) * PITCH / ((M_HA + M_HD) * SC)))      # 모델 이 옆면의 기울기(kit/k191.ts 의 tipEnd·rootStart)

GUIDE = dict(
    principle="두 기어는 달팽이 껍데기처럼 둘레가 점점 커지는 소용돌이 모양이에요. 큰 끝과 작은 끝이 만나는 곳에는 계단 같은 벽이 있어요. "
              "위 기어의 작은 쪽이 아래 기어의 큰 쪽과 맞물리면 아래 기어는 느리게 돌아요. 위 기어를 돌릴수록 위는 큰 쪽이, 아래는 작은 쪽이 맞물려요. 그래서 아래 기어가 점점 빨라져요. "
              f"처음에는 위 기어의 {R_LO:.1f}배 빠르기로 돌고, 끝에는 {R_HI:.1f}배 빠르기로 돌아요. "
              "맞물린 곳에서 위 축까지의 거리와 아래 축까지의 거리를 더하면 늘 같아요. 그래서 모양이 둥글지 않아도 이가 떨어지지 않아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "책상에서 해요. 받침판을 굴대 통(기어가 끼워질 굵은 기둥)이 위로 서게 눕혀요. 네모 기둥은 왼쪽 가운데에 하나 있고, 아래쪽 둥근 턱의 위 끝에 또 하나 붙어 있어요. 멈춤 팔(둥근 판에 막대가 달린 부품)을 위쪽 굴대 통에 끼워요. 둥근 판이 막대보다 솟은 면이 위로 와야 해요. 막대는 두 기둥 사이에 넣어요. 거기서 조금 흔들리면 맞아요.",
        "기어 하나를 위쪽 굴대 통에 끼워 멈춤 팔 위에 얹어요. 가운데의 짧은 통이 위를 봐야 해요. 계단 벽이 아래쪽 굴대 통을 보게 돌려 둬요.",
        "남은 기어를 아래쪽 굴대 통에 끼워요. 두 기어의 계단 벽이 서로 거의 마주 보게 맞춰요. 벽 사이가 이 하나 너비보다 넓게 벌어지면 이가 어긋난 것이니 빼서 다시 끼워요.",
        "빗장(문빗장처럼 가로질러 막는 작은 막대) 두 개를 굴대 통 끝의 홈에 옆에서 밀어 넣어요. 빗장 구멍이 굴대 통 가운데에 오게 해요.",
        f"묶음을 들어 뒤판 앞에 대요. {SK_O} mm 꼬치 2개를 빗장과 굴대 통 속으로 넣어 {H_U}·{H_L} 구멍에 꽂아요. {SK_P} mm 꼬치 {len(H_P)}개는 받침판 네 귀퉁이의 {'·'.join(H_P.values())} 구멍에 꽂아요. 꼬치가 모두 뒤판 뒤로 2 mm 나오게 밀어요. 이제 빗장도 기어도 빠지지 않아요.",
        f"{SK_HAN} mm 꼬치를 위 기어의 손잡이 구멍(테 가까이에 있는 동그란 구멍)에 넣어요. 받침판에 닿을 때까지 밀었다가 1 mm쯤 도로 빼요. 앞쪽은 손잡이가 되고, 기어 뒤로 나온 끝은 멈춤 팔을 밀어요. 덜 들어가면 멈춤 팔에 걸린 것이니 기어를 살짝 돌려 다시 넣어요. 아래 기어의 구멍은 비워 둬요.",
        "손잡이를 기어 가까이에서 두 손가락으로 쥐고 시계 방향으로 천천히 돌려요. 아래 기어가 거꾸로 돌면서 점점 빨라져요. 한 바퀴를 거의 다 돌면 손잡이 꼬치의 뒤끝이 멈춤 팔을 밀고, 팔이 기둥에 닿아 멈춰요. 그러면 반대로 돌려요. "
        f"이 사이에 틈이 있어서 손잡이는 {PLAY_TXT}도쯤 헛돌고 나서 아래 기어를 움직여요. 도는 중간에 막히면 억지로 돌리지 말고 이가 하나 어긋나지 않았는지 봐요. 맞물리는 이 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["아래 기어가 위 기어와 똑같은 빠르기로 도는 때는 언제인가요? 그때 두 기어는 어디에서 맞물려 있나요?",
         "손잡이를 반대로 돌리면 아래 기어는 점점 빨라지나요, 느려지나요? 왜 그런가요?"],
    simplify=[
        f"소용돌이의 비율은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 큰 끝은 작은 끝의 {M_RMAX / M_RMIN:.2f}배이고 이는 {N_T}개예요. 위 기어가 {round((F1 - F0) / DEG)}도 도는 것도 같아요. 두 축 사이를 구멍 간격에 맞춰 {C:.0f} mm로 했더니 크기는 이 사이트의 보통 크기의 {SC / 50:.2f}배가 되었어요.",
        f"두 축을 모델보다 {UP_AXIS:.0f} mm쯤 위로 올렸어요. 아래 기어와 바닥판 사이에 손가락이 끼지 않게 하려는 것이에요.",
        "3D 설계는 벽이 마주 보기 직전에 저절로 멈추고 되돌아가요. 손으로 돌리면 지나칠 수 있어서 멈춤 팔과 기둥 두 개를 더했어요. 두 기어를 똑같이 뽑아서 아래 기어에도 손잡이 구멍이 있지만 쓰지 않아요.",
        f"이 옆면은 모델보다 가파르게 세웠어요. 모델은 {PA_MODEL:.0f}도쯤, 여기는 {PA / DEG:.0f}도 기울어 있어요. 가파르면 이가 서로 밀어내는 힘이 작아서 덜 뻑뻑해요. 이뿌리 깊이는 모델의 {DED / (M_HD * SC):.2f}배로 얕게 해서 이가 굵어요.",
        f"이는 기어마다 {BL:.1f} mm쯤 얇게 했어요. 프린터가 이를 조금 뚱뚱하게 뽑아도 끼지 않고 돌게 하려는 것이에요. 그 대신 손잡이가 {PLAY_TXT}도쯤 헛돌아요.",
        f"벽 둘레의 이 네 개는 모양을 조금 바꿨어요. 벽 바로 옆 이는 키를 1 mm에서 2 mm쯤 낮추고 그 옆의 이는 {UP2:g} mm와 {UP34:g} mm 높였어요. 벽 너머의 이끼리 부딪히지 않게 하려는 것이에요. 이끝 모서리도 둥글렸어요.",
        "3D 설계에는 손잡이가 없어요. 여기서는 위 기어에 꼬치를 꽂아 손잡이로 써요. 기어에 뚫린 창은 가볍게 하려고 더한 것이에요.",
    ],
    note="네 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "이와 굴대 통과 멈춤 팔에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "이가 뚱뚱하게 뽑히면 맞물림이 뻑뻑해요. 그때는 이 옆면을 사포로 살짝 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def extent():
    bs = [m.bounding_box() for t in poses(36) for m in (_place(gear_local(), t["a1"], O1), _place(gear_local(), t["a2"], O2))] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def _walls():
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


def solid_pitch_error():
    """만든 기어 입체를 자른 윤곽에서 이를 세고, 이 가운데마다 피치 곡선 반지름과의 차를 잼: (이 수, 큰 끝과 작은 끝 이끝 반지름의 비, 이 가운데 자리의 가장 큰 어긋남 mm)"""
    g = cut_plan()
    ring = LineString(_spiral(0.004, TAU - 0.004, -0.6, 4000)).intersection(g)
    seg = sorted((s for s in getattr(ring, "geoms", [ring]) if s.length > 0.8), key=lambda s: s_at(s.centroid))
    err = max(abs(s_at(s.interpolate(0.5, normalized=True)) - (k + 1) * PITCH) for k, s in enumerate(seg[:-1]))
    return len(seg), err


def s_at(p):
    return s_of(math.atan2(p.y, p.x) % TAU)


PIN = tuple(f"pinch(720, grow={g})" for g in (0.0, 0.3, -0.3)) + ("pinch(720, slim=True)",)
MESH = tuple(f"mesh_at({i})" for i in range(9)) + ("mesh_at(0, 0.3)", "mesh_at(7, 0.3)", "mesh_at(3, 0.3)")
LOW = {"제자리": "lock_lower(0.0)", "축이 벌어졌을 때": "lock_lower(-2 * CLR)", "축이 가까워졌을 때": "lock_lower(2 * CLR)"}
WORK = ((PIN[0], "wall_gap(0)"), (PIN[1], "wall_gap(1)"), (PIN[2], "wall_gap(-1)"), (PIN[3], "finger_scan()", "assembly_path()"), (*MESH, "hand_play()", "rates()", "wrong_tooth(1)", "wrong_tooth(-1)"),
        (*LOW.values(), "lock_upper()", "drive_need()", "overlaps()", "tilt_gaps()", "hold_front()", "anchor_pull()", "stress_rows()", "tooth_load()", "stop_hit()"))


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n168·n171 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    procs = [subprocess.Popen([sys.executable, os.path.abspath(__file__), "--job", *js], stdout=subprocess.PIPE, env=env) for js in WORK]
    raw = [q.communicate()[0] for q in procs]
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {k: v for b in raw for k, v in pickle.loads(b).items()}


def check():
    rows, job = [], run_jobs()
    lo_x, hi_x, lo_y, hi_y = extent()
    holes = (H_U, H_L)
    ok = all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP + FING_D and abs(O1[1] - O2[1] - C) < 1e-9
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안, 바닥판과 아래 기어 사이에 손가락이 들어갈 틈", ok,
                      f"축 {H_U}·{H_L}, 두 축 사이 {C:g} mm(배율 {SC / 50:.3f}). 한 바퀴 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    nt, perr = solid_pitch_error()
    v0, v1, dif, bad = job["rates()"]
    ends = kin(F0), kin(F1)
    ok = nt == N_T and perr < 0.1 and abs(RMAX / RMIN - 1.48) < 1e-9 and abs(ends[0]["ratio"] - 0.68) < 0.01 and abs(ends[1]["ratio"] - 1.47) < 0.02 and dif < 0.12 and bad == 0 and abs((F1 - F0) / DEG - 354.27) < 0.01 and F_LO < F0 and F_HI > F1
    rows.append(K.row("원본과 같은 모양과 움직임: 나선 비 1.48, 이 35개, 위 기어 354도에 아래 기어가 점점 빨라짐", ok,
                      f"작은 끝 반지름 {RMIN:.2f}, 큰 끝 {RMAX:.2f}, 두 반지름의 합은 늘 {C:g} mm. 만든 입체를 잘라 센 이 {nt}개, 이 자리(피치 곡선 0.6 mm 안쪽)의 어긋남 최대 {perr:.3f} mm. "
                      f"빠르기 비(아래 나누기 위) {ends[0]['ratio']:.3f}에서 {ends[1]['ratio']:.3f}(설계표 0.68~1.48). 만든 윤곽이 닿은 점마다 법선으로 셈한 비와 식의 차는 양 끝 6도 밖에서 최대 {dif:.3f}, 거꾸로 미는 접점 {bad}곳"))
    vo, wo, no = job["overlaps()"]
    rows.append(K.row("실제 입체끼리 겹침 0(멈춤에서 멈춤까지)", vo <= TOL_V, f"{no}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm {('(' + wo + ')') if vo > 1e-6 else ''}"))
    mt = [job[q] for q in MESH]
    half = PITCH / RMAX / DEG / 2
    rows.append(K.row(f"축이 {PLAY:g} mm 까지 어느 쪽으로 놀아도(아홉 자리) 이가 끼지 않고, 헛도는 각이 이 반 개({half:.1f}도)보다 작아 건너뛰지 않음", min(v[0] for v in mt[:9]) > 0.3 and max(v[1] for v in mt[:9]) < half and mt[9][3] == 0 and mt[10][3] == 0,
                      f"아래 기어가 이 사이에서 노는 각: 제자리 {mt[0][0]:.2f}~{mt[0][1]:.2f}도, 아홉 자리 통틀어 {min(v[0] for v in mt[:9]):.2f}~{max(v[1] for v in mt[:9]):.2f}도. 자리마다 144자세와 두 끝 24도 안 0.5도마다. "
                      f"이가 하나마다 0.3 mm 통통하게 뽑혀도 제자리 {mt[9][0]:.2f}도, 축이 벌어진 쪽 {mt[10][0]:.2f}도 남음(축이 {PLAY:g} mm 가까워지기까지 하면 {mt[11][3]}자세에서 낌: 이때는 기어가 굴대 틈만큼 물러나야 돎)"))
    p0, p1 = job["hand_play()"]
    rows.append(K.row("헛도는 양을 입체로 재서 학생 글에 적음", abs((p0 + p1) / 2 - PLAY_TXT) < 1.0 and f"{PLAY_TXT}도쯤" in GUIDE["steps"][7], f"아래 기어를 붙잡으면 손잡이가 {p0:.1f}~{p1:.1f}도 헛돎(만든 윤곽을 돌려 잼). 굴대 틈은 한쪽 {CLR:g} mm"))
    (tg, tw, ta), room = job["tilt_gaps()"]
    rows.append(K.row("기어와 멈춤 팔을 실제로 기울여도 이웃에 안 닿고 이가 안 낌", tg >= 0.3 and room > 0,
                      f"위 기어 {disc_tilt() / DEG:.2f}, 아래 기어 {disc_tilt('아래') / DEG:.2f}, 멈춤 팔 {ARM_TILT / DEG:.2f}도까지 기욺. 여덟 방향, 여덟 자세에서 가장 가까운 짝 {tw} {tg:.2f} mm({ta:.0f}도). 두 기어를 서로 다른 네 방향으로 기울인 열여섯 가지에서도 아래 기어가 겹침 없이 노는 각이 {room:.2f}도 넘게 남음"))
    fr, d1, d2, d3, fu, fl = job["hold_front()"]
    rows.append(K.row("기어가 앞으로 안 빠짐(멈춤 팔은 기어 뒤에 갇힘): 모양이 막음(입체를 움직여 봄)", fr <= TOL_V and min(d1, d2, d3) > 0.3,
                      f"앞으로 노는 거리 위 기어 {fu:.2f}, 아래 기어 {fl:.2f} mm(그때 겹침 {fr:.4f}). 더 가면 기어는 빗장에 {d1:.1f}, 빗장은 굴대 통의 비탈 홈에 {d2:.2f}, 옆으로 가면 축 꼬치에 {d3:.1f} 세제곱 mm 넘게 걸림"))
    st_ok = [hit(arm_solid(s * SWING), base_asm()) <= TOL_V and hit(arm_solid(s * (SWING + 0.6)), base_asm()) > 0.3 for s in (1, -1)]
    ends_ = [(movers(kin(f)), s) for f, s in ((F_LO, -1), (F_HI, 1))]
    lug_ok = [hit(_sk(*handle_xy(dict(a1=kin(f)["a1"] - d * DEG)), HB0, HB0 + SK_HAN), arm_solid(s * SWING)) for f, s, d in ((F_LO, 1, -0.6), (F_HI, -1, 0.6))]
    zl = BEAM_Z1 - HB0 - max(DISC_FWD["위"] - (ARM_Z0 - Z_BASE), 0.0) - CR * disc_tilt()
    rows.append(K.row("멈춤: 위 기어를 뚫고 나온 손잡이 꼬치가 멈춤 팔을 밀고 팔이 받침판 기둥에 닿아, 벽이 엇갈리기 전에 양 끝에서 멈춤", all(st_ok) and min(lug_ok) > 0.05 and F_LO < F0 and F_HI > F1 and zl > 1.0 and all(hit(d["손잡이 꼬치"], d["멈춤 팔"]) <= TOL_V for d, _ in ends_),
                      f"위 기어가 {F_LO / DEG:.1f}도에서 {F_HI / DEG:.1f}도까지만 감(두 벽이 마주 보는 곳이 0도와 360도, 원본은 {F0 / DEG:.1f}~{F1 / DEG:.1f}도). 팔은 양쪽으로 {SWING:.1f}도 흔들림. 위 기어가 0.6도 더 가려 하면 꼬치가 팔과 {min(lug_ok):.1f} 세제곱 mm 넘게 걸림. "
                      f"꼬치와 팔이 앞뒤로 겹치는 높이 {BEAM_Z1 - HB0:.1f} mm(기어가 밀리고 기울어도 {zl:.1f}). 꼬치와 기둥을 바로 부딪히게 하면 둘의 폭이 5도 안에 들어가야 해서, 사이에 흔들리는 팔을 둠"))
    lk = {f"아래 기어 {k}": job[q] for k, q in LOW.items()}
    lu = job["lock_upper()"]
    rows.append(K.row(f"안 끼임: 멈춤에서 멈춤까지 잠기기 시작하는 마찰 계수 {SIDE_NEED:g} 이상", min(v[0] for v in lk.values()) >= SIDE_NEED and min(lu.values()) >= SIDE_NEED,
                      ", ".join(f"{k} {v[0]:.2f}({v[1]:.0f}도)" for k, v in lk.items()) + ", " + ", ".join(f"{k} {v:.2f}" for k, v in lu.items()) + ". 72자세와 두 끝 24도 안 0.5도마다. 이·굴대·빗장에 같은 마찰, 닿는 이마다 그 이 하나가 다 받는다고 봄"))
    dn, e0 = job["drive_need()"]
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감(아래 기어 이끝에 1 뉴턴 짐): 기어 가까이 쥐면 1.5배, 꼬치 끝만 밀어도 1.1배 넘게 남음", all(a * 1.5 <= HAND and b * 1.1 <= HAND for a, b in dn.values()) and "기어 가까이" in GUIDE["steps"][7] and e0 < 1e-5,
                      "기어 가까이·꼬치 끝에서 드는 힘: " + ", ".join(f"마찰 {mu} 에서 {a:.1f}·{b:.1f} 뉴턴" for mu, (a, b) in dn.items()) + ". 꼬치 끝을 밀면 기어가 기울어 더 뻑뻑하므로 학생 글에 기어 가까이 쥐라고 적음" + f". 마찰 0 일 때 일의 양과 어긋나는 값 {e0:.6f}"))
    sh = job["stop_hit()"]
    j1, j2, wt_ = inertias()
    st, tl_ = job["stress_rows()"], job["tooth_load()"]
    rows.append(K.row(f"부러지지 않음, 멈춤에 닿은 채 손잡이를 {STOP_PUSH:g} 뉴턴으로 밀어도(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in st),
                      f"경우: 한 기어를 단단히 붙잡고 다른 기어의 테나 손잡이를 손 10 뉴턴으로 억지로 밂(이에 걸리는 힘 {tl_[0]:.0f} 뉴턴). 1초에 두 바퀴로 돌리다 멈춤에 부딪힘(기어 하나 {wt_:.0f} 그램, 꼬치가 팔을 미는 힘 {sh['부딪힘']['lug']:.0f} 뉴턴, 기둥 {sh['부딪힘']['post']:.0f} 뉴턴, 이 {sh['부딪힘']['tooth']:.0f} 뉴턴). 멈춤에 닿은 채 손잡이를 기어 가까이에서 {STOP_PUSH:g} 뉴턴으로 밂(팔이 {STOP_PUSH:g}, 기둥이 {sh['밂']['post']:.0f} 뉴턴을 받고 이에는 안 걸림. 대나무 꼬치 자신은 {LIM_SK * _w(K.SKEWER_D) / (Z_NEAR - W1):.0f} 뉴턴에서 휨 한도). " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in st)))
    ap_ = job["anchor_pull()"]
    rows.append(K.row(f"받침판 꼬치({'·'.join((*holes, *H_P.values()))})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      "받침판 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향·24자세, 손잡이 높이 {Z_HAND:.1f} mm"))
    fd, fw, ftip = job["finger_scan()"]
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상, 창에는 손가락이 안 들어감",
                      CR >= 18 and W1 - W0 >= 8 and ftip <= TIP and fd >= FING_NEED and window_width() < 12.0,
                      f"축에서 {CR:.1f}, 물림 {W1 - W0:.1f}, 꼬치 끝 {ftip:.1f}, 한 바퀴 가장 가까운 것 {fw} {fd:.1f} mm, 창에 들어가는 가장 큰 동그라미 지름 {window_width():.1f}"))
    pn = [job[q] for q in PIN]
    big = lambda o: max(((v["F"], k, v) for k, v in o.items()), key=lambda q: q[0])   # noqa: E731
    tell = lambda o: (lambda q: f"가장 센 짝 {q[1][0]}~{q[1][1]} {q[0]:.1f} 뉴턴({q[2]['deg']:.0f}도, 자리 {q[2]['pt'][0]:.0f}, {q[2]['pt'][1]:.0f}, 두 면이 벌어진 각 {q[2]['ang']:.0f}도)")(big(o))   # noqa: E731
    rows.append(K.row(f"손가락 끼임: 지름 16 손가락을 12 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래(모든 짝, 멈춤에서 멈춤까지 두 쪽, 부품이 둘레로 0.3 mm 크거나 작게 뽑혀도)", all(v["F"] <= PINCH_LIM for q in pn[:3] for v in q[0].values()),
                      tell(pn[0][0]) + ". 다음: " + ", ".join(f"{a}~{b} {v['F']:.0f}" for (a, b), v in sorted(pn[0][0].items(), key=lambda q: -q[1]["F"])[1:6]) + f". 0.3 mm 크면 {tell(pn[1][0])}, 작으면 {tell(pn[2][0])}. "
                      f"이미 다른 몸에 덮여 그 짝에서만 센 자리 {pn[0][1]}곳, 그 가운데 가장 큰 값 {pn[0][2][0]:.0f} 뉴턴({pn[0][2][1]}, {pn[0][2][2]}도). 90도 넘게 벌어진 자리는 밀려남. 위 기어 {360 * (F_HI - F_LO) / TAU / 719:.2f}도·1 mm 간격, 센 자리는 0.1 mm 로 다시. "
                      f"참고(판정에 안 넣음): 지름 10 손가락을 7.5 까지 누르면 {tell(pn[3][0])}. 뺀 자리 가운데 한도를 넘는 {pn[0][3][0]}곳은 눌리기 시작부터 12 까지 두 면이 벌어진 각이 내내 90도 이하 {pn[0][3][1]}곳, 도중에 넘음 {pn[0][3][2]}곳, 처음부터 넘음 {pn[0][3][3]}곳"))
    ap, g0, g1, g2 = job["assembly_path()"], job["wall_gap(0)"], job["wall_gap(1)"], job["wall_gap(-1)"]
    w1, w2 = job["wrong_tooth(1)"], job["wrong_tooth(-1)"]
    w = max(v for _, v in ap)
    far_ = lambda q: q is None or abs((q[0] + q[1]) - (g0[0] + g0[1])) / 2 > 3.0   # noqa: E731
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음, 이가 하나 어긋나면 벽 틈으로 보이고 돌리는 도중에 막힘(부러지지 않음)", w <= TOL_V and g0 is not None and far_(g1) and far_(g2) and w1[0] > 0 and w2[0] > 0, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm. 두 벽 사이는 바르게 끼우면 {g0[0]:.1f}~{g0[1]:.1f} mm, 이가 하나 어긋나면 "
                      + "·".join("안 들어감" if q is None else f"{q[0]:.1f}~{q[1]:.1f}" for q in (g1, g2)) + "; " + ", ".join(f"{nm} 어긋나면 144자세 가운데 {v[0]}자세에서 이가 겹쳐 {v[1]}도에서 막힘" for nm, v in (("앞으로", w1), ("뒤로", w2))) + ". 막힌 채 손 10 뉴턴으로 밀 때의 이 응력은 「부러지지 않음」의 붙잡은 경우와 같음"))
    wl = _walls()
    wd = tooth_widths()
    wd = np.where(wd > 1e-6, wd, 99.0)
    tw_, tip = float(wd[:, DEPTHS >= ADD - 1e-9].min()), min(float(r[DEPTHS >= DEPTHS[np.argmax(r < 90)] + 0.25].min()) for r in wd)      # 이끝은 이마다 제 꼭대기에서 0.3 아래
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 기어 이도 피치 곡선에서 이뿌리까지 {K.MIN_WALL:g} mm 이상, 이끝(꼭대기에서 0.3 아래) 1.2 mm 이상", min(wl.values()) >= K.MIN_WALL and tw_ >= K.MIN_WALL and tip >= 1.2,
                      ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90) + f", 기어 이 서른다섯 개의 가장 잘록한 곳 {tw_:.2f}, 이끝 {tip:.2f}"))
    ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and SK_BACK + SK_O - (CAP0 + CAP_T) >= 1.0 and SK_BACK + SK_P >= Z_BASE and RINGS == {2: 0, 4: 0}
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 축 꼬치가 빗장 앞으로 1 mm 넘게 나옴", ok, f"{CUT_TXT}. 축 꼬치 끝 {SK_BACK + SK_O:.1f}, 빗장 앞면 {CAP0 + CAP_T:.1f}, 손잡이 끝 {HB0 + SK_HAN:.1f}. 멈춤 고리는 쓰지 않음"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = {int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)}
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q['count'] == len(q['at']) for q in SKEWERS if q['at']) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][5] for h in (*holes, *H_P.values()))
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
SKC, RGC, HORN = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b"), ("#fdba74", "#b45309")
COL = {"멈춤 팔": ("#a7f3d0", "#047857"), "받침판": ("#fde3c4", "#b45309"), "위 기어": ("#fbbf24", "#92400e"), "아래 기어": ("#93c5fd", "#1e40af"), "위 빗장": RGC, "아래 빗장": RGC}


def front_proj(m):
    """앞에서 본 모양(뚫린 창은 비움)"""
    return K.D.man_plan(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def horn_fronts(o):
    """앞에서 본 굴대 통 끝의 두 뿔"""
    y = SLOT_HW - (HEAD_TOP - SLOT1) / math.tan(CONE * DEG)
    return [circ(TUBE_R, o).intersection(box(o[0] - 20, o[1] + a, o[0] + 20, o[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


def _paint(f, d, t, proj, op=0.95):
    for k in ("받침판", "멈춤 팔", "위 기어", "아래 기어", "위 빗장", "아래 빗장", "위 축 꼬치", "아래 축 꼬치", *(f"{k} 짧은 꼬치" for k in H_P), "손잡이 꼬치"):
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, op)
        if proj is front_proj and k in ("위 기어", "아래 기어"):
            f.path(_at(circ(HUB_DR), 0.0, O1 if k[0] == "위" else O2), "none", COL[k][1], 0.8, 0.9)
        if proj is front_proj and k == "받침판":
            for g in (*post_plans(), pad_plan()):
                f.path(g, *HORN, 0.9, op)
        if proj is front_proj and "빗장" in k:
            for g in horn_fronts(O1 if k[0] == "위" else O2):
                f.path(g, *HORN, 0.9, op)


def draw_graph(f, x0, y0, w, h):
    """위 기어가 한 바퀴 도는 동안 아래 기어가 몇 배 빠른가(화면 자리는 그림 점)"""
    lo, hi = 0.4, 1.8
    uy = lambda v: y0 + h * (1.0 - (v - lo) / (hi - lo))   # noqa: E731
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="white" stroke="#9ca3af"/>')
    for v, tx in ((0.5, "0.5배"), (1.0, "1배"), (1.5, "1.5배")):
        f.raw(f'<line x1="{x0}" y1="{uy(v):.2f}" x2="{x0 + w}" y2="{uy(v):.2f}" stroke="{"#94a3b8" if v == 1.0 else "#e5e7eb"}"/>')
        f.raw(f'<text x="{x0 - 6}" y="{uy(v) + 4:.2f}" font-size="11" fill="#334155" text-anchor="end">{tx}</text>')
    pts = " ".join(f"{x0 + w * i / 80:.2f},{uy(kin(F0 + (F1 - F0) * i / 80)['ratio']):.2f}" for i in range(81))
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#2563eb" stroke-width="3"/>')
    for tx, u in (("시작", 0.0), ("반 바퀴", 0.5), ("한 바퀴", 1.0)):
        f.raw(f'<text x="{x0 + w * u:.2f}" y="{y0 + h + 15}" font-size="11" fill="#334155" text-anchor="middle">{tx}</text>')
    f.raw(f'<text x="{x0}" y="{y0 - 9}" font-size="13" font-weight="bold" fill="#16202e">아래 기어가 위 기어보다 몇 배 빠른가</text>')


DRAW = kin(110 * DEG)


def draw_assembly():
    f = K.Fig(1200, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 손잡이를 3분의 1바퀴쯤 돌린 모습이에요", "s", "start", px=True)
    f.at(372, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = DRAW
    d = all_solids(t)
    _paint(f, d, t, front_proj)
    hx, hy = handle_xy(t)
    f.label(hx, hy, -50, 168, "손잡이 꼬치", "end")
    f.label(O1[0] + 22, O1[1] + 16, 60, 168, "위 기어(손으로 돌려요)", "start")
    f.label(O1[0] + 6, O1[1], 60, 140, f"빗장과 축 꼬치({H_U})", "start")
    px, py = post_plans()[1].centroid.coords[0]
    f.label(px, py, -50, 104, "기둥(여기 닿으면 멈춰요)", "end")
    f.label(O2[0] + 6, O2[1], 60, 80, f"빗장과 축 꼬치({H_L})", "start")
    a_ = (ARM_DIR + arm_angle(t)) * DEG
    f.path(_at(arm_plan(), a_, O1), "none", COL["멈춤 팔"][1], 1.3, 1.0)
    f.label(O1[0] + 37 * math.cos(a_), O1[1] + 37 * math.sin(a_), 60, 100, "멈춤 팔(기어 뒤에 숨음)", "start")
    f.label(*K.hole("N15"), 60, 154, f"짧은 꼬치({'·'.join(H_P.values())})", "start")
    f.label(O2[0] + 16, O2[1] - 26, 60, 36, "아래 기어(따라 돌아요)", "start")
    wl = lambda a, o: (o[0] + 30 * math.cos(a), o[1] + 30 * math.sin(a))   # noqa: E731
    f.label(*wl(t["a1"], O1), -50, 140, "위 기어의 계단 벽", "end")
    f.label(*wl(t["a2"], O2), -50, 40, "아래 기어의 계단 벽", "end")
    f.arc_arrow(O1[0], O1[1], 42, 120, 60)
    f.arc_arrow(O2[0], O2[1], 42, 240, 300)
    f.text(790, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(806, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, t, side_proj, 0.8)
    f.label(44, hy, 56, hy + 14, "손잡이", "start")
    f.label(12, O1[1] - 22, 34, 118, "위 기어", "start")
    f.label(12, O2[1] - 20, 34, 36, "아래 기어", "start")
    f.label(3, O2[1] + 26, 34, 104, "받침판", "start")
    draw_graph(f, 975, 330, 190, 150)
    K.notes(f, 690, [f"● 손잡이를 시계 방향으로 한 바퀴 돌리는 동안 아래 기어는 {R_LO:.2f}배에서 {R_HI:.2f}배까지 점점 빨라져요. 멈춤 팔이 기둥에 닿으면 반대로 돌려요.",
                     "● 뒤에서 앞으로: 받침판, 멈춤 팔, 기어 둘, 빗장, 손잡이. 빗장은 축 꼬치가 지나가서 옆으로 빠지지 않아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1200, 640)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 3.0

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

    put(gear_make(), 190, 270, "소용돌이 기어", [f"작은 끝 반지름 {RMIN:.1f}, 큰 끝 반지름 {RMAX:.1f}(이 가운데까지)", f"이 {N_T}개, 두께 {W1 - W0:.1f}, 손잡이 구멍은 축에서 {CR:.1f}"])
    put(base_make(), 510, 285, "받침판", [f"굴대 통 지름 {2 * TUBE_R:g}, 두 통 사이 {C:g}", "통 끝의 홈에 빗장이 들어가요"])
    put(arm_make(), 820, 270, "멈춤 팔", [f"구멍 지름 {2 * TUBE_R + 0.5:.1f}, 두께 {ARM_Z1 - ARM_Z0:.1f}", "위 기어 뒤에 하나만 끼워요"])
    put(cap_make(), 1070, 270, "빗장", [f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}"])
    K.notes(g, 590, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    a, z = ASM, DRAW
    da, dz = ({k: front_proj(m) for k, m in all_solids(t).items()} for t in (a, z))
    T = GUIDE["steps"]
    tubes = [circ(TUBE_R, O1), circ(TUBE_R, O2)]
    bars = [da["위 빗장"], da["아래 빗장"]] + horn_fronts(O1) + horn_fronts(O2)
    pads = [*post_plans(), pad_plan()]
    o2 = [da["받침판"], *pads, tubes[1], da["멈춤 팔"], tubes[0]]
    o3 = o2 + [da["위 기어"]]
    o4 = o3 + [da["아래 기어"]]
    o5 = o4 + bars
    short = [da[f"{k} 짧은 꼬치"] for k in H_P]
    z6 = [dz["받침판"], dz["위 기어"], dz["아래 기어"], *short] + bars
    desk = [(-34, 172, "책상에서")]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[da["멈춤 팔"], tubes[0]], old=[da["받침판"], tubes[1], *pads], text=desk),
        dict(cap=T[2], new=[da["위 기어"], tubes[0]], old=o2, text=desk),
        dict(cap=T[3], new=[da["아래 기어"], tubes[1]], old=o3, text=desk),
        dict(cap=T[4], new=bars, old=o4, arrows=[(o[0] + 36, o[1], o[0] + 15, o[1]) for o in (O1, O2)], text=desk),
        dict(cap=T[5], old=o5, sk=[H_U, H_L, *H_P.values()],
             stack=[("뒤판", 6.0, "board"), ("받침판", Z_BASE, "old"), ("멈춤 팔", W0 - Z_BASE, "old"), ("기어", TUBE_TOP - W0, "old"), ("틈", CAP0 - TUBE_TOP, "gap"), ("빗장", CAP_T, "new")],
             stack_title="위 축 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[6], new=[da["손잡이 꼬치"]], old=o5, sk_old=[H_U, H_L, *H_P.values()],
             stack=[("뒤끝", W0 - HB0, "gap"), ("기어 속", W1 - W0, "old"), ("손잡이", HB0 + SK_HAN - W1, "gap")], stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[7], new=[dz["손잡이 꼬치"]], old=z6, sk_old=[H_U, H_L], spin=[(O1[0], O1[1], 43, 130, 50), (O2[0], O2[1], 43, 230, 310)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("F", "P"), rows=(2, 17), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "2~5단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(ASM), statics()
    pr = lambda f_, m: dict(kind="print", file=f"191-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), pr("arm", mv["멈춤 팔"])]),
        dict(text=T[2], add=[pr("gear", mv["위 기어"])]),
        dict(text=T[3], add=[pr("gear", mv["아래 기어"])]),
        dict(text=T[4], add=[pr("bar", st["위 빗장"]), pr("bar", st["아래 빗장"])]),
        dict(text=T[5], add=[dict(kind="skewer", len=n, at=h, solid=st[k]) for n, h, k in ((SK_O, H_U, "위 축 꼬치"), (SK_O, H_L, "아래 축 꼬치"), *((SK_P, h, f"{k} 짧은 꼬치") for k, h in H_P.items()))]),
        dict(text=T[6], add=[dict(kind="skewer", len=SK_HAN, at="손잡이", solid=mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps({j: eval(j) for j in sys.argv[2:]}))
