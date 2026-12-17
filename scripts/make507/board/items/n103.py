# 103 나사로 미는 슬라이드 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m103.ts(키트 src/mm507/kit/k101.ts 의 K103),
# 설계표 docs/mm507-sheets/103.md 를 따라 만듦.
# ㄴ자 틀(기둥 + 바닥판 + 베드 + 안내 레일)의 기둥을 가로 나사(오른나사)가 꿰고, 나사에 끼운 T자 슬라이드(너트를 겸함)의 발이
# 레일을 걸터타요. 손잡이로 나사를 돌리면 슬라이드는 레일 때문에 돌지 못하고 나사 한 바퀴에 피치(5 mm)만큼 옆으로 밀려 가요.
#   틀 — 뒤판 E10·M4·S4 꼬치로 붙는 한 덩어리. 기둥은 두 장의 판(나사 구멍이 두 판을 꿰뚫음), 레일은 바닥판에서 솟은 벽의 윗부분.
#   나사 — 사다리꼴 나사산(옆면 45°, 피치 5)이 난 막대 + 기둥 속 굴대(지름 14.4) + 왼쪽 네모 끝(한 변 10). 오른쪽 끝은 받침 없음(모델과 같음).
#          나사산이 시작하는 곳의 턱이 기둥 오른쪽 판에, 손잡이 허브가 기둥 왼쪽 판에 닿아 나사가 축 방향으로 밀리지 않아요(양쪽 받침).
#   손잡이 — 네모 끝에 끼우고 가로 꼬치 핀으로 잠금. 손잡이 꼬치 구멍은 축에서 18 mm.
#   슬라이드 — 몸통 속 암나사(나사를 틈만큼 굵게 한 칼로 판 모양) + 아래 발(레일을 걸터타는 홈). 발 홈의 옆벽이 레일 옆면에 닿아 돌지 못해요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 나사 축 = (x, YS, ZS). 나사·손잡이·슬라이드의 로컬 좌표는 x 를 그대로 쓰고 원점이 나사 축 위(y, z 를 YS, ZS 만큼 옮김).
# 나사 돈 각 θ(도) = +x 를 축으로 오른손 방향(왼쪽 손잡이 쪽에서 보면 시계 방향). 슬라이드 가운데 X = −P·θ/360 + (P 의 배수).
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

NO = 103
NAME = "나사로 미는 슬라이드"
MODEL = "m103"

DEG = math.pi / 180
MS = 10.0                        # 모델 x 를 오른쪽으로 옮긴 양(손잡이 꼬치가 뒤판 왼쪽 끝 안에 들고, 틀 꼬치가 구멍 격자에 맞게)

# ═════════════════ 나사산 ═════════════════
P_MODEL = 0.15 * K.UNIT          # 모델 피치 7.5(kit/k101.ts K103.pitch 0.15 × 50)
P = P_MODEL                      # 피치(한 바퀴에 나아가는 거리) — 모델과 같음
TURNS = 8                        # 슬라이드가 한쪽 끝에서 다른 끝까지 가는 바퀴 수(모델 K103.turns 와 같음) → 행정 60
ALPHA = 45.0                     # 옆면이 축에 수직인 면과 이루는 각(세워 뽑을 때 아래를 보는 옆면이 45° 비탈)
R_O = 10.5                       # 나사 바깥 반지름(모델 0.21 × 50)
R_R = 8.0                        # 나사 뿌리 반지름 → 산 높이 2.5
R_M = (R_O + R_R) / 2            # 피치 반지름 9.25(산 두께 = 골 폭 = 3.75)
CREST = P / 2 - (R_O - R_M) * 2 / math.tan(ALPHA * DEG)   # 이끝 평평한 폭 1.25
LAND = P / 2 - (R_M - R_R) * 2 / math.tan(ALPHA * DEG)    # 이뿌리 평평한 폭 1.25
N_CLR = 0.32                     # 암나사 옆면 틈(한쪽, 옆면에 수직 — 단면 다각형으로 0.01 쯤 줄어 재여요)
R_CLR = 0.4                      # 암나사 이끝·이뿌리 틈(반지름 방향)
RN_MIN = R_R + R_CLR             # 암나사 안지름(반지름) 9.4
RN_MAX = R_O + R_CLR             # 암나사 골 반지름 10.9
LEAD = math.atan(P / (2 * math.pi * R_M))                # 리드각 4.67°
SEC_N = 180                      # 단면 점 수(2° 마다)
DPD = 6.0                        # 비틀어 밀 때 몇 도마다 단면을 넣나

# ═════════════════ 자리 ═════════════════
YS = 2.05 * K.UNIT               # 나사 축 높이 102.5(모델과 같음)
ZS = 39.0                        # 나사 축 = 뒤판 앞면에서(모델 22.5 → 손가락 자리 13 mm, 손잡이 꼬치 끝은 뒤판에서 60 mm 안)
PX0, PX1 = -1.61 * K.UNIT + MS, -1.05 * K.UNIT + MS      # 기둥 왼쪽·오른쪽 면 −70.5, −42.5
PL_T = 4.0                       # 기둥 판 두께(두 장)
POST_TOP = 2.53 * K.UNIT         # 기둥 꼭대기 126.5(모델과 같음)
FLOOR_Y0, FLOOR_Y1 = 25.0, 28.0  # 바닥판(모델 밑면 25, 두께 3 — 사다리꼴로 창을 냄)
RAIL_TOP = 70.0                  # 레일 꼭대기(모델 73.5). 위는 45° 지붕
RAIL_H = 0.11 * K.UNIT           # 레일 반두께 5.5(모델과 같음)
RAIL_SH = RAIL_TOP - RAIL_H      # 레일 옆면 위끝(지붕이 시작) 64.5
RAIL_Y0 = 59.0                   # 레일 옆면 아래끝(그 아래는 받침 벽으로 45° 좁아짐)
BACK_T = 3.0                     # 기둥 뒷벽
POST_Z1 = ZS + 11.0              # 기둥 앞끝 50
FRONT_Z0, FRONT_Z1 = POST_Z1 - 3.0, POST_Z1   # 기둥 앞벽 47~50
BEAR_CLR = 0.15                  # 굴대 ↔ 기둥 구멍 틈(한쪽)
HOLES = ("E10", "K2", "Q2")      # 틀을 뒤판에 거는 꼬치(기둥 돋을 1, 바닥판 돋을 2)
SK_FR = 20                       # 틀 꼬치: 뒤판 6 + 틀 속 14
FR_DEPTH = SK_FR - K.BOARD_T + 0.5
COL_Z1 = 18.0                    # 꼬치를 받는 돋을(앞으로 18)
COL_Y0, COL_Y1 = 103.0, 118.0    # 기둥 돋을의 아래·위 끝(아래는 45° 버팀)
BOSS_X1 = -54.0                  # 기둥 돋을 오른쪽 끝
BOSS_HW, BOSS_Y1 = 5.5, 36.5     # 바닥판 돋을 반폭·위끝(K2·Q2 구멍 높이 30)
WEB_T = 3.0                      # 레일을 받치는 벽 두께
WEB_Y1 = RAIL_Y0 - (RAIL_H - WEB_T / 2)   # 그 벽이 레일 폭으로 벌어지기 시작하는 높이 55
WIN = 4.0                        # 창 둘레 살(기둥 판·받침 벽)
WIN_S = 3.0                      # 창 둘레 살(기둥 앞벽·뒷벽·바닥)

# 나사(로컬 x = 조립 x)
AXG = 0.2                        # 턱 ↔ 기둥 판(한쪽 축 방향 틈) → 나사가 축 방향으로 노는 양 0.4
XT0 = PX1 + AXG                  # 나사산 시작(턱) −42.3
J_R = 7.2                       # 굴대 반지름(네모 끝 반대각 7.07 보다 굵게 — 기둥 구멍을 지나가요)
BORE_R = J_R + BEAR_CLR
XJ0 = PX0 - AXG                  # 굴대 왼끝 = 손잡이 허브 오른쪽 면 −70.7
SQ = 10.0                        # 네모 끝 한 변
XQ0 = XJ0 - 12.3                 # 네모 끝 왼끝 −83.0
XPIN = (XJ0 + XQ0) / 2           # 가로 핀 자리 −76.85

# 손잡이(로컬: 원점 = 나사 축, θ = 0 에서 손잡이 꼬치가 위)
HUB_R = 10.0
SQ_CLR = 0.15
HX1 = XJ0                        # 허브 오른쪽 면(기둥 왼쪽 판에 닿는 턱)
HX0 = XQ0 - 0.5                  # 허브 왼쪽 면 −83.5
ARM_T = 5.0
AX0 = HX0 - ARM_T                # 손잡이 팔 바깥 면 −88.5
KNOB_R = 18.0                    # 손잡이 꼬치 구멍이 축에서
PAD_R = 6.0
PAD_L = 10.0                     # 손잡이 꼬치 받침 두께(구멍 8 + 바닥 2)
KNOB_DEPTH = 8.0
KNOB_LEN = 25
SK_PIN = 20                      # 가로 핀 꼬치 = 허브 지름
FINGER_R, FINGER_L = 8.0, 15.0   # 손가락(지름 16 mm 원기둥)이 손잡이 꼬치 끝 15 mm 를 감싸 쥠

# 슬라이드(로컬: 원점 = 나사 축 위의 슬라이드 가운데)
STEM_H = 20.0                    # 몸통(너트) 반폭 → 너트 길이 40(모델 15.5: 나사산 5바퀴 넘게 물리고, 슬라이드가 비틀려 끼지 않게)
FOOT_H = 0.5 * K.UNIT            # 발 반폭 25(모델과 같음)
SL_T = 0.27 * K.UNIT             # 슬라이드 반두께 13.5(모델과 같음)
FOOT_Y0 = 61.0 - YS              # 발 아랫면 −41.5
FOOT_Y1 = 81.0 - YS              # 발 윗면 −21.5(모델과 같음)
STEM_Y1 = 122.0 - YS             # 몸통 윗면 19.5(모델 17: 암나사 위 살 2 mm 이상)
G_CLR = 0.3                      # 발 홈 옆벽 ↔ 레일 옆면(한쪽)
G_HALF = RAIL_H + G_CLR          # 홈 반폭 5.8
G_TOP_CLR = 2.5                  # 홈 지붕 ↔ 레일 지붕(위아래, 슬라이드는 나사에 매달려 레일 위에 얹히지 않아요 — 나사가 굴대 틈만큼 처져도)
X_MIN = PX1 + FOOT_H             # 슬라이드 가운데가 갈 수 있는 왼끝 −17.5(발이 기둥에 닿음)
X_MAX = X_MIN + TURNS * P        # 오른끝 42.5(발이 멈춤 턱에 닿음) — 행정 60 = 8바퀴(모델과 같음)
XC = 3 * P                       # 행정 가운데쯤 나사 각 0 에서 맞물리는 자리 22.5

# 멈춤 턱·틀 오른쪽 끝·나사 오른쪽 끝
STOP_T = 8.0                     # 멈춤 턱 두께(멈춘 뒤 억지로 돌린 힘을 받아요)
STOP_X0 = X_MAX + FOOT_H         # 67.5
FR_X1 = STOP_X0 + STOP_T         # 틀 오른쪽 끝 75.5(판화의 파단선 쪽을 반듯하게)
STOP_Y1 = 84.0                   # 멈춤 턱 위끝(발 윗면 81 보다 3 위)
STOP_YT = RAIL_Y0 - (SL_T - WEB_T / 2)    # 멈춤 턱이 받침 벽에서 45° 로 벌어지기 시작하는 높이 47
XT1 = X_MAX + STEM_H + P         # 나사 오른쪽 끝 70(슬라이드가 오른끝에 있어도 한 피치 남음)

RING_T = 2.0

# 무게·마찰
RHO_PLA = 1.24e-3                # g/mm³
G_ACC = 9.81e-3                  # N/g
MU_OK = 0.5                      # 기준 마찰 계수(출력 PLA 끼리 넉넉히 뻑뻑하게)
MU_LOCK_MIN = 1.4 * MU_OK        # 잠기기 시작하는 마찰 계수가 이보다 커야 해요
PUSH_N = 10.0                    # 손 힘(N)
SIGMA_MAX = 10.0                 # 세워 뽑은 막대의 층 사이 응력 한도(N/mm², 견딤 약 20 의 절반)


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


