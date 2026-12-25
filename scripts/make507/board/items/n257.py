# 257 둥근 홈 풀리 — 출력 부품 세 가지와 대나무 꼬치, 오링(단면이 둥근 고무 고리) 하나로 만들기.
# 원본: src/mm507/models/m257.ts, 치수 kit/k257.ts(K257), 설계표 docs/mm507-sheets/257.md. 원문: A concave-grooved pulley for a round band.
# 요점: 둥근 홈이 둥근 줄을 감싸 옆으로 벗어나지 않게 함. 도는 동안 줄을 손끝으로 옆으로 밀어도 홈의 벽을 타고 되돌아오는 것을 봄.
# 255(턱이 납작한 띠를 막음)·256(볼록한 둘레가 납작한 띠를 가운데로 부름)과 다른 점: 줄도 홈도 둥글어, 줄이 홈의 벽에 닿으면 당김이 줄을 홈 바닥으로 끌어내림.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 0). 부품은 제 축이 원점, z 는 조립 좌표로 만들고 출력 자세로 돌림.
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
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 257
NAME = "둥근 홈 풀리"
MODEL = "m257"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k257.ts K257) ═════════════════
M_C, M_PB, M_PD, M_RB, M_RD, M_G, M_ROPE, M_W = 1.30, 0.612, 0.292, 0.62, 0.30, 0.093, 0.085, 0.33      # 축 사이, 줄 가운데가 지나는 반지름 둘, 두 풀리의 바깥 반지름, 홈의 반지름, 줄의 반지름, 테의 폭
RATIO0 = M_PD / M_PB                                  # 0.477
SC = 57.5                                             # mm / 단위

# ═════════════════ 치수 ═════════════════
C = M_C * SC                                          # 두 축 사이
BAND_D = (1.5, 2.5)                                   # 오링(단면이 둥근 고무 고리)의 굵기(범위): 흔한 규격 1.5, 1.78, 2, 2.4, 2.5 가 다 들어감
BD = 2.0                                              # 그림과 입체에 쓰는 가운데 값
RUB, RDB = M_PB * SC, M_PD * SC                       # 가운데 굵기의 줄 가운데가 지나는 반지름
GU, GD = RUB - BD / 2, RDB - BD / 2                   # 두 풀리의 홈 바닥
RG, DEP, HW = 2.2, 3.2, 6.15                          # 홈 바닥의 둥근 반지름, 홈의 깊이, 홈 가운데에서 테의 옆면까지
LAND = HW - (RG * math.sqrt(2) - RG + DEP)            # 홈 옆에 남은 턱의 끝 너비(가장 얇은 데)
RB, RD = GU + DEP, GD + DEP                           # 두 풀리의 테 끝
RATIO = RDB / RUB
CLR, AX = 0.2, 0.3                                    # 구멍 틈(한쪽), 앞뒤 틈
YL = 60.85                                            # 작은 풀리 축의 높이
OU = (0.0, YL + C)                                    # 큰 풀리 축
BAND_ID, ID_TOL = (86.0, 89.5), 0.8                   # 오링의 안지름(범위: 규격 86, 87, 88, 88.6, 89, 89.5 가 다 들어감)과 만들 때의 오차
BAND_NAT = (math.pi * (BAND_ID[0] - ID_TOL + BAND_D[0]), math.pi * (BAND_ID[1] + ID_TOL + BAND_D[1]))      # 오링 한 바퀴의 둘레(굵기 가운데에서 잰 것). 굵기와 안지름의 끝을 서로 어긋나게 짝지은 것까지
Z_BASE = 5.0
ZM = 25.05                                            # 두 홈의 가운데(줄이 도는 높이)
ZU0, ZU1 = ZD0, ZD1 = ZM - HW, ZM + HW               # 두 풀리 테의 뒷면 18.9, 앞면 31.2
SKR = K.SKEWER_D / 2
SKR0 = K.SKEWER_REF / 2                               # 형상은 기준 꼬치로 하나만(꼭 맞는 구멍만 꼬치에 맞춤)
# 두 기둥의 뿌리: 굵은 곳 pr, 가로 꼬치가 걸리는 홈 pg, 꼬치가 축에서 비켜난 거리 rho, 낮은 턱 rr. 큰 풀리 기둥이 더 굵어 작은 풀리가 거기에 안 끼워짐
# 작은 풀리 기둥
B0, B1, B2 = 5.7, 4.8, 1.3                            # 기둥의 속 구멍: 뿌리, 몸통, 가는 끝
RD_Z = dict(pr=11.1, pg=10.0, rho=12.8, rr=14.0, ring=6.1, back=6.4, g0=8.6, sk=11.8, g1=12.85, lip=18.6, fa=2.2, fb=2.3, rf=3.7)      # 높이: 낮은 턱, 풀리 뒷면, 홈 바닥 시작, 꼬치, 비탈 시작, 굵은 곳의 끝
PO, PN, Z_NECK, ZP = 8.0, 3.3, 32.3, 39.1             # 기둥 몸통, 가는 끝, 가늘어지기 시작하는 높이, 끝
# 큰 풀리 기둥
RU_Z = dict(pr=11.5, pg=10.0, rho=12.8, rr=14.6, ring=6.3, back=6.6, g0=11.9, sk=15.1, g1=16.15, lip=19.7, fa=2.2, fb=2.6, rf=3.2)
ZB_D, ZB_U = 21.0, 20.0                                           # 두 기둥의 굵은 속 구멍이 다 가늘어지는 높이와 가늘어지기 시작하는 높이
PNU, ZPU = 3.8, 28.8                                  # 가는 목(줄이 당기는 힘을 여기서 받아 마찰의 팔이 짧음), 끝
RELU = 0.5                                            # 큰 풀리의 굵은 구멍을 뒤 끝 말고는 더 넓혀, 줄이 당기는 힘이 굵은 데로 안 감
# 큰 풀리
WEB, T_RIM, F_RIM, RH, RH2, Z_HUB = 3.7, 2.7, 6.0, 11.5, 15.8, 20.0      # 막힌 앞면의 두께, 홈 바닥 아래 테의 두께, 테와 앞면 사이를 메운 45도 살, 가운데 통(앞, 뒤)과 굵은 데의 앞 끝
R_EAR, Z_EAR = (17.2, 12.0, 20.0), 18.3                # 가로 꼬치 구멍 둘레의 덧살: 축에서 나온 거리, 반 너비, 모서리 둥근 반지름과 앞 끝
MARKS = (1.2, 0.6, 0.6)                               # 앞면에 판 골 셋의 깊이(가장 넓은 골로 바퀴 수를 셈)
# 작은 풀리
R_BK, RA = 16.4, 13.0                                 # 테 뒤 통, 테 앞 통의 반지름
KN, R_K, Z_K, HTOP = 4.45, 19.19, 44.8, 59.8            # 손잡이 반지름, 축에서, 시작, 끝
H_BORE, RFK = 1.8, 3.0                                # 손잡이 속 구멍, 손잡이 뿌리를 둥글린 반지름
SK_PU, SK_PL, SK_AN, SK_BACK = 30, 35, 15, -8.0
H_B = ("E15", "Q15", "D9", "R9", "G1", "O1", "D4", "R4", "G15", "O15")

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
RHO, G_ACC, FILL = 1.24e-3, 9.81e-3, 0.15
E_OUT = 0.3                                           # 뽑기 오차
PUSH = 3                                              # 요점 실험에서 줄을 미는 거리(검사는 멈춘 채로도, 돌리면서도 5 mm 까지)


def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _place(m, a, c):
    return m.rotate((0.0, 0.0, float(a))).translate((c[0], c[1], 0.0))


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - gap <= q[i + 3] and q[i] - gap <= p[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _x(a, b):
    return a[0] * b[1] - a[1] * b[0]


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게). 어느 쪽을 바닥에 놓아도 안 새는 첫 값(n220 과 같음)"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if _watertight(_flat(q)):
            break
    return q


def turned(pts):
    """옆모습(반지름, 높이)을 축 둘레로 돌린 입체"""
    return mf.CrossSection([[tuple(map(float, q)) for q in pts]]).revolve(96)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def base_plan():
    pts = [Point(K.hole(h)).buffer(6.5) for h in H_B]
    top = circ(6.5, (0.0, K.BOARD_Y[1] - 6.6))                                # 위쪽을 더 길게: 거꾸로(위아래로) 대면 바닥판에 걸려 꼬치 구멍이 안 맞음
    return unary_union([circ(16.0, (0.0, YL)), circ(16.0, OU), top, *pts]).convex_hull.intersection(box(-113, K.BASE_TOP + 0.5, 113, K.BOARD_Y[1]))


def rounded(pts):
    """꺾은선 [(반지름, 높이) 또는 (반지름, 높이, 둥글림)] 에서 셋째 값이 있는 모서리를 그 반지름의 호로"""
    out = []
    for i, p in enumerate(pts):
        if len(p) < 3:
            out.append(p)
            continue
        c, u, v = np.array(p[:2], float), np.array(pts[i - 1][:2], float), np.array(pts[i + 1][:2], float)
        u, v = (u - c) / np.linalg.norm(u - c), (v - c) / np.linalg.norm(v - c)
        h = math.acos(float(np.clip(u @ v, -1.0, 1.0))) / 2                   # 두 변이 이루는 각의 반
        o = c + (u + v) / np.linalg.norm(u + v) * p[2] / math.sin(h)
        a0, a1 = (math.atan2(*(c + w * p[2] / math.tan(h) - o)[::-1]) for w in (u, v))
        d = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        out += [(o[0] + p[2] * math.cos(a0 + d * t), o[1] + p[2] * math.sin(a0 + d * t)) for t in np.linspace(0.0, 1.0, 17)]
    return out


TP, RF0, RF2, RF3 = 0.8, 1.5, 2.8, 3.0                                   # 낮은 턱의 바깥 비탈의 너비, 그 비탈이 받침판과 만나는 구석과 가로 꼬치가 걸리는 홈의 앞 구석(뒤 구석은 rf), 작은 풀리 기둥의 굵은 데가 끝나는 구석을 둥글린 반지름
CH = 2.0                                              # 뿌리의 둥글림에 안 닿게 두 풀리 구멍의 뒤 끝을 벌린 양


def root_pts(q):
    """두 기둥이 같은 꼴인 뿌리(반지름, 높이): 낮은 턱, 가로 꼬치가 걸리는 홈과 그 앞 입술. 홈의 아래위가 다 45도이고 구석이 둥긂"""
    p, k = q["pr"], q["pg"]
    foot = [(p + q["fa"] * (1 - math.sin(t)), q["ring"] + q["fb"] * (1 - math.cos(t))) for t in np.linspace(0.0, math.pi / 2, 31)]      # 낮은 턱과 기둥 사이의 구석(타원 꼴로 크게 둥글림)
    return [(0, 1), (q["rr"] + TP + 1, 1), (q["rr"] + TP + 1, Z_BASE), (q["rr"] + TP, Z_BASE, RF0), (q["rr"], q["ring"]), *foot, (p, q["g0"]), (k, q["g0"] + p - k, q["rf"]), (k, q["g1"], RF2), (p, q["g1"] + p - k), (p, q["lip"])]


def bore_pts(which):
    """기둥 속 구멍의 굵은 데(반지름, 높이): 가늘어지기 시작하는 구석도 둥글게"""
    return rounded([(B0, -1), (B0, 16.0, 10.0), (B1, ZB_D, 10.0), (B1, ZB_D + 5.0)] if which == "작은 풀리" else [(B0, -1), (B0, ZB_U, 4.0), (B2, ZB_U + 1.2 * (B0 - B2))])


W_ST, N_ST, R_ST, E_ST, ROOF = 0.5, 12, 17.0, 2.05, 0.35             # 기둥 뿌리와 받침판 속의 가는 틈: 폭, 한 바퀴의 수(기둥에서 먼 데는 두 배), 받침판 속의 바깥 끝, 기둥의 겉에서 틈까지 남긴 살, 지붕의 높이


def slit_plan(which, d=0.0):
    """기둥 뿌리와 받침판 속의 가는 틈의 옆모습 [(처음 돌린 각, 옆모습(반지름, 높이))]과 평평한 천장들 [(안 끝, 바깥 끝, 높이)]: 틈마다 둘레에 벽 4겹이 생겨 속이 꽉 참. 뒷면으로 트임. d: 평평한 천장을 낮춘 양"""
    q, z1, z2 = (RD_Z, 7.4, 15.0) if which == "작은 풀리" else (RU_Z, 10.2, 17.0)
    zp, zr, re, t1, t2, b = Z_BASE - SKIN, q["ring"] - SKIN, q["rr"] - 0.6, q["pr"] - E_ST, q["pg"] - E_ST, B0 - 1.0
    a = Polygon([(b, -0.5), (R_ST, -0.5), (R_ST, zp - d), (re + zr - zp, zp - d), (re, zr - d), (t1 + 0.3, zr - d), (t1, zr + 0.3 - d), (t1, z1), (t2, z1 + t1 - t2), (t2, z2), (b, z2 + t2 - b)])
    return [(0.5, a), (0.0, a.intersection(box(10.0, -1.0, 99.0, 99.0)))], [(re + zr - zp - ROOF, R_ST, zp), (t1 + 0.3 - ROOF, re, zr)]


