# 139 내부 랙 틀과 피니언 — 출력만으로 만들기(구멍판).
# 3D 모델 src/mm507/models/m139.ts, 키트 src/mm507/kit/k139.ts(K139·motion139·rackPath139·rackOutline139), 설계표 docs/mm507-sheets/139.md.
# 원본: 한 방향으로 도는 피니언(이 12개, 모듈 0.032 = 1.6 mm, 축 고정)이 스타디움 꼴 내부 랙(안둘레 전체에 이 41개 — 곧은 변 둘 + 끝 반원 둘)을
#   차례로 물어, 랙이 틀 창 안에서 위아래로(±11.4 mm) 미끄러지고 틀이 바닥 위를 바퀴로 굴러 왕복한다(행정 59.9 mm).
#   위의 크랭크 둘 + 동기 바 + 링크 둘(평행 사변형)은 구동이 아니라 랙을 수평으로 매다는 안내다(설계표 5번).
#   ※ 검토에서 뺐다: 이 안내는 랙의 가로 자리를 정하지 못하고(자유도 2 가 남음) 기울지 않게만 하는데, 그 일은 랙 바퀴 둘이 이미 하므로
#     겹친 구속이었다(부품 5개·꼬치 6개·고리 2개). 랙 바퀴 대신 이 안내 + 미끄럼 옆 벽으로 하면 잠김이 0.77 에 못 미친다(check 5 의 숫자).
# 출력으로 바꾼 곳(학생 말 풀이는 GUIDE.simplify):
#   · 안내 홈(119 본보기): 랙 뒤층에 피니언 중심이 랙에 대해 다니는 길(반지름 11.4 스타디움)을 따라 닫힌 홈을 팠다. 피니언 뒤 꼬치에 끼운 홈 바퀴가
#     홈 속을 굴러, 랙 끝에서 반대쪽 줄로 넘어가는 길을 홈 모양이 정한다(원본은 식으로 정함).
#   · 피니언 굴대: 홈의 안쪽 섬이 랙 뒤판에 붙어 있어야 하므로 굴대가 뒤에서 랙을 꿰뚫을 수 없다. 그래서 피니언과 한 몸인 굴대(지름 11)가
#     앞쪽 받침(길과 한 몸)의 구멍에서 돌고, 그 앞 D 꼴 끝에 손잡이 팔을 끼운다(119 와 같은 묶음).
#   · 틀: 판(창 + 바퀴 굴대 둘 + 랙 바퀴 세로 홈 둘, 한 몸). 랙에 붙은 랙 바퀴 둘(왼쪽 위·오른쪽 아래, 점대칭)이 틀 홈 속을
#     위아래로 굴러 랙이 틀에 대해 위아래로만 가고 기울지 않는다(미끄럼 옆 벽은 끝 반원에서 0.65 쯤에 잠겨 바퀴로 바꿈).
#     틀 바퀴는 바닥판 위를 굴러가고, 길(받침과 한 몸)의 턱이 위·앞을 막는다. 받침은 발 꼬치(뒤판 K2)와 길 꼬치 둘(바닥판)로 선다.
# 좌표(mm): x 오른쪽 +, y 위 +(책상 0, 바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0). 랙 자기 좌표: 원점 = 랙 가운데.
# 피니언 각 θ(라디안): 모델 motion139 의 theta 그대로(피니언은 앞에서 보아 시계로 −θ 만큼 돈다).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 139
NAME = "내부 랙 틀과 피니언"
MODEL = "m139"
DEG = math.pi / 180
TAU = 2 * math.pi
PA = 20 * DEG

# ═════════════════ 원본 치수(k139.ts K139 × 50) ═════════════════
M = 0.032 * K.UNIT                       # 모듈 1.6
Z_P = 12                                 # 피니언 잇수
N_RACK = 41                              # 랙 잇수(안둘레 전체)
B = 0.42 * K.UNIT                        # 끝 반원 피치 반지름 21
RP = Z_P * M / 2                         # 피니언 피치 반지름 9.6
H = (N_RACK * math.pi * M - 2 * math.pi * B) / 4   # 곧은 변 반길이 18.54
L = 2 * H                                # 곧은 변 길이 37.07
D = B - RP                               # 랙이 위아래로 미끄러지는 폭(한쪽) 11.4 = 피니언 중심이 랙에 대해 다니는 길의 반지름
P_LEN = 2 * L + 2 * math.pi * B          # 안둘레 피치 둘레 = 41 × 피치
DU = (2 * L + 2 * math.pi * D) / RP      # 한 주기의 피니언 각 15.18
THETA1 = 1.6                             # 판화 자세(t = 1)
S1 = 3 * H + math.pi * B
STROKE = 2 * (H + D)                     # 틀 행정 59.87
M_PY = 1.52 * K.UNIT                     # 모델 피니언 높이 76
M_FW = 1.0 * K.UNIT                      # 모델 틀 반폭 50

# ═════════════════ 이 모양(출력용) ═════════════════
P_ADD, P_DED, P_THICK = 0.70, 1.25, 0.86  # 피니언: 이끝 0.7 모듈(이끝 두께 1.2 넘게), 이뿌리 1.25, 피치원 이 두께 비 0.86
R_ADD, R_DED, R_TP = 0.80, 1.30, 0.22     # 랙: 이끝 0.8 모듈, 이뿌리 1.3, 피치선 이 반두께 0.22 피치(키트 0.23 — 홈 틈만큼 더 파고들어도 안 끼게)
RA_P = RP + P_ADD * M
RF_P = RP - P_DED * M
RT_R = B - R_ADD * M                     # 랙 이끝선(끝 반원 가운데에서) 19.72
RR_R = B + R_DED * M                     # 랙 이뿌리선 23.08

# ═════════════════ 안내 홈·홈 바퀴(랙 자기 좌표, 가운데 곧은 선에서 잰 반지름) ═════════════════
SR = 7.0                                 # 홈 바퀴 반지름(지름 14 — 검토: 12 에서 키워 구멍 마찰 몫을 줄임, 잠김 0.88 → 0.93). 바깥 끝(11.4 + 7 = 18.4)이 랙 이끝선(19.72) 안이라 앞에서 넣을 수 있음
G_O, G_I = 0.1, 0.5                      # 홈 바깥 벽·안쪽 벽 틈(합 0.6 = 한쪽 0.3 씩 두 번)
G_OUT = D + SR + G_O                     # 홈 바깥 벽 17.5
G_IN = D - SR - G_I                      # 홈 안쪽 벽(섬) 4.9
BORE_CL = (K.TURN_D - K.SKEWER_D) / 2    # 홈 바퀴 구멍 ↔ 꼬치 틈 0.2
DEV = (-(G_I + BORE_CL), G_O + BORE_CL)  # 피니언 중심이 길에서 벗어날 수 있는 범위(+ = 랙 이 쪽으로 깊게)
R_OUT = 25.5                             # 랙 바깥 테(가운데 곧은 선에서)

# ═════════════════ 자리 ═════════════════
PY = 75.0                                # 피니언 축 높이(모델 76 → 75: 바퀴가 바닥판 위를 굴러가게)
RW = 0.13 * K.UNIT                       # 바퀴 반지름 6.5
WX = 0.44 * K.UNIT                       # 바퀴 가로 22
WY = K.BASE_TOP + RW                     # 바퀴 축 높이 14.5
AXLE_R = K.SKEWER_D / 2                  # 틀 바퀴 굴대(틀과 한 몸, 세워 뽑힘 — 꼬치 굵기라 랙 바퀴와 같은 바퀴를 씀)
AXLE_HOLE = K.TURN_D / 2                 # 바퀴 구멍
FW = 73.0                               # 틀 반폭(원본 50 — 랙 바퀴 홈을 옆에 둠)
F_BOT, F_TOP = 14.0, 132.0               # 틀 판 아래·위(랙 바퀴 홈 둘레까지)
WIN = (44.0, 24.5, PY + 38.0)            # 창 반폭·아래·위(원본 반폭 0.879·반높이 0.76, 아래는 받침 발이 지나가게 내림)
RWH = (-55.5, 32.0)                      # 랙 바퀴(랙 자기 좌표): 왼쪽 위 (−55.5, 32), 오른쪽 아래 (55.5, −32) — 랙 가운데에 점대칭
RW_CL = 0.3                              # 랙 바퀴 ↔ 틀 홈 벽 틈(한쪽)
RW_R = 8.5                               # 랙 바퀴 반지름(크게 — 구멍 마찰이 덜 걸림)
RW_SLOT = (RW_R + RW_CL, D + 0.7 + RW_R + RW_CL)   # (홈 틈만큼 랙이 더 오르내려도 끝에 안 닿게 0.7 더)   # 틀 홈: 반폭, 반길이(랙이 ±11.4 오르내림)
TAB_W = 11.0
LUG_W = 12.0                             # 바퀴 굴대 귀
X_MAX = H + D                            # 틀이 가는 끝 29.94

