# 112 페르시아식 드릴 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m112.ts(키트 src/mm507/kit/k110.ts 의 K112·drill112), 설계표 docs/mm507-sheets/112.md 를 따라 만듦.
# 드릴 몸통에 아주 급한(한 바퀴에 40 mm 나아가는) 여러 줄 오른나사가 나 있고, 손으로 쥔 실패 꼴 너트를 위아래로 밀면 몸통이 번갈아 돈다(나사를 거꾸로 쓰는 것).
#   몸통 — 아래부터 날(뭉툭) + 네모 물림쇠 + 턱 + 급한 나사 + 위 굴대, 한 몸. 날 끝이 받침 나무 구멍 바닥의 작은 돌기에, 위 굴대 끝이 머리 속 돌기에 얹혀 세로축으로 돈다.
#   너트 — 손으로 쥐어 돌지 않게 잡는다(원본처럼 안내 없음). 아래 끝은 몸통의 턱, 위 끝은 머리 코(머리 아래로 내민 짧은 통)가 받는다.
#   머리 — 버섯 꼴, 돌지 않는다. 몸통 위 굴대가 머리 속 구멍에서 돈다. 머리 위 홈에 걸이의 혀가 들어가 돌지 못한다.
#   걸이 — 뒤판 위 끝을 앞뒤로 감싸 걸고(ㄷ자), 두 꼬치가 앞판·뒤판·뒤 날개를 꿰어 빠지지 않는다. 팔이 머리를 위에서 받는다.
#   받침 나무 — 바닥판 위에 놓고 바닥판 구멍 두 꼬치로 고정. 날이 들어가는 구멍.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 「축 좌표」: 몸통·너트·머리는 축이 z 인 로컬 좌표(높이 z = 조립 y 그대로)에서 만들고 세운다:
#   로컬 (x, y, z) → 조립 (x, z, ZC − y). 로컬 z 둘레로 +θ 돌림 = 위에서 보아 시계 반대 방향.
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

NO = 112
NAME = "페르시아식 드릴"
MODEL = "m112"

DEG = math.pi / 180
SQ2 = math.sqrt(2.0)

# ═════════════════ 3D 모델 치수(× 50 mm) ═════════════════
M_LEAD = 0.8 * K.UNIT            # 한 바퀴에 나아가는 거리 40
M_STARTS = 6
M_R_OUT = (0.075 + 0.02) * K.UNIT   # 나사 바깥 반지름 4.75
M_R_CORE = 0.075 * K.UNIT        # 골 반지름 3.75
M_AMP = 0.5 * K.UNIT             # 너트 진폭 25(한 번 훑기 50)
M_NUT_R, M_NUT_H = 0.29 * K.UNIT, 0.35 * K.UNIT   # 너트 테 반지름 14.5, 높이 17.5
M_ZC = (0.275 + 0.30) * K.UNIT   # 축이 뒤판 앞면에서 떨어진 거리 28.75
M_BIT_R = 0.05 * K.UNIT          # 날 반지름 2.5
M_PIN_R = 0.05 * K.UNIT          # 머리 속 핀 반지름 2.5

# ═════════════════ 나사(네 줄 오른나사) ═════════════════
LEAD = M_LEAD                    # 40: 너트를 40 mm 밀면 몸통 한 바퀴(모델과 같음)
STARTS = 4                       # 줄 수(모델 6) — 여섯 줄이면 산마루가 가늘어 층마다 2 mm 가 안 돼요
P = LEAD / STARTS                # 이웃 산 사이 10
HAND = 1                         # 오른나사(판화의 빗금 방향): 너트가 올라가면 몸통은 위에서 보아 시계 방향
R_OUT = M_R_OUT                  # 바깥 반지름 4.75(지름 9.5, 모델과 같음)
R_ROOT = 3.5                     # 골 반지름(모델 3.75 → 3.5: 너트와 물리는 깊이를 0.9 mm 로)
R_M = (R_OUT + R_ROOT) / 2
FLANK_H = 30.0                   # 옆면이 수평과 이루는 각(축 단면). 더 눕히면(네모에 가깝게) 마찰은 조금 줄지만 옆면이 나선 단면 점 사이(3°)에 들어가 모양이 거칠어져요
KF = 1.0 / math.tan(FLANK_H * DEG)
U_SHIFT = 0.62                   # 옆면 틈을 축 방향으로 잰 것(급한 나선이라 면에 수직인 실제 틈은 이것의 절반쯤 = 0.3)
C_R = 0.35                       # 산마루 ↔ 골 틈(반지름, 한쪽)
R_NUT_IN = R_ROOT + C_R          # 너트 산마루 반지름 3.85
R_NUT_OUT = R_OUT + C_R          # 너트 골 반지름 5.1
H_W = (P - 2 * U_SHIFT - 2 * (R_M - R_NUT_IN) / KF + 2 * (R_OUT - R_M) / KF) / 4   # 피치 반지름에서 산 반폭(나사·너트 산마루가 같게)
N_SEC = 240                      # 나선 단면 점 수(1.5°)
DEG_DIV = 3.0                    # 비틀어 밀 때 한 칸의 각

# ═════════════════ 자리·높이 ═════════════════
ZC = 49.0                        # 축이 뒤판 앞면에서 떨어진 거리(모델 28.75 에서 앞으로): 너트를 쥔 손(테 바깥 16 mm)이 뒤판에서 14 mm
Y_TIP = 16.0                     # 날 끝(받침 구멍 바닥 돌기 위)
BIT_R, BIT_L, BIT_CH = 4.0, 17.0, 0.6     # 날(지름 8, 길이 17 — 모델 길이 17), 끝 모따기
Y_BIT1 = Y_TIP + BIT_L           # 33
FER_AF, FER_L = 12.0, 10.0       # 네모 물림쇠(모델 맞변 12, 높이 10)
Y_FER1 = Y_BIT1 + FER_L          # 43
SHO_R = 5.5                      # 아래 턱(너트 아래 끝을 받음) 반지름
NUT_R, NUT_H = 19.0, 24.0        # 너트 테 반지름·높이(모델 14.5·17.5): 감싸 쥔 손이 머리 코·턱에서 13 mm 넘게, 너트가 덜 기울게 키움
WAIST_R = 13.0                   # 너트 허리(손가락이 걸리는 오목한 곳)
STROKE = 2 * M_AMP               # 한 번 훑기 50
SHO_L = 10.0                     # 턱 길이: 너트가 맨 아래일 때 손이 물림쇠 모서리에서 13 mm 넘게
Y_S = Y_FER1 + SHO_L             # 턱 윗면 = 나사 시작 51.5 = 너트 아랫면의 가장 낮은 자리
Y_N0 = Y_S + STROKE + NUT_H      # 머리 코 아랫면 122.5 = 너트 윗면의 가장 높은 자리
Y_T1 = Y_N0 - 1.0                # 나사 끝(코 아랫면보다 1 mm 아래)
PIN_R = 2.5                      # 위 굴대 반지름(지름 5 = 모델 핀 지름): 옆 힘이 굴대에 거는 마찰 반지름을 줄여 잘 돌게
PIN_TOP = Y_T1 + 14.5            # 위 굴대 끝 136
G_PLAY = 0.5                     # 몸통·머리가 위로 들릴 수 있는 틈(머리 갓 윗면 ↔ 걸이 팔)
YN_MID = (Y_S + NUT_H / 2 + Y_N0 - NUT_H / 2) / 2    # 너트 가운데 자리의 가운데 87(모델 1.74 × 50)
YN_LO, YN_HI = Y_S + NUT_H / 2, Y_N0 - NUT_H / 2      # 너트 가운데가 가는 끝 62 ~ 112

# 머리(버섯) — 아래부터 코(너트 위 멈춤) · 고리 · 벌어지는 목 · 갓
NOSE_R, NOSE_L = 5.0, 9.0        # 코(살 2.3) 길이 9: 너트가 맨 위일 때 손이 머리 코·고리에서 13 mm 넘게
COL_R, COL_H = 0.153 * K.UNIT, 0.09 * K.UNIT          # 고리 7.65, 4.5(모델)
NECK_H = 0.126 * K.UNIT                                # 6.3
CAP_R, CAP_H = 0.33 * K.UNIT, 7.7                      # 갓 16.5(모델), 높이 7.7(모델 7.65)
Y_C0 = Y_N0 + NOSE_L             # 고리 아랫면 129.5
Y_C1 = Y_C0 + COL_H              # 134
Y_K1 = Y_C1 + NECK_H             # 140.3 갓 아랫면
Y_HT = Y_K1 + CAP_H              # 갓 윗면 148
BORE_R = PIN_R + 0.2             # 머리 속 굴대 구멍(한쪽 0.2)
BUMP_H, BUMP_R0, BUMP_R1 = 1.2, 2.2, 1.0   # 받침 돌기(45° 원뿔, 끝은 지름 2 평면)
Y_BC = PIN_TOP + BUMP_H          # 머리 구멍 천장 137
BR_HW = 26.0                     # 걸이 가로 반폭(걸이 꼬치 I14·M14 바깥 살 2 mm)
POCK_HW, POCK_HZ, POCK_D = CAP_R + 2.0, 4.3, 3.0  # 머리 위 홈: 갓을 가로로 끝까지 가르는 골(가로 반폭 > 갓 반지름)·앞뒤 반폭·곧은 벽 깊이(바닥은 V)

# 걸이(뒤판 위 끝에 거는 ㄷ자 + 팔 + 혀) — 옆으로 눕혀 뽑으니 모든 부분이 같은 너비(가로 전체)
ARM_Y0 = Y_HT + G_PLAY           # 팔 아랫면 155
ARM_T = 6.0
ARM_Y1 = ARM_Y0 + ARM_T          # 161
ARM_Z1 = ZC + 9.0                # 팔 앞 끝 57
TONG_HZ = 4.0                    # 혀 앞뒤 반폭(홈과 한쪽 0.3)
FL_T = 6.0                       # 앞판 두께(뒤판 앞면 ~ 6)
FL_Y0 = 144.0                    # 앞판 아랫 끝
BOARD_TOP = K.BOARD_Y[1]         # 173
BR_GAP = 0.3                     # 뒤판과 걸이 사이(위·뒤)
BRIDGE_T = 5.0
BL_T = 5.0                       # 뒤 날개 두께
Z_BL1 = -K.BOARD_T - BR_GAP      # 뒤 날개 앞면 −6.3
Z_BL0 = Z_BL1 - BL_T             # −11.3
BL_Y0 = 140.0                    # 뒤 날개 아랫 끝
Y_BR0 = BOARD_TOP + BR_GAP       # 다리 아랫면 173.3
Y_BR1 = Y_BR0 + BRIDGE_T         # 178.3
HOLES_BR = ("I14", "M14")        # 걸이 꼬치: 앞에서 앞판 · 뒤판을 지나 뒤 날개 속까지(팔 아래, 머리 갓 바깥으로 꽂아요)
SK_BR = 20
WING_D = 3.0                     # 꼬치가 뒤 날개에 들어가는 깊이(막힌 구멍, 뒤 날개 뒷면까지 살 2 mm)
Z_SK0 = Z_BL1 - WING_D           # 걸이 꼬치 뒤 끝 −9.3
SK_BR_OUT = Z_SK0 + SK_BR - FL_T  # 앞판 앞으로 나온 길이(손으로 잡고 빼게) 4.7

# 받침 나무
BLK_HW, BLK_Z0, BLK_Z1 = 16.0, ZC - 10.0, ZC + 10.0
BLK_Y1 = Y_TIP + 8.0             # 받침 윗면 24: 날이 구멍에 8 mm 들어가요
Y_FLOOR = Y_TIP - BUMP_H         # 구멍 바닥 15
HOLE_R = BIT_R + 0.2             # 날 구멍(한쪽 0.2)
HOLES_BLK = ("바닥 J4", "바닥 L4")
SK_BLK = 15                      # 바닥판 8 + 받침 속 7
BLK_PIN_D = SK_BLK - K.BASE_T + 0.5   # 받침 밑 막힌 구멍 깊이 7.5

R_SK = K.SKEWER_D / 2
FINGER_T = 16.0                  # 너트를 쥔 손가락 두께(테 바깥으로)
FINGER_GAP = 12.0
PLA = 1.24e-3                    # g/mm³


def floor_xz(name):
    """바닥판 구멍 → 이 파일의 (x, z)(뒤판 앞면 = 0)"""
    x, zs = K.hole(name)
    return x, zs - K.BOARD_FRONT


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl(x, y, z0, z1, r, seg=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cone(x, y, z0, z1, r0, r1, seg=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, seg).translate((x, y, z0))


def rev(pts, seg=128):
    """(반지름, 높이) 꺾은선을 z 축 둘레로 돌린 입체"""
    return mf.Manifold.revolve(mf.CrossSection([[tuple(map(float, p)) for p in pts]]), seg)


def cs(poly):
    return K.CM.cross_section(poly)


def teardrop(cx, cy, r, deg=0.0):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림) — 옆으로 뚫는 구멍을 받침 없이 뽑게"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * SQ2), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - pad <= q[i + 3] and q[i] - pad <= p[i + 3] for i in range(3))


def ovl(a, b):
    return vol(a ^ b) if bb_hit(a, b) else 0.0


AX = [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ZC]]      # 축 좌표 → 조립


def to_asm(m, dx=0.0, dy=0.0, dz=0.0):
    return tf(m, [[1, 0, 0, dx], [0, 0, 1, dy], [0, -1, 0, ZC + dz]])


def rise(theta):
    """몸통이 θ(도, 위에서 보아 시계 반대 +) 돌았을 때 돌지 않는 너트가 있는 높이 변화(나선을 따라)"""
    return -HAND * LEAD * theta / 360.0


def turn_of(dy):
    """너트를 dy(mm, 위 +) 밀었을 때 몸통이 도는 각(도)"""
    return -HAND * 360.0 * dy / LEAD


# ═════════════════ 나선(비틀어 밀기) ═════════════════
def prof(u, hw, r_lo, r_hi):
    """축 단면: 산 가운데에서 축 방향 u 인 곳의 반지름(사다리꼴, 옆면 기울기 KF), 산은 P 마다"""
    u = (u + P / 2) % P - P / 2
    return min(r_hi, max(r_lo, R_M + (hw - abs(u)) * KF))


def section(z0, hw, r_lo, r_hi, n=N_SEC):
    """높이 z0 에서 자른 나선 단면. 산 가운데 높이 z_c(ψ) = HAND · 리드 · ψ / 2π (오른나사는 ψ 가 늘면 올라감)"""
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = prof(z0 - HAND * LEAD * psi / (2 * math.pi), hw, r_lo, r_hi)
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


