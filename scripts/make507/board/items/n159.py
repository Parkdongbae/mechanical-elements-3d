# 159 줄과 도르래 발판 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m159.ts, 키트 src/mm507/kit/k158.ts(K159·treadle159), 설계표 docs/mm507-sheets/159.md.
# 원문: 158 의 변형으로, 연결봉 대신 줄과 도르래를 쓴다. 발판을 밟으면 줄이 도르래를 넘어 원판의 크랭크 핀을 당겨 원판을 돌린다.
#
# 원본과 같은 것: 부품 구성(받침대 둘 · 크랭크 원판 · 핀에 거는 줄 고리 · 도르래 · 줄 하나 · 왼끝을 밟는 발판), 층 차례(받침, 원판, 그 앞 한 평면에 줄·도르래·발판),
#   크랭크 = 원판 반지름의 0.4배쯤, 발판 길이 108, 발판이 위아래로 15.5도씩, 줄이 도르래 왼쪽 위로 들어가 오른쪽에서 거의 수직으로 내려와 발판을 꿴 자리에서 매듭, 줄 길이가 늘 같다는 식으로 푸는 움직임.
# 바꾼 것(까닭은 GUIDE.simplify): 원판을 1.8배로 키우고 100원 동전을 넣음(작은 원판은 가벼워 기세로 못 돎. 동전은 한쪽에 몰아, 밟을 때 들어 올렸다가 발판이 올라가는 반 바퀴에 내려오며 원판을 돌림), 줄 매는 자리를 발판 끝 쪽으로(당기는 힘이 작아짐),
#   두 받침대와 도르래 축을 받침 하나로, 도르래 둘레 줄 지킴 기둥 셋, 발판 멈춤 기둥 둘, 발판 끝 디딤턱.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0).
import io
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 159
NAME = "줄과 도르래 발판"
MODEL = "m159"
DEG = math.pi / 180

# ═════════════════ 원본 값(모델 × 50)과 자리 ═════════════════
U = K.UNIT
M_O, M_C, M_Q = (-1.1 * U, 1.54 * U), (0.08 * U, 2.7 * U), (1.37 * U, 0.91 * U)
M_R, M_CR, M_RP, M_A, M_BAR = 0.66 * U, 0.27 * U, 0.33 * U, 1.01 * U, 2.16 * U      # 33, 13.5, 16.5, 50.5, 108
H_O, H_C, H_Q = "F7", "K13", "U4"
O, C, Q = K.hole(H_O), K.hole(H_C), K.hole(H_Q)                                      # (-50, 80) (0, 140) (100, 50)
H_PEG = ("B1", "U1", "J1", "L15", "I13")
R_D = 60.0                              # 원판
CR = 22.9                               # 크랭크(원판 반지름의 0.38배, 원본은 0.41배)
RP = 22.0                               # 도르래에 걸린 줄 가운데 반지름
LA, UP = 86.0, 9.5                      # 발판 축 ~ 줄 구멍(막대를 따라), 줄이 나오는 막대 윗면
LP, BAR = 94.0, M_BAR                   # 발판 축 ~ 디딤턱 가운데, 발판 길이
LOW = 15.5 * DEG                        # 가장 내려간 각

# ═════════════════ 앞뒤(z) ═════════════════
Z_B, Z_T, Z_K = 3.2, 6.0, 3.9           # 받침: 원판 뒤, 그 밖, 원판이 닿는 자리
D0, D1 = 4.1, 10.2                      # 원판
CLIP_T, GAP = 2.0, 0.2                  # 트인 고리 두께, 앞뒤 틈
GRV_H, LIP_H = CLIP_T + 0.2, 1.6        # 고리 홈 높이, 그 위 턱
ZC = 16.2                               # 줄이 지나는 높이
E0, LUG0, LUG1 = D1 + 0.2, 13.1, 19.4   # 줄 고리: 뒤, 귀 뒤, 앞
B0, B1 = 12.8, 20.4                     # 발판
P_HALF = 4.8
P0, P1 = ZC - P_HALF, ZC + P_HALF       # 도르래 11.4~21
Z_PED = 46.0                            # 디딤턱 앞끝
GRV = lambda face: face + GAP - 0.1     # 홈 아랫면(부품 앞면 face 에서)   # noqa: E731
TOP = lambda face: GRV(face) + GRV_H + LIP_H   # 굴대 끝   # noqa: E731
SK_BACK = -8.0

# ═════════════════ 치수 ═════════════════
R_AX, CLR = 5.2, 0.2                    # 굴대(넷 모두 같음), 구멍 틈
R_BO = R_AX + CLR
R_GV = 4.1                              # 고리 홈 바닥 반지름(턱이 1.1 나옴)
CL_IN, CL_W, CL_OPEN = 4.2, 3.0, 7.7    # 트인 고리: 안 반지름, 살 폭, 입구 너비(홈 지름 8.2 보다 0.5 좁음)
R_KO, R_KC, R_KQ = 26.0, 10.0, 14.0     # 굴대 밑 넓은 자리
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
CO_HR, CO_LIP = 12.3, 10.6              # 동전 구멍 반지름, 앞 턱 반지름(45도 비탈)
CO_R = R_D - 2.2 - CO_HR                # 45.5
POCKETS = tuple((a, 2) for a in (-30.0, 5.0, 40.0, 75.0, 110.0))          # (핀에서 잰 각, 동전 수)
N_COIN = sum(n for _, n in POCKETS)
R_BASE = R_D + 2.0
R_EYE, LUG_W, LUG_L = 7.7, 11.0, 15.3   # 줄 고리: 둥근 몸, 귀 폭, 귀 끝(핀에서)
WIN = (7.5, 11.6, 5.4)                  # 매듭 창: 핀에서 시작·끝, 너비
ROPE_D, R_HOLE = 1.5, 1.1
RG = RP - ROPE_D / 2 - 0.05             # 도르래 홈 바닥
G_DEP, G_FLAT = 2.0, 1.6
RPO = RG + G_DEP                        # 도르래 바깥 반지름
R_GD, GD_GAP, GD_ANG = 3.5, 0.8, (122.0, 75.0, 28.0)      # 줄 지킴 기둥 셋
GD_TOP = P1 + 0.6
HUB_Q, H_MID, H_END = 14.0, 21.0, 12.0   # 발판 허브 반지름, 줄 구멍 자리 높이, 끝 높이
PED_X, PED_H = 14.0, 7.6                # 디딤턱 너비·높이
S_ST, R_ST = 30.0, 4.5                  # 발판 멈춤 기둥: 축에서 거리, 반지름
S_UP, UP_SLACK = 26.0, 4.0              # 위 멈춤 기둥: 축에서 거리(16 mm 손가락이 못 들어가게 가까이), 가장 올라간 자리에서 더 가면 멈추는 각
ST_SLACK = 0.6                          # 가장 내려간 자리보다 이만큼(도) 더 내려가면 멈춤
SK_PEG = 15

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
MUS = (0.2, 0.3, 0.5)
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
PEG_LIM = PEG_PULL / 1.1
LOCK_NEED = 0.77 * 1.1
FING_D, FING_L, FING_GAP = 16.0, 15.0, 13.2
PINCH_LIM = 140.0 / 4 / 1.1
CORD_LIM = 40.0 * 0.5 / 1.1             # n134: 면실 끈 1.5 mm 가 끊어지는 힘(낮게 잡음) × 매듭에서 약해지는 비율
RHO, FILLS = 1.24e-3, (0.5, 0.9)        # 그램/세제곱 mm, 가장 가볍게·무겁게 뽑힐 때 꽉 찬 무게의 몇 배
G_ = 9.81e-3
E_PLA = 2300.0

SKEWERS = [dict(len=SK_PEG, count=len(H_PEG), use="받침 붙잡기(받침을 지나 뒤판에)", at=list(H_PEG))]
RINGS = {2: 0, 4: 0}


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def polar(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _place(m, rad, c):
    return m.rotate((0.0, 0.0, rad / DEG)).translate((c[0], c[1], 0.0))


def _cross(a, b):
    return float(a[0] * b[1] - a[1] * b[0])


def _bb_hit(a, b, gap=0.0):
    A_, B_ = a.bounding_box(), b.bounding_box()
    return all(A_[i] - gap <= B_[i + 3] and B_[i] - gap <= A_[i + 3] for i in range(3))


def hit(a, b):
    return max(0.0, float((a ^ b).volume())) if _bb_hit(a, b) else 0.0


def _tilt(m, c, ax_deg, th):
    """입체를 점 c 를 지나고 앞에서 보아 ax_deg 방향인 축 둘레로 th 도 기울임"""
    return m.translate((-c[0], -c[1], -c[2])).rotate((0, 0, -ax_deg)).rotate((th, 0, 0)).rotate((0, 0, ax_deg)).translate(tuple(c))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


def tube(pts, r=ROPE_D / 2, seg=10):
    """점을 잇는 끈 입체"""
    ball, out = mf.Manifold.sphere(r, seg), []
    for a, b in zip(pts[:-1], pts[1:]):
        if math.dist(a, b) > 1e-6:
            out.append(mf.Manifold.batch_hull([ball.translate(tuple(a)), ball.translate(tuple(b))]))
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


# ═════════════════ 움직임(원본 k158 의 treadle159 와 같은 식: 줄 온 길이가 늘 같음) ═════════════════
def tangent(p, side, c=C):
    """점 p 에서 도르래 줄 원에 그은 접선이 닿는 각(라디안)과 곧은 가닥 길이. side −1 = 왼쪽 위로 들어가는 쪽, +1 = 오른쪽으로 나오는 쪽"""
    dx, dy = p[0] - c[0], p[1] - c[1]
    d = math.hypot(dx, dy)
    return math.atan2(dy, dx) + side * math.acos(RP / d), math.sqrt(d * d - RP * RP)


def pin_xy(ph, o=O):
    return (o[0] + CR * math.cos(ph), o[1] + CR * math.sin(ph))


def knot_xy(dn, q=Q):
    """발판이 dn(라디안, 왼끝이 내려간 각)일 때 줄이 막대 윗면으로 나오는 자리"""
    c_, s_ = math.cos(dn), math.sin(dn)
    return (q[0] - LA * c_ - UP * s_, q[1] - LA * s_ + UP * c_)


def cord_of(ph, dn, o=O, c=C, q=Q):
    p, e = pin_xy(ph, o), knot_xy(dn, q)
    a1, l1 = tangent(p, -1, c)
    a2, l2 = tangent(e, 1, c)
    w = (a1 - a2) % (2 * math.pi)
    return dict(len=l1 + l2 + RP * w, l1=l1, l2=l2, a1=a1, a2=a2, wrap=w, pin=p, end=e)


@lru_cache(None)
def cord_len():
    """줄의 온 길이(핀 가운데 ~ 막대 윗면): 핀이 도르래에 가장 가까울 때 발판이 LOW 에 오게"""
    return min(cord_of(math.radians(i / 10), LOW)["len"] for i in range(3600))


def solve_down(ph, o=O, c=C, q=Q, L=None):
    L = cord_len() if L is None else L
    lo, hi = -60 * DEG, 40 * DEG
    for _ in range(50):
        mid = (lo + hi) / 2
        if cord_of(ph, mid, o, c, q)["len"] < L:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


DN_STOP = LOW + ST_SLACK * DEG           # 발판이 멈춤 기둥에 닿는 각


def kin(ph, dL=0.0):
    """원판 각 ph(라디안, 반시계. 0 = 핀이 오른쪽)일 때 자세. dL = 줄을 이만큼 길게 묶은 경우(남으면 발판이 멈춤 기둥에 얹힘)"""
    dn = min(solve_down(ph, L=cord_len() + dL), DN_STOP)
    s = cord_of(ph, dn)
    r = cord_of(0.0, solve_down(0.0))
    s.update(phi=ph, down=dn, eye=math.atan2(C[1] + RP * math.sin(s["a1"]) - s["pin"][1], C[0] + RP * math.cos(s["a1"]) - s["pin"][0]),
             spin=_wrap(s["a2"] - r["a2"]) - (s["l2"] - r["l2"]) / RP,
             pedal=(Q[0] - LP * math.cos(dn), Q[1] - LP * math.sin(dn)))
    return s


NS = 720


@lru_cache(None)
def sweep():
    return tuple(kin(2 * math.pi * i / NS) for i in range(NS))


@lru_cache(None)
def dead():
    """발판이 맨 위·맨 아래일 때 원판 각(도)"""
    d = [s["down"] for s in sweep()]
    return d.index(min(d)) * 360 / NS, d.index(max(d)) * 360 / NS


@lru_cache(None)
def table():
    """원판 각마다: f1 = 핀 쪽 가닥이 원판 1 라디안에 길어지는 양(= 줄 당김의 지렛대), 그 미분, 발판 각의 1·2차 미분, 발판 각, 줄이 발판을 당기는 지렛대, 감긴 각"""
    s = sweep()
    F = np.array([q["l1"] for q in s]) + RP * np.unwrap([q["a1"] for q in s])
    d, h = np.array([q["down"] for q in s]), 2 * math.pi / NS
    D = lambda y: (np.roll(y, -1) - np.roll(y, 1)) / (2 * h)   # noqa: E731
    arm = np.array([(cord_of(0.0, x + 1e-4)["len"] - cord_of(0.0, x - 1e-4)["len"]) / 2e-4 for x in d])
    return np.array([D(F), D(D(F)), D(d), D(D(d)), d, arm, [q["wrap"] for q in s]])


# ═════════════════ 입체 ═════════════════
def axle(z0, face, c=(0.0, 0.0)):
    """굴대: z0 에서 시작, 부품 앞면 face 바로 앞에 트인 고리가 들어가는 홈, 그 앞에 1.1 나온 턱(끝은 비스듬히 깎음)"""
    g, t = GRV(face), TOP(face)
    m = _cyl(R_AX, z0, g, *c, 96) + _cyl(R_GV, g - 0.1, g + GRV_H + 0.1, *c, 96)
    return m + _cyl(R_AX, g + GRV_H, t - 0.5, *c, 96) + _cone(R_AX, R_AX - 0.5, t - 0.51, t, *c, 96)


def clip_plan():
    """트인 고리: 옆에서 밀어 넣으면 벌어졌다가 홈에 물림. 입구 모서리는 비스듬히 벌림"""
    g = circ(CL_IN + CL_W).difference(circ(CL_IN))
    h, x0 = CL_OPEN / 2, math.sqrt(CL_IN ** 2 - (CL_OPEN / 2) ** 2)
    mouth = unary_union([box(0.0, -h, 20.0, h), Polygon([(x0 + 1.0, h), (x0 + 1.0, -h), (12.0, -h - (11.0 - x0)), (12.0, h + (11.0 - x0))])])
    g = g.difference(mouth)
    return g.buffer(-0.4, 8).buffer(0.4, 8)


@lru_cache(None)
def clip_local():
    return K.prism(clip_plan(), 0.0, CLIP_T)


CLIP_AT = dict(O=180.0, A=0.0, C=90.0, Q=0.0)      # 트인 고리의 입구 방향(도)


def clip_at(key, c, face, extra=0.0):
    return clip_local().rotate((0, 0, CLIP_AT[key] + extra)).translate((c[0], c[1], face + GAP))


@lru_cache(None)
def disk_local():
    """원판: 원점 = 축, 크랭크 핀이 +x. 동전 구멍은 뒤에서 넣고 앞쪽은 45도 비탈 턱으로 좁아짐(서포트 없이 뽑힘)"""
    m = _cyl(R_D, D0, D1, 0, 0, 192) - _cyl(R_BO, D0 - 1, D1 + 1, 0, 0, 96)
    for a, n in POCKETS:
        x, y = polar(CO_R, a)
        dz = D0 + n * COIN_T + 0.3
        m = m - _cyl(CO_HR, D0 - 1, dz, x, y, 96) - _cone(CO_HR, CO_LIP, dz - 0.001, dz + CO_HR - CO_LIP, x, y, 96) - _cyl(CO_LIP, D0, D1 + 1, x, y, 96)
    return m + axle(D1 - 0.01, LUG1, (CR, 0.0))


def coins_local():
    return [_cyl(COIN_D / 2, D0 + 0.05 + COIN_T * j + 0.02 * j, D0 + 0.05 + COIN_T * (j + 1) + 0.02 * j, *polar(CO_R, a), 64) for a, n in POCKETS for j in range(n)]


def eye_plan():
    g = unary_union([circ(R_EYE), box(0.0, -LUG_W / 2, LUG_L, LUG_W / 2).buffer(-2, 8).buffer(2, 8)])
    return g.difference(circ(R_BO)).difference(box(WIN[0], -WIN[2] / 2, WIN[1], WIN[2] / 2))


@lru_cache(None)
def eye_local():
    """줄 고리: 원점 = 핀 가운데, 귀가 +x(도르래 쪽). 귀 끝 벽의 가로 구멍으로 끈이 나가고 매듭은 창 안에 걸림"""
    m = K.prism(eye_plan(), LUG0, LUG1) + K.prism(circ(R_EYE).difference(circ(R_BO)), E0, LUG0 + 0.01)
    bore = mf.Manifold.cylinder(LUG_L - WIN[1] + 2, R_HOLE, R_HOLE, 24).rotate((0, 90, 0)).translate((WIN[1] - 1, 0, ZC))
    return m - bore


def pulley_prof():
    hf = G_FLAT / 2
    return [(R_BO, P0), (RPO, P0), (RPO, ZC - hf - G_DEP), (RG, ZC - hf), (RG, ZC + hf), (RPO, ZC + hf + G_DEP), (RPO, P1), (R_BO, P1)]


@lru_cache(None)
def pulley_local():
    m = mf.Manifold.revolve(mf.CrossSection([pulley_prof()], mf.FillRule.NonZero), 128)
    for i in range(6):
        m = m - _cyl(5.0, P0 - 1, P1 + 1, *polar(14.0, 60 * i), 48)
    return m


def bar_plan():
    """발판(원점 = 발판 축, 왼끝이 −x): 줄 매는 자리가 가장 높고 끝으로 갈수록 가늘어짐"""
    mid = box(-LA - 6, -H_MID / 2, -LA + 6, H_MID / 2)
    return unary_union([circ(HUB_Q), unary_union([circ(H_MID / 2), mid]).convex_hull, unary_union([mid, circ(H_END / 2, (-BAR + H_END / 2, 0))]).convex_hull]).difference(circ(R_BO))


@lru_cache(None)
def bar_local():
    m = K.prism(bar_plan(), B0, B1)
    m = m + _bx(-LP - PED_X / 2 + 0.5, -LP + PED_X / 2 - 0.5, H_END / 2 - PED_H - 0.5, H_END / 2 - 0.5, B1 - 0.01, Z_PED)
    bore = mf.Manifold.cylinder(H_MID + 4, R_HOLE, R_HOLE, 24).rotate((90, 0, 0)).translate((-LA, H_MID / 2 + 2, ZC))
    return m - bore


@lru_cache(None)
def stop_xy():
    """발판 멈춤 기둥: LOW 보다 ST_SLACK 도 더 내려간 발판의 아랫변에 닿는 자리"""
    lo = bar_plan().simplify(0.01)
    dn = LOW + ST_SLACK * DEG
    y = 0.0
    while lo.distance(Point(-S_ST, y)) < R_ST:            # 기둥이 아랫변에 막 닿는 높이
        y -= 0.02
    p = (-S_ST, y)
    return (Q[0] + p[0] * math.cos(dn) - p[1] * math.sin(dn), Q[1] + p[0] * math.sin(dn) + p[1] * math.cos(dn))


@lru_cache(None)
def stop_up_xy():
    """위 멈춤 기둥: 가장 올라간 자리보다 UP_SLACK 도 더 들린 발판의 윗변에 닿는 자리(손으로 발판을 끝없이 젖히지 못하게)"""
    y = 0.0
    while bar_plan().distance(Point(-S_UP, y)) < R_ST:
        y += 0.02
    dn = min(s["down"] for s in sweep()) - UP_SLACK * DEG
    return (Q[0] - S_UP * math.cos(dn) - y * math.sin(dn), Q[1] - S_UP * math.sin(dn) + y * math.cos(dn))


def guard_xy():
    return [polar(RPO + GD_GAP + R_GD, a, C) for a in GD_ANG]


def bell(cx, y_top, y_bot, r_top, waist, foot, flare):
    """종 모양 받침대 윤곽"""
    ys = [y_bot + (y_top - y_bot) * i / 40 for i in range(41)]
    hw = [waist if y >= y_bot + flare else waist + (foot - waist) * (1 - (y - y_bot) / flare) ** 2 for y in ys]
    return unary_union([Polygon([(cx - h, y) for y, h in zip(ys, hw)] + [(cx + h, y) for y, h in zip(ys[::-1], hw[::-1])]), circ(r_top, (cx, y_top))])


Y_BOT = K.BASE_TOP + 0.6


@lru_cache(None)
def base_plan():
    """받침: 원판 뒤 둥근 판(동전이 빠지지 않게 막음) + 발 + 도르래 자리 + 오른쪽 종 모양 받침대"""
    g = [circ(R_BASE, O, 192), box(-97.0, Y_BOT, 110.0, Y_BOT + 17.0), circ(33.0, C), K.stadium(O, C, 44.0), K.stadium(C, (Q[0] - 6, Q[1]), 34.0),
         bell(Q[0], Q[1], Y_BOT, 14.5, 13.0, 14.0, 20.0), box(-90.0, Y_BOT, -10.0, O[1] - 30.0), circ(9.0, stop_xy()), circ(9.0, stop_up_xy()), K.stadium(stop_xy(), (stop_xy()[0], Y_BOT + 9), 16.0)]
    p = unary_union(g).buffer(2.0).buffer(-2.0)
    p = p.intersection(box(-200, Y_BOT, 200, 250))
    p = Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > 60])
    return p.difference(unary_union([circ(8.0, polar(CO_R, 22.5 + 45.0 * i, O)) for i in range(8)]))


