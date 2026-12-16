# 087 스스로 뒤집히는 운동(베벨 기어·클러치·넘어가는 추) — 출력만으로 만들기(구멍판).
# 3D 모델 src/mm507/models/m087.ts(kit/k086.ts 의 K87·D87·reverse87), 설계표 docs/mm507-sheets/087.md 를 따라 만듦.
#
# 손잡이로 「구동 베벨」(이 27개)을 한쪽으로만 돌린다. 구동 베벨은 왼쪽 베벨 B·오른쪽 베벨 C(이 18개씩)를 서로 반대로 돌리고,
# 둘 다 가로축에 헐겁다. 둘 사이의 클러치 D 가 가로축 통의 깎은 면(키) 위를 미끄러져 물린 쪽 베벨과 함께 통을 돌린다.
# 통 오른쪽 끝의 피니언(이 10개)이 바퀴 E(이 20개)를 돌리고, E 앞면의 스터드(꼬치 토막)가 꺾쇠 G 의 위 팔을 밀면,
# G 의 아래 팔이 연결 막대로 추 레버 F 를 곧게 세워 꼭대기를 넘긴다. 넘어간 추(100원 동전 주머니)는 저 혼자 넘어가며
# 포크의 핀을 원호 홈 끝으로 끌어 포크·클러치를 반대쪽 베벨로 옮긴다 → 통과 E 가 거꾸로 돈다. E 가 거의 한 바퀴 되돌아와
# 반대쪽에서 G 를 밀면 다시 뒤집힌다. 손잡이는 늘 같은 쪽.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 가로축(통) 각 sigma: +x 둘레 오른손 방향(위 → 앞) +. 바퀴 E 각 eps: 앞에서 보아 반시계 +(스터드 방향각).
# 추 레버 phi·포크 chi: 곧게 선 것에서 오른쪽으로 기울면 +. 꺾쇠 psi: 위 팔 방향각(앞에서 보아 +x 에서 반시계).
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 87
NAME = "스스로 뒤집히는 운동(베벨 기어·클러치·넘어가는 추)"
MODEL = "m087"

DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
Y0 = 90.0                        # 가로축 높이(8번 줄) — 모델 87.5 에서 2.5 mm 올림
ZA = 35.0                        # 가로축 앞뒤 자리(뒤판 앞면에서). 위 손잡이 꼬치가 뒤로 와도 뒤판과 12 mm 이상 떨어지게
XD = -60.0                       # 구동 베벨·B·C 원뿔 꼭짓점의 x(E 열) — 모델 −62.5
HOLE_E = "L8"                    # 바퀴 E 축(꼬치) (10, 90) — 모델 (52.5, 87.5) 에서 42.5 mm 왼쪽으로(가로축 통을 짧게)
HOLE_G = "J5"                    # 꺾쇠 G 축 (−10, 60)
HOLE_P = "E3"                    # 흔들 축 P (−60, 40) — 모델 (−62.5, 37.5)
XE, YE = K.hole(HOLE_E)
XG, YG = K.hole(HOLE_G)
XP, YP = K.hole(HOLE_P)

# ═════════════════ 베벨 기어(053 의 이 모양을 잇수·원뿔각마다 쓰게 일반화) ═════════════════
MOD = 2.0                        # 모듈(모델 0.04 × 50 = 2 — 모델과 같음)
ALPHA = 20.0 * DEG
BL = 0.30                        # 뒤끝 피치원에서 이 두께를 줄인 양(틈)
Z_DRV, Z_BC, Z_PIN, Z_E = 27, 18, 10, 20     # 잇수(모델과 같음): 가로축/구동 = 27/18 = 1.5, E/가로축 = 10/20 = 0.5


class Bevel:
    """베벨 기어 하나: 꼭짓점 원점, 축 +w(꼭짓점에서 기어 쪽으로). 트레드골드 근사(뒷원뿔 위 등가 평기어의 인벌류트 이를 꼭짓점 쪽으로 줄임)"""

    def __init__(self, z, delta, face, add=0.85, ded=1.25, w_back=None, hub=None, bore=None):
        self.z, self.delta, self.face = z, delta, face
        self.rp = z * MOD / 2
        self.ao = self.rp / math.sin(delta)
        self.s_toe = (self.ao - face) / self.ao
        self.add, self.ded = add * MOD, ded * MOD
        self.rv = self.rp / math.cos(delta)
        self.wq = self.rp / math.tan(delta) + self.rp * math.tan(delta)
        self.rb_v = self.rv * math.cos(ALPHA)
        self.ra_v = self.rv + self.add
        self.rf_v = self.rv - self.ded
        self.step_v = 2 * math.pi * math.cos(delta) / z
        self.w_root = self.wq - self.rf_v * math.sin(delta)       # 뒤끝 이뿌리의 축 자리
        self.w_tip = self.wq - self.ra_v * math.sin(delta)
        self.r_tip = self.ra_v * math.cos(delta)                  # 뒤끝 이끝 반지름
        self.r_root = self.rf_v * math.cos(delta)
        self.w_back = w_back if w_back is not None else self.w_root + 1.0
        self.toe_root_w = self.w_root * self.s_toe
        self.toe_tip_w = self.w_tip * self.s_toe
        self.toe_root_r = self.r_root * self.s_toe
        self.toe_tip_r = self.r_tip * self.s_toe

    def _inv(self, a):
        return math.tan(a) - a

    def _psi(self, r, bl=BL):
        s = math.pi * MOD / 2 - bl
        r = max(r, self.rb_v)
        return s / (2 * self.rv) + self._inv(ALPHA) - self._inv(math.acos(min(1.0, self.rb_v / r)))

    def heel_outline(self, bl=BL, n_flank=12, n_root=5, n_tip=4):
        r0 = max(self.rf_v, self.rb_v)
        radii = np.linspace(r0, self.ra_v, n_flank)
        pts = []
        for k in range(self.z):
            c = self.step_v * k
            if self.rf_v < self.rb_v:
                pts.append((self.rf_v, c - self._psi(self.rb_v, bl)))
            pts += [(r, c - self._psi(r, bl)) for r in radii]
            pa = self._psi(self.ra_v, bl)
            pts += [(self.ra_v, c + t) for t in np.linspace(-pa, pa, n_tip + 2)[1:-1]]
            pts += [(r, c + self._psi(r, bl)) for r in radii[::-1]]
            if self.rf_v < self.rb_v:
                pts.append((self.rf_v, c + self._psi(self.rb_v, bl)))
            a0, a1 = c + self._psi(r0, bl), c + self.step_v - self._psi(r0, bl)
            pts += [(self.rf_v, a) for a in np.linspace(a0, a1, n_root + 2)[1:-1]]
        return pts

    def _to3(self, rv, psi):
        th = psi / math.cos(self.delta)
        r = rv * math.cos(self.delta)
        return (r * math.cos(th), r * math.sin(th), self.wq - rv * math.sin(self.delta))

    def tooth_body(self, bl=BL):
        H = np.array([self._to3(r, p) for r, p in self.heel_outline(bl)])
        n = len(H)
        T = H * self.s_toe
        V = np.vstack([H, T, [[0.0, 0.0, self.wq]], [[0.0, 0.0, self.wq * self.s_toe]]])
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

    def body(self, w0, hub_r, extra=None):
        """이 몸 + 허브(반지름 hub_r, 축 w0 ~ w_back) — 뒷면 w_back 에서 자름"""
        m = self.tooth_body() + mf.Manifold.cylinder(self.w_back - w0, hub_r, hub_r, 90).translate((0, 0, w0))
        return m ^ mf.Manifold.cylinder(self.w_back + 1, 60, 60, 96).translate((0, 0, -1.0))


# 구동(위, 축 세로) ↔ B·C(가로) : 원뿔 거리 32.45
D_DRV = math.atan2(Z_DRV, Z_BC)                  # 56.31°
D_BC = math.pi / 2 - D_DRV                       # 33.69°
D_PIN = math.atan2(Z_PIN, Z_E)                   # 26.57°
D_E = math.pi / 2 - D_PIN                        # 63.43°
G_DRV = Bevel(Z_DRV, D_DRV, 10.0, w_back=21.5)
G_BC = Bevel(Z_BC, D_BC, 10.0, w_back=29.5)
G_PIN = Bevel(Z_PIN, D_PIN, 7.0, add=1.0, ded=1.1, w_back=22.2)
G_E = Bevel(Z_E, D_E, 7.0, add=0.7, ded=1.25, w_back=13.6)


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


def pol(r, deg):
    return (r * math.cos(deg * DEG), r * math.sin(deg * DEG))


def sector(r0, r1, d0, d1, n=48):
    ds = np.linspace(d0, d1, n)
    return Polygon([pol(r1, d) for d in ds] + [pol(r0, d) for d in ds[::-1]])


def ann(r0, r1, n=96):
    return circ(r1, n).difference(circ(r0, n))