def cyl_x(y, z, x0, x1, r, seg=64):
    m = mf.Manifold.cylinder(x1 - x0, r, r, seg)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def x_prism(shape_yz, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def z_prism(shape_xy, z0, z1):
    return K.prism(shape_xy, z0, z1)


def y_prism(shape_xz, y0, y1):
    """(x, z) 평면 모양을 y 방향으로 민 입체(틀을 세워 뽑는 방향)"""
    return tf(K.prism(shape_xz, y0, y1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


def teardrop(cx, cy, r, deg=0.0, n=48):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림) — 옆으로 뚫는 구멍을 받침 없이 뽑게"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, n), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def cs(poly):
    return K.CM.cross_section(poly)


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def ax(m):
    """로컬(원점 = 나사 축) → 조립 좌표"""
    return m.translate((0.0, YS, ZS))


# ═════════════════ 나사산 모양 ═════════════════
def thread_r(u, grow=0.0, rmin=R_R, rmax=R_O):
    """축 단면에서 산 가운데로부터 축 방향 u 인 곳의 반지름(사다리꼴, 옆면 45°). grow = 옆면을 수직으로 키운 양"""
    u = (u + P / 2) % P - P / 2
    t = math.tan(ALPHA * DEG)
    r = R_M + (P / 4 - abs(u)) * t + grow / math.cos(ALPHA * DEG)
    return min(rmax, max(rmin, r))


def nut_r(u):
    """암나사 칼(나사를 틈만큼 굵게): 옆면 N_CLR, 이끝·이뿌리 R_CLR"""
    return thread_r(u, N_CLR, RN_MIN, RN_MAX)


def thread_section(x0, rfun, n=SEC_N):
    """x = x0 에서 자른 모양(로컬 y, z). 오른나사: 산 가운데 x = P·ψ/2π (ψ 는 +y 에서 +z 쪽으로)"""
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = rfun(x0 - P * psi / (2 * math.pi))
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


def helix_body(x0, x1, rfun=thread_r, n=SEC_N):
    """x0 ~ x1 의 나선 입체(로컬). 단면을 +x 로 밀며 피치마다 +360° 비틀어요(오른나사)"""
    nd = int(math.ceil(360.0 * (x1 - x0) / P / DPD - 1e-9))   # 단면마다 꼭 DPD 도씩 비틀리게 길이를 조금(0.08 mm 안) 늘려요 —
    tw = nd * DPD                                               # 꼭짓점이 늘 짝수 도에 놓여 암나사 지붕(45°)과 스치지 않아요
    h = tw * P / 360.0
    m = mf.Manifold.extrude(cs(thread_section(x0, rfun, n)), h, nd, tw)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


# ═════════════════ 나사 ═════════════════
def stub_hole():
    """네모 끝의 가로 핀 구멍(z 방향, 뽑을 때 위 = −x 쪽이 뾰족)"""
    return z_prism(affinity.translate(teardrop(0.0, 0.0, K.FIT_D / 2, 90.0), XPIN, 0.0), -SQ, SQ)


@lru_cache(None)
def screw_local():
    """나사(로컬, 축 = x): 나사산 + 굴대 + 네모 끝(한 몸)"""
    m = helix_body(XT0, XT1)
    m = m + cyl_x(0, 0, XJ0, XT0 + 0.5, J_R, 96)
    sq = bx(XQ0, XJ0 + 0.5, -SQ / 2, SQ / 2, -SQ / 2, SQ / 2)
    return m + (sq - stub_hole())


def screw_window(x0, x1, theta=0.0):
    """나사산만 x0 ~ x1(겹침 검사용, 조립 좌표). 같은 식으로 만든 입체라 위상이 STL 과 같아요"""
    a, b = max(XT0, x0), min(XT1, x1)
    return ax(helix_body(a, b).rotate((theta, 0, 0)))


def screw_print():
    """뽑는 자세: 오른쪽 끝(나사산 끝)이 바닥, 네모 끝이 위(턱의 넓은 면이 위를 봐요)"""
    m = tf(screw_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, XT1]])
    return m.translate((0, 0, -m.bounding_box()[2]))


def screw_asm(theta=0.0, dx=0.0, dy=0.0):
    return ax(screw_local().rotate((theta, 0, 0))).translate((dx, dy, 0.0))


# ═════════════════ 손잡이 ═════════════════
def crank_local():
    """손잡이(로컬). 허브(네모 구멍 + 가로 핀 구멍) + 팔 + 꼬치 받침. θ = 0 에서 손잡이 꼬치가 위(+y)"""
    hub = cyl_x(0, 0, HX0, HX1, HUB_R, 96)
    sock = bx(XQ0 - 0.3, HX1 + 1, -SQ / 2 - SQ_CLR, SQ / 2 + SQ_CLR, -SQ / 2 - SQ_CLR, SQ / 2 + SQ_CLR)
    pin = z_prism(affinity.translate(teardrop(0.0, 0.0, K.FIT_D / 2, -90.0), XPIN, 0.0), -HUB_R - 1, HUB_R + 1)
    arm = x_prism(unary_union([LineString([(0, 0), (KNOB_R, 0)]).buffer(6.0, 48), circ(HUB_R + 0.6, 96)]), AX0, HX0 + 0.5)
    pad = x_prism(circ(PAD_R, 64, KNOB_R, 0), AX0, AX0 + PAD_L)
    hole = x_prism(K.fit_hole(KNOB_R, 0), AX0 - 1, AX0 + KNOB_DEPTH)
    return hub + arm + pad - sock - pin - hole


def crank_print():
    """뽑는 자세: 팔 바깥 면이 바닥, 허브가 위로 섬"""
    return tf(crank_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -AX0]])


def crank_asm(theta=0.0, dx=0.0):
    return ax(crank_local().rotate((theta, 0, 0))).translate((dx, 0, 0))


def knob_local():
    return cyl_x(KNOB_R, 0, AX0 + KNOB_DEPTH - KNOB_LEN, AX0 + KNOB_DEPTH, K.SKEWER_D / 2, 32)


def knob_asm(theta=0.0, dx=0.0):
    return ax(knob_local().rotate((theta, 0, 0))).translate((dx, 0, 0))


def pin_local():
    return cyl_z(XPIN, 0.0, -SK_PIN / 2, SK_PIN / 2, K.SKEWER_D / 2, 32)


def pin_asm(theta=0.0, dx=0.0):
    return ax(pin_local().rotate((theta, 0, 0))).translate((dx, 0, 0))


def finger_local():
    """손가락(지름 16 mm 원기둥)이 손잡이 꼬치 끝 15 mm 를 감쌈"""
    x_tip = AX0 + KNOB_DEPTH - KNOB_LEN
    return cyl_x(KNOB_R, 0, x_tip, x_tip + FINGER_L, FINGER_R, 48)


def finger_asm(theta=0.0):
    return ax(finger_local().rotate((theta, 0, 0)))


# ═════════════════ 슬라이드 ═════════════════
def slide_front2d():
    """앞에서 본 T 모양(로컬 x, y)"""
    return unary_union([box(-STEM_H, FOOT_Y1 - 0.01, STEM_H, STEM_Y1), box(-FOOT_H, FOOT_Y0, FOOT_H, FOOT_Y1)])


def groove2d():
    """발 홈(로컬 y, z): 옆벽은 곧게, 지붕은 45° 박공(뽑을 때 다리 없이 올라가요). 레일 지붕과 나란하게 위아래 G_TOP_CLR 띄움"""
    peak = RAIL_TOP + G_TOP_CLR - YS
    yw = peak - G_HALF
    return Polygon([(FOOT_Y0 - 1, -G_HALF), (yw, -G_HALF), (peak, 0.0), (yw, G_HALF), (FOOT_Y0 - 1, G_HALF)])


def nut_roof2d():
    """암나사 위쪽 45° 지붕(로컬 y, z) — 뽑을 때 구멍 천장이 허공에 뜨지 않게. 이 안쪽은 암나사가 없어요(아래 3/4 만 물림)"""
    r = RN_MAX + 0.3                  # 암나사 골보다 0.3 크게(면이 겹쳐 STL 에 틈이 생기지 않게)
    k = r * math.sqrt(0.5)
    return Polygon([(-1.0, 0.0), (k, -k), (r * math.sqrt(2), 0.0), (k, k)])   # 아래 꼭짓점을 축에서 1 mm 비켜요(축을 지나는 모서리는 STL 에 틈을 냄)


@lru_cache(None)
def slide_local():
    body = K.prism(slide_front2d(), -SL_T, SL_T)
    m = body - x_prism(groove2d(), -FOOT_H - 1, FOOT_H + 1)
    cut = helix_body(-STEM_H - 0.8, STEM_H + 0.8, nut_r) + x_prism(nut_roof2d(), -STEM_H - 1.2, STEM_H + 1.2)   # 끝을 몸통 밖으로(0.6 은 STL 에 틈)
    return m - cut


def slide_print():
    """뽑는 자세: 발 아랫면이 바닥(홈은 바닥 쪽으로 열림), 암나사 지붕이 위"""
    return tf(slide_local(), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, -FOOT_Y0]])


def slide_asm(X, dy=0.0, rot=0.0, dz=0.0):
    """슬라이드 가운데 X. rot = 나사 축 둘레로 돈 각(도), dy·dz = 나사에 매달려 내려앉은 양 등"""
    return ax(slide_local().rotate((rot, 0, 0))).translate((X, dy, dz))


def x_of(theta, k=0):
    """나사 각 θ(도)에서 슬라이드 가운데(설계값): 오른나사라 θ 가 늘면 왼쪽으로"""
    return -P * theta / 360.0 + k * P


# ═════════════════ 틀 ═════════════════
def bxz(x0, x1, z0, z1):
    return box(x0, z0, x1, z1)


def win_xy(x0, x1, y0, ya):
    """(x, y) 평면 창: 아래는 반듯, 위는 45° 지붕(꼭대기 ya) — 세워 뽑을 때 창 천장이 허공에 뜨지 않게"""
    c, h = (x0 + x1) / 2, (x1 - x0) / 2
    assert ya - h > y0 + 0.5, (x0, x1, y0, ya)
    return Polygon([(x0, y0), (x1, y0), (x1, ya - h), (c, ya), (x0, ya - h)])


def win_yz(z0, z1, y0, ya):
    """(y, z) 평면 창(x 로 미는 판에 뚫음): 위는 45° 지붕"""
    g = win_xy(z0, z1, y0, ya)
    return Polygon([(y, z) for z, y in g.exterior.coords])


def bed_holes_x():
    return [K.hole(h)[0] for h in HOLES[1:]]


def web_windows():
    """받침 벽(앞에서 본 x, y)의 창: 기둥과 멈춤 턱 사이를 살 WIN 으로 나눔"""
    a, b = PX1 + WIN, STOP_X0 - WIN
    n = 5
    w = (b - a - (n - 1) * WIN) / n
    return [win_xy(a + i * (w + WIN), a + i * (w + WIN) + w, FLOOR_Y1 + WIN_S, WEB_Y1 - WIN_S) for i in range(n)]


def post_windows():
    """기둥의 창들: dict(left=[(y,z)], right=[(y,z)], back=[(x,y)], front=[(x,y)], floor=[(x,z)])"""
    ring = YS - BORE_R - 3.5                                   # 나사 구멍 둘레 살 3.5 아래까지
    xa, xb = PX0 + PL_T + WIN_S, PX1 - PL_T - WIN_S
    return dict(
        left=[win_yz(WIN, POST_Z1 - WIN, FLOOR_Y1 + WIN_S, ring)],
        # 오른쪽 판: 슬라이드 발이 닿는 곳(앞쪽, 높이 61~81)과 받침 벽·레일이 붙는 곳은 막아 둠
        right=[win_yz(WIN, ZS - RAIL_H - WIN_S, FLOOR_Y1 + WIN_S, RAIL_Y0 - 2.0),
               win_yz(WIN, ZS - SL_T - WIN_S, RAIL_Y0 + 2.0, POST_TOP - WIN)],
        back=[win_xy(xa, xb, FLOOR_Y1 + WIN_S, 88.0)],          # 기둥 돋을(E10) 아래
        front=[win_xy(xa, xb, FLOOR_Y1 + WIN_S, POST_TOP - WIN_S - 3.0)],
        floor=[box(xa, BACK_T + WIN_S, xb, FRONT_Z0 - WIN_S)])