def thick_plan():
    return base_plan().difference(circ(R_BASE - 0.5, O, 192))


@lru_cache(None)
def base_solid():
    m = K.prism(base_plan(), 0.0, Z_B) + K.prism(thick_plan(), Z_B - 0.01, Z_T)
    m = m + _cyl(R_KO, Z_B - 0.01, Z_K, *O, 96) + axle(Z_K - 0.01, D1, O)
    m = m + _cyl(R_KC, Z_T - 0.01, P0 - GAP, *C, 96) + axle(P0 - GAP - 0.01, P1, C)
    m = m + _cyl(R_KQ, Z_T - 0.01, B0 - GAP, *Q, 96) + axle(B0 - GAP - 0.01, B1, Q)
    for c in guard_xy():
        m = m + _cyl(R_GD, Z_T - 0.01, GD_TOP, *c, 48)
    for c in (stop_xy(), stop_up_xy()):
        m = m + _cyl(R_ST, Z_T - 0.01, B1, *c, 64)
    for h in H_PEG:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_T + 1, *K.hole(h), 32)
    return m


def _peg(h):
    return _cyl(K.SKEWER_D / 2, SK_BACK, SK_BACK + SK_PEG, *K.hole(h), 32)


# ═════════════════ 조립 ═════════════════
STATIC = ("받침", "뒤판", "바닥판", "원판 고리", "도르래 고리", "발판 고리") + tuple(f"{h} 꼬치" for h in H_PEG)


@lru_cache(None)
def statics():
    b = _bx(*K.BOARD_X, *K.BOARD_Y, -K.BOARD_T, 0.0)
    for h in H_PEG:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    d = {"받침": base_solid(), "뒤판": b, "바닥판": _bx(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0),
         "원판 고리": clip_at("O", O, D1), "도르래 고리": clip_at("C", C, P1), "발판 고리": clip_at("Q", Q, B1)}
    for h in H_PEG:
        d[f"{h} 꼬치"] = _peg(h)
    return d


def rope_pts(s):
    """끈 가운데 줄: 줄 고리 창 안에서 시작해 도르래를 넘어 막대 구멍을 지나 막대 밑까지"""
    a, p = s["eye"], s["pin"]
    arc = [(C[0] + RP * math.cos(s["a1"] - s["wrap"] * i / 60), C[1] + RP * math.sin(s["a1"] - s["wrap"] * i / 60), ZC) for i in range(61)]
    e, dn = s["end"], s["down"]
    h = H_MID + 1.0
    return [(p[0] + (WIN[1] - 1.0) * math.cos(a), p[1] + (WIN[1] - 1.0) * math.sin(a), ZC)] + arc + [(e[0], e[1], ZC), (e[0] + h * math.sin(dn), e[1] - h * math.cos(dn), ZC)]


def rope_solid(s):
    return tube(rope_pts(s))


def knots_solid(s):
    """두 매듭(공으로): 줄 고리 창 안, 막대 밑"""
    q = rope_pts(s)
    dn = s["down"]
    r = 2.0
    a = s["eye"]
    k1 = (q[0][0] - (r - 1.0) * math.cos(a), q[0][1] - (r - 1.0) * math.sin(a), ZC)
    k2 = (q[-1][0] + (r - 0.9) * math.sin(dn), q[-1][1] - (r - 0.9) * math.cos(dn), ZC)
    return [mf.Manifold.sphere(r, 24).translate(k1), mf.Manifold.sphere(r, 24).translate(k2)]


def movers(s, rope=True):
    d = {"원판": _place(disk_local(), s["phi"], O), "줄 고리": _place(eye_local(), s["eye"], s["pin"]), "핀 고리": clip_at("A", s["pin"], LUG1, s["phi"] / DEG),
         "도르래": _place(pulley_local(), s["spin"], C), "발판": _place(bar_local(), s["down"], Q)}
    for i, c in enumerate(coins_local()):
        d[f"동전 {i + 1}"] = _place(c, s["phi"], O)
    if rope:
        d["끈"] = rope_solid(s)
        d["고리 쪽 매듭"], d["발판 쪽 매듭"] = knots_solid(s)
    return d


# ═════════════════ 무게와 시간 흉내 ═════════════════
@lru_cache(None)
def weights(fill):
    """fill = 출력물 무게가 꽉 찬 무게의 몇 배인지. 원판(동전·줄 고리·핀 고리 포함) 무게와 치우침(그램밀리미터, 핀 방향 ux, 그 왼쪽 uy)·관성, 발판·도르래"""
    q = RHO * fill
    tm = K.to_mesh(disk_local())
    v, cm = tm.volume, tm.center_mass
    j = float(tm.moment_inertia[2][2]) + v * (cm[0] ** 2 + cm[1] ** 2)
    eye = q * float(eye_local().volume() + clip_local().volume())
    M, ux, uy, J = v * q + eye, v * q * cm[0] + eye * CR, v * q * cm[1], j * q + eye * CR ** 2
    for a, n in POCKETS:
        w = n * COIN_G
        x, y = polar(CO_R, a)
        M, ux, uy, J = M + w, ux + w * x, uy + w * y, J + w * (CO_R ** 2 + (COIN_D / 2) ** 2 / 2)
    b, p = K.to_mesh(bar_local()), K.to_mesh(pulley_local())
    bc = b.center_mass
    return dict(M=M, ux=ux, uy=uy, J=J, mt=b.volume * q, xt=-bc[0], It=(float(b.moment_inertia[2][2]) + b.volume * (bc[0] ** 2 + bc[1] ** 2)) * q,
                mp=p.volume * q, Ip=float(p.moment_inertia[2][2]) * q)


FOOT_ARM = (Z_PED - ZC) * ((R_BO + CL_IN + CL_W) / 2 + (R_BO + HUB_Q) / 2) / (CL_IN + CL_W + HUB_Q)   # 디딤턱 맨 앞을 누르면 발판이 젖혀져 앞뒤 두 면이 눌림: 누르는 힘 1 뉴턴이 만드는 마찰의 지렛대(mm)
TILT_ARM = (ZC - (D0 + D1) / 2) * 2 * ((R_BO + CL_IN + CL_W) / 2 + (R_BO + R_KO) / 2) / 2 / (CL_IN + CL_W + R_KO)   # 줄 당김 1 뉴턴이 만드는 두 면 마찰의 지렛대(mm)


def _sg(x):
    return math.copysign(1.0, x) if x else 0.0


def cord_state(ph, w, P, mu, W, T0=(0.2, 0.2), al=None):
    """원판 각 ph, 빠르기 w(라디안/초), 발판 누르는 힘 P 일 때 원판 각가속도와 줄 당김 (al, T1 핀 쪽, T2 발판 쪽). 모든 접촉에 같은 마찰 mu(반지름은 구멍 반지름).
    al 을 주면(고르게 돌릴 때 0) 그 가속도에서의 당김만"""
    tb = table()
    x = (ph / (2 * math.pi) * NS) % NS
    i = int(x)
    a = x - i
    f1, f2, d1, d2, dn, arm, wr = (1 - a) * tb[:, i % NS] + a * tb[:, (i + 1) % NS]
    sw, sv, r = _sg(w), _sg(f1 * w), R_BO
    k2, kp = 1e-6 * W["It"] / arm, 1e-6 * W["Ip"] / RP ** 2
    M = -G_ * (W["ux"] * math.cos(ph) - W["uy"] * math.sin(ph))
    T1, T2 = T0
    given = al
    for _ in range(12):
        c2 = (W["mt"] * G_ * W["xt"] * math.cos(dn) + sv * mu * r * (abs(W["mt"] * G_ - T2) + P) + sv * mu * FOOT_ARM * P + P * LP * math.cos(dn)) / arm
        fp = mu * r * math.hypot(math.sin(wr / 2) * (abs(T1) + abs(T2)), W["mp"] * G_) / RP
        t0, ta = c2 - k2 * d2 * w * w + kp * f2 * w * w + sv * fp, -k2 * d1 + kp * f1
        # 원판이 젖혀지면 트인 고리와 받침의 넓은 자리(앞뒤 틈이 구멍 틈보다 먼저 없어짐)가 버팀: 두 면의 마찰을 축 힘으로 고쳐 더함
        No = math.hypot(W["M"] * G_, T1) + abs(T1) * TILT_ARM / r
        if given is None:
            al = (M - sw * mu * r * (No + abs(T1)) - f1 * t0) / (1e-6 * W["J"] + f1 * ta)
        n1, n2 = t0 + ta * al, c2 - k2 * (d1 * al + d2 * w * w)
        T1, T2 = (T1 + n1) / 2, (T2 + n2) / 2
    net = M - f1 * W["mt"] * G_ * W["xt"] * math.cos(dn) / arm
    hold = mu * r * (W["M"] * G_ + 0.4) + abs(f1) * mu * r * (W["mt"] * G_ / arm + 2 * W["mt"] * G_ * W["xt"] / arm / RP)
    return al, T1, T2, d1, dn, net, hold


