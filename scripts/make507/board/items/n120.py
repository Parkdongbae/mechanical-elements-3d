# 120 집게형 기어 장치 (구멍판·출력만으로)
# 따라 만든 3D 모델: src/mm507/models/m120.ts, 키트 src/mm507/kit/k119.ts(K120), 설계표 docs/mm507-sheets/120.md
# 좌표 mm = 모델 × 50. x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원본 구성(그대로): 한 축의 두 피니언(작은 것 12이·큰 것 20이)이 바깥 이 부채꼴(온 둘레 32이 중 8개)·안쪽 이 활 틀(온 둘레 64이 중 13칸)과 맞물려
#   두 턱(집게발)을 함께 오므려요. 모듈 2.4 mm(= 0.048 × 50). 축 거리는 모듈 × (32 + 12) ÷ 2 = 모듈 × (64 − 20) ÷ 2 = 52.8 mm.
#   부채꼴(앞 층)은 축과 반대로 12/32 배, 활 틀(뒤 층)은 같은 쪽으로 20/64 배 돌아요(벌린 자세에서 다문 자세까지 축 64도, 부채꼴 24도, 활 틀 20도).
# 출력으로 바꾼 곳은 GUIDE.simplify 에 적었다. 피벗(턱 축)은 뒤판 구멍 K10, 피니언 축은 피벗에서 52.8 mm 아래라 구멍 격자에 안 맞아서
#   「받침판」이 꼬치 둘로 뒤판에 걸리고, 피니언 굴대(지름 10)를 한 몸으로 세워 줘요.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 120
NAME = "집게형 기어 장치"
MODEL = "m120"
DEG = math.pi / 180
TAU = 2 * math.pi
PA = 20 * DEG

# ═════════════════ 원본 값(모델 × 50) ═════════════════
M = 0.048 * K.UNIT                      # 모듈 2.4
Z_SM, Z_BG, Z_SEC, Z_RING = 12, 20, 32, 64      # 작은·큰 피니언, 부채꼴·활 틀 온 둘레 잇수
SEC_TEETH, RING_GAPS = 8, 13            # 부채꼴에 난 이 8개, 활 틀의 이 사이 13칸
SEC_A0 = -33.75 * DEG                   # 부채꼴 첫 이골 중심각(곧장 아래 0, +x 쪽 +)
SWING_SHAFT, SWING_SEC, SWING_RING = 64.0, 24.0, 20.0     # 벌림 → 다묾: 축 +64도, 부채꼴 −24도, 활 틀 +20도(반시계가 +)
D_AX = M * (Z_SEC + Z_SM) / 2           # 피벗 ~ 피니언 축 52.8
MODEL_PIV = (0.0, 2.2 * K.UNIT)         # (0, 110)
MODEL_SHAFT = (0.0, (2.2 - 1.056) * K.UNIT)   # (0, 57.2)
MODEL_JAW = dict(H=0.52 * K.UNIT, R=0.43 * K.UNIT, GAP=0.002 * K.UNIT, ROOT=160.0)

# ═════════════════ 구멍판 위 자리 ═════════════════
H_PIV, H_LOW = "K10", "Q1"              # 피벗 꼬치, 받침판 아래쪽 꼬치(활 틀 띠 둘레 85 mm 밖이라 안 걸려요)
OX, OY = K.hole(H_PIV)                  # (0, 110)
SX, SY = OX, OY - D_AX                  # 피니언 굴대 (0, 57.2): 구멍 격자 위가 아니라 받침판이 잡아 줘요
LX, LY = K.hole(H_LOW)                  # (0, 20)

# ═════════════════ 출력 치수 ═════════════════
HUB_R = 6.0                             # 피벗 허브 반지름(모델 0.12 × 50)
POST_D = 10.0                           # 피니언 굴대(받침판과 한 몸) 지름
POST_PLAY = 0.25                        # 굴대와 구멍 사이 한쪽 틈
BORE_R = POST_D / 2 + POST_PLAY         # 피니언 몸통 구멍 반지름 5.2
PEG_R, PEG_AT = 3.0, 14.0               # 멈춤 말뚝 반지름, 굴대에서의 거리
SLOT_PLAY = 0.4                         # 말뚝과 홈 사이 한쪽 틈
ARM_HW = 3.0                            # 부채꼴 팔 반폭(모델 2 → 3: 굵게)
RIM_W = 4.0                             # 부채꼴 테 두께(모델 3.25 → 4)
WALL = 3.75                             # 활 틀 띠·다리 굵기(모델과 같음. 안쪽 이 쪽은 그대로 두고 바깥쪽으로 GROW 만큼 더 붙여요)
GROW = 2.5                              # 활 틀을 바깥쪽으로 더 굵게(3.75 → 6.25 mm. 안쪽을 늘리면 큰 피니언에 닿아요. 다리 하나가 이 힘을 다 받아도 15 아래)
ROOT_GROW = 2.5                         # 턱 뿌리를 바깥쪽으로 더 굵게(모델의 가는 뿌리 폭 3 mm 쯤 → 5.5 mm 이상)
TIP_H = 6.0                             # 턱 끝 면 높이(모델 1.5 → 6: 뭉툭하게)
HEX_AF, HEX_PLAY = 16.0, 0.2            # 육각 밑동(마주 보는 변 사이)과 팔 홈의 한쪽 틈
GT = 6.0                                # 기어 층 두께(이 폭)
RFX = 0.4                               # 이뿌리를 모델보다 더 판 양(축 놀음에도 이끝이 안 닿게)
DED = 1.25 + RFX / M                    # 이뿌리 깊이(모듈 배수)
TH_TOOTH = 0.90                         # 이 두께 비(피치원에서 반 피치의 0.90. 모델은 0.96 — 축 놀음에도 안 끼게 틈을 늘렸어요)
TH_GAP = 1.10                           # 활 틀 이골 폭 비(모델 1.04)


# ═════════════════ 도우미 ═════════════════
def pol(r, a):
    return (r * math.cos(a), r * math.sin(a))


def down(r, a):
    """피벗에서 곧장 아래를 0, +x 쪽을 + 로 잰 각 a 의 점"""
    return (r * math.sin(a), -r * math.cos(a))


def rot2(p, a):
    return (p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a))


def arc(cx, cy, r, a0, a1, n):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def inv(a):
    return math.tan(a) - a


def involute_tooth(Z, rp, ra, rf, c, thick=0.96):
    """인벌류트 이 하나의 점열(오른쪽 이뿌리 → 이끝 → 왼쪽 이뿌리, 반시계). 모델 k119.ts involuteTooth119 와 같은 식"""
    rb = rp * math.cos(PA)
    psi_p = (math.pi / (2 * Z)) * thick

    def psi(R):
        return psi_p + inv(PA) if R <= rb else psi_p + inv(PA) - inv(math.acos(rb / R))

    r_tip = ra
    min_psi = 0.05 * TAU / Z
    if psi(ra) < min_psi:
        lo, hi = max(rb, rf), ra
        for _ in range(40):
            mid = (lo + hi) / 2
            if psi(mid) > min_psi:
                lo = mid
            else:
                hi = mid
        r_tip = lo
    radii = []
    r0 = max(rf, min(rb, r_tip))
    if rf < r0 - 1e-9:
        radii.append(rf)
    n = 7
    for k in range(n + 1):
        radii.append(r0 + (r_tip - r0) * k / n)
    out = [pol(R, c - psi(R)) for R in radii]
    pt = psi(r_tip)
    out.append(pol(r_tip, c - pt / 3))
    out.append(pol(r_tip, c + pt / 3))
    for R in reversed(radii):
        out.append(pol(R, c + psi(R)))
    return out


def gear_outline(Z, m=M, add=1.0, ded=None, thick=None):
    ded = DED if ded is None else ded
    thick = TH_TOOTH if thick is None else thick
    rp = Z * m / 2
    rf = rp - ded * m
    out = []
    step = TAU / Z
    for i in range(Z):
        out += involute_tooth(Z, rp, rp + add * m, rf, i * step, thick)
        out.append(pol(rf, (i + 0.5) * step))
    return Polygon(out).buffer(0)


# ═════════════════ 부채꼴 · 활 틀 · 턱 윤곽(모델 k119.ts 를 옮김) ═════════════════
R_SEC = Z_SEC * M / 2                   # 부채꼴 피치 반지름 38.4
R_SEC_ROOT = R_SEC - DED * M            # 35.0
R_SEC_IN = R_SEC_ROOT - RIM_W
R_RING = Z_RING * M / 2                 # 활 틀 피치 반지름 76.8
R_RING_ROOT = R_RING + DED * M           # 80.2 (이골 바닥)
R_RING_TIP = R_RING - M                 # 74.4 (이끝)
R_RING_OUT = R_RING_ROOT + WALL + GROW
RING_HALF = (RING_GAPS / 2) * TAU / Z_RING     # 활 틀 띠 반각
RING_LIMB = dict(left=210.0, right=327.0)      # 다리가 허브로 들어오는 방향(도)


@lru_cache(None)
def sector_plan():
    """바깥 이 부채꼴 판(피벗이 원점, 벌린 자세): 허브 + 두 팔 + 이 난 테, 가운데 창"""
    rr, rin, rh, hw = R_SEC_ROOT, R_SEC_IN, HUB_R, ARM_HW
    step = TAU / Z_SEC
    a0 = SEC_A0
    a1 = a0 + SEC_TEETH * step
    aL = a0 + math.asin(hw / rr)
    aR = a1 - math.asin(hw / rr)
    kh = math.asin(hw / rh)
    outer = [down(rr, a0)]
    for k in range(SEC_TEETH):
        outer += involute_tooth(Z_SEC, R_SEC, R_SEC + M, rr, a0 + (k + 0.5) * step - math.pi / 2, TH_TOOTH)
        outer.append(down(rr, a0 + (k + 1) * step))
    outer += arc(0, 0, rh, aR + kh - math.pi / 2, aL - kh - math.pi / 2 + TAU, 28)
    window = [down(rh, aL + kh)]
    b0 = aL + math.asin(hw / rin)
    b1 = aR - math.asin(hw / rin)
    for i in range(25):
        window.append(down(rin, b0 + (b1 - b0) * i / 24))
    window += arc(0, 0, rh, aR - kh - math.pi / 2, aL + kh - math.pi / 2, 6)[:-1]
    return Polygon(outer, [window]).buffer(0)


def _bezier(p0, p1, p2, p3, n=28):
    out = []
    for i in range(n + 1):
        s = i / n
        u = 1 - s
        p = (u ** 3 * p0[0] + 3 * u * u * s * p1[0] + 3 * u * s * s * p2[0] + s ** 3 * p3[0],
             u ** 3 * p0[1] + 3 * u * u * s * p1[1] + 3 * u * s * s * p2[1] + s ** 3 * p3[1])
        dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * s * (p2[0] - p1[0]) + 3 * s * s * (p3[0] - p2[0])
        dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * s * (p2[1] - p1[1]) + 3 * s * s * (p3[1] - p2[1])
        ln = math.hypot(dx, dy) or 1.0
        out.append((p, (dx / ln, dy / ln)))
    return out


def _ring_limb_center(a_end, sign, dir_deg, k1, k2):
    """활 틀 다리 가운뎃선(띠 끝 → 허브)과 가장자리 두 줄(진행 방향 왼쪽·오른쪽)"""
    rc = R_RING_ROOT + WALL / 2
    hw = WALL / 2
    rh = HUB_R
    e = down(rc, a_end)
    tg = (sign * math.cos(a_end), sign * math.sin(a_end))
    d = pol(1.0, dir_deg * DEG)
    hr = math.sqrt(rh * rh - hw * hw)
    h = (d[0] * hr, d[1] * hr)
    cv = _bezier(e, (e[0] + tg[0] * k1, e[1] + tg[1] * k1), (h[0] + d[0] * k2, h[1] + d[1] * k2), h)
    left = [(p[0] - t[1] * hw, p[1] + t[0] * hw) for p, t in cv]
    right = [(p[0] + t[1] * hw, p[1] - t[0] * hw) for p, t in cv]
    return [p for p, _ in cv], left, right


@lru_cache(None)
def ring_plan():
    """안쪽 이 활 틀 판(피벗이 원점, 벌린 자세): 바깥 테두리(허브 포함) − 안쪽 구멍(아래에 안쪽 이)"""
    rh = HUB_R
    ab = RING_HALF
    kh = math.asin(WALL / 2 / rh)
    _, _, r_right = _ring_limb_center(ab, 1, RING_LIMB["right"], 0.16 * K.UNIT, 0.95 * K.UNIT)
    _, l_left, _ = _ring_limb_center(-ab, -1, RING_LIMB["left"], 0.25 * K.UNIT, 1.0 * K.UNIT)
    _, r_left, _ = _ring_limb_center(ab, 1, RING_LIMB["right"], 0.16 * K.UNIT, 0.95 * K.UNIT)
    _, _, l_right = _ring_limb_center(-ab, -1, RING_LIMB["left"], 0.25 * K.UNIT, 1.0 * K.UNIT)
    outer = [down(R_RING_OUT, -ab + 2 * ab * i / 40) for i in range(41)]
    outer += r_right[1:]
    outer += arc(0, 0, rh, RING_LIMB["right"] * DEG - TAU + kh, RING_LIMB["left"] * DEG - kh, 26)[1:-1]
    outer += list(reversed(l_left))[:-1]
    inner = [down(R_RING_TIP, -ab)]
    half = (RING_GAPS - 1) // 2
    step = TAU / Z_RING
    for k in range(-half, half + 1):
        inner += involute_tooth(Z_RING, R_RING, R_RING_ROOT, R_RING_TIP, k * step - math.pi / 2, TH_GAP)
        inner.append(down(R_RING_TIP, (k + 0.5) * step))
    inner += r_left
    inner += arc(0, 0, rh, RING_LIMB["right"] * DEG - kh, RING_LIMB["left"] * DEG + kh, 8)[1:-1]
    inner += list(reversed(l_right))
    base = Polygon(outer, [inner]).buffer(0)
    hole = Polygon(base.interiors[0])
    return Polygon(base.exterior).buffer(GROW, 64).difference(hole).buffer(0)


