"""281 홈 캠 원판과 레버: 원판 앞면의 닫힌 홈이 핀을 양쪽에서 붙잡고 끌고 밀어, 위 받침에 건 레버가 흔들림(원본 models/m281.ts, 설계표 docs/mm507-sheets/281.md)
핵심 생각: 원판과 받침판의 앞면을 한 면으로 맞춰 레버가 평평한 데를 쓸고 지나가게 함(레버와 마주 닫히는 것이 없음). 손은 레버가 안 지나가는 왼쪽 테에서만 돌림.
핀은 레버의 창 가운데를 건너는 가는 조각에 달려 있어, 창으로 핀의 양옆과 홈 벽 사이의 틈이 보임. 홈 벽은 안으로 5도 기울어 핀이 늘 홈의 앞 모서리에 닿음(핀이 짧게 굽음)."""
import itertools
import math
import os
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402
import core as K  # noqa: E402

NO = 281
NAME = "홈 캠 원판과 레버"
MODEL = "m281"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k281.ts K281) ═════════════════
S = 56.0                                              # mm / 단위(다른 번호는 50)
R0, RA = 0.55 * S, 0.30 * S                           # 홈 가운데선: 원판 가운데에서 30.8 + 16.8 cos(원판 각)
LP, LB, BAR = 1.25 * S, 2.3 * S, 35.0                 # 받침에서 핀까지 70, 막대 길이 128.8, 팔과 막대 사이 각
PCO, PC = 1.41510 * S, 1.345 * S                      # 받침과 원판 가운데의 거리: 원본, 여기(핀이 홈을 미는 각을 줄이려고 3.9 mm 가까이)
B0 = -122.005                                         # 받침에서 원판 가운데를 보는 각(원본 그대로)
ORG = dict(swing=28.44, press=51.2)                   # 원본: 레버가 흔들리는 각, 핀이 홈 벽을 비스듬히 미는 가장 큰 각
C = (-40.0, 85.0)                                     # 원판 가운데
P = (C[0] - PC * math.cos(B0 * DEG), C[1] - PC * math.sin(B0 * DEG))      # 레버 받침

SKR, SKN = K.SKEWER_D / 2, K.SKEWER_REF / 2           # 꼬치, 부품 모양을 정할 때 쓰는 기준 꼬치

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
ZT, ZD0, ZF = 10.5, 10.9, 21.5                          # 받침판의 원판 자리 바닥, 원판 뒷면, 앞면(원판과 받침판이 한 면)
GRV, RGV = 3.6, 0.8                                   # 홈 깊이, 홈 바닥 구석의 둥글림(핀 끝보다 낮은 데서 끝남)
ZPAD, ZL = ZF + 0.5, ZF + 0.7                                 # 레버 받침 둘레의 돋은 면, 레버 뒷면
TB = 19.0                                             # 레버의 두께(팔과 막대의 앞면이 한 면이라 손끝이 걸릴 턱이 없음)
ZTIP = ZF - 2.8                                       # 핀의 뒤 끝
ZLK = 2.95                                            # 못 빗장(꼬치)의 높이
SZ0 = 0.4                                             # 못의 뒤 끝

# ═════════════════ 평면 치수 ═════════════════
RD, GW = 1.0 * S, 1.1                                 # 원판, 원판과 받침판의 옆 틈
GH, UND = 6.85 / 2, 5.0                               # 홈의 앞 모서리에서 잰 폭의 반, 홈 벽이 안으로 기운 각
PR = 2.8                                              # 핀 반지름(핀 조각의 두께의 반)
RJC, RHC, HHC = 6.9, 8.2, 1.3                         # 원판 못: 몸, 머리, 머리의 비스듬한 높이
RJP, RHP, HHP = 13.0, 17.0, 5.0                       # 레버 못
FC, FP = 4.0, 8.0                                     # 두 못의 머리 밑 안쪽 모서리의 둥글림
BRC, BRP = 1.0, 6.6                                   # 못 속의 구멍
RFP, NFP, ZFP = 9.8, 20, 13.7                          # 레버 못의 속 구멍은 높이 ZFP 부터 앞까지. 살 가운데에 둘러 낸 가는 구멍 20개(지름 1, 높이 ZFP 부터 앞까지): 구멍마다 벽이 생겨 살이 속까지 꽉 참
RHUB, RPAD = 22.5, 16.5                               # 레버의 받침 둘레, 그 밑에 받침판이 돋은 면(레버 밑에 6 mm 들어가 있음)
GJ, GB = 0.3, 0.12                                    # 못과 도는 구멍의 틈(한쪽), 못과 받침판 구멍의 틈
WX, WH = 7.0, 8.8                                     # 창: 핀에서 위아래로, 핀 가운데에서 옆으로
FRW, FRE, FR0 = 13.4, 15.8, 13.0                      # 창틀의 반폭, 핀에서 끝까지, 핀에서 위로 창틀이 시작하는 데
ARM = 9.0                                             # 팔의 반폭
BL0, BL1, BLH, GP_ = -24.0, 12.0, 12.6, 0.2            # 핀 조각: 핀에서 위 끝, 아래 끝, 앞뒤 두께, 자리와의 틈
BLC = 2.3                                             # 핀 조각 앞 모서리의 45도 깎음
OPEN = 45.0                                           # 왼쪽에서 원판의 테가 드러나는 각(위아래로)
RIN = RD + GW                                         # 드러난 쪽에서도 원판 밑을 다 받치는 바닥의 끝(손끝이 테 뒤로 못 들어감)
TK0, TK1 = LB + 3.0, LB + 10.0                        # 눈금의 안쪽 끝과 바깥 끝(받침에서)
H_B = ("C2", "C13", "E1", "E14", "G1", "H14", "M4", "M12", "O2", "P9", "S3", "T6")      # 받침 꼬치
SK_AN, SK_C, SK_P, SK_BACK = 16, 20, 35, -8.0
ZPH = 8.3                                             # 받침 꼬치 구멍의 깊이(그 위는 45도 지붕)


# ═════════════════ 움직임 ═════════════════
def rho(p):
    return R0 + RA * np.cos(np.asarray(p, float) * DEG)


def theta(p, off=0.0):
    """원판이 p 도일 때 팔의 각(도): 핀 가운데가 홈 가운데선에서 off mm(바깥이 +) 떨어진 줄 위에 있을 때"""
    if off == 0.0:
        r = rho(p)
        return B0 + np.degrees(np.arccos((PC * PC + LP * LP - r * r) / (2 * PC * LP)))
    q = _table(round(float(off), 4))
    return np.interp(np.asarray(p, float) % 360.0, q[0], q[1])


def pin_at(th):
    return P[0] + LP * np.cos(np.asarray(th) * DEG), P[1] + LP * np.sin(np.asarray(th) * DEG)


@lru_cache(None)
def center_line(n=1440):
    """홈 가운데선(원판 좌표) (n, 2) 와 바깥쪽 법선"""
    p = np.arange(n) * 360.0 / n
    x, y = pin_at(theta(p))
    x, y, c, s = x - C[0], y - C[1], np.cos(-p * DEG), np.sin(-p * DEG)
    g = np.stack([c * x - s * y, s * x + c * y], 1)
    t = np.roll(g, -1, 0) - np.roll(g, 1, 0)
    m = np.stack([-t[:, 1], t[:, 0]], 1) / np.linalg.norm(t, axis=1)[:, None]
    return g, m * np.sign((m * g).sum(1))[:, None]


@lru_cache(None)
def _table(off):
    """핀 가운데가 홈 가운데선에서 off 만큼 떨어진 줄을 따라갈 때 (원판 각, 팔의 각) 표"""
    g, m = center_line()
    q = g + off * m
    ps = np.arange(0.0, 360.01, 0.5)
    out = []
    for p in ps:
        c, s = math.cos(p * DEG), math.sin(p * DEG)
        w = np.stack([c * q[:, 0] - s * q[:, 1] + C[0], s * q[:, 0] + c * q[:, 1] + C[1]], 1)
        f = np.hypot(w[:, 0] - P[0], w[:, 1] - P[1]) - LP
        i = np.nonzero(f * np.roll(f, -1) <= 0)[0]
        a = f[i] / (f[i] - np.roll(f, -1)[i])
        z = w[i] + a[:, None] * (np.roll(w, -1, 0)[i] - w[i])
        t = np.degrees(np.arctan2(z[:, 1] - P[1], z[:, 0] - P[0]))
        out.append(t[np.argmin(np.abs(t - float(theta(p))))])
    return ps, np.array(out)


def contact(p):
    """원판이 p 도일 때: 핀 자리, 홈의 바깥쪽 법선(무대 좌표), 팔이 도는 쪽(핀의 빠르기의 방향, 팔의 각이 커지는 쪽), 원판 1도에 팔이 도는 각"""
    h = 0.05
    th = float(theta(p))
    c, s = math.cos(p * DEG), math.sin(p * DEG)
    g, m = center_line()
    f = (p % 360.0) * 4
    i, a = int(f) % 1440, f - int(f)
    n = m[i] * (1 - a) + m[(i + 1) % 1440] * a
    n = n / np.linalg.norm(n)
    v = np.array([-math.sin(th * DEG), math.cos(th * DEG)])
    return np.array(pin_at(th)), np.array([c * n[0] - s * n[1], s * n[0] + c * n[1]]), v, float(theta(p + h) - theta(p - h)) / (2 * h)


def press_angle(p):
    _, n, v, _ = contact(p)
    return math.degrees(math.acos(min(abs(float(n @ v)), 1.0)))


# ═════════════════ 도우미 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def circ(r, c=(0.0, 0.0), n=48):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=128, r1=None):
    return mf.Manifold.cylinder(z1 - z0, r, r if r1 is None else r1, n).translate((x, y, z0))


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def place(m, a, c):
    return m.rotate((0.0, 0.0, float(a))).translate((float(c[0]), float(c[1]), 0.0))


def tear(r):
    """옆으로 난 꼬치 구멍의 단면: 위(뽑을 때의 위쪽)가 45도 지붕"""
    t = r * math.sqrt(2)
    return unary_union([circ(r, n=24), Polygon([(-t / 2, t / 2), (0, t), (t / 2, t / 2)])])


def x_hole(z, x0, x1, r, y=0.0):
    """x 축을 따라 지나가는 구멍(가운데 높이 z, 위가 45도 지붕)"""
    return K.prism(tear(r), x0, x1).rotate((90.0, 0.0, 0.0)).rotate((0.0, 0.0, 90.0)).translate((0.0, y, z))


def x_sk(z, L, y=0.0):
    return mf.Manifold.cylinder(L, SKR, SKR, 32, True).rotate((0.0, 90.0, 0.0)).translate((0.0, y, z))


# ═════════════════ 원판 ═════════════════
def band(d):
    """홈: 가운데선에서 양쪽으로 d"""
    return LineString([tuple(q) for q in [*center_line()[0][::4], center_line()[0][0]]]).buffer(d, 24)


def loft(lv):
    """홈 가운데선에서 바깥으로 d 떨어진 고리들 [(d, 높이), ...](아래부터)을 잇는 덩어리"""
    g, m = center_line()
    g, m = g[::-4], m[::-4]                                                  # 가운데선은 시계 방향으로 돎: 뒤집어 반시계로
    n, k, t = len(g), len(lv) - 1, mf.triangulate([g + lv[0][0] * m])
    v = np.concatenate([np.c_[g + d * m, np.full(n, z)] for d, z in lv])
    i = np.arange(n)
    j = (i + 1) % n
    side = [q + n * a for a in range(k) for q in (np.c_[i, j, j + n], np.c_[i, j + n, i + n])]
    f = np.concatenate([t[:, ::-1], mf.triangulate([g + lv[-1][0] * m]) + n * k, *side])
    return mf.Manifold(mf.Mesh(vert_properties=v.astype(np.float32), tri_verts=f.astype(np.uint32)))


def groove_solid():
    """홈: 벽이 안으로 UND 도 기울어 뒤로 갈수록 넓고, 바닥 구석은 반지름 RGV 로 둥글림"""
    k, zb = math.tan(UND * DEG), ZF - GRV
    lv = [(zb + RGV * (1 - math.cos(q)), RGV * (1 - math.sin(q))) for q in np.linspace(0.0, math.pi / 2, 6)] + [(ZF + 0.02, 0.0)]      # (높이, 벽에서 안으로 남은 살)
    lv = [(GH + k * (ZF - z) - r, z) for z, r in lv]
    top = (lv[-1][0] - k, ZF + 1.02)
    return loft(lv) - loft([(-lv[0][0], zb - 1.0), *((-w, z) for w, z in lv), (-top[0], top[1])])


