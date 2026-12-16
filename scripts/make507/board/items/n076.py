# 076 회전 수 계수기 (2) — 출력만으로 만들기(구멍판).
# 따라 만든 3D 모델: src/mm507/models/m076.ts, 키트 src/mm507/kit/k074.ts(makeCounter), 설계표 docs/mm507-sheets/076.md
#
# 3D 모델: 같은 고정 축에 큰 바퀴(뒤)와 톱니 바퀴 A(이 20개, 앞)가 따로 돌아요. 큰 바퀴의 스터드 D 가 한 바퀴에 한 번
#   탭핏 막대(받침 C 에서 시소처럼 도는 막대)를 눌러요. 막대의 톱니 쪽 끝에는 꺾이는 끝 B 가 이음 핀 H 로 달려 있어
#   들릴 때는 막대와 한 몸으로 이를 하나 밀고, 돌아올 때는 접혀서 이 등을 타고 넘어요. 멈춤 폴이 A 가 뒤로 못 가게 해요.
#   큰 바퀴 한 바퀴에 A 가 이 하나(18°), 20바퀴에 한 바퀴.
#
# 여기서도 같은 부품 구성(큰 바퀴 + 스터드, 탭핏 막대 + 꺾이는 끝, 이 20개 톱니 바퀴, 멈춤 폴, 받침 팔, 고정 축)과
# 같은 비(한 바퀴에 이 하나)예요. 달라진 점은 simplify 에 적었어요.
#   · 탭핏을 꺾인 막대로: 스터드가 미는 팔은 아래로 40° 누워 있고, 쉬는 자리를 받침 팔의 멈춤 기둥이 정해요.
#     그래서 꼬치가 ±0.3 mm 놀아도 막대가 들리는 각이 32~36° 로 거의 같고(모델 꼴 그대로면 0~35° 로 크게 바뀜),
#     꺾이는 끝이 미는 길이도 늘 이 하나 + 조금이라 한 바퀴에 정확히 이 하나를 넘겨요(검사에서 실제 윤곽으로 밀어 봐요).
#   · 이 끝을 0.9 mm 로 둥글게, 이는 반지름 24~30 mm(모델 0.48~0.60 단위 = 24~30 mm 그대로).
#
# 좌표: 축 O = K8 (0, 90). 아래 '자리' 는 모두 O 에서 잰 값(mm)이고 그림·입체는 O 를 더해요.
# 층(뒤판 앞면 = z 0, 앞으로 +):
#   고정 축 받침 0.3~4.3 · 둥근 목 4.3~10.05 · 육각 목 10.05~15.3
#   큰 바퀴 4.8~9.8 (스터드 앞끝 26.3, 손잡이 기둥 앞끝 20.3)
#   받침 팔 10.3~15.3 (멈춤 기둥 앞끝 26.3)
#   톱니 바퀴·꺾이는 끝·멈춤 폴 15.8~20.8
#   탭핏 막대 21.3~26.3
#   고리: 가운데·폴 핀 21.3~23.3, 받침 핀 26.8~28.8
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K
import stroke_font as SF

NO = 76
NAME = "회전 수 계수기 (2)"
MODEL = "m076"
DEG = math.pi / 180
BOARD_T = K.BOARD_T

# ═════════════════ 자리와 치수 ═════════════════
HOLE_O, HOLE_K = "K8", "K6"
O = K.hole(HOLE_O)                       # (0, 90) 모델 O (0, 1.72) = (0, 86) 에서 4 mm 위 구멍
KEY = K.hole(HOLE_K)                     # 고정 축이 돌지 않게 붙잡는 둘째 꼬치
MODEL_O = K.model_xy(0.0, 1.72)
MODEL_C = (1.0835 * K.UNIT, -0.0568 * K.UNIT)    # 모델 받침 C(O 에서)
MODEL_RD = 1.3790 * K.UNIT
MODEL_PH = (0.69 * K.UNIT, 112.15)

# 톱니 바퀴(래칫) — 모델 SPEC teeth 20, rOut 0.60, rRoot 0.48
N_T = 20
Q = 360.0 / N_T                          # 피치 18°
R_OUT, R_ROOT = 30.0, 24.0
BACK_F = 0.5                             # 이의 등이 피치의 반에서 이뿌리에 닿아요(깊고 갈고리진 이)
TIP_R = 0.45                             # 이 끝 둥글기(끝 두께 0.9)

# 탭핏
HW = 3.0                                 # 막대 반폭(폭 6)
RS = 4.5                                 # 스터드 반지름(지름 9)
LN = 19.2                                # 받침에서 코끝까지
LH = 8.2                                 # 받침에서 이음 핀 H 까지(막대 방향)
RB = 4.9                                 # 꺾이는 끝의 이음 통 반지름
NOSE_R = 1.0                             # 꺾이는 끝 모서리 둥글기
LOW_ANG = 60.0                           # 코끝 아래 비탈
PSI0 = -40.0                             # 쉬는 막대 팔 방향(받침에서 스터드 쪽)
A_MID = -2.0                             # 들림 한가운데에서 코끝의 극각
R_NOSE = 25.0                            # 들림 한가운데에서 코끝 반지름(이뿌리 24 ~ 이끝 30 사이)
TARGET = 34.0                            # 막대가 들리는 각(설계 값)
ARM_MAX = 59.9                           # 막대 팔 끝(둥근 끝 가운데)의 가장 먼 반지름
TONGUE_Y = 2.65                          # 꺾이는 끝 혀 윗변(받침 꼬치 중심 아래)
R_CB = 5.0                               # 막대 받침 구멍 둘레 반지름
R_HB = 4.8                               # 막대 이음 핀 둘레 반지름

# 멈춤 폴
R_P, A_P = 37.0, 100.75                  # 폴 핀 자리(모델 34.5 mm @112.15°)
TIP_A = 132.5                            # 폴 끝이 걸리는 이 면 극각(설계 자세)
PW_BASE, PW_TIP, P_CLR, P_BK = 7.0, 3.0, 1.0, 0.5
R_PH = 4.9                               # 폴 핀 통 반지름

# 큰 바퀴 — 모델 rimWheel(1.16, 1.45, 6 살)
W_RIN, W_ROUT = 58.0, 73.0
W_SPOKES, W_SPOKE = 6, 7.0
SPINDLE_D = 16.0                         # 고정 축 둥근 목 지름
W_HUB = 12.0
HANDLE_R = 67.0
HANDLE_PAD = 5.5
HOLE_FLOOR = 1.0
HEX_AF = 12.0
HEX_CLR = 0.3

SHIFT = 0.3                              # 꼬치 헐거움을 넘는 검사 거리
EPS = 1e-3                               # 닿았다고 보는 겹친 넓이(mm²)

# z 층
Z_FL = (0.3, 4.3)
Z_RND = (4.3, 10.05)
Z_HEX = (10.05, 15.3)
Z_W = (4.8, 9.8)
Z_ARM = (10.3, 15.3)
Z_A = (15.8, 20.8)
Z_BAR = (21.3, 26.3)
Z_POST = 20.3
RING_T = 2.0
Z_RING_O = (21.3, 23.3)
Z_RING_P = (21.3, 23.3)
Z_RING_C = (26.8, 28.8)
SK_BACK = 2.0
SK_O_LEN = 35
SK_O_Z = (-BOARD_T - SK_BACK, SK_O_LEN - BOARD_T - SK_BACK)      # (-8, 27)
SK_K_BACK = 5.0
SK_K_LEN = 15
SK_K_Z = (-BOARD_T - SK_K_BACK, SK_K_LEN - BOARD_T - SK_K_BACK)  # (-11, 4) 뒤로 5 mm 나와 잡기 쉬워요
SK_C_LEN = 20
SK_C_Z = (Z_ARM[0], Z_ARM[0] + SK_C_LEN)                         # (10.3, 30.3)
SK_P_LEN = 15
SK_P_Z = (Z_ARM[0], Z_ARM[0] + SK_P_LEN)                         # (10.3, 25.3)
SK_H_FRONT = 5.0
SK_H_LEN = 15
SK_H_Z = (Z_BAR[1] + SK_H_FRONT - SK_H_LEN, Z_BAR[1] + SK_H_FRONT)  # (16.3, 31.3) 앞으로 5 mm 나와 잡기 쉬워요
Z_LUMP = 31.3                            # 꺾이는 끝 무게 혹 앞끝(혹은 꺾이는 끝 몸 위에만 서요)
LUMP_CLR = 0.6                           # 무게 혹과 막대 이음 둘레 사이
HANDLE_LEN = 45
HANDLE_Z0 = Z_W[0] + HOLE_FLOOR                                  # 5.8
HANDLE_GRIP = Z_POST - HANDLE_Z0


def polar(r, a):
    return (r * math.cos(a * DEG), r * math.sin(a * DEG))


def _rot_pt(p, deg, c=(0.0, 0.0)):
    cs, sn = math.cos(deg * DEG), math.sin(deg * DEG)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * cs - y * sn, c[1] + x * sn + y * cs)


def _rot(g, deg, c=(0.0, 0.0)):
    return affinity.rotate(g, deg, origin=c)


# ── 탭핏 설계(들림 한가운데에서 코끝이 이뿌리·이끝 사이, 막대 팔 끝이 ARM_MAX 안, 들리는 각 TARGET) ──
def _beta_slab(c, psi0, e, rD, aD, wc=(0.0, 0.0)):
    """스터드 원(반지름 RS)이 받침 c 의 막대 팔(반폭 HW, 길이 e, 둥근 끝)을 밀어 낸 각(라디안). 설계용 식"""
    sx, sy = wc[0] + rD * math.cos(aD), wc[1] + rD * math.sin(aD)
    dx, dy = sx - c[0], sy - c[1]
    rho, nu, s = math.hypot(dx, dy), math.atan2(dy, dx), HW + RS
    if rho >= e + s or rho <= s:
        return 0.0
    if math.sqrt(rho * rho - s * s) <= e:
        rel = math.asin(s / rho)
    else:
        rel = math.acos(max(-1.0, min(1.0, (rho * rho + e * e - s * s) / (2 * rho * e))))
    b = psi0 - nu + rel
    return max(0.0, math.atan2(math.sin(b), math.cos(b)))


def _bmax(c, psi0, e, rD):
    return max(_beta_slab(c, psi0, e, rD, (90 - 0.1 * i) * DEG) for i in range(1800)) / DEG


@lru_cache(None)
def design():
    lnp = math.sqrt(LN * LN - HW * HW)
    c = polar(R_NOSE + LN, A_MID)
    nm = polar(R_NOSE, A_MID)
    ang_v = math.atan2(nm[1] - c[1], nm[0] - c[0])
    psi_n0 = (ang_v - math.atan2(HW, -lnp)) / DEG + TARGET / 2

    def endmax(e):
        return max(math.hypot(c[0] + e * math.cos((PSI0 - TARGET * 1.15 * i / 40) * DEG), c[1] + e * math.sin((PSI0 - TARGET * 1.15 * i / 40) * DEG)) for i in range(41))
    lo, hi = 2.0, 40.0
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if endmax(m) <= ARM_MAX else (lo, m)
    e = round(lo, 2)
    d = math.hypot(*c)
    top = d + e + HW + RS
    lo, hi = 0.0, 15.0
    for _ in range(30):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if _bmax(c, PSI0 * DEG, e, top - m) < TARGET else (lo, m)
    rD = round(top - hi, 2)
    return dict(C=(round(c[0], 2), round(c[1], 2)), e=e, rD=rD, psiN0=round(psi_n0, 2), lnp=lnp)


DS = design()
C = DS["C"]                               # 받침 C(O 에서) — 받침 팔에 꽂은 꼬치 토막
E_ARM = DS["e"]
R_D = DS["rD"]                            # 스터드 중심이 도는 반지름
PSI_N0 = DS["psiN0"]
LNP = DS["lnp"]
H0 = _rot_pt((-LH, HW - RB), PSI_N0)      # 쉬는 자세의 이음 핀(받침에서)
N0 = _rot_pt((-LNP, HW), PSI_N0)          # 쉬는 자세의 코끝(받침에서)
PH = polar(R_P, A_P)
PEG_R = 2.6                               # 멈춤 기둥 Ø5.2(톱니 층 높이까지는 굵은 받침대 위에 서서 가는 곳은 5.5 mm 뿐)
PEG_ALONG = 5.85                          # 받침 핀에서 팔을 따라 기둥이 닿는 자리(꼬치가 놀아도 받침 둘레 R_CB 와 0.5 띄우고, 스터드 길 안쪽)
PEG = (C[0] + PEG_ALONG * math.cos(PSI0 * DEG) - (HW + PEG_R) * math.sin(PSI0 * DEG),
       C[1] + PEG_ALONG * math.sin(PSI0 * DEG) + (HW + PEG_R) * math.cos(PSI0 * DEG))
PHI0 = -29.05                             # 셈 0 일 때 톱니 바퀴 각(이 면 하나가 +x 에서 이만큼)
POINTER_A = 90.0
NUM_R, NUM_H = 17.5, 4.0
TICK_R = (21.0, 23.0)
ENG = 0.6
UL_GAP, UL_W = 0.7, 0.7
A_HANDLE = 180.0                          # 손잡이 자리(큰 바퀴 몸 좌표, 스터드 = 0°)
A_ASM = 135.0                             # 그림·조립에서 큰 바퀴 각(스터드가 왼쪽 위)


# ═════════════════ 평면 모양(O 를 원점으로) ═════════════════
def _rounded(g, r):
    return g.buffer(-r, join_style=1, resolution=8).buffer(r, join_style=1, resolution=8)


@lru_cache(None)
def saw_plan():
    """톱니 바퀴 윤곽(곧은 면이 극각 18k°, 등이 반시계 쪽으로 내려가 피치 반에서 이뿌리)"""
    pts = []
    for k in range(N_T):
        a0 = k * Q
        pts.append(polar(R_ROOT, a0))
        tip, rb = polar(R_OUT, a0), polar(R_ROOT, a0 + Q * BACK_F)
        for i in range(10):
            t = i / 10
            pts.append((tip[0] + (rb[0] - tip[0]) * t, tip[1] + (rb[1] - tip[1]) * t))
        for i in range(8):
            pts.append(polar(R_ROOT, a0 + Q * BACK_F + Q * (1 - BACK_F) * i / 8))
    return _rounded(Polygon(pts).buffer(0), TIP_R)


def number_angle(n):
    """셈 n 의 숫자가 놓인 톱니 바퀴 몸 각: 셈이 n 일 때 바늘(위) 밑에 와요"""
    return POINTER_A - PHI0 - Q * n


