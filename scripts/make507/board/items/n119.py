# 119 미끄럼 홈의 이중 랙 피니언 — 출력만으로 만들기(구멍판).
# 3D 모델 src/mm507/models/m119.ts, 키트 src/mm507/kit/k119.ts(K119·mangle119·rackOutline119·gearOutline119), 설계표 docs/mm507-sheets/119.md.
# 원본: 한 방향으로 고르게 도는 피니언(이 8개, 모듈 0.04 = 2 mm)이 길쭉한 타원꼴 무한 랙(곧은 변 이 9개씩, 양끝 반원 이 8개씩, 모두 34개)의
#   위 변과 아래 변을 번갈아 물어 랙을 곧게 왕복시킨다. 피니언 축은 고정된 홈 막대의 세로 홈 안에서 오르내린다. 랙 끝에서는 피니언이
#   반원(이 16개 기어의 반쪽)을 돌아 반대 변으로 넘어간다(맹글 랙). 피니언 5.25바퀴에 랙 한 번 왕복(행정 104.5 mm).
# 출력으로 바꾼 곳(학생 말 풀이는 GUIDE.simplify):
#   · 안내 홈: 랙 판 가운데층에 피니언 중심이 다니는 길(피치 곡선에서 8 mm 밖)을 따라 닫힌 홈을 팠다. 피니언 뒤 꼬치에 끼운 「홈 바퀴」(지름 12)가
#     홈 속을 굴러 피니언이 랙에서 멀어지지도(바깥 벽), 너무 파고들지도(안쪽 벽) 않게 한다. 랙 끝을 돌아 넘어가는 길은 이 홈 모양 + 이 물림 + 세로 홈이 정한다.
#     원본 모델은 위치를 식으로 정해 홈이 없다. 홈이 없으면 피니언이 이의 미는 힘·제 무게로 빠져 나간다(시간 흉내 검사).
#   · 랙 안내: 원본의 위·아래 들보 대신 랙 판에 붙은 굴대(지름 6.5) 둘에 「랙 바퀴」(지름 15)를 끼우고, 뒤판에 꽂은 「레일」 둘(같은 부품, 위·아래 뒤집어 씀)의
#     홈 속을 굴린다. 위 바퀴는 랙 왼쪽 위, 아래 바퀴는 랙 오른쪽 아래(랙 가운데에 점대칭)라 랙이 위아래로도, 비스듬히도 못 움직인다.
#     바퀴가 랙과 함께 다니니 랙은 홈 테두리 크기면 되고(뒤판 폭 안), 바퀴는 굴러서 꼬치 마찰이 구멍 반지름 ÷ 바퀴 반지름으로 준다.
#     미끄럼 들보로는 랙 끝을 돌 때 마찰이 되먹여 잠겼다(잠기기 시작하는 마찰 계수 0.4 대). 뒤판 고정 바퀴로 하면 랙이 152 mm 로 길어져 뒤판 밖으로 나갔다.
#   · 홈 막대: 원본처럼 세로 홈 하나. 위아래 끝이 레일과 같은 꼬치 K15·K3 에 꽂힌다(레일 앞면에 얹힘).
#   · 손잡이: 피니언 앞 굴대(지름 12)·D 꼴 끝(둥근 끝의 두 면을 평평하게 깎음)이 피니언과 한 몸. 손잡이 팔(축에서 45)은 D 꼴 끝에 끼우고, 팔 가운데 통과 D 꼴 끝을 가로지르는
#     25 mm 꼬치로 빠지지 않게 묶는다(마찰로만 끼우지 않음). 축이 오르내리니 손이 48 mm 따라 오르내린다.
#   · 랙 가운데 높이 86 → 100(레일 꼬치를 구멍 줄 3·15 에 맞추고, 손잡이가 가장 낮을 때 손가락이 바닥판에서 12 mm 넘게 떨어지게).
# 좌표(mm): x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판 z −6~0). 랙 자기 좌표: 원점 = 랙 가운데, y 는 랙 가운데선(CY) 기준.
# 피니언 각 θ(라디안, 앞에서 보아 반시계 +). θ = 1.6 에서 피니언이 위 변 한가운데(모델 t = 1).
import io
import itertools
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

NO = 119
NAME = "미끄럼 홈의 이중 랙 피니언"
MODEL = "m119"
DEG = math.pi / 180
TAU = 2 * math.pi
PA = 20 * DEG

# ═════════════════ 원본 치수(k119.ts K119 × 50) ═════════════════
M_CY = 1.72 * K.UNIT                     # 모델 랙 가운데 높이 86
M = 0.04 * K.UNIT                        # 모듈 2
Z_P = 8                                  # 피니언 잇수
N_ST, N_END = 9, 8                       # 곧은 변 이 9개씩, 끝 반원 이 8개씩
N_RACK = 2 * N_ST + 2 * N_END            # 34
RP = Z_P * M / 2                         # 피니언 피치 반지름 8
H = N_END * M                            # 랙 피치 곡선 반높이 = 끝 반원 피치 반지름 16
L = N_ST * math.pi * M                   # 곧은 변 길이 56.55
DC = H + RP                              # 피니언 중심이 다니는 길(랙 가운데선에서) 24
A_ANG = L / RP                           # 곧은 변 구간 각 7.069
B_ANG = math.pi * DC / RP                # 끝 반원 구간 각 9.425
PERIOD = 2 * A_ANG + 2 * B_ANG           # 한 주기(피니언 각) 32.99 = 5.25 바퀴
STROKE = 2 * (L / 2 + DC)                # 랙 행정 104.5

# ═════════════════ 이 모양(출력용) ═════════════════
P_ADD, P_DED, P_THICK = 0.75, 1.25, 0.88  # 피니언: 이끝 0.75 모듈(키트 1.0 — 이끝 두께 1.2 mm 넘게: 이끝 원에서 잰 호 1.45), 이뿌리 1.25, 피치원 이 두께 비 0.88(키트 0.96 — 홈 안쪽 벽까지 0.6 mm 파고들어도 이 틈이 남게)
R_ADD, R_DED, R_THICK = 0.7, 1.45, 0.80  # 랙: 이끝 0.7(키트 0.8 — 끝 반원 이끝 두께 1.2 mm 넘게: 1.39), 이뿌리 1.45(키트 1.25), 이 두께 0.80(키트 0.88) — 홈 안쪽 벽까지 0.6 mm 파고들어도 안 닿게
RA_P = RP + P_ADD * M                    # 9.5
RF_P = RP - P_DED * M                    # 5.5
RA_R = H + R_ADD * M                     # 랙 이끝 17.4(가운데선에서)

# ═════════════════ 안내 홈·홈 바퀴 ═════════════════
SR = 6.2                                 # 홈 바퀴 반지름(지름 12.4). 안쪽 끝(24 − 6.2 = 17.8)이 랙 이끝(17.4) 밖이라 앞에서 넣을 수 있음
G_CL = 0.3                               # 홈 바퀴 ↔ 홈 틈(한쪽, 사포 없이 들어가게)
G_OUT = RP + SR                          # 홈 바깥 벽: 피치 곡선에서 14.2(바퀴가 바깥 벽에 닿으면 꼭 제 물림)
G_IN = RP - SR - 2 * G_CL                # 홈 안쪽 벽: 피치 곡선에서 1.2
G_PLAY = G_OUT - G_IN - 2 * SR           # 0.6
OW_T = 3.6                               # 홈 바깥 벽 두께(억지로 돌려 바퀴가 벽을 세게 밀어도 층이 안 벌어지게)
R_OUTER = H + G_OUT + OW_T               # 홈층 바깥(가운데선에서) 33.8
WIN_R = 10.0                             # 랙 가운데 창
GR_HUB = K.TURN_D / 2 + 2.0              # 홈 바퀴 앞 허리 반지름(피니언 뒷면에 작은 반지름으로만 닿게)
X_MAX = L / 2 + DC                       # 랙 가운데가 가는 끝 52.27

# ═════════════════ 자리 ═════════════════
CY = 100.0                               # 랙 가운데선 높이
# 랙 바퀴(랙에 붙어 다님): 랙 자기 좌표 (−RR_D, +RR_YA) 위 바퀴, (+RR_D, −RR_YA) 아래 바퀴(점대칭)
RR = 7.5                                 # 랙 바퀴 반지름(지름 15)
PEG_R = 3.25                             # 랙 판에 붙은 바퀴 굴대(지름 6.5, 세워 뽑힘)
RR_HOLE = PEG_R + 0.2                    # 바퀴 구멍 반지름(지름 6.9)
RR_D = 52.2                              # 바퀴 가로 자리(랙 가운데에서). 레일 바깥 끝이 뒤판 옆 끝 안에 들게
RR_YA = 47.0                             # 바퀴 세로 자리
RR_CL = 0.3                              # 바퀴 ↔ 레일 홈 벽 틈(한쪽)
BAND_W = 14.0                            # 랙 판에서 바퀴 굴대까지 뻗은 띠 폭
PEG_BOSS = 7.0                           # 굴대 둘레 둥근 판
TOP_RR = (-RR_D, RR_YA)
BOT_RR = (RR_D, -RR_YA)
RAIL_TOP_SK = ("B15", "K15")             # 위 레일 꼬치(아래 레일은 점대칭 자리 T3·K3)
RAIL_BOT_SK = ("T3", "K3")
RAIL_HOLES = list(RAIL_TOP_SK) + list(RAIL_BOT_SK)
RAIL_XY = [K.hole(h) for h in RAIL_HOLES]
BAR_HOLES = ("K15", "K3")                # 홈 막대 꼬치(레일과 같은 꼬치, 35 mm)
CORNER_R = 2.0