PUSH = (0.25, 0.85)                      # 손가락으로 누르는 구간: 발판이 오가는 폭의 앞 4분의 1을 내려온 뒤부터, 다 내려가기 조금 전까지
VF, VF_LOW = 300.0, 200.0                # 손가락이 따라 내려가는 빠르기(mm/초): 빠르게(n116·n123 이 쓰는 빠른 손과 같음), 보통
SLIP_T = 0.03                            # 박자를 맞추는 손의 어긋남(초): 1초에 두 번 칠 때 사람 손은 간격의 5퍼센트쯤(0.025초) 어긋남
START = 75.0                             # 누르기 시작하는 자리(발판이 맨 위일 때부터 원판이 돈 각)
BEAT_LIM = 2.0                           # 사람이 저절로 치는 박자(1초에 두 번 안팎). 이보다 느린 박자에서도 이어져야 함


def play(conds, tmax=4.0, dt=5e-4):
    """시간 흉내(조건 여럿을 한꺼번에). conds = [(출력 무게 비율, 마찰, 손가락 빠르기, 박자 어긋남(초, + 는 늦음), 누르는 힘 한도)].
    멈춘 원판을 START 에 놓고 시작. 손가락은 발판이 내려가는 동안 PUSH 구간에서만(박자 어긋남만큼 이르게·늦게) 제 빠르기로 따라 내려가며 누르고, 올라올 때는 안 닿음.
    발판·도르래의 관성은 줄로 묶여 원판과 함께 돌고, 마찰은 원판 축(젖혀진 두 면 포함)·핀·도르래 축·발판 축(디딤턱 끝을 눌러 젖혀진 두 면 포함)에 모두 같은 계수. 돌려줌: (돈 바퀴 수, 안 멈췄나)"""
    fill, mu, vf, late, F = np.array(conds, float).T
    W = {k: np.array([float(weights(f)[k]) for f in fill]) for k in weights(FILLS[0])}
    tb, top, r = table(), dead()[0] * DEG, R_BO
    a0, b0 = push_window()
    n = len(mu)
    ph, w, alive, T1, T2 = np.full(n, top + START * DEG), np.zeros(n), np.ones(n, bool), np.full(n, 0.2), np.full(n, 0.2)
    p0 = ph
    for k in range(int(tmax / dt)):
        x = (ph / (2 * math.pi) * NS) % NS
        i = x.astype(int)
        a = x - i
        f1, f2, d1, d2, dn, arm, wr = (1 - a) * tb[:, i % NS] + a * tb[:, (i + 1) % NS]
        rel, sh = np.degrees((ph - top) % (2 * math.pi)), np.degrees(late * w)
        on = (rel >= a0 + sh) & (rel <= b0 + sh) & (d1 > 0)
        P = np.where(on, np.clip(0.2 * (vf - d1 * w * LP), 0.0, F), 0.0)
        sv, k2, kp = np.sign(f1), 1e-6 * W["It"] / arm, 1e-6 * W["Ip"] / RP ** 2
        M = -G_ * (W["ux"] * np.cos(ph) - W["uy"] * np.sin(ph))
        for _ in range(5):
            c2 = (W["mt"] * G_ * W["xt"] * np.cos(dn) + sv * mu * r * np.abs(W["mt"] * G_ + P - T2) + sv * mu * FOOT_ARM * P + P * LP * np.cos(dn)) / arm
            fp = mu * r * np.hypot(np.sin(wr / 2) * (T1 + T2), W["mp"] * G_) / RP
            t0, ta = c2 - k2 * d2 * w * w + kp * f2 * w * w + sv * fp, -k2 * d1 + kp * f1
            No = np.hypot(W["M"] * G_, T1) + T1 * TILT_ARM / r
            al = (M - mu * r * (No + T1) - f1 * t0) / (1e-6 * W["J"] + f1 * ta)
            T1, T2 = np.maximum(0.0, (T1 + t0 + ta * al) / 2), np.maximum(0.0, (T2 + c2 - k2 * (d1 * al + d2 * w * w)) / 2)
        wn = w + al * dt
        alive &= (wn > 0) | (k <= 20)
        w = np.where(alive, np.maximum(wn, 0.0), 0.0)
        ph = ph + w * dt
        if not alive.any():
            break
    return (ph - p0) / (2 * math.pi), alive


def net_dir(ph, W, P):
    """멈춰 있을 때 돌려는 쪽"""
    i = int(round(ph / (2 * math.pi) * NS)) % NS
    f1, _, _, _, dn, arm, _ = table()[:, i]
    return -G_ * (W["ux"] * math.cos(ph) - W["uy"] * math.sin(ph)) - f1 * (W["mt"] * G_ * W["xt"] + P * LP) * math.cos(dn) / arm


# ═════════════════ 힘 ═════════════════
def press_balance(ph, mu, F=HAND, dr=1.0):
    """발판 디딤턱을 F 로 밟을 때(무게는 뺌) 원판을 dr 쪽으로 돌리는 돌림힘 − 마찰(뉴턴밀리미터)과 줄 당김 (T1, T2). 발판 축·도르래 축·핀·원판 축·젖혀진 원판의 두 면에 모두 같은 마찰"""
    f1, _, _, _, dn, arm, wr = table()[:, int(round(ph / DEG / 360 * NS)) % NS]
    r, s = R_BO, math.sin(wr / 2)
    T2 = F * LP * math.cos(dn) / arm
    for _ in range(60):
        T2 = max(0.0, (F * LP * math.cos(dn) - mu * r * abs(T2 - F) - mu * FOOT_ARM * F) / arm)
    T1 = max(0.0, T2 * (RP - mu * r * s) / (RP + mu * r * s))
    return -f1 * T1 * dr - mu * T1 * (2 * r + TILT_ARM), T1, T2


@lru_cache(None)
def lock_mu():
    """원판 각(1도마다)마다 발판을 밟아도 원판이 안 돌기 시작하는 마찰 계수: [(발판 맨 위에서 지난 각, 값)]. 돌기 시작 쪽(반시계)으로 도는 반 바퀴"""
    out = []
    for i in range(1, 180):
        ph = (dead()[0] + i) * DEG
        lo, hi = 0.0, 4.0
        for _ in range(30):
            mid = (lo + hi) / 2
            if press_balance(ph, mid)[0] > 0:
                lo = mid
            else:
                hi = mid
        out.append((i, lo))
    return out


def push_window():
    """누르는 구간(PUSH)에 드는 원판 각(발판 맨 위에서 지난 도)"""
    d = table()[4]
    t0, out = dead()[0], []
    for i in range(1, 180):
        u = (d[int(round((t0 + i) / 360 * NS)) % NS] - d.min()) / np.ptp(d)
        if PUSH[0] <= u <= PUSH[1]:
            out.append(i)
    return out[0], out[-1]


@lru_cache(None)
def tension_max():
    """줄 당김의 가장 큰 값: 가) 발판을 손 10 N 으로 밟음(원판이 막혀 있어도), 나) 발판 디딤턱을 손으로 HOLD 까지 붙잡고 원판 테를 손 10 N 으로 억지로 돌림
    (핀이 줄과 나란해질 때는 줄 당김이 얼마든지 커지므로 붙잡은 손이 미끄러지는 HOLD 가 한계). 마찰 0~0.5"""
    a = b = 0.0
    for i in range(NS):
        f1, _, _, _, dn, arm, wr = table()[:, i]
        s = math.sin(wr / 2)
        for mu in (0.0,) + MUS:
            k = (RP + mu * R_BO * s) / (RP - mu * R_BO * s)
            m = LP * math.cos(dn) / (arm - mu * R_BO)
            a = max(a, HAND * m)
            Tq = HAND * R_D / max(abs(f1) + mu * (2 * R_BO + TILT_ARM), 1e-9)
            b = max(b, min(Tq, HOLD * m * k))
    return a, b


def vm(m, v, w, area, tor=0.0, wt=1.0, round_=False):
    """굽힘 m·전단 v·비틀림 tor 를 받는 단면의 폰 미제스 응력"""
    sg, tt = m / w, tor / wt
    return max(math.sqrt(sg * sg + 3 * tt * tt), math.sqrt(3.0) * ((4.0 / 3.0 if round_ else 1.5) * v / area + tt))


def w_rod(r):
    return math.pi * r ** 3 / 4, math.pi * r * r


def _support(plan, deg):
    """평면 모양이 deg 방향으로 뻗은 가장 먼 거리"""
    u = polar(1.0, deg)
    return max(x * u[0] + y * u[1] for x, y in plan.exterior.coords)


Z_FOOT = Z_PED - FING_L / 2             # 디딤턱에서 손가락 가운데
RIM_C = CL_IN + CL_W


@lru_cache(None)
def clip_loads():
    """부품을 손 10 N 으로 앞으로 당겨 젖히거나, 디딤턱(축보다 앞)을 HOLD 로 붙잡을 때 트인 고리가 받는 앞쪽 힘. 부품은 뒤쪽 넓은 자리 가장자리를 딛고 젖혀짐(지렛대). 36 방향 중 가장 큰 값"""
    out = {}
    for k, far, back in (("원판 테를 앞으로 당김", R_D, R_KO), ("도르래 테를 앞으로 당김", RPO, R_KC), ("줄 고리 귀를 앞으로 당김", LUG_L, R_EYE)):
        out[k] = max(HAND * (far + back) / (_support(clip_plan(), d) + back) for d in range(0, 360, 10))
    # 발판: 끝을 앞으로 당기면 왼쪽으로, 디딤턱을 위아래로 붙잡으면 위아래로 젖혀짐
    out["발판 끝을 앞으로 당김"] = HAND * (BAR + HUB_Q) / (_support(clip_plan(), 180.0 - CLIP_AT["Q"]) + HUB_Q)
    out["디딤턱을 붙잡고 억지로 돌림"] = HOLD * (Z_FOOT - ZC) / (_support(clip_plan(), 90.0) + HUB_Q)
    return out


def base_sections(c, off0, M, t):
    """받침 판: 굴대 뿌리의 굽힘 M 이 판으로 퍼지는 단면(굴대 옆을 스치는 곧은 줄, 10도마다·거리 셋). 판이 그쪽 끝을 딛고 버틸 때 단면이 받는 몫(n154 와 같은 셈)"""
    pl, best = base_plan(), (0.0, 0)
    pts = np.array(pl.convex_hull.exterior.coords)
    for th in range(0, 360, 10):
        u, w = polar(1.0, th), polar(1.0, th + 90.0)
        for off in (off0, off0 + 5.0, off0 + 12.0):
            q = (c[0] + off * u[0], c[1] + off * u[1])
            ln = LineString([(q[0] - 70 * w[0], q[1] - 70 * w[1]), (q[0] + 70 * w[0], q[1] + 70 * w[1])])
            sec = pl.intersection(ln).length
            far = float(((pts - np.array(q)) @ np.array(u)).max())
            if far > 1.0 and sec > 1.0:
                sg = 6 * M * far / (far + off) / (sec * t * t)
                best = max(best, (sg, th))
    return best


@lru_cache(None)
def stresses():
    """힘이 지나가는 길의 응력 {곳: (값, 한도)}. 줄 당김은 tension_max 의 큰 값(마찰 0~0.5 가운데 가장 큼)"""
    T = tension_max()[1]
    Rc = 2 * math.sin(max(s["wrap"] for s in sweep()) / 2) * T
    o = {}
    w, a = w_rod(R_AX)
    zd = (D0 + D1) / 2
    o["원판 굴대 뿌리"] = (vm(T * (ZC - Z_K) + HAND * (zd - Z_K), T + HAND, w, a, round_=True), LIM_X)
    o["크랭크 핀 뿌리"] = (vm((T + HAND) * (ZC - D1), T + HAND, w, a, round_=True), LIM_X)
    o["도르래 굴대 뿌리"] = (vm((Rc + HAND) * (ZC - P0 + GAP), Rc + HAND, w, a, round_=True), LIM_X)
    w2, a2 = w_rod(R_KC)
    wq, aq = w_rod(R_KQ)
    o["도르래 굴대 밑동"] = (vm((Rc + HAND) * (ZC - Z_T), Rc + HAND, w2, a2, round_=True), LIM_X)
    o["발판 굴대 뿌리"] = (vm(HOLD * (ZC - B0 + GAP), HOLD, w, a, round_=True), LIM_X)
    o["발판 굴대 밑동"] = (vm(HOLD * (Z_FOOT - Z_T), HOLD, wq, aq, round_=True), LIM_X)
    # 고리 홈의 목과 턱, 트인 고리
    ax = max(clip_loads().values())
    wn, an = w_rod(R_GV)
    rm = (R_AX + RIM_C) / 2
    o["굴대 끝 홈의 목"] = (ax * rm / wn + ax / an, LIM_X)
    o["굴대 끝 턱(4분의 1 둘레)"] = (ax * (R_AX - R_GV) / 2 / (math.pi / 2 * R_GV * LIP_H ** 2 / 6), LIM_P)
    o["트인 고리(앞으로 밀릴 때, 4분의 1 둘레)"] = (ax * (rm - R_AX) / (math.pi / 2 * rm * CLIP_T ** 2 / 6), LIM_P)
    rr = CL_IN + CL_W / 2
    o["트인 고리(끼우며 벌어질 때)"] = ((2 * R_GV - CL_OPEN) / 2 * E_PLA * CL_W / (1.5 * math.pi * rr ** 2), LIM_P)
    # 원판: 핀 뿌리 둘레 판 굽힘(핀 양옆 폭)
    t = D1 - D0
    sec = K.D.man_slice(disk_local(), D1 - 1.0).intersection(LineString([(CR + R_AX, -40), (CR + R_AX, 40)]))
    wid = min(q.length for q in getattr(sec, "geoms", [sec]) if q.distance(Point(CR + R_AX, 0)) < 0.1)
    o["원판(핀 둘레)"] = (6 * T * (ZC - zd) / 2 / (wid * t * t), LIM_P)
    o["원판 핀과 축 구멍 사이"] = (T / ((CR - R_AX - R_BO) * t), LIM_P)
    # 줄 고리
    h = LUG1 - LUG0
    end = LUG_L - WIN[1]
    o["줄 고리 끝 벽"] = (vm(T * WIN[2] / 4 * 0.5, T / 2, (h - 2 * R_HOLE) * end ** 2 / 6, (h - 2 * R_HOLE) * end), LIM_P)
    o["줄 고리 옆 살"] = (T / ((LUG_W - WIN[2]) * h), LIM_P)
    # 발판: 붙잡은 손 ~ 줄 구멍 사이 굽힘 + 디딤턱이 앞에 있어 생기는 비틀림. 축 쪽은 나머지 힘
    b, tor = B1 - B0, HOLD * (Z_FOOT - ZC)
    for nm, x, m, hole in (("발판(줄 구멍)", -LA, HOLD * (LP - LA), 2 * R_HOLE), ("발판(디딤턱 옆)", -LP + PED_X / 2, HOLD * PED_X / 2, 0.0), ("발판(축과 줄 사이 가운데)", -LA / 2, HOLD * LA / 4, 0.0), ("발판(허브 옆)", -HUB_Q - 2, HOLD * (HUB_Q + 2), 0.0)):
        hh = bar_plan().intersection(LineString([(x, -30), (x, 30)])).length
        lo, hi = min(b - hole, hh), max(b, hh)
        kt = 1.0 / (3.0 + 1.8 * lo / hi)
        o[nm] = (vm(m, HOLD, (b - hole) * hh ** 2 / 6, (b - hole) * hh, tor, kt * lo ** 2 * hi), LIM_P)
    o["디딤턱 뿌리"] = (vm(HOLD * (Z_FOOT - B1), HOLD, (PED_X - 1) * PED_H ** 2 / 6, (PED_X - 1) * PED_H), LIM_X)
    ws, as_ = w_rod(R_ST)
    fs = max(HAND * LP / S_ST, HAND * BAR / S_UP)
    o["발판 멈춤 기둥 뿌리"] = (vm(fs * ((B0 + B1) / 2 - Z_T), fs, ws, as_, round_=True), LIM_X)
    wg, ag = w_rod(R_GD)
    o["줄 지킴 기둥 뿌리"] = (vm(HAND * (GD_TOP - Z_T), HAND, wg, ag, round_=True), LIM_X)
    o["받침 판(원판 굴대 둘레)"] = (base_sections(O, R_KO, T * (ZC - Z_B / 2) + HAND * (zd - Z_B / 2), Z_B)[0], LIM_P)
    o["받침 판(도르래 굴대 둘레)"] = (base_sections(C, R_KC, (Rc + HAND) * (ZC - Z_T / 2), Z_T)[0], LIM_P)
    o["받침 판(발판 굴대 둘레)"] = (base_sections(Q, R_KQ, HOLD * (Z_FOOT - Z_T / 2), Z_T)[0], LIM_P)
    return o


