# 358 원뿔 풀리로 이송 속도 바꾸기 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m358.ts, 설계표 docs/mm507-sheets/358.md.
# 요점: 손잡이를 같은 빠르기로 돌려도 실이 원뿔의 굵은 데 감길 때는 수레가 빠르고, 가는 데로 갈수록 느려진다(감기는 반지름만큼 끌려오므로).
# 원뿔은 뒤판에 건 받침판의 굵은 둥근 축에서 돌고, 앞의 크랭크 팔은 육각 돌기로 물려 함께 돈다. 원뿔의 나선 홈에 면실이 감긴다.
# 수레는 비둘기 꼬리 모양 레일에 끼워 미끄러진다. 레일 아래 눈금 판의 금은 손잡이가 45도씩 돌 때 수레 왼쪽 끝이 있는 자리다.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 원뿔 각 th 는 반시계가 +(감는 쪽). 원본과 다르게 한 것은 GUIDE.simplify.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 358
NAME = "원뿔 풀리로 이송 속도 바꾸기"
MODEL = "m358"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 자리 ═════════════════
H_O = "C7"                                                     # 원뿔 축
H_PL = [c + str(r) for r in (2, 3, 4, 10, 11, 12) for c in "AE"]   # 받침판(한 손 50 뉴턴에 안 뽑히게 열두 곳)
H_RL = ["I9", "K9", "M9", "Q9", "S9", "U9"]                    # 레일
H_SC = ["I6", "K6", "S6", "U6"]                                            # 눈금 판
CC = K.hole(H_O)
YR = K.hole(H_RL[0])[1]                                        # 레일 가운데 높이 = 수레 실 구멍의 높이

# ═════════════════ 원뿔의 홈 ═════════════════
ROPE_R = 0.45                                                  # 면실 굵기의 반(홈 바닥에서 실 가운데까지 0.5)
PHI_A = 0.35                                                   # 처음 자세에서 실이 떠나는 자리(rad, 실 끝에서 감긴 각)
R_A, R_B = 24.5, 12.5                                          # 처음과 한 바퀴 뒤에 실 가운데의 반지름
PHI_END = PHI_A + TAU + 0.25
PITCH = 12.0                                                   # 한 바퀴에 홈이 앞으로 나오는 거리
R_F = 28.5                                                     # 뒤 테 반지름
Z_PL = 9.0                                                     # 받침판 앞면
Z_COL = 12.5                                                   # 축 밑 턱 앞면
Z_C0, Z_C1 = 12.6, 34.0                                        # 원뿔 뒤, 앞
Z_G = 16.0                                                     # 실 끝(각 0)의 홈 높이
LIP_H = 1.5
POST_R = 7.53                                                   # 받침 축 반지름
BORE_R = 7.78                                                  # 원뿔의 축 구멍 반지름
Z_POST = 38.8                                                  # 받침 축 앞 끝(육각 돌기 앞 끝 바로 뒤)
HOLE_R = K.TURN_D / 2                                          # 팔 가운데 구멍: 꼬치를 도는 앞 받침(뒤는 받침 축)
HEX = 19.6                                                     # 육각 돌기(마주 보는 변)
Z_HX = 39.0                                                    # 육각 돌기 앞 끝
Z_ARM1 = 42.0                                                  # 팔 앞면
HUB_R = 16.0                                                   # 팔 가운데 둥근 판
RH = 24.0                                                      # 손잡이 반지름
SK_AX, SK_HA, SK_P = 50, 40, 15
Z_HA = Z_C1 + SK_HA                                            # 손잡이 꼬치 앞 끝

# ═════════════════ 수레와 레일 ═════════════════
CAR_L, CAR_HW = 28.0, 14.0                                     # 수레 길이, 높이의 반
CAR_Z0, CAR_Z1 = 4.3, 26.0
Z_T = 22.7                                                     # 수레 실 구멍의 앞뒤 자리
THOLE = 1.1                                                    # 실 구멍 반지름
Z_BK, Z_HD = 4.0, 13.0                                         # 레일 뒤판 앞면, 레일 머리 앞면
HD0, HD1 = 6.0, 11.5                                           # 레일 머리 반폭(뒤, 앞)
CLR = 0.3
RAIL_X0, RAIL_X1 = -34.0, 115.0
SC_Y0, SC_Y1, SC_Z = 62.0, 84.0, 9.0                           # 눈금 판
X_START = K.BOARD_X[1] - CAR_L                                 # 처음 수레 왼쪽 끝
RHO, G9 = 1.24e-3, 9.81e-3
NMARK = 8


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def pol(r, a, c=(0.0, 0.0)):
    """a 는 rad"""
    return (c[0] + r * math.cos(a), c[1] + r * math.sin(a))


def r_of(phi):
    """실 가운데의 반지름"""
    return R_A + (R_B - R_A) * (phi - PHI_A) / TAU


def z_of(phi):
    return Z_G + PITCH * phi / TAU


def along_x(shape_yz, x0, x1):
    """(y, z) 윤곽을 x 로 늘인 입체"""
    return K.prism(shape_yz, x0, x1).transform([[0.0, 0, 1.0, 0], [1.0, 0, 0, 0], [0, 1.0, 0, 0]])


# ═════════════════ 실 길이와 수레 자리(길이 보존) ═════════════════
_PH = np.linspace(0.0, PHI_END + TAU, 4001)
_DS = np.sqrt(r_of(_PH) ** 2 + ((R_B - R_A) / TAU) ** 2 + (PITCH / TAU) ** 2)
_W = np.concatenate([[0.0], np.cumsum((_DS[1:] + _DS[:-1]) / 2 * np.diff(_PH))])


def wound(phi):
    return float(np.interp(phi, _PH, _W))


def tangent(xh, r):
    dx, dy = xh - CC[0], YR - CC[1]
    d = math.hypot(dx, dy)
    return math.atan2(dy, dx) + math.acos(r / d), math.sqrt(d * d - r * r)


def solve_phi(th, gamma, xh):
    """실이 원뿔을 떠나는 자리 (phi, 곧은 길이)"""
    phi = th + gamma - math.pi / 2
    for _ in range(40):
        a, flat = tangent(xh, r_of(phi))
        phi = th + gamma - a
    a, flat = tangent(xh, r_of(phi))
    return phi, math.hypot(flat, Z_T - z_of(phi))