def slits(which):
    """그 틈들의 입체(기둥의 축이 가운데). 평평한 천장은 지붕꼴"""
    out, w = [], W_ST / 2
    plan, flat = slit_plan(which, ROOF)
    for a0, pf in plan:
        m = K.prism(pf, -w, w).rotate((90.0, 0.0, 0.0))
        for r0, r1, z in flat:
            r0 = max(r0, pf.bounds[0])
            m = m + K.prism(Polygon([(-w, -0.5), (w, -0.5), (w, z - ROOF), (0.0, z), (-w, z - ROOF)]), r0, r1).rotate((90.0, 0.0, 90.0))      # 지붕꼴(반지름 쪽으로 뻗음)
        out += [m.rotate((0.0, 0.0, 360.0 / N_ST * (i + a0))) for i in range(N_ST)]
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 기둥 둘. 위 기둥은 굵은 곳이 더 길어 작은 풀리가 끝까지 안 들어가고, 아래 기둥은 몸통이 굵어 큰 풀리가 안 들어감"""
    pl = base_plan()
    m = K.prism(pl, 0.0, Z_BASE)
    lo = turned(rounded(root_pts(RD_Z) + [(PO, RD_Z["lip"] + RD_Z["pr"] - PO, RF3), (PO, Z_NECK), (PN, Z_NECK + PO - PN), (PN, ZP - 0.6), (PN - 0.6, ZP), (0, ZP)]))
    q0 = turned([(0, -1), *bore_pts("작은 풀리"), (B1, 27.6), (B2, 27.6 + 1.2 * (B1 - B2)), (B2, 34.2), (0.3, 34.2 + B2 - 0.3), (0, 34.2 + B2 - 0.3)]) + slits("작은 풀리")
    hi = turned(rounded(root_pts(RU_Z) + [(PNU, RU_Z["lip"] + RU_Z["pr"] - PNU), (PNU, ZPU - 0.6), (PNU - 0.6, ZPU), (0, ZPU)]))
    q1 = turned([(0, -1), *bore_pts("큰 풀리"), (B2, 25.4), (0.3, 25.4 + B2 - 0.3), (0, 25.4 + B2 - 0.3)]) + slits("큰 풀리")
    m = m + lo.translate((0.0, YL, 0.0)) + hi.translate((*OU, 0.0)) - q0.translate((0.0, YL, 0.0)) - q1.translate((*OU, 0.0))
    for h in H_B:                                                             # 꼬치 둘레는 꼬치 끝과 같은 높이로 돋워 튀어나온 것이 없게
        x, y = K.hole(h)
        m = m + K.prism(circ(6.0, (x, y)).intersection(pl), Z_BASE - 0.01, SK_BACK + SK_AN) - _cyl(K.FIT_D / 2, -1.0, 90.0, x, y, 32)
    return tidy(m)


@lru_cache(None)
def groove(bot, e=0.0):
    """홈의 옆모습 [(가운데에서 앞으로 u, 반지름)]: 바닥은 반지름 RG 의 둥근 홈, 양쪽 벽은 45도까지 둥글고 거기서부터 곧은 비탈. 한쪽 벽은 뽑을 때 천장이라 45도보다 못 눕히고,
    두 벽이 다 비탈이어야 돌리면서 줄을 밀어도 줄이 벽을 타고 안 넘어감(곧게 선 벽은 마찰 0.77 에서 넘어감). e: 뽑기 오차로 홈이 양쪽으로 좁아진(살이 붙은) 양"""
    g, top = RG - e, bot + DEP
    p = [(g * math.sin(t), bot + g - g * math.cos(t)) for t in np.radians(np.arange(-45.0, 45.1, 5.0))]
    u, r = p[-1]
    return np.array([(-HW, top), (r - u - top, top), *p, (u + top - r, top), (HW, top)])


def cross_hole(side, rho):
    """풀리 옆에 뚫은 가로 꼬치의 꼭 맞는 구멍(제 축 +x 쪽으로 비켜나 y 로 뚫림, 높이 0). side 1: 뽑을 때 위가 +z. 지붕은 바깥에서 안쪽 구멍 쪽으로 45도로 올라가고, 안쪽 바닥은 트어 얇은 날이 안 남게"""
    f = K.FIT_D / 2
    t = f / math.sqrt(2.0)
    roof = Polygon([(-t, t), (t, 3 * t), (t, 0.0), (0.0, 0.0)])
    x = K.prism(unary_union([circ(f, n=32), roof, box(0.0, -f, f, 0.1)]), -30.0, 30.0).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, 90.0))
    return (x if side > 0 else x.mirror((0.0, 0.0, 1.0))).translate((rho, 0.0, 0.0))


@lru_cache(None)
def big_local():
    """큰 풀리(제 축): 홈이 난 테 + 막힌 앞면 + 가운데 통. 뽑을 때는 앞면이 바닥"""
    q, zi, f, r_in = RU_Z, ZU1 - WEB, 1.5, GU - T_RIM
    m = turned([(0, ZU0), (RB, ZU0), *((r, ZM + u) for u, r in groove(GU)[1:-1]), (RB, ZU1), (0, ZU1)]) - turned([(0, ZU0 - 1), (r_in, ZU0 - 1), (r_in, zi - F_RIM), (r_in - F_RIM, zi), (0, zi)])
    ear = K.prism(circ(RH2).union(box(0.0, -R_EAR[1], R_EAR[0], R_EAR[1])).intersection(circ(R_EAR[2])), q["back"], Z_EAR)      # 가로 꼬치 구멍 둘레만 굵게
    m = m + turned([(0, q["back"]), (RH2, q["back"]), (RH2, Z_HUB), (RH, Z_HUB + RH2 - RH), (RH, zi - f), (RH + f, zi), (RH + f, zi + 0.01), (0, zi + 0.01)])
    m = m + ear + mf.Manifold.batch_hull([K.prism(box(RH2 - 5.0, -R_EAR[1], R_EAR[0], R_EAR[1]).intersection(circ(R_EAR[2])), Z_EAR - 0.01, Z_EAR), _cyl(RH - 0.1, Z_EAR - 0.01, Z_EAR + R_EAR[2] - RH + 0.4).trim_by_plane((1.0, 0.0, 0.0), 1.0)])
    c = q["pr"] + CLR
    b = turned([(0, 0), (c + CH, 0), (c + CH, q["back"]), (c, q["back"] + CH), (c, 10.0), (c + RELU, 10.0 + RELU), (c + RELU, q["lip"] + AX), (PNU + CLR, q["lip"] + AX + c + RELU - PNU - CLR), (PNU + CLR, ZPU + AX), (0, ZPU + AX)])
    for i, w in enumerate(MARKS):                                             # 도는 것을 보는 45도 골(앞면을 바닥에 놓고 뽑아도 처지지 않게)
        v = K.prism(Polygon([(-w, 0.01), (w, 0.01), (0.0, -w)]), 13.0, RB - 2.6).rotate((90.0, 0.0, 90.0))
        m = m - v.translate((0.0, 0.0, ZU1)).rotate((0.0, 0.0, 120.0 * i))
    return tidy(m - b - cross_hole(-1, q["rho"]).translate((0.0, 0.0, q["sk"])))


def arm_plan():
    return unary_union([circ(RA), circ(KN, (R_K, 0.0))]).convex_hull


@lru_cache(None)
def drive_local():
    """작은 풀리(제 축, 손잡이가 +x 쪽): 같은 홈이 난 테 + 앞이 평평하게 막힌 통 + 손잡이. 뽑을 때는 뒷면이 바닥"""
    q = RD_Z
    m = turned([(0, q["back"]), (R_BK, q["back"]), (R_BK, ZD0 - RD + R_BK), (RD, ZD0), *((r, ZM + u) for u, r in groove(GD)[1:-1]), (RD, ZD1), (0, ZD1)])
    m = m + mf.Manifold.batch_hull([_cyl(RA, ZD1 - 0.01, Z_K), _cyl(KN, Z_K - 0.7, Z_K, R_K, 0.0)]) + _cyl(KN, Z_K - 0.01, HTOP, R_K, 0.0)
    m = m + (turned(rounded([(0, Z_K - 0.5), (KN + 2 * RFK, Z_K - 0.5), (KN + 2 * RFK, Z_K), (KN - 0.02, Z_K, RFK), (KN - 0.02, Z_K + RFK + 0.5), (0, Z_K + RFK + 0.5)])).translate((R_K, 0.0, 0.0)) ^ K.prism(arm_plan(), Z_K - 0.5, Z_K + RFK + 0.5))      # 손잡이 뿌리의 구석(팔 위에서만)
    c, r, n = q["pr"] + CLR, PO + CLR, PN + CLR
    top = ZP + AX + n - 0.4                                                   # 막힌 구멍의 천장(45도)
    b = turned([(0, 0), (c + CH, 0), (c + CH, q["back"]), (c, q["back"] + CH), (c, q["lip"] + 0.8), (r, q["lip"] + 0.8 + c - r), (r, Z_NECK + AX), (n, Z_NECK + AX + r - n), (n, ZP + AX), (0.4, top), (0, top)])
    return tidy(m - b - cross_hole(1, q["rho"]).translate((0.0, 0.0, q["sk"])) - _cyl(H_BORE, Z_K - 1.0, 90.0, R_K, 0.0, 32))


def pin(L, q):
    return _cyl(SKR, -L / 2, L / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((q["rho"], 0.0, q["sk"]))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    st.update({f"받침 꼬치 {h}": _cyl(SKR, SK_BACK, SK_BACK + SK_AN, *K.hole(h), 32) for h in H_B})
    return st


def big_ang(th):
    """손잡이 각 th 일 때 큰 풀리의 각: 손잡이가 위를 볼 때(90도) 큰 풀리의 넓은 골도 위를 보게 조립함"""
    return RATIO * (th - 90.0) + 90.0


def movers(th):
    """손잡이 각 th 일 때 도는 부품"""
    return {"큰 풀리": _place(big_local(), big_ang(th), OU), "큰 풀리의 가로 꼬치": _place(pin(SK_PU, RU_Z), big_ang(th), OU),
            "작은 풀리": _place(drive_local(), th, (0.0, YL)), "작은 풀리의 가로 꼬치": _place(pin(SK_PL, RD_Z), th, (0.0, YL))}


def all_solids(th):
    return {**statics(), **movers(th)}


# ═════════════════ 줄이 지나는 길과 당김 ═════════════════
def span_angle(rb=None, rd=None, c=C):
    """바깥 접선이 세로에서 기운 각(라디안)"""
    return math.asin(((RUB if rb is None else rb) - (RDB if rd is None else rd)) / c)


def path_len(rb=None, rd=None, c=C):
    rb, rd = RUB if rb is None else rb, RDB if rd is None else rd
    b = span_angle(rb, rd, c)
    return (math.pi + 2 * b) * rb + (math.pi - 2 * b) * rd + 2 * c * math.cos(b)


BETA = span_angle()                                   # 두 반지름의 차는 줄 굵기에 안 달림
WRAP_U, WRAP_D = math.pi + 2 * BETA, math.pi - 2 * BETA


@lru_cache(None)
def rope_solid(d=BD, n=60, k=20):
    """둥근 줄의 입체: 두 홈의 바닥에 앉은 고리(굵기 d). 길의 토막마다 두 단면(동그라미)의 볼록 껍질을 이음"""
    ru, rd = GU + d / 2, GD + d / 2
    P = [(*pol(ru, math.degrees(a), OU), a) for a in np.linspace(-BETA, math.pi + BETA, n)] + [(*pol(rd, math.degrees(a), (0.0, YL)), a) for a in np.linspace(math.pi + BETA, 2 * math.pi - BETA, n // 2)]
    t = np.linspace(0, 2 * math.pi, k, endpoint=False)
    cut = [[(x + (d / 2 - 0.02) * math.cos(b) * math.cos(a), y + (d / 2 - 0.02) * math.cos(b) * math.sin(a), ZM + (d / 2 - 0.02) * math.sin(b)) for b in t] for x, y, a in P]
    return mf.Manifold.batch_boolean([mf.Manifold.hull_points(p + q) for p, q in zip(cut, cut[1:] + cut[:1])], mf.OpType.Add)


SHORE = (65.0, 75.0)                                  # 오링으로 가장 흔한 검은 고무(니트릴) 경도 70 과 만들 때의 오차 5
BAND_E = tuple(0.0981 * (56 + 7.62336 * h) / (0.137505 * (254 - 2.54 * h)) for h in SHORE)      # 고무 굳기(뉴턴 / 제곱밀리미터): 경도에서 굳기를 셈하는 Gent 의 식, 4.4~7.1
RELAX = 0.7                                           # 오래 걸어 두면 당기는 힘이 3할 풀림(n201 과 같음)
MUS = (0.2, 0.3, 0.5, 0.77)


def pull(nat, e, d, extra=0.0):
    """한 가닥의 당김(뉴턴): 늘인 비 v 에서 응력 E/3 (v - 1/v^2)(n132 와 같은 식). extra: 손가락 따위로 더 늘어난 길이"""
    v = (path_len(GU + d / 2, GD + d / 2) + extra) / nat
    return math.pi * d * d / 4 * e / 3 * (v - 1 / v ** 2)


def pulls(extra=0.0):
    """(가장 약한 당김: 길고 가늘고 무르고 3할 풀림, 가장 센 당김: 짧고 굵고 단단함)"""
    return RELAX * pull(BAND_NAT[1], BAND_E[0], BAND_D[0]), pull(BAND_NAT[0], BAND_E[1], BAND_D[1], extra)


# ═════════════════ 세기 셈의 도우미 ═════════════════
def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return math.pi * (r ** 4 - b ** 4) / (4 * r)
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


def beta_post(M, b, t):
    """원판 가운데의 기둥을 비틀어 넘어뜨리는 돌림힘 M 이 기둥 둘레(반지름 b)에서 두께 t 판을 굽히는 응력(Roark 의 표에서 바깥이 먼 때 0.95 M / b t t. 위아래 1.2 mm 껍데기만 셈)"""
    return 0.95 * M / b / (6 * slab(1.0, t, 0.0) / 1.0)


@lru_cache(None)
def masses(solid=False):
    """부품마다 (무게 g, 무게 중심). solid: 속이 꽉 찬 것으로, 아니면 벽 4겹과 위아래 껍데기에 속 15퍼센트로(0.4 mm 마다 잘라 셈)"""
    out = {}
    for k, m in (("큰 풀리", big_local()), ("작은 풀리", drive_local())):
        if solid:
            t = K.to_mesh(m)
            out[k] = (float(t.volume) * RHO, tuple(float(v) for v in t.center_mass))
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
        out[k] = (M * RHO, tuple(float(v) for v in c / M))
    return out


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
SLANT = {"곧게": (0.0, 0.0), "바깥으로 15도": (15.0, 0.0), "안으로 15도": (-15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}
FING_L, FING_NEED = 15.0, 13.2                        # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
# 기둥이 풀리를 버티는 두 곳(뒤쪽 높이 범위, 앞쪽 높이 범위), 거기 구멍의 반지름, 앞뒤 힘을 받는 반지름(앞으로는 가로 꼬치와 홈의 비탈, 뒤로는 낮은 턱)
JD = dict(z1=(RD_Z["back"] + CH, RD_Z["g0"]), z2=(Z_NECK + PO - PN + AX, ZP - 0.6), r=(RD_Z["pr"] + CLR, PN + CLR), front=RD_Z["pr"], back=RD_Z["rr"])
JU = dict(z1=(RU_Z["back"] + CH, 10.0), z2=(RU_Z["lip"] + RU_Z["pr"] - PNU + AX, ZPU - 0.6), r=(RU_Z["pr"] + CLR, PNU + CLR), front=RU_Z["pr"], back=RU_Z["rr"])
LEAN_U, LEAN_D = E_OUT / (ZPU - Z_BASE), E_OUT / (ZP - Z_BASE)      # 기둥이 뽑기 오차로 기우는 각(라디안)
PLAY_U, PLAY_D = [2 * CLR / (J["z2"][1] - J["z1"][0]) for J in (JU, JD)]      # 두 풀리가 구멍 틈만큼 기우는 각
TILT_U, TILT_D = LEAN_U + PLAY_U, LEAN_D + PLAY_D
FWD = 0.6                                             # 가로 꼬치와 비탈 사이의 앞뒤 틈(가장 가는 4.8 꼬치까지. 입체로 재어 check 에서 대조)
SHIFT = AX + FWD + E_OUT                              # 두 홈의 높이가 서로 어긋날 수 있는 양


def journals(loads, J):
    """부품에 걸리는 힘 [(힘 벡터, 자리)] → 두 버팀 자리의 높이마다 (아래 버팀 힘, 위 버팀 힘, 두 높이, 앞뒤 힘). 첫째는 기운 부품이 닿는 두 끝(가장 뒤와 가장 앞)"""
    out = []
    F = np.sum([f for f, _ in loads], axis=0)
    (a0, a1), (b0, b1) = J["z1"], J["z2"]
    for z1, z2 in ((a0, b1), (a1, b1), (a0, b0), (a1, b0)):
        M = sum(cross3((p[0], p[1], p[2] - z1), f) for f, p in loads)
        r2 = np.array([-M[1], M[0]]) / (z2 - z1)
        out.append((-F[:2] - r2, r2, z1, z2, float(F[2])))
    return out


def fe_all(which):
    """한 기둥의 유한 요소를 한꺼번에(짐의 표를 한 번만 만들게)"""
    out = {j: eval(j) for j in FE_JOBS + SOFT_JOBS if which in j}
    return out | ({j: eval(j) for j in SOFT_JOBS if j.startswith("stub")} if which == "작은 풀리" else {})


def cross3(a, b):
    return np.array([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]])


def jfric(loads, J, e=0.0):
    """마찰 1 일 때 기둥 둘레 마찰의 돌림힘(n239 와 같음). 두 버팀 힘이 서로 반대쪽이면 구멍의 맨 뒤와 맨 앞 끝에서만 닿고, 같은 쪽이면 어디에나 닿으므로 가장 나쁜 자리로"""
    best = 0.0
    for i, (a, b, _, _, z) in enumerate(journals(loads, J)):
        if i == 0 or a @ b > 0:
            best = max(best, np.hypot(*a) * (J["r"][0] + e) + np.hypot(*b) * (J["r"][1] + e) + abs(z) * (J["back"] if z < 0 else J["front"]))
    return best


def push_at(p, z, side, fwd, sense=1.0):
    """자리 p 를 도는 쪽으로 1 로 미는 힘(비스듬한 각까지)과 그 자리"""
    a = math.degrees(math.atan2(p[1], p[0])) + 90.0 * sense - sense * side
    c = math.cos(fwd * DEG)
    return np.array([c * math.cos(a * DEG), c * math.sin(a * DEG), math.sin(fwd * DEG)]), (p[0], p[1], z)


@lru_cache(None)
def locks():
    """손으로 돌릴 때 잠기기 시작하는 마찰: {이름: (가장 작은 값, 어떻게)}. 큰 풀리는 테의 가장자리를 손으로 바로 돌릴 때"""
    out = {}
    for nm, J, p, zs in (("손잡이", JD, (R_K, 0.0), (("가운데", HTOP - FING_L / 2), ("끝", HTOP))), ("큰 풀리의 테", JU, (RB, 0.0), (("뒤", ZU0), ("앞", ZU1)))):
        best = (99.0, "")
        for e, (zn, z), (sn, v), sense in itertools.product((-0.3, 0.0, 0.3), zs, SLANT.items(), (1.0, -1.0)):
            f, q = push_at(p, z, *v, sense)
            best = min(best, (abs(_x(q, f)) / jfric([(f, q)], J, max(e, 0.0)), f"{zn} {sn}"))
        out[nm] = best
    return out


def turn_need(T, mu, load=0.0):
    """큰 풀리를 돌리는 데 드는 돌림힘: 줄 두 가닥(두 홈이 어긋나고 줄이 홈의 벽까지 옮겨 간 것까지)과 꽉 채운 무게와 테 끝의 짐이 두 버팀 자리에 나뉘어 걸린 마찰, 기운 축을 따라 앞뒤로 밀리는 마찰"""
    m, c = masses(True)["큰 풀리"]
    w, best = m * G_ACC, 0.0
    f, t = 2 * T * math.cos(BETA), (TILT_U + TILT_D + SHIFT / (C * math.cos(BETA)))
    for z, s, zl in itertools.product((ZM - 2.5, ZM + 2.5), (1.0, -1.0), (ZU0, ZU1)):
        q = [(np.array([0.0, -f, s * t * f]), (0.0, 0.0, z)), (np.array([0.0, -w, s * t * w]), (0.0, 0.0, c[2])), (np.array([0.0, -load, 0.0]), (RB, 0.0, zl))]
        best = max(best, jfric(q, JU))
    return mu * best + load * RB


def grip_rope(T, mu):
    """줄이 미끄러지기 전까지 두 가닥의 당김 차(두 가닥의 합은 그대로): 더 적게 감긴 작은 풀리에서. 홈이 줄을 옆에서 물어 주는 몫은 넣지 않음(더 엄함)"""
    return 2 * T * math.tanh(mu * WRAP_D / 2)


def drive_ratio(d, T, mu, mu_post, load=0.0):
    return grip_rope(T, mu) * (GU + d / 2) / turn_need(T, mu_post, load)


@lru_cache(None)
def hand_need(mu, z_end=False, side=0.0, fwd=0.0, load=1.0):
    """가장 센 오링을 걸고 큰 풀리의 테에 load 뉴턴 짐을 단 채 천천히 돌리는 손 힘(손잡이 자리 24곳, 두 쪽, 줄이 홈의 벽까지 앞뒤로 옮겨 간 것까지 가운데 가장 큰 것)"""
    T = pulls()[1]
    d, w = turn_need(T, mu, load) / RUB, masses(True)["작은 풀리"][0] * G_ACC
    z = HTOP - (0.0 if z_end else FING_L / 2)
    best = 0.0
    for k, s, zb in itertools.product(range(24), (1.0, -1.0), (ZM - 2.5, ZM + 2.5)):
        f, p = push_at(pol(R_K, 15.0 * k), z, side, fwd, s)
        q = abs(_x(p, f))
        still = [(np.array([0.0, 2 * T * math.cos(BETA) - w, 0.0]), (0.0, 0.0, zb))]
        lo, hi = 0.0, 200.0
        for _ in range(28):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if m * q >= d * (RDB + (BAND_D[1] - BD) / 2) + mu * jfric(still + [(m * f, p)], JD) + w * R_K else (m, hi)
        best = max(best, hi)
    return best


# ═════════════════ 세기(한 손 50 뉴턴) ═════════════════
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


def big_loads():
    """큰 풀리의 테의 두 모서리와 홈, 가운데 통의 뒤 끝을 50 뉴턴으로 26 방향, 거기에 가장 센 오링 두 가닥"""
    T = pulls()[1]
    return [[(HOLD * np.array(d), (*pol(r, 15.0 * i), z)), (np.array([0.0, -2 * T, 0.0]), (0.0, 0.0, zb))] for r, z in ((RB, ZU0), (RB, ZU1), (GU, ZM), (R_EAR[2], RU_Z["back"])) for i in range(24) for d in DIRS for zb in (ZM - 2.5, ZM + 2.5)]


def small_loads():
    """손잡이를 쥔 자리의 가운데, 작은 풀리의 테와 뒤 통"""
    T = pulls()[1]
    return [[(HOLD * np.array(d), (*pol(r, 15.0 * i), z)), (np.array([0.0, 2 * T, 0.0]), (0.0, 0.0, zb))] for r, z in ((R_K, HTOP - FING_L / 2), (RD, ZD0), (RD, ZD1), (R_BK, RD_Z["back"])) for i in range(24) for d in DIRS for zb in (ZM - 2.5, ZM + 2.5)]


def moment(loads, z):
    """높이 z 에서 기둥이 받는 굽힘(그 위의 모든 힘)과 앞으로 당기는 힘"""
    M = sum(cross3((p[0], p[1], p[2] - z), f) for f, p in loads)
    return float(np.hypot(M[0], M[1])), max(float(sum(f[2] for f, _ in loads)), 0.0)


def post_stress(loads, J, q, zs, front):
    """기둥의 (뿌리와 홈, 그 앞 목) 응력. 앞으로 당기는 힘은 가로 꼬치가 한쪽에서 홈의 비탈을 미는 것이라 홈에는 (힘 곱하기 굵은 반지름)의 굽힘을 더함. zs: (높이, 반지름, 속 구멍)들. front: 목의 뿌리 (높이, 반지름, 속 구멍)들"""
    kt, root, neck = 1.5, 0.0, 0.0
    for ld in loads:
        f = moment(ld, 0.0)[1]
        js = [(a, b, z1, z2) for i, (a, b, z1, z2, _) in enumerate(journals(ld, J)) if i == 0 or a @ b > 0]
        for z, r, b in zs:
            for a, c, z1, z2 in js:
                M = float(np.hypot(*(-c * (z2 - z) - a * max(z1 - z, 0.0)))) + (f * q["pr"] if z <= q["g1"] else 0.0)
                root = max(root, kt * M / tube(r, b) + f / (math.pi * (r * r - b * b)) * (z <= q["g1"]))
        for z, r, b in front:
            neck = max(neck, *(kt * float(np.hypot(*c)) * max(z2 - z, 0.0) / tube(r, b) for a, c, z1, z2 in js))
    return root, neck


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    kt, lo, hi, rows = 1.5, small_loads(), big_loads(), []
    rows.append(("손잡이 뿌리(옆으로)", kt * HOLD * (HTOP - FING_L / 2 - Z_K) / tube(KN, H_BORE), LIM_X))
    r1, n1 = post_stress(lo, JD, RD_Z, ((Z_BASE, RD_Z["pr"], B0), (RD_Z["g0"], RD_Z["pg"], B0), (RD_Z["g1"], RD_Z["pg"], B0), (RD_Z["lip"] + RD_Z["pr"] - PO, PO, B1)), ((Z_NECK + PO - PN, PN, B2),))
    r2, n2 = post_stress(hi, JU, RU_Z, ((Z_BASE, RU_Z["pr"], B0), (RU_Z["g0"], RU_Z["pg"], B0), (RU_Z["g1"], RU_Z["pg"], B0)), ((RU_Z["lip"] + RU_Z["pr"] - PNU, PNU, B2),))
    rows += [("작은 풀리 기둥의 뿌리와 홈", r1, LIM_X), ("작은 풀리 기둥의 가는 끝", n1, LIM_X), ("큰 풀리 기둥의 뿌리와 홈", r2, LIM_X), ("큰 풀리 기둥의 가는 목", n2, LIM_X)]
    M = max(moment(q, Z_BASE)[0] for q in lo + hi)
    rows.append(("받침판이 기둥 둘레에서 굽음", beta_post(M, RD_Z["rr"], Z_BASE), LIM_P))
    rows.append(("큰 풀리의 막힌 앞면(테 끝을 앞이나 뒤로)", beta_post(HOLD * RB, RH, WEB), LIM_P))
    worst, g = 0.0, groove(GU)
    for z in np.arange(ZU0 + 0.3, ZU1 - WEB, 0.1):                            # 테의 뒤 모서리를 안팎으로: 높이마다 살의 두께와, 45도로 퍼진 폭만 버팀
        t = float(np.interp(z - ZM, g[:, 0], g[:, 1])) - (GU - T_RIM - max(0.0, z - (ZU1 - WEB - F_RIM)))
        h = z - ZU0
        worst = max(worst, kt * HOLD * h / slab(2 * h, t, 0.0, WALL))
    rows.append(("큰 풀리의 테(뒤 모서리를 안팎으로)", worst, LIM_X))
    ch = max(2 * math.sqrt((q["pr"] + CLR) ** 2 - (q["rho"] - SKR0) ** 2) for q in (RD_Z, RU_Z))                 # 꼬치가 구멍 사이에 드러난 길이
    zs = math.pi * K.SKEWER_D ** 3 / 32
    rows.append(("가로 꼬치(풀리를 앞으로 당길 때)", HOLD * ch / 4 / zs, LIM_SK))
    lp = min(2 * math.sqrt(q["pr"] ** 2 - (q["rho"] - SKR0) ** 2) for q in (RD_Z, RU_Z))
    lh = min(q["lip"] - q["g1"] for q in (RD_Z, RU_Z))
    rows.append(("기둥 홈의 앞 입술(앞으로)", kt * HOLD * (RD_Z["pr"] - RD_Z["pg"]) * 6 / (lp * lh ** 2), LIM_X))
    rows.append(("큰 풀리의 통이 가로 꼬치 구멍 뒤에서 뜯김(전단을 당김으로 고침)", math.sqrt(3) * HOLD / (2 * 2 * WALL * (RU_Z["sk"] - K.FIT_D / 2 - RU_Z["back"] - 3.0)) * kt, LIM_X))
    rows.append(("풀리의 통이 가로 꼬치 구멍에서 갈라진 단면(굽힘)", kt * split_stress(), LIM_X))
    return rows


def fe_shaft(S, bore, rw, zw, nr, n, nu=0.35, fill=None, low=0.8):
    """축을 돌린 꼴 기둥의 유한 요소: 겉의 점들 S(반지름, 높이. 칸마다 두 점씩)에서 속 구멍(높이마다 반지름 bore)까지 곧게 이은 아홉 점 네모 칸. 아래 끝을 붙들고(fill 을 주면 살의 굳기를 자리마다 그 값으로 하고 바깥 옆면만 붙듦) 위 끝에 고른 굽힘 1(n=1) 또는 고른 당김 1(n=0). 높이 줄마다 차례로 풂. 돌려줌 (겉의 높이, 반지름, 가장 큰 당김, 층 사이 당김)"""
    lag = lambda x: (np.array([x * (x - 1) / 2, 1 - x * x, x * (x + 1) / 2]), np.array([x - 0.5, -2 * x, x + 0.5]))      # noqa: E731
    lam, mu, an = 2000.0 * nu / (1 + nu) / (1 - 2 * nu), 1000.0 / (1 + nu), math.pi * (1 if n else 2)
    D = np.diag([2 * mu] * 3 + [mu] * 3)
    D[:3, :3] += lam
    s = 1 - (1 - np.linspace(0, 1, 2 * nr + 1)) ** 1.6                        # 겉으로 갈수록 촘촘히
    s[1::2] = (s[:-1:2] + s[2::2]) / 2
    dr, dz = np.diff(S, axis=0).T
    k = int(np.argmax(np.abs(dr) > 1e-9))                                     # 받침판 옆면이 끝나는 점
    zi = S[-1, 1] - np.concatenate([np.cumsum((dz + np.where(S[1:, 1] < zw, np.where(S[1:, 0] < rw, low, 0.1), 0.0) * np.abs(dr))[::-1])[::-1], [0.0]])      # 속 구멍 쪽 점의 높이: 높이 zw 아래의 턱에서는 겉보다 낮게
    zi[:k + 1] = np.linspace(S[0, 1], zi[k], k + 1)
    r0, ne, nd = bore(zi), len(zi) // 2, 6 * nr + 3
    rad, Z = (a[:, None] + s * (b - a)[:, None] for a, b in ((r0, S[:, 0]), (zi, S[:, 1])))
    row = 2 * np.arange(ne)
    cell = lambda T, c: np.stack([T[row + q][:, 2 * c:2 * c + 3] for q in range(3)], 1).reshape(ne, -1)      # noqa: E731

    def strain(x, y, rr, zz):
        (Nx, dx), (Ny, dy) = lag(x), lag(y)
        N, a, b = np.outer(Ny, Nx).ravel(), np.outer(Ny, dx).ravel(), np.outer(dy, Nx).ravel()
        ra, za, rb, zb, r = rr @ a, zz @ a, rr @ b, zz @ b, rr @ N
        det = ra * zb - za * rb
        dr, dz, q = (zb[:, None] * a - za[:, None] * b) / det[:, None], (ra[:, None] * b - rb[:, None] * a) / det[:, None], N / r[:, None]
        B = np.zeros((ne, 6, 27))
        for i, j, v in ((0, 0, dr), (1, 0, q), (1, 1, n * q), (2, 2, dz), (3, 0, dz), (3, 2, dr), (4, 0, -n * q), (4, 1, dr - q), (5, 1, dz), (5, 2, -n * q)):
            B[:, i, j::3] = v
        return B, det * r * an
    G, W = (-math.sqrt(0.6), 0.0, math.sqrt(0.6)), (5 / 9, 8 / 9, 5 / 9)
    Ks, f = np.zeros((ne, 3 * nd, 3 * nd)), np.zeros(nd)
    I0 = math.pi / 4 * (rad[-1, -1] ** 4 - r0[-1] ** 4) if n else math.pi * (rad[-1, -1] ** 2 - r0[-1] ** 2)
    for c in range(nr):
        ke = 0.0
        for (x, wx), (y, wy) in itertools.product(zip(G, W), repeat=2):
            B, dv = strain(x, y, cell(rad, c), cell(Z, c))
            if fill:
                N = np.outer(lag(y)[0], lag(x)[0]).ravel()
                dv = dv * fill(cell(rad, c) @ N, cell(Z, c) @ N)
            ke = ke + np.einsum("eji,jk,ekl,e->eil", B, D, B, wx * wy * dv, optimize=True)
        i = np.concatenate([q * nd + 6 * c + np.arange(9) for q in range(3)])
        Ks[np.ix_(range(ne), i, i)] += ke
        for x, wx in zip(G, W):
            N, d = lag(x)
            r = N @ rad[-1, 2 * c:2 * c + 3]
            f[6 * c + 2:6 * c + 9:3] += wx * (d @ rad[-1, 2 * c:2 * c + 3]) * r * an * N * (r if n else 1.0) / I0
    if n == 0:
        i = np.arange(1, 3 * nd, 3)
        Ks[:, i, i] += 1e6
    if fill:                                                                  # 바깥 옆면(반지름이 가장 큰 겉)만 붙듦
        for e, q in itertools.product(range(ne), range(3)):
            if S[2 * e + q, 0] > S[0, 0] - 1e-6:
                i = q * nd + nd - 3 + np.arange(3)
                Ks[e, i, i] += 1e10
    a, X, lo, up = (0.0 if fill else 1e12) * np.eye(nd), [], slice(0, 2 * nd), slice(2 * nd, None)
    for k in Ks:
        k[:nd, :nd] += a
        X.append(np.linalg.solve(k[lo, lo], k[lo, up]))
        a = k[up, up] - k[up, lo] @ X[-1]
    U = [np.linalg.solve(a, f)]
    for x in X[::-1]:
        v = -x @ U[-1]
        U += [v[nd:], v[:nd]]
    U, out = np.array(U[::-1]).reshape(len(zi), -1, 3), []
    ue = np.stack([U[row + q][:, -3:] for q in range(3)], 1).reshape(ne, 27)
    ui = np.stack([U[row + q][:, :3] for q in range(3)], 1).reshape(ne, 27)
    for (x, c, u), y in itertools.product(((1.0, nr - 1, ue), (-1.0, 0, ui))[:2 if fill else 1], (-0.577, 0.577)):      # 겉(fill 을 주면 속 구멍의 벽도)
        S = np.einsum("eij,ej->ei", strain(x, y, cell(rad, c), cell(Z, c))[0], u) @ D
        N = np.outer(lag(y)[0], lag(x)[0]).ravel()
        out.append((cell(Z, c) @ N, cell(rad, c) @ N, np.abs((S[:, 0] + S[:, 2]) / 2) + np.hypot((S[:, 0] - S[:, 2]) / 2, S[:, 3]), np.abs(S[:, 2])))
    return [np.concatenate(v) for v in zip(*out)]


def surf_pts(P, near, m):
    """겉의 꺾은선 P 를 날카로운 모서리마다 끊고 칸의 크기 near(자리)/m 에 맞춰 나눈 점들"""
    S, run = [P[0]], np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
    sharp = [0, *(i for i in range(1, len(P) - 1) if abs(math.remainder(math.atan2(*(P[i + 1] - P[i])[::-1]) - math.atan2(*(P[i] - P[i - 1])[::-1]), 2 * math.pi)) > 0.3), len(P) - 1]
    at = lambda t: np.array([np.interp(t, run, P[:, 0]), np.interp(t, run, P[:, 1])])      # noqa: E731
    for u, v in zip(run[sharp], run[sharp[1:]]):
        t = np.linspace(u, v, 401)
        w = np.concatenate([[0.0], np.cumsum([1 / near(at(x)) for x in (t[1:] + t[:-1]) / 2])]) * (v - u) / 400 * m
        k = max(2, int(math.ceil(w[-1]))) * 2
        S += [at(x) for x in np.interp(np.arange(1, k + 1) * w[-1] / k, w, t)]
    return np.array(S)


@lru_cache(None)
def post_loads(which):
    """기둥마다 짐의 표: 앞으로 당기는 힘, 두 버팀 힘(x, y), 두 높이"""
    J, lds = (JD, small_loads()) if which == "작은 풀리" else (JU, big_loads())
    F = [(moment(ld, 0.0)[1], *a, *c, z1, z2) for ld in lds for i, (a, c, z1, z2, _) in enumerate(journals(ld, J)) if i == 0 or a @ c > 0]
    return np.unique(np.round(F, 9), axis=0).T


def post_fe(which, m):
    """두 기둥의 뿌리와 홈의 유한 요소 응력(둥글린 구석 그대로, m: 칸을 줄이는 배수): 높이마다 (손 50 뉴턴과 가장 센 오링이 만드는 굽힘과 앞으로 당기는 힘) 곱하기 (1 을 걸 때의 응력). 돌려줌 {자리: 가장 큰 당김}"""
    q, po = (RD_Z, PO) if which == "작은 풀리" else (RU_Z, PNU)
    P = np.array([(22.0, 1.0), (22.0, Z_BASE), *rounded(root_pts(q))[3:], *([(po, q["lip"] + q["pr"] - po), (po, q["lip"] + 4.0)] if which == "작은 풀리" else [])], float)
    near = lambda p: 0.12 if p[1] < q["ring"] + q["fb"] and p[0] < q["rr"] + TP + 0.9 else 0.35 if q["g0"] < p[1] < q["g1"] + 1.4 else 1.0      # noqa: E731  구석에서 촘촘히
    S = surf_pts(P, near, m)
    (z, r, s1, _), (_, _, s0, _) = (fe_shaft(S, bore_of(which), q["rr"] + TP + 1.5, q["ring"] + 1.0, 6 * m, n, low=0.3) for n in (1, 0))
    f, ax, ay, cx, cy, z1, z2 = post_loads(which)
    out, mid = {}, (q["g0"] + q["pr"] - q["pg"] + q["g1"]) / 2
    for h, x, u, v in zip(z, r, s1, s0):
        k = "뿌리" if h < q["g0"] - 0.5 else "홈의 뒤 구석" if h < mid else "홈의 앞 구석"
        if x < q["rr"] + 1.5 and h < q["g1"] + 1.4:
            M = np.hypot(cx * (z2 - h) + ax * np.maximum(z1 - h, 0.0), cy * (z2 - h) + ay * np.maximum(z1 - h, 0.0)) + f * q["pr"]
            out[k] = max(out.get(k, 0.0), float((M * u + f * v).max()))
    return out


def bore_of(which):
    """높이마다 기둥 속 구멍의 반지름"""
    p = np.array(bore_pts(which))
    return lambda z: np.interp(z, p[:, 1], p[:, 0])


CORE, FE_R = 0.05, 26.0                                  # 속 15퍼센트가 꽉 찬 살보다 무른 비. 받침판을 붙든 반지름(기둥에서 먼 데)


def core_fill(g, plan, core):
    """자리(반지름, 높이)마다 살의 굳기(n256 과 같은 모델): 옆 겉에서 벽 4겹 안과 위아래 겉에서 1.2 mm 안은 1, 그 안쪽 속은 core. 가는 틈은 둘레로 고르게 나눔(틈 0, 틈 둘레의 벽 4겹 1, 나머지 core)"""
    top = g.bounds[2] - 1e-6
    for p in (g, *(p for _, p in plan)):
        shapely.prepare(p)

    def f(r, z):
        inn, full, gone = lambda p, dr, dz: shapely.contains_xy(p, np.clip(np.abs(r + dr), 1e-6, top), z + dz), np.zeros(len(r)), np.zeros(len(r))      # noqa: E731
        for s in np.linspace(0.1, 1.0, 10):
            for dr, dz in ((s * WALL, 0.0), (-s * WALL, 0.0), (0.0, s * SKIN), (0.0, -s * SKIN)):
                full[~inn(g, dr, dz)] = 1.0
        for _, p in plan:
            near = np.where(inn(p, 0.0, 0.0), 0.0, 99.0)                      # 같은 높이에서 틈까지의 반지름 거리
            for d in np.linspace(0.05, WALL, 32):
                near = np.minimum(near, np.where(inn(p, d, 0.0) | inn(p, -d, 0.0), d, 99.0))
            part = N_ST * (W_ST + 2 * np.sqrt(np.maximum(WALL ** 2 - np.minimum(near, WALL) ** 2, 0.0))) / (2 * math.pi * r)
            full = np.where(near < WALL, np.minimum(full + part, 1.0), full)
            gone = gone + np.where(near == 0.0, N_ST * W_ST / (2 * math.pi * r), 0.0)
        return np.maximum(full - gone + core * (1 - full), 1e-3)
    return f


def post_soft(which, m, core):
    """두 기둥을 속이 무른 것(core)으로 보고 다시. 받침판은 기둥에서 FE_R 떨어진 데서만 붙듦(뒤판이 받쳐 주는 몫은 안 셈), 가는 틈은 비움. 짐은 post_fe 와 같음. 돌려줌 {자리: (층 사이 당김, 방향을 안 가린 가장 큰 당김)}"""
    q, po, end = (RD_Z, PO, 30.0) if which == "작은 풀리" else (RU_Z, PNU, 28.0)
    P = np.array([(FE_R, 0.0), (FE_R, Z_BASE), *rounded([*root_pts(q), (po, q["lip"] + q["pr"] - po, *([RF3] if which == "작은 풀리" else [])), (po, end)])[3:]], float)
    near = lambda p: (0.3 if p[0] < q["rr"] + TP + 1.2 else 1.0) if p[1] < q["ring"] + q["fb"] + 0.3 else 0.4 if q["g0"] - 0.5 < p[1] < q["g1"] + 3 or q["lip"] + 1 < p[1] < q["lip"] + 5 else 1.0      # noqa: E731
    S, b = surf_pts(P, near, m), bore_of(which)
    hs = np.linspace(0.0, end, 601)
    g = Polygon([*map(tuple, P), *((float(b(h)), float(h)) for h in hs[::-1])])
    fill = core_fill(g, slit_plan(which)[0], core)
    (z, r, p1, s1), (_, _, p0, s0) = (fe_shaft(S, b, q["rr"] + TP + 0.6, q["ring"] + q["fb"], int(round(8 * m)), n, fill=fill, low=0.3) for n in (1, 0))
    f, ax, ay, cx, cy, z1, z2 = post_loads(which)
    out, mid = {}, (q["g0"] + q["pr"] - q["pg"] + q["g1"]) / 2
    for i, (h, x, *v) in enumerate(zip(z, r, s1, s0, p1, p0)):
        if Z_BASE - 1e-6 <= h < q["lip"] + 7.0 and x < q["rr"] + 6.0:
            k = "속 구멍의 벽" if i >= len(z) // 2 else "뿌리" if h < q["g0"] - 0.5 else "홈의 뒤 구석" if h < mid else "홈의 앞 구석" if h < q["g1"] + 3.0 else "굵은 데의 앞 끝"
            M = np.hypot(cx * (z2 - h) + ax * np.maximum(z1 - h, 0.0), cy * (z2 - h) + ay * np.maximum(z1 - h, 0.0)) + f * q["pr"] * (h <= q["g1"])
            a, c = (float((M * v[e] + f * v[e + 1] * (h <= q["g1"])).max()) for e in (0, 2))
            out[k] = tuple(map(max, out.get(k, (0.0, 0.0)), (a, c)))
    return out


def stub_soft(m, core, t=6.3, R=13.0):
    """손잡이 뿌리를 두께 t(손잡이 가운데 아래의 팔), 반지름 R 의 판에 선 토막으로 보고: (층 사이 당김, 가장 큰 당김)"""
    P = np.array([(R, 0.0), *rounded([(R, 0.0), (R, t), (KN, t, RFK), (KN, t + 12.0)])[1:]], float)
    S = surf_pts(P, lambda p: 0.3 if p[1] < t + RFK + 0.3 and p[0] < KN + RFK + 0.5 else 0.8, m)
    g = Polygon([*map(tuple, P), (H_BORE, t + 12.0), (H_BORE, 0.0)])
    z, r, p1, s1 = fe_shaft(S, lambda z: np.full(len(z), H_BORE), KN + RFK + 0.3, t + RFK, int(round(8 * m)), 1, fill=core_fill(g, [], core), low=0.3)
    k, M = (z > t - 1e-6) & (z < t + 9.0) & (r < KN + RFK + 2.0), HOLD * (HTOP - FING_L / 2 - Z_K)
    return float(s1[k].max()) * M, float(p1[k].max()) * M


def split_stress():
    """꼬치 구멍과 그 지붕이 통을 한쪽으로 터놓은 높이에서, 손잡이 쪽 조각은 빼고 남은 ㄷ 꼴 단면만으로 버티는 굽힘. 거기서 뒤쪽 끝이 기둥에 눌리는 힘이 만드는 굽힘"""
    best = 0.0
    for m, J, lds, q, s_ in ((big_local(), JU, big_loads(), RU_Z, -1), (drive_local(), JD, small_loads(), RD_Z, 1)):
        for z in (q["sk"] + s_ * d for d in (-1.0, 0.0, 1.0, 2.5, 4.0, 5.2)):
            s = K.D.man_slice(m, z).buffer(0)
            g = max(getattr(s, "geoms", [s]), key=lambda v: v.area)
            sh = g.difference(g.buffer(-WALL))
            Z = min(zmod_axis(sh, float(k)) for k in range(0, 180, 15))
            for ld in lds:
                for i, (a, b, z1, _, _) in enumerate(journals(ld, J)):
                    if i == 0 or a @ b > 0:
                        best = max(best, (float(np.hypot(*a)) * max(z - z1, 0.0) + (abs(ld[0][0][2]) * q["rho"])) / Z)
    return best


@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 26 방향으로 손잡이 끝, 큰 풀리의 테, 작은 풀리에 걸릴 때 받침 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([K.hole(h) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    pts = {"손잡이 끝": [(*pol(R_K, 15.0 * i, (0.0, YL)), HTOP) for i in range(24)], "작은 풀리": [(*pol(RD, 15.0 * i, (0.0, YL)), ZD1) for i in range(24)],
           "큰 풀리의 테": [(*pol(RB, 15.0 * i, OU), z) for i in range(24) for z in (ZU0, ZU1)]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, DIRS):
            r = np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out



def creep(nat, e, d, relax, mu, load=0.0):
    """고무는 팽팽한 가닥이 더 늘어나 있어서, 큰 풀리가 반지름의 비보다 조금 덜 도는 몫(느슨한 가닥과 팽팽한 가닥의 늘어난 비)"""
    a, T, q = math.pi * d * d / 4, relax * pull(nat, e, d), turn_need(relax * pull(nat, e, d), mu, load) / RUB
    vs = np.linspace(0.8, path_len(GU + d / 2, GD + d / 2) / nat * 1.6, 4000)
    f = lambda t: float(vs[np.argmin(np.abs(relax * a * e / 3 * (vs - 1 / vs ** 2) - t))])      # noqa: E731
    return f(max(T - q / 2, 0.0)) / f(T + q / 2)


# ═════════════════ 줄과 풀리 사이로 말려드는 손가락 ═════════════════
def loop_hull(circles):
    """원반 [(x, y, 반지름)] 들을 한꺼번에 감은 팽팽한 고리: (길이, 원반마다 감긴 각). 받침 함수 h(t) = max(x cos t + y sin t + r) 를 바뀌는 각마다 나눠 정확히 적분"""
    n, two_pi = len(circles), 2.0 * math.pi
    xs, ys, rs = zip(*circles)
    cuts = {0.0, two_pi}
    for i, j in itertools.combinations(range(n), 2):
        a, b, c = xs[i] - xs[j], ys[i] - ys[j], rs[j] - rs[i]
        d = math.hypot(a, b)
        if d == 0.0 or abs(c) > d:
            continue
        t, p = math.acos(c / d), math.atan2(b, a)
        cuts |= {(p + t) % two_pi, (p - t) % two_pi}
    angs, arcs, length = sorted(cuts), [0.0] * n, 0.0
    for lo, hi in zip(angs, angs[1:]):
        m = (lo + hi) / 2
        k = max(range(n), key=lambda i: xs[i] * math.cos(m) + ys[i] * math.sin(m) + rs[i])      # noqa: B023
        arcs[k] += hi - lo
        length += xs[k] * (math.sin(hi) - math.sin(lo)) - ys[k] * (math.cos(hi) - math.cos(lo)) + rs[k] * (hi - lo)
    return length, arcs


@lru_cache(None)
def nip_table(e=0.0):
    """손가락이 줄과 풀리 사이에 들어가 풀리를 따라 도는 온 바퀴에서 줄이 손가락을 누르는 힘. 손가락은 테 끝에 얹히고, 줄은 홈 바닥과 손가락을 한꺼번에 감은 길(볼록 껍질)로 가며, 더 늘어난 만큼 당김이 커짐.
    손잡이를 10 뉴턴으로 밀 때 팽팽한 가닥의 당김을 두 가닥 모두에 넣음(줄은 안 미끄러지는 것으로 봄). 돌려줌 {(풀리, 손가락 지름): (힘, 각, 늘어난 길이, 팽팽한 가닥의 당김)}"""
    t = BAND_D[1] / 2
    ru, rd, h = GU + t + e, GD + t + e, HAND * R_K / GD
    L0, out = loop_hull([(0.0, C, ru), (0.0, 0.0, rd)])[0], {}

    def force(nm, d, a):
        r, c = (RB + e, C) if nm == "큰 풀리" else (RD + e, 0.0)
        L, arcs = loop_hull([(0.0, C, ru), (0.0, 0.0, rd), (*pol(r + d / 2, a, (0.0, c)), d / 2 + t)])
        S = 2 * pulls(L - L0 + 2 * math.pi * e)[1]
        T1 = min(S, (S + h) / 2)
        return 2 * T1 * math.sin(min(arcs[2], math.pi) / 2), a, L - L0, T1
    for nm, d in itertools.product(("큰 풀리", "작은 풀리"), (16.0, 12.0, 10.0, 7.5)):
        q = sorted((force(nm, d, a / 2) for a in range(720)), reverse=True)
        out[nm, d] = max(force(nm, d, b[1] + i * 0.05) for b in q[:3] for i in range(-12, 13))
    return out


def strand_max():
    """곧은 가닥에 손가락이 걸릴 때: 줄은 두 쪽으로 당기는 힘의 합보다 세게 못 누름(손가락 하나 굵기만큼 더 늘어난 것까지 넣은 가장 센 당김의 두 배)"""
    return max(2 * v[3] for e in (0.0, 0.3, -0.3) for v in nip_table(e).values())


# ═════════════════ 도는 줄 흉내(줄이 홈의 벽을 타고 오르는가) ═════════════════
# 줄을 DL mm 마다 마디로 나눈 팽팽한 고리로 봄. 마디는 옆 마디 둘에 끌리고, 홈의 벽(줄 반지름만큼 부풀린 옆모습 위)에서 벽에 수직인 힘 곱하기 마찰보다 세게 끌릴 때만 벽을 따라 미끄러짐.
# 한 걸음마다 모든 마디가 풀리와 함께 DL 만큼 돌아 나가고, 새 마디가 감기는 쪽에서 들어온 뒤 힘이 맞을 때까지 다시 풂. 기운 풀리는 홈의 자리와 벽의 방향을 입체로 기울임.
def rope_curve(prof, r, n=4001):
    """옆모습 위에 얹힌 반지름 r 줄의 가운데가 지나는 길: (길이, 앞뒤 u, 반지름)"""
    co = np.array(Polygon([(prof[0, 0], prof[0, 1] - 9), *map(tuple, prof), (prof[-1, 0], prof[-1, 1] - 9)]).buffer(r, 64).exterior.coords)[:-1]
    far = lambda p: int(np.argmin(np.abs(co[:, 0] - p[0]) + 1e3 * (co[:, 1] < p[1] + r - 1e-3)))      # noqa: E731
    co = np.roll(co, -far(prof[0]), axis=0)
    if co[5, 0] < co[0, 0]:
        co = np.roll(co[::-1], 1, axis=0)
    co = co[:far(prof[-1]) + 1]
    s = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(co, axis=0).T))])
    S = np.linspace(0.0, s[-1], n)
    return S, np.interp(S, s, co[:, 0]), np.interp(S, s, co[:, 1])


def rope_run(crv, d, mu, tu, td, off, start=0.0, push=0.0, hold=False, turns=1.5, dl=4.0, tol=1e-3, most=400, static=False):
    """crv: (큰, 작은) 풀리의 rope_curve. tu, td: 두 축이 기운 양(x, y) 여럿을 한꺼번에. off: 작은 풀리의 홈이 앞으로 어긋난 양. start: 처음 줄의 자리. push: 곧은 두 가닥의 가운데를 손끝으로 앞뒤로 민 거리(손을 떼고 돌림).
    static: 손으로 민 채 멈춘 자리만. turns: 큰 풀리의 바퀴. 돌려줌: 홈에 닿은 줄이 가운데에서 가장 멀리 간 거리(앞, 뒤)와 마지막 거리, 풀리마다"""
    N = len(tu)
    ax = lambda t: (lambda a: np.stack([(lambda x: x / np.linalg.norm(x, axis=1, keepdims=True))(np.stack([a[:, 2], 0 * a[:, 0], -a[:, 0]], 1)), a], 1))(np.c_[t, np.ones(N)] / np.linalg.norm(np.c_[t, np.ones(N)], axis=1, keepdims=True))      # noqa: E731
    Q = [np.stack([q[:, 0], np.cross(q[:, 1], q[:, 0]), q[:, 1]], -1) for q in (ax(np.asarray(tu, float)), ax(np.asarray(td, float)))]
    cen = np.zeros((N, 2, 3))
    cen[:, 0, 1], cen[:, 1, 2] = C, off
    ru, rd = GU + d / 2, GD + d / 2
    eu, ed = (math.acos(r / c[2].max()) + 0.02 for r, c in zip((ru, rd), crv))
    ends = ((-BETA, math.pi + BETA, eu, ru), (math.pi + BETA, 2 * math.pi - BETA, ed, rd))
    ts = [np.linspace(a - e, b + e, int((b - a + 2 * e) * r / dl) + 1) for a, b, e, r in ends]
    th, nu = np.concatenate(ts), len(ts[0])
    n = len(th)
    pid = np.repeat([0, 1], [nu, n - nu])
    Z, R = np.stack([c[1] for c in crv]), np.stack([c[2] for c in crv])
    M, ds = Z.shape[1], np.array([c[0][1] for c in crv])
    tz, tr = np.gradient(Z, axis=1) / ds[:, None], np.gradient(R, axis=1) / ds[:, None]
    zg = np.linspace(Z.min(1).max(), Z.max(1).min(), 1201)                    # 앞뒤 자리마다 홈의 높이(가운데에 가까운 쪽 길)
    Rz, Sz = np.stack([np.interp(zg, c[1], c[2]) for c in crv]), np.stack([np.interp(zg, c[1], c[0]) for c in crv])
    look = lambda T, i, w, p: T[p, i] * (1 - w) + T[p, i + 1] * w             # noqa: E731

    def at(s, p):
        q = np.clip(s / ds[p], 0, M - 1.001)
        i = q.astype(int)
        return [look(T, i, q - i, p) for T in (Z, R, tz, tr)]

    def over(z, p):
        q = np.clip((z - zg[0]) / (zg[-1] - zg[0]) * 1200, 0, 1199.999)
        i = q.astype(int)
        return look(Rz, i, q - i, p), look(Sz, i, q - i, p)
    z = np.repeat(np.broadcast_to(np.asarray(start, float), (N,))[:, None], n, 1)
    s = over(z, pid)[1]
    z, r = at(s, pid)[:2]
    lo, hi = np.array([e[0] for e in ends])[pid], np.array([e[1] for e in ends])[pid]
    free = (th < lo - 1e-9) | (th > hi + 1e-9)
    r = np.where(free, np.array([ru, rd])[pid] / np.cos(np.maximum(np.maximum(lo - th, th - hi), 0.0)), r)
    con = np.repeat(~free[None], N, 0)
    mu = np.broadcast_to(np.asarray(mu, float), (N,))[:, None]
    cols = [np.arange(k, n, 2) for k in (0, 1)]
    geo = [(c, pid[c], cen[:, pid[c]], np.stack([Q[p][:, :, :2] @ np.array([math.cos(th[j]), math.sin(th[j])]) for j, p in zip(c, pid[c])], 1), np.stack([Q[p][:, :, 2] for p in pid[c]], 1)) for c in cols]
    P = np.zeros((N, n, 3))
    mid = [np.array([k * (ru + rd) / 2 * math.cos(BETA), (C - (ru + rd) * math.sin(BETA)) / 2]) for k in (-1, 1)]
    F = [np.c_[np.tile(m, (N, 1)), np.broadcast_to(np.asarray(push, float), (N,))] for m in mid]
    EX, EZ, OO = (np.zeros((N, n, 3)) for _ in range(3))
    for c, _, o, ex, ez in geo:
        EX[:, c], EZ[:, c], OO[:, c] = ex, ez, o
    NN, row, ix = np.cross(EZ, EX), np.arange(N)[:, None], np.arange(n)[None]

    def put(g):
        P[:, g[0]] = g[2] + r[:, g[0]][..., None] * g[3] + z[:, g[0]][..., None] * g[4]

    def spans(hold):
        """벽에서 떨어진 마디는 앞뒤로 가장 가까운 닿은 마디 둘(또는 손끝)을 이은 곧은 줄 위에. 그 줄이 벽 속이면 벽에 닿은 마디가 됨"""
        A = np.maximum.accumulate(np.where(con, ix, -1), 1)
        B = np.minimum.accumulate(np.where(con, ix, n)[:, ::-1], 1)[:, ::-1]
        la, lb = A < 0, B >= n
        pa, pb = P[row, np.where(la, A[:, -1:], A)], P[row, np.where(lb, B[:, :1], B)]
        if hold:                                                              # 손끝 0 은 큰 풀리 끝과 작은 풀리 처음 사이, 1 은 작은 풀리 끝과 큰 풀리 처음 사이
            up = ix < nu
            for q, k, f in ((pb, up & ((B >= nu) | lb), 0), (pb, ~up & lb, 1), (pa, ~up & (A < nu), 0), (pa, up & la, 1)):
                q[k] = np.broadcast_to(F[f][:, None], q.shape)[k]
        D_ = pb - pa
        t = ((OO - pa) * NN).sum(-1) / np.where(con, 1.0, (D_ * NN).sum(-1))
        G = pa + t[..., None] * D_ - OO
        rs, zs, fr = (G * EX).sum(-1), (G * EZ).sum(-1), ~con
        h, sh = over(zs, pid)
        hit_ = fr & (rs < h)
        dz = float(np.abs(np.where(fr & ~hit_, zs - z, 0.0)).max())
        r[:], z[:] = np.where(fr, rs, r), np.where(fr, zs, z)
        if hit_.any():
            for _ in range(3):
                u, v, a, b = at(sh, pid)
                sh = sh + (zs - u) * a + (rs - v) * b
            u, v = at(sh, pid)[:2]
            z[:], r[:], s[:], con[:] = np.where(hit_, u, z), np.where(hit_, v, r), np.where(hit_, sh, s), con | hit_
        for g in geo:
            put(g)
        return dz

    def sweep(hold):
        worst = spans(hold)
        for c, p, o, ex, ez in geo:
            A, B, k0 = P[:, (c - 1) % n], P[:, (c + 1) % n], con[:, c]
            wa, wb = (1 / np.linalg.norm(P[:, c] - v, axis=2) for v in (A, B))
            G = (A * wa[..., None] + B * wb[..., None]) / (wa + wb)[..., None] - o      # 두 옆 마디에 같은 당김으로 끌려 설 자리
            rs, zs, s0 = (G * ex).sum(-1), (G * ez).sum(-1), s[:, c]
            z0, r0, a, b = at(s0, p)
            ft, fn = (zs - z0) * a + (rs - r0) * b, (zs - z0) * b - (rs - r0) * a
            s1 = np.where(k0, s0 + np.maximum(np.abs(ft) - mu * np.maximum(fn, 0.0), 0.0) * np.sign(ft), s0)      # 마찰을 넘는 만큼만 미끄러짐
            stay = k0 & (fn >= 0)
            z1, r1 = at(s1, p)[:2]
            worst = max(worst, float(np.abs(np.where(stay, z1 - z0, 0.0)).max()))
            z[:, c], r[:, c], s[:, c], con[:, c] = np.where(stay, z1, z[:, c]), np.where(stay, r1, r[:, c]), np.where(stay, s1, s0), stay
            put((c, p, o, ex, ez))
        return worst

    def far():
        q = np.where(con | (r - over(z, pid)[0] < dl ** 2 / 2 / np.array([ru, rd])[pid]), z, 0.0)      # 줄이 벽을 떠나는 데가 두 마디 사이일 수 있어, 한 걸음 안에서 떠난 마디도 닿은 것으로 봄(더 엄함)
        return np.stack([q[:, :nu].max(1), -q[:, :nu].min(1), q[:, nu:].max(1), -q[:, nu:].min(1)], 1)
    for g in geo:
        put(g)
    for _ in range(2000):
        if sweep(hold or static) < tol:
            break
    top, cnt = far(), []
    if static:
        return top, top
    for t in range(int(turns * 2 * math.pi * ru / dl)):
        for a, b in ((0, nu), (nu, n)):
            for v in (z, r, s, con):
                v[:, a:b] = np.roll(v[:, a:b], 1, axis=1)
            con[:, a], r[:, a], z[:, a] = False, 2 * r[:, a + 1] - r[:, a + 2], z[:, a + 1]
        for g in geo:
            put(g)
        for k in range(most):
            if sweep(hold) < tol:
                break
        cnt.append(k)
        top = np.maximum(top, far())
    rope_run.cnt = (np.mean(cnt), max(cnt))
    return top, far()


DIR8 = [(math.cos(k * 45.0 * DEG), math.sin(k * 45.0 * DEG)) for k in range(8)]


def worst_tilts():
    """두 풀리가 저마다 여덟 방향으로 틈만큼 다 기울고, 두 홈이 앞이나 뒤로 가장 많이 어긋난 128 가지"""
    q = [(p, k, o) for p in DIR8 for k in DIR8 for o in (SHIFT, -SHIFT)]
    return np.array([p for p, _, _ in q]) * TILT_U, np.array([k for _, k, _ in q]) * TILT_D, np.array([o for *_, o in q])


def curves(d, e=0.0):
    return rope_curve(groove(GU, e), d / 2), rope_curve(groove(GD, e), d / 2)


# 끼임 공통 셈(scratch/pinch/pinch_ref.py 를 그대로 옮김): 손 10 뉴턴이 천천히 손가락(지름 16)을 12 까지 누르는 힘
FING_D, SQUEEZE, PINCH_LIM = 16.0, 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                            # 좁은 자리를 다시 볼 때의 점 간격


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
        dw, r2 = (np.roll(w, -1) - w + math.pi) % (2 * math.pi) - math.pi, np.roll(r, -1, axis=0)
        wide = np.abs(dw) * far_[b] + np.linalg.norm(r2 - r, axis=1)
        if max(np.ptp(A[gb]), np.ptp(C[gb], axis=0).max(), np.ptp(C[ga], axis=0).max()) == 0:      # 나 는 가만히 있고 가 는 제자리에서 돌기만 함: 가 에서 보면 나 가 가 의 축 둘레로 도니, 축에서 가장 먼 점까지로 더 바짝 잡은 한도
            wide = np.minimum(wide, np.abs(dw) * (max(np.hypot(*(shapely.get_coordinates(G[b][0]) - C[ga][0]).T)) + 0.01))
        return wide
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
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히). 두 몸의 자세와 점이 모두 같으면(세 번째 몸만 다른 길) 앞서 잰 것을 그대로 씀"""
        who = memo.get("same")
        if who is not None:
            key = (a, b, half, J.tobytes(), *(q[bodies[o][0]].tobytes() for o in (a, b) for q in (A, C)))
            if key not in who:
                who[key] = slack_(a, b, J, near, cum)
            return who[key]
        return slack_(a, b, J, near, cum)

    def slack_(a, b, J, near, cum):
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


