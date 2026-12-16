# 074 간헐 베벨 기어 장치 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m074.ts(kit/k074.ts), 설계표 docs/mm507-sheets/074.md 를 따라 만듦.
# 이가 일부만 난 베벨 기어 C(아래, 세로축, 30칸 가운데 이 14개)가 돌면서 그 위 왼쪽 A·오른쪽 B(가로축, 이 24개씩)를
# 반 바퀴씩 번갈아, 서로 반대쪽으로 돌린다. C 한 바퀴에 A·B 는 각각 15이(225°)씩 간다(구동 중 속도 비 30 : 24 = 1.25).
#   · C = 「도는 몸」(기어 C + 굴대 Ø6 + 손잡이, 한 몸). 굴대가 받침 아래 팔의 앞이 트인 홈에 들어가고 짧은 가로 꼬치로 막는다.
#     기어 C 뒷면 아래 돋을(판화의 턱)이 팔 윗면에 얹혀 높이가 정해지고, 손잡이 허브가 팔 아래에서 들림을 막는다.
#   · A·B = 받침 기둥에 꽂힌 가로 꼬치(왼쪽·오른쪽 따로, 돌지 않음) 둘레를 도는 베벨. 바깥은 기둥 돋을, 안은 멈춤 고리가 막는다.
#   · 잠금 장치는 원본처럼 없다: 쉬는 기어는 고르게 균형 잡혀 마찰로 제자리에 선다(검사에서 어긋남을 견디는 폭을 잰다).
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 기어 자체 좌표(u, v, w): 축 = +w(꼭짓점 O 에서 기어 쪽으로), 꼭짓점이 원점. 이 모양은 025·053 과 같은 트레드골드 근사.
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 74
NAME = "간헐 베벨 기어 장치"
MODEL = "m074"

DEG = math.pi / 180

# ═════════════════ 기어 치수 ═════════════════
Z_AB = 24                        # A·B 잇수(온 둘레)
Z_C = 30                         # C 잇수 자리(30칸)
N_C = 14                         # C 에 실제로 난 이(k = 0 … 13)
MOD = 1.8                        # 모듈(모델 0.03 단위 × 50 = 1.5 mm 를 1.2배로)
R_AB = Z_AB * MOD / 2            # 21.6
R_C = Z_C * MOD / 2              # 27
D_AB = math.atan(Z_AB / Z_C)     # 38.66°
D_C = math.atan(Z_C / Z_AB)      # 51.34°
AO = math.hypot(R_AB, R_C)       # 원뿔 거리 34.58
FACE = 9.0                       # 이 폭(모선 방향)
S_TOE = (AO - FACE) / AO
ALPHA = 20.0 * DEG
ADD = 0.85 * MOD                 # 이끝 높이(이끝을 두껍게 하려고 1 모듈보다 낮춤)
DED = 1.25 * MOD                 # 이뿌리 깊이
BL = 0.30                        # 뒤끝 피치원에서 이 두께를 줄인 양(기어마다)
P_AB = 360.0 / Z_AB              # A·B 한 이 15°
P_C = 360.0 / Z_C                # C 한 칸 12°
END_ADD = 0.0                    # C 의 첫 이·끝 이 이끝 높이 배율(모델 0.15 → 피치 원뿔까지 낮춤: 쉬는 베벨이 어긋나 있어도 다시 물리는 폭을 넓히려고)
CLR_BLANK = 1.2                  # 이를 깎아 낸 민 면을 이뿌리보다 더 낮춘 양(쉬는 기어 이끝과의 틈)

W_B_AB = 31.0                    # A·B 뒷면(꼭짓점에서)
W_H_AB = 22.0                    # A·B 허브 안쪽 끝(꼭짓점에서)
HUB_AB = 7.0
W_B_C = 26.0                     # C 뒷면(꼭짓점에서)
HUB_C = 7.0
W_HUB_C = 20.0                   # C 허브 위끝(꼭짓점에서)
WEB_T = 3.0                      # C 허브와 이 고리를 잇는 원판 두께
WEB_R = 16.5

# ═════════════════ 자리 ═════════════════
Y0 = 95.0                        # 세 원뿔 꼭짓점 높이(모델 87.5 → 손잡이 자리 때문에 7.5 올림)
ZA = 36.0                        # 앞뒤 자리(모델 29 → 손잡이 손가락 자리 때문에 7 앞으로)
PED_HOLES = ("G8", "O8")         # 받침 기둥 고정 꼬치
HOLE_ARM = "K5"                  # 받침 아래 팔 고정 꼬치
XF, YF = K.hole(HOLE_ARM)

# 받침(판 + 기둥 둘 + 세로 판 + 아래 팔, 한 몸)
PL_T = 6.0
GAP_P = 0.3                      # A·B 뒷면 ↔ 기둥 돋을
P_BOSS_T, P_BOSS_R = 1.0, 6.0    # 기둥 안쪽 면의 돋을(기어 뒷면이 여기에만 닿아요)
U_PED0 = W_B_AB + GAP_P + P_BOSS_T   # 기둥 안쪽 면 32.3
U_PED1 = 45.0                    # 기둥 바깥 면 = 가로 꼬치 바깥 끝
SK_AX = 35                       # 가로 꼬치(왼쪽·오른쪽 하나씩): 기둥 바깥 면에서 가운데 쪽으로 x = ±10 까지
X_TIP = U_PED1 - SK_AX           # 10: 가로 꼬치 안쪽 끝
BAR_Y0, BAR_Y1 = Y0 - 11.0, Y0 + 7.5
PED_Z1 = ZA + 5.5
PED_FIX = 19.0
SK_PED = 25
COL_W = 14.0                     # 세로 판·아래 팔 너비
C_BOSS_T, C_BOSS_R = 1.0, 7.0    # C 뒷면 아래 돋을(판화의 턱): 아래 팔 윗면에 얹혀요
ARM_Y1 = Y0 - W_B_C - C_BOSS_T   # 아래 팔 윗면 68
ARM_T = 14.0
ARM_Y0 = ARM_Y1 - ARM_T          # 54
ARM_YC = (ARM_Y0 + ARM_Y1) / 2
SHAFT_D = 8.0                    # 굴대 지름(세워 뽑아 층이 굴대를 가로지름: 손잡이를 옆으로 10 N 밀어도 층 사이 응력 12 N/mm² 아래, shaft_stress 검사)
BORE_D = SHAFT_D + 0.4
PIN_LEN = 15
PIN_Z = ZA + BORE_D / 2 + K.SKEWER_D / 2
ARM_Z1 = PIN_Z + K.FIT_D / 2 + 2.5
ARM_FIX = 19.0
SK_ARM = 25

# 손잡이(도는 몸의 맨 아래): 허브가 아래 팔 밑에서 0.3 띄워 돌아요. 손잡이 꼬치는 아래로 늘어져요.
GAP_CR = 0.3
CR_Y1 = ARM_Y0 - GAP_CR          # 손잡이 허브 위끝 53.7
CR_H = 12.0
CR_Y0 = CR_Y1 - CR_H             # 도는 몸 맨 아래 41.7
CR_HUB_R = 7.0
CR_ARM_T = 5.0
CR_ARM_W = 12.0
KNOB_R = 19.0                    # 손잡이 꼬치 구멍이 축에서(18 이상)
PAD_R = 6.0
PAD_H = 8.0                      # 손잡이 꼬치가 물리는 길이(뚫린 구멍)
KNOB_LEN = 30
RING_T = 2.0
KNOB_TOP = CR_Y0 + PAD_H + RING_T + 0.5   # 손잡이 꼬치 위끝(고리 위로 0.5)

