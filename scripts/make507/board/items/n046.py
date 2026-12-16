# 046 퓨지 체인과 태엽통 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m046.ts, 설계표 docs/mm507-sheets/046.md 를 참고.
# 태엽(여기서는 고무줄)이 풀리면 힘이 약해져요. 끈이 퓨지(나선 홈이 파인 원뿔)의 반지름이 다른 곳에 걸려 그 약해짐을 메워요:
#   고무줄 힘이 클 때(많이 감았을 때) 끈은 퓨지의 작은 반지름에, 힘이 약할 때(다 풀렸을 때) 큰 반지름에 걸려요.
#   그래서 퓨지를 돌리는 힘(돌림힘 = 끈 당김 × 반지름)이 거의 일정해요.
# 구성: 태엽통(G10) = 끈을 감는 큰 북 + 앞쪽의 작은 고무줄 감개 + 고무줄 걸이 핀 + 뒤쪽 멈춤 턱(한 몸).
#       고무줄은 걸이 핀에서 감개를 조금 감고 B1 걸이 기둥으로 가요. 태엽통이 돌면 고무줄이 감개에 감기며 늘어나요.
#       퓨지(O10) = 나선 홈 2바퀴 + 앞쪽 손잡이 팔(한 몸). 끈은 퓨지 앞면 구멍에 매듭 → 나선 홈 → 위쪽으로 건너가 → 태엽통 북 → 북 구멍에 매듭.
#       멈춤 꼬치(C10)가 태엽통 뒤쪽 멈춤 턱을 막아, 다 풀린 곳과 다 감긴 곳에서 멈춰요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 각(라디안)은 앞에서 보아 반시계가 +. 태엽통·퓨지는 감을 때 앞에서 보아 시계 방향으로 돌아요(같은 방향: 열린 벨트 꼴).
import math
import os
from functools import lru_cache

import manifold3d as mf
import numpy as np
import trimesh
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 46
NAME = "퓨지 체인과 태엽통"
MODEL = "m046"

DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 자리(구멍) ═════════════════
HOLE_B = "G10"                   # 태엽통 축 (−40, 110)   모델 (−42.5, ·)
HOLE_F = "O10"                   # 퓨지 축 (40, 110)      모델 (42.5, ·)
HOLE_A = "B1"                    # 고무줄 걸이 기둥 (−90, 20)
HOLE_S = "C10"                   # 멈춤 꼬치 (−80, 110)
XB, YB = K.hole(HOLE_B)
XF, YF = K.hole(HOLE_F)
XA, YA = K.hole(HOLE_A)
XS, YS = K.hole(HOLE_S)
D_AX = XF - XB                   # 두 축 사이 80
MODEL_XB, MODEL_XF = -0.85 * K.UNIT, 0.85 * K.UNIT

# ═════════════════ 끈·고무줄 ═════════════════
ROPE_D = 1.5                     # 끈 지름(면실 1.5 mm 안팎)
BAND_T = 1.5                     # 고무줄 두께(감개 위에서)
R_S = 7.0                        # 감개 위 고무줄 가운데 반지름
R_C = R_S - BAND_T / 2           # 감개 바닥 반지름 6.25
L_PRE = 52.0                     # 다 풀렸을 때 고무줄이 늘어나 있는 길이(설계값)
W0 = 12.0 * DEG                  # 다 풀렸을 때 고무줄이 감개에 감긴 각
R_PIN = 10.5                     # 고무줄 걸이 핀 가운데 반지름
PIN_R = 2.0                      # 핀 반지름(Ø4)

# ═════════════════ 퓨지 ═════════════════
R_MAX = 12.0                     # 끈 가운데 반지름(다 풀린 쪽 = 넓은 쪽)
TURNS = 2                        # 쓰는 나선 바퀴 수(손잡이 2바퀴)
PSI_U = TURNS * TAU              # 감는 각(퓨지 회전)
P_F = 6.5                        # 나선 피치(한 바퀴에 앞뒤로 옮겨 가는 거리)
GW = 2.2                         # 홈 바닥 폭
DG = 2.15                        # 홈 깊이(땅 바깥 − 홈 바닥) = P_F/2 − GW/2: 45° 비탈이 단면 끝에서 끝나요
PSI_TIE = -1.0                   # 끈 매는 구멍 자리(쓰는 구간 시작보다 1 rad 앞)
PSI_0 = PSI_TIE - 0.3 - TAU * (0.5 + GW / (2 * P_F))   # 나선 시작(밑판에 묻히는 부분)
PSI_1 = PSI_U + 0.8              # 나선 끝(멈춤 턱 여유)
H_BASE = P_F + 1.0               # 밑판(손잡이 쪽) 높이 7.5
R_IN = 2.0                       # 나선 단면 안쪽(꼬치 구멍에 깎임)
R_HUB_TOP = 6.0                  # 뒤쪽 끝 축통 반지름
KNOB_R = 20.0                    # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 이상)
ARM_W = 11.0
H_ARM = 7.0                      # 손잡이 팔 두께(앞뒤)
HANDLE_LEN = 35
TIE_R = 1.0                      # 끈 매는 구멍 반지름(Ø2)

# ═════════════════ 태엽통 ═════════════════
R_B = 31.0                       # 북 위 끈 가운데 반지름
R_DF = R_B - ROPE_D / 2          # 북 바닥 30.25
R_FD = R_DF + 3.0                # 북 테 33.25
RING_IN = R_DF - 3.25            # 북 테 안쪽(창 바깥) 27
WEB_R = 15.0                     # 가운데 판(핀이 서는 곳)
N_SPOKE = 5
SPOKE_W = 4.0
W_D = 16.0                       # 북 폭(끈이 앉는 바닥)
CH_D = R_FD - R_DF               # 북 앞 테 아래 45° 비탈 3
FL_T = 2.0                       # 테 평평한 두께
W_S = 5.0                        # 고무줄 감개 폭
R_SF = R_C + 2.5                 # 감개 앞 테 반지름 8.75
LUG_R0, LUG_R1 = R_FD - 0.3, 41.0  # 멈춤 턱(뒤쪽 바깥 고리 조각)
LUG_H = 7.5
STOP_LO = -3.0 * DEG             # 다 풀린 쪽 멈춤(태엽통 각)
STOP_MARGIN = 5.0 * DEG          # 다 감긴 쪽 멈춤 여유

# ═════════════════ 걸이 기둥 ═════════════════
POST_FOOT_R = 7.0
POST_SEAT_R = 5.0
POST_LIP_R = 7.0

RING_T = 2.0
GAP = 0.5
Z_F_BACK = 2.5                   # 퓨지 뒤끝(뒤 고리 2 + 0.5)
Z_B_BACK = RING_T + GAP          # 태엽통 뒷면 2.5


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def rev(pts, seg=144):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def radial_hole(ang, r0, r1, zc, rad):
    """판 평면 안에서 각 ang(라디안) 방향으로 r0 → r1 뚫는 눈물 구멍(뾰족한 끝이 +z, 가운데 높이 zc)"""
    t = (-math.sin(ang), math.cos(ang), 0.0)
    u = (math.cos(ang), math.sin(ang), 0.0)
    m = K.prism(teardrop(0.0, 0.0, rad), 0.0, r1 - r0)
    rows = [[t[i], (0.0, 0.0, 1.0)[i], u[i]] for i in range(3)]
    return m.transform([[rows[i][0], rows[i][1], rows[i][2], (r0 * u[i] + (0, 0, zc)[i])] for i in range(3)])


def ring_at(x, y, z0, t=RING_T):
    return cyl_z(x, y, z0, z0 + t, K.RING_OD / 2) - cyl_z(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2)


def seg_dist(p, a, b):
    ax, ay = b[0] - a[0], b[1] - a[1]
    t = max(0.0, min(1.0, ((p[0] - a[0]) * ax + (p[1] - a[1]) * ay) / (ax * ax + ay * ay)))
    return math.hypot(p[0] - a[0] - t * ax, p[1] - a[1] - t * ay)


def seg_seg(a, b, c, d, n=60):
    return min(min(seg_dist((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n), c, d) for i in range(n + 1)),
               min(seg_dist((c[0] + (d[0] - c[0]) * i / n, c[1] + (d[1] - c[1]) * i / n), a, b) for i in range(n + 1)))


# ═════════════════ 끈이 건너가는 곳(두 바퀴 위쪽 바깥 접선) ═════════════════
def tangent_n(r_f):
    """태엽통(왼쪽, 반지름 R_B)과 퓨지(오른쪽, 반지름 r_f)의 위쪽 바깥 접선: 두 접점이 같은 방향 n"""
    nx = (R_B - r_f) / D_AX
    return nx, math.sqrt(1 - nx * nx)


def alpha_t(r_f):
    nx, ny = tangent_n(r_f)
    return math.atan2(ny, nx)


def span_len(r_f):
    return math.sqrt(D_AX ** 2 - (R_B - r_f) ** 2)


# ═════════════════ 퓨지 반지름 곡선(돌림힘이 일정하게) ═════════════════
# 고무줄 힘 F = k × (L_PRE + R_S × 태엽통 각)  (가정: 늘어난 길이에 비례)
# 끈 당김 = F × R_S / R_B,  퓨지 돌림힘 = 끈 당김 × 끈이 걸린 퓨지 반지름 r_f.
# r_f × F 가 일정하도록 r_f 를 정해요. 끈 길이·접점 이동까지 넣어 되풀이 계산으로 맞춰요.
NG = 720
PSI_G = np.linspace(0.0, PSI_1 + 0.3, NG + 1)


def _sim(r_tab):
    """r_tab(끈이 걸린 퓨지 반지름 표, PSI_G 위) → (회전 rho, 태엽통 각 theta, 퓨지 쪽 끈 길이 Lf)"""
    dpsi = PSI_G[1] - PSI_G[0]
    dr = np.gradient(r_tab, dpsi)
    ds = np.sqrt(r_tab ** 2 + dr ** 2 + (P_F / TAU) ** 2)
    lf = np.concatenate([[0.0], np.cumsum((ds[1:] + ds[:-1]) / 2 * dpsi)])
    lf = lf + (0.0 - PSI_TIE) * math.sqrt(R_MAX ** 2 + (P_F / TAU) ** 2)    # 매는 구멍 ~ 0 사이(반지름 R_MAX)
    at = np.array([alpha_t(r) for r in r_tab])
    sp = np.array([span_len(r) for r in r_tab])
    rho = PSI_G + at[0] - at
    theta = (at[0] - at) + (lf + sp - lf[0] - sp[0]) / R_B
    return rho, theta, lf


@lru_cache(None)
def profile():
    """돌림힘이 일정하도록 맞춘 퓨지 반지름 표(PSI_G 위)"""
    a = R_S / R_B
    C = R_MAX * L_PRE
    r = C / np.sqrt(L_PRE ** 2 + 2 * a * C * PSI_G)
    for _ in range(12):
        _, theta, _ = _sim(r)
        r = R_MAX * L_PRE / (L_PRE + R_S * theta)
    return r


def r_f(psi):
    """홈 자리 psi 에서 끈 가운데 반지름(psi 0 = 다 풀린 쪽)"""
    if psi <= 0.0:
        return R_MAX
    return float(np.interp(psi, PSI_G, profile()))


def r_fl(psi):
    return r_f(psi) - ROPE_D / 2


@lru_cache(None)
def motion():
    """퓨지 회전 rho 표 → (rho, psi_d, theta)"""
    r = profile()
    rho, theta, _ = _sim(r)
    return rho, PSI_G, theta


def state(rho):
    """퓨지가 감긴 각 rho → (끈이 떠나는 홈 자리 psi_d, 태엽통 각 theta, r_f, 고무줄 늘어난 길이, 돌림힘(k=1))"""
    rr, pg, th = motion()
    psi_d = float(np.interp(rho, rr, pg))
    theta = float(np.interp(rho, rr, th))
    rf = r_f(psi_d)
    stretch = L_PRE + R_S * theta
    return psi_d, theta, rf, stretch, stretch * R_S / R_B * rf


