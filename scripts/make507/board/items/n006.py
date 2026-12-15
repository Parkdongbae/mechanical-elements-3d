# 006 반원 세그먼트로 왕복 회전 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m006.ts, 설계표 docs/mm507-sheets/006.md 를 참고.
# 레버 + 반원 세그먼트(한 몸)가 받침점 둘레로 오가면, 엇걸린 끈 둘이 아래 두 풀리를 같은 방향으로 돌려 준다(레버와는 반대 방향).
# 끈은 사서 쓴다. 끈 끝은 세그먼트·풀리의 눈물 모양 구멍에 꿰어 매듭지어 헛돌지 않게 한다(움직임이 한 바퀴보다 훨씬 작다).
# 끈 둘은 앞뒤 높이(z)가 다른 홈을 지나서 엇갈려도 서로 닿지 않는다.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +(뒤판 앞면 = K.BOARD_FRONT). 이 파일의 입체(조립 입체)는 모델 좌표(뒤판 앞면 z = −15).
import math
from functools import lru_cache

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 6
NAME = "반원 세그먼트로 왕복 회전"
MODEL = "m006"

DEG = math.pi / 180
BF = K.BOARD_FRONT

# ═════════════════ 치수(3D 모델 × 50 mm, 구멍 격자로 옮김) ═════════════════
HOLE_P, HOLE_L, HOLE_R = "K11", "F3", "P3"
P = K.hole(HOLE_P)               # 레버 받침점 (0, 120)   모델 (0, 125)
CL = K.hole(HOLE_L)              # 왼쪽 풀리 (−50, 40)    모델 (−52.5, 42.5)
CR = K.hole(HOLE_R)              # 오른쪽 풀리 (50, 40)
MODEL_P, MODEL_CL, MODEL_CR = (0.0, 125.0), (-52.5, 42.5), (52.5, 42.5)
LEV_HALF = 60.0                  # 레버 길이 120 (모델 2.4 × 50)
AMP = 0.5                        # 레버 왕복 진폭(rad) = ±28.6°
ROPE_D = 1.5                     # 끈 지름(면실 1.5 mm 안팎)
RS_C = 31.5                      # 세그먼트에서 끈 가운데 반지름 (모델 RB 0.63)
RP_C = 17.5                      # 풀리에서 끈 가운데 반지름 (모델 RP 0.35)
RATIO = RS_C / RP_C              # 각도비 1 : 1.8

# 세그먼트(레버와 한 몸). 빌드 좌표 (x, y, zf): 원점 = 받침점, zf = 앞면에서 뒤로 잰 깊이(앞면을 바닥에 놓고 뽑는다)
R_FS = RS_C - ROPE_D / 2         # 홈 바닥 30.75
R_SO = 33.3                      # 홈 둘레 바깥(날) 반지름
R_SI = 27.0                      # 림 안쪽 반지름
T_S = 14.0                       # 림 두께(앞뒤)
LANE_A, LANE_B = 4.0, 10.0       # 끈 홈 가운데(zf): A = 앞 홈(오른쪽 풀리로), B = 뒤 홈(왼쪽 풀리로)
GWS = 2.6                        # 세그먼트 홈 폭
HUB_RS = 8.0                     # 받침점 허브 반지름(림과 같은 두께)
BAR_W = 8.0                      # 레버 막대 폭
BAR_T = 6.0                      # 레버 막대·바퀴살 두께(앞쪽 6 mm)
BAR_END_R = 6.0                  # 막대 끝 둥근 돌기 반지름(손잡이 꼬치 구멍 둘레)
HANDLE_X = LEV_HALF - BAR_END_R  # 손잡이 꼬치 구멍 x = ±54
SPOKE_W = 3.0
SPOKE_DEG = (225.0, 270.0, 315.0)
ANCH_S = 203.0                   # 세그먼트 끈 구멍 각(앞 홈 끈, 왼쪽 아래). 뒤 홈 끈은 좌우 대칭(337°)
HOLE_RAD = 1.3                   # 끈 구멍 반지름(Ø2.6)

# 풀리(축 방향 z 로 서서 뽑음: 뒷면이 바닥). 좌표 (x, y, zp), zp = 뒷면에서 앞으로
R_FP = RP_C - ROPE_D / 2         # 홈 바닥 16.75
R_PO = 20.5                      # 바깥 반지름(Ø41)
W_P = 8.0
GWP = 3.0                        # 풀리 홈 폭(끈 1.5 + 세그먼트 홈과 0.5 어긋나도 되게)
R_HUB = 6.5
R_WIN = 14.0
SPOKE_P = 3.0
ANCH_P = 0.0                     # 풀리 끈 구멍 각(창 한가운데)
A_R0 = -70.0                     # 레버 수평일 때 오른쪽 풀리 끈 구멍 자리(세계 각, 5시 반)
A_L0 = 180.0 - A_R0              # 왼쪽 풀리: 좌우 대칭 (250° = −110°)

# 앞뒤 높이 쌓기(뒤판 앞면 BF 에서 앞으로 d)
D_RING4 = 4.0
D_SEG0 = 4.5                     # 세그먼트 뒷면(뒤 고리 4 + 0.5 틈)
D_SEG1 = D_SEG0 + T_S            # 18.5 앞면
D_PL_L = 4.5                     # 왼쪽 풀리 뒷면
D_PL_R = 10.5                    # 오른쪽 풀리 뒷면(뒤 고리 4+4+2 + 0.5 틈)
D_LANE_A = D_SEG1 - LANE_A       # 14.5  = 오른쪽 풀리 홈 가운데 (10.5 + 4)
D_LANE_B = D_SEG1 - LANE_B       # 8.5   = 왼쪽 풀리 홈 가운데 (4.5 + 4)
D_BAR0 = D_SEG1 - BAR_T          # 12.5 레버 막대 뒷면
HANDLE_FRONT = 28.0              # 손잡이 꼬치가 막대 앞으로 나온 길이
HANDLE_LEN = 35
SK_BACK = K.BOARD_FRONT - K.BOARD_T                    # −21 꼬치 뒤 끝(뒤판 뒷면)
SK_LEN_P, SK_LEN_L, SK_LEN_R = 30, 25, 30

# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def teardrop(cx, cy, r):
    """위(+y)가 뾰족한 눈물 모양 구멍(옆으로 뚫는 구멍을 받침 없이 뽑게)"""
    k = r * math.sqrt(0.5)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


def radial_hole(ang, r0, r1, zc, rad):
    """판 평면 안에서 각 ang(도) 방향으로 r0 → r1 뚫는 눈물 구멍(뾰족한 끝이 +z, 가운데 높이 zc)"""
    a = ang * DEG
    t = (-math.sin(a), math.cos(a), 0.0)
    u = (math.cos(a), math.sin(a), 0.0)
    m = K.prism(teardrop(0.0, 0.0, rad), 0.0, r1 - r0)            # X→t, Y→z, Z→u
    rows = [[t[i], (0.0, 0.0, 1.0)[i], u[i]] for i in range(3)]
    return m.transform([[rows[i][0], rows[i][1], rows[i][2], (r0 * u[i] + (0, 0, zc)[i])] for i in range(3)])


def disc(x, y, r):
    return Point(x, y).buffer(r, 128)


