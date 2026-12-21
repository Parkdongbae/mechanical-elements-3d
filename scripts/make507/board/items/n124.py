# 124 활비비(피들 드릴) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m124.ts(키트 src/mm507/kit/k122.ts 의 K124·fiddle124), 설계표 docs/mm507-sheets/124.md 를 따라 만듦.
# 판화처럼 드릴 축을 끝에서 본다: 드릴 굴대(실패·척·날이 한 몸)는 뒤판에 꽂은 꼬치 둘레를 돌고, 축은 뒤판에 수직(앞뒤)이다.
# 활(휘는 출력 막대)의 시위(끈)를 실패에 시계 방향으로 한 바퀴 감고 활을 시위 방향(48.9°)으로 밀고 당기면, 감긴 끈의 마찰로 굴대가 번갈아 돈다.
#   드릴 굴대 — 뒤부터 통(뒤판에 닿는 받침) · 45° 비탈 · 뒤 턱 · 실패 홈 · 앞 턱(안쪽 45° 비탈) · 척 · 뭉툭한 납작 날. 속으로 꼬치가 지나고 앞 끝은 2 mm 멈춤 고리.
#   활 — 바닥에 눕혀 뽑는 휘는 막대. 두 끝의 끈 걸이(위가 열린 홈 + 매듭이 들어앉는 우묵한 자리)에 끈 끝 매듭을 걸고, 아래 끝은 손잡이, 가운데에는 끈의 당김을 재는 혀.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 「활 좌표」: 아래 걸이 자리 = 원점, 위 걸이 자리 쪽 = +x(시위 방향), 활이 휜 쪽 = +y. 조립에서는 +x = 시위 방향 U, +y = 그 왼쪽 위 NV.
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

NO = 124
NAME = "활비비(피들 드릴)"
MODEL = "m124"

DEG = math.pi / 180

# ═════════════════ 3D 모델 치수(× 50 mm) ═════════════════
M_DIR = 48.9                         # 시위 방향(수평에서)
M_CHORD = 2.3003 * K.UNIT            # 시위 길이(두 매듭 사이) 115
M_LOW = 1.29 * K.UNIT                # 아래 매듭 ~ 실패에 닿는 곳 64.5
M_AMP = 0.6 * K.UNIT                 # 활이 오가는 진폭 30(한 번 훑기 60)
M_R = 0.20 * K.UNIT                  # 실패 몸통 반지름 10
M_FL_R = 0.25 * K.UNIT               # 턱 반지름 12.5
M_W = 0.12 * K.UNIT                  # 실패 몸통 폭 6
M_RHO = 0.012 * K.UNIT               # 시위 반지름 0.6
M_SAG = 0.40 * K.UNIT                # 활이 휜 깊이 20
M_ZS = (0.36 + 0.30) * K.UNIT        # 실패 가운데가 뒤판 앞면에서 33
M_C = (0.2098 * K.UNIT, 1.6606 * K.UNIT)   # 실패 축 자리(10.5, 83.0)
M_PHI = math.degrees(M_AMP / (M_R + M_RHO))  # 모델의 드릴 회전 진폭 162.2°

# ═════════════════ 자리 ═════════════════
HOLE_AX = "M11"                      # 드릴 굴대 꼬치(모델 축 자리에서 위로 옮김: 손잡이를 쥔 손이 바닥판에서 12 mm 넘게)
CX, CY = K.hole(HOLE_AX)
U = (math.cos(M_DIR * DEG), math.sin(M_DIR * DEG))
NV = (-U[1], U[0])                   # 시위의 왼쪽 위(활이 휜 쪽)

# ═════════════════ 끈·실패 ═════════════════
ROPE_D = 1.5                         # 끈 지름(면실)
ROPE_R = ROPE_D / 2
R_BODY = M_R                         # 실패 몸통 반지름 10(모델과 같음)
R_EFF = R_BODY + ROPE_R              # 감긴 끈 가운데 반지름 10.75
R_FL = 13.5                          # 턱 반지름(모델 12.5): 1.5 mm 끈 위로 2 mm 더 높게
TPX, TPY = CX + R_EFF * NV[0], CY + R_EFF * NV[1]    # 끈이 실패에 닿는 곳(실패의 왼쪽 위, 중심에서 138.9° 방향)
L_A = M_LOW                          # 아래 매듭 ~ 닿는 곳(활이 가운데일 때)
AMP = M_AMP
STROKE = 2 * AMP                     # 한 번 훑기 60
PW = ROPE_D + 0.5                    # 감긴 한 바퀴의 들어오는 가닥과 나가는 가닥 사이(축 방향)

# ═════════════════ 드릴 굴대(앞뒤 z, 뒤판 앞면 0) ═════════════════
ZS = M_ZS                            # 실패 홈 가운데 33(모델과 같음). 더 뒤로 오면 활 손잡이를 쥔 손이 뒤판에 가깝고, 더 앞으로 가면 꼬치 굽힘이 커져요
GW = M_W                             # 홈 바닥 폭 6
ZG0, ZG1 = ZS - GW / 2, ZS + GW / 2  # 30, 36
FL_T = 2.0                           # 턱 바깥 테 두께
Z_BF0 = ZG0 - FL_T                   # 뒤 턱 뒷면(바깥 테) 28
R_HUB = 5.0                          # 뒤 통 반지름(뒤판에 닿는 받침)
Z_CONE0 = Z_BF0 - (R_FL - R_HUB)     # 통에서 뒤 턱으로 45° 비탈이 시작하는 곳 19.5
Z_FF1 = ZG1 + (R_FL - R_BODY)        # 앞 턱 안쪽 45° 비탈 끝 39.5
Z_FF2 = Z_FF1 + FL_T                 # 앞 턱 앞면 41.5
R_CHUCK = 6.5                        # 척 반지름(모델 3.4 — 속에 꼬치 구멍이 있어 살 2 mm 넘게)
Z_CH1 = Z_FF2 + 2.0                  # 척 끝 43.5
BIT_T = 10.0                         # 납작 날 두께(넓이는 척 지름 13)
Z_TIP = Z_CH1 + 6.0                  # 날 끝 49.5
BIT_CH = 1.5                         # 날 끝 모따기(뭉툭)
PLAY = 0.5                           # 굴대가 앞뒤로 노는 틈(날 끝 ~ 멈춤 고리)
Z_RING0 = Z_TIP + PLAY               # 멈춤 고리 뒷면 50
RING_T = 2.0
SK_LEN = 65
Z_SK1 = Z_RING0 + RING_T + 5.0       # 꼬치 앞 끝 57(고리 앞으로 5)
Z_SK0 = Z_SK1 - SK_LEN               # 꼬치 뒤 끝 −8(뒤판 뒤로 2)
R_BORE = K.TURN_D / 2                # 굴대 속 꼬치 구멍(도는 구멍)
R_SK = K.SKEWER_D / 2

# ═════════════════ 활 ═════════════════
E_PLA = 3500.0                       # PLA 탄성 계수(뉴턴/제곱밀리미터)
T_LIMB = 2.0                         # 활대 두께(휘는 쪽, 눕혀 뽑으면 바닥에 나란)
B_END, B_MID = 5.0, 20.0             # 활대 높이(앞뒤): 두 끝을 잇는 선에서 먼 만큼 높게(가운데 20, 끝 쪽 5) — 굽힘이 활대 전체에 고르게 퍼져 같은 휨에 응력이 낮아요
T_D = 3.2                            # 모델 모양(시위 115, 휜 깊이 20)이 되는 끈 당김(뉴턴)
TOOTH_I = 64                         # 재는 혀 자리: 활대를 아래 끝에서 400 조각 중 64번째(아래 걸이에서 약 20 mm — 활이 끝까지 가도 실패 턱에서 멀어요)
GAUGE = 1.0                          # 눈으로 「끈이 혀 끝에 딱 닿음」을 맞추는 어림 오차(틈이 1 mm 보이거나 끈이 1 mm 밀려 굽으면 알아봄)
W_T, B_T = 3.0, 5.0                  # 혀 너비·높이
R_BLK = 4.5                          # 끈 걸이 덩이 반지름
R_PK = 2.5                           # 매듭이 들어앉는 우묵한 자리 반지름(위가 열림)
PK_FL = 2.0                          # 우묵한 자리 바닥 두께
SLOT_W = 2.0                         # 끈이 지나는 홈 너비(끈 1.5, 매듭은 못 지나감)
BLK_IN = 1.5                         # 덩이 둥근 끝을 걸이 점에서 바깥쪽으로 물린 거리(활이 맨 아래일 때 위 걸이가 실패 턱에서 2 mm 넘게)
PK_OFF = 3.0                         # 매듭 자리를 끈 걸이 점에서 바깥쪽(실패 반대쪽)으로 옮긴 거리(실패 쪽으로 덩이가 커지지 않게)
B_KN = 8.0                           # 두 끝 끈 걸이 덩이 높이
H_LEN, W_H, B_H = 26.0, 10.0, 8.0    # 손잡이 길이·너비·높이
GRIP0 = 9.0                          # 손잡이에서 손이 쥐는 곳(아래 걸이 점에서 9 ~ 26)
Z_BOW0 = 29.25                       # 활 밑면(앞뒤). 끈 높이는 두 끝 홈 바닥이 정해요(아래 가닥 32, 위 가닥 34). 홈 밑 살 2 mm, 손을 쥔 손가락이 뒤판에서 13.25 mm
N_SEG = 400                          # 활대 계산 점 수
N_PRINT = 48                         # 활대 입체 조각 수

FINGER_T = 16.0                      # 손가락 두께
FINGER_GAP = 12.0
PLA = 1.24e-3                        # g/mm³
PUSH_N = 10.0
SIGMA_MAX = 10.0                     # 층 사이
INLAYER_MAX = 15.0                   # 층을 따라(휘는 활대 포함)
SIG_SK = 35.0                        # 대나무 꼬치 굽힘 한도(081·086 과 같음)
MU_LO, MU_HI = 0.3, 0.5
SIDE_DEG = 30.0                      # 손이 시위에서 비껴 미는 각(크게 잡음)
F_HZ = 2.0                           # 아주 빨리 켤 때 1초에 2번 오감
CUT_CM = 30                          # 끈 자르는 길이
GRIP_N, MU_FINGER = 0.5, 0.5         # 날을 손가락으로 살짝 잡을 때: 한 손가락 미는 힘(뉴턴), 손가락과 PLA 마찰


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl(x, y, z0, z1, r, seg=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def rev(pts, seg=128):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(map(float, p)) for p in pts]]), seg)


def bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - pad <= q[i + 3] and q[i] - pad <= p[i + 3] for i in range(3))


def ovl(a, b):
    return vol(a ^ b) if bb_hit(a, b) else 0.0


def gap(a, b, lim=40.0):
    return float(a.min_gap(b, lim))


def ring_solid(z0=Z_RING0):
    return (cyl(CX, CY, z0, z0 + RING_T, K.RING_OD / 2, 64) - cyl(CX, CY, z0 - 1, z0 + RING_T + 1, K.RING_D / 2, 48))


# ═════════════════ 드릴 굴대 ═════════════════
def spindle_profile():
    """굴대 바깥 윤곽(반지름, 앞뒤) — 날은 따로"""
    return [(0.0, 0.0), (R_HUB, 0.0), (R_HUB, Z_CONE0), (R_FL, Z_BF0), (R_FL, ZG0), (R_BODY, ZG0), (R_BODY, ZG1),
            (R_FL, Z_FF1), (R_FL, Z_FF2), (R_CHUCK, Z_FF2), (R_CHUCK, Z_CH1), (0.0, Z_CH1)]


