# 070 스터드 원판 간헐 회전 (구멍판·출력만으로) — 구동 바퀴의 테·탭핏이 스터드 원판을 한 바퀴에 스터드 한 개(36°)씩 돌려요.
# 따라 만든 3D 모델: src/mm507/models/m070.ts, 키트 src/mm507/kit/k069.ts(K70), 설계표 docs/mm507-sheets/070.md
#
# 3D 모델: 스터드 원판 A(스터드 10개, 링 반지름 0.885) 오른쪽에 구동 바퀴 C 가 있어요. C 는 앞판 + 앞판 둘레에서 뒤로 뻗은 테(틈 ±34°)
#   + 틈 가운데의 탭핏(끝으로 갈수록 좁아지는 쐐기, 끝이 테 바깥까지). 쉬는 동안 스터드 하나는 테 안, 양옆 두 스터드는 테 바깥면에 닿아 A 를 양쪽에서 잠가요.
#   탭핏이 A 쪽으로 오면 테 안의 스터드를 밀어 틈으로 내보내고(하나가 나감), 위쪽 스터드가 틈으로 들어와요(하나가 들어옴). C 한 바퀴에 A 는 36°.
#
# 여기서도 같은 부품 구성·같은 칸 수(스터드 10개)예요. 달라진 점은 simplify 에 적었어요.
#   두 축 사이 90 mm(F8 과 O8, 구멍 9칸) · 스터드 링 반지름 44.75 · 스터드 지름 7 · 테 바깥 반지름 = (옆 스터드까지 거리 59.9) − 스터드 반지름 − 0.4 (출력 틈).
#   탭핏 끝은 테 바깥보다 0.3 mm 짧고(옆 쉬는 스터드를 안 긁게), 테 끝 바깥 모서리는 비탈로 깎아 탭핏을 떠난 스터드가 비탈을 타고 테 바깥면에 앉아요(마지막 0.4° 정도).
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 원판 1~5 · 스터드 5~17 / 구동 바퀴 보스 1~7 · 테·탭핏 7~19 · 앞판 19~23 · 고리 23.5~25.5, 손잡이 꼬치는 앞판 뒷면(19)에서 앞으로 30.
#   원판 고리 5.5~7.5. 스터드(5~17)와 테·탭핏(7~19)이 7~17 구간(10 mm)에서 만나요.
import io
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K
import stroke_font as SF

NO = 70
NAME = "스터드 원판 간헐 회전"
MODEL = "m070"
DEG = math.pi / 180
BOARD_T = K.BOARD_T

# ═════════════════ 3D 모델 값(×50 mm) ═════════════════
MODEL_A = K.model_xy(-0.91, 1.75)                  # (-45.5, 87.5)
MODEL_C = K.model_xy(0.87, 1.75)                   # (43.5, 87.5)
MODEL_DIST = 1.78 * K.UNIT                         # 89
MODEL_RING = 0.885 * K.UNIT                        # 44.25
MODEL_STUD_R = 0.07 * K.UNIT                       # 3.5
MODEL_RIM_R = 1.1144 * K.UNIT                      # 55.72
MODEL_GAP = 34.0
MODEL_PUSH = (171.5, 203.75)                       # 모델에서 A 가 도는 구동각(도)

# ═════════════════ 치수 ═════════════════
HOLE_A, HOLE_C = "F8", "O8"
A_XY, C_XY = K.hole(HOLE_A), K.hole(HOLE_C)        # (-50, 90), (40, 90)
DIST = C_XY[0] - A_XY[0]                           # 90 (구멍 9칸)
N_ST = 10
STEP = 360.0 / N_ST                                # 36°
RING = 44.75                                       # 스터드 링 반지름(모델 44.25 × 90/89)
SR = 3.5                                           # 스터드 반지름(지름 7)
CLR = 0.4                                          # 테 바깥면과 옆 스터드 사이 출력 틈(반지름 방향)
R_TOUCH = math.sqrt(DIST ** 2 + RING ** 2 - 2 * DIST * RING * math.cos(math.radians(STEP))) - SR   # 옆 스터드가 닿는 반지름 56.38
R_D = R_TOUCH - CLR                                # 테 바깥 반지름 55.98
RIM_T = 4.5                                        # 테 두께
GAP = 34.0                                         # 테 틈 반각
TIP_M = 0.3                                        # 탭핏 끝이 테 바깥보다 들어간 양: 테에 쉬는 스터드 곁을 안 긁고 지나가게
TAP_R = R_D - TIP_M                                # 탭핏 끝 반지름(모델은 테 바깥과 같은 반지름)
RAMP_L, RAMP_D = 8.0, 2.0                          # 테 끝 비탈: 길이(테 바깥면 따라), 끝면에서 깎은 깊이
TIP_H, BASE_H, BASE_R = 2.25, 6.0, 6.0             # 탭핏 끝 반폭, 뿌리 반폭, 뿌리 반지름
PLAY = (K.TURN_D - K.SKEWER_D) / 2                 # 꼬치와 도는 구멍 사이 한쪽 여유(0.2)
SHIFT = 0.3                                        # 축이 놀아도 되는 거리(검사)

# 스터드 원판
R_A = 56.0
T_A = 4.0
ENG = 0.6                                          # 칸 번호 새김 깊이
STUD_H = 12.0
WIN_A = (15.0, 38.0)                               # 원판 창 안·바깥 반지름
SPOKE_A, N_SPOKE_A = 9.0, 5
NUM_H, NUM_R = 3.6, 52.8                           # 칸 번호 글자 높이, 가운데 반지름
UL_GAP, UL_W = 0.9, 0.6                            # 6 과 9 밑줄: 글자 밑선에서 띄운 거리, 굵기
# 구동 바퀴
HUB_R, COL_R = 10.0, 8.0                           # 허브(테 뿌리) 반지름, 뒤판 쪽 보스 반지름
WIN_C = (16.0, R_D - RIM_T - 3.0)                  # 앞판 창 안·바깥 반지름
SPOKE_C, N_SPOKE_C = 12.0, 6
HANDLE_R, PAD_H = 30.0, 6.5                        # 손잡이 꼬치 구멍 위치(축에서 30 mm), 둘레 받침 반지름
HANDLE_LOC = 180.0                                 # 손잡이 구멍이 탭핏 반대쪽 살 위에

# 층(z)
Z_A0, Z_A1 = 1.0, 1.0 + T_A                        # 원판 1~5
Z_ST = Z_A1 + STUD_H                               # 스터드 끝 17
Z_COL0 = 1.0                                       # 구동 바퀴 보스 뒷면
Z_R0 = 7.0                                         # 테·탭핏 뒷면
Z_P0 = Z_R0 + 12.0                                 # 앞판 뒷면 19
Z_P1 = Z_P0 + 4.0                                  # 앞판 앞면 23
RING_T = 2.0
Z_RING_A = (Z_A1 + 0.5, Z_A1 + 0.5 + RING_T)       # 5.5~7.5
Z_RING_C = (Z_P1 + 0.5, Z_P1 + 0.5 + RING_T)       # 23.5~25.5
SK_BACK = 2.0
SK_A_LEN, SK_C_LEN, HANDLE_LEN = 20, 35, 35
SK_A_Z = (-BOARD_T - SK_BACK, SK_A_LEN - BOARD_T - SK_BACK)     # (-8, 12)
SK_C_Z = (-BOARD_T - SK_BACK, SK_C_LEN - BOARD_T - SK_BACK)     # (-8, 27)
HOLE_FLOOR = 1.0                                   # 손잡이 구멍 바닥(막힌 쪽) 두께
HANDLE_Z0 = Z_R0 + HOLE_FLOOR                      # 손잡이 꼬치 뒤끝 = 손잡이 기둥 구멍 바닥 8
HANDLE_GRIP = Z_P1 - HANDLE_Z0                     # 꼬치가 구멍에 물리는 깊이 15(기둥 11 + 앞판 4)
CHI_ASM = 90.0                                     # 그림·조립 단계에서 쓰는 구동 각(탭핏이 위를 봄, 원판은 쉬는 자세)