# ═════════════════ 받침이 뒤판에서 들뜨는 힘(n134·n154 와 같은 셈) ═════════════════
def peg_pull(loads):
    pts = list(orient(base_plan().convex_hull.simplify(0.2), 1.0).exterior.coords)[:-1]
    pegs = [np.array(K.hole(h)) for h in H_PEG]
    fz = sum(F[2] for _, F in loads)
    best = fz / len(pegs) if fz > 0 else 0.0
    for k in range(len(pts)):
        a, b = np.array([*pts[k], 0.0]), np.array([*pts[(k + 1) % len(pts)], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(q, float) - a, np.array(F, float)))) for q, F in loads)
        if M > 0:
            ds = [max(float(np.dot(h - a[:2], nrm)), 0.0) for h in pegs]
            best = max(best, M * max(ds) / sum(x * x for x in ds))
    return best


@lru_cache(None)
def peg_worst():
    dirs = [(*polar(1.0, d), 0.0) for d in range(0, 360, 30)] + [(0.0, 0.0, 1.0), (0.0, 0.0, -1.0)]
    out = {}

    def add(k, loads):
        out[k] = max(out.get(k, 0.0), peg_pull(loads))
    for d in dirs:
        F = tuple(HAND * x for x in d)
        for a in range(0, 360, 30):
            add("원판 테를 손으로", [((*polar(R_D, a, O), D1), F)])
            add("도르래 테를 손으로", [((*polar(RPO, a, C), P1), F)])
        for i in range(0, NS, 60):
            s = sweep()[i]
            add("발판 디딤턱을 손으로", [((*s["pedal"], Z_PED), F)])
            add("크랭크 핀을 손으로", [((*s["pin"], TOP(LUG1)), F)])
        for g in guard_xy():
            add("줄 지킴 기둥을 손으로", [((*g, GD_TOP), F)])
    for i in range(0, NS, 30):
        s = sweep()[i]
        for sg in (1.0, -1.0):
            hold = ((*s["pedal"], Z_FOOT), (0.0, sg * HOLD, 0.0))
            for a in range(0, 360, 45):
                for v in (90.0, -90.0):
                    add("디딤턱을 붙잡고 원판을 억지로 돌림", [hold, ((*polar(R_D, a, O), (D0 + D1) / 2), (*polar(HAND, a + v), 0.0))])
    return out


# ═════════════════ 무게로 따라오는 여유, 끼임, 헛도는 양 ═════════════════
def follow_margin(mu, fill):
    """발판이 내려올 때 제 무게가 줄을 끌고 오는 여유: 발판 무게의 돌림힘 ÷ (발판 축 + 도르래 축 마찰의 돌림힘). 모든 자세 가운데 가장 작은 값(핀 쪽 줄이 막 느슨해지려는 때)"""
    W, tb, best = weights(fill), table(), 1e9
    for i in range(0, NS, 8):
        _, _, _, _, dn, arm, wr = tb[:, i]
        k = mu * R_BO / RP
        t2 = k * (W["mp"] * G_) / (1 - k)                    # 도르래를 돌리는 데 드는 발판 쪽 줄 당김(핀 쪽 0)
        best = min(best, W["mt"] * G_ * W["xt"] * math.cos(dn) / (mu * R_BO * W["mt"] * G_ + t2 * arm))
    return best


def _front(s):
    """앞에서 본 모양(원판보다 앞에 있는 것만)"""
    d = {"줄 고리": affinity.translate(affinity.rotate(Polygon(eye_plan().exterior), s["eye"] / DEG, origin=(0, 0)), *s["pin"]),
         "핀": circ(RIM_C, s["pin"]), "발판": affinity.translate(affinity.rotate(Polygon(bar_plan().exterior), s["down"] / DEG, origin=(0, 0)), *Q)}
    fx = {"도르래": circ(RPO, C), "원판 굴대": circ(RIM_C, O), "아래 멈춤 기둥": circ(R_ST, stop_xy()), "위 멈춤 기둥": circ(R_ST, stop_up_xy()), "바닥판": box(-120.0, 0.0, 120.0, K.BASE_TOP)}
    for i, c in enumerate(guard_xy()):
        fx[f"줄 지킴 기둥 {i + 1}"] = circ(R_GD, c)
    return d, fx


@lru_cache(None)
def pinch():
    """닫히는 틈(n130 방식): 한 바퀴 동안 틈이 16 넘게 벌어졌다가 12 아래로 닫히는 쌍마다 틈이 12 일 때 누르는 힘. 틈이 줄어드는 까닭이 발판을 밟은 것이면 10 뉴턴 × 디딤턱 거리, 원판을 돌린 것이면 10 뉴턴 × 원판 반지름을 틈이 닫히는 빠르기로 나눔.
    [(가, 나, 가장 좁은 틈, 가장 넓은 틈, 힘)]"""
    ts = [sweep()[i] for i in range(0, NS, 2)]
    fr, n, out = [_front(t) for t in ts], len(ts), []
    prs = [(a, b) for a in ("줄 고리", "핀", "발판") for b in fr[0][1]] + [("줄 고리", "발판"), ("핀", "발판")]
    for a, b in prs:
        g = [float(d[a].distance(fx[b] if b in fx else d[b])) for d, fx in fr]
        f12 = 0.0
        if max(g) >= FING_D and min(g) < 12.0:
            for k in range(n):
                x, y, t0, t1 = g[k], g[(k + 1) % n], ts[k], ts[(k + 1) % n]
                if (x - 12.0) * (y - 12.0) <= 0 and abs(x - y) > 1e-9:
                    if a == "발판" and (t1["down"] - t0["down"]) * (y - x) < 0:          # 내려가며 닫힘: 줄은 당기기만 하므로 원판은 발판을 못 내리누름. 발판을 직접 밟는 힘 + 발판 무게
                        f12 = max(f12, (HAND * LP + weights(FILLS[1])["mt"] * G_ * weights(FILLS[1])["xt"]) / (abs(x - y) / abs(t1["down"] - t0["down"])))
                    else:                                                                # 원판을 손으로 돌려 닫힘(어느 쪽으로든)
                        f12 = max(f12, HAND * R_D / (abs(x - y) / (2 * math.pi / n)))
        if min(g) < 17.6:
            out.append((a, b, min(g), max(g), f12))
    return out


@lru_cache(None)
def finger():
    """디딤턱 위에 얹은 손가락(지름 16 원기둥, 앞끝에서 15 mm 물림)과 발판이 아닌 것들 사이의 가장 좁은 틈: 앞에서 뻗은 손가락과 위에서 누르는 손가락 둘 다"""
    best = (99.0, "")
    st = statics()
    for i in range(0, NS, 60):
        s = sweep()[i]
        top = H_END / 2 - 0.5
        a = mf.Manifold.cylinder(FING_L + 25.0, FING_D / 2, FING_D / 2, 48).translate((-LP, top + FING_D / 2, Z_PED - FING_L))
        b = mf.Manifold.cylinder(FING_L, FING_D / 2, FING_D / 2, 48).rotate((-90, 0, 0)).translate((-LP, top, Z_PED - FING_D / 2))
        for nm, f in (("앞에서 뻗은", _place(a, s["down"], Q)), ("위에서 누르는", _place(b, s["down"], Q))):
            for k, m in list(st.items()) + [q for q in movers(s).items() if q[0] != "발판"]:
                g = float(f.min_gap(m, 30.0))
                if g < best[0]:
                    best = (g, f"{nm} 손가락–{k}")
    return best


@lru_cache(None)
def play_pedal():
    """축 넷이 구멍 틈(한쪽 CLR)만큼 어느 쪽으로든 어긋날 때 디딤턱 높이가 제값에서 달라지는 가장 큰 양(mm)"""
    w = 0.0
    for i in range(0, 360, 30):
        ph = i * DEG
        d0 = solve_down(ph)
        for a in range(0, 360, 45):
            v = polar(CLR, a)
            t = 0.0
            for nm in ("o", "c", "q", "pin"):
                b = dict(o=O, c=C, q=Q)
                k = "o" if nm == "pin" else nm
                b[k] = (b[k][0] + v[0], b[k][1] + v[1])
                t = max(t, 0.0) + abs(solve_down(ph, **b) - d0)
            w = max(w, LP * t)
    return w


# ═════════════════ 뽑을 부품 ═════════════════
def _down(m):
    b = m.bounding_box()
    return m.translate((0.0, 0.0, -b[2]))


def base_print():
    return base_solid()


def disk_print():
    return _down(disk_local())


def pulley_print():
    return _down(pulley_local())


def bar_print():
    return _down(bar_local())


def eye_print():
    return _down(eye_local().rotate((180.0, 0.0, 0.0)))


def clip_print():
    return clip_local()


def rope_cut_cm():
    """자를 끈 길이(cm): 핀 고리 창 ~ 막대 밑 + 두 매듭 몫 60 mm 씩"""
    return int(math.ceil((cord_len() + H_MID + 120.0) / 50.0) * 5)


