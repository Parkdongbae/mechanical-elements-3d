# 207 웜 두 개로 구동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m207.ts, 설계표 docs/mm507-sheets/207.md.
# 원문: 195 의 변형으로, 웜 두 개와 웜 휠 두 개를 쓴다.
#
# 원본 비율 그대로: 웜 한 줄, 웜 휠 이 28개 둘, 웜 피치 반지름 : 휠 피치 반지름 = 0.15 : 0.616(나사산이 누운 각 8.34도), 두 휠 가운데 사이, 웜 길이, 받침 셋의 자리.
#   왼쪽 웜은 오른나사, 오른쪽 웜은 왼나사, 한 굴대. 두 휠은 굴대 위에 나란히. 굴대를 돌리면 두 휠이 서로 반대로.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 장치 전체가 x = 0 에 대해 거울 모양(손잡이와 왼쪽 끝만 다름).
# 굴대 로컬: 원점 = 굴대 가운데, x = 굴대 축. 휠 로컬: 원점 = 휠 가운데(z = 0 이 굴대 축 높이). 오른쪽 휠을 짓고 왼쪽은 거울로 뒤집음.
# 휠의 이는 나선 평기어 꼴(높이마다 같은 윤곽을 비튼 것, 원본 kit 와 같음): 굴대를 먼저 끼운 뒤 휠을 앞에서 살짝 돌리며 밀어 넣을 수 있음.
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

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))      # 나눠 맡긴 셈으로 혼자 돌 때 core 를 찾게
import core as K  # noqa: E402

NO = 207
NAME = "웜 두 개로 구동"
MODEL = "m207"
DEG = math.pi / 180

# ═════════════════ 맞물림(원본 비율) ═════════════════
NG = 28                          # 웜 휠 잇수(원본)
CD = 37.5                        # 웜 축 ~ 휠 축
UNIT = CD / 0.766                # 원본 1 단위(0.15 + 0.616 = 0.766)
MOD = 0.044 * UNIT
RG = NG * MOD / 2                # 30.16
RW = CD - RG                     # 7.34
P_AX = math.pi * MOD             # 6.767
LEAD = math.atan(P_AX / (2 * math.pi * RW))
A_R = 45.0 * DEG                 # 나사산 옆면(축 단면). 45도라 세워서 서포트 없이 뽑힘
S_W, ADD_W, DED_W = 3.42, 1.15, 1.35
RW_TIP, RW_ROOT = RW + ADD_W, RW - DED_W          # 8.49, 5.99
CLR_T, TIP_CLR = 0.225, 0.5                       # 이 옆면 틈(한쪽): 웜과 휠이 구멍 틈만큼(0.3) 다가와도 0.3·sin 45도 = 0.212 보다 커서 안 겹침. 이끝 틈
RG_TIP = CD - RW_ROOT - 0.4                       # 31.1
RG_ROOT = CD - RW_TIP - TIP_CLR                   # 28.5
GW = 8.0

# ═════════════════ 자리 ═════════════════
XW = 0.95 * UNIT                                  # 휠·웜 자리 46.5
YW, ZW = 70.0, 39.3
YC = YW + CD
H_AN = ("F12", "K12", "P12", "D4", "K4", "R4")   # 받침 꼬치 여섯
CLR = 0.15                                        # 굴대 틈(한쪽)
AX = 0.10                                         # 굴대 앞뒤(축 방향) 틈 한쪽
J_R, SH_R, CO_R = 5.0, RW_TIP + 0.5, RW_TIP + 0.5          # 왼쪽 끝 굴대, 굵은 굴대(왼쪽 나사산이 받침 구멍을 지나가게 더 굵음), 턱
B_L, B_R = J_R + CLR, SH_R + CLR
WL = 0.55 * UNIT / 2                              # 웜 길이의 절반(원본)
H_END = 1.2 * (SH_R - RW_ROOT + 0.3)               # 웜의 손잡이 쪽 끝 비탈의 길이: 나사산 옆면보다 완만해서 골에 든 손가락 끝을 밖으로 밀어 올림
ARM_L, ARM_M, ARM_R = (-84.5, -69.5), (-13.0, 13.0), (69.5, 83.5)
D_X0 = ARM_R[1] + 0.8
D_X1, KNOB_X0 = D_X0 + 13.0, D_X0 + 4.9
D_R, KNOB_R = 23.0, 18.0
SK_KN, SK_PIN, SK_AN, SK_X = 25, 15, 20, 20
PIN_X = ARM_L[0] - AX - K.SKEWER_D / 2            # 굴대 왼쪽 끝을 가로지르는 꼬치 가운데
X_END = PIN_X - K.FIT_D / 2 * math.sqrt(2) - 2.1
ROD_R = K.SKEWER_D / 2
Z_PL = 8.0
WALL, SKIN = 1.6, 1.2                             # 벽 4겹(0.4 mm 씩)의 두께, 위아래 면의 두께: 받침은 속이 거의 빈 것(채움을 안 믿음)으로 셈
PO_R, PF_R = 11.0, 5.5                            # 휠 기둥: 뒤쪽은 굵게(뿌리가 튼튼하게), 앞쪽은 가늘게(마찰로 잠기지 않게)
G_Z0, G_Z1 = Z_PL + 0.5, ZW + GW / 2              # 대롱 뒷면, 휠 앞면 43.3
Z_ST, Z_HS = ZW - GW / 2 + 2.0, ZW - GW / 2 + 2.2 # 기둥의 턱(휠이 뒤로 못 감), 휠 구멍이 좁아지는 곳
H_IN, HF_IN, H_OUT = PO_R + CLR, PF_R + CLR, PO_R + CLR + 2.35
LAND = 9.0                                        # 대롱 뒤 끝에서 기둥에 닿는 길이(그 사이는 0.25 더 넓음)
GRV = (7.7, 11.3)                                 # 휠 앞면의 둥근 홈: 가로지른 꼬치가 가운데 가까이에서만 닿게
PIN_GAP = 0.3
QZ = G_Z1 + PIN_GAP + K.SKEWER_D / 2              # 기둥을 가로지르는 꼬치 높이
PO_TOP = QZ + K.FIT_D / 2 * math.sqrt(2) + 2.1
RIM_IN, W_SP, W_MK, SLOT = RG_ROOT - 5.6, 8.0, 8.6, (2.6, 14.4, 21.6)     # 테 안쪽, 살 폭, 표지 살 폭, 표지 홈
SK_BACK = -8.0
CLE, FENCE_T, FENCE_Z = RG_TIP + 1.2, 3.2, G_Z1 + 0.2                      # 휠 둘레 울타리: 안 반지름, 두께(벽 4겹 둘 = 속까지 참), 앞면
F_Y0, ARM_LO = YW + 12.5, YW - 14.0
LIP = (YW + 14.5, ZW + 10.7)                      # 울타리 아래 끝을 앞으로 더 내민 곳: 위, 앞면 높이. 웜과 휠 사이 구석에 손가락 끝이 앞에서 못 들어가게
LEDGE = (YW + 3.0, YW + 13.5, ZW - GW / 2 - 0.8, SH_R + 1.0)               # 웜 뒤의 턱: 아래, 위, 앞면 높이, 웜 둘레를 비운 반지름. 뒤에서 무는 자리로 손가락 끝이 못 들어가게
WEB = (34.0, SH_R + 0.7 + YW, YW + 24.0, 80.0)          # 울타리 끝을 팔에 잇는 살: 안쪽 살의 가로 절반, 아래, 위, 바깥쪽 살의 바깥 끝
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


# ═════════════════ 굴대(웜 둘 한 몸) ═════════════════
def thread_profile(grow=0.0, tip=RW_TIP):
    """축 단면 한 칸의 (나사산 가운데에서 축 방향, 반지름) 꺾인 점. grow = 옆면을 수직으로 키운 양(휠 이를 파는 칼)"""
    h = S_W / 2 + grow / math.cos(A_R)
    t = math.tan(A_R)
    a, b = h - (tip - RW) * t, h + (RW - RW_ROOT) * t
    if b >= P_AX / 2:                                          # 키운 칼은 이뿌리에서 이웃 나사산과 만남
        return [(-P_AX / 2, RW + (h - P_AX / 2) / t), (-a, tip), (a, tip), (P_AX / 2, RW + (h - P_AX / 2) / t)]
    return [(-P_AX / 2, RW_ROOT), (-b, RW_ROOT), (-a, tip), (a, tip), (b, RW_ROOT), (P_AX / 2, RW_ROOT)]


def thread_body(grow=0.0, tip=RW_TIP, x0=-WL, x1=WL, n=120):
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
def worm_teeth(right=True):
    """웜 하나(굴대 로컬에서 제자리). 오른쪽 = 왼나사(나사산 가운데가 맨 위 x = XW), 왼쪽 = 그 거울(오른나사)"""
    h = H_END + 0.3                                  # 손잡이 쪽 끝은 비탈 속에 묻힐 때까지 이어 감(뽑을 때 나사산 끝이 허공에 뜨지 않게)
    e = (h, 0.01) if right else (0.01, h)
    m = thread_body(x0=-WL - e[0], x1=WL + e[1]).rotate((0, 0, 180)).translate((XW, 0, 0))
    return m if right else m.mirror((1, 0, 0))


@lru_cache(None)
def shaft_local():
    """왼쪽 끝 굴대 + 턱 + 왼쪽 웜 + 굵은 굴대 + 오른쪽 웜 + 굵은 굴대 + 둥근 손잡이판(한 몸)"""
    a, b = XW - WL, XW + WL
    xs = ARM_L[1] + AX                                        # 왼쪽 턱(왼 팔 안쪽 면에 닿아 왼쪽으로 못 감)
    rc = RW_ROOT - 0.3                                        # 웜 속(겉은 나사산 그물의 것)
    h = SH_R - rc
    pf = [(0, X_END), (J_R, X_END), (J_R, xs), (CO_R, xs), (CO_R, -b - (CO_R - rc)), (rc, -b), (rc, -a), (SH_R, -a + H_END), (SH_R, a - h), (rc, a),
          (rc, b), (SH_R, b + H_END), (SH_R, D_X0), (D_R, D_X0), (D_R, D_X1), (0, D_X1)]
    m = tf(revolve(pf, 160).rotate((0, 0, 0.7)), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]]) + worm_teeth(True) + worm_teeth(False)
    m = m - cyl_x(KNOB_R, 0, KNOB_X0, D_X1 + 1, K.FIT_D / 2, 64)
    m = m - tf(mf.Manifold.cylinder(2.41, 0.3, K.FIT_D / 2 + 0.01, 64), [[0, 0, 1, KNOB_X0 - 2.4], [1, 0, 0, KNOB_R], [0, 1, 0, 0]])   # 구멍 끝은 원뿔(서포트 없이)
    return m - tf(K.prism(tear(K.FIT_D / 2), -12, 12), [[0, -1, 0, PIN_X], [1, 0, 0, 0], [0, 0, 1, 0]])     # 끝을 가로지르는 꼬치 구멍(뽑을 때 위가 뾰족)


def shaft_print():
    return tf(shaft_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, D_X1]])


def put_shaft(m, a=0.0, dx=0.0, dy=0.0, dz=0.0):
    """a = 손잡이를 오른쪽에서 보아 시계 반대 방향으로 돌린 각(도) — 원본에서 굴대가 도는 쪽"""
    return m.rotate((a, 0, 0)).translate((dx, YW + dy, ZW + dz))


def knob_local():
    return cyl_x(KNOB_R, 0, KNOB_X0, KNOB_X0 + SK_KN, ROD_R, 32)


def pin_local():
    return _cyl(ROD_R, -SK_PIN / 2, SK_PIN / 2, PIN_X, 0, 32)


# ═════════════════ 웜 휠(이는 웜으로 판 자취) ═════════════════
HOB_DTH, HOB_TH, REACH_X, SPACE_A = 10.0, 800.0, 17.0, 90.0
HOB_Z = [0.475 * k for k in range(-12, 13)]       # 웜과 이가 만날 수 있는 높이(휠을 앞에서 밀어 넣는 동안까지): 5.65 안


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


@lru_cache(None)
def gear2d():
    """이의 윤곽(가운데 높이). 높이마다 판 자취를 비틀림만큼 되돌려 모두 더한 것이 이 사이 하나"""
    sp = unary_union([affinity.rotate(hob_slice(h), h * math.tan(LEAD) / RG / DEG, origin=(0, 0)) for h in HOB_Z]).buffer(0.003).buffer(-0.003)
    sp = max(K.D.polys(sp), key=lambda p: p.area)
    sp = Polygon(sp.exterior).simplify(0.004)
    cut = unary_union([affinity.rotate(sp, 360.0 / NG * k + 180.0, origin=(0, 0)) for k in range(NG)])
    return circ(RG_TIP, n=256).difference(cut)


@lru_cache(None)
def gear_teeth():
    """오른쪽 휠의 이 테(휠 로컬). 비틀림: 높이 z 에서 -z·tan(누운 각)/RG"""
    tw = -GW * math.tan(LEAD) / RG / DEG
    g = gear2d().difference(circ(RIM_IN + 1.0, n=96))
    return K.CM.cross_section(g).extrude(GW, 20, tw).rotate((0, 0, -tw / 2)).translate((0, 0, -GW / 2))