# ═════════════════ 움직임(구동 바퀴 좌표에서 푼다) ═════════════════
# chi = 구동 바퀴 탭핏 방향각(도, 반시계, 180° 일 때 탭핏이 A 를 향함). a = 원판이 시계로 돈 각(도).
# 구동 바퀴에서 본 스터드 k 의 자리: A 가운데(−DIST + dx, dy) + RING·(cos(36k − a), sin(36k − a)) 를 −chi 만큼 돌린 것.
@lru_cache(None)
def tappet_poly():
    beta = math.asin(TIP_H / TAP_R)
    pts = [(BASE_R, -BASE_H)]
    for k in range(7):
        b = -beta + 2 * beta * k / 6
        pts.append((TAP_R * math.cos(b), TAP_R * math.sin(b)))
    pts.append((BASE_R, BASE_H))
    return Polygon(pts)


@lru_cache(None)
def rim_poly():
    ring = Point(0, 0).buffer(R_D, 256).difference(Point(0, 0).buffer(R_D - RIM_T, 256))
    wedge = Polygon([(0, 0), (2 * R_D, 2 * R_D * math.tan(GAP * DEG)), (2 * R_D, -2 * R_D * math.tan(GAP * DEG))])
    rim = ring.difference(wedge)
    # 테 끝 바깥 모서리를 비탈로 깎아, 탭핏을 떠난 스터드가 테 바깥면 위로 부드럽게 올라타게
    dth = RAMP_L / R_D
    for sg in (1, -1):
        pts = [((R_D - RAMP_D) * math.cos(sg * GAP * DEG), (R_D - RAMP_D) * math.sin(sg * GAP * DEG)),
               (R_D * math.cos(sg * (GAP * DEG + dth)), R_D * math.sin(sg * (GAP * DEG + dth))),
               ((R_D + 3) * math.cos(sg * (GAP * DEG + dth)), (R_D + 3) * math.sin(sg * (GAP * DEG + dth))),
               ((R_D + 3) * math.cos(sg * GAP * DEG), (R_D + 3) * math.sin(sg * GAP * DEG))]
        rim = rim.difference(Polygon(pts))
    return rim


@lru_cache(None)
def rim_end_lines():
    return [LineString([((R_D - RIM_T) * math.cos(s * GAP * DEG), (R_D - RIM_T) * math.sin(s * GAP * DEG)),
                        (R_D * math.cos(s * GAP * DEG), R_D * math.sin(s * GAP * DEG))]) for s in (1, -1)]


@lru_cache(None)
def obstacle_poly():
    return unary_union([tappet_poly(), rim_poly()])


def studs_c(chi, a, dx=0.0, dy=0.0):
    c, s = math.cos(-chi * DEG), math.sin(-chi * DEG)
    out = []
    for k in range(N_ST):
        ang = (STEP * k - a) * DEG
        x, y = -DIST + dx + RING * math.cos(ang), dy + RING * math.sin(ang)
        out.append((x * c - y * s, x * s + y * c))
    return out


def clr_obs(chi, a, dx=0.0, dy=0.0):
    O = obstacle_poly()
    return min(O.distance(Point(p)) for p in studs_c(chi, a, dx, dy)) - SR


def clr_tap(chi, a, dx=0.0, dy=0.0):
    T = tappet_poly()
    return min(T.distance(Point(p)) for p in studs_c(chi, a, dx, dy)) - SR


def clr_rim(chi, a, dx=0.0, dy=0.0):
    R = rim_poly()
    return min(R.distance(Point(p)) for p in studs_c(chi, a, dx, dy)) - SR


def track(chi0, chi1, step=0.5, a0=0.0, dx=0.0, dy=0.0):
    """chi0 → chi1 로 구동 바퀴를 돌리며, 탭핏·테 끝 비탈이 스터드를 밀어 낸 원판 각(닿은 만큼만 앞으로). [(chi, a)]"""
    a, out = a0, []
    for i in range(int(round((chi1 - chi0) / step)) + 1):
        chi = chi0 + i * step
        if clr_obs(chi, a, dx, dy) < -1e-4:
            lo = hi = a
            while clr_obs(chi, hi, dx, dy) < 0 and hi < a + 40:
                lo, hi = hi, hi + 0.02
            for _ in range(40):
                m = (lo + hi) / 2
                if clr_obs(chi, m, dx, dy) < 0:
                    lo = m
                else:
                    hi = m
            a = hi
        out.append((chi, a))
    return out


@lru_cache(None)
def table():
    """한 바퀴(0.1° 간격) 원판 각: 쉬는 자리 0 에서 시작"""
    return tuple(track(0.0, 360.0, 0.1, 0.0))


def a_of(chi):
    """첫 바퀴의 원판 각(도, 0 ~ 36). 그림·조립 단계의 자세용"""
    t = table()
    i = max(0, min(len(t) - 1, int(round((chi % 360.0 - 0.0) / 0.1))))
    return t[i][1]


def rest_interval(dx=0.0, dy=0.0, chi=0.0):
    """쉬는 동안(테가 잠글 때) 원판이 테·탭핏에 안 닿고 돌 수 있는 각 범위(도, 이상 자리 0 기준). 없으면 None"""
    def ok(a):
        return clr_obs(chi, a, dx, dy) >= 0
    grid = [i * 0.01 - 4.0 for i in range(801)]
    feas = [a for a in grid if ok(a)]
    if not feas:
        return None
    lo, hi = min(feas), max(feas)
    for edge, sg in ((lo, -1), (hi, 1)):
        a, b = edge, edge + sg * 0.01
        for _ in range(30):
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
    """스터드 원판(앞에서 본 모양, 스터드 k 는 +x 에서 36k° 반시계): 원판 − 꼬치 구멍 − 창"""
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


def drv_plate_plan():
    """구동 바퀴 앞판(앞에서 본 모양, 탭핏·틈 방향 = +x): 원판 − 창 − 꼬치 구멍 − 손잡이 꼬치 구멍"""
    spokes = unary_union([LineString([(0, 0), (2 * R_D * math.cos(math.radians(360.0 * k / N_SPOKE_C)), 2 * R_D * math.sin(math.radians(360.0 * k / N_SPOKE_C)))]).buffer(SPOKE_C / 2, cap_style=2)
                          for k in range(N_SPOKE_C)])
    hp = (HANDLE_R * math.cos(HANDLE_LOC * DEG), HANDLE_R * math.sin(HANDLE_LOC * DEG))
    pad = Point(*hp).buffer(PAD_H, 48)
    win = Point(0, 0).buffer(WIN_C[1], 128).difference(Point(0, 0).buffer(WIN_C[0], 96)).difference(spokes).difference(pad)
    return Point(0, 0).buffer(R_D, 256).difference(_rounded(win, 1.5)).difference(K.turn_hole()).difference(K.fit_hole(*hp))