NOSUP = "서포트(허공에 뜬 곳을 받치는 기둥)는 필요 없어요"
PARTS = [
    dict(file="159-base.stl", label="받침(판 + 굴대 셋 + 줄 지킴 기둥 셋 + 발판 멈춤 기둥 둘, 한 몸)", count=1, make=base_print, pose=f"판의 뒷면을 바닥에 놓고 기둥들이 위로 서게 뽑아요. 벽은 4겹, 채움(속을 채우는 정도)은 30퍼센트 이상으로 해요. {NOSUP}"),
    dict(file="159-disk.stl", label="원판(동전 자리 다섯 + 크랭크 핀, 한 몸)", count=1, make=disk_print, pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요. 벽은 4겹으로 해요"),
    dict(file="159-pulley.stl", label="도르래(홈에 끈을 거는 바퀴)", count=1, make=pulley_print, pose="눕혀서 뽑아요"),
    dict(file="159-treadle.stl", label="발판(밟는 긴 막대 + 디딤턱, 한 몸)", count=1, make=bar_print, pose="평평한 뒷면을 바닥에 놓고 디딤턱이 위로 서게 뽑아요. 벽은 4겹으로 해요"),
    dict(file="159-eye.stl", label="줄 고리(핀에 끼우고 끈을 묶는 고리)", count=1, make=eye_print, pose="넓은 앞면을 바닥에 놓고 둥근 통이 위로 오게 뽑아요"),
    dict(file="159-clip.stl", label="트인 고리(굴대 홈에 옆으로 끼우는 고리)", count=4, make=clip_print, pose="납작하게 눕혀 뽑아요. 속은 꽉 채워요"),
]
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", f"{rope_cut_cm()} cm 1줄"), ("원판을 무겁게 할 100원 동전(집에 있는 것)", f"{N_COIN}개")]
PH_ASM = dead()[1] * DEG                # 조립할 때 원판 각: 핀이 도르래에 가장 가까움(발판 맨 아래)
PH_FIG = (dead()[0] + 90.0) * DEG       # 그림 자세: 밟아 내리는 가운데


def bridge_span(make, dz=0.4, tol=0.45):
    """층마다 아래 층 밖으로 나온(공중에 걸친) 부분의 가장 넓은 폭(mm)"""
    m = make()
    zt = m.bounding_box()[5]
    worst, prev, z = 0.0, None, dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                worst = max(worst, 2 * lo + 2 * tol)
        prev = sl
        z += dz
    return worst


# ═════════════════ 검사 ═════════════════
def _polys(m, z):
    g = K.D.man_slice(m, z)
    return list(getattr(g, "geoms", [g]))


@lru_cache(None)
def measured():
    """만든 입체를 잘라 잰 값(각 부품 자리에서): 원판 반지름, 크랭크, 핀 쪽 굴대 셋 자리, 도르래 홈 바닥, 줄 구멍 자리, 발판 길이"""
    dk = disk_local()
    o = dict(R=max(math.hypot(*p) for p in _polys(dk, D1 - 0.5)[0].exterior.coords))
    pc = _polys(dk, LUG1 - 1.0)[0].centroid
    o["CR"] = math.hypot(pc.x, pc.y)
    ax = [g.centroid for g in _polys(base_solid(), Z_T + 6.0)]
    o["ax"] = [min(math.dist((g.x, g.y), h) for g in ax) for h in (O, C, Q)]
    o["RG"] = max(math.hypot(*p) for p in _polys(pulley_local(), ZC)[0].exterior.coords)
    up = _polys(bar_local().rotate((90.0, 0.0, 0.0)), H_MID / 2 - 1.0)       # y 가 z 로 감: (x, -z)
    h = [Polygon(r).centroid for g in up for r in g.interiors if Polygon(r).area < 8.0]
    o["hole"] = (-h[0].x, -h[0].y) if h else (0.0, 0.0)
    b = K.D.man_plan(bar_local()).bounds
    o["LA"], o["BAR"] = o["hole"][0], -b[0]
    return o


def taut(p, e):
    """핀과 줄 구멍을 잇고 도르래에 감긴 팽팽한 줄의 길이를 점·원의 볼록 껍질 둘레로 잼(움직임 식과 다른 길)"""
    n = 7200
    cp = [(C[0] + RP / math.cos(math.pi / n) * math.cos(2 * math.pi * i / n), C[1] + RP / math.cos(math.pi / n) * math.sin(2 * math.pi * i / n)) for i in range(n)]
    h = MultiPoint(cp + [p, e]).convex_hull
    return h.length - math.dist(p, e)


def row_original():
    q = measured()
    lo, hi = min(s["down"] for s in sweep()) / DEG, max(s["down"] for s in sweep()) / DEG
    wr = [s["wrap"] / DEG for s in sweep()]
    ok = abs(q["R"] - R_D) < 0.02 and abs(q["CR"] - CR) < 0.02 and max(q["ax"]) < 0.01 and abs(q["LA"] - LA) < 0.02 and abs(q["BAR"] - M_BAR) < 0.02 and abs(q["CR"] / q["R"] - M_CR / M_R) < 0.03 and hi - lo > 30.0 \
        and Q[0] > C[0] > O[0] and C[1] > O[1] > Q[1] and min(wr) > 130
    return K.row("원본(3D 모델)과 같은 짜임(만든 입체를 잘라 잼): 발판 길이 108, 크랭크가 원판 반지름의 0.41배에서 0.03 안, 도르래는 위 가운데·원판은 왼쪽·발판 축은 오른쪽 아래, 발판이 모두 30도 넘게 오르내림, 줄이 도르래를 130도 넘게 감음. 세 축은 모두 뒤판 구멍 위",
                 ok, f"발판 {q['BAR']:.2f}, 원판 반지름 {q['R']:.2f}(원본 {M_R:g}), 크랭크 {q['CR']:.2f}(비 {q['CR'] / q['R']:.3f}, 원본 {M_CR / M_R:.3f}), 줄 구멍은 축에서 {q['LA']:.2f}(원본 {M_A:g}), 도르래 줄 반지름 {RP:g}(원본 {M_RP:g}), 발판 {lo:.1f}~{hi:.1f}도(원본 -16~15), 감긴 각 {min(wr):.0f}~{max(wr):.0f}도(원본 138~157), 굴대 자리 어긋남 {max(q['ax']):.4f} mm")


def row_motion():
    q, dev, ls = measured(), 0.0, []
    for i in range(0, NS, 20):
        s = sweep()[i]
        pc = max(_polys(_place(disk_local(), s["phi"], O), LUG1 - 1.0), key=lambda g: g.area).centroid
        dn = s["down"]
        e = (Q[0] - q["LA"] * math.cos(dn) - UP * math.sin(dn), Q[1] - q["LA"] * math.sin(dn) + UP * math.cos(dn))
        ls.append(taut((pc.x, pc.y), e))
    dev = max(abs(v - cord_len()) for v in ls)
    d = [s["down"] for s in sweep()]
    turns = sum(1 for i in range(NS) if d[i] > d[i - 1] and d[i] >= d[(i + 1) % NS])
    spin = [s["spin"] for s in sweep()]
    ok = dev < 0.02 and turns == 1 and max(spin) - min(spin) < 2 * math.pi
    return K.row("원판이 한 바퀴 도는 동안 발판이 꼭 한 번 내려갔다 올라오고 도르래는 왔다 갔다만 함: 실제 입체에서 잰 핀·줄 구멍 자리와 도르래를 볼록 껍질로 이어 잰 줄 길이가 10도마다 늘 같음(움직임 식과 다른 길로 셈)",
                 ok, f"줄 길이 {cord_len():.2f} mm 에서 가장 큰 차이 {dev:.4f} mm. 디딤턱이 {LP * (math.sin(max(d)) - math.sin(min(d))):.1f} mm 오르내림, 도르래는 {(max(spin) - min(spin)) / DEG:.0f}도 안에서 왔다 갔다 함. 발판 맨 위 {dead()[0]:.0f}도, 맨 아래 {dead()[1]:.0f}도")


TOUCH = {frozenset(q) for q in [("원판", "받침"), ("원판", "원판 고리"), ("줄 고리", "원판"), ("줄 고리", "핀 고리"), ("핀 고리", "원판"), ("도르래", "받침"), ("도르래", "도르래 고리"), ("발판", "받침"), ("발판", "발판 고리"),
                               ("끈", "도르래"), ("끈", "발판"), ("끈", "줄 고리"), ("고리 쪽 매듭", "줄 고리"), ("발판 쪽 매듭", "발판"), ("끈", "고리 쪽 매듭"), ("끈", "발판 쪽 매듭")]}


@lru_cache(None)
def scan():
    st, w, g, n = statics(), (0.0, "없음"), (99.0, ""), 0
    for dL in (0.0, -3.0, 3.0):
        for a in range(0, 360, 5 if dL == 0 else 15):
            mv = list(movers(kin(a * DEG, dL)).items())
            for i, (x, m) in enumerate(mv):
                for y, o in mv[i + 1:] + list(st.items()):
                    if "매듭" in y and x == "끈":
                        continue                                   # 끈과 제 매듭은 한 몸
                    n += 1
                    v = hit(m, o)
                    if v > w[0]:
                        w = (v, f"{x}–{y} {a}도, 줄 길이 차이 {dL:g}")
                    if a % 15 == 0 and frozenset((x, y)) not in TOUCH and "동전" not in x + y and _bb_hit(m, o, 3.0):
                        q = float(m.min_gap(o, 3.0))
                        if q < g[0]:
                            g = (q, f"{x}–{y} {a}도")
    return w, g, n


def row_overlap():
    w, _, n = scan()
    return K.row(f"부품끼리 겹침 0: 원판·동전 {N_COIN}개·줄 고리·도르래·발판·끈·매듭 둘·트인 고리 넷·받침·꼬치 다섯·뒤판·바닥판을 쌍마다 따로(한 바퀴 5도마다. 끈을 3 mm 짧게·길게 묶은 경우도 15도마다)", w[0] < 0.01, f"{n}쌍 가운데 가장 큰 겹침 {w[0]:.4f} 세제곱밀리미터({w[1]})")


def row_gap():
    _, g, _ = scan()
    return K.row("닿으면 안 되는 부품 사이가 모두 0.3 mm 이상(한 바퀴 15도마다, 끈을 3 mm 짧게·길게 묶은 경우 포함. 굴대와 구멍·고리와 부품·끈과 홈처럼 일부러 닿는 쌍은 뺌)", g[0] >= 0.3, f"가장 좁은 곳 {g[0]:.2f} mm({g[1]})")


def tilt_deg(back, far):
    """앞뒤로 노는 틈(뒤 틈 + 고리와 턱 사이까지)만큼 부품이 기우는 가장 큰 각"""
    ax = 0.2 + (GRV_H + 0.1 - CLIP_T)
    return min(math.degrees(ax / (_support(clip_plan(), 180.0) + back)), math.degrees(2 * CLR / far))


def row_tilt():
    st, w, n = statics(), (0.0, "없음"), 0
    plate = K.prism(base_plan(), 0.0, Z_B) + K.prism(thick_plan(), Z_B - 0.01, Z_T)
    posts = mf.Manifold.batch_boolean([_cyl(R_GD, Z_T, GD_TOP, *c, 48) for c in guard_xy()] + [_cyl(R_ST, Z_T, B1, *c, 48) for c in (stop_xy(), stop_up_xy())], mf.OpType.Add)
    th = {"원판": tilt_deg(R_KO, D1 - D0), "도르래": tilt_deg(R_KC, P1 - P0), "발판": tilt_deg(HUB_Q, B1 - B0)}
    lift = {"원판": (O, D0 - 0.2 + 0.0, R_KO), "도르래": (C, P0 - 0.2, R_KC), "발판": (Q, B0 - 0.2, HUB_Q)}
    for a in range(0, 360, 60):
        s = kin(a * DEG)
        mv = movers(s)
        for nm, (c, z, rb) in lift.items():
            for d in range(0, 360, 45):
                # 뒤쪽 넓은 자리의 가장자리(방향 d)를 딛고 그쪽으로 기욺
                px = polar(rb, d, c)
                m = _tilt(mv[nm].translate((0, 0, -0.2)), (*px, z), d + 90.0, th[nm])
                others = {"받침 판": plate, "받침 기둥": posts, "뒤판": st["뒤판"], "바닥판": st["바닥판"], **{k: v for k, v in mv.items() if frozenset((k, nm)) not in TOUCH and k != nm and "동전" not in k and "매듭" not in k}}
                for k, o in others.items():
                    v = hit(m, o)
                    n += 1
                    if v > w[0]:
                        w = (v, f"기운 {nm}–{k} {a}도")
    return K.row("틈만큼 기울어도 걸리지 않음: 원판·도르래·발판이 뒤쪽 넓은 자리의 가장자리를 딛고, 앞의 트인 고리가 턱에 닿을 때까지 여덟 방향으로 기운 입체를 다른 부품과 견줌(자세 여섯)", w[0] < 0.01, f"{n}쌍 가운데 가장 큰 겹침 {w[0]:.4f} 세제곱밀리미터({w[1]}). 기우는 각 " + ", ".join(f"{k} {v:.2f}도" for k, v in th.items()))


def hand_lock():
    """원판 테를 손 10 뉴턴으로 돌릴 때(손은 테의 앞 모서리를 한쪽에서만 밀어 축이 그 힘을 다 받고 원판이 젖혀짐) 멈추는 마찰 계수. 발판 무게가 줄을 당기는 자세 가운데 가장 나쁜 곳, 양쪽 방향"""
    W, best = weights(FILLS[1]), 1e9
    tilt = (D1 - (D0 + D1) / 2) * 2 * (R_BO + (RIM_C + R_KO) / 2) / (RIM_C + R_KO)
    for i in range(0, NS, 8):
        for dr in (1.0, -1.0):
            lo, hi = 0.0, 20.0
            for _ in range(24):
                mid = (lo + hi) / 2
                f1, _, _, _, dn, arm, wr = table()[:, i]
                k = min(0.95, 2 * mid * R_BO / RP)
                T = W["mt"] * G_ * (W["xt"] + mid * R_BO) / arm / (1 - k)
                res = (abs(f1) + 2 * mid * R_BO + mid * TILT_ARM) * T + mid * R_BO * (HAND + W["M"] * G_) + mid * tilt * HAND + G_ * math.hypot(W["ux"], W["uy"])
                lo, hi = (mid, hi) if HAND * R_D > res else (lo, mid)
            best = min(best, lo)
    return best


def row_lock():
    a, b = push_window()
    w = [q for q in lock_mu() if a <= q[0] <= b]
    m = min(w, key=lambda q: q[1])
    al = [q[0] for q in lock_mu() if q[1] >= LOCK_NEED]
    h = hand_lock()
    return K.row(f"밟을 때 잠기지 않음: 글에서 밟으라고 한 구간(발판이 오가는 폭의 4분의 1을 내려온 뒤부터 다 내려가기 조금 전까지) 내내, 발판 축(디딤턱 맨 앞을 눌러 젖혀진 두 면 포함)·도르래 축·핀·원판 축·줄이 앞에서 당겨 젖혀진 원판의 두 면에 모두 같은 마찰을 넣어도 멈추기 시작하는 계수가 {LOCK_NEED:.3f} 이상. 손으로 원판 테를 돌릴 때도(양쪽 방향)",
                 m[1] >= LOCK_NEED and h >= LOCK_NEED, f"밟는 구간은 발판이 맨 위일 때부터 원판이 {a}~{b}도 돈 사이, 가장 나쁜 곳 {m[1]:.2f}({m[0]}도), 가운데 {max(q[1] for q in w):.2f}. 계수가 {LOCK_NEED:.3f} 이상인 구간은 {al[0]}~{al[-1]}도. 그 밖(맨 위와 맨 아래 가까이)은 핀이 줄과 나란해져 밟아도 돌지 않는 자리로, 원본처럼 원판의 기세로 지나감(아래 시간 흉내). 원판을 손으로 돌릴 때 {h:.1f}")


def row_follow():
    m = {mu: min(follow_margin(mu, f) for f in FILLS) for mu in (0.3, 0.5, 0.77)}
    t = {}
    for mu in MUS + (0.77,):
        for f in FILLS:
            W = weights(f)
            for i in range(0, 360, 3):
                for sg in (1, -1):
                    q = cord_state(i * DEG, sg * 4 * math.pi, 0.0, mu, W, al=0.0)
                    t[mu] = min(t.get(mu, 9.0), float(q[1]), float(q[2]))
    ok = m[0.3] >= 5 and m[0.5] >= 5 and m[0.77] >= 1.1 and min(t.values()) > 0
    return K.row("발판이 제 무게로 줄을 팽팽하게 당기며 내려옴(원본도 줄은 당기기만 하므로 발판 무게에 맡김): 발판 무게가 발판 축·도르래 축 마찰의 5배 이상(마찰 0.3·0.5, 0.77 에서는 1.1배 이상, 모든 자세). 원판이 1초에 두 바퀴 돌아도(양쪽 방향, 마찰 0.2~0.77, 가벼운·무거운 출력물) 줄 당김이 늘 0 보다 큼",
                 ok, ", ".join(f"마찰 {k:g} 에서 {v:.1f}배" for k, v in m.items()) + ". 1초 두 바퀴일 때 가장 작은 줄 당김 " + ", ".join(f"{v * 1000:.0f}({k:g})" for k, v in t.items()) + f" 밀리뉴턴(괄호는 마찰). 발판 무게 {weights(FILLS[0])['mt']:.0f}~{weights(FILLS[1])['mt']:.0f} 그램")


@lru_cache(None)
def slow_beat():
    """멈추지 않는 가장 느린 박자(1초에 몇 바퀴, 무거운·가벼운 출력물 가운데 나쁜 쪽): 손가락 빠르기를 25 mm/초씩 늦춰 가며 찾음. 박자는 맞게"""
    vs = np.arange(75.0, 301.0, 25.0)
    c = [(f, mu, v, 0.0, HAND) for mu in MUS for f in FILLS for v in vs]
    t, ok = play(c)
    out = {}
    for mu in MUS:
        for f in FILLS:
            q = [(x[2], t[k] / 4.0, ok[k]) for k, x in enumerate(c) if x[:2] == (f, mu)]
            good = None
            for v, b, o in q[::-1]:
                if not o:
                    break
                good = (b, v)
            out[mu] = max(out.get(mu, (0.0, 0.0)), good or (99.0, 999.0))
    return out


def row_run():
    fast = [(f, mu, VF, d, F) for mu in MUS for f in FILLS for d in (-SLIP_T, 0.0, SLIP_T) for F in (HAND / 2, HAND)]
    slow = [(f, mu, VF_LOW, d, HAND) for mu in MUS[:2] for f in FILLS for d in (-SLIP_T, 0.0, SLIP_T)]
    ref = [(f, 0.77, VF, 0.0, HAND) for f in FILLS]
    c = fast + slow + ref
    t, live = play(c)
    n = len(fast) + len(slow)
    sb = slow_beat()
    ok = bool(live[:n].all()) and min(t[:n]) > 5.0 and max(b for b, _ in sb.values()) <= BEAT_LIM
    W = [weights(f) for f in FILLS]
    by = {mu: [t[k] for k in range(len(fast)) if fast[k][1] == mu] for mu in MUS}
    bs = {mu: [t[len(fast) + k] for k in range(len(slow)) if slow[k][1] == mu] for mu in MUS[:2]}
    return K.row(f"발판만 밟아 원판이 계속 돎(시간 흉내: 무게·관성·모든 축의 마찰. 멈춘 원판을 밟기 시작하는 자리에 놓고 시작): 손가락이 1초에 {VF:g} mm 로 5 뉴턴이나 10 뉴턴 안에서 따라 누를 때 마찰 0.2·0.3·0.5, 1초에 {VF_LOW:g} mm 일 때 마찰 0.2·0.3 에서, 가벼운·무거운 출력물 모두, 박자가 {SLIP_T:g}초 이르거나 늦어도 4초 동안 안 멈추고 다섯 바퀴 넘게. 멈추지 않는 가장 느린 박자가 사람이 편하게 치는 1초에 {BEAT_LIM:g}번보다 느림",
                 ok, "빠르게 " + ", ".join(f"마찰 {k:g}: {min(v):.1f}~{max(v):.1f}바퀴" for k, v in by.items()) + ". 보통 빠르기 " + ", ".join(f"마찰 {k:g}: {min(v):.1f}~{max(v):.1f}바퀴" for k, v in bs.items())
                 + ". 멈추지 않는 가장 느린 박자 " + ", ".join(f"마찰 {k:g}: 1초에 {b:.1f}번(손가락 {v:g} mm)" for k, (b, v) in sb.items()) + ". 참고: 마찰 0.77 은 " + ", ".join(f"{t[n + k]:.1f}바퀴{'' if live[n + k] else ' 만에 멈춤'}" for k in range(2))
                 + f". 원판 무게 {W[0]['M']:.0f}~{W[1]['M']:.0f} 그램(동전 {N_COIN}개 {N_COIN * COIN_G:.0f})")


def row_stress():
    q, (a, b) = stresses(), tension_max()
    return K.row(f"힘이 지나가는 길 전체가 버팀: 원판이 막힌 채 발판을 손 10 뉴턴으로 밟기, 발판을 손으로 {HOLD:g} 뉴턴까지 붙잡고(손가락 두 곳 × 마찰 0.5 × 집는 힘 50, n145 와 같음) 원판 테를 10 뉴턴으로 억지로 돌리기, 부품을 앞으로 당겨 젖히기(마찰 0~0.5, 모든 자세의 가장 큰 값). 한도: 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}",
                 all(v < lim for v, lim in q.values()), f"줄 당김 밟을 때 {a:.1f}, 억지로 돌릴 때 {b:.1f} 뉴턴. " + ", ".join(f"{k} {v:.1f}(한도 {lim:.1f})" for k, (v, lim) in q.items()))


def row_peg():
    p = peg_worst()
    return K.row(f"받침이 뒤판에서 들뜨지 않음: 판 둘레의 어느 변을 축으로 들려 해도 꼬치 하나가 받는 뽑는 힘이 {PEG_LIM:.1f} 뉴턴 아래(원판·도르래 테, 디딤턱, 핀, 줄 지킴 기둥에 손 10 뉴턴을 14 방향으로. 발판을 붙잡고 원판을 억지로 돌리기 포함)", max(p.values()) < PEG_LIM, ", ".join(f"{k} {v:.1f}" for k, v in p.items()) + " 뉴턴")





def row_cord():
    a, b = tension_max()
    st, near = statics(), (99.0, "")
    for i in range(0, 360, 15):
        for dL in (-3.0, 0.0, 3.0):
            s = kin(i * DEG, dL)
            mv = movers(s)
            for k, o in list(st.items()) + [(k, mv[k]) for k in ("원판", "핀 고리")]:
                if not k.startswith("줄 지킴"):
                    g = float(mv["끈"].min_gap(o, 5.0)) if k != "받침" else float(mv["끈"].min_gap(_no_guard(), 5.0))
                    near = min(near, (g, k))
    slip = GD_GAP
    use = cord_len() + H_MID + 120.0
    ok = near[0] >= 0.5 and slip < ROPE_D - 0.3 and rope_cut_cm() * 10 >= use and a < CORD_LIM and G_DEP >= ROPE_D
    return K.row("끈: 홈이 끈 굵기보다 깊고, 줄 지킴 기둥 셋과 도르래 테 사이가 끈보다 좁아 느슨해져도 홈을 벗어나지 못함. 끈이 받침·원판·고리에 쓸리지 않음(3 mm 짧게·길게 묶어도). 자를 길이에 두 매듭 몫 60 mm 씩이 들어 있고, 원판이 막힌 채 밟아도 끈과 매듭이 버팀",
                 ok, f"핀에서 발판까지 {cord_len():.0f} mm, 자를 길이 {rope_cut_cm()} cm. 기둥과 테 사이 {slip:.1f} mm(끈 {ROPE_D:g}), 가장 가까운 것 {near[1]} {near[0]:.2f} mm. 밟을 때 줄 당김 {a:.1f} 뉴턴, 매듭이 버티는 힘 {CORD_LIM:.1f}. 발판을 꽉 붙잡고 억지로 돌리면 {b:.0f} 뉴턴까지 커져 끈이 먼저 끊어질 수 있음(부품은 그 힘에도 버팀. 끈은 다시 묶으면 됨)")


@lru_cache(None)
def _no_guard():
    m = base_solid()
    for c in guard_xy():
        m = m - _cyl(R_GD + 0.05, Z_T, GD_TOP + 1, *c, 48)
    return m


def row_keep():
    """고리가 부품과 굴대 턱에 걸리는지 입체로: 부품을 앞으로 밀면 고리에, 고리를 앞으로 밀면 턱에 걸림"""
    st, s = statics(), kin(PH_ASM)
    mv = movers(s)
    q = {}
    for nm, part, cl, ax in (("원판", mv["원판"], st["원판 고리"], st["받침"]), ("도르래", mv["도르래"], st["도르래 고리"], st["받침"]), ("발판", mv["발판"], st["발판 고리"], st["받침"]), ("줄 고리", mv["줄 고리"], mv["핀 고리"], mv["원판"])):
        q[nm] = (min(hit(part.translate((x, y, 0.8)), cl) for x, y in [(0, 0)] + [polar(CLR, d) for d in range(0, 360, 45)]), min(hit(cl.translate((x, y, 0.8)), ax) for x, y in [(0, 0)] + [polar(CL_IN - R_GV if CL_IN > R_GV else 0.05, d) for d in range(0, 360, 45)]))
    back = {"동전": max(0.0, D0 - Z_B + math.radians(tilt_deg(R_KO, D1 - D0)) * (R_D - R_KO))}
    cs, cn, cf, i, bs = coins_local(), [], [], 0, _place(base_solid(), 0, (-O[0], -O[1]))
    for _, n in POCKETS:                                      # 두 개 든 자리는 두 동전이 서로 밀므로 함께 옮김
        c2 = mf.Manifold.batch_boolean(cs[i:i + n], mf.OpType.Add)
        cf.append(hit(c2.translate((0, 0, 1.2)), disk_local()))
        cn.append(hit(c2.translate((0, 0, -COIN_T)), bs))
        i += n
    ok = all(min(v) > 0.5 for v in q.values()) and back["동전"] < COIN_T - 0.2 and min(cn) > 1.0 and min(cf) > 0.5
    return K.row("손으로 당기거나 젖혀도 빠지지 않음(마찰이 아니라 모양으로 막음): 부품을 앞으로 밀면 트인 고리에, 고리를 앞으로 밀면 굴대 끝의 턱에 걸림(구멍 틈만큼 여덟 방향으로 어긋나도). 동전은 앞의 비탈 턱과 뒤의 받침 판이 막고, 원판이 가장 기울어도 뒤 틈이 동전 두께보다 좁음",
                 ok, ", ".join(f"{k} {a:.1f}·{b:.1f}" for k, (a, b) in q.items()) + f" 세제곱밀리미터 걸림(부품과 고리·고리와 턱, 앞으로 0.8 mm 밀 때). 원판 뒤 틈이 가장 벌어져도 {back['동전']:.2f} mm(동전 두께 {COIN_T:g}). 고리는 앞뒤 두 면이 같은 힘으로 눌려, 도는 부품이 끌어도 턱 쪽 마찰이 붙잡음. 고리를 끼울 때 입구가 {2 * R_GV - CL_OPEN:.1f} mm 벌어짐. 동전을 앞으로·뒤로 밀 때 걸리는 부피 {min(cf):.1f}·{min(cn):.1f}")


def row_pinch():
    p = pinch()
    return K.row(f"닫히는 틈에 손가락(지름 16)이 끼어도 다치지 않음(4분의 1 눌려 틈이 12 일 때 누르는 힘이 {PINCH_LIM:.1f} 뉴턴 아래. 16 넘게 벌어지지 않는 틈은 손가락이 못 들어감. 원판은 받침 판과 나란히 붙어 돌아 손가락이 들어갈 틈이 없음)", all(q[4] < PINCH_LIM for q in p),
                 ", ".join(f"{a}·{b} 틈 {lo:.1f}~{hi:.1f} mm {'손가락이 못 들어감' if hi < FING_D else '12 까지 안 닫힘' if lo >= 12 else f'{f:.1f} 뉴턴'}" for a, b, lo, hi, f in p))


def row_finger():
    g, k = finger()
    return K.row(f"디딤턱을 누르는 손가락(지름 16 원기둥, 앞끝에서 15 mm 물림. 앞에서 뻗거나 위에서 누르거나)이 한 바퀴 내내 다른 것에서 {FING_GAP:g} mm 이상", g >= FING_GAP and Z_PED <= 60.0, f"가장 가까운 것 {g:.2f} mm({k}). 디딤턱 끝은 뒤판 앞 {Z_PED:g} mm")


def row_stack():
    tops = {"원판 굴대": TOP(D1), "크랭크 핀": TOP(LUG1), "도르래 굴대": TOP(P1), "발판 굴대": TOP(B1)}
    cb = ZC - ROPE_D / 2
    ok = cb - tops["원판 굴대"] >= 0.5 and LUG0 - (D1 + GAP + CLIP_T + 0.2) >= 0.5 and B0 - D1 >= 2.0 and max(*tops.values(), Z_PED) <= 60 and SK_PEG + SK_BACK > Z_T and abs(ZC - (P0 + P1) / 2) < 1e-9 and SK_BACK + K.BOARD_T <= 0
    return K.row("앞뒤 쌓기: 받침 판, 원판, 그 앞의 한 평면에 줄 고리·도르래·발판(줄 높이가 같음). 줄이 원판 굴대 위로 지나가도 닿지 않음", ok, f"받침 판 0~{Z_B:g}(원판 뒤)·{Z_T:g}, 원판 {D0:g}~{D1:g}, 줄 고리 {E0:g}~{LUG1:g}, 줄 {ZC:g}, 도르래 {P0:g}~{P1:g}, 발판 {B0:g}~{B1:g}. 굴대 끝 " + ", ".join(f"{k} {v:.1f}" for k, v in tops.items()) + f". 줄과 원판 굴대 사이 {cb - tops['원판 굴대']:.2f} mm. 꼬치 {SK_PEG} mm 는 받침 앞으로 {SK_PEG + SK_BACK - Z_T:g} mm")


@lru_cache(None)
def path():
    st, s = statics(), kin(PH_ASM)
    mv = movers(s)
    ZS = [60.0, 40.0, 25.0, 16.0, 11.0, 8.0, 6.0, 4.0, 2.5, 1.5, 0.8, 0.3, 0.0]
    cur, out = {}, {}

    def go(nm, m, d, dist, skip=()):
        out[nm] = max([max(hit(m.translate(tuple(d[i] * t for i in range(3))), o) for t in dist) for k, o in cur.items() if k not in skip] or [0.0])
        cur[nm] = m
    cn = [mv[f"동전 {i + 1}"] for i in range(N_COIN)]
    cur["원판"] = mv["원판"]
    order = sorted(range(N_COIN), key=lambda i: -cn[i].bounding_box()[2])       # 안쪽(앞쪽) 동전부터 뒤에서 넣음
    for i in order:
        go(f"동전 {i + 1}", cn[i], (0, 0, -1), ZS)
    go("받침", st["받침"], (0, 0, -1), ZS)
    side = [30.0, 24.0, 19.0, 15.0, 12.0, 9.0, 6.0, 3.0, 1.0, 0.0]
    dr = lambda key, ex=0.0: (*polar(-1.0, CLIP_AT[key] + ex), 0.0)   # noqa: E731
    go("원판 고리", st["원판 고리"], dr("O"), side, ("받침",))
    cur["뒤판"], cur["바닥판"] = st["뒤판"].translate((0, 0, -0.0)), st["바닥판"]
    for h in H_PEG:
        go(f"{h} 꼬치", st[f"{h} 꼬치"], (0, 0, 1), ZS)
    go("도르래", mv["도르래"], (0, 0, 1), ZS)
    go("도르래 고리", st["도르래 고리"], dr("C"), side, ("받침",))
    go("발판", mv["발판"], (0, 0, 1), ZS)
    go("발판 고리", st["발판 고리"], dr("Q"), side, ("받침",))
    go("줄 고리", mv["줄 고리"], (0, 0, 1), ZS)
    go("핀 고리", mv["핀 고리"], dr("A", s["phi"] / DEG), side, ("원판",))
    # 고리는 제 굴대에서 벌어지는 만큼만 걸림
    neck = {k: max(hit(m.translate(tuple(d[i] * t for i in range(3))), a) for t in np.arange(0.0, 12.0, 0.5)) for k, m, d, a in (("원판 고리", st["원판 고리"], dr("O"), st["받침"]), ("도르래 고리", st["도르래 고리"], dr("C"), st["받침"]), ("발판 고리", st["발판 고리"], dr("Q"), st["받침"]), ("핀 고리", mv["핀 고리"], dr("A", s["phi"] / DEG), mv["원판"]))}
    return out, neck


def row_path():
    q, neck = path()
    return K.row("조립 순서가 입체 경로로 됨: 원판에 동전을 뒤에서 넣고, 받침 굴대를 뒤에서 끼워 고리를 옆에서 밀어 넣은 뒤, 뒤판에 대고 꼬치·도르래·발판·줄 고리를 앞에서 차례로 끼움(다른 부품과 겹침 0). 고리는 제 굴대 홈에서만 입구가 벌어지며 물림",
                 max(q.values()) < 0.01 and all(0.05 < v < 12.0 for v in neck.values()), f"가장 큰 겹침 {max(q.values()):.4f} 세제곱밀리미터({max(q, key=q.get)}). 고리가 벌어지며 지나는 곳 " + ", ".join(f"{k} {v:.1f}" for k, v in neck.items()) + " 세제곱밀리미터")


def row_play():
    v = play_pedal()
    return K.row("헛도는 양(입체의 구멍 틈으로 잼): 축 넷이 모두 틈만큼 가장 나쁜 쪽으로 어긋나도 디딤턱 높이가 원본 오르내림의 10분의 1보다 적게 달라짐. 발판 무게가 줄을 늘 한쪽으로 당겨 두므로 방향이 바뀔 때 헛도는 각은 없음", v < 0.1 * LP * 2 * math.sin(LOW), f"가장 크게 어긋나도 {v:.1f} mm(오르내림 {LP * 2 * math.sin(LOW):.0f} mm)")


def row_wall():
    pl = {"받침 판": base_plan(), "발판": bar_plan(), "줄 고리": eye_plan(), "원판(뒤)": K.D.man_slice(disk_local(), D0 + 0.5), "도르래": K.D.man_plan(pulley_local())}
    w = {k: K.min_wall(v) for k, v in pl.items()}
    wl = {"트인 고리 살": CL_W, "트인 고리 두께": CLIP_T, "도르래 홈 옆 테": P_HALF - G_FLAT / 2 - G_DEP, "도르래 창과 홈 바닥 사이": RG - 19.0, "도르래 허브": 9.0 - R_BO, "줄 고리 끝 벽": LUG_L - WIN[1], "줄 구멍 뒤 살": ZC - R_HOLE - max(LUG0, B0),
          "줄 구멍 앞 살": min(LUG1, B1) - ZC - R_HOLE, "동전 자리 밑(앞 턱)": D1 - (D0 + 2 * COIN_T + 0.3)}
    return K.row("살 두께(평면 윤곽과 기둥·구멍 둘레): 모두 2 mm 이상", min(w.values()) >= 2.0 - 1e-6 and min(wl.values()) >= 2.0 - 1e-6, ", ".join(f"{k} {v:.2f}" for k, v in {**w, **wl}.items()) + " mm")


def rows_stl():
    sh = lambda p: p["label"].split("(")[0]   # noqa: E731
    ms = [(p, p["make"]()) for p in PARTS]
    wt = {sh(p): _watertight(m) for p, m in ms}
    bb = {sh(p): m.bounding_box() for p, m in ms}
    r1 = K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 출력판 안, 바닥 높이 0, 한 덩어리", all(wt.values()) and all(max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 for b in bb.values()) and all(len(m.decompose()) == 1 for _, m in ms),
               ", ".join(f"{k} {'예' if v else '아니오'}({max(bb[k][3] - bb[k][0], bb[k][4] - bb[k][1]):.0f} mm)" for k, v in wt.items()))
    br = {sh(p): bridge_span(p["make"]) for p in PARTS}
    return [r1, K.row("서포트 없이 뽑힘: 0.4 mm 층마다 아래 층 밖으로 나온 부분의 가장 넓은 폭이 10 mm 이하", all(v <= 10.0 for v in br.values()), ", ".join(f"{k} {v:.1f}" for k, v in br.items()) + " mm")]