def bit_local():
    """뭉툭한 납작 날: 척 지름의 원기둥을 두께 BIT_T 로 납작하게 + 끝 모따기"""
    c = cyl(0, 0, Z_CH1 - 0.01, Z_TIP, R_CHUCK, 96)
    slab = bx(-R_CHUCK - 1, R_CHUCK + 1, -BIT_T / 2, BIT_T / 2, Z_CH1 - 1, Z_TIP + 1)
    tip = rev([(0.0, Z_CH1 - 1), (R_CHUCK, Z_CH1 - 1), (R_CHUCK, Z_TIP - BIT_CH), (R_CHUCK - BIT_CH, Z_TIP), (0.0, Z_TIP)], 96)
    return c ^ slab ^ tip


@lru_cache(None)
def spindle_local():
    """굴대(축 = z, 가운데 0, 뒤판에 닿는 자리), 날 납작한 면이 y 에 수직"""
    m = rev(spindle_profile(), 160) + bit_local()
    return m - cyl(0, 0, -1, Z_TIP + 1, R_BORE, 64)


def spindle_asm(phi=0.0, dz=0.0, tilt=0.0):
    """phi: 앞에서 보아 시계 방향 +(도). dz: 앞으로 밀림. tilt: 꼬치 틈만큼 기울임(도, 가로축 둘레, 뒤 끝 가운데 기준)"""
    m = spindle_local().rotate((0, 0, -phi))
    if tilt:
        m = m.translate((0, 0, -Z_TIP / 2)).rotate((tilt, 0, 0)).translate((0, 0, Z_TIP / 2))
    return m.translate((CX, CY, dz))


def spindle_print():
    """뽑는 자세: 뒤 통 끝(뒤판에 닿는 면)이 바닥, 날이 위"""
    return spindle_local()


# ═════════════════ 활(휘는 막대) ═════════════════
@lru_cache(None)
def _arc():
    """모델 활(시위 115, 휜 깊이 20)의 원호: 반지름, 반각, 길이"""
    c, h = M_CHORD, M_SAG
    R = (c * c / 4 + h * h) / (2 * h)
    th = math.asin(c / 2 / R)
    return R, th, 2 * R * th


def _integrate(kap, ds):
    psi = np.concatenate([[0.0], np.cumsum((kap[1:] + kap[:-1]) / 2 * ds)])
    x = np.concatenate([[0.0], np.cumsum((np.cos(psi[1:]) + np.cos(psi[:-1])) / 2 * ds)])
    y = np.concatenate([[0.0], np.cumsum((np.sin(psi[1:]) + np.sin(psi[:-1])) / 2 * ds)])
    a = math.atan2(y[-1], x[-1])
    X = x * math.cos(a) + y * math.sin(a)
    Y = -x * math.sin(a) + y * math.cos(a)
    return X, -Y, -(psi - a), math.hypot(x[-1], y[-1])      # 활 좌표: 두 끝을 잇는 선이 x 축, 휜 쪽 +y


@lru_cache(None)
def _bow_base():
    """설계: 끈 당김 T_D 에서 모델 원호가 되도록 거꾸로 구한 「뽑는(힘 없는) 모양」의 곡률 κ0(s)와 높이 b(s)"""
    R, th, L = _arc()
    ds = L / N_SEG
    X, Y, _, _ = _integrate(np.full(N_SEG + 1, 1.0 / R), ds)
    b = np.maximum(B_END, B_MID * Y / Y.max())
    I = b * T_LIMB ** 3 / 12.0
    k0 = 1.0 / R - T_D * Y / (E_PLA * I)       # 끈이 당기면 굽힘 = 당김 · (두 끝을 잇는 선까지 거리)
    return dict(ds=ds, b=b, I=I, k0=k0, L=L)


@lru_cache(None)
def bow_shape(T):
    """끈 당김 T(뉴턴)일 때 활대 모양(두 끝 = 두 걸이 자리를 잇는 선이 x 축). 곡률 = κ0 + T·거리 ÷ EI 를 되풀이해 풀어요(큰 휨도 그대로)"""
    B = _bow_base()
    ds, I, k0 = B["ds"], B["I"], B["k0"]
    k = k0.copy()
    for _ in range(600):
        X, Y, p, c = _integrate(k, ds)
        kn = k0 + T * Y / (E_PLA * I)
        if np.max(np.abs(kn - k)) < 1e-12:
            break
        k = 0.5 * k + 0.5 * kn
    X, Y, p, c = _integrate(k, ds)
    M = T * Y
    sig = M * (T_LIMB / 2) / I
    return dict(X=X, Y=Y, psi=p, c=c, sag=float(Y.max()), sigma=float(sig.max()), M=float(M.max()), strain=float(sig.max() / E_PLA))


def _handle_dir(T):
    """손잡이 방향(활 좌표 각): 아래 끝에 단단히 붙어 함께 돌아요. T_D 에서 시위 반대 방향(−x)"""
    return bow_shape(T)["psi"][0] + (math.pi - bow_shape(T_D)["psi"][0])


def _tooth_frame(T):
    sh = bow_shape(T)
    m = TOOTH_I
    a = sh["psi"][m]
    p = np.array([sh["X"][m], sh["Y"][m]])
    d = np.array([math.sin(a), -math.cos(a)])          # 혀 방향(끈 쪽)
    return p, d


def tooth_poly(T):
    p, d = _tooth_frame(T)
    q = np.array([-d[1], d[0]])
    p0, p1 = p - d * 0.5, p + d * tooth_len()
    return Polygon([tuple(p0 + q * W_T / 2), tuple(p1 + q * W_T / 2), tuple(p1 - q * W_T / 2), tuple(p0 - q * W_T / 2)])


@lru_cache(None)
def tooth_len():
    """혀 길이(활대 가운데 선에서): 끈 당김 T_D 에서 혀 끝이 끈 겉면에 딱 닿게(이분법)"""
    global L_T
    lo, hi = 0.0, 30.0
    for _ in range(40):
        L_T = (lo + hi) / 2
        if _gap_with(T_D, L_T) > 0:
            lo = L_T
        else:
            hi = L_T
    L_T = (lo + hi) / 2
    return L_T


def _gap_with(T, L):
    p, d = _tooth_frame(T)
    q = np.array([-d[1], d[0]])
    p0, p1 = p - d * 0.5, p + d * L
    poly = Polygon([tuple(p0 + q * W_T / 2), tuple(p1 + q * W_T / 2), tuple(p1 - q * W_T / 2), tuple(p0 - q * W_T / 2)])
    return _signed_gap(poly)


def _signed_gap(poly):
    """혀 입체 모양과 두 걸이를 잇는 선(끈 가운데) 사이 − 끈 반지름. 혀가 선을 넘으면 넘은 만큼 빼요"""
    line = LineString([(-50, 0), (200, 0)])
    if poly.intersects(line):
        return -max(0.0, -float(poly.bounds[1])) - ROPE_R
    return float(poly.exterior.distance(line)) - ROPE_R


def handle_poly(T):
    a = _handle_dir(T)
    e = (math.cos(a), math.sin(a))
    return LineString([(e[0] * W_H / 2, e[1] * W_H / 2), (e[0] * (H_LEN - W_H / 2), e[1] * (H_LEN - W_H / 2))]).buffer(W_H / 2, 32)


def tooth_gap(T):
    """혀 끝과 끈(겉면) 사이: 혀 입체 모양에서 두 걸이 자리를 잇는 선까지 가장 가까운 거리 − 끈 반지름(혀가 끈을 미는 쪽은 음수)"""
    return _signed_gap(tooth_poly(T))