@lru_cache(None)
def disc_local():
    """원판 각 0 도의 자세(축이 원점)"""
    m = mf.Manifold.revolve(mf.CrossSection([[(0.0, ZD0), (RD - 0.6, ZD0), (RD, ZD0 + 0.6), (RD, ZF - 0.5), (RD - 0.5, ZF), (0.0, ZF)]]), 256)      # 두 모서리를 깎아 레버가 걸리지 않게
    m -= groove_solid()
    m -= stud_hole(RJC, RHC, HHC, ZF - 0.3, FC, ZD0 - 1.0)
    m -= K.prism(box(-3.0, RD - 5.7, 3.0, RD - 2.7), ZF - 0.8, ZF + 1.0)      # 색칠하는 돌림 표시(원본의 노란 띠 자리)
    return m


# ═════════════════ 핀 조각 ═════════════════
def pin_poly(r=PR):
    """핀의 단면(가로 = 팔 쪽, 세로 = 옆). 위쪽 반은 동그라미, 뽑을 때 바닥인 아래쪽 반은 그 동그라미에 드는 팔각"""
    a = [math.radians(q) for q in (180 + 22.5, 270 - 22.5, 270 + 22.5, 360 - 22.5)]
    return Polygon([(r * math.cos(t), r * math.sin(t)) for t in np.linspace(-math.pi / 8, math.pi + math.pi / 8, 49)] + [(r * math.cos(t), r * math.sin(t)) for t in a[1:3]])


PBORE, PTOP = 0.55, ZL + 3.0                          # 핀 한가운데를 따라 핀 끝에서 뿌리 너머(높이 PTOP)까지 난 가는 구멍(지름 1.1, 위는 45도 지붕): 둘레에 벽 4겹과 껍데기가 생겨 핀의 속이 거의 참. 구멍 둘레의 살은 어디나 2 mm 넘음
KX, KY = -16.0, 1.6                                   # 핀 조각의 긴 쪽 끝(핀에서 KX 부터)은 한쪽이 KY 만큼 좁고 레버의 자리도 그만큼 메워져 있어, 거꾸로 돌려서는 안 들어감
CWID, ZCOL = 3.0, ZF + 0.4                             # 핀의 뿌리 턱: 핀 양옆(팔 쪽)으로 나온 길이, 턱의 뒷면(원판 앞면에서 0.4 mm 앞)
FLAT = PR * math.cos(math.pi / 8)                     # 핀 조각의 바닥면(핀의 팔각 바닥과 같은 면)


def blade_sec(g=0.0, peak=False):
    """핀 조각의 단면(가로 = 옆, 세로 = 앞). g: 자리의 틈, peak: 자리의 지붕은 45도로 끝까지 모음"""
    lo, hi = -FLAT - g, PR + g
    c = (hi - lo) / 2 if peak else BLC
    top = BLH + g - BLC + c if peak else BLH
    return Polygon([(lo, 0.0), (hi, 0.0), (hi, BLH + (g if peak else 0.0) - BLC), (hi - c, top), (lo + c, top), (lo, BLH + (g if peak else 0.0) - BLC)])


def _along(sec, x0, x1):
    """단면(가로 = 옆 y, 세로 = 앞 z)을 팔 쪽(x)으로 늘임"""
    return K.prism(sec, x0, x1).rotate((90.0, 0.0, 0.0)).rotate((0.0, 0.0, 90.0))


@lru_cache(None)
def blade_local():
    """받침이 원점, 팔이 +x, 레버 뒷면이 ZL"""
    a, w, x0, x1, top = ZL - ZCOL, PR + CWID, LP + BL0, LP + BL1, ZL + BLH   # 턱의 두 끝은 45도로 깎아 홈의 모서리에 안 걸림
    m = K.prism(Polygon([(LP - w + a, ZCOL), (LP + w - a, ZCOL), (LP + w, ZL), (x1, ZL), (x1, top), (x0, top), (x0, ZL), (LP - w, ZL)]), -PR, FLAT).rotate((90.0, 0.0, 0.0))
    c = BLC + 1.0                                                            # 앞 모서리 둘의 45도 깎음
    m ^= _along(Polygon([(-FLAT - 1.0, -5.0), (PR + 1.0, -5.0), (PR + 1.0, BLH - c), (PR - c, BLH + 1.0), (c - FLAT, BLH + 1.0), (-FLAT - 1.0, BLH - c)]), x0 - 1.0, x1 + 1.0).translate((0.0, 0.0, ZL))
    m += K.prism(affinity.translate(pin_poly(), LP, 0.0), ZTIP, ZL + 0.05)
    m -= K.prism(box(x0 - 1.0, PR - KY, LP + KX, PR + 1.0), ZL - 0.5, 60.0)
    return m - K.prism(affinity.translate(tear(PBORE), LP, 0.0), 0.0, PTOP)


# ═════════════════ 레버 ═════════════════
def bar_half(s):
    """막대의 반폭: 받침에서 s mm"""
    return np.interp(s, (0.0, 30.0, 85.0, 118.0), (12.5, 10.5, 5.6, 4.0))


def arm_plan():
    q = unary_union([circ(RHUB), box(0.0, -ARM, LP, ARM), box(LP - FR0, -FRW, LP + FRE, FRW).buffer(-3, 16).buffer(3, 16)])
    return q


def bar_plan():
    s = np.linspace(0.0, 118.0, 30)
    w = bar_half(s)
    q = Polygon([*zip(s, w), (LB, 2.0), (LB, -2.0), *zip(s[::-1], -w[::-1])])
    return affinity.rotate(q, BAR, origin=(0, 0))


@lru_cache(None)
def lever_plan():
    """창을 뺀 겉 윤곽"""
    q = unary_union([arm_plan(), bar_plan()])
    f = q.buffer(9.0, 24).buffer(-9.0, 24)                                   # 오목한 모서리를 둥글림
    return f


def windows():
    return unary_union([box(LP - WX, a, LP + WX, b).buffer(-1.5, 8).buffer(1.5, 8) for a, b in ((PR, WH), (-WH, -FLAT))] + [box(LP - WX, -WH + 1.5, LP + WX, WH - 1.5)])


@lru_cache(None)
def lever_local():
    m = K.prism(lever_plan(), ZL, ZL + TB)
    m -= K.prism(windows(), ZL - 1.0, ZL + 40.0)
    q = _along(blade_sec(GP_, True), LP + BL0 - GP_, LP + BL1 + GP_).translate((0.0, 0.0, ZL)) + _along(box(-FLAT - GP_, -1.0, PR + GP_, 0.01), LP + BL0 - GP_, LP + BL1 + GP_).translate((0.0, 0.0, ZL))
    m -= q - K.prism(box(LP + BL0 - 5.0, PR - KY + GP_, LP + KX - GP_, PR + 5.0), ZL - 5.0, 60.0)
    z0 = ZL + 3.4                                                            # 막대 끝은 앞을 비스듬히 깎아 눈금 가까이에
    cut = K.prism(Polygon([(88.0, ZL + TB), (LB + 1.0, z0), (LB + 5.0, z0), (LB + 5.0, 60.0), (88.0, 60.0)]), -20.0, 20.0).rotate((90.0, 0.0, 0.0))
    m -= cut.rotate((0.0, 0.0, BAR))
    m -= stud_hole(RJP, RHP, HHP, ZL + TB - 0.3, FP, ZL - 1.0)
    return m


# ═════════════════ 못 둘 ═════════════════
def stud_prof(rj, rh, hh, top, z0, f):
    """못의 옆모습 [(반지름, 높이)]: 머리 밑의 안쪽 모서리를 반지름 f 로 둥글림(머리는 45도로 굵어짐)"""
    k = f * math.tan(math.pi / 8)
    arc = [(rj + f - f * math.cos(a), top - hh - k + f * math.sin(a)) for a in np.linspace(0.0, math.pi / 4, 7)]
    return [(rj, z0), *arc, (rh, top - hh + rh - rj), *([(rh, top)] if hh > rh - rj + 1e-6 else [])]


def neck_z(rj, zh, f):
    """머리 밑 둥글림이 시작하는 높이"""
    return zh - f * math.tan(math.pi / 8)


def stud_hole(rj, rh, hh, top, f, z0):
    """도는 부품에 내는 못 구멍: 못의 모양에서 둘레로 GJ 벌림(머리 밑도 못과 같은 비탈, 앞뒤로 0.3 벌어짐)"""
    r, zh = rj + GJ, top - hh
    pr = stud_prof(r, r + 9.0, 9.0, zh + 9.0, z0, f)
    return mf.Manifold.revolve(mf.CrossSection([[(0.0, z0), *pr, (0.0, zh + 9.0)]]), 192) ^ _cyl(rh + 0.35, z0 - 1.0, 60.0, n=192)


def _stud(rj, rh, hh, top, sk, br, f, zb=-1.0):
    pr = stud_prof(rj, rh, hh, top, SZ0 + 0.5, f)
    m = mf.Manifold.revolve(mf.CrossSection([[(0.0, SZ0), (rj - 0.5, SZ0), *pr, (0.0, top)]]), 192) - _cyl(br, zb, 60.0)
    for y in sk:
        m -= x_hole(ZLK, -40.0, 40.0, K.FIT_D / 2, y)
    return m


SKY = 7.0                                             # 레버 못의 두 빗장: 못 가운데에서 위아래로


@lru_cache(None)
def stud_c():
    return _stud(RJC, RHC, HHC, ZF - 0.3, (0.0,), BRC, FC)


@lru_cache(None)
def stud_p():
    m = _stud(RJP, RHP, HHP, ZL + TB - 0.3, (-SKY, SKY), BRP, FP, ZFP)
    return m - mf.Manifold.batch_boolean([_cyl(0.5, ZFP, 60.0, *pol(RFP, 360.0 * (i + 0.5) / NFP), n=16) for i in range(NFP)], mf.OpType.Add)


# ═════════════════ 받침판 ═════════════════
def sweep(n=40):
    ts = np.linspace(float(theta(180.0)) - 1.6, float(theta(0.0)) + 1.6, n)
    return unary_union([put(lever_plan(), t, P) for t in ts])


@lru_cache(None)
def base_plan():
    a0, a1 = float(theta(180.0)) + BAR - 4.0, float(theta(0.0)) + BAR + 4.0
    tick = Polygon([P, *[pol(TK1 + 3.0, a, P) for a in np.linspace(a0, a1, 40)]])
    q = unary_union([sweep().buffer(3.0, 16), tick, circ(RD + GW + 4.5, C, 96), circ(RHUB + 1.5, P), *(circ(6.5, K.hole(h)) for h in H_B)])
    q = q.intersection(box(-300.0, -300.0, 300.0, K.BOARD_Y[1] - 0.3))        # 위 끝은 뒤판 안에서 곧게 자름(레버의 받침 둘레보다 1.3 mm 위)
    q = q.buffer(14.0, 24).buffer(-14.0, 24)
    return q.difference(notch(RIN)).buffer(-2.0, 16).buffer(4.0, 16).buffer(-2.0, 16)


def notch(r):
    """왼쪽에서 원판의 테가 드러나는 자리(부채꼴). 원판 가운데에서 r 까지는 뺌"""
    return Polygon([C, pol(130, 180 - OPEN, C), pol(150, 180, C), pol(130, 180 + OPEN, C)]).difference(circ(r, C, 96))


def tick_deg():
    """눈금의 각(막대 쪽, 무대에서 잰 도): 왼쪽 끝부터 5도마다"""
    a = float(theta(180.0)) + BAR
    return [a + 5.0 * i for i in range(7)]


def ticks():
    out = []
    for i, a in enumerate(tick_deg()):
        out.append(LineString([pol(TK0, a, P), pol(TK1 + (0.0 if i % 2 == 0 else -2.5), a, P)]).buffer(0.6, 8))
    return unary_union(out)


@lru_cache(None)
def base_asm():
    q = base_plan()
    m = K.prism(q, 0.0, ZF) + _cyl(RPAD, ZF - 0.05, ZPAD, *P, n=192)
    m -= _cyl(RD + GW, ZT, 40.0, *C, n=256) + _cyl(RD + GW, ZF - 0.5, ZF + 0.5, *C, n=256, r1=RD + GW + 1.0)
    m -= K.prism(notch(20.0).buffer(-1.0).buffer(1.0), ZT, 40.0)              # 드러난 쪽에는 둘레 벽이 없음
    m -= K.prism(ticks(), ZF - 0.8, 40.0)
    m -= _cyl(RJC + GB, -1.0, 40.0, *C) + _cyl(RJP + GB, -1.0, 40.0, *P, n=192)
    m -= x_hole(ZLK, -SK_C / 2 - 1.0, SK_C * 1.5 + 2.0, SKN + 0.25).translate((*C, 0.0)) + K.prism(box(-SK_C / 2 - 1.0, -SKN - 0.25, SK_C * 1.5 + 2.0, SKN + 0.25), -1.0, ZLK).translate((*C, 0.0))
    x0 = -SK_P / 2 - 1.5                                                     # 레버 못 빗장의 홈: 오른쪽 가장자리로 트여 꼬치를 거기서 밀어 넣음
    for y in (-SKY, SKY):
        m -= x_hole(ZLK, x0, 80.0, SKN + 0.25, y).translate((*P, 0.0)) + K.prism(box(x0, y - SKN - 0.25, 80.0, y + SKN + 0.25), -1.0, ZLK).translate((*P, 0.0))
    for h in H_B:
        r = K.FIT_D / 2
        m -= _cyl(r, -1.0, ZPH + 0.001, *K.hole(h), n=64) + _cyl(r, ZPH, ZPH + r - 0.05, *K.hole(h), n=64, r1=0.05)
    return m