# ═════════════════ 손가락 끼임(굳은 부품끼리) ═════════════════
def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽(제 축이 원점), 앞면 높이). e: 윤곽이 한쪽으로 통통한 양. 곧은 줄 두 가닥은 안 늘어나는 굳은 막대로 봄(더 엄함)"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    y, t = YL + C, BAND_D[1]
    side = Polygon([(r * math.cos(BETA), h - r * math.sin(BETA)) for r, h in ((GD, YL), (GU, y), (GU + t, y), (GD + t, YL))])
    zs = ZM + BAND_D[1] / 2 + 2.5                                             # 가장 굵은 줄이 홈의 벽을 탄 것까지
    bar = lambda L_, q: box(q["rho"] - SKR, -L_ / 2, q["rho"] + SKR, L_ / 2)           # noqa: E731
    return {"작은 풀리": ("D", fat(circ(RD)), ZD1), "작은 풀리의 뒤 통": ("D", fat(circ(R_BK)), ZD0), "손잡이 팔": ("D", fat(arm_plan()), Z_K), "손잡이": ("D", fat(circ(KN, (R_K, 0.0))), HTOP),
            "작은 풀리의 가로 꼬치": ("D", fat(bar(SK_PL, RD_Z)), RD_Z["sk"] + SKR), "큰 풀리": ("U", fat(circ(RB)), ZU1), "큰 풀리의 가로 꼬치": ("U", fat(bar(SK_PU, RU_Z)), RU_Z["sk"] + SKR),
            "오른쪽 줄 가닥": ("fix", fat(orient(side)), zs), "왼쪽 줄 가닥": ("fix", fat(orient(affinity.scale(side, -1.0, 1.0, origin=(0, 0)))), zs),
            "받침판": ("fix", fat(base_plan()), Z_BASE), "받침 꼬치 돋움": ("fix", fat(unary_union([circ(6.0, K.hole(h)) for h in H_B])), SK_BACK + SK_AN),
            "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 64.0)}


# 줄과 함께 도는 풀리의 둘레와 곧은 가닥이 만나는 데는 굳은 두 몸이 닫히는 것이 아니라 줄이 손가락을 감아 누르는 것이라 nip_table() 에서 셈
BELT_PAIRS = {frozenset((p, s)) for p in ("큰 풀리", "작은 풀리") for s in ("오른쪽 줄 가닥", "왼쪽 줄 가닥")}


LEANS = ((0, 1), (90, 1), (270, 1), (0, 0), (90, 0), (180, 0))      # 왼쪽과 오른쪽이 거울이라 (180, 1) 은 (0, 1), (270, 0) 은 (90, 0) 을 비춘 것


def lean_pinch(az, world):
    """두 풀리가 틈과 뽑기 오차만큼 다 기울어 윤곽이 앞면 높이만큼 옆으로 밀리고 둘레도 0.3 크거나 작을 때의 끼임. az: 기운 쪽, world: 기운 쪽이 뒤판에 대해 그대로인가(줄이 당김), 부품과 함께 도는가(손이 밂)"""
    out = ({}, {})
    for e in (0.3, -0.3):
        for o, q in zip(out, pinch(e, (az, world))):
            for k, v in q.items():
                o[k] = max(o.get(k, (0.0,)), v)
    return out


def pinch(e=0.0, lean=None):
    """공통 셈(예외 없음: first=False, open_max=180). 손잡이 한 바퀴를 0.5도마다 두 쪽으로 본 뒤, 가장 센 자리마다 앞뒤 15도를 0.05도, 점 간격 0.03 mm 로 다시. 지름 16(12 까지)과 10(7.5 까지). 돌려줌 둘씩 {짝: (힘, 벌어진 각, 점, 손잡이 각)}"""
    B, out, off_, skip = nip_bodies(e), ({}, {}), {}, BELT_PAIRS
    if lean:                                                                  # 몸마다 앞면 높이가 달라 따로 밀림. 뒤판에 붙은 것과 한 풀리의 몸끼리는 뺌
        mid = {"D": (JD["z1"][0] + JD["z2"][1]) / 2, "U": (JU["z1"][0] + JU["z2"][1]) / 2}
        skip = BELT_PAIRS | {frozenset(p) for p in itertools.combinations(B, 2) if B[p[0]][0] == B[p[1]][0]}
        for nm, (gr, g, h) in list(B.items()):
            if gr != "fix":
                x = pol((h - mid[gr]) * (TILT_D if gr == "D" else TILT_U), lean[0])
                off_[f"{gr}:{nm}"] = x if lean[1] else (0.0, 0.0)
                B[nm] = (f"{gr}:{nm}", g if lean[1] else affinity.translate(g, *x), h)

    def run(ths, bodies, cyc, kw, o, memo=None, **fine):
        def place(gr, k):
            x = off_.get(gr, (0.0, 0.0))
            if gr[0] == "D":
                return ths[k] * DEG, (x[0], YL + x[1])
            return (0.0, (0.0, 0.0)) if gr == "fix" else (RATIO * ths[k] * DEG, (x[0], OU[1] + x[1]))
        d = abs(ths[1] - ths[0]) * DEG * R_K
        q = pinch_ref(bodies, place, len(ths), lambda a, b: np.full(len(ths), d), step=fine.get("step", 0.5), fine=fine.get("fine", FINE), cyclic=cyc, skip=skip, first=False, open_max=180.0, memo=memo, **kw)
        for k, v in q.items():
            if v["F"] > o.get(k, (0.0,))[0]:
                o[k] = (float(v["F"]), float(v["ang"]), v["pt"], round(float(ths[v["at"][0]]), 2))
    memo = {}                                                                 # 두 손가락이 같은 자세를 보니 놓인 윤곽과 두 몸 사이 거리는 한 번만 셈
    for o, kw in zip(out, ({}, dict(fing=10.0, squeeze=7.5))):
        run(np.arange(180) * 2.0 if lean else np.arange(720) * 0.5, B, True, kw, o, step=1.0 if lean else 0.5, memo=memo)
        for k in [k for k in o if not lean or o[k][0] > PINCH_LIM / 2]:
            c = o[k][3]
            run(np.arange(c - 15.0, c + 15.0, 0.05), {q: B[q] for q in k}, False, kw, o, step=0.03, fine=0.03)
    return out


def rim_gap():
    """손잡이 팔과 손잡이가 큰 풀리의 테 앞을 지날 때 앞에서 본 가장 좁은 틈(둘레와 축 사이가 0.3 씩 나쁠 때)"""
    return C - RB - (R_K + KN), C - 0.3 - (RB + 0.3) - (R_K + KN + 0.3)


# ═════════════════ 입체로 확인 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for t in range(0, 360, 30) for m in movers(float(t)).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")] + [rope_solid(BAND_D[1]).bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def _over():
    """모든 부품·꼬치·줄·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수)"""
    st, worst, who, n, B = statics(), 0.0, "", 0, {f"굵기 {d:g} 줄": rope_solid(d) for d in (*BAND_D, BD)}
    todo = [(f"{a}~{b}", st[a], st[b]) for a, b in itertools.combinations(st, 2) if {a, b} != {"뒤판", "바닥판"}] + [(f"{a}~{b}", B[a], st[b]) for a in B for b in st]
    for t in np.arange(0.0, 360.0, 7.5):
        m = movers(float(t))
        n += 1
        todo += [(f"{a}~{b}(손잡이 {t:.0f}도)", m[a], st[b]) for a in m for b in st] + [(f"{a}~{b}(손잡이 {t:.0f}도)", m[a], m[b]) for a, b in itertools.combinations(m, 2)] + [(f"{a}~{b}(손잡이 {t:.0f}도)", B[a], m[b]) for a in B for b in m]
    for nm, a, b in todo:
        v = hit(a, b)
        if v > worst:
            worst, who = v, nm
    return worst, who, n


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


def keep_report():
    """앞으로 당길 때 풀리마다 (처음 닿는 거리의 최소, 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    out = {}
    for t in range(0, 360, 30):
        d = movers(float(t))
        for k in ("작은 풀리", "큰 풀리"):
            z, v = _first(d[k] + d[f"{k}의 가로 꼬치"], [base_asm()])
            q = out.get(k, (9.0, 0.0, 1e9))
            out[k] = (min(q[0], z), max(q[1], z), min(q[2], v))
    return out


def wrong_report():
    """틀리게 끼우기: 큰 풀리를 뒤집거나, 두 풀리를 서로 바꿔 끼우거나, 받침판을 위아래로 뒤집을 때 {이름: 겹치는 부피의 최소}. 풀리는 뒤로 얼마나 들어가든 가로 꼬치가 기둥의 홈에 들어갈 수 있는 자리가 하나도 없는지 0.1 mm 마다 봄"""
    b, out = base_asm(), {}
    post = {"작은 풀리 기둥": ((0.0, YL), RD_Z), "큰 풀리 기둥": (OU, RU_Z)}
    big, small = big_local() + pin(SK_PU, RU_Z), drive_local() + pin(SK_PL, RD_Z)
    for nm, m, k in (("큰 풀리를 작은 풀리 기둥에", big, "작은 풀리 기둥"), ("작은 풀리를 큰 풀리 기둥에", small, "큰 풀리 기둥"), ("큰 풀리를 뒤집어", big.rotate((180.0, 0.0, 0.0)), "큰 풀리 기둥"), ("작은 풀리를 뒤집어", small.rotate((180.0, 0.0, 0.0)), "작은 풀리 기둥")):
        o, z = post[k]
        n = m.translate((*o, 0.0))
        s = -n.bounding_box()[2] + Z_BASE
        # 가로 꼬치가 기둥의 굵은 데보다 뒤에 있을 때만 붙들리므로, 거기까지 들어간 자리만 봄
        zk = RU_Z["sk"] if "큰 풀리를" in nm else RD_Z["sk"]
        zk = -zk if "뒤집어" in nm else zk
        out[nm] = min([hit(n.translate((0.0, 0.0, float(t))), b) for t in np.arange(s, s + 60.0, 0.1) if zk + t < z["lip"]] or [99.0])
    f = b.rotate((0.0, 0.0, 180.0)).translate((0.0, 180.0, 0.0))              # 뒤판 구멍은 세로 90 mm 를 가운데로 위아래가 같음
    out["받침판을 위아래로"] = hit(f, statics()["바닥판"])
    return out


def tilt_solid(m, th, az, c):
    m = m.translate(tuple(-x for x in c)).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


def tilt_gaps():
    """두 풀리를 구멍 틈과 기둥이 기운 만큼 여덟 방향으로 기울이고 뒤로 끝까지 밀었을 때 이웃과의 가장 가까운 거리. 제 기둥과 낮은 턱은 늘 닿으므로 뺌"""
    st, best = statics(), (9e9, "")
    for t in range(0, 360, 30):
        d = movers(float(t))
        D = d["작은 풀리"] + d["작은 풀리의 가로 꼬치"]
        for az in range(0, 360, 45):
            for nm, m, c, th, z in (("큰 풀리", d["큰 풀리"] + d["큰 풀리의 가로 꼬치"], (*OU, (JU["z1"][0] + JU["z2"][1]) / 2), TILT_U, RU_Z), ("작은 풀리", D, (0.0, YL, (JD["z1"][0] + JD["z2"][1]) / 2), TILT_D, RD_Z)):
                x = tilt_solid(m, th / DEG, az, c).translate((0.0, 0.0, -AX)) - _cyl(z["rr"] + 0.6, 0.0, 90.0, c[0], c[1])
                for k, o in [*st.items(), *([("작은 풀리", D)] if nm == "큰 풀리" else [])]:
                    if _bb_hit(x, o, min(best[0], 6.0)):
                        best = min(best, (float(x.min_gap(o, min(best[0] + 0.01, 6.0))), f"{nm}~{k}"), key=lambda q: q[0])
    return best


def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리(한 바퀴), 제 몸의 손잡이 팔 앞면까지의 거리(팔 앞면은 평평하고, 거기서 튀어나온 것이 없는지 입체로 봄)"""
    st, best = {**statics()}, (99.0, "")
    st["받침판"] = st["받침판"] - _cyl(RD_Z["pr"] + 0.1, 10.0, 90.0, 0.0, YL)      # 작은 풀리의 기둥은 앞이 막힌 통 속
    B = rope_solid(BAND_D[1])
    ropes = {f"오링({z:+.1f})": B.translate((0.0, 0.0, z)) for z in (-2.5, 0.0, 2.5)}
    for t in range(0, 360, 10):
        d = {**st, **ropes, **{k: m for k, m in movers(float(t)).items() if k != "작은 풀리"}}
        q = pol(R_K, t, (0.0, YL))
        for a in range(0, 360, 45):
            f = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN + FING_D / 2, a, q), 32)
            for nm, m in d.items():
                if _bb_hit(f, m, min(best[0], 40.0)):
                    best = min(best, (float(f.min_gap(m, 40.0)), nm), key=lambda q: q[0])
    own = (drive_local() - _cyl(KN + RFK + 0.1, Z_K - 1.0, 90.0, R_K, 0.0)).bounding_box()[5]      # 손잡이와 그 뿌리의 둥글림을 뺀 제 몸에서 가장 앞으로 나온 데
    return best, HTOP - FING_L - own


