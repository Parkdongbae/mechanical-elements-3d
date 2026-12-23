# 175 한 행정에 한 바퀴 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m175.ts, 키트 kit/k175.ts(K175), 설계표 docs/mm507-sheets/175.md.
# 원문: 피스톤이 한 번 오가는 동안 크랭크가 꼭 한 바퀴 도는 장치(크랭크 - 연결 막대 - 피스톤). 피스톤의 길은 크랭크 축에서 옆으로 비껴나 있음.
#
# 원본과 같은 것: 크랭크·연결 막대·피스톤·붙박이 틀 네 가지, 피스톤 길이 크랭크 축에서 옆으로 비껴난 것, 두 끝에서 축·핀·피스톤이 한 직선, 한 번 오갈 때 한 바퀴.
# 원본과 다르게 한 것:
#   · 기계를 반시계로 90도 눕힘(피스톤이 옆으로 오감): 뒤판이 옆으로 길어 연결 막대와 피스톤을 길게 할 수 있음.
#   · 연결 막대 = 크랭크의 4.85배(모델 3.61). 길까지 거리는 모델과 같은 2.44배.
#     막대가 레일에서 기운 각이 가장 클 때 (거리 + 반지름) / 막대 = sin 각. 모델 비율이면 72.5도라 마찰 계수 1 / tan 72.5도 = 0.32 에서 피스톤이 잠김(레일·피스톤을 늘여도 그대로).
#     같은 거리에서 막대 4.6배 0.77, 4.75배 0.83, 4.85배 0.86 (피스톤 길이 32~56 mm 를 바꿔도 같음).
#   · 책의 글 「each stroke」 를 한 번 갈 때 한 바퀴로 읽으면 막대 = 반지름 + 거리(3.44배)여야 하고, 막대가 길과 직각인 자리를 기세로 넘어야 함. 모델·설계표는 한 번 오갈 때 한 바퀴로 정했고 여기도 같음.
#   · 판에 판 홈 대신, 날(레일)을 피스톤이 감싸 미끄러짐. 옆면이 막대와 같은 높이라 막대가 밀어도 피스톤이 앞뒤로 안 비틀림.
#   · 크랭크는 팔 대신 달걀 모양 판(뒤 받침판에 넓게 기대 덜 기움), 손잡이는 크랭크 핀 속 꼬치. 판 앞의 둥근 턱이 굴대 빗장을 둘러싸 막대와 빗장 사이에 손가락이 안 끼게 함.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 힘 셈과 피스톤 단면은 「책의 방향」(피스톤이 위아래, +y 가 크랭크 쪽)으로 풀고 90도 돌려 놓음.
# 앞뒤(z) 쌓기: 받침판 0~5 · 크랭크 5.4~12.5(둥근 턱 16.8) · 굴대 빗장 12.7~15.0(굴대 통 끝 16.8) · 연결 막대 18.7~24.1 · 넓은 고리 24.4~26.6 · 손잡이 끝 55.8 | 피스톤과 레일은 PIS_P·RAIL_P.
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
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 175
NAME = "한 행정에 한 바퀴"
MODEL = "m175"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k175.ts K175)과 여기 값 ═════════════════
M_R, M_L, M_E = 0.36, 1.30, 0.88                  # 크랭크, 연결 막대, 축 ~ 홈 세로줄
CR = 26.5
SC = CR / M_R                                     # mm / 단위 (73.6, 50 의 1.47배)
E_X = M_E / M_R * CR                              # 64.8 (모델과 같은 비 2.44)
ROD = 4.85 * CR                                   # 128.5

H_O = "C5"
O = K.hole(H_O)
GY = O[1] + E_X                                   # 피스톤 핀이 오가는 줄(가로)
H_ANCH = ("D12", "L15", "U10")                      # 받침판 꼬치

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 5.0
W0, W1 = 5.4, 10.4                                # 크랭크 판
TUBE_TOP = 12.5                                   # 크랭크 허브 윗면
SLOT0, SLOT1 = 12.6, 14.9                         # 굴대 통 빗장 홈: 바닥, 비탈이 시작하는 높이
CAP0, CAP_T = 12.7, 2.3                           # 굴대 빗장
HEAD_TOP = 16.8                                   # 굴대 통 끝
SH = 18.3                                         # 연결 막대가 얹히는 어깨
Z_L = (18.7, 24.1)                                # 연결 막대
PIN_TOP = 24.4                                    # 크랭크 핀·피스톤 핀 윗면(막대보다 0.3 앞. 넓은 고리가 여기 얹힘)
WR0, WR_T = 24.4, 2.2                             # 넓은 고리
SK_BACK = -8.0
HB0, EB0 = 10.8, 10.0                              # 손잡이 꼬치, 마개 꼬치 구멍 바닥
SK_HAN, SK_O, SK_AN, SK_CAP = 45, 25, 15, 20
TIP = 60.0

# ═════════════════ 치수 ═════════════════
PIN_R, TUBE_R = 5.0, 8.2
CLR = 0.2
BOSS_R = 7.0                                      # 핀 밑 어깨
HUB_DR = 18.5                                     # 크랭크 허브
DISC_R = 24.0                                     # 크랭크 판(축 둘레)
LOBE_R = 8.0                                      # 크랭크 판의 핀 쪽 끝
CAP_R = 10.2                                      # 굴대 빗장 반길이
CAP_HW = 4.825                                     # 굴대 빗장 반폭
COL_R = (11.6, 18.0)                              # 빗장을 둘러싸 가리는 크랭크의 둥근 턱(안, 밖)
COL_TOP = 16.8                                    # 그 턱의 윗면(굴대 통 끝과 같은 높이, 연결 막대 18.7 보다 뒤)
GATE_HW = CAP_HW + 1.2                            # 턱에서 빗장이 드나드는 터진 곳의 반폭
SLOT_HW = CAP_HW + 0.25
EYE_R = 7.7                                       # 막대 눈
ROD_W = 14.0
WR_R = 7.0                                        # 넓은 고리 반지름
CONE = 50.0
BEAM_HW = 24.0                                    # 받침판의 굴대 둘레 반폭
# 레일(날)과 피스톤. x 는 피스톤 핀 줄에서
RG = 0.3                                          # 레일 틈(한쪽)
LEG_L, LEG_R = 6.0, 5.0                           # 피스톤 왼 다리, 오른 다리 두께
XL = 16.2                             # 레일 머리 왼면
XR = XL + 9.5                                     # 레일 머리 오른면
NECK, Z_NECK, Z_SIDE, RAIL_FLAT, ROOF_T = 2.75, 8.5, 24.5, 2.4, 3.8
PIS_Y = (-52.0, 12.0)                             # 피스톤의 두 끝(핀에서, + 가 크랭크 쪽)
RAIL_X = (-17.0, 114.0)                           # 레일 왼·오른 끝

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.77
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
TOL_V = 0.01
ZL_ = sum(Z_L) / 2                                # 막대가 미는 높이
Z_HAND = HB0 + SK_HAN - FING_L / 2                # 손가락이 꼬치 끝을 미는 높이
Z_NEAR = WR0 + WR_T + FING_L / 2                  # 손가락이 고리 바로 앞을 미는 높이


# ═════════════════ 기구(닫힌 식, k175.ts pose175 와 같은 풀이) ═════════════════
def kin(phi, off=None):
    """크랭크 각 phi(라디안, 반시계). off = {마디: (dx, dy)} 마디 놀음(O 굴대, A 크랭크 핀, B 피스톤 핀, G 레일).
    책의 기계를 반시계로 90도 눕힌 자리: 책의 각 = phi - 90도, 피스톤은 크랭크에서 멀어지는 쪽이 오른쪽"""
    g = (lambda k: off.get(k, (0.0, 0.0))) if off else (lambda k: (0.0, 0.0))
    ox, oy = O[0] + g("O")[0], O[1] + g("O")[1]
    a = (ox + CR * math.cos(phi), oy + CR * math.sin(phi))
    e = (a[0] + g("A")[0], a[1] + g("A")[1])             # 막대 위 눈의 가운데
    by = GY + g("G")[1]
    fy = by - g("B")[1]                                  # 막대 오른 눈의 가운데(핀이 눈 속에서 B 만큼 비켜남)
    fx = e[0] + math.sqrt(ROD * ROD - (fy - e[1]) ** 2)
    return dict(phi=phi, O=(ox, oy), A=a, E=e, F=(fx, fy), B=(fx + g("B")[0], by), rod=math.atan2(fy - e[1], fx - e[0]))


@lru_cache(None)
def sweep(n=720):
    return tuple(kin(2 * math.pi * i / n) for i in range(n))


def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


PHI_LO = math.asin(E_X / (ROD + CR))              # 오른쪽 끝(축·핀·피스톤이 한 직선, 책의 판화 자세)
PHI_HI = math.pi + math.asin(E_X / (ROD - CR))    # 왼쪽 끝


@lru_cache(None)
def kin_stats():
    s = sweep()
    ys = [t["B"][0] for t in s]
    dy = [ys[(i + 1) % len(ys)] - ys[i] for i in range(len(ys))]
    tl = [t["rod"] / DEG for t in s]
    hi, lo = kin(PHI_LO)["B"][0], kin(PHI_HI)["B"][0]
    return dict(xlo=lo, xhi=hi, stroke=hi - lo, num=max(ys) - min(ys), turns=sum(1 for i in range(len(dy)) if dy[i] * dy[i - 1] < 0),
                tilt=(min(tl), max(tl)), back=(PHI_HI - PHI_LO) / DEG)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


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


def along_y(prof, y0, y1):
    """(가로, 앞뒤) 단면을 y0~y1 로 늘인 입체"""
    return K.prism(prof, 0.0, y1 - y0).rotate((90.0, 0.0, 0.0)).translate((0.0, y1, 0.0))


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


