# 071 안쪽 테 잠금 간헐 회전 (구멍판·출력만으로) — 구동 바퀴의 테 안쪽 면이 스터드 둘을 안에서 잠그고, 탭핏이 한 바퀴에 스터드 하나(36°)씩 밀어요.
# 따라 만든 3D 모델: src/mm507/models/m071.ts, 키트 src/mm507/kit/k071.ts(K71), 설계표 docs/mm507-sheets/071.md
#
# 3D 모델: 왼쪽 스터드 원판(스터드 10개, 링 반지름 0.9) 오른쪽에 구동 바퀴가 있어요. 구동 바퀴는 앞판 + 앞판 둘레에서 뒤로 뻗은 테
#   (틈 둘: 아래 틈 22°~62°, 위 틈 -83°~-57°, 사이의 가드 조각 + 큰 테) + 허브에서 뻗은 탭핏(방향 0°).
#   쉬는 동안 스터드 셋이 테 안에 있어요: 가운데 하나는 중심선 위, 위·아래 둘(±36°)은 테 안쪽 면에 안에서 닿아 원판을 양쪽에서 잠가요.
#   탭핏이 가운데 스터드를 쳐서 아래로 밀면 아래 스터드는 아래 틈으로 테 밖으로 나가고, 위쪽 새 스터드가 위 틈으로 들어와요. 한 바퀴에 36°.
#   탭핏 길이 = (±36° 스터드까지 거리) - 스터드 반지름 이라서 밀린 스터드가 정확히 -36° 자리에 놓여요.
#
# 여기서도 같은 부품 구성·같은 칸 수(스터드 10개, 틈 둘)예요. 달라진 점은 simplify 에 적었어요.
#   두 축 사이 70 mm(H8 과 O8, 구멍 7칸) · 스터드 링 반지름 46.3 · 스터드 지름 6 · 테 안쪽 반지름 = (±36° 스터드까지 거리 42.4) + 스터드 반지름 + 0.5 (출력 틈).
#   탭핏 끝은 1.2 mm 짧게 하고, 큰 테의 위쪽 끝 안쪽 모서리는 비탈로 깎아 탭핏을 떠난 새 스터드를 비탈이 마저 안으로 밀어 앉혀요.
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 원판 1~5 · 스터드 5~17 / 구동 바퀴 보스 1~7 · 테·탭핏 7~19 · 앞판 19~29(손잡이 구멍 20~29) · 고리 29.5~31.5.
#   원판 고리 5.5~7.5. 스터드(5~17)와 테·탭핏(7~19)이 7~17 구간(10 mm)에서 만나요. 손잡이 꼬치는 앞판 속 구멍 바닥(20)에서 앞으로 35.
import io
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K
import stroke_font as SF

NO = 71
NAME = "안쪽 테 잠금 간헐 회전"
MODEL = "m071"
DEG = math.pi / 180
BOARD_T = K.BOARD_T

# ═════════════════ 3D 모델 값(×50 mm) ═════════════════
MODEL_C = K.model_xy(-0.62, 1.75)                  # 스터드 원판 (-31, 87.5)
MODEL_B = K.model_xy(0.74, 1.75)                   # 구동 바퀴 (37, 87.5)
MODEL_DIST = 1.36 * K.UNIT                         # 68
MODEL_RING = 0.9 * K.UNIT                          # 45
MODEL_STUD_R = 0.06 * K.UNIT                       # 3
MODEL_RIM_IN = 0.8841 * K.UNIT                     # 44.2
MODEL_RIM_OUT = 1.0041 * K.UNIT                    # 50.2
MODEL_NOTCH_LOW = (22.0, 62.0)                     # 아래 틈(구동 바퀴 로컬 각, 탭핏 = 0°)
MODEL_NOTCH_UP = (-83.0, -57.0)                    # 위 틈
MODEL_PUSH = (164.0, 217.5)                        # 모델에서 원판이 도는 구동각(도)

# ═════════════════ 치수 ═════════════════
HOLE_C, HOLE_B = "H8", "O8"                        # 스터드 원판, 구동 바퀴
C_XY, B_XY = K.hole(HOLE_C), K.hole(HOLE_B)        # (-30, 90), (40, 90)
DIST = B_XY[0] - C_XY[0]                           # 70 (구멍 7칸)
N_ST = 10
STEP = 360.0 / N_ST                                # 36°
RING = 46.3                                        # 스터드 링 반지름(모델 45 × 70/68)
SR = 3.0                                           # 스터드 반지름(지름 6)
D36 = math.sqrt(DIST ** 2 + RING ** 2 - 2 * DIST * RING * math.cos(STEP * DEG))   # ±36° 스터드 중심 ~ 구동 바퀴 중심 42.4
CLR = 0.5                                          # 테 안쪽 면과 ±36° 스터드 사이 출력 틈(반지름 방향)
RIM_IN = D36 + SR + CLR                            # 테 안쪽 반지름
RIM_T = 6.0                                        # 테 두께
R_D = RIM_IN + RIM_T                               # 테 바깥 반지름 = 앞판 반지름
NOTCH_LOW, NOTCH_UP = MODEL_NOTCH_LOW, MODEL_NOTCH_UP
RAMP_EX, RAMP_L = 2.0, 10.0                        # 큰 테 위쪽 끝 안쪽 비탈: 끝에서 깎은 깊이, 테 안쪽 면 따라 길이
TIP_M = 1.2                                        # 탭핏 끝이 (D36 - 스터드 반지름) 보다 들어간 양: 쉬는 스터드 곁을 안 긁게
TAP_R = D36 - SR - TIP_M                           # 탭핏 끝 반지름
TIP_H, BASE_H, BASE_R = 2.0, 6.0, 6.0              # 탭핏 끝 반폭, 뿌리 반폭, 뿌리 반지름
PLAY = (K.TURN_D - K.SKEWER_D) / 2                 # 꼬치와 도는 구멍 사이 한쪽 여유(0.2)
SHIFT = 0.3                                        # 축이 놀아도 되는 거리(검사)

# 스터드 원판
R_A = 57.0
T_A = 4.0
ENG = 0.6                                          # 칸 번호 새김 깊이
STUD_H = 12.0
WIN_A = (15.0, 38.0)                               # 원판 창 안·바깥 반지름
SPOKE_A, N_SPOKE_A = 9.0, 5
NUM_H, NUM_R = 3.4, 53.8                           # 칸 번호 글자 높이, 가운데 반지름
UL_GAP, UL_W = 0.9, 0.6                            # 6 과 9 밑줄: 글자 밑선에서 띄운 거리, 굵기
# 구동 바퀴
HUB_R, COL_R = 10.0, 8.0                           # 허브(테 뿌리) 반지름, 뒤판 쪽 보스 반지름
WIN_C = (16.0, RIM_IN - 3.0)                       # 앞판 창 안·바깥 반지름
SPOKE_C, N_SPOKE_C = 12.0, 6
HANDLE_R, PAD_H = 30.0, 6.5                        # 손잡이 꼬치 구멍 위치(축에서 30 mm), 구멍 둘레 받침 반지름
HANDLE_LOC = 180.0                                 # 손잡이 구멍이 탭핏 반대쪽 살 위에

# 층(z)
Z_A0, Z_A1 = 1.0, 1.0 + T_A                        # 원판 1~5
Z_ST = Z_A1 + STUD_H                               # 스터드 끝 17
Z_COL0 = 1.0                                       # 구동 바퀴 보스 뒷면
Z_R0 = 7.0                                         # 테·탭핏 뒷면
Z_P0 = Z_R0 + 12.0                                 # 앞판 뒷면 19
Z_P1 = Z_P0 + 10.0                                 # 앞판 앞면 29
RING_T = 2.0
Z_RING_A = (Z_A1 + 0.5, Z_A1 + 0.5 + RING_T)       # 5.5~7.5
Z_RING_B = (Z_P1 + 0.5, Z_P1 + 0.5 + RING_T)       # 29.5~31.5
SK_BACK = 2.0
SK_C_LEN, SK_B_LEN, HANDLE_LEN = 20, 45, 35
SK_C_Z = (-BOARD_T - SK_BACK, SK_C_LEN - BOARD_T - SK_BACK)     # (-8, 12)
SK_B_Z = (-BOARD_T - SK_BACK, SK_B_LEN - BOARD_T - SK_BACK)     # (-8, 37)
HOLE_FLOOR = 1.0                                   # 손잡이 구멍 바닥(막힌 쪽) 두께
HANDLE_Z0 = Z_P0 + HOLE_FLOOR                      # 손잡이 꼬치 뒤끝 = 구멍 바닥 20
HANDLE_GRIP = Z_P1 - HANDLE_Z0                     # 꼬치가 구멍에 물리는 깊이 9
CHI_ASM = 90.0                                     # 그림·조립 단계에서 쓰는 구동 각(탭핏이 위를 봄, 원판은 쉬는 자세)
QS = 96                                            # 원 둘레 쪽 수(사분원)


# ═════════════════ 움직임(구동 바퀴 좌표에서 푼다) ═════════════════
# chi = 구동 바퀴 탭핏 방향각(도, 반시계, 180° 일 때 탭핏이 원판을 향함). a = 원판이 시계로 돈 각(도).
# 구동 바퀴에서 본 스터드 k 의 자리: 원판 가운데(-DIST + dx, dy) + RING·(cos(36k - a), sin(36k - a)) 를 -chi 만큼 돌린 것.
@lru_cache(None)
def tappet_poly():
    beta = math.asin(TIP_H / TAP_R)
    pts = [(BASE_R, -BASE_H)]
    for k in range(7):
        b = -beta + 2 * beta * k / 6
        pts.append((TAP_R * math.cos(b), TAP_R * math.sin(b)))
    pts.append((BASE_R, BASE_H))
    return Polygon(pts)


