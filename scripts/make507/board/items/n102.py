# 102 볼트와 너트 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m102.ts, kit/k101.ts(K102), 설계표 docs/mm507-sheets/102.md 를 따라 만듦.
# 세로로 선 볼트(왼나사, 피치 10)를 돌리면 돌지 못하게 잡힌 너트가 나사를 따라 곧게 오르내린다(도는 운동 → 곧은 운동).
#   볼트 — 머리(육각) + 목 + 턱(목 아래 굵어지는 원뿔) + 나사부 + 끝, 한 몸. 머리 한쪽 귀에 손잡이 꼬치를 세워 꽂는다.
#   받침(선반) — 뒤판 K12·K13 꼬치에 붙는다. 앞이 열린 홈에 볼트 목이 들어가 머리는 선반 위, 턱은 선반 아래(축 방향으로 못 빠짐).
#                홈 입구는 옆으로 꽂는 40 mm 꼬치(문 꼬치)가 막는다(앞으로 못 빠짐).
#   너트 — 육각(모델 크기) + 뒤의 지느러미. 지느러미의 긴 구멍에 뒤판 K7 꼬치가 들어가 너트가 돌지 못하고 곧게만 간다.
#          긴 구멍의 두 끝이 너트가 가는 끝(3바퀴 = 30 mm, 모델과 같음)이다.
# 나사산은 옆면이 수평에서 50° 인 사다리꼴(모델은 네모 나사산) — 볼트를 머리가 아래로 세워, 너트를 눕혀(축이 위로) 서포트 없이 뽑는다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 「축 좌표」: 볼트·너트는 축이 z 인 로컬 좌표(높이 z = 조립 y 그대로)에서 만들고 tf 로 세운다:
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

NO = 102
NAME = "볼트와 너트"
MODEL = "m102"

DEG = math.pi / 180
SQ2 = math.sqrt(2.0)

# ═════════════════ 나사 ═════════════════
P = 10.0                         # 피치(모델 0.20 × 50) — 볼트 한 바퀴에 너트가 가는 거리
HAND = -1                        # 왼나사(모델·판화와 같음): 위에서 보아 시계 반대로 돌리면 너트가 올라감
R_OUT = 13.25                    # 바깥 반지름(모델 0.265 × 50)
R_ROOT = 10.75                   # 골 반지름(모델 9.5 → 10.75: 옆면을 50° 로 눕힌 사다리꼴이라 깊이 2.5)
R_M = (R_OUT + R_ROOT) / 2
FLANK_H = 50.0                   # 옆면이 수평(축에 수직인 면)과 이루는 각 — 세워 뽑을 때 45° 보다 가파라 서포트 없음
KF = 1.0 / math.tan(FLANK_H * DEG)   # 옆면 기울기: 축 방향으로 1 갈 때 반지름 변화
C_N = 0.32                       # 옆면 틈(옆면에 수직, 한쪽) — 나선을 곧은 조각으로 이어 만들 때 줄어드는 몫(0.01~0.02)을 보태 실제 입체에서 0.3 이상
C_R = 0.4                        # 이끝 ↔ 이뿌리 틈(반지름, 한쪽)
U_SHIFT = C_N * math.sqrt(1 + KF * KF) / KF   # 옆면 틈을 축 방향으로 잰 것
R_NUT_IN = R_ROOT + C_R          # 너트 이끝(안쪽) 반지름
R_NUT_OUT = R_OUT + C_R          # 너트 이뿌리 반지름
# 볼트 이끝 두께 = 너트 이끝 두께가 되는 이 두께(피치 반지름 R_M 에서의 반폭)
H_W = (P - 2 * U_SHIFT - 2 * (R_M - R_NUT_IN) / KF + 2 * (R_OUT - R_M) / KF) / 4
N_SEC = 180                      # 나선 단면 점 수(2°)
DEG_DIV = 8.0                    # 비틀어 밀 때 한 칸의 각
TURNS = 3                        # 너트가 한쪽으로 가는 동안 볼트가 도는 바퀴(모델과 같음)
TRAVEL = P * TURNS               # 30

# ═════════════════ 자리 ═════════════════
ZC = 39.3                        # 볼트 축이 뒤판 앞면에서 떨어진 거리(모델 30 에서 늘림). 손잡이 꼬치 끝 ZC + 18 + 2.6 ≤ 60, 손가락 뒤쪽 ZC − 18 − 8 ≥ 12 의 1.1배: 둘이 겹치는 좁은 틈 39.2~39.4
HOLE_A, HOLE_B = "K12", "K13"    # 받침 고정 꼬치
HOLE_G = "K7"                    # 너트 안내 꼬치
XA, YA = K.hole(HOLE_A)
XB, YB = K.hole(HOLE_B)
XG, YG = K.hole(HOLE_G)

# 받침(선반)
SH_T = 12.0                      # 선반 두께(문 꼬치 구멍 위 살을 2 mm 의 1.1배 이상으로)
Y_SB = YA - SH_T / 2             # 선반 밑면 124.5
Y_ST = YA + SH_T / 2             # 선반 윗면 = 볼트 머리 밑면 135.5 (모델 132.5 에서 3 mm 올림)
SH_HW = 20.0                     # 선반 반폭
RN = 8.0                         # 볼트 목 반지름
THROAT = RN + 0.3                # 홈 반폭(목과 한쪽 0.3)
CH_D = 3.0                       # 홈 밑 원뿔 자리(턱이 들어가 앉는 곳) 깊이
G_AX = 0.4                       # 턱 ↔ 원뿔 자리 축 방향 틈(볼트가 위로 이만큼만 들림)
R_COL = R_OUT + 0.5              # 턱 아래끝 반지름
KC = 1.0 / math.tan(FLANK_H * DEG)   # 턱·원뿔 자리 기울기(50°)
Y_CH = Y_SB + CH_D               # 원뿔 자리 위끝(목 홈이 시작) 127.5
Y_CT = Y_CH - G_AX - (R_COL - THROAT) / KC    # 턱 아래끝(나사부 위끝)
Y_COL1 = Y_CT + (R_COL - RN) / KC             # 턱 위끝(목)
Z_PIN = ZC + THROAT + K.FIT_D / 2              # 문 꼬치 구멍 가운데(앞뒤)
Y_PIN = 130.75                   # 문 꼬치 구멍 가운데(높이) — 턱이 들려도 안 닿고, 선반 윗면까지 살 2 mm
Z_SH1 = ZC + 17.5                # 선반 앞끝(문 꼬치 구멍 앞 살이 꼬치 5.3 일 때도 2 mm 의 1.1배 이상이 되게 볼트 축에서 17.5)
Y_BP1 = 147.0                    # 뒤 판 위끝
Z_BP1 = 12.0                     # 뒤 판 두께(앞끝)
SK_A = 15                        # K12·K13 꼬치: 뒤판 6 + 받침 속 9
HOLE_DEPTH = SK_A - K.BOARD_T + 0.5
PIN_L = 45                       # 문 꼬치(선반 폭 40 보다 양쪽 2.5 mm 씩 길어 손으로 밀고 당기기 쉽고, 그림에서도 보임)

# 볼트
Y_TIP = 34.0                     # 볼트 끝(모델 둥근 끝 40). 멈춤 꼬치 구멍 아래에 살 2 mm 의 1.1배 이상 남기려고 38 에서 내림
R_TIP0 = 8.0                     # 끝 45° 모따기 시작 반지름
H_HEAD = 20.0                    # 머리 높이(모델 0.40 × 50)
Y_HT = Y_ST + H_HEAD             # 머리 윗면 155.5
AF = 36.0                        # 육각 맞변(모델 0.72 × 50)
KNOB_R = 18.0                    # 손잡이 꼬치가 축에서 떨어진 거리
PAD_R = 6.0                      # 손잡이 귀 반지름
LUG_GAP = 2.0                    # 귀 아래끝은 머리 밑면보다 2 mm 위(선반에 안 끌리게)
KNOB_DEPTH = 12.0                # 손잡이 꼬치 구멍 깊이
KNOB_LEN = 35
R_BORE = 5.5                     # 볼트 속 구멍(재료 줄임). 끝 고리 살 R_TIP0 − R_BORE = 2.5
Y_BORE1 = 112.0

# 너트
NUT_H = 21.0                     # 너트 높이(모델 0.42 × 50)
YN0 = 54.0                       # 너트 가운데의 가장 낮은 높이(모델 1.08 × 50)
FIN_Z0 = 2.5                     # 지느러미 뒷면(뒤판 앞면에서) — 안내 꼬치를 짧게(굽힘 팔 짧게) 하려고 뒤판 가까이
R_SK = K.SKEWER_D / 2
STOP_M = 1.0                     # 긴 구멍 끝은 볼트가 받는 끝(턱·멈춤 꼬치)보다 이만큼 더 뒤에 둠 — 끝 힘은 볼트와 너트 안에서 닫히고 안내 꼬치는 돌지 못하게만 잡음
R_SL = R_SK + 0.3                # 긴 구멍 반폭(꼬치와 한쪽 0.3)
R_REL = R_SL + 1.0               # 지느러미 앞쪽(뒤판에서 RELIEF_Z 보다 먼 쪽)은 구멍을 한쪽 1 mm 넓혀 꼬치가 거기서는 안 닿게
REL_IN = 0.5                     # 넓은 구멍(앞쪽)의 아래끝은 좁은 구멍 아래끝보다 이만큼 위에서 끝남(너트 아랫면 위 살을 지키려고. 꼬치와는 0.5 mm 이상 떨어짐)
RELIEF_Z = 10.0                  # 안내 꼬치가 닿는 구간은 지느러미 뒷면 ~ 이 높이(뒤판 앞면에서): 꼬치 굽힘 팔을 이 길이로 묶음
FIN_HW = R_REL + 3.0             # 지느러미 반폭(넓은 구멍 옆 살 3)
S_TOP = (YG - YN0) - (R_SL - R_SK) * SQ2 + STOP_M      # 긴 구멍 위끝 원 가운데(너트 가운데 기준) — 너트가 멈춤 꼬치에 닿은 자리보다 STOP_M 더 내려가야 꼬치가 닿음
S_BOT = (YG - YN0 - TRAVEL) + (R_SL - R_SK) - STOP_M   # 아래끝 원 가운데 — 너트가 턱에 닿은 자리보다 STOP_M 더 올라가야 닿음
FIN_TOP = S_TOP + R_REL * SQ2 + 3.0           # 지느러미 위끝(너트 가운데 기준)
SK_G = 20                        # K7 꼬치: 뒤판 6 + 앞 14(지느러미 속에서 끝남 — 너트·볼트에 안 닿음)
Y_SS = YN0 + TRAVEL + NUT_H / 2  # 볼트 턱(어깨) 윗면 = 너트 윗면이 가장 높이 올라온 높이 94.5: 나사산은 여기서 끝나고 위는 굵은 몸통
SPIN_L = 30                      # 멈춤 꼬치(볼트 끝 가로 구멍에 꿰는 꼬치): 양쪽 15 mm = 너트 이뿌리(13.65)보다 1.35 mm 더 나와 너트 아랫면을 받음
ZP = YN0 - NUT_H / 2 - R_SK      # 멈춤 꼬치 구멍 가운데 높이: 꼬치 윗면이 너트가 가장 낮을 때의 아랫면(43.5)

FINGER_D, FINGER_LEN = 16.0, 15.0
PLA = 1.24e-3                    # g/mm³


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl(x, y, z0, z1, r, seg=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cone(x, y, z0, z1, r0, r1, seg=128):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, seg).translate((x, y, z0))


