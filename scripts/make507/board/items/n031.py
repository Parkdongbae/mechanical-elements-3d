# 031 웜과 웜기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m031.ts, 설계표 docs/mm507-sheets/031.md 를 따라 만듦.
# 가로로 누운 웜(한 줄 왼나사)이 아래 웜기어(이 30개)의 꼭대기를 물고 돌린다. 웜 1바퀴 = 웜기어 이 1개(1 : 30).
#   웜기어 — 뒤판 K6 꼬치 둘레를 돈다(축은 앞뒤 방향).
#   웜 — 손잡이와 한 몸. 양 끝 굴대(Ø8)가 받침 두 팔의 반달 홈 위에 얹혀 돌고, 위에서 덮개가 덮는다(축은 옆 방향). 두 축은 직각.
#   받침 — 뒤판에 K6·K4 꼬치로 붙고, 웜기어 꼬치 구멍과 웜 굴대 홈을 한 판에서 잡아 두 축 사이 거리를 정확히 지킨다.
#   덮개 둘 — 웜을 위에서 내려 얹은 뒤 홈을 덮는다. 뒤판 H12·N12 에서 나온 꼬치가 덮개 속까지 들어가 잡아 준다.
# 이 모양은 이 파일 안에서 만든다: 웜(축 단면이 사다리꼴인 나사, 오른쪽 옆면 45°·왼쪽 옆면 20°)은 단면을 비틀어 밀어 만들고,
#   웜기어 이는 웜(틈만큼 두껍게 한 칼)을 웜기어와 함께 돌린 자취(포락)로 판다(공장의 호브 깎기와 같은 원리).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 웜 로컬: 원점 = 웜 가운데(XW, YW, ZW), x = 웜 축, 각 ψ 는 +y 에서 +z 쪽으로. 웜기어 로컬: 원점 = 웜기어 가운데(XG, YG, ZW), z = 축.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 31
NAME = "웜과 웜기어"
MODEL = "m031"

DEG = math.pi / 180

# ═════════════════ 맞물림 치수 ═════════════════
MOD = 2.5                        # 모듈(모델 0.05 × 50 — 모델과 같음)
P_AX = math.pi * MOD             # 웜 축 방향 피치 = 웜기어 이 간격 7.854
NG = 30                          # 웜기어 잇수(모델과 같음)
RG = NG * MOD / 2                # 웜기어 피치 반지름 37.5
RW = 10.0                        # 웜 피치 반지름(모델 6 → 10: 굴대 자리, 굵은 이, 확실한 스스로 잠김)
CD = RG + RW                     # 두 축 사이 거리 47.5
A_R = 45.0 * DEG                 # 웜 나사산 옆면 각(축 단면): 오른쪽(+x 를 보는 면) — 세워 뽑을 때 아래를 봐요
A_L = 20.0 * DEG                 # 왼쪽(−x 를 보는 면)
S_W = 3.6                        # 웜 나사산 두께(피치 반지름에서, 축 방향)
ADD_W = 2.0                      # 웜 이끝 높이 → 바깥 반지름 12
DED_W = 2.5                      # 웜 이뿌리 깊이 → 뿌리 반지름 7.5
RW_TIP = RW + ADD_W
RW_ROOT = RW - DED_W
CLR = 0.25                       # 이 사이 틈(한쪽, 옆면에 수직) — 웜기어를 팔 때 웜을 이만큼 두껍게
TIP_CLR = 0.5                    # 웜 이끝 ↔ 웜기어 이뿌리 틈
RG_TIP = 39.3                    # 웜기어 이끝 반지름(웜 뿌리와 0.7 mm)
RG_ROOT = CD - RW_TIP - TIP_CLR  # 웜기어 이뿌리 반지름 35
GW = 8.0                         # 웜기어 이 폭(앞뒤)
LEAD = math.atan(P_AX / (2 * math.pi * RW))   # 리드각 7.1°(모델 11.8°)

# ═════════════════ 자리 ═════════════════
HOLE_G = "K6"                    # 웜기어 꼬치 (0, 70) — 모델 (0, 67.5) 에서 2.5 mm 올림
HOLE_FIX = "K4"                  # 받침 고정 꼬치 (0, 50)
HOLE_CAP = ("H12", "N12")        # 덮개 꼬치 (∓30, 130)
XG, YG = K.hole(HOLE_G)
XF, YF = K.hole(HOLE_FIX)
XW, YW = XG, YG + CD             # 웜 축 (0, 117.5)
ZW = 30.0                        # 웜 축 = 웜기어 가운데 면(뒤판 앞면에서). 모델 21 → 30: 손잡이가 뒤판에 안 닿게

# 웜(로컬 x)
ARM_IN, ARM_OUT = 24.0, 36.0     # 받침 팔 안쪽·바깥 면 |x|
AX_GAP = 0.3                     # 웜 ↔ 팔(축 방향 틈)
XL = -(ARM_IN - AX_GAP)          # 웜 왼끝 면 −23.7
XC = ARM_IN + RW_ROOT            # 오른쪽 45° 원뿔 꼭짓점 31.5: 반지름 ≤ XC − x(팔 안쪽 면에서 뿌리 7.5)
J_R = 4.0                        # 굴대 반지름(Ø8: 옆으로 밀 때 층 사이 응력 12 N/mm² 아래, shaft_stress 검사)
BORE_R = J_R + 0.2               # 팔 홈 반지름(한쪽 0.2)
X_JR0 = XC - J_R                 # 오른 굴대가 원뿔에서 시작하는 자리 27.5
X_LJ = -(ARM_OUT + 0.5)          # 왼 굴대 끝 −36.5

# 받침
PL_T = 6.0                       # 판 두께
STEM_W = 16.0                    # 세로 막대 폭
PL_Y0 = YF - 8.0                 # 판 아래 끝 42
ARM_Y0 = 104.5                   # 팔 아래
ARM_Z1 = ZW + 17.0               # 팔·덮개 앞면 47
BAR_Y1 = 125.0                   # 두 팔 사이 판 위끝
BAR_X = ARM_IN - 0.3             # 두 팔 사이 판 반폭(덮개와 0.3)
BOSS_R, BOSS_T = 6.0, 1.0        # K6 둘레 돋을 고리(웜기어 허브 뒷면이 여기에만 닿아요)
FIX_BOSS_R, FIX_BOSS_Z = 5.5, 11.5   # K4 꼬치를 덮는 돋을(막힌 구멍)
SK_FIX = 15                      # K4 꼬치: 뒤판 6 + 앞 9
FIX_DEPTH = SK_FIX - K.BOARD_T + 0.5

# 덮개(팔 위 반달 홈을 덮음, 2개 같은 모양)
CAP_GAP = 0.0                    # 덮개 아랫면은 팔 윗면에 닿음(두 반달 홈이 한 구멍이 되게)
CAP_Y0 = YW + CAP_GAP
CAP_Y1 = 135.0
CAP_X = 30.0                     # 덮개 가운데 |x|(= H12·N12 꼬치)
SK_CAP = 50                      # H12·N12 꼬치: 뒤판 6 + 덮개 속 44
CAP_HOLE_Z1 = SK_CAP - K.BOARD_T + 0.5   # 덮개 꼬치 구멍 끝(막힘) 44.5

# 손잡이(웜과 한 몸, 오른쪽 끝)
CR_X0 = ARM_OUT + 0.5            # 허브 안쪽 면 36.5
CR_X1 = CR_X0 + 8.5              # 바깥 면 45
CR_HUB_R = 8.0
CR_ARM_T = 5.0
CR_ARM_W = 12.0
KNOB_R = 20.0                    # 손잡이 꼬치 구멍이 웜 축에서 떨어진 거리
PAD_R = 6.0
KNOB_FLOOR = 2.0
KNOB_LEN = 30
KNOB_X0 = CR_X0 + KNOB_FLOOR     # 손잡이 꼬치 안쪽 끝 38.5

# 웜기어 몸
G_RIM_IN = 31.0                  # 테 안쪽 반지름
G_HUB_R = 7.0
G_SPOKES, G_SPOKE_W = 6, 5.0
G_Z0 = PL_T + BOSS_T             # 허브 뒷면 7
G_ZF = ZW + GW / 2               # 앞면 34
RING_T = 2.0
GAP_RING = 0.2
RING_Z0 = G_ZF + GAP_RING        # 34.2
SK_G = 45                        # K6 꼬치: 뒤판 6 + 앞 39


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def x_prism(shape_yz, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def cyl_x(y, z, x0, x1, r, r1=None, seg=64):
    """x 방향 원기둥(r1 을 주면 원뿔대)"""
    m = mf.Manifold.cylinder(x1 - x0, r, r if r1 is None else r1, seg)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def teardrop(cx, cy, r, deg=0.0):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림) — 옆으로 뚫는 구멍을 받침 없이 뽑게"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def cs(poly):
    return K.CM.cross_section(poly)


# ═════════════════ 웜 ═════════════════
def thread_r(u, grow=0.0, tip=RW_TIP):
    """축 단면에서 나사산 가운데로부터 축 방향 u 인 곳의 반지름(사다리꼴). grow = 옆면을 수직으로 키운 양(웜기어 팔 칼)"""
    hr = S_W / 2 + grow / math.cos(A_R)      # 피치 반지름에서 오른쪽 옆면 자리
    hl = S_W / 2 + grow / math.cos(A_L)
    u = (u + P_AX / 2) % P_AX - P_AX / 2

    def one(v):                              # 가운데가 0 인 나사산 하나(두 옆면 아래)
        return min(RW + (hr - v) / math.tan(A_R), RW + (hl + v) / math.tan(A_L))
    r = max(one(u), one(u - P_AX), one(u + P_AX))
    return min(tip, max(RW_ROOT, r))


def worm_section(grow=0.0, tip=RW_TIP, x0=XL, n=240):
    """웜을 x = x0 에서 자른 모양. 왼나사: 나사산 가운데 x = −p·ψ/2π + p/2(θ = 0 에서 맨 아래 나사산 가운데가 x = 0)"""
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = thread_r(x0 - P_AX / 2 + P_AX * psi / (2 * math.pi), grow, tip)
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