def number_text(n):
    g = SF.text_shape(str(n), NUM_H, 0.0, 0.0, anchor="middle")
    if "6" in str(n) or "9" in str(n):
        w = g.bounds[2] - g.bounds[0]
        g = unary_union([g, box(-w / 2, -UL_GAP - UL_W, w / 2, -UL_GAP)])
    g = affinity.translate(g, 0.0, -NUM_H / 2)
    a = number_angle(n)
    g = affinity.rotate(g, a - 90.0, origin=(0, 0))
    return affinity.translate(g, *polar(NUM_R, a))


@lru_cache(None)
def marks_plan():
    """새김: 짝수 셈 숫자 + 모든 이의 눈금"""
    nums = [number_text(n) for n in range(0, N_T, 2)]
    ticks = [LineString([polar(TICK_R[0], number_angle(n)), polar(TICK_R[1], number_angle(n))]).buffer(0.45, cap_style=2) for n in range(N_T)]
    return unary_union(nums + ticks)


@lru_cache(None)
def dial_plan():
    return saw_plan().difference(K.turn_hole())


def b_local():
    """꺾이는 끝(받침 C 를 원점, 막대 방향을 x 로 둔 모양)과 이음 핀 자리"""
    H = (-LH, HW - RB)
    N = (-LNP, HW)
    boss = Point(H).buffer(RB, 64)
    a = LOW_ANG * DEG
    yb = H[1] - RB * 0.6
    x_low = N[0] + (HW - yb) / math.tan(a)
    if x_low >= H[0]:
        wedge = Polygon([N, (H[0], HW), (H[0], HW - (H[0] - N[0]) * math.tan(a))])
    else:
        wedge = Polygon([N, (H[0], HW), (H[0], yb), (x_low, yb)])
    g = _rounded(unary_union([boss, wedge]).buffer(0), NOSE_R)       # 혀 없음: 무게 혹이 막대 무게 판에 얹혀 멈춰요
    return g, H


@lru_cache(None)
def nose_rest():
    """쉬는 자세의 꺾이는 끝(받침에서 잰 좌표, 구멍 뺀 것)"""
    g, H = b_local()
    return _rot(g, PSI_N0, (0, 0)).difference(K.turn_hole(*H0))


def _biggest(g):
    ps = K.D.polys(g)
    return max(ps, key=lambda p: p.area) if ps else Polygon()


@lru_cache(None)
def nose_lump():
    """꺾이는 끝의 무게 혹(받침에서 잰 좌표, 쉬는 자세): 이음 핀 왼쪽(코끝 쪽)의 꺾이는 끝 몸 위에 앞으로 세운 덩어리.
    톱니 층보다 앞(막대 층)으로 올라가 톱니에 안 닿고, 막대 이음 둘레(반지름 R_HB)와 LUMP_CLR 띄워 꺾여도 막대에 안 닿아요.
    꺾이는 끝 몸 안에만 있어 서포트 없이 뽑혀요."""
    return _rot(nose_lump_local(), PSI_N0, (0, 0))


@lru_cache(None)
def nose_lump_local():
    """무게 혹(꺾이는 끝 쪽 좌표계, 회전 전)"""
    g, H = b_local()
    keep = box(-LNP + 2.5, -30.0, H[0] - 1.0, 30.0)
    lump = g.intersection(keep).difference(Point(H).buffer(R_HB + LUMP_CLR, 96))
    return _biggest(lump.buffer(-1.05, join_style=1).buffer(1.0, join_style=1).intersection(g))       # 2 mm 보다 얇은 뾰족한 곳은 깎아요


PLATE = (-27.0, -14.0, -6.0)              # 막대 무게 판(막대 쪽 좌표계: x 왼끝, y 아래끝, x 오른끝)
PLATE_GAP = 0.05                          # 쉬는 꺾임 각 0° 에서 혹 아래 변과 무게 판 윗변 사이(그래서 혹은 0.4° 쯤 더 내려와 얹혀요)


@lru_cache(None)
def bar_plate():
    """막대 무게 판(받침에서 잰 좌표, 쉬는 자세): 이음 핀 아래 왼쪽으로 막대 층에 붙인 판. 무게 혹이 꺾여 올라가는 쪽(위)과 반대라 안 닿아요"""
    g, H = b_local()
    y_top = nose_lump_local().bounds[1] - PLATE_GAP     # 무게 혹 아래 끝 바로 밑: 혹이 제 무게로 내려와 여기 얹혀요(꺾이는 끝의 멈춤)
    p = _rounded(box(PLATE[0], PLATE[1], PLATE[2], y_top + 3.0), 2.5).intersection(box(-60, -60, 60, y_top))
    return _rot(p, PSI_N0, (0, 0))


@lru_cache(None)
def bar_rest():
    """쉬는 자세의 탭핏 막대(받침에서 잰 좌표): 받침 둘레 + 스터드 쪽 팔 + 이음 핀 쪽 팔 + 무게 판"""
    end = polar(E_ARM, PSI0)
    g = unary_union([K.stadium((0, 0), end, 2 * HW), Point(0, 0).buffer(R_CB, 64),
                     K.stadium((0, 0), H0, 2 * HW), Point(*H0).buffer(R_HB, 64), bar_plate()])
    return g.difference(K.turn_hole()).difference(K.fit_hole(*H0))


@lru_cache(None)
def pawl_rest():
    """설계 자세(바퀴 각 0, 끝이 TIP_A 면 뿌리)의 멈춤 폴(O 에서), 구멍 뺀 것"""
    rC = R_OUT + P_CLR
    tip = polar(R_ROOT + 0.3, TIP_A)
    b0 = polar(rC, TIP_A - P_BK * Q)
    b1 = polar(max(rC, R_P - PW_BASE / 2), A_P)
    inner, outer = [], []
    n = 16
    for i in range(n + 1):
        t = i / n
        x, y = b0[0] + (b1[0] - b0[0]) * t, b0[1] + (b1[1] - b0[1]) * t
        rr, a = max(rC, math.hypot(x, y)), math.atan2(y, x)
        w = PW_TIP + (PW_BASE - PW_TIP) * t
        inner.append((rr * math.cos(a), rr * math.sin(a)))
        outer.append(((rr + w) * math.cos(a), (rr + w) * math.sin(a)))
    g = Polygon([tip] + inner + outer[::-1] + [polar(rC + PW_TIP, TIP_A)]).buffer(0)
    g = _rounded(unary_union([g, Point(PH).buffer(R_PH, 64)]), 1.0)
    return g.difference(K.turn_hole(*PH))


def stud_circle(a, dW=(0.0, 0.0)):
    x, y = polar(R_D, a)
    return Point(x + dW[0], y + dW[1]).buffer(RS, 64)


def peg_circle():
    return Point(PEG).buffer(PEG_R, 48)


PED_R = 3.4                               # 멈춤 기둥 받침대 반지름


@lru_cache(None)
def peg_pedestal():
    """멈춤 기둥 받침대(톱니 층 높이, O 에서): 기둥 둘레를 굵게 하고 받침 핀 쪽으로 늘였어요. 스터드 길(반지름 55.2 밖)과 받침 핀 꼬치(3.4 안)는 비켜요"""
    cx, cy = C
    ux, uy = PEG[0] - cx, PEG[1] - cy
    ln = math.hypot(ux, uy)
    inner = (cx + ux / ln * 6.2, cy + uy / ln * 6.2)
    g = unary_union([Point(PEG).buffer(PED_R, 64), Point(inner).buffer(PED_R - 0.6, 64)]).convex_hull
    g = g.intersection(Point(0, 0).buffer(R_D - RS - SHIFT - 0.65, 360)).difference(Point(C).buffer(K.SKEWER_D / 2 + 0.8, 64))
    return _biggest(g.union(Point(PEG).buffer(PEG_R, 48)).intersection(Point(0, 0).buffer(R_D - RS - SHIFT - 0.65, 360)))


@lru_cache(None)
def _kstop0():
    """쉬는 막대에서 무게 혹이 무게 판에 얹히는 꺾임 각(반시계 −)"""
    bar0, lump0 = bar_rest(), nose_lump()
    f = lambda k: _rot(lump0, -k, H0).intersection(bar0).area > EPS
    lo, hi = -25.0, 10.0
    if not f(lo):
        return None
    for _ in range(30):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) else (lo, m)
    return hi


# ═════════════════ 움직임(실제 윤곽을 맞대어 밀어 봄) ═════════════════
class Mech:
    """O 를 원점으로 한 평면 움직임. dC = 막대가 받침 꼬치에서 논 양, dA = 톱니 바퀴, dW = 큰 바퀴(스터드), dP = 멈춤 폴"""

    def __init__(self, dC=(0.0, 0.0), dA=(0.0, 0.0), dW=(0.0, 0.0), dP=(0.0, 0.0)):
        self.dC, self.dA, self.dW, self.dP = dC, dA, dW, dP
        self.A = affinity.translate(saw_plan(), *dA)
        self.c = (C[0] + dC[0], C[1] + dC[1])
        self.sk = Point(C).buffer(K.SKEWER_D / 2, 48)           # 받침 꼬치(움직이지 않음)
        self.bar0 = bar_rest()
        self.nose0 = nose_rest()
        self.pw = affinity.translate(pawl_rest(), *dP)
        self.P = (PH[0] + dP[0], PH[1] + dP[1])
        self.peg = peg_circle()
        self.b_rest = self._b_rest()

    # 자세
    def rotA(self, phi):
        return _rot(self.A, phi, self.dA)

    def bar(self, b):
        return affinity.translate(_rot(self.bar0, -b), *self.c)

    def H(self, b):
        return _rot_pt((H0[0] + self.c[0], H0[1] + self.c[1]), -b, self.c)

    def nose(self, b, k):
        g = _rot(self.nose0, -k, H0)
        return affinity.translate(_rot(g, -b), *self.c)

    def lump(self, b, k):
        """꺾이는 끝 무게 혹(막대 층 앞쪽)의 평면 모양"""
        g = _rot(nose_lump(), -k, H0)
        return affinity.translate(_rot(g, -b), *self.c)

    def pawl_at(self, th):
        return _rot(self.pw, th, self.P)

    def _b_rest(self):
        lo, hi = -15.0, 10.0               # lo: 멈춤 기둥과 겹침, hi: 떨어짐
        f = lambda b: self.bar(b).intersection(self.peg).area > EPS
        for _ in range(30):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if f(m) else (lo, m)
        return hi

    # 막대: 스터드에 밀리면 들리고, 아니면 제 무게로 스터드나 멈춤 기둥까지 내려와요
    def bar_update(self, a, b):
        S = stud_circle(a, self.dW)
        hit = lambda bb: self.bar(bb).intersection(S).area > EPS
        if hit(b):
            lo, hi = b, b + 0.5
            while hit(hi):
                lo, hi = hi, hi + 0.5
                if hi > 80:
                    return None
            for _ in range(20):
                m = (lo + hi) / 2
                lo, hi = (m, hi) if hit(m) else (lo, m)
            return hi
        if b <= self.b_rest + 1e-9:
            return b
        lo = b
        while lo > self.b_rest:
            nxt = max(self.b_rest, lo - 0.5)
            if hit(nxt):
                for _ in range(20):
                    m = (lo + nxt) / 2
                    lo, nxt = (m, nxt) if not hit(m) else (lo, m)
                return lo
            lo = nxt
        return self.b_rest

    def kstop(self, b):
        """꺾이는 끝을 제 무게 쪽(반시계)으로 돌려 무게 혹이 막대 무게 판에 얹히는 각(막대와 같이 돌아 b 와 상관없음)"""
        return _kstop0()

    def kstop_real(self, b):
        """kstop 을 실제 입체(막대 무게 판 × 무게 혹)로 다시 잼 — b 자세에서"""
        lo, hi = -25.0, 10.0
        f = lambda k: self.lump(b, k).intersection(self.bar(b)).area > EPS
        if not f(lo):
            return None
        for _ in range(24):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if f(m) else (lo, m)
        return hi

    def push(self, phi, Bw, maxd=40.0):
        """꺾이는 끝에 밀려 톱니 바퀴가 반시계로 도는 각"""
        if self.rotA(phi).intersection(Bw).area <= EPS:
            return phi
        lo, hi = phi, phi + 0.25
        while self.rotA(hi).intersection(Bw).area > EPS:
            lo, hi = hi, hi + 0.25
            if hi - phi > maxd:
                return None
        for _ in range(18):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if self.rotA(m).intersection(Bw).area > EPS else (lo, m)
        return hi

    def fold(self, phi, b, k0):
        """돌아올 때 이 등에 얹혀 꺾이는 각(시계로 들림)"""
        Aw = self.rotA(phi)
        if Aw.intersection(self.nose(b, k0)).area <= EPS:
            return k0
        k = k0
        while k < k0 + 80:
            k += 1.0
            if Aw.intersection(self.nose(b, k)).area <= EPS:
                lo, hi = k - 1.0, k
                for _ in range(16):
                    m = (lo + hi) / 2
                    lo, hi = (m, hi) if Aw.intersection(self.nose(b, m)).area > EPS else (lo, m)
                return hi
        return None

    def pawl(self, phi):
        """멈춤 폴을 제 무게로 바퀴 쪽(반시계)으로 내려 닿는 각(0 = 설계 자세)"""
        Aw = self.rotA(phi)
        f = lambda th: self.pawl_at(th).intersection(Aw).area > EPS
        lo = -40.0
        if f(lo):
            return None
        hi = lo
        while not f(hi):
            hi += 1.0
            if hi > 30:
                return 30.0
        lo = hi - 1.0
        for _ in range(16):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if f(m) else (m, hi)
        return lo

    def back(self, phi):
        """톱니 바퀴가 뒤로(시계) 풀리다 멈춤 폴에 걸리는 각"""
        th = self.pawl(phi)
        ph = phi
        for _ in range(600):
            t2 = self.pawl(ph - 0.05)
            if t2 is None or t2 < th - 0.02:
                break
            ph, th = ph - 0.05, t2
        return ph

    def start(self):
        """셈 0 의 쉬는 자세: 코끝이 이 사이에 있고 바로 위 이 면 앞"""
        k = self.kstop(self.b_rest)
        B0 = self.nose(self.b_rest, k)
        phi, n = PHI0 - 6.0, 0
        while self.rotA(phi).intersection(B0).area > EPS and n < 200:
            phi += 0.1
            n += 1
        return self.back(phi)

    def cycle(self, phi, mode="back", record=False):
        """큰 바퀴를 시계로 한 바퀴(스터드 극각 90° 에서 −270° 까지). mode back = 다 민 뒤 바퀴가 폴까지 풀림, stay = 그 자리"""
        b, k = self.b_rest, self.kstop(self.b_rest)
        out = dict(start=phi, bmax=0.0, kmax=0.0, area=0.0, back=0.0, trace=[])
        backed = False
        a = 90.0
        while a >= -270.0 - 1e-9:
            nb = self.bar_update(a, b)
            if nb is None:
                out["fail"] = f"막대가 스터드에 끼임(스터드 {a:.1f}°)"
                return out
            if nb > b + 1e-9:
                k = self.kstop(nb)
                if k is None:
                    out["fail"] = "꺾이는 끝 무게 혹이 무게 판에 안 얹힘"
                    return out
                n2 = self.push(phi, self.nose(nb, k))
                if n2 is None:
                    out["fail"] = f"톱니 바퀴가 꺾이는 끝에 끼임(들림 {nb:.1f}°)"
                    return out
                phi = n2
                out["peak"] = phi
            elif nb < b - 1e-9:
                # 막대가 내려오는 길을 0.5° 씩 나눠 꺾이는 끝이 이 등을 타는 모습을 다 따라가요
                nsub = max(1, int(math.ceil((b - nb) / 0.5)))
                for j in range(1, nsub + 1):
                    bj = b + (nb - b) * j / nsub
                    ks = self.kstop(bj)
                    k = self.fold(phi, bj, ks)
                    if not backed and mode == "back" and k is not None and k > ks + 1e-6:
                        # 내려오던 꺾이는 끝이 아래 이의 등에 처음 얹히면 그 이를 뒤로 밀어 톱니 바퀴가 멈춤 폴까지 풀려요
                        p2 = self.back(phi)
                        out["back"] = phi - p2
                        phi = p2
                        backed = True
                        k = self.fold(phi, bj, ks)
                    if k is None:
                        out["fail"] = "돌아올 때 꺾이는 끝이 끼임"
                        return out
                    out["kmax"] = max(out["kmax"], k - ks)
                    if record and j < nsub:
                        out["trace"].append((a, bj, k, phi))
            b = nb
            out["bmax"] = max(out["bmax"], b - self.b_rest)
            if record:
                out["trace"].append((a, b, k, phi))
            a -= 0.5 if -70.0 <= a <= 60.0 else 5.0
        if not backed and mode == "back":
            p2 = self.back(phi)
            out["back"] = phi - p2
            phi = p2
        out["end"] = phi
        out["k_end"] = k - self.kstop(b)
        out["adv"] = phi - out["start"]
        return out