def wheel_face(r_hub, r_rim_in, r_out, n_spokes, w_spoke, w_mark, slot):
    """휠의 앞모습(살 여섯, 맨 위 살은 넓고 긴 구멍 = 표지). glm 이 짠 함수"""
    sw, r0, r1 = slot
    disc = Point(0, 0).buffer(r_out, 128)
    ring = Point(0, 0).buffer(r_rim_in, 128).difference(
        Point(0, 0).buffer(r_hub, 128))
    spokes = []
    for i in range(n_spokes):
        w = w_mark if i == 0 else w_spoke
        spokes.append(affinity.rotate(box(0, -w / 2.0, r_rim_in, w / 2.0),
                                      90.0 + i * 360.0 / n_spokes, (0, 0)))
    windows = ring.difference(unary_union(spokes)).buffer(-1).buffer(1)
    slot_poly = LineString([(0, r0 + sw / 2.0), (0, r1 - sw / 2.0)]).buffer(sw / 2.0, 16)
    return disc.difference(unary_union([windows, slot_poly]))


@lru_cache(None)
def wheel_local(right=True):
    """대롱 구멍: 뒤쪽은 굵은 기둥에, 앞쪽은 가는 기둥에 닿음. 표지 살의 긴 구멍: 왼쪽 휠은 하나, 오른쪽 휠은 둘로 나뉨(뽑은 뒤에 가려내게)"""
    f = wheel_face(H_OUT, RIM_IN, RG_ROOT - 0.6, 6, W_SP, W_MK, SLOT)
    if right:
        f = unary_union([f, box(-2, sum(SLOT[1:]) / 2 - 1.2, 2, sum(SLOT[1:]) / 2 + 1.2)])
    m = (gear_teeth() if right else gear_teeth().mirror((1, 0, 0))) + K.prism(f, -GW / 2, GW / 2) + _cyl(H_OUT, G_Z0 - ZW, 0, n=128)
    z0, zl, zs, z1 = G_Z0 - ZW, G_Z0 - ZW + LAND, Z_HS - ZW, GW / 2
    m = m - revolve([(0, z0 - 1), (H_IN, z0 - 1), (H_IN, zl), (H_IN + 0.25, zl + 0.25), (H_IN + 0.25, zs), (HF_IN, zs), (HF_IN, z1 + 1), (0, z1 + 1)], 128)
    d = (GRV[1] - GRV[0]) / 2
    return m - revolve([(GRV[0] - 0.5, z1 + 0.5), (GRV[0] + d, z1 - d), (GRV[1] + 0.5, z1 + 0.5)], 128)


def wheel_print(right=True):
    return tf(wheel_local(right), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, GW / 2]])


def phi(right, a):
    return a / NG if right else -a / NG


def put_wheel(m, right, a=0.0, d=0.0, dx=0.0, dy=0.0, dz=0.0):
    return m.rotate((0, 0, phi(right, a) + d)).translate(((XW if right else -XW) + dx, YC + dy, ZW + dz))


# ═════════════════ 받침(한 몸) ═════════════════
ARMS = {"왼쪽 팔": ARM_L, "가운데 팔": ARM_M, "오른쪽 팔": ARM_R}
Z_AL, Z_AR = ZW + B_L * math.sqrt(2) + 2.1, ZW + B_R * math.sqrt(2) + 2.1


def arm2d(k):
    return box(ARMS[k][0], ARM_LO, ARMS[k][1], F_Y0 - 0.3)


@lru_cache(None)
def fence():
    """두 휠을 둘러싼 울타리: 이와의 틈이 손가락보다 좁아 손가락이 옆에서 들어가지 못함. 웜이 지나는 아래만 비움. 네 끝은 모두 팔이나 팔에 이은 살에 붙어 있음"""
    cs = [(-XW, YC), (XW, YC)]
    g = unary_union([circ(CLE + FENCE_T, c, 128).intersection(box(-120, F_Y0 - 0.5, 120, 200)) for c in cs] + [box(-WEB[0], WEB[1], WEB[0], WEB[2]), box(-WEB[3], WEB[1], -60, YW + 20), box(60, WEB[1], WEB[3], YW + 20)]).difference(unary_union([circ(CLE, c, 128) for c in cs]))
    return max(K.D.polys(g.buffer(-1.1).buffer(1.1)), key=lambda p: p.area).simplify(0.01)     # 뾰족한 끝을 둥글게


@lru_cache(None)
def plate2d():
    out = [box(ARM_L[0], ARM_LO, ARM_R[1], F_Y0 - 0.3)]
    for x in (-XW, XW):
        out.append(circ(CLE + FENCE_T + 0.5, (x, YC), 128))
    for h in H_AN:
        x, y = K.hole(h)
        out += [circ(K.FIT_D / 2 + 3.0, (x, y))] + ([box(x - 7, y, x + 7, YW)] if y < YW else [])
    out.append(box(-24, K.hole("K12")[1] - 7, 24, K.hole("K12")[1] + 7))
    return unary_union(out).buffer(0.05).buffer(-0.05).simplify(0.02)


def ledge2d():
    """웜 뒤 턱의 옆모습(세로, 앞뒤)"""
    return box(LEDGE[0], 1.0, LEDGE[1], LEDGE[2]).difference(circ(LEDGE[3], (YW, ZW)))


@lru_cache(None)
def base_asm():
    m = K.prism(plate2d(), 0, Z_PL) + K.prism(fence(), 0, FENCE_Z) + K.prism(fence().buffer(-0.05).intersection(box(-120, 0, 120, LIP[0])), Z_PL + 1, LIP[1])
    for k in ARMS:
        m = m + K.prism(arm2d(k), 0, Z_AL if k == "왼쪽 팔" else Z_AR)
    for x0, x1 in ((ARM_L[1] - 1, ARM_M[0] + 1), (ARM_M[1] - 1, ARM_R[0] + 1)):
        m = m + x_prism(ledge2d(), x0, x1)
    for x in (-XW, XW):
        m = m + _cyl(PO_R, 0, Z_ST, x, YC, 128) + _cyl(PF_R, 0, PO_TOP, x, YC, 128)
        m = m - x_prism(tear(K.FIT_D / 2, (YC, QZ)), x - 12, x + 12)
    m = m - x_prism(tear(B_L, (YW, ZW)), ARM_L[0] - 1, ARM_L[1] + 1) - x_prism(tear(B_R, (YW, ZW)), ARM_M[0] - 1, ARM_R[1] + 1)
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
    for n, x in (("왼쪽 기둥 꼬치", -XW), ("오른쪽 기둥 꼬치", XW)):
        d[n] = cyl_x(YC, QZ, x - SK_X / 2, x + SK_X / 2, ROD_R, 32)
    return d


def movers(a):
    return {"왼쪽 휠": put_wheel(wheel_local(False), False, a), "오른쪽 휠": put_wheel(wheel_local(), True, a), "굴대": put_shaft(shaft_local(), a),
            "손잡이 꼬치": put_shaft(knob_local(), a), "굴대 끝 꼬치": put_shaft(pin_local(), a)}


def all_solids(a):
    return {**statics(), **movers(a)}


# ═════════════════ 힘 ═════════════════
AL_N = math.atan(math.tan(A_R) * math.cos(LEAD))
MUS = (0.2, 0.3, 0.5)
X_FING = KNOB_X0 + SK_KN - FING_L / 2             # 손가락 가운데
ED = [e for v in (ARM_L, ARM_M, ARM_R) for e in v]
B_OF = dict(zip(ARMS, (B_L, B_R, B_R)))


def mesh(mu, al=AL_N):
    """웜이 휠 하나를 축 방향 1 N 으로 밀 때: (앞뒤로 비비는 힘, 밀어내는 힘, 드는 돌림힘). al = 이 옆면의 각"""
    ft = math.tan(LEAD + math.atan(mu / math.cos(al)))
    fr = math.sin(al) / (math.cos(al) * math.cos(LEAD) - mu * math.sin(LEAD))
    return ft, fr, RW * ft


def post_react(ft, fr, fx, s):
    """휠 구멍의 두 끝(앞 = 휠 앞면, 뒤 = 대롱 뒤 끝)이 기둥을 누르는 힘. 이가 옆으로 fx, 위로 fr, 앞(s = 1)이나 뒤(-1)로 ft 를 줌. 앞뒤 힘은 휠을 앞뒤로 기울여 두 끝을 엇갈려 누름"""
    zf, zb = G_Z1 - ZW, ZW - G_Z0
    yf = (-s * RG * ft - zb * fr) / (zf + zb)
    return math.hypot(fx * zb / (zf + zb), yf), math.hypot(fx * zf / (zf + zb), -fr - yf)


def post_drag(mu, s, al=AL_N, fh=0.0):
    """휠이 기둥에서 도는 것을 막는 돌림힘(이의 힘 1 N 마다). 두 끝의 마찰과, 앞뒤로 밀려 비비는 면(앞은 가로지른 꼬치, 뒤는 기둥의 턱)의 마찰. fh = 테에서 옆으로 함께 미는 힘"""
    ft, fr, _ = mesh(mu, al)
    a, b = post_react(ft, fr, 1.0 + fh, s)
    return mu / math.sqrt(1 + mu * mu) * (HF_IN * a + H_IN * b) + mu * ft * (GRV[0] if s > 0 else (HF_IN + H_IN) / 2)


@lru_cache(None)
def wheel_lock():
    """휠이 기둥에서 잠기기 시작하는 마찰 계수(앞으로 밀릴 때 = 바로 돌릴 때, 뒤로 밀릴 때 = 거꾸로 돌릴 때)"""
    out = []
    for s in (1, -1):
        lo, hi = 0.05, 3.0
        for _ in range(40):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if post_drag(m, s) < RG else (lo, m)
        out.append(lo)
    return tuple(out)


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


BX = np.array(sorted({X_END, -XW - WL - (CO_R - RW_ROOT), -XW - WL, -XW, -XW + WL, XW - WL - (SH_R - RW_ROOT), XW - WL, XW, XW + WL, -20.0, 20.0, D_X0, D_X1, D_X1 + FING_L / 2, X_FING, KNOB_X0 + SK_KN} | set(ED)))


def shaft_r(x):
    if x < ARM_L[1] + AX:
        return J_R
    if x < -XW - WL - (CO_R - RW_ROOT):
        return CO_R
    if abs(abs(x) - XW) < WL + 3.01 and x < XW + WL:
        return RW_ROOT
    return SH_R if x < D_X0 else D_R if x < D_X1 else 6.0


def beam(loads, moms=()):
    """굴대에 (자리, 힘), (자리, 모멘트)를 걸 때 받침 셋(양 가장자리)의 힘과 굽힘 모멘트"""
    nd = lambda x: int(np.argmin(np.abs(BX - x)))   # noqa: E731
    ei = [2500.0 * math.pi * shaft_r((x + y) / 2) ** 4 / 4 for x, y in zip(BX, BX[1:])]
    _, fo, mm = gap_beam(BX, ei, [nd(e) for e in ED], [CLR] * 6, [(nd(x), p) for x, p in loads], [(nd(x), m) for x, m in moms])
    return {k: abs(fo[2 * i]) + abs(fo[2 * i + 1]) for i, k in enumerate(ARMS)}, mm


@lru_cache(None)
def hand_react(xf, lat, cpl=0.0):
    """손이 자리 xf 를 옆으로 lat N, 비틀림 cpl N mm 로 밀 때 받침 힘"""
    return beam([(xf, lat)], [(xf, cpl)] if cpl else ())[0]


def rub_arm(rs):
    return sum(rs[k] * B_OF[k] for k in ARMS)


@lru_cache(None)
def lock_mu():
    """손잡이를 손 10 N 으로 밀 때 굴대 마찰만으로 잠기기 시작하는 마찰 계수. 손가락 자리(판 바로 앞, 가운데, 꼬치 끝), 곧게·축 쪽 15도·지름 쪽 15도"""
    out = {}
    c, s = math.cos(15 * DEG), math.sin(15 * DEG)
    for nm, xf in (("판 가까이", D_X1 + FING_L / 2), ("가운데", X_FING), ("꼬치 끝", KNOB_X0 + SK_KN)):
        out[nm, "곧게"] = HAND * KNOB_R / rub_arm(hand_react(xf, HAND))
        out[nm, "지름 쪽 15도"] = HAND * c * KNOB_R / rub_arm(hand_react(xf, HAND))
        for sg in (1, -1):
            v = HAND * c * KNOB_R / (rub_arm(hand_react(xf, HAND * c, sg * HAND * s * KNOB_R)) + HAND * s * CO_R)
            out[nm, "축 쪽 15도"] = min(out.get((nm, "축 쪽 15도"), 9.0), v)
    return out


@lru_cache(None)
def weights():
    """무게(뉴턴, 속까지 꽉 찬 것으로 셈 = 센 쪽): 휠, 굴대"""
    return vol(wheel_local()) * 1.25e-6 * 9.81, vol(shaft_local()) * 1.25e-6 * 9.81


def need_hand(mu, load=0.0, xf=None, al=AL_N):
    """천천히 돌릴 때 손잡이에 드는 힘: 두 휠의 무게가 기둥을 누르는 마찰 + 휠마다 테에서 막는 힘 load, 굴대 무게, 손 힘이 굴대를 누르는 마찰, 턱 마찰(두 웜의 축 방향 힘은 맞서 지워지지만 센 쪽으로 넣음)"""
    ft, fr, kt = mesh(mu, al)
    ww, ws = weights()
    fa = max((load * RG_TIP + mu * H_IN * (ww + load)) / max(RG - post_drag(mu, s, al), 1e-6) for s in (1, -1))
    t = 2 * fa * kt + fa * mu * CO_R + mu * B_R * (ws + 2 * fa * math.hypot(fr, ft))
    f = 1.0
    for _ in range(200):
        f = (t + mu * rub_arm(hand_react(xf or X_FING, HAND)) * f / HAND) / KNOB_R
    return f