def rows_guide():
    sk = SKEWERS[0]
    t = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["pose"] + p["label"] for p in PARTS] + [b[0] + b[1] for b in BUY]
    al = " ".join(GUIDE["steps"])
    ok = sk["len"] % 5 == 0 and sk["len"] >= 15 and sk["count"] == len(H_PEG) and f"{SK_PEG} mm {len(H_PEG)}개" in GUIDE["steps"][0] and all(h in al for h in H_PEG + (H_C, H_Q)) and PARTS[-1]["count"] == len(CLIP_AT) == al.count("트인 고리") and f"{N_COIN}개" in al and f"{rope_cut_cm()} cm" in al
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "°", "±", "%", "≥", "≤", "MPa", "뉴턴", "스터드", "단위")
    bad = [s for s in sym if any(s in x for x in t)]
    return [K.row("글과 표의 수가 같음: 꼬치 길이(5 mm 배수, 15 이상)·개수·구멍 이름, 트인 고리 수와 끼우는 횟수, 동전 수, 끈 길이", ok, f"꼬치 {SK_PEG} mm {len(H_PEG)}개, 트인 고리 {PARTS[-1]['count']}개, 동전 {N_COIN}개, 끈 {rope_cut_cm()} cm"),
            K.row("학생 글에 화살표·곱셈·지름 기호나 힘의 단위 이름이 없음", not bad, "없음" if not bad else f"있음: {bad}")]