# 받침(길 + 기둥 + 발, 한 몸 — 앞면을 바닥에 놓고 뽑음)
TRACK_X = 64.0                           # 길 반길이
TRACK_Y = (K.BASE_TOP, 25.3)             # 길 벽 아래·위
LIP_Y = (K.BASE_TOP + 2 * RW + 0.3, 24.3)   # 바퀴 위를 막는 턱
FLOOR_HOLES = ("바닥 G3", "바닥 O3")     # 길을 바닥판에 꽂는 꼬치(세로)
FOOT = (13.0, 25.0, 37.4)                # 발 반폭·아래·위(틀 창 속, 랙 아래)
POST_W = 10.0                            # 기둥 반폭
BOSS_R = 11.0                            # 굴대 구멍 둘레
JOUR_R = 5.5                             # 피니언 굴대 반지름(지름 11 — 검토: 10 에서 키워 꼬치 구멍·가로 구멍 둘레 살을 2.5 넘게)
J_CL = 0.2                               # 굴대 ↔ 받침 구멍 틈(한쪽)

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
Z_F = (0.0, 5.0)                         # 틀 판(뒤판에 닿아 미끄러짐)
Z_C = (5.3, 8.3)                         # 랙 뒤판(홈 바닥)
Z_G = (8.3, 13.3)                        # 랙 홈층
Z_RT = (13.3, 20.3)                      # 랙 이층
Z_RWH = (1.3, 4.8)                       # 랙 바퀴(틀 판 홈 속, 뒤판과 1.3 — 꼬치 지렛대를 짧게)
Z_TAB = (Z_C[0], 15.8)                   # 랙 바퀴 꼬치를 무는 귀
SK_RWH = (15, 0.8, 15.8)                # 랙 바퀴 꼬치(랙 귀에 꼭 낌)
Z_WH = (5.3, 9.3)                        # 바퀴
Z_TW = (9.6, 29.1)                       # 길 벽(앞면 = 받침 앞면)
Z_LIP = (6.0, 9.6 + 0.05)                # 턱(랙 바퀴가 앞으로 놀아도 안 닿게 6.0 부터)
Z_GR = (10.3, 13.5, 13.55)               # 홈 바퀴: 테 10.3~13.5(홈 바닥과 2.0, 피니언 뒷면과 0.3 — 꼬치 지렛대를 짧게)
Z_PIN = (13.8, 20.8)                     # 피니언(이 폭 겹침 6.5)
Z_POST = (21.3, 29.1)                    # 기둥(피니언 앞면과 0.5, 랙 이층 앞면과 1.0)
Z_ARM = (29.4, 39.4)                     # 손잡이 팔(받침 앞면과 0.3)
SK_STUB = (15, Z_GR[0], Z_GR[0] + 15.0)  # 홈 바퀴 꼬치(피니언 가운데 구멍에 꼭 낌, 굴대 속에서 끝남 — D 꼴 끝까지 오면 구멍이 평평한 면을 뚫음)
Z_STUB_TOP = SK_STUB[2]
D_R, D_HALF, HEX_CL = 5.4, 2.4, 0.1      # 굴대 끝 D 꼴(둥근 반지름·평평한 면까지·구멍 틈). 검토: 3.0 → 2.4 — 평평한 면이 길어져 헛도는 각 2.99 → 2.7도
Z_HEX = (Z_ARM[0], 42.4)
HUB_R = 12.0
Z_HUB = (Z_ARM[0], 42.7)
Z_XPIN = 37.0                            # 가로 꼬치 높이
SK_XPIN = 20
ARM_R = 18.0                             # 손잡이 꼬치 구멍이 축에서
ARM_W = 8.0
PAD_R = K.FIT_D / 2 + 2.5
SK_HANDLE = (30, Z_ARM[0], Z_ARM[0] + 30.0)   # 끝 59.4: 쥐는 15 mm 가 받침 앞면에서 13.2·팔 통 앞에서 떨어져야 해서 57.7 아래로는 못 줄임
SK_FLOOR = (25, 0.0, 25.0)                              # 길 꼬치(바닥판 구멍, 세로 y 0~25)
FOOT_HOLE = "K2"                                        # 받침 발을 뒤판에 꽂는 꼬치(발 앞면에서 뒤판까지)
SK_FOOT = (35, Z_POST[1] - 35.0, Z_POST[1])
SKEWERS = [
    dict(len=SK_FOOT[0], count=1, use="받침 발을 뒤판에 꽂음(발 앞면에서 뒤로)", at=[FOOT_HOLE]),
    dict(len=SK_FLOOR[0], count=2, use="길을 바닥판에 꽂음(위에서 세로로)", at=list(FLOOR_HOLES)),
    dict(len=SK_STUB[0], count=1, use="홈 바퀴 축(피니언 가운데 구멍에 꼭 끼움)", at=[]),
    dict(len=SK_HANDLE[0], count=1, use="손잡이(손잡이 팔 끝 구멍을 꿰뚫어 꼭 끼움)", at=[]),
    dict(len=SK_XPIN, count=1, use="가로 꼬치(손잡이 팔 통과 굴대 끝을 가로질러 팔이 안 빠지게)", at=[]),
    dict(len=SK_RWH[0], count=2, use="랙 바퀴 축(랙 옆 귀에 꼭 끼움)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

RHO = 1.24e-3                            # g/mm³(꽉 채움으로 잡음)
G_ACC = 9.81e-3                          # N/g
LOCK_NEED = 0.77                         # 0.5 의 1.4배에 1.1배(이 번호 과제)
HAND_N = 10.0
K_SAFE = 1.1
SIG_TOOTH, SIG_LAYER, SIG_SKEWER, SIG_PLANE = 15.0, 10.0, 35.0, 20.0
FINGER_D, FINGER_L, FINGER_GAP = 16.0, 15.0, 12.0 * 1.1
BASE_FRONT = 48.0 - K.BOARD_FRONT


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, z1):
    return cyl(K.RING_OD / 2, z0, z1, x, y, 48) - cyl(K.RING_D / 2, z0 - 1, z1 + 1, x, y, 48)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _watertight(m):
    import trimesh
    tm = K.to_mesh(m)
    buf = io.BytesIO()
    tm.export(buf, file_type="stl")
    buf.seek(0)
    t2 = trimesh.load(buf, file_type="stl")
    return bool(t2.is_watertight and t2.is_winding_consistent)


def pol(r, a):
    return (r * math.cos(a), r * math.sin(a))


def rot90(v):
    return (-v[1], v[0])


def _rot(v, a):
    c, s = math.cos(a), math.sin(a)
    return (v[0] * c - v[1] * s, v[0] * s + v[1] * c)


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def _unit(v):
    n = math.hypot(*v)
    return (v[0] / n, v[1] / n) if n > 1e-9 else (0.0, 0.0)


def rounded_box(x0, y0, x1, y1, r):
    return box(x0, y0, x1, y1).buffer(-r, quad_segs=16).buffer(r, quad_segs=16)


def stadium_r(r):
    """랙 가운데 곧은 선(길이 L)에서 r 만큼 떨어진 곳까지(스타디움)"""
    return LineString([(-H, 0.0), (H, 0.0)]).buffer(r, quad_segs=96)


# ═════════════════ 움직임(k139 motion139 그대로, mm) ═════════════════
def rack_path(s):
    """랙 피치선 위의 점과 바깥 법선(s = 0 이 윗변 오른끝, −x 쪽으로 나아감 — k139 rackPath139)"""
    ss = s % P_LEN
    if ss < L:
        return (H - ss, B), (0.0, 1.0)
    if ss < L + math.pi * B:
        psi = math.pi / 2 + (ss - L) / B
        return (-H + B * math.cos(psi), B * math.sin(psi)), (math.cos(psi), math.sin(psi))
    if ss < 2 * L + math.pi * B:
        return (-H + (ss - L - math.pi * B), -B), (0.0, -1.0)
    psi = -math.pi / 2 + (ss - 2 * L - math.pi * B) / B
    return (H + B * math.cos(psi), B * math.sin(psi)), (math.cos(psi), math.sin(psi))


def motion(theta):
    """피니언 각 → (s 접점의 랙 위 자리, 틀·랙 X, 랙 Y, 구간). k139 motion139 그대로"""
    uu = (theta - THETA1) % DU
    uC, uD, uA = H / RP, math.pi * D / RP, L / RP
    if uu < uC:
        seg, s = "bottom", S1 + uu * RP
    elif uu < uC + uD:
        seg, s = "right", 2 * L + math.pi * B + (uu - uC) * RP * (B / D)
    elif uu < uC + uD + uA:
        seg, s = "top", (uu - uC - uD) * RP
    elif uu < uC + 2 * uD + uA:
        seg, s = "left", L + (uu - uC - uD - uA) * RP * (B / D)
    else:
        seg, s = "bottom", L + math.pi * B + (uu - uC - 2 * uD - uA) * RP
    if seg == "top":
        X, Y = s - H, -D
    elif seg == "left":
        psi = math.pi / 2 + (s - L) / B
        X, Y = H - D * math.cos(psi), -D * math.sin(psi)
    elif seg == "bottom":
        X, Y = H - (s - L - math.pi * B), D
    else:
        psi = -math.pi / 2 + (s - 2 * L - math.pi * B) / B
        X, Y = -H - D * math.cos(psi), -D * math.sin(psi)
    return s, X, Y, seg


GAMMA = (S1 / (math.pi * M)) % 1                       # 랙 이 위상(k139 K139_GAMMA)
BETA0 = (1.5 * math.pi + THETA1) % (TAU / Z_P)          # 피니언 위상(k139 K139_BETA0)


def spin_of(theta):
    """피니언 돈 각(앞에서 보아 반시계 +). 이 0 의 가운데가 +x 일 때 0"""
    return -theta + BETA0 + math.pi / Z_P


def pose(theta):
    s, X, Y, seg = motion(theta)
    return X, Y, spin_of(theta)


def locus(theta):
    """랙 자기 좌표의 피니언 중심(=(−X, −Y))과 그 자리에서 길의 바깥 법선(랙 이 쪽)"""
    s, X, Y, seg = motion(theta)
    px, py = -X, -Y
    if abs(px) <= H:
        n = (0.0, 1.0 if py > 0 else -1.0)
    else:
        cx = H if px > 0 else -H
        n = _unit((px - cx, py))
    return (px, py), n


def path_locate(px, py):
    """랙 자기 좌표의 점 → 길(반지름 D 스타디움)에서 바깥으로 떨어진 양, 바깥 법선"""
    if abs(px) <= H:
        return abs(py) - D, (0.0, 1.0 if py >= 0 else -1.0)
    cx = H if px > 0 else -H
    r = math.hypot(px - cx, py)
    return r - D, ((px - cx) / r, py / r)


# ═════════════════ 이 모양 ═════════════════
def involute_tooth(Z, rp, ra, rf, c, thick):
    rb = rp * math.cos(PA)
    inv = lambda a: math.tan(a) - a  # noqa: E731
    psiP = math.pi / (2 * Z) * thick

    def psi(R):
        return psiP + inv(PA) if R <= rb else psiP + inv(PA) - inv(math.acos(rb / R))
    r_tip = ra
    min_psi = 0.05 * TAU / Z
    if psi(ra) < min_psi:
        lo, hi = max(rb, rf), ra
        for _ in range(40):
            mid = (lo + hi) / 2
            if psi(mid) > min_psi:
                lo = mid
            else:
                hi = mid
        r_tip = lo
    radii = []
    r0 = max(rf, min(rb, r_tip))
    if rf < r0 - 1e-9:
        radii.append(rf)
    n = 7
    radii += [r0 + (r_tip - r0) * k / n for k in range(n + 1)]
    out = [pol(R, c - psi(R)) for R in radii]
    pt = psi(r_tip)
    out += [pol(r_tip, c - pt / 3), pol(r_tip, c + pt / 3)]
    out += [pol(R, c + psi(R)) for R in reversed(radii)]
    return out


@lru_cache(None)
def pinion_outline():
    """피니언 윤곽(이 0 의 가운데 = +x, 반시계)"""
    out = []
    step = TAU / Z_P
    for i in range(Z_P):
        out += involute_tooth(Z_P, RP, RA_P, RF_P, i * step, P_THICK)
        out.append(pol(RF_P, (i + 0.5) * step))
    return orient(Polygon(out).buffer(0))


@lru_cache(None)
def rack_inner():
    """내부 랙의 안쪽 이 윤곽(이 41개를 스타디움 피치선을 따라 감음 — k139 rackOutline139 와 같은 사다리꼴 이, 이 사이를 잘게 나눔)"""
    p = math.pi * M
    t = math.tan(PA)
    ha, hf, tp = R_ADD * M, R_DED * M, R_TP
    ut, ur = tp - ha * t / p, tp + hf * t / p
    prof = [(-0.5, hf), (-ur, hf), (-tp, 0.0), (-ut, -ha), (ut, -ha), (tp, 0.0), (ur, hf)]
    out = []
    for k in range(N_RACK):
        for a, b_ in zip(prof, prof[1:] + [(0.5, hf)]):
            nseg = 6
            for j in range(nseg):
                u = a[0] + (b_[0] - a[0]) * j / nseg
                off = a[1] + (b_[1] - a[1]) * j / nseg
                q, n = rack_path((k + GAMMA + u) * p)
                pt = (q[0] + n[0] * off, q[1] + n[1] * off)
                if not out or math.hypot(pt[0] - out[-1][0], pt[1] - out[-1][1]) > 1e-3:
                    out.append(pt)
    return orient(Polygon(out).buffer(0).simplify(0.002))


@lru_cache(None)
def teeth_ring():
    """랙 이층 평면(바깥 테 − 안쪽 이 윤곽)"""
    return stadium_r(R_OUT).difference(rack_inner())


# ═════════════════ 물림을 실제 윤곽으로 ═════════════════
@lru_cache(None)
def _rack_tiles():
    rk = teeth_ring()
    tiles = []
    for i in range(-6, 6):
        for j in range(-3, 3):
            t = rk.intersection(box(i * 8.0, j * 10.0, (i + 1) * 8.0, (j + 1) * 10.0))
            if not t.is_empty and t.area > 1e-6:
                tiles.append(t)
    return tiles, shapely.STRtree(tiles)


@lru_cache(None)
def _pinion_rot(k):
    return affinity.rotate(pinion_outline(), k * 0.05, origin=(0, 0))


def mesh_overlap(spin, px, py, eps=0.0):
    """피니언(돈 각 spin, 랙 자기 좌표 중심 px, py)과 랙 이의 겹친 넓이(제곱 mm). eps: 랙이 바퀴 홈 틈만큼 기운 각(라디안) —
    피니언 중심은 홈이 길 둘레에 붙잡으므로 랙 자기 좌표에서 피니언이 그만큼 덜 돈 것과 같음"""
    spin = spin - eps
    k = int(round(math.degrees(spin) / 0.05)) % int(360 / 0.05)
    g = affinity.translate(_pinion_rot(k), px, py)
    tiles, tree = _rack_tiles()
    a = 0.0
    for i in tree.query(g):
        t = tiles[int(i)]
        if t.intersects(g):
            a += t.intersection(g).area
    return a


def theta_grid(n):
    return [THETA1 + DU * (i + 0.5) / n for i in range(n)]


# ═════════════════ 입체(조립 좌표) ═════════════════
def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def cross_hole(r, zc, ang, length, up=1.0):
    """축(원점)을 지나 xy 평면에서 각 ang 쪽으로 뚫는 가로 구멍(z = zc). 눈물 끝이 up(+1: +z) 쪽"""
    g = teardrop(0.0, 0.0, r)
    m = K.prism(g, -length / 2, length / 2)
    m = m.rotate((90, 0, 0))
    if up < 0:
        m = m.rotate((180, 0, 0))
    return m.rotate((0, 0, math.degrees(ang) + 90)).translate((0, 0, zc))


@lru_cache(None)
def floor_plan():
    return stadium_r(R_OUT)


@lru_cache(None)
def channel():
    """안내 홈(랙 자기 좌표): 길에서 −(SR + G_I) ~ +(SR + G_O)"""
    return stadium_r(G_OUT).difference(stadium_r(G_IN))


@lru_cache(None)
def tab_plan():
    """랙 바퀴 꼬치를 무는 옆 귀 둘(점대칭)"""
    """랙 끝에서 옆으로 나간 뒤 위·아래로 꺾음 — 아래 귀가 받침 발·길을 비켜 감"""
    out = []
    for p in (RWH, (-RWH[0], -RWH[1])):
        sx, sy = (1 if p[0] > 0 else -1), (1 if p[1] > 0 else -1)
        path = LineString([(sx * (H + 10.0), sy * 8.0), (p[0], sy * 8.0), p])
        out.append(path.buffer(TAB_W / 2, quad_segs=16))
    return unary_union(out)


@lru_cache(None)
def rack_plan_all():
    return floor_plan().union(tab_plan())


@lru_cache(None)
def rack_local():
    """랙(자기 좌표, z 는 조립 그대로): 뒤판 + 홈층 + 이층 + 옆 귀 둘(랙 바퀴 꼬치 구멍), 한 몸"""
    m = (K.prism(floor_plan(), Z_C[0], Z_C[1]) + K.prism(floor_plan().difference(channel()), Z_G[0] - 0.1, Z_G[1])
         + K.prism(teeth_ring(), Z_RT[0] - 0.1, Z_RT[1])
         + K.prism(tab_plan().difference(floor_plan().buffer(-1.0)), Z_C[0], Z_TAB[1]))
    for p in (RWH, (-RWH[0], -RWH[1])):
        m = m - cyl(K.FIT_D / 2, Z_C[0] - 1, Z_TAB[1] + 1, *p, 48)
    return m


def rack_solid(X, Y, dz=0.0):
    return rack_local().translate((X, PY + Y, dz))


def rack_print():
    return _place(rack_local())


@lru_cache(None)
def groove_roller_local():
    m = cyl(SR, Z_GR[0], Z_GR[1] + 0.05, n=96) + cyl(K.TURN_D / 2 + 2.0, Z_GR[1], Z_GR[2], n=48)
    return m - cyl(K.TURN_D / 2, Z_GR[0] - 1, Z_GR[2] + 1, n=48)


def groove_roller_solid(dx=0.0, dy=0.0, dz=0.0):
    return groove_roller_local().translate((dx, PY + dy, dz))


def groove_roller_print():
    return _place(groove_roller_local())


def hex_plan(grow=0.0):
    """굴대 끝 D 꼴(둥근 끝의 두 면을 깎음). grow: 구멍 틈"""
    return Point(0, 0).buffer(D_R + grow, quad_segs=48).intersection(box(-D_R - 1, -D_HALF - grow, D_R + 1, D_HALF + grow))


TH_ASM = THETA1                          # 조립 자세: 판화 자세(틀 가운데, 피니언이 랙 아랫변 가운데)
ARM_PHI = math.pi / 2 - spin_of(TH_ASM)  # 조립 자세에서 손잡이 팔이 곧장 위


def arm_angle(spin):
    return spin + ARM_PHI


@lru_cache(None)
def gear_local():
    """피니언 + 굴대 + D 꼴 끝(자기 좌표: 원점 = 축, z 조립 그대로, 돈 각 0), 가운데 꼬치 구멍, 끝 가로 구멍"""
    gear = K.prism(pinion_outline(), Z_PIN[0], Z_PIN[1])
    r0 = RF_P - 0.1
    z0 = Z_PIN[1] - 0.6
    prof = [(0.0, z0), (r0, z0), (JOUR_R, Z_PIN[1]), (JOUR_R, Z_ARM[0]), (0.0, Z_ARM[0])]
    jour = mf.CrossSection([prof]).revolve(64)
    hx = K.prism(affinity.rotate(hex_plan(), math.degrees(ARM_PHI), origin=(0, 0)), Z_ARM[0] - 0.1, Z_HEX[1])
    r = K.FIT_D / 2
    roof = mf.Manifold.cylinder(1.15 * r, r, 0.01, 48).translate((0, 0, Z_STUB_TOP - 0.01))
    xh = cross_hole(K.TURN_D / 2, Z_XPIN, ARM_PHI + math.pi / 2, 2 * D_R + 4, 1.0)
    return gear + jour + hx - cyl(r, Z_PIN[0] - 1.0, Z_STUB_TOP, n=48) - roof - xh


@lru_cache(None)
def arm_plan():
    return unary_union([K.stadium((0.0, 0.0), (ARM_R, 0.0), ARM_W), Point(0, 0).buffer(HUB_R, quad_segs=48),
                        Point(ARM_R, 0.0).buffer(PAD_R, quad_segs=32)])


@lru_cache(None)
def arm_local():
    """손잡이 팔(자기 좌표, 돈 각 0): 가운데 통 + 팔, D 꼴 구멍, 가로 꼬치 구멍(꼭 낌), 끝에 손잡이 구멍"""
    lever = unary_union([K.stadium((HUB_R - 2.0, 0.0), (ARM_R, 0.0), ARM_W), Point(ARM_R, 0.0).buffer(PAD_R, quad_segs=32)])
    plan = affinity.rotate(lever, math.degrees(ARM_PHI), origin=(0, 0))
    m = K.prism(plan, *Z_ARM) + cyl(HUB_R, Z_HUB[0], Z_HUB[1], n=96)
    hx = K.prism(affinity.rotate(hex_plan(HEX_CL), math.degrees(ARM_PHI), origin=(0, 0)), Z_ARM[0] - 1.0, Z_HUB[1] + 1.0)
    hp = pol(ARM_R, ARM_PHI)
    xh = cross_hole(K.FIT_D / 2, Z_XPIN, ARM_PHI + math.pi / 2, 2 * HUB_R + 2, 1.0)
    return m - (hx + xh) - cyl(K.FIT_D / 2, Z_ARM[0] - 1.0, Z_ARM[1] + 1.0, *hp, 48)


@lru_cache(None)
def xpin_local():
    m = mf.Manifold.cylinder(SK_XPIN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((0, 0, -SK_XPIN / 2))
    return m.rotate((0, 90, 0)).rotate((0, 0, math.degrees(ARM_PHI) + 90)).translate((0, 0, Z_XPIN))


@lru_cache(None)
def pinion_local():
    return gear_local() + arm_local()


def pinion_solid(spin, dx=0.0, dy=0.0, dz=0.0):
    return pinion_local().rotate((0, 0, math.degrees(spin))).translate((dx, PY + dy, dz))


def xpin_solid(spin, dz=0.0):
    return xpin_local().rotate((0, 0, math.degrees(spin))).translate((0.0, PY, dz))


def crank_xy(spin, dx=0.0, dy=0.0):
    a = arm_angle(spin)
    return (dx + ARM_R * math.cos(a), PY + dy + ARM_R * math.sin(a))


def stub_solid(dx=0.0, dy=0.0, dz=0.0):
    return _sk(dx, PY + dy, SK_STUB[1] + dz, SK_STUB[2] + dz)


def handle_solid(spin, dx=0.0, dy=0.0, dz=0.0):
    return _sk(*crank_xy(spin, dx, dy), SK_HANDLE[1] + dz, SK_HANDLE[2] + dz)


def pinion_print():
    return _place(gear_local())


def arm_print():
    return _place(arm_local())


# ─────── 틀(자기 좌표 = 조립 좌표에서 X = 0) ───────
@lru_cache(None)
def slot_plan(sx):
    """틀 판의 랙 바퀴 홈(sx = −1 왼쪽: 바퀴가 랙 위쪽, +1 오른쪽: 아래쪽)"""
    x, y = sx * -RWH[0], PY - sx * RWH[1]
    return rounded_box(x - RW_SLOT[0], y - RW_SLOT[1], x + RW_SLOT[0], y + RW_SLOT[1], RW_SLOT[0] - 0.01)


@lru_cache(None)
def frame_plan():
    outer = rounded_box(-FW, F_BOT, FW, F_TOP, 3.0)
    for sx in (-1, 1):
        outer = outer.union(rounded_box(sx * WX - LUG_W / 2, WY - LUG_W / 2, sx * WX + LUG_W / 2, F_BOT + 2.0, 3.0))
    win = rounded_box(-WIN[0], WIN[1], WIN[0], WIN[2], 2.0)
    return outer.difference(win).difference(slot_plan(-1)).difference(slot_plan(1))


@lru_cache(None)
def frame_local():
    """틀: 판(창 + 랙 바퀴 홈 둘) + 바퀴 굴대 둘(한 몸)"""
    m = K.prism(frame_plan(), *Z_F)
    for sx in (-1, 1):
        m = m + cyl(AXLE_R, Z_F[1] - 0.1, Z_WH[1], sx * WX, WY, 48)
    return m


def frame_solid(X, dy=0.0, dz=0.0):
    return frame_local().translate((X, dy, dz))


def frame_print():
    return _place(frame_local())


@lru_cache(None)
def wheel_local():
    return cyl(RW, *Z_WH, n=96) - cyl(AXLE_HOLE, Z_WH[0] - 1, Z_WH[1] + 1, n=48)


def wheels(X, dy=0.0, dz=0.0):
    return [wheel_local().translate((X + sx * WX, WY + dy, dz)) for sx in (-1, 1)]


def rack_wheel_xy(X, Y):
    return [(X + RWH[0], PY + Y + RWH[1]), (X - RWH[0], PY + Y - RWH[1])]


@lru_cache(None)
def rack_wheel_local():
    return cyl(RW_R, *Z_RWH, n=96) - cyl(AXLE_HOLE, Z_RWH[0] - 1, Z_RWH[1] + 1, n=48)


def rack_wheel_print():
    return _place(rack_wheel_local())


def rack_wheels(X, Y, dz=0.0):
    return [rack_wheel_local().translate((x, y, dz)) for x, y in rack_wheel_xy(X, Y)]


def rack_wheel_skewers(X, Y, dz=0.0):
    return [_sk(x, y, SK_RWH[1] + dz, SK_RWH[2] + dz) for x, y in rack_wheel_xy(X, Y)]


def wheel_print():
    return _place(wheel_local())


# ─────── 받침(길 + 발 + 기둥, 한 몸) ───────
@lru_cache(None)
def post_plan():
    bar = box(-POST_W, FOOT[2] - 1.0, POST_W, PY)
    return unary_union([bar, Point(0, PY).buffer(BOSS_R, quad_segs=64)])


@lru_cache(None)
def support_solid():
    """받침(조립 자리): 길 벽(바닥판 위) + 바퀴 위 턱 + 발(틀 창 속, 뒤판까지) + 기둥(굴대 구멍)"""
    wall = K.prism(box(-TRACK_X, TRACK_Y[0], TRACK_X, TRACK_Y[1]), *Z_TW)
    lip = K.prism(box(-TRACK_X, LIP_Y[0], TRACK_X, LIP_Y[1]), *Z_LIP)
    foot = K.prism(box(-FOOT[0], FOOT[1], FOOT[0], FOOT[2]), 0.0, Z_POST[1])
    neck = K.prism(box(-FOOT[0], TRACK_Y[1] - 1.0, FOOT[0], FOOT[1] + 0.5), Z_TW[0], Z_POST[1])
    post = K.prism(post_plan(), *Z_POST)
    m = wall + lip + foot + neck + post - cyl(JOUR_R + J_CL, Z_POST[0] - 1, Z_POST[1] + 1, 0.0, PY, 96)
    for h in FLOOR_HOLES:
        x, zc = K.hole(h)
        m = m - _floor_hole(x, zc)
    m = m - cyl(K.FIT_D / 2, -1.0, Z_POST[1] + 1.0, *K.hole(FOOT_HOLE), 48)      # 발 꼬치는 발에도 꼭 낌(받침이 앞으로 넘어지려 할 때 바로 받게)
    return m


def _floor_hole(x, zc):
    """바닥판 구멍 위로 세운 길 꼬치 구멍(y 방향, 헐거움 — 길 꼬치는 가로·앞뒤만 받고 위로 뽑히는 힘을 받지 않게). 뽑는 자세(앞면이 바닥)에서 위가 뾰족하게: 눈물 끝이 −z(뽑을 때 위)"""
    g = teardrop(0.0, 0.0, K.TURN_D / 2)                          # 평면 (u, v): v 가 뾰족
    m = K.prism(g, TRACK_Y[0] - 1, TRACK_Y[1] + 1)               # (u, v, w): w = 구멍 길이
    m = m.rotate((90, 0, 0))                                     # (u, v, w) → (u, −w, v): 길이가 −y, 뾰족한 쪽 +z
    m = m.mirror((0, 0, 1)).mirror((0, 1, 0))                    # 길이 +y, 뾰족한 쪽 −z
    return m.translate((x, 0.0, zc))


def support_print():
    """앞면(길 벽·발·기둥 앞면)을 바닥에"""
    return _place(support_solid().rotate((180, 0, 0)))


def floor_skewer(h):
    x, zc = K.hole(h)
    return mf.Manifold.cylinder(SK_FLOOR[2] - SK_FLOOR[1], K.SKEWER_D / 2, K.SKEWER_D / 2, 32).rotate((-90, 0, 0)).translate((x, SK_FLOOR[1], zc))


PARTS = [
    dict(file="139-rack.stl", label="내부 랙(안둘레 이 41개 + 안내 홈 + 뒤판 + 귀 둘, 한 몸)", count=1, make=rack_print,
         pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="139-frame.stl", label="직사각형 틀(창 + 랙 바퀴 홈 둘 + 바퀴 굴대 둘, 한 몸)", count=1, make=frame_print,
         pose="평평한 뒷면을 바닥에 놓고 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="139-support.stl", label="받침(바퀴 길 + 발 + 피니언 굴대 구멍 기둥, 한 몸)", count=1, make=support_print,
         pose="앞면(넓은 평평한 면)을 바닥에 놓고 뽑아요(서포트 없이 뽑혀요, 길 꼬치 구멍은 한쪽이 뾰족한 물방울 모양)"),
    dict(file="139-pinion.stl", label="피니언(이 12개) + 굴대 + D 꼴 끝(한 몸)", count=1, make=pinion_print,
         pose="피니언 뒷면을 바닥에 놓아 굴대가 위로 서게 뽑아요(서포트 없이 뽑혀요, 가로 구멍은 한쪽이 뾰족한 물방울 모양)"),
    dict(file="139-arm.stl", label="손잡이 팔(D 꼴 구멍 통 + 가로 꼬치 구멍)", count=1, make=arm_print,
         pose="팔 뒷면을 바닥에 놓고 가운데 통이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="139-groove-roller.stl", label=f"홈 바퀴(지름 {2 * SR:g})", count=1, make=groove_roller_print, pose="납작하게 눕혀 뽑아요"),
    dict(file="139-wheel.stl", label="틀 바퀴(지름 13)", count=2, make=wheel_print, pose="납작하게 눕혀 뽑아요. 2개"),
    dict(file="139-rack-wheel.stl", label="랙 바퀴(지름 17)", count=2, make=rack_wheel_print, pose="납작하게 눕혀 뽑아요. 2개"),
]


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    return b - cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1.0, *K.hole(FOOT_HOLE), 48)


def base_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0] + 10, K.BASE_TOP, BASE_FRONT + K.BOARD_T)).translate((K.BOARD_X[0] - 5, 0.0, -K.BOARD_T))
    for h in FLOOR_HOLES:
        x, zc = K.hole(h)
        b = b - mf.Manifold.cylinder(K.BASE_TOP + 2, K.FIT_D / 2, K.FIT_D / 2, 32).rotate((-90, 0, 0)).translate((x, -1.0, zc))
    return b