# ═════════════════ 뽑는 자세 ═════════════════
def base_make():
    return _flat(base_asm())


def disc_make():
    return _flat(disc_local())


def lever_make():
    return _flat(lever_local())


def blade_make():
    """핀의 평평한 옆면을 바닥에 눕힘"""
    return _flat(blade_local().rotate((90.0, 0.0, 0.0)))


def stud_c_make():
    return _flat(stud_c())


def stud_p_make():
    return _flat(stud_p())


# ═════════════════ 조립한 모습 ═════════════════
def _peg(h, L):
    return _cyl(SKR, SK_BACK, SK_BACK + L, *K.hole(h), n=32)


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "원판 못": stud_c().translate((*C, 0.0)), "레버 못": stud_p().translate((*P, 0.0)), "원판 못 빗장": x_sk(ZLK, SK_C).translate((*C, 0.0))}
    d.update({f"레버 못 {nm} 빗장": x_sk(ZLK, SK_P, y).translate((*P, 0.0)) for nm, y in (("위", SKY), ("아래", -SKY))})
    d.update({f"받침 꼬치 {h}": _peg(h, SK_AN) for h in H_B})
    return d


@lru_cache(None)
def board_solid():
    q = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, h, 12) for h in K.all_holes()]))
    return K.prism(q, -K.BOARD_T, 0.0)


def movers(s, dz=0.0):
    """s: 원판 각, 또는 (원판 각, 핀이 홈 가운데선에서 벗어난 양)"""
    p, off = s if isinstance(s, tuple) else (s, 0.0)
    t = float(theta(p, off))
    return {"원판": place(disc_local(), p, C), "레버": place(lever_local(), t, P).translate((0, 0, dz)), "핀 조각": place(blade_local(), t, P).translate((0, 0, dz))}


# ═════════════════ 손가락 끼임 ═════════════════
CLR = GH - PR                                         # 핀이 홈 가운데에 있을 때 한쪽 틈
TIP = (LB * math.cos(BAR * DEG), LB * math.sin(BAR * DEG))


def nip_bodies(e=0.0):
    """안 보는 몸 둘(hidden 이 확인): 원판 못은 앞 끝이 원판 앞면보다 낮고, 돋은 면은 레버 밑 깊이 있어 손끝이 못 닿음"""
    fat = lambda g: g.buffer(e, 16) if e else g                             # noqa: E731
    lev = lever_plan().difference(windows())
    return {
        "뒤판": ("fix", box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), 0.0),
        "바닥판": ("fix", box(-115.0, -10.0, 115.0, K.BASE_TOP), 60.0),
        "받침판": ("fix", unary_union([fat(base_plan().difference(circ(RD + GW, C, 96))), circ(RD - 1.0, C, 96)]), ZF),
        "레버 못": ("fix", fat(circ(RHP, P)), ZL + TB - 0.3),
        "원판": ("W", fat(circ(RD, n=96).difference(band(GH))), ZF),
        "핀": ("R", fat(affinity.translate(pin_poly(), LP, 0.0)), ZL),
        "핀 조각": ("R", fat(box(LP + BL0, -FLAT, LP + BL1, PR)), ZL + BLH),
        "레버": ("R", fat(lev), ZL + TB),
    }


def hidden():
    """끼임 셈에서 뺀 두 몸에 손끝이 못 닿는 근거: 원판 못의 앞 끝이 원판 앞면보다 낮은 양, 레버와 받침판 사이 틈에 가는 손끝(지름 7.5)이 들어가는 깊이, 돋은 면이 레버 가장자리에서 들어간 거리"""
    w = ZL - ZF + 0.3
    return 0.3, 3.75 - math.sqrt(3.75 ** 2 - (w / 2) ** 2), RHUB - RPAD


def wall_off(e, side):
    """핀이 안쪽 벽(side 빼기 1)이나 바깥 벽(1)에 닿을 때 홈 가운데선에서 벗어난 양. 윤곽이 한쪽으로 e 통통하면 틈이 두 번 줄어듦"""
    return side * (CLR - 2 * e)


@lru_cache(None)
def nip():
    way = lambda sd: lambda t, e: {"W": (t, C), "R": (float(theta(t, wall_off(e, sd))), P)}      # noqa: E731
    hands = [("W", (RD, 0.0)), ("R", TIP)]
    paths = [X.Path("테를 돌림(핀이 안쪽 벽에)", way(-1), 0.0, 360.0, "loop", hand=hands, mates=[("원판", "핀")]),
             X.Path("막대 끝을 막으며 돌림(핀이 바깥 벽에)", way(1), 0.0, 360.0, "loop", hand=hands, mates=[("원판", "핀")])]
    hub = GJ + GB
    return X.Pinch(nip_bodies, paths, plays={"W": [(0.0, hub, 0.0), (0.0, -hub, 0.0), (0.0, 0.0, hub), (0.0, 0.0, -hub)], "R": [(0.0, hub, 0.0), (0.0, -hub, 0.0), (0.6, 0.0, hub), (-0.6, 0.0, -hub)]})


# ═════════════════ 무게, 손 힘과 잠김 ═════════════════
RHO_PLA, GRAV = 1.24e-6, 9.81


@lru_cache(None)
def mass_of(name):
    """(무게 kg, 무게중심 x, y, z). 속까지 찬 것으로"""
    m = {"원판": [disc_local()], "레버": [lever_local(), blade_local()]}[name]
    v = np.array([q.volume() for q in m])
    c = np.array([K.to_mesh(q).center_mass for q in m])
    return float(v.sum() * RHO_PLA), *(v @ c / v.sum()).tolist()


ZC_ = ZF - 0.3                                        # 핀이 홈 벽의 앞 모서리에 닿는 높이
RINGN = 24


def _ring(r, z, nz, gap, keep=lambda a: True):
    """둥근 닿음 자리들. nz: 앞뒤 법선(0 이면 둘레로만, 0 이 아니면 비스듬한 면이나 평평한 면)"""
    out = []
    for i in range(RINGN):
        a = 360.0 * i / RINGN
        if keep(a):
            c, s = math.cos(a * DEG), math.sin(a * DEG)
            n = (c, s, 0.0) if nz == 0 else (0.0, 0.0, 1.0) if nz > 0 else (c, s, -1.0)
            out.append(((r * c, r * s, z), n, gap))
    return out


def lever_contacts(p, d, e=0.0):
    """레버가 레버 못과 받침판의 돋은 면에 닿는 자리. d: 도는 쪽(1 이면 팔의 각이 커짐). e: 구멍이 둘레로 큰 양(머리 밑의 비탈도 같이 벌어짐)"""
    zh = neck_z(RJP, ZL + TB - 0.3 - HHP, FP)
    pts = [*_ring(RJP + GJ + e, ZL, 0, GJ + e), *_ring(RJP + GJ + e, zh, 0, GJ + e), *_ring(RHP, ZL + TB - 0.3, -1, (GJ + e) / math.sqrt(2)), *_ring(RPAD, ZL, 1, 0.2), *_ring(RJP + 1.0, ZL, 1, 0.2)]
    t = (float(theta(p)) + BAR) * DEG
    u = np.array([math.cos(t), math.sin(t), 0.0])
    tip = (*(LB * u[:2]), ZL + 1.3)
    f = -d * np.array([-u[1], u[0], 0.0])
    return X.Contacts(pts, load=(f, tip), turn=(0.0, 0.0, float(d))), (f, np.array(tip))


def disc_contacts(d, e=0.0):
    """원판이 원판 못과 받침판 바닥에 닿는 자리"""
    zh = neck_z(RJC, ZF - 0.3 - HHC, FC)
    pts = [*_ring(RJC + GJ + e, ZD0, 0, GJ + e), *_ring(RJC + GJ + e, zh, 0, GJ + e), *_ring(RHC, ZF - 0.3, -1, (GJ + e) / math.sqrt(2)), *_ring(30.0, ZD0, 1, 0.4), *_ring(RD - 0.6, ZD0, 1, 0.4)]
    return X.Contacts(pts, load=((0.0, float(d), 0.0), (-RD, 0.0, ZD0 + 3.0)), turn=(0.0, 0.0, float(d)))


def pin_push(p, w, mu, e=0.0):
    """원판이 w 쪽(1 이면 반시계)으로 돌 때 홈 벽이 핀을 미는 힘(1 N 의 누름마다, 마찰 포함), 닿는 자리(무대 좌표), 레버가 도는 쪽"""
    q, n, v, k = contact(p)
    d = 1.0 if k * w > 0 else -1.0
    n = n * (1.0 if float(n @ v) * d > 0 else -1.0)
    at = q - n * PR
    r = at - np.array(C)
    vd = w * np.array([-r[1], r[0]])
    ra = at - np.array(P)
    vl = k * w * np.array([-ra[1], ra[0]])
    t = np.array([-n[1], n[0]])
    f = -float(np.sign((vl - vd) @ t)) * t                                   # 핀이 홈 벽 위를 미끄러지는 데 맞서는 마찰
    return np.array([*(n + mu * f), 0.0]), np.array([*at, ZC_]), d


HAND_A = (150.0, 180.0, 210.0)                        # 손이 테를 미는 자리(드러난 왼쪽의 가운데와 위아래 30도)


def moves(A, mu, push, loads):
    """(자리, 1 N 의 쪽)으로 밀어 짐을 이길 수 있나: 6, 60, 600 N 가운데 하나로라도 이기면 참(셋 다 못 이기면 잠긴 것으로 봄: 더 까다로운 쪽)"""
    return any(A.spare(mu, [*loads, (h * np.asarray(push[1]), push[0])]) >= 0 for h in (60.0, 6.0, 600.0))


def drive(p, w, mu, e=0.0, load=1.0, tilt=15.0, few=False, lock=False):
    """원판이 p 도이고 w 쪽으로 돌 때: (핀을 미는 힘 N, 테를 미는 손 힘 N, 어느 경우). 막대 끝에 load N. 잠기면 inf. lock: 잠기는지만 봄(손 힘은 0 이나 inf)"""
    F, at, d = pin_push(p, w, mu)
    L, ld = lever_contacts(p, d, e)
    ml, x, y, z = mass_of("레버")
    t = float(theta(p)) * DEG
    wt = ((0.0, -ml * GRAV, 0.0), (x * math.cos(t) - y * math.sin(t), x * math.sin(t) + y * math.cos(t), z))
    N = max(L.need(mu, {"핀": (at - np.array([*P, 0.0]), F)}, [(load * ld[0], ld[1]), g])["핀"] for g in (wt, ((0.0, 0.0, 0.0), (0.0, 0.0, 0.0))))
    if not math.isfinite(N):
        return N, math.inf, "레버"
    D = disc_contacts(w, e)
    best = (0.0, "")
    for a in HAND_A:
        c, s = math.cos(a * DEG), math.sin(a * DEG)
        h = X.pushes((RD * c, RD * s, (ZD0 + ZF) / 2), (RD * c, RD * s, ZF - 0.5), (-w * s, w * c, 0.0), n=4, tilt=tilt)
        if few:
            h = {k: v for k, v in h.items() if "끝" in k}
        ld2 = [(-N * F, at - np.array([*C, 0.0])), ((0.0, -mass_of("원판")[0] * GRAV, 0.0), (0.0, 0.0, 13.0))]
        q = {k: 0.0 if moves(D, mu, v, ld2) else math.inf for k, v in h.items()} if lock else D.need(mu, h, ld2)      # noqa: B023
        k = max(q, key=q.get)
        best = max(best, (q[k], f"테의 {a:.0f}도 자리 {k}"))
    return N, best[0], best[1]


def need_part(i, of, mu=0.5, step=15, few=False):
    """손 힘: 한 바퀴를 step 도마다 두 쪽으로 돌릴 때 가장 큰 값 (손 힘, 핀 힘, 자세, 도는 쪽, 경우). 구멍은 둘레로 0.3 mm 큰 것으로"""
    return max(((lambda r: (r[1], r[0], p, w, r[2]))(drive(p, w, mu, 0.3, few=few)) for p in range(0, 360, step)[i::of] for w in (1, -1)), key=lambda q: q[0])


LOCK_P = (20, 110, 155, 222, 290)