VIEW = [False]                   # steps3d() 가 켜는 「그림용」 표시: 나사산을 (ψ, 높이) 격자 한 장으로 매끈하게 만든다 — 빌드·검사는 늘 꺼진 채(비틀어 밀기)
VIEW_DPSI, VIEW_DZ = 3.0, 0.25   # 그림용 격자 칸: 둘레 3°, 높이 0.25 mm


def thread_grid(z0, z1, hw, r_lo, r_hi):
    """그림용 나선 몸: 반지름 r(ψ, z) = prof(z − HAND · 리드 · ψ / 2π) 를 격자로 찍은 닫힌 면(비틀어 밀기와 같은 모양).
    비틀어 밀기는 면이 한 칸마다 꺾여 그림 도구가 모서리 선을 빽빽이 그어 까맣게 보이지만, 격자면은 나사산 모서리 선만 그려진다"""
    n_psi = int(round(360.0 / VIEW_DPSI))
    n_z = max(2, int(math.ceil((z1 - z0) / VIEW_DZ)))
    psi = np.arange(n_psi) * (2 * math.pi / n_psi)
    zs = np.linspace(z0, z1, n_z + 1)
    verts = []
    for z in zs:
        for a in psi:
            r = prof(z - HAND * LEAD * a / (2 * math.pi), hw, r_lo, r_hi)
            verts.append((r * math.cos(a), r * math.sin(a), z))
    cb, ct = len(verts), len(verts) + 1
    verts.append((0.0, 0.0, z0))
    verts.append((0.0, 0.0, z1))
    tris = []
    for j in range(n_z):
        for i in range(n_psi):
            i2 = (i + 1) % n_psi
            a, b, c, d = j * n_psi + i, j * n_psi + i2, (j + 1) * n_psi + i2, (j + 1) * n_psi + i
            tris += [(a, b, c), (a, c, d)]
    for i in range(n_psi):
        i2 = (i + 1) % n_psi
        tris.append((cb, i2, i))
        tris.append((ct, n_z * n_psi + i, n_z * n_psi + i2))
    return mf.Manifold(mf.Mesh(vert_properties=np.array(verts, dtype=np.float32), tri_verts=np.array(tris, dtype=np.uint32)))


def thread(z0, z1, hw=H_W, r_lo=R_ROOT, r_hi=R_OUT, div=DEG_DIV):
    """z0 ~ z1 나선 몸(축 좌표). 비틂 = 리드마다 HAND · 360°"""
    if VIEW[0]:
        return thread_grid(z0, z1, hw, r_lo, r_hi)
    h = z1 - z0
    tw = HAND * 360.0 * h / LEAD
    nd = max(1, int(math.ceil(abs(tw) / div)))
    return mf.Manifold.extrude(cs(section(z0, hw, r_lo, r_hi)), h, nd, tw).translate((0, 0, z0))


def cutter(z0, z1):
    """너트를 파는 칼 = 옆면 틈 U_SHIFT, 산마루 틈 C_R 만큼 키운 몸통 나사산(칼은 촘촘히 — 칼이 처지면 너트가 커져 틈이 줄어요)"""
    return thread(z0, z1, H_W + U_SHIFT, R_ROOT - 1.0, R_NUT_OUT, DEG_DIV / 2)


# ═════════════════ 몸통(날 + 물림쇠 + 턱 + 나사 + 위 굴대, 한 몸) ═════════════════
def ferrule_local():
    """네모 물림쇠: 아래는 날에서 45° 로 넓어져(뽑을 때 서포트 없음) 네모가 돼요"""
    sq = K.prism(box(-FER_AF / 2, -FER_AF / 2, FER_AF / 2, FER_AF / 2), Y_BIT1, Y_FER1)
    return sq ^ cone(0, 0, Y_BIT1 - 0.01, Y_FER1, BIT_R - 0.01, BIT_R - 0.01 + (Y_FER1 - Y_BIT1 + 0.01), 96)


def shoulder_local():
    return cyl(0, 0, Y_FER1 - 0.01, Y_S, SHO_R, 96)


def pin_local():
    """위 굴대(축 좌표): 나사 끝 ~ 굴대 끝(끝 모서리 0.4 모따기)"""
    return cyl(0, 0, Y_T1 - 0.01, PIN_TOP - 0.4, PIN_R, 64) + cone(0, 0, PIN_TOP - 0.41, PIN_TOP, PIN_R, PIN_R - 0.4, 64)


def bit_local():
    return cone(0, 0, Y_TIP, Y_TIP + BIT_CH, BIT_R - BIT_CH, BIT_R, 64) + cyl(0, 0, Y_TIP + BIT_CH - 0.01, Y_BIT1 + 0.01, BIT_R, 64)


@lru_cache(None)
def stock_local():
    """몸통(축 좌표, θ = 0). 날 끝 Y_TIP ~ 굴대 끝 PIN_TOP"""
    m = bit_local() + ferrule_local() + shoulder_local()
    m = m + thread(Y_S - 0.01, Y_T1)
    m = m + pin_local()
    return m


def stock_asm(theta=0.0, dy=0.0, dx=0.0, dz=0.0):
    return to_asm(stock_local().rotate((0, 0, theta)), dx, dy, dz)


def stock_print():
    """뽑는 자세: 날 끝이 바닥, 몸통이 위로 섬(조립 자세 그대로)"""
    return stock_local().translate((0, 0, -Y_TIP))


def stock_piece(theta, yc, half=15.0):
    """몸통 나사부에서 높이 yc 둘레만(축 좌표, θ 돌림) — 너트와 맞대는 검사용"""
    z0, z1 = max(Y_S - 0.01, yc - half), min(Y_T1, yc + half)
    return thread(z0, z1).rotate((0, 0, theta))


# ═════════════════ 너트(실패 꼴, 손으로 쥠) ═════════════════
def nut_outline(y0):
    """너트 바깥 윤곽(반지름, 높이) — 아래 테, 오목한 허리(위쪽은 45° 비탈), 위 테, 윗모서리 비스듬"""
    h = [0.0, 0.5, 6.5, 11.0, 11.0 + (NUT_R - WAIST_R), 22.0, NUT_H]
    return [(0.0, y0), (NUT_R - 0.5, y0), (NUT_R, y0 + h[1]), (NUT_R, y0 + h[2]), (WAIST_R, y0 + h[2]), (WAIST_R, y0 + h[3]),
            (NUT_R, y0 + h[4]), (NUT_R, y0 + h[5]), (NUT_R - 2.0, y0 + h[6]), (0.0, y0 + h[6])]


@lru_cache(None)
def nut_local():
    """너트(축 좌표, 몸통 θ = 0 일 때의 자리: 가운데 높이 YN_MID)"""
    y0, y1 = YN_MID - NUT_H / 2, YN_MID + NUT_H / 2
    m = rev(nut_outline(y0), 160)
    m = m - cyl(0, 0, y0 - 1, y1 + 1, R_NUT_IN, 128) - cutter(y0 - 1.5, y1 + 1.5)
    return m


def nut_at(theta=0.0, dy=0.0, dx=0.0, dyy=0.0, phi=0.0):
    """축 좌표의 너트: 몸통 θ 자리 + dy(축 방향) + (dx, dyy) 옆으로 + phi 돌림"""
    m = nut_local().rotate((0, 0, phi)) if phi else nut_local()
    return m.translate((dx, dyy, rise(theta) + dy))


def nut_asm(theta=0.0, dy=0.0):
    return to_asm(nut_at(theta, dy))


def theta_at(yc):
    """너트 가운데가 높이 yc 일 때의 몸통 각"""
    return turn_of(yc - YN_MID)


def nut_print():
    return nut_local().translate((0, 0, -(YN_MID - NUT_H / 2)))


def hand_local(yc):
    """너트를 쥔 손(축 좌표): 너트 테 바깥을 두께 FINGER_T 로 빙 둘러싼 띠(너트 높이 그대로)"""
    y0 = yc - NUT_H / 2
    return rev([(NUT_R, y0), (NUT_R + FINGER_T, y0), (NUT_R + FINGER_T, y0 + NUT_H), (NUT_R, y0 + NUT_H)], 96)


# ═════════════════ 머리(버섯, 돌지 않음) ═════════════════
def pocket_local(grow=0.0):
    """머리 갓 위 홈(축 좌표): 가로 긴 네모 + 바닥은 V(뽑을 때 천장이 45° 지붕) — grow 만큼 줄인 것이 걸이 혀"""
    hw, hz = POCK_HW - grow, POCK_HZ - grow
    v = Polygon([(-hz, Y_HT + 2.0), (hz, Y_HT + 2.0), (hz, Y_HT - POCK_D), (0.0, Y_HT - POCK_D - hz), (-hz, Y_HT - POCK_D)])
    # (앞뒤 = 로컬 −y, 높이) 모양을 가로(로컬 x)로 민 것
    return tf(K.prism(v, -hw, hw), [[0, 0, 1, 0], [-1, 0, 0, 0], [0, 1, 0, 0]])


@lru_cache(None)
def head_local():
    """머리(축 좌표, 쉬는 자리: 머리 속 돌기 끝이 굴대 끝에 얹힘)"""
    pts = [(BORE_R, Y_N0), (NOSE_R, Y_N0), (NOSE_R, Y_C0 - (COL_R - NOSE_R)), (COL_R, Y_C0), (COL_R, Y_C1),
           (CAP_R, Y_K1), (CAP_R, Y_HT - 1.0), (CAP_R - 1.0, Y_HT), (0.0, Y_HT), (0.0, Y_BC), (BUMP_R0, Y_BC),
           (BUMP_R1, PIN_TOP), (0.0, PIN_TOP), (0.0, PIN_TOP - 0.001)]
    # 위 꺾은선은 굴대 구멍 안쪽(돌기 포함)까지 한 번에 돌림 — 아래에서 구멍을 따로 판다
    outer = [(NOSE_R, Y_N0), (NOSE_R, Y_C0 - (COL_R - NOSE_R)), (COL_R, Y_C0), (COL_R, Y_C1), (CAP_R, Y_K1),
             (CAP_R, Y_HT - 1.0), (CAP_R - 1.0, Y_HT), (0.0, Y_HT), (0.0, Y_N0)]
    m = rev(outer, 160)
    bore = rev([(0.0, Y_N0 - 1.0), (BORE_R, Y_N0 - 1.0), (BORE_R, Y_BC), (BUMP_R0, Y_BC), (BUMP_R1, PIN_TOP), (0.0, PIN_TOP)], 96)
    m = m - bore - pocket_local()
    return m


def head_asm(dy=0.0, dx=0.0, dz=0.0):
    return to_asm(head_local(), dx, dy, dz)


def head_print():
    """뽑는 자세: 갓 윗면이 바닥(코가 위) — 목이 위로 좁아지고 홈 천장은 V 지붕이라 서포트 없음"""
    return tf(head_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, Y_HT]])


# ═════════════════ 걸이(뒤판 위 끝에 거는 ㄷ자 + 팔 + 혀) ═════════════════
def bracket_profile():
    """걸이를 옆에서 본 모양(앞뒤 z, 높이 y). 가로(x)로 BR_HW 만큼 양쪽으로 민다"""
    front = box(0.0, FL_Y0, FL_T, Y_BR1)
    bridge = box(Z_BL0, Y_BR0, FL_T, Y_BR1)
    back = box(Z_BL0, BL_Y0, Z_BL1, Y_BR1)
    arm = box(0.0, ARM_Y0, ARM_Z1, ARM_Y1)
    # 혀: 머리 홈 속으로(홈과 앞뒤 한쪽 0.3, 바닥 V 와는 0.8 위)
    tz = TONG_HZ
    yv = Y_HT - POCK_D - POCK_HZ + 0.8            # 혀 V 끝
    tongue = Polygon([(ZC - tz, ARM_Y0 + 0.5), (ZC - tz, yv + tz), (ZC, yv), (ZC + tz, yv + tz), (ZC + tz, ARM_Y0 + 0.5)])
    # 팔 아랫면과 앞판 사이 안쪽 모서리 둥글림(반지름 4)
    fil = box(FL_T, ARM_Y0 - 4.0, FL_T + 4.0, ARM_Y0).difference(Point(FL_T + 4.0, ARM_Y0 - 4.0).buffer(4.0, 32))
    return unary_union([front, bridge, back, arm, tongue, fil])


@lru_cache(None)
def bracket_asm():
    prof2 = bracket_profile()
    m = tf(K.prism(prof2, -BR_HW, BR_HW), [[0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0]])   # (z, y, x) → (x, y, z)
    for h in HOLES_BR:
        hx, hy = K.hole(h)
        # 꼬치 구멍(앞에서 뒤로, 뒤 날개 속에서 막힘): 옆으로 뉘어 뽑을 때 위(+x)가 뾰족한 눈물 모양
        td = teardrop(hx, hy, K.FIT_D / 2, -90.0)          # (x, y) 평면에서 +x 쪽이 뾰족
        m = m - K.prism(td, Z_SK0, FL_T + 1.0)
    return m


def bracket_print():
    """뽑는 자세: 왼쪽 옆면(x = −10)이 바닥 — 옆모습을 그대로 쌓아 팔·ㄷ자가 모두 층을 따라가요"""
    return tf(bracket_asm(), [[0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, BR_HW]]).translate((0, 0, 0))


# ═════════════════ 받침 나무 ═════════════════
@lru_cache(None)
def block_asm():
    m = bx(-BLK_HW, BLK_HW, K.BASE_TOP, BLK_Y1, BLK_Z0, BLK_Z1)
    # 날 구멍(축 좌표에서 판 것을 세움): 입구 0.5 모따기, 바닥 돌기
    hole = rev([(0.0, Y_FLOOR), (HOLE_R, Y_FLOOR), (HOLE_R, BLK_Y1 - 0.5), (HOLE_R + 0.6, BLK_Y1 + 0.1), (0.0, BLK_Y1 + 0.1)], 96)
    bump = rev([(0.0, Y_FLOOR - 0.01), (BUMP_R0, Y_FLOOR - 0.01), (BUMP_R1, Y_TIP), (0.0, Y_TIP)], 64)
    m = m - to_asm(hole) + to_asm(bump)
    for h in HOLES_BLK:
        x, z = floor_xz(h)
        rh = K.FIT_D / 2
        hl = cyl(x, -z, K.BASE_TOP - 1.0, K.BASE_TOP + BLK_PIN_D, rh, 48) + cone(x, -z, K.BASE_TOP + BLK_PIN_D - 0.01, K.BASE_TOP + BLK_PIN_D + rh, rh, 0.05, 48)
        m = m - tf(hl, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])
    return m


def block_print():
    """바닥에 닿는 면(y = 8)이 출력판"""
    return tf(block_asm(), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, -K.BASE_TOP]])


# ═════════════════ 꼬치·무대 ═════════════════
def skewer_floor(name):
    x, z = floor_xz(name)
    return tf(cyl(x, -z, 0.0, float(SK_BLK), R_SK, 32), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])