def thread_body(grow=0.0, tip=RW_TIP, x0=XL, x1=X_JR0 + 0.01, n=240, deg_per_div=6.0):
    """나사산 몸(왼나사, x0 ~ x1) — 단면을 비틀어 밀어 만듦(웜 로컬). 비틂 = 피치마다 −360°"""
    h = x1 - x0
    twist = -360.0 * h / P_AX
    ndiv = int(math.ceil(abs(twist) / deg_per_div))
    m = mf.Manifold.extrude(cs(worm_section(grow, tip, x0, n)), h, ndiv, twist)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


def right_cone(grow=0.0):
    """오른쪽 45° 원뿔(반지름 ≤ XC + grow − x) — 이보다 바깥은 깎아요"""
    x0 = XL - 1.0
    return cyl_x(0, 0, x0, XC + grow, XC + grow - x0, 0.0, 128)


@lru_cache(None)
def worm_teeth():
    """나사산 + 오른쪽 원뿔 끝(웜 로컬)"""
    return thread_body() ^ right_cone()


def crank_local():
    """손잡이(웜 로컬, 오른쪽 끝). 손잡이 꼬치 구멍은 +y 쪽(θ = 0 일 때 위)"""
    hub = cyl_x(0, 0, CR_X0, CR_X1, CR_HUB_R)
    arm = K.prism(LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48), 0, CR_ARM_T)
    pad = K.prism(circ(PAD_R, 64, KNOB_R, 0), 0, CR_X1 - CR_X0)
    hole = K.prism(K.fit_hole(KNOB_R, 0), -1.0, CR_X1 - CR_X0 - KNOB_FLOOR)
    # 판 좌표 (a, b, h): a = +y, b = −z, h = 바깥 면에서 안쪽(−x) 으로 잰 깊이
    return hub + tf(arm + pad - hole, [[0, 0, -1, CR_X1], [1, 0, 0, 0], [0, -1, 0, 0]])


@lru_cache(None)
def worm_local():
    """웜 + 굴대 둘 + 손잡이(한 몸, 웜 로컬)"""
    m = worm_teeth()
    m = m + cyl_x(0, 0, X_JR0 - 0.5, CR_X0 + 0.5, J_R)       # 오른 굴대
    m = m + cyl_x(0, 0, X_LJ, XL + 0.5, J_R)                 # 왼 굴대
    return m + crank_local()


def worm_print():
    """뽑는 자세: 손잡이 바깥 면이 바닥, 웜이 위로 섬(오른쪽 45° 옆면과 원뿔이 아래를 봐요)"""
    return tf(worm_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, CR_X1]])


def worm_asm(theta=0.0, dx=0.0, dy=0.0):
    """조립 자리. theta = 오른쪽에서 보아 반시계(손잡이가 맨 위에서 앞으로 오는 쪽)로 돈 각(도)"""
    return worm_local().rotate((theta, 0, 0)).translate((XW + dx, YW + dy, ZW))


def worm_teeth_asm(theta=0.0, dy=0.0):
    return worm_teeth().rotate((theta, 0, 0)).translate((XW, YW + dy, ZW))


def knob_skewer(theta=0.0, dy=0.0):
    m = cyl_x(KNOB_R, 0, KNOB_X0, KNOB_X0 + KNOB_LEN, K.SKEWER_D / 2, seg=32)
    return m.rotate((theta, 0, 0)).translate((XW, YW + dy, ZW))


# ═════════════════ 웜기어 ═════════════════
def phi_of(theta):
    """웜 각(도) → 웜기어 각(도, 앞에서 보아 반시계 +). 왼나사라 웜 각이 늘면 웜기어는 시계 방향"""
    return -theta / NG


# 웜기어 이 파기(포락): 웜기어는 z 축 둘레로 돌고, 웜이 도는 것은 나사산이 축 방향으로 밀리는 것과 같아서
# 두 움직임 모두 z = 일정한 면을 그대로 둬요. 그래서 z 면마다 「칼 단면을 밀면서 웜기어와 함께 돌린 자취」(평면 합)를
# 구하면 그 면의 이 사이 모양이 정확히 나와요. 면 사이는 반지름마다 옆면 자리를 이어 붙여요.
HOB_DTH = 6.0                    # 웜을 몇 도마다 놓고 파나(웜기어 0.2°, 나사산 0.13 mm)
HOB_TH = 900.0                   # 웜을 ±몇 도 돌려 보나(이 사이 하나가 물림 자리를 다 지나가게)
REACH_X = 19.0                   # 웜기어 이끝 원에 칼이 닿을 수 있는 가로 범위(±17.9)보다 조금 넓게
HOB_Z = sorted({round(s_ * v, 3) for s_ in (-1, 1) for v in [0.25 + 0.5 * k for k in range(6)] + [2.95 + 0.135 * k for k in range(11)]} | {0.0})   # 앞뒤 면 가까이 촘촘히(옆면이 빨리 바뀜)
HOB_T = [(k / 36) ** 1.7 for k in range(37)]   # 이뿌리 → 이끝, 뿌리 쪽을 촘촘히
SPACE_A = 90.0                   # θ = 0 에서 이 사이 하나가 꼭대기(90°)에 있어요


@lru_cache(None)
def _long_cutter():
    """칼(틈만큼 두꺼운 웜) — 물림 자리보다 긴 나사산만(웜의 두 끝은 물림 자리 밖이라 상관없음: 검사 8)"""
    return thread_body(CLR, RW_TIP + TIP_CLR, -42.0, 42.0, n=360, deg_per_div=4.0)


def _wedge(a_mid, half, r=60.0):
    a0, a1 = math.radians(a_mid - half), math.radians(a_mid + half)
    return Polygon([(0, 0)] + [(r * math.cos(a0 + (a1 - a0) * k / 16), r * math.sin(a0 + (a1 - a0) * k / 16)) for k in range(17)])


@lru_cache(None)
def hob_slice(h):
    """웜기어 로컬 z = h 면에서 칼이 지나간 자리(꼭대기 이 사이 둘레만, 웜기어 좌표 평면 모양)"""
    win = box(-REACH_X, -RW_TIP - 1, REACH_X, -4.0)
    sec = K.D.man_slice(_long_cutter(), h).intersection(box(-42, -RW_TIP - 1, 42, -4.0)).simplify(0.002)   # 웜 로컬 (x, y)
    wedge = _wedge(SPACE_A, 8.0)
    n = int(round(2 * HOB_TH / HOB_DTH))
    out = []
    for i in range(n + 1):
        th = -HOB_TH + HOB_DTH * i
        w = affinity.translate(affinity.rotate(wedge, phi_of(th), origin=(0, 0)), 0, -CD).intersection(win)   # 웜 로컬로 옮긴 쐐기
        if w.is_empty:
            continue
        x0, _, x1, _ = w.bounds
        dx = P_AX * th / 360.0                  # 왼나사: 웜이 θ 돌면 나사산 무늬가 +x 로 p·θ/360 밀려요
        g = affinity.translate(sec.intersection(box(x0 - dx, -RW_TIP - 1, x1 - dx, -4.0)), dx, 0).intersection(w)
        if g.is_empty:
            continue
        out.append(affinity.rotate(affinity.translate(g, 0, CD), -phi_of(th), origin=(0, 0)))
    return unary_union(out)


def _arc_at(cut, r, amid, half=7.5, n=1500, merge=0.0):
    """반지름 r 원에서 cut 안에 든 호(가운데에 가장 가까운 것) → (작은 각, 큰 각) 도.
    merge > 0 이면 그 각보다 좁은 틈으로 떨어진 이웃 호를 합쳐요(이뿌리 바닥의 작은 턱을 없앰)"""
    pts = [(r * math.cos(math.radians(amid - half + 2 * half * k / n)), r * math.sin(math.radians(amid - half + 2 * half * k / n))) for k in range(n + 1)]
    seg = LineString(pts).intersection(cut)
    arcs = []
    for gl in getattr(seg, "geoms", [seg]):
        if gl.is_empty or gl.geom_type != "LineString":
            continue
        a = [math.degrees(math.atan2(y, x)) for x, y in (gl.coords[0], gl.coords[-1])]
        arcs.append((min(a), max(a)))
    if not arcs:
        return None
    arcs.sort()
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
def space_profile(h):
    """z = h 면의 이 사이 하나(꼭대기 둘레): 가장 깊은 반지름, [(r, 작은 각, 큰 각)] 이뿌리 → 이끝"""
    cut = hob_slice(h)
    near = cut.intersection(_wedge(SPACE_A, 7.0))
    rmin = min(math.hypot(x, y) for p in K.D.polys(near) for x, y in p.exterior.coords)
    r0 = rmin + 0.03
    out = []
    for t in HOB_T:
        r = r0 + (RG_TIP + 0.05 - r0) * t
        a = _arc_at(cut, r, SPACE_A, merge=1.0 if r < rmin + 1.5 else 0.0)
        out.append((r, a[0], a[1]))
    return rmin, out


@lru_cache(None)
def space_solid():
    """이 사이 하나(웜기어 로컬): z 면마다 옆면 자리를 이어 붙인 입체. 앞뒤 끝은 웜기어 면 밖에서 뾰족하게 닫음"""
    V, rings = [], []
    ro = RG_TIP + 1.5
    for h in HOB_Z:
        _, prof = space_profile(h)
        a0t, a1t = prof[-1][1], prof[-1][2]
        ring = ([(r, a0) for r, a0, _ in prof] + [(ro, a0t - 2.0), (ro, a1t + 2.0)]
                + [(r, a1) for r, _, a1 in reversed(prof)])          # 앞에서 보아 반시계: 오른쪽 옆면 위로 → 바깥 → 왼쪽 옆면 아래로
        idx = []
        for r, a in ring:
            idx.append(len(V))
            V.append((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), h))
        rings.append(idx)
    M = len(rings[0])
    F = []
    for j in range(len(rings) - 1):
        A, B = rings[j], rings[j + 1]
        for i in range(M):
            i2 = (i + 1) % M
            F += [(A[i], A[i2], B[i2]), (A[i], B[i2], B[i])]
    rmid = (RG_ROOT + RG_TIP) / 2
    for idx, z, top in ((rings[0], HOB_Z[0] - 0.7, False), (rings[-1], HOB_Z[-1] + 0.7, True)):
        c = len(V)
        V.append((0.0, rmid, z))
        for i in range(M):
            i2 = (i + 1) % M
            F.append((idx[i], idx[i2], c) if top else (idx[i2], idx[i], c))
    V = np.array(V, dtype=np.float32)
    F = np.array(F, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F[:, ::-1].copy()))
    return m


