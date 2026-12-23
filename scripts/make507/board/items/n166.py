# 166 멈춤이 있는 홈 크랭크 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m166.ts, 키트 src/mm507/kit/k166.ts(K166·pose166), 설계표 docs/mm507-sheets/166.md.
# 원문: 크랭크 핀이 박힌 원판이 돌면 연결봉이 왕복하고, 홈 덕분에 행정(오가는 길) 끝마다 봉이 쉬어요. 벽돌 프레스에서 틀을 끌고 밀며, 쉬는 동안 진흙을 넣고 벽돌을 꺼내요.
#
# 원본 값(크랭크 0.45, 홈 가까운 끝 1.55, 홈 빈 길이 0.28, 원판 0.85)에 모두 같은 배율 SC 를 곱해 씀(크랭크 26.5 mm).
#   홈 가운데 길이는 핀·축 틈 셋(한쪽 0.2)의 두 배를 뺀 값: 틈까지 더한 「핀이 헛가는 길」이 원본의 홈 빈 길이와 꼭 같아짐.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~5 · 원판 5.4~10.4(허브 ~12.5) · 굴대 빗장 12.7~15.0(굴대 통 끝 16.8) · 벽돌 틀 바닥 9.6~17.0(상자 ~24) · 연결봉 18~22(등줄기 ~24.2) · 누름 뚜껑 22.4~27.6 · 손잡이 끝 55.9.
# 빠짐 막기: 원판은 굴대 빗장(n157 방식), 연결봉은 핀 끝의 귀 둘에 옆으로 밀어 넣는 누름 뚜껑(비탈 홈)과 그 가운데를 지나는 꼬치, 틀은 레일 턱.
import io
import itertools
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 166
NAME = "멈춤이 있는 홈 크랭크"
MODEL = "m166"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k166.ts K166) ═════════════════
M_RP, M_DMIN, M_LS, M_R = 0.45, 1.55, 0.28, 0.85
CR = 26.5
SC = CR / M_RP                                    # 58.9 mm / 단위 (50 의 1.178배)
DMIN, LS, R_D = M_DMIN * SC, M_LS * SC, M_R * SC
DMAX = DMIN + LS
CLR = 0.2                                         # 핀·굴대 틈(한쪽)
D0, D1 = DMIN + 3 * CLR - 0.02, DMAX - 3 * CLR + 0.02           # 연결봉에서 홈 두 끝 둥근 곳의 가운데(틀 핀 구멍에서)

H_O = "E7"
O = K.hole(H_O)
H_ANCH = ("A2", "A12", "Q4", "Q10")               # 받침판 꼬치

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 5.0
W0, W1 = 5.4, 10.4                                # 원판
TUBE_TOP = 12.5                                   # 원판 허브 윗면
SLOT0, SLOT1 = 12.6, 14.9                         # 굴대 통 빗장 홈
CAP0, CAP_T = 12.7, 2.3                           # 굴대 빗장
HEAD_TOP = 16.8                                   # 굴대 통 끝
LEDGE = 9.3                                       # 레일 바닥(틀이 뒤로 기대는 줄 둘)
SL0, SL_ZC, SL1 = 9.6, 14.0, 17.0                # 틀 뒷면, 옆면이 기울기 시작하는 높이, 레일 윗면
BOX_TOP, CELL0 = 24.0, 22.4                       # 틀 상자 앞면, 칸 바닥(무겁게 하려고 얕게)
SH = 17.8                                         # 연결봉이 얹히는 어깨
Z_L = (18.0, 22.0)                                # 연결봉
RIB_TOP = 24.2                                    # 연결봉 등줄기
CB = 22.4                                         # 누름 뚜껑 뒷면
CONE = 50.0
TC = math.tan(CONE * DEG)
EAR_OUT, EAR_W = 1.5, 6.0
HE0 = 23.0                                        # 핀 끝 귀의 비탈이 시작하는 높이
HTOP = HE0 + EAR_OUT * TC + 0.6                   # 핀 끝
CIN = HTOP + 0.2                                  # 뚜껑 속 천장
CT = CIN + 2.0                                    # 뚜껑 앞면
HB0, EB0 = 10.9, 14.0                             # 크랭크 핀·틀 핀 속 꼬치 구멍 바닥
SK_BACK = -8.0
SK_HAN, SK_O, SK_AN, SK_CAP = 45, 25, 15, 15
TIP = 60.0

# ═════════════════ 치수 ═════════════════
PIN = 5.0                                         # 크랭크 핀·틀 핀 반지름
TUBE_R = 8.4
BOSS_R = 7.0
HUB_DR = 11.2
CAP_R = 10.2                                      # 굴대 빗장 반길이
CAP_HW = K.FIT_D / 2 + 2.22
SLOT_HW = CAP_HW + 0.25
EYE_S = 7.5                                       # 홈 둘레 눈 반폭
EYE_M = 9.9                                       # 틀 핀 눈
ROD_W, RIB_W = 8.0, 6.4
SHIELD = (34.0, 9.0, 46.0)                         # 틀 핀 쪽 넓은 곳의 길이와 반폭, 좁아지는 끝: 레일과의 사이에 손가락이 못 들어가게
RIB_X = (28.0, 79.0)                              # 등줄기(틀 핀에서)
CAPR, CG = 9.6, 0.25                              # 누름 뚜껑 반지름, 비탈 틈
LID_D = K.TURN_D
WIN_R, WIN_C = 6.5, 38.0                          # 원판 둥근 창
# 틀과 레일
SL_HW = 17.0
LIP = 46.0
RG = 0.3
RAIL_W, LEDGE_W = 5.4, 5.0
SL_X = (-12.0, 56.0)                              # 틀 왼·오른 끝(틀 핀 기준)
BOX_X, BOX_HW = (12.0, 56.0), 12.0
# 멈춤 턱: 틀을 손으로 밀어도 뒤판 밖으로 안 나가게, 받침판의 지붕꼴 턱이 틀 밑면의 홈 속에 들어감(늘 틀에 덮여 손가락이 안 닿음)
STOP_X, STOP_HW, GRV_HW, STOP_Z = (66.0, 75.5), 3.1, 3.5, SL0 - 0.3
M_STOP = 58.4                                     # 틀이 턱에 닿는 자리(돌릴 때 오른쪽 끝 57.8 보다 0.6 더 감)
GRV_X = STOP_X[0] - M_STOP
NOSE = 9.0
RAIL_X = (16.0, 114.0)                            # 레일(조립 좌표)
BEAM_HW = 21.0
RAIL_S = RAIL_X[0] + NOSE * (SL_HW + RG - 9.0) / 14.0      # 비스듬히 깎고 남은 레일 옆면이 시작하는 곳(틀이 실제로 닿는 길이는 여기부터)

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
SIDE_NEED = 0.77
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
CLOSE_NEED, PAIN = FING_D * 1.1, 140.0
TOL_V = 0.01
RHO = 1.24e-3                                     # 그램/세제곱 mm
FILL_MOLD = 0.9                                   # 틀은 채움 100퍼센트로 뽑음. 그래도 꽉 찬 무게의 0.9배로 봄(연결봉은 1.0배)


# ═════════════════ 기구(k166.ts pose166 과 같은 풀이) ═════════════════
def pin_at(a):
    return O[0] + CR * math.cos(a), O[1] + CR * math.sin(a)


def bound(a, d):
    """핀에서 틀 핀까지 거리가 d 일 때 틀 핀의 x"""
    return O[0] + CR * math.cos(a) + math.sqrt(d * d - (CR * math.sin(a)) ** 2)


N_F = 720


@lru_cache(None)
def table(dirn=1):
    """한 바퀴 표: 크랭크 각 2πi/N_F 에서 틀 핀 x. 핀이 홈 끝을 밀 때만 틀이 움직임(두 바퀴 돌려 자리 잡은 뒤)"""
    m, out = bound(0.0, DMIN), [0.0] * N_F
    for p in range(2):
        for k in range(N_F):
            i = (dirn * k) % N_F
            a = 2 * math.pi * i / N_F
            m = min(max(m, bound(a, DMIN)), bound(a, DMAX))
            out[i] = m
    return tuple(out)


def pose(a, m=None, dirn=1):
    """크랭크 각 a(라디안), 틀 핀 x = m(없으면 표에서). 핀이 홈 끝을 밀면 틈 셋이 차례로 붙은 자리(원판·연결봉이 0.2 씩 비켜남)로 둠"""
    if m is None:
        f = (a / (2 * math.pi)) % 1.0 * N_F
        i = int(f) % N_F
        t = table(dirn)
        m = t[i] + (f - int(f)) * (t[(i + 1) % N_F] - t[i])
        m = min(max(m, bound(a, DMIN)), bound(a, DMAX))
    A = pin_at(a)
    ex, ey = m - A[0], O[1] - A[1]
    d = math.hypot(ex, ey)
    ux, uy = ex / d, ey / d
    e = (max(0.0, D0 - d) - max(0.0, d - D1)) / 3      # + 밀 때, - 끌 때 (0~0.2)
    return dict(a=a, m=m, d=d, beta=math.atan2(ey, ex), O=(O[0] - e * ux, O[1] - e * uy), A=(A[0] - e * ux, A[1] - e * uy),
                M=(m, O[1]), E=(m + e * ux, O[1] + e * uy), e=e)


@lru_cache(None)
def kin_stats():
    t = np.array(table())
    st = np.abs(np.roll(t, -1) - t) < 1e-9
    n = len(t)
    runs, k0 = [], int(np.argmin(st))
    cur = 0
    for k in range(k0, k0 + n + 1):
        if st[k % n]:
            cur += 1
        elif cur:
            runs.append((cur * 360.0 / n, float(t[(k - 1) % n])))
            cur = 0
    return dict(lo=float(t.min()), hi=float(t.max()), stroke=float(t.max() - t.min()), dwell=runs,
                beta=max(abs(math.asin(CR * math.sin(a) / d)) / DEG for d in (DMIN, DMAX) for a in (math.pi / 2,)))


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)



def rail_profiles(hw, z0, z1, zc, slope_deg, gap, wall, base_t):
    """미끄럼 토막과 레일 둘의 가로 단면(가로, 앞뒤). GLM 이 짠 함수(검토해 줄여 씀): 기운 면끼리의 틈도 면에 직각으로 gap"""
    th = math.radians(slope_deg)
    tan_t, sin_t, cos_t = math.tan(th), math.sin(th), math.cos(th)
    dx = (z1 - zc) / tan_t
    slider = Polygon([(-hw, z0), (hw, z0), (hw, zc), (hw - dx, z1), (-hw + dx, z1), (-hw, zc)])
    zc_r = zc + gap * (1.0 - sin_t) / cos_t
    x_tip = hw + gap / sin_t - dx

    def _rail(s):
        xi, xo = s * (hw + gap), s * (hw + gap + wall)
        return Polygon([(xi, base_t - 0.05), (xi, zc_r), (s * x_tip, z1), (xo, z1), (xo, base_t - 0.05)])
    return slider, _rail(1.0), _rail(-1.0)



def along_x(prof, x0, x1):
    """(위아래, 앞뒤) 단면을 x0~x1 로 늘인 입체"""
    return K.prism(prof, x0, x1).rotate((90.0, 0.0, 90.0))


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
SL_PROF, RAIL_U, RAIL_D = rail_profiles(SL_HW, SL0, SL1, SL_ZC, LIP, RG, RAIL_W, Z_BASE)
RAIL_YO = SL_HW + RG + RAIL_W


def pin_head(ang, x=0.0, y=0.0):
    """핀 끝: 둥근 핀이 그대로 올라가고, ang 와 그 반대쪽으로 귀가 EAR_OUT 나옴(밑면 50도 비탈)"""
    r = PIN
    w = r + EAR_OUT
    u0 = math.sqrt(r * r - EAR_W ** 2 / 4)                   # 귀 옆모서리가 핀 둘레와 만나는 곳부터 비탈
    prof = Polygon([(-u0, HE0 - (r - u0) * TC), (u0, HE0 - (r - u0) * TC), (w, HE0 + EAR_OUT * TC), (w, HTOP), (-w, HTOP), (-w, HE0 + EAR_OUT * TC)])
    ears = K.prism(box(-w, -EAR_W / 2, w, EAR_W / 2), CB, HTOP) ^ K.prism(prof, -20.0, 20.0).rotate((90.0, 0.0, 0.0))
    m = _cyl(r, SH - 0.01, HTOP, 0, 0, 96) + ears
    return m.rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def head_plan(ang, c=(0.0, 0.0)):
    g = circ(PIN).union(box(-PIN - EAR_OUT, -EAR_W / 2, PIN + EAR_OUT, EAR_W / 2))
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), *c)


@lru_cache(None)
def lid_local():
    """누름 뚜껑: 핀 끝 귀가 x 쪽, 열린 쪽이 -y(뚜껑을 -y 로 밀어 끼움). 속은 귀 비탈에 맞는 홈, 앞판 가운데에 꼬치가 지나는 구멍"""
    c, w = PIN + CG, PIN + EAR_OUT + 0.35
    zs = HE0 + (c - PIN - CG / math.sin(CONE * DEG)) * TC
    ze = zs + (w - c) * TC
    m = _cyl(CAPR, CB, CT, 0, 0, 128)
    m = m - K.prism(circ(c).union(box(-c, -20.0, c, EAR_W / 2 + CG)), CB - 1.0, CIN)
    prof = Polygon([(-c, zs - 0.01), (c, zs - 0.01), (c, zs), (w, ze), (w, CIN), (-w, CIN), (-w, ze), (-c, zs)])
    m = m - K.prism(prof, -(EAR_W / 2 + CG), 20.0).rotate((90.0, 0.0, 0.0))
    return m - _cyl(LID_D / 2, CB - 1.0, CT + 1.0, 0, 0, 48)


@lru_cache(None)
def disc_plan():
    g = circ(R_D, n=192)
    for k in range(1, 12):
        g = g.difference(circ(WIN_R, (WIN_C * math.cos(k * 30 * DEG), WIN_C * math.sin(k * 30 * DEG)), 48))
    return g