def _gamma():
    a, _ = tangent(X_START, r_of(PHI_A))
    return a + PHI_A


GAMMA = _gamma()                                               # 처음 자세에서 실 끝(틈)이 있는 방향
L_ROPE = wound(PHI_A) + solve_phi(0.0, GAMMA, X_START)[1]      # 실 끝에서 수레 왼쪽 끝까지


def _solve_x(th):
    lo, hi = -40.0, 140.0
    for _ in range(50):
        m = (lo + hi) / 2
        phi, f = solve_phi(th, GAMMA, m)
        lo, hi = (lo, m) if wound(phi) + f > L_ROPE else (m, hi)
    return (lo + hi) / 2


_TH = np.linspace(0.0, TAU, 361)
_XH = np.array([_solve_x(float(t)) for t in _TH])


def xh_of(deg):
    return float(np.interp(deg * DEG, _TH, _XH))


def phi_of(deg):
    return solve_phi(deg * DEG, GAMMA, xh_of(deg))[0]


X_END = float(_XH[-1])
MARKS = [xh_of(360.0 * k / NMARK) for k in range(NMARK + 1)]
POSES = [float(a) for a in np.linspace(0.0, 360.0, 17)]


def rope_points(deg, step=0.04):
    """실 끝(틈 뒤의 매듭)에서 홈을 따라 감기고 수레 구멍을 지나 수레 오른쪽 끝까지"""
    th, xh = deg * DEG, xh_of(deg)
    phi_l = phi_of(deg)
    a0 = th + GAMMA
    pts = [(*pol(r_of(0.0), a0, CC), Z_C0 - 1.0)]
    n = max(2, int(phi_l / step) + 1)
    pts += [(*pol(r_of(p), th + GAMMA - p, CC), z_of(p)) for p in np.linspace(0.0, phi_l, n)]
    p0, p1 = np.array(pts[-1]), np.array((xh, YR, Z_T))
    m = max(2, int(np.linalg.norm(p1 - p0) / 5.0) + 1)
    pts += [tuple(p0 + (p1 - p0) * k / m) for k in range(1, m + 1)]
    pts.append((xh + CAR_L + 1.0, YR, Z_T))
    return [tuple(float(v) for v in p) for p in pts]


def cord(pts, r=ROPE_R):
    out = [mf.Manifold.batch_hull([mf.Manifold.sphere(r, 8).translate(p) for p in (a, b)]) for a, b in zip(pts, pts[1:]) if math.dist(a, b) > 1e-6]
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


# ═════════════════ 원뿔(나선 홈) ═════════════════
def surf_r(psi, z):
    """틈 방향에서 시계 쪽으로 psi(0 에서 2pi)인 곳, 높이 z 의 겉 반지름"""
    s = z - Z_G - PITCH * psi / TAU
    k = np.floor((s + 1.2) / PITCH)
    u = s - k * PITCH
    phi = psi + TAU * k
    rf = np.clip(r_of(phi) - 0.5, R_B - 0.5 - 0.6, R_F)
    nxt = np.clip(r_of(phi + TAU) - 0.5, R_B - 0.5 - 0.6, R_F)
    ramp = rf + LIP_H * np.clip((u - 1.2) / 1.8, 0.0, 1.0)
    fall = rf + LIP_H + (nxt - rf - LIP_H) * np.clip((u - 3.7) / (PITCH - 1.2 - 3.7), 0.0, 1.0)
    return np.minimum(np.where(u <= 3.7, ramp, fall), R_F)


def _spiral_solid(nth=480, dz=0.2):
    nz = int(round((Z_C1 - Z_C0) / dz)) + 1
    th = np.arange(nth) * TAU / nth
    z = np.linspace(Z_C0, Z_C1, nz)
    T, Z = np.meshgrid(th, z, indexing="ij")
    R = surf_r(np.mod(GAMMA - T, TAU), Z)
    V = np.stack([R * np.cos(T), R * np.sin(T), Z], -1).reshape(-1, 3)
    idx = np.arange(nth * nz).reshape(nth, nz)
    a, b = idx[:, :-1], np.roll(idx, -1, 0)[:, :-1]
    c, d = np.roll(idx, -1, 0)[:, 1:], idx[:, 1:]
    F = [np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)]
    n0, n1 = len(V), len(V) + 1
    V = np.vstack([V, [[0, 0, Z_C0], [0, 0, Z_C1]]])
    nx = np.roll(np.arange(nth), -1)
    F.append(np.stack([np.full(nth, n0), idx[nx, 0], idx[:, 0]], 1))
    F.append(np.stack([np.full(nth, n1), idx[:, -1], idx[nx, -1]], 1))
    mesh = mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=np.concatenate(F).astype(np.uint32))
    return mf.Manifold(mesh)


@lru_cache(None)
def cone_local():
    """원뿔(축이 원점, 조립 높이 z 그대로, th = 0)"""
    m = _spiral_solid()
    bore = cyl(BORE_R, Z_C0 - 1, Z_HX + 1, n=128)
    hexb = K.prism(K.hex_shape(across=HEX), Z_C1 - 0.01, Z_HX)
    slot = K.prism(box(r_of(0.0) - 0.7, -0.75, R_F + 2, 0.75), Z_C0 - 1, Z_C1 + 1).rotate((0, 0, GAMMA / DEG))
    return m + hexb - bore - slot


def arm_plan():
    return unary_union([circ(HUB_R), K.stadium((0.0, 0.0), (RH, 0.0), 14.0)])


@lru_cache(None)
def crank_local():
    """크랭크 팔(손잡이가 +x, 조립 높이 그대로)"""
    m = K.prism(arm_plan(), Z_C1, Z_ARM1)
    m -= K.prism(K.hex_shape(across=HEX + 0.3), Z_C1 - 1, Z_HX + 0.2)
    return m - cyl(HOLE_R, Z_HX, Z_ARM1 + 1) - cyl(K.FIT_D / 2, Z_C1 - 1, Z_ARM1 + 1, (RH, 0.0))


# ═════════════════ 받침판, 레일, 수레 ═════════════════
def plate_plan():
    return box(-105.0, 25.0, -55.0, 133.0).buffer(3.0, 16)


