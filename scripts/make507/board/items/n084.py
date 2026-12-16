# 084 엔진 조속기용 이중 랙 틀(구멍판 방식) — 창의 윗변·아랫변 안쪽에 마주 보는 랙 이가 난 틀이 막대에 매달려 있고,
# 손가락 하나짜리 캠이 창 한가운데에서 계속 돌아요. 막대가 가운데 자리면 캠은 어느 랙에도 닿지 않고,
# 막대를 내리면 윗랙이 내려와 틀이 한 바퀴에 한 칸씩 왼쪽으로, 올리면 아랫랙이 올라와 오른쪽으로 가요.
# 따라 만든 3D 모델: src/mm507/models/m084.ts, 키트 src/mm507/kit/k083.ts(K84·k84State·rackFrame·fingerCam·yokeRod·wallGuide),
# 설계표: docs/mm507-sheets/084.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 원리(모델과 같음): 캠 축이 두 랙의 한가운데 → 손가락이 안 닿음. 막대 내림 → 윗랙 물림, 반시계로 도는 손가락이 위를 지나며
#   이의 곧은 면을 왼쪽으로 밀어요. 다 밀린 이는 늘 같은 자리에 남으므로 다음 바퀴에는 다음 이를 밀어 한 바퀴에 정확히 한 칸.
#   막대 올림 → 아랫랙(윗랙을 180° 돌린 것)이 물려 오른쪽으로 한 칸씩.
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 막대 오르내림 3.5 → 10 mm(구멍 간격): 막대의 세 자리 = 잠금 꼬치를 꽂는 구멍 L13(내림)·L14(가운데)·L15(올림).
#   · 이·캠을 출력·꼬치 놀음에 맞게 키움(이 간격 10 → 12, 이 높이 3.5 → 6, 가운데 틈 1.5 → 5.5, 물림 2 → 4.5), 한쪽 이 8 → 4개.
#   · 이 등(비탈)을 27° → 60° 로 세워 거꾸로 돌려도 끼지 않고 틀이 반대쪽으로 가게 함.
#   · 틀 뒤 큰 바퀴(엔진이 캠 축을 돌리던 바퀴) 대신 맨 앞 손잡이 팔(캠과 육각으로 물림).
#   · 좌우 안내 블록 대신 멍에 핀 둘이 틀 윗막대의 가로 홈을 따라 미끄러지는 것이 안내 두 곳.
# 앞뒤(z) 쌓기: 캠(손가락) 0~6.5 · 틀 0.5~6.5 · 육각 돌기 6.4~11.8 · 손잡이 팔 판 7~12, 가운데 덮개 ~16.5(육각 구멍은 뒤에서만)
#   · K5 고리 17~19(손잡이 팔 덮개를 붙잡음) · K5 꼬치 앞끝 22
#   막대: 줄기 0.5~11(틀 위), 멍에 판 7~11, 핀 1~7 · K10·K13 고리 11.5~13.5 · 꼬치 앞끝 17
#   손잡이 기둥 12~35, 손잡이 꼬치 27~57(K5 고리·꼬치 끝과 12 mm 이상 떨어지게)
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 84
NAME = "엔진 조속기용 이중 랙 틀"
MODEL = "m084"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K84, × 50 mm) ═════════════════
M_CAM = K.model_xy(0.0, 1.45)          # 캠 축 (0, 72.5)
M_P = 0.2 * K.UNIT                     # 랙 피치 10
M_TH = 0.07 * K.UNIT                   # 이 높이 3.5
M_TW = 0.14 * K.UNIT                   # 이 밑변 7
M_DELTA = 0.07 * K.UNIT                # 막대 오르내림 3.5
M_GAP = 0.03 * K.UNIT                  # 가운데에서 이끝과 손가락 끝 틈 1.5
M_REACH = 0.33 * K.UNIT                # 손가락 끝까지 16.5
M_TEETH = 8
M_PIN_X = 0.38 * K.UNIT                # 멍에 핀 19
M_SLOT_Y = 0.61 * K.UNIT               # 홈 높이 30.5
M_HALF = 1.1 * K.UNIT                  # 틀 바깥 반길이 55
M_BETA = math.degrees(math.atan(M_TH / (M_TW - 0.012 * K.UNIT)))   # 이 등 비탈 28.7°

# ═════════════════ 구멍판 위 자리 ═════════════════
CAM_H = "K5"
AX = K.hole(CAM_H)                     # (0, 60)
GUIDE_H = ("K10", "K13")               # 막대 줄기 홈을 꿰는 안내 꼬치
GUIDE_P = [K.hole(h) for h in GUIDE_H]
LOCK_H = {"down": "L13", "mid": "L14", "up": "L15"}   # 잠금 꼬치(막대의 세 자리)
MODES = ("mid", "down", "up")
MODE_KR = {"mid": "가운데", "down": "내림", "up": "올림"}

# ═════════════════ 캠·랙 치수 ═════════════════
D = K.PITCH                            # 막대 오르내림 10(구멍 간격)
DY = {"mid": 0.0, "down": -D, "up": D}
P = 12.0                               # 랙 피치
N_T = 4                                # 한쪽 랙 이 수
R_TIP = 12.0                           # 손가락 끝까지
RHO = 2.0                              # 손가락 반폭(끝 둥글림)
A_F = R_TIP - RHO                      # 손가락 끝 원 중심
HUB_R = 6.0                            # 캠 허브(육각 돌기가 이 안에 들어가게)
G_N = 5.5                              # 가운데 자리에서 손가락 끝과 이끝 틈
T0 = R_TIP + G_N                       # 가운데 자리 이끝 높이 17.5
T_E = T0 - D                           # 물렸을 때 이끝 높이 7.5
OV = R_TIP - T_E                       # 물림 4.5
TH = OV + 1.5                          # 이 높이 6
BETA = 60.0                            # 이 등 비탈(가로에서)
FLAT = 2.0                             # 이끝 평평한 폭
BASE = TH / math.tan(BETA * DEG) + FLAT
Y_ROOT = T0 + TH                       # 이뿌리(창 위·아래 가장자리) 23.5
BAR = 5.0                              # 틀 살
Y_OUT = Y_ROOT + BAR                   # 틀 아래 바깥 28.5
PIN_X = 32.0                           # 멍에 핀(모델 19): 틀이 기울어 끼지 않게 넓게
PIN_R = 2.5                            # 핀 반지름(한 몸)
SLOT_HH = PIN_R + 0.2                  # 홈 반높이(한쪽 0.2)
SLOT_Y = 28.5                          # 홈 가운데 높이(틀 가운데에서): 낮을수록 덜 기욺
X_REV = 33.5                           # 틀이 갈 수 있는 가장 먼 자리(거꾸로 돌렸을 때의 끝, 흉내로 확인)
SLOT_X = PIN_X + X_REV + 0.3           # 홈 가운데 선 반길이 65.8
HALF = SLOT_X + SLOT_HH + 3.0          # 틀 바깥 반길이 71.5
WIN_X = HALF - BAR                     # 창 반길이 66.5
TOP_OUT = SLOT_Y + SLOT_HH + 2.3       # 틀 위 바깥 33.5
HEX = 10.0                             # 육각 돌기(마주 보는 변 사이)
HEX_CL = 0.2                           # 육각 구멍 틈(한쪽)

# ── 앞뒤(z) ──
Z_CAM = (0.0, 6.5)                     # 손가락·허브(뒤판에 닿음)
Z_FR = (0.5, 6.5)                      # 틀
Z_BOSS = (6.4, 11.8)                   # 육각 돌기
Z_CR = (7.0, 12.0)                     # 손잡이 팔 판
Z_HUB = 16.5                           # 손잡이 팔 가운데 덮개 앞면(육각 구멍은 뒤에서만 — 앞 고리가 손잡이 팔을 붙잡게)
CONE_DEG = 50.0                        # 육각 구멍 천장 비탈(서포트 없이 뽑히게)
Z_PIL = (11.9, 35.0)                   # 손잡이 기둥
Z_HH = 27.0                            # 손잡이 구멍 바닥(꼬치 뒤끝)
Z_RING = (17.0, 19.0)                  # K5 앞 고리
Z_YK = (7.0, 11.0)                     # 멍에 판
Z_STEM = (0.5, 11.0)                   # 줄기(틀 위에서는 뒤판까지 두꺼움)
Z_PIN = (1.0, 7.05)                    # 핀
Z_GRING = (11.5, 13.5)                 # 안내 꼬치 앞 고리
# ── 손잡이 팔 ──
HR = 18.0                              # 손잡이 구멍이 축에서
PAD_R = 5.5
CR_HUB = 9.0
# ── 막대(멍에 + 줄기) ──
PIN_Y0 = AX[1] + SLOT_Y + (SLOT_HH - PIN_R)          # 가운데 자리 핀 높이(틀은 홈 윗변이 핀에 걸려 매달림)
YK_R0, YK_R1 = PIN_X - 3.5, PIN_X + 3.5               # 멍에 띠 반지름 28.5~35.5
YK_DISC = 4.0
STEM_HW = 15.5
SPLAY = (K.TURN_D - K.SKEWER_D) / 2
SLOT_LO = GUIDE_P[0][1] - D + SPLAY                   # 줄기 홈 가운데 선(가운데 자리)
SLOT_HI = GUIDE_P[1][1] + D - SPLAY
STEM_Y0 = SLOT_LO - K.TURN_D / 2 - 2.0                # 줄기 아래 끝(홈 아래 살 2)
LOCK_P = K.hole(LOCK_H["mid"])                        # 잠금 구멍(가운데 자리)
STEM_Y1 = max(SLOT_HI + K.TURN_D / 2, LOCK_P[1] + K.FIT_D / 2) + 2.3
# ── 꼬치(길이, 뒤판 앞면 기준 z) ──
SK_BACK = 2.0
SK_CAM = (30, -K.BOARD_T - SK_BACK, 30 - K.BOARD_T - SK_BACK)     # −8 ~ 22
SK_GD = (25, -K.BOARD_T - SK_BACK, 25 - K.BOARD_T - SK_BACK)
SK_LOCK = (25, -K.BOARD_T - SK_BACK, 25 - K.BOARD_T - SK_BACK)
SK_HAN = (30, Z_HH, Z_HH + 30)
SKEWERS = [
    dict(len=30, count=1, use="캠 축(캠과 손잡이 팔이 이 둘레를 돌아요, 뒤로 2 mm)", at=[CAM_H]),
    dict(len=25, count=2, use="막대 안내(막대 줄기의 세로 홈을 꿰어요)", at=list(GUIDE_H)),
    dict(len=25, count=1, use="잠금 꼬치(막대 구멍을 지나 L13·L14·L15 중 하나에 꽂아 막대 자리를 정해요)", at=[LOCK_H["mid"]]),
    dict(len=30, count=1, use="손잡이(손잡이 팔 기둥 구멍에 끝까지 꽂아요)", at=[]),
]
RINGS = {2: 3, 4: 0}                   # K5·K10·K13 앞 얇은 고리
BUY = []

G_ACC = 9.81e-3                        # N/g
RHO_PLA = 1.24e-3
FILL = 0.55
MUS = (0.3, 0.5)
TOL = 1e-4
OMEGA = 2 * math.pi                    # 빨리 돌릴 때: 한 바퀴에 1초
PUSH_N = 10.0                          # 손잡이를 옆으로 미는 힘(층 사이 응력)


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def rbox(x0, y0, x1, y1, r):
    return box(x0, y0, x1, y1).buffer(-r, join_style=2).buffer(r, 32)


def rotp(p, deg, c=(0.0, 0.0)):
    x, y = p[0] - c[0], p[1] - c[1]
    ca, sa = math.cos(deg * DEG), math.sin(deg * DEG)
    return (c[0] + x * ca - y * sa, c[1] + x * sa + y * ca)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 캠(손가락 하나) ═════════════════
@lru_cache(None)
def finger_plan():
    """손가락이 +x 를 볼 때(축 원점): 허브 + 곧은 손가락 + 둥근 끝(구멍 없음 — 흉내용)"""
    return unary_union([circ(HUB_R, n=96), K.stadium((0.0, 0.0), (A_F, 0.0), 2 * RHO)]).buffer(0)


@lru_cache(None)
def exit_x():
    """물린 랙(윗랙, 이끝 높이 T_E)을 손가락이 위로 지나며 밀어 낸 이의 곧은 면이 남는 자리(축 기준, 음수)"""
    m = 9e9
    band = box(-60, T_E, 60, 60)
    for i in range(0, 1801):
        g = affinity.rotate(finger_plan(), i * 0.1, origin=(0, 0)).intersection(band)
        if not g.is_empty:
            m = min(m, g.bounds[0])
    return m


