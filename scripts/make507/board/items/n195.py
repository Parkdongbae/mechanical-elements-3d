# 195 웜으로 구동하는 이송 롤러 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m195.ts, 설계표 docs/mm507-sheets/195.md.
# 원문: 마주 보는 면이 같은 방향으로 움직여야 하는 이송 롤러 한 쌍. 똑같은 두 바퀴가 둘 사이의 웜에 모두 물린다.
#
# 원본 비율 그대로: 웜 한 줄, 웜 휠 이 28개 둘, 웜 피치 반지름 : 휠 피치 반지름 = 1 : 4(나사산이 누운 각 8.13도), 두 바퀴 가운데와 웜은 한 세로줄, 막대와 웜은 나란하고 같은 높이.
# 원본과 다르게 한 것: 고무 롤러 대신 이를 낸 롤러와 이를 낸 막대(사 올 것 없음, 미끄러지지 않음), 롤러를 웜 휠 뒤(뒤판 쪽)에 둠(맞물림이 앞에서 보이고 기둥이 짧음), 손잡이를 웜 왼쪽으로 길게 뺌
#   (막대와 웜 축이 같은 높이라, 손잡이를 롤러 바로 옆에 달면 막대가 손가락 자리를 지나감 → 바깥 벽이 막대를 막고 손잡이는 그 바깥).
# 헛돎 줄이기: 막대 위쪽 이와 아래쪽 이를 RACK_OFF 만큼 어긋나게 함 → 한쪽으로는 위 롤러가, 반대쪽으로는 아래 롤러가 먼저 밀어 두 휠의 틈이 서로 메워짐(두 휠이 가장 가까워져도 안 끼는 데까지만).
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 웜 로컬(031 과 같은 틀): 원점 = 웜 가운데, x = 웜 축(손잡이가 +x), 웜 휠은 아래. 조립은 이것을 앞뒤 축 둘레로 180도 돌려 손잡이를 왼쪽에 둠.
#   똑같은 휠을 180도 돌려 놓으면 위 휠이 되므로 두 휠은 같은 부품.
# 앞뒤(z) 쌓기: 받침 판 0~7 · 롤러 이와 막대(가운데 12.75) · 통 · 웜 휠 이 35.3~43.3(웜 축 39.3) · 기둥을 가로지른 꼬치.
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

if __name__ == "__main__":                        # 나눠 맡은 셈을 할 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 195
NAME = "웜으로 구동하는 이송 롤러"
MODEL = "m195"
DEG = math.pi / 180

# ═════════════════ 맞물림(원본 비율, 1.071배) ═════════════════
NG = 28                          # 웜 휠 잇수(원본)
CD = 37.5                        # 웜 축 ~ 휠 축
MOD = CD / 17.5                  # 원본 (0.56 + 0.14) / 0.04 = 17.5
RG = NG * MOD / 2                # 30
RW = CD - RG                     # 7.5
P_AX = math.pi * MOD             # 6.732
LEAD = math.atan(P_AX / (2 * math.pi * RW))
A_R = A_L = 45.0 * DEG           # 나사산 두 옆면(축 단면). 양쪽이 같아야 똑같은 휠이 위·아래에 모두 맞고, 45도라 세워서 서포트 없이 뽑힘
S_W, ADD_W, DED_W = 3.17, 1.15, 1.55
RW_TIP, RW_ROOT = RW + ADD_W, RW - DED_W          # 8.65, 5.95
CLR_T, TIP_CLR = 0.30, 0.5                         # 이 옆면 틈(한쪽), 이끝 틈
RG_TIP = CD - RW_ROOT - 0.6                       # 30.95
RG_ROOT = CD - RW_TIP - TIP_CLR                   # 28.35
GW = 8.0

# ═════════════════ 자리 ═════════════════
XC, YW, ZW = 0.0, 94.5, 39.3
YU, YL = YW + CD, YW - CD                         # 132, 57
H_AN = ("K14", "K3", "F10", "F7")                 # 받침 꼬치 넷
CLR = 0.2                                         # 굴대 틈(한쪽)
# 웜(로컬 x)
J_R = 5.0                                         # 끝 굴대
SH_R = 8.8                                        # 손잡이까지 가는 굵은 굴대(나사산 8.65 가 먼저 지나가게 더 굵음)
B_R, B_L = J_R + CLR, SH_R + CLR
AX = 0.15                                         # 웜 앞뒤(축 방향) 틈 한쪽
ARM_R = (19.0, 28.0)                              # 오른 받침 팔(로컬 -x 쪽)
GR_X, GL_X = 43.0, 41.0                           # 막대 안내 토막의 바깥 끝(오른쪽, 왼쪽)
COL_R, RING_R = 5.8, 6.0                          # 웜 끝 턱의 반지름, 오른 팔 바깥면에서 웜 끝 꼬치가 닿는 데의 반지름(그 밖은 15도로 비스듬히 물러남): 닿는 자리를 축 가까이 두어 마찰을 줄임
ARM_W = (67.0, 77.0)                              # 바깥 벽
XL = -(ARM_R[0] - AX - 0.8)                       # 나사산 끝(그 앞 0.8 은 가는 턱)
X_SH = 17.5                                       # 굵은 굴대가 시작하는 곳
D_X0, D_X1 = 77.8, 88.8
D_R = 23.0
KNOB_R, KNOB_X0 = 18.0, 80.7
SK_KN, SK_PIN, SK_AN, SK_X = 25, 15, 15, 25
PIN_X = -(ARM_R[1] + AX + K.SKEWER_D / 2)         # 웜 끝을 가로지르는 꼬치 가운데
X_END = PIN_X - K.FIT_D / 2 * math.sqrt(2) - 2.1
ROD_R = K.SKEWER_D / 2                            # 꼬치 반지름
# 롤러와 막대(둘 다 이를 냄). 롤러 잇수가 28 의 두 배라 휠을 어느 이에 물려 끼워도 두 롤러의 이가 늘 같은 자리에 옴
NR, R_EFF = 2 * NG, 31.3                          # R_EFF = 막대가 가는 빠르기의 반지름(피치 반지름)
M_R, PIT = 2 * R_EFF / NR, 2 * math.pi * R_EFF / NR   # 1.12, 3.51
HP = CD - R_EFF                                   # 막대 가운데에서 피치선까지 6.2
ADD_R, DED_R, BL_R, TH_R = 0.95, 1.3, 0.075, 0.1  # 이 높이, 이뿌리 깊이, 이 하나에서 뺀 두께, 막대 이에서 떼어 롤러 이를 두껍게 한 몫(두 이의 튼튼함을 비슷하게)
RACK_OFF = 0.45                                   # 막대 위아래 이가 어긋난 양
RF, R_FLOOR = R_EFF + ADD_R, R_EFF - DED_R        # 롤러 이끝 32.25, 이뿌리 30. 두 롤러의 이끝 사이가 10.5 라 지름 10 손가락 끝은 눌리지 않음
D_OFF = RACK_OFF / 2 / R_EFF / DEG                # 막대가 두 롤러의 이 사이 가운데에 올 때 두 휠이 웜의 이 사이 가운데에서 돌아가 있는 각(도)
BAR_L, BAR_B = 115.0, 10.0                        # 막대 길이와 앞뒤 두께(이 부분)
RDG = ((4.8, 0.0), (1.1, 4.2))                    # 막대 앞면의 등마루(반폭, 높이): 안내 구멍의 45도 지붕 밑 빈 곳을 채워 손가락 끝이 막대에 딸려 들어가지 못하게
GRV, RIB = (2.4, 6.7), (2.0, 6.5, 1.1)             # 막대 뒷면의 긴 홈과, 거기 끼는 오른 안내 구멍 바닥의 턱(반폭, 곧은 높이. 홈 위는 45도로 뾰족, 턱은 반폭 1.1 까지 45도로 좁아짐): 막대를 뺀 구멍에 지름 10 손가락 끝도 못 들어가게
BAR_H, BAR_C = HP + ADD_R, HP - DED_R             # 막대 반높이(이끝, 이뿌리)
G_B = 0.35                                        # 막대와 안내 구멍 사이(한쪽)
ADV0 = 0.3                                        # 그림·검사의 처음 자리에서 막대가 벽에서 떨어진 거리
# 기둥·휠
Z_PL = 7.0
PO_R = 8.2
H_IN, H_OUT = PO_R + CLR, PO_R + CLR + 2.3
G_Z0, G_Z1 = Z_PL + 0.15, ZW + GW / 2                     # 허브 뒷면, 휠 앞면 43.3
Z_LIP = Z_PL + 0.4
PIN_GAP = 0.2
QZ = G_Z1 + PIN_GAP + K.SKEWER_D / 2              # 기둥을 가로지르는 꼬치 높이
PO_TOP = QZ + K.FIT_D / 2 * math.sqrt(2) + 2.1
BAR_R = 28.0                                      # 통 바깥
SK_BACK = -8.0
CLE = RF + 1.0                                    # 받침 팔과 울타리가 두 롤러를 감싸는 반지름(이뿌리와의 틈이 6 아래라 손가락 끝이 못 들어감)
ZR = Z_LIP + G_B + BAR_B / 2                      # 막대 가운데
Z_RT = ZR + BAR_B / 2 + G_B + 0.7                 # 롤러 이의 앞 끝(막대가 앞으로 쏠려도 그 앞 비탈에 안 닿게)
Z_HB, Z_HT = ZR - BAR_B / 2 - G_B, ZR + BAR_B / 2 + G_B   # 막대 안내 구멍의 뒤와 앞(그 앞은 45도 지붕)
H_G = BAR_H + G_B                                 # 안내 구멍 반높이
ZG = Z_HT + H_G + 2.1                             # 안내 토막 앞면
BEAM_H, SLIT = H_G + 2.3, 5.0                     # 막대 길의 반폭, 울타리 세로 틈의 폭(6 아래)
TIP = 60.0

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 13.2
TOL_V = 0.01


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def cyl_x(y, z, x0, x1, r, n=96):
    return tf(mf.Manifold.cylinder(x1 - x0, r, r, n), [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def x_prism(g, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(g, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def tear(r, c=(0.0, 0.0)):
    """둘째 축 + 쪽이 뾰족한 눈물 모양(옆으로 뚫는 구멍을 서포트 없이)"""
    k = r * math.sqrt(0.5)
    rr = r / math.cos(math.pi / 256)
    return affinity.translate(unary_union([Point(0, 0).buffer(rr, 64), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])]), *c)


def revolve(pts, n=256):
    return mf.Manifold.revolve(K.CM.cross_section(orient(Polygon(pts))), n)


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] <= q[i + 3] + gap and q[i] <= p[i + 3] + gap for i in range(3))


def hit(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def rack_bar(L, hp, pitch, add, ded, bl, off, u0, alpha=20.0, lead=2.0):
    """(glm 이 짠 함수) 위아래에 이를 낸 막대의 옆모습: 가로 0~L, 피치선 높이 hp. 이 사이의 가운데가 위는 u0 + off/2, 아래는 u0 - off/2 에서 한 칸씩"""
    ta = math.tan(alpha * DEG)
    ht = (pitch / 2 - bl) / 2
    tip, rb = ht - add * ta, ht + (ded + 0.05) * ta
    ry, ty, sh = hp - ded, hp + add, [box(0, -(hp - ded), L, hp - ded)]
    for sg in (1, -1):
        b0 = u0 + sg * off / 2 + pitch / 2
        for k in range(math.floor(-b0 / pitch) - 2, math.ceil((L - b0) / pitch) + 3):
            x = b0 + k * pitch
            sh.append(Polygon([(x - rb, sg * (ry - 0.05)), (x + rb, sg * (ry - 0.05)), (x + tip, sg * ty), (x - tip, sg * ty)]))
    g = unary_union(sh).intersection(Polygon([(lead, ty), (L - lead, ty), (L, ty - lead), (L, lead - ty), (L - lead, -ty), (lead, -ty), (0, lead - ty), (0, ty - lead)]))
    return orient(max(K.D.polys(g), key=lambda q: q.area))


# ═════════════════ 웜(031 방식) ═════════════════
def thread_profile(grow=0.0, tip=RW_TIP):
    """축 단면 한 칸의 (나사산 가운데에서 축 방향, 반지름) 꺾인 점. grow = 옆면을 수직으로 키운 양(휠 이를 파는 칼)"""
    h = S_W / 2 + grow / math.cos(A_R)
    t = math.tan(A_R)
    a, b = h - (tip - RW) * t, h + (RW - RW_ROOT) * t
    if b >= P_AX / 2:                                          # 키운 칼은 이뿌리에서 이웃 나사산과 만남
        return [(-P_AX / 2, RW + (h - P_AX / 2) / t), (-a, tip), (a, tip), (P_AX / 2, RW + (h - P_AX / 2) / t)]
    return [(-P_AX / 2, RW_ROOT), (-b, RW_ROOT), (-a, tip), (a, tip), (b, RW_ROOT), (P_AX / 2, RW_ROOT)]


def thread_body(grow=0.0, tip=RW_TIP, x0=XL, x1=X_SH + 0.01, n=120):
    """왼나사: 나사산 가운데 x = p/2 - p·각/360(각은 +y 에서 +z 쪽). 나선을 따라 그물을 짜서(옆면이 톱니처럼 거칠지 않게) 두 끝을 잘라 냄"""
    pf = thread_profile(grow, tip)
    kk = len(pf) - 1
    turns = int(math.ceil((x1 - x0) / P_AX)) + 4
    m = turns * n + 1
    t0 = round(-(x1 + 2 * P_AX) / P_AX) * n                    # 첫 각(x 가 가장 큰 쪽)
    V = []

    def pt(j, k):
        a = 2 * math.pi * (t0 + j) / n
        u, r = pf[k]
        return (P_AX / 2 - P_AX * (t0 + j) / n + u, r * math.cos(a), r * math.sin(a))
    for j in range(m):
        V += [pt(j, k) for k in range(kk)]
    ex = len(V)
    V += [pt(j, kk) for j in range(n)]
    idx = lambda j, k: j * kk + k if k < kk else (ex + j if j < n else (j - n) * kk)   # noqa: E731
    F = []
    for j in range(m - 1):
        for k in range(kk):
            a, b, c, d = idx(j, k), idx(j + 1, k), idx(j + 1, k + 1), idx(j, k + 1)
            F += [(a, b, c), (a, c, d)]
    hi = [idx(j, kk) for j in range(n + 1)] + [idx(0, k) for k in range(1, kk)]
    lo = [idx(j, 0) for j in range(m - 1 - n, m)] + [idx(m - 1, k) for k in range(1, kk)]
    for loop, sg, back in ((hi, 1, True), (lo, -1, False)):
        c = len(V)
        xs = [V[i][0] for i in loop]
        V.append(((max(xs) if sg > 0 else min(xs)) + sg * 1.0, 0.0, 0.0))
        for a, b in zip(loop, loop[1:] + loop[:1]):
            F.append((a, b, c) if back else (b, a, c))
    # 그물이 닫혔는지: 변마다 거꾸로 지나는 짝이 있어야 함
    E = {}
    for f in F:
        for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            E[(a, b)] = E.get((a, b), 0) + 1
    assert all(E.get((b, a), 0) == v for (a, b), v in E.items()), "나사 그물이 닫히지 않음"
    V, F = np.array(V, dtype=np.float32), np.array(F, dtype=np.uint32)
    q = V[F].astype(float)
    if np.einsum("ij,ij->i", q[:, 0], np.cross(q[:, 1], q[:, 2])).sum() < 0:
        F = F[:, ::-1].copy()
    body = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F))
    return body ^ mf.Manifold.cube((x1 - x0, 60, 60)).translate((x0, -30, -30))


@lru_cache(None)
def worm_teeth():
    return thread_body()


@lru_cache(None)
def worm_local():
    """웜 + 끝 굴대 + 굵은 굴대 + 둥근 손잡이판(한 몸). 손잡이 꼬치 구멍은 -y 쪽(조립하면 위)"""
    m = worm_teeth() + cyl_x(0, 0, X_END, XL + 0.5, J_R) + cyl_x(0, 0, XL - 0.8, XL + 0.5, COL_R) + cyl_x(0, 0, X_SH, D_X0 + 0.5, SH_R, 128) + cyl_x(0, 0, D_X0, D_X1, D_R, 160)
    m = m - cyl_x(-KNOB_R, 0, KNOB_X0, D_X1 + 1, K.FIT_D / 2, 64)
    m = m - tf(mf.Manifold.cylinder(1.21, K.FIT_D / 2 - 1.2, K.FIT_D / 2 + 0.01, 64), [[0, 0, 1, KNOB_X0 - 1.2], [1, 0, 0, -KNOB_R], [0, 1, 0, 0]])   # 구멍 끝은 45도로 좁아져 꼬치가 멈추고(서포트 없이), 가는 구멍은 뚫려 있음
    m = m - cyl_x(-KNOB_R, 0, D_X0 - 1, KNOB_X0 - 1.0, K.FIT_D / 2 - 1.15, 48)
    # 끝을 가로지르는 꼬치 구멍(z 방향, 뽑을 때 위 = -x 쪽이 뾰족)
    g = tear(K.FIT_D / 2)
    return m - tf(K.prism(g, -12, 12), [[0, -1, 0, PIN_X], [1, 0, 0, 0], [0, 0, 1, 0]])


def worm_print():
    return tf(worm_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, D_X1]])


def put_worm(m, a=0.0, dx=0.0, dy=0.0, dz=0.0):
    """조립 자리. a = 손잡이를 왼쪽에서 보아 시계 방향으로 돌린 각(도) — 막대가 오른쪽으로 가는 쪽"""
    return m.rotate((-a, 0, 0)).rotate((0, 0, 180)).translate((XC + dx, YW + dy, ZW + dz))


def knob_local():
    return cyl_x(-KNOB_R, 0, KNOB_X0, KNOB_X0 + SK_KN, ROD_R, 32)


def pin_local():
    return _cyl(ROD_R, -SK_PIN / 2, SK_PIN / 2, PIN_X, 0, 32)


# ═════════════════ 웜 휠(이는 웜으로 판 자취 — 031 의 포락) ═════════════════
HOB_DTH, HOB_TH, REACH_X, SPACE_A = 10.0, 800.0, 17.0, 90.0
HOB_Z = sorted({round(s_ * v, 3) for s_ in (-1, 1) for v in [0.25 + 0.5 * k for k in range(6)] + [2.95 + 0.135 * k for k in range(11)]} | {0.0})
HOB_T = [(k / 36) ** 1.7 for k in range(37)]


@lru_cache(None)
def _long_cutter():
    return thread_body(CLR_T, RW_TIP + TIP_CLR, -40.0, 40.0, n=180)


def _wedge(a_mid, half, r=60.0):
    a0, a1 = math.radians(a_mid - half), math.radians(a_mid + half)
    return Polygon([(0, 0)] + [(r * math.cos(a0 + (a1 - a0) * k / 16), r * math.sin(a0 + (a1 - a0) * k / 16)) for k in range(17)])


def hob_slice(h):
    y0 = -RW_TIP - 1
    win = box(-REACH_X, y0, REACH_X, -4.0)
    sec = K.D.man_slice(_long_cutter(), h).intersection(box(-40, y0, 40, -4.0)).simplify(0.002)
    wedge, out = _wedge(SPACE_A, 8.5), []
    for i in range(int(round(2 * HOB_TH / HOB_DTH)) + 1):
        th = -HOB_TH + HOB_DTH * i
        ph = -th / NG
        w = affinity.translate(affinity.rotate(wedge, ph, origin=(0, 0)), 0, -CD).intersection(win)
        if w.is_empty:
            continue
        x0, _, x1, _ = w.bounds
        dx = P_AX * th / 360.0
        g = affinity.translate(sec.intersection(box(x0 - dx, y0, x1 - dx, -4.0)), dx, 0).intersection(w)
        if not g.is_empty:
            out.append(affinity.rotate(affinity.translate(g, 0, CD), -ph, origin=(0, 0)))
    return unary_union(out)