# ═════════════════ 앞뒤(z) 쌓기 ═════════════════
Z_C = (0.0, 3.0)                         # 랙 판(뒤판에 닿아 미끄러짐) + 바퀴 띠
Z_G = (3.0, 8.0)                         # 랙 홈층
Z_RT = (8.0, 15.5)                       # 랙 이층
Z_PIN = (8.5, 16.5)                      # 피니언(이 폭 겹침 7.0)
Z_RR = (3.1, 3.4, 7.4)                   # 랙 바퀴: 뒤 허리 3.1~3.4(랙 판 앞면과 0.1), 구르는 테 3.4~7.4
Z_PEG = (Z_C[1] - 0.1, Z_RR[2])          # 바퀴 굴대(끝 = 바퀴 앞면)
Z_RAIL = (Z_C[1] + 0.6, 7.9, 17.0)       # 레일: 아래 벽·끝 벽 뒤끝 3.6(랙 띠와 0.6 — 랙이 앞으로 0.5 놀아도 안 닿음), 덮개 7.9~17.0(바퀴 앞면과 0.5 = 랙이 앞뒤로 노는 양)
RAIL_LOW_T = 4.2                         # 레일 안쪽 벽 두께(피니언 이끝·랙 홈층 바깥과 1 mm 넘게 띄움)
RAIL_END_T = 2.0
RAIL_OUT = 165.0 - CY                    # 레일 바깥 끝(랙 가운데선에서 65)
Z_GR = (4.0, 7.4, 8.2)                   # 홈 바퀴: 테 4.0~7.4(홈 바닥 3.0 과 1.0), 앞 허리 ~8.2(피니언 뒷면과 0.3)
Z_CHAMF = (7.7, 7.9)                     # 홈 안쪽 벽 위 끝을 45도로 넓혀(1.2 → 1.4 = 랙 이끝) 이층을 받침(서포트 없이)
SK_STUB = (20, Z_GR[0], Z_GR[0] + 20.0)  # 피니언 가운데 꼬치(홈 바퀴 축, 피니언 구멍에 꼭 낌)
Z_STUB_TOP = SK_STUB[2]                  # 피니언 가운데 구멍 끝(꼬치를 끝까지 밀면 제자리, 그 위는 뾰족한 지붕)
JOUR_R = 6.0                             # 앞 굴대 반지름(지름 12, 홈 막대 세로 홈 속을 오르내림)
S_CL = 0.2                               # 앞 굴대 ↔ 세로 홈 틈(한쪽)
SLOT_W = 2 * (JOUR_R + S_CL)             # 12.4
SK_LONG = (35, -8.0, 27.0)               # 레일 + 홈 막대 꼬치 K15·K3(뒤끝 2 mm 나옴, 앞끝 = 홈 막대 앞면)
SK_RAIL = (25, -8.0, 17.0)               # 레일만 꽂는 꼬치 B15·T3(앞끝 = 레일 앞면)
Z_BAR = (Z_RAIL[2] + 0.3, SK_LONG[2])    # 홈 막대 판 17.3~27(레일 앞면과 0.3)
RACK_PLAY = Z_RAIL[1] - Z_RR[2]          # 랙이 앞뒤로 노는 양 0.5(바퀴 앞면이 레일 덮개에 닿을 때까지)
Z_ARM = (27.3, 37.3)                     # 손잡이 팔(홈 막대 앞면·꼬치 끝과 0.3)
D_R = 5.9                                # 굴대 끝 D 꼴: 둥근 반지름(굴대 6 안), 손잡이 팔이 끼워져 돌림을 전함
D_HALF = 3.5                             # D 꼴 평평한 두 면이 축에서(맞면 7) — 면이 길어(반 길이 4.8) 헛도는 각이 작음
HEX_CL = 0.1                             # D 꼴 구멍 틈(한쪽, 한 번 꽂는 자리라 작게)
Z_HEX = (Z_ARM[0], 42.4)                 # D 꼴 끝(팔 통을 꿰뚫어 가로 꼬치가 지남)
HUB_R = 13.0                             # 팔 가운데 통(홈 막대 앞면을 덮어 굴대가 기울지 않게, 가로 꼬치가 꿰뚫음)
Z_HUB = (Z_ARM[0], 42.7)
Z_XPIN = 37.0                            # 가로 꼬치 높이(통·D 꼴 끝을 가로지름, 평평한 두 면을 꿰뚫음)
SK_XPIN = 25                             # 가로 꼬치 길이(통 지름 26 안에 듦)
ARM_R = 45.0                             # 손잡이 꼬치 구멍이 축에서
ARM_W = 8.0                              # 팔 폭
PAD_R = K.FIT_D / 2 + 2.0
SK_HANDLE = (30, Z_ARM[0], Z_ARM[0] + 30.0)   # 손잡이 꼬치(팔을 꿰뚫음, 뒤끝 = 팔 뒷면)
BAR_HW = 11.0                            # 홈 막대 반폭
BAR_Y = (34.0, 166.0)                    # 홈 막대 위아래 끝
SKEWERS = [
    dict(len=SK_LONG[0], count=2, use="레일 + 홈 막대(뒤판에 꽂음)", at=list(BAR_HOLES)),
    dict(len=SK_RAIL[0], count=2, use="레일(뒤판에 꽂음)", at=[RAIL_TOP_SK[0], RAIL_BOT_SK[0]]),
    dict(len=SK_STUB[0], count=1, use="홈 바퀴 축(피니언 가운데 구멍에 꼭 끼움)", at=[]),
    dict(len=SK_HANDLE[0], count=1, use="손잡이(손잡이 팔 끝 구멍을 꿰뚫어 꼭 끼움)", at=[]),
    dict(len=SK_XPIN, count=1, use="가로 꼬치(손잡이 팔 통과 굴대 끝을 가로질러 팔이 안 빠지게)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []

RHO = 1.24e-3                            # g/mm³(꽉 채움으로 잡음: 무게가 마찰을 키우는 쪽)
G_ACC = 9.81e-3                          # N/g
MU_LIST = (0.3, 0.5)
LOCK_NEED = 0.7                          # 0.5 의 1.4배
HAND_N = 10.0
SIG_LAYER = 10.0                         # 세워 뽑은 굴대의 층 사이 응력 한도(N/mm²)
SIG_PLANE = 20.0                         # 층을 따라(판 방향)
SIG_SKEWER = 35.0
FINGER_D, FINGER_L, FINGER_GAP = 16.0, 15.0, 12.0
BASE_FRONT = 48.0 - K.BOARD_FRONT        # 바닥판 앞 끝 63


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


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


# ═════════════════ 이 모양(k119.ts 그대로 옮김) ═════════════════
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
def rack_outline():
    """타원 무한 랙 윤곽(랙 자기 좌표). 곧은 변은 압력각 20도 사다리꼴 이, 끝 반원은 이 16개 기어의 반쪽(k119 rackOutline119)"""
    p = math.pi * M
    yr = H - R_DED * M
    yt = RA_R
    half = R_THICK * p / 4
    wt = half - R_ADD * M * math.tan(PA)
    wr = half + R_DED * M * math.tan(PA)
    ZE = 2 * N_END
    stepE = TAU / ZE
    end = []
    for k in range(N_END):
        end += involute_tooth(ZE, H, yt, yr, -math.pi / 2 + (k + 0.5) * stepE, R_THICK)
        if k < N_END - 1:
            end.append(pol(yr, -math.pi / 2 + (k + 1) * stepE))
    out = []
    for k in range(N_ST):
        xc = -L / 2 + (k + 0.5) * p
        out += [(xc - wr, -yr), (xc - wt, -yt), (xc + wt, -yt), (xc + wr, -yr)]
    out.append((L / 2, -yr))
    out += [(q[0] + L / 2, q[1]) for q in end]
    out.append((L / 2, yr))
    for k in range(N_ST):
        xc = L / 2 - (k + 0.5) * p
        out += [(xc + wr, yr), (xc + wt, yt), (xc - wt, yt), (xc - wr, yr)]
    out.append((-L / 2, yr))
    out += [(-q[0] - L / 2, -q[1]) for q in end]
    out.append((-L / 2, -yr))
    return orient(Polygon(out).buffer(0))


def stadium_r(r):
    """랙 가운데 곧은 선(길이 L)에서 r 만큼 떨어진 곳까지(트랙 모양)"""
    return LineString([(-L / 2, 0.0), (L / 2, 0.0)]).buffer(r, quad_segs=96)


@lru_cache(None)
def channel():
    """안내 홈(랙 자기 좌표): 피치 곡선에서 G_IN ~ G_OUT 밖"""
    return stadium_r(H + G_OUT).difference(stadium_r(H + G_IN))


# ═════════════════ 움직임(k119 mangle119 그대로, mm) ═════════════════
def mangle(theta):
    """피니언 각 theta → (u, 랙 가운데 x, 피니언 중심 높이(랙 가운데선 기준), 피니언 돈 각, 구간, 바깥 법선 n)"""
    raw = theta - 1.6 + A_ANG / 2
    u = raw - math.floor(raw / PERIOD) * PERIOD
    spin = raw - math.pi / 2
    if u < A_ANG:
        return u, -L / 2 + RP * u, DC, spin, 0, (0.0, 1.0)
    if u < A_ANG + B_ANG:
        b = math.pi / 2 + (u - A_ANG) * RP / DC
        return u, L / 2 - DC * math.cos(b), DC * math.sin(b), spin, 1, (math.cos(b), math.sin(b))
    if u < 2 * A_ANG + B_ANG:
        return u, L / 2 - RP * (u - A_ANG - B_ANG), -DC, spin, 2, (0.0, -1.0)
    b = 1.5 * math.pi + (u - 2 * A_ANG - B_ANG) * RP / DC
    return u, -L / 2 - DC * math.cos(b), DC * math.sin(b), spin, 3, (math.cos(b), math.sin(b))


def theta_of_u(u):
    return u + 1.6 - A_ANG / 2


def spin_of(theta):
    return theta - 1.6 + A_ANG / 2 - math.pi / 2


def locus_U(px, py):
    """랙 자기 좌표의 피니언 중심 → 길 위 위상 U(mangle 의 u 와 같은 단위), 길에서 바깥으로 떨어진 양 δ, 바깥 법선"""
    if abs(px) <= L / 2:
        if py >= 0:
            return (L / 2 - px) / RP, py - DC, (0.0, 1.0)
        return A_ANG + B_ANG + (px + L / 2) / RP, -py - DC, (0.0, -1.0)
    if px < -L / 2:
        vx, vy = px + L / 2, py
        r = math.hypot(vx, vy)
        b = math.atan2(vy, vx) % TAU
        return A_ANG + (b - math.pi / 2) * DC / RP, r - DC, (vx / r, vy / r)
    vx, vy = px - L / 2, py
    r = math.hypot(vx, vy)
    b = math.atan2(vy, vx)
    if b < math.pi / 2:
        b += TAU
    return 2 * A_ANG + B_ANG + (b - 1.5 * math.pi) * DC / RP, r - DC, (vx / r, vy / r)


def wrapP(e):
    return (e + PERIOD / 2) % PERIOD - PERIOD / 2


# 조립 자세: 랙 가운데 x = 0, 피니언이 아래 변 한가운데, 손잡이 팔이 곧장 위(홈 막대를 팔 위로 씌울 수 있게)
U_ASM = A_ANG + B_ANG + A_ANG / 2
TH_ASM = theta_of_u(U_ASM)
ARM_PHI = math.pi / 2 - spin_of(TH_ASM)


def arm_angle(spin):
    return spin + ARM_PHI


def pose(theta):
    """피니언 각 → (랙 가운데 x, 피니언 중심 높이(CY 기준), 피니언 돈 각)"""
    _, X, Y, spin, _, _ = mangle(theta)
    return X, Y, spin


def crank_xy(Y, spin, dx=0.0):
    a = arm_angle(spin)
    return (dx + ARM_R * math.cos(a), CY + Y + ARM_R * math.sin(a))


# ═════════════════ 입체(조립 좌표) ═════════════════
def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def cross_hole(r, zc, ang, length, up=1.0):
    """축(원점)을 지나 xy 평면에서 각 ang 쪽으로 뚫는 가로 구멍(z = zc). 눈물 끝이 up(+1: +z, −1: −z) 쪽"""
    g = teardrop(0.0, 0.0, r)
    m = K.prism(g, -length / 2, length / 2)                      # x→가로, y→z(뾰족한 쪽 +), z→구멍 길이
    m = m.rotate((90, 0, 0))                                     # (x, y, z) → (x, −z, y): 구멍 길이가 −y, 뾰족한 쪽이 +z
    if up < 0:
        m = m.rotate((180, 0, 0))
    return m.rotate((0, 0, math.degrees(ang) + 90)).translate((0, 0, zc))


@lru_cache(None)
def carrier_plan():
    """랙 판(뒤판에 닿는 층): 홈층 테두리 + 바퀴 굴대까지 뻗은 띠 둘(점대칭)"""
    g = stadium_r(R_OUTER)
    for p in (TOP_RR, BOT_RR):
        g = g.union(K.stadium((p[0], 0.0), p, BAND_W)).union(Point(*p).buffer(PEG_BOSS, quad_segs=32))
    return g.difference(stadium_r(WIN_R))


@lru_cache(None)
def groove_plan():
    return stadium_r(R_OUTER).difference(channel()).difference(stadium_r(WIN_R))


@lru_cache(None)
def teeth_plan():
    return rack_outline().difference(stadium_r(WIN_R))


@lru_cache(None)
def rack_local():
    """랙(자기 좌표, z 는 조립 그대로): 랙 판 + 홈층 + 이층 + 바퀴 굴대 둘, 한 몸"""
    outer = stadium_r(R_OUTER).difference(stadium_r(H + G_OUT))
    land0 = K.prism(stadium_r(H + G_IN), Z_G[0] - 0.1, Z_CHAMF[0])
    land1 = K.prism(stadium_r(H + G_IN + (Z_CHAMF[1] - Z_CHAMF[0])), Z_CHAMF[1] - 0.01, Z_CHAMF[1] + 0.05)
    land = (land0 + (K.prism(stadium_r(H + G_IN), Z_CHAMF[0] - 0.05, Z_CHAMF[0]) + land1).hull()) - K.prism(stadium_r(WIN_R), Z_G[0] - 1, Z_G[1] + 1)
    m = (K.prism(carrier_plan(), Z_C[0], Z_C[1]) + K.prism(outer, Z_G[0] - 0.1, Z_G[1]) + land
         + K.prism(teeth_plan(), Z_RT[0] - 0.1, Z_RT[1]))
    for p in (TOP_RR, BOT_RR):
        m = m + cyl(PEG_R, Z_PEG[0], Z_PEG[1], *p, 48)
    return m


def rack_solid(X, dy=0.0, dz=0.0):
    return rack_local().translate((X, CY + dy, dz))


def rack_print():
    return _place(rack_local())


@lru_cache(None)
def rack_roller_local():
    """랙 바퀴(자기 좌표): 뒤 허리 + 구르는 테, 굴대가 도는 구멍"""
    m = cyl(RR_HOLE + 2.15, Z_RR[0], Z_RR[1] + 0.05, n=48) + cyl(RR, Z_RR[1], Z_RR[2], n=96)
    return m - cyl(RR_HOLE, Z_RR[0] - 1.0, Z_RR[2] + 1.0, n=48)


def rack_rollers(X, dy=0.0, dz=0.0):
    return [rack_roller_local().translate((X + p[0], CY + p[1] + dy, dz)) for p in (TOP_RR, BOT_RR)]


def rack_roller_print():
    """앞면을 바닥에: 허리가 위로"""
    return _place(rack_roller_local().rotate((180, 0, 0)))


@lru_cache(None)
def rail_plan_parts():
    """위 레일(조립 자리) 평면: 덮개 전체, 안쪽 벽, 바깥 벽, 끝 벽"""
    yc = CY + RR_YA
    x0 = -RR_D - X_MAX - RR - RR_CL - RAIL_END_T
    x1 = -RR_D + X_MAX + RR + RR_CL + RAIL_END_T
    y_lo_face = yc - RR - RR_CL
    y_up_face = yc + RR + RR_CL
    y0, y1 = y_lo_face - RAIL_LOW_T, CY + RAIL_OUT
    cover = rounded_box(x0, y0, x1, y1, CORNER_R)
    inner = box(x0, y0, x1, y_lo_face)
    outer = box(x0, y_up_face, x1, y1)
    ends = unary_union([box(x0, y0, x0 + RAIL_END_T, y1), box(x1 - RAIL_END_T, y0, x1, y1)])
    return cover, inner.intersection(cover), outer.intersection(cover), ends.intersection(cover)


@lru_cache(None)
def rail_top_solid():
    """위 레일(조립 자리): 앞 덮개(바퀴를 앞에서 막음) + 안쪽·끝 벽(랙 띠 위로 0.3 띄움) + 바깥 벽(뒤판까지, 꼬치 둘)"""
    cover, inner, outer, ends = rail_plan_parts()
    m = (K.prism(cover, Z_RAIL[1], Z_RAIL[2]) + K.prism(unary_union([inner, ends]), Z_RAIL[0], Z_RAIL[1] + 0.05)
         + K.prism(outer, 0.0, Z_RAIL[1] + 0.05))
    for h in RAIL_TOP_SK:
        m = m - cyl(K.FIT_D / 2, -1.0, Z_RAIL[2] + 1.0, *K.hole(h), 48)
    return m


@lru_cache(None)
def rail_bot_solid():
    return rail_top_solid().rotate((0, 0, 180)).translate((0.0, 2 * CY, 0.0))


def rail_print():
    """앞면(덮개)을 바닥에: 벽이 위로 섬"""
    return _place(rail_top_solid().rotate((180, 0, 0)))


def hex_plan(grow=0.0):
    """굴대 끝 D 꼴(둥근 끝의 두 면을 깎음, 긴 쪽 = +x = 팔 쪽). grow: 구멍 틈"""
    return Point(0, 0).buffer(D_R + grow, quad_segs=48).intersection(box(-D_R - 1, -D_HALF - grow, D_R + 1, D_HALF + grow))


@lru_cache(None)
def arm_plan():
    return unary_union([K.stadium((0.0, 0.0), (ARM_R, 0.0), ARM_W), Point(0, 0).buffer(HUB_R, quad_segs=48),
                        Point(ARM_R, 0.0).buffer(PAD_R, quad_segs=32)])


@lru_cache(None)
def gear_local():
    """피니언 + 앞 굴대 + D 꼴 끝(자기 좌표: 원점 = 축, z 는 조립 그대로, 피니언 돈 각 0), 가운데 꼬치 구멍, 끝에 가로 꼬치가 도는 구멍"""
    gear = K.prism(pinion_outline(), Z_PIN[0], Z_PIN[1])
    r0 = RF_P - 0.1
    z0 = Z_PIN[1] - 0.1
    prof = [(0.0, z0), (r0, z0), (JOUR_R, z0 + JOUR_R - r0), (JOUR_R, Z_ARM[0]), (0.0, Z_ARM[0])]
    jour = mf.CrossSection([prof]).revolve(64)                            # 이뿌리 안에서 45도로 굵어지는 굴대, 끝 턱(z 27.3)에 손잡이 팔이 얹힘
    hx = K.prism(affinity.rotate(hex_plan(), math.degrees(ARM_PHI), origin=(0, 0)), Z_ARM[0] - 0.1, Z_HEX[1])
    r = K.FIT_D / 2
    roof = mf.Manifold.cylinder(1.15 * r, r, 0.01, 48).translate((0, 0, Z_STUB_TOP - 0.01))   # 뾰족한 지붕(서포트 없음)
    xh = cross_hole(K.TURN_D / 2, Z_XPIN, ARM_PHI + math.pi / 2, 2 * D_R + 4, 1.0)
    return gear + jour + hx - cyl(r, Z_PIN[0] - 1.0, Z_STUB_TOP, n=48) - roof - xh


@lru_cache(None)
def arm_local():
    """손잡이 팔(자기 좌표, 피니언 돈 각 0 일 때): 가운데 통 + 팔, D 꼴 구멍이 통을 꿰뚫음, 가로 꼬치 구멍(꼭 낌), 끝에 손잡이 구멍(꿰뚫음)"""
    lever = unary_union([K.stadium((HUB_R - 2.0, 0.0), (ARM_R, 0.0), ARM_W), Point(ARM_R, 0.0).buffer(PAD_R, quad_segs=32)])
    plan = affinity.rotate(lever, math.degrees(ARM_PHI), origin=(0, 0))
    m = K.prism(plan, *Z_ARM) + cyl(HUB_R, Z_HUB[0], Z_HUB[1], n=96)
    hx = K.prism(affinity.rotate(hex_plan(HEX_CL), math.degrees(ARM_PHI), origin=(0, 0)), Z_ARM[0] - 1.0, Z_HUB[1] + 1.0)
    hp = pol(ARM_R, ARM_PHI)
    xh = cross_hole(K.FIT_D / 2, Z_XPIN, ARM_PHI + math.pi / 2, 2 * HUB_R + 2, 1.0)
    return m - (hx + xh) - cyl(K.FIT_D / 2, Z_ARM[0] - 1.0, Z_ARM[1] + 1.0, *hp, 48)


@lru_cache(None)
def xpin_local():
    """가로 꼬치(자기 좌표, 피니언 돈 각 0): 팔과 직각, 통 지름 안"""
    m = mf.Manifold.cylinder(SK_XPIN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((0, 0, -SK_XPIN / 2))
    return m.rotate((0, 90, 0)).rotate((0, 0, math.degrees(ARM_PHI) + 90)).translate((0, 0, Z_XPIN))


@lru_cache(None)
def pinion_local():
    """피니언과 손잡이 팔을 끼운 한 덩어리(함께 돎)"""
    return gear_local() + arm_local()


def pinion_solid(Y, spin, dx=0.0, dz=0.0):
    return pinion_local().rotate((0, 0, math.degrees(spin))).translate((dx, CY + Y, dz))


def xpin_solid(Y, spin, dz=0.0):
    return xpin_local().rotate((0, 0, math.degrees(spin))).translate((0.0, CY + Y, dz))


def pinion_print():
    """피니언 뒷면을 바닥에: 굴대·D 꼴 끝이 위로 섬(가로 구멍은 눈물 모양)"""
    return _place(gear_local())


def arm_print():
    """손잡이 팔 뒷면을 바닥에: 통이 위로 섬(D 꼴 구멍은 세로, 가로 구멍은 눈물 모양)"""
    return _place(arm_local())


@lru_cache(None)
def groove_roller_local():
    m = cyl(SR, Z_GR[0], Z_GR[1] + 0.05, n=96) + cyl(GR_HUB, Z_GR[1], Z_GR[2], n=48)
    return m - cyl(K.TURN_D / 2, Z_GR[0] - 1, Z_GR[2] + 1, n=48)


def groove_roller_solid(Y, dx=0.0, dz=0.0):
    return groove_roller_local().translate((dx, CY + Y, dz))


def groove_roller_print():
    return _place(groove_roller_local())


def stub_solid(Y, dx=0.0, dz=0.0):
    return _sk(dx, CY + Y, SK_STUB[1] + dz, SK_STUB[2] + dz)


def handle_solid(Y, spin, dx=0.0, dz=0.0):
    return _sk(*crank_xy(Y, spin, dx), SK_HANDLE[1] + dz, SK_HANDLE[2] + dz)


@lru_cache(None)
def bar_plan():
    g = rounded_box(-BAR_HW, BAR_Y[0], BAR_HW, BAR_Y[1], 4.0)
    return g.difference(K.stadium((0.0, CY - DC - RR_CL), (0.0, CY + DC + RR_CL), SLOT_W))   # 랙이 레일 틈만큼 오르내려도 굴대가 홈 끝에 안 닿게


@lru_cache(None)
def bar_solid():
    """홈 막대(조립 자리): 세로 홈, 위·아래 끝 꼬치 구멍(레일 앞면에 얹힘)"""
    m = K.prism(bar_plan(), *Z_BAR)
    for h in BAR_HOLES:
        m = m - cyl(K.FIT_D / 2, Z_BAR[0] - 1, Z_BAR[1] + 1, *K.hole(h), 48)
    return m


def bar_print():
    return _place(bar_solid())


PARTS = [
    dict(file="119-rack.stl", label="타원 무한 랙(끝없이 이어진 고리 모양, 이 34개 + 안내 홈 + 랙 판 + 바퀴 굴대 둘, 한 몸)", count=1, make=rack_print,
         pose="평평한 뒷면(랙 판)을 바닥에 놓고 뽑아요(받침(서포트, 허공에 뜬 곳을 받치는 기둥) 없음)"),
    dict(file="119-pinion.stl", label="피니언(이 8개) + 앞 굴대 + D 꼴 끝(한 몸)", count=1, make=pinion_print,
         pose="피니언 뒷면을 바닥에 놓아 굴대가 위로 서게 뽑아요(받침 없음, 끝의 가로 구멍은 눈물 모양(위가 뾰족한 구멍))"),
    dict(file="119-arm.stl", label="손잡이 팔(D 꼴 구멍 통 + 가로 꼬치 구멍)", count=1, make=arm_print,
         pose="팔 뒷면을 바닥에 놓고 가운데 통이 위로 서게 뽑아요(받침 없음, 가로 구멍은 눈물 모양)"),
    dict(file="119-groove-roller.stl", label="홈 바퀴(지름 12.4)", count=1, make=groove_roller_print,
         pose="납작하게 눕혀 뽑아요(받침 없음)"),
    dict(file="119-rack-roller.stl", label="랙 바퀴(지름 15)", count=2, make=rack_roller_print,
         pose="넓은 앞면을 바닥에 놓고 뽑아요(받침 없음). 2개"),
    dict(file="119-rail.stl", label="레일(바퀴가 구르는 홈, 위·아래 같은 부품)", count=2, make=rail_print,
         pose="앞면(덮개)을 바닥에 놓고 벽이 위로 서게 뽑아요(받침 없음). 2개"),
    dict(file="119-slotbar.stl", label="홈 막대(세로 홈)", count=1, make=bar_print,
         pose="납작하게 눕혀 뽑아요(받침 없음)"),
]


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for p in RAIL_XY:
        b = b - cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *p, 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0] + 10, K.BASE_TOP, BASE_FRONT + K.BOARD_T)).translate((K.BOARD_X[0] - 5, 0.0, -K.BOARD_T))


def board_skewer(i):
    h = RAIL_HOLES[i]
    z0, z1 = (SK_LONG if h in BAR_HOLES else SK_RAIL)[1:]
    return _sk(*RAIL_XY[i], z0, z1)


@lru_cache(None)
def statics():
    out = [("위 레일", rail_top_solid()), ("아래 레일", rail_bot_solid()), ("홈 막대", bar_solid())]
    out += [(f"{RAIL_HOLES[i]} 꼬치", board_skewer(i)) for i in range(4)]
    out += [("뒤판", board_solid()), ("바닥판", base_solid())]
    return out


