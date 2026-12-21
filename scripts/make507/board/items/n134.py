# 134 드럼과 밧줄 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m134.ts(키트 src/mm507/kit/k134.ts 의 K134), 설계표 docs/mm507-sheets/134.md.
# 판화·모델처럼 드럼을 축 방향에서 본다: 드럼 축은 뒤판에 수직(앞뒤)이고, 끈 하나를 드럼 통에 꼭 한 바퀴 감아 두 끝을 곧게 가는 미끄럼 막대의 두 기둥에 걸어요.
# 원문 「고른 원운동을 드럼에 한 번 또는 여러 번 감은 밧줄로 곧은 운동으로」 — 드럼이 도는 만큼 끈이 감기고 풀리며 막대가 (줄 가운데 반지름 곱하기 돈 각)만큼 곧게 가요.
#
# 검토에서 바꾼 것(설계자 판에서):
#   · 행정: 설계자 판은 막대가 ±38 mm(드럼 ±85도)만 가서 드럼이 한 바퀴를 못 돌았다. 기둥이 드럼 아래로 들어가지 못하는 한 행정은 뒤판 폭으로 정해지므로
#     드럼 통 지름을 50 에서 24 로 줄이고(판화의 통은 밧줄 굵기의 약 9배 — 아래 simplify), 기둥을 짧게 하고, 멈춤을 받침의 멈춤 턱으로 옮겨 ±46 mm(드럼 ±207도)로 늘렸다.
#     드럼 한 바퀴(줄 가운데 둘레 약 80 mm)를 학생이 끝에서 끝 사이에서 직접 재 볼 수 있다.
#   · 꼬치 7개·고리 3개 → 꼬치 3개(손잡이 1, 받침 2)·고리 1개: 받침 판을 넓혀 꼬치 2개로, 굴대 끝은 굴대와 한 몸인 가는 끝(꼬치 굵기)에 고리를 바로 끼우고,
#     안내 꼬치 둘 + 고리 둘은 핀 둘과 덮개가 한 몸인 「안내 다리」(바닥 J1·L1 에 꽂음)로 바꿨다.
#   · 끈 걸이: 매듭 자리(우묵한 곳) 대신 위가 열린 끈 홈 + 직각으로 꺾인 좁은 끼움 틈. 왼쪽은 틈 뒤에 매듭, 오른쪽은 끈 끝을 당겨 틈에 눌러 끼워
#     학생이 아무 때나 다시 팽팽히 할 수 있다(끈 길이를 미리 맞출 필요가 없다). 꺾인 곳의 마찰 덕분에 매듭은 끈 힘의 일부만 받는다.
#   · 멈춤: 막대 긴 홈 끝이 꼬치에 닿는 대신, 막대 기둥이 받침의 멈춤 턱에 끈 높이 가까이에서 닿는다. 끝에서 억지로 돌려도 힘이
#     끈 — 막대 — 멈춤 턱 — 받침 — 굴대 — 드럼 안에서 돌아 받침 꼬치를 거의 당기지 않고, 막대를 들어 올리는 돌림힘도 작다.
#   · 조립 순서 그림은 core.step_sheet 를 그대로 쓴다(바닥판은 「이미 있는 것」으로 그림). 번호 파일 안 복사본을 지웠다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0, 바닥판 구멍 1줄은 z 15).
# 드럼의 「출력 좌표」: 손잡이 판 앞면이 바닥(z = 0), 뒤로 갈수록 +. 조립에서는 y 축으로 180도 돌려 놓는다.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 134
NAME = "드럼과 밧줄"
MODEL = "m134"
DEG = math.pi / 180

# ═════════════════ 원본(모델 곱하기 50 mm) ═════════════════
M_R = 0.5 * K.UNIT                  # 모델 드럼 통 반지름 25
M_RHO = 0.03 * K.UNIT               # 모델 밧줄 반지름 1.5
M_A = 1.4                           # 모델 드럼 왕복 반각(라디안) 80.2도
M_STROKE = 1.484 * K.UNIT           # 모델 행정 74.2
ENG_BAND = (490.0, 595.0)           # 판화(4배 확대본 px): 통 반지름, 감긴 밧줄 띠 바깥 반지름 — 밧줄 굵기 105 px, 통 지름은 밧줄 굵기의 약 9.3배

# ═════════════════ 자리 ═════════════════
CX, CY = 0.0, 53.0                  # 드럼 축(받침의 한 몸 굴대라 구멍 위가 아니어도 돼요. 모델 높이 90 → 53: 손잡이가 아래를 지날 때 손가락이
                                    #   바닥판에서, 위를 지날 때 굴대 끝 고리에서 모두 12 mm 넘게 떨어지는 높이)
ROPE_D = 1.5                        # 끈(면실) 지름
ROPE_R = ROPE_D / 2
R_D = 12.0                          # 드럼 통 반지름(지름 24)
RC = R_D + ROPE_R                   # 줄 가운데 반지름 12.75
ROPE_Y = CY - RC                    # 곧은 두 가닥의 높이 37.25
PITCH = 3.0                         # 감긴 한 바퀴의 두 끝(들어오는·나가는 가닥) 앞뒤 간격
WALK = 1.0                          # 감긴 줄이 드럼 위에서 앞뒤로 밀려 날 수 있다고 보는 양(검사에서 ±)
BASE_TOP = K.BASE_TOP

# ── 앞뒤(z) 쌓기 ──
T_PL = 6.0                          # 받침 판 두께
GAP_T = 0.3
Z_D0 = T_PL + GAP_T                 # 드럼 뒤 돋음 끝 6.3
HUB_OUT = 1.0                       # 돋음이 뒤 턱보다 더 뒤로 나온 길이
RIM_T = 1.2                         # 뒤 턱 곧은 테 두께
RAMP = 3.0                          # 뒤 턱 45도 비탈 높이
R_FL = R_D + RAMP                   # 뒤 턱 반지름 15(감긴 줄 윗면보다 1.5 높음)
Z_RR = Z_D0 + HUB_OUT               # 뒤 턱 뒷면 7.3
Z_RF = Z_RR + RIM_T                 # 비탈 시작 8.5
Z_RE = Z_RF + RAMP                  # 비탈 끝(통 시작) 11.5
STR_Z = (13.75, 16.75)              # 왼쪽(들어오는) 가닥, 오른쪽(나가는) 가닥의 앞뒤 자리
ZR = (STR_Z[0] + STR_Z[1]) / 2
Z_PR = 20.75                        # 손잡이 판 뒷면
T_F = 10.0                          # 손잡이 판 두께(손잡이 구멍 깊이 8 + 천장 2)
Z_FR = Z_PR + T_F                   # 드럼 앞면 30.75
LD = Z_FR - Z_D0                    # 드럼 길이 24.45

# ── 드럼 ──
R_C = 23.0                          # 손잡이 구멍(축에서)
R_PLT = 28.0                        # 손잡이 판 반지름(손잡이 구멍 둘레 살 2 mm 이상)
HAND_ANG = 90.0                     # 가운데 자세(막대 가운데)에서 손잡이 구멍의 방향(위)
HOLE_DEP = 8.0
HAND_OUT = 27.0                     # 손잡이 꼬치가 드럼 앞면 밖으로 나온 길이
HAND_LEN = int(HOLE_DEP + HAND_OUT)  # 35
TIP_H = Z_FR + HAND_OUT             # 손잡이 꼬치 끝 57.75
FINGER_D, FINGER_LEN = 16.0, 15.0
R_HUB = 8.0
FW = 3.0                            # 굴대 구멍이 끝나는 앞 벽
PIN_R = 5.0                         # 받침 굴대 반지름(지름 10)
BORE_R = PIN_R + 0.2
SPOKE_W = 10.0                      # 손잡이 판 바퀴살 너비
WIN_R0, WIN_R1 = 14.0, 25.0         # 바퀴살 사이 창

# ── 받침(판 + 한 몸 굴대 + 한 몸 가는 끝 + 멈춤 턱 둘) ──
PEGS = ["H6", "N2"]                 # 받침 판 꼬치(대각선 두 구석)
PEG_XY = [K.hole(h) for h in PEGS]
R_PEGB = 8.0
AX_TIP = Z_FR - FW - 0.5            # 굴대(지름 10) 끝 27.25
TIP_D = round(K.SKEWER_D - 0.05, 3)  # 굴대 끝의 가는 끝(꼬치 굵기, 고리가 꼭 끼게)
RING_Z = (Z_FR + 0.3, Z_FR + 2.3)   # 가는 끝에 끼우는 얇은 고리
TIP_Z = RING_Z[1] + 2.0             # 가는 끝 끝(고리 앞으로 2 — 손잡이를 쥔 손가락이 위를 지날 때 12 mm 넘게 떨어지게)
FRONT_HOLE_R = TIP_D / 2 + 0.4      # 드럼 앞 벽 구멍
X_LUG = 15.5                        # 멈춤 턱 바깥면(드럼 가운데에서) — 막대 기둥 안쪽 면이 여기에 닿아 멈춤
LUG_W = 6.0                         # 멈춤 턱 가로 두께
LUG_Y = (ROPE_Y - 9.25, ROPE_Y - 1.75)                # 멈춤 턱 높이(끈 가닥 아랫면 36.5 보다 1 mm 아래)
LUG_Z1 = 19.5                       # 멈춤 턱 앞 끝(손잡이 판 뒷면 20.75 보다 1.25 뒤)
KNOT_NOTCH = (-120.0, -16.5, ROPE_Y - 3.75, ROPE_Y + 3.25)   # 받침 판에서 왼쪽 매듭이 지나는 곳을 비운 자리(x0, x1, y0, y1)

# ── 미끄럼 막대(조립 좌표, 막대 가운데가 x = 0 일 때) ──
S_MAX = 46.0                        # 막대가 가운데에서 한쪽으로 가는 거리(기둥이 멈춤 턱에 닿을 때)
A_IN = S_MAX + X_LUG                # 기둥 안쪽 면(막대 가운데에서) 61.5
BL = 6.5                            # 기둥 가로 길이
L_SLOT = 3.5                        # 기둥 안쪽 면에서 끼움 틈 가운데까지
SLOT_W = 2.0                        # 끈 홈 너비(끈 1.5)
SLIT_W = 1.0                        # 끼움 틈 너비(끈을 눌러 끼우면 조여 붙잡음)
LP = 5.0                            # 끼움 틈 길이(끈 홈에서 기둥 뒷면까지)
RF = 1.5                            # 끈이 꺾이는 모서리 둥글기
FRONT_WALL = 2.0
Y_B0 = BASE_TOP
T_BAR = 4.0
PK_FLOOR = ROPE_Y - ROPE_R          # 끈 홈 바닥 36.5
SLIT_FLOOR = PK_FLOOR - 1.5         # 끼움 틈 바닥(끈을 눌러 넣을 깊이)
Y_TOP = ROPE_Y + 5.0                # 기둥 위 42.25
PIN_X = 10.0                        # 안내 다리 핀 자리(바닥 J1: x −10, 바닥 L1: x +10)
PINS = ["바닥 J1", "바닥 L1"]
PIN_XS = (-PIN_X, PIN_X)
ZP = K.hole("바닥 J1")[1] - K.BOARD_FRONT   # 바닥 1줄의 앞뒤 자리 15
GUIDE_W = K.SKEWER_D + 0.6          # 막대 긴 홈 너비
GP_D = TIP_D                        # 안내 다리 핀 지름
C_SL = PIN_X + S_MAX + 1.0          # 긴 홈 끝 반원 가운데(기둥이 멈춤 턱에 먼저 닿도록 1 mm 더 김)
Z_BAR = (STR_Z[0] - LP, max(STR_Z[1] + SLOT_W / 2 + FRONT_WALL, ZP + GUIDE_W / 2 + 2.2))   # 막대 앞뒤 범위(긴 홈 앞 살 2.2)
BR_Y = (Y_B0 + T_BAR + 0.4, Y_B0 + T_BAR + 2.4)   # 안내 다리 덮개(막대 윗면에서 0.4 띄움)
BR_X = PIN_X + GP_D / 2 + 2.0       # 덮개 가로 반 길이
BR_Z = (ZP - GUIDE_W / 2 - 1.6, ZP + GUIDE_W / 2 + 1.6)
KNOT_D = 4.0