def skewer_br(name, dz=0.0):
    """걸이 꼬치: 구멍 끝(뒤 날개 속)까지 밀어 넣은 자리, dz 만큼 앞으로(+) 물림"""
    x, y = K.hole(name)
    return cyl(x, y, Z_SK0 + dz, Z_SK0 + SK_BR + dz, R_SK, 32)


@lru_cache(None)
def statics():
    board = bx(-115, 115, K.BASE_TOP, BOARD_TOP, -K.BOARD_T, 0)     # 바닥판 홈 속 부분은 뺌
    for h in HOLES_BR:
        x, y = K.hole(h)
        board = board - cyl(x, y, -7, 1, K.FIT_D / 2, 32)
    base = bx(-120, 120, 0, K.BASE_TOP, -33, 63)
    for h in HOLES_BLK:
        x, z = floor_xz(h)
        base = base - tf(cyl(x, -z, -1, K.BASE_TOP + 1, K.FIT_D / 2, 32), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])
    return dict(board=board, base=base, block=block_asm(), bracket=bracket_asm(), head=head_asm(),
                skJ=skewer_floor(HOLES_BLK[0]), skL=skewer_floor(HOLES_BLK[1]),
                skB0=skewer_br(HOLES_BR[0]), skB1=skewer_br(HOLES_BR[1]))


KO = dict(stock="몸통", nut="너트", head="머리", bracket="걸이", block="받침 나무", board="뒤판", base="바닥판",
          skJ=f"{HOLES_BLK[0]} 꼬치", skL=f"{HOLES_BLK[1]} 꼬치", skB0=f"{HOLES_BR[0]} 꼬치", skB1=f"{HOLES_BR[1]} 꼬치", hand="너트를 쥔 손")


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="112-stock.stl", label="드릴 몸통(날·네모 물림쇠(날 위의 네모난 부분)·턱·급한 나사·위 굴대, 한 몸, 네 줄 오른나사)", count=1, make=stock_print,
         pose=f"날 끝을 바닥에 놓고 세워 뽑아요(높이 {PIN_TOP - Y_TIP:.1f} mm, 날 끝을 {BIT_CH:g} mm 깎아서 바닥에 닿는 곳이 지름 {2 * (BIT_R - BIT_CH):.1f} mm 로 작아요). 쓰러지지 않게 브림(바닥 둘레에 얇게 덧붙이는 테, 너비 8 mm)을 켜고 위쪽은 천천히 뽑아요. 다 뽑은 뒤 브림을 떼어요. "
              "나사가 아주 급해서 나사산 아랫면이 수평에서 50° 넘게 서 있어 받침(서포트, 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. 바깥 벽(겉 테두리)은 3겹 이상으로 해요"),
    dict(file="112-nut.stl", label="손잡이 너트(실패, 곧 실을 감는 통 꼴, 속에 네 줄 암나사)", count=1, make=nut_print,
         pose="아래 테(허리의 기울어진 비탈이 없는 둥근 가장자리 쪽)를 바닥에 놓고 뽑아요. 채움(속을 채우는 정도)은 15퍼센트"),
    dict(file="112-head.stl", label="머리(버섯 꼴, 아래 코 + 윗면을 가로지르는 골)", count=1, make=head_print,
         pose="갓(버섯의 모자 부분) 윗면(골이 파인 면)을 바닥에 놓고 코가 위로 서게 뽑아요. 골 바닥이 V 꼴이라 받침 없이 뽑혀요"),
    dict(file="112-bracket.stl", label="머리 걸이(뒤판 위 끝에 거는 ㄷ자 + 팔 + 혀, 한 몸)", count=1, make=bracket_print,
         pose="넓은 옆면을 바닥에 눕혀 뽑아요(옆모습이 그대로 위로 쌓여요). 꼬치 구멍은 위가 뾰족해서 받침 없이 뽑혀요. 채움 15퍼센트"),
    dict(file="112-block.stl", label="받침 나무(날이 들어가는 구멍)", count=1, make=block_print,
         pose="밑면(꼬치 구멍 두 개가 있는 면)을 바닥에 놓고 뽑아요. 채움 15퍼센트"),
]
SKEWERS = [
    dict(len=SK_BLK, count=2, use=f"받침 나무 고정(바닥판 앞쪽 {HOLES_BLK[0][3:]}·{HOLES_BLK[1][3:]} 구멍에서 받침 나무 밑 구멍 속까지)", at=list(HOLES_BLK)),
    dict(len=SK_BR, count=2, use=f"머리 걸이 고정(앞에서 걸이 앞판과 뒤판 {HOLES_BR[0]}·{HOLES_BR[1]} 을 지나 뒤 날개 속까지)", at=list(HOLES_BR)),
]
RINGS = {2: 0, 4: 0}
BUY = []

STEP_TEXT = [
    f"무대를 세워 둬요. 꼬치를 잘라요: {SK_BLK} mm 2개, {SK_BR} mm 2개. 자른 끝은 사포로 다듬어요.",
    f"{SK_BLK} mm 꼬치 두 개를 바닥판 앞쪽 4번째 줄의 J·L 구멍({HOLES_BLK[0]}·{HOLES_BLK[1]})에 위에서 꽂아, 바닥판 밑면과 같아질 때까지 밀어요. 꼬치가 바닥판 위로 {SK_BLK - K.BASE_T:g} mm 나와요.",
    "받침 나무를 날 구멍이 위로 오게 들고, 밑면의 두 구멍을 두 꼬치에 맞춰 바닥판에 닿을 때까지 눌러 끼워요.",
    "드릴 몸통을 날이 아래로 오게 세워, 날을 받침 나무 구멍에 끝까지 넣어요. 날 끝이 구멍 바닥의 작은 돌기에 얹혀요. 몸통이 살짝 기울어 서 있어도 괜찮아요.",
    f"너트를 비스듬히 깎인 윗모서리가 위로 오게 들고, 서 있는 몸통 위 끝(축 구실을 하는 가는 기둥인 굴대)으로 끼워 내려요. 나사에 닿으면 너트를 조금 돌려 나사산 사이 골(움푹 들어간 홈)에 맞춘 뒤, "
    f"너트를 돌지 않게 쥐고 아래로 밀어요. 몸통이 돌면서 너트가 내려가요(나사가 아주 급해서 {LEAD:g} mm 내려가는 동안 몸통이 한 바퀴 돌아요). 몸통 가운데쯤에서 멈춰요.",
    "머리를 코(아래로 내민 짧은 통)가 아래로 오게 들고, 몸통 위 굴대에 끼워 얹어요. 머리 윗면을 가로지르는 골이 뒤판과 나란하게(가로로) 돌려 둬요.",
    "머리 걸이를 뒤판 위 끝에 위에서 걸쳐 내려요. 뒤 날개는 뒤판 뒤로, 앞판은 뒤판 앞으로 가고, 팔 아래의 혀가 머리 윗면 골에 쏙 들어가요.",
    f"{SK_BR} mm 꼬치 두 개를 앞에서 걸이 앞판의 두 구멍({HOLES_BR[0]}·{HOLES_BR[1]} 자리, 팔 아래 양쪽)으로 밀어 넣어요. 앞판과 뒤판을 지나 뒤 날개 속 막힌 끝까지 들어가고, "
    f"앞판 앞으로 {SK_BR_OUT:.0f} mm 쯤 나와요.",
    f"너트를 손가락 여러 개로 빙 둘러 감싸 쥐고 곧게 위아래로 밀어요. 너트를 {LEAD:g} mm 밀면 몸통이 한 바퀴, 끝에서 끝({STROKE:g} mm)까지 밀면 한 바퀴와 4분의 1 돌아요. "
    f"올릴 때는 위에서 보아 시계 방향, 내릴 때는 반대로 돌아요. 방향을 바꾸면 너트가 {2 * U_SHIFT:.1f} mm 쯤 헛움직인 뒤에 몸통이 돌아요(나사산 사이 틈 때문이에요). "
    "너트의 둥근 가장자리를 테라고 해요. 손가락 하나로 테 한쪽만 밀면 너트가 기울어 나사에 끼어서 몸통이 잘 안 돌아요.",
]

GUIDE = dict(
    principle="드릴 몸통에는 아주 급한 나사가 나 있어요. 나사산이 몸통을 한 바퀴 감는 동안 40 mm 나 올라가는, 비탈이 가파른 나선이에요. "
              "보통은 나사를 돌려서 너트를 밀지만, 여기서는 거꾸로 너트를 위아래로 밀어서 나사(몸통)를 돌려요. 비탈이 가파르면 미는 힘이 비탈을 따라 미끄러지며 몸통을 옆으로 밀어 돌려요. "
              "비탈이 완만한 보통 나사는 마찰에 걸려 밀어도 꼼짝하지 않아요(이것을 「스스로 잠긴다」고 해요). 너트는 손으로 쥐어 돌지 못하게 하니, 너트를 올리면 몸통이 한쪽으로, 내리면 반대쪽으로 번갈아 돌아요. "
              "옛날 페르시아에서는 몸통 끝에 날을 끼워 이렇게 구멍을 뚫었어요.",
    steps=STEP_TEXT,
    ask=[
        "너트를 20 mm 만 밀면 몸통은 몇 바퀴 돌까요? 나사산이 한 바퀴에 10 mm 만 올라가는 완만한 나사였다면 같은 20 mm 에 몇 바퀴 돌까요? 그때도 너트를 밀어서 돌릴 수 있을까요?",
        "몸통 끝이 머리와 받침 나무에 작은 돌기 하나로만 닿게 만든 까닭은 무엇일까요? 넓은 면으로 닿으면 어떻게 될까요?",
    ],
    simplify=[
        f"한 바퀴에 나아가는 거리 {LEAD:g} mm, 나사 바깥 지름 {2 * R_OUT:g} mm, 오른나사(시계 방향으로 돌려 조이는 나사), 너트가 오르내리는 거리 {STROKE:g} mm(한 번에 몸통 1과 4분의 1 바퀴)는 모델과 같아요. "
        f"나사 줄 수(나사산이 몇 가닥 나란히 감겼는지)는 모델의 6줄에서 {STARTS}줄로 줄였어요. 여섯 줄이면 나사산이 가늘어져 출력하면 산이 2 mm 도 안 되거든요. 골도 조금 깊게(골 지름 {2 * M_R_CORE:g} 대신 {2 * R_ROOT:g} mm) 해서 너트와 {R_OUT - R_NUT_IN:.1f} mm 물리게 했어요.",
        f"모델의 네모 나사산을 옆면이 기울어진 사다리꼴(축을 지나게 자르면 옆면이 수평에서 {FLANK_H:g}°)로 바꿨어요. 나사가 아주 급해서 나사산 아랫면도 수평에서 50° 넘게 서 있어 세워 뽑아도 받침이 필요 없어요.",
        f"너트를 모델(지름 {2 * M_NUT_R:g} mm, 높이 {M_NUT_H:g} mm)보다 크게(지름 {2 * NUT_R:g} mm, 높이 {NUT_H:g} mm) 했어요. 너트를 감싸 쥔 손가락이 돌고 있는 물림쇠(몸통의 네모난 부분)와 머리에서 12 mm 넘게 떨어지고, 너트가 길어 덜 기울게 하려고요. "
        f"그래서 드릴 축을 뒤판에서 {M_ZC:g} mm(모델) 대신 {ZC:g} mm 앞에 두었어요(손가락이 뒤판에서 12 mm 넘게).",
        f"모델의 날(지름 {2 * M_BIT_R:g} mm, 뾰족)은 지름 {2 * BIT_R:g} mm 의 뭉툭한 날로 바꿨어요(다치지 않게). 날은 받침 나무 구멍에 {BLK_Y1 - Y_TIP:g} mm 들어가 아래 굴대가 되고, 날 끝은 구멍 바닥의 작은 돌기(지름 {2 * BUMP_R1:g} mm)에 얹혀 마찰이 적어요. "
        f"모델의 머리 속 핀(지름 {2 * M_PIN_R:g} mm)은 같은 지름 {2 * PIN_R:g} mm 의 위 굴대가 되어 머리 속 구멍에서 돌고, 끝이 머리 속 돌기에 닿아요.",
        f"너트가 위아래 끝에서 멈추도록 물림쇠 위에 턱(지름 {2 * SHO_R:g} mm, 길이 {SHO_L:g} mm)을, 머리 아래에 코(지름 {2 * NOSE_R:g} mm, 길이 {NOSE_L:g} mm)를 붙였어요. 그래서 몸통이 모델보다 길어졌어요(날 끝 높이 {Y_TIP:g} mm, 머리 꼭대기 {Y_HT:g} mm — 모델은 20 mm·145.5 mm). "
        "너트의 아래 끝은 턱(몸통과 한 몸), 위 끝은 코(머리)가 받아서, 끝까지 밀어도 손가락이 다른 부품에 끼지 않아요.",
        "판화에는 머리를 받치는 것이 없어요(원래는 사람이 가슴받이에 머리를 대고 눌러요). 모델의 받침 팔 대신 뒤판 위 끝에 앞뒤로 걸치는 걸이를 따로 뽑았어요. "
        "너트를 위로 세게 밀면 머리가 팔을 밀어 올려 걸이를 앞으로 젖히려 해요. 꼬치만으로 판을 뒤판 앞에 붙이면 이 힘이 꼬치를 앞으로 뽑으려 하지만, 뒤판 위 끝에 걸치면 뒤 날개가 뒤판 뒷면을 눌러 받아요. 꼬치 두 개는 앞에서 꽂아 걸이가 들리거나 옆으로 밀리지 않게만 잡아요. "
        "머리는 팔 아래 혀가 머리 윗면 골에 끼어 돌지 못해요.",
        "받침 나무(판화에 없음, 모델에 있음)는 바닥판 앞쪽 구멍 두 개에 꼬치로 꽂아 고정했어요.",
    ],
    note="몸통은 세워서 너비 8 mm 브림(바닥에 붙이는 얇은 테)을 켜고 뽑아요(바닥에 닿는 곳이 작고 키가 커요). 층 높이(한 겹의 두께) 0.2 mm 이하, 바깥 벽 3겹 이상이면 나사산이 매끄러워요. "
         "너트가 뻑뻑하면 나사에 연필심 가루를 문질러요. 너트를 끝까지 민 뒤에는 더 세게 밀지 말아요(그 힘은 턱이나 머리 코가 받아요). "
         "몸통이 잘 안 돌면 날 끝과 위 굴대 끝(작은 돌기에 닿는 곳)의 실밥(뽑고 남은 가느다란 플라스틱 실)을 사포로 다듬어요.",
)


# ═════════════════ 검사 도우미 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def overhang_layers(m, dz=0.3, allow=1.0):
    """뽑는 자세 입체를 층마다 잘라, 위층이 아래층(45° 비탈 허용)보다 밖으로 나간 넓이(mm²): (가장 큰 층, 높이)"""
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