def _wedge(a0, a1):
    n = 24
    return Polygon([(0, 0)] + [(3 * R_D * math.cos((a0 + (a1 - a0) * i / n) * DEG), 3 * R_D * math.sin((a0 + (a1 - a0) * i / n) * DEG)) for i in range(n + 1)])


@lru_cache(None)
def rim_poly():
    """테: 고리에서 틈 둘을 뺀 가드 조각 + 큰 테. 큰 테 위쪽 끝(277°) 안쪽 모서리는 비탈로 깎았어요"""
    ring = Point(0, 0).buffer(R_D, QS).difference(Point(0, 0).buffer(RIM_IN, QS))
    rim = ring.difference(_wedge(*NOTCH_LOW)).difference(_wedge(*NOTCH_UP))
    a = (360.0 + NOTCH_UP[0]) * DEG
    d = RAMP_L / RIM_IN
    P = lambda r, ang: (r * math.cos(ang), r * math.sin(ang))
    n = 10
    pts = [P(RIM_IN - 0.5, a)] + [P(RIM_IN + RAMP_EX * (1 - i / n), a - d * i / n) for i in range(n + 1)] + [P(RIM_IN - 0.5, a - d)]
    return rim.difference(Polygon(pts))


@lru_cache(None)
def hub_poly():
    return Point(0, 0).buffer(HUB_R, QS)


@lru_cache(None)
def obstacle_poly():
    return unary_union([tappet_poly(), rim_poly(), hub_poly()])


@lru_cache(None)
def _tap_hub():
    return unary_union([tappet_poly(), hub_poly()])


def studs_c(chi, a, dx=0.0, dy=0.0):
    c, s = math.cos(-chi * DEG), math.sin(-chi * DEG)
    out = []
    for k in range(N_ST):
        ang = (STEP * k - a) * DEG
        x, y = -DIST + dx + RING * math.cos(ang), dy + RING * math.sin(ang)
        out.append((x * c - y * s, x * s + y * c))
    return out


def _clr(poly, chi, a, dx=0.0, dy=0.0):
    """스터드 원들과 poly 사이 가장 가까운 틈(mm, 겹치면 음수). 구동 바퀴에서 먼 스터드는 셈에서 뺀다"""
    best = 1e9
    for p in studs_c(chi, a, dx, dy):
        if math.hypot(*p) > R_D + SR + 8.0:
            continue
        pt = Point(p)
        d = -poly.boundary.distance(pt) if poly.contains(pt) else poly.distance(pt)
        best = min(best, d)
    return best - SR


def clr_obs(chi, a, dx=0.0, dy=0.0):
    return _clr(obstacle_poly(), chi, a, dx, dy)


def clr_tap(chi, a, dx=0.0, dy=0.0):
    return _clr(_tap_hub(), chi, a, dx, dy)


def clr_rim(chi, a, dx=0.0, dy=0.0):
    return _clr(rim_poly(), chi, a, dx, dy)


def track(chi0, chi1, step=0.5, a0=0.0, dx=0.0, dy=0.0, obs=None):
    """chi0 → chi1 로 구동 바퀴를 돌리며, 탭핏·테(비탈)가 스터드를 밀어 낸 원판 각(닿은 만큼만 앞으로). [(chi, a)]"""
    poly = obs or obstacle_poly()
    a, out = a0, []
    for i in range(int(round((chi1 - chi0) / step)) + 1):
        chi = chi0 + i * step
        if _clr(poly, chi, a, dx, dy) < -1e-4:
            lo = hi = a
            while _clr(poly, chi, hi, dx, dy) < 0 and hi < a + 40:
                lo, hi = hi, hi + 0.02
            for _ in range(36):
                m = (lo + hi) / 2
                if _clr(poly, chi, m, dx, dy) < 0:
                    lo = m
                else:
                    hi = m
            a = hi
        out.append((chi, a))
    return out


TSTEP = 0.25


@lru_cache(None)
def table():
    """한 바퀴(0.25° 간격) 원판 각: 쉬는 자리 0 에서 시작"""
    return tuple(track(0.0, 360.0, TSTEP, 0.0))


def a_of(chi):
    """첫 바퀴의 원판 각(도, 0 ~ 36). 그림·조립 단계의 자세용"""
    t = table()
    i = max(0, min(len(t) - 1, int(round((chi % 360.0) / TSTEP))))
    return t[i][1]


def rest_interval(dx=0.0, dy=0.0, chi=0.0):
    """쉬는 동안(테가 잠글 때) 원판이 테·탭핏에 안 닿고 돌 수 있는 각 범위(도, 이상 자리 0 기준). 없으면 None"""
    def ok(a):
        return clr_obs(chi, a, dx, dy) >= 0
    grid = [i * 0.02 - 4.0 for i in range(401)]
    feas = [a for a in grid if ok(a)]
    if not feas:
        return None
    lo, hi = min(feas), max(feas)
    for edge, sg in ((lo, -1), (hi, 1)):
        a, b = edge, edge + sg * 0.02
        for _ in range(24):
            m = (a + b) / 2
            if ok(m):
                a = m
            else:
                b = m
        if sg < 0:
            lo = a
        else:
            hi = a
    return lo, hi


# ═════════════════ 평면 모양 ═════════════════
def _rounded(g, r=1.0):
    return g.buffer(-r, join_style=1).buffer(r, join_style=1)


def disc_plan():
    """스터드 원판(앞에서 본 모양, 스터드 k 는 +x 에서 36k° 반시계): 원판 - 꼬치 구멍 - 창"""
    spokes = unary_union([LineString([(0, 0), (2 * R_A * math.cos(math.radians(90 + 360.0 * k / N_SPOKE_A)),
                                              2 * R_A * math.sin(math.radians(90 + 360.0 * k / N_SPOKE_A)))]).buffer(SPOKE_A / 2, cap_style=2) for k in range(N_SPOKE_A)])
    win = Point(0, 0).buffer(WIN_A[1], 128).difference(Point(0, 0).buffer(WIN_A[0], 96)).difference(spokes)
    return Point(0, 0).buffer(R_A, 256).difference(_rounded(win, 1.5)).difference(K.turn_hole())


def number_text(k):
    """칸 번호 k+1 새김 모양(스터드 k 바깥쪽 판 위, 글자 위쪽이 바깥)"""
    g = SF.text_shape(str(k + 1), NUM_H, 0.0, 0.0, anchor="middle")
    if k + 1 in (6, 9):                                   # 돌려 보면 6 과 9 가 같아 보여서 밑줄을 그어요
        w = g.bounds[2] - g.bounds[0]
        g = unary_union([g, box(-w / 2, -UL_GAP - UL_W, w / 2, -UL_GAP)])
    g = affinity.translate(g, 0.0, -NUM_H / 2)
    g = affinity.rotate(g, STEP * k - 90.0, origin=(0, 0))
    a = STEP * k * DEG
    return affinity.translate(g, NUM_R * math.cos(a), NUM_R * math.sin(a))


def numbers_plan():
    return unary_union([number_text(k) for k in range(N_ST)])


def stud_circles():
    return [Point(RING * math.cos(STEP * k * DEG), RING * math.sin(STEP * k * DEG)).buffer(SR, 64) for k in range(N_ST)]


def handle_local():
    return (HANDLE_R * math.cos(HANDLE_LOC * DEG), HANDLE_R * math.sin(HANDLE_LOC * DEG))


def drv_plate_plan(hole=True):
    """구동 바퀴 앞판(앞에서 본 모양, 탭핏 방향 = +x): 원판 - 창 - 꼬치 구멍(- 손잡이 구멍: hole=True)"""
    spokes = unary_union([LineString([(0, 0), (2 * R_D * math.cos(math.radians(360.0 * k / N_SPOKE_C)), 2 * R_D * math.sin(math.radians(360.0 * k / N_SPOKE_C)))]).buffer(SPOKE_C / 2, cap_style=2)
                          for k in range(N_SPOKE_C)])
    hp = handle_local()
    pad = Point(*hp).buffer(PAD_H, 48)
    win = Point(0, 0).buffer(WIN_C[1], 128).difference(Point(0, 0).buffer(WIN_C[0], 96)).difference(spokes).difference(pad)
    g = Point(0, 0).buffer(R_D, 256).difference(_rounded(win, 1.5)).difference(K.turn_hole())
    return g.difference(K.fit_hole(*hp)) if hole else g


def drv_rim_plan():
    """테 + 탭핏 + 허브 - 꼬치 구멍"""
    return unary_union([rim_poly(), tappet_poly(), hub_poly()]).difference(K.turn_hole())


def boss_plan():
    return Point(0, 0).buffer(COL_R, 64).difference(K.turn_hole())


# ═════════════════ 입체 ═════════════════
def disc_asm_local():
    """조립 자세(원판 가운데가 원점, 원판 뒷면 z = Z_A0)"""
    plate = disc_plan()
    m = K.layers([(plate, Z_A0, Z_A1 - ENG), (plate.difference(numbers_plan()), Z_A1 - ENG, Z_A1)])
    for c in stud_circles():
        m = m + K.prism(c, Z_A1 - 1.0, Z_ST)
    return m


def disc_solid():
    """뽑는 자세: 원판 뒷면이 바닥(z 0), 스터드가 위로 서요"""
    return disc_asm_local().translate((0.0, 0.0, -Z_A0))


def drv_asm_local():
    """조립 자세(구동 바퀴 가운데가 원점, 탭핏 +x): 보스 1~7, 테·탭핏 7~19, 앞판 19~29(손잡이 구멍은 20 부터)"""
    body = K.layers([(boss_plan(), Z_COL0, Z_R0 + 0.01), (drv_rim_plan(), Z_R0, Z_P0 + 0.01), (drv_plate_plan(False), Z_P0, Z_P1)])
    hx, hy = handle_local()
    # 손잡이 구멍은 바닥(Z_P0 ~ HANDLE_Z0)만 남기고 앞에서 판다. 바닥 윗면이 꼬치 뒤끝과 정확히 같은 높이라 겹침이 없어요
    return body - K.prism(K.fit_hole(hx, hy), HANDLE_Z0, Z_P1 + 1.0)


