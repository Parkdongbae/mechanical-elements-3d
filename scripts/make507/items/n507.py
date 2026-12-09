# 507 아주 느린 회전의 기어열 — 팔(입력)이 F·G 를 싣고 돌면, 같은 축 위의 E(+D)와 H(+A)는 61×41 = 2501 과 49×51 = 2499 의
# 작은 차이 때문에 팔의 1/2500 만큼만 서로 반대로 돌고, A·D 를 위아래에서 무는 C 는 다시 그 1/10 로 돈다(팔 25,000 바퀴에 C 한 바퀴).
# 설계표: docs/mm507-sheets/507.md (A 10, C 100, D 10, E 61, F 49, G 41, H 51 → 25,000). 화면 모델: src/mm507/models/m507.ts.
# 여기서는 A·D 를 상자 12이 기어(모듈 1)로, C 를 120이 크라운 기어(면에 이가 선 기어)로 바꿔 C : A = 10 : 1 을 그대로 지켰다 → 비 25,000 그대로.
# E·F 와 G·H 는 원문 잇수 그대로, 두 짝의 축 거리를 64 mm(구멍 8칸)로 같게 하려고 모듈만 다르다(128/110, 128/92).
# 크라운 기어의 이는 12이 피니언을 비율대로 굴리며 지나간 자리를 층마다 깎아 쌓은 모양(414 와 같은 방법).
#
# 틀 구멍(Studio 부품 자료 39790): 눕힌 11×15 틀은 네 변 홀수 번만 위아래로 뚫린 구멍, 짝수 번은 옆 구멍이다.
# 그래서 219 처럼 틀을 앞으로 한 칸(8 mm) 옮겨 놓아(틀 y −48 ~ 32) 15칸 빔 두 끝을 왼변·오른변 7번에 꽂는다(움직이는 부품 자리는 그대로).
# C 받침 다리는 틀 앞 긴 변(y −48)과 뒤 긴 변(y 32)에 얹고, 다리 핀은 긴 변 11·13번(x 24·40)에 꽂는다(받침이 뒤로 16 mm 두꺼워짐, C 축 6칸).
# 윗받침 발의 버팀(세모)이 D(12이)의 이끝에 닿아 버팀을 줄였다(3D 겹침 검사에서 찾음).
import math
from fractions import Fraction
from functools import lru_cache

import manifold3d as mf
import shapely

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 507
NAME = "아주 느린 회전의 기어열"

# ── 잇수 ──
BOOK = dict(A=10, C=100, D=10, E=61, F=49, G=41, H=51)
ZA = ZD = 12                     # 상자 12이 기어(모듈 1)
ZC = 120                         # 크라운 기어(C : A = 10 : 1 을 지킴)
ZE, ZF, ZG, ZH = 61, 49, 41, 51
AD = 8 * STUD                    # 팔의 두 축 사이 64 mm(구멍 8칸)
M1 = 2 * AD / (ZE + ZF)          # E·F 모듈 1.1636
M2 = 2 * AD / (ZG + ZH)          # G·H 모듈 1.3913
BL = 0.10                        # 이 두께에서 뺀 틈(한쪽)
HB, BUSH, BUSH_R = 4.0, 8.0, 3.6

# ── 크라운 기어 C(뽑는 자세: 뒷면이 바닥, 이가 위. 쓸 때는 이가 주축(−x) 쪽) ──
RB = ZA / 2                      # 피니언 피치 반지름 6
RPC = ZC / 2                     # 크라운 피치 반지름 60
CW = 6.8                         # 이 띠 폭
R_IN, R_OUT = RPC - CW / 2, RPC + CW / 2      # 56.6 ~ 63.4
X_BACK = 11.3                    # 크라운 뒷면(주축에서 +x 로)
U_PITCH = X_BACK - RB            # 5.3 (뒷면에서 잰 높이)
U_ROOT, U_TIP = U_PITCH - 1.25, U_PITCH + 1.0  # 4.05 / 6.3
UA = X_BACK                      # 피니언 축 높이(크라운 뒷면에서) = 주축
NLAY = 12
DZ = (U_TIP - U_ROOT) / NLAY     # 0.1875 mm 층
CLR = 0.15                       # 피니언을 이만큼 키워 깎음
HUB_R = 7.5
OVH = 0.9 * DZ                   # 한 층이 아래층보다 나갈 수 있는 폭(45° 보다 조금 가파르지 않게)

# ── 높이(틀 바닥 = 0, 위가 +z) ──
Z_BEAM = (T, 2 * T)              # 가로 15칸 빔
Z_D = (2 * T + HB, 2 * T + HB + T)            # D(상자 12이)
ZCC = (Z_D[0] + Z_D[1]) / 2 + RPC            # C 의 축 높이 83.5
Z_A = (ZCC + RPC - T / 2, ZCC + RPC + T / 2)  # A 139.6 ~ 147.4
CONE = 2.4
Z_H = (Z_A[1] + CONE, Z_A[1] + CONE + T)      # H 149.8 ~ 157.6
Z_E = (Z_H[1] + HB, Z_H[1] + HB + T)          # E 161.6 ~ 169.4
Z_ARM = (Z_E[1] + HB, Z_E[1] + HB + 2 * T)    # 팔(11칸 빔 두 겹)
DLEV = 0.4                       # F·G 를 E·H 층에서 비킨 높이(사이 원뿔이 E·H 면에 닿지 않게)
Z_G = (Z_H[0] + DLEV, Z_H[1] + DLEV)
Z_F = (Z_E[0] - DLEV, Z_E[1] - DLEV)
SP_R0, SP_R1 = 26.6, 29.8        # F·G 사이 원뿔(아래 · 위 반지름)
MAIN_AX = (1.0, 1.0 + 24 * STUD)              # 12칸 축 두 개(이음으로)
JOIN = (1.0 + 12 * STUD - STUD, 1.0 + 12 * STUD + STUD)
PL_AX = (Z_G[0] - HB, Z_G[0] - HB + 6 * STUD)  # 6칸 축

# ── 받침 ──
ARCH_PIN_X = (24.0, 40.0)        # C 받침 다리 핀: 틀 긴 변 11·13번(위아래로 뚫린 구멍)
ARCH_X = (X_BACK + 0.1, ARCH_PIN_X[1] + P.PIN_D / 2 + 2.05)   # C 받침(문 모양) 앞뒤 11.4 ~ 44.6
LEG_Y = (-6 * STUD, 4 * STUD)    # C 받침 다리 = 틀 앞 긴 변(y −48)·뒤 긴 변(y 32) — 틀을 앞으로 한 칸 옮겨서 앞뒤가 다름
ARCH_TOP = ZCC + 46.0
POST_PIN_X = (-24.0, -16.0)      # 위 받침 기둥 발(가로 빔 구멍)
POST_Z = (108.0, 116.0)          # 주축 윗받침 높이
POST_T = 5.0                     # 기둥 반두께(y)
C_AXLE = (X_BACK - U_TIP, X_BACK - U_TIP + 6 * STUD)   # 6칸 축 5 ~ 53(받침이 두꺼워져 4칸 → 6칸)


def pol(r, deg):
    return (r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)))


def gear(z, m, bl=BL):
    return CM.involute_gear(z, m, s=math.pi * m / 2 - bl)


def rp_ra_rf(z, m):
    return m * z / 2, m * z / 2 + m, m * z / 2 - 1.25 * m


# ═════════════════ 크라운 기어 C ═════════════════
@lru_cache(None)
def pin_uv(clr=0.0):
    g = CM.pinion(ZA)
    return g.buffer(clr, 16) if clr else g


