# 008 단차(계단) 풀리 변속 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m008.ts, 설계표 docs/mm507-sheets/008.md 를 참고.
# 단차 풀리 둘을 위아래에 서로 반대로 달고(위는 큰 단이 뒤, 아래는 큰 단이 앞) 고무줄 하나를 걸어요.
# 고무줄을 단마다 옮겨 걸면 큰 단-작은 단 / 같은 단 / 작은 단-큰 단이 되어, 아래 풀리가 도는 빠르기(2배 · 1배 · 반)가 달라져요.
# 풀리는 단 3개(반지름 25 · 19 · 13 mm)가 한 몸이고, 위·아래가 **똑같은 모양 1종**(2개 뽑음)이에요. 아래 풀리는 뒤집어 끼워요.
# 풀리는 꼬치(뒤판에 꼭 끼움) 둘레를 돌고, 위 풀리 앞 끝의 구멍에 꼬치 손잡이를 꽂아 돌려요.
# 아래 풀리 앞쪽 바닥(큰 끝) 가장자리에 깃발이 있어 몇 바퀴 도는지 세어요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), 앞쪽 거리 z = 뒤판 앞면에서 앞으로 잰 거리(뒤판 −6 ~ 0).
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 8
NAME = "단차(계단) 풀리 변속"
MODEL = "m008"

# ═════════════════ 치수 ═════════════════
HOLE_U, HOLE_L = "K12", "K4"                 # 위(구동)·아래(종동) 풀리 축
XC = 0.0
YU, YL = K.hole(HOLE_U)[1], K.hole(HOLE_L)[1]   # 130, 50
D_AX = YU - YL                                # 축 사이 80 mm (3D 모델 75)

RADII = [25.0, 19.0, 13.0]                    # 단 반지름(큰 것이 바닥) = 3D 모델 0.50 · 0.38 · 0.26 × 50
N = len(RADII)
WS = 6.0                                      # 단 폭(고무줄이 앉는 면)
H = 2.0                                       # 턱 높이(이웃 큰 단·가장자리 위로 더 솟는 높이) ≥ 2
T = 2.0                                       # 턱 끝의 두께
J = H + T                                     # 단과 단 사이 턱 한 장이 차지하는 길이(아래쪽 45° 비탈 H + 끝 T)
BT = J                                        # 바닥(큰 끝) 턱 두께
L = BT + N * WS + (N - 1) * J + J             # 풀리 길이 37
R_FL = max(RADII) + H                         # 가장 큰 턱 반지름 27

RK = 20.0                                     # 손잡이 꼬치 구멍 자리(축에서) = 팔 길이
AT = 6.0                                      # 팔 두께(손잡이 꼬치가 박히는 깊이)
ARM_W = 10.0                                  # 팔 폭(구멍 둘레 살 ≥ 2)
WALL = 2.1                                    # 속 빈 겉껍질 두께(검사는 2.0 이상)
HUB_R = 5.2                                   # 허브(꼬치 구멍 둘레 관) 바깥 반지름
N_RIB = 4                                     # 날개 수
RIB_T = 2.0                                   # 날개 두께

HANDLE_LEN = 22                               # 손잡이 꼬치 길이(팔 뒷면과 같게 꽂음)
EAR_R = 33.0                                  # 깃발 끝 반지름
EAR_W = 8.0                                   # 깃발 폭

BAND_T = 1.0                                  # 고무줄 두께(납작하게 누운 한 겹)
BAND_W = 4.0                                      # 고무줄 폭(3~4 mm 가 알맞아요)

ZP = 2.0                                      # 풀리 뒷면 z (뒤 고리 2 mm)
RING_T = 2.0
GAP = 0.5                                     # 앞 고리와 풀리 사이 틈
Z_RING_L = ZP + L + GAP                       # 아래 풀리 앞 고리 뒷면 z
Z_RING_U = ZP + L + AT + GAP                  # 위 풀리 앞 고리 뒷면 z (팔 앞)
SK_LEN_U, SK_LEN_L = 55, 50                   # 풀리 축 꼬치 길이(위·아래)
SK_Z1_U = SK_LEN_U - K.BOARD_T                # 꼬치 앞끝 z(조립 좌표, 뒤판 앞면 = 0)
SK_Z1_L = SK_LEN_L - K.BOARD_T
SK_Z1 = SK_Z1_U
KN_Z0 = ZP + L                                # 손잡이 꼬치 뒤끝 z = 팔 뒷면
KN_Z1 = KN_Z0 + HANDLE_LEN                    # 손잡이 꼬치 앞끝 z = 58
STEP_Z = [ZP + BT + i * (WS + J) for i in range(N)]   # 단 i 뒷면 z (2+4=6, 17, 28)
STEP_ZC = [z + WS / 2 for z in STEP_Z]                # 고무줄 면 z (9.5, 20.5, 31.5)

DEG = math.pi / 180


def band_len(ru, rl, d=D_AX):
    """열린 벨트 길이"""
    dl = ru - rl
    return math.pi * (ru + rl) + 2 * dl * math.asin(dl / d) + 2 * math.sqrt(d * d - dl * dl)


# 위 풀리 단 i 의 반지름 RU[i], 아래 풀리 단 i 의 반지름 RL[i] (아래는 위와 반대로 달려서 순서가 뒤집혀요)
RU = list(RADII)
RL = list(reversed(RADII))
RATIO = [ru / rl for ru, rl in zip(RU, RL)]              # 종동/구동 속도비 (3D 모델 1.92 · 1.00 · 0.52)
MODEL_RATIO = [0.50 / 0.26, 1.0, 0.26 / 0.50]
LENS = [band_len(ru, rl) for ru, rl in zip(RU, RL)]


# ═════════════════ 도우미 ═════════════════
def rev(pts, seg=160):
    """(반지름, z) 윤곽 → z 축 둘레 회전체"""
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def profile():
    """풀리 윤곽 (반지름, z). 큰 끝이 바닥(z = 0), 작은 끝이 위"""
    pts = [(0.0, 0.0), (RADII[0] + H, 0.0), (RADII[0] + H, BT)]
    z = BT
    for i, r in enumerate(RADII):
        pts += [(r, z), (r, z + WS)]
        z += WS
        pts += [(r + H, z + H), (r + H, z + J)]       # 아래쪽이 45° 비탈인 턱(받침 없이 뽑힘)
        z += J
        pts += [(RADII[i + 1], z)] if i < N - 1 else [(0.0, z)]
    out = []
    for p in pts:
        if not out or abs(out[-1][0] - p[0]) > 1e-9 or abs(out[-1][1] - p[1]) > 1e-9:
            out.append(p)
    return out