def teardrop_flat(cx, cy, r):
    """+y 쪽(뽑을 때 위)이 45° 로 좁아지다 평평하게 끝나는 구멍"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


def bb_apart(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    return any(ba[i] > bb[i + 3] or bb[i] > ba[i + 3] for i in range(3))


def ovl(a, b):
    return 0.0 if bb_apart(a, b) else vol(a ^ b)


# 가로축 틀: 기어 좌표(u, v, w — w = 축) → 조립. 왼쪽(B 쪽) 기어는 축 −x, 오른쪽은 +x.
def to_left(m, x0=XD):
    """기어 좌표(w 가 꼭짓점에서 기어 쪽) → 꼭짓점 (x0, Y0, ZA), 기어가 꼭짓점 왼쪽(−x). u → y, v → −z (돌림만, 거울 아님)"""
    return tf(m, [[0, 0, -1, x0], [1, 0, 0, Y0], [0, -1, 0, ZA]])


def to_right(m, x0=XD):
    """기어가 꼭짓점 오른쪽(+x). u → y, v → z"""
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, Y0], [0, 1, 0, ZA]])


def to_up(m):
    """구동 베벨: 기어가 꼭짓점 위(+y). u → x, v → −z"""
    return tf(m, [[1, 0, 0, XD], [0, 0, 1, Y0], [0, -1, 0, ZA]])


def to_front(m, x=XE, y=YE):
    """바퀴 E: 기어가 꼭짓점 앞(+z)"""
    return m.translate((x, y, ZA))


def rot_x(m, deg, y=Y0, z=ZA):
    """가로축 둘레로 deg(위 → 앞이 +)"""
    return m.translate((0.0, -y, -z)).rotate((deg, 0.0, 0.0)).translate((0.0, y, z))


def rot_z(m, deg, x, y):
    return m.translate((-x, -y, 0.0)).rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def flat_bore(r, f):
    """둥근 구멍(반지름 r)을 마주 보는 두 납작 면(가운데에서 ±f)으로 자른 모양(키 노릇)"""
    return circ(r, 96).intersection(box(-f, -r - 1, f, r + 1))


# ═════════════════ 치수: 가로축(통·B·C·클러치) ═════════════════
W_DOG = 19.5                     # B·C 턱 뿌리 면(꼭짓점에서) — 이 안쪽 끝(19.64)보다 조금 안
HUB_S = 11.2                     # B·C 허브 반지름(턱 바깥 10.8 보다 크게)
HD = 4.0                         # 턱 높이(클러치·B·C 같음)
G_NEUT = 1.0                     # 가운데 자리에서 마주 보는 턱 끝 사이 틈(양쪽)
NJ = 6                           # 턱 수(60° 간격)
HJ = 13.5                        # 턱 반폭(도) — 물렸을 때 노는 각 60 − 4×13.5 = 6°
C_TIP = 1.2                      # 턱 끝 비스듬한 면(45°): 턱 끝이 서로 마주쳐도 미끄러져 들어가요
DOG_R0, DOG_R1 = 7.5, 10.8       # 턱 띠(안쪽·바깥 반지름)
TUBE_R, TUBE_F = 6.0, 4.85       # 가로축 통 반지름, 납작 면(키) 거리 — 납작 면 깊이 1.15(클러치 구멍 납작 면에 0.9 mm 물림)
PIN_CORE = 5.5                   # 피니언 속 통 반지름(피니언 안쪽 끝 이뿌리 5.52 보다 작게)
BORE_R = TUBE_R + 0.25           # B·C 의 구멍(통 위에서 헐겁게 돎)
KEY_R, KEY_F = TUBE_R + 0.25, TUBE_F + 0.25    # 클러치 구멍(통의 납작 면을 따라 미끄러짐)
R_CL = 12.5                      # 클러치 몸 반지름
X_B = W_DOG - HD - G_NEUT - HD   # 클러치 몸 끝(가운데에서) 10.5
X_T = X_B + HD                   # 클러치 턱 끝 14.5
TRAVEL = HD + G_NEUT             # 가운데 → 물린 자리 5 (턱 끝이 마주 보는 바닥에 닿음)
RG = 8.5                         # 홈 바닥 반지름(클러치 구멍과 2 mm 이상)
GW = 3.4                         # 홈 바닥 폭: 오른쪽은 45° 비탈이라 포크 끝(지름 6)이 바닥 위 1.5 mm 에 떠 있을 때 양쪽 틈이 0.3 씩 되게
GL = -3.33                       # 홈 왼벽(곧은 면, 뽑을 때 아래) — 포크 끝이 왼벽·비탈에 닿는 두 자리가 가운데에서 ±0.33
XB_BACK = XD - G_BC.w_back       # B 뒷면 −89.5
XC_BACK = XD + G_BC.w_back       # C 뒷면 −30.5
GAP_P = 0.3
PL0, PL1 = -96.0, XB_BACK - GAP_P          # 왼쪽 기둥(가로 꼬치 구멍)
CP0, CP1 = XC_BACK + GAP_P, XC_BACK + GAP_P + 4.0   # C 받침판(C 뒷면이 기대요, 아래가 트인 홈)
CP_SLOT = TUBE_R + 1.0           # C 받침판 홈 반지름(통에 안 닿음)
TUBE_X0 = XB_BACK                # 통 왼끝
FLAT_X0 = XD - W_DOG + 0.5       # 납작 면 −79.0
FLAT_X1 = XD + X_B + TRAVEL + 1.5   # −43.0
XPIN_BACK = XE - G_PIN.w_back    # 피니언 뒷면 −12.2
TUBE_X1 = XE - G_PIN.toe_root_w  # 통 오른끝(피니언 안쪽 끝) −4.4
RP0, RP1 = TUBE_X1 + 1.6, 4.0    # 오른쪽 기둥(가로 꼬치 끝을 잡음)
RP_BOSS = (TUBE_X1 + 0.3, 4.75)   # 오른쪽 기둥 왼쪽 돋을(통 끝과 0.3 띄움): 시작 x, 반지름
SK_AX = 100                      # 가로 꼬치(왼쪽 기둥 바깥 면 → 오른쪽 기둥 오른 면)
assert abs((RP1 - PL0) - SK_AX) < 1e-9

# ═════════════════ 치수: 위 도는 몸(구동 베벨 + 굴대 + 손잡이) ═════════════════
HUB_T = 7.0
W_HT = 18.0
YA_BACK = Y0 + G_DRV.w_back      # 구동 베벨 뒷면 111.5
ARM_Y0 = YA_BACK + 0.3
ARM_T = 14.0
ARM_Y1 = ARM_Y0 + ARM_T
ARM_YC = (ARM_Y0 + ARM_Y1) / 2
ARM_W = 14.0
SHAFT_D = 8.0
BORE_D = SHAFT_D + 0.4
PIN_LEN = 15
PIN_Z = ZA + BORE_D / 2 + K.SKEWER_D / 2
ARM_Z1 = PIN_Z + K.FIT_D / 2 + 2.5
CR_HUB_R, CR_H, CR_ARM_T, CR_ARM_W = 7.5, 10.0, 5.0, 12.0
KNOB_R = 19.0
PAD_R, PAD_H, KNOB_FLOOR, KNOB_LEN = 6.0, 10.0, 2.0, 25
CR_Y0 = ARM_Y1
CR_Y1 = CR_Y0 + CR_H
SHAFT_Y0 = YA_BACK - 0.5

# ═════════════════ 치수: 바퀴 E(뒤판 L8 꼬치에서 돎, 앞면에 스터드 꼬치) ═════════════════
E_HUB = 12.8                     # 이 안쪽 허브 반지름(이뿌리 12.97 안)
E_FRONT = ZA + G_E.w_back + 3.9  # 앞 원판 앞면 52.5
E_SLEEVE = (0.3, 4.9)            # 뒤로 뻗은 통: 시작 z(뒤판 앞면과 0.3), 반지름
E_POCKET = (5.4, 46.7)           # 앞면 고리 자리: 반지름, 바닥 z
SK_E = 55                        # 뒤판 뒷면 → 49
RING_E = (SK_E - K.BOARD_T - 2.0, SK_E - K.BOARD_T)  # 고리 47~49
RHO = 10.2                       # 스터드가 E 축에서 떨어진 거리
STUD_LEN = 20
STUD_Z0 = E_FRONT - 8.0          # 스터드 구멍 바닥 44.5
STUD_R = K.SKEWER_D / 2

# ═════════════════ 치수: 흔들 축 P(포크·추 레버 F), 꺾쇠 G, 연결 막대 ═════════════════
PB_Z1 = 30.5                     # 받침의 P 돋을 앞면
FK_Z0, FK_Z1 = PB_Z1 + 0.5, PB_Z1 + 8.5   # 포크 판 31~39(포크 끝이 가로축 높이 35 를 가운데로)
FK_HUB_R = 6.0
TIP_R = 3.0                      # 포크 끝(둥근 핀) 반지름
TIP_GAP = 1.5                    # 포크 끝 ~ 홈 바닥
R_F = (Y0 - RG - TIP_GAP - TIP_R) - YP      # 받침점 ~ 포크 끝 가운데 38
FD_R = 19.0                      # 포크 아래 원판(연결 막대 뒤를 막음) 반지름
R_S = 11.0                       # 포크 핀(앞으로) 반지름 자리
SP_R = 2.5                       # 포크 핀 반지름
SP_BOSS = (4.5, 49.2)            # 포크 핀 뿌리 돋을: 반지름, 앞면(추 레버 뒷면 49.7 바로 뒤까지 — 핀이 짧게 걸려요)
SLOT_W = SP_R + 0.3              # 원호 홈 반폭
F_Z0, F_Z1 = 49.7, 52.2          # 추 레버 판(주머니 바닥)
F_HUB_Z1 = 66.0                  # 추 레버 통 앞면(통을 길게 해 무거운 주머니가 꼬치 위에서 덜 기울게)
F_HUB_R = 5.2
RING_P = (66.2, 68.2)
RING_P2 = (F_Z0 - 2.2, F_Z0 - 0.2)   # 추 레버 뒤 고리(추 레버가 뒤로 밀리지 않게)
SK_P = 75
A_F = 13.5                       # 추 레버 아래 핀 구멍(연결 막대) ~ P
L_W = 31.0                       # P ~ 동전 주머니 가운데
COIN_D, COIN_T, COIN_G = 24.0, 1.75, 5.42
N_COIN = 12
POCKET_R = COIN_D / 2 + 0.4
POCKET_H = N_COIN * COIN_T + 0.6
BLOCK_R = POCKET_R + 2.0
F_TOP = F_Z1 + POCKET_H          # 주머니 위 끝
LID_T = 2.0
EAR_DIST = POCKET_R + 2.0 + K.FIT_D / 2 + 0.3   # 주머니 가운데 ~ 못 구멍
EAR_ANG = 120.0                  # 못 자리: 주머니 가운데에서 위로부터 좌우 120°(P 쪽, B·C 에서 멀게)
EAR_R = K.FIT_D / 2 + 2.0
PEG_LEN = 15
QB_R = 5.4                       # 추 레버 아래 핀 자리 돋을 반지름
QB_Z1 = 56.0
ROD_Z0, ROD_Z1 = FK_Z1 + 0.5, FK_Z1 + 4.5  # 연결 막대 39.5~43.5
ROD_W = 9.0
RPIN_R = 3.0                     # 연결 막대 핀(한 몸) 반지름
RPIN_HOLE = RPIN_R + 0.35
RPIN_Z1 = 55.0                   # 핀 앞끝
ROD_BOSS = (5.0, 49.2)           # 연결 막대 왼쪽(추 레버 쪽) 핀 뿌리 돋을: 반지름, 앞면(추 레버 뒷면 49.7 바로 뒤까지 — 핀이 짧게 걸려요)
G_LO_R = 5.4                     # 꺾쇠 아래 팔 반폭(핀 구멍 둘레 2 mm 이상)
G_BOSS_Z1 = 20.0                 # 받침의 G 돋을 앞면
G_Z0 = G_BOSS_Z1 + 0.3
G_Z1 = 60.5                      # G 앞면(위 팔 앞면) — 위 팔 두께 7.5(거꾸로 돌려 걸려도 견디게)
G_ARM_Z0 = E_FRONT + 0.5         # 위 팔 얇은 부분 뒷면 53
G_THICK_Z0 = 44.0                # 두꺼운 부분 뒷면(아래 팔)
G_R = 5.0
C_G = 30.0                       # G 아래 팔(핀 구멍) 길이
ARM_HW = 3.0                     # G 위 팔 반폭
G_THICK_L = 11.0                 # 위 팔의 두꺼운 부분 길이
SK_G = 70
RING_G = (G_Z1 + 0.2, G_Z1 + 2.2)
KAPPA = -136.3                   # G 아래 팔 방향 − 위 팔 방향(도)
LAM0 = -80.0                     # F 가 곧게 섰을 때 G 아래 팔 방향(도)
TH_GE = math.degrees(math.atan2(YE - YG, XE - XG))   # G → E 방향 56.3°
D_GE = math.hypot(XE - XG, YE - YG)                    # 36.06
ARM_L = D_GE + 1.0 - ARM_HW      # 위 팔 선분 길이(끝 둥근 데까지 37.06)


def _q_of(phi):
    a = phi * DEG
    return (XP - A_F * math.sin(a), YP - A_F * math.cos(a))


_R0 = (XG + C_G * math.cos(LAM0 * DEG), YG + C_G * math.sin(LAM0 * DEG))
LR = math.hypot(_R0[0] - _q_of(0.0)[0], _R0[1] - _q_of(0.0)[1])     # 연결 막대 핀 사이 길이


# ═════════════════ 턱 ═════════════════
def jaw_sector(r0, r1, half, cut, ang):
    """턱 하나(가운데 각 ang): 옆면을 양쪽에서 cut mm 씩(반지름마다 같은 길이) 깎은 모양"""
    a0, a1 = half - math.degrees(cut / r0), half - math.degrees(cut / r1)
    outer = [pol(r1, ang + t) for t in np.linspace(-a1, a1, 12)]
    inner = [pol(r0, ang + t) for t in np.linspace(a0, -a0, 12)]
    return Polygon(outer + inner)


def dog_ring(r0, r1, half, phase, hd=HD):
    """턱 NJ 개(축 z, 뿌리 z=0 → 끝 z=hd). 가운데 각 phase + 60k, 끝 C_TIP 는 옆면을 45° 로 깎음(반지름마다 같은 mm)"""
    steps = 6
    full = hd - C_TIP
    pitch = 360.0 / NJ
    lay = [(unary_union([jaw_sector(r0, r1, half, 0.0, phase + pitch * k) for k in range(NJ)]), -0.01, full)]
    for i in range(steps):
        cut = C_TIP * (i + 1) / steps
        g = unary_union([jaw_sector(r0, r1, half, cut, phase + pitch * k) for k in range(NJ)])
        lay.append((g, full + C_TIP * i / steps - 0.005, full + C_TIP * (i + 1) / steps))
    return K.layers(lay)


def ax_x(m, x0=0.0):
    """축 z 인 로컬 → 가로축(로컬 z = 조립 x − x0, 로컬 x → y, 로컬 y → z)"""
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, Y0], [0, 1, 0, ZA]])


def roty(m, deg):
    """구동 베벨 축(세로) 둘레 — 위에서 보아 반시계가 +"""
    return m.translate((-XD, 0.0, -ZA)).rotate((0.0, deg, 0.0)).translate((XD, 0.0, ZA))


# ═════════════════ 부품: B·C 베벨(같은 부품 2개) ═════════════════
@lru_cache(None)
def side_local():
    """기어 좌표(꼭짓점 원점, 축 +w): 이 + 허브 + 꼭짓점 쪽으로 턱 6개, 구멍(통 위에서 돎)"""
    g = G_BC
    m = g.tooth_body() + mf.Manifold.cylinder(g.w_back - W_DOG, HUB_S, HUB_S, 90).translate((0, 0, W_DOG))
    m = m ^ mf.Manifold.cylinder(g.w_back + 1, 40, 40, 96).translate((0, 0, -1.0))
    keep, fill = side_trim()
    m = (m ^ keep) + fill
    m = m + dog_ring(DOG_R0, DOG_R1, HJ, 0.0).mirror((0, 0, 1)).translate((0, 0, W_DOG))
    return m - mf.Manifold.cylinder(g.w_back + 10, BORE_R, BORE_R, 96).translate((0, 0, -5.0))


def side_trim():
    """뽑을 때(뒷면이 바닥) 이 뒤끝 아랫면(뒤끝 원뿔, 바닥과 34°)이 허공에 뜨지 않게:
    이뿌리 바깥은 이 뒤끝 이끝을 45° 로 깎고(남길 곳), 이뿌리 안쪽 뒤끝 원뿔 아래는 원기둥으로 채움(더할 곳).
    바닥(뒷면)에서 잰 높이 z = w_back − w. 맞물린 구동 베벨의 이끝은 이뿌리보다 바깥, 뒤끝 원뿔 위에만 와요"""
    g = G_BC
    zb_root = g.w_back - g.wq + g.r_root * math.tan(g.delta)
    c = g.r_root - zb_root
    keep = [(0.0, -1.0), (g.r_root, -1.0), (g.r_root, zb_root), (40.0, 40.0 - c), (40.0, 60.0), (0.0, 60.0)]
    fill = [(0.0, 0.0), (g.r_root - 0.1, 0.0), (g.r_root - 0.1, zb_root + 0.1), (0.0, zb_root + 0.1)]
    to_w = lambda prof: mf.Manifold.revolve(mf.CrossSection([prof]), 181).rotate((0, 0, 0.53)).mirror((0, 0, 1)).translate((0, 0, g.w_back))
    return to_w(keep), to_w(fill)


PH_B, PH_C = 0.0, 10.0           # 구동 베벨 0° 일 때 B·C 부품 각(이가 맞물리는 위상; check 에서 다시 확인)


def bevel_B(theta, extra=0.0):
    """theta = 구동 베벨 각. B 는 가로축 둘레로 +1.5 theta"""
    return rot_x(to_left(side_local()), 1.5 * theta + PH_B + extra)


def bevel_C(theta, extra=0.0):
    return rot_x(to_right(side_local()), -1.5 * theta + PH_C + extra)


def side_print():
    """뽑는 자세: 평평한 뒷면이 바닥, 이와 턱이 위"""
    return side_local().mirror((0, 0, 1)).translate((0, 0, G_BC.w_back))


# ═════════════════ 부품: 위 도는 몸 ═════════════════
def crank_local():
    """손잡이(로컬: z = 조립 y)"""
    arm = LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48)
    m = K.prism(circ(CR_HUB_R, 64), CR_Y0, CR_Y1)
    m = m + K.prism(arm, CR_Y1 - CR_ARM_T, CR_Y1)
    m = m + K.prism(circ(PAD_R, 64, KNOB_R, 0), CR_Y1 - PAD_H, CR_Y1)
    m = m - K.prism(K.fit_hole(KNOB_R, 0), CR_Y1 - PAD_H + KNOB_FLOOR, CR_Y1 + 1.0)
    return m + K.prism(circ(SHAFT_D / 2, 64), SHAFT_Y0, CR_Y0 + 0.5)


@lru_cache(None)
def rotor_local():
    g = G_DRV
    gear = g.tooth_body() + mf.Manifold.cylinder(g.w_back - W_HT, HUB_T, HUB_T, 90).translate((0, 0, W_HT))
    gear = gear ^ mf.Manifold.cylinder(g.w_back + 1, 40, 40, 96).translate((0, 0, -1.0))
    return crank_local() + gear.translate((0, 0, Y0))


def _place_v(m, theta):
    """로컬(z = 조립 y, x → x, y → −z) → 조립, 세로축 둘레 theta"""
    return roty(tf(m, [[1, 0, 0, XD], [0, 0, 1, 0], [0, -1, 0, ZA]]), theta)


def rotor_asm(theta):
    return _place_v(rotor_local(), theta)


def knob_skewer(theta):
    y0 = CR_Y1 - PAD_H + KNOB_FLOOR
    return _place_v(mf.Manifold.cylinder(float(KNOB_LEN), STUD_R, STUD_R, 32).translate((KNOB_R, 0, y0)), theta)


def rotor_print():
    """뽑는 자세: 손잡이 윗면이 바닥, 굴대가 위로, 맨 위에 기어(이가 위)"""
    return tf(rotor_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CR_Y1]])


# ═════════════════ 부품: 가로축 통(+ 피니언, 한 몸) ═════════════════
@lru_cache(None)
def tube_local():
    """로컬 z = 조립 x. 둥근 통 + 납작 면(키) + 피니언(꼭짓점 x = XE)"""
    rnd = circ(TUBE_R, 96)
    key = flat_bore(TUBE_R, TUBE_F)
    # 왼끝부터 납작 면: 오른쪽 베벨·클러치·왼쪽 베벨을 왼끝으로 끼워 넣을 수 있게(클러치 구멍은 둥근 통보다 좁음)
    m = K.prism(key, TUBE_X0, FLAT_X1 + 0.01) + K.prism(rnd, FLAT_X1, XPIN_BACK + 0.5)
    g = G_PIN
    pin = g.tooth_body() + mf.Manifold.cylinder(g.w_back - g.toe_root_w + 0.01, PIN_CORE, PIN_CORE, 96).translate((0, 0, g.toe_root_w - 0.01))
    pin = pin ^ mf.Manifold.cylinder(g.w_back - g.toe_root_w, 40, 40, 96).translate((0, 0, g.toe_root_w))
    m = m + tf(pin, [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, XE]])
    return m - K.prism(K.turn_hole(), TUBE_X0 - 1, TUBE_X1 + 1)


def tube_asm(sig):
    return rot_x(ax_x(tube_local()), sig)


def tube_print():
    """뽑는 자세: 통 왼끝이 바닥, 피니언이 맨 위"""
    return tube_local().translate((0, 0, -TUBE_X0))


# ═════════════════ 부품: 클러치 ═════════════════
def groove_cut():
    prof = [(RG, GL), (R_CL + 1.0, GL), (R_CL + 1.0, GL + GW + (R_CL + 1.0 - RG)), (RG, GL + GW)]
    return mf.Manifold.revolve(mf.CrossSection([prof]), 128).rotate((0, 0, 0.37))


@lru_cache(None)
def clutch_local():
    """로컬 z = 가로(가운데 원점). 몸 + 홈 + 양 끝 턱, 구멍은 납작 면 둘(통의 키를 따라 미끄러짐)"""
    m = K.prism(circ(R_CL, 128).difference(flat_bore(KEY_R, KEY_F)), -X_B, X_B)
    m = m - groove_cut()
    right = dog_ring(DOG_R0, DOG_R1, HJ, 30.0).translate((0, 0, X_B - 0.01))
    left = dog_ring(DOG_R0, DOG_R1, HJ, 30.0).mirror((0, 0, 1)).translate((0, 0, -X_B + 0.01))
    return m + right + left


def clutch_asm(c, sig):
    """c = 가운데에서 오른쪽으로 민 거리, sig = 통과 같은 각"""
    return rot_x(ax_x(clutch_local(), XD + c), sig)


def clutch_print():
    """뽑는 자세: 축을 세우고 홈의 곧은 벽 쪽(왼쪽) 턱 끝이 바닥"""
    m = clutch_local()
    return m.translate((0, 0, -m.bounding_box()[2]))


# ═════════════════ 부품: 바퀴 E ═════════════════
@lru_cache(None)
def wheel_local():
    """로컬(꼭짓점 원점, z = 조립 z − ZA): 이 + 허브 + 앞 원판 + 뒤 통, 고리 자리, 스터드 구멍"""
    g = G_E
    zf = E_FRONT - ZA
    m = g.tooth_body() ^ mf.Manifold.cylinder(g.w_back + 1, 40, 40, 96).translate((0, 0, -1.0))
    m = m ^ mf.Manifold.cylinder(g.w_back + 1.0, 40, 40, 96).translate((0, 0, -1.0))
    m = m - mf.Manifold.cylinder(100, 40, 40, 96).translate((0, 0, g.w_back))
    m = m + mf.Manifold.cylinder(g.w_back - g.toe_root_w + 0.02, E_HUB, E_HUB, 96).translate((0, 0, g.toe_root_w - 0.01))
    r_back = g.r_tip * (g.wq - g.w_back) / (g.wq - g.w_tip) - 0.05
    m = m + mf.Manifold.cylinder(zf - g.w_back, r_back, r_back, 128).translate((0, 0, g.w_back - 0.01))
    m = m + mf.Manifold.cylinder(g.toe_root_w + 0.5 - (E_SLEEVE[0] - ZA), E_SLEEVE[1], E_SLEEVE[1], 64).translate((0, 0, E_SLEEVE[0] - ZA))
    m = m - mf.Manifold.cylinder(200, K.TURN_D / 2, K.TURN_D / 2, 48).translate((0, 0, -100))
    m = m - mf.Manifold.cylinder(zf, E_POCKET[0], E_POCKET[0], 64).translate((0, 0, E_POCKET[1] - ZA))
    # 고리 자리 바닥·스터드 구멍 바닥은 45° 고깔(앞면을 바닥에 놓고 뽑을 때 천장이 되므로)
    dp = E_POCKET[0] - K.TURN_D / 2 + 0.3
    m = m - mf.Manifold.cylinder(dp + 0.01, K.TURN_D / 2 - 0.3, E_POCKET[0], 64).translate((0, 0, E_POCKET[1] - ZA - dp))
    m = m - K.prism(K.fit_hole(RHO, 0.0), STUD_Z0 - ZA, zf + 1.0)
    rs = K.FIT_D / 2 - 0.6
    m = m - mf.Manifold.cylinder(rs + 0.3, 0.0, rs + 0.3, 32).translate((RHO, 0.0, STUD_Z0 - ZA - rs))
    return m


PH_E = 0.0                       # 통 0° 일 때 E 부품 각(이 위상)


def wheel_asm(eps):
    """eps = E 각(앞에서 보아 반시계 +, 스터드 방향각)"""
    return rot_z(to_front(wheel_local()), eps, XE, YE)


def stud_asm(eps):
    a = eps * DEG
    return cyl_z(XE + RHO * math.cos(a), YE + RHO * math.sin(a), STUD_Z0, STUD_Z0 + STUD_LEN, STUD_R, 32)


def wheel_print():
    """뽑는 자세: 앞면이 바닥, 이와 뒤 통이 위"""
    m = wheel_local().mirror((0, 0, 1))
    return m.translate((0, 0, -m.bounding_box()[2]))


# ═════════════════ 부품: 포크(P 꼬치에서 돎: 끝은 클러치 홈, 앞으로 핀 → 추 레버 원호 홈) ═════════════════
def fork_plan():
    arm = Polygon([(-5.0, 0.0), (5.0, 0.0), (TIP_R, R_F), (-TIP_R, R_F)])
    low = circ(FD_R, 128).intersection(box(-FD_R - 1, -FD_R - 1, FD_R + 1, 0.5))
    return unary_union([circ(FK_HUB_R + 2.0, 64), arm, circ(TIP_R, 64, 0.0, R_F), low]).difference(K.turn_hole())


@lru_cache(None)
def fork_local():
    """로컬(원점 = P, 곧게 선 포크의 끝이 +y). z 는 조립 값 그대로"""
    m = K.prism(fork_plan(), FK_Z0, FK_Z1)
    m = m + cyl_z(0.0, R_S, FK_Z1 - 0.01, SP_BOSS[1], SP_BOSS[0], 64)
    return m + cyl_z(0.0, R_S, SP_BOSS[1] - 0.01, F_Z1 - 0.3, SP_R, 48)


def fork_asm(chi):
    """chi = 포크 기울기(오른쪽으로 +)"""
    return fork_local().rotate((0, 0, -chi)).translate((XP, YP, 0.0))


def fork_print():
    return fork_local().translate((0, 0, -FK_Z0))


# ═════════════════ 부품: 추 레버 F(동전 주머니) + 뚜껑 ═════════════════
PHI_REST = 47.0                  # 추 레버가 쉬는 기울기(도): 원호 홈 끝이 포크 핀을 당겨 클러치가 끝까지 물린 자리


def ear_pts():
    return [(s * EAR_DIST * math.sin(EAR_ANG * DEG), L_W + EAR_DIST * math.cos(EAR_ANG * DEG)) for s in (-1, 1)]


def block_plan():
    return unary_union([circ(BLOCK_R, 128, 0.0, L_W)] + [circ(EAR_R, 48, x, y) for x, y in ear_pts()])


def slot_plan():
    arc = LineString([pol(R_S, 90 + t) for t in np.linspace(-SLOT_A, SLOT_A, 61)])
    return arc.buffer(SLOT_W, 32)


def lever_plan():
    disc = circ(A_F + QB_R, 128)
    web = Polygon([(-10.8, 0.0), (10.8, 0.0), (10.8, L_W), (-10.8, L_W)])
    return unary_union([disc, web, block_plan()]).difference(slot_plan())


@lru_cache(None)
def lever_local():
    """로컬(원점 = P, 곧게 선 레버의 주머니가 +y). z 는 조립 값"""
    m = K.prism(lever_plan(), F_Z0, F_Z1)
    m = m + K.prism(circ(F_HUB_R, 64), F_Z1 - 0.5, F_HUB_Z1)
    m = m + K.prism(circ(QB_R, 64, 0.0, -A_F), F_Z1 - 0.5, QB_Z1)
    m = m + K.prism(block_plan(), F_Z1 - 0.5, F_TOP)
    m = m - cyl_z(0.0, L_W, F_Z1, F_TOP + 1.0, POCKET_R, 128)
    m = m - K.prism(K.turn_hole(), F_Z0 - 1, F_HUB_Z1 + 1)
    m = m - cyl_z(0.0, -A_F, F_Z0 - 1, QB_Z1 + 1, RPIN_HOLE, 48)
    for x, y in ear_pts():
        m = m - K.prism(K.fit_hole(x, y), F_Z0 - 1, F_TOP + 1)
    return m


@lru_cache(None)
def lid_local():
    shape = block_plan()
    for x, y in ear_pts():
        shape = shape.difference(K.fit_hole(x, y))
    return K.prism(shape, F_TOP, F_TOP + LID_T)


def peg_local(i):
    x, y = ear_pts()[i]
    return cyl_z(x, y, F_TOP + LID_T - PEG_LEN, F_TOP + LID_T, STUD_R, 32)


def coins_local():
    return cyl_z(0.0, L_W, F_Z1, F_Z1 + N_COIN * COIN_T, COIN_D / 2, 96)


def at_lever(m, phi):
    return m.rotate((0, 0, -phi)).translate((XP, YP, 0.0))


def lever_print():
    return lever_local().translate((0, 0, -F_Z0))


def lid_print():
    return lid_local().translate((0, 0, -F_TOP))


# ═════════════════ 부품: 꺾쇠 G ═════════════════
@lru_cache(None)
def crank_g_local():
    """로컬(원점 = G 축, 위 팔이 +x). 아래 팔은 KAPPA 방향"""
    lo = pol(C_G, KAPPA)
    thick = unary_union([circ(G_R + 1.0, 64), LineString([(0, 0), lo]).buffer(G_LO_R, 48),
                         LineString([(0, 0), (G_THICK_L, 0)]).buffer(ARM_HW, 48)])
    m = K.prism(thick, G_THICK_Z0, G_Z1)
    m = m + K.prism(LineString([(0, 0), (ARM_L, 0)]).buffer(ARM_HW, 48), G_ARM_Z0, G_Z1)
    m = m + K.prism(circ(G_R, 64), G_Z0, G_THICK_Z0 + 0.01)
    m = m - K.prism(K.turn_hole(), G_Z0 - 1, G_Z1 + 1)
    return m - cyl_z(lo[0], lo[1], G_THICK_Z0 - 1, RPIN_Z1 + 0.5, RPIN_HOLE, 48)


def crank_g_asm(psi):
    """psi = 위 팔 방향각(앞에서 보아 반시계)"""
    return crank_g_local().rotate((0, 0, psi)).translate((XG, YG, 0.0))


def crank_g_print():
    return crank_g_local().mirror((0, 0, 1)).translate((0, 0, G_Z1))


# ═════════════════ 부품: 연결 막대(양 끝 핀 한 몸) ═════════════════
@lru_cache(None)
def rod_local():
    """로컬: 한 끝(추 레버 쪽) 원점, 다른 끝(G 쪽) (LR, 0)"""
    m = K.prism(LineString([(0, 0), (LR, 0)]).buffer(ROD_W / 2, 48), ROD_Z0, ROD_Z1)
    m = m + cyl_z(0.0, 0.0, ROD_Z1 - 0.01, ROD_BOSS[1], ROD_BOSS[0], 64)
    for x in (0.0, LR):
        m = m + cyl_z(x, 0.0, ROD_Z1 - 0.01, RPIN_Z1, RPIN_R, 48)
    return m


def rod_asm(q, r):
    a = math.degrees(math.atan2(r[1] - q[1], r[0] - q[0]))
    return rod_local().rotate((0, 0, a)).translate((q[0], q[1], 0.0))


def rod_print():
    return rod_local().translate((0, 0, -ROD_Z0))


# ═════════════════ 부품: 받침(판 + 기둥 셋 + 위 팔 + 돋을들, 한 몸) ═════════════════
PL_Z1 = ZA + 7.0                 # 왼쪽 기둥 앞면
RP_Z1 = ZA + 5.2                 # 오른쪽 기둥 앞면(E 이 안쪽 끝 41.0 아래)
CP_Y0, CP_Y1, CP_Z1 = 75.0, 106.0, ZA + 14.0
BAR_Y0, BAR_Y1 = Y0 - 9.0, Y0 + 9.0
VB_X0, VB_X1 = XD - 7.0, XD + 7.0
PL_T = 6.0
HOLE_FIXD = "D8"                 # 받침 고정(돋을)
HOLE_FIXR = "K8"                 # 받침 고정(오른쪽 기둥)
FIXD_Z1 = 15.0
SK_FIXA, SK_FIXR, SK_FIXD = 30, 25, 20


def slot_shape():
    r = BORE_D / 2
    return unary_union([Point(0.0, ZA).buffer(r, 64), box(-r, ZA, r, ARM_Z1 + 1.0)])


@lru_cache(None)
def bracket_asm():
    m = bx(PL0, RP1, BAR_Y0, BAR_Y1, 0.0, PL_T)                                    # 가로 판
    m = m + bx(VB_X0, VB_X1, YP - 6.0, ARM_Y1, 0.0, PL_T)                         # 세로 판
    m = m + bx(XG - 5.0, XG + 5.0, YG, BAR_Y0 + 0.5, 0.0, PL_T)                    # G 쪽 판
    m = m + bx(PL0, PL1, BAR_Y0, BAR_Y1, 0.0, PL_Z1)                               # 왼쪽 기둥
    m = m + bx(RP0, RP1, BAR_Y0, BAR_Y1, 0.0, RP_Z1)                               # 오른쪽 기둥
    m = m + tf(K.prism(circ(RP_BOSS[1], 64, Y0, ZA), RP_BOSS[0], RP0 + 0.01), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    k_ = CP_SLOT * math.sqrt(0.5)
    tear = Polygon([(Y0 - k_, ZA + k_), (Y0, ZA + CP_SLOT * math.sqrt(2)), (Y0 + k_, ZA + k_)])   # 뽑을 때 위가 뾰족(서포트 없음)
    # 아래로 트인 홈: 뽑을 때(뒤판 면이 바닥) 홈 천장이 허공에 뜨지 않게 트인 쪽으로 45° 올라가요
    open_ = Polygon([(Y0, ZA - CP_SLOT), (CP_Y0 - 1, ZA - CP_SLOT), (CP_Y0 - 1, ZA + CP_SLOT + (Y0 - CP_Y0 + 1)), (Y0, ZA + CP_SLOT)])
    cp = box(CP_Y0, 0.0, CP_Y1, CP_Z1).difference(unary_union([Point(Y0, ZA).buffer(CP_SLOT, 64), tear, open_]))
    m = m + tf(K.prism(cp, CP0, CP1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])   # C 받침판(아래가 트인 홈)
    m = m + bx(VB_X0, VB_X1, ARM_Y0, ARM_Y1, 0.0, ARM_Z1)                          # 위 팔
    m = m + cyl_z(XP, YP, 0.0, PB_Z1, 6.0, 64)                                     # P 돋을
    m = m + cyl_z(XG, YG, 0.0, G_BOSS_Z1, 5.5, 64)                                 # G 돋을
    fx, fy = K.hole(HOLE_FIXD)
    m = m + cyl_z(fx, fy, 0.0, FIXD_Z1, 5.5, 64)
    rx, ry = K.hole(HOLE_FIXR)                                                     # 오른쪽 기둥 고정 구멍 둘레 돋을(기둥이 얇아서)
    m = m + K.prism(circ(4.9, 64, rx, ry).intersection(box(rx - 6, ry - 6, RP1 + 0.75, ry + 6)), 0.0, SK_FIXR - K.BOARD_T + 2.5)
    ax = K.prism(teardrop_flat(Y0, ZA, K.FIT_D / 2), PL0 - 1, RP1 + 1)            # (y, z, x) 가로 꼬치 구멍
    m = m - tf(ax, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    slot = K.prism(slot_shape(), -ARM_Y1 - 1.0, -ARM_Y0 + 1.0)
    m = m - tf(slot, [[1, 0, 0, XD], [0, 0, -1, 0], [0, 1, 0, 0]])
    pin = K.prism(teardrop_flat(ARM_YC, PIN_Z, K.FIT_D / 2), VB_X0 - 1.0, VB_X1 + 1.0)
    m = m - tf(pin, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    m = m - cyl_z(XP, YP, -1.0, PB_Z1 + 1.0, K.FIT_D / 2)
    m = m - cyl_z(XG, YG, -1.0, G_BOSS_Z1 + 1.0, K.FIT_D / 2)
    for nm, dep in ((HOLE_FIX, SK_FIXA), (HOLE_FIXR, SK_FIXR), (HOLE_FIXD, SK_FIXD)):
        hx, hy = K.hole(nm)
        m = m - cyl_z(hx, hy, -1.0, dep - K.BOARD_T + 0.5, K.FIT_D / 2)
    return m


HOLE_FIX = "E11"                 # 받침 위 팔 고정


def bracket_print():
    return bracket_asm().translate((0.0, -(YP + ARM_Y1) / 2, 0.0))


# ═════════════════ 꼬치·고리·무대 ═════════════════
def ring_z(x, y, z0, t=2.0):
    return cyl_z(x, y, z0, z0 + t, K.RING_OD / 2, 64) - cyl_z(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2, 48)


def skewer_axis():
    return ax_x(mf.Manifold.cylinder(float(SK_AX), STUD_R, STUD_R, 32), PL0)


def skewer_z(nm, length, z0=-K.BOARD_T):
    hx, hy = K.hole(nm)
    return cyl_z(hx, hy, z0, z0 + length, STUD_R, 32)


def pin_skewer():
    return tf(mf.Manifold.cylinder(float(PIN_LEN), STUD_R, STUD_R, 32),
              [[0, 0, 1, XD - PIN_LEN / 2], [1, 0, 0, ARM_YC], [0, 1, 0, PIN_Z]])


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for nm in (HOLE_FIX, HOLE_FIXR, HOLE_FIXD, HOLE_P, HOLE_G, HOLE_E):
        hx, hy = K.hole(nm)
        board = board - cyl_z(hx, hy, -7, 1, K.FIT_D / 2)
    d = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 66), bracket=bracket_asm(),
             skAx=skewer_axis(), skFixA=skewer_z(HOLE_FIX, SK_FIXA), skFixR=skewer_z(HOLE_FIXR, SK_FIXR),
             skFixD=skewer_z(HOLE_FIXD, SK_FIXD), skP=skewer_z(HOLE_P, SK_P), skG=skewer_z(HOLE_G, SK_G),
             skE=skewer_z(HOLE_E, SK_E), pin=pin_skewer(),
             ringP=ring_z(XP, YP, RING_P[0]), ringP2=ring_z(XP, YP, RING_P2[0]), ringG=ring_z(XG, YG, RING_G[0]), ringE=ring_z(XE, YE, RING_E[0]))
    return d


# ═════════════════ 움직임(연결 막대·꺾쇠) ═════════════════
def lower_angle(phi):
    """F 각 → G 아래 팔 방향(도). 연결 막대 길이 LR 을 지키는 두 해 가운데 LAM0 쪽"""
    q = _q_of(phi)
    dx, dy = q[0] - XG, q[1] - YG
    d = math.hypot(dx, dy)
    a = math.atan2(dy, dx)
    b = math.acos(max(-1.0, min(1.0, (C_G * C_G + d * d - LR * LR) / (2 * C_G * d))))
    c1, c2 = math.degrees(a + b), math.degrees(a - b)
    return c1 if abs(((c1 - LAM0) + 180) % 360 - 180) < abs(((c2 - LAM0) + 180) % 360 - 180) else c2


def psi_of(phi):
    return lower_angle(phi) - KAPPA


def r_of(psi):
    a = (psi + KAPPA) * DEG
    return (XG + C_G * math.cos(a), YG + C_G * math.sin(a))


def chi_of_c(c, side):
    """클러치 자리 c 일 때 포크 기울기: side = −1 이면 포크 끝이 홈 왼벽에, +1 이면 오른쪽(비탈 시작점)에 닿음"""
    rc = Y0 - (YP + R_F)
    h = GL + TIP_R if side < 0 else rc - RG + GL + GW - TIP_R * math.sqrt(2.0)
    return math.degrees(math.asin((XD + c + h - XP) / R_F))


SLOT_D = math.degrees((SLOT_W - SP_R) / R_S)     # 핀이 홈 끝 반원 속에서 더 가는 각
CHI_B = chi_of_c(-TRAVEL, -1)    # B 에 끝까지 물렸을 때 포크 각(음수)
SLOT_A = PHI_REST + CHI_B - SLOT_D               # 원호 홈 반각(홈 가운데 선 기준)


def movers(st):
    """st: theta(구동), sig(통), c(클러치), eps(E), phi(추 레버), chi(포크), bB·bC(B·C 각 덧붙임)"""
    th, sg, phi = st["theta"], st["sig"], st["phi"]
    psi = psi_of(phi)
    q, r = _q_of(phi), r_of(psi)
    return dict(rotor=rotor_asm(th), knob=knob_skewer(th), bevelB=bevel_B(th, st.get("bB", 0.0)), bevelC=bevel_C(th, st.get("bC", 0.0)),
                tube=tube_asm(sg), clutch=clutch_asm(st["c"], sg), wheel=wheel_asm(st["eps"]), stud=stud_asm(st["eps"]),
                crankG=crank_g_asm(psi), rod=rod_asm(q, r), fork=fork_asm(st["chi"]),
                lever=at_lever(lever_local(), phi), lid=at_lever(lid_local(), phi),
                peg0=at_lever(peg_local(0), phi), peg1=at_lever(peg_local(1), phi), coins=at_lever(coins_local(), phi))


# ═════════════════ 무게·무게중심(실제 입체에서 잼) ═════════════════
PLA = 1.24                       # g/cm³
FILL = 0.60                      # 채움 20%·벽 3겹 → 꽉 찬 것의 약 60%
BAMBOO = 0.65
GRAV = 9.81
MU_LIST = (0.3, 0.5)             # 출력한 PLA·대나무 마찰 계수: 두 값 모두에서 버텨야 해요
R_TURN = K.TURN_D / 2


def _props(m, rho):
    """질량(g), 무게중심 (x, y), z 축 둘레 관성(g·mm², 무게중심 둘레)"""
    tm = K.to_mesh(m)
    mass = float(tm.volume) / 1000.0 * rho
    cen = np.asarray(tm.center_mass)
    izz = float(tm.moment_inertia[2][2]) / float(tm.volume) * mass
    return mass, float(cen[0]), float(cen[1]), izz


def _sum(items):
    M = sum(i[0] for i in items)
    cx = sum(i[0] * i[1] for i in items) / M
    cy = sum(i[0] * i[2] for i in items) / M
    I = sum(i[3] + i[0] * (i[1] ** 2 + i[2] ** 2) for i in items)    # 로컬 원점 둘레
    return dict(M=M, cx=cx, cy=cy, I=I)


@lru_cache(None)
def props():
    pf = PLA * FILL
    mc = N_COIN * COIN_G
    F = _sum([_props(lever_local(), pf), _props(lid_local(), pf), _props(peg_local(0), BAMBOO), _props(peg_local(1), BAMBOO),
              (mc, 0.0, L_W, mc * COIN_D ** 2 / 8)])
    return dict(F=F, rod=_sum([_props(rod_local(), pf)]), G=_sum([_props(crank_g_local(), pf)]),
                fork=_sum([_props(fork_local(), pf)]), clutch=_props(clutch_local(), pf)[0],
                tube=_props(tube_local(), pf)[0], wheel=_props(wheel_local(), pf)[0], side=_props(side_local(), pf)[0])


def pot(phi):
    """추 레버 + 연결 막대 + 꺾쇠의 위치 에너지(g·mm 단위의 무게 × 높이 합, 곧 N·mm 로 바꿀 때 × g/1000)"""
    p = props()
    a = phi * DEG
    yF = YP - p["F"]["cx"] * math.sin(a) + p["F"]["cy"] * math.cos(a)
    psi = psi_of(phi) * DEG
    q, r = _q_of(phi), r_of(psi_of(phi))
    yR = (q[1] + r[1]) / 2 + p["rod"]["cy"]
    yG = YG + p["G"]["cx"] * math.sin(psi) + p["G"]["cy"] * math.cos(psi)
    return p["F"]["M"] * yF + p["rod"]["M"] * yR + p["G"]["M"] * yG


def grav_torque(phi, h=0.05):
    """추 레버 둘레의 무게 돌림힘(N·mm, phi 가 커지는 쪽이 +) — 연결 막대·꺾쇠까지 넣은 위치 에너지의 기울기"""
    return -(pot(phi + h) - pot(phi - h)) / (2 * h * DEG) * GRAV / 1000.0


@lru_cache(None)
def phi_bal():
    lo, hi = -15.0, 15.0
    for _ in range(50):
        m = (lo + hi) / 2
        if grav_torque(m) < 0:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def fork_torque(chi, h=0.05):
    p = props()["fork"]
    def u(c):
        a = c * DEG
        return p["M"] * (YP - p["cx"] * math.sin(a) + p["cy"] * math.cos(a))
    return -(u(chi + h) - u(chi - h)) / (2 * h * DEG) * GRAV / 1000.0


# ═════════════════ 스터드 ↔ 꺾쇠 위 팔(평면에서 실제 모양: 원 ↔ 끝이 둥근 막대) ═════════════════
def stud_xy(eps):
    return (XE + RHO * math.cos(eps * DEG), YE + RHO * math.sin(eps * DEG))


def arm_gap(eps, psi):
    sx, sy = stud_xy(eps)
    ux, uy = math.cos(psi * DEG), math.sin(psi * DEG)
    t = max(0.0, min(ARM_L, (sx - XG) * ux + (sy - YG) * uy))
    return math.hypot(sx - XG - t * ux, sy - YG - t * uy) - (STUD_R + ARM_HW)


def phi_of_psi(psi):
    lo, hi = -70.0, 70.0              # psi_of 은 phi 가 커지면 작아져요
    for _ in range(60):
        m = (lo + hi) / 2
        if psi_of(m) > psi:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def push_psi(eps, psi, sgn):
    """스터드가 팔을 밀 때: 팔을 sgn 쪽(+1 반시계)으로 돌려 겹치지 않게 되는 가장 가까운 psi"""
    if arm_gap(eps, psi) >= 0:
        return psi
    lo, hi = psi, psi + sgn * 60.0
    for _ in range(60):
        m = (lo + hi) / 2
        if arm_gap(eps, m) < 0:
            lo = m
        else:
            hi = m
    return hi


# ═════════════════ 턱이 들어가는지(각) ═════════════════
JAW_TIP_HALF = HJ - math.degrees(C_TIP / DOG_R1)       # 턱 끝 평평한 부분 반폭(바깥 반지름에서)
ENTRY_OK = 30.0 - 2 * JAW_TIP_HALF                    # 턱 가운데가 틈 가운데에서 이만큼 안이면 비탈끼리 닿아 미끄러져 들어가요
BACKLASH = (60.0 - 4 * HJ) / 2   # 한쪽으로 노는 각 3°


def wrap60(a):
    return (a + 30.0) % 60.0 - 30.0


def beta_B(theta):
    return 1.5 * theta + PH_B


def beta_C(theta):
    return -1.5 * theta + PH_C


# ═════════════════ 한 주기 흉내(손잡이는 위에서 보아 반시계로만) ═════════════════
EOFF = 0.0                       # 통 0° 일 때 스터드 각(E 이 위상 18° 의 배수)
D_TH = 0.5


@lru_cache(None)
def simulate(n_half=4, th_step=D_TH):
    """손잡이 각 theta 를 조금씩 늘리며 통·E·스터드·꺾쇠·추 레버·포크·클러치를 차례로 정해요.
    돌아오는 값: frames(자세 목록), events(뒤집힘마다 기록)"""
    side = -1                                    # −1: B 에 물림(추 레버 왼쪽), +1: C
    theta = 0.0
    off = -BACKLASH                              # 통 각 = (물린 베벨 각) + off (60° 의 배수 + 노는 각)
    sig = beta_B(theta) + off
    phi = -PHI_REST
    psi = psi_of(phi)
    chi = CHI_B
    c = -TRAVEL
    frames, events = [], []
    pushing = False
    ev = None
    guard = 0
    while len(events) < n_half and guard < 40000:
        guard += 1
        theta += th_step
        beta = beta_B(theta) if side < 0 else beta_C(theta)
        sig = beta + off
        eps = EOFF + sig / 2
        new_psi = push_psi(eps, psi, -1 if side < 0 else +1)     # B 에 물림(통 +): 스터드가 팔을 시계(−)로 밀어요
        if new_psi != psi:
            if not pushing:
                pushing = True
                ev = dict(side=side, theta_c=theta, eps_c=eps, phi_c=phi)
            psi = new_psi
            phi = phi_of_psi(psi)
        frames.append(dict(theta=theta, sig=sig, c=c, eps=eps, phi=phi, chi=chi, psi=psi, kind="run"))
        over = (phi > PHI_GO_R) if side < 0 else (phi < PHI_GO_L)
        if pushing and over:
            # 꼭대기를 넘음 → 추가 저절로 넘어가요(손잡이는 그대로)
            ev.update(theta_f=theta, eps_f=eps, phi_f=phi, psi_f=psi)
            ph_catch = (SLOT_A + SLOT_D + CHI_B) * (-side)        # 홈 끝이 핀을 잡는 각
            target = PHI_REST * (-side)
            c_old, chi_old = c, chi

            def c_at(ph):
                if (side < 0 and ph < ph_catch) or (side > 0 and ph > ph_catch):
                    return c_old, chi_old
                ch = chi_old + (ph - ph_catch)
                cc = clutch_of_chi(ch, -side)
                cc = max(c_old, min(cc, TRAVEL)) if side < 0 else min(c_old, max(cc, -TRAVEL))
                return cc, ch

            lo, hi = ph_catch, target                    # 턱 끝이 마주 보는 턱 끝 높이에 닿는 각
            for _ in range(50):
                m = (lo + hi) / 2
                if abs(c_at(m)[0]) < G_NEUT or c_at(m)[0] * side > 0:
                    lo = m
                else:
                    hi = m
            ph_tip = lo
            new = -side
            bnew = (lambda t: beta_B(t)) if new < 0 else (lambda t: beta_C(t))
            wait = 0.0
            while abs(wrap60(sig - bnew(theta + wait))) > ENTRY_OK:
                wait += th_step
            sig_new = sig + wrap60(bnew(theta + wait) - BACKLASH * (1 if new < 0 else -1) - sig)
            ev.update(snap=sig_new - sig, wait=wait, ph_tip=ph_tip, ph_catch=ph_catch)
            th0 = theta
            for ph in np.linspace(phi, ph_tip, 31)[1:]:
                cc, ch = c_at(ph)
                frames.append(dict(theta=theta, sig=sig, c=cc, eps=eps, phi=float(ph), chi=ch, psi=psi_of(ph), kind="fall"))
            if wait > 0:                                 # 턱 끝 평평한 부분끼리 마주침: 손잡이를 더 돌려 틈이 오면 들어가요
                cc, ch = c_at(ph_tip)
                for t in np.arange(th_step, wait + 1e-9, th_step):
                    frames.append(dict(theta=th0 + t, sig=sig, c=cc, eps=eps, phi=ph_tip, chi=ch, psi=psi_of(ph_tip), kind="wait"))
                theta = th0 + wait
            for ph in np.linspace(ph_tip, target, 21)[1:]:
                cc, ch = c_at(ph)
                frames.append(dict(theta=theta, sig=sig_new, c=cc, eps=EOFF + sig_new / 2, phi=float(ph), chi=ch, psi=psi_of(ph), kind="fall"))
            side = new
            phi, chi, c = target, chi_of_c(TRAVEL * side, side), TRAVEL * side
            psi = psi_of(phi)
            sig = sig_new
            off = sig - bnew(theta)
            eps = EOFF + sig / 2
            ev.update(theta_end=theta, c_end=frames[-1]["c"], chi_end=frames[-1]["chi"])
            frames.append(dict(theta=theta, sig=sig, c=c, eps=eps, phi=phi, chi=chi, psi=psi, kind="land"))
            events.append(ev)
            pushing = False
    return frames, events


def clutch_of_chi(chi, side):
    """포크 각 → 클러치 자리(포크 끝이 side 쪽 벽을 밀 때)"""
    rc = Y0 - (YP + R_F)
    h = GL + TIP_R if side < 0 else rc - RG + GL + GW - TIP_R * math.sqrt(2.0)
    return XP + R_F * math.sin(chi * DEG) - XD - h


# ═════════════════ 겹침 ═════════════════
SKIP_PAIRS = {("board", "base"), ("knob", "rotor"), ("stud", "wheel"), ("peg0", "lever"), ("peg1", "lever"), ("peg0", "lid"), ("peg1", "lid"),
              ("coins", "lever"), ("skFixA", "bracket"), ("skFixR", "bracket"), ("skFixD", "bracket"), ("skP", "bracket"), ("skG", "bracket"),
              ("skAx", "bracket"), ("pin", "bracket"), ("ringP", "skP"), ("ringP2", "skP"), ("ringG", "skG"), ("ringE", "skE"),
              ("board", "skFixA"), ("board", "skFixR"), ("board", "skFixD"), ("board", "skP"), ("board", "skG"), ("board", "skE")}


def _skip(a, b):
    return (a, b) in SKIP_PAIRS or (b, a) in SKIP_PAIRS


def worst_overlap(pcs, names=None):
    """모든 부품 쌍의 겹침 부피(mm³) 가운데 가장 큰 것: (부피, 이름 쌍)"""
    best = (0.0, "")
    keys = list(pcs)
    for i, a in enumerate(keys):
        for b in keys[i + 1:]:
            if _skip(a, b) or (names and a not in names and b not in names):
                continue
            o = ovl(pcs[a], pcs[b])
            if o > best[0]:
                best = (o, f"{a}·{b}")
    return best


# ═════════════════ 힘 ═════════════════
R_JAW = (DOG_R0 + DOG_R1) / 2    # 턱 가운데 반지름
KEY_ARM = math.sqrt(TUBE_R ** 2 - KEY_F ** 2)   # 통 모서리(납작 면과 둥근 면이 만나는 곳)가 클러치 납작 면에 닿는 자리의 지렛대 길이: 두 곳이 짝힘으로 돌림힘을 받쳐요
KEY_BITE = TUBE_R - KEY_F        # 통 모서리가 클러치 납작 면에 물리는 깊이


def dpsi_dphi(phi, h=0.05):
    return (psi_of(phi + h) - psi_of(phi - h)) / (2 * h)


def t_load(mu):
    """통이 헐겁게 돌 때(스터드가 안 닿음)의 버팀 돌림힘(N·mm): 통이 꼬치 위에서, E 가 꼬치 위에서 미끄러지는 마찰(E 는 통의 반 빠르기) × 2(기어 맞물림 손실 몫).
    B·C 는 통 위에서 서로 반대로 돌아 통을 끄는 마찰이 서로 지워져요"""
    p = props()
    return 2.0 * mu * GRAV / 1000.0 * (p["tube"] * R_TURN + p["wheel"] * R_TURN * 0.5)


@lru_cache(None)
def lever_tilt():
    """추 레버 묶음(레버·뚜껑·못·동전)의 무게중심이 통 가운데보다 앞에 있어 꼬치 위에서 기울이려는 힘(N):
    통 두 끝이 꼬치를 반대로 누르는 짝힘 = 무게 × 앞으로 떨어진 거리 / 통 길이. (무게, 앞뒤 무게중심, 통 가운데, 짝힘)"""
    pf = PLA * FILL
    items = []
    for m, rho in ((lever_local(), pf), (lid_local(), pf), (peg_local(0), BAMBOO), (peg_local(1), BAMBOO)):
        tm = K.to_mesh(m)
        items.append((float(tm.volume) / 1000.0 * rho, float(tm.center_mass[2])))
    items.append((N_COIN * COIN_G, F_Z1 + N_COIN * COIN_T / 2))
    M = sum(a for a, _ in items)
    cz = sum(a * b for a, b in items) / M
    zh = (F_Z0 + F_HUB_Z1) / 2
    couple = M * GRAV / 1000.0 * abs(cz - zh) / (F_HUB_Z1 - F_Z0)
    return M, cz, zh, couple


def t_fric_F(mu, phi=0.0):
    """추 레버 쪽에서 본 축 마찰 돌림힘(N·mm): 추 레버(P, 무게 + 앞으로 쏠린 무게가 통 두 끝을 누르는 짝힘), 꺾쇠(G, 지레비로 옮김), 연결 막대 두 핀"""
    p = props()
    g = GRAV / 1000.0
    tf_ = mu * (g * (p["F"]["M"] + p["rod"]["M"] / 2) + 2 * lever_tilt()[3]) * R_TURN
    tg = mu * g * (p["G"]["M"] + p["rod"]["M"] / 2) * R_TURN * abs(dpsi_dphi(phi))
    tr = mu * g * p["rod"]["M"] * RPIN_R * 2
    return tf_ + tg + tr


def phi_go(mu, sgn=1):
    """꼭대기를 넘은 추가 축 마찰을 이기고 혼자 넘어가기 시작하는 각(sgn = +1 오른쪽, −1 왼쪽으로 넘어갈 때)"""
    ph = phi_bal()
    while sgn * grav_torque(ph) < t_fric_F(mu, ph) and abs(ph) < 30:
        ph += 0.05 * sgn
    return ph


def clutch_resist(mu, entering):
    """클러치를 미는 데 드는 가로 힘(N): 통 납작 면 위 미끄럼(클러치 무게 + 돌림힘 받침) + 턱이 들어갈 때 45° 비탈로 통을 돌리는 힘"""
    p = props()
    tl = t_load(mu)
    f = mu * (p["clutch"] * GRAV / 1000.0 + tl / KEY_ARM)
    if entering:
        f += tl / R_JAW * (1 + mu) / (1 - mu)
    else:
        f += mu * tl / R_JAW
    return f


def shift_margin(mu):
    """포크가 걸린 뒤(홈 끝 → 끝까지 물림) 추가 클러치를 미는 돌림힘의 여유: (가진 돌림힘) / (드는 돌림힘) 가장 작은 값과 그 각"""
    ph_c = SLOT_A + SLOT_D + CHI_B
    p = props()
    worst = (1e9, 0.0)
    for ph in np.linspace(ph_c, PHI_REST, 60):
        chi = CHI_B + (ph - ph_c)
        cc = clutch_of_chi(chi, 1)
        entering = cc > G_NEUT - 0.01
        have = grav_torque(ph) + fork_torque(chi)
        need = (t_fric_F(mu, ph) + mu * GRAV / 1000.0 * p["fork"]["M"] * R_TURN
                + clutch_resist(mu, entering) * R_F * math.cos(chi * DEG))
        if have / need < worst[0]:
            worst = (have / need, ph)
    return worst


def fall_energy(mu):
    """넘어가기 시작(phi_go)에서 끝(쉬는 자리)까지 운동 에너지가 0 아래로 안 떨어지는지: 가장 작은 운동 에너지(N·mm)"""
    ph_c = SLOT_A + SLOT_D + CHI_B
    p = props()
    ke, kmin = 0.0, 1e9
    phs = np.linspace(phi_go(mu), PHI_REST, 200)
    for a, b in zip(phs, phs[1:]):
        ph = (a + b) / 2
        t = grav_torque(ph) - t_fric_F(mu, ph)
        if ph >= ph_c:
            chi = CHI_B + (ph - ph_c)
            cc = clutch_of_chi(chi, 1)
            t += fork_torque(chi) - mu * GRAV / 1000.0 * p["fork"]["M"] * R_TURN - clutch_resist(mu, cc > G_NEUT - 0.01) * R_F * math.cos(chi * DEG)
        ke += t * (b - a) * DEG
        kmin = min(kmin, ke)
    return kmin, ke


SHIFT_OK = 1.5                   # 포크가 걸린 뒤 가진 돌림힘 / 드는 돌림힘이 이만큼 넘어야 해요(마찰 0.3·0.5 둘 다)
PUSH_PAST = 1.0                  # 스터드가 추 레버를 「혼자 넘어가기 시작하는 각」보다 이만큼 더 밀어 줌(흉내에서)
PHI_GO_R = phi_go(max(MU_LIST), 1) + PUSH_PAST
PHI_GO_L = phi_go(max(MU_LIST), -1) - PUSH_PAST


def lift_force(frames, eta=0.5):
    """추를 들어 올릴 때 손잡이 꼬치 끝에 드는 힘(N): 스터드가 팔을 미는 힘 → E → 통 → 구동 베벨. 마찰 몫으로 효율 eta"""
    best = 0.0
    for f in frames:
        if f["kind"] != "run" or abs(f["phi"]) > PHI_REST - 0.01:
            continue
        sx, sy = stud_xy(f["eps"])
        if arm_gap(f["eps"], f["psi"]) > 0.05:
            continue
        tF = abs(grav_torque(f["phi"]))
        tG = tF / max(abs(dpsi_dphi(f["phi"])), 1e-6)
        ux, uy = math.cos(f["psi"] * DEG), math.sin(f["psi"] * DEG)
        t = max(0.0, min(ARM_L, (sx - XG) * ux + (sy - YG) * uy))
        cx, cy = XG + t * ux, YG + t * uy
        nx, ny = sx - cx, sy - cy
        nn = math.hypot(nx, ny)
        nx, ny = nx / nn, ny / nn
        lev_g = abs((cx - XG) * ny - (cy - YG) * nx)
        fs = tG / lev_g
        lev_e = abs((sx - XE) * ny - (sy - YE) * nx)
        t_drive = fs * lev_e / 2.0 * 1.5 / eta
        best = max(best, t_drive / KNOB_R)
    return best


def e_swing():
    """뒤집힘과 뒤집힘 사이에 큰 바퀴가 도는 각(도)"""
    fr, ev = simulate()
    lands = [f for f in fr if f["kind"] == "land"]
    return max(abs(e["eps_f"] - l["eps"]) for e, l in zip(ev[1:], lands))


# ═════════════════ 목록 ═════════════════
NM = dict(board="뒤판", base="바닥판", bracket="받침", rotor="구동 베벨(도는 몸)", knob="손잡이 꼬치", bevelB="왼쪽 베벨", bevelC="오른쪽 베벨",
          tube="가로축 통", clutch="클러치", wheel="큰 바퀴", stud="스터드 꼬치", crankG="꺾쇠", rod="연결 막대", fork="포크",
          lever="추 레버", lid="뚜껑", peg0="뚜껑 못", peg1="뚜껑 못", coins="동전", skAx="가로 꼬치", skFixA="위 팔 고정 꼬치",
          skFixR="오른쪽 기둥 고정 꼬치", skFixD="받침 고정 꼬치", skP="흔들 축 꼬치", skG="꺾쇠 꼬치", skE="바퀴 꼬치", pin="위 팔 가로 꼬치",
          ringP="앞 고리", ringP2="추 레버 뒤 고리", ringG="꺾쇠 고리", ringE="바퀴 고리")

PARTS = [
    dict(file="087-bracket.stl", label="받침(판 + 기둥 셋 + 위 팔 + 돋을들, 한 몸)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥·팔이 위로 서게 뽑아요(가로 구멍은 위가 좁아지는 모양이라 서포트 없음)"),
    dict(file="087-rotor.stl", label="구동 베벨 + 굴대 + 손잡이(한 몸, 「도는 몸」)", count=1, make=rotor_print,
         pose="손잡이 윗면을 바닥에 놓고 굴대가 위로, 기어 이가 맨 위를 보게 뽑아요. 기어의 평평한 뒷면이 공중에 떠서 서포트를 켜서 뽑아요. 이 뒷면은 받침 위 팔 아랫면에 스치니 서포트 자국을 사포로 매끈하게 다듬어요"),
    dict(file="087-bevel-side.stl", label="옆 베벨(이 18개 + 턱 6개, 왼쪽·오른쪽 같은 부품)", count=2, make=side_print,
         pose="평평한 뒷면을 바닥에 놓고 베벨 이와 턱이 위를 보게 뽑아요(서포트 없음)"),
    dict(file="087-tube.stl", label="가로축 통 + 피니언(한 몸)", count=1, make=tube_print,
         pose="통 왼끝을 바닥에 세우고 피니언이 맨 위에 오게 뽑아요. 피니언 뒤쪽 비탈 아래만 공중이라 서포트를 켜서 뽑아요. 가늘고 길어서 브림을 둘러요"),
    dict(file="087-clutch.stl", label="클러치(몸 + 홈 + 양 끝 턱, 한 몸)", count=1, make=clutch_print,
         pose="축을 세워 홈의 곧은 벽 쪽 턱 끝을 바닥에 놓고 뽑아요. 홈 천장은 45° 비탈, 턱 사이 천장은 짧은 다리로 건너요(서포트 없음)"),
    dict(file="087-wheel.stl", label="큰 바퀴(베벨 이 20개 + 뒤 통 + 앞면 스터드 구멍)", count=1, make=wheel_print,
         pose="평평한 앞면을 바닥에 놓고 이와 뒤 통이 위를 보게 뽑아요(서포트 없음)"),
    dict(file="087-crank.stl", label="꺾쇠(통 + 위 팔 + 아래 팔, 한 몸)", count=1, make=crank_g_print,
         pose="위 팔 앞면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="087-rod.stl", label="연결 막대(양 끝 핀 한 몸)", count=1, make=rod_print,
         pose="납작하게 눕혀 두 핀이 위를 보게 뽑아요(서포트 없음)"),
    dict(file="087-fork.stl", label="포크(끝 핀 + 앞으로 핀, 한 몸)", count=1, make=fork_print,
         pose="뒤 넓은 면을 바닥에 놓고 앞으로 핀이 위를 보게 뽑아요(서포트 없음)"),
    dict(file="087-lever.stl", label="추 레버(동전 주머니 + 원호 홈, 한 몸)", count=1, make=lever_print,
         pose="뒤 넓은 면을 바닥에 놓고 주머니가 위로 열리게 뽑아요(서포트 없음)"),
    dict(file="087-lid.stl", label="동전 주머니 뚜껑", count=1, make=lid_print, pose="납작하게 눕혀 뽑아요"),
]
PNAME = {p["file"]: p["label"].split("(")[0] for p in PARTS}
SKEWERS = [
    dict(len=SK_FIXA, count=1, use="받침 위 팔 고정(뒤판 뒤에서 팔 속까지)", at=[HOLE_FIX]),
    dict(len=SK_FIXR, count=1, use="받침 오른쪽 기둥 고정", at=[HOLE_FIXR]),
    dict(len=SK_FIXD, count=1, use="받침 왼쪽 돋을 고정", at=[HOLE_FIXD]),
    dict(len=SK_P, count=1, use="흔들 축(받침 돋을, 포크, 추 레버를 꿰어요, 고리 둘)", at=[HOLE_P]),
    dict(len=SK_G, count=1, use="꺾쇠 축(받침 돋을 + 꺾쇠, 앞에 고리)", at=[HOLE_G]),
    dict(len=SK_E, count=1, use="큰 바퀴 축(끝에 고리, 바퀴 앞면 고리 자리 속)", at=[HOLE_E]),
    dict(len=SK_AX, count=1, use="가로 꼬치(왼쪽 기둥, 가로축 통, 오른쪽 기둥을 차례로 꿰어요)", at=[]),
    dict(len=PIN_LEN, count=1, use="위 팔 홈 앞을 막는 가로 꼬치", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이(손잡이 끝 구멍에 위에서 꽂음)", at=[]),
    dict(len=STUD_LEN, count=1, use="스터드(큰 바퀴 앞면 구멍에 꽂아 꺾쇠를 밀어요)", at=[]),
    dict(len=PEG_LEN, count=2, use="뚜껑 못(뚜껑과 주머니 귀를 꿰어 눌러 박아요)", at=[]),
]
RINGS = {2: 4, 4: 0}


def _cut_list():
    n = {}
    for sk in SKEWERS:
        n[sk["len"]] = n.get(sk["len"], 0) + sk["count"]
    return ", ".join(f"{k} mm {v}개" for k, v in sorted(n.items(), reverse=True))


CUT_LIST = _cut_list()
BUY = [("100원 동전(지름 24 mm, 무게 5.42 g)", f"{N_COIN}개")]

GUIDE = dict(
    principle="베벨 기어는 원뿔 모양 톱니바퀴라 축이 직각으로 꺾여도 힘을 전해요. 손잡이로 위의 구동 베벨을 한쪽으로만 돌리면, 그 왼쪽과 오른쪽에 물린 두 옆 베벨이 가로축 통 위에서 서로 반대로 돌아요. "
              "두 옆 베벨은 통에 헐겁게 끼워져 있고, 가운데의 클러치(힘을 이었다 끊는 장치)가 통의 깎은 면을 따라 미끄러지다 한쪽 베벨의 턱(솟은 조각)에 물리면 그쪽 방향으로 통이 돌아요. "
              "통 오른쪽 끝의 작은 베벨(피니언)이 큰 바퀴를 반 빠르기로 돌리고, 큰 바퀴 앞면의 꼬치(스터드)가 거의 한 바퀴를 돌아와 꺾쇠(ㄱ자로 꺾인 지렛대)를 밀어요. "
              "꺾쇠는 연결 막대로 추 레버(100원 동전 주머니)를 일으켜 세우는데, 추가 꼭대기를 넘는 순간 저 혼자 반대쪽으로 넘어가요. "
              "포크는 끝이 클러치 둘레 홈에 들어가 클러치를 옆으로 미는 막대예요. 추 레버의 둥글게 휜 홈(원호 홈)은 추가 넘어가는 앞쪽 절반 동안 포크 핀을 걸리지 않고 그냥 지나치다가(헛돎), 끝에 닿으면 포크를 당겨 클러치를 반대쪽 베벨로 옮겨요. "
              f"그래서 손잡이는 늘 같은 쪽으로 돌리는데, 큰 바퀴(와 앞면의 스터드)는 한쪽으로 약 {e_swing():.0f}° 돌았다가 저절로 거꾸로 같은 만큼 되돌아오기를 되풀이해요.",
    steps=[
        f"꼬치를 잘라요. {CUT_LIST}. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고 {HOLE_FIX}·{HOLE_FIXR}·{HOLE_FIXD}·{HOLE_P}·{HOLE_G} 구멍을 맞춰요. 고정 꼬치({SK_FIXA}·{SK_FIXR}·{SK_FIXD} mm)를 뒤에서 밀어 받침 속까지 넣고, "
        f"{SK_P} mm 꼬치를 {HOLE_P}(흔들 축)로, {SK_E} mm 꼬치를 {HOLE_E}(큰 바퀴 축)로 뒤판 뒷면과 같아지게 밀어 넣어요. {HOLE_G} 꼬치는 가로축을 단 뒤에 넣어요(피니언이 지나갈 자리).",
        "도는 몸(구동 베벨·굴대·손잡이 한 몸)을 기어는 위 팔 아래, 손잡이는 위 팔 위로 오게 들고 앞에서 밀어, 굴대(구동 베벨 가운데에서 위로 뻗은 축 모양 막대)를 위 팔의 홈 끝까지 넣어요. "
        f"{PIN_LEN} mm 꼬치를 위 팔 옆 가로 구멍에 밀어 홈 앞을 막고, {KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 꽂아요.",
        "가로축 통의 왼끝으로 옆 베벨 하나(턱이 왼쪽, 곧 클러치 쪽을 보게 해요. 이 베벨이 통 오른쪽에 앉는 오른쪽 베벨이에요), 클러치(홈의 곧은 벽이 왼쪽), 다른 옆 베벨(턱이 오른쪽을 보게 해요. 이 베벨이 통 왼쪽에 앉는 왼쪽 베벨이에요)을 차례로 끼워요. "
        "통을 가로로 든 채 오른쪽 받침판의 아래 끝보다 낮은 곳으로 앞에서 뒤로 밀어 넣은 다음, 곧게 올려 두 옆 베벨을 구동 베벨 양쪽에 맞물려요. 통은 오른쪽 받침판의 아래가 트인 홈에 들어가요. "
        f"{SK_AX} mm 꼬치를 왼쪽 기둥 바깥에서 밀어 통 속을 지나 오른쪽 기둥 구멍 끝까지 넣어요.",
        f"큰 바퀴를 이가 뒤판 쪽을 보게 들고 {HOLE_E} 꼬치에 앞에서 끼워 피니언과 이가 맞물리게 밀어요(안 들어가면 바퀴를 조금 돌려요). 고리를 앞면 고리 자리 속 꼬치 끝에 끼우고, "
        f"{STUD_LEN} mm 꼬치를 바퀴 앞면 구멍에 끝까지 꽂아요(이 꼬치가 꺾쇠를 미는 스터드예요).",
        f"포크를 끝 핀이 위로 가게 들고 앞에서 {HOLE_P} 꼬치에 끼워 끝을 클러치 둘레 홈에 넣어요. 연결 막대는 두 핀이 앞을 보게 포크 아래쪽 앞에 놓아 두고, "
        f"{SK_G} mm 꼬치를 뒤판 뒤에서 {HOLE_G} 로 밀어 받침 돋을까지 넣고, 꺾쇠를 그 꼬치에 앞에서 끼우며 아래 팔 구멍에 막대 오른쪽 핀을 넣어요. 꺾쇠 앞에 고리를 끼워요.",
        f"{HOLE_P} 꼬치에 고리를 하나 밀어 포크 앞 9 mm 쯤에 두고(뒤 고리), 추 레버를 주머니가 위로 가게 들고 앞에서 끼워요. 원호 홈에 포크 핀이, 아래 구멍에 막대 왼쪽 핀이 들어가요. "
        "뒤 고리를 추 레버 뒷면에 닿을 때까지 밀고, 추 레버 앞에 고리(앞 고리)를 끼워요.",
        f"100원 동전 {N_COIN}개를 쌓아 주머니에 넣고 뚜껑을 덮어요. {PEG_LEN} mm 꼬치 두 개를 뚜껑 구멍으로 끝까지 눌러 박아요(꼬치 끝이 손가락을 찌르지 않게 조심해요).",
        "손잡이를 위에서 보아 반시계로만 돌려요. 큰 바퀴가 한쪽으로 돌다가 스터드가 꺾쇠를 밀어 추를 세우고, 추가 반대쪽으로 넘어가는 순간 「딸깍」 클러치가 옮겨 큰 바퀴가 거꾸로 돌아요. "
        "손잡이를 한 바퀴 조금 넘게(420도쯤) 돌릴 때마다 한 번씩 큰 바퀴가 거꾸로 돌기 시작해요. 거꾸로(시계 방향) 돌리면 스터드가 꺾쇠를 반대로 밀어 걸리니 힘주어 돌리지 말아요.",
    ],
    ask=["손잡이를 늘 같은 쪽으로 돌리는데 큰 바퀴가 번갈아 거꾸로 도는 까닭을 두 옆 베벨과 클러치로 설명해 봐요. 추가 꼭대기를 넘기 전에 클러치를 옮기면 어떤 일이 생길까요?",
         "추 레버의 원호 홈이 없이 포크와 추 레버를 한 몸으로 만들면 무엇이 달라질까요? 동전을 빼고 돌려 보면 왜 멈추는지도 말해 봐요."],
    simplify=[
        "모델은 구동 베벨이 가로축 뒤에서 앞뒤 축으로 돌고 모터가 돌려요. 여기서는 손잡이를 달아야 해서 구동 베벨을 가로축 위에 눕혀(축이 위아래) 받침 위 팔에 걸었어요. "
        "앞뒤 축으로 두면 손잡이가 클러치·포크 앞을 지나고 뒤판에서 60 mm 를 넘어요. 손잡이는 위에서 보아 반시계로만 돌려요(모델도 한쪽으로만 돌아요).",
        f"기어 잇수(구동 {Z_DRV}, 옆 베벨 {Z_BC}, 피니언 {Z_PIN}, 큰 바퀴 {Z_E})와 크기(모듈 2)는 모델과 같아요. 가로축 높이는 87.5 mm 를 구멍 줄에 맞춰 {Y0:g} mm 로, 꼭짓점을 −62.5 에서 {XD:g} 으로 옮겼어요. "
        f"큰 바퀴는 가로축을 짧게 하려고 모델(오른쪽 52.5 mm)보다 왼쪽인 {HOLE_E} 구멍에 두었어요.",
        "모델의 가로축은 키(축과 기어를 함께 돌게 하는 긴 돌기)가 있는 굴대예요. 꼬치는 돌릴 수 없어서, 꼬치 위에서 도는 출력 통(양쪽 납작 면이 키 구실을 해요)에 피니언을 한 몸으로 붙이고 두 옆 베벨도 그 통 위에 헐겁게 끼웠어요. 통 받침 둘 대신 받침 하나(기둥 셋)가 꼬치 양 끝과 옆 베벨 뒷면을 잡아요.",
        f"모델의 추는 레버 끝의 쇠공이에요. 여기서는 100원 동전 {N_COIN}개 주머니(뚜껑 + 꼬치 못 둘)로 무게를 얻었어요. 추가 넘어가며 클러치를 끝까지 밀 힘이 모자라지 않게 동전 수를 정했어요.",
        f"모델은 추 레버가 ±30° 사이를 흔들려요. 여기서는 포크가 길어(받침점에서 {R_F:g} mm) 클러치를 {2 * TRAVEL:g} mm 옮기는 데 포크가 ±{abs(CHI_B):.1f}° 돌아요. 추가 넘어간 뒤 충분히 기운 다음에 포크를 당기도록 쉬는 기울기를 ±{PHI_REST:g}° 로 키웠어요.",
        "모델은 연결 막대가 추 레버의 받침점 위 10 mm 에 걸려요. 여기서는 그 자리를 포크 핀(원호 홈 속)이 쓰고 있어서, 연결 막대를 받침점 아래 13.5 mm 에 걸고 꺾쇠의 아래 팔이 아래로 향하게 바꿨어요. 움직임(추가 오른쪽으로 갈 때 꺾쇠가 시계로 돎)은 같아요.",
        f"스터드는 모델처럼 큰 바퀴 앞면의 꼬치 토막이에요. 바퀴 축에서 {RHO:g} mm(모델 13.5)로 조금 안쪽에 두었어요. 바퀴 이 안쪽의 두꺼운 허브에 구멍을 내야 해서요. 큰 바퀴는 한 번에 약 {e_swing():.0f}° 를 갔다가 돌아와요(모델 357°).",
        "모델에는 받침이 그려져 있지 않아요. 흔들 축·꺾쇠 축은 받침의 돋을에서 꼬치가 나오고, 추 레버 앞뒤와 꺾쇠·큰 바퀴 앞에 멈춤 고리를 끼워 부품이 앞뒤로 빠지지 않게 했어요(모델에 없음).",
    ],
    note="도는 몸(기어 뒷면 아래)과 가로축 통(피니언 뒤 비탈 아래)만 서포트를 켜서 뽑아요. 나머지는 서포트 없이 뽑혀요. 기어 이가 작으니(이 폭 3 mm 쯤) 0.4 mm 노즐, 층 0.12~0.16 mm, 벽 3겹 이상을 권해요. "
         "가로축 통은 가늘고 길어(85 mm) 브림을 두르고 천천히 뽑아요. 클러치가 통 위에서 뻑뻑하면 통의 납작 면을 사포로 조금 다듬어요. 동전은 꼭 다 넣어야 추가 클러치를 끝까지 밀어요.",
)


# ═════════════════ 검사 ═════════════════
PUSH_N = 10.0                    # 학생이 손잡이를 옆으로 미는 힘(뉴턴)
SHAFT_SIGMA_MAX = 12.0           # 층 사이 견딤(약 20)의 6할 아래만 허용(제곱밀리미터당 뉴턴)
REV_KNOB_N = 10.0                # 거꾸로 돌려 걸렸을 때 손잡이 끝에 거는 힘(뉴턴, 손잡이 옆 밀기와 같은 힘)
PLA_BEND_OK = 15.0               # 층을 따라 굽는 곳에서 허용(제곱밀리미터당 뉴턴)
LAYER_OK = 12.0                  # 층이 가로지르는 핀에서 허용(굴대와 같음)


def rev_chain(fr, ev, kn):
    """거꾸로 돌려 걸렸을 때 힘이 지나가는 길: 손잡이 → 구동 베벨 → 통 → 큰 바퀴 → 스터드 → 꺾쇠 위 팔 → 꺾쇠 → 연결 막대 → 추 레버 → 원호 홈 끝 → 포크 핀 → 포크 → 클러치.
    뒤집힘 바로 뒤 자세에서 스터드를 미는 쪽으로 더 돌려 꺾쇠 팔에 실제로 닿는 자리를 찾고, 닿는 점의 법선으로 지렛대를 재요"""
    out = []
    for e in ev[:2]:
        new = -e["side"]
        phi = PHI_REST * new
        psi = psi_of(phi)
        d = 1.0 if e["eps_f"] > e["eps_c"] else -1.0
        eps = e["eps_f"]
        n = 0
        while arm_gap(eps, psi) > 0 and n < 20000:
            eps += d * 0.02
            n += 1
        sx, sy = stud_xy(eps)
        ux, uy = math.cos(psi * DEG), math.sin(psi * DEG)
        t = max(0.0, min(ARM_L, (sx - XG) * ux + (sy - YG) * uy))
        cx, cy = XG + t * ux, YG + t * uy
        nx, ny = sx - cx, sy - cy
        nn = math.hypot(nx, ny)
        nx, ny = nx / nn, ny / nn
        lev_g = abs((cx - XG) * ny - (cy - YG) * nx)
        lev_e = abs((sx - XE) * ny - (sy - YE) * nx)
        fs = kn * KNOB_R / 1.5 * 2.0 / lev_e
        tF = fs * lev_g * abs(dpsi_dphi(phi))
        q, r = _q_of(phi), r_of(psi)
        L = math.hypot(r[0] - q[0], r[1] - q[1])
        arm_rod = abs((q[0] - XP) * (r[1] - q[1]) / L - (q[1] - YP) * (r[0] - q[0]) / L)
        f_rod, f_pin = tF / arm_rod, tF / R_S
        z_arm = (G_Z1 - G_ARM_Z0) * (2 * ARM_HW) ** 2 / 6
        z_rp, z_sp = math.pi * (2 * RPIN_R) ** 3 / 32, math.pi * (2 * SP_R) ** 3 / 32
        # 핀이 굽는 길이: 뿌리 면에서 맞은편 구멍(또는 홈)이 받치는 두께의 가운데까지
        rod_l = max((F_Z0 + RPIN_Z1) / 2 - ROD_BOSS[1], (G_THICK_Z0 + RPIN_Z1) / 2 - ROD_Z1)
        fork_l = (F_Z0 + F_Z1) / 2 - SP_BOSS[1]
        out.append(dict(side=new, stud=fs, lev_e=lev_e, arm=fs * max(0.0, t - G_THICK_L) / z_arm, rod=f_rod, pin=f_pin,
                        rod_pin=f_rod * rod_l / z_rp, fork_pin=f_pin * fork_l / z_sp, tip=tF / (R_F * math.cos(CHI_B * DEG))))
    return out


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 세제곱밀리미터"""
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
    """손잡이 꼬치 끝을 옆으로 PUSH_N 밀 때: 받침 위 팔 홈 속 굴대 위끝(팔 윗면)부터 손잡이 허브까지를 0.1 mm 마다 실제 입체에서 잘라
    굽힘 응력(굴대를 세워 뽑아 층이 굴대를 가로지르므로 층 사이 응력)을 재서 가장 큰 곳"""
    tip = CR_Y1 - PAD_H + KNOB_FLOOR + KNOB_LEN
    R = rotor_local()
    best = None
    y = ARM_Y0 + 1.0
    while y <= CR_Y0 + 2.0 + 1e-9:
        s = K.D.man_slice(R, y)
        z = _modulus(s)
        sig = PUSH_N * (tip - y) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, y=y, arm=tip - y, M=PUSH_N * (tip - y), Z=z, d=s.bounds[2] - s.bounds[0])
        y += 0.1
    return best