@lru_cache(None)
def base_asm():
    m = K.prism(plate_plan(), 0.0, Z_PL) + cyl(12.0, Z_PL - 0.01, Z_COL, CC) + cyl(POST_R, Z_COL - 0.01, Z_POST, CC, 128)
    for h in (H_O, *H_PL):
        m -= cyl(K.FIT_D / 2, -1, 60, K.hole(h))
    return m


def head_yz():
    return Polygon([(YR - HD0, Z_BK - 0.01), (YR + HD0, Z_BK - 0.01), (YR + HD1, Z_HD), (YR - HD1, Z_HD)])


def rail_plan():
    return box(RAIL_X0, SC_Y0, RAIL_X1, YR + HD0)


def mark_cuts():
    return unary_union([box(x - 0.6, (SC_Y1 - 14.0) if k % 4 == 0 else (SC_Y1 - 9.0), x + 0.6, SC_Y1 + 0.1) for k, x in enumerate(MARKS)])


@lru_cache(None)
def rail_asm():
    m = K.prism(rail_plan(), 0.0, Z_BK) + K.prism(box(RAIL_X0, SC_Y0, RAIL_X1, SC_Y1), Z_BK - 0.01, SC_Z) + along_x(head_yz(), RAIL_X0, RAIL_X1)
    m -= K.prism(mark_cuts(), SC_Z - 0.8, SC_Z + 1)
    for h in (*H_RL, *H_SC):
        m -= cyl(K.FIT_D / 2, -1, 60, K.hole(h))
    return m


def car_yz():
    """(y, z) 윤곽. y 는 레일 가운데가 0"""
    sl = (HD1 - HD0) / (Z_HD - Z_BK)
    w = lambda z: HD0 + sl * (z - Z_BK) + CLR                               # noqa: E731
    sock = Polygon([(-w(CAR_Z0 - 1), CAR_Z0 - 1), (w(CAR_Z0 - 1), CAR_Z0 - 1), (w(Z_HD + CLR), Z_HD + CLR), (-w(Z_HD + CLR), Z_HD + CLR)])
    return box(-CAR_HW, CAR_Z0, CAR_HW, CAR_Z1).difference(unary_union([sock, circ(THOLE, (0.0, Z_T), 32)]))


@lru_cache(None)
def car_local():
    """수레(왼쪽 끝이 x = 0, 레일 가운데가 y = 0)"""
    return along_x(car_yz(), 0.0, CAR_L)


# ═════════════════ 놓인 입체 ═════════════════
def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def board_sk(c, length):
    return sk(c, -K.BOARD_T, -K.BOARD_T + length)


def used_holes():
    return [H_O, *H_PL, *H_RL, *H_SC]


@lru_cache(None)
def statics():
    holes = [K.hole(h) for h in used_holes()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in holes])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "받침판": base_asm(), "레일": rail_asm(), "축 꼬치": board_sk(CC, SK_AX), "고리": ring(CC, Z_ARM1 + 0.1)}
    for h in (*H_PL, *H_RL, *H_SC):
        d[f"꼬치 {h}"] = board_sk(K.hole(h), SK_P)
    return d


def hand_at(deg):
    return pol(RH, deg * DEG, CC)


def movers(deg, rope=False):
    d = {"원뿔": cone_local().rotate((0, 0, deg)).translate((CC[0], CC[1], 0)),
         "팔": crank_local().rotate((0, 0, deg)).translate((CC[0], CC[1], 0)),
         "손잡이 꼬치": sk(hand_at(deg), Z_C1, Z_HA),
         "수레": car_local().translate((xh_of(deg), YR, 0))}
    if rope:
        d["실"] = cord(rope_points(deg))
    return d


# ═════════════════ 무게와 힘 ═════════════════
def mass_g(m):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHO


@lru_cache(None)
def weights():
    """(원뿔과 팔, 수레) g"""
    return mass_g(cone_local()) + mass_g(crank_local()), mass_g(car_local())


J_O = X.Journal((Z_C0, Z_C0 + 2.0), (Z_HX + 0.2, Z_ARM1), (BORE_R, K.TURN_D / 2), 12.0, 12.0)     # 뒤는 원뿔 구멍이 받침 축에서, 앞은 팔의 가운데 판이 꼬치에서 돔
H_EFF = Z_T - (Z_BK + Z_HD) / 2                                # 실과 레일 머리 가운데의 앞뒤 거리


def car_pull(mu, load=1.0):
    """수레를 끄는 실의 당김 N(수레에 load N 짐, 실이 레일에서 앞으로 H_EFF 떨어져 생기는 비틀림 포함)"""
    den = 1.0 - mu * 2.0 * H_EFF / CAR_L
    return (load + mu * weights()[1] * G9) / den if den > 0 else math.inf


def hands(deg, way=1.0):
    a = deg * DEG
    mid = (RH * math.cos(a), RH * math.sin(a), Z_HA - 8.0)
    end = (mid[0], mid[1], Z_HA)
    return X.pushes(mid, end, (-way * math.sin(a), way * math.cos(a), 0.0))


