# 025 베벨기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m025.ts, 설계표 docs/mm507-sheets/025.md 를 따라 만듦.
# 같은 크기 베벨기어(마이터, 이 20개) 두 개가 직각으로 맞물려 1 : 1 로 돈다.
#   위 기어 A(축이 위아래, 손잡이로 돌림) — 굴대(Ø6)·손잡이와 한 몸(「도는 몸」). 굴대가 받침 팔의 앞이 트인 홈에 들어가고,
#     손잡이 허브가 팔 윗면에 얹혀 높이가 정해진다(마찰로 매달지 않음). 홈 앞을 가로 꼬치(15 mm)로 막아 굴대가 빠지지 않는다.
#   뒤 기어 B(축이 앞뒤 = 뒤판에 수직) — L6 꼬치 둘레를 돈다.
#   두 축은 받침 하나(뒤판에 L6·L9 꼬치로 고정)가 정확히 잡아서 두 원뿔 꼭짓점이 한 점(L6 앞 30 mm)에서 만난다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 기어 자체 좌표: 축 = +w(꼭짓점 O 에서 기어 쪽으로), 꼭짓점 O 가 원점.
# 이 모양: 트레드골드 근사(뒷원뿔 위에 등가 평기어(인벌류트)의 이를 그리고, 꼭짓점을 향해 곧게 줄여 감).
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 25
NAME = "베벨기어"
MODEL = "m025"

DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
# 기어(모델: 이 20개, 모듈 0.038 단위 × 50 = 1.9 mm, 피치 반지름 19 mm, 이 폭 0.24 단위)
ZT = 20                          # 잇수(두 기어 같음 → 속도비 1 : 1)
MOD = 1.9                        # 모듈(뒤끝 = 바깥 큰 쪽에서)
RP = ZT * MOD / 2                # 피치 반지름 19
DELTA = 45.0 * DEG               # 피치 원뿔 반각(마이터: 두 축 90° 의 절반)
AO = RP / math.sin(DELTA)        # 원뿔 거리(꼭짓점 ~ 바깥 피치원) 26.87
FACE = 9.0                       # 이 폭(원뿔 모선 방향) — 꼭짓점 쪽 이끝이 0.8 mm 보다 가늘어지지 않게
S_TOE = (AO - FACE) / AO         # 안쪽 끝(꼭짓점 쪽) 줄임 비 0.665
ALPHA = 20.0 * DEG               # 압력각
ADD = 0.85 * MOD                 # 이끝 높이(보통 1.0 모듈보다 낮춰 이끝을 두껍게 — 0.4 mm 노즐)
DED = 1.25 * MOD                 # 이뿌리 깊이
BL = 0.30                        # 뒤끝 피치원에서 이 두께를 줄인 양(틈, 두 기어 합 0.6)
RV = RP / math.cos(DELTA)        # 등가 평기어 반지름(뒷원뿔 길이) 26.87
WQ = RP / math.tan(DELTA) + RP * math.tan(DELTA)   # 뒷원뿔 꼭짓점의 축 위치 38
W_B = 23.0                       # 기어 뒷면(축 방향, 꼭짓점에서)
HUB_R = 6.0                      # 허브 반지름
HUB_W0 = 11.0                    # 허브 앞면(축 방향)
LH_N, LH_D, LH_R = 6, 4.2, 7.6   # 가벼움 구멍(6개, 지름 4.2, 축에서 7.6) — 돌 때 잘 보이는 표시도 돼요
ROOT_ANG = DELTA - math.atan(DED / AO)    # 이뿌리 원뿔 반각
TIP_ANG = DELTA + math.atan(ADD / AO)     # 이끝 원뿔 반각

# 구멍·축 자리
HOLE_B = "L6"                    # 기어 B 꼬치(앞뒤 축) — 모델 꼭짓점 (15, 67.5) 에 가장 가까운 구멍
HOLE_FIX = "L9"                  # 받침 고정 꼬치
XB, YB = K.hole(HOLE_B)          # (10, 70)
XF, YF = K.hole(HOLE_FIX)        # (10, 100)

# 받침(뒤판에 붙는 판 + 위에서 앞으로 뻗은 팔)
PL_T = 6.0                       # 판 두께(뒤판 앞면 0 ~ 6)
PL_W = 14.0                      # 판·팔 너비(x)
PL_Y0 = 61.0                     # 판 아래 끝
BOSS_R, BOSS_T = 6.0, 1.0        # 판 앞면 B 꼬치 둘레 돋을 고리(B 뒷면이 여기에만 닿아 돌아요)
ZA = PL_T + BOSS_T + W_B         # 꼭짓점의 앞뒤 자리 = 세로 축의 z (30)
YA_BACK = YB + W_B               # 기어 A 뒷면 높이 93
GAP_A = 0.3                      # 기어 A 뒷면 ↔ 팔 아랫면(손잡이 허브가 팔 윗면에 얹혔을 때)
ARM_Y0 = YA_BACK + GAP_A         # 팔 아랫면 93.3
ARM_T = 12.0                     # 팔 두께(세로 구멍 길이)
ARM_Y1 = ARM_Y0 + ARM_T          # 팔 윗면 105.3
ARM_YC = (ARM_Y0 + ARM_Y1) / 2   # 팔 가운데 높이(가로 꼬치 자리)
SHAFT_D = 6.0                    # 굴대 지름(기어 A·손잡이와 한 몸)
BORE_D = SHAFT_D + 0.4           # 팔 홈 폭(한쪽 0.2) — 뒤는 반원, 앞으로 트여 있어요
PIN_LEN = 15                     # 홈 앞을 막는 가로 꼬치(팔 폭 14 를 지나요)
PIN_Z = ZA + BORE_D / 2 + K.SKEWER_D / 2   # 가로 꼬치 가운데(꼬치 뒷면이 홈 반원과 같은 자리: 굴대와 한쪽 0.2)
ARM_Z1 = PIN_Z + K.FIT_D / 2 + 2.5         # 팔 앞끝
FIX_DEPTH = 19.0                 # L9 꼬치가 팔 속으로 들어가는 앞끝 z

# 손잡이(크랭크) + 굴대(한 몸)
CR_HUB_R = 7.0
CR_H = 10.0                      # 허브 높이(팔 윗면 ~)
CR_ARM_T = 5.0                   # 팔 판 두께(맨 위)
CR_ARM_W = 12.0
KNOB_R = 20.0                    # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 mm 이상)
PAD_R = 6.0
PAD_H = 8.0                      # 손잡이 꼬치 돋을 높이(위에서 아래로)
KNOB_FLOOR = 2.0                 # 손잡이 꼬치 구멍 바닥 두께
KNOB_LEN = 30                    # 손잡이 꼬치
CR_Y0 = ARM_Y1                   # 손잡이 허브 아랫면(팔 윗면에 얹힘)
CR_Y1 = CR_Y0 + CR_H             # 맨 위 115.3
SHAFT_Y0 = YA_BACK - 0.5         # 굴대 아래끝(기어 A 허브 속으로 0.5 mm 들어가 한 몸)

# 꼬치
SK_B = 30                        # L6: 뒤판 6 + 판 6 + 돋을 1 + 기어 B + 고리, 앞끝 z 24
SK_FIX = 25                      # L9: 뒤판 6 + 판 + 팔 속, 앞끝 z 19
RING_T = 2.0
GAP_B = 0.2                      # 기어 B 허브 앞면 ↔ 앞 고리
B_HUB_FRONT_Z = ZA - HUB_W0      # 19
RING_Z0 = B_HUB_FRONT_Z + GAP_B  # 19.2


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


def cyl_y(x, z, y0, y1, r, seg=48):
    """y 방향(위아래) 원기둥"""
    return tf(mf.Manifold.cylinder(y1 - y0, r, r, seg), [[1, 0, 0, x], [0, 0, 1, y0], [0, -1, 0, z]])