def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    t = th / DEG
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((t, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


def carriage_profiles(xl, xr, neck, gap, leg_l, leg_r, z_base, z_back, z_neck, z_side, flat, roof_t):
    """레일과 피스톤의 가로 단면(가로, 앞뒤). 비탈은 모두 45도, 틈은 면마다 직각으로 gap. GLM 이 짠 함수(점마다 대조해 줄여 씀)"""
    h, c, q = (xr - xl) / 2, (xl + xr) / 2, gap * (math.sqrt(2.0) - 1.0)
    f, z0, zl = flat / 2, z_base - 0.05, z_neck + h - neck
    rail = Polygon([(c - neck, z0), (c - neck, z_neck), (c - h, zl), (c - h, z_side), (c - f, z_side + h - f), (c + f, z_side + h - f), (c + h, z_side), (c + h, zl), (c + neck, z_neck), (c + neck, z0)])
    hi, ni = h + gap, neck + gap
    top = z_side + h + gap * math.sqrt(2.0) + roof_t
    x0, x1, ch = c - hi - leg_l, c + hi + leg_r, 3.0
    pis = Polygon([(x0, z_back), (x0, top - ch), (x0 + ch, top), (x1 - ch, top), (x1, top - ch), (x1, z_back), (c + ni, z_back), (c + ni, z_neck - q), (c + hi, zl - q), (c + hi, z_side + q),
                   (c, top - roof_t), (c - hi, z_side + q), (c - hi, zl - q), (c - ni, z_neck - q), (c - ni, z_back)])
    return rail, pis


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
RAIL_P, PIS_P = carriage_profiles(XL, XR, NECK, RG, LEG_L, LEG_R, Z_BASE, W0, Z_NECK, Z_SIDE, RAIL_FLAT, ROOF_T)
PIS_TOP, PIS_XR = PIS_P.bounds[3], PIS_P.bounds[2]


@lru_cache(None)
def crank_plan():
    return unary_union([circ(DISC_R, n=192), circ(LOBE_R, (CR, 0.0))]).convex_hull


def collar_plan():
    """크랭크 앞의 둥근 턱: 굴대 빗장을 둘러싸 가림. 빗장이 드나드는 터진 곳은 조립 자세에서 똑바로 왼쪽"""
    gate = affinity.rotate(box(-30.0, -GATE_HW, 0.0, GATE_HW), -PHI_LO / DEG, origin=(0, 0))
    return circ(COL_R[1]).difference(circ(COL_R[0])).difference(gate)


@lru_cache(None)
def crank_local():
    """크랭크: 원점 = 축, 크랭크 핀이 +x. 허브, 핀 밑 어깨, 핀(지름 10) 속에 손잡이 꼬치 구멍"""
    m = K.prism(crank_plan(), W0, W1) + _cyl(HUB_DR, W1 - 0.01, TUBE_TOP)
    m = m + _cyl(BOSS_R, W1 - 0.01, SH, CR, 0.0) + _cyl(PIN_R, SH - 0.01, PIN_TOP, CR, 0.0)
    m = m + K.prism(collar_plan(), TUBE_TOP - 0.01, COL_TOP)
    m = m - _cyl(TUBE_R + CLR, W0 - 1, TUBE_TOP + 1)
    return m - _cyl(K.FIT_D / 2, HB0, PIN_TOP + 1, CR, 0.0, 32)


@lru_cache(None)
def bar_local():
    """굴대 빗장: 양 끝이 둥근 납작한 막대, 가운데에 굴대 꼬치 구멍. 굴대 통 홈에 왼쪽에서 밀어 넣음"""
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, CAP0, CAP0 + CAP_T) - _cyl(K.FIT_D / 2, CAP0 - 1, CAP0 + CAP_T + 1, 0, 0, 48)


@lru_cache(None)
def rod_plan():
    g = unary_union([K.stadium((0, 0), (ROD, 0), ROD_W), circ(EYE_R), circ(EYE_R, (ROD, 0.0))]).buffer(2.0).buffer(-2.0)
    return g.difference(circ(PIN_R + CLR)).difference(circ(PIN_R + CLR, (ROD, 0.0)))


@lru_cache(None)
def rod_local():
    """연결 막대: 원점 = 위 눈(크랭크 핀), +x 가 아래 눈(피스톤 핀). 양쪽 끝이 같고 앞뒤도 같음"""
    return K.prism(rod_plan(), *Z_L)


@lru_cache(None)
def wring_local():
    """넓은 고리: 막대 구멍보다 넓어 막대를 막음. 꼬치에 꼭 끼움"""
    return _cyl(WR_R, WR0, WR0 + WR_T) - _cyl(K.FIT_D / 2, WR0 - 1, WR0 + WR_T + 1, 0, 0, 48)


def turned(m):
    """책의 방향(피스톤이 위아래로)으로 만든 것을 여기 방향(옆으로)으로 90도 돌림"""
    return m.rotate((0.0, 0.0, 90.0))


@lru_cache(None)
def piston_book():
    """피스톤(책의 방향): 원점 = 핀, +y 가 크랭크 쪽. 레일을 감싸는 긴 몸과 왼쪽의 핀"""
    xe = XL - RG - 0.5
    m = along_y(PIS_P, *PIS_Y)
    arm = unary_union([circ(BOSS_R), box(0.0, -BOSS_R, xe, BOSS_R), Polygon([(0.0, -BOSS_R), (xe, -BOSS_R - 9.0), (xe, 0.0), (0.0, 0.0)])])
    m = m + K.prism(arm, W0, SH) + _cyl(PIN_R, SH - 0.01, PIN_TOP)
    return m - _cyl(K.FIT_D / 2, EB0, PIN_TOP + 1, 0, 0, 32)


@lru_cache(None)
def piston_local():
    return turned(piston_book())


HULL_W = 60.0                                     # 막대가 지나는 뒤까지 받침판을 넓혀, 판 가장자리와 막대 사이에 손가락이 안 끼게
STRIP = (GY + XL, GY + XR + 5.0)                 # 레일 밑 받침판 띠(세로 범위)


@lru_cache(None)
def base_plan():
    pegs = [K.hole(h) for h in H_ANCH]
    strip = box(RAIL_X[0] - 1.0, STRIP[0], RAIL_X[1] + 0.5, STRIP[1])
    g = [circ(BEAM_HW, O), strip, unary_union([circ(BEAM_HW, O), box(RAIL_X[0] - 1.0, STRIP[0], RAIL_X[0] + HULL_W, STRIP[1])]).convex_hull]
    core_ = unary_union(g)
    for p in pegs:                                            # 꼬치 자리마다 몸통의 가장 가까운 곳까지 넓게 이음. 레일 오른쪽 끝 밑의 것은 곧게 내려 피스톤 끝과 비스듬히 스치지 않게 함
        if p[0] > 60.0 and p[1] < STRIP[0]:
            g += [circ(6.7, p), box(p[0] - 6.7, p[1], RAIL_X[1] + 0.5, STRIP[1])]
            continue
        q = shapely.shortest_line(core_.buffer(-9.0), Point(*p)).coords[0]
        g.append(unary_union([circ(6.7, p), circ(8.9, q)]).convex_hull)
    return unary_union(g).buffer(3.0).buffer(-3.0)


def slot_plan():
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤): 바닥에서 곧게, 그 위는 50도 비탈로 좁아져 빗장이 앞으로 못 나옴"""
    dy = (HEAD_TOP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_TOP + 1.0), (-SLOT_HW + dy, HEAD_TOP + 1.0), (-SLOT_HW, SLOT1)])


def bar_slot():
    return K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0))


# 빗장이 앞으로 밀리면 비탈에 걸리는 높이까지 움직임. 크랭크가 앞으로 노는 양 = 그만큼 + 빗장과 허브 사이
BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (CAP0 + CAP_T)
DISC_FWD = CAP0 + BAR_UP - TUBE_TOP


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판 + 굴대 통 + 레일. 꼬치 구멍 넷"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    m = m + (_cyl(TUBE_R, Z_BASE - 0.01, HEAD_TOP, 0, 0, 96) - bar_slot()).translate((*O, 0.0))
    m = m + turned(along_y(RAIL_P, -RAIL_X[1], -RAIL_X[0])).translate((0.0, GY, 0.0))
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
    a, b = (*t["A"], 0.0), (*t["B"], 0.0)
    return {
        "크랭크": _place(crank_local(), t["phi"] / DEG, *t["O"]),
        "손잡이 꼬치": _sk(*t["A"], HB0, HB0 + SK_HAN),
        "손잡이 고리": wring_local().translate(a),
        "연결 막대": _place(rod_local(), t["rod"] / DEG, *t["E"]),
        "마개 꼬치": _sk(*t["B"], EB0, EB0 + SK_CAP),
        "마개 고리": wring_local().translate(b),
        "피스톤": piston_local().translate(b),
    }


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


# 맞닿아 움직이거나 끼워진 짝: 놀음 여유 셈에서만 뺌(겹침 검사에는 모두 넣음)
JOINTS = {frozenset(p) for p in [
    ("받침판", "크랭크"), ("굴대 빗장", "크랭크"), ("굴대 꼬치", "크랭크"), ("크랭크", "연결 막대"), ("크랭크", "손잡이 꼬치"), ("크랭크", "손잡이 고리"), ("연결 막대", "손잡이 꼬치"), ("연결 막대", "손잡이 고리"),
    ("손잡이 꼬치", "손잡이 고리"), ("연결 막대", "피스톤"), ("피스톤", "마개 꼬치"), ("피스톤", "마개 고리"), ("연결 막대", "마개 꼬치"), ("연결 막대", "마개 고리"), ("마개 꼬치", "마개 고리"), ("받침판", "피스톤")]}


def overlaps(d, still=True):
    """still = False 면 멈춘 부품끼리는 뺌(자세가 바뀌어도 같으므로 첫 자세에서만 봄)"""
    keys = list(d)
    worst, who = 0.0, ""
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if not still and keys[i] in STATIC and keys[j] in STATIC:
                continue
            if keys[i] == "뒤판" and keys[j] == "바닥판":      # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
                continue
            v = hit(d[keys[i]], d[keys[j]])
            if v > worst:
                worst, who = v, f"{keys[i]}~{keys[j]}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    worst, who, n = 0.0, "", 0
    for a in range(0, 360, 5):
        v, w = overlaps(all_solids(kin(math.radians(a))), a == 0)
        n += 1
        if v > worst:
            worst, who = v, f"{w}(크랭크 {a}도)"
    return worst, who, n


# ═════════════════ 피스톤이 레일에 닿는 모든 방법 ═════════════════
@lru_cache(None)
def contacts():
    """피스톤이 레일에 닿을 수 있는 점 16개(피스톤 자리, 앞뒤는 조립 높이)와 레일이 미는 쪽. 옆면은 위아래 두 끝의 앞뒤 두 모서리, 비탈은 가운데.
    피스톤이 늘 레일 안에 있으므로 닿는 길이는 피스톤 길이. 돌려줌 (점, 법선, 놀음 벡터마다 닿는 다섯 점의 묶음, 그 놀음 벡터, 기준점)"""
    c, h = math.sqrt(0.5), (XR - XL) / 2
    P_, N_ = [], []
    for y in PIS_Y:
        for x, s in ((XL, -1.0), (XR, 1.0)):
            for z in (Z_NECK + h - NECK, Z_SIDE):
                P_.append((x, y, z)), N_.append((s, 0.0, 0.0))
            P_.append((x - s * (NECK - h) / 2 * -1.0, y, Z_NECK + (h - NECK) / 2)), N_.append((s * c, 0.0, -c))
            P_.append((x - s * (h - RAIL_FLAT / 2) / 2, y, Z_SIDE + (h - RAIL_FLAT / 2) / 2)), N_.append((s * c, 0.0, c))
    P_, N_ = np.array(P_), np.array(N_)
    ctr = (P_.min(0) + P_.max(0)) / 2
    W = np.hstack([N_, np.cross(P_ - ctr, N_)])[:, [0, 2, 3, 4, 5]]
    cb = np.array(list(itertools.combinations(range(len(P_)), 5)))
    det = np.abs(np.linalg.det(W[cb]))
    cb = cb[det > 1e-6 * det.max()]
    d = np.linalg.solve(W[cb], np.full((len(cb), 5, 1), -RG))[..., 0]
    ok = (d @ W.T >= -RG - 1e-9).all(1)
    return P_, N_, cb[ok], d[ok], ctr


def piston_play(p):
    """피스톤의 점 p(피스톤 자리)가 레일 틈 때문에 움직일 수 있는 가장 큰 거리 (옆, 앞뒤). 돌림은 작은 각"""
    *_, d, ctr = contacts()
    r = np.array(p) - ctr
    dx, dz = d[:, 0] + d[:, 3] * r[2] - d[:, 4] * r[1], d[:, 1] + d[:, 2] * r[1] - d[:, 3] * r[0]
    return float(np.abs(dx).max()), float(np.abs(dz).max())


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
R_A = PIN_R + CLR
KEYF = tuple(sorted({float(a) for a in range(0, 360, 2)} | {round((c / DEG + 0.1 * k) % 360.0, 1) for c in (PHI_LO, PHI_HI) for k in range(-60, 61)}))   # 멈추는 두 곳 둘레는 0.1도마다
KEY1 = tuple(float(a) for a in range(360))
GRAB = {"피스톤 핀": (0.0, 0.0, ZL_), "피스톤 오른쪽 끝": ((XL + XR) / 2, PIS_Y[0] + 8.0, PIS_TOP), "피스톤 위 옆면": (PIS_XR, -30.0, 16.0)}     # 손이 피스톤을 잡거나 미는 자리


@lru_cache(None)
def frame(key):
    ph = np.array(key) * DEG - math.pi / 2                       # 책의 각
    ax, ay = CR * np.cos(ph), CR * np.sin(ph)
    th = np.arcsin((E_X - ax) / ROD)                             # 막대가 레일에서 기운 각
    dth = CR * np.sin(ph) / (ROD * np.cos(th))                   # 크랭크 1 라디안마다
    vy = CR * np.cos(ph) + ROD * np.sin(th) * dth
    return dict(ph=ph, r=np.stack([ax, ay], -1), th=th, dth=dth, vy=vy, u=np.stack([np.sin(th), -np.cos(th)], -1))     # u = 위 눈에서 아래 눈 쪽


def _wrench(p, f):
    p, f = np.broadcast_arrays(np.asarray(p, float), np.asarray(f, float))
    return np.concatenate([f, np.cross(p, f)], -1)


def piston_solve(key, mu, dr, load, at, mode):
    """피스톤의 힘 평형(여섯 식)을 피스톤이 레일에 닿을 수 있는 모든 방법으로 풂. dr = 크랭크가 도는 쪽.
    mode "drive": 막대가 1 뉴턴으로 밀 때 at 에서 움직임을 막는 짐 Q 를 얼마나 이기나(가장 작은 값, 0 아래면 잠김). mode "push": at 에 load 를 줄 때 막대가 받는 힘(가장 큰 값).
    막대의 두 핀 마찰이 힘의 방향을 기울이는 몫까지 넣음. 돌려줌 (값, 막대가 피스톤을 미는 힘 n×2, 레일 힘 합, 가장 센 접촉 하나)"""
    f = frame(key)
    P_, N_, S, *_ = contacts()
    n, m = len(key), len(S)
    sv = np.sign(f["vy"]) * dr
    sv[sv == 0] = 1.0
    wr = dr * f["dth"]
    slip = np.sign(wr - dr) + np.sign(wr)                        # 막대가 크랭크 핀, 피스톤 핀 둘레로 도는 쪽
    best = None
    for sg in ((None,) if mode == "drive" else (1.0, -1.0)):     # 막대가 미나(+), 당기나(-)
        s = np.where(sv * f["u"][:, 1] > 0, 1.0, -1.0) if sg is None else np.full(n, sg)
        de = np.arcsin(np.clip(-s * mu * R_A * slip / ROD, -1, 1))
        c, d = np.cos(de), np.sin(de)
        t = s[:, None] * np.stack([c * f["u"][:, 0] - d * f["u"][:, 1], d * f["u"][:, 0] + c * f["u"][:, 1]], -1)
        fr = np.zeros((n, len(P_), 3))
        fr[:, :, 1] = -mu * sv[:, None]
        Wc = _wrench(P_[None], N_[None] + fr)                    # n × 16 × 6
        A = np.empty((n, m, 6, 6))
        A[:, :, :, :5] = Wc[:, S].transpose(0, 1, 3, 2)
        rod = _wrench((0.0, 0.0, ZL_), np.concatenate([t, np.zeros((n, 1))], -1))
        if mode == "drive":
            q = np.zeros((n, 3))
            q[:, 1] = -sv
            A[:, :, :, 5], b = _wrench(at, q)[:, None], -rod
        else:
            A[:, :, :, 5], b = rod[:, None], -_wrench(at, np.broadcast_to(np.asarray(load, float), (n, 3)))
        x = np.linalg.solve(A, np.broadcast_to(b[:, None, :, None], (n, m, 6, 1)))[..., 0]
        lim = -1e-7 * (1.0 + np.abs(x).max(-1))
        good = (x[..., :5] >= lim[..., None]).all(-1) & ((x[..., 5] >= lim) | (mode == "drive"))
        v = np.where(good, x[..., 5], np.inf if mode == "drive" else -np.inf)
        k = v.argmin(1) if mode == "drive" else v.argmax(1)
        i = np.arange(n)
        v = v[i, k]
        X = np.where(good[..., None], x[..., :5], 0.0)
        sm, pk = X.sum(-1).max(1), X.max((1, 2))
        F = t * (1.0 if mode == "drive" else np.where(np.isfinite(v), v, 0.0)[:, None])
        if mode == "drive":
            v = np.where(np.isfinite(v), v, -9.0)                # 풀이가 하나도 없으면 잠긴 것
            return v, F, sm, pk
        if best is None:
            best = [v, F, sm, pk]
        else:
            up = v > best[0]
            best = [np.where(up, v, best[0]), np.where(up[:, None], F, best[1]), np.maximum(sm, best[2]), np.maximum(pk, best[3])]
    return tuple(best)


def push_many(key, mu, dr, loads):
    """piston_solve(…, "push") 를 여러 [(자리, 힘)] 에 한꺼번에(식의 왼쪽이 같아 한 번만 풂). 돌려줌 [(값, 힘 n×2, 레일 힘 합, 가장 센 접촉)]"""
    f = frame(key)
    P_, N_, S, *_ = contacts()
    n, m, L = len(key), len(S), len(loads)
    sv = np.sign(f["vy"]) * dr
    sv[sv == 0] = 1.0
    wr = dr * f["dth"]
    slip = np.sign(wr - dr) + np.sign(wr)
    B = np.stack([-_wrench(at, np.asarray(q, float)) for at, q in loads], -1)          # 6 × L
    fr = np.zeros((n, len(P_), 3))
    fr[:, :, 1] = -mu * sv[:, None]
    A = np.empty((n, m, 6, 6))
    A[:, :, :, :5] = _wrench(P_[None], N_[None] + fr)[:, S].transpose(0, 1, 3, 2)
    best = None
    for s in (1.0, -1.0):
        de = np.arcsin(np.clip(-s * mu * R_A * slip / ROD, -1, 1))
        c, d = np.cos(de), np.sin(de)
        t = s * np.stack([c * f["u"][:, 0] - d * f["u"][:, 1], d * f["u"][:, 0] + c * f["u"][:, 1]], -1)
        A[:, :, :, 5] = _wrench((0.0, 0.0, ZL_), np.concatenate([t, np.zeros((n, 1))], -1))[:, None]
        x = np.linalg.solve(A, np.broadcast_to(B, (n, m, 6, L)))
        good = (x >= -1e-7 * (1.0 + np.abs(x).max(2, keepdims=True))).all(2)          # n × m × L
        v = np.where(good, x[:, :, 5], -np.inf).max(1)                                 # n × L
        X = np.where(good[:, :, None], x[:, :, :5], 0.0)
        sm, pk = X.sum(2).max(1), X.max((1, 2))
        F = t[:, None] * np.where(np.isfinite(v), v, 0.0)[..., None]                   # n × L × 2
        if best is None:
            best = [v, F, sm, pk]
        else:
            w = v > best[0]
            best = [np.where(w, v, best[0]), np.where(w[..., None], F, best[1]), np.maximum(sm, best[2]), np.maximum(pk, best[3])]
    return [(best[0][:, i], best[1][:, i], best[2][:, i], best[3][:, i]) for i in range(L)]


SLANT = {"곧게": (0.0, 0.0), "안쪽으로 15도": (15.0, 0.0), "바깥쪽으로 15도": (-15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}


def hand_force(key, mu, dr, F, z, slant=(0.0, 0.0)):
    """막대가 피스톤을 F 로 밀 때 손잡이를 높이 z 에서 밀어야 하는 힘(잠기면 inf). 굴대 마찰 = 마찰 계수 × (옆으로 눌리는 힘 × 반지름 + 굴대 통 앞끝 둘레로 기울이는 돌림힘):
    기울이는 돌림힘은 받침판(뒤)과 빗장(앞)이 짝으로 받고, 그 마찰은 닿는 반지름과 상관없음(n157 과 같은 셈). 앞뒤로 미는 힘은 이 짝의 한쪽을 더 누르고 한쪽을 덜 눌러, 기울이는 돌림힘이 작을 때만 따로 셈. 돌려줌 (힘, 손 힘 벡터 n×3)"""
    f = frame(key)
    r = f["r"]
    tg = dr * np.stack([-r[:, 1], r[:, 0]], -1) / CR
    er = r / CR
    a, b = slant[0] * DEG, slant[1] * DEG
    h = np.concatenate([(math.cos(a) * tg - math.sin(a) * er) * math.cos(b), np.full((len(key), 1), math.sin(b))], -1)
    rod = np.concatenate([-F, np.zeros((len(key), 1))], -1)                       # 막대가 크랭크를 되미는 힘
    p = lambda zz: np.concatenate([r, np.full((len(key), 1), zz - TUBE_TOP)], -1)   # noqa: E731
    nF = np.linalg.norm(F, axis=-1)
    need0 = -dr * (r[:, 0] * rod[:, 1] - r[:, 1] * rod[:, 0]) + mu * R_A * nF

    def res(X):
        fh = h * X[:, None]
        R = rod[:, :2] + fh[:, :2]
        m = np.cross(p(ZL_), rod) + np.cross(p(z), fh)
        fric = mu * ((TUBE_R + CLR) * np.linalg.norm(R, axis=-1) + np.maximum(np.linalg.norm(m[:, :2], axis=-1), np.abs(fh[:, 2]) * CAP_R))
        return need0 + fric - X * CR * math.cos(a) * math.cos(b)
    lo, hi = np.zeros(len(key)), np.full(len(key), 1e6)
    bad = res(hi) > 0
    for _ in range(70):
        m = (lo + hi) / 2
        up = res(m) > 0
        lo, hi = np.where(up, m, lo), np.where(up, hi, m)
    X = np.where(bad, np.inf, hi)
    return X, h * np.where(bad, 0.0, hi)[:, None]


def locked(mu, slant=(0.0, 0.0), z=Z_NEAR, key=KEY1):
    for dr in (1, -1):
        for nm, at in GRAB.items():
            v, F, *_ = piston_solve(key, mu, dr, None, at, "drive")
            i = int(v.argmin())
            if v[i] <= 0:
                return "피스톤", nm, key[i]
            X, _ = hand_force(key, mu, dr, F, z, slant)
            if not np.isfinite(X).all():
                return "손잡이", nm, key[int(np.argmax(~np.isfinite(X)))]
    return None


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰 계수: {미는 쪽: (값, 먼저 잠기는 곳)}, 꼬치 끝을 밀 때의 값"""
    def find(**kw):
        lo, hi, at = 0.0, 3.0, None
        while hi - lo > 0.004:
            m = (lo + hi) / 2
            a = locked(m, key=KEY1[::4] + (180.0,), **kw)
            lo, hi, at = (lo, m, a) if a else (m, hi, at)
        return lo, at
    return {k: find(slant=v) for k, v in SLANT.items()}, find(z=Z_HAND), [(k, locked(LOCK_NEED, slant=v)) for k, v in SLANT.items() if locked(LOCK_NEED, slant=v)]