@lru_cache(None)
def run(n=3, mode="back", dC=(0.0, 0.0), dA=(0.0, 0.0), dW=(0.0, 0.0), dP=(0.0, 0.0)):
    m = Mech(dC, dA, dW, dP)
    phi = m.start()
    res = []
    for _ in range(n):
        r = m.cycle(phi, mode)
        res.append(r)
        if "fail" in r:
            break
        phi = r["end"] if mode == "back" else r.get("peak", r["end"])
    return phi, tuple((r.get("start"), r.get("end"), r.get("peak"), r.get("bmax"), r.get("kmax"), r.get("back"), r.get("fail")) for r in res)


# ═════════════════ 부품 평면 모양 ═════════════════
def spindle_flange():
    return K.stadium(O, KEY, 18.0).difference(K.fit_hole(*O)).difference(K.fit_hole(*KEY))


def spindle_round():
    return Point(O).buffer(SPINDLE_D / 2, 96).difference(K.fit_hole(*O))


def spindle_hex():
    return K.hex_shape(*O, HEX_AF).difference(K.fit_hole(*O))


def _w_handle():
    return polar(HANDLE_R, A_HANDLE)


@lru_cache(None)
def wheel_plan():
    """큰 바퀴 판(몸 좌표, O 가 원점, 스터드 = +x): 테 + 살 6개 + 허브 − 가운데 구멍(둥근 목에서 돎)"""
    rim = Point(0, 0).buffer(W_ROUT, 256).difference(Point(0, 0).buffer(W_RIN, 256))
    spokes = [LineString([(0, 0), polar(W_RIN + 2, 360.0 * k / W_SPOKES)]).buffer(W_SPOKE / 2, cap_style=2) for k in range(W_SPOKES)]
    g = unary_union([rim, Point(0, 0).buffer(W_HUB, 96)] + spokes)
    g = g.union(Point(polar(R_D, 0.0)).buffer(RS, 64)).union(Point(_w_handle()).buffer(HANDLE_PAD, 64))
    return g.difference(Point(0, 0).buffer(SPINDLE_D / 2 + 0.2, 96))


def stud_plan():
    return Point(polar(R_D, 0.0)).buffer(RS, 64)


def post_plan(hole=True):
    g = Point(_w_handle()).buffer(HANDLE_PAD, 64)
    return g.difference(K.fit_hole(*_w_handle())) if hole else g


def pointer_poly():
    return Polygon([(-2.0, 35.5), (2.0, 35.5), polar(31.5, POINTER_A)])


@lru_cache(None)
def arm_plan():
    """받침 팔(O 가 원점): 육각 구멍 허브 + 받침 C 팔 + 멈춤 폴 핀 팔 + 바늘 + 멈춤 기둥 받침"""
    hub = Point(0, 0).buffer(11.0, 96)
    pointer = pointer_poly()
    g = unary_union([hub, K.stadium((0, 0), C, 10.0), Point(C).buffer(5.6, 64), K.stadium((0, 0), PH, 10.0), Point(PH).buffer(5.6, 64),
                     pointer, K.stadium(C, PEG, 2 * PEG_R),
                     peg_pedestal().buffer(0.1, 64).intersection(Point(0, 0).buffer(R_D - RS - SHIFT - 0.55, 360))])
    hexb = K.hex_shape(0, 0, HEX_AF + HEX_CLR)
    return g.difference(hexb).difference(K.fit_hole(*C)).difference(K.fit_hole(*PH))


def _sh(g, dx=O[0], dy=O[1]):
    return affinity.translate(g, dx, dy)


# ═════════════════ 입체 ═════════════════
def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def spindle_asm():
    return K.layers([(spindle_flange(), Z_FL[0], Z_FL[1] + 0.01), (spindle_round(), Z_FL[1], Z_RND[1] + 0.01), (spindle_hex(), Z_RND[1], Z_HEX[1])])


def spindle_solid():
    return spindle_asm().translate((-O[0], -O[1], -Z_FL[0]))


def wheel_local():
    """큰 바퀴(몸 좌표, 조립 z): 판 + 스터드 + 손잡이 기둥(막힌 구멍)"""
    m = K.prism(wheel_plan(), Z_W[0], Z_W[1])
    m = m + K.prism(stud_plan(), Z_W[1] - 0.01, Z_BAR[1])
    m = m + K.layers([(post_plan(False), Z_W[1] - 0.01, Z_POST)])
    hole = K.prism(K.fit_hole(*_w_handle()), HANDLE_Z0, Z_POST + 1.0)
    return m - hole


def wheel_solid():
    return wheel_local().translate((0.0, 0.0, -Z_W[0]))


def wheel_asm(a):
    return wheel_local().rotate((0.0, 0.0, a)).translate((O[0], O[1], 0.0))


def arm_local():
    return (K.prism(arm_plan(), Z_ARM[0], Z_ARM[1]) + K.prism(peg_pedestal(), Z_ARM[1] - 0.01, Z_A[1])
            + K.prism(peg_circle(), Z_A[1] - 0.01, Z_BAR[1]))


def arm_solid():
    return arm_local().translate((0.0, 0.0, -Z_ARM[0]))


def arm_asm():
    return arm_local().translate((O[0], O[1], 0.0))


def dial_local():
    p = dial_plan()
    return K.layers([(p, Z_A[0], Z_A[1] - ENG + 0.01), (p.difference(marks_plan()), Z_A[1] - ENG, Z_A[1])])


def dial_solid():
    return dial_local().translate((0.0, 0.0, -Z_A[0]))


def dial_asm(phi):
    return dial_local().rotate((0.0, 0.0, phi)).translate((O[0], O[1], 0.0))


def bar_world(b, m=None):
    """조립 좌표 평면 모양"""
    m = m or _M0()
    return _sh(m.bar(b))


def nose_world(b, k, m=None):
    m = m or _M0()
    return _sh(m.nose(b, k))


def pawl_world(th, m=None):
    m = m or _M0()
    return _sh(m.pawl_at(th))


def bar_solid():
    return K.prism(bar_rest(), 0.0, Z_BAR[1] - Z_BAR[0])


def lump_world(b, k, m=None):
    m = m or _M0()
    return _sh(m.lump(b, k))


def nose_solid():
    """꺾이는 끝: 몸(톱니 층) + 무게 혹(몸 위에만 서서 서포트 없음)"""
    return K.prism(nose_rest(), 0.0, Z_A[1] - Z_A[0]) + K.prism(nose_lump(), Z_A[1] - Z_A[0] - 0.01, Z_LUMP - Z_A[0])


def nose_asm(b, k, m=None):
    return K.prism(nose_world(b, k, m), *Z_A) + K.prism(lump_world(b, k, m), Z_A[1] - 0.01, Z_LUMP)


def pawl_solid():
    return K.prism(affinity.translate(pawl_rest(), -PH[0], -PH[1]), 0.0, Z_A[1] - Z_A[0])


def handle_pt(a):
    return _sh(Point(_rot_pt(_w_handle(), a))).coords[0]


def handle_solid(a):
    hx, hy = handle_pt(a)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z0 + HANDLE_LEN)


def _M0():
    return _mech0()


@lru_cache(None)
def _mech0():
    return Mech()


@lru_cache(None)
def rest_pose():
    """셈 0 의 쉬는 자세: (톱니 바퀴 각, 막대 각, 꺾임 각, 폴 각)"""
    m = _mech0()
    phi = m.start()
    b = m.b_rest
    return phi, b, m.kstop(b), m.pawl(phi)


@lru_cache(None)
def trace():
    """셈 0 에서 큰 바퀴 한 바퀴(0.5° 간격)의 자세 기록 (스터드 극각, 막대 각, 꺾임 각, 톱니 바퀴 각)"""
    m = _mech0()
    r = m.cycle(rest_pose()[0], "back", record=True)
    return tuple(r["trace"])


def C_W():
    return _sh(Point(C)).coords[0]


def PH_W():
    return _sh(Point(PH)).coords[0]