def thin_spots(m, dz=0.4, r=K.MIN_WALL / 2 - 0.03):
    """뽑는 자세 입체를 층마다 잘라, 지름 2 mm 원이 못 지나가는 가는 살(단면 − 단면을 r 만큼 깎았다 다시 불린 것)의 가장 큰 조각 넓이와 높이.
    모서리에서 깎여 나가는 부스러기(90° 모서리 0.2 제곱 mm 안팎)는 빼려고 1 제곱 mm 넘는 조각만 셈"""
    top = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    z = dz / 2
    while z < top:
        g = K.D.man_slice(m, z)
        if not g.is_empty:
            thin = g.difference(g.buffer(-r, 16).buffer(r, 16))
            for p in getattr(thin, "geoms", [thin]):
                if p.area > 1.0 and p.area > worst:
                    worst, at = p.area, z
        z += dz
    return worst, at


def _free(f, lim, it=11, tol=1e-4):
    """f(s) ≤ tol 인 가장 큰 s(0~lim, 이분법). lim 에서도 안 닿으면 None"""
    if f(lim) <= tol:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if f(mid) <= tol:
            lo = mid
        else:
            hi = mid
    return lo


def axial_slice(m):
    """축 좌표 입체를 로컬 y = 0 면(축을 지나는 면)으로 자른 모양 (x, 높이)"""
    return K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)


def hslice(m, y):
    """축 좌표 입체를 높이 y 에서 자른 단면 (로컬 x, y)"""
    return K.D.man_slice(m, y)


def _segs(sec, x, y0, y1):
    """세로줄 x 가 단면을 지나는 조각 중 창(y0~y1) 끝에 잘리지 않은 것"""
    seg = LineString([(x, y0), (x, y1)]).intersection(sec)
    out = []
    for g in getattr(seg, "geoms", [seg]):
        if g.is_empty or g.length <= 0.05:
            continue
        ya, yb = sorted((g.coords[0][1], g.coords[-1][1]))
        if ya > y0 + 0.01 and yb < y1 - 0.01:
            out.append(g)
    return out


def _widths(sec, x, y0, y1):
    return [g.length for g in _segs(sec, x, y0, y1)]


def thread_shape():
    """몸통·너트를 축을 지나는 면으로 잘라 나사산 모양을 잰다"""
    yc = YN_MID
    sb = axial_slice(stock_piece(0.0, yc, half=20.0)).intersection(box(0, yc - 19, 20, yc + 19))
    sn = axial_slice(nut_at(0.0)).intersection(box(0, yc - NUT_H / 2 + 0.5, 20, yc + NUT_H / 2 - 0.5))
    dr = 0.4
    wa = sorted(_widths(sb, R_M - dr, yc - 18, yc + 18))
    wb = sorted(_widths(sb, R_M + dr, yc - 18, yc + 18))
    wa_, wb_ = wa[len(wa) // 2], wb[len(wb) // 2]
    tilt = math.degrees(math.atan2((wa_ - wb_) / 2, 2 * dr))          # 옆면이 수평과 이루는 각
    crest_b = max(_widths(sb, R_OUT - 0.05, yc - 18, yc + 18))
    nut_teeth = _widths(sn, R_NUT_IN + 0.05, yc - 11, yc + 11)
    crest_n = max(nut_teeth) if nut_teeth else 0.0
    pitch_cross = _segs(sb, R_M, yc - 18, yc + 18)
    lmax = max(g.length for g in pitch_cross)
    centers = sorted((g.coords[0][1] + g.coords[-1][1]) / 2 for g in pitch_cross if g.length > lmax - 0.05)
    pitch = (centers[-1] - centers[0]) / (len(centers) - 1) if len(centers) > 1 else 0.0
    return dict(tilt=tilt, crest_b=crest_b, crest_n=crest_n, gap2d=sb.distance(sn), pitch=pitch, engage=R_OUT - R_NUT_IN)


def axial_free(theta):
    """몸통 θ 에서 너트를 위·아래로 밀어 나사산이 닿기까지의 거리 → (위, 아래)"""
    yc = YN_MID + rise(theta)
    B = stock_piece(theta, yc)
    up = _free(lambda s: vol(B ^ nut_at(theta, s)), 2.0)
    dn = _free(lambda s: vol(B ^ nut_at(theta, -s)), 2.0)
    return up, dn


def _props(g):
    c = g.centroid
    gg = affinity.translate(g, -c.x, -c.y)
    Iu = 0.0
    for p in getattr(gg, "geoms", [gg]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            q = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(q, q[1:]):
                Iu += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
    return Iu, max(abs(gg.bounds[1]), abs(gg.bounds[3]))


def _modulus(g, step=15):
    """단면의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 step° 씩 돌려 가며). 단위 세제곱 mm"""
    best = 1e9
    for a in range(0, 180, step):
        I, c = _props(affinity.rotate(g, a, origin=g.centroid))
        best = min(best, I / c)
    return best


def _modulus_dir(g, deg):
    """한 방향 굽힘(단면을 deg 돌린 뒤 가로축 둘레)의 단면 계수"""
    I, c = _props(affinity.rotate(g, deg, origin=g.centroid))
    return I / c


PUSH_N = 10.0                    # 손 힘(뉴턴)
SIGMA_MAX = 10.0                 # 층 사이 응력 기준(메가파스칼) — 층 사이 견딤 약 20 의 절반
INLAYER_MAX = 15.0               # 층을 따라가는 응력 기준
TAU_BAMBOO = 10.0                # 대나무 꼬치 전단 기준
MU_LO, MU_HI = 0.3, 0.5
SIDE_K = 0.2                     # 손이 비스듬히 밀어 생기는 옆 힘 ÷ 미는 힘(축에서 11° 비껴 밂)


def lam():
    return math.atan(LEAD / (2 * math.pi * R_M))


def alpha_n(tilt_deg):
    """축 단면의 옆면 각(수평에서) → 나사산에 수직인 면에서 잰 옆면 각: tan αn = tan α · cos λ"""
    return math.atan(math.tan(tilt_deg * DEG) * math.cos(lam()))


# 몸통 굴대 두 곳(날은 받침 나무 구멍, 위 굴대는 머리 구멍)의 가운데 높이 — 옆 힘이 갈라져 걸리는 곳(보의 받침점)
YB0 = (Y_TIP + BLK_Y1) / 2
YB1 = (Y_N0 + PIN_TOP) / 2
SPAN_J = YB1 - YB0
R_FRIC = math.pi / 4 * BUMP_R1     # 돌기 끝 평면(반지름 BUMP_R1)의 마찰 반지름: 단단한 평면이 누르면 압력이 가장자리에 몰려 반지름의 π/4
E_PUSH = (WAIST_R + NUT_R) / 2     # 손가락 한 개가 허리 비탈(또는 테)을 미는 자리의 반지름
GRIP_K = 0.2                       # 감싸 쥔 손의 힘 쏠림: 맞은편 손가락끼리 6 대 4 로 밀면 합친 힘이 (6 − 4) ÷ 10 = 0.2 배만큼 비껴요
L_ENG_MIN = NUT_H - 1.0 - G_PLAY   # 위 끝에서 머리를 들어 올린 자리의 물림 길이(가장 짧음)


@lru_cache(None)
def weights():
    """몸통·머리 무게(뉴턴, 속을 꽉 채웠다고 무겁게 잡음)"""
    g = 9.81e-3
    return vol(stock_local()) * PLA * g, vol(head_local()) * PLA * g


def journal_r(yc):
    """너트(가운데 yc)에 걸린 옆 힘을 두 굴대가 나눠 받을 때 마찰 반지름의 무게 평균(날 BIT_R, 위 굴대 PIN_R)"""
    fb = (YB1 - yc) / SPAN_J
    return fb * BIT_R + (1 - fb) * PIN_R


def turn_net(mu, F=PUSH_N, tilt_deg=FLANK_H, side=SIDE_K, e=0.0, r_bump=None, yc=None):
    """너트를 F 로 밀 때 몸통을 돌리는 힘 − 막는 힘(뉴턴·mm). 0 보다 크면 돌아요. 너트를 내릴 때(받침에 무게가 더해져 더 나쁨).
    돌리는 힘: 나사산 옆면 힘 Fa · 피치 반지름 · tan(리드각 − 마찰각), 마찰각은 tan = μ ÷ cos(나사산에 수직인 면의 옆면 각).
    너트를 축에서 e 비껴 밀면, 나사산 옆면이 고르게 못 받는 몫(e − 피치 반지름 ÷ 2)만큼 너트가 기울어 위·아래 끝이 몸통을 N = F · (e − R/2) ÷ 물림 길이 로 누르고,
    그 마찰 2μN 이 나선을 따라 미끄러짐을 막아요: 축 방향 몫(sin 리드각)은 미는 힘을 빼앗고, 둘레 방향 몫(cos)은 몸통을 거꾸로 돌려요.
    막는 힘: 아래 돌기(몸통 + 머리 무게 + F)와 위 돌기(머리 무게)의 끝 마찰 + 옆 힘(side · F)이 두 굴대에 거는 마찰 + 비껴 민 돌림(F · e)을 두 굴대가 맞서 받는 마찰"""
    rb = R_FRIC if r_bump is None else r_bump
    yc = YN_LO if yc is None else yc
    Ws, Wh = weights()
    lm = lam()
    phi = math.atan(mu / math.cos(alpha_n(tilt_deg)))
    N = F * max(0.0, e - R_M / 2) / L_ENG_MIN
    Fa = F - 2 * mu * N * math.sin(lm)
    if Fa <= 0:
        return -1.0
    drive = Fa * R_M * math.tan(lm - phi) - 2 * mu * N * math.cos(lm) * R_M
    resist = mu * (rb * (F + Ws + 2 * Wh) + side * F * journal_r(yc) + F * e / SPAN_J * (BIT_R + PIN_R))
    return drive - resist


def lock_mu(**kw):
    """너트를 밀어도 몸통이 안 돌기 시작하는 마찰 계수(이분법)"""
    lo, hi = 0.0, 3.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if turn_net(mid, **kw) > 0:
            lo = mid
        else:
            hi = mid
    return lo


@lru_cache(None)
def _stock_moduli():
    """몸통을 0.5 mm 마다 잘라(세워 뽑아 층과 같은 면) 굽힘 단면 계수와 넓이. 나사 부분은 단면과 골 원(지름 2 · R_ROOT) 가운데 작은 것(나선 산은 빼고 셈)"""
    S_ = stock_local()
    z_root = math.pi * (2 * R_ROOT) ** 3 / 32
    out = []
    y = Y_TIP + 0.3
    while y <= PIN_TOP - 0.5:
        s = hslice(S_, y)
        Z = _modulus(s)
        if Y_S <= y <= Y_T1:
            Z = min(Z, z_root)
        out.append((y, Z, s.area))
        y += 0.5
    return out


def stock_stress(yc, F=PUSH_N, e=NUT_R):
    """너트(가운데 yc)에 손 힘 F 가 어느 쪽으로든 걸릴 때 몸통의 층 사이 굽힘 응력. 받침은 두 굴대 가운데(YB0·YB1).
    옆 몫 F·sinθ 는 가운데 짐, 축 몫 F·cosθ 를 테 끝(e)에서 밀면 돌림 F·cosθ·e 가 몸통에 걸려요 — 두 굽힘을 더해 가장 나쁜 θ(제곱합의 제곱근)"""
    a = yc - YB0
    best = None
    for y, Z, A in _stock_moduli():
        if not YB0 <= y <= YB1:
            continue
        x = y - YB0
        ms = F * (SPAN_J - a) * x / SPAN_J if x <= a else F * a * (SPAN_J - x) / SPAN_J
        mc = F * e * (x / SPAN_J if x <= a else (SPAN_J - x) / SPAN_J)
        M = math.hypot(ms, mc)
        sig = M / Z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, y=y, Z=Z, M=M)
    return best


def head_stress(F_side=PUSH_N, F_up=PUSH_N):
    """머리(갓을 바닥에 뽑아 층이 가로): 위 굴대가 코 아래 끝에서 옆으로 F_side 를 걸고 혀가 위에서 받을 때 + 위로 F_up 누름. 높이마다 잘라 잰 가장 큰 층 사이 응력"""
    m = head_local()
    best = None
    y = Y_N0 + 0.3
    while y < Y_HT - 0.3:
        s = hslice(m, y)
        if s.area > 0:
            sig = F_side * (y - Y_N0) / _modulus(s) + F_up / s.area
            if best is None or sig > best["sigma"]:
                best = dict(sigma=sig, y=y, A=s.area)
        y += 0.5
    return best


def bracket_stress(F=PUSH_N):
    """걸이(옆으로 뉘어 뽑아 아래 응력은 모두 층을 따라감): 머리 축 자리에서 위로 F, 옆으로 F 를 받을 때.
    팔: 앞뒤 z 마다 잘라 위아래 굽힘 F·(ZC − z) + 옆 굽힘 F·(ZC − z). 앞판: 높이마다 잘라 굽힘 F·ZC(팔에서 다리까지 실어 나름)"""
    m = bracket_asm()
    best = None
    z = FL_T + 0.3
    while z < ZC - TONG_HZ - 0.5:
        s = K.D.man_slice(m, z)                                                              # (x, y)
        if s.area > 0:
            sig = F * (ZC - z) / _modulus_dir(s, 0) + F * (ZC - z) / _modulus_dir(s, 90)
            if best is None or sig > best["sigma"]:
                best = dict(sigma=sig, where=f"팔(뒤판에서 {z:.1f} mm)")
        z += 1.0
    y = ARM_Y1 + 0.3
    while y < Y_BR0 - 0.3:
        s = K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), -y)           # 높이 y 에서 자른 (x, 둘째 = z)
        s = s.intersection(box(-50, -0.01, 50, FL_T + 0.01))                                 # 앞판만
        if s.area > 0:
            sig = F * ZC / _modulus_dir(s, 0)
            if best is None or sig > best["sigma"]:
                best = dict(sigma=sig, where=f"앞판(높이 {y:.1f})")
        y += 1.0
    return best


