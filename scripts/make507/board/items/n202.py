# 202 웜과 웜휠(장구형 웜) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m202.ts, 키트 src/mm507/kit/k202.ts(K202), 설계표 docs/mm507-sheets/202.md.
# 원문: 웜(끝없는 나사)과 웜휠. 31번(원통 웜)의 변형으로, 안정된 운동이나 큰 힘이 필요할 때 쓴다. 가운데가 잘록한 웜이 휠의 아래 둘레를 감싸 이 약 10개를 한꺼번에 문다.
#
# 원본 비율 그대로(1 단위 = 61.68 mm, 두 축 사이가 66 mm): 이 50개, 한 줄 오른나사, 웜 목 피치 반지름 : 휠 피치 반지름 = 0.17 : 0.9, 감싸는 각 양쪽 36도, 휠이 위·웜이 아래, 동력은 웜.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 이 옆면 20도 -> 31도(휠을 앞에서 끼울 수 있음), 이 높이를 조금 낮춤, 웜과 굴대를 한 몸으로 하되 길이를 따라 두 반쪽으로 갈라 눕혀 뽑음, 바퀴살 사이를 막은 원판 휠, 손잡이를 더함.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 웜 로컬: 원점 = 목 가운데, x = 웜 축, 휠은 +y 쪽. 나사산 가운데는 웜 둘레 각 psi(+y 에서 +z 쪽)에 휠 각 psi/50 자리. 가르는 면은 y = 0(손잡이 구멍은 y > 0 쪽 반).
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

NO = 202
NAME = "웜과 웜휠(장구형 웜)"
MODEL = "m202"
DEG = math.pi / 180

# ═════════════════ 맞물림(원본 비율) ═════════════════
NG = 50
CD = 66.0                                         # 웜 축 ~ 휠 축
SC = CD / 1.07                                    # 모델 1 단위
MOD = 0.036 * SC
RG = NG * MOD / 2                                 # 55.51
RW = CD - RG                                      # 10.49(목)
P_AX = math.pi * MOD                              # 6.976
LEAD = math.atan(P_AX / (2 * math.pi * RW))       # 6.04도
PHI = 36.0 * DEG                                  # 감싸는 각(한쪽)
AF = 31.0 * DEG                                   # 이 옆면
S_W, ADD_W, DED_W = 3.0, 1.45, 1.95
CLR_T, TIP_CLR = 0.37, 0.45                       # 이 옆면 틈(면에 수직, 한쪽), 이끝 틈
RHO_TIP, RHO_ROOT = RG - ADD_W, RG + DED_W        # 휠 가운데에서 잰 나사산 끝, 웜 몸
RG_TIP = RHO_ROOT - TIP_CLR
RG_ROOT = RHO_TIP - TIP_CLR
LEAD_IN = 0.8                                     # 휠 이의 뒤쪽 모서리를 깎아 앞에서 끼울 때 나사산을 비켜 감
GW = 7.0
XE = 35.5                                         # 웜 반 길이
R_MAX = 22.7                                      # 웜 바깥 반지름 한도(뒤판·바닥판과 늘 16 mm 넘게)

# ═════════════════ 자리 ═════════════════
XC, YA, ZW = 0.0, 48.0, 39.3
YW = YA + CD
H_AN = ("D13", "R13", "D1", "R1")
PL_X = 76.0                                       # 받침 판 반 너비
PEG_Y0, PEG_Y1 = K.hole(H_AN[2])[1], K.hole(H_AN[0])[1]
CLR, AX = 0.2, 0.12
# 굴대(손잡이가 +x)
JR = 6.3                                          # 굴대(두 받침 모두)
B_R = JR + CLR
ARM = (37.0, 48.0)                                # 받침 팔(가운데에서)
COL_R = 8.0                                       # 오른 팔 안쪽에 기대는 턱
D_X0, D_X1, D_R = ARM[1] + AX + 1.4, 60.4, 23.9   # 손잡이판(얕은 턱을 두어 오른 팔 바깥에 기댐)
KNOB_R, KNOB_X0 = 18.0, D_X1 - 8.1
SK_KN, SK_AN, SK_X, SK_KEEP, SK_DW = 25, 15, 25, 35, 15
X_END = -(ARM[1] + 1.5)
DW_X, DW_H = 26.0, SK_DW / 2 + 0.3                # 두 반쪽을 맞추는 꼬치(속에 갇힘)
KP_X, KP_Z = 42.5, ZW + B_R + K.SKEWER_D / 2      # 굴대 앞을 막는 꼬치(팔에 위에서 꽂음)
KP_Y0 = YA - 13.5
# 기둥·휠
Z_PL = 7.6
PO_R, PO_B, Z_ST = 7.5, 10.0, 20.0                # 기둥 위쪽·뿌리 쪽 반지름, 굵기가 바뀌는 높이(휠이 여기에 얹힘)
H_IN, H_OUT, H_INB, H_OUTB = PO_R + CLR, PO_R + CLR + 2.8, PO_B + CLR, PO_B + CLR + 2.8
G_Z0, G_Z1 = Z_PL + 0.6, ZW + GW / 2
WEB = 3.5
R_RIM = 49.0                                      # 테 안쪽
PIN_GAP = 0.3
QZ = G_Z1 + PIN_GAP + K.SKEWER_D / 2
PO_TOP = QZ + K.FIT_D / 2 * math.sqrt(2) + 2.1
SK_BACK = -8.0
CLE = RG_TIP + 1.2
ROD_R = K.SKEWER_D / 2
TIP = 60.0
Z_AR = KP_Z + K.FIT_D / 2 * math.sqrt(2) + 2.1
LOW = 17.5                                       # 팔이 굴대 아래로 내려간 길이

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


# ═════════════════ 장구형 웜 ═════════════════
def core_r(x, rho=RHO_ROOT):
    return CD - math.sqrt(rho * rho - x * x)


def ring_x(pts, n=256):
    """(x, 반지름) 단면을 웜 축 둘레로 돌린 입체"""
    return tf(revolve([(r, x) for x, r in pts], n), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def thread_pt(rho, side, psi):
    """나사산 옆면(side = -1 왼쪽, 1 오른쪽) 위의 점. rho = 휠 가운데에서 거리(웜 축을 지나는 단면에서)"""
    phi = psi / NG + side * (S_W / 2 + (rho - RG) * math.tan(AF)) / rho
    r = CD - rho * math.cos(phi)
    return (rho * math.sin(phi), r * math.cos(psi), r * math.sin(psi))


@lru_cache(None)
def worm_teeth():
    """잘록한 몸 + 나사산(한 줄, 이어진 띠). 휠 이를 감싸는 원을 따라 감음"""
    n, pe = 96, 43.0 * DEG * NG
    m = int(2 * pe / (2 * math.pi) * n)
    V, F = [], []
    for j in range(m + 1):
        psi = -pe + 2 * pe * j / m
        V += [thread_pt(r, s, psi) for r, s in ((RHO_ROOT + 0.3, -1), (RHO_TIP, -1), (RHO_TIP, 1), (RHO_ROOT + 0.3, 1))]
    for j in range(m):
        for k in range(4):
            a, b, c, d = 4 * j + k, 4 * j + (k + 1) % 4, 4 * j + 4 + (k + 1) % 4, 4 * j + 4 + k
            F += [(a, b, c), (a, c, d)]
    e = 4 * m
    F += [(0, 2, 1), (0, 3, 2), (e, e + 1, e + 2), (e, e + 2, e + 3)]
    V, F = np.array(V, dtype=np.float32), np.array(F, dtype=np.uint32)
    q = V[F].astype(float)
    if np.einsum("ij,ij->i", q[:, 0], np.cross(q[:, 1], q[:, 2])).sum() < 0:
        F = F[:, ::-1].copy()
    th = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F))
    assert not th.is_empty() and th.volume() > 0, "나사 그물이 닫히지 않음"
    xs = np.linspace(-XE - 2, XE + 2, 81)
    body = ring_x([(float(x), core_r(x)) for x in xs] + [(XE + 2, 0.0), (-XE - 2, 0.0)])
    return (body + th) ^ cyl_x(0, 0, -XE, XE, R_MAX, 192)


@lru_cache(None)
def unit_local():
    """웜 + 굴대 + 손잡이판(가르기 전)"""
    m = worm_teeth() + cyl_x(0, 0, X_END, D_X0 + 0.5, JR) + cyl_x(0, 0, XE - 0.5, ARM[0] - AX, COL_R) + cyl_x(0, 0, ARM[1] + AX, D_X0 + 0.5, COL_R) + cyl_x(0, 0, D_X0, D_X1, D_R, 160)
    for s in (1, -1):                              # 속에 갇히는 꼬치 구멍(양 끝은 고깔)
        r = K.FIT_D / 2
        h = _cyl(r, -DW_H, DW_H, 0, 0, 48) + mf.Manifold.cylinder(r - 0.2, r, 0.2, 48).translate((0, 0, DW_H - 0.01)) + mf.Manifold.cylinder(r - 0.2, 0.2, r, 48).translate((0, 0, -DW_H - r + 0.21))
        m = m - tf(h, [[1, 0, 0, s * DW_X], [0, 0, 1, 0], [0, -1, 0, 0]])
    e = 0.45                                       # 갈라진 면의 굴대 모서리를 깎아 첫 층이 퍼져도 홈에 안 긁히게
    for z in (JR, -JR):
        q = Polygon([(-e, z), (0, z + e), (e, z), (0, z - e)])
        m = m - x_prism(q, X_END - 1, -XE - 0.02) - x_prism(q, ARM[0] - AX, ARM[1] + AX)
    return m - tf(K.prism(tear(K.FIT_D / 2), KNOB_X0, D_X1 + 1), [[0, 0, 1, 0], [0, 1, 0, KNOB_R], [-1, 0, 0, 0]])


@lru_cache(None)
def half_local(up):
    """웜 반쪽: 1 = 손잡이 구멍이 있는 쪽(y > 0), -1 = 없는 쪽. 맞댄 면은 0.02 씩 띄움"""
    return unit_local() ^ mf.Manifold.cube((300, 60, 120)).translate((-150, 0.02 if up > 0 else -60.02, -60))


def half_print(up):
    return tf(half_local(up), [[1, 0, 0, 0], [0, 0, -up, 0], [0, up, 0, -0.02]])


def put_worm(m, a=0.0, dx=0.0, dy=0.0, dz=0.0):
    """조립 자리. a = 손잡이를 오른쪽에서 보아 시계 반대 방향으로 돌린 각(도) — 원본과 같은 쪽, 휠은 앞에서 보아 시계 방향"""
    return m.rotate((a, 0, 0)).translate((XC + dx, YA + dy, ZW + dz))


def knob_local():
    return cyl_x(KNOB_R, 0, KNOB_X0, KNOB_X0 + SK_KN, ROD_R, 32)


def dowel_local(s):
    return tf(_cyl(ROD_R, -SK_DW / 2, SK_DW / 2, 0, 0, 32), [[1, 0, 0, s * DW_X], [0, 0, 1, 0], [0, -1, 0, 0]])


# ═════════════════ 웜 휠(이 사이 = 틈만큼 키운 나사산이 휠에서 쓸고 가는 자리) ═════════════════
HS = np.linspace(-GW / 2 - 0.3, GW / 2 + 0.3, 21)


