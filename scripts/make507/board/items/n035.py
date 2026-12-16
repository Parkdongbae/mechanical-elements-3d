# 035 슬롯 막대 달린 타원 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m035.ts, 설계표 docs/mm507-sheets/035.md 를 참고.
# 작은 피니언(12이)을 손잡이로 같은 빠르기로 돌리면, 가운데에 축이 있는 타원 기어(38이)가 반대로 돌며
# 한 바퀴에 두 번 빨라졌다 느려졌다 해요. 타원의 반지름이 바뀌므로 피니언 축은 고정된 홈 막대(135° 방향)의
# 홈을 따라 미끄러지며 타원에 붙어 다녀요. 고무줄이 피니언 축을 타원 축 쪽으로 당겨 늘 물려 있게 해요(피니언 무게도 같은 쪽).
#
# 모델 그대로(×50 mm): 타원 피치 곡선 긴반지름 50 · 짧은반지름 30.5(가운데가 축), 피니언 12이, 홈 방향 135°.
#   타원 축은 모델 (7.5, 80) → 구멍 L7 (10, 80). 135° 선 위의 구멍 F13 (−50, 140) 이 막대 끝을 잡아요(홈 선이 축을 정확히 지나요).
# 이 모양: 압력각 20° 곧은 이 랙(사다리꼴)을 피치 곡선(타원·피니언 원) 위로 미끄럼 없이 굴려 깎은 모양(창성).
#   같은 랙으로 깎은 두 기어는 어디서든 맞물려요. 고무줄이 피니언을 눌러 붙이므로 이뿌리를 조금 깊게(1.4 모듈) 해
#   이 옆면이 먼저 닿게 했어요(이끝이 이뿌리를 긁지 않아요).
#
# 층(뒤판 앞면 = z 0, 앞으로 +): 타원·피니언 이 0.5~7.5 · 홈 막대 8~12(뒤로 기둥 둘 0~8) · 고무줄 실패 12.3~18.7
#   · 손잡이 날개 19.1~24.1 · 손잡이 꼬치 19.1~49.1. 타원은 막대의 L7 기둥(Ø10) 둘레를 돌고(구멍 Ø10.4, 한쪽 틈 0.2),
#   피니언은 굴대(Ø6)와 한 몸이에요. 굴대는 홈(폭 6.4, 한쪽 틈 0.2)을 지나 실패·날개까지 나와요.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 35
NAME = "슬롯 막대 달린 타원 기어"
MODEL = "m035"

# ═════════════════ 모델 값(×50 mm) ═════════════════
MODEL_A, MODEL_B = 1.0, 0.61                     # 모델 단위
MODEL_PIV = (0.15 * K.UNIT, 1.6 * K.UNIT)        # (7.5, 80)
MODEL_RHO = (0.87, 1.26)                         # 설계표: 피니언 축 위치(모델 단위)
MODEL_W_P = 1.6 * 1.5                            # 모델 피니언 각속도(OMEGA·1.5 rad/s)
MODEL_WE = (0.62, 1.02)                          # 설계표: 타원 각속도(rad/s)
MODEL_BAR, MODEL_SLOT = 1.5, (0.42, 1.4)

# ═════════════════ 치수 ═════════════════
A_E, B_E = MODEL_A * K.UNIT, MODEL_B * K.UNIT    # 50, 30.5
NT, NP = 38, 12
BETA = math.radians(135.0)
U = (math.cos(BETA), math.sin(BETA))             # 홈 방향(축에서 바깥으로)
HOLE_E, HOLE_F = "L7", "F13"
PIV = K.hole(HOLE_E)                             # (10, 80)
FAR = K.hole(HOLE_F)                             # (−50, 140)
RHO_F = math.hypot(FAR[0] - PIV[0], FAR[1] - PIV[1])   # 84.85
PA = math.radians(20.0)
BL = 0.15                                        # 랙 이를 두껍게 한 양 = 기어 이가 얇아진 양(피치선 위)
ADD_K, DED_K = 1.0, 1.4                          # 이끝·이뿌리(모듈 배)

GT = 7.0                                         # 타원·피니언 이 두께
RIM = 3.0
SPOKE_W = 6.0
HUB_R = 9.0
POST_D = 10.0
BORE_CLR = 0.2
BORE_D = POST_D + 2 * BORE_CLR                   # 10.4

AX_D = 6.0                                       # 피니언 굴대(한 몸)
AX_CLR = 0.2                                     # 굴대 ↔ 홈·실패 한쪽 틈
SLOT_HW = AX_D / 2 + AX_CLR                      # 3.2
BAR_HW = 7.0
KEY_F = 2.2                                      # 굴대 앞끝 두 면 깎음(평면 사이 4.4)
KEY_FIT = K.FIT_D - K.SKEWER_D                   # 날개 구멍 여유(지름)
ARM_L, PAD_R, ARM_W = 19.0, 7.5, 13.0            # 손잡이 날개(축에서 꼬치 구멍 19 mm)
HANDLE_LEN = 30

# 실패(고무줄 거는 곳): 45° V 홈
SP_RO, SP_DEPTH, SP_GW = 7.5, 2.0, 1.2
SP_T = SP_GW + 2 * SP_DEPTH + 2 * 0.6            # 6.4
SP_RB = SP_RO - SP_DEPTH                         # 5.5 홈 바닥 반지름

# 층(z)
E_Z0, E_Z1 = 0.5, 0.5 + GT                       # 타원·피니언 이 0.5 ~ 7.5
BAR_Z0, BAR_T = 8.0, 4.0
BAR_Z1 = BAR_Z0 + BAR_T                          # 12
SP_Z0 = BAR_Z1 + 0.3                             # 12.3
SP_Z1 = SP_Z0 + SP_T                             # 18.7
CR_Z0 = SP_Z1 + 0.4                              # 19.1
CR_T = 5.0
CR_Z1 = CR_Z0 + CR_T                             # 24.1
HD_Z0, HD_Z1 = CR_Z0, CR_Z0 + HANDLE_LEN         # 19.1 ~ 49.1
SKE_LEN, SKF_LEN = 25, 20                        # L7 꼬치(뒤끝 = 뒤판 뒷면), F13 꼬치
SKE_Z0, SKE_Z1 = -K.BOARD_T, SKE_LEN - K.BOARD_T     # −6 ~ 19
SKF_Z0, SKF_Z1 = -K.BOARD_T, SKF_LEN - K.BOARD_T     # −6 ~ 14
RING_T = 2.0
RING_Z0 = SKE_Z1 - 0.5 - RING_T                  # 16.5 ~ 18.5 (고무줄이 꼬치에서 빠지지 않게)

# 고무줄·무게(재료 짐작)
BAND_D = 1.5                                     # 고무줄 굵기
BAND_C = (75.0, 95.0)                            # 고른 고무줄 둘레(접어 편 길이의 두 배) 범위 mm: 지름 약 25~30 mm
EA_BAND = 2.0                                    # 고무줄 한 가닥을 두 배로 늘릴 때 힘(N) — 작은 사무용 고무줄의 낮은 쪽
MU = 0.3                                         # PLA 끼리 마찰
RHO_PLA = 1.24                                   # g/cm³
G_ACC = 0.00981                                  # N/g


# ═════════════════ 타원 피치 곡선(가운데가 축) ═════════════════
@lru_cache(None)
def _etab(n=24000):
    t = np.linspace(0.0, 2 * math.pi, n + 1)
    dx, dy = -A_E * np.sin(t), B_E * np.cos(t)
    sp = np.hypot(dx, dy)
    s = np.r_[0.0, np.cumsum((sp[1:] + sp[:-1]) / 2 * np.diff(t))]
    return t, s


L_E = float(_etab()[1][-1])                      # 피치 곡선 둘레
PITCH = L_E / NT
M = PITCH / math.pi                              # 모듈
RP = NP * PITCH / (2 * math.pi)                  # 피니언 피치 반지름
ADD, DED = ADD_K * M, DED_K * M
RA_P, RF_P = RP + ADD, RP - DED


def t_of_s(s):
    t, ss = _etab()
    k = math.floor(s / L_E)
    return float(np.interp(s - k * L_E, ss, t)) + 2 * math.pi * k


def s_of_t(tt):
    t, ss = _etab()
    k = math.floor(tt / (2 * math.pi))
    return float(np.interp(tt - 2 * math.pi * k, t, ss)) + L_E * k


def e_pt(tt):
    """매개변수 t → (x, y, 단위 접선 tx, ty). 반시계, 몸 좌표(원점 = 축, 긴 축 = +x)"""
    dx, dy = -A_E * math.sin(tt), B_E * math.cos(tt)
    d = math.hypot(dx, dy)
    return A_E * math.cos(tt), B_E * math.sin(tt), dx / d, dy / d


def e_pt_s(s):
    return e_pt(t_of_s(s))


def p_pt_s(s):
    """피니언 피치 원(호 길이 s, 반시계)"""
    a = s / RP
    return RP * math.cos(a), RP * math.sin(a), -math.sin(a), math.cos(a)


def e_curve(off=0.0, n=1440):
    pts = []
    for i in range(n):
        x, y, tx, ty = e_pt(2 * math.pi * i / n)
        pts.append((x + off * ty, y - off * tx))
    return Polygon(pts).buffer(0)


# ═════════════════ 랙으로 깎은 이 ═════════════════
def _rack_cut(pt, length, ds):
    """랙(곧은 이, 압력각 20°)을 피치 곡선 위로 굴리며 지나간 자리. 랙 이 가운데 = k·피치 → 기어 이골이 s = k·피치"""
    tn = math.tan(PA)
    w0 = (PITCH / 2 + BL) / 2
    y0, y1 = -DED, ADD + 1.0
    polys = []
    n = int(length / ds)
    for i in range(n):
        s = length * i / n
        x, y, tx, ty = pt(s)
        nx, ny = ty, -tx
        k0 = round(s / PITCH)
        for k in range(k0 - 3, k0 + 4):
            xc = k * PITCH - s
            q = [(xc - (w0 + y0 * tn), y0), (xc + (w0 + y0 * tn), y0), (xc + (w0 + y1 * tn), y1), (xc - (w0 + y1 * tn), y1)]
            polys.append(Polygon([(x + u * tx + v * nx, y + u * ty + v * ny) for u, v in q]))
    return unary_union(polys)