def x_in():
    return math.sqrt(R_TIP ** 2 - T_E ** 2)


@lru_cache(None)
def cam_asm():
    """캠: 손가락·허브(z 0~6.5) + 육각 돌기(6.4~11.8), 가운데 도는 구멍"""
    m = K.prism(finger_plan(), *Z_CAM) + K.prism(K.hex_shape(0, 0, HEX), *Z_BOSS)
    return m - K.prism(K.turn_hole(), Z_CAM[0] - 1, Z_BOSS[1] + 1)


def cam_solid(th):
    return cam_asm().rotate((0.0, 0.0, th)).translate((AX[0], AX[1], 0.0))


def cam_print():
    return _place(cam_asm())


# ═════════════════ 손잡이 팔(손가락 반대쪽) ═════════════════
@lru_cache(None)
def crank_plate_plan(holed=True):
    g = unary_union([circ(CR_HUB), K.stadium((0.0, 0.0), (-HR, 0.0), 2 * PAD_R)])
    if holed:
        g = g.difference(K.hex_shape(0, 0, HEX + 2 * HEX_CL))
    return g.buffer(0)


def hex_pocket():
    """손잡이 팔 뒤에서 판 육각 구멍(돌기 끝보다 0.1 깊게) + 비탈 천장(CONE_DEG) + 꼬치 도는 구멍.
    육각 구멍이 앞까지 뚫려 있으면 앞 고리(바깥 지름 10)가 육각 구멍(마주 보는 변 10.4)을 그냥 지나가 손잡이 팔이 빠져요"""
    z_top = Z_BOSS[1] + 0.1
    r0 = (HEX + 2 * HEX_CL) / 2 / math.cos(math.pi / 6) + 0.2      # 육각 꼭짓점을 덮는 반지름
    r1 = K.TURN_D / 2
    h = (r0 - r1) * math.tan(CONE_DEG * DEG)
    m = K.prism(K.hex_shape(0, 0, HEX + 2 * HEX_CL), Z_CR[0] - 1, z_top)
    t = math.tan(CONE_DEG * DEG)
    m = m + mf.Manifold.cylinder(h + 0.1 + 0.3 * t, r0 + 0.1 / t, r1 - 0.3, 96).translate((0.0, 0.0, z_top - 0.1))   # 끝은 꼬치 구멍 속까지(면이 겹치지 않게)
    return m + _cyl(r1, Z_CR[0] - 1, Z_HUB + 1, n=96)


@lru_cache(None)
def crank_asm():
    m = K.prism(crank_plate_plan(False), *Z_CR) + K.prism(circ(CR_HUB - 0.5), Z_CR[0] + 0.5, Z_HUB) + K.prism(circ(PAD_R, (-HR, 0.0)), *Z_PIL)
    return m - hex_pocket() - K.prism(K.fit_hole(-HR, 0.0), Z_HH, Z_PIL[1] + 1)


def crank_solid(th):
    return crank_asm().rotate((0.0, 0.0, th)).translate((AX[0], AX[1], 0.0))


def crank_print():
    return _place(crank_asm())


def handle_xy(th):
    return rotp((AX[0] - HR, AX[1]), th, AX)


def handle_skewer(th):
    return _sk(*handle_xy(th), SK_HAN[1], SK_HAN[2])


# ═════════════════ 이중 랙 틀 ═════════════════
def C0():
    """윗랙 첫 이의 곧은 면 자리(틀 가운데 기준): 끝에 간 틀이 반대 모드로 바뀌면 첫 이가 곧 밀릴 자리에 오게"""
    return exit_x() - (N_T - 2) * P / 2


def tooth_upper(xf):
    """윗랙 이 하나(곧은 면 x = xf 가 오른쪽, 이끝이 아래, 등 비탈 BETA). 뿌리 쪽은 살 속으로 0.5 묻힘"""
    return Polygon([(xf, Y_ROOT + 0.5), (xf - BASE, Y_ROOT + 0.5), (xf - BASE, Y_ROOT), (xf - FLAT, T0), (xf, T0)])


@lru_cache(None)
def teeth_local():
    up = [tooth_upper(C0() + k * P) for k in range(N_T)]
    lo = [affinity.rotate(t, 180.0, origin=(0, 0)) for t in up]
    return up, lo


@lru_cache(None)
def frame_plan():
    """틀(가운데 = 원점): 둥근 네모 바깥 − 창 + 위·아래 랙 이 − 윗막대 가로 홈"""
    up, lo = teeth_local()
    outer = rbox(-HALF, -Y_OUT, HALF, TOP_OUT, 4.0)
    win = rbox(-WIN_X, -Y_ROOT, WIN_X, Y_ROOT, 6.0)
    g = unary_union([outer.difference(win)] + up + lo)
    g = g.difference(K.stadium((-SLOT_X, SLOT_Y), (SLOT_X, SLOT_Y), 2 * SLOT_HH))
    return g.buffer(0)


@lru_cache(None)
def frame_asm():
    return K.prism(frame_plan(), *Z_FR)


def frame_y(mode_or_dy, lift=0.0):
    dy = DY[mode_or_dy] if isinstance(mode_or_dy, str) else mode_or_dy
    return AX[1] + dy + lift


def frame_solid(X, dy, lift=0.0):
    return frame_asm().translate((AX[0] + X, AX[1] + dy + lift, 0.0))


def frame_at(X, dy, lift=0.0):
    return affinity.translate(frame_plan(), AX[0] + X, AX[1] + dy + lift)


def frame_print():
    return _place(frame_asm())