def movers(theta, dY=0.0, dX=0.0, dzr=0.0, dzp=0.0):
    X, Y, spin = pose(theta)
    rr = rack_rollers(X + dX, 0.0, dzr)
    return [("랙", rack_solid(X + dX, 0.0, dzr)), ("위 랙 바퀴", rr[0]), ("아래 랙 바퀴", rr[1]),
            ("피니언", pinion_solid(Y + dY, spin, 0.0, dzp)),
            ("홈 바퀴", groove_roller_solid(Y + dY, 0.0, dzp)), ("홈 바퀴 꼬치", stub_solid(Y + dY, 0.0, dzp)),
            ("손잡이 꼬치", handle_solid(Y + dY, spin, 0.0, dzp)), ("가로 꼬치", xpin_solid(Y + dY, spin, dzp))]


# ═════════════════ 무게 ═════════════════
@lru_cache(None)
def masses():
    import trimesh
    out = {}
    rk = rack_local() + rack_roller_local().translate((*TOP_RR, 0.0)) + rack_roller_local().translate((*BOT_RR, 0.0))
    for nm, m in (("rack", rk), ("pinion", pinion_local() + groove_roller_local())):
        tm = K.to_mesh(m)
        g = float(tm.volume) * RHO
        cg = tuple(float(v) for v in tm.center_mass)
        Izz = float(tm.moment_inertia[2, 2]) * RHO                    # 무게 중심 둘레
        out[nm] = dict(g=g, cg=cg, J=Izz + g * (cg[0] ** 2 + cg[1] ** 2))
    return out


# ═════════════════ 물림을 실제 윤곽으로 ═════════════════
@lru_cache(None)
def _rack_tiles():
    rk = rack_outline()
    tiles = []
    for i in range(-8, 8):
        for j in range(-3, 3):
            t = rk.intersection(box(i * 10.0, j * 10.0, (i + 1) * 10.0, (j + 1) * 10.0))
            if not t.is_empty and t.area > 1e-6:
                tiles.append(t)
    return tiles, shapely.STRtree(tiles)


@lru_cache(None)
def _pinion_rot(k):
    return affinity.rotate(pinion_outline(), k * 0.05, origin=(0, 0))


def mesh_overlap(spin, px, py):
    """피니언(돈 각 spin, 랙 자기 좌표 중심 px, py)과 랙 이의 겹친 넓이(제곱 mm). 각은 0.05도 단위로 맞춤"""
    k = int(round(math.degrees(spin) / 0.05)) % int(360 / 0.05)
    g = affinity.translate(_pinion_rot(k), px, py)
    tiles, tree = _rack_tiles()
    a = 0.0
    for i in tree.query(g):
        t = tiles[int(i)]
        if t.intersects(g):
            a += t.intersection(g).area
    return a


def locus_xy(U, off=0.0):
    _, X, Y, _, _, n = mangle(theta_of_u(U))
    return -X + off * n[0], Y + off * n[1]


@lru_cache(None)
def mesh_sweep(n=900):
    """한 주기 n 자세: 원본 식 자리에서 피니언·랙 윤곽이 겹치지 않는지(홈 바퀴가 바깥 벽·안쪽 벽에 붙은 두 경우), 홈 바퀴가 홈 안에 드는지"""
    ch = channel()
    shapely.prepare(ch)
    worst = {0.0: 0.0, -G_PLAY: 0.0}
    out = 0.0
    for i in range(n):
        th = 1.6 + PERIOD * i / n
        u, X, Y, spin, ph, nn = mangle(th)
        for off in worst:
            px, py = -X + off * nn[0], Y + off * nn[1]
            worst[off] = max(worst[off], mesh_overlap(spin, px, py))
            out = max(out, Point(px, py).buffer(SR, quad_segs=32).difference(ch).area)
    return worst, out


def follow(direction=1, off=0.0, step_deg=2.0):
    """피니언을 손으로 돌리면 이가 랙을 밀어요. 랙은 밀릴 때만 가장 조금 움직인다고 보고, 피니언 각마다 실제 윤곽이 겹치지 않는
    가장 가까운 랙 자리(길 위 위상 U)를 찾아요. 돌려주는 값: 원본 식보다 랙이 늦은 양(피치선 위 mm)의 범위, 한 걸음에 바뀐 가장 큰 양"""
    th0 = 1.6
    U = mangle(th0)[0]
    n = int(round(PERIOD / (step_deg * DEG)))
    lo, hi, jump, prev, ok = 9.0, -9.0, 0.0, None, True
    for i in range(1, n + 1):
        th = th0 + direction * i * step_deg * DEG
        spin = mangle(th)[3]

        def ov(Uq):
            return mesh_overlap(spin, *locus_xy(Uq, off))
        if ov(U) > 1e-4:
            a, b = U, U
            for _ in range(60):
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
            U = b
        e = direction * RP * wrapP(mangle(th)[0] - U)
        lo, hi = min(lo, e), max(hi, e)
        if prev is not None:
            jump = max(jump, abs(e - prev))
        prev = e
    return dict(lo=lo, hi=hi, jump=jump, ok=ok)


@lru_cache(None)
def follow_runs():
    return {(d, off): follow(d, off) for d in (1, -1) for off in (0.0, -G_PLAY)}


def half_backlash():
    p = math.pi * M
    return (p - (P_THICK + R_THICK) * p / 2) / 2


# ═════════════════ 힘: 준정적 평형(잠기기 시작하는 마찰 계수, 손 힘) ═════════════════
RB_GR = K.TURN_D / 2                     # 홈 바퀴 구멍 반지름(꼬치 위에서 돎)
RB_RR = RR_HOLE                          # 랙 바퀴 구멍 반지름(굴대 위에서 돎)


def _columns(theta, w, mu, mt, tilt, hand="tan"):
    """피니언 각 theta, 도는 쪽 w(+1 반시계) 에서 닿는 곳마다 힘 1 이 피니언(x, y, 돌림)·랙(x, y, 돌림)에 주는 몫.
    마찰은 실제로 미끄러지는 쪽의 반대(움직임에서 정함). 홈 바퀴·랙 바퀴는 굴러서 구멍 마찰만(구멍 반지름 ÷ 바퀴 반지름).
    랙 바퀴는 랙에 붙어 다니며 레일 홈의 아래·위 벽 중 하나에 닿아요(b0·b1 위 바퀴, b2·b3 아래 바퀴)."""
    ms = masses()
    Wr, Wp = ms["rack"]["g"] * G_ACC, ms["pinion"]["g"] * G_ACC
    cgp = ms["pinion"]["cg"][:2]
    u, X, Y, spin, ph, n = mangle(theta)
    h = 1e-4
    X1, Y1 = mangle(theta + h)[1:3]
    X0, Y0 = mangle(theta - h)[1:3]
    VX, VY = w * (X1 - X0) / (2 * h), w * (Y1 - Y0) / (2 * h)
    C = (0.0, Y)
    R0 = (X, 0.0)
    t_d = (-rot90(n)[0] * w, -rot90(n)[1] * w)                       # 피니언 피치점이 움직이는 쪽
    Pt = (C[0] - RP * n[0], C[1] - RP * n[1])
    phi = arm_angle(spin)
    rk_ = (ARM_R * math.cos(phi), ARM_R * math.sin(phi))
    hv = (-w * math.sin(phi), w * math.cos(phi))
    if hand == "path":                                                # 손잡이가 실제로 움직이는 쪽으로 민다
        hv = _unit((-w * rk_[1], VY + w * rk_[0]))
    rcg = _rot(cgp, spin)
    sgx = 0.0 if abs(VX) < 1e-6 else math.copysign(1.0, VX)

    def pc(Fp, rp_, Mx, rr=None):
        c = [Fp[0], Fp[1], _cross(rp_, Fp) + Mx, 0.0, 0.0, 0.0]
        if rr is not None:
            c[3], c[4], c[5] = -Fp[0], -Fp[1], _cross(rr, (-Fp[0], -Fp[1]))
        return c
    cols = {}
    t = rot90(n)
    for gs, name in ((1.0, "gout"), (-1.0, "gin")):                   # 홈 바퀴: 바깥 벽·안쪽 벽
        gN = (-gs * n[0], -gs * n[1])
        Pg = (C[0] + gs * SR * n[0] - R0[0], C[1] + gs * SR * n[1] - R0[1])
        vrel = (-VX, VY)
        ws = -(vrel[0] * t[0] + vrel[1] * t[1]) / (gs * SR)           # 굴러가는 바퀴의 도는 빠르기
        rel = w - ws
        Mb = (0.0 if abs(rel) < 1e-6 else math.copysign(1.0, rel)) * mu * RB_GR
        ft = -Mb / (gs * SR)
        gF = (gN[0] + ft * t[0], gN[1] + ft * t[1])
        cols[name] = [gF[0], gF[1], -Mb, -gF[0], -gF[1], _cross(Pg, (-gF[0], -gF[1]))]
    for ss, name in ((1.0, "sL"), (-1.0, "sR")):                      # 앞 굴대 ↔ 세로 홈 왼·오른 벽(미끄럼)
        rs = (-ss * JOUR_R, 0.0)
        su = _unit((w * rot90(rs)[0], VY + w * rot90(rs)[1]))
        cols[name] = pc((ss - mu * su[0], -mu * su[1]), rs, 0.0)
    mb = mu * RB_RR / RR
    for k, ((lx, ly), s_) in enumerate(((TOP_RR, 1.0), (TOP_RR, -1.0), (BOT_RR, 1.0), (BOT_RR, -1.0))):
        f = (-mb * sgx, s_)                                           # 랙 바퀴(랙에 붙음): 레일 아래 벽이 위로(+1)·위 벽이 아래로(−1) 밂, 굴대 자리에 걸림
        cols[f"b{k}"] = [0.0, 0.0, 0.0, f[0], f[1], _cross((lx, ly), f)]
    tooth = {}
    for flank in (1.0, -1.0):
        u0 = (flank * math.cos(PA) * t_d[0] - math.sin(PA) * n[0], flank * math.cos(PA) * t_d[1] - math.sin(PA) * n[1])
        ut = _rot(u0, tilt * flank * math.atan(mt))
        tooth[flank] = pc((-ut[0], -ut[1]), (Pt[0] - C[0], Pt[1] - C[1]), 0.0, (Pt[0] - R0[0], Pt[1] - R0[1]))
    hcol = [hv[0], hv[1], _cross(rk_, hv), 0.0, 0.0, 0.0]
    b = [0.0, Wp, -_cross(rcg, (0.0, -Wp)), 0.0, Wr, 0.0]
    return cols, tooth, hcol, b


_EXCL = (("gout", "gin"), ("sL", "sR"), ("b0", "b1"), ("b2", "b3"))


def hand_force(theta, w, mu, mt=None, hand="tan"):
    """손잡이 꼬치에 드는 힘(뉴턴, 접선 방향). 이 면 마찰이 힘을 기울이는 두 쪽 중 큰 쪽. 평형이 없으면 inf(잠김)"""
    mt = mu if mt is None else mt
    worst = -math.inf
    for tilt in (1.0, -1.0):
        cols, tooth, hcol, b = _columns(theta, w, mu, mt, tilt, hand)
        names = list(cols)
        mats = []
        for flank in (1.0, -1.0):
            for combo in itertools.combinations(names, 4):
                s = set(combo)
                if any(a in s and c in s for a, c in _EXCL):
                    continue
                mats.append([tooth[flank]] + [cols[c] for c in combo] + [hcol])
        A = np.transpose(np.array(mats), (0, 2, 1))
        dets = np.linalg.det(A)
        A = A[np.abs(dets) > 1e-9]
        x = np.linalg.solve(A, np.broadcast_to(np.array(b), (len(A), 6))[..., None])[..., 0]
        okm = np.all(x[:, :5] > -1e-9, axis=1)
        best = float(x[okm, 5].min()) if okm.any() else math.inf
        worst = max(worst, best)
    return worst


H_CAP = 30.0                              # 손 힘이 이보다 커야 하면 잠긴 것으로 봐요(손 10 뉴턴의 3배)


def _bad(mu, mt, n, hand="tan"):
    for d in (1, -1):
        for i in range(n):
            th = 1.6 + PERIOD * (i + 0.5) / n
            Hn = hand_force(th, d, mu, mt, hand)
            if not math.isfinite(Hn) or Hn > H_CAP:
                return (d, mangle(th)[0])
    return None


@lru_cache(None)
def mu_lock(mt_fixed=None, n=96, hand="tan"):
    """잠기기 시작하는 마찰 계수(모든 닿는 곳이 같은 값; mt_fixed 를 주면 이 면 마찰만 그 값으로 둠)"""
    lo, hi = 0.3, 1.6
    if _bad(lo, mt_fixed, n, hand):
        return lo, _bad(lo, mt_fixed, n, hand)
    if not _bad(hi, mt_fixed, n, hand):
        return hi, None
    for _ in range(8):
        mid = (lo + hi) / 2
        if _bad(mid, mt_fixed, n, hand):
            hi = mid
        else:
            lo = mid
    return lo, _bad(hi, mt_fixed, n, hand)


@lru_cache(None)
def hand_cycle(mu, w, n=96):
    vals = [hand_force(1.6 + PERIOD * (i + 0.5) / n, w, mu) for i in range(n)]
    return max(vals), min(vals)


def handle_path(n=720):
    """손잡이 꼬치가 움직이는 빠르기(피니언 1 라디안 돌 때 mm)와 접선에서 벗어난 각"""
    sp, dev = [], 0.0
    for i in range(n):
        th = 1.6 + PERIOD * i / n
        _, X, Y, spin, _, _ = mangle(th)
        h = 1e-4
        VY = (mangle(th + h)[2] - mangle(th - h)[2]) / (2 * h)
        a = arm_angle(spin)
        v = (-ARM_R * math.sin(a), VY + ARM_R * math.cos(a))
        sp.append(math.hypot(*v))
        dev = max(dev, abs(math.atan2(_cross((-math.sin(a), math.cos(a)), v), (-math.sin(a) * v[0] + math.cos(a) * v[1]))))
    return min(sp), max(sp), dev


# ═════════════════ 시간 흉내(속도·마찰·무게, 홈이 길을 정하는지) ═════════════════
K_MESH = 100.0                           # 이 맞닿음 굳기(N/mm) — 실제보다 무르게(계산이 안정하게), 10배로 해도 결론이 같은지 따로 돌림
K_GROOVE = 100.0                         # 홈 벽 굳기
C_MESH = 0.03                            # 감쇠(N·s/mm)
K_HAND, C_HAND = 3000.0, 3.0             # 손(손잡이를 따라가는 손목) 굳기 N·mm/rad, 감쇠 N·mm·s
V0 = 0.5                                 # 마찰 방향을 부드럽게 바꾸는 빠르기(mm/s)
BL_NU = 120                              # 이 틈 표: 길 위 위상 나눔
BL_D = (-1.2, -1.0, -0.8, -0.7, -0.6, -0.5, -0.4, -0.2, 0.0, 0.3, 0.6, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5)   # 길에서 바깥으로 떨어진 양(mm)
BL_E = 3.3                               # 이 만큼(피치선 mm) 돌려도 안 닿으면 이가 빠진 것(이 간격 6.28 의 반 넘게)


@lru_cache(None)
def backlash_table():
    """실제 피니언·랙 윤곽으로 잰 이 틈 표. 위상 U(BL_NU 칸), 바깥으로 떨어진 양 δ(BL_D) 마다 피니언을 원본 각에서
    앞(+)·뒤(−)로 얼마나(피치선 mm) 돌려야 랙 이에 닿는지. 안 닿으면 inf(이가 빠짐), 원본 각에서 이미 겹치면 nan(이끝이 바닥에 닿음)"""
    hi = np.full((BL_NU, len(BL_D)), np.inf)
    lo = np.full((BL_NU, len(BL_D)), -np.inf)
    for i in range(BL_NU):
        U = PERIOD * i / BL_NU
        sp0 = spin_of(theta_of_u(U))
        for j, d in enumerate(BL_D):
            px, py = locus_xy(U, d)

            def ov(e):
                return mesh_overlap(sp0 + e / RP, px, py) > 1e-4
            if ov(0.0):
                hi[i, j] = lo[i, j] = np.nan
                continue
            for sgn, arr in ((1.0, hi), (-1.0, lo)):
                a, b_, e = 0.0, None, 0.0
                while e < BL_E:
                    e = min(BL_E, e + 0.25)
                    if ov(sgn * e):
                        b_ = e
                        break
                    a = e
                if b_ is None:
                    continue
                for _ in range(7):
                    m_ = (a + b_) / 2
                    if ov(sgn * m_):
                        b_ = m_
                    else:
                        a = m_
                arr[i, j] = sgn * a
    return hi, lo


@lru_cache(None)
def mesh_limits():
    """표에서: δ 마다 위상 전체의 이 틈(반), 이가 빠지기 시작하는 δ(가장 작은 값), 이끝이 바닥에 닿기 시작하는 δ(가장 바깥 값)"""
    hi, lo = backlash_table()
    d = np.array(BL_D)
    lost = np.inf
    bottom = -np.inf
    for i in range(BL_NU):
        fin = np.isfinite(hi[i]) & np.isfinite(lo[i])
        bad = ~np.isfinite(hi[i]) | ~np.isfinite(lo[i])
        out_ = [j for j in range(len(d)) if bad[j] and not np.isnan(hi[i, j]) and d[j] > 0]
        if out_:
            lost = min(lost, d[out_[0] - 1] if out_[0] > 0 and fin[out_[0] - 1] else d[out_[0]])
        nan_ = [j for j in range(len(d)) if np.isnan(hi[i, j])]
        if nan_:
            bottom = max(bottom, d[nan_[-1]])
    j0 = BL_D.index(0.0)
    half0 = (hi[:, j0] - lo[:, j0]) / 2
    return dict(lost=float(lost), bottom=float(bottom), half_min=float(np.nanmin(half0)), half_max=float(np.nanmax(half0)))


def half_backlash():
    """원본 자리(δ = 0)에서 잰 이 틈의 반(위상 평균)"""
    hi, lo = backlash_table()
    j0 = BL_D.index(0.0)
    return float(np.mean((hi[:, j0] - lo[:, j0]) / 2))


def _bl_rows():
    hi, lo = backlash_table()
    return [list(map(float, r)) for r in hi], [list(map(float, r)) for r in lo]