def hand_gaps(yc, theta, lifted=0.0):
    """너트(가운데 yc)를 쥔 손 띠와 다른 것 사이 가장 가까운 거리"""
    S = statics()
    hand = to_asm(hand_local(yc))
    oth = {k: S[k] for k in ("board", "base", "block", "bracket", "skJ", "skL", "skB0", "skB1")}
    oth["head"] = head_asm(dy=lifted)
    oth["stock"] = stock_asm(theta, dy=lifted)
    return {k: float(hand.min_gap(m, 30.0)) for k, m in oth.items()}


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    S = statics()
    # 1 자리
    ok_holes = all(K.name_of(*K.hole(h)) == h for h in HOLES_BR)
    fl = [floor_xz(h) for h in HOLES_BLK]
    ok_fl = all(abs(x) == 10.0 for x, _ in fl) and all(z == fl[0][1] for _, z in fl)
    rows.append(K.row("꼬치 자리가 구멍 위: 걸이 꼬치는 뒤판 구멍, 받침 나무 꼬치는 바닥판 구멍. 드릴 축은 세로라 구멍과 상관없이 가운데 줄(K) 앞", ok_holes and ok_fl,
                      f"걸이 {HOLES_BR[0]}·{HOLES_BR[1]}, 받침 나무 {HOLES_BLK[0]}·{HOLES_BLK[1]}(뒤판 앞면에서 {fl[0][1]:g} mm, 가운데에서 좌우로 10). "
                      f"축은 가로 0(K 줄), 뒤판 앞면에서 {ZC:g} mm(모델 {M_ZC:g} — 너트를 쥔 손을 위해 앞으로)"))

    # 2 나사산 모양
    ts = thread_shape()
    ok = abs(ts["pitch"] - P) < 0.05 and abs(ts["tilt"] - FLANK_H) < 2.0 and ts["crest_b"] >= 2.0 and ts["crest_n"] >= 2.0 and ts["engage"] >= 0.8
    rows.append(K.row(f"나사산: {STARTS}줄 오른나사, 한 바퀴 {LEAD:g} mm(모델과 같음), 산마루 2 mm 이상, 물리는 깊이 0.8 mm 이상(몸통·너트를 축 면으로 잘라 잼)", ok,
                      f"이웃 산 사이 {ts['pitch']:.2f} mm, {STARTS}줄이라 한 바퀴 {ts['pitch'] * STARTS:.1f} mm(모델 {M_LEAD:g}, {M_STARTS}줄). 옆면이 수평과 이루는 각 {ts['tilt']:.1f}°(축 단면), "
                      f"몸통 산마루 {ts['crest_b']:.2f} mm, 너트 산마루 {ts['crest_n']:.2f} mm, 물리는 깊이 {ts['engage']:.2f} mm(바깥 지름 {2 * R_OUT:g}, 골 지름 {2 * R_ROOT:g})"))

    # 3 실제 나선 입체 틈·겹침
    worst, where = 0.0, ""
    ycs = [YN_LO + (YN_HI - YN_LO) * k / 10 for k in range(11)]
    for yc in ycs:
        th = theta_at(yc)
        v = vol(stock_piece(th, yc) ^ nut_at(th))
        if v > worst:
            worst, where = v, f"너트 높이 {yc:.0f}"
    for yc in (YN_LO + 3, YN_MID, YN_HI - 3):
        th = theta_at(yc)
        Bp = stock_piece(th, yc)
        for dx, dyy in ((0.3, 0), (-0.3, 0), (0, 0.3), (0, -0.3)):
            v = vol(Bp ^ nut_at(th, dx=dx, dyy=dyy))
            if v > worst:
                worst, where = v, f"너트 높이 {yc:.0f}, 옆으로 0.3 밀림"
    gap3 = float(stock_piece(0.0, YN_MID).min_gap(nut_at(0.0), 2.0))
    rad = _free(lambda s: vol(stock_piece(0.0, YN_MID) ^ nut_at(0.0, dx=s)), 1.5)
    rows.append(K.row("몸통과 너트의 실제 나선 입체: 겹침 0.01 세제곱 mm 이하(끝에서 끝까지 11자세 + 옆으로 0.3 mm 밀린 12자세), 면 사이 틈 0.25~0.4 mm",
                      worst <= 0.01 and 0.25 <= gap3 <= 0.4 and rad is not None and rad >= 0.3,
                      f"가장 큰 겹침 {worst:.5f} 세제곱 mm{(' (' + where + ')') if where else ''}. 두 나선 입체 사이 가장 가까운 틈 {gap3:.3f} mm(축 방향으로 {U_SHIFT:g} 띄운 것이 급한 나선이라 면에 수직으로는 이만큼). "
                      + (f"너트를 옆으로 밀면 {rad:.2f} mm 에서 닿아요" if rad else "너트가 옆으로 빠짐")))

    # 4 움직임: 너트 40 mm 에 몸통 한 바퀴(입체로)
    t0, t1 = theta_at(YN_LO + 3), theta_at(YN_HI - 3)
    ths = [t0 + (t1 - t0) * k / 6 for k in range(7)]
    mids, plays = [], []
    for th in ths:
        up, dn = axial_free(th)
        if up is None or dn is None:
            mids.append(None)
            continue
        mids.append(rise(th) + (up - dn) / 2)
        plays.append(up + dn)
    okm = all(m is not None for m in mids)
    if okm:
        A = np.vstack([np.array(ths) / 360.0, np.ones(len(ths))]).T
        slope, icpt = np.linalg.lstsq(A, np.array(mids), rcond=None)[0]
        dev = max(abs(m - (slope * t / 360.0 + icpt)) for t, m in zip(ths, mids))
    else:
        slope, dev = 0.0, 9.0
    turns = STROKE / abs(slope) if slope else 0.0
    rows.append(K.row("너트를 40 mm 밀면 몸통 한 바퀴, 한 번 훑기(50 mm)에 1.25 바퀴, 너트가 올라가면 위에서 보아 시계 방향(입체로 잼)",
                      okm and abs(slope + HAND * LEAD) < 0.1 and dev < 0.05 and abs(turns - 1.25) < 0.01,
                      f"몸통을 7자세로 돌려 가며 너트를 위아래로 밀어 나사산이 닿는 두 곳의 가운데를 쟀어요: 몸통이 시계 반대로 한 바퀴 돌 때 너트는 {abs(slope):.2f} mm {'내려가요' if slope < 0 else '올라가요'}. "
                      f"곧 너트를 {abs(slope):.1f} mm 올리면 몸통이 시계 방향으로 한 바퀴예요. 곧은 줄에서 벗어난 것 최대 {dev:.3f} mm. "
                      f"끝에서 끝 {STROKE:g} mm 에 {turns:.2f} 바퀴(모델 「너트 1.0 에 몸통 1.25 바퀴」의 50배)"))

    # 5 헛움직임
    play = max(plays) if plays else 9.0
    back = play / LEAD * 360.0
    said = f"{2 * U_SHIFT:.1f} mm 쯤 헛움직인"
    rows.append(K.row("방향을 바꿀 때 헛움직임(나사산 사이 축 방향 놀음): 학생 글의 숫자가 입체로 잰 값과 맞음", play < 1.5 and abs(play - 2 * U_SHIFT) < 0.1 and said in STEP_TEXT[-1],
                      f"너트가 몸통 위에서 축 방향으로 {min(plays):.2f}~{play:.2f} mm 놀아요. 방향을 바꾸면 너트가 그만큼(몸통으로는 {back:.0f}°) 헛움직인 뒤에 몸통이 돌아요. 마지막 단계 글에 「{said}」로 적었어요"))

    # 6 밀어서 도는 조건(고르게 쥐고 밀 때)
    tilt = ts["tilt"]
    lam_d = math.degrees(lam())
    an = math.degrees(alpha_n(tilt))
    mu_eff = {mu: mu / math.cos(alpha_n(tilt)) for mu in (MU_LO, MU_HI)}
    Ws, Wh = weights()
    yws = [YN_LO + (YN_HI - YN_LO) * k / 4 for k in range(5)]
    nets = {mu: min(turn_net(mu, tilt_deg=tilt, yc=y) for y in yws) for mu in (MU_LO, MU_HI)}
    ml = min(lock_mu(tilt_deg=tilt, yc=y) for y in yws)
    ml3 = min(lock_mu(F=3.0, tilt_deg=tilt, yc=y) for y in yws)
    ml0 = lock_mu(tilt_deg=tilt, side=0.0)
    ml_full = lock_mu(tilt_deg=tilt, r_bump=BUMP_R1)
    mu_self = math.tan(lam()) * math.cos(alpha_n(tilt))       # 나사산 마찰만으로 잠기는 마찰 계수
    rows.append(K.row("밀어서 도는 조건: 받침 마찰·무게까지 넣어 잠기기 시작하는 마찰 계수가 0.5 의 1.4배(0.7) 이상(손 10 뉴턴과 살살 3 뉴턴, 너트 자리 5곳)",
                      math.tan(lam()) > 2.0 * mu_eff[MU_HI] and nets[MU_LO] > 0 and nets[MU_HI] > 0 and min(ml, ml3) >= 0.7,
                      f"리드각(나사산 비탈이 수평과 이루는 각, 피치 반지름 {R_M:g} 에서) {lam_d:.1f}°, 탄젠트 {math.tan(lam()):.2f}. 옆면 각 {tilt:.1f}°(축 단면)는 나사산에 수직인 면에서 {an:.1f}° 라 "
                      f"마찰이 그 코사인으로 나눈 만큼 커져 0.3 은 {mu_eff[MU_LO]:.2f}, 0.5 는 {mu_eff[MU_HI]:.2f}(나사산 마찰만으로 잠기는 마찰 계수 {mu_self:.2f}). "
                      f"돌리는 힘 = 미는 힘 곱하기 피치 반지름 곱하기 tan(리드각 빼기 마찰각). 막는 힘 = 내릴 때 아래 돌기에 실리는 미는 힘 + 몸통 무게 {Ws:.2f} + 머리 무게 {Wh:.2f} 뉴턴과 위 돌기에 실리는 머리 무게의 끝 마찰"
                      f"(돌기 끝 평면 지름 {2 * BUMP_R1:g} 의 마찰 반지름 {R_FRIC:.2f}) + 손이 축에서 11° 비껴 밀어 생기는 옆 힘 {SIDE_K:g}배를 두 굴대(날 반지름 {BIT_R:g}, 위 굴대 {PIN_R:g})가 너트 자리에 따라 나눠 받는 마찰. "
                      f"너트는 손이 쥐어 그 돌림 힘만큼 손에 되돌아와요(7번). 마찰 0.3 에서 남는 돌림 힘 {nets[MU_LO]:.1f}, 0.5 에서 {nets[MU_HI]:.1f} 뉴턴·mm. "
                      f"잠기기 시작하는 마찰 계수 {ml:.2f}(0.5 의 {ml / 0.5:.2f}배), 살살 3 뉴턴으로 밀 때(무게 몫이 커짐) {ml3:.2f}, 옆 힘 없이 곧게 밀면 {ml0:.2f}. "
                      f"돌기 끝 마찰 반지름을 끝 반지름 {BUMP_R1:g} 전체로 잡아도 {ml_full:.2f}"))

    # 7 손이 너트를 잡는 힘·고르지 않게 밀 때 기울어 끼임
    t_nut = MU_HI * (R_FRIC * (PUSH_N + Ws + 2 * Wh) + SIDE_K * PUSH_N * journal_r(YN_LO))   # 너트가 받는 돌림 힘 = 몸통을 돌리는 데 드는 돌림 힘(마찰 0.5)
    f_hold = t_nut / WAIST_R
    phi3 = math.atan(MU_LO / math.cos(alpha_n(tilt)))
    t_slip = PUSH_N * R_M * math.tan(lam() - phi3)           # 몸통을 다른 손으로 꽉 막고 밀 때 너트가 손 안에서 돌려는 힘(마찰 0.3)
    e_grip = GRIP_K * E_PUSH
    ml_grip = min(lock_mu(tilt_deg=tilt, e=e_grip, side=0.0, yc=y) for y in yws)
    ml_grip_s = min(lock_mu(tilt_deg=tilt, e=e_grip, yc=y) for y in yws)
    ml_one = lock_mu(tilt_deg=tilt, e=E_PUSH, side=0.0)
    lo_, hi_ = 0.0, E_PUSH
    for _ in range(40):
        mid = (lo_ + hi_) / 2
        if min(lock_mu(tilt_deg=tilt, e=mid, side=0.0, yc=y) for y in (YN_LO, YN_HI)) >= 0.7:
            lo_ = mid
        else:
            hi_ = mid
    rows.append(K.row("너트는 손으로 쥐어 돌지 않게 잡음(원본처럼 안내 없음): 잡는 힘이 작고, 감싸 쥔 손가락 힘이 6 대 4 로 쏠려도(11° 비껴 미는 옆 힘까지 겹쳐도) 잠기기 시작하는 마찰 계수 0.7 이상(너트가 기울어 끼는 마찰까지 넣음)",
                      f_hold < 1.0 and ml_grip >= 0.7 and ml_grip_s >= 0.7 and "손가락 여러 개로 빙 둘러 감싸 쥐고" in STEP_TEXT[-1] and "테 한쪽만 밀면" in STEP_TEXT[-1],
                      f"손 {PUSH_N:g} 뉴턴으로 밀 때 너트가 받는 돌림 힘은 몸통을 돌리는 데 드는 만큼(받침 마찰, 마찰 0.5) {t_nut:.1f} 뉴턴·mm 라, 허리(반지름 {WAIST_R:g})를 쥔 손가락에 옆으로 {f_hold:.2f} 뉴턴이면 버텨요"
                      f"(몸통을 다른 손으로 꽉 막고 밀면 {t_slip:.0f} 뉴턴·mm, 손가락에 {t_slip / WAIST_R:.0f} 뉴턴 — 그때는 너트가 손 안에서 돌아요). "
                      f"힘이 축에서 비껴 걸리면 나사산 옆면이 다 못 받는 몫만큼 너트가 기울어 위·아래 끝이 몸통을 누르고(물림 길이 가장 짧을 때 {L_ENG_MIN:.1f} mm), 그 마찰이 미는 힘을 빼앗고 몸통을 거꾸로 돌려요. "
                      f"맞은편 손가락이 6 대 4 로 밀면(합친 힘이 축에서 {e_grip:.1f} mm 비낌) 잠기기 시작하는 마찰 계수 {ml_grip:.2f}(0.5 의 {ml_grip / 0.5:.2f}배), 거기에 11° 비껴 미는 옆 힘까지 겹치면 {ml_grip_s:.2f}. "
                      f"곧게 밀 때 0.7 까지 버티는 비낌은 {lo_:.1f} mm 예요. 손가락 하나로 테 한쪽({E_PUSH:.1f} mm)만 밀면 {ml_one:.2f} 에서 잠겨 몸통이 잘 안 돌아서(너트 길이를 늘려도 거의 안 바뀜), "
                      "마지막 단계 글에 고르게 감싸 쥐라고 적었어요"))

    # 8 끝 멈춤(입체로): 아래는 몸통의 턱, 위는 머리 코
    sh = shoulder_local()
    hd0, hd1 = head_local(), head_local().translate((0, 0, G_PLAY))
    d_lo = _free(lambda d: ovl(nut_at(theta_at(YN_LO + 3 - d)), sh), 6.0, it=14)
    d_hi = _free(lambda d: ovl(nut_at(theta_at(YN_HI - 3 + d)), hd0), 6.0, it=14)
    d_hi1 = _free(lambda d: ovl(nut_at(theta_at(YN_HI - 3 + d)), hd1), 6.0, it=14)
    y_lo, y_hi, y_hi1 = YN_LO, YN_HI, YN_HI + G_PLAY
    if None in (d_lo, d_hi, d_hi1):
        rows.append(K.row("너트 끝 멈춤", False, "너트가 턱이나 머리 코에 닿지 않음"))
    else:
        y_lo, y_hi, y_hi1 = YN_LO + 3 - d_lo, YN_HI - 3 + d_hi, YN_HI - 3 + d_hi1
        e_lo = min(y_lo + NUT_H / 2, Y_T1) - max(y_lo - NUT_H / 2, Y_S)
        e_hi = min(y_hi1 + NUT_H / 2, Y_T1) - max(y_hi1 - NUT_H / 2, Y_S)
        ov_stop = max(vol(stock_piece(theta_at(y), y) ^ nut_at(theta_at(y))) for y in (y_lo, y_hi1))
        trav = y_hi - y_lo
        rows.append(K.row("너트 끝 멈춤(입체를 밀어 봄): 아래는 몸통의 턱, 위는 머리 코. 멈춘 자리에서도 나사에 다 물려 있음",
                          abs(trav - STROKE) < 0.1 and min(e_lo, e_hi) >= NUT_H - 2.0 and ov_stop <= 0.01,
                          f"너트를 나선을 따라 내리면 가운데 높이 {y_lo:.2f}(아랫면 {y_lo - NUT_H / 2:.2f} = 턱 윗면)에서, 올리면 {y_hi:.2f}(윗면 {y_hi + NUT_H / 2:.2f} = 코 아랫면)에서 멈춰요. "
                          f"오르내리는 거리 {trav:.2f} mm(모델 {STROKE:g}). 위로 세게 밀어 머리가 {G_PLAY:g} mm 들리면 {y_hi1 - y_hi:.2f} mm 더 가요. "
                          f"멈춘 자리에서 너트가 나사에 물린 길이 아래 {e_lo:.1f}·위 {e_hi:.1f} mm(너트 높이 {NUT_H:g}), 나선 입체 겹침 {ov_stop:.4f}"))

    # 9 받침(굴대·돌기·틈)
    lift = _free(lambda s: ovl(head_asm(dy=s), S["bracket"]), 2.0)
    st_dx = _free(lambda s: ovl(stock_asm(0.0, dx=s), S["block"]), 1.0)
    st_dz = _free(lambda s: ovl(stock_asm(0.0, dz=s), S["block"]), 1.0)
    hd_dx = _free(lambda s: vol(head_local().translate((s, 0, 0)) ^ pin_local()), 1.0)
    rest_bot = ovl(stock_asm(0.0), S["block"])
    sink = ovl(stock_asm(0.0, dy=-0.05), S["block"])
    rest_top = vol(head_local() ^ stock_local())
    sink_top = vol(head_local().translate((0, 0, -0.05)) ^ stock_local())
    hd_turn = _free(lambda d: ovl(to_asm(head_local().rotate((0, 0, d))), S["bracket"]), 10.0)
    ins_bit = BLK_Y1 - Y_TIP - G_PLAY
    ins_pin = PIN_TOP - Y_N0
    ok9 = (lift is not None and abs(lift - G_PLAY) < 0.05 and st_dx is not None and 0.15 <= st_dx <= 0.3 and st_dz is not None and 0.15 <= st_dz <= 0.3
           and hd_dx is not None and 0.15 <= hd_dx <= 0.3 and rest_bot <= 0.01 and sink > 1e-3 and rest_top <= 0.01 and sink_top > 1e-4 and hd_turn is not None and hd_turn < 5.0 and ins_bit >= 6.0)
    rows.append(K.row("몸통 받침: 날은 받침 나무 구멍, 위 굴대는 머리 구멍에서 돌고, 두 끝이 작은 돌기에 얹힘. 위아래 틈 0.5 mm, 머리는 혀에 걸려 안 돎(입체를 밀어 봄)", ok9,
                      (f"날 끝이 구멍 바닥 돌기에 얹혀 아래로는 못 가고(0.05 mm 내리면 겹침 {sink:.3f}), 머리는 위 굴대 끝에 돌기로 얹혀요(0.05 mm 내리면 겹침 {sink_top:.4f}). "
                       f"위로 밀면 몸통과 머리가 {lift:.2f} mm 들린 뒤 갓 윗면이 걸이 팔에 닿아요. 날은 구멍 속에서 옆으로 {st_dx:.2f}·{st_dz:.2f} mm, 위 굴대는 머리 속에서 {hd_dx:.2f} mm 놀아요(한쪽 0.2). "
                       f"날은 들려도 구멍에 {ins_bit:g} mm, 위 굴대는 머리에 {ins_pin:.1f} mm 들어가 있어요. 머리를 돌려 보면 {hd_turn:.1f}° 에서 혀에 걸려요")
                      if None not in (lift, st_dx, st_dz, hd_dx, hd_turn) else "받침이 안 맞음"))

    # 10 부품 겹침(밀며)
    worst, where = 0.0, ""
    fixed = {k: S[k] for k in ("board", "base", "block", "bracket", "skJ", "skL", "skB0", "skB1")}
    nmv = 0
    for k in range(9):
        for lifted in (0.0, G_PLAY):
            if lifted and k % 2:
                continue
            yc = YN_LO + (YN_HI - YN_LO) * k / 8 + lifted
            th = theta_at(yc)
            nmv += 1
            mv = dict(stock=stock_asm(th, dy=lifted), nut=nut_asm(th), head=head_asm(dy=lifted))
            for a, b in (("stock", "nut"), ("stock", "head"), ("nut", "head")):
                v = ovl(mv[a], mv[b])
                if v > worst:
                    worst, where = v, f"({KO[a]}와 {KO[b]}, 너트 {yc:.0f}{', 들림' if lifted else ''})"
            for a in mv:
                for nm, s in fixed.items():
                    v = ovl(mv[a], s)
                    if v > worst:
                        worst, where = v, f"({KO[a]}와 {KO[nm]}, 너트 {yc:.0f}{', 들림' if lifted else ''})"
    ws = 0.0
    allst = dict(fixed, head=S["head"])
    ks = list(allst)
    for i, a in enumerate(ks):
        for b in ks[i + 1:]:
            ws = max(ws, ovl(allst[a], allst[b]))
    rows.append(K.row(f"부품 겹침 0.01 세제곱 mm 이하(너트를 끝에서 끝까지 밀며 {nmv}자세, 그중 몸통·머리가 들린 5자세. 몸통·너트·머리 대 걸이·받침 나무·꼬치·뒤판·바닥판, 고정된 것끼리)",
                      worst <= 0.01 and ws <= 0.01, f"움직이는 것 가장 큰 겹침 {worst:.4f} 세제곱 mm {where if worst > 1e-4 else ''}, 고정된 것끼리 {ws:.4f}"))

    # 11 손가락 자리
    gmin, gwho, gb = 9e9, "", 9e9
    pos = [(YN_LO + (YN_HI - YN_LO) * k / 6, 0.0) for k in range(7)] + [(YN_HI + G_PLAY, G_PLAY)]
    for yc, lf in pos:
        g = hand_gaps(yc, theta_at(yc), lf)
        for k_, v in g.items():
            if k_ in ("board", "base"):
                gb = min(gb, v)
            elif v < gmin:
                gmin, gwho = v, KO[k_]
    rows.append(K.row("손가락 자리: 너트 테 바깥을 두께 16 mm 로 감싼 손이 끝에서 끝까지(끝에서 세게 밀어 머리가 들린 자리 포함) 다른 부품·돌고 있는 몸통·뒤판·바닥판에서 12 mm 이상",
                      gmin >= FINGER_GAP and gb >= FINGER_GAP,
                      f"{len(pos)}자세: 가장 가까운 부품({gwho})에서 {gmin:.1f} mm, 뒤판·바닥판에서 {gb:.1f} mm. 너트의 두 끝은 테보다 가는 턱(지름 {2 * SHO_R:g})과 코(지름 {2 * NOSE_R:g})가 받아서 "
                      f"끝까지 밀어도 손가락이 물림쇠·머리에 끼지 않아요"))

    # 12 몸통 층 사이 응력(옆으로 10 뉴턴)
    ss = [stock_stress(yc) for yc in (YN_LO, (YN_LO + YN_MID) / 2, YN_MID, (YN_MID + YN_HI) / 2, YN_HI)]
    sw = max(ss, key=lambda d: d["sigma"])
    rows.append(K.row("세워 뽑는 몸통의 층 사이 응력: 너트에 손 10 뉴턴이 어느 쪽으로 걸려도(옆으로 밀기·테 끝을 축 방향으로 밀기·그 사이) 10 메가파스칼 미만(0.5 mm 마다 잘라 잼, 나사 부분은 골 지름 단면)",
                      sw["sigma"] < SIGMA_MAX,
                      f"받침은 두 굴대 가운데(높이 {YB0:g}·{YB1:g}, {SPAN_J:.0f} mm 사이), 너트 자리 5곳. 옆 몫은 가운데 짐, 축 몫을 테 끝(축에서 {NUT_R:g})에서 밀면 생기는 돌림을 더해 가장 나쁜 방향으로 잡았어요. "
                      f"가장 센 곳은 높이 {sw['y']:.1f}(굽힘 {sw['M']:.0f} 뉴턴·mm, 단면 계수 {sw['Z']:.1f} 세제곱 mm) {sw['sigma']:.2f}. "
                      f"나사 부분은 나선 산을 빼고 골 지름 {2 * R_ROOT:g} 원으로만 셈(산까지 넣은 실제 단면이면 더 작아요). 날 지름 {2 * BIT_R:g}, 위 굴대 지름 {2 * PIN_R:g}"))

    # 13 억지로 밀 때(끝에서 10 뉴턴)
    a_lo = hslice(nut_at(theta_at(y_lo)), Y_S + 0.05).intersection(Point(0, 0).buffer(SHO_R, 96)).area
    a_hi = hslice(nut_at(theta_at(y_hi)), Y_N0 - 0.05).intersection(Point(0, 0).buffer(NOSE_R, 96).difference(Point(0, 0).buffer(BORE_R, 64))).area
    p_bump = PUSH_N / (math.pi * BUMP_R1 ** 2)
    a_bit = min(A for y, Z, A in _stock_moduli() if y < Y_BIT1)
    a_pin = min(A for y, Z, A in _stock_moduli() if y > Y_T1 + 0.5)
    hs = head_stress()
    bs = bracket_stress()
    A_sk = math.pi * K.SKEWER_D ** 2 / 4
    f_pair = PUSH_N * ZC / (BOARD_TOP - BL_Y0)          # 위로 미는 힘이 걸이를 젖히는 돌림을 앞판 위쪽(뒤판 앞면)과 뒤 날개 아래 끝(뒤판 뒷면)이 맞서 받는 힘
    tau_br = 2 * PUSH_N / (2 * 2 * A_sk)                 # 걸이 꼬치 둘, 두 면 전단(위 + 옆 힘을 더해 크게)
    tau_blk = PUSH_N / (2 * A_sk)                        # 받침 나무 꼬치 둘, 한 면 전단(옆 힘)
    t_rim = NUT_H - 22.0 + 4.0                           # 위 테 두께(허리 비탈 위 ~ 모따기 아래, 얇게 잡음)
    sig_rim = 6 * PUSH_N * ((NUT_R - WAIST_R) / 2) / (2 * math.pi * WAIST_R * 0.25 * t_rim ** 2)   # 한 손가락에 몰린 힘을 테 둘레 4분의 1 이 받음
    ok13 = (PUSH_N / a_lo < SIGMA_MAX and PUSH_N / a_hi < SIGMA_MAX and p_bump < SIGMA_MAX and PUSH_N / a_bit < SIGMA_MAX and PUSH_N / a_pin < SIGMA_MAX
            and hs["sigma"] < SIGMA_MAX and bs["sigma"] < INLAYER_MAX and tau_br < TAU_BAMBOO and tau_blk < TAU_BAMBOO and sig_rim < INLAYER_MAX)
    rows.append(K.row("끝까지 민 뒤 억지로 밀 때(손 10 뉴턴)·옆으로 밀 때 힘이 지나가는 길: 출력물 층 사이 10, 층을 따라 15, 대나무 전단 10 미만", ok13,
                      f"아래 끝: 너트에서 턱(닿는 넓이 {a_lo:.0f} 제곱 mm, 누름 {PUSH_N / a_lo:.2f}), 몸통(날 가장 가는 곳 {a_bit:.0f} 제곱 mm, {PUSH_N / a_bit:.2f}), 구멍 바닥 돌기(지름 {2 * BUMP_R1:g}, {p_bump:.1f}), 받침 나무, 바닥판으로. "
                      f"위 끝: 너트에서 머리 코(닿는 넓이 {a_hi:.0f} 제곱 mm, {PUSH_N / a_hi:.2f}), 머리 갓, 걸이 팔로. 몸통이 위로 밀릴 때는 위 굴대(가장 가는 곳 {a_pin:.0f} 제곱 mm, {PUSH_N / a_pin:.2f}) 끝 돌기로 머리에. "
                      f"머리(갓을 바닥에 뽑아 층이 가로): 위 굴대가 코 끝을 옆으로 10 뉴턴 밀고 위로 10 뉴턴 누를 때 가장 센 층(높이 {hs['y']:.1f}) {hs['sigma']:.2f}. "
                      f"걸이(눕혀 뽑아 층을 따라감): 위로 10 과 옆으로 10 뉴턴에 {bs['where']} {bs['sigma']:.2f}. 걸이 꼬치 두 개(두 면 전단) {tau_br:.2f}, 받침 나무 꼬치 {tau_blk:.2f}. 너트 테 굽힘 {sig_rim:.2f}. "
                      f"위로 미는 힘(팔 위 뒤판에서 {ZC:g} mm)이 걸이를 앞으로 젖히려 하면 앞판 위쪽이 뒤판 앞면을, 뒤 날개 아래 끝이 뒤판 뒷면을 {f_pair:.0f} 뉴턴으로 눌러 받아요. "
                      "걸이가 앞으로 가는 것은 뒤 날개가 막아서, 앞에서 꽂은 꼬치를 뽑는 쪽(앞)으로는 힘이 안 걸리고 꼬치는 들림·옆 힘만 받아요"))

    # 14 걸이가 안 빠짐
    holder = S["board"] + S["skB0"] + S["skB1"]
    br = S["bracket"]
    up_b = _free(lambda s: ovl(br.translate((0, s, 0)), holder), 3.0)
    fw_b = _free(lambda s: ovl(br.translate((0, 0, s)), holder), 3.0)
    bk_b = _free(lambda s: ovl(br.translate((0, 0, -s)), holder), 3.0)
    sd_b = _free(lambda s: ovl(br.translate((s, 0, 0)), holder), 3.0)
    rest_b = ovl(br, holder)
    ok14 = None not in (up_b, fw_b, bk_b, sd_b) and max(up_b, fw_b, bk_b, sd_b) < 0.5 and rest_b <= 0.01
    rows.append(K.row("머리 걸이가 위·앞·뒤·옆으로 안 빠짐(꼬치를 꽂은 채 입체를 밀어 봄)", ok14,
                      f"위로 {up_b:.2f}, 앞으로 {fw_b:.2f}, 뒤로 {bk_b:.2f}, 옆으로 {sd_b:.2f} mm 가면 꼬치나 뒤판에 닿아요. 쉬는 자리 겹침 {rest_b:.4f}"
                      if None not in (up_b, fw_b, bk_b, sd_b) else "걸이가 빠짐"))

    # 15 기울기(받침 길이)
    span = (PIN_TOP + Y_N0) / 2 - (Y_TIP + BLK_Y1) / 2
    tilt_st = (2 * 0.2) / span
    tilt_nut = 2 * C_R / (NUT_H - 1.5)
    tilt_head = 2 * 0.2 / (PIN_TOP - Y_N0)
    rim_move = NUT_R * math.sin(tilt_nut)
    # 몸통을 기울인 입체: 아래 받침 가운데 둘레로 tilt_st 만큼 — 받침 나무·머리 외에 닿는 것 없음
    yb = (Y_TIP + BLK_Y1) / 2
    st_t = to_asm(stock_local().translate((0, 0, -yb)).rotate((math.degrees(tilt_st), 0, 0)).translate((0, 0, yb)))
    hit_t = max(ovl(st_t, S[k]) for k in ("bracket", "board", "base", "skJ", "skL"))
    gap_h = float(S["head"].min_gap(S["bracket"], 5.0))
    rows.append(K.row("기울어도 안 닿음: 몸통·머리·너트가 굴대·나사 틈만큼 기울 때(틈 나누기 받침 길이)", tilt_st < 0.01 and rim_move < 1.0 and hit_t <= 0.01,
                      f"몸통은 아래 받침(구멍 {BLK_Y1 - Y_TIP:g} mm)과 위 받침(머리 속 {PIN_TOP - Y_N0:.1f} mm)이 {span:.0f} mm 떨어져 {math.degrees(tilt_st):.2f}° 까지만 기울어요(그만큼 기울인 입체가 걸이·뒤판·바닥판에 겹침 {hit_t:.4f}). "
                      f"머리는 위 굴대에서 {math.degrees(tilt_head):.1f}° 까지, 너트는 나사 위에서 {math.degrees(tilt_nut):.1f}° 까지 기울어 테 끝이 {rim_move:.2f} mm 움직여요(너트 둘레에는 손뿐). "
                      f"머리와 걸이는 혀와 홈 사이 {gap_h:.2f} mm 틈 안에서 움직여요"))

    # 16 조립 순서
    pw, pwhere = 0.0, ""
    placed = {k: S[k] for k in ("board", "base")}

    def test(label, m):
        nonlocal pw, pwhere
        for kk, mb in placed.items():
            v = ovl(m, mb)
            if v > pw:
                pw, pwhere = v, f"({label}·{KO.get(kk, kk)})"
    for dy in (40.0, 20.0, 10.0, 4.0, 1.0):
        test(f"받침 나무 꼬치 {dy:g} mm 위", S["skJ"].translate((0, dy, 0)) + S["skL"].translate((0, dy, 0)))
    placed.update(skJ=S["skJ"], skL=S["skL"])
    for dy in (40.0, 15.0, 7.0, 3.0, 0.5):
        test(f"받침 나무 {dy:g} mm 위", S["block"].translate((0, dy, 0)))
    placed["block"] = S["block"]
    for dy in (60.0, 30.0, 15.0, 8.0, 3.0, 0.5):                  # 몸통만 세워 날을 받침 나무 구멍에
        test(f"몸통 {dy:g} mm 위", stock_asm(0.0, dy=dy))
    placed["stock"] = stock_asm(0.0)
    for yc in (PIN_TOP + NUT_H / 2 + 5, PIN_TOP + NUT_H / 2 - 5, Y_T1 + NUT_H / 2 + 1):   # 나사에 닿기 전: 서 있는 몸통 위 굴대 위로 곧게
        v = vol(stock_local() ^ nut_local().translate((0, 0, yc - YN_MID)))
        if v > pw:
            pw, pwhere = v, f"(너트가 위 굴대를 지날 때, 높이 {yc:.0f})"
        test(f"너트 높이 {yc:.0f}", nut_asm(0.0).translate((0, yc - YN_MID, 0)))
    for yc in (YN_HI + 10, YN_HI + 4, YN_HI, YN_MID):            # 너트를 밀어 내리면 몸통이 돌며 나선을 따라 내려감
        th = theta_at(yc)
        v = vol(stock_local().rotate((0, 0, th)) ^ nut_at(th))
        if v > pw:
            pw, pwhere = v, f"(너트를 밀어 내릴 때, 높이 {yc:.0f})"
        st_th = to_asm(stock_local().rotate((0, 0, th)))
        for kk in ("block", "board", "base", "skJ", "skL"):
            for nm_, mm_ in (("몸통", st_th), ("너트", nut_asm(th))):
                v = ovl(mm_, placed[kk])
                if v > pw:
                    pw, pwhere = v, f"({nm_}·{KO[kk]}, 너트 높이 {yc:.0f})"
    placed["nut"] = nut_asm(0.0)
    for dy in (40.0, 15.0, 8.0, 3.0, 0.4):
        test(f"머리 {dy:g} mm 위", head_asm(dy=dy))
    placed["head"] = S["head"]
    for dy in (60.0, 30.0, 15.0, 8.0, 4.0, 2.0, 0.4):
        test(f"걸이 {dy:g} mm 위", S["bracket"].translate((0, dy, 0)))
    placed["bracket"] = S["bracket"]
    for dz in (25.0, 15.0, 8.0, 3.0, 0.5):
        test(f"걸이 꼬치 {dz:g} mm 앞", skewer_br(HOLES_BR[0], dz) + skewer_br(HOLES_BR[1], dz))
    rows.append(K.row("조립 순서(실제 입체로): 바닥 꼬치, 받침 나무(위에서), 몸통(위에서), 서 있는 몸통 위 끝으로 너트를 끼워 밀어 내림, 머리(위에서), 걸이(위에서), 걸이 꼬치(앞에서) 차례로 걸리는 곳 없음",
                      pw <= 0.01, f"넣는 쪽으로 물려 둔 자리마다 이미 있는 부품과 가장 큰 겹침 {pw:.4f} 세제곱 mm {pwhere if pw > 1e-4 else ''}".rstrip()))

    # 17 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    blk_in = SK_BLK - K.BASE_T
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·물림·끝 자리", lens_ok and 6 <= blk_in < BLK_PIN_D and WING_D >= 2.5 and 3.0 <= SK_BR_OUT <= 8.0,
                      f"받침 나무 꼬치 {SK_BLK} mm: 바닥판 {K.BASE_T:g} 과 받침 나무 속 {blk_in:g} mm(막힌 구멍 {BLK_PIN_D:g}), 아래 끝은 바닥판 밑면과 같아요. "
                      f"걸이 꼬치 {SK_BR} mm: 앞에서 앞판 {FL_T:g}, 뒤판 {K.BOARD_T:g}, 틈 {BR_GAP:g}, 뒤 날개 속 {WING_D:g} mm(막힌 구멍, 뒷면까지 살 {BL_T - WING_D:g})를 지나고 앞판 앞으로 {SK_BR_OUT:.1f} mm 나와 손으로 잡고 뺄 수 있어요. "
                      f"앞에서 꽂는 길은 팔 아래(꼬치 위 끝과 팔 사이 {ARM_Y0 - K.hole(HOLES_BR[0])[1] - R_SK:.1f} mm), 머리 갓 바깥(가로 {abs(K.hole(HOLES_BR[0])[0]) - R_SK - CAP_R:.1f} mm)이에요"))

    # 18 살 두께
    walls = dict(머리_코=NOSE_R - BORE_R, 머리_굴대구멍위=Y_HT - POCK_D - POCK_HZ - Y_BC, 머리_골옆=CAP_R - 1.0 - POCK_HZ,
                 너트_허리=WAIST_R - R_NUT_OUT, 받침나무_구멍바닥=Y_FLOOR - K.BASE_TOP,
                 받침나무_구멍사이=math.hypot(10.0, fl[0][1] - ZC) - HOLE_R - K.FIT_D / 2, 받침나무_꼬치구멍옆=BLK_HW - 10.0 - K.FIT_D / 2,
                 걸이_구멍아래=K.hole(HOLES_BR[0])[1] - K.FIT_D / 2 - FL_Y0, 걸이_구멍과팔=ARM_Y0 - K.hole(HOLES_BR[0])[1] - K.FIT_D / 2,
                 걸이_구멍끝뒤=BL_T - WING_D, 걸이_뒤날개구멍아래=K.hole(HOLES_BR[0])[1] - K.FIT_D / 2 - BL_Y0,
                 걸이_구멍옆=BR_HW - max(abs(K.hole(h)[0]) for h in HOLES_BR) - K.FIT_D / 2 * SQ2, 몸통_골지름=2 * R_ROOT, 몸통_위굴대=2 * PIN_R)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    pname = dict(stock="몸통", nut="너트", head="머리", bracket="걸이", block="받침 나무")
    thin = {pname[p["file"][4:-4]]: thin_spots(p["make"]()) for p in PARTS}
    t_worst = max(v[0] for v in thin.values())
    rows.append(K.row("살 두께 2 mm 이상(치수로 셈 + 실제 출력 입체를 0.4 mm 층마다 잘라 지름 2 mm 원이 못 지나가는 곳 찾기)", wmin >= K.MIN_WALL - 1e-9 and t_worst <= 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}), 계산한 살 {len(walls)}곳. 층마다 자른 단면에서 2 mm 보다 가는 살: "
                      + ", ".join(f"{k} {v[0]:.1f} 제곱 mm" for k, v in thin.items())))

    # 19 출력
    rep, ok_ov, ok_wt, ok_bed = [], True, True, True
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m)
        wt = _watertight(m)
        pieces = len(m.decompose())
        bb = m.bounding_box()
        rep.append(f"{pname[p['file'][4:-4]]} 공중 {area:.1f} 제곱 mm, {'물샐틈없음' if wt else '구멍 있음'}, 높이 {bb[5] - bb[2]:.0f}")
        ok_ov &= area < 3.0 and pieces == 1 and abs(bb[2]) < 1e-6
        ok_wt &= wt
        ok_bed &= (bb[3] - bb[0]) < K.BED and (bb[4] - bb[1]) < K.BED
    rows.append(K.row("출력: 서포트 없이 뽑힘(층마다 아래층보다 45° 넘게 나간 곳 없음), 한 덩어리, 바닥 높이 0, STL 이 물샐틈없음(저장했다 다시 읽음)", ok_ov and ok_wt and ok_bed, "; ".join(rep)))

    # 20 무대 안·구멍
    rows.append(K.row("무대 안(뒤판 가로 안, 받침 나무는 바닥판 안), 구멍 크기",
                      BLK_Z1 < 63.0 and NUT_R + FINGER_T < 115 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(HOLE_R - BIT_R - 0.2) < 1e-9 and abs(BORE_R - PIN_R - 0.2) < 1e-9,
                      f"너트 테는 가운데에서 좌우로 {NUT_R:g}, 받침 나무 앞 끝 {BLK_Z1:g} mm(바닥판 앞 끝 63), 걸이 꼭대기 높이 {Y_BR1:g} mm. 꼬치 구멍 지름 {K.FIT_D:g}(꼭 끼움, 꼬치 {K.SKEWER_D:g}), "
                      f"날 구멍 {2 * HOLE_R:g}(날 {2 * BIT_R:g}), 머리 굴대 구멍 {2 * BORE_R:g}(굴대 {2 * PIN_R:g}), 머리 홈과 혀 한쪽 0.3"))
    return rows