THETA_MAX = state(PSI_U)[1]                  # 다 감았을 때 태엽통 각
STOP_HI = THETA_MAX + STOP_MARGIN            # 다 감긴 쪽 멈춤
ALPHA0 = alpha_t(R_MAX)                      # 퓨지 홈 psi 의 몸 각 = ALPHA0 + psi
R_LAND_MAX = R_MAX - ROPE_D / 2 + DG         # 가장 큰 땅 반지름 13.45
R_BASE = R_LAND_MAX + 2.0

# 퓨지 높이(뽑는 자세: 손잡이 쪽 앞면이 바닥 z' = 0, 뒤로 갈수록 z' 가 커짐)
ZG0 = H_BASE - P_F / 2 - P_F * PSI_0 / TAU  # z'_g(psi) = ZG0 + P_F psi / TAU


def zg(psi):
    return ZG0 + P_F * psi / TAU


H_F = zg(PSI_1) + P_F / 2                    # 퓨지 높이
Z_FF = Z_F_BACK + H_F                        # 퓨지 앞면(조립 z)
H_BASE_TOP = zg(PSI_TIE) - GW / 2            # 밑판 윗면 = 끈 매는 자리의 턱 높이(구멍 둘레가 밑판 속에 있게)


def z_rope(psi):
    """홈 자리 psi 의 끈 높이(조립 z)"""
    return Z_FF - zg(psi)


# 태엽통 앞뒤: 북 가운데 = 퓨지에서 끈이 오가는 범위의 가운데
PSI_D_HI = float(np.interp(STOP_HI, motion()[2], motion()[1]))   # 다 감긴 쪽 멈춤에서 끈이 떠나는 홈 자리
Z_LANE = (z_rope(0.0) + z_rope(PSI_D_HI)) / 2
T_B = Z_LANE - Z_B_BACK - W_D / 2            # 북 뒤 테 두께
ZB_D0 = T_B                                  # 북 바닥 시작(태엽통 몸 z)
ZB_D1 = T_B + W_D
ZB_F1 = ZB_D1 + CH_D + FL_T                  # 북 앞 테 앞면 = 감개 시작
ZB_S1 = ZB_F1 + W_S
ZB_TOP = ZB_S1 + (R_SF - R_C) + FL_T         # 태엽통 앞면
Z_BAND = Z_B_BACK + ZB_F1 + 2.6              # 고무줄 가운데 높이(조립 z)

# 꼬치 길이(5 mm 단위)
def _len5(front):
    return int(math.ceil((K.BOARD_T + front) / 5.0) * 5)


Z_RB_F = Z_B_BACK + ZB_TOP + GAP             # 태엽통 앞 고리 뒷면
SK_B = _len5(Z_RB_F + RING_T + 1.0)
Z_RF_F = Z_FF + GAP                          # 퓨지 앞 고리 뒷면
SK_F = _len5(Z_RF_F + RING_T + 1.0)
POST_SEAT = (Z_BAND - 3.0, Z_BAND + 3.0)     # 기둥 고무줄 자리
POST_H = POST_SEAT[1] + (POST_LIP_R - POST_SEAT_R) + 2.0
SK_A = int(math.floor((K.BOARD_T + POST_H - 1.0) / 5.0) * 5)   # 기둥 앞끝보다 안쪽까지(꼭 끼움)
SK_S = 15                                    # 멈춤 꼬치: 앞으로 9 mm
Z_HANDLE0 = Z_FF - H_ARM                     # 손잡이 꼬치 뒤끝(팔 뒷면과 같게)


# ═════════════════ 고무줄 길(앞에서 본 평면, 태엽통 가운데 원점) ═════════════════
def band_T():
    """고무줄이 감개를 떠나는 점 T 의 각(세상 각, 고정). 태엽통이 시계 방향으로 돌 때 감기는 쪽"""
    ax, ay = XA - XB, YA - YB
    d = math.hypot(ax, ay)
    base = math.atan2(ay, ax)
    off = math.acos(R_S / d)
    for s in (1, -1):
        tau = base + s * off
        tx, ty = R_S * math.cos(tau), R_S * math.sin(tau)
        ux, uy = (ax - tx), (ay - ty)
        vx, vy = ty, -tx                       # 시계 방향으로 돌 때 표면 속도
        if vx * ux + vy * uy < 0:              # 걸이에서 멀어지는 쪽 = 감김
            return tau
    raise RuntimeError("band tangent")


TAU_T = band_T()
F_PIN = math.acos(R_S / R_PIN)
LAM_PIN = TAU_T - W0 - F_PIN                 # 핀의 몸 각(태엽통 각 0 일 때)


def band_path(theta):
    """태엽통 각 theta 에서 고무줄 가운데 선(세상 평면, 태엽통 가운데 원점): [걸이, T, ...감긴 호..., T2, 핀]"""
    tx, ty = R_S * math.cos(TAU_T), R_S * math.sin(TAU_T)
    wrap = W0 + theta
    n = max(2, int(wrap / (4 * DEG)))
    arc = [(R_S * math.cos(TAU_T - wrap * i / n), R_S * math.sin(TAU_T - wrap * i / n)) for i in range(n + 1)]
    pa = LAM_PIN - theta
    pin = (R_PIN * math.cos(pa), R_PIN * math.sin(pa))
    return [(XA - XB, YA - YB)] + arc + [pin]


def band_len(theta):
    pts = band_path(theta)
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


L0_BAND = band_len(0.0) - L_PRE              # 고무줄 원래(접은) 길이


# ═════════════════ 태엽통 몸 각(끈 매는 구멍·바퀴살) ═════════════════
WB_MIN = 35.0 * DEG                          # 다 감았을 때 북에 남는 끈 각
LAM_TIE = WB_MIN + alpha_t(state(PSI_U)[2]) + THETA_MAX   # 북 끈 구멍의 몸 각
WRAP_B0 = LAM_TIE - ALPHA0                   # 다 풀렸을 때 북에 감긴 끈 각
SPOKE0 = LAM_TIE + math.pi / N_SPOKE         # 끈 구멍이 창 한가운데
GAM_S = math.atan2(YS - YB, XS - XB)         # 멈춤 꼬치 각
R_STOP = math.hypot(XS - XB, YS - YB)
DEL_S = math.asin((K.SKEWER_D / 2 + 0.3) / R_STOP)
LUG_B = GAM_S - DEL_S + STOP_LO              # 멈춤 턱 반시계 쪽 끝(다 풀린 쪽에서 꼬치에 닿음)
LUG_A = GAM_S - TAU + DEL_S + STOP_HI        # 멈춤 턱 시계 쪽 끝(다 감긴 쪽에서 닿음)


# ═════════════════ 퓨지(나선 홈 + 밑판 + 손잡이 팔, 한 몸) ═════════════════
# 뽑는 자세: 손잡이 팔이 있는 앞면(넓은 쪽)이 바닥 z' = 0, 좁은 쪽이 위. 홈 단면(축을 지나는 면):
#   아래 벽(넓은 쪽) = 평평한 턱, 위 벽(좁은 쪽) = 45° 비탈 → 받침 없이 뽑혀요. 위로 갈수록 좁아져요.
ARM_ANG_A = ALPHA0 + PSI_TIE + math.pi        # 조립 자세(퓨지 각 0)에서 손잡이 팔 각: 끈 구멍 반대쪽


def _section(psi):
    """홈 자리 psi 의 단면(뽑는 자세 3D 점 7개). 단면은 홈 가운데 높이 ±P_F/2"""
    ph = -(ALPHA0 + psi)                       # 뽑는 자세는 앞뒤가 뒤집혀 각이 거울
    zc = zg(psi)
    rfl = r_fl(psi)
    r_lo = r_fl(psi - TAU) + DG
    r_up = rfl + DG
    e = 0.03                                   # 이웃 바퀴 단면과 살짝 겹쳐 붙게
    pts = [(R_IN, -P_F / 2 - e), (r_lo, -P_F / 2 - e), (r_lo, -GW / 2), (rfl, -GW / 2), (rfl, GW / 2), (r_up, P_F / 2), (R_IN, P_F / 2 + e)]
    c, s = math.cos(ph), math.sin(ph)
    return [(r * c, r * s, zc + dz) for r, dz in pts]


_CAP = [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 6), (4, 5, 6)]


def _sweep(psi_a, psi_b, n):
    verts, tris = [], []
    for i in range(n + 1):
        verts += _section(psi_a + (psi_b - psi_a) * i / n)
    m = 7
    for i in range(n):
        a, b = i * m, (i + 1) * m
        for k in range(m):
            k2 = (k + 1) % m
            tris += [(a + k, b + k, b + k2), (a + k, b + k2, a + k2)]
    tris += [tuple(t) for t in _CAP]
    last = n * m
    tris += [(last + t[2], last + t[1], last + t[0]) for t in _CAP]
    v = np.array(verts, dtype=np.float32)
    t = np.array(tris, dtype=np.uint32)
    man = mf.Manifold(mf.Mesh(vert_properties=v, tri_verts=t))
    if man.is_empty() or man.volume() <= 0:
        man = mf.Manifold(mf.Mesh(vert_properties=v, tri_verts=t[:, ::-1].copy()))
    return man


@lru_cache(None)
def helix_print():
    n_p = int(math.ceil((PSI_1 - PSI_0) / math.pi))
    edges = [PSI_0 + (PSI_1 - PSI_0) * i / n_p for i in range(n_p + 1)]
    parts = [_sweep(a - (0.004 if i else 0.0), b, 64) for i, (a, b) in enumerate(zip(edges, edges[1:]))]
    return mf.Manifold.batch_boolean(parts, mf.OpType.Add)


def arm2d():
    a = -ARM_ANG_A                              # 뽑는 자세의 각
    kx, ky = KNOB_R * math.cos(a), KNOB_R * math.sin(a)
    return LineString([(0, 0), (kx, ky)]).buffer(ARM_W / 2, 48), (kx, ky)


@lru_cache(None)
def fusee_print():
    m = helix_print()
    m = m + K.prism(circ(R_BASE, 128), 0.0, H_BASE_TOP)
    arm, (kx, ky) = arm2d()
    m = m + K.prism(arm, 0.0, H_ARM)
    z_lo_top = zg(PSI_1 - TAU) + P_F / 2
    m = m + K.prism(circ(R_HUB_TOP, 64), z_lo_top - 1.0, H_F)
    m = m - K.prism(K.turn_hole(), -1.0, H_F + 1.0)
    m = m - K.prism(K.fit_hole(kx, ky), -1.0, H_ARM + 1.0)
    pt = -(ALPHA0 + PSI_TIE)
    tx, ty = r_f(PSI_TIE) * math.cos(pt), r_f(PSI_TIE) * math.sin(pt)
    m = m - K.prism(circ(TIE_R, 32, tx, ty), -1.0, H_BASE_TOP + 0.4)
    return m


def fusee_asm(rho=0.0):
    """퓨지가 감긴 각 rho(앞에서 보아 시계 방향으로 rho 돈 자세)"""
    return fusee_print().rotate((180, 0, 0)).translate((0, 0, Z_FF)).rotate((0, 0, -rho / DEG)).translate((XF, YF, 0))


def knob_xy(rho=0.0):
    a = ARM_ANG_A - rho
    return XF + KNOB_R * math.cos(a), YF + KNOB_R * math.sin(a)


def handle_asm(rho=0.0):
    x, y = knob_xy(rho)
    return cyl_z(x, y, Z_HANDLE0, Z_HANDLE0 + HANDLE_LEN, K.SKEWER_D / 2, 32)


# ═════════════════ 태엽통(북 + 고무줄 감개 + 걸이 핀 + 멈춤 턱, 한 몸) ═════════════════
# 뽑는 자세 = 조립 자세 그대로(뒷면이 바닥). 북 앞 테와 감개 앞 테의 아랫면은 45° 비탈이라 받침이 필요 없어요.
def barrel_profile():
    return [(0.0, 0.0), (R_FD, 0.0), (R_FD, T_B), (R_DF, T_B), (R_DF, ZB_D1), (R_FD, ZB_D1 + CH_D), (R_FD, ZB_F1),
            (R_C, ZB_F1), (R_C, ZB_S1), (R_SF, ZB_S1 + (R_SF - R_C)), (R_SF, ZB_TOP), (0.0, ZB_TOP)]