@lru_cache(None)
def bow_local(T, with_tooth=True):
    """활 입체(활 좌표, 밑면 z = 0). T 는 끈 당김(0 = 뽑는 모양)"""
    sh = bow_shape(T)
    X, Y, psi = sh["X"], sh["Y"], sh["psi"]
    b = _bow_base()["b"]
    idx = np.linspace(0, N_SEG, N_PRINT + 1).round().astype(int)
    pieces = []
    for i0, i1 in zip(idx[:-1], idx[1:]):
        pts = []
        for i in (i0, i1):
            n = np.array([-math.sin(psi[i]), math.cos(psi[i])])
            c = np.array([X[i], Y[i]])
            t = np.array([math.cos(psi[i]), math.sin(psi[i])]) * (0.06 if i == i1 else -0.06)
            pts.append((c + t + n * T_LIMB / 2, c + t - n * T_LIMB / 2))
        quad = Polygon([tuple(pts[0][0]), tuple(pts[1][0]), tuple(pts[1][1]), tuple(pts[0][1])])
        h = float(b[(i0 + i1) // 2])
        pieces.append(K.prism(quad, 0.0, h))
    limb = mf.Manifold.batch_boolean(pieces, mf.OpType.Add)
    E = (float(X[-1]), float(Y[-1]))
    blkA = K.prism(knot_block((0.0, 0.0), +1), 0.0, B_KN)
    blkB = K.prism(knot_block(E, -1), 0.0, B_KN)
    hand = K.prism(handle_poly(T), 0.0, B_H)
    tooth = K.prism(tooth_poly(T), 0.0, B_T)
    m = limb + blkA + blkB + hand + (tooth if with_tooth else limb)
    za, zb = ZS - PW / 2 - Z_BOW0, ZS + PW / 2 - Z_BOW0          # 아래·위 가닥 가운데 높이(활 밑면에서)
    for c, d, zs in (((0.0, 0.0), +1, za), (E, -1, zb)):
        m = m - knot_cut(c, d, zs)
    return m


def knot_block(c, d):
    """끈 걸이 덩이(활 좌표 2D): 걸이 점 c 둘레 원과 바깥쪽(실패 반대, d = +1 이면 실패가 +x 쪽) 매듭 자리 둘레 원을 이은 것"""
    p = (c[0] - d * PK_OFF, c[1])
    q = (c[0] - d * BLK_IN, c[1])
    return LineString([q, p]).buffer(R_BLK, 48)


def knot_cut(c, d, zs):
    """끈 걸이를 파낸 입체(활 좌표, 밑면 0): 매듭이 들어앉는 우묵한 자리 + 실패 쪽으로 나가는 홈(위가 열림)"""
    p = (c[0] - d * PK_OFF, c[1])
    x0, x1 = sorted((p[0], c[0] + d * (R_BLK + 1.0)))
    return K.prism(Point(*p).buffer(R_PK, 48), PK_FL, B_KN + 1.0) + bx(x0, x1, c[1] - SLOT_W / 2, c[1] + SLOT_W / 2, zs - ROPE_R, B_KN + 1.0)


def knot_cut2d(c, d):
    p = (c[0] - d * PK_OFF, c[1])
    x0, x1 = sorted((p[0], c[0] + d * (R_BLK + 1.0)))
    return Point(*p).buffer(R_PK, 24).union(box(x0, c[1] - SLOT_W / 2, x1, c[1] + SLOT_W / 2))


def bow_place(s=0.0):
    """활 좌표 → 조립 좌표 변환 행렬(활이 s 만큼 시위 방향으로 움직인 자리)"""
    ax = TPX + U[0] * (s - L_A)
    ay = TPY + U[1] * (s - L_A)
    return [[U[0], NV[0], 0, ax], [U[1], NV[1], 0, ay], [0, 0, 1, Z_BOW0]]


def bow_asm(T, s=0.0):
    return tf(bow_local(T), bow_place(s))


def bow_print():
    return bow_local(0.0)


def knot_pts(T, s=0.0):
    """두 끈 걸이 자리 가운데(조립 x, y)"""
    rows = bow_place(s)
    c = bow_shape(T)["c"]
    a = (rows[0][3], rows[1][3])
    return a, (a[0] + U[0] * c, a[1] + U[1] * c)


def hand_box(T, s=0.0):
    """손잡이를 쥔 손: 손잡이의 쥐는 곳(아래 매듭에서 GRIP0 ~ H_LEN)을 손가락 두께로 둘러싼 상자"""
    a = _handle_dir(T)
    hb = bx(GRIP0, H_LEN, -(W_H / 2 + FINGER_T), W_H / 2 + FINGER_T, -FINGER_T, B_H + FINGER_T).rotate((0, 0, math.degrees(a)))
    return tf(hb, bow_place(s))


# ═════════════════ 끈(시위) ═════════════════
def tube(pts, r):
    out = None
    for a, b in zip(pts, pts[1:]):
        h = mf.Manifold.batch_hull([mf.Manifold.sphere(r, 16).translate(tuple(a)), mf.Manifold.sphere(r, 16).translate(tuple(b))])
        out = h if out is None else out + h
    return out


def string_paths(T, s=0.0, cut=R_PK - PK_OFF + 0.2):
    """끈 가운데 선(조립 좌표): 아래 가닥(매듭 덩이 밖 ~ 닿는 곳), 감긴 한 바퀴(시계 방향, 나선), 위 가닥"""
    A, B = knot_pts(T, s)
    za, zb = ZS - PW / 2, ZS + PW / 2
    low = [(A[0] + U[0] * cut, A[1] + U[1] * cut, za), (TPX, TPY, za)]
    a0 = math.atan2(NV[1], NV[0])
    n = 48
    wrap = [(CX + R_EFF * math.cos(a0 - 2 * math.pi * k / n), CY + R_EFF * math.sin(a0 - 2 * math.pi * k / n), za + (zb - za) * k / n) for k in range(n + 1)]
    up = [(TPX, TPY, zb), (B[0] - U[0] * cut, B[1] - U[1] * cut, zb)]
    return low, wrap, up


def string_solid(T, s=0.0, r=ROPE_R):
    low, wrap, up = string_paths(T, s)
    return tube(low, r) + tube(wrap, r) + tube(up, r)


# ═════════════════ 무대 ═════════════════
@lru_cache(None)
def statics():
    board = bx(-115, 115, K.BASE_TOP, K.BOARD_Y[1], -K.BOARD_T, 0) - cyl(CX, CY, -7, 1, K.FIT_D / 2, 48)
    base = bx(-120, 120, 0, K.BASE_TOP, -33, 63)
    sk = cyl(CX, CY, Z_SK0, Z_SK1, R_SK, 48)
    return dict(board=board, base=base, skewer=sk, ring=ring_solid())


KO = dict(spindle="드릴 굴대", bow="활", board="뒤판", base="바닥판", skewer="꼬치", ring="멈춤 고리", string="끈", hand="손잡이를 쥔 손")


# ═════════════════ 끈 당김 범위(혀로 재요) ═════════════════
def T_of_gap(g):
    """혀 끝과 끈 사이가 g 가 되는 끈 당김(이분법)"""
    lo, hi = 0.0, 30.0
    if tooth_gap(lo) >= g:
        return 0.0
    for _ in range(36):
        mid = (lo + hi) / 2
        if tooth_gap(mid) < g:
            lo = mid
        else:
            hi = mid
    return round((lo + hi) / 2, 4)


@lru_cache(None)
def t_range():
    """학생이 맞추는 범위: 끈이 혀 끝에 딱 닿게 — 눈어림 오차로 끈이 GAUGE 만큼 밀려 굽은 때부터 GAUGE 만큼 틈이 뜬 때까지(꼬치 굵기와 상관없음)"""
    return T_of_gap(-GAUGE), T_of_gap(GAUGE)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="124-spindle.stl", label="드릴 굴대(통·턱 두 개 사이 실패·척·뭉툭한 납작 날, 한 몸, 속에 꼬치 구멍)", count=1, make=spindle_print,
         pose="뒤 통 끝(가장 가는 둥근 면)을 바닥에 놓고 세워 뽑아요. 턱 밑이 45도 비탈(기울어진 면)이라 받침(서포트, 허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 바깥 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요."),
    dict(file="124-bow.stl", label="활(휘는 막대, 두 끝 끈 걸이, 아래 끝 손잡이, 가운데 재는 혀(끈이 알맞게 당겨졌는지 보는 작은 돌기))", count=1, make=bow_print,
         pose="평평한 밑면을 바닥에 눕혀 뽑아요(활대(활의 휘는 막대 부분)가 벽처럼 서서 층(한 겹)이 활대를 따라 쌓이고, 활대는 층 면 안에서 휘어 잘 안 부러져요). 끈 걸이 홈은 위가 열려 받침이 필요 없어요. 채움(속을 채우는 비율) 100퍼센트, 바깥 벽 3겹으로 해요."),
]
SKEWERS = [dict(len=SK_LEN, count=1, use=f"드릴 굴대 축({HOLE_AX}, 뒤판 앞으로 {Z_SK1:g} mm)", at=[HOLE_AX])]
RINGS = {2: 1, 4: 0}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", f"{CUT_CM} cm 1줄")]


def _rot_turns():
    return STROKE / (2 * math.pi * R_EFF)


STEP_TEXT = [
    f"무대를 세워 둬요. 꼬치를 {SK_LEN} mm 1개 잘라 끝을 사포로 다듬고, 끈 {CUT_CM} cm 1줄을 준비해요.",
    f"{SK_LEN} mm 꼬치를 앞에서 {HOLE_AX} 구멍에 꽂아 뒤판 뒤로 2 mm 나올 때까지 밀어요. 꼬치가 뒤판 앞으로 {Z_SK1:g} mm 나와요.",
    "드릴 굴대를 날이 앞으로 오게 들고 꼬치에 끼워, 뒤 통 끝이 뒤판에 닿을 때까지 밀어요. 손으로 돌려 보면 스르르 돌아요.",
    f"2 mm 멈춤 고리를 꼬치 앞 끝에서 밀어 넣어요. 날 끝과 고리 사이는 종이 다섯 장 두께({PLAY:g} mm)만큼 띄워요.",
    "끈 한쪽 끝에서 1 cm 쯤 되는 곳에 매듭을 두 번 겹쳐 지어요. 매듭을 활 손잡이 쪽 끝의 우묵한 자리에 넣고, 끈은 옆 홈에 눌러 넣어 실패 쪽으로 빼요.",
    "활을 실패 왼쪽 위에 대고, 끈을 실패 홈 위쪽에서 오른쪽으로 넘겨 시계 방향으로 한 바퀴 감아요. 감은 끈은 처음 끈 바로 앞에 나란히 놓여요.",
    "끈 다른 끝을 위 끝 홈에 눌러 넣고 당겨요. 손잡이 가까이 있는 혀(재는 돌기) 끝에 끈이 딱 닿게 맞춰요. 틈이 안 보이고, 끈이 혀에 밀려 굽지도 않아야 해요. 그 자리에서 우묵한 자리 안에 매듭을 두 번 겹쳐 지어 넣어요.",
    f"손잡이를 쥐고 활을 끈 방향(왼쪽 아래와 오른쪽 위)으로 {STROKE:g} mm 쯤 밀고 당겨요. "
    f"오른쪽 위로 밀면 굴대가 앞에서 보아 시계 방향으로 {_rot_turns():.2f} 바퀴, 당기면 반대로 같은 만큼 돌아요(실패 몸통에 끈 굵기를 더한 지름 {2 * R_EFF:g} mm 로 계산한 값이에요).",
    "다 쓰면 위 끝 매듭을 우묵한 자리에서 들어 올려 홈에서 빼 두어요. 활이 휜 채로 오래 있으면 조금씩 펴져요. 다음에는 매듭을 다시 넣기만 하면 돼요.",
]


def _gap_range_text():
    return "혀 끝에 끈이 딱 닿게(틈도 없고 끈이 밀려 굽지도 않게)"


GUIDE = dict(
    principle="활비비는 옛날 드릴이에요. 굴대(도는 축)에 실패(줄을 감는 작은 통)가 붙어 있고, 활 두 끝에 맨 끈을 실패에 한 바퀴 감아요. "
              "활을 끈 방향으로 밀면 끈이 실패를 감은 채 지나가면서 마찰(문질러 버티는 힘)로 실패를 끌고 가요. 그래서 굴대가 돌아요. 당기면 반대로 돌아요. "
              "한 바퀴 감긴 끈은 당기는 쪽이 늦추는 쪽보다 몇 배나 세게 당겨도 미끄러지지 않아요(배에서 밧줄을 말뚝에 감아 잡는 것과 같아요). "
              "활이 휘어 있어서 끈을 늘 팽팽하게 당겨 줘요.",
    steps=STEP_TEXT,
    ask=[
        f"실패 몸통이 지름 {2 * R_BODY:g} mm 예요. 감긴 끈 굵기 {ROPE_D:g} mm 를 더해 지름 {2 * R_EFF:g} mm 로 어림하면, 활을 {STROKE:g} mm 밀 때 굴대는 몇 바퀴 돌까요? 실패가 두 배 굵으면 어떻게 될까요?",
        "끈이 느슨하면 어떻게 될까요? 끈을 실패에 한 바퀴가 아니라 반 바퀴만 걸면 어떨까요?",
    ],
    simplify=[],
    note="",
)


# ═════════════════ 검사 도우미 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def overhang_layers(m, dz=0.3, allow=1.0):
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
    best = 1e9
    for a in range(0, 180, step):
        I, c = _props(affinity.rotate(g, a, origin=g.centroid))
        best = min(best, I / c)
    return best


def axial_section(m):
    """축 좌표 입체를 축을 지나는 면(y = 0)으로 자른 모양 (x, 앞뒤 z)"""
    return K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)


def _free(f, lim, it=12, tol=1e-4):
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


@lru_cache(None)
def spindle_mass():
    """굴대 무게(뉴턴, 꽉 채움)와 도는 관성(g·mm², 윤곽을 돌린 몸에서 그린 정리로)"""
    m = vol(spindle_local()) * PLA
    pts = spindle_profile() + [(0.0, 0.0)]
    J = 0.0
    for (r0, z0), (r1, z1) in zip(pts, pts[1:]):           # ∫∫ r³ dr dz = ∮ r⁴/4 dz
        if abs(r1 - r0) < 1e-12:
            J += (z1 - z0) * r0 ** 4 / 4
        else:
            J += (z1 - z0) / 4 * (r1 ** 5 - r0 ** 5) / (5 * (r1 - r0))
    J = abs(J) * 2 * math.pi * PLA + 2 * math.pi * PLA * R_CHUCK ** 4 / 4 * (Z_TIP - Z_CH1)
    return m * 9.81e-3, J


def drive_need(mu_b, side_deg=SIDE_DEG):
    """활이 시위 방향으로 굴대를 돌리는 데 드는 힘(뉴턴). 굴대에 걸리는 힘 = 손이 활에 준 힘(활은 끈으로만 이어져 있어요).
    손이 시위에서 side_deg 비껴 밀면 굴대에 걸리는 힘 = 시위 방향 힘 ÷ cos. 막는 것: 꼬치와 구멍의 마찰(구멍 반지름) + 굴대 무게의 마찰 + 아주 빨리 켤 때 돌리는 관성"""
    W, J = spindle_mass()
    alpha = (2 * math.pi * F_HZ) ** 2 * AMP / R_EFF                  # 각가속도(1/초²)
    t_in = J * 1e-9 * alpha * 1e3                                       # 뉴턴·mm
    den = R_EFF - mu_b * R_BORE / math.cos(side_deg * DEG)
    if den <= 0:
        return 1e9
    return (mu_b * W * R_BORE + t_in) / den