# ── 끈·힘 ──
KNOT = 50.0                         # 매듭 하나에 쓰는 끈
MU, MU_BAD = 0.3, 0.5
T_TIE = 0.3                         # 학생이 손가락으로 「살짝」 당겨 끼운 끈의 당김(작게 잡음, 뉴턴)
T_TIE_MAX = 5.0                     # 아주 세게 당겨 끼운 경우(크게 잡음)
CORD_BREAK = 40.0                   # 지름 1.5 mm 면실 끈이 끊어지는 힘(낮게 잡음)
KNOT_EFF, BEND_EFF = 0.5, 0.8       # 매듭·꺾인 곳에서 끈이 약해지는 비율
PLA, FILL = 1.24, 0.55
SIG_LAYER = 10.0                    # 층 사이 허용(메가파스칼)
SIG_SK = 35.0
HAND_N = 10.0
PEG_PULL = 15.0                     # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(뉴턴)
MU_LOCK_MIN = 1.4 * 0.5

PHI_MAX = S_MAX / RC                # 막대가 멈추는 드럼 각(라디안) 3.61
PHIS = sorted(set([round(math.degrees(PHI_MAX) * k / 8, 3) for k in range(-8, 9)] + [round(math.degrees(PHI_MAX) * f, 3) for f in (-0.97, 0.97)]))
N_WRAP = 36


def x_of(phi_deg):
    """드럼 각(도, 반시계 +)이면 막대 변위(오른쪽 +)"""
    return RC * phi_deg * DEG


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def cylY(x, z, y0, y1, r, n=48):
    return mf.Manifold.cylinder(y1 - y0, r, r, n).rotate((-90.0, 0.0, 0.0)).translate((x, y0, z))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(map(float, p)) for p in pts]]), seg)


def prism_y(poly_xz, y0, y1):
    """평면(x, z) 모양을 y0 ~ y1 로 세운 입체(조립 좌표)"""
    p = affinity.scale(poly_xz, yfact=-1.0, origin=(0, 0))
    m = K.prism(p, 0.0, y1 - y0)
    return m.transform([[1, 0, 0, 0], [0, 0, 1, y0], [0, -1, 0, 0]])


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] - pad < q[k + 3] and q[k] - pad < p[k + 3] for k in range(3))


def ovl(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def gap(a, b, lim=40.0):
    return float(a.min_gap(b, lim)) if _bb_hit(a, b, lim) else lim


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def tube(pts, r=ROPE_R, seg=12):
    ball = lambda q: mf.Manifold.sphere(r, seg).translate(tuple(float(v) for v in q))
    m = None
    for a, b in zip(pts, pts[1:]):
        cap = mf.Manifold.batch_hull([ball(a), ball(b)])
        m = cap if m is None else m + cap
    return m


def sl_y(m, y):
    """조립 입체를 높이 y 에서 자른 평면 모양(x, z)"""
    sec = K.D.man_slice(m.rotate((90.0, 0.0, 0.0)), y)
    return affinity.scale(sec, yfact=-1.0, origin=(0, 0))


def mass_g(m, fill=FILL):
    return vol(m) / 1000 * PLA * fill


def _polys(g):
    return list(g.geoms) if hasattr(g, "geoms") else ([] if g.is_empty else [g])


# ═════════════════ 드럼(한 몸: 손잡이 판 + 통 + 뒤 턱 + 돋음) ═════════════════
def spokes2d():
    return unary_union([LineString([(0, 0), (40 * math.cos((HAND_ANG + 90 * k) * DEG), 40 * math.sin((HAND_ANG + 90 * k) * DEG))]).buffer(SPOKE_W / 2, cap_style=2) for k in range(4)])


def window2d():
    ring = Point(0, 0).buffer(WIN_R1, 96).difference(Point(0, 0).buffer(WIN_R0, 96))
    return ring.difference(spokes2d())


def hand_hole_xy():
    return R_C * math.cos(HAND_ANG * DEG), R_C * math.sin(HAND_ANG * DEG)


@lru_cache(None)
def drum_local():
    zb = Z_FR - Z_RE                 # 출력 좌표에서 통이 끝나는(비탈이 시작하는) 높이 19.25
    zr = Z_FR - Z_RF                 # 비탈 끝(턱 테 시작) 22.25
    zt = Z_FR - Z_RR                 # 턱 테 윗면 23.45
    pts = [(0.0, 0.0), (R_PLT, 0.0), (R_PLT, T_F), (R_D, T_F), (R_D, zb), (R_FL, zr), (R_FL, zt), (R_HUB, zt), (R_HUB, LD), (0.0, LD)]
    m = rev(pts, 160)
    m -= K.prism(window2d(), -1.0, T_F + 1.0)
    m -= cyl(BORE_R, FW, LD + 1.0, n=96) + cyl(FRONT_HOLE_R, -1.0, FW + 1.0, n=48)
    hx, hy = hand_hole_xy()
    m -= K.prism(K.fit_hole(hx, hy), -1.0, HOLE_DEP)
    return m


def drum_print():
    return _place(drum_local())


@lru_cache(None)
def drum_asm(phi_deg=0.0):
    """조립 좌표: 출력 입체를 y 축으로 180도 돌려(앞뒤 뒤집기) 축 자리에 놓고 phi 만큼(반시계) 돌림"""
    return drum_local().rotate((0.0, 180.0, 0.0)).rotate((0.0, 0.0, phi_deg)).translate((CX, CY, Z_FR))


def hand_xy(phi_deg):
    a = (HAND_ANG + phi_deg) * DEG
    return CX + R_C * math.cos(a), CY + R_C * math.sin(a)


@lru_cache(None)
def hand_solid(phi_deg=0.0):
    hx, hy = hand_xy(phi_deg)
    return cyl(K.SKEWER_D / 2, Z_FR - HOLE_DEP, TIP_H, hx, hy, 32)


# ═════════════════ 받침 ═════════════════
def lug2d(side):
    """멈춤 턱(평면 x–y). side −1 = 왼쪽, +1 = 오른쪽"""
    x0, x1 = sorted((side * X_LUG, side * (X_LUG - LUG_W)))
    return box(CX + x0, LUG_Y[0], CX + x1, LUG_Y[1])


def plate2d():
    xs = [x for x, _ in PEG_XY] + [CX]
    ys = [y for _, y in PEG_XY] + [CY]
    rect = box(min(xs) - R_PEGB + 6.0, min(ys) - R_PEGB + 6.0, max(xs) + R_PEGB - 6.0, max(ys) + R_PEGB - 6.0).buffer(6.0, 24)
    hull = unary_union([rect, lug2d(-1), lug2d(1)]).convex_hull     # 두 꼬치를 대각선 두 구석에 둔 넓은 판(어느 쪽으로 들려도 먼 꼬치가 길게 버팀)
    return hull.difference(box(KNOT_NOTCH[0], KNOT_NOTCH[2], KNOT_NOTCH[1], KNOT_NOTCH[3]))


@lru_cache(None)
def bracket_asm():
    holes = unary_union([K.fit_hole(x, y) for x, y in PEG_XY])
    m = K.prism(plate2d().difference(holes), 0.0, T_PL)
    m += cyl(PIN_R, T_PL - 0.2, AX_TIP, CX, CY, 96) + cyl(TIP_D / 2, AX_TIP - 0.2, TIP_Z, CX, CY, 48)
    for s in (-1, 1):
        m += K.prism(lug2d(s), T_PL - 0.2, LUG_Z1)
    return m


def bracket_print():
    return _place(bracket_asm())


def ring_solid():
    return cyl(K.RING_OD / 2, RING_Z[0], RING_Z[1], CX, CY, 48) - cyl(K.RING_D / 2, RING_Z[0] - 1, RING_Z[1] + 1, CX, CY, 32)


# ═════════════════ 미끄럼 막대 ═════════════════
def post_geom(side):
    """끈 걸이 기둥(side −1 = 왼쪽 기둥(드럼이 +x 쪽), +1 = 오른쪽). 돌려줌: 몸통 평면, 홈 평면, 틈 평면, 둥근 모서리 자르기(평면 x–z), 끈 가닥 z, 틈 가운데 x, 꺾이는 모서리 둥글기 중심"""
    d = -side                                    # 드럼 쪽 방향(왼쪽 기둥 +1)
    zs = STR_Z[0] if side < 0 else STR_Z[1]
    x_in = side * A_IN
    x_out = x_in - d * BL
    x_c = x_in - d * L_SLOT
    body = box(min(x_in, x_out), zs - LP, max(x_in, x_out), zs + SLOT_W / 2 + FRONT_WALL)
    slot = box(min(x_in + d * 1.0, x_c), zs - SLOT_W / 2, max(x_in + d * 1.0, x_c), zs + SLOT_W / 2)
    slit = box(x_c - SLIT_W / 2, zs - LP - 1.0, x_c + SLIT_W / 2, zs + SLOT_W / 2)
    cx_, cz_ = x_c + d * SLIT_W / 2, zs - SLOT_W / 2           # 끈이 감겨 꺾이는 모서리
    fc = (cx_ + d * RF, cz_ - RF)
    sq = box(min(cx_, fc[0]), fc[1], max(cx_, fc[0]), cz_)
    fillet = sq.difference(Point(*fc).buffer(RF, 48))
    return dict(body=body, slot=slot, slit=slit, fillet=fillet, zs=zs, x_c=x_c, x_in=x_in, fc=fc, d=d)


@lru_cache(None)
def slider_base():
    m = bx(-(A_IN + BL), A_IN + BL, Y_B0, Y_B0 + T_BAR, Z_BAR[0], Z_BAR[1])
    for side in (-1, 1):
        g = post_geom(side)
        m += prism_y(g["body"], Y_B0, Y_TOP)
    for side in (-1, 1):
        g = post_geom(side)
        m -= prism_y(g["slot"], PK_FLOOR, Y_TOP + 1.0)
        m -= prism_y(g["slit"], SLIT_FLOOR, Y_TOP + 1.0)
        m -= prism_y(g["fillet"], SLIT_FLOOR, Y_TOP + 1.0)
    slot = LineString([(-C_SL, ZP), (C_SL, ZP)]).buffer(GUIDE_W / 2, 48)
    m -= prism_y(slot, Y_B0 - 1.0, Y_B0 + T_BAR + 1.0)
    return m


def slider_asm(xs=0.0):
    return slider_base().translate((xs, 0.0, 0.0))


def slider_print():
    return _place(slider_base().rotate((90.0, 0.0, 0.0)))


# ═════════════════ 안내 다리(핀 둘 + 덮개, 한 몸) ═════════════════
@lru_cache(None)
def bridge_asm():
    m = bx(-BR_X, BR_X, BR_Y[0], BR_Y[1], BR_Z[0], BR_Z[1])
    for xp in PIN_XS:
        m += cylY(xp, ZP, 0.0, BR_Y[0] + 0.2, GP_D / 2, 40)
    return m


def bridge_print():
    return _place(bridge_asm().rotate((90.0, 0.0, 0.0)).rotate((180.0, 0.0, 0.0)))


# ═════════════════ 끈 ═════════════════
def rope_pts(phi_deg, n=N_WRAP, walk=0.0):
    """끈 가운데 선(조립 좌표): 왼쪽 기둥 꺾이는 모서리 이면 끈 홈 이면 곧은 가닥 이면 드럼 맨 아래 이면 반시계로 한 바퀴(나선) 이면 곧은 가닥 이면 오른쪽 기둥.
    walk: 감긴 줄이 드럼 위에서 앞뒤로 밀린 양(기둥 쪽 끝은 그대로)"""
    xs = x_of(phi_deg)
    gL, gR = post_geom(-1), post_geom(1)
    yr = ROPE_Y + 0.02
    def start(g):
        return (g["fc"][0] + xs, yr, g["zs"] - 0.2)
    rr = RC / math.cos(math.pi / n)
    pts = [start(gL), (gL["x_in"] + xs, yr, gL["zs"])]
    for k in range(0, n + 1):
        a = (-90.0 + 360.0 * k / n) * DEG
        pts.append((CX + rr * math.cos(a), CY + rr * math.sin(a), STR_Z[0] + walk + PITCH * k / n))
    pts += [(gR["x_in"] + xs, yr, gR["zs"]), start(gR)]
    return pts


def knot_solid(phi_deg):
    xs = x_of(phi_deg)
    g = post_geom(-1)
    return mf.Manifold.sphere(KNOT_D / 2, 24).translate((g["x_c"] + xs, ROPE_Y, g["zs"] - LP - KNOT_D / 2))


@lru_cache(None)
def rope_solid(phi_deg, walk=0.0):
    return tube(rope_pts(phi_deg, walk=walk))


def path_len(pts):
    return sum(float(np.linalg.norm(np.subtract(b_, a_))) for a_, b_ in zip(pts, pts[1:]))


@lru_cache(None)
def rope_cut_cm():
    L = path_len(rope_pts(0.0, 360)) + 2 * (LP + 2.0)
    return int(math.ceil((L + KNOT + 100.0) / 50.0) * 5)       # 왼쪽 매듭 하나, 오른쪽은 잡아 당길 여유, 5 cm 단위


# ═════════════════ 고정된 것 ═════════════════
@lru_cache(None)
def statics():
    holes = None
    for x, y in PEG_XY:
        h = cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, x, y, 32)
        holes = h if holes is None else holes + h
    board = bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0) - holes
    bh = None
    for xp in PIN_XS:
        h = cylY(xp, ZP, -1.0, Y_B0 + 1.0, K.FIT_D / 2, 32)
        bh = h if bh is None else bh + h
    base = bx(K.BOARD_X[0] - 5, K.BOARD_X[1] + 5, 0.0, BASE_TOP, -33.0, 63.0) - bh
    out = [("받침", bracket_asm()), ("고리", ring_solid()), ("안내 다리", bridge_asm())]
    for h, (x, y) in zip(PEGS, PEG_XY):
        out.append((f"{h} 꼬치", cyl(K.SKEWER_D / 2, SK_P[1], SK_P[2], x, y, 32)))
    out += [("뒤판", board), ("바닥판", base)]
    return out