# 멈춤 고리(가로 꼬치, A·B 허브 안쪽)
GAP_R = 0.3
RING_X1 = W_H_AB - GAP_R         # 고리 바깥 면(가운데에서) 21.7
RING_X0 = RING_X1 - RING_T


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
    """+y 쪽(뽑을 때 위)이 45° 로 좁아지다 원 꼭대기 높이에서 평평하게 끝나는 구멍(025 와 같음)"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


def revolve(prof, seg=180, rot=0.0):
    """(r, w) 단면을 w 축 둘레로 돌린 입체"""
    m = mf.Manifold.revolve(mf.CrossSection([prof]), seg)
    return m.rotate((0, 0, rot)) if rot else m


def wedge(a0, a1, rmax=60.0, w0=-5.0, w1=60.0, n=48):
    """기어 좌표에서 각 a0 ~ a1(도) 부채꼴 기둥"""
    aa = np.linspace(a0, a1, n)
    poly = Polygon([(0, 0)] + [(rmax * math.cos(a * DEG), rmax * math.sin(a * DEG)) for a in aa])
    return K.prism(poly, w0, w1)


# ═════════════════ 베벨 이(025·053 에서 베껴 와 잇수·원뿔각을 받게 고침) ═════════════════
def _inv(a):
    return math.tan(a) - a


class Bevel:
    """잇수 z, 피치 원뿔 반각 delta 인 베벨의 이 모양(뒷원뿔 위 등가 평기어 + 꼭짓점 쪽으로 곧게 줄임)"""

    def __init__(self, z, delta):
        self.z, self.delta = z, delta
        self.R = z * MOD / 2
        self.RV = self.R / math.cos(delta)
        self.RB_V = self.RV * math.cos(ALPHA)
        self.RA_V = self.RV + ADD
        self.RF_V = self.RV - DED
        self.STEP_V = 2 * math.pi * math.cos(delta) / z
        self.WQ = self.R / math.tan(delta) + self.R * math.tan(delta)
        self.root_ang = delta - math.atan(DED / AO)
        self.tip_ang = delta + math.atan(ADD / AO)

    def psi(self, r, bl=BL):
        s = math.pi * MOD / 2 - bl
        r = max(r, self.RB_V)
        return s / (2 * self.RV) + _inv(ALPHA) - _inv(math.acos(min(1.0, self.RB_V / r)))

    def heel_outline(self, bl=BL, n_flank=10, n_root=4, n_tip=4):
        r0 = max(self.RF_V, self.RB_V)
        radii = np.linspace(r0, self.RA_V, n_flank)
        pts = []
        for k in range(self.z):
            c = self.STEP_V * k
            if self.RF_V < self.RB_V:
                pts.append((self.RF_V, c - self.psi(self.RB_V, bl)))
            pts += [(r, c - self.psi(r, bl)) for r in radii]
            pa = self.psi(self.RA_V, bl)
            pts += [(self.RA_V, c + t) for t in np.linspace(-pa, pa, n_tip + 2)[1:-1]]
            pts += [(r, c + self.psi(r, bl)) for r in radii[::-1]]
            if self.RF_V < self.RB_V:
                pts.append((self.RF_V, c + self.psi(self.RB_V, bl)))
            a0, a1 = c + self.psi(r0, bl), c + self.STEP_V - self.psi(r0, bl)
            pts += [(self.RF_V, a) for a in np.linspace(a0, a1, n_root + 2)[1:-1]]
        return pts

    def to3(self, rv, ps):
        th = ps / math.cos(self.delta)
        r = rv * math.cos(self.delta)
        return (r * math.cos(th), r * math.sin(th), self.WQ - rv * math.sin(self.delta))

    def body(self, s_heel=1.0, bl=BL):
        """이가 난 원뿔대(뒤끝 = 줄임 s_heel 의 뒷원뿔, 안쪽 끝 = S_TOE), 가운데까지 꽉 참"""
        H0 = np.array([self.to3(r, p) for r, p in self.heel_outline(bl)])
        n = len(H0)
        H = H0 * s_heel
        T = H0 * S_TOE
        V = np.vstack([H, T, [[0.0, 0.0, self.WQ * s_heel]], [[0.0, 0.0, self.WQ * S_TOE]]])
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

    # 뒤끝(heel) 피치점·이끝·이뿌리
    def heel_tip(self):
        return (self.R + ADD * math.cos(self.delta), self.R / math.tan(self.delta) - ADD * math.sin(self.delta))

    def heel_root(self):
        return (self.R - DED * math.cos(self.delta), self.R / math.tan(self.delta) + DED * math.sin(self.delta))


GA = Bevel(Z_AB, D_AB)
GC = Bevel(Z_C, D_C)


# ═════════════════ 기어 A·B(같은 부품) ═════════════════
@lru_cache(None)
def gear_ab_local(hole=True):
    """기어 좌표. 뒤끝을 45° 원뿔로 깎고 아래(뒷면 쪽)를 채워 서포트 없이 뽑히게 해요"""
    rr, wr = GA.heel_root()
    r0 = rr - (W_B_AB - wr)                  # 뒷면 원판 반지름
    w_top = -2.0
    cut45 = revolve([(0.0, w_top), (rr + (wr - w_top), w_top), (r0, W_B_AB), (0.0, W_B_AB)], 240)
    m = GA.body(s_heel=1.08) ^ cut45
    m = m + mf.Manifold.cylinder(W_B_AB - 0.5 - W_H_AB, HUB_AB, HUB_AB, 90).translate((0, 0, W_H_AB))
    if hole:
        m = m - K.prism(K.turn_hole(), -2.0, W_B_AB + 2.0)
    return m


def gear_ab_print():
    """뽑는 자세: 평평한 뒷면이 바닥, 이가 위(꼭짓점 쪽이 위)"""
    return tf(gear_ab_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, W_B_AB]])


# 조립 자리: A 는 축 +w → −x(왼쪽), B 는 +w → +x(오른쪽). 각 phi 는 세계 +x 축 둘레(오른손: 위 → 앞이 −)
def place_A(m, dx=0.0, dy=0.0, dz=0.0):
    return tf(m, [[0, 0, -1, dx], [1, 0, 0, Y0 + dy], [0, -1, 0, ZA + dz]])


def place_B(m, dx=0.0, dy=0.0, dz=0.0):
    return tf(m, [[0, 0, 1, dx], [1, 0, 0, Y0 + dy], [0, 1, 0, ZA + dz]])


def gear_A(phi, dx=0.0, dy=0.0, dz=0.0):
    """phi = 세계 +x 축 둘레 각(도). A 는 구동되면 phi 가 줄어요(아래 이가 앞으로)"""
    return place_A(gear_ab_local().rotate((0, 0, -phi)), dx, dy, dz)


def gear_B(phi, dx=0.0, dy=0.0, dz=0.0):
    """B 는 구동되면 phi 가 늘어요"""
    return place_B(gear_ab_local().rotate((0, 0, phi)), dx, dy, dz)


# ═════════════════ 기어 C(이가 일부만 난 베벨) ═════════════════
PH_C = 192.0                     # θ = 0 일 때 C 의 첫 이(k = 0) 가운데가 있는 세계 각(x 에서 z 쪽으로). A 쪽 180°, B 쪽 0°


def c_tooth_ang(k):
    """C 기어 좌표에서 이 k 의 가운데 각(도) — 세계 각 = 이 값 − θ"""
    return PH_C + P_C * k


@lru_cache(None)
def gear_c_teeth():
    """C 의 이 고리(꼭짓점 기어 좌표): 30칸 이를 만든 뒤 14개만 남기고 나머지는 이뿌리보다 더 낮은 민 면으로 깎아요"""
    body = GC.body().rotate((0, 0, PH_C))
    blank_ang = GC.root_ang - math.atan(CLR_BLANK / AO)
    tb = math.tan(blank_ang)
    outside_blank = revolve([(tb * -5.0 + 0.0, -5.0), (80.0, -5.0), (80.0, 60.0), (tb * 60.0, 60.0)], 240)
    # 이 없는 칸: 이 13 다음 반 칸 ~ 이 0 앞 반 칸
    a0 = c_tooth_ang(N_C - 1) + P_C / 2
    a1 = c_tooth_ang(0) + 360.0 - P_C / 2
    body = body - (wedge(a0, a1, n=96) ^ outside_blank)
    # 첫 이·끝 이 낮추기
    tan_end = math.tan(D_C + math.atan(END_ADD * ADD / AO))
    outside_end = revolve([(tan_end * -5.0, -5.0), (80.0, -5.0), (80.0, 60.0), (tan_end * 60.0, 60.0)], 240)
    for k in (0, N_C - 1):
        c = c_tooth_ang(k)
        body = body - (wedge(c - P_C / 2, c + P_C / 2) ^ outside_end)
    return body


@lru_cache(None)
def gear_c_local():
    """C 기어 전체(꼭짓점 기어 좌표): 이 고리 + 원판 + 허브, 뒷면 w = W_B_C 아래로 돋을"""
    m = gear_c_teeth() + mf.Manifold.cylinder(WEB_T + 2.0, WEB_R, WEB_R, 120).translate((0, 0, W_B_C - WEB_T))
    m = m + mf.Manifold.cylinder(W_B_C + 2.0 - W_HUB_C, HUB_C, HUB_C, 90).translate((0, 0, W_HUB_C))
    m = m ^ mf.Manifold.cylinder(W_B_C + 5.0, 60, 60, 120).translate((0, 0, -5.0))
    m = m + mf.Manifold.cylinder(C_BOSS_T + 0.5, C_BOSS_R, C_BOSS_R, 90).translate((0, 0, W_B_C - 0.5))
    return m


def c_to_rotor(m):
    """C 기어 좌표(u, v, w) → 도는 몸 좌표(u, v', 높이): 높이 = Y0 − w, v' = −v"""
    return tf(m, [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, Y0]])


def place_v(m, theta, lift=0.0, dx=0.0, dz=0.0):
    """도는 몸 좌표 → 조립 자리. theta = 위에서 보아 반시계(도)"""
    return tf(m.rotate((0, 0, theta)), [[1, 0, 0, dx], [0, 0, 1, lift], [0, -1, 0, ZA + dz]])


def gear_C(theta, lift=0.0, dx=0.0, dz=0.0):
    return place_v(c_to_rotor(gear_c_local()), theta, lift, dx, dz)


def gear_C_teeth(theta, lift=0.0, dx=0.0, dz=0.0):
    return place_v(c_to_rotor(gear_c_teeth()), theta, lift, dx, dz)


# ═════════════════ 도는 몸(기어 C + 굴대 + 손잡이, 한 몸) ═════════════════
# 도는 몸 좌표 (u, v', 높이): 높이 = 조립 y. 손잡이 팔은 도는 몸 각 KN_ANG 쪽(그림 자세 θ = 90 에서 오른쪽 앞).
KN_ANG = -135.0
KNX, KNY = KNOB_R * math.cos(KN_ANG * DEG), KNOB_R * math.sin(KN_ANG * DEG)


def crank_local():
    arm = LineString([(0, 0), (KNX, KNY)]).buffer(CR_ARM_W / 2, 48)
    m = K.prism(circ(CR_HUB_R, 64), CR_Y0, CR_Y1)
    m = m + K.prism(arm, CR_Y0, CR_Y0 + CR_ARM_T)
    m = m + K.prism(circ(PAD_R, 64, KNX, KNY), CR_Y0, CR_Y0 + PAD_H)
    m = m - K.prism(K.fit_hole(KNX, KNY), CR_Y0 - 1.0, CR_Y0 + PAD_H + 1.0)      # 뚫린 구멍(꼬치가 아래로 늘어지고 위에 고리)
    shaft = K.prism(circ(SHAFT_D / 2, 64), CR_Y1 - 0.5, ARM_Y1 + 0.5)               # 굴대(아래 팔 홈 속)
    return m + shaft


@lru_cache(None)
def rotor_local():
    return crank_local() + c_to_rotor(gear_c_local())


def rotor_print():
    """뽑는 자세 = 조립 자세: 손잡이 아랫면이 바닥, 굴대가 위로, 맨 위에 기어 C(이가 위). 기어 C 뒷면 아래만 서포트"""
    return rotor_local().translate((0.0, 0.0, -CR_Y0))


def rotor_asm(theta, lift=0.0):
    return place_v(rotor_local(), theta, lift)


def crank_asm(theta, lift=0.0):
    return place_v(crank_local(), theta, lift)


def knob_skewer(theta, lift=0.0):
    return place_v(K.prism(circ(K.SKEWER_D / 2, 32, KNX, KNY), KNOB_TOP - KNOB_LEN, KNOB_TOP), theta, lift)


def knob_ring(theta, lift=0.0):
    ring = K.prism(circ(K.RING_OD / 2, 64, KNX, KNY).difference(circ(K.RING_D / 2, 48, KNX, KNY)), CR_Y0 + PAD_H, CR_Y0 + PAD_H + RING_T)
    return place_v(ring, theta, lift)


def knob_pt(theta):
    """손잡이 꼬치 가운데(x, z)"""
    a = -(KN_ANG + theta) * DEG
    return KNOB_R * math.cos(a), ZA + KNOB_R * math.sin(a)


# ═════════════════ 받침(판 + 기둥 둘 + 세로 판 + 아래 팔, 한 몸) ═════════════════
def slot_shape():
    r = BORE_D / 2
    return unary_union([Point(0.0, ZA).buffer(r, 64), box(-r, ZA, r, ARM_Z1 + 1.0)])


def ax_x(m, x0=0.0):
    """가로 축 틀(u, v, h) → 조립 (x = h + x0, y = Y0 + u, z = ZA + v)"""
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, Y0], [0, 1, 0, ZA]])


@lru_cache(None)
def bracket_asm():
    m = bx(-U_PED1, U_PED1, BAR_Y0, BAR_Y1, 0.0, PL_T)                              # 가로 판
    m = m + bx(-COL_W / 2, COL_W / 2, ARM_Y0, BAR_Y0 + 1.0, 0.0, PL_T)               # 세로 판
    m = m + bx(-COL_W / 2, COL_W / 2, ARM_Y0, ARM_Y1, 0.0, ARM_Z1)                   # 아래 팔
    for sg in (-1, 1):
        x0, x1 = sorted((sg * U_PED0, sg * U_PED1))
        m = m + bx(x0, x1, BAR_Y0, BAR_Y1, 0.0, PED_Z1)                              # 기둥
        b0 = U_PED0 - P_BOSS_T
        m = m + ax_x(K.prism(circ(P_BOSS_R, 64), 0.0, P_BOSS_T + 0.5), -U_PED0 - 0.5 if sg < 0 else b0)   # 기둥 안쪽 돋을
    for nm in PED_HOLES:
        hx, hy = K.hole(nm)
        m = m - cyl_z(hx, hy, -1.0, PED_FIX + 0.5, K.FIT_D / 2)
    m = m - cyl_z(XF, YF, -1.0, ARM_FIX + 0.5, K.FIT_D / 2)
    ax = K.prism(teardrop_flat(Y0, ZA, K.FIT_D / 2), -U_PED1 - 1, U_PED1 + 1)         # (y, z, x) 가로 꼬치 구멍(꼭 끼움)
    m = m - tf(ax, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    slot = K.prism(slot_shape(), -ARM_Y1 - 1.0, -ARM_Y0 + 1.0)
    m = m - tf(slot, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    pin = K.prism(teardrop_flat(ARM_YC, PIN_Z, K.FIT_D / 2), -COL_W / 2 - 1.0, COL_W / 2 + 1.0)
    m = m - tf(pin, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m


BR_DY = -(ARM_Y0 + BAR_Y1) / 2


def bracket_print():
    """뽑는 자세: 뒤판에 닿는 넓은 면(z = 0)이 바닥, 기둥·팔이 위로 서요"""
    return bracket_asm().translate((0.0, BR_DY, 0.0))


# ═════════════════ 꼬치·고리·무대 ═════════════════
def ring_x(x0, t=RING_T):
    return ax_x(K.prism(circ(K.RING_OD / 2, 64).difference(circ(K.RING_D / 2, 48)), 0.0, t), x0)


def skewer_axis(x0=-U_PED1, x1=U_PED1):
    return ax_x(mf.Manifold.cylinder(x1 - x0, K.SKEWER_D / 2, K.SKEWER_D / 2, 32), x0)


def skewer_z(nm, length, z0=-K.BOARD_T):
    hx, hy = K.hole(nm)
    return cyl_z(hx, hy, z0, z0 + length, K.SKEWER_D / 2, 32)


def pin_skewer():
    return tf(mf.Manifold.cylinder(float(PIN_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 32),
              [[0, 0, 1, -PIN_LEN / 2], [1, 0, 0, ARM_YC], [0, 1, 0, PIN_Z]])


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for nm in PED_HOLES + (HOLE_ARM,):
        hx, hy = K.hole(nm)
        board = board - cyl_z(hx, hy, -7, 1, K.FIT_D / 2)
    d = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=bracket_asm(),
             skAxL=skewer_axis(-U_PED1, -X_TIP), skAxR=skewer_axis(X_TIP, U_PED1), skArm=skewer_z(HOLE_ARM, SK_ARM), pin=pin_skewer(),
             ringL=ring_x(-RING_X1), ringR=ring_x(RING_X0))
    for nm in PED_HOLES:
        d["sk" + nm] = skewer_z(nm, SK_PED)
    return d


def movers(theta, phiA, phiB, lift=0.0):
    return dict(rotor=rotor_asm(theta, lift), knob=knob_skewer(theta, lift), kring=knob_ring(theta, lift),
                gearA=gear_A(phiA), gearB=gear_B(phiB))


# ═════════════════ 밀어 돌려 보기(실제 입체로) ═════════════════
# C 를 조금씩 돌리면서, 따라 도는 기어가 C 의 이와 겹치면 겹치지 않는 가장 가까운 각으로 밀어 줘요(앞으로든 뒤로든).
# 쉬는 동안에는 아무것도 그 기어를 돌리지 않아요(마찰로 제자리). 이렇게 여러 바퀴 이어 돌려 실제 움직임을 구해요.
TOL_OV = 1e-3
STEP = 1.5
SIDE = dict(A=180.0, B=0.0)
DRIVE = dict(A=-1, B=1)


def _ov(kind, th, phi, off=(0.0, 0.0, 0.0), lift=0.0):
    g = gear_A(phi, *off) if kind == "A" else gear_B(phi, *off)
    return vol(g ^ gear_C_teeth(th, lift))


def _clear(kind, th, phi, sg, off, lift, lim=8.0):
    lo, hi = 0.0, 0.3
    while _ov(kind, th, phi + sg * hi, off, lift) > TOL_OV:
        lo, hi = hi, hi + 0.3
        if hi > lim:
            return None
    for _ in range(7):
        m = (lo + hi) / 2
        if _ov(kind, th, phi + sg * m, off, lift) > TOL_OV:
            lo = m
        else:
            hi = m
    return hi


def _near(kind, th):
    return any(abs(((c_tooth_ang(k) - th - SIDE[kind] + 180.0) % 360.0) - 180.0) < 40.0 for k in range(N_C))


def track(kind, phi0, th0, th1, step=STEP, off=(0.0, 0.0, 0.0), lift=0.0):
    """C 를 th0 → th1 돌릴 때 따라 도는 기어 각. 돌려줌: (자세 목록, 뒤로 밀린 곳, 막힘, 한 걸음 가장 큰 앞으로 밀림)"""
    sg = DRIVE[kind]
    phi, pts, back, maxf = phi0, [], [], 0.0
    n = int(round((th1 - th0) / step))
    for i in range(n + 1):
        th = th0 + i * step
        if _near(kind, th) and _ov(kind, th, phi, off, lift) > TOL_OV:
            f = _clear(kind, th, phi, sg, off, lift)
            b = _clear(kind, th, phi, -sg, off, lift) if (f is None or f > 1.25 * step + 0.4) else None
            cand = [(v, s) for s, v in ((sg, f), (-sg, b)) if v is not None]
            if not cand:
                return pts, back, True, maxf
            v, s = min(cand)
            phi += s * v
            if s != sg:
                back.append((th, v))
            else:
                maxf = max(maxf, v)
        pts.append((th, phi))
    return pts, back, False, maxf


@lru_cache(None)
def free_range(kind, th):
    """C 를 th 에 두고 따라 도는 기어만 돌려 볼 때 겹치지 않는 각 범위(도) — 0 둘레"""
    ok = [p / 8 for p in range(-60, 61) if _ov(kind, th, p / 8) <= TOL_OV]
    seg = [p for p in ok if abs(p) <= 4.0]
    return min(seg), max(seg)


TH_A_ASM, TH_B_ASM = 90.0, 270.0     # 왼쪽 베벨을 물리는 C 각, 오른쪽 베벨을 물리는 C 각


@lru_cache(None)
def ph_asm(kind):
    lo, hi = free_range(kind, TH_A_ASM if kind == "A" else TH_B_ASM)
    return (lo + hi) / 2


@lru_cache(None)
def nominal(kind):
    """조립한 자세(물려 놓은 가운데)부터 C 를 두 바퀴 반 돌림"""
    th0 = TH_A_ASM if kind == "A" else TH_B_ASM
    return track(kind, ph_asm(kind), th0, th0 + 900.0)


def phi_at(kind, th):
    pts = nominal(kind)[0]
    th0 = pts[0][0]
    i = int(round((th - th0) / STEP))
    assert abs(th0 + i * STEP - th) < 1e-6, th          # 돌려 본 자세(1.5° 마다)에서만 꺼내 써요
    return pts[i][1]


TH_FIG = 450.0                   # 그림 자세(조립 뒤 한 바퀴): 왼쪽 베벨이 도는 중, 오른쪽은 쉬는 중


def fig_pose():
    return TH_FIG, phi_at("A", TH_FIG), phi_at("B", TH_FIG)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="074-bevel-side.stl", label="옆 베벨(이 24개, 가운데 꼬치 도는 구멍, 왼쪽·오른쪽 같은 부품)", count=2, make=gear_ab_print,
         pose="평평한 뒷면을 바닥에 놓고 이가 위를 보게 뽑아요. 뒷면 둘레는 45° 비탈이라 서포트 없이 뽑혀요"),
    dict(file="074-rotor.stl", label="도는 몸(이가 14개만 난 아래 베벨 + 굴대 + 손잡이, 한 몸)", count=1, make=rotor_print,
         pose="손잡이 아랫면을 바닥에 놓고 굴대가 위로, 아래 베벨의 이가 맨 위를 보게 뽑아요. 베벨의 평평한 뒷면(지름 47 mm 쯤)이 공중에 떠서 "
              "밑을 받쳐 주는 임시 기둥(서포트)이 있어야 해요. 서포트를 켜서 뽑아요(이 쪽에는 서포트가 안 닿아요)"),
    dict(file="074-bracket.stl", label="받침(뒤판에 붙는 판 + 기둥 둘 + 아래 팔, 한 몸)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥·팔이 위로 서게 뽑아요. 가로 구멍은 위가 좁아지는 모양, 팔 홈은 위로 트여서 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_PED, count=2, use="받침 기둥 고정(뒤판 뒤에서 기둥 속까지)", at=list(PED_HOLES)),
    dict(len=SK_ARM, count=1, use="받침 아래 팔 고정(뒤판 뒤에서 팔 속까지)", at=[HOLE_ARM]),
    dict(len=SK_AX, count=2, use="가로 꼬치(기둥 바깥에서 기둥 구멍과 옆 베벨 가운데로, 왼쪽·오른쪽 하나씩)", at=[]),
    dict(len=PIN_LEN, count=1, use="아래 팔 홈 앞을 막는 가로 꼬치", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 아래에서 밀어 넣고 위에 고리)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []

GUIDE = dict(
    principle="베벨 기어는 원뿔 모양으로 깎은 톱니바퀴라서 축이 직각으로 꺾여도 힘을 전해요. 아래 베벨은 이 자리 30칸 가운데 14칸에만 이가 있고, 나머지는 이를 깎아 낸 매끈한 면(민 면)이에요. "
              "손잡이로 아래 베벨을 돌리면 이가 난 쪽이 왼쪽 베벨 밑을 지나는 반 바퀴 동안에는 왼쪽 베벨만 돌고, 오른쪽 베벨 밑을 지나는 다음 반 바퀴 동안에는 오른쪽 베벨만 돌아요. "
              "돌다가 쉬다가 하는 이런 움직임을 간헐 운동이라고 해요. 두 옆 베벨은 아래 베벨의 서로 반대쪽에 물려서 서로 반대 방향으로 돌아요. "
              f"이가 물려 있는 동안 옆 베벨은 아래 베벨보다 1.25배 빨리 돌아요(아래 베벨은 {Z_C}칸, 옆 베벨은 이 {Z_AB}개라서요). "
              f"아래 베벨이 반 바퀴 도는 동안 이 자리 15칸이 지나가면서 옆 베벨을 밀어요. 그래서 아래 베벨이 한 바퀴 돌면 옆 베벨은 각각 이 15개만큼(225°, 한 바퀴의 8분의 5) 가요.",
    steps=[
        f"꼬치를 잘라요. {SK_PED} mm 3개, {SK_AX} mm 2개, {PIN_LEN} mm 1개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고 두 기둥 구멍을 {PED_HOLES[0]}·{PED_HOLES[1]}, 아래 팔 구멍을 {HOLE_ARM} 에 맞춰요. {SK_PED} mm 꼬치 세 개를 뒤에서 그 구멍으로 받침 속까지 끝까지 밀어 넣어요.",
        "도는 몸을 아래 베벨은 받침 아래 팔 위로, 손잡이는 팔 아래로 오게 들고 앞에서 뒤로 밀어 굴대(베벨과 손잡이를 잇는 굵은 막대)를 팔 홈 끝까지 넣어요. "
        f"베벨 아래의 돋을(볼록 솟은 고리)이 팔 윗면에 얹혀요.",
        f"{PIN_LEN} mm 꼬치를 팔 옆 가로 구멍에 끝까지 밀어 홈 앞을 막아요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 아래에서 밀어 위로 2~3 mm 나오게 하고, 그 끝에 고리(2 mm)를 끼워 빠지지 않게 해요.",
        "손잡이를 돌려 아래 베벨의 이가 난 쪽 한가운데가 왼쪽을 보게 해요. 옆 베벨 하나를 이가 가운데 쪽을 보게 들고 위에서 내려 아래 베벨의 이 사이에 물려요(안 들어가면 옆 베벨을 조금 돌려요).",
        f"{SK_AX} mm 꼬치를 왼쪽 기둥 바깥에서 기둥 구멍과 옆 베벨 가운데로 밀어 꼬치 끝을 기둥 바깥 면에 맞춰요. 가운데 쪽으로 나온 꼬치 끝에 고리를 끼워 베벨 허브(가운데 솟은 통) 끝까지 밀고, 종이 한 장만큼 띄워요.",
        "손잡이를 위에서 보아 반시계로 반 바퀴 돌려 이가 난 쪽이 오른쪽을 보게 해요(왼쪽 베벨이 따라 돌아요). 다른 옆 베벨을 이가 가운데 쪽을 보게 들고 위에서 내려 물려요.",
        f"두 번째 {SK_AX} mm 꼬치를 오른쪽 기둥 바깥에서 밀어 넣어 끝을 기둥 바깥 면에 맞추고, 고리를 끼워 오른쪽 베벨 허브 끝까지 밀어 종이 한 장만큼 띄워요.",
        "손잡이를 위에서 보아 반시계로 돌려요. 반 바퀴 동안은 왼쪽 베벨만 맨 위가 뒤쪽(뒤판 쪽)으로 움직이게 돌고, 다음 반 바퀴 동안은 오른쪽 베벨만 맨 위가 앞쪽으로 움직이게 돌아요. "
        "옆 베벨의 이 하나에 펜으로 점을 찍고, 아래 베벨을 몇 바퀴 돌려야 점이 제자리로 오는지 세어 봐요. "
        "쉬던 베벨이 다시 물릴 때 막히면 쉬는 기어를 손으로 조금 돌려 맞춰요.",
    ],
    ask=["아래 베벨을 8바퀴 돌리면 왼쪽 베벨은 몇 바퀴 돌까요? 아래 베벨의 이를 14개에서 7개로 줄이면 어떻게 될까요?",
         "쉬고 있는 옆 베벨은 무엇이 붙잡아 주고 있을까요? 아래 베벨의 첫 이와 끝 이를 낮게 깎은 까닭을, 이가 다시 물리기 시작하는 순간을 떠올리며 생각해 봐요."],
    simplify=[
        f"모델의 기어는 모듈 1.5 mm 예요(모듈은 이 하나의 크기를 나타내는 수예요). 여기서는 0.4 mm 노즐로 이를 튼튼하게 뽑으려고 {MOD:g} mm 로 1.2배 키웠어요. "
        f"이 수(옆 베벨 {Z_AB}개, 아래 베벨 {Z_C}칸 가운데 {N_C}개)와 원뿔 각은 모델과 같아요.",
        f"세 원뿔의 꼭짓점은 모델에서 높이 87.5 mm, 뒤판 앞 29 mm 예요. 여기서는 높이 {Y0:g} mm, 뒤판 앞 {ZA:g} mm 로 옮겼어요. "
        "아래에 단 손잡이 꼬치가 바닥판과, 손잡이가 뒤로 왔을 때 뒤판과 손가락이 들어갈 만큼 떨어지게 하려고요.",
        "모델은 축 셋과 뒤판에서 나온 축받이 넷으로 받쳐요. 여기서는 받침 하나(기둥 둘 + 아래 팔)가 세 축을 함께 잡아 세 꼭짓점이 어긋나지 않아요. "
        "옆 베벨 둘은 모델처럼 축이 따로예요. 다만 축이 돌지 않고, 기둥에 꽂힌 꼬치 둘레를 베벨만 돌아요.",
        "모델에는 손잡이가 없어요. 아래 베벨 축 아래 끝에 손잡이를 달고, 손잡이 꼬치가 아래로 늘어지게 했어요(위에 고리를 끼워 빠지지 않아요).",
        "모델의 이는 사다리꼴 모양이에요. 여기서는 맞물림이 매끄러운 곡선(인벌류트 곡선) 이를 원뿔 위에 그렸어요. 모델은 아래 베벨의 첫 이와 끝 이를 이 높이의 0.15배만 남기고 낮췄어요. 여기서는 더 낮춰 두 베벨이 서로 굴러 맞닿는 가상의 원뿔(피치 원뿔)까지 깎았어요. 쉬던 베벨이 조금 어긋나 있어도 이 끝끼리 부딪히지 않고 다시 물리는 폭이 넓어져요. "
        f"이를 깎아 낸 민 면은 모델보다 {CLR_BLANK:g} mm 더 낮춰서, 쉬는 옆 베벨의 이 끝이 출력 오차가 있어도 닿지 않게 했어요.",
        "모델처럼 쉬는 베벨을 붙잡는 잠금 장치는 없어요. 옆 베벨은 고르게 균형이 잡혀 있어 혼자 돌지 않고, 꼬치와의 마찰로 제자리에 서 있어요.",
        "옆 베벨 뒷면 둘레는 서포트 없이 뽑으려고 45° 비탈로 깎았어요(이 바깥 끝 모서리가 조금 깎여요).",
    ],
    note="옆 베벨(2개)과 받침은 서포트 없이, 도는 몸만 서포트를 켜서(아래 베벨 뒷면 아래) 뽑아요. 이가 작으니(이 하나 폭이 3 mm 쯤) 0.4 mm 노즐, 층 0.12~0.16 mm, 벽 3겹 이상을 권해요. "
         "서포트를 뗀 뒤 아래 베벨 밑의 돋을 아랫면은 사포로 평평하게 다듬어요(받침 아래 팔 윗면에 얹혀 돌아요). 옆 베벨이 뻑뻑하면 안쪽 고리를 조금 가운데 쪽으로 옮겨요.",
)


# ═════════════════ 검사 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며, 066 과 같음). 단위 mm³"""
    from shapely.geometry.polygon import orient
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


def _hole_in_slice(m, rows, near):
    sec = K.D.man_slice(tf(m, rows), 0.0)
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(*near)))
    x0, y0, x1, y1 = h.bounds
    return ((x0 + x1) / 2, y0 + (x1 - x0) / 2, x1 - x0)