def slip_mu(F, T):
    """시위 당김 T 에서 F 만큼 차이 나게 당겨도 감긴 끈이 안 미끄러지는 데 드는 끈 마찰 계수: T ÷ (T − F) = e^(μ·2π)"""
    if F >= T:
        return 9.0
    return math.log(T / (T - F)) / (2 * math.pi)


def bearing_lock(T, mu_s):
    """끈 마찰 mu_s, 시위 당김 T 일 때 굴대가 안 돌기 시작하는 꼬치 마찰 계수(이분법)"""
    Fmax = T * (1 - math.exp(-2 * math.pi * mu_s))
    lo, hi = 0.0, 10.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if drive_need(mid) < Fmax:
            lo = mid
        else:
            hi = mid
    return lo


# ═════════════════ 검사 ═════════════════
S_GRID = [-AMP + STROKE * k / 6 for k in range(7)]


def check():
    rows = []
    S = statics()
    t_lo, t_hi = t_range()
    Ts = (t_lo, T_D, t_hi)

    # 1 자리
    ok1 = K.name_of(CX, CY) == HOLE_AX and abs(math.hypot(TPX - CX, TPY - CY) - R_EFF) < 1e-9
    rows.append(K.row("꼬치 자리가 뒤판 구멍 위, 끈이 실패에 닿는 곳이 실패의 왼쪽 위(모델과 같은 방향)", ok1,
                      f"드릴 굴대 꼬치 {HOLE_AX} ({CX:g}, {CY:g}). 모델 축 자리 ({M_C[0]:.1f}, {M_C[1]:.1f}) 에서 위로 {CY - M_C[1]:.0f}, 오른쪽으로 {CX - M_C[0]:.0f} mm 옮겼어요"
                      f"(활을 맨 아래로 당겨도 손잡이를 쥔 손이 바닥판에서 12 mm 넘게). 시위 방향 {M_DIR:g}°, 끈이 닿는 곳은 축에서 {math.degrees(math.atan2(NV[1], NV[0])):.1f}° 방향 {R_EFF:g} mm"))

    # 2 실패 모양(입체를 축으로 잘라 잼)
    sec = axial_section(spindle_local())
    def rmax(z):
        seg = LineString([(0.0, z), (30.0, z)]).intersection(sec)
        return max(c[0] for g in getattr(seg, "geoms", [seg]) for c in g.coords) if not seg.is_empty else 0.0
    r_body, r_flb, r_flf = rmax(ZS), rmax(ZG0 - 1.0), rmax(Z_FF2 - 0.5)
    seg = LineString([(R_BODY + 0.2, -5), (R_BODY + 0.2, 60)]).intersection(sec)
    zs_in = sorted(c[1] for g in getattr(seg, "geoms", [seg]) for c in g.coords)
    groove_w = min((b - a) for a, b in zip(zs_in, zs_in[1:]) if a < ZS < b) if zs_in else 0.0
    depth = r_flb - r_body
    lip = r_flb - (r_body + ROPE_D)
    used_w = PW + ROPE_D
    ok2 = abs(r_body - R_BODY) < 0.05 and depth >= 2.0 and lip >= 1.5 and groove_w >= used_w + 2.0 and min(r_flb, r_flf) >= R_FL - 0.05
    rows.append(K.row("실패 홈(굴대를 축으로 잘라 잼): 홈 깊이 2 mm 이상, 끈 위로 턱이 1.5 mm 넘게, 감긴 두 가닥이 나란히 들어가는 폭", ok2,
                      f"몸통 반지름 {r_body:.2f}(모델 {M_R:g}), 턱 반지름 뒤 {r_flb:.2f}·앞 {r_flf:.2f}(모델 {M_FL_R:g}), 홈 깊이 {depth:.2f} mm, 끈(지름 {ROPE_D:g}) 윗면에서 턱 끝까지 {lip:.2f} mm. "
                      f"몸통 겉면 바로 위에서 잰 홈 폭 {groove_w:.2f} mm 에 두 가닥이 {used_w:.1f} mm 를 차지해요(들어오는 가닥과 나가는 가닥 사이 {PW:g})"))

    # 3 움직임: 한 번 훑기에 몇 바퀴(실제 지름으로)
    r_eff = r_body + ROPE_R
    turns = STROKE / (2 * math.pi * r_eff)
    amp_deg = math.degrees(AMP / r_eff)
    sp0 = spindle_asm(0.0)
    tg = []
    for s in (-AMP, 0.0, AMP):
        low, wrap, up = string_paths(T_D, s)
        tg.append(gap(tube(low, ROPE_R), sp0, 5.0))
        tg.append(gap(tube(up, ROPE_R), sp0, 5.0))
    ok3 = abs(amp_deg - M_PHI) < 4.0 and max(tg) < 0.08 and f"{turns:.2f}" in STEP_TEXT[7]
    rows.append(K.row("한 번 훑기(60 mm)에 굴대가 도는 양(잰 몸통 반지름 + 끈 반지름으로), 오른쪽 위로 밀면 앞에서 보아 시계 방향", ok3,
                      f"끈 가운데 반지름 {r_eff:.2f} mm 라 활을 1 mm 밀면 굴대가 {math.degrees(1 / r_eff):.2f}° 돌아요. 진폭 {AMP:g} mm 에 {amp_deg:.1f}°(모델 {M_PHI:.1f}°), "
                      f"끝에서 끝 {STROKE:g} mm 에 {turns:.3f} 바퀴({2 * amp_deg:.0f}°) — 마지막 단계 글의 「{turns:.2f} 바퀴」. "
                      f"끈 가닥 입체와 실패 사이 가장 가까운 틈(활 세 자리) 최대 {max(tg):.3f} mm: 가닥이 몸통에 닿은 채 지나가요. "
                      "아래 가닥이 실패의 왼쪽 위로 들어와 시계 방향으로 감기니, 활이 오른쪽 위로 가면 감긴 끈이 시계 방향으로 끌려가요. 끈이 안 미끄러지면 굴대 각은 활 자리로 정해져서 여러 번 켜도 어긋남이 쌓이지 않아요"))

    # 4 활 휨·당김 범위(되풀이로 푼 큰 휨)
    sd = bow_shape(T_D)
    s0 = bow_shape(0.0)
    sl, sh_ = bow_shape(t_lo), bow_shape(t_hi)
    g_lo, g_hi = tooth_gap(t_lo), tooth_gap(t_hi)
    ok4 = (abs(sd["c"] - M_CHORD) < 0.05 and abs(sd["sag"] - M_SAG) < 0.05 and sh_["sigma"] * 1.1 < INLAYER_MAX and sh_["strain"] < 0.02 and t_lo >= 0.25
           and abs(g_lo + GAUGE) < 0.01 and abs(g_hi - GAUGE) < 0.01 and abs(tooth_gap(T_D)) < 0.01 and sh_["sigma"] < 10.0)
    rows.append(K.row("활의 휨과 끈 당김(활대를 400 조각으로 나눠 곡률 = 뽑은 곡률 + 당김 곱하기 거리 나누기 굽힘 강성 을 되풀이해 풂): 학생이 혀로 맞추는 범위 전체에서 늘 휜 채 두는 기준(088 과 같이 응력 10) 아래, 쓰지 않을 때는 끈을 걸이에서 빼 활이 쉼", ok4,
                      f"뽑은 활(힘 없음)은 두 걸이 사이 {s0['c']:.1f}, 휜 깊이 {s0['sag']:.1f} mm. 끈을 {T_D:g} 뉴턴으로 당기면 {sd['c']:.2f}·{sd['sag']:.2f}(모델 {M_CHORD:.1f}·{M_SAG:g}). "
                      f"혀(아래 걸이에서 활대를 따라 {TOOTH_I / N_SEG * _arc()[2]:.0f} mm, 길이 {tooth_len():.1f})는 이때 끈 겉면에 딱 닿아요. 눈어림이 {GAUGE:g} mm 틀려 끈이 혀에 밀려 굽으면 당김 {t_lo:.2f} 뉴턴(두 걸이 사이 {sl['c']:.1f}), {GAUGE:g} mm 틈이 뜨면 {t_hi:.2f} 뉴턴({sh_['c']:.1f}) — 꼬치 굵기와 상관없어요. "
                      f"활대(두께 {T_LIMB:g}, 높이 끝 쪽 {B_END:g} 가운데 {B_MID:g}) 가장 센 응력 {sl['sigma']:.1f}~{sh_['sigma']:.1f}(늘 휜 채 두는 088 기준 10 의 {sh_['sigma'] * 10:.0f}%, 되풀이 휨 기준 15 의 {sh_['sigma'] / INLAYER_MAX * 100:.0f}%, 늘어남 {100 * sh_['strain']:.2f}%), 설계 당김에서 {sd['sigma']:.1f}. "
                      "끈 걸이는 위가 열린 홈이라 다 쓰면 위 끝 끈을 들어 빼 두어요(116 처럼 쉴 때는 활이 휘지 않아 휜 채로 굳지 않아요). "
                      f"활을 밀고 당겨도 활대 위쪽은 끈 길이가 정해 둔 모양 그대로라 시위 당김은 이 값에 머물고, 손 힘의 차이는 아래 가닥만 늦추거나 당겨요"))

    # 5 감긴 끈이 안 미끄러짐·받침 마찰이 끈 마찰보다 작음
    W, J = spindle_mass()
    need = {mu: drive_need(mu) for mu in (MU_LO, MU_HI)}
    mus = slip_mu(need[MU_HI], t_lo)
    lock = min(bearing_lock(t_lo, mu_s) for mu_s in (MU_LO, MU_HI))
    lock_small = bearing_lock(t_lo, 0.15)
    Fmax = t_lo * (1 - math.exp(-2 * math.pi * MU_LO))
    d_grip = 2 * GRIP_N * MU_FINGER * R_CHUCK / R_EFF                  # 날을 두 손가락으로 살짝 잡을 때 끈 두 가닥 당김 차이로 더 드는 힘
    need_g = need[MU_HI] + d_grip
    push_ok = min(T * (1 - math.exp(-2 * math.pi * mu_s)) / need_g for T in (t_lo, t_hi) for mu_s in (MU_LO, MU_HI))
    ok5 = mus < MU_LO / 3 and lock >= 0.7 and Fmax > 3 * need[MU_HI] and push_ok >= 1.5
    rows.append(K.row("감긴 끈이 미끄러지지 않고 굴대를 돌림(한 바퀴 감은 끈: 당기는 쪽 ÷ 늦추는 쪽 ≤ e 의 마찰 계수 곱하기 2π 제곱): 끈이 가장 느슨할 때도 꼬치 받침이 잠기기 시작하는 마찰 계수 0.7 이상", ok5,
                      f"굴대 무게 {W * 1000 / 9.81:.1f} g, 도는 관성 {J:.0f} g·제곱mm. 활을 1초에 {F_HZ:g}번 오가며 아주 빨리 켜고, 손이 끈에서 {SIDE_DEG:g}° 비껴 밀어도(굴대에 걸리는 힘이 커짐) "
                      f"굴대를 돌리는 데 드는 힘은 꼬치 마찰 0.3 에서 {need[MU_LO]:.3f}, 0.5 에서 {need[MU_HI]:.3f} 뉴턴이에요(꼬치 구멍 반지름 {R_BORE:.2f} 이 끈 반지름 {R_EFF:g} 보다 훨씬 작아서). "
                      f"끈이 가장 느슨할 때({t_lo:.2f} 뉴턴) 이만큼 당겨도 미끄러지지 않는 데 드는 끈 마찰 계수 {mus:.3f}(면실과 PLA 0.3 의 {mus / MU_LO * 100:.0f}%). "
                      f"끈 마찰 0.3 이면 {Fmax:.2f} 뉴턴까지 돌려요(드는 힘의 {Fmax / need[MU_HI]:.0f}배). 꼬치 받침이 잠기기 시작하는 마찰 계수 {lock:.2f}(끈 마찰 0.3·0.5), 미끄러운 끈(0.15)이어도 {lock_small:.2f}. "
                      f"뭉툭한 날을 두 손가락으로 살짝(한쪽 {GRIP_N:g} 뉴턴, 마찰 {MU_FINGER:g}, 날 가장자리 반지름 {R_CHUCK:g}) 잡으면 끈에서 {d_grip:.2f} 뉴턴이 더 들어 모두 {need_g:.2f} 뉴턴. "
                      f"활을 밀 때는 아래 가닥이 늦춰지는 쪽이라 더 불리한데, 혀로 맞춘 당김 {t_lo:.2f}~{t_hi:.2f} 뉴턴 양 끝·끈 마찰 0.3·0.5 모두에서 미끄러지기 전까지 낼 수 있는 힘이 드는 힘의 {push_ok:.1f}배 이상(1.5배 기준)"))

    # 6 끈 길이·매듭
    A0, B0 = knot_pts(T_D, 0.0)
    between = M_CHORD + 2 * (PK_OFF - R_PK) + 2 * math.pi * R_EFF
    knot_allow = 2 * 50.0
    cut_ok = between + knot_allow <= CUT_CM * 10 <= between + knot_allow + 40
    lo_str = L_A - AMP
    up_str = (sd["c"] - L_A) - AMP
    ok6 = cut_ok and min(lo_str, up_str) >= R_BLK + 10 and f"{CUT_CM} cm" in BUY[0][1] and f"{CUT_CM} cm" in STEP_TEXT[0]
    rows.append(K.row("끈 길이·거는 곳: 두 걸이 사이 끈 + 매듭 여유가 자르는 길이 안, 활이 끝까지 가도 걸이 덩이가 실패에 안 닿음", ok6,
                      f"두 걸이의 매듭 자리(지름 {2 * R_PK:g}) 안쪽 벽 사이 끈 {M_CHORD + 2 * (PK_OFF - R_PK):.0f} + 한 바퀴 {2 * math.pi * R_EFF:.1f} = {between:.0f} mm, 매듭 두 곳에 50 mm 씩 더해 {between + knot_allow:.0f} mm 라 "
                      f"{CUT_CM} cm 로 잘라요. 활이 끝까지 가도 실패에 닿는 곳에서 아래 걸이까지 {lo_str:.1f}, 위 걸이까지 {up_str:.1f} mm 남아요(모델 {M_LOW - M_AMP:.1f}·{M_CHORD - M_LOW - M_AMP:.1f}, 걸이 덩이 반지름 {R_BLK:g})"))

    # 7 끈 높이(걸이 홈 바닥을 실제 입체로 잼)·턱이 끈을 붙잡음
    bw0 = bow_asm(T_D, 0.0)
    floors, opens = [], []
    for P, d in ((A0, +1), (B0, -1)):
        q = (P[0] + U[0] * d * 1.5, P[1] + U[1] * d * 1.5)
        col = bw0 ^ cyl(q[0], q[1], 0.0, 80.0, 0.4, 16)
        floors.append(col.bounding_box()[5])
        opens.append(vol(bw0 ^ cyl(q[0], q[1], col.bounding_box()[5] + 0.05, 80.0, 0.4, 16)))
    za_, zb_ = ZS - PW / 2, ZS + PW / 2
    x_rim = math.sqrt((R_FL + ROPE_R) ** 2 - R_EFF ** 2)
    room = GW / 2 - PW / 2 - ROPE_R
    L_min = min(lo_str, up_str)
    dz_free = room * L_min / x_rim
    tilt_free = math.degrees(math.atan(room / x_rim))
    fl_min = min(floors[0] - Z_BOW0, floors[1] - Z_BOW0)
    ok7 = (abs(floors[0] - (za_ - ROPE_R)) < 0.02 and abs(floors[1] - (zb_ - ROPE_R)) < 0.02 and max(opens) < 1e-6 and fl_min >= K.MIN_WALL - 1e-6
           and room > 0.5 and dz_free >= 2.0 and PW - ROPE_D >= 0.5)
    rows.append(K.row("끈 높이와 실패 턱: 두 끝 걸이 홈 바닥(실제 입체를 잼)이 끈을 감긴 두 가닥 높이에 놓음, 홈 위는 열림, 활이 비뚤어도 가닥이 턱에 안 닿거나 턱이 막음", ok7,
                      f"홈 바닥 윗면 아래 걸이 {floors[0]:.2f}·위 걸이 {floors[1]:.2f}(끈 가운데 {za_:g}·{zb_:g} 에서 끈 반지름만큼 아래), 그 위는 비어 위에서 끈을 넣고 빼요. 홈 밑 살 {fl_min:.2f} mm. "
                      f"감긴 한 바퀴의 들어오는 가닥과 나가는 가닥 사이 {PW - ROPE_D:.1f} mm 라 서로 쓸리지 않고, 두 가닥 바깥에서 홈 벽까지 {room:.2f} mm. "
                      f"가닥이 턱 끝 반지름을 벗어나는 데까지 {x_rim:.1f} mm 라 활을 앞뒤로 {tilt_free:.1f}° 까지 비스듬히 켜도 가닥이 턱에 안 닿고(가장 짧은 가닥 {L_min:.1f} mm 에서 걸이가 {dz_free:.1f} mm 비뚤 때), "
                      f"그보다 비뚤면 턱({R_FL - R_EFF - ROPE_R:.1f} mm 높이, 뒤는 곧은 벽, 앞은 45° 비탈)이 가닥을 막아요. 감긴 끈은 당김으로 몸통에 눌려 있어 비탈을 타고 오르려면 끈이 늘어나야 해요"))

    # 8 겹침
    worst, where = 0.0, ""
    fixed = dict(board=S["board"], base=S["base"], skewer=S["skewer"], ring=S["ring"])
    n_pose = 0
    for phi in range(0, 360, 30):
        for dz in (0.0, PLAY):
            sp = spindle_asm(phi, dz)
            n_pose += 1
            for k_, m_ in fixed.items():
                v = ovl(sp, m_)
                if v > worst:
                    worst, where = v, f"(굴대 {phi}°·{KO[k_]})"
    sp_all = [spindle_asm(p, dz) for p in (0, 45, 90) for dz in (0.0, PLAY)]
    for T in Ts:
        for s in S_GRID:
            bw = bow_asm(T, s)
            st = string_solid(T, s, ROPE_R - 0.05)
            n_pose += 1
            for k_, m_ in list(fixed.items()) + [(f"spindle{j}", sp_) for j, sp_ in enumerate(sp_all)]:
                v = ovl(bw, m_)
                if v > worst:
                    worst, where = v, f"(활 당김 {T:.1f}·자리 {s:+.0f} 와 {KO.get(k_.rstrip('012345'), k_)})"
            bw_s = bw if T > t_lo + 1e-9 else tf(bow_local(T, False), bow_place(s))     # 가장 느슨할 때는 혀가 끈을 {GAUGE} mm 밀어 굽힌 상태라(재는 정의) 혀는 빼고 잼
            for k_, m_ in [("bow", bw_s)] + [(f"spindle{j}", sp_) for j, sp_ in enumerate(sp_all)] + [("skewer", S["skewer"]), ("ring", S["ring"])]:
                v = ovl(st, m_)
                if v > worst:
                    worst, where = v, f"(끈 당김 {T:.1f}·자리 {s:+.0f} 와 {KO.get(k_.rstrip('012345'), k_)})"
    wfx = max(ovl(fixed[a], fixed[b]) for a in fixed for b in fixed if a < b)
    min_bs = min(gap(bow_asm(T, s), spindle_asm(0.0), 30.0) for T in Ts for s in S_GRID)
    rows.append(K.row(f"부품 겹침 0.01 세제곱 mm 이하(굴대 12각 × 앞뒤 2자리, 활·끈은 당김 3가지 × 자리 7곳: 굴대·꼬치·고리·뒤판·바닥판, 끈은 활·굴대와도)",
                      worst <= 0.01 and wfx <= 0.01 and min_bs >= 1.0,
                      f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where if worst > 1e-4 else ''}, 고정된 것끼리 {wfx:.4f}. 활과 굴대 사이 가장 가까운 곳 {min_bs:.1f} mm(끈을 가장 세게 걸고 활을 맨 아래로 당겨 위 걸이가 실패 턱 가까이 올 때)".replace("  ", " ")))

    # 9 손 자리
    gmin, gwho, gb = 9e9, "", 9e9
    oth = dict(spindle=spindle_asm(0.0), skewer=S["skewer"], ring=S["ring"])
    for T in (t_lo, t_hi):
        for s in S_GRID:
            hb = hand_box(T, s)
            for k_, m_ in list(oth.items()) + [("board", S["board"]), ("base", S["base"])]:
                g_ = gap(hb, m_, 40.0)
                if k_ in ("board", "base"):
                    if g_ < gb:
                        gb, gbw = g_, f"{KO[k_]}, 자리 {s:+.0f}"
                elif g_ < gmin:
                    gmin, gwho = g_, KO[k_]
    rows.append(K.row("손 자리: 손잡이를 쥔 손(손잡이를 손가락 두께 16 mm 로 감싼 상자)이 활을 끝에서 끝까지 켜는 동안 뒤판·바닥판·굴대·꼬치·고리에서 12 mm 이상", gmin >= FINGER_GAP and gb >= FINGER_GAP,
                      f"자리 7곳 × 끈 당김 2가지: 가장 가까운 부품({gwho})에서 {gmin:.1f} mm, 뒤판·바닥판에서 {gb:.1f} mm({gbw}). 손은 아래 걸이 점에서 {GRIP0:g}~{H_LEN:g} mm 쥐어요(매듭·끈에 안 닿게)"))

    # 10 기울기·앞뒤 놀음
    tilt = math.degrees(math.atan((K.TURN_D - K.SKEWER_D) / Z_TIP))
    spt = spindle_asm(0.0, PLAY / 2, tilt)
    hit_t = max(ovl(spt, m_) for m_ in (S["board"], S["ring"]))
    rim = R_FL * math.sin(tilt * DEG)
    fw = _free(lambda d: ovl(spindle_asm(0.0, d), S["ring"]), 2.0)
    ok10 = tilt < 1.0 and hit_t <= 0.01 and fw is not None and abs(fw - PLAY) < 0.05
    rows.append(K.row("굴대가 꼬치 위에서 기울거나 앞뒤로 놀아도 안 닿음·안 빠짐(받침 길이 = 굴대 전체)", ok10,
                      f"꼬치 구멍 틈 {K.TURN_D - K.SKEWER_D:.2f} mm 를 받침 길이 {Z_TIP:g} mm 로 나누면 {tilt:.2f}° 까지 기울어 턱 끝이 {rim:.2f} mm 움직여요(그만큼 기울인 입체가 뒤판·고리에 겹침 {hit_t:.4f}). "
                      f"앞으로 밀면 {fw:.2f} mm 에서 날 끝이 고리에 닿고(종이 다섯 장), 뒤로는 통 끝이 뒤판 앞면에 닿아요(마찰 반지름은 통 끝 고리 모양 평균 약 {(2 / 3) * (R_HUB ** 3 - R_BORE ** 3) / (R_HUB ** 2 - R_BORE ** 2):.1f} mm)"
                      if fw is not None else "굴대가 앞으로 빠짐"))

    # 11 꼬치
    out_front = Z_SK1
    W_bow = vol(bow_print()) * PLA * 9.81e-3
    F_sk = PUSH_N + W_bow                       # 활은 끈으로만 이어진 따로 노는 몸이라 굴대에 걸리는 힘의 합 = 손 힘 + 활 무게
    za_, zb_ = ZS - PW / 2, ZS + PW / 2
    _, t_hi_ = t_range()
    c_hi = bow_shape(t_hi_)["c"]
    f_ups = [(1 / (c_hi - L_A - s_)) / (1 / (c_hi - L_A - s_) + 1 / (L_A - s_)) for s_ in S_GRID]   # 활을 옆으로 밀 때 위(앞) 가닥이 받는 몫: 가닥 길이에 반비례
    # 두 가닥은 앞뒤로 어긋나 있어 당김이 서로 지워져도 짝힘(당김 곱하기 어긋남)이 남아요. 세 경우 가운데 큰 것:
    m_cases = dict(밀_때=F_sk * za_ + t_hi_ * (zb_ - za_),                # 위 가닥(앞) = 활 당김, 아래 가닥(뒤) = 활 당김 − 손 힘
                   당길_때=abs(t_hi_ * (zb_ - za_) - (F_sk) * za_),       # 아래 가닥 = 활 당김 + 손 힘
                   옆으로=max(math.hypot(F_sk * (f_up * zb_ + (1 - f_up) * za_), t_hi_ * (zb_ - za_)) for f_up in f_ups))   # 옆 힘은 짧은 가닥이 더 많이 받아요
    m_key = max(m_cases, key=m_cases.get)
    z_ld = m_cases[m_key] / F_sk
    sig_sk = m_cases[m_key] / (math.pi * K.SKEWER_D ** 3 / 32)
    E_BAMBOO = 10000.0
    I_sk = math.pi * K.SKEWER_D ** 4 / 64
    defl = F_sk * z_ld ** 3 / (3 * E_BAMBOO * I_sk)
    ok11 = sig_sk * 1.1 < SIG_SK and SK_LEN % 5 == 0 and out_front <= 60.0 and abs(Z_SK1 - (Z_RING0 + RING_T) - 5.0) < 0.01 and abs(-K.BOARD_T - Z_SK0 - 2.0) < 0.01
    rows.append(K.row("꼬치: 길이 5 mm 단위, 외팔 60 mm 이내, 고리 앞으로 5 mm, 뒤판 뒤로 2 mm, 손 힘 10 뉴턴에 굽힘이 35 메가파스칼의 1.1배 안쪽", ok11,
                      f"{SK_LEN} mm: 뒤판 뒤로 2, 뒤판 {K.BOARD_T:g}, 앞으로 {out_front:g} mm(40 보다 길어요 — 손잡이처럼 손으로 비트는 곳이 아니라 실패에 걸리는 힘만 받아요). "
                      f"활은 끈으로만 이어져 있어서, 끈 두 가닥이 실패에 거는 힘을 모두 더하면 손이 활에 준 힘과 활 무게({W_bow:.2f} 뉴턴)뿐이에요 — 한 바퀴 감긴 두 가닥은 같은 곳에서 서로 반대쪽으로 나가 당김 자체는 서로 지워요. "
                      f"손 10 뉴턴이 어느 쪽으로 걸려도 굴대가 꼬치에 거는 힘은 {F_sk:.1f} 뉴턴이고, 두 가닥 높이({za_:g}·{zb_:g})와 짝힘까지 넣어 밀 때·당길 때·옆으로 밀 때 가운데 가장 큰 것({m_key.replace('_', ' ')}, 힘이 {z_ld:.1f} mm 높이에 걸린 셈)으로 꼬치 굽힘 {sig_sk:.1f}(기준의 {sig_sk / SIG_SK * 100:.0f}%). "
                      f"그때 꼬치 휨은 {defl:.2f} mm(대나무 탄성 계수를 낮게 잡아도) — 보통 켜는 힘 1 뉴턴이면 그 10분의 1이라 흔들림은 눈에 안 띄어요. 실패는 모델 깊이와 손가락 자리 때문에 뒤판에서 더 가까이 올 수 없어요"))

    # 12 응력(손 10 뉴턴이 지나가는 길)
    sp_l = spindle_local()
    best_b = None
    z = Z_FF2 + 0.3
    while z < Z_TIP - 0.3:
        g_ = K.D.man_slice(sp_l, z)
        sg = PUSH_N * (Z_TIP - z) / _modulus(g_)
        if best_b is None or sg > best_b[0]:
            best_b = (sg, z)
        z += 0.5
    t_fl = (Z_BF0 - (Z_CONE0 + (R_BODY - R_HUB))) + FL_T
    sig_fl = 6 * PUSH_N * (R_FL - R_BODY) / (2 * (R_FL - R_BODY) * t_fl ** 2)
    a_h = _handle_dir(T_D)
    sig_hd = PUSH_N * ((GRIP0 + H_LEN) / 2) / min(B_H * W_H ** 2 / 6, W_H * B_H ** 2 / 6)
    T_low_max = t_hi + PUSH_N
    a_kn = 2 * (R_BLK - SLOT_W / 2) * (B_KN - PK_FL)          # 매듭이 미는 우묵한 자리 안쪽 벽 뒤 살: 홈 양옆 둘
    sig_kn = T_low_max / a_kn
    ok12 = best_b[0] < SIGMA_MAX and sig_fl < INLAYER_MAX and sig_hd < INLAYER_MAX and sig_kn < INLAYER_MAX
    rows.append(K.row("손 10 뉴턴이 지나가는 길의 응력: 굴대(세워 뽑아 층이 축을 가로지름) 층 사이 10, 활(눕혀 뽑아 층을 따라감) 15 미만", ok12,
                      f"날 끝을 옆으로 10 뉴턴 밀 때(꼬치가 받쳐 주는 것은 빼고 외팔로 셈) 가장 센 층(뒤판에서 {best_b[1]:.1f}) {best_b[0]:.2f}. "
                      f"턱 끝을 앞뒤로 10 뉴턴 누를 때 턱 뿌리(두께 {t_fl:g}) {sig_fl:.2f}. 손잡이를 옆으로 10 뉴턴 비틀 때 뿌리 {sig_hd:.2f}. "
                      f"활을 10 뉴턴으로 당기면 아래 가닥 당김이 {T_low_max:.1f} 뉴턴까지 커져요(위 가닥은 {t_hi:.1f} 그대로): 매듭이 미는 걸이 벽 {sig_kn:.2f}"))

    # 13 조립 순서
    pw_, pwhere = 0.0, ""
    placed = dict(board=S["board"], base=S["base"])

    def test(label, m):
        nonlocal pw_, pwhere
        for kk, mb in placed.items():
            v = ovl(m, mb)
            if v > pw_:
                pw_, pwhere = v, f"({label}·{KO.get(kk, kk)})"
    for dz in (60.0, 30.0, 10.0, 2.0):
        test(f"꼬치 {dz:g} mm 앞", S["skewer"].translate((0, 0, dz)))
    placed["skewer"] = S["skewer"]
    for dz in (60.0, 30.0, 10.0, 2.0, 0.2):
        test(f"굴대 {dz:g} mm 앞", spindle_asm(30.0, dz))
    placed["spindle"] = spindle_asm(30.0)
    for dz in (8.0, 3.0, 0.2):
        test(f"고리 {dz:g} mm 앞", S["ring"].translate((0, 0, dz)))
    placed["ring"] = S["ring"]
    for dz in (40.0, 20.0, 8.0, 2.0):
        test(f"활 {dz:g} mm 앞", bow_asm(T_D, 0.0).translate((0, 0, dz)))
    rows.append(K.row("조립 순서(실제 입체로): 꼬치(앞에서), 굴대(꼬치를 따라 앞에서), 고리, 활(앞에서 실패 왼쪽 위에 댐) 차례로 걸리는 곳 없음",
                      pw_ <= 0.01, f"넣는 쪽으로 물려 둔 자리마다 이미 있는 부품과 가장 큰 겹침 {pw_:.4f} 세제곱 mm {pwhere if pw_ > 1e-4 else ''}".rstrip()))

    # 14 살 두께
    walls = dict(통=R_HUB - R_BORE, 날_납작면=BIT_T / 2 - R_BORE, 날_끝=(R_CHUCK - BIT_CH) - R_BORE, 턱_테=FL_T, 활대=T_LIMB,
                 혀=W_T, 걸이_벽=R_BLK - R_PK, 걸이_홈_옆=R_BLK - SLOT_W / 2, 걸이_홈_밑=ZS - PW / 2 - ROPE_R - Z_BOW0, 활대_끝_높이=B_END)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    thin = {"드릴 굴대": thin_spots(spindle_print()), "활": thin_spots(bow_print())}
    t_worst = max(v[0] for v in thin.values())
    rows.append(K.row("살 두께 2 mm 이상(치수로 셈 + 실제 출력 입체를 0.4 mm 층마다 잘라 지름 2 mm 원이 못 지나가는 곳 찾기)", wmin >= K.MIN_WALL - 1e-9 and t_worst <= 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}), 계산한 살 {len(walls)}곳. 층마다 자른 단면에서 2 mm 보다 가는 살: "
                      + ", ".join(f"{k} {v[0]:.1f} 제곱 mm" for k, v in thin.items())))

    # 15 출력
    rep, ok_ov, ok_wt, ok_bed = [], True, True, True
    for p, nm in zip(PARTS, ("드릴 굴대", "활")):
        m = p["make"]()
        area, at = overhang_layers(m)
        wt = _watertight(m)
        pieces = len(m.decompose())
        bb = m.bounding_box()
        rep.append(f"{nm} 공중 {area:.1f} 제곱 mm, {'물샐틈없음' if wt else '구멍 있음'}, 크기 {bb[3] - bb[0]:.0f}×{bb[4] - bb[1]:.0f}×{bb[5] - bb[2]:.0f}")
        ok_ov &= area < 3.0 and pieces == 1 and abs(bb[2]) < 1e-6
        ok_wt &= wt
        ok_bed &= (bb[3] - bb[0]) < K.BED and (bb[4] - bb[1]) < K.BED
    rows.append(K.row("출력: 서포트 없이 뽑힘(층마다 아래층보다 45° 넘게 나간 곳 없음), 한 덩어리, 바닥 높이 0, STL 이 물샐틈없음(저장했다 다시 읽음)", ok_ov and ok_wt and ok_bed, "; ".join(rep)))

    # 16 무대 안·구멍
    ys = []
    for s in (-AMP, AMP):
        bb = bow_asm(T_D, s).bounding_box()
        ys += [bb[1], bb[4]]
        xs_ = (bb[0], bb[3])
    top = max(ys)
    ok16 = K.FIT_D - K.SKEWER_D >= 0.05 and K.TURN_D - K.SKEWER_D >= 0.3 and min(ys) > K.BASE_TOP
    rows.append(K.row("무대 안·구멍 크기", ok16,
                      f"뒤판 구멍 {K.FIT_D:g}(꼬치 {K.SKEWER_D:g}, 꼭 끼움), 굴대 구멍 {K.TURN_D:g}(돎), 끈 걸이 홈 너비 {SLOT_W:g}(끈 {ROPE_D:g}, 매듭은 못 지나감). "
                      f"활이 끝까지 가면 맨 아래 {min(ys):.0f}, 맨 위 {top:.0f} mm(뒤판 위 끝 {K.BOARD_Y[1]:g} — 손에 든 활 끝이 뒤판 위로 {max(0.0, top - K.BOARD_Y[1]):.0f} mm 나가요)"))
    return rows