@lru_cache(None)
def e_teeth():
    """타원 기어 바깥 윤곽(구멍·창 없음), 몸 좌표"""
    return e_curve(ADD).difference(_rack_cut(e_pt_s, L_E, 0.2)).buffer(0).simplify(0.003)


@lru_cache(None)
def p_teeth():
    """피니언 윤곽(몸 좌표, 이골이 0°·30°·…)"""
    return Point(0, 0).buffer(RA_P, 256).difference(_rack_cut(p_pt_s, NP * PITCH, 0.08)).buffer(0).simplify(0.003)


def e_spokes():
    return unary_union([affinity.rotate(box(0, -SPOKE_W / 2, A_E, SPOKE_W / 2), a, origin=(0, 0)) for a in (0, 90, 180, 270)]
                       + [Point(0, 0).buffer(HUB_R, 64)])


@lru_cache(None)
def e_windows():
    inner = e_curve(-(DED + RIM)).buffer(-1.5, 32).buffer(1.5, 32)
    w = inner.difference(e_spokes())
    return w.buffer(-1.0, 16).buffer(1.0, 16)


@lru_cache(None)
def e_plan():
    return e_teeth().difference(e_windows()).difference(Point(0, 0).buffer(BORE_D / 2, 96)).buffer(0)


def ellipse_body():
    """뽑는 자세 = 조립 자세(납작하게). 몸 좌표 원점 = 축"""
    return K.prism(e_plan(), 0, GT)


# ═════════════════ 움직임(피니언이 타원 위를 구름, 홈 방향 고정) ═════════════════
C_PH = math.pi / 2 - math.pi / NP                # 피니언 이 위상(타원 이골 ↔ 피니언 이)


def _raw(tt):
    """접점 매개변수 t → (A, T, S, rho): 피니언 중심의 타원 좌표 방향각, 접선각, 호 길이, 축에서 거리"""
    x, y, tx, ty = e_pt(tt)
    cx, cy = x + RP * ty, y - RP * tx
    return math.atan2(cy, cx), math.atan2(ty, tx), s_of_t(tt), math.hypot(cx, cy)


@lru_cache(None)
def kin_table(n=7200):
    """한 바퀴(접점 t 0 → 2π) 표: t, 피니언 각 ψ, 타원 각 θe, 피니언 축 거리 ρ(모두 풀어서)"""
    ts = np.linspace(0.0, 2 * math.pi, n + 1)
    A, T, S, R = (np.array(v) for v in zip(*[_raw(t) for t in ts]))
    A, T = np.unwrap(A), np.unwrap(T)
    psi = S / RP + T + C_PH + BETA - A
    th = BETA - A
    return ts, psi, th, R