def foot(us, phi, clr=0.0, ext=0.0, dpin=0.0):
    """크라운이 φ(도) 돌았을 때, 높이 us(뒷면에서)에서 위 피니언(A)이 차지하는 자리를 크라운 로컬로.
    피니언 축 = +p 방향(q 0, 높이 UA), 피니언 각 = 10·φ (+ dpin)"""
    g = rot(pin_uv(clr), ZC / ZA * phi + dpin, 0, 0)
    v = us - UA
    seg = g.intersection(LineString([(-12, v), (12, v)]))
    if seg.is_empty:
        return Polygon()
    segs = list(seg.geoms) if hasattr(seg, "geoms") else [seg]
    p0, p1 = RPC - T / 2 - ext, RPC + T / 2 + ext
    rects = []
    for s in segs:
        qs = [c[0] for c in s.coords]
        if max(qs) - min(qs) > 1e-6:
            rects.append(box(p0, min(qs), p1, max(qs)))
    if not rects:
        return Polygon()
    return rot(unary_union(rects), -phi, 0, 0)


def ulevels():
    return [round(U_ROOT + DZ * (i + 0.5), 5) for i in range(NLAY)]


@lru_cache(None)
def annulus(i=0):
    """이 띠(층마다 반지름을 아주 조금 달리해 층끼리 옆면이 딱 겹치지 않게)"""
    ring = Point(0, 0).buffer(R_OUT - 0.05 - 0.02 * i, 360).difference(Point(0, 0).buffer(R_IN + 0.02 * i, 360))
    return rot(ring, 0.137 * i, 0, 0)


@lru_cache(None)
def crown_cut(us):
    """한 층에서 이 사이 골(피니언이 지나간 자리): 가운데 한 칸을 구해 120 번 돌려 붙임"""
    phis = np.arange(-9.0, 9.0001, 0.1)
    cut = unary_union([foot(us, ph, CLR, 0.3) for ph in phis])
    wedge = Polygon([(0, 0), pol(80, -1.65), pol(80, 1.65)])
    one = cut.intersection(wedge)
    pitch = 360.0 / ZC
    return unary_union([rot(one, pitch * k, 0, 0) for k in range(ZC)])


@lru_cache(None)
def crown_slice(us):
    g = annulus(ulevels().index(us)).difference(crown_cut(round(us + DZ / 2, 5)))   # 층 윗면 높이로 깎음(피니언 단면은 위로 갈수록 넓어 이쪽이 안전)
    g = g.buffer(-0.02, 8).buffer(0.02, 8).simplify(0.005)
    ul = ulevels()
    i = ul.index(us)
    if i > 0:   # 아래층보다 OVH 이상 나가지 않게(지지대 없이 뽑힘)
        g = shapely.intersection(shapely.make_valid(g), crown_slice(ul[i - 1]).buffer(OVH, 4), grid_size=0.005)
    g = unary_union([q for q in polys(g.buffer(0)) if q.area > 0.05])
    return shapely.make_valid(shapely.set_precision(g, 0.005))


@lru_cache(None)
def crown_base():
    return Point(0, 0).buffer(R_OUT, 360).difference(P.cross_hole())


def crown_make():
    lst = [(crown_base(), 0, U_ROOT)]
    for us in ulevels():
        lst.append((crown_slice(us), us - DZ / 2 - 0.02, us + DZ / 2))
    lst.append((Point(0, 0).buffer(HUB_R, 64).difference(P.cross_hole()), U_ROOT - 0.02, U_TIP))
    return CM.layers(lst).simplify(0.002)


# ═════════════════ 평기어 ═════════════════
@lru_cache(None)
def plan(name):
    z, m = dict(E=(ZE, M1), F=(ZF, M1), G=(ZG, M2), H=(ZH, M2))[name]
    return gear(z, m)


def gear_E_make():
    return CM.layers([(plan("E").difference(P.cross_hole()), 0, T)])


def ah_make():
    """H(바닥) + 45° 원뿔(0.2 mm 층마다 0.2 mm 씩 넓어짐) + A(위). 쓸 때는 뒤집어 A 가 아래(C 쪽)"""
    bore = P.round_hole()
    lst = [(plan("H").difference(bore), 0, T)]
    n = int(round(CONE / 0.2))
    for i in range(n):
        r = 4.6 + (7.1 - 4.6) * (i + 1) / n
        lst.append((Point(0, 0).buffer(r, 96).difference(bore), T + 0.2 * i - 0.01, T + 0.2 * (i + 1)))
    lst.append((gear(ZA, 1.0).difference(bore), T + CONE - 0.01, 2 * T + CONE))
    return CM.layers(lst).simplify(0.002)


def fg_make():
    """G(바닥) + 45° 원뿔(높이 3.2) + F(위), 십자 구멍"""
    sp = Z_F[0] - Z_G[1]
    g = CM.prism(plan("G"), 0, T)
    cone = mf.Manifold.cylinder(sp + 0.02, SP_R0, SP_R1, 180).translate((0, 0, T - 0.01))
    f = CM.prism(plan("F"), T + sp, 2 * T + sp)
    hole = mf.Manifold.extrude(CM.cross_section(P.cross_hole()), 2 * T + sp + 2).translate((0, 0, -1))
    return (g + cone + f - hole).simplify(0.002)


# ═════════════════ 받침 두 가지(옆으로 눕혀 층마다 다른 모양) ═════════════════
def tear_half(dz):
    """눕힌 구멍(지름 5.1)을 높이 dz(구멍 가운데에서, 위가 +)로 자른 반폭: 아래는 원, 위는 45° 지붕"""
    r = P.PIN_D / 2
    if dz <= -r:
        return 0.0
    if dz <= r / math.sqrt(2):
        return math.sqrt(max(r * r - dz * dz, 0.0))
    return max(0.0, r * math.sqrt(2) - dz)


@lru_cache(None)
def arch_outline():
    """C 받침 앞모습(y, z): 다리 둘(틀 긴 변) + 가로대(C 축 구멍) + 세로대(크라운 뒷면을 받침)"""
    zc = ZCC
    g = [box(y - 5, T, y + 5, zc + 6) for y in LEG_Y] + [box(LEG_Y[0] - 5, zc - 6, LEG_Y[1] + 5, zc + 6), box(-6, zc - 46, 6, ARCH_TOP)]
    for y in LEG_Y:
        s = 1 if y > 0 else -1
        g.append(Polygon([(y - s * 5, zc - 6), (y - s * 5, zc - 22), (y - s * 21, zc - 6)]))
    for s in (1, -1):
        g.append(Polygon([(s * 6, zc + 6), (s * 6, zc + 16), (s * 16, zc + 6)]))
        g.append(Polygon([(s * 6, zc - 6), (s * 6, zc - 16), (s * 16, zc - 6)]))
    return unary_union(g).difference(P.round_hole(0, zc))


def arch_plan(h):
    """뽑는 높이 h(앞면 x = 11.4 에서 뒤로)의 층"""
    x = ARCH_X[0] + h
    g = arch_outline()
    for px in ARCH_PIN_X:
        hw = tear_half(x - px)
        if hw > 0:
            for y in LEG_Y:
                g = g.difference(box(y - hw, T - 1, y + hw, T + T + 0.4))
    return g


def arch_make():
    n = int(round((ARCH_X[1] - ARCH_X[0]) / 0.2))
    d = (ARCH_X[1] - ARCH_X[0]) / n
    return CM.layers([(arch_plan(d * (i + 0.5)), d * i, d * (i + 1)) for i in range(n)]).simplify(0.002)


@lru_cache(None)
def post_outline():
    """주축 윗받침 옆모습(x, z): 발(가로 빔 위) + 기둥 + 팔(끝에 주축 구멍)"""
    z0 = 2 * T
    g = [box(-29, z0, -11, z0 + T), box(-21, z0 + T - 0.01, -11, POST_Z[1]), box(-21, POST_Z[0], 5.2, POST_Z[1]),
         Polygon([(-11, POST_Z[0]), (-11, POST_Z[0] - 10), (-5, POST_Z[0])]),
         Polygon([(-11, z0 + T), (-11, z0 + T + 10), (-8.5, z0 + T)])]   # 발 버팀: D(이끝 반지름 7)와 1.5 mm 떨어지게
    return unary_union(g)


def post_plan(h):
    y = h - POST_T
    g = post_outline()
    hw = tear_half(y)
    if hw > 0:
        g = g.difference(box(-hw, POST_Z[0] - 1, hw, POST_Z[1] + 1))
        for px in POST_PIN_X:
            g = g.difference(box(px - hw, 2 * T - 1, px + hw, 2 * T + T + 0.4))
    return g


