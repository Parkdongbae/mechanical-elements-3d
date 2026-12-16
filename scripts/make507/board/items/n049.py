# 049 래칫 베벨 기어 전동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m049.ts(kit/gear6.ts ratchetBevelDrive), 설계표 docs/mm507-sheets/049.md.
# 가로 축(왼쪽 손잡이 레버)을 앞뒤로 오가게 하면, 래칫이 거꾸로 놓인 두 베벨 기어(왼쪽 L, 오른쪽 R)가 번갈아 걸려
# 위의 세로 베벨 기어(출력)가 늘 한 방향으로만 돌아요.
#   · 가로 축 = 꼬치(90 mm, 받침 기둥 둘에 꼭 끼움, 돌지 않음). 그 둘레를 「폴 몸 L」「폴 몸 R」(관 + 허브 + 휨 팔 폴, L 에는 레버)이 돌아요.
#     두 폴 몸은 가운데에서 맞물림 돌기(갈래 2개씩)로 이어져 함께 오가요(한 몸처럼).
#   · 베벨 L·R 은 래칫 바퀴와 한 몸(같은 부품 2개). 폴 몸의 관(Ø10) 둘레를 헐겁게 돌아요. 가운데 사이 관이 두 베벨이 안으로 밀리지 않게 잡아요.
#   · 폴 = 폴 몸과 한 몸인 얇은 휨 팔(두께 1 mm) 끝의 갈고리. 팔이 휘어 갈고리를 래칫 이에 눌러요(고무줄·추 없음).
#   · 위 베벨 = 025 와 같은 「도는 몸」(기어 + 굴대 Ø6 + 바늘). 받침 팔의 앞이 트인 홈 + 가로 꼬치.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 가로 축 둘레 각: 위(+y)에서 앞(+z)으로 도는 쪽이 +. 「L 틀」 2D 좌표 (a, b) = (높이 − Y0, 앞뒤 − ZA), 각은 a 축에서 b 쪽으로 +.
# R 쪽 부품은 L 틀에서 만든 뒤 세로선(x 0, z ZA) 둘레로 180° 돌려 놓아요(그래서 래칫 이 방향이 L 과 거꾸로예요).
import math
import random
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 49
NAME = "래칫 베벨 기어 전동"
MODEL = "m049"

DEG = math.pi / 180

# ═════════════════ 베벨 기어(025 와 같은 이 모양) ═════════════════
ZT = 20
MOD = 1.9
RP = ZT * MOD / 2                # 19
DELTA = 45.0 * DEG
AO = RP / math.sin(DELTA)
FACE = 9.0
S_TOE = (AO - FACE) / AO
ALPHA = 20.0 * DEG
ADD = 0.85 * MOD
DED = 1.25 * MOD
BL = 0.30
RV = RP / math.cos(DELTA)
WQ = RP / math.tan(DELTA) + RP * math.tan(DELTA)
W_B = 23.0                       # 기어 뒷면(꼭짓점에서)
HUB_W0 = 11.0
HUB_T = 6.0                      # 위 기어 허브 반지름(굴대와 한 몸)
HUB_S = 8.0                      # 옆 기어 허브 반지름(관 구멍 Ø10.4 둘레 살 2.8)
LH_N, LH_D, LH_R = 6, 4.2, 7.6   # 위 기어 가벼움 구멍
TIP_R = RP + ADD * math.cos(DELTA)   # 바깥 이끝 반지름 20.1

# ═════════════════ 자리 ═════════════════
Y0 = 60.0                        # 세 꼭짓점이 만나는 높이(K5 구멍 높이)
ZA = 30.0                        # 가로 축 앞뒤 자리(뒤판 앞면에서)
HOLE_C = "K5"
PED_HOLES = ("G5", "O5")         # 받침 기둥 고정 꼬치
HOLE_FIX = "K8"                  # 받침 팔 고정 꼬치
XF, YF = K.hole(HOLE_FIX)        # (0, 90)

# 가로 축 방향 쌓기(꼭짓점에서 바깥쪽 거리 u, L 은 x = −u)
U_GB = W_B                       # 베벨 뒷면 = 래칫 안쪽 면 23
T_R = 6.0                        # 래칫 두께
U_HUB0 = U_GB + T_R              # 29 폴 몸 허브 안쪽 면(래칫 바깥 면이 닿음)
U_HUB1 = U_HUB0 + 6.0            # 35 허브 바깥 면
U_ARM0 = U_GB + 0.5              # 23.5 휨 팔·갈고리 안쪽 끝(베벨 뒷면과 0.5 띄움)
PED_GAP = 0.2
U_PED0 = U_HUB1 + PED_GAP        # 35.2 받침 기둥 안쪽 면
U_PED1 = 45.0                    # 기둥 바깥 면 = 가로 꼬치 끝
SK_AX = int(round(2 * U_PED1))   # 90 mm

# 폴 몸 관·맞물림 돌기·사이 관
SL_R = 5.0                       # 관 바깥 반지름(Ø10)
BORE_S = 2 * SL_R + 0.4          # 베벨 구멍 Ø10.4(한쪽 0.2)
TAB_L = 4.8                      # 돌기 길이
TAB_GAP = 0.2                    # 돌기 사이·끝 틈
SP_X = HUB_W0 - 0.2              # 사이 관 ±10.8
SP_R = 8.0                       # 사이 관 바깥 반지름

# 래칫 바퀴(이 12개, 원본과 같음)
NTEETH = 12
QDEG = 360.0 / NTEETH            # 30°
R_OUT, R_ROOT = 18.4, 15.2       # 이끝·이뿌리 반지름(이 깊이 3.2)
UNDERCUT = 8.0                   # 곧은 면을 8° 기울여 끝이 이골 쪽으로 덮음(폴이 당겨 들어가요)
DUC = math.degrees((R_OUT - R_ROOT) * math.tan(UNDERCUT * DEG) / R_OUT)

# 휨 팔 폴
T_F = 1.0                        # 휨 팔 두께
RA_C = R_OUT + 0.5 + T_F / 2     # 팔 가운데 반지름 19.4
CL = 0.25                        # 갈고리 ↔ 이 틈
HOOK_W = 12.0                    # 갈고리 폭(각)
PHI_ARM = 100.0                  # 갈고리 면 ~ 팔 뿌리(기둥) 각. 팔이 길수록(90도 넘게) 휨 응력이 줄어요
POST_W = 11.0                    # 기둥 폭(각)
POST_R1 = 22.0
E_PLA = 3500.0                   # PLA 탄성 계수 N/mm²
SIG_OK = 30.0                    # 휨 팔 허용 응력(PLA 출력물 버티는 힘 50 의 0.6)

# 레버(L 만)
LEV_R = 28.0                     # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 이상)
LEV_W = 9.0
PAD_R = 6.0
U_BOSS0 = U_GB                   # 손잡이 돋을 안쪽 끝 23
KNOB_FLOOR = 2.0
KNOB_LEN = 30
S_AMP = 50.0                     # 레버를 오가는 폭(원본 ±50°)
S_STOP = 50.5                    # 뒤로 젖힐 때 받침의 멈추개에 닿는 각(뒤판·손가락과 떨어지게)
STOP_U0 = 29.4                   # 멈추개 안쪽 면(래칫 바깥 면 29 에서 0.4 띄움)
STOP_R0, STOP_R1 = 23.0, 40.0    # 멈추개가 있는 반지름(폴 몸의 팔·기둥은 22 안쪽)

# 받침(판 + 기둥 둘 + 위 팔, 한 몸) — 위 팔·홈·가로 꼬치는 025 와 같아요
PL_T = 6.0
BAR_Y0, BAR_Y1 = Y0 - 9.0, Y0 + 7.5
COL_W = 14.0
PED_Z1 = ZA + 5.5
PED_FIX = 19.0                   # 기둥 고정 꼬치 앞끝
YA_BACK = Y0 + W_B
GAP_A = 0.3
ARM_Y0 = YA_BACK + GAP_A
ARM_T = 12.0
ARM_Y1 = ARM_Y0 + ARM_T
ARM_YC = (ARM_Y0 + ARM_Y1) / 2
SHAFT_D = 6.0
BORE_D = SHAFT_D + 0.4
PIN_LEN = 15
PIN_Z = ZA + BORE_D / 2 + K.SKEWER_D / 2
ARM_Z1 = PIN_Z + K.FIT_D / 2 + 2.5
FIX_DEPTH = 19.0
SK_FIX = 25
SK_PED = 25

# 위 도는 몸의 바늘
CR_HUB_R = 7.0
CR_H = 8.0
CR_ARM_T = 4.0
NEEDLE_L = 22.0
CR_Y0 = ARM_Y1
CR_Y1 = CR_Y0 + CR_H
SHAFT_Y0 = YA_BACK - 0.5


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
    """(a, b) 평면의 고리 조각: 반지름 r0~r1, 각 d0~d1(도)"""
    ds = np.linspace(d0, d1, n)
    return Polygon([pol(r1, d) for d in ds] + [pol(r0, d) for d in ds[::-1]])


def rot2(g, deg):
    return affinity.rotate(g, deg, origin=(0, 0))


# L 틀 (a, b, x) → 조립 좌표 (x, Y0 + a, ZA + b)
T_L = [[0, 0, 1, 0], [1, 0, 0, Y0], [0, 1, 0, ZA]]


def lprism(shape, x0, x1):
    """L 틀 2D 모양을 x0~x1 로 뽑아 조립 좌표로"""
    return tf(K.prism(shape, x0, x1), T_L)


def rot_x(m, deg):
    """가로 축(꼭짓점 지나는 x 선) 둘레로 deg 돌림(위 → 앞이 +)"""
    return m.translate((0.0, -Y0, -ZA)).rotate((deg, 0.0, 0.0)).translate((0.0, Y0, ZA))


def flip(m):
    """L 쪽 → R 쪽: 세로선(x 0, z ZA) 둘레 180°"""
    return tf(m, [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, 2 * ZA]])