def drive_need(mu, q, key=KEY1, z=Z_NEAR):
    """피스톤에 움직임을 막는 짐 q(자세마다 다를 수 있음)가 걸릴 때 드는 손 힘(가장 나쁜 자리·방향·짐 자리)"""
    w = 0.0
    for dr in (1, -1):
        for at in GRAB.values():
            v, F, *_ = piston_solve(key, mu, dr, None, at, "drive")
            X, _ = hand_force(key, mu, dr, F * (np.broadcast_to(q, v.shape) / np.where(v > 0, v, np.nan))[:, None], z)
            w = max(w, float(np.nan_to_num(X, nan=np.inf).max()))
    return w


@lru_cache(None)
def fast_load():
    """1초에 두 바퀴로 돌릴 때 피스톤에 걸린 셈 치는 짐(뉴턴): 크랭크를 뺀 움직이는 부품을 꽉 찬 무게로 모두 피스톤에 얹고, 무게와 가장 큰 빨라짐을 더함. (짐, 무게 그램, 빨라짐 m/s2)"""
    s, w = sweep(), 4 * math.pi
    dph = 2 * math.pi / len(s)
    ys = np.array([t["B"][0] for t in s])
    acc = float(np.abs(np.roll(ys, -1) - 2 * ys + np.roll(ys, 1)).max()) / dph ** 2 * w * w / 1000.0
    d = movers(s[0])
    g = sum(float(d[k].volume()) for k in d if k != "크랭크") * 1.24e-3
    return g / 1000.0 * (9.81 + acc), g, acc


DIR8 = [(math.cos(k * math.pi / 4), math.sin(k * math.pi / 4), 0.0) for k in range(8)] + [(0.0, 0.0, 1.0), (0.0, 0.0, -1.0)]


@lru_cache(None)
def cases():
    """[(이름, 막대가 피스톤을 미는 힘 n×2, 손잡이 힘 n×3, 손잡이 힘의 높이, 레일 힘 합, 가장 센 접촉)] 모두 뉴턴.
    가) 손잡이를 10 뉴턴으로 돌리는데 피스톤을 HOLD 까지 붙잡음, 나) 피스톤을 10 뉴턴으로 열 방향(앞뒤 포함)으로 미는데 크랭크가 단단히 붙잡혀 있음(붙잡는 힘을 얼마든지 냄). 마찰 0·0.2·0.3·0.5, 두 방향, 손이 닿는 세 자리"""
    out = []
    n = len(KEYF)
    zero = np.zeros((n, 3))
    for mu in (0.0, 0.2, 0.3, 0.5):
        for dr in (1, -1):
            for nm, at in GRAB.items():
                v, F, sm, pk = piston_solve(KEYF, mu, dr, None, at, "drive")
                q = HOLD / np.maximum(v, 1e-9)                            # HOLD 를 다 쓸 때 막대 힘
                X, _ = hand_force(KEYF, mu, dr, F, Z_HAND)                 # 힘은 모두 비례하므로 손 10 뉴턴으로 낼 수 있는 막대 힘까지
                lo = np.minimum(q, HAND / np.maximum(X, 1e-9))
                X, H = hand_force(KEYF, mu, dr, F * lo[:, None], Z_HAND)
                out.append((f"손잡이를 돌리고 {nm} 붙잡음", F * lo[:, None], H, Z_HAND, sm * lo, pk * lo))
            push = [(nm, at, [HAND * x for x in d]) for nm, at in GRAB.items() for d in DIR8]
            for (nm, *_), (_, F, sm, pk) in zip(push, push_many(KEYF, mu, dr, [q[1:] for q in push])):
                out.append((f"{nm} 밀고 크랭크를 붙잡음", F, zero, Z_HAND, sm, pk))
    return out


# ═════════════════ 놀음 ═════════════════
CLR_J = dict(O=CLR, A=CLR, B=CLR, G=RG)


def _worst_off(ph, sgn):
    """피스톤이 sgn 쪽(오른쪽 +1, 왼쪽 -1)으로 가장 멀리 가게 마디마다 틈을 준 어긋남"""
    h, off = 1e-4, {}
    for j, c in CLR_J.items():
        us = ((0.0, h),) if j == "G" else ((h, 0.0), (0.0, h))
        g = [0.0] * (2 - len(us)) + [(kin(ph, {j: u})["B"][0] - kin(ph, {j: (-u[0], -u[1])})["B"][0]) / (2 * h) for u in us]
        n = math.hypot(*g) or 1.0
        off[j] = (sgn * c * g[0] / n, sgn * c * g[1] / n)
    return off


@lru_cache(None)
def play_curves(step=2):
    """크랭크 각마다 피스톤 핀 자리: (각, 제자리, 가장 오른쪽, 가장 왼쪽)"""
    return [(a, kin(a * DEG)["B"][0], kin(a * DEG, _worst_off(a * DEG, 1))["B"][0], kin(a * DEG, _worst_off(a * DEG, -1))["B"][0]) for a in range(0, 360, step)]