@lru_cache(None)
def statics():
    out = [("받침", support_solid())] + [(f"{h} 꼬치", floor_skewer(h)) for h in FLOOR_HOLES]
    out += [("발 꼬치", _sk(*K.hole(FOOT_HOLE), SK_FOOT[1], SK_FOOT[2]))]
    out += [("뒤판", board_solid()), ("바닥판", base_solid())]
    return out


def movers(theta, dev=0.0, dzf=0.0, dzr=0.0, dzp=0.0, dyf=0.0, dxw=0.0):
    """dev: 피니언 중심이 길에서 벗어난 양(+ 랙 이 쪽) — 랙이 반대로 옮겨짐. dzf/dzr/dzp: 틀·랙·피니언 앞뒤 놀음. dyf: 틀이 바퀴 구멍 틈만큼 내려앉음.
    dxw: 랙이 틀 옆 벽 틈만큼 틀에 대해 옆으로 놂"""
    X, Y, spin = pose(theta)
    (px, py), n = locus(theta)
    X2, Y2 = X - dev * n[0], Y - dev * n[1]
    Xf = X2 + dxw
    out = [("랙", rack_solid(X2, Y2, dzr)), ("틀", frame_solid(Xf, dyf, dzf))]
    wl = wheels(Xf, 0.0, dzf)
    out += [("왼 바퀴", wl[0]), ("오른 바퀴", wl[1])]
    rw = rack_wheels(X2, Y2, dzr)
    rs = rack_wheel_skewers(X2, Y2, dzr)
    out += [("왼 랙 바퀴", rw[0]), ("오른 랙 바퀴", rw[1]), ("왼 랙 바퀴 꼬치", rs[0]), ("오른 랙 바퀴 꼬치", rs[1])]
    bc = math.copysign(min(abs(dev), BORE_CL), dev)          # 홈 바퀴는 꼬치 위에서 구멍 틈만큼 덜 옮겨 감
    out += [("피니언", pinion_solid(spin, 0.0, 0.0, dzp)), ("홈 바퀴", groove_roller_solid(-bc * n[0], -bc * n[1], dzp)), ("홈 바퀴 꼬치", stub_solid(0.0, 0.0, dzp)),
            ("손잡이 꼬치", handle_solid(spin, 0.0, 0.0, dzp)), ("가로 꼬치", xpin_solid(spin, dzp))]
    return out


# ═════════════════ 무게 ═════════════════
@lru_cache(None)
def masses():
    import trimesh
    out = {}
    for nm, m in (("rack", rack_local() + rack_wheel_local().translate((*RWH, 0)) + rack_wheel_local().translate((-RWH[0], -RWH[1], 0))), ("frame", frame_local() + wheel_local().translate((-WX, WY, 0)) + wheel_local().translate((WX, WY, 0))),
                  ("pinion", pinion_local() + groove_roller_local())):
        tm = K.to_mesh(m)
        out[nm] = dict(g=float(tm.volume) * RHO, cg=tuple(float(v) for v in tm.center_mass))
    return out


# ═════════════════ 힘: 준정적 평형(잠기기 시작하는 마찰 계수, 손 힘) ═════════════════
R_PIN = K.TURN_D / 2                     # 링크·크랭크 눈이 꼬치 둘레를 돌 때 마찰 반지름


def _kin(theta, h=1e-4):
    """피니언 각 1 라디안당 랙 X·Y 변화"""
    X0, Y0, _ = pose(theta - h)
    X1, Y1, _ = pose(theta + h)
    return (X1 - X0) / (2 * h), (Y1 - Y0) / (2 * h)


def hand_force(theta, w, mu, mt=None, detail=False, slide=False):
    """손잡이 꼬치에 드는 힘(뉴턴, 피니언이 도는 쪽 +). w = +1: theta 가 느는 쪽(앞), −1: 거꾸로.
    닿는 곳: 이 면(미끄럼 mt, 미는 힘이 마찰만큼 기운 두 쪽 중 나쁜 쪽), 홈 바퀴(굴러서 구멍 마찰), 피니언 굴대 ↔ 받침 구멍(미끄럼),
    랙 바퀴 둘 ↔ 틀 홈 벽(굴러서 구멍 마찰), 틀 바퀴(굴러서 구멍 마찰), 무게. 랙·틀은 가로로 함께 가고 랙만 세로로 움직여요.
    랙이 기울지 않게 잡는 돌림힘은 점대칭 자리의 랙 바퀴 둘이 틀 홈 벽을 미는 짝힘이 받아요."""
    mt = mu if mt is None else mt
    ms = masses()
    Wr, Wf, Wp = ms["rack"]["g"] * G_ACC, ms["frame"]["g"] * G_ACC, ms["pinion"]["g"] * G_ACC
    X, Y, spin = pose(theta)
    (px, py), n = locus(theta)
    dX, dY = _kin(theta)
    VX, VY = w * dX, w * dY
    om_p = -w
    tp = rot90(n)
    sg = lambda v: 0.0 if abs(v) < 1e-9 else math.copysign(1.0, v)   # noqa: E731
    td = (sg(om_p) * tp[0], sg(om_p) * tp[1])
    mb = mu if slide else mu * AXLE_HOLE / RW_R    # 굴러가는 랙 바퀴의 구멍 마찰(힘 1 당 구름 저항). slide: 같은 자리 미끄럼 받침(책의 옆 벽)으로 바꿔 봄
    Rf = -mu * AXLE_HOLE / RW * Wf * sg(VX)        # 틀 바퀴 구름 저항
    wxy = [RWH, (-RWH[0], -RWH[1])]
    Pt = (RP * n[0], RP * n[1])
    worst, info = -math.inf, None
    for tilt in (1.0, -1.0):
        u0 = (math.cos(PA) * td[0] + math.sin(PA) * n[0], math.cos(PA) * td[1] + math.sin(PA) * n[1])
        u = _rot(u0, tilt * math.atan(mt))
        res = None
        for sig in (1.0, -1.0):                    # 홈 바퀴가 바깥 벽(+)·안쪽 벽(−)
            om_r = (VX * tp[0] + VY * tp[1]) / (sig * SR)
            kb = -mu * K.TURN_D / 2 * sg(om_r - om_p)
            ktr = -kb / (sig * SR)
            gv = (sig * n[0] - ktr * tp[0], sig * n[1] - ktr * tp[1])   # 홈 바퀴가 랙에 주는 힘(|Ng| 당)
            rc = (px + sig * SR * n[0], py + sig * SR * n[1])
            Fb = 0.0
            # 랙 바퀴 마찰 |QL|·|QR| 은 부호를 넷으로 나눠 정확히 풂(검토: 되풀이 대입이 마찰 0.84 쯤에서 수렴하지 못해 평형이 없다고 잘못 보던 것 고침).
            # 틀 바퀴 구름 저항은 틀이 바닥을 누르는 힘 |무게 + 랙 바퀴가 틀을 끄는 세로 힘| 으로(틀이 들리면 바퀴가 턱 아랫면을 굴러요)
            sol, Rf_ = None, Rf
            for _ in range(20):
                sol = None
                for q1 in (1.0, -1.0):
                    for q2 in (1.0, -1.0):
                        k1, k2 = -mb * q1 * sg(VY), -mb * q2 * sg(VY)      # fs_i = k_i · Q_i
                        A = np.array([[0.0, 0.0, 1.0, 1.0],
                                      [u[0], gv[0], 1.0, 1.0],
                                      [u[1], gv[1], k1, k2],
                                      [_cross((px + Pt[0], py + Pt[1]), u), _cross(rc, gv), -wxy[0][1] + wxy[0][0] * k1, -wxy[1][1] + wxy[1][0] * k2]])
                        try:
                            x = np.linalg.solve(A, np.array([Rf_, 0.0, Wr, 0.0]))
                        except np.linalg.LinAlgError:
                            continue
                        if q1 * x[2] >= -1e-9 and q2 * x[3] >= -1e-9:
                            sol = (x, k1 * x[2], k2 * x[3])
                            break
                    if sol is not None:
                        break
                if sol is None:
                    break
                x, f1, f2 = sol
                Rf_new = -mu * AXLE_HOLE / RW * abs(Wf + f1 + f2) * sg(VX)
                if abs(Rf_new - Rf_) < 1e-9:
                    break
                Rf_ = Rf_new
            if sol is None:
                continue
            Ft, Ng, QL, QR = sol[0]
            qs = [QL, QR]
            Nf = Wf + sol[1] + sol[2]                # 틀이 바닥판을 누르는 힘(음이면 틀이 들려 턱에 닿음)
            if Ng < -1e-9:
                continue
            Fr = (-Ng * gv[0], -Ng * gv[1])         # 홈 바퀴가 피니언(꼬치)에 주는 힘 = 랙에 주는 힘의 반대(검토: 부호 고침)
            for _ in range(30):
                Mt = _cross(Pt, (-Ft * u[0], -Ft * u[1]))
                T = -(Mt - kb * Ng) / sg(om_p) + mu * (JOUR_R + J_CL) * Fb
                a = arm_angle(spin)
                Fh = T / ARM_R
                hv = (-math.sin(a) * sg(om_p) * Fh, math.cos(a) * sg(om_p) * Fh)
                Fb_new = math.hypot(-Ft * u[0] + Fr[0] + hv[0], -Ft * u[1] + Fr[1] + hv[1] - Wp)
                if abs(Fb_new - Fb) < 1e-9:
                    break
                Fb = Fb_new
            res = (Fh, Ft, Ng, sig, qs[0], qs[1], Fb, Nf)
            break
        if res is None:
            return (math.inf, None) if detail else math.inf
        val = res[0] if res[1] >= -1e-9 else min(res[0], 0.0)   # 이가 랙을 밀지 않고 랙이 앞서 가면(무게가 도움) 잠김 아님
        if val > worst:
            worst, info = val, res
    return (worst, info) if detail else worst


H_CAP = 30.0                              # 손 힘이 이보다 커야 하면 잠긴 것으로 봐요(손 10 뉴턴의 3배)


def _bad(mu, mt, n, slide=False):
    for d in (1, -1):
        for th in theta_grid(n):
            Hn = hand_force(th, d, mu, mt, slide=slide)
            if not math.isfinite(Hn) or Hn > H_CAP:
                return (d, th)
    return None


LOCK_N = 480                              # 잠김을 찾는 자세 수(한 주기) — 잠기는 곳이 끝 반원 안 좁은 데라 촘촘히