def lock_part(i, of):
    """원판의 테를 밀어 막대 끝의 1 N 을 이기는 일이 잠기기 시작하는 마찰: 가장 작은 (값, 자세, 도는 쪽). 손끝은 세 자리에서 15도 비스듬히까지"""
    q = [(p, w, e) for p in LOCK_P for w in (1, -1) for e in (0.3,)][i::of]
    return min((X.first_lock(lambda m: math.isfinite(drive(p, w, m, e, few=True, lock=True)[1]), top=1.6, step=0.2), p, w) for p, w, e in q)      # noqa: B023


def rim_lock():
    """원판만: 손끝으로 테를 밀 때 잠기기 시작하는 마찰의 가장 작은 값"""
    out = []
    for w in (1, -1):
        for e in (0.0, 0.3):
            D = disc_contacts(w, e)
            for a in HAND_A:
                c, s = math.cos(a * DEG), math.sin(a * DEG)
                out += D.lock(X.pushes((RD * c, RD * s, (ZD0 + ZF) / 2), (RD * c, RD * s, ZF - 0.5), (-w * s, w * c, 0.0), n=4), step=0.2).values()
    return min(out)


def lever_lock(step=5):
    """레버 쪽만: 홈이 핀을 밀어 막대 끝의 1 N 을 이기는 일이 잠기기 시작하는 마찰 (값, 자세, 도는 쪽). 원판까지 함께 보는 것은 lock_part"""
    out = []
    for p in range(0, 360, step):
        for w in (1, -1):
            def ok(m):
                F, at, d = pin_push(p, w, m)                                 # noqa: B023
                L, ld = lever_contacts(p, d, 0.3)                            # noqa: B023
                return moves(L, m, (at - np.array([*P, 0.0]), F), [ld])
            out.append((X.first_lock(ok, top=2.0, step=0.2), p, w))
    return min(out)


# ═════════════════ 응력 ═════════════════
PMAX = max(press_angle(p) for p in range(0, 360, 1))
F_TIP = X.HOLD * LB / LP                              # 막대 끝을 50 N 으로 밀 때(원판은 다른 데서 붙잡힘) 핀이 옆으로 받는 힘
F_PIN = F_TIP / math.cos(PMAX * DEG)                  # 그때 홈 벽이 핀을 미는 힘(가장 비스듬한 자세)


def pin_thick(core=X.SOFT, h=0.1):
    """핀을 옆에서 본 자리(가로 = 힘의 쪽, 세로 = 앞뒤)마다 팔 쪽으로 잰 두께. 실제 입체를 뽑는 층마다 잘라, 핀과 뿌리 턱(턱의 뒷면에서 1.6 mm 까지)에서 벽 4겹도 1.2 mm 껍데기도 안 닿는 속은 core 배로 셈.
    턱에서부터는 힘이 45도로 퍼지는 데까지만. 돌려줌 (자리의 함수, 핀에 남는 무른 속의 넓이 mm2)"""
    m, k = blade_local().rotate((90.0, 0.0, 0.0)), int(round(X.SKIN / h))    # 세로가 앞뒤의 반대, 높이가 옆
    x, ys, zs = (np.arange(a, b, h) + h / 2 for a, b in ((-16.0, 16.0), (-FLAT, PR), (ZTIP, ZL + BLH)))
    p = shapely.points(*np.meshgrid(x + LP, zs, indexing="ij"))
    gs = [affinity.scale(K.D.man_slice(m, float(y)), 1.0, -1.0, origin=(0, 0)).buffer(0) for y in ys]
    full = np.array([shapely.contains(g, p) for g in gs])
    pad = np.pad(full, ((k, k), (0, 0), (0, 0)))
    soft = np.array([shapely.contains(g.buffer(-X.WALL), p) for g in gs]) & np.all([pad[i:i + len(ys)] for i in range(2 * k + 1)], 0) & (zs < ZCOL + X.WALL)
    cone = np.abs(x)[None, :, None] <= np.sqrt(np.maximum(PR * PR - ys * ys, 0.02))[:, None, None] + np.maximum(zs - ZCOL, 0.0)
    T, neck = ((full - (1.0 - core) * soft) * cone).sum(1) * h, (zs > ZC_) & (zs < ZCOL)

    def th(u, z):
        u, z = np.broadcast_arrays(np.asarray(u, float), np.asarray(z, float))
        a, b = np.clip((u - ys[0]) / h, 0, len(ys) - 1.001), np.clip((z - zs[0]) / h, 0, len(zs) - 1.001)
        i, j = a.astype(int), b.astype(int)
        f, g = a - i, b - j
        return np.maximum((T[i, j] * (1 - g) + T[i, j + 1] * g) * (1 - f) + (T[i + 1, j] * (1 - g) + T[i + 1, j + 1] * g) * f, 0.1)
    return th, float((soft & cone)[:, :, neck].sum() * h * h / neck.sum())


def pin_fe():
    """핀의 뿌리: 핀을 옆에서 본 평면(가로 = 힘의 쪽, 세로 = 앞뒤). 홈의 앞 모서리 높이에서 F_PIN(핀의 폭에 퍼짐). 속이 무른 몫은 두께(pin_thick)에 들어 있음"""
    k = 1.0 / 20.0                                                           # 두께와 힘을 함께 줄이면 응력은 그대로이고, 셈이 두께 전체를 껍데기로 봄
    t = pin_thick()[0]
    return X.plane_fe(box(-FLAT, ZTIP, PR, ZL + BLH), [("edge", ((PR - FLAT) / 2, ZC_), (k * F_PIN, 0.0), 1.0)], [(box(-9, ZL + BLH - 1.5, 9, ZL + BLH + 1), True, True)], lambda u, z: k * t(u, z))


def blade_twist():
    """창을 건너는 핀 조각이 핀의 옆에서 받는 굽힘과 비틀림을 함께: 핀이 조각의 앞뒤 가운데보다 뒤에서 밀려 조각이 비틀림(벽만 셈)"""
    b, t = PR + FLAT, X.SKIN
    s = F_PIN / 2 * (WX + 1.0 - PR) / X.slab(BLH, b)
    q = F_PIN / 2 * (ZL + BLH / 2 - ZC_) / (2 * (b - t) * (BLH - X.WALL) * t)
    return math.sqrt(s * s + 3 * q * q)


def blade_fe():
    """핀 조각: 창을 건너는 데를 앞에서 본 평면. 가운데를 F_PIN 으로 밀고 두 끝은 창틀 모서리에 얹힘(끝이 물리는 몫은 안 셈)"""
    g = box(BL0, -FLAT, BL1, PR)
    th = lambda x, y: BLH - np.maximum(BLC - np.minimum(PR - y, y + FLAT), 0.0)      # noqa: E731
    out = []
    for c in (1.0, -1.0):
        y = PR if c > 0 else -FLAT
        out.append(X.plane_fe(g, [("edge", (0.0, 0.0), (0.0, c * F_PIN), 2.5), ("edge", (WX + 1.0, y), (0.0, -c * F_PIN / 2), 1.0), ("edge", (-WX - 1.0, y), (0.0, -c * F_PIN / 2), 1.0)], [], th))
    return max(out, key=lambda q: (not q["ok"], q["s"]))


def lever_thick(x, y):
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    p = shapely.points(x, y)
    s = x * math.cos(BAR * DEG) + y * math.sin(BAR * DEG)
    t = np.where(np.abs(-x * math.sin(BAR * DEG) + y * math.cos(BAR * DEG)) < 14.0, np.interp(s, (88.0, LB + 1.0), (TB, 3.4)), TB)
    pk = box(LP + BL0 - GP_, -FLAT - GP_, LP + BL1 + GP_, PR + GP_)
    return np.where(shapely.contains(pk, p), np.minimum(t, TB - BLH - GP_), t)


def lever_fe(c):
    """레버를 앞에서 본 평면: 막대 끝을 50 N 으로 옆으로(c = 1, 빼기 1) 밀고 핀과 받침이 버팀"""
    g = lever_plan().difference(windows()).difference(circ(RJP + GJ))
    u, tp = np.array([-math.sin(BAR * DEG), math.cos(BAR * DEG)]) * X.HOLD * c, np.array(TIP) * 0.98
    y = (-FLAT - 1.5) if c < 0 else PR + 1.5                                 # 핀 조각이 창틀의 볼을 미는 자리
    fx = F_TIP * math.tan(PMAX * DEG)
    f = np.array([fx, -(float(tp[0] * u[1] - tp[1] * u[0]) - y * fx) / LP])
    ld = [("edge", tuple(tp), tuple(u), 3.0), ("edge", (LP + WX + 2.5, y), tuple(f / 2), 2.0), ("edge", (LP - WX - 2.5, y), tuple(f / 2), 2.0), ("bore", (0.0, 0.0), tuple(-u - f), RJP + GJ)]
    return X.plane_fe(g, ld, [], lever_thick)


def stud_loads():
    """못이 받는 (당김 N, 굽힘 N mm): 레버의 막대 끝이나 창틀 끝을, 또는 원판의 테를 50 N 으로 앞으로 당길 때. 반대쪽 가장자리를 디디고 못 머리에 걸림"""
    p = [(X.HOLD * (LB + RPAD) / (RPAD + r), r) for r in (RJP + GJ, RHP)]
    c = [(X.HOLD * 2 * RD / (RD + r), r) for r in (RJC + GJ, RHC)]
    return {k: (max(h for h, _ in q), max(h * r for h, r in q)) for k, q in (("레버 못", p), ("원판 못", c))}


def stud_fe(k):
    rj, rh, hh, top, br, f, fill = (RJP, RHP, HHP, ZL + TB - 0.3, BRP, FP, [(BRP + X.WALL, RJP - X.WALL, ZFP, 99.0)]) if k == "레버 못" else (RJC, RHC, HHC, ZF - 0.3, BRC, FC, [])
    zb = ZF if k == "레버 못" else ZT
    H, M = stud_loads()[k]
    M = max(M, F_PIN * ((ZD0 + top - hh) / 2 - ZT)) if k == "원판 못" else M
    r = X.post_fe(stud_prof(rj, rh, hh, top, zb, f), [(-1.0, br), (99.0, br)], zb, 0.0, lambda z: M + 0.0 * z, {"못": (zb + 1.5, top - 0.4 * hh)}, pull=H, r_out=rj + 12.0, arm=100.0, zone=fill, h=0.5 if k == "레버 못" else 0.4)
    return r["못"]


KT_GRV = 2.3                                          # 홈 바닥 구석(둥글림 0.8)의 응력이 바닥 살의 고른 굽힘의 몇 배인가: 홈 단면의 평면 유한 요소에서 칸 0.24, 0.12, 0.06 mm 일 때 1.68, 2.20, 2.27


def _arc(r, a, w, c=(0.0, 0.0)):
    return LineString([pol(r, q, c) for q in np.linspace(a - w, a + w, 24)])


def disc_fe():
    """원판의 테를 앞으로 당길 때 원판 자체의 굽힘(판 유한 요소): 홈 밑은 얇은 두께로, 당기는 쪽의 못 머리 반과 맞은편 테가 막음. 홈 바닥 구석의 모임 KT_GRV 를 온 판에 곱함"""
    th = [(None, ZF - ZD0), (band(GH + math.tan(UND * DEG) * GRV).simplify(0.01), ZF - ZD0 - GRV)]
    fe = lambda a, lv: XP.plate_fe(circ(RD), [circ(RJC + GJ, n=24)], th, [("받침", _arc((RJC + RHC) / 2, a, 80)), ("받침", _arc(RD - 1.0, a + 180, 12))], [(pol(RD - 2.6, a), X.HOLD, 5.0)], levels=lv)      # noqa: E731
    rs = {a: fe(a, XP.LEVELS) for a in range(0, 360, 45)}
    rs = {a: q if q["conv"] else fe(a, (0.7, 0.5, 0.35, 0.25)) for a, q in rs.items()}      # 값이 안 멈춘 자리는 칸을 더 줄여 다시
    a = max(rs, key=lambda q: rs[q]["s"])
    s = KT_GRV * rs[a]["s"]
    return dict(rs[a], s=s, ok=all(q["ok"] for q in rs.values()) and s <= X.LIM_P, text=f"{s:.2f}(구석의 모임 {KT_GRV}배 x {rs[a]['text']}, 테의 {a}도 쪽)")