@lru_cache(None)
def hand_table():
    W = weights()[0] * G9
    out = {}
    for mu in X.MUS:
        worst, T = {}, car_pull(mu)
        for deg in np.linspace(0.0, 360.0, 13):
            r = r_of(phi_of(float(deg)))
            loads = [((T, 0.0, 0.0), (0.0, r, Z_T)), ((0.0, -W, 0.0), (0.0, 0.0, 24.0))]
            for k, v in X.turn_need(J_O, mu, hands(float(deg)), loads=loads).items():
                worst[k] = max(worst.get(k, 0.0), v)
        out[mu] = worst
    return out


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="358-cone.stl", label="원뿔(나선 홈과 육각 돌기가 한 몸)", count=1, make=lambda: flat_make(cone_local()), pose="굵은 테를 바닥에 놓고 세워서 뽑아요(서포트 없이). 밝은 노란색이 좋아요"),
    dict(file="358-base.stl", label="원뿔 받침판(둥근 축과 한 몸)", count=1, make=lambda: flat_make(base_asm()), pose="평평한 뒷면을 바닥에 놓고 둥근 축이 위로 서게 뽑아요(서포트 없이). 벽을 6겹으로 해요"),
    dict(file="358-crank.stl", label="크랭크 팔", count=1, make=lambda: flat_make(crank_local().rotate((180, 0, 0))), pose="평평한 앞면을 바닥에 놓고 육각 홈이 위를 보게 뽑아요(서포트 없이)"),
    dict(file="358-rail.stl", label="레일(눈금 판과 한 몸)", count=1, make=lambda: flat_make(rail_asm()), pose="평평한 뒷면을 바닥에 놓고 눕혀 뽑아요(서포트 없이)"),
    dict(file="358-carriage.stl", label="수레", count=1, make=lambda: flat_make(car_local().rotate((0, -90, 0))), pose="실 구멍이 위아래로 서게 끝을 바닥에 놓고 뽑아요(서포트 없이). 빨간색이 좋아요"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="원뿔 축", at=[H_O]),
    dict(len=SK_HA, count=1, use="손잡이", at=["크랭크 팔"]),
    dict(len=SK_P, count=len(H_PL), use="원뿔 받침판", at=list(H_PL)),
    dict(len=SK_P, count=len(H_RL) + len(H_SC), use="레일", at=[*H_RL, *H_SC]),
]
RINGS = {2: 1}
ROPE_CM = int(math.ceil((L_ROPE + CAR_L + 100.0) / 50.0)) * 5
BUY = [("면실(굵기 1 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{ROPE_CM} cm 1줄")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle="원뿔을 한 바퀴 돌리면 실이 그 자리의 원뿔 둘레만큼 감겨요. 굵은 데는 둘레가 길어서 수레가 많이 끌려오고, 가는 데는 둘레가 짧아서 조금만 끌려와요. "
              "그래서 손잡이를 같은 빠르기로 돌려도 수레는 점점 느려져요. 실은 홈을 따라 원뿔의 굵은 데에서 가는 데로 옮겨 가며 감겨요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실 {ROPE_CM} cm를 준비해 한쪽 끝에 매듭을 두 번 겹쳐 지어요(크기 3 mm 안팎).",
        f"원뿔 받침판을 뒤판에 대고 {SK_P} mm 꼬치 6개를 A2, E2, A3, E3, A4, E4 구멍에 끝까지 꽂아요. {SK_P} mm 꼬치 6개를 A10, E10, A11, E11, A12, E12 구멍에도 꽂아요.",
        f"레일을 눈금 판이 아래로 가게 뒤판에 대고 {SK_P} mm 꼬치 6개를 I9, K9, M9, Q9, S9, U9 구멍에 꽂아요. {SK_P} mm 꼬치 4개는 눈금 판의 I6, K6, S6, U6 구멍에 꽂아요.",
        "수레를 실 구멍이 앞쪽에 오게 잡고 레일 오른쪽 끝에서 끼워 밀어요.",
        "실을 원뿔의 굵은 테에 난 가는 틈에 걸어 매듭이 테 뒤에 오게 해요. 원뿔을 받침판의 둥근 축에 끼워요.",
        f"{SK_HA} mm 꼬치 1개를 크랭크 팔 끝 구멍에 뒷면까지 꽂아 손잡이를 만들어요. 팔의 육각 홈을 원뿔의 육각 돌기에 끼워요. {SK_AX} mm 꼬치 1개를 가운데에 꽂아 C7 구멍에 뒤판 뒷면까지 밀고 2 mm 멈춤 고리를 끼워요.",
        "원뿔의 틈이 시계의 12시 바로 왼쪽에 오게 돌려요. 수레는 오른쪽 끝에 두어 왼쪽 면을 첫 눈금에 맞춰요. 실을 틈에서 오른쪽으로 홈을 따라 넘겨 수레 구멍에 꿰고, 팽팽하게 당겨 오른쪽 면에 매듭을 지어요.",
        "손잡이를 시계 반대 방향으로 천천히, 같은 빠르기로 한 바퀴 돌려요. 8분의 1바퀴마다 수레 왼쪽 면이 어느 눈금에 있는지 살펴봐요.",
        "다시 하려면 수레를 잡고 오른쪽으로 천천히 당겨요. 원뿔이 거꾸로 돌며 실이 풀려요. 수레가 첫 눈금에 오면 멈춰요.",
    ],
    ask=["손잡이를 같은 만큼 돌렸을 때 눈금 사이가 처음과 끝에서 어떻게 다른가요? 원뿔의 어디에 실이 감길 때였나요?",
         "원뿔 대신 굵기가 한결같은 둥근 통에 실을 감으면 눈금 사이는 어떻게 될까요?"],
    simplify=[
        "원뿔의 띠는 면실로 바꿨어요. 홈은 한 바퀴 남짓이라 손잡이 한 바퀴가 수레의 처음부터 끝까지예요. 책 그림과 3D 모델은 더 여러 번 감겨요.",
        f"가장 굵은 데와 가는 데의 반지름은 {R_A:g}와 {R_B:g} mm라 수레 빠르기가 약 {R_A / R_B:.0f}배 달라져요.",
        "3D 모델의 되돌림 줄, 도르래, 추는 만들지 않았어요. 책 그림에도 없고 뒤판 너비가 모자라, 되감을 때는 수레를 손으로 당겨요.",
        "바퀴 넷 달린 수레는 레일에 끼워 미끄러지는 토막 하나로 바꿨어요. 3D 모델의 앞 받침 기둥 대신 뒤에서 나온 굵은 축이 원뿔을 받쳐요.",
        "레일 아래의 눈금 판은 같은 각만큼 돌 때 수레가 간 자리를 견주려고 더했어요.",
    ],
    note="모든 부품이 서포트 없이 뽑혀요. 벽 4겹, 채움 15퍼센트로 하고 받침판만 벽 6겹으로 해요. 원뿔 홈과 수레 안쪽, 레일의 거스러미는 깨끗이 다듬어요. "
         "수레는 실이 끌 때만 움직여서 손잡이를 빨리 돌리다 멈추면 더 미끄러져 실이 늘어질 수 있어요. 천천히 돌려요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """손가락이 만나는 것 모두. 원뿔은 앞에서 보면 뒤 테의 동그라미가 가장 바깥이라 그 동그라미로 넣음"""
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    pegs = lambda hs: unary_union([circ(K.SKEWER_D / 2, K.hole(h)) for h in hs])   # noqa: E731
    arm = arm_plan()
    return {"원뿔": ("C", fat(circ(R_F)), Z_C1),
            "팔": ("C", fat(arm), Z_ARM1),
            "손잡이 꼬치": ("C", fat(circ(K.SKEWER_D / 2, (RH, 0.0))), Z_HA),
            "수레": ("S", fat(box(0.0, YR - CAR_HW, CAR_L, YR + CAR_HW)), CAR_Z1),
            "레일 머리": ("fix", fat(box(RAIL_X0, YR - HD1, RAIL_X1, YR + HD1)), Z_HD),
            "레일 뒤판": ("fix", fat(rail_plan()), Z_BK),
            "눈금 판": ("fix", fat(box(RAIL_X0, SC_Y0, RAIL_X1, SC_Y1)), SC_Z),
            "눈금 꼬치": ("fix", fat(pegs(H_SC)), SK_P - K.BOARD_T),
            "받침판": ("fix", fat(plate_plan()), Z_PL),
            "고리": ("fix", fat(circ(K.RING_OD / 2, CC)), Z_ARM1 + 2.1),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0)}


WHY_PLAY = {"C": "축과 구멍의 틈 0.25 mm 는 윤곽 오차 0.3 mm 안", "S": "레일과 수레의 틈 0.3 mm 는 윤곽 오차 0.3 mm 안"}


def turn_path():
    def fn(t, e):
        return {"C": (t, CC), "S": (0.0, (xh_of(t), 0.0))}
    return X.Path("손잡이를 한 바퀴 감았다 풂", fn, 0.0, 360.0, "swing", hand=[("C", (RH, 0.0))], same="수레 자리는 실 길이와 원뿔 각으로 정해지고 뽑기 오차에 안 바뀜")


def finger_solids(path, t, e):
    return [*statics().values(), *movers(min(max(t, 0.0), 360.0)).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [turn_path()], no_play=WHY_PLAY, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 요점 보임 ═════════════════
def seen():
    def rope_(t):
        pts = rope_points(t, step=0.25)[2:-1]
        return [np.array([x, y, z + ROPE_R + 0.1]) for x, y, z in pts]

    def car_(t):
        x = xh_of(t)
        return [np.array([x + dx, YR + dy, CAR_Z1 + 0.05]) for dx in (4.0, 9.0, 15.0, 20.0) for dy in (-10.0, -4.0, 4.0, 10.0)]

    def marks_(t):
        return [np.array([x, y, SC_Z + 0.05]) for x in MARKS for y in (SC_Y1 - 2.0, SC_Y1 - 6.0)]

    def solids(t):
        return [m for k, m in {**statics(), **movers(t)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.9, 2.9, 6.2), (0.1, 1.85, 0.2), (0.0, 92.0, 20.0), 50.0)
    return X.seen({"실(원뿔에 감긴 곳과 곧은 곳)": rope_, "수레": car_, "눈금": marks_}, solids, [float(v) for v in np.linspace(0.0, 360.0, 7)], eye)


# ═════════════════ 받침과 응력 ═════════════════
def pulls():
    pegs = [K.hole(h) for h in H_PL]
    a = X.anchor_pull(plate_plan(), pegs, {"크랭크 팔 끝": [(*pol(RH + 7, k * math.pi / 4, CC), Z_ARM1) for k in range(8)]})
    b = X.anchor_pull(plate_plan(), pegs, {"손잡이 꼬치 끝(10 뉴턴)": [(*pol(RH, k * math.pi / 4, CC), Z_HA) for k in range(8)]}, force=10.0)
    c = X.anchor_pull(rail_plan(), [K.hole(h) for h in (*H_RL, *H_SC)],
                      {"수레를 잡고 밀 때": [(x, y, CAR_Z1) for x in (X_END, X_START + CAR_L) for y in (YR - CAR_HW, YR + CAR_HW)]})
    return {**a, **b, **c}


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    lipw = 2.5
    n_slope = H / 2 / math.sin(math.atan((HD1 - HD0) / (Z_HD - Z_BK)))
    out_f = n_slope * math.cos(math.atan((HD1 - HD0) / (Z_HD - Z_BK)))
    lip_t = CAR_HW - HD1 - CLR
    zw = (Z_HX + Z_ARM1) / 2                                   # 팔 가운데 판의 높이
    front10 = 10.0 * (Z_HA - (Z_C0 + 1.0)) / (zw - (Z_C0 + 1.0))       # 손잡이 끝 10 뉴턴이 앞 받침에 주는 힘
    return [("손잡이 꼬치(앞 끝을 10 뉴턴으로 밀 때)", X.skewer(10.0, Z_HA - Z_ARM1, d, "외팔"), X.LIM_SK),
            ("크랭크 팔 앞뒤 굽힘(손잡이 끝을 10 뉴턴으로 뒤로 누를 때)", 10.0 * RH / X.slab(14.0, Z_ARM1 - Z_HX), X.LIM_P),
            ("크랭크 팔 판 안 굽힘(10 뉴턴으로 돌릴 때)", 10.0 * RH / X.slab(Z_ARM1 - Z_C1, 14.0), X.LIM_P),
            ("받침 축 뿌리(팔을 옆에서 50 뉴턴으로 밀 때, 속 꼬치는 안 셈)", X.post_stress(H * (zw - Z_COL), POST_R, K.FIT_D / 2), X.LIM_X),
            ("받침 축 뿌리(손잡이 앞 끝을 10 뉴턴으로 밀 때)", X.post_stress(front10 * (zw - Z_COL), POST_R, K.FIT_D / 2), X.LIM_X),
            ("축 꼬치(팔을 옆에서 50 뉴턴으로 밀 때, 받침 축 끝에서 팔 가운데 판까지)", X.skewer(H, zw - Z_POST, d, "외팔"), X.LIM_SK),
            ("축 꼬치(손잡이 앞 끝을 10 뉴턴으로 밀 때)", X.skewer(front10, zw - Z_POST, d, "외팔"), X.LIM_SK),
            ("받침판의 축 둘레(팔을 옆에서 50 뉴턴으로 밀 때)", X.beta_post(H * (Z_ARM1 - Z_PL), 12.0, Z_PL), X.LIM_P),
            ("육각 돌기 뿌리(팔을 옆에서 50 뉴턴으로 밀 때)", X.post_stress(H * (Z_HX - Z_C1) / 2, HEX / 2, BORE_R), X.LIM_X),
            ("원뿔 홈 턱(손가락으로 10 뉴턴 누를 때)", 6 * 10.0 * LIP_H / (10.0 * lipw ** 2), X.LIM_X),
            ("수레 옆 턱(수레를 앞으로 50 뉴턴으로 당길 때)", 6 * out_f * (Z_HD - CAR_Z0) / 2 / (CAR_L * lip_t ** 2), X.LIM_P),
            ("수레 실 구멍 옆 살(실을 50 뉴턴으로 당길 때)", X.KT_HOLE * H / (2 * (CAR_Z1 - Z_T - THOLE) * CAR_L), X.LIM_P)]


# ═════════════════ 검사 ═════════════════
def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    used = used_holes()
    bb = [m.bounding_box() for m in (base_asm(), rail_asm())] + [v.bounding_box() for t in POSES for v in movers(t).values()]
    lo_x, hi_x = min(b[0] for b in bb), max(b[3] for b in bb)
    lo_y, hi_y = min(b[1] for b in bb), max(b[4] for b in bb)
    rows.add("자리: 꼬치가 뒤판 구멍에(겹치는 구멍 없음), 모든 것이 뒤판 가로 폭 안이고 바닥판 위",
             all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used) and lo_x >= K.BOARD_X[0] - 1e-3 and hi_x <= K.BOARD_X[1] + 1e-3 and lo_y >= K.BASE_TOP and hi_y <= K.BOARD_Y[1],
             f"원뿔 축 {H_O}, 받침판 {', '.join(H_PL)}, 레일 {', '.join(H_RL + H_SC)}. 가로 {lo_x:.0f}에서 {hi_x:.0f}, 높이 {lo_y:.0f}에서 {hi_y:.0f}")

    # 요점
    degs = np.linspace(0.0, 360.0, 181)
    xs = np.array([xh_of(float(t)) for t in degs])
    rs = np.array([r_of(phi_of(float(t))) for t in degs])
    v = -np.diff(xs) / np.diff(degs * DEG)
    rm = (rs[1:] + rs[:-1]) / 2
    err = float(np.max(np.abs(v / rm - 1)))
    rows.add("요점: 같은 빠르기로 돌릴 때 수레 빠르기가 감기는 반지름을 따라 줄어듦",
             bool(np.all(np.diff(xs) < 0) and np.all(np.diff(rs) < 0) and np.all(np.diff(v) < 0.05) and err < 0.06 and v[0] / v[-1] > 1.8),
             f"감기는 반지름 {rs[0]:.1f}에서 {rs[-1]:.1f} mm, 1 rad 돌 때 수레가 가는 거리 {v[0]:.1f}에서 {v[-1]:.1f} mm({v[0] / v[-1]:.2f}배). 반지름과 어긋남 최대 {100 * err:.1f}퍼센트")
    gaps = [MARKS[k] - MARKS[k + 1] for k in range(NMARK)]
    rows.add("눈금: 8분의 1바퀴마다 수레가 간 거리가 차례로 줄고, 수레가 눈금 판과 레일 위에 있음",
             all(a > b + 0.5 for a, b in zip(gaps, gaps[1:])) and min(MARKS) > RAIL_X0 + 1.0 and max(MARKS) + CAR_L <= RAIL_X1 + 1e-6,
             "눈금 사이 " + ", ".join(f"{g:.1f}" for g in gaps) + f" mm. 수레 왼쪽 면 {X_START:.1f}에서 {X_END:.1f}, 레일 {RAIL_X0:g}에서 {RAIL_X1:g}")

    # 실
    lens, fleet, worst_rope = [], 0.0, 0.0
    for t in degs[::6]:
        phi, f = solve_phi(float(t) * DEG, GAMMA, xh_of(float(t)))
        lens.append(wound(phi) + f - L_ROPE)
        fleet = max(fleet, math.degrees(math.asin(abs(Z_T - z_of(phi)) / f)))
    cone0 = cone_local()
    for t in POSES:
        c = cone0.rotate((0, 0, t)).translate((CC[0], CC[1], 0))
        rp = cord(rope_points(t))
        worst_rope = max(worst_rope, X.hit(rp, c), *(X.hit(rp, S0[k]) for k in ("받침판", "레일", "축 꼬치", "고리")), *(X.hit(rp, movers(t)[k]) for k in ("팔", "수레")))
    phis = [phi_of(float(t)) for t in degs[::6]]
    rows.add("실: 길이가 그대로이고 홈 속에 감기며, 곧은 가닥이 다른 것에 안 닿고 홈에서 옆으로 벗어나는 각이 턱의 기울기보다 작음",
             max(map(abs, lens)) < 1e-6 and min(phis) > 0.2 and max(phis) < PHI_END and worst_rope < 0.3 and fleet < 20.0,
             f"감긴 각 {min(phis) / DEG:.0f}에서 {max(phis) / DEG:.0f}도(홈은 {PHI_END / DEG:.0f}도까지). 실과 겹침 최대 {worst_rope:.3f} 세제곱 mm, 옆으로 벗어나는 각 최대 {fleet:.1f}도(턱 40도)")
    mW, mC = weights()
    omega = TAU / 4.0
    over = (R_A * omega) ** 2 / (2 * 0.2 * 9810.0)
    lock_car = CAR_L / (2.0 * H_EFF)
    rows.add("실이 팽팽: 감을 때는 수레의 끌림이 실을 당기고, 4초에 한 바퀴 돌리다 멈춰도 수레가 더 미끄러지는 거리가 1 mm 아래",
             over < 1.0, f"수레 {mC:.1f} g, 원뿔과 팔 {mW:.1f} g. 마찰 0.2 로 더 미끄러지는 거리 {over:.2f} mm. 빨리 돌리면 늘어질 수 있음(학생 글에 적음)")
    rows.add("수레가 안 잠김: 실이 레일보다 앞을 당겨 생기는 비틀림에도 잠기는 마찰 계수가 0.847 넘음", lock_car >= X.LOCK_NEED,
             f"수레 길이 {CAR_L:g}, 실과 레일 머리 가운데의 앞뒤 거리 {H_EFF:.1f} mm, 잠기는 마찰 {lock_car:.2f}")

    # 손잡이
    worst = (99.0, "")
    for t in POSES:
        others = {k: v_ for k, v_ in {**S0, **movers(t)}.items() if k not in ("손잡이 꼬치",)}
        g = X.finger_gap(hand_at(t), K.SKEWER_D / 2, Z_HA, others)
        worst = min(worst, g)
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞, 쥔 손가락이 다른 것과 떨어짐", RH >= 18 and Z_HA >= Z_ARM1 + X.FING_L and worst[0] >= X.FING_NEED,
             f"반지름 {RH:g} mm, 팔 앞으로 {Z_HA - Z_ARM1:g} mm, 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}")
    tl = X.turn_lock(J_O, hands(0.0))
    rows.add(*X.lock_row({"원뿔 축(손 힘의 비틀림)": tl}))
    rows.add(*X.hand_row({"손잡이 돌리기(수레에 1 뉴턴 짐)": hand_table()}))

    # 끼임, 응력, 뽑힘
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 원뿔, 크랭크 팔, 손잡이, 수레, 레일, 눈금 판, 꼬치, 받침판, 고리, 뒤판, 바닥판")
    rows.stress(stress_rows(), note="손잡이 꼬치는 앞 끝을 10 뉴턴으로 밂. 출력 부품을 잡고 밀거나 당기는 힘은 50 뉴턴, 얇은 턱을 누르는 손가락은 10 뉴턴")
    rows.pegs(pulls(), len(H_PL) + len(H_RL) + len(H_SC))

    vol, who, n = X.overlap(statics(), movers, [float(t) for t in np.linspace(0.0, 360.0, 25)])
    rows.add("실제 입체끼리 겹침 0", vol <= X.TOL_V, f"{n}자세(15도마다), 모든 짝에서 겹침 최대 {vol:.4f} 세제곱 mm{('(' + who + ')') if vol > 1e-6 else ''}")

    f_, b_ = (0, 0, 1), (0, 0, -1)
    S, m = statics(), movers(0.0)
    stop = {"원뿔 앞": X.first_stop(m["원뿔"], [S["고리"], m["팔"]], f_) if False else X.first_stop(m["원뿔"] + m["팔"], [S["고리"]], f_),
            "원뿔 뒤": X.first_stop(m["원뿔"], [S["받침판"]], b_), "원뿔 옆": X.first_stop(m["원뿔"], [S["받침판"]], (1, 0, 0)),
            "수레 앞": X.first_stop(m["수레"], [S["레일"]], f_), "수레 뒤": X.first_stop(m["수레"], [S["레일"]], b_),
            "수레 위": X.first_stop(m["수레"], [S["레일"]], (0, 1, 0)), "수레 아래": X.first_stop(m["수레"], [S["레일"]], (0, -1, 0))}
    rows.add("안 빠짐: 고리, 받침 축, 레일의 비둘기 꼬리가 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 1.0 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))

    # 조립
    z, side = (0, 0, 1), (1, 0, 0)
    todo = [("받침판", S["받침판"], z, 40), *((f"받침 꼬치 {h}", S[f"꼬치 {h}"], z, 30) for h in H_PL), ("레일", S["레일"], z, 40),
            *((f"레일 꼬치 {h}", S[f"꼬치 {h}"], z, 30) for h in (*H_RL, *H_SC))]
    od = X.assembly([S["뒤판"], S["바닥판"]], todo)
    built = [S["뒤판"], S["바닥판"], S["받침판"], S["레일"], *(S[f"꼬치 {h}"] for h in (*H_PL, *H_RL, *H_SC))]
    car_end = car_local().translate((X_START, YR, 0))
    od += X.assembly(built, [("수레를 오른쪽 끝에서", car_end, side, 30)])
    od += X.assembly([*built, car_end], [("원뿔", m["원뿔"], z, 40), ("팔과 손잡이", m["팔"] + m["손잡이 꼬치"], z, 40), ("축 꼬치", S["축 꼬치"], z, 50), ("고리", S["고리"], z, 30)])
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)

    proud = {"원뿔 축": SK_AX - K.BOARD_T, "받침판": SK_P - K.BOARD_T, "레일": SK_P - K.BOARD_T}
    cover = {"원뿔 축": SK_AX - K.BOARD_T >= Z_ARM1 + 2.0, "받침판": SK_P - K.BOARD_T <= Z_PL + 1e-9, "레일": SK_P - K.BOARD_T <= Z_HD,
             "눈금 판": SK_P - K.BOARD_T <= SC_Z + 1e-9, "손잡이": SK_HA - (Z_ARM1 - Z_C1) >= 15}
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 앞 끝이 돌거나 미끄러지는 것에 안 걸림", all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(proud.values()) <= 60 and all(cover.values()),
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v_:g} mm" for k, v_ in proud.items()) + ". 멈춤 고리 2 mm 1개")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used_ = [(int(a_), int(b)) for t_ in T[1:] for a_, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [v_ for u in BUY for v_ in u]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(used) and all(s_["count"] == len(s_["at"]) for s_ in SKEWERS)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named ^ set(used)}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"원뿔": ("#fde047", "#854d0e"), "팔": ("#cbd5e1", "#334155"), "수레": ("#f87171", "#991b1b"), "레일": ("#bbf7d0", "#166534"), "받침": ("#e2e8f0", "#475569")}
THR = "#1d4ed8"


def spiral_line(deg, a, b, n=200):
    """감긴 실이나 빈 홈(앞에서 본 선)"""
    th = deg * DEG
    return [pol(r_of(p), th + GAMMA - p, CC) for p in np.linspace(a, b, n)]


def front(deg):
    """앞에서 본 모양"""
    xh, phi = xh_of(deg), phi_of(deg)
    cone = circ(R_F, CC)
    arm = affinity.translate(affinity.rotate(arm_plan(), deg, origin=(0, 0)), *CC)
    car = box(xh, YR - CAR_HW, xh + CAR_L, YR + CAR_HW)
    rail = unary_union([rail_plan(), box(RAIL_X0, YR - HD1, RAIL_X1, YR + HD1)])
    wound_ = LineString(spiral_line(deg, 0.0, phi)).buffer(0.7)
    straight = LineString([spiral_line(deg, phi, phi, 1)[0], (xh, YR)]).buffer(0.7)
    return {"원뿔": cone, "홈": LineString(spiral_line(deg, 0.0, PHI_END)).buffer(1.3), "감긴": wound_, "곧은": straight, "팔": arm,
            "손잡이": circ(K.SKEWER_D / 2 + 1.0, hand_at(deg)), "수레": car, "레일": rail, "받침": plate_plan()}


def draw_marks(f):
    for k, x in enumerate(MARKS):
        f.path(box(x - 0.5, (SC_Y1 - 14.0) if k % 4 == 0 else (SC_Y1 - 9.0), x + 0.5, SC_Y1), "#166534", "#166534", 0.4)


def draw_assembly():
    f = K.Fig(1500, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이를 시계 반대 방향으로 같은 빠르기로 돌려요. 실이 가는 데에 감길수록 수레가 느려져요", "s", "start", px=True)
    f.at(720, 885, 4.8)
    f.board(cols=("A", "U"), rows=(1, 14))
    f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    deg = 120.0
    q = front(deg)
    f.path(q["레일"], *COL["레일"], 1.0, 0.95)
    draw_marks(f)
    f.path(q["원뿔"], *COL["원뿔"], 1.0, 0.95)
    f.path(q["홈"], "#eab308", "#a16207", 0.6, 0.9)
    f.path(q["감긴"], THR, THR, 0.5)
    f.path(q["곧은"], THR, THR, 0.5)
    f.path(q["팔"], *COL["팔"], 1.0, 0.8)
    f.path(q["손잡이"], *COL["수레"], 1.0, 1.0)
    f.path(front(300.0)["수레"], *COL["수레"], 1.0, 0.18)
    f.path(q["수레"], *COL["수레"], 1.0, 0.95)
    for h in used_holes():
        x, y = K.hole(h)
        if h in H_PL:
            continue
        f.skewer_end(x, y, name="")
        f.text(x, y - 6.0, h, "hn")
    xh = xh_of(deg)
    f.line(xh - 4, YR + 22, xh - 34, YR + 22, "arr", False, True)
    f.arc_arrow(CC[0], CC[1], R_F + 5, 200, 250)
    hx, hy = hand_at(deg)
    f.label(hx, hy, -96, 145, "손잡이", "start")
    f.label(CC[0] + 8, CC[1] - 25, -96, 40, "원뿔(나선 홈)", "start")
    f.label(20.0, YR + 1.0, 14, 135, "면실", "start")
    f.label(xh + 14, YR + 8, 70, 135, "수레", "start")
    f.label(20.0, YR - 8.0, -10, 45, "레일", "start")
    f.label(MARKS[6], SC_Y1 - 8.0, 28, 45, "눈금(8분의 1바퀴마다)", "start")
    f.text(20, 920, "받침판 꼬치: " + ", ".join(H_PL), "s", "start", px=True)
    for i, t_ in enumerate((f"수레가 가는 거리 {X_START - X_END:.0f} mm, 원뿔 축 {H_O}", f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 1개", f"면실 {ROPE_CM} cm")):
        f.text(20, 938 + 16 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"cone": (220, 270, 4.0), "base": (560, 262, 3.0), "crank": (900, 270, 5.0), "rail": (500, 640, 4.4), "carriage": (1160, 640, 5.0)}
    more = {"cone": [f"실 가운데 반지름 {R_A:g}에서 {R_B:g}"], "base": [f"축 지름 {2 * POST_R:.0f}"], "crank": [f"손잡이는 축에서 {RH:g}"],
            "rail": [f"머리 폭 {2 * HD1:g}, 눈금 {NMARK + 1}개"], "carriage": [f"길이 {CAR_L:g}, 실 구멍 지름 {2 * THOLE:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 30, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in (b[5] - 0.3, b[2] + 0.3):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 30 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 852, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개.",
                     f"준비물: 면실 {ROPE_CM} cm 1줄."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(0.0)
    base, rail, cone, arm, car = q["받침"], q["레일"], q["원뿔"], q["팔"], q["수레"]
    rope = unary_union([q["감긴"], q["곧은"]])
    grooved = cone.difference(q["홈"].boundary.buffer(0.35))
    pl = list(H_PL)
    rl = [*H_RL, *H_SC]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[base], sk=pl),
        dict(cap=T[2], new=[rail], old=[base], sk=rl, sk_old=pl),
        dict(cap=T[3], new=[car], old=[base, rail], sk_old=[*pl, *rl]),
        dict(cap=T[4], new=[grooved], old=[rail, car], sk_old=rl),
        dict(cap=T[5], new=[arm, q["손잡이"]], old=[rail, car, grooved], sk=[H_O], sk_old=rl),
        dict(cap=T[6], new=[rope], old=[rail, car, cone, arm], sk_old=rl),
        dict(cap=T[7], old=[rail, car, cone, arm, rope], sk_old=rl, spin=[(CC[0], CC[1], R_F + 5, 200, 250)], arrows=[(X_START - 4, YR + 22, X_START - 44, YR + 22)]),
        dict(cap=T[8], old=[rail, front(360.0)["수레"], cone], sk_old=rl, arrows=[(X_END + 4, YR + 22, X_END + 44, YR + 22)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(2, 14), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 끼우는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(0.0)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    pegs = lambda hs: [sk_(SK_P, h, S[f"꼬치 {h}"]) for h in hs]                       # noqa: E731
    thread = cord(rope_points(0.0), 0.8)
    return dict(turn=0, view=dict(az=28, el=16), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", S["받침판"]), *pegs(H_PL)]),
        dict(text=T[2], add=[pr("rail", S["레일"]), *pegs([*H_RL, *H_SC])]),
        dict(text=T[3], add=[pr("carriage", m["수레"])]),
        dict(text=T[4], add=[pr("cone", m["원뿔"])]),
        dict(text=T[5], add=[sk_(SK_HA, "손잡이", m["손잡이 꼬치"]), pr("crank", m["팔"]), sk_(SK_AX, H_O, S["축 꼬치"]), dict(kind="ring", t=2, solid=S["고리"])]),
        dict(text=T[6], add=[dict(kind="buy", label=f"면실 {ROPE_CM} cm", solid=thread)]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
