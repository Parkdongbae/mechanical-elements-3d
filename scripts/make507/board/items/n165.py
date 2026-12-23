# 165 물결 캠과 흔들막대 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m165.ts, 키트 kit/k165.ts(K165), 설계표 docs/mm507-sheets/165.md.
# 원문: 도는 운동을 곧은 왕복으로. 수직 축의 물결 바퀴(캠)가 흔들막대를 거쳐 수직 막대를 오르내리게 해요.
#
# 원본(모델 × 50 mm) 그대로: 테 반지름 19.5~22.5, 물결 다섯, 굴림대 반지름 6, 받침점에서 굴림대까지 63.1·수직 막대까지 44,
#   굴림대가 테 아랫가장자리 앞쪽에 아래에서 닿음, 수직 막대의 무게가 굴림대를 물결에 눌러 줌(스프링 없음).
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 물결 높이 7 → 5.3 mm(원본 물결은 굴림대가 미끄러지면 0.7 에서 끼고, 1초 두 바퀴에서 거의 뜸), 받침점을 캠에 견줘 23 mm 올림(흔들막대 기울기 16~23도 → 거의 수평),
#   흔들막대 왼끝은 긴 홈 대신 둥근 구멍(막대가 안내 속에서 조금 놂), 막대 끝에 동전 주머니, 캠 받침 둘을 긴 구멍 하나로, 받침점·막대 안내·캠 받침을 받침판 한 몸으로.
# 흔들막대는 왼끝을 12도 내린 각에서만 귀를 지남 — 캠을 끼우면 굴림대가 그만큼 못 올라가서 캠이 자물쇠가 됨. 막대를 들면 동전 주머니 윗면이 아래 안내 밑면에 닿아 멈춤.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 캠의 자기 좌표(뽑는 자세)는 (a, b, w): x = AX + a, z = ZC + b, y = Y_T − w.
# 캠 각 phi: 위에서 볼 때 반시계(원본과 같음). 캠의 점 psi(x = r sin, 앞 = r cos)는 psi + phi 로 감.
import io
import itertools
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 165
NAME = "물결 캠과 흔들막대"
MODEL = "m165"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 원본 값(kit/k165.ts K165 × 50) ═════════════════
U = K.UNIT
N_W, AMP0, B20 = 5, 0.07 * U, 0.15                                  # 물결 수, 원본의 물결 크기 3.5 와 둘째 항
AMP, B2 = 2.65, 0.07                                                 # 여기서 쓰는 물결(완만하게 — 굴림대가 미끄러져도 안 끼고, 빨리 돌려도 안 뜨게)
R_CAM, R_IN, RR, LR = 0.45 * U, 0.39 * U, 0.12 * U, 1.262 * U       # 22.5, 19.5, 6, 63.1
D_FA0 = (0.7 + 0.5) * U                                             # 받침점에서 캠 축까지 가로 60(원본)
D_FA = 63.0                                                         # 여기서: 흔들막대가 거의 수평이라 굴림대가 축 바로 앞에 오게(원본도 기울기 19도에서 63.1 cos 19 = 60 으로 축 바로 앞)
D_FB = (1.38 - 0.5) * U                                             # 받침점에서 수직 막대까지 가로 44
M_FY = (1.54 - 2.09) * U                                            # 받침점 높이(물결 가운데에서) -27.5
F_UP = 23.0                                                         # 받침점을 캠에 견줘 올린 거리

# ═════════════════ 자리 ═════════════════
YM = 157.5                                        # 물결 가운데 높이
F = (-20.0, YM + M_FY + F_UP)                     # 받침점 (-20, 146)
AX, ZC = F[0] + D_FA, 24.5                        # 캠 축(세로) x, 앞뒤
XB = F[0] - D_FB + 0.25                            # 안내 가운데 x(핀이 옆으로 조금 오가는 가운데)
Y_T = 172.0                                       # 캠 판 윗면
PEGS = ("B15", "E15", "K15", "R14", "B5", "I5", "R6")

# ═════════════════ 앞뒤(z)·높이 ═════════════════
T_B = 7.0                                         # 받침판 두께
CLR = 0.2                                         # 도는 곳 틈(한쪽)
RP = 3.0                                          # 굴림대 핀 반지름
RJ = 7.5                                          # 받침점 굴대 반지름
Z_J = 30.0                                        # 굴대 어깨
HUB0, FRONT = 30.4, 56.9                          # 흔들막대 통 뒤끝, 앞면
ARM0 = 51.4                                       # 흔들막대 팔 뒷면
SH_R = 49.4                                       # 굴림대가 닿는 어깨(흔들막대)
W_R = 5.0                                         # 굴림대 폭
PIN_END = 43.9                                    # 굴림대 핀 끝
RIDGE = 42.9                                      # 굴림대 뒤 벽(받침판)
R_SAFE = R_IN - 0.7                               # 테 안쪽에서 고정된 것이 넘지 않는 반지름
Y_B0, Y_B1 = 70.0, 162.0                         # 캠 받침 구멍 아래·위 끝
Y_UND = 152.4                                     # 테 밑을 지나는 받침의 가장 높은 곳
R_S = 6.4                                         # 캠 축 반지름
R_TUBE = 10.5
R_TH = 9.0                                        # 캠이 받침에 얹히는 면
# 수직 막대
BZ0, BZ1, BZC = 39.9, 48.6, 46.0                  # 막대 뒷면·앞면·옆면이 기울기 시작하는 높이
CH0 = 39.6                                        # 안내 홈 바닥
B_HW, LIP, RG_S, RG_L, RAIL_W = 11.0, 46.0, 0.8, 0.6, 5.6      # 막대 반폭, 턱 비탈, 옆 틈, 턱 틈, 안내 벽
RAILS = ((83.0, 100.0), (128.0, 157.0))           # 안내 둘(아래, 위)
EYE0, EYE1 = 49.8, 54.9                           # 흔들막대 왼끝 구멍(앞은 2 mm 벽으로 막힘)
EYE_R = 8.0
B_UP, B_DN = 6.0, 74.6                            # 핀에서 막대 위 끝·동전 주머니 윗면까지
FOOT_H = 28.0
COIN_D, COIN_T, COIN_G, N_COIN = 24.0, 1.75, 5.42, 6          # 주머니 하나에 동전 6개
PK_W, PK_D = 24.8, N_COIN * 1.75 + 0.6
PK_Z0 = BZ0 + 6.0                                 # 동전 주머니 바닥(앞뒤)
PK_X = PK_W / 2 + 1.2
# 캠
H_R, H_PSI = 18.0, 36.0                           # 손잡이 구멍: 축에서, 물결의 코(가장 낮은 곳) 위
H_DEEP = 12.0
BAR_L, BAR_T, BAR_H, NOTCH_H = 22.0, 3.6, 9.4, 3.0
BAR_Y0 = Y_B0 - 0.4 - BAR_H                                     # 빗장 밑(걸쳐진 자리)
WIN_HW, WIN0, WIN1 = 2.1, Y_T - Y_B0, Y_T - BAR_Y0 - 0.3              # 빗장 창(w)
S_END = WIN1 + 4.7                                # 캠 축 끝(w)
SK_H, SK_AX, SK_P, SK_B = 45, 100, 15, 15
AXSK_Y0 = BAR_Y0 + BAR_H - NOTCH_H               # 캠 꼬치 아래 끝(빗장 홈 바닥)
SK_BACK = -8.0
CONE = 46.0                                       # 귀 밑면의 기울기(뽑을 때 45도 안쪽)
EAR_OUT, EAR_W, KEY_ALLOW = 3.4, 3.6, 0.35
KEY_B, NOTCH = 12.0, 45.0                         # 흔들막대를 끼우는 각(왼끝이 내려간 쪽 — 캠을 끼우면 굴림대가 이만큼 못 올라감), 통의 열쇠 홈 둘의 방향(마주 봄)
HUB_R = 14.0                                      # 흔들막대 통 바깥 반지름
Z_EAR = FRONT + 0.4

HAND, HOLD, PEG_PULL, PAIN = 10.0, 50.0, 15.0, 140.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1                 # 0.847
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
CLOSE_NEED = FING_D * 1.1
TIP = 60.0
TOL_V = 0.01
RHO = 1.24e-3                                     # PLA 그램 / 세제곱 mm


# ═════════════════ 기구: 굴림대를 물결에 아래에서 대는 높이(키트 rollY165 와 같은 정의, 틈 0) ═════════════════
def edge(psi, model=False):
    """테 아랫가장자리 높이. model = 원본의 물결"""
    a, b2 = (AMP0, B20) if model else (AMP, B2)
    return YM + a * (np.cos(N_W * psi) - b2 * np.cos(2 * N_W * psi))


def roll_y(phi, ox, z0=SH_R - 0.2 - W_R - ZC, model=False):
    """굴림대 가운데가 축에서 ox 떨어졌을 때 (높이, 닿는 점의 가로 어긋남). z0 = 굴림대 뒷면(축에서 앞으로)"""
    ts = np.linspace(0.0, 1.0, 6)[:, None]
    lo, hi, best = -RR, RR, None
    for _ in range(5):
        dx = np.linspace(lo, hi, 81)
        gx, xs = np.broadcast_to(dx, (6, 81)), ox + dx
        zi, zo = np.maximum(z0, np.sqrt(np.maximum(0.0, R_IN ** 2 - xs ** 2))), np.sqrt(np.maximum(0.0, R_CAM ** 2 - xs ** 2))      # 테와 굴림대가 앞뒤로 겹치는 곳
        y = np.where(zo >= zi, edge(np.arctan2(xs, zi + (zo - zi) * ts) - phi, model) - np.sqrt(np.maximum(0.0, RR * RR - gx * gx)), 1e9)
        i = np.unravel_index(np.argmin(y), y.shape)
        best, st = (float(y[i]), float(gx[i])), (hi - lo) / 80
        lo, hi = max(-RR, best[1] - 2 * st), min(RR, best[1] + 2 * st)
    return best


def solve_pose(phi, fy=F[1], z0=SH_R - 0.2 - W_R - ZC, model=False):
    b = 0.1
    for _ in range(16):
        y, cx = roll_y(phi, LR * math.cos(b) - (D_FA0 if model else D_FA), z0, model)
        b = math.asin(max(-1.0, min(1.0, (y - fy) / LR)))
    return b, cx


@lru_cache(None)
def table(fy=F[1], z0=SH_R - 0.2 - W_R - ZC, m=720, model=False):
    """물결 하나(72도)를 캠 0.1도마다: phi, beta(흔들막대 각), 닿는 점 어긋남, dbeta/dphi, d2beta/dphi2"""
    ph = np.arange(m) * TAU / N_W / m
    o = np.array([solve_pose(p, fy, z0, model) for p in ph])
    b, d = o[:, 0], ph[1]
    return ph, b, o[:, 1], (np.roll(b, -1) - np.roll(b, 1)) / (2 * d), (np.roll(b, -1) - 2 * b + np.roll(b, 1)) / d ** 2


def pin_y(b, fy=F[1]):
    return fy - D_FB * np.sin(b)


def kin(phi):
    ph, b, *_ = table()
    p = (phi % (TAU / N_W)) / ph[1]
    i = int(p) % len(b)
    bb = b[i] + (p - int(p)) * (b[(i + 1) % len(b)] - b[i])
    return dict(phi=phi, b=float(bb), roll=(F[0] + LR * math.cos(bb), F[1] + LR * math.sin(bb)), pin=float(pin_y(bb)), px=F[0] - D_FB * math.cos(bb))


@lru_cache(None)
def kin_stats(fy=F[1], model=False):
    ph, b, cx, *_ = table(fy, model=model)
    y = pin_y(b, fy)
    s = fy + LR * np.sin(b)
    return dict(b0=b.min() / DEG, b1=b.max() / DEG, y0=float(y.min()), y1=float(y.max()), stroke=float(y.max() - y.min()), roll=float(s.max() - s.min()),
                press=float(np.degrees(np.arcsin(np.abs(cx).max() / RR))), pl=float(ph[np.argmin(y)]), ph=float(ph[np.argmax(y)]), pb=float(ph[np.argmax(b)]))


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _box(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def along_y(prof, y0, y1):
    """(가로, 앞뒤) 단면을 y0~y1 로 늘인 입체"""
    return K.prism(prof, 0.0, y1 - y0).rotate((90.0, 0.0, 0.0)).translate((0.0, y1, 0.0))


def along_x(prof, x0, x1):
    """(높이, 앞뒤) 단면을 x0~x1 로 늘인 입체"""
    return K.prism(prof, 0.0, x1 - x0).rotate((90.0, 0.0, 90.0)).translate((x0, 0.0, 0.0))


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - gap <= q[i + 3] and q[i] - gap <= p[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def wave_ring(ri, ro, w0, top_fn, n=720):
    """축 +z 고리: 바닥 z = w0, 윗면 높이 top_fn(psi). 점은 (r sin, r cos). GLM 이 짠 함수(부피·물샐틈을 대조해 줄여 씀)"""
    psi = TAU * np.arange(n) / n
    top, zb = np.asarray(top_fn(psi), float), np.full(n, float(w0))
    s, c = np.sin(psi), np.cos(psi)
    v = np.concatenate([np.stack([r * s, r * c, z], axis=1) for r, z in ((ri, zb), (ro, zb), (ri, top), (ro, top))]).astype(np.float32)
    i = np.arange(n)
    o, t, u = i + n, i + 2 * n, i + 3 * n
    i2, o2, t2, u2 = (np.roll(q, -1) for q in (i, o, t, u))
    tri = np.concatenate([np.stack(q, axis=1) for q in ((o, i2, i), (o, o2, i2), (t, u2, u), (t, t2, u2), (i, i2, t2), (i, t2, t), (o, u2, o2), (o, u, u2))]).astype(np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=v, tri_verts=np.ascontiguousarray(tri)))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=v, tri_verts=np.ascontiguousarray(tri[:, [0, 2, 1]])))
    return m


def lever_plan(xl, xr, hub_r, h_hub, h_l, h_r, end_r, fillet=3.0):
    """지렛대 앞모습(원점 = 받침점). GLM 이 짠 함수(줄여 씀)"""
    arm = lambda x, h: Polygon([(0.0, h_hub / 2), (x, h / 2), (x, -h / 2), (0.0, -h_hub / 2)]).buffer(0)   # noqa: E731
    return unary_union([arm(-xl, h_l), arm(xr, h_r), circ(hub_r), circ(end_r, (xr, 0.0))]).buffer(fillet).buffer(-fillet)


