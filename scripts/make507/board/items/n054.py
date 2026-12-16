# 054 맹글 스타 휠 (구멍판·출력만으로) — 피니언이 한 방향으로만 돌아도 살 바퀴가 이쪽저쪽으로 번갈아 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m054.ts, kit/k054.ts(staveWheel, facePinion). 설계표: docs/mm507-sheets/054.md (추천안 가)
#
# 모델: 테 두 겹 사이에 방사 살 36칸(그중 4칸이 빈 틈), 살 가운데 반지름 0.675(= 33.75 mm), 살 간격 10°.
#   피니언(이 8개, 모듈 0.0375 = 1.875 mm)의 축은 바퀴 축과 직각(반지름 방향, 6시 아래로)이에요.
#   피니언은 살 띠의 앞면을 물면 바퀴를 한쪽으로, 뒷면을 물면 반대쪽으로 돌려요. 틈에서 앞뒤를 넘나들어요.
# 출력판에서 고친 점:
#   - 넘어가기: 모델은 틈에서 바퀴를 멈추고 피니언을 곧게 앞뒤로 옮기지만, 그렇게 움직이게 할 장치가 없어요.
#     여기서는 맹글 바퀴의 본래 방법대로, 피니언이 끝 살을 이 사이에 문 채 그 둘레를 반 바퀴 돌아 반대 면으로 넘어가요.
#     그래서 바퀴는 멈추지 않고 부드럽게 방향을 바꿔요.
#   - 피니언 안내: 바퀴 안쪽 테를 두꺼운 통(드럼)으로 만들고 그 바깥 면에 길(홈)을 팠어요. 피니언 안쪽 끝의 짧은 굴대가
#     이 홈을 따라가요(앞 길 · 끝 반원 · 뒤 길 · 끝 반원). 피니언 굴대 아래쪽은 꼬치 두 개(J3, L3) 위를 앞뒤로 미끄러지는
#     받침(미끄럼대)에 끼워 늘 곧게 서 있게 했어요. 미끄럼대 길이 28 을 레일에서 짧은 굴대까지 높이(31)에 견주면
#     마찰계수 0.45 까지는 기울어 끼지 않아요(서랍 규칙: 길이 ÷ (2 × 높이)).
#   - 손잡이(검토에서 고침): 피니언 굴대에 손잡이를 달면 손잡이 원(반지름 18 이상)이 피니언과 함께 앞뒤로 15 mm 움직여
#     뒤판과 12 mm 띄우면서 앞 60 mm 안에 둘 수 없어요(필요 폭 56 > 48). 그래서 굴대에는 기어(이 16)만 끼우고,
#     바닥판 구멍(바닥 P3)에 세운 꼬치에 손잡이 기어(이 24)를 끼워 맞물렸어요. 손잡이는 늘 같은 자리(앞뒤 35 mm)에서 돌아요.
#     피니언이 앞뒤로 움직이면 두 기어 축 사이가 50~51.2 mm 로 달라져서, 이를 조금 길게(이끝 1.1 모듈, 이뿌리 1.4 모듈) 했어요.
#   - 바퀴는 살 면을 경계로 앞 바퀴와 뒤 통 두 조각으로 뽑아 핀 3개로 맞춰요(받침 없이 뽑으려고).
#   - 살의 이 모양은 피니언이 지나간 자리(틈 0.35 mm)를 살 막대에서 파내서 만들었어요(그래서 길 내내 맞물려요).
#     앞뒤 길·반원의 파내는 자리는 조금씩 비켜 놓았어요(대칭으로 맞붙은 면이 생기면 STL 이 물샐틈없지 않게 나와요).
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +(뒤판 앞면 z = 0). 바퀴 가운데 K9 (0, 100).
# 바퀴 자리 좌표(로컬): 원점 = 바퀴 가운데, z 는 조립 z 그대로. 틈 가운데가 6시(아래)를 볼 때가 바퀴 각 0.
#   알파 = 피니언이 바퀴 위에서 놓인 자리(6시에서 반시계 각). 살은 알파 25°, 35°, …, 335° 에 있고 -25°~25° 가 틈이에요.
# 피니언 로컬(X', Y', Z'): Z' = 바퀴 가운데에서 잰 반지름(아래로 +), X' = 조립 x, Y' = 조립 z − 피니언 가운데 z.
#
# 앞뒤(z) 쌓기: 뒤 통 0~30.23(원판·45° 원뿔·통, 뒤 길 홈 20.8~27.2) · 살 띠 30.25~32.75(가운데 31.5)
#   · 앞 바퀴 통·테 30.24~44.2(앞 길 홈 35.8~42.2) · 앞 고리 44.7~46.7 · 바퀴 꼬치 앞끝 47
#   피니언 가운데 z: 앞 길 39, 뒤 길 24 (살 가운데 면 ± 피치 반지름 7.5)
# 위아래(y) 쌓기: 짧은 굴대 끝 71.1 · 피니언 이 62.5~68.5(반지름 31.5~37.5) · 45° 깎은 아래 끝 ~56.6 · 굴대 지름 8
#   · 굴대 기어 47.5~52.5(가운데 0.4 mm 볼록이 미끄럼대 위 47.1 에 얹힘) · 미끄럼대 26~47.1(레일 J3·L3 y 40)
#   · 손잡이 기어 47.5~52.5(바닥 P3 꼬치, 통이 바닥판 위 8 까지) · 손잡이 꼬치 27.5~52.5(기어 축에서 18)
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 54
NAME = "맹글 스타 휠"
MODEL = "m054"

# ═════════════════ 모델 값 → 치수 ═════════════════
SLOTS, ZP, GAP = 36, 8, 4                # 살 칸 수, 피니언 이 수, 빈 칸 수 (모델과 같음)
RATIO = SLOTS / ZP                       # 4.5
RM = 0.675 * K.UNIT                      # 살 띠 가운데 반지름 33.75
P = 2 * math.pi * RM / SLOTS             # 살 간격(호) 5.89
M = P / math.pi                          # 모듈 1.875 (모델 0.0375 × 50)
RP = ZP * M / 2                          # 피니언 피치 반지름 7.5
RA = RP + M                              # 이끝 9.375
RF = RP - 1.25 * M                       # 이뿌리 5.16
END_A, END_B = 25.0, 335.0               # 끝 살 자리(알파)
N_STAVE = SLOTS - GAP                    # 살 32개
STAVE_W = 5.0                            # 살 막대 각 폭(°) — 파내기 전
MODEL_PERIOD_TURNS = 19 * math.pi / (2 * math.pi)   # 모델 시간표 한 주기 피니언 9.5바퀴
MODEL_STROKE_DEG = 360.0                 # 모델 한 행정 바퀴 각(물림 약 320°)

WC = K.hole("K9")                        # 바퀴 꼬치 (0, 100)  (모델 가운데 y 92.5 → 100)
RAILS = ("J3", "L3")                     # 미끄럼대 레일 꼬치(y 40: 짧은 굴대에 가까울수록 덜 기울어 낌)
RAIL_P = [K.hole(n) for n in RAILS]
CRANK_HOLE = "바닥 P3"                    # 손잡이 기어 꼬치(바닥판 구멍)
CRANK_X = K.hole(CRANK_HOLE)[0]          # 50
CRANK_Z = K.hole(CRANK_HOLE)[1] - K.BOARD_FRONT   # 35 (무대 좌표 → 조립 z: +15)

# ── 앞뒤(z) ──
ZW = 31.5                                # 살 띠 가운데 면
H_ST = 1.25                              # 살 띠 반두께(살 끝이 0.8 mm 넘게 남도록 이 높이보다 낮게)
Z_J = ZW - H_ST                          # 29.6 살 띠 뒷면 = 앞 바퀴와 뒤 통이 맞닿는 면
Z_ST1 = ZW + H_ST                        # 33.4 살 띠 앞면
ZF, ZB = ZW + RP, ZW - RP                # 피니언 가운데 z: 앞 길 39, 뒤 길 24
Z_BED = Z_J - 0.01                       # 앞 바퀴의 통·테 바닥(살 바닥과 같은 면에 겹치지 않게 0.01 내림)
Z_BJ = Z_J - 0.02                        # 뒤 통 윗면(앞 바퀴 바닥과 0.01 띄움)
RIM_Z = (Z_BED, ZW + 1.1)                # 바깥 테
ST_R = 3.0                               # 짧은 굴대(드럼 홈을 따라감) 반지름
GR_HW = ST_R + 0.2                       # 홈 반폭(한쪽 0.2)
GR_D = 2.0                               # 홈 깊이
Z_DB = ZB - GR_HW - 2.0                  # 드럼 뒤끝 18.8 (홈 옆 살 2)
Z_DF = ZF + GR_HW + 2.0                  # 드럼 앞끝 44.2
RING_T = 2.0
FRING = (Z_DF + 0.5, Z_DF + 0.5 + RING_T)   # 앞 고리 44.7~46.7

# ── 반지름(바퀴 가운데에서) ──
R_D = 30.5                               # 드럼 바깥(= 안쪽 테)
R_D_IN = 21.5                            # 드럼 안
R_GF = R_D - GR_D                        # 홈 바닥 28.5
R_P0, R_P1 = 31.5, 37.5                  # 피니언 이 반지름 31.5~37.5 (길이 6, 모델 0.16 = 8)
R_ST_END = R_GF + 0.4                    # 짧은 굴대 끝 28.9 (홈 바닥과 0.4)
SH_R = 4.0                               # 피니언 굴대 반지름(Ø8)
R_CH1 = R_P1 + (RA - SH_R) + 0.5         # 45° 깎은 끝 43.375 (원뿔 끝이 굴대 속으로 0.5 들어가 면이 겹치지 않게)
R_RIM = (43.0, 45.5)                     # 바깥 테(모델 40~42.5 를 3 밖으로)
HUB_R = 7.0
CLR = 0.35                               # 살을 팔 때 피니언을 키운 틈(한쪽)

# ── 위아래(y) ──
Y_STOP = 52.5                            # 둥근 굴대 끝(굴대 기어가 여기까지 밀려 올라감)
CR_T = 5.0                               # 두 기어 판 두께
CR_BOSS = 0.4
CR_Y = (Y_STOP - CR_T, Y_STOP)           # 두 기어 47.5~52.5
CAR_TOP = CR_Y[0] - CR_BOSS              # 미끄럼대 윗면 47.1 (굴대 기어 가운데 볼록이 얹힘)
RAIL_Y = RAIL_P[0][1]                    # 레일 높이 40
CAR_Y0 = 26.0                            # 미끄럼대 아래 끝(가운데 기둥)
CAR_BAND0 = RAIL_Y - K.TURN_D / 2 - 2.0  # 레일 띠 아래 끝(레일 구멍 아래 살 2)
CAR_HX, CAR_HZ, CAR_NX = 15.0, 14.0, 6.4  # 레일 띠 반폭, 앞뒤 반길이, 가운데 기둥 반폭
CAR_SEG = 7.0                            # 레일 띠는 앞뒤 끝 7 mm 씩만(가운데는 비움)
Y_SHAFT_BOT = CAR_Y0 + 1.0               # 굴대 아래 끝 27
R_STOP = WC[1] - Y_STOP                  # 47.5
R_BOT = WC[1] - Y_SHAFT_BOT              # 73
BORE_R = SH_R + 0.2                      # 미끄럼대 굴대 구멍(한쪽 0.2)
KEY_F = 3.0                              # 굴대 두 면 깎음(평면 사이 6)
KEY_FIT = K.FIT_D - K.SKEWER_D           # 기어 구멍 여유(지름)
HUB_K = 8.0                              # 굴대 기어 가운데 볼록 반지름

# ── 두 기어(굴대 기어 G1 · 손잡이 기어 G2) ──
GZ1, GZ2, GM = 16, 24, 2.5               # 이 수, 모듈 → 피치 반지름 20 + 30 = 50 = 바닥 P3 까지 가로 거리
GBL = 0.2                                # 이 두께에서 뺀 틈(기어마다)
GKA, GKF = 1.1, 1.4                      # 이끝·이뿌리(모듈 배수): 축 사이가 50~51.2 로 달라져도 물리게 조금 길게
G_RIM, G_SPOKE = 2.5, 5.0                # 바퀴살 창: 이뿌리 안 테 두께, 살 폭
R_K = 18.0                               # 손잡이 꼬치 구멍이 손잡이 기어 축에서 떨어진 거리
PAD_R = K.FIT_D / 2 + 2.3                # 손잡이 구멍 둘레 살
TUBE_R = K.TURN_D / 2 + 2.5              # 손잡이 기어 통 바깥 반지름
TUBE_Y0 = K.BASE_TOP                     # 통 아래 끝이 바닥판 윗면에 얹혀 돎
FLOOR_SK = 45                            # 바닥판 꼬치(바닥판 아래 끝 y 0 ~ 45)
BORE_TOP = FLOOR_SK + 1.5                # 통 구멍 막힌 끝(꼬치 끝 위 1.5)
HANDLE_LEN = 25

# ── 꼬치 ──
WHEEL_SK, RAIL_SK = 55, 60
PEG_D, PEG_H, PEG_RR = 3.5, 3.0, 25.5
PEG_ANG = (20.0, 100.0, 175.0)           # 바퀴 로컬 각(°): 틈(270°)에서 멀리, 고르지 않게(한 방향으로만 끼워짐)
SPOKE_ANG = (30.0, 120.0, 210.0, 300.0)  # 모델 스포크 위상 120°