def _circum(a, b, c):
    d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]))
    a2, b2, c2 = a[0] ** 2 + a[1] ** 2, b[0] ** 2 + b[1] ** 2, c[0] ** 2 + c[1] ** 2
    o = ((a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d,
         (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d)
    return o, math.hypot(a[0] - o[0], a[1] - o[1])


@lru_cache(None)
def jaw_closed_pts():
    """왼쪽 턱 윤곽(다문 자세, 피벗이 원점, 반시계). 끝 면은 x = −틈 의 세로 면(높이 TIP_H), 안쪽은 중심 (0, 26)·반지름 21.5 인 구멍 원"""
    hj, rj, g, rh = MODEL_JAW["H"], MODEL_JAW["R"], MODEL_JAW["GAP"], HUB_R
    root = MODEL_JAW["ROOT"] * DEG
    yi = hj + math.sqrt(rj * rj - g * g)
    A = (-g, yi + TIP_H)
    B = (-(rj + 0.095 * K.UNIT), hj - 0.06 * K.UNIT)
    C = pol(rh, root)
    o, r = _circum(A, B, C)
    aA = math.atan2(A[1] - o[1], A[0] - o[0])
    aC = math.atan2(C[1] - o[1], C[0] - o[0])
    while aC < aA:
        aC += TAU
    out = arc(o[0], o[1], r, aA, aC, 40)
    ye = (rh * rh - rj * rj + hj * hj) / (2 * hj)
    xe = -math.sqrt(rh * rh - ye * ye)
    aE = math.atan2(ye, xe)
    out += arc(0, 0, rh, root, aE, 8)[1:]
    t0 = math.atan2(ye - hj, xe)
    t1 = math.atan2(yi - hj, -g)
    while t0 < t1:
        t0 += TAU
    out += arc(0, hj, rj, t0, t1, 40)[1:]
    return out


@lru_cache(None)
def jaw_closed_thick():
    """다문 자세 턱 몸(뿌리 쪽을 바깥으로 더 굵게). 안쪽 구멍 원(0, 26, 반지름 21.5)은 그대로 두고 바깥 쪽에만 붙여서
    뿌리가 가늘어지는 곳(모델은 폭 3 mm 쯤)의 굽힘 응력을 줄여요. 턱 끝 날개(_flap)는 원래 윤곽 그대로예요"""
    jc = Polygon(jaw_closed_pts()).buffer(0)
    hole = Point(0.0, 26.0).buffer(MODEL_JAW["R"], 128)
    low = jc.buffer(ROOT_GROW, 32).intersection(box(-80, -10, 80, 22.0))
    mid = jc.buffer(ROOT_GROW * 0.6, 32).intersection(box(-80, 22.0, 80, 36.0))
    return unary_union([jc, low, mid]).difference(hole).buffer(0)


@lru_cache(None)
def jaw_plan(piece):
    """턱 윤곽(조각 자기 좌표 = 벌린 자세). 'sector' = 왼쪽 턱(부채꼴 조각), 'ring' = 오른쪽 턱(활 틀 조각)"""
    base = jaw_closed_thick()
    if piece == "sector":
        return affinity.rotate(base, SWING_SEC, origin=(0, 0))
    return affinity.rotate(affinity.scale(base, xfact=-1, yfact=1, origin=(0, 0)), -SWING_RING, origin=(0, 0))


# ═════════════════ 앞뒤(z) 쌓기(뒤판 앞면 = 0) ═════════════════
PL_T = 4.0                              # 받침판 두께(z 0~4, 뒤판에 바로 붙어요)
ZS = 4.0                                # 받침판 앞면(4)과 첫 조각 사이를 이만큼 더 띄워 둠(조각이 꼬치 위에서 기울어도 판에 안 닿게: 반지름 86 × 0.04 = 3.4)
Z_R0, Z_R1 = 4.5 + ZS, 10.5 + ZS                  # 활 틀 판 = 큰 피니언 층(뒤 층, 이 폭 6)
Z_RB1 = 14.5 + ZS                            # 활 틀 허브 통 앞끝(활 틀이 꼬치를 감싸는 길이 4.5~14.5 = 10 mm)
Z_SB0 = 15.0 + ZS                            # 부채꼴 허브 통 뒤끝
Z_S0, Z_S1 = 19.0 + ZS, 25.0 + ZS                 # 부채꼴 판 = 작은 피니언 층(앞 층, 이 폭 6). 통 길이 15~25 = 10 mm
Z_CONE0 = Z_R1                          # 두 피니언 사이 원뿔(밑지름 18 → 윗지름 32, 45도 비탈이라 받침 없이 뽑혀요)
Z_SP0 = 15.5 + ZS                            # 작은 피니언 뒤면(부채꼴 판 뒷면 19 보다 0.5 뒤: 원뿔 윗면이 부채꼴 이에 안 닿아요)
Z_STUB1 = 34.0 + ZS                          # 피니언 몸통 육각 밑동 앞끝
Z_ARM0, Z_ARM1 = 28.0 + ZS, 38.0 + ZS             # 손잡이 팔(육각 홈 깊이 7 + 앞 천장 3). 부채꼴이 기울어 0.5+1.6 mm 앞으로 올라와도 안 닿게 판 앞면 25 에서 3 mm 띄움
Z_SOCK = 35.0 + ZS                           # 육각 홈 천장
Z_POST = 34.5 + ZS                           # 굴대 앞끝
POST_BORE_D0 = 20.5 + ZS                     # 굴대 끝 꼬치 구멍 바닥 z(깊이 14)
Z_JB0, Z_JB1 = Z_R0, Z_S1               # 턱이 맞닿는 면의 z 범위 4.5~25(턱 끝 두께 20.5)
FLAP_Y = 28.0                           # 턱 끝 날개: 다문 자세에서 피벗보다 이만큼 이상 위 부분(다른 조각 쪽으로 z 를 늘림)
R_H = 27.0                              # 손잡이 꼬치 자리가 굴대에서 떨어진 거리(18 mm 이상. 28 이면 손가락이 바닥판에 13.2 mm 로 바짝 붙어 줄였어요)
BETA0 = 225.0                           # 벌린 자세에서 손잡이 방향(굴대에서 본 각, 수학 각)
ARM_DISC = 14.0
HAND_LEN, HAND_BITE = 25, 8.0
Z_HOLE = Z_ARM1 - HAND_BITE             # 30.0 손잡이 꼬치 구멍 바닥
Z_TIP = Z_HOLE + HAND_LEN               # 60.0 손잡이 꼬치 끝(뒤판 앞 60 mm 이내)
SK_PIV = (45, -8.0, 37.0)               # 피벗 꼬치: 길이, 뒤끝 z, 앞끝 z (K10)
SK_LOW = (20, -8.0, 12.0)               # 받침판 아래 꼬치 (Q1)
Z_RW = (4.0, 8.0)                       # 받침판의 K10 통(4 mm 고리 대신 받침판과 한 몸: 꼬치를 0~8 mm 길이로 꼭 감싸 받침판이 덜 기울어요)
BOSS_R = 5.5                            # K10 통 반지름(지름 11)
Z_RLOW = (4.5, 6.5)                     # 그 고리(받침판이 앞으로 안 빠지게)
SK_POST = (25, 20.5 + ZS, 45.5 + ZS)              # 굴대 끝 꼬치(굴대 구멍 안 14 mm + 앞으로 11)
Z_RPIV = (25.5 + ZS, 27.5 + ZS)                   # 피벗 고리
Z_RPOST = (38.5 + ZS, 40.5 + ZS)                  # 굴대 고리
COLLAR_R = 7.0                          # 굴대 뿌리의 단(지름 14)
PHI_MAX = SWING_SHAFT
PHI_END_OPEN, PHI_END_CLOSE = 0.0, 67.0       # 굴대 홈 가운데선이 끝나는 축 각(말뚝은 이보다 1.6도쯤 더 가요)
PEG_DEG = 90.0                          # 말뚝이 굴대 위쪽에 서 있어요


# ═════════════════ 입체 도우미 ═════════════════
def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def vol(m):
    return float(m.volume())


def _bb_hit(a, b):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] < q[k + 3] and q[k] < p[k + 3] for k in range(3))