def _arc_at(cut, r, amid, half=7.5, n=1500, merge=0.0):
    pts = [(r * math.cos(math.radians(amid - half + 2 * half * k / n)), r * math.sin(math.radians(amid - half + 2 * half * k / n))) for k in range(n + 1)]
    seg = LineString(pts).intersection(cut)
    arcs = sorted(tuple(sorted(math.degrees(math.atan2(y, x)) for x, y in (g.coords[0], g.coords[-1]))) for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.geom_type == "LineString")
    best = min(range(len(arcs)), key=lambda i: 0 if arcs[i][0] <= amid <= arcs[i][1] else min(abs(arcs[i][0] - amid), abs(arcs[i][1] - amid)))
    a0, a1 = arcs[best]
    for j in range(best + 1, len(arcs)):
        if arcs[j][0] - a1 < merge:
            a1 = arcs[j][1]
    for j in range(best - 1, -1, -1):
        if a0 - arcs[j][1] < merge:
            a0 = arcs[j][0]
    return a0, a1


@lru_cache(None)
def space_solid():
    """이 사이 하나(휠 로컬, 꼭대기)"""
    V, rings, ro, half = [], [], RG_TIP + 1.5, {}
    for h in HOB_Z:
        if h > 0:                                              # 나사산 양 옆면이 같아 앞뒤 면은 좌우를 뒤집은 모양
            half[h] = [(r, 2 * SPACE_A - a1, 2 * SPACE_A - a0) for r, a0, a1 in half[-h]]
            continue
        cut = hob_slice(h)
        rmin = min(math.hypot(x, y) for p in K.D.polys(cut.intersection(_wedge(SPACE_A, 7.0))) for x, y in p.exterior.coords)
        r0, prof = rmin + 0.03, []
        for t in HOB_T:
            r = r0 + (RG_TIP + 0.05 - r0) * t
            prof.append((r, *_arc_at(cut, r, SPACE_A, merge=1.0 if r < rmin + 1.5 else 0.0)))
        half[h] = prof
    for h in HOB_Z:
        prof = half[h]
        ring = [(r, a0) for r, a0, _ in prof] + [(ro, prof[-1][1] - 2.0), (ro, prof[-1][2] + 2.0)] + [(r, a1) for r, _, a1 in reversed(prof)]
        idx = []
        for r, a in ring:
            idx.append(len(V))
            V.append((r * math.cos(a * DEG), r * math.sin(a * DEG), h))
        rings.append(idx)
    M, F = len(rings[0]), []
    for A, B in zip(rings, rings[1:]):
        for i in range(M):
            j = (i + 1) % M
            F += [(A[i], A[j], B[j]), (A[i], B[j], B[i])]
    for idx, z, top in ((rings[0], HOB_Z[0] - 0.7, False), (rings[-1], HOB_Z[-1] + 0.7, True)):
        c = len(V)
        V.append((0.0, (RG_ROOT + RG_TIP) / 2, z))
        for i in range(M):
            j = (i + 1) % M
            F.append((idx[i], idx[j], c) if top else (idx[j], idx[i], c))
    V, F = np.array(V, dtype=np.float32), np.array(F, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F[:, ::-1].copy()))
    return m


@lru_cache(None)
def gear_teeth():
    """이 테(휠 로컬, 가운데 면 z = 0)"""
    cut = mf.Manifold.batch_boolean([space_solid().rotate((0, 0, 360.0 / NG * k)) for k in range(NG)], mf.OpType.Add)
    return K.prism(circ(RG_TIP, n=128).difference(circ(BAR_R - 1.3, n=64)), -GW / 2, GW / 2) - cut


def wheel_profile():
    """휠 + 통 + 롤러(이뿌리까지)의 단면(반지름, 뒤판에서 높이). 앞면(43.3)을 바닥에 놓고 뽑음"""
    z_c = Z_RT + 0.32 + (RF - BAR_R)                                  # 45도로 통까지
    ri, r_o, zi = BAR_R - 2.4, R_FLOOR - 2.6, z_c - 0.6        # 통 안쪽, 롤러 안쪽
    return [(H_IN, G_Z0), (H_OUT, G_Z0), (H_OUT, G_Z1 - 3.0), (ri, G_Z1 - 3.0), (ri, zi), (r_o, zi - (r_o - ri)), (r_o, Z_LIP),
            (R_FLOOR - 0.4, Z_LIP), (R_FLOOR - 0.4, Z_RT), (RF + 0.02, Z_RT), (RF + 0.02, Z_RT + 0.3), (BAR_R, z_c), (BAR_R, ZW - 0.5), (BAR_R - 0.3, ZW - 0.5), (BAR_R - 0.3, G_Z1), (H_IN, G_Z1)]


@lru_cache(None)
def roller2d():
    """롤러 이 윤곽(인벌류트, 압력각 20도). 이 하나의 가운데가 휠 로컬 꼭대기"""
    return K.CM.involute_gear(NR, M_R, s=PIT / 2 - BL_R + TH_R, ra=RF, rf=R_FLOOR)


@lru_cache(None)
def wheel_local():
    """웜 휠 + 롤러(한 몸). 휠 로컬(가운데 z = 0 이 웜 축 높이)"""
    return (revolve(wheel_profile()) + K.prism(roller2d().difference(circ(R_FLOOR - 1.6)), Z_LIP + 0.1, Z_RT + 0.15)).translate((0, 0, -ZW)) + gear_teeth()


def wheel_print():
    return tf(wheel_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, GW / 2]])


def phi_l(a):
    return -(180.0 + a) / NG


def phi_u(a):
    return a / NG + 180.0


def put_wheel(m, up, a=0.0, d=0.0, dx=0.0, dy=0.0, dz=0.0):
    return m.rotate((0, 0, (phi_u(a) if up else phi_l(a)) + d)).translate((XC + dx, (YU if up else YL) + dy, ZW + dz))


@lru_cache(None)
def rack2d(off=RACK_OFF):
    """이 막대의 옆모습(왼끝 가로 0, 가운데 높이 0). 손잡이 0도·벽에서 ADV0 떨어진 자리에서 두 롤러의 이가 이 사이 가운데에 옴"""
    return rack_bar(BAR_L, HP, PIT, ADD_R, DED_R, BL_R + TH_R, off, ARM_W[0] - ADV0)


@lru_cache(None)
def bar_local(groove=True):
    """groove=False: 뒷면 홈을 메운 것(폭 5 아래라 손가락 끝이 못 들어가는 홈을 끼임 단면에서 빼려고)"""
    (w0, _), (w1, h) = RDG
    gw, gs = GRV                                               # 홈은 오른쪽 끝 4 mm 쯤을 남기고 막힘(끝면이 온전해야 앞의 손가락을 들어 올림)
    xe, zb = ARM_W[0] + GR_X + 0.6, -BAR_B / 2
    cut = x_prism(Polygon([(-gw, zb - 1), (gw, zb - 1), (gw, zb + gs), (0, zb + gs + gw), (-gw, zb + gs)]), -1.0, xe + 2.0) \
        ^ tf(K.prism(Polygon([(-2, zb - 2), (xe + 2, zb - 2), (xe - 12, zb + 12), (-2, zb + 12)]), -9, 9), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    m = K.prism(rack2d(), -BAR_B / 2, BAR_B / 2) + x_prism(Polygon([(-w0, BAR_B / 2 - 1), (w0, BAR_B / 2 - 1), (w0, BAR_B / 2), (w1, BAR_B / 2 + h), (-w1, BAR_B / 2 + h), (-w0, BAR_B / 2)]), 1.0, BAR_L - 1.0)
    return (m - cut if groove else m) \
        - tf(K.prism(Polygon([(BAR_L + 1.0, -BAR_B / 2 - 1.0), (BAR_L + 1.0, 20.0), (BAR_L - 5.0, 20.0), (BAR_L - 5.0, 5.0 - BAR_B / 2)]), -10, 10), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])      # 오른쪽 끝은 45도 비탈(앞으로 갈수록 짧음): 밑의 턱에 놓인 손가락을 들어 올림


def adv_of(a, k=0):
    """손잡이를 a 도 돌렸을 때 막대가 벽에서 떨어진 거리(k = 이 몇 칸 더)"""
    return ADV0 + FEED * a / 360.0 + k * PIT


# ═════════════════ 받침(한 몸) ═════════════════
def _cut_wheels(g):
    g = g.difference(circ(CLE, (XC, YU), 128)).difference(circ(CLE, (XC, YL), 128))
    in_ring = unary_union([circ(CLE + 0.6, (XC, y), 128) for y in (YU, YL)]).difference(unary_union([box(-99, YW - 10.0, 0, YW + 10.0), box(-1, YW - 13.0, 99, YW + 13.0)]))        # 울타리와 겹치는 데서는 울타리 살 속에서 끝나게(두 면이 정확히 겹치지 않게)
    return g.difference(in_ring)


def _sym(pts):
    """위 절반 윤곽(x 는 웜 가운데에서, 높이는 웜 축에서) → 위아래가 같은 모양"""
    return Polygon([(XC + x, YW + y) for x, y in pts] + [(XC + x, YW - y) for x, y in reversed(pts)])


LIP = H_G + 2.6
UP_L, OUT_Y = 0.4, 11.8                           # 왼 안내 토막을 더 높인 양, 오른 안내 토막이 가림벽 둘레에서 갖는 반폭
TRK = 115.0                                       # 막대가 나오는 길 밑의 받침 턱이 끝나는 자리(막대 끝도 115 까지): 나아가는 막대 끝과 뒤판 사이에 손가락이 깔리지 않게
PW_Y, PW_X = (8.4, 10.6), 34.0                     # 웜 끝 꼬치 양옆의 가림벽(높이 방향 자리, 오른쪽 끝): 도는 꼬치와 안내 토막 사이에 손가락이 못 들어가게
CH_S = PW_X + 0.2 + ZG                        # 오른 안내 토막 앞면의 45도 비탈: 가로 + 앞뒤 = 이 값. 막대에 딸려 온 손가락이 앞으로 밀려 나감
OUT_R = [(ARM_R[0], 21.5), (PW_X - 2.0 - 21.5 + OUT_Y, 21.5), (PW_X - 2.0, OUT_Y), (PW_X, OUT_Y), (PW_X + OUT_Y - LIP, LIP), (GR_X - 2.6, LIP), (GR_X - 2.0, LIP - 0.6), (GR_X, 0.01)]      # 구멍 앞은 가운데가 뾰족하게 나와, 막대 옆에 딸려 온 손가락이 바깥으로 비켜남. 바깥으로 갈수록 낮아지는 45도 비탈: 막대에 딸려 온 손가락이 끼지 않고 밀려 나가게
RIB_X = (15.0, GR_X)                              # 안내 구멍 바닥의 턱이 놓이는 가로 자리
OUT_L = [(-GL_X, 13.0), (-26.0, 21.5), (-20.5, 21.5)]


def guide_r():
    return _cut_wheels(_sym(OUT_R))


def guide_l():
    return _cut_wheels(_sym(OUT_L))


FENCE_T, FENCE_Z = 2.2, G_Z1 + 0.5                 # 울타리 두께와 앞면


@lru_cache(None)
def fence():
    """두 휠을 둘러싼 울타리: 휠 이와의 틈이 손가락보다 좁아 손가락(지름 16)이 들어가지 못함. 웜과 막대가 지나는 가운데는 비움"""
    out = []
    for y, sg in ((YU, 1), (YL, -1)):
        ring = circ(CLE + FENCE_T, (XC, y), 128).difference(circ(CLE, (XC, y), 128))
        out.append(ring.intersection(unary_union([box(-60, YW + 9.5, -20.6, 200), box(-21, YW + 12.5, 60, 200)] if sg > 0 else [box(-60, 0, -20.6, YW - 9.5), box(-21, 0, 60, YW - 12.5)])))
    return unary_union(out)


def fence_ribs():
    """울타리를 받침 판에 잇는 납작한 살"""
    w = CLE + 1.0
    return [box(XC - w, y - 5, XC + w, y + 5) for y in (YU, YL)] + [box(XC - 5, YL - w, XC + 5, YU + w)]


def fence_slits():
    """울타리의 세로 틈(폭 5: 손가락 끝이 못 들어감, 위는 45도로 뾰족). 플라스틱을 아끼고 롤러가 옆에서 보임"""
    h, z0, z1 = SLIT / 2, Z_PL + 5.0, FENCE_Z - 7.0
    cutter = tf(K.prism(Polygon([(-h, z0), (h, z0), (h, z1), (0, z1 + h), (-h, z1)]), CLE - 1.0, CLE + FENCE_T + 1.0), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return [cutter.rotate((0, 0, a if up else -a)).translate((XC, YU if up else YL, 0)) for up in (True, False) for a in range(-22, 203, 16)]


def rib_solid():
    """오른 안내 구멍 바닥의 긴 턱. 양 끝은 비탈(오른쪽은 45도, 막대 홈의 막힌 끝과 나란함)이라 막대가 걸리지 않음"""
    w, h, e = RIB
    x0, x1, t = XC + RIB_X[0], XC + RIB_X[1], h + w - e
    m = x_prism(Polygon([(YW - w, Z_PL - 1), (YW + w, Z_PL - 1), (YW + w, Z_HB + h), (YW + e, Z_HB + t), (YW - e, Z_HB + t), (YW - w, Z_HB + h)]), x0, x1)
    cut = Polygon([(x0, Z_HB), (x0 + 3, Z_HB + t), (x1 - t, Z_HB + t), (x1, Z_HB), (x1, Z_PL - 2), (x0, Z_PL - 2)])
    return m ^ tf(K.prism(cut, -9, 9), [[1, 0, 0, 0], [0, 0, -1, YW], [0, 1, 0, 0]])


def pin_walls():
    return unary_union([box(XC + ARM_R[1] - 1.5, YW + (PW_Y[0] if s_ > 0 else -PW_Y[1]), XC + PW_X, YW + (PW_Y[1] if s_ > 0 else -PW_Y[0])) for s_ in (1, -1)]).buffer(-0.06, join_style=2)


def plate2d():
    v = LineString([(XC, YL), (XC, YU)]).buffer(21.0, 64)
    g = unary_union([v, box(XC - ARM_W[1], YW - 12.5, XC + 24.0, YW + 12.5), box(XC, YW - BAR_H, XC + TRK, YW + BAR_H), guide_r(), guide_l(), box(-56.5, 74.0, -20.0, 116.0)] + [circ(K.FIT_D / 2 + 2.6, K.hole(h)) for h in H_AN] + fence_ribs() + [fence()])
    return g


def upper(kind):
    x0, x1 = {"R": ARM_R, "W": ARM_W}[kind]
    if kind == "W":
        return _sym([(-x1, 12.5), (-x0, 12.5)])
    return guide_r().intersection(box(XC + x0, 0, XC + x1, 200))


Z_AR = ZW + B_R * math.sqrt(2) + 2.1
Z_AL = ZW + B_L * math.sqrt(2) + 2.1


@lru_cache(None)
def base_asm(rib=True):
    thin = lambda g, d=0.02: g.buffer(-d, join_style=2)   # noqa: E731  겹쳐 세우는 것은 0.02 씩 더 안으로(옆면이 정확히 겹치면 STL 에 구멍이 남)
    m = K.prism(plate2d(), 0, Z_PL) + K.prism(thin(unary_union([fence(), guide_r(), guide_l()]), 0.02), 1, ZG)
    m = m - tf(K.prism(Polygon([(PW_X + 0.1, CH_S - PW_X - 0.1), (CH_S - Z_PL, Z_PL), (CH_S - Z_PL, 60), (PW_X + 0.1, 60)]), -30, 30), [[1, 0, 0, XC], [0, 0, -1, YW], [0, 1, 0, 0]])
    m = m + K.prism(thin(fence(), 0.04), 1, FENCE_Z) - mf.Manifold.batch_boolean(fence_slits(), mf.OpType.Add)
    m = m + K.prism(thin(upper("R"), 0.07), 1, Z_AR) + K.prism(thin(upper("W")), 1, Z_AL)
    m = m + K.prism(box(XC - ARM_W[0] - 1, YW - BEAM_H, XC - GL_X + 1, YW + BEAM_H), 0, ZG)
    for y in (YU, YL):
        m = m + _cyl(PO_R, 0, PO_TOP, XC, y, 128)
        m = m - x_prism(tear(K.FIT_D / 2, (y, QZ)), XC - 12, XC + 12)
    c = 1.2                                                        # 오른 팔 바깥면을 둥근 테만 남기고 비스듬히 물림
    m = m - (mf.Manifold.cube((c + 1, 19.4, 40)).translate((XC + ARM_R[1] - c, YW - 9.7, ZG + 0.3))
             - tf(mf.Manifold.cylinder(c + 1.2, RING_R + (c + 0.1) / math.tan(15 * DEG), RING_R - 1.1 / math.tan(15 * DEG), 96), [[0, 0, 1, XC + ARM_R[1] - c - 0.1], [1, 0, 0, YW], [0, 1, 0, ZW]]))
    m = m + K.prism(pin_walls(), 1, Z_AR - 0.1) + K.prism(thin(guide_l(), 0.09), 1, ZG + UP_L)      # 왼 안내 토막은 굵은 굴대 밑 틈을 더 좁혀, 웜 뒤쪽 빈 방에 손가락 끝이 못 들어가게
    m = m - x_prism(tear(B_R, (YW, ZW)), XC + ARM_R[0] - 1, XC + ARM_R[1] + 1)
    m = m - x_prism(tear(B_L, (YW, ZW)), XC - ARM_W[1] - 1, XC - ARM_W[0] + 1)
    m = m - x_prism(Polygon([(YW - H_G, Z_HB), (YW + H_G, Z_HB), (YW + H_G, Z_HT), (YW, Z_HT + H_G), (YW - H_G, Z_HT)]), XC - ARM_W[0], XC + GR_X + 1)
    if rib:
        m = m + rib_solid()
    for h in H_AN:
        m = m - _cyl(K.FIT_D / 2, -1, Z_PL + 1, *K.hole(h))
    return m


def base_print():
    b = base_asm().bounding_box()
    return base_asm().translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0))


@lru_cache(None)
def statics():
    b0, b1 = K.BOARD_X
    board = mf.Manifold.cube((b1 - b0, K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((b0, K.BOARD_Y[0], -K.BOARD_T))
    for h in H_AN:
        board = board - _cyl(K.FIT_D / 2, -7, 1, *K.hole(h))
    d = {"받침": base_asm(), "뒤판": board, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)) - board}
    for i, h in enumerate(H_AN):
        d[f"받침 꼬치 {i + 1}"] = _cyl(ROD_R, SK_BACK, SK_BACK + SK_AN, *K.hole(h), 32)
    for n, y in (("위 기둥 꼬치", YU), ("아래 기둥 꼬치", YL)):
        d[n] = cyl_x(y, QZ, XC - SK_X / 2, XC + SK_X / 2, ROD_R, 32)
    return d


ROD_X0 = XC - ARM_W[0]                            # 막대 왼끝이 바깥 벽에 닿은 자리


def rod_solid(adv=0.0):
    """막대. adv = 벽에서 떨어진 거리"""
    return bar_local().translate((ROD_X0 + adv, YW, ZR))