def rim_force(mu, al=AL_N):
    """손잡이를 10 N 으로 천천히 돌릴 때 두 휠의 테가 함께 밀 수 있는 힘(휠 하나마다)"""
    lo, hi = 0.0, 60.0
    for _ in range(16):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if max(need_hand(mu, m, x, al) for x in (D_X1 + FING_L / 2, X_FING, KNOB_X0 + SK_KN)) <= HAND else (lo, m)
    return lo


@lru_cache(None)
def held():
    """휠 하나를 손으로 붙잡고(이끝 둘레에서 HOLD 까지) 손잡이를 10 N 으로 억지로 돌림. 마찰마다 (축 방향, 앞뒤, 밀어내는 힘, 붙잡는 힘). 굴대 마찰로 줄어드는 몫은 빼지 않음"""
    out = {}
    for mu in MUS:
        ft, fr, kt = mesh(mu)
        fa = min(HAND * KNOB_R / kt, HOLD * RG_TIP / RG)
        out[mu] = (fa, fa * ft, fa * fr, fa * RG / RG_TIP)
    return out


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


def hollow(r):
    """반지름 r 인 둥근 막대가 벽 4겹뿐일 때의 단면 계수"""
    return _w(2 * r, 2 * (r - WALL))


def shell(g):
    """단면에서 벽 4겹만 남긴 것"""
    return g.difference(g.buffer(-WALL))


def plate_moment(a, b, nu=0.35):
    """둘레 a 가 붙잡힌 둥근 판의 가운데 단단한 기둥(반지름 b)에 굽힘 모멘트 1 이 걸릴 때 판의 가장 큰 굽힘 모멘트(길이 1 마다). 처짐 (A r + B r^3 + C/r + r ln r) cos 의 닫힌 식"""
    L = math.log
    M = [[a, a ** 3, 1 / a], [1, 3 * a * a, -1 / a ** 2], [0, 2 * b * b, -2 / b ** 2]]          # 처짐 0, 기울기 0, 기둥 둘레에서 처짐/b = 기울기
    A, B, C = np.linalg.solve(M, [-a * L(a), -(L(a) + 1), -1.0])

    def mr(r):
        f, d1, d2 = A * r + B * r ** 3 + C / r + r * L(r), A + 3 * B * r * r - C / r ** 2 + L(r) + 1, 6 * B * r + 2 * C / r ** 3 + 1 / r
        return abs(d2 + nu * (d1 / r - f / r ** 2)) / (4 * math.pi)
    return max(mr(r) for r in np.linspace(b, a, 40))


@lru_cache(None)
def wheel_frame():
    """휠을 살 여섯과 둥근 테의 입체 뼈대(막대 요소, 허브는 붙박이)로 보고 이의 힘과 붙잡은 손의 힘을 어느 자리에나 검. 살이 나눠 받는 몫을 어림하지 않고 셈. 돌려줌 {(마찰, 살이냐 테냐): 가장 큰 응력}"""
    nr, E, G = 72, 2500.0, 900.0
    Rr, wr = (RIM_IN + RG_ROOT) / 2, RG_ROOT - RIM_IN
    P = [(Rr * math.cos(2 * math.pi * k / nr), Rr * math.sin(2 * math.pi * k / nr)) for k in range(nr)]
    el, fixed = [(k, (k + 1) % nr, wr, "테") for k in range(nr)], []
    for j in range(6):
        c, q = P[j * 12], None
        for i in range(4):
            r = H_OUT + (Rr - H_OUT) * i / 4
            P.append((c[0] / Rr * r, c[1] / Rr * r))
            if i == 0:
                fixed.append(len(P) - 1)
            else:
                el.append((len(P) - 2, len(P) - 1, W_SP, "살"))
        el.append((len(P) - 1, j * 12, W_SP, "살"))
    n = len(P)
    KK, info = np.zeros((6 * n, 6 * n)), []
    for i, j, w, kd in el:
        d = np.subtract(P[j], P[i])
        L = float(np.hypot(*d))
        c, s_ = d / L
        lo, hi = min(w, GW), max(w, GW)
        A, Iz, Iy, Jt = w * GW, GW * w ** 3 / 12, w * GW ** 3 / 12, hi * lo ** 3 * (1 / 3 - 0.21 * lo / hi)
        k = np.zeros((12, 12))
        for (p, q), v in {(0, 6): E * A / L, (3, 9): G * Jt / L}.items():
            k[np.ix_((p, q), (p, q))] += v * np.array([[1, -1], [-1, 1]])
        for ix, I, sg in (((1, 5, 7, 11), Iz, 1), ((2, 4, 8, 10), Iy, -1)):
            m = E * I / L ** 3 * np.array([[12, 6 * L * sg, -12, 6 * L * sg], [6 * L * sg, 4 * L * L, -6 * L * sg, 2 * L * L], [-12, -6 * L * sg, 12, -6 * L * sg], [6 * L * sg, 2 * L * L, -6 * L * sg, 4 * L * L]])
            k[np.ix_(ix, ix)] += m
        T = np.kron(np.eye(4), np.array([[c, s_, 0], [-s_, c, 0], [0, 0, 1]]))
        ix = [6 * i + t for t in range(6)] + [6 * j + t for t in range(6)]
        KK[np.ix_(ix, ix)] += T.T @ k @ T
        info.append((ix, k @ T, w, Iz, Iy, A, lo, hi, kd))
    free = np.setdiff1d(np.arange(6 * n), [6 * f + t for f in fixed for t in range(6)])
    inv = np.linalg.inv(KK[np.ix_(free, free)])

    def node(k, r, fr_, ft_, fz_):
        """테의 k 번 마디 바깥 반지름 r 에 (바깥쪽, 도는 쪽, 앞쪽) 힘"""
        f, a = np.zeros(6 * n), 2 * math.pi * k / nr
        c, s_ = math.cos(a), math.sin(a)
        f[6 * k:6 * k + 3] = fr_ * c - ft_ * s_, fr_ * s_ + ft_ * c, fz_
        f[6 * k + 3:6 * k + 6] = (r - Rr) * fz_ * s_, -(r - Rr) * fz_ * c, (r - Rr) * ft_
        return f
    out = {}
    for mu, (fa, fz, fr, fh) in held().items():
        F = np.array([node(k, RG, -fr, fa, s * fz) + node(g % nr, RG_TIP, 0.0, -fh, s2 * HAND) for k in range(12) for g in range(0, nr, 3) for s in (1, -1) for s2 in (1, -1)]).T
        U = np.zeros_like(F)
        U[free] = inv @ F[free]
        for ix, kt, w, Iz, Iy, A, lo, hi, kd in info:
            q = np.abs(kt @ U[ix])
            for e in (0, 6):
                sg = q[e] / A + q[e + 5] / (Iz / (w / 2)) + q[e + 4] / (Iy / (GW / 2))
                ta = q[e + 3] / (hi * lo * lo / (3 + 1.8 * lo / hi))
                out[mu, kd] = max(out.get((mu, kd), 0.0), float(np.sqrt(sg ** 2 + 3 * ta ** 2).max()))
    return out


@lru_cache(None)
def stress_rows():
    rows = {}

    def put(nm, v, lim):
        if v > rows.get(nm, (0, 0))[0]:
            rows[nm] = (v, lim)
    hands = [beam([(xf, HAND)], [(xf, s * HAND * KNOB_R)] if s else ()) for xf in (X_FING, KNOB_X0 + SK_KN) for s in (0, 1, -1)]
    b_h = {k: max(b[k] for b, _ in hands) for k in ARMS}
    m_h = np.max([m for _, m in hands], axis=0)
    sec = {k: [(z, modulus(shell(K.D.man_slice(base_asm(), z).intersection(arm2d(k))))) for z in (Z_PL + 0.1, 15.0, 25.0, ZW - 9, ZW)] for k in ARMS}
    frame, pm = wheel_frame(), plate_moment(CLE, PO_R)
    front = PF_R - math.sqrt(PF_R ** 2 - (K.FIT_D / 2) ** 2)
    for mu, (fa, fz, fr, fh) in held().items():
        # 한쪽 휠을 붙잡음(왼쪽, 오른쪽), 두 휠을 함께 붙잡음(웜마다 절반)
        for cs in ([(XW, 1.0)], [(-XW, 1.0)], [(XW, 0.5), (-XW, 0.5)], [(XW, 0.5), (-XW, -0.5)]):
            by, my = beam([(x, abs(q) * fr) for x, q in cs], [(x, q * fa * RW) for x, q in cs])
            bz, mz = beam([(x, q * fz) for x, q in cs])
            net = fa if len(cs) == 1 else 0.0
            for i, x in enumerate(BX):
                if x < PIN_X + 3 or x > D_X0:
                    continue
                r = min(shaft_r(x - 0.01), shaft_r(x + 0.01))
                put("굴대(층 사이)", math.hypot((math.hypot(my[i], mz[i]) + m_h[i]) / _w(2 * r) + (net + HAND) / (math.pi * r * r), math.sqrt(3) * HAND * KNOB_R / (math.pi * r ** 3 / 2)), LIM_X)
            for k in ARMS:
                ax = net + HAND if k == "왼쪽 팔" else 0.0             # 축 방향 힘은 왼쪽 팔만 받음
                for z, (zx, zy) in sec[k]:
                    put(f"{k}(층 사이)", (ax * (ZW - z) / zx if z < ZW else 0) + (math.hypot(by[k], bz[k]) + b_h[k]) * max(ZW - z, 0) / zy, LIM_X)
        # 붙잡은 손은 이의 힘과 같은 쪽으로 기둥을 밂. 기둥은 벽 4겹뿐인 것으로
        mp = math.hypot((fa + fh) * (ZW - Z_PL), fr * (ZW - Z_PL) + fz * RG)
        put("휠 기둥 뿌리(벽 4겹만, 층 사이)", mp / hollow(PO_R) + (fz + HAND) / (math.pi * (PO_R ** 2 - (PO_R - WALL) ** 2)), LIM_X)
        put("받침 판(기둥 둘레 굽힘, 위아래 면만)", mp * pm / (Z_PL ** 2 / 6 * (1 - (1 - 2 * SKIN / Z_PL) ** 3)), LIM_P)
        for s in (1, -1):
            nf = post_react(fz, fr, fa + fh, s)[0]
            put("휠 기둥의 가는 앞쪽(벽 4겹만, 층 사이)", nf * (G_Z1 - Z_ST) / hollow(PF_R) + (fz + HAND) / (math.pi * (PF_R ** 2 - (PF_R - WALL) ** 2)), LIM_X)
        put("꼬치 구멍 자리의 기둥(앞으로 당김, 층 사이)", 2.5 * (fz + HAND) / (math.pi * PF_R ** 2 - 2 * PF_R * K.FIT_D), LIM_X)
        put("기둥을 가로지른 꼬치", (fz + HAND) / 2 * (GRV[0] - PF_R + front + 1.0) / _w(K.SKEWER_D), LIM_SK)
        put("굴대 끝 꼬치", (fa + HAND) * ((B_L + SK_PIN / 2) / 2) / 2 / _w(K.SKEWER_D), LIM_SK)
        put("굴대 끝의 꼬치 구멍(층 사이)", 2.5 * (fa + HAND) / (math.pi * J_R ** 2 - K.FIT_D * 2 * J_R), LIM_X)
        nrm = math.hypot(fa, fr)
        # 이 하나의 한 점에 힘이 다 걸려 45도로 퍼진다고 봄: 버티는 폭 = 높이의 두 배라서 높이와 상관없이 3 F / 두께^2
        hw, hg = ADD_W + DED_W, RG_TIP - RG_ROOT
        tw, tg = S_W + 2 * DED_W * math.tan(A_R), P_AX - S_W - 2 * CLR_T / math.cos(A_R) + 2 * (RG - RG_ROOT) * math.tan(A_R)
        nw = math.hypot(fa, math.hypot(fr, fz))
        put("웜 나사산 뿌리(한 점에 걸려 45도로 퍼짐, 층 사이)", 3 * nw / tw ** 2 + nw / (2 * hw * tw), LIM_X)
        put("웜 휠 이 뿌리(한 점에 걸려 45도로 퍼짐)", 3 * nw / tg ** 2 + nw / (2 * hg * tg), LIM_P)
        for kd in ("살", "테"):
            put(f"휠의 {kd}(눕힌 판, 뼈대로 셈)", frame[mu, kd], LIM_P)
    lf = FENCE_Z - Z_PL
    put("울타리 뿌리(손 10 뉴턴으로 윗변을 밂, 층 사이)", HAND * lf / (lf * FENCE_T ** 2 / 6), LIM_X)
    put("손잡이 꼬치", HAND * (KNOB_X0 + SK_KN - D_X1) / _w(K.SKEWER_D), LIM_SK)
    return rows


def peg_pull(sets):
    """n134 의 셈: 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치 하나가 받는 가장 큰 뽑는 힘. sets = 함께 걸리는 힘의 무리들, 무리마다 [(자리, 힘)...] 가운데 가장 나쁜 하나씩"""
    pts = np.array(orient(Polygon(plate2d().convex_hull.simplify(0.3))).exterior.coords)[:-1]
    pegs = np.array([K.hole(h) for h in H_AN])
    S = [(np.array([p for p, _ in s], float), np.array([f for _, f in s], float)) for s in sets]
    best = max(sum(f[:, 2].max() for _, f in S), 0.0) / len(pegs)
    for a, b in zip(pts, np.roll(pts, -1, axis=0)):
        e = np.array([*(b - a), 0.0]) / np.linalg.norm(b - a)
        ds = np.maximum((pegs - a) @ np.array([-e[1], e[0]]), 0.0)
        m = sum(float((np.cross(p - np.array([*a, 0.0]), f) @ e).max()) for p, f in S)
        if m > 0:
            best = max(best, m * ds.max() / (ds ** 2).sum())
    return best