def post_make():
    n = int(round(2 * POST_T / 0.2))
    return CM.layers([(post_plan(0.2 * (i + 0.5)), 0.2 * i, 0.2 * (i + 1)) for i in range(n)]).simplify(0.002)


PARTS = [
    dict(file="507-crown-C.stl", label="크라운 기어 C(120이, 면에 이)", count=1, make=crown_make, probe=None),
    dict(file="507-gear-E.stl", label="기어 E(61이)", count=1, make=gear_E_make, probe=None),
    dict(file="507-gears-FG.stl", label="F·G 한 몸(49이 + 41이)", count=1, make=fg_make, probe=None),
    dict(file="507-gears-AH.stl", label="짧은 대롱 H·A 한 몸(51이 + 12이)", count=1, make=ah_make, probe=None),
    dict(file="507-c-stand.stl", label="C 받침(문 모양)", count=1, make=arch_make, probe=[]),
    dict(file="507-top-bearing.stl", label="주축 윗받침", count=1, make=post_make, probe=[]),
]


# ═════════════════ 조립 자리(3D, 단계 그림·겹침 검사) ═════════════════
# 좌표: x 오른쪽, y 뒤, z 위 = 위 높이 그대로(틀 바닥 0 근처). 레고 틀은 8 mm 라 윗면을 빔 밑면(7.8)에 맞춰 z −0.2 ~ 7.8 에 놓는다.
import holes as H

FRAME = H.Frame("frame11x15", at=(56.0, LEG_Y[0], T - 4.0), i="+y", j="-x")   # 눕힌 11×15 틀(긴 변 x), 왼변 7번 = (−56, 0)
BEAM_X = [-56.0 + STUD * k for k in range(15)]
MAIN_HB = [2 * T, Z_A[0] - HB, Z_H[1], Z_E[1], Z_ARM[1]]        # 주축 반 부시 아랫면
PL_HB = [Z_G[0] - HB, Z_F[1], Z_ARM[1]]                        # F·G 축 반 부시 아랫면
ARM_PINS = (-2 * STUD, -6 * STUD)                              # 팔 두 겹을 잇는 핀(3·7번)
HANDLE_X = -10 * STUD                                          # 손잡이 3칸 핀(11번)
PSI_E = 180.0 + 180.0 / ZE        # 그림 자세: F·G 한 몸 각 0 일 때 F 와 물리는 E 각(−x 쪽 짝)
PSI_H = 180.0 + 180.0 / ZH        # G 와 물리는 H 각


def crown3d():
    """크라운: 뒷면 x = X_BACK, 이가 −x(주축) 쪽, 축 높이 ZCC"""
    return crown_make().transform(CM.mat([[0, 0, -1], [-1, 0, 0], [0, 1, 0]], (X_BACK, 0.0, ZCC)))


def e3d():
    return gear_E_make().rotate((0, 0, PSI_E)).translate((0.0, 0.0, Z_E[0]))


def ah3d():
    """짧은 대롱: 뒤집어 A 가 아래(Z_A), H 가 위(Z_H)"""
    h = 2 * T + CONE
    return ah_make().rotate((180, 0, 0)).rotate((0, 0, PSI_H)).translate((0.0, 0.0, Z_A[0] + h))


def fg3d():
    return fg_make().translate((-AD, 0.0, Z_G[0]))


def arch3d():
    """C 받침: 뽑는 층 방향(제 z) = +x, 앞면 x = ARCH_X[0]"""
    return arch_make().transform(CM.mat([[0, 0, 1], [1, 0, 0], [0, 1, 0]], (ARCH_X[0], 0.0, 0.0)))


def post3d():
    """주축 윗받침: 뽑는 층 방향 = y(두께 ±5), 옆모습 (x, z) 그대로"""
    return post_make().transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, POST_T, 0.0)))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("15칸 빔 1번 핀", ("왼변", 7), "z"), ("15칸 빔 15번 핀", ("오른변", 7), "z")] +         [(f"C 받침 다리 핀 x{x:.0f} y{y:.0f}", (x, y), "z") for x in ARCH_PIN_X for y in LEG_Y]


def solids3d():
    import solids as SD

    def beam_x(n, x0, y, z0, z1):
        m = SD.box((x0 - 3.6, y - 3.6, z0), (x0 + (n - 1) * STUD + 3.6, y + 3.6, z1))
        for k in range(n):
            m = m - SD.cylinder((x0 + k * STUD, y, z0 - 1), (x0 + k * STUD, y, z1 + 1), 2.45)
        return m

    out = [("틀", SD.frame(FRAME)), ("15칸 빔", beam_x(15, -56.0, 0.0, *Z_BEAM)),
           ("주축 12칸 아래", SD.axle((0, 0, MAIN_AX[0]), (0, 0, JOIN[0] + STUD))),
           ("주축 12칸 위", SD.axle((0, 0, JOIN[0] + STUD), (0, 0, MAIN_AX[1]))),
           ("축 이음", SD.tube((0, 0, JOIN[0]), (0, 0, JOIN[1]), 3.6)),
           ("D 12이", SD.tube((0, 0, Z_D[0]), (0, 0, Z_D[1]), 12 / 2 - 1.25)),
           ("C 축 6칸", SD.axle((C_AXLE[0], 0, ZCC), (C_AXLE[1], 0, ZCC))),
           ("C 축 부시", SD.tube((ARCH_X[1] + 0.1, 0, ZCC), (ARCH_X[1] + 0.1 + BUSH, 0, ZCC), BUSH_R)),
           ("F·G 축 6칸", SD.axle((-AD, 0, PL_AX[0]), (-AD, 0, PL_AX[1]))),
           ("팔 아래 11칸 빔", beam_x(11, -10 * STUD, 0.0, Z_ARM[0], Z_ARM[0] + T)),
           ("팔 위 11칸 빔", beam_x(11, -10 * STUD, 0.0, Z_ARM[0] + T, Z_ARM[1])),
           ("손잡이 3칸 핀", SD.cylinder((HANDLE_X, 0, Z_ARM[0]), (HANDLE_X, 0, Z_ARM[0] + 3 * T), 2.4)),
           ("크라운 C", crown3d()), ("기어 E", e3d()), ("짧은 대롱 H·A", ah3d()), ("F·G 한 몸", fg3d()),
           ("C 받침", arch3d()), ("주축 윗받침", post3d())]
    out += [(f"빔 끝 핀 x{x:.0f}", SD.cylinder((x, 0, T - T), (x, 0, T + T), 2.4)) for x in (-56.0, 56.0)]
    out += [(f"C 받침 핀 x{x:.0f} y{y:.0f}", SD.cylinder((x, y, 0.0), (x, y, 2 * T), 2.4)) for x in ARCH_PIN_X for y in LEG_Y]
    out += [(f"윗받침 핀 x{x:.0f}", SD.cylinder((x, 0, T), (x, 0, 3 * T), 2.4)) for x in POST_PIN_X]
    out += [(f"팔 핀 x{x:.0f}", SD.cylinder((x, 0, Z_ARM[0]), (x, 0, Z_ARM[1]), 2.4)) for x in ARM_PINS]
    out += [(f"주축 반 부시 z{z:.0f}", SD.tube((0, 0, z), (0, 0, z + HB), BUSH_R)) for z in MAIN_HB]
    out += [(f"F·G 축 반 부시 z{z:.0f}", SD.tube((-AD, 0, z), (-AD, 0, z + HB), BUSH_R)) for z in PL_HB]
    return out


GEAR3D = {"D 12이", "크라운 C", "기어 E", "짧은 대롱 H·A", "F·G 한 몸"}
ALLOWED3D = {("주축 12칸 아래", "기어 E"), ("주축 12칸 위", "기어 E"), ("C 축 6칸", "크라운 C"), ("F·G 축 6칸", "F·G 한 몸"),
             ("주축 12칸 아래", "축 이음"), ("주축 12칸 위", "축 이음")}   # 축이 제 십자 구멍(축 이음은 어림 관)