# ═════════════════ 끈 경로의 기하(내접선) ═════════════════
_d = math.hypot(CR[0] - P[0], CR[1] - P[1])
_thc = math.atan2(CR[1] - P[1], CR[0] - P[0])
_beta = math.acos((RS_C + RP_C) / _d)
TS = (_thc - _beta) / DEG % 360.0      # 세그먼트에서 끈이 림을 떠나는 세계 각(왼쪽 아래, 243°)
TR = (TS + 180.0) % 360.0              # 풀리에 닿는 각(63°)
TAN_LEN = math.sqrt(_d * _d - (RS_C + RP_C) ** 2)


def psi_deg(phi):
    """레버가 phi(rad) 돌았을 때 풀리가 돈 각(도). 엇걸이라 반대 방향"""
    return -RATIO * phi / DEG


def cord_pts(side, phi, n=40, tail=True):
    """끈 가운데 선 (x, y, z). side=+1: 앞 홈 끈(오른쪽 풀리), −1: 뒤 홈 끈(왼쪽 풀리). 끝은 구멍 속 안쪽 끝까지"""
    if side < 0:
        return _cord_mirror(phi, n, tail)
    return _cord_pts_right(phi, n, tail, BF + D_LANE_A)


def _cord_pts_right(phi, n, tail, z):
    a0 = ANCH_S * DEG + phi
    ts = TS * DEG
    pts = []
    if tail:
        a = a0
        pts.append((P[0] + (R_SI - 1.0) * math.cos(a), P[1] + (R_SI - 1.0) * math.sin(a), z))   # 구멍 안쪽
    for i in range(n + 1):                                         # 세그먼트 림 위 호(반시계)
        a = a0 + (ts - a0) * i / n
        pts.append((P[0] + RS_C * math.cos(a), P[1] + RS_C * math.sin(a), z))
    tr = TR * DEG
    pts.append((CR[0] + RP_C * math.cos(tr), CR[1] + RP_C * math.sin(tr), z))            # 곧은 부분 끝
    al = (A_R0 + psi_deg(phi)) * DEG                                # 풀리 끈 구멍의 세계 각
    while al > tr:
        al -= 2 * math.pi
    for i in range(1, n + 1):                                      # 풀리 홈 위 호(시계)
        a = tr + (al - tr) * i / n
        pts.append((CR[0] + RP_C * math.cos(a), CR[1] + RP_C * math.sin(a), z))
    if tail:
        pts.append((CR[0] + (R_WIN - 1.0) * math.cos(al), CR[1] + (R_WIN - 1.0) * math.sin(al), z))
    return pts


def _cord_mirror(phi, n, tail):
    return [(2 * P[0] - x, y, BF + D_LANE_B) for x, y, _ in _cord_pts_right(-phi, n, tail, 0.0)]


def _dense(pts, step=1.5):
    out = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(math.dist(a, b) / step))
        out += [tuple(a[k] + (b[k] - a[k]) * i / n for k in range(3)) for i in range(n)]
    return out + [pts[-1]]


def poly_len(pts):
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


# ═════════════════ 세그먼트 ═════════════════
def _lower():
    return box(-R_SO - 2, -R_SO - 2, R_SO + 2, 0.0)


def seg_plan():
    """세그먼트(레버 + 반원 림 + 바퀴살 + 허브)를 앞에서 본 평면 모양(구멍 포함)"""
    rim = disc(0, 0, R_SO).difference(disc(0, 0, R_SI)).intersection(_lower())
    spokes = unary_union([LineString([(0, 0), ((R_SI + 1.5) * math.cos(a * DEG), (R_SI + 1.5) * math.sin(a * DEG))]).buffer(SPOKE_W / 2, cap_style=2)
                          for a in SPOKE_DEG])
    bar = unary_union([LineString([(-HANDLE_X, 0), (HANDLE_X, 0)]).buffer(BAR_W / 2, cap_style=2)] + [disc(sg * HANDLE_X, 0, BAR_END_R) for sg in (-1, 1)])
    g = unary_union([rim, spokes, bar, disc(0, 0, HUB_RS)])
    holes = unary_union([K.turn_hole()] + [K.fit_hole(sg * HANDLE_X, 0) for sg in (-1, 1)])
    return g.difference(holes)


def anch_angles():
    """세그먼트 끈 구멍의 각: (앞 홈 끈, 뒤 홈 끈)"""
    return ANCH_S, 180.0 - ANCH_S


@lru_cache(None)
def seg_build():
    """빌드 좌표(앞면 zf = 0 이 바닥, 받침점이 원점). 받침(서포트) 없이 앞면을 바닥에 놓고 뽑는다"""
    rim2d = disc(0, 0, R_SO).difference(disc(0, 0, R_SI)).intersection(_lower())
    m = K.prism(rim2d, 0.0, T_S)
    for lane in (LANE_A, LANE_B):                                  # 끈 홈 둘(U 홈)
        groove = disc(0, 0, R_SO + 1).difference(disc(0, 0, R_FS)).intersection(_lower())
        m = m - K.prism(groove, lane - GWS / 2, lane + GWS / 2)
    spokes = unary_union([LineString([(0, 0), ((R_SI + 1.5) * math.cos(a * DEG), (R_SI + 1.5) * math.sin(a * DEG))]).buffer(SPOKE_W / 2, cap_style=2)
                          for a in SPOKE_DEG])
    bar = unary_union([LineString([(-HANDLE_X, 0), (HANDLE_X, 0)]).buffer(BAR_W / 2, cap_style=2)] + [disc(sg * HANDLE_X, 0, BAR_END_R) for sg in (-1, 1)])
    m = m + K.prism(unary_union([spokes, bar]), 0.0, BAR_T) + K.prism(disc(0, 0, HUB_RS), 0.0, T_S)
    holes = K.prism(K.turn_hole(), -1.0, T_S + 1) + K.prism(K.fit_hole(-HANDLE_X, 0), -1.0, T_S + 1) + K.prism(K.fit_hole(HANDLE_X, 0), -1.0, T_S + 1)
    aa, ab = anch_angles()
    holes = holes + radial_hole(aa, R_SI - 1.5, R_FS + 1.0, LANE_A, HOLE_RAD) + radial_hole(ab, R_SI - 1.5, R_FS + 1.0, LANE_B, HOLE_RAD)
    return m - holes


def seg_print():
    """STL: 조립한 부품을 y 축으로 180° 돌려 앞면이 바닥(= 좌우가 뒤집힌 빌드 좌표를 다시 좌우로 뒤집음)"""
    return seg_build().mirror((1, 0, 0))


def seg_asm(phi=0.0):
    """조립 입체(모델 좌표). 레버가 phi(rad) 만큼 반시계로 돌아간 모습"""
    m = seg_build().mirror((0, 0, 1)).translate((0, 0, BF + D_SEG1))
    return m.rotate((0, 0, phi / DEG)).translate((P[0], P[1], 0))


# ═════════════════ 풀리 ═════════════════
@lru_cache(None)
def pulley_print():
    """뒷면이 바닥(zp = 0). 끈 구멍은 각 0°(창 한가운데)에서 옆으로 뚫린 눈물 구멍"""
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_P / 2, R_PO + 1, SPOKE_P / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    ring = disc(0, 0, R_WIN).difference(disc(0, 0, R_HUB))
    wins = ring.difference(spokes)
    m = K.prism(disc(0, 0, R_PO), 0.0, W_P)
    groove = disc(0, 0, R_PO + 1).difference(disc(0, 0, R_FP))
    m = m - K.prism(groove, W_P / 2 - GWP / 2, W_P / 2 + GWP / 2)
    m = m - K.prism(wins, -1.0, W_P + 1) - K.prism(K.turn_hole(), -1.0, W_P + 1)
    m = m - radial_hole(ANCH_P, R_WIN - 2.0, R_FP + 1.0, W_P / 2, HOLE_RAD)
    return m


