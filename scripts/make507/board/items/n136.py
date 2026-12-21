# 136 톱니 모양 캠 바퀴 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m136.ts(키트 src/mm507/kit/k134.ts 의 K136), 설계표 docs/mm507-sheets/136.md.
# 판화·모델처럼 바퀴를 옆에서 본다: 바퀴 축은 뒤판과 나란히(가로, 왼쪽–오른쪽) 누워 있고, 테의 오른쪽 옆면이 톱니 모양이에요(왕관 꼴, 끝면 캠).
# 막대는 축과 나란히(가로로) 놓여 테 위의 한 점에서 톱니에 늘 눌려 붙어 있고, 바퀴가 돌면 톱니 모양대로 좌우로 오가요.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 「바퀴 좌표」(로컬): 바퀴 축 = 로컬 z(손잡이 판 바깥면 = 0, 톱니 쪽 +), 로컬 x = 조립의 위(y), 로컬 y = 조립의 앞(z).
#   조립 = (XH + z, AY + x, ZC + y). 로컬 각 φ = atan2(로컬 y, 로컬 x)(조립의 위에서 앞으로 잰 각). 바퀴 각 β 만큼 돌리면 로컬 φ 는 조립 각 φ + β 에 놓여요.
#   막대는 조립 각 −90(THETA, 테의 뒤쪽·축 높이). 앞으로 돌리기 = β 가 줄어드는 쪽(꼭대기가 앞에서 뒤판 쪽으로 감) — 막대 아래로 로컬 각이 커지며 지나가요.
# 원본과 같은 것: 옆면 톱니 12개, 톱니 높이 5 mm(모델 0.1), 테 반지름 20~24(모델 0.40~0.48), 오르는 몫 68 %, 코사인 꼴 톱니, 막대 끝 둥근 날 반지름 1.5(모델 0.03),
#   막대는 축과 나란히 움직이고 테 위(축의 연장선이 아님) 축 높이에 닿음, 무엇이 늘 눌러 붙임(모델: 코일 스프링).
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 코일 스프링·세운 판 구멍 대신, 막대를 휘는 판 두 장(판 스프링, 막대·받침 덩이와 한 몸)이 매달아 미끄럼 마찰 없이 좌우로만 움직이게 하고 톱니 쪽으로 늘 눌러요.
#   · 막대가 닿는 곳: 테의 앞쪽 대신 뒤쪽(뒤판 쪽, 같은 축 높이). 앞쪽·꼭대기로 옮기면 톱니가 막대 끝을 끄는 힘이 뒤판에서 먼 곳에 걸려
#     받침 덩이 꼬치를 뽑아요(검토에서 숫자로 따짐 — check 「막대가 닿는 자리」 줄).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 136
NAME = "톱니 모양 캠 바퀴"
MODEL = "m136"
DEG = math.pi / 180

# ── 원본(모델 × 50 mm) ──
M_R, M_RI = 0.48 * 50, 0.40 * 50            # 테 바깥·안 반지름 24·20
M_N, M_D, M_RISE = 12, 0.1 * 50, 0.68       # 톱니 12개, 높이 5, 오르는 몫 68 %
M_RT = 0.03 * 50                            # 막대 끝 둥근 날 반지름 1.5
M_STROKE = 0.098 * 50                       # 행정 4.9

# ── 자리 ──
AY = 142.0                                  # 바퀴 축 높이(휘는 판을 길게 하려고 높게, 바퀴 위끝은 구멍 줄 15 위 6 mm 까지)
ZC = 39.2                                   # 바퀴 축의 앞뒤 자리(뒤판 앞면에서)
THETA = -90.0                               # 막대가 닿는 곳의 조립 각(위에서 앞으로 잰 각): −90 = 테의 뒤쪽(뒤판 쪽), 축 높이

# ── 바퀴 ──
R_OUT, R_IN = M_R, M_RI                     # 톱니 테(원본 그대로 24·20)
N_T, H_T, F_RISE = M_N, M_D, M_RISE         # 톱니 수·높이·오르는 몫(원본 그대로)
T_B = 10.0                                  # 원판 두께(톱니 골 평면까지 — 손잡이 구멍 8 mm 와 바닥 2 mm 가 원판 안에 들게)
H_FLOOR = 0.1                               # 톱니 골도 원판 윗면보다 0.1 높게(두 면이 겹쳐 STL 이 깨지지 않게)
XW = -20.0                                  # 받침 옆판 안쪽 면
T_W = 6.0                                   # 옆판 두께
G_TIP = 2.0                                 # 톱니 끝 ~ 옆판
XT = XW - G_TIP                             # 톱니 끝 평면 −22
XV = XT - H_T                               # 톱니 골 평면 −27
XH = XV - T_B                               # 손잡이 쪽 바깥면 −34
HUB_R, HUB_GAP = 8.5, 0.3
HUB_TOP = XW - HUB_GAP - XH                 # 허브 길이(로컬 z) 13.7
PIN_R, BORE_R = 5.0, 5.2                    # 한 몸 굴대 지름 10, 구멍 틈 한쪽 0.2
FW = 3.0                                    # 굴대 구멍이 끝나는 바깥 벽(가운데 꼬치만 지나감)
FRONT_HOLE_R = K.TURN_D / 2 + 0.4
WIN_R0, WIN_R1, SPOKE_W, N_SPOKE = 11.0, 17.5, 5.0, 5
R_C = 18.0                                  # 손잡이 반지름
PHI_H = 180.0                               # 손잡이 자리(로컬 각, 도)
BOSS_R, BOSS_TOP = 5.5, T_B                 # 손잡이 꼬치 자리(창을 비켜 원판 안에 꽉 참 — 톱니 테 쪽으로 솟지 않게)
BITE = 8.0
HAND_LEN = 45
TIP_OUT = HAND_LEN - BITE                   # 바퀴 바깥면 밖으로 37
FINGER_D, FINGER_LEN = 16.0, 15.0
ARROW_R, ARROW_W, ARROW_DEP = 20.5, 1.6, 0.4

# ── 굴대 끝 꼬치·고리 ──
PIN_TIP = XH + FW + 0.5                     # 굴대 끝은 바깥 벽보다 0.5 안쪽
TIP_HOLE = 9.0                              # 굴대 끝 꼬치 구멍(굴대 뿌리는 속이 꽉 참)
RING_GAP = 0.2
RING_X = (XH - RING_GAP - 2.0, XH - RING_GAP)
SK_C = 20
SK_C_X = (PIN_TIP + TIP_HOLE - SK_C, PIN_TIP + TIP_HOLE)

# ── 막대 + 휘는 판 + 받침 덩이(한 몸) ──
RHO = M_RT                                  # 막대 끝 둥근 날 반지름(접선 방향, 원본 1.5 그대로 — 반원 끝)
RA, RB = R_IN - 0.5, R_OUT + 0.5            # 날이 걸친 반지름(테 20~24 보다 조금 넓게)
ZF = ZC - RA                                # 막대 부품의 앞면 19.7(날 안쪽 끝과 같은 면 — 앞면을 바닥에 놓고 뽑음)
ZB = 1.2                                    # 막대·휘는 판의 뒷면(뒤판에서 띄움)
B_W = ZF - ZB                               # 휘는 판의 앞뒤 폭 18.5
BAR_H = 4.5                                 # 막대 몸 높이의 절반
BAR_GAP = 2.0                               # 가장 낮을 때 막대 몸 ~ 톱니 끝
D0 = 4.9                                    # 가장 낮을 때도 휘는 판이 눌러 주는 양(누름 여유 — 크리프로 30퍼센트 풀려도 남게)
T_L, T_TOL = 1.2, 0.1                       # 휘는 판 두께와 출력 두께 오차
BL = (-8.0, 46.0)                           # 휘는 판 두 장의 x(넓게 벌려 눌림 힘을 줄임)
BLADE_Y0 = 11.0                             # 휘는 판 아래 끝(받침 덩이의 아래 띠 윗면)
ANC_PEGS = ["K1", "N1"]
ANC_XY = [K.hole(h) for h in ANC_PEGS]
ANC_Y = (8.5, 36.0)                         # 받침 덩이(꼬치 두 개를 감싼 덩이)의 높이 범위(바닥판 윗면 8 에서 0.5 띄움)
ANC_X = (-5.0, 40.0)                        # 받침 덩이의 가로 범위(두 판 사이)
FOOT2 = (BL[0] - 5.0, BL[1] + 5.0, ANC_Y[0], BLADE_Y0)   # 두 판의 아래 끝을 잇는 아래 띠(x0, x1, y0, y1)
ANC_HOLE = 9.0                              # 받침 덩이 꼬치 구멍 깊이(뒤에서)
L_BLADE = AY - BAR_H - BLADE_Y0             # 휘는 판 길이 126.5

# ── 받침(발 + 옆판 + 굴대) ──
P_F = 4.0
WEB_R = 10.5
FOOT_X = (-50.0, XW + T_W)                  # 발은 옆판 바깥면에서 왼쪽으로(받침을 옆판으로 눕혀 뽑게)
FOOT_Y = (52.0, 128.0)
PEGS = ["H6", "H9", "H11"]                  # 꼬치 세 개(발을 넓혀 뽑는 힘을 나눔)
PEG_XY = [K.hole(h) for h in PEGS]
SK_P = (15, -8.0, 7.0)                      # 발·받침 덩이 꼬치(길이, 뒤판 뒤 2 mm, 앞 끝)
NOTCH = (AY - BAR_H - 1.5, AY + BAR_H + 1.5, ZF + 1.5)   # 옆판에 낸 막대 길(아래, 위, 앞 끝)

# ── 재료·힘 ──
E_PLA = 3500.0
SAFE = 1.1
REST_MAX = 10.0 / SAFE                      # 늘 휜 채 두는 판의 응력
FLEX_MAX = 15.0 / SAFE                      # 가장 크게 휠 때
LAYER_MAX = 10.0 / SAFE                     # 세워 뽑은 굴대(층 사이)
PLATE_MAX = 15.0 / SAFE                     # 눕혀 뽑은 판(층과 나란한 굽힘)
BAMBOO_MAX = 35.0 / SAFE
HAND_N = 10.0
MU_LO, MU_HI = 0.3, 0.5
MU_JAM = MU_HI * 1.4 * SAFE                 # 잠기기 시작하는 마찰 계수가 이 위여야(0.77)
PLA, FILL = 1.24, 0.55
TOL_PRINT = 0.3                             # 출력·꼬치 구멍으로 어긋날 수 있는 양
TOL_RING = 0.3                              # 고리를 끼운 자리로 바퀴가 밀릴 수 있는 양
PEG_PULL = 15.0                             # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(뉴턴, n134 와 같음)


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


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


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def teardrop(cx, cy, r, ang=90.0):
    """눈물 모양 구멍(뾰족한 쪽 = ang 방향)"""
    k = r * math.sqrt(0.5)
    tip = Point(cx + r * math.sqrt(2) * math.cos(ang * DEG), cy + r * math.sqrt(2) * math.sin(ang * DEG))
    a1, a2 = (ang + 45) * DEG, (ang - 45) * DEG
    return unary_union([Point(cx, cy).buffer(r, 48),
                        Polygon([(cx + r * math.cos(a1), cy + r * math.sin(a1)), (tip.x, tip.y), (cx + r * math.cos(a2), cy + r * math.sin(a2))])])