# ═════════════════ 보임(실제 입체에 눈길을 쏘아 셈) ═════════════════
EYE = tuple(np.array([3.3, 2.5 - 2.12, 1.6 - 0.10]) * SC + np.array([0.0, OU[1], ZM]))      # 원본 모델에서 처음 보는 눈의 자리(큰 풀리의 홈 가운데에서 본 자리를 같은 비로)


def visible(P, solids, eye):
    """점마다 눈에서 곧게 그은 줄이 입체에 안 막히는가(점 바로 앞 0.2퍼센트는 뺌)"""
    o, out = np.array(eye, float), []
    for p in np.asarray(P, float):
        q = o + (p - o) * (1 - 2e-3)
        out.append(not any(m.ray_cast(tuple(o.tolist()), tuple(q.tolist())) for m in solids))
    return np.array(out)


def seen(turns=24):
    """요점마다 보이는 몫의 한 바퀴 최소(원본 모델을 처음 볼 때의 눈 자리에서, 눈 쪽을 보는 면에서 셈): 두 풀리에 감긴 줄의 홈 밖을 보는 쪽 반, 줄 옆으로 드러난 홈의 벽, 도는 것을 보는 골"""
    eye, out, b, r = np.array(EYE), {}, BETA / DEG, BD / 2

    def ring(o, a0, a1, pts):
        """옆모습의 점 [(반지름, 앞뒤 u, 바깥쪽 방향(반지름 쪽, 앞뒤 쪽))] 을 a0~a1 도로 돌린 것 가운데 눈 쪽을 보는 점"""
        P = []
        for (R, u, nr, nu), a in itertools.product(pts, np.arange(a0, a1, 2.0)):
            c, s = math.cos(a * DEG), math.sin(a * DEG)
            p = np.array([o[0] + R * c, o[1] + R * s, ZM + u])
            if np.array([nr * c, nr * s, nu]) @ (eye - p) > 0:
                P.append(p)
        return P

    def rope(bot):
        return [(bot + r + (r + 0.05) * math.cos(t), (r + 0.05) * math.sin(t), math.cos(t), math.sin(t)) for t in np.radians(np.arange(-90.0, 91.0, 15.0))]

    def wall(bot):
        g, q = groove(bot), []
        for (u0, r0), (u1, r1) in zip(g[1:-1], g[2:-1]):
            n = np.array([-(u1 - u0), r1 - r0]) / math.hypot(u1 - u0, r1 - r0) * -1.0      # 살 바깥쪽(반지름, 앞뒤)
            for k in np.linspace(0.0, 1.0, 5):
                u, R = u0 + k * (u1 - u0) , r0 + k * (r1 - r0)
                if R > bot + BD * 0.75:                                       # 줄에 덮이지 않은 벽
                    q.append((R + 0.05 * n[0], u + 0.05 * n[1], n[0], n[1]))
        return q
    items = {"큰 풀리에 감긴 줄": ring(OU, -b, 180 + b, rope(GU)), "작은 풀리에 감긴 줄": ring((0.0, YL), 180 + b, 360 - b, rope(GD)), "큰 풀리 홈의 벽": ring(OU, -b, 180 + b, wall(GU))}
    for t in range(turns):
        th = 360.0 / RATIO * t / turns
        m = [*movers(th).values(), *(v for k, v in statics().items() if k != "뒤판"), rope_solid()]
        for nm, P in items.items():
            out[nm] = min(out.get(nm, 1.0), float(visible(P, m, eye).mean()))
        ln = [[(*pol(R, big_ang(th) + 120.0 * i, OU), ZU1 + 0.15) for R in np.linspace(14.0, RB - 3.0, 15)] for i in range(len(MARKS))]
        k = "도는 것을 보는 골 셋 가운데 가장 덜 보이는 것"
        out[k] = min(out.get(k, 1.0), min(float(visible(P, m, eye).mean()) for P in ln))
    return out


