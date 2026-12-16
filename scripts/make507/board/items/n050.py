# 050 유니버설 조인트 (1) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m050.ts(키트 gear6.ts universalJointPair), 설계표 docs/mm507-sheets/050.md 를 따라 만듦.
# 판화대로 「이중 십자 조인트」: 입력 요크 ─ 십자 1 ─ 8자 틀(가운데) ─ 십자 2 ─ 출력 요크.
#   두 축은 뒤판과 나란한 면 안에서 8자 틀 축(가로)에 대해 각각 45° 아래 바깥으로 꺾여 'ㅅ' 꼴(두 축 사이 90°).
#   틀은 입력보다 최대 ±9.9° 앞서고 뒤서며(빠르기 0.707 ~ 1.414 배, 한 바퀴에 두 번), 출력은 입력과 꼭 같은 빠르기.
# 부품: 입력 도는 몸(요크 + 굴대 + 손잡이 한 몸), 출력 도는 몸(요크 + 굴대 + 바늘 한 몸), 8자 틀, 십자 2, 축 받침 2.
#   축 받침은 뒤판에 꼬치 둘로 꽂는 판. 앞이 트인 U 홈에 굴대(Ø6, 틈 한쪽 0.2)가 앞에서 들어가고 가로 꼬치가 홈 앞을 막는다.
#   손잡이(바늘) 허브가 받침 바깥 면에 걸려 굴대가 안쪽으로 못 가고, 바깥쪽으로는 두 십자 사이를 잡은 틀이 막는다.
#   십자 = 납작하게 뽑는 열 십(十) 자 몸통 + 꼬치 핀. 요크 쪽은 45 mm 꼬치 하나가 요크 눈(꼭 끼움) → 십자(돎) → 요크 눈을 꿰고,
#   십자의 긴 팔 끝이 요크 가지 안쪽 면 0.2 mm 앞까지 와서 십자가 핀을 따라 미끄러지지 않는다.
#   틀 쪽은 15 mm 꼬치 둘이 틀 귀(꼭 끼움) 바깥에서 십자의 막힌 구멍(돎) 바닥까지 들어가 십자를 양쪽에서 붙잡는다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판 z −6~0).
# 요크 자체 좌표(P, E, U): U = 축 바깥 방향(십자 가운데가 원점), P = 요크 눈(핀) 방향, E = U × P.
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh
from shapely import affinity
from shapely.geometry import LineString, MultiPoint, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 50
NAME = "유니버설 조인트 (1)"
MODEL = "m050"

DEG = math.pi / 180

# ═════════════════ 배치(모델 × 50) ═════════════════
BETA = 45.0                      # 꺾인 각(입력·출력 모두, 모델 BETA)
CB, SB = math.cos(BETA * DEG), math.sin(BETA * DEG)
XJ = 20.0                        # 십자 가운데 가로 ±20 (모델 ±0.40)
RAISE = 30.0                     # 모델보다 올린 높이(손잡이 꼬치를 쥔 손가락이 바닥판에 안 닿게)
YJ = 77.5 + RAISE                # 틀 축 높이 107.5 (모델 1.55 → 77.5)
FWD = 6.0                        # 모델보다 앞으로 낸 거리(손잡이가 뒤로 갔을 때 손가락 자리)
ZA = 14.0 + 15.0 + FWD           # 틀 축·두 축의 앞뒤 자리: 뒤판 앞면에서 35 (모델 0.28 → 14, 뒤판 앞면 모델 −15)

Xv = np.array([1.0, 0.0, 0.0])
Yv = np.array([0.0, 1.0, 0.0])
Zv = np.array([0.0, 0.0, 1.0])
U1 = np.array([-CB, -SB, 0.0])   # 입력축 바깥 방향(왼쪽 아래)
EB1 = np.array([SB, -CB, 0.0])
U2 = np.array([CB, -SB, 0.0])    # 출력축 바깥 방향(오른쪽 아래)
EB2 = np.array([-SB, -CB, 0.0])
J1 = np.array([-XJ, YJ, ZA])
J2 = np.array([XJ, YJ, ZA])
FC = np.array([0.0, YJ, ZA])

# ═════════════════ 치수 ═════════════════
# 8자 틀(모델: 고리 바깥 18, 구멍 12.5, 허리 반폭 6.5, 두께 3.5)
FR_RO = 17.5                     # 고리 바깥 반지름(요크 가지와 2 mm 넘게 떨어지게 0.5 줄임)
FR_RH = 13.5                     # 고리 구멍 반지름(모델 12.5 — 십자 팔이 가장 기울어도 1 mm 넘게 떨어지게)
FR_WAIST = 6.5                   # 허리 반폭
FR_T = 10.0                      # 두께(핀 구멍 둘레 살 2 mm 넘게)
EAR_W = 10.0                     # 핀 귀 폭
STUB_IN = K.TURN_D / 2 + 2.02    # 십자 막힌 구멍 바닥(가운데에서) — 가운데 가로 구멍과 살 2 mm
STUB_LEN = 15                    # 틀 쪽 꼬치 핀(바닥 ~ 귀 바깥 끝)
EAR_R = STUB_IN + 0.05 + STUB_LEN   # 핀 귀 바깥 끝(십자 가운데에서) — 꼬치 끝이 귀 끝과 같게
NOTCH = 3.0                      # 허리 표시 홈 깊이
# 십자(납작한 十 자: 두 팔 모두 팔각 단면, 두께 방향 반폭 CR_H)
CR_H = K.TURN_D / 2 + 2.02       # 팔 반폭(구멍 둘레 살 2)
CR_CH = CR_H + 2.0               # 팔각 모서리 깎기(반폭 + 반폭 합)
CR_HL = 10.0                     # 틀 쪽 팔 반길이
CR_GAP = 0.2                     # 요크 쪽 팔 끝 ↔ 요크 가지 안쪽 면
# 요크(모델: 가지 ±17, 가로대 20)
ARM_IN, ARM_OUT = 18.0, 21.5     # 가지 안쪽·바깥 면(눈 방향)
ARM_W = 10.0                     # 가지 폭
LC = 23.0                        # 가로대 안쪽 면(십자 가운데에서 축 방향)
CONE0 = 26.5                     # 가로대 아래 45° 비탈(원뿔) 반지름 — 굴대까지 줄어듦
HUB_R = 7.0                      # 손잡이(바늘) 허브 반지름
SHAFT_D = 6.0                    # 굴대 지름
BORE_D = SHAFT_D + 0.4           # 받침 홈 폭(한쪽 0.2)
PIN_P_LEN = 45                   # 요크 쪽 꼬치 핀(가지 바깥 면 밖으로 1 mm 씩)
GAP = 0.2                        # 손잡이 허브 ↔ 받침 면
# 축 받침
BLK_HOLES_IN = ("F5", "D7")      # 입력 받침 고정 구멍(축에 직각인 대각선 위)
BLK_HOLES_OUT = ("P5", "R7")
BLK_T = 16.0                     # 받침 두께(축 방향 — 굴대가 기울지 않게 길게)
BLK_X0, BLK_X1 = -21.5, 18.5     # 받침 폭(축에 직각, 뒤판과 나란한 방향) 40
FIX_DEPTH = 24.0                 # 고정 꼬치가 받침 속으로 들어가는 앞끝(뒤판 앞면에서)
SK_FIX = 30
PIN_Z = ZA + BORE_D / 2 + K.SKEWER_D / 2     # 홈 앞을 막는 가로 꼬치 가운데(꼬치 뒷면이 굴대와 한쪽 0.2)
BLK_ZF = PIN_Z + K.FIT_D / 2 + 2.5           # 받침 앞면
CROSSPIN_LEN = 40
# 손잡이·바늘
KNOB_R = 19.0                    # 손잡이 꼬치 구멍이 축에서 떨어진 거리
CRK_ARM_W, CRK_ARM_T = 12.0, 5.0
PAD_R, PAD_H, KNOB_FLOOR = 6.0, 8.0, 2.0
KNOB_LEN = 25
CRK_HUB_L = 10.0
NEEDLE_R = 26.0                  # 바늘 끝


def _blk_center(J, U, holes):
    """축(J + t·U)과 받침 고정 구멍 둘을 잇는 선이 만나는 곳 → (t, 점)"""
    h1, h2 = (np.array([*K.hole(h), 0.0]) for h in holes)
    d = h2 - h1
    # (J + tU − h1) × d = 0 (xy) → t
    t = -((J[0] - h1[0]) * d[1] - (J[1] - h1[1]) * d[0]) / (U[0] * d[1] - U[1] * d[0])
    return t, J + t * U