@lru_cache(None)
def groove(h):
    """휠 높이 h 에서 이 사이 하나의 (반지름, 왼쪽 각, 오른쪽 각) 도. 웜이 돌며 나사산이 -40~40도를 지나는 동안의 가장 바깥"""
    ph = np.linspace(-40, 40, 161) * DEG                       # 닿는 점의 휠 각
    rho = np.linspace(RHO_TIP - TIP_CLR, RHO_ROOT + 1.5, 90)
    ra = np.linspace(RHO_TIP - TIP_CLR - 0.02, RG_TIP + 0.3, 40)
    lo, hi, deep = np.full(len(ra), 9.0), np.full(len(ra), -9.0), 1e9
    for p in ph:
        r = CD - rho * math.cos(p)
        psi = np.arcsin(h / r)
        x, y = rho * math.sin(p), CD - r * np.cos(psi)
        r_a, ang = np.hypot(x, y), np.arctan2(x, y) - p
        w = (S_W / 2 + CLR_T / math.cos(AF) + (rho - RG) * math.tan(AF)) / rho
        deep = min(deep, float(r_a[0]))
        ok = ra >= r_a[0] - 1e-9
        for s in (-1, 1):
            v = np.interp(ra, r_a, ang + psi / NG + s * w)
            if s < 0:
                lo[ok] = np.minimum(lo[ok], v[ok])
            else:
                hi[ok] = np.maximum(hi[ok], v[ok])
    k = ra >= deep
    return ra[k] if deep <= ra[0] else np.concatenate([[deep], ra[k][1:]]), lo[k] / DEG, hi[k] / DEG


@lru_cache(None)
def space_solid():
    V, rings, ro = [], [], RG_TIP + 1.5
    rr = np.linspace(0, 1, 24)
    for h in HS:
        r, lo, hi = groove(float(h))
        rs = r[0] + (RG_TIP + 0.1 - r[0]) * rr
        a0, a1 = np.interp(rs, r, lo), np.interp(rs, r, hi)
        ring = [(q, a) for q, a in zip(rs, a0)] + [(ro, a0[-1] - 1.2), (ro, a1[-1] + 1.2)] + [(q, a) for q, a in zip(rs[::-1], a1[::-1])]
        idx = []
        for q, a in ring:
            idx.append(len(V))
            V.append((q * math.sin(a * DEG), -q * math.cos(a * DEG), float(h)))
        rings.append(idx)
    M, F = len(rings[0]), []
    for A, B in zip(rings, rings[1:]):
        for i in range(M):
            j = (i + 1) % M
            F += [(A[i], A[j], B[j]), (A[i], B[j], B[i])]
    for idx, z, top in ((rings[0], HS[0] - 0.5, False), (rings[-1], HS[-1] + 0.5, True)):
        c = len(V)
        V.append((0.0, -(RG_ROOT + RG_TIP) / 2, z))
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
    blank = revolve([(R_RIM, -GW / 2), (RG_TIP - LEAD_IN, -GW / 2), (RG_TIP, -GW / 2 + LEAD_IN), (RG_TIP, GW / 2), (R_RIM, GW / 2)], 360)
    return blank - cut


def wheel_profile():
    """휠 단면(반지름, 뒤판에서 높이): 허브 통 + 앞 원판 + 테"""
    zs, d = Z_ST + 0.15, H_OUTB - H_OUT
    return [(H_IN, zs), (H_INB, zs), (H_INB, G_Z0), (H_OUTB, G_Z0), (H_OUTB, zs + 2.8), (H_OUT, zs + 2.8 + d), (H_OUT, G_Z1 - WEB), (R_RIM - 0.5, G_Z1 - WEB), (R_RIM - 0.5, ZW - GW / 2), (RG_ROOT - 0.4, ZW - GW / 2), (RG_ROOT - 0.4, G_Z1), (H_IN, G_Z1)]


MARK = (R_RIM - 7.0, 4.0)                         # 표시 구멍 자리와 지름


@lru_cache(None)
def wheel_local():
    m = revolve(wheel_profile()).translate((0, 0, -ZW)) + gear_teeth()
    return m - _cyl(MARK[1] / 2, -GW, GW, 0, MARK[0], 32)


def wheel_print():
    return tf(wheel_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, GW / 2]])


def put_wheel(m, a=0.0, d=0.0, dx=0.0, dy=0.0, dz=0.0):
    return m.rotate((0, 0, -a / NG + d)).translate((XC + dx, YW + dy, ZW + dz))


# ═════════════════ 받침(한 몸) ═════════════════
def arm2d(s):
    """받침 팔 평면(s = 1 오른쪽, -1 왼쪽): 웜 끝에서 휠 둘레까지 채움"""
    return box(min(s * ARM[0], s * ARM[1]), YA - LOW, max(s * ARM[0], s * ARM[1]), YW).difference(circ(CLE, (XC, YW), 180))


def plate2d():
    lo, hi = PEG_Y0 - 4.8, PEG_Y1 + 8.0
    return unary_union([box(-PL_X, lo, PL_X, PEG_Y0 + 4.8), box(-ARM[1], lo, -ARM[0], 84.0), box(ARM[0], lo, ARM[1], 84.0),
                        Polygon([(-ARM[1], 72.0), (ARM[1], 72.0), (PL_X, 122.0), (PL_X, hi), (-PL_X, hi), (-PL_X, 122.0)]), circ(21.0, (XC, YW))])


def slot2d():
    """굴대가 앞에서 들어오는 홈(y, z)"""
    return unary_union([circ(B_R, (YA, ZW), 64), box(YA - B_R, ZW, YA + B_R, Z_AR + 1)])


@lru_cache(None)
def base_asm():
    m = K.prism(plate2d(), 0, Z_PL) + K.prism(arm2d(1), 0, Z_AR) + K.prism(arm2d(-1), 0, Z_AR) + (_cyl(PO_R, 0, PO_TOP, 0, 0, 128) + _cyl(PO_B, 0, Z_ST, 0, 0, 128)).rotate((0, 0, 1.3)).translate((XC, YW, 0))
    m = m - x_prism(tear(K.FIT_D / 2, (YW, QZ)), -12, 12)
    kp = tf(K.prism(affinity.rotate(tear(K.FIT_D / 2), 0), KP_Y0, YW), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, KP_Z]])
    for s in (1, -1):
        m = m - x_prism(slot2d(), min(s * (ARM[0] - 1), s * (ARM[1] + 1)), max(s * (ARM[0] - 1), s * (ARM[1] + 1))) - kp.translate((s * KP_X, 0, 0))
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
    for s, nm in ((1, "오른"), (-1, "왼")):
        d[f"{nm} 팔 꼬치"] = tf(_cyl(ROD_R, 0, SK_KEEP, 0, 0, 32), [[1, 0, 0, s * KP_X], [0, 0, 1, KP_Y0], [0, -1, 0, KP_Z]])
    d["기둥 꼬치"] = cyl_x(YW, QZ, XC - SK_X / 2, XC + SK_X / 2, ROD_R, 32)
    return d


def worm_set(a, dx=0.0, dy=0.0, dz=0.0):
    return {k: put_worm(m, a, dx, dy, dz) for k, m in (("손잡이 쪽 반쪽", half_local(1)), ("맞은쪽 반쪽", half_local(-1)), ("맞춤 꼬치 1", dowel_local(1)), ("맞춤 꼬치 2", dowel_local(-1)), ("손잡이 꼬치", knob_local()))}


def movers(a):
    return {"휠": put_wheel(wheel_local(), a), **worm_set(a)}


def all_solids(a):
    return {**statics(), **movers(a)}


# ═════════════════ 힘 ═════════════════
MUS = (0.2, 0.3, 0.5)
E_PLA, DENS = 2500.0, 1.24e-6                     # 휨 굳기, 1 세제곱 mm 의 무게(kg, 속이 꽉 찬 것으로 봄 = 무거운 쪽)
X_FING = KNOB_X0 + SK_KN - FING_L / 2
X_NEAR = D_X1 + FING_L / 2
X_TIP = KNOB_X0 + SK_KN
PHIS = tuple(math.radians(v) for v in (-36, -18, 0, 18, 36))


@lru_cache(None)
def _flex(x, EI, sup):
    """보(자유도: 마디마다 y 처짐·기울기, z 처짐·기울기)의 요소 굳기, 받침 처짐 자리와 나머지 자리, 나머지를 없애 받침 자리로 줄인 굳기(약한 스프링 1e-3 을 더함), 되돌리는 행렬 둘"""
    n, kel = len(x), []
    kk = np.zeros((4 * n, 4 * n))
    for e in range(n - 1):
        L = x[e + 1] - x[e]
        kb = EI[e] / L ** 3 * np.array([[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]])
        kel.append(kb)
        for o in (0, 2):
            d = np.array([4 * e, 4 * e + 1, 4 * e + 4, 4 * e + 5]) + o
            kk[np.ix_(d, d)] += kb
    dof = np.array([[4 * s, 4 * s + 2] for s in sup]).ravel()
    rest = np.setdiff1d(np.arange(4 * n), dof)
    inv = np.linalg.inv(kk[np.ix_(rest, rest)])
    H = inv @ kk[np.ix_(rest, dof)]
    return kel, dof, rest, kk[np.ix_(dof, dof)] - kk[np.ix_(dof, rest)] @ H + 1e-3 * np.eye(len(dof)), inv, H


def frame_shaft(x, EI, loads, sup, clear):
    """둥근 틈이 있는 구멍 받침 위의 굴대. loads: [(마디, y 힘, z 힘, y 평면 모멘트, z 평면 모멘트)]. 받침은 틈을 넘은 만큼 1e5 N/mm 로 되밂.
    받침 자리의 처짐만 뉴턴 방법으로 풂(나머지 자리는 미리 없앰, 에너지가 줄도록). 돌려줌: 받침 힘 크기, 마디 굽힘 모멘트 크기. 닫힌 식과 대조: beam_check"""
    x = tuple(float(v) for v in x)
    n, ns = len(x), len(sup)
    kel, dof, rest, C, inv, H = _flex(x, tuple(float(v) for v in np.broadcast_to(np.asarray(EI, float), (n - 1,))), tuple(sup))
    f = np.zeros(4 * n)
    for no, *v in loads:
        f[[4 * no, 4 * no + 2, 4 * no + 1, 4 * no + 3]] += v
    kp, clr, p0 = 1e5, np.asarray(clear, float), f[dof] - H.T @ f[rest]

    def push(u):
        r = u.reshape(ns, 2)
        rn = np.maximum(np.linalg.norm(r, axis=1), 1e-12)
        g = np.maximum(rn - clr, 0.0)
        q, J = (kp * g / rn)[:, None] * r, np.zeros((2 * ns, 2 * ns))
        for i in np.nonzero(g)[0]:
            nn = np.outer(r[i], r[i]) / rn[i] ** 2
            J[2 * i:2 * i + 2, 2 * i:2 * i + 2] = kp * (nn + g[i] / rn[i] * (np.eye(2) - nn))
        return q.ravel(), J, 0.5 * float(u @ C @ u) - float(p0 @ u) + 0.5 * kp * float(g @ g)
    u, scale = np.zeros(2 * ns), 1e-7 * max(1.0, float(np.abs(f).max()))
    q, J, en = push(u)
    res = p0 - q - C @ u
    for _ in range(300):
        if np.abs(res).max() <= scale:
            break
        du, t = np.linalg.solve(C + J, res), 1.0
        while True:                                            # 전체 에너지가 줄어드는 만큼만 나아감(볼록해서 답이 하나)
            q1, J1, e1 = push(u + t * du)
            if e1 <= en - 1e-4 * t * float(res @ du) + 1e-12 * abs(en) or t < 1e-9:
                break
            t /= 2
        u = u + t * du
        q, J, en, res = q1, J1, e1, p0 - q1 - C @ u
    else:
        raise RuntimeError("받침 닿음이 풀리지 않음")
    w, mm = np.zeros(4 * n), np.zeros(n)
    w[dof], w[rest] = u, inv @ f[rest] - H @ u
    for e in range(n - 1):
        a, b = (kel[e] @ w[np.array([4 * e, 4 * e + 1, 4 * e + 4, 4 * e + 5]) + o] for o in (0, 2))
        mm[e], mm[e + 1] = max(mm[e], math.hypot(a[1], b[1])), max(mm[e + 1], math.hypot(a[3], b[3]))
    return np.linalg.norm(q.reshape(ns, 2), axis=1), mm