def x_prism(shape_yz, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def y_prism(shape_xz, y0, y1):
    """(x, z) 평면 모양을 y 방향으로 민 입체(거울 아님)"""
    return tf(K.prism(shape_xz, -y1, -y0), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


def cyl_x(y, z, x0, x1, r, seg=48):
    return tf(mf.Manifold.cylinder(x1 - x0, r, r, seg), [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def teardrop(cx, cy, r, deg=0.0):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림) — 옆으로 뚫는 구멍을 받침 없이 뽑게"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * SQ2), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def cs(poly):
    return K.CM.cross_section(poly)


def bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - pad <= q[i + 3] and q[i] - pad <= p[i + 3] for i in range(3))


def ovl(a, b):
    return vol(a ^ b) if bb_hit(a, b) else 0.0


def hex2d(af=AF, deg=30.0, x=0.0, y=0.0):
    """납작한 면이 ±y(로컬) = 앞뒤를 보는 육각(모서리는 0°, 60°, …)"""
    return K.hex_shape(x, y, af, deg)


AX = [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ZC]]      # 축 좌표 → 조립


def to_asm(m, dx=0.0, dy=0.0, dz=0.0):
    return tf(m, [[1, 0, 0, dx], [0, 0, 1, dy], [0, -1, 0, ZC + dz]])


def rise(theta):
    """볼트를 θ(도, 위에서 보아 시계 반대 +) 돌렸을 때 잡힌 너트가 올라가는 거리"""
    return -HAND * P * theta / 360.0


# ═════════════════ 나선(비틀어 밀기) ═════════════════
def prof(u, hw, r_lo, r_hi):
    """축 단면: 나사산 가운데에서 축 방향 u 인 곳의 반지름(사다리꼴, 옆면 기울기 KF)"""
    u = (u + P / 2) % P - P / 2
    return min(r_hi, max(r_lo, R_M + (hw - abs(u)) * KF))


def section(z0, hw, r_lo, r_hi, n=N_SEC):
    """높이 z0 에서 자른 나선 단면. 나사산 가운데 높이 z_c(ψ) = HAND · p · ψ / 2π (왼나사는 ψ 가 늘면 내려감)"""
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = prof(z0 - HAND * P * psi / (2 * math.pi), hw, r_lo, r_hi)
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


VIEW = [False]                   # steps3d() 가 켜는 「그림용」 표시: 나사산을 (ψ, 높이) 격자 한 장으로 매끈하게 만든다 — 빌드·검사는 늘 꺼진 채(비틀어 밀기)
VIEW_DPSI, VIEW_DZ = 3.0, 0.25   # 그림용 격자 칸: 둘레 3°, 높이 0.25 mm


def thread_grid(z0, z1, hw, r_lo, r_hi):
    """그림용 나선 몸: 반지름 r(ψ, z) = prof(z − HAND · p · ψ / 2π) 를 격자로 찍은 닫힌 면(비틀어 밀기와 같은 모양).
    비틀어 밀기는 면이 한 칸마다 휘어 꺾여서 그림 도구가 모서리 선을 빽빽이 그어 까맣게 보이지만, 격자면은 나사산 모서리 네 줄만 선으로 그려진다"""
    n_psi = int(round(360.0 / VIEW_DPSI))
    n_z = max(2, int(math.ceil((z1 - z0) / VIEW_DZ)))
    psi = np.arange(n_psi) * (2 * math.pi / n_psi)
    zs = np.linspace(z0, z1, n_z + 1)
    verts = []
    for z in zs:
        for a in psi:
            r = prof(z - HAND * P * a / (2 * math.pi), hw, r_lo, r_hi)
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
    """z0 ~ z1 나선 몸(축 좌표). 비틂 = 피치마다 HAND · 360°. 한 칸(div°) 사이 나선 모서리는 곧은 줄이라 반지름이 r(1 − cos(div/2)) 만큼 안으로 처져요"""
    if VIEW[0]:
        return thread_grid(z0, z1, hw, r_lo, r_hi)
    h = z1 - z0
    tw = HAND * 360.0 * h / P
    nd = max(1, int(math.ceil(abs(tw) / div)))
    return mf.Manifold.extrude(cs(section(z0, hw, r_lo, r_hi)), h, nd, tw).translate((0, 0, z0))


def cutter(z0, z1):
    """너트를 파는 칼 = 옆면 틈 C_N, 이끝 틈 C_R 만큼 키운 볼트 나사산"""
    return thread(z0, z1, H_W + U_SHIFT, R_ROOT - 1.0, R_NUT_OUT, DEG_DIV / 2)   # 칼은 촘촘히(칼이 처지면 너트가 커져 틈이 줄어요)


# ═════════════════ 볼트 ═════════════════
def bolt_thread_part():
    th = thread(Y_TIP, Y_SS + 0.01)
    tip = cone(0, 0, Y_TIP, Y_SS + 2, R_TIP0, R_TIP0 + (Y_SS + 2 - Y_TIP), 128)
    return th ^ tip


def shoulder_local():
    """볼트 턱(어깨): 나사산이 끝나는 Y_SS 에서 위로 굵은 몸통(반지름 R_COL). 윗면(Y_SS)이 너트 윗면을 받아요"""
    return cyl(0, 0, Y_SS, Y_CT + 0.01, R_COL, 128)


@lru_cache(None)
def bolt_local():
    """볼트(축 좌표, θ = 0): 나사부 + 턱 + 목 + 육각 머리 + 손잡이 귀(한 몸)"""
    m = bolt_thread_part()
    m = m + shoulder_local()
    m = m + cone(0, 0, Y_CT, Y_COL1, R_COL, RN, 128)
    m = m + cyl(0, 0, Y_COL1 - 0.2, Y_ST + 0.5, RN, 96)
    m = m + K.prism(hex2d(), Y_ST, Y_HT)
    m = m + cyl(KNOB_R, 0, Y_ST + LUG_GAP, Y_HT, PAD_R, 64)
    m = m - cyl(KNOB_R, 0, Y_HT - KNOB_DEPTH, Y_HT + 1, K.FIT_D / 2, 48)
    m = m - cyl(0, 0, Y_TIP - 1, Y_BORE1, R_BORE, 64)
    m = m - x_prism(teardrop(0.0, ZP, K.FIT_D / 2, 180.0), -R_OUT - 2, R_OUT + 2)       # 멈춤 꼬치 가로 구멍(천장은 끝 쪽으로 뾰족한 눈물 모양)
    return m


def bolt_print():
    """뽑는 자세: 머리 윗면(손잡이 귀 쪽)이 바닥, 나사 끝이 위"""
    return tf(bolt_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, Y_HT]])


def bolt_asm(theta=0.0, dx=0.0, dy=0.0, dz=0.0):
    return to_asm(bolt_local().rotate((0, 0, theta)), dx, dy, dz)


def spin_local():
    """멈춤 꼬치(축 좌표, θ = 0): 볼트 끝 가로 구멍에 꿰어 양쪽으로 나옴"""
    return cyl_x(0.0, ZP, -SPIN_L / 2, SPIN_L / 2, R_SK, 32)


def spin_asm(theta=0.0, dx=0.0, dy=0.0, dz=0.0):
    return to_asm(spin_local().rotate((0, 0, theta)), dx, dy, dz)


def knob_local():
    return cyl(KNOB_R, 0, Y_HT - KNOB_DEPTH, Y_HT - KNOB_DEPTH + KNOB_LEN, R_SK, 32)


def knob_asm(theta=0.0, dx=0.0, dy=0.0, dz=0.0):
    return to_asm(knob_local().rotate((0, 0, theta)), dx, dy, dz)


def knob_xz(theta):
    a = theta * DEG
    return KNOB_R * math.cos(a), ZC - KNOB_R * math.sin(a)


# ═════════════════ 너트 ═════════════════
def slot2d(R=R_SL, inset=0.0):
    """지느러미 긴 구멍(로컬 x, 높이): 아래끝 반원, 위끝 뾰족(뽑을 때 위). R = 반폭(뒤쪽 좁은 구멍 R_SL, 앞쪽 넓은 구멍 R_REL)"""
    st = LineString([(0, YN0 + S_BOT + inset), (0, YN0 + S_TOP)]).buffer(R, 48)
    k = R / SQ2
    roof = Polygon([(-k, YN0 + S_TOP + k), (0, YN0 + S_TOP + R * SQ2), (k, YN0 + S_TOP + k)])
    return unary_union([st, roof])


def fin_local():
    """너트 뒤 지느러미(긴 구멍 포함, 축 좌표)"""
    y0 = YN0 - NUT_H / 2
    narrow = y_prism(slot2d(R_SL), ZC - RELIEF_Z, ZC - FIN_Z0 + 1)            # 뒤쪽: 꼬치가 닿는 좁은 구멍(지느러미 뒷면 ~ RELIEF_Z)
    relief = y_prism(slot2d(R_REL, REL_IN), AF / 2 - 0.5, ZC - RELIEF_Z + 0.2)         # 앞쪽: 한쪽 1 mm 넓은 구멍(몸통 속 0.4 mm 까지)
    return bx(-FIN_HW, FIN_HW, AF / 2 - 0.1, ZC - FIN_Z0, y0, YN0 + FIN_TOP) - narrow - relief


@lru_cache(None)
def nut_local():
    """너트(축 좌표, 볼트 θ = 0 일 때의 자리: 가운데 높이 YN0). 지느러미는 뒤(로컬 +y)"""
    y0, y1 = YN0 - NUT_H / 2, YN0 + NUT_H / 2
    body = K.prism(hex2d(), y0, y1)
    fin = fin_local()
    m = body + fin
    m = m - cyl(0, 0, y0 - 1, y1 + 1, R_NUT_IN, 128) - cutter(y0 - 1.5, y1 + 1.5)
    return m


def nut_print():
    return nut_local().translate((0, 0, -(YN0 - NUT_H / 2)))


def nut_asm(theta=0.0, dy=0.0, dx=0.0, dz=0.0, phi=0.0):
    """볼트 θ 에 맞는 너트 자리(+ dy 더 올림, phi = 너트를 축 둘레로 더 돌림)"""
    m = nut_local().rotate((0, 0, phi)) if phi else nut_local()
    return to_asm(m.translate((0, 0, rise(theta) + dy)), dx, 0.0, dz)


# ═════════════════ 받침(선반 + 뒤 판) ═════════════════
def slot_cutter():
    """선반의 홈(앞이 열림): 목 홈(반폭 THROAT) + 밑의 50° 원뿔 자리. 각각을 볼트 축 자리와 앞쪽 바깥 사이로 쓸어(hull) 합침
    (원뿔과 원기둥을 한꺼번에 hull 하면 깔때기가 메워져 홈이 원뿔이 돼요)"""
    far = -(Z_SH1 - ZC + 10.0)
    r_bot = THROAT + (Y_CH - (Y_SB - 1.0)) * KC
    cone_ = mf.Manifold.batch_hull([cone(0, d, Y_SB - 1.0, Y_CH, r_bot, THROAT, 128) for d in (0.0, far)])
    cyl_ = mf.Manifold.batch_hull([cyl(0, d, Y_CH - 0.01, Y_ST + 1.0, THROAT, 128) for d in (0.0, far)])
    return tf(cone_ + cyl_, AX)


@lru_cache(None)
def bracket_asm():
    m = bx(-SH_HW, SH_HW, Y_SB, Y_ST, 0.0, Z_SH1) + bx(-SH_HW, SH_HW, Y_ST - 0.5, Y_BP1, 0.0, Z_BP1)
    m = m - slot_cutter()
    m = m - x_prism(teardrop(Y_PIN, Z_PIN, K.FIT_D / 2, 0.0), -SH_HW - 1, SH_HW + 1)
    # K12 막힌 구멍(끝은 뽑을 때 위가 뾰족한 원뿔) · K13 막힌 구멍
    m = m - cyl(XA, YA, -1.0, HOLE_DEPTH, K.FIT_D / 2, 48) - cone(XA, YA, HOLE_DEPTH - 0.01, HOLE_DEPTH + K.FIT_D / 2, K.FIT_D / 2, 0.0, 48)
    m = m - cyl(XB, YB, -1.0, HOLE_DEPTH, K.FIT_D / 2, 48)
    return m


def bracket_print():
    return bracket_asm().translate((0.0, -(Y_SB + Y_BP1) / 2, 0.0))


# ═════════════════ 꼬치·무대 ═════════════════
def skewer_z(x, y, length):
    z1 = length - K.BOARD_T
    return cyl(x, y, z1 - length, z1, R_SK, 32)


def pin_asm(dx=0.0):
    return cyl_x(Y_PIN, Z_PIN, -PIN_L / 2 + dx, PIN_L / 2 + dx, R_SK, 32)


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for h in (HOLE_A, HOLE_B, HOLE_G):
        x, y = K.hole(h)
        board = board - cyl(x, y, -7, 1, K.FIT_D / 2, 32)
    return dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=bracket_asm(), pin=pin_asm(),
                skA=skewer_z(XA, YA, SK_A), skB=skewer_z(XB, YB, SK_A), skG=skewer_z(XG, YG, SK_G))


def movers(theta, bdy=0.0):
    return dict(bolt=bolt_asm(theta, dy=bdy), knob=knob_asm(theta, dy=bdy), nut=nut_asm(theta, dy=bdy), spin=spin_asm(theta, dy=bdy))