def lever_plate():
    """레버를 창 난 판으로 본 굽힘: 막대 끝, 막대 가운데, 창틀 끝과 귀, 창 옆의 살을 하나씩 50 N 으로 누르거나 당김. 받침은 못 둘레의 돋은 면(누르는 쪽)과 못 머리(맞은편)의 좁은 활(가운데에서 25도씩)"""
    lp = box(LP + BL0 - GP_, -FLAT - GP_, LP + BL1 + GP_, PR + GP_)
    xs = np.linspace(88.0, LB + 1.0, 9)
    th = [(None, TB), (lp, TB - BLH - GP_)] + [(affinity.rotate(box(u, -14.0, v + (9.0 if v > LB else 0.0), 14.0), BAR, origin=(0, 0)), float(np.interp(v, (88.0, LB + 1.0), (TB, 3.4)))) for u, v in zip(xs, xs[1:])]
    out = {}
    for nm, q, a, d in (("막대 끝", pol(LB - 3.0, BAR), BAR, 4.0), ("막대 가운데", pol(88.0, BAR), BAR, 10.0), ("창틀 끝", (LP + FRE - 5.0, 0.0), 0.0, 10.0), ("창틀 귀", (LP + FRE - 5.0, FRW - 5.0), 0.0, 10.0), ("창틀의 다른 귀", (LP + FRE - 5.0, 5.0 - FRW), 0.0, 10.0), ("창 옆의 살", (LP, FRW - 2.6), 0.0, 5.0), ("창 옆의 다른 살", (LP, 2.6 - FRW), 0.0, 5.0)):
        out[nm] = XP.plate_fe(lever_plan(), [windows(), circ(RJP + GJ, n=32)], th, [("받침", _arc(RPAD - 1.0, a, 25)), ("받침", _arc((RJP + RHP) / 2, a + 180, 25))], [(q, X.HOLD, d)])
    k = max(out, key=lambda q: out[q]["s"])
    return dict(out[k], ok=all(q["ok"] for q in out.values()), text=f"{out[k]['text']}, {k}. 그 밖에 " + ", ".join(f"{n} {q['s']:.2f}" for n, q in out.items() if n != k))


def stress_rows():
    d, L, out = K.SKEWER_D, stud_loads(), []
    for nm, a, x1, tip in (("막대(끝을 앞뒤로)", BAR, LB - 3.0, LB), ("팔과 창틀(끝을 앞뒤로)", 0.0, LP + FRE - 1.0, LP + FRE)):
        s, x = X.plate_bend(lever_local(), a, RHUB - 2.0, x1, tip)
        out.append((f"{nm} 받침에서 {x:.0f} mm", s, X.LIM_P))
    for nm, r, off, n, br in (("원판 못", RJC, 0.0, 1, BRC), ("레버 못", RJP, SKY, 2, BRP)):
        H, M = L[nm]
        out.append((f"{nm}의 빗장 구멍", X.hole_stress(M * (ZLK - SZ0) / ((ZT if n == 1 else ZF) - SZ0), r, br if n == 1 else 0.0, K.FIT_D, off=off, F=H), X.LIM_X))
        out.append((f"{nm} 빗장 꼬치", X.skewer(H / 2 / n, 4.0, d, "외팔"), X.LIM_SK))
        rh = RHC if n == 1 else RHP
        out.append((f"{nm} 머리(뿌리에서 뜯김, 한쪽 반에만)", 1.5 * H / (math.pi * r * (rh - r)) * math.sqrt(3), X.LIM_X))
    H = L["원판 못"][0]
    out.append(("받침판의 원판 자리 바닥(원판 못을 앞으로)", H * 120.0 / 4 / X.slab(40.0, ZT), X.LIM_P))
    out.append(("창을 건너는 핀 조각(핀 옆의 굽힘과 비틀림)", blade_twist(), X.LIM_P))
    out.append(("원판의 테(앞뒤로)", X.HOLD * (RD - 30.0) / X.slab(40.0, ZF - ZD0 - 0.0), X.LIM_P))
    out.append(("홈 밑의 원판 바닥(핀 끝으로 누를 때)", X.HOLD * GH / 2 / X.slab(12.0, ZF - GRV - ZD0), X.LIM_P))
    return out


def pegs_pull():
    ps = range(0, 360, 20)
    at = lambda p, r, a: pol(r, float(theta(p)) + a, P)                     # noqa: E731
    return X.anchor_pull(base_plan(), [K.hole(h) for h in H_B], {
        "막대 끝": [(*at(p, LB, BAR), z) for p in ps for z in (ZL, ZL + 3.0)],
        "막대 가운데": [(*at(p, 88.0, BAR), ZL + TB) for p in ps],
        "창틀 끝": [(*at(p, math.hypot(LP + FRE, y), math.degrees(math.atan2(y, LP + FRE))), ZL + TB) for p in ps for y in (-FRW, FRW)],
        "받침 둘레": [(*pol(RHUB, a, P), ZL + TB) for a in range(0, 360, 30)],
        "원판의 테": [(*pol(RD, 180 + a, C), z) for a in range(-180, 180, 15) for z in (ZD0, ZF)]})


# ═════════════════ 헐거움·틈·안 빠짐·조립 ═════════════════
def groove_dev():
    """홈 가운데선이 원본(받침과 원판 가운데의 거리가 원본 그대로일 때)의 홈과 다른 가장 큰 거리 mm(원판을 가장 잘 맞게 돌려 놓고)"""
    p = np.arange(0.0, 360.0, 1.0)
    r = rho(p)
    b = np.degrees(np.arccos((PCO * PCO + r * r - LP * LP) / (2 * PCO * r)))  # 원판 가운데에서 받침과 핀 사이 각
    a = (-p - b) * DEG
    old = np.stack([r * np.cos(a), r * np.sin(a)], 1)
    new = center_line()[0][::4]
    best = 99.0
    for t in np.arange(0.0, 360.0, 0.5) * DEG:
        q = old @ np.array([[math.cos(t), math.sin(t)], [-math.sin(t), math.cos(t)]])
        if np.hypot(*(q[::30].mean(0) - new[::30].mean(0))) > 3.0:
            continue
        d = np.hypot(q[:, None, 0] - new[None, :, 0], q[:, None, 1] - new[None, :, 1])
        best = min(best, float(max(d.min(0).max(), d.min(1).max())))
    return best


def play_loop(lo, hi):
    """레버를 살짝 막으며 한 바퀴 돌릴 때(핀이 미는 벽에만 붙어 감) 레버의 각과 레버가 쉬는 구간 [(시작 번호, 길이)]"""
    n, x, out = len(lo), (lo[0] + hi[0]) / 2, []
    for i in range(2 * n):
        x = min(max(x, lo[i % n]), hi[i % n])
        out.append(x)
    out = np.array(out[n:])
    same = np.abs(np.roll(out, -1) - out) < 1e-9
    i0 = int(np.nonzero(~same)[0][0]) + 1
    runs, k = [], 0
    for i in range(n + 1):
        if i < n and same[(i0 + i) % n]:
            k += 1
        elif k:
            runs.append(((i0 + i - k) % n, k))
            k = 0
    return out, runs


def slack(e=0.0):
    """핀과 홈의 틈 때문에: (방향이 바뀔 때 레버가 쉬는 동안 원판이 도는 각 둘, 막으며 돌릴 때 흔들리는 각, 원판을 붙잡고 막대 끝을 흔들 때 끝이 움직이는 거리의 가장 작은 값과 큰 값(못의 틈까지)). e: 윤곽이 한쪽으로 통통한 양"""
    p, c = np.arange(0.0, 360.0, 0.5), CLR - 2 * e
    a, b = theta(p, -c), theta(p, c)
    x, runs = play_loop(np.minimum(a, b), np.maximum(a, b))
    tip = np.abs(b - a) * DEG * LB
    return sorted((k * 0.5 for _, k in runs), reverse=True), float(np.ptp(x)), float(tip.min()), float(tip.max() + 2 * (GJ - e) * (1 + LB / LP))


def room():
    """저마다 둘레로 0.3 mm 씩 통통하게 뽑혔을 때 스치면 안 되는 짝에 남는 틈"""
    return {"핀과 홈의 한쪽": CLR - 0.6, "핀 끝과 홈 바닥": ZTIP - (ZF - GRV) - 0.3, "원판과 받침판의 옆": GW - 0.6 - GJ - GB,
            "못과 도는 구멍": GJ - 0.15, "레버 뒷면과 받침판": ZL - ZF - 0.2, "핀의 뿌리 턱과 원판 앞면": ZCOL - ZF - 0.2, "원판의 뒷면과 바닥": ZD0 - ZT - 0.2}


OFFS = (0.0, CLR - 0.01, 0.01 - CLR)


def over(k, of=4):
    """겹침: 한 바퀴 4도마다 핀이 홈 가운데, 바깥 벽, 안쪽 벽에 있을 때. 레버를 앞뒤로 민 것도"""
    st = {**statics(), "뒤판": board_solid()}
    ps = list(range(0, 360, 4))[k::of]
    a = X.overlap(st, movers, [(p, o) for p in ps for o in OFFS])
    b = max(X.overlap(st, lambda s: movers(s, dz), [(p, 0.0) for p in ps[::5]])[:2] for dz in (0.28, -0.18))      # noqa: B023
    return a, b


def touch():
    """입체로 잰 것: 핀을 바깥이나 안쪽 벽까지 보냈을 때 원판과의 틈(가장 큰 값)과 홈 가운데에 있을 때의 틈(가장 작은 값)"""
    far, mid = 0.0, 9.0
    for p in range(0, 360, 15):
        for o in OFFS:
            m = movers((p, o))
            g = X.gap_of(m["핀 조각"] ^ _cyl(300.0, 0.0, ZF), m["원판"], 3.0)      # 홈 속의 핀만(뿌리 턱은 원판 앞면보다 앞)
            far, mid = (max(far, g), mid) if o else (far, min(mid, g))
    return far, mid


def tilt():
    """앞뒤 놀음만큼 기울 때: (원판이 기울어 레버와 남는 틈, 기운 각), (레버가 기울어 핀 끝과 홈 바닥 사이에 남는 틈, 기운 각). 레버는 제 뒷면이 원판이나 받침판에 닿을 때까지"""
    st, mv = statics(), movers(90.0)
    d = X.tilt_gap(mv["원판"], (*C, (ZD0 + ZF) / 2), [st["받침판"], st["원판 못"]], {"레버": mv["레버"]}, dz=(-0.2, 0.0, 0.2))
    flat = mv["원판"] + _cyl(RD - 1.0, ZF - GRV, ZF, *C)                       # 레버가 넓은 앞면에 얹히는 것으로(홈은 메움)
    v = X.tilt_gap(mv["레버"], (*P, ZL), [st["받침판"], st["레버 못"], flat], {"뒤판": board_solid()}, dz=(0.0,), far=40.0)
    drop = math.sin(v[2] * DEG) * (LP + RPAD)
    return d, (ZTIP - (ZF - GRV) - min(drop, ZL - ZF), v[2])


def hand_tilt():
    """손이 닿는 왼쪽(원판 가운데에서 위아래 45도까지)의 테가 앞으로 들리게 원판이 다 기울고 레버는 뒤로 0.2 mm 갔을 때 둘 사이에 남는 틈(한 바퀴에서 가장 작은 값). 닿으면 빼기 1"""
    st, c, best = statics(), (*C, (ZD0 + ZF) / 2), 9.0
    own, lim, mv = (st["받침판"], st["원판 못"]), {}, movers(0, -0.2)
    turn = lambda m, az, z, t: X.tilt_solid(m, t, az, c).translate((0.0, 0.0, z))      # noqa: E731
    for az, z in itertools.product((45, 90, 135), (-0.2, 0.0, 0.2)):         # 기우는 한계는 둥근 테와 못 머리가 정하므로 원판이 돈 각과 무관
        lo, hi = 0.0, 3.0
        for _ in range(9):
            t = (lo + hi) / 2
            lo, hi = (t, hi) if sum(X.hit(turn(mv["원판"], az, z, t), q) for q in own) < 0.02 else (lo, t)
        lim[az, z] = lo
    for p in range(0, 360, 40):
        mv = movers(p, -0.2)
        lev = mv["레버"] + mv["핀 조각"]
        for (az, z), t in lim.items():
            q = turn(mv["원판"], az, z, t)
            best = min(best, X.gap_of(q, lev, 2.0) if X.hit(q, lev) < 1e-3 else -1.0)
    return best


def keep_report():
    """앞으로(또는 빠질 쪽으로) 당겼을 때 처음 닿는 거리와 막힌 부피"""
    st, mv, out = statics(), movers(60.0), {}
    out["레버를 앞으로"] = X.first_stop(mv["레버"], [st["레버 못"]])
    out["원판을 앞으로"] = X.first_stop(mv["원판"], [st["원판 못"]])
    out["레버 못을 앞으로"] = X.first_stop(st["레버 못 위 빗장"] + st["레버 못 아래 빗장"], [st["받침판"]])
    out["원판 못을 앞으로"] = X.first_stop(st["원판 못 빗장"], [st["받침판"]])
    out["핀 조각을 앞으로"] = X.first_stop(mv["핀 조각"], [mv["레버"]])
    out["핀 조각을 뒤로"] = X.first_stop(mv["핀 조각"], [mv["원판"]], (0.0, 0.0, -1.0))
    return out