# ═════════════════ 그림 ═════════════════
YC_DRAW = YN_MID + 12.0          # 그림 속 너트 가운데 높이
TH_DRAW = theta_at(YC_DRAW)


def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def _top(m):
    """위에서 본 모습(가로 x, 세로 = 뒤쪽이 위)"""
    return K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]))


@lru_cache(None)
def _views():
    S = statics()
    items = [(k, v) for k, v in S.items() if k not in ("board", "base")]
    items += [("stock", stock_asm(TH_DRAW)), ("nut", nut_asm(TH_DRAW))]
    return {k: _front(v) for k, v in items}, {k: _side(v) for k, v in items}


SKC = ("#d9b47a", "#6b4f2a")


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 740)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품(몸통은 반대 빗금, 앞에서 본 머리 걸이는 연한 색), 갈색 = 꼬치. 왼쪽은 앞에서, 가운데는 왼쪽 옆에서, 오른쪽 위는 위에서 본 모습이에요.", "s", "start", px=True)
    sc = 3.0
    # ── 앞에서 ──
    f.at(230, 660, sc)
    f.text(f.xy(0, 0)[0], 76, "앞에서 본 모습", "t", px=True)
    f.board(cols=("F", "P"), rows=(1, 15))
    f.path(box(-60, 0, 60, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(fr["bracket"], "#f6dfb0", "#a8742a", 1.2, 0.92)
    for h in HOLES_BR:
        f.skewer_end(*K.hole(h))
    f.printed(fr["block"], 0.9)
    f.printed(fr["stock"], 0.95, "hp2")
    f.printed(fr["head"], 0.95)
    f.printed(fr["nut"], 0.95)
    lx = 34.0
    f.label(BR_HW - 1, Y_BR1 - 3, lx, 176, "머리 걸이(연한 색, 뒤판 위 끝에 걸침)", "start", "s")
    f.label(CAP_R - 2, Y_HT - 3, lx, 162, "머리(돌지 않아요)", "start", "s")
    f.label(NOSE_R, Y_N0 + 2, lx, 140, "머리 코(너트 위 끝 멈춤)", "start", "s")
    f.label(R_OUT - 0.5, YC_DRAW + NUT_H / 2 + 10, lx, 124, f"급한 나사(네 줄, 한 바퀴 {LEAD:g} mm)", "start", "s")
    f.label(NUT_R - 1, YC_DRAW - 2, lx, YC_DRAW - 2, "너트(손으로 쥐고 위아래로)", "start", "s")
    f.label(SHO_R, Y_S - 3, lx, 56, "턱(너트 아래 끝 멈춤)", "start", "s")
    f.label(FER_AF / 2, Y_FER1 - 4, lx, 42, "네모 물림쇠", "start", "s")
    f.label(BLK_HW - 2, BLK_Y1 - 3, lx, 28, f"받침 나무(바닥 꼬치 2개)", "start", "s")
    f.label(-BIT_R, Y_TIP + 4, -lx, 30, "뭉툭한 날", "end", "s")
    f.line(NUT_R + 6, YC_DRAW - 12, NUT_R + 6, YC_DRAW + 12, "arr", True, True)
    # ── 왼쪽 옆 ──
    f.at(560, 660, sc)
    f.text(f.xy(25, 0)[0], 76, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, K.BASE_TOP, 0, BOARD_TOP), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(-K.BOARD_T - 8, 0, 66, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["bracket"], 0.9)
    for k in ("skJ", "skL", "skB0", "skB1"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["block"], 0.9)
    f.printed(sd["stock"], 0.9, "hp2")
    f.printed(sd["head"], 0.9)
    f.printed(sd["nut"], 0.9)
    f.line(ZC, Y_TIP - 8, ZC, Y_HT + 6, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.label(ZC + 1, Y_TIP - 6, 62, 4, "드릴 축(세로)", "start", "s")
    f.dimension(0, YC_DRAW + NUT_H / 2 + 6, ZC, YC_DRAW + NUT_H / 2 + 6, f"{ZC:g}", off=(0, -6))
    f.label(Z_BL0 + 1, BL_Y0 + 4, -14, 132, "뒤 날개", "end", "s")
    f.label(ZC + TONG_HZ, ARM_Y0 - 2, 62, 166, "혀(머리 윗면 골에)", "start", "s")
    f.text(-3, 150 - 18, "뒤판", "s")
    # ── 위에서(도는 방향) ──
    tp = {k: _top(v) for k, v in (("stock", stock_asm(TH_DRAW)), ("nut", nut_asm(TH_DRAW)))}
    sct = 3.0
    f.at(880, 104, sct)
    f.text(880, 76, "위에서 본 모습(걸이·머리 빼고)", "t", px=True)
    f.path(box(-30, 0, 30, K.BOARD_T), "#e8d3b0", "#9a7b4f", 1.0)
    f.printed(tp["nut"], 0.9)
    f.printed(tp["stock"], 0.95, "hp2")
    f.arc_arrow(0, -ZC, NUT_R + 5, 120, 30)
    f.text(0, -ZC - NUT_R - 12, "너트를 올리면 몸통이", "s")
    f.text(0, -ZC - NUT_R - 16.5, "시계 방향으로 돌아요", "s")
    f.text(0, -ZC - NUT_R - 21, "(내리면 반대로)", "s")
    f.text(0, 4.5, "뒤판", "s")
    lines = [f"꼬치: {SK_BLK} mm 2개는 {HOLES_BLK[0]}·{HOLES_BLK[1]}(받침 나무 고정), {SK_BR} mm 2개는 앞에서 {HOLES_BR[0]}·{HOLES_BR[1]}(머리 걸이 고정). 멈춤 고리는 쓰지 않아요.",
             f"너트를 {LEAD:g} mm 밀면 몸통이 한 바퀴, 끝에서 끝({STROKE:g} mm)까지 밀면 한 바퀴와 4분의 1 돌아요. 아래 끝은 턱, 위 끝은 머리 코가 너트를 받아요.",
             "날 끝은 받침 나무 구멍 바닥의 작은 돌기에, 위 굴대 끝은 머리 속 돌기에 얹혀 돌아서 마찰이 적어요. 너트는 손으로 쥐어 돌지 않게 해요."]
    for i, ln in enumerate(lines):
        f.text(20, 690 + 17 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # ── 몸통(앞에서) ──
    f.at(150, 520, 3.4)
    title(150, 66, "드릴 몸통 앞에서 (1개, 한 몸)")
    f.printed(affinity.translate(_front(to_asm(stock_local())), 0, -Y_TIP), 0.95, "hp2")
    f.dimension(-R_OUT, Y_S - Y_TIP + 30, R_OUT, Y_S - Y_TIP + 30, f"{2 * R_OUT:g}", off=(0, 0))
    f.dimension(-FER_AF / 2 - 5, 0, -FER_AF / 2 - 5, PIN_TOP - Y_TIP, f"{PIN_TOP - Y_TIP:g}", off=(-18, 4))
    f.label(BIT_R, 6, 14, 4, f"날 지름 {2 * BIT_R:g}(끝 뭉툭)", "start", "s")
    f.label(FER_AF / 2, Y_BIT1 - Y_TIP + 6, 14, 20, f"물림쇠 맞변 {FER_AF:g}", "start", "s")
    f.label(SHO_R, Y_S - Y_TIP - 3, 14, 34, f"턱 지름 {2 * SHO_R:g}", "start", "s")
    f.label(R_OUT, 70, 14, 70, f"나사 {Y_T1 - Y_S:g}", "start", "s")
    f.label(PIN_R, PIN_TOP - Y_TIP - 6, 14, PIN_TOP - Y_TIP - 4, f"위 굴대 지름 {2 * PIN_R:g}", "start", "s")
    # ── 나사산 확대(축을 지나는 면) ──
    title(470, 66, "나사산 확대(축을 지나게 자른 모습)")
    zs = 17.0
    f.at(470 - zs * 5.5, 110 + zs * (YN_MID + 9), zs)
    sb = axial_slice(stock_piece(0.0, YN_MID)).intersection(box(2, YN_MID - 8, 9, YN_MID + 8))
    sn = axial_slice(nut_at(0.0)).intersection(box(2, YN_MID - 8, 9, YN_MID + 8))
    f.printed(sb, 0.95, "hp2")
    f.printed(sn, 0.95)
    f.text(3.0, YN_MID + 8.6, "몸통", "s")
    f.text(7.5, YN_MID + 8.6, "너트", "s")
    f.dimension(R_NUT_IN, YN_MID - 8.6, R_OUT, YN_MID - 8.6, f"물림 {R_OUT - R_NUT_IN:.1f}", off=(0, 14))
    f.text(5.5, YN_MID - 10.6, f"이웃 산 사이 {P:g}, 네 줄이라 한 바퀴 {LEAD:g}", "s")
    f.text(5.5, YN_MID - 11.6, f"옆면 {FLANK_H:g}°, 산마루 틈 {C_R:g}, 옆면 틈 {U_SHIFT:g}", "s")
    # ── 너트(축을 지나게 자른 모습) ──
    title(820, 66, "너트 자른 모습 (1개)")
    f.at(820, 300 + 3.2 * YN_MID, 3.2)
    f.printed(axial_slice(nut_local()), 0.95)
    f.printed(affinity.scale(axial_slice(nut_local()), -1, 1, origin=(0, 0)), 0.95)
    f.dimension(-NUT_R, YN_MID + NUT_H / 2 + 4, NUT_R, YN_MID + NUT_H / 2 + 4, f"지름 {2 * NUT_R:g}", off=(0, -6))
    f.dimension(NUT_R + 4, YN_MID - NUT_H / 2, NUT_R + 4, YN_MID + NUT_H / 2, f"{NUT_H:g}", off=(16, 4))
    f.label(-WAIST_R, YN_MID - 1, -NUT_R - 6, YN_MID - 18, f"허리 지름 {2 * WAIST_R:g}", "end", "s")
    # ── 머리(자른 모습) ──
    title(820, 400, "머리 자른 모습 (1개)")
    f.at(820, 450 + 3.2 * Y_HT, 3.2)
    hsl = axial_slice(head_local().rotate((0, 0, 90)))       # 골을 가로지르게 자른 모습
    f.printed(hsl, 0.95)
    f.printed(affinity.scale(hsl, -1, 1, origin=(0, 0)), 0.95)
    f.dimension(-CAP_R, Y_HT + 4, CAP_R, Y_HT + 4, f"갓 지름 {2 * CAP_R:g}", off=(0, -6))
    f.label(BORE_R, Y_N0 + 6, 22, Y_N0 + 2, f"굴대 구멍 {2 * BORE_R:g}", "start", "s")
    f.label(0.0, PIN_TOP + 0.6, 22, PIN_TOP + 6, "돌기(굴대 끝이 얹힘)", "start", "s")
    f.label(-NOSE_R, Y_N0 + 3, -20, Y_N0 - 2, f"코 지름 {2 * NOSE_R:g}", "end", "s")
    f.label(-POCK_HZ + 0.5, Y_HT - 1, -20, Y_HT + 8, "혀가 들어가는 골(갓을 가로지름)", "end", "s")
    # ── 걸이(옆에서) ──
    title(470, 500, "머리 걸이 왼쪽 옆 (1개)")
    f.at(420, 540 + 3.0 * Y_BR1, 3.0)
    f.printed(_side(bracket_asm()), 0.95)
    f.path(box(-K.BOARD_T, FL_Y0 - 4, 0, BOARD_TOP), "none", "#9a7b4f", 1.0, 1.0, "4 3")
    f.dimension(0, ARM_Y0 - 6, ARM_Z1, ARM_Y0 - 6, f"팔 {ARM_Z1:g}", off=(0, 14))
    f.dimension(ARM_Z1 + 4, ARM_Y0, ARM_Z1 + 4, ARM_Y1, f"{ARM_T:g}", off=(14, 4))
    f.label(-3, 160, -24, 138, "뒤판(점선)", "end", "s")
    f.label(ZC, ARM_Y0 - 5, ZC + 4, 140, "혀", "start", "s")
    hy = K.hole(HOLES_BR[0])[1]
    f.path(box(Z_SK0, hy - K.FIT_D / 2, FL_T, hy + K.FIT_D / 2), "none", "#6b4f2a", 1.0, 1.0, "3 2")
    f.label(FL_T, hy, 22, 136, f"꼬치 구멍({HOLES_BR[0]}·{HOLES_BR[1]}, 앞에서 꽂아 뒤 날개 속에서 막힘)", "start", "s")
    # ── 받침 나무(위에서) ──
    title(160, 610, "받침 나무 위에서 (1개)")
    f.at(160, 700 - 2.6 * ZC, 2.6)
    tb = _top(block_asm())
    f.printed(tb, 0.95)
    f.dimension(-BLK_HW, -BLK_Z1 - 4, BLK_HW, -BLK_Z1 - 4, f"{2 * BLK_HW:g}", off=(0, 14))
    f.label(HOLE_R, -ZC, BLK_HW + 6, -ZC + 6, f"날 구멍 {2 * HOLE_R:g}", "start", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_BLK} mm 2개({HOLES_BLK[0]}·{HOLES_BLK[1]}), {SK_BR} mm 2개({HOLES_BR[0]}·{HOLES_BR[1]})",
             "멈춤 고리: 쓰지 않아요. 더 살 것: 없음.",
             "뽑을 부품: 몸통·너트·머리·머리 걸이·받침 나무 각 1개. 모두 받침 없이 뽑아요(몸통은 날 끝을 바닥에 세우고 브림을 켜요)."]
    for i, ln in enumerate(rows_):
        f.text(30, 846 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-60, 0.5, 60, K.BASE_TOP)
    S = statics()
    blk, br, hd, st, nt = fr["block"], fr["bracket"], fr["head"], fr["stock"], fr["nut"]
    skf = [box(x - R_SK, 0.5, x + R_SK, K.BASE_TOP + SK_BLK - K.BASE_T) for x, _ in (floor_xz(h) for h in HOLES_BLK)]
    T = STEP_TEXT
    stack_br = [("뒤 날개 속", WING_D, "old"), ("", BR_GAP, "gap"), ("뒤판", K.BOARD_T, "board"), ("앞판", FL_T, "old"), ("나온 끝", SK_BR_OUT, "gap")]
    steps = [
        dict(cap=T[1], new=skf, old=[base],
             stack=[("바닥판", K.BASE_T, "board"), ("받침 나무 속", SK_BLK - K.BASE_T, "gap")], stack_title=f"바닥 꼬치 옆모습({SK_BLK} mm, 왼쪽이 아래)"),
        dict(cap=T[2], new=[blk], old=[base] + skf),
        dict(cap=T[3], new=[st], old=[base, blk]),
        dict(cap=T[4], new=[nt], old=[base, blk, st]),
        dict(cap=T[5], new=[hd], old=[base, blk, st, nt]),
        dict(cap=T[6], new=[br], old=[base, blk, st, nt, hd], arrows=[(BR_HW + 6, Y_BR1 + 6, BR_HW + 6, Y_BR1 - 6)]),
        dict(cap=T[7], new=[], old=[base, blk, st, nt, hd, br], sk=list(HOLES_BR), stack=stack_br,
             stack_title=f"{HOLES_BR[1]} 꼬치 옆모습({SK_BR} mm, 왼쪽이 뒤)"),
        dict(cap=T[8], old=[base, blk, st, nt, hd, br], sk_old=list(HOLES_BR),
             arrows=[(NUT_R + 6, YC_DRAW - 12, NUT_R + 6, YC_DRAW + 12)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(1, 15), turn=0, per_row=4, pw=240,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0).
    그림용으로 나사산을 격자면(VIEW)으로 만든다(n102 와 같음): 비틀어 민 나선은 모서리 선이 빽빽해 까맣게 보인다.
    steps3d.py 는 같은 프로세스에서 부품 그림도 만들어 그 그림도 격자면 입체가 된다(build 는 다른 프로세스라 영향 없음)."""
    VIEW[0] = True
    stock_local.cache_clear()
    nut_local.cache_clear()
    th = TH_DRAW
    S = statics()
    return dict(
        turn=0,
        view=dict(az=-38, el=8, zoom=1.3),
        steps=[
            dict(text=STEP_TEXT[0], add=[]),
            dict(text=STEP_TEXT[1], add=[dict(kind="skewer", len=SK_BLK, at=HOLES_BLK[0], solid=S["skJ"]),
                                         dict(kind="skewer", len=SK_BLK, at=HOLES_BLK[1], solid=S["skL"])]),
            dict(text=STEP_TEXT[2], add=[dict(kind="print", file="112-block.stl", solid=S["block"])]),
            dict(text=STEP_TEXT[3], add=[dict(kind="print", file="112-stock.stl", solid=stock_asm(th))]),
            dict(text=STEP_TEXT[4], add=[dict(kind="print", file="112-nut.stl", solid=nut_asm(th))]),
            dict(text=STEP_TEXT[5], add=[dict(kind="print", file="112-head.stl", solid=S["head"])]),
            dict(text=STEP_TEXT[6], add=[dict(kind="print", file="112-bracket.stl", solid=S["bracket"])]),
            dict(text=STEP_TEXT[7], add=[dict(kind="skewer", len=SK_BR, at=HOLES_BR[0], solid=S["skB0"]),
                                         dict(kind="skewer", len=SK_BR, at=HOLES_BR[1], solid=S["skB1"])]),
            dict(text=STEP_TEXT[8], add=[]),
        ])