@lru_cache(None)
def disc_local():
    """원판: 원점 = 축, 크랭크 핀이 +x. 핀 끝 귀는 반지름 쪽(홈과 나란할 때만 홈을 지남). 핀 속에 손잡이 꼬치 구멍"""
    m = K.prism(disc_plan(), W0, W1) + _cyl(HUB_DR, W1 - 0.01, TUBE_TOP)
    m = m + K.prism(box(0.0, -BOSS_R, CR, BOSS_R), W1 - 0.01, TUBE_TOP - 0.02)      # 허브와 핀 기둥을 잇는 등
    m = m + _cyl(BOSS_R, W1 - 0.01, SH, CR, 0.0) + pin_head(0.0, CR, 0.0)
    m = m - _cyl(TUBE_R + CLR, W0 - 1, TUBE_TOP + 1, 0, 0, 96)
    return m - _cyl(K.FIT_D / 2, HB0, HTOP + 1, CR, 0.0, 32)


@lru_cache(None)
def bar_local():
    """굴대 빗장(n157 과 같음): 굴대 통 홈에 오른쪽에서 밀어 넣는 납작한 막대, 가운데에 굴대 꼬치 구멍"""
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, CAP0, CAP0 + CAP_T) - _cyl(K.FIT_D / 2, CAP0 - 1, CAP0 + CAP_T + 1, 0, 0, 48)


@lru_cache(None)
def slot_shape():
    return K.stadium((-D1, 0.0), (-D0, 0.0), 2 * (PIN + CLR))


@lru_cache(None)
def eye_hole():
    """틀 핀 구멍: 핀이 도는 둥근 구멍 + 귀 둘이 지나는 위아래 홈"""
    return circ(PIN + CLR).union(box(-EAR_W / 2 - 0.35, -(PIN + EAR_OUT + 0.35), EAR_W / 2 + 0.35, PIN + EAR_OUT + 0.35))


@lru_cache(None)
def rod_plan():
    g = unary_union([K.stadium((-D1, 0), (-D0, 0), 2 * EYE_S), K.stadium((-D0, 0), (0, 0), ROD_W), circ(EYE_M), Polygon([(0.0, -SHIELD[1]), (0.0, SHIELD[1]), (-SHIELD[0], SHIELD[1]), (-SHIELD[2], ROD_W / 2), (-SHIELD[2], -ROD_W / 2), (-SHIELD[0], -SHIELD[1])])]).buffer(3.0).buffer(-3.0)
    return g.difference(slot_shape()).difference(eye_hole())


@lru_cache(None)
def rod_local():
    """홈 연결봉: 원점 = 틀 핀 눈, 홈은 -x 쪽. 가운데에 등줄기"""
    return K.prism(rod_plan(), *Z_L) + K.prism(box(-RIB_X[1], -RIB_W / 2, -RIB_X[0], RIB_W / 2), Z_L[1] - 0.05, RIB_TOP)


@lru_cache(None)
def cells():
    w = (BOX_X[1] - BOX_X[0] - 9.0) / 2
    return [box(BOX_X[0] + 3.0 + k * (w + 3.0), -BOX_HW + 3.0, BOX_X[0] + 3.0 + k * (w + 3.0) + w, BOX_HW - 3.0) for k in (0, 1)]


def roof(hw, z0, z1):
    """지붕꼴 단면: z1 까지 곧고 그 위는 50도 비탈"""
    return Polygon([(-hw, z0), (hw, z0), (hw, z1), (0.0, z1 + hw * TC), (-hw, z1)])


@lru_cache(None)
def mold_local():
    """벽돌 틀: 원점 = 틀 핀. 바닥판(레일 턱 밑에 물림) + 얕은 칸 둘이 파인 상자 + 틀 핀(귀는 위아래) + 꼬치 구멍. 무거워야 잘 멈추므로 속을 비우지 않음"""
    m = along_x(SL_PROF, *SL_X)
    m = m + (K.prism(box(BOX_X[0], -BOX_HW, BOX_X[1], BOX_HW), SL1 - 0.05, BOX_TOP) - K.prism(unary_union(cells()), CELL0, BOX_TOP + 1))
    m = m - along_x(roof(GRV_HW, SL0 - 1.0, SL0), GRV_X, SL_X[1] + 1.0)              # 멈춤 턱이 지나는 홈(왼쪽 끝이 막힘)
    m = m + _cyl(BOSS_R, SL1 - 0.01, SH) + pin_head(90.0)
    return m - _cyl(K.FIT_D / 2, EB0, HTOP + 1, 0, 0, 32)


@lru_cache(None)
def base_plan():
    pegs = {h: K.hole(h) for h in H_ANCH}
    y = O[1]
    g = [circ(BEAM_HW, O), box(O[0], y - BEAM_HW, RAIL_X[0] + 1, y + BEAM_HW), box(RAIL_X[0], y - RAIL_YO, RAIL_X[1], y + RAIL_YO)]
    for h, p in pegs.items():
        g.append(circ(6.7, p))
        g.append(K.stadium(p, O, 13.4) if p[0] < O[0] else K.stadium(p, (p[0], y), 13.4))
    return unary_union(g).buffer(3.0).buffer(-3.0)


