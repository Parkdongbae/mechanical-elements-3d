# 204 비스듬한 축의 구름 접촉 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m204.ts, 설계표 docs/mm507-sheets/204.md.
# 원문: 한 축에서 그에 비스듬히(엇갈리게) 놓인 다른 축으로 회전을 구름 접촉으로 전한다. 가운데가 잘록한 두 롤러(쌍곡면)가 곧은 선 하나를 따라 맞닿아 구른다.
#
# 원본 비율 그대로(1.6배): 목 반지름 0.22·반 길이 0.815·축이 기운 각 15도(두 축 사이 30도), 두 롤러 같은 크기, 표시 줄(모선) 12개.
# 원본과 다르게 한 것: 원본을 판 위에서 통째로 반 바퀴 돌려 놓음(위아래·왼오른이 함께 바뀜 → 엇갈린 쪽은 원본·판화와 같음). 손잡이로 돌리는 롤러가 아래, 끌려 도는 롤러가 위.
#   까닭: 원본의 축받이는 자리가 굳어 있어 출력 오차만큼 롤러가 떨어지거나 끼임. 끌려 도는 롤러를 위에 얹으면 제 무게로 늘 닿고, 그 무게를 닿는 줄이 받으므로 축에는 마찰이 거의 안 걸림.
#   (끌려 도는 롤러를 아래에서 밀어 올리면 미는 힘을 아무리 키워도 끄는 힘이 막는 마찰의 4.5배를 못 넘음: 닿는 힘을 축 꼬치가 다 받기 때문. 지금은 닿는 힘과 상관없이 5배 넘음)
# 이가 없으므로 끌려 도는 롤러는 닿는 줄 방향의 미끄럼 마찰 때문에 조금 늦게 돎(셈: follow()). 축 마찰이 0 이어도 목 한 점이면 cos30 = 0.866 배. 원본 표의 1:1 은 그 마찰이 없다고 본 값.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
#   아래 축(손잡이) 방향 D2 = (cos15, 0, -sin15), 손잡이는 오른쪽 끝(뒤판에 가까운 쪽). 위 축 방향 D1 = (cos15, 0, sin15).
import io
import itertools
import math
import re
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 204
NAME = "비스듬한 축의 구름 접촉"
MODEL = "m204"
DEG = math.pi / 180

# ═════════════════ 원본 비율 ═════════════════
SC = 80.0                                         # 모델 1 단위 = 80 mm(다른 번호의 1.6배)
AL = 15.0 * DEG
CA, SA = math.cos(AL), math.sin(AL)
A = 0.22 * SC                                     # 17.6: 목 반지름 = 접촉선에서 두 축까지
UE = 0.815 * SC                                   # 65.2: 롤러 반 길이
RE = math.sqrt(A * A + (UE * math.tan(AL)) ** 2)  # 24.8: 끝 반지름
D1, D2 = np.array([CA, 0, SA]), np.array([CA, 0, -SA])       # 위 축, 아래 축
E1, E2 = np.array([-SA, 0, CA]), np.array([SA, 0, CA])       # 두 축에 직각인 수평 방향(앞쪽)

# ═════════════════ 자리 ═════════════════
YD = 60.0                                         # 아래 축(손잡이로 돌림) 높이
YC, YF = YD + A, YD + 2 * A                       # 접촉선 77.6, 위 축 95.2
RS = K.SKEWER_D / 2
# 롤러
SHELL, HUB_T, WEB, N_WEB = 2.45, 2.05, 2.05, 5
GRV_D, GRV_W, GRV_W0 = 0.4, 1.2, 2.2              # 표시 줄(모선) 홈
HEX, HEX_C, HEX_R = 11.5, 0.12, 6.35              # 굴대 육각(마주 보는 변 사이), 한쪽 틈, 깎아 낸 모서리의 반지름
HUB_D = (HEX + 2 * HEX_C) / math.sqrt(3) + HUB_T
HUB_F = K.FIT_D / 2 + HUB_T
# 굴대
CLR = 0.15
J_H, J_E = 6.5, 5.5                               # 손잡이 쪽 굴대, 끝 쪽 굴대 반지름
WG, WT, BOSS = 1.2, 10.0, 0.6                     # 롤러 끝과 벽 사이, 벽 두께, 벽 안쪽에 돋운 둥근 테(롤러 끝이 가운데 가까이만 닿아 비비게)
BOSS_R = 9.0
W0, W1 = UE + WG, UE + WG + WT                    # 벽 안쪽·바깥 면(아래 축을 따라 잰 거리)
D_W0 = W1 + 0.6                                   # 손잡이판
D_T, D_R, KNOB_R = 11.0, 23.5, 18.5
D_W1 = D_W0 + D_T
SK_KN, SK_PIN, SK_AX, SK_STOP, SK_AN = 25, 20, 25, 25, 15
KN0 = D_W0 + 3.0
TIPW = KN0 + SK_KN
FING_D, FING_L, FING_NEED, TIP = 16.0, 15.0, 13.2, 60.0
ZC = math.ceil(((KNOB_R + FING_D / 2) * CA + TIPW * SA + FING_NEED) * 2) / 2 + 0.0   # 손가락이 뒤판에서 13.2
PIN_W = W1 + 0.4 + RS                             # 굴대 끝을 가로지르는 꼬치
W_END = PIN_W + K.FIT_D / 2 * math.sqrt(2) + 2.1
# 위 롤러의 축 꼬치(양 끝에 하나씩)와 그것을 받는, 앞이 트인 홈. 로컬: u = 위 축 방향, v = 앞쪽(E1)
NUB = 73.0                                        # 꼬치 끝을 받는 뾰족점(축 한가운데)
AX_TIP = 72.5                                     # 축 꼬치 끝(뾰족점과 0.5 틈)
AX_DEEP = SK_AX - (AX_TIP - UE)                   # 17.7: 롤러 속에 박힌 깊이
F0, SLOT_E, F1 = 66.0, 73.8, 77.3                 # 홈 벽 안쪽 면, 홈이 막히는 곳, 바깥 면
SL_V = RS + 0.3                                   # 홈 바닥(뒤쪽 면)까지
DN, UP = 1.5, 2.0                                 # 위 롤러가 내려가고 올라갈 수 있는 거리
SL_LO, SL_HI = RS + DN, RS + UP + 0.3
STOP_U, STOP_V = 70.9, 2 * RS + 0.3               # 홈 앞을 막는 세로 꼬치
FV = STOP_V + K.FIT_D / 2 * math.sqrt(2) + 2.4    # 홈 벽의 앞 끝
FB, FT = YF - SL_LO - 6.0, YF + SL_HI + 8.0       # 홈 벽의 밑과 위
STOP_Y0 = FB + 0.3
WD = 14.5                                         # 왼쪽 아래 벽이 굴대 가운데에서 내려온 높이(뒤쪽)
Z_PL = 6.0
SK_BACK = -8.0
H_AN = ("C3", "P3", "F11", "P11")

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1
LOCK_GOOD = LOCK_NEED * 1.1                       # 0.847
TOL_V = 0.01
RHO, RHO_W, GR = 1.24e-3, 0.7e-3, 9.81e-3         # g/mm3, 꼬치, N/g


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def tf(m, cols, t=(0, 0, 0)):
    """로컬 세 축이 가는 방향 cols, 옮김 t"""
    M = np.column_stack([*cols, t])
    return m.transform([list(map(float, r)) for r in M])


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def tear(r, c=(0.0, 0.0)):
    """첫 축 + 쪽(조립에서 앞, 뽑을 때 위)이 뾰족한 눈물 모양: 옆으로 뚫는 구멍을 서포트 없이"""
    k = r * math.sqrt(0.5)
    rr = r / math.cos(math.pi / 256)
    return affinity.translate(unary_union([Point(0, 0).buffer(rr, 64), Polygon([(k, -k), (r * math.sqrt(2), 0), (k, k)])]), *c)


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] <= q[i + 3] + gap and q[i] <= p[i + 3] + gap for i in range(3))