def handle_local():
    return (HANDLE_R * math.cos(HANDLE_LOC * DEG), HANDLE_R * math.sin(HANDLE_LOC * DEG))


def drv_rim_plan(hole=True):
    """테 + 탭핏 + 허브 + 손잡이 기둥(앞판 뒤로 선 부분) − 꼬치 구멍(− 손잡이 구멍: hole=True). 손잡이 구멍은 앞판에서 뒤로 8 mm 가 아니라 바닥 1 mm 만 남기고 뚫려요"""
    hp = handle_local()
    g = unary_union([rim_poly(), tappet_poly(), Point(0, 0).buffer(HUB_R, 64), Point(*hp).buffer(PAD_H, 48)]).difference(K.turn_hole())
    return g.difference(K.fit_hole(*hp)) if hole else g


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
    """조립 자세(구동 바퀴 가운데가 원점, 탭핏 +x): 보스 1~7, 테·탭핏·손잡이 기둥 7~19, 앞판 19~23"""
    body = K.layers([(boss_plan(), Z_COL0, Z_R0 + 0.01), (drv_rim_plan(False), Z_R0, Z_P0 + 0.01), (drv_plate_plan(), Z_P0, Z_P1)])
    hx, hy = handle_local()
    # 손잡이 구멍은 바닥(Z_R0 ~ HANDLE_Z0)만 남기고 앞에서 판다. 바닥 윗면이 꼬치 뒤끝과 정확히 같은 높이라 겹침이 없어요
    return body - K.prism(K.fit_hole(hx, hy), HANDLE_Z0, Z_P1 + 1.0)


def drv_solid():
    """뽑는 자세: 앞판 앞면이 바닥, 테·탭핏·보스가 위로 서요(바깥 지름 쪽 y 를 뒤집어 돌려 눕힌 것)"""
    return drv_asm_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_P1))


def disc_asm(a):
    """조립 좌표의 스터드 원판(시계로 a 도 돌림)"""
    return disc_asm_local().rotate((0.0, 0.0, -a)).translate((A_XY[0], A_XY[1], 0.0))


def drv_asm(chi):
    return drv_asm_local().rotate((0.0, 0.0, chi)).translate((C_XY[0], C_XY[1], 0.0))


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def handle_pt(chi):
    lx, ly = handle_local()
    c, s = math.cos(chi * DEG), math.sin(chi * DEG)
    return (C_XY[0] + lx * c - ly * s, C_XY[1] + lx * s + ly * c)


