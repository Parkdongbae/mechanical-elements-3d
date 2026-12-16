# 026 크라운 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m026.ts, 설계표 docs/mm507-sheets/026.md 를 참고.
# 면(앞면)에 이가 선 크라운 기어와 세로 축의 평기어(피니언)가 직각으로 맞물린다. 피니언(20이)을 손잡이로 돌리면 크라운(24이)이 5/6 빠르기로 돈다.
#
# 배치: 크라운 축은 뒤판 K6 구멍의 꼬치(앞뒤 방향), 피니언 축은 세로(위아래 방향). 두 축이 직각이에요.
#   피니언은 굴대(Ø6)와 한 몸이고, 뒤판에 꼬치 못 4개로 붙인 전용 받침의 두 팔 구멍(위·아래)에 끼워 돌아요.
#   피니언은 크라운 윗부분의 이와 맞물려요(모델과 같은 자리). 손잡이는 굴대 맨 위(받침 위)에 끼워 위에서 돌려요.
# 크라운의 이 모양은 이 파일 안에서 만들어요: 피니언(인벌류트 평기어)을 크라운에 대고 함께 돌린 자취(포락)를 이 고리에서 파냈어요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 크라운 자리 좌표(로컬): 원점 = 크라운 가운데, Z = 크라운 축(앞 +), 피치 평면 Z = 0. 조립 z = Z + Z_F, y = Y + CY.
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 26
NAME = "크라운 기어"
MODEL = "m026"

# ═════════════════ 기어 치수 ═════════════════
M = 2.5                          # 모듈(모델 0.028 × 50 = 1.4 mm 를 키움 — 이가 굵어야 출력해서 버텨요)
NP, NC = 20, 24                  # 피니언 : 크라운 잇수(모델과 같음)
RP = NP * M / 2                  # 피니언 피치 반지름 25
RA = RP + M                      # 피니언 이끝 27.5
RF = RP - 1.25 * M               # 피니언 이뿌리 21.875
RM = NC * M / 2                  # 크라운 맞물림(피치) 반지름 30
R1, R2 = 28.5, 34.0              # 크라운 이가 서는 고리(안쪽·바깥 반지름)
R_OUT = R2 + 0.5                 # 크라운 판 반지름
Z_ROOT = -(M + 1.0)              # 크라운 이뿌리 면(판 앞면) −3.5: 피니언 이끝(−2.5)과 1 mm
Z_TIP = 0.6                      # 크라운 이끝 면: 피니언 이뿌리(+3.125)와 2.5 mm — 바깥쪽 이가 뾰족해지지 않게 낮게
CLR = 0.3                        # 이를 팔 때 피니언을 키운 틈(한쪽)
DZ_CUT = (0.0, -0.35, -0.7)      # 이를 팔 때 피니언을 크라운 쪽으로 이만큼 당겨서도 판다(크라운 앞 고리 틈 0.5 + 굴대 틈 0.2)
PH_SWEEP = 52.0                  # 이 하나를 팔 때 돌려 보는 크라운 각(±)
PH_STEP = 0.5

# ═════════════════ 자리 ═════════════════
HOLE_C = "K6"                    # 크라운 축(꼬치) (0, 70)   모델 (0, 75) 에서 5 mm 내림
CX, CY = K.hole(HOLE_C)
PINS = ("J11", "L11", "J12", "L12")   # 받침 꼬치 못
# 앞뒤(z) 쌓기: 뒤 고리 0~2 · 크라운 판 2~6 · 이 6~10.1 · 허브 앞 11.5 · 앞 고리 12~14
RING_T = 2.0
PT = 4.0                         # 크라운 판 두께
Z_CB = RING_T                    # 크라운 뒷면 z(뒤 고리에 기대요 — 맞물림 힘이 크라운을 뒤로 밀어요)
Z_F = Z_CB + PT - Z_ROOT         # 크라운 피치 평면 z = 9.5
Z_P = Z_F + RP                   # 피니언 축 z = 34.5
BOSS_R = 6.5                     # 크라운 허브 반지름
Z_BOSS = 11.5                    # 크라운 허브 앞면 z
RING_F = (Z_BOSS + 0.5, Z_BOSS + 0.5 + RING_T)   # 앞 고리 z 12~14
SK_C = 20                        # 크라운 축 꼬치: 뒤판 6 + 앞 14
FRONT_PLAY = RING_F[0] - Z_BOSS  # 크라운이 앞으로 갈 수 있는 거리 0.5

# 위아래(y) 쌓기(크라운 로컬 Y = y − CY)
YB, YT = R1 - 1.0, R2 + 1.0      # 피니언 이 아래·위(로컬) 27.5~36 → y 97.5~106
FW = YT - YB                     # 피니언 이 폭 8.5
ARM_LO = (CY + YT + 0.5, CY + YT + 6.5)          # 아래 팔 y 106.5~112.5
ARM_HI = (129.0, 135.0)                          # 위 팔
PLATE_Y = (ARM_LO[0], 134.8)                     # 받침 판(뒤판에 닿음) y
PLATE_X = 15.0
PLATE_T = 8.0
ARM_HX = 6.5                     # 팔 반폭(x)
SIDE_IN = 4.5                    # 옆벽 안쪽 x(굴대 반지름 3 과 1.5 띄움)
SHAFT_R = 3.0                    # 피니언 굴대(한 몸) Ø6
BORE_R = SHAFT_R + 0.2           # 팔 구멍 Ø6.4 (한쪽 0.2)
ARM_Z1 = Z_P + BORE_R + 2.8      # 팔 앞끝 z 40.5
SK_PIN = 15                      # 받침 못: 뒤판 6 + 판 8 + 1
# 손잡이(크랭크)
CR_Y0 = ARM_HI[1]                # 손잡이 허브 아랫면 = 위 팔 윗면(여기에 얹혀 피니언을 매달아요)
CR_BOSS = 0.5                    # 허브만 0.5 mm 더 두꺼워 팔 부분은 받침에서 떠요
CR_T = 5.0
CR_Y1 = CR_Y0 + CR_BOSS + CR_T   # 손잡이 윗면 = 굴대 끝 140.5
KNOB_R = 20.0                    # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 mm 이상)
CR_W = 12.0
CR_PAD = 6.5
CR_HUB = 6.5
KEY_F = 2.2                      # 굴대 끝 두 면 깎음(평면 사이 4.4)
KEY_FIT = K.FIT_D - K.SKEWER_D   # 손잡이 구멍 여유(지름) — 꼭 끼는 구멍 여유와 같아요
KEY_Y0 = ARM_HI[1] - 0.5         # 두 면 깎은 곳 시작 y
KNOB_LEN = 30
# 피니언 바퀴살 창
P_HUB = 7.0
P_RIM_IN = RF - 3.0
C_RIM_IN = R1 - 2.5              # 크라운 판 창 바깥
SPOKE_W = 5.0

DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def spokes2d(n, r_out, w, deg0=45.0):
    return unary_union([affinity.rotate(box(0, -w / 2, r_out + 1, w / 2), deg0 + 360.0 / n * i, (0, 0)) for i in range(n)])


def windows2d(r_in, r_out, n=4, w=SPOKE_W, deg0=45.0):
    return circ(r_out).difference(circ(r_in)).difference(spokes2d(n, r_out, w, deg0))


def xz_prism(poly, y0, y1):
    """(X, Z) 평면 모양을 Y 방향(y0~y1)으로 민 입체 — 피니언·손잡이·팔 구멍처럼 세로 축 둘레 부품"""
    p = affinity.scale(poly, 1, -1, origin=(0, 0))
    return K.prism(p, y0, y1).transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cyl_y(x, z, y0, y1, r, seg=48):
    return xz_prism(circ(r, seg, x, z), y0, y1)