def _t0():
    """처음 자세: 타원 긴 축이 가로(θe = 0, 모델과 같음)"""
    ts, _, th, _ = kin_table()
    i = int(np.argmin(np.abs(th[: len(ts) // 2])))
    lo, hi = ts[max(i - 2, 0)], ts[i + 2]
    for _ in range(60):
        mid = (lo + hi) / 2
        if BETA - _raw(mid)[0] > 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


T0 = _t0()


def state(tt):
    """접점 t 에서 (ψ, θe, ρ): 표를 끼워 맞춘 값"""
    ts, psi, th, R = kin_table()
    k = math.floor(tt / (2 * math.pi))
    tr = tt - 2 * math.pi * k
    p = float(np.interp(tr, ts, psi)) + k * (psi[-1] - psi[0])
    e = float(np.interp(tr, ts, th)) + k * (th[-1] - th[0])
    return p, e, float(np.interp(tr, ts, R))


def p_center(rho):
    return PIV[0] + rho * U[0], PIV[1] + rho * U[1]


RHO_MIN = float(kin_table()[3].min())
RHO_MAX = float(kin_table()[3].max())


def ellipse2d(th, cx=PIV[0], cy=PIV[1]):
    return affinity.translate(affinity.rotate(e_plan(), th, origin=(0, 0), use_radians=True), cx, cy)


def pinion2d(psi, rho):
    return affinity.translate(affinity.rotate(p_teeth(), psi, origin=(0, 0), use_radians=True), *p_center(rho))


# ═════════════════ 피니언 + 굴대(한 몸) · 손잡이 날개 · 실패 ═════════════════
def key_shape(cx=0.0, cy=0.0, grow=0.0):
    r = AX_D / 2 + grow / 2
    f = KEY_F + grow / 2
    return Point(cx, cy).buffer(r, 64).intersection(box(cx - r - 1, cy - f, cx + r + 1, cy + f))


def pinion_solid():
    """뽑는 자세: 이 뒷면이 바닥(z 0), 굴대가 위로 서요(서포트 없음). 몸 좌표 원점 = 축, z 0 = 조립 z E_Z0"""
    e = 0.01
    m = K.prism(p_teeth(), 0, GT)
    m = m + K.prism(Point(0, 0).buffer(AX_D / 2, 64), GT - e, CR_Z0 - E_Z0)
    m = m + K.prism(key_shape(), CR_Z0 - E_Z0 - e, CR_Z1 - E_Z0)
    return m


def arm_plan():
    g = LineString([(-ARM_L, 0), (ARM_L, 0)]).buffer(ARM_W / 2, 48)
    g = unary_union([g, Point(-ARM_L, 0).buffer(PAD_R, 48), Point(ARM_L, 0).buffer(PAD_R, 48)])
    return g.difference(key_shape(grow=KEY_FIT)).difference(K.fit_hole(ARM_L, 0))


def crank_solid():
    return K.prism(arm_plan(), 0, CR_T)


def _rev(pts, seg=96):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def spool_profile():
    zm = SP_T / 2
    return [(SP_RO, 0), (SP_RO, zm - SP_GW / 2 - SP_DEPTH), (SP_RB, zm - SP_GW / 2), (SP_RB, zm + SP_GW / 2),
            (SP_RO, zm + SP_GW / 2 + SP_DEPTH), (SP_RO, SP_T)]


def spool_solid():
    """세워 뽑아요(45° V 홈이라 서포트 없음). 가운데 구멍 = 굴대 + 한쪽 0.2"""
    r_in = SLOT_HW
    pts = [(r_in, 0)] + spool_profile() + [(r_in, SP_T)]
    return _rev(pts)


# ═════════════════ 홈 막대(기둥 둘 달림) ═════════════════
def _slot_ends():
    return RHO_MIN - 0.6, RHO_MAX + 0.6


def bar_plan_local():
    """막대 몸 좌표: 축(L7) = 원점, 홈 방향 = +x. 막대 축선에 대해 위아래 대칭"""
    r0, r1 = _slot_ends()
    g = LineString([(0, 0), (RHO_F, 0)]).buffer(BAR_HW, 64)
    cut = unary_union([LineString([(r0, 0), (r1, 0)]).buffer(SLOT_HW, 48), K.fit_hole(0, 0), K.fit_hole(RHO_F, 0)])
    return g.difference(cut)


def post_local(x):
    return Point(x, 0).buffer(POST_D / 2, 64).difference(K.fit_hole(x, 0))


def _to_world(g):
    return affinity.translate(affinity.rotate(g, BETA, origin=(0, 0), use_radians=True), *PIV)


def bar_plan():
    return _to_world(bar_plan_local())


def bar_print():
    """뽑는 자세: 막대 앞면이 바닥(z 0), 기둥이 위로 서요. 막대가 축선 대칭이라 뒤집어도 같은 모양"""
    m = K.prism(bar_plan_local(), 0, BAR_T)
    for x in (0.0, RHO_F):
        m = m + K.prism(post_local(x), BAR_T - 0.01, BAR_T + BAR_Z0)
    return m


def bar_solid():
    """조립 좌표(뒤판 앞면 z 0): 기둥 0 ~ 8, 막대 8 ~ 12"""
    m = K.prism(bar_plan_local(), BAR_Z0, BAR_Z1)
    for x in (0.0, RHO_F):
        m = m + K.prism(post_local(x), 0.0, BAR_Z0 + 0.01)
    return m.rotate((0, 0, math.degrees(BETA))).translate((PIV[0], PIV[1], 0.0))


# ═════════════════ 조립 자세의 입체 ═════════════════
def ellipse_at(th):
    return ellipse_body().rotate((0, 0, math.degrees(th))).translate((PIV[0], PIV[1], E_Z0))


def pinion_at(psi, rho):
    cx, cy = p_center(rho)
    return pinion_solid().rotate((0, 0, math.degrees(psi))).translate((cx, cy, E_Z0))


def spool_at(rho):
    cx, cy = p_center(rho)
    return spool_solid().translate((cx, cy, SP_Z0))


def crank_at(psi, rho):
    cx, cy = p_center(rho)
    return crank_solid().rotate((0, 0, math.degrees(psi))).translate((cx, cy, CR_Z0))


def handle_xy(psi, rho):
    cx, cy = p_center(rho)
    return cx + ARM_L * math.cos(psi), cy + ARM_L * math.sin(psi)


def sk(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring(x, y, z0, t):
    return (K.prism(Point(x, y).buffer(K.RING_OD / 2, 48), z0, z0 + t)
            - K.prism(Point(x, y).buffer(K.RING_D / 2, 48), z0 - 1.0, z0 + t + 1.0))


def handle_at(psi, rho):
    return sk(*handle_xy(psi, rho), HD_Z0, HD_Z1)


PARTS = [
    dict(file="035-ellipse.stl", label="타원 기어(톱니 38개, 바퀴살 창)", count=1, make=ellipse_body,
         pose="납작하게 뽑아요. 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 필요 없어요"),
    dict(file="035-pinion.stl", label="피니언 + 굴대(한 몸, 톱니 12개)", count=1, make=pinion_solid,
         pose="톱니 뒷면을 바닥에, 굴대가 위로 서게 뽑아요. 서포트 필요 없어요"),
    dict(file="035-slot-bar.stl", label="홈 막대(기둥 2개 달림)", count=1, make=bar_print,
         pose="막대 앞면을 바닥에, 기둥이 위로 서게 뽑아요. 서포트 필요 없어요"),
    dict(file="035-spool.stl", label="고무줄 실패(고무줄이 걸리는 홈 바퀴)", count=1, make=spool_solid,
         pose="세워 뽑아요(홈 옆면이 45°라 서포트 필요 없어요)"),
    dict(file="035-crank.stl", label="손잡이 날개(꼬치 손잡이 구멍)", count=1, make=crank_solid,
         pose="납작하게 뽑아요"),
]
SKEWERS = [
    dict(len=SKE_LEN, count=1, use="타원 기어의 축·막대 가운데 기둥·고무줄 걸이(뒤끝 = 뒤판 뒷면)", at=[HOLE_E]),
    dict(len=SKF_LEN, count=1, use="막대 끝 기둥(뒤끝 = 뒤판 뒷면)", at=[HOLE_F]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(날개 끝 구멍에 뒷면과 같게 꽂음)", at=[]),
]
RINGS = {2: 1, 4: 0}
BUY = [(f"고리 모양 작은 고무줄(펼친 둘레 {BAND_C[0]:g}~{BAND_C[1]:g} mm, 눕혀 놓은 지름 약 25~30 mm)", "1개")]


# ═════════════════ 숫자(글·그림·검사가 같이 씀) ═════════════════
def _ratio_at(tt):
    """접점 t 에서 타원 빠르기 / 피니언 빠르기(미분을 식으로): A' / ψ', ψ' = S'/rp + T' − A'"""
    x, y, tx, ty = e_pt(tt)
    v = math.hypot(A_E * math.sin(tt), B_E * math.cos(tt))          # S'
    dT = A_E * B_E / (v * v)                                          # T' = 곡률 × S'
    cx, cy = x + RP * ty, y - RP * tx
    dA = (v + RP * dT) * (cx * ty - cy * tx) / (cx * cx + cy * cy)   # c' = (S' + rp·T') τ
    return dA / (v / RP + dT - dA)


@lru_cache(None)
def ratio_table():
    """타원 빠르기 / 피니언 빠르기(크기). x = 피니언이 돈 바퀴 수"""
    ts, psi, th, R = kin_table()
    r = np.array([_ratio_at(t) for t in ts])
    return (psi - psi[0]) / (2 * math.pi), r, R


RATIO_MIN = float(ratio_table()[1].min())
RATIO_MAX = float(ratio_table()[1].max())
TRAVEL = RHO_MAX - RHO_MIN
P_TURNS = float((kin_table()[1][-1] - kin_table()[1][0]) / (2 * math.pi))


def band_loop(rho):
    """고무줄이 걸린 길이(두 가닥 + L7 꼬치·실패 홈에 감긴 반 바퀴씩)"""
    r1, r2 = K.SKEWER_D / 2 + BAND_D / 2, SP_RB + BAND_D / 2
    d = rho
    a = math.asin((r2 - r1) / d)
    return 2 * math.sqrt(d * d - (r2 - r1) ** 2) + (math.pi + 2 * a) * r2 + (math.pi - 2 * a) * r1


def band_force(rho, circ):
    """두 가닥이 당기는 힘(N)"""
    return max(0.0, 2 * EA_BAND * (band_loop(rho) / circ - 1.0))


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="타원 기어는 가운데에 축이 있어서, 축에서 톱니까지의 거리(반지름)가 긴 쪽은 50 mm, 짧은 쪽은 30 mm 쯤이에요. "
              "작은 피니언(톱니가 12개인 작은 톱니바퀴)을 같은 빠르기로 돌리면, 피니언이 짧은 쪽을 밀 때는 타원 기어가 빨리 돌고 "
              "긴 쪽을 밀 때는 천천히 돌아요. 한 바퀴에 두 번 빨라졌다 느려졌다 해요. "
              "반지름이 바뀌니 피니언 축은 제자리에 있을 수 없어요. 그래서 피니언 축이 홈 막대(책 제목의 「슬롯 막대」)의 긴 홈을 따라 "
              f"약 {TRAVEL:.0f} mm 오르내리고, 고무줄이 피니언을 타원 쪽으로 늘 당겨 톱니가 떨어지지 않아요.",
    steps=[
        f"꼬치를 {SKE_LEN} mm, {SKF_LEN} mm, {HANDLE_LEN} mm 로 하나씩 잘라요. {SKE_LEN} mm 꼬치를 앞에서 {HOLE_E} 구멍에 꽂아 "
        "뒤끝이 뒤판 뒷면과 같아지게 해요.",
        f"타원 기어를 {HOLE_E} 꼬치에 걸어 뒤판에 대요. 바퀴살 하나가 가로(긴 쪽이 좌우)가 되게 둬요.",
        "피니언을 굴대(피니언 가운데에서 앞으로 튀어나온 굵은 막대)가 앞으로 오게 타원 기어 왼쪽 위 톱니에 맞물려 둬요. 굴대는 L7 구멍에서 왼쪽 위로 45° 비스듬히 뻗은 방향에 와요.",
        f"홈 막대를 앞면이 앞으로 오게 씌워요. {HOLE_E} 꼬치를 막대 가운데 기둥 구멍에, 피니언 굴대를 긴 홈에 넣고, "
        f"막대 끝 기둥 구멍을 {HOLE_F} 에 맞춰 뒤판까지 밀어요. 그다음 {SKF_LEN} mm 꼬치를 막대 끝 구멍으로 {HOLE_F} 에 꽂아요.",
        f"실패(고무줄이 걸리는 홈 바퀴)를 굴대에 끼워 막대 앞에 둬요. 고무줄을 실패 홈과 {HOLE_E} 꼬치에 걸고, 꼬치 끝에 멈춤 고리(2 mm 얇은 고리)를 끼워 고무줄이 빠지지 않게 해요.",
        f"손잡이 날개의 가운데 구멍(두 면이 평평해요)을 굴대 끝에 꼭 끼우고, {HANDLE_LEN} mm 꼬치를 날개 끝 구멍에 앞에서 꽂아 손잡이로 써요.",
        "손잡이를 같은 빠르기로 천천히 돌려요. 타원 기어가 빨라졌다 느려졌다 하고, 피니언 굴대가 홈을 따라 오르내리는 걸 봐요.",
    ],
    ask=["타원 기어가 가장 빨리 돌 때 피니언 굴대는 홈의 아래쪽(L7 가까이)과 위쪽 중 어디에 있나요? 반지름으로 까닭을 말해 봐요.",
         "고무줄을 빼고 손잡이를 돌리면 어떤 일이 생길까요? 피니언이 무거우면 고무줄이 없어도 될까요?"],
    simplify=[
        f"타원 기어 축을 모델 자리에서 오른쪽으로 {PIV[0] - MODEL_PIV[0]:g} mm 옮겨 구멍 {HOLE_E} 에 맞췄어요. "
        f"홈 방향(왼쪽 위로 45° 기운 선)이 지나는 구멍 {HOLE_F} 로 막대 끝을 잡아요. 타원 모양·톱니 수·홈 방향은 모델과 같아 움직임 숫자도 같아요.",
        f"모델의 홈 막대는 길이 {MODEL_BAR * K.UNIT:g} mm 이지만, 막대 끝을 {HOLE_F} 구멍에 꽂으려고 {RHO_F + BAR_HW:.0f} mm 로 늘렸어요. "
        "막대는 모델처럼 움직이지 않아요.",
        "모델의 쇠 스프링 대신 고무줄이 실패와 L7 꼬치 사이에서 피니언을 당겨요. "
        "모델에서 홈 속을 미끄러지는 작은 덩어리 대신, 피니언과 한 몸인 굴대가 홈에서 미끄러지고(한쪽 틈 0.2 mm), 실패가 고무줄을 받아요.",
        "톱니는 곧은 톱니 막대(랙)를 굴려 깎은 모양이에요. 고무줄이 피니언을 눌러 붙여서 톱니 사이 틈이 저절로 없어져요. "
        "톱니 끝이 반대 기어의 톱니 사이 바닥에 닿지 않게 그 바닥을 조금 깊게 팠어요.",
        "손잡이는 모델에 없어요. 막대 앞에서 돌리게 날개를 따로 뽑아 굴대 끝(두 면 깎음)에 끼우고 꼬치 손잡이를 꽂았어요. "
        "타원 기어 안쪽은 바퀴살 창으로 비웠고, 모델에 있는 전시용 받침대와 화살표는 없어요.",
    ],
    note="타원 기어·손잡이 날개는 납작하게, 피니언은 톱니 뒷면을 바닥에(굴대가 위로), 홈 막대는 앞면을 바닥에(기둥이 위로), "
         "실패는 세워서 뽑아요. 모두 서포트(출력할 때 허공을 받쳐 주는 가는 기둥)가 필요 없어요. 톱니가 가늘어서 벽(바깥 테두리)을 3겹 이상, 속 채움을 20% 로 하길 권해요. "
         "굴대가 홈이나 실패에서 빡빡하면 굴대를 사포로 살짝 문질러요.",
)


# ═════════════════ 그림 ═════════════════
def band2d(rho):
    """앞에서 본 고무줄(두 가닥): L7 꼬치 ↔ 실패 홈 바닥"""
    cx, cy = p_center(rho)
    r1, r2 = K.SKEWER_D / 2 + BAND_D / 2, SP_RB + BAND_D / 2
    hull = unary_union([Point(*PIV).buffer(r1 + BAND_D / 2, 32), Point(cx, cy).buffer(r2 + BAND_D / 2, 48)]).convex_hull
    inner = unary_union([Point(*PIV).buffer(r1 - BAND_D / 2, 32), Point(cx, cy).buffer(r2 - BAND_D / 2, 48)]).convex_hull
    return hull.difference(inner)


def _t_rho(which):
    ts, _, _, R = kin_table()
    i = int(np.argmin(R) if which == "min" else np.argmax(R))
    return float(ts[i])


def _scene(f, tt, title, sub):
    psi, th, rho = state(tt)
    cx, cy = p_center(rho)
    f.board(cols=("B", "Q"), rows=(1, 15))
    f.printed(ellipse2d(th), 0.85)
    f.path(affinity.translate(affinity.rotate(e_curve(0.0, 720), th, origin=(0, 0), use_radians=True), *PIV), "none", "#dc2626", 0.8, dash="3 2")
    f.printed(pinion2d(psi, rho), 1.0, "hp2", 1.4)
    f.printed(bar_plan(), 0.45)
    f.path(Point(cx, cy).buffer(SP_RO, 48).difference(Point(cx, cy).buffer(SLOT_HW, 32)), "#ffffff", "#c2410c", 1.0, 0.95)
    f.path(band2d(rho), "#a78bfa", "#6d28d9", 0.8)                   # 고무줄(실패 홈 ↔ L7 꼬치)
    f.printed(affinity.translate(affinity.rotate(arm_plan(), psi, origin=(0, 0), use_radians=True), cx, cy), 0.6, "hp2", 1.0)
    hx, hy = handle_xy(psi, rho)
    f.skewer_end(hx, hy, name="", dy=0)
    f.path(Point(*PIV).buffer(K.RING_OD / 2, 32).difference(Point(*PIV).buffer(K.RING_D / 2, 24)), "#14a89a", "#0f766e", 0.8, 0.8)
    f.skewer_end(*PIV, dy=-12.0)
    f.skewer_end(*FAR, dy=-9.0)
    f.arc_arrow(cx, cy, ARM_L + PAD_R + 4, 200, 280)
    f.arc_arrow(*PIV, A_E + 6, -10, -60)
    X, _ = f.xy(0, 0)
    f.text(X, f.xy(0, 168)[1] - 44, title, "t", px=True)
    f.text(X, f.xy(0, 168)[1] - 24, sub, "s", px=True)


def _graph(f, x0, y0, w, h, xs, ys, lo, hi, ticks, fmt, color, title, xlab):
    def P(x, v):
        return x0 + w * x / xs[-1], y0 + h * (hi - v) / (hi - lo)
    f.text(x0 - 60, y0 - 12, title, "h", "start", px=True)
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    for v in ticks:
        X0_, Y = P(0, v)
        X1_, _ = P(xs[-1], v)
        f.raw(f'<line x1="{X0_:.1f}" y1="{Y:.1f}" x2="{X1_:.1f}" y2="{Y:.1f}" stroke="#e2e8f0" stroke-width="1"/>')
        f.text(X0_ - 6, Y + 4, fmt(v), "s", "end", px=True)
    for k in range(0, int(xs[-1]) + 1):
        X, Y = P(k, lo)
        f.text(X, Y + 16, f"{k}", "s", px=True)
    step = max(1, len(xs) // 1200)
    pts = [P(x, v) for x, v in zip(xs[::step], ys[::step])]
    f.raw(f'<polyline points="{" ".join(f"{a:.1f},{b:.1f}" for a, b in pts)}" fill="none" stroke="{color}" stroke-width="2.2"/>')
    f.text(x0 + w / 2, y0 + h + 34, xlab, "s", px=True)


def _side_view(f, ox, oy, sv):
    """옆모습: 피니언 굴대 자리에서 홈을 가로로 자른 모습. 가로 = 앞으로 z, 세로 = 홈에 수직인 방향"""
    f.at(ox, oy, sv)
    hw = 30.0
    f.path(box(-K.BOARD_T, -hw, 0, hw), "#e8d3b0", "#9a7b4f", 1.2)

    def rect(z0, z1, a, b, op=0.95):
        f.printed(box(z0, a, z1, b), op)
    rect(E_Z0, E_Z1, -RA_P, RA_P)                                    # 피니언 이
    rect(E_Z1 - 0.01, CR_Z0, -AX_D / 2, AX_D / 2)                    # 굴대
    rect(CR_Z0, CR_Z1, -KEY_F, KEY_F)                                # 두 면 깎은 끝
    for sg in (-1, 1):
        rect(BAR_Z0, BAR_Z1, sg * SLOT_HW, sg * BAR_HW, 0.5)          # 막대(홈 자리 비었음)
        zm = SP_Z0 + SP_T / 2
        prof = [(SP_Z0, SLOT_HW), (SP_Z0, SP_RO), (zm - SP_GW / 2 - SP_DEPTH, SP_RO), (zm - SP_GW / 2, SP_RB),
                (zm + SP_GW / 2, SP_RB), (zm + SP_GW / 2 + SP_DEPTH, SP_RO), (SP_Z1, SP_RO), (SP_Z1, SLOT_HW)]
        f.path(Polygon([(z, sg * r) for z, r in prof]), "#ffffff", "#c2410c", 1.0)   # 실패
        f.path(Point(zm, sg * (SP_RB + BAND_D / 2)).buffer(BAND_D / 2, 16), "#7c3aed", "#5b21b6", 0.6)  # 고무줄
        rect(CR_Z0, CR_Z1, sg * (KEY_F + KEY_FIT / 2), sg * (ARM_L + PAD_R), 0.6)    # 날개
    f.path(box(HD_Z0, ARM_L - K.SKEWER_D / 2, HD_Z1, ARM_L + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)   # 손잡이 꼬치
    return hw


def draw_assembly():
    f = K.Fig(1000, 1500)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)", "h", "start", px=True)
    f.text(20, 50, "주황 빗금 = 출력 부품(타원 기어, 피니언, 반투명 홈 막대, 맨 앞 손잡이 날개), 흰 고리 = 실패, 보라 선 = 고무줄, 청록 = 멈춤 고리.", "s", "start", px=True)
    f.text(20, 68, "빨간 점선 = 타원 피치 곡선(두 기어가 굴러 맞닿는 선), 갈색 원 = 꼬치 끝(파란 글자 = 꽂는 구멍).", "s", "start", px=True)
    sc = 2.2
    oy = 150 + sc * 168
    f.at(30 + sc * 98, oy, sc)
    t_lo = _t_rho("min")
    t_hi = _t_rho("max")
    _scene(f, t_lo, "피니언이 짧은 반지름을 밀 때: 굴대가 홈 아래쪽", f"축에서 피니언 축까지 {RHO_MIN:.1f} mm, 타원이 빨라요(피니언의 {RATIO_MAX:.3f}배)")
    f.at(510 + sc * 98, oy, sc)
    _scene(f, t_hi, "피니언이 긴 반지름을 밀 때: 굴대가 홈 위쪽", f"축에서 피니언 축까지 {RHO_MAX:.1f} mm, 타원이 느려요(피니언의 {RATIO_MIN:.3f}배)")
    # 그래프
    xs, r, R = ratio_table()
    gy = oy - sc * 12 + 70
    _graph(f, 90, gy, 860, 150, xs, r, 0.24, 0.44, [0.25, 0.30, 0.35, 0.40], lambda v: f"{v:.2f}", "#c2410c",
           "피니언을 같은 빠르기로 돌릴 때 타원 기어의 빠르기(피니언의 몇 배)",
           f"피니언이 돈 바퀴 수 — 타원 한 바퀴(피니언 {P_TURNS:.2f} 바퀴)에 두 번 빨라졌다({RATIO_MAX:.3f}배) 느려졌다({RATIO_MIN:.3f}배) 해요")
    gy2 = gy + 150 + 90
    _graph(f, 90, gy2, 860, 130, xs, R, 40, 66, [42, 46, 50, 54, 58, 62], lambda v: f"{v:g}", "#2563eb",
           "타원 축(L7)에서 피니언 굴대까지 거리(mm) — 굴대가 홈에서 오가는 길",
           f"피니언이 돈 바퀴 수 — {RHO_MIN:.1f} ~ {RHO_MAX:.1f} mm, 오가는 거리 {TRAVEL:.1f} mm(한 바퀴에 두 번 왕복)")
    # 옆모습
    top = gy2 + 130 + 80
    f.text(20, top, "옆모습: 피니언 굴대 자리에서 홈을 가로로 자른 모습 (왼쪽 = 뒤판, 오른쪽 = 앞, 숫자는 두께 mm)", "h", "start", px=True)
    sv = 5.5
    oy2 = top + 40 + sv * 30
    ox = 60 + sv * K.BOARD_T
    hw = _side_view(f, ox, oy2, sv)

    def zx(z):
        return ox + sv * z
    ytop, ybot = oy2 - sv * hw, oy2 + sv * hw
    for k, (z, nme) in enumerate([(-3, "뒤판 6"), ((E_Z0 + E_Z1) / 2, "피니언 7"), ((BAR_Z0 + BAR_Z1) / 2, "홈 막대 4"),
                                  ((SP_Z0 + SP_Z1) / 2, f"실패 {SP_T:g}"), ((CR_Z0 + CR_Z1) / 2, f"날개 {CR_T:g}")]):
        yy = ytop - 8 - (18 if k % 2 else 0)
        f.text(zx(z), yy, nme, "s", px=True)
        f.raw(f'<polyline points="{zx(z):.1f},{yy + 3:.1f} {zx(z):.1f},{ytop + 6:.1f}" class="lead"/>')
    f.text(zx(HD_Z1) + 6, oy2 - sv * ARM_L + 4, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start", px=True)
    tx = zx(HD_Z1) + 150
    for i, ln in enumerate([f"굴대 지름 {AX_D:g}, 홈 폭 {2 * SLOT_HW:.1f}: 한쪽 틈 {AX_CLR:g} mm",
                            f"실패 구멍 지름 {2 * SLOT_HW:.1f}, 홈 깊이 {SP_DEPTH:g} mm(고무줄 자리)",
                            f"피니언 톱니 끝 지름 {2 * RA_P:.1f} 이 홈보다 커서 앞으로 안 빠져요",
                            f"타원 기어는 피니언과 같은 높이(뒤판 앞 {E_Z0:g}~{E_Z1:g} mm)에서 L7 기둥(지름 {POST_D:g}) 둘레를 돌아요",
                            f"꼬치: {HOLE_E} {SKE_LEN} mm(앞끝 {SKE_Z1:g}), {HOLE_F} {SKF_LEN} mm(앞끝 {SKF_Z1:g}), 손잡이 {HANDLE_LEN} mm",
                            f"멈춤 고리 2 mm 1개: {HOLE_E} 꼬치 끝(고무줄이 안 빠지게)"]):
        f.text(tx, ytop + 14 + 20 * i, ln, "s", "start", px=True)
    f.h = ybot + 40
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1000, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)
    # ① 타원
    s1 = 3.0
    gx, gy = 220, 210
    f.text(gx, 70, "① 타원 기어 1개(납작하게)", "t", px=True)
    f.at(gx, gy, s1)
    f.printed(e_plan())
    f.path(e_curve(0.0, 720), "none", "#dc2626", 0.8, dash="3 2")
    ra = A_E + ADD
    rb = B_E + ADD
    f.dimension(-ra, -rb - 6, ra, -rb - 6, f"긴 쪽 {2 * ra:.1f}", (0, 16))
    f.dimension(ra + 6, -rb, ra + 6, rb, f"{2 * rb:.1f}", (22, 4))
    f.label(BORE_D / 2 * 0.7, BORE_D / 2 * 0.7, ra * 0.45, rb + 8, f"기둥 구멍 Ø{BORE_D:g}", "start")
    f.text(gx, gy + s1 * rb + 50, f"톱니 {NT}개, 모듈(톱니 크기) 약 {M:.2f}, 두께 {GT:g}", "s", px=True)
    f.text(gx, gy + s1 * rb + 68, f"피치 곡선 = 긴 지름 {2 * A_E:g}, 짧은 지름 {2 * B_E:g} 인 타원(빨간 점선)", "s", px=True)
    # ② 피니언
    s2 = 4.0
    px_, py_ = 600, 170
    f.text(px_ + 60, 70, "② 피니언 + 굴대 1개(한 몸, 굴대가 위로)", "t", px=True)
    f.at(px_, py_, s2)
    f.printed(p_teeth(), 0.95, "hp2", 1.3)
    f.path(key_shape(), "#fde7c8", "#b45309", 1.0)
    f.dimension(-RA_P, -RA_P - 4, RA_P, -RA_P - 4, f"Ø{2 * RA_P:.1f}", (0, 16))
    f.text(px_, py_ + s2 * RA_P + 46, f"앞에서: 톱니 {NP}개", "s", px=True)
    ox2 = 720
    f.at(ox2, py_, s2)                                                     # 옆모습: 가로 = z(뒤 → 앞)
    zt = CR_Z1 - E_Z0
    for z0, z1, r_ in [(0, GT, RA_P), (GT, CR_Z0 - E_Z0, AX_D / 2), (CR_Z0 - E_Z0, zt, KEY_F)]:
        f.printed(box(z0, -r_, z1, r_), 0.95)
    f.dimension(0, -RA_P - 4, zt, -RA_P - 4, f"길이 {zt:.1f}", (0, 16))
    f.text(ox2 + s2 * (GT + 6), py_ - s2 * 6 - 6, f"굴대 Ø{AX_D:g}", "s", "start", px=True)
    f.text(ox2 + s2 * (zt - 2.5), py_ + s2 * 4 + 14, f"두 면 깎음 {2 * KEY_F:g}", "s", px=True)
    # ③ 홈 막대
    s3 = 2.6
    bx, by = 80, 470
    f.text(330, 400, "③ 홈 막대 1개(앞면이 아래, 기둥 두 개가 위로)", "t", px=True)
    f.at(bx + s3 * BAR_HW, by, s3)
    bl = bar_plan_local()
    f.printed(bl)
    for x in (0.0, RHO_F):
        f.printed(post_local(x), 0.9, "hp2", 1.2)
    r0, r1 = _slot_ends()
    f.dimension(0, -BAR_HW - 5, RHO_F, -BAR_HW - 5, f"기둥 사이 {RHO_F:.2f}(L7과 F13)", (0, 16))
    f.dimension(r0 - SLOT_HW, BAR_HW + 4, r1 + SLOT_HW, BAR_HW + 4, f"홈 길이 {r1 - r0 + 2 * SLOT_HW:.1f}, 폭 {2 * SLOT_HW:.1f}", (0, -8))
    f.text(bx + s3 * (RHO_F / 2 + BAR_HW), by + s3 * BAR_HW + 50, f"막대 폭 {2 * BAR_HW:g}, 두께 {BAR_T:g}. 기둥 Ø{POST_D:g} 높이 {BAR_Z0:g}(속은 꼬치 구멍 Ø{K.FIT_D:g})", "s", px=True)
    # ④ 실패 ⑤ 날개
    s4 = 5.0
    f.text(650, 400, "④ 실패 1개(세워서)", "t", px=True)
    f.at(600, 470, s4)
    prof = [(SLOT_HW, 0)] + spool_profile() + [(SLOT_HW, SP_T)]
    for sg in (-1, 1):
        f.printed(Polygon([(sg * r_, z) for r_, z in prof]), 0.95)
    f.text(720, 445, f"바깥 Ø{2 * SP_RO:g}, 홈 바닥 Ø{2 * SP_RB:g}", "s", "start", px=True)
    f.text(720, 462, f"높이 {SP_T:g}, 구멍 Ø{2 * SLOT_HW:.1f}", "s", "start", px=True)
    f.text(720, 479, f"홈 깊이 {SP_DEPTH:g} mm(45°)", "s", "start", px=True)
    f.text(600, 494, "반으로 자른 모습(가운데가 굴대 구멍)", "s", px=True)
    s5 = 3.4
    f.text(750, 540, "⑤ 손잡이 날개 1개(납작하게)", "t", px=True)
    f.at(750, 600, s5)
    f.printed(arm_plan())
    f.dimension(-ARM_L - PAD_R, -ARM_W / 2 - 4, ARM_L + PAD_R, -ARM_W / 2 - 4, f"{2 * (ARM_L + PAD_R):g}", (0, 16))
    f.text(750, 600 + s5 * ARM_W / 2 + 50, f"두께 {CR_T:g}. 꼬치 구멍은 축에서 {ARM_L:g} mm", "s", px=True)
    # 표
    x0, y0 = 40, 680
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, s_ in enumerate(SKEWERS):
        yy = y0 + 28 + 38 * i
        f.text(x0 + 8, yy, f"{s_['len']} mm {s_['count']}개" + (f"  ({', '.join(s_['at'])} 에 꽂음)" if s_["at"] else "  (손잡이)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, s_["use"], "s", "start", px=True)
    yy = y0 + 28 + 38 * len(SKEWERS) + 8
    f.text(x0, yy, f"멈춤 고리(공용) 2 mm: {RINGS[2]}개({HOLE_E} 꼬치 끝). 더 살 것: 고리 모양 작은 고무줄 1개(펼친 둘레 {BAND_C[0]:g}~{BAND_C[1]:g} mm).", "t", "start", px=True)
    f.text(x0, yy + 22, f"모두 256 mm 출력판 안에 들어가요(타원 기어 {2 * ra:.0f} mm, 홈 막대 {RHO_F + 2 * BAR_HW:.0f} mm).", "s", "start", px=True)
    f.h = yy + 44
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _parts2d(tt):
    psi, th, rho = state(tt)
    cx, cy = p_center(rho)
    return dict(
        ell=ellipse2d(th), pin=pinion2d(psi, rho), key=key_shape(cx, cy), bar=bar_plan(),
        spool=Point(cx, cy).buffer(SP_RO, 48).difference(Point(cx, cy).buffer(SLOT_HW, 32)),
        band=band2d(rho),
        ring=Point(*PIV).buffer(K.RING_OD / 2, 32).difference(Point(*PIV).buffer(K.RING_D / 2, 24)),
        arm=affinity.translate(affinity.rotate(arm_plan(), psi, origin=(0, 0), use_radians=True), cx, cy),
        hd=Point(*handle_xy(psi, rho)).buffer(K.SKEWER_D / 2 + 0.4, 24), c=(cx, cy))


def draw_steps():
    p = _parts2d(T0)
    c = p["c"]
    pin_stack = [("뒤판", K.BOARD_T, "board"), ("", E_Z0, "gap"), ("피니언 7", GT, "new"), ("굴대", CR_Z1 - E_Z1, "new")]
    steps = [
        dict(cap=f"{SKE_LEN} mm 꼬치를 {HOLE_E} 구멍에 꽂아요. 뒤끝은 뒤판 뒷면과 같게 해요.",
             sk=[HOLE_E], stack=[("뒤판", K.BOARD_T, "board"), (f"앞으로 {SKE_Z1:g}", SKE_Z1, "gap")]),
        dict(cap="타원 기어를 L7 꼬치에 걸어 뒤판에 대요. 긴 쪽이 좌우로 오게 둬요.",
             new=[p["ell"]], sk_old=[HOLE_E]),
        dict(cap="피니언을 굴대가 앞으로 오게 타원 왼쪽 위 톱니에 맞물려 둬요(굴대 = 피니언 가운데에서 앞으로 튀어나온 막대).",
             new=[p["pin"]], old=[p["ell"]], sk_old=[HOLE_E], stack=pin_stack, rod=False, stack_title="피니언 옆모습(왼쪽 뒤판 → 오른쪽 앞)"),
        dict(cap=f"홈 막대를 씌워요. 가운데 기둥은 L7 꼬치에, 굴대는 홈에, 끝 기둥은 {HOLE_F} 에. {SKF_LEN} mm 꼬치를 {HOLE_F} 에 꽂아요.",
             new=[p["bar"]], old=[p["ell"], p["pin"]], sk=[HOLE_F], sk_old=[HOLE_E],
             stack=[("뒤판", K.BOARD_T, "board"), ("기둥 8", BAR_Z0, "new"), ("막대 4", BAR_T, "new")]),
        dict(cap="실패(고무줄이 걸리는 홈 바퀴)를 굴대에 끼우고, 고무줄을 실패 홈과 L7 꼬치에 걸어요. L7 꼬치 끝에 멈춤 고리를 끼워요.",
             new=[p["spool"], p["band"], p["ring"]], old=[p["ell"], p["pin"], p["bar"]], sk_old=[HOLE_E, HOLE_F],
             stack=[("뒤판", K.BOARD_T, "board"), ("기둥", BAR_Z0, "old"), ("막대", BAR_T, "old"), ("", RING_Z0 - BAR_Z1, "gap"), ("고리2", RING_T, "ring")]),
        dict(cap=f"손잡이 날개를 굴대 끝에 꼭 끼우고, {HANDLE_LEN} mm 꼬치를 날개 끝 구멍에 꽂아요.",
             new=[p["arm"], p["hd"]], old=[p["ell"], p["pin"], p["bar"], p["spool"], p["band"], p["ring"]], sk_old=[HOLE_E, HOLE_F],
             stack=[("피니언", GT, "old"), ("막대", BAR_Z1 - E_Z1, "old"), ("실패", CR_Z0 - BAR_Z1, "old"), ("날개 5", CR_T, "new")],
             rod=False, stack_title="굴대 자리 옆모습"),
        dict(cap="손잡이를 같은 빠르기로 돌려요. 타원이 빨라졌다 느려졌다 하고, 굴대가 홈을 오르내려요.",
             old=[p["ell"], p["pin"], p["bar"], p["spool"], p["band"], p["ring"], p["arm"], p["hd"]], sk_old=[HOLE_E, HOLE_F],
             spin=[(c[0], c[1], ARM_L + PAD_R + 4, 200, 280), (PIV[0], PIV[1], A_E + 6, -10, -60)],
             arrows=[(c[0] + 10 * U[0] - 12 * U[1], c[1] + 10 * U[1] + 12 * U[0], c[0] - 10 * U[0] - 12 * U[1], c[1] - 10 * U[1] + 12 * U[0])]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("B", "Q"), rows=(1, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _local_pair(tt, dpsi=0.0, drho=0.0, win=16.0):
    """접점 둘레 창 안의 타원·피니언 단면(세계 좌표)"""
    psi, th, rho = state(tt)
    cx, cy = p_center(rho - drho)
    pc = p_center(rho)
    x, y, tx, ty = e_pt(tt)
    c, s_ = math.cos(th), math.sin(th)
    kx, ky = PIV[0] + c * x - s_ * y, PIV[1] + s_ * x + c * y        # 접점(세계)
    w = Point(kx, ky).buffer(win, 32)
    a = ellipse2d(th).intersection(w)
    b = affinity.translate(affinity.rotate(p_teeth(), psi + dpsi, origin=(0, 0), use_radians=True), cx, cy).intersection(w)
    return a, b, (kx, ky), pc


def _mesh_scan(n=720):
    ov, gap = 0.0, 9e9
    for i in range(n):
        tt = 2 * math.pi * (i + 0.37) / n
        a, b, _, _ = _local_pair(tt)
        ov = max(ov, a.intersection(b).area)
        gap = min(gap, a.distance(b))
    return ov, gap


def _backlash(tt):
    """타원을 잡고 피니언을 양쪽으로 돌려 닿을 때까지 피치 원 위 호 길이(mm)"""
    out = []
    for sg in (1, -1):
        def hit(d):
            a, b, _, _ = _local_pair(tt, dpsi=sg * d)
            return a.intersection(b).area > 1e-6
        lo, hi = 0.0, 0.25
        if not hit(hi):
            out.append(99.0)
            continue
        for _ in range(22):
            mid = (lo + hi) / 2
            if hit(mid):
                hi = mid
            else:
                lo = mid
        out.append(lo * RP)
    return out


def _press_in(tt):
    """고무줄이 피니언을 홈을 따라 안쪽으로 밀 때 이 옆면이 닿는 깊이(mm)와, 그때 이끝 ↔ 타원 이뿌리 거리"""
    def hit(d):
        a, b, _, _ = _local_pair(tt, drho=d)
        return a.intersection(b).area > 1e-6
    lo, hi = 0.0, 2.0
    for _ in range(22):
        mid = (lo + hi) / 2
        if hit(mid):
            hi = mid
        else:
            lo = mid
    psi, th, rho = state(tt)
    root = affinity.translate(affinity.rotate(e_curve(-DED + 0.05, 720), th, origin=(0, 0), use_radians=True), *PIV)
    tip = Point(*p_center(rho - lo)).buffer(RA_P, 128)
    return lo, tip.distance(root)


def _noslip(tt, h=1e-4):
    """접점에서 두 기어 살점의 속도 차 / 속도 크기"""
    p0, e0, r0 = state(tt - h)
    p1, e1, r1 = state(tt + h)
    psi, th, rho = state(tt)
    wp, we = (p1 - p0) / (2 * h), (e1 - e0) / (2 * h)
    vr = (r1 - r0) / (2 * h)
    x, y, _, _ = e_pt(tt)
    c, s_ = math.cos(th), math.sin(th)
    kx, ky = c * x - s_ * y, s_ * x + c * y                          # 축 기준 접점
    cx, cy = rho * U[0], rho * U[1]
    ve = (-we * ky, we * kx)
    vp = (vr * U[0] - wp * (ky - cy), vr * U[1] + wp * (kx - cx))
    d = math.hypot(vp[0] - ve[0], vp[1] - ve[1])
    return d / max(1e-9, math.hypot(*ve)), math.hypot(kx - cx, ky - cy)


def _force_ratio(tt):
    """타원을 돌리는 데 드는 회전 힘(1 N·mm)당, 톱니 힘이 피니언을 홈 바깥쪽으로 미는 힘(N)의 최댓값(두 방향)"""
    psi, th, rho = state(tt)
    x, y, tx, ty = e_pt(tt)
    c, s_ = math.cos(th), math.sin(th)
    k = (c * x - s_ * y, s_ * x + c * y)
    tw = (c * tx - s_ * ty, s_ * tx + c * ty)
    nw = (tw[1], -tw[0])                                             # 타원 → 피니언 쪽
    worst = -9.0
    for sg in (1, -1):
        d = (-sg * tw[0] * math.cos(PA) + nw[0] * math.sin(PA), -sg * tw[1] * math.cos(PA) + nw[1] * math.sin(PA))   # 피니언이 받는 힘 방향
        lever = abs(k[0] * d[1] - k[1] * d[0])                       # 타원 축에 대한 팔 길이(mm)
        out = d[0] * U[0] + d[1] * U[1]
        worst = max(worst, out / lever)
    return worst


def _statics():
    return dict(뒤판=K.prism(box(-115, 3, 115, 173), -K.BOARD_T, 0.0), 막대=bar_solid(),
                꼬치L7=sk(*PIV, SKE_Z0, SKE_Z1), 꼬치F13=sk(*FAR, SKF_Z0, SKF_Z1), 고리=ring(*PIV, RING_Z0, RING_T))


def check():
    rows = []
    ne, nf = K.name_of(*PIV), K.name_of(*FAR)
    on_line = abs((FAR[0] - PIV[0]) * U[1] - (FAR[1] - PIV[1]) * U[0]) < 1e-9 and (FAR[0] - PIV[0]) * U[0] + (FAR[1] - PIV[1]) * U[1] > 0
    rows.append(K.row("축 자리가 뒤판 구멍 위, 막대 끝 구멍이 홈 방향 선(왼쪽 위로 45° 기운 선) 위(그 선이 타원 축을 지남)", ne == HOLE_E and nf == HOLE_F and on_line,
                      f"{ne}(3D 모델 자리에서 오른쪽으로 {PIV[0] - MODEL_PIV[0]:g} mm), {nf}, 두 구멍 사이 {RHO_F:.2f} mm"))
    rows.append(K.row("피치(톱니 한 칸 길이): 타원 둘레는 톱니 38칸, 피니언 피치 원 둘레는 톱니 12칸",
                      abs(L_E - NT * PITCH) < 1e-9 and abs(2 * math.pi * RP - NP * PITCH) < 1e-9 and abs(RP - 0.258 * K.UNIT) < 0.1,
                      f"타원 둘레 {L_E:.2f} mm, 피치 {PITCH:.3f}, 모듈(톱니 크기를 나타내는 수) {M:.3f}, 피니언 피치 반지름 {RP:.2f}(모델 {0.258 * K.UNIT:.1f})"))
    # 구름
    errs, dist_err = [], []
    for i in range(240):
        e_, dd = _noslip(2 * math.pi * (i + 0.3) / 240)
        errs.append(e_)
        dist_err.append(abs(dd - RP))
    rows.append(K.row("미끄럼 없이 구름: 맞닿는 곳에서 두 기어의 움직이는 빠르기가 같음, 피니언 중심이 피치 곡선에서 늘 피치 반지름만큼 떨어짐", max(errs) < 2e-3 and max(dist_err) < 1e-6,
                      f"두 기어 빠르기 차이는 빠르기의 {max(errs) * 100:.3f}% 이하, 중심 거리 오차 {max(dist_err):.6f} mm 이하(240곳에서 확인)"))
    ts, psi, th, R = kin_table()
    mono = bool(np.all(np.diff(psi) > 0) and np.all(np.diff(th) < 0))
    rows.append(K.row("피니언이 한 방향이면 타원도 늘 한 방향(반대쪽)으로 돎, 타원 한 바퀴에 피니언 38/12 바퀴", mono and abs(P_TURNS - NT / NP) < 1e-3 and abs(th[-1] - th[0] + 2 * math.pi) < 1e-6,
                      f"피니언 {P_TURNS:.4f} 바퀴(38/12 = {NT / NP:.4f}), 타원은 한 바퀴(시계 방향)"))
    # 미끄러지는 축
    rows.append(K.row(f"피니언 굴대가 홈에서 오가는 거리가 3D 모델({MODEL_RHO[0] * K.UNIT:g} ~ {MODEL_RHO[1] * K.UNIT:g} mm)과 같음",
                      abs(RHO_MIN / K.UNIT - MODEL_RHO[0]) < 0.006 and abs(RHO_MAX / K.UNIT - MODEL_RHO[1]) < 0.006,
                      f"타원 축에서 {RHO_MIN:.2f} ~ {RHO_MAX:.2f} mm, 오가는 거리 {TRAVEL:.2f} mm"))
    r = ratio_table()[1]
    rc = r[:-1]                                                      # 한 바퀴(끝 = 처음)
    rp_, rn_ = np.roll(rc, 1), np.roll(rc, -1)
    peaks = int(np.sum((rc > rp_) & (rc >= rn_)))
    vall = int(np.sum((rc < rp_) & (rc <= rn_)))
    we_lo, we_hi = RATIO_MIN * MODEL_W_P, RATIO_MAX * MODEL_W_P
    rows.append(K.row(f"속도 비(피니언을 1로 볼 때 타원의 빠르기)가 한 바퀴에 두 번 빨라졌다 느려짐, 범위가 3D 모델 값({MODEL_WE[0] / MODEL_W_P:.3f} ~ {MODEL_WE[1] / MODEL_W_P:.3f})과 거의 같음",
                      peaks == 2 and vall == 2 and abs(we_lo - MODEL_WE[0]) < 0.015 and abs(we_hi - MODEL_WE[1]) < 0.015,
                      f"속도 비 {RATIO_MIN:.4f} ~ {RATIO_MAX:.4f}(가장 빠를 때가 느릴 때의 {RATIO_MAX / RATIO_MIN:.2f}배), 한 바퀴에 빠른 곳 {peaks}번·느린 곳 {vall}번. "
                      f"3D 모델처럼 피니언을 1초에 {MODEL_W_P:g} 라디안(rad)씩 돌리면 타원은 {we_lo:.3f} ~ {we_hi:.3f}(3D 모델 {MODEL_WE[0]:g} ~ {MODEL_WE[1]:g})"))
    i_fast, i_slow = int(np.argmax(r)), int(np.argmin(r))
    rows.append(K.row("굴대가 홈 아래쪽(짧은 반지름)일 때 빠르고 위쪽(긴 반지름)일 때 느림",
                      R[i_fast] < RHO_MIN + 0.5 and R[i_slow] > RHO_MAX - 0.5,
                      f"가장 빠를 때 굴대 {R[i_fast]:.2f} mm, 가장 느릴 때 {R[i_slow]:.2f} mm"))
    # 맞물림
    ov, gap = _mesh_scan()
    rows.append(K.row("한 바퀴(720곳) 타원과 피니언 단면이 겹치지 않음", ov < 1e-4 and gap >= 0.1,
                      f"겹친 넓이 최대 {ov:.5f} mm², 가장 가까운 거리 {gap:.3f} mm"))
    bl = [v for i in range(36) for v in _backlash(2 * math.pi * (i + 0.21) / 36)]
    rows.append(K.row("늘 물려 있음: 타원을 잡으면 피니언이 양쪽 모두 0.5 mm 안에서 닿음(36곳에서 확인)", max(bl) < 0.5 and min(bl) >= 0.05,
                      f"피치 원 위 한쪽 틈 {min(bl):.3f} ~ {max(bl):.3f} mm"))
    pr = [_press_in(2 * math.pi * (i + 0.13) / 24) for i in range(24)]
    dmin, dmax = min(p[0] for p in pr), max(p[0] for p in pr)
    root_gap = min(p[1] for p in pr)
    rows.append(K.row("고무줄이 피니언을 눌러도 톱니 옆면이 먼저 닿음(톱니 끝이 반대 톱니 사이 바닥에 안 닿음, 24곳에서 확인)", dmax < 1.0 and root_gap >= 0.15,
                      f"홈을 따라 {dmin:.2f} ~ {dmax:.2f} mm 들어가 옆면이 닿고, 그때 피니언 톱니 끝과 타원 톱니 사이 바닥은 {root_gap:.2f} mm 이상 떨어져요"))
    # 홈
    r0, r1 = _slot_ends()
    rows.append(K.row("굴대가 홈에서 빠지지 않음(홈이 오가는 길을 다 덮음, 피니언 톱니와 날개가 앞뒤를 막음)",
                      r0 + 0.3 <= RHO_MIN and r1 - 0.3 >= RHO_MAX and 2 * RA_P > 2 * SLOT_HW + 4 and ARM_W > 2 * SLOT_HW + 4,
                      f"굴대 중심 {RHO_MIN:.2f} ~ {RHO_MAX:.2f}, 홈 {r0:.2f} ~ {r1:.2f}(양 끝 여유 0.6). 피니언 톱니 끝 지름 {2 * RA_P:.1f} 와 날개 폭 {ARM_W:g} 이 홈 폭 {2 * SLOT_HW:.1f} 보다 훨씬 커서 뒤로도 앞으로도 안 빠져요"))
    # 고무줄
    loops = [band_loop(x) for x in (RHO_MIN, RHO_MAX)]
    f_lo = band_force(RHO_MIN, BAND_C[1])
    f_hi = band_force(RHO_MAX, BAND_C[0])
    m_e = float(ellipse_body().volume()) / 1000 * RHO_PLA
    m_p = float((pinion_solid() + crank_solid()).volume()) / 1000 * RHO_PLA + float(spool_solid().volume()) / 1000 * RHO_PLA
    g_in = m_p * G_ACC * U[1]                                          # 무게가 홈을 따라 안쪽(축 쪽)으로 당기는 힘(홈이 위로 45°)
    t_fric = MU * (m_e * G_ACC + f_hi) * POST_D / 2                    # 타원 기둥 마찰 회전 힘(N·mm, 넉넉히)
    k_out = max(_force_ratio(2 * math.pi * (i + 0.5) / 180) for i in range(180))
    f_out = max(0.0, k_out) * t_fric
    rows.append(K.row("고무줄이 늘 당김: 가장 짧을 때도 늘어나 있음, 홈 길이 내내 당기는 힘이 톱니가 밀어내는 힘의 5배 이상",
                      loops[0] > BAND_C[1] * 1.1 and f_lo + g_in > 5 * f_out,
                      f"고무줄이 걸린 길이 {loops[0]:.0f} ~ {loops[1]:.0f} mm(고무줄 둘레 {BAND_C[0]:g} ~ {BAND_C[1]:g} mm), 당기는 힘(N = 뉴턴, 힘의 단위) {f_lo:.2f} ~ {f_hi:.2f} N, "
                      f"피니언 무게가 안쪽으로 당기는 힘 {g_in:.3f} N, 톱니가 밀어내는 힘 최대 {f_out:.3f} N(타원 기둥 마찰 {t_fric:.1f} N·mm)"))
    # 손으로 돌리는 힘(가장 센 고무줄일 때): 타원 기둥 마찰(피니언 쪽으로 옮김) + 실패 속 굴대 마찰 + 눌린 톱니 옆면 미끄럼 마찰
    t_post = MU * (m_e * G_ACC + f_hi) * POST_D / 2 * RATIO_MAX
    t_spool = MU * f_hi * AX_D / 2
    t_teeth = MU * f_hi / math.sin(PA) * M
    hand = (t_post + t_spool + t_teeth) / ARM_L
    rows.append(K.row("손잡이를 가볍게 돌릴 수 있음(가장 센 고무줄일 때 손잡이에 드는 힘 1.5 N 이하)", hand <= 1.5,
                      f"타원 기둥 {t_post:.1f} + 실패 {t_spool:.1f} + 톱니 옆면 {t_teeth:.1f} = {t_post + t_spool + t_teeth:.1f} N·mm, 이것을 손잡이({ARM_L:g} mm)에서 돌리면 {hand:.2f} N"))
    rows.append(K.row("고무줄 자리: 실패 홈 깊이 2 mm 이상, L7 꼬치 끝 멈춤 고리, 고무줄이 날개·막대 끝 꼬치에 안 닿음",
                      SP_DEPTH >= 2.0 and RING_Z0 >= BAR_Z1 + BAND_D * 2 and CR_Z0 > SP_Z1 and RHO_F - K.SKEWER_D / 2 > RHO_MAX + SP_RO,
                      f"홈 깊이 {SP_DEPTH:g}, 고무줄은 뒤판 앞 {BAR_Z1:g} ~ {SP_Z1:g} mm(날개 뒷면 {CR_Z0:g}), L7 꼬치 멈춤 고리 {RING_Z0:g}~{RING_Z0 + RING_T:g} mm. 실패는 굴대에 헐겁게 끼워져 돌지 않아 고무줄이 감기지 않아요"))
    # 살 두께
    body = e_plan().intersection(e_curve(-DED - 0.2))
    w_body = K.min_wall(body)
    walls = {"허브": HUB_R - BORE_D / 2, "기둥": (POST_D - K.FIT_D) / 2, "막대 홈 옆": BAR_HW - SLOT_HW, "막대 구멍 둘레": BAR_HW - K.FIT_D / 2,
             "피니언 이뿌리": RF_P - AX_D / 2, "실패 홈 바닥": SP_RB - SLOT_HW, "날개 가운데": ARM_W / 2 - (KEY_F + KEY_FIT / 2),
             "날개 끝": PAD_R - K.FIT_D / 2, "바퀴살": SPOKE_W}
    wn = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상(타원 몸·바퀴살·기둥·막대·피니언·실패·날개)",
                      w_body >= 2.0 and walls[wn] >= 2.0 and len(K.D.polys(e_plan())) == 1 and K.min_wall(bar_plan_local()) >= 2.0,
                      f"타원 몸 {w_body:.2f}, 막대 {K.min_wall(bar_plan_local()):.2f}, 가장 얇은 곳 {walls[wn]:.2f} mm({wn})"))
    band_tip = p_teeth().difference(Point(0, 0).buffer(RA_P - 0.3, 128))
    tip_w = min(q.area / 0.3 for q in K.D.polys(band_tip) if q.area > 0.01)
    band_tip_e = e_teeth().difference(e_curve(ADD - 0.3))
    tip_e = min(q.area / 0.3 for q in K.D.polys(band_tip_e) if q.area > 0.01)
    rows.append(K.row("톱니 끝이 뾰족하지 않음(톱니 맨 위 0.3 mm 띠의 너비)", tip_w >= 1.0 and tip_e >= 1.0 and len(K.D.polys(band_tip)) == NP and len(K.D.polys(band_tip_e)) == NT,
                      f"피니언 {tip_w:.2f} mm({len(K.D.polys(band_tip))}개), 타원 {tip_e:.2f} mm({len(K.D.polys(band_tip_e))}개)"))
    # 손잡이
    reach = ARM_L + PAD_R
    near_e = RHO_MIN - reach - (K.RING_OD / 2)
    near_f = RHO_F - RHO_MAX - reach - K.SKEWER_D / 2
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 맨 앞(막대·실패 앞), 꼬치 끝이 뒤판 앞 60 mm 이내, 돌려도 L7 꼬치·멈춤 고리에 안 닿음",
                      ARM_L >= 18 and HD_Z1 <= 60 and CR_Z0 > SP_Z1 and near_e > 2 and (near_f > 2 or SKF_Z1 < CR_Z0),
                      f"손잡이 구멍은 굴대에서 {ARM_L:g} mm, 날개는 뒤판 앞 {CR_Z0:g}~{CR_Z1:g} mm, 손잡이 꼬치 앞끝 {HD_Z1:g} mm. 날개가 도는 반지름 {reach:g}: L7 멈춤 고리와 {near_e:.1f} mm 떨어짐, "
                      f"F13 꼬치 앞끝({SKF_Z1:g} mm)이 날개 뒷면({CR_Z0:g} mm)보다 뒤"))
    # 입체 겹침
    st = _statics()
    worst, where = 0.0, ""
    for i in range(24):
        tt = T0 + 2 * math.pi * (i + 0.13) / 24
        psi, th_, rho = state(tt)
        mov = dict(타원=ellipse_at(th_), 피니언=pinion_at(psi, rho), 실패=spool_at(rho), 날개=crank_at(psi, rho), 손잡이=handle_at(psi, rho))
        names = list(mov)
        for ai, a in enumerate(names):
            others = list(st.items()) + [(b, mov[b]) for b in names[ai + 1:]]
            for b, mb in others:
                v = float((mov[a] ^ mb).volume())
                if v > worst:
                    worst, where = v, f"{a}와 {b}, {i + 1}번째 각도"
    rows.append(K.row("부품 겹침 0(24가지 각도에서 타원·피니언·실패·날개·손잡이를 막대·꼬치·멈춤 고리·뒤판과 서로 견줌)", worst < 0.05, f"가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()))
    gap_post = RHO_F - POST_D / 2 - (RHO_MAX + RA_P)
    rows.append(K.row("피니언이 막대 끝 기둥(F13)·L7 기둥에 안 닿음", gap_post >= 1.0 and RHO_MIN - RA_P - POST_D / 2 > 2,
                      f"F13 기둥과 {gap_post:.2f} mm, L7 기둥과 {RHO_MIN - RA_P - POST_D / 2:.1f} mm"))
    gaps = {"뒤판과 톱니 사이": E_Z0, "톱니와 막대 사이": BAR_Z0 - E_Z1, "막대와 실패 사이": SP_Z0 - BAR_Z1, "실패와 날개 사이": CR_Z0 - SP_Z1}
    rows.append(K.row("높이 쌓기: 타원과 피니언 같은 높이, 층 사이 틈 0.3 mm 이상",
                      min(gaps.values()) >= 0.3 - 1e-9 and E_Z1 <= BAR_Z0,
                      f"타원과 피니언 톱니는 뒤판 앞 {E_Z0:g}~{E_Z1:g} mm 로 같은 높이예요. " + ", ".join(f"{k} {v:.1f} mm" for k, v in gaps.items())))
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 밖으로 나온 길이(외팔) 60 mm 이내, 꼬치가 막대를 지나 멈춤 고리까지 나옴",
                      all(s_["len"] % 5 == 0 for s_ in SKEWERS) and SKE_Z1 >= RING_Z0 + RING_T and SKF_Z1 >= BAR_Z1 and SKE_Z1 <= 40 and HD_Z1 <= 60,
                      f"뒤판 앞으로 L7 꼬치 끝 {SKE_Z1:g} mm(멈춤 고리 {RING_Z0:g}~{RING_Z0 + RING_T:g}), F13 꼬치 끝 {SKF_Z1:g}(막대 앞면 {BAR_Z1:g}), 손잡이 꼬치 끝 {HD_Z1:g}"))
    rows.append(K.row("틈: 타원 구멍과 기둥 사이, 굴대와 홈·실패 사이는 한쪽 0.2 mm(굴대는 피니언과 한 몸), 기둥·날개는 꼬치에 꼭 끼움",
                      abs(BORE_CLR - 0.2) < 1e-9 and abs(AX_CLR - 0.2) < 1e-9 and K.FIT_D - K.SKEWER_D < 0.2,
                      f"타원 구멍 지름 {BORE_D:g} 과 기둥 지름 {POST_D:g}, 홈 폭·실패 구멍 {2 * SLOT_HW:.1f} 과 굴대 지름 {AX_D:g}, 꼭 끼는 구멍 지름 {K.FIT_D:g}"))
    ra = A_E + ADD
    rows.append(K.row("타원이 뒤판 안, 바닥판 위", PIV[0] - ra > K.BOARD_X[0] and PIV[0] + ra < K.BOARD_X[1] and PIV[1] - ra > K.BASE_TOP + 5,
                      f"타원이 돌며 차지하는 곳: 가로 {PIV[0] - ra:.1f} ~ {PIV[0] + ra:.1f} mm(뒤판 가운데 0), 높이 {PIV[1] - ra:.1f} ~ {PIV[1] + ra:.1f} mm(바닥판 윗면 {K.BASE_TOP:g})"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    psi, th, rho = state(T0)
    hx, hy = handle_xy(psi, rho)
    return dict(
        turn=0,
        view=dict(az=-28, el=20, zoom=1.5),
        steps=[
            dict(text=f"무대를 세워 둬요. 뒤판이 똑바로 서고 바닥판이 아래에 깔려요. 꼬치를 {SKE_LEN} mm, {SKF_LEN} mm, {HANDLE_LEN} mm 로 하나씩 잘라요.", add=[]),
            dict(text=f"{SKE_LEN} mm 꼬치를 앞에서 {HOLE_E} 구멍에 꽂아요. 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
                 add=[dict(kind="skewer", len=SKE_LEN, at=HOLE_E, solid=sk(*PIV, SKE_Z0, SKE_Z1))]),
            dict(text=f"타원 기어를 {HOLE_E} 꼬치에 걸어 뒤판에 대요. 긴 쪽이 좌우로 오게 둬요.",
                 add=[dict(kind="print", file="035-ellipse.stl", solid=ellipse_at(th))]),
            dict(text="피니언을 굴대(피니언 가운데에서 앞으로 튀어나온 굵은 막대)가 앞으로 오게 타원 기어 왼쪽 위 톱니에 맞물려 둬요. 굴대는 L7 구멍에서 왼쪽 위로 45° 비스듬히 뻗은 방향에 와요.",
                 add=[dict(kind="print", file="035-pinion.stl", solid=pinion_at(psi, rho))]),
            dict(text=f"홈 막대를 씌워요. 가운데 기둥 구멍은 {HOLE_E} 꼬치에, 피니언 굴대는 긴 홈에 넣고, 끝 기둥을 {HOLE_F} 구멍에 맞춰 뒤판까지 밀어요.",
                 add=[dict(kind="print", file="035-slot-bar.stl", solid=bar_solid())]),
            dict(text=f"{SKF_LEN} mm 꼬치를 막대 끝 구멍으로 {HOLE_F} 에 꽂아요. 뒤끝이 뒤판 뒷면과 같아지면 멈춰요.",
                 add=[dict(kind="skewer", len=SKF_LEN, at=HOLE_F, solid=sk(*FAR, SKF_Z0, SKF_Z1))]),
            dict(text=f"실패(고무줄이 걸리는 홈 바퀴)를 굴대에 끼워요. 고무줄을 실패 홈과 {HOLE_E} 꼬치에 걸고, 꼬치 끝에 멈춤 고리를 끼워 빠지지 않게 해요.",
                 add=[dict(kind="print", file="035-spool.stl", solid=spool_at(rho)),
                      dict(kind="ring", t=2, solid=ring(*PIV, RING_Z0, RING_T))],
                 extra=[dict(kind="buy", label="고무줄", n=1)]),
            dict(text=f"손잡이 날개의 가운데 구멍을 굴대 끝 평평한 면에 맞춰 꼭 끼우고, {HANDLE_LEN} mm 꼬치를 날개 끝 구멍에 꽂아요.",
                 add=[dict(kind="print", file="035-crank.stl", solid=crank_at(psi, rho)),
                      dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=sk(hx, hy, HD_Z0, HD_Z1))]),
            dict(text="손잡이를 같은 빠르기로 천천히 돌려요. 타원 기어가 빨라졌다 느려졌다 하고, 굴대가 홈을 따라 오르내려요.", add=[]),
        ])