# ═════════════════ 길(피니언이 바퀴 위에서 지나가는 자리) ═════════════════
L_LANE = (N_STAVE - 1) * P               # 한 길(끝 살에서 끝 살까지) 31칸
L_SEMI = math.pi * RP                    # 끝 반원(피니언 가운데가 끝 살 둘레를 반 바퀴) = 4칸
L_CYC = 2 * (L_LANE + L_SEMI)            # 한 주기 70칸
TH0 = 22.5                               # 앞 길 시작에서 피니언 각(이 사이 빈 곳이 살을 봄)


def pose(s):
    """길 위 거리 s → (알파°, 피니언 가운데 z, 피니언 각°). 피니언 각은 늘 커짐(한 방향)"""
    s %= L_CYC
    th = TH0 + math.degrees(s / RP)
    if s < L_LANE:
        return END_B - math.degrees(s / RM), ZF, th
    s -= L_LANE
    if s < L_SEMI:
        b = s / RP
        return END_A - math.degrees(RP * math.sin(b) / RM), ZW + RP * math.cos(b), th
    s -= L_SEMI
    if s < L_LANE:
        return END_A + math.degrees(s / RM), ZB, th
    s -= L_LANE
    b = s / RP
    return END_B + math.degrees(RP * math.sin(b) / RM), ZW - RP * math.cos(b), th


def s_front(a):
    return math.radians(END_B - a) * RM


def s_back(a):
    return L_LANE + L_SEMI + math.radians(a - END_A) * RM


def psi(s):
    """바퀴가 돈 각(°, 반시계 +) = −알파"""
    return -pose(s)[0]


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=64, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def sector(r0, r1, a0, a1, n=None):
    """바퀴 로컬 반지름 r0~r1, 각 a0~a1(°) 부채꼴 고리"""
    n = n or max(8, int(abs(a1 - a0) * 2))
    outer = [(r1 * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r1 * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    inner = [(r0 * math.cos(math.radians(a1 - (a1 - a0) * i / n)), r0 * math.sin(math.radians(a1 - (a1 - a0) * i / n))) for i in range(n + 1)]
    return Polygon(outer + inner).buffer(0)


def ring2d(r0, r1, n=256):
    return circ(r1, n).difference(circ(r0, n))


def revolve(pts, seg=128):
    """(반지름, z) 꺾은선을 z 축 둘레로 돌린 입체"""
    return mf.Manifold.revolve(mf.CrossSection([pts]), seg)


def to_wheel(m, zc):
    """피니언 로컬(X', Y', Z') → 바퀴 로컬(6시 자리): x = X', y = −Z', z = zc + Y'"""
    return m.transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, zc]])


def at_pose(m_local, a, zc, th):
    return to_wheel(m_local.rotate((0, 0, th)), zc).rotate((0, 0, a))


def a_abs(a):
    """알파(6시에서) → 바퀴 로컬 각(°)"""
    return 270.0 + a


# ═════════════════ 피니언(로컬) ═════════════════
@lru_cache(None)
def _gear2d(buf=0.0):
    g = K.CM.involute_gear(ZP, M)
    return g.buffer(buf, 8) if buf else g


def key_shape(cx=0.0, cy=0.0, grow=0.0):
    r = SH_R + grow / 2
    f = KEY_F + grow / 2
    return Point(cx, cy).buffer(r, 64).intersection(box(cx - r - 1, cy - f, cx + r + 1, cy + f))


def _cone(r0, r1, z0, z1, seg=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, seg).translate((0, 0, z0))


@lru_cache(None)
def pinion_local(buf=0.0, full=True):
    """피니언 + 굴대(한 몸), 축 = Z'(바퀴 가운데에서 잰 반지름). buf>0 이면 살 파내기용(굴대는 테 바깥까지만)"""
    e = 0.01
    g = _gear2d(buf)
    m = K.prism(circ(ST_R + buf), R_ST_END - buf, R_P0 + e)                       # 짧은 굴대(드럼 홈)
    m = m + K.prism(g, R_P0 - buf, R_P1 + e)                                         # 이
    m = m + (K.prism(g, R_P1, R_CH1) ^ _cone(RA + buf, SH_R - 0.5 + buf, R_P1, R_CH1))   # 45° 깎은 끝(받침 없이 뽑으려고)
    if not full:
        return m + K.prism(circ(SH_R + buf), R_CH1 - e, R_RIM[1] + 3.0)
    m = m + K.prism(circ(SH_R), R_CH1 - e, R_STOP)                                   # 둥근 굴대
    m = m + K.prism(key_shape(), R_STOP - e, R_BOT)                                      # 두 면 깎은 굴대(굴대 기어·미끄럼대)
    return m


def pinion_print():
    """굴대 아래 끝이 바닥, 짧은 굴대가 위(이 아래는 45° 로 깎여 받침 없음)"""
    return pinion_local().transform([[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, R_BOT]])


def pinion_asm(s):
    """조립 자리(바퀴는 돌지 않는 자리 기준 6시, 뒤판 좌표)"""
    _, zc, th = pose(s)
    return to_wheel(pinion_local().rotate((0, 0, th)), zc).translate((WC[0], WC[1], 0.0))


# ═════════════════ 살 파내기(포락) ═════════════════
STEP = 1.0          # 길 위 파내는 간격(바퀴 각°)
REACH = 24.0        # 살 하나를 파낼 때 볼 피니언 자리 범위(±°)
PHASE = 0.137       # 파내는 자리를 살 옆면 각에서 조금 비킴(같은 자리에 면이 겹치지 않게)


def _cutter_at(a, zc, th):
    return at_pose(pinion_local(CLR, False), a, zc, th)


def _lane_poses(a0, a1):
    out = []
    n = int(round((a1 - a0) / STEP))
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n + PHASE      # 살 옆면(5° 간격)과 칸이 맞물리지 않게 조금 비킴
        if END_A <= a <= END_B:
            out.append(pose(s_front(a)))
        ab = a + STEP / 2          # 뒤 길은 반 칸 어긋나게(앞뒤 파낸 면이 살 가운데에서 꼭 맞붙어 면이 겹치지 않게)
        if END_A <= ab <= END_B:
            out.append(pose(s_back(ab)))
    return out


def _semi_poses(which, n=72):
    base = L_LANE if which == "A" else 2 * L_LANE + L_SEMI
    # 반원은 앞뒤가 똑같은 모양이라 칸을 조금 비켜 앞뒤 파낸 면이 꼭 맞붙지 않게
    return [pose(base + L_SEMI * (i + 0.31) / n) for i in range(n)] + [pose(base + L_SEMI * 0.02 / n)]


INSERT_DZ = 14.0     # 앞 바퀴를 끼울 때 피니언이 살 뒤에서 들어오는 거리


def _insert_poses():
    """조립: 피니언을 뒤 길 시작(A 끝 살 바로 뒤)에 두고 앞 바퀴를 앞에서 밀어 끼움 = 바퀴에서 보면 피니언이 뒤에서 다가옴"""
    a, zc, th = pose(L_LANE + L_SEMI)
    return [(a, zc - INSERT_DZ * i / 28, th) for i in range(29)]


def stave_blank(a):
    return K.prism(sector(R_D - 0.3, R_RIM[0] + 0.3, a_abs(a) - STAVE_W / 2, a_abs(a) + STAVE_W / 2, 12), Z_J, Z_ST1)


def _cut(poses):
    return mf.Manifold.batch_boolean([_cutter_at(*p) for p in poses], mf.OpType.Add)


@lru_cache(None)
def stave_mid():
    """가운데 살 하나(알파 175°): 앞 길·뒤 길에서 지나가는 피니언을 파냄"""
    a = 175.0
    return stave_blank(a) - _cut(_lane_poses(a - REACH, a + REACH))


@lru_cache(None)
def end_block(which):
    """끝 살 3개 + 바깥 테 끝: 길 + 끝 반원(+ A 쪽은 조립 때 들어오는 자리)에서 파냄"""
    if which == "A":
        alist = [END_A + 10 * k for k in range(3)]
        poses = _lane_poses(END_A, END_A + 20 + REACH) + _semi_poses("A") + _insert_poses()
        rim = sector(R_RIM[0], R_RIM[1], a_abs(16.0), a_abs(END_A + 25), 40)
    else:
        alist = [END_B - 10 * k for k in range(3)]
        poses = _lane_poses(END_B - 20 - REACH, END_B) + _semi_poses("B")
        rim = sector(R_RIM[0], R_RIM[1], a_abs(END_B - 25), a_abs(344.0), 40)
    blank = mf.Manifold.batch_boolean([stave_blank(a) for a in alist] + [K.prism(rim, *RIM_Z)], mf.OpType.Add)
    return blank - _cut(poses)


# ═════════════════ 드럼 홈 ═════════════════
def _groove_cyl(a, zc):
    m = K.prism(affinity.rotate(circ(GR_HW, 48), 2.1, origin=(0, 0)), R_GF, R_D + 1.0)   # 꼭짓점을 조금 돌려 길 홈 면과 겹치지 않게
    return to_wheel(m, zc).rotate((0, 0, a))


@lru_cache(None)
def groove():
    lanes = [K.prism(sector(R_GF, R_D + 1.0, a_abs(END_A), a_abs(END_B), 360), z - GR_HW, z + GR_HW) for z in (ZF, ZB)]
    semis = [_groove_cyl(a, zc) for which in ("A", "B") for a, zc, _ in _semi_poses(which, 91)]
    return mf.Manifold.batch_boolean(lanes + semis, mf.OpType.Add)


def _pegs(grow=0.0, z0=Z_J - 0.01, z1=Z_J + PEG_H):
    return mf.Manifold.batch_boolean([K.prism(circ(PEG_D / 2 + grow / 2, 32, PEG_RR * math.cos(math.radians(t)), PEG_RR * math.sin(math.radians(t))), z0, z1)
                                      for t in PEG_ANG], mf.OpType.Add)




# ═════════════════ 바퀴 두 조각(바퀴 로컬, 조립 z) ═════════════════
@lru_cache(None)
def stave_pieces():
    """[(가운데 알파°, 입체)] — 가운데 살 26개(살 하나를 돌려 씀) + 끝 덩어리 둘(끝 살 3개 + 바깥 테 끝)"""
    sm = stave_mid()
    out = [(END_A + 10 * k, sm.rotate((0, 0, (END_A + 10 * k) - 175.0))) for k in range(3, N_STAVE - 3)]
    out.append((END_A + 10.0, end_block("A")))
    out.append((END_B - 10.0, end_block("B")))
    return out


@lru_cache(None)
def rim_mid():
    return K.prism(sector(R_RIM[0], R_RIM[1], a_abs(END_A + 24), a_abs(END_B - 24), 400), *RIM_Z)


def spokes2d():
    return unary_union([affinity.rotate(box(HUB_R - 1.0, -3.0, R_D_IN + 1.0, 3.0), t, origin=(0, 0)) for t in SPOKE_ANG])


@lru_cache(None)
def drum_front():
    """앞 바퀴의 드럼(앞 길 홈) + 스포크 4개 + 허브"""
    body = K.prism(ring2d(R_D_IN, R_D), Z_BED, Z_DF) + K.prism(spokes2d(), Z_BED, Z_J + 3.0) + K.prism(circ(HUB_R), Z_BED, Z_DF)
    return body - groove() - _pegs(0.4, Z_J - 1.0, Z_J + PEG_H + 0.5) - K.prism(K.turn_hole(), Z_J - 1, Z_DF + 1)


@lru_cache(None)
def wheel_front():
    """앞 바퀴: 살 32개 + 바깥 테(틈에서 열림) + 드럼 앞쪽 + 스포크 + 허브"""
    return mf.Manifold.batch_boolean([drum_front(), rim_mid()] + [m for _, m in stave_pieces()], mf.OpType.Add)


@lru_cache(None)
def wheel_back():
    """뒤 통: 허브 + 45° 원뿔 판 + 드럼 뒤쪽(뒤 길 홈) + 맞춤 핀 3개. 뒤판 앞면에 닿아 돌아요"""
    rb = K.TURN_D / 2
    pts = [(rb, 0.0), (BK_R0, 0.0), (R_D, R_D - BK_R0), (R_D, Z_BJ), (R_D_IN, Z_BJ), (R_D_IN, R_D_IN - BK_R0 + BK_T),
           (BK_R0, BK_T), (HUB_R, BK_T), (HUB_R, Z_BJ), (rb, Z_BJ)]
    return revolve(pts, 192) - groove() + _pegs(0.0, Z_BJ - 0.01, Z_BJ + PEG_H)


BK_R0, BK_T = 12.5, 4.0     # 뒤 통 바닥 원판 반지름, 원뿔 판 두께(위아래)


def wheel_front_print():
    """살 면(맞춤 구멍 쪽)이 바닥: 살·테가 바닥에 붙고 드럼·허브가 위로 서요"""
    return wheel_front().translate((0, 0, -Z_BED))


def wheel_back_print():
    """허브 끝(뒤판에 닿는 면)이 바닥: 원뿔 판이 45° 로 드럼을 받쳐요. 맞춤 핀이 위"""
    return wheel_back()


