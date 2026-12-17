# 107 홈 캠으로 만드는 왕복(물결 홈) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m107.ts(kit/k107.ts), 설계표 docs/mm507-sheets/107.md 를 따라 만듦.
# 가로축 원통(홈 캠) 둘레에 물결 모양 홈이 한 바퀴에 6번 굽이친다. 막대 밑 롤러가 맨 위의 홈에 들어가 있어,
# 원통이 한 바퀴 돌면 막대가 좌우로 6번 오간다(원문 "uniform reciprocating rectilinear motion": 물결의 곧은 비탈 = 등속).
#   · 원통 왼쪽 쪽(drum-a) = 왼쪽 판(돌기 구멍 여섯) + 아래(왼쪽) 홈 벽 테 + 육각 기둥(가운데) + 크랭크 육각 끝이 들어가는 육각 구멍.
#   · 원통 오른쪽 쪽(drum-b) = 홈 바닥 통(왼쪽 끝 돌기 여섯) + 위(오른쪽) 홈 벽 테 + 오른쪽 판 + 육각 구멍 통.
#     두 쪽은 홈 바닥 통 끝의 돌기 여섯 개가 왼쪽 판 구멍에 물려(반지름 31, 틈 0.15) 함께 돈다. 물결 한 주기 = 60° = 돌기 한 칸이라 여섯 자리 어디로 끼워도 두 벽이 맞는다.
#     가운데 육각은 두 쪽의 가운데를 맞출 뿐(틈이 커서 돌리는 힘은 돌기가 받는다).
#   · 받침틀(frame) = 두 옆판(막대 창, 축 구멍, 원통 쪽 볼록한 통) + 위 다리(뒤판에 꼬치 둘로 붙음), 한 몸. 두 볼록한 통이 원통 두 쪽을 양쪽에서 잡아 벌어지지 않게 한다.
#   · 크랭크 = 팔(손잡이 꼬치 구멍) + 긴 통(오른쪽 옆판 구멍 속에서 돎) + 육각 끝(원통 육각 구멍에 물림).
#   · 축 꼬치 = 크랭크 팔 ~ 원통 ~ 왼쪽 옆판을 꿰고 왼쪽 끝에 고리(4 mm). 꼬치는 크랭크·원통과 함께 돈다.
#   · 막대 = 가운데(핀 꼬치 구멍) + 양 끝의 키 큰 다리(옆판 창 속을 미끄러짐, 다리 밑은 창 밑의 V 홈에 얹힘). 핀 꼬치 끝에 롤러가 끼워져 홈 속에서 구른다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0). 원통 로컬 (u, v, w): w = 축(조립 x), u·v = 단면(각도 θ 는 u 에서 v 쪽).
# 원통을 α 돌린 조립 = X = w, Y = YC + u cos α − v sin α, Z = ZA + u sin α + v cos α. 맨 위(롤러 자리)는 로컬 θ = −α.
# α 가 늘면 원통 윗면이 앞으로 넘어와요(설계표의 돌리는 방향).
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 107
NAME = "홈 캠으로 만드는 왕복(물결 홈)"
MODEL = "m107"

DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 모델 치수(× 50) ═════════════════
MODEL_R = 0.48 * 50              # 원통 반지름 24
MODEL_AMP = 0.10 * 50            # 물결 진폭 ±5(행정 10)
MODEL_WAVES = 6
MODEL_ROUND = 0.5
MODEL_YC = 1.5 * 50              # 축 높이 75
MODEL_ZA = 29.0                  # 축 깊이(뒤판 앞)
MODEL_PHI = 46.7                 # 설계표의 가장 가파른 압력각

# ═════════════════ 원통(홈 캠) ═════════════════
YC, ZA = 80.0, 39.0              # 축 높이·깊이(손잡이 손가락 자리 때문에 ZA 39, 높이는 구멍 줄 7)
R_OUT = 35.5                     # 원통 반지름(모델 24) — 뒤판과 3.5 mm
DEPTH = 3.5                      # 홈 깊이
RF = R_OUT - DEPTH               # 홈 바닥 반지름 32
RI = RF - 2.8                    # 홈 바닥 통 안쪽 반지름
N_W = MODEL_WAVES                # 한 바퀴의 물결 수 6
RND = MODEL_ROUND                # 꼭대기 둥글림 50 %(반주기 가운데 절반은 곧은 비탈 = 등속)
A_W = 3.9                        # 물결 진폭(행정 약 7.2, 모델 ±5 → 비탈을 눕혀 끼임을 막음)
PH = 0.0
R_ROL = 6.0                      # 롤러 반지름
CLR = 0.3                        # 롤러와 홈 벽 틈(한쪽)
WH = R_ROL + CLR                 # 홈 반폭(홈 가운데 선에서 수직으로)
ROL_H = 5.5                      # 롤러 높이(홈 깊이 + 2)
HL, TW = 13.5, 2.5               # 원통 반 길이, 끝 판 두께
TUBE_W0 = -HL + TW + 0.05        # 홈 바닥 통 왼쪽 끝(왼쪽 쪽 판 위 0.05)
CORE_AF, HEX_CLR = 15.0, 0.2     # 육각 기둥(마주 보는 변 사이), 육각 틈(한쪽) — 가운데 맞춤만
BORE_AF = CORE_AF + 2 * HEX_CLR
SOCK_AF, NOSE_AF, SOCK_DEP = 10.4, 10.0, 8.0
HUB_B_R, HUB_B_W0 = 11.5, -7.0   # 오른쪽 쪽의 육각 구멍 통
LH_R, LH_RC = 5.5, 19.5          # 판의 덜어 낸 구멍(반지름, 자리)
TAB_N, TAB_DEG, TAB_CLR, TAB_L = 6, 11.0, 0.15, 2.2   # 두 쪽을 물리는 돌기(개수, 폭 각, 틈 한쪽, 길이)
TAB_R0, TAB_R1 = RI + 0.2, RF - 0.2   # 돌기 안·바깥 반지름(통 면과 겹치지 않게 0.2 안쪽)
TAB_R = (TAB_R0 + TAB_R1) / 2

# ═════════════════ 받침틀 ═════════════════
CI, CT = 23.0, 6.0               # 옆판 안쪽 면 |x|, 두께
CO = CI + CT
BOSS_R, BOSS_GAP = 11.0, 0.2
BOSS_X = HL + BOSS_GAP           # 볼록한 통 안쪽 면 |x| = 13.7
JOUR_D = 13.6                    # 크랭크 통 지름
BORE_J = JOUR_D + 0.4            # 오른쪽 옆판 구멍(한쪽 0.2)
CH_Z1 = 50.0
CH_Y0 = YC - BOSS_R - 3.0
BR_Y0, BR_Z1 = 114.0, 17.0       # 위 다리(옆판 둘을 잇는 곳) 아랫면 높이, 앞면
SK_FIX = 20
FIX_D = SK_FIX - K.BOARD_T       # 고정 꼬치 앞 끝 z = 14
FIX_PTS = ((-10.0, 130.0), (10.0, 130.0))
FIX_H = tuple(K.name_of(*p) for p in FIX_PTS)

# ═════════════════ 막대 ═════════════════
BAR_W, BAR_CLR = 10.0, 0.3
VH = BAR_W / 2                   # 다리 밑 V 의 높이(45도)
YLB = 109.5                      # 다리 옆면 아래 끝(그 밑은 45도 V)
YMB = YC + R_OUT + ROL_H + 0.5   # 가운데 아랫면 121.5(롤러를 원통 위로 밀어 넣을 틈)
SK_PIN = 25
YT = YC + RF + 0.5 + SK_PIN      # 막대 윗면 137.5(핀 꼬치 끝이 홈 바닥 위 0.5)
X_STEP, X_END = 18.6, 36.0       # 다리가 시작하는 곳, 막대 끝
WIN_Z0, WIN_Z1 = ZA - BAR_W / 2 - BAR_CLR, ZA + BAR_W / 2 + BAR_CLR
WIN_VY = YLB - VH - 0.03         # 창 밑 V 꼭짓점(다리 V 가 0.03 위에 얹힘)
WIN_Y0 = WIN_VY + (WIN_Z1 - WIN_Z0) / 2   # 창 옆벽 아래 끝
WIN_Y1 = YT + 2 * BAR_CLR
CH_Y1 = WIN_Y1 + 3.0
PIN_Y0 = YT - SK_PIN             # 핀 꼬치 아래 끝(홈 바닥 위 0.5)
ROL_Y0 = YC + RF + 0.02          # 롤러가 홈 바닥에 얹힘

# ═════════════════ 크랭크·꼬치 ═════════════════
SLV_X0 = HL + 0.6
CR_X0 = CO + 0.5                 # 크랭크 팔 안쪽 면(옆판과 0.5 띄움)
ARM_T = 8.0
CR_X1 = CR_X0 + ARM_T
NOSE_X0 = SLV_X0 - SOCK_DEP
R_H = 18.0                       # 손잡이 꼬치 구멍이 축에서
HB_R, HUB_R = 5.5, 9.0
SK_H = 40
H_X1 = CR_X0 + SK_H              # 손잡이 꼬치 바깥 끝
FINGER_R, FINGER_L = 8.0, 15.0
SK_AX = 75
AX_X1 = CR_X1                    # 축 꼬치 오른쪽 끝(크랭크 바깥 면과 맞음)
AX_X0 = AX_X1 - SK_AX
RING_T = 4
RING_X1 = -CO - 0.2
RING_X0 = RING_X1 - RING_T

MU_LIST = (0.3, 0.5)
LOCK_MU_MIN = 0.77               # 0.5 의 1.4 배(0.7) 에 1.1 배 여유
RHO_PLA, FILL = 1.24e-3, 0.55
G_ACC = 9.81e-3
PUSH_N = 10.0
SIG_BAMBOO = 35.0                # 대나무 꼬치 굽힘 기준(081·086·102 와 같음)
E_PLA = 2500.0                   # 출력 PLA 굳기(옆판 휨 어림)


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


def cyl_y(x, z, y0, y1, r, seg=64):
    return tf(mf.Manifold.cylinder(y1 - y0, r, r, seg), [[1, 0, 0, x], [0, 0, 1, y0], [0, -1, 0, z]])


def cyl_x(y, z, x0, x1, r, seg=64):
    return tf(mf.Manifold.cylinder(x1 - x0, r, r, seg), [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def prism_x(shape_yz, x0, x1):
    """(y, z) 평면 모양을 가로(x)로 밀어 낸 기둥"""
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def prism_y(shape_xz, y0, y1):
    s = affinity.scale(shape_xz, 1, -1, origin=(0, 0))
    return tf(K.prism(s, y0, y1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])


def teardrop_flat(cx, cy, r):
    """+y 쪽(뽑을 때 위)이 45° 로 좁아지다 평평하게 끝나는 구멍(074·095 와 같음)"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


def teardrop_pt(c0, c1, r, ang, n=96):
    """원 + 45° 로 뾰족하게 끝나는 삼각(평평한 끝 없음). ang = 뾰족한 쪽 방향(도, 평면의 첫 축에서)"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, n), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g, ang - 90.0, origin=(0, 0)), c0, c1)


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def drum_rows(a_deg):
    a = a_deg * DEG
    c, s = math.cos(a), math.sin(a)
    return [[0, 0, 1, 0], [c, -s, 0, YC], [s, c, 0, ZA]]


def inv_rows(a_deg):
    a = a_deg * DEG
    c, s = math.cos(a), math.sin(a)
    return [[0, c, s, -YC * c - ZA * s], [0, -s, c, YC * s - ZA * c], [1, 0, 0, 0]]


# ═════════════════ 물결 홈(둥근 삼각파 — 설계표 roundTri) ═════════════════
def _rt(p):
    p = np.asarray(p, float)
    q0 = p - np.floor(p)
    sgn = np.where(q0 < 0.5, 1.0, -1.0)
    q = np.where(q0 < 0.5, q0, q0 - 0.5)
    w = RND / 4
    s = 2 / (0.5 - w)
    v = np.where(q < w, -1 + (s / (2 * w)) * q * q, np.where(q <= 0.5 - w, -1 + s * w / 2 + s * (q - w), 1 - (s / (2 * w)) * (0.5 - q) ** 2))
    dv = np.where(q < w, (s / w) * q, np.where(q <= 0.5 - w, s, (s / w) * (0.5 - q)))
    return sgn * v, sgn * dv


def xc(th):
    """홈 가운데 선의 축 방향 자리(mm)와 각도(라디안)당 기울기"""
    v, dv = _rt(N_W * np.asarray(th, float) / TAU + PH)
    return A_W * v, A_W * dv * N_W / TAU


NTH = 1440
TH = np.arange(NTH) * TAU / NTH
RL_A = np.linspace(RF + 0.15, R_OUT, 9)                     # 왼쪽 쪽 홈 벽 테의 반지름 층
RL_B = np.linspace(RF, R_OUT, 9)  # 오른쪽 쪽(첫 층은 홈 바닥 통 속)


def _walls(r, M=8192):
    """반지름 r 의 원통 면을 펼친 평면에서 홈 가운데 선을 수직으로 WH 만큼 띄운 두 벽(롤러가 지나는 자리의 껍질)"""
    t = np.arange(M) * TAU / M
    x, dxdt = xc(t)
    m = dxdt / r
    nrm = np.sqrt(1 + m * m)
    out = {}
    for side, sg in (("lo", -1.0), ("hi", 1.0)):
        s = r * t - sg * WH * m / nrm
        xq = x + sg * WH / nrm
        thq = s / r
        mono = float(np.min(np.diff(np.concatenate([thq, [thq[0] + TAU]]))))
        out[side] = (np.interp(TH, thq, xq, period=TAU), mono * M / TAU)
    return out


@lru_cache(None)
def tables():
    lo = [_walls(r)["lo"] for r in RL_A]
    hi = [_walls(r)["hi"] for r in RL_B]
    return (np.array([a for a, _ in lo]), np.array([a for a, _ in hi]),
            min(b for _, b in lo + hi))


def _wall_at(tab, rl, th, r):
    f = np.mod(th, TAU) / TAU * NTH
    fl = np.floor(f)
    i0 = fl.astype(int) % NTH
    i1 = (i0 + 1) % NTH
    a = f - fl
    k = np.clip(np.searchsorted(rl, r) - 1, 0, len(rl) - 2)
    b = np.clip((r - rl[k]) / (rl[k + 1] - rl[k]), 0.0, 1.0)
    v0 = tab[k, i0] * (1 - a) + tab[k, i1] * a
    v1 = tab[k + 1, i0] * (1 - a) + tab[k + 1, i1] * a
    return v0 * (1 - b) + v1 * b


def _band(profiles):
    """각도마다 (r, w) 단면(반시계) 목록을 한 바퀴 이어 붙인 닫힌 입체"""
    P = np.asarray(profiles, float)          # (NTH, m, 2)
    n, m, _ = P.shape
    c, s = np.cos(TH)[:, None], np.sin(TH)[:, None]
    V = np.stack([P[:, :, 0] * c, P[:, :, 0] * s, P[:, :, 1]], axis=2).reshape(-1, 3)
    i = np.arange(n)[:, None]
    j = np.arange(m)[None, :]
    a = i * m + j
    b = i * m + (j + 1) % m
    cc = ((i + 1) % n) * m + (j + 1) % m
    d = ((i + 1) % n) * m + j
    F = np.concatenate([np.stack([a, b, cc], -1).reshape(-1, 3), np.stack([a, cc, d], -1).reshape(-1, 3)])
    v0, v1, v2 = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    if np.einsum("ij,ij->i", v0, np.cross(v1, v2)).sum() < 0:
        F = F[:, ::-1]
    return mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=np.ascontiguousarray(F, dtype=np.uint32)))