SK_P = (15, -8.0, 7.0)              # 받침 판 꼬치(길이, 뒤판 뒤 2 mm, 판 앞 1 mm)


def movers(phi):
    return [("드럼", drum_asm(phi)), ("손잡이 꼬치", hand_solid(phi)), ("막대", slider_asm(x_of(phi))), ("끈", rope_solid(phi)), ("매듭", knot_solid(phi))]


# ═════════════════ 막대 끼임(잠김) — 안내 다리 핀 둘과 긴 홈 ═════════════════
def _deliver(mu, Dv, Rv, contacts):
    """힘 D = 1 을 줄 때 막대가 내줄 수 있는 힘 R(0 이하면 끼임). contacts = [(u, v, n)]: 핀이 막대를 미는 곳(n = ±1 은 v 방향 힘의 부호).
    막대는 +u 로 가는 중이고 모든 접촉의 마찰은 같은 계수 mu. 서로 반대쪽 면의 접촉 둘을 골라 풀고 가장 많이 내주는 값을 돌려줌.
    식: (1) 1 − R − mu(N1 + N2) = 0, (2) n1 N1 + n2 N2 = 0, (3) −Dv + Rv R + Σ N_i (u_i n_i + mu v_i) = 0 (원점 둘레 돌림힘)"""
    best = None
    for i in range(len(contacts)):
        for j in range(i + 1, len(contacts)):
            (u1, v1, n1), (u2, v2, n2) = contacts[i], contacts[j]
            if n1 != -n2:
                continue
            S = u1 * n1 + u2 * n2 + mu * (v1 + v2)
            den = S - 2 * mu * Rv
            if abs(den) < 1e-12:
                continue
            N = (Dv - Rv) / den
            if N < 0:
                continue
            R = 1 - 2 * mu * N
            best = R if best is None else max(best, R)
    return best


def lock_mu(Dv, Rv, contacts):
    """막대가 끼기 시작하는 가장 작은 마찰 계수(20 까지 안 끼면 20)"""
    mus = np.concatenate([np.linspace(0.01, 3.0, 600), np.linspace(3.0, 20.0, 400)])
    prev = None
    for mu in mus:
        R = _deliver(mu, Dv, Rv, contacts)
        if R is not None and R <= 1e-9:
            lo, hi = (prev if prev is not None else mu), mu
            for _ in range(50):
                mid = (lo + hi) / 2
                Rm = _deliver(mid, Dv, Rv, contacts)
                if Rm is not None and Rm <= 1e-9:
                    hi = mid
                else:
                    lo = mid
            return hi
        prev = mu
    return 20.0


def guide_contacts(xs):
    """핀 둘이 긴 홈 벽에 닿는 곳(막대 기준 u = x − 막대 자리, v = z − 두 가닥 가운데)"""
    vp = ZP - ZR
    hw = GUIDE_W / 2
    out = []
    for xp in PIN_XS:
        u = xp - xs
        out += [(u, vp + hw, +1), (u, vp - hw, -1)]
    return out


def lock_all():
    worst = 20.0
    for xs in (-S_MAX, -20.0, 0.0, 20.0, S_MAX):
        c = guide_contacts(xs)
        worst = min(worst, lock_mu(STR_Z[0] - ZR, STR_Z[1] - ZR, c))
        cm = [(-u, v, n) for u, v, n in c]
        worst = min(worst, lock_mu(STR_Z[1] - ZR, STR_Z[0] - ZR, cm))
    return worst


def slider_weight():
    return mass_g(slider_base()) * 9.81e-3


def cap_ratio(mu, turns=1):
    return math.exp(mu * 2 * math.pi * turns)


def drive_need(mu_base, mu_guide, T0):
    """막대를 움직이는 데 드는 힘(뉴턴): 바닥판 마찰 + 두 가닥 당김이 만드는 비틂이 핀을 누르는 힘의 마찰"""
    W = slider_weight()
    N = T0 * (STR_Z[1] - STR_Z[0]) / (2 * PIN_X)
    return mu_base * W + 2 * mu_guide * N


# ═════════════════ 받침 꼬치가 뽑히는 힘 ═════════════════
def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(Polygon(poly).convex_hull.exterior.coords)[:-1]
    if not Polygon(pts).exterior.is_ccw:
        pts = pts[::-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(dd * dd for dd in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


def lug_contact(side):
    """막대 기둥이 멈춤 턱에 닿는 곳의 가운데(조립 좌표)"""
    zs = STR_Z[0] if side < 0 else STR_Z[1]
    z0, z1 = max(zs - LP, T_PL), min(zs + SLOT_W / 2 + FRONT_WALL, LUG_Z1)
    return (CX + side * X_LUG, LUG_Y[0], (z0 + z1) / 2)


def bracket_load_cases():
    """받침에 걸리는 힘 묶음: 손 10 뉴턴(6 방향 곱하기 손잡이 자리 8곳), 막대가 끝에 막혔을 때와 아닐 때.
    막혔을 때: 손이 드럼을 돌리는 돌림힘을 끈이 받아 드럼을 옆으로 당기고(끈 높이), 같은 힘이 막대 — 멈춤 턱으로 받침에 되돌아옴"""
    z_grip = TIP_H - FINGER_LEN / 2
    Wd = mass_g(drum_local()) * 9.81e-3
    dirs = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.707, 0.707, 0), (-0.707, 0.707, 0), (0.707, -0.707, 0), (-0.707, -0.707, 0)]
    out = []
    zr = (STR_Z[0] + STR_Z[1]) / 2
    for k in range(8):
        a = (HAND_ANG + 45.0 * k) * DEG
        gx, gy = CX + R_C * math.cos(a), CY + R_C * math.sin(a)
        for dv in dirs:
            F = np.array(dv, float) * HAND_N
            tau = (gx - CX) * F[1] - (gy - CY) * F[0]
            base = [((gx, gy, z_grip), tuple(F)), ((CX, CY, Z_D0 + LD / 2), (0.0, -Wd, 0.0))]
            out.append(("풀림", base))
            if abs(tau) > 1e-9:
                Fr = -tau / RC                     # 끈이 드럼 맨 아래를 x 로 당기는 힘
                side = -1 if Fr < 0 else 1         # 드럼이 왼쪽으로 당겨지면 왼쪽 가닥이 팽팽 — 막대는 오른쪽 끝, 왼쪽 기둥이 왼쪽 멈춤 턱에
                stall = base + [((CX, CY - RC, zr), (Fr, 0.0, 0.0)), (lug_contact(side), (-Fr, 0.0, 0.0))]
                out.append(("막힘", stall))
    return out


def peg_worst():
    worst = (0.0, "", "")
    for kind, loads in bracket_load_cases():
        T, e = peg_pull_multi(plate2d(), PEG_XY, loads)
        if T > worst[0]:
            worst = (T, e, kind)
    return worst


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="134-drum.stl", label="드럼(손잡이 판 + 통 + 뒤 턱(끈이 뒤로 벗어나지 않게 막는 둥근 테) + 뒤로 솟은 돋음, 한 몸)", count=1, make=drum_print,
         pose="손잡이 판 앞면(손잡이 구멍이 열린 면)을 바닥에 놓고 뽑아요. 뒤 턱 아랫면은 45도 비탈이라 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요"),
    dict(file="134-bracket.stl", label="받침(뒤판에 대는 넓은 판 + 지름 10 mm 굴대 + 고리를 끼우는 가는 끝 + 멈춤 턱 둘, 한 몸)", count=1, make=bracket_print,
         pose="판을 바닥에 놓고 굴대와 멈춤 턱이 위로 서게 뽑아요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요"),
    dict(file="134-slider.stl", label="미끄럼 막대(긴 막대 + 양 끝 끈 걸이 기둥 둘, 한 몸)", count=1, make=slider_print,
         pose="막대 바닥을 바닥에 놓고 기둥이 위로 서게 뽑아요"),
    dict(file="134-guide.stl", label="안내 다리(핀 둘 + 핀 둘을 이어 막대 위를 덮는 덮개, 한 몸)", count=1, make=bridge_print,
         pose="덮개를 바닥에 놓고 핀이 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=HAND_LEN, count=1, use=f"손잡이(드럼 손잡이 판 구멍에 꼭 끼움, {HOLE_DEP:g} mm 물림)", at=[]),
    dict(len=SK_P[0], count=len(PEGS), use="받침 판(뒤판 " + "·".join(PEGS) + ")", at=list(PEGS)),
]
RINGS = {2: 1, 4: 0}
BUY = [("끈(지름 1.5 mm 안팎의 면실 끈이에요. 나일론처럼 미끄러운 끈은 피해요)", f"{rope_cut_cm()} cm 1줄")]

CUT_TXT = ", ".join(f"{s['len']} mm {s['count']}개" for s in SKEWERS)
PEG_TXT = "·".join(PEGS)
PIN_TXT = "·".join(PINS)


def _turn_dist():
    return 2 * math.pi * RC