def wheel_asm(ps, part="both"):
    ms = {"front": [wheel_front()], "back": [wheel_back()], "both": [wheel_front(), wheel_back()]}[part]
    out = None
    for m in ms:
        w = m.rotate((0, 0, ps)).translate((WC[0], WC[1], 0.0))
        out = w if out is None else out + w
    return out


# ═════════════════ 두 기어 · 미끄럼대 ═════════════════
def gear_outline(z):
    """곧은 이 기어(압력각 20°), 0번 이가 +X'. 이 두께 πm/2 − GBL, 이끝 GKA·m, 이뿌리 GKF·m"""
    rp = z * GM / 2
    return K.CM.involute_gear(z, GM, s=math.pi * GM / 2 - GBL, ra=rp + GKA * GM, rf=rp - GKF * GM)


def gear_ra(z):
    return z * GM / 2 + GKA * GM


def gear_rf(z):
    return z * GM / 2 - GKF * GM


def gear_windows(z, hub_r, keep=()):
    """바퀴살 창(살 4개, 이뿌리 안 테 G_RIM). keep = 창을 내지 않을 자리(손잡이 구멍 둘레)"""
    spokes = unary_union([affinity.rotate(box(0, -G_SPOKE / 2, gear_rf(z), G_SPOKE / 2), 45.0 + 90.0 * k, origin=(0, 0)) for k in range(4)])
    w = circ(gear_rf(z) - G_RIM, 128).difference(circ(hub_r, 64)).difference(spokes)
    for g in keep:
        w = w.difference(g)
    return w.buffer(-1.0, join_style=1).buffer(1.0, join_style=1)


def g1_plan():
    """굴대 기어: 가운데 구멍은 굴대 두 면 깎은 곳에 꼭 끼움(함께 돎)"""
    return gear_outline(GZ1).difference(gear_windows(GZ1, HUB_K + 2.0)).difference(key_shape(grow=KEY_FIT))


def g1_boss():
    return circ(HUB_K).difference(key_shape(grow=KEY_FIT))


def g1_print():
    """윗면이 바닥(뒤집어 뽑음): 판 5 mm 위에 가운데 볼록 0.4 mm"""
    return K.prism(g1_plan(), 0, CR_T) + K.prism(g1_boss(), CR_T - 0.01, CR_T + CR_BOSS)


@lru_cache(None)
def g1_local():
    r0, r1 = WC[1] - CR_Y[1], WC[1] - CR_Y[0]
    return K.prism(g1_plan(), r0, r1) + K.prism(g1_boss(), r1 - 0.01, r1 + CR_BOSS)


def g2_plan():
    """손잡이 기어 판: 손잡이 꼬치 구멍이 축에서 R_K(꼭 끼움). 가운데는 막힘(통 구멍은 아래에서 BORE_TOP 까지)"""
    pad = circ(PAD_R + 2.0, 48, R_K, 0)
    return gear_outline(GZ2).difference(gear_windows(GZ2, TUBE_R + 1.0, (pad,))).difference(K.fit_hole(R_K, 0))


@lru_cache(None)
def g2_local():
    """손잡이 기어(로컬, 피니언과 같은 꼴: Z' = 100 − y). 판 + 아래로 통(바닥판까지) − 꼬치 구멍(막힌 끝 BORE_TOP)"""
    r0, r1 = WC[1] - CR_Y[1], WC[1] - CR_Y[0]
    rb = WC[1] - TUBE_Y0
    m = K.prism(g2_plan(), r0, r1) + K.prism(circ(TUBE_R), r1 - 0.01, rb)
    return m - K.prism(K.turn_hole(), WC[1] - BORE_TOP, rb + 1.0)


def g2_print():
    """기어 윗면이 바닥, 통이 위로 서요(통 구멍이 위에서 열림). 받침 없음"""
    return g2_local().translate((0, 0, -(WC[1] - CR_Y[1])))


@lru_cache(None)
def handle_local():
    """손잡이 꼬치(손잡이 기어 로컬): 위끝이 기어 윗면과 같고 아래로 늘어뜨림"""
    r0 = WC[1] - CR_Y[1]
    return K.prism(circ(K.SKEWER_D / 2, 32, R_K, 0), r0, r0 + HANDLE_LEN)


def on_pinion(m_local, s, extra=0.0):
    """피니언과 함께 도는 부품을 조립 자리에(바퀴 6시 아래)"""
    _, zc, th = pose(s)
    return to_wheel(m_local.rotate((0, 0, th + extra)), zc).translate((WC[0], WC[1], 0.0))


def g2_mesh_angle(th1, zc):
    """굴대 기어가 th1 일 때 손잡이 기어 각. 두 기어 모두 (x, z) 평면에서 같은 돌림 방향(X' → Y')으로 잼"""
    phi = math.degrees(math.atan2(CRANK_Z - zc, CRANK_X - WC[0]))
    return 180.0 / GZ2 - (GZ1 / GZ2) * (th1 - phi) + phi


def g2_angle(s):
    _, zc, th = pose(s)
    return g2_mesh_angle(th, zc)


def on_crank(m_local, deg):
    """손잡이 기어와 함께 도는 부품을 조립 자리에(바닥 P3 꼬치 둘레)"""
    return to_wheel(m_local.rotate((0, 0, deg)), CRANK_Z).translate((CRANK_X, WC[1], 0.0))


def handle_x(deg):
    return CRANK_X + R_K * math.cos(math.radians(deg))


def floor_skewer():
    return mf.Manifold.cylinder(FLOOR_SK, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).rotate((-90, 0, 0)).translate((CRANK_X, 0.0, CRANK_Z))