def movers(a, k=0):
    """k = 막대를 이 몇 칸 더 나아간 자리에 둠"""
    return {"위 휠": put_wheel(wheel_local(), True, a, D_OFF), "아래 휠": put_wheel(wheel_local(), False, a, D_OFF), "웜": put_worm(worm_local(), a),
            "손잡이 꼬치": put_worm(knob_local(), a), "웜 끝 꼬치": put_worm(pin_local(), a), "막대": rod_solid(adv_of(a, k))}


def all_solids(a, k=0):
    return {**statics(), **movers(a, k)}


# ═════════════════ 힘 ═════════════════
AL_N = math.atan(math.tan(A_R) * math.cos(LEAD))
MUS = (0.2, 0.3, 0.5)
X_FING = KNOB_X0 + SK_KN - FING_L / 2             # 손가락 가운데(웜 가운데에서)
BEAR = {"R": tuple(-x for x in ARM_R[::-1]), "W": ARM_W}
FEED = 2 * math.pi * R_EFF / NG                   # 손잡이 한 바퀴에 막대가 가는 거리


def mesh(mu):
    """웜이 휠 하나를 축 방향 1 N 으로 밀 때: (앞뒤로 비비는 힘, 밀어내는 힘, 드는 돌림힘)"""
    ft = math.tan(LEAD + math.atan(mu / math.cos(AL_N)))
    fr = math.sin(AL_N) / (math.cos(AL_N) * math.cos(LEAD) - mu * math.sin(LEAD))
    return ft, fr, RW * ft


def gap_beam(x, EI, sup, gaps, loads, moms):
    """틈 있는 받침 위의 보(glm 이 짠 함수, 아래 beam_check 로 닫힌 식과 대조). 돌려줌: 처짐, 받침 힘, 마디 굽힘 모멘트"""
    x, EI = np.asarray(x, float), np.asarray(EI, float)
    n, nd = len(x), 2 * len(x)
    kk = np.zeros((nd, nd))
    for e in range(n - 1):
        L = x[e + 1] - x[e]
        d = np.arange(2 * e, 2 * e + 4)
        kk[np.ix_(d, d)] += EI[e] / L ** 3 * np.array([[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]])
    f = np.zeros(nd)
    for node, p in loads:
        f[2 * node] += p
    for node, m in moms:
        f[2 * node + 1] += m
    si, g, side, u = np.asarray(sup, int), np.asarray(gaps, float), np.zeros(len(sup), int), np.zeros(nd)
    for _ in range(200):
        ka, fa = kk.copy(), f.copy()
        for j, s in enumerate(si):
            ka[2 * s, 2 * s] += 1e-3 + (1e6 if side[j] else 0.0)
            fa[2 * s] += 1e6 * g[j] * side[j]
        u = np.linalg.solve(ka, fa)
        vs = u[2 * si]
        new = np.where(vs > g, 1, np.where(vs < -g, -1, 0))
        if np.array_equal(new, side):
            break
        off = np.where(new != side, np.abs(np.abs(vs) - g), -1.0)       # 가장 많이 어긋난 받침 하나씩 바꿈(번갈아 도는 것을 막음)
        side[int(np.argmax(off))] = new[int(np.argmax(off))]
    else:
        raise RuntimeError("받침 닿음이 정해지지 않음")
    fo = np.where(side != 0, -1e6 * (u[2 * si] - side * g), 0.0)
    mm = np.zeros(n)
    for e in range(n - 1):
        L, c = x[e + 1] - x[e], EI[e] / (x[e + 1] - x[e])
        v1, t1, v2, t2 = u[2 * e:2 * e + 4]
        mm[e] = max(mm[e], abs(c * (6 * v1 / L + 4 * t1 - 6 * v2 / L + 2 * t2)))
        mm[e + 1] = max(mm[e + 1], abs(c * (6 * v1 / L + 2 * t1 - 6 * v2 / L + 4 * t2)))
    return u[0::2], fo, mm


def beam_check():
    """양 끝 받침(틈 0), 가운데 힘: 모멘트 PL/4 와의 어긋남"""
    x = np.linspace(0, 100, 101)
    _, fo, m = gap_beam(x, np.full(100, 2e6), [0, 100], [0, 0], [(50, 10.0)], [])
    return max(abs(m[50] / 250.0 - 1), abs(fo[0] / -5.0 - 1))


BX = np.array(sorted({-37.0, XL, -12.0, 0.0, 12.0, X_SH, 50.0, D_X0, D_X1, D_X1 + FING_L / 2, X_FING, KNOB_X0 + SK_KN} | {e for v in BEAR.values() for e in v}))


def shaft_r(x):
    return J_R if x < XL else RW_ROOT if x < X_SH else SH_R if x < D_X0 else D_R if x < D_X1 else 6.0


def beam(loads, moms=()):
    """웜 굴대에 (자리, 힘), (자리, 모멘트)를 걸 때 받침 네 가장자리의 힘과 굽힘 모멘트"""
    nd = lambda x: int(np.argmin(np.abs(BX - x)))   # noqa: E731
    ei = [2500.0 * math.pi * shaft_r((x + y) / 2) ** 4 / 4 for x, y in zip(BX, BX[1:])]
    ed = [e for k in "RW" for e in BEAR[k]]
    _, fo, mm = gap_beam(BX, ei, [nd(e) for e in ed], [CLR] * 4, [(nd(x), p) for x, p in loads], [(nd(x), m) for x, m in moms])
    return dict(zip("RW", (abs(fo[0]) + abs(fo[1]), abs(fo[2]) + abs(fo[3])))), mm


@lru_cache(None)
def hand_react(xf, lat, cpl=0.0):
    """손이 자리 xf 를 옆으로 lat N, 비틀림 cpl N mm 로 밀 때 받침 힘"""
    return beam([(xf, lat)], [(xf, cpl)] if cpl else ())[0]


def rub_arm(rs):
    return rs["R"] * B_R + rs["W"] * B_L


@lru_cache(None)
def lock_mu():
    """손잡이를 손 10 N 으로 밀 때 굴대 마찰만으로 잠기기 시작하는 마찰 계수. 손가락 자리(판 바로 앞, 가운데, 꼬치 끝), 곧게·앞뒤 축 쪽 15도·지름 쪽 15도"""
    out = {}
    c, s = math.cos(15 * DEG), math.sin(15 * DEG)
    for nm, xf in (("판 가까이", D_X1 + FING_L / 2), ("가운데", X_FING), ("꼬치 끝", KNOB_X0 + SK_KN)):
        out[nm, "곧게"] = HAND * KNOB_R / rub_arm(hand_react(xf, HAND))
        out[nm, "지름 쪽 15도"] = HAND * c * KNOB_R / rub_arm(hand_react(xf, HAND))
        for sg in (1, -1):
            v = HAND * c * KNOB_R / (rub_arm(hand_react(xf, HAND * c, sg * HAND * s * KNOB_R)) + HAND * s * RING_R)
            out[nm, "축 쪽 15도"] = min(out.get((nm, "축 쪽 15도"), 9.0), v)
    return out


def wheel_axial(mu, tl, nn):
    """휠 하나를 돌리는 데 드는 축 방향 힘: 휠에 걸린 돌림힘 tl + 기둥 마찰(맞물리는 힘과 막대가 밀어내는 힘과 무게 nn)"""
    ft, fr, _ = mesh(mu)
    return (tl + mu * H_IN * nn) / (RG - mu * H_IN * math.sqrt(1 + fr * fr + ft * ft))


W_WHEEL, W_BAR = 0.40, 0.15                       # 휠과 막대의 무게(뉴턴, 꽉 채워 뽑은 것보다 크게)


def need_hand(mu, load=1.0):
    """막대에 load 뉴턴 짐(막대 무게의 여섯 배쯤, n157 과 같은 1 뉴턴)을 걸고 천천히 돌릴 때 손잡이에 드는 힘. 짐을 휠 하나가 다 받고(웜을 옆으로 미는 힘이 안 지워짐), 다른 휠은 제 무게로 비빔.
    휠 기둥, 웜 받침 둘, 웜 끝 턱, 손 힘이 굴대를 누르는 몫까지 모두 같은 마찰"""
    ft, fr, kt = mesh(mu)
    p_ = load + mu * W_BAR
    fa = wheel_axial(mu, p_ * R_EFF, p_ / math.cos(20 * DEG) + W_WHEEL) + wheel_axial(mu, 0.0, W_WHEEL)
    t = fa * (kt + mu * RING_R) + mu * rub_arm(beam([(0, math.hypot(ft, fr) * fa)], [(0, fa * RW)])[0]) + mu * 0.6 * B_L
    return t / (KNOB_R - mu * max(rub_arm(hand_react(x, HAND)) for x in (X_FING, D_X1 + FING_L / 2)) / HAND)


@lru_cache(None)
def held():
    """막대(또는 롤러 이끝)를 손으로 HOLD 까지 붙잡거나 막대가 벽에 닿은 채 손잡이를 10 N 으로 억지로 돌림. 휠 하나가 다 받는 경우. 마찰마다 (축 방향, 앞뒤, 밀어내는 힘, 막대를 붙잡는 힘). 굴대 마찰로 줄어드는 몫은 빼지 않음"""
    out = {}
    for mu in MUS:
        ft, fr, kt = mesh(mu)
        fa = min(HAND * KNOB_R / kt, HOLD * R_EFF / RG)
        out[mu] = (fa, fa * ft, fa * fr, fa * RG / R_EFF)
    return out