def contact(mu, phi, sg):
    """휠 각 phi 자리의 이 하나가 모든 힘을 받을 때. sg = 1 원본 쪽, -1 거꾸로. 돌려줌: 닿는 점(웜 가운데에서), 웜이 받는 힘(수직 힘 1), 드는 돌림힘, 휠이 받는 돌림힘"""
    s = -sg
    w = lambda r: (S_W / 2 + (r - RG) * math.tan(AF)) / r   # noqa: E731

    def f(r, t):
        q = phi + t / NG + s * (w(r) - w(RG))
        d = CD - r * math.cos(q)
        return np.array([r * math.sin(q), d * math.cos(t), d * math.sin(t)])
    e = 1e-5
    p = f(RG, 0.0)
    n = np.cross(f(RG + e, 0) - f(RG - e, 0), f(RG, e) - f(RG, -e))
    n *= s * np.sign(n[0] * math.cos(phi) + n[1] * math.sin(phi)) / np.linalg.norm(n)
    v = sg * np.array([RG * math.cos(phi) / NG, RG * math.sin(phi) / NG, p[1]])
    assert abs(v @ n) < 1e-3 * np.linalg.norm(v), "옆면을 따라 미끄러지지 않음"
    F = -n - mu * v / np.linalg.norm(v)
    r = np.array([RG * math.sin(phi), -RG * math.cos(phi)])
    return p, F, -sg * p[1] * F[2], sg * (r[0] * F[1] - r[1] * F[0])


BEAR = (-ARM[1], -ARM[0], ARM[0], ARM[1])
B_RAD = (B_R,) * 4
BX = np.array(sorted({X_END, -XE, -XE - 0.7, XE, XE + 0.7, D_X0, D_X1, X_NEAR, X_FING, X_TIP, *BEAR} | {round(float(RG * math.sin(p)), 6) for p in PHIS}))


def _node(x):
    return int(np.argmin(np.abs(BX - x)))


def modulus_min(g):
    """단면을 어느 쪽으로 휘어도 가장 약한 단면 계수와 넓이"""
    return min(min(modulus(affinity.rotate(g, a, origin=(0, 0)))) for a in range(0, 90, 15)), g.area


def on_shaft(p, F):
    """이의 힘이 굴대에 걸리는 모양: 웜과 굴대가 한 몸이라 닿는 자리에 힘과, 축 방향 힘이 만드는 돌림힘을 그대로"""
    return [(p[0], F[1], F[2], -F[0] * p[1], 0.0)]


@lru_cache(None)
def shaft_sections():
    """굴대 단면(실제 입체를 자름). 두 반쪽이 힘을 나누지 않고 약한 반쪽 하나가 다 받는다고 봄(엄한 쪽).
    자리마다 (가장 약한 단면 계수, 넓이, 돌림힘 1 의 층밀림 = 생브낭 어림)"""
    out = {}
    for up in (1, -1):
        m = tf(half_local(up), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])
        for x in BX:
            if X_END < x < D_X0:
                for d in (-0.6, 0.0, 0.6):
                    g = K.D.man_slice(m, float(x) + d)
                    if g.is_empty:
                        continue
                    w, ar = modulus_min(g)
                    t = (w, ar, 4 * ar / g.length * 40 * polar(g) / ar ** 4)
                    o = out.get(float(x), t)
                    out[float(x)] = (min(o[0], t[0]), min(o[1], t[1]), max(o[2], t[2]))
    return out


@lru_cache(None)
def _ei():
    return [E_PLA * math.pi * (core_r(m) if abs(m) < XE else JR if m < D_X0 else D_R if m < D_X1 else 6.0) ** 4 / 8 for m in (BX[1:] + BX[:-1]) / 2]


def beam(loads):
    """굴대에 (자리, y 힘, z 힘, y 쪽 모멘트, z 쪽 모멘트)를 걸 때 받침 네 가장자리의 힘과 굽힘 모멘트"""
    return frame_shaft(BX, _ei(), [(_node(x), *v) for x, *v in loads], [_node(x) for x in BEAR], [CLR] * 4)


def beam_check():
    """양 끝 받침(틈 0), 가운데 힘 10: 모멘트 PL/4 와의 어긋남"""
    fo, m = frame_shaft(np.linspace(0, 100, 21), 2e6, [(10, 6.0, 8.0, 0.0, 0.0)], [0, 20], [0.0, 0.0])
    return max(abs(m[10] / 250.0 - 1), abs(fo[0] / 5.0 - 1))


def rub_arm(loads):
    return float(np.dot(beam(loads)[0], B_RAD))


@lru_cache(None)
def weights():
    """굴대에 얹힌 것, 휠의 무게(뉴턴)"""
    wm = vol(unit_local()) * DENS * 9.81 + 0.03
    return wm, vol(wheel_local()) * DENS * 9.81


@lru_cache(None)
def lock_mu():
    """손잡이를 손 10 N 으로 밀 때 굴대 마찰만으로 잠기기 시작하는 마찰 계수. 손가락 자리 셋, 곧게·지름 쪽 15도·축 쪽 15도. 받침 두 곳과 턱의 마찰, 웜 무게까지"""
    out, wm = {}, weights()[0]
    c, s = math.cos(15 * DEG), math.sin(15 * DEG)
    for nm, xf in (("판 가까이", X_NEAR), ("가운데", X_FING), ("꼬치 끝", X_TIP)):
        for k in range(8):                                     # 손잡이가 도는 자리(무게는 늘 아래)
            u = np.array([math.cos(k * 45 * DEG), math.sin(k * 45 * DEG)])
            g = (0.0, -wm, 0.0, 0.0, 0.0)
            for q, t, ax in (("곧게", 1.0, 0.0), ("지름 쪽 15도", c, 0.0), ("축 쪽 15도", c, s), ("축 쪽 15도", c, -s)):
                lat = HAND * (1.0 if ax == 0 else c)
                r = np.array([u[1], -u[0]]) * HAND * ax * KNOB_R
                v = HAND * t * KNOB_R / (rub_arm([g, (xf, *(lat * u), *r)]) + HAND * abs(ax) * COL_R)
                out[nm, q] = min(out.get((nm, q), 99.0), v)
    return out


def wheel_rub(mu, phi, sg):
    """이의 힘이 휠을 기둥에 누르고 기울여 생기는 마찰 돌림힘 ÷ 휠을 돌리는 돌림힘. 허브 통 앞뒤 끝에서 받음"""
    _, F, _, tw = contact(mu, phi, sg)
    f = -F
    r = np.array([RG * math.sin(phi), -RG * math.cos(phi)])
    h, t = G_Z1 - G_Z0, (ZW - G_Z0) / (G_Z1 - G_Z0)
    cp = r * f[2] / h                                          # 앞뒤로 미는 힘이 휠을 기울이는 짝힘
    n = np.hypot(*(f[:2] * (1 - t) + cp)), np.hypot(*(f[:2] * t - cp))
    return mu * (n[0] * H_INB + n[1] * H_IN + abs(f[2]) * (H_IN + H_OUT) / 2) / tw


@lru_cache(None)
def wheel_lock():
    """휠이 기둥 마찰로 잠기기 시작하는 마찰 계수(가장 나쁜 자리·방향)"""
    out = []
    for phi in PHIS:
        for sg in (1, -1):
            lo, hi = 0.1, 3.0
            for _ in range(40):
                m = (lo + hi) / 2
                _, _, t, tw = contact(m, phi, sg)
                lo, hi = (m, hi) if tw > 0 and t > 0 and wheel_rub(m, phi, sg) < 1 else (lo, m)
            out.append((lo, round(phi / DEG), sg))
    return min(out)


@lru_cache(None)
def _rubs(mu):
    """손 힘 1 이 받침을 누르는 팔, (자리, 방향)마다 이의 힘 1 이 만드는 (굴대 마찰 팔, 드는 돌림힘, 휠을 돌리고 남는 돌림힘)"""
    hr = max(rub_arm([(X_TIP, HAND * math.cos(a), HAND * math.sin(a), 0.0, 0.0)]) for a in (0.0, 1.0, 2.0)) / HAND
    out = []
    for phi, sg in itertools.product(PHIS, (1, -1)):
        p, F, t, tw = contact(mu, phi, sg)
        out.append((rub_arm(on_shaft(p, F)) + abs(F[0]) * COL_R, t, tw * (1 - wheel_rub(mu, phi, sg))))
    return hr, out


def need_hand(mu, load=0.0):
    """천천히 돌릴 때 손잡이에 드는 힘(뉴턴): 굴대·휠 무게의 마찰, 이의 힘이 만드는 마찰, 손 힘이 굴대를 누르는 마찰까지. load = 휠 테두리를 손으로 막는 힘"""
    wm, ww = weights()
    hr, cs = _rubs(mu)
    return max(((load * RG_TIP + mu * ww * H_INB) / tn * (t + mu * fr) + mu * wm * B_R) / (KNOB_R - mu * hr) for fr, t, tn in cs)


@lru_cache(None)
def held():
    """휠을 손으로 붙잡고(테두리에서 HOLD 까지) 손잡이를 10 N 으로 억지로 돌림. (마찰, 자리, 방향) → (닿는 점, 웜이 받는 힘, 테두리를 붙잡는 힘). 마찰로 줄어드는 몫은 빼지 않음"""
    out = {}
    for mu in MUS:
        for phi in PHIS:
            for sg in (1, -1):
                p, F, t, tw = contact(mu, phi, sg)
                k = min(HAND * KNOB_R / t, HOLD * RG_TIP / tw)
                out[mu, round(phi / DEG), sg] = (p, F * k, tw * k / RG_TIP)
    return out


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def polar(g):
    """단면의 무게중심 둘레 극관성 모멘트"""
    out = 0.0
    for sw in (True, False):
        A = S = I = 0.0
        for p in K.D.polys(g):
            p = orient(p)
            for ring in [p.exterior, *p.interiors]:
                c = np.asarray(ring.coords)
                x, y = (c[:, 1], -c[:, 0]) if sw else (c[:, 0], c[:, 1])
                cr = x[:-1] * y[1:] - x[1:] * y[:-1]
                A += cr.sum() / 2
                S += ((y[:-1] + y[1:]) * cr).sum() / 6
                I += ((y[:-1] ** 2 + y[:-1] * y[1:] + y[1:] ** 2) * cr).sum() / 12
        out += I - S * S / A
    return out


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
            rows[nm] = (float(v), lim)
    sec = {}
    for s, nm in ((1, "오른 팔"), (-1, "왼 팔")):
        reg = box(min(s * ARM[0], s * ARM[1]) - 0.01, YA - 30, max(s * ARM[0], s * ARM[1]) + 0.01, YW)
        sec[nm] = [(z, modulus(K.D.man_slice(base_asm(), z).intersection(reg))) for z in (Z_PL + 0.1, 20.0, ZW - 8)]
    zp, ss = _w(2 * PO_B), shaft_sections()
    zb = 42.0 * Z_PL ** 2 / 6
    for (mu, ph, sg), (p, F, fh) in held().items():
        push = float(np.linalg.norm(F))
        for k in range(8):
            a = 45 * k * DEG
            for xf in (X_NEAR, X_TIP):
                fo, mm = beam([*on_shaft(p, F), (xf, HAND * math.cos(a), HAND * math.sin(a), 0.0, 0.0)])
                for i, x in enumerate(BX):
                    if float(x) in ss:
                        w, ar, q = ss[float(x)]
                        put("굴대 반쪽(눕힌 층)", math.hypot(mm[i] / w + (abs(F[0]) + HAND) / ar, math.sqrt(3) * HAND * KNOB_R * q), LIM_P)
                pr = max(fo[0] + fo[1], fo[2] + fo[3])         # 굴대 홈 아래 갈래(앞으로 뻗음)와 앞을 막는 꼬치
                put("받침 홈 아래 갈래(층 사이)", pr * (KP_Z - ZW) / ((ARM[1] - ARM[0]) * (LOW - B_R) ** 2 / 6), LIM_X)
                put("팔 꼬치", pr * (2 * B_R + 2) / 4 / _w(K.SKEWER_D), LIM_SK)
                for nm, q in (("왼 팔", fo[0] + fo[1]), ("오른 팔", fo[2] + fo[3])):
                    for z, (zx, zy) in sec[nm]:
                        put(nm + "(층 사이)", ((abs(F[0]) + HAND) / zx + q / zy) * max(ZW - z, 0), LIM_X)
        # 휠 기둥: 이의 힘과 붙잡는 손 힘(가장 나쁜 쪽으로 더함), 앞뒤로 미는 힘이 휠을 기울이는 돌림힘
        lat = math.hypot(F[0], F[1]) + fh
        mp = lat * (ZW - Z_PL) + abs(F[2]) * RG
        put("휠 기둥 뿌리(층 사이)", mp / zp, LIM_X)
        put("휠 기둥 가는 곳(층 사이)", (lat * (ZW - Z_ST) + abs(F[2]) * RG * (G_Z1 - Z_ST) / (G_Z1 - G_Z0)) / _w(2 * PO_R), LIM_X)
        put("받침 판(기둥 둘레 굽힘)", mp / zb, LIM_P)
        put("기둥 꼬치", (abs(F[2]) + HAND) * ((H_IN + H_OUT) / 2 - PO_R) / _w(K.SKEWER_D), LIM_SK)
        b = S_W + 2 * DED_W * math.tan(AF)
        put("나사산 뿌리(층 사이)", push * (DED_W + ADD_W / 2) / (6.0 * b ** 2 / 6) + push / (6.0 * b), LIM_X)
        rb = P_AX * RG_ROOT / RG - S_W + 2 * (ADD_W + TIP_CLR) * math.tan(AF) - 2 * CLR_T / math.cos(AF)
        put("휠 이 뿌리(눕힌 판)", push * (ADD_W + TIP_CLR + DED_W / 2) / (GW * rb ** 2 / 6), LIM_P)
        put("휠 원판(눕힌 판)", (abs(F[2]) + HAND) * RG / (2 * math.pi * H_OUT * WEB ** 2 / 6), LIM_P)
    put("손잡이 꼬치", HAND * (X_TIP - D_X1) / _w(K.SKEWER_D), LIM_SK)
    put("받침 판 아래 다리(굽힘)", PEG_PULL * (YA - LOW - PEG_Y0) / ((ARM[1] - ARM[0]) * Z_PL ** 2 / 6), LIM_P)
    return rows


