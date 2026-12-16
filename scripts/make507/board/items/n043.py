# 043 엇각 기어 (2) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m043.ts, 설계표 docs/mm507-sheets/043.md 를 따라 만듦.
# 두 축이 직각이 아닌 75° 로 만나는 원뿔(베벨) 기어 한 쌍: 큰 기어 G1(이 36개) ↔ 작은 기어 G2(이 26개, 구동).
#   큰 기어 B(= 모델 G1): 축이 앞뒤(뒤판에 수직). M8 꼬치 둘레를 돌고, 이가 난 원뿔 면이 앞(보는 사람)을 봐요.
#   작은 기어 A(= 모델 G2, 구동): 축이 뒤판 면에서 15° 뒤로 기운 채 위로 서요(B 축과 75°). 굴대(지름 6)·손잡이와 한 몸(「도는 몸」).
#     굴대가 받침 팔의 앞이 트인 홈에 들어가고, 손잡이 허브가 팔 윗면에 얹혀 높이가 정해져요. 홈 앞을 가로 꼬치로 막아요.
#   받침 하나(뒤판에 M8·M12 꼬치로 고정)가 두 축을 함께 잡아 두 원뿔 꼭짓점이 한 점(M8 앞 52.5 mm)에서 만나요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 기어 자체 좌표: 축 = +w(꼭짓점 O 에서 기어 쪽으로), 꼭짓점 O 가 원점.
# 이 모양: 트레드골드 근사(뒷원뿔 위에 등가 평기어(인벌류트)의 이를 그리고, 꼭짓점을 향해 곧게 줄여 감) — n025 와 같음.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 43
NAME = "엇각 기어 (2)"
MODEL = "m043"

DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
SIGMA = 75.0 * DEG               # 두 축 사이 각(모델 그대로)
Z1, Z2 = 36, 26                  # 큰 기어 B(= G1) / 작은 기어 A(= G2, 구동) 잇수(모델 그대로)
MOD = 1.6                        # 모듈(뒤끝 = 바깥 큰 쪽). 모델 1.15 → 키움(이끝이 0.4 mm 노즐로 나오게)
D1 = math.atan2(math.sin(SIGMA), Z2 / Z1 + math.cos(SIGMA))   # 큰 기어 원뿔 반각(원뿔 옆면과 축 사이 각) 44.56°
D2 = SIGMA - D1                                                # 작은 기어 30.44°
FACE = 9.0                       # 이 폭(원뿔 모선 방향)
ALPHA = 20.0 * DEG               # 압력각
ADD = 0.85 * MOD                 # 이끝 높이(이끝을 두껍게)
DED = 1.25 * MOD                 # 이뿌리 깊이
BL = 0.30                        # 뒤끝 피치원에서 이 두께를 줄인 양(틈)
TILT = 90.0 * DEG - SIGMA        # A 축이 세로에서 뒤로 기운 각 15°
CT, ST = math.cos(TILT), math.sin(TILT)


class Bevel:
    """베벨기어 한 개의 치수(뒤끝 = 바깥 큰 쪽)"""

    def __init__(self, z, delta, w_b, name):
        self.z, self.delta, self.w_b, self.name = z, delta, w_b, name
        self.rp = z * MOD / 2                                  # 피치 반지름
        self.ao = self.rp / math.sin(delta)                    # 원뿔 거리(꼭짓점 ~ 바깥 피치원)
        self.a = self.rp / math.tan(delta)                     # 꼭짓점 → 바깥 피치원 중심(축 위)
        self.s_toe = (self.ao - FACE) / self.ao                # 안쪽 끝 줄임 비
        self.rv = self.rp / math.cos(delta)                    # 등가 평기어 반지름
        self.wq = self.a + self.rp * math.tan(delta)           # 뒷원뿔 꼭짓점의 축 위치
        self.rb_v = self.rv * math.cos(ALPHA)
        self.ra_v = self.rv + ADD
        self.rf_v = self.rv - DED
        self.step_v = 2 * math.pi * math.cos(delta) / z
        self.zv = z / math.cos(delta)
        self.r_tip = self.rp + ADD * math.cos(delta)           # 바깥 이끝 반지름

    def psi(self, r, bl=BL):
        """등가 평기어에서 이 가운데로부터 잇면까지 각(라디안)"""
        s = math.pi * MOD / 2 - bl
        r = max(r, self.rb_v)
        return s / (2 * self.rv) + _inv(ALPHA) - _inv(math.acos(min(1.0, self.rb_v / r)))


def _inv(a):
    return math.tan(a) - a


GB = Bevel(Z1, D1, 33.0, "B")    # 큰 기어(뒷면 w = 33)
GA = Bevel(Z2, D2, 41.46, "A")   # 작은 기어(뒷면 w = 41.46: 받침 팔 아랫면이 M12 꼬치 자리에 맞게)
B_HUB_W0 = 17.0                  # 큰 기어 허브 앞면(축 방향)
HUB_R = 6.0
WEB_T = 4.0                      # 큰 기어 뒷면 판 두께(원뿔 껍질과 허브를 잇는 판)
WEB_R = 24.0
A_HUB_R = 10.0                   # 작은 기어 가운데 허브(앞면이 안쪽 끝 면과 같은 자리에서 평평)
LH_N, LH_D, LH_R = 6, 3.6, 6.4   # 작은 기어 가벼움 구멍(뒷면 둘레 비탈과 2 mm 넘게 떨어지게)

# 구멍·축 자리
HOLE_B = "M8"                    # 큰 기어 꼬치(앞뒤 축) — 모델 꼭짓점 자리 그대로
HOLE_FIX = "M12"                 # 받침 고정 꼬치(받침 팔 뿌리 속)
XB, YB = K.hole(HOLE_B)          # (20, 90)
XF, YF = K.hole(HOLE_FIX)        # (20, 130)

# 받침(뒤판에 붙는 판 + 뿌리 덩이 + 비스듬히 앞으로 뻗은 팔)
PL_T = 6.0                       # 판 두께
PL_W = 14.0                      # 판·팔 너비(x)
PL_Y0 = YB - 9.0                 # 판 아래 끝
BOSS_R, BOSS_T = 6.5, 13.5       # 판 앞 돋을 기둥(큰 기어 뒷면이 여기에만 닿아 돌아요). 꼭짓점을 앞으로 내어 손잡이가 뒤로 갈 때 손가락 자리를 만들어요
ZA = PL_T + BOSS_T + GB.w_b      # 꼭짓점의 앞뒤 자리(52.5)
ROOT_T = 9.0                     # 팔 뿌리 덩이 두께(앞뒤)
ROOT_Y0 = YB + 25.0              # 뿌리 덩이 아래 끝
GAP_A = 0.3                      # 작은 기어 뒷면과 팔 아랫면 사이(손잡이 허브가 팔 윗면에 얹혔을 때)
S0 = GA.w_b + GAP_A              # 팔 아랫면(A 축 방향, 꼭짓점에서)
ARM_T = 16.0                     # 팔 두께(A 축 방향). M12 구멍 위 살이 2 mm 넘게
S_TOP = S0 + ARM_T               # 팔 윗면 = 손잡이 허브 아랫면
S_MID = S0 + ARM_T / 2
SHAFT_D = 6.0                    # 굴대 지름
BORE_D = SHAFT_D + 0.4           # 팔 홈 폭(한쪽 0.2)
PIN_LEN = 15
T_PIN = BORE_D / 2 + K.SKEWER_D / 2   # 가로 꼬치 가운데(홈 앞 방향 거리)
T_FRONT = T_PIN + K.FIT_D / 2 + 2.5   # 팔 앞끝
FIX_DEPTH = 14.0                 # M12 꼬치가 받침 속으로 들어가는 앞끝 z

# 손잡이(크랭크) + 굴대(한 몸) — A 축 방향 자리(꼭짓점에서)
CR_HUB_R = 7.0
CR_H = 10.0
CR_ARM_T = 5.0
CR_ARM_W = 10.0
KNOB_R = 18.0                    # 손잡이 꼬치 구멍이 축에서 떨어진 거리(돌 때 앞뒤로 움직이는 폭을 줄이려고 18)
PAD_R = 5.0
PAD_H = 8.0
KNOB_FLOOR = 2.0
KNOB_LEN = 20
CR_S0 = S_TOP                    # 허브 아랫면
CR_S1 = S_TOP + CR_H             # 손잡이 맨 위

# 꼬치·고리
SK_B = 45                        # M8: 뒤판 6 + 판 + 돋을 기둥 + 큰 기어 허브 + 고리
SK_FIX = 20                      # M12: 뒤판 6 + 받침 뿌리 속 14
RING_T = 2.0
GAP_B = 0.2
B_HUB_FRONT_Z = ZA - B_HUB_W0    # 33
RING_Z0 = B_HUB_FRONT_Z + GAP_B

# 방향(세계): A 축, 홈이 트인 쪽(앞·조금 위)
AXA = np.array([0.0, CT, -ST])
NN = np.array([0.0, ST, CT])
P0 = np.array([XB, YB, ZA])
M_A = [[1, 0, 0, XB], [0, -ST, CT, YB], [0, -CT, -ST, ZA]]      # 작은 기어 좌표(x, y, w) → 세계(y 로컬 = 홈 반대쪽)
M_ARM = [[1, 0, 0, XB], [0, CT, ST, YB], [0, -ST, CT, ZA]]      # 팔 좌표(u, s, t) → 세계
M_ARM_INV = [[1, 0, 0, -XB], [0, CT, -ST, -CT * YB + ST * ZA], [0, ST, CT, -ST * YB - CT * ZA]]
M_B = [[1, 0, 0, XB], [0, -1, 0, YB], [0, 0, -1, ZA]]          # 큰 기어 좌표 → 세계(+w → −z)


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