def inter_vol(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _tf(m, rot_deg, cx, cy, dx=0.0, dy=0.0):
    """z 축 둘레로 (cx, cy) 를 중심으로 rot_deg 돌린 뒤 (dx, dy) 옮김"""
    return m.translate((-cx, -cy, 0.0)).rotate((0.0, 0.0, rot_deg)).translate((cx + dx, cy + dy, 0.0))


# ═════════════════ 조각 입체(피벗·굴대가 원점일 때 쓰는 자기 좌표, z 는 조립 좌표) ═════════════════
def _flap(piece):
    """턱 끝 날개 모양(조각 자기 좌표): 다문 자세 윤곽에서 피벗보다 FLAP_Y 이상 위 부분"""
    cl = Polygon(jaw_closed_pts()).buffer(0).intersection(box(-80, FLAP_Y, 80, 120))
    if piece == "sector":
        return affinity.rotate(cl, SWING_SEC, origin=(0, 0))
    return affinity.rotate(affinity.scale(cl, xfact=-1, yfact=1, origin=(0, 0)), -SWING_RING, origin=(0, 0))


def _sp(g):
    """꼭짓점을 0.001 mm 격자에 맞춰요(거의 겹치는 면이 입체 합에서 틈을 만드는 것을 막아요)"""
    return shapely.set_precision(g, 0.001)


def _hubc(r=None):
    return Point(0, 0).buffer(r or HUB_R, 96)


@lru_cache(None)
def sector_local():
    """부채꼴 + 왼쪽 턱(원점 = 피벗, 벌린 자세). 판 z 19~25, 허브 통 뒤로 15~19, 턱 몸 15~25, 턱 끝 날개 뒤로 4.5~15"""
    jaw = jaw_plan("sector")
    m = K.layers([(_sp(_flap("sector")), Z_JB0, Z_SB0),
                  (_sp(unary_union([jaw, _hubc()]).buffer(0)), Z_SB0, Z_S0),
                  (_sp(unary_union([sector_plan(), jaw, _hubc()]).buffer(0)), Z_S0, Z_S1)])
    return m - K.prism(K.turn_hole(), Z_JB0 - 1, Z_S1 + 1)


@lru_cache(None)
def ring_local():
    """활 틀 + 오른쪽 턱(원점 = 피벗, 벌린 자세). 판 z 4.5~10.5, 허브 통 앞으로 10.5~14.5, 턱 몸 4.5~14.5, 턱 끝 날개 앞으로 14.5~25"""
    jaw = jaw_plan("ring")
    m = K.layers([(_sp(unary_union([ring_plan(), jaw, _hubc()]).buffer(0)), Z_R0, Z_R1),
                  (_sp(unary_union([jaw, _hubc()]).buffer(0)), Z_R1, Z_RB1),
                  (_sp(_flap("ring")), Z_RB1, Z_S1)])
    return m - K.prism(K.turn_hole(), Z_JB0 - 1, Z_S1 + 1)


def slot_plan():
    """큰 피니언에 낸 호 모양 홈(말뚝이 들어가 축이 도는 범위를 정해요). 피니언 자기 좌표(축 각 0)"""
    e1 = (PEG_DEG - PHI_END_CLOSE) * DEG
    e2 = (PEG_DEG - PHI_END_OPEN) * DEG
    pts = [pol(PEG_AT, e1 + (e2 - e1) * i / 40) for i in range(41)]
    return LineString(pts).buffer(PEG_R + SLOT_PLAY, 32)


@lru_cache(None)
def pinion_local():
    """피니언 몸통(굴대가 원점, 축 각 0): 큰 피니언(뒤) + 45도 원뿔 + 작은 피니언(앞) + 육각 밑동. 가운데 굴대 구멍, 큰 피니언에 호 홈"""
    big = affinity.rotate(gear_outline(Z_BG), -90.0, origin=(0, 0))
    small = affinity.rotate(gear_outline(Z_SM), 90.0, origin=(0, 0))
    r0, r1 = 9.0, 14.0                  # 45도 비탈로 밑지름 18 → 윗지름 28(목). 그 위 작은 피니언은 이끝을 45도로 깎아 받침 없이 뽑혀요
    zc1 = Z_CONE0 + (r1 - r0)
    cone = mf.Manifold.cylinder(r1 - r0, r0, r1, 64).translate((0, 0, Z_CONE0 - 0.01))
    ra = Z_SM * M / 2 + M + 0.2          # 작은 피니언 이끝 지름의 절반 + 여유
    env = mf.Manifold.cylinder(ra - r1, r1, ra, 64).translate((0, 0, zc1 - 0.01)) + _cyl(ra + 1.0, zc1 + (ra - r1) - 0.011, Z_S1 + 1.0, 0, 0, 64)
    m = K.prism(_sp(big.difference(slot_plan())), Z_R0, Z_R1) + cone + (K.prism(_sp(small), zc1 - 0.01, Z_S1) ^ env)
    m = m + K.prism(_sp(K.hex_shape(0, 0, HEX_AF, 0)), Z_S1 - 0.5, Z_STUB1)
    return m - _cyl(BORE_R, Z_R0 - 1, Z_STUB1 + 1, 0, 0, 64)


def arm_plan():
    """손잡이 팔 평면(굴대가 원점, 손잡이가 BETA0 방향): 원판 + 막대 + 끝 둥근 자리"""
    h = pol(R_H, BETA0 * DEG)
    return unary_union([Point(0, 0).buffer(ARM_DISC, 64), LineString([(0, 0), h]).buffer(6.0, 32), Point(*h).buffer(6.0, 48)]).buffer(0)


@lru_cache(None)
def arm_local():
    """손잡이 팔(굴대가 원점, 축 각 0): 판 z 26.5~36.5, 뒤쪽 육각 홈(깊이 7), 천장의 꼬치 구멍(도는 구멍), 끝 자리의 손잡이 꼬치 구멍(8 mm 깊이)"""
    h = pol(R_H, BETA0 * DEG)
    m = K.prism(arm_plan(), Z_ARM0, Z_ARM1)
    m = m - K.prism(K.hex_shape(0, 0, HEX_AF + 2 * HEX_PLAY, 0), Z_ARM0 - 1, Z_SOCK)
    m = m - K.prism(K.turn_hole(), Z_SOCK - 1, Z_ARM1 + 1)
    return m - K.prism(K.fit_hole(*h), Z_HOLE, Z_ARM1 + 1)


def hand_local():
    h = pol(R_H, BETA0 * DEG)
    return _sk(h[0], h[1], Z_HOLE, Z_TIP)


@lru_cache(None)
def plate_local():
    """받침판(조립 좌표): 꼬치 둘이 꿰는 판 + 굴대(지름 10, 끝에 꼬치 구멍) + 멈춤 말뚝"""
    body = unary_union([Point(OX, OY).buffer(10, 64), Point(SX, SY).buffer(10, 64), Point(LX, LY).buffer(8, 64)]).convex_hull
    m = K.prism(_sp(body), 0.0, PL_T)
    post = _cyl(POST_D / 2, PL_T - 0.5, Z_POST, SX, SY, 64)
    peg_c = (SX + PEG_AT * math.cos(PEG_DEG * DEG), SY + PEG_AT * math.sin(PEG_DEG * DEG))
    peg = _cyl(PEG_R, PL_T - 0.5, Z_R1 - 0.5, peg_c[0], peg_c[1], 48)
    collar = _cyl(COLLAR_R, PL_T - 0.5, Z_R0 - 0.5, SX, SY, 64)      # 피니언 몸통 뒤를 받치는 단(몸통이 뒤로 밀려가지 않게)
    boss = _cyl(BOSS_R, PL_T - 0.5, Z_RW[1], OX, OY, 64)            # K10 통(예전 4 mm 고리 자리): 활 틀 조각 뒷면을 받쳐요
    m = m + post + peg + collar + boss
    m = m - K.prism(K.fit_hole(OX, OY), -1, Z_RW[1] + 1) - K.prism(K.fit_hole(LX, LY), -1, PL_T + 1)
    return m - K.prism(K.fit_hole(SX, SY), POST_BORE_D0, Z_POST + 1)


# ═════════════════ 자세(축 각 phi 도) ═════════════════
def c_of(phi):
    return phi / PHI_MAX


def sector_at(phi, dx=0.0, dy=0.0, da=0.0):
    return _tf(sector_local(), -SWING_SEC * c_of(phi) + da, 0.0, 0.0, OX + dx, OY + dy)


def ring_at(phi, dx=0.0, dy=0.0, da=0.0):
    return _tf(ring_local(), SWING_RING * c_of(phi) + da, 0.0, 0.0, OX + dx, OY + dy)


def pinion_at(phi, dx=0.0, dy=0.0):
    return _tf(pinion_local(), phi, 0.0, 0.0, SX + dx, SY + dy)


def arm_at(phi, k=0, dx=0.0, dy=0.0, play_deg=0.0):
    return _tf(arm_local(), phi + 60.0 * k + play_deg, 0.0, 0.0, SX + dx, SY + dy)


def hand_at(phi, k=0, dx=0.0, dy=0.0, play_deg=0.0):
    return _tf(hand_local(), phi + 60.0 * k + play_deg, 0.0, 0.0, SX + dx, SY + dy)


def hand_xy(phi, k=0):
    h = pol(R_H, (BETA0 + phi + 60.0 * k) * DEG)
    return (SX + h[0], SY + h[1])


@lru_cache(None)
def statics():
    s = [("받침판", plate_local()),
         ("피벗 꼬치", _sk(OX, OY, SK_PIV[1], SK_PIV[2])), ("피벗 고리", _ring(OX, OY, Z_RPIV[0])),
         ("아래 꼬치", _sk(LX, LY, SK_LOW[1], SK_LOW[2])), ("아래 고리", _ring(LX, LY, Z_RLOW[0])),
         ("굴대 끝 꼬치", _sk(SX, SY, SK_POST[1], SK_POST[2])), ("굴대 고리", _ring(SX, SY, Z_RPOST[0]))]
    board = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_PIV, H_LOW):
        board = board - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    s.append(("뒤판", board))
    s.append(("바닥판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))))
    return s


# ═════════════════ 맞물림(실제 윤곽으로 재기) ═════════════════
@lru_cache(None)
def _gears2d():
    return (affinity.rotate(gear_outline(Z_SM), 90.0, origin=(0, 0)), affinity.rotate(gear_outline(Z_BG), -90.0, origin=(0, 0)))


@lru_cache(None)
def _teeth_zone(which):
    """맞물리는 자리 둘레만 남긴 윤곽(계산을 빨리 하려고). 둘 다 피벗이 원점"""
    if which == "sector":
        return sector_plan().intersection(Point(0, -D_AX).buffer(26, 64))
    return ring_plan().intersection(Point(0, -D_AX).buffer(36, 64))


def free_range(which, phi, rel=(0.0, 0.0), d_lo=-3.0, d_hi=3.0, step=0.02):
    """축 각 phi 에서 피니언을 세워 둔 채 부채꼴(또는 활 틀)이 닿지 않고 돌 수 있는 각 범위(이상 자세 기준 도). 반환 (아래, 위) 또는 None.
    rel = 피니언 축이 조각 피벗에 대해 이상 자리에서 벗어난 만큼(mm). 이상 자세에서 가장 가까운 겹치지 않는 구간을 찾는다"""
    small, big = _gears2d()
    if which == "sector":
        pin, zone, base, R = small, _teeth_zone("sector"), -SWING_SEC * c_of(phi), R_SEC
    else:
        pin, zone, base, R = big, _teeth_zone("ring"), SWING_RING * c_of(phi), R_RING
    pin_p = affinity.translate(affinity.rotate(pin, phi, origin=(0, 0)), rel[0], -D_AX + rel[1])
    n = int(round((d_hi - d_lo) / step))
    free = []
    for i in range(n + 1):
        d = d_lo + i * step
        g = affinity.rotate(zone, base + d, origin=(0, 0))
        free.append(g.intersection(pin_p).area <= 1e-6)
    # 0 에 가장 가까운 자유 구간
    idx = [i for i, f in enumerate(free) if f]
    if not idx:
        return None
    i0 = min(idx, key=lambda i: abs(d_lo + i * step))
    a = b = i0
    while a - 1 >= 0 and free[a - 1]:
        a -= 1
    while b + 1 <= n and free[b + 1]:
        b += 1
    return (d_lo + a * step, d_lo + b * step)


# ═════════════════ 멈춤: 벌린 쪽 말뚝·다문 쪽 턱 끝 ═════════════════
def stop_angles(rel=(0.0, 0.0), step=0.1):
    """입체로 재어 본 멈춤 각(축 각 도). open = 굴대 홈이 말뚝에 걸려 더 못 벌리는 각, jaw = 두 턱 끝이 맞닿는 각, slot = 굴대 홈 다문 쪽 끝.
    rel = 조각의 꼬치 놀음(부채꼴·활 틀을 서로 반대로 옮겨 끝 틈이 가장 줄거나 늘게)"""
    plate = plate_local()
    out = {}
    phi = 0.0
    while inter_vol(pinion_at(phi), plate) <= 0.01 and phi > -40:
        phi -= step
    out["open"] = phi + step
    phi = 56.0
    while inter_vol(sector_at(phi, rel[0], rel[1]), ring_at(phi, -rel[0], -rel[1])) <= 0.01 and phi < 80:
        phi += step
    out["jaw"] = phi - step
    phi = 56.0
    while inter_vol(pinion_at(phi), plate) <= 0.01 and phi < 90:
        phi += step
    out["slot"] = phi - step
    return out


def tooth_range(which):
    """이가 난 각 범위(곧장 아래가 0, +x 쪽이 +, 도): 가장 바깥 이의 옆면 끝"""
    g = _teeth_zone(which) if which == "sector" else ring_plan()
    r_lo = R_SEC if which == "sector" else R_RING_TIP
    r_hi = R_SEC + M * 0.9 if which == "sector" else R_RING_ROOT - 0.3
    angs = []
    for x, y in g.exterior.coords:
        r = math.hypot(x, y)
        if which == "sector" and r > R_SEC + 0.3:
            angs.append(math.degrees(math.atan2(x, -y)))
        if which == "ring" and R_RING_ROOT - 3.0 > r > R_RING_TIP + 0.01:
            pass
    return angs


@lru_cache(None)
def sector_teeth_deg():
    """부채꼴 이가 난 각 범위(도): 이끝 근처 꼭짓점의 각"""
    pts = [(x, y) for x, y in sector_plan().exterior.coords if math.hypot(x, y) > R_SEC + 0.4]
    a = [math.degrees(math.atan2(x, -y)) for x, y in pts]
    return min(a), max(a)


@lru_cache(None)
def ring_teeth_deg():
    """활 틀 이가 난 각 범위(도): 이골 바닥(이골 가운데 가장 바깥) 꼭짓점의 각"""
    pts = [(x, y) for x, y in ring_plan().interiors[0].coords if math.hypot(x, y) > R_RING_ROOT - 0.05]
    a = [math.degrees(math.atan2(x, -y)) for x, y in pts]
    return min(a), max(a)


def disengage_angles():
    """멈춤이 없다면 이가 빠지는 축 각(벌리는 쪽, 도): 맞물림 자리가 이 난 범위를 벗어나는 각"""
    lo, hi = sector_teeth_deg()
    phi_s = (lo / SWING_SEC) * PHI_MAX        # 부채꼴: 맞물림 자리 각 = +24c → lo 보다 작아지면 빠짐
    rlo, rhi = ring_teeth_deg()
    phi_r = (-rhi / SWING_RING) * PHI_MAX if False else (rlo / -SWING_RING) * PHI_MAX
    return phi_s, phi_r


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flipz(m):
    """앞면이 바닥으로 오게 앞뒤를 뒤집음(x 축 둘레 180도)"""
    return m.rotate((180.0, 0.0, 0.0))


def plate_print():
    return _place(plate_local())


def pinion_print():
    return _place(pinion_local())


def arm_print():
    return _place(_flipz(arm_local()))


def ring_print():
    return _place(ring_local())


def sector_print():
    return _place(_flipz(sector_local()))


PARTS = [
    dict(file="120-plate.stl", label="받침판(꼬치 둘에 걸리는 판 + 한 몸 굴대 + 멈춤 말뚝 + K10 통)", count=1, make=plate_print,
         pose="판 뒷면을 바닥에 놓고 굴대·말뚝·K10 통이 위로 서게 뽑아요(허공을 받쳐 주는 가는 기둥인 받침(서포트)은 필요 없어요)"),
    dict(file="120-ring.stl", label="활 틀 조각(안쪽에 이가 난 활 모양 틀 + 오른쪽 턱 + 가운데 통)", count=1, make=ring_print,
         pose="뒷면을 바닥에 놓고 가운데 통과 턱 끝이 위로 서게 뽑아요(받침은 필요 없어요)"),
    dict(file="120-pinion.stl", label="피니언 몸통(큰 피니언 + 비탈 + 작은 피니언 + 육각 밑동, 한 몸)", count=1, make=pinion_print,
         pose="큰 피니언을 바닥에 놓고 위로 비탈과 작은 피니언, 육각 밑동이 서게 뽑아요(비탈은 45도라 받침이 필요 없어요)"),
    dict(file="120-sector.stl", label="부채꼴 조각(바깥 이 부채꼴 + 왼쪽 턱 + 가운데 통)", count=1, make=sector_print,
         pose="앞면(이 부채꼴 판 쪽)을 바닥에 놓고 가운데 통과 턱 끝이 위로 서게 뽑아요(받침은 필요 없어요)"),
    dict(file="120-arm.stl", label="손잡이 팔(육각 홈 + 손잡이 꼬치 구멍)", count=1, make=arm_print,
         pose="앞면을 바닥에 놓고 육각 홈이 위로 열리게 뽑아요(받침은 필요 없어요)"),
]
SKEWERS = [
    dict(len=SK_PIV[0], count=1, use="피벗 꼬치(활 틀 조각과 부채꼴 조각이 이 둘레를 돌아요)", at=[H_PIV]),
    dict(len=SK_LOW[0], count=1, use="받침판 아래 꼬치(받침판을 붙잡아요)", at=[H_LOW]),
    dict(len=SK_POST[0], count=2, use="굴대 끝 꼬치 1개(굴대 구멍에 꼭 끼워 팔이 빠지지 않게 해요)와 손잡이 1개(팔 끝 구멍에 꼭 끼워요). 길이가 같아요", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []


# ═════════════════ 자세별 모든 부품 ═════════════════
def _tilt(m, ax, ay, cx, cy, cz):
    return m.translate((-cx, -cy, -cz)).rotate((ax, ay, 0.0)).translate((cx, cy, cz))


def moving(phi, k=0, ds=(0.0, 0.0), dr=(0.0, 0.0), dp=(0.0, 0.0), ts=None, tr=None, hand=True, das=0.0, dar=0.0):
    """움직이는 부품들: 부채꼴, 활 틀, 피니언 몸통, 팔(k = 육각 끼움 방향 0~5), 손잡이 꼬치.
    ds·dr·dp = 부채꼴·활 틀·피니언 몸통의 꼬치 놀음(mm), ts·tr = (x축, y축) 기울임 도"""
    sec, rng = sector_at(phi, *ds, das), ring_at(phi, *dr, dar)
    if ts:
        sec = _tilt(sec, ts[0], ts[1], OX + ds[0], OY + ds[1], (Z_SB0 + Z_S1) / 2)
    if tr:
        rng = _tilt(rng, tr[0], tr[1], OX + dr[0], OY + dr[1], (Z_R0 + Z_RB1) / 2)
    out = [("부채꼴", sec), ("활 틀", rng), ("피니언", pinion_at(phi, *dp)), ("팔", arm_at(phi, k, *dp))]
    if hand:
        out.append(("손잡이 꼬치", hand_at(phi, k, *dp)))
    return out


SK_PLAY = 0.1                           # 뒤판 구멍 안에서 꼬치 자체가 옮겨질 수 있는 양(구멍 한쪽 틈 0.075 에 여유)
SLACK = 0.2                             # 도는 구멍·굴대 구멍 한쪽 틈(조각이 꼬치·굴대에 대해 옮겨질 수 있는 양)


def play_split(ds, dr, dp):
    """조각들의 놀음 합(뒤판 기준 0.3)을 '꼬치 자체 옮김 + 구멍 틈 0.2' 로 나눠요. 반환 (피벗 꼬치 옮김, 받침판 옮김), 틈 안 넘는지"""
    sk = tuple(max(-SK_PLAY, min(SK_PLAY, (ds[i] + dr[i]) / 2)) for i in (0, 1))
    q = tuple(max(-SK_PLAY, min(SK_PLAY, dp[i] / 3)) for i in (0, 1))
    ok = all(abs(ds[i] - sk[i]) <= SLACK + 1e-9 and abs(dr[i] - sk[i]) <= SLACK + 1e-9 and abs(dp[i] - q[i]) <= SLACK + 1e-9 for i in (0, 1))
    return sk, q, ok


def statics_at(sk=(0.0, 0.0), q=(0.0, 0.0)):
    out = []
    for nm, m in statics():
        if nm in ("피벗 꼬치", "피벗 고리"):
            m = m.translate((sk[0], sk[1], 0.0))
        elif nm in ("받침판", "굴대 끝 꼬치", "굴대 고리"):
            m = m.translate((q[0], q[1], 0.0))
        out.append((nm, m))
    return out


def settle(phi, ds, dr, dp):
    """놀음이 있을 때 부채꼴·활 틀이 이 사이 틈 안에서 자리 잡는 각 어긋남(이상 자세에서 가장 가까운 걸리지 않는 각, 도). 반환 (부채꼴, 활 틀) 또는 None(끼임)"""
    out = []
    for which, d in (("sector", ds), ("ring", dr)):
        rel = (dp[0] - d[0], dp[1] - d[1])
        fr = free_range(which, phi, rel)
        if fr is None:
            return None
        out.append(min(max(0.0, fr[0] + 0.04), fr[1] - 0.04) if fr[1] - fr[0] > 0.1 else (fr[0] + fr[1]) / 2)
    return tuple(out)


def overlaps(poses, pairs_with=None, **kw):
    """자세마다 모든 쌍(움직이는 것끼리, 움직이는 것과 고정된 것)의 겹친 부피(세제곱 mm). 반환 (나쁜 쌍 목록, 최댓값, 잰 쌍 수)"""
    ds, dr, dp = kw.get("ds", (0.0, 0.0)), kw.get("dr", (0.0, 0.0)), kw.get("dp", (0.0, 0.0))
    sk, q, ok = play_split(ds, dr, dp)
    st = statics_at(sk, q)
    settle_on = kw.pop("settle_on", False)
    bad, worst, cnt = ([] if ok else ["놀음 나눔이 틈 0.2 를 넘음"]), 0.0, 0
    for p in poses:
        phi, k = (p if isinstance(p, tuple) else (p, 0))
        kw2 = dict(kw)
        if settle_on and (any(ds) or any(dr) or any(dp)):
            sd = settle(phi, ds, dr, dp)
            if sd is None:
                bad.append(f"이가 끼어 돌 수 없음(축 각 {phi:g})")
                continue
            kw2["das"], kw2["dar"] = sd
        mv = moving(phi, k, **kw2)
        allp = mv + st
        for i, (n1, m1) in enumerate(mv):
            for n2, m2 in allp[i + 1:]:
                if pairs_with and n1 not in pairs_with and n2 not in pairs_with:
                    continue
                v = inter_vol(m1, m2)
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{n1}·{n2} {v:.3f}(축 각 {phi:g}, 방향 {k})")
    return bad, worst, cnt


# ═════════════════ 턱 ═════════════════
@lru_cache(None)
def tip_faces():
    """다문 자세에서 두 턱 끝 면(수직 선분)의 위·아래 y (피벗에서)"""
    jc = Polygon(jaw_closed_pts()).buffer(0)
    ys = [y for x, y in jc.exterior.coords if abs(x + 0.1) < 1e-4]
    return min(ys), max(ys)


def tip_pts(phi):
    """부채꼴 턱 끝 면 가운데, 활 틀 턱 끝 면 가운데, 각 면이 틀어진 각 (피벗이 원점, 도)"""
    y0, y1 = tip_faces()
    c = c_of(phi)
    ps = rot2((-0.1, (y0 + y1) / 2), SWING_SEC * (1 - c) * DEG)
    pr = rot2((0.1, (y0 + y1) / 2), -SWING_RING * (1 - c) * DEG)
    return ps, pr, SWING_SEC * (1 - c), -SWING_RING * (1 - c)


_TIP_BOX = None


def tip_gap(phi, **kw):
    """입체로 잰 두 턱 끝 사이 가장 가까운 거리(턱 끝 쪽만 잘라서)"""
    box_ = mf.Manifold.cube((200.0, 90.0, Z_S1 - Z_JB0 + 2.0)).translate((-100.0, OY + 30.0, Z_JB0 - 1.0))
    a = sector_at(phi, *kw.get("ds", (0, 0))) ^ box_
    b = ring_at(phi, *kw.get("dr", (0, 0))) ^ box_
    return float(a.min_gap(b, 100.0))


def tip_overlap(phi, **kw):
    box_ = mf.Manifold.cube((200.0, 90.0, Z_S1 - Z_JB0 + 2.0)).translate((-100.0, OY + 30.0, Z_JB0 - 1.0))
    return vol((sector_at(phi, *kw.get("ds", (0, 0))) ^ box_) ^ (ring_at(phi, *kw.get("dr", (0, 0))) ^ box_))


def solve_gap(g):
    """두 턱 끝 사이가 g mm 가 되는 축 각(입체로 재어 반으로 좁혀 가며 찾음)"""
    lo, hi = 0.0, 64.0
    for _ in range(22):
        mid = (lo + hi) / 2
        if tip_gap(mid) > g:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def grip(phi, hand=10.0):
    """손잡이를 둘레 방향으로 hand 뉴턴 밀 때 턱 끝이 물건을 조이는 힘 N, 부채꼴·활 틀 이 힘, 면의 틀어진 각 (가상일의 원리).
    턱 끝 면 가운데가 닿는 자리, 면 바깥쪽 방향(물건 쪽)이 면의 틀어진 각만큼 기운 수평선"""
    T = hand * R_H
    ps, pr, as_, ar = tip_pts(phi)
    ns = rot2((1.0, 0.0), as_ * DEG)                 # 부채꼴 턱이 물건을 미는 방향(물건 쪽)
    nr = rot2((-1.0, 0.0), ar * DEG)
    vs = (SWING_SEC / PHI_MAX) * 1.0                 # 축 1 라디안당 부채꼴이 닫히는 라디안
    vr = (SWING_RING / PHI_MAX) * 1.0
    ws = (-ps[1], ps[0])                             # 반시계 단위 회전의 속도 방향(피벗 기준 수직)
    wr = (-pr[1], pr[0])
    # 부채꼴은 시계 방향(−), 활 틀은 반시계 방향(+)으로 닫힘
    pw = -vs * (ns[0] * ws[0] + ns[1] * ws[1]) + vr * (nr[0] * wr[0] + nr[1] * wr[1])
    N = T / pw
    tau_s = abs(_cross(ps, (N * ns[0], N * ns[1])))
    tau_r = abs(_cross(pr, (N * nr[0], N * nr[1])))
    return dict(N=N, Fs=tau_s / R_SEC, Fb=tau_r / R_RING, ps=ps, pr=pr, ns=ns, nr=nr, tau_s=tau_s, tau_r=tau_r)


TAN = math.tan(PA)
SIG_TOOTH, SIG_PLANE, SIG_UP = 15.0, 15.0, 10.0       # 허용 응력 N/mm²(기어 이뿌리·판 안 굽힘 / 층 방향 / 세워 뽑은 굴대)
PHI_E = None


def tooth_root(G_xy_polys, r_s, tip_r, arc=False):
    """이 하나의 뿌리 단면 폭(r_s 둘레 원이 지나는 이 조각들의 중앙값 길이)과 이 높이"""
    raise NotImplementedError


def _arcs(poly, r, cx=0.0, cy=0.0, n=720):
    ring = LineString([(cx + r * math.cos(a * TAU / n), cy + r * math.sin(a * TAU / n)) for a in range(n + 1)])
    x = poly.intersection(ring)
    gs = getattr(x, "geoms", [x])
    return sorted(g.length for g in gs if g.length > 0.05)


def tooth_stress(Fn, which):
    """Fn(접선 힘)이 이 끝에 걸릴 때 이뿌리 굽힘 응력(N/mm²): 6 F h / (b t²), t = 뿌리 둘레 단면에서 잰 이 폭, h = 이끝까지 높이"""
    if which == "pin_s":
        g, r_f, r_a, r_s = _gears2d()[0], Z_SM * M / 2 - DED * M, Z_SM * M / 2 + M, Z_SM * M / 2 - DED * M + 0.3
        a = _arcs(g, r_s)
    elif which == "pin_b":
        g, r_f, r_a, r_s = _gears2d()[1], Z_BG * M / 2 - DED * M, Z_BG * M / 2 + M, Z_BG * M / 2 - DED * M + 0.3
        a = _arcs(g, r_s)
    elif which == "sec":
        r_s, r_a = R_SEC_ROOT + 0.3, R_SEC + M
        a = _arcs(sector_plan(), r_s)
    else:
        r_s, r_a = R_RING_ROOT - 0.3, R_RING_TIP
        a = _arcs(ring_plan(), r_s)
    a = [x for x in a if x < 12.0]
    t = float(np.median(a))
    h = abs(r_a - r_s)
    return 6.0 * Fn * h / (GT * t * t), t, h


@lru_cache(None)
def arm_positions():
    """부채꼴 팔 가운데의 각(도, 곧장 아래가 0, +x 쪽이 +)"""
    a = _arcs_pieces(sector_plan(), 28.0)
    return sorted(math.degrees(math.atan2(p[0], -p[1])) for p in a)


def _arcs_pieces(poly, r, n=720):
    ring = LineString([(r * math.cos(a * TAU / n), r * math.sin(a * TAU / n)) for a in range(n + 1)])
    x = poly.intersection(ring)
    gs = getattr(x, "geoms", [x])
    return [g.centroid.coords[0] for g in gs if g.length > 0.5]


def arm_scan(Fs):
    """부채꼴 팔 단면(허브에서 테까지 원으로 잘라 팔마다 폭을 재서 굽힘 응력) 최댓값, 위치"""
    best = (0.0, 0.0)
    for r in np.arange(HUB_R + 1.0, R_SEC_IN - 0.2, 0.5):
        w = [x for x in _arcs(sector_plan(), r) if x < 12.0]
        if not w:
            continue
        Mn = Fs * (R_SEC_ROOT - r)
        sig = 6.0 * Mn * max(w) / (GT * sum(x ** 3 for x in w))
        if sig > best[0]:
            best = (sig, float(r))
    return best


def rim_stress(Fs):
    """테 굽힘: 접선 힘이 테 가운데선에서 떨어진 만큼의 모멘트 + 반지름 방향 힘이 가장 가까운 팔에서 떨어진 길이만큼"""
    arms = arm_positions()
    s_max = 0.0
    for al in np.arange(0.0, SWING_SEC + 0.01, 1.0):
        d = min(abs(al - a_) for a_ in arms)
        s_max = max(s_max, d * DEG * (R_SEC_ROOT - RIM_W / 2))
    e = R_SEC - (R_SEC_ROOT - RIM_W / 2)
    Mn = Fs * e + Fs * TAN * s_max
    return 6.0 * Mn / (GT * RIM_W ** 2), s_max


def ring_stress(Fb):
    """활 틀: 띠(이 쪽에서 가장 가까운 다리까지 거리만큼 반지름 힘 + 이 힘의 치우침)와 다리.
    다리: 이 힘이 띠를 따라 다리 끝으로 가서 다리를 옆으로 미는 외팔보로 봐요. 곧은 다리가 굽은 다리보다 단단해 더 많이 받으니,
    한 다리가 이 힘을 다 받고 팔 길이를 피벗에서 이골 바닥까지(띠 끝의 실제 높이보다 길게) 잡아 크게 봐요"""
    band_w = WALL + GROW
    s_leg = (RING_HALF - 0.0) * (R_RING_ROOT + band_w / 2)
    e = (R_RING_ROOT + band_w / 2) - R_RING
    Mb = Fb * e + Fb * TAN * s_leg
    sig_b = 6.0 * Mb / (GT * band_w ** 2)
    wmin = 99.0
    for r in np.arange(HUB_R + 2.0, R_RING_TIP - 4.0, 1.0):
        w = [x for x in _arcs(ring_plan(), r) if x < 12.0]
        if w:
            wmin = min(wmin, min(w))
    L = R_RING_ROOT
    sig_l = 6.0 * Fb * math.hypot(1.0, TAN) * L / (GT * wmin ** 2)
    return sig_b, sig_l, wmin, s_leg


@lru_cache(None)
def jaw_strip():
    """다문 자세의 턱 띠: 호 가운데(0, 26)에서 방사선으로 자른 단면(각, 가운데 y, 폭)"""
    jc = jaw_closed_thick()
    out = []
    for ang in np.arange(90.0, 271.0, 2.0):
        a = math.radians(ang)
        ln = LineString([(0.0, 26.0), (80 * math.cos(a), 26.0 + 80 * math.sin(a))])
        x = jc.intersection(ln)
        gs = [g for g in getattr(x, "geoms", [x]) if g.length > 0.2]
        if gs:
            g = max(gs, key=lambda g: g.length)
            if math.hypot(g.centroid.x, g.centroid.y) > HUB_R + 2.5:       # 허브(두꺼운 가운데) 안쪽 단면은 뺀다
                out.append((ang, g.centroid.y, g.length))
    return out


def jaw_stress(N, y_tip):
    """턱 뿌리 굽힘: 끝에 수평 힘 N, 단면(턱 띠 방사선 단면)마다 M = N × (끝 y − 단면 가운데 y), 두께는 턱 몸 10 mm"""
    best = (0.0, 0.0, 0.0)
    t = Z_RB1 - Z_R0
    for ang, yc, w in jaw_strip():
        if yc < y_tip - 2.0 and w > 0.5:
            sig = 6.0 * N * (y_tip - yc) / (t * w * w)
            if sig > best[0]:
                best = (sig, ang, w)
    return best


def post_forces(phi, Fh, Fs, Fb, k=0, extra_peg=0.0):
    """피니언 몸통이 굴대에 거는 힘: 팔 끝 손 힘(둘레 방향), 부채꼴 이 힘, 활 틀 이 힘, 말뚝 힘이 몸통에 걸릴 때
    위·아래 두 닿는 자리의 힘 크기(뉴턴)와 굴대 뿌리 굽힘 모멘트. 반환 (R_top, R_bot, M_base, loads)"""
    z_hand = Z_TIP - 7.5
    z_s, z_b = (Z_SP0 + Z_S1) / 2, (Z_R0 + Z_R1) / 2
    be = (BETA0 + phi + 60.0 * k) * DEG
    hand = (-Fh * math.sin(be), Fh * math.cos(be))
    fs_v = (Fs, -Fs * TAN)                             # 윗쪽 맞물림이 피니언에 거는 힘
    fb_v = (-Fb, Fb * TAN)
    loads = [(hand, z_hand), (fs_v, z_s), (fb_v, z_b)]
    zt, zb = Z_POST, Z_R0
    top = [0.0, 0.0]
    for v, z in loads:
        for i in (0, 1):
            top[i] -= v[i] * (z - zb) / (zt - zb)
    tot = [-sum(v[i] for v, _ in loads) for i in (0, 1)]
    bot = [tot[i] - top[i] for i in (0, 1)]
    rt, rb = math.hypot(*top), math.hypot(*bot)
    Mb = math.hypot(*[sum(v[i] * (z - PL_T) for v, z in loads) for i in (0, 1)])
    return rt, rb, Mb, loads


def post_stress(Mb, rt):
    """굴대(지름 10, 세워 뽑음): 뿌리 단면과 꼬치 구멍이 시작하는 단면"""
    I0 = math.pi * POST_D ** 4 / 64
    s0 = Mb * (POST_D / 2) / I0
    Mh = rt * (Z_POST - POST_BORE_D0)
    d_in = K.FIT_D
    I1 = math.pi * (POST_D ** 4 - d_in ** 4) / 64
    s1 = Mh * (POST_D / 2) / I1
    return s0, s1


def lock_mu(phi, g, Fh, k=0, mu_ref=0.5):
    """끼는 마찰 계수: 손이 낼 수 있는 돌림힘이 베어링 마찰 + 이 미끄럼 마찰을 이길 수 있는 가장 큰 마찰 계수 (가상일: 마찰 일 = 손 일)"""
    T = Fh * R_H
    rt, rb, _, loads = post_forces(phi, Fh, g["Fs"], g["Fb"], k)
    rp = POST_D / 2
    wp = (rt + rb) * rp * 1.0
    # 부채꼴 피벗: 끝 힘과 이 힘의 벡터 합
    ns, nr = g["ns"], g["nr"]
    fs_on_sec = (-g["Fs"], g["Fs"] * TAN)
    rs = math.hypot(-g["N"] * ns[0] + fs_on_sec[0], -g["N"] * ns[1] + fs_on_sec[1])
    fb_on_ring = (g["Fb"], -g["Fb"] * TAN)
    rr = math.hypot(-g["N"] * nr[0] + fb_on_ring[0], -g["N"] * nr[1] + fb_on_ring[1])
    rsk = K.SKEWER_D / 2
    ws = rs * rsk * (SWING_SEC / PHI_MAX)
    wr = rr * rsk * (SWING_RING / PHI_MAX)
    slide_s = (1.0 + SWING_SEC / PHI_MAX) * M * g["Fs"]          # 이가 미끄러지는 길이의 위 한계(이 높이 한 모듈 안) × 힘
    slide_b = (1.0 + SWING_RING / PHI_MAX) * M * g["Fb"]
    tot = wp + ws + wr + slide_s + slide_b
    return (T / tot if tot > 0 else 99.0), dict(post=wp, sec=ws, ring=wr, gear=slide_s + slide_b, R_post=(rt, rb), R_sec=rs, R_ring=rr)


# ═════════════════ 꼬치 위에서 기울기 ═════════════════
TILT_MAX = math.degrees((K.TURN_D - K.SKEWER_D) / (Z_RB1 - Z_R0))     # 구멍 틈 ÷ 받침 길이 (도)


def free_tilt(which, phi, ax, sign, step=0.02):
    """부채꼴(또는 활 틀)을 꼬치 둘레로 기울일 때(ax = 0: x 축 둘레, 1: y 축 둘레) 다른 부품과 겹치기 전 가장 큰 각(도). 구멍 틈 한계 TILT_MAX 까지"""
    st = statics()
    best = 0.0
    e = step
    while e <= TILT_MAX + 1e-9:
        t = (sign * e, 0.0) if ax == 0 else (0.0, sign * e)
        mv = moving(phi, 0, ts=t if which == "sector" else None, tr=t if which == "ring" else None)
        me = [x for x in mv if x[0] == ("부채꼴" if which == "sector" else "활 틀")][0][1]
        hit = False
        for n2, m2 in [x for x in mv if x[1] is not me] + st:
            if inter_vol(me, m2) > 0.01:
                hit = True
                break
        if hit:
            break
        best = e
        e += step
    return best


# ═════════════════ 조립 길 · 손가락 · 쓸 만한 숫자들 ═════════════════
FINGER_D, FINGER_LEN = 16.0, 15.0


def assembly_path():
    """조립 순서대로 새 부품을 앞에서 뒤로 밀어 넣는 길(앞 60 mm 에서 끝까지 2 mm 씩)에서 이미 끼운 부품과 겹침. 반환 (최댓값, 쌍 이름, 단계 수)"""
    st = dict(statics())
    mv = dict(moving(0.0, 0))
    fix = [st["뒤판"], st["바닥판"]]
    sks = [st["피벗 꼬치"], st["아래 꼬치"]]
    plate = [st["받침판"]]
    q1r = [st["아래 고리"]]
    thick = []
    seq = [
        ("받침판", st["받침판"], fix + sks, 0.05),
        ("아래 고리", st["아래 고리"], fix + sks + plate, 0.0),
        ("활 틀", mv["활 틀"], fix + sks + plate + q1r + thick, 0.0),
        ("피니언", mv["피니언"], fix + sks + plate + q1r + thick + [mv["활 틀"]], 0.0),
        ("부채꼴", mv["부채꼴"], fix + sks + plate + q1r + thick + [mv["활 틀"], mv["피니언"]], 0.0),
        ("피벗 고리", st["피벗 고리"], fix + sks + plate + q1r + thick + [mv["활 틀"], mv["피니언"], mv["부채꼴"]], 0.0),
        ("팔", mv["팔"], fix + sks + plate + q1r + thick + [mv["활 틀"], mv["피니언"], mv["부채꼴"], st["피벗 고리"]], 0.15),
        ("굴대 끝 꼬치", st["굴대 끝 꼬치"], fix + sks + plate + q1r + thick + [mv["활 틀"], mv["피니언"], mv["부채꼴"], st["피벗 고리"], mv["팔"]], 0.0),
        ("굴대 고리", st["굴대 고리"], fix + sks + plate + q1r + thick + [mv["활 틀"], mv["피니언"], mv["부채꼴"], st["피벗 고리"], mv["팔"], st["굴대 끝 꼬치"]], 0.0),
        ("손잡이 꼬치", mv["손잡이 꼬치"], fix + sks + plate + q1r + thick + [mv["활 틀"], mv["피니언"], mv["부채꼴"], st["피벗 고리"], mv["팔"], st["굴대 끝 꼬치"], st["굴대 고리"]], 0.0),
    ]
    worst, where = 0.0, ""
    for nm, sol, placed, lat in seq:
        offs = [(0.0, 0.0)] + ([(lat, 0.0), (-lat, 0.0), (0.0, lat), (0.0, -lat)] if lat else [])
        for dz in np.arange(0.0, 60.1, 2.0):
            for dx, dy in offs:
                m = sol.translate((dx, dy, float(dz)))
                for o in placed:
                    v = inter_vol(m, o)
                    if v > worst:
                        worst, where = v, f"{nm}(앞 {dz:g} mm)"
    return worst, where, len(seq)


def finger_scan():
    """손가락(지름 16 mm 원기둥이 손잡이 꼬치 끝 15 mm 를 감쌈)이 손잡이와 함께 도는 것(팔·손잡이 꼬치·피니언 몸통)을 뺀 모든 부품에서 떨어진 가장 가까운 거리,
    꼬치 위로 나온 부분 전체의 가장 가까운 거리. 피니언 몸통은 육각으로 팔과 함께 돌아 손가락과 어긋나 움직이지 않고, 손가락 쪽에서 보면 팔 원판 뒤에 가려져요"""
    dmin, hfree, worst = 9e9, 9e9, ""
    stl = statics()
    for phi in (0.0, 16.0, 32.0, 48.0, 64.0):
        for k in range(6):
            x, y = hand_xy(phi, k)
            finger = _cyl(FINGER_D / 2, Z_TIP - FINGER_LEN, Z_TIP, x, y, 48)
            free = _sk(x, y, Z_ARM1, Z_TIP)
            for nm, m in [(n_, m_) for n_, m_ in moving(phi, k) if n_ not in ("팔", "손잡이 꼬치", "피니언")] + stl:
                d_ = float(finger.min_gap(m, 14.0))
                hfree = min(hfree, float(free.min_gap(m, 14.0)))
                if d_ < dmin:
                    dmin, worst = d_, f"{nm}(축 각 {phi:g}, 방향 {k})"
    return dmin, hfree, worst


def hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if not sec.contains(Point(*xy)) else 0.0


def load_post(loads):
    """굴대가 받는 힘(몸통이 굴대에 거는 위·아래 두 자리의 힘 크기)과 뿌리 굽힘 모멘트. loads = [((fx, fy), z)]"""
    zt, zb = Z_POST, Z_R0
    top = [-sum(v[i] * (z - zb) / (zt - zb) for v, z in loads) for i in (0, 1)]
    tot = [-sum(v[i] for v, _ in loads) for i in (0, 1)]
    bot = [tot[i] - top[i] for i in (0, 1)]
    Mb = math.hypot(*[sum(v[i] * (z - PL_T) for v, z in loads) for i in (0, 1)])
    return math.hypot(*top), math.hypot(*bot), Mb


def forced_cases(g, Fh=10.0):
    """강제로 돌릴 때 굴대에 걸리는 힘: 닫는 쪽(턱이 물건·서로 맞닿은 채 계속 밀기), 여는 쪽(말뚝이 막은 채 계속 당기기), 다 닫힌 뒤(말뚝 뒷받침)
    각 경우 축 각 범위에서 굴대 뿌리 모멘트의 가장 큰 값을 구해요"""
    T = Fh * R_H
    z_hand = Z_TIP - 7.5
    z_s, z_b = (Z_SP0 + Z_S1) / 2, (Z_R0 + Z_R1) / 2
    z_peg = z_b
    out = {}
    worst = (0.0, 0.0, 0.0)
    for phi in np.arange(0.0, 65.0, 4.0):
        for k in range(6):
            be = (BETA0 + phi + 60.0 * k) * DEG
            t_hat = (-math.sin(be), math.cos(be))
            # 닫는 쪽(반시계)
            hand = (Fh * t_hat[0], Fh * t_hat[1])
            fs_v, fb_v = (g["Fs"], -g["Fs"] * TAN), (-g["Fb"], g["Fb"] * TAN)
            rt, rb, Mb = load_post([(hand, z_hand), (fs_v, z_s), (fb_v, z_b)])
            if Mb > worst[0]:
                worst = (Mb, rt, phi)
    out["close"] = worst
    # 여는 쪽: 말뚝이 막음. 몸통 뒤쪽 큰 피니언의 홈이 말뚝을 미는 힘 T / PEG_AT, 위쪽 접선 방향(−x)
    Fp = T / PEG_AT
    worst = (0.0, 0.0, 0.0)
    for k in range(6):
        be = (BETA0 + 60.0 * k) * DEG
        t_hat = (-math.sin(be), math.cos(be))
        hand = (-Fh * t_hat[0], -Fh * t_hat[1])
        peg = (-Fp, 0.0)
        rt, rb, Mb = load_post([(hand, z_hand), (peg, z_peg)])
        if Mb > worst[0]:
            worst = (Mb, rt, k)
    out["open"] = worst
    out["Fp"] = Fp
    return out


@lru_cache(None)
def hex_play():
    """팔 육각 홈 속에서 피니언 몸통을 세워 둔 채 팔이 양쪽으로 돌 수 있는 각(도): 실제 두 입체를 육각 높이에서 잘라 0.05도씩 돌려 겹치기 시작하는 각"""
    zc = (Z_ARM0 + Z_STUB1) / 2
    cut = mf.Manifold.cube((60.0, 60.0, 4.0)).translate((SX - 30.0, SY - 30.0, zc - 2.0))
    pin = pinion_at(0.0) ^ cut
    out = []
    for sg in (1, -1):
        a = 0.0
        while a < 10.0 and inter_vol(arm_at(0.0, 0, play_deg=sg * (a + 0.05)) ^ cut, pin) <= 1e-4:
            a += 0.05
        out.append(a)
    return tuple(out)


def flap_stress(N):
    """턱 끝 날개(다른 조각 쪽으로 앞뒤로 늘린 부분)가 층과 층 사이에서 받는 굽힘(N/mm²): 날개를 세워 뽑아 층이 가로지르니,
    물건 힘 N 이 날개 맨 끝(가장 먼 앞뒤 끝)에 다 걸린다고 크게 보고, 날개가 몸에 붙는 단면(다문 자세 윤곽에서 피벗보다 FLAP_Y 위 부분)으로 재요"""
    cl = Polygon(jaw_closed_pts()).buffer(0).intersection(box(-80, FLAP_Y, 80, 120))
    c = cl.centroid
    pts = np.array(cl.exterior.coords)
    x = pts[:, 0] - c.x
    y = pts[:, 1] - c.y
    cr = x[:-1] * y[1:] - x[1:] * y[:-1]
    Iy = abs(float(np.sum(cr * (x[:-1] ** 2 + x[:-1] * x[1:] + x[1:] ** 2))) / 12.0)
    arm = max(Z_SB0 - Z_JB0, Z_S1 - Z_RB1)
    return N * arm * float(np.max(np.abs(x))) / Iy, cl.area, arm


def skewer_path(g, Fh=10.0):
    """억지로 조일 때(물건을 문 채 손 Fh) 고정된 쪽으로 가는 힘: K10 꼬치·받침판·Q1 꼬치.
    (1) K10 꼬치: 부채꼴·활 틀이 꼬치에 거는 힘(이 힘 + 물건 힘의 합)이 받침판 K10 통 앞(z = Z_RW[1])에서 외팔로 굽혀요.
    (2) 뒤판 앞면: 움직이는 것들이 고정된 쪽에 거는 힘을 모두 더하면 손 힘 하나(손 높이 z_hand)와 같아요. 받침판이 K10·Q1 두 꼬치를 묶어 나눠 받아요.
    (3) 받침판: 굴대 뿌리 모멘트가 판을 굽히는 응력(판 두께 PL_T, 굴대 가운데를 지나 모멘트 축 방향으로 자른 판 폭).
    반환 dict"""
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    z_hand = Z_TIP - 7.5
    z_s, z_b = (Z_SB0 + Z_S1) / 2, (Z_R0 + Z_RB1) / 2
    fs_on_sk = (-g["Fs"] - g["N"] * g["ns"][0], g["Fs"] * TAN - g["N"] * g["ns"][1])
    fb_on_sk = (g["Fb"] - g["N"] * g["nr"][0], -g["Fb"] * TAN - g["N"] * g["nr"][1])
    zb = Z_RW[1]
    m10 = math.hypot(*[fs_on_sk[i] * (z_s - zb) + fb_on_sk[i] * (z_b - zb) for i in (0, 1)])
    m10_alone = math.hypot(*fs_on_sk) * (z_s - zb)              # 활 틀 쪽 힘이 반대로 빼 주는 몫을 빼지 않으면
    m_base = Fh * z_hand
    # 받침판 굽힘: 굴대 뿌리 모멘트(닫는 쪽·여는 쪽 가장 나쁜 것)를 굴대 가운데를 지나는 판 단면이 받아요
    pl = K.D.man_slice(plate_local(), PL_T / 2)
    worst = (0.0, 0.0, 0.0)
    fc = forced_cases(g, Fh)
    for ang in np.arange(0.0, 180.0, 5.0):
        a = math.radians(ang)
        ln = LineString([(SX - 200 * math.cos(a), SY - 200 * math.sin(a)), (SX + 200 * math.cos(a), SY + 200 * math.sin(a))])
        x_ = pl.intersection(ln)
        w = sum(gg.length for gg in getattr(x_, "geoms", [x_]))
        sig = max(fc["close"][0], fc["open"][0]) * 6.0 / (w * PL_T ** 2)
        if sig > worst[0]:
            worst = (sig, w, ang)
    return dict(s10=m10 / zsk, s10_alone=m10_alone / zsk, f_sec=math.hypot(*fs_on_sk), f_ring=math.hypot(*fb_on_sk),
                s_base_half=m_base / 2 / zsk, s_base_all=m_base / zsk, m_base=m_base, s_plate=worst[0], w_plate=worst[1], zsk=zsk)


# ═════════════════ 검사 ═════════════════
def _count_teeth():
    sec = [x for x in _arcs(sector_plan(), R_SEC) if x < 12.0]
    rng = [x for x in _arcs(ring_plan(), R_RING) if x < 4.5]
    return len(sec), len(rng) - 1


def _slice_walls():
    out = {}
    out["받침판"] = K.min_wall(K.D.man_slice(plate_local(), 2.0))
    out["받침판 K10 통"] = K.min_wall(K.D.man_slice(plate_local(), (PL_T + Z_RW[1]) / 2 + 0.3).intersection(Point(OX, OY).buffer(BOSS_R + 1.0, 64)))
    out["굴대(꼬치 구멍 둘레)"] = POST_D / 2 - K.FIT_D / 2
    out["피니언 큰 바퀴(홈·구멍 둘레)"] = K.min_wall(K.D.man_slice(pinion_local(), Z_R0 + 3.0))
    out["피니언 목(비탈)"] = K.min_wall(K.D.man_slice(pinion_local(), Z_CONE0 + 2.0))
    out["피니언 육각 밑동"] = K.min_wall(K.D.man_slice(pinion_local(), Z_STUB1 - 1.0))
    out["부채꼴(구멍 둘레)"] = K.min_wall(K.D.man_slice(sector_local(), (Z_S0 + Z_S1) / 2))
    out["활 틀(구멍 둘레)"] = K.min_wall(K.D.man_slice(ring_local(), (Z_R0 + Z_R1) / 2))
    out["손잡이 팔(윗면 판)"] = K.min_wall(K.D.man_slice(arm_local(), Z_ARM1 - 1.0))
    out["손잡이 팔(육각 홈 둘레)"] = K.min_wall(K.D.man_slice(arm_local(), Z_ARM0 + 2.0))
    out["손잡이 팔 끝 구멍 둘레"] = ARM_PAD - K.FIT_D / 2 if "ARM_PAD" in globals() else 6.0 - K.FIT_D / 2
    out["부채꼴 팔"] = 2 * ARM_HW
    out["부채꼴 테"] = RIM_W
    out["활 틀 띠·다리"] = min(WALL + GROW, ring_stress(1.0)[2])
    out["턱 띠"] = min(w for _, _, w in jaw_strip())
    return out


SLACK_TXT_S, SLACK_TXT_R = 1.0, 0.5       # 학생 글에 적은 턱 끝 헛도는 길이(mm)
HANDLE_FREE_TXT = 8.0                     # 학생 글에 적은 손잡이 헛도는 각(도): 이 틈 + 육각 맞춤 틈


def check():
    rows = []
    t0 = __import__("time").time()
    # 1. 원본 수치
    n_sec, n_gap = _count_teeth()
    g_sm, g_bg = _gears2d()
    r_tip_sm, r_tip_bg = max(math.hypot(*p) for p in g_sm.exterior.coords), max(math.hypot(*p) for p in g_bg.exterior.coords)
    r_rt_sm, r_rt_bg = min(math.hypot(*p) for p in g_sm.exterior.coords), min(math.hypot(*p) for p in g_bg.exterior.coords)
    ok1 = (Z_SM, Z_BG, Z_SEC, Z_RING) == (12, 20, 32, 64) and n_sec == SEC_TEETH and n_gap == RING_GAPS and abs(M - 2.4) < 1e-9 \
        and abs(math.hypot(SX - OX, SY - OY) - 52.8) < 1e-9 and abs(r_tip_sm - (Z_SM * M / 2 + M)) < 0.05 and abs(r_tip_bg - (Z_BG * M / 2 + M)) < 0.05 \
        and abs(r_rt_sm - (Z_SM * M / 2 - DED * M)) < 0.1 and abs(r_rt_bg - (Z_BG * M / 2 - DED * M)) < 0.1 and abs(sector_teeth_deg()[1] - sector_teeth_deg()[0] - 82.5) < 1.0
    rows.append(K.row("원본 잇수·모듈·축 사이 거리 그대로: 작은 피니언 12, 큰 피니언 20, 부채꼴(온 둘레 32 중 이 8개), 활 틀(온 둘레 64 중 이골 13칸), 모듈 2.4, 피벗과 굴대 52.8 mm", ok1,
                      f"윤곽에서 세어 보면 부채꼴 이 {n_sec}개, 활 틀 이골 {n_gap}칸. 모듈 0.048 × 50 = {M:g} mm. 피벗({OX:g}, {OY:g})에서 굴대({SX:g}, {SY:.1f})까지 {math.hypot(SX - OX, SY - OY):.1f} mm = 모듈 × (32 + 12) ÷ 2 = 모듈 × (64 − 20) ÷ 2. "
                      f"작은 피니언 이끝 반지름 {r_tip_sm:.1f}(피치 {Z_SM * M / 2:g} + 모듈), 이뿌리 반지름 {r_rt_sm:.1f}(원본보다 {RFX:g} mm 더 팠어요). 큰 피니언 이끝 {r_tip_bg:.1f}, 이뿌리 {r_rt_bg:.1f}. "
                      f"부채꼴의 이가 난 범위 {sector_teeth_deg()[1] - sector_teeth_deg()[0]:.1f}도(원본 8개 이)"))
    # 2. 자리
    names = [K.name_of(*K.hole(h)) for h in (H_PIV, H_LOW)]
    jaw_ok = abs(tip_faces()[1] - tip_faces()[0] - TIP_H) < 1e-6
    rows.append(K.row("꼬치 자리 K10(피벗)과 Q1(받침판 아래)이 뒤판 구멍 위, 굴대는 받침판이 잡아 줌(구멍 격자 밖이라 한 몸 굴대)", names == [H_PIV, H_LOW] and abs(SY - 57.2) < 1e-9 and jaw_ok,
                      f"피벗 {H_PIV}, 받침판 아래 꼬치 {H_LOW}({LX:g}, {LY:g}). 굴대 자리 ({SX:g}, {SY:.1f})는 구멍 격자 위가 아니어서 받침판에 지름 {POST_D:g} mm 기둥으로 한 몸으로 세웠어요. "
                      f"턱 끝 면 높이 {TIP_H:g} mm(원본 1.5 mm 에서 뭉툭하게)"))
    # 3. 맞물림(실제 윤곽, 축 각 전체 범위)
    phis = [float(p) for p in range(0, 65, 4)]
    fr_s = [free_range("sector", p) for p in phis]
    fr_r = [free_range("ring", p) for p in phis]
    ok3 = all(f is not None and f[0] <= 0.0 <= f[1] for f in fr_s + fr_r)
    ws = [f[1] - f[0] for f in fr_s]
    wr = [f[1] - f[0] for f in fr_r]
    tip_lev = math.hypot(*tip_pts(0.0)[0])
    slack_s, slack_r = min(ws) * DEG * tip_lev, min(wr) * DEG * tip_lev
    rows.append(K.row("기어 맞물림(실제 윤곽, 축 각 0~64도 17자세): 부채꼴·활 틀이 피니언과 겹치지 않고 이 사이 틈이 있음", ok3 and min(ws) > 0.5 and min(wr) > 0.25,
                      f"부채꼴이 이상 자세 둘레로 닿지 않고 움직일 수 있는 각 {min(ws):.2f}~{max(ws):.2f}도(턱 끝에서 {slack_s:.2f}~{max(ws) * DEG * tip_lev:.2f} mm), "
                      f"활 틀 {min(wr):.2f}~{max(wr):.2f}도(턱 끝에서 {slack_r:.2f}~{max(wr) * DEG * tip_lev:.2f} mm). 이상 자세에서 겹침 0(17자세 × 2). "
                      f"이 두께는 반 피치의 {TH_TOOTH:g}배(원본 0.96), 활 틀 이골은 {TH_GAP:g}배(원본 1.04)로 해서 축 놀음에도 안 끼게 했어요"))
    # 4. 축 놀음에도 맞물림(축을 위·아래·좌·우 0.6 mm 옮겨도 걸리지 않는 각이 있음)
    worst_w, none_ = 9.0, 0
    for which in ("sector", "ring"):
        for rel in ((0.6, 0.0), (-0.6, 0.0), (0.0, 0.6), (0.0, -0.6)):
            for p in (0.0, 16.0, 32.0, 48.0, 64.0):
                f = free_range(which, p, rel)
                if f is None or f[1] - f[0] < 0.05:
                    none_ += 1
                else:
                    worst_w = min(worst_w, f[1] - f[0])
    rows.append(K.row("꼬치 놀음(피니언 축이 부채꼴·활 틀 축에 대해 가로세로 0.6 mm 어긋남: 조각 0.3 + 굴대 0.3)에도 이가 끼지 않음", none_ == 0 and worst_w > 0.1,
                      f"4방향 × 5자세 × 2조각에서 모두 걸리지 않고 움직일 수 있는 각이 남음(가장 좁은 곳 {worst_w:.2f}도). 어긋남이 이를 벌리는 쪽이면 이 사이 틈이 커지고 좁히는 쪽이면 줄어요"))
    # 5. 두 턱이 같은 비로 움직임 (맞물림에서 잰 각 + 입체로 잰 턱 끝)
    mid_dev = max(abs((f[0] + f[1]) / 2) for f in fr_s)
    mid_dev_r = max(abs((f[0] + f[1]) / 2) for f in fr_r)
    gaps = [tip_gap(p) for p in phis[:-1]]
    mono = all(gaps[i] > gaps[i + 1] for i in range(len(gaps) - 1))
    xs, xr = [], []
    box_ = mf.Manifold.cube((200.0, 90.0, Z_S1 - Z_JB0 + 2.0)).translate((-100.0, OY + 30.0, Z_JB0 - 1.0))
    for p in (0.0, 32.0, 64.0):
        xs.append((sector_at(p) ^ box_).bounding_box()[3])
        xr.append((ring_at(p) ^ box_).bounding_box()[0])
    drift = max(abs((a + b) / 2) for a, b in zip(xs, xr))
    ratio = (SWING_SEC / SWING_RING)
    rows.append(K.row("두 턱이 같은 비로 움직임(원본: 부채꼴 24도 : 활 틀 20도): 맞물림에서 잰 턱 각과 입체로 잰 턱 끝 틈이 축 각에 따라 줄고 다 닫을 때 동시에 맞닿음",
                      mid_dev < 0.7 and mid_dev_r < 0.4 and mono and abs(gaps[0] - tip_gap(0.0)) < 1e-9 and tip_gap(PHI_MAX) < 0.3,
                      f"축 17자세에서 맞물림 틈 가운데로 본 부채꼴 각이 이상값(−24 × 비)과 {mid_dev:.2f}도, 활 틀이 {mid_dev_r:.2f}도 이내. 두 턱 끝 틈(입체로 잰 가장 가까운 거리): 벌렸을 때 {tip_gap(0.0):.1f} mm, 32도 {tip_gap(32.0):.1f}, 60도 {tip_gap(60.0):.1f}, 다 닫으면 {tip_gap(PHI_MAX):.2f} mm(이 틈 0.1 + 0.1). "
                      f"왼쪽 턱 {SWING_SEC:g}도, 오른쪽 턱 {SWING_RING:g}도 돌아 속도 비는 늘 {ratio:.2f} 대 1이에요. 두 턱이 거울처럼 같은 각은 아니고(원본 그대로), 그래서 벌린 자세에서 틈 가운데가 {'왼쪽' if xs[0] + xr[0] < 0 else '오른쪽'} 턱 쪽으로 {abs(xs[0] + xr[0]) / 2:.1f} mm 치우치고 다 닫으면 {abs(xs[2] + xr[2]) / 2:.2f} mm 예요"))
    # 6. 멈춤
    sa = stop_angles()
    jaws = [stop_angles(d)["jaw"] for d in ((0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3))]
    dis_s, dis_r = disengage_angles()
    ok6 = sa["jaw"] < sa["slot"] - 2.0 and max(jaws) < sa["slot"] - 2.0 and -5.0 < sa["open"] <= 0.0 and 62.0 < min(jaws) and abs(dis_s) > abs(sa["open"]) + 30 and sa["jaw"] + 30 < dis_r
    rows.append(K.row("멈춤: 다 닫으면 두 턱 끝이 먼저 맞닿고(말뚝 홈 끝은 그 뒤), 다 벌리면 말뚝이 홈 끝에 걸려 서며, 두 멈춤 모두 이가 빠지기 한참 전", ok6,
                      f"입체로 겹침 0.01 세제곱 mm 를 넘는 첫 각: 두 턱 끝 맞닿음 축 각 {sa['jaw']:.1f}도(조각 놀음 0.3 mm 로 {min(jaws):.1f}~{max(jaws):.1f}도), 말뚝이 닫는 쪽 홈 끝에 걸림 {sa['slot']:.1f}도(뒷받침), "
                      f"벌린 쪽 말뚝이 홈 끝에 걸림 {sa['open']:.1f}도(벌린 자세에서 {abs(sa['open']):.1f}도 더 갈 수 있어요). 멈춤이 없다면 이가 빠지는 각: 벌리는 쪽 {dis_s:.0f}도(부채꼴), 닫는 쪽 {dis_r:.0f}도(활 틀)"))
    # 7. 입체 겹침(이상 자세, 육각 방향 6가지)
    poses = [(float(p), 0) for p in range(0, 65, 8)] + [(float(p), k) for p in (0, 32, 64) for k in range(1, 6)]
    bad, wv, cnt = overlaps(poses)
    rows.append(K.row(f"부품 쌍마다 따로 겹침 0.01 세제곱 mm 이하(부채꼴·활 틀·피니언 몸통·팔·손잡이 꼬치 ↔ 서로·꼬치·고리·받침판·뒤판·바닥판, {len(poses)}자세, 팔 육각 방향 6가지 포함)".replace("↔", "와"), not bad,
                      "; ".join(bad[:5]) if bad else f"{cnt}쌍을 입체로 재어 겹친 부피 최대 {wv:.5f} 세제곱 mm"))
    # 8. 꼬치 놀음 겹침
    pats = [(0.3, 0.3, -0.3), (-0.3, -0.3, 0.3), (0.3, -0.1, 0.3), (-0.1, 0.3, -0.3), (0.3, -0.1, -0.3), (-0.1, 0.3, 0.3), (0.0, 0.0, 0.3)]
    bad8, w8, c8, n8 = [], 0.0, 0, 0
    for p in (0.0, 32.0, 60.0):
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            for a, b, c in pats:
                b_, w_, cn = overlaps([(p, 0)], ds=(d[0] * a, d[1] * a), dr=(d[0] * b, d[1] * b), dp=(d[0] * c, d[1] * c), settle_on=True)
                bad8 += b_
                w8, c8, n8 = max(w8, w_), c8 + cn, n8 + 1
    rows.append(K.row("꼬치 놀음 0.3 mm 포함(조각이 뒤판 구멍 기준 가로세로 0.3 mm 어긋남: 꼬치가 구멍 안에서 0.1 + 조각이 꼬치 둘레에서 0.2)에서도 겹침 0.01 세제곱 mm 이하", not bad8,
                      "; ".join(bad8[:4]) if bad8 else f"3자세 × 4방향 × 7가지 어긋남 = {n8}자세, {c8}쌍에서 겹침 최대 {w8:.5f} 세제곱 mm(이 맞물림은 이 사이 틈 안에서 가장 가까운 걸리지 않는 각으로 놓고 재었어요)"))
    # 9. 기울기(구멍 틈 ÷ 받침 길이)
    ft = {}
    for which in ("sector", "ring"):
        ft[which] = min(free_tilt(which, p, ax, sg, 0.25) for p in (0.0, 56.0) for ax in (0, 1) for sg in (1, -1))
    ep = TILT_MAX
    bad9, w9, c9 = [], 0.0, 0
    for p in (0.0, 32.0, 56.0):
        for kw in ([dict(ts=(sx * ep, 0.0)) for sx in (1, -1)] + [dict(ts=(0.0, sy * ep)) for sy in (1, -1)] + [dict(tr=(sx * ep, 0.0)) for sx in (1, -1)]
                   + [dict(tr=(0.0, sy * ep)) for sy in (1, -1)] + [dict(ts=(sx * ep, 0.0), tr=(-sx * ep, 0.0)) for sx in (1, -1)]
                   + [dict(ts=(sx * ep, 0.0), tr=(sx * ep, 0.0)) for sx in (1, -1)] + [dict(ts=(0.0, ep), tr=(0.0, -ep)), dict(ts=(0.0, -ep), tr=(0.0, ep))]):
            b_, w_, cn = overlaps([(p, 0)], **kw)
            bad9 += b_
            w9, c9 = max(w9, w_), c9 + cn
    t_ = math.tan(ep * DEG)
    reach_s, reach_r = R_SEC + M, R_RING_ROOT
    z_teeth_s = GT - reach_s * t_ - 0.5
    z_teeth_r = GT - reach_r * t_ - 0.5
    z_tip = (Z_S1 - Z_JB0) - 2 * tip_faces()[1] * t_
    rows.append(K.row(f"꼬치 위 기울기: 구멍 틈 ÷ 받침 길이 = {K.TURN_D - K.SKEWER_D:.2f} ÷ {Z_RB1 - Z_R0:g} = {t_:.3f}(약 {ep:.1f}도)까지 기울어도 닿지 않고, 이와 턱 끝이 앞뒤로 어긋나 엇갈리지 않음", not bad9 and ft["sector"] >= ep - 0.3 and ft["ring"] >= ep - 0.3 and z_teeth_s > 3.0 and z_teeth_r > 2.0 and z_tip > 14.0,
                      f"부채꼴·활 틀을 x·y 축 둘레 양쪽으로 {ep:.2f}도(둘이 같은 방향·반대 방향 포함) 기울인 {c9}쌍 겹침 최대 {w9:.5f} 세제곱 mm(닿는 곳 없음). 0.25도씩 올려 보면 부채꼴 {ft['sector']:.2f}도, 활 틀 {ft['ring']:.2f}도까지 닿지 않아요(구멍 틈 한계 {ep:.2f}도에서도 겹침 0). "
                      f"기울어서 이가 어긋나는 앞뒤 길이: 부채꼴 이끝에서 {reach_s * t_:.1f} mm, 활 틀 이 {reach_r * t_:.1f} mm 라 이 두께 {GT:g} mm 중 맞물리는 폭이 부채꼴 {GT - reach_s * t_:.1f}, 활 틀 {GT - reach_r * t_:.1f} mm 남음. "
                      f"턱 끝 두께 {Z_S1 - Z_JB0:.1f} mm 중 양쪽이 가장 나쁘게 서로 엇갈려도 마주 보는 두께 {z_tip:.1f} mm 남음(턱 끝 {tip_faces()[1]:.0f} mm 위에서 기울기 {t_:.3f}). 활 틀 뒤는 받침판의 K10 통이 받쳐요"))
    # 10. 조립 길
    wa, wh, na = assembly_path()
    rows.append(K.row("조립 길(입체): 받침판 → 고리 → 활 틀 → 피니언 → 부채꼴 → 고리 → 팔 → 굴대 꼬치·고리 → 손잡이를 앞에서 뒤로 밀어 넣는 길에 걸리는 데 없음".replace("→", "다음"), wa <= 0.01,
                      f"{na}단계 모두 앞 60 mm 에서 끝까지 2 mm 씩 밀며(작은 어긋남 포함) 이미 끼운 부품과 겹침 최대 {wa:.4f} 세제곱 mm"))
    # 11. 물건 집기
    phi_e = solve_gap(10.0)
    ge = grip(phi_e, 10.0)
    g64 = grip(PHI_MAX, 10.0)
    Mb_c = forced_cases(ge)
    rows.append(K.row("물건 집기(두께 10 mm 쯤, 가운데 턱 끝 맞닿는 면): 손잡이 10 뉴턴 → 턱 끝이 조이는 힘을 가상일로 재고 이뿌리·팔·테 힘이 합쳐서 손 돌림힘과 같음", abs(ge["Fs"] * Z_SM * M / 2 + ge["Fb"] * Z_BG * M / 2 - 10.0 * R_H) < 1e-6 and 5.0 < ge["N"] < 12.0,
                      f"두 턱 끝 틈이 10 mm 가 되는 축 각 {phi_e:.1f}도(입체로 잰 값). 손이 손잡이를 접선 방향으로 10 뉴턴 밀면 돌림힘 {10.0 * R_H:.0f} 뉴턴밀리미터. 턱 끝 면(가운데가 피벗에서 {tip_lev:.1f} mm)은 한쪽당 {ge['N']:.2f} 뉴턴으로 조여요(턱 끝 두 면이 닿는 자세는 {g64['N']:.2f} 뉴턴: 같아요, 턱이 닫히는 속도 비가 늘 같아서). "
                      f"이 힘으로 부채꼴 이가 받는 힘 {ge['Fs']:.2f} 뉴턴(반지름 {R_SEC:g}에서 접선), 활 틀 이가 받는 힘 {ge['Fb']:.2f} 뉴턴(반지름 {R_RING:g})이고 작은·큰 피니언에 걸리는 돌림힘의 합 {ge['Fs'] * Z_SM * M / 2 + ge['Fb'] * Z_BG * M / 2:.0f} 뉴턴밀리미터가 손 돌림힘과 같아요"))
    # 12. 응력
    lim_t = SIG_TOOTH
    eff = dict(pin_s=GT - reach_s * t_ - 0.5, pin_b=GT - reach_r * t_ - 0.5, sec=GT - reach_s * t_ - 0.5, ring=GT - reach_r * t_ - 0.5)
    ts_ = {}
    for key, F in (("pin_s", ge["Fs"]), ("pin_b", ge["Fb"]), ("sec", ge["Fs"]), ("ring", ge["Fb"])):
        sg, tt, hh = tooth_stress(F, key)
        ts_[key] = (sg * GT / eff[key], tt, hh, sg)
    arm_s = arm_scan(ge["Fs"])
    rim_s, s_rim = rim_stress(ge["Fs"])
    band_s, leg_s, wleg, s_leg = ring_stress(ge["Fb"])
    y0_, y1_ = tip_faces()
    jaw_s = jaw_stress(ge["N"], (y0_ + y1_) / 2)
    flap_s = flap_stress(ge["N"])
    ok12 = all(v[0] < lim_t for v in ts_.values()) and arm_s[0] < SIG_PLANE and rim_s < SIG_PLANE and band_s < SIG_PLANE and leg_s < SIG_PLANE and jaw_s[0] < SIG_PLANE \
        and flap_s[0] < SIG_UP
    rows.append(K.row("손 10 뉴턴에서 이뿌리·부채꼴 팔과 테·활 틀 띠와 다리·턱 뿌리의 굽힘 응력이 15 메가파스칼(N/mm²) 아래(눕혀 뽑아 층과 나란히 굽음), 층이 가로지르는 턱 끝 날개는 10 아래".replace("(N/mm²)", ""), ok12,
                      f"이뿌리(이 두께 안 두께 {GT:g}보다 기울어 맞물리는 폭 {min(eff.values()):.1f} mm 까지 줄여서 더한 값): 작은 피니언 {ts_['pin_s'][0]:.1f}, 큰 피니언 {ts_['pin_b'][0]:.1f}, 부채꼴 {ts_['sec'][0]:.1f}, 활 틀 {ts_['ring'][0]:.1f}(뿌리 단면 폭 {ts_['pin_s'][1]:.1f}·{ts_['pin_b'][1]:.1f}·{ts_['sec'][1]:.1f}·{ts_['ring'][1]:.1f} mm, 이 높이 {ts_['pin_s'][2]:.1f} mm). "
                      f"부채꼴 팔(허브에서 {arm_s[1]:.0f} mm 자리의 단면, 폭 6 두 개) {arm_s[0]:.1f}, 테(가장 가까운 팔에서 {s_rim:.0f} mm 떨어진 접촉까지) {rim_s:.1f}, 활 틀 띠(다리까지 {s_leg:.0f} mm) {band_s:.1f}, "
                      f"활 틀 다리(이 힘 전부가 한 다리 끝에 걸리고 팔 길이를 피벗에서 이골 바닥까지 {R_RING_ROOT:.0f} mm 로 크게 잡음, 폭 {wleg:.1f} mm) {leg_s:.1f}, 턱 뿌리(턱 띠 방사 단면 {jaw_s[2]:.1f} mm 폭, 끝 힘 {ge['N']:.1f} 뉴턴) {jaw_s[0]:.1f} 메가파스칼. 허용 {lim_t:g}. "
                      f"층이 가로지르는 턱 끝 날개(앞뒤로 {flap_s[2]:g} mm 늘린 부분, 붙은 넓이 {flap_s[1]:.0f} 제곱 mm)에 물건 힘이 맨 끝에 다 걸려도 층 사이 굽힘 {flap_s[0]:.2f}(허용 {SIG_UP:g})"))
    # 13. 세워 뽑은 굴대·말뚝, 강제로 돌릴 때
    r_close, r_open, Fp = Mb_c["close"], Mb_c["open"], Mb_c["Fp"]
    s_close = post_stress(r_close[0], r_close[1])
    s_open = post_stress(r_open[0], r_open[1])
    z_peg_mid = (Z_R0 + Z_R1) / 2
    peg_sig = Fp * (z_peg_mid - PL_T) / (math.pi * (2 * PEG_R) ** 3 / 32)
    Tn = 10.0 * R_H
    stub_tau = Tn * (HEX_AF / 2) / (math.pi / 2 * ((HEX_AF / 2) ** 4 - BORE_R ** 4))
    rows.append(K.row("세워 뽑은 굴대·말뚝: 손 10 뉴턴(닫는 쪽 물건을 조일 때, 여는 쪽 말뚝에 걸린 채 계속 당길 때)에서 굴대 뿌리·구멍 시작 단면·말뚝 뿌리 응력이 10 메가파스칼 아래", max(s_close + s_open + (peg_sig,)) < SIG_UP,
                      f"굴대(지름 {POST_D:g} mm, 높이 {Z_POST - PL_T:g}): 손 힘 10 뉴턴이 꼬치 끝 15 mm 가운데(앞 {Z_TIP - 7.5:g} mm)에 걸리고 이가 미는 힘이 몸통 앞뒤에 걸려, 닫는 쪽 가장 나쁜 자세(축 각 {r_close[2]:.0f}도)에서 뿌리 모멘트 {r_close[0]:.0f} 뉴턴밀리미터 → 뿌리 {s_close[0]:.1f}, 꼬치 구멍 시작 단면 {s_close[1]:.1f} 메가파스칼. "
                      f"여는 쪽(말뚝이 막고 손이 10 뉴턴으로 계속 당김): 말뚝 힘 {Fp:.1f} 뉴턴({Tn:.0f} ÷ 말뚝 반지름 {PEG_AT:g}) + 손 힘으로 뿌리 모멘트 {r_open[0]:.0f} → 뿌리 {s_open[0]:.1f}, 구멍 시작 {s_open[1]:.1f}. "
                      f"말뚝(지름 {2 * PEG_R:g}, 홈이 닿는 높이는 판 앞면 위 {z_peg_mid - PL_T:.1f} mm) 뿌리 {peg_sig:.1f}. 거꾸로(시계 방향, 벌리는 쪽)로 계속 돌리면 말뚝이 막고 돌림힘은 말뚝이 받으니 이는 힘을 거의 안 받아요(이가 받는 힘의 방향만 반대이고 크기는 닫을 때와 같거나 작아요). "
                      f"육각 밑동(홈이 막는 돌림힘 {Tn:.0f})의 비틀림 전단 응력 {stub_tau:.2f} 메가파스칼. 허용 {SIG_UP:g}(굴대는 손 약 {10.0 * SIG_UP / max(s_close[0], s_open[0]):.0f} 뉴턴까지)"))
    # 13b. 고정된 쪽(K10·Q1 꼬치, 받침판)
    sp = skewer_path(ge)
    SIG_BAMBOO = 35.0
    rows.append(K.row("물건을 문 채 손 10 뉴턴으로 억지로 조일 때 고정된 쪽: K10 꼬치 굽힘·두 꼬치 뿌리 굽힘이 35 이하, 받침판 굽힘이 15 아래, 돌리는 힘으로는 받침판·꼬치를 앞으로 뽑는 힘이 없음",
                      sp["s10"] <= SIG_BAMBOO and sp["s10_alone"] <= SIG_BAMBOO and sp["s_base_half"] <= SIG_BAMBOO and sp["s_plate"] < SIG_PLANE,
                      f"(1) 부채꼴이 K10 꼬치를 미는 힘 {sp['f_sec']:.1f} 뉴턴(이 힘 + 물건 힘), 활 틀이 미는 힘 {sp['f_ring']:.1f} 뉴턴이 받침판 K10 통 앞({Z_RW[1]:g} mm)에서 외팔로 꼬치를 굽혀 {sp['s10']:.1f}"
                      f"(활 틀 힘이 반대쪽이라 빼 주는 몫을 빼도 {sp['s10_alone']:.1f}). "
                      f"(2) 움직이는 부품이 고정된 쪽에 거는 힘을 모두 더하면 손 힘 10 뉴턴이 손 높이({Z_TIP - 7.5:g} mm)에 걸린 것과 같아 뒤판 앞면에서 {sp['m_base']:.0f} 뉴턴밀리미터예요. "
                      f"받침판이 K10 통(길이 {Z_RW[1]:g} mm)과 Q1 구멍으로 두 꼬치를 묶어 나눠 받으면 꼬치마다 {sp['s_base_half']:.1f}(받침판 면이 뒤판을 눌러 받치는 몫은 빼지 않았어요. 한 꼬치가 다 받는다고 치면 {sp['s_base_all']:.1f}). "
                      f"(3) 굴대 뿌리 모멘트(닫는 쪽·여는 쪽 중 큰 것)가 받침판(두께 {PL_T:g})을 굽히는 응력은 굴대 가운데를 지나는 가장 좁은 판 폭 {sp['w_plate']:.0f} mm 로 잡아도 {sp['s_plate']:.1f}. "
                      f"(4) 손잡이는 둘레 방향으로 밀어 돌리니 앞뒤 힘이 없고, 이·말뚝의 힘도 모두 뒤판과 나란해서 받침판을 앞으로 뽑는 힘이 생기지 않아요(받침판은 K10 통이 꼬치를 8 mm 꼭 감싸고 Q1 은 고리가 막아요). 꼬치 단면 계수 {sp['zsk']:.1f}"))
    # 14. 끼임
    mus, mu_free = [], []
    for p in (0.0, 16.0, 32.0, 48.0, 64.0):
        gp = grip(p, 10.0)
        mus.append(lock_mu(p, gp, 10.0)[0])
        mu_free.append(lock_mu(p, dict(N=0.0, Fs=0.0, Fb=0.0, ns=gp["ns"], nr=gp["nr"]), 10.0)[0])
    d_lock = lock_mu(32.0, grip(32.0, 10.0), 10.0)[1]
    rows.append(K.row("끼임: 손 10 뉴턴이 이길 수 있는 마찰이 0.5 의 1.4배(0.7) 이상 — 이 마찰에서 끼는 마찰 계수를 재요", min(mus) >= 0.7 and min(mu_free) >= 0.7,
                      f"가상일(손 일 = 베어링·이 미끄럼 마찰 일)로 손 10 뉴턴이 마찰을 이길 수 있는 가장 큰 마찰 계수: 턱이 10 mm 물건을 조일 때 {min(mus):.2f}~{max(mus):.2f}, 빈 손으로 돌릴 때 {min(mu_free):.2f}~{max(mu_free):.2f}(축 각 0~64도 5자세). "
                      f"32도 자세 마찰 일 비중(굴대 {d_lock['post']:.0f}, 부채꼴 피벗 {d_lock['sec']:.0f}, 활 틀 피벗 {d_lock['ring']:.0f}, 이 미끄럼 {d_lock['gear']:.0f}, 합산 대비 손 {10.0 * R_H:.0f} 뉴턴밀리미터). 마찰 0.5 일 때 손은 약 {10.0 * 0.5 / min(mus):.1f} 뉴턴이면 돌려요"))
    # 15. 손잡이
    dmin, hfree, wf = finger_scan()
    hr = hole_r(arm_local(), Z_HOLE + 2.0, pol(R_H, BETA0 * DEG))
    zmax_other = max(m_.bounding_box()[5] for n_, m_ in statics() + moving(0.0, 0, hand=False) if n_ not in ("뒤판", "바닥판"))
    rows.append(K.row("손잡이: 구멍이 굴대에서 18 mm 이상, 모든 부품보다 앞, 끝이 뒤판 앞 60 mm 이내, 8 mm 이상 물림, 손가락(지름 16 mm 원기둥이 끝 15 mm 를 감쌈)이 손잡이와 함께 도는 팔·피니언 몸통을 뺀 모든 부품·뒤판·바닥판에서 12 mm 이상(축 각 5자세 × 육각 방향 6가지)",
                      R_H >= 18 and Z_TIP > zmax_other and Z_TIP <= 60 and HAND_BITE >= 8 and dmin >= 12 and hfree >= 3 and abs(hr - K.FIT_D / 2) < 0.06,
                      f"손잡이 자리가 굴대에서 {R_H:g} mm, 꼬치 {HAND_LEN} mm 중 {HAND_BITE:g} mm 가 팔 구멍(지름 {2 * hr:.2f}, 꼭 낌)에 물리고 끝은 뒤판 앞 {Z_TIP:g} mm(다른 부품 가장 앞 {zmax_other:.1f} mm). "
                      f"손가락 원기둥(뒤판 앞 {Z_TIP - FINGER_LEN:g}~{Z_TIP:g} mm)이 가장 가까운 부품({wf})에서 {dmin:.1f} mm, 꼬치가 팔 위로 나온 {Z_TIP - Z_ARM1:g} mm 전체로는 {hfree:.1f} mm 이상. "
                      f"피니언 몸통은 팔과 육각으로 함께 돌아 손가락과 어긋나 움직이지 않고, 손가락에 가장 가까운 육각 기둥은 팔 원판 속에 가려져 있어 뺐어요"))
    # 16. 구멍·끼움
    hh = {"피벗 구멍 부채꼴(도는)": (hole_r(sector_local(), (Z_S0 + Z_S1) / 2, (0, 0)), K.TURN_D / 2),
          "피벗 구멍 활 틀(도는)": (hole_r(ring_local(), (Z_R0 + Z_R1) / 2, (0, 0)), K.TURN_D / 2),
          "받침판 피벗 구멍(꼭 낌)": (hole_r(plate_local(), 2.0, (OX, OY)), K.FIT_D / 2),
          "받침판 K10 통 구멍(꼭 낌)": (hole_r(plate_local(), (PL_T + Z_RW[1]) / 2, (OX, OY)), K.FIT_D / 2),
          "받침판 아래 구멍(꼭 낌)": (hole_r(plate_local(), 2.0, (LX, LY)), K.FIT_D / 2),
          "굴대 꼬치 구멍(꼭 낌)": (hole_r(plate_local(), Z_POST - 3.0, (SX, SY)), K.FIT_D / 2),
          "팔 천장 구멍(도는)": (hole_r(arm_local(), Z_ARM1 - 1.0, (0, 0)), K.TURN_D / 2),
          "손잡이 구멍(꼭 낌)": (hr, K.FIT_D / 2)}
    ok16 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hh.values())
    bore_r = hole_r(pinion_local(), Z_R0 + 3.0, (0, 0))
    hex_gap = (HEX_AF + 2 * HEX_PLAY - HEX_AF) / 2
    peg_gap = SLOT_PLAY
    rows.append(K.row("꼬치·굴대·말뚝·육각이 구멍에 들어감(부품을 잘라 구멍을 따로 잼): 꼭 끼는 곳과 도는 곳 지름이 맞음", ok16 and abs(bore_r - BORE_R) < 0.06,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hh.items()) + f" — 꼬치 지름 {K.SKEWER_D:g}. 피니언 몸통 구멍 지름 {2 * bore_r:.2f}(굴대 {POST_D:g}, 한쪽 틈 {BORE_R - POST_D / 2:.2f}), 육각 홈 한쪽 틈 {hex_gap:g}, 말뚝 홈 한쪽 틈 {peg_gap:g}"))
    # 17. z 쌓기
    gaps_z = [Z_RW[0] - PL_T, Z_R0 - Z_RW[1], Z_SB0 - Z_RB1, Z_RPIV[0] - Z_S1, 0.5, Z_RPOST[0] - Z_ARM1, Z_SOCK - Z_STUB1]
    out_p, out_l, out_q = SK_PIV[2] - Z_RPIV[1], SK_LOW[2] - Z_RLOW[1], SK_POST[2] - Z_RPOST[1]
    bore_depth = Z_POST - POST_BORE_D0
    ok17 = all(0.3 - 1e-9 <= g_ <= 1.0 + 1e-9 for g_ in (gaps_z[1], gaps_z[2], gaps_z[3], gaps_z[5], gaps_z[6])) and gaps_z[0] < 1e-9 \
        and all(4.0 <= o <= 7.0 for o in (out_p, out_l, out_q)) and abs(bore_depth - 14.0) < 1e-9 and SK_POST[1] == POST_BORE_D0 and SK_POST[2] - SK_POST[1] == SK_POST[0] \
        and SK_PIV[2] - SK_PIV[1] == SK_PIV[0] and SK_LOW[2] - SK_LOW[1] == SK_LOW[0] and SK_PIV[1] <= -K.BOARD_T - 1.0 and SK_LOW[1] <= -K.BOARD_T - 1.0 and (Z_RB1 - Z_R0) >= 9.9 and (Z_S1 - Z_SB0) >= 9.9
    rows.append(K.row("앞뒤(z) 쌓기와 꼬치: 조각 사이 틈 0.3~1 mm, 받침(꼬치 감싸는 길이) 약 10 mm, 꼬치가 고리 앞으로 5 mm 안팎 나오고 뒤판 뒤로 2 mm 나옴", ok17,
                      f"받침판 {0:g}~{PL_T:g}(K10 통은 {Z_RW[1]:g} 까지 한 몸), 활 틀 조각 {Z_R0:g}~{Z_RB1:g}(받침 {Z_RB1 - Z_R0:g}), 부채꼴 조각 {Z_SB0:g}~{Z_S1:g}(받침 {Z_S1 - Z_SB0:g}), 피벗 고리 {Z_RPIV[0]:g}~{Z_RPIV[1]:g}; 틈 {gaps_z[1]:g}·{gaps_z[2]:g}·{gaps_z[3]:g} mm. "
                      f"피니언 몸통 {Z_R0:g}~{Z_STUB1:g}(뒤 틈 0.5 mm, 굴대 단), 팔 {Z_ARM0:g}~{Z_ARM1:g}, 굴대 고리 {Z_RPOST[0]:g}~{Z_RPOST[1]:g}(팔과 틈 {gaps_z[5]:g}). "
                      f"꼬치 끝이 고리 앞으로: 피벗 {out_p:.1f}, 아래 꼬치 {out_l:.1f}, 굴대 끝 {out_q:.1f} mm. 뒤로: 피벗·아래 꼬치 뒤끝 z {SK_PIV[1]:g}(뒤판 뒷면 {-K.BOARD_T:g} 보다 {-K.BOARD_T - SK_PIV[1]:g} mm). 굴대 구멍 깊이 {bore_depth:g}"))
    # 18. 꼬치 길이
    ok18 = all(s["len"] % 5 == 0 and s["len"] != 10 for s in SKEWERS) and max(SK_PIV[2], SK_LOW[2], SK_POST[2], Z_TIP) <= 60 and Z_JB1 - Z_JB0 > 0
    rows.append(K.row("꼬치 길이 5 mm 단위(10 mm 없음), 모두 뒤판 앞 60 mm 이내", ok18, ", ".join(f"{s['len']} mm × {s['count']}" for s in SKEWERS) + f"; 가장 앞 {max(SK_PIV[2], SK_LOW[2], SK_POST[2], Z_TIP):g} mm"))
    # 19. 살 두께, 팔 뻗음
    wl = _slice_walls()
    jaw_len = math.hypot(*tip_pts(PHI_MAX)[0])
    rows.append(K.row("살 두께 2 mm 이상, 턱 길이(뻗은 팔 길이)가 60 mm 이하", min(v for v in wl.values() if v is not None) >= K.MIN_WALL and jaw_len <= 60.0,
                      ", ".join(f"{k} {v:.1f}" for k, v in wl.items() if v is not None) + f" mm. 턱은 피벗에서 끝까지 {jaw_len:.1f} mm(권장 40 mm 보다 길지만 턱 뿌리 응력 {jaw_s[0]:.1f} 메가파스칼, 앞뒤 두께 10~20 mm), 활 틀 다리는 양끝이 띠와 허브에 이어진 버팀이에요"))
    # 20. 출력
    rep, okp = [], True
    for p_ in PARTS:
        tm = K.to_mesh(p_["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        okp &= a < 40.0
        rep.append(f"{p_['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면이 거의 없음)", okp, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p_["file"][4:-4]: _watertight(p_["make"]()) for p_ in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sz = []
    for p_ in PARTS:
        b = p_["make"]().bounding_box()
        sz.append((p_["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z_) < 1e-6 for _, s, z_ in sz), ", ".join(f"{n_} {s:.0f}" for n_, s, _ in sz) + " mm"))
    # 21. 무대 안
    xs0, xs1, ys0, ys1 = 1e9, -1e9, 1e9, -1e9
    for p in (0.0, 32.0, 64.0):
        for nm, m in moving(p, 0) + statics():
            if nm in ("뒤판", "바닥판"):
                continue
            b = m.bounding_box()
            xs0, xs1, ys0, ys1 = min(xs0, b[0]), max(xs1, b[3]), min(ys0, b[1]), max(ys1, b[4])
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", ys0 > K.BASE_TOP and xs0 > K.BOARD_X[0] and xs1 < K.BOARD_X[1] and ys1 < K.BOARD_Y[1],
                      f"가로 {xs0:.0f}~{xs1:.0f}(뒤판 {K.BOARD_X[0]:.0f}~{K.BOARD_X[1]:.0f}), 세로 {ys0:.0f}~{ys1:.0f}(바닥판 위 {K.BASE_TOP:g}, 뒤판 위 {K.BOARD_Y[1]:g})"))
    # 22. 덜컥거림
    slack_tip = (slack_s + slack_r)
    hp = hex_play()
    h_teeth = max(min(ws) / (SWING_SEC / PHI_MAX), min(wr) / (SWING_RING / PHI_MAX))
    h_free = h_teeth + hp[0] + hp[1]
    rows.append(K.row("방향을 바꿀 때 덜컥거림이 작고 학생 글과 맞음: 이 사이 틈만큼 두 턱이 따로 헛도는 길이가 3 mm 이하, 손잡이가 헛도는 각(이 틈 + 육각 맞춤 틈)이 학생 글과 같음",
                      slack_tip <= 3.0 and abs(slack_s - SLACK_TXT_S) < 0.35 and abs(slack_r - SLACK_TXT_R) < 0.35 and abs(h_free - HANDLE_FREE_TXT) < 1.0,
                      f"턱 끝에서 부채꼴 {slack_s:.2f} mm, 활 틀 {slack_r:.2f} mm(이 사이 틈이 가장 좁은 자세 기준). 합 {slack_tip:.2f} mm. 학생 글에는 약 {SLACK_TXT_S:g} mm 와 약 {SLACK_TXT_R:g} mm 로 적었어요. "
                      f"손잡이 쪽: 이 틈 때문에 피니언이 {h_teeth:.1f}도(부채꼴 쪽. 활 틀 쪽은 {min(wr) / (SWING_RING / PHI_MAX):.1f}도), 팔 육각 홈 속에서 팔이 양쪽으로 {hp[0]:.2f}·{hp[1]:.2f}도(실제 두 입체를 돌려 잼) 헛돌아 "
                      f"방향을 바꾸면 손잡이가 모두 {h_free:.1f}도(손잡이 자리에서 {h_free * DEG * R_H:.1f} mm) 헛돈 뒤 두 턱이 다 움직여요. 학생 글에는 약 {HANDLE_FREE_TXT:g}도"))
    # 23. 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    bad_sym = [t_ for t_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤") if any(t_ in x for x in texts)]
    import re
    cut = GUIDE["steps"][0]
    ok_cut = all(re.search(rf"{s['len']} mm {s['count']}개", cut) for s in SKEWERS)
    rows.append(K.row("학생 글: 기호(화살표·곱셈·지름·도·퍼센트 등)와 mm 세제곱 같은 단위가 없고, 꼬치 자르는 글이 SKEWERS 와 같음, 단계 수 5~9", not bad_sym and ok_cut and 5 <= len(GUIDE["steps"]) <= 9,
                      f"기호 {'없음' if not bad_sym else bad_sym}. 꼬치 자르기 글 {cut[:40]}… 단계 {len(GUIDE['steps'])}개"))
    rows.append(K.row(f"검사 시간(이 검사를 도는 데 든 시간)이 2분 이내", __import__("time").time() - t0 < 120.0, f"{__import__('time').time() - t0:.0f} 초"))
    return rows


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="집게형 기어 장치는 손잡이 하나를 돌리면 두 집게발(턱)이 함께 벌어지고 닫히는 장치예요. 가운데에는 피니언(크기가 다른 톱니바퀴 두 개가 한 몸으로 붙은 부품)이 있어요. "
              "작은 쪽(이 12개)은 왼쪽 턱이 달린 부채꼴(이가 바깥에 난 부채 모양 조각)의 이와, 큰 쪽(이 20개)은 오른쪽 턱이 달린 활 틀(이가 안쪽에 난 활 모양 틀)의 이와 맞물려요. "
              "손잡이를 돌리면 피니언이 돌고, 부채꼴은 반대 방향으로, 활 틀은 같은 방향으로 돌아서 두 턱이 서로 다가오거나 멀어져요. "
              "손잡이가 64도 돌 때 부채꼴은 24도(이 수가 12 대 32 라서 늘 피니언의 0.375배), 활 틀은 20도(20 대 64 라서 0.3125배)만 돌아요. "
              "그래서 두 턱은 거울처럼 같은 각으로 움직이지 않고, 왼쪽 턱이 조금 더 많이 돌아요. 그래도 두 턱은 늘 같은 비로 함께 움직이고, "
              "다 닫은 자세에서 두 턱 끝이 피벗(두 조각이 도는 중심) 바로 위 한 점에서 만나도록 모양을 맞춰 두었기 때문에 두 턱 끝이 동시에 맞닿아요. "
              "작은 물건을 집는 집게나 로봇 손은 이렇게 톱니바퀴로 두 턱을 함께 움직여요.",
    steps=[
        "꼬치를 잘라요. 45 mm 1개, 20 mm 1개, 25 mm 2개예요. 45 mm 꼬치를 K10 구멍에, 20 mm 꼬치를 Q1 구멍에 뒤에서 꼭 끼워요. 두 꼬치 모두 뒤로 2 mm 나오게 해요.",
        "받침판을 K10 꼬치와 Q1 꼬치에 앞에서 끼워 뒤판에 닿게 밀어 넣어요. K10 자리의 짧은 통이 앞을 보고, 굵은 기둥(굴대)이 아래쪽에, 짧은 말뚝(멈춤 기둥)이 굴대 위쪽에 서요. 얇은 고리(2 mm)를 Q1 꼬치에 끼워 받침판에 밀어 붙여요.",
        "활 틀 조각의 가운데 구멍을 K10 꼬치에 끼워 받침판의 짧은 통 앞에 놓아요. 턱이 위로 오고, 안쪽에 이가 난 활 모양 틀이 아래로 와요.",
        "피니언 몸통을 굴대에 앞에서 끼워요. 큰 톱니바퀴(뒤쪽)가 활 틀의 이와 맞물리고, 말뚝이 큰 톱니바퀴의 호 모양 홈에 들어가 있어야 해요. 두 턱이 가장 많이 벌어진 자세로 맞춰요.",
        "부채꼴 조각의 가운데 구멍을 K10 꼬치에 끼워요. 작은 톱니바퀴(앞쪽)와 부채꼴의 이가 맞물려야 해요. 얇은 고리(2 mm)를 꼬치 앞에 끼워 부채꼴 조각에 밀어 붙여요.",
        "손잡이 팔의 육각 홈을 피니언 몸통 앞의 육각 기둥에 끼워요. 먼저 팔 끝이 왼쪽 아래를 향하게 끼워요. 육각이라 60도씩 6가지 방향으로 끼울 수 있어요.",
        "25 mm 꼬치를 팔 가운데 구멍으로 넣어 굴대 속 구멍에 꼭 끼워요. 앞으로 나온 꼬치에 얇은 고리(2 mm)를 끼워 팔에 밀어 붙여요. 이제 피니언 몸통과 팔이 빠지지 않아요.",
        "남은 25 mm 꼬치(손잡이)를 팔 끝의 구멍에 8 mm 가 들어가게 꼭 끼워요.",
        "손잡이를 잡고 반시계 방향(시곗바늘이 도는 반대)으로 천천히 돌려요. 두 턱이 함께 닫히고 끝이 맞닿으면 멈춰요. 이번에는 시계 방향으로 돌려 턱이 벌어지다가 말뚝에 걸려 멈추는 것을 봐요.",
    ],
    ask=["손잡이를 반시계 방향으로 끝까지 돌리는 동안, 손잡이는 64도 돌아요. 부채꼴(왼쪽 턱)과 활 틀(오른쪽 턱)은 각각 몇 도 돌았나요? 어느 쪽 턱이 더 많이 움직이나요?",
         "작은 톱니바퀴의 이는 12개이고 부채꼴의 온 둘레 이는 32개예요. 피니언이 한 바퀴 돌면 부채꼴은 몇 분의 몇 바퀴 돌까요? 활 틀(온 둘레 64개)과 큰 톱니바퀴(20개)로도 계산해 봐요.",
         "손으로 손잡이를 10 뉴턴(약 1킬로그램 무게를 드는 힘)으로 밀면 턱 끝은 한쪽당 약 8 뉴턴으로 물건을 조여요. 손잡이를 더 길게(굴대에서 더 멀리) 만들면 조이는 힘은 어떻게 될까요?"],
    simplify=[
        "잇수와 모듈은 모델 그대로예요: 피니언 이 12개와 20개, 부채꼴(온 둘레 32개 중 이 8개), 활 틀(온 둘레 64개 중 이와 이 사이 홈 13칸), 모듈(이의 크기) 2.4 mm. "
        "피벗은 K10 구멍에 두었고 굴대는 거기서 52.8 mm 아래라서 구멍 격자 밖이에요. 그래서 모델에는 없는 받침판을 만들어 K10 꼬치와 Q1 꼬치에 걸고, 받침판에 굵은 기둥(굴대)을 한 몸으로 세웠어요.",
        "턱 끝 면(물건을 무는 면)의 높이를 모델의 1.5 mm 에서 6 mm 로 뭉툭하게 했고, 턱 뿌리가 가는 곳(모델은 3 mm 쯤)은 바깥쪽으로 더 굵게 했어요. 부채꼴 팔과 테, 활 틀의 띠와 다리도 모델보다 굵게 했어요.",
        "턱 끝은 두 조각이 앞뒤로 다른 층에 있어서, 부채꼴의 턱 끝은 뒤쪽으로, 활 틀의 턱 끝은 앞쪽으로 두껍게 늘려 두 턱 끝이 같은 두께에서 마주 보게 했어요. 앞뒤로 잰 턱 끝 두께는 20 mm 쯤이에요(앞 글의 6 mm 는 끝 면의 세로 높이라 서로 다른 치수예요).",
        "이의 두께를 모델보다 조금 얇게 하고 이뿌리를 0.4 mm 더 깊게 팠어요. 꼬치 구멍이 헐거워서 축이 조금 움직여도 이가 끼지 않게 하려는 거예요. 대신 방향을 바꿀 때 턱 끝이 왼쪽은 약 1 mm, 오른쪽은 약 0.5 mm 헛돌아요(입체를 움직여 잰 값이에요). "
        f"손잡이 팔의 육각 홈에도 쉽게 끼우려고 둔 틈이 있어서 이 틈에 더해져요. 그래서 방향을 바꾸면 약 {HANDLE_FREE_TXT:g}도 헛돈 뒤에 두 턱이 움직여요.",
        "모델에 없는 짧은 통을 받침판의 K10 자리에 한 몸으로 붙였어요. 활 틀 조각 뒤를 받치고, K10 꼬치를 길게 꼭 감싸서 손잡이를 세게 돌려도 받침판이 덜 기울어요.",
        "모델에 없는 멈춤을 달았어요. 다 닫으면 두 턱 끝이 서로 맞닿아 멈추고, 다 벌리면 받침판의 말뚝이 큰 톱니바퀴의 호 모양 홈 끝에 걸려 멈춰요. 이가 빠지기 한참 전이에요.",
        f"모델에 없는 손잡이 팔을 달았어요. 피니언 몸통 앞의 육각 기둥에 끼워서 손잡이 꼬치를 굴대에서 {R_H:g} mm 떨어진 자리에 꽂아요. "
        "팔과 피니언 몸통을 한 몸으로 뽑으면 팔이 공중에 떠서 받침이 필요하고, 부채꼴을 끼울 길도 막혀서 둘로 나눴어요.",
        "모델에서도 두 턱은 부채꼴 24도, 활 틀 20도로 서로 달라요. 이 모형도 그대로라서, 벌린 자세에서 두 턱의 가운데 점이 왼쪽 턱 쪽으로 조금 치우쳐 있다가 다 닫으면 가운데로 모여요.",
    ],
    note="받침판은 뒷면을 바닥에 놓고 굴대와 말뚝이 위로 서게 뽑아요. 굴대가 손 힘을 받으니 바깥 벽 4겹 이상, 채움(속을 채우는 정도) 40퍼센트 이상으로 해요. 활 틀 조각은 뒷면, 부채꼴 조각과 손잡이 팔은 앞면을 바닥에 놓고 뽑아요. "
         "피니언 몸통은 큰 톱니바퀴를 바닥에 놓아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 조각을 끼운 뒤에 꼬치 위에서 손으로 앞뒤로 흔들어 보고, 뻑뻑하면 꼬치 끝을 사포로 다듬어요. "
         "다 만들면 집에 있는 지우개 조각이나 두툼하게 여러 번 접은 종이(두께 10 mm 쯤)를 두 턱 끝 사이에 넣고 손잡이를 반시계 방향으로 돌려 집어 봐요.",
)


# ═════════════════ 그림 ═════════════════
def _sl(m, z):
    return K.D.man_slice(m, z)


def plate2d():
    return _sl(plate_local(), 2.0)


def ring2d(phi=0.0):
    return _sl(ring_at(phi), Z_R0 + 1.0)


def sector2d(phi=0.0):
    return _sl(sector_at(phi), Z_S0 + 1.0)


def pinion2d(phi=0.0):
    p = pinion_at(phi)
    return unary_union([_sl(p, Z_R0 + 1.0), _sl(p, Z_S0 + 1.0)])


def arm2d(phi=0.0, k=0):
    return _sl(arm_at(phi, k), Z_ARM1 - 1.0)


def _fit_geom(g, cx, cy):
    return affinity.translate(g, -cx, -cy)


def draw():
    C = K.D.C
    phi = 0.0
    hx, hy = hand_xy(phi, 0)
    # ───── 조립 그림 ─────
    f = K.Fig(960, 980)
    f.at(480, 890, 4.8)
    f.text(20, 28, f"{NO:03d} 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리, 두 턱이 가장 벌어진 자세)", "h", "start", px=True)
    f.board(cols=("E", "Q"), rows=(1, 15))
    f.path(plate2d(), "#e5e7eb", "#64748b", 1.0, 0.95)
    f.path(ring2d(phi), "#bfdbfe", "#1d4ed8", 1.0, 0.95)
    f.path(ring2d(phi), "url(#hp2)", "none", 0, 0.6)
    f.path(pinion2d(phi), "#fde68a", C["part_s"], 1.0, 0.95)
    f.path(sector2d(phi), "#fdba74", C["part_s"], 1.0, 0.92)
    f.path(sector2d(phi), "url(#hp2)", "none", 0, 1.0)
    f.path(arm2d(phi), "#fcd34d", C["part_s"], 1.0, 0.95)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2, 24), "#c8a165", C["part_s"], 1.0)
    f.path(Point(SX, SY).buffer(K.SKEWER_D / 2, 24), "#c8a165", C["part_s"], 0.8)
    f.path(Point(OX, OY).buffer(K.SKEWER_D / 2 + 0.3, 24), "#c8a165", C["part_s"], 1.0)
    f.skewer_end(LX, LY, name=H_LOW, dy=-12.5)
    f.skewer_end(OX, OY, name=H_PIV, dy=-13.0)
    f.arc_arrow(SX, SY, 38.0, 232, 300)
    ps, pr, _, _ = tip_pts(phi)
    pk = (OX + PEG_AT * 0, SY + PEG_AT)
    f.label(ps[0] + OX, ps[1] + OY, -66, 150, "왼쪽 턱(부채꼴 조각)", "end")
    f.label(pr[0] + OX, pr[1] + OY, 66, 150, "오른쪽 턱(활 틀 조각)", "start")
    f.label(OX - 10.6, OY - 19.3, -66, 104, "부채꼴(바깥에 이)", "end")
    f.label(OX + 53.0, OY - 63.2, 66, 52, "활 틀(안쪽에 이)", "start")
    f.label(SX, SY + PEG_AT, 66, 100, "멈춤 말뚝(받침판 위)", "start")
    f.label(SX, SY, 66, 78, "굴대 끝 꼬치", "start")
    f.label(SX - 22, SY - 6, -66, 62, "피니언 몸통", "end")
    f.label(hx, hy, -66, 30, "손잡이 꼬치", "end")
    f.label(50.0, 30.0, 66, 22, "받침판", "start")
    f.text(*f.xy(SX + 29, SY - 30), "반시계: 닫힘", "s", px=True)
    f.text(*f.xy(SX - 29, SY - 40), "시계: 벌어짐", "s", px=True)
    K.notes(f, 905, [
        "● 파란 글자 = 꼬치를 꽂는 구멍 이름. 파랑 빗금 = 활 틀 조각, 주황 빗금 = 부채꼴 조각, 노랑 = 피니언 몸통과 손잡이 팔, 회색 = 받침판(모두 출력 부품).",
        f"● 피벗 {H_PIV}(꼬치 {SK_PIV[0]} mm), 받침판 아래 {H_LOW}(꼬치 {SK_LOW[0]} mm), 굴대는 피벗에서 {D_AX:g} mm 아래(구멍 격자 밖이라 받침판의 한 몸 기둥).",
        f"● 손잡이를 반시계로 돌리면 두 턱이 닫혀요. 손잡이가 {PHI_MAX:g}도 도는 동안 왼쪽 턱 {SWING_SEC:g}도, 오른쪽 턱 {SWING_RING:g}도 닫혀요(비 {SWING_SEC / SWING_RING:.1f} 대 1).",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 집게형 기어 장치 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1000, 940)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지 + 꼬치 자르기 표", "h", "start", px=True)
    sc = 1.9

    def put(geom, cx, cy):
        b = geom.bounds
        gg = affinity.translate(geom, -(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)
        g.at(cx, cy, sc)
        g.printed(gg, 1.0)
        return gg, (b[2] - b[0], b[3] - b[1]), (-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)

    ringp, szr, _ = put(_sl(ring_local(), Z_R0 + 1.0), 160, 200)
    g.dimension(-szr[0] / 2, -szr[1] / 2 - 4, szr[0] / 2, -szr[1] / 2 - 4, f"가로 {szr[0]:.0f}", (0, 14))
    g.text(40, 385, "활 틀 조각 — 1개", "t", "start", px=True)
    g.text(40, 405, "뒷면을 바닥에 놓고 가운데 통과 턱 끝이 위로", "s", "start", px=True)
    platep, szp, sh = put(plate2d(), 470, 170)
    for (cx_, cy_, r_) in ((SX, SY, POST_D / 2), (SX, SY + PEG_AT, PEG_R), (SX, SY, COLLAR_R), (OX, OY, BOSS_R)):
        g.path(Point(cx_ + sh[0], cy_ + sh[1]).buffer(r_, 48), "none", "#7c2d12", 1.0, 1.0, "3 2")
    g.text(375, 302, "받침판 — 1개", "t", "start", px=True)
    g.text(375, 322, f"뒷면을 바닥에 놓고 굴대(지름 {POST_D:g})와 말뚝(지름 {2 * PEG_R:g})이 위로", "s", "start", px=True)
    g.text(375, 340, f"점선 = 굴대, 단(지름 {2 * COLLAR_R:g}), 말뚝, K10 통(지름 {2 * BOSS_R:g}, 높이 {Z_RW[1]:g})", "s", "start", px=True)
    pinp, szn, _ = put(_sl(pinion_local(), Z_R0 + 1.0), 780, 130)
    g.text(680, 232, "피니언 몸통 — 1개", "t", "start", px=True)
    g.text(680, 252, "큰 톱니바퀴(이 20개, 호 모양 홈)를 바닥에", "s", "start", px=True)
    g.text(680, 270, "위로 비탈, 작은 톱니바퀴(이 12개), 육각 기둥", "s", "start", px=True)
    secp, szs, _ = put(_sl(sector_local(), Z_S0 + 1.0), 160, 560)
    g.text(40, 690, "부채꼴 조각 — 1개", "t", "start", px=True)
    g.text(40, 710, "앞면(이가 난 판 쪽)을 바닥에 놓고 가운데 통과 턱 끝이 위로", "s", "start", px=True)
    armp, sza, _ = put(_sl(arm_local(), Z_ARM1 - 1.0), 470, 520)
    g.text(375, 590, "손잡이 팔 — 1개", "t", "start", px=True)
    g.text(375, 610, "앞면을 바닥에 놓고 육각 홈이 위로 열리게", "s", "start", px=True)
    y0 = 740
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows_ = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    yy = K.notes(g, y0 + 22, rows_)
    K.notes(g, yy + 6, [
        f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2). 두꺼운 고리는 쓰지 않아요(받침판의 K10 통이 대신해요).",
        "사 올 것은 없어요. 자른 꼬치 끝은 사포로 다듬고, 뒤판 구멍에는 뒤에서 꼭 끼워요.",
        "출력 부품 개수: 받침판 1, 활 틀 조각 1, 피니언 몸통 1, 부채꼴 조각 1, 손잡이 팔 1.",
    ])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 집게형 기어 장치 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    pl, rg, pn, sc_, am = plate2d(), ring2d(), pinion2d(), sector2d(), arm2d()
    base = [("뒤판", K.BOARD_T, "board")]
    stt = "K10 자리 옆모습(왼쪽 뒤판, 오른쪽 앞)"
    st3 = base + [("받침판 통", Z_RW[1], "old"), ("", Z_R0 - Z_RW[1], "gap"), ("활 틀", Z_RB1 - Z_R0, "new")]
    st5 = base + [("받침판 통", Z_RW[1], "old"), ("", 0.5, "gap"), ("활 틀", Z_RB1 - Z_R0, "old"), ("", 0.5, "gap"), ("부채꼴", Z_S1 - Z_SB0, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]
    hx, hy = hand_xy(0.0, 0)
    steps = [
        dict(cap="45 mm 꼬치를 K10, 20 mm 꼬치를 Q1 구멍에 뒤에서 꼭 끼워요. 뒤로 2 mm 나오게 해요.", sk=[H_PIV, H_LOW]),
        dict(cap="받침판을 두 꼬치에 앞에서 끼우고, Q1 꼬치에 얇은 고리(2 mm)를 끼워 밀어 붙여요.", new=[pl], sk_old=[H_PIV, H_LOW]),
        dict(cap="활 틀 조각을 K10 꼬치에 끼워 받침판의 짧은 통 앞에 놓아요. 턱은 위로 가요.", new=[rg], old=[pl], sk_old=[H_PIV, H_LOW], stack=st3, stack_title=stt),
        dict(cap="피니언 몸통을 굴대에 끼워요. 큰 톱니바퀴는 활 틀과 맞물리고 말뚝은 홈에 들어가요.", new=[pn], old=[pl, rg], sk_old=[H_PIV, H_LOW]),
        dict(cap="부채꼴 조각을 K10 꼬치에 끼워 작은 톱니바퀴와 맞물리게 하고, 얇은 고리를 끼워 밀어 붙여요.", new=[sc_], old=[pl, rg, pn], sk_old=[H_PIV, H_LOW], stack=st5, stack_title=stt),
        dict(cap="손잡이 팔의 육각 홈을 피니언 몸통 앞의 육각 기둥에 끼워요. 팔 끝은 왼쪽 아래로.", new=[am], old=[pl, rg, pn, sc_], sk_old=[H_PIV, H_LOW]),
        dict(cap="25 mm 꼬치를 팔 가운데 구멍으로 넣어 굴대 속에 끼우고, 앞에 얇은 고리를 끼워 밀어 붙여요.", old=[pl, rg, pn, sc_, am], sk_old=[H_PIV, H_LOW], text=[(SX + 12, SY + 4, "굴대 끝 꼬치")], arrows=[(SX + 14, SY - 12, SX + 6, SY - 3)]),
        dict(cap=f"남은 25 mm 꼬치(손잡이)를 팔 끝 구멍에 {HAND_BITE:g} mm 가 들어가게 꼭 끼워요.", old=[pl, rg, pn, sc_, am], sk_old=[H_PIV, H_LOW], text=[(hx - 22, hy - 8, "손잡이")], arrows=[(hx - 14, hy - 2, hx - 4, hy - 1)]),
        dict(cap="손잡이를 반시계로 돌려 턱을 닫고, 시계로 돌려 벌려요. 닫으면 턱 끝이, 벌리면 말뚝이 멈춰요.", old=[pl, rg, pn, sc_, am], sk_old=[H_PIV, H_LOW], spin=[(SX, SY, 36, 255, 330)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 집게형 기어 장치 — 만드는 순서", steps,
                        cols=("E", "Q"), rows=(1, 15), per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def steps3d():
    st = {nm: m for nm, m in statics()}
    mv = {nm: m for nm, m in moving(0.0, 0)}
    return dict(
        view=dict(az=-28, el=20, zoom=1.0),
        steps=[
            dict(text=GUIDE["steps"][0],
                 add=[dict(kind="skewer", len=SK_PIV[0], at=H_PIV, solid=st["피벗 꼬치"]), dict(kind="skewer", len=SK_LOW[0], at=H_LOW, solid=st["아래 꼬치"])]),
            dict(text=GUIDE["steps"][1],
                 add=[dict(kind="print", file="120-plate.stl", solid=st["받침판"]), dict(kind="ring", t=2, solid=st["아래 고리"])]),
            dict(text=GUIDE["steps"][2],
                 add=[dict(kind="print", file="120-ring.stl", solid=mv["활 틀"])]),
            dict(text=GUIDE["steps"][3], add=[dict(kind="print", file="120-pinion.stl", solid=mv["피니언"])]),
            dict(text=GUIDE["steps"][4],
                 add=[dict(kind="print", file="120-sector.stl", solid=mv["부채꼴"]), dict(kind="ring", t=2, solid=st["피벗 고리"])]),
            dict(text=GUIDE["steps"][5], add=[dict(kind="print", file="120-arm.stl", solid=mv["팔"])]),
            dict(text=GUIDE["steps"][6],
                 add=[dict(kind="skewer", len=SK_POST[0], at="굴대", solid=st["굴대 끝 꼬치"]), dict(kind="ring", t=2, solid=st["굴대 고리"])]),
            dict(text=GUIDE["steps"][7], add=[dict(kind="skewer", len=HAND_LEN, at="손잡이", solid=mv["손잡이 꼬치"])]),
            dict(text=GUIDE["steps"][8], add=[]),
        ])