@lru_cache(None)
def backlash():
    """[(크랭크 각, 손잡이를 붙잡았을 때 피스톤이 노는 폭 mm, 피스톤을 붙잡았을 때 손잡이가 헛도는 각 도)].
    헛도는 각 = 피스톤 자리를 제자리에 두고 「가장 오른쪽」 곡선과 「가장 왼쪽」 곡선이 그 자리를 지나는 두 크랭크 각의 차(되돌아서는 자리 둘레는 999)"""
    c = play_curves()
    n, st = len(c), c[1][0] - c[0][0]
    rows = []
    for i, (a, y, up, dn) in enumerate(c):
        span = []
        for k in (2, 3):
            best = {}
            for sg in (1, -1):
                for m in range(0, 25):
                    u, v = c[(i + sg * m) % n][k] - y, c[(i + sg * (m + 1)) % n][k] - y
                    if u * v <= 0 and u != v:
                        best[sg] = sg * (m + u / (u - v)) * st
                        break
            span.append(min(best.values(), key=abs) if best else None)
        rows.append((a, up - dn, abs(span[0] - span[1]) if None not in span and span[0] * span[1] <= 0 else 999.0))
    return rows


@lru_cache(None)
def play_solid():
    """놀음 셈을 실제 입체로 확인: 틈을 거의 다 쓴 자세(0.95배)에서는 겹침이 0, 1.3배에서는 마디 넷이 모두 파고듦. 0.95배 자세에서 피스톤만 더 밀어 입체가 닿을 때까지 간 거리도 잼.
    돌려줌 (겹침 최대, 어디, 1.3배에서 파고든 부피의 최솟값, [(크랭크 각, 입체에서 잰 피스톤 폭, 셈)])"""
    joints = (("받침판", "크랭크"), ("크랭크", "연결 막대"), ("연결 막대", "피스톤"), ("받침판", "피스톤"))
    st, meas = statics(), []
    worst, who, bite = 0.0, "", 1e9
    names = ("크랭크", "연결 막대", "피스톤", "받침판", "굴대 빗장", "굴대 꼬치")
    for a in range(0, 360, 30):
        ends = []
        for sg in (1, -1):
            off = _worst_off(a * DEG, sg)
            t = kin(a * DEG, {k: (0.95 * v[0], 0.95 * v[1]) for k, v in off.items()})
            d = {**st, **movers(t)}
            for p, q in itertools.combinations(names, 2):
                v = hit(d[p], d[q])
                if v > worst:
                    worst, who = v, f"{p}~{q}(크랭크 {a}도)"
            lo, hi = 0.0, 3.0
            for _ in range(10):
                m = (lo + hi) / 2
                if hit(d["피스톤"].translate((sg * m, 0.0, 0.0)), d["연결 막대"]) > 1e-3:
                    hi = m
                else:
                    lo = m
            ends.append(t["B"][0] + sg * lo)
            d = {**st, **movers(kin(a * DEG, {k: (1.3 * v[0], 1.3 * v[1]) for k, v in off.items()}))}
            bite = min([bite] + [hit(d[p], d[q]) for p, q in joints])
        meas.append((a, ends[0] - ends[1], next(w for b, w, _ in backlash() if b == a)))
    return worst, who, bite, meas


# ═════════════════ 앞으로 안 빠짐 ═════════════════
def up(m, z):
    return m.translate((0.0, 0.0, float(z)))


def first_touch(m, others, lo=0.0, hi=6.0):
    """앞으로 조금씩 옮겨 처음 닿는 거리"""
    if max(hit(up(m, hi), o) for o in others) <= TOL_V:
        return 99.0
    for _ in range(11):
        c = (lo + hi) / 2
        if max(hit(up(m, c), o) for o in others) > TOL_V:
            hi = c
        else:
            lo = c
    return hi


@lru_cache(None)
def hold_all():
    """입체를 실제로 앞으로(빗장은 옆으로도) 옮김: {무엇이 무엇에: (처음 닿는 거리, 거기서 0.3·1·2·3 mm 더 갔을 때 겹치는 부피의 최솟값)} 한 바퀴 30도마다(레일은 90도마다) 가장 나쁜 값.
    피스톤은 레일 틈을 옆으로 다 쓴 두 쪽에서도 봄"""
    st, out = statics(), {}
    bar, base, sk = st["굴대 빗장"], st["받침판"], st["굴대 꼬치"]

    def put(k, m, oth, more=(0.3, 1.0, 2.0, 3.0), far=3.0):
        z = first_touch(m, oth, 0.0, far)
        v = min(max(hit(up(m, z + e), o) for o in oth) for e in more)
        a, b = out.get(k, (0.0, 1e9))
        out[k] = (max(a, z), min(b, v))
    put("빗장이 굴대 통의 비탈 홈에", bar, [base], (0.3, 0.8, 1.2), 1.5)
    out["빗장이 옆으로 굴대 꼬치에"] = (K.FIT_D / 2 - K.SKEWER_D / 2, min(hit(bar.translate((sg * x, 0.0, 0.0)), sk) for sg in (1, -1) for x in (0.4, 1.0, 2.0, 3.0)))
    for a in range(0, 360, 30):
        d = movers(kin(a * DEG))
        put("크랭크가 빗장에", d["크랭크"], [bar])
        put("연결 막대가 손잡이 고리에", d["연결 막대"], [d["손잡이 고리"]], (0.3, 1.0, 2.0))
        put("연결 막대가 마개 고리에", d["연결 막대"], [d["마개 고리"]], (0.3, 1.0, 2.0))
        for dy in (-RG * 0.99, 0.0, RG * 0.99) if a % 90 == 0 else ():        # 레일 단면이 길이를 따라 같아 네 자리면 됨
            put("피스톤이 레일 머리에", d["피스톤"].translate((0.0, dy, 0.0)), [base])
    return out


def bar_force(r_front):
    """손 10 뉴턴이 크랭크를 가장 나쁘게 기울일 때 빗장이 받는 힘(뒤는 크랭크 판 가장자리, 앞은 빗장의 r_front 자리에 닿음)"""
    pull = HAND * (CR + DISC_R) / (DISC_R + r_front)
    push = HAND * (Z_HAND - (W0 + TUBE_TOP) / 2) / (DISC_R + r_front)
    return math.hypot(pull, push)


@lru_cache(None)
def bar_stress():
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨, 뿔에 걸리는 힘). 뿔은 한쪽이 힘을 다 받고, 비탈이 바깥으로 벌리는 몫까지 더함(n157 과 같은 셈)"""
    seg = circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0))
    ar, cy, _, wl, _ = section_props(seg)
    n1 = bar_force(CAP_HW)
    horn = n1 / ar + n1 * (math.tan(CONE * DEG) * (CAP0 + CAP_T + BAR_UP - SLOT0) + cy - CAP_HW) / wl
    n2 = bar_force(CAP_R)
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)
    m = n2 * (CAP_R - xe)
    solid, holed = 2 * CAP_HW * CAP_T ** 2 / 6, (2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6
    return horn, max(m / solid, m * TUBE_R / (xe + TUBE_R) / holed), n1


# ═════════════════ 기울기 ═════════════════
def crank_tilt():
    """크랭크가 굴대 통 위에서 가장 많이 기우는 각(라디안): 구멍 틈과, 뒤는 판 가장자리(DISC_R)·앞은 빗장에 닿을 때까지 중 작은 값"""
    return min(2 * CLR / (TUBE_TOP - W0), (W0 - Z_BASE + DISC_FWD) / (DISC_R + CAP_HW))


@lru_cache(None)
def deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤)"""
    tw = crank_tilt()
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = d["받침판"] = (0.0, 0.0, 0.0)
    d["굴대 빗장"] = (0.3, BAR_UP, 0.1)
    ro = CR + LOBE_R
    c = (CLR + tw * (PIN_TOP - W0), DISC_FWD + tw * ro, W0 - Z_BASE)
    d["크랭크"] = c
    d["손잡이 꼬치"] = (CLR + tw * (HB0 + SK_HAN - W0), c[1], c[2])
    d["손잡이 고리"] = d["손잡이 꼬치"]
    q = [piston_play((x, y, z)) for x in (-BOSS_R, PIS_XR) for y in PIS_Y for z in (W0, PIS_TOP)]
    p = (max(a for a, _ in q), max(b for _, b in q), W0 - Z_BASE)
    d["피스톤"] = p
    d["마개 꼬치"] = d["마개 고리"] = p
    roll = 2 * CLR / (Z_L[1] - Z_L[0])
    d["연결 막대"] = (CLR + max(c[0], p[0]), WR0 - Z_L[1] + max(c[1], p[1]) + roll * EYE_R, Z_L[0] - SH + max(c[2], p[2]))
    return d


@lru_cache(None)
def play_hits():
    """맞닿아 움직이는 짝 밖의 모든 쌍, 한 바퀴 10도마다: 두 부품이 저마다 나쁜 쪽으로 움직인 몫을 한 부품에 몰아 실제 입체를 옮겨 봄(옆 여덟 방향, 앞뒤로 0·절반·끝까지, n168 과 같음). 좌우로는 헛도는 몫까지 더함"""
    dl, worst, who, seen = deltas(), 0.0, "", set()
    ex = {"피스톤": LASH_MM, "마개 꼬치": LASH_MM, "마개 고리": LASH_MM, "연결 막대": LASH_MM}
    for a in range(0, 360, 10):
        d = all_solids(kin(a * DEG))
        for p, q in itertools.combinations(d, 2):
            if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 6.0) or d[p].min_gap(d[q], 6.0) >= 6.0:
                continue
            seen.add((p, q))
            side = dl[p][0] + dl[q][0]
            far = side + abs(ex.get(p, 0.0) - ex.get(q, 0.0)) / 2
            for fz in (dl[p][1] + dl[q][2], -(dl[p][2] + dl[q][1])):
                for k, z in itertools.product(range(8), (0.0, 0.5, 1.0)):
                    v = hit(d[p].translate((far * math.cos(k * math.pi / 4), side * math.sin(k * math.pi / 4), z * fz)), d[q])
                    if v > worst:
                        worst, who = v, f"{p}~{q}(크랭크 {a}도)"
    return worst, who, sorted(seen)


@lru_cache(None)
def tilt_gaps():
    """크랭크(손잡이·고리와 함께)를 놀음만큼 여덟 방향으로 실제로 기울여(20도마다), 맞닿아 움직이는 짝 밖의 부품까지 가장 가까운 거리. (거리, 무엇, 각)"""
    names, th, c = ("크랭크", "손잡이 꼬치", "손잡이 고리"), crank_tilt(), (*O, (W0 + TUBE_TOP) / 2)
    best = (3.0, "모두 3 mm 넘게 멂", 0)
    for a in range(0, 360, 20):
        d = movers(kin(a * DEG))
        oth = {k: m for k, m in {**d, **statics()}.items() if k not in names}
        for az in range(0, 360, 45):
            for n in names:
                m = tilt_solid(d[n], th, az, c)
                for k, q in oth.items():
                    if frozenset((n, k)) in JOINTS or not _bb_hit(m, q, 3.0):
                        continue
                    g = float(m.min_gap(q, 3.0))
                    if g < best[0]:
                        best = (g, f"{n}~{k}", a)
    return best


@lru_cache(None)
def collar_rod_gap():
    """크랭크가 가장 많이 기울어 둥근 턱이 막대 쪽으로 들릴 때, 핀 밑 어깨의 안쪽 가장자리에 얹힌 막대와 턱 사이의 가장 작은 틈(실제 입체, 크랭크 둘레 15도마다 놓인 막대)"""
    c, body = (CR - BOSS_R, 0.0, SH), crank_local() ^ _cyl(COL_R[1] + 0.5, 0.0, 30.0)
    best = 99.0
    for a in range(0, 360, 15):                                # 핀 둘레로 도는 막대: 핀에서 굴대 쪽을 지나는 자세가 가장 나쁨
        m = rod_local().translate((0.0, 0.0, SH - Z_L[0])).rotate((0.0, 0.0, float(a))).translate((CR, 0.0, 0.0))
        for th in (crank_tilt(), -crank_tilt()):
            q = m.translate((-c[0], 0.0, -c[2])).rotate((0.0, th / DEG, 0.0)).translate((c[0], 0.0, c[2]))
            best = min(best, float(q.min_gap(body, 5.0)))
    return best


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
crank_make = lru_cache(None)(lambda: _flat(crank_local()))
bar_make = lru_cache(None)(lambda: _flat(bar_local()))
rod_make = lru_cache(None)(lambda: _flat(rod_local()))
piston_make = lru_cache(None)(lambda: _flat(piston_local()))
wring_make = lru_cache(None)(lambda: _flat(wring_local()))