def overlaps3d():
    import solids as SD
    sol = solids3d()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED3D or (b, a) in ALLOWED3D or (a in GEAR3D and b in GEAR3D):
                continue      # 물리는 기어끼리는 아래 평면·층별 검사로 본다
            v, hit = SD.overlap(ma, mb)
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, len(sol)


GUIDE = dict(
    principle="팔을 돌리면 F·G 가 E·H 둘레를 굴러가요. E 와 H 는 C 를 사이에 두고 A·D 로 이어져 있어서 서로 반대로 같은 만큼만 돌 수 있어요. "
              "F 가 E 위를 구르며 E 를 미는 만큼과 G 가 H 위를 구르며 H 를 미는 만큼이 61×41 = 2501 과 49×51 = 2499 로 겨우 2 만큼 달라서, "
              "E 와 H 는 팔이 2500 바퀴 돌 때 한 바퀴만 돌아요. C 는 다시 그 10 분의 1 이라 팔이 25,000 바퀴 돌아야 한 바퀴 돌아요.",
    lego=[("frame11x15", 1, "바닥(눕힘)"), ("beam15", 1, "가로 빔(주축)"), ("beam11", 2, "팔(두 겹)"),
          ("pin", 10, "빔 2 · C 받침 4 · 윗받침 2 · 팔 2"), ("pin3", 1, "팔 손잡이"),
          ("axle12", 2, "주축"), ("joint_white76", 1, "주축 잇기"), ("axle6", 2, "C 축 · F·G 축"),
          ("gear12", 1, "D"), ("half_bush", 8), ("bush", 1, "C 받침 뒤")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 앞뒤로 가게 눕혀요. 네 변 모두 홀수 번 구멍만 위아래로 뚫려 있어요. 15칸 빔(검정)을 틀 위에 가로로 얹고, 빔 1번·15번 구멍을 틀 왼변·오른변 7번 구멍(앞쪽부터)에 핀(검정)으로 박아요(틀이 빔보다 앞쪽으로 한 칸 더 나와요).",
        "C 받침의 다리 핀 구멍에 핀 4개를 꽂아 틀 앞쪽·뒤쪽 긴 변의 11번·13번 구멍(왼쪽에서)에 박아요. 주축 윗받침은 발의 핀 2개를 가로 빔 5번·6번 구멍에 박아요.",
        "12칸 축 두 개를 축 이음(하양)으로 이어 주축을 만들어요. 아래에서 가로 빔 8번 구멍 → 반 부시 → 12이 기어 D → (윗받침 구멍) → 반 부시 → 짧은 대롱(A 가 아래) → 반 부시 → 기어 E → 반 부시 → 팔 1번 구멍(두 겹) → 반 부시 순으로 꿰어요.",
        "6칸 축(빨강)을 크라운 C 의 십자 구멍 → C 받침 구멍 → 부시 순으로 꽂아요. C 의 이가 주축 쪽을 보고, 위에서 A, 아래에서 D 를 함께 물어요.",
        "11칸 빔 두 개를 겹쳐 3번·7번 구멍을 핀으로 잇고 11번에 3칸 핀(손잡이)을 꽂아요. 6칸 축을 팔 9번 구멍에 꽂아 반 부시 → F·G(F 가 위) → 반 부시를 끼우고, F 는 E, G 는 H 에 물려요. E·H·C 에 연필로 줄을 그은 뒤 팔을 돌려요.",
    ],
    ask=["팔을 10 바퀴 돌리면 E 와 H 의 연필 줄은 어느 쪽으로 얼마나 움직였나요? (팔 한 바퀴에 0.144°)",
         "C 가 한 바퀴 돌려면 팔을 몇 바퀴 돌려야 할까요? 1초에 한 바퀴씩 돌린다면 몇 시간이 걸릴까요?"],
    note="크라운 C 는 뒷면을 바닥에, 이를 위로(이는 0.19 mm 층마다 깎은 모양이라 지지대가 필요 없음). 짧은 대롱은 H 를 바닥에, F·G 는 G 를 바닥에 놓고 뽑아요(사이 원뿔이 45°). "
         "C 받침과 윗받침은 옆으로 눕혀 뽑아요(핀·축 구멍이 물방울 꼴). 크라운은 지름 127 mm 라 프린터 바닥이 130 mm 넘어야 해요.",
    common=[],
    simplify=["A·D 는 원문 10이 대신 상자의 12이 기어(모듈 1), C 는 100이 대신 120이 크라운 기어예요. C : A = 10 : 1 은 그대로라 팔 : C = 25,000 : 1 도 원문과 같아요.",
              "책의 C 는 원뿔 이 기어처럼 그려져 있지만, 곧은 12이 기어와 직각으로 물리도록 면에 이가 선 크라운 기어로 만들었어요.",
              "E·F 와 G·H 는 원문 잇수 그대로예요. 두 짝의 축 거리를 64 mm(레고 구멍 8칸)로 같게 하려고 모듈만 다르게(1.164 와 1.391) 했어요.",
              "책의 고정 축과 긴 대롱 대신, E 와 D 가 끼워진 주축(레고 축)이 통째로 돌아요. 짧은 대롱은 H 와 A 를 붙인 한 몸으로 주축 위에서 헛돌고, 팔은 레고 빔 구멍으로 주축 위에서 돌아요.",
              "C 축 높이(83.5 mm)가 레고 구멍 8 mm 간격에 맞지 않아 C 받침을 출력해요. 크라운 뒷면이 받침 앞면에 기대어 기울지 않아요(C 는 아주 느려서 비벼도 괜찮아요).",
              "팔 손잡이, 주축 윗받침, 바닥 틀은 책에 없는 것을 더했어요. E·H·C 의 흰 표시는 연필 줄로 대신해요."],
)