PHI0 = 0.0                                            # 조립할 때의 원판 각(색칠한 표시가 위)


def assembly_path():
    """조립 순서: 책상에서 받침판에 원판, 원판 못, 핀 조각을 끼운 레버, 레버 못, 빗장을 끼우고 뒤판의 꼬치에 끼움"""
    st, mv = statics(), movers(PHI0)
    lev = mv["레버"] + mv["핀 조각"]
    one = X.assembly([mv["레버"]], [("핀 조각을 레버 뒤에", mv["핀 조각"], (0, 0, -1.0), 20.0)])
    desk = X.assembly([st["받침판"]], [
        ("원판", mv["원판"], (0, 0, 1.0), 30.0), ("원판 못", st["원판 못"], (0, 0, 1.0), 30.0), ("레버", lev, (0, 0, 1.0), 30.0), ("레버 못", st["레버 못"], (0, 0, 1.0), 40.0),
        ("원판 못 빗장", st["원판 못 빗장"], (1.0, 0, 0), SK_C + 1.0, (0, 0, -1.0), 20.0), ("레버 못 빗장", st["레버 못 위 빗장"] + st["레버 못 아래 빗장"], (1.0, 0, 0), SK_P + 1.0, (0, 0, -1.0), 20.0)])
    unit = mf.Manifold.batch_boolean([st["받침판"], mv["원판"], st["원판 못"], lev, st["레버 못"], st["원판 못 빗장"], st["레버 못 위 빗장"], st["레버 못 아래 빗장"]], mf.OpType.Add)
    wall = [board_solid(), *(st[f"받침 꼬치 {h}"] for h in H_B)]
    back = mv["핀 조각"].translate((-P[0], -P[1], 0.0)).rotate((0.0, 0.0, -float(theta(PHI0)))).translate((-LP - (BL0 + BL1) / 2, 0.0, 0.0)).rotate((0.0, 0.0, 180.0)).translate((LP + (BL0 + BL1) / 2, 0.0, 0.0))
    turned = max(min(X.hit(back.translate((dx, dy, 0.0)), lever_local()) for dx in (-0.4, 0.0, 0.4) for dy in (-0.4, 0.0, 0.4)), 0.0)      # 거꾸로 돌린 핀 조각이 레버와 겹치는 부피
    return one + desk, turned, X.assembly(wall, [("묶음을 뒤판에", unit, (0, 0, 1.0), 30.0)])


def hand_gap():
    """드러난 왼쪽 테를 미는 손끝(지름 16)과 레버의 가장 가까운 거리: 한 바퀴 내내"""
    best = (99.0, "")
    for p in range(0, 360, 10):
        m = movers(p)
        for a in range(150, 211, 15):
            f = X.cyl(X.FING_D / 2, ZF - 6.0, ZF + X.FING_L, *pol(RD + X.FING_D / 2, a, C))
            g = X.gap_of(f, m["레버"] + m["핀 조각"], 60.0)
            best = min(best, (g, f"원판 {p}도"))
    return best


# ═════════════════ 요점 ═════════════════
EYE = X.model_eye((0.2, 1.75, 6.2), (C[0] / S - 0.4 - C[0] / S, 1.70, 0.10), (*C, ZF), S)      # 원본 모델의 눈 자리(view.pos). 원본의 원판 가운데(빼기 0.4, 1.70)를 여기 원판 가운데에


def _disc_pts(q, z):
    """원판에 붙은 점들을 원판 각 p 의 자리로"""
    q = np.asarray(q, float)

    def at(p):
        c, s = math.cos(p * DEG), math.sin(p * DEG)
        return [(c * x - s * y + C[0], s * x + c * y + C[1], z) for x, y in q]
    return at


def _wall_pts(p):
    """핀 양옆의 홈 벽 앞 모서리: 핀에서 5 mm 안, 벽에서 0.2 mm 바깥의 원판 앞면"""
    q, n, _, _ = contact(p)
    t = np.array([-n[1], n[0]])
    return [(*(q + s * (GH + 0.3) * n + u * t), ZF + 0.05) for s in (-1, 1) for u in (-4.0, -2.0, 0.0, 2.0, 4.0)]


def _tip_pts(p):
    t = float(theta(p)) + BAR
    return [(*(np.array(pol(r, t, P)) + w * np.array([-math.sin(t * DEG), math.cos(t * DEG)])), ZL + 3.4 + (LB + 1.0 - r) / (LB - 87.0) * (TB - 3.4) + 0.08) for r in (LB - 2.0, LB - 6.0, LB - 10.0) for w in (-1.2, 0.0, 1.2)]


_g, _m = center_line()
ITEMS = {
    "홈의 모양": _disc_pts(np.concatenate([_g[::60] + s * (GH + 0.4) * _m[::60] for s in (-1, 1)]), ZF + 0.05),
    "핀 양옆의 홈 벽": _wall_pts,
    "레버의 막대 끝": _tip_pts,
    "눈금": lambda p: [(*pol(r, a, P), ZF - 0.75) for a in tick_deg() for r in (TK0 + 1.0, TK0 + 3.0)],
    "원판의 돌림 표시": _disc_pts([(x, y) for x in (-2.0, 0.0, 2.0) for y in (RD - 5.1, RD - 3.3)], ZF - 0.75),
}


def seen_all():
    return X.seen(ITEMS, lambda p: [*movers(p).values(), *statics().values()], range(0, 360, 10), EYE)