def _step_at(m, f, lo, hi, thr):
    """높이 방향으로 잘라 넓이가 thr 를 넘는(f=True) 첫 높이"""
    for _ in range(30):
        mid = (lo + hi) / 2
        if (K.D.man_slice(m, mid).area > thr) == f:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


NM = dict(rotor="도는 몸", knob="손잡이 꼬치", kring="손잡이 고리", gearA="왼쪽 베벨", gearB="오른쪽 베벨",
          board="뒤판", base="바닥판", bracket="받침", skAxL="왼쪽 가로 꼬치", skAxR="오른쪽 가로 꼬치", skArm="팔 고정 꼬치", pin="팔 가로 꼬치",
          ringL="왼쪽 고리", ringR="오른쪽 고리", **{"sk" + n: f"{n} 꼬치" for n in PED_HOLES})


def _worst(pcs, skip=(("board", "base"),)):
    worst, who = 0.0, ""
    for a, b in itertools.combinations(list(pcs), 2):
        if (a, b) in skip or (b, a) in skip:
            continue
        A, B = pcs[a], pcs[b]
        ba, bb = A.bounding_box(), B.bounding_box()
        if any(ba[i] > bb[i + 3] or bb[i] > ba[i + 3] for i in range(3)):
            continue
        v = vol(A ^ B)
        if v > worst:
            worst, who = v, f"{NM.get(a, a)}와 {NM.get(b, b)}"
    return worst, who