def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(90.0), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_: max(most(m.translate(tuple(float(t) * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, 1.0))      # noqa: E731
    fw, si = (0.0, 0.0, 1.0), (1.0, 0.0, 0.0)
    cur = [st["뒤판"], st["바닥판"]]
    todo = [("받침판", st["받침판"], fw, 45.0)] + [(f"받침 꼬치 {h}", st[f"받침 꼬치 {h}"], fw, 20.0) for h in H_B]
    todo += [("작은 풀리", mv["작은 풀리"], fw, 60.0), ("작은 풀리의 가로 꼬치", mv["작은 풀리의 가로 꼬치"], si, 60.0), ("큰 풀리", mv["큰 풀리"], fw, 60.0), ("큰 풀리의 가로 꼬치", mv["큰 풀리의 가로 꼬치"], si, 80.0), ("오링", rope_solid(), fw, 0.0)]      # 오링은 늘여서 걸므로 다 걸린 자리의 겹침만
    for nm, m, d, L_ in todo:
        out.append((nm, slide(m, cur, d, L_)))
        cur.append(m)
    return out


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


def hook_need():
    """오링을 큰 풀리의 테 끝으로 넘길 때: 온 둘레가 다 테 끝에 얹혔다고 볼 때(가장 많이 늘어남) 처음 길이에서 늘어나는 비와, 가장 센 오링 두 가닥을 당기는 힘"""
    d = BAND_D[1]
    v = path_len(RB + d / 2, GD + d / 2) / BAND_NAT[0]
    return v, 2 * math.pi * d * d / 4 * BAND_E[1] / 3 * (v - 1 / v ** 2)


# ═════════════════ 줄이 홈에서 안 벗어남(도는 줄 흉내) ═════════════════

def lip_room(crv):
    """줄의 가운데가 앞뒤로 이만큼 가면 줄이 홈의 입술에 올라탐(두 풀리의 앞, 뒤 순서)"""
    out = []
    for S, u, r in crv:
        top = r > r.max() - 1e-3
        out += [float(u[top & (u > 0)].min()), float(-u[top & (u < 0)].max())]
    return out


def same_walls():
    """홈의 앞 벽과 뒤 벽이 거울에 비춘 꼴인지(아니면 멈춤)"""
    if max(float(np.abs(g + g[::-1] * [1, -1]).max()) for e in (0.0, 0.3, -0.3) for g in (groove(GU, e), groove(GD, e))) > 1e-9:
        raise RuntimeError("홈의 두 벽이 다름")


def stay_rows(e):
    """홈이 e 만큼 좁을 때 [(굵기, 뽑기 오차, 마찰, 입술까지의 거리 넷, 한 바퀴 반 도는 동안 가장 멀리 간 거리 넷)]. 홈의 두 벽이 같은 꼴이라 어긋난 쪽이 반대인 64가지는 거울짝이어서 한쪽만 셈"""
    same_walls()
    tu, td, off = (q[worst_tilts()[2] > 0] for q in worst_tilts())
    out = []
    for d, mu in itertools.product(BAND_D, (0.2, 0.5, 0.77)):
        c = curves(d, e)
        q = rope_run(c, d, mu, tu, td, off)[0].max(0)
        out.append((d, e, mu, lip_room(c), [float(max(q[i], q[i ^ 1])) for i in range(4)]))      # 거울짝의 앞은 이쪽의 뒤
    return out


def push_rows():
    """멈춘 채 줄의 두 가닥 가운데를 5 mm 앞뒤로 밀었을 때와, 손을 떼고 큰 풀리를 한 바퀴 돌린 뒤: [(민 거리, 마찰, 입술까지, 밀었을 때, 도는 동안 가장 멀리)]"""
    tu, td, off = worst_tilts()
    out = []
    for x, d, mu in itertools.product((5.0,), BAND_D, (0.2, 0.77)):
        c = curves(d)
        out.append((x, d, mu, lip_room(c), rope_run(c, d, mu, tu, td, off, push=x, static=True)[0].max(0).tolist(), rope_run(c, d, mu, tu, td, off, push=x, turns=1.0)[0].max(0).tolist()))
    return out


def hold_rows(d):
    """손끝으로 줄의 두 가닥 가운데를 민 채 그대로 두고 큰 풀리를 한 바퀴 반 돌림: [(민 거리, 굵기, 마찰, 입술까지, 가장 멀리)]. 두 벽이 같은 꼴이고 기운 128가지도 앞뒤로 짝이 맞아, 뒤로 미는 것은 앞으로 미는 것을 거울에 비춘 것"""
    tu, td, off = worst_tilts()
    c, out = curves(d), []
    same_walls()
    for x, mu in itertools.product((5.0,), (0.2, 0.77)):
        out.append((x, d, mu, lip_room(c), rope_run(c, d, mu, tu, td, off, push=x, hold=True)[0].max(0).tolist()))
    return out


def flat_rows():
    """홈이 없고 평평한 둘레라면: 같은 기울기에서 큰 풀리 세 바퀴 안에 줄이 테의 끝까지 걸어 나간 것의 몫"""
    tu, td, off = worst_tilts()
    f = lambda bot, a, b: rope_curve(np.array([(-a, bot), (-1.0, bot), (1.0, bot), (b, bot)]), BD / 2)      # noqa: E731
    t = rope_run((f(GU, HW, HW), f(GD, HW, HW)), BD, 0.5, tu, td, 0 * off, turns=3.0)[0]
    lim = HW - 0.05
    return float((t > lim).any(1).mean())


def fine_rows():
    """가장 멀리 간 셋을 걸음 4, 2, 1 mm 로(힘을 푸는 끝맺음도 함께 줄여) 다시: 걸음마다 가장 멀리 간 거리 셋"""
    tu, td, off = worst_tilts()
    c = curves(BAND_D[0])
    i = np.argsort(-rope_run(c, BAND_D[0], 0.77, tu, td, off)[0].max(1))[:3]
    return [rope_run(c, BAND_D[0], 0.77, tu[i], td[i], off[i], dl=dl, tol=tol, turns=1.0)[0].max(1).tolist() for dl, tol in ((4.0, 1e-3), (2.0, 3e-4), (1.0, 1e-4))]


def big_make():
    """막힌 앞면을 바닥에"""
    return _flat(big_local().rotate((180.0, 0.0, 0.0)))


def small_make():
    return _flat(drive_local())


def base_make():
    return _flat(base_asm())


PARTS = [
    dict(file="257-base.stl", label="받침판(기둥 둘이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="257-big.stl", label="큰 풀리(둘레에 둥근 홈이 있어요)", count=1, make=big_make, pose="골이 있는 막힌 앞면을 바닥에 놓고 움푹한 뒤쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="257-small.stl", label="작은 풀리(손잡이가 한 몸)", count=1, make=small_make, pose="큰 구멍이 있는 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_PL, count=1, use="작은 풀리 꼬치(기둥의 홈에 걸려 작은 풀리가 못 나오게 막아요)", at=["작은 풀리 옆 구멍"]),
    dict(len=SK_PU, count=1, use="큰 풀리 꼬치(기둥의 홈에 걸려 큰 풀리가 못 나오게 막아요)", at=["큰 풀리 옆 구멍"]),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = [(f"오링(단면이 둥근 고무 고리, 검은 니트릴 고무, 경도 70): 안지름 {BAND_ID[0]:g}~{BAND_ID[1]:g} mm, 굵기 {BAND_D[0]:g}~{BAND_D[1]:g} mm. 보기: 안지름 88 에 굵기 2, 규격 S-90(안지름 89.5 에 굵기 2)", "1개(여분 1개)")]


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)

GUIDE = dict(
    principle="풀리는 줄을 걸어 돌리는 바퀴예요. 둥근 홈 풀리는 둘레에 둥글게 파인 홈이 있어요. 둥근 줄이 그 홈에 쏙 들어가 앉아요. "
              "작은 풀리를 돌리면 줄과 풀리 사이의 마찰(서로 미끄러지지 않게 버티는 힘)이 줄을 끌고, 줄이 큰 풀리를 돌려요. 두 풀리는 같은 쪽으로 돌아요. "
              f"작은 풀리를 {1 / RATIO:.1f}바퀴쯤 돌리면 큰 풀리가 한 바퀴 돌아요. "
              "홈의 벽은 줄의 양옆을 감싸요. 줄이 옆으로 가려고 하면 벽을 타고 올라가야 해요. 그런데 줄은 팽팽하게 당겨져 있어서 다시 홈 바닥으로 내려와요. 그래서 줄이 옆으로 벗어나지 않아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 긴 기둥이 아래에, 짧은 기둥이 위에 와야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"뒤판을 책상에 눕혀요. 작은 풀리를 아래쪽 긴 기둥에 끝까지 끼워요. 손잡이가 위쪽(큰 풀리 쪽)을 보게 돌려요. 작은 풀리의 뒤쪽 통 옆에 구멍이 있어요. {SK_PL} mm 꼬치 1개를 오른쪽에서 이 구멍에 밀어 넣어요. 양쪽으로 똑같이 나오게 해요. 꼬치가 기둥의 홈에 걸려서 풀리가 안 빠져요.",
        f"큰 풀리를 골이 있는 막힌 면이 앞으로 오게 들어요. 위쪽 짧은 기둥에 끝까지 끼워요. 넓은 골이 위를 보게 돌려요. 큰 풀리 뒤쪽 통 옆의 구멍에 {SK_PU} mm 꼬치 1개를 오른쪽에서 밀어 넣어요. 남은 꼬치로 밀면 쉬워요. 양쪽으로 똑같이 나오게 해요.",
        "오링은 단면이 둥근 고무 고리예요. 이것이 둥근 줄이 돼요. 오링을 손잡이 앞으로 넘겨서 작은 풀리의 홈에 먼저 걸어요. 꼬이지 않게 펴요. 위쪽을 늘여 큰 풀리의 홈 한쪽에 걸쳐요. 큰 풀리를 손으로 천천히 돌리면 오링이 홈으로 다 들어가요. 뒤판을 다시 세워요.",
        "손잡이를 두 손가락으로 쥐고 천천히 돌려요. 큰 풀리도 같은 쪽으로 돌아요. 큰 풀리의 앞면에 넓은 골이 하나, 좁은 골이 두 개 있어요. 넓은 골을 보면서, 큰 풀리가 한 바퀴 도는 동안 손잡이를 몇 바퀴 돌렸는지 세어 보세요. 2.1바퀴에서 2.2바퀴쯤 돌려야 해요. 고무가 조금 늘어나서 풀리 크기로 셈한 것보다 아주 조금 더 돌려요. 반대로도 돌려 보세요. 도는 동안 줄과 풀리 사이에는 손가락을 넣지 않아요.",
        f"손잡이를 멈춰요. 두 풀리 사이에 곧게 뻗은 줄의 가운데를 손끝으로 {PUSH} mm쯤 앞으로 밀어요. 가운데는 밀리지만, 풀리에 감긴 줄은 홈의 벽에 막혀 밖으로 안 나와요. 손을 떼고 손잡이를 돌려 보세요. 줄이 홈 안에서 그대로 돌아요. 뒤로도 밀어 보세요. 손잡이를 천천히 돌리면서 똑같이 {PUSH} mm쯤 밀어도 줄은 벗겨지지 않아요. 훨씬 세게 밀면 벗겨질 수 있어요. 미는 손끝은 두 풀리에서 떨어진 가운데에만 대요.",
    ],
    ask=["줄의 가운데를 밀었을 때, 풀리에 감긴 줄은 왜 홈 밖으로 나오지 않나요?",
         "둘레에 홈이 없고 평평하다면, 도는 동안 둥근 줄은 어떻게 될까요?"],
    simplify=[
        "두 풀리에서 줄이 감기는 크기와 축 사이의 비는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 두 풀리에 모두 둥근 홈이 있는 것도 같아요.",
        f"줄을 더 가늘게 했어요. 모델을 같은 크기로 키우면 줄의 굵기가 {2 * M_ROPE * SC:.0f} mm예요. 그렇게 굵은 고리는 너무 뻣뻣해서 {BAND_D[0]:g}~{BAND_D[1]:g} mm짜리 오링을 써요. 홈도 줄에 맞춰 작게 했어요. 그래도 두 풀리가 도는 비는 같아요.",
        f"모델의 홈은 반원이에요. 여기서는 바닥만 둥글고 양쪽 벽의 위쪽을 45도로 벌렸어요. 받치는 기둥 없이 뽑고, 돌리면서 줄을 밀어도 줄이 벽을 안 넘게 하려고 그랬어요. 홈의 깊이는 {DEP:.1f} mm로, 줄이 다 들어가요.",
        f"풀리의 폭은 {2 * HW:.1f} mm예요. 모델을 같은 크기로 키우면 {M_W * SC:.0f} mm예요. 줄이 가늘어진 만큼 좁혔어요.",
        "모델에는 줄을 팽팽하게 하는 장치가 없어요. 여기서는 고무로 된 오링이 늘어나면서 스스로 팽팽해져요.",
        "3D 설계에서는 풀리가 저절로 돌아요. 여기서는 작은 풀리에 손잡이를 붙여 손으로 돌려요.",
        "모델의 큰 풀리는 가운데 얇은 판이 테를 잡아 줘요. 여기서는 판을 앞쪽 끝으로 옮겼어요. 그래야 받치는 기둥 없이 뽑을 수 있어요. 앞면의 골 세 개는 도는 것을 보려고 넣은 것으로, 책에는 없어요.",
        "모델에는 테를 잘라 홈의 단면을 보여 주는 자리가 있어요. 여기서는 자르지 않았어요. 자르면 도는 동안 줄이 그 자리에 걸려요. 홈은 옆에서 보면 보여요.",
        "모델의 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요. 두 기둥의 굵기가 달라서, 두 풀리를 서로 바꿔 끼우면 끝까지 안 들어가요.",
    ],
    note="세 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "받침판 뒷면과 기둥 속에 보이는 가는 틈은 벽을 더 만들어 기둥을 튼튼하게 하려고 일부러 낸 거예요. 메우지 않아요. "
         "두 풀리의 홈에 거스러미가 있으면 사포로 살살 다듬어요. 기름이나 물이 묻으면 줄이 미끄러져요. "
         f"오링은 공구 가게나 인터넷에서 안지름과 굵기로 골라요. 안지름 {BAND_ID[0]:g}~{BAND_ID[1]:g} mm, 굵기 {BAND_D[0]:g}~{BAND_D[1]:g} mm 안에서 고르면 돼요. 이보다 크거나 가늘면 줄이 미끄러질 수 있고, 작거나 굵으면 돌리기 힘들어요. 집에 있는 노란 고무줄은 납작하고 많이 늘어나서 맞지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def force_rows():
    """잠김, 손 힘, 줄의 여유, 덜 도는 몫, 말려드는 손가락을 한꺼번에"""
    ends = [(BAND_D[0], pulls()[0]), (BAND_D[1], pulls()[1])]
    every = [(d, r * pull(n, e, d)) for n in BAND_NAT for e in BAND_E for d in BAND_D for r in (RELAX, 1.0)]
    slip = {m: min(drive_ratio(d, T, m, m) for d, T in ends + every) for m in MUS}
    mix = min(drive_ratio(d, T, 0.2, 0.77) for d, T in ends + every)
    rim_load = {m: min((grip_rope(T, m) * (GU + d / 2) - turn_need(T, m)) / RB for d, T in ends) for m in MUS}
    cr = [creep(n, e, d, r, m) for n in BAND_NAT for e in BAND_E for d in BAND_D for r in (RELAX, 1.0) for m in (0.2, 0.3, 0.5)]
    hand = {m: (hand_need(m), max(hand_need(m, z, *v) for z in (False, True) for v in SLANT.values())) for m in (0.0, 0.2, 0.3, 0.5)}
    return dict(lock={k: (float(v[0]), v[1]) for k, v in locks().items()}, slip=slip, mix=mix, load=rim_load, creep=(float(min(cr)), float(max(cr))), hand=hand, nip={e: nip_table(e) for e in (0.0, 0.3, -0.3)}, strand=strand_max(), hook=hook_need())


SOFT_JOBS = [f"post_soft('{w}', {m}, {k})" for w in ("작은 풀리", "큰 풀리") for m, k in ((1.5, 1.0), (2.0, CORE), (3.0, CORE))] + [f"stub_soft({m}, {k})" for m, k in ((1.5, 1.0), (2.0, CORE), (3.0, CORE))]
FE_JOBS = [f"post_fe('{w}', {m})" for w in ("작은 풀리", "큰 풀리") for m in (2, 4)]
JOBS = ("fe_all('작은 풀리')", "fe_all('큰 풀리')", "stay_rows(0.0)", "stay_rows(0.3)", "stay_rows(-0.3)", "push_rows()", *(f"hold_rows({d})" for d in BAND_D), *(f"lean_pinch({a}, {w})" for a, w in LEANS), "pinch(0.0)", "pinch(0.3)", "pinch(-0.3)", "fine_rows()", "tilt_gaps()", "stress_rows()", "force_rows()", "seen()", "_over()", "keep_report()", "wrong_report()", "assembly_path()", "finger_gap()", "flat_rows()")      # 오래 걸리는 것부터


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n206 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:      # 한 번에 둘씩(환경 변수로만 늘림)
        procs = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env), JOBS))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    out = {j: pickle.loads(q.stdout) for j, q in zip(JOBS, procs)}
    return out | out[JOBS[0]] | out[JOBS[1]]


