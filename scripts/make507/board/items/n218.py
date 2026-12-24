import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
import tempfile
import time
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

NO = 218
NAME = "걸쇠와 홈 바퀴"
MODEL = "m218"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k217.ts K217. 원본도 217 과 한 기계라 뼈대는 n217 과 같고, 218 은 걸쇠와 홈 바퀴가 보이게 앞 받침의 창과 손잡이를 바꿈) ═════════════════
S = 56.0                                           # mm / 단위(다른 번호는 50)
KC = K.hole("K8")                                  # 캠 축
H = (KC[0] - 0.734 * S, KC[1] + 0.484 * S)         # 홈 바퀴 축(원본과 같은 벡터)
L = 0.685 * S                                      # 지레 팔
RF, CAM_R = 0.55 * S, 1.38 * S                     # 홈 바퀴, 캠 원판
NN = 12                                            # 홈 수(원본 8)
PITCH = 360.0 / NN
L_E, L_D = -122.0, -56.6                            # 지레 각: e(가장 먼 끝), D(가장 가까운 끝). 원본 -137, -45(가운데 C 는 -90)
GO_F, GO_B = (0.16, 0.016, 10.0, 0.40), (0.26, 0.012, 24.0, 0.30) # 지레가 돌아설 때의 빠르기(캠 1도에 몇 도)와 빨라지는 정도: 앞으로, 뒤로. 천천히 떠나야 홈이 덜 가팔라 안 잠김

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
C0, CF, C1 = 1.8, 5.1, 7.8                         # 캠 뒷면, 홈 바닥, 앞면
LUG1 = 10.8                                        # 돌기 앞면
ST0 = 5.4                                          # 스터드 꼬치 뒤끝
V0, V1, VS = 8.2, 12.7, 16.3                       # 지레 뒷면, 앞면, 가운데 대롱 앞 끝
G0, G1 = 14.7, 18.1                                # 걸쇠
KN0 = 8.4                                          # 걸쇠 핀 뒤끝
F0, F1 = 13.6, 20.6                                # 홈 바퀴
B0 = 13.3                                          # 앞 받침판의 뒤로 솟은 굵은 통
P0, P1 = 20.9, 29.1                                # 앞 받침판
CAV = 16.6                                         # 굵은 통 속 빈 자리의 앞 끝
SK0 = 12.4                                         # 움직이는 부품을 두른 울타리의 뒤끝(캠 앞면과 사이가 4.6: 손가락이 못 들어감)
Q0, Q1 = 29.9, 34.4                                # 손잡이 원판(캠 축 꼬치가 밀려도 뒷면이 앞 받침에 닿아 캠이 뒤로 더 못 감)
HX0, HX1 = 29.7, 43.2                              # 캠 굴대의 팔각 자리
QH = 43.6                                          # 손잡이 원판 가운데 통 앞 끝
CQX, CQZ, SK_CQ = 6.4, 37.4, 25                    # 가로 꼬치(원판 앞면 바로 위에서 손잡이 원판을 굴대에 거는 빗장): 축에서 비켜난 거리(굴대의 팔각 면보다 밖, 통의 팔각 면보다 안: 구멍 꼭대기에서 얇은 살이 안 남음), 높이, 길이
Z_TIP = 58.0
SK_K, SK_H, SK_A, SK_P = 35, 20, 15, 30
SK_BACK = -8.0
KZ1, HZ0, HZ1, PZ1 = SK_BACK + SK_K, P1 - SK_H, P1, SK_BACK + SK_P      # 바퀴 축은 책상에 닿을 때까지 밀어 앞면과 나란히
KB1 = KZ1 + 0.2                                    # 캠 굴대 속 구멍의 끝(그 앞은 뾰족한 천장): 캠이 뒤로 밀리면 이 꼬치의 끝이 받침

# ═════════════════ 치수 ═════════════════
SKR = K.SKEWER_D / 2
CLR = 0.35                                         # 스터드와 하트 홈의 한쪽 틈
GH = SKR + CLR                                     # 하트 홈 반폭
HUB_R, HUB_C = 6.85, 0.2                            # 캠 굴대(손바닥으로 원판 테를 50 뉴턴으로 눌러도 견디게 217 의 5.7 보다 굵음), 앞 받침판 구멍과의 틈
HEX_C = 0.12
CR, HAN_R, HUB_Q, DISC_R = 29.5, 6.0, 11.9, 36.0    # 손잡이 자리, 손잡이 통, 손잡이 원판 가운데 통, 손잡이 원판
SLV_R = 5.2                                        # 지레 가운데 대롱
BOSS_R, BOSS_C, CAV_R = 17.0, 0.25, 5.65           # 홈 바퀴가 도는 굵은 통, 틈, 속 빈 자리
R_E, A_E = 37.2, 73.9                              # 걸쇠 눈 핀(원본 35.84)
R_N, A_N = 36.0, 117.0                             # 걸쇠 뒤로 나온 핀(원본 39.2, 97도)
A_H = 122.9                                        # 걸쇠 이
HCLR = 0.68                                        # 걸쇠 이와 바퀴 홈의 한쪽 틈(이와 바퀴가 저마다 0.3 굵어도 남게)
KN_R, LUG_W = 2.5, 6.0                             # 걸쇠 핀 반지름, 돌기의 폭
HK_W, R_TIP, R_BOT = 2.15, 27.2, 27.1              # 걸쇠 이 반폭, 끝, 바퀴 홈 바닥
FLARE, RAMP, EDGE = 1.2, 6.0, 0.2                           # 바퀴 홈 어귀: 걸쇠가 떨어져 들어오는 쪽 비탈의 깊이와 길이, 반대쪽 모서리를 죽인 양
BAND = (0.575 * S, 0.665 * S)                      # 걸쇠 팔
EYE_R, PIN_R, PIN_C = 6.0, 3.2, 0.15
EAR_OUT, EAR_W, EAR_T, CONE = 2.0, 4.2, 1.4, 50.0
KAP_IN = 46.0                                      # 걸쇠를 끼우는 각(바퀴가 없을 때 안쪽으로 젖힘)
K_STOP = -16.0                                     # 걸쇠가 더 못 들리게 막는 각
U_ON, U_TOP, U_HOLD, U_LOW, U_OFF, K_TOP, K_LOW = 342.0, 368.0, 394.0, 412.0, 418.0, -11.0, -8.3 # 돌기가 걸쇠를 들어 올리고 내려놓는 캠 각
FEET = ("B8", "B12", "T6", "T10")
ARM_W, ARM_R = 14.0, 20.0                          # 앞 받침 팔의 폭: 왼쪽과 가운데, 오른쪽

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
RHO = 1.24e-3
G9 = 9.81e-3                                       # 그램 -> 뉴턴
TIP = 60.0


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def rot(p, a, c=(0.0, 0.0)):
    co, si, x, y = math.cos(a * DEG), math.sin(a * DEG), p[0] - c[0], p[1] - c[1]
    return c[0] + co * x - si * y, c[1] + si * x + co * y


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(SKR, z0, z1, x, y, 32)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def up_(m, z):
    return m.translate((0.0, 0.0, float(z)))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _bis(f, lo, hi, n=16):
    """f(lo) 거짓, f(hi) 참일 때 바뀌는 자리"""
    for _ in range(n):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if f(m) else (m, hi)
    return (lo + hi) / 2


# ═════════════════ 하트 홈(kit/k217.ts groovePoint217 과 같은 식) ═════════════════
@lru_cache(None)
def _law(a, b, q, z, total=L_D - L_E, half=180.0):
    """반 바퀴 동안 total 도를 가는 법칙: 빠르기 a 에서 시작해 간 만큼 빨라지다가(a e^(b u)) u1 부터 고른 빠르기 sm, 마지막 q 도 동안 고르게 느려져 z. (u1, 그때까지 간 각, sm)"""
    def go(sm):
        u1 = math.log(sm / a) / b
        return u1, (sm - a) / b, (sm - a) / b + sm * (half - q - u1) + (sm + z) / 2 * q
    sm = _bis(lambda t: go(t)[2] > total, a * 1.0001, 1.5, 50)
    return go(sm)[0], go(sm)[1], sm


def _run(u, a, b, q, z):
    u1, d1, sm = _law(a, b, q, z)
    if u < u1:
        return a * (math.exp(b * u) - 1) / b, a * math.exp(b * u)
    e = max(u - (180.0 - q), 0.0)
    return d1 + sm * (u - u1) - (sm - z) * e * e / (2 * q), sm - (sm - z) * e / q


def lam(u):
    """캠 각 u(0 = e, 180 = D) -> 지레 각(도). 돌아설 때만 천천히 떠나고 나머지는 고른 빠르기(원본은 구간마다 고른 빠르기)"""
    u %= 360.0
    return L_E + _run(u, *GO_F)[0] if u < 180 else L_D - _run(u - 180, *GO_B)[0]


def slope(u):
    u %= 360.0
    return _run(u, *GO_F)[1] if u < 180 else -_run(u - 180, *GO_B)[1]


def to_cam(p, u):
    """뒤판 자리 -> 캠 자기 자리(캠은 시계 방향으로 돎, 돌린 각 90 - u)"""
    return rot((p[0] - KC[0], p[1] - KC[1]), u - 90.0)


def groove_pt(u):
    return to_cam(pol(L, lam(u), H), u)


@lru_cache(None)
def groove_line():
    return LineString([groove_pt(float(u)) for u in np.concatenate([np.arange(0.0, 360.0, 0.5), [0.0]])])


@lru_cache(None)
def groove():
    return groove_line().buffer(GH, 48)


# ═════════════════ 걸쇠와 홈 바퀴의 평면 모양(지레 자리: 원점 = 바퀴 축, 지레 각 -90 일 때) ═════════════════
E_, N_, HQ = pol(R_E, A_E), pol(R_N, A_N), pol((RF + R_TIP) / 2, A_H)
_v = (HQ[0] - E_[0], HQ[1] - E_[1])
AX = math.degrees(math.atan2(_v[0], -_v[1]))       # 걸쇠가 닫힐 때 이가 움직이는 쪽. 이와 바퀴 홈의 벽이 이 쪽과 나란해서 미는 힘이 걸쇠를 들지도 누르지도 않음


def _strip(hw, r0, r1):
    g = affinity.translate(affinity.rotate(box(-60, -hw, 60, hw), AX, origin=(0, 0)), *HQ)
    g = g.intersection(circ(r1, n=128)).difference(circ(r0, n=128))
    return min(getattr(g, "geoms", [g]), key=lambda q: q.distance(Point(*HQ)))


@lru_cache(None)
def hook_plan():
    return _strip(HK_W, R_TIP, BAND[0] + 1.0)


@lru_cache(None)
def notch_plan():
    """바퀴 홈 하나(걸쇠가 들어오는 쪽 어귀는 얕은 비탈)"""
    g, w = _strip(HK_W + HCLR, R_BOT, RF + 3.0), HK_W + HCLR
    q = Polygon([(-4.0, -w - EDGE), (-4.0, w + RAMP), (0.0, w + RAMP), (FLARE, w), (FLARE, -w), (EDGE, -w), (0.0, -w - EDGE)])      # 가로 = 안쪽. 걸쇠가 들어오는 쪽(시계 방향 쪽)은 길고 얕은 비탈
    c = HQ
    d = _bis(lambda t: math.hypot(c[0] - t * math.cos(AX * DEG), c[1] - t * math.sin(AX * DEG)) > RF - 0.05, 0.0, 6.0)
    return unary_union([g, affinity.translate(affinity.rotate(q, AX, origin=(0, 0)), c[0] - d * math.cos(AX * DEG), c[1] - d * math.sin(AX * DEG))])


@lru_cache(None)
def wheel_plan():
    n = notch_plan()
    return circ(RF, n=128).difference(unary_union([affinity.rotate(n, k * PITCH, origin=(0, 0)) for k in range(NN)] + [circ(BOSS_R + BOSS_C, n=96)]))


def ear_dir():
    return A_E + KAP_IN                               # 지레 자리에서 귀가 나온 쪽(그 각까지 안으로 젖혀야 걸쇠가 지남)


def _ear(grow=0.0):
    return box(0.0, -EAR_W / 2 - grow, PIN_R + EAR_OUT + grow, EAR_W / 2 + grow)


@lru_cache(None)
def catch_plan():
    a1 = A_H + 6.0
    band = circ(BAND[1], n=128).difference(circ(BAND[0], n=128)).intersection(Polygon([(0, 0)] + [pol(80, a) for a in np.linspace(A_E, a1, 24)]))
    g = unary_union([band, circ(EYE_R, E_), hook_plan(), circ(KN_R + 0.9, N_), LineString([pol(sum(BAND) / 2, A_E + 2), E_]).buffer(EYE_R - 0.6)])
    bump = affinity.translate(affinity.rotate(LineString([(0, 0), (PIN_R + EAR_OUT + 0.3, 0)]).buffer(BUMP_W), A_E, origin=(0, 0)), *E_)      # 열쇠 홈 둘레 살(바깥쪽)
    g = unary_union([g, bump]).buffer(0.8).buffer(-1.6).buffer(0.8).difference(unary_union([affinity.rotate(circ(RF + 0.45, n=128), -k, origin=E_) for k in np.linspace(K_STOP, 0.0, 9)]))      # 걸쇠가 어떻게 들려도 이 말고는 홈 바퀴 테에 안 닿게
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area).union(hook_plan()).simplify(0.004)


@lru_cache(None)
def catch_key():
    return affinity.translate(circ(PIN_R + PIN_C).union(affinity.rotate(_ear(0.3), A_E, origin=(0, 0))), *E_)


STOP_T = 5.5
BUMP_W = EAR_W / 2 + 0.3 + 2.1                     # 걸쇠 눈의 열쇠 홈 둘레 살의 반폭


@lru_cache(None)
def stop_block():
    """걸쇠가 K_STOP 보다 더 들리지 못하게 눈 둘레 살을 막는 턱(지레 자리)"""
    return affinity.translate(affinity.rotate(box(4.4, -BUMP_W - STOP_T, 9.8, -BUMP_W), A_E + K_STOP, origin=(0, 0)), *E_)


@lru_cache(None)
def lever_plan():
    low = [(0.0, -L), (-0.07 * S, -0.36 * S), (0.0, 0.0)]
    top = [(0.0, 0.0), (15.0, 19.0), E_]                 # 걸쇠를 끼울 때 뒤로 나온 핀이 지나가게 오른쪽으로 비킴
    g = unary_union([LineString(low).buffer(5.4), Polygon([(-6.3, -L + 9.0), (6.3, -L + 9.0), (5.4, -4.0), (-8.4, -4.0), (-10.3, -0.36 * S)]), LineString(top).buffer(5.0), circ(7.4), circ(5.3, (0.0, -L)), circ(5.4, E_), stop_block()])
    return g.buffer(3.0).buffer(-3.0)


# ═════════════════ 돌기: 걸쇠 핀이 지나갈 길의 안쪽을 채운 모양 ═════════════════
def _sm(x):
    return x * x * x * (10 - 15 * x + 6 * x * x)


def lift_plan(uu):
    if uu <= U_ON or uu >= U_OFF:
        return 0.0
    if uu < U_TOP:
        return K_TOP * _sm((uu - U_ON) / (U_TOP - U_ON))
    if uu <= U_LOW:
        return K_TOP + (K_LOW - K_TOP) * _sm(max(uu - U_HOLD, 0.0) / (U_LOW - U_HOLD))
    return K_LOW * (1 - _sm((uu - U_LOW) / (U_OFF - U_LOW)))


def catch_pt(q, k, l):
    """걸쇠의 점 q(지레 자리)가 걸쇠 각 k, 지레 각 l 일 때 뒤판에서의 자리"""
    p = rot(rot(q, k, E_), l + 90.0)
    return H[0] + p[0], H[1] + p[1]


@lru_cache(None)
def lug_plan():
    us = np.arange(U_ON - 4.0, U_OFF + 4.01, 0.25)
    pts = [to_cam(catch_pt(N_, lift_plan(float(u)), lam(u)), u) for u in us]
    inn = [(p[0] * (1 - LUG_W / math.hypot(*p)), p[1] * (1 - LUG_W / math.hypot(*p))) for p in pts]
    g = Polygon(pts + inn[::-1]).buffer(0).difference(LineString(pts).buffer(KN_R, 32))
    g = max(getattr(g, "geoms", [g]), key=lambda q: q.area).buffer(-1.0).buffer(1.0)
    return g.intersection(circ(CAM_R - 0.5, n=128)).difference(groove_line().buffer(GH + 0.6)).simplify(0.005)


# ═════════════════ 한 바퀴의 움직임: 실제 윤곽을 맞대어 풂 ═════════════════
class Sim:
    """걸쇠는 제 무게로 안쪽 끝까지 내려가고, 바퀴 홈 벽·바퀴 테·돌기가 막음. 바퀴는 걸쇠 이가 밀 때만 돎. fat = 윤곽마다 부풀린 양"""

    def __init__(s, fat=(0.0, 0.0)):
        fh, fw = fat                                       # 걸쇠(이와 핀)와 바퀴(그리고 돌기)를 부풀린 양
        a0, a1 = A_H - 27.0, A_H + 27.0
        q = circ(RF + fw, n=128).intersection(Polygon([(0, 0)] + [pol(60, a) for a in np.linspace(a0, a1, 12)])).difference(circ(20.0))
        n = notch_plan().buffer(-fw) if fw else notch_plan()
        s.F = q.difference(unary_union([affinity.rotate(n, k * PITCH, origin=(0, 0)) for k in (-1, 0, 1)])).simplify(0.002)
        s.hook = shapely.get_coordinates((hook_plan().buffer(fh) if fh else hook_plan()).simplify(0.002))
        s.lug = lug_plan().buffer(fw) if fw else lug_plan()
        shapely.prepare(s.F)
        shapely.prepare(s.lug)
        s.rk, s.Phi, s.k, s.eng, s.l = KN_R + fh, 0.0, 0.0, True, lam(180.0)

    def bad(s, k, l, Phi):
        """걸쇠 이가 바퀴에 파고드나"""
        a = (l + 90.0 - Phi + PITCH / 2) % PITCH - PITCH / 2
        c1, s1, c2, s2 = math.cos(k * DEG), math.sin(k * DEG), math.cos(a * DEG), math.sin(a * DEG)
        d = s.hook - E_
        p = np.stack([c1 * d[:, 0] - s1 * d[:, 1] + E_[0], s1 * d[:, 0] + c1 * d[:, 1] + E_[1]], 1)
        return s.F.intersects(Polygon(np.stack([c2 * p[:, 0] - s2 * p[:, 1], s2 * p[:, 0] + c2 * p[:, 1]], 1)))

    def lug_k(s, u, l):
        """돌기가 막는 걸쇠 각"""
        f = lambda k: s.lug.distance(Point(*to_cam(catch_pt(N_, k, l), u))) < s.rk   # noqa: E731
        if not f(0.0):
            return 0.0
        k = 0.0
        while f(k) and k > -45.0:
            k -= 0.5
        return k + _bis(lambda t: f(k + t), 0.0, 0.5, 9) - 0.002

    def step(s, u, kf=0.0):
        """캠 각 u 로 한 걸음. kf = 걸쇠가 그 사이 떨어질 수 있는 데까지의 각(천천히 돌리면 끝까지 = 0)"""
        l0, k0 = s.l, s.k
        l = s.l = follow(u, s.l)                          # 스터드는 홈 벽에 밀릴 때만 움직임(홈 틈만큼 뒤처짐)
        kl = min(s.lug_k(u, l), kf)
        kr = kl
        if s.bad(kl, l, s.Phi):
            k = kl
            while s.bad(k, l, s.Phi) and k > -14.0:
                k -= 0.4
            kr = k + _bis(lambda t: s.bad(k + t, l, s.Phi), 0.0, 0.4, 9) - 0.002
            if k0 > K_EDGE and kr < min(k0, kl) - 0.3:                                  # 이가 어귀 비탈보다 깊이 박혀 홈의 곧은 벽에 걸림: 걸쇠가 들리는 대신 바퀴가 밀려 돎
                kt, best = min(k0, kl) - 0.05, None                      # 홈 바닥에 닿아 있던 이는 그만큼 띄워 벽만 봄
                for sg in (-1, 1) if k0 > K_DEEP else (1,):      # 비탈 쪽(-1)은 깊이 박혔을 때만
                    d = 0.0
                    while d < 4.0 and s.bad(kt, l, s.Phi + sg * d):
                        d += 0.1
                    if d < 4.0:
                        d = _bis(lambda t: not s.bad(kt, l, s.Phi + sg * t), max(d - 0.1, 0.0), d, 8) + 0.002
                        best = min(best or (9.0, 0), (d, sg))
                if best:
                    s.Phi += best[0] * best[1]
                    kr = kl if not s.bad(kl, l, s.Phi) else kt + _bis(lambda t: s.bad(kt + t, l, s.Phi), 0.0, max(kl - kt, 1e-6), 10) * 0.999
        s.k, s.eng = kr, kr > K_FREE
        return dict(u=u, l=l, k=kr, Phi=s.Phi, lug=kl)