def spokes2d():
    return unary_union([affinity.rotate(box(0, -SPOKE_W / 2, RING_IN + 1, SPOKE_W / 2), (SPOKE0 + TAU / N_SPOKE * k) / DEG, (0, 0))
                        for k in range(N_SPOKE)])


def windows2d():
    return circ(RING_IN, 160).difference(circ(WEB_R, 96)).difference(spokes2d())


def lug2d():
    n = 60
    a0, a1 = LUG_A, LUG_B
    outer = [(LUG_R1 * math.cos(a0 + (a1 - a0) * i / n), LUG_R1 * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    inner = [(LUG_R0 * math.cos(a1 - (a1 - a0) * i / n), LUG_R0 * math.sin(a1 - (a1 - a0) * i / n)) for i in range(n + 1)]
    return Polygon(outer + inner)


def pin_xy():
    return R_PIN * math.cos(LAM_PIN), R_PIN * math.sin(LAM_PIN)


@lru_cache(None)
def barrel_print():
    m = rev(barrel_profile(), 192)
    m = m - K.prism(windows2d(), -1.0, ZB_F1 + 1.0)
    m = m + K.prism(lug2d(), 0.0, LUG_H)
    px, py = pin_xy()
    m = m + K.prism(circ(PIN_R, 32, px, py), ZB_F1 - 0.3, ZB_S1 + 1.5)
    m = m - radial_hole(LAM_TIE, RING_IN - 1.0, R_DF + 1.0, (ZB_D0 + ZB_D1) / 2, 1.0)
    return m - K.prism(K.turn_hole(), -1.0, ZB_TOP + 1.0)


def barrel_asm(theta=0.0):
    """태엽통 각 theta(앞에서 보아 시계 방향으로 theta 돈 자세, 0 = 다 풀림)"""
    return barrel_print().rotate((0, 0, -theta / DEG)).translate((XB, YB, Z_B_BACK))


# ═════════════════ 고무줄 걸이 기둥 ═════════════════
def post_profile():
    s0, s1 = POST_SEAT
    return [(0.0, 0.0), (POST_FOOT_R, 0.0), (POST_FOOT_R, s0), (POST_SEAT_R, s0), (POST_SEAT_R, s1),
            (POST_LIP_R, s1 + (POST_LIP_R - POST_SEAT_R)), (POST_LIP_R, POST_H), (0.0, POST_H)]


@lru_cache(None)
def post_print():
    return rev(post_profile(), 96) - K.prism(K.fit_hole(), -1.0, POST_H + 1.0)


def post_asm():
    return post_print().translate((XA, YA, 0.0))


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="046-fusee.stl", label="퓨지(나선 홈이 파인 원뿔) + 손잡이 팔(한 몸)", count=1, make=fusee_print,
         pose="손잡이 팔이 있는 넓은 면을 바닥에 놓고 뽑아요. 위로 갈수록 좁아지고 홈 윗벽이 45도 비탈이라 받침이 필요 없어요"),
    dict(file="046-barrel.stl", label="태엽통(북 + 고무줄 감개 + 걸이 핀 + 멈춤 턱, 한 몸)", count=1, make=barrel_print,
         pose="멈춤 턱이 있는 뒷면(북 쪽)을 바닥에 놓고 뽑아요. 테 아랫면이 45도 비탈이라 받침이 필요 없어요. 끈 구멍은 눈물 모양"),
    dict(file="046-post.stl", label="고무줄 걸이 기둥", count=1, make=post_print,
         pose="굵은 발을 바닥에 놓고 세워 뽑아요. 위 턱 아랫면이 45도 비탈이라 받침이 필요 없어요"),
]
SKEWERS = [
    dict(len=SK_B, count=1, use="태엽통 축(뒤와 앞에 멈춤 고리 하나씩)", at=[HOLE_B]),
    dict(len=SK_F, count=1, use="퓨지 축(뒤와 앞에 멈춤 고리 하나씩)", at=[HOLE_F]),
    dict(len=SK_A, count=1, use="고무줄 걸이 기둥 축", at=[HOLE_A]),
    dict(len=SK_S, count=1, use="멈춤 꼬치(태엽통 멈춤 턱을 막아요)", at=[HOLE_S]),
    dict(len=HANDLE_LEN, count=1, use="퓨지 손잡이(손잡이 팔 끝 구멍에 앞에서 꽂아요)", at=["손잡이 팔 끝"]),
]
RINGS = {2: 4}


# ═════════════════ 끈·고무줄 길이 ═════════════════
HOLE_LEN_F = zg(PSI_TIE) - GW / 2                    # 퓨지 앞면 → 홈(끈 매는 구멍 길이)
ROPE_ON_F0 = (0.0 - PSI_TIE) * math.hypot(R_MAX, P_F / TAU)
ROPE_PATH = HOLE_LEN_F + ROPE_ON_F0 + span_len(R_MAX) + R_B * WRAP_B0 + (R_DF - RING_IN)
KNOT = 40.0                                          # 매듭 하나에 쓰는 여유
ROPE_CUT = int(math.ceil((ROPE_PATH + 2 * KNOT) / 50.0) * 50)
BAND_FOLD = int(round(L0_BAND / 5.0) * 5)            # 고무줄 접은 길이(사는 것)

BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", f"{ROPE_CUT // 10} cm 1줄"),
       (f"고무줄(반으로 접었을 때 길이 약 {BAND_FOLD // 10} cm, 굵기 1.5 mm 안팎의 노란 고무줄)", "1개(같은 것 1개 더 있으면 좋아요)")]


def _turns_txt(rad):
    return f"{rad / TAU:.2f}"


GUIDE = dict(
    principle="태엽은 많이 감을수록 세게 당기고, 풀릴수록 힘이 약해져요. 여기서는 고무줄이 태엽 노릇을 해요. "
              "태엽통은 끈을 감는 북(큰 원통)과 고무줄을 감는 감개(앞쪽의 작은 원통)가 한 몸인 통이에요. "
              "끈은 태엽통의 북에서 퓨지로 건너가 퓨지의 나선 홈에 감겨요. 퓨지는 넓은 쪽부터 좁은 쪽까지 홈이 빙글빙글 이어진 원뿔이에요. "
              "많이 감아서 고무줄이 셀 때는 끈이 퓨지의 가는 곳(작은 반지름)에 걸리고, 풀려서 고무줄이 약할 때는 굵은 곳(큰 반지름)에 걸려요. "
              "퓨지를 돌리는 힘(돌림힘)은 끈이 당기는 힘에 끈이 걸린 반지름을 곱한 만큼이에요. 세게 당길 때는 반지름이 작고 약하게 당길 때는 반지름이 커서, 돌림힘이 거의 늘 같아요. "
              "시계가 처음부터 끝까지 고르게 가게 하는 장치예요. "
              "퓨지 모양은 고무줄이 늘어난 길이만큼 세게 당긴다고 보고 계산해서 정했어요.",
    steps=[
        f"꼬치를 잘라요: {SK_B} mm 1개(태엽통), {SK_F} mm 1개(퓨지), {SK_A} mm 1개(걸이 기둥), {SK_S} mm 1개(멈춤 꼬치), {HANDLE_LEN} mm 1개(손잡이). 자른 끝은 사포로 다듬어요.",
        f"B1 구멍에 {SK_A} mm 꼬치를 뒤에서 꼭 끼워 끝이 뒤판 뒷면과 같게 하고, 고무줄 걸이 기둥(고무줄을 걸어 두는 기둥)을 굵은 발이 뒤판 쪽으로 가게 끝까지 밀어 넣어요. "
        f"C10 구멍에는 {SK_S} mm 멈춤 꼬치를 꽂아요(앞으로 {SK_S - K.BOARD_T:g} mm).",
        f"G10 구멍에 {SK_B} mm 꼬치를 끼우고 멈춤 고리 1개를 뒤판 앞면까지 밀어 넣어요. 고무줄 한쪽 끝의 둥근 부분을 태엽통 앞쪽의 걸이 핀(감개 옆에 선 작은 기둥)에 걸어요. "
        "태엽통을 북이 뒤판 쪽으로 가게 꼬치에 끼우되, 뒤쪽 멈춤 턱(북 뒤쪽에 튀어나온 조각)의 빈 곳에 멈춤 꼬치가 들어가게 돌려 끼워요. 앞에 멈춤 고리 1개로 막아요.",
        f"O10 구멍에 {SK_F} mm 꼬치를 끼우고 멈춤 고리 1개를 뒤판 앞면까지 밀어 넣어요. 퓨지를 손잡이 팔이 앞으로 오게(좁은 쪽이 뒤판 쪽) 끼우고 앞에 멈춤 고리 1개로 막아요. "
        f"손잡이 팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 꽂아 손잡이를 세워요.",
        "고무줄의 다른 쪽 끝의 둥근 부분을 당겨, 걸이 핀에서 감개의 위쪽을 조금 감아 돌린 뒤 B1 걸이 기둥의 홈에 걸어요. "
        "태엽통이 반시계 방향으로 돌아가 멈춤 턱이 멈춤 꼬치에 닿아 멈춰요. 이때가 다 풀린 모습이에요.",
        f"끈({ROPE_CUT // 10} cm)의 한쪽 끝을 퓨지 홈 쪽에서 앞면의 작은 구멍으로 꿰어 내고, 앞면에서 매듭을 지어요. "
        "끈을 퓨지의 가장 넓은 홈에 조금 감고 위쪽으로 태엽통 북까지 건너가요. 북 위쪽에서 왼쪽으로 감아 내려 북의 작은 구멍에 꿰어, 북 안쪽에 뚫린 큰 구멍(창) 안에서 매듭지어요. "
        "끈은 느슨하지 않게, 멈춤 턱이 꼬치에 닿아 있는 채로 매요.",
        f"손잡이를 앞에서 보아 시계 방향으로 천천히 {TURNS}바퀴 돌려 감아요. 끈이 태엽통에서 풀려 퓨지 홈의 가는 쪽으로 감기고, 고무줄은 감개에 감기며 늘어나요. "
        "손잡이를 잡은 채 힘을 느껴 보고, 놓으면 고무줄이 태엽통을 되돌려 끈이 퓨지를 거꾸로 돌려요.",
    ],
    ask=[
        f"다 감았을 때 고무줄은 다 풀렸을 때보다 약 {(L_PRE + R_S * THETA_MAX) / L_PRE:.1f}배 세게 당겨요. 그런데 손잡이를 잡고 있는 힘은 처음과 끝이 거의 같아요. 왜 그럴까요?",
        "퓨지 대신 굵기가 같은 원통에 끈을 감으면 손잡이를 잡는 힘은 어떻게 달라질까요? 고무줄을 더 짧은 것으로 바꾸면 퓨지가 여전히 힘을 고르게 할까요?",
    ],
    simplify=[
        "판화의 체인은 끈으로, 태엽통 속 태엽은 고무줄로 바꿨어요. 태엽통 바깥에 작은 감개를 붙여, 태엽통이 돌면 고무줄이 감개에 감기며 늘어나게 했어요. "
        "태엽이 감길수록 세지는 것과 같아요(고무줄 힘은 늘어난 길이에 비례한다고 보고 계산했어요).",
        f"3D 모델은 두 축이 세로로 서 있지만, 구멍판에서는 두 축이 뒤판에서 앞으로 나와요. 태엽통은 모델 자리에서 {abs(XB - MODEL_XB):.1f} mm, 퓨지는 {abs(XF - MODEL_XF):.1f} mm 옮겨 G10·O10 에 두었어요(두 축 사이 {D_AX:g} mm, 모델 85 mm).",
        f"퓨지의 나선 홈은 모델의 3.6바퀴 대신 {TURNS}바퀴예요. 끈이 걸리는 반지름은 {R_MAX:g} mm 에서 {r_f(PSI_U):.1f} mm 까지 줄어요(모델과 같은 약 1.5배 차이). "
        "홈은 판화의 계단처럼 한쪽이 평평한 턱이고, 뽑기 쉽게 다른 쪽은 비스듬한 벽이에요.",
        f"태엽통 북은 지름 {2 * R_B:g} mm 로 키웠어요(모델 약 41 mm). 그래야 태엽통이 한 바퀴보다 적게({THETA_MAX / DEG:.0f}도) 돌아, 고무줄이 감개 위에서 겹치지 않아요.",
        "퓨지 위 네모 열쇠자리 대신 손잡이 팔과 꼬치 손잡이를 달았어요. 판화에 없는 멈춤 턱과 멈춤 꼬치를 더해, 다 풀린 곳과 다 감긴 곳에서 태엽통이 멈추게 했어요(실제 시계에도 감는 것을 막는 장치가 있어요).",
    ],
    note="퓨지는 손잡이 팔이 있는 넓은 면을, 태엽통은 멈춤 턱이 있는 북 쪽 면을, 걸이 기둥은 굵은 발을 바닥에 놓고 뽑아요. 셋 다 서포트(공중에 뜬 부분을 받치는 임시 기둥)가 필요 없어요. "
         "프린터 설정은 채움(속을 채우는 비율) 20퍼센트 이상, 벽(바깥 테두리 겹 수) 3겹 이상으로 해요. "
         f"걸이 핀(지름 {2 * PIN_R:g} mm)은 출력할 때 쌓인 켜(층)가 가로로 끊어지기 쉬운 방향으로 서 있어서 옆으로 꺾이기 쉬워요. 고무줄을 걸 때 핀을 옆으로 세게 젖히지 않아요. "
         "꼬치가 너무 빡빡하면 꼬치 끝을 사포로 살짝 문질러요. 헐거우면 꼬치에 종이테이프를 한 겹 감아요.",
)