@lru_cache(None)
def mu_lock(mt_fixed=None, n=LOCK_N, slide=False):
    lo, hi = 0.1, 2.0
    if _bad(lo, mt_fixed, n, slide):
        return lo, _bad(lo, mt_fixed, n, slide)
    if not _bad(hi, mt_fixed, n, slide):
        return hi, None
    for _ in range(11):
        mid = (lo + hi) / 2
        if _bad(mid, mt_fixed, n, slide):
            hi = mid
        else:
            lo = mid
    return lo, _bad(hi, mt_fixed, n, slide)


@lru_cache(None)
def hand_cycle(mu, w, n=192):
    vals = [hand_force(th, w, mu) for th in theta_grid(n)]
    return max(vals), min(vals)


# ═════════════════ 물림·넘어감(실제 윤곽) ═════════════════
TILT = RW_CL / abs(RWH[1])               # 랙이 바퀴 홈 틈만큼 기울 수 있는 각(라디안) 0.0094


def locus_s(s, dev=0.0):
    """랙 피치선 위 자리 s 에 물린 피니언의 중심(랙 자기 좌표). dev: 길에서 랙 이 쪽으로 벗어난 양"""
    q, n = rack_path(s)
    return (q[0] - (RP - dev) * n[0], q[1] - (RP - dev) * n[1])


@lru_cache(None)
def mesh_sweep(n=720):
    """한 주기 원본 자세 그대로(틈 안 모든 자리: 홈 바퀴가 안쪽 벽·가운데·바깥 벽, 랙이 앞뒤로 기움) 실제 윤곽 겹침이 없는지"""
    worst = {}
    for dv in (DEV[0], 0.0, DEV[1]):
        for e in (-TILT, 0.0, TILT):
            w = 0.0
            for th in theta_grid(n):
                s = motion(th)[0]
                w = max(w, mesh_overlap(spin_of(th), *locus_s(s, dv), e))
            worst[(dv, e)] = w
    return worst


@lru_cache(None)
def groove_fit():
    """홈 바퀴가 한 주기 길 위 어디서나 홈 속에 드는지(바퀴 원 − 홈 넓이)"""
    ch = channel()
    out = 0.0
    for th in theta_grid(240):
        px, py = locus(th)[0]
        out = max(out, Point(px, py).buffer(SR, quad_segs=32).difference(ch).area)
    return out


def follow(direction=1, dev=0.0, eps=0.0, step_deg=1.0):
    """피니언을 돌리면 이가 랙을 밀어요. 랙(피치선 위 자리 s)은 밀릴 때만 가장 조금 움직인다고 보고(기세·무게 도움 없음), 피니언 각마다 실제 윤곽이 안 겹치는
    가장 가까운 s 를 찾아요(홈 바퀴는 dev 자리에 붙어 있고, 랙은 eps 라디안 기운 채). 끝 반원을 돌아 넘어갈 때도 이가 다음 이를 밀어 넘기는지 봄.
    돌려주는 값: 원본 식보다 랙이 늦은 양(피치선 mm) 범위, 그 늦음을 랙이 실제로 덜 간 거리(mm)로 바꾼 가장 큰 값, 한 걸음에 바뀐 가장 큰 양, 다 찾았는지"""
    th0 = THETA1
    s = motion(th0)[0]
    nstep = int(round(DU / (step_deg * DEG)))
    lo, hi, hmm, jump, prev, ok, seg_hi = 9.0, -9.0, 0.0, 0.0, None, True, ""
    for i in range(1, nstep + 1):
        th = th0 + direction * i * step_deg * DEG
        spin = spin_of(th)

        def ov(sq):
            return mesh_overlap(spin, *locus_s(sq, dev), eps)
        if ov(s) > 1e-4:
            a, b = s, s
            for _ in range(150):
                b += direction * 0.02
                if ov(b) <= 1e-4:
                    break
            else:
                ok = False
                break
            for _ in range(9):
                mid = (a + b) / 2
                if ov(mid) > 1e-4:
                    a = mid
                else:
                    b = mid
            s = b
        sn = motion(th)[0]
        e = direction * (((sn - s) + P_LEN / 2) % P_LEN - P_LEN / 2)
        lo, hi = min(lo, e), max(hi, e)
        p0, p1 = locus_s(s, dev), locus_s(sn, dev)
        dd = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
        if dd > hmm:
            hmm, seg_hi = dd, motion(th)[3]
        if prev is not None:
            jump = max(jump, abs(e - prev))
        prev = e
    return dict(lo=lo, hi=hi, hi_mm=hmm, seg=seg_hi, jump=jump, ok=ok)


FOLLOW_SET = [(d, dv, e) for d in (1, -1) for dv in (DEV[0], 0.0, DEV[1]) for e in (-1, 0, 1)]


@lru_cache(None)
def follow_runs():
    """앞·거꾸로 × 홈 바퀴가 안쪽 벽·가운데·바깥 벽 × 랙이 바퀴 홈 틈만큼 왼·안·오른으로 기움(18가지)"""
    return {(d, dv, e): follow(d, dv, e * TILT) for d, dv, e in FOLLOW_SET}


@lru_cache(None)
def backlash_range(n=240):
    """원본 각에서 피니언을 앞·뒤로 얼마나(피치선 mm) 돌려야 랙 이에 닿는지 — 위상 전체, 홈 틈 끝·가운데. 안 닿으면(이 빠짐) inf"""
    out = {}
    for dv in (DEV[0], 0.0, DEV[1]):
        mn, mx = math.inf, 0.0
        for k, th in enumerate(theta_grid(n)):
            s = motion(th)[0]
            c = locus_s(s, dv)
            sp0 = spin_of(th)
            ep = (-TILT, 0.0, TILT)[k % 3]                 # 랙이 바퀴 홈 틈만큼 기운 자세도 섞음
            for sg in (1.0, -1.0):
                a, b, e = 0.0, None, 0.0
                while e < 3.0:
                    e += 0.1
                    if mesh_overlap(sp0 + sg * e / RP, *c, ep) > 1e-4:
                        b = e
                        break
                    a = e
                if b is None:
                    mx = math.inf
                    continue
                for _ in range(6):
                    m_ = (a + b) / 2
                    if mesh_overlap(sp0 + sg * m_ / RP, *c, ep) > 1e-4:
                        b = m_
                    else:
                        a = m_
                mn, mx = min(mn, a), max(mx, a)
        out[dv] = (mn, mx)
    return out