def teardrop_flat(cx, cy, r):
    """+둘째 좌표 쪽(뽑을 때 위)이 45° 로 좁아지다 원 꼭대기 높이에서 평평하게 끝나는 구멍"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


def world_from_arm(u, s, t):
    return P0 + np.array([u, 0, 0]) + s * AXA + t * NN


# ═════════════════ 베벨 이 ═════════════════
def heel_outline(g, bl=BL, n_flank=12, n_root=5, n_tip=4):
    """뒤끝 이 윤곽: [(rv, ψ)] (등가 평기어 각, 한 바퀴 이어서)"""
    r0 = max(g.rf_v, g.rb_v)
    radii = np.linspace(r0, g.ra_v, n_flank)
    pts = []
    for k in range(g.z):
        c = g.step_v * k
        if g.rf_v < g.rb_v:
            pts.append((g.rf_v, c - g.psi(g.rb_v, bl)))
        pts += [(r, c - g.psi(r, bl)) for r in radii]
        pa = g.psi(g.ra_v, bl)
        pts += [(g.ra_v, c + t) for t in np.linspace(-pa, pa, n_tip + 2)[1:-1]]
        pts += [(r, c + g.psi(r, bl)) for r in radii[::-1]]
        if g.rf_v < g.rb_v:
            pts.append((g.rf_v, c + g.psi(g.rb_v, bl)))
        a0, a1 = c + g.psi(r0, bl), c + g.step_v - g.psi(r0, bl)
        pts += [(g.rf_v, a) for a in np.linspace(a0, a1, n_root + 2)[1:-1]]
    return pts


def _to3(g, rv, psi):
    th = psi / math.cos(g.delta)
    r = rv * math.cos(g.delta)
    return (r * math.cos(th), r * math.sin(th), g.wq - rv * math.sin(g.delta))


@lru_cache(None)
def tooth_body(kind):
    g = GB if kind == "B" else GA
    H = np.array([_to3(g, r, p) for r, p in heel_outline(g)])
    n = len(H)
    T = H * g.s_toe
    V = np.vstack([H, T, [[0.0, 0.0, g.wq]], [[0.0, 0.0, g.wq * g.s_toe]]])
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


@lru_cache(None)
def gear_local(kind):
    """기어 좌표의 기어(축 +w, 꼭짓점 원점).
    B(큰 기어): 원뿔 껍질 + 뒷면 판 + 허브, 가운데 꼬치 도는 구멍(속이 접시처럼 비어 있어요).
    A(작은 기어): 가운데 꽉 참(굴대와 한 몸), 가벼움 구멍 6개."""
    g = GB if kind == "B" else GA
    m = tooth_body(kind)
    if kind == "A":                                                             # 앞 가운데 원뿔 오목을 허브로 채움(가벼움 구멍 둘레 살을 두껍게)
        w0 = g.s_toe * g.wq - A_HUB_R * math.tan(g.delta)
        m = m + mf.Manifold.cylinder(g.w_b - w0, A_HUB_R, A_HUB_R, 96).translate((0, 0, w0))
    if kind == "B":
        m = m + mf.Manifold.cylinder(WEB_T, WEB_R, WEB_R, 128).translate((0, 0, g.w_b - WEB_T))
        m = m + mf.Manifold.cylinder(g.w_b - B_HUB_W0, HUB_R, HUB_R, 64).translate((0, 0, B_HUB_W0))
    m = m ^ mf.Manifold.cylinder(g.w_b + 1, 60, 60, 96).translate((0, 0, -1.0))   # w 가 뒷면까지(평평)
    if kind == "B":
        m = m - K.prism(K.turn_hole(), -1, g.w_b + 1)
    else:
        for k in range(LH_N):
            a = 2 * math.pi * (k + 0.5) / LH_N
            m = m - mf.Manifold.cylinder(g.w_b + 1.3, LH_D / 2, LH_D / 2, 32).translate((LH_R * math.cos(a), LH_R * math.sin(a), -1.0))
    return m


def gearB_print():
    """뒷면이 바닥, 이가 위로"""
    return tf(gear_local("B"), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, GB.w_b]])


PH_B = 0.0                       # 위상 덧값(물림점: 큰 기어는 이 가운데, 작은 기어는 이골 — 설계표와 같음)
RATIO = Z2 / Z1                  # 작은 기어 1 바퀴에 큰 기어 0.722 바퀴


def gear_A(theta=0.0, lift=0.0):
    """작은 기어(구동): 축 둘레로 theta(도) — 위에서 보아 반시계. lift = 축 방향으로 들린 양"""
    m = gear_local("A").rotate((0, 0, theta)).translate((0, 0, lift))
    return tf(m, M_A)


def gear_B(theta=0.0, fwd=0.0, extra=0.0):
    """큰 기어: A 가 theta 돌 때의 자세(앞에서 보아 반시계로 RATIO·theta). fwd = 앞으로 밀린 양, extra = 더 돌린 각"""
    m = gear_local("B").rotate((0, 0, -RATIO * theta + PH_B + extra))
    return tf(m, M_B).translate((0, 0, fwd))


# ═════════════════ 받침(판 + 돋을 기둥 + 뿌리 + 팔, 한 몸) ═════════════════
def _slot_local():
    r = BORE_D / 2
    return unary_union([Point(0, 0).buffer(r, 64), box(-r, -(T_FRONT + 2.0), r, 0)])   # (u, −t): 앞이 트임


@lru_cache(None)
def bracket_asm():
    """조립 자리 그대로. 뽑는 자세도 같음(뒤판에 닿는 면 z = 0 이 바닥, 팔이 위로 섬)"""
    x0, x1 = XB - PL_W / 2, XB + PL_W / 2
    top = YB + 80.0
    m = bx(x0, x1, PL_Y0, top, 0.0, PL_T) + bx(x0, x1, ROOT_Y0, top, 0.0, ROOT_T)
    arm = tf(bx(-PL_W / 2, PL_W / 2, S0, S_TOP, -80.0, T_FRONT), M_ARM)
    m = (m + arm) ^ bx(x0 - 1, x1 + 1, PL_Y0 - 1, top + 40, 0.0, 120.0)          # 뒤판 앞면 뒤로는 없음
    m = m ^ tf(bx(-50, 50, -300, S_TOP, -300, 300), M_ARM)                       # 팔 윗면보다 위는 없음(손잡이 자리)
    m = m + cyl_z(XB, YB, PL_T - 0.01, PL_T + BOSS_T, BOSS_R, 64)                # 돋을 기둥
    m = m - cyl_z(XB, YB, -1.0, PL_T + BOSS_T + 1.0, K.FIT_D / 2, 48)            # M8 꼬치(꼭 끼움)
    m = m - cyl_z(XF, YF, -1.0, FIX_DEPTH + 0.5, K.FIT_D / 2, 48)               # M12 꼬치(꼭 끼움, 막힘)
    slot = K.prism(_slot_local(), S0 - 1.0, S_TOP + 1.0)                         # (u, −t, s)
    m = m - tf(tf(slot, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), M_ARM)
    pc = world_from_arm(0, S_MID, T_PIN)
    pin = K.prism(teardrop_flat(pc[1], pc[2], K.FIT_D / 2), x0 - 1.0, x1 + 1.0)  # (y, z, x)
    m = m - tf(pin, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m


def bracket_print():
    b = bracket_asm().bounding_box()
    return bracket_asm().translate((-XB, -(b[1] + b[4]) / 2, 0.0))


# ═════════════════ 도는 몸: 작은 기어 + 굴대 + 손잡이(한 몸) ═════════════════
def crank_local():
    """작은 기어 좌표(축 = w). 손잡이 꼬치 구멍은 +x 쪽. 굴대(팔 홈 속)까지"""
    arm = LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48)
    m = K.prism(circ(CR_HUB_R, 64), CR_S0, CR_S1)
    m = m + K.prism(arm, CR_S1 - CR_ARM_T, CR_S1)
    m = m + K.prism(circ(PAD_R, 64, KNOB_R, 0), CR_S1 - PAD_H, CR_S1)
    m = m - K.prism(K.fit_hole(KNOB_R, 0), CR_S1 - PAD_H + KNOB_FLOOR, CR_S1 + 1.0)
    shaft = K.prism(circ(SHAFT_D / 2, 64), GA.w_b - 0.5, CR_S0 + 0.5)
    return m + shaft


@lru_cache(None)
def rotor_local():
    return crank_local() + gear_local("A")


def rotor_print():
    """뽑는 자세: 손잡이 윗면이 바닥, 굴대가 위로 서고 맨 위에 작은 기어(이가 위). 기어 뒷면 아래만 서포트"""
    return tf(rotor_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CR_S1]])


def _place_A(m, theta, lift=0.0):
    return tf(m.rotate((0, 0, theta)).translate((0, 0, lift)), M_A)


def crank_asm(theta=0.0, lift=0.0):
    return _place_A(crank_local(), theta, lift)


def rotor_asm(theta=0.0, lift=0.0):
    return _place_A(rotor_local(), theta, lift)


def knob_skewer(theta=0.0, lift=0.0):
    w0 = CR_S1 - PAD_H + KNOB_FLOOR
    return _place_A(mf.Manifold.cylinder(float(KNOB_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((KNOB_R, 0, w0)), theta, lift)


# ═════════════════ 꼬치·고리·무대 ═════════════════
def skewer_B():
    return cyl_z(XB, YB, -K.BOARD_T, SK_B - K.BOARD_T, K.SKEWER_D / 2)


def skewer_fix():
    return cyl_z(XF, YF, -K.BOARD_T, SK_FIX - K.BOARD_T, K.SKEWER_D / 2)


def pin_skewer():
    pc = world_from_arm(0, S_MID, T_PIN)
    return tf(mf.Manifold.cylinder(float(PIN_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 32),
              [[0, 0, 1, XB - PIN_LEN / 2], [1, 0, 0, pc[1]], [0, 1, 0, pc[2]]])


def ring_B():
    return (cyl_z(XB, YB, RING_Z0, RING_Z0 + RING_T, K.RING_OD / 2)
            - cyl_z(XB, YB, RING_Z0 - 1, RING_Z0 + RING_T + 1, K.RING_D / 2))


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0) - cyl_z(XB, YB, -7, 1, K.FIT_D / 2) - cyl_z(XF, YF, -7, 1, K.FIT_D / 2)
    return dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=bracket_asm(),
                skB=skewer_B(), skF=skewer_fix(), ring=ring_B(), pin=pin_skewer())


def movers(theta, lift=0.0, fwd=0.0):
    """gearA 와 crank(굴대 포함)는 한 몸(도는 몸)이지만 그림에서 따로 칠하려고 나눠 둬요"""
    return dict(gearA=gear_A(theta, lift), gearB=gear_B(theta, fwd), crank=crank_asm(theta, lift), knob=knob_skewer(theta, lift))


ONE_BODY = {("gearA", "crank")}
KO = dict(gearA="작은 기어", gearB="큰 기어", crank="손잡이·굴대", knob="손잡이 꼬치", board="뒤판", base="바닥판", bracket="받침",
          skB="큰 기어 꼬치", skF="받침 고정 꼬치", ring="고리", pin="가로 꼬치")


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="043-rotor.stl", label="작은 베벨기어(이 26개) + 굴대(기어에 붙은 굵은 둥근 축) + 손잡이, 모두 한 몸이라 「도는 몸」이라고 불러요", count=1, make=rotor_print,
         pose="손잡이 윗면을 바닥에 놓고 굴대가 위로, 작은 기어의 이가 맨 위를 보게 뽑아요. 작은 기어의 뒷면(평평한 원과 둘레 비탈)이 공중에 떠서, 프린터 설정에서 서포트를 켜서(공중에 뜬 곳을 받쳐 주는 임시 기둥) 뽑아요. 이 쪽의 이에는 서포트가 안 닿아요"),
    dict(file="043-gear-b.stl", label="큰 베벨기어(이 36개, 가운데 꼬치 구멍)", count=1, make=gearB_print,
         pose="평평한 뒷면을 바닥에 놓고 이가 위를 보게 뽑아요. 뒷면 둘레는 45° 비탈이라 서포트 없이 뽑혀요"),
    dict(file="043-bracket.stl", label="받침(뒤판에 붙는 판 + 판 앞에 튀어나온 짧은 둥근 기둥(돋을 기둥) + 비스듬한 팔, 한 몸)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 팔이 위로 서게 뽑아요. 팔의 굴대 홈은 위로 트였고 가로 꼬치 구멍은 위가 좁아지는 모양이라 서포트 없음"),
]
SKEWERS = [
    dict(len=SK_B, count=1, use="큰 기어 축(뒤판 M8 구멍, 받침 판·돋을 기둥, 큰 기어, 앞 고리를 차례로 지나요)", at=[HOLE_B]),
    dict(len=SK_FIX, count=1, use="받침 고정(뒤판 M12 구멍에서 받침 뿌리 속까지)", at=[HOLE_FIX]),
    dict(len=PIN_LEN, count=1, use="받침 팔 홈 앞을 막는 가로 꼬치(굴대가 빠지지 않게)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 위에서 꽂음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []

GUIDE = dict(
    principle="베벨기어는 원뿔 모양으로 깎은 톱니바퀴예요. 두 원뿔의 뾰족한 끝(꼭짓점)을 한 점에 모으면, 두 축이 직각이 아니라 비스듬히 만나도 이가 맞물려 힘이 전해져요. "
              "여기서는 두 축이 75° 로 만나요. 큰 기어는 뒤판에 납작하게 붙어 이가 난 면이 앞(보는 사람 쪽)을 보고, 작은 기어는 축이 위로 서되 뒤로 조금(15°) 기울어 있어요. "
              "작은 기어는 이(톱니)가 26개, 큰 기어는 36개예요. 작은 기어의 이 26개가 지나가면 큰 기어도 이 26개가 밀려 가요. 큰 기어의 이는 36개라서 그만큼은 큰 기어가 한 바퀴보다 덜 돈 거예요. 그래서 작은 기어를 한 바퀴 돌리면 큰 기어는 0.72 바퀴만 돌아요. 반대로 말하면 작은 기어가 큰 기어보다 1.38배 빨리 돌아요.",
    steps=[
        f"꼬치를 잘라요. {SK_B} mm 1개, {SK_FIX} mm 1개, {KNOB_LEN} mm 1개, {PIN_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고 판 구멍 두 개를 {HOLE_B}·{HOLE_FIX} 구멍에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 구멍으로 밀어 받침 속까지 끝까지 넣어요. 꼬치 뒤끝이 뒤판 뒷면과 같아져요.",
        f"{SK_B} mm 꼬치를 뒤에서 {HOLE_B} 구멍으로 밀어 받침 판과 돋을 기둥을 지나게 해요. 뒤끝이 뒤판 뒷면과 같게 해요.",
        f"큰 기어를 이가 앞을 보게 {HOLE_B} 꼬치에 끼워 돋을 기둥(받침 판 앞에 튀어나온 둥근 기둥) 끝에 닿게 해요. 앞에서 2 mm 고리를 끼워 기어 가운데 통의 앞면에서 종이 한 장(0.2 mm)만큼 띄워요.",
        "도는 몸(작은 기어·굴대·손잡이가 한 몸)을 손잡이를 잡고 들어요. 작은 기어는 받침 팔 아래로, 손잡이는 팔 위로 오게 해서 앞에서 뒤로 밀어 굴대(기어에 붙은 굵은 축)를 팔의 홈 끝까지 넣어요. "
        "작은 기어의 이가 큰 기어의 이 사이로 들어가요(안 들어가면 손잡이를 조금 돌려요). 손잡이 가운데 통이 팔 윗면에 얹혀서 작은 기어의 높이가 저절로 맞아요.",
        f"{PIN_LEN} mm 꼬치를 받침 팔 옆의 가로 구멍에 끝까지 밀어 넣어 홈 앞을 막아요. 그다음 {KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 바닥까지 꽂아 손잡이로 써요.",
        "손잡이를 위에서 내려다보며 반시계 방향(시곗바늘 반대)으로 돌려요. 이때 큰 기어는 앞에서 바라봐도 반시계 방향으로, 더 천천히 돌아요. 두 기어의 이 하나씩에 펜으로 점을 찍고 몇 바퀴 도는지 세어 봐요.",
    ],
    ask=[
        "작은 기어를 18 바퀴 돌리면 큰 기어는 몇 바퀴 돌까요? 두 기어에 찍은 점이 처음 자리로 함께 돌아오려면 몇 바퀴를 돌려야 할까요?",
        "두 축이 직각(90°)으로 만나는 보통 베벨기어와 견주어 보세요. 축이 75° 로 만나면 두 원뿔의 뾰족함이 어떻게 달라졌나요? (힌트: 작은 기어 원뿔이 얼마나 눕는지 보세요.) 두 원뿔의 꼭짓점이 한 점에서 만나지 않으면 어떻게 될까요?",
    ],
    simplify=[
        "3D 모델은 큰 기어가 앞으로 50° 기울고 작은 기어의 축이 왼쪽 아래로 누워 있어요. 여기서는 큰 기어의 축을 뒤판 구멍 꼬치에 꽂으려고 앞뒤로 눕히고, 작은 기어의 축을 위로 세워 뒤로 15° 기울였어요. "
        "두 축이 75° 로 만나고 꼭짓점이 한 점에서 만나는 것은 모델과 같아요.",
        f"모델의 꼭짓점은 뒤판 구멍 {HOLE_B} 바로 앞이에요. 꼭짓점은 뒤판 앞면에서 {ZA:g} mm 앞에 두었어요(모델 36 mm). 손잡이가 뒤쪽으로 돌아왔을 때도 손가락이 뒤판에 끼지 않게 하려고 앞으로 옮겼어요.",
        f"이 수(36개, 26개)와 두 축 사이 각(75°)은 모델과 같아요. 이 크기(모듈 — 이 하나의 크기를 나타내는 수)는 3D 모델의 1.15 mm 를 {MOD:g} mm 로 키웠어요. "
        f"그래서 큰 기어 피치 지름(두 기어가 맞닿아 구르는 원의 지름)이 {2 * GB.rp:g} mm, 작은 기어가 {2 * GA.rp:g} mm 예요(모델 41, 30 mm). 이가 너무 작으면 0.4 mm 노즐로 이끝이 잘 안 나오기 때문이에요.",
        f"두 기어의 이를 보통보다 조금 낮게(이끝 높이 모듈의 {ADD / MOD:.2f}배) 깎았어요. 이 폭은 {FACE:g} mm 예요(모델 8 mm).",
        "모델의 축 받침(보스와 기둥 두 개) 대신 받침 하나가 두 축을 함께 잡아요. 큰 기어 축은 꼬치이고, 작은 기어 축은 기어·손잡이와 한 몸인 굴대(지름 6 mm)예요. 모델에는 손잡이가 없어서 작은 기어 축 끝에 손잡이를 달았어요.",
        "모델은 두 축이 꼭짓점 너머로 이어지는데, 여기서는 큰 기어 축이 기어 앞에서, 작은 기어 축이 기어 뒷면에서 끝나요(서로 부딪치지 않게).",
        "큰 기어는 속을 접시처럼 비우고 뒷면 판으로 허브와 이었어요. 작은 기어에는 가벼움 구멍 6개를 뚫었어요. 돌 때 기어가 도는 것이 잘 보여요.",
    ],
    note="큰 기어와 받침은 서포트(공중에 뜬 곳을 받치는 임시 기둥) 없이, 도는 몸은 서포트를 켜서(작은 기어 뒷면 아래만) 위 자세로 뽑아요. 기어 이는 작으니(모듈 1.6, 이의 크기를 나타내는 수) 프린터 설정에서 노즐(재료가 나오는 끝, 0.4 mm), 한 겹의 두께 0.12~0.16 mm, 벽(바깥 겉면을 쌓는 겹) 3겹 이상을 권해요. "
         "도는 몸의 서포트를 뗀 뒤 작은 기어 뒷면에 남은 자국은 칼로 다듬어요(받침 팔 아랫면과 0.3 mm 떨어져 있어요). "
         "기어가 뻑뻑하면 큰 기어 앞 고리를 조금 앞으로 옮겨 보세요.",
)


# ═════════════════ 검사 ═════════════════
def _measure_axes():
    """받침을 재어 봄: 높이 두 곳에서 수평으로 잘라 굴대 홈 뒤 끝을 찾아 홈(= 작은 기어 축)의 방향과 자리를 구해요.
    돋을 기둥 앞면 높이도 재요."""
    br = bracket_asm()
    ym = YB + CT * S_MID
    pts = []
    for y in (ym - 4.0, ym + 4.0):
        sec = K.D.man_slice(tf(br, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, y]]), 0.0)      # (x, z)
        seg = sec.intersection(LineString([(XB, -1.0), (XB, 200.0)]))
        pts.append((y, seg.bounds[3]))                                                       # 홈 뒤 끝(그 앞은 트임)
    (y1, zb1), (y2, zb2) = pts
    d = np.array([0.0, y2 - y1, zb2 - zb1])
    d /= np.linalg.norm(d)
    tilt = math.atan2(-d[2], d[1])
    ang = math.degrees(math.acos(float(d @ np.array([0.0, 0.0, -1.0]))))                    # 큰 기어 축(뒤로)과 사이 각
    zc1 = zb1 + (BORE_D / 2) / math.cos(tilt)                                                # y1 높이에서 축 자리
    z_at_B = zc1 + (YB - y1) * (d[2] / d[1])                                                 # 축이 큰 기어 축 높이(YB)에 올 때 앞뒤 자리
    # 옆 벽 반지름(팔 가운데 높이에서 팔 좌표로 잘라)
    sec_l = K.D.man_slice(tf(br, M_ARM_INV_ROWS_S(S_MID)), 0.0)                              # (u, t)
    r_side = min(Point(0, 0).distance(sec_l.intersection(box(0.01, -1, 20, 1))),
                 Point(0, 0).distance(sec_l.intersection(box(-20, -1, -0.01, 1))))
    r_back = Point(0, 0).distance(sec_l)
    open_front = not sec_l.intersects(Point(0, -(T_FRONT - 0.3)).buffer(BORE_D / 2 - 0.05))
    # 돋을 기둥 앞면
    probe = br ^ bx(XB + 4.0, XB + 4.2, YB - 0.1, YB + 0.1, -1, 60)
    boss_front = probe.bounding_box()[5]
    # 팔 윗면(팔 좌표 s), 홈 옆 갈래에서
    arm_l = tf(br, M_ARM_INV)
    probe2 = arm_l ^ bx(BORE_D / 2 + 1.5, BORE_D / 2 + 1.7, 20, 120, -0.1, 0.1)
    arm_top = probe2.bounding_box()[4]
    return dict(d=d, ang=ang, z_at_B=z_at_B, zc1=zc1, y1=y1, r_side=r_side, r_back=r_back, open_front=open_front,
                boss_front=boss_front, arm_top=arm_top)


def M_ARM_INV_ROWS_S(s):
    """세계 → (u, −t, s − s0) : 팔 좌표에서 s = s0 면으로 자르게(홈이 트인 쪽이 둘째 좌표 −)"""
    return [[1, 0, 0, -XB], [0, -ST, -CT, ST * YB + CT * ZA], [0, CT, -ST, -CT * YB + ST * ZA - s]]


def _step_at(m, f, lo, hi, thr):
    for _ in range(30):
        mid = (lo + hi) / 2
        if (K.D.man_slice(m, mid).area > thr) == f:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def _rotor_measure():
    """도는 몸을 잘라 재어 봄: 손잡이 허브 아랫면과 작은 기어 뒷면(축 방향 자리)"""
    m = rotor_local()
    shaft_a = math.pi * (SHAFT_D / 2) ** 2
    hub_bottom = _step_at(m, True, GA.w_b + 1.0, CR_S1 - 1.0, shaft_a * 1.5)
    back = _step_at(m, False, GA.a, CR_S0 - 1.0, shaft_a * 1.5)
    return hub_bottom, back


def _free_range(theta, lift=0.0, fwd=0.0, lim=3.0, step=0.05):
    """A 를 theta 에 두고 B 만 더 돌려 볼 때 겹치지 않는 범위(B 의 각, 도)"""
    a = gear_A(theta, lift)
    ok = [e for e in np.arange(-lim, lim + 1e-9, step) if vol(a ^ gear_B(theta, fwd, e)) < 1e-6]
    return (min(ok), max(ok)) if ok else None


def _tip(g):
    tip_h = 2 * g.ra_v * g.psi(g.ra_v)
    eps = (math.sqrt(g.ra_v ** 2 - g.rb_v ** 2) - g.rv * math.sin(ALPHA))
    return tip_h, tip_h * g.s_toe, eps


def _mm(g):
    return "5 넘게" if g >= 4.99 else f"{g:.2f}"


def check():
    rows = []
    # 1. 축 자리와 축 사이 각(받침을 잘라 재어 봄)
    ms = _measure_axes()
    holes_ok = K.name_of(XB, YB) == HOLE_B and K.name_of(XF, YF) == HOLE_FIX
    pc = world_from_arm(0, S_MID, T_PIN)
    pin_clr = T_PIN - K.SKEWER_D / 2 - SHAFT_D / 2
    rows.append(K.row("축 자리: 큰 기어 축은 뒤판 구멍, 작은 기어 축은 받침 팔 홈(뒤 반원 + 앞을 막는 가로 꼬치, 잘라 잼)",
                      holes_ok and abs(ms["r_back"] - BORE_D / 2) < 0.05 and abs(ms["r_side"] - BORE_D / 2) < 0.05 and ms["open_front"] and 0.1 <= pin_clr <= 0.3,
                      f"큰 기어 축 {HOLE_B}, 받침 고정 {HOLE_FIX}. 팔을 잘라 재면 굴대 자리에서 홈 뒤 벽까지 {ms['r_back']:.2f}, 옆 벽까지 {ms['r_side']:.2f} mm"
                      f"(굴대 반지름 {SHAFT_D / 2:g}), 홈 앞은 {'트여 있어 굴대를 앞에서 넣어요' if ms['open_front'] else '막혀 있어요'}. 꼭 끼운 가로 꼬치와 굴대 사이 {pin_clr:.2f} mm"))
    rows.append(K.row("두 축 사이 각 75° (받침 홈을 두 높이에서 잘라 잰 방향)", abs(ms["ang"] - 75.0) < 0.3 and abs(math.degrees(SIGMA) - 75.0) < 1e-9,
                      f"홈 방향이 큰 기어 축과 이루는 각 {ms['ang']:.2f}°. 작은 기어 축은 세로에서 뒤로 {90 - ms['ang']:.2f}° 기울어요"))
    # 2. 두 원뿔 꼭짓점이 한 점에서 만남
    hub_b, back_m = _rotor_measure()
    a_apex_s = ms["arm_top"] - (hub_b - back_m) - GA.w_b       # 작은 기어 꼭짓점의 축 위 자리(꼭짓점 O 에서)
    b_apex_z = ms["boss_front"] + GB.w_b                       # 큰 기어 꼭짓점(돋을 기둥 앞면 + 꼭짓점~뒷면)
    d = ms["d"]
    q = np.array([XB, ms["y1"], ms["zc1"]])                     # 잰 작은 기어 축 위의 한 점
    foot = q + d * float((P0 - q) @ d)                          # 그 축에서 꼭짓점 자리에 가장 가까운 점
    apexA = foot + d * a_apex_s
    apexB = np.array([XB, YB, b_apex_z])
    dist = float(np.linalg.norm(apexA - apexB))
    axis_miss = abs(ms["z_at_B"] - b_apex_z)
    rows.append(K.row("두 원뿔 꼭짓점이 한 점에서 만남(잰 축과 잰 높이로)", dist < 0.1 and axis_miss < 0.1,
                      f"큰 기어 꼭짓점: 돋을 기둥 앞면 {ms['boss_front']:.2f} + 꼭짓점에서 기어 뒷면까지 {GB.w_b:g} = 뒤판 앞 {b_apex_z:.2f} mm. "
                      f"작은 기어 축(잰 홈)은 큰 기어 축 높이에서 뒤판 앞 {ms['z_at_B']:.2f} mm 를 지나요. "
                      f"작은 기어 꼭짓점: 팔 윗면 {ms['arm_top']:.2f} 에서 (손잡이 가운데 통 아랫면 ~ 기어 뒷면 {hub_b - back_m:.2f}, 잘라 잼)과 {GA.w_b:g} 를 뺀 자리. 두 꼭짓점 거리 {dist:.3f} mm"))
    # 3. 한 바퀴 맞물림(작은 기어 2° 마다 180 자세)
    worst, gmin, gmax = 0.0, 9e9, 0.0
    for i in range(180):
        th = 2.0 * i
        a, b = gear_A(th), gear_B(th)
        worst = max(worst, vol(a ^ b))
        g = a.min_gap(b, 3.0)
        gmin, gmax = min(gmin, g), max(gmax, g)
    rows.append(K.row("한 바퀴(작은 기어 2° 마다 180 자세) 두 기어 이 겹침 없음", worst < 1e-4 and gmin > 0.05,
                      f"겹친 부피 가장 큰 것 {worst:.5f} 세제곱 mm, 이 사이 가장 가까운 틈 {gmin:.2f}~{gmax:.2f} mm"))
    # 4. 밀린 자세
    w2 = 0.0
    for lift, fwd in [(GAP_A, 0.0), (0.0, GAP_B), (GAP_A, GAP_B)]:
        for i in range(36):
            th = 10.0 * i + 0.7
            w2 = max(w2, vol(gear_A(th, lift) ^ gear_B(th, fwd)))
    rows.append(K.row("작은 기어가 축 따라 0.3, 큰 기어가 앞으로 0.2 밀린 자세에서도 겹침 없음(36 자세씩)", w2 < 1e-4, f"겹친 부피 가장 큰 것 {w2:.5f} 세제곱 mm"))
    # 5. 늘 물려 있음 + 속도 비
    pitch_a = 360.0 / Z2
    ths = [pitch_a * k / 6 for k in range(7)]
    fr = [_free_range(t) for t in ths]
    fr_w = [_free_range(t, GAP_A, GAP_B) for t in (0.0, pitch_a / 2)]
    ok_fr = all(f is not None for f in fr + fr_w)
    play = [f[1] - f[0] for f in fr] if ok_fr else [0]
    mids = [(f[0] + f[1]) / 2 for f in fr] if ok_fr else [0]
    meas = RATIO - (mids[-1] - mids[0]) / (ths[-1] - ths[0]) if ok_fr else 0
    rows.append(K.row("늘 물려 있음(작은 기어를 잡고 큰 기어만 돌려 볼 때 노는 각)", ok_fr and max(play) < 2.0 and min(play) > 0.2,
                      f"제자리 {min(play):.2f}~{max(play):.2f}°, 둘 다 밀린 자세 {min(f[1] - f[0] for f in fr_w):.2f}° (큰 기어의 맞닿아 구르는 원에서 {math.radians(max(play)) * GB.rp:.2f} mm)" if ok_fr else "물리지 않는 자세 있음"))
    cone_ok = abs(math.degrees(D1 + D2) - 75.0) < 1e-9 and abs(GB.ao - GA.ao) < 1e-6
    rows.append(K.row("속도 비 26 대 36 (잇수와 실제 맞물림 모두)", abs(meas - RATIO) < 0.01 * RATIO and cone_ok,
                      f"잇수로 보면 작은 기어 1 바퀴에 큰 기어 {RATIO:.3f} 바퀴(큰 기어 1 바퀴에 작은 기어 {Z1 / Z2:.2f} 바퀴). "
                      f"작은 기어를 이 한 칸({pitch_a:.2f}°) 돌리는 동안 맞물려 따라 돈 큰 기어 각에서 잰 비 {meas:.4f}. "
                      f"원뿔 반각(원뿔 옆면과 축 사이 각) {math.degrees(D1):.2f}° + {math.degrees(D2):.2f}° = 75°, 두 원뿔 길이 {GB.ao:.2f} = {GA.ao:.2f} mm. 작은 기어가 위에서 보아 반시계로 돌면 큰 기어는 앞에서 보아 반시계로 돌아요"))
    # 6. 이 모양
    tb, ttb, eb = _tip(GB)
    ta, tta, ea = _tip(GA)
    eps = (eb + ea) / (math.pi * MOD * math.cos(ALPHA))
    rows.append(K.row("이 모양: 물림률·이끝 두께(0.4 mm 노즐로 0.8 mm 넘게)·뿌리 깎임 없음", eps >= 1.3 and min(ttb, tta) >= 0.8 and min(GB.zv, GA.zv) > 17,
                      f"같은 이 모양의 평기어로 바꿔 보면 잇수 큰 기어 {GB.zv:.1f}, 작은 기어 {GA.zv:.1f}(둘 다 17 넘어 뿌리가 안 깎임), 물림률 {eps:.2f}(한 번에 이가 1~2쌍 물려요). "
                      f"이끝 두께 바깥 끝 {tb:.2f}·{ta:.2f}, 꼭짓점 쪽 끝 {ttb:.2f}·{tta:.2f} mm(큰·작은). 이 폭 {FACE:g}(원뿔 길이 {GB.ao:.1f} 의 {FACE / GB.ao:.2f})"))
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
                    worst, where = v, f"{KO[a]}와 {KO[b]} {th}°"
            for nm, s in S.items():
                v = vol(mv[a] ^ s)
                if v > worst:
                    worst, where = v, f"{KO[a]}와 {KO[nm]} {th}°"
    rows.append(K.row("부품 겹침 0 (손잡이 12 자세, 기어·받침·꼬치·가로 꼬치·고리·뒤판·바닥판)", worst < 1e-3, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}".rstrip()))
    # 7b. 조립 순서: 도는 몸을 앞(홈이 트인 쪽)에서 밀어 넣음
    pw, pwhere = 0.0, ""
    fixed = {k: v for k, v in S.items() if k != "pin"}
    for th in (0.0, pitch_a / 2):
        fixed["gearB"] = gear_B(th)
        rot = dict(gearA=gear_A(th), crank=crank_asm(th))
        for dd in (0.05, 0.3, 0.7, 1.2, 2.0, 3.0, 4.5, 6.0, 9.0, 13.0, 18.0, 25.0, 32.0):
            off = NN * dd
            for a, ma in rot.items():
                mt = ma.translate(tuple(float(v) for v in off))
                for b, mb in fixed.items():
                    v = vol(mt ^ mb)
                    if v > pw:
                        pw, pwhere = v, f"{KO[a]}와 {KO[b]} {dd:g} mm 앞"
    rows.append(K.row("조립 순서: 도는 몸을 홈이 트인 앞쪽에서 밀어 넣으면 굴대가 홈에 들고 작은 기어가 걸리지 않고 맞물림", pw < 1e-3,
                      f"제자리보다 32 mm 앞부터 제자리까지 13 자리와 손잡이 2 자세에서 가장 큰 겹침 {pw:.4f} 세제곱 mm {pwhere}".rstrip()
                      + ". 작은 기어는 팔 아래, 손잡이는 팔 위로 지나가요"))
    # 8. 틈
    mv0 = movers(0.0)
    g_arm = mv0["gearA"].min_gap(S["bracket"], 3.0)
    g_bbr = mv0["gearB"].min_gap(S["bracket"] - cyl_z(XB, YB, PL_T - 0.5, PL_T + BOSS_T + 1, BOSS_R + 0.5), 5.0)
    g_ab = min(gear_A(float(t)).min_gap(S["skB"] + S["ring"], 5.0) for t in (0, 7))
    arm_pad = crank_local() - K.prism(circ(CR_HUB_R + 0.3, 64), GA.w_b - 1.0, CR_S1 + 1.0)        # 허브(팔 윗면에 얹힘)를 뺀 손잡이 팔·끝 돋을
    g_cr = min(_place_A(arm_pad, float(t)).min_gap(S["bracket"], 5.0) for t in range(0, 360, 30))
    g_pin = mv0["crank"].min_gap(S["pin"], 3.0)
    rows.append(K.row("움직이는 부품과 받침 사이 틈",
                      g_arm >= GAP_A - 0.01 and g_bbr >= 2.0 and g_ab >= 2.0 and g_cr >= 1.5 and 0.1 <= g_pin <= 0.3,
                      f"작은 기어 뒷면과 팔 아랫면 사이 {g_arm:.2f} mm, 큰 기어와 받침 사이(돋을 기둥 빼고) {_mm(g_bbr)}, 작은 기어와 큰 기어 꼬치·고리 사이 {_mm(g_ab)}, "
                      f"손잡이 팔·끝 돋을과 받침 사이 {_mm(g_cr)}(12 자세), 굴대와 가로 꼬치 사이 {g_pin:.2f}. 큰 기어 뒷면은 돋을 기둥(반지름 {BOSS_R:g})에만, 손잡이는 가운데 통만 팔 윗면에 닿아요"))
    # 9. 손잡이
    tops = []
    to_a = [[1, 0, 0, -XB], [0, CT, -ST, -CT * YB + ST * ZA], [0, ST, CT, -ST * YB - CT * ZA]]
    for nm in ("bracket", "skF", "skB", "ring", "pin"):
        tops.append(tf(S[nm], to_a).bounding_box()[4])
    for nm in ("gearA", "gearB"):
        tops.append(tf(mv0[nm], to_a).bounding_box()[4])
    zs, grip = [], []
    for t in range(0, 360, 5):
        m = crank_asm(float(t)) + knob_skewer(float(t))
        bb = m.bounding_box()
        zs.append((bb[2], bb[5]))
        grip.append(knob_skewer(float(t)).bounding_box()[2])        # 손으로 쥐는 손잡이 꼬치의 가장 뒤(뒤판 쪽) 면
    zmin, zmax, gmin_k = min(z[0] for z in zs), max(z[1] for z in zs), min(grip)
    rows.append(K.row("손잡이(축에서 18 mm 넘게, 맨 위·앞에서 손이 닿음, 앞끝 60 mm 안, 뒤로 왔을 때 손가락 자리 10 mm 넘게)",
                      KNOB_R >= 18.0 and CR_S0 >= max(tops) - 1e-6 and zmax <= 60.0 and gmin_k >= 10.0,
                      f"손잡이 꼬치 구멍이 축에서 {KNOB_R:g} mm. 손잡이는 작은 기어 축을 따라 다른 모든 부품보다 위(손잡이 가운데 통 아랫면 {CR_S0:.1f}, 다른 부품 가장 높은 곳 {max(tops):.1f})에서 돌아 아무것도 안 닿아요. "
                      f"한 바퀴(5° 마다) 돌리는 동안 손잡이와 손잡이 꼬치는 뒤판 앞면에서 {zmin:.1f}~{zmax:.1f} mm 사이에 있어요. "
                      f"손잡이가 뒤로 왔을 때 손잡이 꼬치와 뒤판 사이 {gmin_k:.1f} mm(손가락이 들어가는 자리)"))
    # 10. 꼬치
    b_front = SK_B - K.BOARD_T
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔", all(s["len"] % 5 == 0 for s in SKEWERS) and b_front <= 40 and b_front - (RING_Z0 + RING_T) >= 1.0
                      and SK_FIX - K.BOARD_T == FIX_DEPTH and PL_W <= PIN_LEN <= PL_W + 2,
                      f"{HOLE_B} {SK_B} mm: 뒤판 앞으로 {b_front:g} mm(받침 판·돋을 기둥이 {PL_T + BOSS_T:g} mm 까지 잡아 줘서 매달린 길이 {b_front - PL_T - BOSS_T:g}), 고리 앞으로 {b_front - RING_Z0 - RING_T:.1f} mm 나옴. "
                      f"{HOLE_FIX} {SK_FIX} mm: 받침 속 {FIX_DEPTH:g} mm. 가로 꼬치 {PIN_LEN} mm(팔 폭 {PL_W:g}, 양쪽으로 {(PIN_LEN - PL_W) / 2:g} mm 나옴). 손잡이 {KNOB_LEN} mm(구멍 속 {PAD_H - KNOB_FLOOR:g})"))
    # 11. 쌓기
    stack_ok = abs(ms["boss_front"] - (PL_T + BOSS_T)) < 0.02 and abs(B_HUB_FRONT_Z + GAP_B - RING_Z0) < 1e-9 and abs(ms["arm_top"] - CR_S0) < 0.02 \
        and abs((hub_b - back_m) - (CR_S0 - GA.w_b)) < 0.02
    rows.append(K.row("앞뒤(큰 기어 축)·축 방향(작은 기어 축) 쌓기", stack_ok,
                      f"큰 기어 축(뒤판 앞면에서): 판 0~{PL_T:g}, 돋을 기둥 ~{PL_T + BOSS_T:g}, 큰 기어 {PL_T + BOSS_T:g}~{B_HUB_FRONT_Z:g}(기어 가운데 통 앞면), 고리 {RING_Z0:g}~{RING_Z0 + RING_T:g}, 꼬치 끝 {b_front:g}. "
                      f"작은 기어 축(꼭짓점에서): 기어 뒷면 {GA.w_b:g}, 팔 {S0:g}~{S_TOP:g}, 손잡이 {CR_S0:g}~{CR_S1:g}(가운데 통이 팔 윗면에 얹힘)"))
    # 12. 살 두께
    walls, mer_thin = {}, {}
    for kind, g in (("B", GB), ("A", GA)):
        gl = gear_local(kind)
        # 꼭짓점 쪽 끝의 이뿌리 모서리(안쪽 끝 면과 이뿌리 원뿔이 거의 직각으로 만나는 곳)를 가로로 자르면 얇은 띠처럼 보여서, 그 모서리에서 2.5 mm 뒤부터 잘라 봐요
        w_corner = g.s_toe * (g.a + DED * math.sin(g.delta))
        for w in np.linspace(w_corner + 2.5, g.w_b - 0.3, 6):
            mw = K.min_wall(K.D.man_slice(gl, float(w)))
            if mw is not None:
                walls[f"{'큰' if kind == 'B' else '작은'} 기어(꼭짓점에서 {w:.1f} mm 자른 면)"] = mw
        # 그 모서리 둘레(위에서 뺀 곳 포함)는 축을 품은 면으로 세로로 잘라(이 사이 골과 이 가운데 두 곳) 2 mm 보다 얇은 살이 있는지 봐요
        for nm, ang in (("이 사이 골", 180.0 / g.z), ("이 가운데", 0.0)):
            sec = K.D.man_slice(tf(gl.rotate((0, 0, -ang)), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
            sec = sec.intersection(box(0, -100, 100, 100))
            thin = K.D.thin_area(sec, K.MIN_WALL)
            mer_thin[f"{'큰' if kind == 'B' else '작은'} 기어 {nm}"] = thin
    fix_top = S_TOP - (CT * (YF + K.FIT_D / 2 - YB) - ST * (0 - ZA))          # 뒤판 앞면에서 구멍 위 ↔ 팔 윗면(수직 거리)
    fix_bot = (CT * (YF - K.FIT_D / 2 - YB) - ST * (FIX_DEPTH + 0.5 - ZA)) - S0
    walls.update({"판 M8 구멍 옆": PL_W / 2 - K.FIT_D / 2, "판 아래": YB - PL_Y0 - K.FIT_D / 2, "돋을 기둥": BOSS_R - K.FIT_D / 2,
                  "M12 구멍 위": fix_top, "M12 구멍 아래(구멍 끝에서 팔 아랫면)": fix_bot,
                  "M12 구멍 옆": PL_W / 2 - K.FIT_D / 2, "팔 홈 옆 갈래": PL_W / 2 - BORE_D / 2,
                  "팔 가로 꼬치 구멍 위아래": (ARM_T - K.FIT_D) / 2 - 0.2, "팔 앞끝": T_FRONT - T_PIN - K.FIT_D / 2,
                  "손잡이 끝 돋을": PAD_R - K.FIT_D / 2, "손잡이 구멍 바닥": KNOB_FLOOR, "큰 기어 가운데 통": HUB_R - K.TURN_D / 2,
                  "큰 기어 뒷면 판": WEB_T})
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    mt = max(mer_thin.values())
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and mt < 0.2,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 기어를 가로로 자른 면 {min(v for k, v in walls.items() if '기어(' in k):.2f} mm. "
                      f"기어를 축을 품은 면으로 세로로 자르면 2 mm 보다 얇은 곳 넓이 가장 큰 것 {mt:.2f} 제곱 mm(모서리 끝만, 0.2 아래)"))
    # 13. 서포트
    rep = []
    ok_ov = True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        bad = (nz < -0.72) & (zc > 0.05)
        if p["file"] == "043-rotor.stl":
            z_back = CR_S1 - GA.w_b                       # 뽑는 자세에서 작은 기어 뒷면 높이
            z_heel = CR_S1 - (GA.a + DED * math.sin(GA.delta))
            on_back = bad & (zc > z_back - 0.05) & (zc < z_heel + 0.3)
            rest = float(ar[bad & ~on_back].sum())
            ok_ov &= rest < 60.0 and "서포트를 켜서" in p["pose"]
            rep.append(f"도는 몸: 서포트로 받칠 작은 기어 뒷면 {float(ar[on_back].sum()):.0f} 제곱 mm(바닥에서 {z_back:.1f}~{z_heel:.1f} mm), 그 밖 {rest:.0f} 제곱 mm")
        else:
            area = float(ar[bad].sum())
            ok_ov &= area < 60.0
            rep.append(f"{'큰 기어' if 'gear' in p['file'] else '받침'} {area:.0f} 제곱 mm")
    rows.append(K.row("서포트: 큰 기어·받침은 없이, 도는 몸은 작은 기어 뒷면 아래만", ok_ov,
                      "뽑는 자세에서 수평에서 45° 보다 눕어 아래를 보는 면 넓이: " + ", ".join(rep) + ". 큰 기어 뒷면 둘레 비탈 45°, 팔 홈은 위로 트임, 가로 꼬치 구멍은 위가 좁아지는 모양, 막힌 구멍 천장만 다리로 건너요"))
    # 14. 구멍·굴대
    rows.append(K.row("구멍 크기·굴대 여유", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs((BORE_D - SHAFT_D) / 2 - 0.2) < 1e-9,
                      f"큰 기어 꼬치 구멍 지름 {K.TURN_D}, 받침·손잡이·가로 꼬치 구멍 지름 {K.FIT_D}(꼬치 {K.SKEWER_D}). 굴대 지름 {SHAFT_D:g}, 팔 홈 폭 {BORE_D:g}(한쪽 0.2)"))
    # 15. 무대 안
    b_low = YB - GB.r_tip
    xs = [XB - KNOB_R - PAD_R, XB + KNOB_R + PAD_R]
    rows.append(K.row("무대 안(바닥판 위, 뒤판 가로 안)", b_low > K.BASE_TOP + 20 and xs[0] > K.BOARD_X[0] and xs[1] < K.BOARD_X[1],
                      f"큰 기어 맨 아래 이가 바닥판 윗면에서 {b_low - K.BASE_TOP:.1f} mm 위. 손잡이가 도는 폭 {xs[1] - xs[0]:g} mm 가 뒤판 안에 들어가요(뒤판 오른쪽 끝까지 {K.BOARD_X[1] - xs[1]:g} mm 남음)"))
    return rows


# ═════════════════ 그림 ═════════════════
def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


TH0 = 30.0


@lru_cache(None)
def _views():
    S = statics()
    mv = movers(TH0)
    fr = {k: _front(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    sd = {k: _side(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    return fr, sd


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 720)
    f.text(20, 28, f"{NO:03d} 엇각 기어 (2) — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 회청 = 멈춤 고리. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    sc = 3.3
    # ── 앞에서 ──
    f.at(150, 700, sc)
    f.text(f.xy(-12, 0)[0], 92, "앞에서 본 모습", "t", px=True)
    f.board(cols=("H", "R"), rows=(4, 15))
    f.printed(fr["bracket"], 0.9)
    f.path(fr["skF"], "#d9b47a", "#6b4f2a", 0.8, 0.5)
    f.printed(fr["gearB"], 0.95)
    f.path(fr["ring"], "#dbe3ec", "#64748b", 1.0)
    f.skewer_end(XB, YB, "", 0)
    f.printed(fr["gearA"], 0.9, "hp2")
    f.path(fr["pin"], "#d9b47a", "#6b4f2a", 0.8, 0.9)
    f.printed(fr["crank"], 0.95)
    f.path(fr["knob"], "#d9b47a", "#6b4f2a", 0.9)
    f.text(XB + 6, YB - 7, HOLE_B, "hn", "start")
    f.arc_arrow(XB, YB, GB.r_tip + 4, 200, 240)
    f.text(XB, 33, "큰 기어: 앞에서 보아 반시계(빨간 화살표)", "s", "middle")
    f.label(XB + KNOB_R * math.cos(math.radians(TH0)) + 1.5, 168, 78, 178, "손잡이 꼬치", "start", "s")
    f.label(XB + 14, 156, 78, 162, "손잡이(위에서 돌려요)", "start", "s")
    pc = world_from_arm(0, S_MID, T_PIN)
    f.label(XB + PIN_LEN / 2, pc[1], 78, 146, "받침 팔(굴대 홈 + 가로 꼬치)", "start", "s")
    f.label(XB + 18, YB + 33, 78, 130, "작은 기어(손잡이와 한 몸)", "start", "s")
    f.label(XB + 27, YB + 4, 78, 104, "큰 기어(이가 앞을 봐요)", "start", "s")
    f.label(XB + 5, YB - 6, 78, 74, "받침 판·돋을 기둥", "start", "s")
    # ── 왼쪽에서 ──
    f.at(600, 700, sc)
    f.text(f.xy(30, 0)[0], 92, "왼쪽에서 본 모습 (왼쪽이 뒤판, 오른쪽이 앞)", "t", px=True)
    f.path(box(-K.BOARD_T, 40, 0, 173), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["bracket"], 0.9)
    f.path(sd["skF"], "#d9b47a", "#6b4f2a", 0.8, 0.6)
    f.path(sd["skB"], "#d9b47a", "#6b4f2a", 0.9)
    f.printed(sd["gearB"], 0.9)
    f.path(sd["ring"], "#dbe3ec", "#64748b", 1.0)
    f.printed(sd["gearA"], 0.85, "hp2")
    f.path(sd["pin"], "#d9b47a", "#6b4f2a", 0.9)
    f.printed(sd["crank"], 0.95)
    f.path(sd["knob"], "#d9b47a", "#6b4f2a", 0.9)
    blue = ' stroke-dasharray="5 3" stroke="#2563eb"'
    f.line(-3, YB, ZA + 8, YB, "dim", extra=blue)
    e = P0 + AXA * (CR_S1 + 6)
    s0 = P0 - AXA * 8
    f.line(s0[2], s0[1], e[2], e[1], "dim", extra=blue)
    g = np.array([0.0, math.sin(D1), -math.cos(D1)]) * GB.ao * 1.05 + P0
    f.line(ZA, YB, g[2], g[1], "dim", extra=' stroke-dasharray="2 2" stroke="#dc2626"')
    X, Y = f.xy(ZA, YB)
    f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="4" fill="#dc2626"/>')
    f.label(ZA, YB, 62, 84, "두 원뿔의 꼭짓점(한 점)", "start", "s")
    f.label(g[2] + 2, g[1] - 2, 62, 104, "맞물리는 선(빨간 점선)", "start", "s")
    f.label(e[2], e[1], 62, 178, "작은 기어 축(뒤로 15°)", "start", "s")
    f.label(pc[2] + 1.5, pc[1], 62, 152, "가로 꼬치(홈 앞을 막아요)", "start", "s")
    f.label(P0[2] + AXA[2] * 30, P0[1] + AXA[1] * 30 + 1, 62, 128, "작은 기어(축을 따라 보면 원)", "start", "s")
    f.label(-2, YB, -16, 66, "큰 기어 축(앞뒤)", "end", "s")
    f.text(-3, 33, "뒤판", "s")
    f.dimension(0, 48, ZA, 48, f"{ZA:g}", off=(0, -6))
    # 각 표시
    arc = [(ZA + 9 * math.cos(math.radians(a)), YB + 9 * math.sin(math.radians(a))) for a in np.linspace(105, 180, 16)]
    f.path(LineString(arc).buffer(0.25), "#2563eb", "none", 0)
    f.text(ZA - 13 * math.cos(math.radians(38)), YB + 13 * math.sin(math.radians(38)) - 1.5, "75°", "t", "middle", color="#2563eb")
    lines = [f"꼬치: {SK_B} mm 는 {HOLE_B}(큰 기어 축), {SK_FIX} mm 는 {HOLE_FIX}(받침 고정), {PIN_LEN} mm 는 팔 가로 구멍, {KNOB_LEN} mm 는 손잡이. 멈춤 고리 2 mm 1개(큰 기어 앞).",
             "손잡이를 위에서 보아 반시계로 돌리면 큰 기어는 앞에서 보아 반시계로 돌아요. 작은 기어 1 바퀴에 큰 기어 0.72 바퀴(이 26개 대 36개).",
             f"두 축은 75° 로 만나고, 두 원뿔의 꼭짓점이 {HOLE_B} 앞 {ZA:g} mm 한 점에서 만나요. 받침 하나가 두 축을 함께 잡아 이 점이 어긋나지 않아요."]
    for i, ln in enumerate(lines):
        f.text(20, 650 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 엇각 기어 (2) 조립")


def draw_parts():
    f = K.Fig(1000, 900)
    f.text(20, 28, f"{NO:03d} 엇각 기어 (2) — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    side = lambda m: K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))   # 뽑는 자세 옆모습(x, z)
    # ── 큰 기어 위에서 ──
    f.at(160, 235, 3.2)
    title(160, 66, "큰 기어 위에서 (뽑는 자세, 1개)")
    gp = gearB_print()
    f.printed(K.D.man_plan(gp))
    f.path(circ(GB.rp, 128), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.dimension(-GB.r_tip, GB.r_tip + 4, GB.r_tip, GB.r_tip + 4, f"이끝 지름 {2 * GB.r_tip:.1f}", off=(0, -8))
    f.text(0, GB.r_tip + 14, f"파란 점선 = 기어가 맞닿아 구르는 원(지름 {2 * GB.rp:g}), 이 {Z1}개", "s")
    f.label(0, -2.8, 0, -GB.r_tip - 9, f"가운데 꼬치 도는 구멍 지름 {K.TURN_D:g}", "middle", "s")
    # ── 큰 기어 옆 ──
    f.at(470, 215, 3.2)
    title(470, 66, "큰 기어 옆모습 (뒷면이 아래)")
    f.printed(side(gp))
    hb = gp.bounding_box()[5]
    f.dimension(GB.r_tip + 4, 0, GB.r_tip + 4, hb, f"{hb:.1f}", off=(16, 4))
    f.text(0, hb + 4, f"이 폭 {FACE:g}(비스듬히), 속은 접시처럼 비어 있어요", "s")
    f.text(0, -10, "뒷면 둘레는 45° 비탈(서포트 없이 뽑혀요)", "s")
    # ── 도는 몸 옆모습 ──
    f.at(800, 360, 3.2)
    title(820, 66, "도는 몸: 작은 기어 + 굴대 + 손잡이 (1개)")
    rp = rotor_print()
    f.printed(side(rp))
    htot = rp.bounding_box()[5]
    f.dimension(KNOB_R + PAD_R + 3, 0, KNOB_R + PAD_R + 3, htot, f"{htot:.1f}", off=(18, 4))
    f.dimension(-GA.r_tip, htot + 4, GA.r_tip, htot + 4, f"이끝 지름 {2 * GA.r_tip:.1f}", off=(0, -8))
    f.label(-SHAFT_D / 2, CR_H + 3, -GA.r_tip - 3, CR_H + 1, f"둥근 굴대 지름 {SHAFT_D:g}", "end", "s")
    f.label(-GA.r_tip + 6, CR_S1 - GA.w_b - 0.5, -GA.r_tip - 3, CR_S1 - GA.w_b - 7, "작은 기어 뒷면 아래만 서포트", "end", "s")
    f.text(KNOB_R / 2, -6, "손잡이 윗면이 바닥", "s", "middle")
    f.text(0, htot + 16, f"작은 기어: 이 {Z2}개, 맞닿아 구르는 원 지름 {2 * GA.rp:g}", "s")
    # ── 받침 옆모습 ──
    f.at(120, 745, 2.9)
    title(190, 440, "받침 왼쪽 옆모습 (1개)")
    bs = _side(bracket_asm())
    f.printed(affinity.translate(bs, 0, -PL_Y0))
    bb = bracket_asm().bounding_box()
    f.dimension(-4, 0, -4, bb[4] - PL_Y0, f"{bb[4] - PL_Y0:.1f}", off=(-22, 4))
    f.dimension(0, -4, bb[5], -4, f"{bb[5]:.1f}", off=(0, 14))
    a1 = world_from_arm(0, S0 - 3, -BORE_D / 2)
    a2 = world_from_arm(0, S_TOP + 3, -BORE_D / 2)
    f.line(a1[2], a1[1] - PL_Y0, a2[2], a2[1] - PL_Y0, "dim", extra=' stroke-dasharray="3 2"')
    pc = world_from_arm(0, S_MID, T_PIN)
    f.path(Point(pc[2], pc[1] - PL_Y0).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.label(pc[2] + 2, pc[1] - PL_Y0 + 1.5, 62, 78, f"가로 꼬치 구멍 지름 {K.FIT_D:g}", "start", "s")
    f.label(a2[2], a2[1] - PL_Y0, 50, 92, "굴대 홈(점선, 뒤로 15° 기움)", "start", "s")
    f.label(PL_T + BOSS_T, YB - PL_Y0, 26, 2, f"돋을 기둥 지름 {2 * BOSS_R:g}·높이 {BOSS_T:g}", "start", "s")
    f.text(PL_T / 2, -10, f"판 {PL_T:g}", "s")
    # ── 받침 앞모습 ──
    f.at(560, 745, 2.9)
    title(580, 440, "받침 앞모습")
    fb = affinity.translate(_front(bracket_asm()), -XB, -PL_Y0)
    f.printed(fb)
    f.path(K.fit_hole(0, YB - PL_Y0), "#ffffff", "#9a3412", 1.0)
    f.path(K.fit_hole(0, YF - PL_Y0), "none", "#9a3412", 1.0, dash="2 2")
    f.dimension(-PL_W / 2, -4, PL_W / 2, -4, f"{PL_W:g}", off=(0, 14))
    f.label(2, YB - PL_Y0, 16, YB - PL_Y0 - 6, f"{HOLE_B} 꼬치 구멍 지름 {K.FIT_D:g}", "start", "s")
    f.label(2, YF - PL_Y0, 16, YF - PL_Y0 - 10, f"{HOLE_FIX} 꼬치(막힘, 깊이 {FIX_DEPTH + 0.5:g})", "start", "s")
    # ── 손잡이 위에서 ──
    f.at(820, 640, 3.0)
    title(860, 560, "손잡이 위에서")
    cr = K.D.man_plan(tf(crank_local() ^ bx(-40, 40, -40, 40, CR_S0, CR_S1 + 1), [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]))
    f.printed(cr)
    f.path(K.fit_hole(KNOB_R, 0), "#ffffff", "#9a3412", 1.0)
    f.dimension(0, -CR_ARM_W / 2 - 4, KNOB_R, -CR_ARM_W / 2 - 4, f"{KNOB_R:g}", off=(0, 14))
    f.label(KNOB_R, 2, KNOB_R - 4, 16, f"손잡이 꼬치 구멍 지름 {K.FIT_D:g}", "middle", "s")
    # ── 표 ──
    y = 820
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_B} mm 1개(큰 기어 축 {HOLE_B}), {SK_FIX} mm 1개(받침 고정 {HOLE_FIX}), {KNOB_LEN} mm 1개(손잡이), {PIN_LEN} mm 1개(팔 가로 구멍)",
             "멈춤 고리(공용) 2 mm 1개(큰 기어 앞). 더 살 것: 없음.",
             "뽑을 부품: 도는 몸(작은 기어·굴대·손잡이 한 몸)·큰 기어·받침 각 1개. 도는 몸만 서포트를 켜요(작은 기어 뒷면 아래)."]
    for i, ln in enumerate(rows_):
        f.text(30, y + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 엇각 기어 (2) 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-70, 5.5, 110, K.BASE_TOP)
    br, gb, ring, ga, cr, kn, pn = fr["bracket"], fr["gearB"], fr["ring"], fr["gearA"], fr["crank"], fr["knob"], fr["pin"]
    b_stack = [("뒤판", K.BOARD_T, "board"), ("판·기둥", PL_T + BOSS_T, "old"), ("큰 기어", B_HUB_FRONT_Z - PL_T - BOSS_T, "new"), ("", GAP_B, "gap"), ("고리2", RING_T, "ring")]
    steps = [
        dict(cap=f"받침을 {HOLE_B}·{HOLE_FIX} 에 대고 {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 받침 속까지 밀어 넣어요.",
             new=[br], old=[base], sk=[HOLE_FIX],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 속", FIX_DEPTH, "new")], stack_title=f"{HOLE_FIX} 꼬치 옆모습({SK_FIX} mm)"),
        dict(cap=f"{SK_B} mm 꼬치를 뒤에서 {HOLE_B} 로 밀어 받침 판과 돋을 기둥을 지나게 해요.",
             old=[base, br], sk=[HOLE_B], sk_old=[HOLE_FIX],
             stack=[("뒤판", K.BOARD_T, "board"), ("판·기둥", PL_T + BOSS_T, "old"), (f"앞으로 {SK_B - K.BOARD_T - PL_T - BOSS_T:g}", SK_B - K.BOARD_T - PL_T - BOSS_T, "gap")], stack_title=f"{HOLE_B} 꼬치 옆모습({SK_B} mm)"),
        dict(cap="큰 기어를 이가 앞을 보게 끼우고 2 mm 고리를 종이 한 장(0.2 mm)만큼 띄워 끼워요.",
             new=[gb, ring], old=[base, br], sk_old=[HOLE_B, HOLE_FIX], stack=b_stack, stack_title=f"{HOLE_B} 꼬치 옆모습"),
        dict(cap="도는 몸을 작은 기어는 팔 아래, 손잡이는 팔 위로 해서 앞에서 밀어 굴대를 팔 홈 끝까지 넣어요. 두 기어가 맞물려요.",
             new=[ga, cr], old=[base, br, gb, ring], sk_old=[HOLE_B, HOLE_FIX]),
        dict(cap=f"{PIN_LEN} mm 꼬치를 팔 옆 가로 구멍에 끝까지 밀어 홈 앞을 막고, {KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 꽂아요.",
             new=[pn, kn], old=[base, br, gb, ring, ga, cr], sk_old=[HOLE_B, HOLE_FIX]),
        dict(cap="손잡이를 위에서 보아 반시계로 돌려요. 큰 기어는 앞에서 보아 반시계로, 더 천천히 돌아요.",
             old=[base, br, gb, ring, ga, pn, cr, kn], sk_old=[HOLE_B, HOLE_FIX], spin=[(XB, YB, GB.r_tip + 4, 200, 240)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 엇각 기어 (2) — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("H", "R"), rows=(4, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    th = TH0
    return dict(
        turn=0,
        view=dict(az=-40, el=22, zoom=1.7),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_B} mm, {SK_FIX} mm, {KNOB_LEN} mm, {PIN_LEN} mm 1개씩. 이번에는 원뿔 모양 기어(베벨기어) 두 개가 75° 로 비스듬히 맞물려요.", add=[]),
            dict(text=f"받침의 넓은 판을 뒤판 앞면에 대고 판 구멍을 {HOLE_B}·{HOLE_FIX} 에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 구멍으로 밀어 받침 속까지 끝까지 넣어요.",
                 add=[dict(kind="print", file="043-bracket.stl", solid=bracket_asm()),
                      dict(kind="skewer", len=SK_FIX, at=HOLE_FIX, solid=skewer_fix())]),
            dict(text=f"{SK_B} mm 꼬치를 뒤에서 {HOLE_B} 구멍으로 밀어 받침 판과 돋을 기둥을 지나게 해요. 뒤끝은 뒤판 뒷면과 같게 해요. 큰 기어의 축이 돼요.",
                 add=[dict(kind="skewer", len=SK_B, at=HOLE_B, solid=skewer_B())]),
            dict(text=f"큰 기어를 이가 앞을 보게 {HOLE_B} 꼬치에 끼워 돋을 기둥 끝에 닿게 해요. 앞에서 2 mm 고리를 끼워 종이 한 장(0.2 mm)만큼 띄워요.",
                 add=[dict(kind="print", file="043-gear-b.stl", solid=gear_B(th)),
                      dict(kind="ring", t=2, solid=ring_B())]),
            dict(text="도는 몸(작은 기어·굴대·손잡이 한 몸)을 작은 기어는 받침 팔 아래, 손잡이는 팔 위로 오게 들고 앞에서 뒤로 밀어 굴대를 팔 홈 끝까지 넣어요. "
                      "작은 기어의 이가 큰 기어의 이 사이로 들어가요. 손잡이가 팔 윗면에 얹혀 높이가 맞아요.",
                 add=[dict(kind="print", file="043-rotor.stl", solid=rotor_asm(th))]),
            dict(text=f"{PIN_LEN} mm 꼬치를 받침 팔 옆의 가로 구멍에 끝까지 밀어 홈 앞을 막아요. {KNOB_LEN} mm 꼬치는 손잡이 끝 구멍에 위에서 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=PIN_LEN, solid=pin_skewer()),
                      dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text="손잡이를 위에서 내려다보며 반시계로 돌려요. 큰 기어는 앞에서 바라봐도 반시계로 더 천천히 돌아요. 이 하나씩에 점을 찍어 작은 기어가 몇 바퀴 돌 때 큰 기어가 한 바퀴 도는지 세어 봐요.", add=[]),
        ])