# ═════════════════ 끈·고무줄의 길(그림·단계 그림용) ═════════════════
def rope_pts3(rho=0.0, n_arc=48):
    """끈 가운데 선 (x, y, z) — 퓨지 앞면 매듭 → 구멍 → 나선 홈 → 건너감 → 태엽통 북 → 북 구멍"""
    psi_d, theta, rf, _, _ = state(rho)
    pts = []
    a_tie = ALPHA0 + PSI_TIE - rho
    rt = r_f(PSI_TIE)
    pts.append((XF + rt * math.cos(a_tie), YF + rt * math.sin(a_tie), Z_FF + 0.6))
    pts.append((XF + rt * math.cos(a_tie), YF + rt * math.sin(a_tie), z_rope(PSI_TIE)))
    m = max(8, int((psi_d - PSI_TIE) / (6 * DEG)))
    for i in range(m + 1):
        ps = PSI_TIE + (psi_d - PSI_TIE) * i / m
        a = ALPHA0 + ps - rho
        r = r_f(ps)
        pts.append((XF + r * math.cos(a), YF + r * math.sin(a), z_rope(ps)))
    nx, ny = tangent_n(rf)
    zd = z_rope(psi_d)
    a1 = math.atan2(ny, nx)
    a2 = LAM_TIE - theta
    zt = Z_B_BACK + (ZB_D0 + ZB_D1) / 2
    for i in range(n_arc + 1):
        a = a1 + (a2 - a1) * i / n_arc
        pts.append((XB + R_B * math.cos(a), YB + R_B * math.sin(a), zd + (zt - zd) * i / n_arc))
    pts.append((XB + (RING_IN - 1.0) * math.cos(a2), YB + (RING_IN - 1.0) * math.sin(a2), zt))
    return pts


def band_pts3(theta=0.0):
    pts = band_path(theta)
    zb = Z_BAND
    zp = Z_B_BACK + ZB_F1 + 1.5
    out = [(XB + x, YB + y, zb) for x, y in pts[:-1]]
    out.append((XB + pts[-1][0], YB + pts[-1][1], zp))
    return out


def _tube(pts, r=0.75, seg=12):
    m = None
    spheres = [mf.Manifold.sphere(r, seg).translate(p) for p in pts]
    for a, b in zip(spheres, spheres[1:]):
        h = mf.Manifold.batch_hull([a, b])
        m = h if m is None else m + h
    return m


# ═════════════════ 그림 ═════════════════
C_ROPE, C_BAND = "#8b5a2b", "#be123c"


def barrel_front(theta=0.0):
    g = unary_union([circ(R_FD, 160), lug2d()]).difference(windows2d()).difference(K.turn_hole())
    g = affinity.rotate(g, -theta / DEG, origin=(0, 0), use_radians=False)
    return affinity.translate(g, XB, YB)


def spool_front(theta=0.0):
    px, py = pin_xy()
    g = unary_union([circ(R_SF, 64), circ(PIN_R, 24, px, py)])
    g = affinity.rotate(g, -theta / DEG, origin=(0, 0))
    return affinity.translate(g, XB, YB)


def fusee_front(rho=0.0):
    arm, (kx, ky) = arm2d()
    g = unary_union([circ(R_BASE, 128), arm]).difference(K.fit_hole(kx, ky)).difference(K.turn_hole())
    g = affinity.scale(g, 1.0, -1.0, origin=(0, 0))          # 뽑는 자세 → 앞에서 본 모습(거울)
    g = affinity.rotate(g, -rho / DEG, origin=(0, 0))
    return affinity.translate(g, XF, YF)


def fusee_cut(rho=0.0, side=1):
    """퓨지를 축을 지나 가로로 자른 모습(위에서 본 x–z 평면). side=+1 오른쪽 반, −1 왼쪽 반. 돌려주는 점은 (x, z)"""
    ang = 0.0 if side > 0 else math.pi
    polys = []
    k0 = math.floor((PSI_0 - (ang - ALPHA0 + rho)) / TAU) - 1
    for k in range(k0, k0 + 8):
        psi = ang - ALPHA0 + rho + TAU * k
        if PSI_0 <= psi <= PSI_1:
            sec = _section(psi)
            pl = []
            for (x, y, z) in sec:
                r = math.hypot(x, y)
                pl.append((XF + side * r, Z_FF - z))
            polys.append(Polygon(pl).buffer(0.01))
    polys.append(box(min(XF, XF + side * R_BASE), Z_FF - H_BASE_TOP, max(XF, XF + side * R_BASE), Z_FF))
    polys.append(box(min(XF, XF + side * R_HUB_TOP), Z_F_BACK, max(XF, XF + side * R_HUB_TOP), Z_FF - zg(PSI_1 - TAU) - P_F / 2 + 1.0))
    g = unary_union(polys)
    hole = box(XF - K.TURN_D / 2, Z_F_BACK - 1, XF + K.TURN_D / 2, Z_FF + 1)
    return g.difference(hole)


def barrel_cut(side=1):
    pts = [(XB + side * r, Z_B_BACK + z) for r, z in barrel_profile()]
    g = Polygon(pts).buffer(0)
    win = box(min(XB + side * WEB_R, XB + side * RING_IN), Z_B_BACK - 1, max(XB + side * WEB_R, XB + side * RING_IN), Z_B_BACK + ZB_F1 + 1)
    return g.difference(box(XB - K.TURN_D / 2, 0, XB + K.TURN_D / 2, 60)).difference(win)


def torque_series(n=40, lpre=L_PRE):
    xs, fs, ts = [], [], []
    for i in range(n + 1):
        rho = PSI_U * i / n
        _, theta, rf, _, _ = state(rho)
        F = lpre + R_S * theta
        xs.append(rho / TAU)
        fs.append(F / lpre)
        ts.append(F * rf / (lpre * R_MAX))
    return xs, fs, ts