def follow(u, l):
    """캠 각 u 에서 지레 각: 스터드가 홈 안(가운데 줄에서 CLR 안)이면 그대로, 아니면 홈 벽까지 밀림"""
    ok = lambda a: groove_line().distance(Point(*to_cam(pol(L, a, H), u))) <= CLR   # noqa: E731
    if ok(l):
        return l
    a = lam(u)
    return a + (l - a) * _bis(lambda t: not ok(a + (l - a) * t), 0.0, 1.0, 14) * 0.9999


def _tip_r(k):
    return affinity.rotate(hook_plan(), k, origin=E_).distance(Point(0, 0))


K_FREE = -_bis(lambda k: _tip_r(-k) > RF - 0.02, 0.0, 14.0, 20)      # 이 끝이 바퀴 테 밖으로 나오는 걸쇠 각


K_EDGE = -_bis(lambda k: _tip_r(-k) > RF - EDGE - 0.1, 0.0, 14.0, 20)     # 이 끝이 반대쪽 모서리에 걸리는 걸쇠 각
K_DEEP = -_bis(lambda k: _tip_r(-k) > RF - FLARE - 0.1, 0.0, 14.0, 20)      # 이 끝이 어귀 비탈 밑까지 들어간 걸쇠 각


@lru_cache(None)
def track(fat=(0.0, 0.0), dr=1, turns=2.25, du=0.5):
    """D 에서 시작해 여러 바퀴: 자세 목록. dr = -1 은 거꾸로"""
    if fat == (0.0, 0.0) and turns == 2.25 and du == 0.5 and os.environ.get("MM507_TRACK218"):      # 나눠 맡은 셈: 부른 쪽이 이미 푼 같은 자세를 받음
        with open(os.environ["MM507_TRACK218"], "rb") as f:
            return pickle.load(f)[dr]
    m, out = Sim(fat), []
    for i in range(int(round(turns * 360 / du)) + 1):
        U = 180.0 + dr * i * du
        t = m.step(U % 360.0)
        t["U"] = U
        out.append(t)
    return out


# ═════════════════ 부품(앞뒤는 조립 자리) ═════════════════
TURN_R, FIT_R = K.TURN_D / 2, K.FIT_D / 2
SINK = 0.7                                         # 걸쇠 눈 앞쪽을 귀의 비탈과 나란히 판 깊이
EAR_Z = G1 + 0.2 - SINK
EAR_TOP = EAR_Z + EAR_OUT * math.tan(CONE * DEG) + EAR_T
STUD_IN, STUD_TOP = ST0 + SK_A + 0.05, 21.4        # 스터드 꼬치가 닿는 턱, 그 통의 앞 끝
PAD1 = 13.3                                        # 홈 바퀴를 받치는 지레의 돋을
FOOT_R, SHO_R = 8.0, 8.0 # 발, 캠 굴대의 턱(앞 받침을 뒤로 눌러도 여기가 받침)


def cross_hole(r, half=20.0):
    """가로 꼬치 구멍(세로 방향으로 뻗음): 위는 서포트 없이 뽑히게 45도로 뾰족"""
    g = unary_union([circ(r), Polygon([(-r * math.sqrt(0.5), r * math.sqrt(0.5)), (r * math.sqrt(0.5), r * math.sqrt(0.5)), (0.0, r * math.sqrt(2.0))])])
    return K.prism(g, -half, half).rotate((90.0, 0.0, 0.0)).translate((-CQX, 0.0, CQZ))


def octagon(r):
    return Polygon([pol(r, 45 * k + 22.5) for k in range(8)])


@lru_cache(None)
def cam_local():
    """캠: 뒷면이 납작. 하트 홈, 돌기, 굴대(앞 끝은 팔각)"""
    m = K.prism(circ(CAM_R, n=180), C0, CF + 0.001) + K.prism(circ(CAM_R, n=180).difference(groove()), CF, C1)
    m = m + K.prism(lug_plan(), C1 - 0.01, LUG1) + _cyl(SHO_R, C1 - 0.01, P0 - 0.3) + _cyl(HUB_R + 0.01, C1 - 0.01, HX0) + K.prism(octagon(HUB_R), HX0 - 0.01, HX1)
    return m - _cyl(TURN_R, C0 - 1, KB1, n=48) - _cone(TURN_R, 0.0, KB1 - 0.001, KB1 + TURN_R, n=48) - cross_hole(SKR + 0.2)


@lru_cache(None)
def plate_plan():
    a, b, c, d = (K.hole(h) for h in FEET)
    ml, mr = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), ((c[0] + d[0]) / 2, (c[1] + d[1]) / 2)
    g = unary_union([LineString([a, b]).buffer(FOOT_R), LineString([c, d]).buffer(FOOT_R), LineString([ml, H]).buffer(ARM_W / 2), LineString([H, KC]).buffer(ARM_W / 2), LineString([KC, mr]).buffer(ARM_R / 2), circ(BOSS_R, H), circ(KRIM, KC), LineString([a, b]).buffer(FOOT_R).union(circ(LEFT_R, (-68.0, H[1]))).convex_hull, Polygon([pol(34.5, 8.0, H), pol(31.0, -5.0, H), pol(30.0, -62.0, H), pol(KRIM, -110.0, KC), pol(KRIM, 60.0, KC), pol(44.0, 18.0, H)])])      # 캠 굴대 구멍 둘레는 원판에 가려진 자리
    g = unary_union([g.buffer(5.0).buffer(-5.0), cover_plan().buffer(SK_OUT + 0.25)]).buffer(3.0).buffer(-3.0)
    return g.difference(windows())


SK1 = 4.0                                          # 울타리가 캠 원판 바깥으로 나간 데의 뒤끝(뒤판과 사이가 4: 캠 옆으로 돌아 들어가지 못함)
SK_OUT = 3.8                                       # 울타리의 바깥 면(안쪽 면은 0.4: 벽 3.4)
LEFT_R = 34.0                                      # 왼쪽 발과 덮개를 잇는 넓은 살
KRIM = 18.0                                        # 앞 받침의 캠 굴대 구멍 둘레
POCK = ((-133.0, -46.0, STUD_TOP + 0.5), (30.0, 118.0, EAR_TOP + 0.5))      # 지레 핀 통과 귀가 지나는 자리의 얕은 파임(각의 두 끝, 깊이)
SLOT_W, RIB, TIE, SPOKE = 6.6, 2.8, 3.6, 8.0         # 보는 창의 폭(눌린 가는 손가락 7.5 mm 도 못 들어감), 창 줄 사이의 둥근 살, 그 살을 잡아 주는 짧은 살, 그 바깥 줄의 굵은 살
ROW = (29.7, 39.1, 48.5, 29.1, 38.5)                # 창 줄의 가운데 반지름. 위쪽 셋: 홈에 걸린 이와 바퀴 테, 들린 이와 걸쇠 팔, 지레의 귀와 돌기. 나머지 둘: 바퀴 테, 지레 핀 통
WINS = ((0, 40.0, 163.0, (56.0,), TIE), (1, 38.0, 160.0, (56.0, 80.0, 120.0, 146.0), TIE), (2, 36.0, 106.0, (56.0, 80.0), SPOKE),
        (3, -6.0, 32.0, (13.0,), TIE), (3, 171.0, 305.0, (194.0, 218.0, 245.0, 275.0), TIE), (4, 232.0, 308.0, (257.0, 283.0), TIE))      # (줄, 각의 두 끝, 살의 각, 살의 폭): 걸쇠 이가 지나는 안쪽 줄(86~161도)에는 살을 두지 않고, 가운데 줄의 살은 들린 이가 지나는 데를 비킴


@lru_cache(None)
def windows():
    """앞 받침의 보는 창 전부(뒤판 자리). 울타리 뿌리는 파내지 않음"""
    out = []
    for i, a, b, ties, tw in WINS:
        g = LineString([pol(ROW[i], t, H) for t in np.linspace(a, b, 90)]).buffer(SLOT_W / 2, 24, cap_style="flat")
        g = g.difference(unary_union([LineString([pol(ROW[i] - 6.0, t, H), pol(ROW[i] + 6.0, t, H)]).buffer(tw / 2) for t in ties]))
        out.append(g.intersection(cover_plan().buffer(-0.2)).buffer(-1.0).buffer(1.0))
    out = unary_union(out)
    return unary_union([q for q in out.geoms if q.area > 12.0])


def tie_gaps():
    """안쪽 둥근 살이 짧은 살 사이에 걸친 길이의 최댓값(mm)"""
    return max((ROW[0] + ROW[1]) / 2 * (y - x) * DEG for i, a, b, t, _ in WINS if i in (1, 4) for x, y in zip((a, *t), (*t, b)))


@lru_cache(None)
def cover_plan():
    """홈 바퀴·지레·걸쇠가 지나는 자리를 모두 덮는 판: 손가락이 그 사이로 못 들어가게"""
    g = [circ(RF + 1.2, n=96)]
    for l in np.linspace(L_E - 1.0, L_D + 1.0, 22):
        g += [affinity.rotate(lever_plan(), l + 90.0, origin=(0, 0)).buffer(1.2)] + [affinity.rotate(affinity.rotate(catch_plan(), k, origin=E_), l + 90.0, origin=(0, 0)) for k in (0.0, -5.0, -10.0, K_STOP)]
    return affinity.translate(unary_union([q.buffer(1.2) for q in g]).buffer(4.0).buffer(-4.0).simplify(0.03), *H)


@lru_cache(None)
def plate_asm():
    """앞 받침: 앞면이 납작. 뒤로 발 넷, 홈 바퀴가 도는 굵은 통, 움직이는 부품을 두른 울타리"""
    m = K.prism(plate_plan(), P0, P1) + _cyl(BOSS_R, B0, P0 + 0.01, *H, 96)
    for h in FEET:
        m = m + _cyl(FOOT_R, 0.0, P0 + 0.01, *K.hole(h))
    c = cover_plan()
    m = m + K.prism(c.buffer(SK_OUT).difference(c.buffer(0.4)), SK0, P0 + 0.5)
    m = m - _cyl(CAV_R, B0 - 1, CAV, *H) - _cyl(FIT_R, B0 - 1, P1 + 1, *H, 32) - _cyl(HUB_R + HUB_C, P0 - 1, P1 + 1, *KC)
    m = m + K.prism(c.buffer(SK_OUT).difference(c.buffer(0.4)).difference(circ(CAM_R + 1.5, KC, 180)), SK1, P0 + 0.5)
    for h in FEET:
        m = m - _cyl(FIT_R, -1, P1 + 1, *K.hole(h), 32)
    for a0, a1, z in POCK:
        m = m - K.prism(Polygon([H] + [pol(90.0, a, H) for a in np.linspace(a0, a1, 40)]).difference(circ(RF + 0.7, H, 96)).intersection(c.buffer(0.4)), P0 - 0.5, z)      # 울타리 뿌리는 파내지 않음
    return m


@lru_cache(None)
def lever_local():
    """지레(원점 = 홈 바퀴 축, 지레 각 -90 자리): 뒷면이 납작"""
    m = K.prism(lever_plan(), V0, V1) + _cyl(SLV_R, V1 - 0.01, VS) + _cyl(5.3, V1 - 0.01, STUD_TOP, 0.0, -L) + _cyl(5.3, V1 - 0.01, G0 - 0.2, *E_)
    m = m + K.prism(lever_plan().intersection(circ(23.0).difference(circ(BOSS_R + 1.0))), V1 - 0.01, PAD1) + K.prism(stop_block(), V1 - 0.01, G1 - 0.5)
    m = m + _cyl(PIN_R, V1 - 0.01, EAR_TOP, *E_)
    tn = math.tan(CONE * DEG)
    zb = EAR_Z - 0.4 * tn
    r = PIN_R - 0.4
    tab = K.prism(_ear(), EAR_Z - 1.0, EAR_TOP + 1.0) ^ _cone(r, r + (EAR_TOP - zb) / tn, zb, EAR_TOP)
    m = m + _place(tab, ear_dir(), *E_)
    m = m - _cyl(TURN_R, V0 - 1, VS + 1, n=48) - _cyl(FIT_R, V0 - 1, STUD_IN, 0.0, -L, 32)
    return m - _cone(FIT_R, FIT_R - 1.0, STUD_IN - 0.001, STUD_IN + 1.0, 0.0, -L, 32) - _cyl(FIT_R - 1.0, STUD_IN + 0.99, STUD_TOP + 1, 0.0, -L, 32)


@lru_cache(None)
def catch_local():
    """걸쇠(지레 자리, 걸쇠 각 0): 앞면이 납작, 뒤로 핀"""
    tn = math.tan(CONE * DEG)
    sink = _place(_cone(PIN_R - 0.4, PIN_R + (SINK + 0.4) / tn, G1 - SINK - 0.4 * tn, G1 + 0.4, 0.0, 0.0, 96), 1.0, *E_)      # 귀 밑의 비탈(CONE)보다 0.2 mm 뒤로 나란히
    return K.prism(catch_plan().difference(catch_key()), G0, G1) - sink + _cyl(KN_R, KN0, G0 + 0.01, *N_)


@lru_cache(None)
def mark_plan(k=0):
    """홈 바퀴 앞면의 눈금(홈과 홈 사이). 0번은 굵은 세모"""
    g = Polygon([(21.3, -2.6), (21.3, 2.6), (27.4, 0.0)]) if k == 0 else box(23.0, -0.5, 27.4, 0.5)
    return affinity.rotate(g, A_H + PITCH * (k + 0.5), origin=(0, 0))


@lru_cache(None)
def wheel_local():
    return K.prism(wheel_plan(), F0, F1) - K.prism(unary_union([mark_plan(k) for k in range(NN)]), F1 - 0.6, F1 + 1.0)


@lru_cache(None)
def crank_local():
    """손잡이 원판: 뒷면이 납작, 손잡이는 +x 쪽. 둥근 원판이라 손가락과 받침 사이로 닫혀 오는 모서리가 없음. 가로 꼬치는 원판 앞면 바로 위에서 가운데 통을 지남"""
    m = K.prism(circ(DISC_R, n=128), Q0, Q1) + _cyl(HUB_Q, Q1 - 0.01, QH) + _cyl(HAN_R, Q1 - 0.01, Z_TIP, CR, 0.0)
    return m - K.prism(octagon(HUB_R + HEX_C / math.cos(22.5 * DEG)), Q0 - 1, QH + 1) - cross_hole(FIT_R)


# ═════════════════ 자세와 이름 ═════════════════
CAM, LEV, CAT, WH, PL, CK = "캠", "지레", "걸쇠", "홈 바퀴", "앞 받침", "손잡이 원판"
ST, HX, CQ, KX = "지레 핀 꼬치", "바퀴 축 꼬치", "가로 꼬치", "캠 축 꼬치"
FT = {h: f"발 꼬치 {h}" for h in FEET}
FIXED = (PL, HX, KX, "뒤판", "바닥판") + tuple(FT.values())


@lru_cache(None)
def statics():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in ("K8",) + FEET:
        b = b - _cyl(FIT_R, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    d = {PL: plate_asm(), HX: _sk(*H, HZ0, HZ1), KX: _sk(*KC, SK_BACK, KZ1)}
    for h, n in FT.items():
        d[n] = _sk(*K.hole(h), SK_BACK, PZ1)
    d["뒤판"] = b
    d["바닥판"] = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))
    return d


def catch_at(k, l):
    return _place(_place(catch_local().translate((-E_[0], -E_[1], 0.0)), k, *E_), l + 90.0, *H)