def build_guide():
    L = _turn_dist()
    turns = 2 * S_MAX / L
    return dict(
        principle="드럼은 가운데 축을 중심으로 제자리에서 도는 통이에요. 끈을 드럼 통에 한 바퀴 감고, 두 끝을 곧게 가는 막대의 두 기둥에 걸었어요. "
                  "드럼을 돌리면 끈이 한쪽에서는 감기고 다른 쪽에서는 풀려요. 그래서 막대가 끈에 끌려 곧게 가요. 이렇게 한 방향으로 고르게 도는 움직임이 일직선으로 가는 움직임으로 바뀌어요. "
                  f"끈이 드럼 위에서 미끄러지지 않으면, 드럼이 한 바퀴 돌 때 막대는 드럼 둘레만큼 가요. 끈 가운데로 잰 드럼 둘레는 약 {L:.0f} mm 예요. "
                  f"막대는 끝에서 끝까지 {2 * S_MAX:.0f} mm 를 가서, 드럼이 한 바퀴 넘게(약 {turns:.2f} 바퀴) 돌아요. "
                  "끈이 팽팽하면 끈이 드럼을 꽉 감싸 마찰(맞닿은 면이 서로 미끄러지지 않게 붙잡는 힘)이 생겨요. 그 마찰이 끈을 붙잡아 막대를 끌어요. "
                  "끈이 처지면 마찰이 약해져서 드럼만 헛돌아요(막대는 안 움직여요).",
        steps=[
            f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 끈은 {rope_cut_cm()} cm 로 잘라요(매듭 짓는 길이와 당겨 끼울 여유가 들어 있어요). 무대는 세워 둬요.",
            f"받침의 넓은 판을 뒤판 앞면에 대고, 판의 두 구멍을 {PEG_TXT} 구멍에 맞춰요. 굴대(판에서 앞으로 튀어나온 둥근 기둥)와 멈춤 턱 둘(굴대 아래 작은 네모 기둥)은 앞을 보게 해요. "
            f"{SK_P[0]} mm 꼬치 두 개를 뒤판 뒤에서 {PEG_TXT} 구멍에 꽂아요. 꼬치를 받침 판까지 꼭 끼우면 뒤로 2 mm 남아요.",
            f"미끄럼 막대를 바닥판 위에 놓아요. 끈 걸이 기둥이 위로 서고, 막대의 긴 홈이 바닥판의 J1 구멍과 L1 구멍 위에 오게 해요. "
            f"안내 다리의 두 핀을 위에서 긴 홈에 넣고, {PIN_TXT} 구멍에 끝까지 꼭 꽂아요. 덮개는 막대 위에 {BR_Y[0] - (Y_B0 + T_BAR):g} mm(종이 서너 장 두께) 떠 있어야 해요. 그래야 막대가 부드럽게 미끄러져요.",
            "드럼의 가운데 구멍을 받침 굴대에 끼워 끝까지 밀어요. 손잡이 구멍이 위로 오게 해요. "
            f"굴대 끝의 가는 끝이 드럼 앞의 작은 구멍으로 나와요. 거기에 얇은 고리(2 mm)를 끼워, 드럼 앞면과 종이 두세 장 두께({RING_Z[0] - Z_FR:.1f} mm 이상) 띄워요.",
            "끈 한쪽 끝을 왼쪽 기둥의 좁은 틈(직각으로 꺾인 가는 틈)에 뒤에서 앞으로 끼워요. 기둥 뒤로 나온 끝에 매듭을 지어요. 같은 매듭을 한 번 더 묶어 풀리지 않게 해요. "
            "끈을 위가 열린 홈에 눌러 넣고 드럼 쪽으로 빼요. 이때 막대는 가운데에 두어요.",
            "끈을 드럼 맨 아래에서 시작해 오른쪽으로 올라가 위·왼쪽을 지나 다시 맨 아래로 오게, 한 바퀴 감아요(앞에서 보아 시계 반대 방향이에요). "
            "감은 끈은 손잡이 쪽으로 조금 비껴서, 두 가닥이 겹치지 않게 해요. "
            "오른쪽 기둥의 홈에 끈을 눌러 넣어요. 끈 끝을 손가락으로 살짝 당겨 처지지 않게 하고, 좁은 틈에 꾹 눌러 끼워요. 틈 밖으로 나온 끈은 1 cm 만 두고 잘라요.",
            f"{HAND_LEN} mm 꼬치(손잡이)를 드럼 손잡이 판의 구멍에 앞에서 꽂아요. 구멍 바닥에 닿을 때까지({HOLE_DEP:g} mm) 밀어 넣어요.",
            f"손잡이를 천천히 돌려요. 막대 기둥이 멈춤 턱에 닿으면 멈추니, 그때는 반대로 돌려요. 막대를 한쪽 끝에 대고 그 자리에 연필로 표시해요. 손잡이를 꼭 한 바퀴 돌린 뒤 막대가 간 거리를 자로 재 봐요(약 {L:.0f} mm, 드럼 둘레와 같아요). "
            "끈이 처져서 드럼이 헛돌면, 오른쪽 기둥 틈에서 끈을 빼서 살짝 당겨 다시 끼워요.",
        ],
        ask=[f"드럼이 반 바퀴 돌면 막대는 얼마나 갈까요? 드럼 통의 지름을 두 배로 하면 한 바퀴에 막대가 가는 거리는 어떻게 바뀔까요?",
             "끈이 처지면 손잡이를 돌려도 막대가 안 움직여요. 끈을 한 바퀴 더 감으면 끈이 덜 미끄러질까요? 왜 그럴까요?"],
        simplify=[
            "책의 옛 판화 그림 속 끈은 양 끝이 그림 밖으로 잘려 있어요. 그대로는 한쪽으로만 풀려 나가서, 모델(책의 기계를 본뜬 3D 설계)처럼 끈 두 끝을 거는 미끄럼 막대를 보충했어요(판화에 없어요).",
            f"모델의 드럼 통은 지름 {2 * M_R:g} mm 라서, 무대 폭 안에서 드럼이 {math.degrees(2 * M_A):.0f}도(반 바퀴가 안 됨)만 돌았어요. 판화의 드럼 통은 지름이 감긴 밧줄 굵기의 약 "
            f"{2 * ENG_BAND[0] / (ENG_BAND[1] - ENG_BAND[0]):.0f}배예요. 여기서는 지름이 끈 굵기의 {2 * R_D / ROPE_D:.0f}배인 {2 * R_D:g} mm 로 줄여서, 드럼이 한 바퀴 넘게 돌게 했어요. "
            "책의 글(원문)도 줄을 「한 번 또는 여러 번」 감는다고 했어요. 끈을 한 바퀴 감는 것은 판화 그대로예요.",
            "모델의 막대는 레일 위를 가지만, 여기서는 막대를 바닥판 위에 얹어요. 바닥판 구멍(바닥 J1·L1)에 꽂은 안내 다리의 핀 둘이 막대의 긴 홈을 따라 안내해요. "
            "막대 기둥이 받침의 멈춤 턱에 닿으면 막대가 멈춰요(판화·모델에 없어요).",
            "드럼 가장자리의 걸림쇠 8개는 만들지 않았어요. 뒤쪽은 둥근 턱이, 앞쪽은 손잡이 판이 끈이 옆으로 벗어나지 않게 막아요. 굽은 바퀴살 4개는 손잡이 판의 곧은 살 4개로 바꿨어요. "
            f"손잡이는 모델에 없어서 보충했어요. 드럼 축은 모델 높이 90 mm 대신 {CY:g} mm 에 두었어요. 손잡이가 한 바퀴 넘게 돌아 아래를 지날 때도 손가락이 바닥판에 닿지 않는 높이예요. 끈 걸이 기둥이 짧아지는 높이이기도 해요. "
            "축은 받침과 한 몸인 굴대라서, 뒤판 구멍 위가 아니어도 돼요.",
            "끈 끝은 매듭 자리 대신 직각으로 꺾인 좁은 틈에 끼워요. 왼쪽은 틈 뒤에 매듭을 짓고, 오른쪽은 아무 때나 끈을 다시 당겨 끼울 수 있어요. 그래서 끈이 늘어나도 팽팽하게 고칠 수 있어요.",
        ],
        note="드럼은 손잡이 판 앞면을, 받침은 판을, 막대는 바닥을, 안내 다리는 덮개를 바닥에 놓고 뽑아요. 모두 서포트가 필요 없어요. "
             "받침 굴대에 손 힘이 걸리니 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
             "굴대의 가는 끝과 안내 다리 핀은 꼬치 굵기로 뽑아서, 고리와 바닥판 구멍에 꼭 끼여야 해요. 헐거우면 실 한 가닥을 감아 끼우고, 너무 빡빡하면 사포로 살짝 다듬어요.",
    )


GUIDE = build_guide()


# ═════════════════ 검사 ═════════════════
def _sec_r(m, z):
    sec = K.D.man_slice(m, z)
    p = max(_polys(sec), key=lambda q: q.area)
    return math.sqrt(Polygon(p.exterior).area / math.pi)


def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if not sec.contains(Point(*xy)) else 0.0


def stop_travel(side):
    """막대를 side 쪽(+1 오른쪽)으로 밀어 받침(멈춤 턱)에 실제로 닿는 변위를 입체로 찾음(겹침 0.01 세제곱 mm 넘기 직전)"""
    lo, hi = 0.0, S_MAX + 3.0
    for _ in range(30):
        mid = (lo + hi) / 2
        if ovl(slider_asm(side * mid), bracket_asm()) > 0.01:
            hi = mid
        else:
            lo = mid
    return lo


def overlap_scan():
    st = statics()
    bad, worst, cnt = [], 0.0, 0
    for phi in PHIS:
        mv = movers(phi)
        for i, (na, ma) in enumerate(mv):
            for nb, mb in mv[i + 1:]:
                if {na, nb} == {"끈", "매듭"}:
                    continue
                v = ovl(ma, mb)
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{phi:.0f}도 {na}·{nb} {v:.3f}")
            for sn, sm in st:
                v = ovl(ma, sm)
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{phi:.0f}도 {na}·{sn} {v:.3f}")
    return bad, worst, cnt


def rope_margins():
    """끈과 드럼(뒤 턱 비탈·손잡이 판), 끈과 받침(멈춤 턱)·안내 다리·고리 사이 가장 짧은 틈. 감긴 줄이 앞뒤로 ±WALK 밀린 자세까지"""
    out = {"드럼": (99.0, ""), "고정": (99.0, "")}
    for phi in (PHIS[0], PHIS[1], 0.0, PHIS[-2], PHIS[-1]):
        dr = drum_asm(phi)
        dr = (dr ^ bx(-40, 40, 0, 120, 0.0, Z_RE)) + (dr ^ bx(-40, 40, 0, 120, Z_PR, 40.0))     # 통 말고 뒤 턱(비탈 포함)과 손잡이 판
        for w in (-WALK, 0.0, WALK):
            rp = rope_solid(phi, w)
            gd = gap(rp, dr, 6.0)
            if gd < out["드럼"][0]:
                out["드럼"] = (gd, f"{phi:.0f}도, 밀림 {w:+g}")
            for sn, sm in statics():
                if sn in ("뒤판", "바닥판"):
                    continue
                g = gap(rp, sm, 6.0)
                if g < out["고정"][0]:
                    out["고정"] = (g, f"{sn}, {phi:.0f}도, 밀림 {w:+g}")
            v = ovl(rp, slider_asm(x_of(phi)))
            if v > 0.01:
                out["막대 겹침"] = (v, f"{phi:.0f}도, 밀림 {w:+g}")
    return out


def finger_L(phi):
    hx, hy = hand_xy(phi)
    return cyl(FINGER_D / 2, TIP_H - FINGER_LEN, TIP_H, hx, hy, 48)


def finger_scan():
    st = statics()
    dmin, where = 99.0, ""
    for phi in np.linspace(-math.degrees(PHI_MAX), math.degrees(PHI_MAX), 41):
        fg = finger_L(float(phi))
        for sn, sm in st:
            d = gap(fg, sm, 30.0)
            if d < dmin:
                dmin, where = d, f"{sn}({phi:.0f}도)"
        for nm_, mm in (("막대", slider_asm(x_of(phi))), ("끈", rope_solid(round(float(phi), 3)))):
            d = gap(fg, mm, 30.0)
            if d < dmin:
                dmin, where = d, f"{nm_}({phi:.0f}도)"
    return dmin, where


def tilt_scan():
    """드럼: 굴대 틈만큼 기울면서 앞뒤로 밀린 자세(뒤로는 돋음이 받침 판에, 앞으로는 앞면이 고리에 닿을 때까지) — 받침·멈춤 턱·고리·막대와 겹침"""
    ang = math.degrees(math.atan2(2 * (BORE_R * math.cos(math.pi / 96) - PIN_R), LD - FW))
    zc = Z_D0 + (LD - FW) / 2
    worst, where, npose = 0.0, "", 0
    st = [(nm, m) for nm, m in statics() if nm not in ("뒤판", "바닥판")]
    sa = math.sin(ang * DEG)
    for dz in (-(GAP_T - R_HUB * sa), (RING_Z[0] - Z_FR) - K.RING_OD / 2 * sa):
        for rx, ry in ((0, 0), (ang, 0), (-ang, 0), (0, ang), (0, -ang)):
            for phi in (PHIS[0], 0.0, PHIS[-1]):
                m = drum_asm(phi).translate((-CX, -CY, -zc)).rotate((rx, ry, 0.0)).translate((CX, CY, zc + dz))
                npose += 1
                for sn, sm in st + [("막대", slider_asm(x_of(phi)))]:
                    v = ovl(m, sm)
                    if v > worst:
                        worst, where = v, sn
    return ang, worst, where, npose