def check():
    return [row_original(), row_motion(), row_overlap(), row_gap(), row_tilt(), row_lock(), row_follow(), row_run(), row_stress(), row_peg(), row_keep(), row_pinch(), row_finger(), row_stack(), row_path(), row_cord(), row_play(), row_wall()] + rows_stl() + rows_guide()


# ═════════════════ 학생 글 ═════════════════
_UPD = LP * 2 * math.sin(LOW)
GUIDE = dict(
    principle="발판을 밟으면 끈이 도르래(홈에 끈을 걸어 당기는 방향을 바꾸는 바퀴)를 넘어 원판의 크랭크 핀(원판 가운데에서 벗어난 곳에 선 기둥)을 당겨요. 그러면 원판이 돌아요. 끈은 당길 수만 있고 밀 수는 없어요. "
              "그래서 발판이 다시 올라가는 반 바퀴는 무거운 원판이 돌던 기세로 돌아요. 이렇게 돌던 기세를 모아 두는 무거운 바퀴를 플라이휠이라고 해요. "
              f"원판이 한 바퀴 돌 때 발판은 한 번, {_UPD:.0f} mm 쯤 오르내려요. 위아래로 밟는 움직임이 빙글빙글 도는 움직임으로 바뀌는 거예요.",
    steps=[
        f"꼬치를 잘라요. {SK_PEG} mm {len(H_PEG)}개예요. 자른 끝은 사포로 다듬어요. 100원 동전 {N_COIN}개도 꺼내 놓아요.",
        f"원판을 핀이 아래로 가게 뒤집어, 책 두 권 사이에 핀을 넣고 올려놓아요. 동전 자리 다섯에 동전을 두 개씩 포개 넣어요.",
        f"받침을 뒤집어 큰 원 가운데의 굴대(바퀴를 끼우는 기둥)를 원판 구멍에 끼워요. "
        "그대로 둘을 꼭 잡고 함께 바로 뒤집어요. 굴대 끝 홈에 트인 고리 하나를 옆에서 딸깍 밀어 넣어요.",
        f"무대의 뒤판이 위를 보게 눕혀요. 받침을 뒤판에 대고 짧은 꼬치 다섯을 {', '.join(H_PEG)} 구멍에 꽂아요. 받침을 지나 뒤판까지 꼭 끼워요. 원판을 손으로 돌려 가볍게 도는지 봐요.",
        f"도르래를 {H_C} 자리의 굴대에 끼워요. 굴대 끝 홈에 트인 고리 하나를 밀어 넣어요.",
        f"발판을 디딤턱(손가락으로 누르는 곳)이 앞을 보게 {H_Q} 자리의 굴대에 끼워요. 막대는 두 멈춤 기둥 사이에 와야 해요. 굴대 끝 홈에 트인 고리 하나를 밀어 넣어요.",
        f"끈을 {rope_cut_cm()} cm 로 잘라요. 한 끝을 줄 고리의 옆 구멍에 바깥에서 꿰어, 네모 창 안에서 두 번 겹쳐 묶어요. 줄 고리를 원판의 핀에 끼워요. 핀 끝 홈에 트인 고리 하나를 밀어 넣어요.",
        "무대를 일으켜 세워요. 끈을 도르래 홈에 걸고, 다른 끝을 발판의 구멍에 위에서 아래로 꿰어요. 원판을 돌려 핀이 도르래에 가장 가까이 오게 해요. 발판은 아래 멈춤 기둥에 내려놓아요. "
        "끈을 팽팽하게 당겨 막대 바로 밑에서 두 번 겹쳐 묶어요.",
        "한 손으로 원판을 시계 반대 방향으로 돌려요. 발판이 맨 위를 지나 조금 내려온 곳에서 잡고 있어요. 다른 손 손가락으로 디딤턱을 빠르게 쑥 누르면서 원판을 놓아요. 발판이 다 내려가기 조금 전에 손을 떼요. 발판이 올라왔다가 다시 내려오기 시작하면 또 눌러요. "
        "1초에 두 번쯤, 손뼉을 치는 박자로 누르면 원판이 계속 돌아요.",
    ],
    ask=["발판이 맨 위나 맨 아래에 있을 때 눌러 봐요. 원판이 도나요? 왜 그럴까요?",
         "아주 천천히 밟아 봐요. 원판이 어디에서 멈추나요? 진짜 기계의 원판은 왜 크고 무거울까요?",
         "발판을 손으로 들어 올리면 끈은 어떻게 되나요? 막대로 이었다면 어떻게 달랐을까요?"],
    simplify=[
        f"원판을 키우고 동전을 넣었어요: 책의 비율대로면 원판 반지름이 {M_R:g} mm 인데, 플라스틱이라 가벼워서 기세로 돌지 못해요. 그래서 {R_D:g} mm 로 키우고 100원 동전 {N_COIN}개를 넣었어요. 동전은 한쪽에 몰려 있어요. 발판을 밟으면 끈이 동전 쪽을 들어 올려요. 발판이 올라가는 반 바퀴에는 동전 쪽이 내려오면서 원판을 더 돌려 줘요.",
        f"끈을 매는 곳을 옮겼어요: 책에서는 발판의 가운데쯤이고, 이 모형은 축에서 {LA:g} mm 떨어진 끝 쪽이에요. 그러면 끈이 덜 세게 당겨져서 부품과 끈이 오래가요. 발판이 오르내리는 각은 책과 같은 31도쯤이에요.",
        "밟아도 돌지 않는 자리가 있어요: 발판이 맨 위나 맨 아래에 있으면 핀이 끈과 나란해져서, 아무리 밟아도 원판이 돌지 않아요. 이런 자리를 죽은점이라고 해요. 책의 장치도 같아요. 원판의 기세로 지나가야 해서, 너무 천천히 밟으면 멈춰요. 계산해 보면 잘 미끄러질 때는 1초에 한 번쯤, 껄끄러울 때는 두 번 가까이 밟아야 해요. "
        "그때는 원판을 손으로 조금 돌려 줘요. 굴대가 많이 껄끄러워도 멈추기 쉬우니 사포로 다듬어요.",
        "발판은 제 무게로 내려와요: 책의 장치도 끈이 밀 수는 없어서 발판 무게에 맡겨요. 이 모형의 발판 무게는 껄끄러운 경우(마찰 계수 0.5)에도 축에서 생기는 마찰의 5배가 넘어요. 마찰 계수는 얼마나 껄끄러운지를 나타내는 수예요. 그래서 꼭 무대를 세워서 써요.",
        "기둥을 더했어요: 도르래 둘레의 줄 지킴 기둥 셋은 끈이 느슨해져도 홈에서 벗어나지 않게 해요. 발판 위아래의 멈춤 기둥 둘은 발판이 너무 많이 젖혀지지 않게 해요. 책에는 그려져 있지 않아요.",
        f"받침을 하나로 합쳤어요: 책에는 원판과 발판의 받침대가 따로 서 있고, 도르래를 받치는 것은 그려져 있지 않아요. 이 모형은 세 굴대를 받침 하나에 모아 뒤판에 붙여요. 굴대 구멍에 틈이 있어서 디딤턱 높이는 {math.ceil(play_pedal() * 10) / 10:.1f} mm 까지 달라질 수 있어요.",
        "발판을 꽉 붙잡고 원판을 억지로 돌리지 않아요: 끈이 아주 세게 당겨져 끊어질 수 있어요. 끊어지면 새 끈으로 다시 묶으면 돼요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑아요. 받침·원판·발판은 벽을 4겹으로 해요. 받침은 채움(속을 채우는 정도)을 30퍼센트 이상, 나머지는 20퍼센트 이상으로 해요. "
         "원판과 도르래는 손으로 튕겼을 때 몇 바퀴 헛돌 만큼 가벼워야 해요. 빡빡하면 구멍 안과 굴대를 사포로 다듬고, 연필심 가루를 조금 발라요.",
)


# ═════════════════ 그림 ═════════════════
C_BASE, C_DISK, C_BAR = ("#d3f0da", "#15803d"), ("#fde3c4", "#b45309"), ("#ccfbf1", "#0f766e")
C_PUL, C_EYE, C_COIN = ("#cfe5ff", "#1d4ed8"), ("#fca5a5", "#b91c1c"), ("#cbd5e1", "#475569")
C_CLIP, C_SK, ROPE_COL = ("#ede9fe", "#6d28d9"), ("#c8a165", "#6b4f2a"), "#8b5a2b"


def front(m):
    return K.D.man_plan(m).simplify(0.03)


def rope2d(s, w=0.75):
    q = [(x, y) for x, y, _ in rope_pts(s)]
    return unary_union([LineString(q).buffer(w), circ(2.0, q[-1])])


def posts2d():
    """받침에서 앞으로 선 기둥 다섯(줄 지킴 셋, 발판 멈춤 둘)"""
    return [circ(R_GD, c) for c in guard_xy()] + [circ(R_ST, c) for c in (stop_xy(), stop_up_xy())]


def ledge2d(s):
    """디딤턱(발판에서 앞으로 나온 턱)"""
    return affinity.translate(affinity.rotate(box(-LP - PED_X / 2 + 0.5, H_END / 2 - PED_H - 0.5, -LP + PED_X / 2 - 0.5, H_END / 2 - 0.5), s["down"] / DEG, origin=(0, 0)), *Q)


def coins2d(s):
    return [circ(COIN_D / 2, polar(CO_R, s["phi"] / DEG + a, O)) for a, _ in POCKETS]


def _mech(f, s):
    st, mv = statics(), movers(s, False)
    f.path(front(st["받침"]), *C_BASE, 1.1, 0.95)
    for c in posts2d():
        f.path(c, "#86efac", C_BASE[1], 1.0)
    for h in H_PEG:
        if h in ("L15", "I13"):                               # 도르래 뒤에 숨은 꼬치는 이름을 안 적음(설명 글에 있음)
            f.path(circ(K.SKEWER_D / 2, K.hole(h)), *C_SK, 0.9)
        else:
            f.skewer_end(*K.hole(h), h, dy=5.5)
    for c in coins2d(s):
        f.path(c, *C_COIN, 0.8)
    f.path(front(mv["원판"]), *C_DISK, 1.2, 0.85)
    f.path(front(mv["도르래"]), *C_PUL, 1.1, 0.9)
    f.path(rope2d(s), ROPE_COL, ROPE_COL, 0.4)                # 끈은 발판 속 구멍을 지나므로 발판보다 먼저 그림
    f.path(front(mv["발판"]), *C_BAR, 1.2, 0.88)
    f.path(ledge2d(s), "#5eead4", C_BAR[1], 1.0)
    f.path(front(mv["줄 고리"]), *C_EYE, 1.0)
    f.path(LineString([q[:2] for q in rope_pts(s)][:12]).buffer(0.75), ROPE_COL, ROPE_COL, 0.4)
    for c in (O, C, Q, s["pin"]):
        f.path(circ(R_AX, c), "#ffffff", "#475569", 0.9)
    for m in (st["원판 고리"], st["도르래 고리"], st["발판 고리"], mv["핀 고리"]):
        f.path(front(m), *C_CLIP, 0.9)


def draw_parts():
    """뽑을 부품 6가지와 꼬치 표(GLM 이 만든 함수)"""
    title = '159 줄과 도르래 발판 — 뽑을 부품 6가지와 치수(mm)'
    g = K.Fig(1180, 1060)
    g.text(20, 28, title, 'h', 'start', px=True)

    # Row 1 captions
    g.text(20, 62, '① 받침 1개(앞에서 본 모습)', 't', 'start', px=True)
    g.text(560, 62, '② 원판 1개(앞에서 본 모습)', 't', 'start', px=True)
    g.text(880, 62, '③ 도르래 1개(앞에서 본 모습)', 't', 'start', px=True)

    # Row 1 drawings (origin in px, shapes in mm, y up)
    g.at(262, 440, 2.05)
    g.printed(K.D.man_plan(base_solid()), 1.0)
    for c in posts2d() + [circ(R_AX, h) for h in (O, C, Q)]:
        g.path(c, '#fdba74', '#b45309', 1.0)
    g.at(700, 226, 2.4)
    g.printed(K.D.man_plan(disk_local()), 1.0)
    # Coin pin drawn in the disk's mm frame, still set by the g.at above
    g.path(circ(R_AX, (CR, 0.0)), '#fdba74', '#b45309', 1.0)
    g.at(1000, 200, 3.4)
    g.printed(K.D.man_plan(pulley_local()), 1.0)

    K.notes(g, 446, [
        f'판 두께 {Z_B:g}(원판 뒤)·{Z_T:g}(그 밖), 굴대 셋 지름 {2*R_AX:g}',
        f'줄 지킴 기둥 셋 지름 {2*R_GD:g}, 발판 멈춤 기둥 둘 지름 {2*R_ST:g}',
    ], x=20)
    K.notes(g, 390, [
        f'지름 {2*R_D:g}, 두께 {D1-D0:.1f}, 핀은 축에서 {CR:g}',
        f'동전 자리 다섯은 뒤에서 2개씩 넣음',
    ], x=560)
    K.notes(g, 306, [
        f'지름 {2*RPO:.1f}, 두께 {2*P_HALF:.1f}',
        f'홈 깊이 {G_DEP:g}',
    ], x=880)

    # Row 2 captions
    g.text(20, 520, '④ 발판 1개(앞에서 본 모습)', 't', 'start', px=True)
    g.text(560, 520, '⑤ 줄 고리 1개(앞에서 본 모습)', 't', 'start', px=True)
    g.text(880, 520, '⑥ 트인 고리 4개(앞에서 본 모습)', 't', 'start', px=True)

    # Row 2 drawings
    g.at(470, 600, 3.9)
    g.printed(bar_plan(), 1.0)
    g.path(affinity.translate(ledge2d(dict(down=0.0)), -Q[0], -Q[1]), '#fdba74', '#b45309', 1.0)
    g.at(640, 610, 6.0)
    g.printed(eye_plan(), 1.0)
    g.at(960, 610, 7.0)
    g.printed(clip_plan(), 1.0)

    K.notes(g, 690, [
        f'길이 {BAR:g}(축에서 끝까지), 두께 {B1-B0:.1f}, 줄 구멍은 축에서 {LA:g}',
        f'디딤턱은 앞으로 {Z_PED-B1:.1f} 나옴',
    ], x=20)
    K.notes(g, 690, [
        f'길이 {LUG_L+R_EYE:.1f}, 두께 {LUG1-E0:.1f}',
        f'끈 구멍 지름 {2*R_HOLE:g}',
    ], x=560)
    K.notes(g, 690, [
        f'바깥지름 {2*(CL_IN+CL_W):g}, 두께 {CLIP_T:g}',
        f'입구 너비 {CL_OPEN:g}',
    ], x=880)

    # Row 3: skewer cutting table
    g.text(20, 770, '꼬치 자르기 표(지름 5 mm 대나무 꼬치)', 'h', 'start', px=True)
    y = 804
    for s in SKEWERS:
        g.text(20, y, f"{s['len']} mm {s['count']}개 — {s['use']} (구멍 {', '.join(s['at'])})", 't', 'start', px=True)
        y += 24

    # Row 3: shopping list
    g.text(20, 880, '더 준비할 것', 'h', 'start', px=True)
    y = 914
    for b in BUY:
        g.text(20, y, f'{b[0]}: {b[1]}', 't', 'start', px=True)
        y += 24

    return g.save('159-parts.svg', title)


def draw_assembly():
    f = K.Fig(1240, 860)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 50, "발판을 밟아 내리는 순간이에요. 파란 글자 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    f.at(440, 640, 3.2)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 6, 0, xb + 6, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    s = kin(PH_FIG)
    _mech(f, s)
    f.arc_arrow(O[0], O[1], 47.0, 200.0, 250.0)
    px, py = s["pedal"]
    f.line(px, py + 26, px, py + 11, "arr", m1=True)
    g, up, lo = guard_xy(), stop_up_xy(), stop_xy()
    f.label(O[0] - 36, O[1] + 38, -92, 122, "원판", "end")
    f.label(*polar(CO_R, s["phi"] / DEG + POCKETS[0][0], O), -92, 30, f"동전 {N_COIN}개", "end")
    f.label(s["pin"][0] - 3, s["pin"][1] + 9, -46, 152, "크랭크 핀과 줄 고리", "end")
    e = s["end"]
    x1, y1 = polar(RP, s["a2"] / DEG, C)
    f.label((e[0] + x1) / 2, (e[1] + y1) / 2, 42, 112, "끈", "start")
    f.label(C[0] + 16, C[1] + 10, 48, 158, "도르래", "start")
    f.label(g[2][0] + 2, g[2][1], 48, 147, "줄 지킴 기둥(셋)", "start")
    f.label(up[0] + 2, up[1] + 2, 70, 98, "멈춤 기둥(위)", "start")
    f.label(lo[0] + 2, lo[1] - 2, 88, 13.5, "멈춤 기둥(아래)", "start")
    f.label(px - 3, py, -22, 13.5, "디딤턱", "end")
    f.label(50.0, Q[1] - 50 * math.tan(s["down"]) + 6, 44, 82, "발판", "start")
    # 오른쪽에서 본 모습
    f.text(935, 58, "오른쪽에서 본 모습(왼쪽이 뒤판)", "t", "start", px=True)
    f.at(935, 640, 3.2)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-33, 0, 63, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    st, mv = statics(), movers(s)
    sd = lambda m: K.D.man_plan(m.rotate((0.0, -90.0, 0.0)).scale((-1.0, 1.0, 1.0)))   # noqa: E731
    for m, c in ((mv["원판"], C_DISK), (st["받침"], C_BASE), (mv["줄 고리"], C_EYE), (mv["도르래"], C_PUL), (mv["끈"], (ROPE_COL, ROPE_COL)), (mv["발판"], C_BAR), (st["원판 고리"], C_CLIP), (st["도르래 고리"], C_CLIP), (st["발판 고리"], C_CLIP), (mv["핀 고리"], C_CLIP)):
        f.path(sd(m), *c, 1.0, 0.8)
    for h in H_PEG:
        f.path(sd(st[f"{h} 꼬치"]), *C_SK, 0.7, 0.8)
    f.label(P1 - 1, C[1] + 12, 40, 158, "도르래", "start")
    f.label(D1 - 1, O[1] + 35, 40, 128, "원판", "start")
    f.label(ZC, 108, 40, 114, "끈", "start")
    f.label(Z_PED - 3, py, 48, py + 16, "디딤턱", "start")
    f.label(4, 20, 30, 18, "받침", "start")
    K.notes(f, 690, [
        "초록 = 받침(굴대 셋과 기둥 다섯, 한 몸), 주황 = 원판과 크랭크 핀, 회색 = 동전, 빨강 = 줄 고리, 파랑 = 도르래, 청록 = 발판, 갈색 줄 = 끈, 보라 = 트인 고리(넷).",
        f"디딤턱을 누르면 끈이 도르래를 넘어 핀을 당겨 원판이 시계 반대 방향으로 돌아요. 발판이 올라가는 반 바퀴는 원판의 기세로 돌아요. 발판은 한 바퀴에 한 번 {_UPD:.0f} mm 오르내려요.",
        f"굴대 자리: 원판 {H_O}, 도르래 {H_C}, 발판 {H_Q}. 꼬치: 받침 붙잡기 {'·'.join(H_PEG)} {SK_PEG} mm(L15와 I13 꼬치는 도르래 뒤에 숨어 있어요).",
    ], x=20)
    x0, y0, w, h = 90, 775, 1080, 56
    f.text(20, 764, "원판이 한 바퀴 도는 동안 디딤턱의 높이(노란 띠 = 밟는 구간)", "t", "start", px=True)
    a, b = push_window()
    f.raw(f'<rect x="{x0 + w * a / 360:.1f}" y="{y0}" width="{w * (b - a) / 360:.1f}" height="{h}" fill="#fef08a" stroke="none"/>')
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#94a3b8"/>')
    ys = [kin((dead()[0] + 5 * i) * DEG)["pedal"][1] for i in range(73)]
    f.raw('<polyline points="' + " ".join(f"{x0 + w * i / 72:.1f},{y0 + h - 4 - (h - 8) * (y - min(ys)) / (max(ys) - min(ys)):.1f}" for i, y in enumerate(ys)) + '" fill="none" stroke="#0f766e" stroke-width="2"/>')
    f.text(x0 - 6, y0 + 12, f"{_UPD:.0f} mm", "s", "end", px=True)
    f.text(x0 - 6, y0 + h, "0", "s", "end", px=True)
    for g_ in range(0, 361, 60):
        f.text(x0 + w * g_ / 360, y0 + h + 15, f"{g_}도", "s", "middle", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_steps():
    s = kin(PH_ASM)
    st, mv = statics(), movers(s, False)
    floor = box(K.BOARD_X[0] - 5, 0.0, K.BOARD_X[1] + 5, K.BASE_TOP)
    F = {k: front(m) for k, m in list(st.items()) + list(mv.items()) if "꼬치" not in k and k not in ("뒤판", "바닥판")}
    T, cn, rp, pg = GUIDE["steps"], coins2d(s), rope2d(s, 0.9), list(H_PEG)
    seen = lambda q: [circ(CO_LIP, polar(CO_R, q["phi"] / DEG + a, O)) for a, _ in POCKETS]   # noqa: E731  앞 턱 구멍으로 보이는 동전
    dk = [F["원판"], *seen(s), F["원판 고리"]]
    o1 = [floor, F["받침"]] + posts2d() + dk
    o2 = o1 + [F["도르래"], F["도르래 고리"]]
    o3 = o2 + [F["발판"], ledge2d(s), F["발판 고리"]]
    o4 = o3 + [F["줄 고리"], F["핀 고리"]]
    ttl = "굴대 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    s1 = kin(PH_FIG)
    m1 = movers(s1, False)
    end = [floor, F["받침"], *posts2d(), front(m1["원판"]), *seen(s1), F["원판 고리"], F["도르래"], F["도르래 고리"], front(m1["발판"]), ledge2d(s1), F["발판 고리"], front(m1["줄 고리"]), front(m1["핀 고리"]), rope2d(s1, 0.9)]
    stack = lambda n, z0, z1, base: [("뒤판", K.BOARD_T, "board"), (base, z0 - GAP, "old"), ("", GAP, "gap"), (n, z1 - z0, "new"), ("", GAP, "gap"), ("트인 고리", CLIP_T, "ring")]   # noqa: E731
    steps = [
        dict(cap=T[0], old=[floor]),
        dict(cap=T[1], new=[F["원판"]] + cn, old=[]),
        dict(cap=T[2], new=[F["받침"].difference(circ(R_D, O)), *posts2d(), F["원판 고리"]], old=[F["원판"]] + cn),
        dict(cap=T[3], new=[], old=o1, sk=pg),
        dict(cap=T[4], new=[F["도르래"], F["도르래 고리"]], old=o1, sk_old=pg, stack_title=f"{H_C} {ttl}", stack=stack("도르래", P0, P1, "받침"), rod=False),
        dict(cap=T[5], new=[F["발판"], ledge2d(s), F["발판 고리"]], old=o2, sk_old=pg, stack_title=f"{H_Q} {ttl}", stack=stack("발판", B0, B1, "받침"), rod=False),
        dict(cap=T[6], new=[F["줄 고리"], F["핀 고리"]], old=o3, sk_old=pg),
        dict(cap=T[7], new=[rp], old=o4, sk_old=pg),
        dict(cap=T[8], old=end, sk_old=pg, spin=[(O[0], O[1], 46.0, 200.0, 250.0)], arrows=[(s1["pedal"][0], s1["pedal"][1] + 28, s1["pedal"][0], s1["pedal"][1] + 11)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=340,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 있는 것(맨 아래 띠는 바닥판), 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, s = GUIDE["steps"], kin(PH_ASM)
    st, mv = statics(), movers(s)
    pr = lambda n, m: dict(kind="print", file=f"159-{n}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-26, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[dict(kind="buy", label="100원 동전", solid=mv[f"동전 {i + 1}"]) for i in range(N_COIN)] + [pr("disk", mv["원판"])]),
        dict(text=T[2], add=[pr("base", st["받침"]), pr("clip", st["원판 고리"])]),
        dict(text=T[3], add=[dict(kind="skewer", len=SK_PEG, at=h, solid=st[f"{h} 꼬치"]) for h in H_PEG]),
        dict(text=T[4], add=[pr("pulley", mv["도르래"]), pr("clip", st["도르래 고리"])]),
        dict(text=T[5], add=[pr("treadle", mv["발판"]), pr("clip", st["발판 고리"])]),
        dict(text=T[6], add=[pr("eye", mv["줄 고리"]), pr("clip", mv["핀 고리"])]),
        dict(text=T[7], add=[dict(kind="buy", label=f"끈 {rope_cut_cm()} cm", solid=mv["끈"] + mv["고리 쪽 매듭"] + mv["발판 쪽 매듭"])]),
        dict(text=T[8], add=[]),
    ])