def frame_parts():
    """틀 조각들(조립 좌표, 이름 → 입체)"""
    W = post_windows()
    out = {}
    plate = box(FLOOR_Y1 - 0.01, 0.0, POST_TOP, POST_Z1)                    # (y, z)
    out["post_left"] = x_prism(plate.difference(unary_union(W["left"])), PX0, PX0 + PL_T)
    out["post_right"] = x_prism(plate.difference(unary_union(W["right"])), PX1 - PL_T, PX1)
    wall = box(PX0 + PL_T - 0.01, FLOOR_Y1 - 0.01, PX1 - PL_T + 0.01, POST_TOP)   # (x, y)
    out["post_back"] = z_prism(wall.difference(unary_union(W["back"])), 0.0, BACK_T)
    out["post_front"] = z_prism(wall.difference(unary_union(W["front"])), FRONT_Z0, FRONT_Z1)
    out["post_floor"] = y_prism(box(PX0, 0.0, PX1, POST_Z1).difference(unary_union(W["floor"])), FLOOR_Y0, FLOOR_Y1)
    out["post_boss"] = z_prism(boss2d(), 0.0, COL_Z1)
    lad = [bxz(PX1 - 0.01, FR_X1, 0.0, WIN), bxz(PX1 - 0.01, FR_X1, ZS - RAIL_H, ZS + RAIL_H), bxz(FR_X1 - WIN, FR_X1, 0.0, ZS)]
    for xc in bed_holes_x():
        lad += [bxz(xc - BOSS_HW, xc + BOSS_HW, 0.0, COL_Z1), bxz(xc - WIN / 2, xc + WIN / 2, 0.0, ZS)]
    out["bed_floor"] = y_prism(unary_union(lad), FLOOR_Y0, FLOOR_Y1)
    out["bed_boss"] = z_prism(unary_union([box(xc - BOSS_HW, FLOOR_Y0, xc + BOSS_HW, BOSS_Y1) for xc in bed_holes_x()]), 0.0, COL_Z1)
    web = box(PX1 - 0.01, FLOOR_Y1 - 0.01, FR_X1, WEB_Y1 + 0.01).difference(unary_union(web_windows()))
    out["web"] = z_prism(web, ZS - WEB_T / 2, ZS + WEB_T / 2)
    out["flare"] = web_flare()
    out["rail"] = x_prism(Polygon([(RAIL_Y0, ZS - RAIL_H), (RAIL_SH, ZS - RAIL_H), (RAIL_TOP, ZS), (RAIL_SH, ZS + RAIL_H), (RAIL_Y0, ZS + RAIL_H)]),
                          PX1 - 0.01, FR_X1)
    out["stop"] = x_prism(Polygon([(STOP_YT - 0.01, ZS - WEB_T / 2), (RAIL_Y0, ZS - SL_T), (STOP_Y1, ZS - SL_T), (STOP_Y1, ZS + SL_T),
                                   (RAIL_Y0, ZS + SL_T), (STOP_YT - 0.01, ZS + WEB_T / 2)]), STOP_X0, FR_X1)
    return out


def boss2d():
    """E10 꼬치를 받는 돋을(앞에서 본 모양): 기둥 왼쪽 판에 붙고 아래는 45° 버팀(세워 뽑을 때 허공에 뜨지 않게)"""
    x0, x1 = PX0 + PL_T - 0.01, BOSS_X1
    return Polygon([(x0, COL_Y0 - (x1 - x0)), (x1, COL_Y0), (x1, COL_Y1), (x0, COL_Y1)])


def web_flare():
    """레일 받침 벽(두께 3)이 위에서 레일 폭으로 45° 벌어지는 곳(x 로 민 입체)"""
    g = Polygon([(WEB_Y1 - 0.01, ZS - WEB_T / 2), (RAIL_Y0 + 0.01, ZS - RAIL_H), (RAIL_Y0 + 0.01, ZS + RAIL_H), (WEB_Y1 - 0.01, ZS + WEB_T / 2)])
    return x_prism(g, PX1 - 0.01, FR_X1)


@lru_cache(None)
def frame_asm():
    m = None
    for p in frame_parts().values():
        m = p if m is None else m + p
    hole = x_prism(affinity.translate(teardrop(0.0, 0.0, BORE_R, 0.0, 96), YS, ZS), PX0 - 1, PX1 + 1)   # (y, z) 평면: +y 쪽이 뾰족
    m = m - hole
    for h in HOLES:
        x, y = K.hole(h)
        m = m - z_prism(teardrop(x, y, K.FIT_D / 2), -1.0, FR_DEPTH)
    return m


def frame_print():
    """뽑는 자세: 바닥판 밑면이 바닥, 기둥·레일이 위로 섬(조립한 모습 그대로 세움)"""
    return tf(frame_asm(), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, -FLOOR_Y0]])


# ═════════════════ 꼬치·무대 ═════════════════
def skewer_z(x, y, length, z_end=None):
    z1 = (length - K.BOARD_T) if z_end is None else z_end
    return cyl_z(x, y, z1 - length, z1, K.SKEWER_D / 2, 32)


def skewer_fr(h):
    return skewer_z(*K.hole(h), SK_FR)


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for h in HOLES:
        x, y = K.hole(h)
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    out = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), frame=frame_asm())
    for h in HOLES:
        out["sk" + h] = skewer_fr(h)
    return out


@lru_cache(None)
def screw_hull_local():
    """나사를 감싸는 원기둥(나사산 바깥 반지름) + 굴대 + 네모 끝 — 나사산이 닿지 않는 부품과의 겹침은 이것으로 넉넉하게 재요"""
    return cyl_x(0, 0, XT0, XT1, R_O + 0.01, 96) + cyl_x(0, 0, XJ0, XT0 + 0.5, J_R, 96) + (bx(XQ0, XJ0 + 0.5, -SQ / 2, SQ / 2, -SQ / 2, SQ / 2) - stub_hole())


def screw_hull(theta=0.0, dx=0.0, dy=0.0):
    return ax(screw_hull_local().rotate((theta, 0, 0))).translate((dx, dy, 0.0))


def movers(theta, X=None, sdy=0.0):
    """나사 각 θ 의 움직이는 부품(나사는 감싸는 원기둥). X = 슬라이드 가운데(없으면 θ 에 맞는 자리)"""
    X = x_of(theta, 4) if X is None else X
    return dict(screw=screw_hull(theta), crank=crank_asm(theta), pin=pin_asm(theta), knob=knob_asm(theta), slide=slide_asm(X, sdy))


KO = dict(screw="나사", crank="손잡이", pin="가로 핀 꼬치", knob="손잡이 꼬치", slide="슬라이드", board="뒤판", base="바닥판", frame="틀",
          **{"sk" + h: f"{h} 꼬치" for h in HOLES})


# ═════════════════ 목록 ═════════════════
SCREW_H = XT1 - XQ0              # 세워 뽑은 나사 높이
PLAY_NUT = 2 * N_CLR / math.cos(ALPHA * DEG)          # 슬라이드가 나사 위에서 축 방향으로 노는 양(옆면 틈 양쪽)
BACKLASH = (PLAY_NUT + 2 * AXG) / P * 360 + 2 * math.degrees(SQ_CLR / (SQ / 2))   # 돌리는 방향을 바꿀 때 헛도는 각(도)
PARTS = [
    dict(file="103-frame.stl", label="ㄴ자 틀(기둥 + 바닥판 + 레일 받침 벽 + 안내 레일 + 멈춤 턱, 한 몸)", count=1, make=frame_print,
         pose="바닥판 밑면을 바닥에 놓고 기둥과 레일이 위로 서게(조립한 모습 그대로) 뽑아요. 옆으로 뚫린 구멍과 판의 창은 위가 뾰족해서 서포트(허공을 받치는 가는 기둥)가 필요 없어요"),
    dict(file="103-screw.stl", label="이송 나사(나사산 + 굴대 + 네모 끝, 한 몸)", count=1, make=screw_print,
         pose=f"나사산 쪽 끝을 바닥에 놓고 똑바로 세워 뽑아요. 나사산의 아래를 보는 옆면이 45° 비탈이라 서포트 없이 뽑혀요. 높이 {SCREW_H:.0f} mm 로 가늘고 기니 브림(바닥에 넓게 까는 얇은 테두리)을 켜요"),
    dict(file="103-slide.stl", label="슬라이드(너트를 겸함, 발에 레일 홈)", count=1, make=slide_print,
         pose="발 아랫면을 바닥에 놓고 뽑아요. 레일 홈과 암나사 위쪽은 45° 지붕이라 서포트가 필요 없어요"),
    dict(file="103-crank.stl", label="손잡이(네모 구멍 + 가로 핀 구멍)", count=1, make=crank_print,
         pose="팔의 바깥 면을 바닥에 놓고 허브(가운데 굵은 부분)가 위로 서게 뽑아요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_FR, count=3, use=f"틀 고정(뒤판의 {HOLES[0]}·{HOLES[1]}·{HOLES[2]} 구멍에서 틀 속 막힌 구멍 끝까지)", at=list(HOLES)),
    dict(len=SK_PIN, count=1, use="가로 핀(손잡이 허브와 나사의 네모 끝을 함께 꿰어 잠금)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

GUIDE = dict(
    principle="나사는 둥근 막대에 비탈진 산(나사산)을 빙 둘러 감은 것이에요. 슬라이드 몸통 속에는 그 나사산이 꼭 들어가는 홈(암나사)이 나 있어서 슬라이드가 너트 노릇을 해요. "
              "슬라이드의 발은 아래의 레일을 걸터타고 있어서 나사를 따라 돌 수가 없어요. 그래서 나사를 한 바퀴 돌리면 슬라이드는 돌지 못하고 나사산 한 칸, "
              f"곧 피치(나사가 한 바퀴에 나아가는 거리) {P:g} mm 만큼 옆으로 밀려 가요. {TURNS}바퀴 돌리면 {TURNS * P:g} mm 가요. 도는 움직임이 곧은 움직임으로 바뀌어요. "
              "선반(쇠를 깎는 기계)이 칼을 옮기는 방법과 같아요.",
    steps=[
        f"꼬치를 잘라요. {SK_FR} mm 4개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"틀의 뒷면을 뒤판 앞면에 대고 틀 뒤의 꼬치 구멍 세 개를 조립 그림의 {HOLES[0]}·{HOLES[1]}·{HOLES[2]} 구멍에 맞춰요. {SK_FR} mm 꼬치 세 개를 뒤판 뒤에서 밀어 틀 속 끝까지 넣어요.",
        "슬라이드를 위에서 내려 발의 홈이 레일을 걸터타게 얹어요. 그리고 왼쪽으로 밀어 발이 기둥에 닿게 해요.",
        "나사의 네모 끝을 왼쪽으로 들고, 오른쪽에서 슬라이드의 구멍에 넣어 기둥의 두 판 구멍까지 밀어요. 나사산이 슬라이드에 닿으면 나사 오른쪽 끝을 보며 시계 방향으로 돌려, "
        "나사산이 시작하는 턱이 기둥 오른쪽 판에 닿을 때까지 넣어요.",
        f"손잡이의 네모 구멍을 기둥 왼쪽으로 나온 네모 끝에 끼우고 기둥 쪽으로 끝까지 밀어요. 허브(손잡이 가운데 굵은 부분)의 가로 구멍과 네모 끝의 구멍이 한 줄이 되게 맞추고 {SK_PIN} mm 꼬치를 끝까지 밀어 넣어요. "
        "구멍이 조금 어긋나 꼬치가 안 들어가면 나사 오른쪽 끝을 왼쪽으로 살짝 밀면서 넣어요. 이 꼬치가 손잡이가 빠지지 않게 잠가요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아 손잡이로 써요.",
        f"손잡이 꼬치가 맨 위에서 뒤판 쪽으로 넘어가게 돌리면 슬라이드가 오른쪽으로, 앞쪽으로 넘어오게 돌리면 왼쪽으로 가요. 슬라이드 옆에 자를 대고 한 바퀴에 얼마나 가는지 재 봐요. "
        f"돌리는 방향을 바꾸면 처음 {5 * math.ceil(BACKLASH / 5):.0f}° 쯤은 슬라이드가 가만히 있어요. 나사와 슬라이드, 나사와 기둥, 네모 끝과 손잡이 사이에 잘 돌게 남긴 틈 때문이에요.",
    ],
    ask=[
        f"손잡이를 한 바퀴 돌리면 슬라이드는 얼마나 갈까요? {TURNS}바퀴면요? 피치가 더 작은 나사라면 어떻게 될까요?",
        "슬라이드의 발이 레일을 걸터타지 않으면 나사를 돌릴 때 슬라이드는 어떻게 움직일까요? 슬라이드를 손으로 밀면 나사가 돌까요?",
    ],
    simplify=[
        f"모델의 네모 나사산 대신 옆면이 45° 비탈인 사다리꼴 나사산으로 했어요. 나사를 세워 뽑을 때 아래를 보는 옆면이 45° 보다 눕지 않아야 서포트(허공을 받치는 가는 기둥) 없이 뽑혀요. "
        f"피치 {P:g} mm 와 바깥 지름 {2 * R_O:g} mm 는 모델과 같아요(산 높이 {R_O - R_R:g} mm, 이끝 폭 {CREST:g} mm).",
        f"슬라이드 몸통(너트)을 모델보다 길게 했어요({2 * STEM_H:g} mm, 모델 15.5 mm). 나사산이 다섯 바퀴 넘게 물려서 슬라이드가 비틀려 끼지 않아요.",
        f"나사 축을 뒤판에서 {ZS:g} mm 앞(모델 22.5 mm)에 두었어요. 손잡이를 돌릴 때 손가락이 뒤판에 닿지 않게 하려고요. 그래서 틀도 앞뒤로 두꺼워졌어요.",
        f"모든 부품을 모델보다 {MS:g} mm 오른쪽에 두었어요. 손잡이 꼬치가 뒤판 왼쪽 끝 안쪽에 들어오고 틀을 거는 꼬치가 구멍에 맞게 하려고요. 판화의 파단선(오른쪽이 더 이어진다는 표시) 쪽은 "
        f"멈춤 턱에서 반듯하게 끝냈어요. 슬라이드가 가는 거리는 모델처럼 {TURNS}바퀴, {TURNS * P:g} mm 예요.",
        "모델의 기둥은 통짜 덩어리지만 여기서는 두 장의 판이에요. 나사의 굴대(기둥 속 둥근 막대)가 두 판에 받쳐 흔들리지 않아요. "
        "모델의 베드(레일 밑 덩어리)는 레일을 받치는 얇은 벽이고, 기둥 판·벽·바닥판에는 무게를 줄이려고 위가 뾰족한 창을 뚫었어요.",
        "모델의 나사 바깥 턱 대신 손잡이 허브가 기둥 왼쪽 판에 닿아 턱 노릇을 해요. 안쪽 턱은 나사산이 시작하는 곳의 굵은 부분이에요. 슬라이드에 나사를 끼울 수 있게 안쪽 턱을 나사산보다 굵지 않게 했어요.",
        "슬라이드는 나사를 끼운 뒤에는 레일에 무게를 싣지 않고 나사에 매달려요(발은 레일을 걸터타기만 해서 돌지 못하게 막아요). 레일 꼭대기와 발 홈의 지붕은 뽑기 쉽게 45° 박공(가운데가 뾰족한 지붕)이고 서로 띄워 두었어요. "
        "슬라이드 암나사의 맨 위쪽 4분의 1 은 뽑기 쉽게 지붕 모양이라 나사산이 없어요.",
        f"오른쪽 끝에 슬라이드가 나사에서 빠지지 않게 멈춤 턱을 달았어요. 모델은 {TURNS}바퀴 가면 저절로 방향이 바뀌어 되돌아오지만 여기서는 손으로 방향을 바꿔 멈춤 턱과 기둥 사이를 오가요.",
    ],
    note=f"틀·슬라이드·손잡이는 넓은 면을 바닥에 놓고, 나사는 세워서 모두 서포트 없이 뽑아요. 나사산은 층 높이 0.16~0.2 mm, 벽 3겹(바깥 테두리 3줄) 이상으로 뽑으면 깨끗해요. "
         f"나사는 높이가 {SCREW_H:.0f} mm 로 가늘어서 테두리 띠(브림)를 켜고, 다 뽑은 뒤 나사산을 칫솔로 털어요. 슬라이드가 뻑뻑하면 나사산에 연필심 가루를 조금 묻혀요. "
         "슬라이드가 멈춤 턱이나 기둥에 닿으면 더 세게 돌리지 말고 반대로 돌려요. 손잡이는 옆으로 돌리고 앞으로 잡아당기지 않아요(틀이 뒤판에서 빠질 수 있어요).",
)


# ═════════════════ 검사 도우미 ═════════════════
@lru_cache(None)
def _win(theta, xc):
    """θ 에서 슬라이드 가운데 xc 둘레의 나사산(조립 좌표)"""
    return screw_window(xc - STEM_H - 4.0, xc + STEM_H + 4.0, theta)


def nut_overlap(theta, X, dy=0.0, dz=0.0):
    return vol(_win(theta, round(X, 3)) ^ slide_asm(X, dy, 0.0, dz))


def nut_free(theta, X, sgn, lim=1.5, it=10):
    """나사를 θ 에 두고 슬라이드만 x 로 sgn 쪽으로 밀어 암나사가 닿기까지의 거리. lim 까지 안 닿으면 None"""
    if nut_overlap(theta, X + sgn * lim) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if vol(_win(theta, round(X, 3)) ^ slide_asm(X + sgn * mid)) < 1e-4:
            lo = mid
        else:
            hi = mid
    return lo


def bisect_free(f, lim, it=10):
    """f(t) = 겹침 부피. 0 에서 안 겹치고 lim 에서 겹칠 때 닿기 직전 t"""
    if f(lim) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if f(mid) < 1e-4:
            lo = mid
        else:
            hi = mid
    return lo


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(45° 비탈 허용)보다 밖으로 나간 넓이: (가장 큰 층의 넓이, 높이)"""
    top = m.bounding_box()[5]
    prev = K.D.man_slice(m, dz / 2)
    worst, at = 0.0, 0.0
    z = dz / 2 + dz
    while z < top - 0.05:
        cur = K.D.man_slice(m, z)
        a = cur.difference(prev.buffer(dz * allow + 0.03, 16)).area
        if a > worst:
            worst, at = a, z
        prev = cur
        z += dz
    return worst, at


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며)"""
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


def screw_section(x):
    """나사를 x 에서 자른 단면(로컬 y, z)"""
    return K.D.man_slice(tf(screw_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x]]), 0.0)


def axial_profile(m, side=1, x0=0.0, x1=20.0):
    """입체를 축이 지나는 면(z = 0)으로 잘라 y 쪽(side = +1 위, −1 아래) 단면(로컬 x, y)"""
    sec = K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]]), 0.0)
    win = box(x0, 0, x1, 14) if side > 0 else box(x0, -14, x1, 0)
    return sec.intersection(win)