def rail_profiles(hw, z0, z1, zc, slope_deg, gap_s, gap_l, wall, base_t):
    """미끄럼 막대와 안내의 가로 단면(n157 에서 가져옴)"""
    th = math.radians(slope_deg)
    tan_t, sin_t, cos_t = math.tan(th), math.sin(th), math.cos(th)
    dx = (z1 - zc) / tan_t
    slider = Polygon([(-hw, z0), (hw, z0), (hw, zc), (hw - dx, z1), (-hw + dx, z1), (-hw, zc)])
    x_tip = hw + gap_l / sin_t - dx
    zc_r = z1 - (hw + gap_s - x_tip) * tan_t
    rail = lambda s: Polygon([(s * (hw + gap_s), base_t - 0.05), (s * (hw + gap_s), zc_r), (s * x_tip, z1), (s * (hw + gap_s + wall), z1), (s * (hw + gap_s + wall), base_t - 0.05)])   # noqa: E731
    return slider, rail(1.0), rail(-1.0)


def ear_top(z0):
    return z0 + EAR_OUT * math.tan(CONE * DEG) + 1.0


def ear(r_pin, ang, z0, x=0.0, y=0.0):
    """돌려 거는 귀 둘(n157 의 귀를 마주 보게 둘 둔 것)"""
    top, tn = ear_top(z0), math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(r_pin - 0.5, r_pin - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    tab = _box(-r_pin - EAR_OUT, r_pin + EAR_OUT, -EAR_W / 2, EAR_W / 2, z0 - 1.0, top + 1.0)
    return (tab ^ cone).rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def ear_plan(r_pin, ang):
    g = box(-r_pin - EAR_OUT, -EAR_W / 2, r_pin + EAR_OUT, EAR_W / 2).difference(circ(r_pin))
    return affinity.rotate(g, ang, origin=(0, 0))


def key_hole(r_pin, ang):
    e = r_pin + EAR_OUT + KEY_ALLOW
    g = box(-e, -(EAR_W / 2 + KEY_ALLOW), e, EAR_W / 2 + KEY_ALLOW)
    return unary_union([circ(r_pin + CLR), affinity.rotate(g, ang, origin=(0, 0))])


# ═════════════════ 입체 ═════════════════
B_PROF, RAIL_R, RAIL_L = rail_profiles(B_HW, BZ0, BZ1, BZC, LIP, RG_S, RG_L, RAIL_W, CH0)
RAIL_XO = B_HW + RG_S + RAIL_W
PEG_XY = [K.hole(h) for h in PEGS]


R_CONE = R_TH - 0.3 + (Y_T - Y_B1) - 0.4 - 3.9    # 판과 축을 잇는 원뿔의 큰 반지름(판에서)


@lru_cache(None)
def cam_local():
    """물결 캠(뽑는 자세: 판 윗면이 바닥, 축이 위로). 판 + 물결 테 + 원뿔 허브 + 축 + 손잡이 자리"""
    hx, hy = H_R * math.sin(H_PSI * DEG), H_R * math.cos(H_PSI * DEG)
    m = _cyl(R_IN + 1.0, 0.02, 4.0, n=180) + wave_ring(R_IN, R_CAM, 0.0, lambda p: Y_T - edge(p))
    m = m + _cone(R_CONE, R_TH - 0.3, 3.9, 3.9 + R_CONE - (R_TH - 0.3), n=96).rotate((0.0, 0.0, 0.17)) + _cyl(R_TH, 3.0, Y_T - Y_B1, n=96) + _cyl(R_S, Y_T - Y_B1 - 0.1, S_END, n=96)
    m = m + _cyl(4.9, 0.0, H_DEEP + 0.6, hx, hy) + _cone(4.9, 1.2, H_DEEP + 0.59, H_DEEP + 4.29, hx, hy)       # 손잡이 구멍을 2 mm 살로 감싸고 끝은 45도로 좁아짐
    m = m - _cyl(K.FIT_D / 2, -1.0, H_DEEP, hx, hy, 48) - _cone(K.FIT_D / 2, 0.4, H_DEEP - 0.01, H_DEEP + (K.FIT_D / 2 - 0.4), hx, hy, 48)
    w1, r1 = Y_T - AXSK_Y0 + 0.2, K.FIT_D / 2
    m = m - _cyl(r1, -1.0, w1, n=48) - _cone(r1, 0.4, w1 - 0.01, w1 + r1 - 0.4, n=48)
    win = Polygon([(-WIN_HW, WIN0), (WIN_HW, WIN0), (WIN_HW, WIN1), (0.0, WIN1 + WIN_HW), (-WIN_HW, WIN1)])
    return m - along_x(win, -12.0, 12.0)


def cam_place(m, phi):
    """캠의 자기 좌표 → 조립 좌표(캠 각 phi)"""
    return m.rotate((0.0, 0.0, -phi / DEG)).rotate((90.0, 0.0, 0.0)).translate((AX, Y_T, ZC))


@lru_cache(None)
def latch_local():
    """캠 빗장: 납작한 막대. 가운데 위쪽에 꼬치 끝이 들어가는 홈. (길이, 높이) 평면으로 눕혀 뽑음"""
    n = K.SKEWER_D / 2 + 0.35
    return K.prism(box(-BAR_L / 2, 0.0, BAR_L / 2, BAR_H).difference(box(-n, BAR_H - NOTCH_H, n, BAR_H + 1)), -BAR_T / 2, BAR_T / 2)


def latch_asm(phi):
    """빗장(조립 좌표): 캠과 함께 돎"""
    return latch_local().rotate((0.0, phi / DEG, 0.0)).translate((AX, BAR_Y0, ZC))


@lru_cache(None)
def rod_plan():
    return unary_union([lever_plan(D_FB, LR, HUB_R, 20.0, 13.0, 13.0, 6.5), circ(EYE_R, (-D_FB, 0.0))]).buffer(3.0).buffer(-3.0)


@lru_cache(None)
def rod_local():
    """흔들막대: 원점 = 받침점, +x 가 굴림대 쪽. 통(열쇠 홈), 굴림대 핀, 왼끝 구멍(앞은 2 mm 벽으로 막힘)"""
    m = K.prism(rod_plan(), ARM0, FRONT) + _cyl(HUB_R, HUB0, FRONT, n=96) + _cyl(EYE_R - 0.05, EYE0, FRONT - 0.5, -D_FB, 0.0)
    m = m - _cyl(K.TURN_D / 2, EYE0 - 1.0, EYE1 + 0.1, -D_FB, 0.0)
    m = m + _cyl(4.3, SH_R, ARM0 + 0.1, LR, 0.0) + _cyl(RP, PIN_END, ARM0 + 0.1, LR, 0.0)
    return m - K.prism(key_hole(RJ, NOTCH), HUB0 - 1.0, FRONT + 1.0)


@lru_cache(None)
def roller_local():
    return _cyl(RR, 0.0, W_R, n=180) - _cyl(RP + CLR, -1.0, W_R + 1.0, n=96)


ROLL_Z = SH_R - 0.2 - W_R


FOOT_X, FOOT_Z = PK_X + PK_W / 2 + 2.4, PK_Z0 + PK_D + 3.4        # 동전 주머니 반폭, 앞면


def pocket_prof(sg):
    """동전 주머니 속의 가로 단면(가로, 앞뒤): 앞은 양옆 턱이 동전을 잡음(턱 밑은 45도)"""
    zb, zt, x0, x1 = PK_Z0, PK_Z0 + PK_D, sg * PK_X - PK_W / 2, sg * PK_X + PK_W / 2
    return Polygon([(x0, zb), (x1, zb), (x1, zt), (x1 - 3.2, zt + 3.2), (x1 - 3.2, zt + 9), (x0 + 3.2, zt + 9), (x0 + 3.2, zt + 3.2), (x0, zt)])


@lru_cache(None)
def bar_local():
    """수직 막대: 원점 = 핀(높이), 앞뒤는 조립 좌표. 핀 꼬치 구멍, 옆면은 안내 턱 밑에 물리는 비탈, 아래 끝에 동전 주머니 둘"""
    y0 = -B_DN - FOOT_H
    foot = _box(-FOOT_X, FOOT_X, y0, -B_DN, BZ0, FOOT_Z)
    for sg in (-1, 1):
        foot = foot - along_y(pocket_prof(sg), y0 + 2.4, -B_DN + 1.0)
    return along_y(B_PROF, -B_DN - 0.02, B_UP) + foot - _cyl(K.FIT_D / 2, BZ0 - 1.0, BZ1 + 1.0, n=48)


def coins(x, y):
    """동전(막대 핀 높이 y)"""
    out = mf.Manifold()
    for s in (-1, 1):
        out = out + _cyl(COIN_D / 2, PK_Z0 + 0.1, PK_Z0 + 0.1 + N_COIN * COIN_T, x + s * PK_X, y - B_DN - FOOT_H + 2.4 + COIN_D / 2 + 0.05, 96)
    return out


@lru_cache(None)
def base_plan():
    fx, fy = F
    g = [box(XB - 26.0, 56.0, XB + 24.0, 167.0), box(XB, 112.0, 12.0, 171.0), box(XB, 112.0, 30.0, Y_UND), box(18.0, Y_B0, 80.0, Y_UND), box(58.0, 56.0, 80.0, 90.0), box(XB, 60.0, 14.0, 100.0), box(XB, 84.0, 30.0, 114.0)]
    g += [circ(6.7, p) for p in PEG_XY]
    p = unary_union(g).buffer(3.0).buffer(-3.0).buffer(-3.0).buffer(3.0)
    return p.difference(unary_union([box(AX - 17.0, Y_UND, AX + 17.0, 200.0), box(AX - 16.5, 0.0, AX + 16.5, Y_B0)]))


def bore_prof():
    """캠 축 구멍(뉘어 뽑으므로 천장은 45도 물방울 모양)"""
    r = R_S + CLR
    q = r / math.sqrt(2)
    return unary_union([circ(r, (AX, ZC), 64), Polygon([(AX - q, ZC + q), (AX, ZC + r * math.sqrt(2)), (AX + q, ZC + q)])])


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판 + 받침점 굴대(귀) + 캠 받침 기둥 + 막대 안내 둘"""
    fx, fy = F
    m = K.prism(base_plan(), 0.0, T_B)
    m = m + _cone(14.0, 9.0, T_B - 0.05, T_B + 5.0, fx, fy) + _cyl(9.0, T_B - 0.05, Z_J, fx, fy, 96) + _cyl(RJ, Z_J - 0.05, ear_top(Z_EAR), fx, fy, 96) + ear(RJ, KEY_B + NOTCH, Z_EAR, fx, fy)
    # 캠 받침
    safe = circ(R_SAFE, (AX, ZC), 128)
    tube = circ(R_TUBE, (AX, ZC), 96)
    ridge = box(AX - 4.5, ZC, AX + 4.5, RIDGE).intersection(safe)
    m = m + along_y(unary_union([box(AX - R_TUBE, T_B - 0.05, AX + R_TUBE, ZC), tube]), Y_B0, Y_UND - 0.02)
    # 테 안쪽으로 올라간 통: 밑은 45도 물방울 모양, 뒤 끝은 45도 비탈(뉘어 뽑아도 뜬 면이 없고, 도는 손잡이 자리와 안 닿음)
    q = R_TUBE / math.sqrt(2)
    drop = unary_union([tube, Polygon([(AX - q, ZC - q), (AX, ZC - 2 * q), (AX + q, ZC - q)]), box(AX - 2.4, 5.0, AX + 2.4, ZC)]).buffer(0.01).simplify(0.004)
    m = m + (along_y(drop, Y_UND - 0.05, Y_B1) - along_x(Polygon([(Y_UND - 1.0, 5.0), (Y_UND + 40.0, 46.0), (Y_UND + 40.0, 0.0), (Y_UND - 1.0, 0.0)]), AX - 20.0, AX + 20.0))
    m = m + along_y(ridge, Y_B0 + 0.02, 154.0)
    m = m - along_y(bore_prof(), Y_B0 - 1.0, Y_B1 + 1.0)
    # 막대 안내
    void = Polygon([(-10.0, T_B), (10.0, T_B), (10.0, 19.0), (0.0, 29.0), (-10.0, 19.0)])
    leg = unary_union([box(-RAIL_XO, T_B - 0.05, RAIL_XO, CH0).difference(void), RAIL_R, RAIL_L])
    for y0, y1 in RAILS:
        m = m + along_y(leg, y0, y1).translate((XB, 0.0, 0.0))
    for p in PEG_XY:
        m = m - _cyl(K.FIT_D / 2, -1.0, T_B + 1, *p, 32)
    return m


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def board_solid():
    b = _box(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)
    for p in PEG_XY:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *p, 32)
    return b


def base_floor():
    return _box(K.BOARD_X[0], K.BOARD_X[1], 0.0, K.BASE_TOP, -K.BOARD_T, 70.0)


PEG_NAMES = [f"받침 꼬치 {i + 1}" for i in range(len(PEGS))]
STATIC = ("받침판", "뒤판", "바닥판") + tuple(PEG_NAMES)


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": base_floor()}
    for n, p in zip(PEG_NAMES, PEG_XY):
        d[n] = _sk(*p, SK_BACK, SK_BACK + SK_P)
    return d


def handle_xz(phi):
    a = H_PSI * DEG + phi
    return AX + H_R * math.sin(a), ZC + H_R * math.cos(a)


HAND_Y0 = Y_T - H_DEEP
HAND_Y1 = HAND_Y0 + SK_H


def _sky(x, z, y0, y1, r=None):
    """세로 꼬치(또는 원기둥)"""
    return _cyl(r or K.SKEWER_D / 2, 0.0, y1 - y0, n=48).rotate((90.0, 0.0, 0.0)).translate((x, y1, z))


def rod_place(m, b, dx=0.0, dy=0.0):
    return m.rotate((0.0, 0.0, b / DEG)).translate((F[0] + dx, F[1] + dy, 0.0))


def movers(t):
    phi, b, y = t["phi"], t["b"], t["pin"]
    hx, hz = handle_xz(phi)
    rx, ry = t["roll"]
    return {
        "물결 캠": cam_place(cam_local(), phi),
        "캠 빗장": latch_asm(phi),
        "캠 꼬치": _sky(AX, ZC, AXSK_Y0, AXSK_Y0 + SK_AX),
        "손잡이 꼬치": _sky(hx, hz, HAND_Y0, HAND_Y1),
        "흔들막대": rod_place(rod_local(), b),
        "캠 쪽 굴림대": roller_local().translate((rx, ry, ROLL_Z)),
        "막대 핀 꼬치": _sk(t["px"], y, BZ0, BZ0 + SK_B),
        "수직 막대": bar_local().translate((t["px"], y, 0.0)),
        "동전": coins(t["px"], y),
    }


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


# ═════════════════ 무게 ═════════════════
@lru_cache(None)
def masses(fill=1.0):
    """(수직 막대 묶음 g, 흔들막대 g, 받침점 둘레 관성 g mm2, 무게중심이 굴림대 쪽으로 치우친 거리 mm). fill = 출력 부품 채움 비율(동전은 그대로)"""
    import trimesh
    rod = K.to_mesh(rod_local())
    mr = rod.volume * RHO * fill
    ir = float(rod.moment_inertia[2, 2] + rod.volume * (rod.center_mass[0] ** 2 + rod.center_mass[1] ** 2)) * RHO * fill
    ro = float(roller_local().volume()) * RHO * fill
    mb = float(bar_local().volume()) * RHO * fill + 2 * N_COIN * COIN_G
    return mb, mr + ro, ir + ro * (LR ** 2 + RR ** 2 / 2), (mr * rod.center_mass[0] + ro * LR) / (mr + ro)


# ═════════════════ 힘(모든 접촉 같은 마찰) ═════════════════
Z_P, Z_Q = ROLL_Z + W_R / 2, (EYE0 + EYE1) / 2    # 힘을 받는 앞뒤 자리(굴림대, 막대 핀)
R_PIN = K.TURN_D / 2
HUB_A, HUB_B = HUB0 + 0.5, FRONT - 0.5
LAM = 1.0 / math.cos(LIP * DEG)
Z_LIP = (BZC + BZ1) / 2
L_G = RAILS[1][1] - RAILS[0][0]                   # 안내 둘의 바깥 끝 사이


@lru_cache(None)
def bar_cg(fill=1.0):
    """수직 막대 + 동전의 무게중심 앞뒤 자리"""
    b = K.to_mesh(bar_local())
    m, c = b.volume * RHO * fill, 2 * N_COIN * COIN_G
    return float((m * b.center_mass[2] + c * (PK_Z0 + 0.1 + N_COIN * COIN_T / 2)) / (m + c))


def bar_grip(V, we, mu, lat=0.0, fill=1.0, hold=0.0):
    """안내가 막대에서 받는 누르는 힘의 합. 막대는 핀에 매달려 있고 안내와의 틈이 핀이 옆으로 가는 거리보다 넓어 옆으로 밀리지 않음(row 「매달림」이 입체로 봄).
    안내가 받는 것은 짝힘뿐: 앞뒤로 핀 힘 V 와 무게(빨라짐 몫을 넣은 we)가 어긋난 만큼, 손으로 누르는 힘 hold 는 주머니의 앞이나 뒤 끝을 누른다고 봄, 옆으로 핀 마찰이 막대를 돌리려는 만큼. 앞 턱은 비탈이라 LAM 배"""
    f = math.sin(math.atan(mu))
    zf = (BZ0 + LAM * Z_LIP) / (1 + LAM)
    pitch = (np.abs((V - hold) * (Z_Q - zf) - we * (bar_cg(fill) - zf)) + hold * max(Z_Q - BZ0, PK_Z0 + PK_D + 3.4 - Z_Q)) / L_G
    return (1 + LAM) * pitch + 2 * f * R_PIN * np.abs(V) / L_G + lat


def solve(tb, idx, mu, drn, mb, mr, xr, ir=0.0, w=0.0, hold=0.0, settle=0, roll=True, iters=1500, fill=1.0):
    """캠이 drn 쪽(+1 반시계)으로 돌 때 각 자세(idx)의 힘. 단위 뉴턴·mm·g, w = 캠 각속도(rad/s), hold = 수직 막대를 누르는 힘.
    settle = 0: 캠이 도는 데 따른 움직임, +1·-1: 멈춘 순간 마찰을 그 방향(흔들막대 각이 늘려는 쪽 +1)으로 봄.
    돌려줌 dict: P 굴림대가 받는 힘(물결 → 굴림대), Q 막대 쪽 굴림대 힘, R1·R2 통 두 끝의 힘, T 캠이 도는 데 드는 돌림힘(받침 마찰 뺌), grip, ok"""
    _, b, cx, db, ddb = (np.asarray(v)[idx] for v in tb)
    g = 9.81e-3
    s, c = np.sin(b), np.cos(b)
    bd, bdd = db * drn * w, ddb * w * w
    sb = np.sign(db * drn) if settle == 0 else np.full(len(b), float(settle))
    f = math.sin(math.atan(mu))
    d_p = math.asin(f * (RP + CLR) / RR) if roll else math.atan(mu)                 # 굴림대가 구르면 핀 마찰만큼만 기욺
    nx, ny = -cx / RR, -np.sqrt(1 - (cx / RR) ** 2)                                  # 물결이 굴림대를 미는 쪽
    tx, ty = -ny, nx
    dv = drn if settle == 0 else -np.sign(db) * settle * -1.0
    px, py = nx * math.cos(d_p) + dv * tx * math.sin(d_p), ny * math.cos(d_p) + dv * ty * math.sin(d_p)
    qx, qy = LR * c + cx, LR * s + np.sqrt(RR ** 2 - cx ** 2)                        # 닿는 점(받침점에서)
    mp = qx * py - qy * px
    ax, ay = -D_FB * c, -D_FB * s
    acc = -D_FB * (c * bdd - s * bd ** 2)                                            # 수직 막대 가속도(위아래), 옆
    lat = mb * np.abs(D_FB * (s * bdd + c * bd ** 2)) * 1e-6
    sy = -sb
    zero = np.zeros_like(b)
    ang = np.arctan2(LR * c + cx + F[0] - AX, Z_P - ZC)
    axl = mu * np.abs(np.sin(ang))                                                   # 닿는 점에서 테가 앞뒤로도 움직여 굴림대를 앞뒤로 미는 힘(P 에 대한 비)
    P, N, grip, Rs, dead = zero.copy(), zero.copy(), zero.copy(), zero.copy(), np.zeros(len(b), bool)
    R1 = R2 = None
    for _ in range(iters):
        V = mb * acc * 1e-6 + mb * g + hold + sy * mu * grip
        N1, H = V, zero
        g1 = bar_grip(V, mb * acc * 1e-6 + mb * g, mu, lat, fill, hold)
        mq = ax * -V - ay * -H
        P1 = (ir * bdd * 1e-6 - mq + mr * g * xr * c + sb * f * ((RJ + CLR) * Rs + R_PIN * np.abs(V)) + sb * mu * axl * np.abs(P) * D_FB) / mp
        fx, fy = P1 * px, P1 * py
        gx, gy = -H, -V
        W = mr * g
        R2 = (-(fx * (Z_P - HUB_A) + gx * (Z_Q - HUB_A)) / (HUB_B - HUB_A), -(fy * (Z_P - HUB_A) + gy * (Z_Q - HUB_A)) / (HUB_B - HUB_A) + W / 2)
        R1 = (-(fx + gx) - R2[0], -(fy + gy) + W - R2[1])
        R = np.hypot(*R1) + np.hypot(*R2)
        dl = np.abs(P1 - P) + np.abs(N1 - N) + np.abs(g1 - grip) + np.abs(R - Rs)
        dead |= ~np.isfinite(P1) | (np.abs(P1) > 1e5 * (1 + hold))
        P, N, grip, Rs = (np.where(dead, 0.0, v) for v in (P1, N1, g1, R))
        if (dl[~dead] < 1e-8 * (1 + np.abs(P[~dead]))).all():
            break
    else:
        dead |= dl > 1e-5 * (1 + np.abs(P))
    tq = -(P * px) * np.cos(ang) * np.hypot(LR * c + cx + F[0] - AX, Z_P - ZC)       # 굴림대가 캠을 거꾸로 미는 돌림힘(가로 힘 곱하기 앞뒤 팔)
    return dict(P=P, N=N, V=V, H=H, R1=R1, R2=R2, grip=grip, T=-tq * drn, dead=dead, px=px, py=py, b=b, s=sb)


def _idx(step=1):
    return np.arange(0, len(table()[0]), step)


def rising(tb, drn, idx):
    """수직 막대가 올라가는(캠이 굴림대를 누르는) 자세"""
    return idx[np.asarray(tb[3])[idx] * drn < -1e-9]


def lock_mu(fy=F[1], roll=True, z0=ROLL_Z - ZC, step=4, hi=2.0):
    """막대가 올라갈 때 잠기기 시작하는 마찰 계수(두 방향, 물결 하나 전체). 돌려줌 (값, 방향, 캠 각 도)"""
    tb = table(fy, z0)
    m = masses()

    def bad(mu):
        for drn in (1, -1):
            i = rising(tb, drn, _idx(step))
            r = solve(tb, i, mu, drn, m[0], m[1], m[3], roll=roll)
            k = r["dead"] | (r["P"] <= 0)
            if k.any():
                return drn, float(tb[0][i[np.argmax(k)]] / DEG)
        return None
    lo, at = 0.0, bad(hi)
    if at is None:
        return hi, 0, 0.0
    while hi - lo > 0.004:
        q = (lo + hi) / 2
        a = bad(q)
        if a:
            hi, at = q, a
        else:
            lo = q
    return (lo,) + at


def return_ratio(mu, fill):
    """굴림대가 물결에서 뜬 채(P = 0) 막대가 내려올 때: 무게가 흔들막대를 돌리는 돌림힘 ÷ 마찰(받침점 굴대·막대 핀 굴림대·안내)이 막는 돌림힘, 가장 작은 값"""
    mb, mr, _, xr = masses(fill)
    g, f = 9.81e-3, math.sin(math.atan(mu))
    b = np.asarray(table()[1])[::10]
    V = mb * g
    for _ in range(300):
        V = mb * g - mu * float(bar_grip(V, mb * g, mu, 0.0, fill))
    a = (Z_Q - HUB_A) / (HUB_B - HUB_A)
    drive = mb * g * D_FB * np.cos(b) - mr * g * xr * np.cos(b)
    fr = (mb * g - V) * D_FB * np.cos(b) + f * ((RJ + CLR) * (V * (abs(a) + abs(1 - a)) + mr * g) + R_PIN * V)
    return float((drive / fr).min())


def fast_press(mu, rps, fill, fy=F[1], step=2, model=False):
    """캠을 1초에 rps 바퀴로 돌릴 때 굴림대가 물결을 누르는 힘의 (최솟값, 최댓값, 그때 캠 각). 최솟값이 0 보다 크면 안 뜸"""
    tb, out = table(fy, model=model), []
    mb, mr, ir, xr = masses(fill)
    for drn in (1, -1):
        i = _idx(step)
        r = solve(tb, i, mu, drn, mb, mr, xr, ir, TAU * rps, fill=fill)
        p = np.where(r["dead"], -9.0, r["P"])
        k = int(np.argmin(p))
        out.append((float(p[k]), float(p.max()), float(tb[0][i[k]] / DEG), drn))
    return min(out)


@lru_cache(None)
def lift_rps(mu, fy=F[1], model=False):
    """굴림대가 물결에서 뜨기 시작하는 빠르기(1초에 몇 바퀴, 채움 40·100퍼센트 중 나쁜 쪽). 따라가는 데 드는 힘은 빠르기의 제곱으로 자라므로
    (이 값 나누기 돌리는 빠르기)의 제곱 = 마찰을 뺀 무게가 주는 힘이 따라가는 데 드는 힘의 몇 배인가"""
    lo, hi = 0.0, 12.0
    while hi - lo > 0.01:
        q = (lo + hi) / 2
        lo, hi = (q, hi) if all(fast_press(mu, q, f, fy, 6, model)[0] > 0 for f in (1.0, 0.4)) else (lo, q)
    return lo


# ═════════════════ 손 힘·붙잡기 ═════════════════
Y_HAND = HAND_Y1 - FING_L / 2                     # 손가락이 미는 높이(꼬치 끝 15 mm 의 가운데)
R_JC = R_S + CLR


def cam_drag(fh, ft, fv, mu):
    """손 힘(바깥쪽 fh, 도는 쪽 ft, 위아래 fv)이 손잡이 가운데에 걸릴 때 캠 받침이 막는 돌림힘. 구멍 천장이 45도 물방울 모양이라 두 줄로 닿는다고 보고 루트 2 배,
    기운 만큼 위·아래 두 끝이 따로 눌리고(한쪽만 닿음), 위아래 힘은 얹히는 면(반지름 R_TH)이나 빗장이 받음"""
    L, e = Y_B1 - Y_B0, Y_HAND - Y_B1
    top = math.hypot(fh * (1 + e / L) + fv * H_R / L, ft * (1 + e / L))
    bot = math.hypot(fh * e / L + fv * H_R / L, ft * e / L)
    return math.sqrt(2) * math.sin(math.atan(mu)) * R_JC * (top + bot) + mu * abs(fv) * (R_TH + R_JC) / 2


def hand_lock(radial, tilt):
    """손 힘이 도는 쪽에서 바깥으로 radial 도, 위아래로 tilt 도 치우칠 때 캠이 잠기기 시작하는 마찰 계수"""
    a, t = radial * DEG, tilt * DEG
    fv, h = math.sin(t), math.cos(t)
    ft, fh = h * math.cos(a), h * math.sin(a)
    lo, hi = 0.0, 5.0
    while hi - lo > 1e-3:
        mu = (lo + hi) / 2
        lo, hi = (mu, hi) if ft * H_R > max(cam_drag(fh, ft, fv, mu), cam_drag(-fh, ft, fv, mu)) else (lo, mu)
    return lo


@lru_cache(None)
def drive_need(mu, rps=0.0, roll=True):
    """캠이 도는 데 드는 돌림힘(굴림대가 누르는 힘 때문, 받침 마찰 몫도 더함)의 최댓값"""
    tb, m, w = table(), masses(), 0.0
    for drn in (1, -1):
        i = _idx(2)
        r = solve(tb, i, mu, drn, m[0], m[1], m[3], m[2] if rps else 0.0, TAU * rps, roll=roll)
        p = np.abs(r["P"])
        extra = math.sqrt(2) * math.sin(math.atan(mu)) * R_JC * p * (1 + 2 * (R_CAM + 5.0) / (Y_B1 - Y_B0)) + mu * p * BAR_L / 2      # 위로 밀린 캠은 빗장 끝까지가 기둥 밑에 쓸림
        w = max(w, float((np.where(r["dead"], 1e9, r["T"] + extra)).max()))
    return w


@lru_cache(None)
def hold_cases():
    """가) 수직 막대를 손으로 HOLD 까지 붙잡고(누르고) 손잡이를 손 10 N 으로 억지로 돌림(손 돌림힘이 모자라면 그만큼만), 나) 캠을 붙잡고 수직 막대를 HOLD 로 누름.
    마찰 0·0.2·0.3·0.5(0.2·0.5 는 굴림대가 미끄러지는 경우도), 두 방향, 캠 0.1도마다. 돌려줌: 힘 묶음 목록"""
    tb, m, out = table(), masses(), []
    for mu, roll in ((0.0, True), (0.2, True), (0.3, True), (0.5, True), (0.2, False), (0.5, False)):
        for drn in (1, -1):
            up = rising(tb, drn, _idx())
            down = np.setdiff1d(_idx(), up)
            for idx, lim in ((up, True), (up, False), (down, False)):
                if lim is False and idx is up and mu > 0:
                    continue
                r = solve(tb, idx, mu, drn, m[0], m[1], m[3], hold=HOLD, roll=roll)
                k = np.minimum(1.0, HAND * H_R / np.maximum(r["T"], 1e-9)) if lim else np.ones(len(idx))
                k = np.where(r["dead"], np.nan, k)
                out.append(dict(mu=mu, P=r["P"] * k, px=r["px"], py=r["py"], V=r["V"] * k, R1=np.array(r["R1"]) * k, R2=np.array(r["R2"]) * k, b=r["b"], grip=r["grip"] * k,
                                cx=np.asarray(tb[2])[idx]))
    return out


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_width(plan, c, r_off, ang_deg):
    """판 위 점 c 에서 ang_deg 쪽으로 r_off 떨어진 곳을 직각으로 자른 폭(n157 에서 가져옴)"""
    from shapely.geometry import LineString
    a = math.radians(ang_deg)
    p = Point(c[0] + r_off * math.cos(a), c[1] + r_off * math.sin(a))
    ux, uy = -math.sin(a) * 400.0, math.cos(a) * 400.0
    cut = LineString([(p.x - ux, p.y - uy), (p.x + ux, p.y + uy)]).intersection(plan)
    return next((q.length for q in getattr(cut, "geoms", (cut,)) if q.distance(p) < 1e-6), 0.0)


@lru_cache(None)
def stress_rows():
    v = {}

    def up(k, s, lim):
        v[k] = (max(v.get(k, (0.0,))[0], float(np.nanmax(s))), lim)
    fit = K.FIT_D
    t_arm, zc = FRONT - ARM0, (FRONT + ARM0) / 2
    plan = rod_plan()
    hr, hl = section_width(plan, (0, 0), HUB_R, 0.0), section_width(plan, (0, 0), HUB_R, 180.0)
    bp = base_plan()
    for h in hold_cases():
        P, V, fx, fy = np.abs(h["P"]), np.abs(h["V"]), h["P"] * h["px"], h["P"] * h["py"]
        post = lambda z: np.hypot(*(-(h["R1"] * (HUB_A - z)) - h["R2"] * (HUB_B - z))) + HAND * (FRONT - z)   # noqa: E731,B023
        up("받침점 굴대 어깨", post(Z_J) / _w(2 * RJ), LIM_X)
        up("받침점 기둥 아래", post(T_B + 5.0) / _w(18.0), LIM_X)
        up("받침점 기둥 뿌리", post(T_B) / _w(28.0), LIM_X)
        w_up = min(section_width(bp, F, 14.0, a) for a in (0, 90, 180, 270))
        up("받침판 판(받침점 둘레)", post(T_B) / (w_up * T_B ** 2 / 6), LIM_P)
        up("굴림대 핀 뿌리", P * (SH_R - Z_P) / _w(2 * RP), LIM_X)
        up("굴림대 핀 돋을 뿌리", P * (ARM0 - Z_P) / _w(8.6), LIM_X)
        c, s = np.cos(h["b"]), np.sin(h["b"])
        fa, fn = np.abs(fx * c + fy * s), np.abs(-fx * s + fy * c)
        up("흔들막대 오른팔", fa / (hr * t_arm) + (fn * (LR - HUB_R) + fa * RR) / (t_arm * hr ** 2 / 6) + fa * (zc - Z_P) / (hr * t_arm ** 2 / 6) + 2 * 3 * fn * (zc - Z_P) / (hr * t_arm ** 2), LIM_P)
        up("흔들막대 왼팔", V * (D_FB - HUB_R) / (t_arm * hl ** 2 / 6) + V * np.abs(s) / (hl * t_arm) + 2 * 3 * V * (zc - Z_Q) / (hl * t_arm ** 2), LIM_P)
        up("막대 핀 꼬치", V * (Z_Q - BZ1) / _w(K.SKEWER_D), LIM_SK)
        up("왼끝 구멍 벽(굽은 벽이라 2.5배)", 2.5 * V / (2 * (EYE_R - R_PIN) * (EYE1 - EYE0)), LIM_P)
        # 캠 축: 굴림대가 미는 힘(위·옆)과 손 10 N 이 가장 나쁘게 겹침
        ry = F[1] + LR * s + np.sqrt(RR ** 2 - h["cx"] ** 2) - Y_B1
        mx, mz = np.abs(fy * (Z_P - ZC)), np.abs(fx * ry) + np.abs(fy) * 5.0
        up("캠 축(받침 구멍 위 끝)", (np.hypot(mx, mz) + HAND * (Y_HAND - Y_B1)) / _w(2 * R_S, fit), LIM_X)
        up("안내 턱", (h["grip"] * LAM * (BZ1 - CH0)) / (10.0 * RAIL_W ** 2 / 6), LIM_X)
    # 캠 기둥 둘레의 판: 손 10 N 과 굴림대가 캠을 미는 힘(위로·옆으로)이 만드는 비트는 힘을 모두 더해 기둥 아래 끝 높이에서 자른 판이 받는다고 봄
    pm = hold_max()["P"]
    wp = section_width(bp, (AX, Y_B0 + 14.0), 0.0, 90.0)
    up("받침판 판(캠 기둥 둘레)", (HAND * (Y_HAND - Y_B0) + pm * (Z_P + 1.0)) / (wp * T_B ** 2 / 6), LIM_P)
    leg = 2 * (RAIL_XO - 10.0) * (RAILS[0][1] - RAILS[0][0]) ** 2 / 6
    up(f"아래 안내 뿌리(막대를 손으로 {HOLD:g} 뉴턴으로 들어 올려 주머니가 닿음)", HOLD * (PK_Z0 - T_B) / leg, LIM_X)
    up("동전 주머니 뒷벽(위와 같은 때)", HOLD / 2 * (RAIL_XO - B_HW) * 6 / ((PK_Z0 - BZ0) * FOOT_H ** 2), LIM_P)
    up("캠 판(굴림대 힘과 손 10 뉴턴, 원뿔 가장자리)", (pm * (R_CAM - R_CONE) + HAND * (Y_HAND - Y_T)) / (2 * R_CONE * 4.0 ** 2 / 6), LIM_P)
    up("손잡이 꼬치", HAND * (Y_HAND - Y_T) / _w(K.SKEWER_D), LIM_SK)
    up("받침점 귀(앞으로 당기는 힘의 두 배)", 2 * HAND * EAR_OUT / (EAR_W * (EAR_OUT * math.tan(CONE * DEG) + 1.0) ** 2 / 6), LIM_X)
    lever = 1 + H_R / R_S
    f_up = HAND * lever + pm                                                        # 손잡이를 위로 당기는 힘(지렛대 몫까지)과 굴림대가 캠을 미는 힘을 모두 위로
    up("캠 빗장(굴림대 힘과 손잡이를 위로 당기는 힘)", f_up / 2 * (BAR_L / 2 - R_S + 1.0) / (BAR_T * (BAR_H - NOTCH_H) ** 2 / 6), LIM_P)
    up("캠 축 끝(빗장 창 아래)", f_up / (2 * 2 * R_S * (S_END - WIN1 - WIN_HW)) * 3 * WIN_HW / (S_END - WIN1 - WIN_HW), LIM_P)
    up("캠 축 창 자리(세로로 당김)", f_up / (math.pi * (R_S ** 2 - fit ** 2 / 4) - 2 * WIN_HW * (2 * R_S - fit)), LIM_X)
    return v


@lru_cache(None)
def hold_max():
    c = hold_cases()
    return {k: max(float(np.nanmax(np.abs(h[k]))) for h in c) for k in ("P", "V", "grip")} | \
        {"R": max(float(np.nanmax(np.hypot(*(h["R1"] + h["R2"])))) for h in c), "bad": sum(int(np.isnan(h["P"]).sum()) for h in c), "n": sum(len(h["P"]) for h in c)}


# ═════════════════ 받침판 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(f[2] for _, f in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(f, float)))) for p, f in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        t = M * max(ds) / den if den > 0 else float("inf")
        if t > best[0]:
            best = (t, f"변 {k}")
    return best


@lru_cache(None)
def anchor_pull():
    """손잡이 손 10 N(26 방향, 12 자세)만 / 수직 막대를 손으로 HOLD 까지 위·아래로 붙잡은 채 / 흔들막대 두 끝·막대 주머니를 10 N 으로 26 방향"""
    plan = base_plan().simplify(0.5)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이만": 0.0, "수직 막대를 붙잡고 손잡이를 돌림": 0.0, "흔들막대나 수직 막대를 당김": 0.0}
    y = (kin_stats()["y0"] + kin_stats()["y1"]) / 2
    zf = PK_Z0 + PK_D + 3.4
    for k in range(12):
        hx, hz = handle_xz(k * TAU / 12)
        for dv in dirs:
            hand = ((hx, Y_HAND, hz), tuple(HAND * q for q in dv))
            out["손잡이만"] = max(out["손잡이만"], peg_pull_multi(plan, PEG_XY, [hand])[0])
            for s in (1, -1):
                out["수직 막대를 붙잡고 손잡이를 돌림"] = max(out["수직 막대를 붙잡고 손잡이를 돌림"], peg_pull_multi(plan, PEG_XY, [hand, ((XB, y, zf), (0.0, s * HOLD, 0.0))])[0])
    for p in ((F[0] + LR + 6.5, F[1], FRONT), (F[0] - D_FB - EYE_R, F[1], FRONT), (XB, y - B_DN - FOOT_H, zf), (XB - 28.0, y - B_DN - FOOT_H, zf)):
        for dv in dirs:
            out["흔들막대나 수직 막대를 당김"] = max(out["흔들막대나 수직 막대를 당김"], peg_pull_multi(plan, PEG_XY, [(p, tuple(HAND * q for q in dv))])[0])
    return out


# ═════════════════ 겹침·실제 입체로 움직임 대조 ═════════════════
def overlaps(d):
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"}:                     # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    out = [(*overlaps(all_solids(kin(a * DEG))), a) for a in range(0, 360, 6)]
    v, w, a = max(out)
    return v, f"{w}(캠 {a}도)", len(out)


@lru_cache(None)
def solid_kin_error():
    """실제 캠 입체와 굴림대 입체: 셈한 높이에서의 틈(최대), 굴림대를 0.05 올렸을 때 파고드는 부피(최소)"""
    gap, bite = 0.0, 1e9
    for a in range(0, 360, 12):
        d = movers(kin(a * DEG))
        gap = max(gap, float(d["물결 캠"].min_gap(d["캠 쪽 굴림대"], 3.0)))
        bite = min(bite, hit(d["물결 캠"], d["캠 쪽 굴림대"].translate((0.0, 0.05, 0.0))))
    return gap, bite


CAM_UP = Y_B0 - BAR_Y0 - BAR_H                     # 캠이 위로 노는 거리: 굴림대가 캠 무게보다 세게 밀어 올려 빗장이 늘 기둥 밑에 붙음


def sag(k):
    """무게로 틈이 모두 한쪽으로 몰린 자세(틈의 k 배): 캠은 위로(빗장이 기둥 밑에), 받침점은 아래로, 굴림대 핀은 굴림대 구멍 위쪽에, 막대 핀은 왼끝 구멍 아래쪽에.
    (캠·굴림대 dy, 흔들막대 dy, 각 더함, 막대 dy)"""
    cu, dy = CAM_UP * k, -CLR * k
    db = (cu + 2 * CLR * k) / LR
    return cu, dy, db, dy - db * D_FB - (K.TURN_D - K.SKEWER_D) / 2 * k


@lru_cache(None)
def play_solid():
    """그 자세의 실제 입체: 0.95배에서 겹침 최대, 1.4배에서 네 마디가 파고드는 부피 최소. (겹침, 파고듦, 막대가 내려앉는 양)"""
    v, bite, base = 0.0, 1e9, base_asm()
    for a in range(0, 72, 6):
        t = kin(a * DEG)
        d = movers(t)
        for k in (0.95, 1.4):
            cu, dy, db, by = sag(k)
            lev = rod_place(rod_local(), t["b"] + db, 0.0, dy)
            pin, bar = d["막대 핀 꼬치"].translate((0.0, by, 0.0)), d["수직 막대"].translate((0.0, by, 0.0))
            cam, bolt, wheel = (d[n].translate((0.0, cu, 0.0)) for n in ("물결 캠", "캠 빗장", "캠 쪽 굴림대"))
            h = [hit(lev, base), hit(lev, wheel), hit(lev, pin), hit(bolt, base)]
            if k < 1:
                v = max([v, hit(bar, base), hit(bar, lev), hit(lev, cam), hit(cam, base)] + h)
            else:
                bite = min([bite] + h)
    return v, bite, -sag(1.0)[3]


# ═════════════════ 놀음(맞닿지 않는 짝) ═════════════════
JOINTS = {frozenset(p) for p in (("물결 캠", "받침판"), ("물결 캠", "캠 빗장"), ("물결 캠", "캠 꼬치"), ("물결 캠", "손잡이 꼬치"), ("캠 빗장", "캠 꼬치"), ("캠 빗장", "받침판"),
                                 ("물결 캠", "캠 쪽 굴림대"), ("흔들막대", "캠 쪽 굴림대"), ("캠 쪽 굴림대", "받침판"), ("흔들막대", "받침판"), ("흔들막대", "막대 핀 꼬치"),
                                 ("수직 막대", "막대 핀 꼬치"), ("수직 막대", "받침판"), ("수직 막대", "동전"),
                                 ("흔들막대", "수직 막대"), ("막대 핀 꼬치", "받침판"))}


@lru_cache(None)
def deltas():
    """부품마다 틈 때문에 움직일 수 있는 가장 큰 거리 (가로·세로 어느 쪽이든, 앞뒤)"""
    tc, tl = 2 * CLR / (Y_B1 - Y_B0), 2 * CLR / (HUB_B - HUB_A)
    ym = (Y_B0 + Y_B1) / 2
    d = {k: (0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = (0.0, 0.0)
    up = Y_B0 - BAR_Y0 - BAR_H + 0.3
    d["물결 캠"] = d["캠 빗장"] = d["캠 꼬치"] = (CLR + tc * (Y_T - ym) + up, CLR + tc * (Y_T - ym) + tc * R_CAM)
    d["손잡이 꼬치"] = (CLR + tc * (HAND_Y1 - ym) + up, CLR + tc * (HAND_Y1 - ym))
    d["흔들막대"] = (0.7, 0.4 + tl * (LR + 6.5))
    d["캠 쪽 굴림대"] = (0.9, d["흔들막대"][1] + 0.3)
    roll = 2 * RG_S / L_G
    pit = (RG_L * LAM + BZ0 - CH0) / L_G
    far = RAILS[0][0] - (kin_stats()["y0"] - B_DN - FOOT_H)
    d["수직 막대"] = d["동전"] = (RG_S + roll * far, RG_L * LAM + pit * far)
    d["막대 핀 꼬치"] = (1.0, 1.0)
    return d


@lru_cache(None)
def play_margins():
    dl, best = deltas(), {}
    for a in range(0, 360, 12):
        d = all_solids(kin(a * DEG))
        for p, q in itertools.combinations(d, 2):
            if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 6.0):
                continue
            g = float(d[p].min_gap(d[q], 6.0))
            bp, bq = d[p].bounding_box(), d[q].bounding_box()
            need = math.hypot(dl[p][0] + dl[q][0], dl[p][1] + dl[q][1])
            if min(bp[5], bq[5]) <= max(bp[2], bq[2]):         # 앞뒤로만 떨어진 짝
                need = dl[p][1] + dl[q][1]
            if g < 6.0 and g - need < best.get((p, q), (1e9,))[0]:
                best[(p, q)] = (g - need, g, need, a)
    return sorted(best.items(), key=lambda kv: kv[1][0])[:4]


# ═════════════════ 손으로 당겨도 안 빠짐(입체를 움직여 봄) ═════════════════
B_LIFT = -math.degrees(math.asin((RAILS[0][0] + B_DN - F[1] - 0.05) / D_FB))     # 막대를 손으로 들어 주머니가 아래 안내에 닿을 때의 흔들막대 각


def pose_free(b):
    """캠과 닿지 않은 채 흔들막대 각이 b 도일 때"""
    r = b * DEG
    return dict(phi=0.0, b=r, roll=(F[0] + LR * math.cos(r), F[1] + LR * math.sin(r)), pin=float(pin_y(r)), px=F[0] - D_FB * math.cos(r))


@lru_cache(None)
def pull_out():
    """[(무엇, 놀 수 있는 거리, 그만큼에서 겹침, 더 갔을 때 걸리는 부피의 최솟값)]"""
    st, out = statics(), []

    def go(name, m, others, v, free, far):
        s = lambda k: max(hit(m.translate(tuple(k * x for x in v)), o) for o in others)   # noqa: E731
        out.append((name, free, s(free - 0.03), min(s(k) for k in far)))
    base = st["받침판"]
    for a in (0, 25, 50, 90, 160, 250):
        d = movers(kin(a * DEG))
        cam = d["물결 캠"]
        go("캠을 위로(빗장이 받침 밑에 걸림)", d["캠 빗장"], [base], (0, 1, 0), 0.4, (0.6, 1.5, 4.0))
        go("빗장이 캠 창에 걸림(위로)", cam, [d["캠 빗장"]], (0, 1, 0), 0.03, (0.8, 1.5, 3.0))
        ux, uz = math.cos(a * DEG), -math.sin(a * DEG)
        for sg in (1, -1):
            go("빗장을 옆으로(캠 꼬치에 걸림)", d["캠 빗장"], [d["캠 꼬치"]], (sg * ux, 0, sg * uz), 0.3, (0.8, 2.0, 4.0))
        go("흔들막대를 앞으로(귀에 걸림)", d["흔들막대"], [base], (0, 0, 1), 0.6, (1.2, 2.0, 3.0))
        go("굴림대를 뒤로(받침 벽에 걸림)", d["캠 쪽 굴림대"], [base], (0, 0, -1), 1.2, (1.5, 2.5, 4.0))
        go("수직 막대를 앞으로(턱에 걸림)", d["수직 막대"], [base], (0, 0, 1), 0.5, (1.2, 2.0, 4.0))
        go("막대 핀 꼬치를 앞으로(왼끝 앞벽에 걸림)", d["막대 핀 꼬치"], [d["흔들막대"]], (0, 0, 1), 0.05, (0.4, 1.0, 1.9))
        go("막대 핀 꼬치를 뒤로(안내 바닥에 걸림)", d["막대 핀 꼬치"], [base], (0, 0, -1), 0.3, (0.6, 2.0, 4.0))
        go("동전을 앞으로(턱에 걸림)", d["동전"], [d["수직 막대"]], (0, 0, 1), 0.3, (2.5, 4.0))
    q = movers(pose_free(B_LIFT))
    go("막대를 든 채 흔들막대를 앞으로(귀에 걸림)", q["흔들막대"], [base], (0, 0, 1), 0.6, (1.2, 2.0, 3.0))
    q = movers(kin(_KS["pb"]))
    go("흔들막대가 끼우는 각에 가장 가까울 때 앞으로(귀에 걸림)", q["흔들막대"], [base], (0, 0, 1), 0.6, (1.2, 2.0, 3.0))
    w = {}
    for n, f, a, b in out:
        o = w.get(n, (f, 0.0, 1e9))
        w[n] = (f, max(o[1], a), min(o[2], b))
    lift = [hit(movers(pose_free(b))["수직 막대"], base) for b in (B_LIFT, B_LIFT - 0.7, B_LIFT - 2.0, B_LIFT - 4.0)]
    w["막대를 위로(동전 주머니가 아래 안내에 걸림)"] = (float(pin_y(B_LIFT * DEG)) - _KS["y1"], lift[0], min(lift[1:]))
    # 캠이 자물쇠: 흔들막대를 끼우는 각 쪽으로 돌리면 굴림대가 물결에 걸림(캠 각마다 지금 각에서 1도·3도·끼우는 각)
    k = [(kin(a * DEG), cam_place(cam_local(), a * DEG)) for a in range(0, 72, 12)]
    turn = [hit(movers(pose_free(b))["캠 쪽 굴림대"], c) for t, c in k for b in (t["b"] / DEG + 1.0, t["b"] / DEG + 3.0)]
    w["흔들막대를 끼우는 각 쪽으로(굴림대가 물결에 걸림, 1도부터)"] = (0.0, max(hit(movers(t)["캠 쪽 굴림대"], c) for t, c in k), min(turn))
    return w


@lru_cache(None)
def ear_report():
    hub, e = circ(HUB_R).difference(key_hole(RJ, NOTCH)), ear_plan(RJ, KEY_B + NOTCH)
    cov = lambda a: e.intersection(affinity.rotate(hub, a, origin=(0, 0))).area   # noqa: E731
    ks = kin_stats()
    return cov(KEY_B), cov(B_LIFT), min(cov(a) for a in np.linspace(ks["b0"], ks["b1"], 12))


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    st, out = statics(), []
    bar, coin1 = bar_local(), _cyl(COIN_D / 2, 0.0, COIN_T, n=96)
    pin0 = _sk(0.0, 0.0, BZ0, BZ0 + SK_B)

    def way(name, m, others, path):
        out.append((name, max(hit(m.translate(tuple(float(x) for x in p)), o) for p in path for o in others)))
    base = st["받침판"]
    way("막대 핀 꼬치를 막대에(책상)", pin0, [bar], [(0, 0, z) for z in np.arange(0, 20, 1.0)])
    unit = bar + pin0
    way("수직 막대를 안내 속에 아래에서 위로(책상)", unit, [base], [(XB, y, 0) for y in np.arange(60.0, RAILS[0][0] + B_DN - 0.1, 1.0)])
    low = 8.2 + B_DN + FOOT_H
    way("받침판을 뒤판에", base + unit.translate((XB, low, 0.0)), [st["뒤판"], st["바닥판"]], [(0, 0, z) for z in np.arange(0, 30, 1.0)])
    cur = [st["뒤판"], st["바닥판"], base]
    for n in PEG_NAMES:
        way("받침 꼬치", st[n], cur + [unit.translate((XB, low, 0.0))], [(0, 0, z) for z in np.arange(0, 75, 2.0)])
        cur.append(st[n])
    q = movers(pose_free(KEY_B))
    lev = [q["흔들막대"], q["캠 쪽 굴림대"]]
    here = cur + [q["수직 막대"], q["막대 핀 꼬치"]]
    for m in lev:
        way("흔들막대와 굴림대를 굴대와 핀에", m, here, [(0, 0, z) for z in np.arange(0, 35, 0.5)])
    w = 0.0
    for b in np.linspace(KEY_B, B_LIFT, 33):
        r = movers(pose_free(b))
        ms = [r[k] for k in ("흔들막대", "캠 쪽 굴림대", "수직 막대", "막대 핀 꼬치")]
        w = max([w] + [hit(m, c) for m in ms for c in cur] + [hit(ms[i], ms[j]) for i in range(4) for j in range(i)])
    out.append(("흔들막대를 일하는 각으로 돌리기", w))
    r = movers(pose_free(B_LIFT))
    cur2 = cur + [r[k] for k in ("흔들막대", "캠 쪽 굴림대", "수직 막대", "막대 핀 꼬치")]
    way("캠을 위에서", cam_place(cam_local(), 0.0), cur2, [(0, y, 0) for y in np.arange(0, 135, 2.0)])
    cur2.append(cam_place(cam_local(), 0.0))
    way("빗장을 옆에서", latch_asm(0.0), cur2, [(x, 0, 0) for x in np.arange(0, 45, 1.0)])
    cur2.append(latch_asm(0.0))
    way("캠 꼬치를 위에서", q["캠 꼬치"], cur2, [(0, y, 0) for y in np.arange(0, 115, 3.0)])
    hx, hz = handle_xz(0.0)
    way("손잡이 꼬치", _sky(hx, hz, HAND_Y0, HAND_Y1), cur2, [(0, y, 0) for y in np.arange(0, 45, 3.0)])
    r = movers(kin(_KS["ph"]))                                    # 동전은 다 끼운 뒤, 막대가 일하는 높이에서(막대가 맨 위 가까이 있을 때도)
    low_u = [m for k, m in r.items() if k not in ("동전", "손잡이 꼬치")] + cur
    by = r["막대 핀 꼬치"].bounding_box()[1] + K.SKEWER_D / 2 - B_DN - FOOT_H + 2.4 + COIN_D / 2 + 0.05
    zf = PK_Z0 + 0.1 + (N_COIN - 1) * COIN_T
    for sg in (-1, 1):
        x = r["수직 막대"].bounding_box()
        cx = (x[0] + x[3]) / 2 + sg * PK_X
        zs = zf + 0.2
        path = [(cx, by, zf)] + [(cx, by + h, zs) for h in np.arange(0.0, FOOT_H + 1.0, 1.0)] + [(cx, by + FOOT_H - 2.4 + 0.5, zs + k) for k in np.arange(0.0, 25.0, 1.0)]
        way("동전(마지막 한 개까지)을 주머니에", coin1, low_u, path)
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    best = (1e9, "", 0)
    for a in range(0, 360, 10):
        t = kin(a * DEG)
        hx, hz = handle_xz(t["phi"])
        fz = _sky(hx, hz, HAND_Y1 - FING_L, HAND_Y1, FING_D / 2)
        for k, m in all_solids(t).items():
            if k != "손잡이 꼬치":
                best = min(best, (float(fz.min_gap(m, 40.0)), k, a))
    return best


def closing_force(pts, pose_fn, us, target, torque, open_gap=FING_D, squeeze=12.0):
    """움직이는 것의 둘레 점마다: 한 바퀴 동안 고정된 것과의 틈이 open_gap 넘게 벌어졌다가 squeeze 아래로 닫히면, squeeze 를 지날 때 누르는 힘(손 돌림힘 ÷ 틈이 줄어드는 빠르기).
    (가장 큰 힘, 그런 점의 수, 가장 좁은 틈). GLM 이 짠 함수(줄여 씀)"""
    g = np.empty((len(us), len(pts)))
    for k, u in enumerate(us):
        a, dx, dy = pose_fn(float(u))
        c, s = math.cos(a), math.sin(a)
        g[k] = shapely.distance(shapely.points(pts @ np.array([[c, s], [-s, c]]) + np.array([dx, dy])), target)
    return _close(g, np.full(g.shape[1], torque), us, open_gap, squeeze)


def _close(g, torque, us, open_gap=FING_D, squeeze=12.0):
    sel = np.flatnonzero((g.max(axis=0) >= open_gap) & (g.min(axis=0) < squeeze))
    if not sel.size:
        return 0.0, 0, float(g.min())
    q = np.vstack([g[:, sel], g[:1, sel]])
    du = us[1] - us[0]
    cross = (q[:-1] - squeeze) * (q[1:] - squeeze) <= 0
    with np.errstate(divide="ignore", invalid="ignore"):
        f = np.where(cross, torque[sel] * du / np.abs(q[1:] - q[:-1]), 0.0)
    return float(np.nanmax(f)), int(sel.size), float(q.min())


def band(solids, z0, z1, step=1.0):
    """앞뒤 z0~z1 에 걸친 입체의 앞모습"""
    gs = []
    for m in solids:
        b = m.bounding_box()
        for z in np.arange(z0, z1 + 0.01, step):
            if b[2] < z < b[5]:
                s = K.D.man_slice(m, float(z))
                if not s.is_empty:
                    gs.append(s)
    return unary_union(gs) if gs else Point(1e4, 1e4).buffer(1)


def _pts(g, step=2.0):
    out = []
    for p in getattr(g, "geoms", [g]):
        for r in [p.exterior, *p.interiors]:
            n = max(8, int(r.length / step))
            out += [r.interpolate(i / n, normalized=True).coords[0] for i in range(n)]
    return np.array(out)


@lru_cache(None)
def pinch():
    """손가락 끼임(n130 방식): 움직이는 부품마다 둘레의 모든 점. 흔들막대·막대는 앞에서 본 모습(앞뒤로 4 mm 안에 있는 받침판·안내·꼬치·바닥판·캠 기둥 모두), 캠에 붙은 것은 위에서 본 모습(높이가 겹치는 것 모두).
    [(이름, 힘, 점 수, 가장 좁은 틈)]"""
    st, tq, out = list(statics().values()), HAND * H_R, []
    wave = np.arange(0, 720, 4) * TAU / N_W / 720
    ts = {float(u): kin(float(u)) for u in wave}
    bar_pose = lambda u: (0.0, ts[u]["px"], ts[u]["pin"])   # noqa: E731
    lev_pose = lambda u: (ts[u]["b"], *F)   # noqa: E731
    pj = lambda m: K.D.man_project(m).simplify(0.05)   # noqa: E731
    bl = bar_local()
    foot = pj(bl ^ _box(-60, 60, -200, -B_DN, 0, 100))
    stem = pj(bl ^ _box(-60, 60, -B_DN, 50, 0, 100))
    for n, g, pose, z0, z1 in (("동전 주머니", foot, bar_pose, BZ0, FOOT_Z), ("수직 막대", stem, bar_pose, BZ0, BZ1), ("흔들막대 팔", pj(rod_local()), lev_pose, ARM0, FRONT), ("흔들막대 통", circ(HUB_R), lev_pose, HUB0, FRONT),
                               ("굴림대", circ(RR, (LR, 0.0)), lev_pose, ROLL_Z, SH_R)):
        out.append((f"{n}~고정된 것", *closing_force(_pts(g), pose, wave, band(st, z0 - 4.0, z1 + 4.0), tq)))
    # 흔들막대 팔 ~ 동전 주머니·막대(둘 다 움직임)
    lp, g = _pts(pj(rod_local())), []
    for u in wave:
        b, dx, dy = lev_pose(float(u))
        c, s = math.cos(b), math.sin(b)
        g.append(shapely.distance(shapely.points(lp @ np.array([[c, s], [-s, c]]) + np.array([dx, dy])), affinity.translate(foot, *bar_pose(float(u))[1:])))
    out.append(("흔들막대~동전 주머니", *_close(np.array(g), np.full(len(lp), tq), wave)))
    # 물결 테 밑 ~ 흔들막대 윗면(높이 틈): 흔들막대는 막대 무게로만 버티므로 무게가 손가락을 누르는 힘도 함께
    xs = np.arange(AX - R_CAM, AX + R_CAM + 0.1, 1.0)
    prof = rod_plan()
    g = []
    for u in wave:
        t, row = ts[float(u)], []
        lev = affinity.translate(affinity.rotate(prof, t["b"] / DEG, origin=(0, 0)), *F)
        for x in xs:
            cut = lev.intersection(box(x - 0.05, 0, x + 0.05, 300))
            ps = math.atan2(x - AX, math.sqrt(max(0.0, R_CAM ** 2 - (x - AX) ** 2)))
            row.append(float(edge(ps - u)) - (cut.bounds[3] if not cut.is_empty else 0.0) if not cut.is_empty else 99.0)
        g.append(row)
    g = np.array(g)
    g = g[:, g.max(axis=0) < 99.0]                             # 흔들막대가 늘 아래에 있는 자리
    f, k, mn = _close(g, np.full(g.shape[1], tq), wave)
    out.append(("물결 테 밑~흔들막대", f, k, mn))
    # 위에서 본 캠: 손잡이 꼬치, 돋은 자리, 빗장
    full = np.arange(720) * TAU / 720
    st_top = [m.rotate((90.0, 0.0, 0.0)) for m in st]              # (x, y, z) → (x, -z, y)
    top = lambda y0, y1: affinity.scale(band(st_top, y0, y1, 2.0), 1.0, -1.0, origin=(0, 0))   # noqa: E731
    turn = lambda u: (-u, AX, ZC)   # noqa: E731
    hx, hy = H_R * math.sin(H_PSI * DEG), H_R * math.cos(H_PSI * DEG)
    out.append(("손잡이 꼬치~고정된 것", *closing_force(_pts(circ(K.SKEWER_D / 2, (hx, hy)), 1.0), turn, full, top(Y_T - 8.0, HAND_Y1), tq)))
    out.append(("물결 캠 둘레~고정된 것", *closing_force(_pts(unary_union([circ(R_CAM), circ(4.9, (hx, hy))])), turn, full, top(Y_UND + 0.5, Y_T + 4.0), tq)))
    out.append(("캠 빗장~고정된 것", *closing_force(_pts(box(-BAR_L / 2, -BAR_T / 2, BAR_L / 2, BAR_T / 2), 1.0), turn, full, top(BAR_Y0 - 4.0, BAR_Y0 + BAR_H - 0.1), tq)))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
cam_make = lru_cache(None)(lambda: _flat(cam_local()))
latch_make = lru_cache(None)(lambda: _flat(latch_local()))
rod_make = lru_cache(None)(lambda: _flat(rod_local().rotate((180.0, 0.0, 0.0))))
roller_make = lru_cache(None)(lambda: _flat(roller_local()))
bar_make = lru_cache(None)(lambda: _flat(bar_local()))

PARTS = [
    dict(file="165-base.stl", label="받침판(받침점 굴대, 캠 받침 기둥, 막대 안내 둘 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 구멍 천장과 안내 턱이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="165-cam.stl", label="물결 캠(물결 테와 세로 축 한 몸)", count=1, make=cam_make, pose="둥근 판을 바닥에 놓고 축이 위로 서게 뽑아요. 물결 모양 가장자리가 위를 봐요"),
    dict(file="165-latch.stl", label="캠 빗장(캠이 위로 빠지지 않게 막는 작은 막대)", count=1, make=latch_make, pose="넓은 면을 바닥에 놓고 납작하게 뽑아요"),
    dict(file="165-rod.stl", label="흔들막대(굴림대 핀 한 몸)", count=1, make=rod_make, pose="앞면을 바닥에 놓고 가운데 통과 핀이 위로 서게 뽑아요"),
    dict(file="165-roller.stl", label="굴림대(작은 바퀴)", count=1, make=roller_make, pose="납작하게 놓고 뽑아요"),
    dict(file="165-bar.stl", label="수직 막대(동전 주머니 둘 한 몸)", count=1, make=bar_make, pose="뒷면을 바닥에 놓고 주머니가 위를 보게 눕혀 뽑아요"),
]
SKEWERS = [
    dict(len=SK_AX, count=1, use="캠 꼬치(캠 축 속에서 빗장을 붙잡음)", at=[]),
    dict(len=SK_H, count=1, use="손잡이(캠 판의 구멍 속 끝까지)", at=[]),
    dict(len=SK_B, count=1, use="막대 핀(수직 막대와 흔들막대를 이음)", at=[]),
    dict(len=SK_P, count=len(PEGS), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(PEGS)),
]
RINGS = {2: 0, 4: 0}
BUY = [("수직 막대를 무겁게 할 100원 동전(집에 있는 것)", f"{2 * N_COIN}개")]


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


_KS = kin_stats()
_KM = kin_stats(YM + M_FY, model=True)
M_STROKE = D_FB * (math.tan(_KM["b1"] * DEG) - math.tan(_KM["b0"] * DEG))          # 원본은 긴 홈이라 tan
CUT_TXT = _cut_text()
SAG = play_solid()[2]
LIFT = float(pin_y(B_LIFT * DEG)) - _KS["y1"]

GUIDE = dict(
    principle="캠은 가장자리 모양으로 다른 부품을 움직이는 바퀴예요. 물결 캠은 테의 아랫가장자리가 물결처럼 오르내려요. 물결은 다섯 개예요. "
              "흔들막대는 가운데 받침점(움직이지 않는 굴대, 곧 축이 되는 기둥)에 걸린 시소예요. 오른쪽 끝의 굴림대(작은 바퀴)가 물결에 아래에서 닿아요. "
              "캠이 돌면 물결이 굴림대를 내리눌렀다 놓아줬다 해요. 그러면 시소처럼 왼쪽 끝이 오르내리고, 거기 걸린 수직 막대도 곧게 오르내려요. "
              f"캠이 한 바퀴 돌 때 수직 막대는 다섯 번 오르내려요. 한 번에 움직이는 거리는 {_KS['stroke']:.0f} mm쯤이에요. "
              "굴림대를 물결에 붙여 두는 것은 스프링이 아니라 수직 막대의 무게예요. 막대가 왼쪽을 내리누르니까 오른쪽 굴림대가 위로 올라붙어요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 100원 동전 {2 * N_COIN}개도 준비해요.",
        f"책상에서 해요. {SK_B} mm 꼬치 1개를 수직 막대 위쪽 구멍에 앞에서 끼워 뒷면과 나란해질 때까지 밀어요. 이 꼬치가 막대 핀이에요. "
        "받침판 왼쪽의 안내 둘(막대가 미끄러지는 길)에 수직 막대를 아래쪽에서 밀어 넣어요. 동전 주머니(동전을 담는 칸)가 아래에 오고, 핀이 앞을 보게 해요. 입체 그림은 뒤판에 달고 막대를 올린 모습이에요.",
        f"받침판을 뒤판 앞에 대요. 수직 막대는 바닥판에 닿을 때까지 내려 둬요. {SK_P} mm 꼬치 {len(PEGS)}개를 {'·'.join(PEGS)} 구멍에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"무대를 뒤로 눕혀요. 흔들막대의 짧은 핀에 굴림대를 끼워요. 굴림대는 흔들막대 뒤쪽이라 입체 그림에서는 가려져요. 막대 핀이 받침점 굴대보다 {D_FB * math.sin(KEY_B * DEG):.0f} mm쯤 낮아지게 수직 막대를 올려요. "
        "흔들막대의 왼쪽 끝을 조금 내려 기울여요. 가운데 구멍의 홈을 굴대 끝의 귀(작은 혀) 둘에 맞춰요. 왼쪽 끝 구멍은 막대 핀에 맞춰 함께 눌러 끼워요. "
        "끝까지 들어가면 왼쪽 끝을 올려 거의 수평으로 돌려요. 이제 귀에 걸려 앞으로 빠지지 않아요.",
        "수직 막대를 더 안 올라갈 때까지 밀어 올려요. 동전 주머니의 윗면이 아래쪽 안내에 닿아 멈춰요. 막대를 그렇게 잡은 채 무대를 다시 세워요. 그러면 굴림대가 내려가 자리가 비어요. "
        "캠의 축을 오른쪽 기둥 구멍에 위에서 끝까지 내려 끼워요. 캠이 들어가면 굴림대가 높이 못 올라가요. 그래서 흔들막대가 빠지는 각까지 돌지 못해요.",
        f"캠을 위에서 손으로 눌러 둬요. 기둥 아래로 나온 캠 축에 네모난 창이 있어요. 캠 빗장(가로질러 막는 작은 막대)을 홈이 위로 가게 해서 창에 옆으로 밀어 넣어요. 양쪽으로 똑같이 나오게 해요. "
        f"{SK_AX} mm 꼬치를 캠 윗면 가운데 구멍에 넣어 끝까지 내려요. 꼬치 끝이 빗장 홈에 들어가면 빗장도 캠도 빠지지 않아요. 꼬치 위 끝은 구멍 속으로 들어가 보이지 않는 것이 맞아요.",
        f"수직 막대 아래의 주머니 둘에 100원 동전을 {N_COIN}개씩 넣어요. 동전을 세워서 위에서 넣고 뒤로 밀어요. 앞의 턱이 동전을 잡아 줘요.",
        f"{SK_H} mm 꼬치를 캠 윗면의 가장자리 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요. 손잡이 위쪽을 두 손가락으로 쥐고 옆으로 천천히 돌려요. 어느 쪽으로 돌려도 돼요. "
        "수직 막대가 오르내리는 것을 봐요. 손잡이와 뒤판 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["수직 막대가 맨 위에 있을 때 굴림대는 물결의 튀어나온 곳에 있나요, 들어간 곳에 있나요?",
         "동전을 모두 빼고 돌리면 막대가 물결을 그대로 따라 내려오나요? 동전은 어떤 일을 하고 있을까요?"],
    simplify=[
        f"물결의 수, 캠과 굴림대의 크기, 흔들막대의 두 팔 길이는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 캠 지름은 {2 * R_CAM:.0f} mm, 굴림대 지름은 {2 * RR:.0f} mm예요. 받침점에서 굴림대까지 {LR:.0f} mm, 수직 막대까지 {D_FB:.0f} mm예요. "
        f"물결은 낮췄어요. 3D 설계의 물결은 가장 높은 곳과 낮은 곳의 차이가 {2 * AMP0:.0f} mm이고, 여기서는 {2 * AMP:.1f} mm예요. 물결이 가파르면 굴림대가 잘 안 구를 때 막대가 끼고, 빨리 돌릴 때 굴림대가 떠요.",
        "책의 그림은 물결이 여덟 개쯤이에요. 물결이 그렇게 촘촘하면 굴림대가 들어간 곳까지 못 따라가요. 그래서 3D 설계가 물결을 다섯 개로 줄였고, 여기서도 따랐어요.",
        f"받침점을 3D 설계보다 {F_UP:.0f} mm 높였어요. 3D 설계에서는 흔들막대가 {_KM['b0']:.0f}도에서 {_KM['b1']:.0f}도까지 기울어요. 여기서는 거의 수평에서 위아래로 조금씩 움직여요. 그래야 빨리 돌려도 굴림대가 물결에서 덜 떠요. 막대가 수평에 가까워지면 굴림대가 오른쪽으로 조금 나가요. 그래서 캠도 {D_FA - D_FA0:.0f} mm 오른쪽으로 옮겼어요.",
        "3D 설계는 수직 막대의 핀이 흔들막대의 긴 홈 속에서 미끄러져요. 홈은 뻑뻑해지기 쉬워요. 여기서는 둥근 구멍으로 바꾸고, 안내의 옆 틈을 조금 넓혀 막대가 옆으로 조금 움직이게 했어요. "
        f"물결을 낮추고, 받침점을 높이고, 홈을 구멍으로 바꿔서 수직 막대가 오르내리는 거리도 줄었어요. 3D 설계는 {M_STROKE:.1f} mm, 여기서는 {_KS['stroke']:.1f} mm예요.",
        "무게로 굴림대를 누르는 방법은 3D 설계와 같아요. 책의 그림에는 무엇이 누르는지 나와 있지 않아요. 플라스틱 막대는 가벼워서 동전으로 무겁게 했어요.",
        "책의 그림에는 캠의 받침과 막대의 안내, 손잡이가 없어요. 받침과 안내는 3D 설계를 따라 받침판에 붙였어요. 손잡이는 손으로 돌리려고 더한 것이에요.",
        f"핀과 구멍에는 틈이 조금씩 있어요. 무게가 늘 한쪽으로 밀어 줘서 손잡이는 거의 헛돌지 않아요. 대신 수직 막대가 계산한 높이보다 {SAG:.1f} mm쯤 내려앉아요. 굴림대가 밀어 올려서 캠도 빗장이 기둥 밑에 닿을 만큼 살짝 떠 있어요. 손으로 막대를 들면 막대는 물결과 떨어져 위로 {LIFT:.0f} mm쯤 올라가요. 동전 주머니가 아래쪽 안내에 닿으면 멈춰요.",
    ],
    note="부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 40퍼센트 이상으로 해요. "
         "캠은 가늘고 길어서 바닥에 잘 붙었는지 보며 천천히 뽑아요. 물결 가장자리와 굴림대 둘레는 사포로 매끈하게 다듬어요. "
         "수직 막대는 무게로만 내려와요. 무대를 눕히면 굴림대가 물결에서 떨어지니 세워서 돌려요. 1초에 두 바퀴보다 빨리 돌리면 굴림대가 물결에서 뜰 수 있어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


def loaded_lock(roll=True):
    """손 10 뉴턴(도는 쪽)이 받침 마찰과 굴림대 짐을 함께 이기지 못하게 되는 마찰 계수"""
    for mu in np.arange(0.3, 1.2, 0.02):
        if HAND * H_R - cam_drag(0.0, HAND, 0.0, mu) < drive_need(float(mu), 0.0, roll):
            return float(mu)
    return 1.2


def check():
    rows, ks = [], _KS
    bs = [m.bounding_box() for a in range(0, 360, 10) for m in movers(kin(a * DEG)).values()] + [base_asm().bounding_box()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    holes = PEGS
    ok = all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP and base_asm().bounding_box()[4] <= K.BOARD_Y[1]
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 앞", ok, f"꼬치 구멍 {'·'.join(holes)}. 한 바퀴 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(손잡이만 뒤판 위 끝 {K.BOARD_Y[1]:g} 보다 높음)"))
    gap, bite = solid_kin_error()
    ok = abs(_KM["b0"] - 16.08) < 0.05 and abs(_KM["b1"] - 22.82) < 0.05 and abs(ks["roll"] - 2 * AMP) < 0.01 and abs(M_STROKE - 5.83) < 0.03 and gap < 0.01 and bite > 1e-4
    turns, ys, sg, ext = 0, np.tile(pin_y(np.asarray(table()[1])), 2), 0, None          # 물결 하나 동안 방향이 바뀌는 횟수(0.001 mm 보다 작은 셈의 떨림은 뺌)
    for k_, y_ in enumerate(ys):
        ext = y_ if ext is None else ext
        if sg and (y_ - ext) * sg > 0 or not sg:
            sg = sg or (int(np.sign(y_ - ys[0])) if abs(y_ - ys[0]) > 0.001 else 0)
            ext = y_
        elif abs(y_ - ext) > 0.001:
            turns, sg, ext = turns + (k_ >= len(ys) // 2), -sg, y_
    rows.append(K.row("원본과 같은 움직임: 캠 한 바퀴에 수직 막대가 다섯 번 오르내림(실제 입체로 대조)", ok and N_W == 5 and turns == 2,
                      f"굴림대가 오르내리는 거리 {ks['roll']:.2f} mm(물결 높이 {2 * AMP:g}, 원본은 {2 * AMP0:g}), 원본의 물결과 받침점을 이 셈에 넣으면 흔들막대 {_KM['b0']:.2f}~{_KM['b1']:.2f}도, 여기서는 받침점을 {F_UP:g} mm 올려 {ks['b0']:.2f}~{ks['b1']:.2f}도, 수직 막대 행정 {ks['stroke']:.2f} mm(원본 {M_STROKE:.2f}). "
                      f"캠과 굴림대 실제 입체의 틈 최대 {gap:.4f} mm(30자세), 굴림대를 0.05 mm 올리면 늘 파고듦(최소 {bite:.4f}). 닿는 면의 기울기 최대 {ks['press']:.1f}도"))
    v, w, n = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(한 바퀴)", v <= TOL_V, f"{n}자세(6도마다) 모든 부품·꼬치·동전·뒤판·바닥판 쌍 겹침 최대 {v:.4f} 세제곱 mm"))
    pv, pb, sg = play_solid()
    rows.append(K.row("틈과 헛도는 양을 입체로 재고 학생 글에 적음", pv <= TOL_V and pb > TOL_V and f"{sg:.1f} mm쯤 내려앉아요" in GUIDE["simplify"][6],
                      f"캠이 빗장 틈만큼 떠오르고 세 마디의 틈이 한쪽에 몰리면 수직 막대가 {sg:.2f} mm 내려앉음. 그 자세의 입체: 틈의 0.95배에서 겹침 {pv:.4f}, 1.4배에서 네 마디 모두 {pb:.2f} 세제곱 mm 넘게 파고듦. 무게가 늘 같은 쪽으로 밀어 틈 때문에 손잡이가 헛도는 각은 없음"))
    pm = play_margins()
    rows.append(K.row("놀음: 부품마다 가장 나쁜 쪽으로 움직이고 기울어도 맞닿는 짝 밖의 이웃과 안 닿음", all(m[0] >= 0 for _, m in pm),
                      "가장 빠듯한 쌍: " + "; ".join(f"{a}~{b} 거리 {g:.2f}, 놀음 합 {nd:.2f}(캠 {at}도)" for (a, b), (_, g, nd, at) in pm) + ". 맞닿는 짝(핀·구멍, 안내, 앞뒤로 서로 멈춰 주는 면)은 뺌"))
    zw = RIDGE - ZC
    lk = {(rl, z): lock_mu(roll=rl, z0=z) for rl in (True, False) for z in (ROLL_Z - ZC, zw)}
    ls = min(lk[(False, z)][0] for z in (ROLL_Z - ZC, zw))
    rows.append(K.row(f"막대가 올라갈 때 안 끼임: 굴림대가 하나도 안 구르고 미끄러져도 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(v_[0] for v_ in lk.values()) >= LOCK_NEED,
                      f"모든 접촉(물결, 굴림대 핀, 받침점, 막대 핀, 안내 옆·바닥·턱, 앞뒤로 밀린 흔들막대와 막대 핀이 수직 막대나 받침판에 쓸리는 곳)에 같은 마찰, 두 방향, 물결 하나를 0.4도마다: 미끄러지기만 할 때 {ls:.3f}(굴림대가 뒤 벽에 닿은 자리까지), "
                      f"구를 때 {min(lk[(True, z)][0] for z in (ROLL_Z - ZC, zw)):.2f}"))
    hl = {(a, t): hand_lock(a, t) for a in (-30, -15, 0, 15, 30) for t in (-30, -15, 0, 15, 30)}
    worst = min(hl, key=hl.get)
    rows.append(K.row(f"손 힘이 치우치거나 비스듬해도 캠이 안 잠김: 마찰 계수 {LOCK_NEED:.3f} 이상", hl[worst] >= LOCK_NEED,
                      f"손잡이를 한쪽에서만 밀 때 {min(5.0, hl[(0, 0)]):.2f} 넘음, 바깥·안쪽과 위·아래로 30도씩 함께 치우친 가장 나쁜 경우 {hl[worst]:.3f}. 받침 구멍 길이 {Y_B1 - Y_B0:g}, 축 지름 {2 * R_S:g} mm, 손가락은 받침 위 {Y_HAND - Y_B1:.1f} mm. 구멍 두 끝이 따로 눌리고 물방울 천장에 두 줄로 닿는다고 봄"))
    left = lambda m: HAND * H_R - cam_drag(0.0, HAND, 0.0, m)   # noqa: E731
    need = {(m, rl): drive_need(m, 0.0, rl) for m, rl in ((0.2, True), (0.3, True), (0.5, True), (0.77, True), (0.3, False), (0.5, False))}
    quick = {m: drive_need(m, 2.0) for m in (0.0, 0.2, 0.3, 0.5)}
    ll, l2 = loaded_lock(), loaded_lock(False)
    rows.append(K.row("손 10 뉴턴으로 막대와 동전을 들어 올리며 돌아감(1.1배 여유): 굴림대가 구르면 마찰 0.77 까지, 안 구르고 미끄러져도 0.5 까지, 1초에 두 바퀴로 돌릴 때의 순간 힘도 0.5 까지",
                      all(left(m) >= 1.1 * a for (m, _), a in need.items()) and all(left(m) >= 1.1 * a for m, a in quick.items()),
                      "천천히: " + "; ".join(f"마찰 {m:g}{'' if rl else '(미끄러짐)'} 드는 돌림힘 {a:.0f}, 받침 마찰을 빼고 남는 손 돌림힘 {left(m):.0f}" for (m, rl), a in need.items())
                      + " 뉴턴밀리미터. 1초에 두 바퀴: " + "; ".join(f"마찰 {m:g} 에서 손가락 힘으로 {a / H_R:.1f} 뉴턴" for m, a in quick.items())
                      + f"(받침 마찰은 따로). 손 10 뉴턴이 모자라기 시작하는 마찰은 구를 때 {ll:.2f}, 미끄러질 때 {l2:.2f}쯤"))
    rr = {m: min(return_ratio(m, f) for f in (1.0, 0.4)) for m in (0.3, 0.5, 0.77)}
    mb = masses()[0]
    rows.append(K.row("무게로 내려옴(원본도 무게): 마찰 0.3·0.5 에서 5배, 0.77 에서 1.1배 이상", rr[0.3] >= 5 and rr[0.5] >= 5 and rr[0.77] >= 1.1 and "무게" in GUIDE["principle"],
                      f"수직 막대와 동전 {mb:.0f} 그램이 흔들막대를 돌리는 힘을 마찰(안내·받침점·막대 핀)이 막는 힘으로 나눈 값: 0.3 에서 {rr[0.3]:.1f}, 0.5 에서 {rr[0.5]:.1f}, 0.77 에서 {rr[0.77]:.1f}배. 출력물 채움 40퍼센트와 100퍼센트 중 나쁜 쪽"))
    lr = {m: lift_rps(m) for m in (0.0, 0.3, 0.5, 0.77)}
    ro = lift_rps(0.5, YM + M_FY, True)
    fmax = max(fast_press(m, 2.0, f)[1] for m in (0.0, 0.2, 0.3, 0.5) for f in (1.0, 0.4))
    hm = hold_max()
    rows.append(K.row("빨리 돌려도 굴림대가 물결에서 안 뜸: 마찰을 뺀 무게의 힘이 물결을 따라가는 데 드는 힘의 5배 이상(1초에 한 바퀴, 마찰 0.5), 1.1배 이상(1초에 두 바퀴, 마찰 0.77)",
                      lr[0.5] ** 2 >= 5.0 and (lr[0.77] / 2) ** 2 >= 1.1 and fmax <= hm["P"],
                      f"1초에 한 바퀴에서 마찰 0.5 일 때 {lr[0.5] ** 2:.1f}배, 두 바퀴에서 0.77 일 때 {(lr[0.77] / 2) ** 2:.2f}배. 뜨기 시작하는 빠르기: " + ", ".join(f"마찰 {m:g} 에서 1초에 {v_:.1f}바퀴" for m, v_ in lr.items())
                      + f"(두 방향, 채움 40·100퍼센트). 원본의 물결과 받침점 그대로면 마찰 0.5 에서 {ro:.1f}바퀴. 두 바퀴 때 가장 세게 누르는 힘 {fmax:.1f} 뉴턴은 아래 응력 검사의 {hm['P']:.0f} 뉴턴보다 작음"))
    st = stress_rows()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for s, l_ in st.values()) and hm["bad"] == 0,
                      f"경우: 수직 막대를 {HOLD:g} 뉴턴으로 붙잡고 손잡이를 10 뉴턴으로 억지로 돌림, 캠을 붙잡고 막대를 {HOLD:g} 뉴턴으로 누름(두 방향, 캠 0.1도마다 {hm['n']}번 풂). 굴림대 {hm['P']:.0f}, 막대 핀 {hm['V']:.0f}, 받침점 {hm['R']:.0f} 뉴턴까지. "
                      + "; ".join(f"{k} {s:.1f}(한계 {l_:.1f})" for k, (s, l_) in st.items())))
    ap_ = anchor_pull()
    rows.append(K.row(f"받침판 꼬치({'·'.join(PEGS)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      ", ".join(f"{k} {v_:.1f} 뉴턴" for k, v_ in ap_.items()) + ". 손 10 뉴턴은 비스듬한 쪽까지 26방향·12자세"))
    fd, fw, fa = finger_scan()
    tips = dict(손잡이=max(handle_xz(a * DEG)[1] for a in range(360)) + K.SKEWER_D / 2, 막대핀=BZ0 + SK_B)
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치가 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", H_R >= 18 and H_DEEP >= 8 and max(tips.values()) <= TIP and fd >= FING_NEED,
                      f"축에서 {H_R:g}, 물림 {H_DEEP:g}, 가장 가까운 것 {fw} {fd:.1f} mm(캠 {fa}도). 앞 끝: " + ", ".join(f"{k} {v_:.1f}" for k, v_ in tips.items())))
    pn = pinch()
    rows.append(K.row(f"손가락 끼임(n130 방식, 움직이는 부품 둘레의 모든 점): 손가락이 들어갔다가 닫히는 자리는 틈 12 mm 에서 {PAIN / 4 / 1.1:.1f} 뉴턴 아래", all(f <= LIM_SK for _, f, _, _ in pn),
                      "; ".join(f"{nm} " + (f"{f:.0f} 뉴턴(그런 점 {k}곳)" if k else "닫히는 자리 없음") for nm, f, k, _ in pn) + ". 받침판·안내·기둥·꼬치·뒤판·바닥판을 모두 넣고 잼"))
    po = pull_out()
    rows.append(K.row("손으로 당겨도 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", all(a <= TOL_V and b > 0.3 for _, a, b in po.values()),
                      "; ".join(f"{k} {f:.1f} mm 까지 놀고(겹침 {a:.3f}) 더 가면 {b:.2f} 세제곱 mm 넘게 걸림" for k, (f, a, b) in po.items()) + f". 손잡이 꼬치는 {H_DEEP:g} mm 끼움, 캠 꼬치는 구멍 속 {Y_T - AXSK_Y0 - SK_AX:.1f} mm 아래에 있어 손으로 못 잡음"))
    e0, e1, e2 = ear_report()
    gap_f = RAILS[0][0] - (ks["y1"] - B_DN)
    rows.append(K.row("귀: 끼우는 각에서만 열쇠 홈을 지나고, 일하는 동안과 막대를 들었을 때 늘 5 제곱 mm 넘게 덮음. 일하는 동안 동전 주머니가 아래 안내에 안 닿음(1 mm 이상)", e0 < 0.01 and e2 >= 5.0 and e1 >= 5.0 and gap_f >= 1.0,
                      f"끼우는 각 {KEY_B:g}도에서 걸림 {e0:.2f}, 일하는 각 {ks['b0']:.1f}~{ks['b1']:.1f}도에서 {e2:.1f}, 막대를 끝까지 들었을 때({B_LIFT:.1f}도) {e1:.1f} 제곱 mm. 주머니와 안내 사이는 막대가 맨 위일 때 {gap_f:.2f} mm. 캠이 있으면 끼우는 각까지 못 감(위 줄)"))
    ap = assembly_path()
    w = max(v_ for _, v_ in ap)
    rows.append(K.row("조립 순서대로 끼우고 돌릴 때 걸리는 데 없음(입체를 움직여 봄)", w <= TOL_V, ", ".join(dict.fromkeys(nm for nm, _ in ap)) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90)))
    ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and N_COIN * COIN_T < PK_D and PK_W > COIN_D
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 동전이 주머니에 들어감", ok, f"{CUT_TXT}. 주머니 폭 {PK_W:g}·깊이 {PK_D:.1f} mm, 동전 {N_COIN}개 두께 {N_COIN * COIN_T:g}. 멈춤 고리 없음"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    want = {}
    for q in SKEWERS:
        want[q["len"]] = want.get(q["len"], 0) + q["count"]
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS] + [b[0] + b[1] for b in BUY]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and cut == sorted(want.items()) and sorted(used) == sorted(q["len"] for q in SKEWERS) and 5 <= len(GUIDE["steps"]) <= 9 \
        and all(h in GUIDE["steps"][2] for h in holes) and f"{SK_P} mm 꼬치 {len(PEGS)}개" in GUIDE["steps"][2]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    return K.D.man_project(m)


def side_proj(m):
    """오른쪽에서 본 모양: 가로 = 앞(오른쪽이 앞), 세로 = 높이"""
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "물결 캠": ("#fbbf24", "#92400e"), "흔들막대": ("#93c5fd", "#1e40af"), "수직 막대": ("#86efac", "#166534"), "캠 쪽 굴림대": ("#fca5a5", "#991b1b"),
       "캠 빗장": ("#dbe3ec", "#64748b"), "동전": ("#e5e7eb", "#6b7280")}
ORDER = ("받침판", *PEG_NAMES, "캠 빗장", "물결 캠", "손잡이 꼬치", "캠 쪽 굴림대", "수직 막대", "동전", "안내", "흔들막대", "막대 핀 꼬치", "굴대 끝")


def fronts(d):
    """앞에서 본 모양들. 앞에 있는 안내 턱·캠 기둥·굴대 끝은 따로 덮어 그림"""
    f = {k: front_proj(m) for k, m in d.items() if k not in ("뒤판", "바닥판", "캠 꼬치")}
    tip = RAIL_R.bounds[0]
    f["안내"] = unary_union([box(XB + s * tip if s > 0 else XB - RAIL_XO, y0, XB + RAIL_XO if s > 0 else XB - tip, y1) for s in (1, -1) for y0, y1 in RAILS])
    f["굴대 끝"] = unary_union([circ(RJ, F), affinity.translate(ear_plan(RJ, KEY_B + NOTCH), *F)])
    if "물결 캠" in f:                                           # 받침 기둥이 캠 축 앞을 가림
        f["물결 캠"] = f["물결 캠"].difference(box(AX - R_TUBE, Y_B0, AX + R_TUBE, Y_UND))
    return f


def _paint(f, d, keys=ORDER, op=0.95):
    for k in keys:
        if k in d:
            f.path(d[k], *COL.get(k, ("#fdba74", "#b45309") if k in ("안내", "굴대 끝") else SKC), 0.9, op)


def draw_assembly():
    f = K.Fig(1200, 830)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 점선 = 수직 막대가 맨 위일 때의 흔들막대", "s", "start", px=True)
    f.at(390, 720, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = kin(_KS["pl"])
    d = all_solids(t)
    fr = fronts(d)
    _paint(f, fr)
    f.path(box(AX - R_TUBE, Y_B0, AX + R_TUBE, min(b_[1] for b_ in (fr["흔들막대"].intersection(box(AX - R_TUBE, 0, AX + R_TUBE, 300)).bounds,)) - 0.5), "#fdba74", "#b45309", 0.9, 0.95)
    f.path(front_proj(rod_place(rod_local(), kin(_KS["ph"])["b"])), "none", "#1e40af", 0.8, 0.9, dash="4 3")
    for h in PEGS:
        f.skewer_end(*K.hole(h), h, dy=-6.5)
    hx, _ = handle_xz(t["phi"])
    f.label(hx, 194, 84, 200, "손잡이 꼬치", "start")
    f.label(AX + 20, 164, 84, 184, "물결 캠", "start")
    f.label(t["roll"][0] + 3, t["roll"][1] - 3, 84, 132, "굴림대", "start")
    f.label(AX + 9, 100, 84, 104, "캠 받침 기둥", "start")
    f.label(AX + 9, BAR_Y0 + 4, 84, 48, "캠 빗장", "start")
    f.label(F[0], F[1], -30, 182, "받침점 굴대(끝에 귀)", "start")
    f.label(F[0] + 24, F[1] + 2, 4, 118, "흔들막대", "start")
    f.label(t["px"], t["pin"], -90, 182, "막대 핀", "end")
    f.label(XB - RAIL_XO + 2, 130, -90, 118, "안내", "end")
    f.label(XB, 112, -90, 104, "수직 막대", "end")
    f.label(XB + PK_X, 52, -18, 40, f"동전 주머니(동전 {N_COIN}개씩)", "start")
    f.line(-98, 40, -98, 40 + _KS["stroke"], "dim", False, False)
    f.text(-112, 30, f"오르내림 {_KS['stroke']:.0f} mm(왼쪽 짧은 선)", "s", "start")
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(870, 720, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 70, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    sd = {k: side_proj(m) for k, m in d.items() if k not in ("뒤판", "바닥판")}
    _paint(f, sd, ("수직 막대", "동전", "받침판", "캠 빗장", "흔들막대", "막대 핀 꼬치", "물결 캠", "캠 쪽 굴림대", "손잡이 꼬치"), 0.85)
    f.label(44, 165, 76, 180, "물결 캠", "start")
    f.label(47, t["roll"][1], 76, 160, "굴림대", "start")
    f.label(56, F[1] - 7, 76, 128, "흔들막대", "start")
    f.label(60, 52, 76, 60, "동전 주머니", "start")
    f.label(ZC, BAR_Y0 - 2, 34, 34, "캠 축 아래 끝과 빗장", "start")
    K.notes(f, 762, [f"● 손잡이를 돌리면 물결이 굴림대를 눌렀다 놓아줘요. 캠 한 바퀴에 수직 막대가 {_KS['stroke']:.0f} mm씩 다섯 번 오르내려요.",
                     "● 막대와 동전의 무게가 흔들막대 왼쪽을 내리눌러서 굴림대가 늘 물결에 붙어 있어요. 스프링은 없어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.2

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 240, 230, "받침판", [f"받침점 굴대 지름 {2 * RJ:g}(끝에 귀 둘), 캠 구멍 지름 {2 * (R_S + CLR):.1f}·길이 {Y_B1 - Y_B0:g}", f"왼쪽에 안내 둘, 꼬치 구멍 {len(PEGS)}개"])
    put(cam_make(), 590, 150, "물결 캠", [f"지름 {2 * R_CAM:g}, 물결 {N_W}개, 물결 높이 {2 * AMP:g}", f"축 지름 {2 * R_S:g}, 전체 높이 {S_END:g}, 손잡이는 축에서 {H_R:g}"])
    put(bar_make(), 950, 210, "수직 막대", [f"폭 {2 * B_HW:g}, 길이 {B_UP + B_DN + FOOT_H:g}. 옆면은 비탈", f"주머니 하나에 동전 {N_COIN}개"])
    put(rod_make(), 270, 620, "흔들막대", [f"받침점에서 굴림대 핀까지 {LR:.1f}, 막대 핀 구멍까지 {D_FB:.0f}", f"굴림대 핀 지름 {2 * RP:g}, 가운데 구멍에 열쇠 홈 둘"])
    put(roller_make(), 590, 620, "굴림대", [f"지름 {2 * RR:g}, 두께 {W_R:g}, 구멍 {2 * (RP + CLR):.1f}"])
    put(latch_make(), 850, 620, "캠 빗장", [f"길이 {BAR_L:g}, 높이 {BAR_H:g}, 두께 {BAR_T:g}. 가운데 홈에 꼬치 끝"])
    K.notes(g, 810, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.   100원 동전 {2 * N_COIN}개.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _low_pose():
    """수직 막대가 바닥판까지 내려간 자세(핀 높이)"""
    return K.BASE_TOP + 0.2 + B_DN + FOOT_H


def draw_steps():
    t, T = kin(_KS["pl"]), GUIDE["steps"]
    d = fronts(all_solids(t))
    lift = fronts(all_solids(pose_free(B_LIFT)))
    key = fronts(all_solids(pose_free(KEY_B)))
    yl = _low_pose()
    low = [affinity.translate(front_proj(bar_local()), XB, yl), circ(K.SKEWER_D / 2, (XB, yl))]
    pegs = list(PEGS)
    b0 = [d["받침판"], d["굴대 끝"]]
    cut = lambda g: g.difference(d["안내"])   # noqa: E731
    bar = lambda q: [cut(q["수직 막대"]), q["막대 핀 꼬치"]]   # noqa: E731
    lev = lambda q: [q["캠 쪽 굴림대"], q["흔들막대"], d["굴대 끝"]]   # noqa: E731
    o5 = b0 + bar(lift) + [d["안내"]] + lev(lift)
    cam_up = affinity.translate(lift["물결 캠"], 0.0, 0.0)
    o6 = b0 + [cam_up] + bar(lift) + [d["안내"]] + lev(lift)
    o7 = b0 + [d["캠 빗장"], d["물결 캠"]] + bar(d) + [d["안내"]] + lev(d)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], old=b0 + [d["안내"]], new=[cut(low[0]), low[1]], arrows=[(XB - 34, 20, XB - 34, 60)], text=[(30, 30, "책상에서")]),
        dict(cap=T[2], new=b0 + [d["안내"]], old=[cut(low[0]), low[1]], sk=pegs),
        dict(cap=T[3], old=b0 + bar(key) + [d["안내"]], new=lev(key), sk_old=pegs, spin=[(F[0], F[1], 58, 200, 180)]),
        dict(cap=T[4], old=o5, new=[cam_up], sk_old=pegs, arrows=[(AX + 34, 172, AX + 34, 150)]),
        dict(cap=T[5], old=o6, new=[lift["캠 빗장"]], sk_old=pegs, arrows=[(AX + 44, BAR_Y0 + 4, AX + 16, BAR_Y0 + 4)],
             stack=[("축 끝", BAR_Y0 - Y_T + S_END, "old"), ("빗장", BAR_H - NOTCH_H, "new"), ("캠 꼬치", SK_AX, "gap"), ("빈 곳", Y_T - AXSK_Y0 - SK_AX, "old")],
             stack_title="캠 축 속(왼쪽 아래 끝, 오른쪽 캠 윗면)"),
        dict(cap=T[6], old=o7, new=[d["동전"]], sk_old=pegs, arrows=[(XB - 40, 84, XB - 40, 62)]),
        dict(cap=T[7], old=o7 + [d["동전"]], new=[d["손잡이 꼬치"].intersection(box(-200, 0, 200, 184))], sk_old=pegs, arrows=[(XB - 40, 84, XB - 40, 110), (AX - 6, 179, AX + 32, 179)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "2단계는 판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, t = GUIDE["steps"], kin(_KS["pl"])
    mv, st = movers(t), statics()
    pr = lambda f_, m: dict(kind="print", file=f"165-{f_}.stl", solid=m)   # noqa: E731
    coin = mv["동전"].decompose()
    pegs = [dict(kind="skewer", len=SK_P, at=h, solid=st[n]) for h, n in zip(PEGS, PEG_NAMES)]
    return dict(turn=0, view=dict(az=-30, el=18, zoom=1.1), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), pr("bar", mv["수직 막대"]), dict(kind="skewer", len=SK_B, at="막대 핀", solid=mv["막대 핀 꼬치"])]),
        dict(text=T[2], add=pegs),
        dict(text=T[3], add=[pr("roller", mv["캠 쪽 굴림대"]), pr("rod", mv["흔들막대"])]),
        dict(text=T[4], add=[pr("cam", mv["물결 캠"])]),
        dict(text=T[5], add=[pr("latch", mv["캠 빗장"]), dict(kind="skewer", len=SK_AX, at="캠 축 속", solid=mv["캠 꼬치"])]),
        dict(text=T[6], add=[dict(kind="buy", label=f"100원 동전 {N_COIN}개 묶음", solid=c) for c in coin]),
        dict(text=T[7], add=[dict(kind="skewer", len=SK_H, at="손잡이", solid=mv["손잡이 꼬치"])]),
    ])