def hit(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


EY = np.array([0.0, 1.0, 0.0])
EZ, EX = np.array([0.0, 0.0, 1.0]), np.array([1.0, 0.0, 0.0])
PD, PF = np.array([0.0, YD, ZC]), np.array([0.0, YF, ZC])
FD = (E2, EY, -D2)                                # 아래 축 틀: 로컬 -z 가 손잡이 쪽(오른쪽)
FF = (np.cross(EY, D1), EY, D1)                   # 위 축 틀(로컬 z → D1)


def put_d(m, th=0.0, dw=0.0, dv=0.0, dy=0.0):
    """아래 축 부품: th = 오른쪽(손잡이 쪽)에서 보아 시계 방향으로 돈 각(도). dw 는 손잡이 쪽 +"""
    return tf(m.rotate((0, 0, th)), FD, PD + dw * D2 + dv * E2 + dy * EY)


def put_f(m, th=0.0, du=0.0, dv=0.0, dy=0.0):
    """위 축 부품: th = 아래 롤러와 구르며 따라 도는 쪽 +"""
    return tf(m.rotate((0, 0, th)), FF, PF + du * D1 + dv * E1 + dy * EY)


def slab(g, a0, a1, d, e):
    """(앞쪽 v, 높이 y) 평면 모양을 축 방향 d 로 a0~a1 민 입체. e = 앞쪽 방향"""
    m = K.prism(g, a0, a1)
    return tf(m, (e, EY, np.cross(e, EY)), (0, 0, ZC)) if np.dot(np.cross(e, EY), d) > 0 else tf(K.prism(g, -a1, -a0), (e, EY, np.cross(e, EY)), (0, 0, ZC))


def half_space(d, a):
    """축 방향 d 로 a 까지(그 안쪽)"""
    return tf(mf.Manifold.cube((800, 800, 800)).translate((-400, -400, -800)), (np.cross(EY, d), EY, d), np.array([0, 0, ZC]) + a * d)


# ═════════════════ 롤러 ═════════════════
def r_of(u, off=0.0):
    return math.sqrt(A * A + (u * math.tan(AL)) ** 2) - off


def hyper(off=0.004, n=97, seg=192, ext=0.0):
    us = np.linspace(-UE - ext, UE + ext, n)
    pts = [(0.0, -UE - ext)] + [(r_of(u, off), u) for u in us] + [(0.0, UE + ext)]
    return mf.Manifold.revolve(mf.CrossSection([[(float(a), float(b)) for a, b in pts]]), seg)


def ruling(k, w):
    """k 번째 모선을 따라가는 폭 w 의 얇은 판(겉에서 GRV_D 깊이 층과 겹친 곳만 파냄). 두 롤러의 모선은 로컬에서 같은 꼴"""
    s = UE / CA + 3
    b = mf.Manifold.cube((w, 6.0, 2 * s)).translate((-w / 2, A - 3.0, -s))
    ex = np.array([CA, 0, SA])                    # 모선에 직각이고 겉면에 나란한 쪽
    ez = np.array([-SA, 0, CA])                   # 모선 방향
    return tf(b, (ex, EY, ez)).rotate((0, 0, 30.0 * k))


@lru_cache(None)
def roller(drive):
    """속을 비운 쌍곡면: 겉껍질 + 살 5장 + 가운데 관. 어느 높이에서도 단면이 이어져 서포트 없이 섬.
    drive: 가운데가 육각 구멍(아래 롤러). 아니면 양 끝에 꼬치 구멍(위 롤러, 가운데는 꽉 참)"""
    out, inn = hyper(), hyper(SHELL, ext=2.0)
    hub = HUB_D if drive else HUB_F
    keep = [mf.Manifold.cylinder(2 * UE + 8, hub, hub, 64).translate((0, 0, -UE - 4))]
    for k in range(N_WEB):
        keep.append(mf.Manifold.cube((RE + 2, WEB, 2 * UE + 8)).translate((0, -WEB / 2, -UE - 4)).rotate((0, 0, 18.0 + 360.0 * k / N_WEB)))
    m = out - (inn - mf.Manifold.batch_boolean(keep, mf.OpType.Add))
    m = m - (mf.Manifold.batch_boolean([ruling(k, GRV_W0 if k == 0 else GRV_W) for k in range(12)], mf.OpType.Add) - hyper(GRV_D + 0.004, ext=2.0))
    if drive:
        return m - K.prism(K.hex_shape(across=HEX + 2 * HEX_C), -UE - 1, UE + 1)
    f = K.FIT_D / 2
    m = m - _cyl(f, UE - AX_DEEP, UE + 1)                         # 위쪽(뽑을 때) 구멍
    return m - _cyl(f, -UE - 1, -UE + AX_DEEP) - mf.Manifold.cylinder(f, f, 0.0, 64).translate((0, 0, -UE + AX_DEEP - 0.001))   # 아래쪽 구멍의 천장은 원뿔


# ═════════════════ 굴대 + 손잡이판 ═════════════════
def hex_bar():
    """모서리를 둥글게 깎은 육각(손잡이 쪽 굴대를 가늘게 하려고)"""
    return K.hex_shape(across=HEX).intersection(circ(HEX_R))


@lru_cache(None)
def crank():
    """로컬 z = 아래 축을 따라 잰 거리(- 쪽이 손잡이). 손잡이판을 바닥에 놓고 세워 뽑음"""
    m = _cyl(D_R, -D_W1, -D_W0, n=128) + _cyl(J_H + 2.0, -D_W0 - 0.1, -W1 - 0.2) + _cyl(J_H, -W1 - 0.3, -W0 + 0.6, n=128)
    m = m + K.prism(hex_bar(), -W0 + 0.5, UE + 0.1) + _cyl(J_E, UE, W_END, n=96)
    m = m - _cyl(K.FIT_D / 2, -D_W1 - 1, -KN0, 0, KNOB_R)
    m = m - mf.Manifold.cylinder(2.41, K.FIT_D / 2 + 0.01, 0.3, 48).translate((0, KNOB_R, -KN0 - 0.01))
    g = tear(K.FIT_D / 2)                          # 끝을 가로지르는 구멍(뽑을 때 위 = +z)
    return m - tf(K.prism(g, -14, 14), ((0, 0, 1), (0, 1, 0), (1, 0, 0)), (0, 0, PIN_W))


def knob_local():
    return _cyl(RS, -TIPW, -KN0, 0, KNOB_R, 32)


def pin_local():
    return tf(_cyl(RS, -SK_PIN / 2, SK_PIN / 2, n=32), ((0, 0, 1), (0, 1, 0), (1, 0, 0)), (0, 0, PIN_W))


def axle_local(s):
    """위 롤러의 축 꼬치. s = +1 오른쪽, -1 왼쪽"""
    a, b = sorted((s * (AX_TIP - SK_AX), s * AX_TIP))
    return _cyl(RS, a, b, n=32)


# ═════════════════ 틀(한 몸) ═════════════════
def drive_walls():
    """아래 축(굴대)이 지나는 두 벽의 옆모습 (앞쪽 v, 높이 y). 손잡이 쪽 벽은 위로 이어져 오른쪽 홈 벽을 받침"""
    b, t = YD - 11.0, YD + 11.0
    right = Polygon([(-95, b), (11, b), (17, YD - 5), (17, YD + 6), (24, FB), (60, FB), (60, FT), (-95, FT)])
    left = Polygon([(-95, YD - WD), (-22, YD - WD), (-14, b), (17, b), (17, YD + 7.9), (-12, YD + 7.9), (-18, t), (-95, t)])     # 앞쪽 위는 위 롤러가 들어오는 길
    return right, left


def slot_cut(s):
    """앞이 트인 홈에서 뾰족점을 남긴 것 + 막이 꼬치 구멍. s = +1 오른쪽"""
    c = slab(box(-SL_V, YF - SL_LO, 60, YF + SL_HI), *sorted((s * (F0 - 2), s * SLOT_E)), D1, E1)
    nub = tf(mf.Manifold.cylinder(SLOT_E - NUB + 0.1, 0.8, 0.8 + 1.8 * (SLOT_E - NUB + 0.1), 32).translate((0, 0, NUB)), (s * E1, EY, s * D1) if s < 0 else FF, PF)
    p = np.array([0, 0, ZC]) + s * STOP_U * D1 + STOP_V * E1
    hole = tf(K.prism(tear(K.FIT_D / 2), FB - 1, FT + 1), (EZ, EX, EY), (p[0], 0, p[2]))
    if s < 0:                                      # 왼쪽 홈 바닥은 롤러 쪽으로 올라가는 비탈: 마지막 층이 실처럼 얇아지지 않게 끝 2 mm 를 평평하게
        z0 = ZC - (F0 + 2.4) * SA - SL_V * CA
        c = c + (slab(box(-SL_V - 3, YF - SL_LO, 60, YF + SL_HI), -F0 - 4.0, -F0 + 2, D1, E1) ^ mf.Manifold.cube((400, 400, 200)).translate((-200, 0, z0)))
    return (c - nub) + hole


def stop_skewer(s):
    p = np.array([0, 0, ZC]) + s * STOP_U * D1 + STOP_V * E1
    return tf(_cyl(RS, STOP_Y0, STOP_Y0 + SK_STOP, n=32), (EZ, EX, EY), (p[0], 0, p[2]))


@lru_cache(None)
def frame():
    rt, lf = drive_walls()
    front = lambda m, z: m ^ mf.Manifold.cube((600, 400, 600)).translate((-300, -100, z - 600))   # noqa: E731  앞 끝 모서리를 뒤판과 나란히
    low = box(-95, 0, 90, FB - 0.01)
    R = front(slab(rt.intersection(low), W0, W1, D2, E2), ZC - W1 * SA + 17.0 * CA - 0.7) + slab(rt.difference(low.buffer(-0.02)), W0, W1, D2, E2)
    sl = box(-95, FB, FV + 6, FT)                                  # 홈 벽의 옆모습
    R = (R + (slab(sl, F0, F1, D1, E1) ^ half_space(D2, W1))) ^ half_space(D1, F1)
    zf = lambda s: ZC + s * (F0 if s > 0 else F1) * SA + FV * CA    # noqa: E731
    R = front(R, zf(1))
    L = front(slab(lf, -W1, -W0, D2, E2), ZC + W0 * SA + 17.0 * CA - 0.7) + front(slab(sl, -F1, -F0, D1, E1), zf(-1))
    for s in (1, -1):
        c = mf.Manifold.cylinder(BOSS + 0.5, BOSS_R + 2.2, BOSS_R, 96).translate((0, 0, -W0 - 0.5)) if s > 0 else mf.Manifold.cylinder(BOSS + 0.5, BOSS_R, BOSS_R + 2.2, 96).translate((0, 0, W0 - BOSS))
        c = put_d(c) ^ mf.Manifold.cube((400, 18.6 if s < 0 else 60, 400)).translate((-200, YD - 10.8, 0))
        if s > 0:
            R = R + c
        else:
            L = L + c
    # 위 롤러 끝이 앞에서 들어오는 길
    for s in (1, -1):
        q = _cyl(RE + 1.0, *sorted((s * (UE - 14), s * F0)), n=128)
        rel = mf.Manifold.batch_hull([put_f(q, dv=v, dy=h) for v in (0, 120) for h in (-DN, UP)])
        if s > 0:
            R = R - rel
        else:
            L = L - rel
    m = (L + R) ^ mf.Manifold.cube((400, FT - YD + WD - 0.1, 400)).translate((-200, YD - WD + 0.05, 0))     # 판과 겹치는 면이 어긋나지 않게 0.05 안으로
    # 뒤 판
    pl = unary_union([box(-99, YD - WD, 63, YD + 11), box(-63, YD - 11, 63, FT)]).difference(box(-42, YD - 1, 44, FT - 11).buffer(-4).buffer(4))
    for h in H_AN:
        x, y = K.hole(h)
        pl = pl.union(circ(8, (x, y))).union(box(x - 8, min(y, YD), x + 8, max(y, YD) if y < YD else y))
    m = m + K.prism(pl.buffer(2).buffer(-2).simplify(0.02), 0, Z_PL)
    m = m - slot_cut(1) - slot_cut(-1)
    for rr, e in ((J_H + CLR, 1), (J_E + CLR, -1)):
        # 비스듬히 뚫린 굴대 구멍: 둥근 구멍에, 앞뒤로 뾰족하고 마루가 수평인 홈을 더함(지붕은 서포트 없이, 어느 층에서도 얇은 조각이 안 생김)
        k, d = rr * math.sqrt(0.5), (WT / 2 + 1) * SA
        q = Polygon([(-rr * math.sqrt(2) - d, 0), (-k - d, -k), (k + d, -k), (rr * math.sqrt(2) + d, 0), (k + d, k), (-k - d, k)])
        c = PD + e * (W0 + W1) / 2 * D2
        m = m - slab(circ(rr / math.cos(math.pi / 256), (0, YD)), *sorted((e * (W0 - 1), e * (W1 + 1))), D2, E2)
        m = m - tf(K.prism(q, c[0] - 9, c[0] + 9), ((0, 0, 1), (0, 1, 0), (-1, 0, 0)), (2 * c[0], c[1], c[2]))
    for h in H_AN:
        m = m - _cyl(K.FIT_D / 2, -1, Z_PL + 1, *K.hole(h)) - _cyl(K.FIT_D / 2 + 1.5, Z_PL, 30, *K.hole(h))
    for e in (1e-3, 2e-3, 4e-3, 8e-3, 1.2e-2, 1.6e-2):     # 저장한 STL 에서 점이 겹쳐 생기는 실금이 없을 때까지 아주 조금 다듬음
        q = m.simplify(e)
        if _watertight(q):
            return q
    return m


# ═════════════════ 조립 자세 ═════════════════
PEG = (SK_BACK, SK_BACK + SK_AN)


@lru_cache(None)
def statics():
    b0, b1 = K.BOARD_X
    board = mf.Manifold.cube((b1 - b0, K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((b0, K.BOARD_Y[0], -K.BOARD_T))
    for h in H_AN:
        board = board - _cyl(K.FIT_D / 2, -7, 1, *K.hole(h))
    d = {"틀": frame(), "뒤판": board, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)) - board}
    for i, h in enumerate(H_AN):
        d[f"틀 꼬치 {i + 1}"] = _cyl(RS, *PEG, *K.hole(h), 32)
    d["왼 막이 꼬치"], d["오른 막이 꼬치"] = stop_skewer(-1), stop_skewer(1)
    return d


def movers(th, tf_=None, dy=0.0):
    """th = 손잡이가 돈 각(오른쪽에서 보아 시계 방향, 도), tf_ = 위 롤러가 돈 각. 둘 다 0 이면 넓은 홈끼리 맞닿음. dy = 위 롤러가 들린 높이"""
    t = 180.0 + (th if tf_ is None else tf_)
    return {"아래 롤러": put_d(roller(True), th), "굴대": put_d(crank(), th), "손잡이 꼬치": put_d(knob_local(), th), "굴대 끝 꼬치": put_d(pin_local(), th),
            "위 롤러": put_f(roller(False), t, dy=dy), "왼 축 꼬치": put_f(axle_local(-1), t, dy=dy), "오른 축 꼬치": put_f(axle_local(1), t, dy=dy)}


def all_solids(th=0.0):
    return {**statics(), **movers(th)}


# ═════════════════ 무게 ═════════════════
@lru_cache(None)
def loads():
    """(위 롤러와 축 꼬치 N, 아래 롤러와 굴대와 꼬치 N). 롤러는 벽이 2 mm 남짓이라 속 채움과 거의 상관없이 꽉 참"""
    sk = lambda n: math.pi * RS ** 2 * n * RHO_W * GR   # noqa: E731
    return vol(roller(False)) * RHO * GR + sk(2 * SK_AX), (vol(roller(True)) + vol(crank())) * RHO * GR + sk(SK_KN + SK_PIN)


def fric_arm(mu):
    """둥근 축에서 마찰이 드는 팔: 마찰각의 사인"""
    return mu / math.sqrt(1 + mu * mu)


# ═════════════════ 닿는 줄의 마찰(쌍곡면 둘이 곧은 선으로 닿아 미끄러지며 구름): 줄 위 점마다 세 방향 힘을 더함 ═════════════════
R_NUB = 1.0                                       # 꼬치 끝이 뾰족점(끝 반지름 0.8)에 닿는 반지름, 넉넉히
S_END = UE / CA
SS = np.linspace(-S_END, S_END, 401)
RU = np.stack([SS, np.full_like(SS, -A), 0 * SS], 1)          # 위 축에서 닿는 점까지
RL = np.stack([SS, np.full_like(SS, A), 0 * SS], 1)           # 아래 축에서
NOR = np.stack([0 * SS, np.full_like(SS, A * CA), SS * SA], 1)
NOR = NOR / np.linalg.norm(NOR, axis=1)[:, None]              # 겉면에 직각(줄 끝에서는 46도 기욺)
MUS4 = (0.2, 0.3, 0.5, 0.77)
SPREADS = ("허리 한 점", "고르게", "양 끝", 21.0, -21.0)       # 닿는 힘이 나뉘는 꼴. 숫자는 한쪽으로 쏠린 거리


@lru_cache(None)
def spread(c):
    n = np.ones_like(SS)
    if c == "허리 한 점":
        n = np.where(np.abs(SS) < 1.0, 1.0, 0.0)
    elif c == "양 끝":
        n = np.where(np.abs(SS) > S_END - 1.0, 1.0, 0.0)
    elif c != "고르게":
        n = np.clip(1 + 3 * c * SS / S_END ** 2, 0, None)
    return n / n.sum()


@lru_cache(None)
def follow(k, mu, ma, c, sg=-1, push=0.0):
    """위 롤러가 아래의 k 배로 돌 때(0 이면 멈춤). mu = 닿는 줄의 마찰, ma = 축 꼬치·꼬치 끝의 마찰, push = 위에서 누르는 힘.
    sg = -1: 홈에서 위아래로 드는 마찰이 위 롤러를 들어 올리는 쪽, +1: 내리누르는 쪽.
    돌려줌 dict(닿는 힘 N, 끄는 돌림힘, 막는 돌림힘, 아래 롤러를 막는 돌림힘, 축 방향으로 미는 힘)"""
    n = spread(c)[:, None]
    rel = np.cross(D2, RL) + k * np.cross(D1, RU)              # 아래 겉면이 위 겉면에 대해 가는 빠르기
    t = rel / np.linalg.norm(rel, axis=1)[:, None]
    F = n * (NOR + mu * t)                                     # 수직 힘 1 일 때 위 롤러가 받는 힘
    f = F.sum(0)
    m = float((F @ E1 * SS).sum()) / STOP_U                    # 두 끝 홈으로 나뉘는 옆 힘
    a, b = float(f @ E1) / 2 + m / 2, float(f @ E1) / 2 - m / 2
    side, ax = abs(a) + abs(b), abs(float(f @ D1))
    # 위아래 마찰: 돌고 있으면 앞·뒤에 닿은 쪽의 부호대로(양 끝이 반대면 서로 덜어 냄), 꼬치 끝은 돌아서 가운데가 0.3 어긋난 몫만. 멈춰 있으면 둘 다 통째로
    v = fric_arm(ma) * abs(a + b) + 0.4 * ma * ax if k > 0 else ma * (side + ax)
    N = (loads()[0] + push) / max(float(f[1]) - sg * v, 1e-3)
    perp, al = mu * n * t * (0, 1, 1), mu * n * t * (1, 0, 0)
    return dict(N=N, pull=-N * float(np.cross(RU, perp).sum(0) @ D1), hold=N * (float(np.cross(RU, al).sum(0) @ D1) + fric_arm(ma) * side * RS + ma * ax * R_NUB),
                load=N * abs(float(np.cross(RL, F).sum(0) @ D2)), thrust=N * ax, force=N * float(np.linalg.norm(f)))


@lru_cache(None)
def ratio(mu, ma, c, sg=-1):
    """위 롤러가 아래의 몇 배로 도나"""
    lo, hi = 0.0, 1.0
    q = follow(0.0, mu, ma, c, sg)
    if q["pull"] <= q["hold"]:
        return 0.0
    for _ in range(40):
        m = (lo + hi) / 2
        q = follow(m, mu, ma, c, sg)
        lo, hi = (m, hi) if q["pull"] > q["hold"] else (lo, m)
    return lo


@lru_cache(None)
def ratio_range():
    """(비 최소, 최대, 보통, 같은 마찰일 때 여유 {마찰: 최소}, 닿는 줄과 축의 마찰을 따로 골랐을 때 여유 최소와 그 마찰, 거기에 넓은 홈을 넘는 몫까지 더한 여유)"""
    ks, mg, mix, grv = [], {}, (99.0, 0, 0), 99.0
    for mu, ma, c in itertools.product(MUS4, MUS4, SPREADS):
        q = follow(0.0, mu, ma, c)
        g = q["pull"] / q["hold"]
        ks.append(ratio(mu, ma, c))
        mix = min(mix, (g, mu, ma))
        grv = min(grv, q["pull"] / (q["hold"] + q["N"] * GRV_W0 / 2))      # 넓은 홈에 걸터앉은 롤러가 홈 모서리를 넘을 때
        if mu == ma:
            mg[mu] = min(mg.get(mu, 99.0), g)
    return min(ks), max(ks), ratio(0.3, 0.3, "고르게"), mg, mix, grv


# ═════════════════ 손 힘 ═════════════════
MUS = (0.2, 0.3, 0.5)
W_FING = {"손잡이판 가까이": D_W1 + FING_L / 2, "가운데": TIPW - FING_L / 2, "꼬치 끝": TIPW}
R_THR = max(J_H + 2.0, BOSS_R)                    # 축 방향으로 버티는 턱(손잡이판 턱, 벽의 둥근 테)의 바깥 반지름


def fric_sum(fy, fz):
    """굴대가 구멍을 (위로 fy, 앞으로 fz) 미는 힘일 때 닿는 힘들의 합: 구멍 앞뒤가 V 홈이라 그쪽으로 밀면 두 모서리(45도)에 닿아 최대 1.41배"""
    f, d = math.hypot(fy, fz), math.atan2(abs(fy), abs(fz))
    return f * max(1.0, math.sqrt(2) * math.cos(d)) if d < math.pi / 4 else f


@lru_cache(None)
def bearings(uf, lat, cpl, down, w):
    """손이 손잡이 쪽 uf 에서 옆으로 lat, 비틀림 cpl 로 밀 때 두 구멍의 마찰 팔 합(마찰 1 일 때 돌림힘)의 최대.
    down = 위 롤러가 누르는 힘(치우쳐 한쪽에 65퍼센트까지), w = 아래쪽 부품 무게. 손 방향은 한 바퀴 다, 구멍은 어느 가장자리에 닿든"""
    best = 0.0
    for a in (W1, W0):
        for b in (W0, W1):
            rb = (lat * (uf - a) + cpl) / (a + b)
            ra = lat + abs(rb)
            for t in np.arange(0, 2 * math.pi, math.pi / 12):
                cy, cz = math.sin(t), math.cos(t)
                for q in (0.35, 0.65):
                    best = max(best, fric_sum(ra * cy - q * down - w / 2, ra * cz) * J_H + fric_sum(-rb * cy - (1 - q) * down - w / 2, rb * cz) * J_E)
    return best


@lru_cache(None)
def base_torque(mu):
    """손 힘과 상관없이 아래 롤러를 돌리는 데 드는 돌림힘(닿는 줄 + 축 방향으로 밀려 비비는 턱)과 굴대를 누르는 힘. 닿는 힘이 나뉘는 꼴 다섯, 마찰이 돕고 막는 쪽 모두"""
    qs = [follow(ratio(mu, mu, c, s), mu, mu, c, s) for c in SPREADS for s in (1, -1)]
    return max(q["load"] + mu * q["thrust"] * R_THR for q in qs), max(q["force"] for q in qs)


HANDS = [(nm, u, lb, d, ax) for nm, u in W_FING.items() for lb, d, ax in
         (("곧게", 0, 0), ("지름 쪽 15도", 15, 0), ("축 쪽 바깥 15도", 0, 1), ("축 쪽 안 15도", 0, -1))]


def hand_margin(mu, f, case):
    """손 힘 f 로 밀 때 남는 돌림힘(돌리는 힘 - 모든 마찰)"""
    _, u, _, d, ax = case
    c, s = math.cos(15 * DEG), math.sin(15 * DEG)
    tan = f * (c if d or ax else 1.0)
    lat, axi = (f, 0.0) if not ax else (f * c, f * s)
    t0, dn = base_torque(round(mu, 4))
    return tan * KNOB_R - mu * bearings(u, lat, axi * KNOB_R, dn, loads()[1]) - mu * axi * R_THR - t0


@lru_cache(None)
def lock_mu():
    """손 10 N 으로 더는 못 돌리기 시작하는 마찰 계수(모든 접촉이 같은 마찰)"""
    out = {}
    for case in HANDS:
        mu = 0.05
        while mu < 1.2 and hand_margin(mu, HAND, case) > 0:
            mu += 0.01
        out[case[0], case[2]] = mu
    return out


@lru_cache(None)
def need_hand(mu):
    """천천히 돌릴 때 드는 손 힘(가장 나쁜 손 자리)"""
    w = 0.0
    for case in HANDS:
        lo, hi = 0.0, 200.0
        for _ in range(30):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if hand_margin(mu, m, case) > 0 else (m, hi)
        w = max(w, hi)
    return w


@lru_cache(None)
def fast():
    """1초에 두 바퀴: (롤러가 구멍 틈과 둥글지 않은 몫만큼 치우쳐 돌 때 위 롤러를 흔드는 힘, 닿는 힘 최소, 반 바퀴 만에 그 빠르기로 올리는 돌림힘, 위 롤러를 끄는 힘 - 막는 힘 최소)"""
    w, e = 4 * math.pi, CLR + 0.3
    shake = loads()[0] / GR * 1e-3 * e * 1e-3 * w * w
    r = K.to_mesh(roller(False))
    acc = w * w / (2 * math.pi) * float(r.moment_inertia[2, 2]) * RHO * 1e-9 * 1e3
    qs = [follow(0.0, m, m, c) for m in MUS4 for c in SPREADS]
    return shake, min(q["N"] for q in qs), acc, min(q["pull"] - q["hold"] for q in qs)


# ═════════════════ 부러짐 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_props(poly_list):
    """glm 이 짬: [(점, +1 바깥 / -1 구멍)] → 단면 값"""
    As, Axs, Ays, Ixs, Iys, outer = [], [], [], [], [], []
    for ring, sign in poly_list:
        x, y = np.asarray(ring, float).T
        x2, y2 = np.roll(x, -1), np.roll(y, -1)
        cr = x * y2 - x2 * y
        k = sign * np.sign(cr.sum())
        As.append(0.5 * k * cr.sum())
        Axs.append(k * np.dot(cr, x + x2) / 6.0)
        Ays.append(k * np.dot(cr, y + y2) / 6.0)
        Ixs.append(k * np.dot(cr, y * y + y * y2 + y2 * y2) / 12.0)
        Iys.append(k * np.dot(cr, x * x + x * x2 + x2 * x2) / 12.0)
        if sign == 1:
            outer.append(np.asarray(ring, float))
    ar = sum(As)
    cx, cy = sum(Axs) / ar, sum(Ays) / ar
    ix, iy = sum(Ixs) - ar * cy * cy, sum(Iys) - ar * cx * cx
    p = np.vstack(outer)
    return dict(A=ar, cx=cx, cy=cy, Wx=ix / np.abs(p[:, 1] - cy).max(), Wy=iy / np.abs(p[:, 0] - cx).max())


def modulus(g):
    rs = []
    for p in K.D.polys(g):
        rs += [(np.array(p.exterior.coords)[:-1], 1)] + [(np.array(r.coords)[:-1], -1) for r in p.interiors]
    return section_props(rs)


@lru_cache(None)
def stress_rows():
    """[(이름, 응력, 한계)]. 경우: (가) 위 롤러를 손 50 N 으로 누른 채(줄 어디든, 한쪽 끝까지) 손잡이를 10 N 으로 가장 나쁜 쪽으로 밂
    (나) 위 롤러를 50 N 으로 들거나, 앞으로 당기거나, 축 방향으로 밂(한쪽 끝이 다 받을 때까지) (다) 롤러를 붙잡고 손잡이를 10 N 으로 돌림(되미는 힘 10 * 18.5 / 17.6)"""
    out = {}

    def put(nm, v, lim):
        if v > out.get(nm, (0, 0))[0]:
            out[nm] = (v, lim)
    span, fr = W0 + W1, frame()
    hx = modulus(hex_bar())
    wh = min(hx["Wx"], hx["Wy"])
    nk = {d: min(q["Wx"], q["Wy"]) for d in (True, False) for q in [modulus(K.D.man_slice(roller(d), 0.0))]}
    tq, mk = HAND * KNOB_R, HAND * (TIPW - W0)                     # 비틂, 손잡이 쪽 벽에서의 굽힘
    zd = {s: ZC - s * W1 * SA for s in (1, -1)}                    # 굴대 구멍의 앞뒤 자리(벽 바깥 면에서)
    zf = {s: ZC + s * STOP_U * SA for s in (1, -1)}
    side = {1: box(30, 0, 130, 200), -1: box(-130, 0, -30, 200)}
    zs = (Z_PL + 0.3, 15.0, 25.0, 35.0, 45.0, 60.0, 70.0, 80.0)
    low, high = box(-130, 0, 130, (YD + 11 + FB) / 2), box(-130, (YD + 11 + FB) / 2, 130, 200)
    for mu in (0.0,) + MUS:
        q = (HOLD + loads()[0]) * math.hypot(1, mu)                # 닿는 줄이 굴대를 누르는 힘
        grip = tq / A * math.hypot(1, mu)
        # 롤러는 굴대보다 훨씬 굳어 구멍 틈(0.24)만큼만 휘게 두고 나머지는 롤러 두 끝에서 받음. 센 쪽인 '길이에 고르게' 로 셈
        put("굴대 육각(층 사이)", math.hypot((max(q, grip) * (span / 4 - 2 * UE / 8) + mk / 2) / wh, 2 * tq / wh), LIM_X)
        put("굴대 육각의 손잡이 쪽 끝(층 사이)", math.hypot((q * 0.95 * (W0 + WT / 2 - UE + 2) + mk) / wh, 2 * tq / wh), LIM_X)
        put("굴대 손잡이 쪽(층 사이)", math.hypot((q * WT / 2 + mk) / _w(2 * J_H), tq / _w(2 * J_H)), LIM_X)
        net = 2 * J_E * J_E * math.pi / 2 - K.FIT_D * 2 * J_E
        put("굴대 끝의 꼬치 구멍(층 사이)", 2.5 * (HAND + mu * q) / net, LIM_X)
        put("굴대 끝 쪽(층 사이)", (q + HAND) * WT / 2 / _w(2 * J_E), LIM_X)
        for d in (True, False):                                    # 허리에서 닿고 롤러 한쪽 끝을 누를 때
            put(f"{'아래' if d else '위'} 롤러 허리(층 사이)", q * UE / nk[d], LIM_X)
        for s in (1, -1):
            for z in zs:
                g = K.D.man_slice(fr, z).intersection(side[s])
                whole = s > 0                                      # 오른쪽은 두 벽이 한 몸, 왼쪽은 따로
                parts = [(g, True, True)] if whole else [(g.intersection(low), True, False), (g.intersection(high), False, True)]
                for p, dr, fo in parts:
                    a, b = max(zd[s] - z, 0.0) if dr else 0.0, max(zf[s] - z, 0.0) if fo else 0.0
                    if p.is_empty or (a <= 0 and b <= 0):
                        continue
                    m = modulus(p)
                    v = [(1.4 * HAND + 0.95 * q) * a / m["Wx"] + HAND * a / m["Wy"], HOLD * b / m["Wx"] + HAND * a / m["Wy"], HOLD * b / m["Wy"] + HAND * a / m["Wx"]]
                    put(f"{'오른' if s > 0 else '왼'} 벽(층 사이)", max(v), LIM_X)
    w1, h1, h0 = F1 - F0, FT - YF - SL_HI, YF - SL_LO - FB
    put("홈 벽의 위 턱(층 사이, 위 롤러를 들 때)", HOLD * SL_V / (w1 * h1 ** 2 / 6), LIM_X)
    for nm, h in (("위", h1), ("아래", h0)):
        put(f"막이 꼬치를 잡는 {nm} 턱(층 사이, 위 롤러를 앞으로 당길 때)", 2.5 * HOLD / 2 / ((w1 - K.FIT_D) * h), LIM_X)
    put("홈의 막힌 끝(층 사이, 위 롤러를 축 쪽으로 밀 때)", HOLD * SL_V / ((h0 + h1 + SL_LO + SL_HI) * (F1 - SLOT_E) ** 2 / 6), LIM_X)
    put("위 롤러의 축 꼬치", HOLD * ((F0 + AX_TIP) / 2 - UE + 2.0) / _w(K.SKEWER_D), LIM_SK)
    put("막이 꼬치", HOLD * (SL_HI + SL_LO + 2.0) / 4 / _w(K.SKEWER_D), LIM_SK)
    put("손잡이 꼬치", HAND * (TIPW - D_W1) / _w(K.SKEWER_D), LIM_SK)
    return out


def peg_pull_multi(poly, pegs, loads_):
    """n134 의 셈: 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치가 받는 가장 큰 뽑는 힘"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    fz = sum(F[2] for _, F in loads_)
    best = fz / len(pegs) if fz > 0 else 0.0
    for p, q in zip(pts, pts[1:] + pts[:1]):
        a, b = np.array([*p, 0.0]), np.array([*q, 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads_)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(d * d for d in ds)
        best = max(best, M * max(ds) / den if den > 0 else float("inf"))
    return best


@lru_cache(None)
def anchor_pull():
    poly = Polygon(K.D.man_slice(frame(), 0.1).convex_hull.simplify(0.3))
    pegs = [K.hole(h) for h in H_AN]
    g = [((0.0, YD, ZC), (0.0, -sum(loads()), 0.0))]               # 부품 무게
    dirs = [np.array(v, float) / np.linalg.norm(v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    pts = {"손잡이": [tuple(PD + TIPW * D2 + KNOB_R * (math.cos(a) * EY + math.sin(a) * E2)) for a in np.arange(0, 2 * math.pi, math.pi / 6)],
           "위 롤러": [tuple(PF + u * D1 + r_of(u) * v) for u in (-UE, 0, UE) for v in (E1, EY)], "아래 롤러": [tuple(PD + u * D2 + r_of(u) * E2) for u in (-UE, 0, UE)],
           "벽 앞 끝": [tuple(PF + s * F1 * D1 + FV * E1) for s in (1, -1)]}
    return {k: max(peg_pull_multi(poly, pegs, g + [(p, tuple(HAND * d))]) for p in v for d in dirs) for k, v in pts.items()}


# ═════════════════ 입체로 보는 검사 ═════════════════
@lru_cache(None)
def contact():
    """접촉선 위 41곳에서 두 롤러 겉면까지의 거리(입체를 잘라 잼): (위 최대 틈, 아래 최대 틈, 선 밖 5 mm 에서 벌어진 최소)"""
    near = mf.Manifold.cube((200, 12, 20)).translate((-100, YC - 6, ZC - 10))      # 닿는 줄 둘레만 남겨 빠르게
    up, lo = (tf(m ^ near, ((0, 0, 1), (0, 1, 0), (-1, 0, 0))) for m in (put_f(roller(False), 15.0), put_d(roller(True), 15.0)))
    S_ = UE * CA - RE * SA - 0.5
    gu, gl, far = [], [], []
    for x in np.linspace(-S_, S_, 41):
        a, b = K.D.man_slice(up, x), K.D.man_slice(lo, x)          # (-z, y) 단면
        ln = LineString([(-ZC, YC - 30), (-ZC, YC + 30)])
        gu.append(a.intersection(ln).bounds[1] - YC)
        gl.append(YC - b.intersection(ln).bounds[3])
        for d in (-5.0, 5.0):
            l2 = LineString([(-ZC + d, YC - 30), (-ZC + d, YC + 30)])
            far.append(a.intersection(l2).bounds[1] - b.intersection(l2).bounds[3])
    return (min(gu), max(gu)), (min(gl), max(gl)), min(far)


@lru_cache(None)
def rulings():
    """표시 줄 12개가 접촉선에 오는지: 30도마다 접촉선이 홈 속에 있음(두 롤러). (맞은 수, 홈 깊이 최소, 넓은 홈끼리 만날 때 두 홈의 폭)"""
    ok, dep, wide = 0, 9.0, []
    for k in range(12):
        mv = movers(30.0 * k)
        for s, m in ((1, mv["위 롤러"]), (-1, mv["아래 롤러"])):
            q = tf(m, ((0, 0, 1), (0, 1, 0), (-1, 0, 0)))
            ds = []
            for x in (-50.0, -20.0, 0.0, 20.0, 50.0):
                g = K.D.man_slice(q, x)
                b = g.intersection(LineString([(-ZC, YC - 30), (-ZC, YC + 30)])).bounds
                ds.append(b[1] - YC if s > 0 else YC - b[3])
                if k == 0 and x == 0.0:
                    wide.append(sum(g.intersection(LineString([(-ZC + d, YC), (-ZC + d, YC + s * 0.25)])).is_empty for d in np.arange(-3, 3.01, 0.1)) * 0.1)
            dep = min(dep, min(ds))
            ok += min(ds) > GRV_D * 0.7
    return ok, dep, wide


@lru_cache(None)
def nominal_overlaps():
    worst, who, st = 0.0, "", statics()

    def see(v, w):
        nonlocal worst, who
        if v > worst:
            worst, who = v, w
    ks = list(st)
    for i, k in enumerate(ks):
        for q in ks[i + 1:]:
            see(hit(st[k], st[q]), f"{k}와 {q}")
    kr = ratio_range()[2]
    for j in range(36):
        mv = movers(10.0 * j, 10.0 * j * kr)
        ks = list(mv)
        for i, k in enumerate(ks):
            for q, m in [(q, mv[q]) for q in ks[i + 1:]] + list(st.items()):
                see(hit(mv[k], m), f"{k}와 {q}, {10 * j}도")
    return worst, who


AX_NM = ("왼 축 꼬치", "오른 축 꼬치")


def upper(du=0.0, dv=0.0, dy=0.0, th=0.0, pit=0.0, yaw=0.0):
    """위 롤러와 축 꼬치를 한 덩어리로 옮긴 것(꼬치는 롤러에 꼭 끼어 함께 움직임). pit·yaw = 양 끝이 위아래·앞뒤로 어긋난 각(도)"""
    r = lambda m: put_f(m.rotate((0, 0, th)).rotate((pit, yaw, 0)), du=du, dv=dv, dy=dy)   # noqa: E731
    return [r(roller(False)), r(axle_local(-1)), r(axle_local(1))]


@lru_cache(None)
def play_hits():
    """틈만큼 밀리고 기운 자세의 겹침 최대"""
    st, w, who = statics(), 0.0, ""

    def see(ms, others, nm):
        nonlocal w, who
        v = max([hit(m, o) for m in ms for o in others] or [0.0])
        if v > w:
            w, who = v, nm
    fix = [st["틀"], st["왼 막이 꼬치"], st["오른 막이 꼬치"]]
    for th in (0.0, 45.0):
        for dw in (-0.18, 0.35):
            see([put_d(crank(), th, dw=dw), put_d(pin_local(), th, dw=dw)], [st["틀"]], "굴대 축 방향")
        for dv, dy in ((0.14, 0), (-0.14, 0), (0, 0.14), (0, -0.14)):
            see([put_d(crank(), th, dv=dv, dy=dy)], [st["틀"]], "굴대 옆")
        for dw in (-WG + BOSS + 0.05, WG - BOSS - 0.05):
            see([put_d(roller(True), th, dw=dw)], fix + upper(dy=0.3), "아래 롤러 축 방향")
    for dy in (-DN + 0.02, -0.7, 0.0, 1.0, UP):
        for du, dv in ((0, 0), (0.45, 0), (-0.45, 0), (0, 0.27), (0, -0.27), (0.45, 0.27), (-0.45, -0.27)):
            see(upper(du, dv, dy), fix, f"위 롤러 {dy:g}")
    for pit, yaw in ((1.0, 0), (-1.0, 0), (0, 0.2), (0, -0.2)):
        see(upper(pit=pit, yaw=yaw), fix, "위 롤러 기울기")
    return w, who


@lru_cache(None)
def travel():
    """실제 입체에서 위 롤러가 내려가고 올라갈 수 있는 거리(아래 롤러가 없다고 볼 때)"""
    fix = [statics()["틀"]]
    first = lambda s: next((float(d) for d in np.arange(0.05, 5.0, 0.05) if sum(hit(m, o) for m in upper(dy=s * float(d)) for o in fix) > 1e-3), 9.0)   # noqa: E731
    return first(-1), first(1)


@lru_cache(None)
def keep_report():
    """손으로 당겨도 모양이 막는지: 조금씩 옮겨 처음 닿는 거리와 그 뒤 1 mm 안에서 걸리는 부피의 최솟값"""
    st, out = statics(), {}

    def low(nm, move, others):
        first = next((float(d) for d in np.arange(0.05, 6.0, 0.05) if sum(hit(move(float(d)), o) for o in others) > 1e-3), None)
        bite = min(sum(hit(move(first + e), o) for o in others) for e in (0.3, 0.7, 1.0)) if first else 0.0
        if nm not in out or bite < out[nm][1]:
            out[nm] = (first or 99.0, bite)
    sh = lambda m, v: (lambda d: m.translate(tuple(float(d) * np.asarray(v, float))))   # noqa: E731
    fr = st["틀"]
    for th in (0.0, 30.0, 90.0):
        mv = movers(th)
        low("굴대를 손잡이 쪽으로 당기면 끝 꼬치가 왼 벽에", sh(mv["굴대 끝 꼬치"], D2), [fr])
        low("끝 꼬치는 굴대 구멍에", sh(mv["굴대 끝 꼬치"], D2), [mv["굴대"]])
        low("굴대를 밀면 손잡이판 턱이 오른 벽에", sh(mv["굴대"], -D2), [fr])
        for v in (EY, -EY, E2, -E2):
            low("굴대가 옆으로 가면 벽 구멍에", sh(mv["굴대"], v), [fr])
        low("아래 롤러는 굴대에", sh(mv["아래 롤러"], EY), [mv["굴대"]])
        low("위 롤러가 내려가면 아래 롤러에", sh(mv["위 롤러"], -EY), [mv["아래 롤러"]])
    for s, nm in ((-1, AX_NM[0]), (1, AX_NM[1])):
        a, stop = mv[nm], st["왼 막이 꼬치" if s < 0 else "오른 막이 꼬치"]
        low("축 꼬치를 앞으로 당기면 막이 꼬치에", sh(a, E1), [stop])
        low("축 꼬치를 뒤로 밀면 홈 바닥에", sh(a, -E1), [fr])
        low("축 꼬치를 들면 홈 위 턱에", sh(a, EY), [fr])
        low("축 꼬치가 축 쪽으로 가면 홈 끝에", sh(a, s * D1), [fr])
        for v in (EZ, -EZ, EX, -EX):
            low("막이 꼬치는 홈 벽의 구멍에", sh(stop, v), [fr])
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    """지름 16 손가락이 손잡이 꼬치 끝 15 mm 를 감쌈"""
    best, near = (1e9, "", 0), {}
    fat = hyper(-0.07, n=33, seg=48)                # 홈 없는 롤러 겉모양(다각형으로 줄어드는 몫보다 크게)
    f0 = _cyl(FING_D / 2, -TIPW, -TIPW + FING_L, 0, KNOB_R)
    obs = {**statics(), "위 롤러": put_f(fat, dy=UP), "아래 롤러": put_d(fat)}
    for a in range(0, 360, 5):
        f = put_d(f0, a)
        for k, m in obs.items():
            if _bb_hit(f, m, 40.0):
                g = float(f.min_gap(m, 40.0))
                near[k] = min(near.get(k, 99.0), g)
                if g < best[0]:
                    best = (g, k, a)
    tip = max(m.bounding_box()[5] for a in range(0, 360, 5) for m in [put_d(_cyl(RS, -TIPW, -TIPW + 0.01, 0, KNOB_R, 32), a)])
    return best, tip, near


SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                        # 좁은 자리를 다시 볼 때의 점 간격


# 아래 두 함수는 손가락 끼임 공통 셈법(pinch_ref)을 그대로 옮긴 것: 손가락을 16 에서 12 까지 누르는 동안의 힘(fing 은 가는 손가락 참고 값을 잴 때만 바꿈)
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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D):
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
def pinch_scenes():
    """끼임을 볼 평면들 {이름: (몸들, 자세 함수, 걸음 수, 한 걸음에 손이 간 거리, 한 바퀴 도는가)}
    가) 두 롤러가 서로 말려 드는 틈과 롤러와 둘레(벽, 뒤 판) 사이: 닿는 줄에 직각인 단면 다섯 곳
    나) 롤러 끝의 살과 앞을 지나는 벽, 다) 손잡이·굴대 끝 꼬치·축 꼬치와 둘레: 축 방향으로 본 모습
    라) 위 롤러를 손으로 들었다 놓을 때(앞에서 본 모습)"""
    out, w = {}, 2 * math.pi
    st, mv = statics(), movers(0.0)
    fr = st["틀"]
    side = ((0, 0, 1), (0, 1, 0), (-1, 0, 0))                    # 세계 x → 자른 높이, z → -가로
    for x in (-58.0, -35.0, 0.0, 35.0, 58.0):
        cz = lambda sg, x=x: -(ZC + sg * x * math.tan(AL))   # noqa: E731
        rr = math.hypot(A, x * math.tan(AL))                     # 이 단면에서 닿는 점까지의 거리 = 롤러 반지름
        bd = {"위 롤러": ("위", circ(rr, n=96), 9.0), "아래 롤러": ("아래", circ(rr, n=96), 9.0), "틀": ("붙박이", K.D.man_slice(tf(fr, side), x), 9.0),
              "뒤판": ("붙박이", box(0, 0, 6, 180), 9.0), "바닥판": ("붙박이", box(-120, -20, 60, K.BASE_TOP), 9.0)}
        out[f"단면 {x:g}"] = (bd, lambda g, k, n, cz=cz: {"위": (w * k / n, (cz(1), YF)), "아래": (-w * k / n, (cz(-1), YD)), "붙박이": (0.0, (0.0, 0.0))}[g], True)
    spin = lambda g, k, n: (w * k / n, (0, 0)) if g == "축" else (0.0, (0, 0))   # noqa: E731
    fixed = {k: st[k] for k in ("틀", "뒤판", "바닥판", "왼 막이 꼬치", "오른 막이 꼬치")}

    def along(tag, fl, p0, a0, a1, turning, still):
        inv = np.array(fl)
        sl = mf.Manifold.cube((800, 800, a1 - a0)).translate((-400, -400, a0))
        bd = {k: ("축", K.D.man_plan(m ^ sl).buffer(0), 9.0) for k, m in turning.items()}
        bd.update({k: ("붙박이", K.D.man_plan(tf(m, [list(c) for c in inv.T], tuple(-inv @ p0)) ^ sl).buffer(0), 9.0) for k, m in still.items()})
        out[tag] = (bd, spin, True)
    face = {d: K.prism(K.D.man_slice(roller(d), UE - 0.5), -400, 400) for d in (True, False)}
    for e in (-1, 1):
        rng = (UE + 0.2, UE + 14 + WG) if e > 0 else (-UE - 14 - WG, -UE - 0.2)
        nm = "오른" if e > 0 else "왼"
        along(f"위 롤러 {nm} 끝", FF, PF, *rng, {"롤러 끝": face[False], "축 꼬치": axle_local(e)}, fixed)
        along(f"아래 롤러 {'오른' if e < 0 else '왼'} 끝", FD, PD, *rng, {"롤러 끝": face[True], "굴대": crank()}, fixed)
    along("손잡이", FD, PD, -TIPW - 1, -D_W0, {"손잡이 꼬치": knob_local(), "손잡이판": crank()}, {**fixed, "위 롤러": mv["위 롤러"]})
    along("굴대 끝", FD, PD, W1 + 0.05, W_END + 1, {"굴대 끝 꼬치": pin_local(), "굴대": crank()}, {**fixed, "위 롤러": mv["위 롤러"]})
    dn, up_ = travel()
    pj = lambda q: K.D.man_plan(q).buffer(0)   # noqa: E731
    bd = {"위 롤러": ("위", pj(mf.Manifold.batch_boolean([mv["위 롤러"], *[mv[k] for k in AX_NM]], mf.OpType.Add)), 9.0), "틀": ("붙박이", pj(fr), 9.0),
          "아래 롤러": ("붙박이", pj(mv["아래 롤러"]), 9.0), "굴대": ("붙박이", pj(mv["굴대"]), 9.0)}
    out["위 롤러를 들 때"] = (bd, lambda g, k, n: (0.0, (0.0, -dn + (dn + up_) * k / (n - 1) if g == "위" else 0.0)), False)
    return out


@lru_cache(None)
def pinch(grow=0.0, first=True, thin=False, n=720):
    """공통 셈법. grow = 모든 윤곽이 이만큼 크거나 작게 뽑혔을 때, first=False 면 덮인 자리도 뺌 없이, thin = 가는 손가락(10 → 7.5, 참고 값).
    돌려줌 ({(어디, 가, 나): 값}, 덮여서 뺀 자리 목록)"""
    out, cov = {}, []
    for tag, (bd, pl, cyc) in pinch_scenes().items():
        m = n if cyc else 60
        b = {k: (g, q.buffer(grow) if grow else q, z) for k, (g, q, z) in bd.items()}
        b = {k: v for k, v in b.items() if not v[1].is_empty}
        st_ = KNOB_R * 2 * math.pi / m if cyc else sum(travel()) / (m - 1)
        kw = dict(squeeze=7.5, fing=10.0) if thin else {}
        for k, v in pinch_ref(b, lambda g, q, pl=pl, m=m: pl(g, q, m), m, lambda a, c, st_=st_, m=m: np.full(m, st_), step=1.0, cyclic=cyc, first=first, audit=cov, **kw).items():
            out[(tag,) + k] = v
    return out, cov


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    st, mv = statics(), movers(0.0)
    hs = lambda m, o: max([hit(m, x) for x in o] or [0.0])   # noqa: E731
    sh = lambda m, v, d: m.translate(tuple(float(d) * np.asarray(v, float)))   # noqa: E731
    out, cur = [], [st["뒤판"], st["바닥판"]]

    def go(nm, ms, v, far, stp, y=0.0):
        out.append((nm, max(hs(sh(m, v, d).translate((0, y, 0)), cur) for d in np.arange(0.0, far + 1e-6, stp) for m in ms)))
    go("틀", [st["틀"]], EZ, 30, 3)
    cur.append(st["틀"])
    for i in range(len(H_AN)):
        go(f"틀 꼬치 {i + 1}", [st[f"틀 꼬치 {i + 1}"]], EZ, 110, 5)
        cur.append(st[f"틀 꼬치 {i + 1}"])
    ups = [mv["위 롤러"], *[mv[k] for k in AX_NM]]
    for k, s in zip(AX_NM, (-1, 1)):
        out.append((f"책상에서 {k}", max(hit(sh(mv[k], s * D1, d), mv["위 롤러"]) for d in np.arange(0, 27, 1.5))))
    go("위 롤러를 앞에서 두 홈에", ups, E1, 100, 1.0)
    low = [m.translate((0, -DN, 0)) for m in ups]                  # 홈 바닥에 내려앉음
    cur += low
    for k in ("왼 막이 꼬치", "오른 막이 꼬치"):
        go(k + "를 위에서", [st[k]], EY, 60, 2)
        cur.append(st[k])
    go("아래 롤러를 위 롤러 밑으로(18 mm 낮게) 앞에서", [mv["아래 롤러"]], E2, 100, 1.5, -18.0)
    cur = [m for m in cur if all(m is not q for q in low)] + ups    # 받쳐 올리면 위 롤러가 얹혀 1.5 mm 들림
    go("아래 롤러를 받쳐 올림", [mv["아래 롤러"]], -EY, 18, 0.5)
    cur.append(mv["아래 롤러"])
    go("굴대를 오른쪽에서", [mv["굴대"]], D2, 175, 2.5)
    cur.append(mv["굴대"])
    go("굴대 끝 꼬치", [mv["굴대 끝 꼬치"]], E2, 30, 2)
    cur.append(mv["굴대 끝 꼬치"])
    go("손잡이 꼬치", [mv["손잡이 꼬치"]], D2, 30, 2)
    return out


# ═════════════════ 목록 ═════════════════
def roller_print(d):
    return roller(d).translate((0, 0, UE))


def crank_print():
    return crank().translate((0, 0, D_W1))


PARTS = [
    dict(file="204-frame.stl", label="틀(뒤 판, 굴대를 받치는 두 벽, 위 롤러를 받치는 두 홈 벽이 한 몸)", count=1, make=frame,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 벽이 위로 서게 뽑아요. 옆 구멍은 위가 뾰족한 눈물 모양이라 서포트(허공을 받쳐 주는 가는 기둥) 없이 뽑혀요"),
    dict(file="204-roller-lower.stl", label="아래 롤러(가운데 구멍이 육각)", count=1, make=lambda: roller_print(True), pose="세워서 뽑아요. 바닥에 테두리를 둘러 붙이면 잘 안 넘어져요. 서포트 필요 없음"),
    dict(file="204-roller-upper.stl", label="위 롤러(양 끝 구멍이 둥긂)", count=1, make=lambda: roller_print(False), pose="세워서 뽑아요. 바닥에 테두리를 둘러 붙이면 잘 안 넘어져요. 서포트 필요 없음"),
    dict(file="204-shaft.stl", label="굴대(둥근 손잡이판과 육각 막대 한 몸)", count=1, make=crank_print, pose="둥근 손잡이판을 바닥에 놓고 막대가 위로 서게 뽑아요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_AX, count=2, use="위 롤러의 축(양 끝 구멍에 하나씩 끼움)", at=[]),
    dict(len=SK_STOP, count=2, use="막이 꼬치(홈 벽의 위 구멍에 세로로 꽂아 위 롤러가 앞으로 빠지지 않게 함)", at=[]),
    dict(len=SK_KN, count=1, use="손잡이(둥근 손잡이판의 구멍에 꽂음)", at=[]),
    dict(len=SK_PIN, count=1, use="굴대 끝 꼬치(굴대 왼쪽 끝의 구멍에 가로질러 꽂음)", at=[]),
    dict(len=SK_AN, count=len(H_AN), use="틀 꼬치(틀을 지나 뒤판에)", at=list(H_AN)),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{k} mm {v}개" for k, v in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
LASH_TXT = 5                                      # 손잡이가 헛도는 각(글). 입체로 잰 값과 1.5도 안에서 맞는지 검사
TURN_TXT = (8.3, 8.8, 9.3)                        # 아래 롤러 10바퀴에 위 롤러: 적을 때, 보통, 많을 때. ratio_range 로 검사

GUIDE = dict(
    principle="축은 바퀴가 도는 가운데 줄이에요. 두 축이 나란하지도 않고 서로 만나지도 않게 엇갈려 있으면, 보통 둥근 막대 둘은 한 점에서만 닿아요. "
              "그런데 허리가 잘록한 롤러(굴림대) 둘을 쓰면 긴 곧은 줄을 따라 닿아요. 이 모양은 비스듬한 곧은 줄을 축 둘레로 한 바퀴 돌려 만든 것이고, 쌍곡면이라고 해요. "
              "롤러에 파인 홈이 그 곧은 줄이에요. 아래 롤러를 손잡이로 돌리면 닿은 줄의 마찰(서로 비벼 붙잡는 힘)이 위에 얹힌 롤러를 반대쪽으로 돌려요. "
              "두 롤러는 구르면서 닿은 줄을 따라 조금씩 미끄러지기도 해요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}.",
        f"틀을 뒤판 앞면에 대요. 두 벽과 두 홈 벽이 앞으로 나오고, 넓은 벽이 오른쪽으로 와요. {SK_AN} mm 꼬치 {len(H_AN)}개를 앞에서 {'·'.join(H_AN)} 구멍에 꽂아 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"책상에서 양 끝 구멍이 둥근 위 롤러에 {SK_AX} mm 꼬치를 하나씩 끝까지 밀어 넣어요. 양쪽으로 똑같이 7 mm 쯤 나와요. 이 롤러를 앞에서 밀어, 나온 꼬치 두 끝을 두 홈 벽의 홈에 넣어요. 홈 바닥에 헐겁게 놓이면 돼요.",
        f"{SK_STOP} mm 꼬치 두 개를 두 홈 벽의 위 구멍에 하나씩, 위에서 끝까지 꽂아요. 이 꼬치가 홈의 앞을 막아요. 위 롤러가 위아래로는 조금 움직이고 앞으로는 안 빠지는지 봐요.",
        "육각 구멍이 있는 아래 롤러를 위 롤러 밑으로 넣고 받쳐 올려, 위 롤러를 살짝 들어 올려요. 굴대를 오른쪽에서 벽의 구멍과 아래 롤러의 육각 구멍에 끝까지 밀어 넣어요. 안 들어가면 손잡이판을 조금 돌려 육각을 맞춰요.",
        f"굴대 왼쪽 끝의 구멍에 {SK_PIN} mm 꼬치를 가로질러 꽂아 양쪽으로 똑같이 나오게 해요. 둥근 손잡이판의 구멍에 {SK_KN} mm 꼬치 하나를 끝까지 꽂아요. 이것이 손잡이예요.",
        "두 롤러에서 하나씩 있는 넓은 홈을 찾아요. 위 롤러를 살짝 들고 돌려 넓은 홈 둘이 맞닿게 하면, 두 홈이 처음부터 끝까지 한 줄로 겹쳐요. 이 줄이 두 롤러가 닿는 줄이에요.",
        f"손잡이를 천천히 돌려요. 위 롤러는 반대쪽으로 돌아요. 넓은 홈을 표시로 삼아 세면, 아래 롤러가 10바퀴 돌 때 위 롤러는 {TURN_TXT[1]:.1f}바퀴쯤 돌아요. 위 롤러를 손가락으로 살짝 들면 멈추는 것도 봐요.",
    ],
    ask=[
        "두 롤러의 가는 허리와 굵은 끝은 어디에서 만나나요? 굵은 끝끼리 닿는 곳에 틈이 없는 까닭은 무엇일까요?",
        "위 롤러가 아래 롤러보다 덜 도는 까닭은 무엇일까요? 닿은 줄을 따라 미끄러지는 것과 이어서 생각해 봐요.",
    ],
    simplify=[
        "두 축이 위에서 보아 30도로 엇갈린 것, 허리와 끝의 굵기 비, 두 롤러의 크기가 똑같은 것은 3D 모델과 같아요. 허리 지름은 35 mm, 끝 지름은 50 mm 쯤이에요. 크기는 이 시리즈의 다른 장치보다 1.6배 크게 했어요. 그래야 속을 비워도 튼튼해요.",
        "모델은 손잡이로 돌리는 롤러가 위에 있어요. 여기서는 모델을 앞에서 보며 반 바퀴 돌려 놓았어요. 그래서 돌리는 롤러가 아래, 손잡이가 오른쪽이에요. 두 축이 엇갈린 쪽은 모델과 똑같아요.",
        "모델은 두 롤러의 축을 모두 제자리에 고정했어요. 그러면 출력한 것이 종이 한두 장 두께만 어긋나도 롤러가 떨어지거나 꽉 끼어요. 그래서 끌려 도는 롤러를 위에 얹고 축을 세로 홈에 끼워, 제 무게로 늘 닿게 했어요. 위 롤러는 아래로 1.5 mm, 위로 2 mm 까지 움직일 수 있어요.",
        f"모델에서는 두 롤러가 똑같은 바퀴 수로 돌아요. 도는 방향으로는 미끄러지지 않는다고 본 것이에요. 실제로는 닿은 줄을 따라 미끄러지는 마찰이 위 롤러를 조금 붙잡아서 아래 롤러 10바퀴에 {TURN_TXT[1]:.1f}바퀴쯤 돌아요. "
        f"닿는 자리와 겉면의 매끄러움에 따라 {TURN_TXT[0]:.1f}바퀴에서 {TURN_TXT[2]:.1f}바퀴까지 달라져요. 이가 없는 롤러라서 위 롤러를 손으로 잡으면 멈추고, 아래 롤러만 미끄러져 돌아요.",
        "모델의 가는 손잡이 팔을 둥근 손잡이판으로 바꿨어요. 축에서 손잡이까지는 18.5 mm 로, 모델 비율(24 mm)보다 짧아요. 손가락이 뒤판에 안 닿으면서 손잡이가 너무 앞으로 나오지 않게 하려는 것이에요. 같은 까닭으로 두 롤러를 뒤판에서 66 mm 쯤 앞으로 내놓았어요.",
        "모델은 네 군데에 따로 선 받침대가 있어요. 여기서는 받침 넷이 뒤 판과 한 몸이에요.",
        "모델의 표면에 그린 줄은 깊이가 종이 네 장쯤인 홈으로 바꿨어요. 줄의 수는 롤러마다 12개로 같아요. 세기 쉽게 하나만 넓게 팠어요.",
        f"굴대와 아래 롤러 사이에 틈을 두어서 손잡이의 도는 쪽을 바꿀 때 {LASH_TXT}도쯤 헛돌아요. 한쪽으로 계속 돌릴 때는 헛돌지 않아요.",
    ],
    note="롤러는 층 높이를 0.2 mm 아래로, 벽은 네 줄 이상으로 뽑아요. 층이 시작되는 자리는 뾰족한 모서리에 두게 맞추면 홈 속에 숨어 겉면이 매끈해요. "
         "위 롤러가 작은 턱을 만나면 조금 들렸다가 제 무게로 다시 내려앉으니 다듬지 않아도 돼요. "
         "위 롤러가 멈추면 축 꼬치 두 끝이 홈 바닥에 걸려 있지 않은지, 위 롤러가 아래 롤러에 얹혀 있는지 봐요. 두 롤러에는 기름을 바르지 말고 물휴지로 닦아요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def lash():
    """손잡이가 헛도는 각: 실제 입체에서 굴대를 양쪽으로 돌려 아래 롤러의 육각에 닿을 때까지"""
    r0, c0 = roller(True), crank()

    def first(sg):
        lo, hi = 0.0, 8.0
        for _ in range(14):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if hit(c0.rotate((0, 0, sg * m)), r0) > 0.05 else (m, hi)
        return hi
    return first(1) + first(-1)


@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m, z, w, ta = p["make"](), 0.25, 99.0, 0.0
        top = m.bounding_box()[5]
        while z < top:
            g = K.D.man_slice(m, z)
            if not g.is_empty:
                w, ta = min(w, K.min_wall(g) or 99.0), max(ta, K.D.thin_area(g.simplify(0.01), K.MIN_WALL))
            z += 1.0
        out[p["label"].split("(")[0]] = (w, ta)
    return out


def check():
    rows = []
    add = lambda n, ok, t: rows.append(K.row(n, ok, t))   # noqa: E731
    st = statics()
    bs = [m.bounding_box() for a in range(0, 360, 30) for m in movers(float(a)).values()] + [st["틀"].bounding_box()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    add("자리: 꼬치가 뒤판 구멍에, 모든 부품이 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_AN) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP and hi_y <= K.BOARD_Y[1],
        f"틀 꼬치 {'·'.join(H_AN)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm")
    cu, cl, far = contact()
    add("원본과 같은 모양: 두 롤러가 끝에서 끝까지 곧은 줄로 닿음(입체를 41곳에서 잘라 잼)", cu[0] >= 0 and cl[0] >= 0 and cu[1] + cl[1] <= 0.03 and far > 0.3,
        f"엇갈린 각 {2 * AL / DEG:g}도, 허리 반지름 {A:g}, 끝 반지름 {RE:.1f}, 반 길이 {UE:g} mm(원본 0.22·0.31·0.815 의 {SC:g}배). 닿는 줄에서 위 겉면까지 {cu[0]:.3f}~{cu[1]:.3f}, 아래 겉면까지 {cl[0]:.3f}~{cl[1]:.3f} mm, 줄에서 옆으로 5 mm 만 가도 {far:.2f} mm 벌어짐")
    ok_n, dep, wide = rulings()
    add("표시 줄 12개가 차례로 닿는 줄에 옴, 넓은 홈끼리 만남", ok_n == 24 and dep >= 0.3 and min(wide) >= GRV_W0 - 0.3, f"30도마다 두 롤러의 홈이 닿는 줄과 겹침 {ok_n}번(24번 가운데), 홈 깊이 최소 {dep:.2f} mm, 처음 자세에서 맞닿은 두 홈의 폭 {wide[0]:.1f}·{wide[1]:.1f} mm")
    v, w = nominal_overlaps()
    add("실제 입체끼리 겹침 0(한 바퀴 10도마다, 위 롤러가 늦게 도는 대로)", v <= TOL_V, f"모든 쌍 최대 {v:.4f} 세제곱 mm {w if v > 1e-6 else ''}")
    pv, pw = play_hits()
    dn, up_ = travel()
    add("놀음: 틈만큼 밀리고 기울어도 안 겹침, 위 롤러가 위아래로 1 mm 넘게 움직임", pv <= TOL_V and dn >= 1.0 and up_ >= 1.0,
        f"굴대 틈 한쪽 {CLR:g}, 롤러 끝 틈 {WG - BOSS:g}·{F0 - UE:.1f} mm. 겹침 최대 {pv:.3f} 세제곱 mm {pw if pv > 1e-6 else ''}. 위 롤러는 아래로 {dn:.2f}, 위로 {up_:.2f} mm 움직이고 양 끝이 따로 오르내려, 둥글지 않거나 자리가 어긋난 몫을 받아 줌")
    la = lash()
    add("헛도는 양을 입체로 재어 학생 글에 적음", abs(la - LASH_TXT) <= 1.5 and any(f"{LASH_TXT}도쯤 헛돌" in t for t in GUIDE["simplify"]), f"도는 쪽을 바꿀 때 손잡이 {la:.1f}도")
    kr = keep_report()
    add("손으로 당겨도 모양이 막음(입체를 조금씩 옮겨 처음 닿은 뒤 걸리는 부피 0.3 세제곱 mm 넘게)", all(b > 0.3 and d < 2.5 for d, b in kr.values()), "; ".join(f"{k} {d:.2f} mm 가서 {b:.1f}" for k, (d, b) in kr.items()))
    k0, k1, km, mg, mix, grv = ratio_range()
    add("위 롤러가 끌려 돌아감: 멈춘 위 롤러를 끄는 힘이 버티는 마찰의 5배 이상(마찰 0.5), 1.1배 이상(0.77). 도는 비를 학생 글에 적음",
        min(mg[m] for m in (0.2, 0.3, 0.5)) >= 5 and mg[0.77] >= 1.1 and mix[0] >= 1.1 and grv >= 1.1 and abs(km * 10 - TURN_TXT[1]) <= 0.1 and TURN_TXT[0] <= k0 * 10 + 0.05 and k1 * 10 <= TURN_TXT[2],
        "버티는 마찰은 닿는 줄을 따라 미끄러지는 몫, 홈 옆면에 눌린 축 꼬치, 꼬치 끝을 모두 셈. 여유 " + ", ".join(f"마찰 {m:g} 에서 {g:.1f}배" for m, g in mg.items()) +
        f", 닿는 줄만 {mix[1]:g} 로 미끄럽고 축은 {mix[2]:g} 로 뻑뻑한 가장 나쁜 짝에서도 {mix[0]:.1f}배, 거기에 넓은 홈의 모서리를 넘는 몫까지 더해도 {grv:.1f}배. 여유는 닿는 힘의 크기와 상관없음. 아래 한 바퀴에 위 {k0:.3f}~{k1:.3f}바퀴(보통 {km:.3f}): 마찰 짝 16가지, 닿는 힘이 허리에 몰릴 때·고를 때·양 끝에 몰릴 때·한쪽으로 21 mm 쏠릴 때. "
        f"허리 한 점에서 닿고 축 마찰이 없을 때의 이론값은 {math.cos(2 * AL):.3f}. 원본의 1 대 1 은 줄을 따른 미끄러짐 마찰이 없다고 본 값")
    shk, nmin, acc, pul = fast()
    wt = loads()[0]
    add("무게로 붙는 힘: 닿는 힘이 늘 남고, 1초에 두 바퀴로 돌려도 안 뜸", nmin > 5 * shk and nmin > 0.3 * wt and pul > 1.1 * acc,
        f"위 롤러 무게 {wt:.2f} 뉴턴({wt / GR:.0f} 그램, 벽이 2 mm 남짓이라 속 채움과 상관없이 꽉 참). 홈의 마찰이 다 들어 올리는 쪽일 때도 닿는 힘 {nmin:.2f} 뉴턴(마찰 0.77 까지). 들린 롤러에는 홈을 미는 힘이 없어 걸리지 않고 떨어짐. "
        f"치우쳐 돌 때 흔드는 힘 {shk:.3f} 뉴턴. 반 바퀴 만에 그 빠르기로 올리는 돌림힘 {acc:.2f}, 남는 끄는 돌림힘 최소 {pul:.2f} 뉴턴밀리미터")
    lk = lock_mu()
    lm, lat = min((float(x), k) for k, x in lk.items())
    add(f"손 힘이 치우치거나 비스듬해도 안 잠김: 잠기기 시작하는 마찰 계수 {LOCK_GOOD:.3f} 이상", lm >= LOCK_GOOD,
        f"손가락 자리 셋(손잡이판 가까이·가운데·꼬치 끝)과 곧게·지름 쪽 15도·축 쪽 15도 열두 경우의 최소 {lm:.2f}({lat[0]}, {lat[1]}). 굴대 구멍 둘(어느 가장자리에 닿든, 구멍 앞뒤 홈의 두 모서리에 걸쳐 닿는 것까지), 축 방향 턱, 닿는 줄, 위 롤러의 홈을 모두 같은 마찰로, 누르는 힘은 마찰이 가장 키울 때 값으로")
    nd = {m: float(need_hand(m)) for m in (0.2, 0.3, 0.5, 0.77)}
    add("손 10 뉴턴으로 넉넉히 돌아감(마찰 0.5 에서 5배, 0.77 에서 1.1배 이상)", HAND / nd[0.5] >= 5 and HAND / nd[0.77] >= 1.1, "천천히 돌릴 때 손잡이에 드는 힘(가장 나쁜 손 자리): " + ", ".join(f"마찰 {m:g} 에서 {f:.1f}" for m, f in nd.items()) + " 뉴턴")
    sr = stress_rows()
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(a <= b for a, b in sr.values()),
        f"위 롤러를 손 {HOLD:g} 뉴턴으로 누르거나(줄 어디든) 들거나 앞으로 당기거나 옆으로 밀면서, 손잡이를 10 뉴턴으로 가장 나쁜 쪽으로 미는 경우. 롤러를 붙잡고 손잡이를 돌릴 때 되미는 힘은 {HAND * KNOB_R / A:.1f} 뉴턴. "
        + "; ".join(f"{k} {a:.1f}(한계 {b:.1f})" for k, (a, b) in sr.items()))
    ap = anchor_pull()
    add(f"틀 꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {x:.1f}" for k, x in ap.items()) + " 뉴턴. 손 10 뉴턴을 26방향으로, 앞으로 당기는 것까지")
    (fg, fw, fa), tipz, near = finger_scan()
    add(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치는 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 한 바퀴 내내 다른 것과 {FING_NEED:g} mm 이상", KNOB_R >= 18 and D_W1 - KN0 >= 8 - 1e-9 and tipz <= TIP and fg >= FING_NEED - 1e-3,
        f"축에서 {KNOB_R:g}, 물림 {D_W1 - KN0:.1f}, 손잡이 꼬치 끝이 뒤판에서 가장 멀 때 {tipz:.1f}, 가장 가까운 것 {fw} {fg:.1f} mm(5도마다). 이 둘 때문에 축에서 손잡이까지는 18.9 mm 를 못 넘음")
    pinch_scenes()
    with ThreadPoolExecutor(6) as ex:
        (pn, cov), *rest = ex.map(lambda q: pinch(**q), ({}, dict(grow=-0.3), dict(grow=0.3), dict(first=False), dict(thin=True)))      # 자세를 두 배로(n=1440) 한 값은 12.3 으로 같아서 늘 돌리지는 않음
    small, big, bare, thin = (q[0] for q in rest)
    top = lambda r: max((v["F"] for v in r.values()), default=0.0)   # noqa: E731
    say = lambda k, v: f"{k[0]} {k[1]}~{k[2]} {v['F']:.1f}(벌어진 각 {v['ang']:.0f}도)"   # noqa: E731
    rank = lambda r: sorted(r.items(), key=lambda q: -q[1]["F"])   # noqa: E731
    cm = max((c[6] for c in cov), default=0.0)
    add(f"손가락 끼임(공통 셈법): 손 10 뉴턴으로 움직일 때 지름 16 손가락을 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 모든 부품이 0.3 mm 작거나 크게 뽑혀도", max(top(pn), top(small), top(big)) < PINCH_LIM,
        f"윤곽의 1 mm 마다(닫히는 경계와 가장 센 자리는 0.1 mm 마다 다시), 0.5도마다, 두 방향. 롤러 사이로 말려 드는 틈(단면 다섯 곳), 롤러 끝, 손잡이와 굴대 끝, 위 롤러를 들었다 놓을 때(60 걸음)를 다 봄. 닫히는 짝 {len(pn)}곳" + ("" if not pn else " 가운데 센 것: " + "; ".join(say(k, v) for k, v in rank(pn)[:5]))
        + f". 0.3 mm 작으면 {top(small):.1f}, 크면 {top(big):.1f}. 두 면이 {OPEN_MAX:.0f}도 넘게 벌어진 자리는 밀려나는 것으로 봄. 이미 덮여서 뺀 자리 {len(cov)}곳(손가락이 들어간 적이 있는지 따지기 전의 값으로 최대 {cm:.1f}), 하나도 안 빼고 같은 셈으로 다 세면 {top(bare):.1f}. "
        + "참고(판정에 안 넣음): 지름 10 의 가는 손가락을 7.5 mm 까지 누르는 힘은 " + (say(*rank(thin)[0]) if thin else "닫히는 자리 없음"))
    pt = assembly_path()
    wv_, wk = max((x, k) for k, x in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", wv_ <= TOL_V, ", ".join(k for k, _ in pt) + f": 겹침 최대 {wv_:.4f} 세제곱 mm {wk if wv_ > 1e-6 else ''}")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(1 mm 높이마다 자른 단면)", all(a >= K.MIN_WALL and t < 0.5 for a, t in wl.values()), "구멍 둘레 살과 2 mm 보다 얇은 곳의 넓이: " + ", ".join(f"{k} {a:.2f}·{t:.2f}" if a < 90 else f"{k} 구멍 없음·{t:.2f}" for k, (a, t) in wl.items()))
    ok, tx = True, []
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, zc = tm.face_normals[:, 2], tm.triangles_center[:, 2]
        oh = float(tm.area_faces[(nz < -0.72) & (zc > 0.05)].sum())
        wt_, one = _watertight(m), len(m.decompose()) == 1
        ok = ok and wt_ and one and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6
        tx.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}·{b[4] - b[1]:.0f}·{b[5]:.0f}(뜬 면 {oh:.2f}){'' if wt_ and one else ' 물샘'}")
    add("출력: STL 이 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(tx))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    want = {}
    for q in SKEWERS:
        want[q["len"]] = want.get(q["len"], 0) + q["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t for t in texts + [r_[0] + r_[2] for r_ in rows])] + [q for q in ("뉴턴", "파스칼") if any(q in t for t in texts)]
    ok = not bad and cut == sorted(want.items()) and all(k % 5 == 0 and 15 <= k <= 60 for k in want) and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] for h in H_AN) and SK_BACK == -K.BOARD_T - 2 and abs(AX_TIP - UE - 7) < 0.5
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, f"{CUT_TXT}, 단계 {len(GUIDE['steps'])}개" if ok else f"틀림 {bad} {cut}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"틀": ("#fde3c4", "#b45309"), "위 롤러": ("#93c5fd", "#1e40af"), "아래 롤러": ("#a7d8c8", "#0f766e"), "굴대": ("#fbbf24", "#92400e")}
ORDER = ["틀", "굴대", "굴대 끝 꼬치", "손잡이 꼬치", "벽 앞", "아래 롤러", "왼 축 꼬치", "오른 축 꼬치", "위 롤러", "왼 막이 꼬치", "오른 막이 꼬치", "홈 벽"]


@lru_cache(None)
def views():
    """앞모습 (x, y) 과 위에서 본 모습 (x, z). 앞모습은 앞에 있는 것이 가리는 대로 깎음"""
    d = all_solids(0.0)
    pj = lambda m: K.D.man_plan(m).buffer(0.1).buffer(-0.1).simplify(0.02)   # noqa: E731
    fr = {k: pj(d[k]) for k in ORDER if k in d}
    # 오른쪽 홈 벽은 위 롤러의 앞에 있음: 그 앞모습을 따로 그려 롤러 위에 덮음
    fr["홈 벽"] = pj(d["틀"] ^ mf.Manifold.cube((100, 200, 200)).translate((30, 0, ZC + UE * SA)))
    fr["벽 앞"] = pj(d["틀"] ^ (mf.Manifold.cube((100, 200, 200)).translate((-130, 0, ZC + W0 * SA + 5)) + mf.Manifold.cube((100, 200, 200)).translate((30, 0, ZC - W1 * SA + 5))))      # 굴대를 가리는 두 벽의 앞쪽
    tp = {k: pj(tf(d[k], ((1, 0, 0), (0, 0, 1), (0, -1, 0)))) for k in ORDER if k in d}
    return fr, tp


def ruling_lines(up):
    """앞에서 보이는 표시 줄들: [((x0, y0), (x1, y1), 넓은 홈인가)]"""
    out, s = [], UE / CA
    for k in range(12):
        a = (30 * k + (180 if up else 0)) * DEG
        c, n = math.cos(a), math.sin(a)
        pts = []
        for t in (-s, s):
            lx, ly, lz = -SA * t, A, CA * t
            x, y = c * lx - n * ly, n * lx + c * ly
            F, P0 = (FF, PF) if up else (FD, PD)
            pts.append(P0 + x * F[0] + y * F[1] + lz * F[2])
        if (pts[0][2] + pts[1][2]) / 2 > ZC + 2:
            out.append((pts[0][:2], pts[1][:2], k == 0))
    return out


def front_paint(f, fr, op=0.97):
    for k in ORDER:
        f.path(fr[k], *COL.get("틀" if k in ("홈 벽", "벽 앞") else k, SKC), 0.9, op)
        if k in ("위 롤러", "아래 롤러"):
            for a, b, w in ruling_lines(k[0] == "위"):
                f.polyline([tuple(a), tuple(b)], COL[k][1], 2.4 if w else 1.0)
    for k in ("오른 막이 꼬치",):
        f.path(fr[k].difference(fr["홈 벽"]).union(fr[k].intersection(box(0, YF - SL_LO, 200, YF + SL_HI))), *SKC, 0.9, op)


def plan_pic(f, cx, cy, s_, proj, half):
    """위에서 내려다본 그림(glm 초안을 고침): 두 축과 닿는 줄"""
    f.at(cx, cy, s_)
    for k, g in proj:
        f.path(affinity.affine_transform(g, [1, 0, 0, 1, 0, ZC]), *COL.get(k, SKC), 0.9, 0.8)
    for sg, c in ((-1, "#1e40af"), (1, "#0f766e")):
        f.polyline([(-half * CA, -sg * half * SA), (half * CA, sg * half * SA)], c, 1.8, dash="9 4")
    f.polyline([(-UE, 0), (UE, 0)], "#dc2626", 3.0)
    r_ = half * 0.93
    f.polyline([(-r_ * math.cos(t), r_ * math.sin(t)) for t in np.linspace(-AL, AL, 24)], "#334155", 1.4)
    f.text(-r_ - 9, -1.5, f"{2 * AL / DEG:.0f}도", "t", "middle")


def slot_detail(f, cx, cy, s, RS, y_lo, y_hi, y_bot, y_top, v_back, v_pin, v_front, sk_top):
    """(glm 이 짬) 벽의 옆 홈을 축 방향에서 본 확대 그림. 가로 = 앞쪽(+가 앞), 세로 = 위"""
    f.at(cx, cy, s)

    # 1) 벽 단면: 앞이 트인 홈을 큰 사각형에서 뺀다
    wall = box(v_back - 14, y_bot, v_front, y_top).difference(
        box(v_back, y_lo, v_front + 1, y_hi)
    )
    f.path(wall, "#fde3c4", "#b45309", 1.2, 1.0)

    # 2) 세로 꼬치 (막이 끼는 기둥)
    f.path(box(v_pin - RS, y_bot + 0.5, v_pin + RS, sk_top),
           "#c8a165", "#6b4f2a", 1.0, 0.95)

    # 3) 축 꼬치: (0,0) 반지름 RS 원
    f.path(circ(RS), "#8b5e34", "#3f2a14", 1.0, 1.0)

    # 4) 원 왼쪽의 위아래 양방향 화살표, V 모양 화살촉(각 변 1.6mm)
    ax, tip, leg = v_back - 6, 5.0, 1.6
    f.polyline([(ax, -tip), (ax, tip)], "#dc2626", 1.6)
    f.polyline([(ax - leg, tip - leg), (ax, tip), (ax + leg, tip - leg)],
               "#dc2626", 1.6)
    f.polyline([(ax - leg, -tip + leg), (ax, -tip), (ax + leg, -tip + leg)],
               "#dc2626", 1.6)

    # 5) 이름표 셋
    f.label(v_pin, sk_top - 2, v_pin + 9, sk_top + 1, "막이 꼬치", "start")
    f.label(0, 0, v_front + 5, -1, "위 롤러의 축 꼬치", "start")
    f.label(v_back - 6, 4, v_back - 16, y_top + 4, "위아래로만 움직임", "middle")


def draw_assembly():
    fr, tp = views()
    f = K.Fig(1240, 790)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 위에서 내려다본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 롤러 위의 줄은 파인 홈이에요.", "s", "start", px=True)
    f.at(385, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa, 0, xb, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    front_paint(f, fr)
    for h in H_AN:
        f.path(circ(RS, K.hole(h), 32), "#c8a165", "#1d4ed8", 1.3, 1.0)
    f.label(*K.hole("C3"), -96, 24, "C3", "end")
    f.label(*K.hole("P3"), 62, 24, "P3", "start")
    f.label(*K.hole("F11"), -66, 134, "F11", "end")
    f.label(*K.hole("P11"), 66, 134, "P11", "start")
    f.label(10, YF + 8, 10, 142, "위 롤러(얹혀서 끌려 돎)", "middle")
    f.label(0, YD - 10, 0, 22, "아래 롤러(손잡이가 돌림)", "middle")
    f.label(76, YF + 10, 88, 122, "홈 벽", "start")
    f.label(-68, FT + 1, -92, 122, "막이 꼬치", "end")
    f.label(90, YD - 14, 90, 30, "둥근 손잡이판", "middle")
    f.label(101, YD + KNOB_R, 98, 98, "손잡이", "middle")
    f.label(-80, YD, -96, 78, "굴대", "end")
    f.text(985, 100, "위에서 내려다본 모습(위쪽이 뒤판)", "t", "middle", px=True)
    plan_pic(f, 985, 320, 2.05, [(k, tp[k]) for k in ("틀", "굴대", "손잡이 꼬치", "굴대 끝 꼬치", "아래 롤러", "위 롤러", "왼 축 꼬치", "오른 축 꼬치", "왼 막이 꼬치", "오른 막이 꼬치")], 100)
    f.path(box(-115, ZC, 115, ZC + 6), "#e8d3b0", "#9a7b4f", 1.0)
    f.text(0, ZC + 8.5, "뒤판", "s")
    f.label(10, 0, 10, -48, "빨간 줄 = 두 롤러가 닿는 곧은 줄", "middle")
    f.label(92, -92 * math.tan(AL), 72, -60, "파란 점선 = 위 롤러의 축", "middle")
    f.label(-92, -92 * math.tan(AL), -62, -60, "초록 점선 = 아래 롤러의 축", "middle")
    slot_detail(f, 890, 600, 4.0, RS, -SL_LO, SL_HI, FB - YF, FT - YF, -SL_V, STOP_V, FV, STOP_Y0 + SK_STOP - YF)
    f.text(935, 690, "홈 벽을 옆에서 본 모습(오른쪽이 앞)", "t", "middle", px=True)
    K.notes(f, 730, ["● 손잡이로 아래 롤러를 돌리면, 닿은 줄의 마찰이 위 롤러를 반대쪽으로 돌려요. 위 롤러는 제 무게로 아래 롤러를 눌러요. 홈은 앞뒤와 옆으로만 붙잡아요.",
                     f"● 아래 롤러 10바퀴에 위 롤러는 {TURN_TXT[1]:.1f}바퀴쯤 돌아요. 닿은 줄을 따라 조금씩 미끄러지기 때문이에요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 4가지와 치수(mm)", "h", "start", px=True)
    S = 2.1

    def put(sh, cx, cy, title, lines=(), inner=()):
        x0, y0, x1, y1 = sh.bounds
        hw, hh = (x1 - x0) / 2, (y1 - y0) / 2
        g.at(cx, cy, S)
        mv = lambda q: affinity.translate(q, -(x0 + x1) / 2, -(y0 + y1) / 2)   # noqa: E731
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(mv(sh), 1.0)
        for q in inner:
            if not q.is_empty:
                g.path(mv(q), "none", K.D.C["part_s"], 0.8, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, t in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, t, "s", "middle", px=True)
    fr = frame()
    put(K.D.man_plan(fr), 230, 210, "틀(앞에서 본 모습)", [f"높이 {fr.bounding_box()[5]:.0f}, 꼬치 구멍 {len(H_AN)}개"], [K.D.man_slice(fr, 30.0)])
    top = tf(fr, ((1, 0, 0), (0, 0, 1), (0, -1, 0)))
    put(affinity.scale(K.D.man_plan(top).simplify(0.02), 1, -1), 230, 520, "틀(위에서 본 모습, 위쪽이 앞)", ["세로로 뚫린 두 구멍에 막이 꼬치를 꽂음"], [affinity.scale(K.D.man_slice(top, -FT + 1.0), 1, -1)])
    lay = lambda m: K.D.man_plan(tf(m, ((0, 0, 1), (0, 1, 0), (-1, 0, 0)))).simplify(0.02)   # noqa: E731
    put(lay(roller(True)), 640, 165, "아래 롤러와 위 롤러(옆모습은 똑같음)", [f"허리 지름 {2 * A:.1f}, 끝 지름 {2 * RE:.1f}"])
    put(K.D.man_slice(roller(True), UE - 0.5), 890, 165, "아래 롤러 끝", [f"육각 구멍, 마주 보는 면 사이 {HEX + 2 * HEX_C:.1f}"])
    put(K.D.man_slice(roller(False), UE - 0.5), 1100, 165, "위 롤러 끝", [f"둥근 구멍(꼬치), 깊이 {AX_DEEP:.0f}"])
    put(lay(crank()), 800, 430, "굴대(옆에서 본 모습)", [f"손잡이판 지름 {2 * D_R:g}, 육각 마주 보는 면 사이 {HEX:g}, 굴대 지름 {2 * J_H:g} 와 {2 * J_E:g}"])
    K.notes(g, 700, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리와 따로 살 것은 없어요.", "뽑을 부품: 틀 1, 아래 롤러 1, 위 롤러 1, 굴대 1"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    fr, _ = views()
    T, pg = GUIDE["steps"], list(H_AN)
    tips = [fr[k].difference(fr["위 롤러"]) for k in AX_NM]          # 롤러 밖으로 나온 만큼만 보임
    up3 = [fr["위 롤러"], *tips]
    o2 = [fr["틀"]]
    o4 = o2 + up3
    o5 = o4 + [fr["왼 막이 꼬치"], fr["오른 막이 꼬치"]]
    o6 = o5 + [fr["굴대"], fr["아래 롤러"]]
    o7 = o6 + [fr["굴대 끝 꼬치"], fr["손잡이 꼬치"]]
    lines = [LineString([tuple(a), tuple(b)]).buffer(0.8 if w else 0.3) for up in (True, False) for a, b, w in ruling_lines(up)]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o2, sk=pg),
        dict(cap=T[2], new=up3, old=o2, sk_old=pg, text=[(0, 134, "앞에서 뒤로 밀어 넣어요")]),
        dict(cap=T[3], new=[fr["왼 막이 꼬치"], fr["오른 막이 꼬치"]], old=o4, sk_old=pg, arrows=[(-68.5, 138, -68.5, 116), (68.5, 138, 68.5, 116)]),
        dict(cap=T[4], new=[fr["굴대"], fr["아래 롤러"]], old=o5, sk_old=pg, arrows=[(0, 14, 0, 36), (112, 26, 78, 26)], text=[(72, 15, "굴대는 오른쪽에서")]),
        dict(cap=T[5], new=[fr["굴대 끝 꼬치"], fr["손잡이 꼬치"]], old=o6, sk_old=pg),
        dict(cap=T[6], new=[LineString([(-UE, YC), (UE, YC)]).buffer(1.4)], old=o7 + lines, sk_old=pg, text=[(0, 134, "주황 줄 = 두 롤러가 닿는 줄")]),
        dict(cap=T[7], old=o7 + lines, sk_old=pg, text=[(0, 134, "아래 롤러와 위 롤러는 서로 반대쪽으로 돌아요")], arrows=[(20, YD - 12, 20, YD + 12), (-20, YF + 14, -20, YF - 8)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 14), per_row=3, pw=340,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(0.0)
    pr = lambda n, m: dict(kind="print", file=f"204-{n}.stl", solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=28, el=22, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", st["틀"])] + [sk(SK_AN, h, st[f"틀 꼬치 {i + 1}"]) for i, h in enumerate(H_AN)]),
        dict(text=T[2], add=[pr("roller-upper", mv["위 롤러"]), sk(SK_AX, "위 롤러 왼 끝", mv["왼 축 꼬치"]), sk(SK_AX, "위 롤러 오른 끝", mv["오른 축 꼬치"])]),
        dict(text=T[3], add=[sk(SK_STOP, "왼 홈 벽", st["왼 막이 꼬치"]), sk(SK_STOP, "오른 홈 벽", st["오른 막이 꼬치"])]),
        dict(text=T[4], add=[pr("roller-lower", mv["아래 롤러"]), pr("shaft", mv["굴대"])]),
        dict(text=T[5], add=[sk(SK_PIN, "굴대 끝", mv["굴대 끝 꼬치"]), sk(SK_KN, "손잡이판", mv["손잡이 꼬치"])]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[]),
    ])