def groove_measured():
    """실제 입체를 앞뒤로 0.1 mm 마다 잘라 잰 홈: 풀리마다 (바닥 반지름, 바닥 둘레 1.6 mm 에 맞춘 둥근 반지름, 앞 입술 반지름, 뒤 입술 반지름, 홈의 자리)"""
    out = {}
    for nm, m, z0, z1 in (("큰 풀리", big_local(), ZU0, ZU1), ("작은 풀리", drive_local(), ZD0, ZD1)):
        zs = np.arange(z0 + 0.05, z1, 0.1)
        r = np.array([max(shapely.get_coordinates(K.D.man_slice(m, float(z)).intersection(box(-99.0, -99.0, 0.0, 99.0)))[:, 0].min() * -1.0, 0.0) for z in zs])
        i = int(np.argmin(r))
        k = np.abs(zs - zs[i]) < 1.6
        q = np.linalg.lstsq(np.c_[2 * zs[k], 2 * r[k], np.ones(k.sum())], zs[k] ** 2 + r[k] ** 2, rcond=None)[0]
        out[nm] = (float(r[i]), float(math.sqrt(q[2] + q[0] ** 2 + q[1] ** 2)), float(r[-1]), float(r[0]), float(q[0]))
    return out


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t))                 # noqa: E731
    neg = lambda t: re.sub(r"(?<![\d~a-zA-Z])-(?=\d)", "빼기 ", t)            # noqa: E731
    x0, x1, y0, y1 = extent()
    add("자리: 꼬치가 뒤판 구멍에, 도는 부품과 줄과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        neg(f"받침 꼬치 {'·'.join(H_B)}. 두 축은 받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨(세로 {YL:g} 과 {OU[1]:.1f}). 도는 동안 가로 {x0:.1f} 부터 {x1:.1f}, 세로 {y0:.1f} 부터 {y1:.2f} mm(뒤판 {K.BOARD_X[0]:g} 부터 {K.BOARD_X[1]:g}, {K.BASE_TOP:g} 부터 {K.BOARD_Y[1]:g})"))
    GM = groove_measured()
    add("원본과 같은 짜임: 두 풀리 모두 둥근 홈, 둥근 줄, 같은 쪽으로, 도는 비", all(abs(v[0] - b) < 0.06 and abs(v[1] - RG) < 0.15 and min(v[2], v[3]) - v[0] > BAND_D[1] and abs(v[4] - ZM) < 0.06 for v, b in zip(GM.values(), (GU, GD))) and abs(C - M_C * SC) < 1e-9 and abs(RATIO / RATIO0 - 1) < 1e-6 and f"{1 / RATIO:.1f}바퀴쯤" in GUIDE["principle"],
        "입체를 0.1 mm 마다 잘라 잰 홈: " + ", ".join(f"{k} 바닥 반지름 {v[0]:.2f}, 바닥의 둥근 반지름 {v[1]:.2f}, 깊이 {min(v[2], v[3]) - v[0]:.2f}" for k, v in GM.items()) + f". 줄의 반지름 {BAND_D[0] / 2:g}~{BAND_D[1] / 2:g} 보다 홈이 더 둥글고, 줄이 테 끝보다 안쪽에 다 들어감. 줄 가운데의 반지름 {RUB:.2f} 과 {RDB:.2f}, 축 사이 {C:.1f} 는 원본의 {SC:g}배. 작은 풀리 한 바퀴에 큰 풀리 {RATIO:.4f}바퀴(원본 {RATIO0:.4f})")
    SR, PS, FN, flat = [q for e in (0.0, 0.3, -0.3) for q in J[f"stay_rows({e})"]], J["push_rows()"], J["fine_rows()"], J["flat_rows()"]
    FR = J["force_rows()"]
    # 줄의 가운데가 입술에 올라타는 거리까지 남은 몫
    w = max(SR, key=lambda q: max(a / b for a, b in zip(q[4], q[3])))
    kk = max(range(4), key=lambda i: w[4][i] / w[3][i])
    add("요점: 둥근 홈이 줄을 옆으로 안 놓침. 두 기둥이 0.3 mm 씩 기울고 두 풀리가 구멍 틈만큼 다 기울고 두 홈이 앞뒤로 어긋나도 줄이 홈의 입술까지 못 올라감", all(a < b for q in SR for a, b in zip(q[4], q[3])),
        f"기운 방향 여덟에 여덟, 어긋난 쪽 둘의 128가지를 줄 굵기 {BAND_D[0]:g}·{BAND_D[1]:g}, 홈이 0.3 좁거나 넓을 때, 마찰 0.2·0.5·0.77 로 큰 풀리 한 바퀴 반씩 돌려 봄(앞뒤로 거울짝인 것은 한쪽만 셈). 큰 풀리 기운 각 {TILT_U / DEG:.2f}도, 작은 풀리 {TILT_D / DEG:.2f}도, 어긋남 {SHIFT:.1f} mm. 가장 아슬한 것은 굵기 {w[0]:g}, 마찰 {w[2]:g} 에서 {('큰 풀리 앞쪽', '큰 풀리 뒤쪽', '작은 풀리 앞쪽', '작은 풀리 뒤쪽')[kk]}으로 {w[4][kk]:.2f} mm(입술은 {w[3][kk]:.2f}). 같은 기울기에서 둘레가 평평하면 큰 풀리 세 바퀴 안에 {100 * flat:.0f}퍼센트가 테 끝까지 밀려남")
    add("위의 흉내에 까닭이 있음: 홈을 없애면(평평한 둘레) 줄이 벗겨지는 경우가 있음", flat > 0.1, f"128가지 가운데 {100 * flat:.0f}퍼센트(마찰 0.5)")
    p = max(PS, key=lambda q: max(a / b for v in q[4:6] for a, b in zip(v, q[3])))
    add(f"요점 실험: 멈춘 채 곧은 줄의 가운데를 5 mm 밀어도(글은 {PUSH} mm) 감긴 줄이 홈의 입술까지 못 올라가고, 손을 떼고 돌리면 홈 안에서 돎", all(a < b for q in PS for v in q[4:6] for a, b in zip(v, q[3])) and PUSH < 5 and f"{PUSH} mm쯤 앞으로" in GUIDE["steps"][6],
        f"두 가닥을 한꺼번에 앞으로(두 벽이 같은 꼴이라 뒤로 미는 것은 거울에 비춘 것), 위와 같은 128가지 기울기, 줄 굵기 둘, 마찰 0.2·0.77. 밀고 있을 때 입술까지의 거리 가운데 많아야 {100 * max(a / b for q in PS for a, b in zip(q[4], q[3])):.0f}퍼센트까지, 손을 떼고 큰 풀리를 한 바퀴 돌리는 동안 많아야 {100 * max(a / b for q in PS for a, b in zip(q[5], q[3])):.0f}퍼센트까지(가장 아슬한 것 굵기 {p[1]:g}, 마찰 {p[2]:g})")
    HD = [q for d in BAND_D for q in J[f"hold_rows({d})"]]
    add("손잡이를 돌리면서 줄을 5 mm 까지 밀고 있어도 안 벗겨짐(학생이 흔히 할 동작)", all(a < b for q in HD for a, b in zip(q[4], q[3])),
        f"밀고 있는 채로 큰 풀리 한 바퀴 반, 128가지 기울기, 줄 굵기 둘, 마찰 0.2·0.77. 입술까지의 거리 가운데 많아야 {100 * max(a / b for q in HD for a, b in zip(q[4], q[3])):.0f}퍼센트까지. 뒤로 밀 때는 거울에 비춘 것이라 같음")
    gap = max(abs(a - c_) / c_ for a, c_ in zip(FN[1], FN[2]))
    gap4 = max(abs(a - c_) / c_ for a, c_ in zip(FN[0], FN[2]))
    add("줄 흉내의 걸음을 반씩 두 번 줄여도 5퍼센트 안에서 같음(가장 멀리 간 셋, 걸음은 정말 다름)", gap < 0.05 and gap4 < 0.05 and min(abs(a - c_) for a, c_ in zip(FN[0], FN[2])) > 1e-6,
        "걸음 4, 2, 1 mm 에서 가장 멀리 간 거리: " + "; ".join("·".join(f"{v:.4f}" for v in q) for q in FN) + f" mm. 1 mm 걸음과의 차이 많아야 {100 * max(gap, gap4):.1f}퍼센트")
    s = FR["slip"]
    add("줄이 안 미끄러지고 큰 풀리를 돌림: 전할 수 있는 힘이 드는 힘의 1.5배 이상(마찰 0.2~0.77), 줄만 미끄럽고(0.2) 기둥은 뻑뻑해도(0.77) 1배 넘음", min(s.values()) >= 1.5 and FR["mix"] > 1.0,
        "마찰 " + ", ".join(f"{m:g} 에서 {v:.2f}배" for m, v in s.items()) + f". 줄 0.2, 기둥 0.77 로 섞이면 {FR['mix']:.2f}배. 오링의 안지름·굵기·굳기의 양 끝과 3할 풀린 것까지, 두 풀리가 다 기울고 큰 풀리의 속이 꽉 찼다고 봄. 홈이 줄을 옆에서 물어 주는 몫은 안 넣음. 가장 약한 오링으로 테에 더 걸 수 있는 짐은 " + ", ".join(f"마찰 {m:g} 에서 {v:.2f}" for m, v in FR["load"].items()) + f" 뉴턴. 한 가닥이 당기는 힘 {pulls()[0]:.2f}~{pulls()[1]:.2f} 뉴턴, 늘어난 비 {path_len(GU + BAND_D[0] / 2, GD + BAND_D[0] / 2) / BAND_NAT[1]:.3f}~{path_len(GU + BAND_D[1] / 2, GD + BAND_D[1] / 2) / BAND_NAT[0]:.3f}, 작은 풀리에 감긴 각 {WRAP_D / DEG:.1f}도(원본과 같음)")
    lo_, hi_ = 1 / RATIO / FR["creep"][1], 1 / RATIO / FR["creep"][0]
    add("고무가 늘어나 덜 도는 몫 5퍼센트 아래", FR["creep"][0] > 0.95, f"큰 풀리가 반지름의 비로 도는 것의 {100 * FR['creep'][0]:.1f}~{100 * FR['creep'][1]:.1f}퍼센트만큼 돎(오링의 안지름·굵기·굳기의 양 끝을 모두 짝지음, 3할 풀린 것까지, 마찰 0.2·0.3·0.5)")
    add("큰 풀리 한 바퀴에 손잡이가 도는 바퀴 수가 글과 같음(고무가 늘어나 덜 도는 것까지)", 2.05 < lo_ and hi_ < 2.25 and "2.1바퀴에서 2.2바퀴쯤" in GUIDE["steps"][5], f"반지름의 비로는 {1 / RATIO:.2f}바퀴. 팽팽한 가닥이 더 늘어나 있어 큰 풀리가 {100 * (1 - FR['creep'][1]):.1f}~{100 * (1 - FR['creep'][0]):.1f}퍼센트 덜 돌아서 {lo_:.2f}~{hi_:.2f}바퀴(마찰 0.2~0.5, 오링의 양 끝)")
    vo, wo, no = J["_over()"]
    add("실제 입체끼리 겹침 0(손잡이 한 바퀴)", vo <= TOL_V, f"{no}자세, 모든 부품·꼬치·줄·뒤판·바닥판 쌍. 줄은 굵기 {BAND_D[0]:g}·{BD:g}·{BAND_D[1]:g}. 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}")
    tg, who = J["tilt_gaps()"]
    rg = rim_gap()
    kp = J["keep_report()"]
    add("도는 부품이 구멍 틈과 뽑기 오차만큼 기울어도 이웃에 안 닿음, 손잡이 팔과 큰 풀리 사이에 손가락이 들어갈 틈", tg > 0.2 and rg[1] > SQUEEZE, f"여덟 방향으로 기울이고 뒤로 끝까지 밀었을 때 가장 가까운 짝 {who} {tg:.2f} mm. 앞에서 본 손잡이 팔과 테 사이 {rg[0]:.1f} mm, 0.3 씩 나빠도 {rg[1]:.1f} mm 라서 12 mm 손가락이 안 눌림")
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[2] > 0.3 and v[1] <= FWD for v in kp.values()), "앞으로 당기면 가로 꼬치가 기둥 홈의 비탈에 닿음. 처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {q:.2f} mm·{v:.1f} 세제곱 mm" for k, (_, q, v) in kp.items()) + f". 줄 흉내에는 이 틈을 {FWD:g} 로 더 크게 넣음")
    fl = J["wrong_report()"]
    add("틀린 방향, 틀린 자리로는 안 끼워짐", min(fl.values()) > 0.3, "가로 꼬치가 기둥의 홈에 들어갈 만한 모든 자리에서 겹치는 부피의 최소: " + ", ".join(f"{k} " + ("거기까지 들어가지도 못함" if v == 99.0 else f"{v:.0f} 세제곱 mm") for k, v in fl.items()))
    lk = FR["lock"]
    add(f"손으로 돌릴 때 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(비스듬히 밀어도)", min(v[0] for v in lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}({h})" for k, (v, h) in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 크거나 작을 때까지의 최솟값")
    hn = FR["hand"]
    add("손 힘: 큰 풀리의 테에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(v) for v in hn.values()) <= 6.67,
        "손잡이 가운데를 곧게, 가장 나쁘게 밀 때: " + ", ".join(f"마찰 {m:g} 에서 {a:.1f}·{b:.1f} 뉴턴" for m, (a, b) in hn.items()) + ". 가장 센 오링, 줄이 앞뒤로 2.5 mm 옮겨 간 것, 부품 무게(속을 꽉 채운 것으로)까지. 줄은 안 미끄러지는 것으로 봄")
    sr = J["stress_rows()"]
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s_ <= l_ for _, s_, l_ in sr),
        "손잡이, 두 풀리의 둘레를 50 뉴턴으로 26방향으로 밀고 가장 센 오링까지. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s_:.1f}(한계 {l_:.1f})" for nm, s_, l_ in sr))
    FE = {j: J[j] for j in FE_JOBS}
    off = max(abs(FE[a][k] / FE[b][k] - 1) for a, b in zip(FE_JOBS[::2], FE_JOBS[1::2]) for k in FE[a])
    add(f"두 기둥의 뿌리와 홈을 유한 요소로 다시: 둥글린 구석에 몰리는 것까지 {LIM_X:.2f} 메가파스칼 아래, 칸을 줄여도 5퍼센트 안에서 같음", max(v for q in FE.values() for v in q.values()) <= LIM_X and off < 0.05,
        "; ".join(f"{w} 기둥 " + ", ".join(f"{k} {v:.1f}" for k, v in FE[f"post_fe('{w}', 4)"].items()) for w in ("작은 풀리", "큰 풀리")) + f". 칸을 반으로 줄일 때의 차이 많아야 {100 * off:.1f}퍼센트. 짐은 위와 같음")
    SF = [{(w, k): v for w in ("작은 풀리", "큰 풀리") for k, v in J[f"post_soft('{w}', {m}, {c})"].items()} | {("손잡이", "뿌리"): J[f"stub_soft({m}, {c})"]} for m, c in ((1.5, 1.0), (2.0, CORE), (3.0, CORE))]
    off = max(abs(SF[1][k][0] / v[0] - 1) for k, v in SF[2].items() if v[0] > 0.5 * LIM_X)
    hub = math.sqrt(3) * HOLD / (2 * (RH2 - RU_Z["pr"] - CLR - RELU) * (RU_Z["sk"] - K.FIT_D / 2 - RU_Z["back"] - 3.0)) * 1.5
    add(f"속 채움 15퍼센트를 무른 살로 봐도 기둥과 손잡이의 뿌리가 버팀: 층 사이 {LIM_X:.2f}, 방향을 안 가린 가장 큰 당김 {LIM_P:.1f} 메가파스칼 아래, 칸을 줄여도 5퍼센트 안에서 같음", all(v[0] <= LIM_X and v[1] <= LIM_P for q in SF for v in q.values()) and off < 0.05,
        "벽 4겹과 위아래 1.2 mm 만 단단하고 속은 0.05배로 무른 것과, 고른 재료를 둘 다 풀어 나쁜 값으로 판정. 층 사이 당김(고른 재료, 속이 무르면, 칸을 1.5배 촘촘히 한 속이 무른 것): " + "; ".join(f"{w} {'' if w == '손잡이' else '기둥 '}{k} {SF[0][w, k][0]:.1f}·{SF[1][w, k][0]:.1f}·{v[0]:.1f}" for (w, k), v in SF[2].items())
        + f". 방향을 안 가린 가장 큰 당김 {max(v[1] for q in SF for v in q.values()):.1f}. 받침판은 기둥에서 {FE_R:g} mm 떨어진 데서만 붙들린 것으로(뒤판이 받쳐 주는 몫은 안 셈). 기둥 뿌리와 받침판 속의 가는 틈은 빈 것으로 넣음. 칸을 줄일 때의 차이 많아야 {100 * off:.1f}퍼센트. 큰 풀리의 통이 뜯기는 값은 위에서 벽 4겹만 세었으므로 속이 아예 없다고 본 것이고, 고른 재료면 {hub:.1f}")
    ap = anchor_pull()
    add(f"받침 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    (fd, fw), own = J["finger_gap()"]
    add(f"손잡이: 반지름 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", R_K >= 18 and HTOP <= 60.0 and fd >= FING_NEED and own >= -1e-6, f"반지름 {R_K:g}, 앞 끝 {HTOP:g}. 한 바퀴에서 가장 가까운 것 {fw} {fd:.2f} mm. 제 몸에서는 손잡이가 선 평평한 팔 앞면이 가장 앞이고 손가락 끝에서 {own:.1f} mm(그보다 튀어나온 것 없음, 함께 돌아 틈이 안 변함)")
    P = {e: J[f"pinch({e})"] for e in (0.0, 0.3, -0.3)}
    nms = {0.0: "", 0.3: "0.3 mm 클 때 ", -0.3: "0.3 mm 작을 때 "}
    best = lambda e, i: max(((v[0], k, v[1]) for k, v in P[e][i].items()), default=(0.0, ("없음", "없음"), 0.0))      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0]:.1f} 뉴턴(벌어진 각 {t[2]:.0f}도)"      # noqa: E731
    add(f"손가락 끼임, 굳은 부품끼리(공통 셈, 점마다): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for e in P for d in P[e] for v in d.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(best(e, 0)) for e, n in nms.items()) + ". 가는 손가락: " + "; ".join(n + say(best(e, 1)) for e, n in nms.items()) + ". 손잡이 한 바퀴를 두 쪽으로 0.5도마다, 센 자리는 0.05도와 0.03 mm 로 다시. 곧은 줄 두 가닥은 안 늘어나는 굳은 막대로 봄(더 엄함). 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음")
    LP = [J[f"lean_pinch({a}, {w})"] for a, w in LEANS]
    add(f"두 풀리가 틈과 뽑기 오차만큼 기운 채로도 손가락 끼임 {PINCH_LIM:.1f} 뉴턴 아래", all(v[0] < PINCH_LIM for q in LP for d in q for v in d.values()),
        "가장 센 것: " + "; ".join(n + say(max((v[0], k, v[1]) for q in LP for k, v in q[i].items())) for i, n in enumerate(("지름 16 ", "가는 손가락 "))) + ". 네 쪽으로, 기운 쪽이 그대로일 때와 손잡이와 함께 돌 때, 둘레가 0.3 mm 크거나 작을 때까지. 손잡이를 2도마다 본 뒤 한도의 반(16 뉴턴)을 넘는 자리는 0.05도와 0.03 mm 로 다시")
    nip = {k: max(FR["nip"][e][k][0] for e in FR["nip"]) for k in FR["nip"][0.0]}
    add(f"손가락이 줄과 풀리 사이에 말려들 때 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래(풀리 온 바퀴, 0.3 mm 크거나 작아도), 곧은 가닥에 걸려도", max(nip.values()) < PINCH_LIM and FR["strand"] < PINCH_LIM,
        ", ".join(f"{k}에서 지름 {d:g} 손가락 {v:.1f}" for (k, d), v in nip.items()) + f" 뉴턴, 곧은 가닥 {FR['strand']:.1f} 뉴턴. 손가락을 0.5도마다(가장 센 데는 0.05도) 옮기며 줄이 늘어난 길이로 당김을 다시 풀고, 손잡이를 10 뉴턴으로 밀 때 팽팽해지는 것까지 더함")
    se = J["seen()"]
    add("요점이 보임: 저마다 50퍼센트 이상(원본 모델을 처음 볼 때의 눈 자리, 큰 풀리 한 바퀴의 최소)", min(se.values()) >= 0.5, ", ".join(f"{k} {100 * v:.0f}퍼센트" for k, v in se.items()))
    pt = J["assembly_path()"]
    wv = max(v for _, v in pt)
    v_, f_ = FR["hook"]
    add("조립 순서대로 끼울 때 걸리는 데 없음, 오링을 걸 때 많이 안 늘임", wv <= TOL_V and v_ < 2.0 and f_ < 20.0, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {wv:.4f} 세제곱 mm. 오링은 테 끝을 넘을 때 처음의 {v_:.2f}배까지 늘고 {f_:.1f} 뉴턴으로 당기면 됨")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 테와 홈 옆 턱도", min(wl.values()) >= K.MIN_WALL and min(T_RIM, LAND) >= K.MIN_WALL, ", ".join(f"{q['label'].split('(')[0]} {wl[q['file']]:.2f}" for q in PARTS if wl[q["file"]] < 90) + f", 홈 바닥 아래 큰 풀리 테 {T_RIM:.2f}, 홈 옆 턱의 가장 얇은 끝 {LAND:.2f} mm")
    ends = {"작은 풀리 꼬치": SK_PL / 2 - math.sqrt(R_BK ** 2 - RD_Z["rho"] ** 2), "큰 풀리 꼬치": SK_PU / 2 - R_EAR[1]}
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒤로 2 mm, 가로 꼬치가 구멍 밖으로 양쪽 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and min(ends.values()) >= 2.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. " + ", ".join(f"{k} 양쪽으로 {v:.1f}" for k, v in ends.items()) + " mm. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    msgs, ok = [], True
    for q in PARTS:
        m = q["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt_ = _watertight(m)
        ok = ok and wt_ and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{q['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt_ else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    T = GUIDE["steps"]
    cut = sorted((int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(q)) for t_ in T[1:] for p, q in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS] + [q[0] for q in BUY]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == used == sorted((q["len"], q["count"]) for q in SKEWERS) and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "큰 풀리": ("#93c5fd", "#1e40af"), "작은 풀리": ("#fbbf24", "#92400e"), "오링": ("#86efac", "#15803d")}
ORDER = ("받침판", *(f"받침 꼬치 {h}" for h in H_B), "큰 풀리의 가로 꼬치", "작은 풀리의 가로 꼬치", "큰 풀리", "작은 풀리")


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0))).buffer(0.02).buffer(-0.02)