def bl_lookup(U, dl, tabs):
    """위상 U, 떨어진 양 dl 에서 표를 보간: (hi, lo, 상태) 상태 0 물림, 1 빠짐, −1 표 밖(안쪽). 바닥 닿음은 dyn_run 이 mesh_limits 로 따로 봄"""
    hiT, loT = tabs
    f = (U % PERIOD) / PERIOD * BL_NU
    i0 = int(f) % BL_NU
    i1 = (i0 + 1) % BL_NU
    w = f - int(f)
    d = BL_D
    if dl >= d[-1]:
        return 0.0, 0.0, 1
    if dl <= d[0]:
        return 0.0, 0.0, -1
    j = 0
    while d[j + 1] < dl:
        j += 1
    t = (dl - d[j]) / (d[j + 1] - d[j])
    vals = []
    for T in (hiT, loT):
        c = tuple(0.0 if math.isnan(x) else x for x in (T[i0][j], T[i0][j + 1], T[i1][j], T[i1][j + 1]))   # 원본 각에서 이미 닿음 = 틈 0
        if any(math.isinf(x) for x in c):
            return 0.0, 0.0, 1
        vals.append((1 - w) * ((1 - t) * c[0] + t * c[1]) + w * ((1 - t) * c[2] + t * c[3]))
    return vals[0], vals[1], 0