PARTS = [
    dict(file="175-base.stl", label="받침판(굴대 통과 레일이 붙은 판)", count=1, make=base_make,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대 통과 레일이 위로 서게 뽑아요. 레일 머리 밑이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="175-crank.stl", label="크랭크(핀과 손잡이 구멍 한 몸)", count=1, make=crank_make, pose="넓은 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="175-bar.stl", label="굴대 빗장(문빗장처럼 가로질러 크랭크를 막는 작은 막대)", count=1, make=bar_make, pose="납작하게 놓고 뽑아요"),
    dict(file="175-piston.stl", label="피스톤(레일을 감싸는 긴 몸과 핀 한 몸)", count=1, make=piston_make,
         pose="홈이 뚫린 쪽을 바닥에 놓고 핀이 위로 서게 뽑아요. 속 천장이 뾰족한 지붕 모양이라 서포트 없이 뽑혀요"),
    dict(file="175-rod.stl", label="연결 막대(양쪽 끝이 같은 납작한 막대)", count=1, make=rod_make, pose="납작하게 놓고 뽑아요"),
    dict(file="175-ring.stl", label="넓은 고리(연결 막대가 빠지지 않게 막는 고리)", count=2, make=wring_make, pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(크랭크 핀 속 끝까지)", at=[]),
    dict(len=SK_O, count=1, use="굴대 꼬치(빗장과 굴대 통 속을 지나 뒤판에)", at=[H_O]),
    dict(len=SK_CAP, count=1, use="마개(피스톤 핀 속 끝까지)", at=[]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 응력 ═════════════════
@lru_cache(None)
def peaks():
    """경우마다 자세마다 힘을 방향대로 더해 (막대 힘, 레일 힘 합, 접촉 하나, 굴대 통 뿌리·크랭크 어깨·크랭크 핀·피스톤 핀의 휨, 피스톤 옆 돌림)의 최댓값과 어디"""
    v, at = {}, {}
    for nm, F, H, z, sm, pk in cases():
        nF = np.linalg.norm(F, axis=-1)
        mom = lambda z0: np.linalg.norm(-F * (ZL_ - z0) + H[:, :2] * (z - z0), axis=-1)   # noqa: E731
        for k, x in dict(F=nF, rail=sm, one=pk, tube=mom(Z_BASE), boss=mom(W1), pin=mom(SH), pis=nF * (ZL_ - SH), side=np.abs(F[:, 0])).items():
            i = int(np.argmax(x))
            if x[i] > v.get(k, -1.0):
                v[k], at[k] = float(x[i]), f"{nm}, 크랭크 {KEYF[i]:g}도"
    return v, at


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계). 손 10 뉴턴은 cases 의 힘에 더해 가장 나쁜 쪽으로도 따로 더함"""
    fit, (p, _) = K.FIT_D, peaks()
    ex = HAND * (Z_HAND - np.array([Z_BASE, W1, SH]))                      # 손이 가장 나쁜 쪽으로 하나 더 밀 때
    wid = min(section_width(base_plan(), O, TUBE_R, a) for a in (0, 90, 270))
    # 접촉 하나가 받는 힘은 레일·피스톤의 끝 모서리에 걸림: 뿌리에서 45도로 퍼진 폭으로 받음(끝이라 한쪽으로만)
    one, zc = p["one"], Z_SIDE - Z_BASE
    neck = one * (Z_SIDE - Z_BASE) / ((zc) * (2 * NECK) ** 2 / 6) + one / (zc * 2 * NECK)
    leg = one * (Z_SIDE - Z_NECK) / ((Z_SIDE - Z_NECK) * min(LEG_L, LEG_R) ** 2 / 6)
    roof = one * (PIS_TOP - ROOF_T - Z_NECK) / ((PIS_TOP - Z_NECK) * ROOF_T ** 2 / 6)
    hook = 2.0 * HAND * (XR + 8.0) / (XR - XL) * (Z_NECK - W0) / (20.0 * min(LEG_L, LEG_R) ** 2 / 6)
    return [
        ("굴대 통 뿌리", (max(p["tube"], ex[0])) / _w(2 * TUBE_R, fit), LIM_X),
        ("크랭크 핀 밑 어깨 뿌리", max(p["boss"], ex[1]) / _w(2 * BOSS_R, fit), LIM_X),
        ("크랭크 핀 뿌리", max(p["pin"], ex[2]) / _w(2 * PIN_R, fit), LIM_X),
        ("피스톤 핀 뿌리", p["pis"] / _w(2 * PIN_R, fit), LIM_X),
        ("피스톤 핀 밑 어깨 뿌리", p["F"] * (ZL_ - W1) / _w(2 * BOSS_R, fit), LIM_X),
        ("레일 목", neck, LIM_X),
        ("피스톤 다리", leg, LIM_X),
        ("피스톤 지붕", roof, LIM_P),
        ("피스톤 다리 끝 갈고리(핀을 앞으로 10 뉴턴 당김, 두 배)", hook, LIM_X),
        ("받침판 판(굴대 둘레)", max(p["tube"], ex[0]) / (wid * Z_BASE ** 2 / 6), LIM_P),
        ("연결 막대 눈 벽(당김, 굽은 벽이라 2.5배)", 2.5 * p["F"] / (2 * (EYE_R - PIN_R - CLR) * (Z_L[1] - Z_L[0])), LIM_P),
        ("굴대 통 끝 빗장 홈 뿔", bar_stress()[0], LIM_X),
        ("굴대 빗장 휨", bar_stress()[1], LIM_P),
        ("손잡이 꼬치 휨", HAND * (Z_HAND - PIN_TOP) / _w(K.SKEWER_D), LIM_SK),
    ]


def buckle():
    return math.pi ** 2 * 2000.0 * (ROD_W * (Z_L[1] - Z_L[0]) ** 3 / 12.0) / ROD ** 2


# ═════════════════ 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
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
    """손잡이 손 10 N(비스듬한 쪽까지 26 방향, 24 자세) 만 / 피스톤을 HOLD 까지 붙잡은 채(왼·오른, 세 자리) / 피스톤을 10 N 으로 앞으로 비스듬히 당김"""
    plan = base_plan().simplify(0.2)
    pegs = [K.hole(h) for h in (H_O,) + H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이만": 0.0, "피스톤을 붙잡고 손잡이를 밂": 0.0, "피스톤을 당김": 0.0}
    # peg_pull_multi 의 식은 힘에 비례하므로 변마다 들리는 돌림힘만 한꺼번에 구해 더하고, 가장 나쁜 하나는 그 함수로 다시 셈
    pts = np.array(orient(plan.convex_hull).exterior.coords)
    a, e = pts[:-1], np.diff(pts, axis=0)
    e = e / np.linalg.norm(e, axis=1)[:, None]
    ds = np.maximum(np.einsum("epk,ek->ep", np.array(pegs)[None] - a[:, None], np.stack([-e[:, 1], e[:, 0]], -1)), 0.0)
    gain = ds.max(1) / (ds ** 2).sum(1)

    def lift(p, f):                                                # (자리, 힘 k×3) → k × 변
        f = np.atleast_2d(np.array(f, float))
        r = np.array(p[:2]) - a
        return e[:, 0] * (r[:, 1] * f[:, 2:] - p[2] * f[:, 1:2]) + e[:, 1] * (p[2] * f[:, :1] - r[:, 0] * f[:, 2:])

    top = {k: (0.0, None) for k in out}

    def take(k, mm, loads):
        v = mm * gain
        i = int(v.max(1).argmax())
        if v[i].max() > top[k][0]:
            top[k] = (float(v[i].max()), loads(i))

    hands = HAND * np.array(dirs)
    for k in range(24):
        t = kin(2 * math.pi * k / 24)
        at = [(t["B"][0] - y, t["B"][1] + x, z) for x, y, z in GRAB.values()]
        ph = (*t["A"], Z_HAND)
        mh = lift(ph, hands)
        take("손잡이만", mh, lambda i: [(ph, tuple(hands[i]))])
        for p in at:
            take("피스톤을 당김", lift(p, hands), lambda i: [(p, tuple(hands[i]))])
            for q in (HOLD, -HOLD):
                take("피스톤을 붙잡고 손잡이를 밂", mh + lift(p, (q, 0.0, 0.0)), lambda i: [(ph, tuple(hands[i])), (p, (q, 0.0, 0.0))])
    for k, (v, ld) in top.items():
        out[k] = max(v, HAND / len(pegs), peg_pull_multi(plan, pegs, ld)[0])
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 1e9, ""
    tip = HB0 + SK_HAN
    for a in range(0, 360, 5):
        t = kin(math.radians(a))
        fz = _cyl(FING_D / 2, tip - FING_L, tip, *t["A"], 48)
        for k, m in all_solids(t).items():
            if k == "손잡이 꼬치" or not _bb_hit(fz, m, 20.0):
                continue
            g = float(fz.min_gap(m, 20.0))
            if g < best:
                best, who = g, k
    return best, who, tip


FING_TRAP = 53.0                         # 손가락 양쪽 면이 이보다 크게 벌어지면(두 면 마찰 0.5 의 각 두 배) 손가락이 밀려 나와 안 끼임(n158·n168 과 같음)


def _rings(g):
    for p in getattr(g, "geoms", [g]):
        if not p.is_empty:
            p = orient(p)
            yield from [p.exterior] + list(p.interiors)


def _edge(g, step):
    """윤곽 위 점들과 바깥쪽 법선"""
    P_, N_ = [], []
    for r in _rings(g):
        n = max(8, int(r.length / step))
        for k in range(n):
            a, p, b = (r.interpolate((r.length * k / n + e) % r.length) for e in (-0.05, 0.0, 0.05))
            h = math.hypot(b.x - a.x, b.y - a.y) or 1.0
            P_.append((p.x, p.y))
            N_.append(((b.y - a.y) / h, -(b.x - a.x) / h))
    return np.array(P_), np.array(N_)


def nip_bodies():
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이)"""
    skr = K.SKEWER_D / 2
    top_pl = circ(TUBE_R).union(circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW)))
    body = affinity.rotate(box(PIS_P.bounds[0], PIS_Y[0], PIS_XR, PIS_Y[1]), 90, origin=(0, 0))
    d = {"크랭크": ("phi", crank_plan(), W1), "크랭크 핀": ("phi", circ(WR_R, (CR, 0.0)), WR0 + WR_T), "손잡이": ("phi", circ(skr, (CR, 0.0)), HB0 + SK_HAN),
         "연결 막대": ("rod", Polygon(rod_plan().exterior), Z_L[1]), "피스톤 몸": ("pis", body, PIS_TOP), "피스톤 핀": ("pis", K.D.man_project(piston_local() - turned(along_y(box(XL - RG - LEG_L, -9.0, XR + 9.0, 99.0), PIS_Y[0] - 1.0, PIS_Y[1] + 1.0))).union(circ(WR_R)), WR0 + WR_T),
         "받침판": ("fix", base_plan(), Z_BASE), "레일": ("fix", box(RAIL_X[0], GY + XL, RAIL_X[1], GY + XR), Z_SIDE + 3.0),
         "굴대 통": ("fix", circ(TUBE_R, O), HEAD_TOP), "굴대 빗장": ("fix", affinity.translate(top_pl, *O), CAP0 + CAP_T), "크랭크 턱": ("phi", collar_plan(), COL_TOP),
         "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 60.0)}
    for h, nm in PEG_NAMES.items():
        d[nm] = ("fix", circ(skr, K.hole(h)), SK_BACK + SK_AN)
    return d


@lru_cache(None)
def pinch(n=720, step=0.5, grow=0.0):
    """손가락 끼임을 점마다(n130 의 기준, n158 의 셈): 부품 윤곽의 점마다(2 mm) 거기 옆면을 댄 손가락(뒤판 쪽으로 세운 원기둥)이 맞은편 부품에 닿을 때까지의 틈을 한 바퀴 두 방향으로 따라감.
    지름 16 손가락이 다른 것에 안 걸리고 들어간 뒤 그 점의 틈이 12 로 닫히면, 누르는 힘 = 손 돌림힘(10 뉴턴) 나누기 틈이 줄어드는 빠르기(마찰이 하나도 안 막는 센 쪽 셈).
    손가락 끝은 두 부품 가운데 낮은 쪽 앞면까지 들어간다고 보고, 그보다 앞으로 나온 것은 모두 길을 막는 것으로 셈. grow = 모든 윤곽을 그만큼 부풀림(출력 오차). 돌려줌 {(가, 나): (끼이는 자리 수, 가장 센 힘, 크랭크 각, 점)}"""
    bod = nip_bodies()
    ts = [kin(2 * math.pi * k / n) for k in range(n)]
    where = lambda kd, t: {"phi": (t["phi"], O), "rod": (t["rod"], t["A"]), "pis": (0.0, t["B"]), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
    G, E = {}, {}
    for nm, (kd, g, _) in bod.items():
        g = g.buffer(grow).simplify(0.05)
        E[nm], G[nm] = _edge(g, step), []
        for t in (ts if kd != "fix" else ts[:1]):
            a, c = where(kd, t)
            h = affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c)
            shapely.prepare(h)
            G[nm].append(h)
        G[nm] = G[nm] * (n if kd == "fix" else 1)
    GA = {k: np.array(v) for k, v in G.items()}
    out = {}
    for a in bod:
        for b in bod:
            if bod[a][0] == bod[b][0]:                             # 함께 움직이는 한 덩어리는 틈이 안 변함
                continue
            P0, N0 = E[a]

            def world(k):
                an, c = where(bod[a][0], ts[k])
                rot = np.array([[math.cos(an), math.sin(an)], [-math.sin(an), math.cos(an)]])
                return P0 @ rot + np.array(c), N0 @ rot
            tip = min(bod[a][2], bod[b][2])
            obs = [o for o in bod if bod[o][2] >= tip]
            near = shapely.distance(GA[a], GA[b])
            if near.min() >= 12.0:
                continue
            # 2.5도마다 어림해, 그 사이(1.5도까지)에 두 부품이 움직이는 거리(축에서 200 까지)를 더해도 14 mm 안에 안 드는 점은 그 자세 둘레에서 뺌
            q = max(1, n // 144)
            slack = 14.0 + 2.0 * math.radians(1.5) * 200.0
            near_pt = [shapely.dwithin(shapely.points(world(k)[0]), G[b][k], slack) for k in range(0, n, q)]
            keep = np.any(near_pt, axis=0)
            P0, N0 = P0[keep], N0[keep]
            f12, Pa, Na = np.full((n, len(P0)), 50.0), [], []
            for k in range(n):
                p, nn = world(k)
                Pa.append(p)
                Na.append(nn)
                w_ = near_pt[round(k / q) % len(near_pt)][keep]
                if near[k] < 14.0 and w_.any():
                    f12[k, w_] = shapely.distance(shapely.points(p[w_] + nn[w_] * 6.0), G[b][k]) - 6.0
            P16 = np.array(Pa) + np.array(Na) * FING_D / 2
            free, block = {}, 48

            def way(j, m):
                """그 점에 지름 16 손가락이 걸리지 않고 놓일 수 있는 자세인가(자세 48개씩 묶어 셈)"""
                key = (j, m // block)
                if key not in free:
                    sl = slice(key[1] * block, (key[1] + 1) * block)
                    pt = shapely.points(P16[sl, j])
                    ok = shapely.distance(pt, GA[b][sl]) >= FING_D / 2
                    for o in obs:
                        if ok.any():
                            ok[ok] = shapely.distance(pt[ok], GA[o][sl][ok]) >= FING_D / 2 - 0.3
                    free[key] = ok
                return free[key][m % block]
            for dr in (1, -1):
                nx = np.roll(f12, -dr, axis=0)
                for k, j in zip(*np.where((f12 > 0) & (nx <= 0))):
                    c = Pa[k][j] + Na[k][j] * 6.0
                    qq = np.array(shapely.shortest_line(Point(*c), G[b][k]).coords[1])
                    u = (qq - c) / max(np.linalg.norm(qq - c), 1e-9)
                    if math.degrees(math.acos(max(-1.0, min(1.0, float(u @ Na[k][j]))))) > FING_TRAP or any(G[o][k].distance(Point(*c)) < 5.7 for o in obs if o not in (a, b)):
                        continue                                  # 벌어진 쐐기라 손가락이 밀려 나오거나, 다른 것에 먼저 닿음(그 짝에서 따로 잼, n158 과 같음)
                    got, kk = False, k                            # 거슬러 올라가며 틈이 열려 있던 동안 손가락이 들어갈 수 있었나
                    for _ in range(n):
                        if f12[kk, j] <= 0 or way(j, kk):
                            got = bool(f12[kk, j] > 0)
                            break
                        kk = (kk - dr) % n
                    if not got:
                        continue
                    v = HAND * CR * (2 * math.pi / n) / max(f12[k, j] - nx[k, j], 1e-9)
                    key = tuple(sorted((a, b)))
                    m, w, at, pt = out.get(key, (0, 0.0, 0, None))
                    out[key] = (m + 1, max(w, v), k * 360 // n if v > w else at, tuple(np.round(c, 1)) if v > w else pt)
    return out


# ═════════════════ 조립 길 ═════════════════
PHI_ASM = PHI_LO                                  # 판화 자세: 축·핀·피스톤이 한 직선, 피스톤이 맨 오른쪽


def mid_x(t):
    return t["B"][0]


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t = statics(), kin(PHI_ASM)
    mv, out = movers(t), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=1.0: max(most(up(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down(st["받침판"], cur, 30.0, 2.0)))
    cur.append(st["받침판"])
    for n_ in PEG_NAMES.values():
        out.append(("받침 꼬치", down(st[n_], cur, 40.0, 2.0)))
        cur.append(st[n_])
    out.append(("크랭크", down(mv["크랭크"], cur, 25.0)))
    cur.append(mv["크랭크"])
    out.append(("굴대 빗장을 왼쪽에서 옆으로", max(most(st["굴대 빗장"].translate((-x, 0.0, 0.0)), cur) for x in np.arange(0.0, 30.1, 0.5))))
    cur.append(st["굴대 빗장"])
    out.append(("굴대 꼬치", down(st["굴대 꼬치"], cur, 40.0, 2.0)))
    cur.append(st["굴대 꼬치"])
    x0 = RAIL_X[1] + PIS_Y[1] + 2.0                           # 피스톤이 레일 오른쪽 끝 바깥에 있을 때의 핀
    out.append(("피스톤을 레일 오른쪽 끝에서 왼쪽으로", max(most(piston_local().translate((x, GY, 0.0)), cur) for x in np.append(np.arange(x0, mid_x(t), -1.0), mid_x(t)))))
    cur.append(mv["피스톤"])
    for k in ("연결 막대", "마개 꼬치", "마개 고리", "손잡이 꼬치", "손잡이 고리"):
        out.append((k, down(mv[k], cur, 30.0)))
        cur.append(mv[k])
    return out


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


_KS, _BL, CUT_TXT = kin_stats(), backlash(), _cut_text()
LASH_MM = max(b for _, b, _ in _BL)                # 피스톤이 노는 폭(가장 클 때)
LASH_DEG = min(c for _, _, c in _BL)               # 손잡이가 헛도는 각(피스톤이 가장 빠른 자리)
def _model_stroke():
    """3D 모델(k175.ts)의 행정을 크랭크 반지름으로 나눈 값"""
    return (math.sqrt((M_L + M_R) ** 2 - M_E ** 2) - math.sqrt((M_L - M_R) ** 2 - M_E ** 2)) / M_R


SPAN = _KS["back"]                                 # 피스톤이 왼쪽으로 가는 동안(반시계로 돌릴 때) 크랭크가 도는 각

GUIDE = dict(
    principle="피스톤은 길을 따라 곧게 오가는 토막이에요. 크랭크는 축에서 비껴난 곳에 핀(짧은 기둥)이 박힌 판이에요. 연결 막대가 크랭크 핀과 피스톤을 이어요. "
              f"크랭크를 한 바퀴 돌리면 피스톤이 레일(피스톤이 미끄러지는 길)을 따라 {_KS['stroke']:.0f} mm 갔다가 제자리로 돌아와요. 거꾸로 피스톤을 한 번 밀었다 당기면 크랭크가 꼭 한 바퀴 돌아요. "
              "책의 기계는 증기가 피스톤을 밀어 크랭크를 돌렸어요. "
              "피스톤의 길은 크랭크 축과 나란히 비껴나 있어요. 그래서 갈 때와 올 때 크랭크가 도는 각이 조금 달라요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 넓은 고리 {PARTS[5]['count']}개는 다른 부품과 함께 뽑아 두어요.",
        f"받침판을 뒤판 앞에 대요. 굴대 통(크랭크가 끼워져 도는 굵은 기둥)이 왼쪽 아래에, 긴 레일이 오른쪽 위에 오게 해요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. "
        "꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. 굴대 통은 아직 비워 둬요.",
        f"크랭크를 굴대 통에 끼워요. 크랭크 앞의 둥근 턱에 터진 곳이 하나 있어요. 그곳이 왼쪽을 보게 돌려요. 굴대 빗장(문빗장처럼 가로질러 막는 막대)을 터진 곳으로 넣어 굴대 통 끝의 홈에 밀어 넣어요. 구멍이 가운데에 오면 {SK_O} mm 꼬치를 빗장과 굴대 통 속으로 넣어 {H_O} 구멍에 꽂아요. "
        "꼬치 앞 끝이 굴대 통 끝과 거의 나란해질 때까지 밀어요. 이제 빗장도 크랭크도 빠지지 않아요. 크랭크가 술술 도는지 돌려 봐요.",
        "피스톤을 레일 오른쪽 끝에 끼워요. 핀이 앞을 보고 왼쪽 아래에 오게 해요. 그대로 왼쪽으로 밀어서 레일이 피스톤 속에 다 들어가게 해요. 피스톤이 레일을 감싸고 있어서 앞으로는 빠지지 않아요. 오른쪽으로는 아직 빠질 수 있으니 조심해요.",
        "크랭크 핀이 축의 오른쪽에서 조금 위에 오게 크랭크를 돌려요. 연결 막대의 한쪽 구멍을 크랭크 핀에, 다른 쪽 구멍을 피스톤 핀에 끼워요. 피스톤을 조금씩 움직이면 구멍이 맞아요. 막대는 앞뒤와 양쪽이 똑같아서 아무렇게나 끼워도 돼요.",
        f"{SK_CAP} mm 꼬치를 피스톤 핀의 구멍에 끝까지 밀어 넣어요. 넓은 고리를 꼬치에 끼우고 핀 끝에 닿을 때까지 밀어요. 핀이 막대보다 조금 높아서 막대는 끼이지 않고 헐겁게 돌아요.",
        f"{SK_HAN} mm 꼬치를 크랭크 핀의 구멍에 끝까지 밀어 넣어요. 이 꼬치가 손잡이예요. 남은 넓은 고리를 끼우고 똑같이 핀 끝에 닿을 때까지 밀어요.",
        f"손잡이를 고리 바로 앞에서 두 손가락으로 쥐고 천천히 돌려요. 꼬치 끝만 밀면 크랭크가 기울어 뻑뻑해져요. 어느 쪽으로 돌려도 돼요. 크랭크가 한 바퀴 돌 때 피스톤이 오른쪽 끝과 왼쪽 끝에 한 번씩 가는지 봐요. "
        f"구멍마다 틈이 있어서 손잡이는 {LASH_DEG:.0f}도쯤 헛돌고 나서 피스톤을 움직여요. 도는 동안 막대와 크랭크, 막대와 피스톤 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["피스톤이 오른쪽 끝에 있을 때와 왼쪽 끝에 있을 때 크랭크 핀은 어디에 있나요? 그때 크랭크의 축과 두 핀은 어떤 모양으로 놓여 있나요?",
         "손잡이를 놓고 피스톤을 손으로 밀어 크랭크를 돌려 보세요. 어느 자리에서 안 돌아가나요? 진짜 엔진은 그 자리를 어떻게 넘어갈까요?"],
    simplify=[
        "책의 기계는 서 있고 피스톤이 위아래로 오가요. 여기서는 기계를 옆으로 눕혀서 피스톤이 왼쪽과 오른쪽으로 오가요. 뒤판이 옆으로 길어서 막대를 더 길게 만들 수 있기 때문이에요. 부품이 움직이는 순서는 똑같아요.",
        f"연결 막대를 길게 했어요. 모델(책의 기계를 본뜬 3D 설계)에서는 막대가 크랭크 반지름의 3.6배인데 여기서는 {ROD / CR:.2f}배예요. 모델대로 만들면 막대가 72도까지 기울어요. 그러면 피스톤을 길 쪽보다 옆으로 더 세게 밀어서 피스톤이 끼어요. "
        f"여기서는 {_KS['tilt'][1]:.0f}도까지만 기울어요.",
        f"크랭크 축에서 피스톤 길까지의 거리는 크랭크 반지름의 {E_X / CR:.1f}배예요. 3D 설계와 같아요.",
        f"크랭크 반지름은 {CR:.0f} mm예요. 이 사이트의 다른 번호보다 {SC / 50:.2f}배쯤 키운 거예요. 손잡이가 축에서 멀어져 돌리기 쉬워요. 피스톤이 오가는 거리는 반지름의 {_KS['stroke'] / CR:.2f}배예요. 3D 설계는 {_model_stroke():.2f}배예요. "
        f"갈 때와 올 때 크랭크가 도는 각은 {SPAN:.0f}도와 {360 - SPAN:.0f}도예요. 3D 설계는 218도와 142도여서 차이가 더 커요.",
        "책의 피스톤은 기둥에 뚫린 홈 속에서 움직여요. 여기서는 거꾸로 피스톤이 레일을 감싸고 미끄러져요. 레일과 막대가 같은 높이에 있어서 막대가 밀어도 피스톤이 비틀리지 않아요. 레일이 홈 구실을 해요.",
        "책의 크랭크는 가는 팔이에요. 여기서는 달걀 모양 판으로 넓혔어요. 뒤의 받침판에 넓게 기대서 손잡이를 밀어도 덜 기울어요. 가운데의 둥근 턱은 빗장을 가려서 손가락이 끼지 않게 해요. 손잡이도 책에는 없어요.",
        f"구멍마다 틈이 조금씩 있어요. 틈이 모여서 손잡이를 꽉 잡아도 피스톤은 많게는 {LASH_MM:.0f} mm쯤 놀아요.",
        "책의 글은 피스톤이 한쪽으로 한 번 갈 때마다 크랭크가 한 바퀴 돈다고 읽을 수도 있어요. 그러려면 막대 길이가 크랭크 반지름과 피스톤 길까지의 거리를 더한 것과 꼭 같아야 해요. "
        "또 막대가 피스톤 길과 직각이 되는 자리를 달리던 기세로 넘어가야 해요. 손으로 천천히 돌리면 그 자리에서 멈춰요. 그래서 3D 설계처럼 피스톤이 한 번 오갈 때 한 바퀴 돌게 했어요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "굴대와 핀과 피스톤에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "피스톤은 막대가 직접 밀고 당겨요. 무게에 맡기는 곳은 없어요. 레일이 거칠면 고운 사포로 문질러요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 5) for m in movers(kin(a * DEG)).values()] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def _walls():
    """부품마다 0.5 mm 높이마다 단면: (구멍 둘레 살의 최솟값, 2 mm 보다 얇은 곳의 넓이 최댓값 — 둥근 모서리의 부스러기 0.3 제곱 mm 아래는 셈하지 않음)"""
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, th, z = m.bounding_box()[5], 99.0, 0.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
                r = sl.difference(sl.buffer(-0.995, join_style=2, mitre_limit=10).buffer(0.996, join_style=2, mitre_limit=10))
                th = max([th] + [g.area for g in getattr(r, "geoms", [r]) if g.area > 0.3])
            z += 0.5
        out[p["file"]] = (w, th)
    return out


@lru_cache(None)
def solid_kin_error():
    """실제 부품 입체를 핀 높이에서 잘라, 핀과 구멍 벽 사이의 틈·레일 양옆 틈이 설계한 틈과 어긋나는 최댓값(mm). 12자세"""
    worst, st = 0.0, statics()["받침판"]
    for a in range(0, 360, 30):
        t = kin(a * DEG)
        d = movers(t)
        rod = K.D.man_slice(d["연결 막대"], ZL_)
        for m, c in ((d["크랭크"], t["A"]), (d["피스톤"], t["B"])):
            pin = K.D.man_slice(m, ZL_).intersection(circ(PIN_R + 0.1, c))
            full = Polygon(max(getattr(pin, "geoms", [pin]), key=lambda q: q.area).exterior).area
            worst = max(worst, abs(pin.distance(rod) - CLR), abs(full / (math.pi * PIN_R ** 2) - 1.0))
        worst = max(worst, abs(K.D.man_slice(st, 9.0).intersection(circ(TUBE_R + 0.1, O)).distance(K.D.man_slice(d["크랭크"], 9.0)) - CLR),
                    abs(K.D.man_slice(st, ZL_).distance(K.D.man_slice(d["피스톤"], ZL_)) - RG))
    return worst


def check():
    rows = []
    ks = _KS
    lo_x, hi_x, lo_y, hi_y = extent()
    holes = (H_O,) + H_ANCH
    ok = all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안", ok,
                      f"크랭크 축 {H_O}, 받침판 꼬치 {'·'.join(H_ANCH)}, 피스톤 길은 축보다 {E_X:g} mm 위(받침판 한 몸이라 구멍에 안 맞춰도 됨). 한 바퀴 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    err = solid_kin_error()
    line = max(abs((t["A"][0] - O[0]) * (t["B"][1] - O[1]) - (t["A"][1] - O[1]) * (t["B"][0] - O[0])) / math.dist(t["B"], O) for t in (kin(PHI_LO), kin(PHI_HI)))
    ok = ks["turns"] == 2 and abs(ks["num"] - ks["stroke"]) < 0.01 and line < 1e-6 and err < 0.03 and max(piston_solve((90.0,), 0.0, 1, None, GRAB["피스톤 핀"], "drive")[0]) > 0
    rows.append(K.row("원본과 같은 움직임: 피스톤이 한 번 오갈 때 크랭크가 꼭 한 바퀴, 두 끝에서 축·핀·피스톤이 한 직선", ok,
                      f"크랭크 1바퀴에 피스톤이 되돌아서는 곳 {ks['turns']}(왼쪽 끝, 오른쪽 끝), 행정 {ks['stroke']:.2f} mm(반지름의 {ks['stroke'] / CR:.3f}배, 설계표 모델은 {_model_stroke():.3f}배). 두 끝(크랭크 {PHI_LO / DEG:.1f}도·{PHI_HI / DEG:.1f}도)에서 한 직선과 어긋남 {line:.6f} mm. "
                      f"막대 기울기 {ks['tilt'][0]:.1f}~{ks['tilt'][1]:.1f}도, 왼쪽으로 가는 동안 {ks['back']:.1f}도·오른쪽으로 가는 동안 {360 - ks['back']:.1f}도. 실제 부품 입체를 잘라 핀 둘·굴대·레일의 틈을 잰 어긋남 최대 {err:.3f} mm(12자세)"))
    v1, w1, n1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(한 바퀴)", v1 <= TOL_V, f"{n1}자세(5도마다) 모든 부품·꼬치·고리·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    dl = deltas()
    hv, hw, hs = play_hits()
    rows.append(K.row("놀음: 두 부품이 저마다 가장 나쁜 쪽으로 움직이고 기울어도 이웃과 맞닿지 않음", hv <= TOL_V,
                      "움직일 수 있는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15) + f". 두 부품 몫을 더해 입체를 옆 여덟 방향·앞뒤로 옮긴 겹침 최대 {hv:.4f} {hw}. 6 mm 안에 드는 쌍: "
                      + ", ".join(f"{a}~{b}" for a, b in hs)))
    g_, w_, a_ = tilt_gaps()
    rows.append(K.row("크랭크와 손잡이를 실제로 기울여도 이웃에 안 닿음(여덟 방향, 20도마다)", g_ >= 0.3 and collar_rod_gap() >= 0.3, f"{crank_tilt() / DEG:.2f}도 기울 때 {w_} {g_:.2f} mm(크랭크 {a_}도). 빗장을 가리는 둥근 턱이 기울어 막대 쪽으로 들려도 막대와 {collar_rod_gap():.2f} mm 떨어짐"))
    pv, pw, pb, pm = play_solid()
    pd = max(abs(m - c) for _, m, c in pm)
    rows.append(K.row("헛도는 양을 입체로 재고 학생 글에 적음", f"{LASH_DEG:.0f}도" in GUIDE["steps"][7] and f"{LASH_MM:.0f} mm" in GUIDE["simplify"][6] and pv <= TOL_V and pb > TOL_V and pd < 0.15,
                      f"굴대·핀 둘(틈 한쪽 {CLR:g} mm)과 레일(한쪽 {RG:g} mm)을 모두 나쁜 쪽으로 옮긴 자세: 손잡이를 붙잡으면 피스톤이 {min(b for _, b, _ in _BL):.1f}~{LASH_MM:.1f} mm 놀고, 피스톤을 붙잡으면 손잡이가 가장 적은 자리에서 {LASH_DEG:.1f}도 헛돎(되돌아서는 두 자리 둘레는 더 큼). "
                      f"틈의 0.95배를 쓴 실제 입체에서 피스톤을 막대에 닿을 때까지 더 밀어 잰 폭 {min(m for _, m, _ in pm):.2f}~{max(m for _, m, _ in pm):.2f} mm(셈과 어긋남 {pd:.2f}), 그때 겹침 {pv:.4f} {pw}. 1.3배에서는 네 마디가 모두 {pb:.2f} 세제곱 mm 넘게 파고듦"))
    ho = hold_all()
    ring_n = HAND * (ROD + EYE_R) / ROD
    ends = [(q["B"][0] + sg * LASH_MM / 2 - PIS_Y[1], q["B"][0] + sg * LASH_MM / 2 - PIS_Y[0]) for q, sg in ((kin(PHI_HI), -1), (kin(PHI_LO), 1))]
    on = min(min(b, RAIL_X[1]) - max(a, RAIL_X[0]) for a, b in ends) / (PIS_Y[1] - PIS_Y[0])          # 두 끝에서 레일에 얹힌 몫
    rows.append(K.row("앞으로 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 조금씩 옮겨 봄)", all(z < 1.5 and v > 0.3 for z, v in ho.values()) and ring_n <= PEG_PULL / 1.1 and on >= 0.98,
                      "; ".join(f"{k} {z:.2f} mm 가면 처음 닿고, 더 가면 {v:.1f} 세제곱 mm 넘게 걸림" for k, (z, v) in ho.items())
                      + f". 피스톤은 레일 틈을 옆으로 다 쓴 두 쪽도 봄. 막대에 이어져 있어서 레일 끝으로도 안 빠짐(놀음까지 더한 두 끝에서 피스톤 길이의 {100 * on:.0f}퍼센트가 레일 위). 막대 끝을 10 뉴턴으로 앞으로 당길 때 넓은 고리 하나가 받는 힘 {ring_n:.1f} 뉴턴(한계 {PEG_PULL / 1.1:.1f}). 크랭크를 가장 나쁘게 기울일 때 빗장이 받는 힘 {bar_stress()[2]:.0f} 뉴턴"))
    lk, (ltip, _), l77 = locks()
    lo_p = 0.0
    for q in np.arange(LOCK_NEED, 1.5, 0.01):                  # 피스톤만 따로: 잠기기 시작하는 마찰
        if min(piston_solve(KEY1[::4] + (180.0, 270.0), float(q), dr, None, at, "drive")[0].min() for dr in (1, -1) for at in GRAB.values()) <= 0:
            break
        lo_p = float(q)
    rows.append(K.row(f"어느 자리에서도 안 끼임: 손잡이의 고리 바로 앞을 한 손가락으로 옆으로만 밀 때 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", min(v for v, _ in lk.values()) >= LOCK_NEED and not l77 and "고리 바로 앞" in GUIDE["steps"][7],
                      "모든 접촉에 같은 마찰, 두 방향, 짐은 피스톤의 세 자리에, 피스톤이 레일에 닿을 수 있는 모든 방법(다섯 점 묶음 " + f"{len(contacts()[2])}가지: 한쪽만 닿기, 비스듬히 걸리기, 앞뒤로 젖혀지기 포함): "
                      + ", ".join(f"{k} {v:.3f}" for k, (v, _) in lk.items()) + f". 피스톤만 보면 {lo_p:.2f}. {LOCK_NEED:g} 에서 1도마다 잠긴 자리 {len(l77)}곳. 꼬치 끝만 밀 때는 {ltip:.3f} 로 {LOCK_NEED:g} 에 못 미쳐서 학생 글에 고리 바로 앞을 두 손가락으로 쥐라고 적음"))
    e0 = 0.0
    for dr in (1, -1):
        v, F, *_ = piston_solve(KEY1, 0.0, dr, None, GRAB["피스톤 핀"], "drive")
        X, _ = hand_force(KEY1, 0.0, dr, F, Z_NEAR)
        e0 = max(e0, float(np.abs(X * CR - v * np.abs(frame(KEY1)["vy"])).max()))
    need = {mu: drive_need(mu, 1.0) for mu in (0.2, 0.3, 0.5)}
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감", HAND / need[0.5] >= 1.5 and e0 < 1e-3,
                      "피스톤에 1 뉴턴 짐(부품 무게보다 큼)을 걸 때 드는 손 힘(가장 나쁜 자리): " + ", ".join(f"마찰 {mu:g} 에서 {v:.2f}" for mu, v in need.items()) + f" 뉴턴. 마찰 0 일 때 풀이가 일의 양과 어긋나는 값 {e0:.6f} 뉴턴밀리미터"))
    fl, fg, fa = fast_load()
    ff = {mu: drive_need(mu, fl) for mu in (0.3, 0.5, LOCK_NEED)}
    rows.append(K.row("1초에 두 바퀴로 돌려도, 손가락 하나가 옆으로만 밀어도 돌아감(마찰 0.3·0.5, 여유 1.1배 이상)", all(HAND / ff[mu] >= 1.1 for mu in (0.3, 0.5)) and fl < 1.0,
                      f"움직이는 부품 무게 {fg:.0f} 그램과 빨라짐 {fa:.1f} 미터 매 초 매 초를 모두 피스톤에 얹은 짐 {fl:.2f} 뉴턴, 드는 손 힘 " + ", ".join(f"마찰 {mu:g} 에서 {v:.2f}" for mu, v in ff.items())
                      + f" 뉴턴. 마찰 {LOCK_NEED:g} 에서는 잠기지는 않지만 한 손가락 10 뉴턴으로는 모자라서 두 손가락으로 쥐게 함. 무게에 맡겨 움직이는 부품은 없음(원본도 막대로 이어져 같음)"))
    st, (pk, pa) = stress_rows(), peaks()
    pc = buckle()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(a <= b for _, a, b in st) and pc >= 3 * pk["F"],
                      f"경우: 손잡이를 10 뉴턴으로 돌리는데 피스톤을 {HOLD:g} 뉴턴까지 붙잡음 / 피스톤을 10 뉴턴으로 위·옆·앞뒤 열 방향으로 미는데 크랭크를 단단히 붙잡음. 되돌아서는 두 자리 둘레는 0.1도마다. 힘 최대: 막대 {pk['F']:.0f}({pa['F']}), 레일을 누르는 한 점 {pk['one']:.0f} 뉴턴. "
                      + "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in st) + f"; 연결 막대가 휘어지기 시작하는 힘 {pc:.0f} 뉴턴"))
    ap_ = anchor_pull()
    rows.append(K.row(f"꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      "받침판 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향·24자세, 손잡이 높이 {Z_HAND:.1f} mm, 피스톤을 붙잡는 힘 {HOLD:g} 뉴턴"))
    fd, fw, ftip = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR >= 18 and PIN_TOP - HB0 >= 8 and ftip <= TIP and fd >= FING_NEED,
                      f"축에서 {CR:.1f}, 물림 {PIN_TOP - HB0:.1f}, 꼬치 끝 {ftip:.1f}, 한 바퀴(5도마다) 가장 가까운 것 {fw} {fd:.1f} mm"))
    with ThreadPoolExecutor(3) as ex:
        pns = dict(zip((0.0, 0.3, -0.3), ex.map(lambda g: pinch(720, 0.5, g), (0.0, 0.3, -0.3))))
    rows.append(K.row(f"손가락 끼임(n130 기준, 점마다): 손가락(지름 16)이 들어갔다가 틈이 12 mm 로 닫힐 때 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 0.3 mm 크거나 작게 나와도", all(v[1] <= PINCH_LIM for pn in pns.values() for v in pn.values()),
                      "부품·받침판·레일·꼬치·바닥판 윤곽의 0.5 mm 마다, 0.5도마다, 두 방향. 닫히는 쌍: " + " / ".join({0.0: "제 크기", 0.3: "0.3 mm 크게", -0.3: "0.3 mm 작게"}[g] + " " + ("; ".join(f"{a}~{b} {n}자리 가장 센 힘 {v:.0f}(크랭크 {at}도)" for (a, b), (n, v, at, _) in sorted(pn.items(), key=lambda q: -q[1][1])) or "없음") for g, pn in pns.items())))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", all(a >= K.MIN_WALL and b == 0.0 for a, b in wl.values()),
                      ", ".join(f"{p['label'].split('(')[0]} " + (f"구멍 둘레 {wl[p['file']][0]:.2f}, " if wl[p['file']][0] < 90 else "") + f"얇은 곳 {wl[p['file']][1]:.1f} 제곱 mm" for p in PARTS)))
    tips = dict(손잡이=(HB0 + SK_HAN, WR0 + WR_T), 마개=(EB0 + SK_CAP, WR0 + WR_T), 굴대=(SK_BACK + SK_O, CAP0 + CAP_T))
    nsk = len([k for k in all_solids(kin(0.0)) if "꼬치" in k])
    ok = all(a <= TIP and a - b >= 1.0 for a, b in tips.values()) and nsk == sum(q["count"] for q in SKEWERS) and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 고리와 빗장 앞으로 1 mm 넘게 나옴, 수가 표와 같음", ok,
                      f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 끝 {a:.1f}(고리·빗장 앞으로 {a - b:.1f})" for k, (a, b) in tips.items()) + ". 공용 멈춤 고리는 쓰지 않음(넓은 고리를 뽑음)"))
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
    tab = {}
    for q in SKEWERS:
        tab[q["len"]] = tab.get(q["len"], 0) + q["count"]
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in GUIDE["steps"][1] and cut == sorted(tab.items()) and sorted(used) == sorted(q["len"] for q in SKEWERS) \
        and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] + GUIDE["steps"][2] for h in holes)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양"""
    return K.D.man_project(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def horn_fronts():
    """앞에서 본 굴대 통 끝의 두 뿔"""
    y = SLOT_HW - (HEAD_TOP - SLOT1) / math.tan(CONE * DEG)
    return [circ(TUBE_R, O).intersection(box(O[0] - 20, O[1] + a, O[0] + 20, O[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


def collar_front(t):
    """앞에서 본 크랭크의 둥근 턱(터진 곳이 하나)"""
    return affinity.translate(affinity.rotate(collar_plan(), t["phi"], origin=(0, 0), use_radians=True), *t["O"])


def rail_front():
    return box(RAIL_X[0], GY + XL, RAIL_X[1], GY + XR)


SKC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"받침판": ("#fde3c4", "#b45309"), "크랭크": ("#fbbf24", "#92400e"), "피스톤": ("#86efac", "#166534"), "연결 막대": ("#93c5fd", "#1e40af"), "굴대 빗장": RGC, "손잡이 고리": ("#fca5a5", "#991b1b"), "마개 고리": ("#fca5a5", "#991b1b")}


def _paint(f, d, proj, op=0.95):
    for k in ("받침판",) + tuple(PEG_NAMES.values()) + ("크랭크", "굴대 빗장", "굴대 꼬치", "피스톤", "연결 막대", "손잡이 고리", "마개 고리", "손잡이 꼬치", "마개 꼬치"):
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, op)
        if proj is not front_proj:
            continue
        if k == "받침판":
            f.path(rail_front(), "#fdba74", "#b45309", 0.9, op)
        if k == "크랭크":
            f.path(collar_front(kin(PHI_ASM)), "#f59e0b", "#92400e", 0.9, op)
        if k == "굴대 빗장":                                      # 굴대 통 끝의 두 뿔이 빗장 옆을 앞에서 덮음
            for g in horn_fronts():
                f.path(g, "#fdba74", "#b45309", 0.9, op)


def draw_assembly():
    f = K.Fig(1240, 700)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 피스톤이 오른쪽 끝에 온 모습(축과 두 핀이 한 직선). 점선 = 왼쪽 끝에 갔을 때", "s", "start", px=True)
    f.at(420, 600, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t, t2 = kin(PHI_ASM), kin(PHI_HI)
    d, d2 = all_solids(t), movers(t2)
    _paint(f, d, front_proj)
    for k in ("피스톤", "연결 막대"):
        f.path(front_proj(d2[k]), "none", COL[k][1], 0.9, 0.9, dash="4 3")
    f.path(circ(CR, O), "none", "#92400e", 0.8, 0.9, dash="2 3")
    for h in H_ANCH:                                          # 연결 막대 뒤에 가린 꼬치는 이름만 줄로 이음
        x, y = K.hole(h)
        if front_proj(d["연결 막대"]).buffer(3.0).contains(Point(x, y)):
            f.label(x, y, x + 14, y - 23, f"막대 뒤의 받침 꼬치({h})", "start")
        else:
            f.skewer_end(x, y, h, dy=-6.8)
    A, B = t["A"], t["B"]
    f.label(A[0], A[1] - 1, -36, 56, "손잡이 꼬치(크랭크 핀 속)", "start")
    f.label((A[0] + B[0]) / 2 + 12, (A[1] + B[1]) / 2 + 3, 10, 76, "연결 막대", "start")
    f.label(B[0] + 1, B[1] - 2, 48, 92, "마개 꼬치와 넓은 고리", "start")
    f.label(O[0] - 14, O[1] - 16, -110, 20, "크랭크", "start")
    f.label(O[0] - 4, O[1] - 2, -78, 20, f"굴대 빗장과 꼬치({H_O})", "start")
    f.label(B[0] + 30, GY + XR + 2, 48, 163, "피스톤(레일을 감싼 토막)", "start")
    f.label(-24, GY + XR - 3, -108, 163, "레일(받침판 한 몸)", "start")
    f.label(-60, 108, -108, 128, "받침판", "start")
    f.arc_arrow(O[0], O[1], CR + 13, 150, 220)
    f.text(-112, 96, "돌려요", "s", "start")
    f.line(_KS["xlo"], 44, _KS["xhi"], 44, "dim", True, True)
    f.text((_KS["xlo"] + _KS["xhi"]) / 2, 38, f"피스톤 핀이 오가는 거리 {_KS['stroke']:.0f} mm", "s", "middle")
    f.text(860, 72, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(900, 600, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, side_proj, 0.85)
    f.label(50, A[1], 60, 62, "손잡이", "start")
    f.label(20, 100, 42, 106, "연결 막대", "start")
    f.label(30, GY + XR - 2, 42, 150, "피스톤", "start")
    f.label(9, O[1] - 16, 32, 40, "크랭크", "start")
    K.notes(f, 632, [f"● 손잡이를 한 바퀴 돌리면 피스톤이 레일을 따라 {_KS['stroke']:.0f} mm 갔다가 돌아와요. 피스톤이 한 번 오가면 크랭크는 꼭 한 바퀴예요.",
                     "● 뒤에서 앞으로: 받침판, 크랭크, 굴대 빗장, 연결 막대, 넓은 고리, 손잡이. 피스톤은 레일을 앞에서 감싸요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 860)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.2

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 3.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 280, 220, "받침판", [f"굴대 통 지름 {2 * TUBE_R:g}(끝에 빗장 홈), 레일 머리 폭 {XR - XL:g}", "꼬치 구멍 넷"])
    put(crank_make(), 700, 180, "크랭크", [f"핀은 축에서 {CR:g}, 핀 지름 {2 * PIN_R:g}", "가운데 둥근 턱이 빗장을 둘러싸요"])
    put(bar_make(), 980, 180, "굴대 빗장", [f"길이 {2 * CAP_R:.1f}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}"])
    put(rod_make(), 280, 520, "연결 막대", [f"구멍 사이 {ROD:.1f}, 폭 {ROD_W:g}, 두께 {Z_L[1] - Z_L[0]:g}. 양쪽이 같은 모양"])
    put(piston_make(), 720, 500, "피스톤", [f"길이 {PIS_Y[1] - PIS_Y[0]:g}, 높이 {PIS_TOP - W0:.0f}, 핀 지름 {2 * PIN_R:g}", "밑에 레일을 감싸는 홈"])
    put(wring_make(), 980, 500, "넓은 고리(2개)", [f"지름 {2 * WR_R:g}, 두께 {WR_T:g}"])
    # 레일과 피스톤의 단면
    g.at(560, 795, 3.4)
    for q, c in ((RAIL_P, COL["받침판"]), (PIS_P, COL["피스톤"])):
        g.path(affinity.translate(q, -(XL + XR) / 2, -Z_BASE), *c, 0.9, 0.95)
    g.text(620, 760, "피스톤(초록)이 레일(주황)을 감싼 모습을 옆에서 자른 그림.", "s", "start", px=True)
    g.text(620, 777, f"틈은 한쪽 {RG:g} mm. 아래쪽 갈고리가 레일 머리 밑에 걸려서 앞으로 안 빠져요.", "s", "start", px=True)
    K.notes(g, 822, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}. 멈춤 고리(공용)는 쓰지 않아요.   뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    t = kin(PHI_ASM)
    d = {k: front_proj(m) for k, m in all_solids(t).items()}
    pegs, sks = list(H_ANCH), list(H_ANCH) + [H_O]
    T = GUIDE["steps"]
    pin = lambda c: circ(PIN_R, c)   # noqa: E731
    o2 = [d["받침판"], rail_front()]
    o3 = o2 + [d["크랭크"], collar_front(t), pin(t["A"]), d["굴대 빗장"]] + horn_fronts()
    o4 = o3 + [d["피스톤"], pin(t["B"])]
    o5 = o4 + [d["연결 막대"], pin(t["A"]), pin(t["B"])]
    o6 = o5 + [d["마개 고리"], d["마개 꼬치"]]
    o7 = o6 + [d["손잡이 고리"], d["손잡이 꼬치"]]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o2 + [circ(TUBE_R, O)], sk=pegs),
        dict(cap=T[2], new=[d["크랭크"], collar_front(t), pin(t["A"]), d["굴대 빗장"]] + horn_fronts(), old=o2, sk=[H_O], sk_old=pegs, arrows=[(O[0] - 32, O[1], O[0] - 13, O[1])],
             stack=[("뒤판", 6.0, "board"), ("받침판", Z_BASE, "old"), ("틈", W0 - Z_BASE, "gap"), ("크랭크", TUBE_TOP - W0, "new"), ("틈", CAP0 - TUBE_TOP, "gap"), ("빗장", CAP_T, "new")],
             stack_title="굴대 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[3], new=[d["피스톤"], pin(t["B"])], old=o3, sk_old=sks, arrows=[(46, GY + 3, 16, GY + 3)]),
        dict(cap=T[4], new=[d["연결 막대"]], old=o4, sk_old=sks),
        dict(cap=T[5], new=[d["마개 고리"], d["마개 꼬치"]], old=o5, sk_old=sks,
             stack=[("피스톤 핀", PIN_TOP - EB0, "old"), ("고리", WR_T, "ring"), ("", EB0 + SK_CAP - WR0 - WR_T, "gap")], stack_title="마개 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[6], new=[d["손잡이 고리"], d["손잡이 꼬치"]], old=o6, sk_old=sks,
             stack=[("크랭크 핀", PIN_TOP - HB0, "old"), ("고리", WR_T, "ring"), ("손잡이", HB0 + SK_HAN - WR0 - WR_T, "gap")], stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[7], old=o7, sk_old=sks, spin=[(O[0], O[1], CR + 12, 100, 200)], arrows=[(20, 100, 66, 100), (66, 94, 20, 94)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=340,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(kin(PHI_ASM)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"175-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=20, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_AN, h, st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2], add=[pr("crank", mv["크랭크"]), pr("bar", st["굴대 빗장"]), sk(SK_O, H_O, st["굴대 꼬치"])]),
        dict(text=T[3], add=[pr("piston", mv["피스톤"])]),
        dict(text=T[4], add=[pr("rod", mv["연결 막대"])]),
        dict(text=T[5], add=[sk(SK_CAP, "마개", mv["마개 꼬치"]), pr("ring", mv["마개 고리"])]),
        dict(text=T[6], add=[sk(SK_HAN, "손잡이", mv["손잡이 꼬치"]), pr("ring", mv["손잡이 고리"])]),
        dict(text=T[7], add=[]),
    ])