def _web_holes():
    return unary_union([circ(LH_R, 48, LH_RC * math.cos((30 + 60 * k) * DEG), LH_RC * math.sin((30 + 60 * k) * DEG)) for k in range(6)])


def _sector(r0, r1, a0, a1, n=24):
    ts = np.linspace(a0, a1, n) * DEG
    return Polygon([(r1 * math.cos(t), r1 * math.sin(t)) for t in ts] + [(r0 * math.cos(t), r0 * math.sin(t)) for t in ts[::-1]])


def tabs_shape(rot_deg=0.0):
    """오른쪽 쪽 홈 바닥 통 끝의 돌기 여섯(통 두께 그대로, 폭 각 TAB_DEG)"""
    return unary_union([_sector(TAB_R0, TAB_R1, 60 * k + rot_deg - TAB_DEG / 2, 60 * k + rot_deg + TAB_DEG / 2) for k in range(TAB_N)])


def notches_shape():
    """왼쪽 쪽 판의 돌기 구멍(돌기 둘레 TAB_CLR)"""
    return tabs_shape().buffer(TAB_CLR, 16)


@lru_cache(None)
def drum_a_local():
    tlo, _, _ = tables()
    prof = [[(RL_A[0], -HL - 0.5), (RL_A[-1], -HL - 0.5)] + [(RL_A[k], tlo[k, i]) for k in range(len(RL_A) - 1, -1, -1)] for i in range(NTH)]
    rim = _band(prof)
    web = K.prism(circ(RF + 1.0, 360).difference(_web_holes()).difference(notches_shape()), -HL - 0.5, -HL + TW)
    core = K.prism(K.hex_shape(0, 0, CORE_AF), -HL - 0.5, HL)
    m = (rim + web + core) ^ K.prism(box(-R_OUT - 1, -R_OUT - 1, R_OUT + 1, R_OUT + 1), -HL, HL + 1)   # 바닥면을 한 평면으로 자름
    m = m - K.prism(notches_shape(), -HL - 1, -HL + TW + 0.01)
    m = m - K.prism(K.hex_shape(0, 0, SOCK_AF), HL - SOCK_DEP, HL + 1.0)
    m = m - cyl_z(0, 0, -HL - 1, HL + 1, K.FIT_D / 2)
    return m


@lru_cache(None)
def drum_b_local(tab_rot=0.0):
    _, thi, _ = tables()
    # 홈 바닥 통과 오른쪽 홈 벽 테를 각도마다 한 단면으로(통 안쪽 → 통 왼쪽 끝 → 홈 바닥 → 벽 → 겉면 → 오른쪽 끝)
    prof = [[(RI, TUBE_W0), (RF, TUBE_W0)] + [(RL_B[k], thi[k, i]) for k in range(len(RL_B))] + [(R_OUT, HL + 0.5), (RI, HL + 0.5)] for i in range(NTH)]
    tube = _band(prof)
    web = K.prism(circ(RI + 1.0, 360).difference(K.hex_shape(0, 0, BORE_AF)).difference(_web_holes()), HL - TW, HL + 0.5)
    hub = K.prism(circ(HUB_B_R, 96).difference(K.hex_shape(0, 0, BORE_AF)), HUB_B_W0, HL + 0.5)
    tabs = K.prism(tabs_shape(tab_rot), TUBE_W0 - TAB_L, TUBE_W0 + 0.3)
    return (tube + web + hub + tabs) ^ K.prism(box(-R_OUT - 1, -R_OUT - 1, R_OUT + 1, R_OUT + 1), -HL - 1, HL)


def drum_a_print():
    return tf(drum_a_local(), [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, HL]])


def drum_b_print():
    return tf(drum_b_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, HL]])


def drum_a(a):
    return tf(drum_a_local(), drum_rows(a))


def drum_b(a):
    return tf(drum_b_local(), drum_rows(a))


# ═════════════════ 크랭크 ═════════════════
@lru_cache(None)
def crank_local():
    arm = unary_union([circ(HUB_R, 96), K.stadium((0, 0), (R_H, 0), 2 * HB_R), circ(HB_R, 64, R_H, 0)])
    m = K.prism(arm, CR_X0, CR_X1)
    m = m + cyl_z(0, 0, SLV_X0, CR_X0 + 0.5, JOUR_D / 2, 128)
    m = m + K.prism(K.hex_shape(0, 0, NOSE_AF), NOSE_X0, SLV_X0 + 0.5)
    m = m - cyl_z(0, 0, NOSE_X0 - 1, CR_X0, K.TURN_D / 2)
    m = m - cyl_z(0, 0, CR_X0 - 0.01, CR_X1 + 1, K.FIT_D / 2)
    m = m - cyl_z(R_H, 0, CR_X0 - 1, CR_X1 + 1, K.FIT_D / 2)
    return m


def crank_print():
    return tf(crank_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CR_X1]])


def crank(a):
    return tf(crank_local(), drum_rows(a))


def handle(a, dw=0.0):
    return tf(cyl_z(R_H, 0, CR_X0 + dw, H_X1 + dw, K.SKEWER_D / 2, 32), drum_rows(a))


def finger(a):
    return tf(cyl_z(R_H, 0, H_X1 - FINGER_L, H_X1, FINGER_R, 48), drum_rows(a))


# ═════════════════ 받침틀(한 몸) ═════════════════
def window_yz():
    """옆판의 막대 창((y, z) 평면): 곧은 옆벽 + 밑은 45도 V(뒤집어 뽑을 때 천장이 뾰족)"""
    rect = box(WIN_Y0, WIN_Z0, WIN_Y1, WIN_Z1)
    v = Polygon([(WIN_Y0 + 0.01, WIN_Z0), (WIN_VY, ZA), (WIN_Y0 + 0.01, WIN_Z1)])
    return unary_union([rect, v])


def bore_yz(side):
    r = BORE_J / 2 if side > 0 else K.TURN_D / 2
    return teardrop_pt(YC, ZA, r, 180.0)                    # 뾰족한 쪽 = 아래(뽑을 때 위)


def light_yz():
    """옆판 아래쪽의 덜어 낸 마름모(45도 면만)"""
    return Polygon([(88 - 8, 12), (88, 4), (88 + 8, 12), (88, 20)])


@lru_cache(None)
def frame():
    parts = []
    for side in (-1, 1):
        sh = box(CH_Y0, 0.0, CH_Y1, CH_Z1).difference(window_yz()).difference(bore_yz(side)).difference(light_yz())
        x0, x1 = (CI, CO) if side > 0 else (-CO, -CI)
        parts.append(prism_x(sh, x0, x1))
        boss = teardrop_pt(YC, ZA, BOSS_R, 0.0).difference(bore_yz(side))          # 뾰족한 쪽 = 위(뽑을 때 아래를 받침)
        b0, b1 = (BOSS_X, CI + 0.5) if side > 0 else (-CI - 0.5, -BOSS_X)
        parts.append(prism_x(boss, b0, b1))
    m = parts[0] + parts[1] + parts[2] + parts[3]
    m = m + bx(-CI - 0.5, CI + 0.5, BR_Y0, CH_Y1, 0.0, BR_Z1)
    for hx, hy in FIX_PTS:
        td = teardrop_pt(hx, hy, K.FIT_D / 2, 270.0, 48)                           # 뾰족한 쪽 = 아래(뽑을 때 위)
        m = m - K.prism(td, -1.0, FIX_D + 0.5)
    return m


def frame_print():
    """윗면을 바닥에 대고 뒤집어 뽑음: 뽑는 높이 = CH_Y1 − y"""
    return tf(frame(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, CH_Y1]])


# ═════════════════ 막대·롤러·핀 ═════════════════
def leg_yz():
    rect = box(YLB, ZA - BAR_W / 2, YT, ZA + BAR_W / 2)
    v = Polygon([(YLB + 0.01, ZA - BAR_W / 2), (YLB - VH, ZA), (YLB + 0.01, ZA + BAR_W / 2)])
    return unary_union([rect, v])


@lru_cache(None)
def bar_local():
    """핀 꼬치 자리 x = 0"""
    m = bx(-X_STEP, X_STEP, YMB, YT, ZA - BAR_W / 2, ZA + BAR_W / 2)
    m = m + prism_x(leg_yz(), X_STEP - 0.2, X_END)
    m = m + prism_x(leg_yz(), -X_END, -X_STEP + 0.2)
    m = m - prism_y(teardrop_flat(0.0, ZA, K.FIT_D / 2), YMB - 1, YT + 1)
    for s in (-1, 1):
        m = m - K.prism(box(min(7.0 * s, (X_STEP - 3.5) * s), YMB + 3.0, max(7.0 * s, (X_STEP - 3.5) * s), YT - 3.0), ZA - 6, ZA + 6)
        m = m - K.prism(box(min((X_STEP + 3.0) * s, (X_END - 3.0) * s), LEG_HOLE_Y0, max((X_STEP + 3.0) * s, (X_END - 3.0) * s), YT - 3.0), ZA - 6, ZA + 6)
    return m


LEG_HOLE_Y0 = 119.0               # 다리 덜어 낸 구멍 아래 끝(그 밑 옆면이 창 옆벽에 닿음)


def bar_print():
    return bar_local().translate((0.0, -(YLB - VH), -(ZA - BAR_W / 2)))


def bar_asm(xp, dz=0.0):
    return bar_local().translate((xp, 0.0, dz))


@lru_cache(None)
def roller_local():
    return cyl_z(0, 0, 0, ROL_H, R_ROL, 96) - cyl_z(0, 0, -1, ROL_H + 1, K.TURN_D / 2, 48)


def roller_print():
    return roller_local()


def roller_asm(xp, dz=0.0, dy=0.0):
    return tf(roller_local(), [[1, 0, 0, xp], [0, 0, 1, ROL_Y0 + dy], [0, -1, 0, ZA + dz]])


def pin_asm(xp, dz=0.0, dy=0.0):
    return cyl_y(xp, ZA + dz, PIN_Y0 + dy, YT + dy, K.SKEWER_D / 2, 32)


def axle(dx=0.0):
    return cyl_x(YC, ZA, AX_X0 + dx, AX_X1 + dx, K.SKEWER_D / 2, 32)


def ring_l(dx=0.0):
    return cyl_x(YC, ZA, RING_X0 + dx, RING_X1 + dx, K.RING_OD / 2, 64) - cyl_x(YC, ZA, RING_X0 - 1 + dx, RING_X1 + 1 + dx, K.RING_D / 2, 48)


def fix_skewer(x, y, dz=0.0):
    return cyl_z(x, y, -K.BOARD_T + dz, -K.BOARD_T + SK_FIX + dz, K.SKEWER_D / 2, 32)


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for hx, hy in FIX_PTS:
        board = board - cyl_z(hx, hy, -7, 1, K.FIT_D / 2)
    d = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), frame=frame())
    for (hx, hy), nm in zip(FIX_PTS, FIX_H):
        d["sk" + nm] = fix_skewer(hx, hy)
    return d


# ═════════════════ 움직임: 홈 속 롤러가 있을 수 있는 자리 ═════════════════
ZS = np.linspace(-R_ROL, R_ROL, 41)


def intervals(alphas, dz=0.0, da_b=0.0, sep_a=0.0, sep_b=0.0):
    """원통 각 α(도)마다 롤러(가운데 z = ZA + dz)가 두 홈 벽에 닿지 않고 있을 수 있는 x 범위(lo, hi).
    da_b: 오른쪽 쪽이 왼쪽 쪽에 대해 더 돌아간 각(도), sep_a·sep_b: 두 쪽이 축 방향으로 벌어진 거리"""
    tlo, thi, _ = tables()
    al = np.atleast_1d(np.asarray(alphas, float))[:, None, None] * DEG
    YS = np.linspace(RF + 0.02, R_OUT, 9)
    Zr, Yr = np.meshgrid(ZS, YS)
    zz = Zr + dz
    r = np.hypot(Yr, zz)[None]
    th = np.arctan2(zz, Yr)[None] - al
    c = np.sqrt(np.maximum(R_ROL ** 2 - Zr ** 2, 0.0))[None]
    r = np.broadcast_to(r, th.shape)
    c = np.broadcast_to(c, th.shape)
    xa = _wall_at(tlo, RL_A, th, r) + c - sep_a
    xb = _wall_at(thi, RL_B, th - da_b * DEG, r) - c + sep_b
    xa = np.where((r >= RL_A[0]) & (r <= R_OUT), xa, -1e9)
    xb = np.where((r >= RF) & (r <= R_OUT), xb, 1e9)
    return xa.reshape(len(al), -1).max(1), xb.reshape(len(al), -1).min(1)


def mid_x(a):
    lo, hi = intervals([a])
    return float(0.5 * (lo[0] + hi[0]))


def trajectory(direction=1, step=0.25, **kw):
    """막대를 홈 벽이 밀 때만 움직인다고 보고(틈 속에서는 그 자리에 멈춤) 원통을 두 바퀴 돌린 막대 자리"""
    n = int(round(360 / step))
    al = direction * np.arange(2 * n) * step
    lo, hi = intervals(al, **kw)
    x = 0.5 * (lo[0] + hi[0])
    xs = []
    for k in range(2 * n):
        x = min(max(x, lo[k]), hi[k])
        xs.append(x)
    return al[n:], np.array(xs[n:]), lo[n:], hi[n:]