def drv_solid():
    """뽑는 자세: 앞판 앞면이 바닥, 테·탭핏·보스가 위로 서요(위아래를 뒤집은 것)"""
    return drv_asm_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_P1))


def disc_asm(a):
    """조립 좌표의 스터드 원판(시계로 a 도 돌림)"""
    return disc_asm_local().rotate((0.0, 0.0, -a)).translate((C_XY[0], C_XY[1], 0.0))


def drv_asm(chi):
    return drv_asm_local().rotate((0.0, 0.0, chi)).translate((B_XY[0], B_XY[1], 0.0))


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_pt(chi):
    lx, ly = handle_local()
    c, s = math.cos(chi * DEG), math.sin(chi * DEG)
    return (B_XY[0] + lx * c - ly * s, B_XY[1] + lx * s + ly * c)


def handle_solid(chi):
    hx, hy = handle_pt(chi)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z0 + HANDLE_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="071-disc.stl", label="스터드 원판(스터드 10개, 칸 번호 새김)", count=1, make=disc_solid,
         pose="원판 뒷면(번호 없는 쪽)이 아래, 스터드가 위로 서게 뽑아요. 서포트 없음"),
    dict(file="071-driver.stl", label="구동 바퀴(앞판 + 테 + 탭핏 + 보스, 한 몸)", count=1, make=drv_solid,
         pose="앞판 앞면(손잡이 꼬치를 꽂는 쪽)이 아래, 테·탭핏·보스가 위로 서게 뽑아요. 서포트 없음(손잡이 구멍 맨 안쪽 1 mm 바닥은 짧은 다리라 서포트 없이 이어져요)"),
]
SKEWERS = [
    dict(len=SK_C_LEN, count=1, use="스터드 원판 축(뒤로 2 mm, 앞에 얇은 고리)", at=[HOLE_C]),
    dict(len=SK_B_LEN, count=1, use="구동 바퀴 축(뒤로 2 mm, 앞에 얇은 고리)", at=[HOLE_B]),
    dict(len=HANDLE_LEN, count=1, use=f"손잡이(구동 바퀴 앞판의 손잡이 구멍에 끝까지 꽂아요. {HANDLE_GRIP:g} mm 가 물려요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

GUIDE = dict(
    principle="스터드 원판에는 짧은 기둥(스터드)이 10개 서 있어요. 구동 바퀴는 가장자리를 따라 얇은 벽(테)이 둥글게 서 있고, 테가 두 군데 끊겨 틈이 둘 있어요. 테 안쪽에는 밀개(탭핏)가 한 개 뻗어 있어요. "
              "대부분의 시간은 스터드 둘이 테의 안쪽 면에 안에서 기대어 원판이 꼼짝 못 해요(잠금). 탭핏이 가운데 스터드를 쳐서 밀면 아래 스터드는 아래쪽 틈으로 테 밖으로 나가고, 그 사이 위쪽 틈으로 새 스터드가 테 안에 들어와요. "
              "구동 바퀴가 한 바퀴 돌 때 원판은 스터드 한 칸(36°)만 돌고 다시 잠겨요. 그래서 구동 바퀴 10바퀴에 원판 1바퀴예요. "
              "(말 풀이: 간헐 = 쉬었다가 조금씩 도는 움직임, 스터드 = 판 위에 세운 짧은 기둥, 테 = 구동 바퀴 가장자리에 둥글게 선 얇은 벽, 탭핏 = 스터드를 한 칸 미는 가늘고 긴 밀개, 보스 = 바퀴 뒤쪽의 굵은 통.)",
    steps=[
        f"꼬치를 {SK_C_LEN} mm 1개, {SK_B_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {HOLE_C} 구멍에 {SK_C_LEN} mm 꼬치를, {HOLE_B} 구멍에 {SK_B_LEN} mm 꼬치를 꼭 끼워요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"스터드 원판을 스터드가 앞으로 오게 {HOLE_C} 꼬치에 끼워요. 뒤판 쪽으로 밀어 넣으면 가볍게 돌아야 해요.",
        f"{HOLE_C} 꼬치 앞에 얇은 고리 1개를 밀어 넣어요. 원판과 0.5 mm 띄워요.",
        f"구동 바퀴를 {HOLE_B} 꼬치에 끼워요. 탭핏이 위를 보게 하고, 스터드 셋이 테 안쪽에 들어가게 맞춰 밀어 넣어요.",
        f"{HOLE_B} 꼬치 앞에 얇은 고리 1개를 밀어 넣어요. 앞판과 0.5 mm 띄워요.",
        f"{HANDLE_LEN} mm 꼬치를 구동 바퀴 앞판의 손잡이 구멍(축에서 {HANDLE_R:g} mm)에 앞에서 끝까지 꽂아요. 구멍 바닥에 닿을 때까지 밀어 넣으면 단단히 서요. {HANDLE_GRIP:g} mm 는 구멍 속에 들어가고, 앞으로 {HANDLE_LEN - HANDLE_GRIP:g} mm 나와요.",
        "손잡이를 잡고 구동 바퀴를 반시계로 한 바퀴씩 돌려요. 한 바퀴에 원판이 한 칸(번호 하나)만 돌아요. 원판 번호 6 과 9 는 거꾸로 보면 같아 보여서 숫자 아래에 줄을 그었어요.",
    ],
    ask=["구동 바퀴를 한 바퀴 돌릴 때 원판은 몇 도 돌까요? 원판이 한 바퀴 돌려면 구동 바퀴를 몇 바퀴 돌려야 할까요? 원판의 칸 번호로 세어 봐요.",
         "탭핏이 스터드를 밀지 않는 동안 원판을 손가락으로 돌려 보아요. 얼마나 움직이고 왜 더 못 돌까요?",
         "테가 없으면 원판은 어떻게 될까요? 테의 틈이 하나뿐이면 무슨 일이 생길까요?"],
    simplify=[
        f"두 축 사이를 3D 모델의 {MODEL_DIST:g} mm 에서 {DIST:g} mm 로 늘려 구멍 7칸({HOLE_C} 과 {HOLE_B})에 맞췄어요. 원판 축은 모델 자리보다 1 mm 쯤, 구동 바퀴 축은 3 mm 쯤 옮긴 구멍이에요. "
        f"스터드 링 반지름도 {MODEL_RING:g} mm 에서 {RING:g} mm 로 같은 비율로 키웠어요. 스터드 10개·한 바퀴에 한 칸(36°)·테의 틈 둘(바퀴 위에서 아래 틈은 22°~62°, 위 틈은 -83°~-57° 자리)은 그대로예요.",
        f"스터드는 지름 {2 * SR:g} mm 출력 기둥이에요(모델과 같음). 판 위에 높이 {STUD_H:g} mm 로 세워 서포트 없이 뽑아요.",
        f"테 안쪽 반지름은 모델의 {MODEL_RIM_IN:.1f} mm 에서 {RIM_IN:.1f} mm 로 늘렸어요(옆 스터드와 {CLR} mm 띄움). 출력 오차와 꼬치 헐거움(한쪽 0.2 mm)에도 스터드가 테에 끼지 않게 한 틈이라, 잠긴 동안 원판이 1° 쯤 놀 수 있어요(모델은 0°). "
        f"탭핏은 모델보다 {TIP_M} mm 짧게 해서 쉬는 스터드 곁을 안 긁고 지나가요. 대신 탭핏이 놓은 스터드를 큰 테의 위쪽 끝 안쪽 비탈({RAMP_L:g} mm)이 마저 안으로 밀어 앉혀요(모델에는 없는 비탈).",
        f"테 두께는 모델의 6.0 mm 와 같은 {RIM_T:g} mm 예요(비탈 끝에서 {RIM_T - RAMP_EX:g} mm).",
        "구동 바퀴 앞판은 모델에서 반투명 판이에요. 여기서는 바퀴살 6개와 창으로 속을 비웠고(살 두께 12 mm), 테·탭핏은 앞판에 한 몸으로 붙어 있어요. 모델의 앞판은 틈 자리를 따냈지만 여기서는 틈 앞도 앞판이 덮어요(스터드가 앞판에 닿지 않아서 움직임은 같아요). 스터드 원판도 바퀴살 5개와 창을 냈어요.",
        f"모델의 이름표·회전 화살표는 없어요. 손으로 돌릴 손잡이 꼬치(구동 바퀴 앞판, 축에서 {HANDLE_R:g} mm)를 더했어요. 꼬치가 8 mm 이상 물리도록 앞판을 {Z_P1 - Z_P0:g} mm 로 두껍게 했어요. 구동 바퀴만 돌리고, 원판은 탭핏이 밀어서 돌아요.",
        "모델은 축에 바퀴가 끼어 돌아요. 여기서는 꼬치가 뒤판에 꼭 끼어 멈춰 있고 두 부품이 그 둘레를 돌아요(한쪽 0.2 mm 헐거움). 이 헐거움을 넣고도 겹치지 않게 틈을 정했어요.",
        "판화·모델과 같이, 틈이 쉬는 스터드 자리를 지나는 동안(구동 바퀴를 돌린 각이 약 80°~120° 와 280°~305° 쯤일 때)은 한쪽으로는 원판이 잠기지 않아요. 그때 원판을 손으로 돌려 보면 한쪽으로만, 반 칸(18°) 가까이 돌아요. 거기서 놓아도 괜찮아요. 다음에 탭핏이 밀면 원판이 제 자리를 찾아 앉아요.",
    ],
    note="원판은 뒷면을 바닥에 놓고 스터드가 위로 서게, 구동 바퀴는 앞판 앞면을 바닥에 놓고 테·탭핏이 위로 서게 뽑아요(서포트 없음). "
         "스터드·테·탭핏은 옆으로 힘을 받으니 벽 3겹 이상, 채움 20% 이상을 권해요. 스터드와 탭핏이 닿는 면을 사포로 매끈하게 하면 더 잘 돌아요. "
         "원판 앞면의 번호는 0.6 mm 깊이로 새겨졌어요. 둘 다 지름 112 mm 안팎이라서 256 mm 출력판에 넉넉히 들어가요.",
)


# ═════════════════ 그림 ═════════════════
def _rot(g, deg, c):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), *c)