def movers(t):
    a, l = 90.0 - t["u"], t["l"]
    return {CAM: _place(cam_local(), a, *KC), LEV: _place(lever_local(), l + 90.0, *H), CAT: catch_at(t["k"], l), WH: _place(wheel_local(), t["Phi"], *H),
            CK: _place(crank_local(), a, *KC), ST: _sk(*pol(L, l, H), ST0, ST0 + SK_A),
            CQ: _place(_cyl(SKR, -SK_CQ / 2, SK_CQ / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((-CQX, 0.0, CQZ)), a, *KC)}


def solids(t):
    return {**movers(t), **statics()}


def steady(dr=1, n=1):
    """자리 잡은 뒤의 n 바퀴(처음 한 바퀴는 버림)"""
    o = track((0.0, 0.0), dr)
    return o[720:720 + 720 * n + 1]


@lru_cache(None)
def overlaps(dr=1, part=0, of=1):
    """한 바퀴 넘게(450도) 2도마다 모든 쌍의 겹침 최댓값(세제곱 mm), 어디, 자세 수"""
    w, who, o = 0.0, "", track((0.0, 0.0), dr)[720::4][part::of]
    for t in o:
        d = solids(t)
        for p, q in itertools.combinations(d, 2):
            if p in FIXED and q in FIXED and PL not in (p, q):
                continue
            v = hit(d[p], d[q])
            if v > w:
                w, who = v, f"{p}~{q}({t['u']:.0f}도)"
    return w, who, len(o)


@lru_cache(None)
def motion(fh=0.0, fw=0.0, dr=1):
    """자리 잡은 한 바퀴의 움직임: (홈 바퀴가 뒤로 간 각, 앞으로 간 각, 한 바퀴 뒤 남은 각, 걸쇠가 가장 들린 각, 지레가 흔든 각)"""
    o = track((fh, fw), dr)
    P = [t["Phi"] for t in o]
    a, m = P[720], (min if dr > 0 else max)(P[720:1441])
    hi = max(P[720:1441])
    return a - min(P[720:1441]), P[1440] - min(P[720:1441]), P[1440] - a, min(t["k"] for t in o), max(t["l"] for t in o[720:]) - min(t["l"] for t in o[720:]), hi - a, m


@lru_cache(None)
def track_shift(fat=0.0, dr=1):
    """두 축 사이가 0.3 mm 가깝거나 멀 때(뒤판 구멍과 출력의 어긋남) 두 바퀴 돌린 결과: {어긋난 양: 한 바퀴에 남는 각}. fat = 걸쇠와 바퀴의 윤곽을 저마다 부풀린 양"""
    global H
    groove_line(), lug_plan()                             # 부품은 제 치수대로
    keep, out = H, {}
    q = math.hypot(H[0] - KC[0], H[1] - KC[1])
    for e in (-0.3, 0.3):
        H = tuple(KC[i] + (keep[i] - KC[i]) * (q + e) / q for i in (0, 1))
        m = Sim((fat, fat))
        P = [m.step((180.0 + dr * 0.5 * i) % 360.0)["Phi"] for i in range(1441)]
        out[e] = P[1440] - P[720]
    H = keep
    return out


@lru_cache(None)
def turn_back(step=20):
    """돌리다가 아무 데서나 손을 되돌릴 때: 캠 각 step 도마다 거기서 거꾸로 한 바퀴, 다시 앞으로 한 바퀴(1도씩). (걸쇠가 가장 들린 각, 걸쇠와 바퀴가 못 비켜나 겹친 부피의 최댓값, 시작한 자리 수, 1도에 바퀴가 지레보다 더 간 각의 최댓값)
    윤곽이 스치기만 해도 겹침으로 나오므로 실제 입체의 부피로 가름. 정말 걸리면 지레가 1도 갈 때 이가 0.5 mm 쯤 파고들어 2 세제곱 mm 를 넘음. 바퀴를 건너뛰게 해서 푼 것이 아닌지도 함께 봄"""
    low, stuck, jump, o = 0.0, 0.0, 0.0, steady()[:720:2 * step]
    for t in o:
        m = Sim()
        m.l, m.k, m.Phi, u = t["l"], t["k"], t["Phi"], t["u"]
        for d in [-1] * 360 + [1] * 360:
            u, l0, P0_ = (u + d) % 360.0, m.l, m.Phi
            q = m.step(u)
            low, jump = min(low, q["k"]), max(jump, abs(q["Phi"] - P0_) - abs(q["l"] - l0))
            if m.bad(q["k"], q["l"], q["Phi"]):
                d_ = movers(q)
                stuck = max(stuck, hit(d_[CAT], d_[WH]))
    return low, stuck, len(o), jump


# ═════════════════ 무게 ═════════════════
def light_mass(m, dz=0.4, wall=1.6, skin=0.8, infill=0.15):
    """벽 1.6, 위아래 0.8, 속 채움 15퍼센트로 뽑은 무게(그램, glm)와 무게중심"""
    b = m.bounding_box()
    z = np.arange(b[2] + dz / 2, b[5], dz)
    g, n = [K.D.man_slice(m, float(q)) for q in z], int(math.ceil(skin / dz - 1e-9))
    tot, mx, my = 0.0, 0.0, 0.0
    for i, q in enumerate(g):
        if q.is_empty:
            continue
        core = q.buffer(-wall)
        for j in range(i - n, i + n + 1):
            core = core.intersection(g[j]) if 0 <= j < len(g) else core.difference(core)
        a, c = q.area - (1 - infill) * core.area, 1 - infill
        tot += a
        mx += q.area * q.centroid.x - (c * core.area * core.centroid.x if core.area > 0 else 0.0)
        my += q.area * q.centroid.y - (c * core.area * core.centroid.y if core.area > 0 else 0.0)
    return tot * dz * RHO, mx / tot, my / tot


@lru_cache(None)
def weights():
    out = {}
    for n, f in ((WH, wheel_local), (CAT, catch_local), (LEV, lever_local), (CAM, cam_local), (CK, crank_local)):
        q = K.to_mesh(f())
        w = light_mass(f())
        full, c = q.volume * RHO, q.center_mass
        out[n] = dict(light=w[0], full=full, c=(float(c[0]), float(c[1])), cl=w[1:], I=float(q.moment_inertia[2][2]) * RHO / full)
    return out


# ═════════════════ 힘(모든 접촉 같은 마찰) ═════════════════
MUS = (0.2, 0.3, 0.5)
R_AX = {"뒤": SKR, "앞": SHO_R, "옆": 0.0}               # 앞뒤 힘을 받는 자리의 반지름: 뒤로 밀면 캠 축 꼬치의 끝, 앞으로 당기면 굴대의 턱
R_PUSH = max(CR + HAN_R, DISC_R)                   # 손이 미는 가장 먼 자리
LEV_H = (max(V0, HZ0), VS)                         # 지레 대롱에서 바퀴 축 꼬치가 받치는 길이
CATCH_ARM = R_TIP                                  # 걸쇠 이가 바퀴를 미는 자리의 반지름


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def contact(u, dr, mu, z=ST0, law=None):
    """캠이 dr(+1 = 시계 방향) 쪽으로 돌 때 홈 벽이 지레 핀을 미는 힘(누르는 힘 1 에): dict(net 지레를 돌리고 남는 돌림힘, cam 캠이 버티는 돌림힘, F 힘의 크기, vec 힘). z = 핀이 닿는 높이(끝 모서리만 닿을 때가 가장 나쁨).
    지레 대롱은 두 끝에서 바퀴 축 꼬치에 닿아 버팀(핀이 대롱보다 뒤라 두 끝의 힘이 커짐)"""
    l, w = law(u) if law else (lam(u), slope(u))
    l, w = l * DEG, w * dr
    a = (math.cos(l), math.sin(l))
    A = (H[0] + L * a[0] - KC[0], H[1] + L * a[1] - KC[1])
    vs, vc = (-a[1] * L * w, a[0] * L * w), (dr * A[1], -dr * A[0])
    rel = (vs[0] - vc[0], vs[1] - vc[1])
    q = math.hypot(*rel)
    ur = (rel[0] / q, rel[1] / q)
    n = (-ur[1], ur[0])
    if n[0] * vs[0] + n[1] * vs[1] < 0:
        n = (-n[0], -n[1])
    F = (n[0] - mu * ur[0], n[1] - mu * ur[1])
    f, lb = math.hypot(*F), LEV_H[1] - LEV_H[0]
    front = (LEV_H[1] - z) / lb
    loss, cf = mu * TURN_R * f * (front + abs(front - 1.0)), (z - C0) / (P0 - C0)
    return dict(net=math.copysign(1.0, w) * L * _cross(a, F) - loss, cam=-dr * _cross(A, F) + mu * f * ((1 - cf) * TURN_R + cf * (HUB_R + HUB_C)), F=f, vec=F, w=abs(w), r=math.hypot(*A))


U_ALL = tuple(float(u) for u in np.unique(np.round(np.concatenate([np.arange(0.5, 360.0, 1.0)] + [np.arange(c - 3.0, c + 3.01, 0.1) + 0.05 for c in (0.0, 90.0, 180.0, 360.0)]), 2)) if 0.0 < u < 360.0)      # 돌아서는 각 둘레는 0.1도마다


def hand_net(mu, z, deg, kind, r=CR):
    """손 1 이 캠을 돌리는 돌림힘. 손이 축에서 r, 앞뒤 z 자리를 접선에서 deg 만큼 비스듬히 밂. 앞은 앞 받침 구멍이나 캠 축 꼬치 가운데 마찰이 큰 쪽, 뒤는 꼬치가 받음"""
    c, s_ = math.cos(deg * DEG), math.sin(deg * DEG)
    zb = P1
    front = (z - C0) / (zb - C0)
    loss = front * (HUB_R + HUB_C) + abs(front - 1.0) * TURN_R
    side = 1.0 if kind == "옆" else c
    ax = 0.0 if kind == "옆" else s_ * (R_AX[kind] + r * 2 * TURN_R / (P1 - C0))      # 앞뒤로 미는 몫: 꼬치 끝이나 턱과 닿는 면, 그리고 젖히는 힘
    return r * c - mu * (loss * side + ax)


HANDS = [(z, d, k) for z in (Q1 + 5.0, Z_TIP - FING_L / 2, Z_TIP) for d, k in ((0.0, "옆"), (15.0, "옆"), (15.0, "뒤"), (15.0, "앞"))] + [((Q0 + Q1) / 2, d, k, DISC_R) for d, k in ((0.0, "옆"), (15.0, "옆"), (15.0, "뒤"), (15.0, "앞"))]      # 손잡이 통의 세 높이, 그리고 원판 테


@lru_cache(None)
def lock_mu():
    """잠기기 시작하는 마찰 계수: (핀과 지레, 그 캠 각, 방향), 손 경우마다"""
    best = (9.0, 0.0, 1)
    for u in U_ALL:
        for dr in (1, -1):
            if contact(u, dr, best[0])["net"] <= 0 or best[0] == 9.0:
                best = (_bis(lambda m: contact(u, dr, m)["net"] <= 0, 0.01, 4.0, 24), u, dr) if contact(u, dr, 4.0)["net"] <= 0 else best
    return best, [min(9.0, _bis(lambda m: hand_net(m, *h) <= 0, 0.01, 9.0, 24)) for h in HANDS]


def orig_lock():
    """원본 각(-137, -90, -45)과 고른 빠르기, 이 크기로 같은 셈을 하면 잠기는 마찰"""
    og = lambda u: (-137 + 47 * u / 90, 47 / 90) if u < 90 else ((-90 + (u - 90) / 2, 0.5) if u < 180 else (-45 - 92 * (u - 180) / 180, -92 / 180))   # noqa: E731
    return min(_bis(lambda m: contact(u, d, m, law=og)["net"] <= 0, 0.001, 9.0, 24) for u in np.arange(0.5, 360.0, 1.0) for d in (1, -1))


@lru_cache(None)
def hand_need(mu, load=0.0, hz=0.0):
    """손잡이를 돌리는 데 드는 가장 큰 힘(N): load = 홈 바퀴 테에 거는 짐(N), 부품 무게, 1초에 hz 바퀴일 때 지레와 바퀴가 멈췄다 도는 데 드는 돌림힘(20도 사이에 빨라진다고 봄)"""
    W, worst = weights(), 0.0
    wl, wc, wh = W[LEV]["full"] * G9, W[CAT]["full"] * G9, W[WH]["full"] * G9
    I = (W[LEV]["full"] * W[LEV]["I"] + W[CAT]["full"] * (R_E ** 2 + W[CAT]["I"]) + W[WH]["full"] * W[WH]["I"]) * 1e-9 * 1e3      # N mm s2
    arm = min(hand_net(mu, *h) for h in HANDS)
    dead = mu * TURN_R * (W[CAM]["full"] + W[CK]["full"]) * G9 + W[CK]["full"] * G9 * math.hypot(*W[CK]["c"]) + W[CAM]["full"] * G9 * math.hypot(*W[CAM]["c"])
    for u in U_ALL[::3]:
        for dr in (1, -1):
            c = contact(u, dr, mu)
            sp = 2 * math.pi * hz * c["w"]
            T = load * RF + wh * BOSS_R * mu + wl * math.hypot(*W[LEV]["c"]) + wc * (R_E + 10.0) + mu * TURN_R * (wl + wc)
            if hz:
                T += I * 2 * sp / (20.0 / 360.0 / hz)
            worst = max(worst, (T / max(c["net"], 1e-6) * c["cam"] + dead) / max(arm, 1e-6) if c["net"] > 0 else 99.0)
    return worst


@lru_cache(None)
def peak(mu):
    """지레나 홈 바퀴를 붙잡고 손잡이의 가장 먼 자리를 10 N 으로 억지로 밀 때: (핀을 미는 힘의 최댓값, 걸쇠가 물려 있는 동안 지레 돌림힘의 최댓값, 그 두 캠 각)"""
    on = {round(t["u"]) % 360 for d in (1, -1) for t in steady(d) if t["k"] > K_FREE and t["lug"] > K_FREE}
    q = [(u, contact(u, d, mu, (ST0 + C1) / 2)) for u in U_ALL for d in (1, -1)]
    F = max((HAND * R_PUSH / c["cam"] * c["F"], u) for u, c in q)
    T = max((HAND * R_PUSH / c["cam"] * max(c["net"], 0.0), u) for u, c in q if round(u) % 360 in on)
    return F[0], T[0], F[1], T[1]


# ═════════════════ 걸쇠와 홈 바퀴의 제 무게 ═════════════════
@lru_cache(None)
def hold_margin():
    """걸쇠가 바퀴 테에 얹혀 돌아갈 때 바퀴가 따라 돌지 않는 여유 = (바퀴가 굵은 통에서 버티는 마찰) / (걸쇠가 끄는 돌림힘)의 최솟값, 마찰마다. 바퀴는 속을 덜 채운 가벼운 무게, 걸쇠는 꽉 찬 무게(둘 다 불리한 쪽).
    그리고 걸쇠가 제 무게로 닫히는 돌림힘 / 눈의 마찰(마찰 0.5, 0.77)"""
    W, out, shut = weights(), {m: 99.0 for m in MUS + (0.77,)}, {0.5: 99.0, 0.77: 99.0}
    for t in steady(1)[::4] + steady(-1)[::4]:
        a = t["l"] + 90.0
        c = rot(rot(W[CAT]["c"], t["k"], E_), a)
        e = rot(E_, a)
        mg = W[CAT]["full"] * -(c[0] - e[0])                # 닫는 쪽 돌림힘(g mm)
        for m in shut:
            shut[m] = min(shut[m], mg / (W[CAT]["full"] * m * (PIN_R + PIN_C)))
        if t["k"] < -6.5 and t["k"] >= t["lug"] - 1e9 and t["lug"] > t["k"] + 0.05:      # 이가 테에 얹힘
            q = rot(rot(pol(R_TIP, A_H), t["k"], E_), a)
            r = (q[0] - e[0], q[1] - e[1])
            n = (q[0] / math.hypot(*q), q[1] / math.hypot(*q))
            for m in out:
                for sg in (1, -1):
                    f = (n[0] - sg * m * n[1], n[1] + sg * m * n[0])
                    N = mg / max(-_cross(r, f), 1e-6)
                    out[m] = min(out[m], W[WH]["light"] * BOSS_R * m / math.sqrt(1 + m * m) / (m * N * RF))
    return out, shut


@lru_cache(None)
def seat():
    """걸쇠 이가 바퀴 홈 바닥에 닿는 각(0보다 조금 깊음)"""
    return _bis(lambda k: affinity.rotate(hook_plan(), k, origin=E_).intersects(circ(R_BOT, n=256)), 0.0, 5.0, 18) - 0.002


@lru_cache(None)
def fast(hz, mu=0.2, e=0.5, dr=1, du=0.125, turns=3.25, back=None):
    """빨리 돌릴 때의 흉내(걸쇠와 홈 바퀴를 저마다 도는 강체로): 걸쇠는 제 무게와 지레의 빨라짐으로 떨어지고, 이와 홈이 부딪으면 두 몸이 운동량을 주고받으며 되튐 계수 e 로 튐(초속 30 mm 아래로 닿으면 안 튐).
    스치는 마찰은 mu 까지, 미끄럼을 멈출 만큼만. 바퀴는 굵은 통의 마찰로 느려짐. 부딪는 쪽은 실제 윤곽이 겹친 넓이가 줄어드는 쪽. 천천히 돌려 자리 잡은 자세에서 시작.
    back = 한 바퀴 뒤 그만큼 더 돌린 데서 손을 되돌려 거꾸로 한 바퀴, 다시 앞으로 한 바퀴. (한 바퀴마다 바퀴가 간 각들, 걸쇠가 가장 들린 각, 못 비켜나 남은 겹침 넓이의 최댓값)"""
    W, m, q0 = weights(), Sim(), track((0.0, 0.0), dr)[720]
    c0, mc, mw = W[CAT]["c"], W[CAT]["full"], W[WH]["light"]
    IE, IW = mc * (W[CAT]["I"] + math.hypot(c0[0] - E_[0], c0[1] - E_[1]) ** 2), mw * W[WH]["I"]
    ks, dt, g0 = seat(), du / 360.0 / hz, 9810.0
    dec = g0 * mu * BOSS_R / W[WH]["I"] / math.sqrt(1 + mu * mu) * dt
    w = wF = lw = kmin = left = 0.0
    m.k, m.Phi, l, klp, hp, out, F = q0["k"], q0["Phi"], q0["l"], None, m.hook - E_, [q0["Phi"]], m.F
    m.l = l

    def hook(k, Phi):
        a = (l + 90.0 - Phi + PITCH / 2) % PITCH - PITCH / 2
        c1, s1, c2, s2 = math.cos(k * DEG), math.sin(k * DEG), math.cos(a * DEG), math.sin(a * DEG)
        p = np.stack([c1 * hp[:, 0] - s1 * hp[:, 1] + E_[0], s1 * hp[:, 0] + c1 * hp[:, 1] + E_[1]], 1)
        return Polygon(np.stack([c2 * p[:, 0] - s2 * p[:, 1], s2 * p[:, 0] + c2 * p[:, 1]], 1)), a

    if back is None:
        path = np.arange(1, int(turns * 360 / du) + 1) * du
    else:
        a, b = np.arange(1, int((360 + back) / du) + 1) * du, np.arange(1, int(360 / du) + 1) * du
        path = np.concatenate([a, a[-1] - b, a[-1] - 360.0 + b])
    for i, x in enumerate(path, 1):
        u = (180.0 + dr * x) % 360.0
        l1 = follow(u, l)
        nl = (l1 - l) * DEG / dt
        al, a, lw, l = (nl - lw) / dt, (l1 + 90.0) * DEG, nl, l1
        o = rot(E_, l + 90.0)
        r = rot(rot(c0, m.k, E_), l + 90.0)
        r = (r[0] - o[0], r[1] - o[1])
        g = (al * o[1] + nl * nl * o[0], -g0 - al * o[0] + nl * nl * o[1])
        w += (mc * _cross(r, g) / IE - al) * dt
        f = mu * PIN_R * mc * math.hypot(*g) / IE * dt                    # 눈의 마찰
        w = 0.0 if abs(w) <= f else w - math.copysign(f, w)
        k1, Ph = m.k + w * dt / DEG, m.Phi + wF * dt / DEG
        if k1 < K_STOP:
            k1, w = K_STOP, max(w, -e * w)
        if k1 > ks:
            k1, w = ks, min(w, -e * w)
        kl = m.lug_k(u, l)
        if k1 > kl:                                                       # 돌기가 밂: 돌기 면이 움직이는 빠르기에서 되튐
            vs = (kl - klp) * DEG / dt if klp is not None and klp < 0 else 0.0
            vs = min(vs, 0.0) if abs(vs) < 200 else 0.0
            k1 = kl
            if w > vs:
                w = vs - e * (w - vs)
        klp = kl
        h, a_ = hook(k1, Ph)
        for it in range(6):
            if not F.intersects(h):
                break
            q = F.intersection(h)
            A, c, d = q.area, q.centroid, 1e-4
            if A < 1e-9:
                break
            gx, gy = ((F.intersection(affinity.translate(h, *v)).area - A) / d for v in ((d, 0), (0, d)))
            gn = math.hypot(gx, gy)
            if gn < 1e-9:
                break
            nx, ny = -gx / gn, -gy / gn                                   # 걸쇠를 밀어내는 쪽(바퀴 자리)
            eb = rot(E_, a_)
            rc, rw = (c.x - eb[0], c.y - eb[1]), (c.x, c.y)
            vx, vy = -(nl - wF) * rw[1] - w * rc[1], (nl - wF) * rw[0] + w * rc[0]
            vn, vt = vx * nx + vy * ny, -vx * ny + vy * nx
            cn, wn, ct, wt = rc[0] * ny - rc[1] * nx, rw[0] * ny - rw[1] * nx, rc[0] * nx + rc[1] * ny, rw[0] * nx + rw[1] * ny
            if vn < -1e-9 and it == 0:
                ee, Jn, Jt = e if -vn > 30 else 0.0, 0.0, 0.0
                kn, kt, kx = cn * cn / IE + wn * wn / IW, ct * ct / IE + wt * wt / IW, cn * ct / IE + wn * wt / IW
                for _ in range(30):
                    Jn = max(0.0, (-ee * vn - vn - kx * Jt) / max(kn, 1e-12))
                    Jt = max(-mu * Jn, min(mu * Jn, (-vt - kx * Jn) / max(kt, 1e-12)))
                w += (cn * Jn + ct * Jt) / IE
                wF -= (wn * Jn + wt * Jt) / IW
            dk, dP = cn / IE, -wn / IW                                    # 겹친 만큼 가벼운 쪽이 더 비켜남
            st = A / gn / (abs(cn * dk) + abs(wn * dP)) * 1.05
            n_ = max(abs(dk), abs(dP))
            k1, Ph = k1 + (st * dk + 3e-7 * dk / n_) / DEG, Ph + (st * dP + 3e-7 * dP / n_) / DEG
            h, a_ = hook(k1, Ph)
        left = max(left, F.intersection(h).area)
        k1, wF = max(k1, K_STOP), float(wF)
        wF = 0.0 if abs(wF) <= dec else wF - math.copysign(dec, wF)
        m.k, m.Phi, w, kmin = k1, Ph, float(w), min(kmin, k1)
        if i % int(360 / du) == 0:
            out.append(Ph)
    return [round(b - a, 2) for a, b in zip(out, out[1:])], round(float(kmin), 1), float(left)


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def _box_w(b, h, wall=1.6, skin=0.8):
    """속을 거의 안 채운 네모 단면(벽 네 겹, 위아래 네 층)의 단면 계수"""
    return (b * h ** 3 - (b - 2 * wall) * (h - 2 * skin) ** 3) / (6 * h)


def _flat_w(t, h):
    """눕혀 뽑은 판(두께 t, 폭 h)이 판 면 안에서 휠 때: 벽 네 겹과 위아래 네 층만 있고 속은 비었다고 본 단면 계수"""
    return (t * h ** 3 - (t - 1.6) * max(h - 3.2, 0.0) ** 3) / (6 * h)


def _sec_w(g, h=0.1):
    """아무 단면의 가장 작은 단면 계수(0.1 mm 점으로 나눠 셈, 모든 쪽)"""
    x0, y0, x1, y1 = g.bounds
    X, Y = np.meshgrid(np.arange(x0 + h / 2, x1, h), np.arange(y0 + h / 2, y1, h))
    p = np.stack([X.ravel(), Y.ravel()], 1)
    p = p[shapely.contains_xy(g, p[:, 0], p[:, 1])]
    p = p - p.mean(0)
    v = np.array([(math.cos(a * DEG), math.sin(a * DEG)) for a in range(0, 180, 5)])
    q = p @ v.T
    return float(((q ** 2).sum(0) * h * h / np.abs(q).max(0)).min())


@lru_cache(None)
def stress_rows(mus=MUS):
    zs, out = _w(K.SKEWER_D), []
    F, T = max(peak(m)[0] for m in mus), max(peak(m)[1] for m in mus)
    T = min(T, HOLD * RF)
    fh = T / CATCH_ARM                                     # 걸쇠 이가 받는 힘
    open_ = HAND * 27.0 / 6.5                              # 걸쇠 끝을 손 10 N 으로 억지로 더 들 때 턱이 받는 힘
    b_ = lambda b, h: b * h * h / 6                        # noqa: E731
    span = math.hypot(90.0, 5.0)
    bow = max(LineString([E_, HQ]).distance(Point(*pol(sum(BAND) / 2, a))) for a in np.arange(A_E, A_H, 2.0))      # 이를 미는 힘은 눈 가운데를 지남: 걸쇠 팔이 그 줄에서 휘어 나간 거리
    pry = HAND * (30.0 + 5.3) / (5.3 + PIN_R + EAR_OUT / 2)      # 걸쇠 끝을 앞으로 당기면 눈 밑동의 반대쪽을 축으로 젖혀 귀가 받는 힘
    han = HAND * math.hypot(Z_TIP - Q1, 0.0)
    fk = HOLD * (P0 - C1) / (P0 - C0 - 1.0)                # 캠 테를 옆으로 50 N: 뒤쪽 끝이 캠 축 꼬치에, 앞쪽이 앞 받침 구멍에 나뉨
    r_ = CAM_R - SHO_R                                     # 캠 테를 뒤로 누르면 뒤판에 닿을 때까지만 휨: 원판(폭 60 외팔보)과 굴대가 나눠 휘는 만큼에서 드는 힘
    soft = r_ ** 3 / (3 * 2400.0 * 60.0 * (C1 - C0) ** 3 / 12) + CAM_R ** 2 * (P0 - C1) / (3 * 2400.0 * math.pi / 4 * (SHO_R ** 4 - TURN_R ** 4))
    fb = min(HOLD, max(C0 + 0.3 - TILT_C * CAM_R, 0.0) / soft)
    cr = affinity.translate(box(-SKR - 0.2, -20, SKR + 0.2, 20), -CQX, 0)
    rows = [
        ("캠 축 꼬치(캠 테를 옆으로 50 뉴턴)", fk * (C0 + 1.0) / zs, LIM_SK),
        ("캠 굴대 뿌리(캠 테를 50 뉴턴으로 뒤로 누름: 뒤판에 닿아 멈춤)", fb * CAM_R / _w(2 * SHO_R, 2 * TURN_R), LIM_X),
        ("캠 원판의 굴대 둘레(캠 테를 50 뉴턴으로 뒤로 누름)", fb * r_ / _box_w(4 * SHO_R, C1 - C0), LIM_P),
        ("캠 굴대 뿌리(캠 테를 10 뉴턴으로 앞으로 당김)", HAND * CAM_R / _w(2 * SHO_R, 2 * TURN_R), LIM_X),
        ("캠 굴대 비틀림(원판 테를 50 뉴턴으로 돌리고 캠 테를 붙잡음, 전단을 당김으로 고침)", math.sqrt(3) * HOLD * DISC_R / (2 * _w(2 * HUB_R, 2 * TURN_R)), LIM_P),
        ("손잡이 원판(손잡이를 50 뉴턴으로 붙잡고 캠 테를 돌림)", HOLD * (CR - HUB_Q) / _flat_w(Q1 - Q0, 2 * HAN_R), LIM_P),
        ("돌기 뿌리(50 뉴턴으로 옆으로)", HOLD * (LUG1 - C1) / b_(12.0, LUG_W - 1.0), LIM_X),
        ("캠 굴대의 가로 꼬치 자리(손잡이 끝을 10 뉴턴으로 옆으로)", HAND * (Z_TIP - CQZ) / _sec_w(octagon(HUB_R).difference(cr)), LIM_X),
        ("가로 꼬치(손잡이를 50 뉴턴으로 앞으로 당김)", HOLD * 2.0 / 4 / zs, LIM_SK),
        ("앞 받침의 울타리(끝을 50 뉴턴으로 옆으로)", HOLD * (P0 - SK0) / b_(2 * (P0 - SK0) + 10.0, SK_OUT - 0.4), LIM_X),
        ("앞 받침 발(앞 끝을 50 뉴턴으로 옆으로, 발 넷)", HOLD * P1 / 4 / _w(2 * FOOT_R, 2 * FIT_R), LIM_X),
        ("지레 핀 꼬치", F * (V0 - ST0) / zs, LIM_SK),
        ("바퀴 축 꼬치(앞 받침에 박힌 데)", (F * (CAV - ST0) + F * L / R_E * abs(CAV - (G0 + G1) / 2)) / zs, LIM_SK),
        ("지레 판(핀 쪽)", F * (L - 8.0) / _flat_w(V1 - V0, 12.6), LIM_P),
        ("걸쇠 이 뿌리", fh * (BAND[0] - R_TIP) / _flat_w(G1 - G0, 2 * HK_W), LIM_P),
        ("걸쇠 팔", fh * bow / _flat_w(G1 - G0, BAND[1] - BAND[0]) + fh / ((G1 - G0) * (BAND[1] - BAND[0])), LIM_P),
        ("홈 바퀴의 홈 사이 살", fh * (RF - R_BOT) / b_(F1 - F0, 8.0), LIM_P),
        ("걸쇠 눈 핀(지레에 선 핀)", fh * ((G0 + G1) / 2 - (G0 - 0.2)) / _w(2 * PIN_R), LIM_X),
        ("걸쇠 눈 핀의 귀(손 10 뉴턴으로 걸쇠 끝을 앞으로)", pry * EAR_OUT / b_(EAR_W, EAR_TOP - EAR_Z), LIM_X),
        ("걸쇠 눈 핀(걸쇠 끝을 앞으로 당길 때)", pry * (PIN_R + EAR_OUT / 2) / _w(2 * PIN_R) + pry / (math.pi * PIN_R ** 2), LIM_X),
        ("걸쇠를 막는 턱(손으로 걸쇠를 더 들 때)", open_ * ((G0 + G1) / 2 - V1) / b_(5.4, STOP_T), LIM_X),
        ("걸쇠 핀(돌기가 밀 때)", HAND * R_PUSH / 72.0 * 3.0 * (G0 - (KN0 + LUG1) / 2) / _w(2 * KN_R), LIM_X),
        ("손잡이 통 뿌리", han / _w(2 * HAN_R, 2 * HAN_R - 3.2), LIM_X),
        ("손잡이 원판의 손잡이 둘레(손잡이 끝을 10 뉴턴으로 옆으로)", han / _box_w(2 * HAN_R, Q1 - Q0) + HAND * (CR - HUB_Q) / _flat_w(Q1 - Q0, 2 * HAN_R), LIM_P),
        ("손잡이 원판의 가운데 통 둘레(원판 테를 50 뉴턴으로 누르거나 당김)", HOLD * (DISC_R - HUB_Q) / _box_w(4 * HUB_Q, Q1 - Q0), LIM_P),
        ("캠 굴대의 팔각 뿌리(원판 테를 50 뉴턴으로 누르거나 당김, 앞 받침에 닿아 덜리는 몫은 안 셈)", HOLD * DISC_R / _sec_w(octagon(HUB_R)), LIM_X),
        ("캠 굴대의 가로 꼬치 자리(원판 테를 50 뉴턴으로 누르거나 당김)", HOLD * DISC_R * (HX1 - CQZ + SKR + 0.2) / (HX1 - Q0) / _sec_w(octagon(HUB_R).difference(cr)), LIM_X),
        ("캠 굴대의 둥근 자리(원판 테를 50 뉴턴으로 누르거나 당김)", HOLD * DISC_R / _w(2 * HUB_R, 2 * TURN_R), LIM_X),
        ("캠 축 꼬치(원판 테를 50 뉴턴으로 누르거나 당김: 뒤쪽 끝이 버팀)", HOLD * DISC_R / (P1 - C0) * (C0 + 1.0) / zs, LIM_SK),
        ("캠 굴대(앞 받침 앞면)", HAND * (Z_TIP - P1) / _w(2 * HUB_R * math.cos(22.5 * DEG), 2 * TURN_R), LIM_X),
        ("앞 받침 판(손잡이 원판을 50 뉴턴으로 앞으로 당겨 굴대의 턱이 밂)", plate_push()[0][0], LIM_P),
        ("앞 받침 판과 창살(원판 테를 50 뉴턴으로 누르면 기운 원판이 닿아 누름, 둘레 10도마다)", max((q[0] for q in plate_push()[2]), default=0.0), LIM_P),
        ("캠 굴대(원판이 기울어 앞 받침에 닿는 순간)", disc_touch()[3], LIM_X),
        ("앞 받침 판과 창살(앞면 어디든 바로 50 뉴턴으로 누름, 10 mm 마다)", max(q[0] for q in plate_push()[1]), LIM_P),
        ("창 사이 둥근 살(짧은 살 사이 가운데를 손 50 뉴턴으로 누름)", HOLD * tie_gaps() / 4 / b_(RIB, P1 - EAR_TOP - 0.5), LIM_P),
        ("창의 짧은 살(살 하나가 손 50 뉴턴을 다 받음)", HOLD * (SLOT_W + RIB / 2) / b_(TIE, P1 - EAR_TOP - 0.5), LIM_P),
        ("바깥 줄 창의 굵은 살(안쪽 둥근 살을 누른 50 뉴턴을 살 하나가 다 받음)", HOLD * (2 * SLOT_W + 1.5 * RIB) / b_(SPOKE, P1 - EAR_TOP - 0.5), LIM_P),
        ("앞 받침의 굵은 통", F * (P0 - ST0) / _w(2 * BOSS_R, 2 * CAV_R), LIM_X),
    ]
    return [(n, float(v), l_) for n, v, l_ in rows], float(F), float(T)


@lru_cache(None)
def _ke():
    """한 변 1 mm 네모 판 요소(12 자유도: 처짐과 두 기울기)의 강성(판 강성 1 에)과 가운데의 휨 행렬"""
    ex = [(0, 0), (1, 0), (0, 1), (2, 0), (1, 1), (0, 2), (3, 0), (2, 1), (1, 2), (0, 3), (3, 1), (1, 3)]
    d = lambda n, k: math.perm(n, k) if n >= k else 0   # noqa: E731
    f = lambda x, y, i, j: [d(m, i) * d(n, j) * x ** max(m - i, 0) * y ** max(n - j, 0) for m, n in ex]   # noqa: E731
    C = np.linalg.inv(np.array([f(x, y, *k) for x, y in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)) for k in ((0, 0), (1, 0), (0, 1))], float))
    B = lambda x, y: np.array([f(x, y, 2, 0), f(x, y, 0, 2), [2 * v for v in f(x, y, 1, 1)]], float) @ C   # noqa: E731
    D = np.array([[1, 0.35, 0], [0.35, 1, 0], [0, 0, 0.325]])
    g, w = np.polynomial.legendre.leggauss(4)
    return sum(p * q * B(x / 2, y / 2).T @ D @ B(x / 2, y / 2) for x, p in zip(g, w) for y, q in zip(g, w)) / 4, D @ B(0.0, 0.0)