# ═════════════════ 막대(멍에 + 줄기) ═════════════════
def _half_ring(r0, r1, c, n=96):
    out = [(c[0] + r1 * math.cos(math.pi * i / n), c[1] + r1 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    inn = [(c[0] + r0 * math.cos(math.pi * (n - i) / n), c[1] + r0 * math.sin(math.pi * (n - i) / n)) for i in range(n + 1)]
    return Polygon(out + inn).buffer(0)


def rod_holes():
    return unary_union([K.stadium((0.0, SLOT_LO), (0.0, SLOT_HI), K.TURN_D), K.fit_hole(*LOCK_P)])


@lru_cache(None)
def stem_plan():
    return box(-STEM_HW, STEM_Y0, STEM_HW, STEM_Y1).difference(rod_holes()).buffer(0)


@lru_cache(None)
def yoke_plan():
    c = (0.0, PIN_Y0)
    g = unary_union([_half_ring(YK_R0, YK_R1, c), circ(YK_DISC, (-PIN_X, PIN_Y0)), circ(YK_DISC, (PIN_X, PIN_Y0)),
                     box(-STEM_HW, STEM_Y0, STEM_HW, STEM_Y1)])
    return g.difference(rod_holes()).buffer(0)


@lru_cache(None)
def rod_asm():
    """가운데 자리의 막대(조립 좌표): 줄기(뒤판까지) + 멍에 판 + 뒤로 난 핀 둘"""
    m = K.prism(stem_plan(), Z_STEM[0], Z_YK[0] + 0.1) + K.prism(yoke_plan(), *Z_YK)
    for s in (-1, 1):
        m = m + _cyl(PIN_R, Z_PIN[0], Z_PIN[1], s * PIN_X, PIN_Y0, 48)
    return m


def rod_solid(dy):
    return rod_asm().translate((0.0, dy, 0.0))


def rod_plan_at(dy):
    return affinity.translate(yoke_plan(), 0.0, dy)


def rod_print():
    return _place(rod_asm().rotate((0.0, 180.0, 0.0)))


def lock_xy(mode):
    return K.hole(LOCK_H[mode])


def lock_skewer(mode):
    return _sk(*lock_xy(mode), SK_LOCK[1], SK_LOCK[2])


PARTS = [
    dict(file="084-cam.stl", label="손가락 캠(가운데 둥근 통 + 손가락 하나 + 육각 돌기)", count=1, make=cam_print,
         pose="손가락이 있는 넓은 면을 바닥에 놓고 육각 돌기가 위로 서게 뽑아요(서포트 없음)"),
    dict(file="084-crank.stl", label="손잡이 팔(뒤쪽 육각 구멍 + 손잡이 기둥)", count=1, make=crank_print,
         pose="팔 판을 바닥에 놓고 손잡이 기둥이 위로 서게 뽑아요(육각 구멍 천장이 비탈이라 서포트 없음)"),
    dict(file="084-frame.stl", label="이중 랙 틀(위·아래 랙 이 4개씩 + 윗막대 가로 홈)", count=1, make=frame_print,
         pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="084-rod.stl", label="막대(반원 멍에 + 핀 둘 + 줄기)", count=1, make=rod_print,
         pose="앞면(멍에 판 쪽)을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없음)"),
]


# ═════════════════ 움직임 흉내(틀 층 평면에서 실제 윤곽을 돌리고 밀어 봄) ═════════════════
# 좌표: 캠 축이 원점. 틀 가운데 (X, Y). 손가락 각 th(도, 반시계 +, 손가락이 +x 일 때 0). dirn +1 = 반시계(앞으로), −1 = 거꾸로.
@lru_cache(maxsize=4096)
def _finger_rot(key):
    return affinity.rotate(finger_plan(), key / 1000.0, origin=(0, 0))


def finger_rel(th, off=(0.0, 0.0)):
    g = _finger_rot(int(round((th % 360.0) * 1000)))
    return affinity.translate(g, *off) if off != (0.0, 0.0) else g


_FR_CACHE = {}


def frame_rel(X, Y):
    k = (round(X, 6), round(Y, 6))
    g = _FR_CACHE.get(k)
    if g is None:
        if len(_FR_CACHE) > 2000:
            _FR_CACHE.clear()
        g = affinity.translate(frame_plan(), X, Y)
        _FR_CACHE[k] = g
    return g


def ov_area(th, X, Y, off=(0.0, 0.0)):
    return finger_rel(th, off).intersection(frame_rel(X, Y)).area


def _push(th, X, Y, sg, off, lim=40.0, st=0.05):
    f = finger_rel(th, off)
    if f.intersection(frame_rel(X, Y)).area <= TOL:
        return X
    x = X
    while abs(x - X) < lim:
        x += sg * st
        if f.intersection(frame_rel(x, Y)).area <= TOL:
            lo, hi = x - sg * st, x
            for _ in range(18):
                m = (lo + hi) / 2
                if f.intersection(frame_rel(m, Y)).area <= TOL:
                    hi = m
                else:
                    lo = m
            return hi
    return None


def _edges():
    """이 다각형의 모서리(틀 좌표): (점0, 점1, 종류)"""
    up, lo = teeth_local()
    names = ("뿌리", "뿌리", "등", "끝", "곧은 면")
    out = []
    for t in up + lo:
        c = list(t.exterior.coords)
        # tooth_upper 점 차례: (xf,root+.5) (xf-BASE,root+.5) (xf-BASE,root) (xf-FLAT,tip) (xf,tip) → 모서리 0 뿌리 위, 1 뿌리 옆, 2 등, 3 끝, 4 곧은 면
        for i in range(len(c) - 1):
            out.append((c[i], c[i + 1], names[i] if i < len(names) else "?"))
    return out


EDGES = None


def contact(th, X, Y, off, sg):
    """겹친 곳의 가운데와 가장 가까운 이 모서리: (닿은 점, 안쪽 법선(틀을 미는 쪽), 모서리 종류, 이에서 떨어진 거리)"""
    global EDGES
    if EDGES is None:
        EDGES = _edges()
    g = finger_rel(th, off).intersection(frame_rel(X, Y))
    c = g.centroid
    cx, cy = c.x - X, c.y - Y
    best = None
    for (x0, y0), (x1, y1), nm in EDGES:
        dx, dy = x1 - x0, y1 - y0
        L2 = dx * dx + dy * dy
        t = max(0.0, min(1.0, ((cx - x0) * dx + (cy - y0) * dy) / L2))
        d = math.hypot(cx - (x0 + t * dx), cy - (y0 + t * dy))
        if best is None or d < best[0]:
            best = (d, (dx, dy), nm)
    d, (dx, dy), nm = best
    L = math.hypot(dx, dy)
    n = (dy / L, -dx / L)
    if n[0] * sg < 0 or (abs(n[0]) < 1e-9 and n[1] * cy < 0):
        n = (-n[0], -n[1])
    return (c.x, c.y), n, nm, d


def run(X, Y, revs, dirn=1, off=(0.0, 0.0), dth=1.0, keep=False):
    """손잡이를 revs 바퀴 돌려요(손가락이 오른쪽 옆에서 시작). 돌려주는 값: 바퀴마다 끝난 틀 자리, 걸음 기록, 문제"""
    th, ends, steps, bad = 0.0, [X], [], []
    n = int(round(360.0 / dth))
    for r in range(revs):
        for _ in range(n):
            th += dirn * dth
            a = ov_area(th, X, Y, off)
            if a > TOL:
                g = finger_rel(th, off).intersection(frame_rel(X, Y))
                cy = g.centroid.y - off[1]
                sg = -dirn * (1 if cy > 0 else -1)
                info = contact(th, X, Y, off, sg) if keep else None
                nx = _push(th, X, Y, sg, off)
                if nx is None:
                    bad.append(("밀리지 않음", r, round(th, 1), round(X, 2)))
                    return ends, steps, bad
                if keep:
                    steps.append(dict(th=th, X0=X, X1=nx, Y=Y, sg=sg, c=info[0], n=info[1], edge=info[2], dist=info[3]))
                X = nx
        ends.append(X)
    return ends, steps, bad


def stop_x(k):
    """앞으로 돌릴 때 틀이 멈추는 자리(틀 가운데): +24, +12, 0, −12, −24"""
    return (N_T / 2 - k) * P


STOPS = [stop_x(k) for k in range(N_T + 1)]
REVS = N_T + 2


@lru_cache(None)
def fwd_runs():
    """앞으로(반시계) 돌림: 내림은 오른쪽 끝에서, 올림은 왼쪽 끝에서, 가운데는 여러 자리에서"""
    out = {}
    out["down"] = run(STOPS[0], DY["down"], REVS, 1, keep=True)
    out["up"] = run(STOPS[-1], DY["up"], REVS, 1, keep=True)
    return out


@lru_cache(None)
def mid_runs():
    res = []
    for X in STOPS + [X_REV, -X_REV]:
        ends, _, bad = run(X, DY["mid"], 3, 1)
        res.append((X, ends, bad, max(ov_area(t, X, DY["mid"]) for t in range(0, 360, 2))))
    for X in (0.0, STOPS[0]):
        ends, _, bad = run(X, DY["mid"], 2, -1)
        res.append((X, ends, bad, 0.0))
    return res


@lru_cache(None)
def rev_runs():
    """거꾸로(시계 방향) 돌림: 내림 모드는 가운데·왼쪽 끝에서, 올림 모드는 가운데·오른쪽 끝에서"""
    out = {}
    out["down0"] = run(0.0, DY["down"], 5, -1, keep=True)
    out["down_end"] = run(STOPS[-1], DY["down"], 2, -1)
    out["up0"] = run(0.0, DY["up"], 5, -1, keep=True)
    out["up_end"] = run(STOPS[0], DY["up"], 2, -1)
    return out


PLAY = (("캠 축 오른쪽 0.3", (0.3, 0.0), 0.0), ("캠 축 왼쪽 0.3", (-0.3, 0.0), 0.0),
        ("캠 축 위 0.3", (0.0, 0.3), 0.0), ("캠 축 아래 0.3", (0.0, -0.3), 0.0),
        ("틀이 홈 틈만큼 0.4 들림", (0.0, 0.0), 2 * (SLOT_HH - PIN_R)),
        ("캠 축 위 0.3 + 틀 들림", (0.0, 0.3), 2 * (SLOT_HH - PIN_R)),
        ("캠 축 아래 0.3 + 틀 들림", (0.0, -0.3), 2 * (SLOT_HH - PIN_R)))


@lru_cache(None)
def play_runs():
    out = []
    for name, off, lift in PLAY:
        for mode, X0, dirn in (("down", STOPS[0], 1), ("up", STOPS[-1], 1), ("down", 0.0, -1), ("up", 0.0, -1)):
            ends, _, bad = run(X0, DY[mode] + lift, 3, dirn, off)
            out.append((name, mode, dirn, ends, bad))
        mx = max(ov_area(t, X, DY["mid"] + lift, off) for X in (STOPS[0], 0.0, STOPS[-1]) for t in range(0, 360, 3))
        out.append((name, "mid", 1, None, mx))
    return out


def steps_ok(ends, step, n_push, tol=0.15, first_tol=None):
    """바퀴마다 정확히 한 칸(step), n_push 번 민 뒤에는 그대로.
    first_tol 이 있으면 첫 바퀴는 그만큼 달라도 됨(놀음·넘침으로 틀이 칸 자리에서 비켜 있을 때 첫 바퀴에 바로잡히는지 보려고)"""
    d = [b - a for a, b in zip(ends, ends[1:])]
    ok0 = abs(d[0] - step) < (first_tol if first_tol is not None else tol)
    return ok0 and all(abs(x - step) < tol for x in d[1:n_push]) and all(abs(x) < 1e-6 for x in d[n_push:])


def release_speed(steps):
    """밀기가 끝날 때 틀이 움직이던 빠르기(mm/rad, 마지막 세 걸음 중 가장 큰 것)"""
    best = 0.0
    runs, cur = [], []
    for s in steps:
        if cur and abs(s["th"] - cur[-1]["th"]) > 1.5:
            runs.append(cur)
            cur = []
        cur.append(s)
    if cur:
        runs.append(cur)
    for r in runs:
        for s in r[-3:]:
            best = max(best, abs(s["X1"] - s["X0"]) / (1.0 * DEG))
    return best, len(runs)


@lru_cache(None)
def overshoot():
    """빨리(한 바퀴 1초) 돌려 손가락이 이를 놓을 때 틀이 기세로 미끄러지는 거리(마찰 0.3, 무게만큼만 눌림)"""
    f = fwd_runs()
    r = rev_runs()
    v = max(release_speed(f["down"][1])[0], release_speed(f["up"][1])[0], release_speed(r["down0"][1])[0], release_speed(r["up0"][1])[0])
    vel = v * OMEGA
    slide = vel * vel / (2 * min(MUS) * 9810.0)
    return v, vel, slide


@lru_cache(None)
def overshoot_runs():
    """틀이 기세로 더 간 자리(밀던 쪽으로 넘침 + 1 mm, 거꾸로 1 mm)에서 이어 돌려도 한 칸씩 가는지"""
    s = overshoot()[2] + 1.0
    out = []
    for d in (s, -1.0):
        ends, _, bad = run(STOPS[1] - d, DY["down"], 3, 1)
        out.append(("내림", d, ends, bad))
        ends, _, bad = run(STOPS[-2] + d, DY["up"], 3, 1)
        out.append(("올림", d, ends, bad))
    return out


@lru_cache(None)
def change_window():
    """막대를 옮길 때(틀이 위아래로 10 mm 지나감) 손가락이 옆을 보면 닿지 않는 각(옆에서 몇 도까지)"""
    xs = STOPS + [X_REV, -X_REV]
    lim = 0
    for d in range(0, 60):
        ok = True
        for base in (0.0, 180.0):
            for sgn in (1, -1):
                th = base + sgn * d
                for X in xs:
                    for k in range(-10, 11):
                        if ov_area(th, X, k * 1.0) > TOL:
                            ok = False
                            break
                    if not ok:
                        break
                if not ok:
                    break
            if not ok:
                break
        if not ok:
            break
        lim = d
    return lim


# ═════════════════ 힘 계산 ═════════════════
@lru_cache(None)
def frame_mass():
    return vol(frame_asm()) * RHO_PLA * FILL


@lru_cache(None)
def rod_mass():
    return vol(rod_asm()) * RHO_PLA * FILL


@lru_cache(None)
def frame_cg():
    c = frame_plan().centroid
    return (c.x, c.y)


def frame_push_ratio(c, u, X, Y, dy, mu):
    """손가락 힘 F(방향 u, 점 c — 캠 축 기준)가 무게 W = 1 인 틀을 옆으로 밀 때 필요한 F.
    틀은 두 핀(멍에)에 홈 윗변·아랫변이 걸려 위아래 힘을 받고, 미끄러지는 쪽 반대로 마찰 mu·|N| 이 걸려요. 풀이가 없으면 끼임(무한대)"""
    m = 1.0 if u[0] > 0 else -1.0
    gx, gy = frame_cg()
    G = (X + gx, Y + gy)
    py = PIN_Y0 - AX[1] + dy
    pins = ((-PIN_X, py), (PIN_X, py))
    best = math.inf
    for s1 in (1, -1):
        for s2 in (1, -1):
            M = np.array([[u[0], -m * mu * s1, -m * mu * s2],
                          [u[1], 1.0, 1.0],
                          [c[0] * u[1] - c[1] * u[0], pins[0][0] + pins[0][1] * m * mu * s1, pins[1][0] + pins[1][1] * m * mu * s2]])
            rhs = np.array([0.0, 1.0, G[0]])
            try:
                F, N1, N2 = np.linalg.solve(M, rhs)
            except np.linalg.LinAlgError:
                continue
            if F > 0 and s1 * N1 >= -1e-9 and s2 * N2 >= -1e-9:
                best = min(best, F)
    return best


def step_push(s, mu):
    """한 걸음에서 손가락 마찰을 양쪽으로 기울여 본 것 중 더 나쁜 쪽: (미는 힘 ÷ 틀 무게, 손가락 힘 방향). 풀이가 없으면(스스로 잠김) 무한대"""
    nx, ny = s["n"]
    a = math.atan(mu)
    worst, wu = 0.0, None
    for sg in (1, -1):
        ca, sa = math.cos(sg * a), math.sin(sg * a)
        u = (nx * ca - ny * sa, nx * sa + ny * ca)
        r = math.inf if u[0] * s["sg"] <= 0 else frame_push_ratio(s["c"], u, s["X0"], s["Y"], s["Y"], mu)
        if r >= worst:
            worst, wu = r, u
    return worst, wu


def lock_mu(s, hi=1.5):
    """이 걸음에서 틀이 스스로 잠기기 시작하는 마찰 계수(이보다 미끄러우면 힘을 키우면 밀리고, 이보다 뻑뻑하면 아무리 밀어도 안 밀림).
    0.05 씩 올려 보다가 처음 잠기는 칸을 반씩 나눠 0.005 까지 좁혀요. hi 까지 안 잠기면 hi"""
    lo = 0.01
    if not math.isfinite(step_push(s, lo)[0]):
        return 0.0
    mu = lo
    while mu < hi:
        nxt = min(hi, mu + 0.05)
        if not math.isfinite(step_push(s, nxt)[0]):
            a, b = mu, nxt
            while b - a > 0.005:
                c = (a + b) / 2
                if math.isfinite(step_push(s, c)[0]):
                    a = c
                else:
                    b = c
            return a
        mu = nxt
    return hi


@lru_cache(None)
def jam_stats():
    """밀 때마다(실제 닿은 점·모서리의 법선) 틀이 두 핀 위에서 스스로 잠기는 마찰 계수, 그리고 마찰 0.3·0.5 에서 미는 힘 ÷ 틀 무게·손잡이 힘"""
    out = {}
    W = frame_mass() * G_ACC
    sets = {"앞으로": fwd_runs()["down"][1] + fwd_runs()["up"][1], "거꾸로": rev_runs()["down0"][1] + rev_runs()["up0"][1]}
    for name, steps in sets.items():
        moving = [s for s in steps if abs(s["X1"] - s["X0"]) >= 1e-6]
        edges = {}
        for s in moving:
            edges[s["edge"]] = edges.get(s["edge"], 0) + 1
        lk = min((lock_mu(s), i) for i, s in enumerate(moving))
        ws = moving[lk[1]]
        rec = dict(n=len(moving), edges=edges, lock=lk[0], where=("내림" if ws["Y"] < 0 else "올림", ws["edge"]))
        for mu in MUS:
            worst, hand = 0.0, 0.0
            for s in moving:
                r, u = step_push(s, mu)
                worst = max(worst, r)
                if math.isfinite(r):
                    c = s["c"]
                    hand = max(hand, abs(c[0] * u[1] - c[1] * u[0]) * r * W / HR)
            rec[mu] = (worst, hand / G_ACC)
        out[name] = rec
    return out


DTH_HIT = 0.25                         # 처음 닿는 자세를 찾는 각 간격(도)


@lru_cache(None)
def _finger_fan(dirn):
    """손가락을 옆(0°)에서 dirn 방향으로 DTH_HIT 씩 한 바퀴 돌린 윤곽들(한꺼번에 겹침을 재려고)"""
    import shapely
    angs = np.arange(1, int(round(360.0 / DTH_HIT)) + 1) * DTH_HIT * dirn
    return angs, np.array([affinity.rotate(finger_plan(), a, origin=(0, 0)) for a in angs], dtype=object), shapely


def first_hit(X, Y, dirn, off=(0.0, 0.0)):
    """손가락을 옆에서 돌리기 시작해 틀(가운데 X, Y)에 처음 닿는 자세: (각, 닿은 모서리, 법선, 끼임?) — 안 닿으면 None.
    끼임 = 그 자리에서 미는 힘의 평형 풀이가 마찰 0.5 에서 없음(이끝을 정면으로 누름 등)"""
    angs, fan, shapely = _finger_fan(dirn)
    g = affinity.translate(frame_plan(), X - off[0], Y - off[1])
    idx = np.nonzero(shapely.intersects(fan, g))[0]
    if len(idx) == 0:
        return None
    k0 = int(idx[0])
    ar = shapely.area(shapely.intersection(fan[k0:k0 + 12], g))
    if not (ar > TOL).any():
        return None
    th = float(angs[k0 + int(np.argmax(ar > TOL))])
    cy = finger_rel(th, off).intersection(frame_rel(X, Y)).centroid.y - off[1]
    sg = -dirn * (1 if cy > 0 else -1)
    c, n, nm, _ = contact(th, X, Y, off, sg)
    r = step_push(dict(c=c, n=n, sg=sg, X0=X, Y=Y), max(MUS))[0]
    return th, nm, n, (nm == "끝" or not math.isfinite(r))


@lru_cache(None)
def headon_stats():
    """칸 사이 어긋난 자리 전체(가운데 칸 둘레 한 칸, 0.25 mm 씩)에서 처음 닿는 자세가 막히는 너비, 그리고
    칸 자리(± 1 mm, 꼬치 놀음·틀 들림 포함)와 거꾸로 돌려 멈춘 자리에서 앞으로 돌릴 때 막히는 자세가 있는지"""
    out = {"band": {}, "indexed": [], "rev": {}}
    offs = np.arange(-P / 2, P / 2 + 1e-9, 0.25)
    for mode in ("down", "up"):
        for dirn in (1, -1):
            jam = [o for o in offs if (h := first_hit(float(o), DY[mode], dirn)) and h[3]]
            out["band"][(mode, dirn)] = (len(jam) * 0.25, min(jam) if jam else None, max(jam) if jam else None)
    for mode in ("down", "up"):
        for X in STOPS[1:-1]:
            for dx in (-1.0, 0.0, 1.0):
                for name, off, lift in PLAY + (("놀음 없음", (0.0, 0.0), 0.0),):
                    h = first_hit(X + dx, DY[mode] + lift, 1, off)
                    if h and h[3]:
                        out["indexed"].append(f"{MODE_KR[mode]} 틀 {X + dx:+.1f} {name}")
    # 거꾸로 돌려 멈춘 자리에서 다시 앞으로: 막히는 자리까지의 거리
    for mode, key in (("down", "down0"), ("up", "up0")):
        ends = rev_runs()[key][0]
        Xe = ends[1]
        margin = None
        for k in range(0, 41):
            for sgn in (1, -1):
                h = first_hit(Xe + sgn * k * 0.05, DY[mode], 1)
                if h and h[3]:
                    margin = k * 0.05
                    break
            if margin is not None:
                break
        out["rev"][mode] = (Xe, margin)
    return out


def rod_lift_ratio(xh, yh, X, mu, up=True):
    """막대를 손으로 올릴(또는 내릴) 때: 줄기 홈이 두 안내 꼬치(K10·K13)에 옆으로 닿고 마찰이 움직임 반대로.
    손 힘 F(세로, 점 (xh, yh)) ÷ (막대 + 틀) 무게. 풀이가 없으면 끼임"""
    Wr, Wf = rod_mass(), frame_mass()
    gx, _ = frame_cg()
    xg = (Wf * (X + gx)) / (Wr + Wf)
    ys = [p[1] for p in GUIDE_P]
    r = K.SKEWER_D / 2
    m = 1.0 if up else -1.0
    best = math.inf
    for s1 in (1, -1):
        for s2 in (1, -1):
            # 미지수 F(움직이는 쪽으로 미는 손 힘), N1, N2(꼬치가 막대를 가로로 미는 힘, + 오른쪽).
            # 마찰 = −m·mu·|N| (세로), 닿는 점 x = −sign(N)·r → 그 마찰의 돌림힘 = r·m·mu·N
            # 가로: N1 + N2 = 0 / 세로: m F − m mu (s1 N1 + s2 N2) − W = 0 / 돌림힘: xh m F + Σ(−y_i + r m mu) N_i − xg W = 0
            M = np.array([[0.0, 1.0, 1.0],
                          [m, -m * mu * s1, -m * mu * s2],
                          [xh * m, -ys[0] + r * m * mu, -ys[1] + r * m * mu]])
            rhs = np.array([0.0, 1.0, xg])
            try:
                F, N1, N2 = np.linalg.solve(M, rhs)
            except np.linalg.LinAlgError:
                continue
            if s1 * N1 >= -1e-9 and s2 * N2 >= -1e-9 and (F > -1e-9 or not up):
                best = min(best, max(F, 0.0))
    return best


@lru_cache(None)
def rod_stats():
    out = {}
    for mu in MUS:
        up_w, dn_w = 0.0, 0.0
        for X in (-X_REV, 0.0, X_REV):
            for xh in (-STEM_HW, 0.0, STEM_HW):
                up_w = max(up_w, rod_lift_ratio(xh, STEM_Y1, X, mu, True))
                dn_w = max(dn_w, rod_lift_ratio(xh, STEM_Y1, X, mu, False))
        falls = rod_lift_ratio(0.0, STEM_Y1, 0.0, mu, False) == 0.0
        out[mu] = (up_w, dn_w, falls)
    return out


@lru_cache(None)
def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(15° 씩 돌려 가며, 066 방식). mm³"""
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


def layer_stress():
    """세워 뽑아 층이 가로지르는 곳: 실제 입체를 0.25 mm 마다 잘라 옆으로 PUSH_N 에 걸리는 굽힘 응력(N/mm²)"""
    out = {}
    # 손잡이 기둥: 손잡이 꼬치 끝을 옆으로 밀 때
    tip = SK_HAN[2]
    best = 0.0
    z = Z_CR[1] + 0.05
    while z < Z_PIL[1] - 0.1:
        s = K.D.man_slice(crank_asm(), z).intersection(circ(PAD_R + 0.5, (-HR, 0.0)))
        best = max(best, PUSH_N * (tip - z) / _modulus(s))
        z += 0.25
    out["손잡이 기둥"] = best
    # 캠 육각 돌기: 같은 힘이 손잡이 팔을 거쳐 돌기 밑동에 걸린다고 봄(꼬치가 받는 몫은 빼지 않음)
    best = 0.0
    z = Z_BOSS[0] + 0.15
    while z < Z_BOSS[1] - 0.1:
        best = max(best, PUSH_N * (tip - z) / _modulus(K.D.man_slice(cam_asm(), z)))
        z += 0.25
    out["캠 육각 돌기"] = best
    # 멍에 핀: 핀 끝을 옆으로 밀 때
    best = 0.0
    z = Z_PIN[0] + 0.1
    while z < Z_YK[0] - 0.05:
        s = K.D.man_slice(rod_asm(), z).intersection(circ(PIN_R + 0.5, (PIN_X, PIN_Y0)))
        best = max(best, PUSH_N * (z - Z_PIN[0]) / _modulus(s))
        z += 0.25
    out["멍에 핀"] = best
    return out


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (CAM_H,) + GUIDE_H + tuple(LOCK_H.values()):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def statics():
    s = [("K5 꼬치", _sk(*AX, SK_CAM[1], SK_CAM[2])), ("K5 고리", _ring(*AX, Z_RING[0]))]
    for h, p in zip(GUIDE_H, GUIDE_P):
        s.append((f"{h} 꼬치", _sk(*p, SK_GD[1], SK_GD[2])))
        s.append((f"{h} 고리", _ring(*p, Z_GRING[0])))
    s.append(("뒤판", board_solid()))
    s.append(("바닥판", base_solid()))
    return s


def movers(st):
    th, X, mode, dy = st["th"], st["X"], st.get("mode"), st["dy"]
    out = [("캠", cam_solid(th)), ("손잡이 팔", crank_solid(th)), ("손잡이 꼬치", handle_skewer(th)),
           ("틀", frame_solid(X, dy, st.get("lift", 0.0))), ("막대", rod_solid(dy))]
    if mode in LOCK_H:
        out.append(("잠금 꼬치", lock_skewer(mode)))
    return out


def sample_states():
    sts = []
    f = fwd_runs()
    for mode in ("down", "up"):
        for s in f[mode][1][::4]:
            sts.append(dict(th=s["th"], X=s["X1"], dy=DY[mode], mode=mode))
    r = rev_runs()
    for key, mode in (("down0", "down"), ("up0", "up")):
        for s in r[key][1][::5]:
            sts.append(dict(th=s["th"], X=s["X1"], dy=DY[mode], mode=mode))
    for X in (STOPS[0], 0.0, STOPS[-1], X_REV, -X_REV):
        for th in range(0, 360, 45):
            sts.append(dict(th=float(th), X=X, dy=0.0, mode="mid"))
    ends = (("down", fwd_runs()["down"][0][-1]), ("down", rev_runs()["down0"][0][-1]),
            ("up", fwd_runs()["up"][0][-1]), ("up", rev_runs()["up0"][0][-1]))
    for mode, X in ends:                 # 끝까지 간 틀에서 손가락이 헛도는 자세
        for th in range(0, 360, 30):
            sts.append(dict(th=float(th), X=X, dy=DY[mode], mode=mode))
    w = change_window()
    for X in (0.0, X_REV, -X_REV):
        for th in (0.0, 180.0, float(w), 180.0 - w):
            for dyy in (-10.0, -5.0, 5.0, 10.0):
                sts.append(dict(th=th, X=X, dy=dyy, mode=None))
    return sts


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    states = sample_states()
    for s in states:
        mv = movers(s)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}(각 {s['th']:.0f}, 틀 {s['X']:.1f}, 막대 {s['dy']:+.0f}) {v:.2f}")
            for sn, sm in st:
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}(각 {s['th']:.0f}, 틀 {s['X']:.1f}, 막대 {s['dy']:+.0f}) {v:.2f}")
    return bad, worst, n, len(states)


# ═════════════════ 조립 순서(입체 경로) ═════════════════
TH_ASM = 0.0                            # 조립할 때 손가락 각(오른쪽 옆)


def assembly_seq():
    """(단계 이름, 새로 넣는 입체 목록, 넣는 방향 (dx, dy, dz) 단위, 거리)"""
    th = TH_ASM
    return [
        ("K5 꼬치를 앞에서 꽂음", [_sk(*AX, SK_CAM[1], SK_CAM[2])], (0, 0, 1), 40.0),
        ("캠을 K5 꼬치에 끼움", [cam_solid(th)], (0, 0, 1), 40.0),
        ("K10·K13 꼬치를 앞에서 꽂음", [_sk(*p, SK_GD[1], SK_GD[2]) for p in GUIDE_P], (0, 0, 1), 40.0),
        ("틀을 캠 둘레에 대어 뒤판에 붙임", [frame_solid(0.0, 0.0)], (0, 0, 1), 40.0),
        ("막대 핀을 틀 홈에, 줄기 홈을 K10·K13 에", [rod_solid(0.0)], (0, 0, 1), 40.0),
        ("잠금 꼬치를 막대 구멍으로 L14 에", [lock_skewer("mid")], (0, 0, 1), 40.0),
        ("K10·K13 앞 고리", [_ring(*p, Z_GRING[0]) for p in GUIDE_P], (0, 0, 1), 30.0),
        ("손잡이 팔을 육각 돌기에 끼움", [crank_solid(th)], (0, 0, 1), 40.0),
        ("K5 앞 고리", [_ring(*AX, Z_RING[0])], (0, 0, 1), 30.0),
        ("손잡이 꼬치", [handle_skewer(th)], (0, 0, 1), 40.0),
    ]


@lru_cache(None)
def assembly_paths():
    placed = [board_solid(), base_solid()]
    out = []
    for name, sols, d, dist in assembly_seq():
        worst = 0.0
        k = 0.0
        while k <= dist + 1e-9:
            for s_ in sols:
                m = s_.translate((d[0] * k, d[1] * k, d[2] * k))
                for p in placed:
                    worst = max(worst, vol(m ^ p))
            k += 1.0
        out.append((name, worst))
        placed += sols
    return out


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="틀(가운데에 긴 창이 뚫린 판)의 창 윗변과 아랫변 안쪽에 랙(곧은 막대에 줄지어 난 톱니)이 서로 마주 보고 나 있어요. "
              "틀은 막대 아래 끝의 멍에(소 목에 얹는 멍에처럼 두 갈래로 벌어진 반원 팔) 양 끝 핀 두 개에 매달려 좌우로 미끄러져요. "
              "창 한가운데에서 캠(돌면서 다른 부품을 미는 바퀴, 여기서는 손가락 하나가 달린 바퀴)을 손잡이로 계속 돌려요. "
              "막대가 가운데 자리면 손가락이 위 랙에도 아래 랙에도 닿지 않아 틀이 가만히 있어요. "
              "막대를 한 칸 내리면 윗랙이 손가락 쪽으로 내려와서, 손가락이 위를 지날 때마다 이를 하나 밀어 틀이 한 바퀴에 한 칸(12 mm)씩 왼쪽으로 가요. "
              "막대를 한 칸 올리면 아랫랙이 올라와 틀이 한 바퀴에 한 칸씩 오른쪽으로 가요. "
              "엔진에서는 조속기(엔진이 빠르면 올라가고 느리면 내려가는 장치)가 막대를 움직이고, 틀이 연료 밸브를 열고 닫았어요.",
    steps=[
        "꼬치를 표대로 잘라요. 25 mm 3개, 30 mm 2개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        "K5 구멍에 30 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요(앞으로 22 mm). 손가락 캠을 육각 돌기가 앞으로 오게 끼워 뒤판까지 밀어요. 손가락은 오른쪽 옆을 보게 둬요.",
        "K10 과 K13 구멍에 25 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요. 막대를 안내하는 꼬치예요.",
        "이중 랙 틀을 가로 홈이 위로 오게 들고, 창이 캠을 둘러싸도록 뒤판에 대요. 손가락이 창 한가운데, 위아래 랙 사이에 와요. "
        "틀을 가운데 자리에 맞춰요. 왼쪽 끝은 D 줄(D 글자가 붙은 세로 구멍 줄) 바로 바깥, 오른쪽 끝은 R 줄 바로 바깥에 와요(이 자리가 한 칸씩 가는 첫 자리예요).",
        "막대의 두 핀을 틀 윗막대(틀 위쪽의 가로 막대)의 가로 홈에 앞에서 끼우면서, 막대 줄기(위로 길게 뻗은 부분)의 세로 홈을 K10·K13 꼬치에 끼워 뒤판까지 밀어요. "
        "막대를 들어 줄기의 작은 구멍이 L14 구멍과 겹치게 하고, 25 mm 잠금 꼬치를 앞에서 꽂아요(가운데 자리). K10·K13 끝에 얇은 고리를 1개씩 끼워요.",
        "손잡이 팔이 손가락 반대쪽(왼쪽)을 향하게 들고, 뒤쪽 육각 구멍을 캠의 육각 돌기에 끼워요. K5 끝에 얇은 고리 1개를 끼우면 손잡이 팔과 캠이 앞으로 빠지지 않아요. 손잡이 기둥 구멍에 30 mm 꼬치를 끝까지 꽂아요.",
        "손잡이를 반시계 방향으로 돌려 봐요. 가운데 자리(L14)에서는 손가락이 어느 랙에도 닿지 않아 틀이 가만히 있어요.",
        "손잡이를 옆(왼쪽이나 오른쪽)으로 두고 잠금 꼬치를 빼요. 손잡이가 옆이면 손가락도 옆을 봐서 이에 걸리지 않아요. "
        "막대를 한 칸 내려 L13 에 다시 꽂고 돌리면 한 바퀴에 한 칸씩 틀이 왼쪽으로 가요. 한 칸 올려 L15 에 꽂으면 오른쪽으로 가요. "
        "막대가 잘 안 움직이면 억지로 밀지 말고 손잡이를 옆으로 다시 맞춰요(손가락이 이의 끝을 누르고 있을 수 있어요). 틀이 끝까지 가면 이가 없어서 손가락이 헛돌아요(힘을 주지 않고 돌아가요). "
        "돌리다 손잡이가 딱 막히면 손가락이 이의 끝을 정면으로 누르는 거예요. 이런 일은 틀이 칸 자리에서 비켜 있을 때(손으로 틀을 밀었거나 거꾸로 돌린 뒤) 생겨요. "
        "손잡이를 조금 되돌리고 틀을 손으로 반 칸(6 mm)쯤 옆으로 밀어 준 뒤 다시 돌리면 그다음부터는 한 칸씩 가요.",
    ],
    ask=["막대가 가운데 자리일 때 손가락은 왜 틀을 밀지 못할까요? 손잡이를 열 바퀴 돌리면 틀은 어디에 있을까요?",
         "막대를 내렸을 때 손잡이를 거꾸로 돌리면 틀은 어느 쪽으로 갈까요? 이의 곧게 선 면과 비스듬히 누운 면(비탈) 중 어느 쪽을 밀게 되나요?"],
    simplify=[],      # 아래에서 숫자를 넣어 채워요
    note="틀은 납작하게, 캠은 손가락 면을 바닥에, 손잡이 팔은 팔 판을 바닥에, 막대는 멍에 판(앞면)을 바닥에 놓고 뽑아요(서포트 없음). "
         "채움 20% 이상, 벽 3겹으로 해요. 꼬치 굵기가 가게마다 달라서, 먼저 시험 조각으로 구멍을 골라요. "
         "틀은 핀에 매달려 가볍게 좌우로 미끄러져야 해요. 뻑뻑하면 홈 안쪽을 사포로 다듬어요.",
)
GUIDE["simplify"] = [
    f"캠 축은 모델 자리(뒤판 가운데, 높이 {M_CAM[1]:g} mm)에서 {M_CAM[1] - AX[1]:g} mm 내려 K5 에 두었어요. 막대와 안내 꼬치가 뒤판 위 끝 안에 들어오게 하려고요.",
    f"막대가 오르내리는 거리를 모델의 {M_DELTA:g} mm 에서 구멍 간격인 {D:g} mm 로 늘렸어요. 그래서 막대의 세 자리를 잠금 꼬치 하나를 L13(내림)·L14(가운데)·L15(올림) 구멍에 꽂아 고를 수 있어요. "
    "모델은 조속기가 막대를 움직이지만, 여기서는 학생이 옮겨 꽂아요.",
    f"출력 부품과 꼬치의 놀음에도 확실하게 물리도록 이와 캠을 바꿨어요: 이 간격 {M_P:g} mm 에서 {P:g} mm, 이 높이 {M_TH:g} mm 에서 {TH:g} mm, "
    f"가운데 자리의 틈 {M_GAP:g} mm 에서 {G_N:g} mm, 물릴 때 겹침 {M_DELTA - M_GAP:g} mm 에서 {OV:g} mm. 손가락 끝까지의 길이는 {M_REACH:g} mm 에서 {R_TIP:g} mm 로 짧게 했어요"
    "(손가락이 짧아야 많이 겹쳐도 한 바퀴에 이 하나만 밀어요).",
    f"한쪽 랙의 이를 모델의 {M_TEETH}개에서 {N_T}개로 줄였어요. 틀이 끝에서 끝까지 {N_T}칸 가고, 끝까지 가면 이가 없어 손가락이 헛돌아요. 이가 많으면 틀이 뒤판 밖까지 나가요.",
    f"이의 등(비탈진 면)을 모델의 {M_BETA:.0f}° 에서 {BETA:g}° 로 세웠어요. 손잡이를 거꾸로 돌리면 손가락이 이 비탈을 밀게 되는데, 비탈이 누우면 틀이 들려 끼고, 세우면 틀이 반대쪽으로 한 칸씩 가요.",
    "모델은 틀 뒤의 큰 살 바퀴가 엔진에서 캠 축을 돌려요. 여기서는 손이 돌리므로 큰 바퀴 대신 맨 앞에 손잡이 팔을 달았어요. "
    "손잡이 팔은 손가락 반대쪽을 보게 해서 손가락과 이가 가려지지 않게 했고, 캠과는 육각 돌기로 물려요(두 부품으로 나눠야 서포트 없이 뽑혀요).",
    f"모델의 좌우 안내 블록은 뺐어요. 틀은 모델처럼 멍에의 두 핀(가로 {2 * PIN_X:g} mm 떨어짐)이 윗막대의 가로 홈을 따라 미끄러지는 것으로 좌우로 안내돼요. "
    f"거꾸로 돌리면 틀이 가운데에서 {X_REV:g} mm 까지 가는데, 그만큼 받는 안내 블록을 두면 틀 옆 막대가 뒤판 밖으로 나가요.",
    "모델의 막대 위 안내 블록 대신, 막대 줄기에 세로 홈을 내어 K10·K13 꼬치에 꿰었어요.",
]


# ═════════════════ 그림 ═════════════════
def cam_plan_at(th):
    return affinity.translate(affinity.rotate(finger_plan().difference(K.turn_hole()), th, origin=(0, 0)), *AX)


def crank_plan_at(th):
    g = unary_union([crank_plate_plan(False), circ(PAD_R, (-HR, 0.0))]).difference(K.fit_hole(-HR, 0.0)).difference(K.turn_hole())
    return affinity.translate(affinity.rotate(g, th, origin=(0, 0)), *AX)


def _push_state(mode="down"):
    """그림에 쓸 자세: 손가락이 랙을 미는 한가운데쯤"""
    steps = fwd_runs()[mode][1]
    a, b = (STOPS[1], STOPS[2]) if mode == "down" else (STOPS[-2], STOPS[-3])
    lo, hi = min(a, b) - 0.5, max(a, b) + 0.5
    seg = [s for s in steps if abs(s["X1"] - s["X0"]) > 1e-6 and lo <= s["X0"] <= hi and lo <= s["X1"] <= hi]
    s = seg[len(seg) // 2]
    return s["th"], s["X1"]


def draw():
    C_ = K.D.C
    th_p, X_p = _push_state("down")
    dy = DY["down"]
    f = K.Fig(1400, 1040)
    f.at(620, 680, 3.6)
    f.text(20, 28, f"{NO:03d} 엔진 조속기용 이중 랙 틀 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리, 막대 내림 L13)", "h", "start", px=True)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(frame_at(STOPS[0], dy), "none", C_["part_s"], 1.0, 1.0, "5 3")
    f.printed(frame_at(X_p, dy), 0.9)
    f.printed(cam_plan_at(th_p), 0.95, hatch="hp2")
    f.printed(rod_plan_at(dy), 0.8, hatch="hp2")
    f.printed(crank_plan_at(th_p), 0.55)
    f.skewer_end(*AX, name="")
    f.skewer_end(*handle_xy(th_p), name="")
    for h, p in zip(GUIDE_H, GUIDE_P):
        f.skewer_end(*p, name=h, dy=-12)
    f.skewer_end(*lock_xy("down"), name="")
    for k, (m_, t_) in enumerate((("up", "빈 구멍 L15(올림 자리)"), ("mid", "빈 구멍 L14(가운데 자리)"), ("down", "잠금 꼬치 L13(내림 자리)"))):
        q = lock_xy(m_)
        f.label(q[0] + 1.5, q[1] + 1.0, 86, 165 - 10 * k, t_, "start")
    f.arc_arrow(AX[0], AX[1], 15.5, 30, 150)
    f.line(X_p - 30, 16, X_p - 46, 16, "arr", False, True)
    f.text(AX[0] + 2, AX[1] - 7.5, CAM_H, "hn", "start")
    tp = rotp((AX[0] + A_F, AX[1]), th_p, AX)
    f.label(tp[0], tp[1] + 1, -86, 150, "손가락 캠(손가락 하나, 반시계로 돎)", "end")
    f.label(X_p - 30, AX[1] + dy + Y_ROOT - 1.5, -86, 128, "윗랙(이가 아래로 남)", "end")
    f.label(X_p + 20, AX[1] + dy - Y_ROOT + 1.5, -86, 30, "아랫랙(이가 위로 남)", "end")
    f.label(X_p - 45, AX[1] + dy + SLOT_Y, -86, 104, "이중 랙 틀의 가로 홈", "end")
    hx = handle_xy(th_p)
    f.label(hx[0] + 2, hx[1] - 2, 86, 30, "손잡이 팔 + 손잡이 꼬치(맨 앞)", "start")
    f.label(PIN_X, PIN_Y0 + dy, 86, 104, "멍에 핀(틀이 매달려 좌우로 미끄러짐)", "start")
    f.label(STEM_HW - 2, STEM_Y1 + dy - 16, 86, 128, "막대 줄기(세로 홈 + 잠금 구멍)", "start")
    f.label(STOPS[0] + HALF, AX[1] + dy - 10, 86, 62, "점선 = 오른쪽 끝(여기서 왼쪽으로 한 칸씩)", "start")
    f.text(X_p - 38, 9.5, "틀이 왼쪽으로", "s")
    # 세 자리 확대
    for k, (mode, tag) in enumerate((("mid", "가운데 L14: 손가락이 안 닿아요"), ("down", "내림 L13: 윗랙을 왼쪽으로 밀어요"), ("up", "올림 L15: 아랫랙을 오른쪽으로 밀어요"))):
        ox, oy = 250 + 450 * k, 800
        f.raw(f'<rect x="{ox - 210}" y="{oy - 110}" width="420" height="230" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.at(ox, oy + 22, 2.9)
        th, Xs = (90.0, 0.0) if mode == "mid" else _push_state(mode)
        cy = -DY[mode]                    # 틀(창)을 가운데에 두고 그리면 캠 축이 막대를 옮긴 만큼 반대로 비켜 보여요
        fr = frame_plan().intersection(box(-66 - Xs, -Y_OUT, 66 - Xs, Y_ROOT + 2.5))
        f.printed(affinity.translate(fr, Xs, 0.0), 0.9)
        f.printed(affinity.translate(affinity.rotate(finger_plan().difference(K.turn_hole()), th, origin=(0, 0)), 0.0, cy), 0.95, hatch="hp2")
        f.path(circ(R_TIP, (0.0, cy)), "none", C_["dim"], 0.8, 1.0, "3 3")
        f.skewer_end(0.0, cy, name="")
        if mode == "down":
            f.line(-30, 31.5, -52, 31.5, "arr", False, True)
        elif mode == "up":
            f.line(30, 31.5, 52, 31.5, "arr", False, True)
        f.text(ox - 196, oy - 88, tag, "t", "start", px=True)
    K.notes(f, 945, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품(틀과 캠은 뒤판 바로 앞, 막대는 그 앞, 손잡이 팔은 맨 앞). 점선 원 = 손가락 끝이 지나는 길.",
        "● 막대 자리: 잠금 꼬치를 L14 에 꽂으면 가운데(틀이 안 움직임), L13 이면 내림(왼쪽으로 한 칸씩), L15 면 올림(오른쪽으로 한 칸씩).",
        f"● 손잡이 한 바퀴 = 틀 한 칸({P:g} mm). 끝에서 끝까지 {N_T}칸이고, 끝에 가면 손가락이 헛돌아요. 막대를 옮길 때는 손잡이를 옆으로 둬요.",
        "● 손잡이를 거꾸로 돌리면 손가락이 이의 비탈진 등을 밀어 틀이 반대쪽으로 한 칸씩 가요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 엔진 조속기용 이중 랙 틀 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1100, 940)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 4가지 + 꼬치 자르기 표", "h", "start", px=True)
    g.at(330, 230, 3.6)
    g.printed(frame_plan(), 1.0)
    g.dimension(-HALF, -Y_OUT - 6, HALF, -Y_OUT - 6, f"{2 * HALF:.0f}", (0, 15))
    g.dimension(HALF + 6, -Y_OUT, HALF + 6, TOP_OUT, f"{Y_OUT + TOP_OUT:.0f}", (22, 0))
    up, _ = teeth_local()
    xt = up[1].bounds
    g.text(xt[0] - 3, T0 - 12.5, f"이 간격 {P:g}, 이 높이 {TH:g}", "s", "start")
    g.text(0, SLOT_Y + 6.5, f"가로 홈(폭 {2 * SLOT_HH:.1f}): 멍에 핀이 지나가요", "s")
    g.text(0, -3, f"이중 랙 틀 1개(두께 {Z_FR[1] - Z_FR[0]:g}, 한쪽 이 {N_T}개)", "s")
    # 캠
    g.at(150, 600, 6.0)
    g.printed(finger_plan().difference(K.turn_hole()), 1.0, hatch="hp2")
    g.path(K.hex_shape(0, 0, HEX).difference(K.turn_hole()), "none", C_["part_s"], 1.2, 1.0, "3 2")
    g.dimension(0, -10, R_TIP, -10, f"{R_TIP:g}", (0, 15))
    g.text(4, 15, "손가락 캠 1개", "s")
    g.text(4, 10.5, f"(손가락 폭 {2 * RHO:g}, 점선 = 육각 돌기 {HEX:g})", "s")
    # 손잡이 팔
    g.at(500, 600, 4.4)
    cp = unary_union([crank_plate_plan(False), circ(PAD_R, (-HR, 0.0))]).difference(K.fit_hole(-HR, 0.0)).difference(K.turn_hole())
    g.printed(affinity.rotate(cp, 180.0, origin=(0, 0)), 1.0)
    g.path(K.hex_shape(0, 0, HEX + 2 * HEX_CL), "none", C_["part_s"], 1.2, 1.0, "3 2")
    g.dimension(0, -14, HR, -14, f"손잡이 구멍까지 {HR:g}", (0, 15))
    g.text(9, 23, "손잡이 팔 1개(앞에서 본 모양)", "s")
    g.text(9, 18.5, f"(판 {Z_CR[1] - Z_CR[0]:g}, 가운데 {Z_HUB - Z_CR[0]:g}, 기둥 높이 {Z_PIL[1] - Z_CR[0]:.0f})", "s")
    g.text(9, 14, f"점선 = 뒤에서만 판 육각 구멍 {HEX + 2 * HEX_CL:.1f}", "s")
    # 막대
    g.at(850, 360, 3.2)
    rp = affinity.translate(yoke_plan(), 0.0, -PIN_Y0)
    g.printed(rp, 1.0, hatch="hp2")
    for s in (-1, 1):
        g.path(circ(PIN_R, (s * PIN_X, 0.0)), "#fde68a", C_["part_s"], 1.2)
    g.dimension(-PIN_X, -9, PIN_X, -9, f"핀 사이 {2 * PIN_X:g}", (0, 15))
    g.text(-STEM_HW - 3, STEM_Y1 - PIN_Y0 - 6, "줄기 세로 홈(K10·K13)", "s", "end")
    g.text(STEM_HW + 3, LOCK_P[1] - PIN_Y0 - 1, "잠금 구멍", "s", "start")
    g.text(0, STEM_Y1 - PIN_Y0 + 5, f"막대 1개(핀 지름 {2 * PIN_R:g}, 길이 {Z_PIN[1] - Z_PIN[0]:.0f})", "s")
    # 꼬치 표
    y0 = 800
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2)."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 엔진 조속기용 이중 랙 틀 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    fr0 = frame_at(0.0, 0.0)
    cam0 = cam_plan_at(TH_ASM)
    rod0 = rod_plan_at(0.0)
    cr0 = crank_plan_at(TH_ASM)
    th_p, X_p = _push_state("down")
    base = [("뒤판", K.BOARD_T, "board")]
    sk_all = [CAM_H] + list(GUIDE_H)
    steps = [
        dict(cap="꼬치를 잘라요: 25 mm 3개, 30 mm 2개. 무대는 똑바로 세워요."),
        dict(cap="K5 에 30 mm 꼬치, 손가락 캠을 끼워 뒤판까지. 손가락은 오른쪽 옆으로.", sk=[CAM_H], new=[cam0],
             stack=base + [("캠", Z_CR[0], "new"), ("팔", Z_HUB - Z_CR[0], "gap"), ("", Z_RING[0] - Z_HUB, "gap"), ("고리", 2, "gap")], stack_title="K5 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="K10·K13 에 25 mm 안내 꼬치.", sk=list(GUIDE_H), old=[cam0], sk_old=[CAM_H]),
        dict(cap="틀을 창이 캠을 둘러싸게 뒤판에 대요(가로 홈이 위). 양 끝이 D·R 줄 바로 바깥.", new=[fr0], old=[cam0], sk_old=sk_all),
        dict(cap="막대 핀을 틀 홈에, 줄기 홈을 K10·K13 에 끼우고 L14 에 잠금 꼬치. 두 꼬치 끝에 고리.", sk=[LOCK_H["mid"]],
             new=[rod0], old=[cam0, fr0], sk_old=sk_all,
             stack=base + [("막대", 10.5, "new"), ("", 0.5, "gap"), ("고리", 2, "ring")], stack_title="K10 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="손잡이 팔을 손가락 반대쪽으로 육각 돌기에 끼우고 K5 에 고리(팔이 안 빠져요), 손잡이 꼬치 30 mm.", new=[cr0], old=[cam0, fr0, rod0],
             sk_old=sk_all + [LOCK_H["mid"]],
             stack=base + [("캠", Z_CR[0], "old"), ("팔", Z_HUB - Z_CR[0], "new"), ("", Z_RING[0] - Z_HUB, "gap"), ("고리", 2, "ring")], stack_title="K5 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="가운데 자리(L14)에서 손잡이를 반시계로 돌려요. 틀은 가만히 있어요.", old=[cam0, fr0, rod0, cr0],
             sk_old=sk_all + [LOCK_H["mid"]], spin=[(AX[0], AX[1], HR + 9, 200, 330)]),
        dict(cap="손잡이를 옆으로 두고 막대를 내려 L13 에 꽂아요. 한 바퀴에 한 칸씩 왼쪽으로 가요(올려 L15 면 오른쪽).",
             old=[cam_plan_at(th_p), frame_at(X_p, DY["down"]), rod_plan_at(DY["down"]), crank_plan_at(th_p)],
             sk=[LOCK_H["down"]], sk_old=sk_all, arrows=[(-30, 25, -52, 25), (32, 150, 32, 140)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 엔진 조속기용 이중 랙 틀 — 만드는 순서", steps,
                        cols=("A", "U"), rows=(1, 15), per_row=4, pw=280,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def check():
    rows = []
    ex = exit_x()
    # 1 자리
    names = [K.name_of(*K.hole(h)) for h in (CAM_H,) + GUIDE_H + tuple(LOCK_H.values())]
    lock_dy = [K.hole(LOCK_H[m])[1] - LOCK_P[1] for m in ("down", "mid", "up")]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위, 막대 세 자리 = 잠금 구멍 셋(간격 = 막대 오르내림)",
                      all(names) and lock_dy == [DY["down"], 0.0, DY["up"]],
                      f"캠 {CAM_H}(모델 자리에서 {math.dist(AX, M_CAM):.1f} mm 아래), 막대 안내 {GUIDE_H[0]}·{GUIDE_H[1]}, 잠금 {LOCK_H['down']}(내림)·{LOCK_H['mid']}(가운데)·{LOCK_H['up']}(올림): "
                      f"막대 자리 {', '.join(f'{d:+.0f}' for d in lock_dy)} mm"))
    # 2 세 자리: 기하
    rows.append(K.row("가운데 자리에서 손가락 끝과 두 랙 이끝 사이가 같고 틈 4 mm 이상, 물리면 4 mm 이상 겹침", G_N >= 4 and OV >= 4 and TH > OV + 1,
                      f"손가락 끝까지 {R_TIP:g}, 이끝 높이 ±{T0:g}(틈 {G_N:g}), 막대를 {D:g} mm 옮기면 이끝 {T_E:g}(겹침 {OV:g}, 이 높이 {TH:g} 라 손가락이 이뿌리에 {TH - OV:g} mm 못 미침). "
                      f"모델은 틈 {M_GAP:g}, 겹침 {M_DELTA - M_GAP:g}"))
    # 3 내림·올림: 앞으로 돌리면 한 바퀴에 한 칸, 끝에서 멈춤
    fw = fwd_runs()
    ed, eu = fw["down"][0], fw["up"][0]
    okd = steps_ok(ed, -P, N_T) and not fw["down"][2]
    oku = steps_ok(eu, P, N_T) and not fw["up"][2]
    rows.append(K.row(f"내림(L13)·올림(L15): 손잡이를 반시계로 {REVS}바퀴 돌리면 한 바퀴에 정확히 한 칸({P:g} mm)씩, {N_T}칸 가서 이가 끝나면 멈춤", okd and oku,
                      f"틀 층에서 손가락·틀 윤곽을 1° 씩 돌리고 겹치면 손가락이 미는 쪽으로 틀을 밀어 봄. 내림(오른쪽 끝에서): 바퀴마다 틀 자리 {', '.join(f'{x:.2f}' for x in ed)}; "
                      f"올림(왼쪽 끝에서): {', '.join(f'{x:.2f}' for x in eu)}. 다 밀린 이는 늘 {ex:.2f} mm(캠 축 왼쪽)에 남아 다음 바퀴에 다음 이를 밀어요"
                      + (f". 문제: {fw['down'][2][:2]} {fw['up'][2][:2]}" if fw["down"][2] or fw["up"][2] else "")))
    # 4 가운데: 안 닿음
    mr = mid_runs()
    okm = all((not b) and abs(e[-1] - X) < 1e-9 and a <= TOL for X, e, b, a in mr)
    rows.append(K.row("가운데(L14): 어느 틀 자리에서 몇 바퀴를(거꾸로도) 돌려도 손가락이 틀에 안 닿고 틀이 그대로", okm,
                      f"틀 자리 {', '.join(f'{X:+.1f}' for X, _, _, _ in mr[:len(STOPS) + 2])} 에서 3바퀴, 두 곳에서 거꾸로 2바퀴: 겹친 넓이 가장 클 때 {max(a for _, _, _, a in mr):.5f} 제곱 mm, 틀 움직임 0"))
    # 5 거꾸로
    rv = rev_runs()
    d0, u0 = rv["down0"][0], rv["up0"][0]
    okr = (not rv["down0"][2]) and (not rv["up0"][2]) and all(b - a >= -1e-6 for a, b in zip(d0, d0[1:])) and all(b - a <= 1e-6 for a, b in zip(u0, u0[1:])) \
        and abs(d0[-1] - d0[-2]) < 1e-6 and abs(u0[-1] - u0[-2]) < 1e-6 and d0[-1] <= X_REV and u0[-1] >= -X_REV \
        and any(abs((b - a) - P) < 0.15 for a, b in zip(d0, d0[1:])) and rv["down_end"][0][-1] == rv["down_end"][0][0] and not rv["down_end"][2] and not rv["up_end"][2]
    rows.append(K.row("거꾸로(시계 방향) 돌리면: 손가락이 이 비탈을 밀어 틀이 반대쪽으로 한 칸씩 가고, 끝에서 멈춤(끼지 않음)", okr,
                      f"내림에서 거꾸로(가운데에서): {', '.join(f'{x:.2f}' for x in d0)} — 오른쪽으로; 올림에서 거꾸로: {', '.join(f'{x:.2f}' for x in u0)} — 왼쪽으로. "
                      f"끝 자리 ±{max(d0[-1], -u0[-1]):.2f} mm 는 홈·창이 받는 {X_REV:g} mm 안. 앞으로 돌려 간 끝(±{STOPS[0]:g})에서 거꾸로 돌리면 밀 이가 없어 그대로"))
    # 6 꼬치 놀음
    pr = play_runs()
    bad6 = []
    for name, mode, dirn, ends, x in pr:
        if mode == "mid":
            if x > TOL:
                bad6.append(f"{name} 가운데 겹침 {x:.3f}")
            continue
        if x:
            bad6.append(f"{name} {mode} {x[:1]}")
            continue
        if dirn > 0:
            if not steps_ok(ends, -P if mode == "down" else P, 3, 0.15, 1.0):
                bad6.append(f"{name} {mode} {[round(e, 2) for e in ends]}")
        else:
            d_ = [b - a for a, b in zip(ends, ends[1:])]
            if not all((x_ >= -1e-6 if mode == "down" else x_ <= 1e-6) for x_ in d_) or not any(abs(abs(x_) - P) < 0.4 for x_ in d_):
                bad6.append(f"{name} 거꾸로 {mode} {[round(e, 2) for e in ends]}")
    rows.append(K.row("꼬치 놀음 ±0.3 mm·틀이 홈 틈만큼 들려도: 가운데는 안 닿고, 내림·올림은 한 바퀴에 한 칸, 거꾸로도 한 칸씩", not bad6,
                      "; ".join(bad6[:4]) if bad6 else
                      f"{len(PLAY)}가지 비킴({', '.join(n for n, _, _ in PLAY)})마다 내림·올림 앞으로 3바퀴(첫 바퀴에 칸 자리로 바로잡힌 뒤 한 칸씩), 거꾸로 3바퀴, 가운데 겹침을 봄: 모두 맞음"))
    # 7 기세로 넘침
    v, vel, slide = overshoot()
    osr = overshoot_runs()
    ok7 = all(not b and steps_ok(e, -P if m_ == "내림" else P, 3, 0.15, abs(d) + 0.3) and min(abs(e[1] - s_) for s_ in STOPS) < 0.15 for m_, d, e, b in osr) and slide < P / 2
    rows.append(K.row("밀린 틀이 기세로 더 미끄러져도 다음 바퀴에 바로잡힘(어긋남이 쌓이지 않음)", ok7,
                      f"손가락이 이를 놓을 때 틀은 손잡이가 1° 돌 때 {v * DEG:.3f} mm 씩 움직여요. 한 바퀴를 1초에 빨리 돌리면 1초에 {vel:.1f} mm 빠르기, 마찰 {min(MUS):g} 로 멈추기까지 {slide:.2f} mm. "
                      f"그보다 넉넉히 {slide + 1:.1f} mm 앞서거나 1 mm 뒤처진 자리에서 돌려도: "
                      + "; ".join(f"{m_} {d:+.1f}: {', '.join(f'{x:.2f}' for x in e)}" for m_, d, e, _ in osr)))
    # 8 막대 옮기기
    w = change_window()
    rows.append(K.row("막대를 옮길 때(틀이 위아래로 10 mm 지나감) 손가락이 옆을 보면 어느 랙에도 안 닿음(양쪽 20° 이상 여유)", w >= 20,
                      f"손가락(손잡이 반대쪽)이 오른쪽이나 왼쪽 옆에서 ±{w}° 안이면, 틀 자리(앞뒤 끝 포함 7곳)마다 막대를 내림부터 올림까지 0.5 mm 씩 옮겨도 겹침 0"))
    # 9 끼임
    js = jam_stats()
    ok9 = all(js[nm]["lock"] > max(MUS) and js[nm]["n"] >= 10 and all(math.isfinite(js[nm][mu][0]) for mu in MUS) for nm in ("앞으로", "거꾸로"))
    rows.append(K.row(f"틀이 두 핀 위에서 기울어 끼지 않음: 미는 걸음마다 스스로 잠기기 시작하는 마찰 계수가 {max(MUS):g} 보다 큼", ok9,
                      f"미는 걸음마다 실제 닿은 점과 그 모서리의 법선(손가락 마찰로 양쪽으로 기울여 봄)으로 힘의 평형을 풀었어요. 틀은 두 핀(가로 {2 * PIN_X:g} mm)에 홈 위·아래 변이 걸려 위아래 힘을 받고, "
                      f"핀마다 마찰 계수에 누르는 힘을 곱한 만큼이 미끄럼 반대로 걸려요. 마찰 계수가 어느 값을 넘으면 평형 풀이가 없어져요(아무리 세게 밀어도 안 밀리는 끼임). 틀 약 {frame_mass():.0f} g. "
                      + "; ".join(f"{nm}({js[nm]['n']}걸음, 닿은 모서리 {', '.join(f'{k} {v}' for k, v in js[nm]['edges'].items())}): 잠기는 마찰 계수 {js[nm]['lock']:.2f}"
                                  f"({js[nm]['where'][0]}, {js[nm]['where'][1]}), "
                                  + ", ".join(f"마찰 {mu:g} 에서 미는 힘 틀 무게의 {js[nm][mu][0]:.2f}배·손잡이 힘 약 {js[nm][mu][1]:.0f} g" for mu in MUS)
                                  for nm in ("앞으로", "거꾸로"))))
    hs = headon_stats()
    bd = hs["band"]
    ok9h = not hs["indexed"]               # 거꾸로 돌린 뒤의 여유는 글로만 알려요(학생 글에 막히면 반 칸 밀라고 적음)
    rows.append(K.row(f"손가락이 이에 처음 닿을 때 이끝을 정면으로 누르지 않음: 칸 자리 ±1 mm(꼬치 놀음·틀 들림 포함)에서 손잡이를 옆부터 {DTH_HIT:g}° 씩 돌려 봄", ok9h,
                      ("; ".join(hs["indexed"][:4]) + ". " if hs["indexed"] else
                       f"칸 자리 {len(STOPS) - 2}곳에서 틀을 1 mm 씩 양쪽으로 비키고 꼬치 놀음 {len(PLAY) + 1}가지를 섞어도 모두 막히지 않아요. ")
                      + "칸 사이로 어긋난 자리(한 칸 12 mm 를 0.25 mm 씩)에서는 처음에 이끝 평평한 면을 정면으로 눌러 막히는 너비가 "
                      + ", ".join(f"{MODE_KR[m_]} {'앞으로' if d_ > 0 else '거꾸로'} {bd[(m_, d_)][0]:.1f} mm" for m_ in ("down", "up") for d_ in (1, -1))
                      + " 있어요(그래서 조립 때 틀을 칸 자리에 걸고, 막히면 반 칸 밀어 주라고 적었어요). 손가락은 늘 같은 자리에서 이를 놓으므로 앞으로 돌리는 동안에는 칸 자리를 벗어나지 않아요. "
                      + "거꾸로 돌려 멈춘 자리에서 다시 앞으로 돌릴 때 막히는 자리까지: "
                      + ", ".join(f"{MODE_KR[m_]} {v[1]:.2f} mm" if v[1] is not None else f"{MODE_KR[m_]} 2 mm 이상" for m_, v in hs["rev"].items())))
    rs = rod_stats()
    ok9b = all(math.isfinite(rs[mu][0]) and rs[mu][0] < 4 and math.isfinite(rs[mu][1]) for mu in MUS)
    rows.append(K.row("막대를 손으로 올리고 내릴 때 두 안내 꼬치 사이에서 기울어 끼지 않음(마찰 0.3·0.5)", ok9b,
                      f"줄기 홈이 K10·K13({GUIDE_P[1][1] - GUIDE_P[0][1]:.0f} mm 떨어짐)에 옆으로 닿고 마찰이 움직임 반대로 걸린다고 풀었어요(줄기 위 끝 가운데·양쪽 모서리를 잡고, 틀이 왼쪽 끝·가운데·오른쪽 끝일 때). "
                      f"막대 약 {rod_mass():.0f} g + 틀 {frame_mass():.0f} g. "
                      + "; ".join(f"마찰 {mu:g}: 올릴 때 무게의 {rs[mu][0]:.2f}배, 내릴 때 손으로 {rs[mu][1]:.2f}배 더, 가운데 틀이면 잠금을 빼면 저절로 내려감 {'예' if rs[mu][2] else '아니오'}" for mu in MUS)))
    # 10 겹침
    bad, worst, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 세 자리·미는 중·거꾸로·끝·막대 옮기는 중), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {worst:.4f} 세제곱 mm(캠·손잡이 팔·손잡이 꼬치·틀·막대·잠금 꼬치·꼬치 셋·고리 셋·뒤판·바닥판)"))
    # 11 조립 경로
    ap = assembly_paths()
    rows.append(K.row("조립 순서대로 부품을 앞에서 밀어 넣을 때 이미 끼운 것에 막히지 않음(입체 경로)", all(v_ <= 0.01 for _, v_ in ap),
                      "; ".join(f"{nm} {v_:.3f}" for nm, v_ in ap)))
    # 12 손잡이
    gap = 9e9
    for s in sample_states()[::3]:
        hk = handle_skewer(s["th"])
        others = [m for nm, m in movers(s) if nm not in ("손잡이 팔", "손잡이 꼬치")] + [m for nm, m in statics()]
        for o in others:
            gap = min(gap, hk.min_gap(o, 20.0))
    y_low = AX[1] - HR - K.SKEWER_D / 2
    engage = Z_PIL[1] - Z_HH
    ok12 = HR >= 18 and engage >= 8 and SK_HAN[2] <= 60 and gap >= 12 and y_low - K.BASE_TOP >= 12 and SK_HAN[1] >= 12
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 꼬치 8 mm 이상 물림, 끝이 뒤판 앞 60 mm 이내, 뒤판·바닥판·다른 부품과 12 mm 이상", ok12,
                      f"손잡이 꼬치가 축에서 {HR:g} mm, 기둥에 {engage:g} mm 물림, 뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g} mm, 가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm, "
                      f"다른 부품(틀·막대·캠·꼬치·고리·뒤판)과 가장 가까울 때 {gap:.1f} mm. 손잡이 팔 판은 틀 앞면보다 {Z_CR[0] - Z_FR[1]:g} mm, 멍에와는 옆으로 떨어져 지나가요"))
    # 13 앞뒤 쌓기
    ok13 = (Z_CAM[0] <= Z_FR[0] and Z_CAM[1] >= Z_FR[1] and Z_CR[0] - Z_FR[1] >= 0.5 and Z_BOSS[0] <= Z_CR[0] and Z_BOSS[1] >= Z_CR[1] - 0.5
            and Z_RING[0] - Z_HUB >= 0.5 and SK_CAM[2] - Z_RING[1] >= 1 and Z_YK[0] - Z_FR[1] >= 0.5 and Z_PIN[0] <= Z_FR[0] + 0.5
            and Z_GRING[0] - Z_STEM[1] >= 0.5 and SK_GD[2] - Z_GRING[1] >= 1 and SK_LOCK[2] - Z_STEM[1] >= 5 and Z_HH - Z_YK[1] >= 12)
    rows.append(K.row("앞뒤(z) 쌓기: 손가락과 이가 같은 층, 꼬치가 고리 앞으로 나옴, 손잡이 구멍 바닥이 멍에보다 12 mm 앞", ok13,
                      f"캠 손가락 {Z_CAM[0]:g}~{Z_CAM[1]:g} · 틀 {Z_FR[0]:g}~{Z_FR[1]:g}(손가락이 틀 두께를 다 덮음) · 육각 돌기 {Z_BOSS[0]:g}~{Z_BOSS[1]:g} · 손잡이 팔 판 {Z_CR[0]:g}~{Z_CR[1]:g}, 가운데 덮개 앞면 {Z_HUB:g} · K5 고리 {Z_RING[0]:g}~{Z_RING[1]:g} · K5 꼬치 끝 {SK_CAM[2]:g}; "
                      f"멍에 판 {Z_YK[0]:g}~{Z_YK[1]:g}, 핀 {Z_PIN[0]:g}~{Z_YK[0]:g}(틀 홈을 {Z_FR[1] - Z_PIN[0]:g} mm 지남), 줄기 {Z_STEM[0]:g}~{Z_STEM[1]:g} · 안내 고리 {Z_GRING[0]:g}~{Z_GRING[1]:g} · 안내 꼬치 끝 {SK_GD[2]:g}, "
                      f"잠금 꼬치가 막대 앞으로 {SK_LOCK[2] - Z_STEM[1]:g} mm 나옴(잡고 뺄 자리); 손잡이 구멍 바닥 {Z_HH:g}"))
    # 14 꼬치 길이
    ok14 = all(s_["len"] % 5 == 0 for s_ in SKEWERS) and all(abs((z1 - z0) - Ln) < 1e-9 for Ln, z0, z1 in (SK_CAM, SK_GD, SK_LOCK, SK_HAN)) \
        and max(SK_CAM[2], SK_GD[2], SK_LOCK[2]) <= 40 and SK_HAN[2] <= 60 and min(s_["len"] for s_ in SKEWERS) >= 15
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에 꽂는 꼬치는 앞으로 40 mm 이내, 손잡이 끝 60 mm 이내", ok14,
                      f"K5 {SK_CAM[0]}(앞 {SK_CAM[2]:g}), K10·K13·잠금 {SK_GD[0]}(앞 {SK_GD[2]:g}), 손잡이 {SK_HAN[0]}(뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g})"))
    # 15 구멍 크기
    hr = {}
    hr["캠(도는)"] = (_hole_r(cam_asm(), 3.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["육각 돌기 속(도는)"] = (_hole_r(cam_asm(), 9.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["손잡이 구멍(꼭 낌)"] = (_hole_r(crank_asm(), Z_HH + 4.0, (-HR, 0.0)), K.FIT_D / 2)
    hr["손잡이 팔 덮개(도는)"] = (_hole_r(crank_asm(), Z_HUB - 0.2, (0.0, 0.0)), K.TURN_D / 2)
    hr["막대 줄기 홈(미끄럼)"] = (_hole_r(rod_asm(), 9.0, (0.0, (SLOT_LO + SLOT_HI) / 2)), K.TURN_D / 2)
    hr["잠금 구멍(꼭 낌)"] = (_hole_r(rod_asm(), 3.0, LOCK_P), K.FIT_D / 2)
    ok15 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    hex_in = _hole_r(crank_asm(), 9.5, (0.0, 0.0))
    hex_out = K.D.man_slice(cam_asm(), 9.0)
    hex_gap = K.D.man_slice(crank_asm(), 9.5).distance(hex_out)
    slot_gap = (2 * SLOT_HH - 2 * PIN_R) / 2
    hb = _hole_r(crank_asm(), Z_HH - 1.0, (-HR, 0.0))
    rows.append(K.row("꼬치·핀이 구멍에 들어감(부품을 잘라 잼), 손잡이 구멍은 바닥이 막힘, 육각·핀 틈 한쪽 0.2", ok15 and hb == 0.0 and 0.15 < hex_gap <= 0.21 and abs(slot_gap - 0.2) < 1e-6,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 {K.SKEWER_D:g}; 육각 돌기와 손잡이 팔 육각 구멍 틈 {hex_gap:.2f}, "
                      f"멍에 핀(지름 {2 * PIN_R:g})과 틀 가로 홈(폭 {2 * SLOT_HH:.1f}) 틈 한쪽 {slot_gap:.1f}; 손잡이 구멍 바닥(z {Z_HH:g}) 아래 막힘"))
    # 15b 앞으로 빠지지 않음: 부품을 실제로 앞으로 밀어 고리·덮개에 걸리는지 잼(꼬치 둘레 놀음 0.2 만큼 옆으로도 비켜 봄)
    ring5 = _ring(*AX, Z_RING[0])
    play = (K.TURN_D - K.SKEWER_D) / 2
    hold_cr = min(vol(crank_solid(a).translate((play * math.cos(a * DEG), play * math.sin(a * DEG), Z_RING[0] - Z_HUB + 0.3)) ^ ring5)
                  for a in range(0, 360, 45))
    cam_gap = 0.7                          # 육각 돌기 꼭짓점이 비탈 천장에 닿기까지 약 0.6
    hold_cam = min(vol(cam_solid(a).translate((0.0, 0.0, cam_gap + 0.3)) ^ crank_solid(a)) for a in range(0, 360, 45))
    rows.append(K.row("손잡이 팔·캠이 앞으로 빠지지 않음: 앞으로 밀면 손잡이 팔 덮개가 K5 고리에, 캠 육각 돌기가 손잡이 팔 덮개에 걸림", hold_cr > 1.0 and hold_cam > 1.0,
                      f"손잡이 팔을 {Z_RING[0] - Z_HUB + 0.3:.1f} mm 앞으로 밀면 고리와 {hold_cr:.1f} 세제곱 mm 겹침(걸림), 캠을 {cam_gap + 0.3:.1f} mm 밀면 손잡이 팔과 {hold_cam:.1f} 세제곱 mm 겹침. "
                      f"육각 돌기는 손잡이 팔 뒤 구멍에 {Z_BOSS[1] - Z_CR[0]:.1f} mm 물려요(구멍 천장은 {CONE_DEG:g}° 비탈이라 서포트 없음)"))
    # 16 살 두께
    walls = {}
    walls["틀(창·홈~가장자리)"] = K.min_wall(frame_plan())
    walls["캠 허브(구멍~가장자리)"] = K.min_wall(K.D.man_slice(cam_asm(), 3.0))
    walls["육각 돌기"] = K.min_wall(K.D.man_slice(cam_asm(), 9.0))
    walls["손잡이 팔 판(육각 구멍)"] = K.min_wall(K.D.man_slice(crank_asm(), 9.5))
    walls["손잡이 기둥(구멍 둘레)"] = K.min_wall(K.D.man_slice(crank_asm(), Z_HH + 4.0))
    walls["손잡이 팔 덮개(비탈 천장)"] = K.min_wall(K.D.man_slice(crank_asm(), Z_BOSS[1] + 1.5))
    walls["막대 줄기(홈·잠금 구멍)"] = K.min_wall(K.D.man_slice(rod_asm(), 3.0))
    walls["손가락 폭"] = 2 * RHO
    walls["이끝 폭"] = FLAT
    walls["이 밑변"] = BASE
    walls["멍에 띠 폭"] = YK_R1 - YK_R0
    walls["틀 살"] = BAR
    walls["홈 위 살"] = TOP_OUT - SLOT_Y - SLOT_HH
    wmin = min(v for v in walls.values() if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(부품을 잘라 잼)", wmin >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items() if v is not None)))
    # 17 층 사이 응력
    ls = layer_stress()
    rows.append(K.row(f"세워 뽑는 기둥·돌기·핀: 옆으로 {PUSH_N:g} N 에 층 사이 굽힘 응력 12 아래(단위 N/제곱 mm)", all(v < 12.0 for v in ls.values()),
                      ", ".join(f"{k} {v:.1f}" for k, v in ls.items()) + f" — 실제 입체를 0.25 mm 마다 잘라 단면 계수로 셈(손잡이 기둥·캠 돌기는 손잡이 꼬치 끝 z {SK_HAN[2]:g} 에서 밂)"))
    # 18 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 아래를 보는 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sizes) + " mm"))
    # 19 무대 안
    low = AX[1] + DY["down"] - Y_OUT
    top = STEM_Y1 + DY["up"]
    side = HALF + X_REV
    ok19 = low - K.BASE_TOP >= 5 and top <= K.BOARD_Y[1] and side <= K.BOARD_X[1] and WIN_X >= X_REV + R_TIP + 1.5
    rows.append(K.row("무대 안(바닥판 위·뒤판 안), 틀이 가장 멀리 가도 창 끝이 손가락에 안 닿음", ok19,
                      f"내림일 때 틀 아래 끝 바닥판 위 {low - K.BASE_TOP:.1f} mm, 올림일 때 막대 위 끝 {top:.1f}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 틀이 가장 멀리 갔을 때 옆 끝 ±{side:.1f}(뒤판 ±{K.BOARD_X[1]:g}), "
                      f"그때 창 끝과 손가락 끝 틈 {WIN_X - X_REV - R_TIP:.1f} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    th = TH_ASM
    th_p, X_p = _push_state("down")
    return dict(
        turn=0,
        view=dict(az=-26, el=16, zoom=1.0),
        steps=[
            dict(text="꼬치를 표대로 잘라요(25 mm 3개, 30 mm 2개). 자른 끝은 사포로 다듬고, 무대는 똑바로 세워요.", add=[]),
            dict(text="K5 구멍에 30 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요. 손가락 캠을 육각 돌기가 앞으로 오게 끼워 뒤판까지 밀고, 손가락은 오른쪽 옆을 보게 둬요.",
                 add=[dict(kind="skewer", len=SK_CAM[0], at=CAM_H, solid=_sk(*AX, SK_CAM[1], SK_CAM[2])),
                      dict(kind="print", file="084-cam.stl", solid=cam_solid(th))]),
            dict(text="K10 과 K13 구멍에 25 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요. 막대를 위아래로 안내하는 꼬치예요.",
                 add=[dict(kind="skewer", len=SK_GD[0], at=h, solid=_sk(*p, SK_GD[1], SK_GD[2])) for h, p in zip(GUIDE_H, GUIDE_P)]),
            dict(text="이중 랙 틀을 가로 홈이 위로 오게 들고, 창이 캠을 둘러싸게 뒤판에 대요. 왼쪽 끝은 D 줄(D 글자가 붙은 세로 구멍 줄) 바로 바깥, 오른쪽 끝은 R 줄 바로 바깥에 오게 가운데에 맞춰요.",
                 add=[dict(kind="print", file="084-frame.stl", solid=frame_solid(0.0, 0.0))]),
            dict(text="막대의 두 핀을 틀 위쪽의 가로 홈에, 막대 줄기(위로 길게 뻗은 부분)의 세로 홈을 K10·K13 꼬치에 끼워 뒤판까지 밀어요. 줄기 구멍을 L14 에 맞춰 25 mm 잠금 꼬치를 꽂고, K10·K13 끝에 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="084-rod.stl", solid=rod_solid(0.0)),
                      dict(kind="skewer", len=SK_LOCK[0], at=LOCK_H["mid"], solid=lock_skewer("mid"))]
                 + [dict(kind="ring", t=2, solid=_ring(*p, Z_GRING[0])) for p in GUIDE_P]),
            dict(text="손잡이 팔이 손가락 반대쪽(왼쪽)을 향하게 들고 뒤쪽 육각 구멍을 캠의 육각 돌기에 끼워요. K5 끝에 얇은 고리를 끼워 팔이 빠지지 않게 하고, 기둥 구멍에 30 mm 손잡이 꼬치를 끝까지 꽂아요.",
                 add=[dict(kind="print", file="084-crank.stl", solid=crank_solid(th)),
                      dict(kind="ring", t=2, solid=_ring(*AX, Z_RING[0])),
                      dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=handle_skewer(th))]),
            dict(text="손잡이를 반시계 방향으로 돌려요. 막대가 가운데(L14)이면 손가락이 어느 랙에도 닿지 않아 틀이 가만히 있어요.", add=[]),
            dict(text="손잡이를 옆으로 두고(그래야 손가락이 이에 안 걸려요) 잠금 꼬치를 빼서 막대를 한 칸 내려 L13 에 꽂아요. 돌리면 한 바퀴에 한 칸씩 틀이 왼쪽으로 가요. "
                      "L15 에 꽂으면 오른쪽으로 가고, 끝까지 가면 손가락이 헛돌아요. 손잡이가 딱 막히면 조금 되돌리고 틀을 손으로 반 칸 밀어 줘요.", add=[]),
        ])