@lru_cache(None)
def gear_cut():
    """이 사이 30개(웜기어 로컬)"""
    step = 360.0 / NG
    return mf.Manifold.batch_boolean([space_solid().rotate((0, 0, step * k)) for k in range(NG)], mf.OpType.Add)


def ring2d():
    return circ(RG_TIP, 256).difference(circ(G_RIM_IN, 128))


@lru_cache(None)
def gear_teeth():
    """이 테(웜기어 로컬): 둥근 테에서 이 사이 30개를 파냄 — 맞물림 검사에 씀"""
    return K.prism(ring2d(), -GW / 2, GW / 2) - gear_cut()


def gear_web2d():
    spokes = unary_union([LineString([(0, 0), ((G_RIM_IN + 1) * math.cos(2 * math.pi * (k + 0.5) / G_SPOKES),
                                               (G_RIM_IN + 1) * math.sin(2 * math.pi * (k + 0.5) / G_SPOKES))]).buffer(G_SPOKE_W / 2, 16)
                          for k in range(G_SPOKES)])
    return unary_union([spokes, circ(G_HUB_R + 2.0, 64)]).intersection(circ(G_RIM_IN + 0.5, 128)).difference(K.turn_hole())


@lru_cache(None)
def gear_local():
    """웜기어(로컬, 가운데 면 z = 0): 이 테 + 바퀴살 6 + 뒤로 긴 허브(테와 바퀴살은 한 평면 모양으로 밀어 겹치는 면이 없게)"""
    m = K.prism(unary_union([ring2d(), gear_web2d()]), -GW / 2, GW / 2) - gear_cut()
    return m + K.prism(circ(G_HUB_R, 64).difference(K.turn_hole()), G_Z0 - ZW, 0.0)


def gear_print():
    """뽑는 자세: 앞면이 바닥, 허브가 위로"""
    return tf(gear_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, GW / 2]])


def gear_asm(phi=0.0, dy=0.0, dz=0.0):
    return gear_local().rotate((0, 0, phi)).translate((XG, YG + dy, ZW + dz))


def gear_teeth_asm(phi=0.0, dy=0.0, dz=0.0):
    return gear_teeth().rotate((0, 0, phi)).translate((XG, YG + dy, ZW + dz))


# ═════════════════ 받침(판 + 두 팔, 한 몸) ═════════════════
def plate2d():
    return unary_union([box(-STEM_W / 2, PL_Y0, STEM_W / 2, ARM_Y0 + 1),
                        box(-ARM_OUT, ARM_Y0, ARM_OUT, YW),
                        box(-BAR_X, YW - 1, BAR_X, BAR_Y1)])


def seat_cone(x_face, sgn, grow=AX_GAP):
    """팔 안쪽 면(x_face)에 판 45° 원뿔 자리(웜 오른쪽 원뿔이 들어가 앉음). sgn = +1 이면 +x 쪽으로 좁아짐"""
    apex = x_face + sgn * (RW_ROOT + grow)
    x0 = x_face - sgn * 0.5
    r0 = RW_ROOT + grow + 0.5
    n = 101                      # 홈 원(192·96 각)과 꼭짓점이 겹치지 않게
    if sgn > 0:
        return cyl_x(YW, ZW, x0, apex, r0, 0.0, n)
    return cyl_x(YW, ZW, apex, x0, 0.0, r0, n)


def groove():
    """팔의 반달 홈: 둥근 구멍 + 앞(+z)쪽이 뾰족한 지붕(뽑을 때 위, 45°). 팔 윗면(y = YW) 위는 열려 있어요.
    지붕 빗변은 반지름 BORE_R − 0.1 원에 닿게 해 둥근 홈을 비스듬히 자르게 함(원뿔 자리 원과 한 점에서 스치지 않게)"""
    rr = BORE_R - 0.1
    k = rr * math.sqrt(0.5)
    roof = Polygon([(-k, k), (0, rr * math.sqrt(2)), (k, k)])
    shape = unary_union([Point(0, 0).buffer(BORE_R / math.cos(math.pi / 192), 48), affinity.translate(roof, 0, 0)])
    return x_prism(affinity.translate(shape, YW, ZW), -ARM_OUT - 1, ARM_OUT + 1)


@lru_cache(None)
def bracket_asm():
    """조립 자리 그대로. 뽑는 자세도 같음(뒤판에 닿는 면 z = 0 이 바닥, 팔이 위로 섬)"""
    m = K.prism(plate2d(), 0.0, PL_T)
    for sx in (-1, 1):
        m = m + bx(min(sx * ARM_IN, sx * ARM_OUT), max(sx * ARM_IN, sx * ARM_OUT), ARM_Y0, YW, 0.0, ARM_Z1)
    m = m + cyl_z(XG, YG, PL_T - 0.01, PL_T + BOSS_T, BOSS_R, 64) + cyl_z(XF, YF, PL_T - 0.01, FIX_BOSS_Z, FIX_BOSS_R, 64)
    m = m - cyl_z(XG, YG, -1.0, PL_T + BOSS_T + 1.0, K.FIT_D / 2) - cyl_z(XF, YF, -1.0, FIX_DEPTH, K.FIT_D / 2)
    m = m - groove() - seat_cone(ARM_IN, +1)
    return m


def bracket_print():
    return bracket_asm().translate((0.0, -(PL_Y0 + YW) / 2, 0.0))


# ═════════════════ 덮개(2개 같은 모양) ═════════════════
@lru_cache(None)
def cap_asm(sx=1):
    """오른쪽(sx = 1)·왼쪽(−1) 덮개. 가운데 면 x = ±30 에 대해 좌우가 같아서 왼쪽은 옮기기만 해요"""
    m = bx(CAP_X - (ARM_OUT - ARM_IN) / 2, CAP_X + (ARM_OUT - ARM_IN) / 2, CAP_Y0, CAP_Y1, 0.0, ARM_Z1)
    m = m - cyl_x(YW, ZW, ARM_IN - 1, ARM_OUT + 1, BORE_R / math.cos(math.pi / 96), seg=96)   # 다각형이 원 바깥에 닿게
    m = m - seat_cone(ARM_IN, +1) - seat_cone(ARM_OUT, -1)
    m = m - K.prism(teardrop(CAP_X, 130.0, K.FIT_D / 2, 180.0), -1.0, CAP_HOLE_Z1)   # 꼬치 구멍(막힘), 뽑을 때 위(−y)가 뾰족
    return m if sx > 0 else m.translate((-2 * CAP_X, 0, 0))


def cap_print():
    """뽑는 자세: 덮개 윗면(y = 135)이 바닥, 반달 홈이 위를 봐요"""
    return tf(cap_asm(1), [[1, 0, 0, -CAP_X], [0, 0, 1, 0], [0, -1, 0, CAP_Y1]])


# ═════════════════ 꼬치·고리·무대 ═════════════════
def skewer_z(x, y, length, z_end=None):
    z1 = (length - K.BOARD_T) if z_end is None else z_end
    return cyl_z(x, y, z1 - length, z1, K.SKEWER_D / 2, 32)


def skewer_G():
    return skewer_z(XG, YG, SK_G)


def skewer_fix():
    return skewer_z(XF, YF, SK_FIX)


def skewer_cap(sx):
    return skewer_z(sx * CAP_X, 130.0, SK_CAP)


def ring_G():
    return cyl_z(XG, YG, RING_Z0, RING_Z0 + RING_T, K.RING_OD / 2) - cyl_z(XG, YG, RING_Z0 - 1, RING_Z0 + RING_T + 1, K.RING_D / 2)


@lru_cache(None)
def statics():
    holes = [K.hole(h) for h in (HOLE_G, HOLE_FIX) + HOLE_CAP]
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for x, y in holes:
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    return dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=bracket_asm(),
                capR=cap_asm(1), capL=cap_asm(-1), skG=skewer_G(), skF=skewer_fix(), skR=skewer_cap(1), skL=skewer_cap(-1), ring=ring_G())