def yz_prism(poly, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 x0~x1 밀어낸 입체"""
    return K.prism(poly, x0, x1).transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def xz_prism(poly, y0, y1):
    """(x, z) 평면 모양을 y 방향으로 y0~y1 밀어낸 입체"""
    return K.prism(poly, -y1, -y0).rotate((90, 0, 0))


def mass_g(m, fill=FILL):
    return vol(m) / 1000 * PLA * fill


# ═════════════════ 톱니 모양과 막대 끝 ═════════════════
def tooth_h(phi):
    """로컬 각 φ(rad)의 톱니 높이(골 평면에서 +, 0~H_T). 한 칸의 F_RISE 동안 천천히 오르고 나머지에서 빨리 내려요(모델과 같은 코사인 꼴)"""
    u = np.mod(N_T * np.asarray(phi, float) / (2 * math.pi), 1.0)
    return np.where(u < F_RISE, H_T * (1 - np.cos(np.pi * u / F_RISE)) / 2,
                    H_T * (1 + np.cos(np.pi * (u - F_RISE) / (1 - F_RISE))) / 2)


def tip_f(s):
    """막대 끝이 가장 낮은 점보다 얼마나 높은지(s = 접선 방향 거리, + 가 위). 반지름 RHO 반원(원본 둥근 날과 같음)"""
    s = np.asarray(s, float)
    return RHO - np.sqrt(np.clip(RHO * RHO - s * s, 0.0, None))


def drop(d):
    """휘는 판이 d 만큼 휘면 막대가 내려앉는 양(판 길이가 옆으로 줄어듦)"""
    return 0.6 * d * d / L_BLADE


def lift_curve(betas, s_off=0.0, n_r=13, n_phi=1601):
    """바퀴 각 β(rad)마다 막대 끝 가장 낮은 점이 골 평면에서 떨어진 거리.
    날(반지름 방향 RA~RB)과 톱니 면의 점 (r, φ) 가 만나는 조건: 막대 자리 각 θ 에서 잰 각 a = φ + β − θ,
    접선 거리 s = r sin a − s_off(막대 끝이 축 높이에서 위로 s_off), 반지름 방향 자리 q = r cos a.
    들림 = 그런 점들 가운데 h(φ) − tip_f(s) 의 가장 큰 값. (glm 이 만든 함수를 줄여 옮김)
    돌려줌: 들림, 닿는 점의 반지름, 접선 거리"""
    betas = np.atleast_1d(np.asarray(betas, float))
    offs = np.broadcast_to(np.asarray(s_off, float), betas.shape)
    th = THETA * DEG
    rr = np.linspace(R_IN, R_OUT, n_r)[:, None]
    w = math.asin(min(1.0, 1.6 * RHO / R_IN))
    L, rc, sc = np.zeros(len(betas)), np.zeros(len(betas)), np.zeros(len(betas))
    for i, (b, so) in enumerate(zip(betas, offs)):
        phi = th - b + np.linspace(-w, w, n_phi)
        a = phi + b - th
        s = rr * np.sin(a) - so
        q = rr * np.cos(a)
        ok = (q >= RA) & (q <= RB) & (np.abs(s) <= RHO)
        v = np.where(ok, H_FLOOR + tooth_h(phi)[None, :] - tip_f(s), -np.inf)
        j = int(np.argmax(v))
        ir, ip = np.unravel_index(j, v.shape)
        L[i], rc[i], sc[i] = v.flat[j], rr[ir, 0], s[ir, ip]
    return L, rc, sc


PITCH = 360.0 / N_T
N_TAB = 720


@lru_cache(None)
def lift_table():
    """앞으로 돌리는 한 칸(β = 0 ~ −30도)의 들림 표. 막대가 휘며 내려앉는 만큼 닿는 자리도 옮겨 두 번 고쳐 셈.
    돌려줌: 들림, 닿는 반지름, 접선 거리, 휜 양 d, 막대 끝 높이 차이(축 높이에서 위로)"""
    b = -np.radians(np.linspace(0.0, PITCH, N_TAB + 1))
    so = np.full(len(b), Y_OFF - drop(D0 + 2.4))
    for _ in range(3):
        L, rc, sc = lift_curve(b, so)
        d = L - L.min() + D0
        so = Y_OFF - drop(d)
    return L, rc, sc, d, so


def _tab(col, beta_deg):
    T = lift_table()[col]
    u = np.mod(-np.asarray(beta_deg, float), PITCH) / PITCH * N_TAB
    return np.interp(u, np.arange(N_TAB + 1), T)


def lift(beta_deg):
    """바퀴 각 β(도)의 들림(표 보간, 한 칸 주기)"""
    return _tab(0, beta_deg)


def disp(beta_deg):
    """막대가 휘는 판의 곧은 자리(뽑은 모양)에서 +x 로 밀린 양"""
    return float(_tab(3, beta_deg))


@lru_cache(None)
def lift_stats():
    L, rc, sc, d, _ = lift_table()
    dL = np.gradient(L, np.radians(PITCH / N_TAB)) / rc
    up = dL > 1e-6
    return dict(lo=float(L.min()), hi=float(L.max()), stroke=float(L.max() - L.min()), rise_frac=float(np.mean(up[:-1])),
                a_rise=math.degrees(math.atan(dL.max())), a_fall=math.degrees(math.atan(-dL.min())),
                r_rise=float(rc[int(np.argmax(dL))]), r_fall=float(rc[int(np.argmin(dL))]),
                i_lo=int(np.argmin(L)), i_hi=int(np.argmax(L)), d_lo=float(d.min()), d_hi=float(d.max()))


Y_OFF = 0.6 * (D0 + 2.4) ** 2 / L_BLADE   # 뽑은 모양에서 막대 끝을 축 높이보다 이만큼 올려 둠(휘어 내려앉는 양의 가운데쯤)


def x_tip0():
    """뽑은 모양(곧은 판)에서 막대 끝 가장 낮은 점의 x"""
    return XV + lift_stats()["lo"] - D0


def x_bar0():
    return XT + BAR_GAP - D0


def tip2d(x0, y0):
    """막대 끝의 (x, y) 모양: 가장 낮은 점 (x0, y0), 반지름 RHO 반원 끝, +x 로 x0 + 30 까지"""
    pts = []
    for k in range(41):
        a = -90 + 180 * k / 40                      # −90(아래 끝) ~ 90(위 끝)
        pts.append((x0 + RHO - RHO * math.cos(a * DEG), y0 + RHO * math.sin(a * DEG)))
    pts += [(x0 + 30.0, y0 + RHO), (x0 + 30.0, y0 - RHO)]
    return Polygon(pts).buffer(0)


# ═════════════════ 바퀴(한 몸, 바퀴 좌표) ═════════════════
def face_ring(r_in, r_out, z_base, hfun, n_phi=720):
    """테(반지름 r_in~r_out): 바닥 z = 0, 윗면 z = z_base + hfun(φ). 삼각형을 직접 엮은 닫힌 입체(glm 결과를 줄여 옮김)"""
    k = np.arange(n_phi)
    phi = 2.0 * np.pi * k / n_phi
    top = z_base + np.asarray(hfun(phi), np.float64)
    c, s = np.cos(phi), np.sin(phi)
    v = np.zeros((4 * n_phi, 3), np.float32)
    v[0::4, :2] = v[1::4, :2] = np.stack([r_out * c, r_out * s], 1)
    v[2::4, :2] = v[3::4, :2] = np.stack([r_in * c, r_in * s], 1)
    v[1::4, 2] = v[3::4, 2] = top
    k1 = (k + 1) % n_phi
    ob, ot, ib, it = 4 * k, 4 * k + 1, 4 * k + 2, 4 * k + 3
    ob1, ot1, ib1, it1 = 4 * k1, 4 * k1 + 1, 4 * k1 + 2, 4 * k1 + 3
    tris = np.concatenate([np.stack([ob, ot1, ot], 1), np.stack([ob, ob1, ot1], 1),     # 바깥 벽
                           np.stack([ib, it, it1], 1), np.stack([ib, it1, ib1], 1),     # 안 벽
                           np.stack([ot, ot1, it1], 1), np.stack([ot, it1, it], 1),     # 윗면(톱니)
                           np.stack([ob, ib1, ob1], 1), np.stack([ob, ib, ib1], 1)])    # 바닥
    m = mf.Manifold(mf.Mesh(vert_properties=v, tri_verts=np.asarray(tris, np.uint32)))
    if m.volume() <= 0:
        raise ValueError("face_ring: 부피가 0 이하")
    return m


def handle_xy(beta=0.0):
    a = (PHI_H + beta) * DEG
    return (R_C * math.cos(a), R_C * math.sin(a))


def windows2d():
    hx, hy = handle_xy()
    ring = Point(0, 0).buffer(WIN_R1, 128).difference(Point(0, 0).buffer(WIN_R0, 128))
    spokes = [affinity.rotate(box(0, -SPOKE_W / 2, WIN_R1 + 2, SPOKE_W / 2), PHI_H + 360.0 * k / N_SPOKE, origin=(0, 0)) for k in range(N_SPOKE)]
    return ring.difference(unary_union(spokes + [Point(hx, hy).buffer(BOSS_R + 2.0, 48)])).buffer(-0.01).buffer(0.01)


def arrow2d():
    """바깥면에 새긴 화살표: 앞으로 돌리는 방향(로컬 각이 줄어드는 쪽 — 손잡이 쪽에서 보면 반시계)"""
    a0, a1 = (PHI_H + 60.0) * DEG, (PHI_H + 160.0) * DEG
    n = 30
    pts = [(ARROW_R * math.cos(a0 + (a1 - a0) * i / n), ARROW_R * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    band = LineString(pts).buffer(ARROW_W / 2, 16)
    ca, sa = math.cos(a0), math.sin(a0)
    tip = (ARROW_R * math.cos(a0 - 6 * DEG), ARROW_R * math.sin(a0 - 6 * DEG))
    head = Polygon([tip, (ARROW_R * ca + 2.2 * ca, ARROW_R * sa + 2.2 * sa), (ARROW_R * ca - 2.2 * ca, ARROW_R * sa - 2.2 * sa)])
    return unary_union([band, head]).buffer(0)


@lru_cache(None)
def wheel_local():
    hx, hy = handle_xy()
    # 바닥(뽑는 면)은 원판 하나로만 — 다른 덩이는 0.5~1 mm 위에서 시작해 원판 속에 묻어요(같은 면이 겹쳐 STL 이 깨지지 않게)
    body = cyl(R_OUT - 0.1, 0.0, T_B, n=240) + face_ring(R_IN, R_OUT, T_B - 0.4 + H_FLOOR, tooth_h, N_T * 60).translate((0, 0, 0.4))
    body += cyl(HUB_R, 1.0, HUB_TOP, n=96) + cyl(BOSS_R, 1.0, BOSS_TOP, hx, hy, 64)
    cut = cyl(BORE_R, FW, HUB_TOP + 1.0, n=96) + cyl(FRONT_HOLE_R, -1.0, FW + 0.5, n=48)
    cut += K.prism(windows2d(), -1.0, T_B + 1.0)
    cut += K.prism(K.fit_hole(hx, hy), -1.0, BITE)
    cut += K.prism(arrow2d(), -1.0, ARROW_DEP)
    return body - cut


def Wm(m):
    """바퀴 좌표 → 조립 좌표"""
    return m.transform([[0, 0, 1, XH], [1, 0, 0, AY], [0, 1, 0, ZC]])


def Wp(p):
    return np.array([XH + p[2], AY + p[0], ZC + p[1]])


def wheel_solid(beta, tilt=(0.0, 0.0), dx=0.0):
    m = wheel_local().rotate((0, 0, beta))
    if tilt != (0.0, 0.0):
        zc = (FW + HUB_TOP) / 2                   # 굴대에 얹힌 길이의 가운데를 축으로 기욺
        m = m.translate((0, 0, -zc)).rotate((tilt[0], tilt[1], 0)).translate((0, 0, zc))
    return Wm(m).translate((dx, 0, 0))


def hand_local(beta=0.0):
    hx, hy = handle_xy(beta)
    return cyl(K.SKEWER_D / 2, -TIP_OUT, BITE, hx, hy, 32)


def hand_solid(beta):
    return Wm(hand_local(beta))


def wheel_print():
    return _place(wheel_local())


# ═════════════════ 받침(발 + 옆판 + 한 몸 굴대) ═════════════════
def web2d():
    """옆판의 (y, z) 모양: 굴대 둘레 원과 발 쪽 띠를 이은 판에서 막대가 지나가는 길을 뺌"""
    hull = unary_union([Point(AY, ZC).buffer(WEB_R, 64), box(FOOT_Y[0], 0.0, FOOT_Y[1], P_F)]).convex_hull
    return hull.difference(box(NOTCH[0], -1.0, NOTCH[1], NOTCH[2]))


@lru_cache(None)
def bracket_solid():
    web = yz_prism(web2d(), XW, XW + T_W)
    foot = bx(FOOT_X[0], FOOT_X[1], FOOT_Y[0], FOOT_Y[1], 0.0, P_F)
    pin = yz_prism(Point(AY, ZC).buffer(PIN_R, 96), PIN_TIP, XW + 0.2)
    m = web + foot + pin
    m -= yz_prism(Point(AY, ZC).buffer(K.FIT_D / 2, 48), PIN_TIP - 1.0, PIN_TIP + TIP_HOLE)
    for x, y in PEG_XY:
        m -= K.prism(teardrop(x, y, K.FIT_D / 2, 180.0), -1.0, P_F + 4.0)    # 뽑을 때 위 = 조립의 −x
    return m


def bracket_print():
    return _place(bracket_solid().rotate((0, 90, 0)))


# ═════════════════ 막대 + 휘는 판 + 받침 덩이(한 몸) ═════════════════
def blade2d(xc, d=0.0, n=24):
    """휘는 판(앞에서 본 모양): 아래 끝은 받침 덩이에 붙어 있고 위 끝이 d 만큼 +x 로 밀린 S 꼴(내려앉는 양까지)"""
    ys = np.linspace(BLADE_Y0 - 0.6, AY - BAR_H + 0.6, n)
    eta = np.clip((ys - BLADE_Y0) / L_BLADE, 0.0, 1.0)
    xs = xc + d * (3 * eta ** 2 - 2 * eta ** 3)
    dr = drop(d) * eta
    left = [(x - T_L / 2, y - q) for x, y, q in zip(xs, ys, dr)]
    right = [(x + T_L / 2, y - q) for x, y, q in zip(xs, ys, dr)]
    return Polygon(left + right[::-1]).buffer(0)


@lru_cache(None)
def anchor_solid():
    m = bx(ANC_X[0], ANC_X[1], ANC_Y[0], ANC_Y[1], 0.0, ZF) + bx(FOOT2[0], FOOT2[1], FOOT2[2], FOOT2[3], 0.0, ZF)
    m -= bx(ANC_XY[0][0] + K.FIT_D / 2 + 2.2, ANC_XY[1][0] - K.FIT_D / 2 - 2.2, ANC_Y[0] + 2.5, ANC_Y[1] - 2.5, -1.0, ZF - 3.0)   # 뒤에서 판 속 빈 곳(뽑을 때 위가 열림)
    for x, y in ANC_XY:
        m -= cyl(K.FIT_D / 2, -1.0, ANC_HOLE, x, y, 48)
    return m


@lru_cache(None)
def mover_solid(d=0.0):
    """움직이는 몸(막대 + 끝): 곧은 판 자리에서 d 만큼 +x, 휘는 판이 줄어든 만큼 아래로"""
    x0, xb = x_tip0(), x_bar0()
    finger = K.prism(tip2d(x0, AY + Y_OFF).intersection(box(x0 - 1, AY - 10, xb + 0.5, AY + 10)), ZC - RB, ZF)
    bar = bx(xb, BL[1] + 3.0, AY - BAR_H, AY + BAR_H, ZB, ZF)
    bar -= bx(xb + 2.0, BL[1] + 1.0, AY - BAR_H + 2.0, AY + BAR_H - 2.0, ZB - 1.0, ZF - 2.0)    # 뒤에서 판 홈(가볍게 — 뽑을 때 위가 열림)
    return (finger + bar).translate((d, -drop(d), 0.0))


@lru_cache(None)
def blades_solid(d=0.0):
    return K.prism(unary_union([blade2d(BL[0], d), blade2d(BL[1], d)]), ZB, ZF)


def blade_free(d):
    """휘는 판에서 덩이에 붙은 뿌리(아래 0.5 mm)를 뺀 곳 — 덩이와 닿으면 안 되는 부분"""
    return blades_solid(d) ^ bx(-200.0, 200.0, BLADE_Y0 + 0.5, 300.0, -50.0, 50.0)


@lru_cache(None)
def rod_part(d=0.0):
    return anchor_solid() + blades_solid(d) + mover_solid(d)


def rod_print():
    return _place(rod_part(0.0).rotate((0, 180, 0)))


# ═════════════════ 고정된 것(조립 좌표) ═════════════════
def ring_solid():
    return yz_prism(Point(AY, ZC).buffer(K.RING_OD / 2, 48).difference(Point(AY, ZC).buffer(K.RING_D / 2, 32)), *RING_X)


@lru_cache(None)
def statics():
    holes = None
    for x, y in PEG_XY + ANC_XY:
        h = cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, x, y, 32)
        holes = h if holes is None else holes + h
    board = bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0) - holes
    base = bx(K.BOARD_X[0], K.BOARD_X[1], 0.0, K.BASE_TOP, -K.BOARD_T, 60.0)
    out = [("받침", bracket_solid()), ("굴대 끝 꼬치", yz_prism(Point(AY, ZC).buffer(K.SKEWER_D / 2, 32), *SK_C_X)), ("굴대 끝 고리", ring_solid()),
           ("받침 덩이", anchor_solid())]
    for h, (x, y) in zip(PEGS + ANC_PEGS, PEG_XY + ANC_XY):
        out.append((f"{h} 꼬치", cyl(K.SKEWER_D / 2, SK_P[1], SK_P[2], x, y, 32)))
    out += [("뒤판", board), ("바닥판", base)]
    return out


# ═════════════════ 힘 ═════════════════
def flex_x(d, t=T_L):
    """휘는 판 둘이 d 만큼 휠 때(두께 t): 둘 합친 굳기 k(뉴턴/mm), 누르는 힘, 판의 굽힘 응력(양 끝, 층과 나란함). glm 이 만든 식을 옮김"""
    k = 2 * 12 * E_PLA * (B_W * t ** 3 / 12) / L_BLADE ** 3
    return k, k * d, 3 * E_PLA * t * d / L_BLADE ** 2


CREEP = 0.3                                 # 늘 휜 플라스틱이 며칠 뒤 힘이 주는 몫(30퍼센트)


def creep_preload():
    """크리프 뒤 누름 여유: 가장 많이 휜 채(꼭대기) 오래 두어 판의 쉬는 모양이 그 휨의 30퍼센트만큼 톱니 쪽으로 옮겨 간 뒤,
    막대가 골에 왔을 때 남는 누름 양(바퀴 기울기·고리 틈·출력 어긋남도 뺌)"""
    pre, _ = preload_range()
    return pre - CREEP * lift_stats()["d_hi"]


def follow_speed(L_mm: np.ndarray, pitch_deg: float, k_n_per_mm: float,
                 d_mm: np.ndarray, m_kg: float) -> tuple:
    """막대 끝이 톱니에서 떨어지지 않는 가장 빠른 바퀴 빠르기(초당 바퀴 수). glm 이 만든 함수를 읽고 돌려 보고 옮김.
    L_mm(길이 N+1, 마지막=첫 값인 주기적 리프트 mm), d_mm(스프링 처짐 mm),
    강성 k_n_per_mm[N/mm], 유효 질량 m_kg[kg]을 받아 (n_max, i_worst)를
    반환한다. 가속도는 a = L''*(2*pi*n)^2 [mm/s^2]이며 접촉 조건은
    k*d[N] >= -m*a/1000[N]. 따라서 n_max = min_{L''<0}
    sqrt(k*d*1000/(m*(-L'')))/(2*pi) [rev/s], i_worst는 그 샘플 인덱스.
    L''은 주기 중앙차분(np.roll, h=radians(pitch_deg)/N)으로 계산한 뒤
    9점 주기 이동평균으로 평활화한다. L''<0인 샘플이 없으면 (inf, -1).
    """
    L = np.asarray(L_mm, dtype=float)
    d = np.asarray(d_mm, dtype=float)
    if L.ndim != 1 or d.ndim != 1 or L.shape[0] != d.shape[0]:
        raise ValueError("L_mm과 d_mm은 같은 길이의 1차원 배열이어야 합니다")
    N = L.shape[0] - 1
    if N < 9:
        raise ValueError("배열 길이는 N+1 >= 10 이어야 합니다")
    L, d = L[:-1], d[:-1]  # 주기 중복 마지막 샘플 제거
    h = math.radians(pitch_deg) / N
    d2 = (np.roll(L, -1) - 2.0 * L + np.roll(L, 1)) / (h * h)
    wrapped = np.concatenate((d2[-4:], d2, d2[:4]))
    d2s = np.convolve(wrapped, np.ones(9) / 9.0, mode='valid')
    neg = d2s < 0.0
    if not np.any(neg):
        return float('inf'), -1
    n_lim = np.full(N, np.inf)
    n_lim[neg] = np.sqrt(k_n_per_mm * d[neg] * 1000.0
                         / (m_kg * -d2s[neg])) / (2.0 * math.pi)
    i_worst = int(np.argmin(n_lim))
    return float(n_lim[i_worst]), i_worst


def mover_mass():
    """움직이는 몸의 질량(kg): 막대·끝(속이 꽉 찬 것으로 무겁게 잡음) + 휘는 판의 13/35(양 끝이 물린 판이 흔들릴 때 함께 움직이는 몫)"""
    return (vol(mover_solid(0.0)) + 13.0 / 35.0 * vol(blades_solid(0.0))) / 1000 * PLA / 1000


def follow_check():
    """손으로 빨리 돌릴 때 막대가 가파른 면을 따라 떨어지는가: 얇게 뽑히고(두께 − 0.1) 크리프로 쉬는 모양이 옮겨 간 가장 약한 판으로 셈"""
    L, _, _, d, _ = lift_table()
    k_thin = flex_x(1.0, T_L - T_TOL)[0]
    d_eff = np.clip(d - CREEP * lift_stats()["d_hi"] - (D0 - preload_range()[0]), 0.0, None)
    n_max, iw = follow_speed(L, PITCH, k_thin, d_eff, mover_mass())
    return n_max, iw, k_thin, mover_mass()


def turn_effort(mu, reverse=False):
    """돌릴 때 막대 끝을 비탈로 밀어 올리는 데 드는 손 힘(뉴턴, 손잡이에서)의 가장 큰 값과 그 휨. 마찰로 잠기면 무한.
    앞으로 = 완만한 면, 거꾸로 = 가파른 면을 밀어 올림"""
    L, rc, _, d, _ = lift_table()
    sl = -slope_tab() if reverse else slope_tab()
    worst, dw = 0.0, 0.0
    for j in range(N_TAB):
        if sl[j] <= 0:
            continue
        a = math.atan(sl[j])
        den = math.cos(a) - mu * math.sin(a)
        need = float("inf") if den <= 1e-9 else flex_x(d[j])[1] * (math.sin(a) + mu * math.cos(a)) / den * rc[j] / R_C
        if need > worst:
            worst, dw = need, float(d[j])
    return worst, dw


def p_buckle():
    """휘는 판 한 장이 눌려 휘어 꺾이기 시작하는 힘(두 끝이 물려 있고 위 끝이 옆으로 움직일 수 있음)"""
    return math.pi ** 2 * E_PLA * (B_W * T_L ** 3 / 12) / L_BLADE ** 2


def slope_tab():
    L, rc, _, _, _ = lift_table()
    return np.gradient(L, np.radians(PITCH / N_TAB)) / rc


def contact_angle(beta_deg):
    """막대가 받는 톱니 면의 기울기(도). 들림 곡선을 닿는 반지름으로 잰 접선 거리로 미분"""
    u = np.mod(-beta_deg, PITCH) / PITCH * N_TAB
    return math.degrees(math.atan(float(np.interp(u, np.arange(N_TAB + 1), slope_tab()))))


def x_contact(beta_deg):
    return XV + float(lift(beta_deg))


def blade_axial(Fdown, xc):
    """막대가 아래로 Fdown 을 받을 때(닿는 곳 x = xc) 휘는 판 두 장이 받는 누르는 힘(+ 누름, − 당김)"""
    s_ = BL[1] - BL[0]
    return Fdown * (BL[1] - xc) / s_, -Fdown * (BL[0] - xc) / s_


def cycle_forces(mu, extra=0.0):
    """한 칸을 앞으로 돌리는 동안(톱니 면이 아래로 지나감): (β, 휨, 누르는 힘, 기울기, 수직힘, 아래로 끄는 힘, 판 누름 힘 큰 쪽, 판 응력)"""
    out = []
    for b in np.linspace(0.0, -PITCH, 241):
        d = disp(b) + extra
        _, F, sx = flex_x(d)
        a = contact_angle(b) * DEG
        den = math.cos(a) - mu * math.sin(a)
        N = F / den if den > 1e-9 else float("inf")
        Fd = N * (math.sin(a) + mu * math.cos(a))            # 막대를 아래로(+), 위로(−)
        P0, P1 = blade_axial(Fd, x_contact(b))
        Pc = max(P0, P1)
        out.append((b, d, F, math.degrees(a), N, Fd, Pc, sx + max(abs(P0), abs(P1)) / (T_L * B_W)))
    return out


def mu_jam_forward():
    """앞으로 돌릴 때 잠기기 시작하는 마찰 계수: 휘는 판은 미끄러지지 않으니 닿는 곳 하나뿐 — cos a − μ sin a = 0 이 되는 μ(가장 가파른 곳)"""
    return 1.0 / math.tan(lift_stats()["a_rise"] * DEG)


def mu_lock_reverse():
    """거꾸로 돌릴 때: 가파른 면이 막대 끝을 밀어 올리지 못하기 시작하는 마찰 계수(이보다 마찰이 크면 걸려 멈춤)"""
    return 1.0 / math.tan(lift_stats()["a_fall"] * DEG)


def reverse_lock(mu):
    """골에 멈춰 있다가 거꾸로 돌리면 막대 끝이 가파른 면을 타고 오르다 걸리는 곳: (β, 휨, 기울기) 또는 None(타고 넘음)"""
    L, rc, _, d, _ = lift_table()
    sl = slope_tab()
    a_lock = math.atan(1.0 / mu)
    i = int(np.argmin(L))
    for k in range(N_TAB):
        j = (i - k) % N_TAB
        if -sl[j] > 0 and math.atan(-sl[j]) >= a_lock:
            return (-j * PITCH / N_TAB, float(d[j]), math.degrees(math.atan(-sl[j])))
    return None


def tilt_deg():
    """바퀴가 굴대 틈만큼 기울 수 있는 각(도)"""
    return math.degrees(math.atan2(2 * (BORE_R * math.cos(math.pi / 96) - PIN_R), HUB_TOP - FW))


def preload_range():
    """가장 낮을 때 휘는 판이 눌러 주는 양: 설계 D0, 가장 적을 때(바퀴 기울기 + 고리 + 출력 어긋남), 기울어 생기는 양"""
    tilt = math.tan(tilt_deg() * DEG) * R_OUT
    return D0 - tilt - TOL_RING - TOL_PRINT, tilt


def assemble_push():
    """바퀴를 끼울 때 막대 끝을 톱니 끝 너머(0.5 mm)로 밀어 두는 휨"""
    return XT + H_FLOOR + 0.5 - x_tip0()


def peg_pull(loads, rect, pegs):
    """판(rect = x0, x1, y0, y1)이 뒤판에 대여 있고 꼬치만 붙잡음(뽑는 힘만). 함께 걸리는 힘들 loads = [(점, 힘), …]이
    판 네 모서리 가운데 하나를 축으로 들려 하면 꼬치가 받는 가장 큰 뽑는 힘(굳은 판이 도는 비례 나눔) — n129 와 같은 셈을 여러 힘으로 넓힘.
    돌려줌: (힘, 축이 되는 모서리)"""
    x0, x1, y0, y1 = rect
    edges = {"왼": ((x0, 0.0), (1.0, 0.0)), "오른": ((x1, 0.0), (-1.0, 0.0)), "아래": ((0.0, y0), (0.0, 1.0)), "위": ((0.0, y1), (0.0, -1.0))}
    best = (0.0, "")
    for nm, (q, nv) in edges.items():
        qv = np.array([q[0], q[1], 0.0])
        axis = np.array([nv[1], -nv[0], 0.0])
        M = sum(float(np.dot(np.cross(np.array(P, float) - qv, np.array(F, float)), axis)) for P, F in loads)
        if M <= 0:
            continue
        ds = [float(np.dot(np.array(h) - np.array([qv[0], qv[1]]), np.array(nv))) for h in pegs]
        if min(ds) < 0:
            continue
        best = max(best, (M * max(ds) / sum(d * d for d in ds), nm))
    Fz = sum(F[2] for _, F in loads)
    if Fz > 0:
        best = max(best, (Fz / len(pegs), "앞으로 곧게"))
    return best


def foot_pull():
    """받침 발 꼬치 하나가 받는 가장 큰 뽑는 힘: 손 10 뉴턴(쥐는 곳 네 자리 × 여섯 방향) + 거꾸로 잠겼을 때(손 접선 힘과 막대 끝이 테를 위아래로 미는 힘이 함께)"""
    xg = XH - TIP_OUT + FINGER_LEN / 2
    rect = (FOOT_X[0], FOOT_X[1], FOOT_Y[0], FOOT_Y[1])
    w = (0.0, "")
    for yy in (AY - R_C, AY + R_C):
        for zz in (ZC - R_C, ZC + R_C):
            for ax in range(3):
                for sg in (1.0, -1.0):
                    F = [0.0, 0.0, 0.0]
                    F[ax] = HAND_N * sg
                    w = max(w, peg_pull([((xg, yy, zz), F)], rect, PEG_XY))
    P_t = HAND_N * R_C / R_IN
    tip = (XV + 2.0, AY, ZC - R_IN)
    for sg in (1.0, -1.0):
        for yy, zz, Fh in ((AY, ZC + R_C, (0, HAND_N * sg, 0)), (AY, ZC - R_C, (0, -HAND_N * sg, 0)),
                           (AY + R_C, ZC, (0, 0, -HAND_N * sg)), (AY - R_C, ZC, (0, 0, HAND_N * sg))):
            for s2 in (1.0, -1.0):
                w = max(w, peg_pull([((xg, yy, zz), Fh), (tip, (0, s2 * P_t, 0))], rect, PEG_XY))
    return w


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="136-wheel.stl", label="톱니 바퀴(옆면 톱니 12개 + 허브 + 손잡이 자리, 한 몸)", count=1, make=lambda: wheel_print(),
         pose="손잡이 쪽 면(화살표가 새겨진 면)을 바닥에 놓고 뽑아요. 톱니가 위를 봐서 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요."),
    dict(file="136-bracket.stl", label="받침(뒤판에 대는 발 + 옆판 + 지름 10 mm 굴대, 한 몸)", count=1, make=lambda: bracket_print(),
         pose="옆판을 바닥에 눕히고 굴대와 발이 위로 서게 뽑아요. 발의 꼬치 구멍은 옆으로 누우므로, 위가 뾰족한 눈물 모양이에요."),
    dict(file="136-rod.stl", label="막대 부품(막대 + 휘는 판 두 장 + 받침 덩이, 한 몸)", count=1, make=lambda: rod_print(),
         pose="앞면(넓고 평평한 면)을 바닥에 놓고 뽑아요. 휘는 판은 두께 1.2 mm 의 얇은 벽으로 곧게 서서 뽑혀요."),
]
SKEWERS = [
    dict(len=HAND_LEN, count=1, use="손잡이(바퀴 손잡이 구멍에 꼭 끼움)", at=[]),
    dict(len=SK_C, count=1, use="굴대 끝(바퀴 가운데 구멍으로 넣어 굴대 끝 구멍에 꼭 끼우고 고리를 끼움)", at=[]),
    dict(len=SK_P[0], count=len(PEGS) + len(ANC_PEGS), use="받침 발(뒤판 " + "·".join(PEGS) + ")·막대 부품 받침 덩이(뒤판 " + "·".join(ANC_PEGS) + ")",
         at=list(PEGS) + list(ANC_PEGS)),
]
RINGS = {2: 1}
BUY = []

CUT_TXT = f"{HAND_LEN} mm 1개, {SK_C} mm 1개, {SK_P[0]} mm {len(PEGS) + len(ANC_PEGS)}개"
PEG_TXT = "·".join(PEGS)
ANC_TXT = "·".join(ANC_PEGS)
_ST = None


def _stats_txt():
    st = lift_stats()
    return st["stroke"], st["rise_frac"] * 100, st["a_rise"], st["a_fall"]


_S, _RP, _AR, _AF = _stats_txt()
PUSH_MM = int(math.ceil(assemble_push() + TOL_PRINT + 0.5))      # 바퀴를 끼울 때 막대 끝을 미는 양(학생 글)
N_PEG = len(PEGS)
_LEV = min(ANC_Y[1] - ANC_XY[0][1], ANC_XY[0][1] - ANC_Y[0])
_RATIO_F = (HAND_N * R_C / R_IN) * (ZC + R_IN) / _LEV / len(ANC_PEGS) / PEG_PULL    # 테 앞쪽에 닿게 했을 때 꼬치가 받는 힘 ÷ 버티는 힘
_RATIO_T = (HAND_N * R_C / R_IN) * (AY + R_IN - ANC_Y[0]) / _LEV / len(ANC_PEGS) / PEG_PULL
_NUM = {2: "두", 3: "세", 4: "네"}

GUIDE = dict(
    principle="바퀴의 오른쪽 옆면에 톱니 12개가 둘레를 따라 솟아 있어요. 왕관의 톱니처럼 옆면에 난 톱니예요. 막대는 바퀴 축과 나란히 가로로 누워 있어요. "
              "막대 끝은 바퀴 테(바퀴 가장자리의 둥근 띠)의 뒤쪽(뒤판 쪽) 톱니 면에 닿아 있어요. 막대는 얇은 휘는 판(휘었다가 펴지는 얇은 판) 두 장에 매달려 있어서, 늘 왼쪽(톱니 쪽)으로 눌려요. "
              "바퀴를 돌리면 톱니의 완만한 비탈(기울어진 면)이 막대 끝 밑으로 들어와요. 그러면 막대가 오른쪽으로 천천히 밀려요. "
              "톱니 꼭대기를 지나면 막대는 휘는 판의 힘으로 가파른 면을 따라 재빨리 왼쪽으로 돌아와요. "
              f"톱니가 12개라 한 바퀴에 막대가 12번 오가고, 한 번에 약 {_S:.1f} mm 움직여요. 한 번 오가는 동안 약 {F_RISE * 100:.0f}퍼센트는 천천히 밀려나고, 나머지 동안 빨리 돌아와요. "
              "이렇게 도는 움직임이 막대의 오가는 움직임으로 바뀌어요. 이런 캠(모양으로 다른 부품을 움직이는 바퀴)을 끝면 캠이라고 해요. "
              f"가파른 면은 약 {_AF:.0f}도로 서 있어요. 그래서 바퀴를 거꾸로 돌리면, 막대 끝을 그 면으로 밀어 올려야 해요. 그래서 거꾸로는 아주 뻑뻑하거나 멈춰요. 그러니 한쪽으로만 돌려요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 무대는 세워 둬요.",
        f"막대 부품의 받침 덩이(아래쪽의 두꺼운 덩어리)를 뒤판 앞면 {ANC_TXT} 구멍에 맞춰 대요. 휘는 판(막대를 매단 얇은 판) 두 장이 위로 서고, 맨 위의 막대 끝이 왼쪽을 보게 해요. "
        f"{SK_P[0]} mm 꼬치 두 개를 뒤판 뒤에서 {ANC_TXT} 구멍에 꽂아 덩이까지 꼭 끼워요(뒤로 2 mm 남게). 휘는 판이 꺾이지 않게 살살 다뤄요.",
        f"받침의 발(넓은 판)을 뒤판 앞면에 대고, 발의 {_NUM[N_PEG]} 구멍을 {PEG_TXT} 구멍에 맞춰요. 굴대(바퀴가 끼워져 도는 기둥)는 왼쪽을 보게 해요. 옆판 뒤쪽(뒤판 쪽)에 파인 홈 속으로 막대가 지나가게 해요. "
        f"{SK_P[0]} mm 꼬치 {_NUM[N_PEG]} 개를 뒤판 뒤에서 {PEG_TXT} 구멍에 꽂아 발까지 꼭 끼워요.",
        f"막대 끝(왼쪽 끝)을 손가락으로 오른쪽으로 {PUSH_MM} mm 쯤(꼬치 굵기의 {round(PUSH_MM / K.SKEWER_REF * 2) / 2:g}배쯤) 밀어 둬요. 그 상태로 바퀴를 톱니가 오른쪽을 보게 들어요. "
        "바퀴 가운데 구멍을 굴대에 끼우고, 허브(가운데 솟은 통)가 옆판에 닿을 때까지 밀어요. 막대를 천천히 놓아 막대 끝이 바퀴 뒤쪽의 톱니 면에 닿게 해요.",
        f"{SK_C} mm 꼬치를 바퀴 바깥면(톱니의 반대쪽 면) 가운데 구멍으로 넣어 굴대 끝 구멍에 꼭 끼워요(밖으로 7 mm 쯤 남게). 꼬치 끝에 얇은 고리(2 mm)를 끼워, 바퀴와 종이 한 장 두께만큼 띄워요.",
        f"{HAND_LEN} mm 꼬치(손잡이)를 바퀴 바깥면의 손잡이 구멍에 왼쪽에서 꽂아요. 구멍 바닥에 닿을 때까지(8 mm) 밀어 넣어요.",
        "손잡이가 위에 있을 때 뒤판 쪽으로 밀어 돌려요(바퀴 바깥면의 화살표 방향이에요. 손잡이 쪽에서 보면 시계 반대 방향이에요). 막대가 천천히 오른쪽으로 밀려났다가 탁 하고 왼쪽으로 돌아와요. "
        f"한 바퀴에 12번, 한 번에 약 {_S:.1f} mm 예요. 막대 끝이 톱니에 닿는 곳은 바퀴 뒤쪽이라서, 오른쪽 위에서 비스듬히 내려다봐야 조금 보여요. "
        "거꾸로 돌리면 아주 뻑뻑하거나 멈춰요. 그때는 힘주어 돌리지 말고 다시 앞으로 돌려요.",
    ],
    ask=["톱니의 완만한 면과 가파른 면을 서로 바꾸어 만들면 막대가 밀려나고 돌아오는 모습은 어떻게 바뀔까요?",
         "톱니를 24개로 늘리면 한 바퀴에 막대가 몇 번 오갈까요? 톱니 높이를 그대로 두면 비탈은 어떻게 될까요?"],
    simplify=[
        "책 그림과 모델(책의 기계를 본뜬 3D 설계)처럼 바퀴를 옆에서 보이게 축을 뒤판과 나란히(가로로) 눕혔어요. 막대도 축과 나란히 누워 테 위의 한 점에 닿아요. "
        "모델의 받침대는 빼고, 바퀴를 받침 하나의 굴대에 꿰었어요. 돌릴 손잡이도 달았어요(책 그림에는 손잡이가 없어요).",
        f"바퀴 크기(반지름 {R_OUT:g} mm, 톱니 테 폭 {R_OUT - R_IN:g} mm), 톱니 12개, 높이 {H_T:g} mm, 오르는 몫 {F_RISE * 100:.0f}퍼센트(한 번 오가는 동안 천천히 밀려나는 시간의 비율), 막대 끝 둥근 날(반지름 {RHO:g} mm)은 모델과 같아요. "
        f"행정(막대가 오가는 거리)은 {_S:.1f} mm 로 모델(약 {M_STROKE:.1f} mm)과 거의 같아요. "
        f"다만 바퀴 원판은 모델(5 mm)보다 두꺼운 {T_B:g} mm 예요. 손잡이 꼬치를 {BITE:g} mm 꽂는 구멍이 원판 안에 들어가야 하기 때문이에요(톱니 테 쪽으로 솟으면 막대 끝에 닿아요). "
        "또 굴대에 얹히는 길이가 길어서 바퀴가 덜 기울어요.",
        "모델은 코일 스프링(용수철)이 막대를 밀고, 막대가 세운 판의 구멍 속을 미끄러져요. 여기서는 막대를 얇은 휘는 판 두 장(막대·받침 덩이와 한 몸)에 매달았어요. "
        "코일 스프링은 출력하기 어려워요. 또 막대가 구멍 속을 미끄러지면 문질러 버티는 힘 때문에, 톱니 비탈에서 막대가 걸려 바퀴가 안 돌 수 있어요. "
        "휘는 판은 미끄러지는 곳 없이 막대가 좌우로만 움직이게 하면서, 톱니 쪽으로 늘 눌러 줘요. 판을 길게(약 13 cm) 해서, 늘 휘어 있어도 지치지 않게 했어요.",
        "모델은 막대가 테의 앞쪽(보는 사람 쪽)에 닿지만, 여기서는 테의 뒤쪽(뒤판 쪽)에 닿아요. 둘 다 축 높이예요. 거꾸로 억지로 돌리면 톱니가 막대 끝을 위아래로 세게 끌어요. "
        f"닿는 곳이 테 앞쪽이면 그 힘이 뒤판에서 멀리 걸려요. 그러면 받침 덩이의 꼬치를 뽑으려는 힘이 꼬치가 버티는 힘의 약 {_RATIO_F:.1f}배가 돼요. 테 꼭대기에 닿으면 약 {_RATIO_T:.0f}배가 돼요. "
        "테 뒤쪽은 뒤판 가까이라서 버틸 수 있어요. 그래서 앞에서 보면 막대 끝이 바퀴 뒤에 숨어 있어요. 오른쪽 위에서 비스듬히 내려다보면 막대 끝이 톱니에 닿은 곳이 조금 보여요. 바퀴 오른쪽으로 나온 막대가 오가는 모습은 앞에서도 잘 보여요.",
        f"바퀴 앞끝은 뒤판 앞 {ZC + R_OUT:.0f} mm 까지 나와요. 손잡이가 뒤판 쪽으로 돌 때 손가락 자리를 남기려면 축이 뒤판 앞 {ZC:g} mm 에 있어야 해요. "
        f"바퀴를 모델 크기 그대로 두었기 때문이에요. 손잡이 꼬치 끝은 {ZC + R_C + K.SKEWER_D / 2:.1f} mm 라서 뒤판 앞 60 mm 안에 들어와요.",
    ],
    note="바퀴는 손잡이 쪽 면을 바닥에 놓고, 받침은 옆판을 바닥에 눕혀, 막대 부품은 앞면을 바닥에 놓고 뽑아요. 모두 서포트가 필요 없어요. "
         "휘는 판(두께 1.2 mm)은 바깥 테두리 세 줄(0.4 mm 노즐, 곧 플라스틱이 나오는 구멍)로 꽉 차게 뽑혀야 해요. 그래서 슬라이서(출력 준비 프로그램)에서 얇은 벽 뽑기를 켜요. 휘는 판에 금이 가거나 휘어 굳으면 다시 뽑아요. "
         "받침 굴대에 손 힘이 걸리니, 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
BETAS = [15.0 * i for i in range(24)]


def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if not sec.contains(Point(*xy)) else 0.0


def touch_d(beta, d_guess, lo=-0.6, hi=0.6, it=9):
    """실제 입체로 잼: 바퀴 각 β 에서 막대를 왼쪽으로 밀어 바퀴에 처음 닿는 휨(겹침 0.0005 세제곱 mm 를 닿음으로 봄)"""
    ws = wheel_solid(beta)
    a, b = d_guess + lo, d_guess + hi                 # a: 겹침, b: 안 겹침
    for _ in range(it):
        m = (a + b) / 2
        if ovl(mover_solid(round(m, 5)), ws) > 0.0005:
            a = m
        else:
            b = m
    return b


def measure_stroke():
    """톱니 12개마다 꼭대기·골에서 입체로 잰 휨 → 행정과 한 바퀴 횟수"""
    st = lift_stats()
    b_hi = -st["i_hi"] * PITCH / N_TAB
    b_lo = -st["i_lo"] * PITCH / N_TAB
    tops = [touch_d(b_hi - PITCH * k, disp(b_hi)) for k in range(N_T)]
    lows = [touch_d(b_lo - PITCH * k, disp(b_lo)) for k in range(N_T)]
    return tops, lows


def contact_scan():
    """한 칸 안 여러 각에서: 막대를 셈한 휨 자리에 두면 바퀴와 겹치지 않고(0.01 아래) 틈도 거의 없음(0.05 아래), 0.15 mm 더 밀면 겹침"""
    rows = []
    for b in np.linspace(0.0, -PITCH, 17)[:-1] - 0.37:
        d = disp(b)
        ws = wheel_solid(b)
        rows.append((b, ovl(mover_solid(round(d, 5)), ws), gap(mover_solid(round(d, 5)), ws, 2.0), ovl(mover_solid(round(d - 0.15, 5)), ws)))
    return rows


def overlap_scan():
    st = statics()
    bad, worst, cnt = [], 0.0, 0
    for b in BETAS + [-0.37 - 1.9 * k for k in range(16)]:
        d = round(disp(b), 5)
        movers = [("톱니 바퀴", wheel_solid(b)), ("손잡이 꼬치", hand_solid(b)), ("막대", mover_solid(d)), ("휘는 판", blades_solid(d))]
        for i, (na, ma) in enumerate(movers):
            for sn, sm in st:
                if na == "막대" and sn == "받침 덩이":
                    continue                          # 한 몸(막대는 판 위끝에 붙어 덩이와 멀어요)
                v = ovl(blade_free(d) if (na == "휘는 판" and sn == "받침 덩이") else ma, sm)    # 판은 뿌리(덩이에 붙은 곳) 위만
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{b:g}도 {na}·{sn} {v:.3f}")
            for nb, mb in movers[i + 1:]:
                if {na, nb} == {"막대", "휘는 판"} or {na, nb} == {"톱니 바퀴", "손잡이 꼬치"}:
                    continue
                v = ovl(ma, mb)
                cnt += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{b:g}도 {na}·{nb} {v:.3f}")
    # 끼울 때: 막대를 밀어 둔 자리와 바퀴(굴대에 다 끼운 자리)·받침
    dpush = round(assemble_push(), 5)
    for nm, m, dd in (("받침", bracket_solid(), dpush), ("톱니 바퀴(끼울 때)", wheel_solid(0.0), dpush), ("받침(1 mm 더 밀 때)", bracket_solid(), PUSH_MM + 1.0),
                      ("받침 덩이(1 mm 더 밀 때)", anchor_solid(), PUSH_MM + 1.0)):
        v = ovl(mover_solid(dd), m) + ovl(blade_free(dd), m)
        cnt += 1
        worst = max(worst, v)
        if v > 0.01:
            bad.append(f"밀어 둔 막대·{nm} {v:.3f}")
    return bad, worst, cnt


def finger_L(beta):
    hx, hy = handle_xy(beta)
    return Wm(cyl(FINGER_D / 2, -TIP_OUT, -TIP_OUT + FINGER_LEN, hx, hy, 48))


def finger_scan():
    st = statics()
    dmin, where = 99.0, ""
    for b in np.arange(0.0, 360.0, 10.0):
        fg = finger_L(b)
        for sn, sm in st:
            dd = gap(fg, sm, 30.0)
            if dd < dmin:
                dmin, where = dd, f"{sn}({b:.0f}도)"
        for nm, mm in (("막대", mover_solid(round(disp(b), 5))), ("휘는 판", blades_solid(round(disp(b), 5)))):
            dd = gap(fg, mm, 30.0)
            if dd < dmin:
                dmin, where = dd, f"{nm}({b:.0f}도)"
    return dmin, where


def tilt_scan():
    """바퀴: 굴대 틈만큼 기울면서 고리 쪽(왼쪽)이나 받침 쪽(오른쪽)으로 밀린 자세 — 받침·꼬치·고리·휘는 판과 닿지 않음"""
    ang = tilt_deg()
    st = [(nm, m) for nm, m in statics() if nm not in ("뒤판", "바닥판")]
    worst, where, n = 0.0, "", 0
    poses = []
    for a_ in (0.0, ang):
        ta = math.tan(a_ * DEG)
        poses += [(-(RING_GAP - K.RING_OD / 2 * ta - 0.005), a_), (HUB_GAP - HUB_R * ta - 0.005, a_)]   # 고리 쪽으로(바깥 벽이 고리에 닿을 때까지), 받침 쪽으로(허브가 옆판에 닿을 때까지)
    for dx, a_ in poses:
        for b in BETAS[::3]:
            for t in ((a_, 0.0), (-a_, 0.0), (0.0, a_), (0.0, -a_)):
                w = wheel_solid(b, t, dx)
                n += 1
                for sn, sm in st + [("휘는 판", blades_solid(round(disp(b), 5)))]:
                    v = ovl(w, sm)
                    if v > worst:
                        worst, where = v, f"{sn}"
    return ang, worst, where, n


def check():
    rows = []
    st = lift_stats()
    # 1. 자리
    holes_ok = all(K.name_of(x, y) == h for h, (x, y) in zip(PEGS + ANC_PEGS, PEG_XY + ANC_XY))
    inside = all(FOOT_X[0] + K.FIT_D / 2 + 2 <= x <= FOOT_X[1] - K.FIT_D / 2 - 2 and FOOT_Y[0] + K.FIT_D / 2 + 2 <= y <= FOOT_Y[1] - K.FIT_D / 2 - 2 for x, y in PEG_XY) \
        and all(ANC_X[0] + K.FIT_D / 2 + 2 <= x <= ANC_X[1] - K.FIT_D / 2 - 2 and ANC_Y[0] + K.FIT_D / 2 + 2 <= y <= ANC_Y[1] - K.FIT_D / 2 - 2 for x, y in ANC_XY)
    so = lift_table()[4]
    yt = [AY + float(v) for v in so]
    rows.append(K.row("받침 발·받침 덩이가 뒤판 구멍에 걸림, 바퀴 축은 뒤판과 나란히(가로), 막대는 축과 나란히 테 뒤쪽 축 높이에 닿음", holes_ok and inside and max(abs(y - AY) for y in yt) < 0.3,
                      f"발 꼬치 {PEG_TXT}, 받침 덩이 꼬치 {ANC_TXT}. 바퀴 축 높이 {AY:g}, 뒤판 앞 {ZC:g} mm, 축은 왼쪽(손잡이)–오른쪽(톱니) 방향. "
                      f"막대 끝 가장 낮은 점 높이 {min(yt):.2f} ~ {max(yt):.2f}(축 높이 {AY:g}), 앞뒤 {ZC - RB:.1f} ~ {ZF:.1f}(테 {ZC - R_OUT:.1f} ~ {ZC - R_IN:.1f} 를 덮음)"))
    # 2. 톱니
    zt = T_B + H_FLOOR + H_T - 0.4
    sec = K.D.man_slice(wheel_local(), zt)
    ps = [g for g in (list(sec.geoms) if hasattr(sec, "geoms") else [sec]) if g.area > 0.5 and g.centroid.distance(Point(0, 0)) > R_IN - 1]
    ring_top = K.D.man_slice(wheel_local(), T_B + H_FLOOR + H_T + 0.05).intersection(Point(0, 0).buffer(R_OUT + 1).difference(Point(0, 0).buffer(R_IN - 0.5)))
    ring_bot = K.D.man_slice(wheel_local(), T_B + H_FLOOR - 0.05).intersection(Point(0, 0).buffer(R_OUT + 1).difference(Point(0, 0).buffer(R_IN - 0.5)))
    full = math.pi * (R_OUT ** 2 - R_IN ** 2)
    rows.append(K.row("옆면 톱니 12개, 높이 5 mm(모델과 같음)", len(ps) == N_T and ring_top.area < 0.5 and ring_bot.area > 0.97 * full,
                      f"톱니 끝에서 0.4 mm 아래를 잘라 센 톱니 {len(ps)}개, 끝 위 0.05 mm 에서 테 넓이 {ring_top.area:.2f}, 골 아래 0.05 mm 에서 {ring_bot.area / full * 100:.0f}퍼센트 — "
                      f"높이 {H_T:g}(모델 {M_D:g}), 테 반지름 {R_IN:g} ~ {R_OUT:g}"))
    # 3. 입체로 잰 행정·횟수
    tops, lows = measure_stroke()
    stroke_m = float(np.mean(tops) - np.mean(lows))
    ok3 = len(tops) == N_T and max(tops) - min(tops) < 0.05 and max(lows) - min(lows) < 0.05 and abs(stroke_m - st["stroke"]) < 0.05 and min(tops) - max(lows) > 4.0
    rows.append(K.row("입체로 잰 행정과 한 바퀴 횟수(톱니 12개의 꼭대기·골마다 막대를 밀어 바퀴에 처음 닿는 자리)", ok3,
                      f"꼭대기 휨 {min(tops):.2f} ~ {max(tops):.2f}, 골 휨 {min(lows):.2f} ~ {max(lows):.2f} mm — 한 바퀴에 {len(tops)}번 오가고 행정 {stroke_m:.2f} mm"
                      f"(셈 {st['stroke']:.2f}, 모델 약 {M_STROKE:.1f}). 바퀴가 도는 각의 {st['rise_frac'] * 100:.0f}퍼센트 동안 밀려나고 나머지 동안 돌아와요(모델 64·36)"))
    # 4. 닿음
    cs = contact_scan()
    ok4 = all(o <= 0.01 and g_ <= 0.05 and lo_ > 0.0005 for _, o, g_, lo_ in cs)
    rows.append(K.row("막대 끝이 늘 톱니 면에 닿아 있음(셈한 자리에 두면 겹침 0·틈 거의 0, 0.15 mm 더 밀면 겹침)", ok4,
                      f"한 칸 16각: 겹침 최대 {max(o for _, o, _, _ in cs):.4f}, 틈 최대 {max(g_ for _, _, g_, _ in cs):.3f} mm, 0.15 더 밀면 겹침 최소 {min(lo_ for _, _, _, lo_ in cs):.3f} 세제곱 mm. "
                      f"휘는 판이 휘며 막대가 {drop(st['d_lo']):.2f} ~ {drop(st['d_hi']):.2f} mm 내려앉는 것까지 넣어 셈"))
    # 5. 앞으로: 잠기지 않음
    mj = mu_jam_forward()
    fe3, fe5 = turn_effort(MU_LO)[0], turn_effort(MU_HI)[0]
    rows.append(K.row(f"앞으로 돌릴 때 막대가 비탈에 걸려 잠기지 않음(잠기기 시작하는 마찰 계수 {MU_JAM:.2f} 이상)", mj >= MU_JAM,
                      f"완만한 비탈 가장 가파른 곳 {st['a_rise']:.1f}도(반지름 {st['r_rise']:g}, 원본 톱니 꼴 그대로) — 잠기기 시작하는 마찰 계수 {mj:.2f}. 휘는 판은 미끄러지는 곳이 없어 닿는 곳 하나만 마찰이 있어요. "
                      f"손잡이에 드는 힘 많아야 {fe3:.1f}(마찰 0.3) · {fe5:.1f}(마찰 0.5) 뉴턴"))
    # 6. 거꾸로
    re2, re3, re5 = turn_effort(0.2, True)[0], turn_effort(MU_LO, True)[0], turn_effort(MU_HI, True)[0]
    P_t = HAND_N * R_C / R_IN
    d_rv = st["d_hi"] + TOL_PRINT
    xc = XV + st["hi"]
    Pt0, Pt1 = blade_axial(-P_t, xc)                    # 거꾸로: 가파른 면이 위로 올라오며 막대 끝을 위로 끎
    pc_rev = max(Pt0, Pt1)
    sig_rev = flex_x(d_rv, T_L + T_TOL)[2] + max(abs(Pt0), abs(Pt1)) / (T_L * B_W)
    lev = min(ANC_Y[1] - ANC_XY[0][1], ANC_XY[0][1] - ANC_Y[0])
    T_rev = P_t * (ZC - R_IN) / lev / len(ANC_PEGS)   # 끄는 힘이 걸리는 높이(테 안쪽, 뒤판에서) ÷ 덩이 모서리까지
    T_front = P_t * (ZC + R_IN) / lev / len(ANC_PEGS)                 # 비교: 모델처럼 테 앞쪽에 닿게 했다면
    T_top = P_t * (AY + R_IN - ANC_Y[0]) / lev / len(ANC_PEGS)        # 비교: 테 꼭대기에 닿게 했다면(끄는 힘이 앞뒤로)
    fin_s = P_t * (x_bar0() - x_tip0()) / (RB - RA) / (2 * RHO) ** 2 * 6
    ok6 = re3 > HAND_N and math.isinf(re5) and sig_rev < FLEX_MAX and pc_rev * 1.4 * SAFE < p_buckle() and T_rev < PEG_PULL / SAFE and fin_s < PLATE_MAX
    rows.append(K.row("거꾸로 돌리면 가파른 면을 밀어 올려야 해서 손 10 뉴턴으로는 돌지 않음 — 억지로 돌려도 휘는 판·막대 끝·받침 덩이 꼬치가 견딤", ok6,
                      f"가파른 면 가장 가파른 곳 {st['a_fall']:.1f}도(원본 톱니 꼴): 마찰 계수 {mu_lock_reverse():.2f} 이상이면 걸려 잠기고, 그보다 미끄러우면 손잡이에 마찰 0.2 에서 {re2:.1f}, 0.3 에서 {re3:.1f} 뉴턴이 들어요"
                      f"(0.5 에서는 {'잠김' if math.isinf(re5) else f'{re5:.1f}'}). 원본도 한쪽으로 돌리는 바퀴예요. "
                      f"억지로 손 돌림힘 {HAND_N * R_C:.0f} 뉴턴 mm 가 걸리면 테 안쪽에서 막대를 위로 {P_t:.1f} 뉴턴 끌어요: 휘는 판 당김 {max(-Pt0, -Pt1, 0):.1f}·누름 {pc_rev:.1f} 뉴턴(꺾이는 힘 {p_buckle():.1f} 의 1.54분의 1 아래), "
                      f"판 응력 {sig_rev:.1f}(두께 {T_L + T_TOL:g} 로, 허용 {FLEX_MAX:.1f}), 막대 끝 뿌리 {fin_s:.1f}, 받침 덩이 꼬치 하나가 뽑히는 힘 {T_rev:.1f} 뉴턴(기준 {PEG_PULL / SAFE:.1f}). "
                      f"막대가 테 앞쪽(모델 자리)에 닿으면 {T_front:.0f}, 꼭대기에 닿으면 {T_top:.0f} 뉴턴이라 뒤쪽에 닿게 했어요"))
    # 7. 누름 여유
    pre, tilt_r = preload_range()
    cp = creep_preload()
    f_lo = flex_x(cp, T_L - T_TOL)[1]
    rows.append(K.row("막대가 골에 있을 때도 휘는 판이 눌러 줌: 바퀴 기울기·고리 틈·출력 어긋남을 빼고, 크리프로 30퍼센트 풀린 뒤에도 0.3 mm 이상", pre >= 0.3 and cp >= 0.3,
                      f"가장 낮을 때 휨 {D0:g} mm − 바퀴 기울기 {tilt_r:.2f}(테 바깥) − 고리 {TOL_RING:g} − 출력 {TOL_PRINT:g} = {pre:.2f} mm. "
                      f"꼭대기에 멈춘 채(휨 {st['d_hi']:.2f}) 며칠 두어 힘이 30퍼센트 줄면 쉬는 모양이 {CREEP * st['d_hi']:.2f} mm 옮겨 가 {cp:.2f} mm 남아요(얇게 뽑힌 판으로 {f_lo:.2f} 뉴턴)"))
    # 8. 휘는 판
    worst_c = []
    for mu in (0.0, MU_LO, MU_HI):
        c = cycle_forces(mu, TOL_PRINT)
        worst_c.append((mu, max(r[7] for r in c), max(r[6] for r in c), min(r[5] for r in c), max(r[5] for r in c)))
    t_hi = T_L + T_TOL
    s_lo = flex_x(st["d_lo"] + TOL_PRINT, t_hi)[2]
    s_rest = flex_x(st["d_hi"] + TOL_PRINT, t_hi)[2]
    s_push = flex_x(PUSH_MM + 1.0, t_hi)[2]                 # 학생이 1 mm 더 밀어도
    ok8 = s_rest < REST_MAX and s_push < FLEX_MAX and all(w[1] * t_hi / T_L < FLEX_MAX and w[2] * 1.4 * SAFE < p_buckle() for w in worst_c) and T_L >= 1.2
    rows.append(K.row(f"휘는 판(두께 {T_L:g}, 폭 {B_W:g}, 길이 {L_BLADE:g}): 두껍게 뽑혀도({t_hi:g}) 늘 휜 채 {REST_MAX:.2f}, 끼울 때 {FLEX_MAX:.2f} 메가파스칼 아래, 눌려 꺾이지 않음", ok8,
                      f"두께 {t_hi:g} 로: 가장 덜 휜 채(휨 {st['d_lo'] + TOL_PRINT:.2f}) {s_lo:.2f}, 가장 많이 휜 채 멈춤(휨 {st['d_hi'] + TOL_PRINT:.2f}) {s_rest:.2f}, "
                      f"끼울 때 잠깐 밀어 둠(글의 {PUSH_MM} mm 보다 1 mm 더, 휨 {PUSH_MM + 1:g}) {s_push:.2f} — 판은 앞면을 바닥에 놓고 세워 뽑아 층이 판 길이를 따라가므로 굽힘 응력이 층을 가르지 않아요(층과 나란한 한도 {FLEX_MAX:.2f}). "
                      f"돌리는 동안 판 응력(굽힘 + 누름) 최대 " + ", ".join(f"마찰 {w[0]:g} 에서 {w[1] * t_hi / T_L:.2f}" for w in worst_c)
                      + f". 판 한 장 누름 힘 최대 {max(w[2] for w in worst_c):.2f} 뉴턴(꺾이는 힘 {p_buckle():.2f}). 막대를 위아래로 끄는 힘 {min(w[3] for w in worst_c):.2f} ~ {max(w[4] for w in worst_c):.2f} 뉴턴은 판 길이 방향으로 받아요"))
    # 8-2. 따라오기
    n_max, iw, k_thin, m_kg = follow_check()
    n_nom, _ = follow_speed(lift_table()[0], PITCH, flex_x(1.0)[0], lift_table()[3], m_kg)
    rows.append(K.row("손으로 빨리 돌려도(1초에 1바퀴, 톱니 12개가 지나감) 막대가 가파른 면을 따라 떨어져 톱니에서 뜨지 않음", n_max >= 1.0,
                      f"움직이는 몸 {m_kg * 1000:.1f} g(막대·끝 + 휘는 판의 13/35), 판 굳기 {k_thin:.3f} 뉴턴/mm(두께 {T_L - T_TOL:g} 로 얇게 뽑힌 판), 크리프·기울기·틈을 뺀 누름으로: "
                      f"1초에 {n_max:.2f} 바퀴까지 따라와요(설계 그대로면 {n_nom:.1f} 바퀴). 휘는 판은 미끄러지는 곳이 없어 마찰이 따라오기를 막지 않아요. 무게는 막대가 움직이는 방향과 직각이라 상관없어요"))
    # 9. 겹침
    bad, wv, cnt = overlap_scan()
    rows.append(K.row("부품 쌍마다 따로 겹침 0(바퀴 24각 + 한 칸 16각, 막대는 그 각의 자리, 끼울 때 밀어 둔 막대)", not bad,
                      "; ".join(bad[:5]) if bad else f"{cnt}쌍, 겹친 부피 최대 {wv:.4f} 세제곱 mm"))
    # 10. 기울기
    ang, tw, twh, npose = tilt_scan()
    rows.append(K.row("바퀴가 굴대 틈만큼 기울며 좌우로 밀려도 받침·꼬치·고리·휘는 판에 닿지 않음", tw <= 0.01,
                      f"굴대 틈 한쪽 {BORE_R - PIN_R:g} mm, 얹힌 길이 {HUB_TOP - FW:.1f} mm 라 {ang:.2f}도. {npose}자세 겹침 {tw:.4f}{'(' + twh + ')' if twh else ''}"))
    # 11. 손 10 뉴턴
    x_grip = XH - TIP_OUT + FINGER_LEN / 2
    M_pin = HAND_N * (XW - x_grip)
    s_pin = M_pin / (math.pi * (2 * PIN_R) ** 3 / 32)
    Z_sk = math.pi * K.SKEWER_D ** 3 / 32
    s_hand = HAND_N * (TIP_OUT - FINGER_LEN / 2) / Z_sk
    s_web = HAND_N * (XW - x_grip) / (2 * WEB_R * T_W ** 2 / 6) + HAND_N * ZC / (T_W * 30.0 ** 2 / 6)
    worst_T = foot_pull()
    ok11 = s_pin < LAYER_MAX and s_hand < BAMBOO_MAX and s_web < PLATE_MAX and worst_T[0] < PEG_PULL / SAFE
    rows.append(K.row(f"손 10 뉴턴(어느 방향이든, 거꾸로 억지로 돌릴 때 포함): 세워 뽑은 굴대 뿌리 층 사이 {LAYER_MAX:.1f}, 손잡이 꼬치 {BAMBOO_MAX:.0f}, 받침 옆판 {PLATE_MAX:.1f} 메가파스칼 아래, 발 꼬치 하나가 뽑히는 힘 {PEG_PULL / SAFE:.1f} 뉴턴 아래", ok11,
                      f"쥐는 곳(옆판에서 축 방향 {XW - x_grip:.1f} mm): 굴대 뿌리(지름 {2 * PIN_R:g}, 속이 꽉 참) {s_pin:.1f}, 손잡이 꼬치(바퀴 밖 {TIP_OUT:g} mm) {s_hand:.1f}, 옆판 {s_web:.1f}. "
                      f"발({FOOT_X[1] - FOOT_X[0]:g} × {FOOT_Y[1] - FOOT_Y[0]:g} mm)이 뒤판을 눌러 굽힘을 받고 꼬치 {len(PEGS)}개는 뽑히는 힘 많아야 {worst_T[0]:.1f} 뉴턴({worst_T[1]} 모서리가 축, 거꾸로 잠겼을 때 막대 끝이 미는 힘까지 넣음)"))
    # 12. 손잡이·손가락
    dmin, wf = finger_scan()
    hole_r = _hole_r(wheel_local(), BITE - 1.0, handle_xy())
    zmax = ZC + R_C + K.SKEWER_D / 2
    rows.append(K.row("손잡이: 바퀴에 8 mm 물림, 축에서 18 mm 이상, 꼬치는 뒤판 앞 60 mm 이내, 손가락(지름 16 원기둥, 꼬치 끝 15 mm) 둘레 12 mm 이상(36각)",
                      BITE >= 8 and R_C >= 18 and zmax <= 60 and dmin >= 12.0 * 1.1 - 0.05 and abs(hole_r - K.FIT_D / 2) < 0.06 and TIP_OUT <= 40,
                      f"손잡이 꼬치 {HAND_LEN} mm 중 {BITE:g} mm 가 구멍(지름 {2 * hole_r:.2f})에, 바퀴 밖으로 {TIP_OUT:g} mm, 축에서 {R_C:g} mm. 손잡이는 뒤판 앞 {ZC - R_C - K.SKEWER_D / 2:.1f} ~ {zmax:.1f} mm 를 돌아요. "
                      f"손가락 원기둥과 가장 가까운 것 {wf} {dmin:.1f} mm"))
    # 13. 축 방향 쌓기
    sk_out = RING_X[0] - SK_C_X[0]
    okz = HUB_GAP >= 0.3 - 1e-9 and RING_GAP >= 0.2 - 1e-9 and sk_out >= 4.0 and PIN_TIP >= XH + FW + 0.5 - 1e-9 and SK_C_X[1] < XW and SK_P[2] > P_F + 2.0 and XT + H_FLOOR < XW - 1.5
    rows.append(K.row("축 방향 쌓기: 받침 옆판·허브·바깥 벽·고리, 꼬치가 고리 밖으로 나옴, 톱니 끝과 옆판 사이", okz,
                      f"옆판 안쪽 면 {XW:g}, 허브 끝 {XW - HUB_GAP:g}, 톱니 끝 {XT + H_FLOOR:g}(옆판까지 {XW - XT - H_FLOOR:.1f}), 골 {XV + H_FLOOR:g}, 바퀴 바깥면 {XH:g}, 굴대 끝 {PIN_TIP:g}, "
                      f"고리 {RING_X[0]:g} ~ {RING_X[1]:g}, 굴대 끝 꼬치 {SK_C_X[0]:g} ~ {SK_C_X[1]:g}(고리 밖으로 {sk_out:.1f}, 굴대 뿌리 {XW:g} 앞에서 끝남). 발 꼬치 {SK_P[1]:g} ~ {SK_P[2]:g}"))
    # 14. 꼬치
    ok14 = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and abs(SK_C - (SK_C_X[1] - SK_C_X[0])) < 1e-9 and abs(SK_P[0] - (SK_P[2] - SK_P[1])) < 1e-9 and ANC_HOLE > SK_P[2] + 0.5
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상", ok14,
                      f"손잡이 {HAND_LEN}, 굴대 끝 {SK_C}(구멍 {TIP_HOLE:g} mm 에 꼭 끼움), 발·받침 덩이 {SK_P[0]} × {len(PEGS) + len(ANC_PEGS)}(받침 덩이 구멍 깊이 {ANC_HOLE:g})"))
    # 15. 구멍 치수
    wl = wheel_local()
    hr = {"바퀴 굴대 구멍": (_hole_r(wl, (FW + HUB_TOP) / 2, (0, 0)), BORE_R), "바깥 벽 꼬치 구멍": (_hole_r(wl, FW / 2, (0, 0)), FRONT_HOLE_R),
          "손잡이 구멍": (hole_r, K.FIT_D / 2)}
    bp = bracket_solid().transform([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])     # (y, z, x) 로 돌려 x 를 높이로
    hr["굴대 끝 꼬치 구멍"] = (_hole_r(bp, PIN_TIP + 1.0, (AY, ZC)), K.FIT_D / 2)
    _ps = K.D.man_slice(bp, (XW + PIN_TIP + TIP_HOLE) / 2)
    _pp = [q for q in (list(_ps.geoms) if hasattr(_ps, "geoms") else [_ps]) if q.contains(Point(AY, ZC))][0]
    pin_r = math.sqrt(Polygon(_pp.exterior).area / math.pi)
    root_solid = K.D.man_slice(bp, XW - 1.0).contains(Point(AY, ZC))
    hr["받침 덩이 꼬치 구멍"] = (_hole_r(anchor_solid(), ANC_HOLE / 2, ANC_XY[0]), K.FIT_D / 2)
    ok15 = all(abs(a - b) < 0.06 for a, b in hr.values()) and abs(pin_r - PIN_R) < 0.05 and root_solid
    rows.append(K.row("구멍·굴대 치수(부품을 잘라 잼)", ok15, ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items())
                      + f", 굴대 지름 {2 * pin_r:.2f}, 굴대 뿌리 속 {'꽉 참' if root_solid else '비었음'}"))
    sk_in = sum(ovl(bracket_solid(), cyl(K.SKEWER_D / 2 - 0.05, 0.5, P_F - 0.5, x, y, 32)) for x, y in PEG_XY)
    rows.append(K.row("발 꼬치 구멍이 뒤판 구멍과 한 줄(꼬치를 넣어 봄)", sk_in < 0.01, f"꼬치(지름 {K.SKEWER_D - 0.1:g})와 발 겹침 {sk_in:.4f} 세제곱 mm"))
    # 16. 살 두께
    walls = {"바퀴 원판(창·구멍)": K.min_wall(K.D.man_slice(wl, 1.5)), "바퀴 바깥 벽": K.min_wall(K.D.man_slice(wl, FW / 2)),
             "허브": K.min_wall(K.D.man_slice(wl, T_B + 2.0)), "손잡이 돋을": K.min_wall(K.D.man_slice(wl, BITE - 1.0)),
             "받침 옆판": K.min_wall(K.D.man_slice(bp, XW + T_W / 2)), "굴대 끝": K.min_wall(K.D.man_slice(bp, PIN_TIP + 1.0)),
             "발": K.min_wall(K.D.man_slice(bracket_solid(), P_F / 2)), "받침 덩이": K.min_wall(K.D.man_slice(anchor_solid(), 4.0)),
             "받침 덩이 빈 곳 벽": K.min_wall(K.D.man_slice(anchor_solid(), (ZF - 3.0) / 2)),
             "톱니 끝(반지름 방향 폭)": R_OUT - R_IN, "막대 끝 날 폭": 2 * RHO, "발 두께": P_F}
    walls = {k: v for k, v in walls.items() if v is not None}
    rows.append(K.row("살 두께 2 mm 이상(휘는 판은 1.2 mm 이상)", min(walls.values()) >= K.MIN_WALL - 1e-6 and T_L >= 1.2,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + f", 휘는 판 {T_L:g}"))
    # 17. 출력
    rep, ok = [], True
    for p_ in PARTS:
        tm = K.to_mesh(p_["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > ARROW_DEP + 0.2)].sum())
        ok &= a < 40.0
        rep.append(f"{p_['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면)", ok,
                      "넓이(제곱 mm): " + ", ".join(rep) + f". 바퀴의 손잡이 구멍 바닥(지름 {K.FIT_D:g})이 들어 있어요(작은 구멍이라 건너 뽑혀요). 화살표 홈은 첫 층 위로 건너 뽑혀 빼고 셈"))
    wt = {p_["file"][4:-4]: _watertight(p_["make"]()) for p_ in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sz = []
    for p_ in PARTS:
        b = p_["make"]().bounding_box()
        sz.append((p_["file"][4:-4], max(b[3] - b[0], b[4] - b[1], b[5] - b[2]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z_) < 1e-6 for _, s_, z_ in sz), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sz) + " mm"))
    # 18. 뒤판 앞 깊이·높이
    wz = wheel_solid(0.0).bounding_box()
    ytop = max(wz[4], hand_solid(0.0).bounding_box()[4])
    rows.append(K.row("뒤판 앞 깊이·높이: 손잡이 꼬치 60 mm 이내, 막대·휘는 판은 뒤판 가까이, 모두 뒤판 위끝 아래", zmax <= 60.0 and ytop < K.BOARD_Y[1] and ZF <= 20.0,
                      f"손잡이 꼬치 앞끝 {zmax:.1f}, 바퀴 앞끝 {wz[5]:.1f}(원본 반지름 {R_OUT:g} 그대로이고, 손잡이가 뒤판 쪽을 돌 때 손가락 자리 13.2 mm 를 남기려면 축이 뒤판 앞 {ZC:g} 에 있어야 해서 60 을 넘어요. 높이 {wz[1]:.0f} 위라 바닥판에는 닿지 않음), 막대 부품 앞면 {ZF:g} mm. 바퀴 위끝 {wz[4]:.0f}(뒤판 위끝 {K.BOARD_Y[1]:g})"))
    # 19. 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    badc = [t_ for t_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "MPa", "뉴턴") if any(t_ in x for x in texts)]
    cut_ok = all(f"{s_['len']} mm {s_['count']}개" in GUIDE["steps"][0] for s_ in SKEWERS) and GUIDE["steps"][0].count(" mm ") == len(SKEWERS)
    push_ok = assemble_push() + TOL_PRINT <= PUSH_MM
    rows.append(K.row(f"학생 글: 기호·어려운 단위 없음, 꼬치 자르기 글이 꼬치 목록과 같음, 단계 5~9개, 「{PUSH_MM} mm 쯤 밀어」가 끼울 때 필요한 휨보다 큼", not badc and cut_ok and 5 <= len(GUIDE["steps"]) <= 9 and push_ok,
                      ("기호 없음" if not badc else f"있음: {badc}") + f", 자르기 글 {'일치' if cut_ok else '다름'}, 단계 {len(GUIDE['steps'])}개, 끼울 때 휨 {assemble_push():.1f} mm"))
    return rows


# ═════════════════ 그림 ═════════════════
B_FIG = -8.0                                 # 그림에 쓰는 바퀴 각(완만한 비탈 가운데쯤)


def front_proj(m):
    return K.D.man_project(m)


def top_proj(m):
    """위에서 본 그림자: 가로 = x, 세로 = 뒤판에서 앞으로(z)"""
    return K.D.man_project(m.rotate((-90, 0, 0)))


def draw_unrolled(f, ox, oy, sc, s_arr, h_arr, tip_poly, curve_s, curve_L, stroke, rise_pct):
    """펼친 톱니(위 칸)와 들림 곡선(아래 칸). glm 이 만든 함수를 조금 고쳐 옮김"""
    s, h = np.asarray(s_arr, float), np.asarray(h_arr, float)
    cs, cl = np.asarray(curve_s, float), np.asarray(curve_L, float)
    s0, s1 = float(s[0]), float(s[-1])
    f.at(ox, oy, sc)
    f.printed(Polygon([(s0, -4)] + list(zip(s, h)) + [(s1, -4)]))
    f.path(tip_poly, "#cbd5e1", "#334155", 1.0)
    f.line(s1 - 5, -7, s0 + 5, -7, "dim", False, True)
    f.text((s0 + s1) / 2, -12, "앞으로 돌리면 톱니가 왼쪽으로 지나가요(실제로는 아래로)", "s")
    f.text(s0, float(h.max()) + 12, "테 안쪽 반지름에서 톱니를 펼친 그림(위 = 막대 쪽)", "t", "start")
    f.at(ox, oy + 190, sc)
    cmin, cmax, send = float(cl.min()), float(cl.max()), float(cs[-1])
    f.line(0, 0, send + 4, 0, "dim", False, True)
    f.line(0, 0, 0, cmax + 4, "dim", False, True)
    f.polyline(list(zip(cs, cl)), "#b45309", 1.6)
    f.text(send + 5, -1, "돌린 거리", "s", "start")
    f.text(1, cmax + 5, "막대가 밀린 거리", "s", "start")
    f.polyline([(0, cmin), (send, cmin)], "#94a3b8", 1.0, "3 2")
    f.polyline([(0, cmax), (send, cmax)], "#94a3b8", 1.0, "3 2")
    f.line(send + 2, cmin, send + 2, cmax, "dim", True, True)
    f.text(send + 4, (cmin + cmax) / 2, f"행정 {stroke:.1f} mm", "s", "start")
    f.text(send * 0.4, cmax + 9, f"천천히 밀려남 {rise_pct:.0f} 퍼센트 · 빨리 돌아옴 {100 - rise_pct:.0f} 퍼센트", "s")


def plan_proj(m):
    """앞에서 본 모습(뚫린 곳은 비움) — 막대 부품처럼 판 사이가 빈 부품"""
    return K.D.man_plan(m)


def zy(g):
    """(y, z) 모양을 (z 가로, y 세로)로"""
    return affinity.affine_transform(g, [0, 1, 1, 0, 0, 0])


def draw_assembly():
    C = K.D.C
    b = B_FIG
    d = round(disp(b), 5)
    f = K.Fig(1120, 860)
    f.text(20, 28, f"{NO:03d} 톱니 모양 캠 바퀴 — 앞에서 본 모습(왼쪽), 위에서 본 모습(오른쪽 위), 톱니를 펼친 그림(오른쪽 아래)", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 파란 이름 = 꼬치를 꽂는 구멍. 막대 끝은 바퀴 뒤(뒤판 쪽)에 있어 앞에서는 점선으로 그렸어요", "s", "start", px=True)
    f.at(330, 790, 3.3)
    xa, ya, xb, yb = f.board(cols=("D", "P"), rows=(1, 15))
    f.path(box(xa - 6, 0, xb + 6, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    f.printed(plan_proj(rod_part(d)), 0.9)
    f.path(front_proj(bracket_solid()), "#fde3c4", "#b45309", 1.0, 0.95)
    f.printed(front_proj(wheel_solid(b)), 0.95)
    for h, (x, y) in zip(PEGS + ANC_PEGS, PEG_XY + ANC_XY):
        f.skewer_end(x, y, h, dy=-8.0)
    f.path(front_proj(mover_solid(d)), "none", "#334155", 1.2, 1.0, "3 2")
    f.path(front_proj(hand_solid(b)), "#c8a165", "#6b4f2a", 0.8)
    f.path(front_proj(statics()[2][1]), "#dbe3ec", "#64748b", 0.8)
    LX = 62.0
    f.label(XT + 0.5, AY + R_OUT - 3, LX, 176, "톱니 바퀴(오른쪽 옆면에 톱니 12개)", "start")
    f.label(-17, AY - 12, LX, 118, "받침(옆판 + 굴대)", "start")
    f.label(x_tip0() + d + 1, AY, LX, 150, "막대 끝(바퀴 뒤에서 톱니에 닿음)", "start")
    f.label(BL[1] + d * 0.5 + 0.6, 80, LX, 80, "휘는 판 두 장", "start")
    f.label(BL[1] + 6, ANC_Y[0] + 8, LX, 34, "받침 덩이", "start")
    f.label(FOOT_X[0] + 3, FOOT_Y[0] + 4, -84, 44.5, "받침 발", "end")
    f.label(XH - TIP_OUT + 3, AY + handle_xy(b)[0], -84, 104.5, "손잡이", "end")
    f.line(14 + d, AY + BAR_H + 2.5, 26 + d, AY + BAR_H + 2.5, "dim", True, True)
    f.text(20 + d, AY + BAR_H + 4.5, f"좌우로 {lift_stats()['stroke']:.1f} mm", "s")
    # 위에서 본 모습
    f.text(800, 80, "위에서 본 모습(아래 = 뒤판, 위 = 앞)", "t", "start", px=True)
    f.at(950, 300, 2.5)
    f.path(box(-75, -K.BOARD_T, 50, 0), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(top_proj(bracket_solid()), "#fde3c4", "#b45309", 1.0, 0.95)
    f.printed(top_proj(wheel_solid(b)), 0.9)
    f.printed(top_proj(mover_solid(d) + blades_solid(d)), 0.95)
    f.path(top_proj(hand_solid(b)), "#c8a165", "#6b4f2a", 0.8)
    f.path(top_proj(statics()[1][1]), "#d9b47a", "#6b4f2a", 0.6)
    f.path(top_proj(statics()[2][1]), "#dbe3ec", "#64748b", 0.8)
    f.label(XT, ZC + 20, 10, 80, "톱니(바퀴 오른쪽 옆면)", "start")
    f.label(x_tip0() + d + 1, ZC - R_IN - 3, -75, -12, "막대 끝이 테 뒤쪽 톱니에 닿음", "start")
    f.label(-16, ZC + 6, 10, 62, "받침 옆판·굴대", "start")
    # 펼친 톱니와 들림 곡선
    L = lift_table()[0]
    ss = np.linspace(-1.5 * PITCH, 1.5 * PITCH, 721)
    s_mm = np.radians(ss) * R_IN
    hh = H_FLOOR + tooth_h(np.radians(ss))
    tp = tip2d(0.0, 0.0)
    tip = Polygon([(y_, x_) for x_, y_ in tp.exterior.coords]).intersection(box(-RHO - 0.1, 0.0, RHO + 0.1, 8.0))
    bb_ = np.radians(np.linspace(0, 2 * PITCH, 2 * N_TAB + 1)) * R_IN
    LL = np.concatenate([L[:-1]] * 2 + [L[-1:]])
    draw_unrolled(f, 880, 470, 5.6, s_mm, hh, affinity.translate(tip, 0.0, float(L[0])), bb_, LL, lift_stats()["stroke"], lift_stats()["rise_frac"] * 100)
    K.notes(f, 830, [f"● 손잡이가 위에 있을 때 뒤판 쪽으로 밀어 돌리면 막대가 한 바퀴에 12번 좌우로 오가요(한 번에 {lift_stats()['stroke']:.1f} mm). 거꾸로는 가파른 면을 밀어 올려야 해서 아주 뻑뻑하거나 멈춰요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 톱니 모양 캠 바퀴 조립 그림")


def draw_parts():
    C = K.D.C
    g = K.Fig(1120, 880)
    g.text(20, 28, f"{NO:03d} 톱니 모양 캠 바퀴 — 뽑을 부품 3가지와 치수(mm)", "h", "start", px=True)
    wl = wheel_local()
    g.text(40, 70, "톱니 바퀴(톱니 쪽 면, 진한 곳이 톱니 꼭대기)", "t", "start", px=True)
    g.at(200, 260, 4.0)
    g.printed(affinity.scale(K.D.man_plan(wl), -1, 1, origin=(0, 0)), 1.0)
    sec = K.D.man_slice(wl, T_B + H_FLOOR + 3.5).intersection(Point(0, 0).buffer(R_OUT + 1).difference(Point(0, 0).buffer(R_IN - 0.5)))
    g.path(affinity.scale(sec, -1, 1, origin=(0, 0)), "#c2410c", C["part_s"], 0.5, 0.9)
    g.dimension(-R_OUT, -R_OUT - 4, R_OUT, -R_OUT - 4, f"지름 {2 * R_OUT:g}", (0, 14))
    g.text(0, R_OUT + 4, f"톱니 12개, 테 반지름 {R_IN:g} ~ {R_OUT:g}", "s")
    g.text(400, 70, "톱니 바퀴 옆모습(왼쪽 손잡이 쪽, 오른쪽 톱니)", "t", "start", px=True)
    g.at(560, 260, 4.0)
    g.printed(K.D.man_project(wl.transform([[0, 0, 1, -HUB_TOP / 2], [1, 0, 0, 0], [0, 1, 0, 0]])), 1.0)   # 가로 = 축(왼쪽 손잡이 쪽 면), 세로 = 지름
    g.dimension(-HUB_TOP / 2, -R_OUT - 4, HUB_TOP / 2, -R_OUT - 4, f"허브까지 {HUB_TOP:g}", (0, 14))
    g.text(T_B + H_FLOOR + H_T / 2 - HUB_TOP / 2, R_OUT + 4, f"톱니 높이 {H_T:g}", "s")
    g.text(820, 70, "받침(앞모습)", "t", "start", px=True)
    g.at(960, 262, 2.2)
    cx_, cy_ = (FOOT_X[0] + FOOT_X[1]) / 2, (FOOT_Y[0] + AY) / 2
    g.printed(affinity.translate(front_proj(bracket_solid()), -cx_, -cy_), 1.0)
    for x, y in PEG_XY:
        g.path(Point(x - cx_, y - cy_).buffer(K.FIT_D / 2), "#ffffff", C["part_s"], 0.8)
    g.text(0, FOOT_Y[0] - cy_ - 10, f"굴대 지름 {2 * PIN_R:g}, 옆판 두께 {T_W:g}", "s")
    g.text(800, 440, "받침 옆판(오른쪽에서 본 모습, 왼쪽 = 뒤판)", "t", "start", px=True)
    g.at(860, 700, 1.9)
    g.printed(affinity.translate(zy(web2d()), 0, -FOOT_Y[0]), 1.0)
    g.label(NOTCH[2] / 2, (NOTCH[0] + NOTCH[1]) / 2 - FOOT_Y[0], 60, 90, "막대가 지나가는 홈", "start")
    g.text(ZC, AY - FOOT_Y[0] + WEB_R + 5, "굴대 자리", "s")
    g.text(40, 440, "막대 부품(앞모습, 휘는 판이 곧은 뽑은 모양)", "t", "start", px=True)
    g.at(420, 830, 2.3)
    g.printed(plan_proj(rod_part(0.0)), 1.0)
    for x, y in ANC_XY:
        g.path(Point(x, y).buffer(K.FIT_D / 2), "#ffffff", C["part_s"], 0.8)
    g.dimension(BL[1] + 6, ANC_Y[1], BL[1] + 6, AY - BAR_H, f"휘는 판 {L_BLADE:g}", (30, 0))
    g.text(BL[0] - 4, 80, f"두께 {T_L:g}, 폭 {B_W:g}", "s", "end")
    g.label(x_tip0() + 1, AY + Y_OFF + 1, x_tip0() - 10, AY + 16, f"막대 끝(둥근 날, 반지름 {RHO:g})", "start")
    lines = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): " + ", ".join(f"{s_['len']} mm {s_['count']}개" for s_ in SKEWERS) + f"   멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 — 굴대 끝 꼬치",
             "뽑을 부품: 톱니 바퀴 1, 받침 1, 막대 부품 1(살 것 없음)"]
    K.notes(g, 852, lines, x=20)
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 톱니 모양 캠 바퀴 부품 그림")


STEP_COLS, STEP_ROWS = ("D", "P"), (1, 15)


def draw_steps():
    b = 0.0
    d = round(disp(b), 5)
    dp = round(assemble_push(), 5)
    rod = plan_proj(rod_part(d))
    rod_p = plan_proj(rod_part(dp))
    rod0 = plan_proj(rod_part(0.0))
    br = front_proj(bracket_solid())
    wh = front_proj(wheel_solid(b))
    hand = front_proj(hand_solid(b))
    ring = front_proj(statics()[2][1])
    csk = front_proj(statics()[1][1])
    T = GUIDE["steps"]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[rod0], sk=list(ANC_PEGS)),
        dict(cap=T[2], new=[br], old=[rod0], sk=list(PEGS), sk_old=list(ANC_PEGS)),
        dict(cap=T[3], new=[wh], old=[br, rod_p], sk_old=list(PEGS + ANC_PEGS), arrows=[(x_tip0() - 4, AY + 12, x_tip0() + 6, AY + 12), (XH - 30, AY, XH - 8, AY)]),
        dict(cap=T[4], new=[csk, ring], old=[br, rod, wh], sk_old=list(PEGS + ANC_PEGS)),
        dict(cap=T[5], new=[hand], old=[br, rod, wh, csk, ring], sk_old=list(PEGS + ANC_PEGS)),
        dict(cap=T[6], old=[br, rod, wh, csk, ring, hand], sk_old=list(PEGS + ANC_PEGS),
             arrows=[(14.0, AY + BAR_H + 3, 26.0, AY + BAR_H + 3)], spin=[((XH + XV) / 2 - 6, AY, 14, 60, 300)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 톱니 모양 캠 바퀴 — 만드는 순서", steps, cols=STEP_COLS, rows=STEP_ROWS, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요(막대는 바퀴 뒤에 있어요)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    st = {nm: m for nm, m in statics()}
    b = 0.0
    d = round(disp(b), 5)
    return dict(
        turn=0,
        view=dict(az=38, el=20, zoom=1.0),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="print", file="136-rod.stl", solid=rod_part(0.0))]    # 끼우기 전: 휘는 판이 곧은 뽑은 모양
                 + [dict(kind="skewer", len=SK_P[0], at=h, solid=st[f"{h} 꼬치"]) for h in ANC_PEGS]),
            dict(text=T[2], add=[dict(kind="print", file="136-bracket.stl", solid=st["받침"])]
                 + [dict(kind="skewer", len=SK_P[0], at=h, solid=st[f"{h} 꼬치"]) for h in PEGS]),
            dict(text=T[3], add=[dict(kind="print", file="136-wheel.stl", solid=wheel_solid(b))]),
            dict(text=T[4], add=[dict(kind="skewer", len=SK_C, at="굴대 끝", solid=st["굴대 끝 꼬치"]), dict(kind="ring", t=2, solid=st["굴대 끝 고리"])]),
            dict(text=T[5], add=[dict(kind="skewer", len=HAND_LEN, at="손잡이", solid=hand_solid(b))]),
            dict(text=T[6], add=[]),
        ])