def peg_pull_multi(poly, pegs, loads):
    """n134 의 셈: 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치가 받는 가장 큰 뽑는 힘"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads)
    best = fz / len(pegs) if fz > 0 else 0.0
    for p, q in zip(pts, pts[1:] + pts[:1]):
        a, b = np.array([*p, 0.0]), np.array([*q, 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(d * d for d in ds)
        best = max(best, M * max(ds) / den if den > 0 else float("inf"))
    return best


@lru_cache(None)
def anchor_pull():
    """받침 꼬치 하나에 걸리는 뽑는 힘의 최댓값(손 힘 26방향, 손잡이 12자세)"""
    poly = Polygon(plate2d().convex_hull.simplify(0.3))
    pegs = [K.hole(h) for h in H_AN]
    dirs = [np.array(v, float) / np.linalg.norm(v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = dict.fromkeys(("손잡이에 손 10 뉴턴", "휠을 붙잡고 손잡이를 돌림", "휠 테두리에 손 10 뉴턴"), 0.0)
    fh = max(v[2] for v in held().values())
    rim = [(XC + RG_TIP * math.cos(j * math.pi / 4), YW + RG_TIP * math.sin(j * math.pi / 4), ZW, j * math.pi / 4) for j in range(8)]
    for k in range(12):
        a = 30 * k * DEG
        for xf in (X_NEAR, X_TIP):
            p = (XC + xf, YA + KNOB_R * math.cos(a), ZW + KNOB_R * math.sin(a))
            for d in dirs:
                h = (p, tuple(HAND * d))
                out["손잡이에 손 10 뉴턴"] = max(out["손잡이에 손 10 뉴턴"], peg_pull_multi(poly, pegs, [h]))
                for x, y, z, b in rim:
                    for s in (1, -1):
                        v = peg_pull_multi(poly, pegs, [h, ((x, y, z), (-s * fh * math.sin(b), s * fh * math.cos(b), 0.0))])
                        out["휠을 붙잡고 손잡이를 돌림"] = max(out["휠을 붙잡고 손잡이를 돌림"], v)
    for x, y, z, b in rim:
        for d in dirs:
            out["휠 테두리에 손 10 뉴턴"] = max(out["휠 테두리에 손 10 뉴턴"], peg_pull_multi(poly, pegs, [((x, y, G_Z1), tuple(HAND * d))]))
    return out


# ═════════════════ 움직임을 입체로 ═════════════════
@lru_cache(None)
def low_teeth():
    """웜이 닿을 수 있는 아래쪽 이만(가운데에서 60도 안, 셈을 빠르게)"""
    return gear_teeth() ^ K.prism(Polygon([(0, 0), (-110, -64), (110, -64)]), -GW, GW)


def _teeth(a, d=0.0, **kw):
    return put_wheel(low_teeth(), a, d, **kw)


def free_side(a, sgn, lim=2.0):
    """웜을 붙잡고 휠만 sgn 쪽으로 돌려 이가 닿기까지의 각(도)"""
    w = put_worm(worm_teeth(), a)
    if hit(w, _teeth(a, sgn * lim)) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(10):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if hit(w, _teeth(a, sgn * mid)) < 1e-4 else (lo, mid)
    return lo


@lru_cache(None)
def motion():
    """실제 입체에서 휠이 따라 도는 각: (웜 한 바퀴에 돈 각, 고른 돌기에서 벗어난 최댓값, 노는 각 최소·최대, 틈을 다 먹은 뒤 0.03도 더 돌릴 때 함께 닿는 이 수의 최소·최대)"""
    mids, pl, cnt = [], [], []
    for k in range(9):
        a = 45.0 * k
        p, m = free_side(a, 1), free_side(a, -1)
        if p is None or m is None:
            return None
        mids.append(-a / NG + (p - m) / 2)
        pl.append(p + m)
        if k in (0, 3, 6):
            for d in (p + 0.03, -m - 0.03):
                q = put_worm(worm_teeth(), a) ^ _teeth(a, d)
                ids = set()
                for c in q.decompose():
                    b = c.bounding_box()
                    ang = math.degrees(math.atan2((b[0] + b[3]) / 2 - XC, YW - (b[1] + b[4]) / 2)) + a / NG - d - 180.0 / NG
                    ids.add(round(ang / (360.0 / NG)))
                cnt.append(len(ids))
    turn = mids[-1] - mids[0]
    return turn, max(abs(m - mids[0] - turn * k / 8) for k, m in enumerate(mids)), min(pl), max(pl), min(cnt), max(cnt)


def lash():
    """손잡이가 헛도는 각(도): 이 사이 틈(잰 값) + 웜 축 방향 틈(오른 팔 안팎의 턱). 웜과 굴대가 한 몸이라 다른 틈이 없음"""
    return motion()[3] * NG + 2 * AX / P_AX * 360.0


def mesh_play(steps, a0=0.0):
    """웜은 위로, 휠은 아래로 틈만큼 다가온 채(가장 빡빡한 조합) 손잡이를 돌릴 때 겹침의 최댓값. 휠은 노는 각의 가운데"""
    c, T, worst = 0.97 * CLR, worm_teeth(), 0.0
    for k in range(steps):
        a = a0 + 360.0 * k / steps
        worst = max(worst, hit(put_worm(T, a, dy=c), _teeth(a, dy=-c)))
    return worst


@lru_cache(None)
def play_even():
    return mesh_play(360, 0.0)


@lru_cache(None)
def play_odd():
    return mesh_play(360, 0.5)                                 # 둘을 합쳐 0.5도 간격


@lru_cache(None)
def play_worst():
    """굴대·기둥 틈만큼 밀리고 기운 자세에서 겹친 부피의 최댓값, 가장 멀어졌을 때도 이가 물리는지. 휠은 웜을 따라 도는 자리(노는 각의 가운데)로"""
    st = statics()
    worst, who = 0.0, ""

    def see(v, w):
        nonlocal worst, who
        if v > worst:
            worst, who = v, w

    def least(w, a, e0, **kw):
        v = 1e9
        for e in (0.0, 0.06, -0.06, 0.12, -0.12, 0.18, -0.18, 0.24, -0.24):
            v = min(v, hit(w, _teeth(a, e0 + e, **kw)))
            if v < 1e-4:
                break
        return v
    T, c = worm_teeth(), 0.97
    for a in (10.0, 130.0, 250.0):
        for dx in (AX, -AX):
            for dz in (-0.14, PIN_GAP):
                for wz in (0.0, 0.7, -0.7):                      # 웜이 위로, 또는 위 앞뒤로 밀림
                    w = put_worm(T, a, dx=dx * c, dy=c * CLR * math.sqrt(1 - wz * wz), dz=c * CLR * wz)
                    for be in (-70, -30, 0, 30, 70) if wz == 0 else (0,):
                        x, y = c * CLR * math.sin(be * DEG), -c * CLR * math.cos(be * DEG)
                        see(least(w, a, (dx * c - x) / RG / DEG, dx=x, dy=y, dz=dz), f"휠과 웜(손잡이 {a:.0f}도, 방향 {be}도)")
    th = 2 * CLR / (G_Z1 - G_Z0) / DEG
    pc = (XC, YW, (G_Z0 + G_Z1) / 2)
    lean = lambda m, az: m.translate(tuple(-v for v in pc)).rotate((0, 0, -az)).rotate((0.95 * th, 0, 0)).rotate((0, 0, az)).translate(pc)   # noqa: E731
    tw = CLR / ARM[1] / DEG                                     # 굴대가 두 받침의 바깥 가장자리에 엇갈려 닿은 각
    tilt = lambda m, az: m.translate((-XC, -YA, -ZW)).rotate((az, 0, 0)).rotate((0, 0, 0.95 * tw)).rotate((-az, 0, 0)).translate((XC, YA, ZW))   # noqa: E731
    for az in range(0, 360, 45):
        m = lean(put_wheel(wheel_local(), 0.0, dz=0.05), az)
        for k in ("받침", "뒤판"):
            see(hit(m, st[k]), f"기운 휠과 {k}")
        for a in (0.0, 120.0, 240.0):
            see(min(hit(lean(_teeth(a, e, dz=0.05), az), put_worm(T, a)) for e in (0.0, 0.12, -0.12, 0.24, -0.24)), f"기운 휠과 웜({az}도)")
            see(min(hit(_teeth(a, e), tilt(put_worm(T, a), az)) for e in (0.0, 0.12, -0.12, 0.24, -0.24)), f"휠과 기운 웜({az}도)")
    for a in (0.0, 120.0, 240.0):
        for az in range(0, 360, 90):
            for k, m in worm_set(a).items():
                if "맞춤" not in k:
                    for o in ("받침", "뒤판", "바닥판", "오른 팔 꼬치", "왼 팔 꼬치"):
                        see(hit(tilt(m, az), st[o]), f"기운 {k}와 {o}")
    far = all(hit(put_worm(T, a, dy=-CLR), _teeth(a, s * 2.0, dy=CLR)) > 1e-3 for a in (0.0, 120.0, 240.0) for s in (1, -1))
    return worst, who, far, th


@lru_cache(None)
def keep_report():
    """손으로 당겨도 모양이 막는지: 조금씩 옮겨 처음 닿는 거리와 그 뒤 1 mm 안에서 걸리는 부피의 최솟값"""
    st, out = statics(), {}

    def low(nm, ax, ms, others):
        mv = lambda m, d: m.translate(tuple(float(d) * v for v in ax))   # noqa: E731
        s = lambda d: sum(hit(mv(m, d), o) for m in ms for o in others)   # noqa: E731
        first = next((d for d in np.arange(0.02, 3.0, 0.04) if s(d) > 1e-3), None)
        bite = min(s(first + e) for e in (0.3, 0.7, 1.0)) if first else 0.0
        if nm not in out or bite < out[nm][1]:
            out[nm] = (first or 99.0, bite)
    KP = [st["오른 팔 꼬치"], st["왼 팔 꼬치"]]
    for a in (0, 90, 180, 270):
        mv, up = movers(a), (0.0, math.cos(a * DEG), math.sin(a * DEG))
        one, two = mv["손잡이 쪽 반쪽"], mv["맞은쪽 반쪽"]
        low("휠을 앞으로 당기면 기둥 꼬치에", (0, 0, 1), [mv["휠"]], [st["기둥 꼬치"]])
        low("손잡이를 오른쪽으로 당기면 턱이 오른 팔에", (1, 0, 0), [one, two], [st["받침"]])
        low("손잡이를 왼쪽으로 밀면 턱이 오른 팔에", (-1, 0, 0), [one, two], [st["받침"]])
        low("굴대를 앞으로 당기면 팔 꼬치에", (0, 0, 1), [one, two], KP)
        low("굴대를 뒤로 밀면 받침 홈에", (0, 0, -1), [one, two], [st["받침"]])
        low("굴대를 위로 들면 받침 홈에", (0, 1, 0), [one, two], [st["받침"]])
        low("한 반쪽만 벌리면 받침 홈이나 팔 꼬치에", up, [one], [st["받침"], *KP])
        low("다른 반쪽만 벌리면 받침 홈이나 팔 꼬치에", tuple(-v for v in up), [two], [st["받침"], *KP])
        for q in (1, 2):
            d = mv[f"맞춤 꼬치 {q}"]
            low("한 반쪽만 옆으로 밀면 맞춤 꼬치에", (1, 0, 0), [one], [d])
            low("맞춤 꼬치는 다른 반쪽 구멍에", (1, 0, 0), [d], [two])
            low("맞춤 꼬치는 빠져나올 길이 없음(손잡이 쪽)", up, [d], [one])
            low("맞춤 꼬치는 빠져나올 길이 없음(맞은쪽)", tuple(-v for v in up), [d], [two])
    for q in KP:
        low("팔 꼬치는 앞으로 밀려도 팔 구멍에", (0, 0, 1), [q], [st["받침"]])
        low("팔 꼬치는 아래로 안 빠짐(막힌 구멍)", (0, -1, 0), [q], [st["받침"]])
    low("기둥 꼬치는 기둥 구멍에", (0, 0, 1), [st["기둥 꼬치"]], [st["받침"]])
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    """지름 16 손가락이 손잡이 꼬치 끝 15 mm 를 감쌈"""
    best = (1e9, "", 0)
    f0 = cyl_x(KNOB_R, 0, KNOB_X0 + SK_KN - FING_L, KNOB_X0 + SK_KN, FING_D / 2, 64)
    for a in range(0, 360, 5):
        f = put_worm(f0, a)
        for k, m in {**statics(), "휠": put_wheel(wheel_local(), a)}.items():
            if _bb_hit(f, m, 30.0):
                g = float(f.min_gap(m, 30.0))
                if g < best[0]:
                    best = (g, k, a)
    return best


# 손가락 끼임: 공통 셈법(scratch/pinch 의 참조 함수를 그대로 옮김). 지름 16 손가락을 12 까지 누르는 동안의 정역학
SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1


def _rim_pts(g, h):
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
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), _rim_pts(g, fine)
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


def _sect(m, x):
    """세계 좌표 입체를 x 자리에서 자른 (z, y) 단면"""
    return K.D.man_slice(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]), -x)


SECTS = (0.0, 9.0, 18.0, 27.0, 34.0, 55.0, 70.0)


@lru_cache(None)
def pinch(n=720, open_max=OPEN_MAX, grow=0.0):
    """앞모습(휠 테가 한 바퀴)과 옆에서 자른 모습 일곱(웜·손잡이판·손잡이 꼬치가 한 바퀴). {(가, 나): 셈}"""
    out, aud = {}, []
    fat = lambda b: {k: (g, q.buffer(grow) if grow else q, z) for k, (g, q, z) in b.items()}   # noqa: E731
    fr = {"휠": ("w", circ(RG_TIP, n=180), G_Z1), "오른 팔": ("f", arm2d(1), Z_AR), "왼 팔": ("f", arm2d(-1), Z_AR), "바닥판": ("f", box(-120, -20, 120, K.BASE_TOP), 63.0),
          "웜": ("f", box(XC - XE, YA - R_MAX, XC + XE, YA + R_MAX).difference(circ(RG_TIP + 0.1, (XC, YW), 180)), ZW + R_MAX), 
          "손잡이판": ("f", box(D_X0, YA - D_R, D_X1, YA + D_R), ZW + D_R), "기둥 꼬치": ("f", box(-SK_X / 2, YW - ROD_R, SK_X / 2, YW + ROD_R), QZ + ROD_R)}
    fr["휠"] = ("w", affinity.rotate(K.D.man_project(gear_teeth()).union(circ(R_RIM + 0.1)), 0).simplify(0.03), G_Z1)   # 실제 톱니 윤곽
    step = KNOB_R * NG * 2 * math.pi / n
    p1 = pinch_ref(fat(fr), lambda g, k: (-2 * math.pi * k / n, (XC, YW)) if g == "w" else (0.0, (0.0, 0.0)), n, lambda a, b: np.full(n, step), skip={frozenset(("휠", "기둥 꼬치"))}, open_max=open_max, audit=aud)
    out.update({("앞모습", *k): v for k, v in p1.items()})
    st = statics()
    for x in SECTS:
        mv = [m.translate((-XC, -YA, -ZW)) for k, m in worm_set(0.0).items()]
        tn = unary_union([s for s in (_sect(m, x) for m in mv) if not s.is_empty]).buffer(0.02).buffer(-0.02)
        bod = {"도는 것": ("t", tn, 99.0)}
        for k in ("받침", "뒤판", "바닥판"):
            s = _sect(st[k], x)
            for i, q in enumerate(K.D.polys(s)):
                bod[f"{k} {i + 1}"] = ("f", q, 99.0)
        w = K.D.man_project(tf(put_wheel(wheel_local()) ^ mf.Manifold.cube((0.4, 400, 400)).translate((x - 0.2, -100, -100)), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))
        for i, q in enumerate(K.D.polys(w)):
            bod[f"휠 {i + 1}"] = ("f", q, 99.0)
        p2 = pinch_ref(fat(bod), lambda g, k: (-2 * math.pi * k / n, (ZW, YA)) if g == "t" else (0.0, (0.0, 0.0)), n, lambda a, b: np.full(n, KNOB_R * 2 * math.pi / n), open_max=open_max, audit=aud)
        out.update({(f"가로 {x:.0f}", *k): v for k, v in p2.items()})
    return out, (len(aud), max([q[6] for q in aud] or [0.0]))


@lru_cache(None)
def pinch_fat():
    return pinch(grow=0.3)


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    st, mv = statics(), movers(0.0)
    hs = lambda m, o: max([hit(m, x) for x in o] or [0.0])   # noqa: E731
    out, cur = [], [st["뒤판"], st["바닥판"]]

    def go(nm, m, ax, ds):
        out.append((nm, max(hs(m.translate(tuple(float(d) * v for v in ax)), cur) for d in ds)))
        cur.append(m)
    go("받침", st["받침"], (0, 0, 1), range(0, 31, 3))
    for i in range(4):
        go(f"받침 꼬치 {i + 1}", st[f"받침 꼬치 {i + 1}"], (0, 0, 1), range(0, 41, 4))
    one, two = mv["손잡이 쪽 반쪽"], mv["맞은쪽 반쪽"]
    dw = [mv["맞춤 꼬치 1"], mv["맞춤 꼬치 2"]]
    mx = lambda m, d, o: hs(m.translate((0, float(d), 0)), o)   # noqa: E731
    out.append(("맞춤 꼬치를 맞은쪽 반쪽에", max(mx(m, d, [two]) for m in dw for d in range(0, 21, 2))))
    out.append(("손잡이 쪽 반쪽을 덮음", max(mx(one, d, [two, *dw]) for d in range(0, 21, 2))))
    unit = [one, two, *dw]
    out.append(("맞댄 웜을 앞에서 두 홈에", max(hs(m.translate((0, 0, float(d))), cur) for m in unit for d in range(0, 61, 3))))
    cur += unit
    for q in ("오른", "왼"):
        go(f"{q} 팔 꼬치(위에서)", st[f"{q} 팔 꼬치"], (0, 1, 0), range(0, 61, 4))
    go("손잡이 꼬치", mv["손잡이 꼬치"], (1, 0, 0), range(0, 31, 3))
    out.append(("휠을 받침에(앞에서, 웜과는 따로 봄)", max(hs(mv["휠"].translate((0, 0, float(d))), [m for m in cur if m not in (one, two)]) for d in range(0, 60, 2))))
    cur.append(mv["휠"])
    go("기둥 꼬치", st["기둥 꼬치"], (1, 0, 0), range(0, 41, 4))
    return out


@lru_cache(None)
def slide_on():
    """웜을 다 끼운 뒤 휠을 앞에서 밀어 넣는 길(거꾸로 빼며 찾음, 0.5 mm 마다): 겹치면 손잡이를 2도씩 돌려 풀림.
    (겹침 최댓값, 돌린 각의 최댓값). 돌리는 동안과 민 뒤 모두 겹치지 않아야 나아감"""
    worst, turn = 0.0, 0.0
    for a in (0.0, 180.0):
        e, z = 0.0, 0.0
        h = lambda e_, z_: hit(put_worm(worm_teeth(), a + e_), _teeth(a, dz=z_))   # noqa: E731
        worst = max(worst, h(e, z))
        while z < 24.0:
            go = next((d for k in range(40) for d in ((2.0 * k, -2.0 * k) if k else (0.0,)) if h(e + d, z + 0.5) < 1e-4 and all(h(e + d * q, z) < 1e-4 for q in (0.5, 1.0))), None)
            if go is None:
                return max(worst, h(e, z + 0.5)), turn
            e, z = e + go, z + 0.5
            turn = max(turn, abs(e))
    return worst, turn


# ═════════════════ 목록 ═════════════════
base_make = lru_cache(None)(base_print)
wheel_make = lru_cache(None)(wheel_print)
one_make = lru_cache(None)(lambda: half_print(1))
two_make = lru_cache(None)(lambda: half_print(-1))
PARTS = [
    dict(file="202-base.stl", label="받침(판, 휠 기둥, 웜을 받치는 팔 둘 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥과 팔이 위로 서게 뽑아요. 옆 구멍은 위가 뾰족한 눈물 모양이라 서포트(허공을 받쳐 주는 가는 기둥) 없이 뽑혀요"),
    dict(file="202-wheel.stl", label="웜휠(이 50개)", count=1, make=wheel_make, pose="넓고 평평한 앞면을 바닥에 놓고, 가운데 통이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="202-worm-knob.stl", label="웜 반쪽(손잡이 구멍 있는 쪽)", count=1, make=one_make, pose="평평하게 갈라진 면을 바닥에 놓고 눕혀 뽑아요. 나사산과 굴대가 한 몸이에요. 서포트 필요 없음"),
    dict(file="202-worm-plain.stl", label="웜 반쪽(손잡이 구멍 없는 쪽)", count=1, make=two_make, pose="평평하게 갈라진 면을 바닥에 놓고 눕혀 뽑아요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_KEEP, count=2, use="팔 꼬치(두 팔에 위에서 꽂아 굴대가 앞으로 나오지 않게 막음)", at=[]),
    dict(len=SK_X, count=1, use="기둥 꼬치(휠 기둥 끝의 옆 구멍에 가로질러 꽂아 휠을 막음)", at=[]),
    dict(len=SK_KN, count=1, use="손잡이(둥근 손잡이판의 구멍에 꽂음)", at=[]),
    dict(len=SK_AN, count=len(H_AN), use="받침 꼬치(받침 판을 지나 뒤판에)", at=list(H_AN)),
    dict(len=SK_DW, count=2, use="맞춤 꼬치(웜 두 반쪽 사이에 숨어 둘을 맞춤)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{k} mm {v}개" for k, v in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
LASH_TXT = 55                                     # 손잡이가 헛도는 각(글). 입체로 잰 값과 5도 안에서 맞는지 검사
PUSH_TXT = ("절반에 조금 못 미치고", 0.42, "1.7배쯤", 1.7)   # 휠 테두리가 미는 힘 ÷ 손 힘(글): 마찰 0.5, 0.2. 셈과 맞는지 검사
TEETH_TXT = 10

GUIDE = dict(
    principle="웜은 나사처럼 생긴 기어예요. 웜을 한 바퀴 돌리면 웜휠(웜에 물려 도는 톱니바퀴)이 이 하나만큼만 돌아요. 휠의 이가 50개라서 웜을 50바퀴 돌려야 휠이 한 바퀴 돌아요. "
              f"이 웜은 장구처럼 가운데가 잘록해서 휠의 둥근 둘레를 감싸요. 그래서 이 {TEETH_TXT}개쯤이 한꺼번에 물려요. 힘을 여러 이가 나누어 받으니 흔들림이 적고 큰 힘에도 잘 견뎌요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞면에 대요. 굵은 기둥은 위로, 두 팔은 아래로 가요. {SK_AN} mm 꼬치 4개를 앞에서 {'·'.join(H_AN)} 구멍에 꽂아 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"웜 반쪽의 갈라진 면에 구멍이 두 개씩 있어요. 한쪽 구멍에 {SK_DW} mm 꼬치 2개를 꽂고, 다른 반쪽을 꼭 맞대어 웜 하나로 만들어요. 맞댄 채로, 둥근 손잡이판이 오른쪽으로 가게 두 팔의 홈에 앞에서 밀어 넣어요.",
        f"두 팔의 윗면 앞쪽에 구멍이 하나씩 있어요. {SK_KEEP} mm 꼬치를 위에서 하나씩 끝까지 꽂아요. 이 꼬치가 굴대를 앞에서 막아요. 웜 반쪽도 이제 벌어지지 않아요.",
        f"둥근 손잡이판의 구멍에 {SK_KN} mm 꼬치를 끝까지 꽂아요. 이것이 손잡이예요. 손잡이를 돌려 웜이 부드럽게 도는지 봐요.",
        "휠을 평평한 면이 앞으로 오게 하여 기둥에 끼우고 살살 뒤로 밀어요. 이가 웜에 걸리면 밀면서 손잡이를 이쪽저쪽으로 조금씩 돌려요. 그러면 휠이 쑥 들어가요. 억지로 누르지 않아요.",
        f"기둥 끝의 옆 구멍에 {SK_X} mm 꼬치를 가로질러 꽂아, 양쪽으로 똑같이 나오게 해요. 이제 휠이 앞으로 빠지지 않아요.",
        f"손잡이를 오른쪽에서 보아 시계 반대 방향으로 돌려요. 휠은 앞에서 보아 시계 방향으로 아주 천천히 돌아요. 휠의 작은 표시 구멍을 보며 몇 바퀴에 한 바퀴 도는지 세어 봐요. 도는 쪽을 바꾸면 처음 {LASH_TXT}도쯤은 이 사이 틈 때문에 헛돌아요.",
    ],
    ask=[
        "손잡이는 그대로 두고 휠을 손으로 돌려 봐요. 웜이 돌아가나요? 왜 그럴까요?",
        "웜의 가운데가 잘록하지 않고 곧은 원통이라면 휠의 이가 몇 개나 물릴까요? 옆에서 보며 생각해 봐요.",
    ],
    simplify=[
        f"휠의 이 50개, 한 줄 나사인 웜, 웜과 휠의 굵기 비, 휠을 감싸는 각(가운데에서 양쪽으로 36도씩)은 3D 모델과 같아요. 크기는 모델 자리의 {SC / 50:.2f}배예요(웜과 휠 가운데 사이 {CD:g} mm).",
        f"이의 옆면을 모델의 20도보다 더 눕혀 {AF / DEG:.0f}도로 하고, 이 높이를 모델의 {(ADD_W + RG_TIP - RG) / (2 * MOD) * 100:.0f}퍼센트로 낮추었어요. 그래야 휠을 앞에서 밀어 끼울 수 있어요.",
        f"진짜 웜은 힘을 아주 크게 늘려요. 이 웜도 비비는 힘이 하나도 없다면 휠 둘레를 손 힘의 16배로 밀어요. 하지만 출력한 플라스틱끼리는 많이 비벼져서, 실제로는 뻑뻑할 때 손 힘의 {PUSH_TXT[0]}, 매끄러울 때 {PUSH_TXT[2]}예요. 그래서 이 모형에서는 큰 힘보다 아주 느리게 도는 것과, 휠로는 웜을 돌리지 못하는 것을 살펴봐요.",
        "웜과 굴대를 한 몸으로 하고, 길이를 따라 똑바로 갈라 두 반쪽으로 뽑아요. 잘록한 나사산은 한 덩어리로 세워 뽑으면 윗부분이 허공에 떠요. 눕혀 뽑으면 굴대도 잘 부러지지 않아요.",
        "모델의 휠에는 바퀴살이 6개 있어요. 여기서는 살 사이로 손가락이 들어가 끼지 않게 막힌 원판으로 했어요. 도는 것이 보이게 작은 표시 구멍을 하나 냈어요.",
        "손잡이를 오른쪽에 달았어요. 모델과 책 그림에는 손잡이가 없어요. 모델의 축받이 두 개는 받침과 한 몸인 두 팔이 대신해요.",
        f"출력한 이와 구멍에 틈을 두어서 손잡이의 도는 쪽을 바꿀 때 {LASH_TXT}도쯤 헛돌아요. 한쪽으로 계속 돌릴 때는 헛돌지 않아요.",
    ],
    note="이가 작으니 층 높이를 0.12에서 0.16 mm 로 얇게, 벽은 네 줄 이상으로 뽑아요. 웜 두 반쪽의 갈라진 면에 거스러미가 있으면 사포로 살짝 문질러 꼭 맞닿게 해요. 손잡이가 뻑뻑하면 나사산과 굴대에 연필심 가루를 묻혀요. "
         "손잡이가 멈추면 억지로 돌리지 말고 이 사이에 부스러기가 끼었는지 봐요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def nominal_overlaps():
    worst, who, st = 0.0, "", statics()
    for a in range(0, 360, 20):
        mv = movers(float(a))
        ks = list(mv)
        for i, k in enumerate(ks):
            for q, m in [(q, mv[q]) for q in ks[i + 1:]] + list(st.items()):
                v = hit(mv[k], m)
                if v > worst:
                    worst, who = v, f"{k}와 {q}, 손잡이 {a}도"
    for (k, a), (q, b) in itertools.combinations(st.items(), 2):
        v = hit(a, b)
        if v > worst:
            worst, who = v, f"{k}와 {q}"
    return worst, who


@lru_cache(None)
def tooth_report():
    """실제 단면: (휠 이 수, 휠 이끝 두께 최소, 웜 줄 수, 웜 이끝 두께 최소)"""
    tip, cnt = 99.0, 0
    for h in (-GW / 2 + 0.2, 0.0, GW / 2 - 0.2):
        r = RG_TIP - 0.05 - max(0.0, LEAD_IN - (h + GW / 2))    # 뒤쪽 모서리는 깎인 만큼 안쪽이 이끝
        t0 = (-90 + 180.0 / NG) * DEG
        sec = K.D.man_slice(gear_teeth(), h)
        ls = []
        for k in range(NG):                                    # 이 사이 가운데에서 다음 이 사이 가운데까지
            t = np.linspace(t0 + 2 * math.pi * (k - 1) / NG, t0 + 2 * math.pi * k / NG, 200)
            ls.append(LineString(np.stack([r * np.cos(t), r * np.sin(t)], 1)).intersection(sec).length)
        cnt, tip = sum(v > 0.05 for v in ls), min(tip, min(ls))
    ax = K.D.man_slice(tf(worm_teeth(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    ax = affinity.scale(ax, 1, -1, origin=(0, 0)) if ax.intersection(Point(0, RW + 0.5).buffer(0.1)).is_empty else ax
    arc = lambda q: LineString([(q * math.sin(t), CD - q * math.cos(t)) for t in np.linspace(-0.6, 0.6, 1601)]).intersection(ax)   # noqa: E731
    wt = min(sorted(g.length for g in arc(RHO_TIP + 0.05).geoms)[2:])
    mid = sorted(math.atan2(g.centroid.x, CD - g.centroid.y) for g in arc(RG).geoms)
    return cnt, tip, 2 * math.pi / NG / float(np.mean(np.diff(mid[1:-1]))), wt


@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m, z, w, ta = p["make"](), 0.25, 99.0, 0.0
        top = m.bounding_box()[5]
        wheel = "wheel" in p["file"]
        if "worm" in p["file"]:                                    # 나사산 자체는 빼고(이끝 두께는 따로 잼) 몸과 굴대만
            xs = np.linspace(-XE, XE, 81)
            keep = ring_x([(float(x), core_r(x)) for x in xs] + [(XE, 40.0), (90.0, 40.0), (90.0, 0.0), (-90.0, 0.0), (-90.0, 40.0), (-XE, 40.0)])
            m = m ^ keep.translate((0, 0, -0.02))
            # 눕힌 둥근 막대는 층으로 자르면 꼭대기 층이 늘 좁아 보이므로, 얇은 곳은 막대를 가로질러(0.5 mm 마다) 그리고 가운데를 길이로 세워 잼. 구멍 둘레 살은 층으로 잼
            side = tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])
            cuts = [K.D.man_slice(side, float(x)) for x in np.arange(X_END + 0.25, D_X1, 0.5)] + [K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), float(y)) for y in (-3.0, 0.0, 3.0)]
            w = min([w] + [K.min_wall(q) or 99.0 for q in cuts if not q.is_empty])
            ta = max(K.D.thin_area(q.simplify(0.01), K.MIN_WALL) for q in cuts if not q.is_empty)
        while z < top:
            s = K.D.man_slice(m, z)
            if not s.is_empty:
                w = min(w, K.min_wall(s) or 99.0)
                if wheel and z < GW + 0.3:
                    s = s.intersection(circ(RG_ROOT - 0.1))           # 톱니 자체는 빼고(이끝 두께는 따로 잼)
                if "worm" not in p["file"]:
                    ta = max(ta, K.D.thin_area(s.simplify(0.01), K.MIN_WALL))
            z += 0.5
        out[p["label"].replace("웜 반쪽(", "").rstrip(")") if "worm" in p["file"] else p["label"].split("(")[0]] = (w, ta)
    out["휠을 가운데로 세워 자른 단면"] = (99.0, K.D.thin_area(Polygon(wheel_profile()), K.MIN_WALL))
    return out


def rim_force(mu):
    """손잡이를 10 N 으로 천천히 돌릴 때 휠 테두리가 밀 수 있는 힘(가장 나쁜 자리·방향)"""
    lo, hi = 0.0, 60.0
    for _ in range(12):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if need_hand(mu, m) <= HAND else (lo, m)
    return lo


# 오래 걸리는 셈을 따로 도는 파이썬 열셋에 나눠 맡김(셈 자체는 같음). 꼬치 굵기는 환경 변수로 그대로 넘어감
JOBS = (("motion",), ("tooth_report", "keep_report"), ("play_worst",), ("play_even",), ("play_odd",), ("slide_on",), ("lock_mu", "stress_rows"), ("anchor_pull",), ("pinch",), ("pinch_fat",), ("finger_scan",), ("nominal_overlaps",), ("walls",))


def run_jobs():
    """나눠 맡긴 셈의 결과를 같은 이름의 함수가 바로 돌려주게 함"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1"}
    procs = [subprocess.Popen([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env) for j in JOBS]
    raw = [q.communicate()[0] for q in procs]
    for j, q, b in zip(JOBS, procs, raw):
        if q.returncode:
            raise RuntimeError(f"셈이 멈춤: {j}")
        for k, v in pickle.loads(b).items():
            globals()[k] = lambda v=v: v


def check():
    run_jobs()
    rows = []
    add = lambda n, ok, t: rows.append(K.row(n, ok, t))   # noqa: E731
    st = statics()
    bs = [m.bounding_box() for a in range(0, 360, 30) for m in movers(a).values()] + [st["받침"].bounding_box()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    add("자리: 꼬치가 뒤판 구멍에, 모든 부품이 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_AN) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP and hi_y <= K.BOARD_Y[1],
        f"받침 꼬치 {'·'.join(H_AN)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm")
    cnt, gtip, starts, wtip = tooth_report()
    mo = motion()
    ok = mo is not None and cnt == NG and round(starts, 2) == 1 and abs(RW / RG - 0.17 / 0.9) < 1e-9 and abs(mo[0] + 360 / NG) < 0.02 and mo[1] < 0.03
    add("원본과 같은 움직임(입체로 잼): 웜 한 바퀴에 휠이 이 하나, 웜은 오른쪽에서 보아 시계 반대 방향, 휠은 앞에서 보아 시계 방향", ok,
        f"휠 이 {cnt}개, 웜 {starts:.2f}줄, 피치 반지름 {RW:.2f}·{RG:.2f}(원본과 같은 0.17 대 0.9), 목에서 나사산이 누운 각 {LEAD / DEG:.2f}도(원본 6.04). 웜을 45도씩 한 바퀴 돌리며 휠이 노는 범위의 가운데를 잰 값: 시계 방향 {-mo[0]:.2f}도(이 하나 {360 / NG:.2f}도, 50 대 1), 고른 돌기에서 벗어난 것 최대 {mo[1]:.3f}도")
    add("원본과 같이 이 약 10개가 한꺼번에 물림(실제 입체)", mo[4] >= 9, f"틈을 다 먹은 뒤 휠을 0.03도(테두리에서 0.03 mm)만 더 돌렸을 때 웜에 함께 닿는 이 {mo[4]}~{mo[5]}개(세 자세, 두 방향). 원본은 약 10개, 원통 웜인 31번은 2~3개")
    add("이 모양: 이끝 두께 0.8 mm 이상", gtip >= 0.8 and wtip >= 0.8, f"휠 {gtip:.2f}, 웜 {wtip:.2f} mm(실제 단면). 옆면 틈 한쪽 {CLR_T:g}, 이끝 틈 {TIP_CLR:g} mm")
    v, w = nominal_overlaps()
    add("실제 입체끼리 겹침 0(한 바퀴 20도마다, 모든 쌍)", v <= TOL_V, f"최대 {v:.4f} 세제곱 mm {w if v > 1e-6 else ''}")
    pv, pw, far, th = play_worst()
    pt_ = max(play_even(), play_odd())
    add("놀음: 굴대·기둥 틈과 축 방향 틈만큼 어느 쪽으로 밀리고 기울어도 안 겹치고, 가장 멀어져도 이가 물림", max(pv, pt_) <= TOL_V and far, f"틈 한쪽 {CLR:g} mm, 휠이 기우는 각 {th:.2f}도(여덟 방향). 겹침 최대 {pv:.4f} {pw if pv > 1e-6 else ''}. 웜과 휠이 {2 * CLR:g} mm 멀어진 자리에서도 양쪽 이가 닿음. 가장 가까워진 채 손잡이를 0.5도씩 한 바퀴 돌릴 때 겹침 최대 {pt_:.4f}")
    la = lash()
    add("헛도는 양을 입체로 재어 학생 글에 적음", abs(la - LASH_TXT) <= 5 and f"{LASH_TXT}도" in GUIDE["steps"][7], f"도는 쪽을 바꿀 때 손잡이 {la:.0f}도(휠이 노는 각 {mo[3]:.2f}도의 50배에 웜 축 방향 틈 {2 * AX:.2f} mm 몫을 더함)")
    kr = keep_report()
    add("손으로 당겨도 모양이 막음(입체를 조금씩 옮겨 처음 닿은 뒤 걸리는 부피 0.3 세제곱 mm 넘게)", all(b > 0.3 and d < 1.0 for d, b in kr.values()), "; ".join(f"{k} {d:.2f} mm 가서 {b:.1f}" for k, (d, b) in kr.items()))
    lk = lock_mu()
    lm, lat = min((float(x), k) for k, x in lk.items())
    wk = wheel_lock()
    add(f"손 힘이 치우치거나 비스듬해도 안 잠김: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(lm, wk[0]) >= LOCK_NEED and beam_check() < 1e-3,
        f"손잡이: 손가락 자리 셋(손잡이판 가까이·가운데·꼬치 끝)과 곧게·지름 쪽 15도·축 쪽 15도, 손잡이 여덟 자세의 최소 {lm:.2f}({lat[0]}, {lat[1]}). 휠: 이의 힘이 휠을 기둥에 누르고 기울여 생기는 마찰로 잠기는 값 {wk[0]:.3f}(이 다섯 자리, 두 방향). 받침 두 곳·턱·이·기둥의 마찰을 모두 같은 마찰로. 굴대 셈은 닫힌 식과 대조함")
    nd = {m: float(need_hand(m)) for m in (0.2, 0.3, 0.5, 0.77)}
    rf = {m: rim_force(m) for m in MUS}
    free = HAND * KNOB_R * NG / RG_TIP
    says = all(abs(rf[m] / HAND - x) < 0.12 for m, x in ((0.5, PUSH_TXT[1]), (0.2, PUSH_TXT[3]))) and round(free / HAND) == 16 and PUSH_TXT[0] in GUIDE["simplify"][2] and PUSH_TXT[2] in GUIDE["simplify"][2]
    add("손 10 뉴턴으로 넉넉히 돌아감(마찰 0.5 에서 1.5배 이상), 휠이 미는 힘을 글에 사실대로 적음", HAND / nd[0.5] >= 1.5 and says,
        "천천히 돌릴 때 손잡이에 드는 힘: " + ", ".join(f"마찰 {m:g} 에서 {f:.2f}" for m, f in nd.items()) + " 뉴턴(모든 부품을 속이 꽉 찬 무게로 봄). 손잡이를 10 뉴턴으로 돌릴 때 휠 테두리가 미는 힘(가장 나쁜 자리): " + ", ".join(f"마찰 {m:g} 에서 {f:.0f}" for m, f in rf.items()) + f" 뉴턴(이 하나가 힘을 다 받는다고 본 낮은 쪽 값, 마찰이 없으면 {free:.0f}). 나사산이 누운 각의 기울기가 {math.tan(LEAD):.2f} 라서 마찰이 그보다 크면 휠로는 웜이 안 돌아감")
    unb = (K.SKEWER_D ** 2 * math.pi / 4 * SK_KN * 0.7e-6 * KNOB_R * 1e-3) * (4 * math.pi) ** 2
    add("1초에 두 바퀴로 돌려도 됨", unb < 0.1, f"둥글고 치우침 없는 부품만 고르게 돌아 빨라지는 힘이 없음. 휠은 25초에 한 바퀴. 손잡이 꼬치가 바깥으로 당기는 힘 {unb:.3f} 뉴턴. 무게에 맡기는 부품 없음")
    sr = stress_rows()
    add(f"부러지지 않음(마찰 0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for s, l_ in sr.values()),
        f"휠을 손으로 {HOLD:g} 뉴턴까지 붙잡고 손잡이를 10 뉴턴으로 억지로 돌리며, 손 힘이 굴대를 옆으로도 미는 경우. 이 하나가 모든 힘을 받는다고 보고 다섯 자리·두 방향. 굴대는 약한 반쪽 하나가 혼자 굽힘·돌림을 다 받는다고 봄. 붙잡는 힘 최대 {max(x[2] for x in held().values()):.0f} 뉴턴. " + "; ".join(f"{k} {s:.1f}(한계 {l_:.1f})" for k, (s, l_) in sr.items()))
    ap = anchor_pull()
    add(f"받침 꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {x:.1f}" for k, x in ap.items()) + " 뉴턴. 손 힘은 26방향·12자세")
    fg, fw, fa = finger_scan()
    tipz = ZW + KNOB_R + ROD_R
    add(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치는 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 한 바퀴 내내 다른 것과 {FING_NEED:g} mm 이상", KNOB_R >= 18 and D_X1 - KNOB_X0 >= 8 and tipz <= TIP and QZ + ROD_R <= TIP and fg >= FING_NEED - 1e-3,
        f"축에서 {KNOB_R:g}, 물림 {D_X1 - KNOB_X0:.1f}, 꼬치가 뒤판에서 가장 멀 때 {tipz:.1f}, 가장 가까운 것 {fw} {fg:.1f} mm(5도마다)")
    (pc, (an, av)), (pw3, _) = pinch(), pinch_fat()
    add(f"손가락 끼임(공통 셈법, 둘레 점마다): 손가락(지름 16)이 들어갔다가 12 mm 로 눌리는 자리에서 {PINCH_LIM:.1f} 뉴턴 아래", all(x["F"] <= PINCH_LIM for q in (pc, pw3) for x in q.values()),
        "앞모습은 휠이 한 바퀴, 옆모습은 가로 " + "·".join(f"{x:.0f}" for x in SECTS) + " mm 자리에서 자른 실제 단면이 한 바퀴(720자세, 두 방향). 닫히는 자리: " + ("; ".join(f"{k[0]} {k[1]}~{k[2]} {x['F']:.1f} 뉴턴(벌어진 각 {x['ang']:.0f}도)" for k, x in pc.items()) or "없음")
        + f". 윤곽을 0.3 mm 부풀려도 가장 센 자리 {max([x['F'] for x in pw3.values()] or [0]):.1f} 뉴턴. 다른 몸이 먼저 덮어 뺀 자리 {an}곳(가장 큰 값 {av:.1f}). 웜 바깥과 뒤판 {ZW - R_MAX:.1f}, 바닥판 {YA - R_MAX - K.BASE_TOP:.1f}, 손잡이판과 뒤판 {ZW - D_R:.1f} mm(둥글어 늘 그대로), 웜 끝과 팔 {ARM[0] - XE:.1f}, 손잡이판과 팔 {D_X0 - ARM[1]:.1f} mm(늘 6 아래)")
    pt = assembly_path()
    wv, wk_ = max((x, k) for k, x in pt)
    sl, sla = slide_on()
    add("조립 순서대로 끼울 때 걸리는 데 없음", max(wv, sl) <= TOL_V / 10, ", ".join(k for k, _ in pt) + f": 겹침 최대 {wv:.4f} 세제곱 mm {wk_ if wv > 1e-6 else ''}. 웜을 다 끼운 뒤 휠을 앞에서 밀며 손잡이를 돌려 풀 때(0.5 mm 마다) 겹침 {sl:.4f}, 돌리는 각 {sla:.0f}도까지")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 자른 단면)", all(a >= K.MIN_WALL and t < 0.5 for a, t in wl.values()), "구멍 둘레 살과 2 mm 보다 얇은 곳의 넓이(눕혀 뽑는 웜 반쪽은 굴대를 가로지른 단면으로, 나사산은 빼고): " + ", ".join(f"{k} {a:.2f}·{t:.2f}" if a < 90 else f"{k} 구멍 없음·{t:.2f}" for k, (a, t) in wl.items()))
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
COL = {"받침": ("#fde3c4", "#b45309"), "휠": ("#93c5fd", "#1e40af"), "손잡이 쪽 반쪽": ("#fbbf24", "#92400e"), "맞은쪽 반쪽": ("#a7d8c8", "#0f766e")}
ORDER = [f"받침 꼬치 {i + 1}" for i in range(4)] + ["휠", "손잡이 쪽 반쪽", "맞은쪽 반쪽", "손잡이 꼬치", "오른 팔 꼬치", "왼 팔 꼬치", "기둥 꼬치"]