def plate_fe(poly, h, ss, cases, skip, hollow=True):
    """평면 모양 poly, 두께 h(함수: 점 -> 두께)인 판을 1 mm 네모로 나눠 푼 휨(유한 요소). ss = 처짐이 0 인 자리, cases = [[(자리, 힘)]]. 속은 비고 위아래 0.8, 가장자리 벽 1.6 만 찬 것으로 봄.
    경우마다 (skip 밖의 표면 응력(폰 미제스)의 최댓값, 그 자리, 처짐의 최댓값)"""
    x0, y0, x1, y1 = poly.bounds
    X, Y = np.meshgrid(np.arange(math.floor(x0) + 0.5, x1), np.arange(math.floor(y0) + 0.5, y1), indexing="ij")
    on = shapely.contains_xy(poly, X, Y)
    nx, ny = X.shape
    I, J = np.nonzero(on)
    cx, cy = X[I, J], Y[I, J]
    nd = np.stack([I * (ny + 1) + J, (I + 1) * (ny + 1) + J, (I + 1) * (ny + 1) + J + 1, I * (ny + 1) + J + 1], 1)
    n1, N_ = 3 * (ny + 1), (nx + 1) * (ny + 1)                # 세로줄 하나의 자유도 수, 점의 수
    px, py = np.arange(N_) // (ny + 1) + math.floor(x0), np.arange(N_) % (ny + 1) + math.floor(y0)
    t = h(cx, cy)
    solid = shapely.distance(poly.boundary, shapely.points(cx, cy)) < 1.6 if hollow else np.ones(len(t), bool)
    c3 = np.where(solid, t ** 3, t ** 3 - (t - 1.6) ** 3)
    K_, S_ = _ke()
    dof = (nd[:, :, None] * 3 + np.arange(3)).reshape(-1, 12)
    live = np.zeros(3 * N_, bool)
    live[dof.ravel()] = True
    live[3 * np.nonzero(shapely.contains_xy(ss, px, py))[0]] = False
    e_, a_, b_ = [q.ravel() for q in np.broadcast_arrays((2400.0 * c3 / 12 / (1 - 0.35 ** 2))[:, None, None] * K_, dof[:, :, None], dof[:, None, :])]
    q = live[a_] & live[b_]
    e_, a_, b_ = e_[q], a_[q], b_[q]
    A0, A1 = np.zeros((nx + 1, n1, n1)), np.zeros((nx + 1, n1, n1))      # 세로줄마다의 강성 덩어리와 다음 줄과의 덩어리
    q = a_ // n1 == b_ // n1
    np.add.at(A0, (a_[q] // n1, a_[q] % n1, b_[q] % n1), e_[q])
    q = a_ // n1 + 1 == b_ // n1
    np.add.at(A1, (a_[q] // n1, a_[q] % n1, b_[q] % n1), e_[q])
    A0[:, np.arange(n1), np.arange(n1)] += np.where(live, 0.0, 1.0).reshape(nx + 1, n1)
    fs = np.zeros((len(cases), 3 * N_))
    for i, case in enumerate(cases):
        for g, v in case:
            q = np.nonzero(shapely.contains_xy(g, px, py) & live[::3])[0]
            fs[i, 3 * q] += v / len(q)
    y, T_ = fs.T.reshape(nx + 1, n1, len(cases)), []
    for i in range(nx + 1):                                   # 줄마다 앞에서부터 지워 나감
        if i:
            A0[i] -= A1[i - 1].T @ T_[-1]
            y[i] -= A1[i - 1].T @ y[i - 1]
        q = np.linalg.solve(A0[i], np.hstack([A1[i], y[i]]))
        T_.append(q[:, :n1])
        y[i] = q[:, n1:]
    for i in range(nx - 1, -1, -1):
        y[i] -= T_[i] @ y[i + 1]
    ds, out, far = y.reshape(3 * N_, len(cases)).T, [], ~shapely.contains_xy(skip, cx, cy)
    for d in ds:
        m = (2400.0 * c3 / 12 / (1 - 0.35 ** 2))[:, None] * (d[dof] @ S_.T) * (6 * t / c3)[:, None]
        v = np.sqrt(m[:, 0] ** 2 - m[:, 0] * m[:, 1] + m[:, 1] ** 2 + 3 * m[:, 2] ** 2) * far
        i = int(v.argmax())
        out.append((float(v[i]), (float(cx[i]), float(cy[i])), float(np.abs(d[::3]).max())))
    return out


@lru_cache(None)
def plate_push():
    """앞 받침 판 전체의 휨: 첫째는 굴대의 턱이 구멍 둘레를 앞으로 미는 50 N(손잡이 원판을 당김), 나머지는 앞면 10 mm 마다 바로 누르는 50 N(손끝 지름 8). [(응력, 자리, 처짐)]. 발 가운데만 받치고 발 바닥·캠·뒤판이 받쳐 주는 몫과 울타리·굵은 통이 굳혀 주는 몫은 안 셈"""
    pocket = unary_union([Polygon([H] + [pol(90.0, a, H) for a in np.linspace(a0, a1, 40)]).difference(circ(RF + 0.7, H, 96)).intersection(cover_plan().buffer(0.4)) for a0, a1, _ in POCK])
    h = lambda x, y: np.where(shapely.contains_xy(pocket, x, y), P1 - EAR_TOP - 0.5, P1 - P0)   # noqa: E731
    pl, post = plate_plan().difference(circ(HUB_R + HUB_C, KC)), unary_union([circ(FOOT_R, K.hole(q)) for q in FEET])
    cases, (x0, y0, x1, y1) = [[(circ(SHO_R, KC).intersection(pl), HOLD)]], pl.bounds
    for x in np.arange(x0 + 5.0, x1, 10.0):
        for y in np.arange(y0 + 5.0, y1, 10.0):
            g = circ(4.0, (x, y)).intersection(pl)
            if g.area > 12.0:
                cases.append([(g, HOLD)])
    n = len(cases)
    for R, b, _, a in disc_touch()[4]:
        cases.append([(circ(4.0, pol(b, a, KC)).intersection(pl), R)])
    q = plate_fe(pl, h, unary_union([circ(3.0, K.hole(q)) for q in FEET]), cases, unary_union([post, circ(BOSS_R, H)]))
    return q[0], q[1:n], q[n:]


@lru_cache(None)
def disc_touch():
    """손잡이 원판 테를 50 N 으로 누르거나 당겨 원판이 기울 때 앞 받침 앞면에 닿는지, 닿으면 그 힘. 구멍 놀음만큼 거저 기울고, 앞뒤 놀음 0.3 만큼 밀리고, 굴대와 (누를 때는) 원판도 휨.
    (누를 때 닿는 가장 큰 힘, 그 반지름, 당길 때 건너편 테의 남는 틈, 닿는 순간의 굴대 휨 응력, 닿는 각마다의 (힘, 반지름, 굴대 응력, 각))"""
    c = (P1 - C0) / (3 * 2400.0 * math.pi / 4 * (HUB_R ** 4 - TURN_R ** 4))
    ei = 3 * 2400.0 * 4 * HUB_Q * (Q1 - Q0) ** 3 / 12
    pl, th, out = plate_plan(), HOLD * DISC_R * c, []
    for a in range(0, 360, 10):
        best = (0.0, 0.0, 0.0)
        for b in np.arange(HUB_Q + 4.0, DISC_R + 0.01, 1.0):
            if not pl.contains(Point(pol(b, a, KC))):
                continue
            x, y = b - HUB_Q, DISC_R - HUB_Q                  # 원판 테를 누를 때 b 자리의 처짐(외팔보)
            gap = Q0 - P1 - 0.3 - TILT_C * b
            R = max(th * b + HOLD * x * x * (3 * y - x) / (2 * ei) - gap, 0.0) / (b * b * c + x ** 3 / ei)
            R = min(R, HOLD * DISC_R / b)
            if R > best[0]:
                best = (float(R), float(b), min(max(gap, 0.0) / b / c, HOLD * DISC_R) / _w(2 * HUB_R, 2 * TURN_R))
        if best[0]:
            out.append((*best, a))
    best = max(out, default=(0.0, 0.0, 0.0, 0))
    return best[0], best[1], Q0 - P1 + 0.3 - (TILT_C + th) * DISC_R, max((q[2] for q in out), default=0.0), tuple(out)


def peg_pull(poly, pegs, loads):
    """받침판 꼬치 뽑힘(n134 의 peg_pull_multi 와 같은 셈, 한꺼번에). loads (경우 수, 힘 수, 6 = 점과 힘). 경우마다 꼬치 하나가 받는 뽑는 힘"""
    pts = np.array(orient(poly.convex_hull).exterior.coords)[:-1]
    P, F = loads[..., :3], loads[..., 3:]
    best = np.maximum(F[..., 2].sum(1), 0.0) / len(pegs)
    for a, b in zip(pts, np.roll(pts, -1, axis=0)):
        e = (b - a) / np.linalg.norm(b - a)
        nr, A, e3 = np.array([-e[1], e[0]]), np.array([*a, 0.0]), np.array([*e, 0.0])
        M = (np.cross(P - A, F) @ e3).sum(1)
        ds = np.maximum((np.array(pegs) - a) @ nr, 0.0)
        best = np.maximum(best, np.maximum(M, 0.0) * ds.max() / max((ds ** 2).sum(), 1e-9))
    return best


DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def anchor_pull():
    """손 10 N(26방향)이 앞 받침·손잡이·캠에 걸릴 때 꼬치 하나를 뽑는 힘: 발 꼬치 넷(캠은 앞 받침이 막고, 캠 축 꼬치는 캠에 눌리기만 하고 당겨지지 않음)"""
    poly = unary_union([circ(FOOT_R, K.hole(h)) for h in FEET])
    pts = [(*pol(CR, a, KC), Z_TIP) for a in range(0, 360, 30)] + [(*pol(CAM_R, a, KC), C1) for a in range(-90, 91, 30)] + [(x, y, P1) for x, y in np.array(plate_plan().simplify(0.5).exterior.coords)[::3]]
    ld = np.array([[(*p, *(HAND * x for x in v))] for p in pts for v in DIRS])
    return float(peg_pull(poly, [K.hole(h) for h in FEET], ld).max())


# ═════════════════ 안 빠짐 ═════════════════
def first_touch(m, o, zmax=3.0):
    """zmax 쪽(양이면 앞, 음이면 뒤)으로 옮길 때 처음 닿는 거리(mm). 0.05 mm 씩"""
    sg = math.copysign(1.0, zmax)
    return next((float(z) for z in np.arange(0.0, abs(zmax), 0.05) if hit(up_(m, sg * z), o) > 1e-3), abs(zmax))


@lru_cache(None)
def keep_report():
    """[(무엇, 처음 닿는 거리의 최댓값, 그 뒤 더 갔을 때 걸리는 부피의 최솟값)]"""
    s_, out, ts = statics(), [], steady()[::90]
    for n, a, b, sg in (("홈 바퀴는 앞으로 앞 받침에", WH, PL, 1), ("홈 바퀴는 뒤로 지레에", WH, LEV, -1), ("지레는 앞으로 앞 받침에", LEV, PL, 1), ("지레는 뒤로 캠에", LEV, CAM, -1),
                        ("걸쇠는 앞으로 지레의 귀에", CAT, LEV, 1), ("걸쇠는 뒤로 지레에", CAT, LEV, -1), ("손잡이 원판은 앞으로 가로 꼬치에", CK, CQ, 1), ("가로 꼬치는 앞으로 캠 굴대에", CQ, CAM, 1), ("캠은 앞으로 앞 받침에", CAM, PL, 1), ("캠은 뒤로 캠 축 꼬치 끝에", CAM, KX, -1), ("캠은 뒤로 가로 꼬치에", CAM, CQ, -1), ("가로 꼬치는 뒤로 손잡이 원판에", CQ, CK, -1), ("손잡이 원판은 뒤로 앞 받침에", CK, PL, -1)):
        z0, vs = 0.0, []
        for t in ts:
            d = solids(t)
            z = first_touch(d[a], d[b], sg * 3.0)
            z0 = max(z0, z)
            vs += [hit(up_(d[a], sg * (z + e)), d[b]) for e in (0.3, 0.8)]
        out.append((n, z0, min(vs)))
    return out


# ═════════════════ 놀음 ═════════════════
TILT_C = ((K.TURN_D - K.SKEWER_D) / 2 + HUB_C) / (P1 - C0)         # 캠(손잡이 원판과 한 몸처럼 돎)이 기우는 각(라디안): 뒤는 캠 축 꼬치, 앞은 앞 받침 구멍이 막음
TILT_L = (K.TURN_D - K.SKEWER_D) / (VS - HZ0)         # 지레
JOINTS = {frozenset(p) for p in [(CAM, LEV), (CAM, CAT), (CAM, ST), (CAM, KX), (CAM, PL), (CAM, CK), (CAM, CQ), (CK, CQ), (CK, PL), (LEV, CAT), (LEV, WH), (LEV, HX), (LEV, PL), (LEV, ST), (CAT, WH), (WH, PL)]}


def deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤)"""
    d = {k: (0.1, 0.1, 0.1) for k in FIXED}
    d["뒤판"] = d["바닥판"] = d[PL] = (0.0, 0.0, 0.0)
    c, l, bk = (K.TURN_D - K.SKEWER_D) / 2, (K.TURN_D - K.SKEWER_D) / 2, KB1 + 0.2 - KZ1
    d[CAM] = (c + TILT_C * 20, 0.3 + TILT_C * CAM_R, bk + TILT_C * CAM_R)
    d[CK] = d[CQ] = (HUB_C + TILT_C * (Z_TIP - P1), 0.5 + TILT_C * 34, bk + TILT_C * 34)
    fwd = min(0.3 + TILT_L * L, POCK[0][2] - STUD_TOP), min(0.3 + TILT_L * R_E, POCK[1][2] - EAR_TOP)      # 지레가 앞으로 기울면 핀 통이나 귀가 앞 받침에 닿아 멈춤
    d[LEV] = (l + TILT_L * 8, max(fwd) * 47.5 / R_E, V0 - C1)                  # 뒤로는 캠 앞면이 받침
    d[ST] = (l + TILT_L * 8, fwd[0], ST0 - CF)
    d[CAT] = (l + TILT_L * 8 + PIN_C * 2, fwd[1] * 47.5 / R_E + 0.45, V0 - C1 + 0.2)
    d[WH] = (BOSS_C, P0 - F1, F0 - PAD1 + V0 - C1)
    return d


@lru_cache(None)
def play_hits():
    """맞닿아 움직이는 짝 밖의 모든 쌍: 두 부품이 저마다 나쁜 쪽으로 움직인 몫을 한 부품에 몰아 실제 입체를 옮겨 봄. (겹친 부피의 최댓값, 어디, 살펴본 쌍)"""
    dl, worst, who, seen = deltas(), 0.0, "", set()
    for t in steady()[::40]:
        d = solids(t)
        for p, q in itertools.combinations(d, 2):
            if frozenset((p, q)) in JOINTS or (p in FIXED and q in FIXED) or not _bb_hit(d[p], d[q], 5.0) or d[p].min_gap(d[q], 5.0) >= 5.0:
                continue
            seen.add((p, q))
            side = dl[p][0] + dl[q][0]
            near = TILT_C * (CAM_R - math.hypot(H[0] - KC[0], H[1] - KC[1]) - SKR) if {p, q} == {CAM, HX} else 0.0      # 캠이 기울어 이 꼬치 자리에서 앞으로 나오는 몫은 테보다 작음
            for fz in (dl[p][1] + dl[q][2] - near, -(dl[p][2] + dl[q][1])):
                for k, z in itertools.product(range(8), (0.0, 0.5, 1.0)):
                    v = hit(d[p].translate((side * math.cos(k * math.pi / 4), side * math.sin(k * math.pi / 4), z * fz)), d[q])
                    if v > worst:
                        worst, who = v, f"{p}~{q}({t['u']:.0f}도)"
    return worst, who, sorted(seen)


def grips():
    """부품이 저마다 가장 멀리 놀 때 남는 물림(앞뒤 mm): 지레 핀과 하트 홈, 걸쇠 핀과 돌기, 걸쇠 이와 홈 바퀴"""
    d = deltas()
    return C1 - ST0 - d[ST][1] - 0.2, LUG1 - KN0 - d[CAT][1] - 0.2, min(G1, F1) - max(G0, F0) - d[CAT][1]


@lru_cache(None)
def lash():
    """입체로 잰 헛도는 각(도): 지레를 세워 두고 손잡이가 도는 각의 최댓값, 걸쇠가 물린 채 홈 바퀴가 도는 각의 최댓값"""
    a, b = 0.0, 0.0
    for t in steady()[::60]:
        d = movers({**t, "l": lam(t["u"])})
        turn = lambda x: hit(_place(cam_local(), 90.0 - t["u"] + x, *KC), d[ST]) > 1e-4   # noqa: E731,B023
        a = max(a, sum(_bis(lambda x, s_=s_: turn(s_ * x), 0.0, 8.0) for s_ in (1, -1)))
        if t["k"] > -0.5:
            d = movers(t)
            spin = lambda x: hit(_place(wheel_local(), t["Phi"] + x, *H), d[CAT]) > 1e-3   # noqa: E731,B023
            b = max(b, sum(_bis(lambda x, s_=s_: spin(s_ * x), 0.0, 6.0) for s_ in (1, -1)))
    return a, b


# ═════════════════ 앞에서 보이나 ═════════════════
def visible_share(target, covers):
    """앞에서 볼 때 가려지지 않은 넓이의 비율(glm)"""
    return float(target.difference(unary_union(covers)).area / target.area) if covers else 1.0


@lru_cache(None)


def seen():
    """앞에서 볼 때 가려지지 않은 몫(한 바퀴 평균, 최소): 걸쇠, 걸쇠의 이, 홈 바퀴의 테, 돌기(걸쇠를 드는 동안), 하트 홈(참고)"""
    out, plate, crank = {}, plate_plan(), circ(DISC_R, KC)
    for t in steady()[::20]:
        at = lambda q, a, c=H: affinity.translate(affinity.rotate(q, a, origin=(0, 0)), *c)   # noqa: E731
        l, u, ct = t["l"] + 90.0, 90.0 - t["u"], lambda q: affinity.rotate(q, t["k"], origin=E_)   # noqa: B023
        cat, wh, lev = at(ct(catch_plan()), l), at(wheel_plan(), t["Phi"]), at(lever_plan(), l)
        now = {"걸쇠": (cat, [plate, crank]), "걸쇠의 이": (at(ct(hook_plan()), l), [plate, crank]), "홈 바퀴의 테": (at(wheel_plan().difference(circ(RF - 5.0)), t["Phi"]), [plate, crank]),
               "하트 홈": (at(groove().difference(circ(SHO_R)), u, KC), [plate, crank, cat, wh, lev])}
        if t["k"] < K_FREE:
            now["걸쇠를 드는 돌기"] = (at(lug_plan(), u, KC), [plate, crank, cat, wh, lev])
        for k, q in now.items():
            out.setdefault(k, []).append(visible_share(*q))
    return {k: (float(np.mean(v)), float(np.min(v))) for k, v in out.items()}


# ═════════════════ 손가락 자리와 끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이 끝을 감싼 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것: (거리, 무엇, 각), 그리고 손잡이와 한 덩어리로 함께 도는 손잡이 원판까지의 거리(사이가 안 바뀌므로 n178 처럼 따로 잼)"""
    best, who, at, own = 40.0, "", 0.0, 40.0
    for t in steady()[::16]:
        d = solids(t)
        fz = _cyl(FING_D / 2, Z_TIP - FING_L, Z_TIP, *pol(CR, 90.0 - t["u"], KC), 48)
        arm = d.pop(CK) - _cyl(HAN_R + 0.05, Q1 + 0.01, Z_TIP + 1, *pol(CR, 90.0 - t["u"], KC))
        own = min(own, float(fz.min_gap(arm, 40.0)))
        for k, m in d.items():
            if not _bb_hit(fz, m, best):
                continue
            g = float(fz.min_gap(m, 40.0))
            if g < best:
                best, who, at = g, k, t["u"]
    return best, who, at, own


REACH_D = 7.5                                      # 가는 손가락(지름 10)이 눌린 굵기


@lru_cache(None)
def reach(part=0, of=1, dz=1.0):
    """실제 입체에 지름 REACH_D 공(가는 손가락 끝이 눌린 것: 더 굵은 손가락은 어떤 기울기로도 이 공이 간 데까지만 감)을 바깥에서 굴려 넣어 닿는 것: (살펴본 자세 수, 공이 닿은 움직이는 속 부품들, 속 부품까지 가장 가까운 거리)"""
    r, c = REACH_D / 2, cover_plan()
    win = box(*c.bounds).buffer(18.0, join_style=2)
    zc, ts, bad, near = np.arange(-1.0, P1 + 9.0, dz), steady()[::120][part::of], set(), 9.0
    lay = lambda ms: [unary_union([K.D.man_slice(m, float(z)).intersection(win) for m in ms]).buffer(0) for z in zc]   # noqa: E731
    for t in ts:
        d = solids(t)
        inner = {k: lay([d[k]]) for k in (WH, CAT, LEV, ST)}
        wall = lay([d[k] for k in (PL, CAM, CK, KX, HX, "뒤판", "바닥판")])
        fat = lambda g, i, q: unary_union([g[j].buffer(math.sqrt(max(q * q - (zc[j] - zc[i]) ** 2, 0.0)), 8) for j in range(len(zc)) if abs(zc[j] - zc[i]) < q and not g[j].is_empty])   # noqa: E731,B023
        free = [list(getattr(x, "geoms", [x])) for x in (win.difference(fat(wall, i, r - 0.05)) for i in range(len(zc)))]
        edge = win.boundary
        go = [(i, j) for i, x in enumerate(free) for j, g in enumerate(x) if not g.is_empty and (i == len(zc) - 1 or g.intersects(edge))]
        got = set(go)
        while go:
            i, j = go.pop()
            for i2 in (i - 1, i + 1):
                for j2, g in enumerate(free[i2]) if 0 <= i2 < len(zc) else ():
                    if (i2, j2) not in got and not g.is_empty and g.intersects(free[i][j]):
                        got.add((i2, j2))
                        go.append((i2, j2))
        for i in range(len(zc)):
            g = unary_union([free[a][b] for a, b in got if a == i])
            for k, m in inner.items():
                for j in range(len(zc)):
                    if g.is_empty or m[j].is_empty or abs(zc[j] - zc[i]) > r + near:
                        continue
                    q = math.hypot(g.distance(m[j]), zc[j] - zc[i]) - r
                    near = min(near, max(q, 0.0))
                    if q < 0.3:
                        bad.add(k)
    return len(ts), sorted(bad), near


# ═════════════════ 손가락 끼임: 공통 셈(scratch/pinch/PINCH-METHOD.txt 의 pinch_ref 그대로) ═════════════════
SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                         # 좁은 자리를 다시 볼 때의 점 간격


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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, pairs=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  pairs: 이 순서쌍만 셈(일을 여러 파이썬에 나눌 때만 씀. 셈은 그대로)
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
        if (pairs is not None and (a, b) not in pairs) or bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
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


def nip_bodies(more=0.0):
    """이름 -> (무엇과 함께 움직이나, 앞에서 본 실제 윤곽(구멍까지), 앞면 높이). more = 움직이는 부품을 부풀린 양(출력 오차)"""
    g = lambda q: q.buffer(more) if more else q   # noqa: E731
    arm = circ(DISC_R, n=128)
    ear = unary_union([circ(PIN_R, E_), affinity.translate(affinity.rotate(_ear(), ear_dir(), origin=(0, 0)), *E_)])
    return {"캠 원판": ("c", g(circ(CAM_R, n=128).difference(groove())), C1), "캠의 돌기": ("c", g(lug_plan()), LUG1), "캠 굴대의 턱": ("c", g(circ(SHO_R)), P0 - 0.3),
            "손잡이 원판": ("c", g(arm), Q1), "손잡이 원판 가운데": ("c", g(circ(HUB_Q)), QH), "손잡이": ("c", g(circ(HAN_R, (CR, 0))), Z_TIP),
            LEV: ("l", g(lever_plan()), V1), "지레의 핀 통": ("l", g(circ(5.3, (0.0, -L))), STUD_TOP), "지레의 막는 턱": ("l", g(stop_block()), G1 - 0.5), "지레의 귀": ("l", g(ear), EAR_TOP),
            CAT: ("g", affinity.translate(g(catch_plan()), -E_[0], -E_[1]), G1), WH: ("w", g(wheel_plan()), F1),
            PL: ("fix", plate_plan(), P1), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 54.0)}


INNER = (LEV, "지레의 핀 통", "지레의 막는 턱", "지레의 귀", CAT, WH)      # 앞 받침과 울타리 속에 든 몸(reach 로 못 닿음을 확인)
NP = 900                                           # 손잡이 0.5도마다 한 바퀴와 90도 더


@lru_cache(None)
def pinch(more=0.0, part=0, of=1, thin=False, dr=1):
    """{(가, 나): (누르는 힘, 캠 각, 벌어진 각, 점)}. 손은 손잡이의 가장 먼 자리를 밂. first=False: 다른 몸에 이미 덮인 자리도 빼지 않고 모두 셈. part, of: 짝을 나눠 맡음(셈은 그대로).
    thin: 가는 손가락(지름 10 이 7.5 로 눌림) 참고 값. dr = -1 은 거꾸로 돌릴 때"""
    global FING_D, SQUEEZE
    keep = FING_D, SQUEEZE
    FING_D, SQUEEZE = (10.0, 7.5) if thin else keep
    ts = track((0.0, 0.0), dr)[720:720 + NP]

    def where(gr, k):
        t = ts[k]
        if gr == "g":
            a = t["l"] + 90.0
            e = rot(E_, a)
            return (a + t["k"]) * DEG, (H[0] + e[0], H[1] + e[1])
        return {"c": ((90.0 - t["u"]) * DEG, KC), "l": ((t["l"] + 90.0) * DEG, H), "w": (t["Phi"] * DEG, H), "fix": (0.0, (0.0, 0.0))}[gr]
    bs = nip_bodies(more)
    two = [p for p in itertools.combinations(bs, 2) if bs[p[0]][0] != bs[p[1]][0]]
    mine = {q for i, p in enumerate(two) if i % of == part for q in (p, p[::-1])}
    r = pinch_ref(bs, where, NP, lambda a, b: np.full(NP, R_PUSH * 0.5 * DEG), cyclic=False, dirs=(1,), first=False, pairs=mine, squeeze=SQUEEZE)
    FING_D, SQUEEZE = keep
    return {k: (v["F"], ts[v["at"][0]]["u"], v["ang"], v["pt"]) for k, v in r.items()}


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


cam_make = lru_cache(None)(lambda: _flat(cam_local()))
plate_make = lru_cache(None)(lambda: _flat(plate_asm().rotate((180.0, 0.0, 0.0))))
lever_make = lru_cache(None)(lambda: _flat(lever_local()))
catch_make = lru_cache(None)(lambda: _flat(catch_local().rotate((180.0, 0.0, 0.0))))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
crank_make = lru_cache(None)(lambda: _flat(crank_local()))

PARTS = [
    dict(file="218-cam.stl", label="하트 홈 캠(굴대 한 몸)", count=1, make=cam_make, pose="납작한 뒷면을 바닥에 놓고 홈과 굴대가 위로 가게 뽑아요"),
    dict(file="218-plate.stl", label="앞 받침(발과 굵은 통 한 몸)", count=1, make=plate_make, pose="납작한 앞면을 바닥에 놓고 발 넷이 위로 서게 뽑아요"),
    dict(file="218-lever.stl", label="지레", count=1, make=lever_make, pose="납작한 뒷면을 바닥에 놓고 기둥들이 위로 서게 뽑아요"),
    dict(file="218-catch.stl", label="걸쇠", count=1, make=catch_make, pose="납작한 앞면을 바닥에 놓고 짧은 핀이 위로 서게 뽑아요"),
    dict(file="218-wheel.stl", label="홈 바퀴", count=1, make=wheel_make, pose="눈금이 있는 앞면이 위로 가게 눕혀 뽑아요"),
    dict(file="218-crank.stl", label="손잡이 원판(손잡이 한 몸)", count=1, make=crank_make, pose="팔각 구멍이 있는 납작한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_K, count=1, use="캠 축(뒤판에)", at=["K8"]),
    dict(len=SK_P, count=4, use="발 꼬치(앞 받침의 발을 지나 뒤판에)", at=list(FEET)),
    dict(len=SK_H, count=1, use="바퀴 축(앞 받침의 굵은 통 속에)", at=[]),
    dict(len=SK_CQ, count=1, use="가로 꼬치(손잡이 원판 옆구멍에 질러 캠 굴대에 거는 빗장)", at=[]),
    dict(len=SK_A, count=1, use="지레 핀(지레에 끼워 하트 홈 속으로)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 조립 길 ═════════════════
def show_pose():
    """앞 받침 묶음을 끼울 때와 그림의 자세: 지레가 가장 앞으로 온 때(D). 걸쇠가 홈에 물려 있음"""
    return steady()[0]


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t = statics(), show_pose()
    d = movers(t)
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    move = lambda m, oth, z0, step=0.5: max(hits(up_(m, z), oth) for z in np.arange(0.0, abs(z0) + 0.01, step) * math.copysign(1.0, z0))   # noqa: E731
    cur, out = [st["뒤판"], st["바닥판"]], []
    for n, m, z in ((KX, st[KX], 40.0), (CAM, d[CAM], 55.0)):
        out.append((n, move(m, cur, z, 1.0)))
        cur.append(m)
    # 책상에서: 지레 핀 꼬치(뒤에서), 걸쇠를 안쪽으로 젖혀 눈 핀에 끼우고 돌림
    lev = [d[LEV]]
    out.append((ST, move(d[ST], lev, -20.0)))
    lev.append(d[ST])
    out.append(("걸쇠를 눈 핀에", move(catch_at(KAP_IN, t["l"]), lev, 15.0, 0.25)))
    out.append(("걸쇠 돌리기", max(hits(catch_at(float(k), t["l"]), lev) for k in np.linspace(KAP_IN, K_STOP + 1.0, 60))))
    # 앞 받침에: 바퀴 축 꼬치, 홈 바퀴, 지레와 걸쇠(모두 뒤에서)
    pl = [st[PL]]
    for n, ms in ((HX, [st[HX]]), (WH, [d[WH]]), ("지레와 걸쇠", [d[LEV], d[ST], d[CAT]])):
        out.append((n, max(move(m, pl, -25.0) for m in ms)))
        pl += ms
    out.append(("앞 받침 묶음", max(move(m, cur, 45.0) for m in pl)))
    cur += pl
    for n in FT.values():
        out.append((n, move(st[n], cur, 40.0, 1.0)))
        cur.append(st[n])
    out.append((CK, move(d[CK], cur, 25.0)))
    a = 90.0 - t["u"]
    side_ = lambda y: d[CQ].translate((-y * math.sin(a * DEG), y * math.cos(a * DEG), 0.0))   # noqa: E731
    out.append((CQ, max(hits(side_(float(y)), cur + [d[CK]]) for y in np.arange(0.0, 40.1, 1.0))))      # 옆에서 밀어 넣음
    return out


@lru_cache(None)
def ear_cover():
    """걸쇠 눈의 귀가 걸쇠를 덮는 넓이(제곱 mm): (일하는 동안의 최소, 끼우는 각에서)"""
    ear = affinity.translate(affinity.rotate(_ear(), ear_dir(), origin=(0, 0)), *E_)
    eye = catch_plan().difference(catch_key())
    one = lambda k: affinity.rotate(eye, k, origin=E_).intersection(ear).area   # noqa: E731
    return min(one(k) for k in np.arange(K_STOP, 1.0, 1.0)), one(KAP_IN)


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{a} mm {c}개" for a, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
_M = __name__ != "__main__"                          # 나눠 맡은 셈(run_jobs)에는 학생 글이 필요 없음
MV = motion() if _M else (60.0, 30.0, -30.0, 0, 0, 0, 0)
MV_B = motion(0.0, 0.0, -1) if _M else MV
MV_T = motion(-0.3, -0.3) if _M else MV                # 걸쇠와 바퀴가 한쪽 0.3 mm 씩 가늘게 뽑혔을 때
LASH = lash() if _M else (0.0, 0.0)

GUIDE = dict(
    principle="손잡이를 시계 방향으로만 계속 돌려도 홈 바퀴는 나아갔다가 조금 되돌아오기를 되풀이하며 한 칸씩 가요. 캠은 축과 함께 돌면서 다른 부품을 밀어 움직이는 판이에요. 이 캠에는 하트 모양 홈이 있고, 지레 끝의 핀이 그 홈 속에 들어 있어요. "
              "캠이 돌면 핀이 축에서 멀어졌다 가까워졌다 해서 지레가 왔다 갔다 해요. 지레에 달린 걸쇠는 제 무게로 내려와 홈 바퀴의 홈에 걸려요. 걸쇠가 걸려 있는 동안에는 홈 바퀴가 지레를 따라 돌아요. "
              "지레가 끝까지 가면 캠의 돌기가 걸쇠를 들어 올려요. 그동안 홈 바퀴는 쉬고, 걸쇠는 한 칸 옆의 홈에 다시 걸려요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"{SK_K} mm 꼬치 1개를 뒤판 K8 구멍에 앞에서 꽂아요. 뒤로 종이 스무 장 두께쯤 나오게 해요. 캠을 하트 홈이 앞을 보게 꼬치에 끝까지 끼워요. 캠의 구멍은 앞이 막혀 있어서 꼬치 끝에 걸려 멈춰요. 캠과 뒤판 사이는 종이 열여덟 장 두께쯤 떠요. 캠이 가볍게 돌아야 해요.",
        f"책상에서 지레를 준비해요. {SK_A} mm 꼬치 1개를 지레의 납작한 뒷면에서 구멍 끝까지 밀어 넣어요. 이것이 하트 홈에 들어갈 핀이에요. 지레의 반대쪽 끝에는 귀(옆으로 나온 작은 혀)가 달린 기둥이 있어요. 걸쇠의 구멍을 귀에 맞춰 끼우고, 걸쇠 이가 지레의 굵은 구멍 바깥쪽으로 가게 돌려요.",
        f"앞 받침을 납작한 면이 아래로 가게 책상에 놓아요. {SK_H} mm 꼬치 1개를 굵은 통 가운데 구멍에 책상에 닿을 때까지 밀어 넣어요. 홈 바퀴를 눈금이 아래로 가게 굵은 통에 끼워요. 그다음 지레의 가운데 구멍을 굵은 통 속 꼬치에 끼워요. 걸쇠 이가 홈 바퀴의 홈 하나에 들어가게 맞추면서 끝까지 내려요. 이제 걸쇠는 지레의 귀에서 빠질 수 없어요.",
        f"손으로 지레를 받치고 묶음 전체를 뒤집어 캠 앞에 대요. 캠의 굴대가 앞 받침 가운데 구멍을 지나고, 지레 핀이 하트 홈에 들어가야 해요. 핀이 홈에 안 들어가면 캠을 천천히 돌려 맞춰요. {SK_P} mm 꼬치 4개를 발 구멍을 지나 {'·'.join(FEET)} 구멍에 꽂아요. 뒤로 종이 스무 장 두께쯤 나오게 해요.",
        f"손잡이 원판의 팔각 구멍을 캠 굴대의 팔각 끝에 끼워요. 원판 가운데 통의 옆 구멍과 굴대의 파인 데가 한 줄로 맞아야 해요. 안 맞으면 원판을 빼서 한 모씩 돌려 끼워요. {SK_CQ} mm 꼬치 1개를 옆 구멍에 끝까지 질러요. 원판 앞면에 바싹 붙어 들어가요. 양옆으로 조금씩 나오면 돼요. 이제 캠과 손잡이가 빠지지 않아요. 손잡이를 시계 방향으로 천천히 돌려요. 한 바퀴 돌 때마다 홈 바퀴가 두 칸 가고 한 칸 되돌아와요. 굵은 세모 눈금을 보며 세어 보세요. 그다음 창으로 걸쇠를 보세요. 걸쇠가 돌기에 들려 옆 홈으로 옮겨 가는 때를 찾아보세요.",
    ],
    ask=[
        "손잡이를 세 바퀴 돌리면 굵은 세모 눈금은 어디쯤 가 있을까요? 먼저 짐작하고 돌려 보세요.",
        "홈 바퀴가 쉬는 동안 걸쇠는 무엇을 하고 있나요? 창으로 보면서 말해 보세요.",
        "손잡이를 거꾸로 돌리면 홈 바퀴는 어떻게 되나요? 걸쇠가 언제 들리고 언제 걸리는지 견주어 보세요.",
    ],
    simplify=[
        f"홈 수: 3D 모델의 바퀴는 홈이 여덟이라 45도 되돌아오고 90도 나아가요. 여기서는 열둘로 늘려 한 칸이 30도예요. 되돌아오는 각과 나아가는 각이 하나 대 둘인 것과, 한 바퀴에 한 칸 나아가는 것은 똑같아요. 여덟 칸이면 지레가 92도나 흔들려야 해서 하트 홈이 너무 가팔라져요. 지레 길이와 축 자리를 여러 가지로 바꾸어 셈해 봐도, 뽑은 부품의 거친 면에서는 핀이 끼어 멈췄어요.",
        f"하트 홈 모양: 지레가 흔들리는 각이 92도에서 {L_D - L_E:.1f}도로 줄어서 하트가 더 둥글어요. 3D 모델의 지레는 늘 고른 빠르기로 움직이는데, 여기서는 방향을 바꿀 때만 천천히 멈추고 천천히 떠나요. 이것도 핀이 끼지 않게 하려고 그랬어요.",
        f"나아가는 때: 3D 모델은 손잡이 반 바퀴 동안 나아가고, 반의 반 바퀴 동안 쉬고, 반의 반 바퀴 동안 되돌아와요. 여기서도 차례는 같아요. 다만 틈과 빠르기 때문에 되돌아오기 시작하는 때가 조금 늦어요.",
        f"실제로 도는 각: 부품 사이에 틈이 있어서 바퀴는 60도 대신 {MV[0]:.0f}도쯤 가고, 30도 대신 {MV[1]:.0f}도쯤 되돌아와요. 한 바퀴 돌고 남는 각은 꼭 30도라서 여러 번 돌려도 어긋나지 않아요. 부품이 가늘게 뽑히면 틈이 커져서 {MV_T[0]:.0f}도쯤 가고 {MV_T[1]:.0f}도쯤 되돌아와요. 그래도 남는 각은 30도예요.",
        f"크기: 캠의 지름은 {2 * CAM_R:.0f} mm, 홈 바퀴의 지름은 {2 * RF:.0f} mm 예요. 지레 길이와 두 축 사이의 거리까지 3D 모델과 같은 비율이에요.",
        "롤러: 3D 모델은 홈 바퀴와 함께 도는 롤러가 종이를 보내요. 여기서는 홈 바퀴 앞을 받침이 막고 있어서 롤러를 만들지 않았어요. 롤러가 도는 각은 홈 바퀴의 눈금이 도는 각과 똑같아요.",
        f"보는 창: 3D 모델은 걸쇠와 홈 바퀴 앞이 트여 있어요. 여기서는 손가락이 끼지 않게 받침이 앞을 덮고, 폭 {SLOT_W:g} mm 의 좁은 창 여러 개로 들여다봐요. 걸쇠의 이가 지나는 길은 한 줄로 길게 틔웠어요. 3D 모델에서 걸쇠가 걸리고 들리는 것을 알려 주는 작은 등은 만들지 않았어요.",
        "앞뒤 차례: 3D 모델은 지레가 홈 바퀴의 앞에 있어요. 여기서는 지레가 홈 바퀴의 뒤에 있어요. 그래야 걸쇠와 홈이 앞에서 잘 보여요.",
        "캠의 돌기: 3D 모델의 돌기는 짧은 혹이에요. 여기서는 양 끝이 비탈인 긴 띠로 만들었어요. 천천히 돌려도 걸쇠가 먼젓번 홈에 도로 빠지지 않고, 거꾸로 돌려도 걸리지 않아요.",
        f"걸쇠: 뒤로 나온 핀을 걸쇠 이 가까이로 옮겼어요. 3D 모델에서는 지레에서 97도 자리인데 여기서는 {A_N:.0f}도 자리예요. 핀의 지름은 비율대로면 3.4 mm 인데 부러지지 않게 {2 * KN_R:.0f} mm 로 했어요. 걸쇠가 바퀴를 밀 때 저절로 들리지 않게 홈과 이도 조금 기울였어요. 너무 들리지 않게 막는 턱도 더했어요.",
        "앞 받침: 3D 모델은 홈 바퀴 축을 앞쪽 받침이 잡아요. 여기서는 받침 하나가 두 축을 모두 잡아요. 홈 바퀴는 축 꼬치가 아니라 받침의 굵은 통에 끼워져 있어요. 그래야 바퀴가 제 무게로 가만히 멈춰 있어요. 받침은 움직이는 부품을 덮고 둘레에 울타리를 둘러서 손가락이 들어가 끼지 않게 해요.",
        "받침 팔의 길이: 3D 모델의 설계표에는 1.10으로, 화면을 만드는 값에는 1.01로 적혀 있어 서로 조금 달라요. 여기서는 받침 모양을 새로 만들어서 어느 쪽도 쓰지 않았어요.",
        "손잡이: 3D 모델에는 손잡이가 없고 축이 돌아요. 여기서는 축이 멈춰 있고 캠과 손잡이 원판이 함께 돌아요. 손가락이 끼지 않게 둥근 원판으로 만들었어요. 원판은 가로 꼬치로 캠에 걸어 두어요.",
        f"헛도는 양: 핀과 하트 홈 사이의 틈 때문에 손잡이가 방향을 바꿀 때 {LASH[0]:.1f}도쯤 헛돌아요. 걸쇠가 걸려 있어도 홈 바퀴는 {LASH[1]:.1f}도쯤 흔들려요.",
        f"거꾸로 돌리면: 걸리지 않고 돌아가요. 다만 홈 바퀴는 {MV_B[0]:.0f}도쯤 갔다가 그대로 되돌아와서 나아가지 못해요.",
        "빨리 돌리면: 걸쇠는 3D 모델처럼 제 무게로만 내려와요. 그래서 뒤판을 세워 놓고 써요. 눕히거나 뒤집으면 걸쇠가 안 내려와요. 1초에 한 바퀴보다 천천히 돌리는 것이 좋아요. 계산으로는 1초에 두 바퀴까지 홈을 놓치지 않지만, 실제로는 더 튈 수 있어요.",
    ],
    note="벽을 네 겹 이상, 채움을 15퍼센트 이상으로 뽑아요. 모든 부품을 같은 설정으로 뽑으면 돼요. 걸쇠와 홈 바퀴를 서로 다른 색으로 뽑으면 창으로 잘 보여요. 홈 바퀴에는 눈금이 있어요. 굵은 세모 눈금 하나를 따라가면 몇 칸 갔는지 알기 쉬워요. 그림에서는 그 눈금을 빨갛게 그렸어요. 여섯 부품 모두 서포트가 필요 없어요. 이 기계는 217 하트 캠 홈과 같은 기계예요. 지레, 걸쇠, 홈 바퀴 세 부품과, 가로 꼬치를 뺀 꼬치 7개가 똑같아요. 217 을 이미 만들었으면 캠, 앞 받침, 손잡이 원판 세 가지만 새로 뽑고 25 mm 꼬치 1개만 더 자르면 돼요. 캠은 하트 홈이 같고 굴대만 더 굵어요. 넓은 손잡이 원판을 손바닥으로 눌러도 부러지지 않게 하려고요. 217 은 하트 홈이, 218 은 걸쇠와 홈 바퀴가 잘 보여요. 걸쇠가 뻑뻑하면 제 무게로 안 내려와요. 걸쇠를 끼운 뒤 손가락으로 들었다 놓아서 바로 떨어지는지 보세요.",
)


# ═════════════════ 검사 ═════════════════
def extent():
    bs = [m.bounding_box() for t in steady()[::30] for m in movers(t).values()] + [plate_asm().bounding_box()]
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


GROWS, N_PART = (0.0, 0.3, -0.3), 3
FATS = ((0.3, 0.3), (0.3, 0.0), (0.0, 0.3), (-0.3, -0.3))
SPEEDS, BOUNCE, MUF = (1.0, 2.0), (0.0, 0.3, 0.5), MUS + (0.77,)
BACKS = (20, 80, 140, 200, 260, 320)
LOADS = ("{m: hand_need(m, 1.0) for m in (0.2, 0.3, 0.5)}", "{(m, z): hand_need(m, 0.0, z) for m in (0.5, 0.77) for z in (0.0, 2.0)}")
JOBS = tuple((f"pinch({g}, {i}, {N_PART}, {t}, {d})",) for g, t in [(g, False) for g in GROWS] + [(0.0, True)] for i in range(N_PART) for d in (1, -1)) + tuple((f"reach({i}, 3)",) for i in range(3)) + (
    ("turn_back()",), ("overlaps(1, 0, 2)", "assembly_path()"), ("overlaps(1, 1, 2)", "_walls()", "ear_cover()"), ("overlaps(-1)",), ("play_hits()", "extent()"), ("finger_scan()", "seen()"), ("keep_report()", "grips()"),
    *(tuple(f"motion({a}, {b}, {d})" for d in (1, -1)) for a, b in FATS), *((f"track_shift({f}, {d})",) for f in (0.0, 0.3) for d in (1, -1)),
    ("lock_mu()", "orig_lock()", "hold_margin()", "stress_rows()", "anchor_pull()", *LOADS),
    *(tuple(f"fast({h}, {m}, {e})" for e in BOUNCE) for h in SPEEDS for m in MUF), *((f"fast(1.0, 0.3, 0.5, back={b})",) for b in BACKS))


def _job(j):
    j, tr = j
    env = {**os.environ, "MM507_TRACK218": tr, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "PYTHONDONTWRITEBYTECODE": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    q = subprocess.run([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env)
    if q.returncode:
        raise RuntimeError(f"셈이 멈춤: {j}")
    return pickle.loads(q.stdout)


@lru_cache(None)
def run_jobs():
    """오래 걸리는 셈을 다른 파이썬 일곱에 나눠 맡김(셈과 범위는 그대로). 꼬치 굵기는 환경 변수로 넘김"""
    out = {}
    with tempfile.TemporaryDirectory() as tmp:
        tr = os.path.join(tmp, "track.pkl")
        with open(tr, "wb") as f:
            pickle.dump({d: track((0.0, 0.0), d) for d in (1, -1)}, f)
        with ThreadPoolExecutor(7) as pool:
            for r in pool.map(_job, [(j, tr) for j in JOBS]):
                out.update(r)
    return out


def pinch_all(job, g, thin):
    r = {}
    for i in range(N_PART):
        for d in (1, -1):
            for k, v in job[f"pinch({g}, {i}, {N_PART}, {thin}, {d})"].items():
                if v[0] > r.get(k, (0.0,))[0]:
                    r[k] = v
    return r


def check():
    rows, job = [], run_jobs()
    add = lambda n, ok, tx: rows.append(K.row(n, bool(ok), tx))   # noqa: E731
    S_, holes = GUIDE["steps"], ("K8",) + FEET
    lo_x, hi_x, lo_y, hi_y = job["extent()"]
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품이 뒤판 안", all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP,
        f"캠 축 K8, 발 {'·'.join(FEET)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    b, f, net, kk, sw = MV[:5]
    add("움직임: 손잡이 한 바퀴에 60도 나아가고 30도 되돌아와(2 대 1) 꼭 한 칸(30도) 남음. 실제 윤곽을 맞대어 두 바퀴 넘게 돌림", abs(b - 60) <= 1.0 and abs(f - 30) <= 1.0 and abs(net + PITCH) < 0.01,
        f"나아감 {b:.2f}, 되돌아옴 {f:.2f}, 남은 각 {abs(net):.3f}도. 지레가 흔든 각 {sw:.1f}, 걸쇠가 가장 들린 각 {-kk:.1f}도(이가 바퀴 테를 벗어나는 각 {-K_FREE:.1f}). 원본은 홈 여덟에 90도와 45도")
    add("거꾸로 돌려도 안 걸림(홈 바퀴는 제자리로 되돌아옴)", abs(MV_B[2]) < 0.05 and MV_B[3] > K_STOP, f"나아감 {MV_B[1]:.1f}도, 한 바퀴 뒤 {MV_B[2]:.3f}도, 걸쇠가 들린 각 {-MV_B[3]:.1f}도(막는 턱 {-K_STOP:g})")
    tb, bk = job["turn_back()"], [job[f"fast(1.0, 0.3, 0.5, back={b})"] for b in BACKS]
    add("돌리다 아무 데서나 손을 되돌려도 안 걸림(20도마다 거기서 거꾸로 한 바퀴, 다시 앞으로 한 바퀴)", tb[1] <= TOL_V and tb[0] > K_STOP + 1.0 and tb[3] <= 0.5 and all(q[2] < 1e-3 for q in bk),
        f"{tb[2]}자리, 걸쇠와 바퀴의 겹침 최대 {tb[1]:.4f} 세제곱 mm(정말 걸리면 2 를 넘음), 바퀴가 지레보다 더 튄 각 최대 {tb[3]:.2f}도(건너뛰어 풀린 것이 아님), 걸쇠가 가장 들린 각 {-tb[0]:.1f}도(막는 턱 {-K_STOP:g}). "
        f"다른 셈(두 강체가 부딪는 흉내, 1초 한 바퀴, 되돌리는 자리 {len(bk)}곳)으로도 못 비켜난 자세 없음: 남은 겹침 넓이 최대 {max(q[2] for q in bk):.6f} 제곱 mm")
    ft = {(a, c, d): job[f"motion({a}, {c}, {d})"] for a, c in FATS for d in (1, -1)}
    sh = {(f, d, e): v for f in (0.0, 0.3) for d in (1, -1) for e, v in job[f"track_shift({f}, {d})"].items()}
    ok = all(abs(v[2] + (PITCH if k[2] > 0 else 0)) < 0.05 for k, v in ft.items()) and all(abs(v + (PITCH if k[1] > 0 else 0)) < 0.05 for k, v in sh.items()) and CLR >= 0.3 and 2 * HCLR >= 0.8
    add("통통하거나 가늘게 뽑혀도, 축이 어긋나도 돌아가고 한 바퀴에 꼭 한 칸 남음(윤곽 한쪽 0.3 mm 굵거나 가늘 때, 두 축이 0.3 mm 가깝거나 멀 때, 둘이 겹칠 때. 0.5도마다 두 바퀴, 두 방향)", ok,
        "한 바퀴에 남는 각(나아간 각): " + ", ".join(f"걸쇠 {k[0]:g}·바퀴와 돌기 {k[1]:g} {'시계' if k[2] > 0 else '반시계'} {abs(v[2]):.2f}({v[0]:.1f})" for k, v in ft.items()) + ". 축 사이가 어긋날 때 남는 각: "
        + ", ".join(f"{'가까움' if k[2] < 0 else '멂'}·부풂 {k[0]:g}·{'시계' if k[1] > 0 else '반시계'} {abs(v):.2f}" for k, v in sh.items()) + f"도. 지레 핀과 하트 홈의 틈은 한쪽 {CLR:g} mm")
    o = [job["overlaps(1, 0, 2)"], job["overlaps(1, 1, 2)"], job["overlaps(-1)"]]
    v = max(o)
    add("실제 입체끼리 겹침 0(한 바퀴 넘게, 두 방향)", v[0] <= TOL_V, f"2도마다 {o[0][2] + o[1][2]}자세와 거꾸로 {o[2][2]}자세, 모든 부품·꼬치·뒤판·바닥판 쌍의 겹침 최대 {v[0]:.4f} 세제곱 mm {v[1]}")
    (pv, pw, seen_), gr = job["play_hits()"], job["grips()"]
    dl = deltas()
    add("놀음: 두 부품이 저마다 나쁜 쪽으로 움직여도 이웃과 안 닿고, 핀과 이가 0.5 mm 넘게 물려 있음", pv <= TOL_V and min(gr) >= 0.5,
        f"겹침 최대 {pv:.4f} {pw}. 5 mm 안의 쌍: " + ", ".join(f"{p}~{q}" for p, q in seen_) + ". 움직이는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {q[0]:.1f}·{q[1]:.1f}·{q[2]:.1f}" for k, q in dl.items() if max(q) > 0.15)
        + f". 가장 놀 때 남는 물림: 지레 핀과 하트 홈 {gr[0]:.1f}, 걸쇠 핀과 돌기 {gr[1]:.1f}, 걸쇠 이와 바퀴 {gr[2]:.1f} mm")
    (lm, lu, _), each = job["lock_mu()"]
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", min(lm, *each) >= LOCK_NEED,
        f"모든 접촉에 같은 마찰, 지레 핀의 끝 모서리만 닿고 지레 구멍은 두 끝만 닿을 때: 하트 홈과 지레 {lm:.3f}(캠 각 {lu:.1f}도). 손이 손잡이를 미는 열여섯 경우(가까이·끝 7.5 mm 안·맨 끝·원판 테 곱하기 곧게·축 쪽 15도·뒤 15도·앞 15도) "
        + "·".join(f"{x:.2f}" for x in each) + f". 원본 각과 홈 수(여덟) 그대로면 {job['orig_lock()']:.2f} 에서 잠김")
    n0, n2 = (job[q] for q in LOADS)
    add("손 10 뉴턴으로 넉넉히 돌아감(홈 바퀴 테에 1 뉴턴 짐, 마찰 0.5 에서 1.5배 이상)", all(x * 1.5 <= HAND for x in n0.values()), "가장 나쁜 자리·나쁜 손 방향에서 드는 힘: " + ", ".join(f"마찰 {m} {x:.2f} 뉴턴" for m, x in n0.items()))
    add("1초에 두 바퀴로 돌려도 돌아감(부품 무게와 빨라짐까지, 여유는 마찰 0.5 에서 5배·0.77 에서 1.1배 이상)", all(x * (5.0 if m == 0.5 else 1.1) <= HAND for (m, _), x in n2.items()),
        ", ".join(f"마찰 {m} {'1초 두 바퀴' if z else '천천히'} {x:.2f} 뉴턴" for (m, z), x in n2.items()))
    hm, shut = job["hold_margin()"]
    add("제 무게로 하는 일(원본도 그러함): 걸쇠가 닫히는 힘과 홈 바퀴가 가만히 있는 힘이 마찰 0.5 에서 5배, 0.77 에서 1.1배 이상", hm[0.5] >= 5 and hm[0.77] >= 1.1 and shut[0.5] >= 5 and shut[0.77] >= 1.1,
        "걸쇠가 끄는 힘보다 바퀴가 버티는 힘이 " + ", ".join(f"마찰 {m} {x:.1f}배" for m, x in hm.items()) + "; 걸쇠 무게가 눈의 마찰보다 " + ", ".join(f"마찰 {m} {x:.1f}배" for m, x in shut.items()) + ". 바퀴는 채움 15퍼센트 무게, 걸쇠는 꽉 찬 무게(둘 다 불리한 쪽)")
    fs = {(h, m, e): job[f"fast({h}, {m}, {e})"] for h in SPEEDS for m in MUF for e in BOUNCE}
    add("빨리 돌려도(1초에 한 바퀴, 두 바퀴) 걸쇠가 홈을 안 놓침(마찰 0.2·0.3·0.5·0.77, 되튐 계수 0·0.3·0.5 모두)", all(abs(x + PITCH) < 1.0 for v in fs.values() for x in v[0]),
        "걸쇠와 바퀴를 저마다 강체로 두고 떨어짐·부딪음·되튐·마찰을 1바퀴 2880 걸음으로 흉내. " + "; ".join(f"1초 {h:g}바퀴: 한 바퀴마다 간 각 {min(abs(x) for x in q):.1f}~{max(abs(x) for x in q):.1f}도, 걸쇠가 가장 들린 각 {-min(v[1] for k, v in fs.items() if k[0] == h):.1f}도" for h in SPEEDS for q in [[x for k, v in fs.items() if k[0] == h for x in v[0]]]) + f" (경우 {len(fs)})")
    kp, cv = job["keep_report()"], job["ear_cover()"]
    add("손으로 당겨도 안 빠짐: 모양이 막음(입체를 옮겨 처음 닿는 곳부터)", all(z < 1.0 and x > 0.3 for _, z, x in kp) and min(C1 - ST0, LUG1 - KN0) - Q0 + P1 >= 0.5 and cv[0] > 3.0 and cv[1] < 0.01,
        "; ".join(f"{n} {z:.2f} mm 에서 닿고 {x:.2f}" for n, z, x in kp) + f" 세제곱 mm 넘게 걸림. 캠 축 꼬치가 뒤로 밀려도 손잡이 원판이 앞 받침에 닿아 캠은 {Q0 - P1:.1f} mm 넘게 못 가고, 그때도 지레 핀은 {C1 - Q0 + P1 - ST0:.1f}, 돌기는 {LUG1 - Q0 + P1 - KN0:.1f} mm 물림. 귀가 덮는 넓이 최소 {cv[0]:.1f} 제곱 mm, 끼우는 각에서만 {cv[1]:.2f}(그 각은 홈 바퀴가 막음). 앞 받침은 발 꼬치 넷이 잡음")
    st, F, T = job["stress_rows()"]
    add(f"부러지지 않음(마찰 0.2·0.3·0.5, 1도마다, 돌아서는 각 둘레는 0.1도마다): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(s_ <= l_ for _, s_, l_ in st),
        f"경우: 지레나 바퀴를 붙잡고 손잡이의 가장 먼 자리를 10 뉴턴으로 억지로 밂(지레 핀 {F:.0f} 뉴턴, 걸쇠 이 {T / CATCH_ARM:.0f} 뉴턴), 걸쇠를 손으로 당김, 캠 테·돌기·앞 받침·울타리를 50 뉴턴으로 밀거나 누름, 손잡이 원판의 테를 50 뉴턴으로 누르거나 당김(누르면 원판이 앞 받침에 가장 세게 {disc_touch()[0]:.0f} 뉴턴으로 닿고, 당기면 건너편 테가 {disc_touch()[2]:.1f} mm 남기고 안 닿음), 손잡이를 50 뉴턴으로 붙잡고 캠을 비틂. 판은 벽 네 겹과 위아래 네 층만 세고 속은 빈 것으로 봄. " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in st))
    ap_ = job["anchor_pull()"]
    add(f"뒤판에 꽂은 꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", ap_ <= PEG_PULL / 1.1, f"발 꼬치 {ap_:.1f} 뉴턴. 캠과 손잡이를 앞으로 당겨도 앞 받침이 막아 발 꼬치가 받음. 캠 축 꼬치는 눌리기만 함. 손 10 뉴턴은 비스듬한 쪽까지 26방향")
    g, who, at, own = job["finger_scan()"]
    grip = Z_TIP - Q1
    add(f"손잡이: 축에서 18 mm 이상, 통 길이 8 mm 이상, 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR >= 18 and grip >= 8 and Z_TIP <= TIP and g >= FING_NEED, f"축에서 {CR:g}, 통 길이 {grip:.1f}, 끝 {Z_TIP:.1f}, 가장 가까운 것 {who} {g:.1f} mm({at:.0f}도). 손잡이와 한 덩어리라 사이가 안 바뀌는 손잡이 원판까지는 {own:.1f}")
    pn, thin = [(e, pinch_all(job, e, False)) for e in GROWS], pinch_all(job, 0.0, True)
    rc = [job[f"reach({i}, 3)"] for i in range(3)]
    shut_ = all(not q[1] for q in rc) and min(q[2] for q in rc) >= 1.0
    out_ = lambda r: {k: v for k, v in r.items() if not (shut_ and (k[0] in INNER or k[1] in INNER))}   # noqa: E731
    say = lambda r, m=5: "; ".join(f"{a}~{c} {x[0]:.1f} 뉴턴({x[1]:.0f}도, 벌어진 각 {x[2]:.0f}도)" for (a, c), x in sorted(r.items(), key=lambda q: -q[1][0])[:m]) or "눌리는 자리 없음"   # noqa: E731
    add(f"손가락 끼임(공통 셈법): 손가락(지름 16)이 들어갔다가 12 까지 눌리는 자리 모두 {PINCH_LIM:.1f} 뉴턴 아래", all(x[0] < PINCH_LIM for _, r in pn for x in out_(r).values()),
        "두 방향 저마다 0.5도씩 450도, 모든 쌍. 속 부품(지레·걸쇠·홈 바퀴)은 앞 받침과 울타리 속이라 손가락이 못 닿음을 다음 줄처럼 입체로 확인하고 판정에서 뺌. " + " / ".join(f"{'치수 그대로' if not e else f'움직이는 부품이 {abs(e)} mm ' + ('굵을 때' if e > 0 else '가늘 때')}: {say(out_(r))}. 하나도 안 빼면 가장 큰 값 {say(r, 1)}" for e, r in pn)
        + f" / 참고(판정에 안 넣음) 가는 손가락(지름 10 이 7.5 까지): {say(out_(thin), 3)}. 하나도 안 빼면 {say(thin, 2)}")
    add("손가락이 속에 못 들어감: 홈 바퀴·걸쇠·지레·지레 핀에 안 닿음(실제 입체의 틈으로 지름 7.5 공을 굴려 넣음)", shut_,
        f"{sum(q[0] for q in rc)}자세, 1 mm 층마다. 공은 지름 10 손가락이 눌린 굵기라 더 굵은 손가락은 어떤 기울기로도 더 못 들어감. 속 부품까지 가장 가까이 {min(q[2] for q in rc):.1f} mm. 보는 창 폭 {SLOT_W:g}, 울타리와 캠 앞면 사이 {SK0 - C1:.1f}, 울타리와 뒤판 사이 {SK1:g} mm")
    sn = job["seen()"]
    add("앞에서 요점이 보임(한 바퀴 평균 절반 넘게): 걸쇠, 걸쇠의 이, 홈 바퀴의 테, 걸쇠를 드는 돌기", all(x[0] >= 0.5 for k, x in sn.items() if k != "하트 홈"), ", ".join(f"{k} 평균 {x[0] * 100:.0f}퍼센트(가장 가려질 때 {x[1] * 100:.0f})" for k, x in sn.items()) + ". 하트 홈은 참고(217 의 요점)")
    ap = job["assembly_path()"]
    w = max(x for _, x in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음(실제 입체를 움직임)", w <= TOL_V, ", ".join(f"{n} {x:.3f}" if x > TOL_V else n for n, x in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    wl = job["_walls()"]
    lay = {"캠 홈 바닥": CF - C0, "지레": V1 - V0, "걸쇠": G1 - G0}
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL and min(lay.values()) >= K.MIN_WALL, ", ".join(f"{q['label'].split('(')[0]} {f"{wl[q['file']]:.2f}" if wl[q['file']] < 99 else '구멍 없음'}" for q in PARTS) + ". 앞뒤로 얇은 곳: " + ", ".join(f"{k} {x:.1f}" for k, x in lay.items()))
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 캠 축 꼬치는 캠 속에서 끝나고 나머지는 앞 받침 앞면을 안 넘음, 가로 꼬치는 손잡이 원판 양옆으로 나와 뺄 수 있음", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and 1.5 <= -K.BOARD_T - SK_BACK <= 2.5 and KZ1 < KB1 and PZ1 < P1 and HZ1 <= P1 + 1e-9 and SK_CQ / 2 > math.sqrt(HUB_Q ** 2 - CQX ** 2) + 0.5,
        f"{CUT_TXT}; 뒤로 {-K.BOARD_T - SK_BACK:.1f}, 캠 축 꼬치 앞 끝 {KZ1:.1f}(캠 속 구멍 끝 {KB1:.1f}), 발 꼬치 앞 끝 {PZ1:.1f}·바퀴 축 {HZ1:.1f}(앞 받침 앞면 {P1:g}), 가로 꼬치가 양옆으로 {SK_CQ / 2 - math.sqrt(HUB_Q ** 2 - CQX ** 2):.1f}")
    msgs, ok = [], True
    for q in PARTS:
        m = q["make"]()
        bb, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh, wt = float(ar[(nz < -0.72) & (zc > 0.05)].sum()), _watertight(m)
        ok = ok and wt and oh < 1.0 and max(bb[3] - bb[0], bb[4] - bb[1]) <= K.BED - 6 and abs(bb[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{q['label'].split('(')[0]} {bb[3] - bb[0]:.0f}, {bb[4] - bb[1]:.0f}, 높이 {bb[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    cut = sorted((int(x), int(y)) for x, y in re.findall(r"(\d+) mm (\d+)개", S_[0]))
    used = {}
    for t_ in S_[1:]:
        for x, y in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x)] = used.get(int(x), 0) + int(y)
    texts = [GUIDE["principle"], GUIDE["note"]] + S_ + GUIDE["ask"] + GUIDE["simplify"] + [q["label"] + " " + q["pose"] for q in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa", "@@")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and dict(cut) == used and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and 5 <= len(S_) <= 9 and all(h in "".join(S_) for h in holes)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, (f"맞음. 입체로 잰 헛도는 양: 손잡이 {LASH[0]:.1f}도, 홈 바퀴 {LASH[1]:.1f}도(학생 글에 적음)" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {CAM: ("#fde3c4", "#b45309"), LEV: ("#93c5fd", "#1e40af"), CAT: ("#fca5a5", "#991b1b"), WH: ("#86efac", "#166534"), PL: ("#e2e8f0", "#475569"), CK: ("#ddd6fe", "#5b21b6"), CQ: ("#c8a165", "#6b4f2a")}
ORDER = (KX, CAM, LEV, ST, WH, CAT, HX, PL, *FT.values(), CK, CQ)
GRV = ("#f5b971", "#b45309")


def cam_view(u):
    r = lambda g: affinity.translate(affinity.rotate(g, 90.0 - u, origin=(0, 0)), *KC)   # noqa: E731
    return r(circ(CAM_R, n=128)), r(groove()), r(lug_plan())


def disc_marks(u):
    """손잡이 원판 앞면에 보이는 가운데 통"""
    return [affinity.translate(affinity.rotate(circ(HUB_Q).difference(octagon(HUB_R)), 90.0 - u, origin=(0, 0)), *KC)]


def wheel_marks(phi):
    return [affinity.translate(affinity.rotate(mark_plan(k), phi, origin=(0, 0)), *H) for k in range(NN)]


def _paint(f, t, op=0.95, names=ORDER, plate=0.45):
    d = solids(t)
    for k in names:
        g = K.D.man_plan(d[k])
        if k == CAM:
            a, b, c = cam_view(t["u"])
            f.path(a, *COL[CAM], 0.9, op)
            f.path(b, *GRV, 0.8, op)
            f.path(c, "#fb923c", "#9a3412", 0.8, op)
            continue
        f.path(g, *COL.get(k, SKC), 0.9, plate if k == PL else 0.6 if k == CK else op)
        if k == CK:
            for q in disc_marks(t["u"]):
                f.path(q, "#c4b5fd", COL[CK][1], 0.7, 0.6)
            f.path(circ(HAN_R, pol(CR, 90.0 - t["u"], KC)), "#a78bfa", COL[CK][1], 0.9)
        if k == WH:
            for i, q in enumerate(wheel_marks(t["Phi"])):
                f.path(q, "#dc2626" if i == 0 else "#166534", "none", 0)


def draw_turns(f, x, y, w, h, us, phis, bands):
    """턴 각(us)에 따른 바퀴 각(phis) 꺾은선과 구간 밴드를 SVG로 그린다.

    Args:
        f: f.raw(문자열)로 SVG 조각을 픽셀 좌표로 추가하는 객체.
        x, y, w, h: 그래프 상자 왼쪽 위 좌표와 크기(픽셀, 아래로 갈수록 y 증가).
        us: 손잡이 각 목록(0~360, 커지는 순서).
        phis: 바퀴 각 목록(도, 음수 가능, us와 같은 길이).
        bands: (u0, u1, 색, 글자) 튜플 목록(u는 도 단위).

    Raises:
        ValueError: us/phis가 비었거나 길이가 다르거나 w, h가 0 이하일 때.
    """
    if not us or not phis:
        raise ValueError(f"us, phis는 비어 있으면 안 됨(길이 {len(us)}, {len(phis)})")
    if len(us) != len(phis):
        raise ValueError(f"us({len(us)})와 phis({len(phis)}) 길이가 같아야 함")
    if w <= 0 or h <= 0:
        raise ValueError(f"w, h는 양수여야 함(w={w}, h={h})")

    def px(u):
        return x + u / 360.0 * w

    lo, hi = min(phis) - 5.0, max(phis) + 5.0

    def py(p):
        return y + h - (p - lo) / (hi - lo) * h

    for u0, u1, color, label in bands:
        f.raw(
            f'<rect x="{px(u0):.1f}" y="{y:.1f}" width="{px(u1) - px(u0):.1f}"'
            f' height="{h:.1f}" fill="{color}" fill-opacity="0.5"/>'
        )
        f.raw(
            f'<text x="{(px(u0) + px(u1)) / 2:.1f}" y="{y - 6:.1f}"'
            f' font-size="11" text-anchor="middle">{label}</text>'
        )

    pts = ' '.join(f'{px(u):.1f},{py(p):.1f}' for u, p in zip(us, phis))
    f.raw(
        f'<polyline points="{pts}" fill="none"'
        f' stroke="#b45309" stroke-width="2.5"/>'
    )
    f.raw(
        f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}"'
        f' height="{h:.1f}" fill="none" stroke="#64748b"/>'
    )

    for tick in (0, 90, 180, 270, 360):
        f.raw(
            f'<text x="{px(tick):.1f}" y="{y + h + 15:.1f}"'
            f' font-size="11" text-anchor="middle">{tick}</text>'
        )

    f.raw(
        f'<text x="{x - 6:.1f}" y="{py(max(phis)) + 4:.1f}" font-size="11"'
        f' text-anchor="end">{round(max(phis))}도</text>'
    )
    f.raw(
        f'<text x="{x - 6:.1f}" y="{py(min(phis)) + 4:.1f}" font-size="11"'
        f' text-anchor="end">{round(min(phis))}도</text>'
    )


def pose_at(U):
    o = steady()
    return o[int(round((U - 180.0) % 360.0 * 2))]


def draw_assembly():
    f = K.Fig(1240, 1060)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 앞 받침은 뒤가 보이게 옅게 그렸어요.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = pose_at(215.0)
    _paint(f, t)
    f.skewer_end(*KC, "K8", dy=-8.0)
    for h in FEET:
        f.skewer_end(*K.hole(h), h, dy=7.0)
    a = t["l"] + 90.0
    wp = lambda p: (H[0] + rot(p, a)[0], H[1] + rot(p, a)[1])   # noqa: E731
    st_, n_, hk = pol(L, t["l"], H), wp(rot(N_, t["k"], E_)), wp(rot(pol(33.0, 108.0), t["k"], E_))
    gp = rot(groove_pt(40.0), 90.0 - t["u"])
    lg = lug_plan().centroid
    lp = rot((lg.x, lg.y), 90.0 - t["u"])
    lp = min(np.array(cam_view(t["u"])[2].exterior.coords), key=lambda q: math.hypot(q[0] - 90, q[1] - 90))
    f.label(KC[0] + gp[0], KC[1] + gp[1], 104, 128, "하트 홈", "start")
    f.label(lp[0], lp[1], 104, 48, "돌기", "start")
    f.label(-42, 40, -58, 11.5, "캠", "middle")
    f.label(st_[0], st_[1], -104, 60, "지레 핀", "middle")
    f.label(hk[0], hk[1], -104, 158, "걸쇠", "middle")
    f.label(*wp(E_), 22, 166, "지레의 귀", "middle")
    f.label(H[0] - 22, H[1] - 12, -104, 76, "홈 바퀴", "middle")
    f.label(90, 98, 104, 98, "앞 받침", "start")
    cx = pol(CR, 90.0 - t["u"], KC)
    f.label(cx[0], cx[1], -104, 40, "손잡이", "middle")
    f.arc_arrow(KC[0], KC[1], CAM_R + 5, 60, 25)
    f.text(790, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(860, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 54, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = solids(t)
    side = lambda m: K.D.man_project(m.rotate((0, 90, 0)))   # noqa: E731
    for k in (*FT.values(), CAM, LEV, ST, WH, CAT, HX, PL, CK, KX, CQ):
        f.path(side(d[k]), *COL.get(k, SKC), 0.9, 0.55 if k == PL else 0.85)
    f.label(5, 30, 40, 24, "캠", "start")
    f.label(25, 128, 44, 140, "앞 받침", "start")
    f.label(17, H[1] + 28, 44, 156, "홈 바퀴와 걸쇠", "start")
    f.label(10.5, st_[1], 44, 48, "지레", "start")
    f.label(55, cx[1], 64, 60, "손잡이", "start")
    f.label(CQZ, KC[1] + 4, 64, 98, "가로 꼬치", "start")
    f.text(20, 690, "손잡이를 시계 방향으로 돌릴 때(왼쪽에서 오른쪽으로). 빨갛게 그린 세모 눈금을 따라가 보세요", "t", "start", px=True)
    caps = ("나아가기 시작", "나아가는 가운데", "걸쇠가 들림", "쉬는 동안 옆 홈으로", "옆 홈에 걸림", "되돌아온 끝")
    for i, (U, c) in enumerate(zip((190.0, 270.0, 360.0, 410.0, 465.0, 539.5), caps)):
        p = pose_at(U)
        f.at(92 + 152 * i - H[0] * 1.35, 850 + H[1] * 1.35, 1.35)
        near = cam_view(p["u"])[2].intersection(circ(52.0, H))
        if near.area > 20.0:
            f.path(near, "#fb923c", "#9a3412", 0.8)
        _paint(f, p, 1.0, (LEV, ST, WH, CAT))
        f.text(92 + 152 * i, 952, c, "s", "middle", px=True)
    o = steady()[::4]
    us, ph = [t_["U"] - o[0]["U"] for t_ in o], [-(t_["Phi"] - o[0]["Phi"]) for t_ in o]
    flat = [u for u, p in zip(us, ph) if p > max(ph) - 0.05]
    draw_turns(f, 990, 740, 220, 170, us, ph, [(0, flat[0], "#dcfce7", "나아감"), (flat[0], flat[-1], "#f1f5f9", "쉼"), (flat[-1], 360, "#fee2e2", "되돌아옴")])
    f.text(1100, 708, "홈 바퀴가 돈 각(위로 갈수록 나아감)", "s", "middle", px=True)
    f.text(1100, 945, "손잡이를 돌린 각(도)", "s", "middle", px=True)
    K.notes(f, 990, [f"● 손잡이 반 바퀴 동안 홈 바퀴가 {MV[0]:.0f}도쯤 나아가요. 그다음 걸쇠가 들려 바퀴는 쉬어요. 걸쇠가 옆 홈에 걸리면 {MV[1]:.0f}도쯤 되돌아와요. 한 바퀴에 꼭 한 칸(30도) 나아가요.",
                     "● 뒤에서 앞으로: 캠, 지레, 홈 바퀴와 걸쇠, 앞 받침, 손잡이 원판. 가로 꼬치가 손잡이 원판을 캠 굴대에 걸어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 990)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def put(m, cx, cy, S, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 1.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 48 + 15 * i, tx, "s", "middle", px=True)
    put(cam_make(), 270, 270, 2.6, "하트 홈 캠", [f"지름 {2 * CAM_R:.0f}, 홈 폭 {2 * GH:.1f}, 홈 깊이 {C1 - CF:.1f}", f"굴대 높이 {HX1 - C0:.1f}, 끝은 팔각"])
    put(plate_make(), 820, 200, 2.6, "앞 받침", [f"판 두께 {P1 - P0:g}, 발 높이 {P0:.1f}", f"굵은 통 지름 {2 * BOSS_R:g}"])
    put(lever_make(), 150, 730, 3.0, "지레", [f"두께 {V1 - V0:g}, 축에서 핀까지 {L:.1f}"])
    put(catch_make(), 430, 730, 4.0, "걸쇠", [f"두께 {G1 - G0:.1f}, 이 폭 {2 * HK_W:.1f}"])
    put(wheel_make(), 730, 730, 3.0, "홈 바퀴", [f"홈 {NN}개, 두께 {F1 - F0:g}"])
    put(crank_make(), 1020, 730, 4.0, "손잡이 원판", [f"축에서 손잡이까지 {CR:g}, 손잡이 지름 {2 * HAN_R:g}"])
    K.notes(g, 945, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}. 멈춤 고리는 없어요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, t = GUIDE["steps"], show_pose()
    d, s_ = movers(t), statics()
    pl = lambda m: K.D.man_plan(m)   # noqa: E731
    cam = list(cam_view(t["u"]))
    bar, grip = pl(d[CQ]), circ(HAN_R, pol(CR, 90.0 - t["u"], KC))
    lev, stud = pl(d[LEV]), circ(SKR, pol(L, t["l"], H))
    cat = pl(d[CAT])
    unit = [pl(d[WH]), lev, stud, cat, pl(s_[PL])]
    flip = lambda q: affinity.scale(q, -1, 1, origin=(0, 0))   # noqa: E731
    desk = lambda q: affinity.translate(flip(q), 0.0, 0.0)   # noqa: E731
    boss = circ(BOSS_R, H).difference(circ(CAV_R, H))
    feet = [circ(FOOT_R, K.hole(h)) for h in FEET]
    base = [desk(pl(s_[PL])), desk(boss)] + [desk(q) for q in feet]
    big = lambda q: affinity.translate(affinity.scale(q, 1.6, 1.6, origin=H), -H[0], 84 - H[1])   # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=cam, sk=["K8"], rod=False, stack=[("뒤판", 6.0, "board"), ("틈", C0, "gap"), ("캠", C1 - C0, "new"), ("굴대", HX1 - C1, "new")], stack_title="캠 옆모습(왼쪽 뒤판, 오른쪽 앞). 꼬치는 굴대 속에서 끝나요"),
        dict(cap=T[2], new=[big(lev), big(stud), big(cat)], text=[(-52, 24, "책상에서(크게 그림)")]),
        dict(cap=T[3], new=[desk(pl(d[WH])), desk(circ(SKR, H)), desk(cat), desk(lev), desk(stud)], old=base, text=[(0, 24, "책상에서 뒤쪽을 본 모습(왼쪽과 오른쪽이 바뀜)")]),
        dict(cap=T[4], new=unit, old=cam, sk=list(FEET), sk_old=["K8"], stack=[("뒤판", 6.0, "board"), ("발", P0, "new"), ("앞 받침", P1 - P0, "new")], stack_title="발 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[5], new=[pl(d[CK]), *disc_marks(t["u"]), bar, grip], old=cam + unit + [q.difference(plate_plan()) for q in wheel_marks(t["Phi"]) if q.difference(plate_plan()).area > 0.3], sk_old=["K8", *FEET], spin=[(KC[0], KC[1], CAM_R - 6, 60, 10)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 따로 적지 않은 칸은 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, d = GUIDE["steps"], statics(), movers(show_pose())
    pr = lambda f_, m: dict(kind="print", file=f"218-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda ln, at, m: dict(kind="skewer", len=ln, at=at, solid=m)   # noqa: E731
    see = " 그림은 뒤판에 끼운 뒤의 자리에 그렸어요. 책상에서 미리 끼워 두면 돼요."
    front = " 앞 받침은 안이 가려지지 않게 다음 그림에서 그렸어요."
    return dict(turn=0, view=dict(az=-26, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[sk(SK_K, "K8", st[KX]), pr("cam", d[CAM])]),
        dict(text=T[2] + see, add=[pr("lever", d[LEV]), sk(SK_A, "지레 끝", d[ST]), pr("catch", d[CAT])]),
        dict(text=T[3] + see + front, add=[pr("wheel", d[WH]), sk(SK_H, "굵은 통 속", st[HX])]),
        dict(text=T[4], add=[pr("plate", st[PL])] + [sk(SK_P, h, st[n]) for h, n in FT.items()]),
        dict(text=T[5], add=[pr("crank", d[CK]), sk(SK_CQ, "가로", d[CQ])]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    t0_ = time.time()
    out_ = {}
    for f_ in sys.argv[2:]:
        t1_ = time.time()
        out_[f_] = eval(f_)
        if os.environ.get("MM507_TIME"):
            print(f"{time.time() - t1_:.0f}", f_, file=sys.stderr)
    sys.stdout.buffer.write(pickle.dumps(out_))