# ═════════════════ 그림 ═════════════════
def _side_scene(f):
    """앞에서 본 옆모습(x 오른쪽, z 위). 크라운은 칼날처럼, 받침은 단면"""
    # 틀·빔
    f.lego(box(-60, 0, 60, T), "frame11x15", 0.35, 0.9, dash="4 2")
    f.lego(box(-59.6, T, 59.6, 2 * T), "beam15", 0.9)
    # C 받침(옆) · 윗받침
    f.printed(box(ARCH_X[0], T, ARCH_X[1], ARCH_TOP), 0.75, "hp2")
    f.printed(post_outline().difference(box(-2.55, POST_Z[0] - 1, 2.55, POST_Z[1] + 1)), 0.9)
    for px in ARCH_PIN_X:
        f.lego(box(px - 2.4, 0.2, px + 2.4, 2 * T), "pin", 0.9, 0.7)
    for px in POST_PIN_X:
        f.lego(box(px - 2.4, T + 0.2, px + 2.4, 3 * T), "pin", 0.9, 0.7)
    # 주축
    f.lego(box(-2.4, MAIN_AX[0], 2.4, MAIN_AX[1]), "axle12", 1.0, 0.8)
    f.lego(box(-3.9, JOIN[0], 3.9, JOIN[1]), "joint_white76", 1.0, 0.8)
    for z0 in (2 * T, Z_A[0] - HB, Z_H[1], Z_E[1], Z_ARM[1]):
        f.lego(box(-BUSH_R, z0, BUSH_R, z0 + HB), "half_bush", 1.0, 0.7)
    f.lego(box(-7, Z_D[0], 7, Z_D[1]), "gear12", 1.0, 0.9)
    # 크라운(칼날 모습) · C 축 · 부시
    crown = box(X_BACK - U_ROOT, ZCC - R_OUT, X_BACK, ZCC + R_OUT).union(box(X_BACK - U_TIP, ZCC - R_OUT, X_BACK, ZCC - R_IN)) \
        .union(box(X_BACK - U_TIP, ZCC + R_IN, X_BACK, ZCC + R_OUT)).union(box(X_BACK - U_TIP, ZCC - HUB_R, X_BACK, ZCC + HUB_R))
    f.printed(crown, 1.0)
    f.lego(box(C_AXLE[0], ZCC - 2.4, C_AXLE[1], ZCC + 2.4), "axle6", 1.0, 0.8)
    f.lego(box(ARCH_X[1] + 0.1, ZCC - BUSH_R, ARCH_X[1] + 0.1 + BUSH, ZCC + BUSH_R), "bush", 1.0, 0.8)
    # 짧은 대롱 H·A
    _, raH, _ = rp_ra_rf(ZH, M2)
    ah = box(-7, Z_A[0], 7, Z_A[1]).union(Polygon([(-7, Z_A[1]), (7, Z_A[1]), (4.6, Z_H[0]), (-4.6, Z_H[0])])).union(box(-raH, Z_H[0], raH, Z_H[1]))
    f.printed(ah, 1.0, "hp2")
    _, raE, _ = rp_ra_rf(ZE, M1)
    f.printed(box(-raE, Z_E[0], raE, Z_E[1]), 1.0)
    # 팔과 F·G (왼쪽, x = −64)
    xp = -AD
    f.lego(box(xp - 3.6 - 16, Z_ARM[0], 3.6, Z_ARM[0] + T), "beam11", 1.0, 0.8)
    f.lego(box(xp - 3.6 - 16, Z_ARM[0] + T, 3.6, Z_ARM[1]), "beam11", 1.0, 0.8)
    f.lego(box(xp - 2.4, PL_AX[0], xp + 2.4, PL_AX[1]), "axle6", 1.0, 0.8)
    for z0 in (Z_G[0] - HB, Z_F[1], Z_ARM[1]):
        f.lego(box(xp - BUSH_R, z0, xp + BUSH_R, z0 + HB), "half_bush", 1.0, 0.7)
    _, raF, _ = rp_ra_rf(ZF, M1)
    _, raG, _ = rp_ra_rf(ZG, M2)
    fg = box(xp - raG, Z_G[0], xp + raG, Z_G[1]).union(Polygon([(xp - SP_R0, Z_G[1]), (xp + SP_R0, Z_G[1]), (xp + SP_R1, Z_F[0]), (xp - SP_R1, Z_F[0])])) \
        .union(box(xp - raF, Z_F[0], xp + raF, Z_F[1]))
    f.printed(fg, 0.85)
    f.lego(box(xp - 16 - 2.4, Z_ARM[0], xp - 16 + 2.4, Z_ARM[1] + T), "pin3", 1.0, 0.8)