KO = dict(bolt="볼트", knob="손잡이 꼬치", spin="멈춤 꼬치", nut="너트", board="뒤판", base="바닥판", bracket="받침", pin="문 꼬치",
          skA=f"{HOLE_A} 꼬치", skB=f"{HOLE_B} 꼬치", skG=f"{HOLE_G} 안내 꼬치")


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="102-bolt.stl", label="볼트(육각 머리·손잡이 귀·턱·나사, 한 몸, 왼나사)", count=1, make=bolt_print,
         pose="머리 윗면(손잡이 구멍이 있는 면)을 바닥에 놓고 나사 끝이 위로 서게 뽑아요. 나사산 옆면과 턱이 수평에서 50° 라 서포트(허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. "
              f"높이 약 {Y_HT - Y_TIP:.0f} mm 로 길어서 바깥 벽을 3겹 이상, 채움 15퍼센트 이상으로 해요."),
    dict(file="102-nut.stl", label="너트(육각 + 뒤 지느러미, 한 몸)", count=1, make=nut_print,
         pose="너트 아랫면(지느러미가 짧게 나온 쪽)을 바닥에 놓고 뽑아요. 지느러미의 긴 구멍은 위가 뾰족해서 서포트 없이 뽑혀요"),
    dict(file="102-bracket.stl", label="받침(볼트 머리를 얹는 선반 + 뒤 판, 한 몸)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 선반이 위로 서게 뽑아요. 옆으로 뚫린 문 꼬치 구멍은 위가 뾰족해서 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_A, count=2, use=f"받침 고정(뒤판의 {HOLE_A}·{HOLE_B} 구멍에서 받침 속까지)", at=[HOLE_A, HOLE_B]),
    dict(len=SK_G, count=1, use=f"너트 안내(뒤판의 {HOLE_G} 구멍에서 너트 지느러미의 긴 구멍 속까지)", at=[HOLE_G]),
    dict(len=PIN_L, count=1, use="문 꼬치(선반 옆 구멍에 가로로 꽂아 홈 입구를 막음)", at=[]),
    dict(len=SPIN_L, count=1, use="멈춤 꼬치(볼트 끝 가로 구멍에 꿰어 너트가 아래에서 닿게 함)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(볼트 머리 위 구멍에 세워 꽂음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

STEP_TEXT = [
    f"무대를 세워 둬요. 꼬치를 잘라요: {SK_A} mm 2개, {SK_G} mm 1개, {KNOB_LEN} mm 1개, {PIN_L} mm 1개, {SPIN_L} mm 1개. 자른 끝은 사포로 다듬어요.",
    f"받침(볼트 머리를 얹는 선반이 달린 부품)의 넓은 뒷면을 뒤판 앞면에 대고 두 구멍을 {HOLE_A}·{HOLE_B} 에 맞춰요. {SK_A} mm 꼬치 두 개를 뒤판 뒤에서 {HOLE_A}·{HOLE_B} 로 끝까지 밀어 넣어요.",
    f"{SK_G} mm 꼬치를 뒤판 뒤에서 {HOLE_G} 로 끝까지 밀어 넣어요. 너트가 볼트를 따라 돌지 못하게 잡아 주는 안내 꼬치예요.",
    "볼트를 머리가 위로 오게 세워 들어요. 너트를 볼트 끝(머리 반대쪽)에 대고, 위에서 내려다보아 시계 방향으로 돌려 올려요. 이 볼트는 왼나사(보통 나사와 거꾸로 감긴 나사)라서 보통 나사와 반대 방향이에요. "
    "너트 아랫면이 볼트 끝에서 2 cm 쯤 올라오면 멈춰요.",
    f"너트 뒤의 지느러미(납작한 판)가 뒤판을 보게 볼트를 들고, 머리 바로 아래의 가는 목을 선반의 홈에 앞에서 밀어 넣어요. 머리는 선반 위, 턱(목 아래 굵어지는 곳)은 선반 아래에 와요. "
    f"지느러미의 긴 구멍에 {HOLE_G} 꼬치가 들어가요.",
    f"{PIN_L} mm 꼬치(문 꼬치)를 선반 옆 구멍에 끝까지 밀어 넣어 홈 입구를 막아요. 꼬치 양쪽 끝이 조금씩 삐져나와요. 이제 볼트는 제자리에서 돌기만 하고 빠지지 않아요.",
    f"볼트 끝 가까이에 옆으로 뚫린 구멍이 있어요. 너트는 구멍보다 위에 있어요. {SPIN_L} mm 꼬치(멈춤 꼬치)를 이 구멍에 끝까지 꿰어요. 꼬치 양쪽이 같은 길이로 나와요. 너트가 아래로 내려오면 이 꼬치에 걸려 멈춰요.",
    f"{KNOB_LEN} mm 꼬치를 볼트 머리 위 손잡이 구멍에 바닥까지 꽂아요.",
    "손잡이를 위에서 보아 시계 반대 방향으로 돌려요. 볼트 한 바퀴에 너트가 나사산 한 칸(10 mm)씩 곧게 올라가요. 세 바퀴 돌리면 볼트의 턱에 닿아 멈춰요. "
    "거꾸로 돌리면 내려와서 멈춤 꼬치에 닿아 멈춰요. 방향을 바꾸면 손잡이를 처음 35° 쯤 돌려도 너트가 움직이지 않고 헛돌 수 있어요(나사산 사이 틈 때문이에요).",
]

GUIDE = dict(
    principle="볼트의 나사산은 기둥을 빙글빙글 감고 올라가는 비탈길이에요. 너트 안쪽 홈이 이 비탈길에 물려 있어서, 볼트를 돌리면 비탈길이 너트를 밀어 올리거나 내려요. "
              "너트는 뒤의 지느러미가 안내 꼬치에 걸려 같이 돌지 못하니까 곧게 위아래로만 움직여요. 볼트 한 바퀴에 너트는 피치(나사산과 나사산 사이 거리) 10 mm 만큼 가요. 위쪽 끝은 볼트의 턱, 아래쪽 끝은 볼트 끝에 꿴 멈춤 꼬치가 받아요. "
              "도는 운동이 곧은 운동으로 바뀌는 거예요.",
    steps=STEP_TEXT,
    ask=[
        "손잡이를 두 바퀴 반 돌리면 너트는 몇 mm 움직일까요? 피치가 5 mm 인 볼트라면 같은 거리를 가려고 몇 바퀴 돌려야 할까요?",
        "손잡이 대신 너트를 손으로 위아래로 밀어 보세요. 볼트가 돌아가나요? 나사산의 비탈이 아주 완만하면 왜 거꾸로는 잘 안 돌아갈까요?",
    ],
    simplify=[
        "모델(책의 원본 기계를 본뜬 3D 설계)의 네모 나사산을 옆면이 기울어진 사다리꼴 나사산으로 바꿨어요. 볼트를 세워서 서포트(허공을 받쳐 주는 가는 기둥) 없이 뽑으려면 아래를 보는 면이 수평에서 45° 보다 가팔라야 해서 50° 로 했어요. "
        f"그래서 나사산 깊이가 3.75 mm 에서 {R_OUT - R_ROOT:g} mm 로 얕아졌어요. 피치 {P:g} mm, 바깥 지름 {2 * R_OUT:g} mm, 왼나사, 너트 크기와 오르내리는 거리 {TRAVEL:g} mm(세 바퀴)는 모델과 같아요.",
        "모델의 볼트 머리에는 손잡이가 없어요. 머리 한쪽에 귀를 붙여 꼬치 손잡이를 세워 꽂게 했어요(축에서 18 mm).",
        f"모델의 머리 받침 선반(두께 4 mm)을 두께 {SH_T:g} mm 받침으로 바꿨어요. 볼트 목이 앞이 열린 홈에 들어가고, 목 아래에 턱을 붙여 볼트가 위로 빠지지 않게 했어요. 홈 입구는 가로로 꽂는 꼬치가 막아요. "
        f"선반 높이를 꼬치 구멍 줄에 맞추느라 볼트가 모델보다 {Y_ST - 132.5:g} mm 높아요.",
        f"모델의 돌림 막이 레일(너트 뒷면이 미끄러지는 막대) 대신, 너트 뒤에 지느러미를 붙이고 그 긴 구멍에 뒤판 {HOLE_G} 꼬치를 넣었어요. 축에서 멀리 잡아서 덜 뻑뻑해요. 세 바퀴 올라갔다 내려오는 양 끝은 안내 꼬치가 아니라 볼트가 받게 했어요. 위쪽은 나사산이 끝나는 곳의 턱(굵은 몸통 윗면), 아래쪽은 볼트 끝 가로 구멍에 꿴 {SPIN_L} mm 멈춤 꼬치예요. 그래서 끝에서 억지로 돌려도 힘이 볼트와 너트 안에서 닫혀 받침과 꼬치는 힘을 받지 않아요. 긴 구멍 끝은 그보다 {STOP_M:g} mm 뒤에 있어서 안내 꼬치는 끝을 받지 않고, 너트가 돌지 못하게 잡기만 해요(꼬치가 지느러미에 닿는 곳은 뒤판 쪽 {RELIEF_Z:g} mm 까지).",
        f"볼트 축을 뒤판에서 30 mm(모델) 대신 {ZC:g} mm 앞에 두었어요. 손잡이를 잡은 손가락이 뒤판에 닿지 않게 하려고요.",
        f"볼트 끝의 둥근 끝은 45° 로 깎은 끝으로 바꾸고, 볼트 속에 지름 {2 * R_BORE:g} mm 구멍을 내어 플라스틱을 아꼈어요. 나사부 길이는 턱과 멈춤 꼬치 구멍이 들어가서 89 mm 에서 {Y_SS - Y_TIP:.0f} mm 로 짧아요.",
    ],
    note="볼트는 머리가 아래로 세워서, 너트·받침은 넓은 면을 바닥에 놓고 모두 받침(서포트) 없이 뽑아요. 나사산이 매끄럽게 나오게 층 높이(한 층의 두께) 0.2 mm 이하, 바깥 벽 3겹 이상으로 해요. "
         "너트가 뻑뻑하면 볼트 나사산에 연필심 가루를 문질러요. 너트를 처음 끼울 때 비뚤게 들어가지 않게 볼트 끝을 곧게 세우고 돌려요. "
         "세 바퀴 끝에서 너트가 볼트의 턱이나 멈춤 꼬치에 닿으면 더 돌리지 말아요(그 힘은 볼트와 너트가 받아요). 문 꼬치와 멈춤 꼬치가 한쪽으로 밀려 나오면 가운데로 도로 밀어 넣어요.",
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


def _free(f, lim, it=10, tol=1e-4):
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


def bolt_piece(theta, yc):
    """볼트 나사부에서 높이 yc 둘레 30 mm 만(축 좌표, θ 돌림) — 너트와 맞대는 검사용"""
    return thread(yc - 15.0, yc + 15.0).rotate((0, 0, theta))


def nut_at(theta, dy=0.0, dx=0.0, dyy=0.0, phi=0.0):
    """축 좌표의 너트: 볼트 θ 자리 + dy(축 방향) + (dx, dyy) 옆으로 + phi 돌림"""
    m = nut_local().rotate((0, 0, phi)) if phi else nut_local()
    return m.translate((dx, dyy, rise(theta) + dy))


def axial_free(theta):
    """볼트 θ 에서 너트를 위·아래로 밀어 나사산이 닿기까지의 거리 → (위, 아래)"""
    yc = YN0 + rise(theta)
    B = bolt_piece(theta, yc)
    up = _free(lambda s: vol(B ^ nut_at(theta, s)), 1.5)
    dn = _free(lambda s: vol(B ^ nut_at(theta, -s)), 1.5)
    return up, dn


def axial_slice(m):
    """축 좌표 입체를 로컬 y = 0 면(축을 지나는 면)으로 자른 모양 (x, 높이)"""
    return K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)


def _widths(sec, x, y0, y1):
    seg = LineString([(x, y0), (x, y1)]).intersection(sec)
    return [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.05]


def thread_shape():
    """볼트·너트를 축을 지나는 면으로 잘라 나사산 모양을 잰다"""
    yc = YN0
    sb = axial_slice(bolt_piece(0.0, yc)).intersection(box(0, yc - 12, 20, yc + 12))
    sn = axial_slice(nut_at(0.0)).intersection(box(0, yc - NUT_H / 2 + 0.5, 20, yc + NUT_H / 2 - 0.5))
    # 볼트 옆면 기울기: 반지름 R_M ∓ 0.6 에서 이 두께 차
    wa = sorted(_widths(sb, R_M - 0.6, yc - 11, yc + 11))
    wb = sorted(_widths(sb, R_M + 0.6, yc - 11, yc + 11))
    wa_, wb_ = wa[len(wa) // 2], wb[len(wb) // 2]
    tilt = math.degrees(math.atan2((wa_ - wb_) / 2, 1.2))          # 옆면이 수평과 이루는 각(반지름 1.2 바뀔 때 이 반폭 변화)
    crest_b = max(_widths(sb, R_OUT - 0.05, yc - 11, yc + 11))
    root_gap = max(_widths(box(0, yc - 12, 20, yc + 12).difference(sb), R_ROOT + 0.05, yc - 11, yc + 11))
    nut_teeth = [w for w in _widths(sn, R_NUT_IN + 0.05, yc - 10, yc + 10)]
    crest_n = max(nut_teeth) if nut_teeth else 0.0
    # 틈: 볼트 단면과 너트 단면 사이 가장 가까운 거리(옆면), 이끝 ↔ 이뿌리(반지름)
    gap_min = sb.distance(sn)
    pitch_cross = [g for g in getattr(LineString([(R_M, yc - 11), (R_M, yc + 11)]).intersection(sb), "geoms", [])]
    lmax = max(g.length for g in pitch_cross)
    centers = sorted((g.coords[0][1] + g.coords[-1][1]) / 2 for g in pitch_cross if g.length > lmax - 0.05)   # 잘린 끝 이는 뺌
    pitch = (centers[-1] - centers[0]) / (len(centers) - 1) if len(centers) > 1 else 0.0
    return dict(tilt=tilt, crest_b=crest_b, crest_n=crest_n, root_gap=root_gap, gap=gap_min, pitch=pitch,
                depth=R_OUT - R_ROOT, engage=R_OUT - R_NUT_IN)


def _modulus(g):
    """단면의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 mm³"""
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


def _modulus_axis(g, axis_y=True):
    """한 방향 굽힘(가로축 둘레)의 단면 계수"""
    c = g.centroid
    g = affinity.translate(g, -c.x, -c.y)
    I = 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            cc = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(cc, cc[1:]):
                I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
    return I / max(abs(g.bounds[1]), abs(g.bounds[3]))


PUSH_N = 10.0                    # 손 힘(뉴턴)
SIGMA_MAX = 10.0                 # 층 사이 응력 기준(메가파스칼) — 층 사이 견딤 약 20 의 절반
SIG_BAMBOO = 35.0                # 대나무 꼬치 굽힘 기준(메가파스칼, 081·086 과 같음) — 대나무는 60 이상 견딤
TAU_BAMBOO = 10.0                # 대나무 꼬치가 가로 힘에 쪼개지는 전단 기준(메가파스칼) — 대나무 결 방향 전단 15 안팎의 2/3
MU_LO, MU_HI = 0.3, 0.5
MU_THREAD_MIN = 0.1              # 연필심 가루를 바른 나사산의 가장 매끄러운 마찰 계수(마찰이 작을수록 나사가 키우는 힘이 커요)


def thread_force(torque, mu):
    """볼트를 torque(N·mm) 로 돌릴 때 나사산이 너트를 축 방향으로 미는 힘(뉴턴) — 머리 밑 마찰은 빼고(아래 stop_force 가 뺌)"""
    lam = math.atan(P / (2 * math.pi * R_M))
    rho = math.atan(mu / math.cos(FLANK_H * DEG))
    return torque / (R_M * math.tan(lam + rho))


def stop_force(torque):
    """너트가 끝(턱이나 멈춤 꼬치)에 닿은 뒤에도 torque(N·mm) 로 더 돌릴 때 나사가 키우는 축 방향 힘(뉴턴).
    가장 매끄러운 나사산(MU_THREAD_MIN)만 보고, 끝 면의 마찰이 돌림 힘을 덜어 주는 몫은 안 셈(힘을 크게 잡음).
    끝을 볼트 자신이 받으니 이 힘은 너트 → 턱(또는 멈춤 꼬치) → 볼트 → 나사산 → 너트로 볼트와 너트 안에서 닫혀요"""
    k_thread = R_M * math.tan(math.atan(P / (2 * math.pi * R_M)) + math.atan(MU_THREAD_MIN / math.cos(FLANK_H * DEG)))
    return torque / k_thread


def lock_ratio(mu, arm):
    """너트가 안내 꼬치에 눌리는 마찰이 너트를 미는 힘을 이기는 정도(1 이상이면 끼어서 안 움직임)"""
    lam = math.atan(P / (2 * math.pi * R_M))
    rho = math.atan(mu / math.cos(FLANK_H * DEG))
    return mu * R_M * math.tan(lam + rho) / arm


def lock_mu(arm):
    lo, hi = 0.0, 5.0
    for _ in range(50):
        mid = (lo + hi) / 2
        if lock_ratio(mid, arm) < 1.0:
            lo = mid
        else:
            hi = mid
    return lo


def tilt_limit(theta, direction):
    """볼트를 선반 위 머리 가장자리를 받침점으로 기울여(direction: 끝이 가는 쪽 (dx, dz)) 받침·문 꼬치에 닿기까지의 각(도)"""
    dxu, dzu = direction
    # 머리 밑면 ∩ 선반 윗면(앞에서 본 (x, z)) 에서 끝이 가는 쪽의 반대쪽 맨 끝이 받침점
    a = theta * DEG
    head = affinity.rotate(hex2d(), theta, origin=(0, 0))
    head_xz = affinity.affine_transform(head, [1, 0, 0, -1, 0, ZC])          # 로컬 (x, y) → 조립 (x, z = ZC − y)
    shelf = box(-SH_HW, 0, SH_HW, Z_SH1).difference(LineString([(0, ZC), (0, Z_SH1 + 5)]).buffer(THROAT, 64))
    sup = head_xz.intersection(shelf)
    pts = [c for p in K.D.polys(sup) for c in p.exterior.coords]
    px, pz = min(pts, key=lambda c: c[0] * dxu + c[1] * dzu)
    ax_ = (-dzu, dxu)                                                          # 기울이는 축(수평, 끝이 가는 쪽에 수직)
    holder = statics()["bracket"] + statics()["pin"]
    B = bolt_asm(theta)

    def tilted(deg):
        # 받침점 (px, Y_ST, pz) 둘레로, 끝(아래)이 direction 쪽으로 가게 돌림
        t = math.radians(deg)
        ux, uz = ax_
        c, s = math.cos(t), math.sin(t)
        # 축 u = (ux, 0, uz) 둘레 회전 행렬(로드리게스)
        R = np.array([[c + ux * ux * (1 - c), -uz * s, ux * uz * (1 - c)],
                      [uz * s, c, -ux * s],
                      [uz * ux * (1 - c), ux * s, c + uz * uz * (1 - c)]])
        o = np.array([px, Y_ST, pz])
        tvec = o - R @ o
        return R, tvec
    def place(m, deg):
        R, tv = tilted(deg)
        return m.transform([[R[0, 0], R[0, 1], R[0, 2], tv[0]], [R[1, 0], R[1, 1], R[1, 2], tv[1]], [R[2, 0], R[2, 1], R[2, 2], tv[2]]])
    # 끝이 direction 쪽으로 가는 회전 부호 고르기
    R, tv = tilted(1.0)
    tip = R @ np.array([0.0, Y_TIP, ZC]) + tv
    sgn = 1.0 if (tip[0] * dxu + (tip[2] - ZC) * dzu) > 0 else -1.0
    lim = _free(lambda d: vol(place(B, sgn * d) ^ holder), 4.0, it=11, tol=1e-3)
    deg = 4.0 if lim is None else lim
    return sgn * deg, place, (px, pz)


def shaft_stress():
    """손잡이 꼬치 끝(손이 닿는 가장 높은 곳)을 옆으로 PUSH_N 밀 때 볼트를 높이마다 잘라(층과 같은 면) 굽힘 응력을 잰 가장 큰 곳"""
    tip_y = Y_HT - KNOB_DEPTH + KNOB_LEN
    best = None
    y = Y_SB + 0.2
    W = bolt_local()
    while y <= Y_HT - 0.2:
        s = K.D.man_slice(W, y)
        z = _modulus(s)
        sig = PUSH_N * (tip_y - y) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, y=y, Z=z, arm=tip_y - y)
        y += 0.5
    return best


def bracket_stress(F):
    """받침 선반이 볼트 축 자리에서 위·아래로 F(뉴턴) 받을 때, 층(뒤판과 나란한 면)마다 잘라 잰 굽힘 응력의 가장 큰 곳"""
    m = bracket_asm()
    best = None
    z = 0.3
    while z < ZC - 2:
        s = K.D.man_slice(m, z)
        Z = _modulus_axis(affinity.rotate(s, 0, origin=(0, 0)))
        sig = F * (ZC - z) / Z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, z=z, Z=Z)
        z += 0.5
    return best


def fin_stress(W, Fx):
    """너트가 끝에 닿아 지느러미 긴 구멍 끝이 안내 꼬치에 W(위아래)·Fx(옆) 를 받을 때, 너트 윗면 위 지느러미를 층(높이)마다 잘라 잰 응력"""
    m = nut_local()
    top_contact = YN0 + S_TOP
    best = None
    y = YN0 + NUT_H / 2 + 0.2
    while y < top_contact:
        s = K.D.man_slice(m, y)
        Z = _modulus_axis(affinity.rotate(s, 90, origin=(0, 0)))   # 옆(x) 힘 굽힘
        sig = Fx * (top_contact - y) / Z + W / s.area
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, y=y - YN0 - NUT_H / 2, A=s.area, Z=Z)
        y += 0.5
    return best