def dyn_run(direction=1, mu=0.3, rev_s=1.0, groove=True, dt=1e-4, cycles=1.0, keep=0, kmul=1.0):
    """랙(가로), 피니언(세로 + 돎) 세 몸을 시간으로 움직여요. 손은 손잡이 각을 일정한 빠르기로 돌리고(굳은 손목 용수철),
    그 힘은 손잡이 꼬치에 접선으로 걸려 피니언 축도 밀어요. 닿는 곳: 이(실제 윤곽으로 잰 이 틈 표, 압력각 20도에 이 면 마찰만큼
    더 벌어지는 쪽으로 기울임 — 나쁜 쪽), 홈 바퀴(바깥·안쪽 벽, 굴러서 구멍 마찰), 세로 홈(앞 굴대 미끄럼 마찰),
    랙 바퀴(랙에 붙어 레일 위를 굴러서 구멍 마찰), 무게. groove=False 면 홈 바퀴가 없는 경우(원본 모델처럼 길을 정하는 것이 없음).
    kmul: 이·홈 벽 굳기 배수."""
    km, kg = K_MESH * kmul, K_GROOVE * kmul
    tabs = _bl_rows()
    d_bottom = mesh_limits()["bottom"]
    ms = masses()
    mr, mp, Jp = ms["rack"]["g"], ms["pinion"]["g"], ms["pinion"]["J"]
    Wr, Wp = mr * G_ACC, mp * G_ACC
    cgx, cgy = ms["pinion"]["cg"][:2]
    alpha = PA + math.atan(mu)
    ca, sa = math.cos(alpha), math.sin(alpha)
    mu_g, mu_r = mu * RB_GR / SR, mu * RB_RR / RR
    th0 = 1.6
    X, Y = mangle(th0)[1], mangle(th0)[2]
    VX = VY = 0.0
    th, om = th0, 0.0
    Om = direction * rev_s * TAU
    T_end = cycles * PERIOD / (rev_s * TAU)
    steps = int(T_end / dt)
    s = dict(Hmax=0.0, lag=0.0, dmax=-9.0, dmin=9.0, pen=0.0, gpen=0.0, lost=False, lost_at=None, Xmin=9e9, Xmax=-9e9,
             Fmax=0.0, Nsmax=0.0, states=[], bottom=False)
    every = max(1, steps // keep) if keep else 0
    for k in range(steps):
        t = k * dt
        psi = th0 + Om * t
        T_h = K_HAND * (psi - th) + C_HAND * (Om - om)
        spin = th - 1.6 + A_ANG / 2 - math.pi / 2
        a_arm = spin + ARM_PHI
        Hm = T_h / ARM_R
        fpx, fpy = -Hm * math.sin(a_arm), Hm * math.cos(a_arm)       # 손 힘(피니언 축)
        Mp = T_h
        frx = fry = Mr = 0.0
        px, py = -X, Y
        U, dl, nrm = locus_U(px, py)
        tx, ty = -nrm[1], nrm[0]                                       # 길을 따라(반시계)
        vrx, vry = -VX, VY                                             # 랙에서 본 피니언 중심 빠르기
        # 이(실제 윤곽 표)
        bh, bl_, stt = bl_lookup(U, dl, tabs)
        if stt == 0:
            uth = (th - 1.6 + A_ANG / 2) % PERIOD
            e = RP * wrapP(uth - U)
            pen, fl = (e - bh, 1.0) if e > bh else ((bl_ - e, -1.0) if e < bl_ else (0.0, 0.0))
            if pen > 0:
                de = RP * om - (vrx * tx + vry * ty) * 1.0             # 파고드는 빠르기(어림)
                F = max(0.0, km * pen + C_MESH * fl * de)
                # 랙이 받는 힘(피니언이 길을 따라 미는 쪽 fl, 벌어지는 쪽 −n)
                gx, gy = -fl * ca * tx, -fl * ca * ty
                fx, fy = F * (gx - sa * nrm[0]), F * (gy - sa * nrm[1])
                frx += fx
                fry += fy
                fpx -= fx
                fpy -= fy
                rpx, rpy = -RP * nrm[0], -RP * nrm[1]                   # 피치점(피니언 중심에서)
                Mp += rpx * (-fy) - rpy * (-fx)
                Mr += (px + rpx) * fy - (py + rpy) * fx
                s["pen"] = max(s["pen"], pen)
                s["Fmax"] = max(s["Fmax"], F)
        elif stt == 1 and not s["lost"]:
            s["lost"], s["lost_at"] = True, t
        # 홈 바퀴
        if groove:
            if dl > 0.0:
                N, gs = kg * dl + C_MESH * max(0.0, vrx * nrm[0] + vry * nrm[1]), 1.0
            elif dl < -G_PLAY:
                N, gs = kg * (-G_PLAY - dl) - C_MESH * min(0.0, vrx * nrm[0] + vry * nrm[1]), -1.0
            else:
                N, gs = 0.0, 0.0
            if N > 0:
                s["gpen"] = max(s["gpen"], max(dl, -G_PLAY - dl))
                ws = -(vrx * tx + vry * ty) / (gs * SR)
                Mb = mu * N * RB_GR * math.tanh((om - ws) * SR / V0)
                ft = -Mb / (gs * SR)
                gx, gy = -gs * N * nrm[0] + ft * tx, -gs * N * nrm[1] + ft * ty   # 피니언이 받는 힘
                fpx += gx
                fpy += gy
                Mp += -Mb
                frx -= gx
                fry -= gy
                cx_, cy_ = px + gs * SR * nrm[0], py + gs * SR * nrm[1]
                Mr += cx_ * (-gy) - cy_ * (-gx)
        # 이끝이 랙 이뿌리 바닥에 닿음(홈이 없을 때만 일어나요, 닿기 시작하는 깊이는 표에서)
        if dl < d_bottom:
            N = kg * (d_bottom - dl) - C_MESH * min(0.0, vrx * nrm[0] + vry * nrm[1])
            vt = vrx * tx + vry * ty + RP * om
            ftb = -mu * N * math.tanh(vt / V0)
            gx, gy = N * nrm[0] + ftb * tx, N * nrm[1] + ftb * ty
            fpx += gx
            fpy += gy
            Mp += RA_P * ftb
            frx -= gx
            fry -= gy
            s["bottom"] = True
        # 피니언 무게(돌림힘)
        cgr = _rot((cgx, cgy), spin)
        Mp += cgr[0] * (-Wp)
        fpy -= Wp
        # 세로 홈: 피니언 x 는 홈이 잡아요(받침 힘 = 남은 가로 힘의 반대)
        Ns = -fpx
        side = 1.0 if Ns > 0 else -1.0                                 # +: 왼 벽이 오른쪽으로 밀어요
        vsl = VY - side * JOUR_R * om
        fs = -mu * abs(Ns) * math.tanh(vsl / V0)
        fpy += fs
        Mp += (-side * JOUR_R) * fs
        s["Nsmax"] = max(s["Nsmax"], abs(Ns))
        # 랙 바퀴: 세로 힘·돌림힘을 랙에 붙은 두 바퀴(x = −RR_D, +RR_D)가 레일에서 받아요
        fry -= Wr
        xa, xb = TOP_RR[0], BOT_RR[0]
        Ra = (fry * xb - Mr) / (xa - xb)
        Rb = -fry - Ra
        frx += -mu_r * (abs(Ra) + abs(Rb)) * math.tanh(VX / V0)
        # 움직임(semi-implicit)
        VX += frx * 1e6 / mr * dt
        VY += fpy * 1e6 / mp * dt
        om += Mp * 1e6 / Jp * dt
        X += VX * dt
        Y += VY * dt
        th += om * dt
        s["Hmax"] = max(s["Hmax"], abs(Hm))
        s["lag"] = max(s["lag"], abs(psi - th))
        s["dmax"], s["dmin"] = max(s["dmax"], dl), min(s["dmin"], dl)
        s["Xmin"], s["Xmax"] = min(s["Xmin"], X), max(s["Xmax"], X)
        if every and k % every == 0:
            s["states"].append((X, Y, th))
        if s["lost"] and t - s["lost_at"] > 0.3:
            break
        if abs(psi - th) > 1.5:
            break
    s["done"] = (not s["lost"]) and abs(psi - th) < 0.5 and s["Xmax"] - s["Xmin"] > 0.98 * STROKE
    return s


@lru_cache(None)
def dyn_suite():
    out = {}
    for d in (1, -1):
        for mu in (0.3, 0.5):
            out[(d, mu, 1.0)] = dyn_run(d, mu, 1.0, keep=(80 if (d, mu) == (1, 0.5) else 0))
        out[(d, 0.5, 2.0)] = dyn_run(d, 0.5, 2.0)
        out[(d, LOCK_NEED, 1.0)] = dyn_run(d, LOCK_NEED, 1.0)
    out["nogroove"] = dyn_run(1, 0.3, 1.0, groove=False)
    out["nogroove-"] = dyn_run(-1, 0.3, 1.0, groove=False)
    return out


@lru_cache(None)
def dyn_stiff():
    """이·홈 벽 굳기를 10배로(시간 걸음도 잘게) 해서 같은 결론인지"""
    out = {}
    for d in (1, -1):
        out[d] = dyn_run(d, 0.5, 1.0, dt=2.5e-5, kmul=10.0)
    out["nogroove"] = dyn_run(1, 0.3, 1.0, groove=False, dt=2.5e-5, kmul=10.0)
    return out


@lru_cache(None)
def dyn_crosscheck():
    """시간 흉내의 자세(랙 x, 피니언 높이, 피니언 각)를 실제 윤곽에 넣어 봄: 이 겹침 넓이, 홈 바퀴가 홈 밖으로 나간 넓이"""
    st = dyn_suite()[(1, 0.5, 1.0)]["states"]
    ch = channel()
    wo, wg = 0.0, 0.0
    for X, Y, th in st:
        px, py = -X, Y
        wo = max(wo, mesh_overlap(spin_of(th), px, py))
        wg = max(wg, Point(px, py).buffer(SR, quad_segs=32).difference(ch).area)
    return len(st), wo, wg


# ═════════════════ 굳기(손 10 뉴턴, 억지로 돌릴 때까지) ═════════════════
def _poly_I(poly):
    """다각형 넓이·무게중심·무게중심 둘레 2차 모멘트(Ixx, Iyy, Ixy)"""
    A = Sx = Sy = Ixx = Iyy = Ixy = 0.0
    rings = [poly.exterior] + list(poly.interiors)
    for k, ring in enumerate(rings):
        c = list(ring.coords)
        sgn = 1.0 if (k == 0) == (not ring.is_ccw) * 0 + ring.is_ccw else -1.0
        for (x0, y0), (x1, y1) in zip(c[:-1], c[1:]):
            a = x0 * y1 - x1 * y0
            A += a / 2
            Sx += (x0 + x1) * a / 6
            Sy += (y0 + y1) * a / 6
            Ixx += (y0 * y0 + y0 * y1 + y1 * y1) * a / 12
            Iyy += (x0 * x0 + x0 * x1 + x1 * x1) * a / 12
            Ixy += (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * a / 24
        _ = sgn
    cx, cy = Sx / A, Sy / A
    return A, (cx, cy), Ixx - A * cy * cy, Iyy - A * cx * cx, Ixy - A * cx * cy


Z_GRIP = SK_HANDLE[2] - FINGER_L / 2     # 손가락이 미는 가운데 높이


@lru_cache(None)
def pinion_layer_stress():
    """피니언 한 몸을 층(축에 수직)마다 잘라: 손 10 뉴턴이 손잡이(축에서 40)를 옆으로 밀 때 굽힘 + 비틀림 응력(층 사이)"""
    worst = (0.0, 0.0)
    Tq = HAND_N * ARM_R
    for z in np.arange(Z_PIN[0] + 0.25, Z_ARM[0], 0.5):
        sec = K.D.man_slice(pinion_local(), float(z))
        polys = list(getattr(sec, "geoms", [sec]))
        p = max(polys, key=lambda g: g.area)
        A, (cx, cy), Ixx, Iyy, Ixy = _poly_I(orient(p))
        Imin = (Ixx + Iyy) / 2 - math.hypot((Ixx - Iyy) / 2, Ixy)
        cmax = max(math.hypot(x - cx, y - cy) for x, y in p.exterior.coords)
        Mz = HAND_N * (Z_GRIP - z)
        sig = Mz * cmax / Imin
        tau = Tq * cmax / (Ixx + Iyy)
        vm = math.sqrt(sig ** 2 + 3 * tau ** 2)
        if vm > worst[0]:
            worst = (vm, float(z))
    return worst


def tooth_stress():
    """억지로 돌릴 때(손 10 뉴턴, 손잡이 40) 이 하나가 피치점에서 받는 힘으로 이뿌리 굽힘(층을 따라: 판 방향)"""
    F = HAND_N * ARM_R / RP / math.cos(PA)
    b = Z_RT[1] - Z_PIN[0]                                       # 겹친 이 폭 7.0
    r = RF_P + 0.6
    ring = Point(0, 0).buffer(r, 512).exterior
    seg = pinion_outline().intersection(ring)
    s_p = max(g.length for g in getattr(seg, "geoms", [seg]))        # 이뿌리 쪽 이 두께(그 원 위에서 이 하나가 차지하는 호 길이)
    h_p = RP - r
    sig_p = 6 * F * math.cos(PA) * h_p / (b * s_p ** 2)
    p = math.pi * M
    s_r = 2 * (R_THICK * p / 4 + (R_DED * M - 0.6) * math.tan(PA))
    h_r = R_DED * M - 0.6
    sig_r = 6 * F * math.cos(PA) * h_r / (b * s_r ** 2)
    return F, s_p, sig_p, s_r, sig_r


def roller_loads(n=96):
    """억지로 돌릴 때 랙 바퀴 둘이 받는 힘(뉴턴). 랙은 가운데선 높이에서 가로로 붙잡혔다고 봄(끝에서 막힘).
    랙이 받는 힘: 이 접선 힘(손 10 뉴턴 × 팔 ÷ 피치 반지름, 길을 따라 ±), 피니언에 걸린 세로 힘(손 10 뉴턴을 같은 쪽으로 + 피니언 무게 —
    피니언은 세로 홈 속에서 위아래로 자유라 이·홈을 거쳐 랙으로 감), 랙 무게. 이가 벌리는 힘과 홈 바퀴가 당기는 힘은 같은 줄 위라 서로 지움"""
    ms = masses()
    Wr, Wp = ms["rack"]["g"] * G_ACC, ms["pinion"]["g"] * G_ACC
    F = HAND_N * ARM_R / RP
    worst = (0.0, 0.0, 0.0)
    for i in range(n):
        U = PERIOD * (i + 0.5) / n
        _, X, Y, _, _, nn = mangle(theta_of_u(U))
        px, py = -X - RP * nn[0], Y - RP * nn[1]                    # 피치점(랙 자기 좌표)
        cx, cy = -X, Y
        t = rot90(nn)
        for sg in (1.0, -1.0):
            fx, fy = sg * F * t[0], sg * F * t[1]
            for hy in (1.0, -1.0):
                Fy = fy + hy * HAND_N - Wp - Wr
                Mz = px * fy - py * fx + cx * (hy * HAND_N - Wp)
                # R1(위 바퀴, x = TOP_RR[0]) + R2(아래 바퀴) = −Fy, TOP_RR[0]·R1 + BOT_RR[0]·R2 = −Mz
                xa, xb = TOP_RR[0], BOT_RR[0]
                R1 = (-Mz + xb * Fy) / (xa - xb)
                R2 = -Fy - R1
                m_ = max(abs(R1), abs(R2))
                if m_ > worst[0]:
                    worst = (m_, U, sg)
    return worst


def forced_loads():
    """억지로 돌릴 때 힘이 지나가는 길: 이 힘 → 홈 바퀴(벌어짐) → 홈 바깥 벽·꼬치, 앞 굴대 → 홈 막대 → 꼬치 → 레일·뒤판, 랙 → 랙 바퀴 → 레일"""
    F = HAND_N * ARM_R / RP                                      # 이 접선 힘
    Fg = F * math.tan(PA + math.atan(0.5))                       # 벌어지는 힘(이 면 마찰 0.5 의 나쁜 쪽)
    zc = (Z_GR[0] + Z_GR[1]) / 2
    Zsk = math.pi * K.SKEWER_D ** 3 / 32
    sig_stub = Fg * (Z_PIN[0] - zc) / Zsk
    hc = zc - Z_C[1]
    L_eff = 10.0
    sig_wall = 6 * Fg * hc / (L_eff * OW_T ** 2)
    # 세로 홈 벽이 받는 힘: 이 접선 힘 + 손 힘(같은 쪽으로 겹쳐 크게)
    Ns = F + HAND_N
    span = K.hole(BAR_HOLES[0])[1] - K.hole(BAR_HOLES[1])[1]
    ya, yb = CY - DC - K.hole(BAR_HOLES[1])[1], K.hole(BAR_HOLES[0])[1] - (CY - DC)      # 굴대가 가장 아래일 때(아래 꼬치에 가까움)
    Mb = Ns * ya * yb / span
    R_bar = Ns * yb / span                                       # 가까운 꼬치가 받는 힘
    w_s = BAR_HW - SLOT_W / 2
    t = Z_BAR[1] - Z_BAR[0]
    d = SLOT_W / 2 + w_s / 2
    I = 2 * (t * w_s ** 3 / 12 + t * w_s * d * d)
    sig_bar = Mb * BAR_HW / I
    Mz = HAND_N * span / 4                                       # 손이 축을 뒤판 쪽으로 밀 때(판을 앞뒤로 굽힘)
    sig_bar_z = Mz / (2 * w_s * t ** 2 / 6)
    z_j = (Z_BAR[0] + Z_BAR[1]) / 2                              # 굴대가 홈 막대를 미는 높이(막대 두께 가운데)
    arm_bar_sk = z_j - Z_RAIL[2]                                 # 꼬치가 레일 앞면에서 나와 홈 막대 힘을 받는 지렛대
    sig_sk = R_bar * arm_bar_sk / Zsk
    # 레일: 홈 막대 힘이 레일을 뒤판에서 옆으로 젖히려 함 → 레일 끝을 지렛목으로 먼 꼬치를 뒤판에서 당김
    xs = sorted(K.hole(h)[0] for h in RAIL_TOP_SK)
    x0r, x1r = -RR_D - X_MAX - RR - RR_CL - RAIL_END_T, -RR_D + X_MAX + RR + RR_CL + RAIL_END_T
    tip = R_bar * z_j
    pull = max(tip / (xs[1] - x0r), tip / (x1r - xs[0]))
    # 랙 바퀴 → 굴대(세워 뽑힘: 층 사이) → 레일 안쪽 벽(덮개에서 뒤로 선 벽: 층 사이) → 레일 꼬치
    Rr, U_r, _ = roller_loads()
    z_r = (Z_RR[1] + Z_RR[2]) / 2
    sig_peg = Rr * (z_r - Z_C[1]) / (math.pi * (2 * PEG_R) ** 3 / 32)
    sig_rail = 6 * Rr * (Z_RAIL[1] - z_r) / (L_eff * RAIL_LOW_T ** 2)
    sig_band = Rr * (z_r - Z_C[1] / 2) / (BAND_W * (Z_C[1] - Z_C[0]) ** 2 / 6)   # 랙 판 띠(판 방향)
    V_rail = math.hypot(Rr, R_bar / 2)                           # 레일 꼬치 하나(둘이 나눠 받음, 크게 잡아 바퀴 힘은 한 꼬치가 다)
    sig_rail_sk = V_rail * (z_r - 0.0) / Zsk / 2                 # 바퀴 힘 높이에서 뒤판까지, 두 꼬치가 나눔
    sig_handle = HAND_N * (Z_GRIP - Z_ARM[1]) / Zsk
    Ma = HAND_N * (ARM_R - HUB_R)
    sig_arm = Ma / ((Z_ARM[1] - Z_ARM[0]) * ARM_W ** 2 / 6)
    Ta = HAND_N * (Z_GRIP - (Z_ARM[0] + Z_ARM[1]) / 2)
    tau_arm = Ta / (0.208 * (Z_ARM[1] - Z_ARM[0]) * ARM_W ** 2)
    return dict(F=F, Fg=Fg, stub=sig_stub, wall=sig_wall, Ns=Ns, bar=sig_bar, bar_z=sig_bar_z, R_bar=R_bar, arm_bar_sk=arm_bar_sk, sk=sig_sk,
                pull=pull, Rr=Rr, U_r=U_r, peg=sig_peg, rail=sig_rail, band=sig_band, rail_sk=sig_rail_sk, handle=sig_handle,
                arm=sig_arm, tau_arm=tau_arm)


# ═════════════════ 3D 겹침·손가락 ═════════════════
def sample_thetas(n=24):
    return [1.6 + PERIOD * (i + 0.5) / n for i in range(n)]


def movers_off(theta, off=0.0, dzr=0.0, dzp=0.0, dy=0.0):
    """홈 바퀴가 안쪽 벽까지 off 만큼 파고든 자세(랙 x 와 피니언 높이로 나눠 옮김). dy: 랙 바퀴가 레일 홈 위·아래 벽까지 놀아 랙(과 피니언)이 오르내린 양"""
    _, X, Y, spin, _, n = mangle(theta)
    X2, Y2 = X - off * n[0], Y + off * n[1]
    rr = rack_rollers(X2, dy, dzr)
    return [("랙", rack_solid(X2, dy, dzr)), ("위 랙 바퀴", rr[0]), ("아래 랙 바퀴", rr[1]),
            ("피니언", pinion_solid(Y2 + dy, spin, 0.0, dzp)),
            ("홈 바퀴", groove_roller_solid(Y2 + dy, 0.0, dzp)), ("홈 바퀴 꼬치", stub_solid(Y2 + dy, 0.0, dzp)),
            ("손잡이 꼬치", handle_solid(Y2 + dy, spin, 0.0, dzp)), ("가로 꼬치", xpin_solid(Y2 + dy, spin, dzp))]


PIN_BACK = Z_ARM[0] - Z_BAR[1]           # 피니언이 뒤로 노는 양(팔이 홈 막대 앞면에 닿을 때까지) 0.3
PIN_FWD = Z_BAR[0] - Z_PIN[1]            # 앞으로 노는 양(피니언 앞면이 홈 막대 뒷면에 닿을 때까지) 0.8
VARIANTS = [(0.0, 0.0, 0.0, 0.0), (-G_PLAY, 0.0, 0.0, 0.0), (0.0, RACK_PLAY - 0.05, 0.0, 0.0), (-G_PLAY, 0.0, -PIN_BACK + 0.05, 0.0),
            (0.0, 0.0, PIN_FWD - 0.05, 0.0), (0.0, 0.0, 0.0, RR_CL - 0.02), (-G_PLAY, 0.0, 0.0, -(RR_CL - 0.02))]
# 자세: 길 위 / 홈 바퀴가 안쪽 벽 / 랙이 레일 덮개까지 앞으로 / 피니언이 뒤로(팔이 홈 막대에 닿기 직전) / 피니언이 앞으로(홈 막대 뒷면 직전)
#       / 랙이 레일 홈 틈만큼 위로 / 아래로(홈 바퀴 안쪽 벽)
_OWN = ({"피니언", "홈 바퀴 꼬치"}, {"홈 바퀴", "홈 바퀴 꼬치"}, {"피니언", "손잡이 꼬치"}, {"피니언", "가로 꼬치"},
        {"랙", "위 랙 바퀴"}, {"랙", "아래 랙 바퀴"})


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    for k, th in enumerate(sample_thetas()):
        for vi, (off, dzr, dzp, dy) in enumerate(VARIANTS):
            if vi > 1 and k % 3:
                continue
            mv = movers_off(th, off, dzr, dzp, dy)
            for i in range(len(mv)):
                for j in range(i + 1, len(mv)):
                    if {mv[i][0], mv[j][0]} in _OWN:
                        continue                                   # 꼬치·굴대가 제 구멍에 든 것(구멍이 더 커서 안 겹침 — 아래 따로 봄)
                    v = vol(mv[i][1] ^ mv[j][1])
                    n += 1
                    worst = max(worst, v)
                    if v > 0.01:
                        bad.append(f"{mv[i][0]}·{mv[j][0]}(각 {th:.1f}, 자세 {vi}) {v:.3f}")
                for sn, sm in st:
                    v = vol(mv[i][1] ^ sm)
                    n += 1
                    worst = max(worst, v)
                    if v > 0.01:
                        bad.append(f"{mv[i][0]}·{sn}(각 {th:.1f}, 자세 {vi}) {v:.3f}")
    # 꼬치·굴대와 제 구멍
    for th in sample_thetas(6):
        mv = dict(movers_off(th))
        for pr in _OWN:
            a, b = sorted(pr)
            v = vol(mv[a] ^ mv[b])
            n += 1
            worst = max(worst, v)
            if v > 0.01:
                bad.append(f"{a}·{b} {v:.3f}")
    return bad, worst, n


@lru_cache(None)
def rack_extent():
    """한 주기 모든 자세에서 움직이는 부품(랙·랙 바퀴)과 레일이 차지하는 가로 범위(뒤판 −115~115 안이어야 함)"""
    xs = []
    for i in range(72):
        X = mangle(1.6 + PERIOD * i / 72)[1]
        for m in [rack_solid(X)] + rack_rollers(X):
            b = m.bounding_box()
            xs += [b[0], b[3]]
    for m in (rail_top_solid(), rail_bot_solid()):
        b = m.bounding_box()
        xs += [b[0], b[3]]
    return min(xs), max(xs)


def _finger(Y, spin):
    x, y = crank_xy(Y, spin)
    return cyl(FINGER_D / 2, SK_HANDLE[2] - FINGER_L, SK_HANDLE[2] + 5.0, x, y, 64)


@lru_cache(None)
def finger_check():
    gmin, gwh, own = 1e9, "", 0.0
    for th in sample_thetas(36):
        X, Y, spin = pose(th)
        fg = _finger(Y, spin)
        others = [(nm, m) for nm, m in statics()] + [("랙", rack_solid(X))] + [("랙 바퀴", r_) for r_ in rack_rollers(X)]
        for nm, m in others:
            g = fg.min_gap(m, 40.0)
            if g < gmin:
                gmin, gwh = g, nm
        own = max(own, vol(fg ^ pinion_solid(Y, spin)))
    return gmin, gwh, own


# ═════════════════ 조립 순서(실제 입체로 앞에서 밀어 넣기) ═════════════════
@lru_cache(None)
def assembly_path():
    pw, where = 0.0, ""
    placed = [board_solid()] + [board_skewer(i) for i in range(4)]

    def push(name, solid, dzs=(40.0, 25.0, 15.0, 8.0, 3.0, 0.5, 0.0), vec=(0.0, 0.0, 1.0)):
        nonlocal pw, where
        for dz in dzs:
            mt = solid.translate((vec[0] * dz, vec[1] * dz, vec[2] * dz))
            for o in placed:
                v = vol(mt ^ o)
                if v > pw:
                    pw, where = v, f"{name}가 {dz:g} mm 앞에서"
    rk = rack_solid(0.0) + rack_rollers(0.0)[0] + rack_rollers(0.0)[1]
    push("랙(바퀴 끼운 채)", rk)
    placed.append(rk)
    push("위 레일", rail_top_solid())
    placed.append(rail_top_solid())
    push("아래 레일", rail_bot_solid())
    placed.append(rail_bot_solid())
    X, Y, spin = pose(TH_ASM)
    pin = (gear_local().rotate((0, 0, math.degrees(spin))).translate((0.0, CY + Y, 0.0)) + groove_roller_solid(Y) + stub_solid(Y))
    push("피니언(가운데 꼬치·홈 바퀴 끼운 채)", pin)
    placed.append(pin)
    push("홈 막대", bar_solid(), (60.0, 45.0, 35.0, 25.0, 15.0, 8.0, 3.0, 0.5, 0.0))
    placed.append(bar_solid())
    arm = arm_local().rotate((0, 0, math.degrees(spin))).translate((0.0, CY + Y, 0.0)) + handle_solid(Y, spin)
    push("손잡이 팔(손잡이 꼬치 꽂은 채)", arm)
    placed.append(arm)
    a_ = spin + ARM_PHI + math.pi / 2                            # 가로 꼬치는 제 축을 따라 옆에서
    push("가로 꼬치", xpin_solid(Y, spin), (40.0, 25.0, 15.0, 8.0, 3.0, 0.5, 0.0), (math.cos(a_), math.sin(a_), 0.0))
    return pw, where, abs(X) < 1e-9


LEAN = 0.04                              # 기울 수 있는 각(라디안): 틈 0.4 ÷ 받침 길이 10


@lru_cache(None)
def lean_check():
    """피니언(굴대 포함)이 틈만큼 기운 자세에서 랙 이와 닿지 않는지. 위아래로 기움(가로축 둘레)은 홈 바퀴 가운데를 축으로,
    옆으로 기움(세로축 둘레)은 세로 홈 속 굴대 가운데를 축으로 돌려 봄. 이가 맞물린 채 기우니 피니언을 조금(2도 안) 돌려 맞출 수 있으면 됨"""
    zr = (Z_GR[0] + Z_GR[1]) / 2
    zj = (Z_BAR[0] + Z_BAR[1]) / 2
    a = math.degrees(LEAN)
    worst, n = 0.0, 0
    for th in sample_thetas(24):
        X, Y, spin = pose(th)
        r = rack_solid(X)
        for rot, z in (((a, 0, 0), zr), ((-a, 0, 0), zr), ((0, a, 0), zj), ((0, -a, 0), zj)):
            c = (0.0, CY + Y, z)
            best = 9e9
            for d in (0.0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.0, -2.0):
                g = gear_local().rotate((0, 0, math.degrees(spin) + d)).translate((0.0, CY + Y, 0.0))
                g = g.translate((-c[0], -c[1], -c[2])).rotate(rot).translate(c)
                best = min(best, vol(g ^ r))
                if best < 0.01:
                    break
            worst = max(worst, best)
            n += 1
    return worst, n


# ═════════════════ D 꼴 끝 놀음(손잡이를 돌릴 때 헛도는 각) ═════════════════
@lru_cache(None)
def hex_play():
    """D 꼴 끝을 D 꼴 구멍(한쪽 틈 HEX_CL) 속에서 돌려 처음 닿는 각(도). 양쪽 합 = 헛도는 각"""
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
_H_LO, _H_HI = CY - DC - ARM_R, CY + DC + ARM_R
GUIDE = dict(
    principle="피니언(이 8개인 작은 톱니바퀴)을 한 방향으로 고르게 돌려요. 피니언은 길쭉한 고리 모양 랙(톱니 막대를 둥글게 이은 것, 이 34개)의 바깥 둘레 이에 물려 있어요. "
              "피니언이 랙 위 변(위쪽 곧은 줄)의 이를 물고 돌면 랙이 한쪽으로 가요. 랙 끝에 오면 피니언이 둥근 끝 이를 타고 반원으로 돌아 아래 변으로 내려가요. "
              "그러면 같은 방향으로 돌아도 이번에는 랙이 반대쪽으로 가요. 피니언 축은 세로 홈 속에서 위아래로만 오르내려요. "
              "그래서 손잡이를 한 방향으로 계속 돌리면 랙이 좌우로 오가요. "
              f"피니언이 {PERIOD / TAU:g}바퀴 돌면 랙이 한 번 오가요(랙 이 {N_RACK}개를 피니언 이 {Z_P}개로 나누면 {N_RACK // Z_P}바퀴와 4분의 1인데, 랙 끝을 한 바퀴 도는 것이 더해져요). "
              "랙 뒤층에는 피니언 축이 다니는 길을 따라 홈을 팠어요. 피니언 뒤 꼬치에 끼운 홈 바퀴가 이 홈 속을 굴러요. 그러면 피니언이 랙에서 빠지지 않고 끝 이를 따라 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라(35 mm 2개, 25 mm 3개, 20 mm 1개, 30 mm 1개) 무대를 세우고, 뒤판 앞에서 {BAR_HOLES[0]}·{BAR_HOLES[1]} 구멍에 35 mm 꼬치를, "
        f"{RAIL_TOP_SK[0]}·{RAIL_BOT_SK[0]} 구멍에 25 mm 꼬치를 꼭 끼워요. 35 mm 꼬치의 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        "랙 바퀴 2개를 랙의 두 굴대(축 노릇을 하는 기둥, 왼쪽 위·오른쪽 아래)에 끼워요. 랙을 이가 앞을 보게 들고 위아래 꼬치 사이에 넣어 뒤판에 대요. 랙 가운데 창이 K 줄(가로 구멍 줄 K)에 오게 해요.",
        f"레일 하나를 덮개(레일의 앞쪽 판)가 앞을 보게 들고 {RAIL_TOP_SK[0]}·{RAIL_TOP_SK[1]} 꼬치에 끼워 뒤판까지 밀어요. 위 바퀴가 레일 홈 속에 들어가요. "
        f"다른 레일은 위아래를 뒤집어 {RAIL_BOT_SK[1]}·{RAIL_BOT_SK[0]} 꼬치에 끼워요. 랙을 좌우로 밀어 보면 바퀴가 레일 홈 속을 굴러요.",
        "20 mm 꼬치를 피니언 뒤쪽에서 가운데 구멍에 꼭 끼워요. 구멍 끝까지 밀면 피니언 뒷면 밖으로 4 mm 남아요. 피니언 뒤로 나온 꼬치에 홈 바퀴를 끼워, 홈 바퀴 뒷면을 꼬치 끝과 맞춰요.",
        "피니언을 굴대가 앞을 보게 들고, 홈 바퀴를 랙 아래쪽 홈 한가운데에 넣어요. 피니언 이가 랙 아래 변의 이와 맞물리게 살살 돌리며 밀어 넣어요.",
        f"홈 막대의 세로 홈을 피니언 굴대에 꿰고, 위아래 구멍을 {BAR_HOLES[0]}·{BAR_HOLES[1]} 꼬치에 끼워 레일 앞면 가까이까지 밀어요. 홈 막대 앞면이 35 mm 꼬치의 앞 끝과 맞아요.",
        "손잡이 팔 끝 구멍에 30 mm 꼬치를 꿰어 꼬치 뒤끝을 팔 뒷면과 맞춰요. 그다음 팔 가운데 D 꼴(둥근 끝을 양쪽에서 깎아 평평하게 한 모양) 구멍을 굴대 끝 D 꼴에 맞춰 끼워 끝까지 밀어요. 손잡이는 위를 봐요.",
        "남은 25 mm 꼬치를 팔 가운데 통 옆 구멍에 꽂아 굴대 끝을 가로질러 반대쪽까지 밀어요. 꼬치 두 끝이 통 안에 숨으면 돼요. 이제 팔이 앞으로 빠지지 않아요.",
        "손잡이를 잡고 천천히 돌려요. 피니언이 아래 변 이를 물고 돌면 랙이 옆으로 가고, 랙 끝에서 피니언이 둥근 끝을 돌아 위 변으로 올라가면 랙이 거꾸로 와요. "
        f"피니언 축이 오르내리니 손잡이를 쥔 손도 원을 그리며 위아래로 {2 * DC:.0f} mm만큼 오르내려요. 손잡이는 가장 낮을 때 바닥판 위 {_H_LO - K.BASE_TOP:.0f} mm, "
        f"가장 높을 때 뒤판 위 끝보다 {K.BOARD_Y[1] - _H_HI:.0f} mm 아래까지 가요. 손가락으로 손잡이 끝을 쥐고, 손도 손잡이를 따라 움직여요. 거꾸로 돌려도 똑같이 움직여요.",
    ],
    ask=["피니언을 한 방향으로만 돌리는데 왜 랙은 오갈까요? 피니언이 위 변(랙의 위쪽 곧은 줄)을 물 때와 아래 변을 물 때 랙이 가는 쪽을 비교해 봐요.",
         "랙 뒤의 홈과 홈 바퀴를 빼면 어떻게 될까요? 랙 끝에서 피니언이 둥근 끝 이를 따라 돌게 하는 것은 무엇일까요?"],
    simplify=[],
    note="랙은 평평한 뒷면을, 피니언은 뒷면을, 레일은 앞면(덮개)을, 손잡이 팔은 통 앞면을 바닥에 놓고 뽑아요(받침 없음). 이가 가늘어서 채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께) 이상을 권해요. "
         f"홈 바퀴와 홈 사이(한쪽 {G_CL:g} mm, 양쪽 합 {2 * G_CL:g} mm), 랙 바퀴와 레일 홈 사이(한쪽 {RR_CL:g} mm)는 다듬지 않아도 들어가게 틈을 두었어요. "
         "가로 꼬치가 빡빡하면 통 구멍만 사포로 살짝 다듬어요(굴대 끝 구멍은 원래 헐거워요).",
)


def _fill_guide():
    ms = masses()
    GUIDE["simplify"] = [
        "책의 장치(원본 모델)는 피니언 축의 자리를 계산식으로 정해 움직여요. 출력한 부품에서는 무엇이 피니언을 랙의 이 쪽으로 붙잡아 주어야 해요. "
        f"그래서 랙 뒤층에 피니언 축이 다니는 길을 따라 닫힌 홈을 팠고, 피니언 뒤 꼬치에 홈 바퀴(지름 {2 * SR:g} mm)를 끼워 홈 속을 구르게 했어요. "
        "홈의 바깥 벽이 피니언이 랙에서 떨어지지 못하게 하고, 안쪽 벽은 너무 파고들지 못하게 해요. 끝 이를 돌아 넘어가는 길도 이 홈 모양이 정해요(원본에는 이 홈이 없어요).",
        "책은 랙 틀을 위·아래 미끄럼 들보(받치는 가로 막대)가 잡는데, 여기서는 랙에 붙은 바퀴 두 개(왼쪽 위, 오른쪽 아래)가 뒤판에 꽂은 레일 두 개의 홈 속을 굴러요. "
        "미끄러지는 들보로 해 보니 랙 끝을 돌 때 마찰(문질러 버티는 힘) 때문에 끼어 버렸어요(구르는 바퀴는 마찰이 절반 이하로 줄어요). "
        f"바퀴가 랙과 함께 다니니 랙은 홈 테두리만큼(길이 {2 * (L / 2 + R_OUTER):.0f} mm)이면 되고, 끝까지 가도 뒤판 옆 끝 안에 있어요.",
        f"원본 잇수(피니언 8, 랙 34)와 모듈(이의 크기) 2 mm, 피니언 {PERIOD / TAU:g}바퀴에 한 번 오가는 것, 오가는 거리 {STROKE:.0f} mm 는 책과 같아요. "
        f"랙 가운데 높이는 {M_CY:g} mm 에서 {CY:g} mm 로 올렸어요(레일 꼬치를 세로 구멍 줄 3·15 에 맞추고, 손잡이가 가장 낮을 때 손가락이 바닥판에서 떨어지게).",
        f"피니언 앞에 굴대(지름 {2 * JOUR_R:g} mm)를 달아 홈 막대의 세로 홈 속을 오르내리게 했어요. 굴대 끝 D 꼴(평평한 두 면 사이 {2 * D_HALF:g} mm)에 손잡이 팔(축에서 {ARM_R:g} mm)을 끼우고, "
        f"팔 가운데 통과 굴대 끝을 가로지르는 꼬치로 팔이 빠지지 않게 했어요. 구멍 틈 때문에 손잡이를 돌리기 시작할 때 약 {2 * hex_play():.1f}도 헛돌아요. "
        f"축이 위아래로 옮겨 다니니 손잡이를 잡은 손도 {2 * DC:.0f} mm 따라 오르내려요(돌리는 데는 문제없어요).",
        f"랙 이는 책보다 조금 얇고(피치선, 곧 이의 기준선에서 이 간격의 {R_THICK / 2:.2f}배) 이뿌리(이의 밑부분)가 조금 깊어요. 홈 바퀴가 홈 안쪽 벽까지 {G_PLAY:g} mm 파고들어도 이끼리 끼지 않게 하려고요. "
        f"피니언 이끝(이의 맨 윗부분)은 끝이 너무 가늘지 않게 모듈의 {P_ADD:g}배로 조금 낮췄어요.",
        f"랙(바퀴 포함) 무게는 약 {ms['rack']['g']:.0f} g, 피니언과 팔은 약 {ms['pinion']['g']:.0f} g이에요. 무대를 눕혀도 돌아가지만, 세워 두고 돌리는 것으로 시험했어요.",
    ]


_fill_guide()


# ═════════════════ 그림 ═════════════════
TH_SHOW = theta_of_u(A_ANG + B_ANG * 0.35)   # 피니언이 랙 왼쪽 끝 둥근 곳을 돌아 올라가는 중


def _rack_draw(X):
    return [affinity.translate(g, X, CY) for g in (carrier_plan(), groove_plan(), teeth_plan())]


def _pin_draw(Y, spin):
    g = affinity.rotate(pinion_outline(), math.degrees(spin), origin=(0, 0))
    return affinity.translate(g, 0.0, CY + Y)


def _arm_draw(Y, spin):
    g = affinity.rotate(arm_plan(), math.degrees(spin + ARM_PHI), origin=(0, 0))
    g = g.difference(Point(ARM_R * math.cos(spin + ARM_PHI), ARM_R * math.sin(spin + ARM_PHI)).buffer(K.FIT_D / 2, 24))
    return affinity.translate(g, 0.0, CY + Y)


def _circ(c, r, n=48):
    return Point(*c).buffer(r, n)


def _rollers_draw(X):
    return [_circ((X + p[0], CY + p[1]), RR) for p in (TOP_RR, BOT_RR)]


@lru_cache(None)
def _rails_draw():
    cover = rail_plan_parts()[0]
    top = cover.difference(box(-200, CY + RR_YA - RR - RR_CL, 200, CY + RR_YA + RR + RR_CL).intersection(
        box(-RR_D - X_MAX - RR - RR_CL, 0, -RR_D + X_MAX + RR + RR_CL, 300)))
    return [top, affinity.rotate(top, 180, origin=(0, CY))]


def _rail_covers():
    c = rail_plan_parts()[0]
    return [c, affinity.rotate(c, 180, origin=(0, CY))]


def draw_assembly():
    C_ = K.D.C
    th = TH_SHOW
    X, Y, spin = pose(th)
    f = K.Fig(1240, 900)
    f.at(610, 740, 3.2)
    f.text(20, 28, f"{NO:03d} {NAME} 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리, 레일 덮개는 투명하게)", "h", "start", px=True)
    f.board()
    for xs in (-X_MAX, X_MAX):
        f.path(affinity.translate(carrier_plan(), xs, CY), "none", C_["part_s"], 0.9, 0.9, "5 3")
    for g in _rails_draw():
        f.printed(g, 0.5, "hp2")
    cr, gr, tr = _rack_draw(X)
    f.printed(cr, 0.85)
    f.printed(gr, 0.9, "hp2")
    f.printed(tr, 0.95)
    for g in _rollers_draw(X):
        f.printed(g, 0.95, "hp2")
    for g in _rail_covers():
        f.path(g, "none", "#7c2d12", 1.0, 1.0, "4 2")
    f.path(_circ((0.0, CY + Y), SR), "#cbd5e1", "#475569", 0.8, 0.9, "2 2")
    f.path(bar_plan(), "#e2e8f0", "#334155", 1.0, 0.55)
    f.printed(_pin_draw(Y, spin), 0.95)
    f.printed(_arm_draw(Y, spin), 0.95, "hp2")
    for h, p in zip(RAIL_HOLES, RAIL_XY):
        f.skewer_end(*p, name=h, dy=11 if p[1] < CY else -11)
    hx = crank_xy(Y, spin)
    f.skewer_end(*hx, name="")
    f.arc_arrow(0.0, CY + Y, 20, 200, 120)
    f.line(X + 40, CY - R_OUTER - 6, X + 12, CY - R_OUTER - 6, "arr", False, True)
    rx, ry = X + TOP_RR[0], CY + TOP_RR[1]
    f.label(-100, CY + RAIL_OUT - 2, -122, 168, "위 레일(점선 = 덮개)", "end")
    f.label(rx - RR + 1, ry, -122, 148, "랙에 붙은 랙 바퀴", "end")
    f.label(X - L / 2 - H - (G_IN + G_OUT) / 2, CY, -122, 100, "랙 뒤층의 안내 홈", "end")
    f.label(0.0, CY + Y - SR, -122, 70, "홈 바퀴(피니언 뒤, 점선 원)", "end")
    f.label(hx[0] - 2, hx[1], -122, 45, "손잡이 꼬치(손잡이 팔 끝)", "end")
    f.label(8, CY + DC + 4, 122, 160, "홈 막대 세로 홈(굴대가 오르내림)", "start")
    f.label(X + L / 2 + 8, CY + H + 1, 122, 130, "타원 무한 랙(이 34개)", "start")
    f.label(X + RR_D + 10, CY - RR_YA, 122, 70, "아래 랙 바퀴", "start")
    f.label(100, CY - RAIL_OUT + 2, 122, 30, "아래 레일(같은 부품 뒤집음)", "start")
    K.notes(f, 820, [
        "주황 빗금 = 출력 부품(진한 빗금은 랙 홈층·바퀴·레일·손잡이 팔), 회색 판 = 홈 막대(피니언 앞), 갈색 원 = 꼬치 끝, 파란 글자 = 꽂는 구멍 이름.",
        f"피니언을 돌리면 피니언 축은 세로 홈 속에서만 오르내리고, 랙이 좌우로 {STROKE:.0f} mm 오가요(점선 = 랙이 가장 왼쪽·오른쪽에 갔을 때, 뒤판 옆 끝 안). 피니언 {PERIOD / TAU:.2f} 바퀴에 한 번 오가요.",
        "그림은 피니언이 랙 왼쪽 끝 둥근 이를 돌아 위 변으로 올라가는 중이에요(랙이 오른쪽 끝에서 방향을 바꾸는 때).",
    ])
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 1100)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 7가지(9개) + 꼬치 자르기 표", "h", "start", px=True)
    # 랙
    g.at(300, 250, 2.6)
    g.text(300, 62, "① 타원 무한 랙(랙 판 + 안내 홈층 + 이층 + 바퀴 굴대 둘, 한 몸) 1개", "t", px=True)
    g.printed(carrier_plan(), 0.85)
    g.printed(groove_plan(), 0.9, "hp2")
    g.printed(teeth_plan(), 0.95)
    for p in (TOP_RR, BOT_RR):
        g.path(_circ(p, PEG_R), "#fff7ed", "#7c2d12", 1.0)
    ext = L / 2 + R_OUTER
    g.dimension(-ext, -RR_YA - PEG_BOSS - 5, ext, -RR_YA - PEG_BOSS - 5, f"길이 {2 * ext:.0f}", (0, 14))
    g.label(20, H + (G_IN + G_OUT) / 2, 40, RR_YA + 10, f"안내 홈(폭 {2 * SR + G_PLAY:.1f}, 홈 바퀴가 굴러요)", "start")
    g.label(TOP_RR[0] + 2, TOP_RR[1] + 2, -30, RR_YA + 10, f"바퀴 굴대(지름 {2 * PEG_R:g})", "start")
    g.text(300, 250 + 2.6 * (RR_YA + PEG_BOSS + 5) + 42, f"랙 판 두께 {Z_C[1] - Z_C[0]:g}, 홈층 {Z_G[1] - Z_G[0]:g}, 이층 {Z_RT[1] - Z_RT[0]:g} (전체 {Z_RT[1]:g}). 모듈 {M:g}, 이 {N_RACK}개", "s", px=True)
    # 피니언 + 팔
    g.at(860, 240, 2.9)
    g.text(860, 62, "② 피니언(굴대·D 꼴 끝) 1개 + ③ 손잡이 팔 1개", "t", px=True)
    g.printed(affinity.rotate(arm_plan(), -90, origin=(0, 0)).difference(_circ((0, -ARM_R), K.FIT_D / 2, 24)), 0.9, "hp2")
    g.printed(pinion_outline(), 0.95)
    g.path(_circ((0, 0), JOUR_R), "none", "#7c2d12", 1.0, 1.0, "3 2")
    g.path(affinity.rotate(hex_plan(), -90, origin=(0, 0)), "#fff7ed", "#7c2d12", 1.0, 1.0)
    g.path(box(-SK_XPIN / 2, -K.SKEWER_D / 2, SK_XPIN / 2, K.SKEWER_D / 2), "#e7d6b8", "#6b4f2a", 0.9, 0.9)
    g.label(0, -ARM_R, 30, -ARM_R - 4, f"손잡이 구멍(축에서 {ARM_R:g}, 꿰뚫음)", "start")
    g.label(RA_P - 1, 1, 30, 22, f"피니언 이 {Z_P}개(이끝 지름 {2 * RA_P:.1f})", "start")
    g.label(-SK_XPIN / 2, 0, -38, 8, f"가로 꼬치 {SK_XPIN} mm(통 지름 {2 * HUB_R:g})", "end")
    g.label(2, -3, -30, -18, f"굴대 지름 {2 * JOUR_R:g}, 끝 D 꼴 맞면 {2 * D_HALF:g}", "end")
    g.text(860, 240 + 2.9 * (ARM_R + 10) + 30, f"피니언 두께 {Z_PIN[1] - Z_PIN[0]:g}, 굴대 {Z_ARM[0] - Z_PIN[1]:g}, D 꼴 끝 {Z_HEX[1] - Z_HEX[0]:.1f}. "
           f"팔 두께 {Z_ARM[1] - Z_ARM[0]:g}, 통 높이 {Z_HUB[1] - Z_HUB[0]:.1f}", "s", px=True)
    # 레일
    g.at(370, 560, 2.4)
    g.text(370, 470, "④ 레일 2개(위·아래 같은 부품) — 앞에서 본 위 레일", "t", px=True)
    cover, inner, outer, ends = rail_plan_parts()
    sh = (0.0, -(CY + RR_YA))
    g.printed(affinity.translate(cover, *sh), 0.5)
    g.printed(affinity.translate(unary_union([inner, outer, ends]), *sh), 0.95, "hp2")
    for h in RAIL_TOP_SK:
        hx_, hy_ = K.hole(h)
        g.path(_circ((hx_, hy_ - CY - RR_YA), K.FIT_D / 2), "#fff", "#7c2d12", 0.8)
    x0r = -RR_D - X_MAX - RR - RR_CL - RAIL_END_T
    x1r = -x0r - 2 * RR_D
    g.dimension(x0r, -RR - RR_CL - RAIL_LOW_T - 4, x1r, -RR - RR_CL - RAIL_LOW_T - 4, f"길이 {x1r - x0r:.0f}", (0, 14))
    g.text(370, 560 + 2.4 * 30, f"진한 빗금 = 벽(바퀴가 구르는 홈 폭 {2 * (RR + RR_CL):.1f}), 연한 = 앞 덮개. 두께 {Z_RAIL[2]:g}", "s", px=True)
    # 홈 막대
    g.at(900, 760, 1.9)
    g.text(900, 470, "⑤ 홈 막대 1개", "t", px=True)
    g.printed(affinity.translate(bar_plan(), 0, -CY), 0.9)
    g.dimension(BAR_HW + 4, -DC - RR_CL - SLOT_W / 2, BAR_HW + 4, DC + RR_CL + SLOT_W / 2, f"세로 홈 {2 * (DC + RR_CL) + SLOT_W:.1f}", (40, 0))
    g.text(900, 760 + 1.9 * 70 + 8, f"홈 폭 {SLOT_W:g}, 두께 {Z_BAR[1] - Z_BAR[0]:.1f}", "s", px=True)
    # 바퀴
    g.at(300, 800, 3.0)
    g.text(330, 700, "⑥ 랙 바퀴 2개 · ⑦ 홈 바퀴 1개", "t", px=True)
    g.printed(_circ((0, 0), RR), 0.95)
    g.path(_circ((0, 0), RR_HOLE), "#fff", "#7c2d12", 0.8)
    g.printed(_circ((30, 0), SR), 0.95)
    g.path(_circ((30, 0), K.TURN_D / 2), "#fff", "#7c2d12", 0.8)
    g.text(330, 800 + 3.0 * 12, f"랙 바퀴: 지름 {2 * RR:g}, 구멍 {2 * RR_HOLE:.1f}(굴대에서 돎) · 홈 바퀴: 지름 {2 * SR:g}", "s", px=True)
    # 꼬치 표
    y0 = 900
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s_['len']} mm {s_['count']}개 — {s_['use']}" + (f"  ({', '.join(s_['at'])})" if s_["at"] else "") for s_ in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, ["멈춤 고리는 쓰지 않아요. 더 살 것도 없어요(고무줄·끈·동전 안 써요)."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    base = [("뒤판", K.BOARD_T, "board")]
    X, Y, spin = pose(TH_ASM)
    rk = _rack_draw(0.0)
    rl = _rollers_draw(0.0)
    rails = _rails_draw()
    pin = _pin_draw(Y, spin)
    bar = bar_plan()
    arm = _arm_draw(Y, spin)
    hc = _circ(crank_xy(Y, spin), K.SKEWER_D / 2 + 0.4)
    a_ = spin + ARM_PHI + math.pi / 2
    xp = affinity.rotate(box(-SK_XPIN / 2, -K.SKEWER_D / 2, SK_XPIN / 2, K.SKEWER_D / 2), math.degrees(a_), origin=(0, 0))
    xp = affinity.translate(xp, 0.0, CY + Y)
    sk = RAIL_HOLES
    S = GUIDE["steps"]
    steps = [
        dict(cap=S[0], sk=sk, stack=base + [("레일", Z_RAIL[2], "gap"), ("", Z_BAR[0] - Z_RAIL[2], "gap"), ("홈 막대(K15·K3만)", Z_BAR[1] - Z_BAR[0], "gap")],
             stack_title="K15 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=S[1], new=rk + rl, sk_old=sk, arrows=[(-70, CY, -20, CY)]),
        dict(cap=S[2], new=rails, old=rk + rl, sk_old=sk,
             stack=base + [("레일 바깥 벽", Z_RAIL[1], "new"), ("덮개", Z_RAIL[2] - Z_RAIL[1], "new")], stack_title="K15 꼬치 옆모습"),
        dict(cap=S[3], old=rk + rl + rails, sk_old=sk,
             stack=[("홈 바퀴", Z_GR[2] - Z_GR[0], "new"), ("", Z_PIN[0] - Z_GR[2], "gap"), ("피니언", Z_PIN[1] - Z_PIN[0], "new"), ("굴대", Z_ARM[0] - Z_PIN[1], "new")],
             stack_title="가운데 꼬치 옆모습(왼쪽이 뒤)", rod=True),
        dict(cap=S[4], new=[pin], old=rk + rl + rails, sk_old=sk, arrows=[(0, CY + Y - 30, 0, CY + Y - 8)]),
        dict(cap=S[5], new=[bar], old=rk + rl + rails + [pin], sk_old=sk,
             stack=base + [("레일", Z_RAIL[2], "old"), ("", Z_BAR[0] - Z_RAIL[2], "gap"), ("홈 막대", Z_BAR[1] - Z_BAR[0], "new")],
             stack_title="K15 꼬치 옆모습"),
        dict(cap=S[6], new=[arm, hc], old=rk + rl + rails + [pin, bar], sk_old=sk),
        dict(cap=S[7], new=[xp], old=rk + rl + rails + [pin, bar, arm, hc], sk_old=sk,
             arrows=[(SK_XPIN / 2 + 30, CY + Y, SK_XPIN / 2 + 4, CY + Y)]),
        dict(cap=S[8], old=rk + rl + rails + [pin, bar, arm, hc, xp], sk_old=sk,
             spin=[(0.0, CY + Y, 16, 200, 120)], arrows=[(-25, CY - R_OUTER - 4, 25, CY - R_OUTER - 4), (25, CY - R_OUTER - 10, -25, CY - R_OUTER - 10)]),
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


def check():
    rows = []
    ms = masses()
    # 1 자리
    names = [K.name_of(*p) for p in RAIL_XY]
    rot_ok = all(K.name_of(2 * 0.0 - K.hole(a_)[0], 2 * CY - K.hole(a_)[1]) == b_ for a_, b_ in zip(RAIL_TOP_SK, RAIL_BOT_SK))
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(레일 꼬치 넷 — 그중 K15·K3 은 홈 막대도), 위·아래 레일이 랙 가운데에 점대칭", names == RAIL_HOLES and rot_ok,
                      f"{', '.join(names)}: 위 레일 {RAIL_TOP_SK[0]}·{RAIL_TOP_SK[1]}, 아래 레일 {RAIL_BOT_SK[0]}·{RAIL_BOT_SK[1]}(랙 가운데 (0, {CY:g}) 둘레로 반 바퀴 돌린 자리), "
                      f"홈 막대 {BAR_HOLES[0]}·{BAR_HOLES[1]}. 피니언 축은 꼬치 없이 홈 막대 세로 홈(x = 0) 속에 있어요"))
    # 2 원본 구성
    xs = [mangle(1.6 + PERIOD * i / 2000)[1] for i in range(2000)]
    ys = [mangle(1.6 + PERIOD * i / 2000)[2] for i in range(2000)]
    ok2 = (Z_P == 8 and N_RACK == 34 and abs(M - 2.0) < 1e-9 and abs(PERIOD / TAU - 5.25) < 1e-3
           and abs(max(xs) - min(xs) - STROKE) < 0.05 and abs(max(ys) - DC) < 1e-6 and abs(min(ys) + DC) < 1e-6)
    rows.append(K.row("원본과 같은 구성: 피니언 이 8, 랙 이 34(곧은 변 9·9, 둥근 끝 8·8), 모듈 2, 5.25바퀴에 한 번 왕복", ok2,
                      f"랙이 오가는 거리 {max(xs) - min(xs):.1f} mm(책 {STROKE:.1f}), 피니언 축이 오르내리는 거리 {max(ys) - min(ys):.0f} mm(세로 홈 길이). "
                      f"원본 식(k119 mangle119)을 그대로 옮겨 위 변·끝 반원·아래 변·끝 반원 네 구간이 이어져요. 피니언은 랙 바깥 둘레 이에 물려요"))
    # 3 이 겹침(원본 자리)
    sw, out = mesh_sweep()
    rows.append(K.row("한 주기를 900자세로 나눠 실제 피니언·랙 윤곽이 겹치지 않음(홈 바퀴가 바깥 벽에 붙었을 때와 안쪽 벽까지 파고들었을 때 모두), 홈 바퀴는 늘 홈 안",
                      max(sw.values()) < 1e-3 and out < 0.01,
                      f"겹친 넓이 가장 클 때 {max(sw[0.0], 0):.4f}(바깥 벽)·{max(sw[-G_PLAY], 0):.4f}(안쪽 벽까지 {G_PLAY:g} mm) 제곱 mm. 홈 바퀴가 홈 밖으로 나간 넓이 {out:.4f} 제곱 mm. "
                      "곧은 변에서 둥근 끝으로 넘어가는 곳도 이끝끼리 부딪히지 않아요"))
    # 4 따라가기
    fr = follow_runs()
    lag = max(max(abs(v["lo"]), abs(v["hi"])) for v in fr.values())
    jump = max(v["jump"] for v in fr.values())
    rows.append(K.row("피니언 이가 실제 윤곽으로 랙을 밀어 끝까지 따라감(양쪽으로 돌림, 홈 바퀴가 두 벽에 붙은 두 경우): 걸림·튐 없음",
                      all(v["ok"] for v in fr.values()) and lag < 0.6 and jump < 0.9 * RP * 2.0 * DEG,
                      f"랙은 밀릴 때만 가장 조금 움직인다고 보고 피니언 2도마다 겹치지 않는 가장 가까운 랙 자리를 찾았어요. 원본 식보다 늦는 양 "
                      + ", ".join(f"{'앞으로' if d > 0 else '거꾸로'}{'·안쪽 벽' if off else ''} {v['lo']:.2f}~{v['hi']:.2f}" for (d, off), v in fr.items())
                      + f" mm(실제 윤곽으로 잰 이 틈의 반 {half_backlash():.2f} mm 쯤). 한 걸음에 바뀐 양 가장 클 때 {jump:.2f} mm — 피니언 한 걸음(피치선 {RP * 2 * DEG:.2f} mm)보다 작아 "
                      "랙이 튀어 나가지 않아요(끝에서 미는 이 면이 바뀔 때 랙이 잠깐 서는 것만)"))
    # 5 잠김
    ml, wl = mu_lock()
    ml5, wl5 = mu_lock(0.5)
    mlp, _ = mu_lock(None, 96, "path")
    need = 1.1 * LOCK_NEED
    rows.append(K.row(f"잠기기 시작하는 마찰 계수가 {LOCK_NEED:g}의 1.1배({need:.2f}) 이상(앞·거꾸로, 한 주기 96자세 — 끝 반원 포함): 랙 바퀴·홈 바퀴·세로 홈·이 면 마찰과 무게를 모두 넣은 힘의 평형",
                      min(ml, ml5, mlp) >= need,
                      f"모든 닿는 곳이 같은 마찰일 때 {ml:.2f}, 이 면만 0.5 로 두면 {ml5:.2f}, 손이 손잡이가 실제로 움직이는 쪽으로 밀 때 {mlp:.2f}. "
                      f"손 힘이 손(10 뉴턴)의 3배를 넘거나 평형이 없으면 잠긴 것으로 봤어요. 굴대가 세로 홈 벽과 홈 바퀴가 홈 벽을 함께 누르는 자세(둥근 끝)도 다 넣었어요. "
                      f"가장 먼저 잠기는 곳은 위상 {wl[1] if wl else 0:.1f}(한 주기 {PERIOD:.1f}). 바퀴는 굴러서 구멍 마찰만 남아요(랙 바퀴 구멍 반지름 {RB_RR:.2f} ÷ 바퀴 반지름 {RR:g}, "
                      f"홈 바퀴 {RB_GR:.1f} ÷ {SR:g}). 손잡이 팔은 축에서 {ARM_R:g}. 미끄럼 들보로 하면 0.4 쯤에서 잠겼어요"))
    # 6 손 힘
    h3, h5 = hand_cycle(0.3, 1), hand_cycle(0.5, 1)
    h3r, h5r = hand_cycle(0.3, -1), hand_cycle(0.5, -1)
    hmax = max(h3[0], h5[0], h3r[0], h5r[0])
    rows.append(K.row("손잡이를 돌리는 힘이 작음(무게와 마찰을 이기는 힘, 앞·거꾸로)", hmax < 1.0,
                      f"마찰 0.3 일 때 가장 큰 힘 {h3[0] / G_ACC:.0f}·{h3r[0] / G_ACC:.0f} 그램 무게(앞·거꾸로), 0.5 일 때 {h5[0] / G_ACC:.0f}·{h5r[0] / G_ACC:.0f} 그램 무게. "
                      "가장 큰 때는 랙이 둥근 끝에서 방향을 바꿀 때예요(랙 바퀴와 홈 바퀴 마찰, 피니언 무게를 들어 올림)"))
    # 7 시간 흉내
    ds = dyn_suite()
    lim = mesh_limits()
    runs = [(k, v) for k, v in ds.items() if isinstance(k, tuple)]
    ok7 = all(v["done"] and not v["lost"] and not v["bottom"] for _, v in runs) and ds["nogroove"]["lost"] and ds["nogroove-"]["lost"]
    worst_g = max(v["gpen"] for _, v in runs)
    worst_p = max(v["pen"] for _, v in runs)
    lagd = max(v["lag"] for _, v in runs)
    hmx = max(v["Hmax"] for _, v in runs)
    rows.append(K.row("속도·마찰·무게를 넣은 시간 흉내: 피니언 축이 무게나 운이 아니라 홈 모양을 따라 끝 이를 돌아 넘어감(한 주기, 앞·거꾸로), 홈이 없으면 이가 빠짐", ok7,
                      f"이 틈·이가 빠지는 거리·이끝이 바닥에 닿는 깊이는 실제 윤곽으로 잰 표(위상 {BL_NU}칸 × 떨어진 양 {len(BL_D)}칸)에서 읽어요: 원본 자리 이 틈의 반 {lim['half_min']:.2f}~{lim['half_max']:.2f} mm, "
                      f"바깥으로 {lim['lost']:.1f} mm 넘게 떨어지면 이가 빠짐, 안으로 {-lim['bottom']:.1f} mm 넘게 들어오면 바닥에 닿음. "
                      f"초당 1바퀴(마찰 0.3·0.5·{LOCK_NEED:g})와 2바퀴(마찰 0.5)로 앞·거꾸로 8번 돌려 모두 랙이 끝까지 오갔어요"
                      f"(오간 거리 {min(v['Xmax'] - v['Xmin'] for _, v in runs):.1f}~{max(v['Xmax'] - v['Xmin'] for _, v in runs):.1f} mm). 홈 벽을 누른 깊이 가장 클 때 {worst_g:.2f} mm, "
                      f"이 맞닿음 눌림 {worst_p:.2f} mm(무른 용수철로 어림), 손이 돌린 각보다 늦은 양 {math.degrees(lagd):.1f}도, 손 힘 {hmx / G_ACC:.0f} 그램 무게. "
                      f"홈 바퀴를 빼고 돌리면 {ds['nogroove']['lost_at']:.2f}·{ds['nogroove-']['lost_at']:.2f} 초 만에 이가 빠져요(이가 미는 힘이 피니언을 밀어냄)"))
    dk = dyn_stiff()
    okk = all(dk[d]["done"] and not dk[d]["lost"] and not dk[d]["bottom"] for d in (1, -1)) and dk["nogroove"]["lost"]
    rows.append(K.row("시간 흉내의 무른 용수철(이·홈 벽 굳기)을 10배로 굳혀도 결론이 같음", okk,
                      f"굳기 {K_MESH * 10:g} 뉴턴/mm, 시간 걸음 4분의 1로 마찰 0.5 앞·거꾸로: 랙이 {dk[1]['Xmax'] - dk[1]['Xmin']:.1f}·{dk[-1]['Xmax'] - dk[-1]['Xmin']:.1f} mm 오가고 이가 안 빠짐, "
                      f"홈 벽 누른 깊이 {max(dk[1]['gpen'], dk[-1]['gpen']):.2f} mm, 이 눌림 {max(dk[1]['pen'], dk[-1]['pen']):.2f} mm, 손 힘 {max(dk[1]['Hmax'], dk[-1]['Hmax']) / G_ACC:.0f} 그램 무게. "
                      f"홈 바퀴를 빼면 {dk['nogroove']['lost_at']:.2f} 초 만에 이가 빠짐(10배 전과 같은 결론)"))
    nst, wo, wg = dyn_crosscheck()
    rows.append(K.row("시간 흉내의 자세를 실제 윤곽에 넣어 봄: 이 겹침이 아주 작고, 홈 바퀴가 홈 안", nst >= 50 and wo < 0.3 and wg < 0.3,
                      f"{nst}자세에서 피니언·랙 윤곽이 겹친 넓이 가장 클 때 {wo:.3f} 제곱 mm(무른 용수철로 어림한 눌림만큼), 홈 바퀴가 홈 밖으로 나간 넓이 {wg:.3f} 제곱 mm"))
    # 8 손이 따라감
    vmin, vmax, dev = handle_path()
    rows.append(K.row("축이 옮겨 다녀도 손이 손잡이를 따라감: 손잡이 꼬치가 멈추거나 거꾸로 가는 곳이 없음", vmin > 0.5 * ARM_R and dev < 0.35,
                      f"피니언이 1라디안 돌 때 손잡이가 움직이는 거리 {vmin:.0f}~{vmax:.0f} mm(축이 안 움직이면 {ARM_R:g}). 둥근 원에서 벗어나는 방향은 가장 클 때 {math.degrees(dev):.0f}도. "
                      f"손은 원을 그리며 {2 * DC:.0f} mm 더 오르내려요(안내 글 마지막 단계에 적음)"))
    # 9 입체 겹침
    bad, worst, n = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0(한 주기 {len(sample_thetas())}자세, 홈 바퀴 안쪽 벽·랙 앞뒤·위아래 놀음·피니언 앞뒤 놀음 포함), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:4]) if bad else f"{n}쌍을 재어 겹친 부피가 가장 클 때 {worst:.4f} 세제곱 mm(랙·랙 바퀴 둘·피니언+팔·홈 바퀴·꼬치 일곱·레일 둘·홈 막대·뒤판·바닥판)"))
    # 10 뒤판 폭 안·부품 크기
    x0e, x1e = rack_extent()
    big = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        big.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1])))
    rows.append(K.row(f"모든 자세에서 랙·랙 바퀴·레일이 뒤판 폭({K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}) 안, 출력 부품이 모두 180 mm 이하",
                      x0e >= K.BOARD_X[0] and x1e <= K.BOARD_X[1] and all(v <= 180 for _, v in big),
                      f"한 주기 72자세에서 움직이는 부품과 레일이 차지하는 가로 범위 {x0e:.1f}~{x1e:.1f}(랙이 가장 오른쪽일 때 랙 끝 {X_MAX + L / 2 + R_OUTER:.1f}). "
                      "가장 긴 부품: " + ", ".join(f"{n_} {v:.0f}" for n_, v in sorted(big, key=lambda t: -t[1])[:3]) + " mm"))
    # 11 기울어짐
    lw, ln = lean_check()
    rows.append(K.row(f"피니언이 틈만큼 기울어도(굴대 틈 {2 * S_CL:g} ÷ 받침 {Z_BAR[1] - Z_BAR[0]:.1f} mm) 이가 끼지 않음", lw < 0.01,
                      f"위아래·옆 네 쪽으로 {math.degrees(LEAN):.1f}도 기울인 {ln}자세에서 피니언을 2도 안에서 돌려 맞추면 랙과 겹친 부피 가장 클 때 {lw:.4f} 세제곱 mm. "
                      f"위아래 기울어짐은 피니언 앞면·팔 통 뒷면이 홈 막대를 사이에 두고 {PIN_FWD:.1f}·{PIN_BACK:.1f} mm 띄워 막고, 옆 기울어짐은 두께 {Z_BAR[1] - Z_BAR[0]:.1f} mm 세로 홈이 막아요"))
    # 12 손가락
    fg, fwh, own = finger_check()
    lows = [crank_xy(pose(th)[1], pose(th)[2])[1] for th in sample_thetas(72)]
    rows.append(K.row(f"손가락 자리: 손잡이 끝 {FINGER_L:g} mm 를 쥔 손가락(지름 {FINGER_D:g})이 한 주기 내내 다른 부품·뒤판·바닥판과 {FINGER_GAP:g} mm 이상", fg >= FINGER_GAP and own < 0.01,
                      f"가장 가까울 때 {fg:.1f} mm({fwh}), 손가락이 제 팔과 겹친 부피 {own:.3f}. 손잡이 꼬치가 가장 낮을 때 높이 {min(lows):.0f}(바닥판 위 {min(lows) - K.BASE_TOP:.0f}), "
                      f"가장 높을 때 {max(lows):.0f}(뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 13 굳기
    sl, zsl = pinion_layer_stress()
    F, s_p, sig_p, s_r, sig_r = tooth_stress()
    fl = forced_loads()
    hexs = K.D.man_slice(gear_local(), (Z_HEX[0] + Z_XPIN - K.TURN_D) / 2)   # D 꼴 끝 밑동(손 돌림이 다 지나가는 곳, 가로 구멍 아래)
    hp = max(list(getattr(hexs, "geoms", [hexs])), key=lambda g: g.area)
    A_, _, Ixx, Iyy, _ = _poly_I(orient(hp))
    tau_hex = HAND_N * ARM_R * D_R / (Ixx + Iyy)
    k_ = 1.1
    lay = [sl, tau_hex * math.sqrt(3), fl["wall"], fl["peg"], fl["rail"]]
    pla = [sig_p, sig_r, fl["bar"], fl["bar_z"], fl["arm"], fl["band"]]
    skw = [fl["stub"], fl["sk"], fl["handle"], fl["rail_sk"]]
    ok13 = max(lay) * k_ <= SIG_LAYER and max(pla) * k_ <= SIG_PLANE and max(skw) * k_ <= SIG_SKEWER
    rows.append(K.row("굳기(1.1배 여유): 손(10 뉴턴)으로 억지로 돌려도(잠겼을 때 손 힘이 모두 이에 걸림, 손 힘과 이 힘을 같은 쪽으로 겹침, 무게 넣음) 출력물·꼬치가 견딤", ok13,
                      f"세워 뽑은 피니언 굴대(지름 {2 * JOUR_R:g}, 가운데 꼬치 구멍)의 층 사이 부담 한도의 {_pct(sl, SIG_LAYER)}(가장 나쁜 높이 {zsl:.1f}), D 꼴 끝 {_pct(tau_hex * math.sqrt(3), SIG_LAYER)}. "
                      f"이에 걸리는 힘 {F / 9.81:.1f} 킬로그램 무게일 때 피니언 이뿌리 {_pct(sig_p, SIG_PLANE)}·랙 이뿌리 {_pct(sig_r, SIG_PLANE)}. "
                      f"이가 피니언을 밀어내는 힘 {fl['Fg']:.0f} 뉴턴을 홈 바퀴가 받아 홈 바깥 벽(두께 {OW_T:g}) {_pct(fl['wall'], SIG_LAYER)}, 홈 바퀴 꼬치 {_pct(fl['stub'], SIG_SKEWER)}. "
                      f"랙 바퀴 하나가 받는 힘 가장 클 때 {fl['Rr']:.0f} 뉴턴(랙을 가운데선 높이에서 붙잡고, 이 접선 힘 {fl['F']:.0f} + 손 10 + 무게): 바퀴 굴대(지름 {2 * PEG_R:g}, 세워 뽑힘) {_pct(fl['peg'], SIG_LAYER)}, "
                      f"레일 안쪽 벽(두께 {RAIL_LOW_T:g}) {_pct(fl['rail'], SIG_LAYER)}, 랙 판 띠 {_pct(fl['band'], SIG_PLANE)}, 레일 꼬치 {_pct(fl['rail_sk'], SIG_SKEWER)}. "
                      f"굴대가 세로 홈 벽을 미는 힘 {fl['Ns']:.0f} 뉴턴(이 접선 힘 + 손 힘): 홈 막대 {_pct(fl['bar'], SIG_PLANE)}, 가까운 꼬치가 {fl['R_bar']:.0f} 뉴턴을 레일 앞면에서 {fl['arm_bar_sk']:.1f} mm 지렛대로 받아 "
                      f"{_pct(fl['sk'], SIG_SKEWER)}(레일이 그 힘에 뒤판에서 젖혀지려 해 먼 꼬치를 {fl['pull']:.0f} 뉴턴으로 당겨요), 손잡이 꼬치 {_pct(fl['handle'], SIG_SKEWER)}, 손잡이 팔 {_pct(fl['arm'], SIG_PLANE)}"))
    # 14 손잡이 팔 고정
    ph = hex_play()
    sec = K.D.man_slice(arm_local(), Z_XPIN)
    xp_in = vol(xpin_local() ^ gear_local())
    xp_arm = vol(xpin_local() ^ arm_local())
    a_ = ARM_PHI + math.pi / 2
    ends_in = all(arm_local().bounding_box() is not None and Point(SK_XPIN / 2 * math.cos(a_) * s_, SK_XPIN / 2 * math.sin(a_) * s_).distance(Point(0, 0)) <= HUB_R - 0.3 for s_ in (1, -1))
    rows.append(K.row("손잡이 팔이 마찰이 아니라 모양으로 묶임: 가로 꼬치가 팔 통(꼭 낌)과 굴대 끝(헐거움)을 가로지름, D 꼴 끝이 돌림을 전함(헛도는 각 3도 아래)",
                      xp_in < 0.01 and xp_arm < 0.01 and ends_in and Z_XPIN + K.TURN_D / 2 * math.sqrt(2) < Z_HEX[1] and 2 * ph < 3.0 and D_R * ph * DEG < (K.TURN_D - K.SKEWER_D) / 2,
                      f"가로 꼬치 {SK_XPIN} mm 가 통(지름 {2 * HUB_R:g}) 안에 숨고 팔 통 구멍은 꼭 낌, 굴대 끝 구멍은 도는 구멍(지름 {K.TURN_D:.2f})이라 꼬치는 팔이 앞으로 빠지는 것만 막고 돌림은 안 받아요. "
                      f"D 꼴 끝(둥근 반지름 {D_R:g}, 맞면 {2 * D_HALF:g}, 구멍 틈 한쪽 {HEX_CL:g})을 실제 윤곽으로 돌려 처음 닿는 각 {ph:.2f}도 → 손잡이를 돌리기 시작할 때 헛도는 각 {2 * ph:.1f}도(손잡이 끝에서 {ARM_R * 2 * ph * DEG:.1f} mm, 안내 글에 적음). "
                      f"그동안 가로 꼬치 자리가 움직이는 거리 {D_R * ph * DEG:.2f} mm < 틈 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm 라 꼬치에 돌림이 안 걸려요"))
    # 15 손잡이
    eng = Z_ARM[1] - Z_ARM[0]
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 꼬치 8 mm 이상 물림, 끝이 뒤판 앞 60 mm 이내", ARM_R >= 18 and eng >= 8 and SK_HANDLE[2] <= 60,
                      f"손잡이 꼬치 구멍이 축에서 {ARM_R:g} mm, 팔 두께 {eng:g} mm 를 꿰뚫어 물림, 뒤판 앞 {SK_HANDLE[1]:g}~{SK_HANDLE[2]:g} mm"))
    # 16 꼬치 길이
    lens = [SK_LONG, SK_RAIL, SK_STUB, SK_HANDLE]
    ok16 = (all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and all(abs((z1 - z0) - Ln) < 1e-9 for Ln, z0, z1 in lens)
            and abs(SK_LONG[1] + K.BOARD_T + 2.0) < 1e-9 and abs(SK_RAIL[1] + K.BOARD_T + 2.0) < 1e-9 and SK_LONG[2] == Z_BAR[1] and SK_RAIL[2] == Z_RAIL[2]
            and SK_STUB[2] <= Z_STUB_TOP and SK_STUB[2] - Z_PIN[0] >= 10 and SK_XPIN <= 2 * HUB_R - 0.5)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤끝은 뒤판 뒷면에서 2 mm, 앞끝은 꼭 끼는 부품 안", ok16,
                      f"레일 + 홈 막대 35 mm 둘: 뒤판 뒤 2 mm ~ 앞 {SK_LONG[2]:g}(홈 막대 앞면과 같음). 레일 25 mm 둘: ~ 앞 {SK_RAIL[2]:g}(레일 앞면과 같음). "
                      f"피니언 가운데 꼬치 {SK_STUB[0]} mm: {SK_STUB[1]:g}~{SK_STUB[2]:g}(피니언에 {SK_STUB[2] - Z_PIN[0]:.1f} mm 물림). 손잡이 30 mm: {SK_HANDLE[1]:g}~{SK_HANDLE[2]:g}. "
                      f"가로 꼬치 {SK_XPIN} mm(통 지름 {2 * HUB_R:g} 안). 모두 {sum(s_['count'] for s_ in SKEWERS)}개, 고리는 안 써요"))
    # 17 앞뒤 쌓기
    stack = [("랙 판 앞 ↔ 레일 안쪽 벽", Z_RAIL[0] - Z_C[1]), ("랙 판 앞 ↔ 랙 바퀴 허리", Z_RR[0] - Z_C[1]), ("랙 바퀴 앞 ↔ 레일 덮개", Z_RAIL[1] - Z_RR[2]),
             ("홈 바닥 ↔ 홈 바퀴", Z_GR[0] - Z_G[0]), ("홈 바퀴 허리 ↔ 피니언 뒷면", Z_PIN[0] - Z_GR[2]), ("홈층 앞 ↔ 피니언 뒷면", Z_PIN[0] - Z_G[1]),
             ("랙 이층 앞 ↔ 홈 막대 뒷면", Z_BAR[0] - Z_RT[1]), ("피니언 앞면 ↔ 홈 막대 뒷면", Z_BAR[0] - Z_PIN[1]), ("레일 앞 ↔ 홈 막대", Z_BAR[0] - Z_RAIL[2]),
             ("홈 막대 앞 ↔ 손잡이 팔", Z_ARM[0] - Z_BAR[1])]
    ok17 = all(v >= 0.1 - 1e-9 for _, v in stack) and all(v >= 0.3 - 1e-9 for k_, v in stack if "허리" not in k_ or "피니언" in k_) \
        and Z_RT[1] - Z_PIN[0] >= 6.5 and Z_BAR[0] - Z_RT[1] - RACK_PLAY >= 0.5
    rows.append(K.row("앞뒤(z) 쌓기: 맞닿는 면마다 0.3 mm 이상 띄움(랙 바퀴 허리는 랙 판 앞면에 0.1 — 작은 반지름으로만 닿음), 이 폭 겹침 6.5 mm 이상", ok17,
                      ", ".join(f"{k_} {v:.1f}" for k_, v in stack) + f". 피니언·랙 이가 겹치는 폭 {Z_RT[1] - Z_PIN[0]:g} mm. 랙은 앞뒤로 {RACK_PLAY:g}, 피니언은 {PIN_FWD + PIN_BACK:.1f} mm 놀아요"))
    # 18 구멍 크기
    hr = {"랙 바퀴(굴대에서 돎)": (_hole_r(rack_roller_local(), 5.0, (0.0, 0.0)), RR_HOLE),
          "홈 바퀴(도는)": (_hole_r(groove_roller_local(), 6.0, (0.0, 0.0)), K.TURN_D / 2),
          "피니언 가운데(꼭 낌)": (_hole_r(gear_local(), 12.0, (0.0, 0.0)), K.FIT_D / 2),
          "손잡이 팔 끝(꼭 낌)": (_hole_r(arm_local(), 32.0, pol(ARM_R, ARM_PHI)), K.FIT_D / 2),
          "레일(꼭 낌)": (_hole_r(rail_top_solid(), 12.0, K.hole(RAIL_TOP_SK[0])), K.FIT_D / 2),
          "홈 막대(꼭 낌)": (_hole_r(bar_solid(), 22.0, K.hole(BAR_HOLES[0])), K.FIT_D / 2)}
    sl_w = K.D.man_slice(bar_solid(), 22.0)
    slot_r = Point(0.0, CY).distance(sl_w.boundary)
    ok18 = all(abs(a - b) < 0.06 for a, b in hr.values()) and abs(slot_r - SLOT_W / 2) < 0.06
    rows.append(K.row("꼬치·굴대가 구멍에 들어감(부품을 잘라 구멍 크기를 잼), 굴대 ↔ 세로 홈·D 꼴 틈", ok18,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 지름 {K.SKEWER_D:g}, 랙 바퀴 굴대 {2 * PEG_R:g}. 세로 홈 폭 {2 * slot_r:.2f}(굴대 {2 * JOUR_R:g}, 한쪽 {S_CL:g}), "
                      f"D 꼴 구멍 틈 한쪽 {HEX_CL:g}, 홈 바퀴 ↔ 홈 벽 한쪽 {G_CL:g}, 랙 바퀴 ↔ 레일 홈 벽 한쪽 {RR_CL:g}(사포 없이 들어감)"))
    # 19 이 모양
    # 이끝 원(이끝에서 0.05 안) 위에서 이 하나가 차지하는 호 길이. 원의 시작점이 이 0 가운데라 그 이는 두 조각이 되므로 최대값을 씀
    ring = Point(0, 0).buffer(RA_P - 0.05, 512).exterior
    tp = pinion_outline().intersection(ring)
    tip_p2 = max(g.length for g in getattr(tp, "geoms", [tp])) if not tp.is_empty else 0.0
    tip_r = 2 * (R_THICK * math.pi * M / 4 - R_ADD * M * math.tan(PA))
    ringE = Point(L / 2, 0).buffer(RA_R - 0.05, 512).exterior
    te = rack_outline().intersection(ringE).intersection(box(L / 2 + 0.5, -40, 80, 40))
    tip_e = min(g.length for g in getattr(te, "geoms", [te])) if not te.is_empty else 0.0
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상(피니언·랙 곧은 변·둥근 끝)", min(tip_p2, tip_r, tip_e) >= 1.2,
                      f"피니언 이끝 {tip_p2:.2f} mm(이끝 높이 모듈의 {P_ADD:g}배), 랙 곧은 변 이끝 {tip_r:.2f} mm, 둥근 끝 이끝 {tip_e:.2f} mm. 실제 윤곽으로 잰 이 틈의 반 {half_backlash():.2f} mm"))
    # 20 살 두께
    yc = CY + RR_YA
    walls = {"홈 바깥 벽": OW_T, "홈 안쪽 땅(창 둘레)": H + G_IN - WIN_R, "레일 안쪽 벽": RAIL_LOW_T,
             "레일 바깥 벽(꼬치 구멍까지)": (K.hole(RAIL_TOP_SK[0])[1] - K.FIT_D / 2) - (yc + RR + RR_CL),
             "홈 막대 홈 옆": BAR_HW - SLOT_W / 2, "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2,
             "굴대 꼬치 구멍 둘레": JOUR_R - K.FIT_D / 2, "굴대 끝 가로 구멍 옆": D_R - K.TURN_D / 2, "홈 바퀴 허리": GR_HUB - K.TURN_D / 2,
             "랙 바퀴 테": RR - RR_HOLE, "랙 바퀴 허리": 2.15, "바퀴 굴대 둘레 판": PEG_BOSS - PEG_R}
    walls["홈 막대(잘라 잼)"] = K.min_wall(K.D.man_slice(bar_solid(), 22.0))
    walls["랙 판(잘라 잼)"] = K.min_wall(carrier_plan())
    walls["레일(잘라 잼)"] = K.min_wall(K.D.man_slice(rail_top_solid(), 5.0))
    rows.append(K.row("살 두께 2 mm 이상(손잡이·꼬치 구멍 둘레 포함)", all(v >= K.MIN_WALL - 0.05 for v in walls.values()),
                      ", ".join(f"{k_} {v:.1f}" for k_, v in walls.items())))
    # 21 서포트·물샐틈·출력판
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
    # 22 무대
    bot = CY - RAIL_OUT
    top = CY + RAIL_OUT
    hand_top = max(lows) + K.SKEWER_D / 2
    rows.append(K.row("무대 안: 레일·손잡이가 바닥판 위·뒤판 높이 안", bot - K.BASE_TOP >= 5 and top <= K.BOARD_Y[1] - 3 and hand_top <= K.BOARD_Y[1] + 10,
                      f"아래 레일 아래 끝이 바닥판 위 {bot - K.BASE_TOP:.0f} mm, 위 레일 위 끝 {top:.0f}(뒤판 위 끝 {K.BOARD_Y[1]:g}). 손잡이 꼬치 가장 높을 때 {hand_top:.0f}"))
    # 23 조립 순서
    pw, pwhere, centered = assembly_path()
    rows.append(K.row("조립 순서: 꼬치, 랙(바퀴 끼운 채), 위·아래 레일, 피니언(꼬치·홈 바퀴 끼운 채, 랙 가운데 아래 변), 홈 막대, 손잡이 팔, 가로 꼬치가 차례로 막힘 없이 들어감",
                      pw < 1e-3 and centered,
                      f"제자리까지 여러 자리로 나눠 넣어 볼 때 가장 큰 겹침 {pw:.4f} 세제곱 mm {pwhere if pw >= 1e-4 else ''}. "
                      f"홈 바퀴(지름 {2 * SR:g})는 안쪽 끝이 랙 이끝 밖이라 앞에서 홈에 들어가고, 레일은 덮개 뒤가 열려 있어 바퀴를 감싸며 들어가요. 가로 꼬치는 옆에서 제 축을 따라 넣어요".strip()))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    X, Y, spin = pose(TH_ASM)
    S = GUIDE["steps"]
    gear = gear_local().rotate((0, 0, math.degrees(spin))).translate((0.0, CY + Y, 0.0))
    arm = arm_local().rotate((0, 0, math.degrees(spin))).translate((0.0, CY + Y, 0.0))
    rr = rack_rollers(0.0)
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.0),
        steps=[
            dict(text=S[0], add=[dict(kind="skewer", len=(SK_LONG if h in BAR_HOLES else SK_RAIL)[0], at=h, solid=board_skewer(i)) for i, h in enumerate(RAIL_HOLES)]),
            dict(text=S[1], add=[dict(kind="print", file="119-rack-roller.stl", solid=rr[0]), dict(kind="print", file="119-rack-roller.stl", solid=rr[1]),
                                 dict(kind="print", file="119-rack.stl", solid=rack_solid(0.0))]),
            dict(text=S[2], add=[dict(kind="print", file="119-rail.stl", solid=rail_top_solid()), dict(kind="print", file="119-rail.stl", solid=rail_bot_solid())]),
            dict(text=S[3], add=[dict(kind="skewer", len=SK_STUB[0], at="피니언 가운데", solid=stub_solid(Y)),
                                 dict(kind="print", file="119-groove-roller.stl", solid=groove_roller_solid(Y))]),
            dict(text=S[4], add=[dict(kind="print", file="119-pinion.stl", solid=gear)]),
            dict(text=S[5], add=[dict(kind="print", file="119-slotbar.stl", solid=bar_solid())]),
            dict(text=S[6], add=[dict(kind="print", file="119-arm.stl", solid=arm),
                                 dict(kind="skewer", len=SK_HANDLE[0], at="손잡이", solid=handle_solid(Y, spin))]),
            dict(text=S[7], add=[dict(kind="skewer", len=SK_XPIN, at="팔 가운데 통", solid=xpin_solid(Y, spin))]),
            dict(text=S[8], add=[]),
        ])