@lru_cache(None)
def anchor_pull():
    dirs = [np.array(v, float) / np.linalg.norm(v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    hand = [((xf, YW + KNOB_R * math.cos(30 * k * DEG), ZW + KNOB_R * math.sin(30 * k * DEG)), tuple(HAND * d)) for k in range(12) for xf in (X_FING, KNOB_X0 + SK_KN) for d in dirs]
    fh = max(v[3] for v in held().values())
    ring = [(x, j * 15 * DEG) for x in (-XW, XW) for j in range(24)]
    at = lambda x, b, z: (x + RG_TIP * math.cos(b), YC + RG_TIP * math.sin(b), z)   # noqa: E731
    grip = [(at(x, b, ZW), (-s * fh * math.sin(b), s * fh * math.cos(b), 0.0)) for x, b in ring for s in (1, -1)]
    return {"손잡이에 손 10 뉴턴": peg_pull([hand]), "휠을 붙잡고 손잡이를 돌림": peg_pull([hand, grip]), "휠을 앞으로 10 뉴턴으로 당김": peg_pull([[(at(x, b, G_Z1), (0.0, 0.0, HAND)) for x, b in ring]])}


# ═════════════════ 움직임을 입체로 ═════════════════
@lru_cache(None)
def gear_near(right):
    """웜 쪽 이만 남긴 것(이 하나 넘게 돌아도 웜에 닿을 수 있는 이는 모두 듦) — 거듭 재는 셈을 빠르게"""
    g = gear_teeth() if right else gear_teeth().mirror((1, 0, 0))
    return g ^ mf.Manifold.cube((60, 30, 20)).translate((-30, -48, -10))


def _teeth(right, a, d=0.0, **kw):
    return put_wheel(gear_near(right), right, a, d, **kw)


def free_side(right, a, sgn, lim=3.0, apart=0.0):
    """굴대를 붙잡고 휠만 sgn 쪽으로 돌려 이가 닿기까지의 각(도). apart = 웜과 휠이 서로 멀어진 거리"""
    w = put_shaft(worm_teeth(right), a, dy=-apart)
    if hit(w, _teeth(right, a, sgn * lim)) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(9):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if hit(w, _teeth(right, a, sgn * mid)) < 1e-4 else (lo, mid)
    return lo


@lru_cache(None)
def motion():
    """두 휠이 실제 입체에서 따라 도는 각: {오른쪽인가: (굴대 한 바퀴에 돈 각, 직선에서 벗어난 최댓값, 노는 각 최소·최대)}"""
    out = {}
    for right in (True, False):
        mids, pl = [], []
        for k in range(9):
            a = 45.0 * k
            p, m = free_side(right, a, 1), free_side(right, a, -1)
            if p is None or m is None:
                return None
            mids.append(phi(right, a) + (p - m) / 2)
            pl.append(p + m)
        turn = mids[-1] - mids[0]
        out[right] = (turn, max(abs(m - mids[0] - turn * k / 8) for k, m in enumerate(mids)), min(pl), max(pl))
    return out


@lru_cache(None)
def hands_of():
    """실제 나사산 입체에서 읽은 나사 방향: 굴대를 고정하고 단면을 축 방향으로 1 mm 옮겼을 때 나사산이 도는 각(도, 앞에서 뒤로 감기는 쪽). 오른나사는 +, 왼나사는 -"""
    out = {}
    for right in (True, False):
        m = tf(worm_teeth(right), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])              # 축을 높이로: (y, z) 평면 단면
        an = []
        for x in (0.0, 1.0):
            c = K.D.man_slice(m, (XW if right else -XW) + x).difference(circ(RW)).centroid
            an.append(math.degrees(math.atan2(c.y, c.x)))
        out[right] = (an[1] - an[0] + 180) % 360 - 180
    return out


@lru_cache(None)
def lash():
    """손잡이가 헛도는 각(도): 이 사이 틈(잰 값) + 굴대 앞뒤 틈. (제자리, 이가 서로 밀어내어 구멍 틈만큼 벌어진 자리)"""
    ax = (2 * AX) / P_AX * 360.0
    far = max(free_side(True, a, 1, apart=2 * CLR) + free_side(True, a, -1, apart=2 * CLR) for a in (0.0, 90.0, 180.0, 270.0))
    return max(motion()[u][3] for u in (True, False)) * NG + ax, far * NG + ax


def _closed(part):
    """웜과 휠이 구멍 틈만큼 가장 가까이 다가온 채(곧게, 휠이 앞뒤·좌우로 끝까지 기움) 손잡이 0.5도마다 한 바퀴: 겹친 부피의 최댓값. 왼쪽은 오른쪽의 거울이라 오른쪽만"""
    q, worst, who = CLR - 0.001, 0.0, ""
    lean = 2 * q / (G_Z1 - G_Z0) / DEG
    zc = (G_Z0 + G_Z1) / 2 - ZW
    g = gear_near(True) ^ mf.Manifold.cube((34, 7, 20)).translate((-17, -32, -10))
    w0 = worm_teeth(True)
    for nm, tx, ty in (("곧게", 0, 0), ("앞으로 기움", 1, 0), ("뒤로 기움", -1, 0), ("왼쪽으로 기움", 0, 1), ("오른쪽으로 기움", 0, -1)):
        sh = 0.0 if tx or ty else -q                                  # 끝까지 기울면 두 끝에서 구멍 틈을 다 써서 더 옮겨 갈 틈이 없음
        d = tilt_in(True, -tx * RG * lean * DEG)                      # 기울면 무는 이가 앞뒤로 옮겨 가므로 이가 기운 만큼 저절로 돌아감
        for k in range(part, 720, 4):
            a = 0.5 * k
            m = g.rotate((0, 0, phi(True, a) + d)).translate((0, 0, -zc)).rotate((tx * lean, ty * lean, 0)).translate((XW, YC + sh, ZW + zc))
            v = hit(put_shaft(w0, a, dy=q), m)
            if v > worst:
                worst, who = v, f"{nm}, 손잡이 {a:g}도"
    return worst, who


closed_0 = lru_cache(None)(lambda: _closed(0))
closed_1 = lru_cache(None)(lambda: _closed(1))
closed_2 = lru_cache(None)(lambda: _closed(2))
closed_3 = lru_cache(None)(lambda: _closed(3))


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
    q = 0.95 * CLR
    for a in (10.0, 100.0, 190.0, 280.0):
        for dy, dz in ((q, 0), (-q, 0), (0, q), (0, -q)):
            w = put_shaft(shaft_local(), a, dy=dy, dz=dz)
            see(hit(w, fix), "굴대와 받침")
            for right in (True, False):
                for wy, wz in ((-q, -0.18), (-q, PIN_GAP - 0.02), (q, 0.0)):
                    m = put_wheel(wheel_local(right), right, a, dy=wy, dz=wz)
                    see(hit(m, w), "휠과 굴대")
                    see(hit(m, fix), "휠과 받침")
        for dx in (AX * 0.95, -AX * 0.95):
            see(hit(put_shaft(shaft_local(), a, dx=dx), fix), "굴대와 받침(축 방향)")
    sh = put_shaft(shaft_local(), 0.0)
    for right in (True, False):
        c = (XW if right else -XW, YC, (G_Z0 + G_Z1) / 2)
        for az in range(0, 360, 45):
            m = put_wheel(wheel_local(right), right, 0.0, dz=0.12).translate(tuple(-v for v in c)).rotate((0, 0, -az)).rotate((0.95 * th, 0, 0)).rotate((0, 0, az)).translate(c)
            see(hit(m, fix), "기운 휠과 받침")
            see(hit(m, st["오른쪽 기둥 꼬치" if right else "왼쪽 기둥 꼬치"]), "기운 휠과 기둥 꼬치")
            see(hit(m, sh), "기운 휠과 굴대")
    far = all(hit(put_shaft(worm_teeth(r), a, dy=-CLR), _teeth(r, a, s * 3.0, dy=CLR)) > 1e-3 for r in (True, False) for a in (0.0, 120.0, 240.0) for s in (1, -1))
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
        mv = movers(a)
        for s in ("왼쪽", "오른쪽"):
            low(f"{s} 휠이 앞으로 가면 가로지른 꼬치에", fz, mv[f"{s} 휠"], [st[f"{s} 기둥 꼬치"]])
        low(f"{s} 휠이 뒤로 가면 기둥의 턱에", lambda m, d: m.translate((0, 0, -float(d))), mv[f"{s} 휠"], [st["받침"]])
        low("굴대가 왼쪽으로 가면 턱이 왼쪽 팔에", fx(-1), mv["굴대"], [st["받침"]])
        low("굴대가 오른쪽으로 가면 끝 꼬치가 왼쪽 팔에", fx(1), mv["굴대 끝 꼬치"], [st["받침"]])
        low("끝 꼬치는 굴대 구멍에", fx(-1), mv["굴대 끝 꼬치"], [mv["굴대"]])
    low("가로지른 꼬치는 기둥 구멍에", fz, st["왼쪽 기둥 꼬치"], [st["받침"]])
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    """지름 16 손가락이 손잡이 꼬치 끝 15 mm 를 감쌈"""
    best = (1e9, "", 0)
    f0 = cyl_x(KNOB_R, 0, KNOB_X0 + SK_KN - FING_L, KNOB_X0 + SK_KN, FING_D / 2, 64)
    part = mf.Manifold.cube((100, 400, 400)).translate((X_FING - 50, -200, -200))             # 손가락에서 30 mm 안의 것만 재면 됨
    near = {k: m ^ part for k, m in {**statics(), "오른쪽 휠": put_wheel(wheel_local(), True, 0.0)}.items() if hit(m, part) > 0}
    for a in range(0, 360, 5):
        f = put_shaft(f0, a)
        for k, m in near.items():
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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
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


def pinch_front(right, wall):
    """앞모습에서 휠 하나와 그 둘레: 휠의 실제 이와 살, 다른 휠·받침·굴대·꼬치의 모든 앞윤곽. 두 휠은 가장 가까울 때 30 mm 떨어져 있어 서로는 안 닫힘"""
    pj = lambda m: K.D.man_plan(m).simplify(0.02)   # noqa: E731
    st = statics()
    sh = pj(put_shaft(shaft_local(), 0.0))
    fix = {k: (arm2d(k), Z_AL if k == "왼쪽 팔" else Z_AR) for k in ARMS}
    fix.update({"굴대": (sh.intersection(box(-200, 0, D_X0, 200)), ZW + SH_R), "손잡이판": (sh.intersection(box(D_X0, 0, 200, 200)), ZW + D_R),
                "굴대 끝 꼬치": (box(PIN_X - ROD_R, YW - SK_PIN / 2, PIN_X + ROD_R, YW + SK_PIN / 2), ZW + SK_PIN / 2), "바닥판": (box(-120, -20, 120, K.BASE_TOP), 63.0),
                "다른 휠": (circ(RG_TIP, (-XW if right else XW, YC), 128), G_Z1)})
    for k in ("왼쪽 기둥 꼬치", "오른쪽 기둥 꼬치"):
        fix[k] = (pj(st[k]), QZ + ROD_R)
        fix[k[:-3] + "끝"] = (circ(PF_R, (-XW if k[0] == "왼" else XW, YC)), PO_TOP)
    if wall:
        fix["울타리"] = (fence(), FENCE_Z)
    bodies = {k: ("fix", g, z) for k, (g, z) in fix.items()}
    bodies["오른쪽 휠" if right else "왼쪽 휠"] = ("휠", pj(wheel_local(right)), G_Z1)
    return bodies


def pinch_side(wall):
    """오른쪽 옆모습(가로 = 뒤판에서 앞으로): 손잡이판·손잡이·굵은 굴대·나사산의 실제 단면"""
    worm = K.D.man_slice(tf(worm_teeth(True), [[0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0]]), XW)
    arm = box(0, ARM_LO, Z_AR, F_Y0)
    sd = {"뒤판": ("fix", box(-6, 0, 0, 180), 200.0), "바닥판": ("fix", box(-33, -20, 63, K.BASE_TOP), 200.0), "받침 판": ("fix", box(0, 44, Z_PL, 145), ARM_R[1]),
          "휠 옆면": ("fix", box(ZW - GW / 2, YC - RG_TIP, G_Z1, YC + RG_TIP), XW + RG_TIP), "웜 뒤 턱": ("fix", affinity.affine_transform(ledge2d(), [0, 1, 1, 0, 0, 0]), XW + WL), "팔": ("fix", arm.difference(circ(SH_R + 0.1, (ZW, YW))), ARM_R[1]),
          "나사산": ("굴대", worm, XW + WL), "굵은 굴대": ("굴대", circ(SH_R, (0, 0), 96), D_X0), "손잡이판 옆": ("굴대", circ(D_R, (0, 0), 128), D_X1), "손잡이": ("굴대", circ(ROD_R, (0, KNOB_R), 48), KNOB_X0 + SK_KN)}
    if wall:
        sd["울타리 옆"] = ("fix", unary_union([box(0, F_Y0, FENCE_Z, YC + CLE + FENCE_T), box(0, WEB[1], LIP[1], LIP[0])]), XW + CLE + FENCE_T)
    return sd


def _front(right, wall, step, n):
    """앞모습 끼임 셈. n = 휠이 한 바퀴 도는 동안의 자세 수"""
    place = lambda g, k: (0.0, (0.0, 0.0)) if g == "fix" else ((1 if right else -1) * 2 * math.pi * k / n, (XW if right else -XW, YC))   # noqa: E731
    r = pinch_ref(pinch_front(right, wall), place, n, lambda _a, _b: np.full(n, NG * 2 * math.pi * KNOB_R / n), step=step)
    return {k: (v["F"], v["ang"]) for k, v in r.items()}


pinch_right = lru_cache(None)(lambda: _front(True, True, 0.5, 720))
pinch_left = lru_cache(None)(lambda: _front(False, True, 0.5, 720))
pinch_open = lru_cache(None)(lambda: _front(True, False, 2.0, 360))


def _knob(d, n):
    """옆모습 끼임 셈. d = 손가락 지름(16 이 아니면 누르는 비율만 같게 줄임)"""
    global FING_D, SQUEEZE
    keep = FING_D, SQUEEZE
    FING_D, SQUEEZE = d, 0.75 * d
    r = pinch_ref(pinch_side(True), lambda g, k: (0.0, (0.0, 0.0)) if g == "fix" else (-2 * math.pi * k / n, (ZW, YW)), n, lambda _a, _b: np.full(n, 2 * math.pi * KNOB_R / n), step=0.5)
    FING_D, SQUEEZE = keep
    return {k: (v["F"], v["ang"]) for k, v in r.items()}


pinch_knob = lru_cache(None)(lambda: _knob(16.0, 720))
pinch_tip = lru_cache(None)(lambda: {d: _knob(d, 720) for d in (12.0, 9.0, 6.0)})


@lru_cache(None)
def pinch_thread():
    """나사산이 축 방향으로 흐르는 움직임: 굴대를 축을 따라 자른 단면(가로 = 축, 세로 = 축에서 떨어진 거리)에서 나사산이 손잡이 한 바퀴에 한 칸씩 흐름.
    나사산은 굵은 굴대보다 낮아 웜 끝에서 굵은 굴대 속으로 숨으므로, 긴 나사산을 그대로 옮겨도 실제 모양과 같음. 손가락 지름을 바꿔 가며 같은 셈(누르는 비율 16 대 12 도 같게).
    돌려줌 {손가락 지름: {짝: (힘, 각)}}"""
    global FING_D, SQUEEZE
    a, b, h, rc = XW - WL, XW + WL, SH_R - RW_ROOT + 0.3, RW_ROOT - 0.3
    pf, turns, n = thread_profile(), 3, 540
    th = unary_union([Polygon([(x + P_AX * j, y) for x, y in pf] + [(P_AX * (j + 0.5), 1.0), (P_AX * (j - 0.5), 1.0)]) for j in range(-1, 9)]).buffer(0.001)
    th = affinity.translate(th, a - 3 * P_AX, 0)
    keep, out = (FING_D, SQUEEZE), {}
    for d in (16.0, 12.0, 9.0, 6.0):
        FING_D, SQUEEZE, out[d] = d, 0.75 * d, {}
        for nm, x_arm, h0, h1 in (("오른쪽 웜과 오른쪽 팔", ARM_R[0], h, H_END), ("왼쪽 웜과 왼쪽 팔", -ARM_L[1], H_END, h)):      # 왼쪽은 거울로 뒤집어 같은 자리에서
            core = Polygon([(-15, 0), (-15, SH_R), (a - h0, SH_R), (a, rc), (b, rc), (b + h1, SH_R), (100, SH_R), (100, 0)])
            bodies = {"굵은 굴대": ("fix", core, 1.0), "나사산": ("나사", th, 1.0), "가운데 팔": ("fix", box(ARM_M[0], B_R, ARM_M[1], 30), 1.0), "바깥 팔": ("fix", box(x_arm, B_R, x_arm + 14, 30), 1.0)}
            r = pinch_ref(bodies, lambda g, k: (0.0, (P_AX * turns * k / n if g == "나사" else 0.0, 0.0)), n, lambda _a, _b: np.full(n, 2 * math.pi * KNOB_R * turns / n), step=0.5, cyclic=False)
            out[d].update({(nm, *k): (v["F"], v["ang"]) for k, v in r.items()})
    FING_D, SQUEEZE = keep
    return out


def _near(m, w):
    """칸마다 채워진 칸 m 까지의 거리(칸 수, w 칸 넘으면 큰 값). 축마다 포물선의 아래 껍질"""
    f = np.where(m, 0.0, 1e6).astype(np.float32)
    for ax in range(3):
        g, n = f.copy(), f.shape[ax]
        for d in range(1, w + 1):
            lo, hi = [slice(None)] * 3, [slice(None)] * 3
            lo[ax], hi[ax] = slice(0, n - d), slice(d, n)
            lo, hi = tuple(lo), tuple(hi)
            g[lo] = np.minimum(g[lo], f[hi] + d * d)
            g[hi] = np.minimum(g[hi], f[lo] + d * d)
        f = g
    return np.sqrt(f)


def _nip_ball(h, sizes):
    """웜과 휠이 무는 자리에 손가락 끝(공, 지름 6~16)이 닿는지 입체로: h mm 칸으로 나눠, 밖에서 어느 길로든(앞·위·아래·옆·뒤쪽 틈) 굴러 들어가 웜과 휠에 함께 닿는 자리를 모두 찾고 두 면이 벌어진 각을 잼.
    90도 안으로 벌어진 자리는 닿는 두 점의 빠르기(굴대와 휠이 도는 대로)로 공통 셈법의 식 P = 손 10 N·ds / (dn + m dt), m = tan(벌어진 각/2) 를 그대로 씀(도는 두 쪽 가운데 큰 값, 손가락 굳기로 줄어드는 몫은 빼지 않음).
    돌려줌 {지름: (자리 수, 가장 작은 벌어진 각, 그 자리, 90도 안의 자리 수, 거기서 가장 센 힘)}"""
    lo, hi = (12.0, 54.0, 0.0), (82.0, 104.0, 66.0)
    X, Y, Z = [np.arange(a + h / 2, b, h) for a, b in zip(lo, hi)]
    gx, gy = np.meshgrid(X, Y, indexing="ij")
    st = statics()

    def fill(ms):
        out = np.zeros((len(X), len(Y), len(Z)), bool)
        for m in ms:
            bb = m.bounding_box()
            for k, z in enumerate(Z):
                if bb[2] < z < bb[5]:
                    s = K.D.man_slice(m, float(z))
                    if not s.is_empty:
                        shapely.prepare(s)
                        out[:, :, k] |= shapely.contains_xy(s, gx, gy)
        return out
    w = int(max(sizes) / 2 / h) + 3
    fx = fill([st["받침"], st["오른쪽 기둥 꼬치"]])
    fx[:, :, 0] = True                                         # 뒤판
    dx, res = _near(fx, w), {}
    for a in (0.0, 120.0, 240.0):
        ds, dw = _near(fill([put_shaft(shaft_local(), a)]), w), _near(fill([put_wheel(wheel_local(), True, a)]), w)
        al = np.minimum(np.minimum(dx, ds), dw)
        for d in sizes:
            r = d / 2 / h
            free = al >= r                                     # 칸 가운데까지 재므로 실제보다 반 칸쯤 헐겁게(= 더 잘 들어가게) 봄
            go = np.zeros_like(free)
            go[:, :, -1], go[:, 0], go[:, -1], go[0], go[-1] = free[:, :, -1], free[:, 0], free[:, -1], free[0], free[-1]
            cnt = -1
            while cnt != (cnt := int(go.sum())):
                for _ in range(12):
                    for ax in range(3):
                        g = np.moveaxis(go, ax, 0)
                        g[1:] |= g[:-1]
                        go &= free
                        g[:-1] |= g[1:]
                        go &= free
            i = np.nonzero(go & (ds <= r + 1.3) & (dw <= r + 1.3))
            old = res.get(d, (0, 180.0, None, 0, 0.0))
            if not len(i[0]):
                res[d] = old
                continue
            u = []
            for f in (ds, dw):
                g = np.stack([f[tuple(np.minimum(q + (ax == e), f.shape[e] - 1) for e, q in enumerate(i))] - f[tuple(np.maximum(q - (ax == e), 0) for e, q in enumerate(i))] for ax in range(3)], 1)
                u.append(g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None])
            op = 180.0 - np.degrees(np.arccos(np.clip((u[0] * u[1]).sum(1), -1, 1)))
            c = np.stack([X[i[0]], Y[i[1]], Z[i[2]]], 1)
            ps, pw = c - u[0] * d / 2, c - u[1] * d / 2            # 웜, 휠에 닿는 점(u 는 닿는 면에서 멀어지는 쪽)
            sp = 1.0 / KNOB_R                                       # 손이 1 mm 갈 때 굴대가 도는 각
            vs = sp * np.cross([1.0, 0, 0], ps - [XW, YW, ZW])
            vw = sp / NG * np.cross([0, 0, 1.0], pw - [XW, YC, ZW])
            dn = (vs * u[0]).sum(1) + (vw * u[1]).sum(1)           # 다가오는 빠르기의 합(거꾸로 돌리면 부호만 바뀜)
            rel = vs - vw
            dt = np.linalg.norm(rel - (rel * u[0]).sum(1)[:, None] * u[0], axis=1)
            fr = np.maximum(MU_MIN, np.tan(np.radians(op) / 2))
            F = np.where((op <= OPEN_MAX) & (np.abs(dn) > 1e-6), HAND / (np.abs(dn) + fr * dt), 0.0)
            j = int(np.argmin(op))
            new = (len(op), float(op[j]), tuple(float(v) for v in c[j]), int((op <= OPEN_MAX).sum()), float(F.max()))
            res[d] = (old[0] + new[0], *(new[1:3] if new[1] < old[1] else old[1:3]), old[3] + new[3], max(old[4], new[4]))
    return res