# ═════════════════ 학생 글(숫자는 위 계산에서) ═════════════════
def _fill_guide():
    t_lo, t_hi = t_range()
    GUIDE["simplify"] = [
        f"책 그림처럼 드릴 축을 끝에서 보게 놓았어요. 드릴 굴대는 뒤판에 수직으로 꽂은 꼬치 둘레를 돌아요(앞뒤 두 받침 대신 꼬치 하나가 굴대 속 전체 {Z_TIP:g} mm 를 받쳐요). "
        f"뒤 통 끝은 뒤판 앞면에 닿고, 날 끝과 멈춤 고리 사이는 {PLAY:g} mm 라서 굴대는 앞뒤로 {PLAY:g} mm 만 놀아요.",
        f"모델의 축 자리(왼쪽에서 {M_C[0]:.0f} mm, 높이 {M_C[1]:.0f} mm)를 {HOLE_AX} 구멍(왼쪽에서 {CX:g} mm, 높이 {CY:g} mm)으로 위로 옮겼어요. 활을 맨 아래로 당겨도 손잡이를 쥔 손이 바닥판에 닿지 않게요. "
        f"그래서 활을 맨 위로 밀면 활 끝이 뒤판 위 끝보다 조금 위로 나가요(손에 든 도구라 괜찮아요).",
        f"실패 몸통(지름 {2 * R_BODY:g} mm, 폭 {GW:g} mm)은 모델과 같고, 턱(끈이 빠지지 않게 막는 가장자리)은 지름 {2 * M_FL_R:g} mm 에서 {2 * R_FL:g} mm 로 키웠어요(끈 굵기 1.5 mm 보다 2 mm 넘게 높게). "
        "턱의 바깥쪽은 45도 비탈이라 세워 뽑을 때 받침이 필요 없어요. "
        f"실패는 모델보다 1 mm 앞(뒤판에서 {ZS:g} mm)에 두었어요. 활 끝 끈 걸이 홈 밑에 두께를 2 mm 넘게 남기면서 손잡이를 쥔 손이 뒤판에 닿지 않게요.",
        f"모델의 척(드릴을 끼우는 부분, 지름 {2 * 0.068 * K.UNIT:.1f} mm)은 속에 꼬치가 지나가서 지름 {2 * R_CHUCK:g} mm 로 굵게, 날은 뾰족한 날 대신 두께 {BIT_T:g} mm 의 뭉툭한 납작 날로 했어요(다치지 않게, 도는 것이 잘 보이게).",
        f"활은 출력한 휘는 막대예요(두께 {T_LIMB:g} mm, 높이 끝 쪽 {B_END:g} mm·가운데 {B_MID:g} mm). 끈을 {T_D:g} 뉴턴(힘의 단위, 약 0.3 kg의 무게에 해당하는 힘)으로 당기면 모델 모양(두 걸이 사이 {M_CHORD:.0f} mm, 휜 깊이 {M_SAG:g} mm)이 되도록 "
        f"덜 휜 모양으로 뽑아요. 학생이 끈 길이를 맞추기 쉽게 가운데에 재는 혀를, 아래 끝에 손잡이(길이 {H_LEN:g} mm)를, 두 끝에는 매듭을 걸기만 하는 끈 걸이(끈을 거는 곳)를 더했어요. 혀로 맞추면 끈 당김은 {t_lo:.1f}~{t_hi:.1f} 뉴턴이에요.",
        "책 그림에는 받침대도, 구멍을 뚫는 나무도 없어요. 날은 허공에서 돌며 움직임만 보여 줘요.",
    ]
    GUIDE["note"] = (f"드릴 굴대는 뒤 통 끝을 바닥에 세워, 활은 눕혀 뽑아요(활은 채움(속을 채우는 비율) 100퍼센트). "
                     f"끈은 {_gap_range_text()} 매요: 느슨하면 끈이 실패에서 미끄러지고, 너무 세면 활이 휜 채로 있다가 조금씩 펴져요. "
                     "위 끝 매듭은 걸어 두기만 하는 것이라, 다 쓰면 들어 빼 두고 쓸 때 다시 넣어요(매듭을 새로 지을 필요가 없어요). "
                     "끈이 느슨해지면 혀로 다시 재서 위 끝 매듭을 고쳐 지어요. 굴대가 뻑뻑하면 꼬치에 연필심 가루를 문질러요. "
                     "반대로 굴대를 손으로 돌리면 끈이 활을 끌고 가요.")