def slot_plan():
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤): 바닥에서 곧게, 그 위는 50도 비탈로 좁아져 빗장이 앞으로 못 나옴"""
    dy = (HEAD_TOP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_TOP + 1.0), (-SLOT_HW + dy, HEAD_TOP + 1.0), (-SLOT_HW, SLOT1)])


def bar_slot():
    return K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0))


# 빗장이 앞으로 밀리면 비탈에 걸리는 높이까지 움직임. 원판이 앞으로 노는 양 = 그만큼 + 빗장과 허브 사이
BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (CAP0 + CAP_T)
DISC_FWD = CAP0 + BAR_UP - TUBE_TOP



@lru_cache(None)
def rails():
    y = O[1]
    led = unary_union([box(s * (SL_HW + RG + 0.1) - (LEDGE_W + 0.1 if s > 0 else 0.0), Z_BASE - 0.05, s * (SL_HW + RG + 0.1) + (0.0 if s > 0 else LEDGE_W + 0.1), LEDGE) for s in (1, -1)])
    m = along_x(RAIL_U, *RAIL_X) + along_x(RAIL_D, *RAIL_X) + along_x(led, *RAIL_X)
    nose = unary_union([Polygon([(RAIL_X[0] - 1, s * 9.0), (RAIL_X[0], s * 9.0), (RAIL_X[0] + NOSE, s * 23.0), (RAIL_X[0] - 1, s * 23.0)]) for s in (1, -1)])
    m = m - K.prism(nose, Z_BASE, SL1 + 1.0)                                    # 왼쪽 끝을 비스듬히: 연결봉과의 사이에서 손가락이 밀려 나오게
    m = m + along_x(roof(STOP_HW, Z_BASE - 0.05, STOP_Z), *STOP_X)
    return m.translate((0.0, y, 0.0))


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판 + 원판 굴대 통 + 레일 둘. 꼬치 구멍 다섯"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    m = m + (_cyl(TUBE_R, Z_BASE - 0.01, HEAD_TOP, 0, 0, 96) - bar_slot()).translate((*O, 0.0)) + rails()
    for h in (H_O,) + H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, HEAD_TOP + 1, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_O,) + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}
STATIC = ("받침판", "굴대 꼬치", "굴대 빗장", "뒤판", "바닥판") + tuple(PEG_NAMES.values())
CAP_A_DEG, CAP_M_DEG = 180.0, 90.0                 # 뚜껑 방향: 크랭크 핀 뚜껑은 원판에서, 틀 핀 뚜껑은 틀에서


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "굴대 꼬치": _sk(*O, SK_BACK, SK_BACK + SK_O)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["굴대 빗장"] = bar_local().translate((O[0], O[1], 0.0))
    d["뒤판"] = board_solid()
    d["바닥판"] = base_floor()
    return d


def movers(t):
    q = t["a"] / DEG
    return {
        "원판": _place(disc_local(), q, *t["O"]),
        "손잡이 꼬치": _sk(*t["A"], HB0, HB0 + SK_HAN),
        "손잡이 쪽 뚜껑": _place(lid_local(), q + CAP_A_DEG, *t["A"]),
        "연결봉": _place(rod_local(), t["beta"] / DEG, *t["E"]),
        "벽돌 틀": mold_local().translate((t["M"][0], t["M"][1], 0.0)),
        "마개 꼬치": _sk(*t["M"], EB0, EB0 + SK_CAP),
        "틀 쪽 뚜껑": _place(lid_local(), CAP_M_DEG, *t["M"]),
    }


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


# 맞닿아 움직이거나 끼워진 짝: 놀음 여유 셈에서만 뺌(겹침 검사에는 모두 넣음)
JOINTS = {frozenset(p) for p in [
    ("받침판", "원판"), ("굴대 빗장", "원판"), ("굴대 꼬치", "원판"), ("원판", "연결봉"), ("원판", "손잡이 꼬치"), ("원판", "손잡이 쪽 뚜껑"), ("손잡이 꼬치", "손잡이 쪽 뚜껑"),
    ("연결봉", "손잡이 쪽 뚜껑"), ("연결봉", "손잡이 꼬치"), ("연결봉", "벽돌 틀"), ("벽돌 틀", "마개 꼬치"), ("벽돌 틀", "틀 쪽 뚜껑"), ("마개 꼬치", "틀 쪽 뚜껑"),
    ("연결봉", "틀 쪽 뚜껑"), ("연결봉", "마개 꼬치"), ("받침판", "벽돌 틀")]}


@lru_cache(None)
def _static_overlap():
    st, best = statics(), (0.0, "")
    for p, q in itertools.combinations(st, 2):
        if {p, q} != {"뒤판", "바닥판"}:                      # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
            best = max(best, (hit(st[p], st[q]), f"{p}~{q}"))
    return best if best[0] > 0 else (0.0, "")


def overlaps(d):
    keys = list(d)
    worst, who = _static_overlap()
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if keys[i] in STATIC and keys[j] in STATIC:        # 멈춰 있는 것끼리는 한 번만 잼
                continue
            v = hit(d[keys[i]], d[keys[j]])
            if v > worst:
                worst, who = v, f"{keys[i]}~{keys[j]}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    """두 방향으로 한 바퀴(5도마다) + 틀을 손으로 놀이의 두 끝까지 밀어 둔 자세"""
    worst, who, n = 0.0, "", 0
    for a in range(0, 360, 5):
        q = a * DEG
        for m, nm in ((table(1)[2 * a], "바로"), (table(-1)[2 * a], "거꾸로"), (bound(q, DMIN), "왼쪽 끝까지 밀어 둠"), (min(bound(q, DMAX), M_STOP), "오른쪽 끝까지 밀어 둠")):
            if a % 10 and nm[0] in "왼오":
                continue
            v, w = overlaps(all_solids(pose(q, m)))
            n += 1
            if v > worst:
                worst, who = v, f"{w}(크랭크 {a}도, {nm})"
    return worst, who, n


# ═════════════════ 힘(마찰 원 + 레일, 모든 접촉 같은 마찰) ═════════════════
R_O, R_J = TUBE_R + CLR, PIN + CLR
ZL_ = sum(Z_L) / 2
LAM = 1.0 / math.cos(LIP * DEG)                    # 기운 턱은 앞으로 당기는 힘의 LAM 배로 눌림
Z_SIDE, Z_LIP = (SL0 + SL_ZC) / 2, (SL_ZC + SL1) / 2
ZF = (SL0 + LAM * Z_LIP) / (1 + LAM)
ENDS = ((DMIN, 1), (DMAX, -1))                     # 홈의 틀 쪽 끝을 밀 때(틀을 +로), 먼 쪽 끝을 끌 때(-로)


def _sg(x):
    return math.copysign(1.0, x) if abs(x) > 1e-12 else 0.0


def rail_len(m):
    """틀이 레일에 물린 길이"""
    return min(m + SL_X[1], RAIL_X[1]) - max(m + SL_X[0], RAIL_S)


def grip_parts(m, fx, fy, mu, z=ZL_, y=0.0, x=0.0):
    """틀이 레일을 누르는 힘(뉴턴): (옆면, 앞에서 본 돌아감, 앞뒤로 젖혀짐, 위아래로 기욺). 힘 (fx, fy) 가 틀 핀에서 (x, y), 높이 z 에 걸림"""
    L = rail_len(m)
    s = abs(fy)
    c0, c1 = max(m + SL_X[0], RAIL_S) - m, min(m + SL_X[1], RAIL_X[1]) - m
    out = max(0.0, x - c1, c0 - x)                 # 레일 밖으로 나온 자리를 밀 때
    yaw = 2 * (abs(fx) * abs(y) + s * out + mu * s * SL_HW) / L
    return s, yaw, abs(fx) * abs(z - ZF) / L, s * abs(z - Z_SIDE) / (2 * (SL_HW - 1.5))


def grip(m, fx, fy, mu, **k):
    s, yaw, pitch, roll = grip_parts(m, fx, fy, mu, **k)
    return s + yaw + (1 + LAM) * (pitch + roll)


def solve(a, end, mu, Q, dirn, qm, off=None, iters=800):
    """크랭크 각 a, 홈 끝 end(ENDS 의 번호), 마찰 mu, 틀에 가로로 Q(qm +1 움직임을 막는 쪽, -1 돕는 쪽), off = 손이 틀을 잡은 자리(x, y, z).
    돌려줌 dict(F=연결봉이 틀을 미는 힘, Tq=손이 원판에 줄 돌림힘, grip). 막히면 None, 그 끝에 안 닿으면 False"""
    d, sg = ENDS[end]
    m = bound(a, d)
    ax, ay = O[0] + CR * math.cos(a) - m, CR * math.sin(a)
    e = 1e-6
    vm = dirn * (bound(a + e, d) - bound(a - e, d)) / (2 * e)
    wc = dirn * (math.asin(CR * math.sin(a - e) / d) - math.asin(CR * math.sin(a + e) / d)) / (2 * e)
    sv = _sg(vm) if abs(vm) > 1e-4 else sg
    g, ft, fy, fx, tq = 0.0, 0.0, 0.0, 0.0, 0.0
    qg = 0.0
    for _ in range(iters):
        if off:
            qg = grip(m, Q, 0.0, mu, x=off[0], y=off[1], z=off[2])
        fxn = sv * (mu * (g + qg) + qm * Q)
        tc = -mu * ft * R_J * (_sg(wc - dirn) + _sg(wc))
        fyn = (ay * fxn - tc) / ax
        gn = grip(m, fxn, fyn, mu)
        ftn = math.hypot(fxn, fyn)
        if not math.isfinite(gn) or gn > 1e6 * max(Q, 1.0):
            return None
        done = abs(gn - g) + abs(ftn - ft) < 1e-9 * (1 + gn)
        g, ft, fx, fy = gn, ftn, fxn, fyn
        if done:
            if fx * sg <= 0:
                return False
            tq = (CR * math.cos(a) * fy - CR * math.sin(a) * fx) + dirn * mu * ft * (R_O + R_J)
            return dict(F=(fx, fy), ft=ft, Tq=tq, grip=g + qg, m=m, vm=vm)
    return None


def angles():
    """1도 간격, 멈추는 각(0도·180도)과 연결봉이 가장 기우는 각 둘레 6도는 0.1도 간격"""
    s = {round(float(x), 1) for x in np.arange(0.0, 360.0, 1.0)}
    for c in (0.0, 90.0, 180.0, 270.0):
        s |= {round(float(c + x) % 360.0, 1) for x in np.arange(-6.0, 6.01, 0.1)}
    return sorted(s)


def locked(mu, step=2.0):
    for dirn in (1, -1):
        for end in (0, 1):
            for i in np.arange(0.5, 360.0, step):
                a = i * DEG
                s = solve(a, end, mu, 1.0, dirn, 1)
                if s is False:                      # 그 끝이 틀에서 멀어지는 쪽(닿지 않음)
                    continue
                if s is None or s["Tq"] * dirn <= 0:
                    return (dirn, end, float(i))
    return None


@lru_cache(None)
def lock_mu():
    lo, hi, at = 0.0, 0.2, None
    while hi < 3.0:
        at = locked(hi)
        if at:
            break
        lo, hi = hi, hi + 0.2
    if hi >= 3.0:
        return 3.0, None
    while hi - lo > 0.003:
        mid = (lo + hi) / 2
        a = locked(mid)
        if a:
            hi, at = mid, a
        else:
            lo = mid
    return lo, at


# 손으로 틀을 직접 밀 때 손이 닿는 자리: 상자 앞면 모서리 넷과 가운데, 바닥판 두 끝
PUSH_AT = [(x, y, BOX_TOP) for x in BOX_X for y in (-BOX_HW, 0.0, BOX_HW)] + [(x, y, SL1) for x in SL_X for y in (-BOX_HW, BOX_HW)]


@lru_cache(None)
def push_lock():
    """틀을 손으로 어느 자리에서 밀어도 레일에 안 끼는 마찰의 한계(미는 힘 1 에 레일 마찰 합이 1 이 되는 마찰)"""
    best = (9.0, None)
    for m in (bound(math.pi, DMIN), kin_stats()["lo"], kin_stats()["hi"], bound(0.0, DMAX)):
        for x, y, z in PUSH_AT:
            g = grip(m, 1.0, 0.0, 0.0, x=x, y=y, z=z)
            best = min(best, (1.0 / g if g > 0 else 9.0, (x, y, z)), key=lambda v: v[0])
    return best


@lru_cache(None)
def hold_cases():
    """가) 틀을 HOLD 까지 붙잡고(자리: 상자 모서리·가운데) 손잡이를 손 10 N 으로 억지로 돌림, 나) 원판을 붙잡고 틀을 HOLD 로 밂. 마찰 0·0.2·0.3·0.5, 두 방향, 홈 두 끝.
    (각, 끝, 마찰, 가/나, 곱하는 수, 풀이) — 힘은 Q 에 비례"""
    out, th = [], HAND * CR
    offs = (None, (BOX_X[1], BOX_HW, BOX_TOP), (BOX_X[0], -BOX_HW, BOX_TOP))
    for mu in (0.0, 0.2, 0.3, 0.5):
        for dirn in (1, -1):
            for end in (0, 1):
                for i in angles():
                    for qm in (1, -1):
                        for off in offs:
                            s = solve(i * DEG, end, mu, 1.0, dirn, qm, off)
                            if not s:
                                continue
                            q = min(HOLD, th / max(abs(s["Tq"]), 1e-9)) if qm > 0 else HOLD
                            out.append((i, end, mu, qm, q, s))
    return out


@lru_cache(None)
def hold_forces():
    c = hold_cases()
    b = max(c, key=lambda v: v[4] * v[5]["ft"])
    return dict(F=b[4] * b[5]["ft"], at=(b[0], b[2], b[3]), comp=max(q * s["ft"] for i, e, mu, qm, q, s in c if e == 0), grip=max(q * s["grip"] for *_, q, s in c))


# ═════════════════ 무게로 멈춰 있음(원본도 같음) ═════════════════
@lru_cache(None)
def weights():
    """(틀 쪽 무게, 연결봉 무게(그램), 연결봉 무게 중심이 틀 핀에서 떨어진 거리)"""
    r = K.to_mesh(rod_local())
    ex = sum(float(m.volume()) for m in (lid_local(), _sk(0, 0, 0, SK_CAP))) * RHO * 0.5
    return float(mold_local().volume()) * RHO * FILL_MOLD + ex, float(r.volume) * RHO, abs(float(r.center_mass[0]))




def hold_drag(mu, i, rps=0.0, dirn=1):
    """멈춘 틀을 붙드는 마찰과 핀이 홈 옆면을 미끄러지며 틀을 끄는 힘(뉴턴). 연결봉 무게가 핀에 얹힌 몫만 틀을 끎. rps 가 있으면 핀이 봉 끝을 위아래로 흔드는 힘을 더함"""
    wm, wr, xg = (v if k == 2 else v * 9.81e-3 for k, v in enumerate(weights()))
    acc = CR * (2 * math.pi * rps) ** 2 / 9810.0
    p = pose(2 * math.pi * i / N_F, table(dirn)[i])
    cb, sb, d = math.cos(p["beta"]), abs(math.sin(p["beta"])), p["d"]
    n = wr * (1 + acc) * (xg * cb + mu * R_J) / (d - mu * R_J)
    return mu * (wm + wr - n * (cb + mu * sb)), n * (sb + mu * cb)


def rest_ratio(mu, rps=0.0, dirn=1):
    """멈춤 동안 붙드는 마찰이 끄는 힘의 몇 배인지(가장 작은 값)"""
    t, best = table(dirn), 1e9
    for i in range(0, N_F, 4):
        if abs(t[(i + 1) % N_F] - t[i]) > 1e-9 or abs(t[i] - t[i - 1]) > 1e-9:
            continue
        h, d = hold_drag(mu, i, rps, dirn)
        best = min(best, h / d)
    return best


@lru_cache(None)
def _bounds(step):
    n = int(round(360.0 / step))
    return [bound(i * step * DEG, DMIN) for i in range(n)], [bound(i * step * DEG, DMAX) for i in range(n)]


@lru_cache(None)
def dwell_sim(rps, mu, dirn=1, e=0.0, turns=5, step=0.05):
    """손잡이를 1초에 rps 바퀴로 고르게 돌릴 때의 시간 흉내. 틀은 홈 끝이 밀 때 따라가고, 핀이 느려지면 앞서 미끄러지다 마찰로 멈춤.
    오른쪽은 받침판의 멈춤 턱(M_STOP), 왼쪽은 홈 끝이 핀에 닿아 섬. 부딪히면 빠르기의 e 배로 되튐(n153 과 같음).
    돌려줌 dict(right·left = 두 끝에서 멈춘 각의 최솟값, over = 두 끝을 넘어간 거리, v_stop = 멈춤 턱에 부딪힌 빠르기, v_pin = 핀과 홈 끝이 부딪힌 빠르기의 최댓값(mm/초))"""
    wm, wr, _ = weights()
    fr, dr = min((hold_drag(mu, i, rps, dirn) for i in range(0, N_F, 8)), key=lambda v: v[0] - v[1])
    dt = step / 360.0 / rps
    dec = max(0.0, fr - dr) / ((wm + wr) * 1e-3) * 1000.0 * dt
    LO, HI = _bounds(step)
    n, m, v = len(LO), LO[0], 0.0
    lo, hi, mid = LO[0], HI[0], (LO[0] + HI[n // 2]) / 2
    out = dict(right=1e9, left=1e9, over=[0.0, 0.0], v_stop=0.0, v_pin=0.0)
    for r in range(turns):
        still, mn, mx = [0.0, 0.0], 1e9, -1e9
        for i in range(1, n + 1):
            pl, ph = lo, hi
            lo, hi = LO[dirn * i % n], HI[dirn * i % n]
            m += v * dt
            v = math.copysign(max(0.0, abs(v) - dec), v)
            if m > M_STOP and v > 0:
                out["v_stop"] = max(out["v_stop"], v)
                m, v = M_STOP, -e * v
            if m < lo:
                w = (lo - pl) / dt
                out["v_pin"] = max(out["v_pin"], w - v)
                m, v = lo, w + e * max(0.0, w - v)
            elif m > hi:
                w = (hi - ph) / dt
                out["v_pin"] = max(out["v_pin"], v - w)
                m, v = hi, w - e * max(0.0, v - w)
            elif v == 0.0:
                still[0 if m > mid else 1] += step
            mn, mx = min(mn, m), max(mx, m)
        if r >= 2:
            out["right"], out["left"] = min(out["right"], still[0]), min(out["left"], still[1])
            out["over"] = [max(out["over"][0], mx - LO[0]), max(out["over"][1], HI[n // 2] - mn)]
    return out


RPS_FAST = 2.0                                    # 가장 빠른 손(n128·n153 과 같음)


def rail_sigma(m, sd, yaw, pit, rol):
    """레일 뿌리 응력: 옆으로 미는 몫과 턱을 앞으로 미는 몫이 레일을 휨"""
    L = rail_len(m)
    return (LAM * (pit + rol) * (SL1 - Z_BASE) + (sd + yaw) * (Z_SIDE - Z_BASE)) / (min(L / 2, 2 * (SL1 - Z_BASE)) * RAIL_W ** 2 / 6)


@lru_cache(None)
def impact():
    """1초에 두 바퀴로 돌릴 때 부딪히는 두 곳(n153 방식: 힘 = 빠르기 곱하기 무게와 굳기의 제곱근, 플라스틱 굳기 2000, 손과 원판은 안 밀리는 것으로 봄).
    가) 틀 홈의 막힌 끝이 멈춤 턱에, 나) 핀이 홈 끝에(쉬던 틀을 다시 움직일 때 포함). 틀과 연결봉은 속이 꽉 찬 무게"""
    e_, nu = 2000.0, 0.35
    runs = [dwell_sim(RPS_FAST, mu, d, e) for mu in (0.2, 0.3, 0.5) for d in (1, -1) for e in (0.0, 0.5)]
    wm, wr, _ = weights()
    ms = (wm / FILL_MOLD + wr) * 1e-6
    st = K.prism(box(STOP_X[0] - 1.0, -9.0, STOP_X[0] + 1.0, 9.0), 0.0, 20.0) ^ base_asm().translate((0.0, -O[1], 0.0))
    area = K.D.man_slice(st.rotate((0.0, 90.0, 0.0)), -(STOP_X[0] + 0.5)).intersection(box(SL0, -9.0, 20.0, 9.0)).area     # 틀 밑면보다 앞으로 나온 턱의 앞에서 본 넓이
    k1 = math.sqrt(area / math.pi) * e_ / (1 - nu ** 2)
    (a0, *_), (a1, *_), _ = rod_sections()
    k_c = math.pi / 4 * e_ / 2 / (1 - nu ** 2) * (Z_L[1] - Z_L[0])                 # 둥근 핀이 벽을 누르는 굳기(n153)
    k2 = 1.0 / ((RIB_X[0] + D0 - PIN - RIB_X[1]) / (e_ * a0) + (RIB_X[1] - RIB_X[0]) / (e_ * a1) + 2 / k_c)
    v1, v2 = max(r["v_stop"] for r in runs), max(r["v_pin"] for r in runs)
    f1, f2 = v1 * math.sqrt(ms * k1), v2 * math.sqrt(ms * k2)
    rail = max(rail_sigma(bound(a, d), *grip_parts(bound(a, d), f2 * math.cos(b), f2 * math.sin(b), 0.5))
               for d in (DMIN, DMAX) for a in np.arange(0.0, 2 * math.pi, 0.05) for b in (math.asin(CR * math.sin(a) / d),))
    root = f1 * (STOP_Z + STOP_HW * TC / 3 - Z_BASE) / (2 * STOP_HW * (STOP_X[1] - STOP_X[0]) ** 2 / 6)
    pegs = [K.hole(h) for h in (H_O,) + H_ANCH]
    pull = peg_pull_multi(base_plan().simplify(0.2), pegs, [((STOP_X[0], O[1], STOP_Z + STOP_HW * TC), (f1, 0.0, 0.0))])[0]
    return dict(v=(v1, v2), F=(f1, f2), area=area, face=f1 / area, root=root, rail=rail, pull=pull, runs=runs)


# ═════════════════ 틈·놀음(실제 입체) ═════════════════
BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * TC - (CAP0 + CAP_T)      # 빗장이 앞으로 밀리면 비탈에 걸리는 높이까지
DISC_FWD = CAP0 + BAR_UP - TUBE_TOP


@lru_cache(None)
def lash_solid():
    """크랭크를 붙잡고 틀을 좌우로 밀어, 실제 입체가 파고들기 직전까지 간 거리를 잼(두 자리). [(크랭크 각, 잰 거리, 원본 홈 빈 길이로 셈한 거리, 틈이 하나도 없을 때의 거리)]"""
    out, st = [], statics()
    for a in (0.0, 90.0, 180.0, 270.0):
        q, w = a * DEG, []
        for d, s in ENDS:
            def deep(x):
                A = pin_at(q)
                ux, uy = x - A[0], O[1] - A[1]
                n = math.hypot(ux, uy)
                ux, uy = s * CLR * ux / n, s * CLR * uy / n
                di = _place(disc_local(), a, O[0] - ux, O[1] - uy)
                ro = _place(rod_local(), math.degrees(math.atan2(O[1] - A[1], x - A[0])), x + ux, O[1] + uy)
                mo = mold_local().translate((x, O[1], 0.0))
                return hit(di, ro) + hit(ro, mo) + hit(di, st["받침판"]) > 0.02
            lo, hi = bound(q, d) + s * 1.0, bound(q, d) - s * 1.0
            for _ in range(14):
                m = (lo + hi) / 2
                lo, hi = (lo, m) if deep(m) else (m, hi)
            w.append((lo + hi) / 2)
        ideal = lambda e: bound(q, DMAX - e) - bound(q, DMIN + e)   # noqa: E731
        out.append((a, w[1] - w[0], ideal(0.0), ideal(3 * CLR)))
    return out


def lift(m, z):
    return m.translate((0.0, 0.0, float(z)))


@lru_cache(None)
def keep_report():
    """손으로 앞이나 옆으로 당겨도 모양에 걸리는지 입체를 실제로 움직여 봄. [(무엇, 놀음 안에서 겹침 최대, 놀음을 넘겨 움직일 때 걸리는 부피의 최솟값)]"""
    st = statics()
    bar, base, sk = st["굴대 빗장"], st["받침판"], st["굴대 꼬치"]
    out = []
    free, b1 = 0.0, 1e9
    for a in range(0, 360, 30):
        w = _place(disc_local(), a, *O)
        free = max(free, hit(lift(w, DISC_FWD - 0.02), lift(bar, BAR_UP - 0.02)), hit(lift(w, DISC_FWD - 0.02), base))
        b1 = min([b1] + [hit(lift(w, DISC_FWD + z), lift(bar, BAR_UP)) for z in (0.3, 1.0, 2.0)])
    out.append(("원판을 앞으로 당기면 굴대 빗장에", free, b1))
    out.append(("굴대 빗장을 앞으로 밀면 굴대 통 비탈에", hit(lift(bar, BAR_UP - 0.02), base), min(hit(lift(bar, BAR_UP + z), base) for z in (0.2, 0.6, 1.2, 1.8))))
    out.append(("굴대 빗장을 옆으로 밀면 굴대 꼬치에", 0.0, min(hit(bar.translate((s * x, 0, 0)), sk) for s in (1, -1) for x in (0.4, 1.0, 2.0, 3.0))))
    fa = fm = 0.0
    ba = bm = 1e9
    for a in range(0, 360, 20):                                   # 핀이 홈 어디에 있든(두 끝과 가운데)
        q = a * DEG
        for k in (0.0, 0.5, 1.0):
            d = movers(pose(q, bound(q, DMIN) * (1 - k) + bound(q, DMAX) * k))
            up = CB - Z_L[1]
            fa = max(fa, hit(lift(d["연결봉"], up - 0.02), d["손잡이 쪽 뚜껑"]))
            fm = max(fm, hit(lift(d["연결봉"], up - 0.02), d["틀 쪽 뚜껑"]))
            for z in (0.2, 0.8, 1.6):
                ba = min(ba, hit(lift(d["연결봉"], up + z), d["손잡이 쪽 뚜껑"]))
                bm = min(bm, hit(lift(d["연결봉"], up + z), d["틀 쪽 뚜껑"]))
    out += [("연결봉을 앞으로 당기면 손잡이 쪽 뚜껑에", fa, ba), ("연결봉을 앞으로 당기면 틀 쪽 뚜껑에", fm, bm)]
    d = movers(pose(0.3))
    for lid, pin, pg in (("손잡이 쪽 뚜껑", "원판", "손잡이 꼬치"), ("틀 쪽 뚜껑", "벽돌 틀", "마개 꼬치")):
        g = CG / math.cos(CONE * DEG)
        out.append((f"{lid}을 앞으로 당기면 핀 끝 귀에", hit(lift(d[lid], g - 0.03), d[pin]), min(hit(lift(d[lid], g + z), d[pin]) for z in (0.2, 0.8, 1.6))))
        out.append((f"{lid}을 옆으로 밀면 꼬치나 핀에", 0.0,
                    min(hit(d[lid].translate((r * math.cos(b * DEG), r * math.sin(b * DEG), 0)), d[pg]) + hit(d[lid].translate((r * math.cos(b * DEG), r * math.sin(b * DEG), 0)), d[pin])
                        for b in range(0, 360, 30) for r in (0.6, 1.5, 3.0))))
    mo = d["벽돌 틀"]
    z0 = MOLD_FWD
    out.append(("벽돌 틀을 앞으로 당기면 레일 턱에", hit(lift(mo, z0 - 0.03), base), min(hit(lift(mo, z0 + z), base) for z in (0.2, 1.0, 2.5))))
    return out


MOLD_FWD = RG / math.cos(LIP * DEG)                              # 틀이 레일 턱에 걸릴 때까지 앞으로



def bar_force(r_front):
    """손 10 뉴턴이 원판을 가장 나쁘게 기울일 때 빗장이 받는 힘(뒤는 받침판 가장자리, 앞은 빗장의 r_front 자리에 닿음). 앞으로 당기는 몫과 옆으로 미는 몫이 가장 나쁘게 섞인 방향"""
    pull = HAND * (CR + BEAM_HW) / (BEAM_HW + r_front)
    push = HAND * (Z_HAND - (W0 + TUBE_TOP) / 2) / (BEAM_HW + r_front)
    return math.hypot(pull, push)


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수). GLM 이 짠 함수(네모·원으로 대조해 씀)"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y = c[:-1, 0], c[:-1, 1]
    xn, yn = c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


@lru_cache(None)
def bar_stress():
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨). 뿔은 한쪽이 힘을 다 받고, 비탈이 바깥으로 벌리는 몫까지 더함"""
    seg = circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0))
    ar, cy, _, wl, _ = section_props(seg)
    n1 = bar_force(CAP_HW)
    horn = n1 / ar + n1 * (math.tan(CONE * DEG) * (CAP0 + CAP_T + BAR_UP - SLOT0) + cy - CAP_HW) / wl
    n2 = bar_force(CAP_R)
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)             # 뿔이 빗장을 누르는 끝
    m = n2 * (CAP_R - xe)
    solid, holed = 2 * CAP_HW * CAP_T ** 2 / 6, (2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6
    return horn, max(m / solid, m * TUBE_R / (xe + TUBE_R) / holed), n1


# ═════════════════ 치우친 손 힘(n157 과 같은 셈) ═════════════════
def side_arm(z):
    """손가락 하나가 높이 z 에서 옆으로만 밀 때, 마찰 계수 1 마다 손 힘 1 뉴턴이 만드는 막는 돌림힘(mm): 기울이는 힘을 받침판(뒤)과 빗장(앞)이 짝으로 받고, 굴대 통 옆면 마찰을 더함"""
    return (z - TUBE_TOP) + TUBE_R + CLR


def side_push(z, mu):
    return HAND * (CR - mu * side_arm(z))


def side_lock(z):
    return CR / side_arm(z)


@lru_cache(None)
def drive_torque(mu):
    """틀과 연결봉 무게, 1초 두 바퀴의 빨라짐까지 이기며 돌리는 데 드는 돌림힘(뉴턴밀리미터)의 최댓값"""
    wm, wr, _ = weights()
    q = mu * (wm + wr) * 9.81e-3 + (wm + wr) * 1e-6 * CR * (4 * math.pi) ** 2 * (1 + CR / DMIN)
    w = 0.0
    for dirn in (1, -1):
        for end in (0, 1):
            for i in range(0, 360, 2):
                s = solve((i + 0.5) * DEG, end, mu, q, dirn, 1)
                if s is None:
                    return 1e9
                if s:
                    w = max(w, abs(s["Tq"]))
    return w


# ═════════════════ 기울기를 실제 입체로 ═════════════════
def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    t = th / DEG
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((t, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))




def disc_tilt():
    """원판이 굴대 통 위에서 가장 많이 기우는 각(라디안): 구멍 틈과, 뒤는 받침판 가장자리·앞은 빗장 옆 가장자리에 닿을 때까지 중 작은 값"""
    return min(2 * CLR / (TUBE_TOP - W0), (W0 - Z_BASE + DISC_FWD) / (BEAM_HW + CAP_HW))


def mold_tilts():
    """틀이 레일 안에서 기우는 각(라디안): 앞뒤로 젖혀짐, 위아래로 기욺"""
    up = MOLD_FWD + SL0 - LEDGE
    return up / (SL_X[1] - SL_X[0]), up / (2 * (SL_HW - LEDGE_W))


@lru_cache(None)
def tilt_gaps():
    """원판(손잡이·뚜껑과 함께)과 벽돌 틀(뚜껑과 함께)을 틈만큼 여덟 방향으로 실제로 기울여, 맞닿아 움직이는 짝 밖의 부품과 레일까지 가장 가까운 거리. [(거리, 무엇, 각, 기운 각)]"""
    st = statics()
    groups = ((("원판", "손잡이 꼬치", "손잡이 쪽 뚜껑"), disc_tilt()), (("벽돌 틀", "마개 꼬치", "틀 쪽 뚜껑"), max(mold_tilts())), (("연결봉",), (Z_L[0] - SH + CB - Z_L[1]) / (2 * EYE_S)))
    out = []
    for gi, (names, th) in enumerate(groups):
        best = (1e9, "", 0)
        for a in range(0, 360, 20):
            t = pose(a * DEG)
            d = movers(t)
            c = ((*O, (W0 + TUBE_TOP) / 2), (t["m"] + sum(SL_X) / 2, O[1], (SL0 + SL1) / 2), (*t["E"], ZL_))[gi]
            oth = {k: m for k, m in {**d, **st}.items() if k not in names}
            for az in range(0, 360, 45):
                if gi == 2 and az % 180 == 90:                      # 연결봉은 두 핀이 받쳐 길이 쪽 축 둘레로만 크게 기욺(길이 쪽은 아래 놀음 셈에)
                    continue
                if gi == 2:
                    az = t["beta"] / DEG + (0 if az < 180 else 180)
                    th_ = th
                else:
                    th_ = th
                for n in names:
                    m = tilt_solid(d[n], th_, az, c)
                    for k, q in oth.items():
                        if frozenset((n, k)) in JOINTS or not _bb_hit(m, q, 3.0):
                            continue
                        g = float(m.min_gap(q, 3.0))
                        if g < best[0]:
                            best = (g, f"{n}~{k}", a)
        out.append((*best, th / DEG))
    return out


def _deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤). 받치는 부품이 움직인 만큼 더함"""
    tw = disc_tilt()
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = (0.0, 0.0, 0.0)
    ro = CR + BOSS_R
    d["굴대 빗장"] = (0.3, BAR_UP, 0.1)
    d["원판"] = (CLR + tw * (Z_L[1] - W0), DISC_FWD + tw * ro, W0 - Z_BASE)
    d["손잡이 꼬치"] = (CLR + tw * (HB0 + SK_HAN - W0), d["원판"][1], d["원판"][2])
    tp, tr = mold_tilts()
    d["벽돌 틀"] = (RG + tr * (BOX_TOP - SL0), MOLD_FWD + max(tp * 33.0, tr * SL_HW), SL0 - LEDGE)
    d["마개 꼬치"] = d["벽돌 틀"]
    lg = CG / math.cos(CONE * DEG)
    for k, b in (("손잡이 쪽 뚜껑", "원판"), ("틀 쪽 뚜껑", "벽돌 틀")):
        d[k] = (d[b][0] + 0.35, d[b][1] + lg, d[b][2] + CIN - HTOP)
    d["연결봉"] = (CLR + max(d["원판"][0], d["벽돌 틀"][0]), CB - Z_L[1] + lg + max(d["원판"][1], d["벽돌 틀"][1]), Z_L[0] - SH + d["원판"][2])
    return d


@lru_cache(None)
def play_margins():
    """맞닿아 움직이는 짝 밖의 모든 쌍, 한 바퀴 10도마다(n145 와 같은 셈). 가장 빠듯한 셋"""
    dl = _deltas()
    best = {}
    for a in range(0, 360, 10):
        d = all_solids(pose(math.radians(a)))
        names = list(d)
        for i, p in enumerate(names):
            for q in names[i + 1:]:
                if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 8.0):
                    continue
                g = float(d[p].min_gap(d[q], 8.0))
                if g >= 8.0:
                    continue
                bp, bq = d[p].bounding_box(), d[q].bounding_box()
                over = min(bp[3], bq[3]) - max(bp[0], bq[0]) > 0 and min(bp[4], bq[4]) - max(bp[1], bq[1]) > 0 and \
                    K.D.man_project(d[p]).intersection(K.D.man_project(d[q])).area > 0.5
                if over:
                    lo, hi = (p, q) if bp[2] + bp[5] < bq[2] + bq[5] else (q, p)
                    need = dl[lo][1] + dl[hi][2]
                else:
                    need = dl[p][0] + dl[q][0]
                m = g - need
                if not over:                                   # 앞에서 본 모양이 안 겹치거나, 앞뒤로 떨어져 있거나 둘 가운데 하나만 지켜져도 안 닿음
                    lo, hi = (p, q) if bp[2] + bp[5] < bq[2] + bq[5] else (q, p)
                    gz = d[hi].bounding_box()[2] - d[lo].bounding_box()[5]
                    nz = dl[lo][1] + dl[hi][2]
                    if gz - nz > m:
                        m, g, need = gz - nz, gz, nz
                if m < best.get((p, q), (1e9,))[0]:
                    best[(p, q)] = (m, g, need, a)
    return sorted(best.items(), key=lambda kv: kv[1][0])[:4], dl


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
disc_make = lru_cache(None)(lambda: _flat(disc_local()))
bar_make = lru_cache(None)(lambda: _flat(bar_local()))
rod_make = lru_cache(None)(lambda: _flat(rod_local()))
mold_make = lru_cache(None)(lambda: _flat(mold_local()))
lid_make = lru_cache(None)(lambda: _flat(lid_local().rotate((180.0, 0.0, 0.0))))

PARTS = [
    dict(file="166-base.stl", label="받침판(원판 굴대 통과 레일 둘 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대 통이 위로 서게 뽑아요. 레일 턱이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="166-disc.stl", label="원판(크랭크 핀 한 몸)", count=1, make=disc_make, pose="뒷면을 바닥에 놓고 크랭크 핀이 위로 서게 뽑아요"),
    dict(file="166-bar.stl", label="굴대 빗장(문빗장처럼 가로질러 원판을 막는 작은 막대)", count=1, make=bar_make, pose="납작하게 놓고 뽑아요"),
    dict(file="166-rod.stl", label="홈 연결봉(한쪽 끝에 긴 홈)", count=1, make=rod_make, pose="납작한 면을 바닥에 놓고 볼록한 등줄기가 위를 보게 뽑아요"),
    dict(file="166-mold.stl", label="벽돌 틀(핀 한 몸)", count=1, make=mold_make,
         pose="넓은 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요. 속을 꽉 채워서(채움 100퍼센트) 무겁게 뽑아요"),
    dict(file="166-lid.stl", label="누름 뚜껑(핀 끝에 옆으로 밀어 끼우는 둥근 뚜껑)", count=2, make=lid_make, pose="구멍이 하나 뚫린 평평한 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(뚜껑을 지나 크랭크 핀 속 끝까지)", at=[]),
    dict(len=SK_O, count=1, use="원판 굴대 꼬치(빗장과 굴대 통 속을 지나 뒤판에)", at=[H_O]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
    dict(len=SK_CAP, count=1, use="마개(뚜껑을 지나 벽돌 틀 핀 속 끝까지)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

# ═════════════════ 응력 ═════════════════
Z_HAND = HB0 + SK_HAN - FING_L / 2                 # 손가락이 미는 높이(꼬치 끝 15 mm 의 가운데)


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_width(plan, c, r_off, ang_deg):
    """판 위 점 c 에서 ang_deg 쪽으로 r_off 떨어진 곳을 직각으로 자른 폭. GLM 이 짠 함수(검토해 줄여 씀)"""
    from shapely.geometry import LineString
    a = math.radians(ang_deg)
    p = Point(c[0] + r_off * math.cos(a), c[1] + r_off * math.sin(a))
    ux, uy = -math.sin(a) * 400.0, math.cos(a) * 400.0
    cut = LineString([(p.x - ux, p.y - uy), (p.x + ux, p.y + uy)]).intersection(plan)
    return next((g.length for g in getattr(cut, "geoms", (cut,)) if g.distance(p) < 1e-6), 0.0)



def buckle_load(segs, e=2000.0, n=300):
    """양 끝이 핀으로 받쳐진, 굵기가 구간마다 다른 기둥이 휘어지기 시작하는 힘(뉴턴). GLM 이 짠 함수(행렬이 대칭이 되게 고쳐 씀, 고른 기둥의 닫힌 식과 대조)"""
    segs = [(float(a), float(b)) for a, b in segs]
    h = sum(a for a, _ in segs) / n
    x = np.arange(1, n) * h
    idx = np.clip(np.searchsorted(np.cumsum([a for a, _ in segs]), x, side="right"), 0, len(segs) - 1)
    r = np.sqrt(e * np.array([b for _, b in segs])[idx]) / h
    m = 2.0 * np.eye(n - 1) - np.eye(n - 1, k=1) - np.eye(n - 1, k=-1)
    return float(np.linalg.eigvalsh(r[:, None] * m * r[None, :]).min())


def rod_sections():
    """연결봉 단면: (납작한 곳, 등줄기 있는 곳) 의 (넓이, 앞뒤 가운데, 앞뒤로 휠 때 관성 모멘트, 단면 계수), 위아래로 휠 때 단면 계수"""
    t = Z_L[1] - Z_L[0]
    flat = box(-ROD_W / 2, Z_L[0], ROD_W / 2, Z_L[1])
    rib = flat.union(box(-RIB_W / 2, Z_L[0], RIB_W / 2, RIB_TOP))
    return section_props(flat), section_props(rib), t * ROD_W ** 2 / 6


@lru_cache(None)
def rod_buckle():
    (_, _, i0, *_), (_, _, i1, *_), _ = rod_sections()
    slot_i = 2 * (EYE_S - PIN - CLR) * (Z_L[1] - Z_L[0]) ** 3 / 12     # 홈 옆 두 살
    return {nm: buckle_load([(RIB_X[0], i0), (RIB_X[1] - RIB_X[0], i1), (D0 - PIN - RIB_X[1], i0)] + ([(d - D0 + PIN, slot_i)])) for nm, d in (("밀 때", DMIN),)}["밀 때"]


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    fit = K.FIT_D
    h = hold_forces()
    F = h["F"]
    mh = HAND * (Z_HAND - Z_BASE)
    rail = moldp = 0.0
    slab = (SL_HW * 2 - 6.0 - 2 * GRV_HW) * (SL_ZC - SL0 + 2.0) ** 2 / 6
    for i, end, mu, qm, q, s in hold_cases():
        fx, fy = s["F"]
        L = rail_len(s["m"])
        sd, yaw, pit, rol = (x * q for x in grip_parts(s["m"], fx, fy, mu))
        # 손이 틀 상자 모서리를 잡은 몫
        yaw += 2 * q * BOX_HW / L
        pit += q * (BOX_TOP - ZF) / L
        rail = max(rail, rail_sigma(s["m"], sd, yaw, pit, rol))
        moldp = max(moldp, (abs(fx) * q * (ZL_ - SL0) + abs(fy) * q * (ZL_ - SL0)) / slab)
    push = HAND * (BOX_TOP - Z_BASE)
    rail = max(rail, LAM * push / (SL_HW * 2) * (SL1 - Z_BASE) / (12.0 * RAIL_W ** 2 / 6))
    wid = min(section_width(base_plan(), O, TUBE_R, a) for a in (0, 90, 270))
    ribp = affinity.translate(box(-BOSS_R, 0.0, BOSS_R, TUBE_TOP - W0), 0.0, 0.0)
    (a0, z0, _, w0a, w0b), (a1, z1, _, w1a, w1b), wy = rod_sections()
    side = HAND * DMAX / 4                             # 연결봉 가운데를 손 10 N 으로 위아래나 앞으로 밂
    r1 = max(F / a1 + (F * abs(z1 - ZL_) + side) / min(w1a, w1b), F / a1 + side / wy)
    r0 = F / a0 + HAND / 2 * RIB_X[0] / min(w0a, w0b)
    tail = HAND * (D1 - RIB_X[1]) * RIB_X[1] / D1 / min(w0a, w0b)
    zs = _w(K.SKEWER_D)
    lip = 2 * HAND                                     # 연결봉을 앞으로 10 N 당겨 지렛대로 두 배
    hl = EAR_OUT * TC + 0.6
    horn, barb, n1 = bar_stress()
    return [
        ("원판 굴대 통 뿌리", (F * (ZL_ - Z_BASE) + mh) / _w(2 * TUBE_R, fit), LIM_X),
        ("크랭크 핀 기둥 뿌리", (F * (ZL_ - TUBE_TOP) + HAND * (Z_HAND - TUBE_TOP)) / _w(2 * BOSS_R, fit), LIM_X),
        ("크랭크 핀 뿌리", (F * (ZL_ - SH) + HAND * (Z_HAND - SH)) / _w(2 * PIN, fit), LIM_X),
        ("틀 핀 뿌리", (F * (ZL_ - SH) + HAND * (EB0 + SK_CAP - SH)) / _w(2 * PIN, fit), LIM_X),
        ("틀 핀 어깨 뿌리", (F * (ZL_ - SL1) + HAND * (EB0 + SK_CAP - SL1)) / _w(2 * BOSS_R, fit), LIM_X),
        ("핀 끝 귀(연결봉을 앞으로 10 뉴턴으로 당겨 지렛대로 20 뉴턴)", lip / 2 * EAR_OUT / (EAR_W * hl ** 2 / 6), LIM_X),
        ("뚜껑 턱(같은 힘)", lip / 2 * (EAR_OUT + 0.35) / (EAR_W * (HE0 - CB + EAR_OUT * TC) ** 2 / 6), LIM_X),
        ("레일 뿌리", rail, LIM_X),
        ("멈춤 턱 뿌리(틀을 손으로 50 뉴턴으로 밀 때)", HOLD * (STOP_Z + STOP_HW * TC / 3 - Z_BASE) / (2 * STOP_HW * (STOP_X[1] - STOP_X[0]) ** 2 / 6), LIM_X),
        ("굴대 통 끝 빗장 홈 뿔", horn, LIM_X),
        ("굴대 빗장 휨", barb, LIM_P),
        ("원판 판(핀과 허브 사이, 등 높이까지)", (F * (ZL_ - (W0 + TUBE_TOP) / 2) + HAND * (Z_HAND - (W0 + TUBE_TOP) / 2)) / section_props(ribp)[3], LIM_P),
        ("받침판 판(굴대 통 둘레)", (F * (ZL_ - Z_BASE) + mh) / (wid * Z_BASE ** 2 / 6), LIM_P),
        ("벽돌 틀 바닥판(핀 둘레)", moldp, LIM_P),
        ("연결봉 등줄기 있는 곳(가운데를 손 10 뉴턴으로 함께 밂)", r1, LIM_P),
        ("연결봉 납작한 곳", max(r0, F / a0 + tail), LIM_P),
        ("홈 끝·틀 핀 눈 벽(당김, 굽은 벽이라 2.5배)", 2.5 * F / (2 * (EYE_S - PIN - CLR) * (Z_L[1] - Z_L[0])), LIM_P),
        ("손잡이 꼬치 휨", HAND * (Z_HAND - HTOP) / zs, LIM_SK),
    ]


# ═════════════════ 받침판 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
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
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


@lru_cache(None)
def anchor_pull():
    """손잡이 손 10 N(비스듬한 쪽까지 26 방향, 12 자세) 만 / 틀을 손으로 HOLD 까지 붙잡은 채(좌우) / 틀 상자·뚜껑을 손 10 N 으로 아무 쪽(26 방향)"""
    plan = base_plan().simplify(0.2)
    pegs = [K.hole(h) for h in (H_O,) + H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이만": 0.0, "틀을 붙잡고 손잡이를 돌림": 0.0, "틀이나 연결봉을 아무 쪽으로 당김": 0.0}
    for k in range(12):
        t = pose(2 * math.pi * k / 12)
        for dv in dirs:
            hand = ((*t["A"], Z_HAND), tuple(HAND * x for x in dv))
            f = tuple(HAND * x for x in dv)
            out["손잡이만"] = max(out["손잡이만"], peg_pull_multi(plan, pegs, [hand])[0])
            for s in (1, -1):
                for y in (-BOX_HW, BOX_HW):
                    hold = ((t["m"] + BOX_X[1], O[1] + y, BOX_TOP), (s * HOLD, 0.0, 0.0))
                    out["틀을 붙잡고 손잡이를 돌림"] = max(out["틀을 붙잡고 손잡이를 돌림"], peg_pull_multi(plan, pegs, [hand, hold])[0])
            for p in ((t["m"] + SL_X[1], O[1] + BOX_HW, BOX_TOP), (t["m"] + SL_X[1], O[1] - BOX_HW, BOX_TOP), (*t["M"], EB0 + SK_CAP), (*t["A"], CT)):
                out["틀이나 연결봉을 아무 쪽으로 당김"] = max(out["틀이나 연결봉을 아무 쪽으로 당김"], peg_pull_multi(plan, pegs, [(p, f)])[0])
    return out


# ═════════════════ 손가락·끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 1e9, ""
    tip = HB0 + SK_HAN
    for a in range(0, 360, 10):
        t = pose(math.radians(a))
        fz = _cyl(FING_D / 2, tip - FING_L, tip, *t["A"], 48)
        for k, m in all_solids(t).items():
            if k == "손잡이 꼬치":
                continue
            g = float(fz.min_gap(m, 40.0))
            if g < best:
                best, who = g, k
    return best, who, tip


@lru_cache(None)
def _plans():
    pj = lambda m: K.D.man_project(m).simplify(0.05)   # noqa: E731
    return dict(disc=circ(R_D, n=64), rod=pj(rod_local()), mold=pj(mold_local()), base=pj(base_asm()))


FING_TRAP = 2 * math.degrees(math.atan(0.77))       # n158 은 마찰 0.5 의 53도, 여기는 더 엄하게 0.77 의 75도까지 끼는 것으로 셈. 손가락 양쪽 면이 이보다 크게 벌어지면(마찰 0.77 이어도) 손가락이 밀려 나와 안 끼임


def _edge(g, step):
    """윤곽 위 점들과 바깥쪽 법선(n158 과 같음)"""
    P_, N_ = [], []
    for g_ in getattr(g, "geoms", [g]):
        for r in [orient(g_).exterior] + list(orient(g_).interiors):
            n = max(8, int(r.length / step))
            for k in range(n):
                a, p, b = (r.interpolate((r.length * k / n + e) % r.length) for e in (-0.05, 0.0, 0.05))
                h = math.hypot(b.x - a.x, b.y - a.y) or 1.0
                P_.append((p.x, p.y))
                N_.append(((b.y - a.y) / h, -(b.x - a.x) / h))
    return np.array(P_), np.array(N_)


def nip_bodies():
    """앞에서 손가락이 들어갈 때 만나는 것(판·레일·받침판·꼬치까지 모두): 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽(자기 원점), 앞면 높이)"""
    pl, sk = _plans(), circ(K.SKEWER_D / 2, n=24)
    slab = box(SL_X[0], -SL_HW, SL_X[1], SL_HW)
    d = {"원판": ("disc", disc_plan(), W1), "크랭크 핀 기둥": ("disc", circ(BOSS_R, (CR, 0.0)), SH), "손잡이 쪽 뚜껑": ("disc", circ(CAPR, (CR, 0.0)), CT), "손잡이 꼬치": ("disc", affinity.translate(sk, CR, 0.0), HB0 + SK_HAN),
         "연결봉": ("rod", pl["rod"], RIB_TOP), "벽돌 틀 바닥판": ("mold", slab, SL1), "벽돌 틀 상자": ("mold", box(BOX_X[0], -BOX_HW, BOX_X[1], BOX_HW), BOX_TOP), "틀 쪽 뚜껑": ("mold", circ(CAPR), CT), "마개 꼬치": ("mold", sk, EB0 + SK_CAP),
         "레일 턱": ("fix", K.D.man_slice(rails(), SL1 - 0.05), SL1), "레일 바닥 줄": ("fix", K.D.man_slice(rails(), LEDGE - 0.5), LEDGE), "멈춤 턱": ("fix", box(STOP_X[0], O[1] - STOP_HW, STOP_X[1], O[1] + STOP_HW), STOP_Z + STOP_HW * TC), "받침판": ("fix", pl["base"], Z_BASE), "굴대 통과 빗장": ("fix", circ(HUB_DR, O), SK_BACK + SK_O), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0)}
    for h, n in PEG_NAMES.items():
        d[n] = ("fix", affinity.translate(sk, *K.hole(h)), SK_BACK + SK_AN)
    return d


@lru_cache(None)
def pinch(n=360, step=2.0):
    """손가락 끼임을 점마다(n158 방식): 부품 윤곽의 점마다(2 mm) 거기 옆면을 댄 손가락이 맞은편 부품에 닿을 때까지의 틈을 한 바퀴(두 방향) 따라감. 지름 16 손가락이 다른 것에 안 걸리고 들어간 뒤 그 점의 틈이 12 로 닫히면,
    누르는 힘 = 손 돌림힘 나누기 틈이 닫히는 빠르기(마찰을 빼서 센 쪽). 손가락 끝은 두 부품 가운데 낮은 쪽 앞면까지 들어간다고 봄. {(가, 나): (끼이는 자리 수, 가장 센 힘, 크랭크 각, 자리)}, 쌍마다 앞에서 본 거리의 범위"""
    bod, out = nip_bodies(), {}
    E = {nm: _edge(v[1], step) for nm, v in bod.items()}
    for dr in (1, -1):
        ts = [pose(2 * math.pi * k / n, table(dr)[k * N_F // n]) for k in range(n)]
        where = lambda kd, t: {"disc": (t["a"], O), "rod": (t["beta"], t["M"]), "mold": (0.0, t["M"]), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
        G = {}
        for nm, (kd, g, _) in bod.items():
            G[nm] = []
            for t in (ts if kd != "fix" else ts[:1]):
                a, c = where(kd, t)
                h = affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c)
                shapely.prepare(h)
                G[nm].append(h)
            G[nm] = G[nm] * (n if kd == "fix" else 1)
        for a, b in itertools.permutations(bod, 2):
            if bod[a][0] == bod[b][0]:                          # 한 덩어리끼리는 틈이 안 변함
                continue
            gap = [G[a][k].distance(G[b][k]) for k in range(0, n, 6)]
            if min(gap) > 13.0 + 6 * (2 * math.pi / n) * 60.0:                # 사이 각에서 더 다가올 수 있는 만큼(반지름 60) 넉넉히
                continue                                        # 한 바퀴 내내 12 까지 안 닫힘
            P0, N0 = E[a]
            tip = min(bod[a][2], bod[b][2])
            obs = [o for o in bod if bod[o][2] >= tip]
            f12, Pa, Na = np.zeros((n, len(P0))), [], []
            for k, t in enumerate(ts):
                an, c = where(bod[a][0], t)
                rot = np.array([[math.cos(an), math.sin(an)], [-math.sin(an), math.cos(an)]])
                p, nn = P0 @ rot + np.array(c), N0 @ rot
                Pa.append(p)
                Na.append(nn)
                f12[k] = shapely.distance(shapely.points(p + nn * 6.0), G[b][k]) - 6.0
            memo = {}

            def enters(kk, j):
                """그 자세에서 지름 16 손가락이 그 점에 다른 것에 안 걸리고 들어가는가"""
                if (kk, j) not in memo:
                    q16 = Point(*(Pa[kk][j] + Na[kk][j] * FING_D / 2))
                    memo[kk, j] = f12[kk, j] >= 2.0 and G[b][kk].distance(q16) >= FING_D / 2 and all(G[o][kk].distance(q16) >= FING_D / 2 - 0.3 for o in obs)
                return memo[kk, j]
            for k, j in zip(*np.where((f12 > 0) & (np.roll(f12, -dr, axis=0) <= 0))):
                c = Pa[k][j] + Na[k][j] * 6.0
                qq = np.array(shapely.shortest_line(Point(*c), G[b][k]).coords[1])
                u = (qq - c) / max(np.linalg.norm(qq - c), 1e-9)
                if math.degrees(math.acos(max(-1.0, min(1.0, float(u @ Na[k][j]))))) > FING_TRAP or any(G[o][k].distance(Point(*c)) < 5.7 for o in obs if o not in (a, b)):
                    continue                                    # 벌어진 쐐기라 밀려 나오거나, 이미 다른 부품이 그 자리를 쓸고 지나감
                kk, got = k, False
                for _ in range(n):
                    if f12[kk, j] <= 0:
                        break
                    if enters(kk, j):
                        got = True
                        break
                    kk = (kk - dr) % n
                if not got:
                    continue
                v = HAND * CR / max(float(f12[k, j] - f12[(k + dr) % n, j]) / (2 * math.pi / n), 1e-6)
                key = tuple(sorted((a, b)))
                m, w, at, pt = out.get(key, (0, 0.0, 0, (0, 0)))
                out[key] = (m + 1, max(w, v), k * 360 / n if v > w else at, tuple(float(round(x, 1)) for x in Pa[k][j]) if v > w else pt)
    return out


# ═════════════════ 조립 길 ═════════════════
PHI_ASM = 180.0 * DEG                              # 크랭크 핀을 축 왼쪽에 수평으로
M_ASM = pin_at(PHI_ASM)[0] + (D0 + D1) / 2         # 핀이 홈 한가운데 오는 틀 자리


def _hits(m, others):
    return max([hit(m, o) for o in others] or [0.0])


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t = statics(), pose(PHI_ASM, M_ASM)
    mv = movers(t)
    out = []
    down = lambda m, oth, z0, step=1.0: max(_hits(lift(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    slide = lambda m, oth, dx, dy, r, step=0.5: max(_hits(m.translate((dx * s, dy * s, 0.0)), oth) for s in np.arange(0.0, r + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down(st["받침판"], cur, 30.0)))
    cur.append(st["받침판"])
    for n in PEG_NAMES.values():
        out.append(("받침판 꼬치", down(st[n], cur, 40.0, 2.0)))
        cur.append(st[n])
    x0 = RAIL_X[0] + 1.5 - SL_X[1]                                 # 레일 왼쪽 빈자리에 내려놓고오른쪽으로 밂
    out.append(("벽돌 틀을 레일 왼쪽에 내려놓기", down(mold_local().translate((x0, O[1], 0.0)), cur, 30.0)))
    out.append(("벽돌 틀을 오른쪽으로 밀어 넣기", max(_hits(mold_local().translate((x, O[1], 0.0)), cur) for x in np.arange(x0, M_STOP, 1.0))))
    cur.append(mv["벽돌 틀"])
    out.append(("원판", down(mv["원판"], cur, 25.0)))
    cur.append(mv["원판"])
    out.append(("굴대 빗장을 오른쪽에서 옆으로", slide(st["굴대 빗장"], cur, 1, 0, 30.0)))
    cur.append(st["굴대 빗장"])
    out.append(("굴대 꼬치", down(st["굴대 꼬치"], cur, 40.0, 2.0)))
    cur.append(st["굴대 꼬치"])
    out.append(("연결봉을 두 핀에", down(mv["연결봉"], cur, 15.0, 0.4)))
    cur.append(mv["연결봉"])
    out.append(("손잡이 쪽 뚜껑을 위에서 아래로", slide(mv["손잡이 쪽 뚜껑"], cur, 0, 1, 24.0)))
    cur.append(mv["손잡이 쪽 뚜껑"])
    out.append(("틀 쪽 뚜껑을 왼쪽에서 오른쪽으로", max(slide(mv["틀 쪽 뚜껑"], cur, -1, 0, 17.0), down(mv["틀 쪽 뚜껑"].translate((-17.0, 0, 0)), cur, 15.0))))
    cur.append(mv["틀 쪽 뚜껑"])
    for k in ("손잡이 꼬치", "마개 꼬치"):
        out.append((k, down(mv[k], cur, 25.0)))
        cur.append(mv[k])
    return out



# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


_KS = kin_stats()
CUT_TXT = _cut_text()
DW_L = next(d for d, m in _KS["dwell"] if abs(m - _KS["lo"]) < 1.0)      # 왼쪽 끝에서 멈춘 각
DW_R = next(d for d, m in _KS["dwell"] if abs(m - _KS["hi"]) < 1.0)
LASH = [v[1] for v in lash_solid()]                                      # 입체로 잰 핀이 헛가는 거리
LASH_CLR = max(v[1] - v[3] for v in lash_solid())                        # 그 가운데 핀 틈이 모인 몫
Z_NEAR = CT + FING_L / 2                                                 # 뚜껑 바로 앞을 쥔 손가락 가운데

GUIDE = dict(
    principle="원판을 돌리면 크랭크 핀(축에서 비껴난 곳에 박힌 핀)이 원을 그려요. 연결봉이 이 핀과 벽돌 틀을 이어요. 그래서 벽돌 틀이 좌우로 오가요. "
              f"그런데 연결봉의 한쪽 구멍은 둥글지 않고 길쭉한 홈이에요. 핀은 홈의 끝에 닿아야 연결봉을 밀거나 당겨요. 방향이 바뀔 때마다 핀은 홈 속을 {min(LASH):.0f} mm쯤 그냥 지나가요. "
              f"그동안 틀은 가만히 멈춰 있어요. 원판이 한 바퀴 도는 동안 틀은 오른쪽 끝에서 {DW_R:.0f}도쯤, 왼쪽 끝에서 {DW_L:.0f}도쯤 쉬어요. "
              "옛날 벽돌 누르는 기계가 이렇게 움직였어요. 틀이 쉬는 동안 진흙을 넣고 다 된 벽돌을 꺼냈어요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 멈춤 고리는 쓰지 않아요.",
        f"받침판을 뒤판 앞에 대요. 레일(틀이 미끄러지는 길)이 오른쪽에 오게 해요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. "
        "꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. 왼쪽 굴대 통(원판이 끼워질 굵은 기둥)은 아직 비워 둬요.",
        "벽돌 틀을 레일 왼쪽 빈자리에 내려놓고 오른쪽으로 밀어 넣어요. 핀이 왼쪽에 오게 해요. 틀은 가볍게 미끄러져야 해요. "
        "받침판의 멈춤 턱이 틀 밑의 홈에 들어가요. 그래서 틀이 오른쪽 밖으로 나가지 않아요.",
        f"원판을 굴대 통에 끼워요. 크랭크 핀이 축의 왼쪽에 오게 돌려 둬요. 굴대 빗장(문빗장처럼 가로질러 막는 막대)을 굴대 통 끝의 홈에 오른쪽에서 밀어 넣어요. "
        f"구멍이 가운데에 오면 {SK_O} mm 꼬치를 빗장과 굴대 통 속으로 넣어 {H_O} 구멍에 꽂아요. 꼬치 앞 끝이 굴대 통 끝과 거의 나란해질 때까지 밀어요. 이제 빗장도 원판도 빠지지 않아요.",
        "크랭크 핀이 축의 왼쪽에 수평으로 오게 해요. 연결봉의 볼록한 등줄기가 앞을 보게 들어요. 긴 홈은 크랭크 핀에, 둥근 구멍은 벽돌 틀의 핀에 맞춰요. "
        "틀을 좌우로 조금 움직여 맞추고 연결봉을 뒤로 눌러 끼워요. 핀 끝의 귀(옆으로 나온 작은 혀)가 홈을 지나가요.",
        "누름 뚜껑 하나를 크랭크 핀 끝에 위에서 아래로 밀어 끼워요. 다른 하나는 벽돌 틀 핀 끝에 왼쪽에서 오른쪽으로 밀어 끼워요. 뚜껑 가운데 구멍과 핀 구멍이 겹쳐야 해요. "
        f"벽돌 틀 쪽 뚜껑 구멍에 {SK_CAP} mm 꼬치를 끝까지 넣어요. 이 꼬치가 뚜껑이 옆으로 빠지는 것을 막아요.",
        f"크랭크 핀 쪽 뚜껑 구멍에 {SK_HAN} mm 꼬치를 끝까지 넣어요. 이 꼬치가 손잡이예요. 뚜껑이 빠지는 것도 막아요.",
        "손잡이를 뚜껑 가까이에서 두 손가락으로 쥐고 천천히 돌려요. 끝만 밀면 원판이 기울어 뻑뻑해져요. 어느 쪽으로 돌려도 돼요. 1초에 한 바퀴보다 빨리 돌리지는 않아요. 빨리 돌리면 틀이 달리던 기세로 더 미끄러져서 쉬는 시간이 짧아져요. "
        "틀이 멈춘 동안 홈 속에서 핀이 어디로 가는지 봐요. 돌리는 동안 연결봉과 레일 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["틀이 멈추기 시작할 때와 다시 움직일 때 크랭크 핀은 홈의 어느 끝에 있나요? 왼쪽에서 쉬는 시간과 오른쪽에서 쉬는 시간은 어느 쪽이 더 긴가요?",
         "돌리다가 반대로 돌려 보세요. 틀이 곧바로 따라오나요? 홈이 더 길어지면 틀이 오가는 거리와 쉬는 시간은 어떻게 바뀔까요?"],
    simplify=[
        f"원판, 크랭크, 연결봉, 홈의 길이 비율은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 크기만 이 사이트의 다른 번호보다 {SC / 50:.2f}배쯤 키웠어요. 원판 지름은 {2 * R_D:.0f} mm, 손잡이는 축에서 {CR:.0f} mm예요.",
        "벽돌 틀은 3D 설계처럼 무게로만 레일 위에 멈춰 있어요. 플라스틱 틀은 가벼워서 두껍게 만들고 칸도 얕게 팠어요. 천천히 돌리면 홈 속을 지나는 핀이 틀을 끌고 가지 못해요.",
        f"핀마다 틈이 조금씩 있어요. 틈이 모이면 {LASH_CLR:.0f} mm쯤 더 헛돌아요. 그만큼 홈을 미리 짧게 만들었어요. 그래서 핀이 헛가는 길은 모델과 거의 같아요.",
        "책의 그림에는 벽돌 틀과 받침이 없어요. 3D 설계에서 글을 보고 더한 것이에요. 여기서는 틀이 앞을 보게 눕혔어요. 칸은 얕게 파인 자국이라서 진흙을 정말로 찍어 낼 수는 없어요. 틀은 모델보다 길고, 레일 턱에 물려 앞으로 빠지지 않아요.",
        "3D 설계에는 손잡이가 없어요. 여기서는 크랭크 핀 속에 꼬치를 꽂아 손잡이로 써요. 누름 뚜껑과 굴대 빗장, 틀 밑의 멈춤 턱, 원판의 둥근 창도 여기서 더한 것이에요. 창은 플라스틱을 아끼려고 뚫었어요.",
        "연결봉은 3D 설계에서 곧고 가는 막대예요. 여기서는 등줄기를 더하고 벽돌 틀 쪽을 넓혔어요. 레일과의 사이에 손가락이 끼지 않게 하려는 거예요.",
    ],
    note="부품은 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. 벽돌 틀만 채움을 100퍼센트로 해요. 무거워야 잘 멈춰요. "
         "틀을 멈춰 두는 것은 무게가 만드는 마찰(문질러 버티는 힘)이에요. 레일에 기름을 바르지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    ms = [m for a in range(0, 360, 10) for t in (pose(a * DEG), pose(a * DEG, bound(a * DEG, DMIN)), pose(a * DEG, min(bound(a * DEG, DMAX), M_STOP))) for m in movers(t).values()]
    bs = [m.bounding_box() for m in ms] + [base_asm().bounding_box()]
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


@lru_cache(None)
def solid_kin():
    """조립한 입체를 핀 높이에서 잘라 잼(두 방향, 15도마다): (핀 가운데가 계산과 어긋난 최대, 틀이 움직이는 동안 핀과 홈 끝 사이 틈의 최대, 멈춘 동안 핀이 홈 끝에서 떨어진 최대)"""
    err = touch = free = 0.0
    for dirn in (1, -1):
        tb = table(dirn)
        for i in range(0, N_F, 30):
            t = pose(2 * math.pi * i / N_F, tb[i])
            d = movers(t)
            for nm, c in (("원판", t["A"]), ("벽돌 틀", t["M"])):
                g = K.D.man_slice(d[nm], ZL_).intersection(circ(PIN + 0.6, c)).centroid
                err = max(err, math.dist((g.x, g.y), c))
            hole = K.D.man_slice(d["연결봉"], ZL_)
            pin = K.D.man_slice(d["원판"], ZL_).intersection(circ(PIN + 0.6, t["A"]))
            ux, uy = math.cos(t["beta"]), math.sin(t["beta"])
            ends = [LineString([t["A"], (t["A"][0] + s * 40 * ux, t["A"][1] + s * 40 * uy)]).intersection(hole).distance(pin) for s in (1, -1)]
            v = tb[(i + dirn) % N_F] - tb[i]
            if abs(v) > 0.02 and abs(tb[i] - tb[(i - dirn) % N_F]) > 0.02:
                touch = max(touch, ends[0] if v > 0 else ends[1])
            elif abs(v) < 1e-9:
                free = max(free, min(ends))
    return err, touch, free


def check():
    rows = []
    ks, holes = _KS, (H_O,) + H_ANCH
    lo_x, hi_x, lo_y, hi_y = extent()
    ok = all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안", ok,
                      f"원판 축 {H_O}, 받침판 꼬치 {'·'.join(H_ANCH)}. 틀을 손으로 끝까지 밀어 둔 자세까지 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    u = [(v - O[0]) / SC - 1.05 for v in (ks["lo"], ks["hi"])]
    err, touch, free = solid_kin()
    ok = abs(u[0] - 0.33) < 0.006 and abs(u[1] - 0.95) < 0.006 and abs(ks["stroke"] / SC - 0.62) < 0.005 and abs(DW_R - 61.7) < 1.0 and abs(DW_L - 76.2) < 1.0 and err < 0.03 and touch < 0.35 and free > 3.0
    rows.append(K.row("원본과 같은 움직임: 틀이 좌우로 오가고 두 끝에서 멈춤", ok,
                      f"틀 자리(설계표 자) {u[0]:.3f}~{u[1]:.3f}(설계표 0.33~0.95), 오가는 길 {ks['stroke']:.1f} mm(설계표 0.62 곱하기 배율 = {0.62 * SC:.1f}), 멈춘 각 오른쪽 {DW_R:.1f}도·왼쪽 {DW_L:.1f}도(원본 식으로 61.7·76.2, 설계표 글은 약 60도). "
                      f"조립한 입체를 핀 높이에서 잘라 잼(두 방향, 15도마다): 핀 자리 어긋남 {err:.3f}, 틀이 갈 때 핀과 홈 끝 사이 {touch:.2f}(핀 틈 안), 멈춘 동안 핀이 홈 두 끝에서 떨어진 거리 최대 {free:.1f} mm"))
    v1, w1, n1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(두 방향 한 바퀴)", v1 <= TOL_V, f"{n1}자세(틀을 손으로 두 끝까지 밀어 둔 자세 포함) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    pm, dl = play_margins()
    rows.append(K.row("놀음: 부품마다 따로 가장 나쁜 쪽으로 움직이고 기울어도 이웃과 맞닿지 않음", all(m >= 0 for _, (m, *_) in pm),
                      "움직일 수 있는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15) + ". 가장 빠듯한 쌍: "
                      + "; ".join(f"{a}~{b} 거리 {g:.2f}, 놀음 합 {nd:.2f}, 남는 {m:.2f}(크랭크 {at}도)" for (a, b), (m, g, nd, at) in pm)))
    tg = tilt_gaps()
    rows.append(K.row("실제 입체를 기울여도 이웃에 안 닿음(여덟 방향, 20도마다)", all(g[0] >= 0.3 for g in tg),
                      "; ".join(f"{nm} {th:.2f}도 기울 때 가장 가까운 것 {w} {g:.2f} mm(크랭크 {a}도)" for nm, (g, w, a, th) in zip(("원판과 손잡이", "벽돌 틀", "연결봉"), tg)) + ". 3 mm 넘게 먼 것은 3 으로 적음"))
    ls = lash_solid()
    rows.append(K.row("핀이 헛가는 길을 입체로 재서 원본 홈 길이와 같고, 학생 글과 같음", all(abs(v[1] - v[2]) < 0.15 for v in ls) and f"{min(LASH):.0f} mm쯤 그냥" in GUIDE["principle"] and f"{LASH_CLR:.0f} mm쯤 더" in GUIDE["simplify"][2],
                      "; ".join(f"크랭크 {a:.0f}도에서 핀과 홈이 틀을 놓아주는 거리 {b:.2f}(원본 홈 {c:.2f})" for a, b, c, _ in ls) + f" mm. 이 가운데 핀·축 틈 셋(한쪽 {CLR:g})이 모인 몫 {LASH_CLR:.2f} mm 는 홈을 짧게 해서 메움"))
    kp = keep_report()
    rows.append(K.row("손으로 당기거나 밀어도 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", all(a <= TOL_V and b > 0.3 for _, a, b in kp),
                      "; ".join(f"{nm} 걸림 {b:.1f}" for nm, a, b in kp) + f" 세제곱 mm 넘게. 놀음 안에서는 겹침 최대 {max(a for _, a, _ in kp):.4f}"))
    lm, at = lock_mu()
    pl, pat = push_lock()
    rows.append(K.row(f"어느 자리에서도 안 끼임: 돌릴 때 잠기기 시작하는 마찰 {LOCK_NEED:.3f} 이상, 틀을 손으로 어디를 밀어도 {SIDE_NEED:g} 이상", lm >= LOCK_NEED and pl >= SIDE_NEED,
                      f"모든 접촉(굴대, 두 핀, 레일 옆면·바닥·턱)에 같은 마찰을 주고 두 방향·홈 두 끝을 한 바퀴 푼 값 {lm:.3f}(가장 먼저 잠기는 자리 크랭크 {at[2]:.0f}도). "
                      f"틀 상자 모서리나 바닥판 끝을 밀 때 {pl:.3f}(나쁜 자리 가로 {pat[0]:g}, 세로 {pat[1]:g}, 높이 {pat[2]:g}). 레일 끝을 깎은 곳은 닿는 길이에서 뺌"))
    dt = {mu: drive_torque(mu) for mu in (0.2, 0.3, 0.5)}
    rows.append(K.row(f"1초에 두 바퀴로 돌려도, 손가락 하나가 옆으로만 밀어 원판이 기울어도 돌아감(뚜껑 가까이 잡을 때), 이때 잠기기 시작하는 마찰 {SIDE_NEED:g} 이상",
                      side_lock(Z_NEAR) >= SIDE_NEED and all(side_push(Z_NEAR, mu) > 1.1 * v for mu, v in dt.items()) and "뚜껑 가까이" in GUIDE["steps"][7],
                      f"드는 돌림힘(무게·빨라짐): 마찰 0.2·0.3·0.5 에서 {dt[0.2]:.0f}·{dt[0.3]:.0f}·{dt[0.5]:.0f}, 옆으로만 밀 때 마찰을 빼고 남는 돌림힘 {side_push(Z_NEAR, 0.2):.0f}·{side_push(Z_NEAR, 0.3):.0f}·{side_push(Z_NEAR, 0.5):.0f} 뉴턴밀리미터. "
                      f"잠기기 시작하는 마찰은 뚜껑 가까이({Z_NEAR:.1f} mm) {side_lock(Z_NEAR):.3f}, 꼬치 끝({Z_HAND:.1f} mm) {side_lock(Z_HAND):.3f}. 꼬치 끝 값은 {SIDE_NEED:g} 에 못 미쳐서 학생 글에 뚜껑 가까이 쥐라고 적음"))
    rs = {(mu, r): min(rest_ratio(mu, r, d) for d in (1, -1)) for mu in (0.2, 0.3, 0.5, 0.77) for r in (0, 2)}
    sims = {r: [dwell_sim(r, mu, d) for mu in (0.2, 0.3, 0.5) for d in (1, -1)] for r in (0.5, 1.0)}
    ok = rs[0.5, 0] >= 5.0 * 1.1 and all(v >= 1.1 for v in rs.values()) and all(s["right"] >= 0.9 * DW_R and s["left"] >= 0.9 * DW_L and max(s["over"]) < 0.5 for v in sims.values() for s in v) and "1초에 한 바퀴보다" in GUIDE["steps"][7]
    rows.append(K.row("홈 속으로 핀이 지나가는 동안 틀이 원본처럼 제 무게만으로 멈춰 있음: 붙드는 마찰이 끄는 힘의 5배 넘게(마찰 0.5, 1.1배 여유까지), 다른 마찰과 1초 두 바퀴에서 1.1배 이상, 1초 한 바퀴까지 멈춘 각이 그대로", ok,
                      f"틀 쪽 {weights()[0]:.1f} 그램, 연결봉 {weights()[1]:.1f} 그램. 마찰 0.2·0.3·0.5·0.77 에서 천천히 " + "·".join(f"{rs[mu, 0]:.1f}" for mu in (0.2, 0.3, 0.5, 0.77)) + "배, 1초 두 바퀴 " + "·".join(f"{rs[mu, 2]:.1f}" for mu in (0.2, 0.3, 0.5, 0.77))
                      + "배. 시간 흉내(마찰 0.2·0.3·0.5, 두 방향): " + "; ".join(f"1초에 {r:g}바퀴면 멈춘 각 오른쪽 {min(s['right'] for s in v):.0f}도·왼쪽 {min(s['left'] for s in v):.0f}도 이상, 끝을 넘어간 거리 최대 {max(max(s['over']) for s in v):.2f} mm" for r, v in sims.items())))
    im, h = impact(), hold_forces()
    rows.append(K.row(f"1초에 {RPS_FAST:g}바퀴로 빨리 돌려 틀이 끝을 넘어 미끄러져도 부러지거나 빠지지 않음(n153 방식, 안 튈 때와 절반 빠르기로 되튈 때): 오른쪽은 멈춤 턱, 왼쪽은 홈 끝이 받음",
                      im["root"] <= LIM_X and im["rail"] <= LIM_X and im["face"] <= LIM_P and im["F"][1] <= h["F"] and im["pull"] <= PEG_PULL / 1.1,
                      f"멈춘 각은 마찰 0.2 에서 오른쪽 {min(r['right'] for r in im['runs'][:4]):.0f}도·왼쪽 {min(r['left'] for r in im['runs'][:4]):.0f}도까지 줄어듦(학생 글에 천천히 돌리라고 적음). 틀 홈 끝이 멈춤 턱을 치는 힘 {im['F'][0]:.0f} 뉴턴(1초에 {im['v'][0]:.0f} mm): "
                      f"턱 뿌리 {im['root']:.1f}(한계 {LIM_X:.1f}), 닿는 면 {im['face']:.1f}(한계 {LIM_P:.1f}), 꼬치를 뽑는 힘 {im['pull']:.1f}(한계 {PEG_PULL / 1.1:.1f}). 핀이 홈 끝을 치는 힘 {im['F'][1]:.0f} 뉴턴(1초에 {im['v'][1]:.0f} mm, 아래 응력 셈에 쓴 연결봉 힘 {h['F']:.0f} 아래), 이때 레일 뿌리 {im['rail']:.1f}(한계 {LIM_X:.1f})"))
    h, st, pc = hold_forces(), stress_rows(), rod_buckle()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in st) and pc >= 3 * h["comp"],
                      f"경우: 틀을 손으로 {HOLD:g} 뉴턴(n139 와 같음)까지 붙잡고 손잡이를 10 뉴턴으로 억지로 돌림, 원판을 붙잡고 틀을 {HOLD:g} 뉴턴으로 밂. 1도마다, 멈추는 각 둘레 6도는 0.1도마다. 연결봉 힘 최대 {h['F']:.0f} 뉴턴. "
                      + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in st) + f"; 연결봉이 휘어지기 시작하는 힘 {pc:.0f} 뉴턴(누르는 힘의 {pc / h['comp']:.1f}배)"))
    ap_ = anchor_pull()
    rows.append(K.row(f"받침판 꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      "받침판 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향·12자세, 손잡이 높이 {Z_HAND:.1f} mm"))
    fd, fw, ftip = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR >= 18 and HTOP - HB0 >= 8 and ftip <= TIP and fd >= FING_NEED,
                      f"축에서 {CR:.1f}, 물림 {HTOP - HB0:.1f}, 꼬치 끝 {ftip:.1f}, 한 바퀴(10도마다) 가장 가까운 것 {fw} {fd:.1f} mm"))
    pn = pinch()
    rows.append(K.row(f"손가락 끼임(점마다, 판·레일·꼬치까지 모든 쌍): 손가락(지름 16)이 들어갔다가 12 mm 로 닫히는 자리에서 누르는 힘 {PAIN / 4 / 1.1:.1f} 뉴턴 아래", all(v[1] <= PAIN / 4 / 1.1 for v in pn.values()),
                      "부품 윤곽을 2 mm 마다, 두 방향으로 1도마다 봄. 닫히는 자리가 있는 쌍: " + "; ".join(f"{a}~{b} {v[1]:.0f} 뉴턴(크랭크 {v[2]:.0f}도)" for (a, b), v in pn.items()) + ". 두 면이 75도 넘게 벌어진 곳은 마찰 0.77 이어도 손가락이 밀려 나와 세지 않음"))
    ms = mold_local()
    fr, bl = (hit(ms.translate((M_STOP + x, O[1], 0.0)), base_asm()) for x in (-0.02, 0.4))
    cover = all(m + SL_X[0] < STOP_X[0] and m + SL_X[1] > STOP_X[1] for dr in (1, -1) for m in table(dr))
    rows.append(K.row("손으로 밀어도 틀이 뒤판 밖으로 안 나가고, 멈춤 턱은 도는 동안 늘 틀에 덮여 손가락이 안 닿음", fr <= TOL_V and bl > 0.3 and _KS["hi"] < M_STOP - 0.3 and cover,
                      f"돌릴 때 틀 핀의 오른쪽 끝 {_KS['hi']:.1f}, 턱에 닿는 자리 {M_STOP:.1f}. 닿기 직전 겹침 {fr:.4f}, 0.4 mm 더 밀면 {bl:.1f} 세제곱 mm 걸림"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(dict.fromkeys(nm for nm, _ in ap)) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90)))
    tips = dict(손잡이=(HB0 + SK_HAN, CT), 마개=(EB0 + SK_CAP, CT), 굴대=(SK_BACK + SK_O, CAP0 + CAP_T))
    ok = all(a <= TIP and a - b >= 1.0 for a, b in tips.values()) and all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and SK_BACK + SK_AN - Z_BASE >= 0.0
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 뚜껑과 빗장 앞으로 1 mm 넘게 나옴", ok,
                      f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 끝 {a:.1f}(뚜껑·빗장 앞으로 {a - b:.1f})" for k, (a, b) in tips.items()) + f", 받침판 꼬치 끝 {SK_BACK + SK_AN:g}(받침판 앞면 {Z_BASE:g})"))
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
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q['count'] == len(q['at']) for q in SKEWERS if q['at']) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in GUIDE['steps'][1] and sum(b for _, b in cut) == sum(q["count"] for q in SKEWERS) \
        and all(b == sum(q["count"] for q in SKEWERS if q["len"] == a) for a, b in cut) and sorted(used) == sorted(q["len"] for q in SKEWERS) and 5 <= len(GUIDE["steps"]) <= 9 and all(h_ in GUIDE["steps"][1] + GUIDE["steps"][3] for h_ in holes)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    return K.D.man_project(m)


def fronts(t, d):
    """앞에서 본 모양(원판의 창과 연결봉의 긴 홈은 뚫린 채로)"""
    out = {k: front_proj(m) for k, m in d.items()}
    at = lambda g, a, c: affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c)   # noqa: E731
    out["원판"], out["연결봉"] = at(disc_plan(), t["a"], t["O"]), at(rod_plan(), t["beta"], t["E"])
    out["핀 끝"] = at(head_plan(0.0), t["a"], t["A"])
    return out


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def rail_fronts():
    """앞에서 본 레일 둘(윗면)"""
    g = K.D.man_slice(rails(), SL1 - 0.05)
    return list(getattr(g, "geoms", [g]))


def horn_fronts():
    y = SLOT_HW - (HEAD_TOP - SLOT1) / TC
    return [circ(TUBE_R, O).intersection(box(O[0] - 20, O[1] + a, O[0] + 20, O[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


SKC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"받침판": ("#fde3c4", "#b45309"), "원판": ("#fbbf24", "#92400e"), "벽돌 틀": ("#86efac", "#166534"), "연결봉": ("#93c5fd", "#1e40af"), "굴대 빗장": RGC, "손잡이 쪽 뚜껑": ("#fca5a5", "#991b1b"), "틀 쪽 뚜껑": ("#c4b5fd", "#5b21b6")}
ORDER = ("받침판",) + tuple(PEG_NAMES.values()) + ("원판", "굴대 빗장", "굴대 꼬치", "벽돌 틀", "연결봉", "손잡이 쪽 뚜껑", "틀 쪽 뚜껑", "손잡이 꼬치", "마개 꼬치")


def _cells_at(m):
    return [affinity.translate(c, m, O[1]) for c in cells()]


def _paint(f, d, t, proj, op=0.95):
    fr = fronts(t, d) if proj is front_proj else {k: proj(m) for k, m in d.items()}
    for k in ORDER:
        if k == "연결봉" and proj is front_proj:
            f.path(fr["핀 끝"], *COL["원판"], 0.9, op)
        f.path(fr[k], *COL.get(k, SKC), 0.9, op)
        if proj is front_proj and k == "굴대 빗장":
            for g in horn_fronts():
                f.path(g, "#fdba74", "#b45309", 0.9, op)
        if proj is front_proj and k == "벽돌 틀":
            for g in _cells_at(t["m"]):
                f.path(g, "#4ade80", "#166534", 0.8, op)
            for g in rail_fronts():                            # 레일 턱이 틀 가장자리를 앞에서 덮음
                f.path(g, "#fdba74", "#b45309", 0.9, op)


def motion_graph(f, x0, y0, w, h, ms, dwells):
    """손잡이 각(가로)과 틀 자리(세로) 그래프. 노란 띠 = 멈춤. GLM 이 짠 함수를 줄여 씀"""
    px = lambda a: x0 + w * a / 360.0   # noqa: E731
    py = lambda v: y0 + h - 6.0 - v * (h - 12.0) / max(ms)   # noqa: E731
    out = []
    for a, b in dwells:
        segs = [(a, b)] if b <= 360.0 else [(a, 360.0), (0.0, b - 360.0)]
        out += [f'<rect x="{px(u):.1f}" y="{y0:.1f}" width="{px(v) - px(u):.1f}" height="{h:.1f}" fill="#fef08a"/>' for u, v in segs]
        u, v = max(segs, key=lambda s: s[1] - s[0])
        out.append(f'<text x="{px((u + v) / 2):.1f}" y="{y0 + h / 2 + 4:.1f}" font-size="12" fill="#854d0e" text-anchor="middle">멈춤</text>')
    pts = " ".join(f"{px(i * 360.0 / len(ms)):.1f},{py(v):.1f}" for i, v in enumerate(list(ms) + [ms[0]]))
    out.append(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#94a3b8"/><polyline points="{pts}" fill="none" stroke="#0f766e" stroke-width="2"/>')
    out += [f'<text x="{px(a):.1f}" y="{y0 + h + 14:.1f}" font-size="11" fill="#475569" text-anchor="middle">{a}도</text>' for a in (0, 90, 180, 270, 360)]
    f.raw("".join(out))


def dwell_bands():
    t, n = table(), N_F
    still = [abs(t[(k + 1) % n] - t[k]) < 1e-9 for k in range(n)]
    out = []
    for k in range(n):
        if still[k] and not still[k - 1]:
            e = k
            while still[e % n]:
                e += 1
            out.append((k * 360.0 / n, e * 360.0 / n))
    return out


ENG = 147.0 * DEG                                    # 판화 자세


def draw_assembly():
    f = K.Fig(1200, 860)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 책의 그림과 같은 자세. 점선 = 틀이 오른쪽 끝에 있을 때", "s", "start", px=True)
    f.at(400, 620, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = pose(ENG)
    d = all_solids(t)
    _paint(f, d, t, front_proj)
    f.path(affinity.translate(box(SL_X[0], -SL_HW, SL_X[1], SL_HW), _KS["hi"], O[1]), "none", "#166534", 0.9, 0.9, dash="4 3")
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=-6.5)
    A, M = t["A"], t["M"]
    f.label(A[0], A[1], -112, 166, "손잡이 꼬치와 누름 뚜껑(크랭크 핀 끝)", "start")
    f.label(O[0] + 24, O[1] - 40, -14, 24, "원판", "start")
    f.label(A[0] + 9, A[1] - 2, -52, 150, "연결봉의 긴 홈", "start")
    f.label((A[0] + M[0]) / 2 + 12, (A[1] + M[1]) / 2, -6, 150, "연결봉", "start")
    f.label(M[0], M[1], 24, 138, "누름 뚜껑과 마개 꼬치", "start")
    f.label(M[0] + 44, M[1] + 5, 68, 126, "벽돌 틀(칸 둘)", "start")
    f.label(100, O[1] - RAIL_YO + 3, 74, 34, "레일(받침판 한 몸)", "start")
    f.label(O[0], O[1] - 4, -84, 18, f"굴대 빗장과 꼬치({H_O})", "start")
    f.arc_arrow(O[0], O[1], CR + 14, 195, 265)
    f.text(O[0] - 14, O[1] - 30, "돌려요", "s", "end")
    f.line(_KS["lo"], 26, _KS["hi"], 26, "dim", True, True)
    f.text((_KS["lo"] + _KS["hi"]) / 2, 20.5, f"틀이 오가는 길 {_KS['stroke']:.0f} mm", "s", "middle")
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(850, 620, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, t, side_proj, 0.8)
    f.label(48, A[1], 60, 150, "손잡이", "start")
    f.label(20, A[1] + 6, 36, 136, "연결봉과 뚜껑", "start")
    f.label(8, 122, 20, 148, "원판", "start")
    f.label(22, 70, 42, 58, "벽돌 틀", "start")
    f.label(12, 61, 34, 42, "레일", "start")
    f.text(60, 672, "손잡이를 한 바퀴 돌릴 때 틀의 자리(위 = 오른쪽 끝, 아래 = 왼쪽 끝). 노란 띠에서는 손잡이만 돌고 틀은 멈춰요", "s", "start", px=True)
    lo = _KS["lo"]
    motion_graph(f, 60, 684, 660, 90, [v - lo for v in table()], dwell_bands())
    K.notes(f, 820, [f"● 핀이 홈의 한쪽 끝에서 다른 쪽 끝으로 가는 동안 틀은 멈춰요. 오른쪽 끝에서 {DW_R:.0f}도, 왼쪽 끝에서 {DW_L:.0f}도쯤이에요.",
                     "● 뒤에서 앞으로: 받침판, 원판과 벽돌 틀, 연결봉, 누름 뚜껑, 손잡이."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.2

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

    put(base_make(), 280, 205, "받침판", [f"굴대 통 지름 {2 * TUBE_R:g}, 레일 사이 {2 * (SL_HW + RG):.1f}, 판 두께 {Z_BASE:g}", "꼬치 구멍 다섯(하나는 굴대 통 속)"])
    put(disc_make(), 720, 190, "원판", [f"지름 {2 * R_D:.0f}, 크랭크 핀은 축에서 {CR:.1f}", "핀 속에 손잡이 꼬치 구멍"])
    put(bar_make(), 1010, 120, "굴대 빗장", [f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}"])
    put(lid_make(), 1010, 290, "누름 뚜껑 2개", [f"지름 {2 * CAPR:.1f}, 두께 {CT - CB:.1f}. 안쪽에 비탈 홈"])
    put(rod_make(), 280, 510, "홈 연결봉", [f"둥근 구멍에서 홈까지 {D0:.1f}, 홈 가운데 길이 {D1 - D0:.1f}, 홈 폭 {2 * (PIN + CLR):.1f}", f"두께 {Z_L[1] - Z_L[0]:g}, 등줄기까지 {RIB_TOP - Z_L[0]:.1f}"])
    put(mold_make(), 790, 520, "벽돌 틀", [f"길이 {SL_X[1] - SL_X[0]:g}, 핀 지름 {2 * PIN:g}(끝에 귀)", "칸 둘은 얕게 팜. 뒷면에 멈춤 턱이 지나는 홈"])
    K.notes(g, 700, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 없어요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    t = pose(PHI_ASM, M_ASM)
    d = fronts(t, all_solids(t))
    pegs, sks = list(H_ANCH), list(H_ANCH) + [H_O]
    rf = rail_fronts()
    d["벽돌 틀"] = d["벽돌 틀"].difference(unary_union(rf))
    cl = _cells_at(t["m"])                                   # 얕은 칸은 뚫린 곳이 아니라 테두리 선으로
    pa, pm_ = affinity.translate(affinity.rotate(head_plan(0.0), 180.0, origin=(0, 0)), *t["A"]), head_plan(90.0, t["M"])
    T, y = GUIDE["steps"], O[1]
    o2 = [d["받침판"]] + rf
    o3 = o2 + [circ(TUBE_R, O), d["벽돌 틀"], pm_] + cl
    o4 = o2 + [d["벽돌 틀"], pm_] + cl + [d["원판"], pa, d["굴대 빗장"]] + horn_fronts()
    o5 = o4 + [d["연결봉"]]
    o6 = o5 + [d["손잡이 쪽 뚜껑"], d["틀 쪽 뚜껑"], d["마개 꼬치"]]
    A, M = t["A"], t["M"]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o2 + [circ(TUBE_R, O)], sk=pegs),
        dict(cap=T[2], new=[d["벽돌 틀"], pm_] + cl, old=o2 + [circ(TUBE_R, O)], sk_old=pegs, arrows=[(-30, y + 34, 4, y + 34)]),
        dict(cap=T[3], new=[d["원판"], pa, d["굴대 빗장"]] + horn_fronts(), old=o3, sk=[H_O], sk_old=pegs, arrows=[(O[0] + 36, y, O[0] + 13, y)],
             stack=[("뒤판", 6.0, "board"), ("받침판", Z_BASE, "old"), ("틈", W0 - Z_BASE, "gap"), ("원판", TUBE_TOP - W0, "new"), ("틈", CAP0 - TUBE_TOP, "gap"), ("빗장", CAP_T, "new")],
             stack_title="굴대 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[4], new=[d["연결봉"]], old=o4, sk_old=sks),
        dict(cap=T[5], new=[d["손잡이 쪽 뚜껑"], d["틀 쪽 뚜껑"], d["마개 꼬치"]], old=o5, sk_old=sks, arrows=[(A[0], A[1] + 38, A[0], A[1] + 13), (M[0] - 38, M[1] + 14, M[0] - 12, M[1] + 5)],
             stack=[("핀", Z_L[0] - EB0, "old"), ("연결봉", Z_L[1] - Z_L[0], "old"), ("틈", CB - Z_L[1], "gap"), ("뚜껑", CT - CB, "new")],
             stack_title="마개 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[6], new=[d["손잡이 꼬치"]], old=o6, sk_old=sks,
             stack=[("핀", Z_L[0] - HB0, "old"), ("연결봉", Z_L[1] - Z_L[0], "old"), ("뚜껑", CT - Z_L[1], "old"), ("손잡이", HB0 + SK_HAN - CT, "gap")],
             stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[7], old=o6 + [d["손잡이 꼬치"]], sk_old=sks, spin=[(O[0], y, CR + 14, 195, 265)], arrows=[(_KS["lo"] + 20, 46, _KS["hi"] + 20, 46), (_KS["hi"] + 20, 40, _KS["lo"] + 20, 40)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(pose(PHI_ASM, M_ASM)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"166-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [dict(kind="skewer", len=SK_AN, at=h, solid=st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2], add=[pr("mold", mv["벽돌 틀"])]),
        dict(text=T[3], add=[pr("disc", mv["원판"]), pr("bar", st["굴대 빗장"]), dict(kind="skewer", len=SK_O, at=H_O, solid=st["굴대 꼬치"])]),
        dict(text=T[4], add=[pr("rod", mv["연결봉"])]),
        dict(text=T[5], add=[pr("lid", mv["손잡이 쪽 뚜껑"]), pr("lid", mv["틀 쪽 뚜껑"]), dict(kind="skewer", len=SK_CAP, solid=mv["마개 꼬치"])]),
        dict(text=T[6], add=[dict(kind="skewer", len=SK_HAN, at="손잡이", solid=mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[]),
    ])