def draw_assembly():
    f = K.Fig(1020, 940)
    f.text(20, 26, f"{NO:03d} 퓨지 체인과 태엽통 — 뒤판 앞에서 본 모습(다 풀린 때)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 끈, 빨간 선 = 고무줄, 점선 = 부품 뒤에 가려진 끈, 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    f.at(352, 600, 3.0)
    xa, ya, xb, yb = f.board(cols=("A", "R"), rows=(1, 15))
    f.path(box(xa - 6, 0, xb + 6, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 4, 2.4, "바닥판", "s", "start")
    # 태엽통·퓨지·걸이 기둥
    f.printed(barrel_front(0.0))
    f.printed(spool_front(0.0), sw=1.0)
    f.path(Point(XB, YB).buffer(R_B, 160), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    f.printed(fusee_front(0.0))
    f.path(Point(XF, YF).buffer(r_f(PSI_U), 64), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    f.printed(circ(POST_LIP_R, 48, XA, YA))
    # 끈(보이는 건너감 + 가려진 감김)
    rp = rope_pts3(0.0)
    psi_d, theta, rf, _, _ = state(0.0)
    nx, ny = tangent_n(rf)
    p1 = (XB + R_B * nx, YB + R_B * ny)
    p2 = (XF + rf * nx, YF + rf * ny)
    f.polyline([(x, y) for x, y, _ in rp[:-50]], C_ROPE, 1.6, dash="3 2")
    f.polyline([(x, y) for x, y, _ in rp[-50:]], C_ROPE, 1.6, dash="3 2")
    f.polyline([p2, p1], C_ROPE, 2.4)
    # 고무줄
    bp = band_pts3(0.0)
    f.polyline([(x, y) for x, y, _ in bp], C_BAND, 2.2)
    # 고리·꼬치 끝
    for x, y in ((XB, YB), (XF, YF)):
        f.path(Point(x, y).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    for h, dy in ((HOLE_B, -9.0), (HOLE_F, -9.0), (HOLE_A, 10.5), (HOLE_S, 7.0)):
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=dy)
    kx, ky = knob_xy(0.0)
    f.path(Point(kx, ky).buffer(K.SKEWER_D / 2, 32), "#c8a165", "#6b4f2a", 1.0)
    # 움직임
    f.arc_arrow(XF, YF, 31, 150, 50)
    f.text(XF + 6, YF + 37, "손잡이를 시계 방향으로 2바퀴 감아요", "s", "start")
    f.arc_arrow(XB, YB, 44, 120, 60)
    f.text(XB, YB + 49, "감을 때 태엽통도 시계 방향", "s")
    # 이름표
    f.label(XB + R_B * math.cos(-75 * DEG), YB + R_B * math.sin(-75 * DEG), 0, 50, "태엽통의 북(끈이 감겨요)", anchor="start")
    f.label(XB + R_SF * 0.7, YB - R_SF * 0.7, -10, 66, "고무줄 감개와 걸이 핀", anchor="start")
    la = 140 * DEG
    f.label(XB + 37 * math.cos(la), YB + 37 * math.sin(la), -104, 162, "멈춤 턱", anchor="start")
    f.label(XF + R_BASE * 0.6, YF - R_BASE * 0.8, 52, 70, "퓨지(나선 홈 원뿔)", anchor="start")
    f.label(kx, ky - 3, 60, 52, "손잡이 꼬치", anchor="start")
    f.label((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, 8, 158, "끈", anchor="start")
    bm = (XA + (bp[1][0] - XA) * 0.45, YA + (bp[1][1] - YA) * 0.45)
    f.label(bm[0], bm[1], -50, 36, "고무줄(태엽 노릇)", anchor="start")
    f.label(XA + POST_LIP_R, YA, -66, 13, "걸이 기둥", anchor="start")
    # 범례(오른쪽)
    x0, y = 700, 80
    for ln in ["꼬치 자르기", f"{SK_B} mm 1개 (G10 태엽통)", f"{SK_F} mm 1개 (O10 퓨지)", f"{SK_A} mm 1개 (B1 걸이 기둥)",
               f"{SK_S} mm 1개 (C10 멈춤)", f"{HANDLE_LEN} mm 1개 (손잡이)", "", "멈춤 고리: 2 mm 4개",
               "", f"끈 {ROPE_CUT // 10} cm 1줄, 고무줄 1개", f"(접은 길이 약 {BAND_FOLD // 10} cm)"]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 17
    # 힘 그래프
    gx, gy, gw, gh = 712, 330, 270, 170
    f.text(gx - 10, gy - 22, "감은 바퀴 수에 따른 힘(다 풀렸을 때 = 1)", "t", "start", px=True)
    f.raw(f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" fill="#f8fafc" stroke="#94a3b8"/>')
    xs, fs, ts = torque_series()
    ymax = 1.7

    def G(u, v):
        return gx + gw * u / TURNS, gy + gh - gh * v / ymax
    for v in (0.5, 1.0, 1.5):
        X0, Y0 = G(0, v)
        f.raw(f'<line x1="{gx}" y1="{Y0:.1f}" x2="{gx + gw}" y2="{Y0:.1f}" stroke="#e2e8f0"/>')
        f.raw(f'<text x="{gx - 5}" y="{Y0 + 4:.1f}" font-size="10" text-anchor="end">{v:g}</text>')
    for u in range(TURNS + 1):
        X0, Y0 = G(u, 0)
        f.raw(f'<text x="{X0:.1f}" y="{gy + gh + 14}" font-size="10" text-anchor="middle">{u}</text>')
    f.raw(f'<text x="{gx + gw / 2}" y="{gy + gh + 30}" font-size="11" text-anchor="middle">손잡이를 감은 바퀴 수</text>')
    f.raw('<polyline points="' + " ".join(f"{G(u, v)[0]:.1f},{G(u, v)[1]:.1f}" for u, v in zip(xs, fs)) + f'" fill="none" stroke="{C_BAND}" stroke-width="2.2"/>')
    f.raw('<polyline points="' + " ".join(f"{G(u, v)[0]:.1f},{G(u, v)[1]:.1f}" for u, v in zip(xs, ts)) + '" fill="none" stroke="#1d4ed8" stroke-width="2.6"/>')
    X1, Y1 = G(0.05, 1.5)
    f.raw(f'<text x="{X1:.1f}" y="{Y1:.1f}" font-size="11" fill="{C_BAND}">고무줄 힘(원통이면 손잡이 힘도 이만큼)</text>')
    X2, Y2 = G(0.2, 1.0)
    f.raw(f'<text x="{X2:.1f}" y="{Y2 + 18:.1f}" font-size="11" fill="#1d4ed8">퓨지를 돌리는 힘: 거의 일정</text>')
    # 위에서 본 모습(앞뒤 쌓기)
    f.text(20, 668, "위에서 본 모습(아래가 뒤판, 위가 앞) — 끈이 지나는 높이를 맞췄어요", "t", "start", px=True)
    f.at(352, 900, 3.0)
    f.path(box(-108, -6, 80, 0), "#e8d3b0", "#9a7b4f", 1.0)
    f.text(-106, -4.5, "뒤판", "s", "start")
    for sd in (-1, 1):
        f.printed(barrel_cut(sd), sw=1.0)
        f.printed(fusee_cut(0.0, sd), sw=1.0)
    for (x, ln, z0) in ((XB, SK_B, -6), (XF, SK_F, -6), (XA, SK_A, -6), (XS, SK_S, -6)):
        f.path(box(x - K.SKEWER_D / 2, z0, x + K.SKEWER_D / 2, z0 + ln), "#d9b47a", "#6b4f2a", 0.8)
    for x, z0 in ((XB, 0.0), (XB, Z_RB_F), (XF, 0.0), (XF, Z_RF_F)):
        f.path(box(x - K.RING_OD / 2, z0, x + K.RING_OD / 2, z0 + RING_T), "#dbe3ec", "#64748b", 0.8)
    s0, s1 = POST_SEAT
    post_cut = Polygon([(XA + r, z) for r, z in post_profile()] + [(XA - r, z) for r, z in reversed(post_profile())]).buffer(0)
    f.printed(post_cut, sw=1.0)
    hx = knob_xy(0.0)[0]
    f.path(box(hx - K.SKEWER_D / 2, Z_HANDLE0, hx + K.SKEWER_D / 2, Z_HANDLE0 + HANDLE_LEN), "#d9b47a", "#6b4f2a", 0.8)
    f.line(XB + R_B * 0.98, z_rope(0.0), XF - R_MAX, z_rope(0.0), "dim")
    f.polyline([(XB + R_B, z_rope(0.0)), (XF - R_MAX, z_rope(0.0))], C_ROPE, 2.0)
    f.polyline([(XB + R_B, z_rope(PSI_U)), (XF - r_f(PSI_U), z_rope(PSI_U))], C_ROPE, 1.4, dash="4 3")
    f.text(XF - 46, z_rope(0.0) + 2.0, "다 풀린 때 끈", "s", "start")
    f.text(XF - 46, z_rope(PSI_U) - 5.0, "다 감은 때 끈(점선)", "s", "start")
    f.polyline([(XA, Z_BAND), (XB - R_S, Z_BAND)], C_BAND, 2.0)
    f.text(-82, Z_BAND + 3.2, "고무줄", "s", "start", color=C_BAND)
    f.text(XB, Z_RB_F + 8, "태엽통", "s")
    f.text(XF + 18, Z_FF + 3, "퓨지", "s", "start")
    f.text(hx, Z_HANDLE0 + HANDLE_LEN + 2.5, "손잡이", "s")
    f.text(XA, POST_H + 2.5, "걸이 기둥", "s")
    f.text(XS + 4, SK_S - K.BOARD_T + 2.0, "멈춤 꼬치", "s", "start")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 퓨지 체인과 태엽통 조립")


def draw_parts():
    f = K.Fig(1020, 960)
    f.text(20, 26, f"{NO:03d} 퓨지 체인과 태엽통 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 퓨지 자른 모습 ──
    f.at(190, 300, 5.5)
    title(190, 70, "퓨지를 축으로 자른 모습(뽑는 자세: 아래가 손잡이 쪽)")
    for sd in (-1, 1):
        g = affinity.translate(fusee_cut(0.0, sd), -XF, -Z_FF)
        g = affinity.scale(g, 1.0, -1.0, origin=(0, 0))
        f.printed(g, sw=1.0)
    arm_len = KNOB_R + ARM_W / 2
    f.printed(box(R_BASE - 0.01, 0, arm_len, H_ARM), sw=1.0, dash="3 2")
    f.path(box(KNOB_R - K.FIT_D / 2, 0, KNOB_R + K.FIT_D / 2, H_ARM), "#ffffff", "#9a3412", 0.8)
    f.dimension(-R_BASE, -2.5, R_BASE, -2.5, f"지름 {2 * R_BASE:.1f}", off=(0, 13))
    f.dimension(0, -8.0, KNOB_R, -8.0, f"손잡이 {KNOB_R:g}", off=(0, 13))
    f.dimension(-R_BASE - 3.5, 0, -R_BASE - 3.5, H_F, f"{H_F:.1f}", off=(-20, 4))
    f.text(R_BASE + 2, zg(0.0) - 1, f"끈 반지름 {R_MAX:g}", "s", "start")
    f.text(R_BASE + 2, zg(PSI_U) - 1, f"끈 반지름 {r_f(PSI_U):.1f}", "s", "start")
    f.text(arm_len + 1, H_ARM / 2 - 1, "손잡이 팔", "s", "start")
    f.text(0, -17.5, f"홈 깊이 {DG:g}, 바닥 폭 {GW:g}, 피치 {P_F:g}. 끈 구멍 지름 {2 * TIE_R:g}, 손잡이 구멍 {K.FIT_D:g}", "s")
    # ── 퓨지 앞모습 ──
    f.at(450, 230, 3.6)
    title(450, 70, "퓨지 앞모습")
    g = affinity.translate(fusee_front(0.0), -XF, -YF)
    f.printed(g)
    for r in (R_MAX, r_f(PSI_U)):
        f.path(Point(0, 0).buffer(r, 64), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    a = ALPHA0 + PSI_TIE
    f.path(Point(R_MAX * math.cos(a), R_MAX * math.sin(a)).buffer(TIE_R, 16), "#ffffff", "#9a3412", 1.0)
    f.label(R_MAX * math.cos(a), R_MAX * math.sin(a), 18, 26, "끈 매는 구멍", anchor="start")
    kx, ky = KNOB_R * math.cos(ARM_ANG_A), KNOB_R * math.sin(ARM_ANG_A)
    f.label(kx, ky, -4, -32, "손잡이 꼬치 구멍", anchor="start")
    # ── 태엽통 자른 모습 ──
    f.at(790, 300, 4.0)
    title(760, 70, "태엽통을 축으로 자른 모습(뽑는 자세: 아래가 뒤판 쪽)")
    for sd in (-1, 1):
        g = affinity.translate(barrel_cut(sd), -XB, -Z_B_BACK)
        f.printed(g, sw=1.0)
    f.printed(box(LUG_R0, 0, LUG_R1, LUG_H), sw=1.0, dash="3 2")
    f.printed(box(R_PIN - PIN_R, ZB_F1, R_PIN + PIN_R, ZB_S1 + 1.5), sw=1.0, dash="3 2")
    f.dimension(-R_FD, -3, R_FD, -3, f"지름 {2 * R_FD:.1f}", off=(0, 13))
    f.dimension(-R_FD - 4, 0, -R_FD - 4, ZB_TOP, f"{ZB_TOP:.1f}", off=(-22, 4))
    f.text(0, -12.5, f"북 바닥 지름 {2 * R_DF:.1f}, 폭 {W_D:g}", "s")
    f.text(-(WEB_R + RING_IN) / 2, ZB_D0 + 4, "창", "s")
    f.text((WEB_R + RING_IN) / 2, ZB_D0 + 4, "창", "s")
    f.text(LUG_R1 + 1, LUG_H / 2, "멈춤 턱", "s", "start")
    f.text(R_PIN + 3, ZB_S1 + 3, f"걸이 핀 지름 {2 * PIN_R:g}", "s", "start")
    f.text(0, ZB_TOP + 2.5, f"감개 지름 {2 * R_C:.1f}", "s")
    # ── 태엽통 앞모습 ──
    f.at(560, 640, 3.2)
    title(560, 495, "태엽통 앞모습")
    g = affinity.translate(barrel_front(0.0), -XB, -YB)
    f.printed(g)
    f.printed(affinity.translate(spool_front(0.0), -XB, -YB), sw=1.0)
    f.path(Point(R_DF * math.cos(LAM_TIE), R_DF * math.sin(LAM_TIE)).buffer(1.2, 16), "#ffffff", "#9a3412", 1.0)
    f.label(R_DF * math.cos(LAM_TIE), R_DF * math.sin(LAM_TIE), 44, -30, "끈 매는 구멍(창으로)", anchor="start")
    px, py = pin_xy()
    f.label(px, py, 20, 46, "고무줄 걸이 핀", anchor="start")
    f.label(-33, 26, -58, 44, "멈춤 턱", anchor="end")
    # ── 걸이 기둥 ──
    f.at(150, 720, 3.6)
    title(150, 495, "걸이 기둥(세워 뽑아요)")
    pc = Polygon([(r, z) for r, z in post_profile()] + [(-r, z) for r, z in reversed(post_profile())]).buffer(0)
    f.printed(pc.difference(box(-K.FIT_D / 2, -1, K.FIT_D / 2, POST_H + 1)))
    f.dimension(-POST_FOOT_R - 3, 0, -POST_FOOT_R - 3, POST_H, f"{POST_H:.1f}", off=(-22, 4))
    f.dimension(-POST_FOOT_R, -2.5, POST_FOOT_R, -2.5, f"지름 {2 * POST_FOOT_R:g}", off=(0, 13))
    f.text(POST_SEAT_R + 4, (POST_SEAT[0] + POST_SEAT[1]) / 2 - 1, "고무줄 자리", "s", "start")
    # ── 표 ──
    y = 800
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_B} mm 1개  G10 태엽통 축", f"{SK_F} mm 1개  O10 퓨지 축",
              f"{SK_A} mm 1개  B1 걸이 기둥", f"{SK_S} mm 1개  C10 멈춤 꼬치", f"{HANDLE_LEN} mm 1개  손잡이",
              "멈춤 고리(공용): 2 mm 4개"]),
        (560, ["사서 쓰는 것", f"끈: 지름 1.5 mm 안팎 면실 끈 {ROPE_CUT // 10} cm 1줄", f"고무줄: 접은 길이 약 {BAND_FOLD // 10} cm 1개", "",
               "뽑을 부품(모두 받침 없이)", "퓨지 + 손잡이 팔 1, 태엽통 1, 걸이 기둥 1"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 퓨지 체인과 태엽통 부품")


def draw_steps():
    base = box(-107, 5.5, 77, K.BASE_TOP)
    post_g = circ(POST_LIP_R, 48, XA, YA)
    bar_g = unary_union([barrel_front(0.0), spool_front(0.0)])
    fus_g = fusee_front(0.0)
    kx, ky = knob_xy(0.0)
    handle_g = Point(kx, ky).buffer(K.SKEWER_D / 2 + 0.4, 24)
    ring_b, ring_f = circ(K.RING_OD / 2, 48, XB, YB), circ(K.RING_OD / 2, 48, XF, YF)
    band_g = LineString([(x, y) for x, y, _ in band_pts3(0.0)]).buffer(0.9)
    rp = rope_pts3(0.0)
    rope_g = LineString([(x, y) for x, y, _ in rp]).buffer(0.8)
    rope_w = LineString([(x, y) for x, y, _ in rope_pts3(PSI_U)]).buffer(0.8)
    band_w = LineString([(x, y) for x, y, _ in band_pts3(THETA_MAX)]).buffer(0.9)
    steps = [
        dict(cap=f"B1 에 {SK_A} mm 꼬치를 꽂고 걸이 기둥을 끝까지 밀어요. C10 에 {SK_S} mm 멈춤 꼬치를 꽂아요.",
             new=[post_g], old=[base], sk=[HOLE_A, HOLE_S]),
        dict(cap=f"G10 에 {SK_B} mm 꼬치와 멈춤 고리. 고무줄을 걸이 핀에 걸고 태엽통을 끼워요(멈춤 턱 빈 곳에 멈춤 꼬치). 앞 멈춤 고리로 막아요.",
             new=[bar_g, ring_b], old=[base, post_g], sk=[HOLE_B], sk_old=[HOLE_A, HOLE_S]),
        dict(cap=f"O10 에 {SK_F} mm 꼬치와 멈춤 고리, 퓨지(손잡이 팔이 앞), 앞 멈춤 고리. 팔 끝에 {HANDLE_LEN} mm 손잡이 꼬치.",
             new=[fus_g, ring_f, handle_g], old=[base, post_g, bar_g, ring_b], sk=[HOLE_F], sk_old=[HOLE_A, HOLE_S, HOLE_B]),
        dict(cap="고무줄을 감개 위쪽으로 조금 감아 B1 기둥의 홈에 걸어요. 멈춤 턱이 꼬치에 닿아 멈춰요.",
             new=[band_g], old=[base, post_g, bar_g, ring_b, fus_g, ring_f, handle_g], sk_old=[HOLE_A, HOLE_S, HOLE_B, HOLE_F]),
        dict(cap=f"끈 {ROPE_CUT // 10} cm: 퓨지 앞면 구멍에서 매듭짓고 넓은 홈에 조금 감아, 위로 건너가 북 위쪽에서 왼쪽으로 감아 북 구멍에 매요.",
             new=[rope_g], old=[base, post_g, bar_g, ring_b, fus_g, ring_f, handle_g, band_g], sk_old=[HOLE_A, HOLE_S, HOLE_B, HOLE_F]),
        dict(cap=f"손잡이를 시계 방향으로 {TURNS}바퀴 감아요. 끈은 퓨지의 가는 쪽으로, 고무줄은 감개에 감겨요. 놓으면 되돌아가요.",
             old=[base, post_g, bar_g, ring_b, fus_g, ring_f, handle_g, band_w, rope_w], sk_old=[HOLE_A, HOLE_S, HOLE_B, HOLE_F],
             spin=[(XF, YF, 31, 150, 50), (XB, YB, 44, 120, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 퓨지 체인과 태엽통 — 만드는 순서", steps,
                        cols=("A", "R"), rows=(1, 15), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def skewer_at(name, ln):
    x, y = K.hole(name)
    return cyl_z(x, y, -K.BOARD_T, -K.BOARD_T + ln, K.SKEWER_D / 2, 32)


def statics():
    st = dict(뒤판=_bx(-115, 115, 3, 173, -K.BOARD_T, 0), 바닥판=_bx(-120, 120, 0, K.BASE_TOP, -K.BOARD_T, 70),
              걸이기둥=post_asm())
    for nm, h, ln in (("태엽통꼬치", HOLE_B, SK_B), ("퓨지꼬치", HOLE_F, SK_F), ("기둥꼬치", HOLE_A, SK_A), ("멈춤꼬치", HOLE_S, SK_S)):
        st[nm] = skewer_at(h, ln)
    st["태엽통뒤고리"] = ring_at(XB, YB, 0.0)
    st["태엽통앞고리"] = ring_at(XB, YB, Z_RB_F)
    st["퓨지뒤고리"] = ring_at(XF, YF, 0.0)
    st["퓨지앞고리"] = ring_at(XF, YF, Z_RF_F)
    return st


def _short(pts, d0, d1):
    """점 목록의 앞 d0, 뒤 d1 mm 를 잘라 냄(매듭·걸이에 묶인 끝)"""
    def cut(p, d):
        out, acc = [p[0]], 0.0
        for a, b in zip(p, p[1:]):
            L = math.dist(a, b)
            if acc + L < d:
                acc += L
                continue
            if acc < d:
                t = (d - acc) / L
                out = [tuple(a[k] + (b[k] - a[k]) * t for k in range(3))]
                acc = d
            out.append(b)
        return out
    p = cut(pts, d0)
    return list(reversed(cut(list(reversed(p)), d1)))


def _stl_solid(file, make):
    """build.py 가 방금 쓴 STL 을 읽어 입체로(없으면 make())"""
    path = os.path.join(K.STL_DIR, file)
    if os.path.exists(path):
        tm = trimesh.load(path, force="mesh")
        return mf.Manifold(mf.Mesh(vert_properties=np.asarray(tm.vertices, np.float32),
                                   tri_verts=np.asarray(tm.faces, np.uint32)))
    return make()


def _slice_region(man, z):
    g = None
    for ring in man.slice(z).to_polygons():
        p = Polygon(ring).buffer(0)
        g = p if g is None else g.symmetric_difference(p)
    return g


def _ray_pieces(g, ang, r1=60.0):
    """축에서 각 ang 방향으로 그은 반직선이 단면 안을 지나는 구간 [(r 시작, r 끝), ...](가까운 것부터)"""
    ray = LineString([(0.0, 0.0), (r1 * math.cos(ang), r1 * math.sin(ang))])
    x = g.intersection(ray)
    segs = [x] if x.geom_type == "LineString" else [s for s in getattr(x, "geoms", []) if s.geom_type == "LineString"]
    out = []
    for s in segs:
        if s.length > 1e-6:
            a, b = math.hypot(*s.coords[0]), math.hypot(*s.coords[-1])
            out.append((min(a, b), max(a, b)))
    return sorted(out)


@lru_cache(None)
def measured():
    """STL 을 잘라 잰 치수: 퓨지 홈 바닥 반지름(조립 자세에서 끈이 지나는 높이·각마다), 태엽통 북 바닥, 감개 바닥"""
    fus = _stl_solid("046-fusee.stl", fusee_print).rotate((180, 0, 0)).translate((0, 0, Z_FF))   # 조립 자세(축 원점)
    psis = np.linspace(0.0, PSI_U + 0.5, 150)
    r_rope = []
    for p in psis:
        pcs = _ray_pieces(_slice_region(fus, z_rope(p)), ALPHA0 + p)
        r_rope.append(pcs[0][1] + ROPE_D / 2)       # 꼬치 구멍 둘레에서 시작한 첫 살이 끝나는 곳 = 홈 바닥
    bar = _stl_solid("046-barrel.stl", barrel_print)
    r_drum = max(b for _, b in _ray_pieces(_slice_region(bar, (ZB_D0 + ZB_D1) / 2), SPOKE0)) + ROPE_D / 2
    r_spool = _ray_pieces(_slice_region(bar, (ZB_F1 + ZB_S1) / 2), LAM_PIN + math.pi)[0][1] + BAND_T / 2
    return psis, np.array(r_rope), r_drum, r_spool


def torque_measured(n=80, fold=None):
    """잰 반지름만으로 따로 계산한 손잡이 0~TURNS바퀴의 (고무줄 힘, 퓨지를 돌리는 힘) — 다 풀렸을 때 = 1.
    가정: 고무줄 힘은 늘어난 길이(= 지금 고무줄 길 − 접은 길이)에 비례. 끈은 늘어나지 않고, 두 바퀴 위쪽 접선으로 건너가요."""
    psis, r, rb, rs = measured()
    fold = BAND_FOLD if fold is None else fold
    lead = P_F / TAU
    dr = np.gradient(r, psis)
    ds = np.sqrt(r ** 2 + dr ** 2 + lead ** 2)
    s = np.concatenate([[0.0], np.cumsum((ds[1:] + ds[:-1]) / 2 * np.diff(psis))])   # 퓨지에 감긴 끈 길이
    c = rb - r
    span = np.sqrt(D_AX ** 2 - c ** 2)
    alpha = np.arctan2(span, c)                     # 접점 각(두 바퀴 같음)
    rho = psis + alpha[0] - alpha                   # 손잡이를 돌린 각
    theta = (alpha[0] - alpha) + (s + span - s[0] - span[0]) / rb   # 태엽통이 돈 각
    pre = band_len(0.0) - fold                      # 다 풀렸을 때 고무줄이 늘어난 길이
    F, T = [], []
    for k in range(n + 1):
        rk = PSI_U * k / n
        th = float(np.interp(rk, rho, theta))
        rf = float(np.interp(rk, rho, r))
        f_ = pre + rs * th
        F.append(f_)
        T.append(f_ * rs / rb * rf)
    return [v / F[0] for v in F], [v / T[0] for v in T], pre, rb, rs


def check():
    rows = []
    # 1. 돌림힘이 거의 일정 — 설계 식과 따로, STL 을 잘라 잰 홈 반지름으로 다시 계산
    psis, r_m, rb_m, rs_m = measured()
    dev = max(abs(a - r_f(p)) for p, a in zip(psis, r_m))
    rows.append(K.row("STL 에서 잰 홈 반지름", dev <= 0.1 and abs(rb_m - R_B) <= 0.1 and abs(rs_m - R_S) <= 0.1,
                      f"뽑을 퓨지 STL 을 끈이 지나는 높이마다 {len(psis)}번 잘라 잰 끈 반지름이 {r_m[0]:.2f} 에서 {r_m[-1]:.2f} mm(재는 구간이 홈 끝 여유까지 조금 더 길어요), 설계와 가장 큰 차이 {dev:.3f} mm. "
                      f"태엽통 STL 에서 잰 북 위 끈 반지름 {rb_m:.2f} mm, 감개 위 고무줄 반지름 {rs_m:.2f} mm"))
    fs, ts, pre, _, _ = torque_measured(80)
    r_t = max(ts) / min(ts)
    r_c = max(fs) / min(fs)
    rows.append(K.row("퓨지를 돌리는 힘이 거의 일정", r_t <= 1.05,
                      f"가정: 고무줄이 당기는 힘은 늘어난 길이에 비례해요(접은 길이 {BAND_FOLD} mm 고무줄, 다 풀렸을 때 {pre:.0f} mm 늘어남). "
                      f"잰 반지름으로 손잡이 0~{TURNS}바퀴 81자세를 계산하면 퓨지를 돌리는 힘의 가장 큰 값 나누기 가장 작은 값 = {r_t:.3f}. "
                      f"그동안 고무줄 힘은 1 에서 {max(fs):.2f} 로 커져요"))
    rows.append(K.row("퓨지 대신 원통이면", r_c >= 1.3 and r_t < r_c - 0.3,
                      f"반지름이 같은 원통이면 퓨지를 돌리는 힘은 고무줄 힘과 똑같이 {r_c:.2f}배까지 달라져요(퓨지는 {r_t:.3f}배)"))
    worst = 1.0
    txt = []
    for dl in (-10.0, 10.0):
        fs2, ts2, _, _, _ = torque_measured(80, BAND_FOLD - dl)
        rr = max(ts2) / min(ts2)
        worst = max(worst, rr)
        txt.append(f"늘어난 길이가 {abs(dl):g} mm {'짧으면' if dl < 0 else '길면'} {rr:.3f}배(원통 {max(fs2) / min(fs2):.2f}배)")
    rows.append(K.row("고무줄 길이가 조금 달라도", worst <= 1.10, "접은 길이 " + f"{BAND_FOLD} mm 로 설계. " + ", ".join(txt)))
    ratio_model = 0.408 / 0.245
    rr = R_MAX / r_f(PSI_U)
    rows.append(K.row("퓨지 반지름 비(책 속 모델과 비교)", 1.3 <= rr <= 1.8,
                      f"끈이 걸리는 반지름 {R_MAX:g} 에서 {r_f(PSI_U):.2f} mm (비 {rr:.2f}). 책 속 모델은 {0.408 * K.UNIT:.1f} 에서 {0.245 * K.UNIT:.1f} mm (비 {ratio_model:.2f}), 태엽 힘이 40퍼센트 줄어드는 것을 메워요"))
    # 2. 나선 홈
    tip = P_F - GW - DG
    side2 = min(r_fl(p - TAU) - r_fl(p) for p in np.linspace(0.0, PSI_1, 60)) + DG
    rows.append(K.row("나선 홈 깊이·폭", DG >= 2.0 and GW >= ROPE_D + 0.6 and side2 >= DG - 1e-9,
                      f"홈 깊이 좁은 쪽 {DG:g} mm, 넓은 쪽 턱 {side2:.2f} mm 이상(2 mm 이상), 홈 바닥 폭 {GW:g} mm(끈 {ROPE_D:g} mm), 피치 {P_F:g} mm, {TURNS}바퀴(멈춤 여유까지 {PSI_1 / TAU:.2f}바퀴)"))
    lane_lo = Z_B_BACK + ZB_D0 + ROPE_D / 2
    lane_hi = Z_B_BACK + ZB_D1 - ROPE_D / 2
    zf_lo, zf_hi = z_rope(PSI_D_HI), z_rope(0.0)
    dz = max(abs(lane_hi - zf_lo), abs(zf_hi - lane_lo))
    sp_min = min(span_len(R_MAX), span_len(r_f(PSI_D_HI)))
    ang = math.atan2(dz, sp_min) / DEG
    rows.append(K.row("끈이 홈에서 벗어나지 않음", ang <= 20.0 and lane_lo <= zf_lo and zf_hi <= lane_hi,
                      f"퓨지에서 끈이 떠나는 높이 {zf_lo:.1f}~{zf_hi:.1f} mm 가 태엽통 북 {lane_lo:.1f}~{lane_hi:.1f} mm 안에 있어요. "
                      f"끈이 북의 다른 끝에 있어도 기울기 {ang:.0f}도로, 홈 벽(한쪽 평평한 턱, 다른 쪽 45도 비탈)을 넘지 않아요. 홈 깊이 {DG:g} mm"))
    # 3. 끈 길이, 양 끝
    rows.append(K.row("끈 자를 길이", ROPE_PATH + 2 * KNOT <= ROPE_CUT,
                      f"퓨지 구멍 {HOLE_LEN_F:.0f} + 홈 {ROPE_ON_F0:.0f} + 건너감 {span_len(R_MAX):.0f} + 북 {R_B * WRAP_B0:.0f} + 북 구멍 {R_DF - RING_IN:.0f} = {ROPE_PATH:.0f} mm 에 "
                      f"매듭 여유 {KNOT:.0f} mm 씩 두 번을 더하면 {ROPE_PATH + 2 * KNOT:.0f} mm 이고, 50 mm 단위로 올려 {ROPE_CUT // 10} cm 로 잘라요"))
    win = windows2d()
    tie_pt = Point((RING_IN - 3.0) * math.cos(LAM_TIE), (RING_IN - 3.0) * math.sin(LAM_TIE)).buffer(2.0)
    in_win = win.buffer(1e-6).contains(tie_pt)
    hole_ok = r_f(PSI_TIE) - TIE_R >= r_fl(PSI_TIE) - 0.3 and r_f(PSI_TIE) + TIE_R <= R_BASE - 1.0
    rows.append(K.row("끈 양 끝 매는 자리", in_win and hole_ok and WB_MIN >= 20 * DEG and WRAP_B0 <= 330 * DEG,
                      f"퓨지 쪽: 앞면에서 홈까지 뚫린 지름 {2 * TIE_R:g} 구멍(앞면에 매듭). 태엽통 쪽: 북 바닥에서 창으로 뚫린 눈물 구멍(창 안에 매듭, 매듭 자리 4 mm 있음). "
                      f"북에 감긴 끈은 다 풀린 때 {WRAP_B0 / DEG:.0f}도, 다 감은 때 {WB_MIN / DEG:.0f}도라 한 바퀴보다 적어 겹치지 않아요"))
    # 4. 고무줄
    s_max = R_S * THETA_MAX
    stretch_ratio = (L0_BAND + L_PRE + s_max) / L0_BAND
    rows.append(K.row("고무줄 늘어남", L_PRE >= 30 and stretch_ratio <= 2.6,
                      f"접은 길이 {L0_BAND:.0f} mm 고무줄을 다 풀린 때 {L_PRE:.0f} mm, 다 감은 때 {L_PRE + s_max:.0f} mm 늘려요(원래의 {stretch_ratio:.2f}배 길이, 3배 이하). "
                      f"태엽통은 {THETA_MAX / DEG:.0f}도 돌고 고무줄은 감개(반지름 {R_S:g})에 {s_max:.0f} mm 감겨요"))
    worst_pin, worst_self = 1e9, 1e9
    for i in range(41):
        th = STOP_LO + (STOP_HI - STOP_LO) * i / 40
        bp = band_path(th)
        A, T = bp[0], bp[1]
        T2, P = bp[-2], bp[-1]
        worst_pin = min(worst_pin, seg_dist(P, A, T) - PIN_R - BAND_T / 2)
        ka = 3.0 / math.dist(A, T)
        kb = 3.0 / math.dist(T2, P)
        Tc = (T[0] + (A[0] - T[0]) * ka, T[1] + (A[1] - T[1]) * ka)        # 감개에 붙은 끝 3 mm 는 빼고(이어진 곳)
        T2c = (T2[0] + (P[0] - T2[0]) * kb, T2[1] + (P[1] - T2[1]) * kb)
        worst_self = min(worst_self, seg_seg(A, Tc, T2c, P) - BAND_T)
    rows.append(K.row("고무줄이 핀·자기 자신과 안 닿음", worst_pin >= 0.5 and worst_self >= 0.5,
                      f"감개에 감긴 각 {W0 / DEG + STOP_LO / DEG:.0f}도~{(W0 + STOP_HI) / DEG:.0f}도 (한 바퀴보다 적음). 걸이 핀과 늘어난 고무줄 사이 가장 가까운 틈 {worst_pin:.1f} mm, "
                      f"핀으로 가는 고무줄과 기둥으로 가는 고무줄 사이 {worst_self:.1f} mm"))
    z_face = Z_B_BACK + ZB_F1
    gap_face = (Z_BAND - BAND_T) - z_face
    seat_ok = POST_SEAT[0] <= Z_BAND - BAND_T and Z_BAND + BAND_T <= POST_SEAT[1]
    lane_ok = Z_BAND + BAND_T <= Z_B_BACK + ZB_S1
    rows.append(K.row("고무줄 높이", gap_face >= 1.0 and seat_ok and lane_ok,
                      f"고무줄(가운데 {Z_BAND:.1f} mm) 이 북 앞면보다 {gap_face:.1f} mm 앞, 감개 폭 {W_S:g} mm 안, 걸이 기둥 홈 {POST_SEAT[0]:.1f}~{POST_SEAT[1]:.1f} mm 안"))
    # 4-1. 걸이 핀이 고무줄 힘을 버팀(핀은 층이 쌓이는 방향으로 서 있어 층 사이가 약해요)
    f_band = 4.0                                  # 가정: 노란 고무줄 두 가닥을 다 감았을 때 당기는 힘(N) 안팎
    f_des = 1.5 * f_band                          # 여유 1.5배
    h_arm = W_S                                   # 고무줄이 감개 폭 끝(핀 뿌리에서 가장 먼 곳)에 걸려도
    sig = 32 * f_des * h_arm / (math.pi * (2 * PIN_R) ** 3)
    s_layer = 15.0                                # PLA 층 사이 당김 세기를 낮게 잡은 값(MPa)
    rows.append(K.row("걸이 핀이 고무줄 힘을 버팀", s_layer / sig >= 2.0 and 2 * PIN_R >= 4.0 - 1e-9,
                      f"가정: 고무줄이 가장 세게 당길 때 {f_band:g} 뉴턴(N, 힘의 단위) 안팎(약 {f_band * 102:.0f} g 무게), 여유를 두어 {f_des:g} N. "
                      f"지름 {2 * PIN_R:g} mm 핀의 뿌리에서 {h_arm:g} mm 떨어진 곳에 걸리면 뿌리 단면 1 제곱밀리미터에 걸리는 힘 {sig:.1f} N, "
                      f"층 사이가 버티는 힘을 낮게 잡은 1 제곱밀리미터당 {s_layer:g} N 과 견주면 걸리는 힘이 그 {s_layer / sig:.1f}분의 1"))
    # 5. 멈춤 턱
    stud = Point(XS - XB, YS - YB).buffer(K.SKEWER_D / 2, 32)
    lug = lug2d()

    def lug_gap(th):
        return affinity.rotate(lug, -th / DEG, origin=(0, 0)).distance(stud)
    g_lo, g_hi = lug_gap(STOP_LO), lug_gap(STOP_HI)
    g_mid = min(lug_gap(STOP_LO + 0.02 + (STOP_HI - STOP_LO - 0.04) * i / 30) for i in range(31))
    eng = (SK_S - K.BOARD_T) - Z_B_BACK
    rows.append(K.row("멈춤 턱이 두 끝에서 멈춤", g_lo <= 0.6 and g_hi <= 0.6 and g_mid > 0.0 and STOP_HI > THETA_MAX and PSI_D_HI <= PSI_1 - 0.3 and eng >= 4.0,
                      f"다 풀린 쪽 {STOP_LO / DEG:.0f}도와 다 감긴 쪽 {STOP_HI / DEG:.0f}도에서 멈춤 턱과 꼬치 틈 {g_lo:.2f}·{g_hi:.2f} mm, 그 사이에서는 {g_mid:.2f} mm 이상 떨어져 돌아요. "
                      f"멈춤에서도 끈은 홈 안(홈 끝까지 {(PSI_1 - PSI_D_HI) / TAU * 360:.0f}도 남음), 꼬치가 턱에 {eng:.1f} mm 걸려요"))
    # 6. 앞뒤 쌓기
    mid_f = (z_rope(0.0) + z_rope(PSI_D_HI)) / 2
    mid_b = Z_B_BACK + (ZB_D0 + ZB_D1) / 2
    arm_gap = (Z_FF - H_ARM) - (z_rope(PSI_TIE) + ROPE_D / 2)
    base_gap = (Z_FF - H_BASE_TOP) - (z_rope(PSI_TIE) - GW / 2)
    rows.append(K.row("앞뒤 높이 맞춤", abs(mid_f - mid_b) < 0.01 and T_B >= 2.0 and arm_gap >= 0.4 and base_gap >= 0.0,
                      f"퓨지 끈 높이 가운데 {mid_f:.2f} = 태엽통 북 가운데 {mid_b:.2f} mm, 북 뒤 테 {T_B:.1f} mm, 손잡이 팔과 밑판은 가장 앞 끈보다 {min(arm_gap, base_gap):.1f} mm 앞"))
    # 7. 겹침
    st = statics()
    worst, where = 0.0, ""
    rhos = [PSI_U * i / 8 for i in range(9)]
    for rho in rhos:
        th = state(rho)[1]
        mov = dict(태엽통=barrel_asm(th), 퓨지=fusee_asm(rho), 손잡이=handle_asm(rho))
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if {a, b} == {"퓨지", "손잡이"}:
                    continue
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, where = v, f"{a}-{b} 손잡이 {rho / TAU:.2f}바퀴"
            for b, mb in st.items():
                v = vol(mov[a] ^ mb)
                if v > worst:
                    worst, where = v, f"{a}-{b} 손잡이 {rho / TAU:.2f}바퀴"
    for th in (STOP_LO, STOP_HI):
        v = vol(barrel_asm(th) ^ st["멈춤꼬치"])
        if v > worst:
            worst, where = v, f"태엽통-멈춤꼬치 멈춤 {th / DEG:.0f}°"
    rows.append(K.row("부품 겹침 0 (9자세 + 멈춤 둘)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} 세제곱 mm {where}".rstrip()))
    # 8. 끈·고무줄이 부품과 안 닿음(끈 굵기를 0.3 mm 줄여 봄: 홈 바닥에 얹히는 것은 닿는 것이 맞음)
    worst_c, where_c = 0.0, ""
    for rho in [PSI_U * i / 8 for i in range(9)]:
        th = state(rho)[1]
        rope = _tube(_short(rope_pts3(rho, 32)[1:], 0.0, 3.0), ROPE_D / 2 - 0.3, 10)
        band = _tube(_short(band_pts3(th), POST_SEAT_R + 1.0, PIN_R + 1.0), BAND_T / 2 - 0.2, 10)
        objs = dict(태엽통=barrel_asm(th), 퓨지=fusee_asm(rho), 손잡이=handle_asm(rho), **{k: v for k, v in st.items() if k not in ("뒤판", "바닥판")})
        for cn, cm in (("끈", rope), ("고무줄", band)):
            for b, mb in objs.items():
                v = vol(cm ^ mb)
                if v > worst_c:
                    worst_c, where_c = v, f"{cn}-{b} 손잡이 {rho / TAU:.2f}바퀴"
        v = vol(rope ^ band)
        if v > worst_c:
            worst_c, where_c = v, "끈-고무줄"
    rows.append(K.row("끈·고무줄이 다른 부품에 안 닿음", worst_c < 1.0, f"가장 큰 겹침 {worst_c:.3f} 세제곱 mm {where_c}".rstrip()))
    # 9. 살 두께
    walls = dict(퓨지_홈사이땅=tip, 퓨지_홈바닥안쪽=r_fl(PSI_1) - K.TURN_D / 2, 퓨지_뒤축통=R_HUB_TOP - K.TURN_D / 2,
                 퓨지_손잡이구멍둘레=ARM_W / 2 - K.FIT_D / 2, 퓨지_끈구멍밖=R_BASE - r_f(PSI_TIE) - TIE_R,
                 북_테=R_DF - RING_IN, 북_뒤테=T_B, 북_앞테=FL_T, 감개_앞테=FL_T, 감개_속=R_C - K.TURN_D / 2,
                 가운데판=WEB_R - K.TURN_D / 2, 바퀴살=SPOKE_W, 걸이핀=2 * PIN_R, 멈춤턱=LUG_R1 - LUG_R0,
                 기둥_홈=POST_SEAT_R - K.FIT_D / 2, 기둥_턱=POST_H - POST_SEAT[1] - (POST_LIP_R - POST_SEAT_R))
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    wb = K.min_wall(affinity.translate(barrel_front(0.0), -XB, -YB))
    wf = K.min_wall(affinity.translate(fusee_front(0.0), -XF, -YF))
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and (wb is None or wb >= 2.0) and (wf is None or wf >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 앞모습 평면 태엽통 {wb:.1f}, 퓨지 {wf:.1f} mm"))
    # 10. 축 자리
    on = all(K.name_of(*K.hole(h)) == h for h in (HOLE_B, HOLE_F, HOLE_A, HOLE_S))
    rows.append(K.row("축 자리가 뒤판 구멍 위", on and abs(D_AX - 80.0) < 1e-9,
                      f"태엽통 {HOLE_B}, 퓨지 {HOLE_F}(두 축 사이 {D_AX:g} mm), 걸이 기둥 {HOLE_A}, 멈춤 꼬치 {HOLE_S}. 모델 자리에서 옮긴 거리 {abs(XB - MODEL_XB):.1f}·{abs(XF - MODEL_XF):.1f} mm"))
    # 11. 꼬치
    fronts = dict(태엽통=(SK_B - K.BOARD_T, Z_RB_F + RING_T), 퓨지=(SK_F - K.BOARD_T, Z_RF_F + RING_T), 걸이기둥=(SK_A - K.BOARD_T, POST_SEAT[1]))
    ok = all(fr <= 40.0 + 1e-9 and fr - need >= 1.0 for fr, need in fronts.values()) and all(l % 5 == 0 for l in (SK_B, SK_F, SK_A, SK_S, HANDLE_LEN))
    ok = ok and SK_A - K.BOARD_T <= POST_H - 0.5
    rows.append(K.row("꼬치 길이·외팔 40 mm 이내", ok,
                      ", ".join(f"{k} 앞으로 {fr:g} mm(받쳐야 할 끝보다 {fr - need:.1f} mm 더)" for k, (fr, need) in fronts.items())
                      + f". 기둥 꼬치는 기둥 앞끝보다 {POST_H - (SK_A - K.BOARD_T):.1f} mm 안쪽. 길이는 모두 5 mm 단위"))
    # 12. 손잡이
    tipz = Z_HANDLE0 + HANDLE_LEN
    front_others = max(Z_RF_F + RING_T, Z_FF)
    reach = KNOB_R + K.SKEWER_D / 2
    gap_bar = D_AX - reach - LUG_R1
    rows.append(K.row("손잡이가 앞·손이 닿음", KNOB_R >= 18.0 and tipz <= 60.0 and tipz - front_others >= 20.0 and gap_bar >= 5.0,
                      f"손잡이 구멍이 축에서 {KNOB_R:g} mm, 꼬치 끝은 뒤판 앞면에서 {tipz:.1f} mm(60 이하), 퓨지 앞 고리보다 {tipz - front_others:.1f} mm 앞. "
                      f"손잡이가 도는 원과 태엽통(멈춤 턱 포함) 사이 {gap_bar:.1f} mm"))
    # 13. 되감는 힘이 마찰보다 큼(마찰계수 0.3 으로 크게 잡음. 고무줄 세기와 상관없는 비)
    mu = 0.3
    rb = K.TURN_D / 2
    bar_ratio = R_S / (mu * (1 + R_S / R_B) * rb)
    fus_ratio = r_f(PSI_U) / (mu * rb)
    rows.append(K.row("고무줄이 마찰을 이기고 되감음", bar_ratio >= 3.0 and fus_ratio >= 3.0,
                      f"꼬치 둘레 마찰(마찰계수 0.3)보다 고무줄이 태엽통을 돌리는 힘이 {bar_ratio:.1f}배, 끈이 퓨지를 돌리는 힘이 {fus_ratio:.1f}배 커요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍 지름 {K.TURN_D}, 꼭 끼는 구멍 지름 {K.FIT_D}, 꼬치 지름 {K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표: 뒤판 앞면 z = 0. 이 파일의 조립 입체가 이미 이 좌표예요."""
    def sk(name, ln):
        return skewer_at(name, ln)

    rope = _tube(rope_pts3(0.0, 40), ROPE_D / 2, 12)
    band = _tube(band_pts3(0.0), BAND_T / 2, 12)
    return dict(
        turn=0,
        view=dict(az=-26, el=20, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 앞쪽에서 만들어요.", add=[]),
            dict(text=f"B1 구멍에 {SK_A} mm 꼬치를 뒤에서 꼭 끼우고, 고무줄 걸이 기둥을 굵은 발이 뒤판 쪽으로 가게 끝까지 밀어 넣어요. "
                      f"C10 구멍에는 {SK_S} mm 멈춤 꼬치를 꽂아요.",
                 add=[dict(kind="skewer", len=SK_A, at=HOLE_A, solid=sk(HOLE_A, SK_A)),
                      dict(kind="print", file="046-post.stl", solid=post_asm()),
                      dict(kind="skewer", len=SK_S, at=HOLE_S, solid=sk(HOLE_S, SK_S))]),
            dict(text=f"G10 구멍에 {SK_B} mm 꼬치를 꽂고 멈춤 고리 1개를 뒤판 앞면까지 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_B, at=HOLE_B, solid=sk(HOLE_B, SK_B)),
                      dict(kind="ring", t=2, solid=ring_at(XB, YB, 0.0))]),
            dict(text="고무줄 한쪽 끝의 둥근 부분을 태엽통 앞쪽 걸이 핀에 먼저 걸어 둬요. 태엽통을 북이 뒤판 쪽으로 가게 꼬치에 끼워요. 뒤쪽 멈춤 턱의 빈 곳에 멈춤 꼬치가 들어가게 돌려 맞춰요. 앞에 멈춤 고리 1개로 막아요.",
                 add=[dict(kind="print", file="046-barrel.stl", solid=barrel_asm(0.0)),
                      dict(kind="ring", t=2, solid=ring_at(XB, YB, Z_RB_F))]),
            dict(text=f"O10 구멍에 {SK_F} mm 꼬치와 멈춤 고리 1개. 퓨지를 손잡이 팔이 앞으로 오게 끼우고 앞에 멈춤 고리 1개로 막아요. "
                      f"팔 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 꽂아 손잡이를 세워요.",
                 add=[dict(kind="skewer", len=SK_F, at=HOLE_F, solid=sk(HOLE_F, SK_F)),
                      dict(kind="ring", t=2, solid=ring_at(XF, YF, 0.0)),
                      dict(kind="print", file="046-fusee.stl", solid=fusee_asm(0.0)),
                      dict(kind="ring", t=2, solid=ring_at(XF, YF, Z_RF_F)),
                      dict(kind="skewer", len=HANDLE_LEN, solid=handle_asm(0.0))]),
            dict(text="고무줄의 다른 쪽 끝의 둥근 부분을 당겨 감개 위쪽을 조금 감아 돌리고, B1 걸이 기둥의 홈에 걸어요. 태엽통이 돌아가 멈춤 턱이 멈춤 꼬치에 닿으면 다 풀린 모습이에요.",
                 add=[dict(kind="buy", label=f"고무줄(접은 길이 약 {BAND_FOLD // 10} cm)", solid=band)]),
            dict(text=f"끈({ROPE_CUT // 10} cm) 한쪽 끝을 퓨지 홈 쪽에서 앞면 작은 구멍으로 꿰어 내고 앞면에서 매듭지어요. 넓은 홈에 조금 감고 위로 건너가, "
                      "태엽통 북 위쪽에서 왼쪽으로 감아 북 구멍에 꿰어 북 안쪽의 큰 구멍(창) 안에서 매요. 느슨하지 않게 매요.",
                 add=[dict(kind="buy", label=f"끈(지름 1.5 mm 면실) {ROPE_CUT // 10} cm", solid=rope)]),
            dict(text=f"손잡이를 시계 방향으로 천천히 {TURNS}바퀴 감아요. 끈이 퓨지의 가는 쪽으로 감기고 고무줄이 늘어나요. "
                      "손잡이를 잡은 힘이 처음과 끝이 비슷한지 느껴 보고, 놓아서 되돌아가는 것을 봐요.", add=[]),
        ])