def teardrop_flat(cx, cy, r):
    """+y 쪽(뽑을 때 위)이 45° 로 좁아지다 원 꼭대기 높이에서 평평하게 끝나는 구멍 — 받침 없이 뽑고, 꼬치가 닿는 둘레는 원과 같아요"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


def slot_shape():
    """받침 팔의 굴대 홈(x, z): 뒤는 반원(굴대 자리), 앞으로 팔 끝까지 트임"""
    r = BORE_D / 2
    return unary_union([Point(XB, ZA).buffer(r, 64), box(XB - r, ZA, XB + r, ARM_Z1 + 1.0)])


# ═════════════════ 베벨 이 ═════════════════
def _inv(a):
    return math.tan(a) - a


RB_V = RV * math.cos(ALPHA)      # 등가 평기어 기초원
RA_V = RV + ADD
RF_V = RV - DED
STEP_V = 2 * math.pi * math.cos(DELTA) / ZT   # 등가 평기어 위 한 이 각


def _psi(r, bl=BL):
    """등가 평기어에서 이 가운데로부터 잇면까지 각(라디안)"""
    s = math.pi * MOD / 2 - bl
    r = max(r, RB_V)
    return s / (2 * RV) + _inv(ALPHA) - _inv(math.acos(min(1.0, RB_V / r)))


def heel_outline(bl=BL, n_flank=12, n_root=5, n_tip=4):
    """뒤끝 이 윤곽: [(rv, ψ)] (ψ = 등가 평기어 각, 한 바퀴 이어서)"""
    r0 = max(RF_V, RB_V)
    radii = np.linspace(r0, RA_V, n_flank)
    pts = []
    for k in range(ZT):
        c = STEP_V * k
        if RF_V < RB_V:
            pts.append((RF_V, c - _psi(RB_V, bl)))
        pts += [(r, c - _psi(r, bl)) for r in radii]
        pa = _psi(RA_V, bl)
        pts += [(RA_V, c + t) for t in np.linspace(-pa, pa, n_tip + 2)[1:-1]]
        pts += [(r, c + _psi(r, bl)) for r in radii[::-1]]
        if RF_V < RB_V:
            pts.append((RF_V, c + _psi(RB_V, bl)))
        a0, a1 = c + _psi(r0, bl), c + STEP_V - _psi(r0, bl)
        pts += [(RF_V, a) for a in np.linspace(a0, a1, n_root + 2)[1:-1]]
    return pts


def _to3(rv, psi):
    """등가 평기어 (rv, ψ) → 기어 좌표 (x, y, w): 뒷원뿔 위의 점"""
    th = psi / math.cos(DELTA)
    r = rv * math.cos(DELTA)
    return (r * math.cos(th), r * math.sin(th), WQ - rv * math.sin(DELTA))


@lru_cache(None)
def tooth_body(bl=BL):
    """이가 난 원뿔대: 뒤끝 뒷원뿔 ~ 안쪽 끝 뒷원뿔(줄임 S_TOE), 가운데까지 꽉 참"""
    H = np.array([_to3(r, p) for r, p in heel_outline(bl)])
    n = len(H)
    T = H * S_TOE
    V = np.vstack([H, T, [[0.0, 0.0, WQ]], [[0.0, 0.0, WQ * S_TOE]]])
    qh, qt = 2 * n, 2 * n + 1
    F = []
    for i in range(n):
        j = (i + 1) % n
        F += [(i, n + j, j), (i, n + i, n + j), (qh, i, j), (qt, n + j, n + i)]
    F = np.array(F, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=F[:, ::-1].copy()))
    return m


def _hub():
    return mf.Manifold.cylinder(W_B - HUB_W0, HUB_R, HUB_R, 64).translate((0, 0, HUB_W0))


def _light_holes():
    out = None
    for k in range(LH_N):
        a = 2 * math.pi * (k + 0.5) / LH_N
        c = mf.Manifold.cylinder(W_B + 2, LH_D / 2, LH_D / 2, 32).translate((LH_R * math.cos(a), LH_R * math.sin(a), -1.0))
        out = c if out is None else out + c
    return out


@lru_cache(None)
def gear_local(kind):
    """기어 좌표의 기어(축 +w, 꼭짓점 원점). kind = 'A'(가운데 꽉 참 — 굴대와 한 몸) / 'B'(꼬치 도는 구멍, 뚫림)"""
    m = tooth_body() + _hub()
    m = m ^ mf.Manifold.cylinder(W_B + 1, 40, 40, 96).translate((0, 0, -1.0))   # w ≤ W_B 로 자름(뒷면 평평)
    m = m - _light_holes()
    if kind == "B":
        m = m - K.prism(K.turn_hole(), -1, W_B + 1)
    return m


def gear_print(kind):
    """뽑는 자세: 뒷면이 바닥(z = 0), 이가 위로(꼭짓점 쪽이 위). B 만 따로 뽑아요(A 는 도는 몸의 한 부분)"""
    return tf(gear_local(kind), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, W_B]])


# 기어를 조립 자리로: A 는 기어 축 +w → 세계 +y, B 는 +w → 세계 −z. 꼭짓점 = (XB, YB, ZA)
HALF = 180.0 / ZT                # 반 피치(도): B 의 이가 A 의 이골에 오게


def gear_A(theta=0.0, lift=0.0):
    """A: 위에서 보아 반시계로 theta(도) 돈 자세. lift = 밀려 올라간 양"""
    m = gear_local("A").rotate((0, 0, theta))
    return tf(m, [[1, 0, 0, XB], [0, 0, 1, YB + lift], [0, -1, 0, ZA]])


def gear_B(theta=0.0, fwd=0.0):
    """B: A 가 theta 돌 때의 자세(앞에서 보아 반시계로 theta). fwd = 앞으로 밀려 나온 양"""
    m = gear_local("B").rotate((0, 0, -theta + HALF))
    return tf(m, [[1, 0, 0, XB], [0, -1, 0, YB], [0, 0, -1, ZA + fwd]])


# ═════════════════ 받침(판 + 팔, 한 몸) ═════════════════
def bracket_asm():
    """조립 자리 그대로. 뽑는 자세도 같음(뒤판에 닿는 면 z = 0 이 바닥, 팔이 위로 섬)"""
    x0, x1 = XB - PL_W / 2, XB + PL_W / 2
    m = bx(x0, x1, PL_Y0, ARM_Y1, 0.0, PL_T)                                    # 판
    m = m + cyl_z(XB, YB, PL_T - 0.01, PL_T + BOSS_T, BOSS_R, 64)               # 돋을 고리
    m = m + bx(x0, x1, ARM_Y0, ARM_Y1, 0.0, ARM_Z1)                             # 팔
    m = m - cyl_z(XB, YB, -1.0, PL_T + BOSS_T + 1.0, K.FIT_D / 2, 48)            # L6 꼬치(꼭 끼움)
    m = m - cyl_z(XF, YF, -1.0, FIX_DEPTH + 0.5, K.FIT_D / 2, 48)               # L9 꼬치(꼭 끼움, 막힘)
    slot = K.prism(slot_shape(), -ARM_Y1 - 1.0, -ARM_Y0 + 1.0)                  # (x, z, −y) — 뽑을 때 위(+z)로 트임
    m = m - tf(slot, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    pin = K.prism(teardrop_flat(ARM_YC, PIN_Z, K.FIT_D / 2), x0 - 1.0, x1 + 1.0)  # (y, z, x) — 가로 꼬치 구멍(꼭 끼움), 뽑을 때 위가 좁아짐
    m = m - tf(pin, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m


def bracket_print():
    return bracket_asm().translate((-XB, -(PL_Y0 + ARM_Y1) / 2, 0.0))


# ═════════════════ 손잡이 + 굴대(한 몸) ═════════════════
def crank_local():
    """손잡이 좌표: (u, v) = 축에서 잰 가로 자리, h = 높이(조립 y). 손잡이 꼬치 구멍은 +u 쪽. 굴대(팔 홈 속)까지"""
    arm = LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48)
    m = K.prism(circ(CR_HUB_R, 64), CR_Y0, CR_Y1)
    m = m + K.prism(arm, CR_Y1 - CR_ARM_T, CR_Y1)
    m = m + K.prism(circ(PAD_R, 64, KNOB_R, 0), CR_Y1 - PAD_H, CR_Y1)
    m = m - K.prism(K.fit_hole(KNOB_R, 0), CR_Y1 - PAD_H + KNOB_FLOOR, CR_Y1 + 1.0)
    shaft = K.prism(circ(SHAFT_D / 2, 64), SHAFT_Y0, CR_Y0 + 0.5)               # 둥근 굴대(팔 홈 속, 아래끝은 기어 A 허브 속)
    return m + shaft


@lru_cache(None)
def rotor_local():
    """도는 몸 = 기어 A + 굴대 + 손잡이(한 몸). 손잡이 좌표"""
    return crank_local() + gear_local("A").translate((0.0, 0.0, YB))


def rotor_print():
    """뽑는 자세: 손잡이 윗면이 바닥, 굴대가 위로 서고 맨 위에 기어 A(이가 위). 기어 A 뒷면(평평한 원판)만 서포트로 받쳐요"""
    return tf(rotor_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CR_Y1]])


def _place_v(m, theta, lift=0.0):
    """세로 축 부품(손잡이 좌표) → 조립 자리. theta = 위에서 보아 반시계 각(도)"""
    return tf(m.rotate((0, 0, theta)), [[1, 0, 0, XB], [0, 0, 1, lift], [0, -1, 0, ZA]])


def crank_asm(theta=0.0, lift=0.0):
    return _place_v(crank_local(), theta, lift)


def rotor_asm(theta=0.0, lift=0.0):
    return _place_v(rotor_local(), theta, lift)


def knob_skewer(theta=0.0, lift=0.0):
    y0 = CR_Y1 - PAD_H + KNOB_FLOOR
    return _place_v(mf.Manifold.cylinder(float(KNOB_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((KNOB_R, 0, y0)), theta, lift)


# ═════════════════ 꼬치·고리·무대 ═════════════════
def skewer_B():
    return cyl_z(XB, YB, -K.BOARD_T, SK_B - K.BOARD_T, K.SKEWER_D / 2)


def skewer_fix():
    return cyl_z(XF, YF, -K.BOARD_T, SK_FIX - K.BOARD_T, K.SKEWER_D / 2)


def pin_skewer():
    """홈 앞을 막는 가로 꼬치(x 방향)"""
    return tf(mf.Manifold.cylinder(float(PIN_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 32),
              [[0, 0, 1, XB - PIN_LEN / 2], [1, 0, 0, ARM_YC], [0, 1, 0, PIN_Z]])


def ring_B():
    return (cyl_z(XB, YB, RING_Z0, RING_Z0 + RING_T, K.RING_OD / 2)
            - cyl_z(XB, YB, RING_Z0 - 1, RING_Z0 + RING_T + 1, K.RING_D / 2))


def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0) - cyl_z(XB, YB, -7, 1, K.FIT_D / 2) - cyl_z(XF, YF, -7, 1, K.FIT_D / 2)
    return dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=bracket_asm(),
                skB=skewer_B(), skF=skewer_fix(), ring=ring_B(), pin=pin_skewer())


def movers(theta, lift=0.0, fwd=0.0):
    """gearA 와 crank(굴대 포함)는 한 몸(도는 몸)이지만 그림에서 따로 칠하려고 나눠 둬요"""
    return dict(gearA=gear_A(theta, lift), gearB=gear_B(theta, fwd), crank=crank_asm(theta, lift), knob=knob_skewer(theta, lift))


ONE_BODY = {("gearA", "crank")}   # 한 몸(도는 몸)이라 겹침 검사에서 빼요


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="025-rotor.stl", label="위 베벨기어 A(이 20개) + 굴대(기어와 손잡이를 잇는 굵은 막대) + 손잡이(한 몸, 「도는 몸」)", count=1, make=rotor_print,
         pose="손잡이 윗면을 바닥에 놓고 굴대가 위로, 기어 A 의 이가 맨 위를 보게 뽑아요. 기어 A 의 평평한 뒷면(지름 30 mm 쯤)이 공중에 떠서, 출력할 때 밑을 받쳐 주는 임시 기둥(서포트)을 세워야 해요. 서포트를 켜서 뽑아요(이 쪽에는 서포트가 안 닿아요)"),
    dict(file="025-gear-b.stl", label="뒤 베벨기어 B(이 20개, 가운데 꼬치 구멍)", count=1, make=lambda: gear_print("B"),
         pose="평평한 뒷면을 바닥에 놓고 이가 위를 보게 뽑아요. 뒷면 둘레는 45° 비탈이라 서포트 없이 뽑혀요"),
    dict(file="025-bracket.stl", label="받침(뒤판에 붙는 판 + 앞으로 뻗은 팔, 한 몸)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 팔이 위로 서게 뽑아요. 팔의 굴대 홈은 위로 트였고 가로 꼬치 구멍은 위가 좁아지는 모양이라 서포트 없음"),
]
SKEWERS = [
    dict(len=SK_B, count=1, use="기어 B 축(뒤판 L6 → 받침 판 → 기어 B → 앞 고리)", at=[HOLE_B]),
    dict(len=SK_FIX, count=1, use="받침 고정(뒤판 L9 → 받침 팔 속)", at=[HOLE_FIX]),
    dict(len=PIN_LEN, count=1, use="받침 팔 홈 앞을 막는 가로 꼬치(굴대가 앞으로 빠지지 않게)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 위에서 꽂음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []

GUIDE = dict(
    principle="베벨기어는 원뿔 모양으로 깎은 톱니바퀴예요. 두 원뿔의 뾰족한 끝(꼭짓점)이 한 점에서 만나게 놓으면, 축이 직각으로 꺾여 있어도 이가 맞물려 힘이 전해져요. "
              "위 기어 A 는 축이 위아래로 서 있고, 뒤 기어 B 는 축이 앞뒤로 누워 있어요. 손잡이로 A 를 돌리면 B 가 함께 돌아요. "
              "두 기어의 이가 20개씩 같아서 A 가 한 바퀴 돌면 B 도 꼭 한 바퀴 돌아요(속도 비 1 : 1, 이런 기어를 마이터 기어라고 해요).",
    steps=[
        f"꼬치를 잘라요. {SK_B} mm 2개({HOLE_B} 축과 손잡이), {SK_FIX} mm 1개, {PIN_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고, 판 구멍 두 개를 {HOLE_B}·{HOLE_FIX} 구멍에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 구멍으로 밀어 받침 팔 속까지 끝까지 넣어요. 꼬치 뒤끝이 뒤판 뒷면과 같아져요.",
        f"{SK_B} mm 꼬치를 뒤에서 {HOLE_B} 구멍으로 밀어 받침 판을 지나게 해요. 뒤끝이 뒤판 뒷면과 같게 해요. 꼬치가 판 앞으로 {SK_B - K.BOARD_T - PL_T:g} mm 나와요.",
        f"기어 B 를 이가 앞을 보게 {HOLE_B} 꼬치에 끼워, 판에 볼록하게 솟은 고리(돋을 고리)에 닿게 해요. 앞에서 2 mm 고리를 끼워 기어 허브(기어 가운데 솟은 부분) 앞면에서 종이 한 장(0.2 mm)만큼 띄워요.",
        "도는 몸(기어 A·굴대·손잡이가 한 몸)을 손잡이를 잡고 들어요. 굴대는 기어 A 와 손잡이를 잇는 굵은 막대예요. 기어 A 는 받침 팔 아래로, 손잡이는 팔 위로 오게 해서 앞에서 뒤로 밀어 굴대를 팔의 홈 끝까지 넣어요. "
        "기어 A 의 이가 B 의 이 사이로 들어가요(안 들어가면 손잡이를 조금 돌려요). 손잡이 가운데가 팔 윗면에 얹혀서 기어 A 의 높이가 저절로 맞아요.",
        f"{PIN_LEN} mm 꼬치를 받침 팔 옆의 가로 구멍에 끝까지 밀어 넣어 홈 앞을 막아요. 굴대가 앞으로 빠지지 않아요. 그다음 {KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 바닥까지 꽂아 손잡이로 써요.",
        "손잡이를 위에서 보아 반시계 방향으로 돌려요. 앞에서 보면 B 도 반시계 방향으로 돌아요. 두 기어의 이 하나씩에 펜으로 점을 찍고, A 를 한 바퀴 돌릴 때 B 가 몇 바퀴 도는지 세어 봐요.",
    ],
    ask=[
        "A 를 한 바퀴 돌리면 B 는 몇 바퀴 돌까요? B 의 이를 10개로 줄이면 어떻게 될까요?",
        "손잡이를 반대로 돌리면 B 는 어느 쪽으로 돌까요? 기어 A 를 꼭짓점 위로 옮겨 달면(B 의 반대쪽) 어떻게 달라질까요?",
    ],
    simplify=[
        "3D 모델은 B 의 축이 왼쪽으로 누워 있어요. 여기서는 B 의 축을 뒤판 구멍 꼬치에 꽂으려고 앞뒤로 눕혔어요. 두 축이 직각이고 꼭짓점이 한 점에서 만나는 것은 같아요.",
        f"모델의 꼭짓점 위치를 가장 가까운 구멍 {HOLE_B} 에 맞춰 옮겼어요(가로 5 mm, 높이 2.5 mm). 꼭짓점은 뒤판 앞면에서 {ZA:g} mm 앞이에요(모델 24 mm).",
        f"이 수(20개)와 크기(모듈 {MOD:g} mm — 모듈은 이 하나의 크기를 나타내는 수예요. 피치 지름 {2 * RP:g} mm — 두 기어가 맞닿아 구르는 원의 지름)는 모델과 같아요. 이 폭은 모델 12 mm 보다 조금 좁은 {FACE:g} mm 로 해서 꼭짓점 쪽 이 끝이 너무 가늘어지지 않게 했어요.",
        "모델의 축 받침(베어링 두 개)과 축 대신 받침 하나가 두 축을 함께 잡아요. 위 축은 기어 A·손잡이와 한 몸인 굴대(지름 6 mm)이고, 뒤 축은 꼬치예요. 모델에는 손잡이가 없어서 위 축 끝에 손잡이를 달았어요.",
        f"두 기어의 이를 보통보다 조금 낮게(이끝 높이 모듈의 {ADD / MOD:.2f}배) 깎았어요. 꼭짓점 쪽 이끝이 너무 가늘면 0.4 mm 노즐로 잘 안 나오기 때문이에요.",
        f"기어 속을 조금 비우려고 구멍 {LH_N}개를 뚫었어요. 돌 때 기어가 도는 것이 잘 보여요.",
    ],
    note="기어 B 와 받침은 서포트(임시 받침 기둥) 없이, 도는 몸은 서포트를 켜서(기어 A 뒷면 아래만) 위 자세로 뽑아요. 기어 이는 작으니(모듈 1.9) 0.4 mm 노즐, 층 0.12~0.16 mm, 벽 3겹 이상을 권해요. "
         "도는 몸의 서포트를 뗀 뒤 기어 A 뒷면에 남은 자국은 칼로 다듬어요(받침 팔 아랫면과 0.3 mm 떨어져 있어요). "
         "기어가 뻑뻑하면 B 앞 고리를 조금 앞으로 옮겨 보세요.",
)


# ═════════════════ 검사 ═════════════════
def _slot_measure():
    """받침을 재어 봄: 팔 가운데 높이에서 자른 면의 굴대 홈(가운데·반지름·앞이 트였나), 오른쪽 갈래에서 자른 면의 가로 꼬치 구멍"""
    br = bracket_asm()
    sec = K.D.man_slice(tf(br, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ARM_YC]]), 0.0)          # (x, z)
    r_back = Point(XB, ZA).distance(sec)
    r_side = min(Point(XB, ZA).distance(sec.intersection(box(XB + 0.01, ZA - 1, XB + 20, ZA + 1))),
                 Point(XB, ZA).distance(sec.intersection(box(XB - 20, ZA - 1, XB - 0.01, ZA + 1))))
    open_front = not sec.intersects(Point(XB, ARM_Z1 - 0.3).buffer(BORE_D / 2 - 0.05))
    xc = XB + (BORE_D / 2 + PL_W / 2) / 2                                                       # 오른쪽 갈래 가운데
    sec2 = K.D.man_slice(tf(br, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -xc]]), 0.0)              # (y, z)
    holes = [Polygon(r) for p in K.D.polys(sec2) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(ARM_YC, PIN_Z)))
    y0, z0, y1, _ = h.bounds
    return r_back, r_side, open_front, ((y0 + y1) / 2, z0 + (y1 - y0) / 2, y1 - y0)


def _step_at(m, f, lo, hi, thr):
    """세로(h) 방향으로 잘라 넓이가 thr 를 넘는 첫 높이(lo→hi 쪽으로 찾음)"""
    for _ in range(30):
        mid = (lo + hi) / 2
        if (K.D.man_slice(m, mid).area > thr) == f:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def _rotor_measure():
    """도는 몸을 잘라 재어 봄: 손잡이 허브 아랫면 높이와 기어 A 뒷면 높이"""
    m = rotor_local()
    shaft_a = math.pi * (SHAFT_D / 2) ** 2
    hub_bottom = _step_at(m, True, YA_BACK + 1.0, CR_Y1 - 1.0, shaft_a * 1.5)                 # 굴대 → 허브로 넓어지는 곳
    back = _step_at(m, False, YB + 15.0, CR_Y0 - 1.0, shaft_a * 1.5)                           # 기어 → 굴대로 좁아지는 곳
    return hub_bottom, back


def _free_range(theta, lift=0.0, fwd=0.0, lim=3.0, step=0.05):
    """A 를 theta 에 두고 B 만 더 돌려 볼 때 겹치지 않는 범위(도)"""
    a = gear_A(theta, lift)
    ok = [e for e in np.arange(-lim, lim + 1e-9, step) if vol(a ^ gear_B(theta - e, fwd)) < 1e-6]
    return (min(ok), max(ok)) if ok else None


def check():
    rows = []
    # 1. 축 자리(받침을 잘라 재어 봄)
    r_back, r_side, open_front, (pyc, pzc, pd) = _slot_measure()
    holes_ok = K.name_of(XB, YB) == HOLE_B and K.name_of(XF, YF) == HOLE_FIX
    pin_clr = (pzc - K.SKEWER_D / 2) - (ZA + SHAFT_D / 2)                # 가로 꼬치 뒷면 ↔ 굴대
    rows.append(K.row("축 자리: B 축은 뒤판 구멍, 세로 축은 받침 팔 홈(뒤 반원 + 앞을 막는 가로 꼬치, 재어 봄)",
                      holes_ok and abs(r_back - BORE_D / 2) < 0.05 and abs(r_side - BORE_D / 2) < 0.05 and open_front and abs(pd - K.FIT_D) < 0.05 and 0.1 <= pin_clr <= 0.3,
                      f"B 축은 {HOLE_B}, 받침 고정은 {HOLE_FIX} 구멍이에요. 팔을 잘라 재면 굴대 자리에서 홈 뒤 벽까지 {r_back:.2f}, 옆 벽까지 {r_side:.2f} mm"
                      f"(굴대 반지름 {SHAFT_D / 2:g}), 홈 앞은 {'트여 있어 굴대를 앞에서 넣어요' if open_front else '막혀 있어요'}. "
                      f"가로 꼬치 구멍 지름은 {pd:.2f} mm, 가운데는 뒤판에서 {pzc:.2f} mm 라서 꼭 끼운 꼬치와 굴대 사이가 {pin_clr:.2f} mm 예요"))
    # 2. 두 원뿔 꼭짓점이 한 점에서 만남(도는 몸을 잘라 잰 치수로 계산)
    hub_b, back_m = _rotor_measure()
    a_back = ARM_Y1 - (hub_b - back_m)                    # 손잡이 허브가 팔 윗면에 얹혀 있을 때 A 뒷면 높이
    apexA = (XB, a_back - W_B, ZA)
    b_back = PL_T + BOSS_T                                # B 뒷면(돋을 고리 앞면에 닿음)
    apexB = (XB, YB, b_back + W_B)
    d = math.dist(apexA, apexB)
    axA, axB = np.array([0.0, 1.0, 0.0]), np.array([0.0, 0.0, -1.0])
    ang = math.degrees(math.acos(abs(float(axA @ axB))))
    rows.append(K.row("두 원뿔 꼭짓점이 한 점에서 만나고 두 축이 직각", d < 0.05 and abs(ang - 90) < 1e-6,
                      f"A 꼭짓점 높이 {apexA[1]:.2f} mm = 팔 윗면 {ARM_Y1:g} − (허브(기어 가운데 솟은 부분) 아랫면에서 기어 뒷면까지 {hub_b - back_m:.2f}, 잘라 잼) − 꼭짓점에서 뒷면까지 {W_B:g}. "
                      f"B 꼭짓점은 뒤판 앞으로 {apexB[2]:.2f} mm = 판 {PL_T:g} + 돋을 고리(판에 볼록하게 솟은 고리) {BOSS_T:g} + {W_B:g}. 두 꼭짓점 거리 {d:.3f} mm, 축 사이 각 {ang:.1f}°. "
                      "기어 A 는 손잡이·굴대와 한 몸이고 손잡이가 팔 윗면에 얹혀 있어 내려앉지 않아요"))
    # 3. 한 바퀴 맞물림(2° 마다 180 자세)
    worst, gmin, gmax = 0.0, 9e9, 0.0
    for i in range(180):
        th = 2.0 * i
        a, b = gear_A(th), gear_B(th)
        worst = max(worst, vol(a ^ b))
        g = a.min_gap(b, 3.0)
        gmin, gmax = min(gmin, g), max(gmax, g)
    rows.append(K.row("한 바퀴(2° 마다 180곳) 기어 A 와 B 의 이가 겹치지 않음", worst < 1e-4 and gmin > 0.05,
                      f"겹친 부피 최대 {worst:.5f} mm³, 이 사이 가장 가까운 틈 {gmin:.2f}~{gmax:.2f} mm"))
    # 4. 밀려난 자세(손잡이를 돌리면 A 는 위로 최대 0.3, B 는 고리 쪽으로 최대 0.2 움직일 수 있음)
    w2 = 0.0
    for lift, fwd in [(GAP_A, 0.0), (0.0, GAP_B), (GAP_A, GAP_B)]:
        for i in range(36):
            th = 10.0 * i + 0.7
            w2 = max(w2, vol(gear_A(th, lift) ^ gear_B(th, fwd)))
    rows.append(K.row("A 가 위로 0.3, B 가 앞으로 0.2 밀린 상태에서도 겹침 없음(36곳씩)", w2 < 1e-4, f"겹친 부피 최대 {w2:.5f} mm³"))
    # 5. 늘 물려 있음 + 속도 비(A 를 놓고 B 만 돌려 노는 범위의 가운데)
    ths = [0.0, 3.0, 6.0, 9.0, 12.0, 15.0, 18.0]
    fr = [_free_range(t) for t in ths]
    fr_w = [_free_range(t, GAP_A, GAP_B) for t in (0.0, 9.0)]
    ok_fr = all(f is not None for f in fr + fr_w)
    play = [f[1] - f[0] for f in fr] if ok_fr else [0]
    mids = [(f[0] + f[1]) / 2 for f in fr] if ok_fr else [0]
    slope = 1.0 + (mids[-1] - mids[0]) / (ths[-1] - ths[0]) if ok_fr else 0
    rows.append(K.row("늘 물려 있음(A 를 잡고 B 만 돌려 볼 때 노는 각)", ok_fr and max(play) < 3.0 and min(play) > 0.3,
                      f"제자리 {min(play):.2f}~{max(play):.2f}°, 둘 다 밀린 상태 {min(f[1] - f[0] for f in fr_w):.2f}° (B 피치원에서 {math.radians(max(play)) * RP:.2f} mm)" if ok_fr else "물리지 않는 곳 있음"))
    ratio = ZT / ZT
    rows.append(K.row("속도 비 1 : 1 (잇수와 실제 맞물림 모두)", abs(ratio - 1) < 1e-9 and abs(slope - 1.0) < 0.01 and abs(RP / math.sin(DELTA) - AO) < 1e-9,
                      f"잇수 A {ZT} : B {ZT} 라서 1 : {ratio:.3f}. A 를 {ths[-1] - ths[0]:g}° 돌리는 동안 B 가 맞물려 따라 돈 각 {slope * (ths[-1] - ths[0]):.2f}° 이니 1 : {slope:.3f}. "
                      f"두 기어가 구르며 닿는 원뿔의 반각이 {math.degrees(DELTA):g}° + {math.degrees(DELTA):g}° = 90°. A 를 위에서 보아 반시계로 돌리면 B 는 앞에서 보아 반시계로 돌아요"))
    # 6. 물림률·이 두께
    eps = (math.sqrt(RA_V ** 2 - RB_V ** 2) * 2 - 2 * RV * math.sin(ALPHA)) / (math.pi * MOD * math.cos(ALPHA))
    tip_h = 2 * RA_V * _psi(RA_V)                   # 이끝 호 길이(등가 평기어와 실제 기어가 같음)
    tip_t = tip_h * S_TOE
    zv = ZT / math.cos(DELTA)
    rows.append(K.row("이 모양: 물림률·이끝 두께(0.4 mm 노즐로 0.8 mm 이상)·뿌리 깎임 없음", eps >= 1.3 and tip_t >= 0.8 and zv > 17,
                      f"이 모양을 계산할 때는 베벨기어를 같은 이 모양의 평기어로 바꿔 봐요. 그 가상의 평기어는 반지름 {RV:.2f} mm, 잇수 {zv:.1f}개예요(실제 기어와 달라서 소수가 나와요). 잇수가 17 이상이라 이뿌리가 안 깎이고, 물림률 {eps:.2f}(한 번에 1~2쌍)예요. "
                      f"이끝 두께 바깥 끝 {tip_h:.2f}, 꼭짓점 쪽 끝 {tip_t:.2f} mm(이끝 높이 모듈의 {ADD / MOD:.2f}배), 이 폭 {FACE:g} mm(꼭짓점에서 이 바깥 끝까지 거리 {AO:.1f} mm 의 {FACE / AO:.2f})"))
    # 7. 부품 겹침(12 자세)
    S = statics()
    worst, where = 0.0, ""
    for th in range(0, 360, 30):
        mv = movers(float(th))
        names = list(mv)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if (a, b) in ONE_BODY:
                    continue
                v = vol(mv[a] ^ mv[b])
                if v > worst:
                    worst, where = v, f"{a}와 {b}, {th}° 돌렸을 때"
            for nm, s in S.items():
                v = vol(mv[a] ^ s)
                if v > worst:
                    worst, where = v, f"{a}와 {nm}, {th}° 돌렸을 때"
    rows.append(K.row("부품 겹침 0 (손잡이를 12가지 각도로 돌려 보며, 기어·받침·꼬치·가로 꼬치·고리·뒤판·바닥판)", worst < 1e-3, f"가장 큰 겹침 {worst:.4f} mm³" + (f"({where})" if worst >= 1e-3 else "")))
    # 7b. 조립 순서: 도는 몸을 앞에서 밀어 굴대를 팔 홈에 넣으며 기어 A 를 B 에 맞물림(가로 꼬치는 아직 없음)
    pw, pwhere = 0.0, ""
    fixed = {k: v for k, v in S.items() if k != "pin"}
    for th in (0.0, HALF):
        fixed["gearB"] = gear_B(th)
        rot = dict(gearA=gear_A(th), crank=crank_asm(th))
        for dz in (0.05, 0.3, 0.7, 1.2, 2.0, 3.0, 4.5, 6.0, 9.0, 13.0, 18.0, 25.0):
            for a, ma in rot.items():
                mt = ma.translate((0.0, 0.0, dz))
                for b, mb in fixed.items():
                    v = vol(mt ^ mb)
                    if v > pw:
                        pw, pwhere = v, f"{a}와 {b}, 제자리보다 {dz:g} mm 앞"
    rows.append(K.row("조립 순서: 도는 몸을 앞에서 밀어 넣으면 굴대가 홈에 들고 기어 A 가 B 에 걸리지 않고 맞물림", pw < 1e-3,
                      f"도는 몸을 제자리보다 25 mm 앞에서부터 제자리까지 12곳으로 나눠 밀고 손잡이 각도 2가지로 확인했을 때 가장 큰 겹침은 {pw:.4f} mm³" + (f"({pwhere})" if pw >= 1e-3 else "")
                      + ". 기어 A 는 팔 아래, 손잡이는 팔 위로 지나가요"))
    # 8. 틈
    mv0 = movers(0.0)
    g_arm = mv0["gearA"].min_gap(S["bracket"], 3.0)
    gA_plate = (ZA - (RP + ADD * math.cos(DELTA))) - PL_T
    g_btop = ARM_Y0 - (YB + RP + ADD * math.cos(DELTA))
    pad_gap = (CR_Y1 - PAD_H) - ARM_Y1
    g_pin = mv0["crank"].min_gap(S["pin"], 3.0)
    rows.append(K.row("움직이는 부품과 받침 사이 틈", g_arm >= GAP_A - 0.01 and gA_plate >= 2.0 and g_btop >= 2.0 and pad_gap >= 1.5 and 0.1 <= g_pin <= 0.3,
                      f"A 뒷면과 팔 아랫면 사이 {g_arm:.2f} mm, A 바깥 이와 받침 판 사이 {gA_plate:.2f} mm, B 맨 위 이와 팔 사이 {g_btop:.2f} mm, 손잡이 끝 돋을과 팔 윗면 사이 {pad_gap:.1f} mm, 굴대와 가로 꼬치 사이 {g_pin:.2f} mm. "
                      f"B 뒷면은 돋을 고리(반지름 {BOSS_R:g})에만 닿고 판과는 {BOSS_T:g} mm 떨어져요"))
    # 9. 손잡이
    tops = [S["bracket"].bounding_box()[4], mv0["gearA"].bounding_box()[4], mv0["gearB"].bounding_box()[4], S["skF"].bounding_box()[4]]
    knob_tip_z = ZA + KNOB_R + K.SKEWER_D / 2
    rows.append(K.row("손잡이(축에서 18 mm 이상, 맨 위·앞에서 손이 닿음, 꼬치 끝 60 mm 이내)", KNOB_R >= 18.0 and CR_Y0 >= max(tops) - 1e-6 and knob_tip_z <= 60.0 and ZA - KNOB_R - PAD_R > 0,
                      f"손잡이 꼬치 구멍이 축에서 {KNOB_R:g} mm. 손잡이는 다른 모든 부품보다 위에서 돌아 아무것도 안 닿아요(손잡이 아랫면 {CR_Y0:g} mm 가 가장 높은 부품 윗면 {max(tops):.1f} mm 이상이에요). "
                      f"앞으로 가장 나왔을 때 꼬치가 뒤판 앞면에서 {knob_tip_z:.1f} mm, 뒤로 가장 갔을 때 손잡이 끝이 뒤판에서 {ZA - KNOB_R - PAD_R:g} mm"))
    # 10. 꼬치
    b_front = SK_B - K.BOARD_T
    rows.append(K.row("꼬치 길이(5 mm 단위)·뒤판 밖으로 나온 길이(외팔)", all(s["len"] % 5 == 0 for s in SKEWERS) and b_front <= 40 and b_front - (RING_Z0 + RING_T) >= 1.0
                      and FIX_DEPTH <= ZA - BORE_D / 2 - 3 and SK_FIX - K.BOARD_T == FIX_DEPTH and PL_W <= PIN_LEN <= PL_W + 2,
                      f"{HOLE_B} {SK_B} mm: 뒤판 앞으로 {b_front:g} mm(받침 판이 {PL_T + BOSS_T:g} mm 까지 잡아 줘서 매달린 길이 {b_front - PL_T - BOSS_T:g}), 고리 앞으로 {b_front - RING_Z0 - RING_T:.1f} mm 나옴. "
                      f"{HOLE_FIX} {SK_FIX} mm: 앞끝 {FIX_DEPTH:g} mm(팔 홈과 {ZA - BORE_D / 2 - FIX_DEPTH:.1f} mm 떨어짐). 가로 꼬치 {PIN_LEN} mm(팔 폭 {PL_W:g}, 양쪽으로 {(PIN_LEN - PL_W) / 2:g} mm 나옴). 손잡이 {KNOB_LEN} mm(구멍 속 {PAD_H - KNOB_FLOOR:g})"))
    # 11. 앞뒤·높이 쌓기
    stack_ok = abs(b_back - (PL_T + BOSS_T)) < 1e-9 and B_HUB_FRONT_Z + GAP_B == RING_Z0 and abs(a_back + GAP_A - ARM_Y0) < 0.02 and abs(CR_Y0 - ARM_Y1) < 1e-9
    rows.append(K.row("앞뒤(B 축)·위아래(A 축) 쌓기", stack_ok,
                      f"B 축(뒤판 앞면에서): 판 0~{PL_T:g}, 돋을 고리 ~{PL_T + BOSS_T:g}, 기어 B {b_back:g}~{B_HUB_FRONT_Z:g}(허브 앞면), 고리 {RING_Z0:g}~{RING_Z0 + RING_T:g}, 꼬치 끝 {b_front:g}. "
                      f"A 축(높이): 기어 A 뒷면 {a_back:.2f}, 팔 {ARM_Y0:g}~{ARM_Y1:g}, 손잡이 {CR_Y0:g}~{CR_Y1:g}(허브가 팔 윗면에 얹힘)"))
    # 12. 살 두께
    walls = {}
    for kind in "AB":
        gl = gear_local(kind)
        for w in (HUB_W0 + 0.5, 15.0, 18.0, 21.0, W_B - 0.5):
            mw = K.min_wall(K.D.man_slice(gl, w))
            if mw is not None:
                walls[f"기어 {kind}(꼭짓점에서 {w:g} mm 자른 면)"] = mw
    walls.update({"판 L6 구멍 옆": PL_W / 2 - K.FIT_D / 2, "판 아래": YB - PL_Y0 - K.FIT_D / 2, "팔 L9 구멍 위": ARM_Y1 - YF - K.FIT_D / 2,
                  "팔 L9 구멍 아래": YF - K.FIT_D / 2 - ARM_Y0, "팔 L9 구멍 옆": PL_W / 2 - K.FIT_D / 2, "팔 홈 옆 갈래": PL_W / 2 - BORE_D / 2,
                  "팔 가로 꼬치 구멍 위아래": (ARM_T - K.FIT_D) / 2, "팔 앞끝": ARM_Z1 - PIN_Z - K.FIT_D / 2,
                  "팔 홈 뒤와 L9 구멍 사이": (ZA - BORE_D / 2) - (FIX_DEPTH + 0.5),
                  "손잡이 끝 돋을": PAD_R - K.FIT_D / 2, "손잡이 구멍 바닥": KNOB_FLOOR})
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 기어 단면(가벼움 구멍·가운데 구멍 둘레) {min(v for k, v in walls.items() if k.startswith('기어')):.2f} mm"))
    # 13. 서포트: 기어 B·받침은 없이, 도는 몸은 기어 A 뒷면만(아래를 보는 가파른 면을 재어 봄)
    rep = []
    ok_ov = True
    z_back = CR_Y1 - YA_BACK                              # 도는 몸 뽑는 자세에서 기어 A 뒷면 높이
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        bad = (nz < -0.72) & (zc > 0.05)
        if p["file"] == "025-rotor.stl":
            on_back = bad & (np.abs(zc - z_back) < 0.05)
            rest = float(ar[bad & ~on_back].sum())
            ok_ov &= rest < 60.0 and "서포트를 켜서" in p["pose"]
            rep.append(f"도는 몸: 서포트로 받칠 기어 A 뒷면 {float(ar[on_back].sum()):.0f} mm²(바닥에서 {z_back:.1f} mm), 그 밖 {rest:.0f} mm²")
        else:
            area = float(ar[bad].sum())
            ok_ov &= area < 60.0
            rep.append(f"{ {'gear-b': '기어 B', 'bracket': '받침'}.get(p['file'][4:-4], p['file'][4:-4]) } {area:.0f} mm²")
    rows.append(K.row("서포트: 기어 B·받침은 없이(아래를 보는 가파른 면은 구멍 천장 다리뿐), 도는 몸은 기어 A 뒷면 아래만", ok_ov,
                      "뽑는 자세에서 수평에서 45° 보다 눕어 아래를 보는 면 넓이: " + ", ".join(rep) + ". 기어 뒷면 둘레 비탈 45°, 팔 홈은 위로 트임, 가로 꼬치 구멍은 위가 좁아지는 모양, 막힌 구멍 천장(지름 5~6 mm)만 다리로 건너요"))
    # 14. 구멍·굴대
    rows.append(K.row("구멍 크기·굴대 여유", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs((BORE_D - SHAFT_D) / 2 - 0.2) < 1e-9,
                      f"기어 B 꼬치 구멍 Ø{K.TURN_D}, 받침·손잡이·가로 꼬치 구멍 Ø{K.FIT_D}(꼬치 Ø{K.SKEWER_D}). 굴대 Ø{SHAFT_D:g}, 팔 홈 폭 {BORE_D:g}(한쪽 0.2 mm 헐거워요)"))
    # 15. 무대 안
    b_low = YB - RP - ADD * math.cos(DELTA)
    xs = [XB - KNOB_R - PAD_R, XB + KNOB_R + PAD_R]
    rows.append(K.row("무대 안(바닥판 위, 뒤판 가로 안)", b_low > K.BASE_TOP + 20 and xs[0] > K.BOARD_X[0] and xs[1] < K.BOARD_X[1],
                      f"B 맨 아래 이 높이 {b_low:.1f} mm(바닥판 윗면 {K.BASE_TOP:g} mm 보다 위), 손잡이가 도는 원의 반지름 {KNOB_R + PAD_R:g} mm 도 뒤판 가로 안에 들어가요"))
    return rows


# ═════════════════ 그림 ═════════════════
def _front(m):
    """앞에서 본 모습(x, y)"""
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


TH0 = 30.0                       # 그림에 쓰는 손잡이 각(위에서 보아 반시계, 오른쪽에서)


@lru_cache(None)
def _views():
    S = statics()
    mv = movers(TH0)
    fr = {k: _front(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    sd = {k: _side(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    return fr, sd


def _draw_front(f, fr, op=1.0):
    f.printed(fr["bracket"], 0.9 * op)
    f.path(fr["pin"], "#d9b47a", "#6b4f2a", 0.8, 0.55 * op)
    f.printed(fr["gearB"], 0.95 * op)
    f.path(fr["ring"], "#dbe3ec", "#64748b", 1.0, op)
    f.skewer_end(XB, YB, "", 0)
    f.printed(fr["gearA"], 0.85 * op, "hp2")
    f.printed(fr["crank"], 0.95 * op)
    f.path(fr["knob"], "#d9b47a", "#6b4f2a", 0.9, op)


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 700)
    f.text(20, 28, f"{NO:03d} 베벨기어 — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 회청 = 멈춤 고리. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    # ── 앞에서 본 모습 ──
    sc = 3.6
    f.at(160, 650, sc)
    f.text(f.xy(10, 0)[0], 80, "앞에서 본 모습", "t", px=True)
    f.board(cols=("H", "P"), rows=(3, 13))
    _draw_front(f, fr)
    f.skewer_end(XF, YF, HOLE_FIX, dy=-8.5)
    f.text(XB + 7, YB - 4.5, HOLE_B, "hn", "start")
    f.arc_arrow(XB, YB, RP + 6.5, 200, 250)
    f.text(XB, 14, "기어 B: 앞에서 보아 반시계(빨간 화살표)", "s", "middle")
    kx = XB + KNOB_R * math.cos(math.radians(TH0))
    f.label(kx, CR_Y1 + 12, 64, 140, "손잡이 꼬치", "start", "s")
    f.label(XB + 12, CR_Y1 - 2, 64, 126, "손잡이(위에서 돌려요)", "start", "s")
    f.label(XB + PIN_LEN / 2, ARM_YC, 64, 108, "받침 팔(굴대 홈 + 가로 꼬치)", "start", "s")
    f.label(XB + 16, 88, 64, 92, "위 기어 A(손잡이와 한 몸)", "start", "s")
    f.label(XB + 3, 64, 64, 76, "받침 판", "start", "s")
    f.label(XB + 14, YB - 8, 64, 58, "뒤 기어 B(이가 앞을 봐요)", "start", "s")
    # ── 왼쪽에서 본 모습 ──
    f.at(660, 650, sc)
    f.text(f.xy(27, 0)[0], 80, "왼쪽에서 본 모습 (왼쪽이 뒤판, 오른쪽이 앞)", "t", px=True)
    f.path(box(-K.BOARD_T, 30, 0, 150), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["bracket"], 0.9)
    f.path(sd["pin"], "#d9b47a", "#6b4f2a", 0.9)
    f.path(sd["skF"], "#d9b47a", "#6b4f2a", 0.8, 0.5)
    f.path(sd["skB"], "#d9b47a", "#6b4f2a", 0.9)
    f.printed(sd["gearB"], 0.9)
    f.path(sd["ring"], "#dbe3ec", "#64748b", 1.0)
    f.printed(sd["gearA"], 0.85, "hp2")
    f.printed(sd["crank"], 0.95)
    f.path(sd["knob"], "#d9b47a", "#6b4f2a", 0.9)
    # 축과 맞물리는 선
    f.line(-3, YB, ZA + 8, YB, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.line(ZA, YB - 8, ZA, CR_Y1 + 4, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.line(ZA, YB, ZA - AO * math.cos(DELTA) * 1.05, YB + AO * math.sin(DELTA) * 1.05, "dim", extra=' stroke-dasharray="2 2" stroke="#dc2626"')
    X, Y = f.xy(ZA, YB)
    f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="4" fill="#dc2626"/>')
    f.label(ZA, YB, 44, 58, "두 원뿔의 꼭짓점(한 점)", "start", "s")
    f.label(ZA - 12, YB + 12, 44, 72, "맞물리는 선(빨간 점선)", "start", "s")
    f.label(ZA, CR_Y1 + 3, 44, 128, "A 축(위아래, 파란 점선)", "start", "s")
    f.label(PIN_Z + 1.5, ARM_YC + 1.5, 44, 114, "가로 꼬치(홈 앞을 막아요)", "start", "s")
    f.label(ZA - KNOB_R * math.sin(math.radians(TH0)), 128, 44, 142, "손잡이 꼬치", "start", "s")
    f.label(-2, YB, -14, 46, "B 축(앞뒤)", "end", "s")
    f.text(-3, 24, "뒤판", "s")
    f.dimension(0, 40, ZA, 40, f"{ZA:g}", off=(0, -6))
    # ── 글 ──
    lines = [f"꼬치: {SK_B} mm 는 {HOLE_B}(기어 B 축), {SK_FIX} mm 는 {HOLE_FIX}(받침 고정), {PIN_LEN} mm 는 팔 가로 구멍, {KNOB_LEN} mm 는 손잡이. 멈춤 고리 2 mm 1개(기어 B 앞).",
             "손잡이를 위에서 보아 반시계로 돌리면 기어 B 는 앞에서 보아 반시계로 돌아요. 이가 20개씩 같아서 한 바퀴에 한 바퀴(1 : 1).",
             f"두 기어 원뿔의 꼭짓점이 {HOLE_B} 앞 {ZA:g} mm 한 점에서 만나요. 받침 하나가 두 축을 함께 잡아 이 점이 어긋나지 않아요."]
    for i, ln in enumerate(lines):
        f.text(20, 622 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 베벨기어 조립")


def draw_parts():
    f = K.Fig(1000, 860)
    f.text(20, 28, f"{NO:03d} 베벨기어 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    side = lambda m: K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))   # 뽑는 자세 옆모습(x, z)
    # ── 기어 A, B 위에서 ──
    for i, kind in enumerate("AB"):
        cx = 150 + 330 * i
        f.at(cx, 215, 3.4)
        title(cx, 66, "도는 몸의 기어 A 를 이 쪽에서 본 모습" if kind == "A" else "기어 B 위에서 (뽑는 자세, 1개)")
        g = gear_print(kind)
        f.printed(K.D.man_plan(g))
        f.path(circ(RP, 128), "none", "#2563eb", 0.8, 1.0, dash="3 2")
        if kind == "A":
            f.label(1.5, -1.5, 8, -RP - 13, "가운데는 굴대와 한 몸(구멍 없음)", "middle", "s")
        else:
            f.label(1.5, -1.5, 8, -RP - 13, f"가운데 꼬치 도는 구멍 Ø{K.TURN_D:g}", "middle", "s")
        f.dimension(-RP - ADD * math.cos(DELTA), RP + 6, RP + ADD * math.cos(DELTA), RP + 6, f"이끝 Ø{2 * (RP + ADD * math.cos(DELTA)):.1f}", off=(0, -8))
        f.text(0, -RP - 22, f"파란 점선 = 피치원 Ø{2 * RP:g}, 이 {ZT}개, 모듈 {MOD:g}", "s")
    # ── 기어 옆모습 ──
    f.at(800, 210, 3.6)
    title(800, 66, "기어 옆모습 (뒷면이 아래)")
    f.printed(side(gear_print("B")))
    h = W_B - HUB_W0
    f.dimension(RP + 6, 0, RP + 6, h, f"{h:g}", off=(14, 4))
    f.dimension(-RP - ADD, -4, RP + ADD, -4, f"{2 * (RP + ADD * math.cos(DELTA)):.1f}", off=(0, 14))
    f.text(0, h + 4, f"꼭짓점 쪽이 위, 이 폭 {FACE:g}(비스듬히)", "s")
    f.text(0, -13, "뒷면 둘레는 45° 비탈(서포트 없이 뽑혀요)", "s")
    # ── 받침 옆모습 ──
    f.at(110, 600, 3.0)
    title(170, 410, "받침 왼쪽 옆모습 (1개)")
    bs = _side(bracket_asm())
    f.printed(affinity.translate(bs, 0, -PL_Y0))
    f.dimension(0, ARM_Y1 - PL_Y0 + 4, ARM_Z1, ARM_Y1 - PL_Y0 + 4, f"{ARM_Z1:.1f}", off=(0, -8))
    f.dimension(-4, 0, -4, ARM_Y1 - PL_Y0, f"{ARM_Y1 - PL_Y0:.1f}", off=(-22, 4))
    f.dimension(ARM_Z1 + 3, ARM_Y0 - PL_Y0, ARM_Z1 + 3, ARM_Y1 - PL_Y0, f"팔 {ARM_T:g}", off=(26, 4))
    f.line(ZA, ARM_Y0 - PL_Y0 - 3, ZA, ARM_Y1 - PL_Y0 + 3, "dim", extra=' stroke-dasharray="3 2"')
    f.path(box(ZA - BORE_D / 2, ARM_Y0 - PL_Y0, ARM_Z1, ARM_Y1 - PL_Y0), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    f.path(Point(PIN_Z, ARM_YC - PL_Y0).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.label(ZA + 1, ARM_Y0 - PL_Y0 + 1.0, ZA + 14, ARM_Y0 - PL_Y0 - 12, f"굴대 홈(점선) 폭 {BORE_D:g}: 뒤는 반원, 앞으로 트임", "start", "s")
    f.label(PIN_Z + 1.5, ARM_YC - PL_Y0 + 1.5, ZA + 14, ARM_YC - PL_Y0 + 20, f"가로 꼬치 구멍 Ø{K.FIT_D:g}(옆으로 뚫림)", "start", "s")
    f.label(PL_T + BOSS_T, YB - PL_Y0, 18, YB - PL_Y0 - 4, f"돋을 고리 Ø{2 * BOSS_R:g}·{BOSS_T:g}", "start", "s")
    f.text(PL_T / 2, -5, f"판 {PL_T:g}", "s")
    # ── 받침 앞모습 ──
    f.at(470, 600, 3.0)
    title(490, 410, "받침 앞모습")
    fb = affinity.translate(_front(bracket_asm()), -XB, -PL_Y0)
    f.printed(fb)
    f.path(K.fit_hole(0, YB - PL_Y0), "#ffffff", "#9a3412", 1.0)
    f.path(K.fit_hole(0, YF - PL_Y0), "none", "#9a3412", 1.0, dash="2 2")
    f.dimension(-PL_W / 2, -4, PL_W / 2, -4, f"{PL_W:g}", off=(0, 14))
    f.label(2, YB - PL_Y0, 14, YB - PL_Y0 - 6, f"{HOLE_B} 꼬치 Ø{K.FIT_D:g}", "start", "s")
    f.label(2, YF - PL_Y0, 14, YF - PL_Y0 - 14, f"{HOLE_FIX} 꼬치(막힘, 깊이 {FIX_DEPTH + 0.5:g})", "start", "s")
    # ── 손잡이 위에서 ──
    f.at(760, 520, 3.6)
    title(820, 410, "도는 몸: 기어 A + 굴대 + 손잡이 (1개)")
    cr = K.D.man_plan(tf(crank_local(), [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]))
    f.printed(cr)
    f.path(K.fit_hole(KNOB_R, 0), "#ffffff", "#9a3412", 1.0)
    f.dimension(0, -CR_ARM_W / 2 - 4, KNOB_R, -CR_ARM_W / 2 - 4, f"{KNOB_R:g}", off=(0, 14))
    f.label(KNOB_R, 2, KNOB_R - 6, 16, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", "middle", "s")
    # ── 손잡이 옆모습 ──
    f.at(780, 780, 2.6)
    rp = rotor_print()
    cs = side(rp)
    f.printed(cs)
    htot = rp.bounding_box()[5]
    zb = CR_Y1 - YA_BACK
    f.dimension(KNOB_R + PAD_R + 3, 0, KNOB_R + PAD_R + 3, htot, f"{htot:.1f}", off=(18, 4))
    f.text(-5, 13.0, f"둥근 굴대 Ø{SHAFT_D:g}", "s", "end")
    f.text(-5, 18.5, "↑ 기어 A 뒷면 아래만 서포트", "s", "end")
    f.text(KNOB_R / 2, -5, "손잡이 윗면이 바닥", "s", "middle")
    # ── 표 ──
    y = 806
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_B} mm × 2(기어 B 축 {HOLE_B}, 손잡이), {SK_FIX} mm × 1(받침 고정 {HOLE_FIX}), {PIN_LEN} mm × 1(팔 가로 구멍)",
             "멈춤 고리(공용) 2 mm × 1개(기어 B 앞). 더 살 것: 없음.",
             "뽑을 부품: 도는 몸(기어 A·굴대·손잡이 한 몸)·기어 B·받침 각 1개. 도는 몸만 서포트를 켜요(기어 A 뒷면 아래)."]
    for i, ln in enumerate(rows_):
        f.text(30, y + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 베벨기어 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-60, 5.5, 80, K.BASE_TOP)
    br, gb, ring, ga, cr, kn, pn = fr["bracket"], fr["gearB"], fr["ring"], fr["gearA"], fr["crank"], fr["knob"], fr["pin"]
    b_stack = [("뒤판", K.BOARD_T, "board"), ("받침 판", PL_T + BOSS_T, "old"), ("기어 B", B_HUB_FRONT_Z - PL_T - BOSS_T, "new"), ("", GAP_B, "gap"), ("고리2", RING_T, "ring")]
    steps = [
        dict(cap=f"받침을 {HOLE_B}·{HOLE_FIX} 에 대고 {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 팔 속까지 밀어 넣어요.",
             new=[br], old=[base], sk=[HOLE_FIX],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 판·팔 속", FIX_DEPTH, "new")], stack_title=f"{HOLE_FIX} 꼬치 옆모습({SK_FIX} mm)"),
        dict(cap=f"{SK_B} mm 꼬치를 뒤에서 {HOLE_B} 로 밀어 받침 판을 지나게 해요.",
             old=[base, br], sk=[HOLE_B], sk_old=[HOLE_FIX],
             stack=[("뒤판", K.BOARD_T, "board"), ("판", PL_T + BOSS_T, "old"), (f"앞으로 {SK_B - K.BOARD_T - PL_T - BOSS_T:g}", SK_B - K.BOARD_T - PL_T - BOSS_T, "gap")], stack_title=f"{HOLE_B} 꼬치 옆모습({SK_B} mm)"),
        dict(cap="기어 B 를 이가 앞을 보게 끼우고 2 mm 고리를 0.2 mm 띄워 끼워요.",
             new=[gb, ring], old=[base, br], sk_old=[HOLE_B, HOLE_FIX], stack=b_stack, stack_title=f"{HOLE_B} 꼬치 옆모습"),
        dict(cap="도는 몸을 기어 A 는 팔 아래, 손잡이는 팔 위로 해서 앞에서 밀어 굴대를 팔 홈 끝까지 넣어요. A 가 B 와 맞물려요.",
             new=[ga, cr], old=[base, br, gb, ring], sk_old=[HOLE_B, HOLE_FIX]),
        dict(cap=f"{PIN_LEN} mm 꼬치를 팔 옆 가로 구멍에 끝까지 밀어 홈 앞을 막고, {KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 꽂아요.",
             new=[pn, kn], old=[base, br, gb, ring, ga, cr], sk_old=[HOLE_B, HOLE_FIX]),
        dict(cap="손잡이를 위에서 보아 반시계로 돌려요. B 는 앞에서 보아 반시계로, 같은 빠르기로 돌아요.",
             old=[base, br, pn, gb, ring, ga, cr, kn], sk_old=[HOLE_B, HOLE_FIX], spin=[(XB, YB, RP + 6, 200, 250)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 베벨기어 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("H", "P"), rows=(3, 13), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로."""
    th = TH0
    return dict(
        turn=0,
        view=dict(az=-38, el=24, zoom=1.7),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_B} mm 2개, {SK_FIX} mm 1개, {PIN_LEN} mm 1개. 이번에는 원뿔 모양 기어 두 개가 직각으로 맞물려요.", add=[]),
            dict(text=f"받침의 넓은 판을 뒤판 앞면에 대고 판 구멍을 {HOLE_B}·{HOLE_FIX} 에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 구멍으로 밀어 받침 팔 속까지 끝까지 넣어요.",
                 add=[dict(kind="print", file="025-bracket.stl", solid=bracket_asm()),
                      dict(kind="skewer", len=SK_FIX, at=HOLE_FIX, solid=skewer_fix())]),
            dict(text=f"{SK_B} mm 꼬치를 뒤에서 {HOLE_B} 구멍으로 밀어 받침 판을 지나게 해요. 뒤끝은 뒤판 뒷면과 같게 해요. 기어 B 의 축이 돼요.",
                 add=[dict(kind="skewer", len=SK_B, at=HOLE_B, solid=skewer_B())]),
            dict(text=f"기어 B 를 이가 앞을 보게 {HOLE_B} 꼬치에 끼워, 판에 볼록하게 솟은 고리(돋을 고리)에 닿게 해요. 앞에서 2 mm 고리를 끼워 종이 한 장만큼 띄워요.",
                 add=[dict(kind="print", file="025-gear-b.stl", solid=gear_B(th)),
                      dict(kind="ring", t=2, solid=ring_B())]),
            dict(text="도는 몸(기어 A·굴대·손잡이 한 몸)을 들어요. 기어 A 는 받침 팔 아래, 손잡이는 팔 위로 오게 해요. 앞에서 뒤로 밀어 굴대(기어 A 와 손잡이를 잇는 굵은 막대)를 팔 홈 끝까지 넣어요. "
                      "기어 A 의 이가 B 의 이 사이로 들어가요. 손잡이가 팔 윗면에 얹혀 높이가 맞아요.",
                 add=[dict(kind="print", file="025-rotor.stl", solid=rotor_asm(th))]),
            dict(text=f"{PIN_LEN} mm 꼬치를 받침 팔 옆의 가로 구멍에 끝까지 밀어 홈 앞을 막아요. {KNOB_LEN} mm 꼬치는 손잡이 끝 구멍에 위에서 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=PIN_LEN, solid=pin_skewer()),
                      dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text="손잡이를 위에서 보아 반시계로 돌려요. 기어 B 가 앞에서 보아 반시계로 돌아요. 두 기어의 이 하나씩에 점을 찍고, A 를 한 바퀴 돌릴 때 B 가 몇 바퀴 도는지 세어 봐요.", add=[]),
        ])