def _hole_center(sec, near, r=4.0):
    """단면에서 near 둘레의 구멍(안쪽 고리) 가운데"""
    for p in getattr(sec, "geoms", [sec]):
        for ring in p.interiors:
            c = Polygon(ring).centroid
            if math.hypot(c.x - near[0], c.y - near[1]) < r:
                return (c.x, c.y)
    return None


def _contact_ratio(g1, g2):
    """뒤끝 등가 평기어로 본 물림률"""
    a = g1.rv + g2.rv
    return (math.sqrt(g1.ra_v ** 2 - g1.rb_v ** 2) + math.sqrt(g2.ra_v ** 2 - g2.rb_v ** 2) - a * math.sin(ALPHA)) / (math.pi * MOD * math.cos(ALPHA))


def _tip_t(g):
    return 2 * g.ra_v * g._psi(g.ra_v)


def _backlash_probe(make, base, lim=3.0):
    """기본 자세에서 한쪽 기어를 더 돌려 처음 닿는 각(도): (+쪽, −쪽)"""
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, lim
        for _ in range(16):
            m = (lo + hi) / 2
            if ovl(base, make(sg * m)) > 1e-3:
                hi = m
            else:
                lo = m
        out.append(lo)
    return out


def check():
    rows = []
    S = statics()
    br = bracket_asm()
    # 1. 축 자리
    secL = K.D.man_slice(tf(br, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -(PL0 + 3.0)]]), 0.0)
    secR = K.D.man_slice(tf(br, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -(RP1 - 2.0)]]), 0.0)
    cL, cR = _hole_center(secL, (Y0, ZA)), _hole_center(secR, (Y0, ZA))
    secA = K.D.man_slice(tf(br, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ARM_YC]]), 0.0)
    secZ = K.D.man_slice(br, 3.0)
    cP, cG = _hole_center(secZ, (XP, YP)), _hole_center(secZ, (XG, YG))
    slotx = [p for p in getattr(secA, "geoms", [secA])]
    gapA = min(abs(b.bounds[2] - (XD - BORE_D / 2)) for b in slotx) if slotx else 9
    ok1 = cL and cR and cP and cG and max(abs(cL[0] - Y0), abs(cR[0] - Y0), abs(cP[0] - XP), abs(cP[1] - YP), abs(cG[0] - XG), abs(cG[1] - YG)) < 0.05 \
        and abs(cL[1] - ZA) < 0.3 and abs(cR[1] - ZA) < 0.3
    rows.append(K.row("축 자리: 가로 꼬치는 두 기둥 구멍, 흔들 축·꺾쇠 축은 받침 돋을 구멍(받침을 잘라 재어 봄)", ok1,
                      f"왼쪽 기둥 구멍 가운데 높이 {cL[0]:.2f}·앞뒤 {cL[1]:.2f}(위가 좁아지는 구멍이라 0.2 위), 오른쪽 기둥 {cR[0]:.2f}·{cR[1]:.2f}, "
                      f"흔들 축 ({cP[0]:.2f}, {cP[1]:.2f}) = {HOLE_P}, 꺾쇠 축 ({cG[0]:.2f}, {cG[1]:.2f}) = {HOLE_G}. 가로축 높이 {Y0:g}, 앞뒤 {ZA:g}"))
    # 2. 꼭짓점·뒷면 틈
    rb = rotor_asm(0.0).bounding_box()
    gB, gC = bevel_B(0.0).bounding_box(), bevel_C(0.0).bounding_box()
    gap_arm = ARM_Y0 - YA_BACK
    gap_pl = gB[0] - PL1
    gap_cp = CP0 - gC[3]
    tb = tube_asm(0.0).bounding_box()
    gap_rp = RP_BOSS[0] - tb[3]
    ok2 = abs(gap_arm - 0.3) < 0.05 and abs(gap_pl - GAP_P) < 0.05 and abs(gap_cp - GAP_P) < 0.05 and 0.2 <= gap_rp <= 0.5
    rows.append(K.row("세 원뿔 꼭짓점이 한 점, 기어 뒷면이 받침에 기대는 틈", ok2,
                      f"구동 베벨 뒷면 ~ 위 팔 {gap_arm:.2f} mm(손잡이 허브가 팔 윗면에 얹힘), 왼쪽 베벨 뒷면 ~ 왼쪽 기둥 {gap_pl:.2f}, 오른쪽 베벨 뒷면 ~ 오른쪽 받침판 {gap_cp:.2f}, "
                      f"통 오른끝 ~ 오른쪽 기둥 돋을 {gap_rp:.2f}. 두 옆 베벨은 맞물림 힘에 밀려 받침에 기대고, 피니언은 통을 왼쪽으로 밀어 통 왼끝이 왼쪽 베벨 뒤쪽 안에서 놀아요"))
    # 3. 베벨 한 바퀴
    worst, wh = 0.0, ""
    for th in np.arange(0.0, 360.0, 2.0):
        d = rotor_asm(th)
        for nm_, m_ in (("왼쪽", bevel_B(th)), ("오른쪽", bevel_C(th))):
            v = ovl(d, m_)
            if v > worst:
                worst, wh = v, f"{nm_} {th:g}°"
    d0 = rotor_asm(0.0)
    blB = _backlash_probe(lambda e: bevel_B(0.0, e), d0)
    blC = _backlash_probe(lambda e: bevel_C(0.0, e), d0)
    ok3 = worst < 1e-3 and min(blB + blC) > 0.15
    rows.append(K.row("구동 베벨 한 바퀴(2° 마다 180 자세) 왼쪽·오른쪽 베벨 이 겹침 없음, 노는 각", ok3,
                      f"가장 큰 겹침 {worst:.4f} 세제곱밀리미터{(' (' + wh + ')') if worst > 1e-4 else ''}. 옆 베벨을 더 돌려 닿는 각: 왼쪽 +{blB[0]:.2f}°/−{blB[1]:.2f}°, 오른쪽 +{blC[0]:.2f}°/−{blC[1]:.2f}° "
                      f"(뒤끝 피치원에서 {math.radians(min(blB + blC)) * G_BC.rp:.2f} mm 쯤). 옆 베벨은 구동 베벨의 1.5 배 빠르기로 서로 반대로 돌아요"))
    # 4. 피니언 ↔ 큰 바퀴
    worst4, wh4 = 0.0, ""
    for sg in np.arange(0.0, 720.0, 4.0):
        v = ovl(tube_asm(sg), wheel_asm(EOFF + sg / 2))
        if v > worst4:
            worst4, wh4 = v, f"통 {sg:g}°"
    blE = _backlash_probe(lambda e: wheel_asm(EOFF + e), tube_asm(0.0))
    ok4 = worst4 < 1e-3 and min(blE) > 0.1
    rows.append(K.row("피니언 ↔ 큰 바퀴: 큰 바퀴 한 바퀴(통 4° 마다 180 자세) 겹침 없음, 노는 각", ok4,
                      f"가장 큰 겹침 {worst4:.4f} 세제곱밀리미터{(' (' + wh4 + ')') if worst4 > 1e-4 else ''}. 큰 바퀴를 더 돌려 닿는 각 +{blE[0]:.2f}°/−{blE[1]:.2f}°. 큰 바퀴는 통의 반 빠르기(이 {Z_PIN} : {Z_E})"))
    # 5. 이 모양
    cr1, cr2 = _contact_ratio(G_DRV, G_BC), _contact_ratio(G_PIN, G_E)
    tts = {f"구동 {Z_DRV}": _tip_t(G_DRV), f"옆 베벨 {Z_BC}": _tip_t(G_BC), f"피니언 {Z_PIN}": _tip_t(G_PIN), f"큰 바퀴 {Z_E}": _tip_t(G_E)}
    ok5 = min(cr1, cr2) >= 1.2 and min(tts.values()) >= 0.8
    rows.append(K.row("베벨 이 모양: 물림률(늘 몇 쌍의 이가 함께 물리는지)·이끝 두께 0.8 mm 이상", ok5,
                      f"물림률 구동·옆 베벨 {cr1:.2f}, 피니언·큰 바퀴 {cr2:.2f}(1.2 이상). 뒤끝 이끝 두께: " + ", ".join(f"{k} {v:.2f}" for k, v in tts.items())
                      + f". 피니언은 이가 10개뿐이라 이뿌리가 깎이지 않게 이끝을 {G_PIN.add / MOD:.2f} 모듈로 늘리고 큰 바퀴는 {G_E.add / MOD:.2f} 로 줄였어요"))
    # 6. 턱
    th0 = 0.0
    bB, bC = beta_B(th0), beta_C(th0)
    eng_ok = ovl(bevel_B(th0), clutch_asm(-TRAVEL + 0.05, bB - (BACKLASH - 0.1))) < 1e-3 and ovl(bevel_B(th0), clutch_asm(-TRAVEL + 0.05, bB + (BACKLASH - 0.1))) < 1e-3
    catch = ovl(bevel_B(th0), clutch_asm(-TRAVEL + 0.05, bB + BACKLASH + 0.5)) > 0.01
    neut = max(ovl(bevel_B(th0), clutch_asm(0.0, a)) + ovl(bevel_C(th0), clutch_asm(0.0, a)) for a in range(0, 60, 5))
    tipmeet = ovl(bevel_C(th0), clutch_asm(G_NEUT + 0.3, bC + 30.0)) > 0.01 and ovl(bevel_C(th0), clutch_asm(G_NEUT - 0.05, bC + 30.0)) < 1e-3
    straight = HD - 2 * C_TIP
    ok6 = eng_ok and catch and neut < 1e-3 and tipmeet and straight >= 1.5 and ENTRY_OK > 12
    rows.append(K.row("턱: 물렸을 때 노는 각, 가운데 자리 양쪽 틈, 곧은 면 물림 깊이, 턱 끝 비탈(실제 입체로)", ok6,
                      f"턱 {NJ}개(60° 간격), 높이 {HD:g} mm, 띠 반지름 {DOG_R0:g}~{DOG_R1:g}. 끝까지 물린 자리에서 ±{BACKLASH - 0.1:.1f}° 돌려도 안 겹치고 {BACKLASH + 0.5:.1f}° 면 걸려요(노는 각 ±{BACKLASH:g}°). "
                      f"가운데 자리에서는 어느 각으로 돌려도 양쪽과 안 닿아요(틈 {G_NEUT:g} mm 씩). 턱 끝을 옆으로 {C_TIP:g} mm, 높이로 {C_TIP:g} mm 깎은 45° 비탈이라 "
                      f"끝까지 물리면 곧은 면끼리 {straight:.1f} mm 겹쳐 힘을 전하고(비탈이 아니라 밀려나지 않아요), 턱 가운데가 틈 가운데에서 ±{ENTRY_OK:.1f}° 안이면 비탈끼리 닿아 미끄러져 들어가요. "
                      f"그보다 어긋나면 턱 끝끼리 얹혀 있다가 손잡이를 조금 더 돌려 틈이 오면 들어가요(입체로: 틈 {G_NEUT:g} mm 보다 0.3 더 밀면 턱 끝이 서로 닿음)"))
    # 7. 포크 끝 ↔ 홈
    rc = Y0 - (YP + R_F)
    worst7 = 0.0
    touch = True
    for ch in np.linspace(CHI_B, -CHI_B, 9):
        for sd in (-1, 1):
            cc = clutch_of_chi(ch, sd)
            if abs(cc) > TRAVEL + 1e-6:
                continue
            f_ = fork_asm(ch)
            cl = clutch_asm(cc, 13.0)
            worst7 = max(worst7, ovl(f_, cl))
            touch &= max(ovl(f_, clutch_asm(cc + 0.25, 13.0)), ovl(f_, clutch_asm(cc - 0.25, 13.0))) > 1e-4
    floor_gap = rc - TIP_R - RG
    in_depth = R_CL - (rc - TIP_R)
    ok7 = worst7 < 1e-3 and touch and floor_gap >= 1.0 and in_depth >= 2.0
    rows.append(K.row("포크 끝이 클러치 홈 속에서 클러치를 밀고(양쪽 벽에 닿는 자리), 홈 바닥에는 안 닿음", ok7,
                      f"포크 끝 둥근 핀 지름 {2 * TIP_R:g}, 받침점에서 {R_F:g} mm. 포크가 {CHI_B:.1f}°~{-CHI_B:.1f}° 도는 동안 겹침 {worst7:.4f} 세제곱밀리미터, 클러치를 0.25 mm 더 옮기면 닿아요(곧은 벽·45° 비탈, 실제 입체). "
                      f"핀 윗끝 ~ 홈 바닥 {floor_gap:.1f} mm, 핀이 홈에 {in_depth:.1f} mm 들어가요. 핀은 두 벽 사이를 {2 * 0.33:.2f} mm 놀아요"))
    # 8. 한 주기 흉내
    fr, ev = simulate()
    per = [ev[i + 2]["theta_c"] - ev[i]["theta_c"] for i in range(len(ev) - 2)]
    sides_ok = all(ev[i]["side"] == -ev[i + 1]["side"] for i in range(len(ev) - 1))
    lands = [f for f in fr if f["kind"] == "land"]
    sw = e_swing()
    ok8 = len(ev) == 4 and sides_ok and max(per) - min(per) < 1e-6 and sw < 345 and all(abs(l["c"]) == TRAVEL for l in lands)
    cyc = per[0]
    rows.append(K.row("한 주기 흉내(손잡이를 반시계로만 돌림): 앞으로 → 뒤집힘 → 뒤로 → 뒤집힘이 되풀이되고 어긋남이 쌓이지 않음", ok8,
                      f"손잡이를 {D_TH:g}° 씩 돌리며 통·큰 바퀴·스터드·꺾쇠·추 레버·포크·클러치를 차례로 정했어요. 뒤집힘 {len(ev)}번이 번갈아 일어나고(왼쪽 베벨 → 오른쪽 → 왼쪽 → 오른쪽), "
                      f"한 주기는 손잡이 {cyc:.0f}°(약 {cyc / 360:.1f} 바퀴)로 매번 같아요. 스터드가 꺾쇠에 닿는 손잡이 각 " + ", ".join(f"{e['theta_c']:.0f}°" for e in ev)
                      + f", 추가 혼자 넘어가기 시작하는 각 ±{PHI_GO_R:.1f}° 까지 밀어 줘요. 큰 바퀴는 뒤집힘 사이에 {sw:.0f}° 를 돌아 360° 보다 적어요(스터드가 꺾쇠를 다른 쪽에서 다시 만남). "
                      f"클러치가 새 베벨에 닿을 때 턱이 어긋난 각 " + ", ".join(f"{e['snap']:+.1f}°" for e in ev) + f", 기다린 손잡이 각 " + ", ".join(f"{e['wait']:.1f}°" for e in ev)))
    # 9. 실제 입체로 따라가기
    sel = list(range(0, len(fr), 12)) + [i for i, f in enumerate(fr) if f["kind"] in ("fall", "wait", "land")]
    sel = sorted(set(sel))
    worst9, wh9 = 0.0, ""
    contact_ok, n_contact, fall_clear = True, 0, 0.0
    for i in sel:
        f = fr[i]
        mv = movers(f)
        w = worst_overlap({**S, **mv})
        if w[0] > worst9:
            worst9, wh9 = w[0], f"{w[1]} 손잡이 {f['theta']:.0f}° {f['kind']}"
        if f["kind"] == "run" and abs(f["phi"]) < PHI_REST - 0.5:
            n_contact += 1
            big = cyl_z(*stud_xy(f["eps"]), STUD_Z0, STUD_Z0 + STUD_LEN, STUD_R + 0.15, 32)
            contact_ok &= ovl(big, mv["crankG"]) > 1e-4
        if f["kind"] == "fall":
            fall_clear = max(fall_clear, ovl(mv["stud"], mv["crankG"]))
    ok9 = worst9 <= 0.01 and contact_ok and n_contact > 10 and fall_clear < 1e-3
    rows.append(K.row(f"실제 입체로 한 주기 따라가기({len(sel)} 자세: 돌기·밀기·넘어감·턱 기다림·물림) 부품 겹침 0, 스터드가 꺾쇠를 실제로 밂", ok9,
                      f"모든 부품 쌍 가장 큰 겹침 {worst9:.4f} 세제곱밀리미터{(' (' + wh9 + ')') if worst9 > 1e-4 else ''}. 추를 미는 {n_contact} 자세마다 스터드를 0.15 mm 굵게 하면 꺾쇠와 겹쳐요(닿아 밀고 있음). "
                      f"추가 넘어가는 동안 꺾쇠는 스터드에서 멀어져요(겹침 {fall_clear:.4f})"))
    # 10. 넘어가는 힘
    txt, ok10 = [], True
    for mu in MU_LIST:
        mg, mph = shift_margin(mu)
        kmin, kend = fall_energy(mu)
        go = phi_go(mu)
        ok10 &= mg >= SHIFT_OK and kmin >= -1e-9 and go + PUSH_PAST <= PHI_GO_R + 1e-9
        txt.append(f"마찰 {mu:g}: 혼자 넘어가기 시작 {go:.1f}°, 포크가 걸린 뒤 가진 돌림힘 / 드는 돌림힘 가장 작은 값 {mg:.2f}({mph:.1f}°, 턱이 들어가는 자리), "
                   f"클러치 미는 힘 {clutch_resist(mu, False):.3f}(빠질 때)·{clutch_resist(mu, True):.3f}(들어갈 때) 뉴턴, 추 레버 축 마찰 {t_fric_F(mu, mph):.2f} 뉴턴·밀리미터, 끝에서 남는 운동 에너지 {kend:.2f} 뉴턴·밀리미터")
    p = props()
    rows.append(K.row("추가 넘어가며 클러치를 끝까지 옮김(힘): 양쪽 다 안 물린 사이에서도 추의 무게가 마찰과 턱이 들어갈 때 버팀을 이김", ok10,
                      f"추 레버 + 뚜껑 + 못 + 동전 {N_COIN}개 {p['F']['M']:.1f} g, 무게중심이 흔들 축에서 {math.hypot(p['F']['cx'], p['F']['cy']):.1f} mm(실제 입체에서 잼). "
                      f"꼭대기(무게 돌림힘 0)는 {phi_bal():+.2f}°(연결 막대·꺾쇠 무게 포함). " + " / ".join(txt)
                      + f". 가진 돌림힘 / 드는 돌림힘은 {SHIFT_OK:g} 이상이어야 해요. 드는 힘에는 클러치 무게, 통의 납작 면이 돌림힘을 받치는 마찰(통 모서리가 축에서 {KEY_ARM:.1f} mm 자리에서 {KEY_BITE:.1f} mm 물림), "
                      f"턱이 들어갈 때 45° 비탈로 통을 돌리는 힘(통이 헐겁게 도는 버팀 {t_load(0.5):.2f} 뉴턴·밀리미터), 추 레버 축 마찰(무거운 주머니가 앞으로 쏠려 통 두 끝을 {lever_tilt()[3]:.2f} 뉴턴씩 누름)을 넣었어요"))
    # 11. 쉬는 자리
    rr = [grav_torque(PHI_REST) / t_fric_F(mu, PHI_REST) for mu in MU_LIST]
    hold = grav_torque(PHI_REST) / R_F
    ok11 = min(rr) >= 5.0
    rows.append(K.row("쉬는 자리에서 추의 무게 돌림힘이 축 마찰의 5 배 이상(실제 무게중심)", ok11,
                      f"±{PHI_REST:g}° 에서 무게 돌림힘 {grav_torque(PHI_REST):.2f} 뉴턴·밀리미터, 축 마찰(마찰 0.3·0.5) {t_fric_F(0.3, PHI_REST):.2f}·{t_fric_F(0.5, PHI_REST):.2f} → {min(rr):.1f} 배 이상. "
                      f"이 무게가 원호 홈 끝으로 포크를 당겨 클러치를 {hold:.2f} 뉴턴으로 베벨 쪽에 눌러 둬요. 추를 들어 올리는 동안에는 포크 핀이 홈 속을 지나가 클러치를 건드리지 않아요"))
    # 12. 손잡이 힘·거꾸로 돌리면
    lf = lift_force(fr)
    rv = rev_chain(fr, ev, REV_KNOB_N)
    worst_l = max(max(r_["rod_pin"], r_["fork_pin"]) for r_ in rv)
    worst_a = max(r_["arm"] for r_ in rv)
    ok12 = lf < 3.0 and worst_l < LAYER_OK and worst_a < PLA_BEND_OK
    rows.append(K.row("손잡이 힘: 추를 들어 올릴 때, 거꾸로 돌려 걸렸을 때(걸린 힘이 지나가는 부품마다)", ok12,
                      f"추를 세우는 동안 손잡이 꼬치 끝에 드는 힘은 가장 클 때 {lf:.2f} 뉴턴(마찰로 반을 잃는다고 봄). "
                      f"거꾸로(위에서 보아 시계) 돌리면 스터드가 꺾쇠를 반대로 밀어 쉬고 있는 추를 멈춤 쪽으로 눌러 걸려요. 손잡이에 {REV_KNOB_N:g} 뉴턴을 걸었을 때 "
                      + " / ".join(f"{'오른쪽' if r_['side'] > 0 else '왼쪽'}에 쉰 추: 스터드 힘 {r_['stud']:.1f} 뉴턴(큰 바퀴 축에서 {r_['lev_e']:.1f} mm 에 걸림), "
                                   f"꺾쇠 위 팔 {r_['arm']:.1f}, 연결 막대 핀 {r_['rod_pin']:.1f}(막대 힘 {r_['rod']:.1f} 뉴턴), 포크 핀 {r_['fork_pin']:.1f}(힘 {r_['pin']:.1f} 뉴턴), 클러치를 미는 힘 {r_['tip']:.1f} 뉴턴" for r_ in rv)
                      + f". 굽힘은 제곱밀리미터당 뉴턴: 층을 따라 굽는 위 팔은 {PLA_BEND_OK:g} 미만, 세워 뽑아 층이 가로지르는 두 핀은 {LAYER_OK:g} 미만. "
                      f"두 핀은 뿌리 돋을을 맞은편 부품 바로 뒤까지 키워 짧게 걸리게 했어요"))
    # 13. 굴대 층 사이
    sh = shaft_stress()
    rows.append(K.row(f"손잡이를 옆으로 {PUSH_N:g} 뉴턴 밀 때 굴대 층 사이 응력이 {SHAFT_SIGMA_MAX:g} 미만(제곱밀리미터당 뉴턴)", sh["sigma"] < SHAFT_SIGMA_MAX,
                      f"도는 몸은 굴대를 세워 뽑아 층이 굴대를 가로질러요. 위 팔 홈 위끝에서 손잡이 허브까지 0.1 mm 마다 실제 입체를 잘라 보니 가장 아픈 곳은 높이 {sh['y']:.1f}(지름 {sh['d']:.1f}, "
                      f"굽힘 단면 계수 {sh['Z']:.1f} 세제곱밀리미터). 손이 닿는 꼬치 끝까지 {sh['arm']:.1f} mm 라서 굽힘 {sh['M']:.0f} 뉴턴·밀리미터, 응력 {sh['sigma']:.1f}(층 사이 견딤 약 20). "
                      f"가로축 통도 세워 뽑지만 꼬치가 속을 꿰고 있고 손이 닿지 않아요"))
    # 14. 놓아둔 자세 겹침
    worst14, wh14, n14 = 0.0, "", 0
    rest = [f for f in fr if f["kind"] == "run" and abs(abs(f["phi"]) - PHI_REST) < 1e-9]
    for side in (-1, 1):
        rs_ = [f for f in rest if f["c"] * side > 0]
        for f0 in (rs_[0], rs_[len(rs_) // 2], rs_[-60]):      # 마지막은 스터드가 꺾쇠에 닿기 손잡이 30° 전
            for bl in (0.0, -side * (2 * BACKLASH - 0.1)):     # 미는 면이 닿은 자리 ~ 반대 면 직전
                st = dict(f0, sig=f0["sig"] + bl, eps=f0["eps"] + bl / 2)
                w = worst_overlap({**S, **movers(st)})
                n14 += 1
                if w[0] > worst14:
                    worst14, wh14 = w[0], w[1]
    rows.append(K.row(f"부품 겹침 0 (추가 쉬는 두 자리 × 손잡이 3 각 × 턱 노는 양 끝 = {n14} 자세, 받침·꼬치·고리·뒤판까지)", worst14 <= 0.01,
                      f"가장 큰 겹침 {worst14:.4f} 세제곱밀리미터{(' (' + wh14 + ')') if worst14 > 1e-4 else ''}"))
    # 15. 조립 순서
    rows.append(_assembly_row(S))
    # 16. 손잡이
    kz = ZA + KNOB_R + STUD_R
    kback = ZA - KNOB_R - STUD_R
    tops = max(br.bounding_box()[4], PIN_Z)
    eng = PAD_H - KNOB_FLOOR
    ok16 = KNOB_R >= 18 and kz <= 60 and kback >= 12 and CR_Y0 >= ARM_Y1 - 1e-6 and eng >= 8
    rows.append(K.row("손잡이(축에서 18 mm 이상, 다른 부품보다 위, 꼬치 끝 60 mm 이내, 손가락 자리 12 mm 이상, 꼬치가 8 mm 이상 박힘)", ok16,
                      f"손잡이 꼬치 구멍이 굴대에서 {KNOB_R:g} mm, 손잡이는 받침 위 팔 윗면({ARM_Y1:.1f}) 위에서 돌아 아무것도 안 닿아요. 꼬치는 구멍 속 {eng:g} mm. "
                      f"앞으로 가장 나왔을 때 꼬치가 뒤판 앞면에서 {kz:.1f} mm, 뒤로 가장 갔을 때 꼬치와 뒤판 사이 {kback:.1f} mm"))
    # 17. 꼬치
    cant = {"흔들 축": (SK_P - K.BOARD_T) - PB_Z1, "꺾쇠 축": (SK_G - K.BOARD_T) - G_BOSS_Z1, "큰 바퀴 축": SK_E - K.BOARD_T}
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    ok17 = lens_ok and max(cant.values()) <= 60 and SK_P - K.BOARD_T >= RING_P[1] and SK_G - K.BOARD_T >= RING_G[1] and abs(SK_E - K.BOARD_T - RING_E[1]) < 1e-9
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·외팔 60 mm 이내", ok17,
                      "받침에서 나온 길이: " + ", ".join(f"{k} {v:.1f}" for k, v in cant.items())
                      + f" mm(큰 바퀴 축은 뒤판에서). 고정 꼬치 {SK_FIXA}·{SK_FIXR}·{SK_FIXD} mm 는 받침 속에서 끝나요. 가로 꼬치 {SK_AX} mm 는 두 기둥이 양 끝을 잡아요. "
                      f"흔들 축 끝 {SK_P - K.BOARD_T:g}(앞 고리 {RING_P[0]:g}~{RING_P[1]:g}), 꺾쇠 축 끝 {SK_G - K.BOARD_T:g}(고리 {RING_G[0]:.1f}~{RING_G[1]:.1f}), 큰 바퀴 축 끝 {SK_E - K.BOARD_T:g}(고리 {RING_E[0]:g}~{RING_E[1]:g})"))
    # 18. 쌓기
    stud_top = STUD_Z0 + STUD_LEN
    zz = [("받침 판", 0, PL_T), ("흔들 축 돋을", 0, PB_Z1), ("포크", FK_Z0, FK_Z1), ("연결 막대", ROD_Z0, ROD_Z1), ("추 레버 뒤 고리", *RING_P2),
          ("추 레버", F_Z0, F_TOP), ("뚜껑", F_TOP, F_TOP + LID_T), ("꺾쇠", G_Z0, G_Z1), ("꺾쇠 위 팔", G_ARM_Z0, G_Z1), ("큰 바퀴", E_SLEEVE[0], E_FRONT), ("스터드", STUD_Z0, stud_top)]
    ok18 = (FK_Z0 - PB_Z1 >= 0.3 and ROD_Z0 - FK_Z1 >= 0.3 and RING_P2[0] - ROD_Z1 >= 0.3 and F_Z0 - RING_P2[1] >= 0.15 and G_ARM_Z0 - E_FRONT >= 0.4
            and stud_top >= G_Z1 + 1.0 and G_THICK_Z0 - ROD_Z1 >= 0.3 and E_POCKET[1] < RING_E[0] - 0.2)
    rows.append(K.row("앞뒤 쌓기(뒤판 앞면에서 mm)", ok18, ", ".join(f"{n} {a:.1f}~{b:.1f}" for n, a, b in zz)
                      + f". 꺾쇠 위 팔은 큰 바퀴 앞면과 {G_ARM_Z0 - E_FRONT:.1f} 떨어져 지나고, 스터드는 위 팔 앞면보다 {stud_top - G_Z1:.1f} 더 나와요. 가로축은 뒤판 앞 {ZA:g}"))
    # 19. 살 두께
    from draw import thin_area
    thin = {}
    for nm_, mk, zs in (("클러치", clutch_print, (1.0, 2.5, 3.5, 6.0, 10.0, 14.0, 18.0, 22.0, 26.0, 27.5)), ("받침", lambda: bracket_asm(), (1.0, 3.0, 8.0, 20.0, 33.0, 38.0, 42.0, 45.0)),
                         ("포크", fork_print, (1.0, 4.0, 7.0, 12.0)), ("추 레버", lever_print, (1.0, 3.5, 6.0, 10.0, 14.0)), ("뚜껑", lid_print, (1.0,)),
                         ("꺾쇠", crank_g_print, (1.0, 2.5, 5.0, 10.0, 20.0, 30.0)), ("연결 막대", rod_print, (1.0, 3.0, 8.0)),
                         ("큰 바퀴 앞 원판", wheel_print, (1.0, 3.0, 6.0)), ("옆 베벨 턱", lambda: side_print(), (G_BC.w_back - W_DOG + 0.5, G_BC.w_back - W_DOG + 2.0))):
        m_ = mk()
        for z_ in zs:
            sl = K.D.man_slice(m_, z_)
            if nm_ == "옆 베벨 턱":
                sl = sl.intersection(circ(DOG_R1 + 0.5, 96))
            thin[f"{nm_}(바닥에서 {z_:g})"] = thin_area(sl)
    walls = {"통 납작 면 ~ 꼬치 구멍": TUBE_F - K.TURN_D / 2, "클러치 구멍 ~ 홈 바닥": RG - KEY_R,              "턱 띠 폭": DOG_R1 - DOG_R0, "턱 뿌리 폭(안쪽 반지름)": 2 * DOG_R0 * math.sin(math.radians(HJ)), "큰 바퀴 고리 자리 ~ 스터드 구멍": RHO - K.FIT_D / 2 - E_POCKET[0],
             "큰 바퀴 스터드 구멍 둘레(잘라 잼)": min(K.min_wall(K.D.man_slice(wheel_local(), z_ - ZA)) for z_ in (44.6, 45.5, 46.5, 48.0, 50.0, 52.0)),
             "받침 구멍 둘레(잘라 잼)": min(K.min_wall(K.D.man_slice(bracket_asm(), z_)) or 9 for z_ in (1.0, 3.0, 8.0, 14.0, 20.0, 24.0, 30.0)),
             "흔들 축 돋을": 6.0 - K.FIT_D / 2, "꺾쇠 돋을": 5.5 - K.FIT_D / 2, "추 레버 통": F_HUB_R - K.TURN_D / 2, "추 레버 원호 홈 ~ 통 구멍": R_S - SLOT_W - K.TURN_D / 2,
             "추 레버 원호 홈 ~ 주머니 판 끝": L_W - BLOCK_R - (R_S + SLOT_W), "추 레버 아래 핀 구멍 둘레": QB_R - RPIN_HOLE, "꺾쇠 아래 팔 구멍 둘레": G_LO_R - RPIN_HOLE, "포크 핀 돋을": SP_BOSS[0] - SP_R, "연결 막대 핀 돋을": ROD_BOSS[0] - RPIN_R,
             "꺾쇠 통": G_R - K.TURN_D / 2, "주머니 벽": BLOCK_R - POCKET_R, "주머니 귀": EAR_R - K.FIT_D / 2, "주머니 귀 ~ 주머니": EAR_DIST - POCKET_R - K.FIT_D / 2,
             "포크 끝 핀 지름": 2 * TIP_R, "포크 앞 핀 지름": 2 * SP_R, "연결 막대 핀 지름": 2 * RPIN_R, "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2, "손잡이 구멍 바닥": KNOB_FLOOR,
             "오른쪽 기둥 가로 구멍 위": RP_Z1 - ZA - K.FIT_D / 2, "왼쪽 기둥 가로 구멍 위": PL_Z1 - ZA - K.FIT_D / 2 * math.sqrt(2), "위 팔 홈 옆 갈래": ARM_W / 2 - BORE_D / 2,
             "오른쪽 받침판 두께": CP1 - CP0, "오른쪽 기둥 돋을 ~ 꼬치 구멍": RP_BOSS[1] - K.FIT_D / 2 + 0.0}
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    tmax = max(thin.values())
    tname = max(thin, key=thin.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and tmax < 1.0,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 잘라 본 면에서 2 mm 보다 얇은 넓이 가장 큰 곳 {tmax:.2f} 제곱밀리미터({tname}). 기어 이끝 두께는 위 「베벨 이 모양」에서 따로 봤어요"))
    # 20. 서포트
    rep, ok_ov = [], True
    for p_ in PARTS:
        tm = K.to_mesh(p_["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        bad = (nz < -0.72) & (zc > 0.05)
        xy = tm.triangles_center[:, :2]
        nm_ = PNAME[p_["file"]]
        if p_["file"] == "087-rotor.stl":
            on_back = bad & (np.abs(zc - (CR_Y1 - YA_BACK)) < 0.05)
            rest = float(ar[bad & ~on_back].sum())
            ok_ov &= rest < 60.0 and "서포트를 켜서" in p_["pose"]
            rep.append(f"{nm_}: 기어 뒷면 {float(ar[on_back].sum()):.0f}(서포트), 그 밖 {rest:.0f}")
        elif p_["file"] == "087-tube.stl":
            hi = bad & (zc > XPIN_BACK - TUBE_X0 - 4.0)
            rest = float(ar[bad & ~hi].sum())
            ok_ov &= rest < 60.0 and "서포트를 켜서" in p_["pose"]
            rep.append(f"{nm_}: 피니언 뒤 {float(ar[hi].sum()):.0f}(서포트), 그 밖 {rest:.0f}")
        elif p_["file"] == "087-clutch.stl":
            brg = bad & (np.abs(zc - HD) < 0.05)
            span = 2 * R_CL * math.sin(math.radians((60 - 2 * HJ) / 2))
            rest = float(ar[bad & ~brg].sum())
            ok_ov &= rest < 60.0 and span <= 11.0
            rep.append(f"{nm_}: 턱 사이 다리 {float(ar[brg].sum()):.0f}(가장 긴 다리 {span:.1f} mm), 그 밖 {rest:.0f}")
        elif p_["file"] == "087-bracket.stl":
            dy = -(YP + ARM_Y1) / 2
            ceil = np.zeros(len(bad), bool)
            for nm2 in (HOLE_FIX, HOLE_FIXR, HOLE_FIXD):
                cx, cy = K.hole(nm2)
                ceil |= np.hypot(xy[:, 0] - cx, xy[:, 1] - (cy + dy)) < K.FIT_D / 2 + 0.05
            n_ceil = float(ar[bad & ceil].sum())
            rest = float(ar[bad & ~ceil].sum())
            ok_ov &= rest < 60.0
            rep.append(f"{nm_} {rest:.0f}(막힌 구멍 천장 {n_ceil:.0f}, 지름 {K.FIT_D:g} 다리)")
        else:
            area = float(ar[bad].sum())
            ok_ov &= area < 60.0
            rep.append(f"{nm_} {area:.0f}")
    rows.append(K.row("서포트: 도는 몸의 기어 뒷면과 가로축 통의 피니언 뒤만", ok_ov, "뽑는 자세에서 아래를 보는 가파른 면 넓이(제곱밀리미터): " + ", ".join(rep)))
    # 21. 구멍
    ok21 = (K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and abs((BORE_D - SHAFT_D) / 2 - 0.2) < 1e-9 and BORE_R - TUBE_R >= 0.25 - 1e-9 and KEY_F - TUBE_F >= 0.25 - 1e-9
            and RPIN_HOLE - RPIN_R >= 0.3 - 1e-9 and SLOT_W - SP_R >= 0.3 - 1e-9 and E_POCKET[0] - K.RING_OD / 2 >= 0.4 and CP_SLOT - TUBE_R >= 0.5)
    rows.append(K.row("구멍 크기·여유", ok21,
                      f"도는 구멍 지름 {K.TURN_D}(통·큰 바퀴·꺾쇠·포크·추 레버), 꼭 끼는 구멍 {K.FIT_D}(받침·손잡이·스터드·뚜껑 못, 꼬치 {K.SKEWER_D}). "
                      f"옆 베벨·클러치 구멍은 통보다 한쪽 {BORE_R - TUBE_R:g}(납작 면도 {KEY_F - TUBE_F:g}), 굴대 {SHAFT_D:g} 과 팔 홈 {BORE_D:g}, 연결 막대 핀 지름 {2 * RPIN_R:g} 과 구멍 {2 * RPIN_HOLE:g}, "
                      f"포크 핀 {2 * SP_R:g} 과 원호 홈 폭 {2 * SLOT_W:g}, 큰 바퀴 고리 자리 지름 {2 * E_POCKET[0]:g}(고리 {K.RING_OD:g}), 오른쪽 받침판 홈 반지름 {CP_SLOT:g}(통 {TUBE_R:g})"))
    # 22. 동전 주머니
    cav = ovl(lever_local(), coins_local())
    lid_ov = ovl(lid_local(), lever_local()) + ovl(lid_local(), coins_local())
    pins = sum(ovl(peg_local(i), lever_local()) + ovl(peg_local(i), lid_local()) for i in (0, 1))
    deep = F_TOP + LID_T - PEG_LEN - F_Z0
    ok22 = POCKET_R * 2 >= COIN_D + 0.8 and POCKET_H >= N_COIN * COIN_T + 0.4 and cav < 1e-3 and lid_ov < 1e-3 and pins < 1e-3 and deep >= 0.0
    rows.append(K.row("동전 주머니·뚜껑·못", ok22,
                      f"주머니 지름 {2 * POCKET_R:g}(동전 {COIN_D:g}), 깊이 {POCKET_H:.2f}(동전 {N_COIN}개 {N_COIN * COIN_T:.2f} + 0.6). 동전 입체와 추 레버 겹침 {cav:.4f}, 뚜껑 {lid_ov:.4f}, 못 {pins:.4f} 세제곱밀리미터. "
                      f"못 {PEG_LEN} mm 는 뚜껑 윗면과 같아지게 눌러 박으면 끝이 추 레버 뒷면에서 {deep:.2f} mm 안에서 멈춰요(귀 구멍은 꼭 끼움)"))
    # 23. STL
    wt = {PNAME[p_["file"]]: _watertight(p_["make"]()) for p_ in PARTS}
    rows.append(K.row("STL 로 저장했다 다시 읽어도 물샐틈없음", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니요'}" for k, v in wt.items())))
    # 24. 무대 안·출력판
    low = min(m_.bounding_box()[1] for m_ in movers(fr[0]).values())
    big = max(max(b_[3] - b_[0], b_[4] - b_[1]) for b_ in (p_["make"]().bounding_box() for p_ in PARTS))
    hmax = max(p_["make"]().bounding_box()[5] for p_ in PARTS)
    ok24 = low > K.BASE_TOP + 5 and PL0 > K.BOARD_X[0] + 10 and CR_Y1 - PAD_H + KNOB_FLOOR + KNOB_LEN < K.BOARD_Y[1] and big < K.BED and hmax < K.BED
    rows.append(K.row("무대 안·출력판 안", ok24,
                      f"가장 낮은 부품이 바닥판 윗면보다 {low - K.BASE_TOP:.0f} mm 위. 왼쪽 기둥이 뒤판 왼끝까지 {PL0 - K.BOARD_X[0]:.0f} mm, 손잡이 꼬치 끝이 뒤판 위 끝보다 "
                      f"{K.BOARD_Y[1] - (CR_Y1 - PAD_H + KNOB_FLOOR + KNOB_LEN):.0f} mm 아래. 가장 큰 부품 {big:.0f} mm, 가장 높은 부품 {hmax:.0f} mm(출력판 {K.BED:g})"))
    return rows


ASM_FAILS = []
ASM_LOW = Y0 - CP_Y0 + TUBE_R + 1.5   # 가로축 묶음을 뒤로 넣는 높이(제자리보다 아래)
ASM_D = (0.05, 0.5, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0, 40.0)


def _assembly_row(S):
    """조립 순서를 실제 입체로: 넣는 부품을 제자리에서 넣는 쪽으로 물려 둔 9 자리마다 이미 있는 부품과 겹치는지"""
    side = -1
    th = 0.0
    sg = beta_B(th)
    st = dict(theta=th, sig=sg, c=side * TRAVEL, eps=EOFF + sg / 2, phi=side * PHI_REST, chi=CHI_B * -side)
    mv = movers(st)
    placed = {k: S[k] for k in ("board", "base", "bracket", "skFixA", "skFixR", "skFixD", "skP", "skE")}
    worst = [0.0, ""]
    fails = ASM_FAILS
    fails.clear()

    def sweep(label, parts, dirs):
        for dv in dirs:
            for d in (dv[2] if len(dv) > 2 else ASM_D):
                for nm_, m_ in parts.items():
                    mt = m_.translate(tuple(float(x * d) for x in dv[0])) if len(dv) == 1 or dv[1] is None else \
                        m_.translate(tuple(float(a * d + b) for a, b in zip(dv[0], dv[1])))
                    for kk, mb in placed.items():
                        if _skip(nm_, kk):
                            continue
                        v = ovl(mt, mb)
                        if v > 1e-3:
                            fails.append((label, nm_, kk, d, round(v, 3)))
                        if v > worst[0]:
                            worst[0], worst[1] = v, f"{label}: {NM.get(nm_, nm_)}와 {NM.get(kk, kk)} {d:g} mm 앞"
        placed.update(parts)

    Z, X, Y = (0, 0, 1), (-1, 0, 0), (0, -1, 0)
    sweep("도는 몸", {"rotor": mv["rotor"]}, [(Z,)])
    sweep("위 팔 가로 꼬치", {"pin": S["pin"]}, [(X,)])
    sweep("손잡이 꼬치", {"knob": mv["knob"]}, [((0, 1, 0),)])
    grp = {k: mv[k] for k in ("bevelB", "bevelC", "tube", "clutch")}
    # 앞 아래(오른쪽 받침판 아래 끝보다 낮게)에서 뒤로 넣고 → 위로 올려 맞물림
    sweep("가로축 묶음(옆 베벨 둘·클러치·통)", grp, [(Y, None, ASM_D[:7] + (ASM_LOW,)), (Z, (0, -ASM_LOW, 0))])
    sweep("가로 꼬치", {"skAx": S["skAx"]}, [(X,)])
    sweep("큰 바퀴", {"wheel": mv["wheel"]}, [(Z,)])
    sweep("바퀴 고리", {"ringE": S["ringE"]}, [(Z,)])
    sweep("스터드", {"stud": mv["stud"]}, [(Z,)])
    sweep("포크", {"fork": mv["fork"]}, [(Z,)])
    sweep("연결 막대", {"rod": mv["rod"]}, [(Z,)])
    sweep("꺾쇠 꼬치(뒤판 뒤에서)", {"skG": S["skG"]}, [((0, 0, -1),)])
    sweep("꺾쇠", {"crankG": mv["crankG"]}, [(Z,)])
    sweep("꺾쇠 고리", {"ringG": S["ringG"]}, [(Z,)])
    sweep("추 레버 뒤 고리", {"ringP2": S["ringP2"]}, [(Z,)])
    sweep("추 레버", {"lever": mv["lever"]}, [(Z,)])
    sweep("동전", {"coins": mv["coins"]}, [(Z,)])
    sweep("뚜껑", {"lid": mv["lid"]}, [(Z,)])
    sweep("뚜껑 못", {"peg0": mv["peg0"], "peg1": mv["peg1"]}, [(Z,)])
    sweep("앞 고리", {"ringP": S["ringP"]}, [(Z,)])
    return K.row("조립 순서(실제 입체로): 받침·꼬치 → 도는 몸(앞에서) → 가로축 묶음(앞 아래에서 올려 맞물림) → 가로 꼬치(왼쪽에서) → 큰 바퀴·스터드 → 포크·연결 막대 → 꺾쇠 꼬치(뒤에서)·꺾쇠 → 추 레버·동전·뚜껑(모두 앞에서)",
                 worst[0] < 1e-3,
                 f"부품마다 제자리에서 넣는 쪽으로 0.05~40 mm 물려 둔 9 자리(가로축 묶음은 아래로 {ASM_LOW:g} mm 까지 내린 다음 앞으로)에서 이미 있는 부품과 가장 큰 겹침 {worst[0]:.4f} 세제곱밀리미터"
                 + (f" ({worst[1]})" if worst[0] >= 1e-4 else "") + ". 포크 끝은 클러치 둘레를 빙 두른 홈을 따라 앞에서 들어가요")


# ═════════════════ 그림 ═════════════════
COL = dict(bracket=("#e2e8f0", "#475569"), rotor=("#bbf7d0", "#15803d"), bevel=("#fdba74", "#c2410c"), tube=("#fde68a", "#a16207"),
           clutch=("#bfdbfe", "#1d4ed8"), wheel=("#fecdd3", "#be123c"), crank=("#ddd6fe", "#6d28d9"), rod=("#a5f3fc", "#0e7490"),
           fork=("#fecaca", "#b91c1c"), lever=("#f5d0fe", "#a21caf"), lid=("#e9d5ff", "#7e22ce"))
SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#99f6e4", "#0f766e")


def _front(m):
    return K.D.man_plan(m)


def _frame_at(pred):
    fr, _ = simulate()
    for f in fr:
        if pred(f):
            return f
    return fr[0]


@lru_cache(None)
def _scenes():
    fr, ev = simulate()
    e0 = ev[0]
    land0 = [f for f in fr if f["kind"] == "land"][0]
    run_f = _frame_at(lambda f: f["kind"] == "run" and f["theta"] >= e0["theta_c"] - 120)
    push = _frame_at(lambda f: f["kind"] == "run" and f["theta"] >= e0["theta_c"] and f["phi"] >= -22)
    top = _frame_at(lambda f: f["kind"] == "fall" and f["phi"] >= 12)
    back = _frame_at(lambda f: f["kind"] == "run" and f["theta"] >= land0["theta"] + 160)
    return dict(run=run_f, push=push, top=top, land=land0, back=back)


def _draw_scene(f, st, win=None, op=1.0, light=False):
    S = statics()
    mv = movers(st)
    clip = (lambda g: g.intersection(win)) if win is not None else (lambda g: g)

    def part(m, key, o=1.0):
        fill, line = COL[key]
        g = clip(_front(m))
        f.path(g, fill, "none", 0, o * op)
        if not light:
            f.path(g, "url(#hp)", "none", 0, 0.3 * o * op)
        f.path(g, "none", line, 0.9 if light else 1.1, 1.0)
    part(S["bracket"], "bracket")
    for k in ("skFixA", "skFixR", "skFixD"):
        f.path(clip(_front(S[k])), *SKC, 0.6, 0.5 * op)
    part(mv["tube"], "tube")
    f.path(clip(_front(S["skAx"])), *SKC, 0.6, 0.5 * op)
    part(mv["bevelB"], "bevel")
    part(mv["bevelC"], "bevel")
    part(mv["clutch"], "clutch")
    part(mv["rotor"], "rotor")
    f.path(clip(_front(S["pin"])), *SKC, 0.7, 0.7 * op)
    f.path(clip(_front(mv["knob"])), *SKC, 0.9, op)
    part(mv["wheel"], "wheel", 0.85)
    for k in ("skP", "skG", "skE"):
        f.path(clip(_front(S[k])), *SKC, 0.8, op)
    part(mv["fork"], "fork")
    part(mv["rod"], "rod")
    part(mv["crankG"], "crank", 0.9)
    part(mv["lever"], "lever", 0.85)
    part(mv["lid"], "lid", 0.6)
    f.path(clip(_front(mv["stud"])), *SKC, 0.9, op)
    for k in ("ringP", "ringG", "ringE"):
        f.path(clip(_front(S[k])), *RINGC, 0.8, op)


def draw_assembly():
    sc = _scenes()
    f = K.Fig(1000, 960)
    f.text(20, 28, f"{NO:03d} 스스로 뒤집히는 운동 — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "앞에서 본 모습. 빗금 = 출력 부품, 갈색 = 꼬치, 청록 = 멈춤 고리. 아래 다섯 칸은 손잡이를 한쪽으로만 돌릴 때 차례로 보이는 자세예요.", "s", "start", px=True)
    lx = 20
    for key, nm in (("bracket", "받침"), ("rotor", "구동 베벨"), ("bevel", "옆 베벨 둘"), ("tube", "가로축 통·피니언"), ("clutch", "클러치"),
                    ("wheel", "큰 바퀴"), ("crank", "꺾쇠"), ("rod", "연결 막대"), ("fork", "포크"), ("lever", "추 레버")):
        fill, line = COL[key]
        f.raw(f'<rect x="{lx}" y="62" width="14" height="11" fill="{fill}" stroke="{line}" stroke-width="1"/>')
        f.text(lx + 19, 71, nm, "s", "start", px=True)
        lx += 30 + 11 * len(nm)
    # ── 크게 ──
    st = sc["push"]
    f.at(628, 692, 4.0)
    f.board(cols=("A", "N"), rows=(1, 13))
    _draw_scene(f, st)
    f.arc_arrow(XD, CR_Y1 + 3, 14.0, 200, 250)
    L, R = -119, 41
    kb = knob_skewer(st["theta"]).bounding_box()
    f.label((kb[0] + kb[3]) / 2, CR_Y1 + 6, L, 150, "손잡이(반시계로만)", "end", "s")
    f.label(XD - 5, ARM_YC, L, 138, "받침 위 팔", "end", "s")
    f.label(XD - 22, YA_BACK - 4, L, 126, "구동 베벨", "end", "s")
    f.label(-84, Y0 + 8, L, 114, "왼쪽 베벨", "end", "s")
    f.label(-93, Y0 - 4, L, 102, "왼쪽 기둥", "end", "s")
    f.label(XD - TRAVEL - 6, Y0 - R_CL + 3, L, 90, "클러치", "end", "s")
    f.label(XP + 2, YP + 13, L, 78, "포크(추 레버 뒤)", "end", "s")
    f.label(XP - 6, YP + 4, L, 40, f"흔들 축 {HOLE_P}", "end", "s")
    lev = at_lever(lever_local(), st["phi"]).bounding_box()
    f.label((lev[0] + lev[3]) / 2 - 4, lev[4] - 8, L, 60, f"추 레버(동전 {N_COIN}개)", "end", "s")
    f.label(-44, Y0 + 8, R, 150, "오른쪽 베벨", "start", "s")
    f.label(CP0 + 2, CP_Y0 + 3, R, 138, "오른쪽 받침판", "start", "s")
    f.label(XE - 15, Y0 + 2, R, 126, "피니언(통과 한 몸)", "start", "s")
    f.label(XE + 14, YE + 12, R, 114, f"큰 바퀴 {HOLE_E}", "start", "s")
    sx, sy = stud_xy(st["eps"])
    f.label(sx, sy, R, 102, "스터드", "start", "s")
    rx, ry = r_of(psi_of(st["phi"]))
    f.label(XG + 6, YG + 3, R, 78, f"꺾쇠 {HOLE_G}", "start", "s")
    f.label(rx, ry, R, 54, "연결 막대", "start", "s")
    # ── 다섯 자세 ──
    win = box(-104, 22, 36, 148)
    names = ("1. 앞으로", "2. 스터드가 추를 세움", "3. 꼭대기를 넘음", "4. 클러치가 옮겨 감", "5. 거꾸로")
    notes = (("왼쪽 베벨에 물림", "큰 바퀴 반시계"), ("추 레버가 일어서요", "원호 홈이 포크를 지나쳐요"), ("추가 혼자 넘어가요", "꺾쇠는 스터드에서 떨어져요"),
             ("홈 끝이 포크를 당겨", "오른쪽 베벨에 물림"), ("손잡이는 같은 쪽", "큰 바퀴 시계"))
    keys = ("run", "push", "top", "land", "back")
    sc_ = 1.3
    for k in range(5):
        stk = sc[keys[k]]
        cx = 14 + 194 * k
        f.at(cx + 104 * sc_, 778 + 148 * sc_, sc_)
        f.text(cx + 91, 730, names[k], "t", px=True)
        f.text(cx + 91, 748, notes[k][0], "s", px=True)
        f.text(cx + 91, 764, notes[k][1], "s", px=True)
        f.path(win, "#ffffff", "#cbd5e1", 0.8)
        _draw_scene(f, stk, win, light=True)
        if keys[k] in ("run", "back"):
            a0, a1 = (10, 60) if keys[k] == "run" else (60, 10)
            f.arc_arrow(XE, YE, 24.0, a0, a1)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 스스로 뒤집히는 운동 조립")


def draw_parts():
    f = K.Fig(1000, 1010)
    f.text(20, 28, f"{NO:03d} 스스로 뒤집히는 운동 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    def side(m):
        return K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))

    def cen(g):
        b = g.bounds
        return affinity.translate(g, -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)

    def show(cx, cy, s, g, t, sub=None):
        g = cen(g)
        f.at(cx, cy, s)
        b = g.bounds
        title(cx, cy - s * b[3] - 14, t)
        f.printed(g)
        if sub:
            f.text(cx, cy - s * b[1] + 16, sub, "s", px=True)
        return b
    # 1단
    b = show(130, 200, 1.6, _front(bracket_asm()), "받침: 앞모습(넓은 판이 바닥)", f"너비 {RP1 - PL0:g}, 높이 {bracket_asm().bounding_box()[4] - bracket_asm().bounding_box()[1]:.0f}")
    b = show(330, 200, 1.6, side(tf(bracket_asm(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])), "받침: 옆모습", f"기둥 높이 {PL_Z1:g}, 오른쪽 받침판 {CP_Z1:g}")
    rp = rotor_print()
    b = show(500, 200, 2.0, side(rp), "도는 몸: 옆모습(뽑는 자세)", f"구동 베벨 이 {Z_DRV}개, 굴대 지름 {SHAFT_D:g}")
    sp = side_print()
    b = show(680, 200, 2.4, _front(sp), "옆 베벨: 위에서 (2개)", f"이 {Z_BC}개, 턱 {NJ}개, 턱 높이 {HD:g}")
    b = show(870, 200, 2.4, side(sp), "옆 베벨: 옆모습", f"높이 {sp.bounding_box()[5]:.1f}")
    # 2단
    tp = tube_print()
    b = show(90, 520, 2.2, side(tp), "가로축 통: 옆모습", f"길이 {tp.bounding_box()[5]:.1f}")
    f.text(90, 545 + 2.2 * 45, f"피니언 이 {Z_PIN}개, 납작 면 사이 {2 * TUBE_F:g}", "s", px=True)
    cp = clutch_print()
    b = show(250, 480, 3.0, side(cp), "클러치: 옆모습(뽑는 자세)", f"길이 {2 * X_T:g}, 몸 지름 {2 * R_CL:g}")
    b = show(400, 480, 3.0, _front(cp), "클러치: 위에서", f"턱 {NJ}개씩 양 끝")
    wp = wheel_print()
    b = show(590, 480, 2.2, _front(wp), "큰 바퀴: 위에서(앞면이 바닥)", f"이 {Z_E}개, 바깥 지름 {wp.bounding_box()[3] - wp.bounding_box()[0]:.1f}")
    b = show(800, 480, 2.2, side(wp), "큰 바퀴: 옆모습", f"높이 {wp.bounding_box()[5]:.1f}")
    # 3단
    gp = crank_g_print()
    b = show(120, 820, 2.0, _front(gp), "꺾쇠: 위에서(위 팔 앞면이 바닥)", f"위 팔 {ARM_L:.0f}, 아래 팔 {C_G:g}")
    b = show(300, 820, 2.4, _front(rod_print()), "연결 막대", f"핀 사이 {LR:.1f}")
    b = show(450, 820, 2.0, _front(fork_print()), "포크", f"축에서 끝 핀까지 {R_F:g}")
    b = show(650, 820, 2.0, _front(lever_print()), "추 레버: 위에서", f"주머니 지름 {2 * POCKET_R:g}, 깊이 {POCKET_H:.1f}")
    b = show(870, 820, 2.0, _front(lid_print()), "뚜껑", f"두께 {LID_T:g}")
    rows_ = [f"꼬치 자르기: {CUT_LIST}.",
             f"멈춤 고리 2 mm 4개. 더 살 것: 100원 동전 {N_COIN}개.",
             "뽑을 부품 11가지(옆 베벨만 2개). 도는 몸과 가로축 통만 서포트를 켜요."]
    for i, ln in enumerate(rows_):
        f.text(30, 950 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 스스로 뒤집히는 운동 부품")


def draw_steps():
    sc = _scenes()
    st = sc["run"]
    S = statics()
    mv = movers(st)
    fr = {k: _front(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    base = box(-110, 5.5, 40, K.BASE_TOP)
    fix1 = [HOLE_FIX, HOLE_FIXR, HOLE_FIXD, HOLE_P, HOLE_E]
    o1 = [base, fr["bracket"]]
    o2 = o1 + [fr["rotor"], fr["pin"], fr["knob"]]
    o3 = o2 + [fr["bevelB"], fr["bevelC"], fr["tube"], fr["clutch"], fr["skAx"]]
    o4 = o3 + [fr["wheel"], fr["ringE"], fr["stud"]]
    o5 = o4 + [fr["fork"], fr["rod"], fr["crankG"], fr["ringG"]]
    o6 = o5 + [fr["ringP2"], fr["lever"], fr["lid"], fr["ringP"]]
    steps = [
        dict(cap=f"받침을 대고 고정 꼬치 셋을 {HOLE_FIX}·{HOLE_FIXR}·{HOLE_FIXD} 로, 긴 꼬치를 {HOLE_P}·{HOLE_E} 로 뒤에서 밀어 넣어요.",
             new=[fr["bracket"]], old=[base], sk=fix1),
        dict(cap=f"도는 몸을 앞에서 밀어 굴대를 위 팔 홈에 넣고 {PIN_LEN} mm 꼬치로 막아요. 손잡이 꼬치를 꽂아요.",
             new=[fr["rotor"], fr["pin"], fr["knob"]], old=o1, sk_old=fix1),
        dict(cap="통에 오른쪽 베벨·클러치·왼쪽 베벨을 끼워 아래에서 올려 물리고, 가로 꼬치를 왼쪽 기둥부터 밀어 넣어요.",
             new=[fr["bevelB"], fr["bevelC"], fr["tube"], fr["clutch"], fr["skAx"]], old=o2, sk_old=fix1,
             arrows=[(-60, 52, -60, 64), (-112, Y0, -100, Y0)]),
        dict(cap=f"큰 바퀴를 {HOLE_E} 꼬치에 앞에서 끼워 피니언과 맞물리고 고리를 끼워요. 스터드 꼬치를 꽂아요.",
             new=[fr["wheel"], fr["ringE"], fr["stud"]], old=o3, sk_old=fix1),
        dict(cap=f"포크·연결 막대를 놓고, {HOLE_G} 에 꼬치를 넣어 꺾쇠를 끼우며 막대 핀을 꺾쇠 구멍에 넣어요. 고리를 끼워요.",
             new=[fr["fork"], fr["rod"], fr["crankG"], fr["ringG"]], old=o4, sk_old=fix1, sk=[HOLE_G]),
        dict(cap=f"{HOLE_P} 에 뒤 고리, 추 레버, 동전 {N_COIN}개, 뚜껑과 못 둘, 앞 고리를 차례로 끼워요.",
             new=[fr["ringP2"], fr["lever"], fr["lid"], fr["ringP"]], old=o5, sk_old=fix1 + [HOLE_G]),
        dict(cap="손잡이를 위에서 보아 반시계로만 돌려요. 손잡이를 한 바퀴 조금 넘게 돌릴 때마다 추가 넘어가며 큰 바퀴가 거꾸로 돌아요.",
             old=o6, sk_old=fix1 + [HOLE_G], spin=[(XD, CR_Y1 + 3, 14.0, 200, 250)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 스스로 뒤집히는 운동 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "N"), rows=(1, 13), turn=0, per_row=4, pw=240,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    S = statics()
    mv = movers(_scenes()["run"])
    return dict(
        turn=0,
        view=dict(az=-30, el=20, zoom=1.3),
        steps=[
            dict(text=GUIDE["steps"][0], add=[]),
            dict(text=GUIDE["steps"][1],
                 add=[dict(kind="print", file="087-bracket.stl", solid=S["bracket"]),
                      dict(kind="skewer", len=SK_FIXA, at=HOLE_FIX, solid=S["skFixA"]),
                      dict(kind="skewer", len=SK_FIXR, at=HOLE_FIXR, solid=S["skFixR"]),
                      dict(kind="skewer", len=SK_FIXD, at=HOLE_FIXD, solid=S["skFixD"]),
                      dict(kind="skewer", len=SK_P, at=HOLE_P, solid=S["skP"]),
                      dict(kind="skewer", len=SK_E, at=HOLE_E, solid=S["skE"])]),
            dict(text=GUIDE["steps"][2],
                 add=[dict(kind="print", file="087-rotor.stl", solid=mv["rotor"]),
                      dict(kind="skewer", len=PIN_LEN, solid=S["pin"]),
                      dict(kind="skewer", len=KNOB_LEN, solid=mv["knob"])]),
            dict(text=GUIDE["steps"][3],
                 add=[dict(kind="print", file="087-bevel-side.stl", solid=mv["bevelC"]),
                      dict(kind="print", file="087-clutch.stl", solid=mv["clutch"]),
                      dict(kind="print", file="087-bevel-side.stl", solid=mv["bevelB"]),
                      dict(kind="print", file="087-tube.stl", solid=mv["tube"]),
                      dict(kind="skewer", len=SK_AX, solid=S["skAx"])]),
            dict(text=GUIDE["steps"][4],
                 add=[dict(kind="print", file="087-wheel.stl", solid=mv["wheel"]),
                      dict(kind="ring", t=2, solid=S["ringE"]),
                      dict(kind="skewer", len=STUD_LEN, solid=mv["stud"])]),
            dict(text=GUIDE["steps"][5],
                 add=[dict(kind="print", file="087-fork.stl", solid=mv["fork"]),
                      dict(kind="print", file="087-rod.stl", solid=mv["rod"]),
                      dict(kind="skewer", len=SK_G, at=HOLE_G, solid=S["skG"]),
                      dict(kind="print", file="087-crank.stl", solid=mv["crankG"]),
                      dict(kind="ring", t=2, solid=S["ringG"])]),
            dict(text=GUIDE["steps"][6],
                 add=[dict(kind="ring", t=2, solid=S["ringP2"]),
                      dict(kind="print", file="087-lever.stl", solid=mv["lever"]),
                      dict(kind="ring", t=2, solid=S["ringP"])]),
            dict(text=GUIDE["steps"][7],
                 add=[dict(kind="buy", label=f"100원 동전 {N_COIN}개(쌓아서)", solid=mv["coins"]),
                      dict(kind="print", file="087-lid.stl", solid=mv["lid"]),
                      dict(kind="skewer", len=PEG_LEN, solid=mv["peg0"]),
                      dict(kind="skewer", len=PEG_LEN, solid=mv["peg1"])]),
            dict(text=GUIDE["steps"][8], add=[]),
        ],
    )