@lru_cache(None)
def views():
    """앞모습과 오른쪽에서 본 모습(가로 = 앞에서 뒤판으로)"""
    d = {k: m for k, m in all_solids(A_FIG).items() if k not in ("뒤판", "바닥판")}
    pj = lambda m: K.D.man_project(m).simplify(0.02)   # noqa: E731
    fr = {k: pj(m) for k, m in d.items()}
    fr["받침"] = unary_union([plate2d(), arm2d(1), arm2d(-1)])     # 판 가운데의 창까지 보이게
    fr["휠"] = fr["휠"].difference(circ(MARK[1] / 2, (XC, YW + MARK[0]), 32))
    sd = {k: pj(tf(m, [[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0]])) for k, m in d.items()}
    return fr, sd


@lru_cache(None)
def worm_lines():
    """앞에서 본 나사산 마루 줄(왼쪽, 오른쪽)"""
    out = []
    for k in range(-6, 6):
        pts = [thread_pt(RHO_TIP, 0, (2 * k + j / 24) * math.pi) for j in range(25)]
        pts = [(XC + x, YA + y) for x, y, z in pts if abs(x) < XE and math.hypot(y, z) <= R_MAX]
        if len(pts) > 3:
            out.append(pts)
    return out


def crest(f, ox=0.0, oy=0.0, keep_y=lambda y: True):
    for ln in worm_lines():
        for a, b in zip(ln, ln[1:]):
            if keep_y(a[1]) and keep_y(b[1]):
                f.line(a[0] + ox, a[1] + oy, b[0] + ox, b[1] + oy, "dim", extra=' stroke="#92400e" stroke-width="1.6"')