T_S, S1 = _blk_center(J1, U1, BLK_HOLES_IN)            # 54.8
_T2, S2 = _blk_center(J2, U2, BLK_HOLES_OUT)
HUB_END = T_S - BLK_T / 2 - GAP                         # 요크 원뿔 끝(받침 안쪽 면 앞 0.2 — 여기서는 굴대만 지남)
CRK_U0 = T_S + BLK_T / 2 + GAP                          # 손잡이(바늘) 허브 시작
CRK_U1 = CRK_U0 + CRK_HUB_L                             # 바깥 끝(뽑을 때 바닥)
EB_FIX = [float((np.array([*K.hole(h), 0.0]) - S1) @ EB1) for h in BLK_HOLES_IN]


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
    """+y 쪽(뽑을 때 위)이 45° 로 좁아지다 원 꼭대기 높이에서 평평하게 끝나는 구멍 — 받침 없이 뽑고, 꼬치가 닿는 둘레는 원과 같아요"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


def tear(cx, cy, r, ang):
    """teardrop_flat 을 ang(도) 쪽으로 향하게(90 = +b)"""
    return affinity.rotate(teardrop_flat(cx, cy, r), ang - 90.0, origin=(cx, cy))


def place(m, ex, ey, ez, o):
    """자체 좌표(x→ex, y→ey, z→ez) 입체를 o 에 놓음"""
    return m.transform([[ex[0], ey[0], ez[0], o[0]], [ex[1], ey[1], ez[1], o[1]], [ex[2], ey[2], ez[2], o[2]]])


def unit(v):
    return v / np.linalg.norm(v)


# ═════════════════ 운동(자세) ═════════════════
def pose(phi_deg):
    """입력 각 phi(도) → 핀 방향과 틀·출력 각. 입력 요크 핀 p1 = cos·앞 + sin·EB1, 틀 핀 q 는 틀 축과 p1 에 직각, 출력 요크 핀 p2 는 q 에 직각"""
    f = phi_deg * DEG
    p1 = math.cos(f) * Zv + math.sin(f) * EB1
    q = unit(np.cross(Xv, p1))
    chi = math.atan2(-q[2], -q[1])
    chi += 2 * math.pi * round((f - chi) / (2 * math.pi))
    a, b = float(Zv @ q), float(EB2 @ q)
    f2 = math.atan2(-a, b)
    f2 += math.pi * round((f - f2) / math.pi)
    p2 = math.cos(f2) * Zv + math.sin(f2) * EB2
    return dict(phi=f, chi=chi, phi2=f2, p1=p1, q=q, p2=p2)


# ═════════════════ 부품(자체 좌표) ═════════════════
@lru_cache(None)
def yoke_local(kind):
    """요크 + 굴대 + 손잡이('in') 또는 바늘('out'). 자체 좌표 (P, E, U)"""
    arm2d = unary_union([circ(ARM_W / 2), box(-ARM_W / 2, 0.0, ARM_W / 2, LC + 2.0)])          # (E, U)
    arm2d = arm2d.difference(tear(0.0, 0.0, K.FIT_D / 2, -90.0))                              # 눈 구멍(꼭 끼움, 뽑을 때 위가 좁아짐)
    m = ext(arm2d, "x", ARM_IN, ARM_OUT) + ext(arm2d, "x", -ARM_OUT, -ARM_IN)
    # 가로대: 가지 사이 판 ∩ 45° 원뿔(굴대 쪽으로 줄어들어 굴대에 이어짐 — 뽑을 때 아래를 보는 면이 모두 45°)
    bar = bx(-ARM_OUT, ARM_OUT, -ARM_W / 2, ARM_W / 2, LC, HUB_END) ^ mf.Manifold.cylinder(CONE0, CONE0, 0.0, 160).translate((0, 0, LC))
    m = m + bar
    m = m + cyl_z(0, 0, LC + CONE0 - SHAFT_D / 2 - 1.0, CRK_U0 + 0.5, SHAFT_D / 2)
    m = m + cyl_z(0, 0, CRK_U0, CRK_U1, HUB_R)
    if kind == "in":
        arm = LineString([(0, 0), (KNOB_R, 0)]).buffer(CRK_ARM_W / 2, 48)
        m = m + K.prism(arm, CRK_U1 - CRK_ARM_T, CRK_U1)
        m = m + K.prism(circ(PAD_R, KNOB_R, 0), CRK_U1 - PAD_H, CRK_U1)
        m = m - K.prism(K.fit_hole(KNOB_R, 0), CRK_U1 - PAD_H + KNOB_FLOOR, CRK_U1 + 1.0)
    else:
        ndl = unary_union([circ(HUB_R + 1.0), Polygon([(0, -5.0), (NEEDLE_R - 1.2, -1.2), (NEEDLE_R - 1.2, 1.2), (0, 5.0)]),
                           circ(1.2, NEEDLE_R - 1.2, 0, 24)])
        m = m + K.prism(ndl, CRK_U1 - CRK_ARM_T, CRK_U1)
    return m


def yoke_print(kind):
    """뽑는 자세: 손잡이(바늘) 바깥 면이 바닥, 굴대가 서고 맨 위에 요크 가지"""
    return tf(yoke_local(kind), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CRK_U1]])


def octagon(h=CR_H, c=CR_CH):
    return box(-h, -h, h, h).intersection(Polygon([(c, 0), (0, c), (-c, 0), (0, -c)]))


CR_PL = ARM_IN - CR_GAP          # 요크 쪽 팔 반길이(요크 가지 안쪽 면 0.2 앞)


@lru_cache(None)
def cross_local():
    """십자: 자체 좌표 (P, Q, W). 요크 쪽 팔(P, 길이 ±CR_PL)에 꼬치가 도는 구멍이 뚫려 있고, 틀 쪽 팔(Q, ±CR_HL) 양 끝에 꼬치가 도는 막힌 구멍.
    두 팔 모두 팔각 단면(두께 W 방향 ±CR_H) — 납작하게 눕혀 서포트 없이 뽑아요"""
    m = ext(octagon(), "x", -CR_PL, CR_PL) + ext(octagon(), "y", -CR_HL, CR_HL)
    m = m - ext(tear(0.0, 0.0, K.TURN_D / 2, 90.0), "x", -CR_PL - 1, CR_PL + 1)    # (Q, W) 모양 — 뽑을 때 위(W)로 좁아짐
    h = tear(0.0, 0.0, K.TURN_D / 2, 0.0)                                          # (W, P) 모양
    m = m - ext(h, "y", STUB_IN, CR_HL + 1) - ext(h, "y", -CR_HL - 1, -STUB_IN)
    return m


def cross_print():
    return cross_local().translate((0, 0, CR_H))


def frame_outline():
    g = unary_union([circ(FR_RO, -XJ, 0, 128), circ(FR_RO, XJ, 0, 128), box(-XJ, -FR_WAIST, XJ, FR_WAIST)]
                    + [box(sx * XJ - EAR_W / 2, -EAR_R, sx * XJ + EAR_W / 2, EAR_R) for sx in (-1, 1)])
    g = g.difference(unary_union([circ(FR_RH, -XJ, 0, 128), circ(FR_RH, XJ, 0, 128)]))
    g = g.difference(Polygon([(-NOTCH, FR_WAIST + 0.1), (NOTCH, FR_WAIST + 0.1), (0, FR_WAIST - NOTCH)]))
    return g


@lru_cache(None)
def frame_local():
    """8자 틀: 자체 좌표 (틀 축, 틀 핀 q, 두께). 귀마다 q 방향 핀 구멍(꼭 끼움)"""
    m = K.prism(frame_outline(), -FR_T / 2, FR_T / 2)
    for sx in (-1, 1):
        h = tear(0.0, sx * XJ, K.FIT_D / 2, 0.0)           # (두께, 틀 축) 모양 — 뽑을 때 위(두께 +)로 좁아짐
        m = m - ext(h, "y", FR_RH - 1.0, EAR_R + 1.0) - ext(h, "y", -EAR_R - 1.0, -FR_RH + 1.0)
    return m


def frame_print():
    return frame_local().translate((0, 0, FR_T / 2))


@lru_cache(None)
def block_local():
    """축 받침: 자체 좌표 (축에 직각 가로, 뒤판에서 앞으로, 축 방향). 뒤판 앞면이 0"""
    m = bx(BLK_X0, BLK_X1, 0.0, BLK_ZF, -BLK_T / 2, BLK_T / 2)
    slot = unary_union([circ(BORE_D / 2, 0, ZA), box(-BORE_D / 2, ZA, BORE_D / 2, BLK_ZF + 1.0)])
    m = m - K.prism(slot, -BLK_T / 2 - 1, BLK_T / 2 + 1)
    for e in EB_FIX:
        m = m - ext(circ(K.FIT_D / 2, 0.0, e, 48), "y", -1.0, FIX_DEPTH + 0.5)
    m = m - ext(tear(PIN_Z, 0.0, K.FIT_D / 2, 0.0), "x", BLK_X0 - 1, BLK_X1 + 1)
    return m


def block_print():
    return tf(block_local(), [[1, 0, 0, -(BLK_X0 + BLK_X1) / 2], [0, 0, -1, 0], [0, 1, 0, 0]])


# ═════════════════ 조립 자리 ═════════════════
def _blk_basis(side):
    if side == "in":
        return EB1, Zv, U1, np.array([S1[0], S1[1], 0.0])
    return EB2, Zv, -U2, np.array([S2[0], S2[1], 0.0])     # 오른손 좌표가 되게 축 방향을 뒤집음(받침은 앞뒤 대칭)


def block_asm(side):
    ex, ey, ez, o = _blk_basis(side)
    return place(block_local(), ex, ey, ez, o)


def fix_skewer(h):
    x, y = K.hole(h)
    return cyl_z(x, y, -K.BOARD_T, SK_FIX - K.BOARD_T, K.SKEWER_D / 2, 32)


def crosspin(side, slide=0.0):
    ex, ey, ez, o = _blk_basis(side)
    m = ext(circ(K.SKEWER_D / 2, PIN_Z, 0.0, 32), "x", BLK_X0 + slide, BLK_X0 + CROSSPIN_LEN + slide)
    return place(m, ex, ey, ez, o)


def _yoke_basis(P, U, J):
    return P, np.cross(U, P), U, J


def body_asm(side, phi_deg, shift=(0.0, 0.0, 0.0)):
    ps = pose(phi_deg)
    if side == "in":
        b = _yoke_basis(ps["p1"], U1, J1)
    else:
        b = _yoke_basis(ps["p2"], U2, J2)
    return place(yoke_local(side), *b).translate(shift)


def knob_skewer(phi_deg, shift=(0.0, 0.0, 0.0)):
    ps = pose(phi_deg)
    z0 = CRK_U1 - PAD_H + KNOB_FLOOR + 0.05
    m = cyl_z(KNOB_R, 0, z0, z0 + KNOB_LEN, K.SKEWER_D / 2, 32)
    return place(m, *_yoke_basis(ps["p1"], U1, J1)).translate(shift)


def _cross_basis(P, q, J):
    return P, q, np.cross(P, q), J


def _wobble(m, wob):
    """자체 좌표에서 (첫째 축 비킴, 셋째 축 비킴, 첫째 축 둘레 기울기, 셋째 축 둘레 기울기(라디안)) — 핀 놀음 검사용"""
    if wob is None:
        return m
    d0, d2, a0, a2 = wob
    c0, s0, c2, s2 = math.cos(a0), math.sin(a0), math.cos(a2), math.sin(a2)
    Rm = np.array([[1, 0, 0], [0, c0, -s0], [0, s0, c0]]) @ np.array([[c2, -s2, 0], [s2, c2, 0], [0, 0, 1]])
    return m.transform([[*Rm[0], d0], [*Rm[1], 0.0], [*Rm[2], d2]])


def cross_asm(side, phi_deg, shift=(0.0, 0.0, 0.0), wob=None):
    ps = pose(phi_deg)
    P, J = (ps["p1"], J1) if side == "in" else (ps["p2"], J2)
    return place(_wobble(cross_local(), wob), *_cross_basis(P, ps["q"], J)).translate(shift)


def ppin_asm(side, phi_deg, slide=0.0):
    """요크 쪽 꼬치 핀(45 mm): 요크 눈 바깥 면 ~ 바깥 면. slide = 핀 방향으로 덜 들어간 양"""
    ps = pose(phi_deg)
    P, J = (ps["p1"], J1) if side == "in" else (ps["p2"], J2)
    m = ext(circ(K.SKEWER_D / 2, n=32), "x", -PIN_P_LEN / 2 + slide, PIN_P_LEN / 2 + slide)
    return place(m, *_cross_basis(P, ps["q"], J))


def stub_asm(side, sgn, phi_deg, shift=(0.0, 0.0, 0.0), slide=0.0):
    """틀 쪽 꼬치 핀(15 mm): 십자 막힌 구멍 바닥 ~ 틀 귀 바깥 끝"""
    ps = pose(phi_deg)
    P, J = (ps["p1"], J1) if side == "in" else (ps["p2"], J2)
    lo = STUB_IN + 0.05 + slide
    a, b = (lo, lo + STUB_LEN) if sgn > 0 else (-lo - STUB_LEN, -lo)
    m = ext(circ(K.SKEWER_D / 2, n=32), "y", a, b)
    return place(m, *_cross_basis(P, ps["q"], J)).translate(shift)


def frame_asm(phi_deg, shift=(0.0, 0.0, 0.0), wob=None):
    """wob 는 (틀 핀 방향 비킴, 두께 방향 비킴, 틀 축 둘레 기울기, 두께 축 둘레 기울기) — 핀 놀음 검사용"""
    q = pose(phi_deg)["q"]
    m = frame_local()
    if wob is not None:
        dq, dn, aX, aN = wob
        m = _wobble(m, (0.0, dn, aX, aN)).translate((0.0, dq, 0.0))
    return place(m, Xv, q, np.cross(Xv, q), FC).translate(shift)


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


def frame_group(phi_deg, shift=(0.0, 0.0, 0.0)):
    """손에서 미리 조립하는 틀 묶음: 틀 + 십자 2 + 틀 쪽 꼬치 4"""
    d = dict(frame=frame_asm(phi_deg, shift), crossIn=cross_asm("in", phi_deg, shift), crossOut=cross_asm("out", phi_deg, shift))
    for side in ("in", "out"):
        for sg in (1, -1):
            d[f"stub{side}{'+' if sg > 0 else '-'}"] = stub_asm(side, sg, phi_deg, shift)
    return d


def movers(phi_deg):
    d = dict(bodyIn=body_asm("in", phi_deg), bodyOut=body_asm("out", phi_deg), knob=knob_skewer(phi_deg),
             pinIn=ppin_asm("in", phi_deg), pinOut=ppin_asm("out", phi_deg))
    d.update(frame_group(phi_deg))
    return d


ONE_BODY = {("bodyIn", "knob")}     # 손잡이 꼬치는 손잡이에 꼭 끼워 한 몸(겹침 0 이지만 짝 표시)


def _nm(k):
    """검사 글에 쓰는 부품 이름"""
    fixed = dict(board="뒤판", base="바닥판", blkIn="왼쪽 받침", blkOut="오른쪽 받침", cpIn="왼쪽 가로 꼬치", cpOut="오른쪽 가로 꼬치",
                 bodyIn="입력 도는 몸", bodyOut="출력 도는 몸", knob="손잡이 꼬치", frame="8자 틀", crossIn="왼쪽 십자", crossOut="오른쪽 십자",
                 pinIn="왼쪽 요크 쪽 핀", pinOut="오른쪽 요크 쪽 핀")
    if k in fixed:
        return fixed[k]
    if k.startswith("stub"):
        return "틀 쪽 핀"
    if k.startswith("sk"):
        return f"{k[2:]} 꼬치"
    return k


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="050-input.stl", label="입력 도는 몸(요크 + 굴대 + 손잡이, 한 몸)", count=1, make=lambda: yoke_print("in"),
         pose="손잡이 바깥 면을 바닥에 놓고 굴대가 위로 서게, 맨 위에 요크 두 가지가 오게 뽑아요. 요크 두 가지를 잇는 판(가로대) 아래는 45° 비탈, 요크 눈 구멍은 위가 좁아지는 모양이라 서포트 없이 뽑혀요"),
    dict(file="050-output.stl", label="출력 도는 몸(요크 + 굴대 + 바늘, 한 몸)", count=1, make=lambda: yoke_print("out"),
         pose="바늘 바깥 면을 바닥에 놓고 입력 도는 몸과 같은 자세로 뽑아요. 서포트 없음"),
    dict(file="050-frame.stl", label="8자 틀(가운데 틀, 고리 두 개, 허리에 표시 홈)", count=1, make=frame_print,
         pose="넓은 면을 바닥에 눕혀 뽑아요. 귀의 핀 구멍은 위가 좁아지는 모양이라 서포트 없음"),
    dict(file="050-cross.stl", label="십자(납작한 더하기 모양, 긴 팔에 뚫린 구멍 + 짧은 팔 끝 막힌 구멍 둘)", count=2, make=cross_print,
         pose="납작하게 눕혀 뽑아요. 팔의 아래 모서리는 45° 로 깎였고 구멍은 위가 좁아지는 모양이라 서포트 없음"),
    dict(file="050-bearing.stl", label="축 받침(앞이 트인 홈, 왼쪽·오른쪽 같은 것)", count=2, make=block_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 홈이 위로 트이게 뽑아요. 가로 꼬치 구멍은 위가 좁아지는 모양이라 서포트 없음"),
]
SKEWERS = [
    dict(len=SK_FIX, count=4, use="축 받침 고정(뒤판 뒤에서 받침 속까지)", at=list(BLK_HOLES_IN + BLK_HOLES_OUT)),
    dict(len=CROSSPIN_LEN, count=2, use="받침 홈 앞을 막는 가로 꼬치(굴대가 앞으로 빠지지 않게)", at=[]),
    dict(len=PIN_P_LEN, count=2, use="요크 쪽 십자 핀(앞 요크 눈, 십자, 뒤 요크 눈을 차례로 꿰어요)", at=[]),
    dict(len=STUB_LEN, count=4, use="틀 쪽 십자 핀(틀 귀 바깥에서 십자 막힌 구멍까지)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
SHORT = {"050-input.stl": "입력 도는 몸", "050-output.stl": "출력 도는 몸", "050-frame.stl": "8자 틀", "050-cross.stl": "십자", "050-bearing.stl": "축 받침"}
BUY = []

_HIN = "·".join(BLK_HOLES_IN)
_HOUT = "·".join(BLK_HOLES_OUT)

GUIDE = dict(
    principle="유니버설 조인트는 꺾여 있는 두 축을 이어 돌림을 전하는 이음이에요. 축 끝의 두 갈래(요크라고 해요)가 십자(가로세로로 팔이 네 개 나온 납작한 더하기 모양 부품)를 잡고, "
              "십자의 다른 두 팔은 가운데 틀(고리 두 개가 이어진 8자 모양)을 잡아요. 이렇게 이음이 두 곳(왼쪽 고리·오른쪽 고리)이라 이중 유니버설 조인트라고 해요. "
              "이음 하나만 거치면 꺾인 각 때문에 빠르기가 한 바퀴에 두 번 빨라졌다 느려져요. 가운데 틀이 바로 그렇게 돌아요(입력보다 0.7배에서 1.4배 빠르기로). "
              "그런데 두 번째 이음이 같은 만큼 거꾸로 바꿔 주어서, 출력축은 입력축과 늘 꼭 같은 빠르기로 돌아요. "
              "이렇게 되려면 두 축이 꺾인 각이 같아야 해요(여기서는 둘 다 45°). 손잡이를 한 바퀴 돌리는 동안 어느 순간을 보아도 바늘은 손잡이와 같은 각만큼 돌아 있어요.",
    steps=[
        f"꼬치를 잘라요. {SK_FIX} mm 4개, {CROSSPIN_LEN} mm 2개, {PIN_P_LEN} mm 2개, {STUB_LEN} mm 4개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"축 받침의 넓은 면을 뒤판 앞면에 대고, 왼쪽 받침은 {_HIN}, 오른쪽 받침은 {_HOUT} 구멍에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 네 구멍으로 밀어 받침 속까지 끝까지 넣어요. 두 받침의 홈이 비스듬히 'ㅅ' 꼴을 이뤄요.",
        f"입력 도는 몸(손잡이가 달린 것)을 손잡이가 앞을 보게 들고, 굴대(요크와 한 몸인 짧은 축)를 왼쪽 받침 홈에 앞에서 끝까지 넣어요. 손잡이 뿌리의 둥근 통이 받침 바깥 면에 닿아요. "
        f"{CROSSPIN_LEN} mm 꼬치를 받침 옆 가로 구멍에 밀어 넣어 홈 앞을 막고, {KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 꽂아요.",
        f"출력 도는 몸(바늘이 달린 것)도 바늘이 앞을 보게 오른쪽 받침 홈에 넣고 {CROSSPIN_LEN} mm 꼬치로 막아요.",
        f"틀을 손에 들고, 고리(틀의 둥근 구멍 둘레)마다 십자를 넣어요. 십자의 긴 팔을 고리 구멍에 꿰어 짧은 팔이 고리 안에 오게 하고, 짧은 팔 끝 구멍을 틀 귀(고리 옆으로 튀어나온, 핀 구멍이 난 부분)의 구멍에 맞춰요. "
        f"{STUB_LEN} mm 꼬치를 귀 바깥에서 밀어 십자 구멍 바닥에 닿을 때까지 넣어요(꼬치 끝이 귀 끝과 같아져요). 십자가 틀 안에서 앞뒤로 끄덕여요.",
        f"손잡이와 바늘이 앞을 보게 해서 두 요크의 갈래(가지)를 앞뒤로 세워요. 틀을 뒤판과 나란하게 들고 위에서 두 요크의 앞뒤 가지 사이로 내려 넣어요. "
        f"십자의 가로 구멍을 요크 눈에 맞추고 {PIN_P_LEN} mm 꼬치를 앞에서 밀어 앞 요크 눈, 십자, 뒤 요크 눈을 차례로 꿰어요(양쪽 두 곳).",
        "손잡이를 천천히 돌려요. 바늘이 손잡이와 거울처럼 꼭 같은 각만큼 돌아요. 가운데 틀은 조금 앞서다 뒤처지다 하면서 돌아요. 틀 허리의 오목한 표시 홈을 눈으로 따라가면 잘 보여요.",
    ],
    ask=[
        "가운데 틀 허리의 표시 홈(오목하게 판 자리)과 손잡이를 함께 보면서 돌려 봐요. 틀이 손잡이보다 빨라지는 곳은 한 바퀴에 몇 번일까요?",
        "한쪽만 꺾고 다른 쪽을 곧게 펴면(이음 하나만 꺾이면) 바늘의 빠르기는 어떻게 될까요? 자동차 바퀴로 가는 축에 이음을 두 개 쓰는 까닭을 생각해 봐요.",
    ],
    simplify=[
        f"모델과 같이 두 축이 틀 축에서 45°씩 아래 바깥으로 꺾여 'ㅅ' 꼴이고, 십자 사이 거리도 {2 * XJ:g} mm 로 같아요. 손잡이 꼬치가 바닥판에 닿지 않게 기계 전체를 모델보다 {RAISE:g} mm 위로 올렸어요. "
        f"두 축은 뒤판 앞면에서 {ZA:g} mm 앞에서 돌아요. 모델({ZA - FWD:g} mm)보다 {FWD:g} mm 앞으로 내어, 손잡이가 뒤로 갔을 때도 꼬치와 뒤판 사이에 손가락 자리가 있어요.",
        f"모델에는 축받이가 고리 모양이에요. 여기서는 축 받침을 뒤판 구멍 둘({_HIN}, {_HOUT})에 꽂는 판으로 만들고, 굴대(지름 {SHAFT_D:g} mm)가 앞이 트인 홈에서 돌게 했어요(틈 한쪽 0.2 mm). "
        f"받침은 축 방향으로 {BLK_T:g} mm 두꺼워 굴대가 기울지 않아요. 받침 자리는 모델처럼 십자 가운데에서 {T_S:.0f} mm 쯤이에요(모델 47.5).",
        "모델의 십자는 가는 쇠막대 넷이에요. 여기서는 납작한 十 자를 뽑고 꼬치를 핀으로 썼어요. 요크 쪽은 긴 꼬치 하나가 앞 요크 눈, 십자 긴 팔, 뒤 요크 눈을 차례로 꿰고(요크에 꼭 끼고 십자가 그 둘레를 돌아요), "
        "틀 쪽은 짧은 꼬치 둘이 틀 귀에서 십자 짧은 팔 끝 구멍에 들어가요. 두 핀이 십자 가운데에서 직각으로 만나는 것은 모델과 같아요. "
        "십자 긴 팔 끝이 요크 가지 안쪽 면에 거의 닿아서 십자가 핀을 따라 미끄러지지 않아요.",
        f"출력으로 튼튼하게 만들려고 틀을 모델(3.5 mm)보다 두껍게 {FR_T:g} mm 로, 고리 바깥 반지름은 {FR_RO:g} mm(모델 18), 구멍 반지름은 {FR_RH:g} mm(모델 12.5)로 하고, 핀 구멍 자리에 귀를 달았어요. "
        f"요크 가지는 모델(축에서 17 mm)보다 조금 벌려 안쪽 면이 {ARM_IN:g} mm 예요. 틀이 가장 기울어도 가지에 닿지 않아요.",
        "모델에는 손잡이가 없어서 입력축 끝에 손잡이를, 출력축 끝에 빠르기를 볼 바늘을, 틀 허리에 표시 홈을 달았어요.",
    ],
    note="모든 부품을 서포트(공중에 뜬 곳을 받치는 임시 기둥) 없이 뽑아요. 꼬치 구멍이 많으니 벽(바깥 둘레를 두르는 줄 수) 3겹, 채움(속을 채우는 비율) 20% 이상을 권해요. "
         "꼬치가 너무 빡빡하면 꼬치 끝을 사포로 살짝 문질러 가늘게 해요. 구멍은 건드리지 않아요. 십자는 꼬치 핀 둘레를 잘 돌아야 부드럽게 돌아요.",
)


# ═════════════════ 검사 ═════════════════
def _bbox_hit(a, b, pad=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - pad <= B[i + 3] and B[i] - pad <= A[i + 3] for i in range(3))


def _verts(m):
    me = m.to_mesh()
    return np.asarray(me.vert_properties)[:, :3].astype(np.float64)


def _measured_angles(phi):
    """부품 입체에서 잰 각(도): 손잡이 판·바늘 판이 가리키는 각, 틀 판의 기운 각"""
    out = []
    for side, U, EB, J in (("in", U1, EB1, J1), ("out", U2, EB2, J2)):
        cut = place(bx(-60, 60, -60, 60, CRK_U1 - CRK_ARM_T + 0.01, CRK_U1 + 1), EB, np.cross(U, EB), U, J)   # 받침 축에 붙은 판(자세와 무관)
        tm = K.to_mesh(body_asm(side, phi) ^ cut)
        c = np.asarray(tm.center_mass) - J
        c = c - (c @ U) * U
        out.append(math.degrees(math.atan2(c @ EB, c @ Zv)))
    v = _verts(frame_asm(phi)) - FC
    yz = v[:, 1:3]
    w, vec = np.linalg.eigh(np.cov(yz.T))
    qv = vec[:, int(np.argmax(w))]
    out.append(math.degrees(math.atan2(-qv[1], -qv[0])))
    return out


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
        pts = MultiPoint([tuple(p) for p in comp.vertices[:, :2]])
        r = pts.minimum_rotated_rectangle
        if r.geom_type != "Polygon":
            widths.append(0.0)
            continue
        xs = list(r.exterior.coords)
        e1 = math.dist(xs[0], xs[1])
        e2 = math.dist(xs[1], xs[2])
        widths.append(min(e1, e2))
    return area, max(widths)


def _overlap_all(poses):
    S = statics()
    worst, where = 0.0, ""
    for ph in poses:
        mv = movers(ph)
        names = list(mv)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if (a, b) in ONE_BODY or not _bbox_hit(mv[a], mv[b]):
                    continue
                v = vol(mv[a] ^ mv[b])
                if v > worst:
                    worst, where = v, f"{_nm(a)} 및 {_nm(b)} {ph:g}°"
            for nm, s in S.items():
                if not _bbox_hit(mv[a], s):
                    continue
                v = vol(mv[a] ^ s)
                if v > worst:
                    worst, where = v, f"{_nm(a)} 및 {_nm(nm)} {ph:g}°"
    return worst, where


def check():
    rows = []
    S = statics()
    # 1. 축 자리: 받침을 잘라 잰 홈, 고정 구멍 이름
    sec = K.D.man_slice(block_local(), 0.0)                       # (가로, 앞뒤)
    r_back = Point(0.0, ZA).distance(sec)
    open_front = not sec.intersects(Point(0.0, BLK_ZF - 0.3).buffer(BORE_D / 2 - 0.05))
    eb_out = [float((np.array([*K.hole(h), 0.0]) - S2) @ EB2) for h in BLK_HOLES_OUT]
    same_blk = all(abs(a - b) < 1e-6 for a, b in zip(EB_FIX, eb_out))
    on_grid = all(K.name_of(*K.hole(h)) == h for h in BLK_HOLES_IN + BLK_HOLES_OUT)
    t_out = float((S2 - J2) @ U2)
    rows.append(K.row("축 자리: 두 받침이 뒤판 구멍 위, 굴대가 홈 반원 가운데(받침을 잘라 재어 봄)",
                      on_grid and same_blk and abs(r_back - BORE_D / 2) < 0.05 and open_front and abs(t_out - T_S) < 1e-6,
                      f"왼쪽 받침 {_HIN}, 오른쪽 받침 {_HOUT}(두 받침이 같은 모양 — 고정 구멍이 홈에서 {EB_FIX[0]:.1f}·{-EB_FIX[1]:.1f} mm). "
                      f"받침을 잘라 재면 홈 반원 반지름 {r_back:.2f}(굴대 반지름 {SHAFT_D / 2:g}), 홈 앞은 {'트여 있어 굴대를 앞에서 넣어요' if open_front else '막혀 있어요'}. "
                      f"받침 가운데가 십자 가운데에서 축을 따라 왼쪽 {T_S:.1f}, 오른쪽 {t_out:.1f} mm"))
    # 2. 꺾인 각
    a_in = math.degrees(math.acos(abs(float(U1 @ Xv))))
    a_out = math.degrees(math.acos(abs(float(U2 @ Xv))))
    a_tot = math.degrees(math.acos(float(U1 @ U2)))
    rows.append(K.row("꺾인 각: 두 축이 틀 축에서 각각 45°, 두 축 사이 90°('ㅅ' 꼴), 세 축이 한 면 위", abs(a_in - BETA) < 1e-6 and abs(a_out - BETA) < 1e-6 and abs(a_tot - 90) < 1e-6
                      and abs(U1[2]) < 1e-12 and abs(U2[2]) < 1e-12,
                      f"입력축 {a_in:.1f}°, 출력축 {a_out:.1f}°, 두 축 사이 {a_tot:.1f}°. 세 축 모두 뒤판 앞 {ZA:g} mm 의 같은 면에 있고, 십자 가운데는 틀 축 위 좌우 {XJ:g} mm"))
    # 3. 빠르기(식과 자세)
    phis = np.arange(0.0, 360.0, 0.25)
    P = [pose(float(p)) for p in phis]
    chi = np.unwrap([p["chi"] for p in P])
    phi2 = np.unwrap([p["phi2"] for p in P])
    f = np.radians(phis)
    chi_f = np.unwrap(np.arctan2(CB * np.sin(f), np.cos(f)))
    err_f = float(np.degrees(np.max(np.abs(chi - chi_f))))
    rate = np.gradient(chi) / np.gradient(f)
    rmin, rmax = float(rate.min()), float(rate.max())
    lead = float(np.degrees(np.max(np.abs(chi - f))))
    dout = float(np.degrees(np.max(np.abs(phi2 - f))))
    n_fast = int(np.sum((rate > np.roll(rate, 1)) & (rate >= np.roll(rate, -1)) & (rate > 1.2)))
    f_star = math.atan(1 / math.sqrt(CB))                     # 틀이 가장 앞서는(뒤서는) 입력 각
    lead_ex = math.degrees(f_star - math.atan(CB * math.tan(f_star)))
    rows.append(K.row("빠르기: 틀은 입력의 0.707~1.414 배(한 바퀴에 두 번 빨라짐), 출력은 입력과 같음 — 식과 핀 방향 자세가 같음",
                      abs(rmin - CB) < 2e-3 and abs(rmax - 1 / CB) < 2e-3 and n_fast == 2 and err_f < 1e-6 and abs(lead - lead_ex) < 0.02 and dout < 1e-6,
                      f"핀 방향(입력 요크 핀에 직각이고 틀 축에 직각인 틀 핀)으로 구한 틀 각과 책에 나오는 유니버설 조인트 식으로 구한 틀 각의 차이 최대 {err_f:.6f}°. "
                      f"틀 빠르기는 입력의 {rmin:.3f}~{rmax:.3f} 배(꺾인 각 45° 로 정해지는 수 {CB:.3f} 과 그 거꾸로인 수 {1 / CB:.3f}), 빨라지는 곳 한 바퀴에 {n_fast}번, 가장 앞서고 뒤서는 각 {lead:.2f}°(식 {lead_ex:.2f}°, 손잡이 {math.degrees(f_star):.1f}° 쯤). "
                      f"출력 각과 입력 각의 차이 최대 {dout:.6f}° 라서 출력은 입력과 같은 빠르기"))
    # 4. 부품 입체에서 잰 각(손잡이 판·바늘 판·틀 판)
    worst_m = [0.0, 0.0, 0.0]
    for ph in range(0, 360, 15):
        ps = pose(float(ph))
        m_in, m_out, m_fr = _measured_angles(float(ph))
        d_in = (m_in - ph + 180) % 360 - 180
        d_out = (m_out - math.degrees(ps["phi2"]) + 180) % 360 - 180
        d_fr = (m_fr - math.degrees(ps["chi"]) + 90) % 180 - 90
        worst_m = [max(worst_m[0], abs(d_in)), max(worst_m[1], abs(d_out)), max(worst_m[2], abs(d_fr))]
        if ph == 45:
            lead45 = (m_fr - m_in + 90) % 180 - 90
    rows.append(K.row("부품 입체로 재어 본 각(24 자세): 손잡이와 바늘이 같은 각, 틀은 식대로", max(worst_m) < 0.05 and abs(lead45 - (math.degrees(math.atan(CB)) - 45)) < 0.1,
                      f"자세마다 손잡이 판·바늘 판의 가운데가 가리키는 각과 틀 판이 기운 각을 입체에서 재면 식과의 차이가 손잡이 {worst_m[0]:.3f}°, 바늘 {worst_m[1]:.3f}°, 틀 {worst_m[2]:.3f}°. "
                      f"손잡이 45° 에서 잰 틀은 손잡이보다 {abs(lead45):.2f}° 뒤처져요(식 {45 - math.degrees(math.atan(CB)):.2f}°)"))
    # 5. 부품 겹침(한 바퀴)
    poses = [float(a) for a in range(0, 360, 10)] + [45.0, 135.0, 225.0, 315.0, 5.0, 87.0]
    worst, where = _overlap_all(poses)
    rows.append(K.row(f"부품 겹침 0 (손잡이 {len(poses)} 자세, 도는 몸·틀·십자·꼬치 핀·받침·꼬치·뒤판·바닥판)", worst < 1e-3, f"가장 큰 겹침 {worst:.4f}(세제곱 mm) {where}".rstrip()))
    # 6. 틈(한 바퀴 18 자세)
    g = dict(arm=9e9, bar=9e9, stop=9e9, cross=9e9, other=9e9, crank=9e9, needle=9e9)
    for ph in range(0, 360, 15):
        mv = movers(float(ph))
        g["arm"] = min(g["arm"], mv["bodyIn"].min_gap(mv["frame"], 10.0), mv["bodyOut"].min_gap(mv["frame"], 10.0))
        g["cross"] = min(g["cross"], mv["crossIn"].min_gap(mv["frame"], 10.0), mv["crossOut"].min_gap(mv["frame"], 10.0))
        for a, b in (("bodyIn", "stubin+"), ("bodyIn", "stubin-"), ("bodyOut", "stubout+"), ("bodyOut", "stubout-")):
            g["bar"] = min(g["bar"], mv[a].min_gap(mv[b], 10.0))
        g["stop"] = min(g["stop"], mv["bodyIn"].min_gap(mv["crossIn"], 10.0), mv["bodyOut"].min_gap(mv["crossOut"], 10.0))
        g["other"] = min(g["other"], mv["bodyIn"].min_gap(mv["bodyOut"], 10.0), mv["bodyIn"].min_gap(mv["crossOut"], 10.0),
                         mv["bodyOut"].min_gap(mv["crossIn"], 10.0))
        rest = [S["board"], S["base"], S["blkIn"], S["cpIn"]] + [S["sk" + h] for h in BLK_HOLES_IN]
        g["crank"] = min([g["crank"]] + [mv["knob"].min_gap(s, 10.0) for s in rest])
        g["needle"] = min([g["needle"]] + [mv["bodyOut"].min_gap(s, 10.0) for s in (S["board"], S["base"])])
    blk_gap = min(body_asm("in", 0.0).min_gap(S["blkIn"], 2.0), body_asm("out", 0.0).min_gap(S["blkOut"], 2.0))
    rows.append(K.row("움직이는 부품 사이 틈(24 자세)", g["arm"] >= 1.5 and g["cross"] >= 0.8 and g["bar"] >= 1.0 and abs(g["stop"] - CR_GAP) < 0.03 and g["other"] >= 2.0
                      and g["crank"] >= 2.0 and g["needle"] >= 2.0 and abs(blk_gap - GAP) < 0.03,
                      f"요크와 틀 {g['arm']:.2f} mm, 십자와 틀 {g['cross']:.2f}, 요크와 틀 쪽 핀 {g['bar']:.2f}, 십자 긴 팔 끝과 요크 가지 안쪽 면 {g['stop']:.2f}(십자가 핀을 따라 미끄러지지 않게 막는 곳), "
                      f"왼쪽 조인트와 오른쪽 조인트 {g['other']:.2f}, 손잡이 꼬치와 받침·뒤판·바닥판 {g['crank']:.2f}, 바늘과 뒤판·바닥판 {g['needle']:.2f}, 손잡이·바늘 뿌리 통과 받침 바깥 면 {blk_gap:.2f}"))
    # 6a. 꼬치 핀 놀음을 넣은 틈: 십자는 꼬치 핀 둘레에서 (도는 구멍 − 꼬치)/2 + (꼭 끼는 구멍 − 꼬치)/2 만큼 비켜나고, 그만큼 기울 수 있음
    play = (K.TURN_D - K.SKEWER_D) / 2 + (K.FIT_D - K.SKEWER_D) / 2
    tilt = play / (CR_HL - 0.5 * (CR_HL - STUB_IN))          # 막힌 구멍 가운데 깊이에서 놀음만큼 비켜나는 기울기(라디안)
    near = sorted((min(cross_asm(sd, float(ph)).min_gap(frame_asm(float(ph)), 5.0) for sd in ("in", "out")), ph) for ph in range(0, 360, 5))[:2]
    wc = 9e9
    for _, ph in near:
        fr = frame_asm(float(ph))
        for sd in ("in", "out"):
            for dP, dW, aP, aW in itertools.product((-play, 0, play), (-play, 0, play), (-tilt, 0, tilt), (-tilt, 0, tilt)):
                wc = min(wc, cross_asm(sd, float(ph), wob=(dP, dW, aP, aW)).min_gap(fr, 5.0))
    near2 = sorted((min(body_asm(sd, float(ph)).min_gap(frame_asm(float(ph)), 5.0) for sd in ("in", "out")), ph) for ph in range(0, 360, 5))[:2]
    wy = 9e9
    for _, ph in near2:
        bi, bo = body_asm("in", float(ph)), body_asm("out", float(ph))
        for dq, dn, aX, aN in itertools.product((-2 * play, 0, 2 * play), (-2 * play, 0, 2 * play), (-2 * tilt, 0, 2 * tilt), (-2 * tilt, 0, 2 * tilt)):
            fr = frame_asm(float(ph), wob=(dq, dn, aX, aN))
            wy = min(wy, bi.min_gap(fr, 5.0), bo.min_gap(fr, 5.0))
    rows.append(K.row("꼬치 핀이 헐거워도 안 닿음(십자와 틀, 요크와 틀)", wc >= 0.4 and wy >= 0.8,
                      f"십자는 꼬치 핀 둘레에서 {play:.3f} mm 비켜나고 {math.degrees(tilt):.1f}° 기울 수 있어요. 가장 가까운 자세 두 곳에서 이 놀음을 모두 섞어 81 가지로 흔들어 보면 "
                      f"십자와 틀 사이가 가장 좁을 때 {wc:.2f} mm(놀음 없을 때 {near[0][0]:.2f}). 틀이 그 두 배({2 * play:.2f} mm, {math.degrees(2 * tilt):.1f}°)로 흔들려도 요크와 틀 사이 {wy:.2f} mm(놀음 없을 때 {near2[0][0]:.2f})"))
    # 6b. 굴대가 받침에서 빠지지 않음: 도는 몸을 축 방향으로 밀어 받침에 처음 닿는 거리를 잰다
    def _slide(side, sgn):
        U, blk = (U1, S["blkIn"]) if side == "in" else (U2, S["blkOut"])
        for k in range(1, 81):
            d = 0.025 * k
            if vol(body_asm(side, 0.0, tuple(sgn * d * U)) ^ blk) > 1e-4:
                return d
        return 9e9
    s_in = max(_slide("in", -1), _slide("out", -1))
    s_out = max(_slide("in", 1), _slide("out", 1))
    grow = float(np.linalg.norm((J1 + U1) - J2)) - 2 * XJ
    rows.append(K.row("굴대가 받침에서 앞뒤로 빠지지 않음(도는 몸을 축 방향으로 밀어 봄)", s_in <= 0.5 and s_out <= 1.0,
                      f"십자 쪽으로 밀면 {s_in:.2f} mm 에서 손잡이·바늘 뿌리 통이 받침 바깥 면에 걸리고, 바깥쪽으로 당기면 {s_out:.2f} mm 에서 45° 비탈이 받침 안쪽 면에 걸려요. "
                      f"게다가 한쪽 축이 1 mm 바깥으로 나가려면 두 십자 사이가 {grow:.2f} mm 벌어져야 해서 한 몸인 틀도 막아요"))
    # 7. 조립 순서
    pw, pwhere = 0.0, ""
    S0 = statics(False)
    fixed = dict(S0)
    for side, nm in (("in", "bodyIn"), ("out", "bodyOut")):
        for dz in (0.3, 1.0, 2.0, 4.0, 7.0, 10.0, 15.0, 22.0, 30.0, 40.0):
            mt = body_asm(side, 0.0, (0.0, 0.0, dz))
            for b, mb in fixed.items():
                if _bbox_hit(mt, mb) and vol(mt ^ mb) > pw:
                    pw, pwhere = vol(mt ^ mb), f"{_nm(nm)} 및 {_nm(b)} {dz:g} mm 앞"
        fixed[nm] = body_asm(side, 0.0)
    fixed.update(cpIn=crosspin("in"), cpOut=crosspin("out"), knob=knob_skewer(0.0))
    for dy in (0.3, 1.0, 2.0, 3.5, 5.0, 7.0, 10.0, 14.0, 19.0, 25.0, 33.0, 45.0, 60.0):
        for a, ma in frame_group(0.0, (0.0, dy, 0.0)).items():
            for b, mb in fixed.items():
                if _bbox_hit(ma, mb) and vol(ma ^ mb) > pw:
                    pw, pwhere = vol(ma ^ mb), f"{_nm(a)} 및 {_nm(b)} {dy:g} mm 위"
    fixed.update(frame_group(0.0))
    for side in ("in", "out"):
        for sl in (2.0, 6.0, 12.0, 20.0, 30.0):
            mp = ppin_asm(side, 0.0, sl)
            for b, mb in fixed.items():
                if _bbox_hit(mp, mb) and vol(mp ^ mb) > pw:
                    pw, pwhere = vol(mp ^ mb), f"{_nm('pin' + side.capitalize())} 및 {_nm(b)} {sl:g} mm 덜 들어감"
    rows.append(K.row("조립 순서: 도는 몸을 앞에서 홈에 넣고, 틀 묶음을 위에서 요크 가지 사이로 내리고, 45 mm 핀을 앞에서 밀어 넣음", pw < 1e-3,
                      f"도는 몸 둘(40 mm 앞부터 10 자리), 틀 묶음(60 mm 위부터 13 자리), 요크 쪽 핀 둘(30 mm 덜 들어간 곳부터 5 자리)에서 가장 큰 겹침 {pw:.4f}(세제곱 mm) {pwhere}".rstrip()
                      + ". 손잡이·바늘이 앞을 보면 요크 가지가 앞뒤로 서서 틀이 그 사이로 들어가요"))
    # 8. 손잡이(손잡이 꼬치 입체를 36 자세로 돌려 잼)
    kb = [knob_skewer(float(ph)).bounding_box() for ph in range(0, 360, 10)]
    tip_z = max(bb[5] for bb in kb)                 # 꼬치가 가장 앞으로 나온 곳
    back_z = min(bb[2] for bb in kb)                # 꼬치가 가장 뒤로 간 곳(뒤판 앞면과의 거리 = 손가락 자리)
    knob_low = min(bb[1] for bb in kb)
    crank_back = ZA - KNOB_R - PAD_R
    rows.append(K.row("손잡이(축에서 18 mm 이상, 입력축 맨 끝이라 아무것도 안 닿음, 꼬치 끝 60 mm 이내, 뒤판·바닥판과 손가락 자리 12 mm 이상)",
                      KNOB_R >= 18.0 and tip_z <= 60.0 and back_z >= 12.0 and knob_low - K.BASE_TOP >= 12.0 and crank_back > 0 and g["crank"] >= 2.0,
                      f"손잡이 꼬치 구멍이 축에서 {KNOB_R:g} mm. 손잡이는 받침 바깥(입력축 끝)에서 돌아 다른 부품이 없어요. 앞으로 가장 나왔을 때 꼬치 끝이 뒤판 앞면에서 {tip_z:.1f} mm, "
                      f"뒤로 가장 갔을 때 꼬치와 뒤판 사이 {back_z:.1f} mm(손잡이 판 끝은 {crank_back:g} mm), 꼬치가 가장 낮을 때 바닥판 윗면과 {knob_low - K.BASE_TOP:.1f} mm — 꼬치를 쥔 손가락이 끼지 않아요"))
    # 9. 꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    p_ok = abs(PIN_P_LEN - 2 * ARM_OUT - 2.0) < 1e-9 and abs(STUB_LEN - (EAR_R - STUB_IN - 0.05)) < 1e-6 and abs(CROSSPIN_LEN - (BLK_X1 - BLK_X0)) < 1e-9
    rows.append(K.row("꼬치 길이(5 mm 단위)·끝이 부품 면과 같음·외팔", lens_ok and p_ok and SK_FIX - K.BOARD_T == FIX_DEPTH and FIX_DEPTH + 0.5 <= PIN_Z - K.FIT_D / 2 - 2.0
                      and KNOB_LEN - (PAD_H - KNOB_FLOOR) <= 40,
                      f"받침 고정 {SK_FIX} mm: 받침 속 {FIX_DEPTH:g} mm 까지(가로 꼬치 구멍과 {PIN_Z - K.FIT_D / 2 - FIX_DEPTH - 0.5:.1f} mm 떨어짐) — 매달린 곳 없음. "
                      f"요크 쪽 핀 {PIN_P_LEN} mm = 두 가지 바깥 면 사이 {2 * ARM_OUT:g} mm 에 양쪽으로 1 mm 씩 더 나옴, 틀 쪽 핀 {STUB_LEN} mm = 십자 구멍 바닥에서 귀 끝까지, 가로 꼬치 {CROSSPIN_LEN} mm = 받침 폭. "
                      f"손잡이 꼬치 {KNOB_LEN} mm(구멍 속 {PAD_H - KNOB_FLOOR:g}, 밖으로 {KNOB_LEN - PAD_H + KNOB_FLOOR:g})"))
    # 10. 앞뒤 쌓기(축 방향)
    cone_end = LC + CONE0 - SHAFT_D / 2
    stack_ok = abs(CRK_U0 - GAP - (T_S + BLK_T / 2)) < 1e-9 and CRK_U1 - PAD_H - (T_S + BLK_T / 2) >= 2.0 and cone_end <= T_S - BLK_T / 2 - 0.2
    rows.append(K.row("축 방향 쌓기(십자 가운데에서)", stack_ok,
                      f"요크 눈 0, 요크 두 가지를 잇는 판 안쪽 면 {LC:g}, 45° 비탈이 굴대로 줄어드는 곳 {cone_end:.1f}, 받침 {T_S - BLK_T / 2:.1f}~{T_S + BLK_T / 2:.1f}, "
                      f"손잡이 뿌리 통 {CRK_U0:.1f}~{CRK_U1:.1f}(손잡이 끝 꼬치 기둥 뒷면 {CRK_U1 - PAD_H:.1f} — 받침과 {CRK_U1 - PAD_H - T_S - BLK_T / 2:.1f} mm)"))
    # 11. 살 두께
    walls = {"십자 팔 구멍 둘레": min(CR_H, CR_CH / math.sqrt(2)) - K.TURN_D / 2, "십자 막힌 구멍 바닥과 가로 구멍 사이": STUB_IN - K.TURN_D / 2,
             "틀 귀 핀 구멍 옆": EAR_W / 2 - K.FIT_D / 2, "틀 핀 구멍 위아래": FR_T / 2 - K.FIT_D / 2, "틀 고리 띠": FR_RO - FR_RH,
             "틀 허리(표시 홈)": 2 * FR_WAIST - NOTCH,
             "요크 눈 둘레": ARM_W / 2 - K.FIT_D / 2, "요크 가지 두께": ARM_OUT - ARM_IN,
             "손잡이 끝 꼬치 기둥": PAD_R - K.FIT_D / 2, "손잡이 구멍 바닥": KNOB_FLOOR, "바늘 끝 폭": 2.4,
             "받침 홈과 고정 구멍 사이": min(abs(e) for e in EB_FIX) - K.FIT_D / 2 - BORE_D / 2,
             "받침 고정 구멍과 옆 끝 사이": min(BLK_X1 - max(EB_FIX), min(EB_FIX) - BLK_X0) - K.FIT_D / 2,
             "받침 가로 꼬치 구멍 위": BLK_ZF - PIN_Z - K.FIT_D / 2, "받침 고정 구멍과 앞뒤 면 사이": BLK_T / 2 - K.FIT_D / 2}
    for nm, m, z in (("틀 단면", frame_local(), 0.0), ("받침 단면", block_local(), 0.0)):
        mw = K.min_wall(K.D.man_slice(m, z))
        if mw is not None:
            walls[nm] = mw
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9, f"가장 얇은 곳 {wmin:.2f} mm({wname})"))
    # 12. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        area, wmax = _down_faces(p["make"]())
        ok_ov &= wmax <= 6.0
        rep.append(f"{SHORT[p['file']]} {area:.0f}(가장 넓은 폭 {wmax:.1f})")
    rows.append(K.row("서포트(공중에 뜬 곳 받침) 없음: 아래를 보는 가파른 면은 폭 6 mm 이하 구멍 천장(다리)뿐", ok_ov,
                      "뽑는 자세에서 수평에서 45° 보다 눕어 아래를 보는 면의 넓이(제곱 mm): " + ", ".join(rep) + ". 요크 두 가지를 잇는 판 아래는 45° 비탈, 가로 구멍은 위가 좁아지는 모양"))
    # 13. 구멍·굴대
    rows.append(K.row("구멍 크기·굴대 여유", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs((BORE_D - SHAFT_D) / 2 - 0.2) < 1e-9,
                      f"십자 구멍 Ø{K.TURN_D}(십자가 꼬치 핀 둘레를 돎), 요크 눈·틀 귀·받침·손잡이 구멍 Ø{K.FIT_D}(꼬치가 꼭 끼어 멈춤, 꼬치 Ø{K.SKEWER_D}). 굴대 Ø{SHAFT_D:g}, 받침 홈 폭 {BORE_D:g}(한쪽 0.2)"))
    # 14. 무대 안
    lows, xs = [], []
    for ph in range(0, 360, 30):
        mv = movers(float(ph))
        for m in mv.values():
            bb = m.bounding_box()
            lows.append(bb[1])
            xs += [bb[0], bb[3]]
    bl = [S["blkIn"].bounding_box(), S["blkOut"].bounding_box()]
    rows.append(K.row("무대 안(바닥판 위, 뒤판 가로 안)", min(lows + [b[1] for b in bl]) > K.BASE_TOP + 5 and min(xs) > K.BOARD_X[0] and max(xs) < K.BOARD_X[1],
                      f"가장 낮은 곳 {min(lows + [b[1] for b in bl]):.1f} mm(바닥판 윗면 {K.BASE_TOP:g}), 뒤판 가운데에서 왼쪽으로 {-min(xs):.1f} mm, 오른쪽으로 {max(xs):.1f} mm 까지(뒤판은 양쪽 {K.BOARD_X[1]:g} mm)"))
    return rows


# ═════════════════ 그림 ═════════════════
TH0 = 0.0                        # 그림 자세: 손잡이·바늘이 앞을 봄(조립 자세)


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
ORDER_FRONT = SKN + ["blkIn", "blkOut", "cpIn", "cpOut", "bodyIn", "bodyOut", "knob", "frame",
               "crossIn", "crossOut", "stubin+", "stubin-", "stubout+", "stubout-", "pinIn", "pinOut"]
SKW = set(SKN) | {"cpIn", "cpOut", "knob", "stubin+", "stubin-", "stubout+", "stubout-", "pinIn", "pinOut"}


def _draw_set(f, d, order, op=1.0, skip=()):
    for k in order:
        if k in skip or k not in d:
            continue
        if k in SKW:
            f.path(d[k], "#d9b47a", "#6b4f2a", 0.8, op)
        elif k == "frame":
            f.printed(d[k], 0.9 * op, "hp2")
        else:
            f.printed(d[k], 0.9 * op)


def draw_assembly():
    fr, tp = _views()
    f = K.Fig(1000, 1010)
    f.text(20, 28, f"{NO:03d} 유니버설 조인트 (1) — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치. 위는 앞에서, 아래는 위에서 내려다본 모습(아래쪽이 앞)이에요. 손잡이와 바늘이 앞을 보는 자세예요.", "s", "start", px=True)
    sc = 3.2
    f.at(500, 545, sc)
    f.text(20, 76, "앞에서 본 모습", "t", "start", px=True)
    f.board(cols=("A", "U"), rows=(1, 13))
    _draw_set(f, fr, [k for k in ORDER_FRONT if k not in ("pinIn", "pinOut")])
    for J in (J1, J2):
        f.path(Point(J[0], J[1]).buffer(K.SKEWER_D / 2, 32), "#c8a165", "#6b4f2a", 1.0)
    for h in BLK_HOLES_IN + BLK_HOLES_OUT:
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-9.0)
    # 축 선
    for J, U in ((J1, U1), (J2, U2)):
        a, b = J - 8 * U, J + (CRK_U1 + 12) * U
        f.line(a[0], a[1], b[0], b[1], "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.line(-XJ - FR_RO - 6, YJ, XJ + FR_RO + 6, YJ, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    L, R = -120.0, 120.0                              # 이름표 글자 자리(뒤판 밖 왼쪽·오른쪽)
    f.label(-XJ - 15, YJ + 4, L, 138, "8자 틀", "end", "s")
    f.label(-XJ, YJ + 14, L, 126, "십자", "end", "s")
    yi = J1 + 12 * U1
    f.label(yi[0], yi[1], L, 106, "입력 요크", "end", "s")
    f.label(S1[0] - 3, S1[1] + 3, L, 82, "축 받침", "end", "s")
    pk = J1 + (CRK_U1 - 2) * U1 + KNOB_R * Zv
    f.label(pk[0], pk[1], L, 40, "손잡이", "end", "s")
    f.label(1.5, YJ + FR_WAIST - 2.0, R, 138, "틀 허리 표시 홈", "start", "s")
    f.label(XJ, YJ, R, 126, "요크 쪽 핀(끝)", "start", "s")
    yo = J2 + 12 * U2
    f.label(yo[0], yo[1], R, 106, "출력 요크", "start", "s")
    f.label(S2[0] + 3, S2[1] + 3, R, 82, "축 받침", "start", "s")
    po = J2 + (CRK_U1 - 2) * U2 + 16 * Zv
    f.label(po[0], po[1], R, 40, "바늘", "start", "s")
    f.text(-62, 3, "입력축(45° 꺾임)", "s", "middle")
    f.text(62, 3, "출력축(45° 꺾임)", "s", "middle")
    # ── 위에서 ──
    f.at(500, 640, sc)
    f.text(20, 606, "위에서 내려다본 모습", "t", "start", px=True)
    f.path(box(-115, 0, 115, K.BOARD_T), "#e8d3b0", "#9a7b4f", 1.2)
    f.text(-108, 1.8, "뒤판", "s", "start")
    order_top = SKN + ["blkIn", "blkOut", "cpIn", "cpOut", "frame", "crossIn", "crossOut",
                 "stubin+", "stubin-", "stubout+", "stubout-", "bodyIn", "bodyOut", "knob", "pinIn", "pinOut"]
    _draw_set(f, tp, order_top)
    f.line(-110, -ZA, 110, -ZA, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.dimension(104, 0, 104, -ZA, f"{ZA:g}", off=(18, 4))
    f.text(-117, -ZA + 1.0, "축 높이(뒤판 앞)", "s", "end")
    f.label(XJ, -ZA - ARM_OUT, R, -66, "요크 쪽 핀(45 mm 꼬치)", "start", "s")
    f.label(-XJ - 3, -ZA - ARM_IN - 1, L, -66, "요크 앞 가지", "end", "s")
    f.label(0, -ZA - FR_T / 2, L, -78, "8자 틀(옆에서 보면 띠)", "end", "s")
    lines = [f"꼬치: {SK_FIX} mm 4개({_HIN}·{_HOUT}, 받침 고정), {CROSSPIN_LEN} mm 2개(받침 홈 막기), {PIN_P_LEN} mm 2개(요크 쪽 핀), {STUB_LEN} mm 4개(틀 쪽 핀), {KNOB_LEN} mm 1개(손잡이).",
             "손잡이를 돌리면 바늘이 거울처럼 꼭 같은 각만큼 돌아요. 가운데 틀만 한 바퀴에 두 번 빨라졌다 느려져요(입력의 0.7~1.4배 빠르기, 가장 많이 9.9° 앞서거나 뒤처져요).",
             f"두 축은 뒤판과 나란한 면(뒤판 앞 {ZA:g} mm)에서 틀 축과 45°씩 꺾여 있어요. 받침 하나가 축 하나를 홈과 가로 꼬치로 잡아요."]
    for i, ln in enumerate(lines):
        f.text(20, 932 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 유니버설 조인트 (1) 조립")


def draw_parts():
    f = K.Fig(1000, 920)
    f.text(20, 28, f"{NO:03d} 유니버설 조인트 (1) — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    side_xz = lambda m: K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))   # 뽑는 자세 옆모습(가로, 높이)
    # ── 입력 도는 몸 옆모습 ──
    f.at(140, 430, 3.4)
    title(140, 66, "입력 도는 몸 옆모습 (1개, 뽑는 자세)")
    yp = yoke_print("in")
    f.printed(side_xz(yp))
    H = yp.bounding_box()[5]
    f.dimension(-ARM_OUT - 4, 0, -ARM_OUT - 4, H, f"{H:.1f}", off=(-22, 4))
    f.dimension(-ARM_OUT, H + 3, ARM_OUT, H + 3, f"{2 * ARM_OUT:g}", off=(0, -8))
    f.label(ARM_OUT - 2, CRK_U1, 26, CRK_U1 - 4, f"요크 눈 Ø{K.FIT_D:g}", "start", "s")
    f.label(2.5, CRK_U1 - (CRK_U0 + CRK_U1 - HUB_END) / 2 + CRK_HUB_L / 2, 16, 30, f"굴대 Ø{SHAFT_D:g}", "start", "s")
    f.label(14, CRK_U1 - LC - 8, 26, 47, "45° 비탈", "start", "s")
    f.text(0, -6, "손잡이 바깥 면이 바닥", "s")
    # ── 손잡이·바늘 끝모습 ──
    f.at(390, 150, 3.0)
    title(400, 66, "입력 도는 몸 위에서(손잡이 쪽)")
    end_in = K.D.man_plan(yoke_print("in").translate((0, 0, 0)))
    f.printed(end_in)
    f.path(K.fit_hole(KNOB_R, 0), "#ffffff", "#9a3412", 1.0)
    f.dimension(0, -PAD_R - 3, KNOB_R, -PAD_R - 3, f"{KNOB_R:g}", off=(0, 14))
    f.text(KNOB_R, 10, f"꼬치 구멍 Ø{K.FIT_D:g}", "s")
    f.at(390, 330, 3.0)
    title(400, 260, "출력 도는 몸 위에서(바늘 쪽)")
    f.printed(K.D.man_plan(yoke_print("out")))
    f.dimension(0, -16, NEEDLE_R, -16, f"{NEEDLE_R:g}", off=(0, 14))
    # ── 틀 ──
    f.at(720, 190, 3.2)
    title(720, 66, "8자 틀 위에서 (1개, 눕혀 뽑음)")
    f.printed(frame_outline())
    for sx in (-1, 1):
        for sy in (-1, 1):
            f.path(box(sx * XJ - K.FIT_D / 2, sy * FR_RH, sx * XJ + K.FIT_D / 2, sy * EAR_R), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    f.dimension(-XJ, -EAR_R - 5, XJ, -EAR_R - 5, f"{2 * XJ:g}", off=(0, 14))
    f.dimension(XJ + FR_RO + 4, -EAR_R, XJ + FR_RO + 4, EAR_R, f"{2 * EAR_R:g}", off=(16, 4))
    f.text(0, EAR_R + 5, f"두께 {FR_T:g}, 구멍 Ø{2 * FR_RH:g}, 귀의 핀 구멍 Ø{K.FIT_D:g}(점선)", "s")
    # ── 십자 ──
    f.at(720, 420, 3.4)
    title(720, 330, "십자 위에서 (2개, 눕혀 뽑음)")
    f.printed(K.D.man_plan(cross_print()))
    f.path(box(-CR_PL, -K.TURN_D / 2, CR_PL, K.TURN_D / 2), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    for sg in (-1, 1):
        f.path(box(-K.TURN_D / 2, sg * STUB_IN, K.TURN_D / 2, sg * CR_HL), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    f.dimension(-CR_PL, -CR_HL - 4, CR_PL, -CR_HL - 4, f"{2 * CR_PL:g}", off=(0, 14))
    f.dimension(CR_PL + 4, -CR_HL, CR_PL + 4, CR_HL, f"{2 * CR_HL:g}", off=(16, 4))
    f.text(0, CR_HL + 4, f"두께 {2 * CR_H:g}, 점선 = 구멍 Ø{K.TURN_D:g}(긴 팔은 뚫림, 짧은 팔은 막힘)", "s")
    # ── 받침 ──
    f.at(200, 760, 3.0)
    title(200, 570, "축 받침 앞모습 (2개, 같은 것)")
    bf = K.D.man_slice(block_local(), BLK_T / 2 - 1.0)
    f.printed(affinity.translate(bf, -(BLK_X0 + BLK_X1) / 2, 0))
    xo = -(BLK_X0 + BLK_X1) / 2
    for e in EB_FIX:
        f.path(box(e + xo - K.FIT_D / 2, 0, e + xo + K.FIT_D / 2, FIX_DEPTH + 0.5), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    f.dimension(BLK_X0 + xo, -4, BLK_X1 + xo, -4, f"{BLK_X1 - BLK_X0:g}", off=(0, 14))
    f.dimension(BLK_X1 + xo + 4, 0, BLK_X1 + xo + 4, BLK_ZF, f"{BLK_ZF:.1f}", off=(20, 4))
    f.label(xo + 1, ZA, xo + 28, ZA + 22, f"굴대 홈 폭 {BORE_D:g}(위로 트임)", "start", "s")
    f.text(xo, -15, f"점선 = 고정 꼬치 구멍(막힘, 깊이 {FIX_DEPTH + 0.5:g}), 두께 {BLK_T:g}", "s")
    f.path(box(BLK_X0 + xo, PIN_Z - K.FIT_D / 2, BLK_X1 + xo, PIN_Z + K.FIT_D / 2), "none", "#9a3412", 0.9, 1.0, dash="2 2")
    f.label(BLK_X1 + xo - 3, PIN_Z, BLK_X1 + xo + 26, PIN_Z + 8, "가로 꼬치 구멍(옆으로 뚫림)", "start", "s")
    # ── 표 ──
    y = 846
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_FIX} mm 4개(받침 고정 {_HIN}·{_HOUT}), {CROSSPIN_LEN} mm 2개(받침 가로), {PIN_P_LEN} mm 2개(요크 쪽 핀), {STUB_LEN} mm 4개(틀 쪽 핀), {KNOB_LEN} mm 1개(손잡이)",
             "멈춤 고리: 쓰지 않아요(꼬치 핀은 요크 눈·틀 귀·받침에 꼭 끼워 멈춰요). 더 살 것: 없음.",
             "뽑을 부품: 입력 도는 몸·출력 도는 몸·8자 틀 각 1개, 십자·축 받침 각 2개. 모두 서포트 없이 뽑아요."]
    for i, ln in enumerate(rows_):
        f.text(30, y + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 유니버설 조인트 (1) 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-110, 5.5, 110, K.BASE_TOP)
    G = lambda *ks: [fr[k] for k in ks]
    blks = G("blkIn", "blkOut")
    steps = [
        dict(cap=f"두 받침을 뒤판에 대고 {SK_FIX} mm 꼬치를 뒤에서 {_HIN}·{_HOUT} 로 받침 속까지 밀어 넣어요.",
             new=blks, old=[base], sk=list(BLK_HOLES_IN + BLK_HOLES_OUT)),
        dict(cap=f"입력 도는 몸의 굴대를 왼쪽 받침 홈에 앞에서 넣고 {CROSSPIN_LEN} mm 가로 꼬치로 막아요. 손잡이에 {KNOB_LEN} mm 꼬치.",
             new=G("bodyIn", "cpIn", "knob"), old=[base] + blks, sk_old=list(BLK_HOLES_IN + BLK_HOLES_OUT)),
        dict(cap=f"출력 도는 몸의 굴대를 오른쪽 받침 홈에 넣고 {CROSSPIN_LEN} mm 가로 꼬치로 막아요.",
             new=G("bodyOut", "cpOut"), old=[base] + blks + G("bodyIn", "cpIn", "knob"), sk_old=list(BLK_HOLES_IN + BLK_HOLES_OUT)),
        dict(cap=f"틀 고리에 십자를 넣고 {STUB_LEN} mm 꼬치 4개를 귀 바깥에서 꽂아요. 그 틀을 위에서 요크 가지 사이로 내려요.",
             new=G("frame", "crossIn", "crossOut", "stubin+", "stubin-", "stubout+", "stubout-"),
             old=[base] + blks + G("bodyIn", "cpIn", "knob", "bodyOut", "cpOut"), sk_old=list(BLK_HOLES_IN + BLK_HOLES_OUT),
             arrows=[(0, YJ + 40, 0, YJ + 24)]),
        dict(cap=f"{PIN_P_LEN} mm 꼬치를 앞에서 밀어 앞 요크 눈, 십자, 뒤 요크 눈을 꿰어요(두 곳).",
             new=G("pinIn", "pinOut"), old=[base] + blks + G("bodyIn", "cpIn", "knob", "bodyOut", "cpOut", "frame", "crossIn", "crossOut"),
             sk_old=list(BLK_HOLES_IN + BLK_HOLES_OUT), text=[(0, YJ + 30, "두 곳 모두 앞에서 꽂아요")]),
        dict(cap="손잡이를 돌려요. 바늘이 같은 각만큼, 틀은 앞서다 뒤처지다 하며 돌아요.",
             old=[base] + blks + G("bodyIn", "cpIn", "knob", "bodyOut", "cpOut", "frame", "crossIn", "crossOut", "pinIn", "pinOut"),
             sk_old=list(BLK_HOLES_IN + BLK_HOLES_OUT), spin=[(-72, 56, 24, 130, 220), (72, 56, 24, 50, -40)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 유니버설 조인트 (1) — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(1, 13), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로."""
    th = TH0
    fg = frame_group(th)
    return dict(
        turn=0,
        view=dict(az=-24, el=26, zoom=1.35),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_FIX} mm 4개, {CROSSPIN_LEN} mm 2개, {PIN_P_LEN} mm 2개, {STUB_LEN} mm 4개, {KNOB_LEN} mm 1개. 이번에는 꺾인 두 축을 십자와 8자 틀로 이어요.", add=[]),
            dict(text=f"축 받침 두 개를 뒤판 앞면에 대요. 왼쪽은 {_HIN}, 오른쪽은 {_HOUT} 구멍에 맞추고 {SK_FIX} mm 꼬치를 뒤에서 밀어 받침 속까지 끝까지 넣어요.",
                 add=[dict(kind="print", file="050-bearing.stl", solid=block_asm("in")),
                      dict(kind="print", file="050-bearing.stl", solid=block_asm("out"))]
                 + [dict(kind="skewer", len=SK_FIX, at=h, solid=fix_skewer(h)) for h in BLK_HOLES_IN + BLK_HOLES_OUT]),
            dict(text=f"입력 도는 몸(손잡이 달린 것)을 손잡이가 앞을 보게 들고 굴대를 왼쪽 받침 홈에 앞에서 넣어요. {CROSSPIN_LEN} mm 꼬치를 받침 옆 구멍에 밀어 홈 앞을 막고, {KNOB_LEN} mm 꼬치를 손잡이 끝에 꽂아요.",
                 add=[dict(kind="print", file="050-input.stl", solid=body_asm("in", th)),
                      dict(kind="skewer", len=CROSSPIN_LEN, solid=crosspin("in")),
                      dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text=f"출력 도는 몸(바늘 달린 것)도 바늘이 앞을 보게 오른쪽 받침 홈에 넣고 {CROSSPIN_LEN} mm 꼬치로 막아요. 두 요크의 가지가 앞뒤로 서 있어요.",
                 add=[dict(kind="print", file="050-output.stl", solid=body_asm("out", th)),
                      dict(kind="skewer", len=CROSSPIN_LEN, solid=crosspin("out"))]),
            dict(text=f"틀 고리마다 십자의 긴 팔을 꿰어 넣고 {STUB_LEN} mm 꼬치를 틀 귀 바깥에서 십자 짧은 팔 끝 구멍 바닥까지 꽂아요(4개). 그 틀을 뒤판과 나란히 들고 위에서 두 요크의 앞뒤 가지 사이로 내려 넣어요.",
                 add=[dict(kind="print", file="050-frame.stl", solid=fg["frame"]),
                      dict(kind="print", file="050-cross.stl", solid=fg["crossIn"]),
                      dict(kind="print", file="050-cross.stl", solid=fg["crossOut"])]
                 + [dict(kind="skewer", len=STUB_LEN, solid=fg[k]) for k in ("stubin+", "stubin-", "stubout+", "stubout-")]),
            dict(text=f"십자의 가로 구멍을 요크 눈에 맞추고 {PIN_P_LEN} mm 꼬치를 앞에서 밀어 앞 요크 눈, 십자, 뒤 요크 눈을 차례로 꿰어요. 왼쪽·오른쪽 두 곳이에요.",
                 add=[dict(kind="skewer", len=PIN_P_LEN, solid=ppin_asm("in", th)),
                      dict(kind="skewer", len=PIN_P_LEN, solid=ppin_asm("out", th))]),
            dict(text="손잡이를 천천히 돌려요. 바늘이 손잡이와 거울처럼 꼭 같은 각만큼 돌아요. 가운데 틀은 한 바퀴에 두 번 조금 빨라졌다 느려져요.", add=[]),
        ])