def pulley_asm(center, back_d, rot_deg):
    return pulley_print().rotate((0, 0, rot_deg)).translate((center[0], center[1], BF + back_d))


def pulley_plan():
    spokes = unary_union([affinity.rotate(box(0, -SPOKE_P / 2, R_PO + 1, SPOKE_P / 2), a, (0, 0)) for a in (30, 90, 150, 210, 270, 330)])
    wins = disc(0, 0, R_WIN).difference(disc(0, 0, R_HUB)).difference(spokes)
    return disc(0, 0, R_PO).difference(wins).difference(K.turn_hole())


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="006-segment.stl", label="반원 세그먼트 + 레버(한 몸)", count=1, make=seg_print,
         pose="막대·바퀴살이 있는 앞쪽 면을 바닥에 놓고 뽑아요. 받침 필요 없음(끈 구멍은 눈물 모양)"),
    dict(file="006-pulley.stl", label="아래 풀리", count=2, make=pulley_print,
         pose="뒷면(구멍이 뚫린 쪽 반대)을 바닥에 놓고 서서 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_LEN_P, count=1, use="레버 받침점 축(세그먼트가 이 둘레를 돌아요)", at=[HOLE_P]),
    dict(len=SK_LEN_L, count=1, use="왼쪽 풀리 축", at=[HOLE_L]),
    dict(len=SK_LEN_R, count=1, use="오른쪽 풀리 축", at=[HOLE_R]),
    dict(len=HANDLE_LEN, count=2, use="레버 손잡이(레버 양 끝 구멍에 꽂아요)", at=["레버 끝"]),
]
RINGS = {2: 4, 4: 4}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 가늘고 미끄러운 나일론 끈은 피해요)", "25 cm 2줄")]

GUIDE = dict(
    principle="레버에 붙은 반원 세그먼트가 받침점 둘레로 오가요. 세그먼트에서 내려온 끈 두 줄이 가운데에서 X 자로 엇갈려 아래 두 풀리를 감아요. "
              "레버를 한쪽으로 기울이면 끈이 풀리를 당겨 두 풀리가 같은 방향으로, 레버와는 반대 방향으로 돌아요. 세그먼트 림이 풀리보다 1.8배 커서, 풀리는 레버보다 1.8배 더 많이 돌아요. "
              "레버가 ±29° 오가면 풀리는 ±52° 오가요. 끈 끝은 구멍에 매 두어서 헛돌지 않아요.",
    steps=[
        f"꼬치를 {SK_LEN_P} mm 2개, {SK_LEN_L} mm 1개, {HANDLE_LEN} mm 2개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"레버 받침점 축이에요. 뒤판 뒤에서 {HOLE_P} 구멍에 {SK_LEN_P} mm 꼬치를 끼워 끝이 뒤판 뒷면과 같게 해요. 4 mm 고리 1개를 뒤판 앞면까지 밀어 넣어요. "
        "세그먼트(레버)의 둥근 림이 아래로 오게 꼬치에 끼우고, 꼬치 끝에 2 mm 고리 1개를 밀어 넣어요.",
        f"왼쪽 풀리 축이에요. {HOLE_L} 구멍에 {SK_LEN_L} mm 꼬치를 끼우고 4 mm 고리 1개를 밀어 넣어요. 풀리를 꼬치에 끼우고 2 mm 고리 1개로 막아요. "
        f"오른쪽 풀리는 {HOLE_R} 구멍에 {SK_LEN_R} mm 꼬치, 4 mm 고리 2개와 2 mm 고리 1개를 뒤에 차례로 넣고, 풀리를 끼운 뒤 2 mm 고리 1개로 막아요(오른쪽 풀리가 6 mm 더 앞에 와요).",
        f"레버 양 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 끼워 손잡이를 세워요(앞으로 {HANDLE_FRONT:g} mm).",
        "레버를 수평으로 놓아요. 끈 1(25 cm)의 한쪽 끝을 세그먼트 왼쪽 아래의 앞쪽 구멍(림의 바깥에서 안쪽으로)에 꿰어 림 안쪽에서 매듭지어요. "
        "끈을 앞쪽 홈에 따라 림을 타고 내려, 오른쪽으로 곧게 풀리에 이어요. 오른쪽 풀리의 홈을 시계 방향으로 한 바퀴 반쯤 돌려, 풀리 구멍(5시 반 방향)에 꿰어요. 끈을 팽팽하게 당겨 창 안쪽에서 매듭지어요.",
        "두 번째 끈도 같은 방법으로 좌우만 바꾸어요. 세그먼트 오른쪽 아래의 뒤쪽 구멍에서 시작해 뒤쪽 홈을 타고, 왼쪽 풀리의 구멍(6시 반 방향)에 매요. 두 끈이 가운데에서 X 로 엇갈려도 서로 닿지 않아요(앞 홈과 뒤 홈).",
        "레버 손잡이를 좌우로 천천히 오가게 해 봐요. 레버가 한쪽으로 기울면 두 풀리는 같은 쪽으로, 레버와는 반대쪽으로 돌아요. 30° 넘게 기울이지 않아요(끈이 팽팽해져 더 가지 않아요). 끈이 느슨하면 매듭을 다시 매요.",
    ],
    ask=[
        "레버가 시계 방향으로 기울면 두 풀리는 어느 쪽으로 돌아요? 끈이 엇걸리지 않고 곧게 내려오면 풀리는 어느 쪽으로 돌까요?",
        "레버가 20° 기울면 풀리는 몇 도 돌까요? 세그먼트를 더 크게 하거나 풀리를 더 작게 하면 풀리는 더 많이 돌까요, 적게 돌까요?",
    ],
    simplify=[
        f"받침점을 모델의 (0, 125) 에서 {HOLE_P}(0, 120) 로 5.0 mm 내렸어요. 풀리는 (±52.5, 42.5) 에서 {HOLE_L}·{HOLE_R}(±50, 40) 로 3.5 mm 옮겼어요. 세그먼트와 풀리 크기는 모델 그대로(림 63 mm, 풀리 35 mm)라 각도비 1 : 1.8 이 같아요.",
        "원본은 끈 한 줄이 두 풀리의 아랫가닥으로 이어져 있어요. 출력판에서는 끈이 미끄러지지 않게, 끈 둘로 나누어 세그먼트와 풀리의 구멍에 각각 매었어요. 두 풀리가 같은 방향으로 같은 각만큼 도는 것은 그대로예요(아랫가닥은 없어요).",
        "끈 둘이 가운데에서 엇갈려도 닿지 않게 앞 홈 끈과 뒤 홈 끈의 높이를 6 mm 다르게 했어요(3D 모델은 약 2.75 mm). 그래서 오른쪽 풀리를 6 mm 앞으로 내었어요.",
        "세그먼트 바퀴살은 5개에서 3개로 줄였어요(끈 매듭 자리를 넓히려고). 림 바깥 홈은 끈 둘이 앉는 U 홈 둘이에요. 레버 끝 공 대신 꼬치 손잡이를 꽂아요(앞쪽 손잡이).",
        "끈이 구멍에 매여 있으니 레버를 ±29° 보다 훨씬 더 기울이면 끈이 끊기거나 매듭이 풀려요. 모델처럼 ±29° 안에서만 써요.",
    ],
    note="세그먼트는 막대 쪽 앞면을 바닥에 놓고 뽑아요. 풀리는 뒷면을 바닥에 놓고 서서 뽑아요. 끈 구멍은 위가 뾰족한 눈물 모양이라 받침이 필요 없어요. "
         "채움은 20% 이상, 벽은 3겹 이상으로 해요. 꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요.",
)