def strand_plan(front=True, d=BD):
    """앞에서 보이는 줄: 두 풀리의 둘레에 가려지지 않은 데만(홈 속에 들어간 줄은 테에 가림)"""
    return front_proj(rope_solid(d)).difference(unary_union([circ(RB, OU), circ(RD, (0.0, YL))])) if front else side_proj(rope_solid(d))


def details(th):
    """앞에서 볼 때 부품 위에 덧그리는 윤곽: 이름 → (윤곽, 색 이름)들"""
    a, q = big_ang(th), (0.0, YL)
    mark = [(affinity.translate(affinity.rotate(box(13.0, -r, RB - 2.6, r), a + 120.0 * i, origin=(0, 0)), *OU), "작은 풀리") for i, r in enumerate(MARKS)]
    turn = lambda g: affinity.translate(affinity.rotate(g, th, origin=(0, 0)), *q)      # noqa: E731
    return {"큰 풀리": mark, "작은 풀리": [(turn(arm_plan()), "작은 풀리"), (turn(circ(KN, (R_K, 0.0))), "작은 풀리")]}


def _paint(f, d, th, front, op=0.95):
    q = details(th)
    for k in ORDER:
        if k == "큰 풀리":
            f.path(strand_plan(front), *COL["오링"], 0.9, 1.0)
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, op)
        if front:
            for g, c in q.get(k, ()):
                f.path(g, *COL[c], 0.9, op)