# ═════════════════ 억지로 돌릴 때(틀을 잡고, 손 10 뉴턴) 힘이 지나가는 길 ═════════════════
def _poly_I(poly):
    """다각형 넓이·무게중심·무게중심 둘레 2차 모멘트(Ixx, Iyy, Ixy) — 바깥 반시계, 구멍 시계로 돌려 그린 식"""
    p = orient(poly, 1.0)
    A = Sx = Sy = Ixx = Iyy = Ixy = 0.0
    for ring in [p.exterior] + list(p.interiors):
        c = list(ring.coords)
        for (x0, y0), (x1, y1) in zip(c[:-1], c[1:]):
            a = x0 * y1 - x1 * y0
            A += a / 2
            Sx += (x0 + x1) * a / 6
            Sy += (y0 + y1) * a / 6
            Ixx += (y0 * y0 + y0 * y1 + y1 * y1) * a / 12
            Iyy += (x0 * x0 + x0 * x1 + x1 * x1) * a / 12
            Ixy += (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * a / 24
    cx, cy = Sx / A, Sy / A
    return A, (cx, cy), Ixx - A * cy * cy, Iyy - A * cx * cx, Ixy - A * cx * cy


Z_GRIP = SK_HANDLE[2] - FINGER_L / 2     # 손가락이 미는 가운데 높이
Z_TOOTH = (max(Z_PIN[0], Z_RT[0]) + min(Z_PIN[1], Z_RT[1])) / 2
B_TOOTH = min(Z_PIN[1], Z_RT[1]) - max(Z_PIN[0], Z_RT[0])   # 겹친 이 폭 6.5
ZSK = math.pi * K.SKEWER_D ** 3 / 32


def tooth_stress():
    """억지로 돌릴 때 이 하나가 피치점에서 받는 힘으로 이뿌리 굽힘(피니언은 세워 뽑혀 이가 층 안에 놓임, 랙도 눕혀 뽑혀 층 안)"""
    F = HAND_N * ARM_R / RP / math.cos(PA)
    r = RF_P + 0.6
    ring = Point(0, 0).buffer(r, 512).exterior
    seg = pinion_outline().intersection(ring.buffer(0.005))
    s_p = max(g.length for g in getattr(seg, "geoms", [seg])) / 2
    h_p = RP - r
    sig_p = 6 * F * math.cos(PA) * h_p / (B_TOOTH * s_p ** 2)
    p = math.pi * M
    s_r = 2 * (R_TP * p + (R_DED * M - 0.6) * math.tan(PA))
    h_r = R_DED * M - 0.6
    sig_r = 6 * F * math.cos(PA) * h_r / (B_TOOTH * s_r ** 2)
    return F, s_p, sig_p, s_r, sig_r


def pinion_layer_stress(Ng=0.0, Ft=None):
    """피니언 한 몸(피니언·굴대·D 꼴 끝)과 손잡이 팔 통을 층(축에 수직)마다 잘라: 굽힘 + 비틀림 응력(층 사이).
    굽힘: 손잡이가 축을 옆으로 미는 10 뉴턴(쥔 곳에서 그 층까지)과, 받침 구멍 뒤쪽 층에서는 뒤에서 미는 이 힘 Ft(이 가운데)·홈 바퀴 힘 Ng(홈 바퀴 가운데)를
    같은 쪽으로 더한 것(받침이 받아 주는 힘은 빼지 않음 — 큰 쪽) 중 큰 쪽"""
    worst = (0.0, 0.0)
    Tq = HAND_N * ARM_R
    F = tooth_stress()[0] if Ft is None else Ft
    zr = (Z_GR[0] + Z_GR[1]) / 2
    for z in np.arange(Z_PIN[0] + 0.25, Z_HUB[1], 0.5):
        sec = K.D.man_slice(gear_local() if z < Z_ARM[0] else gear_local() + arm_local(), float(z))
        polys = list(getattr(sec, "geoms", [sec]))
        p = max(polys, key=lambda g: g.area)
        A, (cx, cy), Ixx, Iyy, Ixy = _poly_I(p)
        Imin = (Ixx + Iyy) / 2 - math.hypot((Ixx - Iyy) / 2, Ixy)
        cmax = max(math.hypot(x - cx, y - cy) for x, y in p.exterior.coords)
        zb = min(z, Z_POST[0])                    # 받침 구멍 안에서는 받침이 되받아 굽힘이 더 커지지 않음
        behind = F * max(0.0, zb - Z_TOOTH) + Ng * max(0.0, zb - zr) if z <= Z_POST[1] else 0.0
        Mz = max(HAND_N * (Z_GRIP - z), F * abs(z - Z_TOOTH), behind)
        sig = Mz * cmax / Imin
        tau = Tq * cmax / (Ixx + Iyy)
        vm = math.sqrt(sig ** 2 + 3 * tau ** 2)
        if vm > worst[0]:
            worst = (vm, float(z))
    return worst


HOLD_N = 50.0                             # 틀을 손으로 붙잡아 버티는 힘의 한계: 틀 판 두 옆을 손가락으로 집음 = 2 × 살갗·플라스틱 마찰 0.5 × 옆 집기 힘 50 뉴턴(10~12살, n125 와 같은 근거)
MU_SWEEP = (0.0, 0.1, 0.2, 0.3, 0.4, 0.5)
PEG_PULL = 15.0                           # 꼭 끼운 꼬치 하나가 뽑히기 시작하는 힘(n134 와 같음)


def _forced_one(th, w, tilt, mu, Wr):
    """틀을 붙잡고(틀이 가로로 못 감) 손잡이를 10 뉴턴으로 억지로 돌릴 때 한 자세. 랙은 틀에 대해 위아래로만 움직이려 함.
    모든 닿는 곳 같은 마찰 mu(이 면, 홈 바퀴 구멍, 랙 바퀴 구멍), 마찰은 움직이려는 쪽의 반대. 틀을 붙잡는 힘이 HOLD_N 을 넘으면 틀이 미끄러져
    (기계가 움직여) 힘이 그 이상 자라지 않음 — 모든 힘을 HOLD_N ÷ 필요한 붙잡는 힘 배로 줄임. 돌려주는 값: (Ft, Ng, sig, Q1, Q2, 줄인 배, 홈 힘 방향)"""
    (px, py), nn = locus(th)
    tp = rot90(nn)
    Tq = HAND_N * ARM_R
    wxy = [RWH, (-RWH[0], -RWH[1])]
    td = (w * tp[0], w * tp[1])
    u = _rot((math.cos(PA) * td[0] + math.sin(PA) * nn[0], math.cos(PA) * td[1] + math.sin(PA) * nn[1]), tilt * math.atan(mu))
    Pt = (px + RP * nn[0], py + RP * nn[1])
    Ft = Tq / max(abs(_cross((RP * nn[0], RP * nn[1]), u)), 1e-9)
    push = Ft * u[1] - Wr
    sf = 1.0 if push > 0 else -1.0
    mb = mu * AXLE_HOLE / RW_R
    best = None
    for sig in (1.0, -1.0):
        vt = sf * tp[1]
        ft = -mu * (K.TURN_D / 2) / SR * (1.0 if vt > 0 else -1.0)
        gv = (sig * nn[0] + ft * tp[0], sig * nn[1] + ft * tp[1])
        rc = (px + sig * SR * nn[0], py + sig * SR * nn[1])
        for q1 in (1.0, -1.0):
            for q2 in (1.0, -1.0):
                k1, k2 = -mb * q1 * sf, -mb * q2 * sf
                A = np.array([[gv[0], 1.0, 1.0],
                              [gv[1], k1, k2],
                              [_cross(rc, gv), -wxy[0][1] + wxy[0][0] * k1, -wxy[1][1] + wxy[1][0] * k2]])
                b = np.array([-Ft * u[0], Wr - Ft * u[1], -_cross(Pt, (Ft * u[0], Ft * u[1]))])
                try:
                    Ng, Q1, Q2 = np.linalg.solve(A, b)
                except np.linalg.LinAlgError:
                    Ng, Q1, Q2 = math.inf, math.inf, math.inf
                if not math.isfinite(Ng):
                    best = (Ft, 1e9, sig, 1e9, 1e9, 0.0, gv)
                    break
                if q1 * Q1 >= -1e-9 and q2 * Q2 >= -1e-9 and Ng >= -1e-9:
                    hold = abs(Q1 + Q2)
                    kk = min(1.0, HOLD_N / hold) if hold > 1e-12 else 1.0
                    best = (Ft * kk, Ng * kk, sig, Q1 * kk, Q2 * kk, kk, gv)
                    break
            if best is not None:
                break
        if best is not None:
            break
    return best


@lru_cache(None)
def forced_loads(n=240):
    """틀을 손으로 붙잡고 손잡이를 10 뉴턴으로 억지로 돌릴 때(어느 쪽이든, 어느 자세든, 마찰 0~0.5 전부).
    이 힘 → 랙: 홈 바퀴 힘 + 랙 바퀴 둘(틀 홈 벽, 가로) → 틀(손이 붙잡음, HOLD_N 까지).
    피니언: 이 반력 + 홈 바퀴 반력 + 손 → 굴대 → 받침 기둥 → 발 꼬치(뒤판)·길 꼬치(바닥판)"""
    ms = masses()
    Wr = ms["rack"]["g"] * G_ACC
    out = dict(Ng=0.0, Q=0.0, Ft=0.0, Fb=0.0, Fbx=0.0, Fby=0.0, th=0.0, mu=0.0, capped=0, raw=0.0)
    for mu in MU_SWEEP:
        for th in theta_grid(n):
            for w in (1.0, -1.0):
                for tilt in (1.0, -1.0):
                    r = _forced_one(th, w, tilt, mu, Wr)
                    if r is None:
                        continue
                    Ft, Ng, sig, Q1, Q2, kk, gv = r
                    if kk < 1.0:
                        out["capped"] += 1
                    (px, py), nn = locus(th)
                    tp = rot90(nn)
                    td = (w * tp[0], w * tp[1])
                    u = _rot((math.cos(PA) * td[0] + math.sin(PA) * nn[0], math.cos(PA) * td[1] + math.sin(PA) * nn[1]), tilt * math.atan(mu))
                    for hs in (1.0, -1.0):
                        a = arm_angle(spin_of(th))
                        hv = (-math.sin(a) * hs * HAND_N, math.cos(a) * hs * HAND_N)
                        Fbx = -Ft * u[0] - Ng * gv[0] + hv[0]
                        Fby = -Ft * u[1] - Ng * gv[1] + hv[1]
                        out["Fb"] = max(out["Fb"], math.hypot(Fbx, Fby))
                        out["Fbx"] = max(out["Fbx"], abs(Fbx))
                        out["Fby"] = max(out["Fby"], abs(Fby))
                    if Ng > out["Ng"]:
                        out["Ng"], out["th"], out["mu"], out["kk"] = Ng, th, mu, kk
                    out["Ft"] = max(out["Ft"], Ft)
                    out["Q"] = max(out["Q"], abs(Q1), abs(Q2))
    # 홈 바퀴 꼬치: 홈 바퀴 가운데에서 피니언 뒷면까지 지렛대
    zc = (Z_GR[0] + Z_GR[1]) / 2
    out["stub"] = out["Ng"] * (Z_PIN[0] - zc) / ZSK
    out["stub_lever"] = Z_PIN[0] - zc
    # 홈 바깥 벽과 안쪽 섬(랙 홈층, 눕혀 뽑혀 층 안 — 뿌리 굽힘, 힘이 10 mm 폭에 퍼진다고 봄. 섬은 폭 2·G_IN 의 기둥)
    t_w = R_OUT - G_OUT
    out["gwall"] = 6 * out["Ng"] * (zc - Z_C[1]) / (10.0 * t_w ** 2)
    out["island"] = 6 * out["Ng"] * (zc - Z_C[1]) / (10.0 * (2 * G_IN) ** 2)
    # 랙 바퀴 꼬치: 바퀴 가운데에서 랙 귀 뒷면까지
    zr = (Z_RWH[0] + Z_RWH[1]) / 2
    out["rwsk"] = out["Q"] * (Z_TAB[0] - zr) / ZSK
    # 틀 홈 벽(판, 눕혀 뽑혀 층 안): 바퀴가 미는 힘이 홈 옆 벽(폭 = 판 끝까지)을 굽힘 — 홈 길이 절반을 들보로
    t_s = FW - (abs(RWH[0]) + RW_SLOT[0])
    Lb = 2 * RW_SLOT[1]
    out["slot"] = out["Q"] * Lb / 4 / ((Z_F[1] - Z_F[0]) * t_s ** 2 / 6)
    # 받침 기둥(앞면이 바닥 — 층 안): 굴대 구멍에서 발 위까지 외팔보, 가로·세로 힘
    Lp = PY - FOOT[2]
    t = Z_POST[1] - Z_POST[0]
    out["post"] = out["Fbx"] * Lp / (t * (2 * POST_W) ** 2 / 6) + out["Fby"] / (t * 2 * POST_W)
    out["post_z"] = HAND_N * Lp / (2 * POST_W * t ** 2 / 6)     # 손이 축을 앞뒤로 밀 때(앞뒤 굽힘)
    out.update(support_hold(out["Fbx"], out["Fby"]))
    # 손잡이 꼬치·팔
    out["handle"] = HAND_N * (Z_GRIP - Z_ARM[1]) / ZSK
    out["arm"] = HAND_N * (ARM_R - HUB_R) / ((Z_ARM[1] - Z_ARM[0]) * ARM_W ** 2 / 6)
    out["xpin"] = HAND_N / (2 * math.pi * K.SKEWER_D ** 2 / 4)
    return out


def support_hold(Fbx, Fby):
    """받침(굳은 몸)을 붙잡는 것: 발 꼬치(뒤판·발에 모두 꼭 낌 — 가로·세로를 옆 힘으로 받음)와 길 꼬치 둘(바닥판에 꼭 끼고 길 구멍은 헐거움 —
    가로·앞뒤만 받고 위로 뽑히는 힘은 받지 않음), 바닥판(누르기만). 받침이 들리거나 넘어지려는 것은 발 꼬치 혼자 받는다고 봄(길 꼬치 뽑힘 0).
    가) 손이 손잡이를 앞으로 10 뉴턴 당김: 길 앞 아래 모서리를 축으로 넘어지려 함 — 발 꼬치가 세로로 받음(지렛대 = 발 길이).
    나) 억지로 돌릴 때 굴대가 받침을 미는 가로 Fbx·세로 Fby(받침 구멍 높이): 위로 뜨면 발 꼬치가 다 받고, 길 아래 한쪽 끝을 축으로 돌아 들리려 하면
       발 꼬치가 그 끝에서 떨어진 거리로 받음(가로는 길 꼬치 둘이 나눠 받음).
    가)와 나)는 같은 손 힘을 나눈 것이라 두 몫의 제곱합 제곱근(가장 나쁜 방향). 돌려주는 값: 발 꼬치 옆 힘·굽힘, 길 꼬치 옆 힘·굽힘, 발 꼬치가 뒤판에서 뽑히는 힘"""
    fx, fy = K.hole(FOOT_HOLE)
    foot_a = HAND_N * (PY - K.BASE_TOP) / Z_POST[1]
    foot_b, floor_b = max(0.0, Fby), 0.0
    for cx in (-TRACK_X, TRACK_X):
        dft = math.hypot(fx - cx, fy - K.BASE_TOP)
        for sx in (-1, 1):
            for sy in (-1, 1):
                Mz = (0.0 - cx) * (sy * Fby) - (PY - K.BASE_TOP) * (sx * Fbx)
                if not ((Mz < 0) if cx > 0 else (Mz > 0)):
                    continue
                Vf = abs(Mz) / dft
                foot_b = max(foot_b, Vf)
                floor_b = max(floor_b, (Fbx + Vf * abs(fy - K.BASE_TOP) / dft) / 2)
    foot = math.hypot(foot_a, foot_b)
    floor = math.hypot(HAND_N / 2, floor_b)
    return dict(foot_V=foot, foot_a=foot_a, foot_b=foot_b, foot_sk=foot * (K.SKEWER_D / 2) / ZSK, foot_bear=foot / (K.SKEWER_D * K.BOARD_T),
                floor_V=floor, floor_sk=floor * (K.SKEWER_D / 2) / ZSK, foot_pull=HAND_N)


# ═════════════════ 3D 겹침·손가락 ═════════════════
PIN_BACK = Z_ARM[0] - Z_POST[1]          # 피니언이 뒤로 노는 양(팔이 받침 앞면에 닿을 때까지) 0.3
PIN_FWD = Z_POST[0] - Z_PIN[1]           # 앞으로(피니언 앞면이 받침 기둥 뒷면에 닿을 때까지) 0.5
RACK_BACK = Z_C[0] - Z_F[1]              # 랙이 뒤로(랙 뒤판이 틀 판 앞면에) 0.3
REL_FWD = Z_PIN[0] - Z_G[1]              # 랙이 피니언에 대해 앞으로(홈층 앞면이 피니언 뒷면에) 0.5
RACK_FWD = min(Z_POST[0] - Z_RT[1],                       # 랙 이층 앞면이 받침 기둥 뒷면에 1.0
               REL_FWD + Z_POST[0] - Z_PIN[1])            # 피니언을 밀어 받침까지 1.0
FRAME_FWD = Z_TW[0] - Z_WH[1]            # 틀이 앞으로(바퀴 앞면이 길 벽 뒷면에) 0.3
FRAME_DROP = AXLE_HOLE - AXLE_R          # 틀이 바퀴 구멍 틈만큼 내려앉음 0.2
# (dev, dzf, dzr, dzp, dyf, dxw)
VARIANTS = [(0.0, 0.0, 0.0, 0.0, 0.0, 0.0), (DEV[0], 0.0, 0.0, 0.0, 0.0, 0.0), (DEV[1], 0.0, 0.0, 0.0, 0.0, 0.0),
            (DEV[0], 0.0, RACK_FWD - 0.05, RACK_FWD - 0.05 - REL_FWD, 0.0, 0.0), (DEV[1], FRAME_FWD - 0.05, FRAME_FWD - 0.05 - RACK_BACK + 0.05, -PIN_BACK + 0.05, 0.0, 0.0),
            (0.0, 0.0, 0.0, 0.0, -FRAME_DROP, RW_CL - 0.02), (DEV[0], 0.0, 0.0, 0.0, -FRAME_DROP, -(RW_CL - 0.02))]
_OWN = [{"피니언", "홈 바퀴 꼬치"}, {"홈 바퀴", "홈 바퀴 꼬치"}, {"피니언", "손잡이 꼬치"}, {"피니언", "가로 꼬치"},
        {"왼 바퀴", "틀"}, {"오른 바퀴", "틀"}, {"왼 랙 바퀴", "왼 랙 바퀴 꼬치"}, {"오른 랙 바퀴", "오른 랙 바퀴 꼬치"},
        {"왼 랙 바퀴 꼬치", "랙"}, {"오른 랙 바퀴 꼬치", "랙"}]


def _is_own(a, b):
    return {a, b} in _OWN


@lru_cache(None)
def overlaps(n=24):
    st = statics()
    worst, bad, cnt = 0.0, [], 0
    for k, th in enumerate(theta_grid(n)):
        for vi, var in enumerate(VARIANTS):
            if vi > 2 and k % 3:
                continue
            mv = movers(th, *var)
            for i in range(len(mv)):
                for j in range(i + 1, len(mv)):
                    if _is_own(mv[i][0], mv[j][0]):
                        continue
                    v = vol(mv[i][1] ^ mv[j][1])
                    cnt += 1
                    worst = max(worst, v)
                    if v > 0.01:
                        bad.append(f"{mv[i][0]}·{mv[j][0]}(각 {th:.1f}, 자세 {vi}) {v:.3f}")
                for sn, sm in st:
                    v = vol(mv[i][1] ^ sm)
                    cnt += 1
                    worst = max(worst, v)
                    if v > 0.01:
                        bad.append(f"{mv[i][0]}·{sn}(각 {th:.1f}, 자세 {vi}) {v:.3f}")
    # 꼬치와 제 구멍(꼭 끼는 곳은 구멍이 꼬치보다 0.15 커서 안 겹쳐야 함, 도는 곳도)
    for th in theta_grid(6):
        mv = dict(movers(th))
        for pr in _OWN:
            a, b = sorted(pr)
            v = vol(mv[a] ^ mv[b])
            cnt += 1
            worst = max(worst, v)
            if v > 0.01:
                bad.append(f"{a}·{b} {v:.3f}")
    return bad, worst, cnt


@lru_cache(None)
def extent():
    """한 주기 모든 자세에서 움직이는 부품과 받침이 차지하는 가로 범위"""
    xs = []
    for th in theta_grid(72):
        X, Y, _ = pose(th)
        for m in [frame_solid(X), rack_solid(X, Y)] + rack_wheels(X, Y):
            b = m.bounding_box()
            xs += [b[0], b[3]]
    b = support_solid().bounding_box()
    xs += [b[0], b[3]]
    return min(xs), max(xs)


def _finger(spin):
    x, y = crank_xy(spin)
    return cyl(FINGER_D / 2, SK_HANDLE[2] - FINGER_L, SK_HANDLE[2] + 5.0, x, y, 64)


@lru_cache(None)
def finger_check():
    gmin, gwh, own = 1e9, "", 0.0
    for th in theta_grid(48):
        X, Y, spin = pose(th)
        fg = _finger(spin)
        others = list(statics()) + [(nm, m) for nm, m in movers(th) if nm not in ("피니언", "손잡이 꼬치", "가로 꼬치", "홈 바퀴", "홈 바퀴 꼬치")]
        for nm, m in others:
            g = fg.min_gap(m, 40.0)
            if g < gmin:
                gmin, gwh = g, nm
        own = max(own, vol(fg ^ pinion_solid(spin)))
    return gmin, gwh, own


# ═════════════════ 조립 순서(실제 입체로 앞에서 밀어 넣기) ═════════════════
def _asm_parts():
    X, Y, spin = pose(TH_ASM)
    mv = dict(movers(TH_ASM))
    return X, Y, spin, mv


@lru_cache(None)
def assembly_path():
    X, Y, spin, mv = _asm_parts()
    pw, where = 0.0, ""
    placed = [board_solid(), base_solid()]

    def push(name, solid, dzs=(40.0, 25.0, 15.0, 8.0, 3.0, 0.5, 0.0), vec=(0.0, 0.0, 1.0)):
        nonlocal pw, where
        for dz in dzs:
            mt = solid.translate((vec[0] * dz, vec[1] * dz, vec[2] * dz))
            for o in placed:
                v = vol(mt ^ o)
                if v > pw:
                    pw, where = v, f"{name}가 {dz:g} mm 앞에서"
        placed.append(solid)
    fr = mv["틀"] + mv["왼 바퀴"] + mv["오른 바퀴"]
    push("틀(바퀴 끼운 채)", fr)
    rk = mv["랙"]
    for nm in ("왼 랙 바퀴", "오른 랙 바퀴", "왼 랙 바퀴 꼬치", "오른 랙 바퀴 꼬치"):
        rk = rk + mv[nm]
    push("랙(랙 바퀴·꼬치 끼운 채)", rk)
    gear = gear_local().rotate((0, 0, math.degrees(spin))).translate((0.0, PY, 0.0))
    push("피니언(홈 바퀴·꼬치 끼운 채)", gear + mv["홈 바퀴"] + mv["홈 바퀴 꼬치"])
    push("받침", support_solid(), (60.0, 40.0, 25.0, 15.0, 8.0, 3.0, 0.5, 0.0))
    for h in FLOOR_HOLES:
        push(f"{h} 꼬치", floor_skewer(h), (30.0, 15.0, 5.0, 0.0), (0.0, 1.0, 0.0))
    push("발 꼬치", _sk(*K.hole(FOOT_HOLE), SK_FOOT[1], SK_FOOT[2]), (30.0, 15.0, 5.0, 0.0))
    arm = arm_local().rotate((0, 0, math.degrees(spin))).translate((0.0, PY, 0.0)) + mv["손잡이 꼬치"]
    push("손잡이 팔(손잡이 꼬치 꽂은 채)", arm)
    a_ = spin + ARM_PHI + math.pi / 2
    push("가로 꼬치", mv["가로 꼬치"], (40.0, 25.0, 15.0, 8.0, 3.0, 0.5, 0.0), (math.cos(a_), math.sin(a_), 0.0))
    return pw, where, abs(X) < 1e-9


# ═════════════════ 기울어짐·D 꼴 놀음 ═════════════════
Z_RC = (Z_GR[0] + Z_GR[1]) / 2           # 홈 바퀴 가운데 높이
Z_BC = (Z_POST[0] + Z_POST[1]) / 2       # 받침 구멍 가운데 높이
LEAN = math.atan(J_CL / (Z_BC - Z_RC))   # 홈 바퀴는 홈이 붙잡고, 굴대가 받침 구멍 틈만큼 옆으로 놀 때 피니언이 기우는 각


@lru_cache(None)
def lean_check():
    """피니언(굴대 포함)이 받침 구멍 틈만큼 기운 자세(홈 바퀴 가운데를 축으로 네 쪽)에서 랙 이와 닿지 않는지 — 피니언을 2도 안에서 돌려 맞춤"""
    a = math.degrees(LEAN)
    worst, n = 0.0, 0
    for th in theta_grid(24):
        X, Y, spin = pose(th)
        r = rack_solid(X, Y)
        c = (0.0, PY, Z_RC)
        for rot in ((a, 0, 0), (-a, 0, 0), (0, a, 0), (0, -a, 0)):
            best = 9e9
            for d in (0.0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.0, -2.0):
                g = gear_local().rotate((0, 0, math.degrees(spin) + d)).translate((0.0, PY, 0.0))
                g = g.translate((-c[0], -c[1], -c[2])).rotate(rot).translate(c)
                best = min(best, vol(g ^ r))
                if best < 0.01:
                    break
            worst = max(worst, best)
            n += 1
    return worst, n


@lru_cache(None)
def hex_play():
    inner, outer = hex_plan(), hex_plan(HEX_CL)
    lo, hi = 0.0, 10.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if outer.buffer(1e-6).contains(affinity.rotate(inner, mid, origin=(0, 0))):
            lo = mid
        else:
            hi = mid
    return lo


# ═════════════════ 안내 글 ═════════════════
TURNS = DU / TAU                         # 한 번 오가는 데 피니언이 도는 바퀴 수 2.42


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{k} mm {v}개" for k, v in sorted(by.items(), reverse=True))


GUIDE = dict(
    principle="피니언(이, 곧 톱니가 12개인 작은 톱니바퀴)을 한 방향으로 고르게 돌려요. 피니언은 길쭉한 고리 모양 랙(톱니 막대를 둥글게 이은 것)의 안쪽 둘레 이에 물려 있어요. "
              f"랙 안쪽 둘레에는 이가 모두 {N_RACK}개 있어요. 위·아래 곧은 줄과 양 끝 반원에 이가 있어요. 피니언 축은 받침에 고정되어 제자리에서 돌기만 해요. "
              "피니언이 랙 아래 줄을 물고 돌면 랙이 한쪽으로 밀려가요. 랙 끝에 오면 피니언이 반원의 이를 타고 돌아 위 줄로 넘어가요. "
              "그러면 같은 방향으로 돌아도 이번에는 랙이 반대쪽으로 가요. 넘어가는 동안 랙은 틀에 대해 위아래로 움직여요. "
              "랙은 직사각형 틀에 실려 있어요. 틀은 바퀴로 바닥판 위를 좌우로 오가요. "
              f"틀은 한쪽 끝에서 반대쪽 끝까지 약 {STROKE:.0f} mm 움직여요. 피니언이 {TURNS:.2f}바퀴 돌면 틀이 한 번 갔다가 되돌아와요. "
              "랙의 뒤쪽 층에는 피니언 축이 다니는 길을 따라 홈을 팠어요. 피니언 뒤 꼬치에 끼운 홈 바퀴가 이 홈 속을 굴러요. 랙 끝에서 넘어가는 길은 홈 모양이 정해요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요({_cut_text()}). 틀 아래 두 굴대(축 노릇을 하는 짧은 기둥)에 틀 바퀴를 하나씩 끼워요. "
        "틀을 바닥판 위에 세워요. 틀 뒤를 뒤판에 대고 가운데에 둬요.",
        f"랙 옆 귀(옆으로 튀어나온 작은 조각) 둘(왼쪽 위·오른쪽 아래)에 15 mm 꼬치를 앞에서 꼭 끼워요. 꼬치 앞끝을 귀 앞면과 맞춰요. 그러면 꼬치가 뒤로 {Z_TAB[0] - SK_RWH[1]:.1f} mm 나와요. 나온 꼬치에 랙 바퀴를 하나씩 끼워요.",
        "랙을 이가 앞을 보게 들어요. 랙 바퀴 둘을 틀의 세로 홈에 넣으며 랙을 틀 앞에 대요. 랙을 위아래로 밀어 봐요. 바퀴가 홈 속을 굴러야 해요. 끝으로 랙을 가장 위로 올려 둬요.",
        f"15 mm 꼬치 하나를 피니언 뒤쪽에서 가운데 구멍에 꼭 끼워요. 꼬치가 뒤로 {Z_PIN[0] - SK_STUB[1]:.1f} mm 나오게 해요. 나온 꼬치에 홈 바퀴를 끼워요. "
        "피니언을 굴대가 앞을 보게 들어요. 홈 바퀴를 랙 아래쪽 홈 가운데에 넣어요. 피니언 이를 랙 아래 줄 이에 맞물려 밀어 넣어요.",
        "받침을 앞에서 대요. 발은 틀 창 아래쪽으로 뒤판까지 들어가요. 가운데 구멍은 피니언 굴대에 꿰이고, 길의 턱(바퀴 위를 막는 튀어나온 곳)은 틀 바퀴 위를 덮어요. "
        f"25 mm 꼬치 둘을 길 위에서 {FLOOR_HOLES[0][3:]}·{FLOOR_HOLES[1][3:]} 바닥 구멍으로 꽂아요. 35 mm 꼬치를 발 앞면 구멍으로 꽂아 뒤판 {FOOT_HOLE} 구멍까지 밀어요.",
        f"손잡이 팔 끝 구멍에 남은 {SK_HANDLE[0]} mm 꼬치를 꿰어요. 꼬치 뒤끝을 팔 뒷면과 맞춰요. 팔 가운데 D 꼴(둥근 끝을 양쪽에서 깎아 평평하게 한 모양) 구멍을 굴대 끝에 끼워요. "
        "남은 20 mm 꼬치를 팔 가운데 통 옆 구멍에 꽂아 굴대 끝을 가로질러 밀어요. 두 끝이 통 안에 숨으면 팔이 빠지지 않아요.",
        "손잡이를 잡고 천천히 돌려요. 피니언이 아래 줄 이를 밀면 틀이 옆으로 가요. 랙 끝에서 피니언이 반원 이를 돌아 위 줄로 넘어가면 랙이 내려와요. 그러면 틀이 반대쪽으로 와요. "
        "손잡이를 거꾸로 돌려도 똑같이 움직여요. 틀을 손으로 붙잡은 채 손잡이를 억지로 돌리지는 말아요(이와 홈에 힘이 크게 걸려요).",
    ],
    ask=["피니언은 한 방향으로만 도는데 왜 틀은 오갈까요? 피니언이 랙 아래 줄을 물 때와 위 줄을 물 때 랙이 가는 쪽을 비교해 봐요.",
         "랙이 끝에서 넘어갈 때 틀은 거의 멈추고 랙이 위아래로 움직여요. 그동안 피니언이 무는 이는 어디에 있을까요?"],
    simplify=[],
    note="랙·틀·바퀴는 평평한 뒷면을 바닥에 놓고 뽑아요. 받침은 앞면을 바닥에 놓아요. 피니언은 뒷면을 바닥에 놓아 굴대가 위로 서게 해요. 손잡이 팔은 팔 뒷면을 바닥에 놓아요. "
         "모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. "
         "이가 가늘어서 채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께) 이상을 권해요. "
         f"랙 바퀴와 틀 홈 사이에는 양옆으로 {RW_CL:g} mm 씩(종이 세 장 두께쯤) 틈을 두었어요. 홈 바퀴와 홈 사이에도 틈을 두어서, 다듬지 않아도 다 들어가요.",
)