def _rest(kind, k):
    """조립 뒤 k 번째로 쉬는 자리(쉬는 동안의 C 각)와 그 기어 각"""
    th = (TH_A_ASM + 180.0 if kind == "A" else TH_B_ASM + 180.0) + 360.0 * k
    return th, phi_at(kind, th)


def check():
    rows = []
    S = statics()
    # 1. 축 자리
    pc = [_hole_in_slice(S["bracket"], [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -sg * (U_PED0 + U_PED1) / 2]], (Y0, ZA)) for sg in (-1, 1)]
    sec = K.D.man_slice(tf(S["bracket"], [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ARM_YC]]), 0.0)
    r_back = Point(0.0, ZA).distance(sec)
    open_front = not sec.intersects(Point(0.0, ARM_Z1 - 0.3).buffer(BORE_D / 2 - 0.05))
    names = [K.name_of(*K.hole(n)) for n in PED_HOLES + (HOLE_ARM,)]
    pin_h = _hole_in_slice(S["bracket"], [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -(BORE_D / 2 + COL_W / 2) / 2]], (ARM_YC, PIN_Z))
    pin_clr = (pin_h[1] - K.SKEWER_D / 2) - (ZA + SHAFT_D / 2)
    ok1 = (all(abs(c[0] - Y0) < 0.05 and abs(c[1] - ZA) < 0.05 and abs(c[2] - K.FIT_D) < 0.05 for c in pc) and abs(r_back - BORE_D / 2) < 0.05
           and open_front and all(names) and 0.1 <= pin_clr <= 0.3)
    rows.append(K.row("축 자리: 가로 꼬치는 두 기둥 구멍, 아래 베벨 굴대는 아래 팔 홈(받침을 잘라 재어 봄)", ok1,
                      f"두 기둥을 잘라 잰 가로 꼬치 구멍 가운데가 꼭짓점 높이와 {abs(pc[0][0] - Y0):.2f}·{abs(pc[1][0] - Y0):.2f} mm 차이, 뒤판 앞면에서 {pc[0][1]:.2f}·{pc[1][1]:.2f} mm, 지름 {pc[0][2]:.2f}(꼭 끼움). "
                      f"아래 팔 홈은 굴대 자리에서 뒤 벽까지 {r_back:.2f} mm(굴대 반지름 {SHAFT_D / 2:g}), 앞은 {'트여 있어 앞에서 넣어요' if open_front else '막혀 있어요'}. "
                      f"홈을 막는 팔 가로 꼬치와 굴대 사이 {pin_clr:.2f} mm. 받침 고정 구멍 {', '.join(PED_HOLES + (HOLE_ARM,))}"))
    # 2. 세 꼭짓점
    rl = rotor_local()
    shaft_a = math.pi * (SHAFT_D / 2) ** 2
    boss_b = _step_at(rl, True, CR_Y1 + 1.0, ARM_Y1 + 0.8, shaft_a * 1.5)        # 굴대 → 돋을로 넓어지는 높이(돋을 아랫면)
    secA = K.D.man_slice(tf(S["bracket"], [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -5.0]]), 0.0)        # x = 5(홈 옆 갈래)에서 자름: 아래 팔 윗면
    arm_top = max(y for p_ in K.D.polys(secA) for y, z in p_.exterior.coords if z > ZA + 4.0 and y < Y0 - 10)
    apexC = arm_top + (Y0 - W_B_C - C_BOSS_T - boss_b) + (W_B_C + C_BOSS_T)
    secP = K.D.man_slice(tf(S["bracket"], [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, Y0 + 3.0]]), 0.0)
    inner = min(abs(x) for p_ in K.D.polys(secP) for x, z in p_.exterior.coords if z > PL_T + 1.0)
    gapP = inner - W_B_AB
    rows.append(K.row("세 원뿔 꼭짓점이 한 점(아래 베벨은 돋을이 팔 윗면에 얹힐 때, 옆 베벨은 기둥 돋을과 0.3 mm 띄울 때)", abs(apexC - Y0) < 0.05 and abs(gapP - GAP_P) < 0.05,
                      f"잘라 잰 아래 팔 윗면 {arm_top:.2f} mm 에 도는 몸의 돋을 아랫면이 얹히면 아래 베벨 꼭짓점 높이 {apexC:.2f}(가로 꼬치 높이 {Y0:g}). "
                      f"기둥 돋을 안쪽 면은 가운데에서 {inner:.2f} mm, 옆 베벨 뒷면에서 꼭짓점까지 {W_B_AB:g} mm 라 {gapP:.2f} mm 떨어져요. 세 축이 한 점에서 직각으로 만나요"))
    # 3. 이 모양
    def eps_pair():
        ra, rb = GA.RA_V, GA.RB_V
        rc, rcb = GC.RA_V, GC.RB_V
        return (math.sqrt(ra ** 2 - rb ** 2) + math.sqrt(rc ** 2 - rcb ** 2) - (GA.RV + GC.RV) * math.sin(ALPHA)) / (math.pi * MOD * math.cos(ALPHA))
    eps = eps_pair()
    tipA = 2 * GA.RA_V * GA.psi(GA.RA_V) * S_TOE
    tipC = 2 * GC.RA_V * GC.psi(GC.RA_V) * S_TOE
    zvA, zvC = Z_AB / math.cos(D_AB), Z_C / math.cos(D_C)
    rows.append(K.row("이 모양: 물림률·꼭짓점 쪽 이끝 두께 0.8 mm 이상·뿌리 깎임 없음", eps >= 1.3 and min(tipA, tipC) >= 0.8 and min(zvA, zvC) > 17,
                      f"베벨을 같은 이 모양의 평기어로 바꿔 보면 잇수 {zvA:.1f}·{zvC:.1f}개(17 보다 많아 이뿌리가 안 깎여요), 물림률(늘 몇 쌍의 이가 함께 물려 있는지) {eps:.2f}. "
                      f"꼭짓점 쪽 이끝 두께 옆 베벨 {tipA:.2f}, 아래 베벨 {tipC:.2f} mm. 아래 베벨 첫 이·끝 이는 이끝을 " + (f"{END_ADD:g}배 높이로" if END_ADD else "피치 원뿔까지") + " 낮췄어요"))
    # 4. 여러 바퀴
    txt, ok4 = [], True
    for kind, nm, sgn in (("A", "왼쪽", -1), ("B", "오른쪽", 1)):
        pts, back, jam, maxf = nominal(kind)
        r0, r1, r2 = (_rest(kind, k)[1] for k in range(3))
        d1, d2 = r1 - r0, r2 - r1
        thm = (TH_A_ASM if kind == "A" else TH_B_ASM) + 360.0
        s0, s1 = phi_at(kind, thm - 30.0), phi_at(kind, thm + 30.0)
        slope = (s1 - s0) / 60.0
        ok4 &= (not jam) and not back and abs(abs(d1) - 225.0) < 0.3 and abs(abs(d2) - 225.0) < 0.3 and d1 * sgn > 0 and abs(abs(slope) - Z_C / Z_AB) < 0.02 and maxf <= 1.25 * STEP + 0.1
        txt.append(f"{nm} 베벨: 쉬는 자리에서 다음 쉬는 자리까지 {abs(d1):.2f}°, {abs(d2):.2f}°(이 {abs(d1) / P_AB:.2f}개), 도는 동안 속도 비 {abs(slope):.3f}, "
                   f"뒤로 밀린 곳 {len(back)}곳, 막힘 {'있음' if jam else '없음'}, 한 걸음({STEP:g}°)에 가장 크게 밀린 각 {maxf:.2f}°")
    rows.append(K.row(f"여러 바퀴 이어 돌리기(실제 입체로 아래 베벨을 {STEP:g}° 씩 돌리며 겹치면 옆 베벨을 밀어 줌, 조립한 자세부터 두 바퀴 반): 번갈아 225° 씩, 서로 반대로", ok4,
                      ". ".join(txt) + ". 왼쪽은 위쪽이 뒤로, 오른쪽은 위쪽이 앞으로 돌아 서로 반대예요. 물리기 시작할 때 쉬던 베벨을 거꾸로 치는 곳이 없어요"))
    # 5. 쉬는 동안
    gaps = []
    for k in range(6):
        th = TH_FIG + 120.0 + 9.0 * k                     # 오른쪽이 도는 동안(왼쪽은 쉼)
        gaps.append(gear_A(_rest("A", 1)[1]).min_gap(gear_C(th), 4.0))
        th2 = TH_FIG - 60.0 + 9.0 * k                     # 왼쪽이 도는 동안(오른쪽은 쉼)
        gaps.append(gear_B(phi_at("B", th2)).min_gap(gear_C(th2), 4.0))
    import trimesh
    tm = K.to_mesh(gear_ab_local())
    com = tm.center_mass
    com_off = math.hypot(com[0], com[1])
    # 쉬는 베벨이 앞(도는 쪽, 넘침)이나 뒤로 어긋난 채 아래 베벨의 첫 이를 맞을 때: 한 이 간격(15°) 전체를 실제 입체로
    def regrab(kind, ds):
        th_r, ph_r = _rest(kind, 0)
        out = []
        for d in ds:
            pts_, back_, jam_, _ = track(kind, ph_r - DRIVE[kind] * d, th_r, th_r + 130.0, 2.0)
            out.append((d, jam_, max([b for _, b in back_], default=0.0)))
        return out
    regA = regrab("A", [k * 0.5 for k in range(-15, 16)])
    regB = regrab("B", [k * 1.5 for k in range(-5, 6)])
    jams = [d for d, j, _ in regA + regB if j]
    kicks = sorted(d for d, _, b in regA if b > 0)
    kick_w = (kicks[-1] - kicks[0] + 0.5) if kicks else 0.0
    kick_max = max(b for _, _, b in regA + regB)
    ok5 = min(gaps) >= 1.0 and com_off < 0.05 and not jams and kick_w <= 1.0 and kick_max <= 0.5
    rows.append(K.row("쉬는 베벨: 민 면과 떨어져 있고, 혼자 돌지 않고, 어긋나 있어도 다시 물림(한 이 간격 전체를 재어 봄)", ok5,
                      f"쉬는 동안 옆 베벨과 아래 베벨(민 면) 사이 가장 좁게 {min(gaps):.2f} mm. 옆 베벨 무게 중심이 축에서 {com_off:.3f} mm 라 기울어 혼자 돌지 않고 꼬치 마찰로 서 있어요(잠금 장치는 원본처럼 없음). "
                      f"쉬는 왼쪽 베벨을 앞뒤로 0.5° 마다 한 이 간격(±7.5°) 전체, 오른쪽은 1.5° 마다 어긋나게 놓고 아래 베벨을 돌려 봤어요: 막힘 {len(jams)}곳. "
                      + (f"앞으로 {-kicks[-1]:g}° 언저리(재어 본 점 {len(kicks)}개, 띠 폭 {kick_w:g}° 안팎)에서만 이끝끼리 마주쳐 옆 베벨이 {kick_max:.2f}° 뒤로 밀린 뒤 물리고, " if kicks else "거꾸로 밀리는 곳도 없고, ")
                      + f"나머지는 모두 바로(넘침이 크면 한 이 늦게) 깨끗이 물려요. 첫 이·끝 이를 피치 원뿔까지 낮춘 덕분이에요(모델처럼 0.15배면 2° 넓이 띠에서 1.8° 까지 밀려요)"))
    # 6. 놀음
    th_r, ph_r = _rest("A", 0)
    cases = [("꼬치에서 위로 0.3", (0.0, 0.3, 0.0), 0.0), ("아래로 0.3", (0.0, -0.3, 0.0), 0.0), ("앞으로 0.3", (0.0, 0.0, 0.3), 0.0),
             ("뒤로 0.3", (0.0, 0.0, -0.3), 0.0), ("가운데 쪽으로 0.3", (0.3, 0.0, 0.0), 0.0), ("바깥으로 0.3", (-0.3, 0.0, 0.0), 0.0), ("아래 베벨이 0.3 들림", (0.0, 0.0, 0.0), 0.3)]
    bad6, worst_b = [], 0.0
    for nm_, off, lf in cases:
        pts_, back_, jam_, _ = track("A", ph_r, th_r, th_r + 360.0, 2.0, off, lf)
        net = pts_[-1][1] - ph_r if pts_ else 0.0
        if jam_ or back_ or abs(net + 225.0) > 2.0:
            bad6.append(nm_)
        worst_b = max([worst_b] + [v for _, v in back_])
    rows.append(K.row("놀음: 옆 베벨이 꼬치 위에서 0.3 mm 어느 쪽으로 밀리거나 아래 베벨이 0.3 mm 들려도 한 바퀴 내내 막히지 않고 깨끗이 물림(7가지)", not bad6,
                      f"7가지 모두 아래 베벨을 {2:g}° 씩 한 바퀴 돌려 봤어요. " + ("모두 막힘·거꾸로 침 없이 225° 를 가요" if not bad6 else f"문제: {', '.join(bad6)}(거꾸로 친 각 최대 {worst_b:.2f}°)")
                      + f". 꼬치 구멍과 꼬치 사이는 실제로는 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.1f} mm 예요"))
    # 7. 부품 겹침
    worst, where, n = 0.0, "", 0
    for th in (TH_FIG - 60.0, TH_FIG, TH_FIG + 45.0, TH_FIG + 99.0, TH_FIG + 180.0, TH_FIG + 261.0):
        pcs = dict(S)
        pcs.update(movers(th, phi_at("A", th), phi_at("B", th)))
        v, w = _worst(pcs)
        n += 1
        if v > worst:
            worst, where = v, f"{w}, 아래 베벨 {th - TH_FIG:+.0f}°"
    rows.append(K.row(f"부품 겹침 0 (손잡이를 {n} 각도로 돌려 보며 기어·받침·꼬치·고리·뒤판·바닥판 모두)", worst < 2e-3,
                      f"가장 큰 겹침 {worst:.4f} 세제곱밀리미터 {where if worst >= 1e-4 else ''}".strip()))
    # 8. 조립 순서
    pw, pwhere = 0.0, ""
    fixed = {k: v for k, v in S.items() if k not in ("pin", "skAxL", "skAxR", "ringL", "ringR")}
    for th in (TH_A_ASM, TH_A_ASM + 50.0):
        rot = rotor_asm(th)
        for dz in (0.05, 0.5, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0, 40.0):
            mt = rot.translate((0.0, 0.0, dz))
            for b_, mb in fixed.items():
                v = vol(mt ^ mb)
                if v > pw:
                    pw, pwhere = v, f"도는 몸과 {NM[b_]} {dz:g} mm 앞"
    fixed["pin"] = S["pin"]
    fixed["rotor"] = rotor_asm(TH_A_ASM)
    for dy in (0.05, 0.5, 1.5, 3.0, 6.0, 9.0, KNOB_TOP - CR_Y0 + 0.5):
        mt = knob_skewer(TH_A_ASM).translate((0.0, -dy, 0.0))
        for b_, mb in fixed.items():
            v = vol(mt ^ mb)
            if v > pw:
                pw, pwhere = v, f"손잡이 꼬치와 {NM[b_]} {dy:g} mm 아래"
    fixed["knob"], fixed["kring"] = knob_skewer(TH_A_ASM), knob_ring(TH_A_ASM)
    pA = ph_asm("A")
    for dy in (0.05, 0.3, 0.8, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0, 40.0):
        mt = gear_A(pA).translate((0.0, dy, 0.0))
        for b_, mb in fixed.items():
            v = vol(mt ^ mb)
            if v > pw:
                pw, pwhere = v, f"왼쪽 베벨과 {NM[b_]} {dy:g} mm 위"
    fA = dict(fixed, gearA=gear_A(pA))
    for d in (0.05, 3.0, 10.0, 20.0, SK_AX - 2.0):                       # 왼쪽 가로 꼬치를 바깥에서 밀어 넣는 길
        mt = S["skAxL"].translate((-d, 0.0, 0.0))
        for b_, mb in fA.items():
            v = vol(mt ^ mb)
            if v > pw:
                pw, pwhere = v, f"왼쪽 가로 꼬치와 {NM[b_]} {d:g} mm 덜 들어갔을 때"
    fixed2 = dict(fixed, rotor=rotor_asm(TH_B_ASM), gearA=gear_A(phi_at("A", TH_B_ASM)), skAxL=S["skAxL"], ringL=S["ringL"])
    fixed2["knob"], fixed2["kring"] = knob_skewer(TH_B_ASM), knob_ring(TH_B_ASM)
    pB = ph_asm("B")
    for dy in (0.05, 0.3, 0.8, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0, 40.0):
        mt = gear_B(pB).translate((0.0, dy, 0.0))
        for b_, mb in fixed2.items():
            v = vol(mt ^ mb)
            if v > pw:
                pw, pwhere = v, f"오른쪽 베벨과 {NM[b_]} {dy:g} mm 위"
    fB = dict(fixed2, gearB=gear_B(pB))
    for d in (0.05, 3.0, 10.0, 20.0, SK_AX - 2.0):                       # 오른쪽 가로 꼬치를 바깥에서 밀어 넣는 길
        mt = S["skAxR"].translate((d, 0.0, 0.0))
        for b_, mb in fB.items():
            v = vol(mt ^ mb)
            if v > pw:
                pw, pwhere = v, f"오른쪽 가로 꼬치와 {NM[b_]} {d:g} mm 덜 들어갔을 때"
    free_ok = all(hi - lo > 0.8 for lo, hi in (free_range("A", TH_A_ASM), free_range("B", TH_B_ASM)))
    rows.append(K.row("조립 순서: 도는 몸은 앞에서, 손잡이 꼬치는 아래에서, 옆 베벨은 위에서 내려 물림(왼쪽은 이가 왼쪽에 있을 때, 오른쪽은 반 바퀴 돌린 뒤)", pw < 1e-3 and free_ok,
                      f"제자리까지 9~10 자리로 나눠 넣어 볼 때 가장 큰 겹침 {pw:.4f} 세제곱밀리미터 {pwhere if pw >= 1e-4 else ''}".strip()
                      + f". 옆 베벨을 내려 놓은 자리에서 노는 각(이 사이 틈) 왼쪽 {free_range('A', TH_A_ASM)[1] - free_range('A', TH_A_ASM)[0]:.2f}°, 오른쪽 {free_range('B', TH_B_ASM)[1] - free_range('B', TH_B_ASM)[0]:.2f}° 의 가운데에 놓아요. "
                      "가로 꼬치는 베벨을 물린 뒤 기둥 바깥에서 밀어 넣어요(밀어 넣는 길도 5 자리에서 봤어요)"))
    # 9. 손잡이
    kz = ZA + KNOB_R + K.SKEWER_D / 2
    kback = ZA - KNOB_R - K.SKEWER_D / 2
    k_low = KNOB_TOP - KNOB_LEN
    g_knob = []
    for th in range(0, 360, 30):
        kn = knob_skewer(float(th))
        g_knob.append(kn.min_gap(S["bracket"], 15.0))
    g_top = ARM_Y0 - KNOB_TOP
    ok9 = KNOB_R >= 18 and kz <= 60 and kback >= 12 and k_low - K.BASE_TOP >= 12 and min(g_knob) >= 1.0 and g_top >= 0.5 and PAD_H >= 8
    rows.append(K.row("손잡이(축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 60 mm 이내, 뒤판·바닥판과 손가락 자리 12 mm 이상)", ok9,
                      f"손잡이 꼬치 구멍이 축에서 {KNOB_R:g} mm, 꼬치가 손잡이 끝 돋을에 {PAD_H:g} mm 물리고 위에 고리가 있어요. 앞으로 가장 나왔을 때 꼬치가 뒤판 앞면에서 {kz:.1f} mm, "
                      f"뒤로 가장 갔을 때 꼬치와 뒤판 사이 {kback:.1f} mm, 꼬치 아래 끝과 바닥판 윗면 사이 {k_low - K.BASE_TOP:.1f} mm. "
                      f"손잡이 꼬치 윗끝·고리와 받침 아래 팔 아랫면 사이 {g_top:.1f} mm(0.5 이상), 12 각도에서 손잡이 꼬치와 받침 사이 가장 좁게 {min(g_knob):.1f} mm. "
                      f"손잡이 허브는 아래 팔 아래에서 {GAP_CR:g} mm 띄워 돌아요(도는 몸이 들리지 않게 막는 자리)"))
    # 9b. 굴대 굽힘(066 shaft_stress 와 같은 방법): 늘어진 손잡이 꼬치 아래 끝을 옆으로 10 N 밀 때,
    #     도는 몸을 층(가로면)마다 잘라 축이 든 단면에 걸리는 굽힘 응력. 아래 팔 아랫면이 굴대를 받쳐요
    PUSH_N, SIG_MAX = 10.0, 12.0
    rl_ = rotor_local()
    sig_w, h_w, d_w = 0.0, None, None
    h = CR_Y0 + CR_ARM_T + 0.05
    while h <= ARM_Y0 + 1e-9:
        polys = [g for g in K.D.polys(K.D.man_slice(rl_, h)) if g.buffer(0.01).contains(Point(0, 0))]
        g = polys[0]
        sig = PUSH_N * (h - k_low) / _modulus(g)
        if sig > sig_w:
            sig_w, h_w, d_w = sig, h, 2 * math.sqrt(g.area / math.pi)
        h += 0.1
    rows.append(K.row(f"굴대·손잡이 허브 굽힘: 늘어진 손잡이 꼬치 끝을 옆으로 {PUSH_N:g} N 밀어도 층 사이 응력 {SIG_MAX:g} N/mm² 아래", sig_w < SIG_MAX,
                      f"도는 몸은 세워 뽑아 층이 굴대를 가로질러요. 손잡이 꼬치 아래 끝(높이 {k_low:.1f})에서 아래 팔 아랫면(높이 {ARM_Y0:g})까지 0.1 mm 마다 잘라 보니 "
                      f"가장 큰 굽힘 응력은 높이 {h_w:.1f}(굴대 지름 {SHAFT_D:g}, 꼬치 끝에서 {h_w - k_low:.1f} mm)에서 {sig_w:.1f} N/mm²(066 과 같은 기준 {SIG_MAX:g} 미만). 모델의 굴대 지름 6 이면 약 15 라 8 로 굵혔어요"))
    # 10. 꼬치
    ok10 = (all(s["len"] % 5 == 0 for s in SKEWERS) and SK_PED - K.BOARD_T == PED_FIX and SK_ARM - K.BOARD_T == ARM_FIX and X_TIP + RING_T < RING_X0 - 5.0 and X_TIP > 3.0
            and ARM_FIX <= ZA - BORE_D / 2 - 3 and PED_FIX <= ZA - K.FIT_D / 2 - 3 and COL_W <= PIN_LEN <= COL_W + 2)
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔", ok10,
                      f"고정 꼬치 {SK_PED} mm 3개는 받침 속 {PED_FIX:g} mm 까지 들어가 앞으로 나오지 않아요(가로 구멍·팔 홈과 {min(ZA - K.FIT_D / 2, ZA - BORE_D / 2) - PED_FIX - 0.5:.1f} mm 떨어짐). "
                      f"가로 꼬치 {SK_AX} mm 2개는 기둥 속 {U_PED1 - U_PED0 + P_BOSS_T:g} mm 를 꼭 끼워 잡고, 기둥에서 가운데 쪽으로 {U_PED0 - P_BOSS_T - X_TIP:.1f} mm 외팔(40 이하)로 나와 "
                      f"고리 바깥으로 {RING_X0 - X_TIP:.1f} mm 남아요. 두 꼬치 끝 사이 {2 * X_TIP:g} mm. 팔 가로 꼬치 {PIN_LEN} mm(팔 폭 {COL_W:g}), 손잡이 꼬치 {KNOB_LEN} mm"))
    # 11. 쌓기
    stack_ok = abs(RING_X1 + GAP_R - W_H_AB) < 1e-9 and abs(U_PED0 - P_BOSS_T - GAP_P - W_B_AB) < 1e-9 and abs(ARM_Y1 + C_BOSS_T + W_B_C - Y0) < 1e-9 and abs(CR_Y1 + GAP_CR - ARM_Y0) < 1e-9
    rows.append(K.row("가로(옆 베벨 축)·높이(아래 베벨 축) 쌓기", stack_ok,
                      f"가로(가운데에서 바깥으로): 고리 {RING_X0:g}~{RING_X1:g}, 틈 {GAP_R:g}, 옆 베벨 허브 {W_H_AB:g}~뒷면 {W_B_AB:g}, 틈 {GAP_P:g}, 기둥 돋을 {U_PED0 - P_BOSS_T:g}~{U_PED0:g}, 기둥 ~{U_PED1:g}(꼬치 끝). "
                      f"높이: 손잡이 {CR_Y0:g}~{CR_Y1:g}, 틈 {GAP_CR:g}, 아래 팔 {ARM_Y0:g}~{ARM_Y1:g}, 돋을 ~{ARM_Y1 + C_BOSS_T:g}, 아래 베벨 뒷면 {Y0 - W_B_C:g}, 꼭짓점 {Y0:g}"))
    # 12. 살 두께
    from draw import thin_area
    walls, thin = {}, {}
    gl = gear_ab_local()
    for w in (W_H_AB + 0.5, 25.0, 28.0, W_B_AB - 0.5):
        mw = K.min_wall(K.D.man_slice(gl, w))
        if mw is not None:
            walls[f"옆 베벨(꼭짓점에서 {w:g} mm 자른 면)"] = mw
    gp = gear_ab_print()
    for zz in (0.5, 1.5, 2.5):
        thin[f"옆 베벨(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(gp, zz))
    rp = rotor_print()
    for hh in (0.5, 3.0, 6.5, 10.0, 15.0, 22.0, 27.0, 28.5, 30.0, 33.0):
        sl = K.D.man_slice(rp, hh)
        w_ = Y0 - (hh + CR_Y0)
        if w_ < W_B_C + 0.2:
            sl = sl.intersection(circ(w_ * math.tan(GC.root_ang) - 0.6, 180))     # 이 고리는 빼고(이는 따로 이끝 두께로 봐요)
        thin[f"도는 몸(바닥에서 {hh:g} mm)"] = thin_area(sl)
    bp = bracket_print()
    for zz in (1.0, 4.0, 8.0, 20.0, 33.0, 39.0, 44.0):
        thin[f"받침(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(bp, zz))
    hx = K.hole(PED_HOLES[1])[0]
    walls.update({"옆 베벨 허브": HUB_AB - K.TURN_D / 2, "아래 베벨 원판 두께": WEB_T, "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2,
                  "기둥 고정 구멍 옆": min(hx - K.FIT_D / 2 - U_PED0, U_PED1 - hx - K.FIT_D / 2), "기둥 고정 구멍 아래": K.hole(PED_HOLES[1])[1] - K.FIT_D / 2 - BAR_Y0,
                  "기둥 가로 구멍 위": BAR_Y1 - Y0 - K.FIT_D / 2, "기둥 가로 구멍 앞": PED_Z1 - ZA - K.FIT_D / 2, "기둥 돋을": P_BOSS_R - K.FIT_D / 2,
                  "팔 홈 옆 갈래": COL_W / 2 - BORE_D / 2, "팔 고정 구멍 아래": YF - K.FIT_D / 2 - ARM_Y0, "팔 고정 구멍 위": ARM_Y1 - YF - K.FIT_D / 2,
                  "팔 가로 구멍 위아래": (ARM_T - K.FIT_D) / 2, "팔 앞끝": ARM_Z1 - PIN_Z - K.FIT_D / 2})
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    tmax = max(thin.values())
    tname = max(thin, key=thin.get)
    rows.append(K.row("살 두께 2 mm 이상(어디도 예외 없음)", wmin >= K.MIN_WALL - 1e-9 and tmax < 0.5,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 잘라 본 면에서 2 mm 보다 얇은 넓이 가장 큰 곳 {tmax:.2f} 제곱밀리미터({tname})"))
    # 13. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        xy = tm.triangles_center[:, :2]
        bad = (nz < -0.72) & (zc > 0.05)
        if p["file"] == "074-bracket.stl":
            ceil = np.zeros(len(bad), bool)
            for nm in PED_HOLES + (HOLE_ARM,):
                cx, cy = K.hole(nm)
                ceil |= np.hypot(xy[:, 0] - cx, xy[:, 1] - (cy + BR_DY)) < K.FIT_D / 2 + 0.05
            flat = (nz < -0.99) & ((np.abs(zc - (ZA + K.FIT_D / 2)) < 0.05) | (np.abs(zc - (PIN_Z + K.FIT_D / 2)) < 0.05))
            bw = K.FIT_D / 2 * (math.sqrt(2) - 1) * 2                     # 위가 좁아지는 가로 구멍 꼭대기의 평평한 다리 폭
            rest = float(ar[bad & ~ceil & ~flat].sum())
            ok_ov &= rest < 60.0 and bw <= 3.0
            rep.append(f"받침 {rest:.0f}(막힌 구멍 천장 {float(ar[bad & ceil].sum()):.0f}·지름 {K.FIT_D:g} 다리, 가로 구멍 꼭대기 {float(ar[bad & flat].sum()):.0f}·폭 {bw:.1f} 다리)")
        elif p["file"] == "074-rotor.stl":
            under = bad & (zc >= ARM_Y1 - CR_Y0 - 0.05) & (zc <= Y0 - W_B_C - CR_Y0 + 0.05)
            rest = float(ar[bad & ~under].sum())
            ok_ov &= rest < 60.0 and "서포트를 켜서" in p["pose"]
            rep.append(f"도는 몸: 아래 베벨 뒷면·돋을 {float(ar[under].sum()):.0f}(서포트), 그 밖 {rest:.0f}")
        else:
            area = float(ar[bad].sum())
            ok_ov &= area < 60.0
            rep.append(f"옆 베벨 {area:.0f}")
    rows.append(K.row("서포트: 도는 몸의 아래 베벨 뒷면 아래만", ok_ov, "뽑는 자세에서 수평에서 45° 보다 눕어 아래를 보는 면 넓이(제곱밀리미터): " + ", ".join(rep)))
    # 14. 구멍
    rows.append(K.row("구멍 크기·굴대 여유", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and abs((BORE_D - SHAFT_D) / 2 - 0.2) < 1e-9 and K.FIT_D - K.SKEWER_D >= 0.1,
                      f"옆 베벨 꼬치 구멍 지름 {K.TURN_D}(도는 구멍), 받침·손잡이 구멍 지름 {K.FIT_D}(꼭 끼움, 꼬치 {K.SKEWER_D}). 굴대 지름 {SHAFT_D:g} 과 팔 홈 {BORE_D:g}(한쪽 0.2)"))
    # 15. STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{ {'074-bevel-side.stl': '옆 베벨', '074-rotor.stl': '도는 몸', '074-bracket.stl': '받침'}[k] } {'예' if v else '아니요'}" for k, v in wt.items())))
    # 16. 무대 안
    top = Y0 + GA.heel_tip()[0]
    rows.append(K.row("무대 안", k_low > K.BASE_TOP + 10 and -U_PED1 > K.BOARD_X[0] + 20 and top < K.BOARD_Y[1] - 20,
                      f"가장 낮은 손잡이 꼬치 끝이 바닥판 윗면보다 {k_low - K.BASE_TOP:.0f} mm 위, 옆 베벨 맨 위 {top:.0f} mm, 기둥 바깥 면이 뒤판 양 끝까지 {K.BOARD_X[1] - U_PED1:.0f} mm"))
    return rows


# ═════════════════ 그림 ═════════════════
COL = dict(bracket=("#e2e8f0", "#475569"), bevel=("#fdba74", "#c2410c"), rotor=("#bbf7d0", "#15803d"))
SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#99f6e4", "#0f766e")


def _front(m):
    return K.D.man_plan(m)


def _top(m):
    """위에서 본 모습(가로 = x, 세로 = 앞뒤: 위쪽이 뒤판, 아래쪽이 앞)"""
    return K.D.man_plan(tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]))


@lru_cache(None)
def _scene():
    th, pa, pb = fig_pose()
    return statics(), movers(th, pa, pb)


def _part(f, g, key, op=1.0, sw=1.1):
    fill, line = COL[key]
    f.path(g, fill, "none", 0, op)
    f.path(g, "url(#hp)", "none", 0, 0.35 * op)
    f.path(g, "none", line, sw, 1.0)


def _draw_front(f, S, mv):
    _part(f, _front(S["bracket"]), "bracket")
    for k in ("skG8", "skO8", "skArm"):
        f.path(_front(S[k]), *SKC, 0.6, 0.5)
    _part(f, _front(mv["rotor"]), "rotor")
    f.path(_front(S["pin"]), *SKC, 0.8, 0.8)
    f.path(_front(mv["kring"]), *RINGC, 0.8)
    f.path(_front(mv["knob"]), *SKC, 0.9)
    for k in ("skAxL", "skAxR"):
        f.path(_front(S[k]), *SKC, 0.8, 0.9)
    for k in ("ringL", "ringR"):
        f.path(_front(S[k]), *RINGC, 0.8)
    for k in ("gearA", "gearB"):
        _part(f, _front(mv[k]), "bevel")


def _draw_top(f, S, mv):
    _part(f, _top(S["bracket"]), "bracket")
    f.path(_top(S["pin"]), *SKC, 0.8)
    f.path(_top(mv["knob"]), *SKC, 0.9)
    _part(f, _top(mv["rotor"]), "rotor")
    for k in ("skAxL", "skAxR"):
        f.path(_top(S[k]), *SKC, 0.8)
    for k in ("ringL", "ringR"):
        f.path(_top(S[k]), *RINGC, 0.8)
    for k in ("gearA", "gearB"):
        _part(f, _top(mv[k]), "bevel", 0.85)


def draw_assembly():
    S, mv = _scene()
    th = TH_FIG
    f = K.Fig(1000, 720)
    f.text(20, 28, f"{NO:03d} 간헐 베벨 기어 장치 — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "빗금 = 출력 부품, 갈색 = 꼬치, 청록 = 멈춤 고리. 왼쪽은 앞에서, 오른쪽은 위에서 본 모습이에요(지금은 왼쪽 베벨이 도는 중, 오른쪽 베벨은 쉬는 중).", "s", "start", px=True)
    lx = 20
    for key, nm in (("bracket", "받침"), ("bevel", "옆 베벨(2개)"), ("rotor", "도는 몸(아래 베벨 + 굴대 + 손잡이)")):
        fill, line = COL[key]
        f.raw(f'<rect x="{lx}" y="62" width="14" height="11" fill="{fill}" stroke="{line}" stroke-width="1"/>')
        f.text(lx + 19, 71, nm, "s", "start", px=True)
        lx += 40 + 11 * len(nm)
    # ── 앞에서 ──
    f.at(330, 590, 3.0)
    f.text(330, 106, "앞에서 본 모습", "t", px=True)
    f.board(cols=("E", "Q"), rows=(1, 12))
    _draw_front(f, S, mv)
    for nm in PED_HOLES:
        hx, hy = K.hole(nm)
        f.text(hx, BAR_Y0 - 5.5, nm, "hn")
    f.text(XF + 10, YF - 1.2, HOLE_ARM, "hn")
    f.label(-28, Y0 + 12, -44, 134, "왼쪽 베벨(돌아요)", "middle", "s")
    f.label(28, Y0 + 12, 44, 134, "오른쪽 베벨(쉬어요)", "middle", "s")
    f.label(-20, Y0 - 19, -74, 64, "아래 베벨(이 14개)", "end", "s")
    f.label(-7, ARM_YC, -74, 50, "받침 아래 팔", "end", "s")
    f.label(-6, CR_Y0 + 3, -74, 36, "손잡이", "end", "s")
    kx, kz = knob_pt(th)
    f.label(kx + 2.5, CR_Y0 - 14, 50, 26, "손잡이 꼬치(아래로)", "start", "s")
    f.label(U_PED1 - 4, BAR_Y1 - 3, 64, 112, "받침 기둥", "start", "s")
    f.label(16, Y0, 58, 100, "가로 꼬치·고리", "start", "s")
    # ── 위에서 ──
    f.at(790, 250, 3.4)
    f.text(790, 106, "위에서 본 모습 (위쪽이 뒤판)", "t", px=True)
    f.path(box(-60, 0.0, 60, K.BOARD_T), "#e8d3b0", "#9a7b4f", 1.0)
    _draw_top(f, S, mv)
    for k in range(N_C):
        a = (c_tooth_ang(k) - th) * DEG
        x, z = (R_C + 3.5) * math.cos(a), ZA + (R_C + 3.5) * math.sin(a)
        X, Y = f.xy(x, -z)
        f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="2.2" fill="#15803d"/>')
    f.arc_arrow(0.0, -ZA, R_C + 7.5, 205, 245)
    f.label(-R_C * 0.75, -ZA - R_C * 0.55, -54, -82, "이가 난 쪽(초록 점 = 이 14개)", "start", "s")
    f.label(R_C * 0.7, -ZA - R_C * 0.6, 40, -82, "이를 깎아 낸 민 면", "middle", "s")
    f.label(-28, -ZA - 16, -46, -68, "왼쪽 베벨", "middle", "s")
    f.label(28, -ZA - 16, 46, -68, "오른쪽 베벨", "middle", "s")
    f.text(-50, 1.8, "뒤판", "s")
    f.text(0, -96, "아래 베벨: 위에서 보아 반시계(빨간 화살표)", "s")
    lines = [f"꼬치: {SK_PED} mm 3개는 {', '.join(PED_HOLES + (HOLE_ARM,))}(받침 고정), {SK_AX} mm 2개는 가로(기둥에서 베벨 속으로), {PIN_LEN} mm 는 아래 팔 가로 구멍, {KNOB_LEN} mm 는 손잡이. 멈춤 고리 2 mm 3개.",
             "손잡이를 위에서 보아 반시계로 돌리면, 이가 난 쪽이 왼쪽 밑을 지나는 반 바퀴는 왼쪽 베벨만, 다음 반 바퀴는 오른쪽 베벨만 돌아요.",
             f"두 옆 베벨은 서로 반대로 돌고, 아래 베벨 한 바퀴에 이 15개(225°)씩 가요. 세 원뿔의 꼭짓점은 두 가로 꼬치를 이은 줄의 한가운데(뒤판 앞 {ZA:g} mm)예요."]
    for i, ln in enumerate(lines):
        f.text(20, 650 + 19 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 간헐 베벨 기어 장치 조립")


def draw_parts():
    f = K.Fig(1000, 770)
    f.text(20, 28, f"{NO:03d} 간헐 베벨 기어 장치 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    side = lambda m: K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))
    # ── 옆 베벨 ──
    gp = gear_ab_print()
    f.at(130, 215, 3.2)
    title(130, 72, "옆 베벨: 위에서 본 모습 (2개)")
    f.printed(K.D.man_plan(gp))
    f.path(circ(R_AB, 128), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    tipr = GA.heel_tip()[0]
    f.dimension(-tipr, tipr + 5, tipr, tipr + 5, f"이끝 지름 {2 * tipr:.1f}", off=(0, -8))
    f.text(0, -tipr - 8, f"파란 점선 = 피치원 지름 {2 * R_AB:g}, 이 {Z_AB}개", "s")
    f.at(380, 200, 3.2)
    title(380, 72, "옆모습 (평평한 뒷면이 바닥)")
    f.printed(side(gp))
    hb = gp.bounding_box()[5]
    f.dimension(tipr + 4, 0, tipr + 4, hb, f"{hb:.1f}", off=(20, 4))
    f.text(0, -6, "뒷면 둘레 45° 비탈", "s")
    # ── 도는 몸 ──
    rp = rotor_print()
    f.at(650, 220, 2.9)
    title(650, 72, "도는 몸: 위에서 본 모습 (1개)")
    f.printed(K.D.man_plan(rp))
    for k in range(N_C):
        a = c_tooth_ang(k) * DEG                   # 그림은 도는 몸 좌표 그대로(아래 베벨 이 쪽)
        x, y = (R_C + 3.5) * math.cos(-a), (R_C + 3.5) * math.sin(-a)
        X, Y = f.xy(x, y)
        f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="2.0" fill="#15803d"/>')
    f.text(0, R_C + 9, f"초록 점 = 이 {N_C}개(30칸 가운데), 나머지는 민 면", "s")
    f.text(0, -R_C - 11, "첫 이·끝 이는 낮게 깎았어요", "s")
    f.at(885, 200, 2.6)
    title(885, 72, "옆모습")
    f.printed(side(rp))
    ht = rp.bounding_box()[5]
    f.dimension(-R_C - 3, 0, -R_C - 3, ht, f"{ht:.1f}", off=(-20, 4))
    f.text(0, ht + 5, "베벨 뒷면 아래만 서포트", "s")
    # ── 받침 ──
    f.at(300, 610, 3.0)
    title(300, 392, "받침 앞모습 (뒤판에 닿는 면이 바닥)")
    br = affinity.translate(_front(bracket_asm()), 0, -ARM_Y0)
    f.printed(br)
    for nm in PED_HOLES + (HOLE_ARM,):
        hx, hy = K.hole(nm)
        f.path(K.fit_hole(hx, hy - ARM_Y0), "none", "#9a3412", 1.0, dash="2 2")
        f.text(hx + (9 if nm == HOLE_ARM else 0), hy - ARM_Y0 - 6.5, nm, "hn")
    f.dimension(-U_PED1, -5, U_PED1, -5, f"{2 * U_PED1:g}", off=(0, 15))
    f.dimension(U_PED1 + 4, 0, U_PED1 + 4, BAR_Y1 - ARM_Y0, f"{BAR_Y1 - ARM_Y0:.1f}", off=(20, 4))
    f.label(-U_PED0 + 0.5, Y0 - ARM_Y0, -26, Y0 - ARM_Y0 - 22, "기둥 돋을(베벨 뒷면이 닿아요)", "middle", "s")
    f.at(690, 610, 3.0)
    title(740, 392, "받침 왼쪽 옆모습")
    bs = K.D.man_project(tf(bracket_asm(), [[0, 0, 1, 0], [0, 1, 0, -ARM_Y0], [-1, 0, 0, 0]]))
    f.printed(bs)
    f.dimension(0, -5, ARM_Z1, -5, f"{ARM_Z1:.1f}", off=(0, 15))
    f.label(ZA, Y0 - ARM_Y0, ZA + 14, Y0 - ARM_Y0 + 12, "가로 꼬치 구멍", "start", "s")
    f.label(ZA, ARM_YC - ARM_Y0, ZA + 18, ARM_YC - ARM_Y0 - 9, "굴대 홈(앞으로 트임)", "start", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_PED} mm 3개({', '.join(PED_HOLES + (HOLE_ARM,))}), {SK_AX} mm 2개(가로), {PIN_LEN} mm 1개(팔 가로 구멍), {KNOB_LEN} mm 1개(손잡이)",
             "멈춤 고리(공용) 2 mm 3개(가로 꼬치 둘, 손잡이 꼬치 위 하나). 더 살 것: 없음.",
             "뽑을 부품: 옆 베벨 2개, 도는 몸·받침 각 1개. 도는 몸만 서포트를 켜요(아래 베벨 뒷면 아래)."]
    for i, ln in enumerate(rows_):
        f.text(30, 700 + 19 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 간헐 베벨 기어 장치 부품")


def draw_steps():
    S, mv = _scene()
    fr = {k: _front(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    base = box(-70, 5.5, 70, K.BASE_TOP)
    fix = list(PED_HOLES + (HOLE_ARM,))
    o1 = [base, fr["bracket"]]
    o2 = o1 + [fr["rotor"], fr["pin"], fr["knob"], fr["kring"]]
    axL, axR = fr["skAxL"], fr["skAxR"]
    o3 = o2 + [fr["gearA"], fr["ringL"], axL]
    o4 = o3 + [fr["gearB"], fr["ringR"], axR]
    steps = [
        dict(cap=f"받침을 뒤판에 대고 {SK_PED} mm 꼬치 세 개를 뒤에서 {', '.join(fix)} 로 받침 속까지 밀어 넣어요.",
             new=[fr["bracket"]], old=[base], sk=fix),
        dict(cap=f"도는 몸을 앞에서 밀어 굴대를 아래 팔 홈에 넣고 {PIN_LEN} mm 꼬치로 막아요. 손잡이 꼬치를 아래에서 끼우고 위에 고리를 끼워요.",
             new=[fr["rotor"], fr["pin"], fr["knob"], fr["kring"]], old=o1, sk_old=fix),
        dict(cap=f"이가 난 쪽을 왼쪽으로 돌리고 왼쪽 베벨을 위에서 내려 물려요. {SK_AX} mm 꼬치를 왼쪽 기둥 바깥에서 밀어 넣고 고리를 끼워요.",
             new=[fr["gearA"], fr["ringL"], axL], old=o2, sk_old=fix, arrows=[(-27, Y0 + 40, -27, Y0 + 28), (-U_PED1 - 14, Y0, -U_PED1 - 3, Y0)]),
        dict(cap=f"손잡이를 반 바퀴 돌리고 오른쪽 베벨을 위에서 내려 물려요. {SK_AX} mm 꼬치를 오른쪽 기둥 바깥에서 밀어 넣고 고리를 끼워요.",
             new=[fr["gearB"], fr["ringR"], axR], old=o3, sk_old=fix, arrows=[(27, Y0 + 40, 27, Y0 + 28), (U_PED1 + 14, Y0, U_PED1 + 3, Y0)]),
        dict(cap="손잡이를 위에서 보아 반시계로 돌려요. 왼쪽과 오른쪽 베벨이 반 바퀴씩 번갈아 서로 반대로 돌아요.",
             old=o4, sk_old=fix, spin=[(0.0, CR_Y0 - 3.0, 13.0, 200, 250)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 간헐 베벨 기어 장치 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("E", "Q"), rows=(1, 12), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각(조립 좌표, 그림 자세 = 조립 뒤 손잡이를 한 바퀴 더 돌린 자세)."""
    S, mv = _scene()
    return dict(
        turn=0,
        view=dict(az=-28, el=26, zoom=1.45),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_PED} mm 3개, {SK_AX} mm 2개, {PIN_LEN} mm 1개, {KNOB_LEN} mm 1개. 이번에는 이가 반쯤만 난 베벨(원뿔 모양 기어, 축이 직각으로 꺾여도 돌림을 전해요)이 옆의 두 베벨을 번갈아 돌려요.", add=[]),
            dict(text=f"받침의 넓은 판을 뒤판 앞면에 대고 기둥 구멍을 {PED_HOLES[0]}·{PED_HOLES[1]}, 아래 팔 구멍을 {HOLE_ARM} 에 맞춰요. {SK_PED} mm 꼬치 세 개를 뒤에서 밀어 받침 속까지 끝까지 넣어요.",
                 add=[dict(kind="print", file="074-bracket.stl", solid=S["bracket"])]
                 + [dict(kind="skewer", len=SK_PED, at=nm, solid=S["sk" + nm]) for nm in PED_HOLES]
                 + [dict(kind="skewer", len=SK_ARM, at=HOLE_ARM, solid=S["skArm"])]),
            dict(text="도는 몸을 아래 베벨은 아래 팔 위, 손잡이는 팔 아래로 오게 들고 앞에서 밀어 굴대(베벨과 손잡이를 잇는 굵은 막대)를 팔 홈 끝까지 넣어요. "
                      f"베벨 밑의 볼록한 돋을이 팔 윗면에 얹혀요. {PIN_LEN} mm 꼬치를 팔 옆 가로 구멍에 끝까지 밀어 홈 앞을 막아요.",
                 add=[dict(kind="print", file="074-rotor.stl", solid=mv["rotor"]),
                      dict(kind="skewer", len=PIN_LEN, solid=S["pin"])]),
            dict(text=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 아래에서 밀어 위로 2~3 mm 나오게 하고, 그 끝에 2 mm 고리를 끼워요. 꼬치가 아래로 늘어진 손잡이가 돼요.",
                 add=[dict(kind="skewer", len=KNOB_LEN, solid=mv["knob"]),
                      dict(kind="ring", t=2, solid=mv["kring"])]),
            dict(text="손잡이를 돌려 아래 베벨의 이가 난 쪽 한가운데가 왼쪽을 보게 해요. 옆 베벨 하나를 이가 가운데를 보게 들고 위에서 내려 아래 베벨 이 사이에 물려요. "
                      f"{SK_AX} mm 꼬치를 왼쪽 기둥 바깥에서 기둥과 베벨 가운데로 밀어 끝을 기둥 바깥 면에 맞추고, 가운데로 나온 끝에 고리를 끼워 베벨 허브 끝에서 종이 한 장만큼 띄워요.",
                 add=[dict(kind="print", file="074-bevel-side.stl", solid=mv["gearA"]),
                      dict(kind="skewer", len=SK_AX, solid=S["skAxL"]),
                      dict(kind="ring", t=2, solid=S["ringL"])]),
            dict(text="손잡이를 위에서 보아 반시계로 반 바퀴 돌려 이가 난 쪽이 오른쪽을 보게 해요. 다른 옆 베벨을 이가 가운데를 보게 들고 위에서 내려 물려요. "
                      f"두 번째 {SK_AX} mm 꼬치를 오른쪽 기둥 바깥에서 밀어 넣어 끝을 기둥 바깥 면에 맞추고, 고리를 끼워 오른쪽 베벨 허브 끝에서 종이 한 장만큼 띄워요. 손잡이를 반 바퀴 더 돌리면 그림 자세예요.",
                 add=[dict(kind="ring", t=2, solid=S["ringR"]),
                      dict(kind="print", file="074-bevel-side.stl", solid=mv["gearB"]),
                      dict(kind="skewer", len=SK_AX, solid=S["skAxR"])]),
            dict(text="손잡이를 위에서 보아 반시계로 돌려요. 반 바퀴는 왼쪽 베벨만, 다음 반 바퀴는 오른쪽 베벨만 돌고, 두 베벨은 서로 반대로 돌아요. "
                      "옆 베벨의 이 하나에 점을 찍고 아래 베벨 몇 바퀴에 점이 제자리로 오는지 세어 봐요. 막히면 쉬는 기어를 손으로 조금 돌려 맞춰요.", add=[]),
        ],
    )