def yaw_scan():
    """막대: 긴 홈 틈 때문에 핀 둘 사이에서 비틀리고(최대 각) 앞뒤로 밀린 자세 — 드럼·받침·안내 다리와 겹침"""
    hw = (GUIDE_W - GP_D) / 2
    ang = math.degrees(math.atan(2 * hw / (2 * PIN_X)))
    worst, where, npose, dmin = 0.0, "", 0, 99.0
    others = [(nm, m) for nm, m in statics() if nm in ("받침", "고리", "안내 다리")]
    for xs in (-(S_MAX - 0.5), 0.0, S_MAX - 0.5):          # 멈춤 턱에 닿기 0.5 mm 전(닿은 뒤에는 멈춤 턱이 비틀림을 막음)
        phi = round(xs / RC / DEG, 3)
        dr = drum_asm(phi)
        for a_ in (-ang, 0.0, ang):
            for dzs in (-hw, 0.0, hw):
                if a_ and dzs:
                    continue
                m = slider_asm(xs).translate((0, 0, -ZP)).rotate((0.0, a_, 0.0)).translate((0, 0, ZP + dzs))
                npose += 1
                for sn, sm in [("드럼", dr)] + others:
                    v = ovl(m, sm)
                    if v > worst:
                        worst, where = v, sn
                    if sn != "안내 다리":
                        dmin = min(dmin, gap(m, sm, 5.0))
    return ang, worst, where, dmin, npose