@lru_cache(None)
def motion_stats(direction=1, da_b=0.0, sep=0.0):
    al, xs, lo, hi = trajectory(direction, da_b=da_b, sep_a=sep / 2, sep_b=sep / 2)
    step = abs(al[1] - al[0])
    dx = np.diff(np.concatenate([xs, xs[:1]]))
    moving = np.abs(dx) > 1e-9
    runs, cur = [], 0
    for mv_ in np.concatenate([moving, moving]):
        if not mv_:
            cur += 1
        else:
            if cur:
                runs.append(cur)
            cur = 0
    lost = max(runs) * step if runs else 0.0
    sg = np.sign(dx[moving])
    turns = int(np.sum((sg[:-1] > 0) & (sg[1:] < 0)) + (1 if sg[-1] > 0 and sg[0] < 0 else 0))
    return dict(stroke=float(xs.max() - xs.min()), lost=float(lost), peaks=turns, xmin=float(xs.min()), xmax=float(xs.max()),
                gap_min=float((hi - lo).min()), gap_max=float((hi - lo).max()))


def ideal_peaks():
    th = np.arange(3600) * TAU / 3600
    x, _ = xc(th)
    return int(np.sum((x > np.roll(x, 1)) & (x >= np.roll(x, -1))))


def tanphi_max(r):
    """반지름 r 에서 홈 가운데 선의 가장 가파른 기울기(펼친 면에서 축 방향 / 둘레 방향)"""
    _, d = xc(TH)
    return float(np.abs(d).max() / r)


def drive_ratio(tphi, mu_wall, mu_guide, k=1.0):
    """벽이 롤러를 미는 힘 1 중 막대를 축 방향으로 밀고 남는 몫(0 이하면 잠김).
    mu_wall: 벽이 롤러에 주는 둘레 방향 마찰(구르면 굴대 마찰 × 꼬치 구멍 반지름 / 롤러 반지름, 안 구르면 미끄럼 마찰 그대로),
    mu_guide: 받침 창이 막대 다리 옆면에 주는 마찰, k: 막대 비틀림으로 창을 더 누르는 배수"""
    phi = math.atan(tphi)
    return math.cos(phi) * (1 - mu_guide * mu_wall * k) - math.sin(phi) * (mu_wall + mu_guide * k)


def lock_mu_of(tphi, k=1.0, rolling=True):
    """세 곳(롤러 굴대 = 핀 꼬치, 벽, 받침 창)이 같은 마찰 μ 일 때 벽이 아무리 밀어도 막대가 안 움직이는(잠기는) 가장 작은 μ"""
    rb = K.TURN_D / 2

    def dr(mu):
        return drive_ratio(tphi, mu * rb / R_ROL if rolling else mu, mu, k)
    lo, hi = 0.01, 3.0
    if dr(hi) > 0:
        return math.inf
    for _ in range(50):
        mid = (lo + hi) / 2
        if dr(mid) > 0:
            lo = mid
        else:
            hi = mid
    return hi


def bar_side_band(xp):
    """실제 막대 입체를 옆판 창 한가운데(x)에서 잘라, 다리 옆면 두 쪽이 모두 있는 높이 구간(밑에서부터 이어진 것)"""
    xs = (CI + CO) / 2
    sec = K.D.man_slice(tf(bar_asm(xp), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -xs]]), 0.0)
    ys = np.arange(YLB - VH, YT + 0.01, 0.1)
    full = []
    for y in ys:
        seg = sec.intersection(LineString([(y, ZA - 8), (y, ZA + 8)]))
        full.append(not seg.is_empty and abs(seg.length - BAR_W) < 0.02 and abs(seg.bounds[1] - (ZA - BAR_W / 2)) < 0.02)
    full = np.array(full)
    if not full.any():
        return None
    i0 = int(np.argmax(full))
    i1 = i0
    while i1 + 1 < len(full) and full[i1 + 1]:
        i1 += 1
    return float(ys[i0]), float(ys[i1])


def win_side_band(side):
    """실제 받침틀을 창 한가운데에서 잘라, 창 옆벽(곧은 벽 두 쪽)이 있는 높이 구간"""
    xs = side * (CI + CO) / 2
    sec = K.D.man_slice(tf(frame(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -xs]]), 0.0)
    holes = [Polygon(r_) for p in K.D.polys(sec) for r_ in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point((WIN_Y0 + WIN_Y1) / 2, ZA)))
    ys = np.arange(WIN_VY, WIN_Y1, 0.1)
    ok = []
    for y in ys:
        seg = h.intersection(LineString([(y, ZA - 8), (y, ZA + 8)]))
        ok.append(not seg.is_empty and abs(seg.length - (WIN_Z1 - WIN_Z0)) < 0.03)
    ok = np.array(ok)
    i0 = int(np.argmax(ok))
    i1 = i0
    while i1 + 1 < len(ok) and ok[i1 + 1]:
        i1 += 1
    return float(ys[i0]), float(ys[i1]), h


def guide_k(xp=0.0):
    """롤러가 벽에 닿는 높이(홈 바닥 ~ 원통 겉면)가 창 속 막대 다리 옆면(실제 입체를 잘라 잼)과 창 옆벽 높이 안에 있으면
    옆 힘을 그 높이 한 줄로 받쳐 비틀림이 없어요(k = 1). 밖이면 비틀림을 위·아래 모서리로 받아 창을 누르는 힘이 k 배"""
    y_lo, y_hi = YC + RF, YC + R_OUT
    bb = bar_side_band(xp)
    w0, w1, _ = win_side_band(1)
    s0, s1 = max(bb[0], w0), min(bb[1], w1)
    b = s1 - s0
    d = max(0.0, s0 - y_lo, y_hi - s1)
    return 1.0 + 2 * d / b, (y_lo, y_hi, s0, s1)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="107-drum-a.stl", label="원통 왼쪽 쪽(판 + 왼쪽 홈 벽 + 가운데 육각 기둥, 한 몸)", count=1, make=drum_a_print,
         pose="판을 바닥에 대고 육각 기둥이 위로 서게 뽑아요. 물결 모양 홈 벽이 윗면이라 서포트 없이 뽑히고 벽이 매끈해요"),
    dict(file="107-drum-b.stl", label="원통 오른쪽 쪽(홈 바닥 통 + 돌기 여섯 + 오른쪽 홈 벽 + 판, 한 몸)", count=1, make=drum_b_print,
         pose="판을 바닥에 대고 홈 바닥 통과 돌기가 위로 서게 뽑아요. 물결 모양 홈 벽이 윗면이라 서포트 없이 뽑혀요"),
    dict(file="107-frame.stl", label="받침틀(옆판 둘 + 볼록한 통 둘 + 위 다리, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 붙는 위 다리와 두 옆판의 윗면을 바닥에 대고 뒤집어 뽑아요. 구멍·창·볼록한 통은 모두 45도로 뾰족해서 서포트 없이 뽑혀요"),
    dict(file="107-crank.stl", label="크랭크(팔 + 긴 통 + 육각 끝, 한 몸)", count=1, make=crank_print,
         pose="팔 바깥 면을 바닥에 대고 긴 통과 육각 끝이 위로 서게 뽑아요. 서포트 없이 뽑혀요"),
    dict(file="107-bar.stl", label="막대(가운데 + 양 끝 다리, 한 몸)", count=1, make=bar_print,
         pose="넓은 옆면을 바닥에 눕혀 뽑아요. 핀 꼬치 구멍과 다리 밑 V 는 위가 좁아지는 모양이라 서포트 없이 뽑혀요"),
    dict(file="107-roller.stl", label="롤러(구멍 뚫린 작은 바퀴)", count=1, make=roller_print,
         pose="둥근 면을 바닥에 대고 세워 뽑아요"),
]
SKEWERS = [
    dict(len=SK_FIX, count=2, use="받침틀 고정(뒤판 뒤에서 위 다리 속까지)", at=list(FIX_H)),
    dict(len=SK_AX, count=1, use="축(크랭크 팔 바깥에서 원통을 지나 왼쪽 옆판까지, 왼쪽 끝에 고리)", at=[]),
    dict(len=SK_PIN, count=1, use="핀(막대 가운데 구멍에 위에서 꽂아 롤러를 꿰어요)", at=[]),
    dict(len=SK_H, count=1, use="손잡이(크랭크 팔 구멍)", at=[]),
]
RINGS = {2: 0, 4: 1}
BUY = []


_ST = motion_stats(1)
STROKE_TXT = f"{_ST['stroke']:.1f}"
LOST_TXT = f"{_ST['lost']:.0f}"
LOST_MAX_TXT = f"{round(motion_stats(1, 0.0, 2 * BOSS_GAP)['lost'] + 1e-6):.0f}"
PHI_RF = math.degrees(math.atan(tanphi_max(RF)))
PHI_RO = math.degrees(math.atan(tanphi_max(R_OUT)))

GUIDE = dict(
    principle="홈 캠은 둘레에 홈을 판 원통이에요(캠은 돌면서 다른 부품을 밀어 움직이는 모양 있는 부품이에요). "
              f"이 원통의 홈은 물결 모양이라 한 바퀴를 도는 동안 물결이 {N_W}번 굽이쳐요. "
              "막대 가운데에 꽂은 핀 꼬치 끝에는 롤러(꼬치에 끼워 구르는 작은 바퀴)가 있고, 이 롤러가 원통 맨 위의 홈 속에 들어가 있어요. "
              "손잡이로 원통을 돌리면 홈 벽이 롤러를 옆으로 밀어 막대가 왼쪽 오른쪽으로 오가요. "
              f"원통이 한 바퀴 돌면 막대는 {N_W}번 오가요. 물결의 비탈 가운데는 곧게 파여 있어서 그동안 막대는 같은 빠르기로 움직이고(등속이라고 해요), 꼭대기에서 부드럽게 방향을 바꿔요. "
              "홈이 롤러의 양쪽을 다 잡고 있어서 막대를 미는 것도 당기는 것도 홈이 해요. 그래서 용수철이나 무게가 없어도 돼요. "
              f"막대가 오가는 거리(행정이라고 불러요)는 약 {STROKE_TXT} mm 예요.",
    steps=[
        f"꼬치를 잘라요. {SK_FIX} mm 2개, {SK_AX} mm 1개, {SK_PIN} mm 1개, {SK_H} mm 1개예요. 자른 끝은 사포로 다듬어요.",
        f"받침틀을 뒤판에 대요. 위 다리의 고정 구멍을 {FIX_H[0]}·{FIX_H[1]} 에 맞추고, {SK_FIX} mm 꼬치 두 개를 뒤판 뒤에서 위 다리 속까지 밀어 넣어요. 볼록한 통 둘이 서로 마주 봐요.",
        "막대를 키 큰 다리가 아래로 가게 들고, 오른쪽에서 오른쪽 옆판의 창에 넣어 왼쪽 옆판의 창까지 밀어 넣어요. 다리 밑의 V 가 창 밑 V 홈에 얹혀요. 막대 가운데가 두 옆판 한가운데에 오게 해요.",
        "원통 오른쪽 쪽의 돌기 여섯 개를 원통 왼쪽 쪽 판의 구멍 여섯 개에 맞춰 끝까지 눌러 맞붙여요(여섯 자리 어디든 맞아요). 맞붙인 원통을 앞에서 두 볼록한 통 사이로 밀어 넣어요. 원통 윗면은 막대 가운데 밑을 지나가요.",
        "크랭크(손잡이를 달아 돌리는 팔)의 긴 통을 오른쪽 옆판 구멍에 바깥에서 넣고, 원통을 살짝 돌려 육각 끝을 원통 가운데 육각 구멍에 끼워요.",
        f"{SK_AX} mm 꼬치를 크랭크 팔 가운데 구멍에 바깥에서 밀어 넣어 원통과 왼쪽 옆판까지 꿰어요. 꼬치 끝이 크랭크 바깥 면과 맞으면 멈추고, 왼쪽 옆판 밖으로 나온 끝에 멈춤 고리(4 mm)를 옆판에 닿을락 말락 하게 끼워요.",
        f"롤러를 막대 앞쪽에서 원통 위에 올려 막대 가운데 밑으로 밀어 넣고, 원통 맨 위 홈 속에 떨어뜨려요. 막대를 옆으로 밀어 가운데 구멍을 롤러 구멍 위에 맞춘 뒤 {SK_PIN} mm 꼬치를 위에서 꽂아 롤러를 꿰어요. 꼬치 윗끝이 막대 윗면과 맞으면 돼요.",
        f"크랭크 팔의 작은 구멍에 {SK_H} mm 꼬치를 바깥에서 끼워 꼬치 끝을 팔 안쪽 면과 맞춰요. 이 꼬치가 손잡이예요.",
        f"손잡이를 잡고 원통을 돌려요. 한 바퀴에 막대가 {N_W}번 왼쪽 오른쪽으로 오가요. 거꾸로 돌려도 똑같이 오가요. "
        f"방향이 바뀔 때 손잡이가 약 {LOST_TXT}도 도는 동안 막대가 잠깐 멈춰요. 롤러와 홈 벽 사이에 양쪽으로 종이 세 장 두께쯤 틈이 있어서 반대쪽 벽에 닿을 때까지 헛도는 거예요. "
        f"원통 두 쪽이 볼록한 통 사이에서 조금 벌어지면 이 각이 {LOST_MAX_TXT}도쯤까지 커져요.",
    ],
    ask=["물결을 여섯 번이 아니라 세 번만 굽이치게 파면 한 바퀴에 막대가 몇 번 오갈까요? 그때 같은 거리를 오가게 하려면 홈 비탈은 더 눕힐 수 있을까요, 더 세워야 할까요?",
         "홈 비탈이 아주 가파르면 원통을 세게 돌려도 막대가 안 움직이고 끼여요. 벽이 롤러를 미는 방향을 그려 보고 왜 그런지 생각해 봐요."],
    simplify=[
        f"모델의 원통은 반지름 {MODEL_R:g} mm, 물결 진폭(가운데에서 한쪽 끝까지) {MODEL_AMP:g} mm 이고 가장 가파른 비탈이 약 {MODEL_PHI:g}도예요. "
        f"출력한 플라스틱끼리는 이 비탈에서 롤러를 달아도 막대가 끼여 안 움직일 수 있어요. 그래서 원통 반지름을 {R_OUT:g} mm 로 키우고 진폭을 {A_W:g} mm 로 줄여 "
        f"가장 가파른 곳을 홈 바닥에서 약 {PHI_RF:.0f}도, 겉면에서 약 {PHI_RO:.0f}도로 눕혔어요. 한 바퀴에 {N_W}번 오가는 것과 물결 모양(곧은 비탈과 둥근 꼭대기)은 모델과 같아요. 행정은 모델 {2 * MODEL_AMP:g} mm 에서 약 {STROKE_TXT} mm 로 줄었어요(진폭의 두 배 {2 * A_W:g} mm 에서 롤러와 홈 벽 사이 틈만큼 더 줄어요). "
        "원통을 더 키우면 행정을 늘릴 수 있지만, 원통 뒤가 뒤판에 닿고 손잡이가 무대 앞으로 너무 나와요.",
        "모델은 막대 가운데 블록에서 내려온 가는 핀이 홈 벽에 미끄러져요. 여기서는 핀 꼬치에 롤러를 끼워 홈 벽 위를 구르게 했어요. 구르면 미끄러질 때보다 마찰이 훨씬 작아 끼임이 줄어요.",
        "모델은 원통을 한 덩어리로 깎은 금속이에요. 출력할 때 홈의 한쪽 벽은 아래를 보는 천장이 되어 받침(서포트, 허공을 받치는 가는 기둥)이 필요해요. 그래서 홈 가운데를 경계로 원통을 왼쪽 쪽과 오른쪽 쪽으로 나눴어요. "
        "두 쪽 모두 홈 벽이 윗면이 되게 뽑고, 홈 바닥 통 끝의 돌기 여섯 개로 물려 함께 돌아요.",
        "모델은 천장에서 내려온 걸이 둘이 둥근 막대를 잡아요. 여기서는 뒤판에 붙는 받침틀의 두 옆판에 뚫린 창이 막대를 잡아요. 막대 양 끝 다리를 롤러가 홈 벽에 닿는 높이까지 내려, 창이 그 높이에서 막대를 받치게 했어요. "
        "그래야 홈 벽이 롤러를 옆으로 미는 힘이 막대를 비틀지 않아 창에 덜 끼여요.",
        f"모델의 축은 뒤판 앞 {MODEL_ZA:g} mm, 높이 {MODEL_YC:g} mm 예요. 여기서는 손잡이 꼬치가 한 바퀴 내내 뒤판에서 손가락이 들어갈 틈을 두면서 뒤판 앞 60 mm 안에 들도록 축을 뒤판 앞 {ZA:g} mm, 높이 {YC:g} mm(구멍 줄 7)에 두었어요. "
        "모델의 원통 축받이 대신 받침틀의 볼록한 통이 원통을 양쪽에서 잡고, 오른쪽은 크랭크의 긴 통이 옆판 구멍 속에서 돌아요.",
        "모델에는 손잡이가 없어요(원통을 돌리는 장치는 그림 밖). 원통 오른쪽에 크랭크와 꼬치 손잡이를 달았어요. "
        "크랭크를 원통과 한 몸으로 뽑으면 크랭크 팔이 옆판 구멍을 지나갈 수 없어 따로 뽑았어요.",
    ],
    note="모두 받침(서포트) 없이 뽑혀요. 원통 두 쪽은 판을 바닥에 대고 뽑아서 홈 벽이 윗면이 돼요. 받침틀은 뒤판에 붙는 위 다리와 두 옆판의 윗면을 바닥에 대고 뒤집어 뽑아요. 0.4 mm 노즐(필라멘트가 나오는 구멍), 층 높이 0.2 mm, 벽 3겹, 채움 20퍼센트쯤으로 뽑아요. "
         "롤러는 핀 꼬치 위에서 헐겁게 돌아야 해요. 롤러가 홈 속에서 걸리면 홈 벽 윗면의 거친 곳을 사포로 살살 다듬어요. "
         "두 쪽 원통을 맞붙일 때 돌기가 왼쪽 쪽 판의 구멍에 끝까지 들어가게 눌러요. 덜 들어가면 홈이 넓어져 헛도는 각이 커져요. "
         "원통을 받침틀에 넣을 때와 롤러를 넣을 때는 막대를 가운데에 두어야 다리와 원통이 부딪히지 않아요.",
)