nip_ball = lru_cache(None)(lambda: _nip_ball(0.5, (8.0, 10.0, 13.0, 16.0)))
nip_tip = lru_cache(None)(lambda: _nip_ball(0.35, (6.0, 7.0)))          # 가장 작은 끝은 더 잘게


def window_max():
    """휠의 살 사이 창에 들어가는 가장 큰 원의 지름(실제 단면)"""
    best = 0.0
    for r in (True, False):
        for p in K.D.polys(K.D.man_slice(wheel_local(r), 0.0)):
            for q in p.interiors:
                g = Polygon(q)
                if g.contains(Point(0, 0)):
                    continue
                lo, hi = 0.0, 20.0
                for _ in range(20):
                    m = (lo + hi) / 2
                    lo, hi = (m, hi) if not g.buffer(-m).is_empty else (lo, m)
                best = max(best, 2 * lo)
    return best


# ═════════════════ 조립 길 ═════════════════
def tilt_in(right, z):
    """휠이 제자리보다 z 만큼 앞에 있을 때 나선 이가 맞물린 채로 돌아가 있어야 하는 각(도)"""
    return (-1 if right else 1) * z * math.tan(LEAD) / RG / DEG


@lru_cache(None)
def assembly_path():
    st = statics()
    hs = lambda m, o: max([hit(m, x) for x in o] or [0.0])   # noqa: E731
    mv = movers(0.0)
    out, cur = [], [st["뒤판"], st["바닥판"]]
    out.append(("받침", max(hs(st["받침"].translate((0, 0, z)), cur) for z in range(0, 31, 3))))
    cur.append(st["받침"])
    for i in range(len(H_AN)):
        out.append((f"받침 꼬치 {i + 1}", max(hs(st[f"받침 꼬치 {i + 1}"].translate((0, 0, z)), cur) for z in range(0, 41, 4))))
        cur.append(st[f"받침 꼬치 {i + 1}"])
    out.append(("굴대를 오른쪽에서", max(hs(mv["굴대"].translate((float(x), 0, 0)), cur) for x in np.arange(0.0, 176.0, 2.5))))
    cur.append(mv["굴대"])
    out.append(("굴대 끝 꼬치", max(hs(mv["굴대 끝 꼬치"].translate((0, 0, float(z))), cur) for z in range(0, 31, 3))))
    cur.append(mv["굴대 끝 꼬치"])
    for s, r in (("왼쪽", False), ("오른쪽", True)):
        out.append((s + " 휠", max(hs(put_wheel(wheel_local(r), r, 0.0, tilt_in(r, min(z, 14.0)), dz=float(z)), cur) for z in [*np.arange(0, 14.0, 0.5), *np.arange(14.0, 50.0, 2.0)])))
        cur.append(mv[s + " 휠"])
        out.append((s + " 기둥 꼬치", max(hs(st[s + " 기둥 꼬치"].translate((float(x), 0, 0)), cur) for x in range(-24, 25, 3))))
        cur.append(st[s + " 기둥 꼬치"])
    out.append(("손잡이 꼬치", max(hs(mv["손잡이 꼬치"].translate((float(x), 0, 0)), cur) for x in range(0, 31, 3))))
    return out