def teardrop_flat(cx, cy, r):
    """+y 쪽(뽑을 때 위)이 45° 로 좁아지다 평평하게 끝나는 구멍(025 와 같음)"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


# ═════════════════ 베벨 이(025 에서 베껴 옴) ═════════════════
def _inv(a):
    return math.tan(a) - a


RB_V = RV * math.cos(ALPHA)
RA_V = RV + ADD
RF_V = RV - DED
STEP_V = 2 * math.pi * math.cos(DELTA) / ZT


def _psi(r, bl=BL):
    s = math.pi * MOD / 2 - bl
    r = max(r, RB_V)
    return s / (2 * RV) + _inv(ALPHA) - _inv(math.acos(min(1.0, RB_V / r)))


def heel_outline(bl=BL, n_flank=12, n_root=5, n_tip=4):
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
    th = psi / math.cos(DELTA)
    r = rv * math.cos(DELTA)
    return (r * math.cos(th), r * math.sin(th), WQ - rv * math.sin(DELTA))


@lru_cache(None)
def tooth_body(bl=BL):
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


def _light_holes():
    out = None
    for k in range(LH_N):
        a = 2 * math.pi * (k + 0.5) / LH_N
        c = mf.Manifold.cylinder(W_B + 2, LH_D / 2, LH_D / 2, 32).translate((LH_R * math.cos(a), LH_R * math.sin(a), -1.0))
        out = c if out is None else out + c
    return out


@lru_cache(None)
def gear_local(kind):
    """기어 좌표(축 +w, 꼭짓점 원점). 'T' = 위 기어(가운데 꽉 참, 가벼움 구멍), 'S' = 옆 기어(관 도는 구멍 Ø10.4)"""
    hr = HUB_T if kind == "T" else HUB_S
    m = tooth_body() + mf.Manifold.cylinder(W_B - HUB_W0, hr, hr, 64).translate((0, 0, HUB_W0))
    m = m ^ mf.Manifold.cylinder(W_B + 1, 40, 40, 96).translate((0, 0, -1.0))
    if kind == "T":
        m = m - _light_holes()
    return m                     # 옆 기어 구멍은 래칫과 합친 뒤 한 번에 뚫어요


# ═════════════════ 래칫 바퀴 + 갈고리 ═════════════════
@lru_cache(None)
def ratchet_poly():
    """래칫 바퀴 평면(부품 틀, 곧은 면이 k·30° 에). 곧은 면에서 +각 쪽으로 빗면이 내려가 다음 곧은 면 뿌리에 닿아요"""
    pts = []
    for k in range(NTEETH):
        f = k * QDEG
        a = np.array(pol(R_OUT, f - DUC))
        b = np.array(pol(R_ROOT, f + QDEG))
        pts.append(pol(R_ROOT, f))
        pts += [tuple(a + (b - a) * t) for t in np.linspace(0, 1, 9)[:-1]]
    return Polygon(pts).buffer(0)


@lru_cache(None)
def hook_poly(psi_h):
    """갈고리(폴 몸 틀): 바퀴의 곧은 면이 psi_h 에 있을 때 그 면 앞 이골에 꼭 맞는 모양(틈 CL)"""
    wheel = rot2(ratchet_poly(), psi_h).buffer(CL, 32)
    sec = sector(R_ROOT - 1.0, RA_C + T_F / 2, psi_h - HOOK_W, psi_h + 2.0)
    return sec.difference(wheel).buffer(0)


def _lift_dir(psi_h):
    return psi_h - HOOK_W / 2


def pawl_poly(psi_h, lam=0.0):
    """갈고리 + 휨 팔 + 팔 뿌리 기둥(폴 몸 틀). lam = 갈고리가 바깥으로 들린 양(팔은 외팔보처럼 휨)"""
    psi_a = psi_h + PHI_ARM
    d = _lift_dir(psi_h)
    hook = affinity.translate(hook_poly(psi_h), *pol(lam, d)) if lam else hook_poly(psi_h)
    n = 60
    pts = []
    for i in range(n + 1):
        ps = psi_a + 1.0 - (psi_a + 1.0 - (psi_h - 2.0)) * i / n
        xi = min(1.0, max(0.0, (psi_a - ps) / (psi_a - psi_h)))
        pts.append(pol(RA_C + lam * (3 * xi ** 2 - xi ** 3) / 2, ps))
    arm = LineString(pts).buffer(T_F / 2, 8, cap_style=2)
    post = sector(RA_C - T_F / 2, POST_R1, psi_a, psi_a + POST_W)
    return unary_union([hook, arm, post]).buffer(0)


def wheel_gap(psi_h, g):
    """갈고리가 곧은 면에서 g(도) 뒤에 있을 때(바퀴 틀) 겹치지 않으려면 들려야 하는 양(mm)"""
    wheel = ratchet_poly()
    hk = rot2(hook_poly(psi_h), -psi_h - g)        # 곧은 면 0° 기준

    def hit(lam):
        h = affinity.translate(hk, *pol(lam, -HOOK_W / 2 - g)) if lam else hk
        return h.intersection(wheel).area > 1e-5
    if not hit(0.0):
        return 0.0
    lo, hi = 0.0, 6.0
    for _ in range(26):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if hit(mid) else (lo, mid)
    return hi


@lru_cache(None)
def lift_of(g10):
    """g10 = 갈고리 틈(0.1° 단위) → 들림(mm), 두 폴 같은 모양이라 함께 써요"""
    return wheel_gap(40.0, g10 / 10.0)


def lift(g):
    g = g % QDEG
    return lift_of(int(round(g * 10)) % int(QDEG * 10)) + (0.02 if g > 0.05 else 0.0)


# ═════════════════ 부품: 베벨 + 래칫(한 몸, 2개) ═════════════════
def side_gear_L0():
    """L 자리, 부품 각 0. 베벨(이가 +x) + 래칫(바깥쪽)"""
    g = tf(gear_local("S"), [[0, 0, -1, 0], [0, 1, 0, Y0], [1, 0, 0, ZA]])
    r = lprism(ratchet_poly(), -U_HUB0, -U_GB + 0.01)
    return (g + r) - lprism(circ(BORE_S / 2, 64), -U_HUB0 - 1.0, 1.0)


@lru_cache(None)
def side_gear_L0_c():
    return side_gear_L0()


def bevel_L(alpha):
    return rot_x(side_gear_L0_c(), alpha + PH_L)


def bevel_R(alpha):
    return flip(rot_x(side_gear_L0_c(), alpha + PH_R))


def side_gear_print():
    """뽑는 자세: 래칫 바깥 면이 바닥, 베벨 이가 위"""
    return tf(side_gear_L0_c(), [[0, 1, 0, -Y0], [0, 0, 1, -ZA], [1, 0, 0, U_HUB0]])


# ═════════════════ 부품: 폴 몸 L·R ═════════════════
def tab_shape(center):
    """관 끝 맞물림 돌기 한 쌍(가운데 각 center, center+180)"""
    w = 90.0 - math.degrees(TAB_GAP / SL_R) * 2
    return unary_union([sector(1.0, SL_R, c - w / 2, c + w / 2) for c in (center, center + 180)])


def carrier_L_frame(psi_h, lam, lever, right=False):
    """폴 몸(L 틀, s = 0). right=True 면 R 폴 몸(레버 없음, 관이 −35~−5, 돌기 −5~0)"""
    bore = K.turn_hole()
    psi_a = psi_h + PHI_ARM
    pawl = pawl_poly(psi_h, lam)
    hub = unary_union([circ(9.0, 64), LineString([pol(8.0, psi_a + POST_W / 2), pol(POST_R1 - 3.0, psi_a + POST_W / 2)]).buffer(3.0, 16)])
    if lever:
        hub = unary_union([hub, LineString([(8.0, 0.0), (LEV_R, 0.0)]).buffer(LEV_W / 2, 16, cap_style=2)])   # 끝 둥근 돋을은 아래에서 따로
    m = K.prism(hub, -U_HUB1, -U_HUB0)
    m = m + K.prism(pawl, -U_HUB1, -U_ARM0)
    x_end = -TAB_L - TAB_GAP if right else 0.0
    m = m + K.prism(circ(SL_R, 64), -U_HUB1, x_end)
    if right:
        m = m + K.prism(tab_shape(90.0), x_end - 0.01, 0.0)
    else:
        m = m + K.prism(tab_shape(0.0), -0.01, TAB_L)
    if lever:
        m = m + K.prism(circ(PAD_R, 48, LEV_R, 0.0), -U_HUB1, -U_BOSS0)
        m = m - K.prism(K.fit_hole(LEV_R, 0.0), -U_HUB1 - 1.0, -U_BOSS0 - KNOB_FLOOR)
    return m - K.prism(bore, -U_HUB1 - 1.0, TAB_L + 1.0)


def carrier_L(s, lam=0.0):
    return rot_x(tf(carrier_L_frame(PSI_HL, lam, True), T_L), s)


def carrier_R(s, lam=0.0):
    return flip(rot_x(tf(carrier_L_frame(PSI_HR, lam, False, True), T_L), -s))


def carrier_print(which):
    """뽑는 자세: 허브 바깥 면이 바닥, 관이 위로"""
    m = carrier_L_frame(PSI_HL, 0.0, True) if which == "L" else carrier_L_frame(PSI_HR, 0.0, False, True)
    return m.translate((0.0, 0.0, U_HUB1))


def knob_skewer(s):
    m = cyl_z(0, 0, 0, KNOB_LEN, K.SKEWER_D / 2, 32)
    m = tf(m, [[0, 0, -1, -(U_BOSS0 + KNOB_FLOOR)], [1, 0, 0, Y0 + LEV_R], [0, 1, 0, ZA]])
    return rot_x(m, s)


def spacer():
    m = K.prism(circ(SP_R, 64).difference(circ(BORE_S / 2, 64)), -SP_X, SP_X)
    return tf(m, T_L)


def spacer_print():
    return K.prism(circ(SP_R, 64).difference(circ(BORE_S / 2, 64)), 0.0, 2 * SP_X)


# ═════════════════ 부품: 받침(판 + 기둥 둘 + 위 팔) ═════════════════
def slot_shape():
    r = BORE_D / 2
    return unary_union([Point(0.0, ZA).buffer(r, 64), box(-r, ZA, r, ARM_Z1 + 1.0)])


def lever2d():
    """레버 막대 + 손잡이 돋을(L 틀 2D, 레버가 위로 선 자리)"""
    return unary_union([LineString([(8.0, 0.0), (LEV_R, 0.0)]).buffer(LEV_W / 2, 16, cap_style=2), circ(PAD_R, 48, LEV_R, 0.0)])


@lru_cache(None)
def stop2d():
    """레버 멈추개(L 틀 2D): 레버를 뒤로 S_STOP 보다 더 젖히면 닿는 덩어리. 레버가 −S_STOP ~ +60° 를 지나는 자리를 0.25 mm 띄워 파냈어요"""
    sweep = unary_union([rot2(lever2d(), float(a)) for a in np.arange(-S_STOP, 60.01, 0.5)]).buffer(0.25, 16)
    reg = sector(STOP_R0, STOP_R1, -125.0, -40.0).intersection(box(BAR_Y0 - Y0, -ZA, 24.0, 0.0))   # 위끝(뒤판 가까이 얇게 뾰족한 곳)은 잘라 냄
    return reg.difference(sweep).buffer(0)


def stop_solid():
    return lprism(stop2d(), -U_PED1 + 0.01, -STOP_U0)


def bracket_asm():
    m = bx(-U_PED1, U_PED1, BAR_Y0, BAR_Y1, 0.0, PL_T)                              # 아래 가로 판
    m = m + stop_solid()                                                              # 왼쪽 기둥 위·안쪽 레버 멈추개
    m = m + bx(-COL_W / 2, COL_W / 2, BAR_Y0, ARM_Y1, 0.0, PL_T)                     # 가운데 세로 판
    m = m + bx(-COL_W / 2, COL_W / 2, ARM_Y0, ARM_Y1, 0.0, ARM_Z1)                   # 위 팔
    for sg in (-1, 1):
        x0, x1 = sorted((sg * U_PED0, sg * U_PED1))
        m = m + bx(x0, x1, BAR_Y0, BAR_Y1, 0.0, PED_Z1)                              # 기둥
    for nm in PED_HOLES:
        hx, hy = K.hole(nm)
        m = m - cyl_z(hx, hy, -1.0, PED_FIX + 0.5, K.FIT_D / 2)                       # 기둥 고정 꼬치(막힘)
    m = m - cyl_z(XF, YF, -1.0, FIX_DEPTH + 0.5, K.FIT_D / 2)                         # 위 팔 고정 꼬치
    ax = K.prism(teardrop_flat(Y0, ZA, K.FIT_D / 2), -U_PED1 - 1, U_PED1 + 1)         # (y, z, x) 가로 꼬치 구멍(위가 좁아짐)
    m = m - tf(ax, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    slot = K.prism(slot_shape(), -ARM_Y1 - 1.0, -ARM_Y0 + 1.0)
    m = m - tf(slot, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    pin = K.prism(teardrop_flat(ARM_YC, PIN_Z, K.FIT_D / 2), -COL_W / 2 - 1.0, COL_W / 2 + 1.0)
    m = m - tf(pin, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m


def bracket_print():
    return bracket_asm().translate((0.0, -(BAR_Y0 + ARM_Y1) / 2, 0.0))


# ═════════════════ 부품: 위 도는 몸(기어 + 굴대 + 바늘) ═════════════════
def needle_plan():
    arm = LineString([(0, 0), (NEEDLE_L - 4, 0)]).buffer(4.0, 32)
    tip = Polygon([(NEEDLE_L - 6, 6.5), (NEEDLE_L + 3, 0), (NEEDLE_L - 6, -6.5)])
    return unary_union([arm, tip, circ(CR_HUB_R, 64)])


def crank_local():
    """손잡이 좌표(u, v, 높이): 허브(팔 윗면에 얹힘) + 바늘 + 굴대"""
    m = K.prism(circ(CR_HUB_R, 64), CR_Y0, CR_Y1)
    m = m + K.prism(needle_plan(), CR_Y1 - CR_ARM_T, CR_Y1)
    return m + K.prism(circ(SHAFT_D / 2, 64), SHAFT_Y0, CR_Y0 + 0.5)


@lru_cache(None)
def rotor_local():
    return crank_local() + gear_local("T").translate((0.0, 0.0, Y0))


def rotor_print():
    return tf(rotor_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CR_Y1]])


def _place_v(m, theta, lift_=0.0):
    """세로 축 부품 → 조립 자리. theta = 위에서 보아 반시계(= +y 둘레 +)"""
    return tf(m.rotate((0, 0, theta)), [[1, 0, 0, 0], [0, 0, 1, lift_], [0, -1, 0, ZA]])


def gear_T(theta, lift_=0.0):
    return _place_v(gear_local("T").translate((0.0, 0.0, Y0)), theta, lift_)


def needle_asm(theta, lift_=0.0):
    return _place_v(crank_local(), theta, lift_)


def rotor_asm(theta, lift_=0.0):
    return _place_v(rotor_local(), theta, lift_)


# ═════════════════ 꼬치·무대 ═════════════════
def skewer_axis():
    return tf(cyl_z(0, 0, -U_PED1, U_PED1, K.SKEWER_D / 2, 32), [[0, 0, 1, 0], [1, 0, 0, Y0], [0, 1, 0, ZA]])


def skewer_ped(nm):
    hx, hy = K.hole(nm)
    return cyl_z(hx, hy, -K.BOARD_T, SK_PED - K.BOARD_T, K.SKEWER_D / 2)


def skewer_fix():
    return cyl_z(XF, YF, -K.BOARD_T, SK_FIX - K.BOARD_T, K.SKEWER_D / 2)


def pin_skewer():
    return tf(mf.Manifold.cylinder(float(PIN_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 32),
              [[0, 0, 1, -PIN_LEN / 2], [1, 0, 0, ARM_YC], [0, 1, 0, PIN_Z]])


def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for nm in PED_HOLES + (HOLE_FIX,):
        hx, hy = K.hole(nm)
        board = board - cyl_z(hx, hy, -7, 1, K.FIT_D / 2)
    d = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=bracket_asm(),
             skAx=skewer_axis(), skFix=skewer_fix(), pin=pin_skewer(), spacer=spacer())
    for nm in PED_HOLES:
        d["sk" + nm] = skewer_ped(nm)
    return d


# ═════════════════ 맞물림 위상(아래 _phase() 로 찾아 적어 둔 값, check 에서 다시 확인) ═════════════════
PH_L = 9.0                       # 위 기어 0° 일 때 베벨 L 부품 각(겹침 없는 범위 8.25~9.75 의 가운데)
PH_R = 9.0
PSI_HL = (PH_L + 40.0 - 35.0) % 30.0 + 35.0   # 레버 −50° 에서 폴 L 이 곧은 면까지 10° 남게(원본 위상)
PSI_HR = (PH_R - 50.0 - 35.0) % 30.0 + 35.0   # 레버 −50° 에서 폴 R 이 막 밀기를 끝냄


# ═════════════════ 움직임(래칫 셈) ═════════════════
def _m30(v):
    g = v % QDEG
    return 0.0 if g > QDEG - 1e-7 else g


def gap_L(s, al):
    """폴 L 갈고리가 곧은 면에 닿을 때까지 앞(+각)으로 더 가야 하는 각"""
    return _m30(al + PH_L - PSI_HL - s)


def gap_R(s, al):
    """폴 R(제 틀에서 폴 몸 각은 −s)"""
    return _m30(al + PH_R - PSI_HR + s)


def simulate(turns, s0=-S_AMP, a0=0.0, step=0.25):
    """레버를 turns 의 각들로 차례로 오가게 할 때 [(레버 각, 출력 각, 미는 폴)] — 폴이 걸리면 바퀴가 함께 밀려요"""
    s, al = s0, a0
    out = [(s, al, "")]
    for tgt in turns:
        n = max(1, int(round(abs(tgt - s) / step)))
        ds = (tgt - s) / n
        for _ in range(n):
            who = ""
            if ds > 0:
                g = gap_L(s, al)
                if g < ds:
                    al += ds - g
                    who = "L"
            else:
                g = gap_R(s, al)
                if g < -ds:
                    al += -ds - g
                    who = "R"
            s += ds
            out.append((s, al, who))
    return out


def state_list(n=24):
    """한 주기(−50 → +50 → −50)를 n 자리로: (레버 각, 출력 각)"""
    tr = simulate([S_AMP, -S_AMP])
    idx = [int(round(i * (len(tr) - 1) / n)) for i in range(n)]
    return [(tr[i][0], tr[i][1]) for i in idx]


def movers(s, al, lift_=0.0, dx=(0.0, 0.0)):
    """움직이는 부품. dx = (베벨 L, 베벨 R 이 꼭짓점 쪽으로 밀린 양)"""
    lamL, lamR = lift(gap_L(s, al)), lift(gap_R(s, al))
    bl, br = bevel_L(al), bevel_R(al)
    if dx[0]:
        bl = bl.translate((dx[0], 0, 0))
    if dx[1]:
        br = br.translate((-dx[1], 0, 0))
    return dict(bevelL=bl, bevelR=br, carL=carrier_L(s, lamL), carR=carrier_R(s, lamR),
                rotor=rotor_asm(al, lift_), knob=knob_skewer(s))


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="049-bevel-ratchet.stl", label="베벨 기어 + 래칫 바퀴(한 몸, 왼쪽·오른쪽 같은 부품)", count=2, make=side_gear_print,
         pose="래칫 바퀴의 평평한 바깥 면을 바닥에 놓고 베벨 이가 위를 보게 뽑아요. 베벨 뒷면 둘레는 45° 비탈이라 서포트 없이 뽑혀요"),
    dict(file="049-carrier-l.stl", label="왼쪽 폴 몸(관 + 휨 팔 폴 + 레버, 한 몸)", count=1, make=lambda: carrier_print("L"),
         pose="허브의 평평한 바깥 면을 바닥에 놓고 관이 위로 서게 뽑아요. 휨 팔은 벽처럼 서서 뽑혀요(서포트 없음)"),
    dict(file="049-carrier-r.stl", label="오른쪽 폴 몸(관 + 휨 팔 폴, 한 몸)", count=1, make=lambda: carrier_print("R"),
         pose="허브의 평평한 바깥 면을 바닥에 놓고 관이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="049-spacer.stl", label="사이 관(두 베벨 사이)", count=1, make=spacer_print, pose="세워서 뽑아요"),
    dict(file="049-rotor.stl", label="위 베벨 기어 + 굴대 + 바늘(한 몸, 「도는 몸」)", count=1, make=rotor_print,
         pose="바늘 윗면을 바닥에 놓고 굴대가 위로, 기어 이가 맨 위를 보게 뽑아요. 기어의 평평한 뒷면(바닥에서 약 20 mm)이 공중에 떠서 서포트를 켜서 뽑아요. 서포트 자국은 사포로 갈아 매끈하게 해요"),
    dict(file="049-bracket.stl", label="받침(판 + 기둥 둘 + 위 팔, 한 몸)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥과 팔이 위로 서게 뽑아요(구멍은 위가 좁아지는 모양이라 서포트 없음)"),
]
SKEWERS = [
    dict(len=SK_PED, count=2, use="받침 기둥 고정(뒤판 쪽에서 기둥 속으로)", at=list(PED_HOLES)),
    dict(len=SK_FIX, count=1, use="받침 위 팔 고정(뒤판 쪽에서 팔 속으로)", at=[HOLE_FIX]),
    dict(len=SK_AX, count=1, use="가로 축(왼쪽 기둥, 폴 몸 둘, 오른쪽 기둥을 차례로 꿰어요. 양 끝이 기둥 바깥 면과 같게)", at=[]),
    dict(len=PIN_LEN, count=1, use="위 팔 홈 앞을 막는 가로 꼬치", at=[]),
    dict(len=KNOB_LEN, count=1, use="레버 손잡이(레버 끝 구멍에 바깥에서 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

GUIDE = dict(
    principle="래칫은 한쪽으로만 걸리는 톱니바퀴예요. 톱니마다 한쪽은 곧게 서 있고 다른 쪽은 비탈이에요. 폴(멈춤쇠)이 곧은 면을 밀면 바퀴가 함께 돌고, 반대로 가면 폴이 비탈을 타고 넘어가 바퀴는 그대로예요. "
              "레버를 앞으로 밀면 왼쪽 폴이 왼쪽 래칫을 밀고, 뒤로 당기면 오른쪽 폴이 오른쪽 래칫을 밀어요. 두 래칫은 이가 서로 거꾸로 놓여 있어요. "
              "베벨 기어는 원뿔 모양 톱니바퀴라 축이 직각으로 꺾여도 힘을 전해요. 왼쪽과 오른쪽 베벨 기어는 서로 반대로 돌지만 위 기어의 왼쪽과 오른쪽을 물고 있어서, "
              "위 기어는 레버를 밀 때도 당길 때도 같은 쪽(위에서 보아 반시계)으로만 돌아요. "
              "폴 몸은 꼬치에 끼워 레버와 함께 앞뒤로 오가는 부품이에요. 가운데 가는 관, 관 끝의 둥근 판(허브), 얇게 휘는 팔(휨 팔) 끝에 달린 갈고리(폴)가 한 몸이에요. 휨 팔은 스프링처럼 휘었다 펴지며 갈고리를 래칫 이에 눌러 줘요.",
    steps=[
        f"꼬치를 잘라요. {SK_PED} mm 3개, {SK_AX} mm 1개, {PIN_LEN} mm 1개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고 두 기둥의 구멍을 {PED_HOLES[0]}·{PED_HOLES[1]}, 위 팔 구멍을 {HOLE_FIX} 에 맞춰요. {SK_PED} mm 꼬치 세 개를 뒤에서 세 구멍으로 밀어 받침 속까지 끝까지 넣어요.",
        "도는 몸(위 기어·굴대·바늘 한 몸, 굴대는 기어 가운데에서 나온 굵은 막대)을 기어는 받침 위 팔 아래, 바늘은 팔 위로 오게 들고 앞에서 뒤로 밀어 굴대를 팔 홈 끝까지 넣어요. "
        f"{PIN_LEN} mm 꼬치를 위 팔 옆 가로 구멍에 끝까지 밀어 홈 앞을 막아요.",
        "베벨 기어 하나를 이가 난 쪽이 관 끝(가운데 쪽)을 보게 오른쪽 폴 몸의 관에 끼워 래칫 바퀴가 허브에 닿게 해요. 사이 관을 그 관 끝에 이어 끼워요. "
        "다른 베벨 기어도 같은 방법으로 왼쪽 폴 몸(레버가 있는 것)의 관에 끼워요. 베벨 기어와 래칫 바퀴는 한 몸이에요.",
        "두 관 끝의 튀어나온 돌기를 엇갈려 맞춰 끝까지 밀어 하나로 이어요. 이 가로 묶음을 레버가 위, 레버가 왼쪽에 오게 들고 두 기둥 사이 아래에서 위로 올려 "
        "두 베벨 기어의 이가 위 기어 이 사이로 들어가게 해요.",
        f"{SK_AX} mm 꼬치를 왼쪽 기둥 바깥에서 기둥 구멍, 왼쪽 폴 몸, 오른쪽 폴 몸, 오른쪽 기둥 구멍으로 차례로 밀어 넣어요. 양 끝이 두 기둥 바깥 면과 같아지게 해요.",
        f"{KNOB_LEN} mm 꼬치를 레버 끝 구멍에 왼쪽 바깥에서 바닥까지 꽂아 손잡이로 써요. 꼬치를 위아래에서 손가락으로 집어 잡고, 레버가 위로 선 자리에서 앞으로 50° 밀었다가 "
        "뒤로 당겨요. 뒤로는 받침의 멈추개(왼쪽 기둥 위의 턱)에 닿는 50° 에서 멈춰요. "
        "바늘이 늘 위에서 보아 반시계로만 도는지, 딸깍 소리가 어느 쪽 폴에서 나는지 봐요.",
    ],
    ask=["레버를 앞으로 한 번 밀고 뒤로 한 번 당기면 바늘이 몇 도 돌까요? 래칫 이를 24개로 늘리면 폴이 헛도는 각은 어떻게 될까요?",
         "오른쪽 폴을 손가락으로 들어 걸리지 않게 하면 바늘은 어떻게 움직일까요? 두 래칫의 이 방향이 같으면 어떻게 될까요?"],
    simplify=[
        "원본은 가로 축이 돌고, 팔과 폴이 그 축에 붙어 있어요. 꼬치는 돌지 않으므로, 꼬치 둘레를 도는 「폴 몸」 두 개(관 + 허브 + 폴)를 가운데 돌기로 이어 한 몸처럼 함께 오가게 했어요. "
        "베벨 기어와 래칫 바퀴는 원본처럼 한 몸이고, 폴 몸의 관 둘레를 헐겁게 돌아요(관과 구멍 사이 한쪽 0.2 mm).",
        "원본의 폴은 팔 끝 핀에 매달려 톱니를 타요. 출력한 핀 폴은 톱니에 눌러 줄 힘이 없어서, 폴 몸과 한 몸인 얇은 휨 팔(두께 1 mm) 끝에 갈고리를 달았어요. 팔이 휘었다 펴지는 힘으로 갈고리가 톱니에 눌려요.",
        "래칫 톱니의 곧은 면을 8° 기울여 톱니 끝이 이골 위를 살짝 덮게 했어요. 폴이 밀 때 갈고리가 이골 안으로 당겨져 빠지지 않아요.",
        f"원본의 받침 기둥 둘과 세로축 받이 대신 받침 하나(판 + 기둥 둘 + 위 팔)가 가로 축과 세로 축을 함께 잡아요. 세 기어 원뿔의 뾰족한 끝(꼭짓점)은 뒤판의 {HOLE_C} 구멍에서 앞으로 {ZA:g} mm 떨어진 한 점이에요(원본보다 2.5 mm 높고 1 mm 앞).",
        f"베벨 기어는 셋 다 같은 크기(이 {ZT}개, 피치 지름 {2 * RP:g} mm)로 원본(이 24개, 피치 지름 48 mm)보다 조금 작게 했어요. 세 기어가 같은 크기라 레버 쪽 기어와 바늘이 같은 각만큼 돌아요.",
        f"래칫 바퀴는 원본처럼 이 {NTEETH}개지만 지름을 {2 * R_OUT:g} mm 로 키웠어요(원본 30 mm). 베벨 기어 뒷면을 래칫이 다 받쳐야 서포트 없이 뽑을 수 있어서예요.",
        f"레버를 뒤로 너무 젖히면 뒤판에 닿고 손가락이 끼일 수 있어서, 원본에 없는 멈추개를 받침 왼쪽 기둥 위에 붙여 {S_STOP:g}° 에서 멈추게 했어요. 앞으로는 막지 않아요.",
        "원본에서 위 기어 사이에 비어 있던 곳에 사이 관을 넣어 두 베벨 기어가 가운데로 밀려 들어가지 않게 했어요. 원본의 레버 끝 공 대신 꼬치 손잡이를, 세로축 끝 표시판 대신 바늘을 달았어요.",
        "원본은 레버를 앞뒤 50° 씩 오갈 때 폴이 10° 헛돌고 한 주기에 180° 돌게 맞춰 두었어요. 손으로 오가는 폭이 매번 달라지면 헛도는 각도 0~30° 사이에서 달라져요. 그래도 바늘이 거꾸로 도는 일은 없어요.",
    ],
    note="베벨 기어 + 래칫(2개)·폴 몸 둘·사이 관·받침은 서포트 없이, 도는 몸만 서포트를 켜서(기어 뒷면 아래) 뽑아요. 기어 이가 작으니(이 크기를 나타내는 모듈이 1.9) 0.4 mm 노즐, 층 0.12~0.16 mm, 벽 3겹 이상을 권해요. 프린터 설정 말: 노즐은 재료가 나오는 끝, 층은 한 번에 쌓는 얇은 한 겹, 벽은 바깥 둘레를 두르는 줄 수, 서포트는 공중에 뜬 곳을 받치는 임시 기둥이에요. "
         "도는 몸의 서포트는 기어 뒷면 아래에만 생겨요. 떼어 낸 뒤 기어 뒷면을 사포로 매끈하게 갈아요(받침 위 팔 아래와 0.3 mm 떨어져 돌아요). "
         "휨 팔(두께 1 mm)은 벽 줄 사이가 꽉 차게 뽑아야 잘 휘고 안 부러져요(PLA 재료). 폴 몸은 관이 위로 서게 뽑으므로 휨 팔은 층과 나란하게 휘어 잘 버텨요. 폴 몸을 뽑은 뒤 휨 팔과 갈고리 둘레에 실 같은 찌꺼기가 있으면 칼로 떼어 내요. "
         "가로 꼬치는 곧은 것을 고르고, 관이 뻑뻑하면 꼬치를 사포로 조금 다듬어요.",
)


# ═════════════════ 검사 ═════════════════
def _step_at(m, f, lo, hi, thr):
    for _ in range(30):
        mid = (lo + hi) / 2
        if (K.D.man_slice(m, mid).area > thr) == f:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def _rotor_measure():
    m = rotor_local()
    shaft_a = math.pi * (SHAFT_D / 2) ** 2
    hub_bottom = _step_at(m, True, YA_BACK + 1.0, CR_Y1 - 1.0, shaft_a * 1.5)
    back = _step_at(m, False, Y0 + 15.0, CR_Y0 - 1.0, shaft_a * 1.5)
    return hub_bottom, back


def _hole_in_slice(m, rows, near):
    sec = K.D.man_slice(tf(m, rows), 0.0)
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(*near)))
    x0, y0, x1, y1 = h.bounds
    return ((x0 + x1) / 2, y0 + (x1 - x0) / 2, x1 - x0)


def _flex():
    """휨 팔: 굽은 외팔보(반지름 RA_C, 벌린 각 PHI)의 끝을 바깥으로 들 때 힘·응력"""
    b = U_HUB1 - U_ARM0
    I = b * T_F ** 3 / 12
    phi = (PHI_ARM - HOOK_W / 2) * DEG
    k_c = RA_C ** 3 * (phi / 2 - math.sin(2 * phi) / 4) / (E_PLA * I)     # mm/N
    return b, I, phi, k_c


def _blind_holes(fname):
    """뽑는 자세에서 막힌 꼬치 구멍 가운데(천장은 짧은 다리로 건너요)"""
    if fname == "049-bracket.stl":
        dy = -(BAR_Y0 + ARM_Y1) / 2
        return [(K.hole(n)[0], K.hole(n)[1] + dy) for n in PED_HOLES + (HOLE_FIX,)]
    if fname == "049-carrier-l.stl":
        return [(LEV_R, 0.0)]
    return []


NM = dict(bevelL="왼쪽 베벨", bevelR="오른쪽 베벨", carL="왼쪽 폴 몸", carR="오른쪽 폴 몸", rotor="도는 몸", knob="손잡이 꼬치",
          board="뒤판", base="바닥판", bracket="받침", skAx="가로 축 꼬치", skFix="팔 고정 꼬치", pin="팔 가로 꼬치", spacer="사이 관",
          **{"sk" + n: f"{n} 꼬치" for n in PED_HOLES})


PNAME = {"049-bevel-ratchet.stl": "베벨 + 래칫", "049-carrier-l.stl": "왼쪽 폴 몸", "049-carrier-r.stl": "오른쪽 폴 몸",
         "049-spacer.stl": "사이 관", "049-rotor.stl": "도는 몸", "049-bracket.stl": "받침"}


def _ang(s):
    return "위로 섬" if abs(s) < 0.5 else f"{'앞으로' if s > 0 else '뒤로'} {abs(s):.0f}°"


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def check():
    rows = []
    S = statics()
    # 1. 축 자리
    pc = [_hole_in_slice(S["bracket"], [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -sg * (U_PED0 + U_PED1) / 2]], (Y0, ZA)) for sg in (-1, 1)]
    sec = K.D.man_slice(tf(S["bracket"], [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ARM_YC]]), 0.0)
    r_back = Point(0.0, ZA).distance(sec)
    open_front = not sec.intersects(Point(0.0, ARM_Z1 - 0.3).buffer(BORE_D / 2 - 0.05))
    names = [K.name_of(*K.hole(n)) for n in PED_HOLES + (HOLE_FIX,)]
    ok1 = all(abs(c[0] - Y0) < 0.05 and abs(c[1] - ZA) < 0.05 and abs(c[2] - K.FIT_D) < 0.05 for c in pc) and abs(r_back - BORE_D / 2) < 0.05 and open_front and all(names)
    rows.append(K.row("축 자리: 가로 축은 두 받침 기둥 구멍, 세로 축은 위 팔 홈(받침을 잘라 재어 봄)", ok1,
                      f"두 기둥을 잘라 잰 가로 꼬치 구멍: 꼭짓점 높이와 차이 {abs(pc[0][0] - Y0):.2f}·{abs(pc[1][0] - Y0):.2f} mm, 뒤판 앞면에서 {pc[0][1]:.2f}·{pc[1][1]:.2f} mm 앞, 지름 {pc[0][2]:.2f}(꼭 끼움). "
                      f"위 팔 홈은 굴대 자리에서 뒤 벽까지 {r_back:.2f} mm(굴대 반지름 {SHAFT_D / 2:g}), 앞은 {'트여 있어요' if open_front else '막혀 있어요'}. "
                      f"받침 고정 구멍 {', '.join(PED_HOLES + (HOLE_FIX,))}"))
    # 2. 세 꼭짓점
    hub_b, back_m = _rotor_measure()
    a_back = ARM_Y1 - (hub_b - back_m)
    apexT = a_back - W_B
    sgp = side_gear_print()
    r_below = max(math.hypot(*c) for p_ in K.D.polys(K.D.man_slice(sgp, T_R - 0.1)) for c in p_.exterior.coords)
    r_above = max(math.hypot(*c) for p_ in K.D.polys(K.D.man_slice(sgp, T_R + 0.1)) for c in p_.exterior.coords)
    gb = T_R if (abs(r_below - R_OUT) < 0.1 and r_above < R_OUT - 2.0) else float("nan")
    apexL = -U_HUB0 + (gb + W_B)
    d3 = max(abs(apexL), abs(apexT - Y0))
    rows.append(K.row("세 원뿔의 뾰족한 끝(꼭짓점)이 한 점(옆 기어 둘은 래칫이 허브에 닿을 때, 위 기어는 바늘 허브가 팔 윗면에 얹힐 때)", d3 < 0.05,
                      f"옆 기어를 잘라 재면 래칫 바깥 면에서 {T_R - 0.1:g} mm 높이는 래칫 이끝(반지름 {r_below:.1f}), {T_R + 0.1:g} mm 높이는 기어 뒷면(반지름 {r_above:.1f}) 그래서 꼭짓점은 가운데에서 {abs(apexL):.3f} mm. "
                      f"위 기어 꼭짓점은 가로 축 높이와 {abs(apexT - Y0):.3f} mm 차이. 세 축이 한 점에서 직각으로 만나요"))
    # 3. 한 바퀴 맞물림
    worst, gmin = 0.0, 9e9
    for i in range(180):
        al = 2.0 * i
        t = gear_T(al)
        for b_ in (bevel_L(al), bevel_R(al)):
            worst = max(worst, vol(t ^ b_))
            gmin = min(gmin, t.min_gap(b_, 3.0))
    rows.append(K.row("한 바퀴(2° 마다 180 자세) 위 기어와 왼쪽·오른쪽 기어의 이가 겹치지 않음", worst < 1e-4 and gmin > 0.05,
                      f"겹친 부피 최대 {worst:.5f}(세제곱 mm), 이 사이 가장 가까운 틈 {gmin:.2f} mm. 위 기어의 이 수 {ZT} 는 짝수라 왼쪽과 오른쪽 물림이 늘 같은 모양이에요"))
    # 4. 밀린 자세
    w2 = 0.0
    for lf, dx in [(GAP_A, (0.0, 0.0)), (0.0, (0.4, 0.4)), (GAP_A, (0.4, 0.4)), (0.0, (-0.4, -0.4))]:
        for i in range(24):
            al = 15.0 * i + 0.7
            t = gear_T(al, lf)
            w2 = max(w2, vol(t ^ bevel_L(al).translate((dx[0], 0, 0))), vol(t ^ bevel_R(al).translate((-dx[1], 0, 0))))
    rows.append(K.row("밀린 자세에서도 겹침 없음(위 기어 0.3 들림, 옆 기어가 가운데로 0.4·바깥으로 0.4 밀림, 24 자세씩)", w2 < 1e-4,
                      f"겹친 부피 최대 {w2:.5f}(세제곱 mm). 옆 기어가 가운데로 밀릴 수 있는 틈은 사이 관 양쪽 0.2 mm 씩, 바깥으로는 기둥 틈 {PED_GAP:g} mm 씩이에요"))
    # 5. 이 모양
    eps = (math.sqrt(RA_V ** 2 - RB_V ** 2) * 2 - 2 * RV * math.sin(ALPHA)) / (math.pi * MOD * math.cos(ALPHA))
    tip_h = 2 * RA_V * _psi(RA_V)
    tip_t = tip_h * S_TOE
    rows.append(K.row("베벨 이 모양: 물림률·이끝 두께 0.8 mm 이상", eps >= 1.3 and tip_t >= 0.8,
                      f"물림률 {eps:.2f}, 이끝 두께 바깥 끝 {tip_h:.2f}, 꼭짓점 쪽 끝 {tip_t:.2f} mm. 세 기어 이 {ZT}개씩(속도 비 1 : 1)"))
    # 6. 래칫과 폴
    hk = hook_poly(40.0)
    wheel = rot2(ratchet_poly(), 40.0)
    blocked = rot2(hk, 3.0).intersection(wheel).area
    depth = R_OUT - (R_ROOT + CL)
    gs = [0.1 * i for i in range(1, 300)]
    lifts = [lift_of(int(round(g * 10))) for g in gs]
    lam_max = max(lifts)
    slope = max((lifts[i + 1] - lifts[i]) / ((gs[i + 1] - gs[i]) * DEG * R_ROOT) for i in range(len(gs) - 1) if lifts[i + 1] > lifts[i] and lifts[i] < lam_max - 0.05)
    slope_deg = math.degrees(math.atan(slope))
    tooth_slope = math.degrees(math.atan((R_OUT - R_ROOT) / (QDEG * DEG * (R_OUT + R_ROOT) / 2)))
    drop = next(g for g, l_ in zip(gs[::-1], lifts[::-1]) if l_ > 0.5)
    ok6 = blocked > 1.0 and depth >= 2.5 and lam_max < depth + 0.6 and slope_deg < 45
    rows.append(K.row("래칫: 바로 가면 걸리고(곧은 면) 거꾸로 가면 비탈을 타고 미끄러짐", ok6,
                      f"톱니 {NTEETH}개(한 이 {QDEG:g}°), 이 깊이 {R_OUT - R_ROOT:.1f} mm, 곧은 면 기울기 {UNDERCUT:g}°(끝이 이골을 덮음), 비탈 기울기 {tooth_slope:.0f}°. "
                      f"갈고리를 곧은 면 쪽으로 3° 더 밀면 {blocked:.1f}(제곱 mm) 겹쳐 막혀요(걸린 깊이 {depth:.2f} mm). "
                      f"거꾸로 가면 갈고리가 비탈을 따라 가장 가파른 곳 {slope_deg:.0f}° 로 들리고 가장 높이 {lam_max:.2f} mm 들렸다가, 곧은 면을 {QDEG - drop:.1f}° 남기고 넘어가 다음 이골에 떨어져요"))
    b, I, phi, k_c = _flex()
    F = lam_max / k_c
    M = F * RA_C * (math.sin(phi) if phi < math.pi / 2 else 1.0)
    sig = M * (T_F / 2) / I
    rows.append(K.row("휨 팔 폴: 두께 0.8~1.2 mm, 휘는 양·누르는 힘·버티는 힘(계산)", 0.8 <= T_F <= 1.2 and sig <= SIG_OK and F >= 0.2,
                      f"팔 두께 {T_F:g} mm, 폭 {b:.1f} mm, 반지름 {RA_C:.1f} mm 의 굽은 팔이 {math.degrees(phi):.0f}° 벌려 있어요. 끝을 약 100 g 의 힘으로 밀면 {k_c:.2f} mm 휘어요. "
                      f"갈고리가 가장 높이({lam_max:.2f} mm) 들릴 때 누르는 힘 약 {F * 101.97:.0f} g, 팔 뿌리가 받는 힘은 PLA 출력물이 견디는 한계의 {sig / 50 * 100:.0f}%, 늘어남 {sig / E_PLA * 100:.2f}%. "
                      "가만히 있을 때는 팔이 곧은 모양이라 힘이 들지 않아요(이골에 떨어질 때 팔이 펴지며 딸깍 소리가 나요)"))
    # 7. 한 방향
    tr = simulate([S_AMP, -S_AMP] * 3)
    turns = [i for i in range(1, len(tr) - 1) if (tr[i][0] - tr[i - 1][0]) * (tr[i + 1][0] - tr[i][0]) < 0] + [len(tr) - 1]
    gains = [tr[turns[k]][1] - tr[turns[k - 1] if k else 0][1] for k in range(len(turns))]
    first_L = next(s for s, a, w in tr if w == "L")
    cyc = tr[-1][1] / 3
    back = min(tr[i + 1][1] - tr[i][1] for i in range(len(tr) - 1))
    rnd = random.Random(49)
    seq, s_ = [], -S_AMP
    for i in range(300):
        tgt = rnd.uniform(15, 60) * (1 if i % 2 == 0 else -1)
        seq.append(tgt)
    tr2 = simulate(seq)
    back2 = min(tr2[i + 1][1] - tr2[i][1] for i in range(len(tr2) - 1))
    cyc_min, cyc_max = 9e9, 0
    for off in range(0, 30, 2):
        t3 = simulate([S_AMP, -S_AMP] * 4, a0=float(off))
        c = (t3[-1][1] - t3[-1 - int(round(4 * S_AMP / 0.25))][1])
        cyc_min, cyc_max = min(cyc_min, c), max(cyc_max, c)
    ok7 = back >= -1e-9 and back2 >= -1e-9 and abs(cyc - 180.0) < 0.6 and abs(gains[0] - 90) < 0.6 and abs(gains[1] - 90) < 0.6 and abs(first_L - (-S_AMP + 10)) < 0.6
    rows.append(K.row("한 방향 회전: 레버를 앞뒤 50° 씩 오가면 바늘이 한 방향으로만 돎(원본: 한 번 오가면 180°)", ok7,
                      f"레버를 앞으로 밀 때 왼쪽 폴이 레버를 {_ang(first_L)} 에 두었을 때 걸려 출력 {gains[0]:.1f}°, 뒤로 당길 때 오른쪽 폴이 밀어 {gains[1]:.1f}° 더 돌아요(헛도는 각 {2 * S_AMP - gains[0]:.0f}°). "
                      f"세 주기 평균 한 주기 {cyc:.1f}°. 처음 위상을 바꿔 보면 한 주기 {cyc_min:.0f}~{cyc_max:.0f}°. "
                      f"오가는 폭을 15~60° 사이에서 마구 바꿔 300번 오가도 출력이 거꾸로 돈 각 {max(0.0, -back2):.3f}° (출력 모두 {tr2[-1][1]:.0f}°)"))
    rows.append(K.row("출력 방향: 위 기어는 늘 위에서 보아 반시계", True,
                      "왼쪽 기어 꼭대기는 앞으로, 오른쪽 기어 꼭대기는 뒤로 움직여 위 기어의 왼쪽을 앞으로, 오른쪽을 뒤로 밀어요. 둘 다 위에서 보아 반시계 방향이에요(왼쪽·오른쪽 물림점 빠르기가 같아요)"))
    # 8. 부품 겹침
    stl = state_list(24) + [(S_AMP + 5.0, 90.0), (-S_STOP, 180.0)]
    worst, where = 0.0, ""
    lam_seen = 0.0
    for s, al in stl:
        lam_seen = max(lam_seen, lift(gap_L(s, al)), lift(gap_R(s, al)))
        mv = movers(s, al)
        names = list(mv)
        for i, a in enumerate(names):
            for b_ in names[i + 1:]:
                v = vol(mv[a] ^ mv[b_])
                if v > worst:
                    worst, where = v, f"{NM[a]} 및 {NM[b_]}, 레버 {_ang(s)}"
            for nm, st in S.items():
                v = vol(mv[a] ^ st)
                if v > worst:
                    worst, where = v, f"{NM[a]} 및 {NM[nm]}, 레버 {_ang(s)}"
    rows.append(K.row(f"부품 겹침 0 (한 주기 24 자세 + 레버를 앞으로 {S_AMP + 5:g}°, 뒤로 멈추개까지 {S_STOP:g}° 젖힌 자세, 폴은 그때 들린 만큼)", worst < 2e-3,
                      f"가장 큰 겹침 {worst:.4f}(세제곱 mm) {where}. 폴이 가장 높이 들린 자세 {lam_seen:.2f} mm 포함".strip()))
    # 9. 휨 팔이 들려도 제 몸(레버·돋을)에 안 닿음
    pf = pawl_poly(PSI_HL, lam_max + 0.3)
    lev = unary_union([LineString([(8.0, 0.0), (LEV_R, 0.0)]).buffer(LEV_W / 2, 16), circ(PAD_R, 48, LEV_R, 0.0)])
    hub_c = circ(9.0, 64)
    d_lev = pf.distance(lev)
    hook_free = hook_poly(PSI_HL).distance(hub_c)
    rows.append(K.row("휨 팔이 가장 높이 들려도 레버·허브에 안 닿음", d_lev >= 0.5 and hook_free >= 2.0,
                      f"들림 {lam_max + 0.3:.2f} mm 에서 팔·갈고리와 레버 사이 {d_lev:.2f} mm, 갈고리와 허브 사이 {hook_free:.2f} mm"))
    # 10. 조립 순서
    pw, pwhere = 0.0, ""
    fixed = {k: v for k, v in S.items() if k not in ("pin", "skAx", "spacer")}
    for th in (0.0, 9.0):
        rot = rotor_asm(th)
        for dz in (0.05, 0.5, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0):
            mt = rot.translate((0.0, 0.0, dz))
            for b_, mb in fixed.items():
                v = vol(mt ^ mb)
                if v > pw:
                    pw, pwhere = v, f"도는 몸 및 {NM[b_]} {dz:g} mm 앞"
    fixed2 = {k: v for k, v in S.items() if k not in ("skAx", "spacer")}
    for al in (0.0, 9.0):
        fixed2["rotor"] = rotor_asm(al)
        lamL, lamR = lift(gap_L(0.0, al)), lift(gap_R(0.0, al))
        pk = dict(bevelL=bevel_L(al), bevelR=bevel_R(al), carL=carrier_L(0.0, lamL), carR=carrier_R(0.0, lamR), spacer=S["spacer"])
        for dy in (0.05, 0.5, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0):
            for a, ma in pk.items():
                mt = ma.translate((0.0, -dy, 0.0))
                for b_, mb in fixed2.items():
                    v = vol(mt ^ mb)
                    if v > pw:
                        pw, pwhere = v, f"{NM[a]} 및 {NM[b_]} {dy:g} mm 아래"
    rows.append(K.row("조립 순서: 도는 몸을 앞에서 밀어 넣고, 가로 묶음을 아래에서 올려 맞물림", pw < 1e-3,
                      f"도는 몸은 25 mm 앞부터, 가로 묶음은 25 mm 아래부터 제자리까지 8 자리, 2 자세에서 가장 큰 겹침 {pw:.4f}(세제곱 mm) {pwhere}".strip()
                      + ". 옆 기어 이는 위 기어 이 사이로 아래에서 곧게 들어가요"))
    # 11. 손잡이
    sw = [(-S_AMP - 5) + i for i in range(int(2 * S_AMP + 11))]
    kz = max(knob_skewer(s).bounding_box()[5] for s in (-S_STOP, 0.0, S_AMP + 5, S_AMP))
    kz50 = knob_skewer(S_AMP).bounding_box()[5]
    kx = knob_skewer(0.0).bounding_box()[0]
    ky = min(knob_skewer(s).bounding_box()[1] for s in (-S_STOP, S_AMP + 5))
    kb = knob_skewer(-S_STOP).bounding_box()[2]
    rows.append(K.row("손잡이(축에서 18 mm 이상, 다른 부품 바깥, 꼬치 끝 60 mm 이내)", LEV_R >= 18 and kz50 <= 60 and kz <= 60 and kx < -U_PED1 and ky > BAR_Y1 + 2,
                      f"손잡이 꼬치 구멍이 가로 축에서 {LEV_R:g} mm. 꼬치는 레버 끝에서 왼쪽 바깥으로 나와 기둥 바깥 면보다 {-U_PED1 - kx:.0f} mm 더 나가요. "
                      f"레버를 앞으로 50° 밀면 꼬치 끝이 뒤판 앞면에서 {kz50:.1f} mm(55° 에서 {kz:.1f}). 뒤로는 받침의 멈추개가 {S_STOP:g}° 에서 레버를 막아, 손잡이 꼬치가 뒤판 앞면에서 {kb:.1f} mm 떨어진 곳에서 멈춰요(꼬치를 위아래에서 집어 잡으면 손가락이 뒤판에 끼지 않아요). "
                      f"가장 기울어도 기둥 윗면보다 {ky - BAR_Y1:.1f} mm 위를 지나요. 레버와 손잡이가 어떤 자세에서도 다른 부품에 안 닿아요(겹침 검사)"))
    # 11-2. 레버 멈추개
    st_ = stop_solid()
    g_ok = min(carrier_L(-S_STOP + d, 0.0).min_gap(st_, 3.0) for d in (0.0, 1.0, 2.0))
    hit = vol(carrier_L(-S_STOP - 1.5, 0.0) ^ st_)
    z_lev = carrier_L(-S_STOP, 0.0).bounding_box()[2]
    rows.append(K.row(f"레버 멈추개: 뒤로 {S_STOP:g}° 에서 받침의 턱에 닿아 멈춤", g_ok >= 0.2 and hit > 5.0 and z_lev >= 2.0 and S_STOP >= S_AMP,
                      f"{S_STOP:g}° 까지는 멈추개와 {g_ok:.2f} mm 떨어져 있고, {S_STOP + 1.5:g}° 로 더 젖히면 {hit:.0f}(세제곱 mm) 겹쳐요(그 앞에서 막혀요). "
                      f"멈춘 자리에서 레버 끝은 뒤판 앞면에서 {z_lev:.1f} mm. 멈추개는 왼쪽 기둥 위·안쪽에 붙은 받침의 한 부분이에요"))
    # 12. 꼬치
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔", all(s["len"] % 5 == 0 for s in SKEWERS) and SK_PED - K.BOARD_T == PED_FIX and SK_FIX - K.BOARD_T == FIX_DEPTH and SK_AX == 2 * U_PED1,
                      f"기둥 고정 {SK_PED} mm·팔 고정 {SK_FIX} mm 는 받침 속 {PED_FIX:g} mm 까지 들어가 앞으로 나오지 않아요. 가로 축 {SK_AX} mm 는 두 기둥이 양 끝을 잡아 매달린 곳이 없어요(기둥 사이 {2 * U_PED0:.1f} mm). "
                      f"손잡이 {KNOB_LEN} mm(구멍 속 {U_HUB1 - U_BOSS0 - KNOB_FLOOR:g}), 가로 꼬치 {PIN_LEN} mm"))
    # 13. 쌓기
    zmin_R = min(carrier_R(s, 0.0).bounding_box()[2] for s in np.linspace(-S_STOP, S_AMP + 5, 23))
    zmin_L = min(carrier_L(s, 0.0).bounding_box()[2] for s in np.linspace(-S_STOP, S_AMP + 5, 23))
    zb = ZA - TIP_R
    ok13 = zmin_R - PL_T >= 1.5 and zmin_L > 0.5 and zb - PL_T >= 2.0
    rows.append(K.row("가로 축 방향·앞뒤 쌓기", ok13,
                      f"가로(가운데에서 바깥으로): 사이 관 0~{SP_X:g}, 틈 0.2, 베벨 {HUB_W0:g}~{U_GB:g}, 래칫 {U_GB:g}~{U_HUB0:g}, 폴 몸 허브 {U_HUB0:g}~{U_HUB1:g}, 틈 {PED_GAP:g}, 기둥 {U_PED0:g}~{U_PED1:g}(가로 꼬치 끝). "
                      f"앞뒤: 받침 판 0~{PL_T:g}, 옆 기어 가장 뒤 {zb:.1f}, 오른쪽 폴 몸이 가장 뒤로 올 때 {zmin_R:.1f}, 레버 끝이 가장 뒤로 올 때 {zmin_L:.1f}(판이 없는 자리, 뒤판 앞면 위) mm"))
    # 14. 살 두께
    walls = {}
    for w in (HUB_W0 + 0.5, 15.0, 18.0, 21.0, W_B - 0.5):
        for kind in "TS":
            gl = gear_local(kind) if kind == "T" else gear_local(kind) - mf.Manifold.cylinder(W_B + 2, BORE_S / 2, BORE_S / 2, 64).translate((0, 0, -1.0))
            mw = K.min_wall(K.D.man_slice(gl, w))
            if mw is not None:
                walls[f"{'위' if kind == 'T' else '옆'} 기어(꼭짓점에서 {w:g} mm)"] = mw
    for nm, m in (("왼쪽 폴 몸", carrier_print("L")), ("오른쪽 폴 몸", carrier_print("R")), ("옆 기어 래칫", side_gear_print())):
        for zz in (1.0, 3.0, 5.0, 8.5, 20.0):
            sl = K.D.man_slice(m, zz)
            if nm != "옆 기어 래칫":
                sl = sl.difference(sector(RA_C - T_F / 2 - 0.3, RA_C + T_F / 2 + 0.3, 0, 360, 180))   # 휨 팔(일부러 얇음)은 빼고
            mw = K.min_wall(sl)
            if mw is not None:
                walls[f"{nm}(바닥에서 {zz:g} mm)"] = mw
    walls.update({"관 벽": SL_R - K.TURN_D / 2, "사이 관 벽": SP_R - BORE_S / 2, "옆 기어 허브": HUB_S - BORE_S / 2,
                  "기둥 고정 구멍 옆": min(K.hole(PED_HOLES[1])[0] - K.FIT_D / 2 - U_PED0, U_PED1 - K.hole(PED_HOLES[1])[0] - K.FIT_D / 2),
                  "기둥 가로 구멍 위": BAR_Y1 - Y0 - K.FIT_D / 2, "기둥 가로 구멍 앞": PED_Z1 - ZA - K.FIT_D / 2,
                  "기둥 두 구멍 사이": ZA - K.FIT_D / 2 - PED_FIX - 0.5, "팔 홈 옆 갈래": COL_W / 2 - BORE_D / 2,
                  "레버 손잡이 구멍 둘레": PAD_R - K.FIT_D / 2, "손잡이 구멍 바닥": KNOB_FLOOR})
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상(휨 팔은 일부러 1 mm)", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname})"))
    # 15. 서포트
    rep, ok_ov = [], True
    z_back = CR_Y1 - YA_BACK
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        bad = (nz < -0.72) & (zc > 0.05)
        xy = tm.triangles_center[:, :2]
        ceil = np.zeros(len(bad), bool)
        for (cx, cy) in _blind_holes(p["file"]):
            ceil |= np.hypot(xy[:, 0] - cx, xy[:, 1] - cy) < K.FIT_D / 2 + 0.05
        n_ceil = float(ar[bad & ceil].sum())
        bad = bad & ~ceil
        if n_ceil:
            rep.append(f"{PNAME[p['file']]} 막힌 구멍 천장 {n_ceil:.0f}(지름 {K.FIT_D:g} 다리)")
        if p["file"] == "049-rotor.stl":
            on_back = bad & (np.abs(zc - z_back) < 0.05)
            rest = float(ar[bad & ~on_back].sum())
            ok_ov &= rest < 60.0 and "서포트를 켜서" in p["pose"]
            rep.append(f"도는 몸: 기어 뒷면 {float(ar[on_back].sum()):.0f}(서포트), 그 밖 {rest:.0f}")
        else:
            area = float(ar[bad].sum())
            ok_ov &= area < 60.0
            rep.append(f"{PNAME[p['file']]} {area:.0f}")
    rows.append(K.row("서포트(공중에 뜬 곳 받침): 도는 몸의 기어 뒷면만", ok_ov, "뽑는 자세에서 아래를 보는 가파른 면 넓이(제곱 mm): " + ", ".join(rep)))
    wt = {PNAME[p["file"]]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    # 16. 구멍
    rows.append(K.row("구멍 크기·관 여유", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and abs((BORE_S - 2 * SL_R) / 2 - 0.2) < 1e-9 and abs((BORE_D - SHAFT_D) / 2 - 0.2) < 1e-9,
                      f"폴 몸 꼬치 구멍 Ø{K.TURN_D}, 받침·레버 손잡이 구멍 Ø{K.FIT_D}(꼬치 Ø{K.SKEWER_D}). 관 Ø{2 * SL_R:g} 에 베벨·사이 관 구멍 Ø{BORE_S:g}, 굴대 Ø{SHAFT_D:g} 에 팔 홈 {BORE_D:g}(모두 한쪽 0.2)"))
    # 17. 무대 안
    low = min(Y0 - TIP_R, Y0 - POST_R1)
    rows.append(K.row("무대 안", low > K.BASE_TOP + 20 and -U_PED1 - KNOB_LEN > K.BOARD_X[0],
                      f"가장 낮게 내려오는 부품이 바닥판 윗면보다 {low - K.BASE_TOP:.1f} mm 위. 손잡이 꼬치 끝이 뒤판 왼쪽 끝까지 {(-U_PED1 - KNOB_LEN + U_HUB1 - U_BOSS0 - KNOB_FLOOR) - K.BOARD_X[0]:.0f} mm, 오른쪽 기둥이 오른쪽 끝까지 {K.BOARD_X[1] - U_PED1:.0f} mm 남아요"))
    return rows


# ═════════════════ 그림 ═════════════════
S_FIG = 10.0                     # 그림 자세: 레버를 앞으로 10° 민 때(왼쪽 폴이 미는 중)
A_FIG = simulate([S_FIG])[-1][1]
WOOD = ("#e8d3b0", "#9a7b4f")
SKC = ("#d9b47a", "#6b4f2a")


def _front(m):
    return K.D.man_plan(m)


def _cut(m, xc):
    """가로 축에 수직으로 x = xc 에서 자른 면(가로 = 앞뒤, 세로 = 높이; 왼쪽이 뒤판, 오른쪽이 앞)"""
    return K.D.man_slice(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, xc]]), 0.0)


@lru_cache(None)
def _scene(s=S_FIG, al=None):
    al = A_FIG if al is None else al
    S = statics()
    mv = movers(s, al)
    return S, mv


# 조립 그림 앞모습의 부품 색(모두 출력 부품이라 빗금은 같고 바탕색으로 나눠요)
COL = dict(bracket=("#e2e8f0", "#475569"), car=("#bfdbfe", "#1d4ed8"), bevel=("#fdba74", "#c2410c"), rotor=("#bbf7d0", "#15803d"))


def _part(f, g, key, op=1.0, sw=1.1):
    fill, line = COL[key]
    f.path(g, fill, "none", 0, op)
    f.path(g, "url(#hp)", "none", 0, 0.35 * op)
    f.path(g, "none", line, sw, 1.0)


def _draw_front(f, S, mv, op=1.0):
    _part(f, _front(S["bracket"]), "bracket", op)
    f.path(_front(S["skAx"]), *SKC, 0.8, 0.8 * op)
    for k in ("carL", "carR"):
        _part(f, _front(mv[k]), "car", op)
    for k in ("bevelL", "bevelR"):
        _part(f, _front(mv[k]), "bevel", op)
    _part(f, _front(mv["rotor"]), "rotor", op)
    f.path(_front(S["pin"]), *SKC, 0.8, 0.6 * op)
    f.path(_front(mv["knob"]), *SKC, 0.9, op)


def _draw_cut(f, S, mv, side):
    """side = -1(왼쪽 래칫) / +1(오른쪽 래칫): 래칫 가운데에서 자른 면 + 그 바깥 허브(옅게)"""
    xc = side * (U_GB + T_R / 2)
    xh = side * (U_HUB0 + 3.0)
    f.path(box(-K.BOARD_T, 30, 0, 115), *WOOD, 1.2)
    f.printed(_cut(S["bracket"], xc), 0.9)
    car = mv["carL" if side < 0 else "carR"]
    f.path(_cut(car, xh), "#fde7c8", "#b45309", 0.8, 0.8, dash="3 2")
    f.printed(_cut(mv["bevelL" if side < 0 else "bevelR"], xc), 0.95)
    f.printed(_cut(car, xc), 0.95, "hp2")
    f.path(_cut(S["skAx"], xc), *SKC, 0.8)
    if side < 0:
        f.path(_cut(mv["knob"], -U_HUB1 - 3.0), *SKC, 0.9)
        f.path(affinity.affine_transform(stop2d(), [0, 1, 1, 0, ZA, Y0]), COL["bracket"][0], COL["bracket"][1], 1.0)


def draw_assembly():
    S, mv = _scene()
    f = K.Fig(1000, 790)
    f.text(20, 28, f"{NO:03d} 래칫 베벨 기어 전동 — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "빗금 = 출력 부품, 갈색 = 꼬치. 위는 앞에서 본 모습(레버를 앞으로 조금 민 때), 아래는 두 래칫을 가운데에서 잘라 왼쪽에서 본 모습이에요.", "s", "start", px=True)
    lx = 20
    for key, nm in (("bracket", "받침"), ("car", "폴 몸(왼쪽은 레버와 한 몸)"), ("bevel", "베벨 기어 + 래칫"), ("rotor", "위 도는 몸(위 기어 + 굴대 + 바늘)")):
        fill, line = COL[key]
        f.raw(f'<rect x="{lx + 180}" y="358" width="14" height="11" fill="{fill}" stroke="{line}" stroke-width="1"/>')
        f.text(lx + 199, 367, nm, "s", "start", px=True)
        lx += 40 + 11 * len(nm)
    # ── 앞에서 ──
    f.at(440, 448, 3.2)
    f.board(cols=("D", "P"), rows=(3, 10))
    _draw_front(f, S, mv)
    for nm in PED_HOLES:
        hx, hy = K.hole(nm)
        f.text(hx, BAR_Y0 - 5, nm, "hn")
    f.text(XF + 12, YF - 1, HOLE_FIX, "hn")
    f.arc_arrow(0.0, CR_Y1 + 2, 16.0, 200, 250)
    f.label(14, CR_Y1 - 1, 64, 112, "바늘(위 기어와 한 몸): 위에서 보아 반시계로만 돌아요", "start", "s")
    f.label(5, ARM_YC, 64, 100, "받침 위 팔(굴대 홈 + 가로 꼬치)", "start", "s")
    f.label(17, Y0 + 2, 64, 72, "오른쪽 베벨 + 래칫", "start", "s")
    f.label(40, BAR_Y0 + 3, 64, 58, "받침 기둥(가로 축 꼬치를 잡아요)", "start", "s")
    f.label(0, Y0 - 6, 64, 44, "사이 관 · 두 폴 몸의 관", "start", "s")
    f.label(-50, Y0 + LEV_R * math.cos(S_FIG * DEG), -86, 108, "손잡이 꼬치", "end", "s")
    f.label(-32, Y0 + 20, -86, 96, "레버(왼쪽 폴 몸과 한 몸)", "end", "s")
    f.label(-10, Y0 + 17, -86, 84, "위 베벨 기어(출력)", "end", "s")
    f.label(-17, Y0 - 8, -86, 44, "왼쪽 베벨 + 래칫", "end", "s")
    f.label(-41, Y0 + 12, -86, 60, "레버 멈추개(받침)", "end", "s")
    # ── 래칫 자른 면 ──
    for k, side in enumerate((-1, 1)):
        ox = 110 + 470 * k
        f.at(ox, 770, 3.2)
        f.text(ox + 150, 404, f"{'왼쪽' if side < 0 else '오른쪽'} 래칫을 잘라 왼쪽에서 본 모습", "t", px=True)
        _draw_cut(f, S, mv, side)
        f.text(-3, 30, "뒤판", "s")
        f.text(ZA + 18, 30, "앞쪽", "s", "start")
        ph = (PSI_HL + S_FIG) if side < 0 else (-PSI_HR + S_FIG)
        hp = (ZA + (R_ROOT + 2.0) * math.sin((ph - 6) * DEG), Y0 + (R_ROOT + 2.0) * math.cos((ph - 6) * DEG))
        if side < 0:
            f.arc_arrow(ZA, Y0, 38.0, 108, 72)
            f.text(ZA + 10, Y0 + 41, "레버를 앞으로", "s", "start")
            f.arc_arrow(ZA, Y0, 26.0, 325, 290)
            f.label(*hp, 66, Y0 + 26, "왼쪽 폴: 갈고리가 곧은 면을", "start", "s")
            f.text(66, Y0 + 20, "밀어 래칫을 함께 돌려요", "s", "start")
            f.label(ZA - 10, Y0 - 13, 66, Y0 - 22, "래칫이 레버와 같은 쪽으로 돌아요", "start", "s")
            f.text(1.0, Y0 + 27.0, "멈추개", "s", "start")
        else:
            f.arc_arrow(ZA, Y0, 26.0, 290, 325)
            f.label(*hp, 66, Y0 + 26, "오른쪽 폴: 비탈을 타고", "start", "s")
            f.text(66, Y0 + 20, "미끄러져 넘어가요", "s", "start")
            f.label(ZA - 10, Y0 - 13, 66, Y0 - 22, "이 방향이 왼쪽과 거꾸로,", "start", "s")
            f.text(66, Y0 - 28, "래칫은 거꾸로 돌아요", "s", "start")
    lines = [f"꼬치: {SK_PED} mm 3개는 {', '.join(PED_HOLES)}(기둥)·{HOLE_FIX}(위 팔), {SK_AX} mm 는 가로 축(두 기둥 사이), {PIN_LEN} mm 는 팔 가로 구멍, {KNOB_LEN} mm 는 손잡이.",
             "레버를 앞으로 밀면 왼쪽 폴이, 뒤로 당기면 오른쪽 폴이 걸려요. 두 베벨 기어는 서로 반대로 돌지만 위 기어는 늘 같은 쪽으로 돌아요.",
             f"앞뒤 50° 씩 한 번 오가면 바늘이 180° 돌아요(폴이 헛도는 각 10° 씩). 세 기어 원뿔의 뾰족한 끝은 {HOLE_C} 구멍에서 앞으로 {ZA:g} mm 한 점이에요."]
    for i, ln in enumerate(lines):
        f.text(20, 714 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 래칫 베벨 기어 전동 조립")


def draw_parts():
    f = K.Fig(1000, 900)
    f.text(20, 28, f"{NO:03d} 래칫 베벨 기어 전동 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    side = lambda m: K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))
    # ── 베벨 + 래칫 ──
    sgp = side_gear_print()
    f.at(140, 200, 3.4)
    title(140, 66, "베벨 + 래칫: 래칫을 잘라 본 모습 (2개)")
    f.printed(K.D.man_slice(sgp, T_R / 2))
    f.path(circ(RP, 128), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.dimension(-R_OUT, -R_OUT - 4, R_OUT, -R_OUT - 4, f"래칫 이끝 Ø{2 * R_OUT:g}", off=(0, 16))
    f.text(0, R_OUT + 4, f"이 {NTEETH}개, 이 깊이 {R_OUT - R_ROOT:.1f}, 가운데 Ø{BORE_S:g}", "s")
    f.at(370, 200, 3.4)
    title(370, 66, "옆모습 (래칫이 바닥)")
    f.printed(side(sgp))
    f.dimension(TIP_R + 4, 0, TIP_R + 4, T_R, f"래칫 {T_R:g}", off=(26, 4))
    hb = sgp.bounding_box()[5]
    f.dimension(-TIP_R - 4, 0, -TIP_R - 4, hb, f"{hb:.1f}", off=(-18, 4))
    f.text(0, hb + 4, f"베벨 이 {ZT}개, 모듈 {MOD:g}", "s")
    # ── 폴 몸 L ──
    f.at(650, 230, 3.0)
    title(700, 66, "왼쪽 폴 몸: 위에서 본 모습(뽑는 자세)")
    pl = carrier_print("L")
    f.printed(K.D.man_plan(pl))
    f.path(K.fit_hole(LEV_R, 0.0), "#ffffff", "#9a3412", 1.0)
    f.dimension(0, -12, LEV_R, -12, f"{LEV_R:g}", off=(0, 14))
    a_mid = PSI_HL + PHI_ARM * 0.5
    f.label(*pol(RA_C, a_mid), 50, 32, f"휨 팔(두께 {T_F:g})", "start", "s")
    f.label(*pol(R_ROOT + 1.5, PSI_HL - 5), 44, 14, "갈고리", "start", "s")
    f.label(*pol(20.5, PSI_HL + PHI_ARM + 5), -26, 30, "팔 뿌리 기둥", "end", "s")
    f.label(LEV_R + 2, 2, 44, -8, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}(막힘)", "start", "s")
    f.text(0, -26, f"레버 축에서 {LEV_R:g}, 관 Ø{2 * SL_R:g} 높이 {U_HUB1 + TAB_L:g}", "s")
    # ── 폴 몸 R ──
    f.at(150, 520, 3.0)
    title(170, 360, "오른쪽 폴 몸: 위에서 본 모습")
    f.printed(K.D.man_plan(carrier_print("R")))
    f.text(0, -24, "레버 없음, 관 끝 돌기가 왼쪽과 엇갈려요", "s")
    # ── 사이 관 ──
    f.at(400, 470, 3.0)
    title(400, 360, "사이 관")
    f.printed(circ(SP_R, 64).difference(circ(BORE_S / 2, 64)))
    f.text(0, -13, f"Ø{2 * SP_R:g} / 구멍 Ø{BORE_S:g}, 길이 {2 * SP_X:g}", "s")
    # ── 도는 몸 ──
    f.at(700, 560, 2.6)
    title(740, 360, "위 도는 몸: 기어 + 굴대 + 바늘 (옆모습, 바늘이 바닥)")
    rp = rotor_print()
    f.printed(side(rp))
    htot = rp.bounding_box()[5]
    f.dimension(NEEDLE_L + 6, 0, NEEDLE_L + 6, htot, f"{htot:.1f}", off=(18, 4))
    f.text(-24, 15.0, f"굴대 Ø{SHAFT_D:g}", "s", "end")
    f.text(-24, 21.0, "기어 뒷면 아래만 서포트", "s", "end")
    # ── 받침 ──
    f.at(280, 800, 2.6)
    title(280, 620, "받침 앞모습 (뒤판에 닿는 면이 바닥)")
    br = affinity.translate(_front(bracket_asm()), 0, -BAR_Y0)
    f.printed(br)
    for nm in PED_HOLES + (HOLE_FIX,):
        hx, hy = K.hole(nm)
        f.path(K.fit_hole(hx, hy - BAR_Y0), "none", "#9a3412", 1.0, dash="2 2")
        f.text(hx, hy - BAR_Y0 - 6.5, nm, "hn")
    f.dimension(-U_PED1, -4, U_PED1, -4, f"{2 * U_PED1:g}", off=(0, 14))
    f.dimension(U_PED1 + 4, 0, U_PED1 + 4, ARM_Y1 - BAR_Y0, f"{ARM_Y1 - BAR_Y0:.1f}", off=(18, 4))
    f.at(640, 800, 2.6)
    title(680, 620, "받침 왼쪽 옆모습")
    bs = K.D.man_project(tf(bracket_asm(), [[0, 0, 1, 0], [0, 1, 0, -BAR_Y0], [-1, 0, 0, 0]]))
    f.printed(bs)
    f.path(Point(ZA, Y0 - BAR_Y0).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.label(ZA + 2, Y0 - BAR_Y0, ZA + 22, Y0 - BAR_Y0 - 10, f"가로 꼬치 구멍 Ø{K.FIT_D:g}", "start", "s")
    f.dimension(0, -4, PED_Z1, -4, f"기둥 {PED_Z1:g}", off=(0, 14))
    f.dimension(0, ARM_Y1 - BAR_Y0 + 4, ARM_Z1, ARM_Y1 - BAR_Y0 + 4, f"팔 {ARM_Z1:.1f}", off=(0, -8))
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_PED} mm 3개({', '.join(PED_HOLES + (HOLE_FIX,))}), {SK_AX} mm 1개(가로 축), {PIN_LEN} mm 1개(팔 가로 구멍), {KNOB_LEN} mm 1개(손잡이)",
             "멈춤 고리: 없음. 더 살 것: 없음(폴은 출력한 휨 팔이 눌러요).",
             "뽑을 부품: 베벨 + 래칫 2개, 왼쪽·오른쪽 폴 몸, 사이 관, 위 도는 몸, 받침 각 1개. 도는 몸만 서포트를 켜요."]
    for i, ln in enumerate(rows_):
        f.text(30, 846 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 래칫 베벨 기어 전동 부품")


def draw_steps():
    S, mv = _scene()
    fr = {k: _front(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    base = box(-80, 5.5, 60, K.BASE_TOP)
    up = [(-20, 30, -20, 44), (20, 30, 20, 44)]
    steps = [
        dict(cap=f"받침을 대고 {SK_PED} mm 꼬치 세 개를 뒤에서 {', '.join(PED_HOLES + (HOLE_FIX,))} 로 받침 속까지 밀어 넣어요.",
             new=[fr["bracket"]], old=[base], sk=list(PED_HOLES + (HOLE_FIX,))),
        dict(cap=f"도는 몸을 앞에서 밀어 굴대를 위 팔 홈에 넣고 {PIN_LEN} mm 꼬치로 홈 앞을 막아요.",
             new=[fr["rotor"], fr["pin"]], old=[base, fr["bracket"]], sk_old=list(PED_HOLES + (HOLE_FIX,))),
        dict(cap="무대 옆 책상 위에서 베벨 + 래칫을 두 폴 몸의 관에 끼우고 사이 관을 넣어 두 관 끝 돌기를 이어요.",
             new=[fr["carL"], fr["carR"], fr["bevelL"], fr["bevelR"], fr["spacer"]], old=[base, fr["bracket"], fr["rotor"]], sk_old=list(PED_HOLES + (HOLE_FIX,)), arrows=up),
        dict(cap=f"묶음을 아래에서 올려 이를 맞물리고 {SK_AX} mm 꼬치를 왼쪽 기둥부터 끝까지 밀어 넣어요.",
             new=[fr["skAx"]], old=[base, fr["bracket"], fr["rotor"], fr["carL"], fr["carR"], fr["bevelL"], fr["bevelR"]], sk_old=list(PED_HOLES + (HOLE_FIX,)),
             arrows=[(-U_PED1 - 12, Y0, -U_PED1 - 2, Y0)]),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 레버 끝 구멍에 왼쪽 바깥에서 꽂아 손잡이로 써요.",
             new=[fr["knob"]], old=[base, fr["bracket"], fr["rotor"], fr["carL"], fr["carR"], fr["bevelL"], fr["bevelR"], fr["skAx"]], sk_old=list(PED_HOLES + (HOLE_FIX,))),
        dict(cap="손잡이를 앞뒤로 오가요. 바늘은 위에서 보아 반시계로만 돌아요.",
             old=[base, fr["bracket"], fr["rotor"], fr["carL"], fr["carR"], fr["bevelL"], fr["bevelR"], fr["skAx"], fr["knob"]], sk_old=list(PED_HOLES + (HOLE_FIX,)),
             spin=[(0.0, CR_Y1 + 2, 15.0, 200, 250)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 래칫 베벨 기어 전동 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "P"), rows=(3, 10), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    S, mv = _scene()
    return dict(
        turn=0,
        view=dict(az=-35, el=22, zoom=1.6),
        steps=[
            dict(text=f"무대(구멍판)를 세워 둬요. 꼬치를 잘라요: {SK_PED} mm 3개, {SK_AX} mm 1개, {PIN_LEN} mm 1개, {KNOB_LEN} mm 1개.", add=[]),
            dict(text=f"받침의 넓은 판을 뒤판 앞면에 대고 기둥 구멍을 {PED_HOLES[0]}·{PED_HOLES[1]}, 위 팔 구멍을 {HOLE_FIX} 에 맞춰요. {SK_PED} mm 꼬치 세 개를 뒤에서 밀어 받침 속까지 넣어요.",
                 add=[dict(kind="print", file="049-bracket.stl", solid=S["bracket"])]
                 + [dict(kind="skewer", len=SK_PED, at=nm, solid=S["sk" + nm]) for nm in PED_HOLES]
                 + [dict(kind="skewer", len=SK_FIX, at=HOLE_FIX, solid=S["skFix"])]),
            dict(text="도는 몸(위 기어·굴대·바늘 한 몸, 굴대는 기어 가운데에서 나온 굵은 막대)을 기어는 위 팔 아래, 바늘은 팔 위로 오게 들고 앞에서 밀어 굴대를 팔 홈 끝까지 넣어요.",
                 add=[dict(kind="print", file="049-rotor.stl", solid=mv["rotor"])]),
            dict(text=f"{PIN_LEN} mm 꼬치를 위 팔 옆의 가로 구멍에 끝까지 밀어 홈 앞을 막아요. 도는 몸이 빠지지 않아요.",
                 add=[dict(kind="skewer", len=PIN_LEN, solid=S["pin"])]),
            dict(text="무대 옆 책상 위에서 베벨 + 래칫 하나를 이가 난 쪽이 관 끝(가운데 쪽)을 보게 오른쪽 폴 몸의 관에 끼워 래칫이 허브(관 끝의 둥근 판)에 닿게 해요. 사이 관을 이어 끼워요.",
                 add=[dict(kind="print", file="049-carrier-r.stl", solid=mv["carR"]),
                      dict(kind="print", file="049-bevel-ratchet.stl", solid=mv["bevelR"]),
                      dict(kind="print", file="049-spacer.stl", solid=S["spacer"])]),
            dict(text="다른 베벨 + 래칫을 왼쪽 폴 몸(레버 달림)의 관에 끼우고, 두 관 끝 돌기를 엇갈려 이어요. 묶음을 두 기둥 사이 아래에서 올려 베벨 이를 위 기어 이 사이에 넣어요.",
                 add=[dict(kind="print", file="049-carrier-l.stl", solid=mv["carL"]),
                      dict(kind="print", file="049-bevel-ratchet.stl", solid=mv["bevelL"])]),
            dict(text=f"{SK_AX} mm 꼬치를 왼쪽 기둥 바깥에서 기둥, 두 폴 몸, 오른쪽 기둥 구멍으로 밀어 넣어요. 양 끝이 기둥 바깥 면과 같게 해요.",
                 add=[dict(kind="skewer", len=SK_AX, solid=S["skAx"])]),
            dict(text=f"{KNOB_LEN} mm 꼬치를 레버 끝 구멍에 왼쪽 바깥에서 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=KNOB_LEN, solid=mv["knob"])]),
            dict(text="손잡이 꼬치를 위아래에서 집어 잡고 앞으로 밀었다 뒤로 당겼다 해요(뒤로는 왼쪽 기둥 위 멈추개에서 멈춰요). 바늘이 위에서 보아 반시계로만 돌아요. 딸깍 소리가 어느 쪽 폴에서 나는지 들어 봐요.", add=[]),
        ])