def _fill_guide(lag=None):
    """lag: 넘어갈 때 랙이 책의 계산보다 늦는 가장 큰 거리(check() 가 밀어 따라가기로 재어 넣음 — 시간이 걸려 불러올 때는 비움)"""
    ms = masses()
    GUIDE["simplify"] = [
        "원본 모델(책의 기계를 본뜬 3D 설계)에서는 랙이 틀 안에서 미끄러지는 자리를 계산식으로 정해 움직여요. 출력한 부품에는 계산식이 없어요. 그래서 무언가가 피니언과 랙이 떨어지지 않게 붙잡아 주어야 해요. "
        f"그래서 랙의 뒤쪽 층에 피니언 축이 다니는 길을 따라 닫힌 홈을 팠어요. 피니언 뒤 꼬치에 홈 바퀴(지름 {2 * SR:g} mm)를 끼워 홈 속을 구르게 했어요. "
        "홈의 안쪽 벽은 피니언 이가 랙에서 빠지지 않게 잡아 줘요. 바깥 벽은 이가 너무 깊이 물리지 않게 해요. 랙 끝에서 반대쪽 줄로 넘어가는 길도 이 홈 모양이 정해요. 원본에는 이 홈이 없어요. "
        + (f"이와 이 사이, 홈과 홈 바퀴 사이에 틈이 있어서 피니언이 랙을 밀 때 랙은 책의 계산보다 늦게 따라와요. 가장 늦을 때가 {lag:.1f} mm 예요." if lag else ""),
        "책은 피니언 축이 뒤쪽 받침과 한 몸이에요. 그런데 홈 안쪽의 섬(홈으로 둘러싸인 가운데 땅)이 랙의 뒤쪽 판에 붙어 있어야 해서 축이 뒤에서 랙을 꿰뚫을 수 없어요. "
        f"그래서 피니언과 한 몸인 굴대(지름 {2 * JOUR_R:g} mm)가 앞쪽 받침의 구멍에서 돌아요. 그 앞에 손잡이 팔(축에서 {ARM_R:g} mm)을 끼웠어요. "
        f"받침은 바퀴 길과 한 몸이고, 발 꼬치(뒤판 {FOOT_HOLE})와 길 꼬치 둘(바닥판)로 서요.",
        "책은 랙이 틀 창 양옆 벽에 미끄러지며 위아래로 가요. 계산해 보니 랙 끝을 돌 때 마찰(문질러 버티는 힘) 때문에 끼기 쉬워요. "
        f"그래서 랙에 바퀴 둘(왼쪽 위, 오른쪽 아래, 지름 {2 * RW_R:g} mm)을 달아 틀의 세로 홈 속을 구르게 했어요. 이 두 바퀴가 랙이 기울지 않게도 해요. "
        f"그래서 틀이 책보다 넓어요(폭 {2 * M_FW:g} mm 에서 {2 * FW:g} mm 로).",
        "책에는 틀 위에 크랭크(한쪽 끝이 축에 꽂혀 도는 막대) 둘, 링크(양 끝에 구멍이 있어 다른 부품과 이어 주는 막대) 둘, 둘을 잇는 막대가 있어요. 힘을 내지 않고 랙이 기울지 않게 매다는 안내예요. "
        "이 일은 랙 바퀴 둘이 이미 하고 있어요. 두 가지가 함께 붙잡으면 틈이 조금만 어긋나도 서로 버티다 끼일 수 있어요. 그래서 이 안내는 뺐어요(부품 5개와 꼬치 6개가 줄어요).",
        f"원본 잇수(톱니의 개수)는 피니언 12, 랙 41이고 모듈(이의 크기)은 {M:g} mm 예요. 틀이 오가는 거리는 {STROKE:.1f} mm 예요. "
        f"랙이 위아래로 미끄러지는 폭은 가운데에서 {D:.1f} mm 예요. 이 값들은 책과 같아요. "
        f"피니언 높이는 {M_PY:g} mm 에서 {PY:g} mm 로 조금 내렸어요(틀 바퀴가 바닥판 위를 바로 구르게).",
        f"피니언 이끝(이의 맨 윗부분)은 모듈의 {P_ADD:g}배로 조금 낮추고 랙 이를 조금 얇게 했어요. 홈 틈만큼 피니언이 랙 쪽으로 깊어져도 이끼리 끼지 않게 하려고요. "
        f"손잡이 팔은 D 꼴 끝에 끼워 가로 꼬치로 묶었어요. 구멍 틈 때문에 돌리기 시작할 때 약 {2 * hex_play():.1f}도 헛돌아요.",
        f"랙(바퀴 포함) 무게는 약 {ms['rack']['g']:.0f}그램, 틀(바퀴 포함)은 약 {ms['frame']['g']:.0f}그램이에요.",
    ]


_fill_guide()


# ═════════════════ 그림 ═════════════════
TH_SHOW = THETA1 + (H / RP) + 0.5 * (math.pi * D / RP)   # 피니언이 랙 오른쪽 끝 반원 가운데를 도는 중(틀이 왼쪽 끝에서 방향을 바꿈)


def _circ(c, r, n=48):
    return Point(*c).buffer(r, n)


def _rack_draw(X, Y):
    t = (X, PY + Y)
    return [affinity.translate(g, *t) for g in (rack_plan_all(), floor_plan().difference(channel()), teeth_ring())]


def _pin_draw(spin):
    return affinity.translate(affinity.rotate(pinion_outline(), math.degrees(spin), origin=(0, 0)), 0.0, PY)


def _arm_draw(spin):
    a = arm_angle(spin)
    g = affinity.rotate(arm_plan(), math.degrees(a), origin=(0, 0)).difference(_circ(pol(ARM_R, a), K.FIT_D / 2, 24))
    return affinity.translate(g, 0.0, PY)


def _frame_draw(X):
    return [affinity.translate(frame_plan(), X, 0.0)] + [_circ((X + sx * WX, WY), RW) for sx in (-1, 1)]


def _rwheels_draw(X, Y):
    return [_circ(p, RW_R) for p in rack_wheel_xy(X, Y)]


@lru_cache(None)
def support_plan():
    return unary_union([box(-TRACK_X, TRACK_Y[0], TRACK_X, TRACK_Y[1]), box(-FOOT[0], TRACK_Y[1] - 1.0, FOOT[0], FOOT[2]), post_plan()]).difference(
        _circ((0.0, PY), JOUR_R + J_CL, 64))