def teardrop_flat(cx, cz, r):
    """+Z 쪽(뽑을 때 위)이 45° 로 좁아지다 원 꼭대기 높이에서 평평하게 끝나는 구멍 — 받침 없이 뽑고, 굴대가 닿는 앞쪽은 원과 같아요"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cz + k), (cx, cz + r * math.sqrt(2)), (cx + k, cz + k)])
    return unary_union([Point(cx, cz).buffer(r, 64), tri.intersection(box(cx - r, cz, cx + r, cz + r))])


# ═════════════════ 피니언(크라운 로컬 X·Z 평면) ═════════════════
@lru_cache(None)
def _gear2d():
    return K.CM.involute_gear(NP, M)


def pinion_xz(theta, buf=0.0, extra=None):
    """피니언 자른 모양(크라운 로컬 X, Z). theta = 위에서 보아 반시계로 돈 각(도). theta = 0 이면 이 하나가 크라운 쪽(−Z)을 봐요.
    +Y 축 둘레 θ 회전 = (X, Z) 평면에서 −θ 회전"""
    g = _gear2d()
    if extra is not None:
        g = extra(g)
    if buf:
        g = g.buffer(buf, 8)
    g = affinity.rotate(g, -90.0 - theta, origin=(0, 0))
    return affinity.translate(g, 0.0, RP)


def theta_of(phi):
    """크라운 각 φ(앞에서 보아 반시계) → 피니언 각 θ(위에서 보아 반시계). 같은 쪽으로 돌아요"""
    return phi * NC / NP


# ═════════════════ 크라운 기어(로컬) ═════════════════
@lru_cache(None)
def crown_teeth():
    """이 고리(R1~R2, Z_ROOT~Z_TIP)에서 피니언이 지나간 자리(틈 CLR)를 파낸 이들"""
    clip = box(-RA - 1, Z_ROOT - 1.0, RA + 1, Z_TIP + 0.6)
    n = int(round(2 * PH_SWEEP / PH_STEP))
    cuts = []
    for i in range(n + 1):
        ph = -PH_SWEEP + PH_STEP * i
        g0 = pinion_xz(theta_of(ph), CLR)
        g = unary_union([affinity.translate(g0, 0, dz) for dz in DZ_CUT]).intersection(clip)
        if g.is_empty:
            continue
        cuts.append(xz_prism(g, YB - 1.0 - CLR, YT + 1.0 + CLR).rotate((0, 0, -ph)))
    U = mf.Manifold.batch_boolean(cuts, mf.OpType.Add)
    p = 360.0 / NC
    eps = 0.5
    a0, a1 = math.radians(90 - p / 2 - eps), math.radians(90 + p / 2 + eps)
    wedge = Polygon([(0, 0)] + [(R2 * 1.5 * math.cos(a0 + (a1 - a0) * k / 24), R2 * 1.5 * math.sin(a0 + (a1 - a0) * k / 24)) for k in range(25)])
    one = U ^ K.prism(wedge, Z_ROOT, Z_TIP + 1.0)
    allc = mf.Manifold.batch_boolean([one.rotate((0, 0, p * k)) for k in range(NC)], mf.OpType.Add)
    ring = K.prism(circ(R2, 256).difference(circ(R1, 256)), Z_ROOT - 0.01, Z_TIP)
    return ring - allc


def crown_plate2d():
    return circ(R_OUT, 256).difference(windows2d(BOSS_R + 0.5, C_RIM_IN)).difference(K.turn_hole())


@lru_cache(None)
def crown_local():
    """크라운(로컬): 판(창 4개) + 허브 + 이. 뒷면 Z = Z_ROOT − PT"""
    zb = Z_ROOT - PT
    m = K.prism(crown_plate2d(), zb, Z_ROOT)
    m = m + K.prism(circ(BOSS_R, 64).difference(K.turn_hole()), zb, Z_BOSS - Z_F)
    m = m + crown_teeth()
    return m


def crown_print():
    """뒷면이 바닥. 이·허브가 위로 서요(이 옆면은 위로 갈수록 좁아져 받침 없음)"""
    return crown_local().translate((0.0, 0.0, PT - Z_ROOT))


def crown_asm(phi=0.0):
    return crown_local().rotate((0, 0, phi)).translate((CX, CY, Z_F))


# ═════════════════ 피니언 + 굴대(한 몸) ═════════════════
def key_shape(cx=0.0, cz=0.0, grow=0.0):
    r = SHAFT_R + grow / 2
    f = KEY_F + grow / 2
    return Point(cx, cz).buffer(r, 64).intersection(box(cx - r - 1, cz - f, cx + r + 1, cz + f))


def _pinion_layers(theta):
    """(X, Z) 평면 모양과 y 범위(크라운 로컬 X·Z, 조립 y) 목록"""
    gear = pinion_xz(theta, extra=lambda g: g.difference(windows2d(P_HUB, P_RIM_IN)))
    c = (0.0, RP)
    rot = lambda g: affinity.rotate(g, -theta, origin=c)  # noqa: E731
    e = 0.01
    return [(gear, CY + YB, CY + YT),
            (circ(SHAFT_R, 64, *c), CY + YT - e, KEY_Y0 + e),
            (rot(key_shape(*c)), KEY_Y0, CR_Y1)]


def pinion_asm(theta=0.0, dz=0.0):
    m = None
    for g, y0, y1 in _pinion_layers(theta):
        s = xz_prism(g, y0, y1)
        m = s if m is None else m + s
    return m.translate((CX, 0.0, Z_F + dz))


def pinion_print():
    """이 아랫면이 바닥, 굴대가 위로 서요(받침 없음)"""
    m = None
    for g, y0, y1 in _pinion_layers(0.0):
        s = K.prism(affinity.translate(g, 0, -RP), y0 - (CY + YB), y1 - (CY + YB))
        m = s if m is None else m + s
    return m


def pinion_teeth_local(theta, dz=0.0):
    """맞물림 검사용: 피니언 이만(크라운 로컬)"""
    return xz_prism(pinion_xz(theta), YB, YT).translate((0, 0, dz))


# ═════════════════ 손잡이(크랭크) ═════════════════
def crank_plan():
    """축이 원점, 손잡이 꼬치 구멍이 +X 로 KNOB_R"""
    g = unary_union([LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_W / 2, 48), circ(CR_HUB, 64), circ(CR_PAD, 64, KNOB_R, 0)])
    return g.difference(key_shape(grow=KEY_FIT)).difference(K.fit_hole(KNOB_R, 0))


def crank_print():
    """윗면이 바닥(뒤집어 뽑음): 판 5 mm 위에 허브 0.5 mm 가 서요. 받침 없음"""
    m = K.prism(crank_plan(), 0, CR_T)
    return m + K.prism(circ(CR_HUB, 64).difference(key_shape(grow=KEY_FIT)), CR_T - 0.01, CR_T + CR_BOSS)


def _crank_dir(theta):
    """손잡이 팔이 가리키는 (X, Z) 평면 각(도). 손잡이 가운데 구멍의 평평한 면이 굴대 끝과 같은 쪽을 보게(θ = 0 에서 오른쪽 +X)"""
    return -theta


def crank_asm(theta=0.0):
    c = (0.0, RP)
    g = affinity.translate(affinity.rotate(crank_plan(), _crank_dir(theta), origin=(0, 0)), *c)
    hub = affinity.translate(circ(CR_HUB, 64).difference(key_shape(grow=KEY_FIT)), *c)
    hub = affinity.rotate(hub, _crank_dir(theta), origin=c)
    m = xz_prism(g, CR_Y0 + CR_BOSS, CR_Y1) + xz_prism(hub, CR_Y0, CR_Y0 + CR_BOSS + 0.01)
    return m.translate((CX, 0.0, Z_F))


def knob_xz(theta=0.0):
    a = math.radians(_crank_dir(theta))
    return CX + KNOB_R * math.cos(a), Z_P + KNOB_R * math.sin(a)


def knob_skewer(theta=0.0):
    x, z = knob_xz(theta)
    return cyl_y(x, z, CR_Y0 + CR_BOSS, CR_Y0 + CR_BOSS + KNOB_LEN, K.SKEWER_D / 2, 32)


# ═════════════════ 전용 받침(뒤판에 붙는 판 + 두 팔 + 옆벽) ═════════════════
def bracket_asm():
    """조립 좌표 그대로가 뽑는 자세(뒤판에 닿는 판이 바닥 z = 0). 팔 구멍은 위가 평평한 눈물 모양"""
    plate = box(CX - PLATE_X, PLATE_Y[0], CX + PLATE_X, PLATE_Y[1]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in PINS]))
    m = K.prism(plate, 0.0, PLATE_T)
    e = 0.01
    for y0, y1 in (ARM_LO, ARM_HI):
        m = m + bx(CX - ARM_HX, CX + ARM_HX, y0, y1, PLATE_T - e, ARM_Z1)
    for s in (-1, 1):
        xa, xb = sorted((CX + s * SIDE_IN, CX + s * ARM_HX))
        m = m + bx(xa, xb, ARM_LO[1] - e, ARM_HI[0] + e, PLATE_T - e, ARM_Z1)
    bore = xz_prism(teardrop_flat(CX, Z_P, BORE_R), ARM_LO[0] - 1, ARM_HI[1] + 1)
    return m - bore


def bracket_print():
    return bracket_asm()


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="026-crown.stl", label=f"크라운 기어({NC}이, 앞면에 이가 선 바퀴, 지름 {2 * R_OUT:g} mm)", count=1, make=crown_print,
         pose="뒷면(이가 없는 납작한 면)을 바닥에 놓고 이가 위로 서게 뽑아요. 이 옆면이 위로 갈수록 좁아져 받침(서포트) 없이 뽑혀요"),
    dict(file="026-pinion.stl", label=f"피니언({NP}이 평기어) + 굴대(한 몸)", count=1, make=pinion_print,
         pose="기어 면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 받침 없음(굴대가 길어 쓰러지지 않게, 출력할 때 바닥 둘레에 얇은 테두리(브림)를 켜면 좋아요)"),
    dict(file="026-bracket.stl", label="피니언 받침(뒤판에 붙는 판 + 두 팔)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 판을 바닥에 놓고 팔이 위로 서게 뽑아요. 팔 구멍은 위가 평평한 눈물 모양이라 받침 없음"),
    dict(file="026-crank.stl", label="손잡이(크랭크)", count=1, make=crank_print,
         pose="윗면을 바닥에 놓고(허브 0.5 mm 턱이 위로) 납작하게 뽑아요. 받침 없음"),
]
SKEWERS = [
    dict(len=SK_C, count=1, use="크라운 축(뒤에 2 mm 고리, 앞에 2 mm 고리)", at=[HOLE_C]),
    dict(len=SK_PIN, count=4, use="받침 꼬치 못(받침 판을 지나 뒤판까지)", at=list(PINS)),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 위에서 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

GUIDE = dict(
    principle="크라운 기어는 바퀴의 앞면에 이가 서 있는 기어예요(왕관처럼 생겨서 크라운이라고 해요). "
              "보통 기어(평기어)인 피니언을 그 이에 옆으로 대면 두 축이 직각으로 만나도 힘이 전해져요. "
              f"손잡이로 세로 축의 피니언({NP}이)을 돌리면 앞뒤 축의 크라운({NC}이)이 따라 돌아요. "
              f"피니언이 한 바퀴 돌면 이 {NP}개가 지나가므로 크라운은 {NP}/{NC}, 곧 5/6 바퀴 돌아요.",
    steps=[
        f"꼬치를 잘라요: {SK_C} mm 1개, {SK_PIN} mm 4개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"크라운 축: {HOLE_C} 구멍에 {SK_C} mm 꼬치를 뒤에서 꽂아 뒤끝이 뒤판 뒷면과 같게 해요. 앞에서 2 mm 고리 1개를 뒤판 앞면까지 밀어 넣어요.",
        "크라운 기어를 이가 앞을 보게 꼬치에 끼워 뒤 고리에 닿게 해요. 허브(크라운 가운데 솟은 부분) 앞에서 0.5 mm 띄워 2 mm 고리를 끼워요(꼬치 끝과 고리 앞면이 같아요). 크라운이 가볍게 도는지 봐요.",
        "피니언: 받침을 손에 들고, 피니언 굴대를 아래 팔 구멍에 먼저, 그다음 위 팔 구멍에 아래에서 끝까지 밀어 넣어요.",
        f"손잡이: 손잡이 가운데 구멍(두 면이 평평해요)을 굴대 끝 평평한 면에 맞춰, 피니언을 아래에서 받친 채 꾹 눌러 끼워요. "
        f"손잡이 끝 구멍에 {KNOB_LEN} mm 꼬치를 위에서 꽂아 아래끝이 손잡이 아랫면과 같게 해요.",
        f"받침을 앞에서 뒤판으로 밀어 피니언 이를 크라운 윗부분의 이 사이에 넣어요(안 들어가면 손잡이를 조금 돌려요). "
        f"판 구멍을 {'·'.join(PINS)} 구멍에 맞추고 {SK_PIN} mm 꼬치 못 4개를 앞에서 눌러 끼워요.",
        "손잡이 꼬치를 잡고 위에서 보아 시계 반대 방향으로 돌려요. 크라운이 앞에서 보아 시계 반대 방향으로 천천히 돌아요.",
    ],
    ask=[
        f"피니언을 6바퀴 돌리면 크라운은 몇 바퀴 돌까요? 크라운의 이({NC}개)와 피니언의 이({NP}개)로 생각해 봐요.",
        "손잡이를 반대로 돌리면 크라운은 어느 쪽으로 돌까요? 피니언을 크라운 아랫부분에 맞물리면 어떻게 될까요?",
    ],
    simplify=[
        "3D 모델은 크라운 축이 옆(왼쪽·오른쪽)으로 누워 있어요. 뒤판에서는 크라운 축을 뒤판 구멍의 꼬치(앞뒤 방향)로 바꿔 크라운이 뒤판 앞에서 돌게 했어요. "
        "피니언 축이 세로이고 피니언이 크라운 윗부분의 이와 맞물리는 것은 모델과 같아요.",
        f"이 수(피니언 {NP} : 크라운 {NC})와 속도 비는 모델과 같아요. 이를 굵게 하려고 모듈(이 하나의 크기를 나타내는 수)을 모델의 1.4 mm 에서 {M:g} mm 로 키워 두 기어가 모델보다 약 1.8배 커요.",
        "모델의 크라운 이는 단순한 쐐기 모양이에요. 출력판은 피니언을 크라운에 대고 함께 돌린 자취로 이를 파서, 이가 고르게 맞물려요. "
        f"그래서 크라운 이는 안쪽과 바깥쪽 모양이 조금 달라요. 이가 너무 가늘어지지 않게 이가 서는 고리를 폭 {R2 - R1:g} mm 로 좁게 했어요.",
        f"크라운 가운데는 모델의 위치에서 가장 가까운 구멍 {HOLE_C} 로 5 mm 내렸어요. 피니언 축도 같은 세로줄(K)에 있어요.",
        "모델의 축을 받치는 받침 2개 대신 뒤판에 꼬치 못으로 붙인 출력 받침 하나가 피니언 굴대를 위·아래 두 팔로 잡아요. "
        "피니언은 정확한 자리에서 돌아야 해서 꼬치 대신 피니언과 한 몸인 굴대(Ø6, 구멍과 한쪽 0.2 mm 틈)를 써요.",
        "손잡이는 모델에 없어요. 피니언 굴대 맨 위에 손잡이를 끼워 받침 위에서 돌려요.",
    ],
    note="크라운은 뒷면을 바닥에, 피니언은 기어 면을 바닥에(굴대가 위로), 받침은 판을 바닥에, 손잡이는 윗면을 바닥에 놓고 모두 받침(서포트) 없이 뽑아요. "
         "이가 얇으니 층 높이 0.2 mm 이하, 벽 3겹 이상, 채움 20% 이상을 권해요. 피니언 굴대가 팔 구멍에 빡빡하면 구멍을 줄로 살짝 다듬어요.",
)


# ═════════════════ 검사용 입체 ═════════════════
def _ring(x, y, z0, t=RING_T):
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, z0))


def crown_skewer():
    return cyl_z(CX, CY, -K.BOARD_T, SK_C - K.BOARD_T, K.SKEWER_D / 2)


def pin_skewer(h):
    x, y = K.hole(h)
    return cyl_z(x, y, -K.BOARD_T, SK_PIN - K.BOARD_T, K.SKEWER_D / 2)


def statics():
    d = dict(board=bx(-115, 115, 3, 173, -K.BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -33, 63),
             bracket=bracket_asm(), cskew=crown_skewer(), ringB=_ring(CX, CY, 0.0), ringF=_ring(CX, CY, RING_F[0]))
    for h in PINS:
        d["pin" + h] = pin_skewer(h)
    return d


# ═════════════════ 맞물림 계산 ═════════════════
def mesh_overlap(phi, dth=0.0, dz=0.0):
    """크라운 로컬에서: 크라운은 그대로, 피니언을 −φ 돌려 놓고 겹친 부피(mm³). dz < 0 = 피니언이 크라운 쪽으로 다가감"""
    pin = pinion_teeth_local(theta_of(phi) + dth, dz).rotate((0, 0, -phi))
    return vol(crown_teeth() ^ pin)


def free_play(phi, dz=0.0, lim=9.0, it=9):
    """크라운을 잡고 피니언을 양쪽으로 돌려 볼 때 이가 닿기까지의 각(도) 합"""
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, lim
        if mesh_overlap(phi, sg * hi, dz) < 1e-3:
            out.append(lim)
            continue
        for _ in range(it):
            mid = (lo + hi) / 2
            if mesh_overlap(phi, sg * mid, dz) < 1e-3:
                lo = mid
            else:
                hi = mid
        out.append(lo)
    return out[0] + out[1]


@lru_cache(None)
def tooth_section(y_local):
    """크라운 이를 로컬 Y = y_local 평면으로 자른 모양(X, Z)"""
    m = crown_teeth().transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])   # (X, Y, Z) → (X, −Z, Y)
    g = K.D.man_slice(m, y_local)
    return affinity.scale(g, 1, -1, origin=(0, 0))


@lru_cache(None)
def tooth_face(z_local):
    """크라운 이를 로컬 Z 평면으로 자른 모양(앞에서 본 X, Y)"""
    return K.D.man_slice(crown_teeth(), z_local)


def land_widths(z_local, radii):
    """반지름마다 이 두께(호 길이, mm) — 가장 얇은 이"""
    g = tooth_face(z_local)
    p = 360.0 / NC
    out = []
    for r in radii:
        ann = circ(r + 0.05, 720).difference(circ(r - 0.05, 720))
        a0, a1 = math.radians(90), math.radians(90 + p)
        wd = Polygon([(0, 0)] + [(R2 * 2 * math.cos(a0 + (a1 - a0) * k / 30), R2 * 2 * math.sin(a0 + (a1 - a0) * k / 30)) for k in range(31)])
        out.append(g.intersection(ann).intersection(wd).area / 0.1)
    return out


# ═════════════════ 그림 ═════════════════
def crown_front(phi=0.0, op_teeth=True):
    """앞에서 본 크라운: 판(창) + 이(가운데 높이에서 자른 모양)"""
    plate = affinity.rotate(crown_plate2d(), phi, origin=(0, 0))
    t = affinity.rotate(tooth_face((Z_ROOT + Z_TIP) / 2), phi, origin=(0, 0))
    return affinity.translate(plate, CX, CY), affinity.translate(t, CX, CY)


def pinion_front():
    """앞에서 본 피니언(옆으로 누운 원판 = 직사각형) + 굴대"""
    return box(CX - RA, CY + YB, CX + RA, CY + YT), box(CX - SHAFT_R, CY + YT, CX + SHAFT_R, CR_Y1)


def pinion_tooth_lines(theta=0.0):
    """앞에서 보이는 피니언 이끝 줄(x 위치)"""
    xs = []
    for k in range(NP):
        a = math.radians(-90.0 - theta + 360.0 / NP * k)   # (X, Z) 평면에서 이 가운데 방향
        if math.sin(a) > 0.05:                               # 앞쪽(+Z) 반
            xs.append(CX + RA * math.cos(a))
    return xs


def bracket_front():
    plate = box(CX - PLATE_X, PLATE_Y[0], CX + PLATE_X, PLATE_Y[1]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in PINS]))
    arms = unary_union([box(CX - ARM_HX, y0, CX + ARM_HX, y1) for y0, y1 in (ARM_LO, ARM_HI)]
                       + [box(CX + s * SIDE_IN - (ARM_HX - SIDE_IN) * (s < 0), ARM_LO[1], CX + s * SIDE_IN + (ARM_HX - SIDE_IN) * (s > 0), ARM_HI[0]) for s in (-1, 1)])
    return plate, arms


def crank_front(theta=0.0):
    """앞에서 본 손잡이(가로 막대)와 손잡이 꼬치"""
    x, _ = knob_xz(theta)
    xa, xb = sorted((CX, x))
    bar = unary_union([box(xa - CR_PAD, CR_Y0 + CR_BOSS, xb + CR_PAD, CR_Y1), box(CX - CR_HUB, CR_Y0, CX + CR_HUB, CR_Y1)])
    sk = box(x - K.SKEWER_D / 2, CR_Y0 + CR_BOSS, x + K.SKEWER_D / 2, CR_Y0 + CR_BOSS + KNOB_LEN)
    return bar, sk


TH_DRAW = -40.0                  # 그림 속 손잡이 각(손잡이가 오른쪽 앞)


def draw_assembly():
    f = K.Fig(1080, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습과 옆에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 파란 글자 = 꼬치를 꽂는 구멍. 피니언은 세로 축이라 앞에서 보면 납작한 띠로 보여요.", "s", "start", px=True)
    # ── 앞에서 본 모습 ──
    sc = 2.45
    f.at(60 + sc * 48, 80 + sc * 178, sc)
    f.board(cols=("F", "P"), rows=(1, 15))
    phi = TH_DRAW * NP / NC
    plate, teeth = crown_front(phi)
    f.printed(plate, 0.75)
    f.printed(teeth, 1.0, "hp2", 0.8)
    f.path(circ(K.RING_OD / 2, 48, CX, CY), "#dbe3ec", "#64748b", 1.0)
    f.skewer_end(CX, CY, HOLE_C, dy=-10.0)
    bp, ba = bracket_front()
    f.printed(bp, 0.5)
    f.printed(ba, 0.9)
    for h in PINS:
        x, y = K.hole(h)
        f.skewer_end(x, y, "")
        f.text(x + (6.0 if x > CX else -6.0), y - 1.3, h, "hn", "start" if x > CX else "end")
    pg, sh = pinion_front()
    f.printed(pg, 1.0, "hp2")
    for x in pinion_tooth_lines(TH_DRAW):
        f.line(x, CY + YB, x, CY + YT, "lead")
    f.printed(sh.difference(unary_union([box(CX - 9, y0, CX + 9, y1) for y0, y1 in (ARM_LO, ARM_HI)])), 1.0)
    bar, ks = crank_front(TH_DRAW)
    f.printed(bar, 1.0)
    f.path(ks, "#d9b47a", "#6b4f2a", 0.9)
    f.arc_arrow(CX, CY, R_OUT + 6, 200, 250)
    f.text(CX - 48, 13.0, "크라운이 도는 쪽", "s", "start")
    f.label(CX + 24, CY - 22, 62, 40, f"크라운 기어({NC}이)", "start", "s")
    f.label(CX + RA - 2, CY + YB + 2, 62, 94, f"피니언({NP}이)", "start", "s")
    f.label(CX + PLATE_X, 114, 62, 114, "피니언 받침", "start", "s")
    f.label(CX + CR_HUB, (CR_Y0 + CR_Y1) / 2, 62, 140, "손잡이", "start", "s")
    f.label(knob_xz(TH_DRAW)[0] + 2.5, 158, 62, 160, "손잡이 꼬치", "start", "s")
    f.text(CX, -4.0, "앞에서 본 모습", "t")
    # ── 옆에서 본 모습(오른쪽에서: 왼쪽이 뒤판, 오른쪽이 앞) ──
    sv = 2.45
    ox = 640
    f.at(ox, 80 + sv * 178, sv)
    f.path(box(-K.BOARD_T, 3, 0, 173), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(-K.BOARD_T - 2, 0, 66, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, CY - K.SKEWER_D / 2, SK_C - K.BOARD_T, CY + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_CB, CY - R_OUT, Z_CB + PT, CY + R_OUT), 0.8)                    # 판
    f.printed(box(Z_CB + PT, CY - R2, Z_F + Z_TIP, CY + R2), 0.45)                  # 이(모든 이가 겹쳐 보임)
    f.printed(box(Z_CB + PT, CY + R1, Z_F + Z_TIP, CY + R2), 1.0, "hp2")            # 맞물리는 윗부분 이
    f.printed(box(Z_CB, CY - BOSS_R, Z_BOSS, CY + BOSS_R), 0.9)                    # 허브
    for z0 in (0.0, RING_F[0]):
        f.path(box(z0, CY - K.RING_OD / 2, z0 + RING_T, CY + K.RING_OD / 2), "#dbe3ec", "#64748b", 1.0)
    f.printed(box(0, PLATE_Y[0], PLATE_T, PLATE_Y[1]), 0.8)                          # 받침 판
    for y0, y1 in (ARM_LO, ARM_HI):
        f.printed(box(PLATE_T, y0, ARM_Z1, y1), 1.0)
    f.printed(box(PLATE_T, ARM_LO[1], ARM_Z1, ARM_HI[0]), 0.3)                       # 옆벽(뒤에 굴대)
    f.path(box(Z_P - SHAFT_R, CY + YT, Z_P + SHAFT_R, CR_Y1), "none", "#b45309", 1.0, dash="3 2")
    f.printed(box(Z_P - RA, CY + YB, Z_P + RA, CY + YT), 1.0, "hp2")                 # 피니언(옆에서 본 원판)
    kz = Z_P + KNOB_R
    f.printed(box(Z_P - CR_HUB, CR_Y0, kz + CR_PAD, CR_Y1), 1.0)                     # 손잡이(꼬치가 앞에 올 때)
    f.path(box(kz - K.SKEWER_D / 2, CR_Y0 + CR_BOSS, kz + K.SKEWER_D / 2, CR_Y0 + CR_BOSS + KNOB_LEN), "#d9b47a", "#6b4f2a", 0.9)
    for h in PINS[:3:2]:
        y = K.hole(h)[1]
        f.path(box(-K.BOARD_T, y - K.SKEWER_D / 2, SK_PIN - K.BOARD_T, y + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.8)
    f.line(Z_P, CY + YB - 10, Z_P, CR_Y1 + 40, "lead", extra=' stroke-dasharray="6 3"')
    f.text(Z_P + 2, CR_Y1 + 37, "피니언 축(세로)", "s", "start")
    f.line(-12, CY, 30, CY, "lead", extra=' stroke-dasharray="6 3"')
    f.text(31, CY - 1.2, "크라운 축(앞뒤)", "s", "start")
    f.text(-3, 166, "뒤판", "s")
    f.text(Z_P + RA + 2, CY + (YB + YT) / 2 - 1.5, "피니언", "s", "start")
    f.text(Z_F + 4, CY + 20, "크라운", "s", "start")
    f.text(ARM_Z1 + 2, (ARM_LO[0] + ARM_LO[1]) / 2 - 1.5, "아래 팔", "s", "start")
    f.text(ARM_Z1 + 2, (ARM_HI[0] + ARM_HI[1]) / 2 - 3.5, "위 팔", "s", "start")
    f.text(25, -6.0, "옆에서 본 모습(왼쪽이 뒤판)", "t")
    # ── 위에서 본 맞물림(자른 모습) ──
    sm = 6.5
    oy = 80 + sc * 178 + 60
    f.text(20, oy, "위에서 본 맞물림 — 크라운 윗부분의 이를 피니언 높이 가운데에서 자른 모습(아래가 뒤판 쪽, 위가 앞)", "t", "start", px=True)
    zt = 17.0
    f.at(40 + sm * 36, oy + 30 + sm * zt, sm)
    yl = (R1 + R2) / 2
    sec = tooth_section(yl)
    f.path(box(-34, Z_ROOT - 2.0, 34, Z_ROOT), "#fde7c8", "#b45309", 0.8)
    f.printed(sec, 1.0)
    f.printed(pinion_xz(0.0).intersection(box(-34, -10, 34, zt)), 1.0, "hp2", 1.0)
    f.path(circ(RP, 160, 0, RP).intersection(box(-34, -10, 34, zt)).boundary.buffer(0.08), "#2563eb", "none", 0)
    f.line(-34, 0, 34, 0, "lead", extra=' stroke-dasharray="4 3"')
    f.text(-34, 0.8, "크라운 피치 면", "s", "start")
    f.text(-34, Z_ROOT - 4.6, "크라운 판(뒤판 쪽)", "s", "start")
    f.label(-11.5, -1.0, -26, 7, "크라운 이(자른 모습)", "end", "s")
    f.text(0, 11.0, "피니언(자른 모습)", "s")
    f.text(0, 8.2, f"피니언 축은 {RP:g} mm 앞쪽", "s")
    # 설명 글
    lines = [
        "크라운의 이는 바퀴의 앞면에 서 있고, 피니언의 이는 세로로 길쭉해요.",
        "피니언 이가 크라운 이 사이에 하나씩 들어가 밀어 줘요. 두 축은 직각이에요.",
        f"피니언 1바퀴 = 이 {NP}개가 지나감 → 크라운은 {NP}/{NC} = {NP / NC:.2f} 바퀴.",
        "손잡이를 위에서 보아 시계 반대 방향으로 돌리면",
        "크라운은 앞에서 보아 시계 반대 방향으로 돌아요.",
        "",
        f"꼬치: {SK_C} mm × 1 ({HOLE_C}), {SK_PIN} mm × 4 ({', '.join(PINS)}), {KNOB_LEN} mm × 1 (손잡이)",
        f"멈춤 고리: 2 mm × {RINGS[2]} (크라운 앞뒤)",
    ]
    for i, ln in enumerate(lines):
        f.text(560, oy + 40 + 22 * i, ln, "s", "start", px=True)
    f.h = oy + 30 + sm * (zt - Z_ROOT + 7) + 20
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1080, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 4개와 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # ① 크라운 앞모습
    s1 = 3.2
    title(170, 62, "① 크라운 기어 앞모습 (1개)")
    f.at(170, 82 + s1 * (R_OUT + 2), s1)
    f.printed(crown_plate2d(), 0.7)
    f.printed(tooth_face((Z_ROOT + Z_TIP) / 2), 1.0, "hp2", 0.8)
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.path(circ(BOSS_R, 64), "none", "#c2410c", 0.8, dash="2 2")
    f.dimension(-R_OUT, -R_OUT - 4, R_OUT, -R_OUT - 4, f"지름 {2 * R_OUT:g}", off=(0, 14))
    f.text(0, -R_OUT - 13, f"이 {NC}개(반지름 {R1:g}~{R2:g}), 가운데 꼬치 구멍 Ø{K.TURN_D:g}", "s")
    # ② 크라운 옆 자름면
    s2 = 4.0
    title(500, 62, "② 크라운 옆 자름면 (뒷면이 아래로 뽑아요)")
    f.at(500, 190, s2)
    zb = Z_CB
    hT = Z_TIP - Z_ROOT
    sec = unary_union([box(-R_OUT, 0, R_OUT, PT), box(-BOSS_R, 0, BOSS_R, Z_BOSS - zb), box(R1, PT - 0.01, R2, PT + hT), box(-R2, PT - 0.01, -R1, PT + hT)])
    sec = sec.difference(box(-K.TURN_D / 2, -1, K.TURN_D / 2, 20))
    f.printed(sec, 1.0)
    f.dimension(R_OUT + 3, 0, R_OUT + 3, PT, f"판 {PT:g}", off=(24, 4))
    f.dimension(R_OUT + 3, PT, R_OUT + 3, PT + hT, f"이 {hT:.1f}", off=(24, -2))
    f.dimension(-BOSS_R, Z_BOSS - zb + 3, BOSS_R, Z_BOSS - zb + 3, f"허브 Ø{2 * BOSS_R:g}, 높이 {Z_BOSS - zb:g}", off=(0, -10))
    f.text(0, -7, "판에는 바퀴살 창 4개(무게를 줄여요). 이는 위로 갈수록 좁아요", "s")
    # ③ 피니언 위에서 본 모습
    s3 = 2.9
    title(170, 380, "③ 피니언 + 굴대 위에서 본 모습 (1개)")
    f.at(170, 400 + s3 * (RA + 2), s3)
    f.printed(affinity.translate(pinion_xz(0.0, extra=lambda g: g.difference(windows2d(P_HUB, P_RIM_IN))), 0, -RP), 1.0, "hp2", 1.0)
    f.path(key_shape(), "#fde7c8", "#b45309", 1.0)
    f.dimension(-RA, -RA - 4, RA, -RA - 4, f"이끝 지름 {2 * RA:g}", off=(0, 14))
    f.text(0, -RA - 13, f"이 {NP}개, 모듈 {M:g}, 가운데 = 굴대 끝(두 면 깎음)", "s")
    # ④ 피니언 옆모습
    s4 = 2.9
    hp = CR_Y1 - (CY + YB)
    title(500, 380, "④ 피니언 옆모습 (기어 면이 아래)")
    f.at(500, 400 + s4 * (hp + 3), s4)
    side = unary_union([box(-RA, 0, RA, FW), box(-SHAFT_R, FW - 0.01, SHAFT_R, hp)])
    f.printed(side, 1.0, "hp2")
    f.path(box(-KEY_F, KEY_Y0 - (CY + YB), KEY_F, hp), "none", "#b45309", 0.8, dash="2 2")
    f.dimension(RA + 3, 0, RA + 3, FW, f"{FW:g}", off=(14, 4))
    f.dimension(-SHAFT_R - 4, FW, -SHAFT_R - 4, hp, f"굴대 Ø{2 * SHAFT_R:g}, 길이 {hp - FW:g}", off=(-64, 0))
    f.text(SHAFT_R + 3, hp - 3, f"두 면 깎음 {2 * KEY_F:g}", "s", "start")
    f.text(0, -7, f"전체 높이 {hp:g}", "s")
    # ⑤ 받침 옆모습
    s5 = 3.0
    title(880, 62, "⑤ 피니언 받침 (판이 아래로 뽑아요)")
    f.text(880, 250, "옆에서 본 모습(왼쪽 = 뒤판에 닿는 면)", "s", "middle", px=True)
    f.at(800, 100 + s5 * (PLATE_Y[1] - PLATE_Y[0] + 1) + s5 * PLATE_Y[0], s5)
    prof = unary_union([box(0, PLATE_Y[0], PLATE_T, PLATE_Y[1])] + [box(PLATE_T - 0.01, y0, ARM_Z1, y1) for y0, y1 in (ARM_LO, ARM_HI)])
    f.printed(prof, 1.0)
    f.printed(box(PLATE_T, ARM_LO[1], ARM_Z1, ARM_HI[0]), 0.35)
    for y0, y1 in (ARM_LO, ARM_HI):
        f.path(box(Z_P - BORE_R, y0, Z_P + BORE_R, y1), "#ffffff", "#9a3412", 0.8, dash="2 2")
    f.dimension(0, PLATE_Y[0] - 4, ARM_Z1, PLATE_Y[0] - 4, f"{ARM_Z1:g}", off=(0, 14))
    f.dimension(ARM_Z1 + 3, ARM_LO[1], ARM_Z1 + 3, ARM_HI[0], f"팔 사이 {ARM_HI[0] - ARM_LO[1]:g}", off=(36, 4))
    f.text(Z_P, ARM_HI[1] + 2.5, f"굴대 구멍 Ø{2 * BORE_R:g}", "s")
    f.text(PLATE_T / 2, PLATE_Y[1] + 2.5, f"판 {PLATE_T:g}", "s")
    f.text(ARM_Z1 / 2 + 6, (ARM_LO[1] + ARM_HI[0]) / 2 - 1.5, "옆벽", "s")
    # 받침 앞모습
    s6 = 3.0
    f.text(880, 400, f"앞에서 본 모습(꼬치 못 구멍 4개 Ø{K.FIT_D:g})", "s", "middle", px=True)
    f.at(880, 412 + s6 * PLATE_Y[1], s6)
    bp = box(-PLATE_X, PLATE_Y[0], PLATE_X, PLATE_Y[1]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in PINS]))
    f.printed(bp, 0.7)
    f.printed(unary_union([box(-ARM_HX, y0, ARM_HX, y1) for y0, y1 in (ARM_LO, ARM_HI)]
                          + [box(-ARM_HX, ARM_LO[1], -SIDE_IN, ARM_HI[0]), box(SIDE_IN, ARM_LO[1], ARM_HX, ARM_HI[0])]), 1.0)
    f.dimension(-PLATE_X, PLATE_Y[0] - 4, PLATE_X, PLATE_Y[0] - 4, f"{2 * PLATE_X:g}", off=(0, 14))
    f.dimension(-PLATE_X - 4, PLATE_Y[0], -PLATE_X - 4, PLATE_Y[1], f"{PLATE_Y[1] - PLATE_Y[0]:.1f}", off=(-18, 4))
    # ⑥ 손잡이
    s7 = 3.0
    title(840, 640, "⑥ 손잡이 (윗면이 아래, 납작하게)")
    f.at(800, 720, s7)
    f.printed(crank_plan(), 1.0)
    f.dimension(0, -10, KNOB_R, -10, f"{KNOB_R:g}", off=(0, 14))
    f.label(KNOB_R, 2.0, KNOB_R + 4, 13, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", "start", "s")
    f.label(-1.5, 1.5, -10, 13, "굴대 끝 구멍(두 면 평평)", "end", "s")
    f.text(KNOB_R / 2, -19, f"두께 {CR_T:g} + 허브 턱 {CR_BOSS:g}", "s")
    # 표
    y = 680
    lines = ["꼬치 자르기 (지름 5 mm 대나무 꼬치, 5 mm 단위)", f"{SK_C} mm × 1  크라운 축({HOLE_C})", f"{SK_PIN} mm × 4  받침 못({', '.join(PINS)})",
             f"{KNOB_LEN} mm × 1  손잡이(손잡이 끝 구멍에 위에서 꽂아요)", "", f"멈춤 고리(공용) 2 mm × {RINGS[2]}개 (크라운 앞뒤)", "사서 쓰는 것: 없음",
             "", "모두 받침(서포트) 없이 뽑아요."]
    for i, ln in enumerate(lines):
        f.text(40, y + 24 * i, ln, "t" if i == 0 else "s", "start", px=True)
    f.h = 900
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    phi = TH_DRAW * NP / NC
    plate, teeth = crown_front(phi)
    crown = unary_union([plate, teeth])
    ring = circ(K.RING_OD / 2, 48, CX, CY).difference(circ(K.RING_D / 2, 24, CX, CY))
    pg, sh = pinion_front()
    pin = unary_union([pg, sh])
    bp, ba = bracket_front()
    br = unary_union([bp, ba])
    bar, ks = crank_front(TH_DRAW)
    steps = [
        dict(cap=f"{HOLE_C} 구멍에 {SK_C} mm 꼬치를 꽂고 2 mm 고리를 뒤판 앞면까지 밀어요.",
             new=[ring], sk=[HOLE_C],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리2", RING_T, "ring"), ("앞으로", SK_C - K.BOARD_T - RING_T, "gap")], stack_title="크라운 축 옆모습(왼쪽이 뒤판)"),
        dict(cap="크라운을 이가 앞을 보게 끼우고 0.5 mm 띄워 2 mm 고리를 끼워요.",
             new=[crown, ring], sk_old=[HOLE_C],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리", RING_T, "ring"), ("크라운", Z_BOSS - Z_CB, "new"), ("", FRONT_PLAY, "gap"), ("고리", RING_T, "ring")],
             stack_title="크라운 축 옆모습"),
        dict(cap="받침을 손에 들고 피니언 굴대를 아래에서 두 팔 구멍에 끝까지 넣어요.",
             new=[br, pin], old=[crown], sk_old=[HOLE_C], arrows=[(CX + 34, CY + YB - 14, CX + 34, CY + YB + 4)]),
        dict(cap=f"손잡이를 굴대 끝 평평한 면에 맞춰 눌러 끼우고 {KNOB_LEN} mm 꼬치를 꽂아요.",
             new=[bar, ks], old=[crown, br, pin], sk_old=[HOLE_C]),
        dict(cap=f"받침을 뒤판에 대고 {'·'.join(PINS)} 에 {SK_PIN} mm 꼬치 못 4개를 끼워요.",
             old=[crown, br, pin, bar, ks], sk=list(PINS), sk_old=[HOLE_C],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 판", PLATE_T, "new"), ("", 1.0, "gap")], stack_title=f"받침 못 옆모습({SK_PIN} mm)"),
        dict(cap="손잡이를 위에서 보아 시계 반대로 돌리면 크라운도 앞에서 보아 시계 반대로 돌아요.",
             old=[crown, br, pin, bar, ks], sk_old=[HOLE_C] + list(PINS),
             spin=[(CX, CY, R_OUT + 5, 200, 250)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(2, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
_KO26 = dict(crown="크라운", pinion="피니언", crank="손잡이", knob="손잡이 꼬치", bracket="받침", cskew="크라운 꼬치", ringB="뒤 고리", ringF="앞 고리", board="뒤판", base="바닥판")


def _k26(nm):
    return _KO26.get(nm, "받침 못 " + nm[3:] if nm.startswith("pin") else nm)


def check():
    rows = []
    # 1 축 자리
    holes = (HOLE_C,) + PINS
    ok_holes = all(K.name_of(*K.hole(h)) == h for h in holes)
    rows.append(K.row("축 자리가 뒤판 구멍 위(피니언 축은 받침이 정확히 잡음)", ok_holes and abs(CX - K.hole(PINS[0])[0] - 10) < 1e-9,
                      f"크라운 축은 {HOLE_C} 구멍, 받침 못은 {', '.join(PINS)} 구멍이에요. 피니언 축은 크라운 축과 같은 세로 줄에 있고, 뒤판 앞면에서 {Z_P:g} mm 앞(받침 팔 구멍)이에요"))
    # 2 속도 비
    ratio = NP / NC
    arc_p, arc_c = 2 * math.pi * RP / NP, 2 * math.pi * RM / NC
    rows.append(K.row("속도 비(피니언 1바퀴에 크라운 20/24 바퀴, 3D 모델과 같음)", abs(ratio - 20 / 24) < 1e-9 and abs(arc_p - arc_c) < 1e-9 and abs(RP / RM - ratio) < 1e-9,
                      f"피니언 {NP}이 : 크라운 {NC}이 라서 크라운/피니언 = {ratio:.3f}(모델 {20 / 24:.3f}). 이 사이 간격 피니언 {arc_p:.2f} = 크라운 {arc_c:.2f} mm, "
                      f"피치 반지름 {RP:g} : {RM:g}. 피니언 6바퀴에 크라운 5바퀴"))
    # 3 한 바퀴 내내 겹치지 않음
    n = 71
    worst = (0.0, "")
    for i in range(n):
        th = 360.0 * i / n
        ph = th * NP / NC
        for dz, tag in ((0.0, "제자리"), (-(FRONT_PLAY + 0.2), "가장 가까이")):
            v = mesh_overlap(ph, 0.0, dz)
            if v > worst[0]:
                worst = (v, f"피니언 {th:.0f}° {tag}")
    rows.append(K.row(f"피니언 한 바퀴({n}곳에서 확인) 크라운 이와 겹치지 않음(크라운이 앞으로 {FRONT_PLAY:g} + 굴대 틈 0.2 다가와도)", worst[0] < 1e-3,
                      f"가장 큰 겹침 {worst[0]:.4f} mm³" + (f"({worst[1]})" if worst[0] >= 1e-3 else "")))
    # 4 늘 물려 있음(노는 각)
    p = 360.0 / NC
    plays = [free_play(p * k / 6) for k in range(6)]
    plays_far = [free_play(p * k / 6, dz=+0.2) for k in range(0, 6, 2)]
    depth = (Z_TIP - (RP - RA)) - 0.2
    rows.append(K.row("늘 물려 있음(크라운을 잡고 피니언을 돌려 볼 때 노는 각)", min(plays) > 0.3 and max(plays + plays_far) < 6.0 and depth >= 2.0,
                      f"노는 각 {min(plays):.1f}~{max(plays):.1f}°(피니언 이 사이 {360 / NP:g}°), 굴대가 0.2 mm 떨어져도 {max(plays_far):.1f}° 이하. "
                      f"이가 겹쳐 무는 깊이 {depth:.1f} mm"))
    # 5 이 두께
    radii = [R1 + 0.25, (R1 + RM) / 2, RM, (RM + R2) / 2, R2 - 0.25]
    top = land_widths(Z_TIP - 0.05, radii)
    mid = land_widths(0.0, radii)
    tipt = K.CM.tip_thickness(NP, M)
    rows.append(K.row("이 두께(크라운 이끝·이 가운데 면, 피니언 이끝)", min(top) >= 1.2 and min(mid) >= 1.8 and tipt >= 1.2,
                      f"크라운 이 두께를 반지름 {R1:g}~{R2:g} mm 구간 다섯 곳에서 쟀어요. 이끝(이의 맨 바깥) 두께 " + ", ".join(f"{w:.1f}" for w in top) + " / 이 가운데 면(피치 면) 두께 " + ", ".join(f"{w:.1f}" for w in mid)
                      + f" mm. 피니언 이끝 {tipt:.2f} mm"))
    # 6 크라운 이 모양: 위로 갈수록 좁아져 받침 없이 뽑힘
    zs = [Z_ROOT + 0.05 + (Z_TIP - 0.1 - Z_ROOT) * k / 8 for k in range(9)]
    over = 0.0
    for a, b in zip(zs, zs[1:]):
        over = max(over, tooth_face(b).difference(tooth_face(a).buffer(0.02)).area)
    n_teeth = len(K.D.polys(tooth_face(RP - RA)))
    rows.append(K.row("크라운 이가 위로 갈수록 좁아져 받침(서포트) 없이 뽑힘, 이가 24개", over < 0.5 and n_teeth == NC,
                      f"9층 자름면에서 위층이 아래층 밖으로 나간 넓이 {over:.3f} mm², 피니언 이끝 높이에서 자른 이 {n_teeth}개"))
    # 7 부품 겹침: 크라운·피니언·손잡이 12자세
    S = statics()
    worst, where = 0.0, ""
    for k in range(12):
        th = 30.0 * k
        ph = th * NP / NC
        mov = dict(crown=crown_asm(ph), pinion=pinion_asm(th), crank=crank_asm(th), knob=knob_skewer(th))
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, where = v, f"{_k26(a)}와 {_k26(b)}, {th:.0f}° 돌렸을 때"
            for nm, s in S.items():
                v = vol(mov[a] ^ s)
                if v > worst:
                    worst, where = v, f"{_k26(a)}와 {_k26(nm)}, {th:.0f}° 돌렸을 때"
    rows.append(K.row("부품 겹침 0 (크라운·피니언·손잡이·손잡이 꼬치를 12가지 각도로 돌려 보며, 받침·꼬치·고리·뒤판 포함)", worst < 0.05, f"가장 큰 겹침 {worst:.4f} mm³" + (f"({where})" if worst >= 0.05 else "")))
    # 7b 조립 순서: 받침(피니언·손잡이를 끼운 채)을 앞에서 뒤판 쪽으로 밀어 맞물림 — 미는 길 내내 아무것도 안 닿음
    path_worst, path_where = 0.0, ""
    fixed = dict(crown=crown_asm(0.0), cskew=S["cskew"], ringB=S["ringB"], ringF=S["ringF"], board=S["board"], base=S["base"])
    for th in (0.0, 9.0):                                   # 손잡이를 돌려 이를 맞춘 두 자세(피니언 이 반 칸 차이)
        grp = dict(bracket=bracket_asm(), pinion=pinion_asm(th), crank=crank_asm(th), knob=knob_skewer(th))
        fixed["crown"] = crown_asm(th * NP / NC)
        for dz in (0.05, 0.3, 0.7, 1.2, 2.0, 3.0, 4.5, 6.0, 9.0, 14.0, 20.0):
            for a, ma in grp.items():
                mt = ma.translate((0.0, 0.0, dz))
                for b, mb in fixed.items():
                    v = vol(mt ^ mb)
                    if v > path_worst:
                        path_worst, path_where = v, f"{_k26(a)}와 {_k26(b)}, 제자리보다 {dz:g} mm 앞"
    rows.append(K.row("조립 순서: 피니언을 끼운 받침째 앞에서 밀어 넣으면 피니언 이가 크라운 이 사이로 걸리지 않고 들어감", path_worst < 0.05,
                      f"뒤판에서 20 mm 앞부터 제자리까지 11곳으로 나눠 밀고 손잡이 각도 2가지로 확인했을 때 가장 큰 겹침은 {path_worst:.4f} mm³" + (f"({path_where})" if path_worst >= 0.05 else "")
                      + ". 피니언 이가 크라운 이 사이에 똑바로 들어가는 각도에서 밀어요(안 들어가면 손잡이를 조금 돌려요)"))
    # 8 틈
    gaps = {"피니언 위와 아래 팔 사이": ARM_LO[0] - (CY + YT), "크라운 위와 아래 팔 사이": ARM_LO[0] - (CY + R_OUT), "피니언 이끝과 크라운 판 사이": (RP - RA) - Z_ROOT,
            "크라운 이끝과 피니언 이뿌리 사이": (RP - RF) - Z_TIP, "받침 판 위와 손잡이 사이": CR_Y0 + CR_BOSS - PLATE_Y[1], "손잡이 팔과 위 팔 사이": CR_BOSS,
            "굴대와 옆벽 사이": SIDE_IN - SHAFT_R, "크라운 뒤와 뒤판 사이": Z_CB, "받침 못과 팔 옆 사이": K.hole(PINS[1])[0] - CX - K.SKEWER_D / 2 - ARM_HX}
    rows.append(K.row("틈(닿지 않고 걸리지 않음) 0.5 mm 이상", min(gaps.values()) >= 0.5 - 1e-9, ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    # 9 손잡이
    tip_z = Z_P + KNOB_R + K.SKEWER_D / 2
    back_z = Z_P - KNOB_R - CR_PAD
    rows.append(K.row("손잡이(축에서 18 mm 이상, 맨 위·맨 앞, 어느 각도에서도 안 닿음)", KNOB_R >= 18.0 and tip_z <= 60.0 and back_z > 1.0 and CR_Y0 + CR_BOSS > PLATE_Y[1],
                      f"꼬치 구멍이 축에서 {KNOB_R:g} mm. 손잡이는 받침 위 팔 위(높이 {CR_Y0:g}~{CR_Y1:g} mm)에서 가로로 돌아 다른 부품보다 위에 있어요. "
                      f"꼬치가 가장 앞에 올 때 뒤판 앞면에서 {tip_z:.1f} mm(60 mm 이하), 가장 뒤에 올 때 손잡이 끝이 뒤판에서 {back_z:.1f} mm. 손잡이 꼬치 {KNOB_LEN} mm 는 위로 서요"))
    # 10 앞뒤·위아래 쌓기
    sk_front = SK_C - K.BOARD_T
    rows.append(K.row("앞뒤 높이 쌓기(크라운 축)", abs(sk_front - RING_F[1]) < 1e-9 and Z_CB >= RING_T and Z_BOSS > Z_F + Z_TIP and FRONT_PLAY <= 0.5 + 1e-9,
                      f"뒤 고리 0~{RING_T:g} · 크라운 판 {Z_CB:g}~{Z_CB + PT:g} · 이 {Z_CB + PT:g}~{Z_F + Z_TIP:.1f}(피치 면 {Z_F:g}) · 허브 앞 {Z_BOSS:g} · 앞 고리 {RING_F[0]:g}~{RING_F[1]:g} = 꼬치 끝 {sk_front:g}. "
                      f"피니언 축 = 피치 면 + 피니언 반지름 {RP:g} = {Z_P:g}"))
    rows.append(K.row("위아래 쌓기(피니언 축)", ARM_LO[0] - (CY + YT) <= 0.5 + 1e-9 and YB <= R1 - 0.5 and YT >= R2 + 0.5,
                      f"피니언 이는 높이 {CY + YB:g}~{CY + YT:g} mm 에 있어요(크라운 이 고리 {CY + R1:g}~{CY + R2:g} 를 다 덮음) · 아래 팔 {ARM_LO[0]:g}~{ARM_LO[1]:g} · 위 팔 {ARM_HI[0]:g}~{ARM_HI[1]:g} · 손잡이 {CR_Y0:g}~{CR_Y1:g}(굴대 끝). "
                      f"손잡이가 위 팔에 얹혀 피니언을 매달고, 피니언은 아래 팔에 0.5 mm 아래라 위로 거의 못 움직여요"))
    # 11 꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    over_pin = SK_PIN - K.BOARD_T - PLATE_T
    knob_top = CR_Y0 + CR_BOSS + KNOB_LEN
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 밖으로 나온 길이(외팔) 60 mm 이내", lens_ok and sk_front <= 40 and 0 < over_pin <= 1.5 and knob_top < K.BOARD_Y[1] + 30 and tip_z <= 60,
                      f"크라운 축 {SK_C} mm: 뒤판 앞으로 {sk_front:g} mm. 받침 못 {SK_PIN} mm = 뒤판 {K.BOARD_T:g} + 판 {PLATE_T:g} + 앞으로 {over_pin:g}. "
                      f"손잡이 꼬치 {KNOB_LEN} mm 는 손잡이에서 위로 {KNOB_LEN - CR_T:g} mm"))
    # 12 살 두께
    walls = dict(크라운_판=PT, 크라운_허브=BOSS_R - K.TURN_D / 2, 크라운_바퀴살=SPOKE_W, 크라운_창바깥=R1 - C_RIM_IN,
                 피니언_허브=P_HUB - SHAFT_R, 피니언_테=RF - P_RIM_IN, 피니언_바퀴살=SPOKE_W,
                 받침_팔구멍옆=ARM_HX - BORE_R, 받침_팔구멍앞=ARM_Z1 - Z_P - BORE_R, 받침_옆벽=ARM_HX - SIDE_IN,
                 받침_판=K.min_wall(box(CX - PLATE_X, PLATE_Y[0], CX + PLATE_X, PLATE_Y[1]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in PINS]))),
                 손잡이_허브=CR_HUB - math.hypot(SHAFT_R + KEY_FIT / 2, 0),
                 손잡이_끝=CR_PAD - K.FIT_D / 2, 손잡이_팔=CR_W / 2 - K.FIT_D / 2)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    pw = K.min_wall(crown_plate2d())
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and (pw is None or pw >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}), 크라운 판 창 둘레 {pw if pw is None else round(pw, 1)} mm, 굴대 Ø{2 * SHAFT_R:g}(속이 꽉 참)"))
    # 13 서포트 없이 뽑기·한 덩어리
    pieces = {p["file"]: len(p["make"]().decompose()) for p in PARTS}
    rows.append(K.row("부품마다 한 덩어리, 받침(서포트) 없이 뽑음", all(v == 1 for v in pieces.values()),
                      "크라운 뒷면, 피니언 기어 면, 받침 판, 손잡이 윗면을 바닥에 놓아요. 팔 구멍은 위가 평평한 눈물 모양(평평한 곳 폭 "
                      f"{2 * (BORE_R * math.sqrt(2) - BORE_R):.1f} mm). 덩어리 수: " + ", ".join(f"{ {'crown': '크라운', 'pinion': '피니언', 'bracket': '받침', 'crank': '손잡이'}.get(k.split('-')[1][:-4], k) } {v}" for k, v in pieces.items())))
    # 14 구멍
    rows.append(K.row("구멍 크기·굴대 틈", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and abs(BORE_R - SHAFT_R - 0.2) < 1e-9 and 0.1 <= KEY_FIT <= 0.2,
                      f"크라운 꼬치 구멍 Ø{K.TURN_D:g}(도는 구멍), 받침 못·손잡이 꼬치 구멍 Ø{K.FIT_D:g}(꼭 끼움), 피니언 굴대 Ø{2 * SHAFT_R:g} 와 팔 구멍 Ø{2 * BORE_R:g} 사이(한쪽 0.2 mm), 손잡이 구멍 여유 {KEY_FIT:.2f}"))
    # 15 무대 안
    rows.append(K.row("뒤판 안·바닥판 위", CX - R_OUT > K.BOARD_X[0] and CY - R_OUT > K.BASE_TOP + 5 and knob_top < K.BOARD_Y[1] + 10,
                      f"크라운은 높이 {CY - R_OUT:g}~{CY + R_OUT:g} mm 에 있고, 손잡이 꼬치 끝은 높이 {knob_top:g} mm 예요(뒤판 위끝 {K.BOARD_Y[1]:g} mm)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표(뒤판 앞면 z = 0) 입체를 그대로 써요"""
    th = TH_DRAW
    ph = th * NP / NC
    sk_c = crown_skewer()
    return dict(
        turn=0,
        view=dict(az=-30, el=26, zoom=1.4),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_C} mm 1개, {SK_PIN} mm 4개, {KNOB_LEN} mm 1개. "
                      "크라운은 뒤판 앞에서, 피니언은 그 위에서 세로 축으로 돌아요.", add=[]),
            dict(text=f"{HOLE_C} 구멍에 {SK_C} mm 꼬치를 뒤에서 꽂아 뒤끝을 뒤판 뒷면과 같게 해요. "
                      "2 mm 고리를 뒤판 앞면까지 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_C, at=HOLE_C, solid=sk_c),
                      dict(kind="ring", t=2, solid=_ring(CX, CY, 0.0))]),
            dict(text="크라운 기어를 이가 앞을 보게 꼬치에 끼워 뒤 고리에 닿게 해요. "
                      "허브(크라운 가운데 솟은 부분) 앞에서 0.5 mm 띄워 2 mm 고리를 끼워요. 크라운이 가볍게 도는지 봐요.",
                 add=[dict(kind="print", file="026-crown.stl", solid=crown_asm(ph)),
                      dict(kind="ring", t=2, solid=_ring(CX, CY, RING_F[0]))]),
            dict(text="받침을 손에 들고 피니언 굴대를 아래에서 끝까지 밀어 넣어요. 아래 팔 구멍을 먼저, 그다음 위 팔 구멍을 지나가요. "
                      "(그림은 끼운 뒤 놓일 자리예요.)",
                 add=[dict(kind="print", file="026-bracket.stl", solid=bracket_asm()),
                      dict(kind="print", file="026-pinion.stl", solid=pinion_asm(th))]),
            dict(text=f"손잡이 가운데 구멍을 굴대 끝 평평한 면에 맞춰 피니언을 아래에서 받친 채 눌러 끼워요. "
                      f"손잡이 끝 구멍에 {KNOB_LEN} mm 꼬치를 위에서 꽂아요.",
                 add=[dict(kind="print", file="026-crank.stl", solid=crank_asm(th)),
                      dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text=f"받침을 앞에서 뒤판까지 밀어 피니언 이를 크라운 윗부분 이 사이에 넣어요. "
                      f"판 구멍을 {'·'.join(PINS)} 에 맞추고 {SK_PIN} mm 꼬치 못 4개를 앞에서 눌러 끼워요.",
                 add=[dict(kind="skewer", len=SK_PIN, at=h, solid=pin_skewer(h)) for h in PINS]),
            dict(text="손잡이 꼬치를 잡고 위에서 보아 시계 반대 방향으로 돌려요. "
                      "크라운이 앞에서 보아 시계 반대 방향으로 돌아요. 피니언 6바퀴에 크라운 5바퀴예요.", add=[]),
        ])