_fill_guide()


# ═════════════════ 그림 ═════════════════
def bow_front(T, s=0.0):
    """활을 앞에서 본 모양(2D, 조립 x·y)"""
    sh = bow_shape(T)
    X, Y, psi = sh["X"], sh["Y"], sh["psi"]
    left = [(X[i] - math.sin(psi[i]) * T_LIMB / 2, Y[i] + math.cos(psi[i]) * T_LIMB / 2) for i in range(0, N_SEG + 1, 4)]
    right = [(X[i] + math.sin(psi[i]) * T_LIMB / 2, Y[i] - math.cos(psi[i]) * T_LIMB / 2) for i in range(N_SEG, -1, -4)]
    E = (float(X[-1]), float(Y[-1]))
    g = unary_union([Polygon(left + right), knot_block((0.0, 0.0), +1), knot_block(E, -1), handle_poly(T), tooth_poly(T)])
    for c, d in (((0.0, 0.0), +1), (E, -1)):
        g = g.difference(knot_cut2d(c, d))
    r = bow_place(s)
    return affinity.affine_transform(g, [r[0][0], r[0][1], r[1][0], r[1][1], r[0][3], r[1][3]])


def spindle_front(phi=0.0):
    sp = spindle_asm(phi)
    return K.D.man_plan(sp)