def H_W(b):
    return _sh(Point(_mech0().H(b))).coords[0]


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="076-spindle.stl", label="고정 축(받침 + 둥근 목 + 육각 목, 돌지 않아요)", count=1, make=spindle_solid,
         pose="받침(꼬치 구멍 두 개인 납작한 쪽)이 아래, 육각 목이 위로 서게 뽑아요. 서포트 없음"),
    dict(file="076-wheel.stl", label="큰 바퀴(스터드 + 손잡이 기둥, 한 몸)", count=1, make=wheel_solid,
         pose="바퀴 뒷면이 아래, 스터드와 손잡이 기둥이 위로 서게 뽑아요. 서포트 없음(손잡이 구멍은 위가 열려 있어요)"),
    dict(file="076-arm.stl", label="받침 팔(바늘 + 멈춤 기둥, 한 몸)", count=1, make=arm_solid,
         pose="팔 뒷면이 아래, 멈춤 기둥이 위로 서게 뽑아요. 서포트 없음"),
    dict(file="076-dial.stl", label="숫자 톱니 바퀴(이 20개, 셈 숫자 새김)", count=1, make=dial_solid,
         pose="숫자가 없는 뒷면이 아래, 숫자 새김이 위로 오게 뽑아요. 서포트 없음"),
    dict(file="076-tappet.stl", label="탭핏 막대", count=1, make=bar_solid, pose="납작하게 눕혀 뽑아요. 서포트 없음"),
    dict(file="076-nose.stl", label="꺾이는 끝(무게 혹, 한 몸)", count=1, make=nose_solid, pose="넓은 면을 바닥에 놓고 무게 혹이 위로 서게 뽑아요. 서포트 없음"),
    dict(file="076-pawl.stl", label="멈춤 폴", count=1, make=pawl_solid, pose="납작하게 눕혀 뽑아요. 서포트 없음"),
]
SKEWERS = [
    dict(len=SK_O_LEN, count=1, use="가운데 축(뒤로 2 mm, 고정 축·숫자 톱니 바퀴를 꿰고 앞에 얇은 고리)", at=[HOLE_O]),
    dict(len=SK_K_LEN, count=1, use="고정 축이 돌지 않게 붙잡는 꼬치(뒤판 뒤로 5 mm 나오게)", at=[HOLE_K]),
    dict(len=SK_C_LEN, count=1, use="받침 핀(받침 팔에 꼭 끼우고 탭핏 막대를 꿰어 앞에 얇은 고리)", at=[]),
    dict(len=SK_P_LEN, count=1, use="멈춤 폴 핀(받침 팔에 꼭 끼우고 앞에 얇은 고리)", at=[]),
    dict(len=SK_H_LEN, count=1, use="이음 핀(탭핏 막대에 꼭 끼워 앞으로 5 mm 나오게, 뒤로 꺾이는 끝을 꿰어요)", at=[]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(큰 바퀴 손잡이 기둥 구멍에 끝까지 꽂아요)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []

GUIDE = dict(
    principle="큰 바퀴와 숫자 톱니 바퀴는 같은 축에 있지만 따로 돌아요. 큰 바퀴에 박힌 스터드(짧은 기둥)가 한 바퀴에 한 번 탭핏 막대(받침 핀에서 시소처럼 도는 막대)의 팔을 눌러요. "
              "그러면 막대의 반대쪽 끝이 들리고, 거기 달린 꺾이는 끝이 톱니 하나를 밀어 숫자 톱니 바퀴를 이 하나(18°)만큼 돌려요. "
              "스터드가 지나가면 막대는 제 무게로(왼쪽 무게 판이 무거워요) 멈춤 기둥까지 돌아와요. 이때 꺾이는 끝은 이음 핀에서 접혀 이의 등을 타고 넘어가서 바퀴를 되돌리지 않고, 이를 넘으면 무게 혹의 무게로 다시 내려와요. "
              "멈춤 폴은 바퀴가 뒤로 도는 것을 막아요. 그래서 큰 바퀴를 몇 바퀴 돌렸는지 바늘 밑 숫자로 셀 수 있어요. 이가 20개라 20바퀴에 숫자 바퀴가 한 바퀴예요. "
              "숫자는 짝수(0, 2, 4, … 18)만 새기고 그 사이에는 눈금만 있어요. 바늘이 4 와 6 사이 눈금을 가리키면 5 예요. "
              "(말 풀이: 탭핏 = 툭 쳐서 움직이는 막대, 스터드 = 판에 세운 짧은 기둥, 멈춤 폴 = 톱니에 걸려 한쪽으로만 돌게 하는 걸쇠, 래칫 = 한쪽으로만 도는 톱니 바퀴, 무게 혹 = 무게를 더하려고 붙인 작은 덩어리, 육각 목 = 여섯 모가 난 기둥 모양이라 끼운 부품이 헛돌지 않는 곳.)",
    steps=[
        f"꼬치를 {SK_O_LEN} mm 1개, {SK_C_LEN} mm 1개, {SK_K_LEN} mm 3개, {HANDLE_LEN} mm 1개로 잘라요.",
        f"뒤판 뒤에서 {HOLE_O} 구멍에 {SK_O_LEN} mm 꼬치(뒤로 2 mm 나오게), {HOLE_K} 구멍에 {SK_K_LEN} mm 꼬치(뒤로 5 mm 나오게)를 꼭 끼워요. 고정 축을 받침이 뒤로 가게 두 꼬치에 끼워 뒤판까지 밀어요.",
        "큰 바퀴를 스터드가 앞으로 오게 고정 축의 둥근 목에 끼워요. 가볍게 돌아야 해요. 스터드를 왼쪽 위에 둬요.",
        f"받침 팔의 두 핀 구멍에 {SK_C_LEN} mm 꼬치(받침 핀)와 {SK_P_LEN} mm 꼬치(멈춤 폴 핀)를 꼭 끼워 뒷면과 같게 맞춰요. 받침 팔을 멈춤 기둥이 앞으로, 바늘이 위로 오게 육각 목(고정 축 위쪽의 여섯 모난 기둥)에 끼워요.",
        f"숫자 톱니 바퀴를 숫자가 앞으로 오게 가운데 꼬치에 끼우고, 멈춤 폴을 폴 핀에 끼워 끝이 이 사이에 얹히게 해요. 두 꼬치 앞에 얇은 고리를 하나씩 밀어 넣어요. 숫자 바퀴를 반시계 방향으로 돌려 0 이 바늘 밑에 오게 해요.",
        "시계 방향으로는 멈춤 폴에 막혀서 안 돌아가요. 0 을 지나쳤으면 폴 끝을 손가락으로 살짝 들고 되돌려요.",
        f"{SK_H_LEN} mm 꼬치(이음 핀)를 탭핏 막대의 작은 구멍에 앞으로 5 mm 나오게 꼭 끼우고, 뒤로 나온 핀에 꺾이는 끝을 무게 혹이 앞으로 오게 끼워요. 무게 혹이 막대의 무게 판 위에 얹혀요. 막대를 받침 핀에 끼워 꺾이는 끝이 톱니 바퀴 오른쪽 이 사이에, 팔이 멈춤 기둥 밑에 닿게 하고 앞에 얇은 고리를 끼워요.",
        f"{HANDLE_LEN} mm 꼬치를 큰 바퀴 손잡이 기둥 구멍에 앞에서 끝까지 꽂고, 손잡이를 잡고 큰 바퀴를 시계 방향으로 한 바퀴에 3초쯤 걸려 천천히 돌려요. 한 바퀴마다 바늘 밑 눈금이 하나씩 넘어가요.",
        "너무 빨리 돌리면 숫자 바퀴가 한 칸 넘게 돌아 셈이 틀릴 수 있어요. 거꾸로(반시계) 돌리면 스터드가 막대 팔 밑에 걸려 멈추니 억지로 돌리지 마요.",
    ],
    ask=["큰 바퀴를 한 바퀴 돌릴 때 숫자 톱니 바퀴는 몇 도 돌까요? 숫자 바퀴가 한 바퀴 돌려면 큰 바퀴를 몇 바퀴 돌려야 할까요?",
         "막대가 돌아올 때 꺾이는 끝이 접히지 않는다면 어떻게 될까요? 멈춤 폴을 들어 올린 채 돌리면 셈이 맞을까요?"],
    simplify=[
        f"축을 3D 모델 자리(뒤판 가운데, 높이 86 mm)에서 4 mm 위 {HOLE_O} 구멍(높이 90 mm)으로 옮겼어요. 큰 바퀴와 숫자 톱니 바퀴가 그 축 하나에서 따로 돌아요. 받침 핀과 멈춤 폴 핀은 받침 팔(모델의 받침 팔 2개를 한 몸으로 붙인 것)에 꽂은 꼬치 토막이고, 받침 팔은 고정 축의 육각 목에 끼워 돌지 않아요.",
        f"모델의 고정 축은 출력한 고정 축이에요. 큰 바퀴는 그 둥근 목에서 돌고, 받침 팔은 그 육각 목에 끼워 돌지 않아요. 큰 바퀴가 그 둘레를 다 쓸고 지나가서 받침 팔을 뒤판에 바로 꽂을 수 없기 때문이에요. 고정 축은 가운데 꼬치와 {HOLE_K} 의 꼬치 두 개로 뒤판에 붙어 돌지 않아요.",
        "이 20개·피치 18°·이 반지름 24~30 mm 는 모델과 같아요. 이 끝은 둥글게 깎아 두께 0.9 mm 쯤으로 했어요.",
        f"탭핏 막대를 꺾인 막대로 바꿨어요. 모델 치수 그대로면 스터드가 막대 끝을 거의 스치듯 지나서, 꼬치가 0.3 mm 만 놀아도 막대가 들리는 각이 0° 에서 35° 까지 바뀌어 셈이 틀려요. "
        f"그래서 스터드가 미는 팔은 받침 핀에서 아래로 40° 누워 있고(길이 {E_ARM:.1f} mm), 쉬는 자리는 받침 팔의 멈춤 기둥이 정해요. 받침 핀은 가운데 축에서 오른쪽 {C[0]:.1f} mm, 아래 {-C[1]:.1f} mm(모델 {MODEL_C[0]:.1f} mm, {-MODEL_C[1]:.1f} mm), 스터드는 반지름 {R_D:.1f} mm(모델 {MODEL_RD:.1f} mm)에서 돌아요. "
        "막대는 34° 쯤 들리고, 꼬치가 놀아도 31~37° 라서 늘 이 하나만 넘겨요.",
        "꺾이는 끝은 이음 핀에서 돌고, 앞으로 솟은 무게 혹이 막대의 무게 판 위에 얹혀 멈춰요(모델은 막대 속의 혀). 꺾이는 끝의 뾰족한 끝 아래는 60° 비탈로 깎아 돌아올 때 이 등을 잘 타고 넘어요.",
        f"출력 부품은 아주 가벼워(막대 1 g 쯤) 꼬치 마찰을 못 이기고 들린 채 멈출 수 있어서, 막대 왼쪽에 무게 판을, 꺾이는 끝 위에 무게 혹(앞으로 {Z_LUMP - Z_A[1]:.1f} mm)을 붙였어요. 무게 중심을 축에서 비켜 놓아 제 무게로 돌아오는 힘이 축 마찰의 3배를 넘어요. 판화에서 꺾이는 끝 아래의 둥근 배가 하는 일과 같아요.",
        f"멈춤 폴 핀을 반지름 {R_P:g} mm, {A_P:g}° 자리에 두었어요(모델 {MODEL_PH[0]:.1f} mm, {MODEL_PH[1]:g}°). 폴 핀 둘레의 통이 이 끝에 부딪히지 않게 조금 바깥으로 옮겼어요.",
        f"큰 바퀴의 테(반지름 {W_RIN:g}~{W_ROUT:g} mm)와 살 6개는 모델과 같아요. 손으로 돌릴 손잡이 꼬치(축에서 {HANDLE_R:g} mm)와 손잡이 기둥을 더했어요. 숫자 톱니 바퀴에 셈 숫자(짝수)와 눈금을 새기고 받침 팔에 바늘을 달았어요. 모델의 이름표·도는 화살표는 없어요.",
    ],
    note="모든 부품은 납작한 면을 바닥에 놓고 서포트 없이 뽑아요. 톱니 바퀴의 이, 꺾이는 끝, 멈춤 폴 끝이 닿는 면은 사포로 매끈하게 해요. 벽 3겹, 채움 20% 이상을 권해요. "
         "숫자는 0.6 mm 깊이로 새겨져요. 6 과 16 은 거꾸로 보면 9 처럼 보여서 밑줄을 그었어요. 큰 바퀴는 지름 146 mm 라 256 mm 출력판에 들어가요.",
)


# ═════════════════ 그림 ═════════════════
def _pose_rest():
    phi, b, k, th = rest_pose()
    return A_ASM, b, k, phi, th


@lru_cache(None)
def _pose_push():
    """막대가 가장 높이 들린 자세(스터드 극각, 막대 각, 꺾임 각, 톱니 바퀴 각, 폴 각)"""
    tr = trace()
    a, b, k, phi = max(tr, key=lambda t: t[1])
    return a, b, k, phi, _mech0().pawl(phi)


@lru_cache(None)
def _pose_fold():
    """돌아오며 꺾이는 끝이 가장 많이 꺾인 자세"""
    m = _mech0()
    tr = trace()
    best = max(tr, key=lambda t: t[2] - (m.kstop(t[1]) or 0.0))
    a, b, k, phi = best
    return a, b, k, phi, m.pawl(phi)


def _scene(f, pose, title, cols=("C", "S")):
    a, b, k, phi, th = pose
    f.board(cols=cols, rows=(1, 15))
    f.printed(_sh(_rot(wheel_plan(), a)), 0.35)
    f.path(_sh(_rot(stud_plan(), a)), "#fde7c8", "#9a3412", 1.4)
    f.printed(_sh(arm_plan()), 0.6, "hp2", 1.0)
    f.printed(_sh(peg_pedestal()), 0.6, "hp2", 1.0)
    f.path(_sh(peg_circle()), "#fde7c8", "#9a3412", 1.0)
    f.path(_sh(pointer_poly()), "#7c2d12", "#7c2d12", 0.8)
    f.printed(_sh(_rot(dial_plan(), phi)), 0.95)
    f.path(_sh(_rot(marks_plan(), phi)), "#7c2d12", "none", 0, 0.95)
    f.printed(pawl_world(th), 0.95, "hp2", 1.1)
    f.printed(nose_world(b, k), 0.95, "hp2", 1.1)
    f.printed(bar_world(b), 0.95)
    f.printed(lump_world(b, k), 1.0, "hp2", 1.6)
    for (x, y) in (O, PH_W(), C_W()):
        f.path(Point(x, y).buffer(K.RING_OD / 2, 32), "#dbe3ec", "#64748b", 0.9, 0.9)
    f.skewer_end(*O, HOLE_O, dy=-9.0)
    for (x, y) in (C_W(), PH_W(), H_W(b)):
        f.path(Point(x, y).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    f.path(Point(*handle_pt(a)).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.2)
    f.arc_arrow(O[0], O[1], W_ROUT + 4, 250, 200)
    f.arc_arrow(O[0], O[1], R_OUT + 4, 200, 245)
    X, _ = f.xy(0, 0)
    f.text(X, f.xy(0, 168)[1] - 22, title, "t", px=True)


def draw_assembly():
    f = K.Fig(1100, 1640)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    sc = 2.9
    f.at(550, 92 + 168 * sc, sc)
    rp = _pose_rest()
    a, b, k, phi, th = rp
    _scene(f, rp, "셈 0 에서 쉬는 모습(스터드는 왼쪽 위, 손잡이는 오른쪽 아래)")
    L, R = -96, 96
    n0 = _rot(number_text(0), phi).centroid
    f.label(*_sh(Point(polar(R_OUT - 2, 215))).coords[0], L, 32, "숫자 톱니 바퀴(이 20개)", "end")
    f.label(O[0] + n0.x, O[1] + n0.y, L, 112, "새긴 셈 숫자(짝수)·눈금", "end")
    f.label(*PH_W(), L, 132, "멈춤 폴", "end")
    f.label(*_sh(Point(polar(R_D, a))).coords[0], L, 152, "스터드(큰 바퀴에 붙음)", "end")
    f.label(*_sh(Point(polar(66, 200))).coords[0], L, 60, "큰 바퀴(맨 뒤)", "end")
    f.label(*_sh(Point(polar(33.5, POINTER_A))).coords[0], R, 158, "바늘(받침 팔)", "start")
    f.label(*C_W(), R, 128, "받침 핀", "start")
    f.label(*_sh(Point(PEG)).coords[0], R, 108, "멈춤 기둥", "start")
    f.label(*_sh(Point(N0[0] + C[0], N0[1] + C[1])).coords[0], R, 90, "꺾이는 끝", "start")
    lc = lump_world(b, k).centroid
    f.label(lc.x, lc.y, R, 78, "무게 혹(꺾이는 끝과 한 몸)", "start")
    f.label(*_sh(Point(C[0] + 13 * math.cos(PSI0 * DEG), C[1] + 13 * math.sin(PSI0 * DEG))).coords[0], R, 66, "탭핏 막대", "start")
    pc = _sh(_mech0().bar(b).intersection(Point(0, 0).buffer(math.hypot(*C) - 6.0))).centroid
    f.label(pc.x, pc.y, R, 52, "무게 판(막대와 한 몸)", "start")
    f.label(*handle_pt(a), R, 36, "손잡이", "start")
    sc2 = 2.25
    y2 = 92 + 168 * sc + 70
    pp, pf = _pose_push(), _pose_fold()
    f.at(280, y2 + 168 * sc2, sc2)
    _scene(f, pp, f"스터드가 막대를 눌러 이 하나를 미는 순간(막대 {pp[1] - b:.0f}° 들림)")
    f.at(820, y2 + 168 * sc2, sc2)
    _scene(f, pf, f"막대가 돌아오며 꺾이는 끝이 {pf[2] - _mech0().kstop(pf[1]):.0f}° 접힌 순간")
    base = y2 + 168 * sc2 - 8 * sc2 + 34
    lines = ["주황 빗금 = 출력 부품(큰 바퀴와 받침 팔은 뒤에 있어 옅게), 짙은 글자 = 숫자 톱니 바퀴에 새긴 셈 숫자, 갈색 원 = 꼬치, 회색 원 = 얇은 고리.",
             "큰 바퀴를 시계 방향으로 돌리면 스터드가 한 바퀴에 한 번 탭핏 막대의 팔을 눌러요. 막대 왼쪽 끝의 꺾이는 끝이 들리며 이 하나를 밀어 숫자 톱니 바퀴가 반시계로 18° 돌아요.",
             "스터드가 지나가면 막대는 왼쪽 무게 판의 무게로 돌아와 팔이 멈춤 기둥에 닿고, 꺾이는 끝은 이 등에 밀려 접혔다가 무게 혹의 무게로 다시 내려와요. 멈춤 폴은 톱니 바퀴가 뒤로 도는 것을 막아요."]
    for i, t in enumerate(lines):
        f.text(20, base + 18 * i, t, "s", "start", px=True)
    top = base + 80
    f.text(20, top, "옆모습: 가운데 축에서 받침 핀 쪽으로 자른 면(왼쪽이 뒤판, 가로는 앞으로 나온 거리, 스터드가 막대를 누르는 순간)", "h", "start", px=True)
    sv = 2.5
    oy3 = top + 30 + sv * 77
    _side(f, 90 + sv * BOARD_T, oy3, sv)
    f.h = oy3 + sv * 80 + 20
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def _side(f, ox, oy, sv):
    """세로 = 가운데 축에서 오른쪽(받침 핀 쪽)으로 잰 거리, 가로 = z"""
    f.at(ox, oy, sv)
    f.path(box(-BOARD_T, -76, 0, 76), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(box(Z_FL[0], -9, Z_FL[1], 9), 0.9)
    f.printed(box(Z_RND[0], -SPINDLE_D / 2, Z_RND[1], SPINDLE_D / 2), 0.9)
    f.printed(box(Z_HEX[0], -HEX_AF / 2, Z_HEX[1], HEX_AF / 2), 0.9)
    f.printed(box(Z_W[0], -W_ROUT, Z_W[1], -SPINDLE_D / 2 - 0.2), 0.5)
    f.printed(box(Z_W[0], SPINDLE_D / 2 + 0.2, Z_W[1], W_ROUT), 0.5)
    f.printed(box(Z_W[1], R_D - RS, Z_BAR[1], R_D + RS), 1.0, "hp2", 1.0)
    f.printed(box(Z_W[1], -HANDLE_R - HANDLE_PAD, Z_POST, -HANDLE_R + HANDLE_PAD), 1.0, "hp2", 1.0)
    f.path(box(HANDLE_Z0, -HANDLE_R - K.SKEWER_D / 2, HANDLE_Z0 + HANDLE_LEN, -HANDLE_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(Z_ARM[0], -11, Z_ARM[1], C[0] + 5.6), 0.8, "hp2", 1.0)
    pb = peg_pedestal().bounds
    f.printed(box(Z_ARM[1], pb[0], Z_A[1], pb[2]), 1.0, "hp2", 1.0)
    f.printed(box(Z_A[1] - 0.01, PEG[0] - PEG_R, Z_BAR[1], PEG[0] + PEG_R), 1.0, "hp2", 1.0)
    f.printed(box(Z_A[0], -R_OUT, Z_A[1], R_OUT), 0.95)
    xn0, xn1 = C[0] + N0[0], C[0] + H0[0] + RB
    lb = nose_lump().bounds
    f.printed(box(Z_A[1] - 0.01, C[0] + lb[0], Z_LUMP, C[0] + lb[2]), 1.0, "hp2", 1.6)
    f.printed(box(Z_A[0], xn0, Z_A[1], xn1), 0.95, "hp2", 1.1)
    xb0, xb1 = C[0] + bar_rest().bounds[0], C[0] + E_ARM * math.cos(PSI0 * DEG) + HW
    f.printed(box(Z_BAR[0], xb0, Z_BAR[1], xb1), 0.95)
    f.path(box(SK_O_Z[0], -K.SKEWER_D / 2, SK_O_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(box(SK_C_Z[0], C[0] - K.SKEWER_D / 2, SK_C_Z[1], C[0] + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(box(SK_H_Z[0], C[0] + H0[0] - K.SKEWER_D / 2, SK_H_Z[1], C[0] + H0[0] + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    for (z0, y) in ((Z_RING_O[0], 0.0), (Z_RING_C[0], C[0])):
        f.printed(box(z0, y - K.RING_OD / 2, z0 + RING_T, y + K.RING_OD / 2), 1.0, sw=0.9)
    T = 62.0
    f.label(Z_W[1] + 3, R_D + 2, T, 72, f"스터드(큰 바퀴와 한 몸, 지름 {2 * RS:g})", "start")
    f.label(Z_BAR[1] - 1, PEG[0], T, 60, "멈춤 기둥(받침 팔과 한 몸)", "start")
    f.label(Z_BAR[1] - 2, xb1 - 3, T, 50, f"탭핏 막대 {Z_BAR[1] - Z_BAR[0]:g}", "start")
    f.label(SK_C_Z[1] - 0.5, C[0], T, 40, f"받침 핀 {SK_C_LEN} mm + 고리", "start")
    f.label(Z_A[1] - 1, xn0 + 3, T, 30, f"꺾이는 끝 {Z_A[1] - Z_A[0]:g}", "start")
    f.label(Z_ARM[1] - 1, C[0] - 15, T, 20, f"받침 팔 {Z_ARM[1] - Z_ARM[0]:g}", "start")
    f.label(Z_A[1] - 1, -R_OUT + 4, T, -20, f"숫자 톱니 바퀴 {Z_A[1] - Z_A[0]:g}", "start")
    f.label(SK_O_Z[1] - 0.5, 0, T, 6, f"가운데 꼬치 {SK_O_LEN} mm + 고리", "start")
    f.label(Z_HEX[1] - 1, -HEX_AF / 2 + 1, T, -8, "고정 축(육각 목·둥근 목·받침)", "start")
    f.label(Z_W[1] - 1, -W_ROUT + 3, T, -40, f"큰 바퀴 {Z_W[1] - Z_W[0]:g}", "start")
    f.label(Z_POST - 1, -HANDLE_R + HANDLE_PAD - 1, T, -56, f"손잡이 기둥(구멍 깊이 {HANDLE_GRIP:g})", "start")
    f.label(HANDLE_Z0 + HANDLE_LEN - 2, -HANDLE_R, T, -72, f"손잡이 꼬치 {HANDLE_LEN} mm", "start")
    f.text(-BOARD_T / 2, -80, "뒤판", "s")


def draw_parts():
    f = K.Fig(1080, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 7개와 꼬치 자르기 표", "h", "start", px=True)
    s = 1.55
    f.at(150, 205, s)
    f.text(150, 62, "① 큰 바퀴 (뒷면이 아래)", "t", px=True)
    f.printed(wheel_plan(), 0.9)
    f.path(stud_plan(), "#fde7c8", "#9a3412", 1.3)
    f.path(post_plan(), "#fde7c8", "#9a3412", 1.1)
    f.dimension(-W_ROUT, -W_ROUT - 6, W_ROUT, -W_ROUT - 6, f"지름 {2 * W_ROUT:g}", (0, 13))
    f.label(R_D, 0, W_ROUT - 10, W_ROUT + 4, f"스터드 지름 {2 * RS:g}", "start")
    f.text(150, 205 + s * W_ROUT + 50, f"판 {Z_W[1] - Z_W[0]:g}, 스터드 높이 {Z_BAR[1] - Z_W[1]:g}, 손잡이 기둥 {Z_POST - Z_W[1]:g}", "s", px=True)
    f.text(150, 205 + s * W_ROUT + 66, f"스터드 반지름 {R_D:.1f}, 손잡이 구멍 반지름 {HANDLE_R:g}(Ø{K.FIT_D:g}, 바닥 1)", "s", px=True)
    # ② 고정 축
    s2 = 2.4
    f.at(410, 160, s2)
    f.text(410, 62, "② 고정 축 (받침이 아래)", "t", px=True)
    f.printed(affinity.translate(spindle_flange(), -O[0], -O[1]), 0.9)
    f.printed(affinity.translate(spindle_round(), -O[0], -O[1]), 0.6, "hp2", 1.0)
    f.printed(affinity.translate(spindle_hex(), -O[0], -O[1]), 0.95)
    f.text(410, 160 + s2 * 32 + 20, f"받침 4 + 둥근 목 Ø{SPINDLE_D:g} + 육각 목 {HEX_AF:g}", "s", px=True)
    f.text(410, 160 + s2 * 32 + 36, f"꼭 끼는 구멍 Ø{K.FIT_D:g} 두 개(사이 20)", "s", px=True)
    # ③ 받침 팔
    s3 = 3.0
    f.at(600, 230, s3)
    f.text(720, 62, "③ 받침 팔 (뒷면이 아래)", "t", px=True)
    f.printed(arm_plan(), 0.9)
    f.path(peg_circle(), "#fde7c8", "#9a3412", 1.2)
    f.label(*C, C[0] + 6, 22, f"받침 핀 구멍 Ø{K.FIT_D:g}", "start")
    f.label(*PH, 8, 46, "멈춤 폴 핀 구멍", "start")
    f.label(*polar(32, POINTER_A), 14, 32, "바늘", "start")
    f.label(*PEG, C[0] + 4, -14, f"멈춤 기둥 높이 {Z_BAR[1] - Z_ARM[1]:g}(아래 {Z_A[1] - Z_ARM[1]:g} 은 굵은 받침대)", "start")
    f.label(0, 0, 8, -16, f"육각 구멍 {HEX_AF + HEX_CLR:g}", "start")
    f.text(720, 230 + s3 * 20 + 26, f"팔 두께 {Z_ARM[1] - Z_ARM[0]:g}", "s", px=True)
    # ④ 숫자 톱니 바퀴
    s4 = 3.4
    f.at(130, 560, s4)
    f.text(130, 432, "④ 숫자 톱니 바퀴 (숫자가 위)", "t", px=True)
    f.printed(dial_plan(), 0.95)
    f.path(marks_plan(), "#7c2d12", "none", 0, 0.95)
    f.text(130, 560 + s4 * R_OUT + 22, f"이 {N_T}개, 이끝 반지름 {R_OUT:g}, 이뿌리 {R_ROOT:g}", "s", px=True)
    f.text(130, 560 + s4 * R_OUT + 38, f"두께 {Z_A[1] - Z_A[0]:g}, 새김 깊이 {ENG:g}", "s", px=True)
    # ⑤ 탭핏 막대
    s5 = 3.4
    f.at(330 - C[0] * 0, 545, s5)
    f.text(390, 432, "⑤ 탭핏 막대", "t", px=True)
    f.printed(bar_rest(), 0.95)
    f.label(0, 0, -4, 18, f"받침 구멍 Ø{K.TURN_D:g}", "end")
    f.label(*H0, -4, -18, f"이음 핀 구멍 Ø{K.FIT_D:g}", "start")
    f.label(*polar(E_ARM, PSI0), 16, -6, "스터드가 누르는 팔", "start")
    pc = bar_plate().centroid
    f.label(pc.x, pc.y, pc.x + 2, -27, "무게 판", "start")
    # ⑥ 꺾이는 끝
    f.at(620, 545, s5)
    f.text(640, 432, "⑥ 꺾이는 끝", "t", px=True)
    f.printed(nose_rest(), 0.95, "hp2", 1.1)
    f.label(*N0, N0[0] - 2, 12, "코끝", "end")
    f.label(*H0, H0[0] + 8, 12, f"이음 구멍 Ø{K.TURN_D:g}", "start")
    f.printed(nose_lump(), 1.0, "hp2", 1.6)
    lc = nose_lump().centroid
    f.label(lc.x, lc.y, lc.x + 4, -17, f"무게 혹(위로 {Z_LUMP - Z_A[1]:.1f} 더 솟음)", "start")
    # ⑦ 멈춤 폴
    f.at(940 + PH[0] * 0, 545, s5)
    f.text(920, 432, "⑦ 멈춤 폴", "t", px=True)
    f.printed(affinity.translate(pawl_rest(), -PH[0], -PH[1]), 0.95, "hp2", 1.1)
    f.label(0, 0, 8, 10, f"핀 구멍 Ø{K.TURN_D:g}", "start")
    f.text(780, 680, f"⑤ ⑥ ⑦ 두께 {Z_A[1] - Z_A[0]:g}", "s", px=True)
    # 표
    x0, y0 = 40, 760
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  구멍 {', '.join(sk['at'])}" if sk["at"] else ""), "t", "start", px=True)
        f.text(x0 + 8, yy + 15, sk["use"], "s", "start", px=True)
    xr = 620
    f.text(xr, y0, "멈춤 고리·더 살 것", "h", "start", px=True)
    f.text(xr + 8, y0 + 28, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개, 두꺼운 것 {RINGS[4]}개", "t", "start", px=True)
    f.text(xr + 8, y0 + 50, "가운데 꼬치·받침 핀·멈춤 폴 핀에 하나씩 끼워요.", "s", "start", px=True)
    f.text(xr + 8, y0 + 74, "더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(xr + 8, y0 + 98, "모두 서포트 없이 뽑혀요. 큰 바퀴가 가장 커요(지름 146 mm).", "s", "start", px=True)
    f.h = y0 + 28 + 36 * len(SKEWERS) + 20
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    a, b, k, phi, th = _pose_rest()
    base = box(-95, 5.5, 95, K.BASE_TOP)
    spn = [_sh(affinity.translate(spindle_flange(), -O[0], -O[1])).union(Point(*O).buffer(SPINDLE_D / 2))]
    whl = [_sh(_rot(wheel_plan(), a)), _sh(_rot(stud_plan(), a))]
    arm = [_sh(arm_plan()), _sh(peg_pedestal()), _sh(peg_circle())]
    stubs = [Point(*C_W()).buffer(K.SKEWER_D / 2 + 0.4, 24), Point(*PH_W()).buffer(K.SKEWER_D / 2 + 0.4, 24)]
    dial = [_sh(_rot(dial_plan(), phi)), pawl_world(th)]
    rings1 = [Point(*O).buffer(K.RING_OD / 2 - 0.2, 32), Point(*PH_W()).buffer(K.RING_OD / 2 - 0.2, 32)]
    bar = [nose_world(b, k), bar_world(b), Point(*C_W()).buffer(K.RING_OD / 2 - 0.2, 32)]
    hc = Point(*handle_pt(a)).buffer(K.SKEWER_D / 2 + 0.4, 24)
    ax = [("뒤판", BOARD_T, "board")]
    sk2 = [HOLE_O, HOLE_K]
    steps = [
        dict(cap=f"꼬치를 {SK_O_LEN}·{SK_K_LEN}·{SK_C_LEN}·{SK_P_LEN}·{SK_H_LEN}·{HANDLE_LEN} mm 로 1개씩 잘라요. 얇은 고리 3개를 준비해요.", old=[base]),
        dict(cap=f"{HOLE_O} 에 {SK_O_LEN} mm(뒤로 2 mm), {HOLE_K} 에 {SK_K_LEN} mm(뒤로 5 mm) 꼬치를 꽂고, 고정 축을 받침이 뒤로 가게 끼워요.",
             new=spn, old=[base], sk=sk2,
             stack=ax + [("", Z_FL[0], "gap"), ("받침 4", Z_FL[1] - Z_FL[0], "new"), ("둥근 목", Z_RND[1] - Z_RND[0], "new"), ("육각 목", Z_HEX[1] - Z_HEX[0], "new")],
             stack_title="고정 축 옆모습"),
        dict(cap="큰 바퀴를 스터드가 앞으로 오게 둥근 목에 끼워요. 스터드는 왼쪽 위에 둬요. 가볍게 돌아야 해요.",
             new=whl, old=[base] + spn, sk_old=sk2,
             stack=ax + [("", Z_W[0], "gap"), ("바퀴 5", Z_W[1] - Z_W[0], "new"), ("스터드", Z_BAR[1] - Z_W[1], "new")], stack_title="큰 바퀴와 스터드 옆모습"),
        dict(cap=f"받침 팔에 {SK_C_LEN} mm(받침 핀)와 {SK_P_LEN} mm(폴 핀) 꼬치를 꼭 끼우고, 바늘이 위로 오게 육각 목에 끼워요.",
             new=arm + stubs, old=[base] + spn + whl, sk_old=sk2,
             stack=ax + [("", Z_ARM[0], "gap"), ("팔 5", Z_ARM[1] - Z_ARM[0], "new"), ("멈춤 기둥", Z_BAR[1] - Z_ARM[1], "new")], stack_title="받침 팔 옆모습"),
        dict(cap="숫자 톱니 바퀴를 가운데 꼬치에, 멈춤 폴을 폴 핀에 끼우고 고리 2개를 끼워요. 숫자 바퀴를 반시계로 돌려 0 을 바늘 밑에 맞춰요.",
             new=dial + rings1, old=[base] + whl + arm, sk_old=sk2,
             stack=ax + [("", Z_A[0], "gap"), ("톱니 5", Z_A[1] - Z_A[0], "new"), ("", Z_RING_O[0] - Z_A[1], "gap"), ("고리", RING_T, "ring")], stack_title="가운데 꼬치 옆모습"),
        dict(cap=f"막대에 {SK_H_LEN} mm 꼬치(이음 핀)를 앞으로 5 mm 나오게 끼우고, 뒤로 나온 핀에 꺾이는 끝을 끼워 무게 혹을 무게 판에 얹어요. 막대를 받침 핀에 꿰어 팔이 멈춤 기둥 밑에 닿게 하고 고리를 끼워요.",
             new=bar, old=[base] + whl + arm + dial, sk_old=sk2,
             stack=ax + [("", Z_A[0], "gap"), ("꺾이는 끝", Z_A[1] - Z_A[0], "new"),
                         ("", Z_BAR[0] - Z_A[1], "gap"), ("막대", Z_BAR[1] - Z_BAR[0], "new"), ("핀 앞", SK_H_FRONT, "new")],
             stack_title="이음 핀 옆모습"),
        dict(cap=f"{HANDLE_LEN} mm 꼬치를 큰 바퀴의 손잡이 기둥 구멍에 앞에서 끝까지 꽂아요.",
             new=[hc], old=[base] + whl + arm + dial + bar, sk_old=sk2,
             stack=[("구멍 바닥", HOLE_FLOOR, "old"), ("기둥", Z_POST - HANDLE_Z0, "old"), ("앞으로 나옴", HANDLE_LEN - HANDLE_GRIP, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이로 큰 바퀴를 시계 방향으로 한 바퀴에 3초쯤 걸려 천천히 돌려요. 한 바퀴마다 바늘 밑 눈금이 하나씩 넘어가요(숫자는 짝수만).",
             old=[base] + whl + arm + dial + bar + [hc], sk_old=sk2,
             spin=[(O[0], O[1], W_ROUT + 3, 250, 200), (O[0], O[1], R_OUT + 3, 200, 245)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("C", "S"), rows=(1, 15), turn=0, per_row=4, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로. 셈 0 의 쉬는 자세."""
    a, b, k, phi, th = _pose_rest()
    cx, cy = C_W()
    px, py = PH_W()
    hx, hy = H_W(b)
    return dict(
        turn=0,
        view=dict(az=-26, el=16, zoom=1.45),
        steps=[
            dict(text=f"무대는 세워서 써요. 꼬치를 {SK_O_LEN} mm 1개, {SK_C_LEN} mm 1개, {SK_K_LEN} mm 3개, {HANDLE_LEN} mm 1개로 잘라요. 얇은 고리 3개를 준비해요.", add=[]),
            dict(text=f"{HOLE_O} 구멍에 {SK_O_LEN} mm 꼬치를 뒤로 2 mm 나오게, {HOLE_K} 구멍에 {SK_K_LEN} mm 꼬치를 뒤로 5 mm 나오게 꽂아요. 고정 축을 받침이 뒤로 가게 두 꼬치에 끼워 뒤판까지 밀어요.",
                 add=[dict(kind="skewer", len=SK_O_LEN, at=HOLE_O, solid=sk_solid(*O, *SK_O_Z)),
                      dict(kind="skewer", len=SK_K_LEN, at=HOLE_K, solid=sk_solid(*KEY, *SK_K_Z)),
                      dict(kind="print", file="076-spindle.stl", solid=spindle_asm())]),
            dict(text="큰 바퀴를 스터드가 앞으로 오게 고정 축의 둥근 목에 끼워요. 스터드는 왼쪽 위에 둬요. 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="076-wheel.stl", solid=wheel_asm(a))]),
            dict(text=f"받침 팔의 두 핀 구멍에 {SK_C_LEN} mm 꼬치(받침 핀)와 {SK_P_LEN} mm 꼬치(멈춤 폴 핀)를 꼭 끼워 뒷면과 같게 맞추고, 바늘이 위로 오게 육각 목에 끼워요.",
                 add=[dict(kind="skewer", len=SK_C_LEN, at="받침 핀", solid=sk_solid(cx, cy, *SK_C_Z)),
                      dict(kind="skewer", len=SK_P_LEN, at="폴 핀", solid=sk_solid(px, py, *SK_P_Z)),
                      dict(kind="print", file="076-arm.stl", solid=arm_asm())]),
            dict(text="숫자 톱니 바퀴를 숫자가 앞으로 오게 가운데 꼬치에, 멈춤 폴을 폴 핀에 끼워요. 두 꼬치 앞에 얇은 고리를 0.5 mm 띄워 끼우고, 숫자 바퀴를 반시계 방향으로 돌려 0 을 바늘 밑에 맞춰요(시계 방향은 멈춤 폴에 막혀요).",
                 add=[dict(kind="print", file="076-dial.stl", solid=dial_asm(phi)),
                      dict(kind="print", file="076-pawl.stl", solid=K.prism(pawl_world(th), *Z_A)),
                      dict(kind="ring", t=2, solid=ring_solid(*O, Z_RING_O[0])),
                      dict(kind="ring", t=2, solid=ring_solid(px, py, Z_RING_P[0]))]),
            dict(text=f"{SK_H_LEN} mm 꼬치(이음 핀)를 탭핏 막대의 작은 구멍에 앞으로 5 mm 나오게 꼭 끼우고, 뒤로 나온 핀에 꺾이는 끝을 끼워 무게 혹이 막대의 무게 판 위에 얹히게 해요. 막대를 받침 핀에 꿰어 팔이 멈춤 기둥 밑에 닿게 하고, 앞에 얇은 고리를 끼워요.",
                 add=[dict(kind="skewer", len=SK_H_LEN, solid=sk_solid(hx, hy, *SK_H_Z)),
                      dict(kind="print", file="076-nose.stl", solid=nose_asm(b, k)),
                      dict(kind="print", file="076-tappet.stl", solid=K.prism(bar_world(b), *Z_BAR)),
                      dict(kind="ring", t=2, solid=ring_solid(cx, cy, Z_RING_C[0]))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 큰 바퀴의 손잡이 기둥 구멍에 앞에서 끝까지 꽂아요. 앞으로 {HANDLE_LEN - HANDLE_GRIP:g} mm 나와요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(a))]),
            dict(text="손잡이를 잡고 큰 바퀴를 시계 방향으로 한 바퀴에 3초쯤 걸려 천천히 돌려요. 한 바퀴마다 숫자 톱니 바퀴가 이 하나만큼 돌아 바늘 밑 눈금이 하나씩 넘어가요. 숫자는 짝수만 있어서 4 와 6 사이 눈금은 5 예요. 거꾸로 돌리면 스터드가 막대 팔 밑에 걸려 멈춰요.", add=[]),
        ])


# ═════════════════ 검사 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def vol(m):
    return float(m.volume())


def _bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _tip_width(g, depth=0.5):
    """g 의 가장 바깥(축에서 먼) 끝에서 depth 안쪽 반지름에서 잰 끝 두께(가장 얇은 것)"""
    out = []
    for p in K.D.polys(g):
        rmax = max(math.hypot(x, y) for x, y in p.exterior.coords)
        ring = Point(0, 0).buffer(rmax - depth, 720).exterior
        seg = p.intersection(ring)
        out.append(seg.length)
    return min(out)


def _teeth_tip():
    band = Point(0, 0).buffer(R_OUT + 1, 720).difference(Point(0, 0).buffer(R_ROOT + 0.3, 720))
    return _tip_width(saw_plan().intersection(band))


def _local_tip(g, apex, depth=0.5):
    """뾰족한 끝 apex(둥글게 깎기 전 꼭짓점)에서: 실제 끝에서 depth 안쪽의 두께(apex 둘레 원과 g 가 만나는 가장 긴 줄)"""
    d0 = g.exterior.distance(Point(apex)) if not g.contains(Point(apex)) else 0.0
    ring = Point(apex).buffer(d0 + depth, 720).exterior
    seg = g.intersection(ring)
    return max((s.length for s in getattr(seg, "geoms", [seg])), default=0.0)


def _slice(m, z):
    g = Polygon()
    for ring in m.slice(z).to_polygons():
        if len(ring) >= 3:
            g = g.symmetric_difference(Polygon([(float(x), float(y)) for x, y in ring]).buffer(0))
    return g


def _overhang(m):
    """뽑는 자세(바닥 z 0)에서 위층 모양이 바로 아래층 밖으로 나간 넓이 최대(mm²)"""
    top = m.bounding_box()[5]
    zs = [0.25 + 0.5 * i for i in range(int((top - 0.25) / 0.5) + 1)]
    worst, prev = 0.0, None
    for z in zs:
        g = _slice(m, z)
        if prev is not None:
            worst = max(worst, g.difference(prev.buffer(0.05)).area)
        prev = g
    return worst


RHO_PLA = 1.24e-3                        # g/mm³
FILL = 0.55                              # 채움 20 %·벽 3겹일 때 실제 무게 / 꽉 찬 무게(어림)
G_ACC = 9.81e-3                          # N/g
MU = 0.3                                 # PLA 끼리·꼬치 마찰 계수(넉넉하게)
ARM_HUB = 11.0                           # 받침 팔 가운데 둘레 반지름(큰 바퀴 앞을 막음)
FLANGE_R = 9.0                           # 고정 축 받침 반폭(큰 바퀴 뒤를 막음)


def _mass_xy(parts):
    """(평면 모양, 두께) 목록 → 무게(g), 무게 중심 x, y"""
    w = sum(g.area * t for g, t in parts)
    x = sum(g.centroid.x * g.area * t for g, t in parts) / w
    y = sum(g.centroid.y * g.area * t for g, t in parts) / w
    return w * RHO_PLA * FILL, x, y


def bar_mass(m, b):
    return _mass_xy([(m.bar(b), Z_BAR[1] - Z_BAR[0])])


def nose_mass(m, b, k):
    return _mass_xy([(m.nose(b, k), Z_A[1] - Z_A[0]), (m.lump(b, k), Z_LUMP - Z_A[1])])


def pawl_mass(m, th):
    return _mass_xy([(m.pawl_at(th), Z_A[1] - Z_A[0])])


def wheel_tilt():
    """큰 바퀴가 둥근 목 위에서 기울 수 있는 가장 큰 각(rad): 앞은 받침 팔 가운데(반지름 ARM_HUB), 뒤는 고정 축 받침(FLANGE_R)에 막혀요"""
    return math.atan(((Z_ARM[0] - Z_W[1]) + (Z_W[0] - Z_FL[1])) / (ARM_HUB + FLANGE_R))


def fold_energy(m, tr):
    """막대가 돌아오는 동안 1° 넘게 내려올 때마다: 막대·꺾이는 끝 무게가 내려가며 내놓는 일 ÷ 두 축(받침 핀·이음 핀) 마찰이 먹는 일.
    꺾이는 끝이 이 등에 얹혀 들리는 몫은 무게 중심 높이에 들어 있어요. 가장 작은 값과 그 구간(막대 각)"""
    i0 = max(range(len(tr)), key=lambda i: tr[i][1])
    fr = MU * K.TURN_D / 2 * G_ACC

    def U(b, k):
        mb, _, yb = bar_mass(m, b)
        mn, _, yn = nose_mass(m, b, k)
        return G_ACC * (mb * yb + mn * yn), mb, mn
    best = (1e9, 0.0, 0.0)
    a0, b0, k0, _ = tr[i0]
    u0, mb, mn = U(b0, k0)
    kk = 0.0
    for a, b, k, phi in tr[i0 + 1:]:
        kk += abs(k - k0)
        k0 = k
        if b0 - b < 1.0 and b > m.b_rest + 1e-6:
            continue
        if b0 - b < 1e-6:
            break
        u1, _, _ = U(b, k)
        w = fr * ((mb + mn) * (b0 - b) + mn * kk) * DEG
        r = (u0 - u1) / w
        if r < best[0]:
            best = (r, b - m.b_rest, b0 - m.b_rest)
        b0, u0, kk = b, u1, 0.0
    return best


def hold_lock(m):
    """쉬는 자리마다: 숫자 바퀴가 뒤로(시계) 끌려 곧은 면이 멈춤 폴 끝을 밀 때, 그 힘(면 마찰이 어느 쪽이든)이 폴을 이 쪽(반시계)으로
    돌리는 팔 길이의 가장 작은 값(mm, + 면 더 물림), 폴 끝이 곧은 면에 물린 깊이, 잰 곳 수"""
    _, res = run(4, "back")
    worst, dep, n = 1e9, 1e9, 0
    for r in res:
        phi = r[1]
        th = m.pawl(phi)
        pw = m.pawl_at(th)
        it = pw.buffer(0.05).intersection(m.rotA(phi))
        if it.is_empty or it.area < 0.005:
            continue
        c = it.centroid
        rc = math.hypot(c.x, c.y)
        t = (c.y / rc, -c.x / rc)                          # 면이 뒤로(시계) 움직이는 쪽
        rad = (c.x / rc, c.y / rc)
        lx, ly = c.x - m.P[0], c.y - m.P[1]
        for mu_s in (-MU, MU):
            fx, fy = t[0] + mu_s * rad[0], t[1] + mu_s * rad[1]
            worst = min(worst, (lx * fy - ly * fx) / math.hypot(fx, fy))
        dep = min(dep, (R_OUT - TIP_R) - pw.distance(Point(0, 0)))
        n += 1
    return worst, dep, n


def overrun():
    """스터드가 막대를 칠 때 숫자 바퀴가 가장 빨리 도는 빠르기(큰 바퀴의 몇 배)와, 거기서 숫자 바퀴 혼자 기세로 다음 칸까지 가는 데 드는 일.
    그 일만큼의 운동에너지가 되는 큰 바퀴 빠르기(바퀴/초)"""
    from shapely import contains_xy
    m = _mech0()
    tr = trace()
    ratio, phi_m, prev = 0.0, tr[0][3], None
    for a, b, k, phi in tr:
        if prev is not None and b > prev[1] + 1e-6 and prev[0] > a:
            rr = (phi - prev[3]) / (prev[0] - a)
            if rr > ratio:
                ratio, phi_m = rr, phi
        prev = (a, b, k, phi)
    phi0 = tr[0][3]
    _, res = run(1, "back")
    room = res[0][1] + Q - phi_m                           # 다음 칸 자리까지 남은 각
    g = dial_plan()
    x0, y0, x1, y1 = g.bounds
    X, Y = np.meshgrid(np.arange(x0, x1, 0.5) + 0.25, np.arange(y0, y1, 0.5) + 0.25)
    msk = contains_xy(g, X, Y)
    t = Z_A[1] - Z_A[0]
    inertia = float((X ** 2 + Y ** 2)[msk].sum() * 0.25 * t * RHO_PLA * FILL)     # g·mm²
    md = g.area * t * RHO_PLA * FILL
    e_f = MU * md * G_ACC * K.TURN_D / 2 * room * DEG
    mp = pawl_mass(m, 0.0)[0]
    ys = [pawl_mass(m, m.pawl(phi0 + d))[2] for d in np.arange(0.0, Q + 0.01, 0.25)]
    e_p = mp * G_ACC * (max(ys) - ys[0])
    e = e_f + e_p
    w_dial = math.sqrt(2 * e * 1e-3 / (inertia * 1e-9))
    return dict(ratio=ratio, room=room, m=md, e_f=e_f, e_p=e_p, e=e, rps=w_dial / ratio / (2 * math.pi))


def reverse_jam(m):
    """큰 바퀴를 거꾸로(반시계) 돌릴 때 스터드가 쉬는 막대에 처음 닿는 스터드 극각과, 미는 힘이 막대를 받침 핀 둘레로 반시계(멈춤 기둥 쪽)로 돌리는 팔 길이"""
    b = m.b_rest
    a = -90.0
    while a < 90.0:
        S = stud_circle(a)
        it = m.bar(b).intersection(S)
        if it.area > EPS:
            c = it.centroid
            sx, sy = polar(R_D, a)
            nx, ny = c.x - sx, c.y - sy
            ln = math.hypot(nx, ny)
            nx, ny = nx / ln, ny / ln
            return a, (c.x - m.c[0]) * ny - (c.y - m.c[1]) * nx
        a += 0.25
    return None


SHIFT_CASES = ([dict(dC=(SHIFT, 0.0)), dict(dC=(-SHIFT, 0.0)), dict(dC=(0.0, SHIFT)), dict(dC=(0.0, -SHIFT)),
                dict(dA=(SHIFT, 0.0)), dict(dA=(-SHIFT, 0.0)), dict(dA=(0.0, SHIFT)), dict(dA=(0.0, -SHIFT)),
                dict(dW=(SHIFT, 0.0)), dict(dW=(-SHIFT, 0.0)), dict(dW=(0.0, SHIFT)), dict(dW=(0.0, -SHIFT)),
                dict(dP=(SHIFT, 0.0)), dict(dP=(-SHIFT, 0.0)), dict(dP=(0.0, SHIFT)), dict(dP=(0.0, -SHIFT)),
                dict(dC=(SHIFT, 0.0), dW=(-SHIFT, 0.0)), dict(dC=(-SHIFT, 0.0), dW=(SHIFT, 0.0)),
                dict(dC=(SHIFT, 0.0), dA=(-SHIFT, 0.0)), dict(dC=(-SHIFT, 0.0), dA=(SHIFT, 0.0)),
                dict(dC=(0.0, SHIFT), dA=(0.0, -SHIFT)), dict(dC=(0.0, -SHIFT), dA=(0.0, SHIFT))])


def check():
    rows = []
    m = _mech0()
    # 1 자리
    rows.append(K.row("가운데 축과 붙잡는 꼬치가 뒤판 구멍 위", K.name_of(*O) == HOLE_O and K.name_of(*KEY) == HOLE_K and abs(O[1] - MODEL_O[1]) <= 5.0,
                      f"가운데 축 {HOLE_O} {O}(모델 ({MODEL_O[0]:g}, {MODEL_O[1]:g}) 에서 {abs(O[1] - MODEL_O[1]):g} mm 위), 붙잡는 꼬치 {HOLE_K}. 받침 핀·폴 핀은 받침 팔(전용 받침)에 뚫은 구멍이라 격자와 상관없어요"))
    rows.append(K.row("톱니 20개·피치 18°·반지름 24~30 mm(모델과 같음), 큰 바퀴 테 58~73 mm·살 6개",
                      N_T == 20 and abs(Q - 18.0) < 1e-9 and R_OUT == 0.60 * K.UNIT and R_ROOT == 0.48 * K.UNIT and W_SPOKES == 6 and abs(W_RIN - 1.16 * K.UNIT) < 0.1 and abs(W_ROUT - 1.45 * K.UNIT) < 0.6,
                      f"이 {N_T}개, 이끝 {R_OUT:g}, 이뿌리 {R_ROOT:g}, 테 {W_RIN:g}~{W_ROUT:g}(모델 58~72.5)"))
    # 2 셈: 첫 바퀴(손으로 맞춘 자리에서 시작) 뒤 20바퀴
    phi_end, res = run(21, "back")
    fails = [r[6] for r in res if r[6]]
    incs = [r[1] - r[0] for r in res]
    total = res[-1][1] - res[0][1] if not fails else 0.0
    steady = incs[1:]
    rows.append(K.row("큰 바퀴 20바퀴에 숫자 톱니 바퀴가 꼭 한 바퀴(바퀴마다 이 하나 18°)",
                      not fails and len(res) == 21 and all(abs(v - Q) < 0.05 for v in steady) and abs(total - 360.0) < 0.1 and abs(incs[0] - Q) < 1.0,
                      f"스터드·막대·꺾이는 끝·톱니·멈춤 폴의 실제 윤곽을 0.5° 마다 맞대어 밀며 큰 바퀴를 21바퀴 돌렸어요. 첫 바퀴(손으로 맞춘 자리에서 시작) {incs[0]:.2f}°, "
                      f"그 뒤 바퀴마다 {min(steady):.2f}° ~ {max(steady):.2f}°, 20바퀴 합 {total:.2f}°"
                      + (f" 실패: {fails[0]}" if fails else "")))
    r0 = res[0]
    rows.append(K.row("막대가 들리는 각 30~40°, 다 민 뒤 톱니 바퀴가 멈춤 폴까지 뒤로 풀리는 각 3° 이하, 돌아올 때 꺾이는 끝이 접혔다 제자리로",
                      30.0 <= r0[3] <= 40.0 and r0[5] <= 3.0 and r0[4] > 5.0,
                      f"막대 {r0[3]:.1f}° 들림, 톱니 바퀴가 꺾이는 끝에 밀려 {r0[2] - r0[0]:.1f}° 갔다가 멈춤 폴에 걸리며 {r0[5]:.2f}° 풀려 {r0[1] - r0[0]:.2f}° 에 서요. 돌아올 때 꺾이는 끝이 이 등에 밀려 {r0[4]:.1f}° 꺾였다 무게 판에 다시 얹혀요"))
    # 숫자
    rest = [res[0][0]] + [r[1] for r in res]
    dev = max(abs(((number_angle(n % N_T) + rest[n] - POINTER_A + 180) % 360) - 180) for n in range(len(rest)))
    rows.append(K.row("셈 n 바퀴 뒤 바늘 밑에 숫자 n(눈금) 이 와요(0~20)", dev <= 3.0,
                      f"쉬는 자리마다 바늘과 그 셈 눈금의 각 차이 최대 {dev:.2f}°(눈금 사이 18°)"))
    phi_s, res_s = run(3, "stay")
    inc_s = [r[1] - r[0] for r in res_s[1:]]
    rows.append(K.row("다 민 뒤 톱니 바퀴가 그 자리에 서 있어도(풀리지 않아도) 바퀴마다 18°", all(r[6] is None for r in res_s) and len(res_s) == 3 and all(abs(v - Q) < 0.05 for v in inc_s),
                      f"둘째·셋째 바퀴 {', '.join(f'{v:.2f}°' for v in inc_s)}"))
    # 3 헐거움
    worst, bad = [], []
    for cs in SHIFT_CASES:
        _, rr = run(2, "back", **cs)
        ok = len(rr) == 2 and all(r[6] is None for r in rr) and abs(rr[1][1] - rr[1][0] - Q) < 0.05
        worst.append((rr[-1][1] - rr[-1][0]) if ok else 0.0)
        if not ok:
            bad.append(cs)
    bs = [run(2, "back", **cs)[1][0][3] for cs in SHIFT_CASES]
    rows.append(K.row(f"꼬치가 ±{SHIFT} mm 놀아도(막대·톱니 바퀴·큰 바퀴·멈춤 폴, 따로·같이 {len(SHIFT_CASES)}가지) 바퀴마다 꼭 18°",
                      not bad, f"둘째 바퀴 {min(worst):.2f}° ~ {max(worst):.2f}°, 막대 들림 {min(bs):.1f}° ~ {max(bs):.1f}°" + (f", 틀린 경우 {bad}" if bad else "")))
    # 4 겹침(평면, 한 바퀴 기록 전체)
    tr = trace()
    a_bn = max(m.rotA(phi).intersection(m.nose(b, k)).area for a, b, k, phi in tr)
    a_bs = max(m.bar(b).intersection(stud_circle(a)).area for a, b, k, phi in tr)
    a_bp = max(m.bar(b).intersection(m.peg).area for a, b, k, phi in tr)
    a_pw = max(m.pawl_at(m.pawl(phi)).intersection(m.rotA(phi)).area for a, b, k, phi in tr[::6])
    a_nk = max(m.lump(b, k).intersection(m.bar(b)).area for a, b, k, phi in tr)
    g_nk = min(m.nose(b, k).distance(m.sk) for a, b, k, phi in tr)
    rows.append(K.row("한 바퀴 내내 실제 윤곽끼리 겹침 0(닿기만 함): 꺾이는 끝·톱니, 스터드·막대, 막대·멈춤 기둥, 멈춤 폴·톱니, 무게 혹·막대 무게 판",
                      max(a_bn, a_bs, a_bp, a_pw, a_nk) <= 2 * EPS and g_nk >= 0.5,
                      f"겹친 넓이 최대 {a_bn:.4f}, {a_bs:.4f}, {a_bp:.4f}, {a_pw:.4f}, {a_nk:.4f} 제곱밀리미터(닿음으로 보는 값 {EPS}). 꺾이는 끝과 받침 핀 꼬치 사이는 늘 {g_nk:.1f} mm 이상"))
    # 손잡이 꼬치와 막대: 꼬치 놀음 + 큰 바퀴가 둥근 목 위에서 기울 수 있는 만큼
    gap_hb = min(Point(_rot_pt(_w_handle(), a)).distance(m.bar(b)) - K.SKEWER_D / 2 for a, b, k, phi in tr)
    tilt = wheel_tilt()
    lean = (Z_BAR[1] - Z_ARM[0]) * math.tan(tilt)
    rows.append(K.row("손잡이 꼬치가 한 바퀴 내내 탭핏 막대와 0.5 mm 이상(꼬치가 0.3 mm 놀고 큰 바퀴가 기울어도)", gap_hb - 2 * SHIFT - lean >= 0.5,
                      f"가장 가까운 틈 {gap_hb:.2f} mm. 헐거움 두 쪽 {2 * SHIFT} 와, 큰 바퀴가 받침 팔·고정 축 받침 사이에서 기울 수 있는 {math.degrees(tilt):.1f}° 만큼 막대 앞면 높이에서 꼬치가 쏠리는 {lean:.2f} mm 를 빼도 {gap_hb - 2 * SHIFT - lean:.2f} mm"))
    lw = [(s_, 0.0) for s_ in (SHIFT + lean, -SHIFT - lean)] + [(0.0, s_) for s_ in (SHIFT + lean, -SHIFT - lean)]
    lean_ok = []
    for d in lw:
        _, rr = run(2, "back", dW=d)
        lean_ok.append(len(rr) == 2 and all(r[6] is None for r in rr) and abs(rr[1][1] - rr[1][0] - Q) < 0.05)
    rows.append(K.row("큰 바퀴가 기울어 스터드가 더 쏠려도 바퀴마다 꼭 18°", all(lean_ok),
                      f"스터드를 {SHIFT + lean:.2f} mm(헐거움 {SHIFT} + 기울기 쏠림 {lean:.2f}) 위·아래·왼·오른으로 옮겨 두 바퀴씩 돌렸어요: " + ", ".join("맞음" if v else "틀림" for v in lean_ok)))
    # 5 제 무게(무게 중심과 축 마찰)
    fr = MU * K.TURN_D / 2
    rb, rn = [], []
    for a, b, k, phi in tr:
        mb, xb, _ = bar_mass(m, b)
        mn, xn, _ = nose_mass(m, b, k)
        rb.append(((m.c[0] - xb) * mb + (m.c[0] - xn) * mn) / ((mb + mn) * fr))
        rn.append((m.H(b)[0] - xn) / fr)
    rp = []
    for a, b, k, phi in tr[::3]:
        mp, xp, _ = pawl_mass(m, m.pawl(phi))
        rp.append((m.P[0] - xp) / fr)
    m_b, m_n, m_p = bar_mass(m, m.b_rest)[0], nose_mass(m, m.b_rest, m.kstop(0))[0], pawl_mass(m, rest_pose()[3])[0]
    rows.append(K.row("제 무게로 돌아옴(무게 중심이 축에서 비킨 거리가 축 마찰이 막는 길이의 3배 이상, 한 바퀴 모든 자세)", min(rb) >= 3 and min(rn) >= 3 and min(rp) >= 3,
                      f"축 마찰(마찰 계수 {MU:g}, 구멍 반지름 {K.TURN_D / 2:.2f})이 막는 길이는 {fr:.2f} mm. 막대(약 {m_b:.1f} g, 무게 판 포함)와 꺾이는 끝(약 {m_n:.1f} g, 무게 혹 포함)이 함께 멈춤 기둥 쪽으로 도는 힘은 그 {min(rb):.1f}~{max(rb):.1f}배, "
                      f"꺾이는 끝이 이음 핀 둘레로 무게 판에 얹히는 쪽으로 도는 힘은 {min(rn):.1f}~{max(rn):.1f}배, 멈춤 폴(약 {m_p:.1f} g)이 톱니 쪽으로 도는 힘은 {min(rp):.1f}~{max(rp):.1f}배"))
    # 5b 돌아오며 꺾이는 끝을 접을 만큼 막대가 무거움(일로 따짐)
    fe = fold_energy(m, tr)
    rows.append(K.row("돌아오는 막대가 꺾이는 끝을 이 등 위로 접어 올릴 만큼 무거움(위치 에너지로 따짐)", fe[0] >= 3,
                      f"막대가 1° 씩 내려올 때마다 막대·꺾이는 끝 무게가 내려가며 내놓는 일이 두 축 마찰이 먹는 일보다 가장 적을 때 {fe[0]:.1f}배(가장 빠듯한 곳: 막대가 쉬는 자리보다 {fe[1]:.0f}~{fe[2]:.0f}° 들렸을 때). "
                      f"꺾이는 끝이 이 등에 얹혀 들리는 일은 내놓는 일에서 이미 뺐어요"))
    # 5c 꺾이는 끝이 이 등을 넘으며 숫자 바퀴를 뒤로 끌어도 멈춤 폴이 빠지지 않음
    hl = hold_lock(m)
    rows.append(K.row("숫자 바퀴가 뒤로 끌려도 멈춤 폴이 빠지지 않음(곧은 면이 미는 힘이 폴을 이 쪽으로 돌림)", hl[0] > 0 and hl[2] >= 3,
                      f"쉬는 자리 {hl[2]}곳에서 곧은 면이 폴 끝을 미는 힘(면 마찰 {MU:g} 이 어느 쪽이든)이 폴을 이 쪽으로 돌리는 팔 길이 가장 작을 때 {hl[0]:.1f} mm(+ 면 빠지지 않고 더 물려요), "
                      f"폴 끝이 이뿌리 쪽 곧은 면에 {hl[1]:.1f} mm 물려 있어요"))
    # 5d 기세로 넘쳐 돎
    ov = overrun()
    rows.append(K.row("밀린 숫자 바퀴가 기세로 한 칸 더 가지 않음(천천히 돌리면)", ov["rps"] >= 1 / 3.0,
                      f"스터드가 막대를 칠 때 숫자 바퀴는 큰 바퀴의 {ov['ratio']:.2f}배 빠르기까지 돌아요. 숫자 바퀴(약 {ov['m']:.1f} g)가 한 칸({ov['room']:.0f}°) 더 가려면 축 마찰 {ov['e_f']:.3f} + 멈춤 폴 들기 {ov['e_p']:.3f} = {ov['e']:.3f} N·mm 의 일이 들어서, "
                      f"큰 바퀴를 1초에 {ov['rps']:.2f}바퀴(한 바퀴 {1 / ov['rps']:.1f}초)보다 느리게 돌리면 넘치지 않아요(막대·꺾이는 끝을 들어 올리는 일은 빼고 잰 값이라 실제는 더 넉넉해요). 글에 「한 바퀴에 3초쯤 천천히」라고 적었어요"))
    # 5e 거꾸로 돌리면
    rv = reverse_jam(m)
    rows.append(K.row("거꾸로 돌리면 스터드가 막대 팔 밑에 걸려 멈춤(글에 적음)", rv is not None and rv[1] > 0 and "거꾸로" in " ".join(GUIDE["steps"]),
                      f"큰 바퀴를 반시계로 돌리면 스터드가 {rv[0]:.1f}° 에서 막대 팔 아래 변에 닿고, 미는 힘이 막대를 멈춤 기둥 쪽으로 돌려(팔 길이 {rv[1]:.1f} mm) 막대가 비키지 못해요. 그래서 시계 방향으로만 돌리라고 적었어요"
                      if rv else "거꾸로 돌릴 때 스터드가 막대에 안 닿음"))
    # 6 끝 두께·살 두께
    tt = _teeth_tip()
    nose_apex = _rot_pt((-LNP, HW), PSI_N0)
    tn = _local_tip(nose_rest(), nose_apex, 0.5)
    pawl_apex = polar(R_ROOT + 0.3, TIP_A)
    tp = _local_tip(pawl_rest(), pawl_apex, 0.5)
    rows.append(K.row("이 끝·꺾이는 끝 코·멈춤 폴 끝 두께 0.8 mm 이상(실제 끝에서 0.5 mm 안쪽)", tt >= 0.8 and tn >= 0.8 and tp >= 0.8,
                      f"이 끝 {tt:.2f} mm, 코끝 {tn:.2f} mm, 폴 끝 {tp:.2f} mm"))
    plans = dict(고정축받침=spindle_flange(), 큰바퀴=wheel_plan(), 손잡이기둥=post_plan(), 받침팔=arm_plan(), 숫자바퀴=dial_plan(),
                 막대=bar_rest(), 꺾이는끝=nose_rest(), 멈춤폴=pawl_rest(), 둥근목=spindle_round(), 육각목=spindle_hex())
    walls = {k_: K.min_wall(g) for k_, g in plans.items()}
    body = dict(큰바퀴=wheel_plan(), 받침팔=arm_plan().difference(pointer_poly().buffer(0.3)),
                막대=bar_rest(), 꺾이는끝=nose_rest().difference(Point(_rot_pt((-LNP, HW), PSI_N0)).buffer(4.0)),
                멈춤폴=pawl_rest().difference(Point(pawl_apex).buffer(4.0)), 무게혹=nose_lump(), 기둥받침대=peg_pedestal())
    thin = {k_: K.D.thin_area(g, 2.0) for k_, g in body.items()}
    one = all(len(K.D.polys(g)) == 1 for g in plans.values())
    rows.append(K.row("살 두께 2 mm 이상(꼬치 구멍 둘레·팔·테), 부품마다 한 덩어리", all(v is None or v >= 2.0 for v in walls.values()) and max(thin.values()) < 0.5 and one,
                      "구멍 둘레 " + ", ".join(f"{k_} {v:.1f}" for k_, v in walls.items() if v is not None) + " mm. 2 mm 보다 얇은 곳 넓이 " + ", ".join(f"{k_} {v:.2f}" for k_, v in thin.items()) + " 제곱밀리미터(이끝·코끝·폴 끝·바늘 끝 빼고)"))
    # 7 층
    z_gaps = {"고정 축 받침·뒤판": Z_FL[0], "큰 바퀴·받침": Z_W[0] - Z_FL[1], "받침 팔·큰 바퀴": Z_ARM[0] - Z_W[1], "톱니 층·받침 팔": Z_A[0] - Z_ARM[1],
              "막대·톱니 층": Z_BAR[0] - Z_A[1], "가운데 고리·톱니": Z_RING_O[0] - Z_A[1], "받침 핀 고리·막대": Z_RING_C[0] - Z_BAR[1],
              "이음 핀 뒤끝·받침 팔": SK_H_Z[0] - Z_ARM[1], "받침 핀 뒤끝·큰 바퀴": SK_C_Z[0] - Z_W[1]}
    rows.append(K.row("층 사이 0.3 mm 이상(안 붙고 가볍게 돎)", min(z_gaps.values()) >= 0.3, ", ".join(f"{k_} {v:.1f}" for k_, v in z_gaps.items())))
    stud_in, stud_out = R_D - RS - SHIFT, R_D + RS + SHIFT
    r_arm = max(math.hypot(x, y) for x, y in arm_plan().exterior.coords)
    r_peg = math.hypot(*PEG) + PEG_R
    r_alayer = max([max(math.hypot(x, y) for x, y in pawl_rest().exterior.coords)] + [max(math.hypot(x, y) for x, y in m.nose(b, k).exterior.coords) for a, b, k, phi in tr])
    post_in = HANDLE_R - HANDLE_PAD
    rows.append(K.row("스터드(반지름 56~65)·손잡이 기둥이 도는 길에 받침 팔·멈춤 기둥·톱니 층 부품이 없음", stud_in - max(r_arm, r_peg) >= 0.5 and stud_in - r_alayer >= 0.5 and post_in - SHIFT - max(r_arm, r_peg, r_alayer) >= 0.5,
                      f"스터드 안쪽 끝 {R_D - RS:.1f}(헐거움 빼면 {stud_in:.1f}), 받침 팔 바깥 {r_arm:.1f}, 멈춤 기둥 바깥 {r_peg:.1f}, 꺾이는 끝·멈춤 폴 바깥(꺾여도) {r_alayer:.1f}, 손잡이 기둥 안쪽 {post_in:.1f}"))
    # 8 손잡이
    low = O[1] - HANDLE_R - K.SKEWER_D / 2 - K.BASE_TOP
    front = max(Z_RING_C[1], SK_C_Z[1])
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍에 8 mm 이상 물림, 앞끝 60 mm 이내, 잡는 곳이 바닥판·뒤판·다른 부품과 12 mm 이상, 숫자판·바늘을 안 가림",
                      HANDLE_R >= 18 and HANDLE_GRIP >= 8 and HANDLE_Z0 + HANDLE_LEN <= 60 and low >= 12 and HANDLE_Z0 + HANDLE_LEN - front >= 12 and HANDLE_R - K.SKEWER_D / 2 > R_OUT + 12,
                      f"축에서 {HANDLE_R:g} mm, 물림 {HANDLE_GRIP:.1f} mm, 앞끝 {HANDLE_Z0 + HANDLE_LEN:.1f} mm, 가장 낮을 때 바닥판과 {low:.1f} mm, 가장 앞 부품(받침 핀 끝 {front:.1f})보다 {HANDLE_Z0 + HANDLE_LEN - front:.1f} mm 더 나와 손가락 자리, 숫자판 바깥({R_OUT:g})보다 {HANDLE_R - K.SKEWER_D / 2 - R_OUT:.1f} mm 바깥을 돌아요"))
    # 9 꼬치
    rows.append(K.row("꼬치 길이 5 mm 단위, 고리 앞으로 1 mm 이상, 외팔 60 mm 이내",
                      all(s["len"] % 5 == 0 for s in SKEWERS) and SK_O_Z[1] - Z_RING_O[1] >= 1 and SK_C_Z[1] - Z_RING_C[1] >= 1 and SK_P_Z[1] - Z_RING_P[1] >= 1 and SK_O_Z[1] <= 60 and SK_K_Z[1] <= Z_FL[1] - 0.2,
                      f"가운데 꼬치 앞끝 {SK_O_Z[1]:g}(고리 {Z_RING_O[1]:g}), 받침 핀 {SK_C_Z[1]:g}(고리 {Z_RING_C[1]:g}), 폴 핀 {SK_P_Z[1]:g}(고리 {Z_RING_P[1]:g}), 붙잡는 꼬치 앞끝 {SK_K_Z[1]:g}(받침 속)"))
    # 10 서포트 없음·뒤판 안
    sup = {p["file"].replace("076-", "").replace(".stl", ""): _overhang(p["make"]()) for p in PARTS}
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 0.5 mm 높이마다 자른 모양이 바로 아래 모양 안에 있어요)", max(sup.values()) < 0.05,
                      "아래층 밖으로 나간 넓이 최대 " + ", ".join(f"{k_} {v:.3f}" for k_, v in sup.items()) + " 제곱밀리미터"))
    rows.append(K.row("뒤판 안·바닥판 위", O[0] - W_ROUT > K.BOARD_X[0] + 5 and O[0] + W_ROUT < K.BOARD_X[1] - 5 and O[1] + W_ROUT < K.BOARD_Y[1] - 5 and O[1] - W_ROUT > K.BASE_TOP + 5,
                      f"큰 바퀴 위 끝 y {O[1] + W_ROUT:g}, 아래 끝 y {O[1] - W_ROUT:g}(바닥판 윗면 {K.BASE_TOP:g}), 가로 ±{W_ROUT:g}"))
    # 11 STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k_.replace('076-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k_, v in wt.items())))
    # 12 입체 겹침
    cx, cy = C_W()
    px, py = PH_W()
    stat = dict(뒤판=_bx(-115, 115, 3, 173, -BOARD_T, 0), 바닥판=_bx(-120, 120, 0, K.BASE_TOP, -48, 48),
                가운데꼬치=sk_solid(*O, *SK_O_Z), 붙잡는꼬치=sk_solid(*KEY, *SK_K_Z), 받침핀=sk_solid(cx, cy, *SK_C_Z), 폴핀=sk_solid(px, py, *SK_P_Z),
                가운데고리=ring_solid(*O, Z_RING_O[0]), 폴고리=ring_solid(px, py, Z_RING_P[0]), 받침고리=ring_solid(cx, cy, Z_RING_C[0]),
                고정축=spindle_asm(), 받침팔=arm_asm())
    worst_v, where = 0.0, ""
    picks = [tr[i] for i in range(0, len(tr), max(1, len(tr) // 14))] + [max(tr, key=lambda t: t[1]), max(tr, key=lambda t: t[2])]
    poses = [(A_ASM,) + rest_pose()[1:3] + (rest_pose()[0],)] + [(a, b, k, phi) for a, b, k, phi in picks]
    for a, b, k, phi in poses:
        th = m.pawl(phi)
        hx, hy = H_W(b)
        mv = dict(큰바퀴=wheel_asm(a), 숫자바퀴=dial_asm(phi), 막대=K.prism(bar_world(b), *Z_BAR), 꺾이는끝=nose_asm(b, k),
                  멈춤폴=K.prism(pawl_world(th), *Z_A), 이음핀=sk_solid(hx, hy, *SK_H_Z), 손잡이=handle_solid(a))
        items = list(mv.items()) + list(stat.items())
        for i in range(len(items)):
            for j in range(i + 1, len(items)):
                n1, s1 = items[i]
                n2, s2 = items[j]
                if n1 in stat and n2 in stat and not {n1, n2} & {"고정축", "받침팔"}:
                    continue
                v = vol(s1 ^ s2)
                if v > worst_v:
                    worst_v, where = v, f"{n1}와 {n2}, 스터드 {a:.0f}°"
    rows.append(K.row(f"입체 부품 겹침 0({len(poses)}가지 자세, 꼬치·고리·손잡이·뒤판·바닥판 포함)", worst_v < 0.5,
                      f"가장 큰 겹침 부피 {worst_v:.3f} 세제곱밀리미터" + (f"({where})" if worst_v > 0.01 else "") + ". 맞닿는 곳은 닿음으로 보는 겹침보다 작아요"))
    return rows