# ═════════════════ 목록 ═════════════════
base_make = lru_cache(None)(base_print)
shaft_make = lru_cache(None)(shaft_print)
wheel_make_l = lru_cache(None)(lambda: wheel_print(False))
wheel_make_r = lru_cache(None)(lambda: wheel_print(True))
_POSE_W = "이가 있는 평평한 앞면을 바닥에 놓고, 가운데 대롱이 위로 서게 뽑아요. 서포트 필요 없음"
PARTS = [
    dict(file="207-base.stl", label="받침(판, 휠 기둥 둘, 굴대를 받치는 팔 셋, 휠 울타리, 웜 뒤 턱 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥과 팔이 위로 서게 뽑아요. 옆 구멍은 위가 뾰족한 눈물 모양이라 서포트(허공을 받쳐 주는 가는 기둥) 없이 뽑혀요"),
    dict(file="207-shaft.stl", label="굴대(오른나사 웜, 왼나사 웜, 둥근 손잡이판 한 몸)", count=1, make=shaft_make,
         pose="둥근 손잡이판을 바닥에 놓고 굴대가 위로 서게 뽑아요. 나사산 옆면이 45도 비탈이라 서포트 없이 뽑혀요"),
    dict(file="207-wheel-left.stl", label="왼쪽 웜 휠(긴 구멍 하나)", count=1, make=wheel_make_l, pose=_POSE_W),
    dict(file="207-wheel-right.stl", label="오른쪽 웜 휠(긴 구멍이 둘로 나뉨)", count=1, make=wheel_make_r, pose=_POSE_W),
]
SKEWERS = [
    dict(len=SK_X, count=2, use="기둥 꼬치(휠 기둥 끝의 옆 구멍에 가로질러 꽂아 휠을 막음)", at=[]),
    dict(len=SK_KN, count=1, use="손잡이(둥근 손잡이판의 구멍에 꽂음)", at=[]),
    dict(len=SK_AN, count=len(H_AN), use="받침 꼬치(받침 판을 지나 뒤판에)", at=list(H_AN)),
    dict(len=SK_PIN, count=1, use="굴대 끝 꼬치(굴대 왼쪽 끝의 옆 구멍에 가로질러 꽂아 굴대를 막음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{k} mm {v}개" for k, v in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
LASH_TXT = (45, 80)                               # 손잡이가 헛도는 각(글): 가볍게 돌릴 때, 힘이 걸려 웜과 휠이 벌어졌을 때. 입체로 잰 값과 5도 안에서 맞는지 검사
RIM_TXT = (2, 6)                                  # 두 휠 테를 똑같이 막을 때 손잡이에 드는 힘이 휠 하나를 막는 힘의 몇 배인지(글): 마찰 0.3, 0.5

GUIDE = dict(
    principle="웜은 나사처럼 생긴 기어이고, 웜 휠은 웜에 물려 도는 톱니바퀴예요. 굴대(도는 막대) 하나에 웜이 두 개 있어서, 굴대를 돌리면 웜 휠 두 개가 함께 돌아요. "
              "두 웜은 나사가 감긴 쪽이 서로 반대예요. 그래서 두 휠은 거울에 비친 것처럼 서로 반대로 돌아요. 휠의 이가 28개라서 굴대를 28바퀴 돌려야 휠이 한 바퀴 돌아요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞면에 대요. 굵은 기둥 둘이 위쪽, 팔 셋이 아래쪽에 와요. {SK_AN} mm 꼬치 6개를 앞에서 {'·'.join(H_AN)} 구멍에 꽂아 뒤판 뒤로 2 mm 나오게 밀어요.",
        "굴대의 가는 끝을 오른쪽 팔의 구멍에 넣어요. 가운데 팔을 지나 왼쪽 팔 밖으로 가는 끝이 나올 때까지 왼쪽으로 쭉 밀어요.",
        f"굴대 왼쪽 끝의 작은 구멍이 앞을 보게 굴대를 돌려요. 앞에서 {SK_PIN} mm 꼬치를 꽂아 양쪽으로 똑같이 나오게 해요. 이제 굴대가 오른쪽으로 빠지지 않아요.",
        "긴 구멍이 하나인 휠을 왼쪽 기둥에, 긴 구멍이 둘로 나뉜 휠을 오른쪽 기둥에 끼워요. 가운데 대롱이 뒤로 가고 긴 구멍이 맨 위에 오게 해요. "
        "이가 웜에 닿으면 휠을 좌우로 살짝 돌리면서 밀어 넣어요. 두 휠을 서로 바꾸면 이가 기운 쪽이 달라서 안 맞아요.",
        f"두 기둥 끝의 옆 구멍에 {SK_X} mm 꼬치를 하나씩 가로질러 꽂아, 양쪽으로 똑같이 나오게 해요. 이제 휠이 앞으로 빠지지 않아요.",
        f"둥근 손잡이판의 구멍에 {SK_KN} mm 꼬치를 끝까지 꽂아요. 이것이 손잡이예요.",
        "손잡이를 오른쪽에서 보아 시계 반대 방향으로 천천히 돌려요. 왼쪽 휠은 시계 방향, 오른쪽 휠은 시계 반대 방향으로 돌아요. "
        "손잡이를 일곱 바퀴 돌리면 두 휠이 반의반 바퀴씩 돌아, 맨 위에 있던 긴 구멍이 서로 마주 봐요.",
        f"이번에는 손잡이를 거꾸로 돌려요. 처음 {LASH_TXT[0]}도에서 {LASH_TXT[1]}도쯤은 이 사이 틈 때문에 헛돌아요. 그다음부터 두 휠도 거꾸로 돌아요.",
    ],
    ask=[
        "두 웜의 나사산을 앞에서 보면 기운 쪽이 서로 어떻게 다른가요? 두 웜이 같은 쪽으로 감겨 있다면 두 휠은 어떻게 돌까요?",
        "손잡이 대신 휠의 살을 손가락으로 밀면 굴대가 도나요? 왜 그럴까요?",
    ],
    simplify=[
        "휠의 이 28개, 한 줄 나사인 웜, 웜과 휠의 굵기 비, 웜의 길이, 두 휠 사이의 비율, 두 웜이 반대로 감긴 것은 3D 모델과 같아요(웜 끝의 비탈은 빼고 견주었어요). "
        f"크기는 모델 자리의 {UNIT / 50:.2f}배예요(웜과 휠 가운데 사이 {CD:g} mm).",
        "손잡이와 둥근 손잡이판을 굴대 오른쪽 끝에 달았어요. 책과 모델에는 손잡이가 없어요.",
        f"이의 옆면을 모델의 20도보다 더 눕혀 45도 비탈로 하고 이를 낮게 했어요. 그래야 굴대를 세워서 서포트 없이 뽑을 수 있어요. 대신 이가 서로 밀어내는 힘이 커져서 손잡이가 더 무거워져요. 두 휠의 테를 똑같이 막으면 손잡이에는 휠 하나를 막는 힘의 {RIM_TXT[0]}배에서 {RIM_TXT[1]}배가 들어요. 휠을 막지 않으면 아주 가볍게 돌아요. 나사산 높이가 {ADD_W + DED_W:.1f} mm 인데, 모델대로면 {2.25 * MOD:.1f} mm 예요. 휠의 바깥 지름도 {2 * (RG + MOD):.1f} mm 대신 {2 * RG_TIP:.1f} mm 예요.",
        f"굴대를 굵게 했어요. 웜 사이의 지름이 모델대로면 {0.12 * UNIT:.0f} mm 인데 {2 * SH_R:.1f} mm 예요. 왼쪽 웜이 오른쪽 팔과 가운데 팔의 구멍을 지나가야 하고, 가늘면 부러지기 쉬워요. 나사산보다 굵어서, 나사산에 밀려 온 손가락이 팔과 나사산 사이에 끼지도 않아요. 왼쪽 끝만 지름 {2 * J_R:g} mm 예요.",
        f"굴대를 받치는 팔 셋을 두껍게 했어요. 모델은 셋의 두께가 같지만 여기는 왼쪽부터 {ARM_L[1] - ARM_L[0]:g}, {ARM_M[1] - ARM_M[0]:g}, {ARM_R[1] - ARM_R[0]:g} mm 예요. 양쪽 팔의 가운데는 모델 비율 자리와 {max(abs(1.55 * UNIT + sum(ARM_L) / 2), abs(1.55 * UNIT - sum(ARM_R) / 2)):.1f} mm 안에서 같아요.",
        f"휠의 두께는 모델대로면 {0.14 * UNIT:.1f} mm 인데 {GW:g} mm 로 했어요. 휠이 기울지 않게 뒤쪽에 긴 대롱을 붙이고 기둥에 끼웠어요. 기둥은 뒤쪽 지름이 {2 * PO_R:g}, 앞쪽 지름이 {2 * PF_R:g} mm 예요. 뒤쪽은 부러지지 않게 굵고, 앞쪽은 가볍게 돌게 가늘어요. 모델의 휠 축은 지름 {0.09 * UNIT:.1f} mm 예요.",
        f"손가락 자리를 두려고 굴대를 뒤판에서 {ZW:g} mm 앞에 놓았어요. 모델은 20 mm 예요.",
        "두 휠을 울타리로 둘러쌌어요. 모델에는 없어요. 손잡이를 한 바퀴 돌려도 휠은 조금만 돌기 때문에 휠이 미는 힘이 아주 세요. 그래서 손가락이 휠 옆으로 들어가지 못하게 막았어요. 웜 뒤에도 턱을 두어, 뒤쪽에서 이가 무는 자리로 손가락이 들어가지 못해요. 이가 무는 자리는 앞에서 그대로 보여요.",
        "휠의 노란 표지 막대 대신 맨 위 살에 긴 구멍을 냈어요. 왼쪽 휠은 구멍이 하나, 오른쪽 휠은 둘로 나뉘어 있어서 두 휠을 가려낼 수 있어요. 굴대의 노란 줄은 없어요. 손잡이를 보면 굴대가 도는 것을 알 수 있어요.",
        f"출력한 이와 구멍에 틈을 두어서, 손잡이의 도는 쪽을 바꿀 때 {LASH_TXT[0]}도쯤 헛돌아요. 휠을 붙잡아 힘이 걸리면 웜과 휠이 조금 벌어져서 {LASH_TXT[1]}도쯤까지 커져요. 한쪽으로 계속 돌릴 때는 헛돌지 않아요.",
    ],
    note="이가 작으니 층 높이를 0.12에서 0.16 mm 로 얇게 뽑아요. 벽은 4겹(바깥 테두리를 네 번 찍는 두께, 1.6 mm)으로, 위아래 면은 1.2 mm 넘게 해요. "
         "굴대와 두 휠은 가늘고 힘이 많이 걸리니 채움(속을 채우는 비율)을 100퍼센트로 해요. 받침은 벽이 힘을 받게 만들어서 채움이 15퍼센트면 돼요. "
         "굴대는 높이가 190 mm 쯤이니 바닥에 테두리(브림)를 두르고 천천히 뽑아요. "
         "굴대가 뻑뻑하면 구멍 안쪽을 사포로 다듬고 연필심 가루를 묻혀요. 휠이 안 들어가면 왼쪽과 오른쪽 휠이 바뀌지 않았는지 봐요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def nominal_overlaps():
    worst, who, st = 0.0, "", statics()

    def see(v, w):
        nonlocal worst, who
        if v > worst:
            worst, who = v, w
    for a in [*range(0, 360, 20), 3600 + 77, -2000]:
        mv = movers(float(a))
        ks = list(mv)
        for i, k in enumerate(ks):
            for q, m in [(q, mv[q]) for q in ks[i + 1:]] + list(st.items()):
                see(hit(mv[k], m), f"{k}와 {q}, 손잡이 {a}도")
    for (k, m), (q, o) in itertools.combinations(st.items(), 2):
        see(hit(m, o), f"{k}와 {q}")
    return worst, who


@lru_cache(None)
def tooth_report():
    """실제 단면: (휠 이 수, 휠 이끝 두께 최소, 웜 줄 수, 웜 이끝 두께)"""
    r, tip, cnt = RG_TIP - 0.05, 99.0, 0
    for h in (-GW / 2 + 0.2, 0.0, GW / 2 - 0.2):
        ring = LineString([(r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 7201) + (90 - h * math.tan(LEAD) / RG / DEG + 180 / NG) * DEG + 1e-4])
        seg = ring.intersection(K.D.man_slice(gear_teeth(), h))
        ls = [g.length for g in getattr(seg, "geoms", [seg]) if g.length > 0.05]
        ls = ls if len(ls) == NG else [ls[0] + ls[-1]] + ls[1:-1]         # 재기 시작한 자리가 이 위면 둘로 갈라짐
        cnt, tip = len(ls), min(tip, min(ls))
    ax = K.D.man_slice(tf(worm_teeth(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    ln = lambda y: LineString([(XW - 20, y), (XW + 20, y)]).intersection(ax).geoms   # noqa: E731
    mid = [g.centroid.x for g in ln(RW)]
    return cnt, tip, P_AX / float(np.mean(np.diff(mid[1:-1]))), min([g.length for g in ln(RW_TIP - 0.05)][1:-1])


@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m, z, w, ta = p["make"](), 0.25, 99.0, 0.0
        top = m.bounding_box()[5]
        while z < top:
            s = K.D.man_slice(m, z)
            if not s.is_empty:
                w = min(w, K.min_wall(s) or 99.0)
                if "wheel" in p["file"] and z < GW + 0.3:
                    s = s.intersection(circ(RG_ROOT - 0.1))           # 톱니 자체는 빼고(이끝 두께는 따로 잼)
                ta = max(ta, K.D.thin_area(s.simplify(0.01), K.MIN_WALL))
            z += 0.5
        out[p["label"].split("(")[0]] = (w, ta)
    return out


# 오래 걸리는 셈을 따로 도는 파이썬에 나눠 맡김(셈 자체는 같음). 꼬치 굵기는 환경 변수로 그대로 넘어감
JOBS = (("motion", "lash", "tooth_report", "hands_of", "walls"), ("closed_0", "play_worst"), ("closed_1", "keep_report"), ("closed_2", "nominal_overlaps"), ("closed_3", "assembly_path"),
        ("pinch_right", "wheel_frame"), ("pinch_left", "finger_scan"), ("pinch_knob", "pinch_tip", "lock_mu"), ("pinch_thread", "pinch_open", "anchor_pull"), ("nip_ball",), ("nip_tip",))


def run_jobs():
    """나눠 맡긴 셈의 결과를 같은 이름의 함수가 바로 돌려주게 함"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1"}
    procs = [subprocess.Popen([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env) for j in JOBS]
    with ThreadPoolExecutor(len(procs)) as ex:
        raw = list(ex.map(lambda q: q.communicate()[0], procs))
    for j, q, b in zip(JOBS, procs, raw):
        if q.returncode:
            raise RuntimeError(f"셈이 멈춤: {j}")
        for k, v in pickle.loads(b).items():
            globals()[k] = lambda v=v: v


def check():
    run_jobs()
    rows = []
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t))   # noqa: E731
    st = statics()
    bs = [m.bounding_box() for a in range(0, 360, 30) for m in movers(a).values()] + [st["받침"].bounding_box()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    add("자리: 꼬치가 뒤판 구멍에, 모든 부품이 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_AN) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP and hi_y <= K.BOARD_Y[1],
        f"받침 꼬치 {'·'.join(H_AN)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm")
    cnt, gtip, starts, wtip = tooth_report()
    mo, hd = motion(), hands_of()
    ok = mo is not None and cnt == NG and round(starts, 2) == 1 and abs(RG / RW - 0.616 / 0.15) < 1e-6 and all(abs(abs(mo[u][0]) - 360 / NG) < 0.05 and mo[u][1] < 0.06 for u in mo) and mo[True][0] > 0 > mo[False][0]
    add("원본과 같은 움직임(입체로 잼): 굴대 한 바퀴에 두 휠이 이 하나씩, 서로 반대로(오른쪽에서 보아 시계 반대 방향으로 돌리면 왼쪽 휠은 시계 방향)", ok,
        f"휠 이 {cnt}개, 웜 {starts:.2f}줄, 피치 반지름 {RW:.2f}·{RG:.2f}(원본과 같은 1 대 {RG / RW:.2f}), 나사산이 누운 각 {LEAD / DEG:.2f}도. 굴대를 45도씩 한 바퀴 돌리며 휠이 노는 범위의 가운데를 잰 값: "
        + (f"왼쪽 휠 시계 방향 {-mo[False][0]:.2f}도, 오른쪽 휠 시계 반대 방향 {mo[True][0]:.2f}도(이 하나 {360 / NG:.2f}도), 고른 돌기에서 벗어난 것 최대 {max(mo[True][1], mo[False][1]):.3f}도" if mo else "이가 안 닿음"))
    turn = 360.0 / P_AX
    add("나사 방향(실제 나사산 단면에서 잼): 왼쪽 웜은 오른나사, 오른쪽 웜은 왼나사", abs(hd[False] - turn) < 2 and abs(hd[True] + turn) < 2,
        f"축을 따라 오른쪽으로 1 mm 갈 때 나사산이 도는 각: 왼쪽 {hd[False]:.1f}도, 오른쪽 {hd[True]:.1f}도(한 바퀴 {P_AX:.2f} mm 이면 {turn:.1f}도)")
    add("이 모양: 이끝 두께 0.8 mm 이상", gtip >= 0.8 and wtip >= 0.8, f"휠 {gtip:.2f}, 웜 {wtip:.2f} mm(실제 단면). 옆면 틈 한쪽 {CLR_T:g}, 이끝 틈 {TIP_CLR:g} mm")
    v, w = nominal_overlaps()
    add("실제 입체끼리 겹침 0(한 바퀴 20도마다, 여러 바퀴 돌린 뒤와 거꾸로 돌린 뒤까지)", v <= TOL_V, f"모든 쌍 최대 {v:.4f} 세제곱 mm {w}")
    pv, pw, far, th = play_worst()
    add("놀음: 굴대·기둥 틈만큼 어느 쪽으로 밀리고 기울어도 안 겹치고, 가장 멀어져도 이가 물림", pv <= TOL_V and far, f"틈 한쪽 {CLR:g} mm, 휠이 기우는 각 {th:.2f}도(여덟 방향). 겹침 최대 {pv:.4f} {pw}. 웜과 휠이 {2 * CLR:g} mm 멀어진 자리에서도 양쪽 이가 닿음")
    cl = max((closed_0(), closed_1(), closed_2(), closed_3()), key=lambda q: q[0])
    add("놀음이 가장 나쁠 때(웜과 휠이 구멍 틈만큼 가장 다가오고, 휠이 앞뒤·좌우로 끝까지 기움)도 한 바퀴 내내 이가 안 겹침", cl[0] <= TOL_V, f"다섯 자세를 손잡이 0.5도마다 한 바퀴: 겹침 최대 {cl[0]:.4f} 세제곱 mm {cl[1] if cl[0] > 1e-6 else ''}. 다가오는 거리 {2 * CLR:g} mm 가 45도 옆면 틈을 {2 * CLR * math.sin(A_R):.3f} mm 줄이는데 틈은 {CLR_T:g} mm")
    la = lash()
    add("헛도는 양을 입체로 재어 학생 글에 적음", all(abs(x - t) <= 5 and f"{t}도" in GUIDE["steps"][8] for x, t in zip(la, LASH_TXT)), f"도는 쪽을 바꿀 때 손잡이 {la[0]:.0f}도(휠이 노는 각 {max(mo[u][3] for u in mo):.2f}도의 28배에 굴대 앞뒤 틈 {2 * AX:g} mm 몫을 더함). 힘이 걸려 웜과 휠이 {2 * CLR:g} mm 벌어지면 {la[1]:.0f}도")
    kr = keep_report()
    add("손으로 당겨도 모양이 막음(입체를 조금씩 옮겨 처음 닿은 뒤 걸리는 부피 0.3 세제곱 mm 넘게)", all(b > 0.3 and d < 1.0 for d, b in kr.values()), "; ".join(f"{k} {d:.2f} mm 가서 {b:.1f}" for k, (d, b) in kr.items()))
    lk = lock_mu()
    lm, lat = min((float(x), k) for k, x in lk.items())
    wk = wheel_lock()
    add(f"손 힘이 치우치거나 비스듬해도 안 잠김: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(lm, *wk) >= LOCK_NEED and beam_check() < 1e-3 and math.degrees(LEAD + math.atan(LOCK_NEED / math.cos(AL_N))) < 90,
        f"손잡이: 손가락 자리 셋(손잡이판 가까이·가운데·꼬치 끝)과 곧게·지름 쪽 15도·축 쪽 15도 아홉 경우의 최소 {lm:.2f}({lat[0]}, {lat[1]}). 휠: 이가 앞뒤로 비벼 휠을 기울이고, 기운 대롱의 두 끝이 기둥을 엇갈려 누르고, 앞(꼬치)이나 뒤(기둥 턱)로 밀려 비비는 것까지 넣어 바로 돌릴 때 {wk[0]:.3f}, 거꾸로 {wk[1]:.3f}. "
        "모든 자리를 같은 마찰로. 굴대 셈은 닫힌 식과 대조함")
    nd = {m: float(max(need_hand(m, xf=x) for x in (D_X1 + FING_L / 2, X_FING, KNOB_X0 + SK_KN))) for m in (0.2, 0.3, 0.5, 0.77)}
    rf, r20 = [{m: rim_force(m, al) for m in MUS} for al in (AL_N, math.atan(math.tan(20 * DEG) * math.cos(LEAD)))]
    add("손 10 뉴턴으로 넉넉히 돌아감(천천히 돌릴 때, 마찰 0.5 에서 5배·0.77 에서 1.1배 이상)", HAND / nd[0.5] >= 5 and HAND / nd[0.77] >= 1.1,
        "손잡이에 드는 힘: " + ", ".join(f"마찰 {m:g} 에서 {f:.2f}" for m, f in nd.items()) + f" 뉴턴. 휠 무게 {weights()[0]:.2f} 둘과 굴대 무게 {weights()[1]:.2f} 뉴턴(속까지 꽉 찬 것으로 봄), 손이 굴대를 옆으로 미는 마찰까지")
    add("두 휠을 막을 때 드는 힘을 학생 글에 사실대로", all(abs(HAND / rf[m] - t) <= 0.5 for m, t in zip((0.3, 0.5), RIM_TXT)),
        "손잡이를 10 뉴턴으로 돌릴 때 두 휠의 테가 저마다 미는 힘: " + ", ".join(f"마찰 {m:g} 에서 {v_:.1f}(옆면이 모델처럼 20도라면 {r20[m]:.1f})" for m, v_ in rf.items()) + f" 뉴턴. 마찰 0.5 에서 두 테를 5 뉴턴씩 막으면 손잡이에 10 뉴턴보다 센 {5 * HAND / rf[0.5]:.0f} 뉴턴이 들어 손가락 하나로는 못 돌림")
    unb = K.SKEWER_D ** 2 * math.pi / 4 * SK_KN * 0.7e-6 * KNOB_R * 1e-3 * (4 * math.pi) ** 2
    mu_b = math.tan(LEAD) * math.cos(AL_N)
    add("1초에 두 바퀴로 돌려도 됨, 무게에 맡기는 부품 없음", unb < 0.1 and mu_b < 0.2, f"둥근 부품만 고르게 돌아 빨라지는 힘이 없음. 휠은 14초에 한 바퀴. 손잡이 꼬치가 바깥으로 당기는 힘 {unb:.3f} 뉴턴. "
        f"휠이 웜을 거꾸로 돌리려면 마찰이 {mu_b:.2f} 보다 작아야 하므로(출력물 마찰 0.2 이상) 손을 놓으면 그 자리에 섬")
    sr = stress_rows()
    add(f"부러지지 않음(마찰 0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for s, l_ in sr.values()),
        f"휠 하나(왼쪽·오른쪽)나 둘을 손으로 {HOLD:g} 뉴턴까지 붙잡고 손잡이를 10 뉴턴으로 억지로 돌리며, 손 힘이 굴대를 옆으로도 미는 경우. 받침은 벽 4겹(1.6 mm)과 위아래 면(1.2 mm)만 힘을 받는 것으로, 굴대와 휠은 속까지 찬 것으로 셈. 휠은 살 여섯과 테를 입체 뼈대로 풀어 이의 힘과 손의 힘을 테의 모든 자리에 걺. 울타리는 윗변 한 점을 밀 때 높이만큼의 폭이 버틴다고 봄(긴 판의 닫힌 풀이보다 두 배 셈). 웜이 휠을 미는 힘 최대 {max(x[0] for x in held().values()):.0f} 뉴턴. " + "; ".join(f"{k} {s:.1f}(한계 {l_:.1f})" for k, (s, l_) in sr.items()))
    ap = anchor_pull()
    add(f"받침 꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {x:.1f}" for k, x in ap.items()) + " 뉴턴. 손 힘은 26방향·12자세")
    fg, fw, fa = finger_scan()
    tipz = ZW + KNOB_R + ROD_R
    add(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치는 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 한 바퀴 내내 다른 것과 {FING_NEED:g} mm 이상", KNOB_R >= 18 and D_X1 - KNOB_X0 >= 8 and tipz <= TIP and fg >= FING_NEED - 1e-3,
        f"축에서 {KNOB_R:g}, 물림 {D_X1 - KNOB_X0:.1f}, 꼬치가 뒤판에서 가장 멀 때 {tipz:.1f}, 가장 가까운 것 {fw} {fg:.1f} mm(5도마다)")
    pc = {**pinch_right(), **pinch_left(), **pinch_knob()}
    for d_, r_ in [*pinch_tip().items(), *pinch_thread().items()]:
        pc.update({(*k_, f"손가락 {d_:g}"): v_ for k_, v_ in r_.items()})
    ctl = pinch_open()
    wm = window_max()
    say = ", ".join(f"{'·'.join(k_)} {f_:.1f} 뉴턴(벌어진 각 {g_:.0f}도)" for k_, (f_, g_) in pc.items()) or "손가락이 들어갔다가 닫히는 자리 0곳"
    add("손가락 끼임(공통 셈법, 둘레 점 0.5 mm 간격, 자세 0.5도마다): 손가락 지름 16 이 12 로 눌리는 힘 31.8 뉴턴 아래", all(f_ < PINCH_LIM for f_, _ in pc.values()) and wm < FING_D and ctl,
        f"{say}. 두 휠의 이와 살의 실제 윤곽 한 바퀴, 옆모습은 손잡이 한 바퀴. 나사산이 축을 따라 흐르는 움직임도 셈: 굴대를 축 따라 자른 단면에서 나사산 끝·굵은 굴대·팔 사이(두 웜, 손잡이 세 바퀴). 옆모습과 나사산은 손가락 끝이 가늘 때(지름 12·9·6, 같은 비율로 눌림)도. "
        f"울타리와 이끝 사이 {CLE - RG_TIP:.1f}, 이뿌리까지 {CLE - RG_ROOT:.1f} mm, 살 사이 창에 들어가는 가장 큰 원 {wm:.1f}, 표지의 긴 구멍 폭 {SLOT[0]:g} mm(6 아래라 손가락 끝도 못 들어감). 셈이 끼임을 찾아내는지 본 대조: 울타리가 없다면 {len(ctl)}곳, 최대 {max([v_[0] for v_ in ctl.values()] or [0]):.0f} 뉴턴")
    nb = {**nip_tip(), **nip_ball()}
    add("웜과 휠이 무는 자리(입체): 지름 6에서 16 손가락 끝이 밖에서 굴러 들어가 웜과 휠에 함께 닿는 모든 자리에서 밀려나거나, 눌리는 힘이 31.8 뉴턴 아래", all(v_[4] < PINCH_LIM for v_ in nb.values()) and all(v_[0] > 0 for v_ in nb.values()),
        "; ".join(f"지름 {d_:g} 가장 작게 벌어진 각 {v_[1]:.0f}도" + (f"(90도 안 {v_[3]}곳, 가장 센 힘 {v_[4]:.1f} 뉴턴)" if v_[3] else "") for d_, v_ in sorted(nb.items())) + ". 90도 넘게 벌어지면 손가락을 밖으로 밀어냄. 뒤쪽은 웜 뒤의 턱이 막음. 손잡이 세 자세, 칸 0.35에서 0.5 mm")
    pt = assembly_path()
    wv, wk = max((x, k) for k, x in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", wv <= TOL_V, ", ".join(k for k, _ in pt) + f": 겹침 최대 {wv:.4f} 세제곱 mm {wk if wv > 1e-6 else ''}. 휠은 이가 기운 만큼({abs(tilt_in(True, GW)):.1f}도) 돌면서 들어감(0.5 mm 마다)")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 자른 단면)", all(a >= K.MIN_WALL and t < 0.5 for a, t in wl.values()), "구멍 둘레 살과 2 mm 보다 얇은 곳의 넓이: " + ", ".join(f"{k} {a:.2f}·{t:.2f}" if a < 90 else f"{k} 구멍 없음·{t:.2f}" for k, (a, t) in wl.items()))
    ok, tx = True, []
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, zc = tm.face_normals[:, 2], tm.triangles_center[:, 2]
        oh = float(tm.area_faces[(nz < -0.72) & (zc > 0.05)].sum())
        wt, one = _watertight(m), len(m.decompose()) == 1
        ok = ok and wt and one and oh < 1.0 and max(b[3] - b[0], b[4] - b[1], b[5]) <= K.BED - 6 and abs(b[2]) < 1e-6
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
COL = {"받침": ("#fde3c4", "#b45309"), "왼쪽 휠": ("#93c5fd", "#1e40af"), "오른쪽 휠": ("#a7d8c8", "#0f766e"), "굴대": ("#fbbf24", "#92400e")}
ORDER = [f"받침 꼬치 {i + 1}" for i in range(len(H_AN))] + ["왼쪽 휠", "오른쪽 휠", "굴대", "굴대 끝 꼬치", "왼쪽 기둥 꼬치", "오른쪽 기둥 꼬치", "손잡이 꼬치"]


@lru_cache(None)
def views():
    """앞모습과 오른쪽에서 본 모습(가로 = 앞에서 뒤판으로)"""
    d = {k: m for k, m in all_solids(A_FIG).items() if k not in ("뒤판", "바닥판")}
    pj = lambda m: K.D.man_plan(m).simplify(0.02)   # noqa: E731
    fr = {k: pj(m) for k, m in d.items()}
    sd = {k: pj(tf(m, [[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0]])) for k, m in d.items()}
    return fr, sd


def helix_lines(x0, x1, pitch, r, left, n=36):
    """앞에서 보이는 나사산 마루 줄(glm 이 짠 함수). 왼나사 마루: x = pitch/2 - pitch·각/360"""
    off, sg, out = (pitch / 2, -1, []) if left else (-pitch / 2, 1, [])
    for k in range(math.floor(x0 / pitch) - 1, math.ceil(x1 / pitch) + 2):
        pts = [(off + sg * pitch * i / (2 * (n - 1)) + k * pitch, r * math.cos(math.pi * i / (n - 1))) for i in range(n)]
        pts = [q for q in pts if x0 <= q[0] <= x1]
        if len(pts) >= 5:
            out.append(pts)
    return out


def hatch_lines(g, step=1.6, deg=45.0):
    """자른 면의 빗금(glm 이 짠 함수): 모양 안에 든 나란한 줄"""
    if g.is_empty:
        return []
    q = affinity.rotate(g, -deg, origin=(0, 0))
    x0, y0, x1, y1 = q.bounds
    out, y = [], math.ceil(y0 / step) * step
    while y <= y1:
        c = q.intersection(LineString([(x0, y), (x1, y)]))
        for e in [c] if c.geom_type == "LineString" else getattr(c, "geoms", ()):
            if e.geom_type == "LineString" and e.length >= 0.4:
                out.append(tuple(affinity.rotate(LineString([e.coords[0], e.coords[-1]]), deg, origin=(0, 0)).coords))
        y += step
    return out


def crests():
    """앞에서 본 나사산 마루 줄(오른쪽 = 왼나사, 왼쪽 = 오른나사)"""
    ls = [[(XW + x, y) for x, y in ln] for ln in helix_lines(-WL + P_AX / 2, WL + P_AX / 2, P_AX, RW_TIP, True)]
    ls = [[(x - P_AX / 2, YW + y) for x, y in ln] for ln in ls]
    return ls + [[(-x, y) for x, y in ln] for ln in ls]


def front_paint(f, fr):
    f.path(fr["받침"], *COL["받침"], 0.9, 0.95)
    for k in ORDER:
        f.path(fr[k], *COL.get(k, SKC), 0.9, 0.95)
        if k == "오른쪽 휠":
            f.path(fence(), "#fdd9ae", COL["받침"][1], 0.8)
            for x in (-XW, XW):
                f.path(circ(PF_R, (x, YC)), *COL["받침"], 0.8)
        if k == "굴대":
            for ln in crests():
                for a, b in zip(ln, ln[1:]):
                    f.line(*a, *b, "dim", extra=' stroke="#92400e" stroke-width="1.6"')
            for q in ARMS:
                f.path(arm2d(q), "#fdba74", "#b45309", 0.8)


def draw_assembly():
    fr, sd = views()
    f = K.Fig(1220, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽 옆에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 팔 셋은 굴대보다 앞까지 나와 굴대를 감싸요.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    front_paint(f, fr)
    for h in H_AN:
        x, y = K.hole(h)
        if y < YW or h == "K12":
            f.skewer_end(x, y, h, dy=-8.5 if y < YW else 9.0)
        else:
            f.path(circ(ROD_R, (x, y), 32), "none", "#1d4ed8", 1.2, 1.0, dash="3 2")
            f.label(x, y, -72 if x < 0 else 14, 162, f"{h}(휠 뒤에 꽂은 받침 꼬치)", "start")
    f.arc_arrow(-XW, YC, 40, 130, 65)
    f.arc_arrow(XW, YC, 40, 50, 115)
    f.label(-66.3, 127.3, -112, 150, "왼쪽 웜 휠", "start")
    f.label(66.3, 127.3, 82, 148, "오른쪽 웜 휠", "start")
    f.label(-XW + 3, YW - 6, -58, 30, "오른나사 웜", "end")
    f.label(XW - 3, YW - 6, 40, 30, "왼나사 웜", "start")
    f.label(-24, YW - 4, -28, 22, "굴대", "start")
    f.label(6, YW - 11, 6, 30, "가운데 팔", "start")
    f.label(-78, YW - 11, -112, 40, "왼쪽 팔", "start")
    f.label(92, YW - 18, 84, 34, "둥근 손잡이판", "start")
    f.label(109, YW + KNOB_R, 96, 112, "손잡이", "start")
    f.label(-XW - CLE - 1, YC + 12, -112, 136, "울타리", "start")
    f.text(820, 96, "오른쪽 옆에서 본 모습(왼쪽이 앞, 오른쪽이 뒤판)", "t", "start", px=True)
    f.at(1090, 640, 3.0)
    f.path(box(0, K.BOARD_Y[0], K.BOARD_T, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-64, 0, K.BOARD_T + 10, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for k in ["받침"] + ORDER:
        f.path(sd[k], *COL.get(k, SKC), 0.9, 0.85)
    f.label(-ZW, YC + 20, -88, 156, "웜 휠(울타리 안)", "start")
    f.label(-QZ, YC, -88, 122, "기둥 꼬치", "start")
    f.label(-20, YC + CLE + 1, -50, 166, "울타리", "start")
    f.label(-ZW, YW + KNOB_R, -88, 100, "손잡이", "start")
    f.label(-ZW - 12, YW - 14, -88, 40, "손잡이판", "start")
    f.arc_arrow(-ZW, YW, 28, 20, 80)
    K.notes(f, 680, ["● 손잡이를 오른쪽에서 보아 시계 반대 방향으로 한 바퀴 돌리면 두 휠이 이 하나만큼씩 서로 반대로 돌아요.",
                     "● 두 웜의 나사산이 기운 쪽이 서로 반대예요. 그래서 굴대 하나로 돌려도 두 휠이 거울처럼 반대로 돌아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 800)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 4가지와 치수(mm)", "h", "start", px=True)
    S = 2.5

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
    put(K.D.man_plan(b), 240, 215, "받침(위에서 본 모습)", [f"휠 기둥 지름 뒤쪽 {2 * PO_R:g}·앞쪽 {2 * PF_R:g}, 두 기둥 사이 {2 * XW:.0f}", f"꼬치 구멍 여섯, 높이 {b.bounding_box()[5]:.0f}"], [K.D.man_slice(b, z) for z in (Z_PL + 1, 25.0, 50.0)])
    for r, cx, t in ((False, 590, "왼쪽 웜 휠(앞에서 본 모습)"), (True, 790, "오른쪽 웜 휠(앞에서 본 모습)")):
        put(K.D.man_slice(wheel_local(r), GW / 2 - 0.1), cx, 190, t, [f"이 {NG}개, 바깥 지름 {2 * RG_TIP:.1f}", f"가운데 구멍 지름 앞 {2 * HF_IN:.1f}·뒤 {2 * H_IN:.1f}"])
    sec = K.D.man_slice(tf(wheel_local(True), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]), 0.0)
    put(sec, 1000, 190, "휠을 반으로 자른 모습", ["왼쪽이 뒤쪽 대롱, 오른쪽이 이", f"길이 {G_Z1 - G_Z0:.0f}, 빗금 = 자른 면"], [LineString(e).buffer(0.03) for e in hatch_lines(sec)])
    wl = K.D.man_project(shaft_local()).simplify(0.02)
    put(wl, 590, 550, "굴대(앞에서 본 모습)", [f"둥근 손잡이판 지름 {2 * D_R:g}, 굵은 곳 지름 {2 * SH_R:.1f}, 나사산 바깥 지름 {2 * RW_TIP:.1f}, 왼쪽 끝 지름 {2 * J_R:g}", f"나사산 사이 {P_AX:.2f}, 두 웜 사이 {2 * XW:.0f}"],
        [LineString([(x, y - YW) for x, y in ln]).buffer(0.05) for ln in crests()])
    K.notes(g, 730, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: 받침 1, 굴대 1, 왼쪽 웜 휠 1, 오른쪽 웜 휠 1"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    fr, _ = views()
    T = GUIDE["steps"]
    arms = [arm2d(k) for k in ARMS]
    base = [fr["받침"], fence()] + [circ(PF_R, (x, YC)) for x in (-XW, XW)]
    sh = [fr["굴대"]] + arms
    pin = [fr["굴대 끝 꼬치"]]
    wh = [fr["왼쪽 휠"], fr["오른쪽 휠"]] + [circ(PF_R, (x, YC)) for x in (-XW, XW)]
    px = [fr["왼쪽 기둥 꼬치"], fr["오른쪽 기둥 꼬치"]]
    pg = list(H_AN)
    al = base + sh + pin + wh + px
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base + arms, sk=pg),
        dict(cap=T[2], new=sh, old=base, sk_old=pg, arrows=[(110, YW + 32, 84, YW + 32)]),
        dict(cap=T[3], new=pin, old=base + sh, sk_old=pg, text=[(-52, YW - 30, "앞에서 꽂아요")]),
        dict(cap=T[4], new=wh, old=base + sh + pin, sk_old=pg),
        dict(cap=T[5], new=px, old=base + sh + pin + wh, sk_old=pg),
        dict(cap=T[6], new=[fr["손잡이 꼬치"]], old=al, sk_old=pg),
        dict(cap=T[7], old=al + [fr["손잡이 꼬치"]], sk_old=pg, spin=[(-XW, YC, 40, 130, 65), (XW, YC, 40, 50, 115)]),
        dict(cap=T[8], old=al + [fr["손잡이 꼬치"]], sk_old=pg, spin=[(-XW, YC, 40, 50, 115), (XW, YC, 40, 130, 65)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(A_FIG)
    pr = lambda n, m: dict(kind="print", file=f"207-{n}.stl", solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=28, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"])] + [sk(SK_AN, h, st[f"받침 꼬치 {i + 1}"]) for i, h in enumerate(H_AN)]),
        dict(text=T[2], add=[pr("shaft", mv["굴대"])]),
        dict(text=T[3], add=[sk(SK_PIN, "굴대 끝", mv["굴대 끝 꼬치"])]),
        dict(text=T[4], add=[pr("wheel-left", mv["왼쪽 휠"]), pr("wheel-right", mv["오른쪽 휠"])]),
        dict(text=T[5], add=[sk(SK_X, "왼쪽 기둥", st["왼쪽 기둥 꼬치"]), sk(SK_X, "오른쪽 기둥", st["오른쪽 기둥 꼬치"])]),
        dict(text=T[6], add=[sk(SK_KN, "손잡이판", mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    data = pickle.dumps({k: globals()[k]() for k in sys.argv[2:]})
    sys.stdout.buffer.write(data)
    sys.stdout.flush()