def draw_assembly():
    C_ = K.D.C
    X, Y, spin = pose(TH_SHOW)
    f = K.Fig(1240, 900)
    f.at(660, 760, 3.0)
    f.text(20, 28, f"{NO:03d} {NAME} 조립 — 뒤판 정면도(받침은 투명하게)", "h", "start", px=True)
    f.board()
    for xs in (-X_MAX, X_MAX):
        f.path(affinity.translate(frame_plan(), xs, 0.0), "none", C_["part_s"], 0.8, 0.8, "5 3")
    fr = _frame_draw(X)
    f.printed(fr[0], 0.6)
    for g in fr[1:]:
        f.printed(g, 0.95, "hp2")
    for g in _rwheels_draw(X, Y):
        f.printed(g, 0.95, "hp2")
    ra, gr, tr = _rack_draw(X, Y)
    f.printed(ra, 0.8)
    f.printed(gr, 0.9, "hp2")
    f.printed(tr, 0.95)
    f.path(_circ((0.0, PY), SR), "#cbd5e1", "#475569", 0.8, 0.9, "2 2")
    f.printed(_pin_draw(spin), 0.95)
    f.path(support_plan(), "#e2e8f0", "#334155", 1.0, 0.5)
    f.printed(_arm_draw(spin), 0.95, "hp2")
    for p in rack_wheel_xy(X, Y):
        f.skewer_end(*p, name="")
    f.skewer_end(*K.hole(FOOT_HOLE), name=FOOT_HOLE, dy=-9)
    hx = crank_xy(spin)
    f.skewer_end(*hx, name="")
    f.arc_arrow(0.0, PY, 24, 200, 120)
    f.line(X - 40, 2.0, X - 70, 2.0, "arr", False, True)
    f.label(X - FW + 2, F_BOT + 20, -112, 40, "직사각형 틀(바퀴로 바닥판 위를 굴러요)", "end")
    f.label(rack_wheel_xy(X, Y)[0][0], rack_wheel_xy(X, Y)[0][1], -112, 120, "랙 바퀴(틀 세로 홈 속)", "end")
    f.label(X + H + D + SR, PY + Y, 122, 140, "랙 뒤쪽 층의 안내 홈", "start")
    f.label(0.0, PY - SR, 122, 30, "홈 바퀴(피니언 뒤, 점선 원)", "start")
    f.label(X + H + B, PY + Y + 8, 122, 110, f"내부 랙(안쪽 이 {N_RACK}개)", "start")
    f.label(POST_W, 50.0, 122, 60, "받침(길·발·기둥 한 몸, 투명)", "start")
    f.label(hx[0] + 2, hx[1], 122, 170, "손잡이 꼬치(손잡이 팔 끝)", "start")
    K.notes(f, 820, [
        "주황 빗금 = 출력 부품(진한 빗금은 홈층·바퀴·손잡이 팔), 회색 판 = 받침(피니언 앞), 갈색 원 = 꼬치 끝, 파란 글자 = 꽂는 구멍 이름.",
        f"피니언 축은 제자리에서 돌고, 랙이 틀 안에서 위아래로 미끄러지며 틀이 좌우로 {STROKE:.0f} mm 오가요(점선 = 틀이 가장 왼쪽·오른쪽에 갔을 때). 피니언 {TURNS:.2f} 바퀴에 한 번 오가요.",
        "그림은 피니언이 랙 오른쪽 끝 반원을 돌아 위 줄로 넘어가는 중이에요(틀이 왼쪽 끝에서 방향을 바꾸는 때).",
    ])
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 1180)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 {len(PARTS)}가지({sum(p['count'] for p in PARTS)}개) + 꼬치 자르기 표", "h", "start", px=True)
    # 랙
    g.at(250, 230, 2.2)
    g.text(250, 62, "1 내부 랙(뒤판 + 안내 홈층 + 이층 + 귀, 한 몸) 1개", "t", px=True)
    g.printed(rack_plan_all(), 0.8)
    g.printed(floor_plan().difference(channel()), 0.9, "hp2")
    g.printed(teeth_ring(), 0.95)
    ext = abs(RWH[0]) + TAB_W / 2
    g.dimension(-ext, -abs(RWH[1]) - TAB_W / 2 - 6, ext, -abs(RWH[1]) - TAB_W / 2 - 6, f"길이 {2 * ext:.0f}", (0, 14))
    g.text(250, 230 + 2.2 * 58, f"뒤판 {Z_C[1] - Z_C[0]:g}, 홈층 {Z_G[1] - Z_G[0]:g}, 이층 {Z_RT[1] - Z_RT[0]:g} mm. 모듈 {M:g}, 안쪽 이 {N_RACK}개, 홈 폭 {G_OUT - G_IN:.1f}", "s", px=True)
    # 틀
    g.at(800, 260, 1.6)
    g.text(800, 62, "2 직사각형 틀(창 + 랙 바퀴 세로 홈 + 바퀴 굴대, 한 몸) 1개", "t", px=True)
    g.printed(affinity.translate(frame_plan(), 0, -PY), 0.8)
    for sx in (-1, 1):
        g.path(_circ((sx * WX, WY - PY), AXLE_R), "#fff7ed", "#7c2d12", 1.0)
    g.dimension(-FW, F_BOT - PY - 10, FW, F_BOT - PY - 10, f"폭 {2 * FW:g}", (0, 14))
    # 받침
    g.at(260, 650, 1.5)
    g.text(260, 470, "3 받침(바퀴 길 + 발 + 기둥, 한 몸) 1개 — 앞에서 본 모습", "t", px=True)
    g.printed(affinity.translate(support_plan(), 0, -50), 0.8)
    g.dimension(-TRACK_X, TRACK_Y[0] - 50 - 8, TRACK_X, TRACK_Y[0] - 50 - 8, f"길이 {2 * TRACK_X:g}", (0, 14))
    # 피니언 + 팔
    g.at(800, 600, 3.0)
    g.text(800, 470, "4 피니언(굴대·D 꼴 끝) 1개 + 5 손잡이 팔 1개", "t", px=True)
    g.printed(affinity.rotate(arm_plan(), -90, origin=(0, 0)).difference(_circ((0, -ARM_R), K.FIT_D / 2, 24)), 0.9, "hp2")
    g.printed(pinion_outline(), 0.95)
    g.path(_circ((0, 0), JOUR_R), "none", "#7c2d12", 1.0, 1.0, "3 2")
    g.path(affinity.rotate(hex_plan(), -90, origin=(0, 0)), "#fff7ed", "#7c2d12", 1.0, 1.0)
    g.label(0, -ARM_R, 30, -ARM_R - 4, f"손잡이 구멍(축에서 {ARM_R:g})", "start")
    g.label(RA_P - 1, 1, 30, 18, f"피니언 이 {Z_P}개", "start")
    g.label(2, -3, -30, -18, f"굴대 지름 {2 * JOUR_R:g}", "end")
    # 작은 부품
    g.at(160, 900, 2.6)
    g.text(330, 800, "6 홈 바퀴 1개 · 7 틀 바퀴 2개 · 8 랙 바퀴 2개", "t", px=True)
    g.printed(_circ((10, 0), SR), 0.95)
    g.printed(_circ((40, 0), RW), 0.95)
    g.printed(_circ((70, 0), RW_R), 0.95)
    g.text(330, 900 + 2.6 * 24, f"홈 바퀴 지름 {2 * SR:g}, 틀 바퀴 {2 * RW:g}, 랙 바퀴 {2 * RW_R:g} (가운데 구멍은 꼬치가 도는 크기)", "s", px=True)
    y0 = 1000
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s_['len']} mm {s_['count']}개 — {s_['use']}" + (f"  ({', '.join(s_['at'])})" if s_["at"] else "") for s_ in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, ["멈춤 고리는 쓰지 않아요(꼬치 위 부품은 이웃 면이 막아요). 더 살 것은 없어요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    X, Y, spin = pose(TH_ASM)
    fr = _frame_draw(X)
    rk = _rack_draw(X, Y)
    rw = _rwheels_draw(X, Y)
    pin = _pin_draw(spin)
    sup = support_plan()
    arm = _arm_draw(spin)
    hc = _circ(crank_xy(spin), K.SKEWER_D / 2 + 0.4)
    S = GUIDE["steps"]
    steps = [
        dict(cap=S[0], new=fr, arrows=[(0, 160, 0, 140)]),
        dict(cap=S[1], new=rk + rw, stack=[("랙 바퀴", Z_RWH[1] - Z_RWH[0], "new"), ("", Z_C[0] - Z_RWH[1], "gap"), ("랙 귀", Z_TAB[1] - Z_TAB[0], "new")],
             stack_title="랙 바퀴 꼬치 옆모습(왼쪽이 뒤)"),
        dict(cap=S[2], new=rk + rw, old=fr, arrows=[(X + 70, PY - 20, X + 70, PY + 5)]),
        dict(cap=S[3], new=[pin], old=fr + rk + rw, arrows=[(0, PY - 40, 0, PY - 12)],
             stack=[("홈 바퀴", Z_GR[1] - Z_GR[0], "new"), ("", Z_PIN[0] - Z_GR[1], "gap"), ("피니언", Z_PIN[1] - Z_PIN[0], "new"), ("굴대", Z_ARM[0] - Z_PIN[1], "new")],
             stack_title="가운데 꼬치 옆모습(왼쪽이 뒤)", rod=True),
        dict(cap=S[4], new=[sup], old=fr + rk + rw + [pin], sk=[FOOT_HOLE]),
        dict(cap=S[5], new=[arm, hc], old=fr + rk + rw + [pin, sup], sk_old=[FOOT_HOLE]),
        dict(cap=S[6], old=fr + rk + rw + [pin, sup, arm, hc], sk_old=[FOOT_HOLE],
             spin=[(0.0, PY, 22, 200, 120)], arrows=[(-25, 2, 25, 2), (25, -4, -25, -4)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(1, 15), per_row=3, pw=340,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def _pct(s, lim):
    return f"{100 * s / lim:.0f}퍼센트"


def _tip_widths():
    ring = Point(0, 0).buffer(RA_P - 0.05, 512).exterior
    tp = pinion_outline().intersection(ring)
    tip_p = max(g.length for g in getattr(tp, "geoms", [tp]))
    ts = teeth_ring().intersection(LineString([(-H + 1, RT_R + 0.05), (H - 1, RT_R + 0.05)]))
    tip_s = max(g.length for g in getattr(ts, "geoms", [ts]))
    te = teeth_ring().intersection(Point(H, 0).buffer(RT_R + 0.05, 512).exterior).intersection(box(H + 0.5, -40, 80, 40))
    tip_e = min(g.length for g in getattr(te, "geoms", [te]))
    return tip_p, tip_s, tip_e


@lru_cache(None)
def groove_share(mu=0.3, n=192):
    """손으로 돌릴 때 홈 바퀴가 홈 벽을 미는 힘(홈이 피니언과 랙을 붙잡는 몫)의 범위와, 그 힘이 필요한 자세 수"""
    vals, need = [], 0
    for w in (1, -1):
        for th in theta_grid(n):
            Hn, info = hand_force(th, w, mu, detail=True)
            if info is None:
                continue
            vals.append(info[2])
            need += info[2] > 0.01
    return min(vals), max(vals), need, len(vals)


def check():
    rows = []
    ms = masses()
    # 1 자리
    names = [K.name_of(*K.hole(FOOT_HOLE))]
    rows.append(K.row("꼬치 자리가 뒤판·바닥판 구멍 위", names == [FOOT_HOLE] and all(K.hole(h) is not None for h in FLOOR_HOLES),
                      f"발 꼬치 {FOOT_HOLE}(뒤판, 받침 발 속 — 틀 창 안이라 틀이 오가도 안 닿음), 길 꼬치 {', '.join(FLOOR_HOLES)}(바닥판, 세로). "
                      "피니언 축은 받침 구멍 속, 랙 바퀴 꼬치는 랙 옆 귀에 꽂혀 랙과 함께 다녀요"))
    # 2 원본 구성
    xs = [pose(THETA1 + DU * i / 3000)[0] for i in range(3000)]
    ys = [pose(THETA1 + DU * i / 3000)[1] for i in range(3000)]
    ok2 = Z_P == 12 and N_RACK == 41 and abs(M - 1.6) < 1e-9 and abs(max(xs) - min(xs) - STROKE) < 0.05 and abs(max(ys) - D) < 1e-6 and abs(min(ys) + D) < 1e-6
    rows.append(K.row("원본과 같은 구성: 피니언 이 12, 내부 랙 이 41, 모듈 1.6, 틀 행정 59.87, 랙이 틀 안에서 위아래로 11.4씩", ok2,
                      f"틀이 오가는 거리 {max(xs) - min(xs):.2f} mm(책 {STROKE:.2f}), 랙이 오르내리는 폭 {max(ys) - min(ys):.1f} mm. 원본 식(k139 motion139)을 그대로 옮김. "
                      f"피니언 {TURNS:.3f}바퀴에 한 번 왕복. 위의 크랭크·링크·동기 바(랙을 매다는 안내)는 랙 바퀴와 겹치는 구속이라 뺌(안내 글 simplify)"))
    # 3 이 겹침
    sw = mesh_sweep()
    gf = groove_fit()
    rows.append(K.row("한 주기를 720자세로 나눠 실제 피니언·랙 윤곽이 겹치지 않음(홈 바퀴가 안쪽 벽·가운데·바깥 벽, 랙이 바퀴 홈 틈만큼 기울어 아홉 조합), 홈 바퀴는 늘 홈 안",
                      max(sw.values()) < 1e-3 and gf < 0.01,
                      f"겹친 넓이 가장 클 때 {max(sw.values()):.4f} 제곱 mm(피니언 중심이 길에서 {DEV[0]:.1f}~+{DEV[1]:.1f} mm, 기운 각 {math.degrees(TILT):.2f}도). "
                      f"홈 바퀴가 홈 밖으로 나간 넓이 {gf:.4f}. 곧은 줄에서 끝 반원으로 넘어가는 곳도 이끝끼리 부딪히지 않아요"))
    # 4 넘어감(밀어 따라가기)
    fr = follow_runs()
    lag = max(v["hi"] for v in fr.values())
    lag_mm = max(v["hi_mm"] for v in fr.values())
    lag_seg = {v["seg"] for v in fr.values() if v["hi_mm"] > 0.8 * lag_mm}
    jump = max(v["jump"] for v in fr.values())
    g0, g1, gneed, gn = groove_share()
    bl = backlash_range()
    _fill_guide(lag_mm)
    seg_kr = {"top": "윗줄", "bottom": "아랫줄", "left": "왼 끝 반원", "right": "오른 끝 반원"}
    rows.append(K.row(f"넘어감이 모양으로 확실: 피니언 이가 실제 윤곽으로 랙을 밀어 한 주기 끝까지(끝 반원 둘 포함) 따라감 — 양쪽으로 돌림 × 홈 바퀴가 안쪽 벽·가운데·바깥 벽 × 랙이 바퀴 홈 틈만큼 기움({len(fr)}가지)",
                      all(v["ok"] for v in fr.values()) and lag < 1.5 and jump < 0.4 and all(math.isfinite(b) and a > 0.05 for a, b in bl.values()),
                      "랙은 밀릴 때만 가장 조금 움직인다고 보고(무게·빠르기 도움 없이) 피니언 1도마다 겹치지 않는 가장 가까운 랙 자리를 찾았어요. 원본 식보다 늦는 양(피치선을 따라 잰 mm) "
                      + f"{min(v['lo'] for v in fr.values()):.2f}~{lag:.2f}, 이것을 랙이 실제로 덜 간 거리로 바꾸면 가장 클 때 {lag_mm:.2f} mm({'·'.join(seg_kr[k] for k in sorted(lag_seg))}에서 — 안내 글에 적음). "
                      + f"한 걸음에 바뀐 양 가장 클 때 {jump:.2f} mm — 이가 건너뛰지 않아요. 원본 자리에서 피니언을 앞·뒤로 돌려 닿기까지 이 틈(기운 자세 섞음) "
                      + ", ".join(f"{dv:+.1f}: {a:.2f}~{b:.2f}" for dv, (a, b) in bl.items())
                      + " mm — 늘 양쪽이 막혀 있어서 기세나 무게로 랙이 앞서 나가도 이 틈만큼뿐이에요(앞서 가는 길도 이와 홈이 정함). 틀이 턱까지 들리거나 랙이 틀에 대해 옆으로 놀아도 피니언과 랙 사이는 바뀌지 않아요. "
                      + f"손으로 돌릴 때 홈 벽이 받는 힘 {g0:.2f}~{g1:.2f} 뉴턴, 홈이 힘을 받는 자세 {gneed}/{gn}(이가 피니언을 밀어내는 힘을 홈이 받음)"))
    # 5 잠김
    ml, wl = mu_lock()
    ml5, _ = mu_lock(0.5)
    mls, _ = mu_lock(None, slide=True)
    lifts = [(mu_, sum(1 for w_ in (1, -1) for th_ in theta_grid(192) if (hand_force(th_, w_, mu_, detail=True)[1] or (0,) * 8)[7] < 0)) for mu_ in (0.3, 0.5)]
    rows.append(K.row(f"잠기기 시작하는 마찰 계수가 {LOCK_NEED:g}(0.5 의 1.4배에 1.1배)의 1.1배({K_SAFE * LOCK_NEED:.3f}) 이상(앞·거꾸로, 한 주기 {LOCK_N}자세 — 끝 반원 포함): 모든 닿는 곳 같은 마찰",
                      ml >= K_SAFE * LOCK_NEED,
                      f"모든 닿는 곳이 같은 마찰일 때 {ml:.3f}(이 면만 0.5 로 두면 {ml5:.2f}). 넣은 것: 이 면 미끄럼(마찰로 기운 두 쪽 중 나쁜 쪽), 홈 바퀴·랙 바퀴·틀 바퀴 구멍 마찰(굴러감), "
                      f"피니언 굴대 ↔ 받침 구멍, 무게, 틀이 랙 바퀴에 끌려 들리면 바퀴가 턱 아랫면을 굴러감(마찰 0.3·0.5 에서 틀이 들리는 자세 {lifts[0][1]}·{lifts[1][1]}/{2 * 192}). "
                      f"손 힘이 손(10 뉴턴)의 3배를 넘거나 평형이 없으면 잠김. 가장 먼저 잠기는 곳 각 {wl[1] if wl else 0:.2f}(끝 반원에서 랙이 오를 때). 랙 바퀴 마찰은 부호를 나눠 정확히 풂. "
                      f"랙 바퀴를 같은 자리의 미끄럼 받침(책처럼 틀 벽에 미끄러짐)으로 바꾸면 {mls:.2f} 에서 잠겨 {LOCK_NEED:g} 에 못 미쳐요 — 그래서 바퀴. 위 크랭크 안내는 랙의 가로 자리를 못 잡아 이 받침 대신이 될 수 없어요"))
    # 6 손 힘
    h3, h5 = hand_cycle(0.3, 1), hand_cycle(0.5, 1)
    h3r, h5r = hand_cycle(0.3, -1), hand_cycle(0.5, -1)
    hmax = max(h3[0], h5[0], h3r[0], h5r[0])
    rows.append(K.row("손잡이를 돌리는 힘이 작음(앞·거꾸로, 손 10 뉴턴의 5분의 1 아래)", hmax < 2.0,
                      f"마찰 0.3 일 때 가장 큰 힘 {h3[0] / G_ACC:.0f}·{h3r[0] / G_ACC:.0f} 그램 무게(앞·거꾸로), 0.5 일 때 {h5[0] / G_ACC:.0f}·{h5r[0] / G_ACC:.0f} 그램 무게"))
    # 7 입체 겹침
    bad, worst, n = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0(한 주기 24자세 × 놀음 {len(VARIANTS)}가지: 홈 틈 두 끝, 랙·피니언·틀 앞뒤 놀음, 틀 내려앉음, 랙 옆 놀음), 부품 쌍마다", not bad,
                      "; ".join(bad[:4]) if bad else f"{n}쌍을 재어 겹친 부피 가장 클 때 {worst:.4f} 세제곱 mm(꼬치·고리·바퀴까지 모두, 뒤판·바닥판 포함)"))
    # 8 폭·크기
    x0e, x1e = extent()
    big = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        big.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1])))
    rows.append(K.row(f"모든 자세에서 틀·랙·안내·받침이 뒤판 폭({K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}) 안, 출력 부품이 모두 180 mm 이하",
                      x0e >= K.BOARD_X[0] and x1e <= K.BOARD_X[1] and all(v <= 180 for _, v in big),
                      f"한 주기 72자세에서 차지하는 가로 범위 {x0e:.1f}~{x1e:.1f}. 가장 긴 부품: " + ", ".join(f"{n_} {v:.0f}" for n_, v in sorted(big, key=lambda t: -t[1])[:3]) + " mm"))
    # 9 기울어짐
    lw, ln = lean_check()
    rows.append(K.row(f"피니언이 받침 구멍 틈만큼 기울어도(틈 {J_CL:g} ÷ 홈 바퀴 ~ 받침 가운데 {Z_BC - Z_RC:.1f} mm) 이가 끼지 않음, 꼬치 위 부품은 이웃 면이 막음", lw < 0.01,
                      f"네 쪽으로 {math.degrees(LEAN):.1f}도 기울인 {ln}자세에서 피니언을 2도 안에서 돌려 맞추면 랙과 겹친 부피 가장 클 때 {lw:.4f} 세제곱 mm. "
                      "틀 바퀴·랙 바퀴·홈 바퀴는 꼬치 위에서 기울 수 있지만 앞뒤 이웃 면과 0.3~0.5 mm 라 그만큼만 기울고 빠지지 않아요(아래 쌓기 표)"))
    # 10 손가락
    fg, fwh, own = finger_check()
    rows.append(K.row(f"손가락 자리: 손잡이 끝 {FINGER_L:g} mm 를 쥔 손가락(지름 {FINGER_D:g})이 한 주기 내내 다른 부품·뒤판·바닥판과 {FINGER_GAP:.1f} mm 이상", fg >= FINGER_GAP and own < 0.01,
                      f"가장 가까울 때 {fg:.1f} mm({fwh}), 손가락이 제 팔과 겹친 부피 {own:.3f}. 손잡이 꼬치 끝 뒤판 앞 {SK_HANDLE[2]:g} mm"))
    # 11 굳기
    F, s_p, sig_p, s_r, sig_r = tooth_stress()
    fl = forced_loads()
    sl, zsl = pinion_layer_stress(fl["Ng"], max(fl["Ft"], F))
    # D 꼴 끝 비틀림: 납작한 단면은 극 2차 모멘트 식이 작게 나오므로 직사각형(긴 변 2·D_R, 짧은 변 2·D_HALF)의 생브낭 식 τ = T ÷ (α b t²)
    bt = D_R / D_HALF
    alpha = float(np.interp(bt, [1.0, 1.5, 2.0, 2.5, 3.0, 4.0], [0.208, 0.231, 0.246, 0.258, 0.267, 0.282]))
    tau_hex = HAND_N * ARM_R / (alpha * (2 * D_R) * (2 * D_HALF) ** 2)
    axle = HAND_N * (Z_WH[0] + Z_WH[1] - 2 * Z_F[1]) / 2 / (math.pi * (2 * AXLE_R) ** 3 / 32)
    lay = [sl, tau_hex * math.sqrt(3), axle]
    pla = [sig_p, sig_r, fl["gwall"], fl["island"], fl["slot"], fl["post"], fl["post_z"], fl["arm"]]
    skw = [fl["stub"], fl["rwsk"], fl["handle"], fl["foot_sk"], fl["floor_sk"]]
    ok11 = max(lay) * K_SAFE <= SIG_LAYER and max(pla) * K_SAFE <= SIG_PLANE and max(skw) * K_SAFE <= SIG_SKEWER and fl["foot_pull"] * K_SAFE <= PEG_PULL
    rows.append(K.row(f"굳기(1.1배 여유): 틀을 붙잡고(손이 버티는 힘 {HOLD_N:g} 뉴턴까지) 손잡이를 손(10 뉴턴)으로 억지로 돌려도(어느 쪽·어느 자세든, 모든 닿는 곳 마찰 0~0.5 전부) 힘이 지나가는 길의 출력물·꼬치가 견딤",
                      ok11,
                      f"틀이 못 가면 랙은 위아래로만 놀아 홈 벽이 쐐기처럼 받아요. 마찰이 작을수록 커지는데, 틀을 붙잡는 힘이 {HOLD_N:g} 뉴턴을 넘으면 손이 미끄러져 틀이 움직이므로 거기까지예요"
                      f"({len(MU_SWEEP) * 2 * 2 * 240}가지 중 {fl['capped']}가지가 여기 걸림). 홈 힘 가장 클 때 {fl['Ng']:.0f} 뉴턴(마찰 {fl['mu']:g}, 각 {fl['th']:.2f}), 이 힘 {fl['Ft']:.0f} 뉴턴, 랙 바퀴 하나 {fl['Q']:.0f} 뉴턴, 굴대가 받침에 {fl['Fb']:.0f} 뉴턴. "
                      f"세워 뽑은 피니언 굴대(지름 {2 * JOUR_R:g})·D 꼴 끝 층 사이 {_pct(sl, SIG_LAYER)}(높이 {zsl:.1f}, 홈 힘·이 힘을 받침 구멍 앞까지 지렛대로)·{_pct(tau_hex * math.sqrt(3), SIG_LAYER)}, 틀 바퀴 굴대(세워 뽑힘, 손 10 뉴턴을 하나가) {_pct(axle, SIG_LAYER)}. "
                      f"이 힘 {F:.0f} 뉴턴일 때 피니언 이뿌리 {_pct(sig_p, SIG_PLANE)}·랙 이뿌리 {_pct(sig_r, SIG_PLANE)}. "
                      f"홈 바퀴 꼬치(지렛대 {fl['stub_lever']:.1f}) {_pct(fl['stub'], SIG_SKEWER)}, 홈 바깥 벽 {_pct(fl['gwall'], SIG_PLANE)}·안쪽 섬 뿌리 {_pct(fl['island'], SIG_PLANE)}, 랙 바퀴 꼬치 {_pct(fl['rwsk'], SIG_SKEWER)}, 틀 홈 옆 {_pct(fl['slot'], SIG_PLANE)}, "
                      f"받침 기둥 {_pct(fl['post'], SIG_PLANE)}(앞뒤 {_pct(fl['post_z'], SIG_PLANE)}). 받침: 길 구멍이 헐거워 길 꼬치는 위로 뽑히는 힘을 받지 않고(옆 힘 {fl['floor_V']:.0f} 뉴턴, 굽힘 {_pct(fl['floor_sk'], SIG_SKEWER)}), "
                      f"들리거나 넘어지려는 것은 발 꼬치(뒤판·발에 꼭 낌)가 옆 힘으로 받아요 — 앞으로 당김 {fl['foot_a']:.0f}·억지 돌림 {fl['foot_b']:.0f}, 합쳐 {fl['foot_V']:.0f} 뉴턴(굽힘 {_pct(fl['foot_sk'], SIG_SKEWER)}, 뒤판 구멍 눌림 {fl['foot_bear']:.1f}). "
                      f"발 꼬치가 뒤판에서 뽑히는 힘은 손이 앞으로 당기는 {fl['foot_pull']:g} 뉴턴을 혼자 받아도 {PEG_PULL / K_SAFE:.1f} 뉴턴(n134 기준 {PEG_PULL:g} 나누기 1.1) 아래. "
                      f"손잡이 꼬치 {_pct(fl['handle'], SIG_SKEWER)}, 손잡이 팔 {_pct(fl['arm'], SIG_PLANE)}"))
    # 12 손잡이 팔 고정
    ph = hex_play()
    xp_in = vol(xpin_local() ^ gear_local())
    xp_arm = vol(xpin_local() ^ arm_local())
    rows.append(K.row("손잡이 팔이 모양으로 묶임: 가로 꼬치가 팔 통(꼭 낌)과 굴대 끝(헐거움)을 가로지름, D 꼴 끝이 돌림을 전함(헛도는 각 3도 아래)",
                      xp_in < 0.01 and xp_arm < 0.01 and SK_XPIN <= 2 * HUB_R - 0.5 and Z_XPIN + K.TURN_D / 2 * math.sqrt(2) < Z_HEX[1] and 2 * ph < 3.0 and D_R * ph * DEG < BORE_CL,
                      f"가로 꼬치 {SK_XPIN} mm 가 통(지름 {2 * HUB_R:g}) 안에 숨음. D 꼴 끝(맞면 {2 * D_HALF:g}, 구멍 틈 한쪽 {HEX_CL:g})을 실제 윤곽으로 돌려 처음 닿는 각 {ph:.2f}도 → 헛도는 각 {2 * ph:.1f}도(안내 글에 적음). "
                      f"그동안 가로 꼬치 자리가 움직이는 거리 {D_R * ph * DEG:.2f} mm < 굴대 끝 구멍 틈 {BORE_CL:.2f} mm"))
    # 13 손잡이
    eng = Z_ARM[1] - Z_ARM[0]
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 꼬치 8 mm 이상 물림, 끝이 뒤판 앞 60 mm 이내", ARM_R >= 18 and eng >= 8 and SK_HANDLE[2] <= 60,
                      f"손잡이 꼬치 구멍이 축에서 {ARM_R:g} mm, 팔 두께 {eng:g} mm 를 꿰뚫어 물림, 뒤판 앞 {SK_HANDLE[1]:g}~{SK_HANDLE[2]:g} mm"))
    # 14 꼬치 길이
    lens = [SK_RWH, SK_FOOT, SK_STUB, SK_HANDLE, SK_FLOOR]
    cut_ok = _cut_text() in GUIDE["steps"][0]
    ok14 = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and all(abs((z1 - z0) - Ln) < 1e-9 for Ln, z0, z1 in lens)
            and -K.BOARD_T < SK_FOOT[1] < -K.BOARD_T + 1.0 and SK_FOOT[2] <= Z_POST[1] and cut_ok
            and SK_STUB[2] - Z_PIN[0] >= 10 and SK_RWH[2] <= Z_TAB[1] and Z_TAB[1] - Z_C[0] >= 10 and RINGS[2] + RINGS[4] == 0)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 발 꼬치 끝이 뒤판 구멍 속, 꼬치 자르기 글이 표와 같음, 고리 없음", ok14,
                      f"발 꼬치 {SK_FOOT[1]:.1f}~{SK_FOOT[2]:.1f}(뒤판 뒷면 {-K.BOARD_T:g}). 피니언 가운데 꼬치 물림 {SK_STUB[2] - Z_PIN[0]:.1f} mm, 랙 바퀴 꼬치가 랙 옆 귀에 {Z_TAB[1] - Z_C[0]:.1f} mm 물림. "
                      f"꼬치 자르기 글: {_cut_text()}. 모두 {sum(s_['count'] for s_ in SKEWERS)}개, 고리 없음(꼬치 위 부품은 이웃 면이 막아요)"))
    # 15 앞뒤 쌓기
    stack = [("틀 판 앞 ↔ 랙 뒤판", Z_C[0] - Z_F[1]), ("틀 판 앞 ↔ 틀 바퀴", Z_WH[0] - Z_F[1]), ("틀 바퀴 ↔ 길 벽", Z_TW[0] - Z_WH[1]),
             ("랙 바퀴 ↔ 랙 뒤판", Z_C[0] - Z_RWH[1]), ("홈 바닥 ↔ 홈 바퀴", Z_GR[0] - Z_G[0]), ("홈 바퀴 ↔ 피니언 뒷면", Z_PIN[0] - Z_GR[1]),
             ("홈층 앞 ↔ 피니언 뒷면", Z_PIN[0] - Z_G[1]), ("피니언 앞 ↔ 받침 기둥", Z_POST[0] - Z_PIN[1]), ("랙 이층 앞 ↔ 받침 기둥", Z_POST[0] - Z_RT[1]),
             ("받침 앞 ↔ 손잡이 팔", Z_ARM[0] - Z_POST[1]), ("턱 ↔ 랙 바퀴(앞으로 다 놀 때)", Z_LIP[0] - Z_RWH[1] - RACK_FWD)]
    ok15 = all(v >= 0.3 - 1e-9 for _, v in stack[:-1]) and stack[-1][1] >= 0.2 and B_TOOTH >= 6.0
    rows.append(K.row("앞뒤(z) 쌓기: 맞닿는 면마다 0.3 mm 이상 띄움, 이 폭 겹침 6 mm 이상", ok15,
                      ", ".join(f"{k_} {v:.1f}" for k_, v in stack) + f". 피니언·랙 이가 겹치는 폭 {B_TOOTH:g} mm"))
    # 16 구멍 크기
    hr = {"홈 바퀴(도는)": (_hole_r(groove_roller_local(), 12.0, (0.0, 0.0)), K.TURN_D / 2),
          "피니언 가운데(꼭 낌)": (_hole_r(gear_local(), 17.0, (0.0, 0.0)), K.FIT_D / 2),
          "손잡이 팔 끝(꼭 낌)": (_hole_r(arm_local(), 35.0, pol(ARM_R, ARM_PHI)), K.FIT_D / 2),
          "받침 발(꼭 낌)": (_hole_r(support_solid(), 15.0, K.hole(FOOT_HOLE)), K.FIT_D / 2),
          "랙 옆 귀(꼭 낌)": (_hole_r(rack_local(), 12.0, RWH), K.FIT_D / 2),
          "바퀴(도는)": (_hole_r(wheel_local(), 7.0, (0.0, 0.0)), AXLE_HOLE),
          "받침 굴대 구멍": (_hole_r(support_solid(), 25.0, (0.0, PY)), JOUR_R + J_CL)}
    ok16 = all(abs(a - b) < 0.06 for a, b in hr.values())
    rows.append(K.row("꼬치·굴대가 구멍에 들어감(부품을 잘라 구멍 크기를 잼)", ok16,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 지름 {K.SKEWER_D:g}, 굴대 {2 * JOUR_R:g}"))
    # 17 이 모양
    tip_p, tip_s, tip_e = _tip_widths()
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상(피니언·랙 곧은 줄·끝 반원)", min(tip_p, tip_s, tip_e) >= 1.2,
                      f"피니언 이끝 {tip_p:.2f} mm(이끝 높이 모듈의 {P_ADD:g}배), 랙 곧은 줄 {tip_s:.2f}, 끝 반원 {tip_e:.2f} mm(실제 윤곽을 이끝선에서 잘라 잼)"))
    # 18 살 두께
    walls = {"홈 바깥 벽": R_OUT - G_OUT, "홈 안 섬": 2 * G_IN, "틀 홈 옆": FW - (abs(RWH[0]) + RW_SLOT[0]),
             "틀 창 옆 ↔ 홈": abs(RWH[0]) - RW_SLOT[0] - WIN[0], "랙 옆 귀 구멍 둘레": TAB_W / 2 - K.FIT_D / 2,
             "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2, "굴대 꼬치 구멍 둘레": JOUR_R - K.FIT_D / 2, "굴대 끝 가로 구멍 옆": D_R - K.TURN_D / 2,
             "바퀴 테": RW - AXLE_HOLE, "받침 굴대 구멍 둘레": BOSS_R - JOUR_R - J_CL,
             "받침 발 꼬치 둘레": FOOT[0] - K.FIT_D / 2}
    walls["틀(잘라 잼)"] = K.min_wall(frame_plan())
    walls["랙 뒤판(잘라 잼)"] = K.min_wall(K.D.man_slice(rack_local(), 6.0))
    walls["받침(잘라 잼)"] = K.min_wall(K.D.man_slice(support_solid(), 25.0))
    rows.append(K.row("살 두께 2 mm 이상(구멍 둘레 포함)", all(v >= K.MIN_WALL - 0.05 for v in walls.values()), ", ".join(f"{k_} {v:.1f}" for k_, v in walls.items())))
    # 19 서포트·물샐틈·출력판
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 45도보다 눕는 아래 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k_} {'예' if v else '아니오'}" for k_, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, _ in sizes) + " mm"))
    # 20 무대
    hand_hi = PY + ARM_R + K.SKEWER_D / 2
    rows.append(K.row("무대 안: 틀이 바닥판 위, 틀 위 끝·손잡이가 뒤판 높이 안", F_BOT - K.BASE_TOP >= 3 and F_TOP <= K.BOARD_Y[1] - 3 and hand_hi <= K.BOARD_Y[1],
                      f"틀 판 아래 끝이 바닥판 위 {F_BOT - K.BASE_TOP:.0f} mm(바퀴는 바닥판 위를 굴러요), 틀 위 끝 {F_TOP:g}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 손잡이 가장 높을 때 {hand_hi:.0f}. "
                      f"랙(바퀴 포함) {ms['rack']['g']:.0f} g, 틀(바퀴 포함) {ms['frame']['g']:.0f} g"))
    # 21 조립 순서
    pw, pwhere, centered = assembly_path()
    rows.append(K.row("조립 순서: 틀(바퀴 끼운 채), 랙(바퀴·꼬치 끼운 채), 피니언(홈 바퀴 끼운 채), 받침, 길·발 꼬치, 손잡이 팔, 가로 꼬치가 차례로 막힘 없이 들어감",
                      pw < 1e-3 and centered,
                      f"제자리까지 여러 자리로 나눠 넣어 볼 때 가장 큰 겹침 {pw:.4f} 세제곱 mm {pwhere if pw >= 1e-4 else ''}. "
                      f"홈 바퀴(지름 {2 * SR:g})는 바깥 끝이 랙 이끝선 안이라 앞에서 홈에 들어가요. 길 꼬치는 위에서 아래로, 가로 꼬치는 옆에서 제 축을 따라 넣어요".strip()))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    X, Y, spin = pose(TH_ASM)
    mv = dict(movers(TH_ASM))
    S = GUIDE["steps"]
    gear = gear_local().rotate((0, 0, math.degrees(spin))).translate((0.0, PY, 0.0))
    arm = arm_local().rotate((0, 0, math.degrees(spin))).translate((0.0, PY, 0.0))
    P = lambda f, s: dict(kind="print", file=f"139-{f}.stl", solid=s)          # noqa: E731
    SK = lambda ln, at, s: dict(kind="skewer", len=ln, at=at, solid=s)        # noqa: E731
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.0),
        steps=[
            dict(text=S[0], add=[P("frame", mv["틀"]), P("wheel", mv["왼 바퀴"]), P("wheel", mv["오른 바퀴"])]),
            dict(text=S[1], add=[SK(SK_RWH[0], "랙 옆 귀", mv["왼 랙 바퀴 꼬치"]), SK(SK_RWH[0], "랙 옆 귀", mv["오른 랙 바퀴 꼬치"]),
                                 P("rack-wheel", mv["왼 랙 바퀴"]), P("rack-wheel", mv["오른 랙 바퀴"])]),
            dict(text=S[2], add=[P("rack", mv["랙"])]),
            dict(text=S[3], add=[SK(SK_STUB[0], "피니언 가운데", mv["홈 바퀴 꼬치"]), P("groove-roller", mv["홈 바퀴"]), P("pinion", gear)]),
            dict(text=S[4], add=[P("support", support_solid())] + [SK(SK_FLOOR[0], h, floor_skewer(h)) for h in FLOOR_HOLES]
                 + [SK(SK_FOOT[0], FOOT_HOLE, _sk(*K.hole(FOOT_HOLE), SK_FOOT[1], SK_FOOT[2]))]),
            dict(text=S[5], add=[P("arm", arm), SK(SK_HANDLE[0], "손잡이", mv["손잡이 꼬치"]), SK(SK_XPIN, "팔 가운데 통", mv["가로 꼬치"])]),
            dict(text=S[6], add=[]),
        ])