def check():
    rows = []
    W = slider_weight()
    # 1. 자리
    holes_ok = all(K.name_of(x, y) == h for h, (x, y) in zip(PEGS, PEG_XY))
    pins_ok = all(abs(K.hole(h)[0] - xp) < 1e-9 and abs(K.hole(h)[1] - K.BOARD_FRONT - ZP) < 1e-9 for h, xp in zip(PINS, PIN_XS))
    pl = plate2d()
    inside = all(pl.contains(Point(x, y).buffer(K.FIT_D / 2 + 2.0)) for x, y in PEG_XY) and pl.contains(Point(CX, CY).buffer(PIN_R + 2.0))
    rows.append(K.row("자리: 받침 꼬치 둘이 뒤판 구멍 위, 안내 다리 핀 둘이 바닥판 구멍 위, 드럼 축(받침 굴대)이 받침 판 안", holes_ok and pins_ok and inside,
                      f"드럼 축 가운데 높이 {CY:g}(받침과 한 몸인 굴대라 구멍 위가 아니어도 돼요), 받침 판 꼬치 {PEG_TXT}(대각선 두 구석), 안내 다리 핀 {PIN_TXT}(뒤판 앞 {ZP:g} mm 줄). 판 둘레에서 구멍까지 살 2 mm 넘음"))
    # 2. 드럼 치수, 한 바퀴 거리, 실제로 막히는 곳까지의 행정
    r_big = _sec_r(drum_local(), Z_FR - ZR)
    r_fl = _sec_r(drum_local(), Z_FR - Z_RR - 0.5)
    rc_meas = r_big + ROPE_R
    dist = 2 * math.pi * rc_meas
    sR, sL = stop_travel(1), stop_travel(-1)
    stroke = sR + sL
    turns = stroke / dist
    ok2 = abs(r_big - R_D) < 0.05 and abs(r_fl - R_FL) < 0.05 and r_fl - (r_big + ROPE_D) >= 1.0 and turns >= 1.05 and abs(sR - S_MAX) < 0.2 and abs(sL - S_MAX) < 0.2
    rows.append(K.row("드럼 통·턱 지름을 입체를 잘라 재고, 막대를 밀어 멈춤 턱에 실제로 닿는 곳까지의 행정이 드럼 한 바퀴(줄 가운데 둘레) 넘음", ok2,
                      f"잘라 잰 통 지름 {2 * r_big:.2f}, 뒤 턱 지름 {2 * r_fl:.2f} mm(턱이 감긴 줄 윗면보다 {r_fl - r_big - ROPE_D:.1f} 높음). 줄 가운데 반지름 {rc_meas:.2f} 이면 한 바퀴 {dist:.1f} mm(학생 글 약 {_turn_dist():.0f}). "
                      f"막대를 입체로 밀어 본 멈춤: 오른쪽 {sR:.2f}, 왼쪽 {sL:.2f} mm, 끝에서 끝까지 {stroke:.1f} mm = 드럼 {math.degrees(stroke / rc_meas):.0f}도({turns:.2f} 바퀴). "
                      f"모델은 통 지름 {2 * M_R:g}, 드럼 {math.degrees(2 * M_A):.0f}도에 {M_STROKE:.0f} mm"))
    # 3. 끈 길과 입체
    sec = sl_y(slider_base(), ROPE_Y)
    ok3, notes3 = True, []
    for side in (-1, 1):
        g = post_geom(side)
        cord = box(min(g["x_in"], g["fc"][0]) + 0.3, g["zs"] - 0.2 - ROPE_R, max(g["x_in"], g["fc"][0]) - 0.3, g["zs"] + ROPE_R)
        a_cord = cord.intersection(sec).area
        slit_w = SLIT_W
        sl_sec = sl_y(slider_base(), SLIT_FLOOR + 0.5)
        probe = box(g["x_c"] - 0.45, g["zs"] - LP + 0.5, g["x_c"] + 0.45, g["zs"] - 1.5)
        open_ = probe.intersection(sl_sec).area < 1e-3
        ok3 &= a_cord < 0.01 and open_
        notes3.append(f"{'왼쪽' if side < 0 else '오른쪽'} 기둥: 끈 홈과 끈 단면 겹침 {a_cord:.4f}, 끼움 틈 {'열림' if open_ else '막힘'}")
    zlo = min(STR_Z) - ROPE_R - WALK
    zhi = max(STR_Z) + ROPE_R + WALK
    band_ok = zlo >= Z_RE + 0.3 and zhi <= Z_PR - 0.3 and PITCH >= ROPE_D + 1.0
    ok3 &= band_ok
    rows.append(K.row("끈 높이·앞뒤 자리가 기둥 홈과 드럼 통에 맞고, 감긴 두 가닥이 겹치지 않음(앞뒤 밀림까지)", ok3,
                      f"곧은 가닥 높이 {ROPE_Y:.2f}(홈 바닥 {PK_FLOOR:.2f} + 끈 반지름). " + "; ".join(notes3) + f". 감긴 한 바퀴의 두 끝이 앞뒤로 {PITCH:g} mm 떨어져 두 가닥 사이 틈 {PITCH - ROPE_D:.1f}. "
                      f"감긴 줄이 앞뒤로 {WALK:g} mm 밀려도 끈이 차지하는 앞뒤 범위 {zlo:.2f}~{zhi:.2f} 가 뒤 턱 비탈 끝 {Z_RE:g} 과 손잡이 판 뒷면 {Z_PR:g} 사이(턱에 올라타지 않음)"))
    # 4. 미끄러지지 않음
    lines4, ok4 = [], True
    for mu_r, mu_b in ((MU, MU_BAD), (MU_BAD, MU_BAD), (MU, MU)):
        cap = T_TIE * (cap_ratio(mu_r) - 1)
        need = drive_need(mu_b, mu_b, T_TIE)
        ok4 &= cap >= 5 * need
        lines4.append(f"끈 마찰 {mu_r:g}·바닥과 핀 마찰 {mu_b:g}: 더 줄 수 있는 힘 {cap:.2f}, 드는 힘 {need:.3f} 뉴턴({cap / need:.0f}배)")
    t_min = drive_need(MU_BAD, MU_BAD, 0.0) / (cap_ratio(MU) - 1)
    ok4 &= T_TIE >= 5 * t_min
    slack = 2.0
    rows.append(K.row(f"줄이 드럼 위에서 미끄러지지 않음(한 바퀴 감김): 끈 마찰 0.3·0.5, 손가락으로 살짝 당겨 끼운 당김 {T_TIE:g} 뉴턴에서 줄 수 있는 힘이 드는 힘의 5배 이상", ok4,
                      f"당기는 쪽 힘 나누기 늦추는 쪽 힘은 마찰 0.3 에서 최대 {cap_ratio(MU):.2f}배(e 의 마찰 계수 곱하기 2π 제곱), 0.5 에서 {cap_ratio(MU_BAD):.1f}배. 막대 무게 {W:.3f} 뉴턴({mass_g(slider_base()):.1f} g). "
                      + "; ".join(lines4) + f". 처지지만 않으면 {t_min:.3f} 뉴턴으로도 돼요. 끈이 늘어나 처지면 처진 길이만큼 헛돌아요(처짐 {slack:g} mm 면 방향을 바꿀 때 드럼 {math.degrees(slack / RC):.0f}도), "
                      "처짐이 보이면 오른쪽 기둥 틈에서 끈을 빼 다시 당겨 끼워요(학생 글 8단계)"))
    # 5. 안내 끼임·넘어짐
    lk = lock_all()
    a_half = A_IN + BL
    h_rope = ROPE_Y - Y_B0
    mu_tip = a_half / h_rope
    Fs = HAND_N * R_C / RC
    lift_arm = ROPE_Y - LUG_Y[0]
    F_hold = Fs * lift_arm / (2 * a_half - (A_IN - X_LUG) - BR_X)
    gap_br = BR_Y[0] - (Y_B0 + T_BAR)
    tilt_lift = gap_br * (2 * a_half) / (2 * a_half - (A_IN - X_LUG) - BR_X)
    rows.append(K.row(f"막대 안내: 잠기기 시작하는 마찰 계수 {MU_LOCK_MIN:.2f}(0.5 의 1.4배) 이상, 바닥판 위에서 넘어지지 않음, 끝에서 억지로 돌릴 때 들림을 안내 다리 덮개가 잡음",
                      lk >= MU_LOCK_MIN and mu_tip >= MU_LOCK_MIN and tilt_lift <= 1.0,
                      f"핀 둘 사이 {2 * PIN_X:g} mm, 두 가닥이 막대를 당기는 앞뒤 자리가 {PITCH:g} mm 어긋나 막대를 비틀려 해요. 막대 자리 5곳·가는 방향 둘에서 푼 잠기기 시작하는 마찰 계수 최소 {lk:.2f}. "
                      f"끈이 바닥 위 {h_rope:.1f} mm 에서 당겨 마찰 {mu_tip:.1f} 넘게 되어야 막대 끝이 들려요. 끝에서 억지로 돌리면 끈 힘 {Fs:.1f} 뉴턴이 멈춤 턱(아래 끝 높이 {LUG_Y[0]:g})보다 {lift_arm:.2f} mm 위에서 당겨 "
                      f"막대 한쪽이 들리려 하고, 덮개가 {F_hold:.2f} 뉴턴으로 눌러 잡아요(덮개와 막대 사이 {gap_br:g} mm 만큼 들리면 막대 끝이 {tilt_lift:.2f} mm 들림)"))
    # 6. 겹침
    bad, wv, cnt = overlap_scan()
    rows.append(K.row(f"부품 쌍마다 따로 겹침 0(드럼 각 {len(PHIS)}자세, 멈춤 직전 포함: 드럼·손잡이 꼬치·막대·끈·매듭끼리, 그리고 받침·고리·안내 다리·꼬치·뒤판·바닥판과)", not bad,
                      "; ".join(bad[:5]) if bad else f"{cnt}쌍, 겹친 부피 최대 {wv:.4f} 세제곱 mm"))
    # 7. 끈 쓸림
    mg = rope_margins()
    ok7 = mg["드럼"][0] >= 0.3 and mg["고정"][0] >= 0.5 and "막대 겹침" not in mg
    rows.append(K.row(f"끈이 드럼 턱·손잡이 판, 멈춤 턱·안내 다리·고리에 쓸리지 않고 기둥 홈 안에 있음(감긴 줄이 앞뒤로 {WALK:g} mm 밀림까지, 5자세)", ok7,
                      f"끈과 드럼 사이 가장 가까운 곳 {mg['드럼'][0]:.2f} mm({mg['드럼'][1]}, 통 위에 감긴 곳 말고), 끈과 고정 부품 {mg['고정'][0]:.2f} mm({mg['고정'][1]})"
                      + (f", 막대와 겹침 {mg['막대 겹침']}" if "막대 겹침" in mg else ", 막대 홈 벽과 겹침 없음")))
    # 8. 손잡이·손가락
    dmin, wf = finger_scan()
    hx, hy = hand_hole_xy()
    hole_r = _hole_r(drum_local(), 1.0, (hx, hy))
    ys = [hand_xy(p)[1] for p in np.linspace(-math.degrees(PHI_MAX), math.degrees(PHI_MAX), 41)]
    rows.append(K.row("손잡이: 손잡이 판에 8 mm 물림, 축에서 18 mm 이상, 꼬치 끝은 뒤판 앞 60 mm 이내, 손가락(지름 16 원기둥, 꼬치 끝 15 mm) 둘레 12 mm 이상(한 바퀴 넘게 41자세)",
                      HOLE_DEP >= 8 and R_C >= 18 and TIP_H <= 60 and dmin >= 12.0 * 1.1 and abs(hole_r - K.FIT_D / 2) < 0.06 and HAND_OUT - FINGER_LEN >= 12,
                      f"손잡이 꼬치 {HAND_LEN} mm 중 {HOLE_DEP:g} mm 가 구멍(지름 {2 * hole_r:.2f})에, 드럼 앞면 밖으로 {HAND_OUT:g} mm(드럼 앞면과 손가락 사이 {HAND_OUT - FINGER_LEN:g}), 축에서 {R_C:g} mm. 꼬치 끝 뒤판 앞 {TIP_H:.2f} mm. "
                      f"드럼이 한 바퀴 넘게 돌아 손잡이가 높이 {min(ys):.0f} ~ {max(ys):.0f} mm 를 다 지나요. 손가락 원기둥과 가장 가까운 것 {wf} {dmin:.1f} mm(뒤판·바닥판·받침·꼬치·고리·안내 다리·막대·끈)"))
    # 9. 손 10 뉴턴: 굴대 뿌리, 손잡이 꼬치, 받침 꼬치 뽑힘, 멈춤 턱
    z_grip = TIP_H - FINGER_LEN / 2
    Wd = mass_g(drum_local()) * 9.81e-3
    M_pin = HAND_N * (z_grip - T_PL) + Fs * (ZR - T_PL) + Wd * (Z_D0 + LD / 2 - T_PL)
    Z_pin = math.pi * (2 * PIN_R) ** 3 / 32
    s_pin = M_pin / Z_pin
    Z_sk = math.pi * K.SKEWER_D ** 3 / 32
    s_hand = HAND_N * (z_grip - Z_FR) / Z_sk
    T_peg, e_peg, k_peg = peg_worst()
    V_peg = HAND_N / len(PEGS)
    s_peg = V_peg * (T_PL / 2) / Z_sk
    lz = max(lug_contact(s)[2] for s in (-1, 1))
    M_lug = Fs * (LUG_Z1 - T_PL)                      # 닿는 곳을 멈춤 턱 앞 끝으로 잡음(가장 불리)
    Z_lug = (LUG_Y[1] - LUG_Y[0]) * LUG_W ** 2 / 6
    s_lug = M_lug / Z_lug
    ok9 = s_pin < SIG_LAYER / 1.1 and s_hand < SIG_SK / 1.1 and T_peg < PEG_PULL / 1.1 and s_peg < SIG_SK / 1.1 and s_lug < SIG_LAYER / 1.1
    rows.append(K.row(f"손 10 뉴턴(10 방향, 손잡이 자리 8곳, 막대가 끝에 막혔을 때와 아닐 때): 세워 뽑은 굴대 뿌리·멈춤 턱 층 사이 {SIG_LAYER / 1.1:.1f} 메가파스칼 아래, 받침 꼬치 하나가 뽑히는 힘 {PEG_PULL / 1.1:.1f} 뉴턴 아래, 꼬치 굽힘 {SIG_SK / 1.1:.0f} 아래", ok9,
                      f"쥐는 곳(받침 판 앞면에서 {z_grip - T_PL:.1f} mm)에 10 뉴턴 + 막혔을 때 끈 힘 {Fs:.1f} 뉴턴(드럼 통 높이 {ZR - T_PL:.1f} mm) + 드럼 무게 {Wd:.2f}: 굴대 뿌리(지름 {2 * PIN_R:g}, 속이 꽉 참) 굽힘 {M_pin:.0f} 뉴턴 mm, {s_pin:.1f} 메가파스칼. "
                      f"손잡이 꼬치 굽힘 {s_hand:.1f}. 받침 꼬치 둘은 뽑히는 힘만 버티고, 판 둘레 어느 변으로 들려도 가장 많이 받는 꼬치가 {T_peg:.1f} 뉴턴({k_peg}, 기준 {PEG_PULL:g} 뉴턴 나누기 1.1) — "
                      f"막혔을 때는 끈이 드럼을 당기는 힘과 막대가 멈춤 턱을 미는 힘이 받침 안에서 서로 지워져요. 받침 꼬치 옆 힘 굽힘 {s_peg:.1f}. 멈춤 턱(가로 {LUG_W:g}, 높이 {LUG_Y[1] - LUG_Y[0]:g}, 세워 뽑음) 뿌리 {s_lug:.1f} 메가파스칼(닿는 곳을 턱 앞 끝으로 잡음)"))
    # 10. 끝에서 억지로 — 끈·매듭·기둥
    T_force = Fs + T_TIE_MAX
    T_knot = T_force / math.exp(MU * math.pi / 2)
    blk = [p_ for p_ in _polys(sl_y(slider_base(), Y_B0 + T_BAR + 0.5)) if p_.area > 5.0]
    tx = min(p_.bounds[2] - p_.bounds[0] for p_ in blk)
    bz = min(p_.bounds[3] - p_.bounds[1] for p_ in blk)
    arm = ROPE_Y - (Y_B0 + T_BAR)
    M_post = max(T_TIE_MAX * arm, T_force * arm - Fs * (LUG_Y[0] - (Y_B0 + T_BAR)))
    s_post = M_post / (bz * tx ** 2 / 6)
    ok10 = T_force * 1.2 <= CORD_BREAK * BEND_EFF and T_knot * 1.2 <= CORD_BREAK * KNOT_EFF and s_post < SIG_LAYER / 1.1
    rows.append(K.row("막대가 끝에 막힌 채 손으로 억지로 돌려도(10 뉴턴, 끈을 아주 세게 맸어도): 끈·꺾인 곳·매듭·기둥이 견딤", ok10,
                      f"손 돌림힘 {HAND_N * R_C:.0f} 뉴턴 mm 를 끈이 반지름 {RC:g} mm 로 받아 두 가닥 힘 차 {Fs:.1f} 뉴턴, 세게 맨 당김 {T_TIE_MAX:g} 뉴턴을 더해 팽팽한 가닥 {T_force:.1f}. "
                      f"끈은 약 {CORD_BREAK:g} 뉴턴에서 끊어지고 꺾인 곳에서 {BEND_EFF * 100:.0f}퍼센트({CORD_BREAK * BEND_EFF:g}). 왼쪽 매듭은 직각으로 꺾인 틈의 마찰(0.3)을 지나 {T_knot:.1f} 뉴턴만 받아요(매듭에서 {KNOT_EFF * 100:.0f}퍼센트, {CORD_BREAK * KNOT_EFF:g}). "
                      f"오른쪽은 끼운 끈이 이보다 먼저 틈에서 미끄러져 풀려요(그러면 다시 당겨 끼워요). 기둥 뿌리({tx:.1f} 곱하기 {bz:.1f} mm, 끈 높이까지 {arm:.1f}) 층 사이 굽힘 {s_post:.2f} 메가파스칼 — 막혔을 때는 멈춤 턱이 기둥을 끈 가까운 높이에서 받쳐요"))
    # 11. 기울기·놀음
    ang, tw, twh, npose = tilt_scan()
    yang, yw, ywh, ydmin, ypose = yaw_scan()
    rows.append(K.row("놀음: 드럼이 굴대 틈만큼 기울며 앞뒤로 밀려도, 막대가 긴 홈 틈만큼 비틀리거나 앞뒤로 밀려도 닿지 않음", tw <= 0.01 and yw <= 0.01,
                      f"드럼: 굴대 틈 한쪽 {BORE_R - PIN_R:g} mm, 얹힌 길이 {LD - FW:g} mm 라 {ang:.2f}도. 뒤로 돋음이 받침 판에, 앞으로 앞면이 고리에 닿는 데까지 민 {npose}자세 겹침 {tw:.4f}{'(' + twh + ')' if twh else ''}. "
                      f"막대: 홈 틈 한쪽 {(GUIDE_W - GP_D) / 2:.3f} mm, 핀 사이 {2 * PIN_X:g} mm 라 비틀림 {yang:.2f}도, {ypose}자세 겹침 {yw:.4f}{'(' + ywh + ')' if ywh else ''}, 드럼·받침과 가장 가까운 틈 {ydmin:.1f} mm"))
    # 12. 앞뒤 쌓기
    okz = abs(Z_D0 - T_PL - GAP_T) < 1e-9 and RING_Z[0] - Z_FR >= 0.3 - 1e-9 and TIP_Z - RING_Z[1] >= 2.0 - 1e-9 and AX_TIP < Z_FR - FW and SK_P[1] <= -K.BOARD_T - 2.0 + 1e-9 and SK_P[2] > T_PL \
        and BR_Y[0] - (Y_B0 + T_BAR) >= 0.3 and Z_BAR[0] - T_PL >= 0.5 and LUG_Z1 <= Z_PR - 1.0 and max(Z_BAR) <= Z_PR - 0.5
    rows.append(K.row("앞뒤·위아래 쌓기: 받침 판·드럼·고리, 가는 끝이 고리 밖으로 나옴, 막대·기둥이 받침 판과 손잡이 판 사이, 안내 다리 덮개 띄움", okz,
                      f"받침 판 0~{T_PL:g}, 드럼 돋음 {Z_D0:g}(틈 {GAP_T:g}), 뒤 턱 {Z_RR:g}~{Z_RE:g}, 손잡이 판 {Z_PR:g}~{Z_FR:g}, 굴대 끝 {AX_TIP:g}, 고리 {RING_Z[0]:g}~{RING_Z[1]:g}, 가는 끝 {TIP_Z:g}(고리 밖으로 {TIP_Z - RING_Z[1]:.1f}). "
                      f"막대·기둥 앞뒤 {Z_BAR[0]:g}~{Z_BAR[1]:g}(받침 판 앞 {Z_BAR[0] - T_PL:g}, 손잡이 판 뒤 {Z_PR - Z_BAR[1]:g}), 멈춤 턱 앞 끝 {LUG_Z1:g}. 받침 꼬치 {SK_P[1]:g}~{SK_P[2]:g}. 안내 다리 덮개 {BR_Y[0]:g}~{BR_Y[1]:g}(막대 윗면에서 {BR_Y[0] - Y_B0 - T_BAR:g} 띄움)"))
    # 13. 꼬치
    ok13 = all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and abs(SK_P[0] - (SK_P[2] - SK_P[1])) < 1e-9 and HAND_LEN % 5 == 0 and sum(s["count"] for s in SKEWERS) == 3
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상", ok13, f"손잡이 {HAND_LEN}, 받침 {SK_P[0]} 곱하기 {len(PEGS)} — 모두 {sum(s['count'] for s in SKEWERS)}개, 고리 {RINGS[2]}개"))
    # 14. 구멍 치수
    hr = {"굴대 구멍": (_hole_r(drum_local(), LD - 1.0, (0, 0)), BORE_R), "앞 벽 구멍": (_hole_r(drum_local(), 1.0, (0, 0)), FRONT_HOLE_R), "손잡이 구멍": (hole_r, K.FIT_D / 2)}
    _ps = K.D.man_slice(bracket_asm(), (T_PL + AX_TIP) / 2)
    _pp = [q for q in _polys(_ps) if q.contains(Point(CX, CY))][0]
    pin_r = math.sqrt(Polygon(_pp.exterior).area / math.pi)
    _ts = K.D.man_slice(bracket_asm(), (RING_Z[0] + TIP_Z) / 2)
    tip_r = math.sqrt(sum(q.area for q in _polys(_ts) if q.distance(Point(CX, CY)) < 1) / math.pi)
    gsec = sl_y(slider_base(), Y_B0 + T_BAR / 2)
    slot_w = None
    for p_ in _polys(gsec):
        for ring_ in p_.interiors:
            q = Polygon(ring_)
            if q.bounds[2] - q.bounds[0] > 50:
                slot_w = q.bounds[3] - q.bounds[1]
    _bs = sl_y(bridge_asm(), Y_B0 / 2)
    gp_r = [math.sqrt(q.area / math.pi) for q in _polys(_bs)]
    peg_h = [_hole_r(bracket_asm(), 3.0, xy) for xy in PEG_XY]
    ok14 = all(abs(a - b) < 0.06 for a, b in hr.values()) and abs(pin_r - PIN_R) < 0.05 and abs(tip_r - TIP_D / 2) < 0.05 and slot_w is not None and abs(slot_w - GUIDE_W) < 0.06 \
        and len(gp_r) == 2 and all(abs(r - GP_D / 2) < 0.05 for r in gp_r) and all(abs(r - K.FIT_D / 2) < 0.06 for r in peg_h)
    rows.append(K.row("구멍·굴대·가는 끝·핀·긴 홈 치수(부품을 잘라 잼)", ok14, ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items())
                      + f", 굴대 지름 {2 * pin_r:.2f}, 가는 끝 지름 {2 * tip_r:.2f}(고리 구멍 {K.RING_D:g}), 안내 다리 핀 지름 {', '.join(f'{2 * r:.2f}' for r in gp_r)}(바닥판 구멍 {K.FIT_D:g}), "
                      f"긴 홈 너비 {slot_w if slot_w is None else round(slot_w, 2)}, 받침 꼬치 구멍 {', '.join(f'{2 * r:.2f}' for r in peg_h)}"))
    # 15. 살 두께
    sl_p = lambda y_: K.D.man_slice(slider_print(), y_ - Y_B0)
    walls = {"드럼 손잡이 판(창·구멍)": K.min_wall(K.D.man_slice(drum_local(), 5.0)), "앞 벽": K.min_wall(K.D.man_slice(drum_local(), 1.5)),
             "통": K.min_wall(K.D.man_slice(drum_local(), Z_FR - ZR)), "뒤 턱": K.min_wall(K.D.man_slice(drum_local(), Z_FR - Z_RR - 0.5)), "돋음": K.min_wall(K.D.man_slice(drum_local(), LD - 0.3)),
             "받침 판": K.min_wall(K.D.man_slice(bracket_asm(), T_PL / 2)), "굴대·멈춤 턱": K.min_wall(K.D.man_slice(bracket_asm(), (LUG_Z1 + T_PL) / 2)),
             "막대": K.min_wall(sl_p(Y_B0 + T_BAR / 2)), "기둥(홈·틈 높이)": K.min_wall(sl_p(PK_FLOOR + 1.0)), "기둥 아래": K.min_wall(sl_p(Y_B0 + T_BAR + 1.0)),
             "안내 다리 덮개": BR_Y[1] - BR_Y[0], "막대 두께": T_BAR}
    walls = {k: v for k, v in walls.items() if v is not None}
    rows.append(K.row("살 두께 2 mm 이상", min(walls.values()) >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())))
    # 16. 출력
    rep, ok = [], True
    for p_ in PARTS:
        tm = K.to_mesh(p_["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > 0.3)].sum())
        ok &= a < 40.0
        rep.append(f"{p_['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면)", ok,
                      "넓이(제곱 mm): " + ", ".join(rep) + f". 드럼 손잡이 구멍 바닥(지름 {K.FIT_D:g} 다리 놓기, 약 {math.pi * (K.FIT_D / 2) ** 2:.0f})이 들어 있어요. 45도 비탈은 서포트 없이 뽑혀요"))
    wt = {p_["file"][4:-4]: _watertight(p_["make"]()) for p_ in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sz = []
    for p_ in PARTS:
        b = p_["make"]().bounding_box()
        sz.append((p_["file"][4:-4], max(b[3] - b[0], b[4] - b[1], b[5] - b[2]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z_) < 1e-6 for _, s, z_ in sz), ", ".join(f"{n_} {s:.0f}" for n_, s, _ in sz) + " mm"))
    # 17. 끈 길이
    Ls = [path_len(rope_pts(p_)) for p_ in PHIS]
    rows.append(K.row("끈 길이: 한쪽이 감기는 만큼 반대쪽이 풀려 두 기둥 사이 길이가 늘 같음", max(Ls) - min(Ls) < 1e-3,
                      f"두 기둥의 꺾이는 곳 사이 {Ls[0]:.1f} mm({len(PHIS)}자세 차이 {max(Ls) - min(Ls):.1e}). 틈 둘과 매듭 {KNOT:.0f} mm, 당겨 끼울 여유 100 mm 를 더해 {rope_cut_cm()} cm 를 잘라요"))
    # 18. 헛돎
    rows.append(K.row("헛도는 각: 끈이 팽팽하면 손잡이 각 그대로 막대가 따라옴(놀음은 핀과 긴 홈 틈뿐)", ok4 and (GUIDE_W - GP_D) / 2 <= 0.35,
                      f"끈 두 끝은 틈에 꽉 끼여 움직일 틈이 없고, 핀과 긴 홈 틈은 한쪽 {(GUIDE_W - GP_D) / 2:.3f} mm(막대 자리 오차 {GUIDE_W - GP_D:.2f} mm, 드럼 각으로 {math.degrees((GUIDE_W - GP_D) / RC):.1f}도). "
                      "끈이 처지면 처진 만큼 헛돌아요 — 학생 글에 다시 당겨 끼우는 법을 적었어요"))
    # 19. 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + p_["pose"] for p_ in PARTS] + [s["use"] for s in SKEWERS]
    syms = ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "MPa")
    badc = [t_ for t_ in syms + ("뉴턴", "라디안") if any(t_ in x for x in texts)]
    cut_ok = all(f"{s['len']} mm {s['count']}개" in GUIDE["steps"][0] for s in SKEWERS) and GUIDE["steps"][0].count(" mm ") == len(SKEWERS)
    sym_rows = [t_ for t_ in syms if any(t_ in (r[2] + r[0]) for r in rows)]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 자르기 글이 꼬치 목록과 같음, 단계 5~9개(검사 글 기호도)", not badc and cut_ok and 5 <= len(GUIDE["steps"]) <= 9 and not sym_rows,
                      ("기호 없음" if not badc else f"있음: {badc}") + f", 자르기 글 {'일치' if cut_ok else '다름'}, 단계 {len(GUIDE['steps'])}개" + (f", 검사 글 기호 {sym_rows}" if sym_rows else "")))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    return K.D.man_project(m)