def _disc_front(a):
    return _rot(disc_plan(), -a, C_XY)


def _studs_front(a):
    return [_rot(c, -a, C_XY) for c in stud_circles()]


def _nums_front(a):
    return _rot(numbers_plan(), -a, C_XY)


def _drv_plate_front(chi):
    return _rot(drv_plate_plan(), chi, B_XY)


def _drv_rim_front(chi):
    return _rot(drv_rim_plan(), chi, B_XY)


def _tap_front(chi):
    return _rot(tappet_poly(), chi, B_XY)


def _handle_c(chi):
    return Point(*handle_pt(chi)).buffer(K.SKEWER_D / 2, 32)


def _scene(f, chi, a, title):
    f.board(cols=("B", "U"), rows=(3, 14))
    f.printed(_disc_front(a), 0.8)
    f.path(_nums_front(a), "#7c2d12", "none", 0, 0.95)
    for c in _studs_front(a):
        f.path(c, "#fde7c8", "#9a3412", 1.3)
    f.printed(_drv_plate_front(chi), 0.3, "hp", 0.9)
    f.printed(_drv_rim_front(chi), 0.9, "hp", 1.1)
    f.path(_tap_front(chi), "none", "#7c2d12", 1.6)
    f.path(_handle_c(chi), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(C_XY[0], C_XY[1], HOLE_C, dy=-9.5)
    f.skewer_end(B_XY[0], B_XY[1], HOLE_B, dy=-9.5)
    f.arc_arrow(B_XY[0], B_XY[1], R_D + 5.0, 35, 85)
    f.arc_arrow(C_XY[0], C_XY[1], R_A + 4.0, 145, 95)
    f.text(C_XY[0], 22.0, "스터드 원판(시계)", "t")
    f.text(B_XY[0], 22.0, "구동 바퀴(반시계)", "t")
    X, _ = f.xy(0, 0)
    f.text(X, f.xy(0, 158)[1] - 24, title, "t", px=True)


def _side(f, ox, oy, sc, which):
    """옆모습(가로 = 앞으로 z, 세로 = 위로, 축 자리 = 0). 구동 바퀴는 탭핏 쪽이 위(+), 손잡이 쪽이 아래(-)"""
    f.at(ox, oy, sc)
    lo, hi = -R_A - 4, R_A + 4
    f.path(box(-BOARD_T, lo, 0, hi), "#e8d3b0", "#9a7b4f", 1.2)
    if which == "C":
        f.printed(box(Z_A0, -R_A, Z_A1, R_A), 0.9)
        for yy in (RING, -RING):
            f.printed(box(Z_A1, yy - SR, Z_ST, yy + SR), 1.0, "hp2", 1.0)
        f.printed(box(Z_RING_A[0], -K.RING_OD / 2, Z_RING_A[1], K.RING_OD / 2), 1.0, sw=0.9)
        f.path(box(SK_C_Z[0], -K.SKEWER_D / 2, SK_C_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    else:
        f.printed(box(Z_P0, -R_D, Z_P1, R_D), 0.9)
        f.printed(box(Z_COL0, -COL_R, Z_R0, COL_R), 0.9)
        f.printed(box(Z_R0, -R_D, Z_P0, -RIM_IN), 1.0, "hp2", 1.0)
        f.printed(box(Z_R0, RIM_IN, Z_P0, R_D), 1.0, "hp2", 1.0)
        f.printed(box(Z_R0, -HUB_R, Z_P0, HUB_R), 0.9)
        f.printed(box(Z_R0, BASE_R, Z_P0, TAP_R), 1.0, "hp2", 1.0)
        f.printed(box(Z_RING_B[0], -K.RING_OD / 2, Z_RING_B[1], K.RING_OD / 2), 1.0, sw=0.9)
        f.path(box(SK_B_Z[0], -K.SKEWER_D / 2, SK_B_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
        f.path(box(HANDLE_Z0, -HANDLE_R - K.SKEWER_D / 2, HANDLE_Z0 + HANDLE_LEN, -HANDLE_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)


def draw_assembly():
    sc = 2.2
    f = K.Fig(1040, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    oy = 100 + sc * 160
    chi1, chi2 = 185.0, 250.0
    f.at(20 + 108 * sc, oy, sc)
    _scene(f, chi1, a_of(chi1), f"탭핏이 스터드를 미는 중(구동 {chi1:g}°, 원판 {a_of(chi1):.0f}° 돌았어요)")
    f.at(510 + 108 * sc, oy, sc)
    _scene(f, chi2, a_of(chi2), f"다시 잠긴 모습(구동 {chi2:g}°, 원판이 한 칸 돌았어요)")
    base = oy - sc * 22 + 36
    f.text(20, base, "주황 빗금 = 출력 부품(구동 바퀴 앞판은 옅게 비쳐요), 동그란 점 = 스터드, 짙은 글자 = 원판에 새긴 칸 번호, 파란 글자 = 꼬치를 꽂는 구멍 이름.", "s", "start", px=True)
    f.text(20, base + 18, "테(구동 바퀴 가장자리 벽)의 안쪽 면이 스터드 둘을 안에서 받쳐 원판을 잠가요. 탭핏(검은 갈색 테두리 쐐기)이 가운데 스터드를 밀면 아래 스터드는 아래 틈으로 나가고 새 스터드가 위 틈으로 들어와요.", "s", "start", px=True)
    f.text(20, base + 36, f"두 축 사이 {DIST:g} mm = 구멍 7칸({HOLE_C} 과 {HOLE_B}). 구동 바퀴 한 바퀴에 원판은 {STEP:g}° = 번호 한 칸, 구동 10바퀴에 원판 1바퀴예요.", "s", "start", px=True)
    top = base + 70
    f.text(20, top, "옆모습: 축 자리를 지나는 자름면 (왼쪽이 뒤판, 가로는 앞으로 나온 거리)", "h", "start", px=True)
    sv = 3.0
    oy2 = top + 30 + sv * (R_A + 4)
    _side(f, 60 + sv * BOARD_T, oy2, sv, "C")
    f.at(60 + sv * BOARD_T, oy2, sv)
    f.text(-BOARD_T, R_A + 8, "스터드 원판", "t", "start")
    f.text(Z_ST + 1.5, RING, "스터드 12", "s", "start")
    f.text(Z_A1 / 2 + 0.5, -R_A - 7, f"원판 {T_A:g}", "s")
    f.text(Z_RING_A[1] + 2, -K.RING_OD / 2 - 3, "고리 2", "s", "start")
    f.text(SK_C_Z[1] + 1.5, 1.5, f"꼬치 {SK_C_LEN} mm", "s", "start")
    _side(f, 560 + sv * BOARD_T, oy2, sv, "B")
    f.at(560 + sv * BOARD_T, oy2, sv)
    f.text(-BOARD_T, R_A + 8, "구동 바퀴(탭핏이 위, 손잡이가 아래)", "t", "start")
    f.text(Z_P1 + 1.5, R_D - 3, f"앞판 {Z_P1 - Z_P0:g}", "s", "start")
    f.text((Z_R0 + Z_P0) / 2 + 3, (BASE_R + TAP_R) / 2, f"탭핏 높이 {Z_P0 - Z_R0:g}", "s", "start")
    f.text(Z_P0 + 3, -(RIM_IN + RIM_T / 2) + 2, "테", "s", "start")
    f.text(Z_COL0 + 1, COL_R + 3, "보스", "s", "start")
    f.text(Z_RING_B[1] + 2, -K.RING_OD / 2 - 3, "고리 2", "s", "start")
    f.text(SK_B_Z[1] + 1.5, 1.5, f"꼬치 {SK_B_LEN} mm", "s", "start")
    f.text(HANDLE_Z0 + HANDLE_LEN + 1.5, -HANDLE_R, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start")
    f.h = oy2 + sv * (R_A + 4) + 24
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1040, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 2개와 꼬치 자르기 표", "h", "start", px=True)
    s = 2.6
    # ① 스터드 원판
    f.at(300, 235, s)
    f.text(300, 70, "① 스터드 원판 1개 (뒷면이 아래)", "t", px=True)
    f.printed(disc_plan(), 0.95)
    f.path(numbers_plan(), "#7c2d12", "none", 0, 0.95)
    for c in stud_circles():
        f.path(c, "#fde7c8", "#9a3412", 1.4)
    f.dimension(-R_A, -R_A - 7, R_A, -R_A - 7, f"지름 {2 * R_A:g}", (0, 14))
    n3 = number_text(2).centroid
    f.label(RING * math.cos(math.radians(252)), RING * math.sin(math.radians(252)), -R_A - 4, -R_A * 0.9, f"스터드 지름 {2 * SR:g}", "end")
    f.label(0, 0, -R_A - 4, R_A * 0.15, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
    f.label(n3.x, n3.y, -R_A - 4, R_A * 0.8, "칸 번호 새김", "end")
    f.label(-(WIN_A[1] + WIN_A[0]) / 2 * 0.9, -(WIN_A[1] + WIN_A[0]) / 2 * 0.4, -R_A - 4, -R_A * 0.45, "바퀴살 창", "end")
    f.text(300, 235 + s * R_A + 52, f"원판 {T_A:g} + 스터드 {STUD_H:g} = 높이 {T_A + STUD_H:g}", "s", px=True)
    f.text(300, 235 + s * R_A + 70, f"스터드 링 반지름 {RING:g}, 한 칸 {STEP:g}°, 새김 깊이 {ENG:g}", "s", px=True)
    # ② 구동 바퀴
    f.at(760, 235, s)
    f.text(760, 70, "② 구동 바퀴 1개 (앞판 앞면이 아래)", "t", px=True)
    # 조립 그림처럼 탭핏이 원판(왼쪽)을 보게 180° 돌려 그려요(아래 틈·위 틈이 조립 그림과 같은 쪽)
    flip = lambda g: affinity.rotate(g, 180.0, origin=(0, 0))
    f.printed(flip(drv_plate_plan()), 0.4)
    f.printed(flip(drv_rim_plan()), 0.95, "hp2", 1.1)
    hx, hy = handle_local()
    f.dimension(-R_D, -R_D - 7, R_D, -R_D - 7, f"지름 {2 * R_D:.0f}", (0, 14))
    f.label(-TAP_R * 0.7, 0, -R_D - 6, R_D * 0.3, f"탭핏 끝 폭 {2 * TIP_H:g}", "end")
    mid = (RIM_IN + RIM_T / 2)
    f.label(-mid * math.cos(math.radians(100)), -mid * math.sin(math.radians(100)), -R_D - 6, -R_D * 0.85, f"테 두께 {RIM_T:g}", "end")
    f.label(-mid * math.cos(math.radians(NOTCH_LOW[0] + 20)), -mid * math.sin(math.radians(NOTCH_LOW[0] + 20)), -R_D - 6, -R_D * 0.4, "아래 틈", "end")
    f.label(-mid * math.cos(math.radians(-70)), -mid * math.sin(math.radians(-70)), -R_D - 6, R_D * 0.75, "위 틈", "end")
    f.label(-hx, -hy, R_D + 4, -R_D * 0.55, "손잡이 꼬치 구멍", "start")
    f.label(0, 0, R_D + 4, R_D * 0.45, f"꼬치 구멍 Ø{K.TURN_D:g}", "start")
    f.text(760, 235 + s * R_D + 52, f"앞판 {Z_P1 - Z_P0:g} + 테·탭핏 {Z_P0 - Z_R0:g} + 보스 {Z_R0 - Z_COL0:g} = 높이 {Z_P1 - Z_COL0:g}", "s", px=True)
    f.text(760, 235 + s * R_D + 70, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}, 축에서 {HANDLE_R:g}. 바퀴살 {N_SPOKE_C}개(폭 {SPOKE_C:g})", "s", px=True)
    # 표
    x0, y0 = 60, 560
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f"  구멍 {', '.join(sk['at'])}" if sk["at"] else "  (구동 바퀴 손잡이 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    xr = 560
    f.text(xr, y0, "멈춤 고리·더 살 것", "h", "start", px=True)
    f.text(xr + 8, y0 + 30, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(꼬치마다 1개), 두꺼운 것 {RINGS[4]}개", "t", "start", px=True)
    f.text(xr + 8, y0 + 56, "더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(xr + 8, y0 + 82, "뽑는 개수: 스터드 원판 1, 구동 바퀴 1. 둘 다 256 mm 출력판 안에 들어가요.", "s", "start", px=True)
    f.text(xr + 8, y0 + 100, "서포트 없이 뽑혀요. 스터드·테·탭핏은 옆힘을 받으니 벽 3겹 이상으로 뽑아요.", "s", "start", px=True)
    f.h = y0 + 150
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    disc = [_disc_front(0.0)] + _studs_front(0.0)
    plate, rim = _drv_plate_front(CHI_ASM), _drv_rim_front(CHI_ASM)
    ringc = Point(*C_XY).buffer(K.RING_OD / 2 - 0.2, 48)
    ringb = Point(*B_XY).buffer(K.RING_OD / 2 - 0.2, 48)
    hc = _handle_c(CHI_ASM)
    base = box(-107, 5.5, 107, K.BASE_TOP)
    ax = [("뒤판", BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치를 {SK_C_LEN} mm 1개, {SK_B_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 고리 얇은 것 2개를 준비해요.", old=[base]),
        dict(cap=f"{HOLE_C} 구멍에 {SK_C_LEN} mm, {HOLE_B} 구멍에 {SK_B_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             old=[base], sk=[HOLE_C, HOLE_B], stack=ax + [("앞으로 12 / 37", 37, "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"스터드 원판을 스터드가 앞으로 오게 {HOLE_C} 꼬치에 끼워요. 가볍게 돌아야 해요.",
             new=disc, old=[base], sk_old=[HOLE_C, HOLE_B],
             stack=ax + [("", 1, "gap"), (f"원판 {T_A:g}", T_A, "new"), (f"스터드 {STUD_H:g}", STUD_H, "new")], stack_title="스터드 원판 옆모습"),
        dict(cap=f"{HOLE_C} 꼬치 앞에 얇은 고리를 밀어 넣어요. 원판과 0.5 mm 띄워요.",
             new=[ringc], old=[base] + disc, sk_old=[HOLE_C, HOLE_B],
             stack=ax + [("", 1, "gap"), ("원판 4", T_A, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title="원판과 고리 옆모습"),
        dict(cap=f"구동 바퀴를 탭핏이 위를 보게 해서 {HOLE_B} 꼬치에 끼워요. 스터드 셋이 테 안쪽에 들어와요.",
             new=[plate, rim], old=[base] + disc + [ringc], sk_old=[HOLE_C, HOLE_B],
             stack=ax + [("", 1, "gap"), ("보스 6", Z_R0 - Z_COL0, "new"), ("테·탭핏 12", Z_P0 - Z_R0, "new"), ("앞판 10", Z_P1 - Z_P0, "new")], stack_title="구동 바퀴 옆모습"),
        dict(cap=f"{HOLE_B} 꼬치 앞에 얇은 고리를 밀어 넣어요. 앞판과 0.5 mm 띄워요.",
             new=[ringb], old=[base] + disc + [ringc, plate, rim], sk_old=[HOLE_C, HOLE_B],
             stack=[("앞판", Z_P1 - Z_P0, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title="앞판과 고리 옆모습", rod=False),
        dict(cap=f"{HANDLE_LEN} mm 꼬치를 앞판 손잡이 구멍(축에서 {HANDLE_R:g} mm)에 앞에서 끝까지 꽂아요. 구멍 바닥에 닿으면 멈춰요.",
             new=[hc.buffer(0.4)], old=[base] + disc + [ringc, plate, rim, ringb], sk_old=[HOLE_C, HOLE_B],
             stack=[("바닥 1", HOLE_FLOOR, "old"), (f"구멍 {HANDLE_GRIP:g}", HANDLE_GRIP, "old"), (f"앞으로 {HANDLE_LEN - HANDLE_GRIP:g}", HANDLE_LEN - HANDLE_GRIP, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 잡고 구동 바퀴를 반시계로 돌려요. 한 바퀴에 원판이 한 칸만 시계로 돌아요.",
             old=[base] + disc + [ringc, plate, rim, ringb, hc], sk_old=[HOLE_C, HOLE_B],
             spin=[(B_XY[0], B_XY[1], R_D + 4, 35, 95), (C_XY[0], C_XY[1], R_A + 4, 145, 95)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("B", "U"), rows=(3, 14), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로. 구동 각 = CHI_ASM, 원판은 쉬는 자세(0°)."""
    chi = CHI_ASM
    return dict(
        turn=0,
        view=dict(az=-24, el=18, zoom=1.1),
        steps=[
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: {SK_C_LEN} mm, {SK_B_LEN} mm, {HANDLE_LEN} mm 각각 1개예요.", add=[]),
            dict(text=f"{HOLE_C} 구멍에 {SK_C_LEN} mm 꼬치를, {HOLE_B} 구멍에 {SK_B_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SK_C_LEN, at=HOLE_C, solid=sk_solid(*C_XY, *SK_C_Z)),
                      dict(kind="skewer", len=SK_B_LEN, at=HOLE_B, solid=sk_solid(*B_XY, *SK_B_Z))]),
            dict(text=f"스터드 원판을 스터드가 앞으로 오게 {HOLE_C} 꼬치에 끼워요. 뒤판 쪽으로 밀어 넣어요. 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="071-disc.stl", solid=disc_asm(0.0))]),
            dict(text=f"{HOLE_C} 꼬치 앞에 얇은 고리(2 mm)를 밀어 넣어요. 원판과 0.5 mm 띄워요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*C_XY, Z_RING_A[0]))]),
            dict(text=f"구동 바퀴를 탭핏이 위를 보게 해서 {HOLE_B} 꼬치에 끼워요. 스터드 셋이 테 안쪽에 들어오게 맞춰 밀어 넣어요.",
                 add=[dict(kind="print", file="071-driver.stl", solid=drv_asm(chi))]),
            dict(text=f"{HOLE_B} 꼬치 앞에 얇은 고리(2 mm)를 밀어 넣어요. 앞판과 0.5 mm 띄워요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*B_XY, Z_RING_B[0]))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 구동 바퀴 앞판의 손잡이 구멍에 앞에서 끝까지 꽂아요. 구멍 바닥에 닿으면 멈춰요. 앞으로 {HANDLE_LEN - HANDLE_GRIP:g} mm 나와요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(chi))]),
            dict(text="손잡이를 잡고 구동 바퀴를 반시계로 돌려요. 한 바퀴에 원판이 번호 한 칸만 돌고 다시 잠겨요.", add=[]),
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


@lru_cache(None)
def _cycles():
    """구동 바퀴 3바퀴(0.5° 간격)를 쉬는 자리 0 에서 시작해 돌린 원판 각"""
    return tuple(track(0.0, 1080.0, 0.5, 0.0))


def _push_window():
    """탭핏만으로(테·비탈은 안 밀고) 첫 바퀴를 돌렸을 때: 탭핏이 미는 첫·끝 구동각, 탭핏이 다 민 뒤 원판 각"""
    tp = track(0.0, 360.0, TSTEP, 0.0, obs=_tap_hub())
    first = next(c for c, a in tp if a > 1e-3)
    plat = tp[-1][1]
    last = next(c for c, a in tp if a > plat - 1e-3)
    return first, last, plat, tp


def _area_max(res, dx=0.0, dy=0.0):
    """원판 각 경로 res 를 따라, 스터드 원 모양과 구동 바퀴 테·탭핏·허브 평면 모양이 겹친 넓이 최대(제곱밀리미터). 구동 바퀴 좌표"""
    drv = drv_rim_plan()
    worst = 0.0
    for c, a in res:
        for p in studs_c(c, a, dx, dy):
            if math.hypot(*p) > R_D + SR + 2.0:
                continue
            worst = max(worst, Point(p).buffer(SR, 64).intersection(drv).area)
    return worst


def drift_scan(dchi=1.0, da=0.2):
    """원판을 손으로 아무렇게나 밀어도 되는 가장 넓은 경우(테·탭핏에 닿지 않는 각이면 어디로든 움직인다고 봄)를 구동 바퀴 한 바퀴 동안 따라간다.
    스터드 모양이 36° 마다 같으니 원판 각 0~36° 한 주기만 재어 두고 이어 붙인다. 돌려주는 것: 구동각별 (아래·위 끝), 쉬는 자리 기준 뒤·앞으로 놀 수 있는 최대 각,
    그 구간, 지난 뒤 점검 자리(145°, 315°)의 갈래 목록"""
    n = int(round(STEP / da))
    nch = int(round(360.0 / dchi))
    chis = [i * dchi for i in range(nch + 1)]
    F = [[clr_obs(c, i * da) >= 0 for i in range(n)] for c in chis[:-1]]
    F.append(F[0])
    lo_a, hi_a = -2 * STEP, 3 * STEP
    N = int(round((hi_a - lo_a) / da)) + 1
    iv = rest_interval()
    reach = [iv[0] - 1e-9 <= lo_a + i * da <= iv[1] + 1e-9 for i in range(N)]
    env, snaps = [], {}
    for ci, c in enumerate(chis):
        f = [F[ci][int(round((lo_a + i * da) / da)) % n] for i in range(N)]
        new, i = [False] * N, 0
        while i < N:
            if f[i]:
                j = i
                while j + 1 < N and f[j + 1]:
                    j += 1
                if any(reach[i:j + 1]):
                    new[i:j + 1] = [True] * (j + 1 - i)
                i = j + 1
            else:
                i += 1
        reach = new
        idx = [k for k, v in enumerate(reach) if v]
        env.append((c, lo_a + idx[0] * da, lo_a + idx[-1] * da))
        for cp in (145.0, 315.0):
            if abs(c - cp) < 1e-9:
                segs, i = [], 0
                while i < N:
                    if reach[i]:
                        j = i
                        while j + 1 < N and reach[j + 1]:
                            j += 1
                        segs.append((lo_a + i * da, lo_a + j * da))
                        i = j + 1
                    else:
                        i += 1
                snaps[cp] = segs
    back = max(iv[0] - e[1] for e in env)
    fwd = max(e[2] - (iv[1] + STEP) for e in env[len(env) // 2:])
    wb = [c for c, lo, hi in env if iv[0] - lo > 1.0]
    wf = [c for c, lo, hi in env if c > 230.0 and hi - (iv[1] + STEP) > 1.0]
    return dict(back=back, fwd=fwd, wb=(wb[0], wb[-1]) if wb else None, wf=(wf[0], wf[-1]) if wf else None, snaps=snaps, iv=iv)


def drift_pushes(sc):
    """틈이 지나간 뒤 원판이 놀던 자리(갈래 양 끝)에서 출발해 구동 바퀴를 두 바퀴 돌렸을 때 원판이 선 자리 → 쉬는 자리(36° 마다)에서 얼마나 벗어났나(도). 최악 값"""
    iv = sc["iv"]
    worst, n = 0.0, 0
    for cp, segs in sc["snaps"].items():
        for lo, hi in segs:
            for a0 in {lo + 0.05 if hi - lo > 0.1 else (lo + hi) / 2, hi - 0.05 if hi - lo > 0.1 else (lo + hi) / 2}:
                end = track(cp, cp + 720.0, 0.5, a0)[-1][1]
                off = (end + STEP / 2) % STEP - STEP / 2
                worst = max(worst, abs(off) - (iv[1] if off > 0 else -iv[0]))
                n += 1
    return worst, n


def check():
    rows = []
    # 1 축 자리·축 사이 거리
    names = [K.name_of(*C_XY), K.name_of(*B_XY)]
    rows.append(K.row("축 자리가 뒤판 구멍 위, 두 축은 같은 높이", names == [HOLE_C, HOLE_B] and abs(C_XY[1] - B_XY[1]) < 1e-9,
                      f"스터드 원판 {HOLE_C}, 구동 바퀴 {HOLE_B} (3D 모델 ({MODEL_C[0]:g}, {MODEL_C[1]:g}) · ({MODEL_B[0]:g}, {MODEL_B[1]:g}) 에서 가장 가까운 구멍으로 옮김)"))
    rows.append(K.row("축 사이 거리 70 mm = 구멍 7칸, 스터드 링은 같은 비율로 키움", abs(DIST - 70.0) < 1e-9 and abs(DIST - 7 * K.PITCH) < 1e-9 and abs(RING / MODEL_RING - DIST / MODEL_DIST) < 0.002,
                      f"축 사이 {DIST:g} mm(모델 {MODEL_DIST:g}), 스터드 링 반지름 {RING:g} mm(모델 {MODEL_RING:g}, 비 {RING / MODEL_RING:.4f} = {DIST / MODEL_DIST:.4f})"))
    rows.append(K.row("스터드 10개, 한 칸 36°, 테 틈 둘(아래 22°~62°, 위 -83°~-57°), 스터드 지름 6(3D 모델과 같음)",
                      N_ST == 10 and abs(STEP - 36.0) < 1e-9 and NOTCH_LOW == MODEL_NOTCH_LOW and NOTCH_UP == MODEL_NOTCH_UP and 2 * SR >= 4.0 and abs(SR - MODEL_STUD_R) < 1e-9,
                      f"스터드 {N_ST}개, 지름 {2 * SR:g} mm(4 mm 이상), 아래 틈 {NOTCH_LOW[0]:g}°~{NOTCH_LOW[1]:g}°, 위 틈 {NOTCH_UP[0]:g}°~{NOTCH_UP[1]:g}°"))
    rows.append(K.row("테 안쪽 면은 ±36° 스터드를 안에서 잠금(안쪽 반지름 = 스터드 중심 거리 + 스터드 반지름 + 출력 틈)", abs(RIM_IN - (D36 + SR + CLR)) < 1e-9 and 0.3 <= CLR <= 0.8 and abs(RIM_IN - MODEL_RIM_IN) < 3.0,
                      f"±36° 스터드 중심 {D36:.2f} mm + 스터드 반지름 {SR:g} + 틈 {CLR} = 안쪽 반지름 {RIM_IN:.2f} mm(모델 {MODEL_RIM_IN:.1f}), 바깥 {R_D:.2f} mm"))
    # 2 한 바퀴에 원판이 도는 각(둘째·셋째 바퀴에서 늘어난 양)
    cyc = _cycles()
    idx = {round(c, 1): a for c, a in cyc}
    inc = [idx[720.0] - idx[360.0], idx[1080.0] - idx[720.0]]
    mono = all(cyc[i + 1][1] >= cyc[i][1] - 1e-9 for i in range(len(cyc) - 1))
    rows.append(K.row("구동 바퀴 한 바퀴에 원판은 36.00°(번호 한 칸), 10바퀴에 한 바퀴(360°), 뒤로는 안 돎", all(abs(v - STEP) < 0.01 for v in inc) and mono,
                      f"구동 바퀴 3바퀴를 0.5° 간격으로 돌려 재었어요. 둘째·셋째 바퀴에서 원판이 {inc[0]:.3f}°, {inc[1]:.3f}° 돌았고(탭핏·테 비탈이 스터드를 밀어 낸 만큼), 구동 : 원판 = 10 : 1"))
    first, last, plat, tp = _push_window()
    push = last - first
    full = table()
    drv_by_rim = [(c, a2 - a1) for (c, a1), (_, a2) in zip(tp, full) if a2 - a1 > 1e-3]
    rim_lo, rim_hi, rim_amt = drv_by_rim[0][0], drv_by_rim[-1][0], max(d for _, d in drv_by_rim)
    rows.append(K.row("탭핏이 미는 동안 약 54°(3D 모델 164° ~ 217.5°), 나머지는 잠겨 서 있음", abs(first - MODEL_PUSH[0]) <= 3.0 and abs(last - MODEL_PUSH[1]) <= 3.0 and 30.0 <= push <= 60.0,
                      f"구동 {first:.1f}° ~ {last:.1f}° 에서 탭핏이 스터드를 밀어요(미는 각 {push:.1f}°, 구동 한 바퀴의 {100 * push / 360:.0f}%, 그동안 원판 {plat:.1f}° 돌아요). 나머지 {360 - push:.1f}° 는 테가 잠가서 원판이 서 있어요"))
    rows.append(K.row("탭핏은 한 칸을 끝까지 못 밀고(1.5° 쯤 모자람), 큰 테 끝 비탈이 마저 밀어 앉힘(그 밖의 곳에서 테가 스터드를 밀지 않음)",
                      36.0 - plat > 0.3 and 36.0 - plat < 3.0 and 215.0 <= rim_lo and rim_hi <= 362.0 and rim_amt <= 2.0 and drv_by_rim[0][0] > last,
                      f"탭핏만으로는 원판이 {plat:.2f}° 돌고 서요(모자란 {36.0 - plat:.2f}°). 구동 {rim_lo:.1f}° 부터 큰 테의 위쪽 끝 비탈(안쪽 {RAMP_L:g} mm, 깊이 {RAMP_EX:g} mm)이 스터드를 {rim_amt:.2f}° 더 안으로 밀어 앉혀 36° 를 채워요. 탭핏이 서기 전 테가 밀지 않아요"))
    # 3 잠긴 동안 노는 각
    iv = rest_interval()
    play = (iv[1] - iv[0]) if iv else None
    rows.append(K.row("잠긴 동안 원판이 놀 수 있는 각 0.5° ~ 2° (그 너머는 안쪽 면에 스터드가 막힘)", iv is not None and 0.5 <= play <= 2.0,
                      f"테 안쪽 면과 ±36° 스터드 사이 틈 {CLR} mm → 원판을 손으로 흔들면 {iv[0]:.2f}° ~ {iv[1]:.2f}°, 모두 {play:.2f}° 놀아요" if iv else "잠긴 자리 없음"))
    # 3b 틈이 쉬는 스터드 자리를 지날 때(한쪽 잠금이 풀림) 원판이 놀 수 있는 각, 그 뒤 다음 밀기
    sc = drift_scan()
    wst, nst = drift_pushes(sc)
    okw = sc["wb"] is not None and sc["wf"] is not None
    rows.append(K.row("틈이 쉬는 스터드 자리를 지날 때(모델 구동 79°·278° 부터) 원판이 놀 수 있는 각을 재고, 그 자리에서 출발해도 다음 밀기로 쉬는 자리에 앉음",
                      iv is not None and okw and abs(sc["wb"][0] - 79.0) <= 6.0 and abs(sc["wf"][0] - 278.0) <= 6.0 and sc["back"] > 5.0 and sc["fwd"] > 5.0 and wst <= 0.05 and nst >= 6,
                      (f"아래 틈이 위 스터드 자리를 지나는 구동 {sc['wb'][0]:.0f}° 부터 원판이 뒤로 {sc['back']:.1f}° 까지, 위 틈이 아래 스터드 자리를 지나는 구동 {sc['wf'][0]:.0f}° 부터 앞으로 {sc['fwd']:.1f}° 까지 놀 수 있어요"
                       f"(판화·모델의 79°·278° 와 같음. 반 칸 자리에서도 잠겨요). 틈이 지나간 뒤(구동 145°·315°) 놀던 자리 양 끝 {nst}곳에서 출발해 두 바퀴 돌려도 원판은 늘 쉬는 자리"
                       f"({iv[0]:.2f}°~{iv[1]:.2f}°)에 앉았어요(벗어남 {max(wst, 0.0):.3f}°)") if okw else "틈 구간을 못 찾음"))
    # 4 한 바퀴 전체 겹침 0 (0.5° 간격, 쉬는 자리 양 끝에서 출발, 실제 평면 모양끼리 넓이로)
    worst_a, worst_o, worst_t, ends = 0.0, 9e9, 9e9, []
    for a0 in ((iv[0] + 0.002, iv[1] - 0.002) if iv else ()):
        res = track(0.0, 360.0, 0.5, a0)
        worst_a = max(worst_a, _area_max(res))
        worst_o = min(worst_o, min(clr_obs(c, a) for c, a in res))
        worst_t = min(worst_t, min(clr_tap(c, a) for c, a in res if c < first - 2.0))
        ends.append(res[-1][1])
    rows.append(K.row("구동 바퀴 한 바퀴(0.5° 간격 720곳) 스터드 10개 모양이 테·탭핏·허브 모양과 겹침 0", worst_a < 0.05 and worst_o >= -0.01 and worst_t >= 0.3 and iv is not None,
                      f"원판을 잠긴 자리 양 끝에서 출발시켜 쟀어요. 겹친 넓이 최대 {worst_a:.4f} 제곱밀리미터, 가장 가까운 틈 {worst_o:.3f} mm(0 은 밀려 닿은 순간). 탭핏이 오기 전 곁을 지나는 틈은 {worst_t:.2f} mm 라서 쉬는 스터드를 안 긁어요"))
    # 5 축이 ±0.3 mm 놀아도
    sh_a, sh_o, sh_bad, sh_end, sh_in, sh_t = 0.0, 9e9, [], [], True, 9e9
    for dx in (-SHIFT, 0.0, SHIFT):
        for dy in (-SHIFT, 0.0, SHIFT):
            ivs = rest_interval(dx, dy)
            if ivs is None:
                sh_bad.append((dx, dy))
                continue
            for a0 in (ivs[0] + 0.002, ivs[1] - 0.002):
                res = track(0.0, 360.0, 1.0, a0, dx, dy)
                sh_a = max(sh_a, _area_max(res, dx, dy))
                sh_o = min(sh_o, min(clr_obs(c, a, dx, dy) for c, a in res))
                sh_t = min(sh_t, min(clr_tap(c, a, dx, dy) for c, a in res if c < first - 3.0))
                sh_end.append(res[-1][1])
                sh_in = sh_in and ivs[0] + STEP - 0.01 <= res[-1][1] <= ivs[1] + STEP + 0.01
    rows.append(K.row(f"원판 축이 구동 바퀴에 대해 ±{SHIFT} mm(가로·세로·대각선 9곳) 놀아도 겹침 0, 한 칸 36° 유지, 탭핏이 쉬는 스터드를 안 긁음",
                      not sh_bad and sh_a < 0.05 and sh_o >= -0.01 and sh_in and sh_t >= 0.1,
                      f"꼬치와 구멍 사이 한쪽 {PLAY:.2f} mm 헐거움보다 큰 {SHIFT} mm 로 쟀어요. 겹친 넓이 최대 {sh_a:.4f} 제곱밀리미터, 가장 가까운 틈 {sh_o:.3f} mm, 탭핏 곁 틈 {sh_t:.2f} mm, 한 바퀴 끝 원판 각 {min(sh_end):.2f}° ~ {max(sh_end):.2f}°(늘 그 축 자리의 잠긴 범위 안), 잠긴 자리가 없는 곳 {len(sh_bad)}곳"))
    # 6 들어오고 나가는 순간
    fine = track(120.0, 260.0, 0.5, 0.0, obs=_tap_hub())
    gap_in = min(_clr(rim_poly(), c, a) for c, a in fine if c <= last + 6.0)
    rows.append(K.row("스터드가 아래 틈으로 나가고 위 틈으로 들어오는 동안(탭핏이 미는 때) 테 끝에 안 걸림", gap_in >= CLR - 0.01,
                      f"탭핏만으로 민 길을 따라 재면 구동 {fine[0][0]:.0f}° ~ {last + 6.0:.0f}° 에서 스터드와 테 사이 가장 가까운 틈 {gap_in:.2f} mm(쉬는 틈 {CLR} mm 보다 좁아지지 않음). 그 뒤 들어오는 스터드는 구동 {rim_lo:.0f}° 부터 큰 테 끝 비탈에 올라타 안쪽 면에 앉아요"))
    # 7 칸 표시
    nums = [number_text(k) for k in range(N_ST)]
    studs = stud_circles()
    plate = Point(0, 0).buffer(R_A)
    ok_num = all((not n.is_empty) and plate.buffer(-1.0).contains(n) for n in nums) and all(n.distance(s) >= 0.8 for n in nums for s in studs)
    rows.append(K.row("원판에 칸 번호 1~10 새김(스터드마다 바깥쪽에 하나)", ok_num and numbers_plan().area > 50,
                      f"번호 10개, 글자 높이 {NUM_H:g} mm, 깊이 {ENG:g} mm, 스터드와 {min(n.distance(s) for n in nums for s in studs):.1f} mm 이상 띄웠어요"))
    # 8 살 두께
    dp, cp = disc_plan(), drv_plate_plan()
    w_d, w_c = K.min_wall(dp), K.min_wall(cp)
    t_rim, t_tap = K.D.thin_area(rim_poly(), 2.0), K.D.thin_area(tappet_poly(), 2.0)
    pad_wall = PAD_H - K.FIT_D / 2
    rows.append(K.row("살 두께 2 mm 이상(원판 창·구동 바퀴 창·꼬치 구멍·테(비탈 끝 포함)·탭핏)", w_d >= 2.0 and w_c >= 2.0 and RIM_T - RAMP_EX >= 2.0 and 2 * TIP_H >= 2.0 and t_rim < 1.0 and t_tap < 1.0 and pad_wall >= 2.0
                      and len(K.D.polys(dp)) == 1 and len(K.D.polys(cp)) == 1 and (WIN_A[0] - K.TURN_D / 2) >= 2.0,
                      f"원판 구멍 둘레 {w_d:.1f} mm, 구동 바퀴 앞판 {w_c:.1f} mm, 테 두께 {RIM_T:g}(비탈 끝 {RIM_T - RAMP_EX:g}), 탭핏 끝 폭 {2 * TIP_H:g}, 손잡이 구멍 둘레 {pad_wall:.1f} mm, 한 덩어리"))
    # 9 손잡이
    reach = HANDLE_R + K.SKEWER_D / 2
    hx_lo = B_XY[0] - reach
    rows.append(K.row("손잡이 꼬치는 축에서 18 mm 이상, 맨 앞, 구멍에 8 mm 이상 물림, 손잡는 부분이 뒤판·원판·스터드와 12 mm 이상, 앞끝 60 mm 이내, 한 바퀴 돌아도 스터드·원판에 안 닿음",
                      HANDLE_R >= 18 and HANDLE_GRIP >= 8 and HANDLE_LEN - HANDLE_GRIP >= 15 and HANDLE_Z0 + HANDLE_LEN <= 60 and HANDLE_Z0 + HANDLE_LEN > Z_RING_B[1] + 5
                      and Z_P1 + 0.5 - Z_ST >= 12 - 1e-9 + 0.0 and Z_P1 + 0.5 >= 12 and B_XY[1] - reach > K.BASE_TOP + 10 and HANDLE_Z0 - Z_ST >= 2.0,
                      f"축에서 {HANDLE_R:g} mm, 꼬치가 구멍에 물리는 깊이 {HANDLE_GRIP:g} mm(8 mm 이상), 앞으로 나온 길이 {HANDLE_LEN - HANDLE_GRIP:g} mm, 꼬치 뒤끝 z = {HANDLE_Z0:g} 라서 스터드 끝({Z_ST:g})보다 {HANDLE_Z0 - Z_ST:g} mm 앞, 손잡는 쪽(앞판 앞면 {Z_P1:g} 앞)은 원판·스터드({Z_ST:g} 까지)와 {Z_P1 - Z_ST:g} mm 이상, 앞끝 {HANDLE_Z0 + HANDLE_LEN:g} mm, 도는 원의 왼쪽 끝 x = {hx_lo:.1f}, 바닥판과 {B_XY[1] - reach - K.BASE_TOP:.0f} mm"))
    # 10 층 쌓기
    ov = min(Z_ST, Z_P0) - max(Z_A1, Z_R0)
    gap1 = (Z_R0 - Z_COL0) - (Z_A1 + (Z_RING_A[0] - Z_A1))        # 구동 바퀴가 뒤로 1 mm 밀리고 원판이 앞으로 0.5 mm 밀렸을 때 원판 앞면 ↔ 테 뒷면
    gap2 = (Z_P0 - Z_COL0) - (Z_ST + (Z_RING_A[0] - Z_A1))        # 같은 때 스터드 끝 ↔ 앞판 뒷면
    rows.append(K.row("스터드와 테·탭핏이 같은 높이에서 6 mm 이상 만나고, 앞뒤로 헐거워도 안 닿음", ov >= 6.0 and gap1 >= 0.3 and gap2 >= 0.3 and Z_R0 - Z_A1 >= 1.0 and Z_P0 - Z_ST >= 1.0,
                      f"스터드(앞으로 {Z_A1:g}~{Z_ST:g} mm)와 테·탭핏({Z_R0:g}~{Z_P0:g} mm)이 {ov:g} mm 겹쳐 만나요. 고리 헐거움(원판 앞 0.5, 구동 바퀴 뒤 1.0)을 다 써도 원판 앞면↔테 {gap1:.1f} mm, 스터드 끝↔앞판 {gap2:.1f} mm"))
    gaps = {"원판 뒷면과 뒤판": Z_A0, "보스 뒷면과 뒤판": Z_COL0, "원판 앞면과 고리": Z_RING_A[0] - Z_A1, "앞판과 고리": Z_RING_B[0] - Z_P1}
    rows.append(K.row("고리·뒤판과 0.3 mm 이상 띄움(안 붙고 가볍게 돎)", min(gaps.values()) >= 0.3,
                      ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    fc, fb = SK_C_Z[1], SK_B_Z[1]
    rows.append(K.row("꼬치 길이(5 mm 단위), 고리 앞으로 1 mm 이상 나옴, 뒤판 앞으로 내민 길이(외팔) 40 mm 이내(손잡이 60 mm 이내)",
                      all(s["len"] % 5 == 0 for s in SKEWERS) and fc - Z_RING_A[1] >= 1.0 and fb - Z_RING_B[1] >= 1.0 and max(fc, fb) <= 40 and HANDLE_Z0 + HANDLE_LEN <= 60,
                      f"{SK_C_LEN} mm 꼬치 앞끝 {fc:g} mm(고리 {Z_RING_A[1]:g} 보다 {fc - Z_RING_A[1]:.1f} mm 더), {SK_B_LEN} mm 꼬치 앞끝 {fb:g} mm(고리 {Z_RING_B[1]:g} 보다 {fb - Z_RING_B[1]:.1f} mm 더), 손잡이 {HANDLE_LEN} mm 앞끝 {HANDLE_Z0 + HANDLE_LEN:g} mm"))
    rows.append(K.row("구멍 크기(도는 구멍·꼭 끼는 구멍)", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}, 한쪽 여유 {PLAY:.2f}"))
    # 11 뒤판 안
    rows.append(K.row("원판·구동 바퀴가 뒤판 안(가로·세로)·바닥판 위", C_XY[0] - R_A > K.BOARD_X[0] + 5 and B_XY[0] + R_D < K.BOARD_X[1] - 5 and B_XY[1] + R_D < K.BOARD_Y[1] - 5
                      and min(C_XY[1], B_XY[1]) - R_A > K.BASE_TOP + 5 and B_XY[1] - R_D > K.BASE_TOP + 5,
                      f"원판 왼쪽 끝 x = {C_XY[0] - R_A:g}, 구동 바퀴 오른쪽 끝 x = {B_XY[0] + R_D:.1f}, 위 끝 y = {B_XY[1] + R_D:.1f}, 아래 끝 y = {C_XY[1] - R_A:g}(바닥판 윗면 {K.BASE_TOP:g})"))
    # 12 STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('071-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    # 12b 손잡이 구멍 바닥(뽑을 때 구멍 위 천장): 실제 입체를 잘라 구멍이 비었고 바닥이 닫혔는지, 걸치는 길이
    hx, hy = handle_local()
    X, Y = hx, -hy                                         # 뽑는 자세는 x 축으로 뒤집은 것
    rr = K.FIT_D / 2 - 0.2
    pole = lambda z0, z1: vol(drv_solid() ^ K.prism(Point(X, Y).buffer(rr, 48), z0, z1))     # 뽑는 자세: 앞판 앞면 = z 0
    full = math.pi * rr * rr * 0.6
    v_open, v_floor = pole(1.0, 1.6), pole(HANDLE_GRIP + 0.2, HANDLE_GRIP + 0.8)
    rows.append(K.row("손잡이 구멍 바닥: 뽑는 자세에서 구멍은 비고(앞판 앞면에서 9 mm), 1 mm 바닥이 닫혀 있고, 구멍 위에 걸치는 길이 8 mm 이하(받침 없이 이어 뽑힘)",
                      v_open < 0.01 * full and v_floor > 0.99 * full and HOLE_FLOOR >= 1.0 and K.FIT_D <= 8.0,
                      f"구멍 속 잘라 본 부피 {v_open:.3f}(0 이어야 함), 바닥 층 {v_floor:.1f}/{full:.1f}, 걸치는 길이 = 구멍 지름 {K.FIT_D:g} mm, 바닥 두께 {HOLE_FLOOR:g} mm"))
    # 13 입체 겹침(여러 자세, 꼬치·고리·손잡이·뒤판·바닥판 포함)
    stat = dict(board=_bx(-115, 115, 3, 173, -BOARD_T, 0), base=_bx(-120, 120, 0, K.BASE_TOP, -48, 48),
                꼬치C=sk_solid(*C_XY, *SK_C_Z), 꼬치B=sk_solid(*B_XY, *SK_B_Z),
                고리C=ring_solid(*C_XY, Z_RING_A[0]), 고리B=ring_solid(*B_XY, Z_RING_B[0]))
    worst_v, where = 0.0, ""

    def upd(a, b, ma, mb, tag):
        nonlocal worst_v, where
        v = vol(ma ^ mb)
        if v > worst_v:
            worst_v, where = v, f"{a}와 {b}, {tag}"

    poses = [10.0 * k + 3.0 for k in range(36)] + [166.0 + 4.0 * k for k in range(14)] + [228.0 + 4.0 * k for k in range(5)]
    for chi in poses:
        a = a_of(chi)
        d, c, hd = disc_asm(a), drv_asm(chi), handle_solid(chi)
        tag = f"구동 {chi:g}°"
        upd("원판", "구동바퀴", d, c, tag)
        upd("원판", "손잡이", d, hd, tag)
        upd("구동바퀴", "손잡이", c, hd, tag)
        for nm, sm in stat.items():
            upd("원판", nm, d, sm, tag)
            upd("구동바퀴", nm, c, sm, tag)
            upd("손잡이", nm, hd, sm, tag)
    # 14 조립 순서: 구동 바퀴를 앞에서 꼬치에 끼워 넣는 길(손잡이 꼬치는 아직 없음)에 원판·스터드·고리가 안 걸림
    d0 = disc_asm(0.0)
    blockers = [d0, stat["꼬치C"], stat["꼬치B"], stat["고리C"]]
    drv90 = drv_asm(CHI_ASM)
    w_ins = max(vol(drv90.translate((0.0, 0.0, float(dz))) ^ bl) for dz in range(0, 41, 2) for bl in blockers)
    rows.append(K.row("조립 순서: 구동 바퀴를 앞에서 O8 꼬치에 끼워 넣는 길(앞 40 mm 에서 제자리까지, 탭핏이 위)에 원판·스터드·고리가 안 걸림", w_ins < 0.01,
                      f"끼워 넣는 길을 2 mm 씩 20곳 재어 겹친 부피 최대 {w_ins:.3f}"))
    rows.append(K.row(f"입체 부품 겹침 0 (구동 바퀴를 {len(poses)}가지 자세로 돌리며, 꼬치·고리·손잡이·뒤판·바닥판 포함)", worst_v < 0.01,
                      f"겹친 부피 최대 {worst_v:.3f}" + (f"({where})" if worst_v >= 0.01 else "") + ". 손잡이·꼬치는 따로 만들어 구멍에 들어가는지 재었어요"))
    return rows