def groove_panel(f, x0, y0, w, h, u, up, cap, flat=False, s=18.0):
    """큰 풀리 위쪽 테의 단면과 줄(왼쪽 뒤, 오른쪽 앞). u: 줄이 앞으로 간 거리, up: 홈 바닥에서 들린 높이"""
    f.raw(f"<rect x='{x0}' y='{y0}' width='{w}' height='{h}' rx='14' fill='#f8fafc' stroke='#cbd5e1'/>")
    cx, cy = x0 + w / 2, y0 + h * 0.62
    f.at(cx, cy, s)
    pts = [(-HW, 0.0), (HW, 0.0)] if flat else [(a, r - GU) for a, r in groove(GU)]
    f.path(Polygon([*pts, (HW, -3.6), (-HW, -3.6)]), *COL["큰 풀리"], 1.4, 0.95)
    f.path(Point(u, BD / 2 + up).buffer(BD / 2), *COL["오링"], 1.4, 0.95)
    f.raw(f"<line x1='{cx}' y1='{y0 + 14}' x2='{cx}' y2='{y0 + h - 14}' stroke='#64748b' stroke-dasharray='4 4'/>")
    for j, t in enumerate(cap):
        f.text(cx, y0 + h + 18 + 16 * j, t, "s", "middle", px=True)


def draw_assembly():
    f = K.Fig(1400, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 초록색이 둥근 줄(오링)이에요. 풀리에 감긴 줄은 홈 속에 들어가 있어서 앞에서는 안 보여요", "s", "start", px=True)
    f.at(400, 590, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    th = -40.0
    d = all_solids(th)
    _paint(f, d, th, True)
    k = pol(R_K, th, (0.0, YL))
    f.label(k[0], k[1], 92, 34, "손잡이", "start")
    f.label(-RD + 2.0, YL + 4.0, -86, 58, "작은 풀리", "end")
    f.label(-(RUB + RDB) / 2 * math.cos(BETA), 96.0, -86, 104, "둥근 줄", "end")
    f.label(-28.0, OU[1] - 8.0, -86, 146, "큰 풀리", "end")
    f.label(*pol(28.0, big_ang(th), OU), 92, 134, "넓은 골", "start")
    e = affinity.translate(affinity.rotate(Point(RD_Z["rho"] + 2.0, SK_PL / 2 - 1.0), th, origin=(0, 0)), 0.0, YL)
    f.label(e.x, e.y, 92, 60, "작은 풀리 꼬치", "start")
    f.label(55.0, 90.0, 92, 84, "받침판", "start")
    f.text(790, 66, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 590, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for nm in ORDER:
        f.path(side_proj(d[nm]), *COL.get(nm, SKC), 0.9, 0.85)
    for bot, o, c in ((GU, OU, "큰 풀리"), (GD, (0.0, YL), "작은 풀리")):                     # 옆에서 보이는 홈: 두 풀리의 위아래 끝에 난 자국
        g = groove(bot)[1:-1]
        for w in (1, -1):
            f.path(Polygon([(ZM + u, o[1] + w * r) for u, r in g]), "#ffffff", COL[c][1], 0.9)
    f.path(strand_plan(False), *COL["오링"], 0.9, 0.95)
    f.label(HTOP - 4, k[1], 62, 28, "손잡이", "start")
    f.label(ZM + 3.0, OU[1] + GU + 1.6, 48, 166, "둥근 홈", "start")
    f.label(ZM, 98.0, 48, 104, "둥근 줄", "start")
    f.label(HW + ZM, OU[1] + 6.0, 48, 142, "큰 풀리", "start")
    f.text(1090, 200, "두 풀리가 도는 바퀴 수", "t", "start", px=True)
    for i, t in enumerate((f"작은 풀리 {1 / RATIO:.1f}바퀴쯤에", "큰 풀리가 한 바퀴 돌아요.", "두 풀리는 같은 쪽으로 돌아요.", "", "홈의 양쪽 벽은 45도로 벌어져 있어요.", "줄을 밀면 벽을 조금 오르다가", "당기는 힘에 바닥으로 내려와요.")):
        f.text(1090, 226 + 20 * i, t, "s", "start", px=True)
    f.text(50, 652, "큰 풀리의 위쪽 테를 잘라 옆에서 본 모습(왼쪽 뒤, 오른쪽 앞, 크게 그림)", "t", "start", px=True)
    c = rope_curve(groove(GU), BD / 2)
    lift = lambda u: float(c[2][np.argmin(np.abs(c[1] - u) + 1e-3 * np.abs(c[2] - RUB))]) - RUB      # noqa: E731
    for i, (u, up, cap, fl) in enumerate(((0.0, 0.0, ["둥근 줄이 둥근 홈의", "바닥에 앉아 있어요"], False), (1.8, lift(1.8), ["줄을 앞으로 밀면 벽을 조금 오르지만", "당기는 힘에 바닥으로 내려와요"], False), (-1.8, lift(-1.8), ["뒤로 밀어도", "마찬가지예요"], False), (2.6, 0.0, ["홈이 없고 평평하다면", "막아 주는 벽이 없어요"], True))):
        groove_panel(f, 50 + 330 * i, 670, 290, 200, u, up, cap, fl)
    K.notes(f, 935, ["● 뒤에서 앞으로: 받침판, 두 가로 꼬치, 두 풀리와 줄, 손잡이. 큰 풀리 꼬치는 큰 풀리 뒤에 있어서 앞에서는 안 보여요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1010)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 3.0

    def show(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0.0))
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 330, 350, "받침판", [f"긴 기둥 높이 {ZP:g}, 짧은 기둥 높이 {ZPU:g}", f"두 축 사이 {C:.1f}"])
    show(big_make(), 950, 220, "큰 풀리", [f"테 반지름 {RB:.1f}, 홈 바닥 반지름 {GU:.1f}, 폭 {2 * HW:.1f}", "골이 있는 앞면이 바닥에 가게 뽑아요"])
    show(small_make(), 950, 570, "작은 풀리", [f"테 반지름 {RD:.1f}, 홈 바닥 반지름 {GD:.1f}, 손잡이 지름 {2 * KN:g}", "큰 구멍이 있는 뒷면이 바닥에 가게 뽑아요"])
    K.notes(g, 940, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + f".   사 올 것: {BUY[0][0].split('(')[0]} {BUY[0][1]}"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    th = 90.0
    d, q, T, hs = {**{k: front_proj(m) for k, m in all_solids(th).items()}, "오링": strand_plan()}, details(th), GUIDE["steps"], list(H_B)
    parts = lambda *ks: [g for k in ks for g in (d[k], *(x[0] for x in q.get(k, ())))]      # noqa: E731
    base, small, bigp = parts("받침판"), [d["작은 풀리의 가로 꼬치"], *parts("작은 풀리")], [*parts("큰 풀리"), d["큰 풀리의 가로 꼬치"]]
    every = base + [d["오링"]] + bigp + small
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", SK_BACK + SK_AN, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=small, old=base, sk_old=hs, arrows=[(48.0, YL + RD_Z["rho"], 20.0, YL + RD_Z["rho"])]),
        dict(cap=T[3], new=bigp, old=base + small, sk_old=hs, arrows=[(66.0, OU[1] + RU_Z["rho"], 40.0, OU[1] + RU_Z["rho"])], stack=[("받침판", Z_BASE, "old"), ("큰 풀리 뒤 통과 꼬치", ZU0 - Z_BASE, "new"), ("테", ZU1 - ZU0, "new")], stack_title="큰 풀리 옆모습(왼쪽 뒤, 오른쪽 앞)", rod=False),
        dict(cap=T[4], new=[d["오링"]], old=base + bigp + small, sk_old=hs, arrows=[(0.0, 84.0, 0.0, 97.0)]),
        dict(cap=T[5], old=every, sk_old=hs, spin=[(0.0, YL, 32, 200, 290), (*OU, 28, 60, 140)]),
        dict(cap=T[6], old=every, sk_old=hs, new=[circ(3.0, ((RUB + RDB) / 2 * math.cos(BETA), 96.0))]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("B", "T"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요. 마지막 칸의 주황 동그라미는 손끝으로 미는 자리예요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(90.0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"257-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=36, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("small", mv["작은 풀리"]), sk(SK_PL, "작은 풀리 옆 구멍", mv["작은 풀리의 가로 꼬치"])]),
        dict(text=T[3], add=[pr("big", mv["큰 풀리"]), sk(SK_PU, "큰 풀리 옆 구멍", mv["큰 풀리의 가로 꼬치"])]),
        dict(text=T[4], add=[dict(kind="buy", label=f"오링(안지름 {BAND_ID[0]:g}~{BAND_ID[1]:g} mm, 굵기 {BAND_D[0]:g}~{BAND_D[1]:g} mm)", solid=rope_solid())]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