def string_front(T, s=0.0):
    low, wrap, up = string_paths(T, s, cut=0.0)
    return [p[:2] for p in low], [p[:2] for p in up]


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


SKC = ("#d9b47a", "#6b4f2a")
STR_C = "#1d4ed8"


def _draw_string(f, T, s, sw=1.6, col=STR_C, dash=None):
    low, up = string_front(T, s)
    f.polyline(low, col, sw, dash)
    f.polyline(up, col, sw, dash)
    f.path(Point(CX, CY).buffer(R_EFF + ROPE_R, 64).difference(Point(CX, CY).buffer(R_EFF - ROPE_R, 64)), "none", col, sw * 0.8, 1.0, dash)


def draw_assembly():
    S = statics()
    f = K.Fig(1100, 820)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 파란 선 = 끈. 왼쪽은 앞에서(활이 가운데, 점선은 활이 양 끝에 간 자리), 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    sc = 3.0
    f.at(380, 700, sc)
    f.text(f.xy(-20, 0)[0], 76, "앞에서 본 모습", "t", px=True)
    f.board(cols=("A", "U"), rows=(1, 15))
    f.path(box(-115, 0, 115, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.2)
    for s in (-AMP, AMP):
        f.path(bow_front(T_D, s), "none", "#a8742a", 1.0, 1.0, "5 4")
        _draw_string(f, T_D, s, 1.0, "#93c5fd", "4 3")
    f.printed(spindle_front(20.0), 0.95)
    f.skewer_end(CX, CY, HOLE_AX, dy=-12)
    f.printed(bow_front(T_D, 0.0), 0.95, "hp2")
    _draw_string(f, T_D, 0.0)
    A, B = knot_pts(T_D, 0.0)
    f.line(A[0] - U[0] * 40 + NV[0] * 22, A[1] - U[1] * 40 + NV[1] * 22, A[0] - U[0] * 10 + NV[0] * 22, A[1] - U[1] * 10 + NV[1] * 22, "arr", True, True)
    f.arc_arrow(CX, CY, R_FL + 6, 200, 120)
    f.arc_arrow(CX, CY, R_FL + 10, 100, 180)
    f.label(CX + R_FL, CY - 4, 70, 92, "드릴 굴대(실패·척·날 한 몸)", "start", "s")
    f.label(CX + 3, CY + R_EFF - 1, 70, 104, "실패(끈을 한 바퀴 감음)", "start", "s")
    p_mid = bow_front(T_D, 0.0).centroid
    tp, td = _tooth_frame(T_D)
    rows_ = bow_place(0.0)
    L_T = tooth_len()
    tx = rows_[0][3] + U[0] * (tp[0] + td[0] * L_T) + NV[0] * (tp[1] + td[1] * L_T)
    ty = rows_[1][3] + U[1] * (tp[0] + td[0] * L_T) + NV[1] * (tp[1] + td[1] * L_T)
    f.label(tx, ty, -105, 150, "재는 혀(끈이 혀 끝에 딱 닿게)", "start", "s")
    hx = A[0] - U[0] * 20
    hy = A[1] - U[1] * 20
    f.label(hx, hy, -105, 40, "손잡이(쥐고 끈 방향으로 밀고 당김)", "start", "s")
    f.label(A[0], A[1], -105, 28, "아래 끈 걸이(매듭을 넣는 우묵한 자리)", "start", "s")
    f.label(B[0], B[1], 75, 182, "위 끈 걸이(다 쓰면 매듭을 빼 둠)", "start", "s")
    f.label(B[0] - U[0] * 40, B[1] - U[1] * 40, 80, 150, "끈(시위)", "start", "s")
    # 왼쪽 옆
    f.at(810, 700, sc)
    f.text(f.xy(25, 0)[0], 76, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, K.BASE_TOP, 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(-K.BOARD_T - 8, 0, 66, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(_side(S["skewer"]), *SKC, 0.9)
    f.printed(_side(spindle_asm(20.0)), 0.95)
    f.path(_side(S["ring"]), "#14a89a", "#0f766e", 0.9)
    f.printed(_side(bow_asm(T_D, 0.0)), 0.6, "hp2")
    f.line(-10, CY, 64, CY, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    f.dimension(0, CY - 26, ZS, CY - 26, f"{ZS:g}", off=(0, 14))
    f.label(ZS, CY + R_FL, 44, 168, "실패 홈 가운데 = 끈 높이", "start", "s")
    f.label(Z_RING0 + 1, CY - 4, 52, CY - 40, "멈춤 고리(2 mm)", "start", "s")
    f.label(Z_TIP - 2, CY + 3, 52, CY + 24, "뭉툭한 날", "start", "s")
    f.label(Z_BOW0 + B_MID, 60, 46, 50, "활(옆에서)", "start", "s")
    f.text(-3, 30, "뒤판", "s")
    lines = [f"꼬치: {SK_LEN} mm 1개를 {HOLE_AX} 에(뒤판 앞으로 {Z_SK1:g} mm). 멈춤 고리 2 mm 1개. 끈 {CUT_CM} cm 1줄.",
             f"활을 오른쪽 위로 {STROKE:g} mm 밀면 굴대가 앞에서 보아 시계 방향으로 {_rot_turns():.2f} 바퀴, 왼쪽 아래로 당기면 반대로 돌아요.",
             "끈은 실패 왼쪽 위로 들어와 시계 방향으로 한 바퀴 감기고 같은 곳에서 나가요. 손잡이 가까이 있는 혀 끝에 끈이 딱 닿게 매요."]
    for i, ln in enumerate(lines):
        f.text(20, 760 + 17 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    t_lo, t_hi = t_range()
    f = K.Fig(1000, 770)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # 굴대 자른 모습
    title(190, 66, "드릴 굴대 자른 모습 (1개, 왼쪽이 뒤판 쪽)")
    sc = 5.0
    f.at(190 - sc * Z_TIP / 2, 250, sc)
    sec = axial_section(spindle_local())
    g = affinity.affine_transform(sec, [0, 1, 1, 0, 0, 0])          # (x, z) → (z, x)
    f.printed(g, 0.95)
    f.dimension(0, -R_FL - 4, Z_TIP, -R_FL - 4, f"{Z_TIP:g}", off=(0, 14))
    f.dimension(ZS + 0.5, -R_BODY, ZS + 0.5, R_BODY, f"{2 * R_BODY:g}", off=(16, 4))
    f.label(Z_BF0 + 1, R_FL, Z_BF0 - 6, R_FL + 16, f"턱 지름 {2 * R_FL:g}", "end", "s")
    f.label(ZS, R_BODY + 0.5, ZS + 6, R_FL + 12, f"실패 홈 폭 {GW:g}, 깊이 {R_FL - R_BODY:g}", "start", "s")
    f.label(4, R_HUB, 0, R_FL + 6, f"뒤 통 지름 {2 * R_HUB:g}", "start", "s")
    f.label(Z_TIP - 2, 0, Z_TIP - 4, -R_FL - 14, f"납작 날 두께 {BIT_T:g}", "start", "s")
    f.label(10, R_BORE - 0.3, 2, -R_FL - 14, f"꼬치 구멍 지름 {K.TURN_D:g}", "start", "s")
    # 활(뽑는 모양)
    title(650, 66, "활 위에서 (1개, 뽑는 모양: 끈을 매면 더 휘어요)")
    sc2 = 3.4
    f.at(470, 300, sc2)
    s0 = bow_shape(0.0)
    sh0 = bow_front_local(0.0)
    f.printed(sh0, 0.95, "hp2")
    sd = bow_front_local(T_D)
    f.path(sd, "none", "#64748b", 1.0, 1.0, "4 3")
    f.line(0, 0, s0["c"], 0, "dim", extra=' stroke-dasharray="2 3"')
    f.dimension(0, -12, s0["c"], -12, f"걸이 사이 {s0['c']:.1f}(끈을 걸면 {M_CHORD:.0f})", off=(0, 14))
    f.label(s0["c"] / 2, s0["sag"] + T_LIMB / 2, s0["c"] / 2 + 10, s0["sag"] + 14, f"휜 깊이 {s0['sag']:.1f}(매면 {M_SAG:g})", "start", "s")
    tp, td = _tooth_frame(0.0)
    L_T = tooth_len()
    f.label(tp[0] + td[0] * L_T, tp[1] + td[1] * L_T, -12, 30, f"재는 혀(길이 {L_T:.1f}, 높이 {B_T:g})", "start", "s")
    f.label(-W_H, 0, -22, 22, f"손잡이 {H_LEN:g}", "end", "s")
    f.label(s0["c"] + PK_OFF, R_PK, s0["c"] - 20, 24, f"끈 걸이: 홈 너비 {SLOT_W:g}, 매듭 자리 지름 {2 * R_PK:g}", "start", "s")
    f.text(s0["c"] / 2 - 20, -33, f"활대 두께 {T_LIMB:g}, 높이 끝 쪽 {B_END:g} 가운데 {B_MID:g}(점선 = 끈을 건 모양)", "s")
    # 끈 당김 표
    y0 = 455
    title(500, y0, "끈 당김과 활의 휨(혀로 재요 — 눈어림 오차까지)")
    rows_t = [("혀 끝과 끈", f"{GAUGE:g} mm 밀려 굽음", "딱 닿음(설계)", f"{GAUGE:g} mm 틈"),
              ("끈 당김(뉴턴)", f"{t_lo:.2f}", f"{T_D:.2f}", f"{t_hi:.2f}"),
              ("두 걸이 사이(mm)", f"{bow_shape(t_lo)['c']:.1f}", f"{bow_shape(T_D)['c']:.1f}", f"{bow_shape(t_hi)['c']:.1f}"),
              ("활대 응력(메가파스칼)", f"{bow_shape(t_lo)['sigma']:.1f}", f"{bow_shape(T_D)['sigma']:.1f}", f"{bow_shape(t_hi)['sigma']:.1f}")]
    for i, r in enumerate(rows_t):
        for j, c in enumerate(r):
            f.text(260 + 170 * j, y0 + 30 + 22 * i, c, "s", "middle" if j else "start", px=True)
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_LEN} mm 1개({HOLE_AX}, 드릴 굴대 축)",
             "멈춤 고리: 2 mm 1개(날 앞). 더 살 것: 끈(지름 1.5 mm 면실) " + f"{CUT_CM} cm 1줄.",
             "뽑을 부품: 드릴 굴대(뒤 통 끝을 바닥에 세워), 활(눕혀서, 채움 100%) 각 1개. 둘 다 서포트 없이 뽑아요.",
             f"끈은 두 걸이 사이 {M_CHORD:.0f} mm + 실패 한 바퀴 {2 * math.pi * R_EFF:.0f} mm 에 매듭 여유를 더해 {CUT_CM} cm 로 잘라요."]
    for i, ln in enumerate(rows_):
        f.text(30, 670 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def bow_front_local(T):
    """활 좌표에서 본 모양(2D)"""
    r = [[1, 0, 0, 0], [0, 1, 0, 0]]
    g = bow_front(T, 0.0)
    rows_ = bow_place(0.0)
    g = affinity.translate(g, -rows_[0][3], -rows_[1][3])
    # 조립 → 활 좌표: 회전을 되돌림
    return affinity.affine_transform(g, [U[0], U[1], NV[0], NV[1], 0, 0])


def draw_steps():
    S = statics()
    sp = spindle_front(20.0)
    bw = bow_front(T_D, 0.0)
    ring_f = Point(CX, CY).buffer(K.RING_OD / 2, 32).difference(Point(CX, CY).buffer(K.RING_D / 2, 16))
    low, up = string_front(T_D, 0.0)
    A, B = knot_pts(T_D, 0.0)
    loop = Point(CX, CY).buffer(R_EFF + ROPE_R, 48).difference(Point(CX, CY).buffer(R_EFF - ROPE_R, 48))
    str_low = LineString(low).buffer(ROPE_R + 0.3)
    str_all = unary_union([str_low, LineString(up).buffer(ROPE_R + 0.3), loop])
    T = STEP_TEXT
    steps = [
        dict(cap=T[1], sk=[HOLE_AX], stack=[("뒤로 2", 2.0, "gap"), ("뒤판", K.BOARD_T, "board"), ("앞으로 나옴", Z_SK1, "gap")],
             stack_title=f"꼬치 옆모습({SK_LEN} mm, 왼쪽이 뒤)"),
        dict(cap=T[2], new=[sp], sk_old=[HOLE_AX],
             stack=[("뒤판", K.BOARD_T, "board"), ("드릴 굴대", Z_TIP, "new"), ("", PLAY + RING_T + 5.0, "gap")],
             stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=T[3], new=[ring_f], old=[sp], sk_old=[HOLE_AX],
             stack=[("뒤판", K.BOARD_T, "board"), ("드릴 굴대", Z_TIP, "old"), ("", PLAY, "gap"), ("고리", RING_T, "ring"), ("5", 5.0, "gap")],
             stack_title="꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=T[4], new=[bw, LineString([(A[0], A[1]), (A[0] + U[0] * 12, A[1] + U[1] * 12)]).buffer(1.0)], old=[sp]),
        dict(cap=T[5], new=[str_low.union(loop)], old=[sp, bw], spin=[(CX, CY, R_FL + 5, 140, -200)]),
        dict(cap=T[6], new=[LineString(up).buffer(ROPE_R + 0.3)], old=[sp, bw, str_low.union(loop)]),
        dict(cap=T[7], old=[sp, bw, str_all],
             arrows=[(A[0] - U[0] * 30 + NV[0] * 20, A[1] - U[1] * 30 + NV[1] * 20, A[0] + NV[0] * 20, A[1] + NV[1] * 20)],
             spin=[(CX, CY, R_FL + 5, 200, 100)]),
        dict(cap=T[8], old=[sp, bw, str_low.union(loop)], new=[Point(B[0] + U[0] * PK_OFF, B[1] + U[1] * PK_OFF).buffer(R_PK + 0.5)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("B", "T"), rows=(1, 15), turn=0, per_row=4, pw=240,
                        note=["주황 빗금 = 이번에 끼우는 부품·끈, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    S = statics()
    T = T_D
    low, wrap, up = string_paths(T, 0.0)
    A, B = knot_pts(T, 0.0)
    za = ZS - PW / 2
    zk = Z_BOW0 + PK_FL + 1.9                                       # 우묵한 자리에 들어앉은 매듭(지름 3.8 공)
    PA = (A[0] - U[0] * PK_OFF, A[1] - U[1] * PK_OFF)
    PB = (B[0] + U[0] * PK_OFF, B[1] + U[1] * PK_OFF)
    tail_a = tube([(PA[0], PA[1], zk), (PA[0] + U[0] * (R_PK + 0.5), PA[1] + U[1] * (R_PK + 0.5), za), low[0]], ROPE_R)
    lowtube = tube(low, ROPE_R) + tail_a + mf.Manifold.sphere(1.9, 24).translate((PA[0], PA[1], zk))
    zb = ZS + PW / 2
    tail_b = tube([up[-1], (PB[0] - U[0] * (R_PK + 0.5), PB[1] - U[1] * (R_PK + 0.5), zb), (PB[0], PB[1], zk)], ROPE_R) + mf.Manifold.sphere(1.9, 24).translate((PB[0], PB[1], zk))
    lab = f"끈(지름 1.5 mm 면실) {CUT_CM} cm"
    return dict(
        turn=0,
        view=dict(az=35, el=30, zoom=1.7),
        steps=[
            dict(text=STEP_TEXT[0], add=[]),
            dict(text=STEP_TEXT[1], add=[dict(kind="skewer", len=SK_LEN, at=HOLE_AX, solid=S["skewer"])]),
            dict(text=STEP_TEXT[2], add=[dict(kind="print", file="124-spindle.stl", solid=spindle_asm(20.0))]),
            dict(text=STEP_TEXT[3], add=[dict(kind="ring", t=2, solid=S["ring"])]),
            dict(text=STEP_TEXT[4], add=[dict(kind="print", file="124-bow.stl", solid=bow_asm(T, 0.0)),
                                         dict(kind="buy", label=lab, solid=lowtube)]),
            dict(text=STEP_TEXT[5], add=[dict(kind="buy", label=lab, solid=tube(wrap, ROPE_R))]),
            dict(text=STEP_TEXT[6], add=[dict(kind="buy", label=lab, solid=tube(up, ROPE_R) + tail_b)]),
            dict(text=STEP_TEXT[7], add=[]),
            dict(text=STEP_TEXT[8], add=[]),
        ])