def draw():
    out = []
    _, raE, _ = rp_ra_rf(ZE, M1)
    _, raF, _ = rp_ra_rf(ZF, M1)
    _, raG, _ = rp_ra_rf(ZG, M2)
    _, raH, _ = rp_ra_rf(ZH, M2)
    sp = Z_F[0] - Z_G[1]
    # ── 부품 그림 ──
    f = Fig(960, 1060)
    f.text(20, 32, "507 뽑을 부품 6가지(주황 빗금) — 크라운 C, 기어 E, F·G 한 몸, 짧은 대롱 H·A, C 받침, 주축 윗받침", "h", "start", px=True)
    f.at(165, 205, 1.85)
    f.printed(crown_base(), 0.3, "hp2")
    f.printed(crown_slice(ulevels()[5]), 1.0)
    f.printed(Point(0, 0).buffer(HUB_R, 64).difference(P.cross_hole()), 1.0)
    f.text(0, -R_OUT - 9, f"크라운 C: 120이, 지름 {2 * R_OUT:.1f}, 이 띠 반지름 {R_IN}~{R_OUT}", "s")
    f.text(0, -R_OUT - 16, f"뒷판 {U_ROOT:.2f} + 이 높이 {U_TIP - U_ROOT:.2f} = 두께 {U_TIP:.2f} mm, 가운데 십자 구멍", "s")
    # 이 확대
    f.at(560, 150, 11.0)
    win = rot(box(R_IN - 1.5, -9, R_OUT + 1.5, 9), 90, 0, 0)
    tr = lambda g: mv(rot(g, 90, 0, 0).intersection(win), 0, -RPC)   # noqa: E731
    f.printed(tr(Point(0, 0).buffer(R_OUT, 360)), 0.25, "hp2")
    f.printed(tr(crown_slice(ulevels()[1])), 0.9)
    f.path(tr(crown_slice(ulevels()[-1])), "#fde68a", C["red"], 0.8)
    f.text(0, R_OUT - RPC + 2.4, "이 확대(이 쪽에서 본 모습): 주황 = 이뿌리 층, 노랑 = 이끝 층", "s")
    f.text(0, R_IN - RPC - 2.4, "12이 피니언이 굴러 지나간 자리를 0.19 mm 층마다 깎았어요", "s")
    # 크라운 반쪽 자른 모습
    f.at(410, 300, 4.2)
    sec = box(0, 0, R_OUT, U_ROOT).union(box(R_IN, U_ROOT, R_OUT, U_TIP)).union(box(0, 0, HUB_R, U_TIP)).difference(box(-1, -1, P.AX_LEN / 2, U_TIP + 1))
    f.printed(sec)
    f.text(R_OUT / 2, U_TIP + 9, "크라운 반쪽 자른 모습(뒷면이 프린터 바닥)", "s")
    f.label(HUB_R - 1, U_TIP, 12, U_TIP + 4.5, "허브(십자 구멍)", "start", "s")
    f.label(R_IN + 3, U_TIP, R_IN - 14, U_TIP + 4.5, "이 띠", "end", "s")
    f.dimension(R_OUT + 2, 0, R_OUT + 2, U_TIP, f"{U_TIP:.1f}", (16, 4))
    # E
    f.at(110, 520, 1.9)
    f.printed(plan("E").difference(P.cross_hole()))
    cross_mark(f, 0, 0)
    f.text(0, -raE - 8, f"기어 E: 61이, 모듈 {M1:.4f}", "s")
    f.text(0, -raE - 15, f"이끝 지름 {2 * raE:.1f}, 두께 7.8, 십자 구멍", "s")
    # F·G 옆
    f.at(320, 520, 2.0)
    fg = box(-raG, 0, raG, T).union(Polygon([(-SP_R0, T), (SP_R0, T), (SP_R1, T + sp), (-SP_R1, T + sp)])).union(box(-raF, T + sp, raF, 2 * T + sp))
    f.printed(fg.difference(box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, 30)))
    f.label(raG, T / 2, raG + 8, T / 2 - 9, f"G 41이(모듈 {M2:.3f})", "start", "s")
    f.label(raF, T + sp + T / 2, raF + 8, T + sp + T / 2 + 9, f"F 49이(모듈 {M1:.3f})", "start", "s")
    f.label(SP_R1 - 1, T + sp / 2, raF + 8, T + sp / 2, "45° 원뿔 3.2", "start", "s")
    f.text(0, -9, "F·G 한 몸 옆모습(G 가 바닥)", "s")
    f.text(0, -16, f"이끝 지름 F {2 * raF:.1f} · G {2 * raG:.1f}, 높이 {2 * T + sp:.1f}", "s")
    # H·A 옆
    f.at(640, 520, 2.0)
    ahs = box(-raH, 0, raH, T).union(Polygon([(-4.6, T), (4.6, T), (7.1, T + CONE), (-7.1, T + CONE)])).union(box(-7, T + CONE, 7, 2 * T + CONE))
    f.printed(ahs.difference(box(-P.PIN_D / 2, -1, P.PIN_D / 2, 30)))
    f.label(raH, T / 2, raH + 6, T / 2 - 9, f"H 51이(모듈 {M2:.3f})", "start", "s")
    f.label(7, T + CONE + T / 2, 22, T + CONE + T / 2 + 9, "A 12이(모듈 1)", "start", "s")
    f.label(5.8, T + CONE / 2, 22, T + CONE / 2 + 2, "45° 원뿔", "start", "s")
    f.text(0, -9, "짧은 대롱 H·A 옆모습(H 가 바닥)", "s")
    f.text(0, -16, f"둥근 구멍 Ø{P.PIN_D}(주축 위에서 헛돎), 높이 {2 * T + CONE:.1f}", "s")
    # C 받침 앞모습(핀 구멍 높이에서 자른 층)
    f.at(215, 905, 1.95)
    f.printed(arch_plan(ARCH_PIN_X[0] - ARCH_X[0]))
    f.text(0, T - 12, f"C 받침 앞모습(두께 {ARCH_X[1] - ARCH_X[0]:.1f}, 눕혀 뽑음)", "s")
    f.label(2, ZCC, 26, ZCC + 16, "C 축 구멍(높이 83.5)", "start", "s")
    f.label(LEG_Y[1] + 2, T + 4, LEG_Y[1] + 12, T - 4, "핀 구멍(다리마다 2개)", "start", "s")
    f.label(4, ARCH_TOP - 4, 20, ARCH_TOP + 4, "크라운 뒷면이 기대는 면", "start", "s")
    # 윗받침 옆모습(구멍 가운데 층)
    f.at(560, 905, 1.95)
    f.printed(post_plan(POST_T))
    f.label(2.5, (POST_Z[0] + POST_Z[1]) / 2, 16, POST_Z[0] - 14, "주축 구멍(높이 108~116)", "start", "s")
    f.label(-16, 2 * T + 3, 6, 2 * T + 6, "핀 구멍 2개", "start", "s")
    f.text(-8, 2 * T - 10, f"주축 윗받침 옆모습(두께 {2 * POST_T:.0f}, 눕혀 뽑음)", "s")
    notes(f, 960, [
        f"E·F: 모듈 {M1:.4f} = 128/110, G·H: 모듈 {M2:.4f} = 128/92 → 두 짝 모두 축 사이 64 mm(레고 구멍 8칸). 이 두께는 한쪽 {BL} mm 씩 얇게 했어요.",
        "크라운 C: 상자 12이 기어(D)와 짧은 대롱의 A(12이)가 위아래에서 직각으로 물려요. 뽑기: 뒷면이 바닥, 이가 위.",
        "C 받침·윗받침: 옆으로 눕혀 0.2 mm 층마다 구멍 모양을 바꿔 쌓아요(구멍 지붕 45°, 그림은 구멍 가운데 층) — 지지대 없음.",
    ])
    out.append(f.save("507-parts.svg", "507 아주 느린 회전의 기어열 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(960, 1300)
    f.text(20, 32, "507 조립 — 앞에서 본 옆모습(높이 mm). 주축(빨강)이 x = 0, C 는 오른쪽에 서 있어요", "h", "start", px=True)
    f.at(400, 560, 2.4)
    _side_scene(f)
    lab = [
        (0, MAIN_AX[1] - 1, 60, 205, "주축 = 12칸 축 2개(축 이음으로)"),
        (raE * 0.7, (Z_E[0] + Z_E[1]) / 2, 60, 190, "E(61이) — 주축에 끼움"),
        (raH * 0.7, (Z_H[0] + Z_H[1]) / 2, 60, 172, "H(51이) ┐ 짧은 대롱(한 몸,"),
        (6.5, (Z_A[0] + Z_A[1]) / 2, 60, 158, "A(12이) ┘ 주축 위에서 헛돎)"),
        (X_BACK - 2, ZCC + 40, 60, 132, "크라운 C(120이) — 옆에서 본 모습"),
        (C_AXLE[1] - 2, ZCC, 60, 100, "C 축(6칸) + 부시"),
        (ARCH_X[1], ZCC - 30, 60, 70, "C 받침(틀 긴 변 11·13번에 핀 4개)"),
        (0, JOIN[0] + 3, 60, 116, "축 이음(하양)"),
        (6, (Z_D[0] + Z_D[1]) / 2, 60, 38, "D = 상자 12이 기어"),
        (40, 2 * T - 2, 60, 18, "가로 15칸 빔(8번 = 주축) · 11×15 틀"),
    ]
    for x, z, tx, tz, s in lab:
        f.label(x, z, tx, tz, s, "start", "s")
    lab2 = [
        (-17, 70, -122, 70, "주축 윗받침"),
        (-4, POST_Z[0] + 4, -122, 112, "윗받침 구멍(주축)"),
        (-AD - 22, Z_ARM[1] - 4, -122, 196, "팔: 11칸 빔 두 겹"),
        (-AD - raF + 2, (Z_F[0] + Z_F[1]) / 2, -122, 168, "F(49이) ┐ 한 몸"),
        (-AD - raG + 2, (Z_G[0] + Z_G[1]) / 2, -122, 150, "G(41이) ┘"),
        (-AD - 16, Z_ARM[1] + T - 1, -122, 214, "손잡이(3칸 핀)"),
    ]
    for x, z, tx, tz, s in lab2:
        f.label(x, z, tx, tz, s, "end", "s")
    f.line(-AD, Z_ARM[1] + 14, 0, Z_ARM[1] + 14, "dim", True, True)
    f.text(-AD / 2, Z_ARM[1] + 17, "64 mm(구멍 8칸)", "s")
    f.text(-20, -10, "높이: D 19.6 · C 축 83.5 · A 139.6 · H 149.8 · E 161.6 · 팔 173.4 (틀 바닥 = 0)", "s")

    # 위에서 본 바닥
    f.at(250, 760, 1.6)
    fr, bot, left, right, top = frame(15, 11, -56, LEG_Y[0])
    f.lego(fr, "frame11x15", 0.6, 0.9)
    for pts_ in (bot[1:-1:2], top[1:-1:2], left[1:-1:2], right[1:-1:2]):   # 짝수 번 = 옆 구멍(위아래로 안 뚫림)
        for x, y in pts_:
            f.lego(Point(x, y).buffer(2.45, 24), "frame11x15", 1.0, 0.6)
    g, pts = beam(15, -56, 0)
    f.lego(g, "beam15", 0.95)
    hole_numbers(f, top, dy=6.2, every=5)
    f.printed(box(ARCH_X[0], LEG_Y[0] - 5, ARCH_X[1], LEG_Y[1] + 5).difference(box(ARCH_X[0] - 1, LEG_Y[0] + 5, ARCH_X[1] + 1, -6))
              .difference(box(ARCH_X[0] - 1, 6, ARCH_X[1] + 1, LEG_Y[1] - 5)), 0.8, "hp2")
    f.printed(box(-29, -POST_T, -11, POST_T), 0.8)
    f.path(box(X_BACK - U_TIP, -R_OUT, X_BACK, R_OUT), LC.PRINT_FILL, LC.PRINT_STROKE, 1.0, 0.25, dash="4 2")
    for px in ARCH_PIN_X:
        for y in LEG_Y:
            f.pin(px, y)
    for px in POST_PIN_X:
        f.pin(px, 0)
    f.pin(-56, 0)
    f.pin(56, 0)
    f.axle(0, 0, key="axle12")
    hole_tag(f, 32, LEG_Y[1], "11·13", dy=7.5)
    hole_tag(f, 32, LEG_Y[0], "11·13", dy=-10.5)
    hole_tag(f, 0, 0, "8", dy=-10.5)
    hole_tag(f, -20, 0, "5·6", dy=-10.5)
    hole_tag(f, -56, 0, "1 (왼변 7)", dy=-10.5)
    hole_tag(f, 56, 0, "15 (오른변 7)", dy=-10.5)
    X, Y = f.xy(0, -R_OUT - 4)
    f.text(X, Y, "위에서 본 바닥: C 받침 · 윗받침 · 크라운(점선)", "s", px=True)
    f.text(X, Y + 15, "파란 숫자 = 꽂는 구멍(틀 긴 변은 왼쪽에서 센 번호)", "s", px=True)

    # 위에서 본 팔과 F·G
    f.at(700, 760, 1.6)
    f.printed(plan("E"), 0.9)
    f.printed(mv(rot(plan("F"), 180 + 180 / ZF, 0, 0), -AD, 0), 0.75, "hp2")
    g, pts = beam(11, 0, 0, 180)
    f.lego(g, "beam11", 0.85)
    for i in (0, 2, 6, 8, 10):
        X, Y = f.xy(pts[i][0], pts[i][1] + 6.5)
        f.text(X, Y, str(i + 1), "hn", px=True)
    f.axle(0, 0, key="axle12")
    f.axle(-AD, 0, key="axle6")
    f.pin(-16, 0)
    f.pin(-48, 0)
    f.pin(-80, 0, "pin3")
    f.arc_arrow(-AD, 0, 36, 70, 140)
    X, Y = f.xy(-32, -R_OUT - 4)
    f.text(X, Y, "위에서 본 팔: 1번 = 주축, 9번 = F·G 축, 11번 = 손잡이,", "s", px=True)
    f.text(X, Y + 15, "3·7번 = 두 겹을 잇는 핀. F 는 E 둘레를, G 는 아래층에서 H 둘레를 굴러요", "s", px=True)

    y = notes(f, 915, [
        "주축(아래 → 위): 가로 빔 8번 → 반 부시 → D → (윗받침 구멍) → 반 부시 → A·H → 반 부시 → E → 반 부시 → 팔 1번(두 겹) → 반 부시.",
        "F·G 축(6칸): 반 부시 → G·F 한 몸 → 반 부시 → 팔 9번(두 겹) → 반 부시. G 는 H 와, F 는 E 와 같은 높이에서 물려요.",
        "팔 한 바퀴 → E·H 는 서로 반대로 0.144°(반지름 36 에서 0.09 mm), C 는 0.0144°. 팔 2500 바퀴에 E·H 한 바퀴, 25,000 바퀴에 C 한 바퀴.",
        "처음에는 이 사이 틈 때문에 팔이 한 바퀴쯤 헛돌아요. 같은 쪽으로 계속 돌리면 그다음부터는 비대로 움직여요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "크라운 C", "1개", Point(0, 0).buffer(R_OUT)), ("print", "기어 E", "1개", plan("E")),
             ("print", "F·G 한 몸", "1개", plan("F")), ("print", "짧은 대롱 H·A", "1개", plan("H")),
             ("print", "C 받침", "1개", arch_outline()), ("print", "주축 윗받침", "1개", post_outline())])
    out.append(f.save("507-assembly.svg", "507 아주 느린 회전의 기어열 조립 그림"))
    return out


# ═════════════════ 검사 ═════════════════
def spur_mesh(z1, m1_, z2, n=48):
    g1, g2 = gear(z1, m1_), gear(z2, m1_)
    ov, gmin, gmax = 0.0, 9e9, 0.0
    for th in np.linspace(0, 360.0 / z1, n, endpoint=False) + 0.013:
        a = rot(g1, th, 0, 0)
        b = mv(rot(g2, 180 + 180.0 / z2 - th * z1 / z2, 0, 0), AD, 0)
        ov = max(ov, a.intersection(b).area)
        d = a.distance(b)
        gmin, gmax = min(gmin, d), max(gmax, d)
    rp1, ra1, rf1 = rp_ra_rf(z1, m1_)
    rp2, ra2, rf2 = rp_ra_rf(z2, m1_)
    tipgap = AD - ra1 - rf2
    tt = min(CM.tip_thickness(z1, m1_, s=math.pi * m1_ / 2 - BL), CM.tip_thickness(z2, m1_, s=math.pi * m1_ / 2 - BL))
    return ov, gmin, gmax, tipgap, tt, rp1 + rp2


def check():
    bad3, worst3, n3 = overlaps3d()
    rows = [FRAME.check_row(inserts()),     # 세로로 꽂는 핀은 위아래 구멍(홀수 번)에만(holes.py)
            ("레고·출력 부품끼리 겹치지 않음(입체, 팔이 −x 쪽)", not bad3,
             "; ".join(bad3[:6]) if bad3 else f"입체 {n3}개 짝마다 겹친 부피 최대 {worst3:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)")]
    # 1) 비
    b = BOOK
    Kb = Fraction(b["E"] * b["G"], b["F"] * b["H"])
    eb = (Kb - 1) / (Kb + 1)
    cb = eb * Fraction(b["A"], b["C"])
    K = Fraction(ZE * ZG, ZF * ZH)
    e = (K - 1) / (K + 1)
    c = e * Fraction(ZA, ZC)
    # 속도로 다시 확인: 팔 n = 1, E = e, H = −e (A·D 가 C 의 위·아래에서 반대로), 팔에서 본 비
    rel = Fraction(-e - 1) / Fraction(e - 1)
    rows.append(("원문 비(팔 : C)", 1 / cb == 25000, f"원문 A 10 · C 100 · E 61 · F 49 · G 41 · H 51 → 팔 {1 / cb} 바퀴에 C 1 바퀴 (E·H 는 1/{1 / eb})"))
    rows.append(("만든 비(팔 : C) = 원문과 같음", 1 / c == 1 / cb and 1 / e == 2500,
                 f"A·D 12 · C 120 → 팔 {1 / c} 바퀴에 C 1 바퀴, E 는 +1/{1 / e}, H 는 −1/{1 / e} (C : A = {ZC // ZA} : 1 은 원문 그대로)"))
    rows.append(("팔에서 본 H/E = (61/49)(41/51)", rel == K, f"(ωH − n)/(ωE − n) = {rel} = {K} (2501/2499)"))
    # 2) 축 거리·모듈
    ov1, g1a, g1b, tg1, tt1, cd1 = spur_mesh(ZE, M1, ZF)
    ov2, g2a, g2b, tg2, tt2, cd2 = spur_mesh(ZH, M2, ZG)
    rows.append(("두 짝의 축 거리 = 64 mm(구멍 8칸)", abs(cd1 - AD) < 1e-9 and abs(cd2 - AD) < 1e-9,
                 f"E·F: (61+49)×{M1:.4f}/2 = {cd1:.3f}, H·G: (51+41)×{M2:.4f}/2 = {cd2:.3f}"))
    rows.append(("E–F 맞물림: 겹침 0 · 이 사이 틈 · 이끝 틈", ov1 < 1e-6 and 0.03 < g1a and g1b < 0.4 and tg1 > 0.2,
                 f"겹침 {ov1:.6f} mm², 가장 가까운 거리 {g1a:.3f}~{g1b:.3f}, 이끝~이뿌리 {tg1:.3f} mm, 이끝 두께 {tt1:.2f}"))
    rows.append(("H–G 맞물림: 겹침 0 · 이 사이 틈 · 이끝 틈", ov2 < 1e-6 and 0.03 < g2a and g2b < 0.4 and tg2 > 0.2,
                 f"겹침 {ov2:.6f} mm², 가장 가까운 거리 {g2a:.3f}~{g2b:.3f}, 이끝~이뿌리 {tg2:.3f} mm, 이끝 두께 {tt2:.2f}"))
    # 3) A(=D) ↔ 크라운: 깎을 때와 다른 자세들에서 층별 겹침
    ul = ulevels()
    ov, n_pose = 0.0, 0
    for ph in np.arange(-3.0, 3.0, 0.173) + 0.031:
        for us in ul:
            for uu in (us - DZ / 2 + 0.002, us, us + DZ / 2 - 0.002):   # 층의 아래·가운데·위
                fp = foot(uu, ph)
                if not fp.is_empty:
                    ov = max(ov, fp.intersection(crown_slice(us)).area)
        n_pose += 1

    def play(ph):
        free = []
        for d in np.arange(-12, 12.01, 0.5):
            hit = 0.0
            for us in ul:
                fp = foot(us, ph, dpin=d)
                if not fp.is_empty:
                    hit += fp.intersection(crown_slice(us)).area
            if hit < 1e-5:
                free.append(d)
        return (max(free) - min(free)) if free else -1
    plays = [play(ph) for ph in (0.0, 0.7, 1.4, 2.1)]
    tip_gap_c = (UA - (RB + 1.0)) - U_ROOT
    root_gap_c = (UA - (RB - 1.25)) - U_TIP
    rows.append(("A·D ↔ 크라운 C 겹침 없음(층별, 깎을 때와 다른 자세)", ov < 1e-3, f"겹친 넓이 최대 {ov:.5f} mm² ({n_pose} 자세 × {len(ul)} 층)"))
    rows.append(("늘 물려 있음(피니언이 제자리에서 돌 수 있는 폭)", min(plays) > 0 and max(plays) < 12,
                 " / ".join(f"{p:.1f}°" for p in plays) + " (크라운 각 0·0.7·1.4·2.1°)"))
    rows.append(("피니언 이끝 ~ 크라운 이뿌리 / 크라운 이끝 ~ 피니언 이뿌리", tip_gap_c >= 0.2 and root_gap_c >= 0.2, f"{tip_gap_c:.2f} / {root_gap_c:.2f} mm"))
    # 4) 크라운 이의 처짐(층이 아래층보다 나간 폭)과 이 남은 양
    grow = max((crown_slice(ul[i]).difference(crown_slice(ul[i - 1]).buffer(DZ - 1e-4)).area for i in range(1, len(ul))), default=0.0)
    ang = math.degrees(math.atan(OVH / DZ))
    top_teeth = len([q for q in polys(crown_slice(ul[-1])) if q.area > 0.05])
    rows.append(("크라운 이 처짐 45° 이내(층마다 아래층에서 나간 폭)", grow < 1e-3 and ang <= 45.0,
                 f"한 층 {DZ:.4f} mm 에 많아야 {OVH:.3f} mm({ang:.0f}°) — 45° 를 넘는 넓이 {grow:.5f} mm²"))
    rows.append(("이끝 층에도 이 120개가 남음(뾰족해져 사라지지 않음)", top_teeth == ZC, f"이끝 층 이 {top_teeth}개, 이 띠 {R_IN}~{R_OUT} mm"))
    # 5) 둘레 틈
    _, raH, _ = rp_ra_rf(ZH, M2)
    _, raE, _ = rp_ra_rf(ZE, M1)
    _, raF, rfF = rp_ra_rf(ZF, M1)
    _, raG, rfG = rp_ra_rf(ZG, M2)
    gap_top = Z_A[1] - (ZCC + R_OUT)               # 크라운 위 끝 ~ 원뿔 아랫면
    gap_bot = (ZCC - R_OUT) - Z_BEAM[1]            # 크라운 아래 끝 ~ 가로 빔
    gap_hub = (X_BACK - U_TIP) - 2.56              # 크라운 허브 앞 ~ 주축
    gap_post = (X_BACK - U_ROOT) - 5.2             # 윗받침 팔 끝 ~ 크라운 면
    gap_join = (X_BACK - U_TIP) - 3.9
    sp_e = Z_E[0] - Z_F[0]
    sp_h = Z_G[1] - Z_H[1]
    rows.append(("크라운 ~ 짧은 대롱 원뿔 / 가로 빔 / 주축 / 윗받침 / 축 이음", min(gap_top, gap_bot, gap_hub, gap_post, gap_join) >= 0.5,
                 f"{gap_top:.2f} / {gap_bot:.2f} / {gap_hub:.2f} / {gap_post:.2f} / {gap_join:.2f} mm"))
    rows.append(("F·G 사이 원뿔 ~ E 아랫면 / H 윗면(위아래 틈)", sp_e >= 0.3 and sp_h >= 0.3 and SP_R0 < rfG and SP_R1 > raF,
                 f"{sp_e:.2f} / {sp_h:.2f} mm (원뿔 반지름 {SP_R0}→{SP_R1}: G 이뿌리 {rfG:.2f} 안에서 시작, F 이끝 {raF:.2f} 을 덮음)"))
    rows.append(("F·G ↔ E·H 물리는 높이(겹친 폭)", min(Z_F[1], Z_E[1]) - max(Z_F[0], Z_E[0]) >= 7.0 and min(Z_G[1], Z_H[1]) - max(Z_G[0], Z_H[0]) >= 7.0,
                 f"E–F {min(Z_F[1], Z_E[1]) - max(Z_F[0], Z_E[0]):.1f} mm, H–G {min(Z_G[1], Z_H[1]) - max(Z_G[0], Z_H[0]):.1f} mm (두께 7.8)"))
    plan_lo = PL_AX[0]
    sweep_ok = plan_lo - max(ARCH_TOP, POST_Z[1]) >= 5 and (Z_G[0] - HB) > ZCC + R_OUT - 1
    rows.append(("팔·F·G 가 도는 길 ~ 받침 꼭대기 / 크라운 꼭대기", sweep_ok,
                 f"F·G 축 아래 끝 {plan_lo:.1f} > C 받침 {ARCH_TOP:.1f} · 윗받침 {POST_Z[1]:.0f} · 크라운 {ZCC + R_OUT:.1f}(크라운은 y ±12 안, F·G 는 반지름 64 둘레)"))
    rows.append(("크라운 뒷면 ~ C 받침 앞면(기대는 틈)", 0.05 <= ARCH_X[0] - X_BACK <= 0.3, f"{ARCH_X[0] - X_BACK:.2f} mm, 받침이 반지름 46 까지 뒷면을 받침"))
    # 6) 살 두께
    wall_a = rp_ra_rf(ZA, 1.0)[2] - P.PIN_D / 2
    wall_cone = 4.6 - P.PIN_D / 2
    wall_hub = HUB_R - P.AX_LEN / 2
    wall_post = min(POST_T - P.PIN_D / 2, 5.2 - P.PIN_D / 2, -11 - POST_PIN_X[1] - P.PIN_D / 2, POST_PIN_X[0] + 29 - P.PIN_D / 2)
    wall_arch = min(ARCH_PIN_X[0] - P.PIN_D / 2 - ARCH_X[0], ARCH_X[1] - ARCH_PIN_X[1] - P.PIN_D / 2, 5 - P.PIN_D / 2, 6 - P.PIN_D / 2)
    rows.append(("살 두께: A 이뿌리·원뿔 / 크라운 허브 / 윗받침 / C 받침 (2 mm 이상)", min(wall_a, wall_cone, wall_hub, wall_post, wall_arch) >= 2.0,
                 f"{wall_a:.2f}·{wall_cone:.2f} / {wall_hub:.2f} / {wall_post:.2f} / {wall_arch:.2f} mm"))
    # 7) 축 길이·격자
    stack_main = MAIN_AX[1] >= Z_ARM[1] + HB - 0.01 and MAIN_AX[0] < Z_BEAM[0]
    stack_pl = (Z_ARM[1] + HB) - PL_AX[0]
    stack_c = (ARCH_X[1] + 0.1 + BUSH) - C_AXLE[0]
    rows.append(("축 길이: 주축 12칸+12칸 / F·G 축 6칸 / C 축 6칸", stack_main and stack_pl <= 6 * STUD + 0.01 and stack_c <= 6 * STUD + 0.01,
                 f"주축 {MAIN_AX[0]:.0f}~{MAIN_AX[1]:.0f}(팔 위 반 부시 {Z_ARM[1] + HB:.1f} 까지) / {stack_pl:.1f} ≤ 48 / {stack_c:.1f} ≤ 48 mm"))
    on_grid = all(abs(v / STUD - round(v / STUD)) < 1e-9 for v in (AD, ARCH_PIN_X[0], ARCH_PIN_X[1], POST_PIN_X[0], POST_PIN_X[1], *LEG_Y))
    rows.append(("핀·축 자리는 8 mm 격자(C 축 높이만 격자 밖 → 출력 받침)", on_grid, f"팔 64, 틀 긴 변 x 24·40(11·13번), 다리 y {LEG_Y[0]:.0f}·{LEG_Y[1]:.0f}, 가로 빔 x −24·−16·0, C 축 높이 {ZCC:.1f}(= {ZCC / STUD:.2f}칸)"))
    import lego_colors as LCm
    over_cnt = [k for k, n, *_ in GUIDE["lego"] if n > LCm.LEGO[k][2]]
    rows.append(("상자 부품 수 안", not over_cnt, ", ".join(f"{k} {n}/{LCm.LEGO[k][2]}" for k, n, *_ in GUIDE["lego"])))
    return rows