def teardrop_down(cx, cy, r):
    """아래쪽이 45° 로 좁아지다 원 바닥 높이에서 평평하게 끝나는 구멍(미끄럼대를 뒤집어 뽑아도 받침 없음)"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy - k), (cx, cy - r * math.sqrt(2)), (cx + k, cy - k)])
    return unary_union([Point(cx, cy).buffer(r, 64), tri.intersection(box(cx - r, cy - r, cx + r, cy))])


def carriage_front2d():
    band = box(-CAR_HX, CAR_BAND0, CAR_HX, CAR_TOP)
    col = box(-CAR_NX, CAR_Y0, CAR_NX, CAR_BAND0 + 0.01)
    return unary_union([band, col]).difference(unary_union([teardrop_down(x, y, K.TURN_D / 2) for x, y in RAIL_P]))


@lru_cache(None)
def carriage_shape():
    """미끄럼대(앞뒤 가운데 = 0): 위 레일 띠(앞뒤 끝만)에 레일 꼬치 구멍 둘, 가운데 기둥에 굴대 구멍(위아래로 뚫림)"""
    m = K.prism(carriage_front2d(), -CAR_HZ, CAR_HZ)
    side = unary_union([box(-CAR_HX - 1, CAR_BAND0 - 1, -CAR_NX, CAR_TOP + 1), box(CAR_NX, CAR_BAND0 - 1, CAR_HX + 1, CAR_TOP + 1)])
    m = m - K.prism(side, -CAR_HZ + CAR_SEG, CAR_HZ - CAR_SEG)
    bore = mf.Manifold.cylinder(CAR_TOP - CAR_Y0 + 2.0, BORE_R, BORE_R, 48).rotate((-90, 0, 0)).translate((WC[0], CAR_Y0 - 1.0, 0.0))
    return m - bore


def carriage_asm(zc):
    return carriage_shape().translate((0, 0, zc))


def carriage_print():
    """윗면(굴대 기어가 얹히는 면)이 바닥: 굴대 구멍이 위아래, 레일 구멍은 눕힌 물방울꼴(아래로 뾰족 → 뽑을 때 위)"""
    return carriage_shape().transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, CAR_TOP]])


# ═════════════════ 부품 표 ═════════════════
PARTS = [
    dict(file="054-wheel-front.stl", label="앞 바퀴(살 32개 + 바깥 테 + 앞 통 + 스포크)", count=1, make=wheel_front_print,
         pose="살이 있는 면(맞춤 구멍 셋이 보이는 면)을 바닥에 놓고 뽑아요. 받침 없어요"),
    dict(file="054-wheel-back.stl", label="뒤 통(허브 + 원뿔 판 + 뒤 길 홈 + 맞춤 핀 3개)", count=1, make=wheel_back_print,
         pose="넓은 바닥 원판을 바닥에 놓고 뽑아요(맞춤 핀이 위). 받침 없어요"),
    dict(file="054-pinion.stl", label="피니언 + 굴대(한 몸, 위에 짧은 굴대)", count=1, make=pinion_print,
         pose="굴대 아래 끝을 바닥에 세워 뽑아요(이 아래가 45° 로 깎여 받침 없어요). 쓰러지지 않게 브림을 켜요"),
    dict(file="054-carriage.stl", label="미끄럼대(레일 구멍 둘 + 굴대 구멍)", count=1, make=carriage_print,
         pose="넓은 윗면(기어가 얹히는 면)을 바닥에 놓고 뽑아요. 받침 없어요"),
    dict(file="054-gear-shaft.stl", label="굴대 기어(이 16개, 피니언 굴대에 끼움)", count=1, make=g1_print,
         pose="납작하게 놓고 뽑아요(가운데 볼록이 위)"),
    dict(file="054-gear-crank.stl", label="손잡이 기어(이 24개 + 아래 통, 바닥판 꼬치에 끼움)", count=1, make=g2_print,
         pose="기어 면을 바닥에 놓고 통이 위로 서게 뽑아요. 받침 없어요"),
]

SKEWERS = [
    dict(len=WHEEL_SK, count=1, use="바퀴 축(뒤로 2 mm 나오게, 앞 고리 끼움)", at=["K9"]),
    dict(len=RAIL_SK, count=2, use="미끄럼대 레일(뒤끝을 뒤판 뒷면과 같게)", at=list(RAILS)),
    dict(len=FLOOR_SK, count=1, use="손잡이 기어 축(바닥판 구멍에 위에서 끝까지)", at=[CRANK_HOLE]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(손잡이 기어 구멍에 위끝을 맞춰 꽂음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = []


# ═════════════════ 안내 글 ═════════════════
S_INS = L_LANE + L_SEMI      # 조립할 때 자리: 뒤 길 시작(피니언이 첫 끝 살 바로 뒤)
S_FRONT = L_LANE * 0.45      # 그림: 앞 길 가운데쯤
S_BACK = L_LANE + L_SEMI + L_LANE * 0.55

SWING = (END_B - END_A) + 2 * math.degrees(RP / RM)      # 바퀴가 한 번에 도는 각 335.5°
TURNS = L_CYC / (2 * math.pi * RP)                       # 한 주기 피니언 바퀴 수 8.75

GUIDE = dict(
    principle="피니언(작은 톱니바퀴)은 손잡이로 한 방향으로만 계속 돌려요(손잡이 기어가 피니언 굴대의 기어를 돌려요). 큰 바퀴에는 막대 모양 살 32개가 빙 둘러 있고, 살 4칸 자리가 비어 있어요(틈). "
              "피니언이 살의 앞면을 물고 돌면 바퀴가 한쪽으로 돌아요. 틈에 오면 피니언이 틈 바로 옆의 끝 살을 톱니 사이에 문 채 그 둘레를 반 바퀴 돌아 살의 뒷면으로 넘어가요. "
              "뒷면을 물면 바퀴가 반대쪽으로 돌아요. 그래서 피니언은 늘 같은 쪽으로 도는데 바퀴는 이쪽저쪽으로 번갈아 돌아요. "
              "피니언 위 끝의 짧은 굴대가 바퀴 통(드럼)에 판 홈을 따라가서 피니언이 살에서 떨어지지 않아요.",
    steps=[
        f"꼬치 {WHEEL_SK} mm 한 개를 뒤판 K9 구멍에 꽂아요. 뒤로 2 mm 나오게 해요. 뒤 통을 넓은 원판이 뒤로 가게 끼워 뒤판에 닿게 해요. "
        "홈이 앞면까지 이어진 두 곳(반원 홈 입구)이 아래쪽에 오게 돌려 놓아요.",
        f"꼬치 {RAIL_SK} mm 두 개를 J3, L3 구멍에 꽂아요. 뒤끝이 뒤판 뒷면과 같아지게 해요. 미끄럼대가 앞뒤로 미끄러질 레일이에요.",
        "굴대 기어의 가운데 구멍(두 면이 평평해요)을 피니언 굴대 아래 끝부터 끼워, 둥근 굴대가 시작되는 곳까지 밀어 올려요. 기어의 볼록한 쪽이 아래예요. "
        "그다음 굴대 아래 끝을 미끄럼대 가운데 구멍에 위에서 꽂아, 미끄럼대·굴대 기어·피니언을 한 덩어리로 만들어요.",
        "미끄럼대의 두 구멍을 레일 꼬치 앞끝에 끼워 뒤로 밀어요. 피니언 위 짧은 굴대가 뒤 통 아래쪽 반원 홈 입구로 들어가요. "
        "뒤 통을 천천히 돌려 가며 밀어, 짧은 굴대가 뒤쪽 길 홈까지 내려가게 해요. 피니언은 빈 틈 바로 오른쪽 자리에 와요.",
        f"꼬치 {FLOOR_SK} mm 를 손잡이 기어의 통에 아래에서 끝까지 넣어요. 기어를 잡은 채 꼬치 아래 끝을 바닥판의 {CRANK_HOLE} 구멍에 위에서 꽂아 내려요. "
        "통 아래 끝이 바닥판에 닿을 때 손잡이 기어의 이가 굴대 기어의 이 사이에 들어가게 살짝 돌려 맞춰요.",
        "앞 바퀴를 살 면이 뒤로 가게 K9 꼬치에 끼워요. 맞춤 구멍 셋을 뒤 통의 핀 셋에 맞추면 살이 피니언 톱니 사이로 들어가요. "
        "앞에서 얇은 고리 1개를 끼워요.",
        f"꼬치 {HANDLE_LEN} mm 를 손잡이 기어의 작은 구멍에 위에서 꽂아요. 꼬치 위끝을 기어 윗면과 같게 맞추면, 나머지는 기어 아래로 내려와 손잡이가 돼요.",
        "손잡이 아래쪽을 잡고 한 방향으로만 돌려요. 피니언도 한 방향으로만 돌아요. 바퀴가 한쪽으로 거의 한 바퀴 돌다가 방향을 바꿔요. 그때 피니언이 앞에서 뒤로(또는 뒤에서 앞으로) 옮겨 가요.",
    ],
    ask=["피니언은 늘 같은 쪽으로 도는데, 살의 앞면을 물 때와 뒷면을 물 때 바퀴는 왜 반대로 돌까요?",
         "바퀴가 방향을 바꿀 때 피니언은 어디로 움직이나요? 그때 바퀴는 빨리 도나요, 천천히 도나요?"],
    simplify=[
        "살 수(36칸 중 4칸이 빈 틈), 피니언 이 수(8개), 살 간격(톱니 간격과 같아요)은 모델과 같아요. 살을 물고 있을 때 바퀴와 피니언의 빠르기 비(1 대 4.5)도 같아요.",
        f"모델은 틈에서 바퀴를 멈추고 피니언을 곧게 앞뒤로 옮겨요. 출력 부품으로는 그렇게 옮겨 줄 장치가 없어서, 맹글 바퀴의 본래 방법대로 피니언이 끝 살을 문 채 그 둘레를 반 바퀴 돌아 넘어가게 했어요. "
        f"그래서 바퀴는 멈추지 않고 부드럽게 방향을 바꾸고, 한 번에 약 {SWING:.0f}° 돌아요(모델은 살을 무는 동안 약 320°). 한 주기에 피니언은 {TURNS:.2f}바퀴 돌아요(모델 9.5바퀴).",
        "피니언이 살에서 떨어지지 않게 바퀴 안쪽 테를 두꺼운 통으로 만들고 바깥 면에 홈 길을 팠어요(앞 길, 끝 반원, 뒤 길, 끝 반원). 피니언 위 짧은 굴대가 이 홈을 따라가요. "
        "모델에는 없고, 판화에서 틈 옆에 그린 검은 덩어리 대신이에요.",
        f"모델의 피니언 축 홈 받침 대신, 피니언 굴대 아래를 꼬치 레일 두 개 위로 미끄러지는 미끄럼대에 꽂았어요. 굴대가 기울지 않고 곧게 서서 앞뒤로만 움직여요. "
        f"미끄럼대는 앞뒤로 {2 * CAR_HZ:g} mm 길게 해서, 위쪽 짧은 굴대가 밀어도 레일 위에서 기울어 끼지 않아요.",
        f"바퀴 가운데는 모델보다 7.5 mm 위 K9 구멍에 맞췄어요(아래에 미끄럼대와 기어 자리를 만들려고). 바퀴 살 면은 뒤판에서 {ZW:g} mm 앞에 있어요.",
        f"손잡이는 원래 그림에 없어요. 피니언 굴대에 바로 손잡이를 달면 손잡이가 피니언과 함께 앞뒤로 {2 * RP:g} mm 움직여서 뒤판에 너무 가까워지거나 너무 앞으로 나와요. "
        f"그래서 굴대에는 기어(이 {GZ1}개)만 끼우고, 바닥판에 세운 꼬치에 손잡이 기어(이 {GZ2}개)를 끼워 맞물렸어요. 손잡이는 늘 같은 자리에서 돌아요. "
        f"피니언이 앞뒤로 움직이면 두 기어 사이가 조금 벌어져서(가장 많이 {math.hypot(CRANK_X, CRANK_Z - ZB) - CRANK_X:.1f} mm) 이를 보통보다 조금 길게 했어요.",
        f"피니언 아래 끝을 받침 없이 뽑으려고 45° 로 깎았어요. 그래서 피니언 이 길이는 {R_P1 - R_P0:g} mm(모델 8 mm)로 줄이고, 깎인 끝이 지나가게 바깥 테를 모델보다 밖으로 옮겼어요.",
        f"살의 이 모양은 피니언이 지나가는 자리를 살 막대에서 파내서 만들었어요(틈 {CLR:g} mm). 그래서 길 내내 맞물려요. 살 띠 두께는 {2 * H_ST:g} mm 예요(살 끝이 너무 얇아지지 않게).",
        "바퀴를 받침 없이 뽑으려고 살 면에서 앞 바퀴와 뒤 통 두 조각으로 나눴어요. 맞춤 핀 3개는 한 방향으로만 맞아서 앞뒤 홈 길이 꼭 이어져요.",
    ],
    note="앞 바퀴는 살 면을, 뒤 통은 넓은 원판을, 미끄럼대는 넓은 윗면을 바닥에 놓고 뽑아요. 굴대 기어는 납작하게, 손잡이 기어는 기어 면을 바닥에 놓고 뽑아요. "
         "피니언은 굴대 아래 끝을 바닥에 세워 뽑아요(이 아래가 45° 로 깎여 받침이 필요 없어요. 쓰러지지 않게 브림을 켜요). 모두 받침(서포트) 없이 뽑아요. "
         "통의 홈 위쪽 벽은 2 mm 처마라 조금 처질 수 있어요. 짧은 굴대가 걸리면 사포로 살짝 다듬어요. 살과 피니언 톱니는 얇아서 벽 3겹 이상을 권해요.",
)


# ═════════════════ 검사 ═════════════════
def _box3(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _sk(x, y, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, 32, x, y), z0, z1)


def _ring_at(x, y, z0, t):
    return K.prism(circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 48, x, y)), z0, z0 + t)


SK_Z = dict(K9=(-K.BOARD_T - 2.0, WHEEL_SK - K.BOARD_T - 2.0), RAIL=(-K.BOARD_T, RAIL_SK - K.BOARD_T))


def statics():
    base = _box3(-120, 120, 0, K.BASE_TOP, -33.0, 63.0)        # 바닥판(무대 좌표 −48~48 → 조립 z −33~63)
    base = base - mf.Manifold.cylinder(K.BASE_TOP + 2, K.FIT_D / 2, K.FIT_D / 2, 32).rotate((-90, 0, 0)).translate((CRANK_X, -1.0, CRANK_Z))
    st = dict(뒤판=_box3(-115, 115, 3, 173, -K.BOARD_T, 0), 바닥판=base,
              바퀴꼬치=_sk(WC[0], WC[1], *SK_Z["K9"]), 앞고리=_ring_at(WC[0], WC[1], FRING[0], RING_T), 바닥판꼬치=floor_skewer())
    for n, p in zip(RAILS, RAIL_P):
        st["레일" + n] = _sk(p[0], p[1], *SK_Z["RAIL"])
    return st


def dynamics(s):
    ps = psi(s)
    _, zc, _ = pose(s)
    a2 = g2_angle(s)
    return dict(앞바퀴=wheel_asm(ps, "front"), 뒤통=wheel_asm(ps, "back"), 피니언=on_pinion(pinion_local(), s),
                굴대기어=on_pinion(g1_local(), s), 손잡이기어=on_crank(g2_local(), a2), 손잡이=on_crank(handle_local(), a2), 미끄럼대=carriage_asm(zc))


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _near(a, width=40.0):
    """알파 a 근처 살 덩어리들"""
    return [m for c, m in stave_pieces() if abs(c - a) < width + (12 if c in (END_A + 10.0, END_B - 10.0) else 0)]


def _pin_at(s, th_add=0.0, shift=(0.0, 0.0), m=None):
    """바퀴 로컬에서 피니언(굴대가 놀아 6시 자리에서 옆 shift[0]·앞뒤 shift[1] 만큼 비켜도 봄)"""
    a, zc, th = pose(s)
    m = m or pinion_local()
    return to_wheel(m.rotate((0, 0, th + th_add)), zc).translate((shift[0], 0.0, shift[1])).rotate((0, 0, a))


def _pin_overlap(s, th_add=0.0, shift=(0.0, 0.0), drum=True):
    a = pose(s)[0]
    pm = _pin_at(s, th_add, shift)
    v = sum(_vol(pm, m) for m in _near(a))
    if drum:
        v += _vol(pm, drum_front()) + _vol(pm, wheel_back()) + _vol(pm, rim_mid())
    return v


def _free(s, shift=(0.0, 0.0), lim=40.0):
    """바퀴를 잡고 피니언만 돌릴 때 걸릴 때까지 도는 각(앞, 뒤)"""
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, lim
        if _pin_overlap(s, sg * hi, shift, False) <= 1e-3:
            out.append(lim)
            continue
        for _ in range(12):
            mid = (lo + hi) / 2
            if _pin_overlap(s, sg * mid, shift, False) > 1e-3:
                hi = mid
            else:
                lo = mid
        out.append(lo)
    return out


def _arc_width(sl, r, a_center, half=7.0):
    arc = LineString([(r * math.cos(math.radians(a_center - half + 2 * half * i / 400)), r * math.sin(math.radians(a_center - half + 2 * half * i / 400)))
                      for i in range(401)])
    g = arc.intersection(sl)
    parts = [g] if g.geom_type == "LineString" else list(getattr(g, "geoms", []))
    return max((p.length for p in parts), default=0.0)


_PN = {"wheel-front": "앞 바퀴", "wheel-back": "뒤 통", "pinion": "피니언", "carriage": "미끄럼대", "gear-shaft": "굴대 기어", "gear-crank": "손잡이 기어"}


def check():
    rows = []
    # 1 축 자리
    names = [K.name_of(*WC)] + [K.name_of(*p) for p in RAIL_P]
    fl = K.hole(CRANK_HOLE)
    fl_ok = abs(fl[0] - CRANK_X) < 1e-9 and abs(fl[1] + 15.0 - CRANK_Z) < 1e-9 and abs(K.BOARD_FRONT + 15.0) < 1e-9
    rows.append(K.row("축 자리가 모두 구멍 위(바퀴 K9, 레일 J3·L3, 손잡이 기어 바닥 P3), 피니언 굴대는 K 줄 바로 아래", names == ["K9", "J3", "L3"] and abs(WC[0]) < 1e-9 and fl_ok,
                      f"{', '.join(str(n) for n in names)}, {CRANK_HOLE}(가로 {CRANK_X:g}, 뒤판 앞면에서 {CRANK_Z:g} mm) / 피니언 굴대는 바퀴 꼬치와 같은 세로줄"))
    # 2 길: 피니언 한 방향, 바퀴 번갈아
    n = 7000
    ths = [pose(L_CYC * i / n)[2] for i in range(n)]          # 한 주기(끝 = 처음이라 끝은 뺌)
    pss = [psi(L_CYC * i / n) for i in range(n + 1)]
    mono = all(ths[i + 1] > ths[i] for i in range(n - 1))
    d = [pss[i + 1] - pss[i] for i in range(n)]
    sgn = [1 if v > 1e-9 else (-1 if v < -1e-9 else 0) for v in d]
    nz = [v for v in sgn if v]
    flips = sum(1 for i in range(len(nz)) if nz[i] != nz[i - 1])
    rows.append(K.row("피니언은 한 방향으로만 돌고, 바퀴는 한 주기에 두 번 방향을 바꿈", mono and flips == 2,
                      f"피니언 각이 늘 커짐, 바퀴 방향 바뀜 {flips}번(앞면을 물 때 반시계, 뒷면을 물 때 시계)"))
    swing = max(pss) - min(pss)
    turns = (ths[-1] - ths[0] + (ths[1] - ths[0])) / 360
    rows.append(K.row("바퀴가 한 번에 도는 각이 모델(살을 무는 동안 약 320°)만큼, 한 바퀴는 넘지 않음", 320 <= swing < 360,
                      f"{swing:.1f}° = 살 31칸 310° + 끝 반원에서 양쪽 {math.degrees(RP / RM):.1f}°씩 / 한 주기에 피니언 {turns:.2f}바퀴(모델 시간표 9.5바퀴, 넘어가는 동안 바퀴 멈춤)"))
    k = int(n * 0.2)
    r_front = (pss[k + 10] - pss[k]) / (ths[k + 10] - ths[k])
    k2 = int(n * 0.7)
    r_back = (pss[k2 + 10] - pss[k2]) / (ths[k2 + 10] - ths[k2])
    rows.append(K.row("살을 물 때 바퀴 : 피니언 빠르기 = 1 : 4.5 (모델과 같음), 앞면과 뒷면에서 방향이 반대", abs(abs(1 / r_front) - RATIO) < 1e-3 and abs(abs(1 / r_back) - RATIO) < 1e-3 and r_front * r_back < 0,
                      f"앞면 1 : {1 / r_front:+.3f}, 뒷면 1 : {1 / r_back:+.3f} (살 {SLOTS}칸 나누기 이 {ZP}개 = {RATIO})"))
    # 3 경로 전체 3D 겹침(살·드럼·테)
    worst, where, cnt = 0.0, "", 0
    for i in range(560):
        sv = L_CYC * (i + 0.37) / 560
        v = _pin_overlap(sv)
        cnt += 1
        if v > worst:
            worst, where = v, f"길 {sv:.1f} mm"
    rows.append(K.row(f"한 주기 내내 피니언과 바퀴(살·통·테) 사이 겹침 없음({cnt}자리, 입체)", worst < 1e-3, f"겹친 부피 가장 큼 {worst:.4f} mm³ {where}".rstrip()))
    worst_s, gap_s = 0.0, 9e9
    for which, base in (("첫", L_LANE), ("둘째", 2 * L_LANE + L_SEMI)):
        for i in range(61):
            sv = base + L_SEMI * i / 60
            worst_s = max(worst_s, _pin_overlap(sv))
    for i in range(0, 61, 6):
        sv = L_LANE + L_SEMI * i / 60
        pm = _pin_at(sv)
        gap_s = min(gap_s, min(pm.min_gap(m, 3.0) for m in _near(pose(sv)[0])))
    rows.append(K.row("끝 반원(피니언이 끝 살 둘레를 돌아 앞면에서 뒷면으로, 뒷면에서 앞면으로 넘어감) 2곳 61자리씩 걸림 없음", worst_s < 1e-3 and gap_s > 0.05,
                      f"겹친 부피 가장 큼 {worst_s:.4f} mm³, 넘어가는 동안 살과 가장 가까운 틈 {gap_s:.2f} mm"))
    # 4 늘 물려 있음 · 굴대가 놀아도
    frees, frees_play = [], []
    lane_s = [L_LANE * f for f in (0.1, 0.5, 0.9)] + [L_LANE + L_SEMI + L_LANE * f for f in (0.1, 0.5, 0.9)]
    semi_s = [L_LANE + L_SEMI * f for f in (0.25, 0.5, 0.75)] + [2 * L_LANE + L_SEMI + L_SEMI * f for f in (0.25, 0.5, 0.75)]
    for sv in lane_s + semi_s:
        frees.append(sum(_free(sv)))
        zc = pose(sv)[1]
        away = 0.2 if zc > ZW + 1e-6 else (-0.2 if zc < ZW - 1e-6 else 0.0)
        frees_play.append(sum(_free(sv, (0.0, away))))
    rows.append(K.row("늘 물려 있음: 바퀴를 잡고 피니언을 돌려 볼 때 노는 각(길 6곳 · 끝 반원 6곳)", max(frees) < 20 and min(frees) > 0.5,
                      f"{min(frees):.1f}~{max(frees):.1f}° (이 한 칸 45°, 바퀴로 치면 {max(frees) / RATIO:.1f}° 이하)"))
    wob, wob_where = 0.0, ""
    for i in range(48):
        sv = L_CYC * (i + 0.23) / 48
        for kk in range(8):
            t = math.radians(45 * kk)
            v = _pin_overlap(sv, 0.0, (0.2 * math.cos(t), 0.2 * math.sin(t)))
            if v > wob:
                wob, wob_where = v, f"길 {sv:.0f} mm, 방향 {45 * kk}°"
    rows.append(K.row("피니언이 홈·미끄럼대 틈만큼(한쪽 0.2 mm) 놀아도 걸리지 않고 계속 물림(48자리 8방향, 살에서 멀어지는 쪽으로 놀 때도 노는 각이 작음)",
                      wob < 1e-3 and max(frees_play) < 25,
                      f"겹친 부피 가장 큼 {wob:.4f} mm³ {wob_where} / 살에서 0.2 mm 멀어졌을 때 노는 각 {min(frees_play):.1f}~{max(frees_play):.1f}°".replace(" mm³ ", " mm³, ")))
    # 5 이 두께
    tipt = K.CM.tip_thickness(ZP, M)
    sm = stave_mid()
    ac = a_abs(175.0)
    mids, tips = [], []
    for r in (R_P0 + 0.3, (R_P0 + RM) / 2, RM, (RM + R_P1) / 2, R_P1 - 0.3):
        mids.append(_arc_width(K.D.man_slice(sm, ZW), r, ac))
        tips.append(min(_arc_width(K.D.man_slice(sm, Z_J + 0.05), r, ac), _arc_width(K.D.man_slice(sm, Z_ST1 - 0.05), r, ac)))
    rows.append(K.row("이 두께: 피니언 이끝 0.8 mm 이상, 살 끝(앞면·뒷면) 0.8 mm 이상, 살 가운데 1.5 mm 이상", tipt >= 0.8 and min(tips) >= 0.8 and min(mids) >= 1.5,
                      f"피니언 이끝 {tipt:.2f} mm (이 {ZP}개, 모듈 {M:.3f}) / 살 끝 {min(tips):.2f}~{max(tips):.2f} mm / 살 가운데 {min(mids):.2f}~{max(mids):.2f} mm (피니언 안쪽 끝에서 바깥 끝까지)"))
    ends = []
    for c, m in stave_pieces()[-2:]:
        a_end = END_A if c < 180 else END_B
        sl = K.D.man_slice(m, ZW)
        ends.append(min(_arc_width(sl, r, a_abs(a_end), 4.0) for r in (R_P0 + 0.3, RM, R_P1 - 0.3)))
    rows.append(K.row("끝 살(피니언이 둘레를 도는 살)이 파낸 뒤에도 남음", min(ends) >= 1.2,
                      f"끝 살 가운데 두께 {min(ends):.2f}~{max(ends):.2f} mm (피니언 톱니 사이에 끼는 굵기)"))
    # 6 홈 안내: 짧은 굴대가 홈 벽에 실제로 막히는지(피니언을 0.6 mm 밀어 보면 통에 닿아야 함)
    held = []
    for sv, sh in [(L_LANE * f, (0.0, d)) for f in (0.2, 0.8) for d in (0.6, -0.6)] + \
                  [(L_LANE + L_SEMI + L_LANE * f, (0.0, d)) for f in (0.2, 0.8) for d in (0.6, -0.6)] + \
                  [(L_LANE + L_SEMI * 0.5, (d, 0.0)) for d in (0.6, -0.6)] + [(2 * L_LANE + L_SEMI * 1.5, (d, 0.0)) for d in (0.6, -0.6)]:
        pm = _pin_at(sv, 0.0, sh)
        held.append(_vol(pm, drum_front()) + _vol(pm, wheel_back()))
    rows.append(K.row("짧은 굴대가 통 홈에 잡혀 있음(앞뒤 길·끝 반원에서 홈 벽 쪽으로 0.6 mm 밀면 통에 닿음, 12곳)", min(held) > 1e-3,
                      f"밀었을 때 통과 겹친 부피 {min(held):.3f}~{max(held):.3f} mm³ / 굴대 지름 {2 * ST_R:g}, 홈 폭 {2 * GR_HW:.1f}, 홈 깊이 {GR_D:g}(뽑을 때 홈 위 처마 {GR_D:g} mm), "
                      f"굴대가 통 안으로 {R_D - R_ST_END:.1f} mm 들어감"))
    # 7 살 두께(벽)
    walls = dict(앞길홈_앞벽=Z_DF - (ZF + GR_HW), 뒤길홈_뒤벽=(ZB - GR_HW) - (R_D - BK_R0), 두길사이=(ZF - GR_HW) - (ZB + GR_HW), 홈바닥_통안=R_GF - R_D_IN,
                 맞춤구멍_안=PEG_RR - (PEG_D + 0.4) / 2 - R_D_IN, 맞춤구멍_바깥=R_D - PEG_RR - (PEG_D + 0.4) / 2, 허브=HUB_R - K.TURN_D / 2,
                 미끄럼대=K.min_wall(carriage_front2d()), 굴대기어=K.min_wall(g1_plan()), 손잡이기어=K.min_wall(g2_plan()),
                 손잡이기어통=TUBE_R - K.TURN_D / 2)
    rows.append(K.row("살 두께 2 mm 이상(통 홈 둘레·맞춤 구멍·허브·미끄럼대·두 기어·통)", min(walls.values()) >= 2.0 - 1e-9,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + " mm"))
    rows.append(K.row("원뿔 판·스포크 두께, 피니언 굴대(속이 찬 한 몸)", BK_T * math.sqrt(0.5) >= 2.0 and RF - 0 >= 2.0 and KEY_F * 2 >= 5.0,
                      f"뒤 통 원뿔 판 {BK_T * math.sqrt(0.5):.1f} mm(45°), 스포크 폭 6 · 두께 3, 굴대 지름 {2 * SH_R:g}(두 면 깎은 폭 {2 * KEY_F:g})"))
    # 8 층 틈
    gaps = dict(피니언안끝_통=R_P0 - R_D - 0.4, 피니언이뿌리_살앞면=(ZF - RF) - Z_ST1,
                깎은끝_테앞=RP - (RIM_Z[1] - ZW) - (RA - (R_RIM[0] - R_P1)), 깎은끝_테뒤=RP - (ZW - RIM_Z[0]) - (RA - (R_RIM[0] - R_P1)),
                굴대기어_테=(WC[1] - R_RIM[1]) - CR_Y[1], 앞고리_통=FRING[0] - Z_DF)
    rows.append(K.row("부품 사이 틈 0.3 mm 이상(피니언이 0.4 mm 떠올라도)", min(gaps.values()) >= 0.3, ", ".join(f"{k} {v:.2f}" for k, v in gaps.items()) + " mm"))
    rows.append(K.row("피니언 무게는 굴대 기어 가운데 볼록이 미끄럼대 윗면에 얹혀 받침", abs(CR_Y[0] - CR_BOSS - CAR_TOP) < 1e-9 and Y_STOP == CR_Y[1],
                      f"굴대 기어는 둥근 굴대가 시작되는 곳까지 밀려 올라가 있고, 볼록 {CR_BOSS} mm 만 미끄럼대에 닿아요"))
    # 9 두 기어 맞물림(피니언이 앞뒤로 움직여 축 사이가 달라져도)
    g1o, g2o = gear_outline(GZ1), gear_outline(GZ2)
    plays, g_ov, dists = [], 0.0, []
    for zc in (ZB, (ZB + ZW) / 2, ZW, CRANK_Z, ZF):
        dc = math.hypot(CRANK_X - WC[0], CRANK_Z - zc)
        dists.append(dc)
        for i in range(12):
            th1 = 360.0 / GZ1 * (i + 0.17) / 12
            c1 = affinity.translate(affinity.rotate(g1o, th1, origin=(0, 0)), WC[0], zc)
            base2 = affinity.rotate(g2o, g2_mesh_angle(th1, zc), origin=(0, 0))

            def ov(dd, c1=c1, base2=base2):
                return c1.intersection(affinity.translate(affinity.rotate(base2, dd, origin=(0, 0)), CRANK_X, CRANK_Z)).area
            g_ov = max(g_ov, ov(0.0))
            side = []
            for sg in (1, -1):
                lo, hi = 0.0, None
                while lo < 10.0:
                    if ov(sg * (lo + 0.1)) > 1e-6:
                        hi = lo + 0.1
                        break
                    lo += 0.1
                if hi is None:
                    side.append(99.0)
                    continue
                for _ in range(12):
                    mid = (lo + hi) / 2
                    if ov(sg * mid) > 1e-6:
                        hi = mid
                    else:
                        lo = mid
                side.append(lo)
            plays.append(sum(side))
    tip1 = _arc_width(g1o, gear_ra(GZ1) - 0.05, 0.0, 360.0 / GZ1 / 2)
    tip2 = _arc_width(g2o, gear_ra(GZ2) - 0.05, 0.0, 360.0 / GZ2 / 2)
    rows.append(K.row("두 기어가 피니언이 앞뒤 어디에 있든 겹치지 않고 물림(축 사이 5곳 × 이 한 칸 12곳, 손잡이 기어 노는 각 6° 미만), 이끝 0.8 mm 이상",
                      g_ov < 1e-6 and max(plays) < 6.0 and tip1 >= 0.8 and tip2 >= 0.8,
                      f"축 사이 {min(dists):.1f}~{max(dists):.1f} mm, 겹친 넓이 {g_ov:.4f} mm², 노는 각 {min(plays):.2f}~{max(plays):.2f}° / "
                      f"이끝 두께 {tip1:.2f}·{tip2:.2f} mm (이 {GZ1}·{GZ2}개, 모듈 {GM:g}) / 피니언은 손잡이의 {GZ2 / GZ1:g}배 빠르기"))
    # 10 꼬치
    k9_front = SK_Z["K9"][1]
    rail_front = SK_Z["RAIL"][1]
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    over_floor = FLOOR_SK - K.BASE_TOP
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판에서 앞으로 내민 길이 60 mm 이내, 바닥판 위로 40 mm 이내", lens_ok and max(k9_front, rail_front) <= 60 and over_floor <= 40 and BORE_TOP - FLOOR_SK >= 1.0,
                      f"바퀴 꼬치 앞끝 {k9_front:g} mm(앞 고리 {FRING[1]:g} mm 보다 앞), 레일 앞끝 {rail_front:g} mm, 바닥판 꼬치 바닥판 위로 {over_floor:g} mm(손잡이 기어 통 속)"))
    car = carriage_shape().bounding_box()
    rows.append(K.row("미끄럼대가 레일 위에만 있음(앞 길에서 레일 끝 안, 뒤 길에서 뒤판 앞)", ZF + car[5] <= rail_front - 1 and ZB + car[2] >= 1,
                      f"미끄럼대 앞끝 {ZF + car[5]:g} mm, 레일 끝 {rail_front:g} mm / 뒤 길에서 미끄럼대 뒤끝 {ZB + car[2]:g} mm"))
    # 미끄럼대가 레일 위에서 기울어 끼지 않음(서랍 규칙): 앞뒤로 미는 힘이 짧은 굴대(맨 위)에 걸려도 길이 ÷ (2 × 높이) > 마찰계수
    pin_top = on_pinion(pinion_local(), S_FRONT).bounding_box()[4]
    hh = pin_top - RAIL_Y
    bear = []
    for zz in (car[2] + 1.0, car[5] - 1.0):
        for p in RAIL_P:
            sl = K.D.man_slice(carriage_shape(), zz)                          # 앞뒤 zz 에서 자른 모습(평면 = x, y)
            hole = circ(K.TURN_D / 2 + 2.0, 32, p[0], p[1]).difference(circ(K.TURN_D / 2 + 0.05, 32, p[0], p[1]))
            bear.append(sl.intersection(hole).area > 1.0)
    mu = (car[5] - car[2]) / (2 * hh)
    rows.append(K.row("미끄럼대가 레일 위에서 기울어 끼지 않음: 앞뒤 끝 둘 다 레일을 감싸고, 길이 ÷ (2 × 레일에서 짧은 굴대까지 높이) 0.4 이상(PLA·대나무 마찰계수 0.3~0.4)",
                      all(bear) and mu >= 0.4,
                      f"미끄럼대 앞뒤 길이 {car[5] - car[2]:.1f} mm, 레일 {RAIL_Y:g} 에서 짧은 굴대 끝 {pin_top:.1f} 까지 {hh:.1f} mm → {mu:.2f} (레일 간격 {RAIL_P[1][0] - RAIL_P[0][0]:g} mm)"))
    # 11 손잡이: 축에서 18 mm, 손가락 자리(뒤판·바닥판에서 12 mm), 앞으로 60 mm 이내, 한 바퀴 내내 부품에 안 닿음
    hc = circ(PAD_R + 1.0, 32, R_K, 0).difference(g2_plan())          # 손잡이 구멍(기어 판에서 빈 곳)
    hole_r = math.hypot(hc.centroid.x, hc.centroid.y) if hc.area > 10.0 else 0.0
    st = statics()
    hz0, hz1, hy0, hgap = 9e9, -9e9, 9e9, 9e9
    for i in range(36):
        hm = on_crank(handle_local(), 10.0 * i)
        bb = hm.bounding_box()
        hz0, hz1, hy0 = min(hz0, bb[2]), max(hz1, bb[5]), min(hy0, bb[1])
        for zc in (ZB, ZF):
            for o in (carriage_asm(zc), st["레일" + RAILS[0]], st["레일" + RAILS[1]]):
                hgap = min(hgap, hm.min_gap(o, 5.0))
            hgap = min(hgap, hm.min_gap(to_wheel(g1_local(), zc).translate((WC[0], WC[1], 0.0)), 5.0))
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 한 바퀴 내내 뒤판·바닥판과 12 mm 이상(손가락 자리), 앞끝 60 mm 이내, 다른 부품과 0.5 mm 이상(36자리)",
                      hole_r >= 18.0 - 1e-6 and hz0 >= 12.0 and hy0 - K.BASE_TOP >= 12.0 and hz1 <= 60.0 and hgap >= 0.5,
                      f"구멍이 축에서 {hole_r:.1f} mm, 손잡이 꼬치 뒤판에서 {hz0:.1f}~{hz1:.1f} mm, 바닥판 위 {hy0 - K.BASE_TOP:.1f} mm, 미끄럼대·레일·굴대 기어와 가장 가까이 {hgap:.1f} mm"))
    # 12 입체 겹침(모든 부품)
    worst3, where3, npose = 0.0, "", 0
    picks = [L_CYC * (i + 0.3) / 16 for i in range(16)] + [L_LANE + L_SEMI * 0.5, 2 * L_LANE + L_SEMI * 1.5]
    for sv in picks:
        dy = dynamics(sv)
        names_ = list(dy) + list(st)
        npose += 1
        for i_, a_ in enumerate(dy):
            for b_ in names_[i_ + 1:]:
                if {a_, b_} <= {"앞바퀴", "뒤통"}:
                    continue
                v = _vol(dy[a_], dy[b_] if b_ in dy else st[b_])
                if v > worst3:
                    worst3, where3 = v, f"{a_}와 {b_}"
    rows.append(K.row(f"부품 겹침 0 ({npose}자세: 바퀴·피니언·두 기어·손잡이·미끄럼대와 꼬치·고리·뒤판·바닥판, 그리고 서로)", worst3 < 0.01,
                      f"가장 큰 겹침 {worst3:.3f} mm³ {where3}".rstrip()))
    pair = float((wheel_front() ^ wheel_back()).volume())
    rows.append(K.row("앞 바퀴와 뒤 통이 맞춤 핀으로 겹침 없이 맞음", pair < 0.01, f"겹친 부피 {pair:.3f} mm³ (핀 지름 {PEG_D}, 구멍 {PEG_D + 0.4})"))
    # 13 조립 4단계: 짧은 굴대를 앞에서 뒤 통 반원 홈 입구로 넣고, 뒤 통을 돌려 뒤 길까지(뒤 통만 있을 때 피니언·미끄럼대가 뒤 통에 안 닿음)
    b_e = math.acos((Z_BJ + ST_R + 0.5 - ZW) / RP)
    a_e = END_A - math.degrees(RP * math.sin(b_e) / RM)
    th_i = pose(S_INS)[2]
    path = [(a_e, Z_BJ + 15.0 - (15.0 - ST_R - 0.5) * i / 20, th_i) for i in range(21)]
    path += [(END_A - math.degrees(RP * math.sin(b) / RM), ZW + RP * math.cos(b), th_i)
             for b in [b_e + (math.pi - b_e) * i / 40 for i in range(41)]]
    path += [(END_A + 4.0 * i / 8, ZB, th_i) for i in range(9)]
    wb = wheel_back()
    pth = max(_vol(at_pose(pinion_local(), a, zc, th), wb) for a, zc, th in path)
    got = [_vol(at_pose(pinion_local(), a, zc, th), wb) for a, zc, th in [(a_e + 3.0, Z_BJ + ST_R - 1.0, th_i), (END_A + 15.0, ZB + 1.0, th_i)]]
    rows.append(K.row("조립 4단계: 짧은 굴대가 뒤 통 반원 홈 입구로 들어가 뒤 통을 돌리면 뒤 길 홈까지 감(뒤 통만 있을 때 70곳, 홈을 벗어나면 막힘)",
                      pth < 1e-3 and min(got) > 1e-3,
                      f"입구(뒤 통 앞면, 끝 살에서 {END_A - a_e:.1f}° 옆) → 반원 → 뒤 길 시작: 겹친 부피 가장 큼 {pth:.4f} mm³ / 홈 밖으로 비키면(입구 3° 옆, 뒤 길 1 mm 앞) 겹침 {min(got):.2f} mm³ 이상(막힘)"))
    # 손잡이 기어: 바닥판 꼬치에 끼워 내릴 때(앞 바퀴 끼우기 전) 뒤 통·미끄럼대·레일에 안 닿음
    g2d = max(_vol(on_crank(g2_local(), g2_angle(S_INS)).translate((0, dy_, 0)), o)
              for dy_ in (0.0, 2.0, 4.0, 6.0, 8.0) for o in (wheel_asm(psi(S_INS), "back"), carriage_asm(ZB), st["레일" + RAILS[1]], on_pinion(pinion_local(), S_INS),
                        on_pinion(g1_local(), S_INS)))
    g2f = max(_vol(on_crank(g2_local(), g2_angle(S_INS)).translate((0, dy_, 0)), wheel_asm(psi(S_INS), "front")) for dy_ in (4.0, 8.0))
    rows.append(K.row("조립 5단계: 손잡이 기어를 꼬치와 함께 위에서 8 mm 내려 끼울 때 뒤 통·피니언·굴대 기어·미끄럼대·레일에 안 닿음(이를 맞춘 채)", g2d < 1e-3,
                      f"겹친 부피 가장 큼 {g2d:.4f} mm³ / 앞 바퀴를 먼저 끼우면 바깥 테와 {g2f:.0f} mm³ 겹쳐서, 앞 바퀴는 다음 단계에 끼워요"))
    # 14 조립: 앞 바퀴를 앞에서 끼울 때 살이 피니언 톱니 사이로 들어감
    ins = 0.0
    pm = _pin_at(S_INS)
    for i in range(41):
        dz = 20.0 * i / 40
        ins = max(ins, sum(_vol(pm, m.translate((0, 0, dz))) for m in _near(END_A)))
    rows.append(K.row("조립 6단계: 피니언을 뒤 길 시작에 두고 앞 바퀴를 앞에서 밀어 끼울 때 살이 톱니 사이로 걸림 없이 들어감", ins < 1e-3,
                      f"앞 바퀴를 20 mm 앞에서 제자리까지 41곳, 겹친 부피 가장 큼 {ins:.4f} mm³"))
    rows.append(K.row("바퀴가 뒤판 안·바닥판 위", WC[1] - R_RIM[1] > K.BASE_TOP and WC[1] + R_RIM[1] < K.BOARD_Y[1],
                      f"바퀴 위아래 {WC[1] - R_RIM[1]:.1f}~{WC[1] + R_RIM[1]:.1f} mm, 지름 {2 * R_RIM[1]:g}"))
    # 15 STL 물샐틈없음
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{_PN.get(k.replace('054-', '').replace('.stl', ''), k)} {'예' if v else '아니오'}" for k, v in wt.items())))
    return rows


# ═════════════════ 그림 ═════════════════
LC_S = "#b45309"


def plan(m):
    return K.D.man_plan(m)


def side_sec(m):
    """왼쪽에서 본 자름면(바퀴 꼬치 세로줄에서 자름): 평면 좌표 = (앞뒤, 위아래)"""
    return K.D.man_slice(m.rotate((0, 90, 0)), 0.0)


def side_proj(m):
    return K.D.man_plan(m.rotate((0, 90, 0)))


def handle_front(s):
    hx = handle_x(g2_angle(s))
    return box(hx - K.SKEWER_D / 2, CR_Y[1] - HANDLE_LEN, hx + K.SKEWER_D / 2, CR_Y[1])


@lru_cache(None)
def _front_shapes(s):
    ps = psi(s)
    _, zc, _ = pose(s)
    return dict(front=plan(wheel_asm(ps, "front")), back=plan(wheel_asm(ps, "back")), pin=plan(on_pinion(pinion_local(), s)),
                g1=plan(on_pinion(g1_local(), s)), g2=plan(on_crank(g2_local(), g2_angle(s))), car=plan(carriage_asm(zc)), handle=handle_front(s),
                ring=circ(K.RING_OD / 2, 48, *WC).difference(circ(K.RING_D / 2, 32, *WC)))


FRONT_COLS = ("F", "T")


def _front_scene(f, s, title, ccw):
    sh = _front_shapes(s)
    f.board(cols=FRONT_COLS, rows=(1, 15))
    f.printed(sh["front"], 0.9)
    f.printed(sh["car"], 0.55)
    f.printed(sh["g2"], 0.8)
    f.printed(sh["g1"], 0.8, "hp2", 1.0)
    f.printed(sh["pin"], 1.0, "hp2", 1.4)
    f.path(sh["handle"], "#d9b47a", "#6b4f2a", 0.9)
    f.path(sh["ring"], "#dbe3ec", "#64748b", 0.9)
    for p in [WC] + RAIL_P:
        f.skewer_end(p[0], p[1], dy=-11 if p[1] > 50 else 7.5)
    if ccw:
        f.arc_arrow(WC[0], WC[1], R_RIM[1] + 5, 60, 120)
    else:
        f.arc_arrow(WC[0], WC[1], R_RIM[1] + 5, 120, 60)
    X, _ = f.xy(20, 0)
    f.text(X, f.xy(0, 168)[1] - 22, title, "t", px=True)


def _side_scene(f, s, ox, oy, sc, title):
    """왼쪽에서 본 모습: 가로 = 앞(오른쪽 +), 세로 = 위. 바퀴·피니언·미끄럼대는 자름면, 굴대 기어는 그림자, 손잡이 기어는 뒤에 보이는 테두리(점선)"""
    f.at(ox, oy, sc)
    ps = psi(s)
    _, zc, _ = pose(s)
    a2 = g2_angle(s)
    f.path(box(-K.BOARD_T, 10, 0, 152), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T - 4, 0, 66, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(side_proj(on_crank(g2_local(), a2)), "none", LC_S, 0.9, dash="3 2")
    hz = CRANK_Z + R_K * math.sin(math.radians(a2))
    f.path(box(hz - K.SKEWER_D / 2, CR_Y[1] - HANDLE_LEN, hz + K.SKEWER_D / 2, CR_Y[1]), "none", "#6b4f2a", 0.8, dash="3 2")
    f.path(box(SK_Z["RAIL"][0], RAIL_P[0][1] - K.SKEWER_D / 2, SK_Z["RAIL"][1], RAIL_P[0][1] + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.8)
    f.path(box(SK_Z["K9"][0], WC[1] - K.SKEWER_D / 2, SK_Z["K9"][1], WC[1] + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.8)
    f.printed(side_sec(wheel_asm(ps, "back")), 0.55)
    f.printed(side_sec(wheel_asm(ps, "front")), 0.9)
    f.path(box(FRING[0], WC[1] - K.RING_OD / 2, FRING[1], WC[1] + K.RING_OD / 2), "#dbe3ec", "#64748b", 0.8)
    f.printed(side_sec(carriage_asm(zc)), 0.55)
    f.printed(side_proj(on_pinion(g1_local(), s)), 0.7, "hp2", 1.0)
    f.printed(side_sec(on_pinion(pinion_local(), s)), 1.0, "hp2", 1.4)
    f.text(ox + sc * 30, oy - sc * 156, title, "t", px=True)


def _unwrap_u(a):
    return RM * math.radians(a)


@lru_cache(None)
def stave_sections():
    """살마다 [(펼친 자리 mm, 자름면)] — 살 가운데 반지름에서 자른 모습(가로 = 바퀴 둘레, 세로 = 앞뒤)"""
    out = []
    for c, m in stave_pieces():
        alist = [c] if abs(c - (END_A + 10)) > 1e-6 and abs(c - (END_B - 10)) > 1e-6 else [c - 10, c, c + 10]
        for a in alist:
            mm = m.rotate((0, 0, -a)).rotate((90, 0, 0))
            g = affinity.scale(K.D.man_slice(mm, -RM), 1, -1, origin=(0, 0)).intersection(box(-P / 2, 0, P / 2, 60))
            out.append((_unwrap_u(a), g))
    return out


U_VIEW = (-16.0, 36.0)      # 펼친 그림에서 보일 범위(첫 끝 살에서 잰 둘레 거리 mm)


def _unwrap_scene(f, ox, oy, sc):
    """첫 끝 살 둘레(피니언이 앞면에서 뒷면으로 넘어가는 곳)를 크게. 가로 = 바퀴 둘레, 세로 = 앞뒤"""
    f.at(ox, oy, sc)
    u0 = _unwrap_u(END_A)
    win = box(u0 + U_VIEW[0], 0, u0 + U_VIEW[1], 60)
    f.path(box(u0 + U_VIEW[0], Z_J, u0 + U_VIEW[1], Z_ST1), "#f3f4f6", "none", 0)
    pts = []
    for i in range(401):       # 앞 길 끝 부분 → 끝 반원 → 뒤 길 처음 부분(길 위 거리 = 펼친 둘레 거리)
        sv = L_LANE - U_VIEW[1] + (2 * U_VIEW[1] + L_SEMI) * i / 400
        a, zc, _ = pose(sv)
        pts.append((_unwrap_u(a), zc))
    f.polyline(pts, "#dc2626", 1.3, dash="5 3")
    marks = [(s_front(END_A + 40), "앞면을 물고 왼쪽으로"), (L_LANE + L_SEMI * 0.5, "끝 살 둘레를 반 바퀴"), (s_back(END_A + 15), "뒷면을 물고 오른쪽으로")]
    for sv, _t in marks:
        a, zc, th = pose(sv)
        f.path(affinity.translate(affinity.rotate(_gear2d(), th, origin=(0, 0)), _unwrap_u(a), zc), "#93c5fd", "#1d4ed8", 1.0, 0.8)
        f.path(circ(0.6, 12, _unwrap_u(a), zc), "#1d4ed8", "none", 0)
    for u, g in stave_sections():          # 살은 피니언 위에 그려 톱니 사이에 낀 모습이 보이게
        gg = affinity.translate(g, u, 0).intersection(win)
        if not gg.is_empty:
            f.printed(gg, 1.0)
    a, zc, _ = pose(marks[0][0])
    f.label(_unwrap_u(a), zc + RA, _unwrap_u(a) + 4, zc + RA + 3.5, marks[0][1], "start", "s")
    a, zc, _ = pose(marks[1][0])
    f.label(_unwrap_u(a) - RA, zc, _unwrap_u(a) - RA - 1, zc + 12, marks[1][1], "start", "s")
    a, zc, _ = pose(marks[2][0])
    f.label(_unwrap_u(a), zc - RA, _unwrap_u(a) + 6, zc - RA - 3, marks[2][1], "start", "s")
    f.label(u0, ZW, u0 + 2, Z_ST1 + 14, "첫 끝 살", "start", "s")


def draw():
    out = []
    # ───────── 조립 그림 ─────────
    f = K.Fig(960, 1290)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)과 옆에서 본 자름면", "h", "start", px=True)
    sc = 2.05
    oy = 70 + sc * 170
    f.at(140, oy, sc)
    _front_scene(f, S_FRONT, "피니언이 살의 앞면을 물 때: 바퀴가 반시계 방향", True)
    f.at(530, oy, sc)
    _front_scene(f, S_BACK, "살의 뒷면을 물 때: 바퀴가 시계 방향", False)
    base = oy + 26
    f.text(20, base, "주황 빗금 = 출력 부품. 앞 바퀴(살 32개·바깥 테·통) · 피니언(아래 6시, 진하게) · 굴대 기어와 손잡이 기어(가로로 누움, 오른쪽 기어는 아래로 통) · 미끄럼대(반투명).", "s", "start", px=True)
    f.text(20, base + 18, f"갈색 원 = 꼬치 끝(파란 글자 = 꽂는 구멍): 바퀴 축 K9 ({WHEEL_SK} mm), 미끄럼대 레일 J3·L3 ({RAIL_SK} mm 2개). 손잡이 기어는 {CRANK_HOLE} 꼬치({FLOOR_SK} mm), 세로 막대 = 손잡이 꼬치 {HANDLE_LEN} mm.", "s", "start", px=True)
    f.text(20, base + 36, "앞에서 보면 두 그림이 비슷해요. 다른 점은 피니언이 살 앞에 있는지 뒤에 있는지예요(아래 옆모습).", "s", "start", px=True)
    top = base + 66
    f.text(20, top, "옆모습: 바퀴 꼬치 세로줄을 자른 모습 (왼쪽 = 뒤판, 오른쪽 = 앞)", "h", "start", px=True)
    s2 = 2.0
    oy2 = top + 20 + s2 * 156
    _side_scene(f, S_FRONT, 70, oy2, s2, "앞면을 물 때(피니언이 살 앞)")
    _side_scene(f, S_BACK, 400, oy2, s2, "뒷면을 물 때(피니언이 살 뒤)")
    lx = 740
    lines = [f"바퀴: 살 띠(가운데, 두께 {2 * H_ST:g} mm)", "드럼(통) 홈 길: 앞 길과 뒤 길", "피니언 위 짧은 굴대가 홈에 들어가요",
             "피니언 굴대 아래: 굴대 기어 · 미끄럼대", "미끄럼대는 레일 꼬치 위를 앞뒤로", f"피니언 가운데: 앞 {ZF:g} mm / 뒤 {ZB:g} mm",
             "(뒤판 앞면에서 잰 거리)", "점선 = 옆 바닥판 꼬치의 손잡이 기어와", f"손잡이(늘 앞뒤 {CRANK_Z:g} mm 자리에서 돌아요)"]
    for i, t in enumerate(lines):
        f.text(lx, top + 70 + 22 * i, t, "s", "start", px=True)
    top3 = oy2 + 40
    f.text(20, top3, "바퀴 둘레를 펼친 그림(살 가운데 반지름에서 자른 모습, 첫 끝 살 근처)", "h", "start", px=True)
    s3 = 8.0
    oy3 = top3 + 24 + s3 * 50
    _unwrap_scene(f, 30 - s3 * (_unwrap_u(END_A) + U_VIEW[0]), oy3, s3)
    tx = 30 + s3 * (U_VIEW[1] - U_VIEW[0]) + 24
    notes = ["주황 = 살(자른 모습), 회색 띠 = 살 띠 두께", "파랑 = 피니언(세 자리), 빨간 점선 = 피니언 가운데 길",
             "위쪽이 앞, 아래쪽이 뒤예요.", "",
             "피니언은 살 앞면을 물고 왼쪽으로 굴러가다가", "끝 살 둘레를 반 바퀴 돌아 살 뒷면으로 넘어가요.",
             "뒷면에서는 오른쪽으로 굴러가요.", "",
             "피니언은 늘 같은 방향으로 돌아요.", "그런데 앞면과 뒷면에서 미는 쪽이 반대라서",
             "바퀴가 도는 방향이 바뀌어요.", "",
             f"한 주기: 피니언 {TURNS:.2f}바퀴, 바퀴는 {SWING:.0f}° 갔다가 돌아와요."]
    for i, t in enumerate(notes):
        f.text(tx, top3 + 60 + 21 * i, t, "s", "start", px=True)
    yb = oy3 - s3 * 12
    f.h = yb + 30
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(940, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}개와 꼬치 자르기 표", "h", "start", px=True)
    # ① 앞 바퀴
    s1 = 2.1
    cx1, cy1 = 150, 90 + s1 * R_RIM[1] + 10
    f.at(cx1, cy1, s1)
    f.printed(plan(wheel_front()))
    f.text(cx1, 62, "① 앞 바퀴 1개 (살 면이 바닥)", "t", px=True)
    f.dimension(-R_RIM[1], -R_RIM[1] - 6, R_RIM[1], -R_RIM[1] - 6, f"지름 {2 * R_RIM[1]:g}", (0, 14))
    f.label(0, R_D - 1, 30, R_RIM[1] + 8, "통(앞 길 홈)", "start", "s")
    f.label(-R_RIM[0] - 1, 10, -R_RIM[1] - 2, 30, "바깥 테", "end", "s")
    f.label(0, -RM, 26, -R_RIM[1] + 2, "빈 틈(살 4칸)", "start", "s")
    f.text(cx1, cy1 + s1 * R_RIM[1] + 44, f"두께 {Z_DF - Z_J:.1f}: 살 띠 {2 * H_ST:.1f} + 통. 맞춤 구멍 3개(바닥 쪽)", "s", px=True)
    # ② 뒤 통(옆 자름면)
    s2 = 2.6
    f.text(420, 62, "② 뒤 통 1개 (원판이 바닥)", "t", px=True)
    f.at(330, 90 + s2 * (Z_J + PEG_H) + 6, s2)
    rb = K.TURN_D / 2
    prof = Polygon([(rb, 0.0), (BK_R0, 0.0), (R_D, R_D - BK_R0), (R_D, Z_J), (R_D_IN, Z_J), (R_D_IN, R_D_IN - BK_R0 + BK_T),
                    (BK_R0, BK_T), (HUB_R, BK_T), (HUB_R, Z_J), (rb, Z_J)])
    for sg in (1, -1):
        g = affinity.scale(prof, sg, 1, origin=(0, 0))
        f.printed(g, 0.95)
        f.path(box(sg * R_GF if sg > 0 else -R_D - 0.01, ZB - GR_HW, sg * R_D + 0.01 if sg > 0 else -R_GF, ZB + GR_HW), "#ffffff", "#dc2626", 0.8)
        f.printed(box(sg * PEG_RR - PEG_D / 2, Z_J, sg * PEG_RR + PEG_D / 2, Z_J + PEG_H), 0.95)
    f.dimension(-R_D, -5, R_D, -5, f"지름 {2 * R_D:g}", (0, 14))
    f.label(R_D, ZB, R_D + 8, ZB + 4, "뒤 길 홈(빨강)", "start", "s")
    f.label(PEG_RR, Z_J + PEG_H, R_D + 8, Z_J + 8, "맞춤 핀 3개", "start", "s")
    f.label((R_D + BK_R0) / 2 + 2, (R_D - BK_R0) / 2 + 2, R_D + 8, 10, "45° 원뿔 판", "start", "s")
    f.text(420, 90 + s2 * (Z_J + PEG_H) + 50, f"높이 {Z_J:.1f} (+ 핀 {PEG_H:g}), 옆에서 자른 모습", "s", px=True)
    # ③ 피니언(옆모습 = 뽑는 자세)
    s3 = 3.0
    f.text(720, 62, "③ 피니언 + 굴대 1개 (한 몸)", "t", px=True)
    pp = pinion_print()
    side = K.D.man_plan(pp.rotate((90, 0, 0)))
    side = affinity.scale(side, 1, -1, origin=(0, 0))
    f.at(680, 90 + s3 * (R_BOT - R_ST_END) + 6, s3)
    f.printed(side, 0.95, "hp2", 1.2)
    f.label(0, R_BOT - (R_P0 + R_P1) / 2, 14, R_BOT - (R_P0 + R_P1) / 2 - 3, f"이 {ZP}개, 모듈 {M:.3f}", "start", "s")
    f.label(0, R_BOT - R_ST_END - 1, 12, R_BOT - R_ST_END + 4, f"짧은 굴대 지름 {2 * ST_R:g}", "start", "s")
    f.label(SH_R, R_BOT - (R_CH1 + R_STOP) / 2, 14, R_BOT - R_STOP - 5.5, f"둥근 굴대 지름 {2 * SH_R:g}", "start", "s")
    f.label(KEY_F, 12, 14, 12, f"두 면 깎음 {2 * KEY_F:g}", "start", "s")
    f.label(RA - 2.5, R_BOT - R_P1 - 2.5, 14, R_BOT - R_P1 - 5.0, "45° 깎은 아래 끝", "start", "s")
    f.text(720, 90 + s3 * (R_BOT - R_ST_END) + 26, f"높이 {R_BOT - R_ST_END:.1f}, 굴대 아래 끝을 바닥에 세워 뽑아요", "s", px=True)
    # ④ 미끄럼대(앞모습)
    s4 = 2.6
    yy4 = 560
    f.text(120, 400, "④ 미끄럼대 1개 (넓은 윗면이 바닥)", "t", px=True)
    f.at(110, yy4, s4)
    f.printed(affinity.translate(carriage_front2d(), 0, -CAR_Y0), 0.95)
    f.path(box(-BORE_R, 0, BORE_R, CAR_TOP - CAR_Y0), "none", LC_S, 0.9, dash="3 2")
    f.dimension(-CAR_HX, -5, CAR_HX, -5, f"{2 * CAR_HX:g}", (0, 14))
    f.label(RAIL_P[1][0], RAIL_P[1][1] - CAR_Y0, CAR_HX + 4, CAR_TOP - CAR_Y0 + 8, f"레일 구멍 지름 {K.TURN_D:g}(앞뒤로)", "start", "s")
    f.label(0, 3.0, CAR_HX + 4, 2.0, f"굴대 구멍 지름 {2 * BORE_R:g}(위아래)", "start", "s")
    f.text(120, yy4 + 50, f"앞에서 본 모습: 높이 {CAR_TOP - CAR_Y0:.1f}, 앞뒤 길이 {2 * CAR_HZ:g}", "s", px=True)
    f.text(120, yy4 + 68, f"레일 띠는 앞뒤 끝 {CAR_SEG:g} mm 씩만 있어요", "s", px=True)
    # ⑤ 굴대 기어
    s5 = 2.6
    f.text(370, 400, f"⑤ 굴대 기어 1개 (이 {GZ1}개, 납작하게)", "t", px=True)
    f.at(370, yy4 - 20, s5)
    f.printed(g1_plan())
    f.label(1.0, 1.0, gear_ra(GZ1) + 3, gear_ra(GZ1) * 0.55, "굴대 구멍(두 면 평평)", "start", "s")
    f.dimension(-gear_ra(GZ1), gear_ra(GZ1) + 6, gear_ra(GZ1), gear_ra(GZ1) + 6, f"지름 {2 * gear_ra(GZ1):.1f}", (0, 14))
    f.text(370, yy4 + 70, f"두께 {CR_T:g} + 가운데 볼록 {CR_BOSS:g}(볼록한 쪽이 아래)", "s", px=True)
    f.text(370, yy4 + 88, f"모듈 {GM:g}, 이끝을 조금 길게(축 사이가 달라져도 물려요)", "s", px=True)
    # ⑥ 손잡이 기어
    s6 = 2.3
    f.text(700, 400, f"⑥ 손잡이 기어 1개 (이 {GZ2}개, 기어 면이 바닥)", "t", px=True)
    f.at(700, yy4 - 20, s6)
    f.printed(g2_plan())
    f.dimension(0, gear_ra(GZ2) + 6, R_K, gear_ra(GZ2) + 6, f"{R_K:g}", (0, 14))
    f.label(R_K, 0, gear_ra(GZ2) + 4, -gear_ra(GZ2) + 8, f"손잡이 꼬치 구멍 지름 {K.FIT_D:g}", "start", "s")
    f.text(700, yy4 + 70, f"기어 판 {CR_T:g} + 가운데에서 아래로 통 {CR_Y[0] - TUBE_Y0:g}(지름 {2 * TUBE_R:.1f})", "s", px=True)
    f.text(700, yy4 + 88, f"통 구멍은 아래에서 {BORE_TOP - TUBE_Y0:.1f} 깊이(위는 막힘)", "s", px=True)
    # 표
    x0, y0 = 30, yy4 + 130
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 38 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 손잡이 기어의 작은 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    x1 = 520
    f.text(x1, y0 + 28, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(바퀴 꼬치 앞)", "t", "start", px=True)
    f.text(x1, y0 + 50, f"두꺼운 것(4 mm) {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x1, y0 + 72, f"모두 256 mm 출력판 안에 들어가요(가장 큰 앞 바퀴 지름 {2 * R_RIM[1]:g} mm).", "s", "start", px=True)
    f.h = y0 + 28 + 38 * len(SKEWERS) + 20
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    sh = _front_shapes(S_INS)
    sk_all = ["K9"] + list(RAILS)
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    k9_stack = [("뒤판", K.BOARD_T, "board"), (f"뒤 통 {Z_J:.1f}", Z_J, "new")]
    full = [("뒤판", K.BOARD_T, "board"), ("뒤 통", Z_J, "old"), (f"앞 바퀴 {Z_DF - Z_J:.1f}", Z_DF - Z_J, "new"), ("", FRING[0] - Z_DF, "gap"), ("고리2", RING_T, "ring")]
    mid = [sh["back"], sh["car"], sh["g1"], sh["pin"]]
    steps = [
        dict(cap=f"K9 구멍에 꼬치 {WHEEL_SK} mm 를 꽂고, 뒤 통을 원판이 뒤로 가게 끼워요. 반원 홈 입구 둘이 아래쪽에 오게 돌려요.",
             new=[sh["back"]], sk=["K9"], stack=k9_stack, stack_title=st_title),
        dict(cap=f"J3, L3 구멍에 꼬치 {RAIL_SK} mm 두 개를 꽂아요. 미끄럼대가 미끄러질 레일이에요.",
             old=[sh["back"]], sk=list(RAILS), sk_old=["K9"], stack_title=st_title,
             stack=[("뒤판", K.BOARD_T, "board"), (f"앞으로 {RAIL_SK - K.BOARD_T:g}", RAIL_SK - K.BOARD_T, "gap")]),
        dict(cap="굴대 기어를 피니언 굴대 아래 끝부터 끼워 올리고, 굴대를 미끄럼대 구멍에 꽂아요. 미끄럼대를 레일에 끼워 뒤로 밀어요.",
             new=[sh["car"], sh["g1"], sh["pin"]], old=[sh["back"]], sk_old=sk_all),
        dict(cap="짧은 굴대가 반원 홈 입구로 들어가요. 뒤 통을 돌려 가며 밀어 뒤 길 홈까지 보내요. 피니언이 빈 틈 바로 오른쪽에 와요.",
             old=mid, sk_old=sk_all, spin=[(WC[0], WC[1], R_D + 4, 250, 290)]),
        dict(cap=f"꼬치 {FLOOR_SK} mm 를 손잡이 기어 통에 넣고, 바닥판의 {CRANK_HOLE} 구멍에 꽂아 내려요. 이를 굴대 기어 이 사이에 맞춰요.",
             new=[sh["g2"]], old=mid, sk_old=sk_all),
        dict(cap="앞 바퀴를 살 면이 뒤로 가게 끼워 맞춤 핀에 맞춰요. 살이 피니언 톱니 사이로 들어가요. 앞에서 얇은 고리 1개.",
             new=[sh["front"], sh["ring"]], old=mid[1:] + [sh["g2"]], sk_old=sk_all, stack=full, stack_title=st_title),
        dict(cap=f"손잡이 기어의 작은 구멍에 꼬치 {HANDLE_LEN} mm 를 위에서 꽂아 아래로 늘어뜨려요. 손잡이예요.",
             new=[sh["handle"]], old=[sh["front"], sh["ring"]] + mid[1:] + [sh["g2"]], sk_old=sk_all),
        dict(cap="손잡이를 한 방향으로 돌려요. 바퀴가 한쪽으로 돌다가 방향을 바꿔 반대로 돌아요.",
             old=[sh["front"], sh["ring"]] + mid[1:] + [sh["g2"], sh["handle"]], sk_old=sk_all,
             spin=[(WC[0], WC[1], R_RIM[1] + 5, 60, 120), (WC[0], WC[1], R_RIM[1] + 5, 120, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=FRONT_COLS, rows=(1, 15), turn=0, per_row=3, pw=295,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표(x·y 뒤판, z 는 뒤판 앞면에서 앞). 조립할 때 자리: 피니언이 뒤 길 시작(첫 끝 살 바로 뒤)"""
    ps = psi(S_INS)
    _, zc, _ = pose(S_INS)
    return dict(
        turn=0,
        view=dict(az=-32, el=16, zoom=1.15),
        steps=[
            dict(text="무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. "
                      f"꼬치를 표대로 잘라요: {WHEEL_SK} mm 1개, {RAIL_SK} mm 2개, {FLOOR_SK} mm 1개, {HANDLE_LEN} mm 1개예요.", add=[]),
            dict(text=f"{WHEEL_SK} mm 꼬치를 뒤에서 K9 구멍에 꽂아요. 뒤끝이 2 mm 쯤 나오게 해요. 바퀴의 축이 돼요.",
                 add=[dict(kind="skewer", len=WHEEL_SK, at="K9", solid=_sk(WC[0], WC[1], *SK_Z["K9"]))]),
            dict(text="뒤 통을 넓은 원판이 뒤로 가게 K9 꼬치에 끼워 뒤판에 닿게 해요. "
                      "홈이 앞면까지 이어진 반원 홈 입구 둘이 아래쪽에 오게 돌려 놓아요.",
                 add=[dict(kind="print", file="054-wheel-back.stl", solid=wheel_asm(ps, "back"))]),
            dict(text=f"{RAIL_SK} mm 꼬치 2개를 J3, L3 구멍에 꽂아요. 뒤끝이 뒤판 뒷면과 같아지게 밀어요. 미끄럼대가 미끄러질 레일이에요.",
                 add=[dict(kind="skewer", len=RAIL_SK, at=n, solid=_sk(p[0], p[1], *SK_Z["RAIL"])) for n, p in zip(RAILS, RAIL_P)]),
            dict(text="굴대 기어를 볼록한 쪽이 아래로 가게 피니언 굴대 아래 끝부터 끼워, 둥근 굴대가 시작되는 곳까지 밀어 올려요. "
                      "굴대 아래 끝을 미끄럼대 가운데 구멍에 위에서 꽂아, 셋을 한 덩어리로 만들어요.",
                 add=[dict(kind="print", file="054-pinion.stl", solid=on_pinion(pinion_local(), S_INS)),
                      dict(kind="print", file="054-gear-shaft.stl", solid=on_pinion(g1_local(), S_INS)),
                      dict(kind="print", file="054-carriage.stl", solid=carriage_asm(zc))]),
            dict(text="미끄럼대 두 구멍을 레일 앞끝에 끼워 뒤로 밀어요. 피니언 위 짧은 굴대가 반원 홈 입구로 들어가면, "
                      "뒤 통을 천천히 돌려 가며 밀어 뒤 길 홈까지 보내요(그림 자리).", add=[]),
            dict(text=f"{FLOOR_SK} mm 꼬치를 손잡이 기어의 통에 아래에서 끝까지 넣어요. 기어를 잡은 채 꼬치 아래 끝을 바닥판의 {CRANK_HOLE} 구멍에 꽂아 내려요. "
                      "통이 바닥판에 닿을 때 손잡이 기어의 이가 굴대 기어의 이 사이에 들어가게 살짝 돌려 맞춰요.",
                 add=[dict(kind="skewer", len=FLOOR_SK, at=CRANK_HOLE, solid=floor_skewer()),
                      dict(kind="print", file="054-gear-crank.stl", solid=on_crank(g2_local(), g2_angle(S_INS)))]),
            dict(text="앞 바퀴를 살 면이 뒤로 가게 K9 꼬치에 끼우고, 맞춤 구멍 셋을 뒤 통의 핀 셋에 맞춰 밀어요. 살이 피니언 톱니 사이로 들어가요. "
                      "앞에서 얇은 고리(2 mm) 1개를 끼워요.",
                 add=[dict(kind="print", file="054-wheel-front.stl", solid=wheel_asm(ps, "front")),
                      dict(kind="ring", t=2, solid=_ring_at(WC[0], WC[1], FRING[0], RING_T))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 손잡이 기어의 작은 구멍에 위에서 꽂아 위끝을 기어 윗면과 같게 해요(꼬치는 기어 아래로 내려와 손잡이가 돼요). "
                      "손잡이를 잡고 한 방향으로만 돌리면 바퀴가 거의 한 바퀴 돌다가 방향을 바꾸고, 그때 피니언이 살 뒤에서 앞으로(또는 앞에서 뒤로) 옮겨 가요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, solid=on_crank(handle_local(), g2_angle(S_INS)))]),
        ])