# ═════════════════ 검사 ═════════════════
def _modulus(g):
    """단면의 굽힘 단면 계수 Z = I / c 의 최솟값(15° 씩 돌려 가며, 066 과 같음). mm³"""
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


def _polar(g):
    """비틀림 단면 계수(극 관성 모멘트 / 가장 먼 점, 둥근 단면은 꼭 맞고 모난 단면은 작게 나와요). mm³"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    Ix = Iy = 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            c = list(ring.coords)
            for (x0, y0), (x1, y1) in zip(c, c[1:]):
                cr = x0 * y1 - x1 * y0
                Ix += cr * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
                Iy += cr * (x0 * x0 + x0 * x1 + x1 * x1) / 12.0
    rmax = max(math.hypot(x, y) for p in getattr(g, "geoms", [g]) for x, y in p.exterior.coords)
    return (Ix + Iy) / rmax


NM = dict(board="뒤판", base="바닥판", frame="받침틀", A="원통 왼쪽 쪽", B="원통 오른쪽 쪽", crank="크랭크",
          handle="손잡이 꼬치", axle="축 꼬치", ring="멈춤 고리", bar="막대", pin="핀 꼬치", roller="롤러",
          **{"sk" + n: f"{n} 꼬치" for n in FIX_H})


def movers(a, xp=None):
    if xp is None:
        xp = mid_x(a)
    return dict(A=drum_a(a), B=drum_b(a), crank=crank(a), handle=handle(a), axle=axle(), ring=ring_l(),
                bar=bar_asm(xp), pin=pin_asm(xp), roller=roller_asm(xp))


def _worst(pcs, skip=(("board", "base"),)):
    worst, who = 0.0, ""
    for a, b in itertools.combinations(list(pcs), 2):
        if (a, b) in skip or (b, a) in skip:
            continue
        A, B = pcs[a], pcs[b]
        ba, bb = A.bounding_box(), B.bounding_box()
        if any(ba[i] > bb[i + 3] or bb[i] > ba[i + 3] for i in range(3)):
            continue
        v = vol(A ^ B)
        if v > worst:
            worst, who = v, f"{NM.get(a, a)}와 {NM.get(b, b)}"
    return worst, who


def _ov_local(m_asm, a):
    """조립 좌표의 작은 입체를 원통 로컬로 옮겨 두 쪽과 겹친 부피"""
    loc = tf(m_asm, inv_rows(a))
    return vol(loc ^ drum_a_local()), vol(loc ^ drum_b_local())


def _needle_wall(part, r, th):
    """실제 입체에 반지름 r, 각 θ 자리의 가는 바늘(축 방향)을 꽂아 입체가 있는 w 범위"""
    nd = cyl_z(r * math.cos(th), r * math.sin(th), -HL - 2, HL + 2, 0.03, 6)
    bb = (nd ^ part).bounding_box()
    return bb[2], bb[5]


def _rot_w(m, deg):
    """원통 로컬 입체를 축(w) 둘레로 돌림"""
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    return tf(m, [[c, -s, 0, 0], [s, c, 0, 0], [0, 0, 1, 0]])


@lru_cache(None)
def tab_play():
    """실제 두 쪽 입체에서 돌기 둘레만 잘라, 오른쪽 쪽을 양쪽으로 돌려 왼쪽 쪽에 닿기 시작하는 각(도)"""
    ring = K.prism(circ(RF + 0.6, 360).difference(circ(RI - 0.6, 360)), -HL - 0.5, TUBE_W0 + 0.5)
    A_ = drum_a_local() ^ ring
    B_ = drum_b_local() ^ ring
    out = []
    for sg in (1, -1):
        lo, hi = 0.0, 3.0
        for _ in range(16):
            mid = (lo + hi) / 2
            if vol(_rot_w(B_, sg * mid) ^ A_) > 1e-4:
                hi = mid
            else:
                lo = mid
        out.append(lo)
    return tuple(out)


def _slice_stress(mesh, zs, load):
    """뽑는 자세의 부품을 층마다 잘라, load(z, 단면) → (굽힘 모멘트, 비틀림 모멘트, 자르는 힘) 으로 굽힘·비틀림 응력의 가장 큰 값"""
    sb = st = 0.0
    zb = zt = None
    for z in zs:
        g = K.D.man_slice(mesh, z)
        if g.is_empty or g.area < 1.0:
            continue
        M, T, F = load(z, g)
        s = M / _modulus(g) + F / g.area
        t = T / _polar(g) if T else 0.0
        if s > sb:
            sb, zb = s, z
        if t > st:
            st, zt = t, z
    return sb, zb, st, zt


def check():
    rows = []
    S = statics()
    tlo, thi, mono = tables()
    # 1. 자리
    def cut_x(m, x):
        return K.D.man_slice(tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x]]), 0.0)
    sec_l, sec_r = cut_x(S["frame"], -(CI + CO) / 2), cut_x(S["frame"], (CI + CO) / 2)

    def hole_near(sec, y, z):
        hs = [Polygon(r_) for p in K.D.polys(sec) for r_ in p.interiors]
        h = min(hs, key=lambda g: g.distance(Point(y, z)))
        y0, z0, y1, z1 = h.bounds
        r = (z1 - z0) / 2
        return y1 - r, (z0 + z1) / 2, 2 * r            # 둥근 위쪽 + 뾰족한 아래: 가운데 = 맨 위 − 반지름
    hl, hr = hole_near(sec_l, YC, ZA), hole_near(sec_r, YC, ZA)
    win = [hole_near(s_, (WIN_Y0 + WIN_Y1) / 2, ZA) for s_ in (sec_l, sec_r)]
    ok1 = (abs(hl[0] - YC) < 0.05 and abs(hl[1] - ZA) < 0.05 and abs(hr[0] - YC) < 0.05 and abs(hr[1] - ZA) < 0.05
           and abs(hl[2] - K.TURN_D) < 0.05 and abs(hr[2] - BORE_J) < 0.05 and all(FIX_H)
           and all(abs(w[1] - ZA) < 0.05 for w in win))
    rows.append(K.row("축 자리: 받침틀 두 옆판을 잘라 잰 축 구멍이 한 줄(높이 80, 뒤판 앞 39), 막대 창이 같은 깊이", ok1,
                      f"왼쪽 옆판 구멍 가운데 높이 {hl[0]:.2f}, 깊이 {hl[1]:.2f}, 지름 {hl[2]:.2f}(축 꼬치가 도는 구멍). 오른쪽 옆판 구멍 {hr[0]:.2f}·{hr[1]:.2f}, 지름 {hr[2]:.2f}(크랭크 통 {JOUR_D:g}, 한쪽 {(BORE_J - JOUR_D) / 2:.1f}). "
                      f"막대 창 가운데 깊이 {win[0][1]:.2f}·{win[1][1]:.2f}. 고정 구멍 {', '.join(FIX_H)}"))
    # 2. 쌓기·틈(실제 입체 사이 거리)
    al_all = np.arange(0, 360, 0.5)
    lo_all, hi_all = intervals(al_all)
    xp_lo, xp_hi = float(lo_all.min()), float(hi_all.max())
    xpm = max(abs(xp_lo), abs(xp_hi))
    a0 = 17.0
    gA = drum_a(a0).min_gap(S["frame"], 5.0)
    gB = drum_b(a0).min_gap(S["frame"], 5.0)
    arm_only = crank(a0) ^ bx(CR_X0 - 0.01, CR_X1 + 1, 0, 200, -10, 100)
    g_cr = arm_only.min_gap(S["frame"], 5.0)
    g_mid = YMB - (YC + R_OUT)
    g_rol = roller_asm(0.0).min_gap(bar_asm(0.0), 10.0)
    g_pin = PIN_Y0 - (YC + RF)
    legs_lo = min(bar_asm(s * xpm).min_gap(drum_a(a0) + drum_b(a0), 10.0) for s in (-1, 1))
    leg_cover = CI - (X_STEP + xpm)
    end_out = (X_END - xpm) - CO
    g_crbar = min(min(crank(a).min_gap(bar_asm(s * xpm), 10.0) for s in (-1, 1)) for a in (0.0, 30.0, 60.0, 90.0, 120.0))
    ok2 = (0.15 <= gA <= 0.3 and 0.15 <= gB <= 0.3 and g_cr >= 0.45 and g_mid >= ROL_H + 0.5 and g_rol >= 0.5 and g_pin >= 0.3
           and legs_lo >= 0.5 and leg_cover >= 0.0 and end_out >= 2.2 and g_crbar >= 0.5)
    rows.append(K.row("높이·옆 쌓기(실제 입체 사이 거리): 원통과 볼록한 통 틈, 크랭크와 옆판 틈, 막대 가운데가 원통 위로 뜸, 다리가 원통 옆을 지나고 창을 늘 채움", ok2,
                      f"원통 두 쪽과 받침틀 사이 {gA:.2f}·{gB:.2f} mm(볼록한 통), 크랭크 팔과 옆판 {g_cr:.2f} mm. 막대 가운데 아랫면과 원통 맨 위 {g_mid:.1f} mm(롤러 {ROL_H:g} mm 를 밀어 넣는 틈), "
                      f"롤러와 막대 {g_rol:.2f} mm, 핀 꼬치 끝과 홈 바닥 {g_pin:.2f} mm. 롤러가 오가는 범위 {xp_lo:.2f} ~ {xp_hi:.2f} mm 의 양 끝에서 다리와 원통 사이 {legs_lo:.2f} mm, "
                      f"다리는 창 안쪽 면보다 {leg_cover:.2f} mm 안까지 늘 들어 있고 끝이 옆판 바깥으로 {end_out:.1f} mm 이상 나와요. 크랭크(어느 각이든)와 막대 다리 {g_crbar:.1f} mm"))
    # 3. 움직임
    fw, bw = motion_stats(1), motion_stats(-1)
    rep = max(float(np.abs(intervals([t])[0] - intervals([t + 720.0])[0]).max()) for t in (17.0, 133.0, 251.0))
    devs = []
    for th in np.arange(0.0, 60.0, 2.5) * DEG:
        for r in (RL_A[1], (RL_A[0] + RL_A[-1]) / 2, RL_A[-2]):
            w_a = _needle_wall(drum_a_local(), r, th)[1]
            w_b = _needle_wall(drum_b_local(), r, th)[0]
            devs.append(abs(w_a - float(_wall_at(tlo, RL_A, np.array([th]), np.array([r]))[0])))
            devs.append(abs(w_b - float(_wall_at(thi, RL_B, np.array([th]), np.array([r]))[0])))
    per_a = max(abs(_needle_wall(drum_a_local(), 33.5, (7.0 + 60 * k) * DEG)[1] - _needle_wall(drum_a_local(), 33.5, 7.0 * DEG)[1]) for k in range(1, 6))
    per_b = max(abs(_needle_wall(drum_b_local(), 33.5, (23.0 + 60 * k) * DEG)[0] - _needle_wall(drum_b_local(), 33.5, 23.0 * DEG)[0]) for k in range(1, 6))
    ok3 = (fw["peaks"] == N_W and bw["peaks"] == N_W and ideal_peaks() == N_W and abs(fw["stroke"] - bw["stroke"]) < 0.01
           and fw["stroke"] >= 2 * A_W - 2 * CLR - 0.05 and rep < 1e-9 and max(devs) < 0.05 and max(per_a, per_b) < 0.02 and mono > 0)
    rows.append(K.row(f"움직임: 한 바퀴에 {N_W}번 오감, 행정, 헛도는 각, 두 방향 같음(원통 0.25도 마다, 실제 입체의 벽 자리와 대조)", ok3,
                      f"홈 가운데 선은 한 바퀴에 꼭대기 {ideal_peaks()}번. 홈 벽이 밀 때만 움직이는 막대: 앞으로 돌리면 방향을 {fw['peaks']}번, 거꾸로 돌리면 {bw['peaks']}번 바꿔요. "
                      f"행정 {fw['stroke']:.2f}·{bw['stroke']:.2f} mm(홈 가운데 선 {2 * A_W:g} mm 에서 틈만큼 줄어요). 방향이 바뀔 때 원통이 {fw['lost']:.1f}도 도는 동안 막대가 멈춰요(헛도는 각, 학생 글에 약 {LOST_TXT}도로 넣음). "
                      f"롤러가 움직일 수 있는 틈(축 방향)은 {fw['gap_min']:.2f} ~ {fw['gap_max']:.2f} mm(비탈에서 넓어져요). 두 바퀴 더 돌린 자리와 차이 {rep:.1e}(쌓이는 어긋남 없음). "
                      f"실제 원통 두 쪽에 가는 바늘을 72번 꽂아 잰 벽 자리와 계산 표의 차이 가장 크게 {max(devs):.3f} mm, 물결 여섯 주기의 같은 자리 차이 왼쪽 쪽 {per_a:.3f}·오른쪽 쪽 {per_b:.3f} mm. 벽 모양이 뒤집히는 곳 없음"))
    # 4. 롤러·홈 실제 입체 겹침(한 바퀴 1도 마다) + 닿음 확인
    ovw, ovwhere = 0.0, ""
    for k in range(360):
        a = float(k)
        xp = mid_x(a)
        va, vb = _ov_local(roller_asm(xp) + pin_asm(xp), a)
        if max(va, vb) > ovw:
            ovw, ovwhere = max(va, vb), f"원통 {a:.0f}도"
    edge, touch = 0.0, []
    for k in range(0, 360, 3):
        a = float(k)
        lo, hi = intervals([a])
        va = _ov_local(roller_asm(float(lo[0]) + 0.03), a)
        vb = _ov_local(roller_asm(float(hi[0]) - 0.03), a)
        edge = max(edge, va[0], va[1], vb[0], vb[1])
        if k % 15 == 0:
            touch.append(_ov_local(roller_asm(float(lo[0]) - 0.15), a)[0] > 1e-3 and _ov_local(roller_asm(float(hi[0]) + 0.15), a)[1] > 1e-3)
    ok4 = ovw <= 0.01 and edge <= 0.01 and all(touch)
    rows.append(K.row("롤러와 실제 홈 입체: 한 바퀴 360 자세에서 겹침 0, 계산한 틈 끝에서도 겹침 0, 틈 밖으로 0.15 mm 밀면 벽에 닿음", ok4,
                      f"롤러(지름 {2 * R_ROL:g})와 핀 꼬치를 틈 가운데 두고 원통을 1도씩 돌려 본 가장 큰 겹침 {ovw:.4f} 세제곱밀리미터 {ovwhere if ovw >= 1e-4 else ''}. "
                      f"3도마다 틈 양 끝(0.03 mm 안쪽)에 두면 {edge:.4f}. 15도마다 틈 밖으로 0.15 mm 밀면 왼쪽·오른쪽 벽과 겹침(실제로 벽이 거기 있음): {'모두 맞음' if all(touch) else '틀림'}. "
                      f"홈 폭은 홈 가운데 선에 수직으로 롤러 지름 + {2 * CLR:.1f} mm(한쪽 {CLR:g})"))
    # 5. 두 쪽 맞춤: 돌기 놀음(실제 입체로 잼)·축 방향으로 벌어짐·여섯 자리
    pl = tab_play()
    d_in = 0.0
    for d in np.arange(0.0, 0.3, 0.01):
        if vol(drum_b_local().translate((0, 0, -d)) ^ drum_a_local()) > 1e-3:
            break
        d_in = d
    sep_max = gA + gB
    narrow = min(float((lambda lh: (lh[1] - lh[0]).min())(intervals(al_all, da_b=sg * pl[0 if sg > 0 else 1], sep_a=-d_in / 2, sep_b=-d_in / 2))) for sg in (1, -1))
    wide = motion_stats(1, 0.0, sep_max)
    six, six_ov = [], []
    for k in range(1, 6):
        Bk = _rot_w(drum_b_local(), 60.0 * k)
        six.append(max(abs(_needle_wall(Bk, 33.5, t * DEG)[0] - _needle_wall(drum_b_local(), 33.5, t * DEG)[0]) for t in (5.0, 21.0, 38.0)))
        six_ov.append(vol(Bk ^ drum_a_local()))
    tw_shift = float(np.abs(xc(TH)[1]).max()) * max(pl) * DEG
    ok5 = max(pl) < 0.6 and narrow >= 0.3 and max(six) < 0.02 and max(six_ov) <= 0.01 and d_in >= 0.0 and sep_max <= 0.5
    rows.append(K.row("원통 두 쪽 맞춤(실제 입체): 돌기 놀음, 여섯 자리 어디로 끼워도 벽이 같음, 벌어져도·좁아져도 롤러가 끼지 않음", ok5,
                      f"돌기 구멍 속에서 오른쪽 쪽이 돌 수 있는 각 {pl[0]:.2f}·{pl[1]:.2f}도(반지름 {TAB_R:.1f} 의 돌기 틈 한쪽 {TAB_CLR:g}). 비탈에서 오른쪽 벽이 {tw_shift:.2f} mm 옮겨 가 "
                      f"롤러 틈이 가장 좁을 때 {narrow:.2f} mm(두 쪽이 더 붙는 {d_in:.2f} mm 까지 넣고). 오른쪽 쪽을 60도씩 돌려 끼운 다섯 자리의 벽 자리 차이 {max(six):.3f} mm, 그 자리에서 두 쪽 겹침 {max(six_ov):.4f}. "
                      f"두 쪽은 받침틀 볼록한 통 사이({gA:.2f} + {gB:.2f})만큼만 벌어질 수 있고 그때 헛도는 각 {wide['lost']:.1f}도(학생 글에 약 {LOST_MAX_TXT}도). "
                      "가운데 육각은 틈이 커서 돌기가 먼저 닿아요(돌리는 힘은 돌기가 받음)"))
    # 6. 끼임(잠김 한계 마찰): 세 곳의 마찰 + 막대 비틀림(실제 막대·받침틀 입체를 잘라 잰 옆면 높이)
    ks = [guide_k(s * xpm) for s in (-1, 1)]
    kf, (y_lo, y_hi, s0, s1) = max(ks, key=lambda t: t[0])
    meas = []
    for kr, r in ((1, RL_A[1]), (len(RL_A) - 2, RL_A[-2])):
        sl = np.abs(np.gradient(tlo[kr], TH)) / r
        th_s = TH[int(np.argmax(sl))]
        ws = [_needle_wall(drum_a_local(), r, th_s + d * DEG)[1] for d in (-0.75, 0.75)]
        meas.append(abs(ws[1] - ws[0]) / (r * 1.5 * DEG))
    t_floor = float((np.abs(np.gradient(tlo[1], TH)) / RL_A[1]).max())
    t_use = max(meas[0], t_floor)
    mu_lock = lock_mu_of(t_use, kf, True)
    mu_skid = lock_mu_of(t_use, kf, False)
    rb = K.TURN_D / 2
    txt = []
    ok6 = mu_lock >= LOCK_MU_MIN and abs(meas[0] - t_floor) < 0.03 and kf <= 1.0 + 1e-9
    for mu in MU_LIST:
        dr = drive_ratio(t_use, mu * rb / R_ROL, mu, kf)
        ds = drive_ratio(t_use, mu, mu, kf)
        ok6 &= dr > 0
        txt.append(f"마찰 {mu:g}: 벽이 미는 힘의 {dr:.2f}배가 막대를 밀어요(롤러가 안 구르면 {ds:.2f}배)")
    rows.append(K.row(f"끼임: 가장 가파른 비탈에서 롤러 굴대(핀 꼬치)·벽·받침 창 세 곳의 마찰과 막대 비틀림을 넣어 잠기기 시작하는 마찰 계수 {LOCK_MU_MIN:g} 이상(0.7 의 1.1배)", ok6,
                      f"실제 원통 입체에서 잰 가장 가파른 기울기: 홈 바닥 근처 {meas[0]:.3f}({math.degrees(math.atan(meas[0])):.1f}도, 벽 계산 표 {t_floor:.3f}, 가운데 선 {tanphi_max(RL_A[1]):.3f}), 겉면 근처 {meas[1]:.3f}({math.degrees(math.atan(meas[1])):.1f}도). "
                      f"롤러가 벽에 닿는 높이 {y_lo:.1f}~{y_hi:.1f} 는 실제 막대를 창 한가운데에서 잘라 잰 다리 옆면과 창 옆벽이 함께 있는 높이 {s0:.1f}~{s1:.1f} 안이라(막대가 양 끝에 있을 때도) 옆 힘을 그 높이에서 받쳐요(비틀림 배수 {kf:.2f}). "
                      f"롤러가 구르면 굴대 마찰은 구멍 반지름 {rb:.2f} / 롤러 반지름 {R_ROL:g} 만큼만 벽에 미쳐서 잠기기 시작하는 마찰 계수 {mu_lock:.2f}. "
                      f"롤러가 꼬치에 걸려 안 구르고 끌리면 {mu_skid:.2f}(출력물끼리 0.3~0.5 라 그래도 움직여요). " + ". ".join(txt)
                      + f". 모델의 {MODEL_PHI:g}도 비탈이면 롤러가 굴러도 {lock_mu_of(math.tan(MODEL_PHI * DEG), kf):.2f}, 행정 10 mm 를 이 원통 크기에서 내면 {lock_mu_of(t_use * MODEL_AMP / A_W, kf):.2f} 에서 잠겨요. 원통은 어느 쪽으로 돌려도 비탈이 같아 결과가 같아요"))
    # 7. 손잡이를 돌리는 힘
    ms_bar = vol(bar_local()) * RHO_PLA * FILL * G_ACC
    w_drum = (vol(drum_a_local()) + vol(drum_b_local()) + vol(crank_local())) * RHO_PLA * FILL * G_ACC
    mu = 0.5
    mu1 = mu * rb / R_ROL
    phi = math.atan(t_use)
    dr = drive_ratio(t_use, mu1, mu, kf)
    n_wall = mu * ms_bar / dr
    tq = n_wall * (math.sin(phi) + mu1 * math.cos(phi)) * (RF + R_OUT) / 2 + mu * w_drum * (JOUR_D / 2 + K.SKEWER_D / 2) / 2
    hand = tq / R_H
    rows.append(K.row("손잡이를 돌리는 힘(마찰 0.5, 막대 무게가 창 바닥을 문지름 + 원통 무게가 옆판 구멍을 문지름)", hand < 0.5,
                      f"막대 무게 {ms_bar * 1000 / 9.81:.1f} g, 원통·크랭크 {w_drum * 1000 / 9.81:.1f} g(채움 20 퍼센트 어림). 가장 가파른 곳에서도 손잡이에 {hand * 1000 / 9.81:.0f} g 무게만큼의 힘이면 돌아요"))
    # 8. 손잡이·손가락
    gk_board, gk_other, ztip, fing, fwho = [], [], [], 1e9, ""
    for k in range(24):
        a = 15.0 * k
        xp = mid_x(a)
        hd = handle(a)
        ztip.append(hd.bounding_box()[5])
        for key in ("board", "base"):
            gk_board.append(hd.min_gap(S[key], 30.0))
        fg = finger(a)
        pcs = dict(S, bar=bar_asm(xp), pin=pin_asm(xp), roller=roller_asm(xp), A=drum_a(a), B=drum_b(a), crank=crank(a), axle=axle(), ring=ring_l())
        for key, m_ in pcs.items():
            g = fg.min_gap(m_, 30.0)
            if g < fing:
                fing, fwho = g, f"{NM.get(key, key)}, 원통 {a:.0f}도"
        for key in ("frame", "bar"):
            gk_other.append(hd.min_gap(pcs[key], 30.0))
    ok8 = R_H >= 18 and ARM_T >= 8 and max(ztip) <= 60 and min(gk_board) >= 12 and fing >= 12 and min(gk_other) >= 0.5
    rows.append(K.row("손잡이(축에서 18 mm 이상, 8 mm 이상 물림, 끝이 뒤판 앞 60 mm 이내, 손가락 원기둥이 한 바퀴 내내 모든 부품·뒤판·바닥판에서 12 mm 이상)", ok8,
                      f"손잡이 꼬치 구멍이 축에서 {R_H:g} mm, 크랭크 팔 두께 {ARM_T:g} mm 를 꿰어 물려요. 15도마다 한 바퀴 돌려 보니 꼬치가 뒤판 앞면에서 가장 멀 때 {max(ztip):.1f} mm, 뒤판·바닥판까지 가장 가깝게 {min(gk_board):.1f} mm. "
                      f"지름 {2 * FINGER_R:g} mm 원기둥이 꼬치 끝 {FINGER_L:g} mm 를 감쌌을 때 크랭크·축 꼬치를 포함한 모든 부품·뒤판·바닥판까지 가장 가깝게 {fing:.1f} mm({fwho}). "
                      f"손잡이 꼬치와 받침틀·막대 사이 가장 가깝게 {min(gk_other):.1f} mm. "
                      f"축이 뒤판과 나란해서 손잡이 원이 앞뒤로 {2 * R_H:g} mm 를 차지해요: 손가락 자리와 끝 거리의 합이 늘 같아 둘 다 크게 할 수는 없어요"))
    # 9. 부품 겹침
    worst, where, n = 0.0, "", 0
    for a in (0.0, 23.0, 47.0, 90.0, 131.0, 180.0, 222.0, 270.0, 301.0, 345.0):
        pcs = dict(S)
        pcs.update(movers(a))
        v, w = _worst(pcs)
        n += 1
        if v > worst:
            worst, where = v, f"{w}, 원통 {a:.0f}도"
    rows.append(K.row(f"부품 겹침 0 (원통을 {n} 각도로 돌려 보며 모든 부품·꼬치·뒤판·바닥판 쌍마다)", worst <= 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱밀리미터 {where if worst >= 1e-4 else ''}".strip()))
    # 10. 놀음: 막대가 창 틈만큼 앞뒤로 밀리면 롤러가 홈 둘레 방향으로 옮겨 가요
    dz_tw = 2 * BAR_CLR / (YT - YLB) * (YT - (ROL_Y0 + ROL_H / 2))      # 막대가 창 속에서 비틀리면 롤러가 더 옮겨 감
    gaps = []
    for dz in (BAR_CLR + dz_tw, -(BAR_CLR + dz_tw)):
        lo, hi = intervals(al_all, dz)
        gaps.append(float((hi - lo).min()))
    pw, pwhere = 0.0, ""
    for dz in (BAR_CLR + dz_tw, -(BAR_CLR + dz_tw)):
        for a in range(0, 360, 10):
            lo, hi = intervals([a], dz)
            xp = float(0.5 * (lo[0] + hi[0]))
            va, vb = _ov_local(roller_asm(xp, dz) + pin_asm(xp, dz), float(a))
            if max(va, vb) > pw:
                pw, pwhere = max(va, vb), f"앞뒤 {dz:+.2f}, 원통 {a}도"
    ok10 = min(gaps) > 0.3 and pw <= 0.01
    rows.append(K.row("놀음: 막대가 창 틈만큼 앞뒤로 밀리고 비틀려도 롤러가 홈에 끼지 않음", ok10,
                      f"막대가 앞뒤로 {BAR_CLR:g} mm, 창 속에서 비틀려 롤러가 {dz_tw:.2f} mm 더 옮겨 가도(합 {BAR_CLR + dz_tw:.2f}) 롤러가 움직일 수 있는 틈은 가장 좁게 {min(gaps):.2f} mm, "
                      f"그 자리의 틈 가운데에 두고 10도마다 실제 입체로 본 겹침 {pw:.4f} 세제곱밀리미터 {pwhere if pw >= 1e-4 else ''}"))
    # 11. 기울어짐(구멍 틈 ÷ 받침 길이)
    eps_a = (K.FIT_D - K.SKEWER_D) / (2 * HL)                      # 원통 왼쪽 쪽이 축 꼬치 위에서
    eps_b = BOSS_GAP / (HUB_B_R + RF)                             # 오른쪽 쪽: 통 끝 한쪽을 받침점으로, 반대쪽 통이 볼록한 통에 닿을 때까지
    eps_r = (K.TURN_D - K.SKEWER_D) / ROL_H                        # 롤러가 핀 꼬치 위에서
    eps_c = (BORE_J - JOUR_D) / (CO - BOSS_X)                      # 크랭크 통이 옆판 구멍 속에서

    def rot_about(m, axis, eps, pivot):
        k_ = np.asarray(axis, float)
        c_, s_ = math.cos(eps), math.sin(eps)
        kx = np.array([[0, -k_[2], k_[1]], [k_[2], 0, -k_[0]], [-k_[1], k_[0], 0]])
        Rm = np.eye(3) * c_ + (1 - c_) * np.outer(k_, k_) + s_ * kx
        t = np.asarray(pivot) - Rm @ np.asarray(pivot)
        return m.transform([[*Rm[0], t[0]], [*Rm[1], t[1]], [*Rm[2], t[2]]])
    tv, twho, bin_ab, shift, lift = 0.0, "", 0.0, 0.0, 0.0
    for ax_ in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)):
        for beta in (0.0, 90.0, 180.0, 270.0):
            cb, sb_ = math.cos(beta * DEG), math.sin(beta * DEG)
            Brel = rot_about(drum_b_local(), (-sb_, cb, 0.0), eps_b, (RF * cb, RF * sb_, TUBE_W0))
            if ax_ == (1, 0, 0):
                bin_ab = max(bin_ab, vol(Brel ^ drum_a_local()))
            At = rot_about(drum_a_local(), ax_, eps_a, (0, 0, 0))
            Bt = rot_about(Brel, ax_, eps_a, (0, 0, 0))                # 왼쪽 쪽이 기울면 오른쪽 쪽도 함께
            for a in range(0, 360, 30):
                xp = mid_x(float(a))
                for rax in ((0, 0, 1), (0, 0, -1)):
                    best = 1e9
                    for dy, d in itertools.product((0.0, 0.15, 0.3), (0.0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.4, -0.4)):
                        rl = rot_about(roller_asm(xp + d, dy=R_ROL * math.sin(eps_r) + dy), rax, eps_r, (xp + d, YC + (RF + R_OUT) / 2, ZA))
                        loc = tf(rl + pin_asm(xp + d), inv_rows(float(a)))
                        best = min(best, max(vol(loc ^ At), vol(loc ^ Bt)))
                        if best <= 1e-4:
                            shift = max(shift, abs(d))
                            lift = max(lift, dy)
                            break
                    if best > tv:
                        tv, twho = best, f"원통 {a}도"
    rv = 0.0
    for a in range(0, 360, 10):
        xp = mid_x(float(a))
        for rax in ((0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0)):
            rl = rot_about(roller_asm(xp, dy=R_ROL * math.sin(eps_r)), rax, eps_r, (xp, YC + (RF + R_OUT) / 2, ZA))
            rv = max(rv, *_ov_local(rl, float(a)))
    ok11 = tv <= 0.01 and rv <= 0.01 and bin_ab <= 0.01 and eps_c * (H_X1 - CO) < 3.0
    rows.append(K.row("기울어짐: 원통 두 쪽·롤러가 구멍 틈만큼 기울어도(여러 방향) 롤러가 홈 벽에 안 닿음", ok11,
                      f"원통 왼쪽 쪽은 축 꼬치 위에서 {math.degrees(eps_a):.2f}도(꼭 끼는 구멍 틈 ÷ 길이 {2 * HL:g}) 기울고 오른쪽 쪽도 함께 기울어요. 오른쪽 쪽은 거기에 더해 통 끝 한 점이 왼쪽 쪽 판에 닿은 채 반대쪽이 볼록한 통에 닿을 때까지 {math.degrees(eps_b):.2f}도 들려요(네 방향, 들린 오른쪽 쪽과 왼쪽 쪽 겹침 {bin_ab:.4f}). "
                      f"롤러는 핀 꼬치 위에서 {math.degrees(eps_r):.1f}도(구멍 틈 ÷ 롤러 높이 {ROL_H:g}) 기울어 아래 모서리가 홈 바닥에 닿아 들려요. 원통 둘의 16 가지 기울기, 12 각도, 롤러 두 방향마다 막대를 옆으로 0.4 mm, 롤러를 위로 0.3 mm 안에서 옮겨 겹치지 않는 자리를 찾으면 가장 큰 겹침 {tv:.4f} {twho if tv >= 1e-4 else ''}(막대가 가장 많이 옮겨 간 거리 {shift:.1f} mm, 롤러가 들린 높이 {lift:.2f} mm), "
                      f"원통은 곧고 롤러만 네 방향으로 기울여 10도마다 본 겹침 {rv:.4f} 세제곱밀리미터. "
                      f"크랭크 통은 옆판 구멍 속에서 {math.degrees(eps_c):.2f}도까지 기울어 손잡이 끝이 {eps_c * (H_X1 - CO):.1f} mm 흔들려요"))
    # 12. 조립 순서
    aw, awhere = 0.0, ""

    def path(moving, fixed, nm, moves):
        nonlocal aw, awhere
        for d in moves:
            mt = moving.translate(d)
            for b_, mb in fixed.items():
                bb1, bb2 = mt.bounding_box(), mb.bounding_box()
                if any(bb1[i] > bb2[i + 3] or bb2[i] > bb1[i + 3] for i in range(3)):
                    continue
                v = vol(mt ^ mb)
                if v > aw:
                    aw, awhere = v, f"{nm}와 {NM.get(b_, b_)} ({d[0]:g}, {d[1]:g}, {d[2]:g}) 만큼 덜 들어갔을 때"
    base_set = {k: S[k] for k in ("board", "base")}
    path(S["frame"], base_set, "받침틀", [(0, 0, d) for d in (0.5, 5.0, 20.0)])
    for nm in FIX_H:
        path(S["sk" + nm], dict(base_set, frame=S["frame"]), f"{nm} 꼬치", [(0, 0, -d) for d in (0.5, 5.0, 10.0, 14.0)])
    f1 = dict(base_set, frame=S["frame"], **{"sk" + n: S["sk" + n] for n in FIX_H})
    path(bar_asm(0.0), f1, "막대", [(d, 0, 0) for d in (0.5, 5.0, 15.0, 30.0, 45.0, 60.0, 75.0)])
    f2 = dict(f1, bar=bar_asm(0.0))
    for d in (0.3, 1.5, 3.0, 10.0, 20.0, 30.0):
        v = vol(drum_b_local().translate((0, 0, d)) ^ drum_a_local())
        if v > aw:
            aw, awhere = v, f"원통 두 쪽을 {d:g} mm 덜 끼웠을 때"
    TH_A = 0.0
    drum_ab = drum_a(TH_A) + drum_b(TH_A)
    path(drum_ab, f2, "원통", [(0, 0, d) for d in (0.5, 3.0, 10.0, 25.0, 45.0, 75.0)])
    f3 = dict(f2, A=drum_a(TH_A), B=drum_b(TH_A))
    path(crank(TH_A), f3, "크랭크", [(d, 0, 0) for d in (0.5, 3.0, 8.0, 15.0, 25.0)])
    f4 = dict(f3, crank=crank(TH_A))
    path(axle(), f4, "축 꼬치", [(d, 0, 0) for d in (0.5, 10.0, 30.0, 50.0, 76.0)])
    f5 = dict(f4, axle=axle())
    path(ring_l(), f5, "멈춤 고리", [(-d, 0, 0) for d in (0.5, 3.0, 6.0)])
    f6 = dict(f5, ring=ring_l())
    xp_a = mid_x(TH_A)
    f6["bar"] = bar_asm(xp_a)
    rmv = []
    lift_in = (YC + R_OUT + 0.2) - ROL_Y0
    for dy in (0.5, 2.0, lift_in):
        rmv.append((0, dy, 0))
    for dz in (5.0, 10.0, 15.0, 20.0, 30.0):
        ysurf = YC + math.sqrt(max(R_OUT ** 2 - max(0.0, dz - R_ROL) ** 2, 0.0))
        rmv.append((0, max(lift_in, ysurf + 0.2 - ROL_Y0), dz))
    path(roller_asm(xp_a), f6, "롤러", rmv)
    f7 = dict(f6, roller=roller_asm(xp_a))
    path(pin_asm(xp_a), f7, "핀 꼬치", [(0, d, 0) for d in (0.5, 5.0, 15.0, 25.0, 26.0)])
    f8 = dict(f7, pin=pin_asm(xp_a))
    hpath = []
    for d in (0.5, 4.0, 8.5, 20.0, 41.0):
        hpath.append(handle(TH_A, d))
    for k_, hm in enumerate(hpath):
        path(hm, f8, "손잡이 꼬치", [(0, 0, 0)])
    rows.append(K.row("조립 순서: 받침틀을 뒤판에 대고 꼬치는 뒤에서, 막대는 오른쪽에서 두 창으로, 원통은 앞에서, 크랭크·축 꼬치는 오른쪽에서, 고리는 왼쪽에서, 롤러는 앞에서 원통 위로, 핀 꼬치는 위에서, 손잡이 꼬치는 오른쪽에서", aw < 1e-3,
                      f"제자리까지 3~7 자리로 나눠 넣어 볼 때 가장 큰 겹침 {aw:.4f} 세제곱밀리미터 {awhere if aw >= 1e-4 else ''}".strip()
                      + f". 롤러는 원통 윗면 위로 들어 앞에서 밀어 넣어요(막대 가운데 밑 틈 {g_mid:.1f} mm)"))
    # 13. 층 사이 응력·대나무 꼬치(손 10 뉴턴, 억지로 돌릴 때까지)
    T_hand = PUSH_N * R_H
    x_f = H_X1 - FINGER_L / 2
    cp = crank_print()

    def ld_crank(z, g):
        w = CR_X1 - z
        return PUSH_N * (x_f - w), T_hand, PUSH_N
    sb_c, zb_c, st_c, zt_c = _slice_stress(cp, np.arange(ARM_T + 0.2, CR_X1 - NOSE_X0 - 0.2, 0.4), ld_crank)
    ap = drum_a_print()

    def ld_core(z, g):
        return 0.0, T_hand, 0.0
    core_cut = ap ^ bx(-9.5, 9.5, -9.5, 9.5, 0, 2 * HL + 1)
    sb_a, _, st_a, zt_a = _slice_stress(core_cut, np.arange(TW + 0.3, 2 * HL - 0.3, 0.5), ld_core)
    # 돌기: 오른쪽 쪽 홈 벽이 손 힘 전부를 받을 때 돌기 하나가 다 받는다고 보고, 돌기 밑동 층을 잘라 굽힘
    bp = drum_b_print()
    F_tab = T_hand / TAB_R
    one_tab = K.prism(_sector(RI - 0.5, RF + 0.5, -TAB_DEG, TAB_DEG), -1, 3 * HL)
    tab_cut = bp ^ one_tab
    z_root = HL - TUBE_W0

    z_tip = z_root + TAB_L

    def ld_tab(z, g):
        return F_tab * max(0.0, z_tip - z), 0.0, F_tab              # 힘이 돌기 끝에 걸린다고 크게 봄
    sb_t, _, _, _ = _slice_stress(tab_cut, np.arange(z_root - 1.0, z_tip - 0.2, 0.2), ld_tab)
    # 받침틀: 크랭크를 10 뉴턴으로 눌러 크랭크 통이 옆판 구멍을 누르는 힘, 또는 막대를 붙잡고 억지로 돌릴 때 원통이 볼록한 통을 옆으로 미는 힘
    f_bear = PUSH_N * (x_f - BOSS_X) / (CO - BOSS_X)
    mu1_lo = 0.3 * rb / R_ROL
    r_c = (RF + R_OUT) / 2
    n_force = T_hand / (r_c * mu1_lo)               # 꼭대기 근처에서 벽이 롤러를 미는 가장 큰 힘(마찰 0.3 으로 크게)
    F_fr = max(f_bear, n_force)
    fp = frame_print() ^ bx(0.0, CO + 1, -1, CH_Z1 + 1, -1, CH_Y1 + 1)

    def ld_frame(z, g):
        y = CH_Y1 - z
        c = g.centroid
        return F_fr * max(0.0, y - YC), F_fr * abs(c.y - ZA) if y > YC else 0.0, 0.0
    sb_f, zb_f, st_f, _ = _slice_stress(fp, np.arange(0.3, CH_Y1 - YC - 2.0, 1.0), ld_frame)
    g_root = K.D.man_slice(fp, CH_Y1 - (BR_Y0 - 1.0))
    I_root = _modulus(g_root) * (CT / 2)
    defl = n_force * (BR_Y0 - YC) ** 3 / (3 * E_PLA * I_root)
    # 핀 꼬치: 막대를 붙잡고 억지로 돌리면 벽이 롤러를 미는 힘이 롤러가 벽에 닿는 높이 가운데에서 꼬치를 굽혀요
    ymb_meas = (bar_asm(0.0) ^ bx(-3, 3, 0, 200, ZA - 3, ZA + 3)).bounding_box()[1]
    y_c = YC + r_c
    pin_arm = ymb_meas - y_c
    Zsk = math.pi * K.SKEWER_D ** 3 / 32
    pin_sig = n_force * pin_arm / Zsk
    pin_tau = 4 * n_force / (3 * math.pi * K.SKEWER_D ** 2 / 4)
    SIGMAX = 10.0
    ok13 = max(sb_c, st_c, st_a, sb_t, sb_f, st_f) < SIGMAX and pin_sig < SIG_BAMBOO and pin_tau < 10.0
    rows.append(K.row(f"힘이 지나가는 길(손 {PUSH_N:g} 뉴턴, 막대를 붙잡고 억지로 돌릴 때 포함): 출력물 층 사이 응력 10 메가파스칼 미만, 대나무 꼬치 굽힘 {SIG_BAMBOO:g} 미만(081·086·102 와 같은 기준)", ok13,
                      f"크랭크는 팔을 바닥에 두고 뽑아 긴 통과 육각 끝이 세로로 서요. 층마다 잘라 손가락 자리의 힘이 만드는 굽힘(지렛대를 그 층까지 다 씀)과 비틀림 {T_hand:g} 뉴턴밀리미터를 넣으면 가장 크게 굽힘 {sb_c:.1f}, 비틀림 {st_c:.1f}. "
                      f"원통 왼쪽 쪽 육각 기둥(크랭크 육각 구멍 둘레)의 비틀림 {st_a:.1f}. 원통 오른쪽 쪽 돌기 하나가 {F_tab:.1f} 뉴턴을 다 받을 때 밑동 층 굽힘 {sb_t:.1f}. "
                      f"받침틀(뒤집어 뽑아 층이 높이마다): 크랭크 통이 지렛대로 {f_bear:.0f} 뉴턴, 억지로 돌릴 때 원통이 볼록한 통을 옆으로 {n_force:.0f} 뉴턴까지 밀어요. 큰 쪽을 옆판 층마다 넣어 굽힘 {sb_f:.1f}, 비틀림 {st_f:.1f}. "
                      f"그때 옆판이 바깥으로 휘는 거리 어림 {defl:.2f} mm(두 쪽이 그만큼 벌어져 헛도는 각만 커지고 끼지는 않아요). "
                      f"핀 꼬치(지름 {K.SKEWER_D:g}): 벽이 미는 {n_force:.0f} 뉴턴이 롤러가 벽에 닿는 높이 가운데({y_c:.1f})에서 막대 밑면({ymb_meas:.1f})까지 {pin_arm:.2f} mm 지렛대로 꼬치를 굽혀 밑동에 {pin_sig:.1f}(기준의 {100 * pin_sig / SIG_BAMBOO:.0f}퍼센트), 자르는 응력 {pin_tau:.1f}. "
                      "두 원통 쪽의 홈 벽은 미는 힘을 자기 판 쪽으로 받아 층을 누르기만 해요"))
    # 14. 꼬치
    ok14 = (all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS) and (RING_X0 - AX_X0) >= 4.0 and (RING_X0 - AX_X0) <= 8.0
            and FIX_D <= BR_Z1 - 2.5 and ARM_T >= 8 and (H_X1 - CR_X1) <= 40)
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·외팔·고리 밖으로 나온 길이", ok14,
                      f"축 꼬치 {SK_AX} mm 는 크랭크 팔 바깥 면에서 왼쪽 옆판 밖까지, 고리({RING_T} mm) 밖으로 {RING_X0 - AX_X0:.1f} mm 나와요. 크랭크 팔({ARM_T:g} mm, 꼭 끼움)과 원통 왼쪽 쪽({2 * HL:g} mm, 꼭 끼움)이 꼬치를 물고 왼쪽 옆판 구멍 속에서 돌아요. "
                      f"받침틀 고정 {SK_FIX} mm 두 개는 뒤판 {K.BOARD_T:g} mm 와 위 다리 속 {FIX_D:g} mm(두께 {BR_Z1:g}) 까지. 손잡이 {SK_H} mm 는 팔에 {ARM_T:g} mm 물리고 {H_X1 - CR_X1:g} mm 외팔(40 이하). "
                      f"핀 {SK_PIN} mm 는 막대 가운데 {YT - YMB:g} mm 꼭 끼움, 아래로 {YMB - PIN_Y0:g} mm 나와 롤러를 꿰어요"))
    # 15. 살 두께
    from draw import thin_area
    walls = {"육각 기둥과 크랭크 육각 구멍 사이": (CORE_AF - SOCK_AF) / 2, "크랭크 육각 끝과 꼬치 구멍": (NOSE_AF - K.TURN_D) / 2,
             "오른쪽 쪽 육각 구멍 통": HUB_B_R - BORE_AF / math.sqrt(3), "홈 바닥 통": RF - RI, "돌기": TAB_R1 - TAB_R0, "원통 끝 판": TW,
             "왼쪽 쪽 홈 벽 테(가장 얇은 곳)": float(tlo.min() + HL), "오른쪽 쪽 홈 벽 테": float(HL - thi.max()),
             "판 구멍과 기둥·통": min(LH_RC - LH_R - CORE_AF / math.sqrt(3), TAB_R0 - TAB_CLR - (LH_RC + LH_R), LH_RC - LH_R - HUB_B_R),
             "롤러 둘레": R_ROL - K.TURN_D / 2, "크랭크 손잡이 구멍 둘레": HB_R - K.FIT_D / 2, "볼록한 통(오른쪽)": BOSS_R - BORE_J / 2,
             "옆판 창 앞": CH_Z1 - WIN_Z1, "옆판 창 위": CH_Y1 - WIN_Y1, "고정 구멍 둘레": min(BR_Z1 - FIX_D - 0.5, FIX_PTS[0][1] - BR_Y0 - K.FIT_D / 2 * math.sqrt(2)),
             "막대 핀 구멍 옆": BAR_W / 2 - K.FIT_D / 2, "막대 창과 핀 구멍": 7.0 - K.FIT_D / 2, "막대 창과 다리": (X_STEP + 3.0) - (X_STEP - 3.5)}
    thin = {}
    for nm_, mk, zs in (("원통 왼쪽 쪽", drum_a_print(), (0.5, 1.5, 2.3, 3.5, 6.0, 10.0, 16.0, 22.0)), ("원통 오른쪽 쪽", drum_b_print(), (0.5, 2.0, 3.5, 8.0, 15.0, 21.0, 25.0, 26.5)),
                        ("크랭크", crank_print(), (1.0, 4.0, 7.5, 12.0, 20.0, 26.0)), ("받침틀", frame_print(), (1.0, 10.0, 20.0, 27.5, 33.0, 38.0, 45.0, 52.0, 60.0, 68.0, 73.0)),
                        ("막대", bar_print(), (0.5, 3.0, 5.0, 7.0, 9.5)), ("롤러", roller_print(), (0.5, 2.7, 5.0))):
        for zz in zs:
            thin[f"{nm_}(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(mk, zz))
    wmin, wname = min(walls.values()), min(walls, key=walls.get)
    tmax, tname = max(thin.values()), max(thin, key=thin.get)
    rows.append(K.row("살 두께 2 mm 이상(어디도 예외 없음)", wmin >= K.MIN_WALL - 1e-9 and tmax < 0.5,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 잘라 본 면에서 2 mm 보다 얇은 넓이 가장 큰 곳 {tmax:.2f} 제곱밀리미터({tname})"))
    # 16. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        bad = (nz < -0.72) & (zc > 0.05)
        allow = np.zeros(len(bad), bool)
        lab = p["file"][4:-4]
        if "bar" in p["file"]:
            allow = (nz < -0.99) & (np.abs(zc - (BAR_W / 2 + K.FIT_D / 2)) < 0.05)
        rest = float(ar[bad & ~allow].sum())
        ok_ov &= rest < 1.0
        rep.append(f"{lab} {rest:.1f}" + (f"(구멍 꼭대기 다리 {float(ar[bad & allow].sum()):.0f})" if allow.any() else ""))
    rows.append(K.row("서포트 없이 뽑힘(45도보다 누워 아래를 보는 면 없음, 막대 핀 구멍 꼭대기의 좁은 다리만)", ok_ov, "넓이(제곱밀리미터): " + ", ".join(rep)))
    # 17. 구멍
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.1 and abs((BORE_J - JOUR_D) / 2 - 0.2) < 1e-9 and HEX_CLR >= TAB_CLR,
                      f"롤러·왼쪽 옆판·크랭크 통 속 구멍 지름 {K.TURN_D}(도는 구멍), 받침틀 고정·원통 왼쪽 쪽·크랭크 팔·막대 구멍 {K.FIT_D}(꼭 끼움, 꼬치 {K.SKEWER_D}). "
                      f"크랭크 통 {JOUR_D:g} 와 옆판 구멍 {BORE_J:g}(한쪽 0.2), 두 쪽 돌기 틈 한쪽 {TAB_CLR:g}, 가운데 육각 틈 한쪽 {HEX_CLR:g}, 막대 창 틈 한쪽 {BAR_CLR:g}, 롤러와 홈 틈 한쪽 {CLR:g}"))
    # 18. STL
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k[4:-4]} {'예' if v else '아니요'}" for k, v in wt.items())))
    # 19. 무대 안·출력판
    sizes = {p["file"][4:-4]: p["make"]().bounding_box() for p in PARTS}
    fit_bed = all(max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and b[5] - b[2] <= K.BED - 6 and abs(b[2]) < 1e-6 for b in sizes.values())
    ok19 = fit_bed and ZA - R_OUT >= 3.3 and YC - R_OUT >= K.BASE_TOP + 20 and CH_Y1 < K.BOARD_Y[1] - 5 and H_X1 < K.BOARD_X[1]
    rows.append(K.row("무대 안·출력판 안(바닥 z = 0)", ok19,
                      f"원통 뒤 끝이 뒤판 앞 {ZA - R_OUT:g} mm, 앞 끝 {ZA + R_OUT:g} mm, 아래 끝이 바닥판 위 {YC - R_OUT - K.BASE_TOP:g} mm. 받침틀 위 끝 {CH_Y1:.1f}(뒤판 위 끝 {K.BOARD_Y[1]:g}). "
                      f"손잡이 끝 x {H_X1:g}. 가장 큰 부품 {max(max(b[3] - b[0], b[4] - b[1]) for b in sizes.values()):.0f} mm"))
    # 20. 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    bad = [t_ for t_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "뉴턴", "MPa", "손톱") if any(t_ in x for x in texts)]
    st3 = steps3d()["steps"]
    same = [s["text"] for s in st3] == GUIDE["steps"]
    sk_txt = GUIDE["steps"][0]
    sk_ok = all(f"{s['len']} mm {s['count']}개" in sk_txt for s in SKEWERS)
    rows.append(K.row("학생 글에 기호·단위 없음, 꼬치 자르기 글이 꼬치 표와 같음, 그림 단계 글이 만드는 순서 글과 같음(5~9 단계)", not bad and same and sk_ok and 5 <= len(st3) <= 9,
                      ("기호 없음" if not bad else f"있음: {bad}") + f", 꼬치 글 맞음: {'예' if sk_ok else '아니요'}, 그림 단계 {len(st3)}개, 글 같음: {'예' if same else '아니요'}"))
    return rows


def tf_vec(v, a):
    """조립 방향 → 원통 로컬 방향"""
    R = np.asarray(inv_rows(a), float)[:, :3]
    return tuple(R @ np.asarray(v, float))


def tf_pt(p, a):
    R = np.asarray(inv_rows(a), float)
    return tuple(R[:, :3] @ np.asarray(p, float) + R[:, 3])


# ═════════════════ 그림 ═════════════════
COL = dict(br=("#e2e8f0", "#475569"), drum=("#fdba74", "#c2410c"), drumb=("#fed7aa", "#c2410c"), crank=("#fcd34d", "#a16207"),
           bar=("#bbf7d0", "#15803d"), roller=("#bfdbfe", "#1d4ed8"))
SKC = ("#d9b47a", "#6b4f2a")
A_FIG = 8.0


def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """오른쪽에서 본 모습(가로 = 뒤판에서 앞으로, 왼쪽이 뒤판)"""
    return K.D.man_plan(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def _part(f, g, key, op=1.0, sw=1.1):
    fill, line = COL[key]
    f.path(g, fill, "none", 0, op)
    f.path(g, "url(#hp)", "none", 0, 0.35 * op)
    f.path(g, "none", line, sw, 1.0)


@lru_cache(None)
def _scene(a=A_FIG):
    return statics(), movers(a)


def _groove_lines(a, r=R_OUT):
    """앞에서 보이는 원통 앞쪽 반의 두 홈 벽(겉면)"""
    tlo, thi, _ = tables()
    ph = np.linspace(2, 178, 200) * DEG
    th = ph - a * DEG
    rr = np.full_like(th, r)
    xl = _wall_at(tlo, RL_A, th, rr)
    xh = _wall_at(thi, RL_B, th, rr)
    y = YC + r * np.cos(ph)
    return list(zip(xl, y)), list(zip(xh, y))


def draw_assembly():
    f = K.Fig(1060, 820)
    f.text(20, 28, f"{NO:03d} 홈 캠으로 만드는 왕복(물결 홈) — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "빗금 = 출력 부품, 갈색 = 꼬치. 원통 둘레의 물결 홈이 한 바퀴에 6번 굽이쳐요. 맨 위 홈 속의 롤러가 막대를 좌우로 밀어요.", "s", "start", px=True)
    lx = 20
    for key, nm in (("br", "받침틀"), ("drum", "원통 왼쪽 쪽"), ("drumb", "원통 오른쪽 쪽"), ("crank", "크랭크"), ("bar", "막대"), ("roller", "롤러")):
        fill, line = COL[key]
        f.raw(f'<rect x="{lx}" y="62" width="14" height="11" fill="{fill}" stroke="{line}" stroke-width="1"/>')
        f.text(lx + 19, 71, nm, "s", "start", px=True)
        lx += 40 + 11 * len(nm)
    S, mv = _scene(A_FIG)
    # ── 앞에서 ──
    f.at(330, 690, 3.2)
    f.text(330, 102, "앞에서 본 모습", "t", px=True)
    f.board(cols=("F", "S"), rows=(3, 15))
    _part(f, _front(S["frame"]), "br")
    f.path(_front(mv["axle"]), *SKC, 0.8)
    f.path(_front(mv["ring"]), "#dbe3ec", "#64748b", 0.9)
    _part(f, _front(mv["A"]), "drum")
    _part(f, _front(mv["B"] ^ bx(-HL - 1, HL + 1, 0, 200, ZA, 200)), "drumb")
    lo_l, hi_l = _groove_lines(A_FIG)
    f.polyline(lo_l, "#7c2d12", 1.4)
    f.polyline(hi_l, "#7c2d12", 1.4)
    _part(f, _front(mv["crank"]), "crank")
    f.path(_front(mv["handle"]), *SKC, 0.9)
    _part(f, _front(mv["bar"]), "bar")
    f.path(_front(mv["pin"]), *SKC, 0.9)
    _part(f, _front(mv["roller"]), "roller")
    for (hx, hy), nm in zip(FIX_PTS, FIX_H):
        f.skewer_end(hx, hy, nm, dy=-9.5)
    xp = mid_x(A_FIG)
    f.label(-8, YC - 20, -64, YC - 35, "원통(홈 캠)", "end", "s")
    f.label(lo_l[60][0], lo_l[60][1], -64, YC + 5, "물결 홈", "end", "s")
    f.label(-CO + 1, 128, -64, 145, "받침틀", "end", "s")
    f.label(xp + 3, ROL_Y0 + 2, 50, 158, "롤러(홈 속)", "start", "s")
    f.label(X_END - 4, YT - 4, 50, 148, "막대", "start", "s")
    f.label(CR_X1 - 2, YC - 10, 52, YC - 35, "크랭크", "start", "s")
    f.label(H_X1 - 6, YC + 1, 55, YC + 20, "손잡이 꼬치", "start", "s")
    f.line(xp - 14, YT + 8, xp + 14, YT + 8, "arr", True, True)
    f.text(xp, YT + 12, f"{STROKE_TXT} mm", "s")
    # ── 오른쪽에서 ──
    f.at(760, 690, 3.2)
    f.text(820, 102, "오른쪽에서 본 모습 (왼쪽이 뒤판, 크랭크는 빼고 그림)", "t", px=True)
    f.path(box(-K.BOARD_T, K.BASE_TOP, 0.0, 173.0), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0.0, 66.0, K.BASE_TOP), "#e8d3b0", "#9a7b4f", 1.0)
    _part(f, _side(mv["A"] + mv["B"]), "drum")
    _part(f, _side(mv["bar"]), "bar")
    f.path(_side(mv["pin"]), *SKC, 0.9)
    _part(f, _side(mv["roller"]), "roller")
    gbr = _side(S["frame"] ^ bx(0, CO + 1, 0, 200, -1, 100))
    f.path(gbr, COL["br"][0], "none", 0, 0.55)
    f.path(gbr, "none", COL["br"][1], 1.1)
    f.path(_side(mv["handle"]), *SKC, 0.9)
    f.text(-3, -7, "뒤판", "s")
    f.label(ZA + 24, YC - 18, 72, YC - 30, "원통", "start", "s")
    f.label(ZA + 4, YT - 3, 60, YT + 8, "막대(창 속)", "start", "s")
    f.label(8, 132, 60, 160, "받침틀 위 다리", "start", "s")
    f.dimension(0, 2, ZA, 2, f"{ZA:g}", off=(0, -6))
    f.arc_arrow(ZA, YC, R_OUT + 6, 80, 40)
    f.text(ZA + 30, YC + 34, "윗면이 앞으로", "s", "start")
    lines = [f"꼬치: {SK_FIX} mm 2개는 {', '.join(FIX_H)}(받침틀 고정), {SK_AX} mm 는 축(크랭크 ~ 원통 ~ 왼쪽 옆판, 왼쪽 끝에 고리 4 mm), {SK_PIN} mm 는 핀(롤러를 꿰어요), {SK_H} mm 는 손잡이.",
             f"손잡이로 원통을 돌리면 홈 벽이 롤러를 좌우로 밀어 막대가 한 바퀴에 {N_W}번 {STROKE_TXT} mm 를 오가요(빨간 화살표). 거꾸로 돌려도 똑같이 오가요.",
             f"원통은 왼쪽 쪽과 오른쪽 쪽을 돌기 여섯 개로 맞붙인 것이에요. 두 쪽 사이의 물결 틈이 홈이고, 롤러와 벽 사이는 한쪽 {CLR:g} mm 예요."]
    for i, ln in enumerate(lines):
        f.text(20, 750 + 19 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 홈 캠으로 만드는 왕복 조립")


def draw_parts():
    f = K.Fig(1040, 880)
    f.text(20, 28, f"{NO:03d} 홈 캠으로 만드는 왕복 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    def side(m):
        return K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))
    ap, bp = drum_a_print(), drum_b_print()
    f.at(130, 220, 1.85)
    title(130, 82, "원통 왼쪽 쪽: 위에서")
    f.printed(K.D.man_plan(ap))
    f.dimension(-R_OUT, -R_OUT - 6, R_OUT, -R_OUT - 6, f"지름 {2 * R_OUT:g}", off=(0, 14))
    f.at(330, 220, 2.3)
    title(330, 82, "옆모습(물결 홈 벽이 윗면)")
    f.printed(side(ap))
    bb = ap.bounding_box()
    f.dimension(R_OUT + 4, 0, R_OUT + 4, bb[5], f"{bb[5]:.0f}", off=(16, 4))
    f.at(560, 220, 1.85)
    title(560, 82, "원통 오른쪽 쪽: 위에서(돌기 여섯)")
    f.printed(K.D.man_plan(bp))
    f.at(760, 220, 2.3)
    title(760, 82, "옆모습(뒤집어 뽑음)")
    f.printed(side(bp))
    bb = bp.bounding_box()
    f.dimension(R_OUT + 4, 0, R_OUT + 4, bb[5], f"{bb[5]:.0f}", off=(16, 4))
    cp = crank_print()
    f.at(940, 210, 2.5)
    title(940, 82, "크랭크: 위에서")
    f.printed(K.D.man_plan(cp))
    f.dimension(0, -HUB_R - 4, R_H, -HUB_R - 4, f"{R_H:g}", off=(0, 14))
    # 받침틀: 앞에서(조립 자세)와 옆에서(뽑는 자세는 윗면이 바닥)
    fr = frame().translate((0.0, -CH_Y0, 0.0))
    f.at(170, 640, 2.5)
    title(170, 360, "받침틀: 앞에서 본 모습(한 몸)")
    f.printed(K.D.man_plan(fr))
    f.dimension(-CO, -5, CO, -5, f"{2 * CO:g}", off=(0, 14))
    f.label(-12, (BR_Y0 + CH_Y1) / 2 - CH_Y0, -40, CH_Y1 - CH_Y0 + 14, "위 다리(뒤판에 꼬치 둘)", "middle", "s")
    f.label(-BOSS_X - 3, YC - CH_Y0 + 8, -CO - 6, YC - CH_Y0 + 30, "볼록한 통", "end", "s")
    frs = K.D.man_plan(tf(fr ^ bx(0, CO + 1, -10, 200, -1, 100), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))
    f.at(400, 640, 2.5)
    title(440, 360, "오른쪽 옆판: 옆에서(왼쪽이 뒤판)")
    f.printed(frs)
    f.label(ZA, (WIN_Y0 + WIN_Y1) / 2 - CH_Y0, ZA + 18, WIN_Y1 - CH_Y0 + 12, "막대 창(밑이 V)", "start", "s")
    f.label(ZA, YC - CH_Y0 - BORE_J / 2, ZA + 16, -10, "크랭크 통 구멍", "start", "s")
    f.dimension(0, -5, CH_Z1, -5, f"{CH_Z1:g}", off=(0, 14))
    barp = bar_print()
    f.at(720, 560, 3.2)
    title(720, 360, "막대: 위에서(눕혀 뽑음)")
    f.printed(K.D.man_plan(barp))
    f.dimension(-X_END, -VH - 3, X_END, -VH - 3, f"{2 * X_END:g}", off=(0, 14))
    f.dimension(X_END + 3, -VH, X_END + 3, YT - (YLB - VH), f"{YT - (YLB - VH):g}", off=(18, 4))
    f.text(0, YT - (YLB - VH) + 3, "핀 꼬치 구멍(가운데, 세로)", "s")
    f.at(950, 560, 3.4)
    title(950, 360, "롤러")
    f.printed(K.D.man_plan(roller_print()))
    f.text(0, -R_ROL - 5, f"지름 {2 * R_ROL:g}, 높이 {ROL_H:g}", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_FIX} mm 2개, {SK_AX} mm 1개(축), {SK_PIN} mm 1개(핀), {SK_H} mm 1개(손잡이). 멈춤 고리 4 mm 1개.",
             "뽑을 부품: 원통 왼쪽 쪽, 원통 오른쪽 쪽, 받침틀, 크랭크, 막대, 롤러 각 1개. 모두 서포트 없이 뽑혀요(받침틀은 위 다리를 바닥에 대고 뒤집어 뽑아요).",
             f"홈 깊이 {DEPTH:g}, 홈 폭 = 롤러 지름 {2 * R_ROL:g} + 양쪽 틈 {2 * CLR:.1f}. 물결 진폭(가운데에서 한쪽 끝) {A_W:g}, 한 바퀴 {N_W}번 굽이침."]
    for i, ln in enumerate(rows_):
        f.text(30, 810 + 19 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 홈 캠으로 만드는 왕복 부품")


def draw_steps():
    S, mv = _scene(A_FIG)
    fr = {k: _front(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    base = box(-77, 5.5, 87, K.BASE_TOP)
    o1 = [base, fr["frame"]]
    o2 = o1 + [fr["bar"]]
    o3 = o2 + [fr["A"], fr["B"]]
    o4 = o3 + [fr["crank"]]
    o5 = o4 + [fr["axle"], fr["ring"]]
    o6 = o5 + [fr["roller"], fr["pin"]]
    o7 = o6 + [fr["handle"]]
    sk_all = list(FIX_H)
    xp = mid_x(A_FIG)
    steps = [
        dict(cap=f"꼬치를 잘라요: {SK_FIX} mm 2개, {SK_AX}·{SK_PIN}·{SK_H} mm 1개씩.", old=[base]),
        dict(cap="받침틀을 뒤판에 대고 꼬치 두 개를 뒤에서 위 다리 속까지 밀어 넣어요.", new=[fr["frame"]], old=[base], sk=sk_all),
        dict(cap="막대를 오른쪽에서 두 옆판의 창에 밀어 넣어 가운데에 둬요.", new=[fr["bar"]], old=o1, sk_old=sk_all, arrows=[(70, 130, 45, 130)]),
        dict(cap="원통 두 쪽을 돌기로 맞붙여 앞에서 두 볼록한 통 사이로 밀어 넣어요.", new=[fr["A"], fr["B"]], old=o2, sk_old=sk_all),
        dict(cap="크랭크의 긴 통을 오른쪽 옆판 구멍에 넣어 육각 끝을 원통에 끼워요.", new=[fr["crank"]], old=o3, sk_old=sk_all, arrows=[(75, YC - 25, 50, YC - 25)]),
        dict(cap=f"{SK_AX} mm 축 꼬치를 크랭크 바깥에서 왼쪽 옆판까지 꿰고 왼쪽 끝에 고리를 끼워요.", new=[fr["axle"], fr["ring"]], old=o4, sk_old=sk_all, arrows=[(60, YC + 30, 40, YC + 30)]),
        dict(cap="롤러를 원통 맨 위 홈에 넣고 핀 꼬치를 위에서 꽂아 꿰어요.", new=[fr["roller"], fr["pin"]], old=o5, sk_old=sk_all, arrows=[(xp, YT + 20, xp, YT + 4)]),
        dict(cap=f"크랭크 팔의 작은 구멍에 {SK_H} mm 손잡이 꼬치를 끼워요.", new=[fr["handle"]], old=o6, sk_old=sk_all, arrows=[(H_X1 + 10, YC + R_H * math.cos(A_FIG * DEG) + 7, H_X1 - 12, YC + R_H * math.cos(A_FIG * DEG) + 7)]),
        dict(cap=f"손잡이로 원통을 돌려요. 한 바퀴에 막대가 {N_W}번 오가요.", old=o7, sk_old=sk_all, arrows=[(xp - 12, YT + 10, xp + 12, YT + 10), (xp + 12, YT + 10, xp - 12, YT + 10)],
             spin=[(CR_X1 + 4, YC, 8, 200, 340)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 홈 캠으로 만드는 왕복 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "S"), rows=(3, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각(조립 좌표, 그림 자세 원통 8도)."""
    S, mv = _scene(A_FIG)
    gd = GUIDE["steps"]
    sk = [dict(kind="skewer", len=SK_FIX, at=nm, solid=S["sk" + nm]) for nm in FIX_H]
    return dict(
        turn=0,
        view=dict(az=-6, el=32, zoom=1.25),
        steps=[
            dict(text=gd[0], add=[]),
            dict(text=gd[1], add=[dict(kind="print", file="107-frame.stl", solid=S["frame"])] + sk),
            dict(text=gd[2], add=[dict(kind="print", file="107-bar.stl", solid=mv["bar"])]),
            dict(text=gd[3], add=[dict(kind="print", file="107-drum-a.stl", solid=mv["A"]),
                                  dict(kind="print", file="107-drum-b.stl", solid=mv["B"])]),
            dict(text=gd[4], add=[dict(kind="print", file="107-crank.stl", solid=mv["crank"])]),
            dict(text=gd[5], add=[dict(kind="skewer", len=SK_AX, solid=mv["axle"]), dict(kind="ring", t=RING_T, solid=mv["ring"])]),
            dict(text=gd[6], add=[dict(kind="print", file="107-roller.stl", solid=mv["roller"]),
                                  dict(kind="skewer", len=SK_PIN, solid=mv["pin"])]),
            dict(text=gd[7], add=[dict(kind="skewer", len=SK_H, solid=mv["handle"])]),
            dict(text=gd[8], add=[]),
        ],
    )