def _runs(geom, y, x0, x1):
    """y 높이 가로줄이 geom 안에 든 구간들의 길이와 가운데"""
    seg = LineString([(x0, y), (x1, y)]).intersection(geom)
    out = []
    for g in getattr(seg, "geoms", [seg]):
        if g.is_empty or g.length <= 0.01 or g.geom_type != "LineString":
            continue
        a, b = sorted((g.coords[0][0], g.coords[-1][0]))
        if a > x0 + 0.02 and b < x1 - 0.02:                  # 창 끝에 걸린 조각은 빼요
            out.append((g.length, (a + b) / 2))
    return sorted(out, key=lambda t: t[1])


def thread_measure():
    """나사·암나사를 축이 지나는 면으로 잘라 잰 산 모양: 피치, 이끝·이뿌리 폭, 옆면 비탈, 옆면 틈, 반지름 틈"""
    sc = axial_profile(screw_local(), 1, 0.0, 4 * P)
    X = x_of(0.0, 2)                                     # 10: 슬라이드 가운데
    nut = axial_profile(slide_local().translate((X, 0, 0)), -1, X - 10, X + 10)     # 아래쪽(지붕이 없는 쪽)
    sc_lo = axial_profile(screw_local(), -1, X - 10, X + 10)
    crest = _runs(sc, R_O - 0.05, 0.0, 4 * P)
    root_gap = [(L, c) for L, c in _runs(box(0, 0, 4 * P, 14).difference(sc), R_R + 0.05, 0.0, 4 * P)]
    cs_ = [c for _, c in crest]
    pitch = [b - a for a, b in zip(cs_, cs_[1:])]
    w_hi = _runs(sc, R_M + 0.5, 0.0, 4 * P)
    w_lo = _runs(sc, R_M - 0.5, 0.0, 4 * P)
    inner = [L for L, _ in w_hi if 0.5 < L < P - 0.5]             # 산 하나의 폭(창 끝에 걸린 조각은 _runs 가 뺌)
    outer = [L for L, _ in w_lo if 0.5 < L < P - 0.5]
    slope = math.degrees(math.atan2(1.0, (sum(outer) / len(outer) - sum(inner) / len(inner)) / 2))
    gap = sc_lo.distance(nut) if not nut.is_empty else 0.0
    n_crest = _runs(nut, -(RN_MIN + 0.05), X - 10, X + 10)
    return dict(pitch=pitch, crest=[L for L, _ in crest if L < 4], land=[L for L, _ in root_gap if L < 4], slope=slope, gap=gap,
                nut_crest=[L for L, _ in n_crest if L < 4], nut=nut, sc_lo=sc_lo)


def k_drag(mu):
    """나사가 슬라이드를 F 로 밀 때 슬라이드를 함께 돌리려는 비틀림 = F × k (k = 피치 반지름 × tan(리드각 + 마찰각))"""
    an = math.atan(math.tan(ALPHA * DEG) * math.cos(LEAD))
    return R_M * math.tan(LEAD + math.atan(mu / math.cos(an)))


def lock_factor(mu, h, e, lf, ln):
    """미는 힘 F 가 스스로 만들어 내는 마찰 ÷ F. 1 을 넘으면 아무리 세게 돌려도 슬라이드가 안 밀려요(끼임).
    F 가 슬라이드를 돌리려는 비틀림 F·k 를 발 홈 옆벽이 레일에 대고 버티는 힘 N(나사 축에서 닿는 곳까지 h).
    N 은 너트에서 같은 크기로 나사를 옆으로 눌러(맞힘), 그 마찰(옆면 45° 라 μN ÷ sin)은 나선을 따라 미끄러져서
    둘레 방향 몫(× cos 리드각)이 피치 반지름에서 슬라이드를 더 돌리고, 축 방향 몫(× sin 리드각)이 미는 힘을 거슬러요:
    N·h = F·k + μN·R_M·cos ÷ sin → N = F·k ÷ (h − μ·R_M·cos ÷ sin).
    N 의 마찰 μN, 마찰이 슬라이드를 앞뒤로 비틀어 발 두 끝이 레일을 누르는 힘(μN·e ÷ 발 길이, 둘), 위아래로 비틀어 너트 두 끝이 나사를 누르는 힘
    (μN·h ÷ 너트 길이, 둘 — 마찰을 넉넉하게 모두 축 방향으로 셈), 너트에서 나사를 옆으로 누르는 힘의 마찰 축 방향 몫을 모두 더해요"""
    an = math.atan(math.tan(ALPHA * DEG) * math.cos(LEAD))
    arm = h - mu * R_M * math.cos(LEAD) / math.sin(an)
    if arm <= 0:
        return 9.0
    n = k_drag(mu) / arm
    return mu * n * (1 + 2 * mu * e / lf + 2 * mu * h / ln + math.sin(LEAD) / math.sin(an))


def lock_mu(h, e, lf, ln, hi=3.0):
    lo, up = 0.01, hi
    if lock_factor(up, h, e, lf, ln) < 1:
        return hi
    for _ in range(40):
        mid = (lo + up) / 2
        if lock_factor(mid, h, e, lf, ln) < 1:
            lo = mid
        else:
            up = mid
    return lo


@lru_cache(None)
def slide_mass():
    return vol(slide_local()) * RHO_PLA * 0.6


@lru_cache(None)
def guide_contact():
    """슬라이드를 나사 축 둘레로 돌려 레일에 닿는 각(양쪽)과, 닿은 곳(나사 축에서 높이 h, 앞뒤 e, 닿은 길이)"""
    F = statics()["frame"]
    X = 20.0
    res = {}
    for sg in (1, -1):
        d = bisect_free(lambda t: vol(slide_asm(X, rot=sg * t) ^ F), 4.0, 12)
        m = slide_asm(X, rot=sg * (d + 0.08)) ^ F
        bb = m.bounding_box()
        c = K.D.man_plan(tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])).centroid      # (y, z) 무게 중심
        res[sg] = dict(ang=d, h=YS - c.x, e=abs(c.y - ZS), lf=bb[3] - bb[0], y=(bb[1], bb[4]))
    return res


def shaft_stress():
    """세워 뽑은 나사(층이 축을 가로지름): 손가락이 손잡이 꼬치를 옆으로 PUSH_N 밀 때, 손가락 가운데에서 기둥 왼쪽 판까지
    네모 끝·굴대를 실제 입체에서 0.25 mm 마다 잘라 굽힘 응력(층 사이 응력)을 재서 가장 큰 곳"""
    x_tip = AX0 + KNOB_DEPTH - KNOB_LEN
    xf = x_tip + FINGER_L / 2
    best = None
    x = XQ0 + 0.3
    while x <= PX0 + 1e-9:
        s = screw_section(x)
        z = _modulus(s)
        sig = PUSH_N * (x - xf) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, x=x, area=s.area, Z=z, arm=x - xf)
        x += 0.25
    return best


def stop_force(mu=0.1):
    """멈춤 턱·기둥에 닿은 슬라이드를 손 힘 PUSH_N 으로 억지로 더 돌릴 때 나사가 슬라이드를 미는 힘(가장 미끄러운 마찰 μ 에서 가장 커요)"""
    torque = PUSH_N * KNOB_R
    rc = (R_R + BORE_R) / 2                     # 턱이 기둥 판에 닿는 고리의 가운데 반지름
    return torque / (k_drag(mu) + mu * rc)