def _poly_rz():
    return Polygon(profile())


def cavity_pts(dz=0.25):
    """속 빈 곳의 윤곽 (반지름, z) — 겉껍질 WALL 안쪽, 허브 바깥. 천장은 45° 로 좁아져 받침 없이 뽑혀요"""
    inner = _poly_rz().buffer(-WALL, join_style=2)
    zs = [k * dz for k in range(int(L / dz) + 1)]
    off = []
    for z in zs:
        g = inner.intersection(LineString([(-1.0, z), (60.0, z)]))
        off.append(g.bounds[2] if not g.is_empty else None)
    n = len(zs)
    rho = [None] * n
    for i in range(n):
        if off[i] is None:
            continue
        best = off[i]
        for j in range(i, n):
            if off[j] is None:
                break
            best = min(best, off[j] + (zs[j] - zs[i]))
        rho[i] = best
    pts = [(rho[i], zs[i]) for i in range(n) if rho[i] is not None and rho[i] > HUB_R + 0.4]
    return pts


def cavity_solid():
    pts = cavity_pts()
    z0, z1 = pts[0][1], pts[-1][1]
    poly = [(HUB_R, z0)] + pts + [(HUB_R, z1)]
    cav = rev(poly, 160)
    for k in range(N_RIB):                                     # 날개(리브): 속을 가르는 얇은 판
        a = 45.0 + 360.0 / N_RIB * k
        rib = K.prism(box(HUB_R - 1.0, -RIB_T / 2, R_FL + 2, RIB_T / 2), z0 - 1, z1 + 1).rotate((0, 0, a))
        cav = cav - rib
    return cav


def pulley_print(drive):
    """큰 끝이 바닥(z = 0). 속은 비웠어요(겉껍질 + 허브 + 날개 4장).
    drive: 작은 끝 위에 팔(크랭크)과 손잡이 꼬치 구멍(받침 필요: 팔 밑만). 아니면 바닥에 깃발"""
    m = rev(profile()) - cavity_solid()
    if drive:
        arm = K.prism(K.stadium((0.0, 0.0), (0.0, RK), ARM_W), L, L + AT)
        m = m + arm
        m = m - K.prism(K.fit_hole(0.0, RK), L - 1.0, L + AT + 1.0)
    else:
        m = m + K.prism(K.stadium((0.0, 0.0), (0.0, EAR_R - EAR_W / 2), EAR_W), 0.0, BT)
    m = m - K.prism(K.turn_hole(), -1.0, L + AT + 1.0)
    return m


def pulley_up(deg=0.0):
    """위(구동) 풀리: 큰 끝이 뒤, 팔이 앞. 조립 좌표(뒤판 앞면 z = 0)"""
    return pulley_print(True).rotate((0, 0, deg)).translate((XC, YU, ZP))


def pulley_lo(deg=0.0):
    """아래(종동) 풀리: 뒤집어 큰 끝(깃발)이 앞"""
    return pulley_print(False).rotate((180, 0, 0)).rotate((0, 0, deg)).translate((XC, YL, ZP + L))


def drive_p():
    return pulley_print(True)