def draw_assembly():
    fr, sd = views()
    f = K.Fig(1220, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽 옆에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    f.path(fr["받침"], *COL["받침"], 0.9, 0.95)
    for k in ORDER:
        if k == "오른 팔 꼬치":
            for s in (1, -1):
                f.path(arm2d(s), "#fdba74", "#b45309", 0.8, 0.8)
        f.path(fr[k], *COL.get(k, SKC), 0.9, 0.97)
        if k == "휠":
            f.path(circ(R_RIM, (XC, YW)), "none", COL[k][1], 0.7)
            f.path(circ(PO_R, (XC, YW)), *COL["받침"], 0.8)
        if k == "맞은쪽 반쪽":
            crest(f)
    for h in H_AN:
        f.skewer_end(*K.hole(h), h, dy=6.5)
    f.arc_arrow(XC, YW, 30, 140, 40)
    f.label(-34, YW + 20, -66, 166, "웜휠(이 50개)", "end")
    f.label(0, YW + MARK[0], 62, 167, "표시 구멍", "start")
    f.label(8, YW, 74, 112, "기둥 꼬치", "start")
    f.label(-20, YA + 8, -66, 58, "웜 반쪽(손잡이 구멍 쪽)", "end")
    f.label(-20, YA - 9, -78, 32, "웜 반쪽(맞은쪽)", "end")
    f.label(-46, YA + 28, -66, 84, "왼쪽 팔", "end")
    f.label(46, YA + 28, 82, 92, "오른쪽 팔", "start")
    f.label(-KP_X, YA + 6, -66, 72, "팔 꼬치", "end")
    f.label(74, YA + KNOB_R, 82, 80, "손잡이", "start")
    f.label(58, YA - 14, 82, 40, "둥근 손잡이판", "start")
    f.text(820, 96, "오른쪽 옆에서 본 모습(왼쪽이 앞, 오른쪽이 뒤판)", "t", "start", px=True)
    f.at(1050, 640, 3.0)
    f.path(box(0, K.BOARD_Y[0], K.BOARD_T, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-64, 0, K.BOARD_T + 10, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for k in ["받침", "휠", "기둥 꼬치", "받침 꼬치 2", "받침 꼬치 4", "손잡이 쪽 반쪽", "맞은쪽 반쪽", "손잡이 꼬치", "오른 팔 꼬치"]:
        f.path(sd[k], *COL.get(k, SKC), 0.9, 0.9)
    f.label(-ZW, YW + 46, -68, 166, "웜휠", "end")
    f.label(-QZ, YW, -68, 124, "기둥 꼬치", "end")
    f.label(-ZW, YA + KNOB_R, -68, 80, "손잡이", "end")
    f.label(-ZW - 18, YA - 10, -68, 24, "손잡이판", "end")
    f.label(-KP_Z, YA + 21, -68, 96, "팔 꼬치", "end")
    f.arc_arrow(-ZW, YA, 28, 20, 80)
    K.notes(f, 680, ["● 손잡이를 오른쪽에서 보아 시계 반대 방향으로 한 바퀴 돌리면 휠이 시계 방향으로 이 하나만큼(7.2도) 돌아요. 50바퀴 돌리면 휠이 한 바퀴예요.",
                     f"● 웜의 잘록한 허리가 휠의 아래 둘레를 감싸서 이 {TEETH_TXT}개쯤이 한꺼번에 물려요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 860)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 4개와 치수(mm)", "h", "start", px=True)
    S = 2.3

    def put(sh, cx, cy, title, lines=(), inner=(), dim=True):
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
        return -(x0 + x1) / 2, -(y0 + y1) / 2
    b = base_asm()
    put(K.D.man_plan(b), 200, 230, "받침(위에서 본 모습)", [f"휠 기둥 지름 {2 * PO_R:g}(뿌리 {2 * PO_B:g}), 높이 {b.bounding_box()[5]:.0f}", f"기둥과 웜 구멍 사이 {CD:g}, 꼬치 구멍 넷"], [K.D.man_slice(b, z) for z in (15.0, 25.0)])
    w = wheel_make()
    put(K.D.man_plan(w), 590, 230, "웜휠(아래에서 본 모습)", [f"이 {NG}개, 바깥 지름 {2 * RG_TIP:.1f}", f"가운데 구멍 지름 {2 * H_IN:.1f}"], [K.D.man_slice(w, 1.0)])
    pr = Polygon([(z, r) for r, z in wheel_profile()])
    put(unary_union([pr, affinity.scale(pr, 1, -1, origin=(0, 0))]), 960, 230, "휠을 반으로 자른 모습(오른쪽이 앞)", [f"원판 두께 {WEB:g}, 이 폭 {GW:g}", f"높이 {G_Z1 - G_Z0:.0f}"])
    fr, _ = views()
    ox, oy = put(fr["손잡이 쪽 반쪽"], 230, 610, "웜 반쪽(손잡이 구멍 있는 쪽, 앞에서 본 모습)", [f"나사산 굵은 끝 지름 {2 * R_MAX:.0f}, 잘록한 곳 지름 {2 * (RW + ADD_W):.0f}(반쪽이라 높이는 절반)", f"굴대 지름 {2 * JR:g}, 손잡이판 지름 {2 * D_R:.0f}, 손잡이 구멍은 가운데에서 {KNOB_R:g}"])
    crest(g, ox, oy, keep_y=lambda y: y > YA + 0.5)
    ox, oy = put(fr["맞은쪽 반쪽"], 590, 610, "웜 반쪽(손잡이 구멍 없는 쪽)", ["손잡이 구멍만 없고 치수는 같음"])
    crest(g, ox, oy, keep_y=lambda y: y < YA - 0.5)
    flat = K.D.man_slice(half_print(1), 0.3)
    put(flat, 950, 610, "갈라진 면(바닥에 놓는 면)", [f"맞춤 꼬치 구멍 둘, 사이 {2 * DW_X:g}, 깊이 {DW_H:.1f}"])
    K.notes(g, 790, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리와 고무줄은 쓰지 않아요.", "뽑을 부품: 받침 1, 웜휠 1, 웜 반쪽 2(손잡이 구멍이 있는 것과 없는 것)"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    fr, _ = views()
    T, pg = GUIDE["steps"], list(H_AN)
    base = [fr["받침"], arm2d(1), arm2d(-1), circ(PO_R, (XC, YW))]
    wm, kp, kn = [fr["손잡이 쪽 반쪽"], fr["맞은쪽 반쪽"]], [fr["오른 팔 꼬치"], fr["왼 팔 꼬치"]], [fr["손잡이 꼬치"]]
    wh = [fr["휠"], circ(R_RIM, (XC, YW)), circ(PO_R, (XC, YW)), circ(MARK[1] / 2, (XC, YW + MARK[0]))]
    arms = [arm2d(1), arm2d(-1)]
    done = base + wh + wm + arms + kp + kn
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=pg),
        dict(cap=T[2], new=wm, old=base, sk_old=pg),
        dict(cap=T[3], new=kp, old=base + wm + arms, sk_old=pg, arrows=[(s * KP_X, 104, s * KP_X, 88) for s in (1, -1)]),
        dict(cap=T[4], new=kn, old=base + wm + arms + kp, sk_old=pg, arrows=[(108, YA + KNOB_R + 9, 86, YA + KNOB_R + 9)]),
        dict(cap=T[5], new=wh, old=base + wm + arms + kp + kn, sk_old=pg),
        dict(cap=T[6], new=[fr["기둥 꼬치"]], old=done, sk_old=pg, arrows=[(46, YW, 18, YW)]),
        dict(cap=T[7], old=done + [fr["기둥 꼬치"]], sk_old=pg, spin=[(XC, YW, 30, 140, 40)]),
    ]
    for q in steps[5:]:                                        # 휠에 가린 구멍 글자를 휠 위에 다시 씀
        q["text"] = [(K.X0 + K.PITCH * i, K.Y0 + K.PITCH * 14 + 8.5, K.COLS[i]) for i in range(7, 14)]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(A_FIG)
    pr = lambda n, m: dict(kind="print", file=f"202-{n}.stl", solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=28, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"])] + [sk(SK_AN, h, st[f"받침 꼬치 {i + 1}"]) for i, h in enumerate(H_AN)]),
        dict(text=T[2], add=[sk(SK_DW, "두 반쪽 사이", mv["맞춤 꼬치 1"]), sk(SK_DW, "", mv["맞춤 꼬치 2"]), pr("worm-plain", mv["맞은쪽 반쪽"]), pr("worm-knob", mv["손잡이 쪽 반쪽"])]),
        dict(text=T[3], add=[sk(SK_KEEP, "오른쪽 팔", st["오른 팔 꼬치"]), sk(SK_KEEP, "왼쪽 팔", st["왼 팔 꼬치"])]),
        dict(text=T[4], add=[sk(SK_KN, "손잡이판", mv["손잡이 꼬치"])]),
        dict(text=T[5], add=[pr("wheel", mv["휠"])]),
        dict(text=T[6], add=[sk(SK_X, "기둥", st["기둥 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps({k: globals()[k]() for k in sys.argv[2:]}))