def teeth_shear(W):
    """나사산 이가 W 로 밀릴 때 이 뿌리 전단 응력: 축을 지나는 단면에서 이 뿌리 자리 길이를 재어 둘레로 넓힘"""
    sb = axial_slice(bolt_piece(0.0, YN0))
    sn = axial_slice(nut_at(0.0))
    y0, y1 = YN0 - NUT_H / 2, YN0 + NUT_H / 2
    ln = sum(_widths(sn, R_OUT + 0.05, y0, y1))             # 너트 이 뿌리(볼트 이끝 바로 바깥)
    lb = sum(_widths(sb.intersection(box(0, y0, 20, y1)), R_NUT_IN - 0.05, y0, y1))   # 볼트 이 뿌리(너트 이끝 바로 안쪽)
    tn = W / (2 * math.pi * (R_OUT + 0.05) * ln)
    tb = W / (2 * math.pi * (R_NUT_IN - 0.05) * lb)
    return tn, tb


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    S = statics()
    # 1 축 자리
    ok_holes = all(K.name_of(*K.hole(h)) == h for h in (HOLE_A, HOLE_B, HOLE_G)) and XA == XB == XG == 0.0
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위, 볼트 축은 그 바로 앞", ok_holes and abs(YA - (Y_SB + Y_ST) / 2) < 1e-9,
                      f"받침 고정 {HOLE_A}·{HOLE_B}, 너트 안내 {HOLE_G}(모두 가운데 줄). 볼트 축은 뒤판 앞면에서 {ZC:g} mm, 선반 가운데 높이 {YA:g} = {HOLE_A} 구멍 줄"))

    # 2 나사산 모양(잘라서 잼)
    ts = thread_shape()
    ok = ts["tilt"] >= 45.0 and ts["crest_b"] >= 1.9 and ts["crest_n"] >= 1.9 and 0.29 <= ts["gap"] <= 0.41 and abs(ts["pitch"] - P) < 0.05
    rows.append(K.row("나사산이 서포트 없이 뽑히는 사다리꼴(옆면 45° 보다 가파름), 이끝 두께 1.9 mm 이상, 틈 한쪽 0.3~0.4", ok,
                      f"볼트·너트를 축을 지나는 면으로 잘라 쟀어요. 옆면이 수평과 이루는 각 {ts['tilt']:.1f}°, 피치 {ts['pitch']:.2f} mm, 깊이 {ts['depth']:g} mm, "
                      f"볼트 이끝 두께 {ts['crest_b']:.2f} mm, 너트 이끝 두께 {ts['crest_n']:.2f} mm, 볼트 이뿌리 바닥 폭 {ts['root_gap']:.2f} mm. "
                      f"볼트와 너트 단면 사이 가장 가까운 틈 {ts['gap']:.3f} mm(옆면 {C_N:g}), 이끝과 이뿌리 사이 {C_R:g} mm, 서로 물리는 깊이 {ts['engage']:.2f} mm"))

    # 3 나선 입체끼리 겹침
    worst, where = 0.0, ""
    for k in range(25):
        th = 45.0 * k
        yc = YN0 + rise(th)
        v = vol(bolt_piece(th, yc) ^ nut_at(th))
        if v > worst:
            worst, where = v, f"볼트 {th:g}°"
    for k in range(8):
        th = 135.0 * k + 17.0
        yc = YN0 + rise(th)
        B = bolt_piece(th, yc)
        for dx, dyy in ((0.3, 0), (-0.3, 0), (0, 0.3), (0, -0.3)):
            v = vol(B ^ nut_at(th, dx=dx, dyy=dyy))
            if v > worst:
                worst, where = v, f"볼트 {th:g}°, 너트가 옆으로 0.3 밀림"
    rad = _free(lambda s: vol(bolt_piece(0.0, YN0) ^ nut_at(0.0, dx=s)), 1.0)
    rows.append(K.row("볼트와 너트 나선 입체끼리 겹침 0.01 세제곱 mm 이하(세 바퀴 동안 25자세 + 너트가 옆으로 0.3 mm 밀린 32자세)",
                      worst <= 0.01 and rad is not None and rad >= 0.3,
                      f"가장 큰 겹침 {worst:.5f} 세제곱 mm{(' (' + where + ')') if where else ''}. 너트를 옆으로 밀면 {rad:.2f} mm 에서 나사산이 닿아요(틈만큼 놀다가 나사산이 다시 가운데로 잡아 줘요)"))

    # 4 한 바퀴에 피치만큼(입체로)
    ths = [180.0 * k for k in range(7)]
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
    rows.append(K.row("볼트 한 바퀴에 너트가 피치 10 mm 만큼 감(입체로 잼), 위에서 보아 시계 반대로 돌리면 올라감",
                      okm and abs(slope - P) < 0.03 and dev < 0.03,
                      f"볼트를 반 바퀴씩 세 바퀴 돌려 가며(7자세) 너트를 위아래로 밀어 나사산이 닿는 두 곳의 가운데를 쟀어요: 한 바퀴에 {slope:+.3f} mm(+ 는 위로), "
                      f"곧은 줄에서 벗어난 것 최대 {dev:.3f} mm. 세 바퀴면 {3 * slope:.2f} mm(모델 0.60 의 50배 = 30)"))

    # 5 헛도는 각(축 방향 놀음)
    play = max(plays) if plays else 9.0
    back = play / P * 360.0
    rows.append(K.row("방향을 바꿀 때 헛도는 각(나사산 사이 축 방향 놀음)을 학생 글에 적음", play < 1.2 and f"{5 * round(back / 5):.0f}°" in STEP_TEXT[-1],
                      f"너트가 볼트 위에서 축 방향으로 {min(plays):.2f}~{play:.2f} mm 놀아요(옆면 틈 {C_N:g} mm 의 두 배를 축 방향으로 잰 것). 방향을 바꾸면 볼트가 {back:.0f}° 쯤 헛돈 뒤에 너트가 움직여요. 마지막 단계 글에 적었어요"))

    # 6 안내: 너트는 돌지 못하고 곧게만, 끝은 긴 구멍 두 끝
    skG = S["skG"]
    rot_p = _free(lambda d: ovl(nut_asm(540.0, phi=d, dy=-rise(d)), skG), 5.0)
    rot_m = _free(lambda d: ovl(nut_asm(540.0, phi=-d, dy=rise(d)), skG), 5.0)
    mid_th = 540.0
    up = _free(lambda s: ovl(nut_asm(mid_th, dy=s), skG), TRAVEL / 2 + 2)
    dn = _free(lambda s: ovl(nut_asm(mid_th, dy=-s), skG), TRAVEL / 2 + 2)
    trav = (up or 0) + (dn or 0)
    lo_y = YN0 + rise(mid_th) - (dn or 0)
    hi_y = YN0 + rise(mid_th) + (up or 0)
    # 끝은 볼트 자신이 받음: 위는 턱(어깨) 윗면, 아래는 멈춤 꼬치 — 긴 구멍 끝은 그보다 STOP_M 뒤
    sh_solid, sp_solid = to_asm(shoulder_local()), spin_asm(mid_th)
    up_b = _free(lambda s: ovl(nut_asm(mid_th, dy=s), sh_solid), TRAVEL / 2 + 3)
    dn_b = _free(lambda s: ovl(nut_asm(mid_th, dy=-s), sp_solid), TRAVEL / 2 + 3)
    full_lo = Y_TIP + (R_OUT - R_TIP0)                     # 나사산이 다 자란 곳
    okb = up_b is not None and dn_b is not None
    trav_b = (up_b or 0) + (dn_b or 0)
    m_top, m_bot = (up or 0) - (up_b or 0), (dn or 0) - (dn_b or 0)
    ok6 = rot_p is not None and rot_m is not None and max(rot_p, rot_m) < 2.0 and up is not None and dn is not None and okb \
        and abs(trav_b - TRAVEL) < 0.3 and abs(trav - (TRAVEL + 2 * STOP_M)) < 1.0 and min(m_top, m_bot) >= 0.8 \
        and YN0 - NUT_H / 2 >= full_lo
    rows.append(K.row("너트는 안내 꼬치에 걸려 돌지 못하고 곧게만 감, 끝은 볼트가 받음(위 턱, 아래 멈춤 꼬치)·긴 구멍 끝은 그보다 0.8 mm 이상 뒤(세 바퀴)",
                      ok6,
                      f"너트를 축 둘레로 돌려 보면 시계 반대 {rot_p:.2f}°·시계 {rot_m:.2f}° 에서 지느러미가 {HOLE_G} 꼬치에 닿아요(긴 구멍 틈 한쪽 0.3 mm). "
                      f"위아래로는 볼트가 먼저 받아 {trav_b:.2f} mm 가서 멈춰요(볼트 {trav_b / P:.2f} 바퀴): 위는 턱 윗면({Y_SS:g}), 아래는 멈춤 꼬치 윗면({ZP + R_SK:.1f}). "
                      f"긴 구멍 끝은 위로 {m_top:.2f} mm, 아래로 {m_bot:.2f} mm 더 뒤({trav:.2f} mm)라서 끝에서 억지로 돌려도 {HOLE_G} 꼬치는 힘을 안 받아요. "
                      f"너트 아랫면은 나사산이 다 자란 곳({full_lo:.1f}) 위에서 멈춰요"
                      if ok6 or (rot_p and rot_m and up and dn) else "안내가 안 됨"))

    # 7 끼임(잠기기 시작하는 마찰 계수)
    nz = nut_asm(mid_th).bounding_box()
    tip_z = min(skG.bounding_box()[5], RELIEF_Z)             # 꼬치가 닿는 가장 앞(좁은 구멍은 RELIEF_Z 까지)
    arm = ZC - tip_z                                       # 지느러미가 꼬치에 닿을 수 있는 가장 가까운 곳까지의 지렛대
    mu_l = lock_mu(arm)
    r3, r5 = lock_ratio(MU_LO, arm), lock_ratio(MU_HI, arm)
    lam = math.degrees(math.atan(ts["pitch"] / (2 * math.pi * R_M)))
    rows.append(K.row("안 끼임: 너트가 안내 꼬치에 눌리는 마찰로 잠기기 시작하는 마찰 계수가 0.5 의 1.4배 이상", mu_l >= 0.7 and r5 < 1.0 and r3 < 1.0,
                      f"볼트를 돌리면 나사산 마찰이 너트를 함께 돌리려 하고, 그 힘을 지느러미가 {HOLE_G} 꼬치에 기대어 받아요. 꼬치에 눌리는 힘의 마찰이 너트를 미는 힘을 이기면 끼어요. "
                      f"입체에서 잰 값: 나사산 리드각(비탈 각) {lam:.2f}°(피치 {ts['pitch']:.2f}, 피치 반지름 {R_M:g}), 옆면 {ts['tilt']:.0f}°, 꼬치가 닿는 가장 앞이 뒤판에서 {tip_z:.1f} mm 라 축에서 지렛대 {arm:.1f} mm(가장 짧은 경우). "
                      f"마찰을 이기는 정도가 마찰 계수 0.3 에서 {r3:.2f}, 0.5 에서 {r5:.2f}(1 이면 끼어요). 잠기기 시작하는 마찰 계수 {mu_l:.2f} = 0.5 의 {mu_l / 0.5:.2f}배"))

    # 8 턱·문 꼬치: 볼트가 축 방향·앞으로 못 빠짐
    holder = S["bracket"] + S["pin"]
    lift = _free(lambda s: ovl(bolt_asm(0.0, dy=s), holder), 2.0)
    fwd = _free(lambda s: ovl(bolt_asm(0.0, dz=s), holder), 3.0)
    bwd = _free(lambda s: ovl(bolt_asm(0.0, dz=-s), holder), 3.0)
    side = _free(lambda s: ovl(bolt_asm(0.0, dx=s), holder), 3.0)
    down = ovl(bolt_asm(0.0, dy=-0.05), holder)
    rest = ovl(bolt_asm(0.0), holder)
    ok8 = lift is not None and lift < 0.6 and fwd is not None and fwd < 0.6 and bwd is not None and side is not None and down > 1e-3 and rest <= 0.01
    rows.append(K.row("볼트가 축 방향으로 빠지지 않게 잡는 턱, 앞으로 빠지지 않게 막는 문 꼬치(입체를 밀어 봄)", ok8,
                      f"머리가 선반에 얹혀 아래로는 못 가고(0.05 mm 내리면 겹침 {down:.2f} 세제곱 mm), 위로 {lift:.2f} mm 들리면 턱이 선반 밑 원뿔 자리에 닿아요. "
                      f"앞으로 {fwd:.2f} mm 가면 목이 문 꼬치에, 뒤로 {bwd:.2f} mm 가면 홈 끝에, 옆으로 {side:.2f} mm 가면 홈 옆에 닿아요. 쉬는 자리 겹침 {rest:.4f}"
                      if ok8 or (lift and fwd and bwd and side) else "볼트가 빠짐"))

    # 9 기울기(받침점 둘레로 입체를 기울여 봄)
    tl_rep, tl_ok = [], True
    for th in (0.0, 30.0):
        for d in ((0.0, 1.0), (0.0, -1.0), (1.0, 0.0), (-1.0, 0.0)):
            deg, place, piv = tilt_limit(th, d)
            Bt = place(bolt_asm(th), deg)
            Nt = place(nut_asm(th + 360.0), deg)
            g_skG = Bt.min_gap(S["skG"], 5.0)
            hit = max(ovl(Bt, S["skG"]), ovl(Bt, S["board"]), ovl(Bt, S["base"]), ovl(Nt, S["board"]))
            bb0, bb1 = bolt_asm(th).bounding_box(), Bt.bounding_box()
            tip_move = max(abs(bb1[0] - bb0[0]), abs(bb1[2] - bb0[2]), abs(bb1[3] - bb0[3]), abs(bb1[5] - bb0[5]))
            nb = Nt.bounding_box()
            engage = SK_G - K.BOARD_T - max(FIN_Z0, nb[2])            # 지느러미 속에 든 꼬치 길이
            tl_rep.append((abs(deg), tip_move, g_skG, engage, hit))
            tl_ok &= abs(deg) < 3.0 and hit <= 0.01 and g_skG > 0.3 and engage >= 7.0
    wdeg = max(r[0] for r in tl_rep)
    rows.append(K.row("볼트가 선반 홈 안에서 가장 많이 기울어도(받침점 둘레로 입체를 기울여 잼) 안내 꼬치·뒤판에 안 닿고 지느러미가 꼬치에서 안 빠짐", tl_ok,
                      f"머리 가장자리를 받침점으로 앞·뒤·옆 네 쪽, 머리 각 두 가지로 기울여 받침·문 꼬치에 닿을 때까지: 가장 크게 {wdeg:.2f}°(받침 길이 = 선반 두께 {SH_T:g} mm 와 머리·턱이 막음). "
                      f"그때 볼트 끝이 옆으로 {max(r[1] for r in tl_rep):.2f} mm 까지 움직이고, 볼트와 {HOLE_G} 꼬치 틈 {min(r[2] for r in tl_rep):.2f} mm 이상, "
                      f"지느러미 속에 든 꼬치 {min(r[3] for r in tl_rep):.1f} mm 이상, 뒤판·바닥판 겹침 {max(r[4] for r in tl_rep):.4f}"))

    # 10 부품 겹침(돌리며)
    worst, where = 0.0, ""
    for k in range(13):
        th = 90.0 * k
        mv = movers(th)
        pairs = [("bolt", "nut"), ("knob", "nut"), ("spin", "nut")]
        for a, b in pairs:
            v = ovl(mv[a], mv[b])
            if v > worst:
                worst, where = v, f"{KO[a]}와 {KO[b]}, 볼트 {th:g}°"
        for a in mv:
            for nm, s in S.items():
                v = ovl(mv[a], s)
                if v > worst:
                    worst, where = v, f"{KO[a]}와 {KO[nm]}, 볼트 {th:g}°"
    for th in (15.0, 200.0, 610.0, 1040.0):
        mv = movers(th, bdy=G_AX - 0.02)                    # 볼트가 턱까지 들린 자세(끝에 닿은 너트는 못 들려서 끝 가까이는 뺌)
        for a in mv:
            for nm, s in S.items():
                v = ovl(mv[a], s)
                if v > worst:
                    worst, where = v, f"{KO[a]}(들림)와 {KO[nm]}, 볼트 {th:g}°"
    rows.append(K.row("부품 겹침 0.01 세제곱 mm 이하(볼트를 세 바퀴 90° 마다 13자세 + 턱까지 들린 4자세, 볼트·너트·손잡이 꼬치 대 받침·문 꼬치·꼬치·뒤판·바닥판)",
                      worst <= 0.01, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}".rstrip()))

    # 11 조립 순서
    pw, pwhere = 0.0, ""
    ins_th = 540.0
    fixed = {k: S[k] for k in ("bracket", "skA", "skB", "skG", "board", "base")}
    for dz in (80.0, 50.0, 30.0, 20.0, 14.0, 9.0, 6.0, 4.0, 2.5, 1.5, 0.8, 0.3, 0.05):
        bm = bolt_asm(ins_th, dy=0.2, dz=dz)
        nm_ = nut_asm(ins_th, dy=0.2, dz=dz)
        for b, mb in fixed.items():
            v = max(ovl(bm, mb), ovl(nm_, mb))
            if v > pw:
                pw, pwhere = v, f"볼트·너트와 {KO[b]}, {dz:g} mm 앞일 때"
    rest_parts = bolt_asm(0.0) + S["bracket"]
    for dx in (60.0, 40.0, 25.0, 15.0, 8.0, 3.0, 0.5):
        v = ovl(pin_asm(dx), rest_parts + nut_asm(0.0))
        if v > pw:
            pw, pwhere = v, f"문 꼬치, {dx:g} mm 옆일 때"
    for dy in (40.0, 25.0, 12.0, 6.0, 2.0, 0.5):
        v = max(ovl(knob_asm(0.0, dy=dy), bolt_asm(0.0)), ovl(knob_asm(0.0, dy=dy), S["bracket"] + S["pin"]))
        if v > pw:
            pw, pwhere = v, f"손잡이 꼬치, {dy:g} mm 위일 때"
    rest_all = rest_parts + nut_asm(0.0, dy=0.5) + S["pin"]
    for dx in (60.0, 40.0, 25.0, 15.0, 8.0, 3.0, 0.5):                       # 멈춤 꼬치: 볼트를 세운 뒤 너트를 올려 두고 옆에서 구멍으로 밀어 넣음(너트는 아랫면이 45 mm 쯤)
        v = max(ovl(spin_asm(0.0, dx), rest_all), ovl(spin_asm(0.0, -dx), rest_all))
        if v > pw:
            pw, pwhere = v, f"멈춤 꼬치, {dx:g} mm 옆일 때"
    rows.append(K.row("조립 순서: 너트를 끼운 볼트를 앞에서 똑바로 밀어 넣고, 문 꼬치·멈춤 꼬치를 옆에서, 손잡이 꼬치를 위에서 꽂을 때 걸리는 곳 없음", pw <= 0.01,
                      f"볼트·너트는 80 mm 앞에서 제자리까지 13곳(손으로 0.2 mm 들고), 문 꼬치·멈춤 꼬치는 60 mm 옆에서 7곳씩 양쪽, 손잡이 꼬치는 40 mm 위에서 6곳 재어 가장 큰 겹침 {pw:.4f} 세제곱 mm {pwhere}".rstrip()
                      + f". 이때 지느러미 긴 구멍이 {HOLE_G} 꼬치를 지나요"))

    # 12 손잡이
    tip_z_k = ZC + KNOB_R + R_SK
    back_z = ZC - KNOB_R - PAD_R
    deep = KNOB_DEPTH
    rows.append(K.row("손잡이 꼬치: 축에서 18 mm 이상, 8 mm 이상 물림(구멍 바닥이 막힘), 꼬치는 뒤판 앞 60 mm 이내, 맨 위에서 손이 닿음",
                      KNOB_R >= 18 and deep >= 8 and tip_z_k <= 60.0 and back_z > Z_BP1 + 2,
                      f"축에서 {KNOB_R:g} mm, 머리 위 구멍에 {deep:g} mm 물림(바닥이 막혀 더 못 들어감), 머리 위로 {KNOB_LEN - KNOB_DEPTH:g} mm 나와요. "
                      f"앞으로 가장 나올 때 꼬치가 뒤판 앞면에서 {tip_z_k:.1f} mm, 뒤로 가장 갈 때 귀가 뒤판에서 {back_z:g} mm(받침 뒤 판 앞면 {Z_BP1:g})"))

    # 13 손가락 자리
    fg_min, fg_who, fg_board = 9e9, "", 9e9
    others = {k: S[k] for k in ("bracket", "pin", "skA", "skB", "skG")}
    for k in range(24):
        th = 15.0 * k
        x, z = knob_xz(th)
        top = Y_HT - KNOB_DEPTH + KNOB_LEN
        finger = tf(cyl(0, 0, top - FINGER_LEN, top, FINGER_D / 2, 48), [[1, 0, 0, x], [0, 0, 1, 0], [0, -1, 0, z]])   # 세로 원기둥(꼬치 끝 15 mm)
        nt = nut_asm(th + 360.0 * (k % 3))
        for nm, m in list(others.items()) + [("nut", nt)]:
            g = float(finger.min_gap(m, 40.0))
            if g < fg_min:
                fg_min, fg_who = g, KO[nm]
        fg_board = min(fg_board, float(finger.min_gap(S["board"], 40.0)), float(finger.min_gap(S["base"], 40.0)))
    rows.append(K.row("손가락 자리: 지름 16 mm 손가락 원기둥이 손잡이 꼬치 끝 15 mm 를 감쌀 때 한 바퀴 내내 다른 부품·뒤판·바닥판에서 12 mm 이상",
                      fg_min >= 12.0 and fg_board >= 12.0,
                      f"24자세(15° 마다): 가장 가까운 부품({fg_who})에서 {fg_min:.1f} mm, 뒤판·바닥판에서 {fg_board:.1f} mm"))

    # 14 힘이 지나가는 길
    sh = shaft_stress()
    torque = PUSH_N * KNOB_R
    W = stop_force(torque)                                              # 끝에서 억지로 돌릴 때 나사가 키우는 축 방향 힘(볼트·너트 안에서 닫힘)
    Fx = torque / arm                                                   # 지느러미가 안내 꼬치에 기대어 받는 옆 힘(돌지 못하게 잡는 힘뿐)
    fs = fin_stress(0.0, Fx)
    y_fin = Y_HT - KNOB_DEPTH + KNOB_LEN - FINGER_LEN / 2.0             # 손가락 가운데 높이
    V_push = PUSH_N * (y_fin - Y_ST) / (AF / 2 + THROAT)                # 손잡이를 옆으로 밀 때 머리 가장자리·턱이 선반에 거는 위아래 힘(짝힘)
    bs = bracket_stress(V_push)
    tn, tb = teeth_shear(W)
    tau_neck = 16 * torque / (math.pi * (2 * RN) ** 3)                  # 목 비틀림
    # 안내 꼬치(대나무)의 굽힘: 이제 옆 힘 Fx 뿐(위·아래 끝 힘은 볼트가 받음), 뒤판 앞면에서 지느러미가 닿는 자리까지의 팔에 걸림
    Zsk = math.pi * K.SKEWER_D ** 3 / 32.0
    g_tip = min(SK_G - K.BOARD_T, RELIEF_Z)                            # 꼬치가 지느러미에 닿을 수 있는 가장 앞(뒤판 앞면에서) — 그 앞은 넓은 구멍이라 안 닿음
    lever_mid = (FIN_Z0 + g_tip) / 2.0                                 # 닿는 구간의 가운데
    sig_mid, sig_tip = Fx * lever_mid / Zsk, Fx * g_tip / Zsk
    # 손잡이 꼬치: 손가락 가운데(꼬치 끝에서 7.5 mm)를 10 뉴턴으로 옆으로 밀 때 머리 위 구멍 입구의 굽힘
    knob_out = KNOB_LEN - KNOB_DEPTH
    sig_knob = PUSH_N * (knob_out - FINGER_LEN / 2.0) / Zsk
    # 문 꼬치: 손잡이를 옆으로 10 뉴턴 밀 때 볼트가 문 꼬치에 기대는 힘(위·아래 받침이 모멘트를 받는다고 보고 같은 10 뉴턴), 선반 홈 폭 사이를 받친 보
    sig_door = PUSH_N * (2 * THROAT) / 4.0 / Zsk
    # 멈춤 꼬치: 너트 아랫면이 한쪽 끝에만 W 를 줘도, 볼트 살 밖(이뿌리 반지름)에서 꼬치 끝까지가 팔인 외팔보로 보고 굽힘·전단
    r_h = K.FIT_D / 2.0
    arm_pin = SPIN_L / 2.0 - R_ROOT
    sig_pin = W * arm_pin / Zsk
    tau_pin = W / (math.pi * K.SKEWER_D ** 2 / 4.0)
    # 볼트 끝 살: 구멍 높이 구간에서 가장 작은 단면에 W 가 걸리는 층 사이 응력, 구멍 끝 쪽으로 밀려 나가려는 살의 전단(구멍 양옆 두 면)
    zs = np.arange(ZP - r_h * SQ2 + 0.05, ZP + r_h - 0.04, 0.25)
    a_hole = min(K.D.man_slice(bolt_local(), float(z)).area for z in zs)
    sig_tipw = W / a_hole
    e_out = ZP - r_h * SQ2 - Y_TIP
    tau_so = W / (2.0 * e_out * (R_ROOT - R_BORE))
    sig_core = W / (math.pi * (R_ROOT ** 2 - R_BORE ** 2))              # 나사산과 턱 사이 볼트 속(속구멍 둘레 살) 층 사이 응력
    ok14 = (sh["sigma"] < SIGMA_MAX and fs["sigma"] < SIGMA_MAX and bs["sigma"] < SIGMA_MAX and max(tn, tb) < 5.0 and tau_neck < 5.0
            and sig_mid <= SIG_BAMBOO and sig_tip <= SIG_BAMBOO and sig_knob <= SIG_BAMBOO and sig_door <= SIG_BAMBOO
            and sig_pin <= SIG_BAMBOO and tau_pin <= TAU_BAMBOO and sig_tipw < SIGMA_MAX and tau_so < 5.0 and sig_core < SIGMA_MAX)
    rows.append(K.row("힘이 지나가는 길(손 10 뉴턴, 거꾸로·끝에서 억지로 돌릴 때 포함): 출력물 층 사이 응력 10 메가파스칼 미만, 나사산 이 뿌리 5 미만, 대나무 꼬치 굽힘 35 이하", ok14,
                      f"(1) 손잡이 꼬치 끝을 옆으로 10 뉴턴 밀 때: 볼트를 0.5 mm 마다 잘라 가장 센 곳은 높이 {sh['y']:.1f} mm(단면 계수 {sh['Z']:.0f}, 팔 {sh['arm']:.0f} mm) {sh['sigma']:.2f}, 목 비틀림 {tau_neck:.2f}; "
                      f"머리 가장자리·턱이 선반에 거는 위아래 힘 {V_push:.1f} 뉴턴으로 받침 선반(뒤판에서 {bs['z']:.1f} mm) {bs['sigma']:.2f}. "
                      f"(2) 너트가 끝(위 턱, 아래 멈춤 꼬치)에 닿은 채 10 뉴턴으로 더 돌릴 때(돌림 힘 {torque:.0f} 뉴턴·mm): 나사가 키우는 축 방향 힘은 가장 매끄러운 나사산(마찰 {MU_THREAD_MIN:g}) 에서 {W:.1f} 뉴턴이고, "
                      f"너트 → 끝 → 볼트 → 나사산 → 너트로 볼트와 너트 안에서 닫혀요. 이 뿌리 전단 너트 {tn:.2f}·볼트 {tb:.2f}, 나사산과 턱 사이 볼트 속 {sig_core:.2f}, "
                      f"멈춤 꼬치 구멍 높이의 볼트 단면({a_hole:.0f} 제곱 mm) {sig_tipw:.2f}, 구멍 끝 쪽 살 전단({e_out:.1f} mm) {tau_so:.2f}. "
                      f"(3) 대나무 꼬치(지름 {K.SKEWER_D:g}): 멈춤 꼬치(한쪽 끝에 {W:.1f} 뉴턴, 팔 {arm_pin:.2f} mm) 굽힘 {sig_pin:.1f}·전단 {tau_pin:.1f}(기준 {TAU_BAMBOO:g}); "
                      f"{HOLE_G} 안내 꼬치는 돌지 못하게 잡는 옆 힘 {Fx:.1f} 뉴턴뿐이라 힘이 닿는 구간(뒤판에서 {FIN_Z0:g}~{g_tip:g} mm) 가운데({lever_mid:.1f} mm)에 걸리면 {sig_mid:.1f}, 구간 끝({g_tip:g} mm)에 몰려도 {sig_tip:.1f}, "
                      f"지느러미(너트 윗면 위 {fs['y']:.1f} mm) {fs['sigma']:.2f}; "
                      f"손잡이 꼬치(손가락 가운데 {knob_out - FINGER_LEN / 2:.1f} mm 위) {sig_knob:.1f}; 문 꼬치(홈 폭 {2 * THROAT:.1f} mm 사이) {sig_door:.1f}"))

    # 14b 억지로 돌릴 때 받침을 떼는 힘
    k7_stop = 9e9
    if up_b is not None and dn_b is not None:
        k7_stop = max(ovl(nut_asm(mid_th, dy=up_b), skG), ovl(nut_asm(mid_th, dy=-dn_b), skG))
    w_nb = (vol(bolt_local()) + vol(nut_local()) + vol(spin_local())) * PLA * 9.81e-3        # 볼트·너트·멈춤 꼬치 무게(뉴턴)
    a12, a13 = YA - Y_SB, YB - Y_SB
    pull_push = PUSH_N * (y_fin - Y_SB) * a13 / (a12 ** 2 + a13 ** 2)                          # 참고: 손잡이를 앞으로 10 뉴턴 밀 때(돌리는 것과 무관) 받침 아랫 뒤 모서리가 받침점일 때 K13 이 받는 빼는 힘
    rows.append(K.row("억지로 돌릴 때 받침을 뒤판에서 떼는 힘 0 (끝은 볼트가 받고 안내 꼬치 긴 구멍 끝은 0.8 mm 이상 뒤)", ok6 and k7_stop <= 1e-4,
                      f"끝에 닿은 너트 자리(위 {up_b or 0:.2f}·아래 {dn_b or 0:.2f} mm 가서 볼트에 닿은 자리)에서 지느러미와 {HOLE_G} 꼬치 겹침 {k7_stop:.4f} 세제곱 mm = 안 닿음. "
                      f"끝에서 10 뉴턴으로 더 돌릴 때 나사가 키우는 {W:.0f} 뉴턴은 볼트·너트 안에서 닫혀서, 받침·{HOLE_A}·{HOLE_B}·{HOLE_G} 꼬치가 받는 위아래 힘은 0(볼트·너트·꼬치 무게 {w_nb:.2f} 뉴턴이 아래로 걸릴 뿐)이에요. "
                      f"참고로 돌리는 것과 상관없이 손잡이를 앞으로 10 뉴턴 밀면 {HOLE_B} 꼬치에 {pull_push:.0f} 뉴턴이 걸려요(꼬치가 받침 구멍에 꼭 끼어야 해요)"))

    # 15 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    g_front = SK_G - K.BOARD_T
    nut_back = AF / 2
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·외팔·끝 자리", lens_ok and g_front <= 40 and g_front > FIN_Z0 + 7 and ZC - nut_back - g_front >= 1.5
                      and SK_A - K.BOARD_T < HOLE_DEPTH and abs(PIN_L - 2 * SH_HW - 5.0) < 1e-9 and ZC - nut_back - g_front >= 5.0
                      and R_NUT_OUT + 1.0 <= SPIN_L / 2 <= AF / 2 and abs(ZP + R_SK - (YN0 - NUT_H / 2)) < 1e-9,
                      f"{HOLE_A}·{HOLE_B} {SK_A} mm: 받침 속 {SK_A - K.BOARD_T:g} mm(막힌 구멍 {HOLE_DEPTH:g}). {HOLE_G} {SK_G} mm: 뒤판 앞으로 {g_front:g} mm(외팔), "
                      f"지느러미 속 {g_front - FIN_Z0:g} mm 들어가고 끝이 너트 뒷면보다 {ZC - nut_back - g_front:g} mm 뒤에서 멈춰요(볼트와도 안 닿음). "
                      f"문 꼬치 {PIN_L} mm = 선반 폭 {2 * SH_HW:g} mm + 양쪽 2.5 mm 씩(손으로 잡고 밀 수 있게 삐져나옴). 멈춤 꼬치 {SPIN_L} mm: 볼트 끝 가로 구멍에 꿰어 양쪽 {SPIN_L / 2:g} mm 씩 나오고(너트 이뿌리 {R_NUT_OUT:g} 보다 {SPIN_L / 2 - R_NUT_OUT:.2f} mm 더, 너트 맞변 {AF / 2:g} 안), 윗면이 너트 아랫면 자리({YN0 - NUT_H / 2:g})에 와요. 손잡이 {KNOB_LEN} mm. 꼬치 뒤끝은 모두 뒤판 뒷면과 같게 해요"))

    # 16 살 두께
    walls = {}
    for y in (Y_TIP + 0.3, ZP, Y_TIP + 12, 80.0, Y_SS + 2.0, Y_CT + 1.0, Y_COL1 - 1.0, Y_ST + 1.0, Y_HT - 6.0):
        mw = K.min_wall(K.D.man_slice(bolt_local(), y))
        if mw is not None:
            walls[f"볼트_{y:.0f}"] = mw
    for y in (YN0 - 9.0, YN0, YN0 + 9.0, YN0 + NUT_H / 2 + 5, YN0 + S_TOP):
        mw = K.min_wall(K.D.man_slice(nut_local(), y))
        if mw is not None:
            walls[f"너트_{y - YN0:+.0f}"] = mw
    for z in (5.0, 9.0, 20.0, ZC, Z_PIN):
        mw = K.min_wall(K.D.man_slice(bracket_asm(), z))
        if mw is not None:
            walls[f"받침_{z:.0f}"] = mw
    walls.update(볼트_끝고리=R_TIP0 - R_BORE, 볼트_멈춤구멍끝살=ZP - K.FIT_D / 2 * SQ2 - Y_TIP, 볼트_멈춤구멍아래살=ZP - K.FIT_D / 2 - Y_TIP, 볼트_속구멍=R_ROOT - R_BORE, 볼트_귀=PAD_R - K.FIT_D / 2, 볼트_목=RN,
                 너트_구멍옆=FIN_HW - R_REL, 너트_구멍위=FIN_TOP - S_TOP - R_REL * SQ2, 너트_구멍아래=S_BOT + REL_IN - R_REL + NUT_H / 2, 너트_좁은구멍옆=FIN_HW - R_SL,
                 받침_문구멍위=Y_ST - Y_PIN - K.FIT_D / 2, 받침_문구멍앞=Z_SH1 - Z_PIN - K.FIT_D / 2 * SQ2,
                 받침_홈옆=SH_HW - (THROAT + CH_D * KC), 받침_K13앞=Z_BP1 - HOLE_DEPTH, 받침_K13위=Y_BP1 - YB - K.FIT_D / 2,
                 받침_K12위아래=SH_T / 2 - K.FIT_D / 2)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 볼트·너트·받침을 여러 높이에서 잘라 잰 구멍 둘레 살과 계산한 살 {len(walls)}곳"))

    # 17 서포트 없이 뽑음·한 덩어리
    rep, ok_ov = [], True
    pname = {"bolt": "볼트(손잡이·멈춤 꼬치 구멍 천장)", "nut": "너트", "bracket": f"받침({HOLE_B} 막힌 구멍 천장)"}
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m)
        pieces = len(m.decompose())
        rep.append(f"{pname[p['file'][4:-4]]} {area:.0f} 제곱 mm")
        ok_ov &= area < 30.0 and pieces == 1
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 위층이 45° 보다 더 밖으로 나간 곳은 작은 구멍 천장뿐), 부품마다 한 덩어리", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이: " + ", ".join(rep) + ". 나사산·턱은 50°, 옆 구멍은 위가 뾰족한 눈물 모양"))

    # 18 물샐틈없음
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('102-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))

    # 19 무대 안
    xs = (-(KNOB_R + PAD_R), KNOB_R + PAD_R)
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위)", xs[0] > K.BOARD_X[0] and xs[1] < K.BOARD_X[1] and Y_TIP > K.BASE_TOP + 20,
                      f"가로 {xs[0]:g} ~ {xs[1]:g} mm, 볼트 끝이 책상에서 {Y_TIP:g} mm(바닥판 윗면 {K.BASE_TOP:g}), 손잡이 꼬치 끝 {Y_HT - KNOB_DEPTH + KNOB_LEN:g} mm"))

    # 20 구멍
    rows.append(K.row("구멍 크기", K.FIT_D - K.SKEWER_D >= 0.05 and abs(R_SL - R_SK - 0.3) < 1e-9 and abs(THROAT - RN - 0.3) < 1e-9,
                      f"받침·손잡이·문 꼬치 구멍 지름 {K.FIT_D:g} mm(꼭 끼움, 꼬치 {K.SKEWER_D:g}), 지느러미 긴 구멍 폭 {2 * R_SL:g} mm(꼬치와 한쪽 0.3), "
                      f"선반 홈 폭 {2 * THROAT:g} mm(볼트 목 지름 {2 * RN:g} 과 한쪽 0.3)"))
    return rows