def driven_p():
    return pulley_print(False)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="008-pulley-drive.stl", label="위(구동) 풀리 + 팔(손잡이 구멍). 속이 비었어요", count=1, make=drive_p,
         pose="큰 끝을 바닥에 놓고 서서 뽑아요. 몸통은 45° 비탈·45° 천장이라 받침이 없어도 되지만, 앞 끝의 팔 밑만 받침(서포트)을 켜서 뽑아요"),
    dict(file="008-pulley-driven.stl", label="아래(종동) 풀리 + 깃발. 속이 비었어요", count=1, make=driven_p,
         pose="깃발이 있는 큰 끝을 바닥에 놓고 서서 뽑아요. 받침 필요 없어요"),
]
SKEWERS = [
    dict(len=SK_LEN_U, count=1, use=f"위 풀리 축 ({HOLE_U}). 뒤판 뒷면과 앞끝 맞춤", at=[HOLE_U]),
    dict(len=SK_LEN_L, count=1, use=f"아래 풀리 축 ({HOLE_L}). 뒤판 뒷면과 앞끝 맞춤", at=[HOLE_L]),
    dict(len=HANDLE_LEN, count=1, use=f"손잡이(위 풀리 팔 끝의 구멍에 꽂음, 팔 뒷면과 같게)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = [("고무줄(납작한 것, 폭 3~4 mm, 늘이지 않은 둘레 230 mm 안팎. 늘이면 280 mm 가 돼요)", "1개 (여분 1개)")]

STEP_NAME = ["1단", "2단", "3단"]
GUIDE = dict(
    principle="계단처럼 생긴 풀리 둘을 위아래에 서로 반대로 달고 고무줄 하나로 이어요. 위 풀리를 한 바퀴 돌릴 때 아래 풀리가 몇 바퀴 도는지는 "
              "고무줄이 걸린 두 단의 반지름 비로 정해져요. 고무줄을 단마다 옮겨 걸면 아래 풀리가 2배로 빨라졌다가, 같아졌다가, 반으로 느려져요. "
              "두 풀리는 큰 단과 작은 단이 마주 보게 달아서, 어느 단에 걸어도 고무줄 길이가 거의 같아요.",
    steps=[
        f"꼬치를 {SK_LEN_U} mm 로 1개, {SK_LEN_L} mm 로 1개, {HANDLE_LEN} mm 로 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {HOLE_U} 구멍에 {SK_LEN_U} mm 꼬치, {HOLE_L} 구멍에 {SK_LEN_L} mm 꼬치를 끼워 끝이 뒤판 뒷면과 같게 해요. "
        f"앞에서 얇은 고리(2 mm)를 하나씩 꼬치에 끼워 뒤판 앞면까지 붙여 밀어요(뒤 고리).",
        f"위 풀리(팔이 달린 것)를 {HOLE_U} 꼬치에 끼워요. 큰 단이 뒤, 팔이 앞이에요. "
        f"꼬치 끝에 얇은 고리(2 mm)를 끼워 팔과 0.5 mm 띄워 빠지지 않게 해요.",
        f"아래 풀리(깃발이 달린 것)를 뒤집어 {HOLE_L} 꼬치에 끼워요. 깃발이 있는 큰 단이 앞에 와요. 꼬치 끝에 얇은 고리를 끼워 0.5 mm 띄워요.",
        f"위 풀리 팔 끝의 구멍에 {HANDLE_LEN} mm 꼬치를 앞에서 팔 뒷면과 같아질 때까지 꽂아 손잡이로 써요.",
        "고무줄을 두 풀리의 가운데 단(2단)에 걸어요. 손잡이를 돌려 아래 풀리가 같은 빠르기로 도는지 봐요.",
        "고무줄을 1단으로 옮겨 걸고 손잡이를 한 바퀴 돌려요. 깃발이 몇 바퀴 도는지 세어요. 이어서 3단에도 걸어 비교해요.",
    ],
    ask=[
        "손잡이를 열 바퀴 돌릴 때 깃발은 1단·2단·3단에서 각각 몇 바퀴 돌까요? 반지름 비와 비교해 봐요.",
        "고무줄을 어느 단에 걸어도 같은 고무줄로 팽팽했어요. 두 풀리의 반지름을 더하면 항상 얼마일까요?",
    ],
    simplify=[
        f"축 높이를 구멍 격자로 옮겼어요: 위 풀리 3D 모델 y 125 → {HOLE_U}(130) 로 5 mm 위, 아래 풀리 y 50 → {HOLE_L}(50) 그대로. 두 축 사이는 75 → 80 mm 예요.",
        "3D 모델은 축이 옆(x) 방향이고 풀리가 좌우로 놓였어요. 뒤판에는 축이 앞뒤(z)라서 단이 앞뒤로 쌓여요(큰 단이 위는 뒤, 아래는 앞). 고무줄 면이 뒤판과 나란해요.",
        "3D 모델의 쇠 축·베어링·받침 상자는 없애고, 풀리가 뒤판에 꽂은 꼬치 둘레를 돌아요. 아래 풀리는 뒤집어 끼워요.",
        "단 간격 10 mm → 단 폭 6 mm + 턱 4 mm(10 mm 간격)예요(3D 모델과 같은 간격). 단 반지름 25 · 19 · 13 mm 는 3D 모델 그대로예요. 고무줄이 단에서 빠지지 않게 단마다 턱을 세웠어요.",
        "풀리는 3D 모델처럼 속이 찬 덩어리가 아니라 얇은 겉껍질(2 mm) + 허브 + 날개 4장으로 속을 비웠어요(가볍고 빨리 뽑혀요). 겉모양은 같아요.",
        "3D 모델의 벨트는 단을 바꾸는 동안 이어서 움직이는 그림이에요. 여기서는 사람이 고무줄을 손으로 옮겨 걸어요.",
        f"손잡이(3D 모델에 없음)는 위 풀리 앞 끝에 한 몸으로 붙은 팔(길이 {RK:g} mm)과 팔 끝의 꼬치로 만들었고, 아래 풀리에 깃발(바퀴 수 세기)을 달았어요.",
    ],
    note="풀리는 큰 끝을 바닥에 놓고 서서 뽑아요. 턱 아래 비탈과 속 빈 곳의 천장은 45° 라서 받침이 필요 없어요. 단, 위 풀리 앞 끝의 팔 밑만 받침(서포트)을 켜 주세요. "
         "속은 비어 있으니 채움은 15% 이하, 벽은 3겹 이상, 윗면 4겹 이상이 알맞아요. 꼬치 구멍이 너무 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 쓰세요. "
         "고무줄은 단마다 길이가 1~2 mm 만 달라서 한 개로 모든 단을 써요(탄력이 약하면 여분을 써요).",
)



# ═════════════════ 고무줄 경로(그림·3D 단계용) ═════════════════
def band_pts(r1, r2, n=24):
    """위 풀리 반지름 r1, 아래 풀리 반지름 r2 에 건 열린 벨트 중심선(앞에서 본 모양, 닫힌 점열)"""
    ny = (r2 - r1) / D_AX
    aR = math.asin(ny)
    aL = math.pi - aR
    pts = [(XC + r1 * math.cos(aR), YU + r1 * math.sin(aR)), (XC + r2 * math.cos(aR), YL + r2 * math.sin(aR))]
    for i in range(1, n):                                   # 아래 풀리 둘레: 오른쪽 → 아래 → 왼쪽
        a = aR + (aL - 2 * math.pi - aR) * i / n
        pts.append((XC + r2 * math.cos(a), YL + r2 * math.sin(a)))
    pts += [(XC + r2 * math.cos(aL), YL + r2 * math.sin(aL)), (XC + r1 * math.cos(aL), YU + r1 * math.sin(aL))]
    for i in range(1, n):                                   # 위 풀리 둘레: 왼쪽 → 위 → 오른쪽
        a = aL + (aR - aL) * i / n
        pts.append((XC + r1 * math.cos(a), YU + r1 * math.sin(a)))
    return pts


# ═════════════════ 그림 ═════════════════
def section_poly():
    """풀리 가운데 세로 단면(가로 z, 세로 반지름 ±). 속 빈 곳은 비어 있음"""
    sw = lambda g: Polygon([(z, r) for r, z in g.exterior.coords])
    outer = sw(_poly_rz())
    pts = cavity_pts()
    cav = sw(Polygon([(HUB_R, pts[0][1])] + pts + [(HUB_R, pts[-1][1])]))
    half = outer.difference(cav)
    s = unary_union([half, affinity.scale(half, 1, -1, origin=(0, 0))])
    return s.difference(box(-1, -K.TURN_D / 2, L + 1, K.TURN_D / 2))


def side_asm(flip, drive):
    s = section_poly()
    if drive:
        s = unary_union([s, box(L, -ARM_W / 2, L + AT, RK + ARM_W / 2).difference(box(L - 1, RK - K.FIT_D / 2, L + AT + 1, RK + K.FIT_D / 2))])
        s = s.difference(box(L - 1, -K.TURN_D / 2, L + AT + 1, K.TURN_D / 2))
    if flip:
        s = affinity.translate(affinity.scale(s, -1, 1, origin=(0, 0)), ZP + L, 0)
    else:
        s = affinity.translate(s, ZP, 0)
    return s


def front_pulley(cx, cy, arm=False, ear=False):
    """앞모습: 가장 큰 턱(r27) 원 + 팔 또는 깃발"""
    g = Point(cx, cy).buffer(R_FL, 120)
    if ear:
        g = unary_union([g, affinity.translate(K.stadium((0, 0), (0, EAR_R - EAR_W / 2), EAR_W), cx, cy)])
    if arm:
        g = unary_union([g, affinity.translate(K.stadium((0, 0), (0, RK), ARM_W), cx, cy)])
    return g.difference(Point(cx, cy).buffer(K.TURN_D / 2, 32))


def arm_shape(cx, cy):
    return affinity.translate(K.stadium((0, 0), (0, RK), ARM_W), cx, cy).difference(Point(cx, cy).buffer(K.TURN_D / 2, 32)).difference(Point(cx, cy + RK).buffer(K.FIT_D / 2, 32))


def draw_assembly():
    f = K.Fig(1020, 900)
    f.at(372, 842, 4.3)
    f.text(20, 26, "008 단차(계단) 풀리 변속 — 뒤판 앞에서 본 모습(세워 놓은 자세)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 선 = 고무줄(2단에 건 모습), 파란 이름 = 꼬치를 꽂는 구멍. 앞에서 보면 풀리마다 둥근 턱(Ø54)이 겹쳐 보여요", "s", "start", px=True)
    xa, ya, xb, yb = f.board(cols=("D", "R"))
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    for cy, ear in ((YU, False), (YL, True)):
        f.printed(front_pulley(XC, cy, ear=ear))
        for r in RADII:
            f.path(Point(XC, cy).buffer(r, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
        f.path(Point(XC, cy).buffer(RADII[2] + H, 96), "none", "#c2410c", 1.0)
        f.path(Point(XC, cy).buffer(RADII[1] + H, 96), "none", "#c2410c", 1.0)
    bp = band_pts(RU[1] + BAND_T / 2, RL[1] + BAND_T / 2)
    f.polyline(bp + [bp[0]], "#8b5a2b", 2.4)
    f.printed(arm_shape(XC, YU))                                    # 팔(맨 앞)
    f.path(Point(XC, YU + RK).buffer(K.SKEWER_D / 2 + 0.6, 32), "#c8a165", "#6b4f2a", 1.2)
    f.path(Point(XC, YU + RK).buffer(0.9, 16), "#6b4f2a", "none", 0)
    for cy, nm in ((YU, HOLE_U), (YL, HOLE_L)):
        f.path(Point(XC, cy).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.9)
        f.skewer_end(XC, cy, nm, dy=-9.0)
    f.arc_arrow(XC, YU, R_FL + 3.5, 150, 80)
    f.arc_arrow(XC, YL, R_FL + 3.5, 20, -70)
    f.text(XC - 28, YU + 36, "손잡이를 돌려요", "s", "end")
    f.text(XC + 22, YL - 35, "깃발 바퀴 수를 세요", "s", "start")
    f.line(-45, YL, -45, YU, "dim", True, True)
    f.text(-47, (YU + YL) / 2, f"축 사이 {D_AX:g} mm", "s", anchor="end")
    f.label(XC + 2, YU + RK + 2.6, 36, YU + RK + 14, f"손잡이 꼬치 {HANDLE_LEN} mm", anchor="start")
    f.label(XC - 3, YU + RK - 3, -50, YU + RK + 8, f"팔 {RK:g} mm", anchor="end")
    f.label(XC - R_FL + 1, YU - 8, -73, 118, "위 풀리(구동)", anchor="start")
    f.label(XC - R_FL + 1, YL - 6, -73, 34, "아래 풀리(종동)", anchor="start")
    f.label(XC + 3, YL + EAR_R - 1, 38, YL + EAR_R + 14, "깃발", anchor="start")
    f.label(XC + RU[1] + 1.2, YU - 12, 42, 108, "고무줄(2단)", anchor="start")
    x0 = 735
    y = 90
    for ln in ["꼬치 자르기", f"{SK_LEN_U} mm × 1 ({HOLE_U}), {SK_LEN_L} mm × 1 ({HOLE_L})", f"{HANDLE_LEN} mm × 1 (손잡이)",
               "", "고리 (얇은 것 2 mm)", "× 4 (뒤 2개 · 앞 2개)",
               "", "고무줄", "납작한 것 1개 (여분 1개)",
               "", "속도비 (아래 풀리 / 위 풀리)"] + [f"{STEP_NAME[i]}: 위 {RU[i]:g} → 아래 {RL[i]:g} mm : {RATIO[i]:.2f} 배" for i in range(N)]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    f.text(735, 392, "옆에서 본 모습 (세로선 = 고무줄 면)", "t", "start", px=True)
    sc = 3.0
    for oy, flip, lab in ((520, False, "위 풀리"), (750, True, "아래 풀리 (뒤집음)")):
        f.at(778, oy, sc)
        zr = Z_RING_L if flip else Z_RING_U
        sk1 = SK_Z1_L if flip else SK_Z1_U
        f.path(box(-K.BOARD_T, -30, 0, 30), "#e8d3b0", "#9a7b4f", 1.2)
        f.path(box(-K.BOARD_T, -2.6, sk1, 2.6), "#d9b47a", "#6b4f2a", 0.9)
        f.printed(box(0, -5, RING_T, 5), 1.0, sw=0.9)
        f.printed(side_asm(flip, not flip))
        if flip:
            ez = ZP + L - BT
            f.printed(box(ez, R_FL - 3, ez + BT, EAR_R))
            f.text(ez + BT / 2 + 1, EAR_R + 3, "깃발", "s")
        f.printed(box(zr, -5, zr + RING_T, 5), 1.0, sw=0.9)
        f.path(box(sk1 - 2, -2.6, sk1, 2.6), "#d9b47a", "#6b4f2a", 0.9)
        for i in range(N):
            f.line(STEP_ZC[i], -31, STEP_ZC[i], 31, "dim")
            f.text(STEP_ZC[i], -36, STEP_NAME[i], "s")
        if not flip:
            f.path(box(KN_Z0, RK - K.SKEWER_D / 2, KN_Z1, RK + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
            f.text(KN_Z1 - 6, RK + 5, "손잡이", "s")
            f.text(ZP + L + AT / 2 + 1, RK + 9, "팔", "s")
        f.text(-K.BOARD_T / 2, -34, "뒤판", "s")
        f.raw(f'<text x="735" y="{oy - 108 if not flip else oy - 105}" font-size="11" fill="#16202e">{lab}</text>')
    return f.save("008-assembly.svg", "008 단차 풀리 변속 조립")


def slice_geom(m, z):
    """입체를 높이 z 에서 자른 평면 모양(구멍 포함)"""
    rings = [r for r in m.slice(z).to_polygons()]
    outs, holes = [], []
    for r in rings:
        pts = [tuple(p) for p in r]
        a = 0.5 * sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
        (outs if a > 0 else holes).append(Polygon(pts))
    g = unary_union(outs)
    return g.difference(unary_union(holes)) if holes else g


def draw_parts():
    f = K.Fig(1020, 900)
    f.text(20, 26, "008 단차 풀리 변속 — 뽑을 부품 2개와 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── ① 위(구동) 풀리 세로 단면: 가로 반지름, 세로 z(큰 끝이 아래) ──
    f.at(280, 395, 4.2)
    title(280, 150, "① 위 풀리 세로 단면(큰 끝이 바닥)")
    pr = _poly_rz()
    sw = lambda g: Polygon([(r, z) for r, z in g.exterior.coords])
    pts = cavity_pts()
    cav = Polygon([(HUB_R, pts[0][1])] + pts + [(HUB_R, pts[-1][1])])
    outer = Polygon([(r, z) for r, z in pr.exterior.coords] + [(-r, z) for r, z in reversed(list(pr.exterior.coords))])
    cavs = unary_union([cav, affinity.scale(cav, -1, 1, origin=(0, 0))])
    sec = outer.difference(cavs).difference(box(-K.TURN_D / 2, -1, K.TURN_D / 2, L + 1))
    arm = box(-ARM_W / 2, L, RK + ARM_W / 2, L + AT).difference(box(RK - K.FIT_D / 2, L - 1, RK + K.FIT_D / 2, L + AT + 1)).difference(box(-K.TURN_D / 2, L - 1, K.TURN_D / 2, L + AT + 1))
    f.printed(unary_union([sec, arm]))
    for i, r in enumerate(RADII):
        z0 = BT + i * (WS + J)
        f.dimension(-r, z0 + WS / 2, r, z0 + WS / 2, f"Ø{2 * r:g}", off=(0, 4))
    f.dimension(-R_FL - 4, 0, -R_FL - 4, L, f"{L:g}", off=(-14, 4))
    f.dimension(R_FL + 3, L, R_FL + 3, L + AT, f"팔 {AT:g}", off=(26, 4))
    f.label(R_FL, 1.0, 34, -2, f"큰 턱 Ø{2 * R_FL:g}", anchor="start")
    f.label(RADII[0] + H, BT + WS + H / 2 - 0.5, 30, 14, "45° 비탈(받침 필요 없음)", anchor="start")
    f.label(0, L / 2, -34, 18, f"속 빈 곳(겉껍질 {WALL - 0.1:g})", anchor="end")
    f.label(HUB_R - 0.5, 8, -34, 8, f"허브 Ø{2 * HUB_R:g}", anchor="end")
    f.text(0, -4, "바닥(큰 끝)", "s")
    # ── ② 위 풀리 팔(앞에서 본 모습) ──
    f.at(660, 330, 3.0)
    title(660, 190, "② 위 풀리를 앞에서 본 모습")
    f.printed(front_pulley(0, 0))
    for r in RADII:
        f.path(Point(0, 0).buffer(r, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(arm_shape(0, 0))
    f.path(Point(0, RK).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.dimension(0, 0, 0, RK, f"팔 {RK:g}", off=(-18, 0))
    f.dimension(-ARM_W / 2, RK + 7, ARM_W / 2, RK + 7, f"{ARM_W:g}", off=(0, -6))
    f.label(0, RK, 24, RK + 12, f"손잡이 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.dimension(-R_FL, -R_FL - 3, R_FL, -R_FL - 3, f"Ø{2 * R_FL:g}", off=(0, 12))
    # ── ③ 아래 풀리 큰 끝 ──
    f.at(890, 330, 3.0)
    title(910, 190, "③ 아래 풀리 큰 끝(바닥) + 깃발")
    f.printed(front_pulley(0, 0, ear=True))
    for r in RADII:
        f.path(Point(0, 0).buffer(r, 96), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.dimension(EAR_W / 2 + 1, 0, EAR_W / 2 + 1, EAR_R, f"깃발 끝 {EAR_R:g}", off=(30, 0))
    f.label(-EAR_W / 2, EAR_R - 2, -18, EAR_R - 8, f"폭 {EAR_W:g}, 두께 {BT:g}", anchor="end")
    f.label(0, 0, -34, -12, f"꼬치 구멍 Ø{K.TURN_D:g}", anchor="end")
    # ── ④ 속 모양(높이 12 mm 가로 단면) ──
    zc = 12.0
    g = slice_geom(pulley_print(True), zc)
    f.at(480, 650, 3.0)
    title(480, 520, f"④ 속 모양(바닥에서 {zc:g} mm 높이를 가로로 자름)")
    f.printed(g)
    f.text(0, -R_FL - 8, f"허브 + 날개 {N_RIB}장(두께 {RIB_T:g}) + 겉껍질 {WALL - 0.1:g} mm", "s")
    f.label(R_FL * 0.5, R_FL * 0.5 * 0, 36, -10, "날개", anchor="start")
    f.text(820, 600, "위 풀리와 아래 풀리는 몸통이 같아요.", "s", "middle", px=True)
    f.text(820, 618, "다른 곳: 위는 앞 끝에 팔, 아래는 큰 끝에 깃발", "s", "middle", px=True)
    f.text(820, 636, f"단 반지름 {RADII[0]:g} · {RADII[1]:g} · {RADII[2]:g}, 턱이 {H:g} mm 더 솟아요", "s", "middle", px=True)
    f.text(820, 654, f"고무줄이 앉는 면 폭 {WS:g} mm (고무줄 폭 3~4 mm)", "s", "middle", px=True)
    y = 790
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_LEN_U} mm × 1 ({HOLE_U}), {SK_LEN_L} mm × 1 ({HOLE_L}), {HANDLE_LEN} mm × 1 (손잡이)",
              "자른 끝은 사포로 다듬어요", "", "멈춤 고리(공용)", "2 mm × 4개 (뒤 고리 2 · 앞 고리 2)"]),
        (500, ["사서 쓰는 것", "고무줄: 납작한 것 폭 3~4 mm, 늘이지 않은 둘레 230 mm 안팎, 1개(여분 1개)", "", "뽑을 부품", "위 풀리 + 팔 1개, 아래 풀리 + 깃발 1개",
               f"고무줄 길이 1단 {LENS[0]:.1f} · 2단 {LENS[1]:.1f} · 3단 {LENS[2]:.1f} mm (차이 {max(LENS) - min(LENS):.1f} mm)"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, y + 18 * i, ln, "s", "start", px=True)
    return f.save("008-parts.svg", "008 단차 풀리 변속 부품")


def draw_steps():
    base = box(-77, 5.5, 77, K.BASE_TOP)
    ring_u = Point(XC, YU).buffer(K.RING_OD / 2, 48)
    ring_l = Point(XC, YL).buffer(K.RING_OD / 2, 48)
    up_g = front_pulley(XC, YU)
    arm_g = arm_shape(XC, YU)
    lo_g = front_pulley(XC, YL, ear=True)
    kn_g = Point(XC, YU + RK).buffer(K.SKEWER_D / 2 + 0.6, 32)
    bp = band_pts(RU[1] + 0.5, RL[1] + 0.5)
    band = LineString(bp + [bp[0]]).buffer(0.9)
    ax = [("뒤판", K.BOARD_T, "board"), ("뒤 고리 2", RING_T, "ring")]
    steps = [
        dict(cap=f"{HOLE_U} 에 {SK_LEN_U} mm, {HOLE_L} 에 {SK_LEN_L} mm 꼬치를 꽂고, 얇은 고리(2 mm)를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_u, ring_l], old=[base], sk=[HOLE_U, HOLE_L], stack=ax),
        dict(cap="위 풀리(팔이 달린 것)를 큰 단이 뒤로 가게 끼우고, 팔 앞에 고리를 끼워요. 0.5 mm 띄워요.",
             new=[up_g, arm_g], old=[base], sk_old=[HOLE_U, HOLE_L],
             stack=ax + [("위 풀리", L, "new"), ("팔", AT, "new"), ("", GAP, "gap"), ("앞 고리", RING_T, "ring")]),
        dict(cap="아래 풀리(깃발이 달린 것)는 뒤집어 큰 단(깃발)이 앞으로 오게 끼워요. 앞 고리도 끼워요.",
             new=[lo_g], old=[base, up_g, arm_g], sk_old=[HOLE_U, HOLE_L],
             stack=ax + [("아래 풀리", L, "new"), ("", GAP, "gap"), ("앞 고리", RING_T, "ring")], stack_title="아래 풀리 꼬치 옆모습"),
        dict(cap=f"손잡이 꼬치({HANDLE_LEN} mm)를 팔 끝의 구멍에 앞에서 꽂아요. 꼬치 뒤끝이 팔 뒷면과 같아져요.",
             new=[kn_g], old=[base, up_g, arm_g, lo_g], sk_old=[HOLE_U, HOLE_L],
             stack=[("팔", AT, "old"), ("손잡이 꼬치 앞으로", HANDLE_LEN - AT, "gap")], stack_title="손잡이 꼬치 옆모습", rod=False),
        dict(cap="고무줄을 두 풀리의 가운데 단(2단)에 걸어요. 팽팽해야 안 미끄러져요.",
             new=[band], old=[base, up_g, arm_g, lo_g, kn_g], sk_old=[HOLE_U, HOLE_L]),
        dict(cap="손잡이를 돌리고 깃발이 도는 바퀴를 세요. 고무줄을 1단, 3단으로 옮겨 걸어 비교해요.",
             old=[base, up_g, arm_g, lo_g, kn_g, band], sk_old=[HOLE_U, HOLE_L],
             spin=[(XC, YU, R_FL + 3.5, 150, 80), (XC, YL, R_FL + 3.5, 20, -70)]),
    ]
    return K.step_sheet("008-steps.svg", "008 단차 풀리 변속 — 만드는 순서", steps,
                        cols=("E", "Q"), rows=(1, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def vol(m):
    return float(m.volume())


def cyl(z0, z1, r, x=0.0, y=0.0):
    return mf.Manifold.cylinder(z1 - z0, r, r, 48).translate((x, y, z0))


def check():
    rows = []
    ok_ratio = all(abs(a - b) / b < 0.02 for a, b in zip(RATIO, MODEL_RATIO))
    rows.append(K.row("속도비가 3D 모델·설계표와 같음", ok_ratio,
                      f"종동/구동 = {RATIO[0]:.2f} · {RATIO[1]:.2f} · {RATIO[2]:.2f} (3D 모델 1.92 · 1.00 · 0.52). "
                      f"위 {RU} → 아래 {RL} mm. 손잡이 10바퀴에 깃발 {10 * RATIO[0]:.0f} · {10 * RATIO[1]:.0f} · {10 * RATIO[2]:.1f} 바퀴"))
    dlen = max(LENS) - min(LENS)
    sums = [ru + rl for ru, rl in zip(RU, RL)]
    rows.append(K.row("고무줄 한 개가 모든 단에 맞음", dlen <= 0.01 * min(LENS) and len(set(sums)) == 1,
                      f"두 단 반지름의 합 {sums[0]:g} mm 가 모든 단에서 같음. 고무줄 길이 1단 {LENS[0]:.1f} · 2단 {LENS[1]:.1f} · 3단 {LENS[2]:.1f} mm, "
                      f"차이 {dlen:.1f} mm = {100 * dlen / min(LENS):.2f}% (고무줄이 늘어나는 양 20% 안쪽)"))
    for i in range(N):
        pts = band_pts(RU[i], RL[i], 96)
        pts = pts + [pts[0]]
        ln = sum(math.dist(pts[k], pts[k + 1]) for k in range(len(pts) - 1))
        if abs(ln - LENS[i]) > 0.5:
            rows.append(K.row(f"고무줄 길이 식 확인 {STEP_NAME[i]}", False, f"식 {LENS[i]:.1f} ≠ 점열 {ln:.1f}"))
    wrap = min(math.pi - 2 * math.asin(abs(ru - rl) / D_AX) for ru, rl in zip(RU, RL))
    rows.append(K.row("작은 풀리에 감긴 각", wrap >= 150 * DEG, f"가장 작게 {wrap / DEG:.0f}° (150° 이상이면 안 미끄러져요), 축 사이 {D_AX:g} mm"))
    rows.append(K.row("단 가장자리 턱 높이 2 mm 이상", H >= 2.0 - 1e-9 and BAND_T < H and BAND_W <= WS - 1.0,
                      f"각 단 양쪽 턱이 단 위로 {H:g} mm(이웃 큰 단 쪽은 더 높음) ≥ 2, 고무줄 두께 {BAND_T:g} < {H:g}, 고무줄 폭 {BAND_W:g} ≤ 단 폭 {WS:g} − 1"))
    zu = [ZP + BT + i * (WS + J) + WS / 2 for i in range(N)]
    flip_z = [ZP + L - (BT + (N - 1 - i) * (WS + J) + WS / 2) for i in range(N)]
    rows.append(K.row("두 풀리의 같은 단이 같은 앞뒤 높이", all(abs(a - b) < 1e-9 for a, b in zip(zu, flip_z)),
                      f"고무줄 면 z = {zu[0]:g} · {zu[1]:g} · {zu[2]:g} (위 풀리, 아래 풀리 뒤집어 끼웠을 때 같음)"))
    # 겹침(여러 자세)
    stat = dict(board=mf.Manifold.cube((230, 170, K.BOARD_T)).translate((-115, 3, -K.BOARD_T)),
                base=mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -48)))
    hx_u, hy_u = K.hole(HOLE_U)
    hx_l, hy_l = K.hole(HOLE_L)
    sk_u = cyl(-K.BOARD_T, SK_Z1_U, K.SKEWER_D / 2, hx_u, hy_u)
    sk_l = cyl(-K.BOARD_T, SK_Z1_L, K.SKEWER_D / 2, hx_l, hy_l)
    rg_u = [cyl(0.0, RING_T, K.RING_OD / 2, hx_u, hy_u), cyl(Z_RING_U, Z_RING_U + RING_T, K.RING_OD / 2, hx_u, hy_u)]
    rg_l = [cyl(0.0, RING_T, K.RING_OD / 2, hx_l, hy_l), cyl(Z_RING_L, Z_RING_L + RING_T, K.RING_OD / 2, hx_l, hy_l)]
    worst, where = 0.0, ""
    for a in (0, 40, 80, 120, 160, 200, 240, 280, 320):
        kn = cyl(KN_Z0, KN_Z1, K.SKEWER_D / 2, 0.0, RK).rotate((0, 0, a)).translate((XC, YU, 0))
        up, lo = pulley_up(a), pulley_lo(-a * 0.5)
        for nm, m, others in (("위풀리", up, list(stat.items()) + [("꼬치위", sk_u), ("손잡이", kn)] + [(f"고리위{k}", g) for k, g in enumerate(rg_u)] + [("아래풀리", lo)]),
                              ("아래풀리", lo, list(stat.items()) + [("꼬치아래", sk_l)] + [(f"고리아래{k}", g) for k, g in enumerate(rg_l)])):
            for nm2, o in others:
                v = vol(m ^ o)
                if v > worst:
                    worst, where = v, f"{nm}↔{nm2} {a}°"
    rows.append(K.row("부품 겹침 0 (9자세)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³ {where}".rstrip()))
    gap_base = (YL - R_FL) - K.BASE_TOP
    gap_arm = (YU - (RK + ARM_W / 2)) - (YL + R_FL)
    gap_top = K.BOARD_Y[1] - (YU + max(R_FL, RK + ARM_W / 2))
    rows.append(K.row("풀리·팔 둘레 틈", gap_base >= 3 and gap_top >= 3 and gap_arm >= 5 and D_AX - 2 * R_FL >= 20,
                      f"아래 풀리와 바닥판 {gap_base:.1f} mm, 위 풀리와 뒤판 위쪽 {gap_top:.1f} mm, 두 풀리 사이 {D_AX - 2 * R_FL:.1f} mm, 팔이 아래 풀리와 가장 가까울 때 {gap_arm:.1f} mm"))
    # 속 빈 몸통: 살 두께(가로 단면 여러 높이)
    drv, dvn = pulley_print(True), pulley_print(False)
    mw_all, mw_z = 99.0, 0.0
    for part in (drv, dvn):
        for k in range(1, int((L + AT) / 1.5) + 1):
            z = k * 1.5 - 0.3
            g = slice_geom(part, z)
            w = K.min_wall(g)
            if w is not None and w < mw_all:
                mw_all, mw_z = w, z
    pts = cavity_pts()
    top_wall = L - pts[-1][1]
    floor_wall = pts[0][1]
    arm_hole_wall = ARM_W / 2 - K.FIT_D / 2
    hub_wall = HUB_R - K.TURN_D / 2
    wmin = min(mw_all, top_wall, floor_wall, arm_hole_wall, hub_wall, T, EAR_W, BT, RIB_T)
    rows.append(K.row("살 두께 2 mm 이상(속 빈 몸통)", wmin >= K.MIN_WALL - 0.01 and mw_all >= K.MIN_WALL - 0.01,
                      f"가로 단면 여러 높이에서 구멍(속 빈 곳)까지 가장 얇은 곳 {mw_all:.2f} mm(높이 {mw_z:.1f}), 윗벽 {top_wall:.1f}, 바닥 {floor_wall:.1f}, "
                      f"허브 {hub_wall:.1f}, 팔 구멍 둘레 {arm_hole_wall:.2f}, 날개 {RIB_T:g}, 턱 끝 {T:g}"))
    v_d, v_n = vol(drv) / 1000, vol(dvn) / 1000
    v_solid = vol(rev(profile())) / 1000
    rows.append(K.row("속을 비워 가벼움", v_d <= 0.65 * v_solid, f"위 풀리 {v_d:.1f} cm³, 아래 풀리 {v_n:.1f} cm³ (속이 찬 것 {v_solid:.1f} cm³ 의 {100 * v_d / v_solid:.0f}%)"))
    # 받침 없이 뽑기
    slope = max((pts[i][0] - pts[i + 1][0]) / (pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1) if pts[i + 1][1] > pts[i][1])
    rows.append(K.row("몸통은 받침 없이 뽑음", slope <= 1.0 + 1e-6,
                      f"턱 아래 비탈 45°, 속 빈 곳 천장 기울기 {slope:.2f}(≤ 1.00 = 45° 이상 세워짐). 받침은 위 풀리 팔 밑만(팔 길이 {RK:g} mm)"))
    ok_hole = K.name_of(hx_u, hy_u) == HOLE_U and K.name_of(hx_l, hy_l) == HOLE_L and abs(hx_u - XC) < 1e-9 and abs(hx_l - XC) < 1e-9
    rows.append(K.row("축 자리가 뒤판 구멍 위", ok_hole, f"위 풀리 {HOLE_U}({hx_u:.0f}, {hy_u:.0f}), 아래 풀리 {HOLE_L}({hx_l:.0f}, {hy_l:.0f}). 3D 모델 y 125·50 에서 {abs(125 - hy_u):.0f}·{abs(50 - hy_l):.0f} mm 옮김"))
    far = max(SK_Z1_U, SK_Z1_L, KN_Z1)
    rows.append(K.row("꼬치 외팔 60 mm 이내", far < 60.0 and SK_Z1_U - (Z_RING_U + RING_T) >= 1.0 and SK_Z1_L - (Z_RING_L + RING_T) >= 1.0,
                      f"위 축 {SK_LEN_U} mm: 앞끝 z {SK_Z1_U:g}(앞 고리 앞끝 {Z_RING_U + RING_T:g} 지남), 아래 축 {SK_LEN_L} mm: 앞끝 z {SK_Z1_L:g}, 손잡이 앞끝 z {KN_Z1:g}(가장 먼 곳, 60 미만)"))
    clear_ring = (RK - K.SKEWER_D / 2) - K.RING_OD / 2
    ahead = KN_Z1 - (ZP + L + AT)
    rows.append(K.row("손잡이가 맨 앞·크랭크 20 mm 이상", RK >= 20.0 and clear_ring >= 1.0 and KN_Z1 > Z_RING_U + RING_T and arm_hole_wall >= 2.0,
                      f"팔 길이 {RK:g} mm(= 큰 단 반지름 {RADII[0]:g} 근처), 손잡이 꼬치가 팔 앞으로 {ahead:g} mm 나와 앞 고리·꼬치 끝보다 앞, 앞 고리와 {clear_ring:.1f} mm 띄움, 팔 두께 {AT:g}"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리).
    이 파일의 입체(pulley_up·pulley_lo)가 이미 그 좌표예요."""
    def sk(name, front):
        x, y = K.hole(name)
        return mf.Manifold.cylinder(front + K.BOARD_T, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, -K.BOARD_T))

    def ring(x, y, z0, t):
        return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
                - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, z0))

    def handle():
        return mf.Manifold.cylinder(HANDLE_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((XC, YU + RK, KN_Z0))

    def band(i):
        pts = band_pts(RU[i] + 0.7, RL[i] + 0.7, 14)
        zg = STEP_ZC[i]
        ball = lambda q: mf.Manifold.sphere(0.7, 16).translate((q[0], q[1], zg))
        m = None
        for a, b in zip(pts, pts[1:] + pts[:1]):
            cap = mf.Manifold.batch_hull([ball(a), ball(b)])
            m = cap if m is None else m + cap
        return m

    fu, fl = SK_LEN_U - K.BOARD_T, SK_LEN_L - K.BOARD_T
    pu, pl = K.hole(HOLE_U), K.hole(HOLE_L)
    return dict(
        turn=0,
        view=dict(az=-28, el=18, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 풀리 둘은 속이 비어 있고 몸통은 같아요.", add=[]),
            dict(text=f"{HOLE_U} 구멍에 {SK_LEN_U} mm 꼬치, {HOLE_L} 구멍에 {SK_LEN_L} mm 꼬치를 뒤에서 꼭 끼워요. "
                      "얇은 고리(2 mm)를 하나씩 뒤판 앞면까지 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_LEN_U, at=HOLE_U, solid=sk(HOLE_U, fu)), dict(kind="skewer", len=SK_LEN_L, at=HOLE_L, solid=sk(HOLE_L, fl)),
                      dict(kind="ring", t=2, solid=ring(pu[0], pu[1], 0.0, RING_T)), dict(kind="ring", t=2, solid=ring(pl[0], pl[1], 0.0, RING_T))]),
            dict(text="팔이 달린 위 풀리를 큰 단이 뒤로 가게 끼워요. 팔 앞에 얇은 고리(2 mm)를 끼워 0.5 mm 띄워요.",
                 add=[dict(kind="print", file="008-pulley-drive.stl", solid=pulley_up(0.0)),
                      dict(kind="ring", t=2, solid=ring(pu[0], pu[1], Z_RING_U, RING_T))]),
            dict(text="깃발이 달린 아래 풀리는 뒤집어 큰 단(깃발)이 앞으로 오게 끼워요. 얇은 고리(2 mm)를 끼워 0.5 mm 띄워요.",
                 add=[dict(kind="print", file="008-pulley-driven.stl", solid=pulley_lo(0.0)),
                      dict(kind="ring", t=2, solid=ring(pl[0], pl[1], Z_RING_L, RING_T))]),
            dict(text=f"{HANDLE_LEN} mm 꼬치를 팔 끝의 구멍에 앞에서 꽂아 손잡이로 써요. 꼬치 뒤끝이 팔 뒷면과 같아지게 밀어요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, solid=handle())]),
            dict(text="고무줄을 두 풀리의 가운데 단(2단)에 걸어요. 고무줄이 팽팽해서 단의 턱 사이에 앉아야 해요.",
                 add=[dict(kind="buy", label="고무줄(납작한 것)", solid=band(1))]),
            dict(text="손잡이를 돌리면서 깃발이 몇 바퀴 도는지 세어요. 고무줄을 1단, 3단으로 옮겨 걸어 비교해요.", add=[]),
        ])