def movers(theta, wdy=0.0, gdy=0.0, gdz=0.0):
    return dict(worm=worm_asm(theta, dy=wdy), knob=knob_skewer(theta, wdy), gear=gear_asm(phi_of(theta), gdy, gdz))


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="031-worm.stl", label="웜 + 손잡이(한 몸, 양 끝 굴대 지름 8 mm)", count=1, make=worm_print,
         pose="손잡이 바깥 면을 바닥에 놓고 웜을 똑바로 세워 뽑아요. 나사산의 아래를 보는 옆면이 45° 라 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. 높이 81.5 mm 로 가늘고 기니 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요"),
    dict(file="031-gear.stl", label="웜기어(이 30개, 가운데 꼬치 구멍)", count=1, make=gear_print,
         pose="앞면을 바닥에 놓고 허브(바퀴 가운데의 굵은 부분)가 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="031-bracket.stl", label="받침(뒤판에 붙는 판 + 반달 홈 팔 둘, 한 몸)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 두 팔이 위로 서게 뽑아요. 반달 홈은 위가 뾰족한 눈물 모양이라 서포트 필요 없음"),
    dict(file="031-cap.stl", label="덮개(반달 홈을 위에서 덮음, 2개 같은 모양)", count=2, make=cap_print,
         pose="덮개 윗면을 바닥에 놓고 반달 홈이 위를 보게 뽑아요. 꼬치 구멍은 위가 뾰족한 눈물 모양이라 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_G, count=1, use=f"웜기어 축(뒤판의 {HOLE_G} 구멍에서 받침 판, 웜기어, 앞 멈춤 고리 순으로 끼움)", at=[HOLE_G]),
    dict(len=SK_FIX, count=1, use=f"받침 고정(뒤판의 {HOLE_FIX} 구멍에서 받침 판의 볼록한 기둥 속까지)", at=[HOLE_FIX]),
    dict(len=SK_CAP, count=2, use=f"덮개 고정(뒤판의 {HOLE_CAP[0]}·{HOLE_CAP[1]} 구멍에서 덮개 속까지)", at=list(HOLE_CAP)),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []

GUIDE = dict(
    principle="웜은 나사처럼 생긴 기어예요. 웜이 한 바퀴 돌면 나사산이 옆으로 한 칸 밀려서, 맞물린 웜기어가 이(톱니) 한 개만큼, 즉 360° ÷ 30 = 12° 돌아요. "
              "웜기어의 이가 30개라서 웜을 30바퀴 돌려야 웜기어가 한 바퀴 돌아요(속도 비 1 : 30). 천천히, 그 대신 큰 힘으로 돌릴 수 있어요. "
              "또 나사산이 아주 눕게 감겨 있어서, 웜기어를 손으로 돌려서는 웜이 돌지 않아요. 이것을 「스스로 잠김」이라고 해요. 두 축은 직각이에요.",
    steps=[
        f"꼬치를 잘라요. {SK_G} mm 1개, {SK_FIX} mm 1개, {SK_CAP} mm 2개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고 판의 꼬치 구멍을 조립 그림의 {HOLE_G}·{HOLE_FIX} 구멍에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 끝까지, "
        f"{SK_G} mm 꼬치를 뒤에서 {HOLE_G} 로 밀어 받침의 판을 지나게 해요. 두 꼬치 뒤끝은 뒤판 뒷면과 같게 해요.",
        f"웜기어를 {HOLE_G} 꼬치에 끼워 받침 판에 볼록하게 솟은 둥근 고리 모양에 닿게 하고, 앞에서 2 mm 멈춤 고리를 끼워 종이 한 장(0.2 mm)만큼 띄워요.",
        "웜을 손잡이가 오른쪽에 오게 들고 위에서 내려, 양 끝의 굴대(웜 양 끝에 달린 가는 막대 부분)를 두 팔의 반달 홈에 얹어요. 나사산이 웜기어 이 사이에 들어가야 해요(안 들어가면 손잡이를 조금 돌려요). "
        "오른쪽 원뿔이 오른팔의 원뿔 자리에 앉아요.",
        f"덮개 두 개를 홈이 아래를 보게 하여 두 팔 위에 얹어요. {SK_CAP} mm 꼬치를 뒤에서 {HOLE_CAP[0]}·{HOLE_CAP[1]} 로 밀어 덮개 속 끝까지 넣어요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아 손잡이로 써요.",
        "손잡이를 오른쪽에서 보아 반시계 방향(손잡이 맨 위가 앞으로 넘어오는 쪽)으로 한 바퀴 돌리면, 웜기어가 앞에서 보아 시계 방향으로 이 한 개(12°)만큼 돌아요. "
        "웜기어에 펜으로 점을 찍고 손잡이를 30바퀴 돌려 웜기어가 한 바퀴 도는지 세어 봐요. 이번에는 웜기어를 손으로 돌려 봐요.",
    ],
    ask=[
        "손잡이를 몇 바퀴 돌려야 웜기어가 한 바퀴 돌까요? 웜기어의 이가 60개라면 어떻게 될까요?",
        "웜기어를 손으로 돌리면 웜이 왜 돌지 않을까요? 엘리베이터나 기타 줄감개에 이 성질이 왜 쓸모 있을까요?",
    ],
    simplify=[
        f"웜기어 축을 3D 모델의 자리에서 가장 가까운 구멍 {HOLE_G} 로 2.5 mm 올렸어요. 웜 축(웜의 가운데를 지나는 가로 막대 자리)은 웜기어 축보다 {CD:g} mm 위예요.",
        f"웜을 모델보다 굵게 했어요(웜 가운데에서 웜기어 이와 맞물리는 곳까지의 거리를 6 mm 에서 {RW:g} mm 로). 가운데에 굴대(지름 8 mm)를 달 자리가 생기고, "
        f"나사산이 더 눕게 감겨 스스로 잠김이 확실해져요(리드각 = 나사산이 옆으로 기운 각, 모델 11.8°에서 {math.degrees(LEAD):.1f}°로 바뀌었어요). "
        f"그래서 두 축 사이가 모델의 {0.87 * 50:g} mm 에서 {CD:g} mm 로 늘었어요. 웜기어의 이 수(30개)와 이 크기(이와 이 사이 거리 {P_AX:.2f} mm)는 모델과 같아요.",
        "웜 나사산의 두 옆면 기울기가 달라요(오른쪽 45°, 왼쪽 20°). 웜을 세워서 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑으려면 아래를 보는 오른쪽 옆면이 45° 보다 더 수직에 가까우면 안 되기 때문이에요. "
        "웜기어 이는 이 웜으로 깎아 만든 모양이라 어느 쪽으로 돌려도 잘 물려요.",
        f"웜 축과 웜기어 가운데 면을 뒤판 앞면에서 {ZW:g} mm 앞(모델은 21 mm)으로 옮겼어요. 옆에서 도는 손잡이가 뒤판에 닿지 않게 하려고요.",
        "모델은 축을 받치는 블록이 두 개지만, 여기서는 받침 하나가 웜기어 꼬치와 웜 굴대를 함께 잡아 두 축 사이 거리를 지켜요. 모델에는 손잡이가 없어서 웜 오른쪽 끝에 손잡이를 한 몸으로 달았어요. "
        "웜을 위에서 넣을 수 있게 팔 구멍을 반달 홈으로 하고 덮개로 덮었어요.",
    ],
    note="웜은 세워서, 웜기어·받침·덮개는 넓은 면을 바닥에 놓고 모두 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑아요. 이가 작으니 층 높이를 0.12~0.16 mm 로 얇게, 벽은 3겹(바깥 테두리 3줄) 이상으로 권해요. "
         "웜은 높이가 81.5 mm 로 가늘어서 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜고, 바깥 벽을 천천히 뽑으면 나사산이 깨끗해요. "
         "웜이 뻑뻑하면 굴대에 연필심 가루를 조금 묻혀요. 덮개는 꼬치에 꼭 끼어야 웜이 들리지 않아요. 손잡이는 돌리기만 하고 옆으로 밀지 않아요.",
)


# ═════════════════ 검사 도우미 ═════════════════
def mesh_overlap(theta, dphi=0.0, wdy=0.0, gdy=0.0, gdz=0.0):
    """웜 θ, 웜기어는 제자리(φ(θ))에서 dphi 만큼 더 돌렸을 때 이끼리 겹친 부피(mm³)"""
    return vol(gear_teeth_asm(phi_of(theta) + dphi, gdy, gdz) ^ worm_teeth_asm(theta, wdy))


def free_side(theta, sgn, lim=2.0, it=9, **kw):
    """웜을 잡고 웜기어만 sgn 쪽으로 돌려 이가 닿기까지의 각(도). lim 까지 안 닿으면 None(안 물림)"""
    if mesh_overlap(theta, sgn * lim, **kw) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if mesh_overlap(theta, sgn * mid, **kw) < 1e-4:
            lo = mid
        else:
            hi = mid
    return lo


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(층 높이 × allow 만큼 45° 비탈 허용)보다 밖으로 나간 넓이(mm²): (가장 큰 층, 높이)"""
    top = m.bounding_box()[5]
    prev = K.D.man_slice(m, dz / 2)
    worst, at = 0.0, 0.0
    z = dz / 2 + dz
    while z < top - 0.05:
        cur = K.D.man_slice(m, z)
        a = cur.difference(prev.buffer(dz * allow + 0.03, 16)).area
        if a > worst:
            worst, at = a, z
        prev = cur
        z += dz
    return worst, at


def _bore_measure(sx=1):
    """팔(받침)과 덮개를 함께 x = ±30 에서 잘라 굴대 구멍을 잰다 → (가운데 y, 가운데 z, 위아래 지름)"""
    m = bracket_asm() + cap_asm(sx)
    cut = tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -sx * CAP_X]])     # (y, z, x − 30)
    sec = K.D.man_slice(cut, 0.0)
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(YW, ZW)))
    y0, z0, y1, z1 = h.bounds
    return (y0 + y1) / 2, z0 + (y1 - y0) / 2, y1 - y0, h


def _count_arcs(geom, r, n=7200):
    ring = LineString([(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n + 1)])
    seg = ring.intersection(geom)
    return len([g for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.05])


def _tip_widths():
    """웜기어 이끝(반지름 RG_TIP − 0.05) 두께(mm): 이 폭 여러 면에서 가장 얇은 것, 웜 이끝 두께(축 단면)"""
    gw = []
    for h in (-GW / 2 + 0.2, -2.0, 0.0, 2.0, GW / 2 - 0.2):
        sec = K.D.man_slice(gear_teeth(), h)
        r = RG_TIP - 0.05
        ring = LineString([(r * math.cos(math.radians(54 + 72 * k / 3000)), r * math.sin(math.radians(54 + 72 * k / 3000))) for k in range(3001)])   # 이 사이 가운데에서 끊음
        seg = ring.intersection(sec)
        gw += [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.01 and 0.1 < g.length < 5]
    w = worm_teeth()
    m = tf(w, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])     # 축 단면(위쪽)
    sec = K.D.man_slice(m, 0.0)
    seg = LineString([(-15, RW_TIP - 0.05), (15, RW_TIP - 0.05)]).intersection(sec)
    ww = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty]
    seg = LineString([(-15, RW_ROOT + 0.05), (15, RW_ROOT + 0.05)]).difference(sec)
    land = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length < 5]
    return min(gw), max(gw), min(ww), min(land)


# ═════════════════ 검사 ═════════════════
# ═════════════════ 손잡이를 옆으로 밀 때 굴대 층 사이 응력 ═════════════════
PUSH_N = 10.0                    # 학생이 손잡이를 옆(굴대에 수직)으로 미는 힘(N) — 돌리기만 하라고 하지만 실수로 밀 수 있어요
SHAFT_SIGMA_MAX = 12.0           # 층 사이 견딤(약 20 N/mm²)의 6할 아래만 허용
HUB_X0 = CR_X0


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 mm³"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        I = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, I / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def shaft_stress():
    """손잡이 꼬치 끝(손이 닿는 가장 먼 곳)을 옆으로 PUSH_N 밀 때, 받침 팔 바깥 면에서 손잡이 몸까지 드러난 굴대를
    0.1 mm 마다 실제 입체에서 잘라 굽힘 응력(층이 굴대를 가로지르므로 층 사이 응력)을 재서 가장 큰 곳. 단위 N/mm²"""
    tip = KNOB_X0 + KNOB_LEN
    W = worm_local()
    best = None
    x = ARM_OUT
    while x <= HUB_X0 - 0.05 + 1e-9:
        s = K.D.man_slice(tf(W, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x]]), 0.0)
        z = _modulus(s)
        sig = PUSH_N * (tip - x) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, x=x, d=s.bounds[2] - s.bounds[0], arm=tip - x, M=PUSH_N * (tip - x), Z=z)
        x += 0.1
    return best


def check():
    rows = []
    # 1 축 자리
    yc, zc, d, _ = _bore_measure(1)
    ycl, zcl, dl, _ = _bore_measure(-1)
    holes = (HOLE_G, HOLE_FIX) + HOLE_CAP
    ok_holes = all(K.name_of(*K.hole(h)) == h for h in holes) and K.hole(HOLE_CAP[1]) == (CAP_X, 130.0)
    rows.append(K.row("축 자리: 웜기어 축은 뒤판 구멍, 웜 축은 받침 홈 + 덮개가 만든 구멍(잘라서 잼)",
                      ok_holes and abs(yc - YW) < 0.05 and abs(zc - ZW) < 0.05 and abs(d - 2 * BORE_R) < 0.06 and abs(ycl - yc) < 1e-6 and abs(zcl - zc) < 1e-6,
                      f"웜기어 {HOLE_G}, 받침 고정 {HOLE_FIX}, 덮개 {HOLE_CAP[0]}·{HOLE_CAP[1]}. 두 팔에서 잰 굴대 구멍 가운데: {HOLE_G} 보다 {yc - YG:.2f} mm 위, 뒤판에서 {zc:.2f} mm 앞, "
                      f"위아래 {d:.2f} mm(굴대 지름 {2 * J_R:g} mm + 틈). 두 축 사이 {yc - YG:.2f} mm(설계 {CD:g} = 웜기어 {RG:g} + 웜 {RW:g}, 가운데에서 맞물리는 곳까지), 두 축은 직각(웜은 옆으로, 웜기어는 앞뒤로 누운 축)"))
    # 2 속도 비: 잇수·줄 수를 입체에서 세고, 웜 1바퀴 동안 웜기어가 따라 도는 각을 잼
    n_teeth = _count_arcs(K.D.man_slice(gear_teeth(), 0.0), RG_TIP - 0.1)
    top = K.D.man_slice(tf(_long_cutter(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    crossings = len([g for g in getattr(LineString([(-5 * P_AX, RW), (5 * P_AX, RW)]).intersection(top), "geoms", []) if g.length > 0.1])
    starts = round(crossings / 10)
    ths = [22.5 * k for k in range(17)]
    sides = [(free_side(t, +1), free_side(t, -1)) for t in ths]
    engaged = all(a is not None and b is not None for a, b in sides)
    mids = [phi_of(t) + (a - b) / 2 for t, (a, b) in zip(ths, sides)] if engaged else [0.0]
    turn = mids[-1] - mids[0] if engaged else 0.0
    dev = max(abs(m - phi_of(t) - (mids[0] - phi_of(0))) for t, m in zip(ths, mids)) if engaged else 9
    rows.append(K.row("속도 비: 웜 1바퀴 = 웜기어 이 1개(1 : 30)", n_teeth == NG and starts == 1 and engaged and abs(turn + 360.0 / NG) < 0.02 and dev < 0.05,
                      f"웜기어 이 {n_teeth}개(잘라서 셈), 웜 나사산 {starts}줄(10 피치에 {crossings}번). 웜을 22.5° 씩 한 바퀴(17곳) 돌리며 웜기어가 실제로 노는 범위의 가운데를 재면 "
                      f"웜기어가 앞에서 보아 시계 방향으로 {abs(turn):.3f}° 돌아요(이 하나 = {360 / NG:g}°){'' if turn < 0 else ' — 방향이 거꾸로예요'}. 1 : 30 직선에서 벗어난 것 최대 {dev:.3f}°"))
    # 3 한 바퀴 내내 겹치지 않고 물림
    plays = [a + b for a, b in sides] if engaged else [0]
    gaps = []
    worst = 0.0
    for k in range(24):
        th = 15.0 * k + 3.0
        a, b = gear_teeth_asm(phi_of(th)), worm_teeth_asm(th)
        worst = max(worst, vol(a ^ b))
        gaps.append(a.min_gap(b, 2.0))
    lin = [math.radians(p) * RG for p in plays]
    rows.append(K.row("웜 한 바퀴 내내 겹치지 않고 늘 물림(이 사이 틈 한쪽 0.2~0.3 mm)",
                      worst < 1e-4 and 0.2 <= min(gaps) and max(gaps) <= 0.3 and engaged and max(plays) < 2.0,
                      f"24곳에서 잰 겹친 부피 최대 {worst:.5f} mm³, 이 옆면 사이 가장 가까운 틈 {min(gaps):.3f}~{max(gaps):.3f} mm(설계 {CLR:g}). "
                      f"웜을 잡고 웜기어를 돌려 보면 {min(plays):.2f}~{max(plays):.2f}° 만 놀아요(이가 맞물리는 원에서 {min(lin):.2f}~{max(lin):.2f} mm) — 17곳 모두 양쪽 이가 닿아 늘 물려 있어요"))
    # 4 밀린 자세(굴대·꼬치 틈, 앞 고리 틈)
    cases = [(-0.2, -0.2, 0.0, "웜·웜기어 둘 다 무게로 내려앉음"), (0.2, -0.2, 0.0, "웜이 덮개 쪽으로 밀리고 웜기어는 내려앉음(돌릴 때)"),
             (-0.2, 0.0, 0.0, "웜만 내려앉아 두 축이 가장 가까움"), (0.0, 0.0, GAP_RING, "웜기어가 앞 고리까지 밀림"), (-0.2, 0.0, GAP_RING, "가장 가깝고 앞으로 밀림")]
    w2, wn = 0.0, ""
    for wdy, gdy, gdz, nm in cases:
        for k in range(8):
            th = 45.0 * k + 7.0
            v = mesh_overlap(th, 0.0, wdy, gdy, gdz)
            if v > w2:
                w2, wn = v, nm
    far = [(free_side(t, +1, wdy=0.2, gdy=-0.2), free_side(t, -1, wdy=0.2, gdy=-0.2)) for t in (0.0, 90.0, 180.0, 270.0)]
    far_ok = all(a is not None and b is not None for a, b in far)
    rows.append(K.row("틈만큼 밀린 자세에서도 겹치지 않고, 가장 멀어져도 물림", w2 < 1e-4 and far_ok,
                      f"굴대 틈 0.2 mm·꼬치 틈 0.2 mm·앞 멈춤 고리 틈 {GAP_RING:g} mm 를 섞은 5 가지 경우를 각각 8곳에서 재어 겹친 부피 최대 {w2:.5f} mm³{(' (' + wn + ')') if wn else ''}. "
                      f"두 축이 0.4 mm 멀어져도 웜기어가 노는 각 {max(a + b for a, b in far):.2f}° 이하" if far_ok else "멀어지면 안 물리는 자세 있음"))
    # 5 스스로 잠김
    lam = LEAD
    an = [math.atan(math.tan(a) * math.cos(lam)) for a in (A_L, A_R)]
    mu_need = [math.tan(lam) * math.cos(a) for a in an]
    mu = 0.15
    rho = [math.atan(mu / math.cos(a)) for a in an]
    eta_f = [math.tan(lam) / math.tan(lam + r) for r in rho]
    eta_b = [math.tan(lam - r) / math.tan(lam) for r in rho]
    rows.append(K.row("스스로 잠김: 웜기어 쪽에서는 웜을 못 돌림", lam < min(rho) and max(mu_need) < mu and max(eta_b) < 0,
                      f"리드각(나사산이 옆으로 기운 각) {math.degrees(lam):.2f}°(웜 반지름 {RW:g} mm 에서, 한 바퀴에 {P_AX:.2f} mm 나아감). 잠기려면 마찰 계수(두 면이 서로 미끄러지지 않으려는 정도)가 {max(mu_need):.3f} 보다 크면 돼요"
                      f"(옆면 20°: {mu_need[0]:.3f}, 45°: {mu_need[1]:.3f}). 출력한 PLA 끼리는 0.2~0.35, 가장 미끄러운 {mu:g} 로 쳐도 마찰로 버티는 각 {math.degrees(min(rho)):.1f}° 가 리드각보다 커요. "
                      f"웜기어로 웜을 돌리는 효율(넣은 힘 가운데 전해지는 몫)은 {max(eta_b) * 100:.0f}% 예요. 0% 이하라서 아무리 힘을 줘도 웜은 돌지 않아요. 웜으로 웜기어를 돌리는 효율 {min(eta_f) * 100:.0f}~{max(eta_f) * 100:.0f}%"))
    # 6 이 모양
    gmin, gmax, wtip, land = _tip_widths()
    rows.append(K.row("이 모양: 이끝 두께 0.8 mm 이상, 이뿌리 틈", gmin >= 0.8 and wtip >= 0.8 and land > 0.3 and TIP_CLR >= 0.5 and CD - RW_ROOT - RG_TIP >= 0.5,
                      f"(이끝 = 이의 맨 바깥, 이뿌리 = 이의 맨 아래.) 웜기어 이끝 두께 {gmin:.2f}~{gmax:.2f} mm(앞뒤 5곳의 단면에서 쟀어요), 웜 이끝 두께 {wtip:.2f} mm(축 단면), 웜 이뿌리 바닥 폭 {land:.2f}. "
                      f"웜 이끝과 웜기어 이뿌리 사이 {TIP_CLR:g} mm, 웜기어 이끝과 웜 뿌리 사이 {CD - RW_ROOT - RG_TIP:.1f} mm. 웜 옆면 오른쪽 45°·왼쪽 20°, 웜기어 이는 그 웜으로 깎은 모양"))
    # 7 웜 끝은 물림 자리 밖(웜기어 이를 팔 때 긴 칼을 쓴 까닭)
    reach = math.sqrt(RG_TIP ** 2 - (CD - RW_TIP - TIP_CLR) ** 2)
    left_d = math.hypot(XL, CD - RW_TIP)
    right_x = XC - RW_TIP
    right_d = math.hypot(right_x, CD - RW_TIP)
    rows.append(K.row("웜 두 끝(평평한 왼끝, 오른쪽 45° 원뿔)은 웜기어 이끝 원 밖", left_d > RG_TIP + 0.5 and right_d > RG_TIP + 0.5 and reach < REACH_X,
                      f"웜기어 이가 웜 나사산에 닿을 수 있는 가로 범위는 가운데에서 양쪽으로 {reach:.1f} mm(이 사이를 팔 때 본 범위는 양쪽 {REACH_X:g} mm). 웜 왼끝(웜 가운데에서 왼쪽 {-XL:g} mm)은 웜기어 가운데에서 {left_d:.1f} mm, "
                      f"원뿔이 시작하는 곳(웜 가운데에서 오른쪽 {right_x:g} mm)은 {right_d:.1f} mm 로 이끝 원 {RG_TIP:g} 보다 멀어요"))
    # 8 부품 겹침
    S = statics()
    ko = dict(worm="웜", knob="손잡이 꼬치", gear="웜기어", board="뒤판", base="바닥판", bracket="받침", capR="오른 덮개", capL="왼 덮개",
              skG=f"{HOLE_G} 꼬치", skF=f"{HOLE_FIX} 꼬치", skR=f"{HOLE_CAP[1]} 꼬치", skL=f"{HOLE_CAP[0]} 꼬치", ring="고리")
    worst, where = 0.0, ""
    for th in range(0, 360, 30):
        mv = movers(float(th))
        names = list(mv)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                v = vol(mv[a] ^ mv[b])
                if v > worst:
                    worst, where = v, f"{ko[a]}와 {ko[b]}, 손잡이 {th}°"
            for nm, s in S.items():
                v = vol(mv[a] ^ s)
                if v > worst:
                    worst, where = v, f"{ko[a]}와 {ko[nm]}, 손잡이 {th}°"
    holder = S["bracket"] + S["capL"] + S["capR"]
    for dy in (-0.2, 0.2):                               # 굴대가 홈 안에서 아래·위로 닿을 때까지 밀려도
        for th in (0.0, 120.0, 240.0):
            v = vol(worm_asm(th, dy=dy) ^ holder)
            if v > worst:
                worst, where = v, f"웜(위아래로 {dy:+g} mm 밀림)과 받침·덮개, 손잡이 {th:g}°"
    rows.append(K.row("부품 겹침 0 (웜·손잡이·손잡이 꼬치·웜기어를 12곳에서 돌려 보며, 받침·덮개·꼬치·고리·뒤판·바닥판, 웜이 위아래로 0.2 밀린 자세 포함)", worst < 1e-3, f"가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()))
    # 9 조립 순서: 웜을 위에서 내려 얹기, 덮개 얹기
    pw, pwhere = 0.0, ""
    fixed = dict(gear=gear_asm(0.0), bracket=S["bracket"], skG=S["skG"], ring=S["ring"])
    for dy in (0.05, 0.3, 0.8, 1.5, 2.5, 4.0, 6.0, 9.0, 14.0, 20.0):
        for b, mb in fixed.items():
            v = vol(worm_asm(0.0, dy=dy) ^ mb)
            if v > pw:
                pw, pwhere = v, f"웜과 {ko[b]}, 웜이 {dy:g} mm 위일 때"
        for sx in (1, -1):
            v = vol(cap_asm(sx).translate((0, dy, 0)) ^ (S["bracket"] + worm_asm(0.0)))
            if v > pw:
                pw, pwhere = v, f"덮개와 받침·웜, 덮개가 {dy:g} mm 위일 때"
    rows.append(K.row("조립 순서: 웜을 위에서 똑바로 내려 얹고, 덮개를 위에서 얹을 때 걸리는 곳 없음", pw < 1e-3,
                      f"20 mm 위에서 제자리까지 10곳에서 재어 가장 큰 겹침 {pw:.4f} mm³ {pwhere}".rstrip() + ". 나사산이 웜기어 이 사이에 들어가는 자세(손잡이가 위)에서 내려요"))
    # 10 틈
    mv0 = movers(0.0)
    g_arm = mv0["gear"].min_gap(S["bracket"] - cyl_z(XG, YG, PL_T - 0.5, PL_T + BOSS_T + 0.5, BOSS_R + 0.01, 64), 5.0)
    g_crank = min(crank_local().rotate((float(t), 0, 0)).translate((XW, YW, ZW)).min_gap(mv0["gear"], 10.0) for t in range(0, 360, 30))
    g_cap = mv0["worm"].min_gap(S["capR"] + S["capL"], 3.0)
    gaps = {"웜기어와 받침(웜기어 뒤를 받치는 볼록한 고리는 빼고)": g_arm, "웜과 덮개": g_cap, "웜 왼끝과 왼팔": AX_GAP, "웜 원뿔과 원뿔 자리(축 방향)": AX_GAP,
            "손잡이와 오른팔": CR_X0 - ARM_OUT, "웜 뒤와 받침 판": mv0["worm"].min_gap(K.prism(plate2d(), 0.0, PL_T), 15.0),
            "손잡이와 웜기어": g_crank, "웜기어와 바닥판": YG - RG_TIP - K.BASE_TOP}
    rows.append(K.row("움직이는 부품과 다른 부품 사이 틈 0.2 mm 이상", min(gaps.values()) >= 0.2 - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in gaps.items()) + " mm"))
    # 11 손잡이
    tip_z = ZW + KNOB_R + K.SKEWER_D / 2
    back_z = ZW - KNOB_R - PAD_R
    rows.append(K.row("손잡이(축에서 18 mm 이상, 맨 옆에서 손이 닿음, 꼬치 끝 60 mm 이내, 어느 각도에서도 안 닿음)",
                      KNOB_R >= 18.0 and tip_z <= 60.0 and back_z > 1.0 and CR_X0 > ARM_OUT and worst < 1e-3,
                      f"손잡이 꼬치 구멍이 웜 축에서 {KNOB_R:g} mm. 손잡이는 오른팔 바깥(팔에서 {CR_X0 - ARM_OUT:g} mm 떨어져 두께 {CR_X1 - CR_X0:g} mm)에서 돌아 다른 부품 밖에 있고 꼬치는 오른쪽으로 {KNOB_LEN - (CR_X1 - KNOB_X0):g} mm 나와요. "
                      f"앞으로 가장 나왔을 때 꼬치가 뒤판 앞면에서 {tip_z:.1f} mm, 뒤로 가장 갔을 때 손잡이 끝이 뒤판에서 {back_z:g} mm(12곳 겹침 검사 포함)"))
    # 12 꼬치
    g_front = SK_G - K.BOARD_T
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔", all(s["len"] % 5 == 0 for s in SKEWERS) and g_front <= 40 and g_front - (RING_Z0 + RING_T) >= 1.0
                      and SK_FIX - K.BOARD_T < FIX_BOSS_Z - 2 and SK_CAP - K.BOARD_T < ARM_Z1 - 2,
                      f"{HOLE_G} {SK_G} mm: 뒤판 앞으로 {g_front:g} mm(고리 앞으로 {g_front - RING_Z0 - RING_T:.1f} 나옴). {HOLE_FIX} {SK_FIX} mm: 받침의 볼록한 기둥 속 {SK_FIX - K.BOARD_T:g} mm 까지. "
                      f"{HOLE_CAP[0]}·{HOLE_CAP[1]} {SK_CAP} mm: 덮개 속 {SK_CAP - K.BOARD_T:g} mm 까지(덮개가 끝까지 감싸서 매달린 곳 없음). 손잡이 {KNOB_LEN} mm(구멍 속 {CR_X1 - KNOB_X0:g})"))
    # 13 앞뒤 쌓기
    stack_ok = abs(G_Z0 - (PL_T + BOSS_T)) < 1e-9 and abs(G_ZF - GW / 2 - zc) < 0.05 and abs(RING_Z0 - G_ZF - GAP_RING) < 1e-9
    rows.append(K.row("앞뒤 쌓기: 웜기어 가운데 면 = 웜 축 높이", stack_ok,
                      f"{HOLE_G} 꼬치(뒤판 앞면에서): 받침 판 0~{PL_T:g}, 볼록한 고리 ~{PL_T + BOSS_T:g}, 웜기어 허브 {G_Z0:g}~{G_ZF:g}(이 {G_ZF - GW:g}~{G_ZF:g}, 가운데 {G_ZF - GW / 2:g}), "
                      f"멈춤 고리 {RING_Z0:g}~{RING_Z0 + RING_T:g}, 꼬치 끝 {g_front:g}. 받침·덮개 구멍에서 잰 웜 축 {zc:.2f} mm"))
    # 14 살 두께
    walls = {}
    for h in (-GW / 2 + 0.5, 0.0, GW / 2 - 0.5):
        mw = K.min_wall(K.D.man_slice(gear_local(), h))
        if mw is not None:
            walls[f"웜기어_바퀴살_{h:g}"] = mw
    walls.update(웜기어_테=RG_ROOT - G_RIM_IN, 웜기어_허브=G_HUB_R - K.TURN_D / 2,
                 받침_홈아래=YW - BORE_R - ARM_Y0, 받침_홈앞=ARM_Z1 - (ZW + BORE_R * math.sqrt(2)), 받침_K6=BOSS_R - K.FIT_D / 2, 받침_K4=FIX_BOSS_R - K.FIT_D / 2,
                 받침_K4천장=FIX_BOSS_Z - FIX_DEPTH, 받침_막대=STEM_W / 2 - K.FIT_D / 2,
                 덮개_구멍위=CAP_Y1 - 130.0 - K.FIT_D / 2, 덮개_구멍아래=130.0 - K.FIT_D / 2 * math.sqrt(2) - (YW + BORE_R), 덮개_구멍옆=(ARM_OUT - ARM_IN) / 2 - K.FIT_D / 2,
                 덮개_구멍끝=ARM_Z1 - CAP_HOLE_Z1, 덮개_홈위=CAP_Y1 - YW - BORE_R,
                 손잡이_끝=PAD_R - K.FIT_D / 2, 손잡이_팔=CR_ARM_W / 2 - K.FIT_D / 2, 손잡이_구멍바닥=KNOB_FLOOR, 웜_이뿌리=RW_ROOT)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 웜기어 바퀴살 창 둘레 {min(v for k, v in walls.items() if k.startswith('웜기어_바퀴살')):.2f}, 웜은 속이 꽉 찬 굵은 막대(뿌리 반지름 {RW_ROOT:g})"))
    # 15 서포트 없이 뽑음·한 덩어리
    rep, ok_ov = [], True
    pname = {"worm": "웜(손잡이 꼬치 구멍 천장)", "gear": "웜기어", "bracket": f"받침({HOLE_FIX} 막힌 구멍 천장)", "cap": "덮개"}
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m)
        pieces = len(m.decompose())
        rep.append(f"{pname[p['file'][4:-4]]} {area:.0f} mm²")
        ok_ov &= area < 30.0 and pieces == 1
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 위층이 45° 보다 더 밖으로 나간 곳은 작은 구멍 천장뿐), 부품마다 한 덩어리", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이: " + ", ".join(rep) + ". 웜은 아래를 보는 옆면·원뿔이 45°, 받침 홈·덮개 꼬치 구멍은 위가 뾰족한 눈물 모양"))
    # 16 구멍·굴대
    rows.append(K.row("구멍 크기·굴대 틈", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(BORE_R - J_R - 0.2) < 1e-9,
                      f"웜기어 꼬치 구멍 지름 {K.TURN_D:g} mm(도는 구멍), 받침·덮개·손잡이 꼬치 구멍 지름 {K.FIT_D:g} mm(꼭 끼움), 웜 굴대 지름 {2 * J_R:g} mm 와 받침 홈 지름 {2 * BORE_R:g} mm(한쪽 0.2 mm 틈). 꼬치 지름 {K.SKEWER_D:g} mm"))
    # 17 무대 안
    xs = (X_LJ, KNOB_X0 + KNOB_LEN)
    ytop = YW + KNOB_R + PAD_R
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위)", xs[0] > K.BOARD_X[0] and xs[1] < K.BOARD_X[1] and YG - RG_TIP > K.BASE_TOP + 10 and ytop < K.BOARD_Y[1],
                      f"뒤판 가운데에서 왼쪽 {-xs[0]:g} mm(웜 왼 굴대 끝) ~ 오른쪽 {xs[1]:g} mm(손잡이 꼬치 끝), 웜기어 맨 아래가 책상에서 {YG - RG_TIP:.1f} mm(바닥판 윗면 {K.BASE_TOP:g}), "
                      f"손잡이 맨 위 {ytop:g} mm(뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 손잡이를 옆으로 밀 때 굴대 층 사이 응력(실제 단면에서 잼)
    sh = shaft_stress()
    rows.append(K.row("손잡이를 옆으로 {n} N 밀 때 굴대 층 사이 응력이 {m} N/mm² 미만".replace("{n}", f"{PUSH_N:g}").replace("{m}", f"{SHAFT_SIGMA_MAX:g}"),
                      sh["sigma"] < SHAFT_SIGMA_MAX,
                      f"웜은 세워서 뽑아 층이 굴대를 가로질러요. 받침 팔 바깥 면에서 손잡이 몸까지 드러난 굴대를 입체에서 잘라 재면 가장 가는 곳은 팔 바깥 면에서 {sh['x'] - ARM_OUT:.1f} mm 떨어진 곳, 지름 {sh['d']:.2f} mm "
                      f"(굽힘 단면 계수 {sh['Z']:.1f} mm³). 손이 닿는 꼬치 끝까지 {sh['arm']:.1f} mm 라서 {PUSH_N:g} N 으로 옆으로 밀면 굽힘 {sh['M']:.0f} N·mm, 응력 {sh['sigma']:.1f} N/mm² "
                      f"(기준 {SHAFT_SIGMA_MAX:g} 미만, 층 사이 견딤 약 20)"))
    return rows


# ═════════════════ 그림 ═════════════════
TH0 = 30.0                       # 그림에 쓰는 손잡이 각(오른쪽에서 보아 반시계, 맨 위에서 앞으로 30°)


def _front(m):
    """앞에서 본 모습(x, y)"""
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


@lru_cache(None)
def _views():
    S = statics()
    mv = movers(TH0)
    items = [(k, v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")]
    return {k: _front(v) for k, v in items}, {k: _side(v) for k, v in items}


SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#dbe3ec", "#64748b")


def _draw_front(f, fr):
    f.printed(fr["bracket"], 0.9)
    f.path(fr["skR"], *SKC, 0.8, 0.5)
    f.path(fr["skL"], *SKC, 0.8, 0.5)
    f.printed(fr["gear"], 0.95)
    f.path(fr["ring"], *RINGC, 1.0)
    f.skewer_end(XG, YG, "", 0)
    f.printed(fr["capR"], 0.95)
    f.printed(fr["capL"], 0.95)
    f.printed(fr["worm"], 0.95, "hp2")
    f.path(fr["knob"], *SKC, 0.9)


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 640)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 회청 = 멈춤 고리. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    # ── 앞에서 ──
    sc = 3.0
    f.at(250, 575, sc)
    f.text(f.xy(5, 0)[0], 80, "앞에서 본 모습", "t", px=True)
    f.board(cols=("E", "R"), rows=(2, 14))
    _draw_front(f, fr)
    f.skewer_end(XF, YF, HOLE_FIX, dy=-8.5)
    f.text(XG + 6, YG - 7, HOLE_G, "hn", "start")
    for sx, h in zip((-1, 1), HOLE_CAP):
        f.text(sx * CAP_X, CAP_Y1 + 3, h, "hn")
    f.arc_arrow(XG, YG, RG_TIP + 4, 230, 160)
    f.text(XG, 12, "웜기어: 앞에서 보아 시계 방향(빨간 화살표)", "s")
    f.label(-14, YW + 10, -62, 150, "웜(나사, 손잡이와 한 몸)", "start", "s")
    f.label(-CAP_X, CAP_Y1 - 3, -62, 140, "덮개(2개)", "start", "s")
    f.label(-ARM_IN - 6, ARM_Y0 + 3, -62, 98, "받침 팔(반달 홈)", "start", "s")
    f.label(4, 52, -62, 27, f"받침 판({HOLE_FIX}·{HOLE_G} 꼬치)", "start", "s")
    f.label(CR_X1 + 3, YW + KNOB_R * math.cos(math.radians(TH0)), 50, 152, "손잡이 꼬치", "start", "s")
    # ── 왼쪽 옆 ──
    f.at(650, 575, sc)
    f.text(f.xy(25, 0)[0], 80, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 22, 0, 158), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["bracket"], 0.9)
    for k in ("skF", "skG", "skL"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["gear"], 0.9)
    f.path(sd["ring"], *RINGC, 1.0)
    f.printed(sd["worm"], 0.8, "hp2")
    f.printed(sd["capL"], 0.9)
    f.path(sd["knob"], *SKC, 0.9)
    f.line(-3, YG, 45, YG, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    X, Y = f.xy(ZW, YW)
    f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="3.5" fill="#2563eb"/>')
    f.label(ZW + 1, YW - 1, 62, 104, "웜 축(옆으로, 파란 점)", "start", "s")
    f.label(40, YG, 62, 72, "웜기어 축(앞뒤, 파란 점선)", "start", "s")
    f.label(ZW, YG + RG - 3, 62, 90, "웜기어(이 30개)", "start", "s")
    f.label(ARM_Z1 - 2, CAP_Y1 - 4, 62, 140, f"덮개 + {SK_CAP} mm 꼬치", "start", "s")
    f.dimension(0, 30, ZW, 30, f"{ZW:g}", off=(0, -6))
    f.dimension(-10, YG, -10, YW, f"{CD:g}", off=(-18, 4))
    f.text(-3, 16, "뒤판", "s")
    lines = [f"꼬치: {SK_G} mm 는 {HOLE_G}(웜기어 축), {SK_FIX} mm 는 {HOLE_FIX}(받침 고정), {SK_CAP} mm 2개는 {HOLE_CAP[0]}·{HOLE_CAP[1]}(덮개), {KNOB_LEN} mm 는 손잡이. 멈춤 고리 2 mm 1개.",
             "손잡이를 오른쪽에서 보아 반시계로 한 바퀴 돌리면 웜기어가 시계 방향으로 이 1개(12°)만큼 돌아요. 30바퀴에 한 바퀴(1 : 30).",
             "웜기어를 손으로 돌려도 웜은 돌지 않아요(스스로 잠김). 받침 하나가 두 축(직각)을 함께 잡아 맞물림이 어긋나지 않아요."]
    for i, ln in enumerate(lines):
        f.text(20, 572 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # ── 웜기어 ──
    f.at(160, 250, 2.4)
    title(160, 66, "웜기어 앞에서 (1개)")
    f.printed(_front(gear_local()))
    f.path(circ(RG, 192), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.dimension(-RG_TIP, -RG_TIP - 6, RG_TIP, -RG_TIP - 6, f"이끝 Ø{2 * RG_TIP:g}", off=(0, 16))
    f.text(0, RG_TIP + 5, f"이 {NG}개, 모듈(이 크기) {MOD:g}, 파란 점선 = 피치원 Ø{2 * RG:g}", "s")
    f.label(1.5, -1.5, 30, -52, f"꼬치 도는 구멍 Ø{K.TURN_D:g}", "start", "s")
    # ── 웜 ──
    f.at(400, 230, 3.0)
    title(510, 66, "웜 + 손잡이 옆에서 (1개, 한 몸)")
    f.printed(_front(worm_local()))
    f.path(K.fit_hole(KNOB_R, 0).intersection(box(KNOB_R - 3, -3, KNOB_R + 3, 3)), "none", "none", 0)
    f.dimension(XL, -RW_TIP - 5, X_JR0, -RW_TIP - 5, f"나사 {X_JR0 - XL:.1f}", off=(0, 15))
    f.dimension(X_LJ, -8, XL, -8, f"굴대 Ø{2 * J_R:g}", off=(0, 15))
    f.dimension(-RW_TIP - 3, -RW_TIP, -RW_TIP - 3, RW_TIP, f"Ø{2 * RW_TIP:g}", off=(-22, 4))
    f.label(CR_X1 - 1, KNOB_R, CR_X1 + 8, KNOB_R + 6, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(깊이 {CR_X1 - KNOB_X0:g})", "start", "s")
    f.label(XC - 4, -3.5, XC + 2, -24, "45° 원뿔: 팔의 원뿔 자리에 앉음", "start", "s")
    f.text(-6, RW_TIP + 6, f"왼나사 1줄, 한 바퀴에 {P_AX:.2f} mm 나아감", "s")
    # ── 이 확대 ──
    title(860, 66, "맞물린 곳 확대(가운데 면에서 자름)")
    zx, zs = 860, 8.5
    gsec = K.D.man_slice(gear_teeth_asm(0.0), ZW).intersection(box(-11, YG + 32, 11, YG + 40))
    wsec = K.D.man_slice(tf(worm_teeth_asm(0.0), [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, -ZW]]), 0.0).intersection(box(-11, YW - 13, 11, YW - 4))
    f.at(zx, 110 + zs * (YW - 4), zs)
    f.printed(wsec, 0.95, "hp2")
    f.printed(gsec, 0.95)
    f.text(0, YW - 3.2, "웜(축을 지나게 자른 모습)", "s")
    f.text(0, YG + 30.3, "웜기어 이", "s")
    f.text(0, YG + 28.0, "웜 나사산 옆면: 왼쪽 20°, 오른쪽 45°", "s")
    f.text(0, YG + 26.0, f"이 사이 틈 한쪽 {CLR:g} mm, 이끝 두께", "s")
    gmin, _, wtip, _ = _tip_widths()
    f.text(0, YG + 24.0, f"웜 {wtip:.1f} · 웜기어 {gmin:.1f} mm 이상", "s")
    # ── 받침 ──
    f.at(150, 720, 2.2)
    title(150, 470, "받침 앞에서 (1개)")
    fb = affinity.translate(_front(bracket_asm()), 0, -PL_Y0)
    f.printed(fb)
    f.path(K.fit_hole(XG, YG - PL_Y0), "#ffffff", "#9a3412", 1.0)
    f.path(K.fit_hole(XF, YF - PL_Y0), "none", "#9a3412", 1.0, dash="2 2")
    f.dimension(-ARM_OUT, -5, ARM_OUT, -5, f"{2 * ARM_OUT:g}", off=(0, 14))
    f.dimension(ARM_OUT + 4, 0, ARM_OUT + 4, YW - PL_Y0, f"{YW - PL_Y0:g}", off=(20, 4))
    f.label(2, YG - PL_Y0, 14, YG - PL_Y0 + 8, f"{HOLE_G} Ø{K.FIT_D:g}", "start", "s")
    f.label(2, YF - PL_Y0, 14, YF - PL_Y0 - 6, f"{HOLE_FIX}(막힘)", "start", "s")
    # ── 받침 옆 ──
    f.at(330, 720, 2.2)
    title(380, 470, "받침 왼쪽 옆 (뽑을 때 왼쪽이 바닥)")
    f.printed(affinity.translate(_side(bracket_asm()), 0, -PL_Y0))
    f.dimension(0, YW - PL_Y0 + 5, ARM_Z1, YW - PL_Y0 + 5, f"{ARM_Z1:g}", off=(0, -6))
    f.label(ZW + 3, YW - PL_Y0 - 1, ZW + 12, YW - PL_Y0 - 22, f"반달 홈 Ø{2 * BORE_R:g}(위가 뾰족)", "start", "s")
    # ── 덮개 ──
    f.at(600, 690, 3.0)
    title(640, 470, "덮개 옆 (2개)")
    cs_ = affinity.translate(_side(cap_asm(1)), 0, -CAP_Y0)
    f.printed(cs_)
    f.dimension(0, CAP_Y1 - CAP_Y0 + 4, ARM_Z1, CAP_Y1 - CAP_Y0 + 4, f"{ARM_Z1:g}", off=(0, -6))
    f.dimension(ARM_Z1 + 4, 0, ARM_Z1 + 4, CAP_Y1 - CAP_Y0, f"{CAP_Y1 - CAP_Y0:g}", off=(18, 4))
    f.text(ZW, -6, "반달 홈(아래를 봐요)", "s")
    f.text(ZW, CAP_Y1 - CAP_Y0 + 14, f"꼬치 구멍 Ø{K.FIT_D:g} 깊이 {CAP_HOLE_Z1:g}(뒤에서)", "s")
    # ── 웜 뽑는 자세 ──
    f.at(900, 830, 2.6)
    title(900, 470, "웜 뽑는 자세")
    f.printed(K.D.man_project(tf(worm_print(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])))
    htot = worm_print().bounding_box()[5]
    f.dimension(KNOB_R + PAD_R - 8, 0, KNOB_R + PAD_R - 8, htot, f"{htot:.1f}", off=(18, 4))
    f.text(0, -6, "손잡이 바깥 면이 바닥", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_G} mm 1개({HOLE_G}), {SK_FIX} mm 1개({HOLE_FIX}), {SK_CAP} mm 2개({HOLE_CAP[0]}·{HOLE_CAP[1]}), {KNOB_LEN} mm 1개(손잡이)",
             "멈춤 고리(공용) 2 mm 1개(웜기어 앞). 더 살 것: 없음.",
             "뽑을 부품: 웜(손잡이 한 몸)·웜기어·받침 각 1개, 덮개 2개. 모두 서포트 없이 뽑아요(웜은 세워서, 브림을 켜요)."]
    for i, ln in enumerate(rows_):
        f.text(30, 846 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-68, 5.5, 78, K.BASE_TOP)
    br, gr, ring, wm, kn = fr["bracket"], fr["gear"], fr["ring"], fr["worm"], fr["knob"]
    caps = unary_union([fr["capL"], fr["capR"]])
    g_stack = [("뒤판", K.BOARD_T, "board"), ("받침 판", PL_T + BOSS_T, "old"), ("웜기어", G_ZF - G_Z0, "new"), ("", GAP_RING, "gap"), ("멈춤 고리", RING_T, "ring")]
    steps = [
        dict(cap=f"받침을 {HOLE_G}·{HOLE_FIX} 에 대고 {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로, {SK_G} mm 꼬치를 {HOLE_G} 로 밀어 넣어요.",
             new=[br], old=[base], sk=[HOLE_FIX, HOLE_G],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 판", PL_T + BOSS_T, "new"), ("앞으로", SK_G - K.BOARD_T - PL_T - BOSS_T, "gap")], stack_title=f"{HOLE_G} 꼬치 옆모습({SK_G} mm)"),
        dict(cap="웜기어를 꼬치에 끼우고 2 mm 멈춤 고리를 0.2 mm 띄워 끼워요.",
             new=[gr, ring], old=[base, br], sk_old=[HOLE_FIX, HOLE_G], stack=g_stack, stack_title=f"{HOLE_G} 꼬치 옆모습"),
        dict(cap="웜을 위에서 내려 양 끝 굴대를 두 팔의 반달 홈에 얹어요. 나사산이 웜기어 이 사이로 들어가요.",
             new=[wm], old=[base, br, gr, ring], sk_old=[HOLE_FIX, HOLE_G], arrows=[(-10, YW + 30, -10, YW + 14)]),
        dict(cap=f"덮개 두 개를 홈이 아래를 보게 팔 위에 얹고 {SK_CAP} mm 꼬치를 뒤에서 {HOLE_CAP[0]}·{HOLE_CAP[1]} 로 끝까지 넣어요.",
             new=[caps], old=[base, br, gr, ring, wm], sk=list(HOLE_CAP), sk_old=[HOLE_FIX, HOLE_G],
             stack=[("뒤판", K.BOARD_T, "board"), (f"덮개(꼬치는 속 {SK_CAP - K.BOARD_T:g} mm 까지)", ARM_Z1, "new")], stack_title=f"덮개 꼬치 옆모습({SK_CAP} mm)"),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아요.",
             new=[kn], old=[base, br, gr, ring, wm, caps], sk_old=[HOLE_FIX, HOLE_G] + list(HOLE_CAP)),
        dict(cap="손잡이를 오른쪽에서 보아 반시계로 돌려요. 웜 1바퀴에 웜기어가 시계 방향으로 이 1개(12°)만큼 돌아요.",
             old=[base, br, gr, ring, wm, caps, kn], sk_old=[HOLE_FIX, HOLE_G] + list(HOLE_CAP), spin=[(XG, YG, RG_TIP + 4, 230, 160)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "R"), rows=(2, 14), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로."""
    th = TH0
    return dict(
        turn=0,
        view=dict(az=-35, el=22, zoom=1.6),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_G} mm 1개, {SK_FIX} mm 1개, {SK_CAP} mm 2개, {KNOB_LEN} mm 1개. 이번에는 나사처럼 생긴 웜이 웜기어를 돌려요.", add=[]),
            dict(text=f"받침의 넓은 판을 뒤판 앞면에 대고 판의 꼬치 구멍을 {HOLE_G}·{HOLE_FIX} 구멍에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 끝까지 넣어요.",
                 add=[dict(kind="print", file="031-bracket.stl", solid=bracket_asm()),
                      dict(kind="skewer", len=SK_FIX, at=HOLE_FIX, solid=skewer_fix())]),
            dict(text=f"{SK_G} mm 꼬치를 뒤에서 {HOLE_G} 로 밀어 받침 판을 지나게 해요. 뒤끝은 뒤판 뒷면과 같게 해요. 웜기어의 축이 돼요.",
                 add=[dict(kind="skewer", len=SK_G, at=HOLE_G, solid=skewer_G())]),
            dict(text="웜기어를 꼬치에 끼워 판에 볼록하게 솟은 둥근 고리 모양에 닿게 해요. 앞에서 2 mm 멈춤 고리를 끼워 종이 한 장만큼 띄워요.",
                 add=[dict(kind="print", file="031-gear.stl", solid=gear_asm(phi_of(th))),
                      dict(kind="ring", t=2, solid=ring_G())]),
            dict(text="웜을 손잡이가 오른쪽에 오게 들고 위에서 내려, 양 끝의 굴대(웜 양 끝에 달린 가는 막대 부분)를 두 팔의 반달 홈에 얹어요. 나사산이 웜기어 이 사이로 들어가야 해요(안 들어가면 손잡이를 조금 돌려요).",
                 add=[dict(kind="print", file="031-worm.stl", solid=worm_asm(th))]),
            dict(text=f"덮개 두 개를 홈이 아래를 보게 두 팔 위에 얹어요. {SK_CAP} mm 꼬치를 뒤에서 {HOLE_CAP[0]}·{HOLE_CAP[1]} 로 밀어 덮개 속 끝까지 넣어요.",
                 add=[dict(kind="print", file="031-cap.stl", solid=cap_asm(-1)),
                      dict(kind="print", file="031-cap.stl", solid=cap_asm(1)),
                      dict(kind="skewer", len=SK_CAP, at=HOLE_CAP[0], solid=skewer_cap(-1)),
                      dict(kind="skewer", len=SK_CAP, at=HOLE_CAP[1], solid=skewer_cap(1))]),
            dict(text=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text="손잡이를 오른쪽에서 보아 반시계로 돌려요. 웜 1바퀴에 웜기어가 시계 방향으로 이 1개(12°)만큼 돌아요. 30바퀴 돌려 웜기어가 한 바퀴 도는지 세어 보고, 웜기어를 손으로 돌려 웜이 도는지도 봐요.", add=[]),
        ])
