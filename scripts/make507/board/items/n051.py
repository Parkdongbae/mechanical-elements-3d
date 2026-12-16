# 051 유니버설 조인트 (2) — 두 고리 맞걸이형. 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m051.ts(키트 k051.ts ovalRing), 설계표 docs/mm507-sheets/051.md 를 따라 만듦.
# 판화대로 「서로 꿴 두 고리」 하나뿐인 단일 이음: 왼쪽 축과 오른쪽 축이 가운데 꼭대기에서 만나 '∧' 꼴(두 축 사이 150°, 각 축이 수평에서 15° 내려감, 꺾임 30°).
#   두 축 끝의 길쭉한 고리가 사슬 고리처럼 서로의 구멍을 지나 걸려 있고, 한 고리를 돌리면 다른 고리가 밀려 돈다.
#   고리 평면 둘이 서로 직각일 때가 십자 이음(훅 조인트)과 같은 자세라, 출력은 한 바퀴에 두 번 빨라졌다 느려진다(0.866 ~ 1.155 배).
# 부품: 입력 도는 몸(고리 + 굴대 + 손잡이 한 몸), 출력 도는 몸(고리 + 굴대 + 바늘 한 몸), 축 받침 왼쪽·오른쪽(거울 모양).
#   고리 = 두 가지(팔) + 뒤쪽 가로대를 뽑은 'U' 와, 두 팔 끝 눈 구멍(꼭 끼움)에 꽂는 꼬치(고리 앞끝 막대). 꼬치를 꽂기 전에는 'U' 가 앞이 트여 있어
#   두 고리를 서로 걸 수 있다: 손에서 출력 고리 앞끝을 입력 고리 트인 앞쪽으로 밀어 넣고, 입력 고리 꼬치를 출력 고리 구멍을 지나게, 출력 고리 꼬치를 입력 고리 구멍을 지나게 꽂는다.
#   축 받침·굴대·손잡이 방식은 050(유니버설 조인트 (1))과 같다: 앞이 트인 U 홈에 굴대(Ø6, 틈 한쪽 0.2)를 앞에서 넣고 가로 꼬치로 막는다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판 z −6~0).
# 도는 몸 자체 좌표(N, Y, U): U = 축 바깥 방향(이음 가운데 O 가 원점), N = 고리 평면의 법선, Y = U × N(고리 평면 안에서 축에 직각).
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 51
NAME = "유니버설 조인트 (2) — 두 고리 맞걸이형"
MODEL = "m051"

DEG = math.pi / 180

# ═════════════════ 배치(모델 × 50) ═════════════════
TILT = 15.0                      # 각 축이 수평에서 내려간 각(모델 B)
BEND = 2 * TILT                  # 꺾인 각 30°(두 축 사이 150°)
CB, SB = math.cos(TILT * DEG), math.sin(TILT * DEG)
YJ = 110.0                       # 이음 가운데 높이(모델 2.2)
FWD = 10.0                       # 모델보다 앞으로 낸 거리(손잡이 꼬치와 뒤판 사이 손가락 자리)
ZA = 10.0 + 15.0 + FWD           # 두 축의 앞뒤 자리: 뒤판 앞면에서 35 (모델 ZC 0.2 → 10, 뒤판 앞면 모델 −0.30)

Xv = np.array([1.0, 0.0, 0.0])
Yv = np.array([0.0, 1.0, 0.0])
Zv = np.array([0.0, 0.0, 1.0])
U1 = np.array([-CB, -SB, 0.0])   # 입력축 바깥 방향(왼쪽 아래)
U2 = np.array([CB, -SB, 0.0])    # 출력축 바깥 방향(오른쪽 아래)
M1 = np.cross(U1, Zv)            # 고리 법선이 도는 면의 둘째 방향
M2 = np.cross(U2, Zv)
O = np.array([0.0, YJ, ZA])

# ═════════════════ 치수 ═════════════════
# 고리(모델: 긴 반축 25, 짧은 반축 10, 관 반지름 1.25, 앞끝이 이음 가운데를 14 넘어감)
DL = 22.0                        # 고리 앞끝 막대(꼬치) 가운데가 이음 가운데를 넘어간 거리(모델 14)
GAP_W = 0.6                      # 상대 고리 꼬치가 가장 바깥으로 갈 때 고리 팔 안쪽 면과의 틈
ARM_A = 6.0                      # 팔 폭(고리 평면 안)
ARM_T = 7.0                      # 팔 두께(고리 평면에 직각)
R_EYE = K.FIT_D / 2 * math.sqrt(1 + (math.sqrt(2) - 1) ** 2) + 2.05   # 눈 둘레 반지름(위가 평평한 물방울 구멍의 모서리에서도 살 2 mm 넘게)
H_IN = 0.5 * DL + K.SKEWER_D / 2 + GAP_W      # 팔 안쪽 면(축에서) — 상대 꼬치가 축에서 가장 멀리 지나가는 곳(앞끝 거리 × sin 30°) + 꼬치 반지름 + 틈
ARM_W = H_IN + ARM_A / 2         # 팔 가운데(축에서)
ARM_OUT = H_IN + ARM_A           # 팔 바깥 면
ZIN = 27.0                       # 뒤쪽 가로대 안쪽 면이 팔과 만나는 곳(이음 가운데에서 축 방향)
ZIN_C = 38.0                     # 뒤쪽 가로대 안쪽 면 가운데(고리 안쪽이 타원처럼 둥글게 파임 — 상대 고리 눈이 지나가는 자리)
SHAFT_D = 6.0                    # 굴대 지름
BORE_D = SHAFT_D + 0.4           # 받침 홈 폭(한쪽 0.2)
GAP = 0.2                        # 손잡이(바늘) 뿌리 통 ↔ 받침 면
BAR_LEN = int(5 * math.ceil((2 * ARM_OUT + 2.0) / 5))   # 고리 앞끝 꼬치(5 mm 단위, 팔 바깥으로 조금씩 나옴)
# 축 받침
BLK_HOLES_IN = ("E11", "F7")     # 입력 받침 고정 구멍(축에 거의 직각인 선 위, 어긋남 1° 쯤)
BLK_HOLES_OUT = ("Q11", "P7")    # 출력(거울)
BLK_T = 16.0                     # 받침 두께(축 방향)
FIX_DEPTH = 24.0
SK_FIX = 30
PIN_Z = ZA + BORE_D / 2 + K.SKEWER_D / 2     # 홈 앞을 막는 가로 꼬치 가운데
BLK_ZF = PIN_Z + K.FIT_D / 2 + 2.5           # 받침 앞면
# 손잡이·바늘(050 과 같음)
HUB_R = 7.0
KNOB_R = 19.0
CRK_ARM_W, CRK_ARM_T = 12.0, 5.0
PAD_R, PAD_H, KNOB_FLOOR = 6.0, 8.0, 2.0
KNOB_LEN = 25
CRK_HUB_L = 10.0
NEEDLE_R = 26.0
CW_R, CW_D = 7.0, 10.0           # 바늘 반대쪽 균형 살(둥근 판 반지름, 축에서 가운데까지) — 바늘 판의 무게 중심이 축 위에 오게


def _blk_center(U, holes):
    """축(O + t·U)과 받침 고정 구멍 둘을 잇는 선이 만나는 곳 → (t, 점)"""
    h1, h2 = (np.array([*K.hole(h), 0.0]) for h in holes)
    d = h2 - h1
    t = -((O[0] - h1[0]) * d[1] - (O[1] - h1[1]) * d[0]) / (U[0] * d[1] - U[1] * d[0])
    return t, O + t * U


T_S, S1 = _blk_center(U1, BLK_HOLES_IN)
_T2, S2 = _blk_center(U2, BLK_HOLES_OUT)
EB1 = np.cross(Zv, U1)                                  # 받침 자체 좌표 가로(축에 직각, 뒤판과 나란)
HUB_END = T_S - BLK_T / 2 - GAP                         # 가로대 비탈 끝(받침 안쪽 면 앞 0.2)
CONE_TOP = HUB_END + SHAFT_D / 2 - 0.1                  # 45° 비탈(원뿔) 꼭짓점 — 받침 안쪽 면에서 반지름이 굴대보다 조금 작음
CONE0 = CONE_TOP - ZIN                                  # 가로대 안쪽 면에서 원뿔 반지름
CRK_U0 = T_S + BLK_T / 2 + GAP
CRK_U1 = CRK_U0 + CRK_HUB_L
_SV = np.array([S1[0], S1[1], 0.0])
HOLE_EU = [(float((np.array([*K.hole(h), 0.0]) - _SV) @ EB1), float((np.array([*K.hole(h), 0.0]) - _SV) @ U1)) for h in BLK_HOLES_IN]
BLK_E0 = min(e for e, _ in HOLE_EU) - K.FIT_D / 2 - 2.4
CROSSPIN_LEN = int(5 * math.ceil((max(e for e, _ in HOLE_EU) + K.FIT_D / 2 + 2.4 - BLK_E0) / 5))
BLK_E1 = BLK_E0 + CROSSPIN_LEN


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, x=0.0, y=0.0, n=64):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl_z(x, y, z0, z1, r, seg=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def ext(shape, axis, lo, hi):
    """평면 모양을 axis 방향으로 lo~hi 밀어 낸 입체. 모양 좌표 (a, b): 'x' → (y, z), 'y' → (z, x), 'z' → (x, y)"""
    m = K.prism(shape, lo, hi)
    if axis == "z":
        return m
    if axis == "x":
        return tf(m, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])