def _modulus_x(g):
    """단면(x, 둘째 좌표)에서 x 방향으로 굽힐 때(x 로 미는 힘)의 단면 계수 = ∫x² ÷ 가장 먼 x"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    r = affinity.rotate(g, 90, origin=(0, 0))          # x → y
    I = 0.0
    for p in getattr(r, "geoms", [r]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            c = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(c, c[1:]):
                I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
    return I / max(abs(r.bounds[1]), abs(r.bounds[3]))


def frame_layer_stress(F, xr, y0, y1, arm_top, step=1.0):
    """틀(세워 뽑아 층이 눕힌 면)을 높이 y0~y1 에서 step 마다 수평으로 잘라, x 범위 xr 안 단면이 x 로 미는 힘 F(높이 arm_top 에 걸림)의
    굽힘을 받을 때 층 사이 응력의 가장 큰 값: (응력, 높이, 단면 넓이)"""
    fp = frame_print()
    best = (0.0, y0, 0.0)
    y = y0
    while y <= y1 + 1e-9:
        sec = K.D.man_slice(fp, y - FLOOR_Y0).intersection(box(xr[0], -200, xr[1], 200))
        if not sec.is_empty and sec.area > 0.1:
            s = F * max(0.0, arm_top - y) / _modulus_x(sec)
            if s > best[0]:
                best = (s, y, sec.area)
        y += step
    return best


def screw_bend(V, x_load):
    """나사 오른쪽은 받침이 없어(모델과 같음) 슬라이드가 나사를 위아래로 미는 힘 V 가 기둥에서 외팔로 걸려요.
    기둥 두 판 사이와 턱 근처를 0.5 mm 마다 잘라 굽힘 응력(세워 뽑아 층 사이)을 재서 가장 큰 곳: (응력, x)"""
    best = (0.0, PX0)
    x = PX0
    while x <= XT0 + 3.0:
        s = V * (x_load - x) / _modulus(screw_section(x))
        if s > best[0]:
            best = (s, x)
        x += 0.5
    return best


# ═════════════════ 검사 ═════════════════
TH_ST = [0.0, 90.0, 180.0, 270.0, 360.0, 450.0, 540.0, 630.0, 720.0]   # 두 바퀴를 90° 마다


def check():
    rows = []
    S = statics()
    F = S["frame"]
    # 1 나사산 모양(실제 입체를 축이 지나는 면으로 잘라 잼)
    tm = thread_measure()
    ok1 = (all(abs(p_ - P) < 0.03 for p_ in tm["pitch"]) and len(tm["pitch"]) >= 2 and min(tm["crest"]) >= 0.8 and min(tm["land"]) >= 0.8
           and abs(tm["slope"] - ALPHA) < 1.0 and ALPHA >= 45.0 and 0.3 <= tm["gap"] <= 0.4 + 1e-3 and min(tm["nut_crest"]) >= 0.8 and abs(P - P_MODEL) < 1e-9)
    rows.append(K.row(f"나사산: 사다리꼴, 옆면 비탈 45°, 피치 {P:g} mm(모델과 같음), 이끝·이뿌리 폭 0.8 mm 이상, 암나사와 틈 한쪽 0.3~0.4 mm (축이 지나는 면으로 잘라 잼)", ok1,
                      f"나사를 자른 단면에서 이끝 사이 거리(피치) {min(tm['pitch']):.3f}~{max(tm['pitch']):.3f} mm, 이끝 폭 {min(tm['crest']):.2f} mm(바깥 반지름 바로 아래), "
                      f"이뿌리 폭 {min(tm['land']):.2f} mm, 옆면 비탈 {tm['slope']:.1f}°(세워 뽑을 때 아래를 보는 옆면도 45°), 산 높이 {R_O - R_R:g} mm. "
                      f"슬라이드 암나사 이끝 폭 {min(tm['nut_crest']):.2f} mm. 맞물린 자리에서 나사와 암나사 사이 가장 가까운 틈 {tm['gap']:.3f} mm(옆면에 수직, 설계 {N_CLR:g}), "
                      f"이끝·이뿌리 틈 {R_CLR:g} mm. 리드각(산이 기운 각) {math.degrees(LEAD):.2f}°. 모델 피치 {P_MODEL:g} mm"))
    # 2·3 한 바퀴에 피치만큼 + 겹침
    Xc = XC
    mids, plays = [], []
    for th in TH_ST:
        Xn = Xc + x_of(th)
        a, b = nut_free(th, Xn, +1), nut_free(th, Xn, -1)
        if a is None or b is None:
            mids.append(None)
            continue
        mids.append(Xn + (a - b) / 2)
        plays.append(a + b)
    ok_m = all(m_ is not None for m_ in mids)
    adv = [(mids[i] - mids[0]) for i in range(len(TH_ST))] if ok_m else [0.0]
    dev = max(abs(adv[i] - x_of(TH_ST[i])) for i in range(len(TH_ST))) if ok_m else 9.0
    per_turn = (adv[4] - adv[0]) if ok_m else 0.0
    two = (adv[8] - adv[0]) if ok_m else 0.0
    rows.append(K.row(f"나사 한 바퀴에 슬라이드가 피치({P:g} mm)만큼 감(두 바퀴를 90° 마다, 슬라이드를 실제로 밀어 암나사가 닿는 양쪽 끝의 가운데를 잼)",
                      ok_m and abs(abs(per_turn) - P) < 0.03 and abs(abs(two) - 2 * P) < 0.03 and dev < 0.03 and max(plays) < 1.2,
                      f"손잡이 꼬치가 맨 위에서 앞으로 넘어오는 쪽(왼쪽 끝에서 보아 시계 방향)으로 한 바퀴에 슬라이드가 {abs(per_turn):.3f} mm {'왼쪽' if per_turn < 0 else '오른쪽'}으로, "
                      f"두 바퀴에 {abs(two):.3f} mm 가요(피치 {P:g}). 90° 마다 잰 자리가 곧은 비례에서 벗어난 것 최대 {dev:.3f} mm. 반대로 돌리면 같은 양만큼 반대쪽으로 가요. "
                      f"슬라이드가 나사 위에서 축 방향으로 노는 양 {min(plays):.2f}~{max(plays):.2f} mm(옆면 틈 한쪽 {N_CLR:g} mm 가 축 방향으로 {N_CLR * math.sqrt(2):.2f} mm 씩). "
                      f"여기에 나사가 기둥에서 노는 양 {2 * AXG:g} mm 와 네모 구멍 틈을 더하면 돌리는 방향을 바꿀 때 헛도는 각이 약 {BACKLASH:.0f}°(학생 글에 적음)"))
    worst2, w2 = 0.0, ""
    for Xc2 in (P * math.ceil((X_MIN + 1.0) / P), XC, P * math.floor((X_MAX - 1.0) / P)):     # θ = 0 에서 맞물리는 자리(피치의 배수)
        for k in range(12):
            th = 30.0 * k + 7.0
            v = nut_overlap(th, Xc2 + x_of(th))
            if v > worst2:
                worst2, w2 = v, f"(슬라이드 {Xc2:g}, 나사 {th:g}°)"
    rows.append(K.row("나선 입체끼리 겹침 0.01 세제곱밀리미터 이하(나사산과 암나사를 실제 입체로, 행정의 왼쪽·가운데·오른쪽에서 각각 12 자세)", worst2 <= 0.01,
                      f"36 자세에서 나사산과 슬라이드가 겹친 부피 최대 {worst2:.5f} 세제곱밀리미터 {w2}".rstrip()))
    # 4 슬라이드가 돌지 않음(안내)
    gc = guide_contact()
    ang = [gc[1]["ang"], gc[-1]["ang"]]
    blocked = all(vol(slide_asm(20.0, rot=sg * 3.0) ^ F) > 1.0 for sg in (1, -1))
    rows.append(K.row("슬라이드가 나사를 따라 돌지 못함: 발 홈 옆벽이 레일 옆면에 닿음(슬라이드를 나사 축 둘레로 돌려 잼)",
                      blocked and max(ang) < 1.0 and min(gc[s]["lf"] for s in (1, -1)) >= 40.0,
                      f"슬라이드는 나사 축 둘레로 {ang[0]:.2f}°·{ang[1]:.2f}° 만 돌면 레일에 닿고, 3° 돌리면 레일에 박혀요(못 돌아요). 닿는 곳은 발 홈 옆벽 아래쪽, "
                      f"나사 축에서 {min(gc[s]['h'] for s in (1, -1)):.1f} mm 아래, 앞뒤로 {max(gc[s]['e'] for s in (1, -1)):.1f} mm, 닿는 길이 {min(gc[s]['lf'] for s in (1, -1)):.1f} mm(발 길이). "
                      f"레일 옆면과 홈 옆벽 틈 한쪽 {G_CLR:g} mm"))
    # 5 끼임
    h = min(gc[s]["h"] for s in (1, -1))
    e = max(gc[s]["e"] for s in (1, -1))
    lf = min(gc[s]["lf"] for s in (1, -1))
    ln = 2 * STEM_H
    mus = lock_mu(h, e, lf, ln)
    W = slide_mass() * G_ACC
    rep = []
    for mu in (0.3, MU_OK):
        fac = lock_factor(mu, h, e, lf, ln)
        an = math.atan(math.tan(ALPHA * DEG) * math.cos(LEAD))
        tw = mu * W / math.cos(an) * R_M                  # 슬라이드 무게가 나사산에 얹혀 끌려 도는 비틀림
        f0 = mu * (tw / h) * (1 + 2 * mu * e / lf + 2 * mu * h / ln)
        fpush = f0 / (1 - fac)
        rep.append(f"마찰 {mu:g} 에서 스스로 만드는 마찰이 미는 힘의 {fac:.2f}배, 슬라이드를 미는 데 드는 힘 약 {fpush / G_ACC:.1f} g무게")
    rows.append(K.row(f"안내 끼임: 슬라이드가 잠기기 시작하는 마찰 계수가 {MU_LOCK_MIN:.2f}(기준 {MU_OK:g} 의 1.4배) 이상", mus >= MU_LOCK_MIN,
                      f"나사가 슬라이드를 미는 힘은 슬라이드를 함께 돌리려는 비틀림도 만들어서, 발 홈 옆벽이 레일을 누르고 그 마찰이 미는 힘을 거슬러요. "
                      f"앞 검사에서 잰 닿는 곳(나사 축에서 {h:.1f} mm 아래, 앞뒤 {e:.1f} mm, 발 길이 {lf:.1f} mm)과 너트 길이 {ln:g} mm, 피치 반지름 {R_M:g} mm, 옆면 45° 로 풀면 "
                      f"마찰 계수가 {mus:.2f} 를 넘어야 아무리 세게 돌려도 안 밀리는 끼임이 생겨요. " + "; ".join(rep)
                      + f". 슬라이드 약 {slide_mass():.0f} g"))
    # 6 턱(나사가 축 방향으로 밀리지 않게)
    d_r = bisect_free(lambda t: vol(crank_asm(0.0, t) ^ F), 2.0, 12)
    d_l = bisect_free(lambda t: vol(screw_asm(0.0, -t) ^ F), 2.0, 12)
    hit_r = vol(crank_asm(0.0, 1.0) ^ F)
    hit_l = vol(screw_asm(0.0, -1.0) ^ F)
    a_crank = circ(HUB_R, 128).difference(teardrop(0, 0, BORE_R, 0.0, 96)).area
    a_sh = screw_section(XT0 + 0.05).difference(teardrop(0, 0, BORE_R, 0.0, 96)).area
    fs = stop_force(0.1)
    rows.append(K.row("나사가 축 방향으로 밀리지 않음: 양쪽 받침(왼쪽은 손잡이 허브, 오른쪽은 나사산이 시작하는 턱이 기둥 두 판에 닿음)",
                      d_r is not None and d_l is not None and 0.1 <= d_r <= 0.4 and 0.1 <= d_l <= 0.4 and hit_r > 1.0 and hit_l > 1.0,
                      f"나사(손잡이·핀과 함께)를 오른쪽으로 밀면 {d_r:.2f} mm 에서 손잡이 허브가 기둥 왼쪽 판에, 왼쪽으로 밀면 {d_l:.2f} mm 에서 턱이 기둥 오른쪽 판에 닿아요(1 mm 밀면 박힘). "
                      f"닿는 넓이 허브 쪽 {a_crank:.0f}, 턱 쪽 {a_sh:.0f} 제곱밀리미터. 슬라이드가 멈춤 턱에 닿은 뒤 손 힘 10 뉴턴으로 억지로 더 돌려도 나사가 미는 힘은 "
                      f"가장 미끄러울 때(마찰 0.1) {fs:.0f} 뉴턴, 받침을 누르는 압력 {fs / min(a_crank, a_sh):.2f}(제곱밀리미터당 뉴턴)" if d_r is not None and d_l is not None else "받침이 안 닿아요"))
    # 7 부품 겹침
    worst, where = 0.0, ""
    xs = [X_MIN + 0.4, 0.0, 15.0, 30.0, X_MAX - 0.4]
    for i, X in enumerate(xs):
        for th in (0.0, 75.0, 150.0, 225.0, 300.0):
            mv = movers(th, X)
            names = list(mv)
            for a_i, a in enumerate(names):
                for b in names[a_i + 1:]:
                    if {a, b} == {"screw", "slide"}:
                        continue                                     # 나사산과 암나사는 실제 나선 입체로 따로 잼(앞 검사)
                    v = vol(mv[a] ^ mv[b])
                    if v > worst:
                        worst, where = v, f"{KO[a]}와 {KO[b]}, 슬라이드 {X:g}, 손잡이 {th:g}°"
                for nm, st in S.items():
                    if a == "slide" or i == 0:
                        v = vol(mv[a] ^ st)
                        if v > worst:
                            worst, where = v, f"{KO[a]}와 {KO[nm]}, 슬라이드 {X:g}, 손잡이 {th:g}°"
    # 나사가 굴대 틈만큼 처지고 슬라이드가 암나사 틈만큼 더 내려앉은 자세
    sag_hole = bisect_free(lambda t: vol(ax(cyl_x(0, 0, PX0 - 0.5, PX1 + 0.5, J_R, 96)).translate((0, -t, 0)) ^ F), 1.0, 12)
    tilt = 2 * sag_hole / (PX1 - PX0)
    drop = bisect_free(lambda t: nut_overlap(0.0, XC, -t), 1.5, 12)
    rise = bisect_free(lambda t: nut_overlap(0.0, XC, t), 1.5, 12)
    worst_s, wsn = 0.0, ""
    for X in (X_MIN + 0.4, XC, X_MAX - 0.4):
        sag = sag_hole + tilt * (X - PX1) + drop
        for dy in (-sag, rise):
            for rot in (-ang[1], ang[0]):
                v = vol(slide_asm(X, dy, rot * 0.95) ^ F)
                if v > worst_s:
                    worst_s, wsn = v, f"슬라이드 {X:g}, 위아래 {dy:+.2f}"
    sag_max = sag_hole + tilt * (X_MAX - PX1) + drop
    rows.append(K.row("부품 겹침 0 (나사·손잡이·핀·손잡이 꼬치·슬라이드를 행정 5곳 × 손잡이 5각에서, 틀·꼬치·뒤판·바닥판 포함, 나사가 처지고 슬라이드가 내려앉거나 들린 자세 포함)",
                      worst < 1e-3 and worst_s < 1e-3 and sag_max < G_TOP_CLR - 0.3,
                      f"가장 큰 겹침 {worst:.4f} 세제곱밀리미터 {where}. 나사는 기둥 구멍 틈({sag_hole:.2f} mm)만큼 처지면 오른쪽 끝으로 갈수록 더 내려가고, 슬라이드는 암나사 틈만큼 "
                      f"{drop:.2f} mm 더 내려앉거나 {rise:.2f} mm 들려요. 가장 많이 내려앉아도({sag_max:.2f} mm) 발 홈 지붕과 레일 지붕 사이 {G_TOP_CLR:g} mm 안이고, "
                      f"그 자세에서 레일 쪽으로 기울여도 겹침 {worst_s:.4f} {wsn}".rstrip()))
    # 8 조립 순서
    pw, pwhere = 0.0, ""
    for t in (0.2, 2.0, 6.0, 12.0, 20.0, 40.0):                              # 슬라이드를 위에서 레일에 얹음(나사 없을 때)
        v = vol(slide_asm(X_MIN + 0.4, t) ^ F)
        if v > pw:
            pw, pwhere = v, f"슬라이드를 {t:g} mm 위에서 내릴 때"
    Xs = X_MIN + 0.4
    hull_free = ax(cyl_x(0, 0, XJ0, XT0 - 0.01, J_R, 96) + bx(XQ0, XJ0 + 0.5, -SQ / 2, SQ / 2, -SQ / 2, SQ / 2))   # 굴대·네모 끝(나사산 없는 곳)
    for d in (0.5, 10.0, 25.0, 38.0, 60.0, 90.0, 120.0):                     # 나사산이 슬라이드에 닿기 전까지 곧게 밀어 넣음
        for b, mb in (("slide", slide_asm(Xs)), ("frame", F)):
            if b == "slide" and XT0 + d < Xs + STEM_H + 0.5:
                continue
            v = vol((screw_hull(0.0, d) if b == "frame" else hull_free.translate((d, 0, 0))) ^ mb)
            if v > pw:
                pw, pwhere = v, f"나사를 {d:g} mm 남기고 밀 때 {KO[b]}와"
    for d in (0.3, 3.0, 8.0, 14.0):                                          # 손잡이를 왼쪽에서 끼움
        v = vol(crank_asm(0.0, -d) ^ screw_asm(0.0))
        if v > pw:
            pw, pwhere = v, f"손잡이를 {d:g} mm 남기고 끼울 때"
    for d in (2.0, 10.0, 22.0):                                              # 가로 핀을 앞에서 밀어 넣음
        v = vol(ax(pin_local().translate((0, 0, d))) ^ (crank_asm(0.0) + screw_asm(0.0)))
        if v > pw:
            pw, pwhere = v, f"가로 핀을 {d:g} mm 남기고 넣을 때"
    eng0 = Xs + STEM_H - XT0                                                 # 나사산이 슬라이드에 닿을 때 더 넣어야 할 길이
    rows.append(K.row("조립 순서: 슬라이드를 위에서 얹고, 나사를 오른쪽에서 곧게 밀다가 돌려 넣고, 손잡이·핀을 끼울 때 걸리는 곳 없음", pw < 1e-3,
                      f"가장 큰 겹침 {pw:.4f} 세제곱밀리미터 {pwhere}".rstrip() + f". 나사의 네모 끝(대각선 {SQ * math.sqrt(2):.2f})과 굴대(지름 {2 * J_R:g})는 암나사 안지름 {2 * RN_MIN:g} 과 기둥 구멍 {2 * BORE_R:g} 보다 가늘어 곧게 지나가요. "
                      f"슬라이드를 기둥에 붙여 두면 나사산이 닿은 뒤 {eng0:.0f} mm, 곧 {eng0 / P:.1f}바퀴 돌려 넣어요(돌려 넣는 길은 앞 검사의 나선 겹침과 같아요)"))
    # 9 손잡이·손가락
    tip_z = max(ZS + KNOB_R * math.sin(math.radians(a)) + K.SKEWER_D / 2 for a in range(0, 360, 5))
    fg, fgw, fb, ff = 9e9, "", 9e9, 9e9
    others = dict(S)
    for th in range(0, 360, 15):
        fn = finger_asm(float(th))
        for nm, st in list(others.items()) + [("slide", slide_asm(X_MIN + 0.4))]:
            g = float(fn.min_gap(st, 30.0))
            if nm in ("board", "base"):
                fb = min(fb, g)
            if nm == "frame":
                ff = min(ff, g)
            if g < fg:
                fg, fgw = g, KO[nm]
    x_tip = AX0 + KNOB_DEPTH - KNOB_LEN
    rows.append(K.row("손잡이: 꼬치 구멍이 축에서 18 mm 이상, 8 mm 이상 물림(막힌 끝 2 mm), 꼬치 끝은 뒤판 앞 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 한 바퀴 내내 뒤판·바닥판·다른 부품에서 12 mm 이상",
                      KNOB_R >= 18.0 and KNOB_DEPTH >= 8.0 and PAD_L - KNOB_DEPTH >= 2.0 and tip_z <= 60.0 and fg >= 12.0 and fb >= 12.0 and ff >= 12.0,
                      f"꼬치 구멍이 나사 축에서 {KNOB_R:g} mm, 구멍 깊이 {KNOB_DEPTH:g}(막힌 끝 {PAD_L - KNOB_DEPTH:g}). 꼬치는 손잡이 왼쪽으로 {KNOB_LEN - KNOB_DEPTH:g} mm 나와요. "
                      f"꼬치가 가장 앞일 때 뒤판에서 {tip_z:.1f} mm. 손가락 원기둥(24 자세)은 손잡이와 함께 도는 것(손잡이·나사 끝·핀)을 빼고 가장 가까운 것({fgw})에서 {fg:.1f} mm, 뒤판·바닥판에서 {fb:.1f} mm, 틀에서 {ff:.1f} mm. "
                      f"손잡이는 기둥 왼쪽 판보다 {PX0 - (AX0 + PAD_L):g} mm 왼쪽에서 돌아요"))
    # 10 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    in_fr = SK_FR - K.BOARD_T
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·물림·외팔", lens_ok and FR_DEPTH - in_fr >= 0.3 and COL_Z1 - FR_DEPTH >= 2.0 and in_fr >= 10 and SK_PIN <= 2 * HUB_R + 0.01,
                      f"틀 꼬치 {SK_FR} mm 세 개: 뒤판 {K.BOARD_T:g} + 틀 속 {in_fr:g} mm(막힌 구멍 깊이 {FR_DEPTH:g}, 앞 살 {COL_Z1 - FR_DEPTH:g} 이상) — 꼬치가 틀 밖으로 나오지 않고 뒤판 뒤로도 나오지 않아요. "
                      f"가로 핀 {SK_PIN} mm 는 허브 지름 {2 * HUB_R:g} mm 안에 들어가요. 손잡이 꼬치 {KNOB_LEN} mm(구멍 속 {KNOB_DEPTH:g})"))
    # 11 살 두께
    walls = {}
    for nm, sec in (("틀_꼬치높이", K.D.man_slice(frame_print(), K.hole(HOLES[1])[1] - FLOOR_Y0)), ("틀_기둥", K.D.man_slice(frame_print(), K.hole(HOLES[0])[1] - FLOOR_Y0)),
                    ("틀_나사구멍", K.D.man_slice(frame_print(), YS - FLOOR_Y0)), ("틀_창높이", K.D.man_slice(frame_print(), 50.0 - FLOOR_Y0)),
                    ("슬라이드_몸통", K.D.man_slice(tf(slide_local(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]), 0.0)),
                    ("손잡이_핀높이", K.D.man_slice(crank_print(), XPIN - AX0)), ("나사_네모끝", screw_section(XPIN))):
        mw = K.min_wall(sec)
        if mw is not None:
            walls[nm] = mw
    walls.update(슬라이드_암나사옆=SL_T - RN_MAX, 슬라이드_암나사위=STEM_Y1 - RN_MAX * math.sqrt(2) - 0.05, 슬라이드_홈위=FOOT_Y1 - (RAIL_TOP + G_TOP_CLR - YS),
                 슬라이드_홈옆=SL_T - G_HALF, 손잡이_네모구멍=HUB_R - (SQ / 2 + SQ_CLR) * math.sqrt(2), 손잡이_꼬치받침=PAD_R - K.FIT_D / 2,
                 나사_네모끝구멍옆=(SQ - K.FIT_D) / 2, 나사_네모끝구멍끝=(XPIN - XQ0) - K.FIT_D / 2 * math.sqrt(2), 손잡이_핀구멍끝=(HX1 - XPIN) - K.FIT_D / 2 * math.sqrt(2),
                 틀_기둥판=PL_T, 틀_레일벽=WEB_T, 틀_뒷판=BACK_T, 틀_앞벽=FRONT_Z1 - FRONT_Z0, 틀_나사구멍위=POST_TOP - YS - BORE_R * math.sqrt(2),
                 틀_바닥판=FLOOR_Y1 - FLOOR_Y0, 틀_창살=min(WIN, WIN_S), 틀_나사구멍아래창=(YS - BORE_R) - max(g.bounds[2] for g in post_windows()["left"]),
                 틀_꼬치구멍아래=K.hole(HOLES[1])[1] - K.FIT_D / 2 - FLOOR_Y0, 틀_꼬치구멍위=BOSS_Y1 - K.hole(HOLES[1])[1] - K.FIT_D / 2 * math.sqrt(2),
                 틀_꼬치구멍옆=BOSS_HW - K.FIT_D / 2)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 단면에서 구멍 둘레를 잰 것: "
                      + ", ".join(f"{k.replace('_', ' ')} {v:.2f}" for k, v in walls.items() if k in ("틀_꼬치높이", "틀_기둥", "틀_나사구멍", "틀_창높이", "슬라이드_몸통", "손잡이_핀높이", "나사_네모끝"))))
    # 12 서포트 없이·한 덩어리·물샐틈없음
    rep, ok_ov, ok_wt, bad_wt = [], True, True, []
    pname = {"frame": "틀", "screw": "나사", "slide": "슬라이드", "crank": "손잡이(꼬치 구멍 천장)"}
    for p_ in PARTS:
        m = p_["make"]()
        area, at = overhang_layers(m)
        pieces = len(m.decompose())
        wt = _watertight(m)
        bb = m.bounding_box()
        rep.append(f"{pname[p_['file'][4:-4]]} {area:.0f}")
        ok_ov &= area < 30.0 and pieces == 1 and abs(bb[2]) < 1e-6
        ok_wt &= wt
        if not wt:
            bad_wt.append(pname[p_['file'][4:-4]])
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 위층이 45° 보다 밖으로 나간 넓이가 작은 구멍 천장만큼), 부품마다 한 덩어리, 바닥이 출력판에", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이(제곱밀리미터): " + ", ".join(rep) + ". 나사산 옆면·발 홈 지붕·암나사 지붕·기둥 구멍은 45° 비탈이에요"))
    rows.append(K.row("STL 이 물샐틈없음(저장했다 다시 읽어 확인)", ok_wt, "부품 4가지 모두 물샐틈없어요" if ok_wt else "구멍 있음: " + ", ".join(bad_wt)))
    # 13 세워 뽑은 나사의 층 사이 응력(손으로 옆으로 밀 때)
    sh = shaft_stress()
    rows.append(K.row(f"세워 뽑은 나사의 층 사이 응력: 손잡이 꼬치를 손으로 옆으로 {PUSH_N:g} 뉴턴 밀 때 {SIGMA_MAX:g}(제곱밀리미터당 뉴턴) 미만", sh["sigma"] < SIGMA_MAX,
                      f"나사는 세워 뽑아 층이 축을 가로질러요. 손가락이 손잡이 꼬치를 옆으로 {PUSH_N:g} 뉴턴 밀면 손가락에서 기둥 왼쪽 판까지 네모 끝·굴대를 0.25 mm 마다 잘라 잰 굽힘 응력이 "
                      f"가장 큰 곳은 손가락 가운데에서 {sh['arm']:.1f} mm(넓이 {sh['area']:.0f} 제곱밀리미터)에서 {sh['sigma']:.2f}"))
    # 14 멈춘 뒤 억지로 돌릴 때 힘이 지나가는 길 전체
    pin_a = math.pi * (K.SKEWER_D / 2) ** 2
    stub_net = screw_section(XPIN).area
    e_end = (XPIN - XQ0) - K.FIT_D / 2
    tear = fs / (2 * e_end * SQ)
    shear = fs / (2 * math.pi * R_R * (2 * STEM_H) * 0.75 * (P - LAND) / P)
    side_pin = PUSH_N * (XPIN - (x_tip + FINGER_L / 2)) / _modulus(screw_section(XPIN))
    sig_ax = fs / stub_net
    t_hub = HUB_R - (SQ / 2 + SQ_CLR)                                  # 허브의 네모 구멍 양옆 살
    hub_brg = fs / (K.FIT_D * 2 * t_hub)
    pin_bend = fs / 2 * ((SQ / 2 + SQ_CLR + t_hub / 2) - SQ / 4) / (math.pi * K.SKEWER_D ** 3 / 32)
    st_stop = frame_layer_stress(fs, (STOP_X0 - 0.01, FR_X1 + 1.0), RAIL_Y0 + 0.2, STOP_Y1 - 0.5, YS + FOOT_Y1)
    st_bed = frame_layer_stress(fs, (PX1 - 0.01, FR_X1 + 1.0), FLOOR_Y1 + 0.5, RAIL_Y0, YS + FOOT_Y1, 2.0)
    st_post = frame_layer_stress(fs, (PX0 - 1.0, PX1 + 0.01), FLOOR_Y1 + 0.5, YS - BORE_R - 0.5, YS)
    wedge = fs * math.tan(ALPHA * DEG) * 2 * math.sin(math.pi / 4) / (2 * math.pi * 0.75)   # 옆면 45° 가 너트를 벌리는 힘의 합(위 4분의 1 은 산이 없어 아래로 쏠림)
    Wsl = slide_mass() * G_ACC
    sb = screw_bend(wedge + Wsl, X_MAX)
    pla = dict(멈춤턱=st_stop[0], 받침벽=st_bed[0], 기둥=st_post[0], 턱압력=fs / a_sh, 나사산뿌리=shear, 나사굽힘=sb[0],
               네모끝당김=sig_ax + side_pin, 핀구멍찢김=tear, 허브핀구멍=hub_brg, 허브압력=fs / a_crank)
    wpla = max(pla.values())
    rows.append(K.row(f"멈춘 뒤 억지로 돌릴 때(손 {PUSH_N:g} 뉴턴): 힘이 지나가는 길의 출력 부품 응력이 모두 {SIGMA_MAX:g} 미만(틀·나사는 층 사이)", wpla < SIGMA_MAX,
                      f"슬라이드가 멈춤 턱이나 기둥에 닿은 뒤 손잡이 꼬치에 {PUSH_N:g} 뉴턴을 걸면 나사가 슬라이드를 미는 힘은 가장 미끄러울 때(마찰 0.1) {fs:.0f} 뉴턴이에요"
                      f"(손잡이 반지름 {KNOB_R:g} mm, 피치 {P:g} mm). 오른쪽 끝에서: 슬라이드 발이 멈춤 턱을 밀어 턱 아래 단면(층 사이 굽힘, 힘을 발 윗면에 모아 넉넉하게) {st_stop[0]:.2f}, "
                      f"받침 벽·레일 {st_bed[0]:.2f}, 나사산이 시작하는 턱이 기둥 오른쪽 판을 미는 압력 {fs / a_sh:.2f}, 기둥(높이 {st_post[1]:.0f} 에서 잘라 층 사이 굽힘) {st_post[0]:.2f}. "
                      f"왼쪽 끝에서: 나사가 오른쪽으로 당겨져 네모 끝 핀 구멍 자리 당김(옆으로 미는 손 힘과 더해) {sig_ax + side_pin:.2f}, 핀이 네모 끝을 찢으려는 곳 {tear:.2f}, "
                      f"핀이 허브 구멍을 누르는 압력 {hub_brg:.2f}, 허브가 기둥 왼쪽 판을 누르는 압력 {fs / a_crank:.2f}. 나사산 뿌리 밀림 {shear:.2f}. "
                      f"옆면이 너트를 벌리는 힘이 위로 {wedge:.0f} 뉴턴 쏠려 받침 없는 나사 오른쪽이 기둥에서 외팔로 굽는 응력 {sb[0]:.2f}. "
                      f"대나무 가로 핀: 밀림 {fs / (2 * pin_a):.2f}, 굽힘 {pin_bend:.1f}(대나무 굽힘 세기 약 100 보다 훨씬 작음). "
                      f"이 힘은 틀 안에서 돌아(멈춤 턱·받침 벽·기둥) 틀 꼬치에는 걸리지 않고, 틀 꼬치 셋에는 손 힘 {PUSH_N:g} 뉴턴만 걸려 꼬치 하나의 밀림 {PUSH_N / (3 * pin_a):.2f}"))
    # 15 슬라이드가 내려앉거나 들려도 나사산이 물림
    ov_dn = (R_O - RN_MIN) - drop
    ov_up = (R_O - RN_MIN) - rise
    rows.append(K.row("슬라이드가 무게·손 힘으로 내려앉거나 들려도 나사산이 산 높이의 반 넘게 물림(암나사 위 4분의 1 은 산이 없는 지붕)", min(ov_dn, ov_up) >= (R_O - R_R) / 2,
                      f"슬라이드는 레일에 얹히지 않고 나사에 매달려요. 암나사 틈만큼 {drop:.2f} mm 내려앉으면(앞 검사에서 실제 입체로 잼) 무게는 지붕 양옆의 산(위쪽 45°~90°)이 받고, "
                      f"맨 아래에서 나사산과 암나사가 겹치는 깊이가 {ov_dn:.2f} mm, {rise:.2f} mm 들리면 지붕 가장자리에서 {ov_up:.2f} mm 예요(산 높이 {R_O - R_R:g}). "
                      f"너트 길이 {2 * STEM_H:g} mm 에 나사산 {2 * STEM_H / P:.1f}바퀴, 그 가운데 4분의 3 이 물려요. 더 내려앉으면 지붕 양옆의 산이 막아요(겹침 검사)"))
    # 16 틀 무게
    fv = vol(F) / 1000
    rows.append(K.row("큰 부품 속 비우기: 틀 부피 80 세제곱센티미터 아래(기둥 판·받침 벽·바닥판에 45° 지붕 창, 살 2 mm 이상은 살 두께 검사)", fv < 80.0,
                      f"틀 {fv:.1f} 세제곱센티미터(약 {fv * 1.24:.0f} g), 나사 {vol(screw_local()) / 1000:.1f}, 슬라이드 {vol(slide_local()) / 1000:.1f}, 손잡이 {vol(crank_local()) / 1000:.1f}"))
    # 17 무대 안·구멍
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위)·구멍 크기", x_tip > K.BOARD_X[0] and FR_X1 < K.BOARD_X[1] and YS + KNOB_R + PAD_R < K.BOARD_Y[1] and FLOOR_Y0 > K.BASE_TOP
                      and YS - KNOB_R - FINGER_R - K.BASE_TOP >= 12.0 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(BORE_R - J_R - BEAR_CLR) < 1e-9,
                      f"왼쪽 끝 손잡이 꼬치 {x_tip:g} mm, 오른쪽 끝 틀 {FR_X1:g} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}), 손잡이 맨 위 {YS + KNOB_R + PAD_R:g} mm, 틀 바닥 {FLOOR_Y0:g} mm(바닥판 윗면 {K.BASE_TOP:g}). "
                      f"틀·손잡이 꼬치 구멍 지름 {K.FIT_D:g}(꼭 끼움, 꼬치 {K.SKEWER_D:g}), 굴대 지름 {2 * J_R:g} 와 기둥 구멍 {2 * BORE_R:g}(한쪽 {BEAR_CLR:g}), 네모 끝 {SQ:g} 와 손잡이 네모 구멍 {SQ + 2 * SQ_CLR:g}"))
    return rows


# ═════════════════ 그림 ═════════════════
TH0 = 0.0                        # 그림의 나사 각(손잡이 꼬치가 맨 위)
X_FIG = XC                       # 그림의 슬라이드 가운데(나사 각 0 에서 맞물리는 자리)
SKC = ("#d9b47a", "#6b4f2a")


def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


@lru_cache(None)
def _views():
    S = statics()
    items = dict(frame=S["frame"], screw=screw_hull(TH0), crank=crank_asm(TH0), knob=knob_asm(TH0), pin=pin_asm(TH0), slide=slide_asm(X_FIG),
                 **{"sk" + h: S["sk" + h] for h in HOLES})
    return {k: _front(v) for k, v in items.items()}, {k: _side(v) for k, v in items.items()}


def _thread_lines(f, theta=TH0, x0=XT0, x1=XT1, hide=()):
    """앞에서 본 나사산 이끝 선(앞쪽 반 바퀴). 오른나사라 왼쪽 위에서 오른쪽 아래로 기울어요"""
    for k in range(int(math.floor((x0 - P) / P)), int(math.ceil((x1 + P) / P)) + 1):
        for off in (-CREST / 2, CREST / 2):
            pts = []
            for j in range(0, 37):
                psi = 5.0 * j
                x = P * (psi - theta) / 360.0 + k * P + off
                y = YS + R_O * math.cos(math.radians(psi))
                if x0 + 0.3 <= x <= x1 - 0.3 and not any(a <= x <= b for a, b in hide):
                    pts.append((x, y))
                elif len(pts) > 1:
                    f.polyline(pts, "#9a3412", 0.9)
                    pts = []
                else:
                    pts = []
            if len(pts) > 1:
                f.polyline(pts, "#9a3412", 0.9)


def _draw_front(f, fr, X=X_FIG, theta=TH0):
    f.printed(fr["screw"], 0.95, "hp2")
    _thread_lines(f, theta, hide=[(X - STEM_H - 0.2, X + STEM_H + 0.2)])
    f.printed(fr["frame"], 0.95)
    for h in HOLES:
        f.path(fr["sk" + h], *SKC, 0.8, 0.45)
    f.printed(fr["slide"], 0.97, "hp2")
    f.printed(fr["crank"], 0.97)
    f.path(fr["knob"], *SKC, 0.9)
    f.path(fr["pin"], *SKC, 0.9)


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 700)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    sc = 2.75
    f.at(345, 600, sc)
    f.text(f.xy(-10, 0)[0], 72, "앞에서 본 모습", "t", px=True)
    f.board(cols=("A", "T"), rows=(1, 12))
    _draw_front(f, fr)
    for h in HOLES:
        x, y = K.hole(h)
        f.text(x, y - 8.5, h, "hn")
    f.line(X_FIG - FOOT_H, 180, X_FIG + FOOT_H, 180, "arr", True, True)
    f.text(X_FIG, 184, "슬라이드가 오른쪽·왼쪽으로", "s")
    f.label(-48, POST_TOP - 6, -70, 168, "기둥(두 장의 판)", "start", "s")
    f.label(-20, YS + 6, -30, 160, f"이송 나사(오른나사, 피치 {P:g} mm)", "start", "s")
    f.label(X_FIG + 8, STEM_Y1 + YS - 3, 52, 160, "슬라이드(너트를 겸함)", "start", "s")
    f.label(X_FIG + FOOT_H + 8, RAIL_SH, 92, 96, "안내 레일", "start", "s")
    wx = web_windows()[3].bounds[0] - WIN / 2
    f.label(wx, 40, 92, 60, "레일 받침 벽", "start", "s")
    f.label(-60, 28, -98, 12, "바닥판", "start", "s")
    f.label(AX0 + 2, YS + KNOB_R, -118, 176, "손잡이", "start", "s")
    f.label(AX0 + KNOB_DEPTH - KNOB_LEN + 3, YS + KNOB_R, -118, 160, f"손잡이 꼬치 {KNOB_LEN} mm", "start", "s")
    f.label(STOP_X0 + 1, STOP_Y1 - 2, 96, 108, "멈춤 턱", "start", "s")
    # ── 왼쪽 옆 ──
    f.at(700, 600, sc)
    f.text(f.xy(30, 0)[0], 72, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 12, 0, 135), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["frame"], 0.9)
    f.printed(sd["slide"], 0.9, "hp2")
    f.printed(sd["crank"], 0.95)
    f.path(sd["knob"], *SKC, 0.9)
    f.path(sd["pin"], *SKC, 0.9)
    X, Y = f.xy(ZS, YS)
    f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="3.2" fill="#2563eb"/>')
    f.arc_arrow(ZS, YS, KNOB_R + 9, 60, 125)
    f.text(ZS - 4, YS + KNOB_R + 21, "이쪽으로 돌리면", "s")
    f.text(ZS - 4, YS + KNOB_R + 16, "슬라이드가 오른쪽으로", "s")
    f.dimension(0, 18, ZS, 18, f"{ZS:g}", off=(0, -6))
    f.label(ZS + 2, YS - 2, 68, 88, "나사 축(파란 점)", "start", "s")
    f.label(ZS + 8, 70, 68, 60, "슬라이드 발과 레일", "start", "s")
    f.text(-3, 6, "뒤판", "s")
    lines = [f"꼬치: {SK_FR} mm 3개는 {HOLES[0]}·{HOLES[1]}·{HOLES[2]}(틀 고정), {SK_PIN} mm 1개는 손잡이를 잠그는 가로 핀, {KNOB_LEN} mm 1개는 손잡이. 멈춤 고리는 쓰지 않아요.",
             f"손잡이를 한 바퀴 돌리면 슬라이드가 피치만큼, 곧 {P:g} mm 옆으로 가요. 슬라이드 발이 레일을 걸터타서 나사를 따라 돌지 못하기 때문이에요.",
             "손잡이 꼬치가 맨 위에서 뒤판 쪽으로 넘어가게 돌리면 오른쪽으로, 앞쪽으로 넘어오게 돌리면 왼쪽으로 가요."]
    for i, ln in enumerate(lines):
        f.text(20, 640 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # ── 나사(반으로 자른 모습) ──
    title(500, 64, "이송 나사 (1개) — 가운데를 지나게 반으로 자른 모습")
    f.at(500 - 2.6 * (XQ0 + XT1) / 2, 150, 2.6)
    sec = K.D.man_slice(screw_local(), 0.0)
    f.printed(sec, 0.95, "hp2")
    f.dimension(XT0, -R_O - 6, XT1, -R_O - 6, f"나사산 {XT1 - XT0:.0f}", off=(0, 15))
    f.dimension(XJ0, -R_O - 6, XT0, -R_O - 6, f"굴대 지름 {2 * J_R:g}", off=(0, 15))
    f.dimension(XQ0, -R_O - 6, XJ0, -R_O - 6, f"네모 끝 {SQ:g}", off=(0, 28))
    f.dimension(XT1 + 4, -R_O, XT1 + 4, R_O, f"{2 * R_O:g}", off=(16, 4))
    f.text((XQ0 + XJ0) / 2, R_O + 4, "가로 핀 구멍", "s")
    f.text(XT0 + 3, R_O + 4, "턱", "s", "start")
    # ── 나사산 확대 ──
    title(180, 245, "나사산과 암나사 확대(자른 면)")
    tm = thread_measure()
    zs = 13.0
    X = x_of(0.0, 2)
    f.at(180 - zs * X, 255 + zs * (-R_R + 3.5), zs)
    f.printed(tm["sc_lo"].intersection(box(X - 6, -R_O - 1, X + 6, -R_R + 3)), 0.95, "hp2")
    f.printed(tm["nut"].intersection(box(X - 6, -R_O - 2.2, X + 6, -R_R + 3)), 0.95)
    f.dimension(X - P / 2 - CREST / 2 + 0.0, -R_O - 2.6, X + P / 2 - CREST / 2, -R_O - 2.6, f"피치 {P:g}", off=(0, 14))
    f.text(X, -R_R + 3.3, "나사(위)", "s")
    f.text(180, 434, "위는 나사, 아래는 슬라이드 암나사", "s", "middle", px=True)
    f.text(180, 452, f"옆면 비탈 45°, 산 높이 {R_O - R_R:g}, 이끝 폭 {CREST:g}, 틈 한쪽 {N_CLR:g}", "s", "middle", px=True)
    # ── 슬라이드 ──
    title(530, 245, "슬라이드 앞에서 / 옆에서 (1개)")
    f.at(458, 410, 2.6)
    f.printed(_front(slide_local()))
    f.path(circ(R_O, 64), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.dimension(-FOOT_H, FOOT_Y0 - 5, FOOT_H, FOOT_Y0 - 5, f"{2 * FOOT_H:g}", off=(0, 15))
    f.dimension(-STEM_H, STEM_Y1 + 4, STEM_H, STEM_Y1 + 4, f"너트 {2 * STEM_H:g}", off=(0, -6))
    f.at(628, 410, 2.6)
    f.printed(K.D.man_slice(tf(slide_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]), 0.0))
    f.dimension(-SL_T, FOOT_Y0 - 5, SL_T, FOOT_Y0 - 5, f"{2 * SL_T:g}", off=(0, 15))
    f.text(0, STEM_Y1 + 3, "가운데를 자른 면", "s")
    f.label(0, FOOT_Y0 + 6, 22, FOOT_Y0 - 2, "레일 홈", "start", "s")
    # ── 손잡이 ──
    title(850, 245, "손잡이 옆에서 (1개)")
    f.at(830, 372, 3.2)
    f.printed(_side(crank_local()))
    f.label(0, 0, 16, -6, f"네모 구멍 {SQ + 2 * SQ_CLR:g}", "start", "s")
    f.label(-1, KNOB_R, 12, KNOB_R + 8, "손잡이 꼬치 구멍(깊이 8)", "start", "s")
    f.dimension(-HUB_R - 4, -HUB_R, -HUB_R - 4, KNOB_R, f"{KNOB_R:g}", off=(-14, 4))
    f.text(0, -HUB_R - 8, "가로 핀 구멍은 허브를 앞뒤로 꿰뚫어요", "s")
    # ── 틀 ──
    title(330, 480, "틀 앞에서 (1개)")
    f.at(330 - 1.9 * 9, 790, 1.9)
    f.printed(_front(frame_asm()))
    for h in HOLES:
        x, y = K.hole(h)
        f.path(K.fit_hole(x, y), "none", "#9a3412", 1.0, dash="2 2")
        f.text(x, y - 7, f"{h}(막힘)", "s")
    f.dimension(PX0, FLOOR_Y0 - 6, FR_X1, FLOOR_Y0 - 6, f"{FR_X1 - PX0:g}", off=(0, 15))
    f.dimension(FR_X1 + 5, FLOOR_Y0, FR_X1 + 5, POST_TOP, f"{POST_TOP - FLOOR_Y0:g}", off=(22, 4))
    f.dimension(PX0 - 5, FLOOR_Y0, PX0 - 5, YS, f"나사 축 {YS - FLOOR_Y0:g}", off=(-34, 4))
    title(800, 480, "틀 왼쪽 옆")
    f.at(760, 790, 1.9)
    f.printed(_side(frame_asm()))
    f.dimension(0, FLOOR_Y0 - 6, FRONT_Z1, FLOOR_Y0 - 6, f"{FRONT_Z1:g}", off=(0, 15))
    f.label(ZS, RAIL_TOP - 3, ZS + 30, RAIL_TOP + 8, "레일", "start", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_FR} mm 4개(틀 고정 3개 {HOLES[0]}·{HOLES[1]}·{HOLES[2]}, 가로 핀 1개), {KNOB_LEN} mm 1개(손잡이).",
             "멈춤 고리: 쓰지 않아요. 더 살 것: 없음.",
             "뽑을 부품: 틀·나사·슬라이드·손잡이 각 1개. 모두 서포트 없이 뽑아요(나사는 세워서, 브림을 켜요)."]
    for i, ln in enumerate(rows_):
        f.text(30, 888 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-110, 5.5, 100, K.BASE_TOP)
    sks = [fr["sk" + h] for h in HOLES]
    frm, scr, sl, cr, kn, pn = fr["frame"], fr["screw"], fr["slide"], fr["crank"], fr["knob"], fr["pin"]
    stack_fr = [("뒤판", K.BOARD_T, "board"), (f"틀(꼬치는 속 {SK_FR - K.BOARD_T:g} mm 까지)", COL_Z1, "new")]
    steps = [
        dict(cap=f"틀을 뒤판에 대고 {SK_FR} mm 꼬치 세 개를 뒤에서 {HOLES[0]}·{HOLES[1]}·{HOLES[2]} 로 틀 속 끝까지 밀어 넣어요.",
             new=[frm], old=[base], sk=list(HOLES), stack=stack_fr, stack_title=f"틀 꼬치 옆모습({SK_FR} mm)"),
        dict(cap="슬라이드를 위에서 내려 발의 홈이 레일을 걸터타게 얹고, 왼쪽으로 밀어 기둥에 닿게 해요.",
             new=[affinity.translate(sl, X_MIN - X_FIG, 0)], old=[base, frm], sk_old=list(HOLES), arrows=[(X_MIN, 150, X_MIN, 130)]),
        dict(cap="나사를 오른쪽에서 슬라이드 구멍과 기둥 구멍에 밀어 넣고, 나사산이 닿으면 돌려서 턱이 기둥에 닿게 해요.",
             new=[scr], old=[base, frm, affinity.translate(sl, X_MIN - X_FIG, 0)], sk_old=list(HOLES), arrows=[(XT1 + 25, YS + 18, XT1 - 10, YS + 18)]),
        dict(cap=f"손잡이를 기둥 왼쪽의 네모 끝에 끼우고 {SK_PIN} mm 꼬치를 가로 구멍에 끼워 잠가요.",
             new=[cr, pn], old=[base, frm, scr, affinity.translate(sl, X_MIN - X_FIG, 0)], sk_old=list(HOLES)),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아요.",
             new=[kn], old=[base, frm, scr, affinity.translate(sl, X_MIN - X_FIG, 0), cr, pn], sk_old=list(HOLES)),
        dict(cap=f"손잡이를 돌려요. 한 바퀴에 슬라이드가 {P:g} mm 씩 옆으로 가요.",
             old=[base, frm, scr, sl, cr, pn, kn], sk_old=list(HOLES), arrows=[(X_FIG - FOOT_H, 145, X_FIG + FOOT_H, 145)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "T"), rows=(1, 14), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0). 단계 글은 GUIDE 의 것을 그대로 써요"""
    Xs = X_MIN
    th = (-Xs * 360.0 / P) % 360.0          # 슬라이드를 기둥에 붙여 두고 나사를 끝까지 돌려 넣었을 때의 나사 각(나사산과 암나사가 맞는 각)
    g = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-30, el=20, zoom=1.15),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="print", file="103-frame.stl", solid=frame_asm())]
                 + [dict(kind="skewer", len=SK_FR, at=h, solid=skewer_fr(h)) for h in HOLES]),
            dict(text=g[2], add=[dict(kind="print", file="103-slide.stl", solid=slide_asm(Xs))]),
            dict(text=g[3], add=[dict(kind="print", file="103-screw.stl", solid=screw_asm(th))]),
            dict(text=g[4], add=[dict(kind="print", file="103-crank.stl", solid=crank_asm(th)), dict(kind="skewer", len=SK_PIN, solid=pin_asm(th))]),
            dict(text=g[5], add=[dict(kind="skewer", len=KNOB_LEN, solid=knob_asm(th))]),
            dict(text=g[6], add=[]),
        ])