def root_thick():
    """실제 윤곽에서 잰 이뿌리 두께와 이끝 두께: (막대 이뿌리, 롤러 이뿌리, 막대 이끝, 롤러 이끝)"""
    ln = lambda g, c: min(q.length for q in getattr(c.intersection(g), "geoms", [c.intersection(g)]) if q.length > 0.2)   # noqa: E731
    arc = lambda r: LineString([(r * math.cos(t), r * math.sin(t)) for t in np.linspace(0.5, 1.5, 4001)])   # noqa: E731
    mid = lambda g, c: sorted(q.length for q in c.intersection(g).geoms)   # noqa: E731
    bar = lambda y: LineString([(20.0, y), (90.0, y)])   # noqa: E731
    med = lambda v: v[len(v) // 2]   # noqa: E731
    return med(mid(rack2d(), bar(BAR_C + 0.1))), med(mid(roller2d(), arc(R_FLOOR + 0.1))), med(mid(rack2d(), bar(BAR_H - 0.03))), med(mid(roller2d(), arc(RF - 0.03)))


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def modulus(g):
    """단면 묶음의 (가로로 휠 때, 세로로 휠 때) 단면 계수: 첫째는 첫 축 방향으로 굽힘"""
    out = []
    for sw in (True, False):
        A = S = I = 0.0
        lo, hi = 1e9, -1e9
        for p in K.D.polys(g):
            p = orient(p)
            for ring in [p.exterior, *p.interiors]:
                c = np.asarray(ring.coords)
                x, y = (c[:, 1], -c[:, 0]) if sw else (c[:, 0], c[:, 1])
                cr = x[:-1] * y[1:] - x[1:] * y[:-1]
                A += cr.sum() / 2
                S += ((y[:-1] + y[1:]) * cr).sum() / 6
                I += ((y[:-1] ** 2 + y[:-1] * y[1:] + y[1:] ** 2) * cr).sum() / 12
                lo, hi = min(lo, y.min()), max(hi, y.max())
        cy = S / A
        out.append((I - A * cy * cy) / max(cy - lo, hi - cy))
    return out


@lru_cache(None)
def stress_rows():
    rows = {}

    def put(nm, v, lim):
        if v > rows.get(nm, (0, 0))[0]:
            rows[nm] = (v, lim)
    b_h, m_h = beam([(X_FING, HAND)])
    sec = {}
    for k, (x0, x1) in BEAR.items():
        reg = box(XC - x1, YW - 30, XC + (GR_X if k == "R" else -x0), YW + 30)        # 오른 팔은 아래쪽에서 안내 토막과 한 몸
        sec[k] = [(z, modulus(K.D.man_slice(base_asm(), z).intersection(reg))) for z in (Z_PL + 0.1, ZR, ZG + 0.1, ZW - 12, ZW)]
    zp = _w(2 * PO_R)
    t_b, t_r = root_thick()[:2]
    for mu, (fa, fz, fr, fh) in held().items():
        by, my = beam([(0, fr)], [(0, fa * RW)])
        bz, mz = beam([(0, fz)])
        for i, x in enumerate(BX):
            if x < PIN_X + 3 or x > D_X0:
                continue
            r = min(shaft_r(x - 0.01), shaft_r(x + 0.01))
            put("웜 굴대(층 사이)", (math.hypot(my[i], mz[i]) + m_h[i]) / _w(2 * r) + (fa + HAND) / (math.pi * r * r), LIM_X)
        for k in "RW":
            ax = fa + HAND if k == "R" else 0.0                      # 축 방향 힘은 오른 팔만 받음
            for z, (zx, zy) in sec[k]:
                put(f"{dict(R='오른 팔', W='바깥 벽')[k]}(층 사이)", (ax * (ZW - z) / zx if z < ZW else 0) + (math.hypot(by[k], bz[k]) + b_h[k]) * max(ZW - z, 0) / zy, LIM_X)
        mx = fa * (ZW - Z_PL) + fh * (ZR - Z_PL)
        myy = fr * (ZW - Z_PL) + fz * RG
        mp = math.hypot(mx, myy)
        put("휠 기둥 뿌리(층 사이)", mp / zp, LIM_X)
        put("받침 판(기둥 둘레 굽힘)", mp / (42.0 * Z_PL ** 2 / 6), LIM_P)
        put("기둥을 가로지른 꼬치", (fz + HAND) * ((H_IN + H_OUT) / 2 - PO_R) / _w(K.SKEWER_D), LIM_SK)
        put("웜 끝 꼬치", (fa + HAND) * ((B_R + SK_PIN / 2) / 2 - 0.0) / 2 / _w(K.SKEWER_D), LIM_SK)
        net = math.pi * J_R ** 2 - K.FIT_D * 2 * J_R
        put("웜 끝 굴대의 꼬치 구멍(층 사이)", 2.5 * (fa + HAND) / net, LIM_X)
        nrm = math.hypot(fa, fr)
        put("웜 나사산 뿌리(층 사이)", nrm * 1.5 / (6.0 * (S_W + 2 * DED_W) ** 2 / 6) + nrm / (6.0 * (S_W + 2 * DED_W)), LIM_X)
        put("웜 휠 이 뿌리(눕힌 판)", fa * 2.0 / (GW * (P_AX - S_W + 1.0) ** 2 / 6), LIM_P)
        put("막대 이 뿌리(눕힌 판, 이 하나의 끝에 다 걸림)", fh * (ADD_R + DED_R) / (BAR_B * t_b ** 2 / 6), LIM_P)
        put("롤러 이 뿌리(눕힌 판, 이 하나의 끝에 다 걸림)", fh * (ADD_R + DED_R) / (BAR_B * t_r ** 2 / 6), LIM_P)
        put("막대가 닿는 벽(층 사이)", fh * (ZR + BAR_B / 2 - Z_PL) / (2 * 12.5 * (ARM_W[1] - ARM_W[0]) ** 2 / 6), LIM_X)
    lev = BAR_L - GR_X                                          # 막대 왼끝이 롤러를 막 벗어날 때 오른쪽 팔 밖으로 나온 길이
    zb = min(modulus(Polygon([(-BAR_C, 0), (-GRV[0], 0), (-GRV[0], GRV[1]), (0, sum(GRV)), (GRV[0], GRV[1]), (GRV[0], 0), (BAR_C, 0), (BAR_C, BAR_B), (-BAR_C, BAR_B)])))
    put("막대 홈 옆 살(눕힌 판)", max(q[3] for q in held().values()) * math.tan(20 * DEG) * BAR_B / 2 / (10.0 * (BAR_C - GRV[0]) ** 2 / 6), LIM_P)      # 롤러가 이를 옆으로 미는 힘을 10 mm 길이의 살이 앞쪽 뿌리에서 받음
    put("막대(끝을 손 10 뉴턴으로 옆으로 밂)", HAND * lev / zb, LIM_P)
    gl = GR_X - ARM_R[0]                                            # 오른쪽 안내 구멍 길이. 비트는 힘은 구멍 양 끝으로 갈수록 센 세모꼴로 받고, 바깥쪽 절반의 벽(비탈 때문에 얇은 쪽)이 휨
    tw = LIP - H_G + gl / 4
    put("오른쪽 안내 구멍 벽(층 사이)", (HAND * lev / (gl * 2 / 3) + HAND) * (ZR - Z_PL) / (gl / 2 * tw ** 2 / 6), LIM_X)
    put("손잡이 꼬치", HAND * (X_FING - D_X1) / _w(K.SKEWER_D), LIM_SK)
    return rows


def peg_pull_batch(poly, pegs, P, F):
    """n134 의 셈을 여러 경우 한꺼번에: 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치가 받는 가장 큰 뽑는 힘. P, F = (경우, 힘 번호, 3)"""
    pts, P, F, H = np.array(orient(poly.convex_hull).exterior.coords), np.asarray(P, float), np.asarray(F, float), np.array(pegs, float)
    best = np.maximum(F[:, :, 2].sum(axis=1), 0.0) / len(pegs)
    for a, b in zip(pts[:-1], pts[1:]):
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        M = (np.cross(P - np.array([*a, 0.0]), F) @ np.array([*e, 0.0])).sum(axis=1)
        ds = np.maximum((H - a) @ np.array([-e[1], e[0]]), 0.0)
        best = np.maximum(best, np.maximum(M, 0.0) * ds.max() / max((ds ** 2).sum(), 1e-9))
    return float(best.max())


@lru_cache(None)
def anchor_pull():
    poly = Polygon(plate2d().convex_hull.simplify(0.3))
    pegs = [K.hole(h) for h in H_AN]
    dirs = [HAND * np.array(v, float) / np.linalg.norm(v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    fh = max(v[3] for v in held().values())
    hand = [((XC - X_FING, YW + KNOB_R * math.cos(30 * k * DEG), ZW + KNOB_R * math.sin(30 * k * DEG)), d) for k in range(12) for d in dirs]
    rim = [((XC + RF * math.cos(b), y + RF * math.sin(b)), (-math.sin(b), math.cos(b))) for y in (YU, YL) for b in np.arange(8) * math.pi / 4]
    grab = [((*q, ZR), (s_ * fh * t[0], s_ * fh * t[1], 0.0)) for q, t in rim for s_ in (1, -1)] + [((XC + x, YW, ZR), (s_ * fh, 0.0, 0.0)) for x in (-60.0, 60.0) for s_ in (1, -1)]
    run = lambda cs: peg_pull_batch(poly, pegs, [[q for q, _ in c] for c in cs], [[f for _, f in c] for c in cs])   # noqa: E731
    return {"손잡이에 손 10 뉴턴": run([[h] for h in hand]), "휠이나 막대를 붙잡고 손잡이를 돌림": run([[h, g] for h in hand for g in grab]),
            "휠을 앞으로 10 뉴턴으로 당김": run([[((*q, 20.0), (0.0, 0.0, HAND))] for q, _ in rim]), "막대 끝을 10 뉴턴으로 밀고 당김": run([[((XC + BAR_L, YW, ZR), d)] for d in dirs])}


# ═════════════════ 움직임을 입체로 ═════════════════
@lru_cache(None)
def _sector(up, q):
    """손잡이가 q 번째 4분의 1바퀴에 있을 때 웜을 보는 이 다섯(셈을 빠르게)"""
    b = (90 * q + 45) / NG
    return gear_teeth() ^ K.prism(_wedge(90.0 - b if up else 90.0 + 180.0 / NG + b, 27.0), -GW, GW)


@lru_cache(None)
def _near_worm():
    """휠 이가 닿을 수 있는 길이(반폭 11)를 덮는 나사산"""
    return worm_teeth() ^ mf.Manifold.cube((30, 40, 40)).translate((-15, -20, -20))


def _teeth(up, a, d=0.0, **kw):
    return put_wheel(_sector(up, min(3, max(0, int(a // 90)))), up, a, d, **kw)


def free_side(up, a, sgn, lim=1.6, dy=0.0, dw=0.0):
    """웜을 붙잡고 휠만 sgn 쪽으로 돌려 이가 닿기까지의 각(도). dy, dw = 휠과 웜이 위아래로 밀린 양"""
    w = put_worm(_near_worm(), a, dy=dw)
    if hit(w, _teeth(up, a, sgn * lim, dy=dy)) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(9):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if hit(w, _teeth(up, a, sgn * mid, dy=dy)) < 1e-4 else (lo, mid)
    return lo


@lru_cache(None)
def _cuts():
    """실제 입체를 막대 높이에서 자른 모양: (휠의 롤러 이, 막대)"""
    return K.D.man_slice(wheel_local(), ZR - ZW).intersection(_wedge(94.0, 28.0)), K.D.man_slice(bar_local(), 0.0)


def roller_at(up, a, d=D_OFF, dy=0.0):
    return affinity.translate(affinity.rotate(_cuts()[0], (phi_u(a) if up else phi_l(a)) + d, origin=(0, 0)), XC, (YU if up else YL) + dy)


def bar_at(a, dx=0.0, k=5):
    return affinity.translate(_cuts()[1], ROD_X0 + adv_of(a, k) + dx, YW)


def bar_side(up, a, sgn, dy=0.0):
    """막대가 이 롤러의 이 사이 가운데에 있을 때부터 sgn 쪽으로 밀어 롤러 이에 닿기까지의 거리"""
    g, lo, hi = roller_at(up, a, D_OFF, dy), 0.0, 1.5
    for _ in range(12):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if g.intersection(bar_at(a, sgn * mid)).area < 1e-5 else (lo, mid)
    return lo


def bar_span(a, near=0.0):
    """웜을 붙잡았을 때 막대가 노는 범위(왼쪽 끝, 오른쪽 끝): 휠이 웜에서 노는 몫과 롤러 이의 틈을 더하고, 두 휠이 함께 허락하는 곳만. near = 두 휠이 웜 쪽으로 다가온 양. 휠이 노는 각도 함께"""
    lo, hi, pl = -99.0, 99.0, []
    for up in (True, False):
        dy = -near if up else near
        p, m = free_side(up, a, 1, dy=dy), free_side(up, a, -1, dy=dy)
        if p is None or m is None:
            return None
        r, l_ = (p, m) if up else (m, p)                          # 막대를 오른쪽으로 보내는 쪽, 왼쪽으로 보내는 쪽
        c = -RACK_OFF / 2 if up else RACK_OFF / 2                 # 휠이 웜의 이 사이 가운데일 때 막대가 이 롤러의 이 사이 가운데에 오는 자리
        hi, lo = min(hi, c + r * DEG * R_EFF + bar_side(up, a, 1, dy)), max(lo, c - l_ * DEG * R_EFF - bar_side(up, a, -1, dy))
        pl.append((p, m))
    return lo, hi, pl


@lru_cache(None)
def motion():
    """실제 입체에서 두 휠과 막대가 따라 움직이는 양: {위인가: (웜 한 바퀴에 돈 각, 직선에서 벗어난 최댓값, 노는 각 최소·최대)}, 막대 (한 바퀴에 간 거리, 벗어난 최댓값, 노는 거리 최대)"""
    ks = [45.0 * k for k in range(9)]
    sp = [bar_span(a) for a in ks]
    if None in sp:
        return None
    out = {}
    for i, up in enumerate((True, False)):
        mids = [(phi_u(a) if up else phi_l(a)) + (q[2][i][0] - q[2][i][1]) / 2 for a, q in zip(ks, sp)]
        pl, turn = [sum(q[2][i]) for q in sp], mids[-1] - mids[0]
        out[up] = (turn, max(abs(m - mids[0] - turn * k / 8) for k, m in enumerate(mids)), min(pl), max(pl))
    x = [adv_of(a) + (q[0] + q[1]) / 2 for a, q in zip(ks, sp)]
    out["막대"] = (x[-1] - x[0], max(abs(v - x[0] - (x[-1] - x[0]) * k / 8) for k, v in enumerate(x)), max(q[1] - q[0] for q in sp))
    return out


def lash():
    """손잡이가 헛도는 각(도): 막대가 노는 거리(잰 값) + 웜 앞뒤 틈"""
    return motion()["막대"][2] / FEED * 360.0 + (2 * AX) / P_AX * 360.0


@lru_cache(None)
def smooth():
    """손잡이 0.5도마다 한 바퀴: (웜과 두 휠 이의 겹친 부피, 두 롤러 이와 막대의 겹친 넓이)의 최댓값"""
    v = w = 0.0
    for i in range(720):
        a = 0.5 * i
        for up in (True, False):
            w = max(w, roller_at(up, a).intersection(bar_at(a)).area)
            if not up or i % 10 == 0:                              # 위 휠과 웜은 아래를 앞뒤 축 둘레로 180도 돌린 것과 같은 모양이라 5도마다만 다시 봄
                v = max(v, hit(put_worm(_near_worm(), a), _teeth(up, a, D_OFF)))
    return v, w


@lru_cache(None)
def play_worst():
    """굴대·기둥 틈만큼 밀리고 기운 자세에서 겹친 부피의 최댓값, 가장 멀어졌을 때도 이가 물리는지"""
    st = statics()
    fix = st["받침"]
    th = 2 * CLR / (G_Z1 - G_Z0) / DEG
    worst, who = 0.0, ""

    def see(v, w):
        nonlocal worst, who
        if v > worst:
            worst, who = v, w
    for a in (10.0, 100.0, 190.0, 280.0):
        for s in (1, -1):
            w = put_worm(worm_local(), a, dy=s * 0.95 * CLR)
            see(hit(w, fix), "웜과 받침")
            for up in (True, False):
                for dy in (-0.95 * CLR, 0.95 * CLR):
                    for dz in (0.02 - (G_Z0 - Z_PL), PIN_GAP - 0.02):
                        m = put_wheel(wheel_local(), up, a, dy=dy, dz=dz)
                        see(hit(m, w), "휠과 웜")
                        see(hit(m, fix), "휠과 받침")
        for dx in (AX * 0.95, -AX * 0.95):
            see(hit(put_worm(worm_local(), a, dx=dx), fix), "웜과 받침(축 방향)")
    for up in (True, False):
        y = YU if up else YL
        c = (XC, y, (G_Z0 + G_Z1) / 2)
        for az in range(0, 360, 45):
            m = put_wheel(wheel_local(), up, 0.0, dz=0.05).translate(tuple(-v for v in c)).rotate((0, 0, -az)).rotate((0.95 * th, 0, 0)).rotate((0, 0, az)).translate(c)
            for k in ("받침", "뒤판"):
                see(hit(m, st[k]), f"기운 휠과 {k}")
            see(hit(m, put_wheel(wheel_local(), not up, 0.0)), "기운 휠과 다른 휠")
    far = all(hit(put_worm(_near_worm(), a, dy=-CLR if up else CLR), _teeth(up, a, s * 3.0, dy=CLR if up else -CLR)) > 1e-3 for up in (True, False) for a in (0.0, 120.0, 240.0) for s in (1, -1))
    return worst, who, far, th


@lru_cache(None)
def keep_report():
    """손으로 당겨도 모양이 막는지: 조금씩 옮겨 처음 닿는 거리와 그 뒤 1 mm 안에서 걸리는 부피의 최솟값"""
    st = statics()
    out = {}

    def low(nm, move, m, others):
        first = next((d for d in np.arange(0.05, 3.0, 0.05) if sum(hit(move(m, d), o) for o in others) > 1e-3), None)
        bite = min(sum(hit(move(m, first + e), o) for o in others) for e in (0.3, 0.7, 1.0)) if first else 0.0
        if nm not in out or bite < out[nm][1]:
            out[nm] = (first or 99.0, bite)
    fz = lambda m, d: m.translate((0, 0, float(d)))   # noqa: E731
    fx = lambda s: (lambda m, d: m.translate((s * float(d), 0, 0)))   # noqa: E731
    for a in (0, 90, 180, 270):
        mv = movers(a, 1)
        low("위 휠이 앞으로 가면 가로지른 꼬치에", fz, mv["위 휠"], [st["위 기둥 꼬치"]])
        low("아래 휠이 앞으로 가면 가로지른 꼬치에", fz, mv["아래 휠"], [st["아래 기둥 꼬치"]])
        low("웜이 왼쪽으로 가면 끝 꼬치가 오른 팔에", fx(-1), mv["웜 끝 꼬치"], [st["받침"]])
        low("웜이 오른쪽으로 가면 나사산 끝이 오른 팔에", fx(1), mv["웜"], [st["받침"]])
        low("끝 꼬치는 웜 구멍에", fx(1), mv["웜 끝 꼬치"], [mv["웜"]])
    low("가로지른 꼬치는 기둥 구멍에", fz, st["위 기둥 꼬치"], [st["받침"]])
    low("막대가 왼쪽으로 가면 바깥 벽에", fx(-1), rod_solid(), [st["받침"]])
    low("막대가 앞으로 가면 안내 구멍에", fz, rod_solid(ADV0), [st["받침"]])
    low("막대가 위로 가면 위 롤러에", lambda m, d: m.translate((0, float(d), 0)), rod_solid(adv_of(0.0)), [put_wheel(wheel_local(), True, 0.0, D_OFF)])
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    """지름 16 손가락이 손잡이 꼬치 끝 15 mm 를 감쌈. 막대는 벽에 닿은 자리(가장 왼쪽)"""
    best = (1e9, "", 0)
    f0 = cyl_x(-KNOB_R, 0, KNOB_X0 + SK_KN - FING_L, KNOB_X0 + SK_KN, FING_D / 2, 64)
    for a in range(0, 360, 5):
        f = put_worm(f0, a)
        for k, m in {**statics(), "위 휠": put_wheel(wheel_local(), True, a), "막대": rod_solid()}.items():
            if _bb_hit(f, m, 30.0):
                g = float(f.min_gap(m, 30.0))
                if g < best[0]:
                    best = (g, k, a)
    return best


FING_D, SQUEEZE, PINCH_LIM = 16.0, 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                        # 좁은 자리를 다시 볼 때의 점 간격


# 아래 두 함수는 손가락 끼임 공통 셈법(pinch_ref)을 그대로 옮긴 것: 손가락을 16 에서 12 까지 누르는 동안의 힘. 예외는 두 면이 90도 넘게 벌어질 때 하나뿐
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


SHUT = "막힌 방"                                   # 지름 6 끝도 밖에서 못 들어가는 자리


def near_tab(g, h=0.4, pad=20.0):
    """윤곽 g(자기 좌표) 까지의 거리가 들 수 있는 범위(아래, 위)를 바로 주는 표. h 간격 격자점의 거리는 쓸 때 한 번만 재고, 격자점에서 벗어난 만큼을 빼고 더함(거리는 간 길이보다 많이 바뀌지 못함).
    이 범위로 답이 정해지는 자리는 실제 거리를 다시 재지 않음(답은 같음)"""
    b = np.array(g.bounds)
    o, m = b[:2] - pad, np.ceil((b[2:] - b[:2] + 2 * pad) / h).astype(int) + 1
    D = np.full(int(m[0] * m[1]), np.nan)

    def span(q):
        i = np.rint((q - o) / h).astype(int)
        ok = ((i >= 0) & (i < m)).all(axis=1)
        lo, hi, i = np.zeros(len(q)), np.full(len(q), np.inf), i[ok]
        c = i[:, 0] * m[1] + i[:, 1]
        new = np.unique(c[np.isnan(D[c])])
        if len(new):
            D[new] = shapely.distance(shapely.points(o + h * np.stack([new // m[1], new % m[1]], 1)), g)
        off = np.linalg.norm(q[ok] - (o + h * i), axis=1) + 1e-6
        lo[ok], hi[ok] = D[c] - off, D[c] + off
        return lo, hi
    return span


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first_=True, audit=None, fing=FING_D, wide=None, room=None, part=(0, 1)):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽.  first_: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리, wide: 90도 넘게 벌어져 뺀 자리를 담을 목록(값은 안 바뀜).  fing: 들어가는 손가락 지름.  room: 손가락 가운데 자리에 지름 6 끝이라도 들어갈 수 있는가(못 들어가는 자리는 빼고 audit 에 적음)
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    G, E, mv, TB = {}, {}, {}, {}
    for nm, (gr, g, _) in bodies.items():
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm], TB[nm] = np.array(h * (n if still else 1), dtype=object), rim(g, fine), near_tab(g)
        far = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 8.0
        mv[nm] = np.abs((np.roll(A[gr], -1) - A[gr] + math.pi) % (2 * math.pi) - math.pi) * far + np.linalg.norm(np.roll(C[gr], -1, axis=0) - C[gr], axis=1)
    dist = lambda q, g: shapely.distance(shapely.points(q), g)   # noqa: E731

    def at(nm, k, j, d):
        """k 자세에서 둘레 점 j 의 바깥쪽 d 만큼 떨어진 자리"""
        a, c = A[bodies[nm][0]][k], C[bodies[nm][0]][k]
        q = E[nm][0][j] + np.asarray(d, float)[..., None] * E[nm][1][j]
        co, si = np.cos(a), np.sin(a)
        return np.stack([co * q[..., 0] - si * q[..., 1] + c[..., 0], si * q[..., 0] + co * q[..., 1] + c[..., 1]], -1)

    def span(nm, k, p):
        """k 자세의 몸 nm 에서 점 p 까지의 거리가 들 수 있는 범위"""
        a, r = A[bodies[nm][0]][k], p - C[bodies[nm][0]][k]
        co, si = np.cos(a), np.sin(a)
        return TB[nm](np.stack([co * r[:, 0] + si * r[:, 1], co * r[:, 1] - si * r[:, 0]], 1))

    def clear(nm, k, p, r):
        """점 p 가 k 자세의 몸 nm 에서 r 이상 떨어져 있는가. 표로 정해지지 않는 것만 실제 거리를 잼"""
        lo, hi = span(nm, k, p)
        ok = lo >= r
        q = np.nonzero(~ok & (hi >= r))[0]
        if len(q):
            ok[q] = dist(p[q], G[nm][k[q]]) >= r
        return ok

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
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히). 멀어서 0 을 못 지나는 자리는 표의 아래쪽 값"""
        f, kc, m = np.full((n, len(J)), 50.0), np.arange(0, n, S), len(J)
        en = np.minimum(kc + S, n)
        go = cum[en] - cum[kc]

        def gap(k, j, far):
            p = at(a, k, J[j], np.full(len(k), half))
            lo = span(b, k, p)[0] - half
            q = np.nonzero(lo <= far)[0]
            lo[q] = dist(p[q], G[b][k[q]]) - half
            return lo
        co = np.concatenate([gap(np.repeat(q, m), np.tile(np.arange(m), len(q)), 2 * go.max() + 1e-3) for q in np.array_split(kc, len(kc) * m // 200000 + 1)]).reshape(len(kc), m)
        c1 = np.roll(co, -1, axis=0)
        if not cyclic:
            c1[-1] = 0.0
        for i, (k, e) in enumerate(zip(kc, en)):
            f[k:e] = co[i]
        i, j = np.nonzero(np.minimum(np.abs(co), np.abs(c1)) < go[:, None] + 1e-6)
        k = (kc[i][:, None] + np.arange(S)).ravel()
        j = np.repeat(j, S)
        q = k < np.repeat(en[i], S)
        k, j = k[q], j[q]
        for q in np.array_split(np.arange(len(k)), len(k) // 200000 + 1):
            f[k[q], j[q]] = gap(k[q], j[q], 2 * float(np.diff(cum).max()) + 1e-3)
        return f

    def runs(f, k, j, dr):
        """k 자세에서 거꾸로(dr 반대쪽) 갈 때 지름 12 가 줄곧 들어맞는 자세의 수(k 를 넣어서)"""
        u, i = np.unique(j, return_inverse=True)
        bad, w = f[:, u] <= 0, np.arange(n)[:, None]
        lo, hi = np.where(bad, w, -9 * n), np.where(bad, w, 9 * n)
        a, b = np.maximum.accumulate(lo, axis=0)[k, i], np.minimum.accumulate(hi[::-1], axis=0)[::-1][k, i]
        if cyclic:
            a, b = np.maximum(a, lo.max(axis=0)[i] - n), np.minimum(b, hi.min(axis=0)[i] + n)
            return np.minimum(np.where(dr == 1, k - a, b - k), n)
        return np.where(dr == 1, np.minimum(k - a, k + 1), np.minimum(b - k, n - k))

    def first(a, k, j, dr, L, tests):
        """거꾸로 가며 지름 fing 손가락이 처음으로 들어맞는 걸음 수(없으면 -1). tests: (몸, 떨어져야 할 거리). 여러 자리를 한꺼번에, 앞에서부터 조금씩"""
        out, act, s, w = np.full(len(k), -1), np.arange(len(k)), 0, 8
        while len(act):
            M = s + np.arange(w) < L[act][:, None]
            c, i = np.nonzero(M)
            q = (k[act[c]] - dr[act[c]] * (s + i)) % n
            p, ok = at(a, q, j[act[c]], np.full(len(q), fing / 2)), np.arange(len(q))
            for o, r in tests:
                ok = ok[clear(o, q[ok], p[ok], r)]
            M[:] = False
            M[c[ok], i[ok]] = True
            hit = M.any(axis=1)
            out[act[hit]] = s + M.argmax(axis=1)[hit]
            act, s = act[~hit & (L[act] > s + w)], s + w
            w = max(8, min(2 * w, 128, 200000 // max(1, len(act))))
        return out

    def held_d(a, b, k, j, steps):
        """자세마다 손가락이 눌려 있는 지름을 반씩 좁혀 찾은 (아래, 위). 점에 닿은 원은 작은 것이 큰 것 안에 있으므로, 실제로 닿는 점을 지나는 원을 먼저 구해 두면 반씩 좁힐 때 거의 다시 잴 것이 없음"""
        m = len(k)
        p, u = at(a, k, j, np.zeros(m)), at(a, k, j, np.ones(m)) - at(a, k, j, np.zeros(m))
        d, y, sure, act = np.full(m, float(fing)), np.full((m, 2), np.nan), np.zeros(m, bool), np.arange(m)
        for _ in range(6):
            c = p[act] + d[act, None] / 2 * u[act]
            z = shapely.get_coordinates(shapely.shortest_line(shapely.points(c), G[b][k[act]]))[1::2]
            ok = np.linalg.norm(z - c, axis=1) >= d[act] / 2 - 0.9e-7
            sure[act[ok]] = True
            act, z = act[~ok], z[~ok]
            if not len(act):
                break
            v = z - p[act]
            with np.errstate(all="ignore"):
                new = (v * v).sum(1) / (v * u[act]).sum(1)
            good = (new > 0) & (new < d[act])
            y[act], d[act] = z, np.where(good, new, d[act])
            act = act[good]
        lo, hi = np.full(m, float(squeeze)), np.full(m, float(fing))
        for _ in range(steps):
            t = (lo + hi) / 2
            ok = sure & (t <= d)
            no = np.linalg.norm(p + t[:, None] / 2 * u - y, axis=1) < t / 2 - 1.1e-7
            q = np.nonzero(~ok & ~no)[0]
            if len(q):
                ok[q] = dist(at(a, k[q], j[q], t[q] / 2), G[b][k[q]]) >= t[q] / 2 - 1e-7
            lo, hi = np.where(ok, t, lo), np.where(ok, hi, t)
        return lo, hi

    def enter(a, b, f, k, j, Jj, dr):
        """지름 fing 손가락이 두 몸 사이에 마지막으로 들어맞던 자세부터 squeeze 까지 눌리는 동안 두 면이 벌어진 각 가운데 가장 작은 것(자리마다). 들어간 적이 없으면 nan"""
        out = np.full(len(k), np.nan)
        m = first(a, k, Jj, dr, runs(f, k, j, dr), [(b, fing / 2)]) + 1
        ix = np.nonzero(m)[0]
        for w in np.array_split(ix, int(m.sum()) // 100000 + 1):
            if len(w):
                at0 = np.concatenate([[0], np.cumsum(m[w])[:-1]])
                c = np.repeat(w, m[w])
                q = (k[c] - dr[c] * (np.arange(len(c)) - np.repeat(at0, m[w]))) % n
                cs = closing(a, b, q, q, Jj[c], held_d(a, b, q, Jj[c], 8)[0])[2]
                out[w] = np.minimum.reduceat(np.degrees(np.arccos(cs)), at0)
        return out

    def look(a, b, J, f, rec):
        tip = min(bodies[a][2], bodies[b][2])
        obs = [a] + [o for o in bodies if cover and bodies[o][2] >= tip and o not in (a, b)]
        oth = [o for o in obs if o != a and frozenset((a, o)) not in skip]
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
                v, ang = w / (vn + fric(cs) * vt), np.degrees(np.arccos(cs))
                # 12 를 지날 때 90도 넘게 벌어진 것: 들어갈 때부터 줄곧 그랬던 것만 밀려나는 것으로 뺌. 한 번이라도 90도 이하였으면 이미 물린 것이라 똑같이 셈
                e, c = np.full(len(k), np.nan), at(a, k, J[j], np.full(len(k), half))
                q = np.nonzero((ang > open_max) & (v >= PINCH_LIM))[0]             # 한도 아래인 것은 되짚지 않음
                for o in oth:                                     # 막는 몸부터. 막힌 것(-1)도 아래에서 덮인 자리로 셈
                    ok = clear(o, k[q], c[q], half - 0.3)
                    e[q[~ok]] = -1.0
                    q = q[ok]
                if room is not None and len(q):
                    ok = np.array([bool(room(c[i])) for i in q])
                    e[q[~ok]] = -1.0
                    q = q[ok]
                if len(q):
                    e[q] = enter(a, b, f, k[q], j[q], J[j[q]], np.full(len(q), dr))
                al_ = list(zip(v.tolist(), k.tolist(), j.tolist(), [dr] * len(k), (w / vn).tolist(), (w / np.hypot(vn, vt)).tolist(), ang.tolist()))
                cand += [al_[i] for i in np.nonzero((ang <= open_max) | (e <= open_max))[0]]
                if wide is not None:
                    wide.extend((a, b, v_, g_, None if e_ != e_ else e_, c_, k_, dr) for v_, g_, e_, c_, k_ in zip(*(x[ang > open_max].tolist() for x in (v, ang, e, c, k))))
        hits, cand = [], sorted(cand, reverse=True)
        for s in range(0, len(cand), 256):
            if cand[s][0] <= rec["F"]:
                break
            part_ = cand[s:s + 256]
            K_, j_, D_ = (np.array([q[i] for q in part_]) for i in (1, 2, 3))
            Jj, V_ = J[j_], np.array([q[0] for q in part_])
            C_, L_ = at(a, K_, Jj, np.full(len(K_), half)), runs(f, K_, j_, D_)
            cv = np.array([~clear(o, K_, C_, half - 0.3) for o in oth] if first_ and oth else np.zeros((1, len(K_)), bool))
            hid = cv.any(axis=0)
            if room is not None:
                shut_ = np.array([not h and not room(c) for h, c in zip(hid, C_)])
            else:
                shut_ = np.zeros(len(K_), bool)
            FT, q = np.full(len(K_), -1), np.nonzero(~hid & ~shut_)[0]
            FT[q] = first(a, K_[q], Jj[q], D_[q], L_[q], [(b, fing / 2)] + [(o, fing / 2 - 0.3) for o in obs])
            if audit is not None:                                 # 덮은 몸이 없다면 그 짝 사이에 지름 fing 손가락이 들어간 적이 있는가(안 덮인 자리와 같은 잣대). 있으면 손가락이 입체로 닿는지 따로 살핌
                q = np.nonzero((hid | shut_) & (V_ >= PINCH_LIM))[0]
                FT[q] = first(a, K_[q], Jj[q], D_[q], L_[q], [(b, fing / 2), (a, fing / 2 - 0.3)])
            for i, (v, k, j, dr, rate, arm, ang) in enumerate(part_):
                if v <= rec["F"]:
                    break                                         # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
                if hid[i] or shut_[i]:                            # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                    if audit is not None:
                        audit.append((a, b, [o for o, h in zip(oth, cv[:, i]) if h] if hid[i] else [SHUT], k, J[j], dr, v, ang, C_[i].tolist(), tip, bool(FT[i] >= 0)))
                    continue
                if FT[i] < 0:
                    continue                                      # 지름 16 손가락이 들어간 적이 없음
                back = (k - dr * np.arange(FT[i] + 1)) % n         # 마지막으로 들어갈 수 있던 자세부터
                jj = np.full(len(back), J[j])
                lo, hi = held_d(a, b, back, jj, 12)               # 자세마다 손가락이 눌려 있는 지름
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
    turn_ = {frozenset(q): i % part[1] for i, q in enumerate(sorted(itertools.combinations(bodies, 2), key=lambda q: -len(E[q[0]][0]) * len(E[q[1]][0])))}      # 나눠 셀 때: 짝마다 한 몫에만
    apart = {}                                                    # 짝마다 한 번만: 한 자세라도 지름 12 안으로 가까운가
    for a, b in itertools.permutations(bodies, 2):
        if turn_[frozenset((a, b))] != part[0]:
            continue
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
            continue
        w = frozenset((a, b))
        if w not in apart:
            apart[w] = all(shapely.distance(G[a][i::12], G[b][i::12]).min() >= squeeze for i in range(min(n, 12)))
        if apart[w]:
            continue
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


SETS = ("휠", "막대", "손잡이", "단면", "윗면")
Y_CUT = (0.0, 2.0, 3.8)                             # 위에서 보는 단면을 자르는 자리(웜 축에서 위로): 막대 몸(이뿌리 4.0) 안. 이가 있는 높이는 앞모습 「막대」 에서 봄
X_CUT = (-54.0, -30.0, -12.0, 0.0, 12.0, 24.0, -PIN_X)        # 옆에서 자르는 자리(가로, 휠 가운데에서): 굵은 굴대, 나사산 셋, 오른 팔 앞, 웜 끝 꼬치


def _tab(name, a):
    return os.path.join(os.environ["N195_TAB"], f"{name}{'_'.join(map(str, a))}.pkl")


def share(fn):
    """한 번 만든 단면·격자를 다른 파이썬이 만들지 않고 읽어 씀(run_jobs 가 만든 임시 자리에서. 없으면 그 자리에서 만듦)"""
    @lru_cache(None)
    def g(*a):
        if "N195_TAB" in os.environ and os.path.exists(_tab(fn.__name__, a)):
            with open(_tab(fn.__name__, a), "rb") as fh:
                return pickle.load(fh)
        return fn(*a)
    return g


def save(name, *a):
    """나눠 쓸 것 하나를 만들어 임시 자리에 남김"""
    r = globals()[name](*a)
    with open(_tab(name, a), "wb") as fh:
        pickle.dump(r, fh)


@share
def front2d():
    """앞에서 본 실제 입체의 윤곽: 웜 휠 이, 위 롤러, 아래 롤러(저마다 휠 가운데를 원점으로)"""
    tooth = unary_union([Polygon(q.exterior) for q in K.D.polys(K.D.man_project(gear_teeth()))]).buffer(0)
    return tooth, affinity.translate(roller_at(True, 0.0), -XC, -YU), affinity.translate(roller_at(False, 0.0), -XC, -YL)


@share
def side_cuts(x):
    """가로 x 에서 실제 입체를 자른 옆모습(가로 = 앞으로, 세로 = 위로). 웜은 축을 원점으로"""
    cut = lambda m, dz=0.0, dy=0.0: K.D.man_slice(tf(m, [[0, 0, 1, dz], [0, 1, 0, dy], [-1, 0, 0, 0]]), -(XC + x)).simplify(0.01)   # noqa: E731
    d = {**statics(), **movers(0.0)}
    w = unary_union([cut(d[k], -ZW, -YW) for k in ("웜", "웜 끝 꼬치")])
    out = {k: ("fix", cut(d[k]), 1.0) for k in ("받침", "위 휠", "아래 휠", "막대", "위 기둥 꼬치", "아래 기둥 꼬치")}
    out.update({"웜": ("웜", w, 1.0), "뒤판": ("fix", box(-6, 0, 0, 180), 1.0), "바닥판": ("fix", box(-33, -20, 63, K.BASE_TOP), 1.0)})
    return {k: v for k, v in out.items() if not v[1].is_empty}


@share
def top_cuts(y):
    """높이 YW + y 에서 실제 입체를 자른, 위에서 본 모습(가로, 앞으로). 막대는 왼끝을 원점으로"""
    cut = lambda m, dx=0.0: K.D.man_slice(tf(m, [[1, 0, 0, dx], [0, 0, 1, 0], [0, -1, 0, 0]]), -(YW + y)).simplify(0.01)   # noqa: E731
    d = {**statics(), **movers(0.0)}
    d["받침"], d["막대"] = base_asm(False), bar_local(False).translate((ROD_X0 + ADV0, YW, ZR))        # 막대 뒤 홈(폭 4.8)과 거기 끼는 턱은 서로 메워 손가락 끝(6)이 못 들어가므로 메운 막대로 봄. 막대를 뺀 구멍은 hole_open 에서 봄
    out = {k: ("fix", cut(d[k]), 1.0) for k in ("받침", "위 휠", "웜", "웜 끝 꼬치")}
    out.update({"막대": ("막대", cut(d["막대"], -ROD_X0 - ADV0), 1.0), "뒤판": ("fix", box(-120, -6, 120, 0), 1.0)})
    return {k: v for k, v in out.items() if not v[1].is_empty}


REACH = ((15.4, True, True), (9.4, True, True), (9.4, True, False), (5.8, False, True))      # 쓰는 격자 넷: (지름, 뒤판 전체인가, 막대가 있는가)


@share
def reach_all(h=1.0, dz=0.5):
    """reach 의 격자 넷을 한꺼번에: 물체를 자른 단면과 거리는 한 번만 재고, 지름마다 갈 수 있는 자리만 따로 가림"""
    xs, ys, zs = np.arange(-108.0, 121.0, h), np.arange(YW - 14.0, YW + CD + CLE + 12.0, h), np.arange(1.0, 64.0, dz)
    x2, y2 = np.arange(-72.0, 61.0, h), np.arange(YW - 14.0, YW + 45.0, h)
    P0 = np.stack(np.meshgrid(xs, ys, indexing="ij"), -1).reshape(-1, 2)
    P, ds = shapely.points(P0), sorted({q[0] for q in REACH})
    dm = ds[-1] / 2
    ij = np.stack(np.meshgrid(*(np.minimum(np.arange(len(v)) // 5 * 5 + 2, len(v) - 1) for v in (xs, ys)), indexing="ij"), -1).reshape(-1, 2)
    rep_ = ij[:, 0] * len(ys) + ij[:, 1]                          # 다섯 칸마다 대표 점
    reps, back = np.unique(rep_, return_inverse=True)
    off = np.linalg.norm(P0 - P0[rep_], axis=1)

    def field(m):
        """물체에서 떨어진 거리가 d / 2 이상인 자리(지름마다)"""
        out = np.full((len(zs), len(P)), 99.0)
        for i, z in enumerate(zs):
            g = K.D.man_slice(m, float(z)).simplify(0.02)
            if not g.is_empty:
                q = np.nonzero(shapely.distance(P[reps], g)[back] - off < dm + 0.01)[0]        # 그 밖은 가장 큰 지름의 반보다 멂
                out[i, q] = shapely.distance(P[q], g)
        res = []
        for d in ds:
            n = int(d / 2 / dz) + 1
            ok = np.ones(out.shape, bool)
            for i in range(-n, n + 1):
                q = d * d / 4 - (i * dz) ** 2
                if q > 0:
                    a, b = slice(max(0, i), len(zs) + min(0, i)), slice(max(0, -i), len(zs) + min(0, -i))
                    ok[b] &= out[a] >= math.sqrt(q)
            res.append(ok.reshape(len(zs), len(xs), len(ys)).transpose(1, 2, 0))
        return np.array(res)
    st = statics()
    fix = field(st["받침"]) & field(st["위 기둥 꼬치"])
    fix &= np.any([field(put_wheel(wheel_local(), True, a, D_OFF)) for a in (0.0, 180.0)], axis=0) & np.any([field(put_wheel(wheel_local(), False, a, D_OFF)) for a in (0.0, 180.0)], axis=0)
    fix &= np.any([field(put_worm(worm_local(), a)) & field(put_worm(pin_local(), a)) & field(put_worm(knob_local(), a)) for a in range(0, 360, 45)], axis=0)
    rods = np.any([field(rod_solid(x)) for x in (0.0, ARM_W[0] / 2, ARM_W[0])], axis=0)
    out = {}
    for d, far, rod in REACH:
        i0 = 0 if far else int(round((x2[0] - xs[0]) / h))
        fx = fix[ds.index(d)] & rods[ds.index(d)] if rod else fix[ds.index(d)]
        fx = (fx if far else fx[i0:i0 + len(x2), :len(y2)]).copy()
        see = np.zeros_like(fx)
        see[0], see[-1], see[:, -1], see[:, :, -1] = fx[0], fx[-1], fx[:, -1], fx[:, :, -1]
        while True:                                                # 갈 수 있는 자리에서 여섯 쪽으로, 막힐 때까지 한 번에 쭉
            n = int(see.sum())
            for ax in range(3):
                for flip in (False, True):
                    f, w = (np.flip(np.moveaxis(q, ax, 0), 0) if flip else np.moveaxis(q, ax, 0) for q in (fx, see))
                    i = np.arange(1, len(f) + 1).reshape(-1, 1, 1)
                    w |= f & (np.maximum.accumulate(np.where(w, i, 0), axis=0) > np.maximum.accumulate(np.where(f, 0, i), axis=0))
            if int(see.sum()) == n:
                break
        out[d, far, rod] = see, ((xs if far else x2)[0], ys[0], zs[0])
    return out


def reach(d=5.8, far=False, rod=True):
    """지름 d 인 손가락 끝(공)이 밖에서 이어서 들어갈 수 있는 자리(가로세로 1, 앞뒤 0.5 간격 입체 격자). 6 보다 작게 잡아 격자가 성긴 몫을 메움. 위 절반만(아래는 거울). far: 뒤판 전체 너비와 휠 울타리 밖까지(아니면 웜 둘레만 보고 그 밖은 갈 수 있는 것으로 봄). rod=False: 막대를 뺀 채
    막대 세 자리와 웜 여덟 각을 모두 겹쳐, 어느 때든 갈 수 있으면 갈 수 있는 것으로 봄(센 쪽). 돌려줌 (자리표, 격자의 시작)"""
    return reach_all()[round(d, 1), far, rod]


def hole_open(d=10.0):
    """막대를 뺐을 때 지름 d 손가락 끝(격자 몫 0.6 을 뺀 공)이 오른 구멍이나 다른 데로 들어가, 두 롤러 사이의 막대 길에 닿는 자리 수"""
    see, o = reach(d - 0.6, far=True, rod=False)
    i0, i1, j1, k1 = int(XC - ARM_W[0] - o[0]), int(XC + GR_X - 8.0 - o[0]), int(YW + H_G - o[1]), int((Z_HT + H_G - o[2]) / 0.5)
    return int(see[i0:i1, :j1 + 1, :k1 + 1].sum())


def can_reach(x, y, z, r=3.0):
    """(x, y, z) 에서 r + 1 안에 손가락 끝이 갈 수 있는 자리가 있는가"""
    see, o = reach()
    y = YW + abs(y - YW)
    c, w = [int(round((v - q) / k)) for v, q, k in zip((x, y, z), o, (1.0, 1.0, 0.5))], [int((r + 1) / k) for k in (1.0, 1.0, 0.5)]
    return any(v < 0 or v >= n for v, n in zip(c, see.shape)) or bool(see[tuple(slice(max(0, v - e), v + e + 1) for v, e in zip(c, w))].any())


def touched(spots, d, grid=None):
    """덮여서 뺀 센 자리(끼임 셈의 여섯째 값) 가운데 지름 d 손가락 끝(격자가 성긴 몫 0.6 을 뺀 공)이 밖에서 이어 들어가 닿을 수 있는 것"""
    see, o = grid or reach(d - 0.6, far=True)
    out = []
    for kind, x, y, z, who in spots:
        i, j, k = int(round(x - o[0])), int(round(YW + abs(y - YW) - o[1])), int(round((z - o[2]) / 0.5))
        if kind == "앞":                                           # 앞모습: 낮은 쪽 몸의 앞면보다 뒤로 들어온 것이면 모두
            w = see[max(0, i - 3):i + 4, max(0, j - 3):j + 4, :max(0, k + 1)]
        else:
            w = see[max(0, i - 3):i + 4, max(0, j - 3):j + 4, max(0, k - 6):k + 7]
        if w.any():
            out.append((who, x, y, z))
    return out


def pinch(name, step=0.5, grow=0.0, fing=FING_D, squeeze=SQUEEZE, part=(0, 1), cuts=None):
    """모든 짝의 끼임(공통 셈법). name: 휠 = 앞모습에서 위 휠이 한 바퀴(휠 0.25도마다. 아래 휠은 웜 축에 대해 거울 모양) / 막대 = 앞모습에서 막대가 벽에서 롤러를 벗어날 때까지, 두 휠과 막대가 함께 실제 이로(0.25 mm 마다)
    손잡이 = 왼쪽 모습에서 손잡이 한 바퀴(0.25도마다) / 단면 = 옆으로 자른 실제 단면 여섯에서 웜 한 바퀴(0.25도마다) / 윗면 = 위에서 자른 실제 단면 셋에서 막대가 오가는 동안(0.25 mm 마다).  grow: 윤곽을 그만큼 부풀림
    돌려줌 ({짝: 값}, (덮여 뺀 자리 수, 그 가운데 가장 큰 힘, 짝), 90도 넘게 벌어져 뺀 것, 지름 6 끝도 못 들어가 뺀 것, (한도를 넘는 90도 초과 자리 가운데 들어갈 때의 각을 되짚어 본 수, 그 가운데 들어갈 때는 90도 이하였던 수, 그런 자리 가운데 가장 센 것(들어갈 때 각, 눌린 때 각, 힘, 짝)))"""
    sh = lambda x0, x1, r: box(XC - x1, YW - r, XC - x0, YW + r)   # noqa: E731
    out, au, wd, ent, spots = {}, [], [], [], set()

    def run(bodies, place, n, way, cyclic=True, tag="", room=None, spot=None):
        bodies = {k: (g, q.buffer(grow) if grow else q, z) for k, (g, q, z) in bodies.items()}
        a_, w_ = [], []
        r = pinch_ref(bodies, place, n, lambda a, b: np.full(n, way), step=step, cyclic=cyclic, audit=a_, wide=w_, fing=fing, squeeze=squeeze, room=room, part=part)
        au.extend((q[6], f"{q[0]}~{q[1]}{tag}, 덮은 것 {'·'.join(q[2])}") for q in a_)
        wd.extend((q[2], f"{q[0]}~{q[1]}{tag}, 벌어진 각 {q[3]:.0f}도") for q in w_)
        ent.extend((q[4], q[3], q[2], f"{q[0]}~{q[1]}{tag}") for q in w_ if q[4] is not None)
        spots.update((*(int(round(v)) if isinstance(v, float) else v for v in spot(*q[8], q[9])), f"{q[0]}~{q[1]}{tag}") for q in a_ if q[10] and q[2] != [SHUT])
        out.update({(k[0], k[1] + tag): {q: v[q] for q in ("F", "at", "pt", "ang")} for k, v in r.items()})

    turn, front = 2 * math.pi * KNOB_R, lambda x, y, tip: ("앞", x, y, min(tip, 63.0))
    if name in ("휠", "막대"):
        tooth, *roll = front2d()
        fix = {"오른 안내 토막": (guide_r(), ZG), "왼 안내 토막": (guide_l(), ZG + UP_L), "오른 팔": (upper("R"), Z_AR), "바깥 벽": (upper("W"), Z_AL), "꼬치 가림벽": (pin_walls(), Z_AR),
               "막대 길": (box(XC - ARM_W[0], YW - BEAM_H, XC - GL_X, YW + BEAM_H), ZG), "굵은 굴대": (sh(X_SH, D_X0, SH_R), ZW + SH_R), "웜": (sh(XL, X_SH, RW_TIP), ZW + RW_TIP),
               "웜 끝": (sh(X_END, XL, SK_PIN / 2), ZW + SK_PIN / 2), "손잡이판": (sh(D_X0, D_X1, D_R), ZW + D_R), "바닥판": (box(-120, -20, 120, K.BASE_TOP), 63.0), "울타리": (fence(), FENCE_Z)}
        bodies = {k: ("fix", g, z) for k, (g, z) in fix.items()}
    if name == "휠":
        n = 1440
        bodies["막대"], bodies["아래 휠"] = ("fix", box(XC + GR_X, YW - BAR_H, XC + BAR_L, YW + BAR_H), ZR + BAR_B / 2), ("fix", circ(RF, (XC, YL), 128), G_Z1)
        bodies["막대 등마루"] = ("fix", box(XC + GR_X, YW - RDG[0][0], XC + BAR_L, YW + RDG[0][0]), ZR + BAR_B / 2 + RDG[1][1])
        bodies["롤러"], bodies["웜 휠 이"] = ("휠", roll[0], Z_RT), ("휠", tooth, G_Z1)
        run(bodies, lambda g, k: (0.0, (0.0, 0.0)) if g == "fix" else (2 * math.pi * k / n, (XC, YU)), n, NG * turn / n, spot=front)
    elif name == "막대":
        n, rng = 4 * int(ARM_W[0]) + 1, ARM_W[0]
        bodies["막대"], bodies["막대 등마루"] = ("막대", rack2d(), ZR + BAR_B / 2), ("막대", box(1.0, -RDG[0][0], BAR_L - 5.0, RDG[0][0]), ZR + BAR_B / 2 + RDG[1][1])
        for u, nm in enumerate(("위", "아래")):
            bodies[nm + " 롤러"], bodies[nm + " 웜 휠 이"] = (nm, roll[u], Z_RT), (nm, tooth, G_Z1)

        def place(g, k):
            x = rng * k / (n - 1)
            t = (x - ADV0) / R_EFF
            return {"fix": (0.0, (0.0, 0.0)), "막대": (0.0, (ROD_X0 + x, YW)), "위": (t, (XC, YU)), "아래": (-t, (XC, YL))}[g]
        run(bodies, place, n, rng / (n - 1) / FEED * turn, cyclic=False, spot=front)
    elif name == "손잡이":
        n = 1440
        sd = {"뒤판": ("fix", box(-6, 0, 0, 180), 200.0), "바닥판": ("fix", box(-33, -20, 63, K.BASE_TOP), 200.0), "막대 길(옆)": ("fix", box(0, YW - BEAM_H, ZG, YW + BEAM_H), D_X0 - 0.5), "바깥 벽(옆)": ("fix", box(0, YW - 12.5, Z_AL, YW + 12.5), D_X0 - 0.5),
              "손잡이판(옆)": ("웜", circ(D_R, (0, 0), 128), D_X1), "손잡이": ("웜", circ(ROD_R, (0, KNOB_R), 48), KNOB_X0 + SK_KN), "굵은 굴대(옆)": ("웜", circ(SH_R, (0, 0), 96), D_X0)}
        run(sd, lambda g, k: (0.0, (0.0, 0.0)) if g == "fix" else (2 * math.pi * k / n, (ZW, YW)), n, turn / n, spot=lambda z, y, tip: ("옆", XC - 60.0, y, z))
    elif name == "윗면":
        n, rng = 4 * int(ARM_W[0]) + 1, ARM_W[0]
        for y in cuts or Y_CUT:
            c = top_cuts(y)
            if "막대" in c:
                run(c, lambda g, k: (0.0, (0.0, 0.0)) if g == "fix" else (0.0, (ROD_X0 + rng * k / (n - 1), 0.0)), n, rng / (n - 1) / FEED * turn, cyclic=False, tag=f"(축에서 {y:.0f} 위 단면)", room=lambda q, y=y: can_reach(q[0], YW + y, q[1]), spot=lambda u, z, tip, y=y: ("점", u, YW + y, z))
    else:
        n = 1440
        for x in cuts or X_CUT:
            run(side_cuts(x), lambda g, k: (0.0, (0.0, 0.0)) if g == "fix" else (2 * math.pi * k / n, (ZW, YW)), n, turn / n, tag=f"(가로 {x:.0f} 단면)", room=lambda q, x=x: can_reach(XC + x, q[1], q[0]), spot=lambda z, y, tip, x=x: ("점", XC + x, y, z))
    top = lambda q: (len(q), *max(q, default=(0.0, "")))   # noqa: E731
    shut = [q for q in au if q[1].endswith(SHUT)]
    return out, top([q for q in au if not q[1].endswith(SHUT)]), top(wd), top(shut), (len(ent), sum(0 <= e[0] <= OPEN_MAX for e in ent), sum(e[0] < 0 for e in ent), max((e for e in ent if 0 <= e[0] <= OPEN_MAX), key=lambda e: e[2], default=None)), sorted(spots)


def merge(rs):
    """나눠 센 몫을 하나로"""
    top = lambda i: (sum(r[i][0] for r in rs), *max(r[i][1:] for r in rs))   # noqa: E731
    e = [r[4] for r in rs]
    return {k: v for r in rs for k, v in r[0].items()}, top(1), top(2), top(3), (*(sum(q[i] for q in e) for i in range(3)), max((q[3] for q in e if q[3]), key=lambda q: q[2], default=None)), sorted({x for r in rs for x in r[5]})


@lru_cache(None)
def squeeze_front():
    """앞에서 웜과 휠이 물리는 자리로 들어온 손가락 끝(지름 16 공): 2 mm 격자의 모든 자리에서 손잡이 한 바퀴 동안 남는 틈이 가장 좁을 때.
    공이 놓일 틈은 1.5 mm 마다 자른 실제 단면까지의 거리로 셈. 두 휠은 거울 모양이라 위쪽만. 돌려줌 (들어갈 수 있는 자리 수, 12 아래로 닫히는 자리 수, 가장 좁아진 지름, 그 자리)"""
    st, hs, zs = statics(), np.arange(18.5, 62.0, 1.5), np.arange(20.0, 62.0, 2.0)
    P = np.stack(np.meshgrid(np.arange(-68.0, 49.0, 2.0), np.arange(YW, YW + 31.0, 2.0), indexing="ij"), -1).reshape(-1, 2)
    q, bb = shapely.points(P), box(-90, YW - 14, 70, YW + 46)

    def field(ms):
        """자리마다, 높이마다 단면까지의 거리(높이 수, 자리 수)"""
        out = np.full((len(hs), len(P)), 99.0)
        for i, h in enumerate(hs):
            g = unary_union([K.D.man_slice(m, float(h)) for m in ms]).intersection(bb).simplify(0.02)
            if not g.is_empty:
                shapely.prepare(g)
                out[i] = shapely.distance(q, g)
        return np.stack([np.sqrt(out ** 2 + ((hs - z) ** 2)[:, None]).min(axis=0) for z in zs])
    r0 = field([st["받침"], st["위 기둥 꼬치"], rod_solid(ADV0)])
    mv = [np.minimum(r0, field([put_worm(worm_local(), a), put_wheel(wheel_local(), True, a, D_OFF)])) for a in range(0, 360, 60)]
    top, low = np.max(mv, axis=0), np.min(mv, axis=0)
    fit = top >= FING_D / 2
    d = np.where(fit, 2 * low, 99.0)
    i, j = np.unravel_index(int(d.argmin()), d.shape)
    return int(fit.sum()), int((d <= SQUEEZE).sum()), float(d.min()), (float(P[j][0]), float(P[j][1]), float(zs[i]))


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    st, a0 = statics(), 0.0
    hs = lambda m, o: max([hit(m, x) for x in o] or [0.0])   # noqa: E731
    mv = movers(a0)
    out, cur = [], [st["뒤판"], st["바닥판"]]
    out.append(("받침", max(hs(st["받침"].translate((0, 0, z)), cur) for z in range(0, 31, 3))))
    cur.append(st["받침"])
    for i in range(4):
        out.append((f"받침 꼬치 {i + 1}", max(hs(st[f"받침 꼬치 {i + 1}"].translate((0, 0, z)), cur) for z in range(0, 41, 4))))
        cur.append(st[f"받침 꼬치 {i + 1}"])
    for k in ("아래", "위"):
        out.append((k + " 휠", max(hs(mv[k + " 휠"].translate((0, 0, float(z))), cur) for z in np.arange(0, 60, 1.5))))
        cur.append(mv[k + " 휠"])
        out.append((k + " 기둥 꼬치", max(hs(st[k + " 기둥 꼬치"].translate((float(x), 0, 0)), cur) for x in range(0, 21, 2))))        # 울타리 안에서 가로로
        cur.append(st[k + " 기둥 꼬치"])
    # 웜: 왼쪽에서 바깥 벽 구멍으로, 나사를 박듯 돌리며(앞으로 간 만큼 되돌리면 나사산 무늬가 제자리)
    w = 0.0
    for d in np.arange(0.0, 112.0, 3.0):
        w = max(w, hs(put_worm(worm_local(), a0 + 360.0 * d / P_AX, dx=-float(d)), cur))
    out.append(("웜을 돌려 넣기", w))
    cur.append(mv["웜"])
    out.append(("웜 끝 꼬치", max(hs(mv["웜 끝 꼬치"].translate((0, 0, float(z))), cur) for z in range(0, 31, 3))))
    cur.append(mv["웜 끝 꼬치"])
    out.append(("손잡이 꼬치", max(hs(mv["손잡이 꼬치"].translate((-float(x), 0, 0)), cur) for x in range(0, 31, 3))))
    cur.append(mv["손잡이 꼬치"])
    # 막대: 오른쪽에서 곧게 밀어 롤러 앞까지, 그다음 손잡이를 거꾸로 돌려 끌어들임(막대와 두 휠·웜을 함께 움직임)
    out.append(("막대를 오른쪽에서", max(hs(rod_solid(ADV0 + 23 * PIT + float(x)), cur) for x in range(0, 61, 5))))
    w = max(hs(rod_solid(float(x)), [st["받침"], mv["웜"]]) for x in np.arange(0.02, 84.0, 4.0))
    for i in range(116):                                       # 롤러 이와는 막대 높이에서 자른 실제 모양으로(손잡이 36도마다)
        q = affinity.translate(_cuts()[1], ROD_X0 + adv_of(36.0 * i), YW)
        w = max([w] + [affinity.translate(affinity.rotate(_cuts()[0], ((36.0 * i) % 360) / NG * (1 if up else -1) + (180.0 if up else -180.0 / NG) + D_OFF, origin=(0, 0)), XC, YU if up else YL).intersection(q).area for up in (True, False)])
    out.append(("막대를 끌어들이기", w))
    return out


# ═════════════════ 목록 ═════════════════
base_make = lru_cache(None)(base_print)
wheel_make = lru_cache(None)(wheel_print)
worm_make = lru_cache(None)(worm_print)
bar_make = lru_cache(None)(lambda: bar_local().translate((-BAR_L / 2, 0, BAR_B / 2)))
PARTS = [
    dict(file="195-base.stl", label="받침(판, 휠 기둥 둘, 웜을 받치는 팔과 벽, 막대 길, 휠 울타리 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥과 팔이 위로 서게 뽑아요. 옆 구멍은 위가 뾰족한 눈물 모양이라 서포트(허공을 받쳐 주는 가는 기둥) 없이 뽑혀요"),
    dict(file="195-wheel.stl", label="웜 휠과 롤러(한 몸, 똑같은 것 2개)", count=2, make=wheel_make,
         pose="큰 이가 있는 평평한 면을 바닥에 놓고, 작은 이가 난 롤러가 위로 가게 뽑아요. 서포트 필요 없음"),
    dict(file="195-worm.stl", label="웜(굵은 굴대와 둥근 손잡이판 한 몸)", count=1, make=worm_make,
         pose="둥근 손잡이판을 바닥에 놓고 웜이 위로 서게 뽑아요. 나사산 옆면이 45도 비탈이라 서포트 없이 뽑혀요"),
    dict(file="195-bar.stl", label="이송 막대(위아래에 작은 이가 난 막대)", count=1, make=bar_make,
         pose="등마루가 위로 가게, 넓고 평평한 면을 바닥에 놓고 뽑아요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_X, count=2, use="기둥 꼬치(휠 기둥 끝의 옆 구멍에 가로질러 꽂아 휠을 막음)", at=[]),
    dict(len=SK_KN, count=1, use="손잡이(둥근 손잡이판의 구멍에 꽂음)", at=[]),
    dict(len=SK_AN, count=len(H_AN), use="받침 꼬치(받침 판을 지나 뒤판에)", at=list(H_AN)),
    dict(len=SK_PIN, count=1, use="웜 끝 꼬치(웜 오른쪽 끝의 옆 구멍에 가로질러 꽂아 웜을 막음)", at=[]),
]
RINGS = {2: 0, 4: 0}

def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{k} mm {v}개" for k, v in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
LASH_TXT = 45                                     # 손잡이가 헛도는 각(글). 입체로 잰 값과 5도 안에서 맞는지 검사

GUIDE = dict(
    principle="웜은 나사처럼 생긴 기어예요. 웜 하나가 위와 아래의 똑같은 웜 휠(웜에 물려 도는 톱니바퀴) 둘을 함께 돌려요. "
              "웜의 위쪽에 물린 휠과 아래쪽에 물린 휠은 서로 반대로 돌아요. 그래서 두 휠과 한 몸인 롤러(둥근 굴림대)의 마주 보는 면은 같은 쪽으로 움직이고, "
              "사이에 낀 막대를 한쪽으로 밀어 보내요. 롤러와 막대에 작은 이가 있어서 막대가 미끄러지지 않아요. 휠의 큰 이가 28개라서 웜을 28바퀴 돌려야 휠이 한 바퀴 돌아요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞면에 대요. 굵은 기둥 둘은 위아래로, 두꺼운 벽은 왼쪽에 와요. {SK_AN} mm 꼬치 4개를 앞에서 {'·'.join(H_AN)} 구멍에 꽂아요. 꼬치 앞 끝이 받침 판과 나란해질 때까지 밀어요.",
        "휠 두 개를 작은 이가 난 롤러가 뒤로 가게 하여, 울타리 안의 위아래 기둥에 하나씩 끼워요. 손으로 돌려 보아 가볍게 도는지 봐요.",
        f"위아래 기둥 끝의 옆 구멍에 {SK_X} mm 꼬치를 하나씩 가로질러 꽂아, 양쪽으로 똑같이 나오게 해요. 이제 휠이 앞으로 빠지지 않아요.",
        "웜을 왼쪽에서 벽의 큰 구멍으로 넣어요. 두 휠에 닿으면 나사를 박듯 천천히 돌려 넣어요. 왼쪽에서 보아 시계 반대 방향이에요. 웜의 가는 끝이 오른쪽 팔 밖으로 나올 때까지 돌려요.",
        f"웜 오른쪽 끝의 구멍이 앞을 보게 웜을 조금 돌려요. 앞에서 {SK_PIN} mm 꼬치를 꽂아 양쪽으로 똑같이 나오게 해요. 이제 웜이 왼쪽으로 빠지지 않아요.",
        f"둥근 손잡이판의 구멍에 {SK_KN} mm 꼬치를 끝까지 꽂아요. 이것이 손잡이예요.",
        "막대 앞면에 길게 솟은 등마루가 있어요. 거기에 1 cm 마다 펜으로 줄을 그어요. 등마루가 앞을 보고 뒤의 긴 홈이 구멍 바닥의 턱에 끼게 하여, 홈이 뚫린 끝부터 오른쪽 팔 뒤쪽의 구멍에 넣어요. 롤러에 닿을 때까지 밀어요. 막대를 살짝 밀면서 손잡이를 왼쪽에서 보아 시계 반대 방향으로 돌리면 롤러가 막대를 끌어들여요. 막대가 왼쪽 벽에 닿으면 손잡이가 더 안 돌아요. 억지로 돌리지 말고 멈춰요.",
        f"이번에는 왼쪽에서 보아 시계 방향으로 돌려요. 처음 {LASH_TXT}도쯤은 이 사이 틈 때문에 헛돌아요. 그다음부터 손잡이 한 바퀴마다 막대가 오른쪽으로 {FEED:.0f} mm 쯤 가요. 펜으로 그은 줄로 재어 봐요. "
        "손잡이를 열 바퀴 가까이 돌리면 막대가 롤러에서 벗어나요.",
    ],
    ask=[
        "위 휠과 아래 휠은 어느 쪽으로 도나요? 두 휠이 같은 쪽으로 돈다면 막대는 어떻게 될까요?",
        "웜 하나로 두 휠을 함께 돌리면 두 롤러의 빠르기가 늘 똑같아요. 이것이 왜 중요할까요?",
    ],
    simplify=[
        "롤러와 막대에 작은 이를 냈어요. 3D 모델은 고무를 두른 롤러가 매끈한 막대를 눌러서 보내요. 고무 없이 출력한 것만으로 하면 막대가 미끄러지기 쉬워서, 이가 서로 물리게 했어요. 롤러가 도는 쪽과 막대가 가는 쪽은 모델과 같아요.",
        f"휠의 큰 이 28개, 한 줄 나사인 웜, 웜과 휠의 굵기 비(1 대 4)는 모델과 같아요. 크기만 모델 자리의 1.07배예요(웜과 휠 가운데 사이 {CD:g} mm). 롤러는 모델에서 휠의 1.18배인데 여기서는 {R_EFF / RG:.2f}배예요. 막대를 굵고 튼튼하게 하려고 줄였어요.",
        "두 휠은 앞뒤도 이의 기울기도 똑같은 부품이에요. 3D 모델은 위 휠의 이를 반대로 기울여 그렸어요. 하지만 웜 하나에 위아래로 물리려면 두 휠의 이가 같은 쪽으로 기울어야 해요. 책의 글도 두 바퀴가 똑같다고 해요.",
        "롤러를 웜 휠의 뒤(뒤판 쪽)에 두었어요. 모델은 롤러가 앞에 있어요. 뒤에 두면 웜과 휠이 물리는 모습이 앞에서 잘 보이고, 휠을 받치는 기둥도 튼튼해요.",
        "손잡이를 웜 왼쪽으로 길게 뺐어요. 모델에는 손잡이가 없어요. 막대와 웜이 같은 높이라서 손잡이를 롤러 옆에 바로 달면 막대가 손가락에 부딪혀요. "
        f"그래서 벽이 막대를 막고 손잡이는 벽 바깥에서 돌아요. 이 벽 때문에 막대는 한 번에 {ARM_W[0]:.0f} mm 쯤만 밀어 보낼 수 있어요. 모델에서는 막대가 끝없이 지나가요.",
        "두 휠을 얇은 울타리로 둘러쌌어요. 모델에는 없어요. 손잡이를 한 바퀴 돌려도 휠은 조금만 돌기 때문에 휠이 미는 힘이 아주 세요. 그래서 손가락이 휠 옆으로 들어가지 못하게 막았어요. "
        f"휠의 이뿌리와 울타리 사이는 가장 넓은 데가 {CLE - RG_ROOT:.1f} mm 이고, 울타리의 세로 틈은 {SLIT:g} mm 예요.",
        f"막대는 모델처럼 매끈한 네모가 아니라 높이 {2 * BAR_H:.1f} mm, 앞뒤 {BAR_B + RDG[1][1]:.1f} mm 이고 앞에 등마루, 뒤에 폭 {2 * GRV[0]:g} mm 홈이 있어요. 이 홈에 구멍 바닥의 턱이 끼어요. 막대를 뺐을 때도 손가락 끝이 구멍으로 들어가 롤러에 닿지 못하게 하려는 거예요. 두 롤러 사이는 {2 * (CD - RF):.1f} mm 예요.",
        "나사산의 두 옆면을 똑같이 45도로 했어요. 두 면이 같아야 똑같은 휠을 위와 아래에 모두 쓸 수 있고, 서포트 없이 뽑혀요.",
        f"출력한 이와 구멍에 틈을 두어서 손잡이의 도는 쪽을 바꿀 때 {LASH_TXT}도쯤 헛돌아요. 한쪽으로 계속 돌릴 때는 헛돌지 않아요. 덜 헛돌게 하려고 막대의 위쪽 이와 아래쪽 이를 종이 다섯 장 두께쯤 어긋나게 했어요. "
        "그래서 한쪽으로 갈 때는 한 롤러가, 반대쪽으로 갈 때는 다른 롤러가 먼저 막대를 밀어요.",
    ],
    note="이가 작으니 층 높이를 0.12에서 0.16 mm 로 얇게, 벽은 네 줄 이상으로 뽑아요. 웜은 높이가 130 mm 쯤이니 바깥 벽을 천천히 뽑아요. "
         "막대가 뻑뻑하면 이에 붙은 실밥과 첫 층의 퍼진 테두리를 칼 대신 사포로 다듬어요. 손잡이가 뻑뻑하면 굴대에 연필심 가루를 묻혀요. "
         "손잡이가 갑자기 멈추면 막대가 왼쪽 벽에 닿은 것이니 반대쪽으로 돌려요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def nominal_overlaps():
    worst, who, st = 0.0, "", statics()
    for a in range(0, 360, 20):
        mv = movers(float(a), a // 60)
        ks = list(mv)
        for i, k in enumerate(ks):
            for q, m in [(q, mv[q]) for q in ks[i + 1:]] + list(st.items()):
                v = hit(mv[k], m)
                if v > worst:
                    worst, who = v, f"{k}와 {q}, 손잡이 {a}도"
    ks = list(st)
    for i, k in enumerate(ks):
        for q in ks[i + 1:]:
            v = hit(st[k], st[q])
            if v > worst:
                worst, who = v, f"{k}와 {q}"
    return worst, who


@lru_cache(None)
def tooth_report():
    """실제 단면: (휠 이 수, 휠 이끝 두께 최소, 웜 줄 수, 웜 이끝 두께)"""
    r, tip, cnt = RG_TIP - 0.05, 99.0, 0
    for h in (-GW / 2 + 0.2, 0.0, GW / 2 - 0.2):
        ring = LineString([(r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 7201) + 90 * DEG])
        seg = ring.intersection(K.D.man_slice(gear_teeth(), h))
        ls = [g.length for g in getattr(seg, "geoms", [seg]) if g.length > 0.05]
        cnt, tip = len(ls), min(tip, min(ls))
    ax = K.D.man_slice(tf(worm_teeth(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    ls = [g.length for g in LineString([(-20, RW_TIP - 0.05), (14, RW_TIP - 0.05)]).intersection(ax).geoms]
    mid = [g.centroid.x for g in LineString([(-20, RW), (14, RW)]).intersection(ax).geoms]
    return cnt, tip, P_AX / float(np.mean(np.diff(mid[1:-1]))), min(ls[1:-1])


@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m, z, w, ta, last = p["make"](), 0.25, 99.0, 0.0, None
        top = m.bounding_box()[5]
        wheel = "wheel" in p["file"]
        while z < top:
            s = K.D.man_slice(m, z)
            key = None if s.is_empty else (round(s.area, 5), len(shapely.get_coordinates(s)), *np.round(shapely.get_coordinates(s).sum(axis=0), 4))
            same, last = key == last, key
            if not s.is_empty and not same:                          # 바로 아래와 똑같은 단면은 다시 안 잼
                w = min(w, K.min_wall(s) or 99.0)
                if wheel and z < GW + 0.3:
                    s = s.intersection(circ(RG_ROOT - 0.1))           # 톱니 자체는 빼고(이끝 두께는 따로 잼)
                elif wheel and z > G_Z1 - Z_RT - 0.3:
                    s = s.intersection(circ(R_FLOOR - 0.1))
                elif "bar" in p["file"]:
                    s = s.intersection(box(-99, -BAR_C + 0.1, 99, BAR_C - 0.1))
                ta = max(ta, K.D.thin_area(s.simplify(0.01), K.MIN_WALL))
            z += 0.5
        out[p["label"].split("(")[0]] = (w, ta)
    out["휠을 가운데로 세워 자른 단면"] = (99.0, K.D.thin_area(Polygon(wheel_profile()), K.MIN_WALL))
    return out


PN_KEY = {0.0: "", 0.3: ", grow=0.3", -0.3: ", grow=-0.3", "가는": ", fing=10.0, squeeze=7.5"}
PIECE = {"휠": [", part=(0, 3)", ", part=(1, 3)", ", part=(2, 3)"], "막대": [", part=(0, 3)", ", part=(1, 3)", ", part=(2, 3)"], "손잡이": [""], "윗면": [f", cuts=({y},)" for y in Y_CUT],
         "단면": [f", cuts=({x},)" for x in X_CUT]}          # 짝이나 자르는 자리로만 나눔(간격·자세·대상은 그대로)
PN_JOB = {(k, g): [f"pinch('{k}'{t}{q})" for q in PIECE[k]] for k in SETS for g, t in PN_KEY.items()}
TABS = [["save('front2d')"], ["save('reach_all')"], [f"save('side_cuts', {x})" for x in X_CUT], [f"save('top_cuts', {y})" for y in Y_CUT]]      # 맨 먼저 만들어 나눠 쓰는 것
JOBS = [["smooth()"], ["motion()"], ["play_worst()"], ["assembly_path()"], ["nominal_overlaps()"], ["squeeze_front()"], ["finger_scan()", "lash()"], ["keep_report()", "walls()"], ["stress_rows()", "lock_mu()"]] \
    + [["reach(15.4, far=True)", "reach(9.4, far=True)", "hole_open()"]] + [[q] for k in ("막대", "휠") for g in PN_KEY for q in PN_JOB[k, g]] + [[PN_JOB["단면", g][i] for i in ii] for ii in ((0, 1), (2, 3), (4, 5)) for g in PN_KEY] + [PN_JOB["윗면", g] + PN_JOB["손잡이", g] + PN_JOB["단면", g][6:] for g in PN_KEY]
WORKERS, JOB_T = 7, []                           # 한 번에 돌리는 수, (걸린 초, CPU 초, 맡은 셈)


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n168 처럼). 한 번에 일곱까지, 컴퓨터에 자리가 모자라 멈춘 묶음은 두 번까지 다시. 여럿이 쓰는 단면과 격자(TABS)는 맨 먼저 한 번만 만들어 임시 자리로 나눠 씀(n200 처럼). 묶음마다 걸린 시간은 JOB_T 에 남음"""
    with tempfile.TemporaryDirectory() as d, ThreadPoolExecutor(WORKERS) as ex:
        env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}", "N195_TAB": d}

        def one(j):
            t = time.time()
            for i in range(3):
                q = subprocess.run([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env, check=i == 2)
                if q.returncode == 0:
                    break
                time.sleep(10)
            r, cpu = pickle.loads(q.stdout)
            JOB_T.append((round(time.time() - t, 1), round(cpu, 1), j))
            return r
        i = next(i for i, j in enumerate(JOBS) if j[0].startswith("reach"))
        tab, own = [ex.submit(one, j) for j in TABS], [ex.submit(one, j) for j in JOBS[:i]]      # 나눠 쓰는 것을 안 쓰는 셈은 함께
        tab[0].result()                                           # 앞모습(휠·막대)은 윤곽만 있으면 됨
        own += [ex.submit(one, j) for j in JOBS[i:] if j[0].startswith(("pinch('휠'", "pinch('막대'"))]
        for q in tab:
            q.result()
        raw = [q.result() for q in own + [ex.submit(one, j) for j in JOBS[i:] if not j[0].startswith(("pinch('휠'", "pinch('막대'"))]]
    return {k: v for b in raw for k, v in b.items()}


def check():
    rows = []
    job = run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, ok, t))   # noqa: E731
    st = statics()
    bs = [m.bounding_box() for a in range(0, 360, 30) for k, m in movers(a).items()] + [st["받침"].bounding_box()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    add("자리: 꼬치가 뒤판 구멍에, 모든 부품이 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_AN) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP and hi_y <= K.BOARD_Y[1],
        f"받침 꼬치 {'·'.join(H_AN)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(막대가 벽에 닿은 자리)")
    cnt, gtip, starts, wtip = tooth_report()
    mo = job["motion()"]
    ok = mo is not None and cnt == NG and round(starts, 2) == 1 and abs(RG / RW - 4) < 1e-9 and all(abs(abs(mo[u][0]) - 360 / NG) < 0.05 and mo[u][1] < 0.06 for u in (True, False)) and mo[True][0] > 0 > mo[False][0] and abs(mo["막대"][0] - FEED) < 0.05 and mo["막대"][1] < 0.05
    add("원본과 같은 움직임(입체로 잼): 웜 한 바퀴에 두 휠이 이 하나씩, 서로 반대로, 마주 보는 면은 둘 다 오른쪽으로", ok,
        f"휠 이 {cnt}개, 웜 {starts:.2f}줄, 피치 반지름 {RW:g}·{RG:g}(원본과 같은 1 대 4), 나사산이 누운 각 {LEAD / DEG:.2f}도(원본 8.13). 웜을 45도씩 한 바퀴 돌리며 휠이 노는 범위의 가운데를 잰 값: "
        f"위 휠 시계 반대 방향 {mo[True][0]:.2f}도, 아래 휠 시계 방향 {-mo[False][0]:.2f}도(이 하나 {360 / NG:.2f}도), 고른 돌기에서 벗어난 것 최대 {max(mo[True][1], mo[False][1]):.3f}도. 막대는 오른쪽으로 {mo['막대'][0]:.2f} mm(셈 {FEED:.2f}), 고르게 가는 데서 벗어난 것 최대 {mo['막대'][1]:.3f} mm")
    tb, tr = root_thick()[2:]
    add("이 모양: 이끝 두께 0.8 mm 이상", min(gtip, wtip, tb, tr) >= 0.8, f"휠 큰 이 {gtip:.2f}, 웜 {wtip:.2f}, 롤러 작은 이 {tr:.2f}, 막대 {tb:.2f} mm(실제 단면). 옆면 틈 한쪽 {CLR_T:g}, 이끝 틈 {TIP_CLR:g} mm")
    v, w = job["nominal_overlaps()"]
    add("실제 입체끼리 겹침 0(한 바퀴 20도마다, 막대가 나아가는 동안)", v <= TOL_V, f"모든 쌍 최대 {v:.4f} 세제곱 mm {w}")
    sv, sw = job["smooth()"]
    add("웜과 두 휠, 두 롤러와 막대가 한 바퀴 내내 안 걸림(손잡이 0.5도마다 720자세)", sv <= TOL_V and sw <= TOL_V, f"웜과 휠 이의 겹친 부피 최대 {sv:.4f} 세제곱 mm, 롤러 이와 막대의 겹친 넓이 최대 {sw:.4f} 제곱 mm(실제 입체를 막대 높이에서 자른 모양)")
    pv, pw, far, th = job["play_worst()"]
    add("놀음: 굴대·기둥 틈만큼 어느 쪽으로 밀리고 기울어도 안 겹치고, 가장 멀어져도 이가 물림", pv <= TOL_V and far, f"틈 한쪽 {CLR:g} mm, 휠이 기우는 각 {th:.2f}도(여덟 방향). 겹침 최대 {pv:.4f} {pw}. 웜과 휠이 {2 * CLR:g} mm 멀어진 자리에서도 양쪽 이가 닿음")
    near = [bar_span(a, 0.95 * CLR) for a in (0.0, 75.0, 150.0, 225.0, 300.0)]
    nw = min(q[1] - q[0] for q in near) if None not in near else -1.0
    deep = 2 * ADD_R - 2 * CLR - (DED_R - ADD_R)
    away = max(bar_side(u, a, s_, CLR if u else -CLR) for u in (True, False) for a in (0.0, 60.0, 120.0) for s_ in (1, -1))
    cr = (math.sqrt(RF ** 2 - (R_EFF * math.cos(20 * DEG)) ** 2) - R_EFF * math.sin(20 * DEG) + ADD_R / math.sin(20 * DEG)) / (PIT * math.cos(20 * DEG))
    add("막대가 두 롤러에 늘 물리고 안 끼임(미끄러짐 없음: 마찰에 맡기지 않음)", nw >= 0.03 and deep >= 1.0 and away < 0.6 and cr >= 1.2,
        f"막대 위아래 이를 {RACK_OFF:g} mm 어긋나게 해도, 두 휠이 틈만큼 웜 쪽으로 가장 다가온 자리에서 막대가 놀 자리가 {nw:.2f} mm 남아 안 낌. 두 휠이 가장 멀어지고 막대가 한쪽으로 붙어도 이가 {deep:.2f} mm 물림(이 높이 {2 * ADD_R:g}), "
        f"그때 막대를 밀면 {away:.2f} mm 안에서 이가 받음. 롤러 하나에 늘 이 {cr:.2f}개가 물림")
    la = job["lash()"]
    add("헛도는 양을 입체로 재어 학생 글에 적음", abs(la - LASH_TXT) <= 5 and f"{LASH_TXT}도" in GUIDE["steps"][8], f"도는 쪽을 바꿀 때 손잡이 {la:.0f}도(막대가 노는 거리 {mo['막대'][2]:.2f} mm 와 웜 축 방향 틈 {2 * AX:g} mm 의 몫. 휠 하나가 웜에서 노는 각은 {max(mo[u][3] for u in (True, False)):.2f}도지만, 어긋난 막대 이가 두 휠의 틈을 서로 메움)")
    kr = job["keep_report()"]
    add("손으로 당겨도 모양이 막음(입체를 조금씩 옮겨 처음 닿은 뒤 걸리는 부피 0.3 세제곱 mm 넘게)", all(b > 0.3 and d < 1.0 for d, b in kr.values()), "; ".join(f"{k} {d:.2f} mm 가서 {b:.1f}" for k, (d, b) in kr.items()))
    lk = job["lock_mu()"]
    lm, lat = min((float(x), k) for k, x in lk.items())
    add(f"손 힘이 치우치거나 비스듬해도 안 잠김: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", lm >= LOCK_NEED and beam_check() < 1e-3,
        f"손가락 자리 셋(손잡이판 가까이·가운데·꼬치 끝)과 곧게·지름 쪽 15도·축 쪽 15도 아홉 경우의 최소 {lm:.2f}({lat[0]}, {lat[1]}). 받침 구멍 둘의 마찰과 웜 끝 턱 마찰을 모두 같은 마찰로. "
        f"휠 쪽은 기둥 마찰이 이의 힘보다 늘 작아(마찰 {LOCK_NEED:.2f} 에서 기둥 몫 {LOCK_NEED * H_IN * math.sqrt(1 + mesh(LOCK_NEED)[1] ** 2 + mesh(LOCK_NEED)[0] ** 2):.1f}, 이의 팔 {RG:g} mm) 안 잠김. 굴대 셈은 닫힌 식과 대조함")
    nd = {m: float(need_hand(m)) for m in (0.2, 0.3, 0.5, 0.77)}
    add("손 10 뉴턴으로 넉넉히 돌아감(마찰 0.5 에서 1.5배, 0.77 에서 1.1배 이상)", 0 < nd[0.5] <= HAND / 1.5 and 0 < nd[0.77] <= HAND / 1.1,
        "막대에 1 뉴턴 짐(막대 무게의 여섯 배, n157 과 같은 짐)을 걸고 돌릴 때 손잡이에 드는 힘: " + ", ".join(f"마찰 {m:g} 에서 {f:.2f}" for m, f in nd.items()) + " 뉴턴. 휠 무게, 기둥·굴대 받침 둘·웜 끝 턱의 마찰을 모두 넣고, 짐을 휠 하나가 다 받는 나쁜 경우")
    vm = 2 * math.pi * 2 * R_EFF / NG
    unb = K.SKEWER_D ** 2 * math.pi / 4 * SK_KN * 0.7e-6 * KNOB_R * 1e-3 * (4 * math.pi) ** 2
    add("1초에 두 바퀴로 돌려도 됨", vm < 50 and unb < 0.1, f"둥글고 치우침 없는 부품만 고르게 돌아 빨라지는 힘이 없음. 휠은 14초에 한 바퀴, 막대는 1초에 {vm:.0f} mm. 손잡이 꼬치가 바깥으로 당기는 힘 {unb:.3f} 뉴턴. 무게에 맡기는 부품 없음")
    sr = job["stress_rows()"]
    add(f"부러지지 않음(마찰 0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for s, l_ in sr.values()),
        f"막대나 휠을 손으로 {HOLD:g} 뉴턴까지 붙잡거나 막대가 벽에 닿은 채 손잡이를 10 뉴턴으로 억지로 돌리며(휠 하나가 다 받음), 손 힘이 굴대를 옆으로도 미는 경우. 웜이 휠을 미는 힘 최대 {max(x[0] for x in held().values()):.0f} 뉴턴. " + "; ".join(f"{k} {s:.1f}(한계 {l_:.1f})" for k, (s, l_) in sr.items()))
    ap = anchor_pull()
    add(f"받침 꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {x:.1f}" for k, x in ap.items()) + " 뉴턴. 손 힘은 26방향·12자세")
    fg, fw, fa = job["finger_scan()"]
    tipz = ZW + KNOB_R + ROD_R
    add(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치는 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 한 바퀴 내내 다른 것과 {FING_NEED:g} mm 이상", KNOB_R >= 18 and D_X1 - KNOB_X0 >= 8 and tipz <= TIP and fg >= FING_NEED - 1e-3,
        f"축에서 {KNOB_R:g}, 물림 {D_X1 - KNOB_X0:.1f}, 꼬치가 뒤판에서 가장 멀 때 {tipz:.1f}, 가장 가까운 것 {fw} {fg:.1f} mm(5도마다, 막대가 벽에 닿은 자리)")
    pn = {g: {k: merge([job[q] for q in PN_JOB[k, g]]) for k in SETS} for g in PN_KEY}
    seen_ = {d: job[f"reach({d - 0.6:.1f}, far=True)"] for d in (FING_D, 10.0)}
    got = {g: touched([x for q in pn[g].values() for x in q[5]], 10.0 if g == "가는" else FING_D, seen_[10.0 if g == "가는" else FING_D]) for g in PN_KEY}
    tell = lambda g: ", ".join(f"{a}~{b} {v['F']:.1f} 뉴턴(벌어진 각 {v['ang']:.0f}도)" for (a, b), v in sorted((x for q in pn[g].values() for x in q[0].items()), key=lambda x: -x[1]["F"])[:2]) or "닫히는 쌍 없음"   # noqa: E731
    cut_ = lambda i: (lambda q: f"{sum(x[0] for x in q)}곳(12 를 지날 때 가장 큰 값 {max(q, key=lambda x: x[1])[1]:.0f}, {max(q, key=lambda x: x[1])[2]})")([x[i] for x in pn[0.0].values()])   # noqa: E731
    ent = [x[4] for x in pn[0.0].values()]
    gap = CLE - RG_ROOT
    add("손가락 끼임(공통 셈법): 지름 16 손가락이 들어갔다가 12 까지 눌릴 때의 힘 31.8 뉴턴 아래, 부품이 0.3 mm 크거나 작게 나와도", all(v_["F"] < PINCH_LIM for g in (0.0, 0.3, -0.3) for q in pn[g].values() for v_ in q[0].values()) and gap < 5.0 and SLIT <= 5.0,
        "모든 짝을 다섯 가지로 봄(휠 한 바퀴 0.25도마다 / 막대와 두 휠이 함께, 막대 0.25 mm 마다 / 왼쪽에서 본 손잡이 0.25도마다 / 옆으로 자른 실제 단면 일곱 / 위에서 자른 실제 단면 셋. 둘레 점 0.5 mm, 닫히는 경계와 가장 센 자리는 0.1 mm 마다). "
        + " / ".join({0.0: "제 크기: ", 0.3: "0.3 mm 크게: ", -0.3: "0.3 mm 작게: "}[g] + tell(g) for g in (0.0, 0.3, -0.3))
        + f". 제 크기에서 뺀 자리: 다른 부품이 먼저 덮은 것 {cut_(1)}, 지름 6 끝도 밖에서 못 들어가는 웜 뒤쪽 빈 방 {cut_(3)}, 두 면이 90도 넘게 벌어져 밀려나는 것 {cut_(2)}. "
        f"참고(판정에 안 넣음) 가는 손가락 10 이 7.5 로: {tell('가는')}. 휠 둘레 울타리와 이뿌리 사이 틈이 가장 넓은 데서 {gap:.2f} mm, 울타리의 세로 틈 {SLIT:g} mm")
    bit = [e[3] for g in (0.0, 0.3, -0.3) for x in pn[g].values() for e in [x[4]] if e[3]]
    opn = job["hole_open()"]
    hole = shapely.maximum_inscribed_circle(Polygon([(-H_G, 0), (H_G, 0), (H_G, Z_HT - Z_HB), (0, Z_HT - Z_HB + H_G), (-H_G, Z_HT - Z_HB)]).difference(Polygon([(-RIB[0], -1), (RIB[0], -1), (RIB[0], RIB[1]), (RIB[2], RIB[0] + RIB[1] - RIB[2]), (-RIB[2], RIB[0] + RIB[1] - RIB[2]), (-RIB[0], RIB[1])])), tolerance=0.01).length * 2
    nip = 2 * (CD - RF)
    add("손가락이 이미 물린 뒤에 벌어지는 자리와 덮인 자리: 들어갈 때(지름 16)부터 12 까지 한 번이라도 90도 이하였으면 똑같이 판정하고, 덮여서 뺀 센 자리에는 손가락이 입체로 안 닿음", not any(got[g] for g in PN_KEY) and nip >= 10.0 and opn == 0 and hole < 9.4,
        f"12 를 지날 때 90도 넘게 벌어지고 31.8 뉴턴을 넘는 자리(제 크기) {sum(e[0] for e in ent)}곳을 모두 되짚음: 덮인 것 {sum(e[2] for e in ent)}곳, 안 덮였는데 90도 이하였던 것 {sum(e[1] for e in ent)}곳" + (f"(세 크기에서 가장 센 것 {max(bit, key=lambda e: e[2])[2]:.0f} 뉴턴 {max(bit, key=lambda e: e[2])[3]}, 위 줄의 셈에 넣어 판정함)" if bit else "")
        + ". 덮여서 뺀 자리 가운데 그 두 부품만 보면 손가락이 들어갔다가 31.8 뉴턴 넘게 눌리는 자리에, 밖에서 이어 들어간 손가락 끝이 닿는 곳: " + ", ".join(f"{ {0.0: '제 크기', 0.3: '크게', -0.3: '작게', '가는': '가는 손가락 10'}[g] } {len(got[g])}곳(살핀 자리 {sum(len(q[5]) for q in pn[g].values())})" + (f" {got[g][:3]}" if got[g] else "") for g in PN_KEY)
        + f". 막대를 뺀 구멍은 바닥의 턱 때문에 지름 {hole:.1f} 까지만 들어가, 지름 10 손가락 끝이 안쪽 롤러에 닿는 자리 {opn}곳(두 롤러 사이는 {nip:.1f} mm)")
    fn_, fp, fd, fq = job["squeeze_front()"]
    add("앞에서 웜과 휠이 물리는 자리에 손가락(지름 16)을 대도 12 로 안 눌림(입체, 2 mm 격자)", fn_ > 1000 and fp == 0, f"들어갈 수 있는 자리 {fn_}곳에서 손잡이 한 바퀴(60도마다) 동안 가장 좁아져도 지름 {fd:.1f} mm 가 남음(가로 {fq[0]:.0f}, 세로 {fq[1]:.0f}, 앞으로 {fq[2]:.0f})")
    pt = job["assembly_path()"]
    wv, wk = max((x, k) for k, x in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", wv <= TOL_V, ", ".join(k for k, _ in pt) + f": 겹침 최대 {wv:.4f} 세제곱 mm {wk if wv > 1e-6 else ''}. 웜은 왼쪽에서 나사처럼 돌려 넣음(3 mm 마다)")
    wl = job["walls()"]
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 자른 단면)", all(a >= K.MIN_WALL and t < 0.5 for a, t in wl.values()), "구멍 둘레 살과 2 mm 보다 얇은 곳의 넓이: " + ", ".join(f"{k} {a:.2f}·{t:.2f}" if a < 90 else f"{k} 구멍 없음·{t:.2f}" for k, (a, t) in wl.items()))
    ok, tx = True, []
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, zc = tm.face_normals[:, 2], tm.triangles_center[:, 2]
        oh = float(tm.area_faces[(nz < -0.72) & (zc > 0.05)].sum())
        wt, one = _watertight(m), len(m.decompose()) == 1
        ok = ok and wt and one and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6
        tx.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}·{b[4] - b[1]:.0f}·{b[5]:.0f}(뜬 면 {oh:.2f}){'' if wt and one else ' 물샘'}")
    add("출력: STL 이 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(tx))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    want = {}
    for q in SKEWERS:
        want[q["len"]] = want.get(q["len"], 0) + q["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t for t in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼") if any(q in t for t in texts)]
    ok = not bad and cut == sorted(want.items()) and all(k % 5 == 0 and k >= 15 for k in want) and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] for h in H_AN) and SK_BACK == -K.BOARD_T - 2
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, f"{CUT_TXT}, 단계 {len(GUIDE['steps'])}개" if ok else f"틀림 {bad} {cut}")
    return rows


# ═════════════════ 그림 ═════════════════
A_FIG = 0.0
SKC = ("#c8a165", "#6b4f2a")
COL = {"막대": ("#f9a8d4", "#9d174d"), "받침": ("#fde3c4", "#b45309"), "위 휠": ("#93c5fd", "#1e40af"), "아래 휠": ("#a7d8c8", "#0f766e"), "웜": ("#fbbf24", "#92400e")}
ORDER = [f"받침 꼬치 {i + 1}" for i in range(4)] + ["막대", "위 휠", "아래 휠", "웜", "웜 끝 꼬치", "위 기둥 꼬치", "아래 기둥 꼬치", "손잡이 꼬치"]


@lru_cache(None)
def views():
    """앞모습과 왼쪽에서 본 모습(가로 = 뒤판에서 앞으로)"""
    d = {k: m for k, m in all_solids(A_FIG, 6).items() if k not in ("뒤판", "바닥판")}
    pj = lambda m: K.D.man_project(m).simplify(0.02)   # noqa: E731
    fr = {k: pj(m) for k, m in d.items()}
    sd = {k: pj(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])) for k, m in d.items()}
    return fr, sd


@lru_cache(None)
def worm_lines():
    """앞에서 본 나사산 마루 줄"""
    out = []
    for k in range(-4, 5):
        pts = []
        for j in range(-18, 19):
            psi = (90 + 5 * j) * DEG
            x = P_AX / 2 - P_AX * psi / (2 * math.pi) + k * P_AX
            if XL <= x <= X_SH:
                pts.append((XC - x, YW - RW_TIP * math.cos(psi)))
        if len(pts) > 6:
            out.append(pts)
    return out


def front_paint(f, fr, only=None, op=0.95):
    def p(k):
        return only is None or k in only
    if p("받침"):
        f.path(fr["받침"], *COL["받침"], 0.9, op)
    for k in ORDER:
        if not p(k):
            continue
        f.path(fr[k], *COL.get(k, SKC), 0.9, op)
        if k in ("위 휠", "아래 휠"):
            y = YU if k[0] == "위" else YL
            g = affinity.translate(affinity.rotate(K.D.man_slice(gear_teeth(), 0.0), phi_u(A_FIG) if k[0] == "위" else phi_l(A_FIG), origin=(0, 0)), XC, y)
            f.path(unary_union([Polygon(q.exterior) for q in K.D.polys(g)]), COL[k][0], COL[k][1], 0.8)
            f.path(circ(PO_R, (XC, y)), *COL["받침"], 0.8)
        if k == "웜":
            for ln in worm_lines():
                for a, b in zip(ln, ln[1:]):
                    f.line(*a, *b, "dim", extra=' stroke="#92400e" stroke-width="1.6"')
        if k == "아래 휠" and p("받침"):                    # 팔과 벽은 휠보다 앞
            for q in ("R", "W"):
                f.path(upper(q), "#fdba74", "#b45309", 0.8)


def draw_assembly():
    fr, sd = views()
    f = K.Fig(1220, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 왼쪽 옆에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 작은 이가 난 롤러는 웜 휠 뒤에 있어서 앞에서는 테두리만 보여요.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    front_paint(f, fr)
    for h in H_AN[2:]:
        f.skewer_end(*K.hole(h), h, dy=5.5 if h == "F10" else -8.5)
    for h, ty in zip(H_AN[:2], (152, 34)):
        f.path(circ(ROD_R, K.hole(h), 32), "none", "#1d4ed8", 1.2, 1.0, dash="3 2")
        f.label(*K.hole(h), 44, ty, f"{h}(휠 뒤에 꽂은 받침 꼬치)", "start")
    f.arc_arrow(XC, YU, 22, 40, 140)
    f.arc_arrow(XC, YL, 22, 320, 220)
    f.line(76, YW + 12, 98, YW + 12, "arr", False, True)
    f.label(-20, YU + 20, -112, 164, "위 휠(웜 휠과 롤러 한 몸)", "start")
    f.label(-20, YL - 20, -112, 22, "아래 휠(위와 똑같은 것)", "start")
    f.label(-85, YW + 23, -112, 138, "둥근 손잡이판과 손잡이", "start")
    f.label(-6, YW - 2, 44, 68, "웜(나사처럼 생긴 기어)", "start")
    f.label(52, YW, 60, 124, "막대(밀려 나감)", "start")
    f.label(-67, YW - 11, -112, 62, "막대를 막는 벽", "start")
    f.label(30, YW - 10, 44, 54, "오른쪽 팔", "start")
    f.label(-39, YL + 5, -112, 44, "울타리(손가락 막이)", "start")
    f.text(820, 96, "왼쪽 옆에서 본 모습(왼쪽이 뒤판, 오른쪽이 앞)", "t", "start", px=True)
    f.at(880, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T - 10, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for k in ["받침"] + ORDER:
        f.path(sd[k], *COL.get(k, SKC), 0.9, 0.85)
    f.label(ZR, YU + 31, 58, 166, "롤러(작은 이)", "start")
    f.label(39, YU + 28, 58, 154, "웜 휠", "start")
    f.label(QZ, YL, 66, 46, "기둥 꼬치", "start")
    f.path(K.D.man_project(tf(K.prism(fence(), 0, FENCE_Z), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])), "none", COL["받침"][1], 1.4, dash="4 3")
    f.label(FENCE_Z - 1, YL - 30, 66, 30, "울타리(점선)", "start")
    f.label(ZW, YW + KNOB_R, 72, 122, "손잡이", "start")
    f.label(ZW + 18, YW - 10, 72, 80, "손잡이판", "start")
    f.arc_arrow(ZW, YW, 28, 60, 0)
    K.notes(f, 680, [f"● 손잡이를 왼쪽에서 보아 시계 방향으로 한 바퀴 돌리면 두 휠이 이 하나만큼씩 서로 반대로 돌고, 막대가 오른쪽으로 {FEED:.0f} mm 쯤 가요.",
                     "● 두 롤러의 마주 보는 면은 둘 다 오른쪽으로 움직여요. 그래서 사이에 낀 막대가 밀려 나가요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 800)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 4가지와 치수(mm)", "h", "start", px=True)
    S = 2.6

    def put(sh, cx, cy, title, lines=(), inner=()):
        x0, y0, x1, y1 = sh.bounds
        hw, hh = (x1 - x0) / 2, (y1 - y0) / 2
        g.at(cx, cy, S)
        mv = lambda q: affinity.translate(q, -(x0 + x1) / 2, -(y0 + y1) / 2)   # noqa: E731
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(mv(sh), 1.0)
        for q in inner:
            g.path(mv(q), "none", K.D.C["part_s"], 0.8, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, t in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, t, "s", "middle", px=True)
    b = base_asm()
    put(K.D.man_plan(b), 270, 275, "받침(위에서 본 모습)", [f"휠 기둥 지름 {2 * PO_R:g}, 두 기둥 사이 {2 * CD:g}", f"꼬치 구멍 넷, 높이 {b.bounding_box()[5]:.0f}"], [K.D.man_slice(b, z) for z in (ZR, 25.0, 50.0)])
    w = wheel_make()
    put(K.D.man_plan(w), 640, 200, "웜 휠과 롤러(2개, 아래에서 본 모습)", [f"큰 이 {NG}개, 롤러 작은 이 {NR}개, 바깥 지름 {2 * RF:.1f}", f"가운데 구멍 지름 {2 * H_IN:g}"],
        [K.D.man_slice(w, 1.0)])
    pr = Polygon([(z, r) for r, z in wheel_profile()])
    put(unary_union([pr, affinity.scale(pr, 1, -1, origin=(0, 0))]), 1000, 200, "휠을 반으로 자른 모습", ["왼쪽이 롤러(작은 이), 오른쪽이 큰 이", f"높이 {G_Z1 - G_Z0:.0f}"])
    wl = K.D.man_project(worm_local().rotate((0, 0, 180))).simplify(0.02)
    put(wl, 720, 540, "웜(옆에서 본 모습)", [f"왼쪽 둥근 손잡이판 지름 {2 * D_R:g}, 굵은 굴대 지름 {2 * SH_R:g}, 나사산 바깥 지름 {2 * RW_TIP:g}, 오른쪽 끝 굴대 지름 {2 * J_R:g}", f"나사산 사이 {P_AX:.2f}"])
    put(rack2d(), 215, 630, "이송 막대", [f"앞뒤 두께 {BAR_B:g}(등마루까지 {BAR_B + RDG[1][1]:g}), 이 사이 {PIT:.2f}, 위아래 이는 {RACK_OFF:g} 어긋남", f"뒷면에 폭 {2 * GRV[0]:g}, 깊이 {sum(GRV):g} 홈(오른쪽 끝은 막힘)"])
    K.notes(g, 730, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리와 고무줄은 쓰지 않아요.",
                     "뽑을 부품: 받침 1, 웜 휠과 롤러 2, 웜 1, 이송 막대 1"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    fr = {k: q.intersection(box(-200, 0, 107, 250)) for k, q in views()[0].items()}        # 그림의 뒤판이 U 줄 바로 밖에서 끝나므로 거기까지만
    T = GUIDE["steps"]
    base = [fr["받침"], circ(PO_R, (XC, YU)), circ(PO_R, (XC, YL))]
    wh = [fr["위 휠"], fr["아래 휠"], circ(RG_TIP, (XC, YU)), circ(RG_TIP, (XC, YL)), circ(PO_R, (XC, YU)), circ(PO_R, (XC, YL))]
    arms = [upper(k) for k in "RW"] + [fence()]
    px = [fr["위 기둥 꼬치"], fr["아래 기둥 꼬치"]]
    o4 = base + wh + arms + px
    o5 = o4 + [fr["웜"]]
    pg = list(H_AN)
    out = affinity.translate
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base + arms, sk=pg),
        dict(cap=T[2], new=wh, old=base + arms, sk_old=pg),
        dict(cap=T[3], new=px, old=base + wh + arms, sk_old=pg),
        dict(cap=T[4], new=[fr["웜"]], old=o4, sk_old=pg, arrows=[(-98, YW + 32, -70, YW + 32)]),
        dict(cap=T[5], new=[fr["웜 끝 꼬치"]], old=o5, sk_old=pg, text=[(66, YW - 18, "앞에서 꽂아요")]),
        dict(cap=T[6], new=[fr["손잡이 꼬치"]], old=o5 + [fr["웜 끝 꼬치"]], sk_old=pg),
        dict(cap=T[7], new=[fr["막대"].intersection(box(37, 0, 200, 200))], old=o5 + [fr["웜 끝 꼬치"], fr["손잡이 꼬치"]], sk_old=pg, arrows=[(98, YW + 12, 74, YW + 12)]),
        dict(cap=T[8], old=o5 + [fr["웜 끝 꼬치"], fr["손잡이 꼬치"], out(fr["막대"].intersection(box(37, 0, 200, 200)), 0, 0)], sk_old=pg, arrows=[(74, YW + 12, 98, YW + 12)],
             spin=[(XC, YU, 22, 40, 140), (XC, YL, 22, 320, 220)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(A_FIG, 14)          # 막대는 오른쪽으로 나와 보이는 자리에
    pr = lambda n, m: dict(kind="print", file=f"195-{n}.stl", solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-32, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"])] + [sk(SK_AN, h, st[f"받침 꼬치 {i + 1}"]) for i, h in enumerate(H_AN)]),
        dict(text=T[2], add=[pr("wheel", mv["위 휠"]), pr("wheel", mv["아래 휠"])]),
        dict(text=T[3], add=[sk(SK_X, "위 기둥", st["위 기둥 꼬치"]), sk(SK_X, "아래 기둥", st["아래 기둥 꼬치"])]),
        dict(text=T[4], add=[pr("worm", mv["웜"])]),
        dict(text=T[5], add=[sk(SK_PIN, "웜 끝", mv["웜 끝 꼬치"])]),
        dict(text=T[6], add=[sk(SK_KN, "손잡이판", mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[pr("bar", mv["막대"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(({j: eval(j) for j in sys.argv[2:]}, time.process_time())))