# ═════════════════ 그림 ═════════════════
TH_DRAW = 320.0                  # 그림의 볼트 각(손잡이가 오른쪽 앞, 너트가 아래쪽)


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
    mv = movers(TH_DRAW)
    ry = rise(TH_DRAW)
    mv["fin"] = to_asm(fin_local().translate((0, 0, ry)))                                                        # 그림 층 쌓기용: 지느러미만
    mv["hexnut"] = to_asm(K.prism(hex2d(), YN0 - NUT_H / 2, YN0 + NUT_H / 2).translate((0, 0, ry)))              # 육각 몸통만(겉모양)
    items = [(k, v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")]
    return {k: _front(v) for k, v in items}, {k: _side(v) for k, v in items}


SKC = ("#d9b47a", "#6b4f2a")


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 720)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품(볼트는 진한 빗금), 갈색 = 꼬치, 점선 = 볼트 뒤에 가려진 것. 왼쪽은 앞에서, 가운데는 왼쪽 옆에서, 오른쪽 위는 위에서 본 모습이에요.", "s", "start", px=True)
    sc = 2.75
    # ── 앞에서 ──
    f.at(200, 655, sc)
    f.text(f.xy(0, 0)[0], 76, "앞에서 본 모습", "t", px=True)
    f.board(cols=("G", "O"), rows=(2, 15))
    f.printed(fr["bracket"], 0.9)
    f.printed(fr["bolt"], 0.95, "hp2")
    f.printed(fr["hexnut"], 0.95)
    f.path(fr["fin"], "none", "#9a3412", 1.1, 1.0, "5 3")                 # 지느러미는 볼트 뒤에 숨어서 점선
    f.path(fr["skG"], "none", "#6b4f2a", 1.1, 1.0, "3 2")
    f.path(fr["pin"], *SKC, 0.9)
    f.path(fr["spin"], *SKC, 0.9)
    f.path(fr["knob"], *SKC, 0.9)
    lx = 50.0
    f.label(-12, Y_HT - 5, lx, 170, "볼트 머리(손잡이 귀)", "start", "s")
    f.label(KNOB_R - 4 + 4, Y_HT + 15, lx, 182, "손잡이 꼬치", "start", "s")
    f.label(SH_HW - 2, Y_ST - 4, lx, 143, f"받침 선반({HOLE_A}·{HOLE_B} 꼬치)", "start", "s")
    f.label(SH_HW - 3, Y_PIN, lx, 131, "문 꼬치(가로)", "start", "s")
    f.label(R_COL - 2, Y_CT + 2, lx, 119, "턱(받침에 걸림)", "start", "s")
    f.label(R_COL - 1, Y_SS + 1, lx, 108, "어깨(너트 위끝)", "start", "s")
    f.label(SPIN_L / 2 * math.cos(TH_DRAW * DEG) - 1, ZP, lx, 38, "멈춤 꼬치(너트 아래끝)", "start", "s")
    f.label(R_OUT - 1, 100, lx, 100, "나사(왼나사, 피치 10)", "start", "s")
    f.label(0, YG, lx, 86, f"{HOLE_G} 꼬치·지느러미(볼트 뒤)", "start", "s")
    yn = YN0 + rise(TH_DRAW)
    f.label(AF / 2 + 1, yn - 4, lx, yn - 12, "너트(위아래로)", "start", "s")
    f.line(AF / 2 + 5, yn - 6, AF / 2 + 5, yn + 14, "arr", False, True)
    # ── 왼쪽 옆 ──
    f.at(520, 655, sc)
    f.text(f.xy(28, 0)[0], 76, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 22, 0, 175), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["bracket"], 0.9)
    for k in ("skA", "skB", "skG"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["nut"], 0.9)
    f.printed(sd["bolt"], 0.8, "hp2")
    f.path(sd["pin"], *SKC, 0.9)
    f.path(sd["spin"], *SKC, 0.9)
    f.path(sd["knob"], *SKC, 0.9)
    f.line(ZC, Y_TIP - 6, ZC, Y_HT + 4, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.label(ZC + 1, Y_TIP - 3, 66, 30, "볼트 축", "start", "s")
    f.label(14, YG, 66, 74, "지느러미", "start", "s")
    f.label(3, YG, 66, 62, f"{HOLE_G} 꼬치", "start", "s")
    f.dimension(0, 16, ZC, 16, f"{ZC:g}", off=(0, -6))
    f.text(-3, 12, "뒤판", "s")
    # ── 위에서(돌리는 방향) ──
    tp = {k: _top(v) for k, v in (("bolt", bolt_asm(TH_DRAW)), ("bracket", statics()["bracket"]), ("knob", knob_asm(TH_DRAW)))}
    f.at(900, 110, 1.45)
    f.text(900, 76, "위에서 본 모습", "t", px=True)
    f.path(box(-42, 0, 42, 6), "#e8d3b0", "#9a7b4f", 1.0)
    f.printed(tp["bracket"], 0.6)
    f.printed(tp["bolt"], 0.95, "hp2")
    f.path(tp["knob"], *SKC, 0.9)
    f.arc_arrow(0, -ZC, 32, -70, 30)
    f.text(0, -ZC - 42, "시계 반대로 돌리면", "s")
    f.text(0, -ZC - 50, "너트가 올라가요", "s")
    f.text(0, -ZC - 58, "(거꾸로 돌리면 내려와요)", "s")
    f.text(0, 9, "뒤판", "s")
    lines = [f"꼬치: {SK_A} mm 2개는 {HOLE_A}·{HOLE_B}(받침 고정), {SK_G} mm 는 {HOLE_G}(너트 안내), {PIN_L} mm 는 문 꼬치(가로), {SPIN_L} mm 는 멈춤 꼬치(볼트 끝 가로), {KNOB_LEN} mm 는 손잡이. 멈춤 고리는 쓰지 않아요.",
             "손잡이를 위에서 보아 시계 반대로 한 바퀴 돌리면 너트가 10 mm 올라가요. 세 바퀴(30 mm) 끝에서 위는 볼트의 턱, 아래는 멈춤 꼬치에 닿아 멈춰요.",
             "너트 뒤의 지느러미가 안내 꼬치에 걸려 너트는 돌지 못하고 곧게만 움직여요. 턱과 문 꼬치가 볼트를 제자리에 잡아요."]
    for i, ln in enumerate(lines):
        f.text(20, 672 + 17 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # ── 볼트(앞에서) ──
    f.at(190, 520, 2.6)
    title(190, 66, "볼트 앞에서 (1개, 한 몸)")
    f.printed(_front(to_asm(bolt_local(), 0, 0, 0)), 0.95, "hp2")
    f.dimension(-R_OUT, Y_TIP - 8, R_OUT, Y_TIP - 8, f"바깥 지름 {2 * R_OUT:g}", off=(0, 14))
    f.dimension(R_OUT + 6, Y_TIP, R_OUT + 6, Y_SS, f"나사 {Y_SS - Y_TIP:.1f}", off=(26, 4))
    f.dimension(-AF / 2 - 12, Y_ST, -AF / 2 - 12, Y_HT, f"머리 {H_HEAD:g}", off=(-26, 4))
    f.label(-RN - 0.5, (Y_COL1 + Y_ST) / 2, -40, Y_CT - 6, f"목 지름 {2 * RN:g}", "end", "s")
    f.label(R_COL - 1, Y_CT + 1, 32, Y_CT - 4, "턱(50° 원뿔)", "start", "s")
    f.label(R_COL - 1, Y_SS + 0.5, 32, Y_SS + 2, f"어깨 윗면 {Y_SS:g}(너트가 닿음)", "start", "s")
    f.label(R_OUT, ZP, 32, ZP - 4, f"멈춤 꼬치 구멍(가로, 지름 {K.FIT_D:g})", "start", "s")
    f.label(KNOB_R, Y_HT, 30, Y_HT + 10, f"손잡이 구멍 지름 {K.FIT_D:g}, 깊이 {KNOB_DEPTH:g}", "start", "s")
    f.text(0, Y_TIP - 22, f"왼나사, 피치 {P:g}, 옆면 50°", "s")
    # ── 나사산 확대(축을 지나는 면) ──
    title(540, 66, "나사산 확대(축을 지나게 자른 모습)")
    zs = 9.0
    f.at(430, 300 + zs * YN0, zs)
    sb = axial_slice(bolt_piece(0.0, YN0)).intersection(box(7, YN0 - 11, 16, YN0 + 11))
    sn = axial_slice(nut_at(0.0)).intersection(box(7, YN0 - 10.5, 16, YN0 + 10.5))
    f.printed(sb, 0.95, "hp2")
    f.printed(sn, 0.95)
    f.text(9.5, YN0 + 12.3, "볼트", "s")
    f.text(15.0, YN0 + 12.3, "너트", "s")
    f.dimension(R_ROOT, YN0 - 12, R_OUT, YN0 - 12, f"깊이 {R_OUT - R_ROOT:g}", off=(0, 13))
    f.text(11.5, YN0 - 16.0, f"틈 한쪽: 옆면 {C_N:g}, 이끝 {C_R:g}", "s")
    f.text(11.5, YN0 - 17.8, "옆면은 수평에서 50°(서포트 없이 뽑혀요)", "s")
    # ── 너트(위에서) ──
    f.at(820, 78, 2.5)
    title(820, 66, "너트 위에서 (1개)")
    f.printed(_top(nut_asm(0.0)), 0.95)
    f.dimension(-AF / 2, -ZC - AF / 2 - 4, AF / 2, -ZC - AF / 2 - 4, f"맞변 {AF:g}", off=(0, 14))
    f.label(FIN_HW, -FIN_Z0 - 4, FIN_HW + 12, -FIN_Z0 - 2, "지느러미(뒤판 쪽)", "start", "s")
    # ── 너트(뒤에서: 지느러미 긴 구멍) ──
    f.at(820, 590, 2.5)
    title(820, 380, "너트 뒤에서 (지느러미 긴 구멍)")
    back = K.D.man_project(tf(nut_local(), [[-1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]]))
    f.printed(affinity.translate(back, 0, -YN0), 0.95)
    f.path(affinity.translate(slot2d(R_REL, REL_IN), 0, -YN0), "none", "#9a3412", 1.0, 1.0, "4 3")
    f.path(affinity.translate(slot2d(), 0, -YN0), "#ffffff", "#9a3412", 1.0)
    f.dimension(AF / 2 + 5, -NUT_H / 2, AF / 2 + 5, NUT_H / 2, f"높이 {NUT_H:g}", off=(26, 4))
    f.dimension(-AF / 2 - 6, S_BOT - R_SL, -AF / 2 - 6, S_TOP + R_SL * SQ2, f"긴 구멍 {S_TOP + R_SL * SQ2 - S_BOT + R_SL:.1f}", off=(-40, 4))
    f.text(0, -NUT_H / 2 - 7, f"긴 구멍 폭 {2 * R_SL:g} (점선 = 앞쪽 넓은 구멍 {2 * R_REL:g})", "s")
    # ── 받침(위에서·왼쪽 옆) ──
    title(250, 600, "받침 위에서 · 왼쪽 옆 (1개)")
    f.at(140, 630, 2.4)
    tb = K.D.man_plan(tf(bracket_asm(), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]))
    f.printed(tb)
    f.dimension(-SH_HW, -Z_SH1 - 5, SH_HW, -Z_SH1 - 5, f"폭 {2 * SH_HW:g}", off=(0, 14))
    f.label(0, -ZC - 9, 26, -ZC - 26, f"앞이 열린 홈(폭 {2 * THROAT:g})", "start", "s")
    f.at(320, 800, 2.4)
    f.printed(affinity.translate(_side(bracket_asm()), 0, -Y_SB))
    f.dimension(0, Y_BP1 - Y_SB + 4, Z_SH1, Y_BP1 - Y_SB + 4, f"{Z_SH1:g}", off=(0, -6))
    f.label(Z_PIN, Y_PIN - Y_SB, Z_SH1 + 6, -6, "문 꼬치 구멍(가로)", "start", "s")
    f.dimension(Z_SH1 + 4, 0, Z_SH1 + 4, SH_T, f"{SH_T:g}", off=(16, 4))
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_A} mm 2개({HOLE_A}·{HOLE_B}), {SK_G} mm 1개({HOLE_G}), {PIN_L} mm 1개(문 꼬치), {SPIN_L} mm 1개(멈춤 꼬치), {KNOB_LEN} mm 1개(손잡이)",
             "멈춤 고리: 쓰지 않아요. 더 살 것: 없음.",
             "뽑을 부품: 볼트·너트·받침 각 1개. 모두 서포트 없이 뽑아요(볼트는 머리를 바닥에 놓고 세워서)."]
    for i, ln in enumerate(rows_):
        f.text(30, 846 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-38, 5.5, 38, K.BASE_TOP)
    br, nut, bolt, pin, kn, sp = fr["bracket"], fr["nut"], fr["bolt"], fr["pin"], fr["knob"], fr["spin"]
    T = STEP_TEXT
    steps = [
        dict(cap=T[1], new=[br], old=[base], sk=[HOLE_A, HOLE_B],
             stack=[("뒤판", K.BOARD_T, "board"), (f"받침(꼬치는 속 {SK_A - K.BOARD_T:g} mm 까지)", Z_BP1, "new")], stack_title=f"{HOLE_B} 꼬치 옆모습({SK_A} mm)"),
        dict(cap=T[2], new=[], old=[base, br], sk=[HOLE_G], sk_old=[HOLE_A, HOLE_B],
             stack=[("뒤판", K.BOARD_T, "board"), ("", FIN_Z0, "gap"), ("지느러미 속", SK_G - K.BOARD_T - FIN_Z0, "old")], stack_title=f"{HOLE_G} 꼬치 옆모습({SK_G} mm)"),
        dict(cap=T[3], new=[nut], old=[bolt], sk_old=[]),
        dict(cap=T[4], new=[bolt, nut], old=[base, br], sk_old=[HOLE_A, HOLE_B]),
        dict(cap=T[5], new=[pin], old=[base, br, bolt, nut], sk_old=[HOLE_B]),
        dict(cap=T[6], new=[sp], old=[base, br, bolt, nut, pin], sk_old=[HOLE_B]),
        dict(cap=T[7], new=[kn], old=[base, br, bolt, nut, pin, sp], sk_old=[HOLE_B]),
        dict(cap=T[8], old=[base, br, bolt, nut, pin, sp, kn], sk_old=[HOLE_B],
             arrows=[(AF / 2 + 5, YN0 + rise(TH_DRAW) - 6, AF / 2 + 5, YN0 + rise(TH_DRAW) + 14)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("G", "O"), rows=(2, 15), turn=0, per_row=4, pw=240,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0).
    그림용으로 나사산을 성기게(VIEW) 만든다: 촘촘한 나선은 그림 도구가 모서리 선을 면마다 그어 거의 까맣게 보였다.
    steps3d.py 는 이 함수를 부른 뒤 같은 프로세스에서 부품 그림(PARTS 의 make)도 만들어서 그 그림도 성긴 입체가 된다(build 는 다른 프로세스라 영향 없음)."""
    VIEW[0] = True
    bolt_local.cache_clear()
    nut_local.cache_clear()
    th = TH_DRAW
    S = statics()
    return dict(
        turn=0,
        view=dict(az=-38, el=20, zoom=1.5),
        steps=[
            dict(text=STEP_TEXT[0], add=[]),
            dict(text=STEP_TEXT[1], add=[dict(kind="print", file="102-bracket.stl", solid=S["bracket"]),
                                         dict(kind="skewer", len=SK_A, at=HOLE_A, solid=S["skA"]),
                                         dict(kind="skewer", len=SK_A, at=HOLE_B, solid=S["skB"])]),
            dict(text=STEP_TEXT[2], add=[dict(kind="skewer", len=SK_G, at=HOLE_G, solid=S["skG"])]),
            dict(text=STEP_TEXT[3], add=[dict(kind="print", file="102-nut.stl", solid=nut_asm(th))]),
            dict(text=STEP_TEXT[4], add=[dict(kind="print", file="102-bolt.stl", solid=bolt_asm(th))]),
            dict(text=STEP_TEXT[5], add=[dict(kind="skewer", len=PIN_L, solid=S["pin"])]),
            dict(text=STEP_TEXT[6], add=[dict(kind="skewer", len=SPIN_L, solid=spin_asm(th))]),
            dict(text=STEP_TEXT[7], add=[dict(kind="skewer", len=KNOB_LEN, solid=knob_asm(th))]),
            dict(text=STEP_TEXT[8], add=[]),
        ])