def handle_solid(chi):
    hx, hy = handle_pt(chi)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z0 + HANDLE_LEN)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="070-disc.stl", label="스터드 원판(스터드 10개, 칸 번호 새김)", count=1, make=disc_solid,
         pose="원판 뒷면(번호 없는 쪽)이 아래, 스터드가 위로 서게 뽑아요. 서포트 없음"),
    dict(file="070-driver.stl", label="구동 바퀴(앞판 + 테 + 탭핏 + 보스, 한 몸)", count=1, make=drv_solid,
         pose="앞판 앞면(손잡이 꼬치를 꽂는 쪽)이 아래, 테·탭핏·손잡이 기둥·보스가 위로 서게 뽑아요. 서포트 없음(손잡이 구멍 맨 안쪽 1 mm 바닥은 허공에 걸쳐 놓이는 짧은 다리라 서포트 없이 이어져요)"),
]
SKEWERS = [
    dict(len=SK_A_LEN, count=1, use="스터드 원판 축(뒤로 2 mm, 앞에 얇은 고리)", at=[HOLE_A]),
    dict(len=SK_C_LEN, count=1, use="구동 바퀴 축(뒤로 2 mm, 앞에 얇은 고리)", at=[HOLE_C]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(구동 바퀴 앞판의 손잡이 구멍에 끝까지 꽂아요. 구멍이 바퀴 속 기둥까지 이어져 15 mm 가 물려요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

GUIDE = dict(
    principle="스터드 원판에는 짧은 기둥(스터드)이 10개 서 있어요. 구동 바퀴는 가장자리를 따라 얇은 벽(테)이 서 있고, 한 곳이 끊겨 틈이 있어요. 틈 가운데에는 쐐기 모양 밀개(탭핏)가 있어요. "
              "대부분의 시간은 테가 양옆 스터드 둘을 받쳐서 원판이 거의 꼼짝 못 해요(아주 조금은 놀 수 있어요). 탭핏이 원판 쪽으로 오면 틈 안의 스터드 하나를 밀어 내보내고, 그 사이 다음 스터드가 틈으로 들어와요. "
              "구동 바퀴가 한 바퀴 돌 때 원판은 스터드 한 칸(36°)만 돌고 다시 잠겨요. 그래서 구동 바퀴 10바퀴에 원판 1바퀴예요. "
              "(말 풀이: 간헐 = 쉬었다가 조금씩 도는 움직임, 스터드 = 판 위에 세운 짧은 기둥, 테 = 구동 바퀴 가장자리에 선 얇은 벽, 탭핏 = 틈 가운데에서 스터드를 미는 쐐기, 보스 = 바퀴 뒤쪽의 굵은 통.)",
    steps=[
        f"꼬치를 {SK_A_LEN} mm 1개, {SK_C_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {HOLE_A} 구멍에 {SK_A_LEN} mm 꼬치를, {HOLE_C} 구멍에 {SK_C_LEN} mm 꼬치를 꼭 끼워요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"스터드 원판을 스터드가 앞으로 오게 {HOLE_A} 꼬치에 끼워요. 뒤판 쪽으로 밀어 넣으면 가볍게 돌아야 해요.",
        f"{HOLE_A} 꼬치 앞에 얇은 고리 1개를 밀어 넣어요. 원판과 0.5 mm 띄워요.",
        f"구동 바퀴를 {HOLE_C} 꼬치에 끼워요. 틈과 탭핏이 위를 보게 하고, 스터드 하나가 테 안에 들어가게 맞춰 밀어 넣어요.",
        f"{HOLE_C} 꼬치 앞에 얇은 고리 1개를 밀어 넣어요. 앞판과 0.5 mm 띄워요.",
        f"{HANDLE_LEN} mm 꼬치를 구동 바퀴 앞판의 손잡이 구멍(축에서 {HANDLE_R:g} mm)에 앞에서 끝까지 꽂아요. 구멍은 바퀴 속 손잡이 기둥(앞판 뒤에 세운 굵은 기둥)까지 이어져 있어서 꼬치가 {HANDLE_GRIP:g} mm 깊이 들어가 단단히 서고, 앞으로 {HANDLE_LEN - HANDLE_GRIP:g} mm 나와요.",
        "손잡이를 잡고 구동 바퀴를 반시계로 한 바퀴씩 돌려요. 한 바퀴에 원판이 한 칸(번호 하나)만 돌아요. 원판 번호 6 과 9 는 거꾸로 보면 같아 보여서 숫자 아래에 줄을 그었어요.",
    ],
    ask=["구동 바퀴를 한 바퀴 돌릴 때 원판은 몇 도 돌까요? 원판이 한 바퀴 돌려면 구동 바퀴를 몇 바퀴 돌려야 할까요? 원판의 칸 번호로 세어 봐요.",
         "탭핏이 스터드를 밀지 않는 동안 원판을 손가락으로 돌려 보아요. 얼마나 움직이고 왜 더 못 돌까요? 테가 없으면 어떻게 될까요?"],
    simplify=[
        f"두 축 사이를 3D 모델의 {MODEL_DIST:g} mm 에서 {DIST:g} mm 로 늘려 구멍 9칸(F8 과 O8)에 맞췄어요. 원판 축은 모델 자리보다 5 mm 쯤, 구동 바퀴 축은 4 mm 쯤 옮긴 구멍이에요. "
        f"스터드 링 반지름도 {MODEL_RING:g} mm 에서 {RING:g} mm 로 같은 비율로 키웠어요. 스터드 10개·한 바퀴에 한 칸(36°)·테 틈(탭핏 가운데에서 양쪽으로 각각 34°)은 그대로예요.",
        f"스터드는 지름 {2 * SR:g} mm 출력 기둥이에요(모델은 지름 7 mm). 판 위에 높이 {STUD_H:g} mm 로 세워 서포트 없이 뽑아요.",
        f"테 바깥 반지름은 모델의 {MODEL_RIM_R:.1f} mm 에서 {R_D:.1f} mm 로 조금 늘렸어요(두 축 사이와 스터드 링을 키운 만큼 맞춘 값으로, 옆 스터드와 {CLR} mm 띄워요). 출력 오차와 꼬치 헐거움(한쪽 0.2 mm)에도 스터드가 테에 끼지 않게 한 틈이에요. 탭핏 끝도 0.3 mm 짧게 하고 테 끝은 비탈로 깎아, 쉬는 스터드 곁을 안 긁고 지나가요. "
        "그래서 잠긴 동안 원판이 1° 쯤 놀 수 있어요(모델은 0°).",
        "구동 바퀴 앞판은 모델에서 반투명 판이에요. 여기서는 바퀴살 6개와 창으로 속을 비웠고(살 두께 12 mm), 테·탭핏은 앞판에 한 몸으로 붙어 있어요. 스터드 원판도 바퀴살 5개와 창을 냈어요.",
        "모델의 이름표·회전 화살표는 없어요. 손으로 돌릴 손잡이 꼬치(구동 바퀴 앞판, 축에서 30 mm)를 더했어요. 꼬치가 5 mm 보다 더 깊이 물리도록 앞판 뒤에 손잡이 기둥(지름 13 mm)을 세웠어요. 구동 바퀴만 돌리고, 원판은 탭핏이 밀어서 돌아요.",
        "모델은 축에 바퀴가 끼어 돌아요. 여기서는 꼬치가 뒤판에 꼭 끼어 멈춰 있고 두 부품이 그 둘레를 돌아요(한쪽 0.2 mm 헐거움). 이 헐거움을 넣고도 겹치지 않게 틈을 정했어요.",
    ],
    note="원판은 뒷면을 바닥에 놓고 스터드가 위로 서게, 구동 바퀴는 앞판 앞면을 바닥에 놓고 테·탭핏이 위로 서게 뽑아요(서포트 없음). "
         "스터드·테·탭핏은 옆으로 힘을 받으니 벽 3겹 이상, 채움 20% 이상을 권해요. 스터드와 탭핏이 닿는 면을 사포로 매끈하게 하면 더 잘 돌아요. "
         "원판 앞면의 번호는 0.6 mm 깊이로 새겨졌어요. 둘 다 지름 112 mm 라서 256 mm 출력판에 넉넉히 들어가요.",
)


# ═════════════════ 그림 ═════════════════
def _rot(g, deg, c):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), *c)


def _disc_front(a):
    return _rot(disc_plan(), -a, A_XY)


def _studs_front(a):
    return [_rot(c, -a, A_XY) for c in stud_circles()]


def _nums_front(a):
    return _rot(numbers_plan(), -a, A_XY)


def _drv_plate_front(chi):
    return _rot(drv_plate_plan(), chi, C_XY)


def _drv_rim_front(chi):
    return _rot(drv_rim_plan(), chi, C_XY)


def _tap_front(chi):
    return _rot(tappet_poly(), chi, C_XY)


def _handle_c(chi):
    return Point(*handle_pt(chi)).buffer(K.SKEWER_D / 2, 32)


def _scene(f, chi, a, title):
    f.board(cols=("A", "T"), rows=(3, 14))
    f.printed(_disc_front(a), 0.8)
    f.path(_nums_front(a), "#7c2d12", "none", 0, 0.95)
    for c in _studs_front(a):
        f.path(c, "#fde7c8", "#9a3412", 1.3)
    f.printed(_drv_plate_front(chi), 0.3, "hp", 0.9)
    f.printed(_drv_rim_front(chi), 0.9, "hp", 1.1)
    f.path(_tap_front(chi), "none", "#7c2d12", 1.6)
    f.path(_handle_c(chi), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(A_XY[0], A_XY[1], HOLE_A, dy=-9.5)
    f.skewer_end(C_XY[0], C_XY[1], HOLE_C, dy=-9.5)
    f.arc_arrow(C_XY[0], C_XY[1], R_D + 5.0, 35, 85)
    f.arc_arrow(A_XY[0], A_XY[1], R_A + 4.0, 145, 95)
    f.text(A_XY[0], 22.0, "스터드 원판(시계로 돌아요)", "t")
    f.text(C_XY[0], 22.0, "구동 바퀴(반시계로 돌려요)", "t")
    X, _ = f.xy(0, 0)
    f.text(X, f.xy(0, 158)[1] - 24, title, "t", px=True)


def _side(f, ox, oy, sc, which):
    """옆모습(가로 = 앞으로 z, 세로 = 위로, 축 자리 = 0). 구동 바퀴는 탭핏 쪽이 위(+), 손잡이 쪽이 아래(−)"""
    f.at(ox, oy, sc)
    lo, hi = -R_A - 4, R_A + 4
    f.path(box(-BOARD_T, lo, 0, hi), "#e8d3b0", "#9a7b4f", 1.2)
    if which == "A":
        f.printed(box(Z_A0, -R_A, Z_A1, R_A), 0.9)
        for yy in (RING, -RING):
            f.printed(box(Z_A1, yy - SR, Z_ST, yy + SR), 1.0, "hp2", 1.0)
        f.printed(box(Z_RING_A[0], -K.RING_OD / 2, Z_RING_A[1], K.RING_OD / 2), 1.0, sw=0.9)
        f.path(box(SK_A_Z[0], -K.SKEWER_D / 2, SK_A_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    else:
        f.printed(box(Z_P0, -R_D, Z_P1, R_D), 0.9)
        f.printed(box(Z_COL0, -COL_R, Z_R0, COL_R), 0.9)
        f.printed(box(Z_R0, -R_D, Z_P0, -(R_D - RIM_T)), 1.0, "hp2", 1.0)
        f.printed(box(Z_R0, -HUB_R, Z_P0, HUB_R), 0.9)
        f.printed(box(Z_R0, BASE_R, Z_P0, TAP_R), 1.0, "hp2", 1.0)
        f.printed(box(Z_RING_C[0], -K.RING_OD / 2, Z_RING_C[1], K.RING_OD / 2), 1.0, sw=0.9)
        f.path(box(SK_C_Z[0], -K.SKEWER_D / 2, SK_C_Z[1], K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
        f.printed(box(Z_R0, -HANDLE_R - PAD_H, Z_P0, -HANDLE_R + PAD_H), 1.0, "hp2", 1.0)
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
    _scene(f, chi2, a_of(chi2), f"다시 잠긴 모습(구동 {chi2:g}°, 원판 {a_of(chi2):.0f}° = 한 칸)")
    base = oy - sc * 22 + 36
    f.text(20, base, "주황 빗금 = 출력 부품(구동 바퀴 앞판은 옅게 비쳐요), 동그란 점 = 스터드, 짙은 글자 = 원판에 새긴 칸 번호, 파란 글자 = 꼬치를 꽂는 구멍 이름.", "s", "start", px=True)
    f.text(20, base + 18, f"테(구동 바퀴 가장자리 벽)가 양옆 스터드를 받쳐 원판을 잠가요. 탭핏(검은 갈색 테두리 쐐기)이 테 틈 안의 스터드를 밀어 내보내고, 다음 스터드가 틈으로 들어와요.", "s", "start", px=True)
    f.text(20, base + 36, f"두 축 사이 {DIST:g} mm = 구멍 9칸({HOLE_A} 과 {HOLE_C}). 구동 바퀴 한 바퀴에 원판은 {STEP:g}° = 번호 한 칸, 구동 10바퀴에 원판 1바퀴예요.", "s", "start", px=True)
    top = base + 70
    f.text(20, top, "옆모습: 축 자리를 지나는 자름면 (왼쪽이 뒤판, 가로는 앞으로 나온 거리)", "h", "start", px=True)
    sv = 3.0
    oy2 = top + 30 + sv * (R_A + 4)
    _side(f, 60 + sv * BOARD_T, oy2, sv, "A")
    f.at(60 + sv * BOARD_T, oy2, sv)
    f.text(-BOARD_T, R_A + 8, "스터드 원판", "t", "start")
    f.text(Z_ST + 1.5, RING, "스터드 12", "s", "start")
    f.text(Z_A1 / 2 + 0.5, -R_A - 7, f"원판 {T_A:g}", "s")
    f.text(Z_RING_A[1] + 2, -K.RING_OD / 2 - 3, "고리 2", "s", "start")
    f.text(SK_A_Z[1] + 1.5, 1.5, f"꼬치 {SK_A_LEN} mm", "s", "start")
    _side(f, 560 + sv * BOARD_T, oy2, sv, "C")
    f.at(560 + sv * BOARD_T, oy2, sv)
    f.text(-BOARD_T, R_A + 8, "구동 바퀴(탭핏이 위, 손잡이가 아래)", "t", "start")
    f.text(Z_P1 + 1.5, R_D - 3, f"앞판 {Z_P1 - Z_P0:g}", "s", "start")
    f.text((Z_R0 + Z_P0) / 2 + 3, (BASE_R + TAP_R) / 2, f"탭핏 높이 {Z_P0 - Z_R0:g}", "s", "start")
    f.text(Z_P0 + 3, -(R_D - RIM_T / 2) + 2, "테", "s", "start")
    f.text(Z_COL0 + 1, COL_R + 3, "보스", "s", "start")
    f.text(Z_RING_C[1] + 2, -K.RING_OD / 2 - 3, "고리 2", "s", "start")
    f.text(SK_C_Z[1] + 1.5, 1.5, f"꼬치 {SK_C_LEN} mm", "s", "start")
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
    f.printed(drv_plate_plan(), 0.4)
    f.printed(drv_rim_plan(), 0.95, "hp2", 1.1)
    hx, hy = handle_local()
    f.dimension(-R_D, -R_D - 7, R_D, -R_D - 7, f"지름 {2 * R_D:.0f}", (0, 14))
    f.label(TAP_R * 0.7, 0, R_D + 6, R_D * 0.3, f"탭핏 끝 폭 {2 * TIP_H:g}", "start")
    f.label((R_D - RIM_T / 2) * math.cos(math.radians(120)), (R_D - RIM_T / 2) * math.sin(math.radians(120)), R_D + 6, R_D * 0.85, f"테 두께 {RIM_T:g}", "start")
    f.label((R_D - RIM_T / 2) * math.cos(math.radians(GAP)), (R_D - RIM_T / 2) * math.sin(math.radians(GAP)), R_D + 6, R_D * 0.6, f"틈 반각 {GAP:g}°", "start")
    f.label(hx, hy, -R_D - 4, R_D * 0.55, "손잡이 꼬치 구멍", "end")
    f.label(0, 0, -R_D - 4, -R_D * 0.45, f"꼬치 구멍 Ø{K.TURN_D:g}", "end")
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
    a0 = 0.0
    disc = [_disc_front(a0)] + _studs_front(a0)
    plate, rim = _drv_plate_front(CHI_ASM), _drv_rim_front(CHI_ASM)
    ringa = Point(*A_XY).buffer(K.RING_OD / 2 - 0.2, 48)
    ringc = Point(*C_XY).buffer(K.RING_OD / 2 - 0.2, 48)
    hc = _handle_c(CHI_ASM)
    base = box(-107, 5.5, 107, K.BASE_TOP)
    ax = [("뒤판", BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치를 {SK_A_LEN} mm 1개, {SK_C_LEN} mm 1개, {HANDLE_LEN} mm 1개로 잘라요. 고리 얇은 것 2개를 준비해요.", old=[base]),
        dict(cap=f"{HOLE_A} 구멍에 {SK_A_LEN} mm, {HOLE_C} 구멍에 {SK_C_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             old=[base], sk=[HOLE_A, HOLE_C], stack=ax + [("앞으로 12 / 27", 27, "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"스터드 원판을 스터드가 앞으로 오게 {HOLE_A} 꼬치에 끼워요. 가볍게 돌아야 해요.",
             new=disc, old=[base], sk_old=[HOLE_A, HOLE_C],
             stack=ax + [("", 1, "gap"), (f"원판 {T_A:g}", T_A, "new"), (f"스터드 {STUD_H:g}", STUD_H, "new")], stack_title="스터드 원판 옆모습"),
        dict(cap=f"{HOLE_A} 꼬치 앞에 얇은 고리를 밀어 넣어요. 원판과 0.5 mm 띄워요.",
             new=[ringa], old=[base] + disc, sk_old=[HOLE_A, HOLE_C],
             stack=ax + [("", 1, "gap"), ("원판 4", T_A, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title="원판과 고리 옆모습"),
        dict(cap=f"구동 바퀴를 틈과 탭핏이 위를 보게 해서 {HOLE_C} 꼬치에 끼워요. 스터드 하나가 테 안에 들어와요.",
             new=[plate, rim], old=[base] + disc + [ringa], sk_old=[HOLE_A, HOLE_C],
             stack=ax + [("", 1, "gap"), ("보스 6", Z_R0 - Z_COL0, "new"), ("테·탭핏 12", Z_P0 - Z_R0, "new"), ("앞판 4", Z_P1 - Z_P0, "new")], stack_title="구동 바퀴 옆모습"),
        dict(cap=f"{HOLE_C} 꼬치 앞에 얇은 고리를 밀어 넣어요. 앞판과 0.5 mm 띄워요.",
             new=[ringc], old=[base] + disc + [ringa, plate, rim], sk_old=[HOLE_A, HOLE_C],
             stack=[("앞판", Z_P1 - Z_P0, "old"), ("", 0.5, "gap"), ("고리 2", RING_T, "new")], stack_title="앞판과 고리 옆모습", rod=False),
        dict(cap=f"{HANDLE_LEN} mm 꼬치를 앞판 손잡이 구멍(축에서 {HANDLE_R:g} mm)에 앞에서 끝까지 꽂아요. 구멍 바닥에 닿으면 멈춰요.",
             new=[hc.buffer(0.4)], old=[base] + disc + [ringa, plate, rim, ringc], sk_old=[HOLE_A, HOLE_C],
             stack=[("구멍 바닥", HOLE_FLOOR, "old"), (f"기둥 {Z_P0 - HANDLE_Z0:g}", Z_P0 - HANDLE_Z0, "old"), ("앞판", Z_P1 - Z_P0, "old"), (f"앞으로 {HANDLE_LEN - HANDLE_GRIP:g}", HANDLE_LEN - HANDLE_GRIP, "new")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="손잡이를 잡고 구동 바퀴를 반시계로 돌려요. 한 바퀴에 원판이 한 칸만 시계로 돌아요.",
             old=[base] + disc + [ringa, plate, rim, ringc, hc], sk_old=[HOLE_A, HOLE_C],
             spin=[(C_XY[0], C_XY[1], R_D + 4, 35, 95), (A_XY[0], A_XY[1], R_A + 4, 145, 95)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "T"), rows=(3, 14), turn=0, per_row=3, pw=330,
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
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: {SK_A_LEN} mm, {SK_C_LEN} mm, {HANDLE_LEN} mm 각각 1개예요.", add=[]),
            dict(text=f"{HOLE_A} 구멍에 {SK_A_LEN} mm 꼬치를, {HOLE_C} 구멍에 {SK_C_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SK_A_LEN, at=HOLE_A, solid=sk_solid(*A_XY, *SK_A_Z)),
                      dict(kind="skewer", len=SK_C_LEN, at=HOLE_C, solid=sk_solid(*C_XY, *SK_C_Z))]),
            dict(text=f"스터드 원판을 스터드가 앞으로 오게 {HOLE_A} 꼬치에 끼워요. 뒤판 쪽으로 밀어 넣어요. 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="070-disc.stl", solid=disc_asm(0.0))]),
            dict(text=f"{HOLE_A} 꼬치 앞에 얇은 고리(2 mm)를 밀어 넣어요. 원판과 0.5 mm 띄워요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*A_XY, Z_RING_A[0]))]),
            dict(text=f"구동 바퀴를 틈과 탭핏이 위를 보게 해서 {HOLE_C} 꼬치에 끼워요. 스터드 하나가 테 안에 들어오게 맞춰 밀어 넣어요.",
                 add=[dict(kind="print", file="070-driver.stl", solid=drv_asm(chi))]),
            dict(text=f"{HOLE_C} 꼬치 앞에 얇은 고리(2 mm)를 밀어 넣어요. 앞판과 0.5 mm 띄워요.",
                 add=[dict(kind="ring", t=2, solid=ring_solid(*C_XY, Z_RING_C[0]))]),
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
    """첫 바퀴 표에서: 탭핏이 미는 구간(첫·끝 구동각), 탭핏이 다 민 뒤 원판 각, 테 끝 비탈이 마무리로 더 민 각"""
    t = table()
    a0 = t[0][1]
    first = next(c for c, a in t if a > a0 + 1e-3)
    plat = dict((round(c, 1), a) for c, a in t)[220.0]
    last = [c for c, a in t if a < plat - 1e-3][-1] + 0.1
    return first, last, plat, t[-1][1] - plat


def _area_max(res, dx=0.0, dy=0.0):
    """원판 각 경로 res 를 따라, 스터드 원 모양과 구동 바퀴 테·탭핏·허브 평면 모양이 겹친 넓이 최대(mm²). 구동 바퀴 좌표"""
    drv = drv_rim_plan()
    worst = 0.0
    for c, a in res:
        for p in studs_c(c, a, dx, dy):
            if math.hypot(*p) > R_D - RIM_T - SR - 1.0:
                worst = max(worst, Point(p).buffer(SR, 64).intersection(drv).area)
    return worst


def check():
    rows = []
    # 1 축 자리·축 사이 거리
    names = [K.name_of(*A_XY), K.name_of(*C_XY)]
    rows.append(K.row("축 자리가 뒤판 구멍 위, 두 축은 같은 높이", names == [HOLE_A, HOLE_C] and abs(A_XY[1] - C_XY[1]) < 1e-9,
                      f"스터드 원판 {HOLE_A}, 구동 바퀴 {HOLE_C} (3D 모델 ({MODEL_A[0]:g}, {MODEL_A[1]:g}) · ({MODEL_C[0]:g}, {MODEL_C[1]:g}) 에서 가장 가까운 구멍으로 옮김)"))
    rows.append(K.row("축 사이 거리 90 mm = 구멍 9칸, 스터드 링은 같은 비율로 키움", abs(DIST - 90.0) < 1e-9 and abs(DIST - 9 * K.PITCH) < 1e-9 and abs(RING / MODEL_RING - DIST / MODEL_DIST) < 0.002,
                      f"축 사이 {DIST:g} mm(모델 {MODEL_DIST:g}), 스터드 링 반지름 {RING:g} mm(모델 {MODEL_RING:g}, 비 {RING / MODEL_RING:.4f} = {DIST / MODEL_DIST:.4f})"))
    rows.append(K.row("스터드 10개, 한 칸 36°, 테 틈 ±34°(3D 모델과 같음)", N_ST == 10 and abs(STEP - 36.0) < 1e-9 and GAP == MODEL_GAP and 2 * SR >= 4.0 and abs(SR - MODEL_STUD_R) < 1e-9,
                      f"스터드 {N_ST}개, 지름 {2 * SR:g} mm(4 mm 이상), 틈 반각 {GAP:g}°"))
    # 2 한 바퀴에 원판이 도는 각(둘째·셋째 바퀴에서 늘어난 양)
    cyc = _cycles()
    idx = {round(c, 1): a for c, a in cyc}
    inc = [idx[720.0] - idx[360.0], idx[1080.0] - idx[720.0]]
    mono = all(cyc[i + 1][1] >= cyc[i][1] - 1e-9 for i in range(len(cyc) - 1))
    rows.append(K.row("구동 바퀴 한 바퀴에 원판은 36.00°(번호 한 칸), 10바퀴에 한 바퀴(360°), 뒤로는 안 돎", all(abs(v - STEP) < 0.01 for v in inc) and mono,
                      f"구동 바퀴 3바퀴를 0.5° 간격으로 돌려 재었어요. 둘째·셋째 바퀴에서 원판이 {inc[0]:.3f}°, {inc[1]:.3f}° 돌았고(탭핏·테 끝이 스터드를 밀어 낸 만큼), 구동 : 원판 = 10 : 1"))
    first, last, plat, nudge = _push_window()
    push, lock = last - first, 360.0 - (last - first)
    rows.append(K.row("탭핏이 미는 동안 약 32°(3D 모델 171.5° ~ 203.75°), 나머지 약 328° 는 잠겨 서 있음", abs(first - MODEL_PUSH[0]) <= 1.0 and abs(last - MODEL_PUSH[1]) <= 1.0 and 30.0 <= push <= 36.0 and nudge <= 0.6,
                      f"구동 {first:.1f}° ~ {last:.1f}° 에서 탭핏이 스터드를 밀어요(미는 각 {push:.1f}°, 구동 한 바퀴의 {100 * push / 360:.0f}%, 그동안 원판 {plat:.1f}° 돌아요). 그 뒤 테 끝 비탈이 {nudge:.2f}° 를 마저 밀어 36° 를 채우고, 나머지 {lock:.1f}° 는 테가 잠가서 원판이 서 있어요"))
    # 3 잠긴 동안 노는 각
    iv = rest_interval()
    play = (iv[1] - iv[0]) if iv else None
    rows.append(K.row("잠긴 동안 원판이 놀 수 있는 각 0.3° ~ 2° (그 너머는 양쪽 스터드가 테에 막힘)", iv is not None and 0.3 <= play <= 2.0,
                      f"테 바깥면과 옆 스터드 사이 틈 {CLR} mm → 원판을 손으로 흔들면 {iv[0]:.2f}° ~ {iv[1]:.2f}°, 모두 {play:.2f}° 놀아요" if iv else "잠긴 자리 없음"))
    # 4 한 바퀴 전체 겹침 0 (0.5° 간격, 쉬는 자리 양 끝에서 출발, 실제 평면 모양끼리 넓이로)
    worst_a, worst_o, worst_t, ends = 0.0, 9e9, 9e9, []
    for a0 in ((iv[0] + 0.002, iv[1] - 0.002) if iv else ()):
        res = track(0.0, 360.0, 0.5, a0)
        worst_a = max(worst_a, _area_max(res))
        worst_o = min(worst_o, min(clr_obs(c, a) for c, a in res))
        worst_t = min(worst_t, min(clr_tap(c, a) for c, a in res if c < first - 2.0))
        ends.append(res[-1][1])
    rows.append(K.row("구동 바퀴 한 바퀴(0.5° 간격 720곳) 스터드 10개 모양이 테·탭핏·허브 모양과 겹침 0", worst_a < 0.05 and worst_o >= -0.01 and worst_t >= 0.2 and iv is not None,
                      f"원판을 잠긴 자리 양 끝에서 출발시켜 쟀어요. 겹친 넓이 최대 {worst_a:.4f} mm², 가장 가까운 틈 {worst_o:.3f} mm(0 은 밀려 닿은 순간). 탭핏이 오기 전 곁을 지나는 틈은 {worst_t:.2f} mm 라서 쉬는 스터드를 안 긁어요"))
    # 5 축이 ±0.3 mm 놀아도
    sh_a, sh_o, sh_bad, sh_end, sh_in = 0.0, 9e9, [], [], True
    for dx in (-SHIFT, 0.0, SHIFT):
        for dy in (-SHIFT, 0.0, SHIFT):
            ivs = rest_interval(dx, dy)
            if ivs is None:
                sh_bad.append((dx, dy))
                continue
            for a0 in (ivs[0] + 0.002, ivs[1] - 0.002):
                res = track(0.0, 360.0, 0.5, a0, dx, dy)
                sh_a = max(sh_a, _area_max(res, dx, dy))
                sh_o = min(sh_o, min(clr_obs(c, a, dx, dy) for c, a in res))
                sh_end.append(res[-1][1])
                sh_in = sh_in and ivs[0] + STEP - 0.01 <= res[-1][1] <= ivs[1] + STEP + 0.01
    rows.append(K.row(f"원판 축이 구동 바퀴에 대해 ±{SHIFT} mm(가로·세로·대각선 9곳) 놀아도 겹침 0, 한 칸 36° 유지", not sh_bad and sh_a < 0.05 and sh_o >= -0.01 and sh_in,
                      f"꼬치와 구멍 사이 한쪽 {PLAY:.2f} mm 헐거움보다 큰 {SHIFT} mm 로 쟀어요. 겹친 넓이 최대 {sh_a:.4f} mm², 가장 가까운 틈 {sh_o:.3f} mm, 한 바퀴 끝 원판 각 {min(sh_end):.2f}° ~ {max(sh_end):.2f}°(늘 그 축 자리의 잠긴 범위 안), 잠긴 자리가 없는 곳 {len(sh_bad)}곳"))
    # 6 들어오고 나가는 순간
    fine = track(150.0, 260.0, 0.25, 0.0)
    enter = min(min(e.distance(Point(studs_c(c, a)[1])) for e in rim_end_lines()) - SR for c, a in fine)
    enter_rim = min(rim_poly().distance(Point(studs_c(c, a)[1])) - SR for c, a in fine)
    leave_tap_end = clr_tap(*fine[int((last + 1.0 - 150.0) / 0.25)])
    rows.append(K.row("스터드가 틈으로 들어오고 나가는 순간 테 끝에 안 걸림", enter >= 2.0 and enter_rim >= 2.0 and nudge <= 0.6,
                      f"들어오는 스터드와 테 끝면 사이 가장 가까운 틈 {enter:.2f} mm(테 전체와 {enter_rim:.2f} mm). 나가는 스터드는 탭핏을 떠난 뒤 테 끝 비탈에 올라타 바깥면에 앉아요(비탈 길이 {RAMP_L:g} mm, 올라타며 원판이 {nudge:.2f}° 더 돌아요)"))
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
    thin = K.D.thin_area(unary_union([disc_plan()]).difference(Point(0, 0).buffer(0.0)), 2.0) if False else None
    t_rim, t_tap = K.D.thin_area(rim_poly(), 2.0), K.D.thin_area(tappet_poly(), 2.0)
    pad_wall = PAD_H - K.FIT_D / 2
    rows.append(K.row("살 두께 2 mm 이상(원판 창·구동 바퀴 창·꼬치 구멍·테·탭핏)", w_d >= 2.0 and w_c >= 2.0 and RIM_T >= 2.0 and 2 * TIP_H >= 2.0 and t_rim < 1.0 and t_tap < 1.0 and pad_wall >= 2.0
                      and len(K.D.polys(dp)) == 1 and len(K.D.polys(cp)) == 1 and (WIN_A[0] - K.TURN_D / 2) >= 2.0,
                      f"원판 구멍 둘레 {w_d:.1f} mm, 구동 바퀴 앞판 {w_c:.1f} mm, 테 두께 {RIM_T:g}, 탭핏 끝 폭 {2 * TIP_H:g}, 손잡이 구멍 둘레 {pad_wall:.1f} mm, 한 덩어리"))
    # 9 손잡이
    reach = HANDLE_R + K.SKEWER_D / 2
    hx_lo = C_XY[0] - reach
    rows.append(K.row("손잡이 꼬치는 축에서 18 mm 이상, 맨 앞, 구멍에 8 mm 이상 물림, 손잡는 부분이 뒤판과 12 mm 이상, 앞끝 60 mm 이내, 한 바퀴 돌아도 원판에 안 닿음",
                      HANDLE_R >= 18 and Z_P1 >= 12 and HANDLE_GRIP >= 8 and HANDLE_LEN - HANDLE_GRIP >= 15 and HANDLE_Z0 + HANDLE_LEN <= 60 and HANDLE_Z0 + HANDLE_LEN > Z_RING_C[1] + 5 and hx_lo > A_XY[0] + R_A + 1.0 and C_XY[1] - reach > K.BASE_TOP + 10,
                      f"축에서 {HANDLE_R:g} mm, 꼬치가 구멍에 물리는 깊이 {HANDLE_GRIP:g} mm(8 mm 이상: 기둥 {Z_P0 - HANDLE_Z0:g} + 앞판 {Z_P1 - Z_P0:g}), 앞으로 나온 길이 {HANDLE_LEN - HANDLE_GRIP:g} mm, 꼬치 뒤끝이 뒤판 앞으로 {HANDLE_Z0:g} mm, 앞끝 {HANDLE_Z0 + HANDLE_LEN:g} mm(고리 앞 {Z_RING_C[1]:g} mm 보다 앞), 도는 원의 왼쪽 끝 x = {hx_lo:.1f}(원판 오른쪽 끝 {A_XY[0] + R_A:.1f}), 바닥판과 {C_XY[1] - reach - K.BASE_TOP:.0f} mm"))
    # 10 층 쌓기
    ov = min(Z_ST, Z_P0) - max(Z_A1, Z_R0)
    gap1 = (Z_R0 - Z_COL0) - (Z_A1 + (Z_RING_A[0] - Z_A1))        # 구동 바퀴가 뒤로 1 mm 밀리고 원판이 앞으로 0.5 mm 밀렸을 때 원판 앞면 ↔ 테 뒷면
    gap2 = (Z_P0 - Z_COL0) - (Z_ST + (Z_RING_A[0] - Z_A1))        # 같은 때 스터드 끝 ↔ 앞판 뒷면
    rows.append(K.row("스터드와 테·탭핏이 같은 높이에서 6 mm 이상 만나고, 앞뒤로 헐거워도 안 닿음", ov >= 6.0 and gap1 >= 0.3 and gap2 >= 0.3 and Z_R0 - Z_A1 >= 1.0 and Z_P0 - Z_ST >= 1.0,
                      f"스터드(앞으로 {Z_A1:g}~{Z_ST:g} mm)와 테·탭핏({Z_R0:g}~{Z_P0:g} mm)이 {ov:g} mm 겹쳐 만나요. 고리 헐거움(원판 앞 0.5, 구동 바퀴 뒤 1.0)을 다 써도 원판 앞면↔테 {gap1:.1f} mm, 스터드 끝↔앞판 {gap2:.1f} mm"))
    gaps = {"원판 뒷면과 뒤판": Z_A0, "보스 뒷면과 뒤판": Z_COL0, "원판 앞면과 고리": Z_RING_A[0] - Z_A1, "앞판과 고리": Z_RING_C[0] - Z_P1}
    rows.append(K.row("고리·뒤판과 0.3 mm 이상 띄움(안 붙고 가볍게 돎)", min(gaps.values()) >= 0.3,
                      ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    fa, fc = SK_A_Z[1], SK_C_Z[1]
    rows.append(K.row("꼬치 길이(5 mm 단위), 고리 앞으로 1 mm 이상 나옴, 뒤판 앞으로 내민 길이(외팔) 40 mm 이내(손잡이 60 mm 이내)",
                      all(s["len"] % 5 == 0 for s in SKEWERS) and fa - Z_RING_A[1] >= 1.0 and fc - Z_RING_C[1] >= 1.0 and max(fa, fc) <= 40 and HANDLE_Z0 + HANDLE_LEN <= 60,
                      f"{SK_A_LEN} mm 꼬치 앞끝 {fa:g} mm(고리 {Z_RING_A[1]:g} 보다 {fa - Z_RING_A[1]:.1f} mm 더), {SK_C_LEN} mm 꼬치 앞끝 {fc:g} mm(고리 {Z_RING_C[1]:g} 보다 {fc - Z_RING_C[1]:.1f} mm 더), 손잡이 {HANDLE_LEN} mm 앞끝 {HANDLE_Z0 + HANDLE_LEN:g} mm"))
    rows.append(K.row("구멍 크기(도는 구멍·꼭 끼는 구멍)", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}, 한쪽 여유 {PLAY:.2f}"))
    # 11 뒤판 안
    rows.append(K.row("원판·구동 바퀴가 뒤판 안(가로·세로)·바닥판 위", A_XY[0] - R_A > K.BOARD_X[0] + 5 and C_XY[0] + R_D < K.BOARD_X[1] - 5 and C_XY[1] + R_D < K.BOARD_Y[1] - 5
                      and min(A_XY[1], C_XY[1]) - R_A > K.BASE_TOP + 5,
                      f"원판 왼쪽 끝 x = {A_XY[0] - R_A:g}, 구동 바퀴 오른쪽 끝 x = {C_XY[0] + R_D:.1f}, 위 끝 y = {C_XY[1] + R_D:.1f}, 아래 끝 y = {A_XY[1] - R_A:g}(바닥판 윗면 {K.BASE_TOP:g})"))
    # 12 STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('070-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    # 13 입체 겹침(여러 자세, 꼬치·고리·손잡이·뒤판·바닥판 포함)
    stat = dict(board=_bx(-115, 115, 3, 173, -BOARD_T, 0), base=_bx(-120, 120, 0, K.BASE_TOP, -48, 48),
                꼬치A=sk_solid(*A_XY, *SK_A_Z), 꼬치C=sk_solid(*C_XY, *SK_C_Z),
                고리A=ring_solid(*A_XY, Z_RING_A[0]), 고리C=ring_solid(*C_XY, Z_RING_C[0]))
    worst_v, where = 0.0, ""

    def upd(a, b, ma, mb, tag):
        nonlocal worst_v, where
        v = vol(ma ^ mb)
        if v > worst_v:
            worst_v, where = v, f"{a}와 {b}, {tag}"

    poses = [10.0 * k + 3.0 for k in range(36)] + [172.0 + 4.0 * k for k in range(9)]
    for chi in poses:
        a = a_of(chi)
        d, c, hd = disc_asm(a), drv_asm(chi), handle_solid(chi)
        tag = f"구동 {chi:g}°"
        upd("원판", "구동바퀴", d, c, tag)
        upd("원판", "손잡이", d, hd, tag)
        upd("구동바퀴", "손잡이", c, hd, tag)
        for nm, sm in stat.items():
            if nm in ("board", "base", "꼬치A", "고리A", "꼬치C", "고리C"):
                upd("원판", nm, d, sm, tag)
                upd("구동바퀴", nm, c, sm, tag)
                upd("손잡이", nm, hd, sm, tag)
    rows.append(K.row(f"입체 부품 겹침 0 (구동 바퀴를 {len(poses)}가지 자세로 돌리며, 꼬치·고리·손잡이·뒤판·바닥판 포함)", worst_v < 0.01,
                      f"가장 큰 겹침 {worst_v:.3f} mm³" + (f"({where})" if worst_v >= 0.01 else "") + ". 손잡이·꼬치는 따로 만들어 구멍에 들어가는지 재었어요"))
    return rows