# ═════════════════ 부품과 꼬치 ═════════════════
PARTS = [
    dict(file="281-base.stl", label="받침판(눈금이 새겨짐)", count=1, make=base_make, pose="꼬치 구멍이 있는 평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="281-disc.stl", label="홈 원판", count=1, make=disc_make, pose="평평한 뒷면을 바닥에 놓고 홈이 위로 보게 뽑아요(서포트 없이)"),
    dict(file="281-lever.stl", label="레버", count=1, make=lever_make, pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="281-pin.stl", label="핀 조각", count=1, make=blade_make, pose="평평한 옆면을 바닥에 놓아 핀이 옆으로 눕게 뽑아요(서포트 없이)"),
    dict(file="281-discstud.stl", label="원판 못", count=1, make=stud_c_make, pose="가는 끝을 바닥에 놓고 머리가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="281-leverstud.stl", label="레버 못", count=1, make=stud_p_make, pose="가는 끝을 바닥에 놓고 머리가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_C, count=1, use="원판 못 빗장(원판 못이 안 빠지게 가로지르는 꼬치)", at=["원판 못"]),
    dict(len=SK_P, count=2, use="레버 못 빗장(레버 못이 안 빠지게 가로지르는 꼬치)", at=["레버 못 위", "레버 못 아래"]),
]
RINGS = {2: 0, 4: 0}
BUY = []
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)
SWING_W, REST_W, WAG_W = 28, 23, (2, 5)         # 학생 글의 숫자: 레버가 흔들리는 각, 레버가 쉬는 동안 원판이 도는 각, 막대 끝의 헐거움(검사에서 맞는지 봄)


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="원판을 돌리면 레버가 흔들흔들하는 장치예요. 이렇게 돌면서 제 모양으로 다른 부품을 움직이는 것을 캠이라고 해요. 이 캠은 원판 앞면에 콩팥처럼 생긴 홈이 있어요. 레버에 달린 핀이 그 홈 속에 들어 있어요. "
              "홈은 원판 가운데에서 먼 곳도 있고 가까운 곳도 있어요. 그래서 원판이 돌면 핀이 홈을 따라 멀어졌다 가까워졌다 하고, 레버가 따라 흔들려요. "
              f"홈의 안쪽 벽은 핀을 바깥으로 밀고, 바깥 벽은 핀을 안으로 당겨요. 그래서 용수철이 없어도 레버가 홈을 꼭 따라가요. 레버는 {SWING_W}도쯤 흔들려요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 원판의 짧은 홈과 받침판의 눈금을 색칠하면 더 잘 보여요.",
        f"뒤판에 {SK_AN} mm 꼬치 {len(H_B)}개를 꽂아요. 자리는 {', '.join(H_B)}예요. 모두 뒤판 뒤로 2 mm 나오게 해요.",
        "이제 책상에서 해요. 레버를 뒤집어서 네모난 창을 가로지르는 긴 자리를 찾아요. 거기에 핀 조각을 눌러 넣어요. 핀이 레버 뒤로 나오게 해요. 한쪽 끝이 좁아서 거꾸로는 안 들어가요. 핀은 창 한가운데에 와요. 뻑뻑하면 자리를 사포로 다듬어요.",
        "받침판을 눈금이 위로 보게 책상에 놓아요. 둥근 자리에 원판을 홈이 위로 보게 넣어요. 원판 가운데에 원판 못을 끝까지 넣어요. 원판의 색칠한 표시가 위쪽에 오게 돌려요.",
        "레버의 핀을 원판의 홈에 넣으면서 레버의 큰 구멍을 받침판의 큰 구멍에 맞춰 놓아요. 큰 구멍에 레버 못을 끝까지 넣어요.",
        f"못 머리 둘을 누른 채 묶음을 뒤집어요. 원판 못 끝의 구멍에 {SK_C} mm 꼬치를 옆에서 밀어 넣어요. 레버 못 끝의 구멍 두 개에는 {SK_P} mm 꼬치를 하나씩 밀어 넣어요. 꼬치가 못의 양옆으로 똑같이 나오게 해요. 이제 못이 안 빠져요.",
        "묶음을 바로 들고 받침판 뒤의 구멍을 뒤판의 꼬치들에 맞춰요. 받침판이 뒤판에 닿을 때까지 밀어요.",
        "왼쪽에 드러난 원판의 테를 손끝으로 밀어 천천히 돌려요. 레버 끝이 어느 눈금 사이를 오가는지 봐요. 뻑뻑하면 홈 벽과 핀을 사포로 다듬어요. 돌리는 동안 레버가 지나는 자리와 홈에는 손가락을 두지 않아요.",
        "다른 손의 손끝으로 레버 끝을 살짝 막으면서 돌려요. 네모난 창으로 핀을 봐요. 레버가 바깥으로 갈 때는 핀이 홈의 안쪽 벽에 닿고, 안으로 올 때는 바깥 벽에 닿아요.",
    ],
    ask=["홈이 원판 가운데에서 가장 먼 곳에 핀이 있을 때 레버는 어디에 있나요? 가장 가까운 곳에 있을 때는요?",
         "레버를 막지 않고 돌리면 핀이 거의 늘 안쪽 벽에 기대요. 왜 그럴까요? 레버의 무게가 어느 쪽으로 미는지 생각해 봐요."],
    simplify=[
        f"레버의 받침을 원판 쪽으로 {PCO - PC:.1f} mm 옮겼어요. 모델(책의 그림을 본뜬 3D 설계) 그대로 두면 홈이 핀을 너무 비스듬히 밀어서 뻑뻑하게 걸릴 수 있어요. 그래서 홈의 모양이 모델과 1 mm쯤 다르고, 흔들리는 각은 {ORG['swing']:.1f}도에서 {SWING_W}도쯤으로 조금 줄었어요.",
        "모델에는 핀 둘레에 도는 작은 바퀴가 있어요. 여기서는 핀이 홈 벽에 바로 미끄러져요. 작은 바퀴를 튼튼하게 뽑기 어렵기 때문이에요.",
        f"핀과 홈 사이에는 틈이 있어요. 그래서 레버가 가던 쪽을 바꿀 때 잠깐 쉬어요. 레버 끝을 막으며 돌리면 원판이 {REST_W}도쯤 도는 동안 레버가 가만히 있어요. 원판을 잡고 레버 끝을 흔들면 {WAG_W[0]}~{WAG_W[1]} mm쯤 움직여요. 뽑은 크기에 따라 달라요.",
        "레버의 막대 끝을 밀어서는 원판을 한 바퀴 돌릴 수 없어요. 레버가 양 끝에 있을 때는 홈이 핀을 옆으로 막기만 하기 때문이에요. 꼭 원판을 돌려요.",
        "손잡이를 따로 세우지 않았어요. 레버가 원판 앞을 지나가서 손잡이에 부딪히기 때문이에요. 레버가 안 지나가는 왼쪽에서 원판의 테를 밀어요.",
        "모델에서는 두 다리가 달린 받침이 레버를 들고 있어요. 여기서는 넓은 받침판 하나가 원판과 레버를 함께 들고 있어요. 원판과 받침판의 앞면 높이를 맞춰서 손가락이 끼일 턱을 없앴어요.",
        "레버와 못은 모델보다 굵어요. 출력한 플라스틱이 손 힘을 견디게 하려는 것이에요. 핀 조각을 따로 뽑는 까닭도 같아요. 눕혀서 뽑으면 핀이 잘 안 부러져요.",
        "두 못의 머리와 핀 끝에 가는 구멍이 있어요. 그 둘레마다 벽이 생겨 속까지 단단해져요. 구멍은 그대로 두면 돼요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)

# ═════════════════ 검사 ═════════════════
NIP = X.pinch_jobs("nip()", 4)
OVER = [f"over({i})" for i in range(4)]
NEED = [f"need_part({i}, 4)" for i in range(4)]
LOCKS = [f"lock_part({i}, 2)" for i in range(2)]
FE = {"핀의 뿌리": "pin_fe()", "창을 건너는 핀 조각": "blade_fe()", "레버(막대 끝을 바깥으로)": "lever_fe(1)", "레버(막대 끝을 안으로)": "lever_fe(-1)", "원판 못": "stud_fe('원판 못')", "레버 못": "stud_fe('레버 못')", "원판(테를 앞으로 당길 때 홈 밑)": "disc_fe()", "레버(창 난 판)": "lever_plate()"}
FEW = ("need_part(0, 1, 0.2, 45, True)", "need_part(0, 1, 0.77, 45, True)")
MISC = ("stress_rows()", "pegs_pull()", "keep_report()", "assembly_path()", "hand_gap()", "touch()", "hand_tilt()")
JOBS = (*NIP, *OVER, *NEED, *LOCKS, *FE.values(), *FEW, *MISC, "lever_lock(10)", "rim_lock()", "tilt()", "seen_all()")
SAME = [MISC, ("rim_lock()", *FEW), ("stud_fe('원판 못')", "stud_fe('레버 못')", "seen_all()"), ("lever_fe(1)", "lever_fe(-1)", "blade_fe()"), ("lever_lock(10)", "tilt()")]


def check():
    rows = X.Rows()
    J, cpu = X.run_jobs(__file__, JOBS, groups=SAME)
    env, bp = sweep(80).bounds, base_plan().bounds
    ok = all(K.name_of(*K.hole(h)) == h for h in H_B) and min(env[0], bp[0], C[0] - RD) >= K.BOARD_X[0] and max(env[2], bp[2]) <= K.BOARD_X[1] and min(env[1], bp[1]) >= K.BASE_TOP and max(env[3], bp[3]) <= K.BOARD_Y[1]
    rows.add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안, 맨 앞이 뒤판에서 60 mm 안", ok and ZL + TB < 60, f"꼬치 {', '.join(H_B)}. 받침판 가로 {bp[0]:.1f}~{bp[2]:.1f}, 세로 {bp[1]:.1f}~{bp[3]:.1f} mm, 레버가 휩쓰는 자리 가로 {env[0]:.1f}~{env[2]:.1f}, 세로 {env[1]:.1f}~{env[3]:.1f}. 맨 앞은 뒤판에서 {ZL + TB:.1f} mm")
    ps = np.arange(0.0, 360.0, 0.5)
    th = theta(ps)
    sw, dv = float(np.ptp(th)), groove_dev()
    rows.add("움직임이 원본과 같음: 흔들리는 각 1도 안, 홈 모양 1.5 mm 안(받침을 3.9 mm 옮긴 만큼 다름)", abs(sw - ORG["swing"]) < 1.0 and dv < 1.5, f"흔들림 {sw:.2f}도(원본 {ORG['swing']}), 홈 가운데선이 원본과 가장 다른 데 {dv:.2f} mm, 원판 가운데에서 {float(rho(180)):.1f}~{float(rho(0)):.1f} mm(원본과 같음), 레버 팔 {LP:.0f}, 막대 {LB:.1f} mm, 사이 각 {BAR:.0f}도(원본과 같음)")
    rows.add("홈 벽이 핀을 미는 방향이 핀이 가는 방향에서 벗어난 각 45도 아래", PMAX < 45, f"가장 클 때 {PMAX:.1f}도(원본 {ORG['press']}도)")
    far, mid = J["touch()"]
    rows.add("입체로 잰 것: 핀이 셈한 자리에서 홈 벽에 닿음(0.25 mm 안. 핀의 한쪽이 팔각이라 모서리 사이는 0.21 mm 들어감), 가운데에서는 틈이 남음", far < 0.25 and mid > 0.5, f"벽으로 보냈을 때 남는 틈 {far:.2f}까지, 가운데에서 {mid:.2f} mm")
    s0, s1, s2 = slack(), slack(0.3), slack(-0.3)
    rows.add("헐거움: 레버 끝을 막으며 돌릴 때 원본 흔들림의 80퍼센트 이상 흔들림(0.3 mm 홀쭉하게 뽑혀 틈이 커져도)", min(q[1] for q in (s0, s1, s2)) >= 0.8 * ORG["swing"],
             "; ".join(f"{nm} 레버가 쉬는 동안 원판이 도는 각 {q[0][0]:.0f}도와 {q[0][1]:.0f}도, 흔들림 {q[1]:.1f}도, 원판을 붙잡고 흔들 때 막대 끝 {q[2]:.1f}~{q[3]:.1f} mm" for nm, q in (("그린 대로", s0), ("0.3 mm 통통할 때", s1), ("0.3 mm 홀쭉할 때", s2))))
    ov = [J[j] for j in OVER]
    a, b = max(o[0] for o in ov), max(o[1] for o in ov)
    rows.add("겹침 없음: 한 바퀴 4도마다, 핀이 홈 가운데와 두 벽에 있을 때, 레버를 앞뒤로 밀어도", max(a[0], b[0]) <= 0.01, f"{sum(o[0][2] for o in ov)}자세 가장 큰 겹침 {a[0]:.4f}, 레버를 앞뒤로 민 자세 {b[0]:.4f} 세제곱 mm")
    rm = room()
    rows.add("0.3 mm 씩 통통하게 뽑혀도 돎: 남는 틈이 0 보다 큼", min(rm.values()) > 0, ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    d, v = J["tilt()"]
    rows.add("틈만큼 기울어도 안 걸림: 레버가 기울어 원판이나 받침판의 넓은 앞면에 닿을 때까지 핀 끝이 홈 바닥에 안 닿음. 손이 닿는 왼쪽이 들려도 원판이 레버에 안 닿음", v[0] > 0 and J["hand_tilt()"] > 0, f"왼쪽 테를 앞으로 끌며 밀어 그쪽이 들릴 때 원판과 레버 사이 {J['hand_tilt()']:.2f} mm. 핀 끝과 홈 바닥 사이 {v[0]:.2f} mm(레버가 {v[1]:.2f}도 기울 때), 레버가 지나는 쪽이 들리면 원판은 {d[2]:.2f}도까지 기울고 그때 레버와 남는 틈 {d[0]:.2f} mm")
    rows.pinch(nip().merge([J[j] for j in NIP]))
    low, dep, inn = hidden()
    rows.add("끼임 셈에서 뺀 두 몸(원판 못, 레버 밑의 돋은 면)에 손끝이 못 닿음", 0 < low <= 0.4 and dep < 0.1 and inn > 2.0, f"원판 못은 원판 앞면보다 {low:.1f} mm 낮음(0.4 mm 아래의 턱이라 손끝이 안 걸려 원판과 한 면으로 셈). 레버와 받침판 사이 틈에 가는 손끝(지름 7.5)이 들어가는 깊이 {dep:.2f} mm, 돋은 면은 레버 가장자리에서 {inn:.1f} mm 안쪽")
    gw, wy = 2 * GH + 0.6, WH - PR + 0.6
    rows.add("구멍에 손끝이 안 들어감: 홈과 창의 폭이 가는 손끝(지름 7.5)보다 좁음(0.3 mm 씩 홀쭉할 때)", max(gw, wy) < 7.5, f"홈 {gw:.2f}, 핀 양옆의 창 {wy:.2f} mm")
    hg = J["hand_gap()"]
    rows.add("손끝 자리: 왼쪽 테를 미는 손끝(지름 16)과 레버 사이 13.2 mm 이상", hg[0] >= 13.2, f"가장 가까울 때 {hg[0]:.1f} mm({hg[1]})")
    ll, lk, rl = J["lever_lock(10)"], min(J[j] for j in LOCKS), J["rim_lock()"]
    rows.add(f"안 끼임: 잠기기 시작하는 마찰 계수 {X.LOCK_NEED:.3f} 이상(테를 15도 비스듬히 밀어도, 막대 끝을 1 뉴턴으로 막아도, 구멍이 둘레로 0.3 mm 커도)", min(ll[0], lk[0], rl) >= X.LOCK_NEED,
             f"홈이 핀을 미는 데서 {ll[0]:.2f}(원판 {ll[1]}도), 테에서 막대 끝까지 {lk[0]:.2f}(원판 {lk[1]}도), 원판만 {rl:.2f}. 핀은 구르지 않고 미끄러지는 것으로 셈")
    nd = max(J[j] for j in NEED)
    lo, hi = (J[j] for j in FEW)
    rows.add(f"손 힘: 막대 끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 {X.HAND_LIM} 뉴턴 아래(한 바퀴 15도마다 두 쪽으로, 15도 비스듬히 밀어도)", nd[0] <= X.HAND_LIM, f"마찰 0.2 에서 {lo[0]:.1f}, 0.5 에서 {nd[0]:.1f}(원판 {nd[2]}도, {nd[4]}. 핀이 받는 힘 {nd[1]:.1f}), 0.77 에서 {hi[0]:.1f} 뉴턴")
    rows.stress(J["stress_rows()"], note="레버의 끝과 창틀, 원판의 테를 아무 쪽으로 50 뉴턴으로 밀거나 당김")
    rows.stress([(k, J[q]) for k, q in FE.items()], name="부러지지 않음(유한 요소)", note=f"원판을 붙잡고 막대 끝을 50 뉴턴으로 밀면 핀이 {F_PIN:.0f} 뉴턴을 받음. 핀의 두께는 실제 입체를 층마다 잘라 벽도 껍데기도 안 닿는 속을 무르게 본 것")
    rows.pegs(J["pegs_pull()"], len(H_B))
    kp = J["keep_report()"]
    rows.add("당겨도 안 빠짐: 1 mm 안에서 닿고 0.3 세제곱 mm 넘게 걸림", all(t < 1.0 and v > 0.3 for t, v in kp.values()), ", ".join(f"{k} {t:.2f} mm 에서 {v:.1f}" for k, (t, v) in kp.items()))
    a, turned, b = J["assembly_path()"]
    asm = a + b
    rows.add("핀 조각을 거꾸로 돌려서는 안 들어감(옆으로 0.4 mm 까지 옮겨 보아도 겹치는 부피 5 세제곱 mm 넘음)", turned > 5.0, f"{turned:.1f} 세제곱 mm")
    rows.add("조립 글의 차례대로 끼울 수 있음(길에서 겹침 없음)", max(v for _, v in asm) <= 0.01, ", ".join(f"{k} {v:.3f}" for k, v in asm))
    X.seen_row(rows, J["seen_all()"])
    rows.add("학생 글의 숫자가 셈과 맞음", abs(sw - SWING_W) < 0.6 and all(abs(q - REST_W) <= 3 for q in s0[0]) and WAG_W[0] - 0.5 <= s0[2] and s0[3] <= WAG_W[1] + 0.5, f"흔들림 {sw:.1f}도, 쉬는 각 {s0[0][0]:.0f}도와 {s0[0][1]:.0f}도, 막대 끝의 헐거움 {s0[2]:.1f}~{s0[3]:.1f} mm")
    X.print_rows(rows, PARTS)
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "원판": ("#fcd34d", "#a16207"), "홈": ("#fff7d6", "#a16207"), "레버": ("#93c5fd", "#1e40af"), "핀": ("#f97316", "#9a3412"), "못": ("#d1d5db", "#374151")}
_blade = box(BL0 + LP, -FLAT, BL1 + LP, PR).difference(box(BL0 + LP - 1.0, PR - KY, LP + KX, PR + 1.0))


def disc_marks(p):
    return put(box(-3.0, RD - 5.7, 3.0, RD - 2.7), p, C)


def paint_front(f, p, op=1.0, off=0.0, base=True):
    t = float(theta(p, off))
    if base:
        f.path(base_plan(), *COL["받침판"], 0.9, op)
        f.path(ticks(), "#dc2626", "none", 0, op)
        f.path(put(circ(RD, n=96), 0, C), *COL["원판"], 0.9, op)
        f.path(put(band(GH), p, C), *COL["홈"], 0.9, op)
        f.path(disc_marks(p), "#dc2626", "none", 0, op)
        f.path(circ(RHC, C), *COL["못"], 0.9, op)
    f.path(put(lever_plan().difference(windows()), t, P), *COL["레버"], 1.0, 0.9 * op)
    f.path(put(_blade.intersection(box(LP - WX, -9, LP + WX, 9)), t, P), "#bfdbfe", "#1e40af", 0.8, op)
    f.path(put(circ(PR, (LP, 0.0)), t, P), *COL["핀"], 0.9, op)
    f.path(circ(RHP, P), *COL["못"], 0.9, op)


def cut_at(m, x):
    """x 를 지나는 세로 단면(가로 앞뒤, 세로 높이)"""
    return K.D.man_slice(m.translate((-x, 0.0, 0.0)).rotate((0.0, 90.0, 0.0)), 0.0)


def flat_cut(f, state, y, clip):
    """높이 y 의 가로 단면(가로 = 좌우, 아래 = 앞)"""
    st, mv = statics(), movers(state)
    for m, c in ((st["받침판"], COL["받침판"]), (mv["원판"], COL["원판"]), (mv["레버"], COL["레버"]), (mv["핀 조각"], COL["핀"])):
        g = K.D.man_slice(m.translate((0.0, -y, 0.0)).rotate((90.0, 0.0, 0.0)), 0.0).intersection(clip)
        if not g.is_empty:
            f.path(g, *c, 0.9, 1.0)


def side_cut(f, p, x, clip, off=0.0):
    st, mv = statics(), movers((p, off))
    for m, c in ((board_solid(), ("#e8d3b0", "#9a7b4f")), (st["받침판"], COL["받침판"]), (mv["원판"], COL["원판"]), (mv["레버"], COL["레버"]), (mv["핀 조각"], COL["핀"]), (st["레버 못"], COL["못"]), (st["원판 못"], COL["못"]), (st["레버 못 위 빗장"], SKC), (st["레버 못 아래 빗장"], SKC), (st["원판 못 빗장"], SKC)):
        g = cut_at(m, x).intersection(clip)
        if not g.is_empty:
            f.path(g, *c, 0.9, 1.0)


def turn_graph(f, x0, y0, w, h, curves, ylab):
    """원판 각(0~360도)에 따른 꺾은선 그래프. curves: [(이름, 색, [(각, 값), ...])]"""
    vals = [v for _, _, p in curves for _, v in p]
    lo, hi = min(vals) - 2.0, max(vals) + 2.0
    gx = lambda a: x0 + a / 360.0 * w                                        # noqa: E731
    gy = lambda v: y0 + h - (v - lo) / (hi - lo) * h                         # noqa: E731
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#cbd5e1"/>')
    for a in (0, 90, 180, 270, 360):
        f.raw(f'<line x1="{gx(a):.1f}" y1="{y0}" x2="{gx(a):.1f}" y2="{y0 + h}" stroke="#e2e8f0"/>')
        f.text(gx(a), y0 + h + 14, str(a), "n", "middle", px=True)
    for i, (nm, c, p) in enumerate(curves):
        f.raw(f'<polyline fill="none" stroke="{c}" stroke-width="2.2" points="{" ".join(f"{gx(a):.1f},{gy(v):.1f}" for a, v in p)}"/>')
        yy = y0 + h + 48 + 16 * i
        f.raw(f'<line x1="{x0}" y1="{yy - 4}" x2="{x0 + 18}" y2="{yy - 4}" stroke="{c}" stroke-width="3"/>')
        f.text(x0 + 24, yy, nm, "s", "start", px=True)
    for v in (0.0, max(curves[0][2], key=lambda q: q[1])[1]):
        f.text(x0 - 6, gy(v) + 4, f"{v:.0f}", "n", "end", px=True)
    f.text(x0, y0 - 8, ylab, "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 30, "원판이 돈 각(도)", "s", "middle", px=True)


def draw_assembly():
    f = K.Fig(1400, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 왼쪽에 드러난 원판의 테를 밀어서 돌려요. 핀이 홈을 따라가며 레버를 흔들어요", "s", "start", px=True)
    f.at(420, 610, 3.0)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    p = 60.0
    t = float(theta(p))
    paint_front(f, p)
    f.arc_arrow(*C, RD + 5, 155, 205)
    q = pin_at(t)
    f.label(*pol(LB - 30, t + BAR, P), 92, 92, "레버의 막대", "middle")
    f.label(*pol(TK1 - 2, tick_deg()[5], P), 92, 18, "눈금", "middle")
    f.label(*pol(RHP - 3, 60, P), 62, 166, "레버 못", "middle")
    f.label(*q, 68, 112, "핀", "middle")
    f.label(*pol(RHUB - 1, 160, P), -62, 166, "레버", "middle")
    f.label(C[0] + RD * math.cos(2.5), C[1] + RD * math.sin(2.5), -98, 146, "원판의 테(여기를 밀어요)", "middle")
    g = min((tuple(v) for v in shapely.get_coordinates(put(band(0.1), p, C))), key=lambda v: v[0])
    f.label(*g, -98, 18, "콩팥 모양 홈", "middle")
    f.text(880, 78, "핀을 지나는 가로 단면(위가 뒤판, 아래가 앞)", "t", "start", px=True)
    sc = 7.6
    for k, (off, cap) in enumerate(((-CLR + 0.01, "레버가 바깥으로 밀려갈 때: 핀이 홈의 안쪽 벽에 닿음"), (CLR - 0.01, "레버가 안으로 끌려올 때: 핀이 홈의 바깥 벽에 닿음"))):
        qx, qy = pin_at(theta(p, off))
        y0 = 118 + 285 * k
        f.text(880, y0 - 10, cap, "s", "start", px=True)
        f.at(1060 - qx * sc, y0, sc)
        flat_cut(f, (p, off), qy, box(qx - 23.0, -34.0, qx + 23.0, 0.0))
        if k == 0:
            f.label(qx + 1.0, -ZL - 6, qx + 27, -ZL - 4, "핀 조각", "start")
            f.label(qx + 11, -ZL - 9, qx + 27, -ZL - 13, "레버의 창틀", "start")
            f.label(qx + 14, -ZF + 2, qx + 27, -ZF + 4, "원판", "start")
            f.label(qx + 14, -5, qx + 27, -5, "받침판", "start")
    a = np.arange(0.0, 361.0, 3.0)
    lo, hi = theta(a % 360.0, -CLR), theta(a % 360.0, CLR)
    b0 = float(theta(180.0))
    run, _ = play_loop(np.minimum(lo, hi)[:-1], np.maximum(lo, hi)[:-1])
    turn_graph(f, 960, 690, 380, 160, [("홈 가운데선대로 간 레버의 각", "#1e40af", [(q_, float(theta(q_)) - b0) for q_ in a]), ("레버 끝을 막으며 돌릴 때(방향이 바뀔 때 잠깐 쉬어요)", "#b91c1c", [(q_, v - b0) for q_, v in zip(a, [*run, run[0]])])], "레버가 흔들린 각(도)")
    for i, q_ in enumerate((0, 90, 180, 270)):
        x0 = 30 + i * 220
        f.raw(f'<rect x="{x0}" y="690" width="205" height="160" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.at(x0 + 101, 690 + 80 + 90 * 0.86, 0.86)
        paint_front(f, float(q_))
        f.text(x0 + 102, 870, f"원판을 {q_}도 돌렸을 때" if q_ else "표시가 맨 위", "s", "middle", px=True)
        f.text(x0 + 102, 888, f"레버의 각 {float(theta(q_)) - b0:.0f}도", "s", "middle", px=True)
    K.notes(f, 960, ["● 홈이 원판 가운데에서 먼 곳에 핀이 오면 레버가 오른쪽 끝으로 가요. ● 가까운 곳에 오면 왼쪽 끝으로 와요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 960)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, s, cx, cy, title, lines, zs):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in zs:
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 8 / s, hw, -hh - 8 / s, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    bp = base_plan().bounds
    show(base_make(), 2.2, 260, 262, "받침판", [f"세로 {bp[3] - bp[1]:.0f}, 두께 {ZF:.1f}(돋은 면까지 {ZPAD:.1f})"], (ZF - 0.4, ZF + 0.2))
    show(disc_make(), 2.6, 700, 232, "홈 원판", [f"두께 {ZF - ZD0:.1f}, 홈의 폭 {2 * GH:.2f}, 깊이 {GRV:.1f}"], (ZF - ZD0 - 0.1,))
    show(lever_make(), 2.4, 1130, 222, "레버", [f"높이 {TB:.0f}, 못에서 핀까지 {LP:.0f}, 막대 끝까지 {LB:.0f}"], (3.0,))
    show(blade_make(), 5.0, 180, 660, "핀 조각", [f"높이 {PR + FLAT:.1f}, 핀의 지름 {2 * PR:.1f}", "핀이 옆으로 눕게 뽑아요"], (2.5,))
    show(stud_c_make(), 5.0, 420, 660, "원판 못", [f"높이 {ZF - 0.3 - SZ0:.1f}, 지름 {2 * RJC:.1f}"], (8.0,))
    show(stud_p_make(), 4.0, 640, 660, "레버 못", [f"높이 {ZL + TB - 0.3 - SZ0:.1f}, 지름 {2 * RJP:.0f}"], (15.0,))
    g.text(1080, 500, "레버 못을 지나는 세로 단면(왼쪽 뒤, 오른쪽 앞)", "t", "middle", px=True)
    s = 5.5
    g.at(1010, 670 + P[1] * s, s)
    side_cut(g, 90.0, P[0], box(-10, P[1] - 25, 40, P[1] + 23.5))
    K.notes(g, 890, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, t = GUIDE["steps"], float(theta(PHI0))
    lev = put(lever_plan().difference(windows()), t, P)
    pin = [put(_blade.intersection(box(LP - WX, -9, LP + WX, 9)), t, P), put(circ(PR, (LP, 0.0)), t, P)]
    dsc = [circ(RD, C, 96), put(band(GH), PHI0, C), disc_marks(PHI0), circ(RHC, C)]
    base = [base_plan(), ticks()]
    (ax, ay), (bx, by) = K.hole("A1"), K.hole("U15")
    desk = [unary_union([box(ax - 16.0, ay - 8.0, bx + 8.0, by + 7.0), box(ax - 4.0, by + 6.0, bx + 8.0, by + 13.5)])]      # 책상에서 하는 단계는 뒤판을 가림
    on = [(0, 6.0 + ay, "책상에 놓고 해요")]
    mir = lambda g: affinity.scale(g, -1.0, 1.0, origin=(0, 0))              # noqa: E731
    lb = affinity.translate(mir(put(lever_plan().difference(windows()), t, (0, 0))), 30.0, 125.0)
    bb = affinity.translate(mir(put(_blade, t, (0, 0))), 30.0, 125.0)
    pb = affinity.translate(mir(put(circ(PR, (LP, 0.0)), t, (0, 0))), 30.0, 125.0)
    bars = [box(-C[0] - SK_C / 2, C[1] - SKR, -C[0] + SK_C / 2, C[1] + SKR), *(box(-P[0] - SK_P / 2, P[1] + y - SKR, -P[0] + SK_P / 2, P[1] + y + SKR) for y in (-SKY, SKY))]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], sk=list(H_B), stack=[("뒤판", K.BOARD_T, "board"), ("꼬치가 나온 데", SK_AN + SK_BACK, "gap")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], old=[*desk, lb], new=[bb, pb], text=[(0, 6.0 + ay, "책상에 뒤집어 놓은 레버")]),
        dict(cap=T[3], old=desk + base, new=dsc, text=on),
        dict(cap=T[4], old=desk + base + dsc, new=[lev, *pin, circ(RHP, P)], text=on),
        dict(cap=T[5], old=[*desk, mir(base_plan()), circ(RJC, (-C[0], C[1])), circ(RJP, (-P[0], P[1]))], new=bars, arrows=[(-C[0] - 45.0, C[1], -C[0] - 13.0, C[1]), (-P[0] - 62.0, P[1], -P[0] - 24.0, P[1])], text=[(0, 6.0 + ay, "책상에 뒤집어 놓고 뒤에서 본 모습")]),
        dict(cap=T[6], new=base[:1] + dsc[:2] + [lev]),
        dict(cap=T[7], old=base + dsc + [lev, *pin, circ(RHP, P)], spin=[(*C, RD + 5.0, 150, 210)]),
        dict(cap=T[8], old=base + dsc + [lev, *pin, circ(RHP, P)], spin=[(*C, RD + 5.0, 150, 210)], arrows=[(*pol(LB - 6.0, t + BAR + 12.0, P), *pol(LB - 6.0, t + BAR + 3.0, P))]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 따로 적지 않은 것은 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(PHI0)
    pr = lambda f_, m: dict(kind="print", file=f"281-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B]),
        dict(text=T[2], add=[pr("lever", mv["레버"]), pr("pin", mv["핀 조각"])]),
        dict(text=T[3], add=[pr("base", st["받침판"]), pr("disc", mv["원판"]), pr("discstud", st["원판 못"])]),
        dict(text=T[4], add=[pr("leverstud", st["레버 못"])]),
        dict(text=T[5], add=[sk(SK_C, "원판 못", st["원판 못 빗장"]), sk(SK_P, "레버 못 위", st["레버 못 위 빗장"]), sk(SK_P, "레버 못 아래", st["레버 못 아래 빗장"])]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