def side_proj(m):
    """오른쪽에서 본 그림자: 가로 = 뒤판에서 앞으로(z), 세로 = 높이(y)"""
    return K.D.man_project(m.rotate((0.0, 90.0, 0.0)))


PHI_FIG = 60.0
ROPE_COL = "#8b5a2b"


def _rope_front(f, phi, sw=1.6):
    pts = rope_pts(phi, 72)
    f.polyline([(p[0], p[1]) for p in pts[:3]], ROPE_COL, sw)
    f.polyline([(p[0], p[1]) for p in pts[-3:]], ROPE_COL, sw)
    f.path(Point(CX, CY).buffer(RC).exterior.buffer(0.5), ROPE_COL, "none", 0, 0.9)


def draw_assembly():
    phi = PHI_FIG
    xs = x_of(phi)
    f = K.Fig(1120, 640)
    f.text(20, 28, f"{NO:03d} 드럼과 밧줄 — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, f"주황 빗금 = 출력 부품, 갈색 = 끈, 파란 글자 = 꼬치를 꽂는 구멍. 손잡이를 {phi:g}도 돌린 모습(막대가 오른쪽으로 {xs:.0f} mm 간 자리)", "s", "start", px=True)
    f.at(395, 520, 3.2)
    xa, ya, xb, yb = f.board(cols=("A", "U"), rows=(1, 9))
    f.path(box(xa - 10, 0, xb + 10, BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    f.path(front_proj(bracket_asm()), "#fde3c4", "#b45309", 1.0, 0.95)
    for h, (x, y) in zip(PEGS, PEG_XY):
        f.skewer_end(x, y, h, dy=-7.5)
    f.printed(front_proj(slider_asm(xs)), 0.85)
    f.printed(front_proj(bridge_asm()), 0.9)
    _rope_front(f, phi)
    f.printed(K.D.man_plan(drum_asm(phi)), 0.55)
    f.path(Point(CX, CY).buffer(K.RING_OD / 2).difference(Point(CX, CY).buffer(TIP_D / 2)), "#dbe3ec", "#64748b", 0.8)
    hx, hy = hand_xy(phi)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.4), "#c8a165", "#6b4f2a", 1.0)
    g = post_geom(-1)
    f.path(Point(g["x_c"] + xs, ROPE_Y + 0.5).buffer(KNOT_D / 2), "#a16207", "#5b3a1b", 0.8)
    f.arc_arrow(CX, CY, R_PLT + 4.0, 30.0, 130.0)
    f.line(-S_MAX, -5.0, S_MAX, -5.0, "dim", True, True)
    f.text(0, -10.5, f"막대 기둥이 가는 길 {2 * S_MAX:g} mm(드럼 {math.degrees(2 * PHI_MAX):.0f}도)", "s")
    f.label(hx, hy + 2, hx - 30, 104, "손잡이 꼬치(드럼 앞에 꽂음)", "end")
    f.label(CX - 26, CY + 6, -100, 92, "드럼(손잡이 판 + 통)", "start")
    f.label(CX + 3, CY + 3, 40, 100, "고리(굴대 끝)", "start")
    f.label(PEG_XY[1][0] + 6, PEG_XY[1][1] - 4, 62, 66, "받침 판(뒤판에 댐)", "start")
    f.label(-X_LUG + 2, LUG_Y[0] + 1, -64, 24, "멈춤 턱", "end")
    f.label(xs - A_IN - BL / 2, Y_TOP, -104, 62, "끈 걸이 기둥(왼쪽, 매듭)", "start")
    f.label(xs + A_IN + BL / 2, Y_TOP, 58, 56, "끈 걸이 기둥(오른쪽, 끼움 틈)", "start")
    f.label(-40, ROPE_Y, -90, 48, "끈(곧은 가닥)", "start")
    f.label(BR_X - 2, BR_Y[1], 24, 13.5, "안내 다리", "start")
    # 오른쪽에서 본 모습
    f.text(760, 96, "오른쪽에서 본 모습(왼쪽이 뒤판, 오른쪽이 앞)", "t", "start", px=True)
    f.at(850, 520, 3.2)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, 112), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-33, 0, 63, BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    f.path(side_proj(bracket_asm()), "#fde3c4", "#b45309", 1.0, 0.95)
    f.printed(side_proj(slider_asm(xs)), 0.85)
    f.printed(side_proj(bridge_asm()), 0.9)
    f.printed(side_proj(drum_asm(phi)), 0.7)
    f.path(side_proj(hand_solid(phi)), "#c8a165", "#6b4f2a", 0.8)
    f.path(side_proj(ring_solid()), "#dbe3ec", "#64748b", 0.8)
    pts = rope_pts(phi, 72)
    f.polyline([(p[2], p[1]) for p in pts], ROPE_COL, 1.2)
    f.text(-K.BOARD_T / 2, 116, "뒤판", "s")
    f.label(Z_FR, CY + 18, 44, 104, "드럼", "start")
    f.label(TIP_H - 3, hy, 46, 82, "손잡이 꼬치", "start")
    f.label(Z_FR + 1.5, CY, 46, 62, "고리", "start")
    f.label(T_PL / 2, 74, -2, 104, "받침 판", "end")
    f.label(T_PL + 4, LUG_Y[0] + 2, -4, 18, "멈춤 턱", "end")
    f.label(Z_BAR[1], Y_TOP - 4, 46, 40, "끈 걸이 기둥", "start")
    f.label(Z_BAR[1], Y_B0 + 2, 46, 22, "막대(바닥판 위)", "start")
    K.notes(f, 600, [f"● 손잡이를 돌리면 끈이 드럼에서 감기고 풀리며 막대가 곧게 가요. 드럼 한 바퀴에 약 {_turn_dist():.0f} mm, 끝에서 끝까지 {2 * S_MAX:g} mm 라 한 바퀴를 직접 재 볼 수 있어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 드럼과 밧줄 조립 그림")


def _axial_profile():
    zb, zr, zt = Z_FR - Z_RE, Z_FR - Z_RF, Z_FR - Z_RR
    pr = Polygon([(0, 0), (0, R_PLT), (T_F, R_PLT), (T_F, R_D), (zb, R_D), (zr, R_FL), (zt, R_FL), (zt, R_HUB), (LD, R_HUB), (LD, 0)])
    pr = pr.difference(box(FW, 0, LD + 1, BORE_R)).difference(box(-1, 0, FW + 1, FRONT_HOLE_R))
    return unary_union([pr, affinity.scale(pr, yfact=-1, origin=(0, 0))])


def draw_parts():
    C = K.D.C
    g = K.Fig(1120, 1100)
    g.text(20, 28, f"{NO:03d} 드럼과 밧줄 — 뽑을 부품 4가지와 치수(mm)", "h", "start", px=True)
    # 드럼 옆 단면
    g.text(30, 62, "드럼 옆 단면(왼쪽이 손잡이 판 앞면)", "t", "start", px=True)
    g.at(70, 205, 3.4)
    g.printed(_axial_profile(), 0.9)
    g.dimension(0, R_PLT + 5, LD, R_PLT + 5, f"길이 {LD:g}", (0, -8))
    g.dimension(-4, -R_PLT, -4, R_PLT, f"{2 * R_PLT:g}", (-16, 4))
    for k_, t_ in enumerate((f"왼쪽 두꺼운 부분: 손잡이 판(두께 {T_F:g}, 지름 {2 * R_PLT:g}, 창 4개)",
                             f"가운데: 통(지름 {2 * R_D:g}) — 끈을 한 바퀴 감는 곳",
                             f"오른쪽: 뒤 턱(지름 {2 * R_FL:g}, 아래가 45도 비탈)과 돋음(지름 {2 * R_HUB:g})",
                             f"굴대 구멍 지름 {2 * BORE_R:.1f}, 앞 벽 {FW:g} 의 작은 구멍 지름 {2 * FRONT_HOLE_R:.1f}",
                             f"끈 자리(손잡이 판과 뒤 턱 비탈 사이) 폭 {Z_PR - Z_RE:g}")):
        g.text(200, 112 + 24 * k_, t_, "s", "start", px=True)
    # 손잡이 판 앞모습
    g.text(740, 62, "드럼 손잡이 판(앞에서 본 모습)", "t", "start", px=True)
    g.at(900, 205, 3.0)
    face = K.D.man_plan(drum_local().rotate((0.0, 180.0, 0.0)))
    g.printed(face, 1.0)
    hx, hy = hand_hole_xy()
    g.path(K.fit_hole(hx, hy), "#ffffff", C["part_s"], 0.8)
    g.label(hx + 3, hy, 34, 40, "손잡이 구멍", "start")
    g.text(0, -R_PLT - 9, f"손잡이 구멍은 축에서 {R_C:g}", "s")
    # 받침
    g.text(30, 330, "받침(앞에서 본 모습)", "t", "start", px=True)
    g.at(250, 470, 2.9)
    br = affinity.translate(front_proj(bracket_asm()), -CX, -CY)
    g.printed(br, 1.0)
    for x, y in PEG_XY:
        g.path(Point(x - CX, y - CY).buffer(K.FIT_D / 2), "#ffffff", C["part_s"], 0.8)
    g.dimension(PEG_XY[0][0] - CX, -36, PEG_XY[1][0] - CX, -36, f"꼬치 구멍 사이 가로 {PEG_XY[1][0] - PEG_XY[0][0]:g}", (0, 12))
    g.label(KNOT_NOTCH[1] - 4, ROPE_Y - CY, -58, 34, "매듭이 지나는 홈", "start")
    g.text(30, 612, f"판 두께 {T_PL:g}, 굴대 지름 {2 * PIN_R:g}, 가는 끝 지름 {TIP_D:.2f}(꼬치 굵기, 고리를 끼워요). 멈춤 턱 둘은 판 앞쪽 아래에 있어요(옆모습)", "s", "start", px=True)
    g.text(520, 330, "받침(옆모습)", "t", "start", px=True)
    g.at(560, 470, 2.9)
    g.printed(affinity.translate(side_proj(bracket_asm()), 0, -CY), 1.0)
    g.dimension(0, 32, T_PL, 32, f"판 {T_PL:g}", (0, -8))
    g.dimension(0, -34, TIP_Z, -34, f"가는 끝까지 {TIP_Z:.1f}", (0, 12))
    g.label(AX_TIP - 3, PIN_R, 50, 22, f"굴대(지름 {2 * PIN_R:g})", "start")
    g.label(TIP_Z - 1, 1.5, 50, 6, "가는 끝", "start")
    g.label(LUG_Z1 - 2, LUG_Y[0] - CY + 2, 50, -18, f"멈춤 턱(앞으로 {LUG_Z1:g})", "start")
    # 미끄럼 막대 위
    g.text(30, 645, "미끄럼 막대(위에서 본 모습, 위쪽이 뒤판 쪽)", "t", "start", px=True)
    g.at(540, 720, 3.7)
    flip = lambda q: affinity.scale(affinity.translate(q, 0, -ZR), yfact=-1, origin=(0, 0))
    ends = unary_union([box(-A_IN - BL - 5, -50, -A_IN + 0.01, 50), box(A_IN - 0.01, -50, A_IN + BL + 5, 50)])
    bar_sec = sl_y(slider_base(), Y_B0 + T_BAR / 2).difference(ends)
    top_sec = sl_y(slider_base(), Y_TOP - 0.5)
    g.printed(flip(unary_union([bar_sec, top_sec])), 1.0)
    g.dimension(-A_IN, 13, A_IN, 13, f"두 기둥 안쪽 면 사이 {2 * A_IN:g}", (0, -6))
    g.dimension(-C_SL, -12.5, C_SL, -12.5, f"긴 홈 끝 반원 가운데 사이 {2 * C_SL:g}(홈 너비 {GUIDE_W:.1f})", (0, 12))
    # 오른쪽 기둥 크게
    g.text(880, 645, "오른쪽 기둥 위(크게)", "t", "start", px=True)
    g.at(960, 730, 8.0)
    gR = post_geom(1)
    det = affinity.translate(flip(top_sec.intersection(box(A_IN - 1, -50, A_IN + BL + 5, 50))), -A_IN - BL / 2, 0)
    g.printed(det, 1.0)
    g.label(gR["x_in"] - A_IN - BL / 2 + 0.6, -(gR["zs"] - ZR), -9, 8, "끈 홈", "end")
    g.label(gR["x_c"] - A_IN - BL / 2, -(gR["zs"] - LP / 2 - ZR), 9, -9, "끼움 틈", "start")
    g.text(30, 805, f"양 끝 기둥: 위가 열린 끈 홈(너비 {SLOT_W:g})이 직각으로 꺾여 좁은 끼움 틈(너비 {SLIT_W:g})으로 이어져요. 꺾이는 모서리는 둥글어요.", "s", "start", px=True)
    # 막대 앞모습
    g.text(30, 840, "미끄럼 막대(앞에서 본 모습)", "t", "start", px=True)
    g.at(540, 1000, 3.7)
    g.printed(front_proj(slider_base()), 1.0)
    g.dimension(-A_IN - BL - 6, Y_B0, -A_IN - BL - 6, Y_TOP, f"{Y_TOP - Y_B0:g}", (-12, 4))
    g.dimension(A_IN + BL + 6, Y_B0, A_IN + BL + 6, Y_B0 + T_BAR, f"막대 {T_BAR:g}", (18, 4))
    # 안내 다리
    g.text(860, 880, "안내 다리(앞에서 본 모습)", "t", "start", px=True)
    g.at(970, 1000, 3.7)
    g.printed(front_proj(bridge_asm()), 1.0)
    g.dimension(-PIN_X, -4, PIN_X, -4, f"핀 사이 {2 * PIN_X:g}", (0, 12))
    g.text(0, BR_Y[1] + 4, f"핀 지름 {GP_D:.2f}", "s")
    lines = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 — 받침 굴대의 가는 끝.   끈: 지름 1.5 mm 면실 {rope_cut_cm()} cm 1줄.   뽑을 부품: 드럼, 받침, 미끄럼 막대, 안내 다리 1개씩"]
    K.notes(g, 1080, lines)
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 드럼과 밧줄 부품 그림")


def draw_steps():
    phi = 0.0
    base = box(K.BOARD_X[0] - 5, 0.0, K.BOARD_X[1] + 5, BASE_TOP)            # 바닥판(무대 — 「이미 있는 것」 색으로)
    br = front_proj(bracket_asm())
    sl = front_proj(slider_asm(0.0))
    bri = front_proj(bridge_asm())
    dr = K.D.man_plan(drum_asm(phi))
    ring = Point(CX, CY).buffer(K.RING_OD / 2).difference(Point(CX, CY).buffer(TIP_D / 2))
    pts = rope_pts(phi, 72)
    gL = post_geom(-1)
    knot = Point(gL["x_c"], ROPE_Y + 0.5).buffer(KNOT_D / 2)
    ropeL = unary_union([knot, LineString([(p[0], p[1]) for p in pts[:3]]).buffer(0.9)])
    wrap = Point(CX, CY).buffer(RC + 0.9).difference(Point(CX, CY).buffer(RC - 0.9))
    ropeR = LineString([(p[0], p[1]) for p in pts[-3:]]).buffer(0.9)
    hx, hy = hand_xy(phi)
    hand = Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.6)
    T = GUIDE["steps"]
    o0 = [base]
    steps = [
        dict(cap=T[0], old=o0),
        dict(cap=T[1], new=[br], old=o0, sk=list(PEGS)),
        dict(cap=T[2], new=[sl, bri], old=o0 + [br], sk_old=list(PEGS), text=[(0, 24.0, "바닥 J1·L1")]),
        dict(cap=T[3], new=[dr, ring], old=o0 + [br, sl, bri], sk_old=list(PEGS)),
        dict(cap=T[4], new=[ropeL], old=o0 + [br, sl, bri, dr, ring], sk_old=list(PEGS), text=[(gL["x_c"], Y_TOP + 5, "매듭")]),
        dict(cap=T[5], new=[wrap, ropeR], old=o0 + [br, sl, bri, dr, ring, ropeL], sk_old=list(PEGS), text=[(A_IN + BL / 2, Y_TOP + 5, "끼움 틈")]),
        dict(cap=T[6], new=[hand], old=o0 + [br, sl, bri, dr, ring, ropeL, wrap, ropeR], sk_old=list(PEGS)),
        dict(cap=T[7], old=o0 + [br, sl, bri, dr, ring, ropeL, wrap, ropeR, hand], sk_old=list(PEGS),
             arrows=[(-36.0, 26.0, 36.0, 26.0)], spin=[(CX, CY, R_PLT + 5.0, 30.0, 130.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 드럼과 밧줄 — 만드는 순서", steps, cols=("A", "U"), rows=(1, 8), per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 있는 것(맨 아래 띠는 바닥판), 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    st = {nm: m for nm, m in statics()}
    phi = 0.0
    path = rope_pts(phi, 72)
    gL = post_geom(-1)
    slit_L = tube([(gL["x_c"], ROPE_Y, gL["zs"] - LP - 0.5), (gL["x_c"], ROPE_Y, gL["zs"] - 0.5)], r=0.5, seg=10)
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.0),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="print", file="134-bracket.stl", solid=st["받침"])]
                 + [dict(kind="skewer", len=SK_P[0], at=h, solid=st[f"{h} 꼬치"]) for h in PEGS]),
            dict(text=T[2], add=[dict(kind="print", file="134-slider.stl", solid=slider_asm(0.0)),
                                  dict(kind="print", file="134-guide.stl", solid=bridge_asm())]),
            dict(text=T[3], add=[dict(kind="print", file="134-drum.stl", solid=drum_asm(phi)), dict(kind="ring", t=2, solid=ring_solid())]),
            dict(text=T[4], add=[dict(kind="buy", label=f"끈(지름 1.5 mm 면실) {rope_cut_cm()} cm: 왼쪽 기둥 틈과 매듭", solid=tube(path[:3], seg=12) + knot_solid(phi) + slit_L)]),
            dict(text=T[5], add=[dict(kind="buy", label="끈: 드럼에 한 바퀴 감고 오른쪽 기둥 틈에 끼움", solid=tube(path[2:], seg=12))]),
            dict(text=T[6], add=[dict(kind="skewer", len=HAND_LEN, at="손잡이", solid=hand_solid(phi))]),
            dict(text=T[7], add=[]),
        ])