def teardrop_flat(cx, cy, r):
    """+y 쪽(뽑을 때 위)이 45° 로 좁아지다 원 꼭대기 높이에서 평평하게 끝나는 모양 — 받침 없이 뽑혀요"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


def tear(cx, cy, r, ang):
    """teardrop_flat 을 ang(도) 쪽으로 향하게(90 = +b)"""
    return affinity.rotate(teardrop_flat(cx, cy, r), ang - 90.0, origin=(cx, cy))


def place(m, ex, ey, ez, o):
    return m.transform([[ex[0], ey[0], ez[0], o[0]], [ex[1], ey[1], ez[1], o[1]], [ex[2], ey[2], ez[2], o[2]]])


def unit(v):
    return v / np.linalg.norm(v)


MIRROR = (1.0, 0.0, 0.0)          # 오른쪽 받침 = 왼쪽 받침의 거울(뒤판 가운데 세로선)


# ═════════════════ 운동(자세) ═════════════════
def n_in(phi):
    return math.cos(phi) * Zv + math.sin(phi) * M1


def n_out(psi):
    return math.cos(psi) * Zv + math.sin(psi) * M2


def hooke(phi):
    """두 고리 평면이 서로 직각인 자세의 출력 각(라디안): 출력 고리 법선 = 출력축 × 입력 고리 법선"""
    n2 = unit(np.cross(U2, n_in(phi)))
    return math.atan2(float(n2 @ M2), float(n2 @ Zv))


def hooke_un(phis):
    """여러 입력 각(라디안)에 대한 출력 각, 이어지게(잘림 없이)"""
    return np.unwrap([hooke(float(p)) for p in phis])


def basis(side, ang):
    if side == "in":
        n = n_in(ang)
        return n, np.cross(U1, n), U1, O
    n = n_out(ang)
    return n, np.cross(U2, n), U2, O


PSI0 = hooke(0.0)                # 조립 자세(손잡이 0°)에서 출력 각 = 90°: 손잡이와 바늘이 둘 다 위를 봄


# ═════════════════ 부품(자체 좌표) ═════════════════
def _arm_profile():
    """팔 + 눈 옆모습(모양 좌표 (축 방향, 법선 방향)) — 눈 둘레 아래(뽑을 때)가 45° 로 좁아져 팔에 이어짐"""
    return unary_union([box(-DL, -ARM_T / 2, ZIN + 2.0, ARM_T / 2), tear(-DL, 0.0, R_EYE, 0.0)])


def _rear_hollow():
    """고리 구멍의 뒤쪽 끝(모양 좌표 (Y, 축 방향)): 팔 안쪽 면 사이에서 가운데로 갈수록 깊어지는 둥근 끝"""
    w = H_IN + 0.2                                   # 팔 속으로 조금 들어가 팔 안쪽 면과 비스듬히 만나게(팔은 가로대 속으로 2 mm 더 들어가 있음)
    pts = [(w * math.cos(a), ZIN + (ZIN_C - ZIN) * math.sin(a)) for a in np.linspace(0, math.pi, 49)]
    return Polygon([(w, ZIN - 1.0)] + pts + [(-w, ZIN - 1.0)])


@lru_cache(None)
def ring_base():
    """고리(앞이 트인 U): 두 팔 + 눈 + 뒤쪽 가로대(바깥쪽이 45° 원뿔로 줄어듦). 눈에는 앞끝 꼬치가 꼭 끼는 구멍"""
    prof = _arm_profile()
    m = mf.Manifold()
    for s in (-1, 1):
        m = m + ext(prof, "y", s * ARM_W - ARM_A / 2, s * ARM_W + ARM_A / 2)
    bar = bx(-ARM_T / 2, ARM_T / 2, -ARM_OUT, ARM_OUT, ZIN, HUB_END) ^ mf.Manifold.cylinder(CONE0, CONE0, 0.0, 160).translate((0, 0, ZIN))
    m = m + (bar - ext(_rear_hollow(), "x", -ARM_T / 2 - 1, ARM_T / 2 + 1))
    m = m - ext(tear(-DL, 0.0, K.FIT_D / 2, 180.0), "y", -ARM_OUT - 1, ARM_OUT + 1)   # 눈 구멍(뽑을 때 위가 좁아짐)
    return m


@lru_cache(None)
def ring_local(side="in"):
    """고리(두 도는 몸이 같은 모양)"""
    return ring_base()


@lru_cache(None)
def body_local(kind):
    """고리 + 굴대 + 손잡이('in', 고리 평면 안 Y 쪽) 또는 바늘('out', 법선 −N 쪽)"""
    m = ring_local(kind)
    m = m + cyl_z(0, 0, CONE_TOP - SHAFT_D / 2 - 1.0, CRK_U0 + 0.5, SHAFT_D / 2)
    m = m + cyl_z(0, 0, CRK_U0, CRK_U1, HUB_R)
    if kind == "in":
        arm = LineString([(0, 0), (0, KNOB_R)]).buffer(CRK_ARM_W / 2, 48)
        m = m + K.prism(arm, CRK_U1 - CRK_ARM_T, CRK_U1)
        m = m + K.prism(circ(PAD_R, 0, KNOB_R), CRK_U1 - PAD_H, CRK_U1)
        m = m - K.prism(K.fit_hole(0, KNOB_R), CRK_U1 - PAD_H + KNOB_FLOOR, CRK_U1 + 1.0)
    else:
        ndl = unary_union([circ(HUB_R + 1.0), Polygon([(0, -5.0), (NEEDLE_R - 1.2, -1.2), (NEEDLE_R - 1.2, 1.2), (0, 5.0)]),
                           circ(1.2, NEEDLE_R - 1.2, 0, 24),
                           circ(CW_R, -CW_D, 0, 64)])          # 바늘 반대쪽 균형 살: 바늘 무게로 출력 고리가 저절로 돌지 않게
        m = m + K.prism(affinity.rotate(ndl, 180.0, origin=(0, 0)), CRK_U1 - CRK_ARM_T, CRK_U1)
    return m


def body_print(kind):
    """뽑는 자세: 손잡이(바늘) 바깥 면이 바닥, 굴대가 서고 맨 위에 고리 두 팔과 눈"""
    return tf(body_local(kind), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CRK_U1]])


def bar_local(slide=0.0):
    """고리 앞끝 꼬치: 두 눈을 꿰는 Y 방향 꼬치. slide = 덜 들어간 양(+Y 쪽으로)"""
    return ext(circ(K.SKEWER_D / 2, -DL, 0.0, 32), "y", -BAR_LEN / 2 + slide, BAR_LEN / 2 + slide)


@lru_cache(None)
def block_local():
    """왼쪽 축 받침: 자체 좌표 (축에 직각 가로, 뒤판에서 앞으로, 축 방향). 뒤판 앞면이 0"""
    m = bx(BLK_E0, BLK_E1, 0.0, BLK_ZF, -BLK_T / 2, BLK_T / 2)
    slot = unary_union([circ(BORE_D / 2, 0, ZA), box(-BORE_D / 2, ZA, BORE_D / 2, BLK_ZF + 1.0)])
    m = m - K.prism(slot, -BLK_T / 2 - 1, BLK_T / 2 + 1)
    for e, u in HOLE_EU:
        m = m - ext(circ(K.FIT_D / 2, u, e, 48), "y", -1.0, FIX_DEPTH + 0.5)
    m = m - ext(tear(PIN_Z, 0.0, K.FIT_D / 2, 0.0), "x", BLK_E0 - 1, BLK_E1 + 1)
    for w in _blk_windows():
        m = m - K.prism(w, -BLK_T / 2 - 1, BLK_T / 2 + 1)
    return m


def _blk_windows(wall=2.3):
    """받침 속을 비우는 창(축 방향으로 뚫림, 모양 좌표 (가로, 앞으로)): 고정 구멍·홈·가로 꼬치 구멍 사이, 지붕은 45° 라 뽑을 때 서포트 없음"""
    es = sorted(e for e, _ in HOLE_EU)
    top = PIN_Z - K.FIT_D / 2 - wall
    out = []
    for a, b in ((es[0] + K.FIT_D / 2 + wall, -BORE_D / 2 - wall), (BORE_D / 2 + wall, es[1] - K.FIT_D / 2 - wall)):
        if b - a < 4.0:
            continue
        h = (b - a) / 2
        out.append(Polygon([(a, wall + 1.0), (b, wall + 1.0), (b, top - h), ((a + b) / 2, top), (a, top - h)]))
    return out


def block_print(side):
    m = tf(block_local(), [[1, 0, 0, -(BLK_E0 + BLK_E1) / 2], [0, 0, -1, 0], [0, 1, 0, 0]])
    return m if side == "in" else m.mirror(MIRROR)


# ═════════════════ 조립 자리 ═════════════════
def _blk_place(m, side):
    m = place(m, EB1, Zv, U1, _SV)
    return m if side == "in" else m.mirror(MIRROR)


def block_asm(side):
    return _blk_place(block_local(), side)


def fix_skewer(h):
    x, y = K.hole(h)
    return cyl_z(x, y, -K.BOARD_T, SK_FIX - K.BOARD_T, K.SKEWER_D / 2, 32)


def crosspin(side, slide=0.0):
    m = ext(circ(K.SKEWER_D / 2, PIN_Z, 0.0, 32), "x", BLK_E0 + slide, BLK_E0 + CROSSPIN_LEN + slide)
    return _blk_place(m, side)


def body_asm(side, ang, shift=(0.0, 0.0, 0.0)):
    return place(body_local(side), *basis(side, ang)).translate(shift)


def ring_asm(side, ang):
    return place(ring_local(side), *basis(side, ang))


def bar_asm(side, ang, slide=0.0):
    return place(bar_local(slide), *basis(side, ang))


def knob_skewer(phi, shift=(0.0, 0.0, 0.0)):
    z0 = CRK_U1 - PAD_H + KNOB_FLOOR + 0.05
    m = cyl_z(0, KNOB_R, z0, z0 + KNOB_LEN, K.SKEWER_D / 2, 32)
    return place(m, *basis("in", phi)).translate(shift)


@lru_cache(None)
def statics(with_pins=True):
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for h in BLK_HOLES_IN + BLK_HOLES_OUT:
        x, y = K.hole(h)
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2, 32)
    d = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), blkIn=block_asm("in"), blkOut=block_asm("out"))
    for h in BLK_HOLES_IN + BLK_HOLES_OUT:
        d["sk" + h] = fix_skewer(h)
    if with_pins:
        d["cpIn"] = crosspin("in")
        d["cpOut"] = crosspin("out")
    return d


def movers(phi, psi=None):
    """입력 각 phi(라디안), 출력 각 psi(없으면 두 고리 평면이 직각인 자세)"""
    if psi is None:
        psi = hooke(phi)
    return dict(bodyIn=body_asm("in", phi), bodyOut=body_asm("out", psi), knob=knob_skewer(phi),
                barIn=bar_asm("in", phi), barOut=bar_asm("out", psi))


ONE_BODY = {("bodyIn", "knob"), ("bodyIn", "barIn"), ("bodyOut", "barOut")}   # 꼭 끼운 꼬치(겹침 0 이지만 짝 표시)


# ═════════════════ 밀려 도는 자세(고리 사이 틈 때문에 생기는 놀음) ═════════════════
@lru_cache(None)
def _ring_lean(side):
    """고리 + 앞끝 꼬치 한 덩어리(0.02 mm 안에서 면을 줄여 빠르게) — 밀려 도는 자세를 찾을 때만 씀"""
    return (ring_local(side) + bar_local()).simplify(0.02)


CONTACT = 0.03                   # 이만큼 가까우면 맞닿았다고 봄(면을 줄인 고리라 0.02 mm 오차를 덮음)


def ring_gap(phi, psi, reach=0.5):
    """두 고리(팔·눈·가로대·앞끝 꼬치) 사이 가장 가까운 거리(겹치면 0). reach 보다 멀면 reach(닿았는지만 볼 때는 짧게 찾아 빠름)"""
    return place(_ring_lean("in"), *basis("in", phi)).min_gap(place(_ring_lean("out"), *basis("out", psi)), reach)


def _edge(phi, psi, sgn, lo=0.0, step=1.0 * DEG, cap=80):
    """psi 에서 sgn 쪽으로 출력 고리를 돌려 처음 닿는 각(라디안 변화). lo 부터 시작"""
    hi = None
    for k in range(1, cap + 1):
        d = lo + step * k
        if ring_gap(phi, psi + sgn * d) <= CONTACT:
            hi = d
            break
    if hi is None:
        return None
    a = hi - step
    for _ in range(9):
        m = (a + hi) / 2
        if ring_gap(phi, psi + sgn * m) <= CONTACT:
            hi = m
        else:
            a = m
    return a


@lru_cache(None)
def play_at(phi_deg):
    """두 고리 평면이 직각인 자세에서 출력 고리가 손잡이를 멈춘 채 양쪽으로 돌 수 있는 각(도)"""
    f = phi_deg * DEG
    h = hooke(f)
    a, b = _edge(f, h, -1.0), _edge(f, h, 1.0)
    return (None if a is None else math.degrees(a), None if b is None else math.degrees(b))


@lru_cache(None)
def push_track(step_deg=3.0):
    """손잡이를 앞으로 돌리면 출력 고리는 입력 고리에 밀릴 때만 돌아요(050 모델과 같은 방식).
    한 바퀴 미리 돌려 맞닿은 자세에서 시작해, 다음 한 바퀴의 (손잡이 각, 출력 각) 목록(라디안)"""
    sgn = -1.0                                         # 손잡이 각이 늘면 출력 각은 줄어요(hooke 기울기 −)
    psi = hooke(0.0)
    out = []
    n = int(round(360 / step_deg))
    for lap in range(2):
        for k in range(n):
            f = k * step_deg * DEG
            if ring_gap(f, psi) <= CONTACT:
                lo, hi = 0.0, 0.02
                while ring_gap(f, psi + sgn * hi) <= CONTACT:
                    lo, hi = hi, hi * 2
                    if hi > 3.0:
                        raise RuntimeError("출력 고리가 밀려 나가지 못함")
                for _ in range(16):
                    m = (lo + hi) / 2
                    if ring_gap(f, psi + sgn * m) <= CONTACT:
                        lo = m
                    else:
                        hi = m
                psi += sgn * hi
            if lap == 1:
                out.append((f, psi))
    out.append((2 * math.pi, None))                    # 한 바퀴 끝(다음 바퀴 첫 자세와 같은 손잡이 각)
    f = 2 * math.pi
    if ring_gap(f, psi) <= CONTACT:
        lo, hi = 0.0, 0.02
        while ring_gap(f, psi + sgn * hi) <= CONTACT:
            lo, hi = hi, hi * 2
        for _ in range(16):
            m = (lo + hi) / 2
            if ring_gap(f, psi + sgn * m) <= CONTACT:
                lo = m
            else:
                hi = m
        psi += sgn * hi
    out[-1] = (f, psi)
    return out


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="051-input.stl", label="입력 도는 몸(고리 + 굴대 + 손잡이, 한 몸)", count=1, make=lambda: body_print("in"),
         pose="손잡이 바깥 면을 바닥에 놓고 굴대가 위로 서게, 맨 위에 고리 두 팔과 눈이 오게 뽑아요. 고리 뒤쪽 가로대 아래는 45° 비탈, "
              "눈 구멍은 위가 좁아지는 모양이라 서포트 없이 뽑혀요"),
    dict(file="051-output.stl", label="출력 도는 몸(고리 + 굴대 + 바늘, 한 몸)", count=1, make=lambda: body_print("out"),
         pose="바늘 바깥 면을 바닥에 놓고 입력 도는 몸과 같은 자세로 뽑아요. 서포트 없음"),
    dict(file="051-bearing-left.stl", label="왼쪽 축 받침(앞이 트인 홈)", count=1, make=lambda: block_print("in"),
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 홈이 위로 트이게 뽑아요. 가로 꼬치 구멍은 위가 좁아지는 모양이라 서포트 없음"),
    dict(file="051-bearing-right.stl", label="오른쪽 축 받침(왼쪽과 거울 모양)", count=1, make=lambda: block_print("out"),
         pose="왼쪽 받침과 같은 자세로 뽑아요. 서포트 없음"),
]
SKEWERS = [
    dict(len=SK_FIX, count=4, use="축 받침 고정(뒤판 뒤에서 받침 속까지)", at=list(BLK_HOLES_IN + BLK_HOLES_OUT)),
    dict(len=CROSSPIN_LEN, count=2, use="받침 홈 앞을 막는 가로 꼬치(굴대가 앞으로 빠지지 않게)", at=[]),
    dict(len=BAR_LEN, count=2, use="고리 앞끝 막대(두 팔 끝 눈 구멍을 꿰어 고리를 닫아요)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
SHORT = {"051-input.stl": "입력 도는 몸", "051-output.stl": "출력 도는 몸", "051-bearing-left.stl": "왼쪽 받침", "051-bearing-right.stl": "오른쪽 받침"}
BUY = []

_HIN = "·".join(BLK_HOLES_IN)
_HOUT = "·".join(BLK_HOLES_OUT)
_RMIN = math.cos(BEND * DEG)
_RMAX = 1 / math.cos(BEND * DEG)

GUIDE = dict(
    principle="두 축의 끝이 길쭉한 고리로 되어 있고, 두 고리가 사슬 고리처럼 서로의 구멍을 지나 걸려 있어요. "
              "왼쪽 축(입력)을 돌리면 입력 고리가 출력 고리를 밀어서 오른쪽 축(출력)도 돌아요. 두 축이 곧게 이어지지 않고 30° 꺾여 있어도(두 축 사이 150°) 돌림이 전해져요. "
              "이음이 하나뿐이라, 두 고리가 서로 직각을 이루며 도는 동안 출력은 한 바퀴에 두 번 빨라졌다 느려져요(입력의 0.87배에서 1.15배 사이). "
              "그래도 입력이 한 바퀴 돌면 출력도 꼭 한 바퀴 돌아요. 고리끼리는 헐겁게 걸려 있어서, 바늘은 손잡이보다 조금 늦게, 더 울퉁불퉁하게 따라와요.",
    steps=[
        f"꼬치를 잘라요. {SK_FIX} mm 4개, {CROSSPIN_LEN} mm 2개, {BAR_LEN} mm 2개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"축 받침의 넓은 면을 뒤판 앞면에 대고, 왼쪽 받침은 {_HIN}, 오른쪽 받침은 {_HOUT} 구멍에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 네 구멍으로 밀어 받침 속까지 끝까지 넣어요. "
        "두 받침의 홈이 가운데 위쪽으로 모여 'ㅅ' 꼴을 이뤄요.",
        "두 도는 몸을 손에서 먼저 걸어요. 입력 도는 몸(손잡이가 달린 것)은 손잡이가 위를 보고 고리의 넓은 면이 앞을 보게 들어요. "
        "출력 도는 몸(바늘이 달린 것)은 바늘이 위를 보게 들면 고리가 옆으로 서요. 출력 고리의 앞끝을 입력 고리의 트인 앞쪽으로 축을 따라 끝까지 밀어 넣어요.",
        f"고리 두 팔 끝에는 꼬치 구멍(눈)이 있어요. {BAR_LEN} mm 꼬치 하나를 입력 고리 위쪽 눈에 위에서 넣어 출력 고리 두 팔 사이를 지나 아래쪽 눈까지 밀어요. "
        f"다른 {BAR_LEN} mm 꼬치는 출력 고리 앞쪽 눈 구멍에 앞에서 넣어 입력 고리 구멍을 지나 뒤쪽 눈까지 밀어요. 이제 두 고리가 서로 걸렸어요.",
        f"걸어 둔 두 도는 몸을 그대로 들고, 두 굴대(고리와 한 몸인 짧은 축)를 함께 왼쪽·오른쪽 받침 홈에 앞에서 끝까지 넣어요. "
        f"{CROSSPIN_LEN} mm 꼬치를 두 받침 옆 가로 구멍에 밀어 넣어 홈 앞을 막아요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 꽂아 손잡이를 만들어요.",
        "손잡이를 천천히 돌려요. 입력 고리가 출력 고리를 밀어 바늘이 따라 돌아요. 바늘이 빨라지는 곳과 느려지는 곳을 찾아봐요.",
    ],
    ask=[
        "손잡이를 일정하게 돌리면서 바늘을 봐요. 바늘이 손잡이보다 빨라지는 곳은 한 바퀴에 몇 번일까요? 그때 두 고리는 어떤 모양으로 걸려 있나요?",
        "손잡이를 멈추고 바늘만 손으로 살짝 돌려 봐요. 바늘이 얼마나 놀다가 걸리나요? 050 번 십자 이음과 비교하면 어느 쪽이 더 정확하게 돌림을 전할까요?",
    ],
    simplify=[
        f"모델과 같이 두 축이 수평에서 15°씩 내려가 'ㅅ' 꼴로 만나고(두 축 사이 150°), 이음 가운데는 바닥판에서 {YJ:g} mm 높이예요. "
        f"두 축은 뒤판 앞면에서 {ZA:g} mm 앞에서 돌아요. 모델({ZA - FWD:g} mm)보다 {FWD:g} mm 앞으로 내어, 손잡이가 뒤로 갔을 때도 꼬치와 뒤판 사이에 손가락 자리가 있어요.",
        f"모델의 고리는 가는 쇠막대를 구부린 타원이에요. 출력으로는 그렇게 가는 고리를 서로 꿰어 뽑을 수 없어서, 두 팔과 뒤쪽 가로대를 뽑은 'U' 의 앞끝을 꼬치로 막아 고리를 만들었어요. "
        f"꼬치를 꽂기 전에는 앞이 트여 있어서 두 고리를 서로 걸 수 있어요. 고리 안쪽 뒤끝은 모델처럼 둥글게 파였어요.",
        f"출력 부품이 튼튼하도록 고리를 모델(긴 지름 50, 짧은 지름 20, 관 굵기 2.5 mm)보다 크게 했어요. 팔 폭 {ARM_A:g} mm, 두께 {ARM_T:g} mm, 팔 안쪽 사이 {2 * H_IN:.1f} mm, "
        f"앞끝 막대가 이음 가운데를 넘어가는 거리 {DL:g} mm(모델 14). 이 크기에서 두 고리가 한 바퀴 내내 서로 뚫지 않아요.",
        f"모델에는 축받이가 고리 모양 넷이에요. 여기서는 축마다 받침 하나를 뒤판 구멍 둘({_HIN}, {_HOUT})에 꽂고, 굴대(지름 {SHAFT_D:g} mm)가 앞이 트인 홈에서 돌게 했어요(틈 한쪽 0.2 mm). "
        f"받침 자리는 이음 가운데에서 축을 따라 {T_S:.0f} mm 쯤이에요(모델 52.5와 70).",
        "고리가 굵고 단단해서 두 고리 사이에 놀음이 커요(바늘을 손으로 돌려 보면 많게는 50° 쯤 놀아요). 그래서 실제로 돌리면 바늘이 손잡이보다 늦게 따라오다가, 한 바퀴에 두 번 잠깐 멈췄다 휙 따라잡아요. 빨라지고 느려지는 폭도 식으로 구한 값보다 훨씬 커요. 한 바퀴에 두 번이라는 것과 평균이 꼭 한 바퀴라는 것은 같아요. "
        "놀음을 줄이려면 고리 안쪽을 살로 채우고 상대 꼬치가 지나는 길만 파내야 하는데, 그 살은 아래가 공중에 떠서 서포트 없이 뽑을 수 없어 넣지 않았어요.",
        "모델에는 손잡이가 없어서 입력축 끝에 손잡이를, 출력축 끝에 빠르기를 볼 바늘을 달았어요. 판화 꼭대기의 작은 핀 둘은 모델처럼 넣지 않았어요(상대 고리를 뚫게 되어요).",
    ],
    note="모든 부품을 서포트 없이 위 자세로 뽑아요. 바늘 반대쪽 둥근 살은 바늘 무게를 맞추는 균형 살이에요. 꼬치 구멍이 많으니 벽 3겹, 채움 20% 이상을 권해요. "
         "고리 앞끝 꼬치는 눈 구멍에 꼭 끼워요. 너무 빡빡하면 꼬치 끝을 사포로 살짝 문지르고, 헐거우면 꼬치 끝에 종이테이프를 한 바퀴 감아요.",
)


# ═════════════════ 검사 ═════════════════
NAMES = {"bodyIn": "입력 도는 몸", "bodyOut": "출력 도는 몸", "knob": "손잡이 꼬치", "barIn": "입력 고리 앞끝 꼬치", "barOut": "출력 고리 앞끝 꼬치",
         "board": "뒤판", "base": "바닥판", "blkIn": "왼쪽 받침", "blkOut": "오른쪽 받침", "cpIn": "왼쪽 가로 꼬치", "cpOut": "오른쪽 가로 꼬치"}


def _nm(k):
    return NAMES.get(k) or (f"{k[2:]} 고정 꼬치" if k.startswith("sk") else k)


def _bbox_hit(a, b, pad=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - pad <= B[i + 3] and B[i] - pad <= A[i + 3] for i in range(3))


def _verts(m):
    me = m.to_mesh()
    return np.asarray(me.vert_properties)[:, :3].astype(np.float64)


def _measured(phi, psi):
    """부품 입체에서 잰 각(라디안): 손잡이 판이 가리키는 손잡이 각, 바늘 판이 가리키는 출력 각, 두 고리 평면 사이 각(도)"""
    out = []
    for side, ang, U in (("in", phi, U1), ("out", psi, U2)):
        n, y, u, o = basis(side, ang)
        cut = place(bx(-60, 60, -60, 60, CRK_U1 - CRK_ARM_T + 0.01, CRK_U1 + 1), np.cross(U, Zv), Zv, U, O)   # 축에 붙은 판(자세와 무관)
        plate = body_asm(side, ang) ^ cut
        if side == "in":
            c = np.asarray(K.to_mesh(plate).center_mass) - O
            c = c - (c @ U) * U
        else:                                          # 바늘 판은 균형 살 때문에 무게 중심이 축 위라, 축에서 가장 먼 점(바늘 끝)으로 잼
            v = _verts(plate) - O
            v = v - np.outer(v @ U, U)
            c = v[int(np.argmax(np.linalg.norm(v, axis=1)))]
        if side == "in":
            out.append(math.atan2(-float(c @ Zv), float(c @ M1)))
        else:
            out.append(math.atan2(-float(c @ M2), -float(c @ Zv)))
    nn = []
    for side, ang in (("in", phi), ("out", psi)):
        v = _verts(ring_asm(side, ang))
        v = v - v.mean(axis=0)
        w, vec = np.linalg.eigh(np.cov(v.T))
        nn.append(vec[:, 0])
    out.append(math.degrees(math.acos(min(1.0, abs(float(nn[0] @ nn[1]))))))
    return out


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 과 같음)"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _down_faces(m):
    """뽑는 자세에서 아래를 보는 가파른 면(수평에서 45° 보다 눕은 아랫면) 넓이와, 그 면 덩어리마다 짧은 쪽 폭(다리로 건너는 폭)"""
    tm = K.to_mesh(m)
    nz, zc = tm.face_normals[:, 2], tm.triangles_center[:, 2]
    bad = np.where((nz < -0.72) & (zc > 0.05))[0]
    area = float(tm.area_faces[bad].sum())
    if len(bad) == 0:
        return area, 0.0
    sub = tm.submesh([bad], append=True)
    widths = []
    for comp in sub.split(only_watertight=False):
        r = MultiPoint([tuple(p) for p in comp.vertices[:, :2]]).minimum_rotated_rectangle
        if r.geom_type != "Polygon":
            widths.append(0.0)
            continue
        xs = list(r.exterior.coords)
        widths.append(min(math.dist(xs[0], xs[1]), math.dist(xs[1], xs[2])))
    return area, max(widths)


def _overlap(poses):
    """poses: (손잡이 각, 출력 각) 목록(라디안). 움직이는 것끼리, 움직이는 것과 고정된 것 사이 가장 큰 겹침"""
    S = statics()
    worst, where = 0.0, ""
    for ph, ps in poses:
        mv = movers(ph, ps)
        names = list(mv)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if (a, b) in ONE_BODY or not _bbox_hit(mv[a], mv[b]):
                    continue
                v = vol(mv[a] ^ mv[b])
                if v > worst:
                    worst, where = v, f"{_nm(a)}와 {_nm(b)}, 손잡이 {math.degrees(ph):.0f}°"
            for nm, s in S.items():
                if not _bbox_hit(mv[a], s):
                    continue
                v = vol(mv[a] ^ s)
                if v > worst:
                    worst, where = v, f"{_nm(a)}와 {_nm(nm)}, 손잡이 {math.degrees(ph):.0f}°"
    return worst, where


def _pierce(side_bar, phi, psi):
    """한 고리의 앞끝 꼬치 가운데 선이 상대 고리 평면을 지나는 곳: (상대 고리 안에서 축에 직각 거리, 축 방향 자리, 꼬치 가운데에서 떨어진 거리)"""
    if side_bar == "in":
        nb, yb, ub, _ = basis("in", phi)
        no, yo, uo, _ = basis("out", psi)
    else:
        nb, yb, ub, _ = basis("out", psi)
        no, yo, uo, _ = basis("in", phi)
    c = -DL * ub                                      # 꼬치 가운데(이음 가운데에서)
    s = -float(c @ no) / float(yb @ no)
    p = c + s * yb
    return float(p @ yo), float(p @ uo), s


def check():
    rows = []
    S = statics()
    # 1. 축 자리
    sec = K.D.man_slice(block_local(), 0.0)
    r_back = Point(0.0, ZA).distance(sec)
    open_front = not sec.intersects(Point(0.0, BLK_ZF - 0.3).buffer(BORE_D / 2 - 0.05))
    on_grid = all(K.name_of(*K.hole(h)) == h for h in BLK_HOLES_IN + BLK_HOLES_OUT)
    mirror_ok = all(K.hole(a) == (-K.hole(b)[0], K.hole(b)[1]) for a, b in zip(BLK_HOLES_IN, BLK_HOLES_OUT)) and abs(_T2 - T_S) < 1e-9
    ang_off = math.degrees(math.asin(abs(HOLE_EU[0][1] - HOLE_EU[1][1]) / abs(HOLE_EU[0][0] - HOLE_EU[1][0])))
    hole_in_blk = all(abs(u) + K.FIT_D / 2 + 2.0 <= BLK_T / 2 for _, u in HOLE_EU)
    rows.append(K.row("축 자리: 두 받침이 뒤판 구멍 위, 굴대가 홈 반원 가운데(받침을 잘라 재어 봄)",
                      on_grid and mirror_ok and abs(r_back - BORE_D / 2) < 0.05 and open_front and hole_in_blk,
                      f"왼쪽 받침 {_HIN}, 오른쪽 받침 {_HOUT}(뒤판 가운데 세로선에 거울처럼 놓여 오른쪽 받침은 왼쪽 받침의 거울 모양). "
                      f"두 고정 구멍을 잇는 선은 축에 직각인 선과 {ang_off:.1f}° 어긋나 받침 두께 {BLK_T:g} mm 안에 들어가요. "
                      f"받침을 잘라 재면 홈 반원 반지름 {r_back:.2f}(굴대 반지름 {SHAFT_D / 2:g}), 홈 앞은 {'트여 있어 굴대를 앞에서 넣어요' if open_front else '막혀 있어요'}. "
                      f"받침 가운데가 이음 가운데에서 축을 따라 {T_S:.1f} mm"))
    # 2. 두 축 각
    a_tot = math.degrees(math.acos(float(U1 @ U2)))
    t_in = math.degrees(math.asin(-U1[1]))
    t_out = math.degrees(math.asin(-U2[1]))
    rows.append(K.row("두 축 각: 각각 수평에서 15° 내려가 두 축 사이 150°(꺾임 30°), 두 축이 이음 가운데에서 만나고 뒤판과 나란한 한 면 위",
                      abs(a_tot - 150) < 1e-6 and abs(t_in - TILT) < 1e-6 and abs(t_out - TILT) < 1e-6 and abs(U1[2]) < 1e-12 and abs(U2[2]) < 1e-12,
                      f"입력축 {t_in:.1f}°, 출력축 {t_out:.1f}° 내려감, 두 축 사이 {a_tot:.1f}°. 두 축 모두 뒤판 앞 {ZA:g} mm 의 같은 면에 있고 바닥판에서 {YJ:g} mm 높이에서 만나요"))
    # 3. 빠르기: 두 고리 평면이 직각인 자세(식)
    phis = np.radians(np.arange(0.0, 360.0, 0.25))
    psi_h = hooke_un(phis)
    rate = -np.gradient(psi_h) / np.gradient(phis)
    rate_f = math.cos(BEND * DEG) / (1 - math.sin(BEND * DEG) ** 2 * np.sin(phis) ** 2)
    err_r = float(np.max(np.abs(rate - rate_f)))
    rmin, rmax = float(rate.min()), float(rate.max())
    n_fast = int(np.sum((rate > np.roll(rate, 1)) & (rate >= np.roll(rate, -1)) & (rate > 1.1)))
    lap = float(np.degrees(psi_h[0] - psi_h[-1] - (psi_h[1] - psi_h[0])))
    dev = float(np.degrees(np.max(np.abs((psi_h[0] - psi_h) - phis))))
    dev_f = math.degrees(math.atan(math.tan(BEND * DEG / 2) ** 2 * 1.0)) * 2
    rows.append(K.row("빠르기(식): 두 고리 평면이 직각인 자세에서 출력은 입력의 0.866~1.155 배, 한 바퀴에 두 번 빨라짐",
                      err_r < 1e-3 and abs(rmin - _RMIN) < 1e-3 and abs(rmax - _RMAX) < 1e-3 and n_fast == 2 and abs(lap - 360) < 0.5,
                      f"출력 고리 평면을 입력 고리 평면에 직각으로 두어 구한 출력 빠르기와 책에 나오는 이음 하나짜리 식(꺾임 30°)의 차이 최대 {err_r:.5f}. "
                      f"출력 빠르기는 입력의 {rmin:.3f}~{rmax:.3f} 배(꺾임 30° 로 정해지는 수 {_RMIN:.3f} 과 1 나누기 {_RMIN:.3f} = {_RMAX:.3f}), 빨라지는 곳 한 바퀴에 {n_fast}번, "
                      f"출력이 입력보다 가장 앞서고 뒤서는 각 {dev:.2f}°, 한 바퀴에 출력도 {lap:.1f}°"))
    # 4. 부품 입체로 잰 각
    worst = [0.0, 0.0, 0.0]
    for ph in range(0, 360, 15):
        f = ph * DEG
        h = hooke(f)
        m_in, m_out, perp = _measured(f, h)
        worst = [max(worst[0], abs(math.degrees((m_in - f + math.pi) % (2 * math.pi) - math.pi))),
                 max(worst[1], abs(math.degrees((m_out - h + math.pi) % (2 * math.pi) - math.pi))), max(worst[2], abs(perp - 90))]
    rows.append(K.row("부품 입체로 재어 본 각(24 자세): 손잡이·바늘이 가리키는 각이 식대로, 두 고리 평면이 서로 직각", max(worst) < 0.1,
                      f"자세마다 손잡이 판·바늘 판의 가운데가 가리키는 각과 두 고리 입체의 평면 방향을 재면 식과의 차이가 손잡이 {worst[0]:.3f}°, 바늘 {worst[1]:.3f}°, "
                      f"두 고리 평면 사이 각은 90° 에서 {worst[2]:.3f}° 안"))
    # 5. 서로 걸림: 앞끝 꼬치가 상대 고리 구멍을 지남(한 바퀴)
    worst_y, z_rng, s_max = 0.0, [9e9, -9e9], 0.0
    for ph in range(0, 360, 5):
        f = ph * DEG
        h = hooke(f)
        for sd in ("in", "out"):
            yy, zz, ss = _pierce(sd, f, h)
            worst_y = max(worst_y, abs(yy))
            z_rng = [min(z_rng[0], zz), max(z_rng[1], zz)]
            s_max = max(s_max, abs(ss))
    rows.append(K.row("서로 걸림: 한 바퀴 내내 두 고리의 앞끝 꼬치가 상대 고리 구멍을 지나요", worst_y + K.SKEWER_D / 2 < H_IN and z_rng[0] > -DL + R_EYE and z_rng[1] < ZIN and s_max < H_IN,
                      f"앞끝 꼬치 가운데 선이 상대 고리 평면을 지나는 곳은 상대 고리 축에서 가장 멀 때 {worst_y:.1f} mm(팔 안쪽 면 {H_IN:.1f} mm, 꼬치 반지름 {K.SKEWER_D / 2:g}), "
                      f"축을 따라 이음 가운데에서 상대 고리 뒤쪽으로 {z_rng[0]:.1f}~{z_rng[1]:.1f} mm 들어간 곳(구멍은 이음 가운데 앞쪽 {DL:g} mm 에서 뒤쪽 {ZIN:g} mm 까지), 그곳은 꼬치 가운데에서 {s_max:.1f} mm 안이라 두 팔 사이예요"))
    # 6. 놀음과 실제로 밀려 도는 자세
    plays = [play_at(float(p)) for p in range(0, 91, 15)]
    play_ok = all(a is not None and b is not None for a, b in plays)
    pmax = max((a + b) for a, b in plays) if play_ok else 999
    pmin = min((a + b) for a, b in plays) if play_ok else 0
    tr = push_track()
    n = len(tr) - 1                                    # 마지막은 한 바퀴 끝(360°)
    pf = np.array([a for a, _ in tr])
    ps = np.array([b for _, b in tr])
    lag = np.degrees(ps - hooke_un(pf))
    lag = lag - 360 * np.round(np.mean(lag) / 360)
    turn = float(np.degrees(ps[0] - ps[-1]))
    half = float(np.max(np.abs(np.degrees(ps[n // 2:n] - ps[:n // 2]) + 180)))
    prate = -np.diff(ps) / np.diff(pf)                 # 칸마다 빠르기
    sm = np.convolve(np.r_[prate[-2:], prate, prate[:2]], np.ones(5) / 5, mode="valid")   # 15° 고르기
    fast = sm > 1.5
    n_up = int(np.sum(fast & ~np.roll(fast, 1)))       # 크게 빨라지는 구간 수(한 바퀴, 둥글게)
    slow = float(np.degrees(np.sum(sm < 0.5) * (pf[1] - pf[0])))
    rows.append(K.row("실제로 밀려 도는 자세: 손잡이를 돌리면 출력 고리가 밀려 한 바퀴에 꼭 한 바퀴, 빨라지고 느려지는 것이 반 바퀴마다 되풀이",
                      play_ok and abs(turn - 360) < 0.5 and half < 1.5 and 0 <= lag.min() and lag.max() < 60 and n_up == 2,
                      f"손잡이를 멈추고 출력 고리를 손으로 돌리면(두 고리 평면이 직각인 자세에서) {pmin:.0f}~{pmax:.0f}° 놀다가 걸려요(서로 걸린 두 고리 사이의 놀음). "
                      f"손잡이를 3° 씩 돌리며 출력 고리를 입력 고리에 닿을 만큼만 밀어 보면 한 바퀴에 출력도 {turn:.1f}° 돌아요. "
                      f"바늘은 식의 자세보다 {lag.min():.0f}~{lag.max():.0f}° 늦게 따라오고, 15° 씩 고른 빠르기는 입력의 {sm.min():.2f}~{sm.max():.2f} 배로 식보다 크게 오르내려요. "
                      f"한 바퀴에 바늘이 거의 멈추는 곳(0.5 배 아래)이 모두 {slow:.0f}°, 휙 따라잡는 곳(1.5 배 위)이 {n_up}번이고, 반 바퀴 뒤의 움직임이 앞 반 바퀴와 {half:.2f}° 안에서 같아요"))
    # 7. 부품 겹침(한 바퀴, 식의 자세와 밀려 도는 자세)
    poses = [(a * DEG, hooke(a * DEG)) for a in range(0, 360, 10)] + [(a * DEG, hooke(a * DEG)) for a in (45, 135, 225, 315, 5, 87)]
    poses += [tr[k] for k in range(0, len(tr) - 1, 4)]
    worst_v, where = _overlap(poses)
    rows.append(K.row(f"부품 겹침 0 ({len(poses)} 자세: 두 고리 평면이 직각인 자세와 실제로 밀려 도는 자세, 도는 몸·꼬치·받침·뒤판·바닥판)", worst_v < 1e-3,
                      f"가장 큰 겹침 {worst_v:.4f} 세제곱밀리미터{(' (' + where + ')') if where else ''}"))
    # 8. 틈(한 바퀴 24 자세, 식의 자세)
    g = dict(ring=9e9, crank=9e9, needle=9e9, wall=9e9)
    rest = [S["board"], S["base"], S["blkIn"], S["cpIn"]] + [S["sk" + h] for h in BLK_HOLES_IN]
    for ph in range(0, 360, 15):
        f = ph * DEG
        mv = movers(f)
        g["ring"] = min(g["ring"], mv["bodyIn"].min_gap(mv["bodyOut"], 10.0), mv["bodyIn"].min_gap(mv["barOut"], 10.0),
                        mv["barIn"].min_gap(mv["bodyOut"], 10.0), mv["barIn"].min_gap(mv["barOut"], 10.0))
        g["crank"] = min([g["crank"]] + [mv["knob"].min_gap(s, 10.0) for s in rest])
        g["needle"] = min([g["needle"]] + [mv["bodyOut"].min_gap(s, 10.0) for s in (S["board"], S["base"])])
        g["wall"] = min(g["wall"], mv["bodyIn"].min_gap(S["board"], 30.0), mv["barIn"].min_gap(S["board"], 30.0), mv["barOut"].min_gap(S["board"], 30.0))
    blk_gap = min(body_asm("in", 0.0).min_gap(S["blkIn"], 2.0), body_asm("out", PSI0).min_gap(S["blkOut"], 2.0))
    rows.append(K.row("움직이는 부품 사이 틈(24 자세, 두 고리 평면이 직각인 자세)", g["ring"] >= 0.3 and g["crank"] >= 2.0 and g["needle"] >= 2.0 and g["wall"] >= 5.0 and abs(blk_gap - GAP) < 0.03,
                      f"두 고리(앞끝 꼬치 포함) 사이 {g['ring']:.2f} mm, 손잡이 꼬치와 받침·뒤판·바닥판 {g['crank']:.2f}, 바늘과 뒤판·바닥판 {g['needle']:.2f}, "
                      f"고리와 뒤판 {g['wall']:.1f}, 손잡이·바늘 뿌리 통과 받침 바깥 면 {blk_gap:.2f}"))
    # 9. 굴대가 받침에서 빠지지 않음
    def _slide(side, sgn):
        U, blk, a0 = (U1, S["blkIn"], 0.0) if side == "in" else (U2, S["blkOut"], PSI0)
        for k in range(1, 81):
            d = 0.025 * k
            if vol(body_asm(side, a0, tuple(sgn * d * U)) ^ blk) > 1e-4:
                return d
        return 9e9
    s_in = max(_slide("in", -1), _slide("out", -1))
    s_out = max(_slide("in", 1), _slide("out", 1))
    rows.append(K.row("굴대가 받침에서 앞뒤로 빠지지 않음(도는 몸을 축 방향으로 밀어 봄)", s_in <= 0.5 and s_out <= 1.0,
                      f"이음 쪽으로 밀면 {s_in:.2f} mm 에서 손잡이·바늘 뿌리 통이 받침 바깥 면에 걸리고, 바깥쪽으로 당기면 {s_out:.2f} mm 에서 고리 가로대의 45° 비탈이 받침 안쪽 면에 걸려요"))
    # 10. 조립 순서: 손에서 두 고리를 걸고(앞끝 꼬치 둘), 두 굴대를 함께 앞에서 홈에 넣음
    pw, pwhere = 0.0, ""

    def _hit(m, fixed, label):
        nonlocal pw, pwhere
        for b, mb in fixed.items():
            if _bbox_hit(m, mb):
                v = vol(m ^ mb)
                if v > pw:
                    pw, pwhere = v, f"{label}이 {_nm(b)}와"
    hand = dict(bodyIn=body_asm("in", 0.0))
    for sl in (0.5, 2.0, 5.0, 10.0, 18.0, 28.0, 40.0, 55.0):
        _hit(body_asm("out", PSI0, tuple(sl * U2)), hand, f"출력 고리 앞끝을 축을 따라 {sl:g} mm 덜 넣었을 때 출력 도는 몸")
    hand["bodyOut"] = body_asm("out", PSI0)
    for sl in (2.0, 5.0, 10.0, 18.0, 28.0, 40.0, 55.0):
        _hit(bar_asm("in", 0.0, sl), hand, f"입력 고리 앞끝 꼬치를 {sl:g} mm 덜 넣었을 때 꼬치")
    hand["barIn"] = bar_asm("in", 0.0)
    for sl in (2.0, 5.0, 10.0, 18.0, 28.0, 40.0, 55.0):
        _hit(bar_asm("out", PSI0, -sl), hand, f"출력 고리 앞끝 꼬치를 {sl:g} mm 덜 넣었을 때 꼬치")
    hand["barOut"] = bar_asm("out", PSI0)
    fixed = dict(statics(False))
    for dz in (0.3, 1.0, 2.0, 4.0, 7.0, 10.0, 15.0, 22.0, 30.0, 40.0, 55.0):
        for k, m in hand.items():
            _hit(m.translate((0.0, 0.0, dz)), fixed, f"걸어 둔 두 도는 몸을 {dz:g} mm 앞에서 넣을 때 {_nm(k)}")
    # 따로따로 앞에서 넣으면 걸리는지(그래서 손에서 먼저 거는 까닭)
    sep = max(vol(body_asm("out", PSI0, (0.0, 0.0, dz)) ^ body_asm("in", 0.0)) for dz in (5.0, 10.0, 15.0, 22.0))
    in_dir = math.degrees(math.atan2(float(np.cross(U1, n_in(0.0))[1]), abs(float(np.cross(U1, n_in(0.0))[0]))))
    out_dir = float(np.cross(U2, n_out(PSI0)) @ Zv)
    rows.append(K.row("조립 순서: 손에서 두 고리를 걸고 앞끝 꼬치 둘을 꽂은 뒤, 두 굴대를 함께 앞에서 홈에 넣음", pw < 1e-3 and in_dir > 60 and out_dir < -0.99,
                      f"출력 고리 앞끝을 입력 고리의 트인 앞쪽으로 축을 따라 밀어 넣기(55 mm 부터 8 자리), 앞끝 꼬치 둘(55 mm 덜 들어간 곳부터 7 자리), "
                      f"걸어 둔 두 도는 몸을 함께 앞에서 홈에 넣기(55 mm 앞부터 11 자리)에서 가장 큰 겹침 {pw:.4f} 세제곱밀리미터{(' (' + pwhere + ')') if pwhere else ''}. "
                      f"조립 자세에서 입력 고리 꼬치는 수평에서 {in_dir:.0f}° 기운 선 방향(위에서 넣어요), 출력 고리 꼬치는 앞뒤 방향이라 앞에서 넣어요. "
                      f"한 몸씩 따로 앞에서 넣으면 두 고리가 {sep:.0f} 세제곱밀리미터 겹쳐서 손에서 먼저 걸어요"))
    # 11. 손잡이
    kb = [knob_skewer(float(ph) * DEG).bounding_box() for ph in range(0, 360, 10)]
    tip_z = max(bb[5] for bb in kb)
    back_z = min(bb[2] for bb in kb)
    knob_low = min(bb[1] for bb in kb)
    crank_back = ZA - KNOB_R - PAD_R
    rows.append(K.row("손잡이(축에서 18 mm 이상, 입력축 맨 끝이라 아무것도 안 닿음, 꼬치 끝 60 mm 이내, 뒤판·바닥판과 손가락 자리 12 mm 이상)",
                      KNOB_R >= 18.0 and tip_z <= 60.0 and back_z >= 12.0 and knob_low - K.BASE_TOP >= 12.0 and crank_back > 0 and g["crank"] >= 2.0,
                      f"손잡이 꼬치 구멍이 축에서 {KNOB_R:g} mm. 손잡이는 받침 바깥(입력축 끝)에서 돌아 다른 부품이 없어요. 앞으로 가장 나왔을 때 꼬치 끝이 뒤판 앞면에서 {tip_z:.1f} mm, "
                      f"뒤로 가장 갔을 때 꼬치와 뒤판 사이 {back_z:.1f} mm(손잡이 판 끝은 {crank_back:g} mm), 꼬치가 가장 낮을 때 바닥판 윗면과 {knob_low - K.BASE_TOP:.1f} mm"))
    # 12. 꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    bar_out = (BAR_LEN - 2 * ARM_OUT) / 2
    rows.append(K.row("꼬치 길이(5 mm 단위)·끝이 부품 밖으로 조금 나옴·외팔", lens_ok and 0.5 <= bar_out <= 3.5 and SK_FIX - K.BOARD_T == FIX_DEPTH
                      and FIX_DEPTH + 0.5 <= PIN_Z - K.FIT_D / 2 - 2.0 and KNOB_LEN - (PAD_H - KNOB_FLOOR) <= 40 and abs(CROSSPIN_LEN - (BLK_E1 - BLK_E0)) < 1e-9,
                      f"받침 고정 {SK_FIX} mm: 받침 속 {FIX_DEPTH:g} mm 까지(가로 꼬치 구멍과 {PIN_Z - K.FIT_D / 2 - FIX_DEPTH - 0.5:.1f} mm 떨어짐). "
                      f"고리 앞끝 꼬치 {BAR_LEN} mm = 두 팔 바깥 면 사이 {2 * ARM_OUT:.1f} + 양쪽으로 {bar_out:.1f} mm 씩 나옴, 가로 꼬치 {CROSSPIN_LEN} mm = 받침 폭. "
                      f"손잡이 꼬치 {KNOB_LEN} mm(구멍 속 {PAD_H - KNOB_FLOOR:g}, 밖으로 {KNOB_LEN - PAD_H + KNOB_FLOOR:g})"))
    # 13. 축 방향 쌓기
    stack_ok = abs(CRK_U0 - GAP - (T_S + BLK_T / 2)) < 1e-9 and CRK_U1 - PAD_H - (T_S + BLK_T / 2) >= 2.0 and CONE_TOP - SHAFT_D / 2 <= T_S - BLK_T / 2 - 0.2 \
        and CONE0 - 2.0 >= math.hypot(ARM_OUT, ARM_T / 2) + 0.3
    rows.append(K.row("축 방향 쌓기(이음 가운데에서)", stack_ok,
                      f"고리 앞끝 꼬치는 이음 가운데 앞쪽 {DL:g}, 그 뒤로 고리 구멍 뒤끝 {ZIN:g}~{ZIN_C:g}, 가로대 45° 비탈이 굴대로 줄어드는 곳 {CONE_TOP - SHAFT_D / 2:.1f}(팔이 끝나는 곳에서 비탈 반지름 {CONE0 - 2.0:.1f} 이 팔 바깥 모서리 {math.hypot(ARM_OUT, ARM_T / 2):.1f} 을 덮음), "
                      f"받침 {T_S - BLK_T / 2:.1f}~{T_S + BLK_T / 2:.1f}, 손잡이 뿌리 통 {CRK_U0:.1f}~{CRK_U1:.1f}(손잡이 끝 꼬치 기둥 뒷면 {CRK_U1 - PAD_H:.1f} — 받침과 {CRK_U1 - PAD_H - T_S - BLK_T / 2:.1f} mm)"))
    # 14. 살 두께
    arm_sec = K.D.man_slice(tf(ring_local("in"), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]]), ARM_W)   # 팔 가운데를 지나 자른 면(눈 구멍 둘레)
    walls = {"눈 구멍 둘레(팔을 잘라 잼)": K.min_wall(arm_sec) or 0.0, "팔 폭": ARM_A, "팔 두께": ARM_T,
             "손잡이 끝 꼬치 기둥": PAD_R - K.FIT_D / 2, "손잡이 구멍 바닥": KNOB_FLOOR, "바늘 끝 폭": 2.4,
             "받침 홈과 고정 구멍 사이": min(abs(e) for e, _ in HOLE_EU) - K.FIT_D / 2 - BORE_D / 2,
             "받침 고정 구멍과 옆 끝 사이": min(BLK_E1 - max(e for e, _ in HOLE_EU), min(e for e, _ in HOLE_EU) - BLK_E0) - K.FIT_D / 2,
             "받침 가로 꼬치 구멍 위": BLK_ZF - PIN_Z - K.FIT_D / 2, "받침 고정 구멍과 앞뒤 면 사이": BLK_T / 2 - max(abs(u) for _, u in HOLE_EU) - K.FIT_D / 2}
    mw = K.min_wall(K.D.man_slice(block_local(), 0.0))
    if mw is not None:
        walls["받침 단면"] = mw
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9, f"가장 얇은 곳 {wmin:.2f} mm({wname})"))
    # 15. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        area, wmax = _down_faces(p["make"]())
        ok_ov &= wmax <= 6.0
        rep.append(f"{SHORT[p['file']]} {area:.0f} 제곱밀리미터(가장 넓은 폭 {wmax:.1f})")
    rows.append(K.row("서포트 없음: 아래를 보는 가파른 면은 폭 6 mm 이하 구멍 천장(다리)뿐", ok_ov,
                      "뽑는 자세에서 수평에서 45° 보다 눕어 아래를 보는 면: " + ", ".join(rep) + ". 고리 가로대 아래는 45° 비탈, 눈 구멍과 가로 구멍은 위가 좁아지는 모양"))
    # 16. 구멍·굴대
    rows.append(K.row("구멍 크기·굴대 여유", K.FIT_D - K.SKEWER_D >= 0.05 and abs((BORE_D - SHAFT_D) / 2 - 0.2) < 1e-9,
                      f"눈 구멍·받침·손잡이 구멍 Ø{K.FIT_D}(꼬치가 꼭 끼어 멈춤, 꼬치 Ø{K.SKEWER_D}). 꼬치 둘레를 도는 부품은 없어요. 굴대 Ø{SHAFT_D:g}, 받침 홈 폭 {BORE_D:g}(한쪽 0.2)"))
    # 17. 무대 안
    lows, xs = [], []
    for ph in range(0, 360, 30):
        for m in movers(ph * DEG).values():
            bb = m.bounding_box()
            lows.append(bb[1])
            xs += [bb[0], bb[3]]
    bl = [S["blkIn"].bounding_box(), S["blkOut"].bounding_box()]
    low = min(lows + [b[1] for b in bl])
    rows.append(K.row("무대 안(바닥판 위, 뒤판 가로 안)", low > K.BASE_TOP + 5 and min(xs) > K.BOARD_X[0] and max(xs) < K.BOARD_X[1],
                      f"가장 낮은 곳 {low:.1f} mm(바닥판 윗면 {K.BASE_TOP:g}), 뒤판 가운데에서 왼쪽으로 {-min(xs):.1f} mm, 오른쪽으로 {max(xs):.1f} mm 까지(뒤판은 양쪽 {K.BOARD_X[1]:g} mm)"))
    # 18. STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{SHORT[f]} {'좋음' if ok else '구멍 있음'}" for f, ok in wt.items())))
    return rows


# ═════════════════ 그림 ═════════════════
TH0 = 0.0                        # 그림 자세: 손잡이와 바늘이 둘 다 위를 봄(조립 자세)


def _front(m):
    return K.D.man_plan(m)


def _top(m):
    """위에서 본 모습(가로 = x, 세로 = 앞뒤, 앞이 아래)"""
    return K.D.man_plan(tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]))


@lru_cache(None)
def _views(ph=TH0):
    S = statics()
    mv = movers(ph)
    al = {k: v for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    return {k: _front(v) for k, v in al.items()}, {k: _top(v) for k, v in al.items()}


SKN = ["sk" + h for h in BLK_HOLES_IN + BLK_HOLES_OUT]
SKW = set(SKN) | {"cpIn", "cpOut", "knob", "barIn", "barOut"}


def _draw_set(f, d, order, op=1.0):
    for k in order:
        if k not in d:
            continue
        if k in SKW:
            f.path(d[k], "#d9b47a", "#6b4f2a", 0.8, op)
        elif k == "bodyOut":
            f.printed(d[k], 0.9 * op, "hp2")
        else:
            f.printed(d[k], 0.9 * op)


def _axis_pt(U, t):
    p = O + t * U
    return float(p[0]), float(p[1])


def draw_assembly():
    fr, tp = _views()
    f = K.Fig(1000, 800)
    f.text(20, 28, f"{NO:03d} 유니버설 조인트 (2) 두 고리 맞걸이형 — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품(진한 빗금 = 출력 도는 몸), 갈색 = 꼬치. 위는 앞에서, 아래는 위에서 내려다본 모습(아래쪽이 앞)이에요.", "s", "start", px=True)
    f.text(20, 66, "손잡이와 바늘이 둘 다 위를 보는 자세(조립 자세)예요.", "s", "start", px=True)
    sc = 2.9
    f.at(500, 565, sc)
    f.text(20, 92, "앞에서 본 모습", "t", "start", px=True)
    f.board(cols=("A", "U"), rows=(5, 14))
    order = SKN + ["blkIn", "blkOut", "cpIn", "cpOut", "bodyOut", "barOut", "bodyIn", "barIn", "knob"]
    _draw_set(f, fr, order)
    for h in BLK_HOLES_IN + BLK_HOLES_OUT:
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-8.5)
    for U in (U1, U2):
        a_, b_ = _axis_pt(U, -DL - 6), _axis_pt(U, CRK_U1 + 10)
        f.line(a_[0], a_[1], b_[0], b_[1], "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    L, R = -124.0, 124.0
    y1 = np.cross(U1, n_in(TH0))
    pa = O + 8.0 * U1 + ARM_W * y1
    f.label(float(pa[0]), float(pa[1]), L, 150, "입력 고리(넓은 면이 앞)", "end", "s")
    pb = O - DL * U1 + (ARM_W - 4) * y1
    f.label(float(pb[0]), float(pb[1]), L, 138, "입력 고리 앞끝 꼬치", "end", "s")
    pk = O + (CRK_U1 + 4) * U1 + KNOB_R * y1
    f.label(float(pk[0]), float(pk[1]), L, 112, "손잡이(꼬치)", "end", "s")
    f.label(S1[0] - 8, S1[1] - 12, L, 70, "왼쪽 축 받침", "end", "s")
    yo = _axis_pt(U2, 14.0)
    f.label(yo[0], yo[1], R, 150, "출력 고리(옆으로 섬)", "start", "s")
    pc = O - DL * U2
    f.label(float(pc[0]), float(pc[1]), R, 138, "출력 고리 앞끝 꼬치(끝)", "start", "s")
    pn = O + (CRK_U1 - 2) * U2 - 18 * n_out(hooke(TH0))
    f.label(float(pn[0]), float(pn[1]), R, 112, "바늘", "start", "s")
    f.label(S2[0] + 8, S2[1] - 12, R, 70, "오른쪽 축 받침", "start", "s")
    a1, a2 = _axis_pt(U1, 95), _axis_pt(U2, 95)
    f.text(a1[0] + 6, a1[1] - 18, "입력축(15° 내려감)", "s", "middle")
    f.text(a2[0] - 6, a2[1] - 18, "출력축(15° 내려감)", "s", "middle")
    f.text(0, YJ + 36, "두 축 사이 150°", "s", "middle")
    # ── 위에서 ──
    f.at(500, 470, sc)
    f.text(20, 432, "위에서 내려다본 모습", "t", "start", px=True)
    f.path(box(-115, 0, 115, K.BOARD_T), "#e8d3b0", "#9a7b4f", 1.2)
    f.text(-108, 1.8, "뒤판", "s", "start")
    order_top = SKN + ["blkIn", "blkOut", "cpIn", "cpOut", "bodyIn", "bodyOut", "barIn", "barOut", "knob"]
    _draw_set(f, tp, order_top)
    f.line(-112, -ZA, 112, -ZA, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.dimension(108, 0, 108, -ZA, f"{ZA:g}", off=(16, 4))
    f.text(-114, -ZA + 1.0, "축 높이", "s", "end")
    pc = O - DL * U2
    f.label(float(pc[0]), -ZA - ARM_W, 104, -66, "출력 고리 앞끝 꼬치", "start", "s")
    f.label(-6, -ZA - ARM_W, L, -66, "출력 고리(두 팔이 앞뒤)", "end", "s")
    f.label(12, -ZA - ARM_T / 2, L, -54, "입력 고리(옆에서 보면 띠)", "end", "s")
    lines = [f"꼬치: {SK_FIX} mm 4개({_HIN}·{_HOUT}, 받침 고정), {CROSSPIN_LEN} mm 2개(받침 홈 막기), {BAR_LEN} mm 2개(고리 앞끝), {KNOB_LEN} mm 1개(손잡이).",
             "두 고리는 사슬 고리처럼 서로의 구멍을 지나 걸려 있어요. 손잡이를 돌리면 입력 고리가 출력 고리를 밀어 바늘이 따라 돌아요.",
             "두 고리 평면이 직각일 때 출력은 입력의 0.87~1.15 배로, 한 바퀴에 두 번 빨라졌다 느려져요. 실제로는 고리 사이 놀음 때문에 바늘이 잠깐 멈췄다 휙 따라잡아요."]
    for i, ln in enumerate(lines):
        f.text(20, 730 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 유니버설 조인트 (2) 조립")


def draw_parts():
    f = K.Fig(1000, 760)
    f.text(20, 28, f"{NO:03d} 유니버설 조인트 (2) — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    face = lambda m: K.D.man_plan(tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]))     # 뽑는 자세를 고리 넓은 면 쪽에서 본 모습(가로 = 고리 폭, 세로 = 높이)
    side = lambda m: K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))  # 옆(고리 두께 쪽)
    yp = body_print("in")
    H = yp.bounding_box()[5]
    # ── 입력 도는 몸, 넓은 면 ──
    f.at(170, 470, 3.6)
    title(170, 66, "입력 도는 몸 (1개, 뽑는 자세)")
    f.printed(face(yp))
    for s_ in (-1, 1):
        f.path(box(s_ * ARM_W - ARM_A / 2 - 0.3, CRK_U1 + DL - K.FIT_D / 2, s_ * ARM_W + ARM_A / 2 + 0.3, CRK_U1 + DL + K.FIT_D / 2), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    f.dimension(-ARM_OUT, H + 3, ARM_OUT, H + 3, f"{2 * ARM_OUT:.1f}", off=(0, -8))
    f.dimension(-ARM_OUT - 5, 0, -ARM_OUT - 5, H, f"{H:.1f}", off=(-22, 4))
    f.dimension(-H_IN, CRK_U1 - ZIN + 4, H_IN, CRK_U1 - ZIN + 4, f"{2 * H_IN:.1f}", off=(0, -6))
    f.label(ARM_W, CRK_U1 + DL, ARM_OUT + 4, CRK_U1 + DL + 10, f"눈 구멍 Ø{K.FIT_D:g}(점선)", "start", "s")
    f.label(1.5, CRK_U1 - 52, 14, 34, f"굴대 Ø{SHAFT_D:g}", "start", "s")
    f.label(10, CRK_U1 - ZIN - 9, 22, 48, "45° 비탈", "start", "s")
    f.text(0, -7, "손잡이 바깥 면이 바닥", "s")
    # ── 옆모습 ──
    f.at(400, 470, 3.6)
    title(400, 66, "옆에서(고리 두께)")
    f.printed(side(yp))
    f.dimension(-ARM_T / 2, H + 3, ARM_T / 2, H + 3, f"{ARM_T:g}", off=(0, -8))
    # ── 손잡이·바늘 끝모습 ──
    f.at(600, 175, 2.6)
    title(600, 66, "손잡이 판(바닥에 닿는 면)")
    f.printed(K.D.man_slice(body_print("in"), 1.0))
    f.path(K.fit_hole(0, -KNOB_R), "#ffffff", "#9a3412", 1.0)
    f.dimension(PAD_R + 3, 0, PAD_R + 3, -KNOB_R, f"{KNOB_R:g}", off=(14, 4))
    f.text(0, -KNOB_R - 11, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", "s")
    f.at(860, 175, 2.6)
    title(860, 66, "바늘 판(바닥에 닿는 면)")
    f.printed(K.D.man_slice(body_print("out"), 1.0))
    f.dimension(-NEEDLE_R, -12, 0, -12, f"{NEEDLE_R:g}", off=(0, 14))
    # ── 받침 ──
    for i, sd in enumerate(("in", "out")):
        cx = 640 + 230 * i
        f.at(cx, 560, 2.6)
        title(cx, 330, f"{'왼쪽' if sd == 'in' else '오른쪽'} 축 받침 앞모습 (1개)")
        bp = block_print(sd)
        f.printed(K.D.man_plan(tf(bp, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])))
        xo = -(BLK_E0 + BLK_E1) / 2
        sg = 1 if sd == "in" else -1
        for e, _ in HOLE_EU:
            ex = sg * (e + xo)
            f.path(box(ex - K.FIT_D / 2, 0, ex + K.FIT_D / 2, FIX_DEPTH + 0.5), "none", "#9a3412", 0.9, 1.0, dash="2 2")
        f.path(box(-CROSSPIN_LEN / 2, PIN_Z - K.FIT_D / 2, CROSSPIN_LEN / 2, PIN_Z + K.FIT_D / 2), "none", "#9a3412", 0.9, 1.0, dash="2 2")
        f.dimension(-CROSSPIN_LEN / 2, -4, CROSSPIN_LEN / 2, -4, f"{CROSSPIN_LEN:g}", off=(0, 14))
        f.dimension(CROSSPIN_LEN / 2 + 4, 0, CROSSPIN_LEN / 2 + 4, BLK_ZF, f"{BLK_ZF:.1f}", off=(18, 4))
    f.text(755, 600, f"그림의 아래 면이 뒤판에 닿아요. 점선 = 고정 꼬치 구멍(막힘, 깊이 {FIX_DEPTH + 0.5:g})과 가로 꼬치 구멍. 두께 {BLK_T:g}", "s", "middle", px=True)
    f.text(755, 620, f"홈 폭 {BORE_D:g}(위로 트임), 오각 창 둘은 속을 비운 곳. 두 받침은 서로 거울 모양이라 따로 뽑아요.", "s", "middle", px=True)
    # ── 표 ──
    y = 680
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_FIX} mm 4개(받침 고정 {_HIN}·{_HOUT}), {CROSSPIN_LEN} mm 2개(받침 가로), {BAR_LEN} mm 2개(고리 앞끝), {KNOB_LEN} mm 1개(손잡이)",
             "멈춤 고리: 쓰지 않아요(꼬치는 고리 눈·받침·손잡이에 꼭 끼워 멈춰요). 더 살 것: 없음.",
             "뽑을 부품: 입력 도는 몸·출력 도는 몸·왼쪽 받침·오른쪽 받침 각 1개. 모두 서포트 없이 뽑아요."]
    for i, ln in enumerate(rows_):
        f.text(30, y + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 유니버설 조인트 (2) 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-110, 5.5, 110, K.BASE_TOP)
    G = lambda *ks: [fr[k] for k in ks]
    blks = G("blkIn", "blkOut")
    SKH = list(BLK_HOLES_IN + BLK_HOLES_OUT)
    a0, a1 = _axis_pt(U2, -DL + 28), _axis_pt(U2, -DL + 8)
    steps = [
        dict(cap=f"두 받침을 뒤판에 대고 {SK_FIX} mm 꼬치를 뒤에서 {_HIN}·{_HOUT} 로 받침 속까지 밀어 넣어요.",
             new=blks, old=[base], sk=SKH),
        dict(cap="손에서: 손잡이와 바늘이 위를 보게 두 도는 몸을 들고, 출력 고리 앞끝을 입력 고리의 트인 앞쪽으로 축을 따라 밀어 넣어요.",
             new=G("bodyIn", "bodyOut"), old=[base] + blks, sk_old=SKH, arrows=[(a0[0], a0[1], a1[0], a1[1])]),
        dict(cap=f"{BAR_LEN} mm 꼬치를 입력 고리 눈에 위에서, 출력 고리 눈에 앞에서 꿰어 두 고리를 닫아요. 이제 서로 걸렸어요.",
             new=G("barIn", "barOut"), old=[base] + blks + G("bodyIn", "bodyOut"), sk_old=SKH),
        dict(cap=f"걸어 둔 두 몸의 굴대를 함께 두 받침 홈에 앞에서 넣고, {CROSSPIN_LEN} mm 가로 꼬치로 두 홈 앞을 막아요.",
             new=G("cpIn", "cpOut"), old=[base] + blks + G("bodyIn", "bodyOut", "barIn", "barOut"), sk_old=SKH),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 꽂아요.",
             new=G("knob"), old=[base] + blks + G("bodyIn", "bodyOut", "barIn", "barOut", "cpIn", "cpOut"), sk_old=SKH),
        dict(cap="손잡이를 돌려요. 바늘이 따라 돌다가 한 바퀴에 두 번 잠깐 멈추고 휙 따라잡아요.",
             old=[base] + blks + G("bodyIn", "bodyOut", "barIn", "barOut", "cpIn", "cpOut", "knob"), sk_old=SKH,
             spin=[(*_axis_pt(U1, CRK_U1), 26, 130, 220), (*_axis_pt(U2, CRK_U1), 26, 50, -40)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 유니버설 조인트 (2) — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(4, 14), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로."""
    th = TH0
    ps = hooke(th)
    return dict(
        turn=0,
        view=dict(az=-24, el=24, zoom=1.35),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_FIX} mm 4개, {CROSSPIN_LEN} mm 2개, {BAR_LEN} mm 2개, {KNOB_LEN} mm 1개. 이번에는 꺾인 두 축을 서로 걸린 두 고리로 이어요.", add=[]),
            dict(text=f"축 받침 두 개를 뒤판 앞면에 대요. 왼쪽은 {_HIN}, 오른쪽은 {_HOUT} 구멍에 맞추고 {SK_FIX} mm 꼬치를 뒤에서 밀어 받침 속까지 끝까지 넣어요.",
                 add=[dict(kind="print", file="051-bearing-left.stl", solid=block_asm("in")),
                      dict(kind="print", file="051-bearing-right.stl", solid=block_asm("out"))]
                 + [dict(kind="skewer", len=SK_FIX, at=h, solid=fix_skewer(h)) for h in BLK_HOLES_IN + BLK_HOLES_OUT]),
            dict(text="손에서 두 도는 몸을 걸어요. 손잡이가 위, 고리 넓은 면이 앞을 보게 입력 도는 몸을 들고, 바늘이 위를 보게 든 출력 도는 몸의 고리 앞끝을 "
                      "입력 고리의 트인 앞쪽으로 축을 따라 밀어 넣어요(그림은 다 넣은 자리예요).",
                 add=[dict(kind="print", file="051-input.stl", solid=body_asm("in", th)),
                      dict(kind="print", file="051-output.stl", solid=body_asm("out", ps))]),
            dict(text=f"{BAR_LEN} mm 꼬치 하나를 입력 고리 위쪽 눈에 위에서 넣어 출력 고리 두 팔 사이를 지나 아래쪽 눈까지 밀어요. "
                      f"다른 {BAR_LEN} mm 꼬치는 출력 고리 앞쪽 눈에 앞에서 넣어 입력 고리 구멍을 지나 뒤쪽 눈까지 밀어요. 이제 두 고리가 서로 걸렸어요.",
                 add=[dict(kind="skewer", len=BAR_LEN, solid=bar_asm("in", th)),
                      dict(kind="skewer", len=BAR_LEN, solid=bar_asm("out", ps))]),
            dict(text=f"걸어 둔 두 도는 몸을 그대로 들고, 두 굴대를 함께 왼쪽·오른쪽 받침 홈에 앞에서 끝까지 넣어요. {CROSSPIN_LEN} mm 꼬치를 두 받침 옆 가로 구멍에 밀어 홈 앞을 막아요.",
                 add=[dict(kind="skewer", len=CROSSPIN_LEN, solid=crosspin("in")),
                      dict(kind="skewer", len=CROSSPIN_LEN, solid=crosspin("out"))]),
            dict(text=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 꽂아 손잡이를 만들어요.",
                 add=[dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text="손잡이를 천천히 돌려요. 입력 고리가 출력 고리를 밀어 바늘이 따라 돌아요. 한 바퀴에 두 번, 바늘이 잠깐 멈췄다가 휙 따라잡아요.", add=[]),
        ])