# ═════════════════ 그림 ═════════════════
def seg_front(phi=0.0):
    return affinity.translate(affinity.rotate(seg_plan(), phi / DEG, origin=(0, 0)), P[0], P[1])


def pul_front(center, rot_deg=0.0):
    g = pulley_plan()
    return affinity.translate(affinity.rotate(g, rot_deg, origin=(0, 0)), center[0], center[1])


def cord2d(side, phi):
    return [(x, y) for x, y, _ in cord_pts(side, phi, tail=False)]


C_A, C_B = "#8b5a2b", "#0f6b8f"


def draw_assembly():
    f = K.Fig(1020, 760)
    f.at(345, 700, 3.3)
    f.text(20, 26, "006 반원 세그먼트로 왕복 회전 — 뒤판 앞에서 본 모습(레버가 수평일 때)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 앞 홈 끈(오른쪽 풀리로), 파란 선 = 뒤 홈 끈(왼쪽 풀리로), 파란 이름 = 꼬치를 꽂는 구멍", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("B", "S"), rows=(1, 15))
    # 풀리 · 세그먼트
    for c, a0 in ((CL, A_L0), (CR, A_R0)):
        f.printed(pul_front(c, a0))
        f.path(Point(*c).buffer(RP_C, 96), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    f.printed(seg_front(0.0))
    f.path(Point(*P).buffer(RS_C, 96).intersection(box(-60, P[1] - 40, 60, P[1])), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    # 끈
    f.polyline(cord2d(1, 0.0), C_A, 2.4)
    f.polyline(cord2d(-1, 0.0), C_B, 2.4)
    # 고리·꼬치 끝
    for c in (P, CL, CR):
        f.path(Point(*c).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
    for h, dy in ((HOLE_P, 7.0), (HOLE_L, -8.2), (HOLE_R, -8.2)):
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=dy)
    for sg in (-1, 1):                                              # 손잡이 꼬치 끝(앞에서 보면 원)
        f.path(Point(P[0] + sg * HANDLE_X, P[1]).buffer(K.SKEWER_D / 2, 32), "#c8a165", "#6b4f2a", 1.0)
    # 움직임
    f.arc_arrow(P[0], P[1] + 6, 22, 150, 110)
    f.arc_arrow(P[0], P[1] + 6, 22, 30, 70)
    f.text(P[0], P[1] + 40, "레버가 오가요(±29°)", "s")
    for c in (CL, CR):
        f.arc_arrow(c[0], c[1], R_PO + 3.5, 120, 60)
        f.arc_arrow(c[0], c[1], R_PO + 3.5, 60, 120)
    # 이름표
    f.label(P[0] + HANDLE_X + 3, P[1] + 4, 66, 150, "레버 + 손잡이 꼬치", anchor="start")
    f.label(-RS_C * 0.7, P[1] - RS_C * 0.7, -88, 88, "반원 세그먼트", anchor="start")
    f.label(CR[0] + R_PO * 0.7, CR[1] + R_PO * 0.7, 62, 64, "오른쪽 풀리", anchor="start")
    f.label(CL[0] - R_PO * 0.7, CL[1] + R_PO * 0.7, -88, 64, "왼쪽 풀리", anchor="start")
    f.label(4, 77, -22, 25, "끈이 X 로 엇갈려요", anchor="start")
    f.text(-18, 16.5, "(높이가 달라 안 닿아요)", "s", "start")
    # 범례(오른쪽)
    x0, y = 725, 90
    for ln in ["꼬치 자르기", f"{SK_LEN_P} mm × 2 ({HOLE_P}, {HOLE_R})", f"{SK_LEN_L} mm × 1 ({HOLE_L})", f"{HANDLE_LEN} mm × 2 (손잡이)",
               "", "고리", "4 mm × 4, 2 mm × 4", "", "끈", "25 cm 2줄 (지름 1.5 mm 면실)", "",
               "레버가 한쪽으로 기울면", "두 풀리가 같은 방향, 레버와는", "반대 방향으로 돌아요(1 : 1.8)."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 높이 쌓기(옆에서 본 모습): 가로 = 앞뒤, 뒤판 앞면 = 0
    f.text(725, 380, "옆에서 본 쌓기(왼쪽이 뒤판, 가로 = 앞으로 mm)", "t", "start", px=True)
    kx = 6.0
    x_b = 745
    rows = [
        ("받침점 K11", [(0, 4, "고리4", "ring"), (4, 0.5, "", "gap"), (D_SEG0, T_S, "세그먼트", "new"), (D_SEG1, 0.5, "", "gap"), (D_SEG1 + 0.5, 2, "고리2", "ring")]),
        ("왼쪽 풀리 F3", [(0, 4, "고리4", "ring"), (4, 0.5, "", "gap"), (D_PL_L, W_P, "풀리", "new"), (D_PL_L + W_P, 0.5, "", "gap"), (D_PL_L + W_P + 0.5, 2, "고리2", "ring")]),
        ("오른쪽 풀리 P3", [(0, 4, "4", "ring"), (4, 4, "4", "ring"), (8, 2, "2", "ring"), (10, 0.5, "", "gap"), (D_PL_R, W_P, "풀리", "new"), (D_PL_R + W_P, 0.5, "", "gap"), (D_PL_R + W_P + 0.5, 2, "고리2", "ring")]),
    ]
    cols = {"ring": ("#dbe3ec", "#64748b"), "new": ("#f59e0b", "#b45309"), "gap": (None, None)}
    yy = 420
    for name, segs in rows:
        f.raw(f'<text x="{x_b - 12}" y="{yy - 14}" font-size="11" fill="#334155">{name}</text>')
        f.raw(f'<rect x="{x_b - 6}" y="{yy - 2.5}" width="{(D_SEG1 + 3) * kx + 12}" height="5" fill="#d9b47a" stroke="#6b4f2a" stroke-width="0.7"/>')
        for d0, t, lab, kind in segs:
            fill, line = cols[kind]
            if fill:
                f.raw(f'<rect x="{x_b + d0 * kx:.1f}" y="{yy - 11}" width="{t * kx:.1f}" height="22" fill="{fill}" stroke="{line}" stroke-width="0.8"/>')
            if lab:
                f.raw(f'<text x="{x_b + (d0 + t / 2) * kx:.1f}" y="{yy + 24:.1f}" text-anchor="middle" font-size="9" fill="#334155">{lab}</text>')
        for d, c in ((D_LANE_A if "오른" in name or "받침" in name else D_LANE_B, C_A if ("오른" in name or "받침" in name) else C_B),):
            f.raw(f'<line x1="{x_b + d * kx:.1f}" y1="{yy - 16}" x2="{x_b + d * kx:.1f}" y2="{yy + 14}" stroke="{c}" stroke-width="1.6" stroke-dasharray="3 2"/>')
        yy += 80
    f.text(725, yy + 10, "점선 = 끈이 지나는 높이. 앞 홈 끈은 앞에서 14.5 mm,", "s", "start", px=True)
    f.text(725, yy + 28, "뒤 홈 끈은 8.5 mm 라 엇갈려도 6 mm 떨어져요.", "s", "start", px=True)
    return f.save("006-assembly.svg", "006 반원 세그먼트로 왕복 회전 조립")


def draw_parts():
    f = K.Fig(1020, 900)
    f.text(20, 26, "006 반원 세그먼트로 왕복 회전 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 세그먼트 앞모습(받침점 = 원점) ──
    f.at(380, 200, 4.4)
    title(380, 62, "반원 세그먼트 + 레버 (앞에서 본 모습) 1개")
    f.printed(seg_plan())
    f.path(Point(0, 0).buffer(RS_C, 96).intersection(box(-60, -40, 60, 0)), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    aa, ab = anch_angles()
    for ang, lab, dx in ((aa, "끈 구멍(앞 홈)", -10), (ab, "끈 구멍(뒤 홈)", 10)):
        x, y = (R_FS + 1) * math.cos(ang * DEG), (R_FS + 1) * math.sin(ang * DEG)
        f.path(Point(x, y).buffer(1.3, 16), "#ffffff", "#9a3412", 1.0)
    f.label((R_SI + 3) * math.cos(aa * DEG), (R_SI + 3) * math.sin(aa * DEG), -56, -28, "끈 구멍(앞 홈 끈)", anchor="end")
    f.label((R_SI + 3) * math.cos(ab * DEG), (R_SI + 3) * math.sin(ab * DEG), 56, -28, "끈 구멍(뒤 홈 끈)", anchor="start")
    f.dimension(-LEV_HALF, 15, LEV_HALF, 15, f"레버 {2 * LEV_HALF:g}", off=(0, -4))
    f.dimension(-RS_C - 3.5, -R_SO - 4, RS_C + 3.5, -R_SO - 4, f"림 바깥 Ø{2 * R_SO:g}, 홈 Ø{2 * RS_C:g}", off=(0, 12))
    f.label(0, 0, -22, 27, f"받침점 구멍 Ø{K.TURN_D:g}", anchor="end")
    f.label(HANDLE_X, 0, 40, 27, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.label(R_SI * math.cos(270 * DEG), R_SI * math.sin(270 * DEG), 12, -22, "바퀴살 3개(폭 3)", anchor="start")
    # ── 림 단면 ──
    f.at(780, 235, 14.0)
    title(780, 70, "림 단면(홈 둘, 가로 = 앞뒤)")
    r0, r1 = R_SI, R_SO
    sec = box(0, 0, T_S, r1 - r0)                      # x = zf(앞 → 뒤), y = 반지름 − R_SI
    for lane in (LANE_A, LANE_B):
        sec = sec.difference(box(lane - GWS / 2, R_FS - r0, lane + GWS / 2, r1 - r0 + 1))
    f.printed(sec)
    f.dimension(0, -0.6, T_S, -0.6, f"{T_S:g}", off=(0, 12))
    f.dimension(-0.7, 0, -0.7, r1 - r0, f"{r1 - r0:.1f}", off=(-18, 4))
    f.text(LANE_A, r1 - r0 + 0.7, "앞 홈", "s")
    f.text(LANE_B, r1 - r0 + 0.7, "뒤 홈", "s")
    f.text(LANE_A, -1.9, f"홈 폭 {GWS:g}", "s")
    f.text(T_S / 2, (R_FS - r0) / 2 - 0.1, "홈 사이 날", "s")
    f.text(1.0, r1 - r0 + 2.3, "앞(바닥)", "s", "start")
    # ── 풀리 앞모습 ──
    f.at(190, 560, 4.2)
    title(190, 435, "아래 풀리 앞모습 2개(같은 모양)")
    f.printed(pulley_plan())
    f.path(Point(0, 0).buffer(RP_C, 96), "none", "#c2410c", 0.7, 1.0, dash="2 2")
    f.path(Point(R_WIN - 1, 0).buffer(HOLE_RAD, 16), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_PO, -R_PO - 4.5, R_PO, -R_PO - 4.5, f"Ø{2 * R_PO:g}", off=(0, 12))
    f.label(R_HUB * 0.7, -R_HUB * 0.7, 26, -34, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="start")
    f.label(R_WIN - 1, 0, 28, 8, "끈 구멍(옆으로 뚫린 눈물 모양)", anchor="start")
    # ── 풀리 단면 ──
    f.at(660, 560, 7.5)
    title(660, 435, "풀리 옆모습(뒷면이 아래, 가운데를 자름)")
    side = box(-R_PO, 0, R_PO, W_P)
    for sg in (-1, 1):
        side = side.difference(box(min(sg * R_FP, sg * (R_PO + 1)), W_P / 2 - GWP / 2, max(sg * R_FP, sg * (R_PO + 1)), W_P / 2 + GWP / 2))
    f.printed(side)
    f.dimension(-R_PO, -0.8, R_PO, -0.8, f"Ø{2 * R_PO:g}", off=(0, 12))
    f.dimension(R_PO + 1.2, 0, R_PO + 1.2, W_P, f"{W_P:g}", off=(14, 4))
    f.text(0, W_P + 1.6, f"홈 바닥 Ø{2 * R_FP:g}, 홈 폭 {GWP:g}, 날 {(W_P - GWP) / 2:g}", "s")
    # ── 표 ──
    y = 740
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_LEN_P} mm × 2개  {HOLE_P}(레버 받침점), {HOLE_R}(오른쪽 풀리)", f"{SK_LEN_L} mm × 1개  {HOLE_L}(왼쪽 풀리)",
               f"{HANDLE_LEN} mm × 2개  손잡이(레버 양 끝)", "자른 끝은 사포로 다듬어요", "멈춤 고리(공용): 4 mm × 4개, 2 mm × 4개"]),
        (560, ["사서 쓰는 것", "끈: 지름 1.5 mm 안팎 면실 끈 25 cm 2줄", "", "뽑을 부품", "세그먼트 + 레버 1(앞면을 바닥에)", "풀리 2(뒷면을 바닥에, 같은 모양)"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("006-parts.svg", "006 반원 세그먼트로 왕복 회전 부품")


def draw_steps():
    ring_g = lambda c: Point(*c).buffer(K.RING_OD / 2, 48)
    seg_g = seg_front(0.0)
    pl_l, pl_r = pul_front(CL, A_L0), pul_front(CR, A_R0)
    handles = [Point(P[0] + sg * HANDLE_X, P[1]).buffer(K.SKEWER_D / 2 + 0.4, 24) for sg in (-1, 1)]
    cord_a = LineString(cord2d(1, 0.0)).buffer(0.9)
    cord_b = LineString(cord2d(-1, 0.0)).buffer(0.9)
    base = box(-77, 5.5, 77, K.BASE_TOP)
    steps = [
        dict(cap=f"{HOLE_P} 구멍에 {SK_LEN_P} mm 꼬치를 꽂고, 4 mm 고리를 뒤판까지 밀어 넣어요.", new=[ring_g(P)], old=[base], sk=[HOLE_P],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리4", 4, "ring")]),
        dict(cap="림이 아래로 오게 세그먼트를 끼우고, 꼬치 끝에 2 mm 고리를 끼워요. 고리와 0.5 mm 띄워요.", new=[seg_g], old=[base, ring_g(P)], sk_old=[HOLE_P],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리4", 4, "ring"), ("", 0.5, "gap"), ("세그먼트", T_S, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"{HOLE_L} 에 {SK_LEN_L} mm 꼬치, 4 mm 고리, 풀리, 2 mm 고리를 차례로 끼워요. 풀리 구멍은 6시 반 방향.", new=[pl_l, ring_g(CL)],
             old=[base, seg_g], sk=[HOLE_L], sk_old=[HOLE_P],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리4", 4, "ring"), ("", 0.5, "gap"), ("풀리", W_P, "new"), ("", 0.5, "gap"), ("고리2", 2, "ring")]),
        dict(cap=f"{HOLE_R} 에 {SK_LEN_R} mm 꼬치, 4 mm 고리 2개와 2 mm 고리 1개, 풀리, 2 mm 고리를 끼워요. 풀리 구멍은 5시 반 방향. 왼쪽보다 6 mm 앞이에요.",
             new=[pl_r, ring_g(CR)], old=[base, seg_g, pl_l], sk=[HOLE_R], sk_old=[HOLE_P, HOLE_L],
             stack=[("뒤판", K.BOARD_T, "board"), ("4", 4, "ring"), ("4", 4, "ring"), ("2", 2, "ring"), ("", 0.5, "gap"), ("풀리", W_P, "new"), ("", 0.5, "gap"), ("2", 2, "ring")]),
        dict(cap=f"레버 양 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 꽂아 손잡이를 세워요(앞으로 {HANDLE_FRONT:g} mm).", new=handles, old=[base, seg_g, pl_l, pl_r],
             sk_old=[HOLE_P, HOLE_L, HOLE_R]),
        dict(cap="끈 1: 세그먼트 왼쪽 아래 앞 구멍에 매고, 앞 홈을 타고 내려 오른쪽 풀리를 시계 방향으로 감아 풀리 구멍에 매요.", new=[cord_a],
             old=[base, seg_g, pl_l, pl_r] + handles, sk_old=[HOLE_P, HOLE_L, HOLE_R]),
        dict(cap="끈 2: 좌우를 바꿔요. 세그먼트 오른쪽 아래 뒤 구멍에서 뒤 홈을 타고 내려 왼쪽 풀리에 매요. 가운데에서 X 로 엇갈려요.", new=[cord_b],
             old=[base, seg_g, pl_l, pl_r, cord_a] + handles, sk_old=[HOLE_P, HOLE_L, HOLE_R]),
        dict(cap="손잡이를 좌우로 천천히 오가게 해요. 레버와 반대로 두 풀리가 같이 돌아요.", old=[base, seg_g, pl_l, pl_r, cord_a, cord_b] + handles,
             sk_old=[HOLE_P, HOLE_L, HOLE_R], spin=[(P[0], P[1] + 6, 22, 150, 110), (P[0], P[1] + 6, 22, 30, 70)]),
    ]
    return K.step_sheet("006-steps.svg", "006 반원 세그먼트로 왕복 회전 — 만드는 순서", steps,
                        cols=("B", "S"), rows=(1, 15), turn=0, per_row=4, pw=262,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _tube(pts, r=0.7):
    m = None
    spheres = [mf.Manifold.sphere(r, 12).translate(p) for p in pts]
    for a, b in zip(spheres, spheres[1:]):
        h = mf.Manifold.batch_hull([a, b])
        m = h if m is None else m + h
    return m


def _statics():
    stat = dict(board=mf.Manifold.cube((230, 170, K.BOARD_T)).translate((-115, 3, SK_BACK)),
                base=mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -48)))
    sk, rg = [], []
    for name, ln in ((HOLE_P, SK_LEN_P), (HOLE_L, SK_LEN_L), (HOLE_R, SK_LEN_R)):
        x, y = K.hole(name)
        sk.append(mf.Manifold.cylinder(ln, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((x, y, SK_BACK)))
    ring = lambda c, d0, t: mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48).translate((c[0], c[1], BF + d0))
    rg += [ring(P, 0, 4), ring(P, D_SEG1 + 0.5, 2), ring(CL, 0, 4), ring(CL, D_PL_L + W_P + 0.5, 2),
           ring(CR, 0, 4), ring(CR, 4, 4), ring(CR, 8, 2), ring(CR, D_PL_R + W_P + 0.5, 2)]
    return stat, sk, rg


def _handles(phi):
    out = []
    for sg in (-1, 1):
        c = mf.Manifold.cylinder(HANDLE_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((sg * HANDLE_X, 0, BF + D_BAR0 - 1.0))
        out.append(c.rotate((0, 0, phi / DEG)).translate((P[0], P[1], 0)))
    return out


def check():
    rows = []
    phis = [AMP * (i - 5) / 5 for i in range(11)]
    # 1. 레버 → 풀리 각, 각도비(모델·설계표)
    ratio_model = 0.63 / 0.35
    psi_max = abs(psi_deg(AMP))
    ok = abs(RATIO - ratio_model) < 1e-9 and abs(psi_max - AMP * ratio_model / DEG) < 1e-6 and psi_deg(AMP) < 0
    rows.append(K.row("레버 각 → 풀리 각(모델·설계표)", ok,
                      f"레버 ±{AMP / DEG:.1f}°(0.5 rad) → 두 풀리 ±{psi_max:.1f}° 반대 방향, 각도비 1 : {RATIO:.2f}(모델 RB 0.63 / RP 0.35). 두 풀리는 같은 방향·같은 각"))
    # 2. 축 자리
    pts = [(HOLE_P, P), (HOLE_L, CL), (HOLE_R, CR)]
    on = all(K.name_of(*xy) == nm and K.hole(nm) == xy for nm, xy in pts)
    mv = [math.hypot(a[0] - b[0], a[1] - b[1]) for a, b in ((P, MODEL_P), (CL, MODEL_CL), (CR, MODEL_CR))]
    rows.append(K.row("축 자리가 뒤판 구멍 위", on, f"{HOLE_P}{P}·{HOLE_L}{CL}·{HOLE_R}{CR}. 모델에서 옮긴 거리 {mv[0]:.1f}·{mv[1]:.1f}·{mv[2]:.1f} mm"))
    # 3. 끈이 호 위에 있다: 림을 떠나는 자리·풀리에 닿는 자리, 구멍과의 순서
    seg_min, seg_max, pl_min, pl_max, tin_min = 1e9, -1e9, 1e9, -1e9, 1e9
    for ph in phis:
        a0 = ANCH_S + ph / DEG                                      # 세그먼트 구멍의 세계 각
        seg_arc = TS - a0                                          # 림 위 끈 호(도)
        seg_min, seg_max = min(seg_min, seg_arc), max(seg_max, seg_arc)
        al = A_R0 + psi_deg(ph)
        pl_arc = (TR - al) % 360.0 if (TR - al) % 360.0 > 0 else 360.0
        pl_min, pl_max = min(pl_min, pl_arc), max(pl_max, pl_arc)
        tin_min = min(tin_min, TS - ph / DEG - 180.0)              # 림 앞 끝(180°)보다 안쪽
    ok = seg_min >= 8.0 and pl_min >= 60.0 and pl_max <= 270.0 and 180.0 < TS - AMP / DEG - 0 and TS + AMP / DEG < 360.0
    rows.append(K.row("끈이 호 위에 있음(±29° 전 구간)", ok,
                      f"림에서 끈 호 {seg_min:.0f}~{seg_max:.0f}° (구멍 → 떠나는 자리 {TS:.0f}° 세계 각), 풀리에서 끈 호 {pl_min:.0f}~{pl_max:.0f}° (풀리에 닿는 자리 {TR:.0f}°). "
                      f"구멍이 떠나는 자리를 넘지 않고 림 반원(180~360°) 안이에요"))
    # 4. 끈 길이가 일정(안 늘어나고 안 느슨해짐)
    lens = [(poly_len(cord_pts(1, ph, 60)), poly_len(cord_pts(-1, ph, 60))) for ph in phis]
    spread = max(max(a for a, _ in lens) - min(a for a, _ in lens), max(b for _, b in lens) - min(b for _, b in lens))
    L1 = lens[5][0]
    rows.append(K.row("끈 길이가 일정", spread < 0.3, f"레버 ±29° 11자세에서 끈 길이 변화 {spread:.3f} mm(곧은 부분 {TAN_LEN:.0f} mm, 구멍까지 {L1:.0f} mm)"))
    rows.append(K.row("끈 길이", L1 + 90 <= 250, f"{L1:.0f} + 매듭·꿰는 여유 90 = {L1 + 90:.0f} mm → 25 cm 2줄을 사요"))
    # 5. 두 끈의 높이 차
    dz = abs(D_LANE_A - D_LANE_B)
    mind = 1e9
    for ph in (-AMP, 0.0, AMP):
        pa, pb = _dense(cord_pts(1, ph, 30, tail=False)), _dense(cord_pts(-1, ph, 30, tail=False))
        for a in pa:
            for b in pb:
                mind = min(mind, math.dist(a, b))
    rows.append(K.row("엇걸린 두 끈이 안 닿음", dz - ROPE_D >= 3.0 and mind >= ROPE_D + 3.0,
                      f"앞 홈 끈 {D_LANE_A:.1f}, 뒤 홈 끈 {D_LANE_B:.1f} (높이 차 {dz:.1f} mm), 끈 가운데 선 사이 가장 가까운 거리 {mind:.1f} mm ≥ 끈 {ROPE_D} + 3"))
    # 6. 홈이 풀리·세그먼트 끈을 담는다 / 높이가 풀리 홈과 맞음
    pa = abs((BF + D_PL_R + W_P / 2) - (BF + D_LANE_A))
    pb = abs((BF + D_PL_L + W_P / 2) - (BF + D_LANE_B))
    ok = pa < 0.01 and pb < 0.01 and GWS >= ROPE_D + 0.8 and GWP >= ROPE_D + 1.4 and (R_SO - R_FS) >= ROPE_D and (R_PO - R_FP) >= ROPE_D
    rows.append(K.row("홈 높이·크기가 끈과 맞음", ok,
                      f"끈 가운데 선 {pa:.2f}·{pb:.2f} mm 어긋남(풀리 홈 가운데 {D_PL_R + W_P / 2:g}·{D_PL_L + W_P / 2:g}), 홈 폭 세그먼트 {GWS:g}·풀리 {GWP:g}, 홈 깊이 {R_SO - R_FS:.2f}·{R_PO - R_FP:.2f} ≥ 끈 {ROPE_D}"))
    # 7. 겹침 검사
    stat, sk, rg = _statics()
    stat_all = list(stat.items()) + [(f"꼬치{i}", s) for i, s in enumerate(sk)] + [(f"고리{i}", r) for i, r in enumerate(rg)]
    worst, where = 0.0, ""
    worst_c, where_c = 0.0, ""
    for ph in phis:
        mov = dict(세그먼트=seg_asm(ph), 왼쪽풀리=pulley_asm(CL, D_PL_L, A_L0 + psi_deg(ph)), 오른쪽풀리=pulley_asm(CR, D_PL_R, A_R0 + psi_deg(ph)))
        for i, h in enumerate(_handles(ph)):
            mov[f"손잡이{i}"] = h
        names = list(mov)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if a.startswith("손잡이") and b == "세그먼트":
                    continue
                v = vol(mov[a] ^ mov[b])
                if v > worst:
                    worst, where = v, f"{a}↔{b} φ={ph / DEG:.0f}°"
            for b, mb in stat_all:
                v = vol(mov[a] ^ mb)
                if v > worst:
                    worst, where = v, f"{a}↔{b} φ={ph / DEG:.0f}°"
        cords = dict(끈앞=_tube(cord_pts(1, ph, 24)), 끈뒤=_tube(cord_pts(-1, ph, 24)))
        for cn, cm in cords.items():
            for a in ("세그먼트", "왼쪽풀리", "오른쪽풀리"):
                v = vol(cm ^ mov[a])
                if v > worst_c:
                    worst_c, where_c = v, f"{cn}↔{a} φ={ph / DEG:.0f}°"
            for b, mb in stat_all:
                v = vol(cm ^ mb)
                if v > worst_c:
                    worst_c, where_c = v, f"{cn}↔{b} φ={ph / DEG:.0f}°"
        v = vol(cords["끈앞"] ^ cords["끈뒤"])
        if v > worst_c:
            worst_c, where_c = v, f"끈앞↔끈뒤 φ={ph / DEG:.0f}°"
    rows.append(K.row("부품 겹침 0 (레버 ±29° 11자세)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    rows.append(K.row("끈이 홈·구멍 안에 있음(부품과 안 겹침)", worst_c < 1.5, f"끈(지름 {ROPE_D}) 과 부품의 가장 큰 겹침 {worst_c:.3f} mm³ {where_c}".rstrip()))
    # 8. 손잡이: 앞쪽, 손이 닿음
    free = True
    free_txt = ""
    for ph in (-AMP, 0.0, AMP):
        for sg in (-1, 1):
            cx = P[0] + sg * (HANDLE_X * math.cos(ph))
            cy = P[1] + sg * (HANDLE_X * math.sin(ph))
            disc_ = mf.Manifold.cylinder(HANDLE_FRONT, 12.0, 12.0, 32).translate((cx, cy, BF + D_SEG1))
            for nm, other in (("세그먼트", seg_asm(ph)), ("왼쪽풀리", pulley_asm(CL, D_PL_L, A_L0)), ("오른쪽풀리", pulley_asm(CR, D_PL_R, A_R0))):
                if vol(disc_ ^ other) > 0.5:
                    free = False
                    free_txt = nm
    tipz = BF + D_BAR0 - 1.0 + HANDLE_LEN
    front_all = max(BF + D_SEG1 + 2.5, BF + D_PL_R + W_P + 0.5 + 2)
    rows.append(K.row("레버 손잡이가 맨 앞·손이 닿음", free and HANDLE_FRONT >= 25 and tipz - front_all >= 20,
                      f"손잡이 꼬치 앞으로 {HANDLE_FRONT:g} mm(레버 막대 앞면 {BF + D_SEG1:g} → 끝 {tipz:g}), 가장 앞 다른 부품({front_all:g})보다 {tipz - front_all:.1f} mm 앞, 손잡이 둘레 반지름 12 mm 에 부품 없음 {free_txt}"))
    # 9. 레버 끝 높이(뒤판 안)
    top = P[1] + LEV_HALF * math.sin(AMP) + BAR_END_R
    rows.append(K.row("레버 끝이 뒤판 안", top <= K.BOARD_Y[1] - 3.0 and P[1] - LEV_HALF * math.sin(AMP) - BAR_END_R > K.BASE_TOP,
                      f"레버 끝 가장 높은 곳 y = {top:.1f} (뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 10. 살 두께
    sp = seg_plan()
    pl = pulley_plan()
    wsp = K.min_wall(sp)
    wpl = K.min_wall(pl)
    walls = dict(림_안쪽=R_FS - R_SI, 림_앞날=LANE_A - GWS / 2, 림_뒤날=T_S - LANE_B - GWS / 2, 림_홈사이=LANE_B - LANE_A - GWS,
                 구멍_앞=LANE_A - HOLE_RAD, 구멍_뒤=T_S - (LANE_B + HOLE_RAD * math.sqrt(2)), 바퀴살=SPOKE_W, 막대=BAR_W,
                 손잡이구멍둘레=BAR_END_R - K.FIT_D / 2, 허브=HUB_RS - K.TURN_D / 2,
                 풀리_바퀴테=R_FP - R_WIN, 풀리_날=(W_P - GWP) / 2, 풀리_허브=R_HUB - K.TURN_D / 2, 풀리_바퀴살=SPOKE_P,
                 풀리_구멍위=W_P / 2 - HOLE_RAD, 풀리_구멍위끝=W_P / 2 - HOLE_RAD * math.sqrt(2))
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and (wsp is None or wsp >= 2.0) and (wpl is None or wpl >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 평면 구멍 사이 세그먼트 {wsp:.1f}·풀리 {wpl:.1f}"))
    # 11. 끈 매듭 자리
    arc_free = []
    r_in = R_SI - 1.5
    bar_half = math.degrees(math.atan2(BAR_W / 2, r_in))
    sp_half = math.degrees(math.atan2(SPOKE_W / 2, r_in))
    aa, ab = anch_angles()
    d_bar = (aa - 180.0) - bar_half - math.degrees(HOLE_RAD / r_in)
    d_spoke = (SPOKE_DEG[0] - aa) - sp_half - math.degrees(HOLE_RAD / r_in)
    room = min(d_bar, d_spoke) * DEG * r_in
    win_w = (2 * math.pi * R_WIN / 6 - SPOKE_P) - 2 * HOLE_RAD
    rows.append(K.row("끈 매듭 둘 자리", room >= 4.0 and win_w >= 6.0,
                      f"세그먼트: 구멍 옆 빈 곳 {room:.1f} mm(막대·바퀴살 사이), 풀리: 창 폭 {win_w:.1f} mm. 매듭은 4 mm 안팎"))
    # 12. 꼬치
    over = [SK_BACK + ln - BF for ln in (SK_LEN_P, SK_LEN_L, SK_LEN_R)]
    tips = [SK_BACK + SK_LEN_P - BF - (D_SEG1 + 0.5 + 2), SK_BACK + SK_LEN_L - BF - (D_PL_L + W_P + 0.5 + 2), SK_BACK + SK_LEN_R - BF - (D_PL_R + W_P + 0.5 + 2)]
    rows.append(K.row("꼬치 길이·외팔 60 mm 이내", max(over) <= 60.0 and min(tips) >= 1.0,
                      f"뒤판 앞으로 {over[0]:g}·{over[1]:g}·{over[2]:g} mm(가장 앞 고리 앞 여유 {min(tips):.1f} mm 이상). 받침점 축은 고리 둘이 받쳐요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """조립 좌표: z 는 뒤판 앞면에서 앞으로(앞면 = 0). 이 파일의 조립 입체는 모델 좌표(앞면 = −15)라 AZ 만큼 옮긴다."""
    AZ = -BF

    def mv(m):
        return m.translate((0.0, 0.0, AZ))

    def sk(name, ln):
        x, y = K.hole(name)
        return mf.Manifold.cylinder(ln, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, -K.BOARD_T))

    def ring(c, d0, t):
        return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
                - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((c[0], c[1], d0))

    def handle(sg):
        return mv(mf.Manifold.cylinder(HANDLE_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((P[0] + sg * HANDLE_X, P[1], BF + D_BAR0 - 1.0)))

    cord_a = mv(_tube(cord_pts(1, 0.0, 36), 0.9))
    cord_b = mv(_tube(cord_pts(-1, 0.0, 36), 0.9))
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 앞쪽에서 만들어요.", add=[]),
            dict(text=f"레버 받침점 축이에요. {HOLE_P} 구멍에 {SK_LEN_P} mm 꼬치를 뒤에서 꼭 끼워요. 두꺼운 고리(4 mm) 1개를 뒤판 앞면까지 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_LEN_P, at=HOLE_P, solid=sk(HOLE_P, SK_LEN_P)), dict(kind="ring", t=4, solid=ring(P, 0.0, 4.0))]),
            dict(text="림이 아래로 오게 세그먼트(레버)를 꼬치에 끼워요. 꼬치 끝에 얇은 고리(2 mm)를 끼워요. 세그먼트와 0.5 mm 띄워 잘 돌게 해요.",
                 add=[dict(kind="print", file="006-segment.stl", solid=mv(seg_asm(0.0))), dict(kind="ring", t=2, solid=ring(P, D_SEG1 + 0.5, 2.0))]),
            dict(text=f"왼쪽 풀리예요. {HOLE_L} 구멍에 {SK_LEN_L} mm 꼬치와 4 mm 고리 1개를 넣고, 끈 구멍이 아래로(6시 반) 오게 풀리를 끼워요. 2 mm 고리로 막아요.",
                 add=[dict(kind="skewer", len=SK_LEN_L, at=HOLE_L, solid=sk(HOLE_L, SK_LEN_L)), dict(kind="ring", t=4, solid=ring(CL, 0.0, 4.0)),
                      dict(kind="print", file="006-pulley.stl", solid=mv(pulley_asm(CL, D_PL_L, A_L0))),
                      dict(kind="ring", t=2, solid=ring(CL, D_PL_L + W_P + 0.5, 2.0))]),
            dict(text=f"오른쪽 풀리예요. {HOLE_R} 구멍에 {SK_LEN_R} mm 꼬치를 꽂고 뒤에 4 mm 고리 2개와 2 mm 고리 1개를 차례로 넣어요. 풀리를 끼우고(끈 구멍은 5시 반), 2 mm 고리로 막아요. 왼쪽보다 6 mm 앞이에요.",
                 add=[dict(kind="skewer", len=SK_LEN_R, at=HOLE_R, solid=sk(HOLE_R, SK_LEN_R)), dict(kind="ring", t=4, solid=ring(CR, 0.0, 4.0)),
                      dict(kind="ring", t=4, solid=ring(CR, 4.0, 4.0)), dict(kind="ring", t=2, solid=ring(CR, 8.0, 2.0)),
                      dict(kind="print", file="006-pulley.stl", solid=mv(pulley_asm(CR, D_PL_R, A_R0))),
                      dict(kind="ring", t=2, solid=ring(CR, D_PL_R + W_P + 0.5, 2.0))]),
            dict(text=f"레버 양 끝 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 꽂아 손잡이를 세워요. 앞으로 {HANDLE_FRONT:g} mm 나오게 해요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, solid=handle(-1)), dict(kind="skewer", len=HANDLE_LEN, solid=handle(1))]),
            dict(text="끈 1이에요. 레버를 수평으로 두고, 세그먼트 왼쪽 아래 앞 구멍에 끈 끝을 꿰어 안쪽에서 매듭지어요. 앞 홈을 타고 내려 오른쪽 풀리를 시계 방향으로 감고, 풀리 구멍에 꿰어 팽팽하게 매요.",
                 add=[dict(kind="buy", label="끈 1(앞 홈, 25 cm)", solid=cord_a)]),
            dict(text="끈 2는 좌우를 바꿔요. 세그먼트 오른쪽 아래 뒤 구멍에서 뒤 홈을 타고 내려 왼쪽 풀리에 매요. 두 끈은 가운데에서 X 로 엇갈려도 높이가 달라 닿지 않아요.",
                 add=[dict(kind="buy", label="끈 2(뒤 홈, 25 cm)", solid=cord_b)]),
            dict(text="손잡이를 좌우로 천천히 오가게 해 봐요. 레버가 한쪽으로 기울면 두 풀리는 같은 쪽으로, 레버와는 반대쪽으로 돌아요. 30° 넘게 기울이지 않아요.", add=[]),
        ])
